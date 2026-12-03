from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import re
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
import urllib.request

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"
SYLLABUS_FILE = DATA_DIR / "syllabus.json"
CONFIG_FILE = DATA_DIR / "config.json"
MATERIALS_DIR = DATA_DIR / "materials"

HOST = "127.0.0.1"
PORT = 8000

DEFAULT_FREE_MODEL = "gemini-3.5-flash-lite"
FALLBACK_FREE_MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite"]
RETIRED_MODELS = {"gemini-2.5-flash", "gemini-2.0-flash"}
SAFE_ID_RE = re.compile(r"^[a-zA-Z0-9_-]+$")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def load_config() -> dict:
    if not CONFIG_FILE.exists():
        return {"geminiApiKey": "", "model": DEFAULT_FREE_MODEL}
    try:
        data = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
        model = str(data.get("model", DEFAULT_FREE_MODEL)).strip() or DEFAULT_FREE_MODEL
        if model in RETIRED_MODELS:
            model = DEFAULT_FREE_MODEL
        return {
            "geminiApiKey": str(data.get("geminiApiKey", "")).strip(),
            "model": model,
        }
    except Exception:
        return {"geminiApiKey": "", "model": DEFAULT_FREE_MODEL}


def mask_key(key: str) -> str:
    if not key:
        return ""
    if len(key) <= 8:
        return "*" * len(key)
    return f"{key[:4]}...{key[-4:]}"


def material_path(unit_id: str, topic_id: str) -> Path | None:
    if not SAFE_ID_RE.match(unit_id) or not SAFE_ID_RE.match(topic_id):
        return None
    return MATERIALS_DIR / unit_id / f"{topic_id}.json"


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


def call_gemini_free_tier(api_key: str, model: str, prompt: str) -> dict:
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{model}:generateContent?key={api_key}"
    )
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.4,
            "responseMimeType": "application/json",
        },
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
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.DOTALL).strip()
    return json.loads(text)


class StudyGuruHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def _read_json_body(self) -> dict | None:
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length).decode("utf-8")
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return None

    def _send_json(self, status_code: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path).path

        if path == "/api/syllabus":
            if not SYLLABUS_FILE.exists():
                self._send_json(404, {"error": "syllabus.json not found"})
                return
            data = json.loads(SYLLABUS_FILE.read_text(encoding="utf-8"))
            self._send_json(200, data)
            return

        if path == "/api/config":
            cfg = load_config()
            self._send_json(
                200,
                {
                    "hasApiKey": bool(cfg["geminiApiKey"]),
                    "maskedKey": mask_key(cfg["geminiApiKey"]),
                    "model": cfg["model"],
                },
            )
            return

        if path == "/api/materials":
            summary = {}
            if MATERIALS_DIR.exists():
                for unit_dir in MATERIALS_DIR.iterdir():
                    if not unit_dir.is_dir():
                        continue
                    for mat_file in unit_dir.glob("*.json"):
                        try:
                            mat = json.loads(mat_file.read_text(encoding="utf-8"))
                            key = f"{unit_dir.name}/{mat_file.stem}"
                            summary[key] = {
                                "status": mat.get("status", "draft"),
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
                target = material_path(unit_id, topic_id)
                if target is None:
                    self._send_json(400, {"error": "Invalid unit or topic id"})
                    return
                if not target.exists():
                    self._send_json(404, {"error": "Material not generated yet"})
                    return
                data = json.loads(target.read_text(encoding="utf-8"))
                self._send_json(200, data)
                return

        super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path

        if path == "/api/syllabus":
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
            cfg = {
                "geminiApiKey": final_key,
                "model": model,
            }
            DATA_DIR.mkdir(parents=True, exist_ok=True)
            CONFIG_FILE.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
            self._send_json(
                200,
                {
                    "ok": True,
                    "hasApiKey": bool(cfg["geminiApiKey"]),
                    "maskedKey": mask_key(cfg["geminiApiKey"]),
                    "model": cfg["model"],
                },
            )
            return

        if path == "/api/generate":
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
                self._send_json(
                    400,
                    {"error": "Gemini Free Tier API key is not configured. Save your free key in Admin Mode first."},
                )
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
            models_to_try = [cfg["model"]] + [m for m in FALLBACK_FREE_MODELS if m != cfg["model"]]
            generated = None
            used_model = cfg["model"]
            last_http_err = None

            for m in models_to_try:
                for attempt in range(2):
                    try:
                        generated = call_gemini_free_tier(cfg["geminiApiKey"], m, prompt)
                        used_model = m
                        break
                    except HTTPError as err:
                        last_http_err = err
                        if err.code in (503, 429) and attempt == 0:
                            time.sleep(2)
                            continue
                        break
                    except (URLError, ValueError, json.JSONDecodeError) as err:
                        self._send_json(502, {"error": f"Generation failed: {err}"})
                        return
                if generated is not None:
                    break

            if generated is None:
                err_body = last_http_err.read().decode("utf-8", errors="ignore") if last_http_err else "Unavailable"
                code = last_http_err.code if last_http_err else 503
                self._send_json(
                    code,
                    {"error": f"Gemini API error ({code}): {err_body[:300]}"},
                )
                return

            material = {
                "unitId": unit_id,
                "unitNumber": unit_obj.get("number"),
                "topicId": topic_id,
                "topicCode": topic_obj.get("code", ""),
                "topicTitle": topic_obj.get("title", ""),
                "status": "draft",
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
                status = parsed.get("status", "draft")
                if status not in ("draft", "published"):
                    status = "draft"
                parsed["status"] = status
                parsed["updatedAt"] = now_iso()
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text(json.dumps(parsed, ensure_ascii=False, indent=2), encoding="utf-8")
                update_syllabus_topic_status(unit_id, topic_id, status)
                self._send_json(200, {"ok": True, "material": parsed})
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
