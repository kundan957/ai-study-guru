/* AI Study Guru — YouTube / MX-Style Video Player, Indian Voice Studio & Fixed MediaRecorder Export */
(function () {
  const PREFS_KEY = "aiStudyGuruVoicePrefs_v1";
  const PROGRESS_KEY = "aiStudyGuruLectureProgress_v1";
  const COMPLETED_KEY = "aiStudyGuruCompletedTopics_v1";

  const RESOLUTIONS = {
    "720p": { w: 1280, h: 720, label: "720p HD" },
    "1080p": { w: 1920, h: 1080, label: "1080p Full HD" },
    "1440p": { w: 2560, h: 1440, label: "1440p 2K" },
    "2160p": { w: 3840, h: 2160, label: "2160p 4K" },
  };

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getEl(id) {
    return document.getElementById(id);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  const pEls = {
    hiVoiceSelect: getEl("hiVoiceSelect"),
    enVoiceSelect: getEl("enVoiceSelect"),
    hiVoiceInfo: getEl("hiVoiceInfo"),
    enVoiceInfo: getEl("enVoiceInfo"),
    previewHiVoiceBtn: getEl("previewHiVoiceBtn"),
    previewEnVoiceBtn: getEl("previewEnVoiceBtn"),
    voiceLangSelect: getEl("voiceLangSelect"),
    voiceRateInput: getEl("voiceRateInput"),
    voiceRateVal: getEl("voiceRateVal"),
    voiceVolInput: getEl("voiceVolInput"),
    voiceVolVal: getEl("voiceVolVal"),
    speakBtn: getEl("speakBtn"),
    pauseSpeakBtn: getEl("pauseSpeakBtn"),
    resumeSpeakBtn: getEl("resumeSpeakBtn"),
    stopSpeakBtn: getEl("stopSpeakBtn"),
    voiceStatusMsg: getEl("voiceStatusMsg"),

    videoLectureSection: getEl("videoLectureSection"),
    videoLectureTitle: getEl("videoLectureTitle"),
    videoStage: getEl("videoStage"),
    lectureCanvas: getEl("lectureCanvas"),
    gestureLayer: getEl("gestureLayer"),
    gestureHud: getEl("gestureHud"),
    audioOnlyOverlay: getEl("audioOnlyOverlay"),
    audioOnlyChapterText: getEl("audioOnlyChapterText"),
    playerOverlayControls: getEl("playerOverlayControls"),
    seekTimeline: getEl("seekTimeline"),
    muteBtn: getEl("muteBtn"),
    overlayVolSlider: getEl("overlayVolSlider"),
    timeDisplay: getEl("timeDisplay"),
    playerSettingsBtn: getEl("playerSettingsBtn"),
    playerSettingsMenu: getEl("playerSettingsMenu"),
    closeSettingsBtn: getEl("closeSettingsBtn"),
    videoLangSelect: getEl("videoLangSelect"),
    settingsVoiceSelect: getEl("settingsVoiceSelect"),
    videoQualitySelect: getEl("videoQualitySelect"),
    videoSpeedSelect: getEl("videoSpeedSelect"),
    subtitleToggleSelect: getEl("subtitleToggleSelect"),
    subtitleLangSelect: getEl("subtitleLangSelect"),
    videoFormatSelect: getEl("videoFormatSelect"),
    settingsPreviewVoiceBtn: getEl("settingsPreviewVoiceBtn"),
    settingsFullscreenBtn: getEl("settingsFullscreenBtn"),
    videoSubtitle: getEl("videoSubtitle"),
    chapterMarkers: getEl("chapterMarkers"),
    slideCounter: getEl("slideCounter"),
    videoPlayBtn: getEl("videoPlayBtn"),
    videoPauseBtn: getEl("videoPauseBtn"),
    videoResumeBtn: getEl("videoResumeBtn"),
    videoRestartBtn: getEl("videoRestartBtn"),
    videoPrevBtn: getEl("videoPrevBtn"),
    videoNextBtn: getEl("videoNextBtn"),
    zoomOutBtn: getEl("zoomOutBtn"),
    zoomResetBtn: getEl("zoomResetBtn"),
    zoomInBtn: getEl("zoomInBtn"),
    prevTopicNavBtn: getEl("prevTopicNavBtn"),
    nextTopicNavBtn: getEl("nextTopicNavBtn"),
    audioOnlyBtn: getEl("audioOnlyBtn"),
    pipBtn: getEl("pipBtn"),
    minimizePlayerBtn: getEl("minimizePlayerBtn"),
    expandPlayerBtn: getEl("expandPlayerBtn"),
    fullscreenBtn: getEl("fullscreenBtn"),
    downloadResSelect: getEl("downloadResSelect"),
    downloadFormatSelect: getEl("downloadFormatSelect"),
    videoExportBtn: getEl("videoExportBtn"),
    stopExportBtn: getEl("stopExportBtn"),
    downloadProgressInfo: getEl("downloadProgressInfo"),
    videoStatusMsg: getEl("videoStatusMsg"),
    markCompletedBtn: getEl("markCompletedBtn"),
  };

  const prefs = loadJson(PREFS_KEY, {
    hiVoice: "",
    enVoice: "",
    activeLang: "hi-IN",
    rate: 1,
    volume: 1,
    quality: "1080p",
    subtitlesOn: "on",
    subtitleLang: "both",
  });

  let allVoices = [];
  let currentMaterial = null;
  let topicNavCallbacks = { onPrevTopic: null, onNextTopic: null, onCompletionChange: null };

  // ---- 1. Indian Voice Studio ----
  function refreshVoices() {
    if (!("speechSynthesis" in window)) return [];
    allVoices = window.speechSynthesis.getVoices() || [];
    return allVoices;
  }

  function getVoicesFor(langPrefix, preferredLocale) {
    const voices = allVoices.length ? allVoices : refreshVoices();
    const exact = voices.filter((v) => v.lang && v.lang.toLowerCase() === preferredLocale.toLowerCase());
    const others = voices.filter(
      (v) =>
        v.lang &&
        v.lang.toLowerCase().startsWith(langPrefix) &&
        v.lang.toLowerCase() !== preferredLocale.toLowerCase()
    );
    return [...exact, ...others];
  }

  const ONLINE_INDIAN_VOICES = [
    { value: "__online__:hi|hi-IN-MadhurNeural|+0Hz|+0%", label: "1. Prof. Madhur (Male) — Hindi Standard Clear" },
    { value: "__online__:hi|hi-IN-SwaraNeural|+0Hz|+0%", label: "2. Prof. Swara (Female) — Hindi Warm Teacher" },
    { value: "__online__:hi|hi-IN-MadhurNeural|-12Hz|-8%", label: "3. Dr. Rajesh (Male) — Hindi Deep Senior Prof" },
    { value: "__online__:hi|hi-IN-SwaraNeural|+8Hz|+6%", label: "4. Neha Ma'am (Female) — Hindi Crisp Exam Coach" },
    { value: "__online__:hi|hi-IN-MadhurNeural|+8Hz|+4%", label: "5. Vikram Sir (Male) — Hindi Energetic Mentor" },
    { value: "__online__:hi|hi-IN-SwaraNeural|-8Hz|-6%", label: "6. Ananya Ma'am (Female) — Hindi Calm Easy Pace" },
    { value: "__online__:hi|hi-IN-MadhurNeural|+0Hz|+12%", label: "7. Karan Sir (Male) — Hindi Fast Revision" },
    { value: "__online__:hi|hi-IN-SwaraNeural|-4Hz|-10%", label: "8. Sunita Ma'am (Female) — Hindi Concept Guide" },
    { value: "__online__:bn|bn-IN-BashkarNeural|+0Hz|+0%", label: "বাংলা — Bashkar (Male, Bengali India)" },
    { value: "__online__:bn|bn-IN-TanishaaNeural|+0Hz|+0%", label: "বাংলা — Tanishaa (Female, Bengali India)" },
    { value: "__online__:mr|mr-IN-ManoharNeural|+0Hz|+0%", label: "मराठी — Manohar (Male, Marathi India)" },
    { value: "__online__:mr|mr-IN-AarohiNeural|+0Hz|+0%", label: "मराठी — Aarohi (Female, Marathi India)" },
    { value: "__online__:ta|ta-IN-ValluvarNeural|+0Hz|+0%", label: "தமிழ் — Valluvar (Male, Tamil India)" },
    { value: "__online__:ta|ta-IN-PallaviNeural|+0Hz|+0%", label: "தமிழ் — Pallavi (Female, Tamil India)" },
    { value: "__online__:te|te-IN-MohanNeural|+0Hz|+0%", label: "తెలుగు — Mohan (Male, Telugu India)" },
    { value: "__online__:te|te-IN-ShrutiNeural|+0Hz|+0%", label: "తెలుగు — Shruti (Female, Telugu India)" },
    { value: "__online__:gu|gu-IN-NiranjanNeural|+0Hz|+0%", label: "ગુજરાતી — Niranjan (Male, Gujarati India)" },
    { value: "__online__:gu|gu-IN-DhwaniNeural|+0Hz|+0%", label: "ગુજરાતી — Dhwani (Female, Gujarati India)" },
    { value: "__online__:kn|kn-IN-GaganNeural|+0Hz|+0%", label: "ಕನ್ನಡ — Gagan (Male, Kannada India)" },
    { value: "__online__:ml|ml-IN-MidhunNeural|+0Hz|+0%", label: "മലയാളം — Midhun (Male, Malayalam India)" },
    { value: "__online__:pa|pa-IN-GurpreetNeural|+0Hz|+0%", label: "ਪੰਜਾਬੀ — Gurpreet (Male, Punjabi India)" },
    { value: "__online__:ur|ur-IN-SalmanNeural|+0Hz|+0%", label: "اردو — Salman (Male, Urdu India)" },
  ];

  const ONLINE_ENGLISH_VOICES = [
    { value: "__online__:en-in|en-IN-PrabhatNeural|+0Hz|+0%", label: "Prabhat Sir (Male) — English India" },
    { value: "__online__:en-in|en-IN-NeerjaNeural|+0Hz|+0%", label: "Neerja Ma'am (Female) — English India" },
    { value: "__online__:en-in|en-IN-NeerjaExpressiveNeural|+0Hz|+0%", label: "Neerja Expressive (Female) — English India" },
    { value: "__online__:en-gb|en-GB-RyanNeural|+0Hz|+0%", label: "Ryan (Male) — English UK" },
    { value: "__online__:en-gb|en-GB-SoniaNeural|+0Hz|+0%", label: "Sonia (Female) — English UK" },
    { value: "__online__:en-us|en-US-GuyNeural|+0Hz|+0%", label: "Guy (Male) — English US" },
    { value: "__online__:en-us|en-US-JennyNeural|+0Hz|+0%", label: "Jenny (Female) — English US" },
    { value: "__online__:en-au|en-AU-WilliamNeural|+0Hz|+0%", label: "William (Male) — English Australia" },
  ];

  function fillSelectWithVoices(selectEl, list, savedName, isHindiGroup) {
    if (!selectEl) return;
    selectEl.innerHTML = "";
    list.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v.name;
      opt.textContent = `${v.name} (${v.lang})`;
      selectEl.appendChild(opt);
    });
    const onlineList = isHindiGroup ? ONLINE_INDIAN_VOICES : ONLINE_ENGLISH_VOICES;
    onlineList.forEach((ov) => {
      const opt = document.createElement("option");
      opt.value = ov.value;
      opt.textContent = ov.label;
      selectEl.appendChild(opt);
    });
    if (savedName && [...list.map((v) => v.name), ...onlineList.map((o) => o.value)].includes(savedName)) {
      selectEl.value = savedName;
    } else if (list.length === 0 && onlineList.length > 0) {
      selectEl.value = onlineList[0].value;
    }
  }

  function syncSettingsVoiceDropdown() {
    if (!pEls.settingsVoiceSelect) return;
    const isEn = pEls.videoLangSelect.value.startsWith("en");
    const list = isEn ? getVoicesFor("en", "en-IN") : getVoicesFor("hi", "hi-IN");
    const saved = isEn ? pEls.enVoiceSelect.value : pEls.hiVoiceSelect.value;
    fillSelectWithVoices(pEls.settingsVoiceSelect, list, saved, !isEn);
  }

  function populateVoiceLists() {
    if (!("speechSynthesis" in window)) {
      if (pEls.voiceStatusMsg) pEls.voiceStatusMsg.textContent = "Using AI Study Guru Online Voices.";
    } else {
      refreshVoices();
    }
    const hiVoices = getVoicesFor("hi", "hi-IN");
    const enVoices = getVoicesFor("en", "en-IN");

    fillSelectWithVoices(pEls.hiVoiceSelect, hiVoices, prefs.hiVoice, true);
    fillSelectWithVoices(pEls.enVoiceSelect, enVoices, prefs.enVoice, false);

    pEls.hiVoiceInfo.textContent = `✓ ${hiVoices.length + ONLINE_INDIAN_VOICES.length} Indian voices ready (Hindi, Bengali, Marathi, Tamil, Telugu, Gujarati, Kannada, Malayalam, Punjabi, Urdu).`;
    pEls.enVoiceInfo.textContent = `✓ ${enVoices.length + ONLINE_ENGLISH_VOICES.length} English voices ready (India, UK, US, Australia).`;

    syncSettingsVoiceDropdown();
  }

  function getSelectedVoiceObject(langCode) {
    const isEn = langCode.startsWith("en");
    const chosenName = isEn ? pEls.enVoiceSelect.value : pEls.hiVoiceSelect.value;
    if (chosenName && chosenName.startsWith("__online__:")) return null;
    if (!langCode.startsWith("hi") && !langCode.startsWith("en")) return null;
    const list = isEn ? getVoicesFor("en", "en-IN") : getVoicesFor("hi", "hi-IN");
    if (!list.length) return null;
    return list.find((v) => v.name === chosenName) || list[0];
  }

  function getOnlineTtsSpec(langCode) {
    const isEn = langCode.startsWith("en");
    const chosenName = isEn ? pEls.enVoiceSelect.value : pEls.hiVoiceSelect.value;
    if (chosenName && chosenName.startsWith("__online__:")) {
      const parts = chosenName.replace("__online__:", "").split("|");
      return {
        lang: parts[0] || "hi",
        voice: parts[1] || "",
        pitch: parts[2] || "+0Hz",
        rate: parts[3] || "+0%",
      };
    }
    return { lang: (langCode || "hi-IN").toLowerCase(), voice: "", pitch: "+0Hz", rate: "+0%" };
  }

  function buildTtsUrl(langCode, textChunk) {
    const spec = getOnlineTtsSpec(langCode);
    const params = new URLSearchParams({
      lang: spec.lang,
      q: textChunk,
    });
    if (spec.voice) params.set("voice", spec.voice);
    if (spec.pitch) params.set("pitch", spec.pitch);
    if (spec.rate) params.set("rate", spec.rate);
    return `/api/tts?${params.toString()}`;
  }

  function getOnlineTtsLang(langCode) {
    return getOnlineTtsSpec(langCode).lang;
  }

  function getOnlineTtsRateMult() {
    return 1;
  }

  function previewVoice(langCode) {
    const voiceObj = getSelectedVoiceObject(langCode);
    const sample = langCode.startsWith("hi")
      ? "नमस्ते! मैं एआई स्टडी गुरु हूँ। आज हम यह विषय सरल भाषा में सीखेंगे।"
      : "Hello! Welcome to AI Study Guru. Let us learn this topic step by step.";
    if (!("speechSynthesis" in window) || !voiceObj) {
      const shortLang = getOnlineTtsLang(langCode);
      if (lec.ttsAudio) {
        try { lec.ttsAudio.pause(); } catch {}
      }
      const audio = new Audio(buildTtsUrl(langCode, sample));
      audio.volume = Number(prefs.volume ?? 1);
      lec.ttsAudio = audio;
      pEls.voiceStatusMsg.style.color = "#1e40af";
      pEls.voiceStatusMsg.textContent = `Previewing: AI Study Guru Online ${shortLang.toUpperCase()} Voice`;
      audio.play().catch(() => {
        pEls.voiceStatusMsg.style.color = "#9a3412";
        pEls.voiceStatusMsg.textContent = "Click anywhere on the page first, then click Preview.";
      });
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(sample);
    u.lang = langCode;
    if (voiceObj) u.voice = voiceObj;
    u.rate = Math.min(3, Math.max(0.5, Number(prefs.rate) || 1));
    u.volume = Number(prefs.volume ?? 1);
    pEls.voiceStatusMsg.style.color = "#1e40af";
    pEls.voiceStatusMsg.textContent = `Previewing: ${voiceObj ? voiceObj.name : langCode}`;
    window.speechSynthesis.speak(u);
  }

  function buildDiagramComponents(mermaidCode) {
    if (!mermaidCode) return { nodes: [], edges: [] };
    const nodesMap = new Map();
    const edges = [];
    mermaidCode.split("\n").map((l) => l.trim()).filter(Boolean).forEach((line) => {
      if (/^(flowchart|graph|sequenceDiagram|stateDiagram|classDiagram|erDiagram|subgraph|end)/i.test(line)) return;
      const m = line.match(/([A-Za-z0-9_]+)(?:\[([^\]]+)\]|\(([^)]+)\)|\{([^}]+)\})?\s*--+[>|.]*\s*(?:\|([^|]+)\|)?\s*([A-Za-z0-9_]+)(?:\[([^\]]+)\]|\(([^)]+)\)|\{([^}]+)\})?/);
      if (m) {
        const fromId = m[1];
        const fromLabel = m[2] || m[3] || m[4] || fromId;
        const edgeLabel = m[5] || "";
        const toId = m[6];
        const toLabel = m[7] || m[8] || m[9] || toId;
        if (!nodesMap.has(fromId)) nodesMap.set(fromId, { id: fromId, label: fromLabel });
        if (!nodesMap.has(toId)) nodesMap.set(toId, { id: toId, label: toLabel });
        edges.push({ from: fromId, to: toId, label: edgeLabel });
      }
    });
    return { nodes: Array.from(nodesMap.values()), edges };
  }

  function buildFullTopicSpeech(mat, langCode) {
    const c = mat.content || {};
    const isHi = langCode.startsWith("hi");
    const parts = [];
    if (isHi) {
      if (c.definitionHi) parts.push(`परिभाषा: ${c.definitionHi}`);
      if (c.explanationHi) parts.push(`विस्तृत व्याख्या: ${c.explanationHi}`);
      const pts = (c.keyConcepts || []).map((k) => k.hi).filter(Boolean);
      if (pts.length) parts.push(`मुख्य बिंदु: ${pts.join("। ")}`);
      const exs = (c.practicalExamples || []).map((e) => e.hi).filter(Boolean);
      if (exs.length) parts.push(`व्यावहारिक उदाहरण: ${exs.join("। ")}`);
    } else {
      if (c.definitionEn) parts.push(`Definition: ${c.definitionEn}`);
      if (c.explanationEn) parts.push(`Detailed Explanation: ${c.explanationEn}`);
      const pts = (c.keyConcepts || []).map((k) => k.en).filter(Boolean);
      if (pts.length) parts.push(`Key Points: ${pts.join(". ")}`);
      const exs = (c.practicalExamples || []).map((e) => `${e.title}: ${e.en}`).filter(Boolean);
      if (exs.length) parts.push(`Practical Examples: ${exs.join(". ")}`);
    }
    return parts.join(". ");
  }

  function setVoiceButtons(playing, paused) {
    pEls.speakBtn.disabled = playing && !paused;
    pEls.pauseSpeakBtn.disabled = !playing || paused;
    pEls.resumeSpeakBtn.disabled = !paused;
    pEls.stopSpeakBtn.disabled = !playing && !paused;
  }

  // ---- 2. YouTube / MX-Style Video Player ----
  const lec = {
    chapters: [],
    chapterIdx: 0,
    pointIdx: 0,
    currentTimeSec: 0,
    totalDurationSec: 0,
    isPlaying: false,
    isMuted: false,
    brightness: 1,
    zoom: 1,
    panX: 0,
    panY: 0,
    diagramData: null,
    diagramImage: null,
    pdfPageImage: null,
    penPhase: 0,
    ttsAudio: null,
    playToken: 0,
    clockId: null,
    fallbackTimerId: null,
    hudTimerId: null,
    hideTimerId: null,
    recorder: null,
    recordStream: null,
    recordPumpId: null,
    recordedChunks: [],
    pipVideo: null,
  };

  function showHud(text) {
    if (!pEls.gestureHud) return;
    clearTimeout(lec.hudTimerId);
    pEls.gestureHud.textContent = text;
    pEls.gestureHud.classList.remove("hidden");
    lec.hudTimerId = setTimeout(() => {
      pEls.gestureHud.classList.add("hidden");
    }, 900);
  }

  function showControlsTemporarily() {
    pEls.videoStage?.classList.remove("controls-hidden");
    clearTimeout(lec.hideTimerId);
    if (lec.isPlaying) {
      lec.hideTimerId = setTimeout(() => {
        if (lec.isPlaying && pEls.playerSettingsMenu.classList.contains("hidden")) {
          pEls.videoStage?.classList.add("controls-hidden");
        }
      }, 3200);
    }
  }

  function getSupportedFormats() {
    if (!("MediaRecorder" in window)) return [];
    const candidates = [
      { mime: "video/webm;codecs=vp9", label: "WEBM (VP9)", ext: "webm" },
      { mime: "video/webm;codecs=vp8", label: "WEBM (VP8)", ext: "webm" },
      { mime: "video/webm", label: "WEBM", ext: "webm" },
      { mime: "video/mp4;codecs=avc1", label: "MP4 (H.264)", ext: "mp4" },
      { mime: "video/mp4", label: "MP4", ext: "mp4" },
    ];
    return candidates.filter((c) => {
      try {
        return MediaRecorder.isTypeSupported(c.mime);
      } catch {
        return false;
      }
    });
  }

  function populateFormatSelects() {
    const formats = getSupportedFormats();
    [pEls.videoFormatSelect, pEls.downloadFormatSelect].forEach((sel) => {
      if (!sel) return;
      sel.innerHTML = "";
      if (!formats.length) {
        const opt = document.createElement("option");
        opt.value = "";
        opt.textContent = "Not supported in browser";
        sel.appendChild(opt);
        return;
      }
      formats.forEach((f) => {
        const opt = document.createElement("option");
        opt.value = f.mime;
        opt.dataset.ext = f.ext;
        opt.textContent = f.label;
        sel.appendChild(opt);
      });
    });
  }

  function applyCanvasResolution(resKey) {
    const spec = RESOLUTIONS[resKey] || RESOLUTIONS["1080p"];
    if ((resKey === "1440p" || resKey === "2160p") && navigator.deviceMemory && navigator.deviceMemory < 4) {
      pEls.videoStatusMsg.style.color = "#9a3412";
      pEls.videoStatusMsg.textContent = `Note: ${spec.label} uses higher memory on <4GB RAM devices.`;
    }
    pEls.lectureCanvas.width = spec.w;
    pEls.lectureCanvas.height = spec.h;
    drawCurrentChapter();
  }

  function buildChapters(mat, langCode) {
    const c = mat.content || {};
    const isHi = langCode.startsWith("hi");
    const topicLabel = `${mat.topicCode ? mat.topicCode + " " : ""}${mat.topicTitle}`;
    const list = [];

    list.push({
      shortLabel: isHi ? "1. परिचय" : "1. Meaning",
      title: isHi ? "1. यह क्या है? (परिभाषा)" : "1. What It Means (Definition)",
      points: [topicLabel, isHi ? c.definitionHi || c.definitionEn || "" : c.definitionEn || ""],
      subEn: `Definition: ${c.definitionEn || ""}`,
      subHi: `परिभाषा: ${c.definitionHi || ""}`,
      narration: isHi
        ? `विषय ${topicLabel}। आइए समझते हैं यह क्या है। ${c.definitionHi || ""}`
        : `Topic ${topicLabel}. Let us understand what it means. ${c.definitionEn || ""}`,
    });

    const expHi = (c.explanationHi || "").split(/\n+/).filter(Boolean);
    const expEn = (c.explanationEn || "").split(/\n+/).filter(Boolean);
    list.push({
      shortLabel: isHi ? "2. कार्यप्रणाली" : "2. How It Works",
      title: isHi ? "2. यह क्यों और कैसे काम करता है?" : "2. Why Introduced & How It Works",
      points: (isHi ? expHi : expEn).slice(0, 4),
      subEn: (c.explanationEn || "").slice(0, 220),
      subHi: (c.explanationHi || "").slice(0, 220),
      narration: isHi ? c.explanationHi || c.explanationEn || "" : c.explanationEn || "",
    });

    const concepts = (c.keyConcepts || []).map((k) => (isHi ? k.hi || k.en : k.en)).filter(Boolean);
    if (concepts.length) {
      list.push({
        shortLabel: isHi ? "3. उपयोग" : "3. Key Uses",
        title: isHi ? "3. कहाँ और कैसे उपयोग होता है?" : "3. Where & How It Is Used",
        points: concepts.slice(0, 5),
        subEn: (c.keyConcepts || []).map((k) => k.en).slice(0, 2).join(" • "),
        subHi: (c.keyConcepts || []).map((k) => k.hi).slice(0, 2).join(" • "),
        narration: (isHi ? "मुख्य बिंदु और उपयोग: " : "Key concepts and usage: ") + concepts.join(". "),
      });
    }

    const examples = (c.practicalExamples || [])
      .map((ex) => `${ex.title ? ex.title + ": " : ""}${isHi ? ex.hi || ex.en : ex.en}`)
      .filter(Boolean);
    if (examples.length) {
      list.push({
        shortLabel: isHi ? "4. उदाहरण" : "4. Examples",
        title: isHi ? "4. व्यावहारिक उदाहरण" : "4. Practical Real-Life Examples",
        points: examples.slice(0, 3),
        subEn: (c.practicalExamples || []).map((ex) => ex.en).slice(0, 1).join(""),
        subHi: (c.practicalExamples || []).map((ex) => ex.hi).slice(0, 1).join(""),
        narration: (isHi ? "व्यावहारिक उदाहरण: " : "Practical examples: ") + examples.join(". "),
      });
    }

    const diag = window.AIStudyGuruDiagrams?.getDiagramForTopic(mat);
    if (diag && diag.components && diag.components.length) {
      list.push({
        shortLabel: isHi ? "5. डायग्राम" : "5. Diagram",
        title: isHi ? `5. नोटबुक डायग्राम: ${diag.diagramType}` : `5. Notebook Diagram: ${diag.diagramType}`,
        isDiagram: true,
        zoomTarget: 1,
        points: [diag.overviewHi || diag.overviewEn || "Complete diagram structure"],
        subEn: `${diag.diagramType}: ${diag.overviewEn || ""}`,
        subHi: `${diag.diagramType}: ${diag.overviewHi || ""}`,
        narration: isHi
          ? `आइए अब ${diag.diagramType} का पूरा डायग्राम समझते हैं। ${diag.overviewHi || ""}`
          : `Let us understand the complete ${diag.diagramType}. ${diag.overviewEn || ""}`,
      });

      diag.components.forEach((comp, nIdx) => {
        const compName = isHi ? (comp.nameHi || comp.name) : comp.name;
        const connList = comp.connectsTo && comp.connectsTo.length ? comp.connectsTo.join(", ") : "";
        const connEn = connList ? `Connects to: ${connList}.` : "Final stage in this diagram.";
        const connHi = connList ? `यह आगे ${connList} से जुड़ता है।` : "यह इस प्रक्रिया का अंतिम भाग है।";
        const exEn = comp.exampleEn ? `Example: ${comp.exampleEn}` : "";
        const exHi = comp.exampleHi ? `उदाहरण: ${comp.exampleHi}` : "";

        list.push({
          shortLabel: `5.${nIdx + 1} ${comp.name.slice(0, 13)}`,
          title: isHi ? `भाग ${nIdx + 1}: ${compName}` : `Component ${nIdx + 1}: ${comp.name}`,
          isDiagram: true,
          zoomTarget: 1.32,
          highlightIndex: nIdx,
          highlightLabel: comp.name,
          points: [comp.name, isHi ? comp.roleHi : comp.roleEn],
          subEn: `${comp.name}: ${comp.roleEn} ${connEn} ${exEn}`.trim(),
          subHi: `${compName}: ${comp.roleHi} ${connHi} ${exHi}`.trim(),
          narration: isHi
            ? `भाग ${nIdx + 1}, ${compName}। ${comp.roleHi} ${connHi} ${exHi}`
            : `Component ${nIdx + 1}, ${comp.name}. ${comp.roleEn} ${connEn} ${exEn}`,
        });
      });

      list.push({
        shortLabel: isHi ? "5.x पूर्ण दृश्य" : "5.x Full View",
        title: isHi ? "पूर्ण डायग्राम पर वापसी" : "Return to Complete Diagram",
        isDiagram: true,
        zoomTarget: 1,
        points: [isHi ? "सभी घटकों का एक साथ सारांश" : "Complete end-to-end diagram summary"],
        subEn: `Complete ${diag.diagramType} (${diag.sourceRef}).`,
        subHi: `संपूर्ण ${diag.diagramType} का पुनरावलोकन।`,
        narration: isHi
          ? `सभी घटकों को समझने के बाद अब पूरा ${diag.diagramType} एक साथ देखें।`
          : `After examining each component, here is the complete ${diag.diagramType} together.`,
      });
    }

    if (c.numericalExample && c.numericalExample.applicable) {
      const num = c.numericalExample;
      list.push({
        shortLabel: isHi ? "6. न्यूमेरिकल" : "6. Numerical",
        title: isHi ? "6. संख्यात्मक उदाहरण" : "6. Numerical Example",
        points: [
          isHi ? num.problemHi || num.problemEn || "" : num.problemEn || "",
          ...(num.solutionSteps || []).slice(0, 4),
        ],
        subEn: (num.solutionSteps || []).slice(0, 2).join(" | "),
        subHi: (num.solutionSteps || []).slice(0, 2).join(" | "),
        narration: (isHi ? "संख्यात्मक उदाहरण: " : "Numerical example: ") + (num.solutionSteps || []).join(". "),
      });
    }

    list.push({
      shortLabel: isHi ? "सारांश" : "Recap",
      title: isHi ? "अंतिम सारांश (Quick Recap)" : "Quick Topic Recap",
      points: [
        isHi ? `परिभाषा: ${(c.definitionHi || "").slice(0, 120)}` : `Summary: ${(c.definitionEn || "").slice(0, 120)}`,
        ...(c.shortQuestions || []).slice(0, 2).map((q) => `Q: ${q.question}`),
      ],
      subEn: `Recap of ${topicLabel}.`,
      subHi: `${topicLabel} का सारांश।`,
      narration: isHi
        ? `सारांश: आज हमने ${topicLabel} सीखा। अब नीचे दिए गए प्रश्नों का अभ्यास करें।`
        : `To recap, today we learned ${topicLabel}. Now practice the exam questions below.`,
    });

    // Compute realistic chapter durations & start times
    let cursor = 0;
    list.forEach((ch) => {
      const words = (ch.narration || "").split(/\s+/).filter(Boolean).length;
      ch.durationSec = Math.max(8, Math.round(words / 2.2));
      ch.startSec = cursor;
      cursor += ch.durationSec;
    });
    lec.totalDurationSec = cursor;
    return list;
  }

  function wrapText(ctx, text, x, y, maxW, lineH, maxLines) {
    const words = String(text || "").split(/\s+/);
    let line = "";
    let curY = y;
    let count = 0;
    for (let i = 0; i < words.length; i += 1) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, curY);
        line = words[i];
        curY += lineH;
        count += 1;
        if (count >= maxLines) return curY;
      } else {
        line = test;
      }
    }
    if (line && count < maxLines) {
      ctx.fillText(line, x, curY);
      curY += lineH;
    }
    return curY;
  }

  function updateTimelineUi() {
    const pct = lec.totalDurationSec > 0 ? Math.min(100, (lec.currentTimeSec / lec.totalDurationSec) * 100) : 0;
    if (pEls.seekTimeline) pEls.seekTimeline.value = pct.toFixed(1);
    if (pEls.timeDisplay) {
      pEls.timeDisplay.textContent = `${formatTime(lec.currentTimeSec)} / ${formatTime(lec.totalDurationSec)}`;
    }
  }

  function drawTeacherPenMark(ctx, lineX, lineY, lineW, S, phase) {
    const sweep = Math.max(0.18, Math.min(1, phase || 0.75));
    const endX = lineX + lineW * sweep;
    ctx.save();
    // Red teacher underline mark
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 5 * S;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(lineX, lineY);
    ctx.quadraticCurveTo(lineX + (endX - lineX) * 0.5, lineY + 6 * S, endX, lineY);
    ctx.stroke();

    // Glowing red pen tip + pen body
    ctx.fillStyle = "rgba(239, 68, 68, 0.28)";
    ctx.beginPath();
    ctx.arc(endX, lineY - 4 * S, 16 * S, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(endX, lineY - 4 * S, 6 * S, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(endX + 4 * S, lineY - 8 * S);
    ctx.rotate(-Math.PI / 5);
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2 * S;
    ctx.fillRect(0, -10 * S, 44 * S, 14 * S);
    ctx.strokeRect(0, -10 * S, 44 * S, 14 * S);
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.moveTo(0, -10 * S);
    ctx.lineTo(-12 * S, -3 * S);
    ctx.lineTo(0, 4 * S);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCurrentChapter() {
    const canvas = pEls.lectureCanvas;
    if (!canvas || !lec.chapters.length) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const S = W / 1920;
    const ch = lec.chapters[lec.chapterIdx];

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#1e3a8a";
    ctx.fillRect(0, 0, W, 110 * S);
    ctx.fillStyle = "#ffffff";
    ctx.font = `bold ${Math.round(36 * S)}px Segoe UI, sans-serif`;
    ctx.fillText(`AI Study Guru • Unit ${currentMaterial?.unitNumber || ""} • ${currentMaterial?.topicCode || ""}`, 56 * S, 68 * S);

    ctx.fillStyle = "#38bdf8";
    ctx.font = `bold ${Math.round(48 * S)}px Segoe UI, sans-serif`;
    ctx.fillText(ch.title, 60 * S, 190 * S);

    if (ch.isDiagram && lec.diagramData && window.AIStudyGuruDiagrams) {
      const box = { x: 70 * S, y: 225 * S, w: W - 140 * S, h: 680 * S };
      const effectiveZoom = (ch.zoomTarget || 1) * lec.zoom;
      window.AIStudyGuruDiagrams.drawNotebookDiagramOnCanvas(
        ctx,
        lec.diagramData,
        box,
        S,
        ch.highlightIndex !== undefined ? ch.highlightIndex : -1,
        effectiveZoom
      );
      if (ch.highlightLabel) {
        ctx.fillStyle = "rgba(220, 38, 38, 0.92)";
        ctx.fillRect(box.x + 20 * S, box.y + box.h - 68 * S, box.w - 40 * S, 52 * S);
        ctx.fillStyle = "#fef08a";
        ctx.font = `bold ${Math.round(24 * S)}px Segoe UI, sans-serif`;
        ctx.fillText(`▶ Explaining: ${ch.highlightLabel}`, box.x + 36 * S, box.y + box.h - 33 * S);
      }
    } else if (ch.isDiagram && lec.diagramImage) {
      const boxX = 80 * S;
      const boxY = 230 * S;
      const boxW = W - 160 * S;
      const boxH = 660 * S;

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxX, boxY, boxW, boxH);
      ctx.clip();

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(boxX, boxY, boxW, boxH);

      const effectiveZoom = (ch.zoomTarget || 1) * lec.zoom;
      const img = lec.diagramImage;
      const baseScale = Math.min((boxW - 60 * S) / img.width, (boxH - 60 * S) / img.height);
      const drawW = img.width * baseScale * effectiveZoom;
      const drawH = img.height * baseScale * effectiveZoom;

      let offsetX = (boxW - drawW) / 2 + lec.panX * S;
      let offsetY = (boxH - drawH) / 2 + lec.panY * S;
      if (ch.highlightIndex !== undefined && ch.totalNodes > 1) {
        const ratio = ch.highlightIndex / (ch.totalNodes - 1) - 0.5;
        offsetX -= ratio * drawW * 0.25;
      }
      ctx.drawImage(img, boxX + offsetX, boxY + offsetY, drawW, drawH);

      if (ch.highlightLabel) {
        ctx.fillStyle = "rgba(37, 99, 235, 0.92)";
        ctx.fillRect(boxX + 24 * S, boxY + 20 * S, 620 * S, 64 * S);
        ctx.fillStyle = "#fde047";
        ctx.font = `bold ${Math.round(30 * S)}px Segoe UI, sans-serif`;
        ctx.fillText(`▶ Focus: ${ch.highlightLabel}`, boxX + 44 * S, boxY + 62 * S);
      }
      ctx.restore();
    } else {
      const hasPdf = !!lec.pdfPageImage;
      let textX = 80 * S;
      let textW = W - 160 * S;

      if (hasPdf) {
        // Draw Handwritten PDF Page on Left + Red Pen Focus Band
        const pBoxX = 50 * S;
        const pBoxY = 215 * S;
        const pBoxW = 730 * S;
        const pBoxH = 695 * S;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(pBoxX, pBoxY, pBoxW, pBoxH);
        const pImg = lec.pdfPageImage;
        const pScale = Math.min((pBoxW - 16 * S) / pImg.width, (pBoxH - 16 * S) / pImg.height);
        const pDrawW = pImg.width * pScale;
        const pDrawH = pImg.height * pScale;
        const px = pBoxX + (pBoxW - pDrawW) / 2;
        const py = pBoxY + (pBoxH - pDrawH) / 2;
        ctx.drawImage(pImg, px, py, pDrawW, pDrawH);

        // Pen highlight band moving down the PDF page with active point
        const ptsLen = Math.max(1, (ch.points || []).length);
        const bandH = pDrawH / ptsLen;
        const bandY = py + (lec.pointIdx % ptsLen) * bandH;
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 4 * S;
        ctx.strokeRect(px + 6 * S, bandY + 4 * S, pDrawW - 12 * S, Math.max(36 * S, bandH - 8 * S));
        drawTeacherPenMark(ctx, px + 18 * S, bandY + Math.min(bandH - 10 * S, 44 * S), pDrawW - 40 * S, S, lec.penPhase || 0.7);

        textX = 820 * S;
        textW = W - textX - 50 * S;
      }

      let curY = 270 * S;
      const effectiveZoom = lec.zoom;
      ctx.save();
      ctx.translate(lec.panX * S, lec.panY * S);
      (ch.points || []).forEach((pt, idx) => {
        const active = idx === lec.pointIdx;
        if (active) {
          ctx.fillStyle = "rgba(37, 99, 235, 0.35)";
          ctx.fillRect(textX - 24 * S, curY - 42 * S, textW + 40 * S, 125 * S);
        }
        ctx.fillStyle = active ? "#fde047" : "#e2e8f0";
        const fSize = Math.round((active ? (hasPdf ? 32 : 36) : (hasPdf ? 28 : 32)) * S * Math.min(1.3, effectiveZoom));
        ctx.font = `${active ? "bold " : ""}${fSize}px Segoe UI, sans-serif`;
        const nextY = wrapText(ctx, `• ${pt}`, textX, curY, textW, 42 * S, 3);
        if (active) {
          drawTeacherPenMark(ctx, textX, nextY - 4 * S, Math.min(textW * 0.85, 640 * S), S, lec.penPhase || 0.75);
        }
        curY = nextY + 28 * S;
      });
      ctx.restore();
    }

    // Subtitles burned into canvas for exported video + shown in overlay
    const subOn = pEls.subtitleToggleSelect.value === "on";
    const subLang = pEls.subtitleLangSelect.value;
    let subText = "";
    if (subOn) {
      if (subLang === "hi") subText = ch.subHi || ch.narration;
      else if (subLang === "en") subText = ch.subEn || ch.narration;
      else subText = `${ch.subHi || ""} | ${ch.subEn || ""}`.trim();
    }

    ctx.fillStyle = "rgba(2, 6, 23, 0.92)";
    ctx.fillRect(0, H - 140 * S, W, 140 * S);
    if (subText) {
      ctx.fillStyle = "#f8fafc";
      ctx.font = `${Math.round(28 * S)}px Segoe UI, sans-serif`;
      wrapText(ctx, subText.slice(0, 210), 50 * S, H - 90 * S, W - 100 * S, 38 * S, 2);
    }

    pEls.videoSubtitle.classList.toggle("hidden", !subOn);
    pEls.videoSubtitle.textContent = subText || "Subtitles OFF";
    pEls.slideCounter.textContent = `Ch ${lec.chapterIdx + 1}/${lec.chapters.length}`;
    pEls.audioOnlyChapterText.textContent = `${ch.title} — ${subText}`;

    pEls.chapterMarkers.querySelectorAll(".chapter-pill").forEach((pill, idx) => {
      pill.classList.toggle("active", idx === lec.chapterIdx);
    });
    updateTimelineUi();
  }

  function renderChapterMarkers() {
    pEls.chapterMarkers.innerHTML = "";
    lec.chapters.forEach((ch, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `chapter-pill ${idx === lec.chapterIdx ? "active" : ""}`;
      btn.textContent = ch.shortLabel;
      btn.addEventListener("click", () => {
        jumpToChapter(idx, lec.isPlaying);
      });
      pEls.chapterMarkers.appendChild(btn);
    });
  }

  function captureMermaidDiagram() {
    lec.diagramImage = null;
    const svgEl = document.querySelector("#topicContentArea .mermaid svg");
    if (!svgEl) return;
    try {
      const data = new XMLSerializer().serializeToString(svgEl);
      const blob = new Blob([data], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        lec.diagramImage = img;
        URL.revokeObjectURL(url);
        drawCurrentChapter();
      };
      img.src = url;
    } catch {
      lec.diagramImage = null;
    }
  }

  function saveLectureProgress() {
    if (!currentMaterial) return;
    const all = loadJson(PROGRESS_KEY, {});
    all[`${currentMaterial.unitId}/${currentMaterial.topicId}`] = lec.chapterIdx;
    saveJson(PROGRESS_KEY, all);
  }

  function syncPlayPauseButtons() {
    pEls.videoPlayBtn.classList.toggle("hidden", lec.isPlaying);
    pEls.videoPauseBtn.classList.toggle("hidden", !lec.isPlaying);
  }

  function stopAllAudio() {
    lec.playToken += 1;
    clearTimeout(lec.fallbackTimerId);
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    if (lec.ttsAudio) {
      try {
        lec.ttsAudio.onended = null;
        lec.ttsAudio.onerror = null;
        lec.ttsAudio.pause();
        lec.ttsAudio.src = "";
      } catch {}
      lec.ttsAudio = null;
    }
  }

  function stopLecturePlayback() {
    clearInterval(lec.clockId);
    clearTimeout(lec.hideTimerId);
    lec.isPlaying = false;
    stopAllAudio();
    syncPlayPauseButtons();
    pEls.videoStage?.classList.remove("controls-hidden");
  }

  function jumpToChapter(idx, autoResume = false) {
    const wasPlaying = autoResume || lec.isPlaying;
    stopLecturePlayback();
    lec.chapterIdx = Math.max(0, Math.min(lec.chapters.length - 1, idx));
    lec.pointIdx = 0;
    lec.currentTimeSec = lec.chapters[lec.chapterIdx]?.startSec || 0;
    drawCurrentChapter();
    if (wasPlaying) startLecturePlayback();
  }

  function seekToTime(targetSec) {
    const clamped = Math.max(0, Math.min(lec.totalDurationSec - 0.1, targetSec));
    let foundIdx = 0;
    for (let i = 0; i < lec.chapters.length; i += 1) {
      if (clamped >= lec.chapters[i].startSec) foundIdx = i;
    }
    const ch = lec.chapters[foundIdx];
    const progressInCh = ch.durationSec > 0 ? (clamped - ch.startSec) / ch.durationSec : 0;
    const ptsCount = (ch.points || []).length || 1;
    const wasPlaying = lec.isPlaying;

    if (foundIdx !== lec.chapterIdx) {
      stopLecturePlayback();
      lec.chapterIdx = foundIdx;
      lec.currentTimeSec = clamped;
      lec.pointIdx = Math.min(ptsCount - 1, Math.floor(progressInCh * ptsCount));
      drawCurrentChapter();
      if (wasPlaying) startLecturePlayback();
    } else {
      lec.currentTimeSec = clamped;
      lec.pointIdx = Math.min(ptsCount - 1, Math.floor(progressInCh * ptsCount));
      drawCurrentChapter();
    }
  }

  function seekBySeconds(delta) {
    seekToTime(lec.currentTimeSec + delta);
    showHud(delta < 0 ? `⏪ ${delta}s` : `⏩ +${delta}s`);
    showControlsTemporarily();
  }

  function startLecturePlayback() {
    if (!lec.chapters.length) return;
    stopAllAudio();
    lec.isPlaying = true;
    syncPlayPauseButtons();
    showControlsTemporarily();
    playCurrentChapter();
  }

  function splitNarrationSentences(text) {
    const raw = String(text || "").trim();
    if (!raw) return [];
    const parts = raw.split(/(?<=[।.!?])\s+/).map((s) => s.trim()).filter(Boolean);
    const chunks = [];
    parts.forEach((p) => {
      if (p.length <= 160) {
        chunks.push(p);
      } else {
        const words = p.split(/\s+/);
        let buf = "";
        words.forEach((w) => {
          if ((buf + " " + w).length > 150 && buf) {
            chunks.push(buf.trim());
            buf = w;
          } else {
            buf = buf ? `${buf} ${w}` : w;
          }
        });
        if (buf.trim()) chunks.push(buf.trim());
      }
    });
    return chunks.length ? chunks : [raw];
  }

  function playCurrentChapter() {
    if (!lec.isPlaying) return;
    const ch = lec.chapters[lec.chapterIdx];
    if (!ch) {
      stopLecturePlayback();
      pEls.videoStatusMsg.style.color = "#065f46";
      pEls.videoStatusMsg.textContent = "Lecture completed! Full narration & slides verified.";
      topicNavCallbacks.onLecturePlaybackVerified?.();
      finishRecordingIfActive();
      return;
    }

    saveLectureProgress();
    lec.currentTimeSec = Math.max(lec.currentTimeSec, ch.startSec);
    drawCurrentChapter();

    const speed = Number(pEls.videoSpeedSelect.value) || 1;
    clearInterval(lec.clockId);
    lec.clockId = setInterval(() => {
      if (!lec.isPlaying) return;
      lec.currentTimeSec = Math.min(ch.startSec + ch.durationSec, lec.currentTimeSec + 0.25 * speed);
      lec.penPhase = (lec.penPhase + 0.14) % 1;
      drawCurrentChapter();
    }, 250);

    const langCode = pEls.videoLangSelect.value;
    const voiceObj = getSelectedVoiceObject(langCode);
    const effectiveVol = lec.isMuted ? 0 : Number(prefs.volume ?? 1);

    if (!("speechSynthesis" in window) || !voiceObj) {
      // Server-side Free Indian TTS fallback so Student Portal always has audio even without local OS voices
      stopAllAudio();
      const myToken = lec.playToken;
      const sentences = splitNarrationSentences(ch.narration);
      const ptsCount = (ch.points || []).length || 1;
      const shortLang = getOnlineTtsLang(langCode);
      let sentIdx = 0;

      function playNextServerTts() {
        if (!lec.isPlaying || myToken !== lec.playToken) return;
        if (sentIdx >= sentences.length) {
          clearTimeout(lec.fallbackTimerId);
          lec.fallbackTimerId = setTimeout(() => {
            if (!lec.isPlaying || myToken !== lec.playToken) return;
            lec.chapterIdx += 1;
            lec.pointIdx = 0;
            playCurrentChapter();
          }, Math.max(300, Math.round(700 / speed)));
          return;
        }
        lec.pointIdx = Math.min(ptsCount - 1, Math.floor((sentIdx / Math.max(1, sentences.length)) * ptsCount));
        drawCurrentChapter();
        const textChunk = sentences[sentIdx];
        pEls.videoStatusMsg.style.color = "#1e40af";
        pEls.videoStatusMsg.textContent = `Playing Chapter ${lec.chapterIdx + 1}/${lec.chapters.length} (Online ${shortLang.toUpperCase()} Voice)...`;

        const audio = new Audio(buildTtsUrl(langCode, textChunk));
        audio.volume = effectiveVol;
        audio.playbackRate = Math.min(2.5, Math.max(0.7, speed * getOnlineTtsRateMult(langCode)));
        lec.ttsAudio = audio;
        let settled = false;
        audio.onended = () => {
          if (settled || !lec.isPlaying || myToken !== lec.playToken) return;
          settled = true;
          sentIdx += 1;
          playNextServerTts();
        };
        const handleErr = () => {
          if (settled || !lec.isPlaying || myToken !== lec.playToken) return;
          settled = true;
          sentIdx += 1;
          clearTimeout(lec.fallbackTimerId);
          lec.fallbackTimerId = setTimeout(() => {
            if (lec.isPlaying && myToken === lec.playToken) playNextServerTts();
          }, Math.max(1200, (textChunk.length * 55) / speed));
        };
        audio.onerror = handleErr;
        audio.play().catch(handleErr);
      }
      playNextServerTts();
      return;
    }

    window.speechSynthesis.cancel();
    const sentences = splitNarrationSentences(ch.narration);
    const ptsCount = (ch.points || []).length || 1;
    let sentIdx = 0;

    // Chrome/Edge keep-alive so long speech never silently pauses
    const keepAliveId = setInterval(() => {
      if (!lec.isPlaying) {
        clearInterval(keepAliveId);
        return;
      }
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }, 9000);

    function speakNextSentence() {
      if (!lec.isPlaying) {
        clearInterval(keepAliveId);
        return;
      }
      if (sentIdx >= sentences.length) {
        clearInterval(keepAliveId);
        // Suitable pause (800ms) between sections before advancing
        clearTimeout(lec.fallbackTimerId);
        lec.fallbackTimerId = setTimeout(() => {
          if (!lec.isPlaying) return;
          lec.chapterIdx += 1;
          lec.pointIdx = 0;
          playCurrentChapter();
        }, Math.max(300, Math.round(800 / speed)));
        return;
      }

      const nextPt = Math.min(ptsCount - 1, Math.floor((sentIdx / sentences.length) * ptsCount));
      if (nextPt !== lec.pointIdx) {
        lec.pointIdx = nextPt;
        drawCurrentChapter();
      }

      const utter = new SpeechSynthesisUtterance(sentences[sentIdx]);
      utter.lang = langCode;
      if (voiceObj) utter.voice = voiceObj;
      utter.rate = Math.min(3, Math.max(0.5, speed));
      utter.volume = effectiveVol;

      utter.onend = () => {
        sentIdx += 1;
        speakNextSentence();
      };
      utter.onerror = (ev) => {
        if (ev.error === "interrupted" || ev.error === "canceled") return;
        sentIdx += 1;
        speakNextSentence();
      };

      window.speechSynthesis.speak(utter);
    }

    speakNextSentence();
  }

  // ---- FIXED MediaRecorder Export ----
  function finishRecordingIfActive() {
    clearInterval(lec.recordPumpId);
    lec.recordPumpId = null;
    if (lec.recorder && lec.recorder.state === "recording") {
      try {
        lec.recorder.stop();
      } catch {
        // Ignore
      }
    }
    pEls.stopExportBtn?.classList.add("hidden");
  }

  pEls.videoExportBtn?.addEventListener("click", () => {
    const mime = pEls.downloadFormatSelect.value;
    if (!mime || !("MediaRecorder" in window) || typeof pEls.lectureCanvas.captureStream !== "function") {
      pEls.downloadProgressInfo.style.color = "#991b1b";
      pEls.downloadProgressInfo.textContent = "Video recording is not supported in this browser.";
      return;
    }
    if (lec.recorder && lec.recorder.state === "recording") {
      pEls.downloadProgressInfo.textContent = "Recording already in progress...";
      return;
    }

    const resKey = pEls.downloadResSelect.value;
    applyCanvasResolution(resKey);
    const opt = pEls.downloadFormatSelect.selectedOptions[0];
    const ext = opt?.dataset?.ext || "webm";

    let stream;
    let recorder;
    try {
      stream = pEls.lectureCanvas.captureStream(15);
      recorder = new MediaRecorder(stream, { mimeType: mime });
    } catch (err) {
      pEls.downloadProgressInfo.style.color = "#991b1b";
      pEls.downloadProgressInfo.textContent = `Could not initialize recorder (${err.message}). Try WEBM format.`;
      return;
    }

    lec.recordStream = stream;
    lec.recorder = recorder;
    lec.recordedChunks = [];

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        lec.recordedChunks.push(e.data);
        const bytes = lec.recordedChunks.reduce((acc, b) => acc + b.size, 0);
        pEls.downloadProgressInfo.style.color = "#1e40af";
        pEls.downloadProgressInfo.textContent = `Recording ${RESOLUTIONS[resKey].label}: ${(bytes / 1048576).toFixed(2)} MB`;
      }
    };

    recorder.onerror = () => {
      finishRecordingIfActive();
      pEls.downloadProgressInfo.style.color = "#991b1b";
      pEls.downloadProgressInfo.textContent = "Recording failed due to a browser codec error.";
    };

    recorder.onstop = () => {
      clearInterval(lec.recordPumpId);
      lec.recordPumpId = null;
      if (lec.recordStream) {
        lec.recordStream.getTracks().forEach((t) => t.stop());
        lec.recordStream = null;
      }
      pEls.stopExportBtn?.classList.add("hidden");

      const blob = new Blob(lec.recordedChunks, { type: mime });
      if (!blob || blob.size === 0) {
        pEls.downloadProgressInfo.style.color = "#991b1b";
        pEls.downloadProgressInfo.textContent = "Export failed: 0 bytes recorded. Try playing for a few seconds or switch to WEBM.";
        return;
      }

      const sizeText = blob.size > 1048576 ? `${(blob.size / 1048576).toFixed(2)} MB` : `${Math.round(blob.size / 1024)} KB`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = `${currentMaterial?.topicId || "lecture"}-${resKey}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      pEls.downloadProgressInfo.style.color = "#065f46";
      pEls.downloadProgressInfo.textContent = `Downloaded ${a.download} (${sizeText}, video-only)`;
    };

    // Start continuous canvas frame pumping so MediaRecorder receives steady frames
    lec.recordPumpId = setInterval(() => {
      drawCurrentChapter();
    }, 66);

    recorder.start(500);
    pEls.stopExportBtn?.classList.remove("hidden");
    pEls.downloadProgressInfo.style.color = "#1e40af";
    pEls.downloadProgressInfo.textContent = `Recording ${RESOLUTIONS[resKey].label} (${ext.toUpperCase()})... Click "Stop & Save Now" anytime.`;

    if (!lec.isPlaying) {
      lec.chapterIdx = 0;
      lec.currentTimeSec = 0;
      startLecturePlayback();
    }
  });

  pEls.stopExportBtn?.addEventListener("click", () => {
    finishRecordingIfActive();
  });

  // ---- 3. MX Player & YouTube Gestures ----
  let touchStartX = 0;
  let touchStartY = 0;
  let touchMode = null; // "seek" | "bright" | "vol"
  let startVal = 0;
  let lastTapTime = 0;
  let lastTapSide = "";
  let didDoubleTap = false;
  let screenClickTimer = null;
  let longPressTimer = null;
  let isLongPress2x = false;
  let prevSpeedBefore2x = "1";

  function beginHold2x() {
    clearTimeout(longPressTimer);
    isLongPress2x = false;
    longPressTimer = setTimeout(() => {
      if (touchMode || !lec.isPlaying) return;
      isLongPress2x = true;
      prevSpeedBefore2x = pEls.videoSpeedSelect?.value || "1";
      if (pEls.videoSpeedSelect) pEls.videoSpeedSelect.value = "2";
      if (lec.ttsAudio) lec.ttsAudio.playbackRate = 2;
      showHud("⚡ 2x Speed (Hold)");
    }, 420);
  }

  function endHold2x() {
    clearTimeout(longPressTimer);
    if (!isLongPress2x) return false;
    isLongPress2x = false;
    if (pEls.videoSpeedSelect) pEls.videoSpeedSelect.value = prevSpeedBefore2x;
    if (lec.ttsAudio) lec.ttsAudio.playbackRate = Math.min(2.5, Math.max(0.7, Number(prevSpeedBefore2x) || 1));
    showHud(`${prevSpeedBefore2x}x Speed`);
    return true;
  }

  pEls.gestureLayer?.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    const rect = pEls.gestureLayer.getBoundingClientRect();
    const relX = t.clientX - rect.left;
    const side = relX < rect.width * 0.38 ? "left" : relX > rect.width * 0.62 ? "right" : "center";

    didDoubleTap = false;
    const now = Date.now();
    if (now - lastTapTime < 300 && side === lastTapSide) {
      e.preventDefault();
      clearTimeout(screenClickTimer);
      clearTimeout(longPressTimer);
      didDoubleTap = true;
      if (side === "left") seekBySeconds(-10);
      else if (side === "right") seekBySeconds(10);
      else toggleFullscreen();
      lastTapTime = 0;
      return;
    }
    lastTapTime = now;
    lastTapSide = side;

    touchStartX = t.clientX;
    touchStartY = t.clientY;
    touchMode = null;
    beginHold2x();
  }, { passive: false });

  pEls.gestureLayer?.addEventListener("touchmove", (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;
    const rect = pEls.gestureLayer.getBoundingClientRect();

    if (!touchMode && (Math.abs(dx) > 16 || Math.abs(dy) > 16)) {
      clearTimeout(longPressTimer);
      if (Math.abs(dx) > Math.abs(dy)) {
        touchMode = "seek";
        startVal = lec.currentTimeSec;
      } else if (touchStartX - rect.left < rect.width / 2) {
        touchMode = "bright";
        startVal = lec.brightness;
      } else {
        touchMode = "vol";
        startVal = Number(prefs.volume ?? 1);
      }
    }

    if (!touchMode) return;
    e.preventDefault();

    if (touchMode === "seek") {
      const deltaSec = (dx / rect.width) * 60;
      const target = Math.max(0, Math.min(lec.totalDurationSec - 0.1, startVal + deltaSec));
      showHud(`Seek ${formatTime(target)}`);
    } else if (touchMode === "bright") {
      const nextB = Math.max(0.4, Math.min(1.4, startVal - dy / 220));
      lec.brightness = nextB;
      pEls.lectureCanvas.style.filter = `brightness(${nextB.toFixed(2)})`;
      showHud(`☀️ Brightness ${Math.round(nextB * 100)}%`);
    } else if (touchMode === "vol") {
      const nextV = Math.max(0, Math.min(1, startVal - dy / 220));
      prefs.volume = +nextV.toFixed(2);
      lec.isMuted = prefs.volume === 0;
      syncVolumeUi();
      saveJson(PREFS_KEY, prefs);
      showHud(`🔊 Volume ${Math.round(prefs.volume * 100)}%`);
    }
  }, { passive: false });

  function togglePlayPauseFromScreen() {
    if (lec.isPlaying) {
      pEls.videoPauseBtn?.click();
      showHud("⏸️ Paused");
    } else {
      pEls.videoPlayBtn?.click();
      showHud("▶️ Playing");
    }
    showControlsTemporarily();
  }

  pEls.gestureLayer?.addEventListener("touchend", (e) => {
    if (endHold2x()) {
      touchMode = null;
      return;
    }
    if (touchMode === "seek" && e.changedTouches.length) {
      const dx = e.changedTouches[0].clientX - touchStartX;
      const rect = pEls.gestureLayer.getBoundingClientRect();
      seekToTime(startVal + (dx / rect.width) * 60);
    } else if (!touchMode && !didDoubleTap) {
      e.preventDefault();
      clearTimeout(screenClickTimer);
      screenClickTimer = setTimeout(() => {
        togglePlayPauseFromScreen();
      }, 240);
    }
    didDoubleTap = false;
    touchMode = null;
  });

  pEls.gestureLayer?.addEventListener("touchcancel", () => {
    endHold2x();
    touchMode = null;
  });

  pEls.gestureLayer?.addEventListener("mousedown", (e) => {
    if (e.button === 0) beginHold2x();
  });

  pEls.gestureLayer?.addEventListener("mouseup", () => {
    if (endHold2x()) {
      clearTimeout(screenClickTimer);
      isLongPress2x = false;
      didDoubleTap = true;
    }
  });

  pEls.gestureLayer?.addEventListener("mouseleave", () => {
    endHold2x();
  });

  pEls.gestureLayer?.addEventListener("click", () => {
    if (didDoubleTap) {
      didDoubleTap = false;
      return;
    }
    clearTimeout(screenClickTimer);
    screenClickTimer = setTimeout(() => {
      togglePlayPauseFromScreen();
    }, 240);
  });

  pEls.gestureLayer?.addEventListener("dblclick", (e) => {
    clearTimeout(screenClickTimer);
    const rect = pEls.gestureLayer.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    if (relX < rect.width * 0.38) {
      seekBySeconds(-10);
    } else if (relX > rect.width * 0.62) {
      seekBySeconds(10);
    } else {
      toggleFullscreen();
    }
  });
  pEls.videoStage?.addEventListener("mousemove", showControlsTemporarily);

  // ---- 4. Controls & Preferences Wiring ----
  function syncVolumeUi() {
    const vol = lec.isMuted ? 0 : Number(prefs.volume ?? 1);
    if (pEls.overlayVolSlider) pEls.overlayVolSlider.value = vol;
    if (pEls.voiceVolInput) pEls.voiceVolInput.value = vol;
    if (pEls.voiceVolVal) pEls.voiceVolVal.textContent = `${Math.round(vol * 100)}%`;
    if (pEls.muteBtn) pEls.muteBtn.textContent = vol === 0 ? "🔇" : "🔊";
  }

  pEls.muteBtn?.addEventListener("click", () => {
    lec.isMuted = !lec.isMuted;
    syncVolumeUi();
  });

  pEls.overlayVolSlider?.addEventListener("input", () => {
    prefs.volume = Number(pEls.overlayVolSlider.value);
    lec.isMuted = prefs.volume === 0;
    syncVolumeUi();
    saveJson(PREFS_KEY, prefs);
  });

  pEls.seekTimeline?.addEventListener("input", () => {
    const pct = Number(pEls.seekTimeline.value) / 100;
    seekToTime(pct * lec.totalDurationSec);
  });

  if ("speechSynthesis" in window) {
    refreshVoices();
    window.speechSynthesis.addEventListener("voiceschanged", populateVoiceLists);
  }

  pEls.hiVoiceSelect?.addEventListener("change", () => {
    prefs.hiVoice = pEls.hiVoiceSelect.value;
    saveJson(PREFS_KEY, prefs);
    syncSettingsVoiceDropdown();
  });

  pEls.enVoiceSelect?.addEventListener("change", () => {
    prefs.enVoice = pEls.enVoiceSelect.value;
    saveJson(PREFS_KEY, prefs);
    syncSettingsVoiceDropdown();
  });

  pEls.previewHiVoiceBtn?.addEventListener("click", () => previewVoice("hi-IN"));
  pEls.previewEnVoiceBtn?.addEventListener("click", () => previewVoice("en-IN"));

  pEls.voiceLangSelect?.addEventListener("change", () => {
    prefs.activeLang = pEls.voiceLangSelect.value;
    saveJson(PREFS_KEY, prefs);
  });

  pEls.voiceRateInput?.addEventListener("input", () => {
    prefs.rate = Number(pEls.voiceRateInput.value);
    pEls.voiceRateVal.textContent = `${prefs.rate}x`;
    saveJson(PREFS_KEY, prefs);
  });

  pEls.voiceVolInput?.addEventListener("input", () => {
    prefs.volume = Number(pEls.voiceVolInput.value);
    lec.isMuted = prefs.volume === 0;
    syncVolumeUi();
    saveJson(PREFS_KEY, prefs);
  });

  pEls.speakBtn?.addEventListener("click", () => {
    if (!currentMaterial) return;
    const langCode = pEls.voiceLangSelect.value;
    const voiceObj = getSelectedVoiceObject(langCode);
    const fullText = buildFullTopicSpeech(currentMaterial, langCode);

    if (!("speechSynthesis" in window) || !voiceObj) {
      const shortLang = getOnlineTtsLang(langCode);
      const chunks = splitNarrationSentences(fullText);
      let idx = 0;
      let stopped = false;
      setVoiceButtons(true, false);
      pEls.voiceStatusMsg.style.color = "#1e40af";
      pEls.voiceStatusMsg.textContent = `Reading complete topic (AI Study Guru Online ${shortLang.toUpperCase()} Voice)...`;

      function nextChunk() {
        if (stopped || idx >= chunks.length) {
          setVoiceButtons(false, false);
          pEls.voiceStatusMsg.style.color = "#065f46";
          pEls.voiceStatusMsg.textContent = "Finished reading topic.";
          return;
        }
        const audio = new Audio(buildTtsUrl(langCode, chunks[idx]));
        audio.volume = Number(prefs.volume ?? 1);
        audio.playbackRate = Math.min(2, Math.max(0.7, Number(prefs.rate) || 1));
        lec.ttsAudio = audio;
        audio.onended = () => {
          idx += 1;
          nextChunk();
        };
        audio.onerror = () => {
          idx += 1;
          nextChunk();
        };
        audio.play().catch(() => {
          stopped = true;
          setVoiceButtons(false, false);
        });
      }
      pEls.stopSpeakBtn.onclick = () => {
        stopped = true;
        if (lec.ttsAudio) {
          try { lec.ttsAudio.pause(); lec.ttsAudio.src = ""; } catch {}
        }
        setVoiceButtons(false, false);
      };
      nextChunk();
      return;
    }

    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(fullText);
    u.lang = langCode;
    if (voiceObj) u.voice = voiceObj;
    u.rate = Math.min(3, Math.max(0.5, Number(prefs.rate) || 1));
    u.volume = Number(prefs.volume ?? 1);
    u.onstart = () => {
      setVoiceButtons(true, false);
      pEls.voiceStatusMsg.style.color = "#1e40af";
      pEls.voiceStatusMsg.textContent = `Reading complete topic (${voiceObj ? voiceObj.name : langCode})...`;
    };
    u.onend = () => {
      setVoiceButtons(false, false);
      pEls.voiceStatusMsg.style.color = "#065f46";
      pEls.voiceStatusMsg.textContent = "Finished reading topic.";
    };
    u.onerror = () => setVoiceButtons(false, false);
    window.speechSynthesis.speak(u);
  });

  pEls.pauseSpeakBtn?.addEventListener("click", () => {
    if ("speechSynthesis" in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setVoiceButtons(true, true);
      pEls.voiceStatusMsg.textContent = "Voice paused.";
    }
  });

  pEls.resumeSpeakBtn?.addEventListener("click", () => {
    if ("speechSynthesis" in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setVoiceButtons(true, false);
      pEls.voiceStatusMsg.textContent = "Voice resumed.";
    }
  });

  pEls.stopSpeakBtn?.addEventListener("click", () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setVoiceButtons(false, false);
      pEls.voiceStatusMsg.textContent = "Voice stopped.";
    }
  });

  pEls.playerSettingsBtn?.addEventListener("click", () => {
    pEls.playerSettingsMenu.classList.toggle("hidden");
  });
  pEls.closeSettingsBtn?.addEventListener("click", () => {
    pEls.playerSettingsMenu.classList.add("hidden");
  });

  pEls.videoLangSelect?.addEventListener("change", () => {
    syncSettingsVoiceDropdown();
    if (currentMaterial) {
      lec.chapters = buildChapters(currentMaterial, pEls.videoLangSelect.value);
      lec.chapterIdx = 0;
      lec.currentTimeSec = 0;
      renderChapterMarkers();
      drawCurrentChapter();
    }
  });

  pEls.settingsVoiceSelect?.addEventListener("change", () => {
    if (pEls.videoLangSelect.value.startsWith("hi")) {
      pEls.hiVoiceSelect.value = pEls.settingsVoiceSelect.value;
      prefs.hiVoice = pEls.hiVoiceSelect.value;
    } else {
      pEls.enVoiceSelect.value = pEls.settingsVoiceSelect.value;
      prefs.enVoice = pEls.enVoiceSelect.value;
    }
    saveJson(PREFS_KEY, prefs);
  });

  pEls.settingsPreviewVoiceBtn?.addEventListener("click", () => previewVoice(pEls.videoLangSelect.value));

  pEls.videoQualitySelect?.addEventListener("change", () => {
    prefs.quality = pEls.videoQualitySelect.value;
    pEls.downloadResSelect.value = prefs.quality;
    saveJson(PREFS_KEY, prefs);
    applyCanvasResolution(prefs.quality);
  });

  pEls.subtitleToggleSelect?.addEventListener("change", () => {
    prefs.subtitlesOn = pEls.subtitleToggleSelect.value;
    saveJson(PREFS_KEY, prefs);
    drawCurrentChapter();
  });

  pEls.subtitleLangSelect?.addEventListener("change", () => {
    prefs.subtitleLang = pEls.subtitleLangSelect.value;
    saveJson(PREFS_KEY, prefs);
    drawCurrentChapter();
  });

  pEls.videoPlayBtn?.addEventListener("click", startLecturePlayback);
  pEls.videoPauseBtn?.addEventListener("click", () => {
    stopLecturePlayback();
    pEls.videoStatusMsg.textContent = "Paused. Position saved.";
  });

  pEls.videoResumeBtn?.addEventListener("click", () => {
    const all = loadJson(PROGRESS_KEY, {});
    const saved = currentMaterial ? all[`${currentMaterial.unitId}/${currentMaterial.topicId}`] : 0;
    jumpToChapter(Number(saved) || 0, true);
  });

  pEls.videoRestartBtn?.addEventListener("click", () => jumpToChapter(0, true));
  pEls.videoPrevBtn?.addEventListener("click", () => jumpToChapter(lec.chapterIdx - 1, lec.isPlaying));
  pEls.videoNextBtn?.addEventListener("click", () => jumpToChapter(lec.chapterIdx + 1, lec.isPlaying));

  pEls.zoomInBtn?.addEventListener("click", () => {
    lec.zoom = Math.min(2.5, +(lec.zoom + 0.2).toFixed(2));
    pEls.zoomResetBtn.textContent = `${Math.round(lec.zoom * 100)}%`;
    drawCurrentChapter();
  });

  pEls.zoomOutBtn?.addEventListener("click", () => {
    lec.zoom = Math.max(0.6, +(lec.zoom - 0.2).toFixed(2));
    pEls.zoomResetBtn.textContent = `${Math.round(lec.zoom * 100)}%`;
    drawCurrentChapter();
  });

  pEls.zoomResetBtn?.addEventListener("click", () => {
    lec.zoom = 1;
    lec.panX = 0;
    lec.panY = 0;
    pEls.zoomResetBtn.textContent = "100%";
    drawCurrentChapter();
  });

  pEls.audioOnlyBtn?.addEventListener("click", () => {
    const active = pEls.audioOnlyOverlay.classList.toggle("hidden") === false;
    pEls.audioOnlyBtn.classList.toggle("active", active);
  });

  pEls.minimizePlayerBtn?.addEventListener("click", () => {
    pEls.videoLectureSection.classList.remove("expanded");
    const mini = pEls.videoLectureSection.classList.toggle("minimized");
    pEls.minimizePlayerBtn.textContent = mini ? "Restore" : "Minimize";
  });

  pEls.expandPlayerBtn?.addEventListener("click", () => {
    pEls.videoLectureSection.classList.remove("minimized");
    const exp = pEls.videoLectureSection.classList.toggle("expanded");
    pEls.expandPlayerBtn.textContent = exp ? "Collapse" : "Expand";
  });

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      pEls.videoStage.requestFullscreen?.().then(() => {
        screen.orientation?.lock?.("landscape").catch(() => {});
      }).catch(() => {
        pEls.videoStatusMsg.textContent = "Fullscreen blocked by browser.";
      });
    } else {
      document.exitFullscreen?.();
    }
  }
  pEls.fullscreenBtn?.addEventListener("click", toggleFullscreen);
  pEls.settingsFullscreenBtn?.addEventListener("click", toggleFullscreen);

  pEls.pipBtn?.addEventListener("click", async () => {
    if (!document.pictureInPictureEnabled || !pEls.lectureCanvas.captureStream) {
      pEls.videoStatusMsg.style.color = "#9a3412";
      pEls.videoStatusMsg.textContent = "Picture-in-Picture is not supported in this browser.";
      return;
    }
    try {
      if (!lec.pipVideo) {
        lec.pipVideo = document.createElement("video");
        lec.pipVideo.muted = true;
        lec.pipVideo.srcObject = pEls.lectureCanvas.captureStream(15);
        await lec.pipVideo.play();
      }
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await lec.pipVideo.requestPictureInPicture();
    } catch {
      pEls.videoStatusMsg.style.color = "#9a3412";
      pEls.videoStatusMsg.textContent = "PiP unavailable right now; use Minimize instead.";
    }
  });

  pEls.prevTopicNavBtn?.addEventListener("click", () => topicNavCallbacks.onPrevTopic?.());
  pEls.nextTopicNavBtn?.addEventListener("click", () => topicNavCallbacks.onNextTopic?.());

  pEls.markCompletedBtn?.addEventListener("click", () => {
    if (!currentMaterial) return;
    const map = loadJson(COMPLETED_KEY, {});
    const key = `${currentMaterial.unitId}/${currentMaterial.topicId}`;
    map[key] = !map[key];
    saveJson(COMPLETED_KEY, map);
    updateCompletedButton();
    topicNavCallbacks.onCompletionChange?.();
  });

  function updateCompletedButton() {
    if (!currentMaterial || !pEls.markCompletedBtn) return;
    const map = loadJson(COMPLETED_KEY, {});
    const done = !!map[`${currentMaterial.unitId}/${currentMaterial.topicId}`];
    pEls.markCompletedBtn.textContent = done ? "Completed ✓" : "Mark Completed";
    pEls.markCompletedBtn.classList.toggle("active", done);
  }

  document.addEventListener("keydown", (e) => {
    if (!currentMaterial || pEls.videoLectureSection.classList.contains("hidden")) return;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (lec.isPlaying) pEls.videoPauseBtn.click();
      else pEls.videoPlayBtn.click();
    } else if (e.code === "ArrowLeft") {
      seekBySeconds(-10);
    } else if (e.code === "ArrowRight") {
      seekBySeconds(10);
    } else if (e.key === "+" || e.key === "=") {
      pEls.zoomInBtn.click();
    } else if (e.key === "-") {
      pEls.zoomOutBtn.click();
    } else if (e.key.toLowerCase() === "f") {
      toggleFullscreen();
    }
  });

  // Init prefs
  if (pEls.voiceLangSelect) pEls.voiceLangSelect.value = prefs.activeLang || "hi-IN";
  if (pEls.voiceRateInput) {
    pEls.voiceRateInput.value = prefs.rate || 1;
    pEls.voiceRateVal.textContent = `${prefs.rate || 1}x`;
  }
  syncVolumeUi();
  if (pEls.videoQualitySelect) pEls.videoQualitySelect.value = prefs.quality || "1080p";
  if (pEls.downloadResSelect) pEls.downloadResSelect.value = prefs.quality || "1080p";
  if (pEls.subtitleToggleSelect) pEls.subtitleToggleSelect.value = prefs.subtitlesOn || "on";
  if (pEls.subtitleLangSelect) pEls.subtitleLangSelect.value = prefs.subtitleLang || "both";

  populateVoiceLists();
  populateFormatSelects();

  window.AIStudyGuruPlayer = {
    initForTopic(material, callbacks) {
      stopLecturePlayback();
      finishRecordingIfActive();
      currentMaterial = material;
      topicNavCallbacks = callbacks || {};
      if (!material) return;

      pEls.videoLectureTitle.textContent = `Lecture: ${material.topicCode ? material.topicCode + " " : ""}${material.topicTitle}`;
      applyCanvasResolution(pEls.videoQualitySelect.value || "1080p");
      lec.diagramData = window.AIStudyGuruDiagrams?.getDiagramForTopic(material) || null;
      lec.pdfPageImage = null;
      lec.penPhase = 0.65;
      window.AIStudyGuruDccnPdf?.getFirstPageImageForTopic(material.topicId).then((img) => {
        if (img && currentMaterial?.topicId === material.topicId) {
          lec.pdfPageImage = img;
          drawCurrentChapter();
        }
      });
      lec.chapters = buildChapters(material, pEls.videoLangSelect.value);
      lec.chapterIdx = 0;
      lec.pointIdx = 0;
      lec.currentTimeSec = 0;
      lec.zoom = 1;
      lec.panX = 0;
      lec.panY = 0;
      pEls.zoomResetBtn.textContent = "100%";

      const progressAll = loadJson(PROGRESS_KEY, {});
      const savedIdx = progressAll[`${material.unitId}/${material.topicId}`];
      pEls.videoResumeBtn.classList.toggle("hidden", !(savedIdx > 0 && savedIdx < lec.chapters.length));

      renderChapterMarkers();
      captureMermaidDiagram();
      drawCurrentChapter();
      populateVoiceLists();
      updateCompletedButton();
    },
    setPdfPageImage(img) {
      lec.pdfPageImage = img || null;
      drawCurrentChapter();
    },
    isTopicCompleted(unitId, topicId) {
      const map = loadJson(COMPLETED_KEY, {});
      return !!map[`${unitId}/${topicId}`];
    },
    hide() {
      stopLecturePlayback();
      finishRecordingIfActive();
      currentMaterial = null;
    },
  };
})();
