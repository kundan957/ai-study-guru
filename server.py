import asyncio
from collections import defaultdict
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import secrets
import time
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, quote, urlparse
import urllib.request

try:
    import edge_tts
except ImportError:
    edge_tts = None

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"
SYLLABUS_FILE = DATA_DIR / "syllabus.json"
CONFIG_FILE = DATA_DIR / "config.json"
AUTH_FILE = DATA_DIR / "auth.json"
MATERIALS_DIR = DATA_DIR / "materials"

PORT = int(os.environ.get("PORT", "8000"))
HOST = os.environ.get("HOST", "0.0.0.0" if os.environ.get("PORT") else "127.0.0.1")
FORCE_HTTPS = os.environ.get("FORCE_HTTPS", "").lower() in ("1", "true", "yes")

DEFAULT_FREE_MODEL = "gemini-3.5-flash-lite"
FALLBACK_FREE_MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite"]
RETIRED_MODELS = {"gemini-2.5-flash", "gemini-2.0-flash"}
SAFE_ID_RE = re.compile(r"^[a-zA-Z0-9_-]+$")

SESSION_COOKIE_NAME = "agy_admin_session"
SESSION_TTL_HOURS = 24
VERIFICATION_STATUSES = {
    "Generated",
    "Under Review",
    "Verification Failed",
    "Verified",
    "Approved",
    "Published",
}

RATE_BUCKETS: dict[str, list[float]] = defaultdict(list)


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def now_iso() -> str:
    return now_utc().isoformat()


def check_rate_limit(bucket_key: str, max_hits: int, window_sec: int) -> bool:
    now = time.time()
    hits = [t for t in RATE_BUCKETS[bucket_key] if now - t < window_sec]
    if len(hits) >= max_hits:
        RATE_BUCKETS[bucket_key] = hits
        return False
    hits.append(now)
    RATE_BUCKETS[bucket_key] = hits
    return True


def hash_password(password: str, salt_hex: str | None = None) -> tuple[str, str]:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return salt.hex(), digest.hex()


def load_auth_store() -> dict:
    if not AUTH_FILE.exists():
        return {"passwordSalt": "", "passwordHash": "", "sessions": {}}
    try:
        data = json.loads(AUTH_FILE.read_text(encoding="utf-8"))
        return {
            "passwordSalt": data.get("passwordSalt", ""),
            "passwordHash": data.get("passwordHash", ""),
            "sessions": data.get("sessions", {}),
        }
    except Exception:
        return {"passwordSalt": "", "passwordHash": "", "sessions": {}}


def save_auth_store(store: dict):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    AUTH_FILE.write_text(json.dumps(store, indent=2), encoding="utf-8")


def admin_needs_setup() -> bool:
    if os.environ.get("ADMIN_PASSWORD", "").strip():
        return False
    store = load_auth_store()
    return not (store["passwordSalt"] and store["passwordHash"])


def verify_admin_password(password: str) -> bool:
    env_pw = os.environ.get("ADMIN_PASSWORD", "").strip()
    if env_pw:
        return hmac.compare_digest(password, env_pw)
    store = load_auth_store()
    if not (store["passwordSalt"] and store["passwordHash"]):
        return False
    _, candidate_hash = hash_password(password, store["passwordSalt"])
    return hmac.compare_digest(candidate_hash, store["passwordHash"])


def create_admin_session() -> tuple[str, str, str]:
    token = secrets.token_urlsafe(32)
    csrf_token = secrets.token_urlsafe(24)
    expires_at = (now_utc() + timedelta(hours=SESSION_TTL_HOURS)).isoformat()
    store = load_auth_store()
    now = now_utc()
    active = {}
    for tok, info in store.get("sessions", {}).items():
        exp_str = info.get("expiresAt") if isinstance(info, dict) else info
        try:
            if exp_str and datetime.fromisoformat(exp_str) > now:
                active[tok] = info
        except Exception:
            continue
    active[token] = {"expiresAt": expires_at, "csrf": csrf_token}
    store["sessions"] = active
    save_auth_store(store)
    return token, expires_at, csrf_token


def get_valid_session(token: str) -> dict | None:
    if not token:
        return None
    store = load_auth_store()
    info = store.get("sessions", {}).get(token)
    if not info:
        return None
    exp_str = info.get("expiresAt") if isinstance(info, dict) else info
    csrf = info.get("csrf", "") if isinstance(info, dict) else ""
    try:
        if exp_str and datetime.fromisoformat(exp_str) > now_utc():
            return {"expiresAt": exp_str, "csrf": csrf}
    except Exception:
        return None
    return None


def delete_admin_session(token: str):
    if not token:
        return
    store = load_auth_store()
    if token in store.get("sessions", {}):
        del store["sessions"][token]
        save_auth_store(store)


def load_config() -> dict:
    env_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not CONFIG_FILE.exists():
        return {"geminiApiKey": env_key, "model": DEFAULT_FREE_MODEL, "fromEnv": bool(env_key)}
    try:
        data = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
        model = str(data.get("model", DEFAULT_FREE_MODEL)).strip() or DEFAULT_FREE_MODEL
        if model in RETIRED_MODELS:
            model = DEFAULT_FREE_MODEL
        file_key = str(data.get("geminiApiKey", "")).strip()
        return {
            "geminiApiKey": env_key or file_key,
            "model": model,
            "fromEnv": bool(env_key),
        }
    except Exception:
        return {"geminiApiKey": env_key, "model": DEFAULT_FREE_MODEL, "fromEnv": bool(env_key)}


def mask_key(key: str) -> str:
    if not key:
        return ""
    if len(key) <= 8:
        return "*" * len(key)
    return f"{key[:4]}...{key[-4:]}"


def sanitize_error(msg: str) -> str:
    return re.sub(r"key=[^&\s]+", "key=REDACTED", str(msg))


def subject_paths(subject_id: str | None) -> tuple[Path, Path] | None:
    if not subject_id or subject_id == "software-engineering":
        return SYLLABUS_FILE, MATERIALS_DIR
    if not SAFE_ID_RE.match(subject_id):
        return None
    return DATA_DIR / subject_id / "syllabus.json", DATA_DIR / subject_id / "materials"


def material_path(unit_id: str, topic_id: str, subject_id: str | None = None) -> Path | None:
    if not SAFE_ID_RE.match(unit_id) or not SAFE_ID_RE.match(topic_id):
        return None
    paths = subject_paths(subject_id)
    if paths is None:
        return None
    _, mat_dir = paths
    return mat_dir / unit_id / f"{topic_id}.json"


def update_syllabus_topic_status(unit_id: str, topic_id: str, new_status: str):
    if not SYLLABUS_FILE.exists():
        return
    syllabus = json.loads(SYLLABUS_FILE.read_text(encoding="utf-8"))
    changed = False
    for unit in syllabus.get("units", []):
        if unit.get("id") == unit_id:
            for topic in unit.get("topics", []):
                if isinstance(topic, dict) and topic.get("id") == topic_id:
                    topic["status"] = new_status
                    changed = True
    if changed:
        syllabus["lastUpdated"] = now_iso()
        SYLLABUS_FILE.write_text(
            json.dumps(syllabus, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )


def build_gemini_prompt(unit: dict, topic: dict) -> str:
    code = topic.get("code", "")
    title = topic.get("title", "")
    unit_title = unit.get("title", "")
    return f"""You are an expert Software Engineering teacher creating bilingual (simple Hindi + English) study material for a beginner college student.

Unit: {unit_title}
Topic: {code} {title}

Generate complete, accurate, exam-oriented study material strictly for this syllabus topic.
Return ONLY valid JSON matching this exact structure (no markdown fences):
{{
  "definitionEn": "Clear definition in English",
  "definitionHi": "सरल हिंदी में स्पष्ट परिभाषा (Devanagari script)",
  "explanationEn": "Detailed step-by-step explanation in simple English (multi-paragraph)",
  "explanationHi": "सरल हिंदी में विस्तृत और आसान व्याख्या (Devanagari script, multi-paragraph)",
  "keyConcepts": [
    {{"en": "Important concept 1", "hi": "महत्वपूर्ण बिंदु 1"}}
  ],
  "practicalExamples": [
    {{"title": "Example title", "en": "Practical real-world example in English", "hi": "सरल हिंदी में व्यावहारिक उदाहरण"}}
  ],
  "diagramType": "Exact textbook diagram name (e.g., Data Flow Diagram (DFD), Waterfall SDLC, COCOMO II Hierarchy, CPM/PERT Activity Network, CMMI Staircase)",
  "diagramLayout": "flow",
  "sourceReference": "Standard textbook or IEEE/SEI reference name (or 'Standard Software Engineering Convention')",
  "mermaidDiagram": "Valid topic-specific Mermaid.js syntax using meaningful node labels (never bare A, B, C without full technical names)",
  "diagramComponents": [
    {{
      "id": "comp1",
      "name": "Full Technical Component Name",
      "nameHi": "हिंदी में पूरा तकनीकी नाम",
      "roleEn": "Exact technical function and why it is used",
      "roleHi": "यह क्या दर्शाता है और इसका उपयोग क्यों किया जाता है",
      "exampleEn": "Practical real-world example",
      "exampleHi": "व्यावहारिक उदाहरण",
      "connectsTo": ["Full Name of Next Component"]
    }}
  ],
  "numericalExample": {{
    "applicable": false,
    "problemEn": "",
    "problemHi": "",
    "solutionSteps": []
  }},
  "shortQuestions": [
    {{"question": "Short question?", "answerEn": "Concise answer in English", "answerHi": "सरल हिंदी में उत्तर"}}
  ],
  "longQuestions": [
    {{"question": "Long exam question?", "answerEn": "Detailed answer in English", "answerHi": "सरल हिंदी में विस्तृत उत्तर"}}
  ],
  "mcqs": [
    {{
      "question": "MCQ question?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanationEn": "Why this option is correct",
      "explanationHi": "यह उत्तर सही क्यों है"
    }}
  ],
  "predictedQuestions": [
    {{"question": "AI-predicted important exam question", "reason": "Why it is important for exams"}}
  ]
}}

Rules:
1. Include at least 3 keyConcepts, 2 practicalExamples, 3 shortQuestions, 2 longQuestions, 4 mcqs, and 3 predictedQuestions.
2. If the topic involves calculations (e.g. LoC, Function Points, COCOMO, CPM/PERT, Earned Value Analysis, Risk exposure), set numericalExample.applicable = true and provide a complete solved numerical problem in solutionSteps.
3. Use valid Mermaid.js syntax in mermaidDiagram with full technical names (avoid unescaped quotes/brackets).
4. Set diagramLayout to one of: "layers", "flow", "hub", "staircase", or "decision" matching the topic's true textbook structure, and fill diagramComponents with 3-6 components using full technical names (never single letters like A, B, G, H).
5. Do NOT invent or claim any Previous-Year Questions (PYQs); only fill predictedQuestions."""


def call_gemini_free_tier(api_key: str, model: str, prompt: str, json_mode: bool = True) -> dict | str:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={api_key}"
    )
    gen_cfg = {"temperature": 0.4}
    if json_mode:
        gen_cfg["responseMimeType"] = "application/json"

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": gen_cfg,
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        raw = json.loads(resp.read().decode("utf-8"))

    candidates = raw.get("candidates", [])
    if not candidates:
        raise ValueError("Gemini returned no candidates.")
    parts = candidates[0].get("content", {}).get("parts", [])
    text = "".join(p.get("text", "") for p in parts).strip()
    if not json_mode:
        return text
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.DOTALL).strip()
    return json.loads(text)


def call_gemini_with_fallback(api_key: str, preferred_model: str, prompt: str, json_mode: bool = True):
    models_to_try = [preferred_model] + [m for m in FALLBACK_FREE_MODELS if m != preferred_model]
    last_http_err = None
    for m in models_to_try:
        for attempt in range(2):
            try:
                res = call_gemini_free_tier(api_key, m, prompt, json_mode=json_mode)
                return res, m, None
            except HTTPError as err:
                last_http_err = err
                if err.code in (503, 429) and attempt == 0:
                    time.sleep(2)
                    continue
                break
            except (URLError, ValueError, json.JSONDecodeError) as err:
                return None, m, (502, sanitize_error(f"Generation failed: {err}"))

    err_body = last_http_err.read().decode("utf-8", errors="ignore") if last_http_err else "Unavailable"
    code = last_http_err.code if last_http_err else 503
    return None, preferred_model, (code, sanitize_error(f"Gemini API error ({code}): {err_body[:300]}"))


class StudyGuruHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        req_path = urlparse(self.path).path
        if req_path.startswith("/admin") or req_path.startswith("/api/"):
            self.send_header("X-Robots-Tag", "noindex, nofollow")
        super().end_headers()

    def _is_https(self) -> bool:
        proto = self.headers.get("X-Forwarded-Proto", "").lower()
        return proto == "https" or FORCE_HTTPS

    def _cookie_flags(self) -> str:
        sec = "; Secure" if self._is_https() else ""
        return f"Path=/; HttpOnly; SameSite=Strict{sec}"

    def _client_ip(self) -> str:
        fwd = self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        return fwd or (self.client_address[0] if self.client_address else "local")

    def _get_session_token(self) -> str:
        raw_cookie = self.headers.get("Cookie", "")
        if not raw_cookie:
            return ""
        cookie = SimpleCookie()
        cookie.load(raw_cookie)
        morsel = cookie.get(SESSION_COOKIE_NAME)
        return morsel.value if morsel else ""

    def _is_admin(self) -> tuple[bool, dict | None]:
        tok = self._get_session_token()
        sess = get_valid_session(tok)
        return (sess is not None), sess

    def _require_admin(self, check_csrf: bool = False) -> bool:
        ok, sess = self._is_admin()
        if not ok or not sess:
            self._send_json(401, {"error": "Admin login required."})
            return False
        if check_csrf:
            hdr_csrf = self.headers.get("X-CSRF-Token", "").strip()
            expected_csrf = sess.get("csrf", "")
            if not expected_csrf or not hmac.compare_digest(hdr_csrf, expected_csrf):
                self._send_json(403, {"error": "Invalid or missing CSRF token."})
                return False
        return True

    def _read_json_body(self) -> dict | None:
        length = int(self.headers.get("Content-Length", "0"))
        if length > 2_000_000:
            return None
        raw = self.rfile.read(length).decode("utf-8")
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return None

    def _send_json(self, status_code: int, payload: dict, extra_headers: dict | None = None):
        body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed_url = urlparse(self.path)
        path = parsed_url.path
        query = parse_qs(parsed_url.query)
        subject_id = query.get("subject", [""])[0] or None

        # Optional HTTPS redirect in production behind proxy
        if FORCE_HTTPS and self.headers.get("X-Forwarded-Proto", "").lower() == "http":
            host = self.headers.get("Host", "")
            if host:
                self.send_response(301)
                self.send_header("Location", f"https://{host}{self.path}")
                self.end_headers()
                return

        # Block private data, backups, and env files
        low = path.lower()
        if (
            low.startswith("/data/config.json")
            or low.startswith("/data/auth.json")
            or low.startswith("/backup_")
            or low.startswith("/.env")
            or low.startswith("/.git")
        ):
            self._send_json(403, {"error": "Forbidden"})
            return

        # Private /admin route serves index.html (with noindex header)
        if path in ("/admin", "/admin/"):
            html_bytes = (ROOT_DIR / "index.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(html_bytes)))
            self.end_headers()
            self.wfile.write(html_bytes)
            return

        if path == "/api/auth/status":
            is_admin, sess = self._is_admin()
            self._send_json(
                200,
                {
                    "authenticated": is_admin,
                    "needsSetup": admin_needs_setup(),
                    "expiresAt": sess.get("expiresAt") if sess else None,
                    "csrfToken": sess.get("csrf") if sess else None,
                },
            )
            return

        if path == "/api/syllabus":
            paths = subject_paths(subject_id)
            if paths is None:
                self._send_json(400, {"error": "Invalid subject id"})
                return
            syl_file, _ = paths
            if not syl_file.exists():
                self._send_json(404, {"error": "syllabus.json not found"})
                return
            data = json.loads(syl_file.read_text(encoding="utf-8"))
            self._send_json(200, data)
            return

        if path == "/api/config":
            if not self._require_admin(check_csrf=False):
                return
            cfg = load_config()
            self._send_json(
                200,
                {
                    "hasApiKey": bool(cfg["geminiApiKey"]),
                    "maskedKey": mask_key(cfg["geminiApiKey"]),
                    "model": cfg["model"],
                    "fromEnv": cfg["fromEnv"],
                },
            )
            return

        if path == "/api/materials":
            paths = subject_paths(subject_id)
            if paths is None:
                self._send_json(400, {"error": "Invalid subject id"})
                return
            _, mat_dir = paths
            is_admin, _ = self._is_admin()
            summary = {}
            if mat_dir.exists():
                for unit_dir in mat_dir.iterdir():
                    if not unit_dir.is_dir():
                        continue
                    for mat_file in unit_dir.glob("*.json"):
                        try:
                            mat = json.loads(mat_file.read_text(encoding="utf-8"))
                            st = mat.get("status", "draft")
                            if not is_admin and st != "published":
                                continue
                            key = f"{unit_dir.name}/{mat_file.stem}"
                            summary[key] = {
                                "status": st,
                                "verificationStatus": mat.get("verificationStatus", "Generated"),
                                "updatedAt": mat.get("updatedAt"),
                                "model": mat.get("model"),
                            }
                        except Exception:
                            continue
            self._send_json(200, {"materials": summary})
            return

        if path.startswith("/api/materials/"):
            parts = path.strip("/").split("/")
            if len(parts) == 4:
                _, _, unit_id, topic_id = parts
                target = material_path(unit_id, topic_id, subject_id)
                if target is None:
                    self._send_json(400, {"error": "Invalid unit or topic id"})
                    return
                if not target.exists():
                    self._send_json(404, {"error": "Material not generated yet"})
                    return
                data = json.loads(target.read_text(encoding="utf-8"))
                is_admin, _ = self._is_admin()
                if not is_admin and data.get("status") != "published":
                    self._send_json(403, {"error": "This study material is pending Admin verification."})
                    return
                self._send_json(200, data)
                return

        if path == "/api/tts":
            q = (query.get("q", [""])[0] or "").strip()[:300]
            raw_lang = (query.get("lang", ["hi"])[0] or "hi").strip().lower()
            voice = (query.get("voice", [""])[0] or "").strip()
            pitch = (query.get("pitch", ["+0Hz"])[0] or "+0Hz").strip()
            rate = (query.get("rate", ["+0%"])[0] or "+0%").strip()
            if not re.match(r"^[+-]\d{1,2}Hz$", pitch):
                pitch = "+0Hz"
            if not re.match(r"^[+-]\d{1,2}%$", rate):
                rate = "+0%"
            if voice and not re.match(r"^[a-zA-Z0-9-]+$", voice):
                voice = ""

            allowed_langs = {
                "hi", "hi-in", "en", "en-in", "en-us", "en-gb", "en-au",
                "bn", "ta", "te", "mr", "gu", "kn", "ml", "pa", "ur",
            }
            if raw_lang in allowed_langs:
                lang = raw_lang
            else:
                short = raw_lang.split("-")[0]
                lang = short if short in allowed_langs else "hi"
            if not q:
                self._send_json(400, {"error": "Missing text"})
                return

            default_neural = {
                "hi": "hi-IN-MadhurNeural",
                "hi-in": "hi-IN-MadhurNeural",
                "en": "en-IN-PrabhatNeural",
                "en-in": "en-IN-PrabhatNeural",
                "en-gb": "en-GB-RyanNeural",
                "en-us": "en-US-GuyNeural",
                "en-au": "en-AU-WilliamNeural",
                "bn": "bn-IN-BashkarNeural",
                "mr": "mr-IN-ManoharNeural",
                "ta": "ta-IN-ValluvarNeural",
                "te": "te-IN-MohanNeural",
                "gu": "gu-IN-NiranjanNeural",
                "kn": "kn-IN-GaganNeural",
                "ml": "ml-IN-MidhunNeural",
                "pa": "pa-IN-GurpreetNeural",
                "ur": "ur-IN-SalmanNeural",
            }
            chosen_voice = voice or default_neural.get(lang, "hi-IN-MadhurNeural")

            cache_dir = DATA_DIR / "tts_cache"
            cache_dir.mkdir(parents=True, exist_ok=True)
            key = hashlib.sha256(f"{chosen_voice}|{pitch}|{rate}|{lang}|{q}".encode("utf-8")).hexdigest()[:24]
            mp3_file = cache_dir / f"{key}.mp3"

            if not mp3_file.exists():
                mp3_bytes = b""
                if edge_tts is not None:
                    try:
                        async def _synth():
                            comm = edge_tts.Communicate(q, chosen_voice, pitch=pitch, rate=rate)
                            buf = bytearray()
                            async for chunk in comm.stream():
                                if chunk.get("type") == "audio":
                                    buf.extend(chunk["data"])
                            return bytes(buf)
                        mp3_bytes = asyncio.run(_synth())
                    except Exception:
                        mp3_bytes = b""

                if not mp3_bytes:
                    tts_url = f"https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl={lang}&q={quote(q)}"
                    req = urllib.request.Request(tts_url, headers={"User-Agent": "Mozilla/5.0"})
                    try:
                        with urllib.request.urlopen(req, timeout=10) as resp:
                            mp3_bytes = resp.read()
                    except Exception as exc:
                        self._send_json(502, {"error": f"TTS fetch failed: {exc}"})
                        return

                if mp3_bytes:
                    mp3_file.write_bytes(mp3_bytes)
                else:
                    self._send_json(502, {"error": "Empty TTS audio"})
                    return

            audio_bytes = mp3_file.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "audio/mpeg")
            self.send_header("Content-Length", str(len(audio_bytes)))
            self.send_header("Cache-Control", "public, max-age=86400")
            self.end_headers()
            self.wfile.write(audio_bytes)
            return

        if path.startswith("/api/dccn/audio/"):
            topic_id = path.split("/")[-1]
            if not SAFE_ID_RE.match(topic_id):
                self._send_json(400, {"error": "Invalid topic id"})
                return
            audio_file = DATA_DIR / "dccn" / "audio" / f"{topic_id}.webm"
            if not audio_file.exists():
                self._send_json(404, {"error": "No custom audio"})
                return
            audio_bytes = audio_file.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "audio/webm")
            self.send_header("Content-Length", str(len(audio_bytes)))
            self.end_headers()
            self.wfile.write(audio_bytes)
            return

        super().do_GET()

    def do_POST(self):
        parsed_url = urlparse(self.path)
        path = parsed_url.path
        query = parse_qs(parsed_url.query)
        subject_id = query.get("subject", [""])[0] or None
        ip = self._client_ip()

        if path == "/api/auth/setup":
            if not admin_needs_setup():
                self._send_json(403, {"error": "Admin password is already configured."})
                return
            parsed = self._read_json_body()
            pw = str((parsed or {}).get("password", "")).strip()
            if len(pw) < 6:
                self._send_json(400, {"error": "Password must be at least 6 characters."})
                return
            salt_hex, pw_hash = hash_password(pw)
            save_auth_store({"passwordSalt": salt_hex, "passwordHash": pw_hash, "sessions": {}})
            token, exp, csrf = create_admin_session()
            cookie_hdr = f"{SESSION_COOKIE_NAME}={token}; {self._cookie_flags()}; Max-Age={SESSION_TTL_HOURS * 3600}"
            self._send_json(200, {"authenticated": True, "expiresAt": exp, "csrfToken": csrf}, {"Set-Cookie": cookie_hdr})
            return

        if path == "/api/auth/login":
            if not check_rate_limit(f"login:{ip}", 10, 300):
                self._send_json(429, {"error": "Too many login attempts. Try again in 5 minutes."})
                return
            parsed = self._read_json_body()
            pw = str((parsed or {}).get("password", "")).strip()
            if not verify_admin_password(pw):
                self._send_json(401, {"error": "Invalid admin password."})
                return
            token, exp, csrf = create_admin_session()
            cookie_hdr = f"{SESSION_COOKIE_NAME}={token}; {self._cookie_flags()}; Max-Age={SESSION_TTL_HOURS * 3600}"
            self._send_json(200, {"authenticated": True, "expiresAt": exp, "csrfToken": csrf}, {"Set-Cookie": cookie_hdr})
            return

        if path == "/api/auth/logout":
            if not self._require_admin(check_csrf=True):
                return
            delete_admin_session(self._get_session_token())
            cookie_hdr = f"{SESSION_COOKIE_NAME}=; {self._cookie_flags()}; Max-Age=0"
            self._send_json(200, {"authenticated": False}, {"Set-Cookie": cookie_hdr})
            return

        if path == "/api/auth/change-password":
            if not self._require_admin(check_csrf=True):
                return
            if os.environ.get("ADMIN_PASSWORD", "").strip():
                self._send_json(400, {"error": "ADMIN_PASSWORD is set via environment variable; update it in your hosting dashboard."})
                return
            parsed = self._read_json_body() or {}
            cur_pw = str(parsed.get("currentPassword", "")).strip()
            new_pw = str(parsed.get("newPassword", "")).strip()
            if not verify_admin_password(cur_pw):
                self._send_json(401, {"error": "Current password is incorrect."})
                return
            if len(new_pw) < 6:
                self._send_json(400, {"error": "New password must be at least 6 characters."})
                return
            salt_hex, pw_hash = hash_password(new_pw)
            save_auth_store({"passwordSalt": salt_hex, "passwordHash": pw_hash, "sessions": {}})
            token, exp, csrf = create_admin_session()
            cookie_hdr = f"{SESSION_COOKIE_NAME}={token}; {self._cookie_flags()}; Max-Age={SESSION_TTL_HOURS * 3600}"
            self._send_json(200, {"ok": True, "expiresAt": exp, "csrfToken": csrf}, {"Set-Cookie": cookie_hdr})
            return

        if path == "/api/assistant":
            if not check_rate_limit(f"assist:{ip}", 20, 60):
                self._send_json(429, {"error": "Rate limit reached. Please wait a minute."})
                return
            parsed = self._read_json_body()
            if not isinstance(parsed, dict):
                self._send_json(400, {"error": "Invalid JSON"})
                return
            question = str(parsed.get("question", "")).strip()[:600]
            unit_id = str(parsed.get("unitId", "")).strip()
            topic_id = str(parsed.get("topicId", "")).strip()
            lang = str(parsed.get("lang", "bilingual"))
            history = parsed.get("history", [])[-6:]
            if not question:
                self._send_json(400, {"error": "Question is required."})
                return

            cfg = load_config()
            if not cfg["geminiApiKey"]:
                self._send_json(503, {"error": "AI Assistant is not configured by the administrator yet."})
                return

            topic_context = "General Software Engineering syllabus."
            target = material_path(unit_id, topic_id) if unit_id and topic_id else None
            is_admin, _ = self._is_admin()
            if target and target.exists():
                mat = json.loads(target.read_text(encoding="utf-8"))
                if is_admin or mat.get("status") == "published":
                    c = mat.get("content", {})
                    topic_context = (
                        f"Topic: {mat.get('topicCode', '')} {mat.get('topicTitle', '')}\n"
                        f"Definition (EN): {c.get('definitionEn', '')}\n"
                        f"Definition (HI): {c.get('definitionHi', '')}\n"
                        f"Explanation (EN): {c.get('explanationEn', '')[:1200]}\n"
                        f"Explanation (HI): {c.get('explanationHi', '')[:1200]}"
                    )

            hist_text = "\n".join(f"{h.get('role', 'user')}: {str(h.get('text', ''))[:300]}" for h in history if isinstance(h, dict))
            prompt = (
                f"You are AI Study Guru's helpful Software Engineering tutor. "
                f"Answer strictly using verified Software Engineering concepts and the topic context below. "
                f"Never invent syllabus facts or fake PYQs. If you are uncertain, clearly state that you are uncertain.\n"
                f"Language preference: {lang} (explain in simple Hindi and English).\n\n"
                f"Context:\n{topic_context}\n\n"
                f"Recent conversation:\n{hist_text}\n\n"
                f"Student Question: {question}"
            )
            ans, _, err = call_gemini_with_fallback(cfg["geminiApiKey"], cfg["model"], prompt, json_mode=False)
            if err:
                self._send_json(err[0], {"error": err[1]})
                return
            self._send_json(200, {"answer": ans})
            return

        if path == "/api/syllabus":
            if not self._require_admin(check_csrf=True):
                return
            parsed = self._read_json_body()
            if not isinstance(parsed, dict) or "units" not in parsed:
                self._send_json(400, {"error": "Invalid syllabus payload"})
                return
            SYLLABUS_FILE.parent.mkdir(parents=True, exist_ok=True)
            SYLLABUS_FILE.write_text(
                json.dumps(parsed, ensure_ascii=False, indent=2),
                encoding="utf-8",
            )
            self._send_json(200, {"ok": True})
            return

        if path == "/api/config":
            if not self._require_admin(check_csrf=True):
                return
            parsed = self._read_json_body()
            if not isinstance(parsed, dict):
                self._send_json(400, {"error": "Invalid JSON"})
                return
            existing = load_config()
            new_key = str(parsed.get("geminiApiKey", "")).strip()
            model = str(parsed.get("model", existing["model"])).strip() or DEFAULT_FREE_MODEL
            final_key = new_key if new_key else existing["geminiApiKey"]
            if not final_key:
                self._send_json(400, {"error": "Please paste your Gemini Free Tier API key."})
                return
            cfg = {"geminiApiKey": final_key, "model": model}
            DATA_DIR.mkdir(parents=True, exist_ok=True)
            CONFIG_FILE.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
            self._send_json(
                200,
                {
                    "ok": True,
                    "hasApiKey": True,
                    "maskedKey": mask_key(final_key),
                    "model": cfg["model"],
                    "fromEnv": existing["fromEnv"],
                },
            )
            return

        if path == "/api/generate":
            if not self._require_admin(check_csrf=True):
                return
            if not check_rate_limit(f"gen:{ip}", 15, 60):
                self._send_json(429, {"error": "Rate limit reached. Please wait a moment."})
                return
            parsed = self._read_json_body()
            if not isinstance(parsed, dict):
                self._send_json(400, {"error": "Invalid JSON"})
                return
            unit_id = str(parsed.get("unitId", "")).strip()
            topic_id = str(parsed.get("topicId", "")).strip()
            target = material_path(unit_id, topic_id)
            if target is None:
                self._send_json(400, {"error": "Invalid unitId or topicId"})
                return

            cfg = load_config()
            if not cfg["geminiApiKey"]:
                self._send_json(400, {"error": "Gemini Free Tier API key is not configured."})
                return

            syllabus = json.loads(SYLLABUS_FILE.read_text(encoding="utf-8"))
            unit_obj = next((u for u in syllabus.get("units", []) if u.get("id") == unit_id), None)
            if not unit_obj:
                self._send_json(404, {"error": "Unit not found"})
                return
            topic_obj = next(
                (t for t in unit_obj.get("topics", []) if isinstance(t, dict) and t.get("id") == topic_id),
                None,
            )
            if not topic_obj:
                self._send_json(404, {"error": "Topic not found"})
                return

            existing_pyqs = []
            if target.exists():
                try:
                    prev = json.loads(target.read_text(encoding="utf-8"))
                    existing_pyqs = prev.get("verifiedPyqs", [])
                except Exception:
                    existing_pyqs = []

            prompt = build_gemini_prompt(unit_obj, topic_obj)
            generated, used_model, err = call_gemini_with_fallback(cfg["geminiApiKey"], cfg["model"], prompt, json_mode=True)
            if err:
                self._send_json(err[0], {"error": err[1]})
                return

            material = {
                "unitId": unit_id,
                "unitNumber": unit_obj.get("number"),
                "topicId": topic_id,
                "topicCode": topic_obj.get("code", ""),
                "topicTitle": topic_obj.get("title", ""),
                "status": "draft",
                "verificationStatus": "Generated",
                "verificationIssues": [],
                "model": used_model,
                "generatedAt": now_iso(),
                "updatedAt": now_iso(),
                "content": generated,
                "verifiedPyqs": existing_pyqs,
                "adminNotes": "",
            }
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(json.dumps(material, ensure_ascii=False, indent=2), encoding="utf-8")
            update_syllabus_topic_status(unit_id, topic_id, "draft")
            self._send_json(200, material)
            return

        if path.startswith("/api/materials/"):
            if not self._require_admin(check_csrf=True):
                return
            parts = path.strip("/").split("/")
            if len(parts) == 4:
                _, _, unit_id, topic_id = parts
                target = material_path(unit_id, topic_id)
                if target is None:
                    self._send_json(400, {"error": "Invalid unit or topic id"})
                    return
                parsed = self._read_json_body()
                if not isinstance(parsed, dict):
                    self._send_json(400, {"error": "Invalid JSON"})
                    return

                v_status = parsed.get("verificationStatus", "Under Review")
                if v_status not in VERIFICATION_STATUSES:
                    v_status = "Under Review"

                status = parsed.get("status", "draft")
                if status not in ("draft", "published"):
                    status = "draft"

                if status == "published" and v_status not in ("Verified", "Approved", "Published"):
                    self._send_json(
                        400,
                        {"error": "Only Verified or Approved lectures and notes can be published."},
                    )
                    return

                if status == "published":
                    v_status = "Published"

                parsed["status"] = status
                parsed["verificationStatus"] = v_status
                parsed["updatedAt"] = now_iso()
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(json.dumps(parsed, ensure_ascii=False, indent=2), encoding="utf-8")
                update_syllabus_topic_status(unit_id, topic_id, status)
                self._send_json(200, {"ok": True, "material": parsed})
                return

        if path == "/api/dccn/upload-pdf":
            length = int(self.headers.get("Content-Length", "0") or 0)
            if length <= 0 or length > 60 * 1024 * 1024:
                self._send_json(400, {"error": "Invalid PDF size (max 60MB)"})
                return
            pdf_bytes = self.rfile.read(length)
            if not pdf_bytes.startswith(b"%PDF"):
                self._send_json(400, {"error": "Uploaded file is not a valid PDF"})
                return
            out_pdf = DATA_DIR / "dccn" / "dccn_notes.pdf"
            out_pdf.parent.mkdir(parents=True, exist_ok=True)
            out_pdf.write_bytes(pdf_bytes)
            self._send_json(200, {"ok": True, "path": "data/dccn/dccn_notes.pdf", "bytes": len(pdf_bytes)})
            return

        if path.startswith("/api/dccn/audio/"):
            topic_id = path.split("/")[-1]
            if not SAFE_ID_RE.match(topic_id):
                self._send_json(400, {"error": "Invalid topic id"})
                return
            length = int(self.headers.get("Content-Length", "0") or 0)
            if length <= 0 or length > 25 * 1024 * 1024:
                self._send_json(400, {"error": "Invalid audio size (max 25MB)"})
                return
            audio_bytes = self.rfile.read(length)
            out_audio = DATA_DIR / "dccn" / "audio" / f"{topic_id}.webm"
            out_audio.parent.mkdir(parents=True, exist_ok=True)
            out_audio.write_bytes(audio_bytes)
            self._send_json(200, {"ok": True, "topicId": topic_id, "bytes": len(audio_bytes)})
            return

        self._send_json(404, {"error": "Not found"})


def main():
    server = ThreadingHTTPServer((HOST, PORT), StudyGuruHandler)
    print(f"AI Study Guru running at http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
        server.server_close()


if __name__ == "__main__":
    main()
