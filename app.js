const state = {
  subjectId: localStorage.getItem("aiStudyGuruSubject_v1") || "software-engineering",
  syllabus: null,
  materialsIndex: {},
  config: { hasApiKey: false, maskedKey: "", model: "gemini-3.5-flash-lite" },
  selectedUnitIndex: 0,
  selectedTopicIndex: null,
  currentMaterial: null,
  isGenerating: false,
  lang: "bilingual",
  adminMode: false,
  isAdminRoute: window.location.pathname.startsWith("/admin"),
  csrfToken: "",
  needsAdminSetup: false,
  assistantHistory: [],
  failedTopics: new Set(),
  voices: [],
};

const els = {
  unitNav: document.getElementById("unitNav"),
  syllabusProgress: document.getElementById("syllabusProgress"),
  statusBanner: document.getElementById("statusBanner"),
  geminiSetupCard: document.getElementById("geminiSetupCard"),
  apiKeyStatusBadge: document.getElementById("apiKeyStatusBadge"),
  configForm: document.getElementById("configForm"),
  geminiKeyInput: document.getElementById("geminiKeyInput"),
  geminiModelSelect: document.getElementById("geminiModelSelect"),
  configFeedback: document.getElementById("configFeedback"),
  unitBadge: document.getElementById("unitBadge"),
  unitTitle: document.getElementById("unitTitle"),
  unitTitleHi: document.getElementById("unitTitleHi"),
  unitStatusBadge: document.getElementById("unitStatusBadge"),
  incompleteNotice: document.getElementById("incompleteNotice"),
  generateNextBtn: document.getElementById("generateNextBtn"),
  generateSeqBtn: document.getElementById("generateSeqBtn"),
  unitProgressStats: document.getElementById("unitProgressStats"),
  generationProgressMsg: document.getElementById("generationProgressMsg"),
  topicList: document.getElementById("topicList"),
  topicWorkspace: document.getElementById("topicWorkspace"),
  topicMaterialBadge: document.getElementById("topicMaterialBadge"),
  selectedTopicTitle: document.getElementById("selectedTopicTitle"),
  voicePanel: document.getElementById("voicePanel"),
  videoLectureSection: document.getElementById("videoLectureSection"),
  markCompletedBtn: document.getElementById("markCompletedBtn"),
  downloadPdfBtn: document.getElementById("downloadPdfBtn"),
  generateTopicBtn: document.getElementById("generateTopicBtn"),
  topicContentArea: document.getElementById("topicContentArea"),
  adminReviewPanel: document.getElementById("adminReviewPanel"),
  reviewForm: document.getElementById("reviewForm"),
  reviewDefEn: document.getElementById("reviewDefEn"),
  reviewDefHi: document.getElementById("reviewDefHi"),
  reviewExpEn: document.getElementById("reviewExpEn"),
  reviewExpHi: document.getElementById("reviewExpHi"),
  reviewMermaid: document.getElementById("reviewMermaid"),
  verifiedPyqEditList: document.getElementById("verifiedPyqEditList"),
  newPyqYear: document.getElementById("newPyqYear"),
  newPyqQuestion: document.getElementById("newPyqQuestion"),
  addPyqBtn: document.getElementById("addPyqBtn"),
  saveDraftBtn: document.getElementById("saveDraftBtn"),
  publishBtn: document.getElementById("publishBtn"),
  reviewFeedback: document.getElementById("reviewFeedback"),
  subjectSelect: document.getElementById("subjectSelect"),
  langSelect: document.getElementById("langSelect"),
  toggleAdminBtn: document.getElementById("toggleAdminBtn"),
  adminPanel: document.getElementById("adminPanel"),
  adminUnitLabel: document.getElementById("adminUnitLabel"),
  adminUnitTitle: document.getElementById("adminUnitTitle"),
  adminUnitTitleHi: document.getElementById("adminUnitTitleHi"),
  adminTopicsInput: document.getElementById("adminTopicsInput"),
  adminUnitStatus: document.getElementById("adminUnitStatus"),
  syllabusForm: document.getElementById("syllabusForm"),
  saveFeedback: document.getElementById("saveFeedback"),
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getTopicStatus(unitId, topicId) {
  const key = `${unitId}/${topicId}`;
  return state.materialsIndex[key]?.status || "pending_generation";
}

function statusBadgeHtml(status) {
  if (status === "published") return `<span class="pill pill-ok">Published</span>`;
  if (status === "draft") return `<span class="pill pill-warn">Draft (Review)</span>`;
  return `<span class="pill">Not Generated</span>`;
}

function adminHeaders() {
  return {
    "Content-Type": "application/json",
    "X-CSRF-Token": state.csrfToken || "",
  };
}

function subjectQuery() {
  return state.subjectId === "software-engineering" ? "" : `?subject=${encodeURIComponent(state.subjectId)}`;
}

function dataBasePath() {
  return state.subjectId === "software-engineering" ? "data" : `data/${state.subjectId}`;
}

async function switchSubject(newSubjectId) {
  if (!newSubjectId || newSubjectId === state.subjectId) return;
  state.subjectId = newSubjectId;
  localStorage.setItem("aiStudyGuruSubject_v1", newSubjectId);
  state.selectedUnitIndex = 0;
  state.selectedTopicIndex = null;
  state.currentMaterial = null;
  if (els.subjectSelect) els.subjectSelect.value = newSubjectId;
  if (els.topicWorkspace) els.topicWorkspace.classList.add("hidden");
  window.AIStudyGuruPlayer?.hide();
  await loadSubjectData();
  render();
}

async function loadSubjectData() {
  const sq = subjectQuery();
  const base = dataBasePath();
  try {
    const [sylRes, matRes] = await Promise.all([fetch(`/api/syllabus${sq}`), fetch(`/api/materials${sq}`)]);
    if (sylRes.ok) {
      state.syllabus = await sylRes.json();
    } else {
      const fallback = await fetch(`${base}/syllabus.json`);
      if (fallback.ok) {
        state.syllabus = await fallback.json();
      } else {
        els.statusBanner.innerHTML = `<strong>Syllabus file missing on server (<code>${base}/syllabus.json</code> returned ${sylRes.status}).</strong>`;
        return;
      }
    }
    if (matRes.ok) {
      const matData = await matRes.json();
      state.materialsIndex = matData.materials || {};
    } else {
      state.materialsIndex = {};
    }
  } catch {
    const fallback = await fetch(`${base}/syllabus.json`);
    state.syllabus = await fallback.json();
    state.materialsIndex = {};
  }
}

async function loadInitialData() {
  try {
    const authRes = await fetch("/api/auth/status");
    if (authRes.ok) {
      const authData = await authRes.json();
      state.adminMode = !!authData.authenticated;
      state.needsAdminSetup = !!authData.needsSetup;
      state.csrfToken = authData.csrfToken || "";
    }

    if (state.adminMode) {
      const cfgRes = await fetch("/api/config");
      if (cfgRes && cfgRes.ok) {
        state.config = await cfgRes.json();
      }
    }
  } catch {
    // Static mode fallback
  }
  await loadSubjectData();
  if (els.subjectSelect) els.subjectSelect.value = state.subjectId;
  render();
  if (state.isAdminRoute && !state.adminMode) {
    openAdminAuthModal();
  }
}

async function refreshMaterialsIndex() {
  const res = await fetch(`/api/materials${subjectQuery()}`);
  if (res.ok) {
    const data = await res.json();
    state.materialsIndex = data.materials || {};
  }
}

function renderBanner() {
  const units = state.syllabus.units;
  const completeCount = units.filter((u) => u.status === "complete").length;
  els.syllabusProgress.textContent = `${completeCount} / ${units.length} Ready`;
  els.syllabusProgress.className = `pill ${completeCount === units.length ? "pill-ok" : "pill-warn"}`;

  let totalTopics = 0;
  let publishedTopics = 0;
  let completedTopics = 0;
  units.forEach((u) => {
    (u.topics || []).forEach((t) => {
      totalTopics += 1;
      if (getTopicStatus(u.id, t.id) === "published") publishedTopics += 1;
      if (window.AIStudyGuruPlayer?.isTopicCompleted(u.id, t.id)) completedTopics += 1;
    });
  });

  const dashUnits = document.getElementById("dashUnitsStat");
  const dashPub = document.getElementById("dashPubStat");
  const dashComp = document.getElementById("dashCompletedStat");
  if (dashUnits) dashUnits.textContent = `${completeCount} / ${units.length}`;
  if (dashPub) dashPub.textContent = `${publishedTopics} / ${totalTopics}`;
  if (dashComp) dashComp.textContent = `${completedTopics}`;

  const subjectTitle = state.syllabus.courseTitle || "Software Engineering";
  const sidebarTitle = document.querySelector(".sidebar-header h2");
  if (sidebarTitle) sidebarTitle.textContent = `Units (1 – ${units.length})`;

  els.statusBanner.innerHTML = state.adminMode
    ? `<strong>Owner Admin Console Active (${escapeHtml(subjectTitle)}):</strong> All ${completeCount}/${units.length} units ready • Published: <strong>${publishedTopics}/${totalTopics} topics</strong>.`
    : `<strong>${escapeHtml(subjectTitle)} (${completeCount}/${units.length} Units Ready):</strong> ${publishedTopics} of ${totalTopics} topics published for free study. Open any topic below to view notes, diagrams, and video lectures.`;
}

function renderDashboardExtras() {
  // 1. Subject Cards Grid
  const grid = document.getElementById("subjectCardsGrid");
  if (grid && window.AIStudyGuruDiagrams?.SUBJECT_REGISTRY) {
    grid.innerHTML = "";
    window.AIStudyGuruDiagrams.SUBJECT_REGISTRY.forEach((subj) => {
      const isCurrent = subj.id === state.subjectId;
      const card = document.createElement("div");
      card.className = `subject-card ${isCurrent ? "active-subject" : subj.active ? "ready-subject" : "coming-soon"}`;
      if (subj.active) {
        card.style.cursor = "pointer";
        card.title = `Click to open ${subj.name}`;
        card.addEventListener("click", () => switchSubject(subj.id));
      }
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span>${subj.icon || "📚"} <strong>${escapeHtml(subj.name)}</strong></span>
          <span class="pill ${isCurrent ? "pill-ok" : subj.active ? "pill-saffron" : "pill-warn"}">${isCurrent ? "Selected" : subj.active ? "Open" : "Coming Soon"}</span>
        </div>
        <span class="muted" style="font-size:0.78rem;">${escapeHtml(subj.desc || subj.nameHi || "")}</span>
      `;
      grid.appendChild(card);
    });
  }

  // 2. Recently Studied Topics
  const recentEl = document.getElementById("recentTopicsList");
  if (recentEl) {
    let recents = [];
    try {
      recents = JSON.parse(localStorage.getItem("aiStudyGuruRecent_v1") || "[]");
    } catch {
      recents = [];
    }
    if (!recents.length) {
      recentEl.innerHTML = `<p class="muted">Open any topic below to start building your study history.</p>`;
    } else {
      recentEl.innerHTML = "";
      recents.slice(0, 4).forEach((r) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "recent-item-btn";
        btn.innerHTML = `<strong>Unit ${r.unitNumber} • ${escapeHtml(r.code || "")}</strong> ${escapeHtml(r.title)}`;
        btn.addEventListener("click", () => {
          state.selectedUnitIndex = r.unitIdx;
          render();
          openTopic(r.topicIdx);
        });
        recentEl.appendChild(btn);
      });
    }
  }
}

function renderSidebar() {
  els.unitNav.innerHTML = "";
  state.syllabus.units.forEach((unit, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `unit-nav-btn ${idx === state.selectedUnitIndex ? "active" : ""}`;
    const total = (unit.topics || []).length;
    const pub = (unit.topics || []).filter((t) => getTopicStatus(unit.id, t.id) === "published").length;
    btn.innerHTML = `
      <div class="unit-nav-top">
        <span>Unit ${unit.number}</span>
        <span class="pill ${pub === total && total > 0 ? "pill-ok" : "pill-info"}">${pub}/${total} Pub</span>
      </div>
      <div class="unit-nav-sub">${escapeHtml(state.lang === "hi" ? (unit.titleHi || unit.title) : unit.title)}</div>
    `;
    btn.addEventListener("click", () => {
      state.selectedUnitIndex = idx;
      state.selectedTopicIndex = null;
      state.currentMaterial = null;
      render();
    });
    els.unitNav.appendChild(btn);
  });
}

function renderUnitDetail() {
  const unit = state.syllabus.units[state.selectedUnitIndex];
  const isComplete = unit.status === "complete";

  els.unitBadge.textContent = `Unit ${unit.number}`;
  els.unitTitle.textContent = state.lang === "hi" ? (unit.titleHi || unit.title) : unit.title;
  els.unitTitleHi.textContent = state.lang === "bilingual" && unit.titleHi ? unit.titleHi : "";
  els.unitStatusBadge.textContent = isComplete ? "Syllabus Verified" : "Incomplete Syllabus";
  els.unitStatusBadge.className = `pill ${isComplete ? "pill-ok" : "pill-warn"}`;

  if (!isComplete) {
    els.incompleteNotice.classList.remove("hidden");
    els.incompleteNotice.innerHTML = `<strong>Incomplete Syllabus Section:</strong> ${escapeHtml(unit.incompleteReason || "")}`;
  } else {
    els.incompleteNotice.classList.add("hidden");
  }

  const topics = unit.topics || [];
  let pubCount = 0;
  let draftCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  topics.forEach((t) => {
    const st = getTopicStatus(unit.id, t.id);
    if (st === "published") pubCount += 1;
    else if (st === "draft") draftCount += 1;
    else pendingCount += 1;
    if (state.failedTopics.has(`${unit.id}/${t.id}`)) failedCount += 1;
  });

  els.unitProgressStats.innerHTML = `
    <span class="pill pill-ok">Published: ${pubCount}</span>
    <span class="pill pill-warn">Draft (Review): ${draftCount}</span>
    <span class="pill">Pending: ${pendingCount}</span>
    ${failedCount > 0 ? `<span class="pill" style="background:#fef2f2;color:#991b1b;">Failed: ${failedCount}</span>` : ""}
  `;

  const nextPending = topics.find((t) => getTopicStatus(unit.id, t.id) === "pending_generation");
  els.generateNextBtn.classList.toggle("hidden", !(state.adminMode && nextPending));
  els.generateNextBtn.disabled = state.isGenerating;
  els.generateSeqBtn.classList.toggle("hidden", !(state.adminMode && nextPending));
  els.generateSeqBtn.disabled = state.isGenerating;

  els.topicList.innerHTML = "";
  (unit.topics || []).forEach((topic, tIdx) => {
    const status = getTopicStatus(unit.id, topic.id);
    const label = topic.code ? `${topic.code} ${topic.title}` : `${tIdx + 1}. ${topic.title}`;
    const li = document.createElement("li");
    li.className = "topic-item";
    const doneBadge = window.AIStudyGuruPlayer?.isTopicCompleted(unit.id, topic.id)
      ? ` <span class="pill pill-ok">Completed ✓</span>`
      : "";
    li.innerHTML = `
      <div class="topic-item-left">
        <strong>${escapeHtml(label)}</strong>
        <div>${statusBadgeHtml(status)}${doneBadge}</div>
      </div>
      <div class="topic-item-actions">
        ${state.adminMode ? `<button type="button" class="btn btn-outline gen-btn">${status === "pending_generation" ? "Generate" : "Regenerate"}</button>` : ""}
        <button type="button" class="btn btn-primary open-btn">Open Topic</button>
      </div>
    `;
    li.querySelector(".open-btn").addEventListener("click", () => openTopic(tIdx));
    const genBtn = li.querySelector(".gen-btn");
    if (genBtn) {
      genBtn.disabled = state.isGenerating;
      genBtn.addEventListener("click", () => generateTopicMaterial(unit.id, topic.id, tIdx));
    }
    els.topicList.appendChild(li);
  });
}

async function openTopic(tIdx) {
  state.selectedTopicIndex = tIdx;
  const unit = state.syllabus.units[state.selectedUnitIndex];
  const topic = unit.topics[tIdx];

  try {
    const prev = JSON.parse(localStorage.getItem("aiStudyGuruRecent_v1") || "[]");
    const filtered = prev.filter((x) => !(x.unitIdx === state.selectedUnitIndex && x.topicIdx === tIdx));
    filtered.unshift({ unitIdx: state.selectedUnitIndex, topicIdx: tIdx, unitNumber: unit.number, code: topic.code, title: topic.title });
    localStorage.setItem("aiStudyGuruRecent_v1", JSON.stringify(filtered.slice(0, 6)));
    renderDashboardExtras();
  } catch {
    // Ignore storage errors
  }

  els.topicWorkspace.classList.remove("hidden");
  els.selectedTopicTitle.textContent = `Unit ${unit.number} • ${topic.code ? topic.code + " " : ""}${topic.title}`;
  els.topicContentArea.innerHTML = `<p class="muted">Loading saved study material...</p>`;

  state.currentTopicPendingReview = false;
  try {
    let res = await fetch(`/api/materials/${unit.id}/${topic.id}${subjectQuery()}`);
    if (!res.ok && res.status !== 403) {
      res = await fetch(`${dataBasePath()}/materials/${unit.id}/${topic.id}.json`);
    }
    if (res.ok) {
      state.currentMaterial = await res.json();
    } else if (res.status === 403) {
      state.currentMaterial = null;
      state.currentTopicPendingReview = true;
    } else {
      state.currentMaterial = null;
    }
  } catch {
    try {
      const fallback = await fetch(`${dataBasePath()}/materials/${unit.id}/${topic.id}.json`);
      state.currentMaterial = fallback.ok ? await fallback.json() : null;
    } catch {
      state.currentMaterial = null;
    }
  }

  renderTopicWorkspace();
  els.topicWorkspace.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function generateTopicMaterial(unitId, topicId, tIdx) {
  if (state.isGenerating) return false;
  state.isGenerating = true;
  state.failedTopics.delete(`${unitId}/${topicId}`);
  els.generationProgressMsg.textContent = "Calling Gemini Free Tier API... Please wait 10-25 seconds.";
  renderUnitDetail();

  try {
    const res = await fetch("/api/generate", {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({ unitId, topicId }),
    });
    const data = await res.json();
    if (!res.ok) {
      state.failedTopics.add(`${unitId}/${topicId}`);
      els.generationProgressMsg.textContent = `Error: ${data.error || "Generation failed"}`;
      return false;
    } else {
      els.generationProgressMsg.textContent = "Draft generated and saved locally! Review and publish below.";
      await refreshMaterialsIndex();
      state.selectedTopicIndex = tIdx;
      state.currentMaterial = data;
      render();
      els.topicWorkspace.scrollIntoView({ behavior: "smooth", block: "start" });
      return true;
    }
  } catch (err) {
    state.failedTopics.add(`${unitId}/${topicId}`);
    els.generationProgressMsg.textContent = `Network error: ${err.message}`;
    return false;
  } finally {
    state.isGenerating = false;
    renderUnitDetail();
  }
}

function renderBilingualText(enText, hiText) {
  if (state.lang === "en") return `<div class="lang-box"><div class="lang-tag">English</div><div>${escapeHtml(enText).replace(/\n/g, "<br/>")}</div></div>`;
  if (state.lang === "hi") return `<div class="lang-box"><div class="lang-tag">हिन्दी</div><div>${escapeHtml(hiText).replace(/\n/g, "<br/>")}</div></div>`;
  return `
    <div class="bilingual-grid">
      <div class="lang-box"><div class="lang-tag">English</div><div>${escapeHtml(enText).replace(/\n/g, "<br/>")}</div></div>
      <div class="lang-box"><div class="lang-tag">हिन्दी (Simple Hindi)</div><div>${escapeHtml(hiText).replace(/\n/g, "<br/>")}</div></div>
    </div>
  `;
}

function renderTopicWorkspace() {
  if (state.selectedTopicIndex === null) {
    els.topicWorkspace.classList.add("hidden");
    return;
  }
  const unit = state.syllabus.units[state.selectedUnitIndex];
  const topic = unit.topics[state.selectedTopicIndex];
  const mat = state.currentMaterial;

  els.topicWorkspace.classList.remove("hidden");
  els.generateTopicBtn.classList.toggle("hidden", !state.adminMode);
  els.generateTopicBtn.disabled = state.isGenerating;
  els.generateTopicBtn.textContent = mat ? "Regenerate with Gemini Free Tier" : "Generate with Gemini Free Tier";

  if (!mat) {
    els.topicMaterialBadge.textContent = "Not Generated";
    els.topicMaterialBadge.className = "pill";
    els.voicePanel.classList.add("hidden");
    els.videoLectureSection.classList.add("hidden");
    els.markCompletedBtn.classList.add("hidden");
    els.downloadPdfBtn.classList.add("hidden");
    els.adminReviewPanel.classList.add("hidden");
    window.AIStudyGuruPlayer?.hide();
    els.topicContentArea.innerHTML = state.currentTopicPendingReview
      ? `<div class="alert-box"><strong>Pending Admin Review:</strong> Study material for this topic has been generated and is waiting for Admin verification and publishing.</div>`
      : `<p class="muted">Study material for this topic has not been generated yet. ${
          state.adminMode
            ? 'Click <strong>"Generate with Gemini Free Tier"</strong> above to create bilingual notes, diagrams, numericals, and questions.'
            : "Only published topics are visible to students."
        }</p>`;
    return;
  }

  const isPublished = mat.status === "published";
  const vStatus = mat.verificationStatus || (isPublished ? "Published" : "Generated");
  els.topicMaterialBadge.textContent = isPublished ? `Published (${vStatus})` : `Draft • ${vStatus}`;
  els.topicMaterialBadge.className = `pill ${isPublished ? "pill-ok" : "pill-warn"}`;

  const assistantPanel = document.getElementById("assistantPanel");
  if (!isPublished && !state.adminMode) {
    els.voicePanel.classList.add("hidden");
    els.videoLectureSection.classList.add("hidden");
    els.markCompletedBtn.classList.add("hidden");
    els.downloadPdfBtn.classList.add("hidden");
    els.adminReviewPanel.classList.add("hidden");
    assistantPanel?.classList.add("hidden");
    window.AIStudyGuruPlayer?.hide();
    els.topicContentArea.innerHTML = `
      <div class="alert-box">
        <strong>Pending Admin Verification:</strong> Study material for this topic is currently in <strong>${escapeHtml(vStatus)}</strong> and is waiting for Admin verification before publishing.
      </div>
    `;
    return;
  }

  els.voicePanel.classList.remove("hidden");
  els.videoLectureSection.classList.remove("hidden");
  els.markCompletedBtn.classList.remove("hidden");
  els.downloadPdfBtn.classList.remove("hidden");
  assistantPanel?.classList.remove("hidden");

  const c = mat.content || {};
  const keyConceptsHtml = (c.keyConcepts || [])
    .map((k) => `<li>${state.lang !== "hi" ? `<strong>${escapeHtml(k.en)}</strong>` : ""}${state.lang === "bilingual" ? " — " : ""}${state.lang !== "en" ? escapeHtml(k.hi) : ""}</li>`)
    .join("");

  const examplesHtml = (c.practicalExamples || [])
    .map((ex) => `<div class="qa-card"><strong>${escapeHtml(ex.title || "Example")}</strong>${renderBilingualText(ex.en, ex.hi)}</div>`)
    .join("");

  const num = c.numericalExample || {};
  const numericalHtml = num.applicable
    ? `<div class="study-block">
        <h3>Numerical Example (संख्यात्मक उदाहरण)</h3>
        ${renderBilingualText(num.problemEn || "", num.problemHi || "")}
        <ol>${(num.solutionSteps || []).map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>
      </div>`
    : "";

  const shortHtml = (c.shortQuestions || [])
    .map((q, i) => `<div class="qa-card"><strong>Q${i + 1}. ${escapeHtml(q.question)}</strong>${renderBilingualText(q.answerEn, q.answerHi)}</div>`)
    .join("");

  const longHtml = (c.longQuestions || [])
    .map((q, i) => `<div class="qa-card"><strong>Q${i + 1}. ${escapeHtml(q.question)}</strong>${renderBilingualText(q.answerEn, q.answerHi)}</div>`)
    .join("");

  const mcqHtml = (c.mcqs || [])
    .map(
      (m, mIdx) => `
      <div class="mcq-card" data-mcq-index="${mIdx}">
        <strong>MCQ ${mIdx + 1}. ${escapeHtml(m.question)}</strong>
        <div class="mcq-options">
          ${(m.options || [])
            .map(
              (opt, oIdx) =>
                `<button type="button" class="mcq-opt-btn" data-opt="${oIdx}">${String.fromCharCode(65 + oIdx)}. ${escapeHtml(opt)}</button>`
            )
            .join("")}
        </div>
        <div class="mcq-feedback muted hidden"></div>
      </div>`
    )
    .join("");

  const predictedHtml = (c.predictedQuestions || [])
    .map((p) => `<li><strong>${escapeHtml(p.question)}</strong><br/><span class="muted">${escapeHtml(p.reason || "")}</span></li>`)
    .join("");

  const pyqs = mat.verifiedPyqs || [];
  const verifiedPyqHtml = pyqs.length
    ? `<ul>${pyqs.map((p) => `<li><strong>[${escapeHtml(p.year)}]</strong> ${escapeHtml(p.question)}</li>`).join("")}</ul>`
    : `<p class="muted">No verified Previous-Year Questions added yet. Admins can add verified PYQs in the review panel below.</p>`;

  const dccnPdfHindiHtml =
    state.subjectId === "dccn"
      ? `
    <div class="study-block" id="dccnPdfAndHindiBlock">
      <h3>📄 Handwritten PDF Notes &amp; 🇮🇳 सरल हिन्दी व्याख्या (Topic-by-Topic)</h3>
      <div class="dccn-pdf-hindi-grid">
        <div id="dccnPdfViewer" class="dccn-pdf-pane">
          <p class="muted">Loading handwritten PDF page(s)...</p>
        </div>
        <div class="dccn-hindi-box">
          <span class="pill pill-saffron" style="margin-bottom:8px;">सरल हिन्दी में समझें (Easy Hindi Notes)</span>
          <p style="margin:6px 0;"><strong>परिभाषा:</strong> ${escapeHtml(c.definitionHi || "")}</p>
          <div style="white-space:pre-line;margin-top:8px;line-height:1.55;">${escapeHtml(c.explanationHi || "")}</div>
        </div>
      </div>
    </div>`
      : "";

  els.topicContentArea.innerHTML = `
    ${dccnPdfHindiHtml}
    <div class="study-block">
      <h3>1. Definition (परिभाषा)</h3>
      ${renderBilingualText(c.definitionEn || "", c.definitionHi || "")}
    </div>

    <div class="study-block">
      <h3>2. Detailed Explanation (विस्तृत व्याख्या)</h3>
      ${renderBilingualText(c.explanationEn || "", c.explanationHi || "")}
    </div>

    <div class="study-block">
      <h3>3. Key Exam Concepts (मुख्य बिंदु)</h3>
      <ul>${keyConceptsHtml}</ul>
    </div>

    <div class="study-block">
      <h3>4. Practical Examples (व्यावहारिक उदाहरण)</h3>
      ${examplesHtml}
    </div>

    ${(() => {
      const diag = window.AIStudyGuruDiagrams?.getDiagramForTopic(mat);
      if (!diag && !c.mermaidDiagram) return "";
      const compsHtml = (diag?.components || [])
        .map(
          (comp, idx) => `
          <div class="comp-card">
            <h4>${idx + 1}. ${escapeHtml(comp.name)}${state.lang !== "en" && comp.nameHi && comp.nameHi !== comp.name ? ` (${escapeHtml(comp.nameHi)})` : ""}</h4>
            ${state.lang !== "hi" ? `<p style="margin:4px 0;"><strong>Function:</strong> ${escapeHtml(comp.roleEn)}</p>` : ""}
            ${state.lang !== "en" ? `<p style="margin:4px 0;"><strong>कार्य:</strong> ${escapeHtml(comp.roleHi)}</p>` : ""}
            ${comp.exampleEn || comp.exampleHi ? `<p class="muted" style="margin:4px 0;"><strong>Example:</strong> ${escapeHtml(state.lang === "hi" ? (comp.exampleHi || comp.exampleEn) : (comp.exampleEn || comp.exampleHi))}</p>` : ""}
            ${comp.connectsTo && comp.connectsTo.length ? `<p class="muted" style="margin:2px 0;font-size:0.82rem;"><strong>Connects to:</strong> ${escapeHtml(comp.connectsTo.join(", "))}</p>` : ""}
          </div>`
        )
        .join("");

      return `
        <div class="study-block">
          <div class="section-top-row">
            <h3>5. Exam Notebook Diagram &amp; Explanation (नोटबुक डायग्राम)</h3>
            ${
              diag
                ? `<span class="pill ${diag.verified ? "pill-ok" : "pill-warn"}">${
                    diag.verified ? "Verified Textbook Convention" : "AI Supplementary (Verify with Textbook)"
                  }</span>`
                : ""
            }
          </div>
          ${
            diag
              ? `<p class="muted" style="margin:6px 0 10px;"><strong>${escapeHtml(diag.diagramType)}</strong> • Source: ${escapeHtml(diag.sourceRef)}</p>
                 <div class="notebook-diagram-card">
                   <canvas id="topicNotebookCanvas" class="notebook-diagram-canvas" width="1280" height="620"></canvas>
                 </div>
                 <div class="comp-grid">${compsHtml}</div>`
              : ""
          }
          ${
            c.mermaidDiagram
              ? `<details style="margin-top:10px;">
                   <summary class="muted" style="cursor:pointer;">View Raw Mermaid Diagram Reference</summary>
                   <div class="diagram-box" style="margin-top:8px;">
                     <pre class="mermaid">${escapeHtml(c.mermaidDiagram)}</pre>
                   </div>
                 </details>`
              : ""
          }
        </div>`;
    })()}

    ${numericalHtml}

    <div class="study-block">
      <h3>Short Answer Questions (लघु उत्तरीय प्रश्न)</h3>
      ${shortHtml}
    </div>

    <div class="study-block">
      <h3>Long Answer Questions (दीर्घ उत्तरीय प्रश्न)</h3>
      ${longHtml}
    </div>

    <div class="study-block">
      <h3>Practice MCQs (बहुविकल्पीय प्रश्न)</h3>
      ${mcqHtml}
    </div>

    <div class="exam-split">
      <div class="predicted-box">
        <span class="pill pill-warn">AI-Predicted (Not Verified PYQ)</span>
        <h3>AI-Generated Important Questions</h3>
        <ul>${predictedHtml}</ul>
      </div>
      <div class="verified-box">
        <span class="pill pill-ok">Verified Official PYQs</span>
        <h3>Verified Previous-Year Questions</h3>
        ${verifiedPyqHtml}
      </div>
    </div>
  `;

  // Render DCCN Handwritten PDF pages if active
  if (state.subjectId === "dccn" && window.AIStudyGuruDccnPdf) {
    window.AIStudyGuruDccnPdf.renderTopicPdfViewer(
      document.getElementById("dccnPdfViewer"),
      mat.topicId,
      (img) => {
        window.AIStudyGuruPlayer?.setPdfPageImage?.(img);
      }
    );
  }

  // Wire interactive MCQs
  els.topicContentArea.querySelectorAll(".mcq-card").forEach((card) => {
    const mIdx = Number(card.dataset.mcqIndex);
    const mcq = (c.mcqs || [])[mIdx];
    const fb = card.querySelector(".mcq-feedback");
    card.querySelectorAll(".mcq-opt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = Number(btn.dataset.opt);
        card.querySelectorAll(".mcq-opt-btn").forEach((b) => b.classList.remove("correct", "wrong"));
        if (chosen === mcq.correctIndex) {
          btn.classList.add("correct");
          fb.textContent = `Correct! ${mcq.explanationEn || ""} ${mcq.explanationHi ? "— " + mcq.explanationHi : ""}`;
        } else {
          btn.classList.add("wrong");
          fb.textContent = `Try again. Correct option is ${String.fromCharCode(65 + mcq.correctIndex)}. ${mcq.explanationEn || ""}`;
        }
        fb.classList.remove("hidden");
      });
    });
  });

  const diagCanvas = document.getElementById("topicNotebookCanvas");
  const diagObj = window.AIStudyGuruDiagrams?.getDiagramForTopic(mat);
  if (diagCanvas && diagObj) {
    const dCtx = diagCanvas.getContext("2d");
    window.AIStudyGuruDiagrams.drawNotebookDiagramOnCanvas(
      dCtx,
      diagObj,
      { x: 0, y: 0, w: diagCanvas.width, h: diagCanvas.height },
      diagCanvas.width / 1280,
      -1,
      1
    );
  }

  const startPlayer = () => {
    window.AIStudyGuruPlayer?.initForTopic(mat, {
      onPrevTopic: () => {
        if (state.selectedTopicIndex > 0) openTopic(state.selectedTopicIndex - 1);
      },
      onNextTopic: () => {
        if (state.selectedTopicIndex < unit.topics.length - 1) openTopic(state.selectedTopicIndex + 1);
      },
      onCompletionChange: () => renderUnitDetail(),
      onLecturePlaybackVerified: () => {
        if (state.currentMaterial) {
          state.currentMaterial.lecturePlaybackTested = true;
          if (state.adminMode) renderVerificationChecklist();
        }
      },
    });
  };

  // Render Mermaid diagram safely, then initialize Video Lecture slides
  if (c.mermaidDiagram && window.mermaid) {
    try {
      window.mermaid.initialize({ startOnLoad: false, theme: "default" });
      window.mermaid.run({ nodes: els.topicContentArea.querySelectorAll(".mermaid") }).then(startPlayer);
    } catch {
      startPlayer();
    }
  } else {
    startPlayer();
  }

  // Admin Review Panel
  if (state.adminMode) {
    els.adminReviewPanel.classList.remove("hidden");
    els.reviewDefEn.value = c.definitionEn || "";
    els.reviewDefHi.value = c.definitionHi || "";
    els.reviewExpEn.value = c.explanationEn || "";
    els.reviewExpHi.value = c.explanationHi || "";
    els.reviewMermaid.value = c.mermaidDiagram || "";
    const vSel = document.getElementById("verificationStatusSelect");
    const vBadge = document.getElementById("reviewVerifyBadge");
    const curV = mat.verificationStatus || (mat.status === "published" ? "Approved" : "Generated");
    if (vSel) vSel.value = curV === "Published" ? "Approved" : curV;
    if (vBadge) vBadge.textContent = mat.verificationStatus || "Generated";
    renderVerificationChecklist();
    renderVerifiedPyqEditor();
  } else {
    els.adminReviewPanel.classList.add("hidden");
  }
}

function runMaterialVerificationChecks(mat) {
  const c = mat?.content || {};
  const diag = window.AIStudyGuruDiagrams?.getDiagramForTopic(mat);
  const checks = [
    {
      label: "Official syllabus alignment (Unit & Topic code/title present)",
      pass: Boolean(mat.unitId && mat.topicId && mat.topicTitle),
    },
    {
      label: "Bilingual definitions (Hindi + English, complete sentences)",
      pass: (c.definitionEn || "").trim().length >= 15 && (c.definitionHi || "").trim().length >= 15,
    },
    {
      label: "Detailed bilingual explanations (Hindi + English)",
      pass: (c.explanationEn || "").trim().length >= 40 && (c.explanationHi || "").trim().length >= 40,
    },
    {
      label: "Key exam concepts (>= 2) and practical examples (>= 1)",
      pass: (c.keyConcepts || []).length >= 2 && (c.practicalExamples || []).length >= 1,
    },
    {
      label: "Diagram components use full technical names (no bare A/B/G/H)",
      pass: Boolean(diag && diag.components && diag.components.length >= 2 && diag.components.every((cp) => (cp.name || "").length > 2)),
    },
    {
      label: "Video lecture playback tested through completion",
      pass: Boolean(mat.lecturePlaybackTested || mat.verificationStatus === "Verified" || mat.verificationStatus === "Approved" || mat.verificationStatus === "Published"),
    },
  ];
  return checks;
}

function renderVerificationChecklist() {
  const ul = document.getElementById("verifyChecklist");
  if (!ul || !state.currentMaterial) return;
  const checks = runMaterialVerificationChecks(state.currentMaterial);
  ul.innerHTML = checks
    .map((ch) => `<li style="color:${ch.pass ? "#065f46" : "#991b1b"}">${ch.pass ? "✓" : "✗"} ${escapeHtml(ch.label)}</li>`)
    .join("");
}

function renderVerifiedPyqEditor() {
  const pyqs = state.currentMaterial?.verifiedPyqs || [];
  els.verifiedPyqEditList.innerHTML = "";
  pyqs.forEach((p, idx) => {
    const row = document.createElement("div");
    row.className = "pyq-edit-item";
    row.innerHTML = `<span><strong>[${escapeHtml(p.year)}]</strong> ${escapeHtml(p.question)}</span><button type="button" class="btn btn-outline">Remove</button>`;
    row.querySelector("button").addEventListener("click", () => {
      state.currentMaterial.verifiedPyqs.splice(idx, 1);
      renderVerifiedPyqEditor();
    });
    els.verifiedPyqEditList.appendChild(row);
  });
}

async function saveMaterial(targetStatus) {
  if (!state.currentMaterial) return;
  const mat = state.currentMaterial;
  mat.content = mat.content || {};
  mat.content.definitionEn = els.reviewDefEn.value.trim();
  mat.content.definitionHi = els.reviewDefHi.value.trim();
  mat.content.explanationEn = els.reviewExpEn.value.trim();
  mat.content.explanationHi = els.reviewExpHi.value.trim();
  mat.content.mermaidDiagram = els.reviewMermaid.value.trim();

  const vSel = document.getElementById("verificationStatusSelect");
  const chosenV = vSel ? vSel.value : "Under Review";
  if (targetStatus === "published" && chosenV !== "Verified" && chosenV !== "Approved") {
    els.reviewFeedback.style.color = "#991b1b";
    els.reviewFeedback.textContent = "Cannot publish: run verification and set status to Verified or Approved first.";
    return;
  }

  mat.verificationStatus = targetStatus === "published" ? "Published" : chosenV;
  mat.status = targetStatus;

  const res = await fetch(`/api/materials/${mat.unitId}/${mat.topicId}`, {
    method: "POST",
    headers: adminHeaders(),
    body: JSON.stringify(mat),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok) {
    els.reviewFeedback.style.color = "#065f46";
    els.reviewFeedback.textContent = targetStatus === "published" ? "Verified, Approved & Published!" : `Saved (${mat.verificationStatus})!`;
    await refreshMaterialsIndex();
    render();
  } else {
    els.reviewFeedback.style.color = "#991b1b";
    els.reviewFeedback.textContent = data.error || "Failed to save.";
  }
}

function renderAdminSection() {
  const showAdminBtn = state.isAdminRoute || state.adminMode;
  els.toggleAdminBtn.classList.toggle("hidden", !showAdminBtn);
  document.getElementById("ddAdminBtn")?.classList.toggle("hidden", !showAdminBtn);
  els.toggleAdminBtn.textContent = state.adminMode ? "Admin: ON (Logout)" : "Admin Login";
  els.toggleAdminBtn.classList.toggle("active", state.adminMode);
  els.geminiSetupCard.classList.toggle("hidden", !state.adminMode);
  els.adminPanel.classList.toggle("hidden", !state.adminMode);

  if (!state.adminMode) return;

  els.apiKeyStatusBadge.textContent = state.config.hasApiKey ? `Connected (${state.config.maskedKey})` : "Not Configured";
  els.apiKeyStatusBadge.className = `pill ${state.config.hasApiKey ? "pill-ok" : "pill-warn"}`;
  els.geminiModelSelect.value = state.config.model || "gemini-3.5-flash-lite";

  const unit = state.syllabus.units[state.selectedUnitIndex];
  els.adminUnitLabel.textContent = `Unit ${unit.number}`;
  els.adminUnitTitle.value = unit.title || "";
  els.adminUnitTitleHi.value = unit.titleHi || "";
  els.adminTopicsInput.value = (unit.topics || [])
    .map((t) => (t.code ? `${t.code} ${t.title}` : t.title))
    .join("\n");
  els.adminUnitStatus.value = unit.status || "incomplete";
}

function render() {
  if (!state.syllabus) return;
  renderBanner();
  renderDashboardExtras();
  renderSidebar();
  renderUnitDetail();
  renderAdminSection();
  if (state.selectedTopicIndex !== null) renderTopicWorkspace();
}

// Event Listeners
els.langSelect.addEventListener("change", (e) => {
  state.lang = e.target.value;
  render();
});

const adminModal = document.getElementById("adminLoginModal");
const adminAuthForm = document.getElementById("adminAuthForm");
const adminPwInput = document.getElementById("adminPasswordInput");
const adminAuthFb = document.getElementById("adminAuthFeedback");

function openAdminAuthModal() {
  if (!adminModal) return;
  document.getElementById("adminModalTitle").textContent = state.needsAdminSetup
    ? "Create Owner Admin Password"
    : "Admin Login";
  document.getElementById("adminModalDesc").textContent = state.needsAdminSetup
    ? "First-time setup: create a secure password to protect admin controls and API settings."
    : "Enter your admin password to manage syllabus, API config, and publishing.";
  document.getElementById("adminAuthSubmitBtn").textContent = state.needsAdminSetup ? "Set Password & Login" : "Login";
  adminPwInput.value = "";
  adminAuthFb.textContent = "";
  adminModal.classList.remove("hidden");
  adminPwInput.focus();
}

document.getElementById("closeAdminModalBtn")?.addEventListener("click", () => {
  adminModal?.classList.add("hidden");
});

els.toggleAdminBtn.addEventListener("click", async () => {
  if (state.adminMode) {
    await fetch("/api/auth/logout", { method: "POST", headers: adminHeaders() });
    state.adminMode = false;
    state.csrfToken = "";
    state.config = { hasApiKey: false, maskedKey: "", model: "gemini-3.5-flash-lite" };
    await refreshMaterialsIndex();
    render();
    return;
  }
  openAdminAuthModal();
});

adminAuthForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = adminPwInput.value.trim();
  const endpoint = state.needsAdminSetup ? "/api/auth/setup" : "/api/auth/login";
  adminAuthFb.textContent = "Verifying...";
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pw }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      adminAuthFb.style.color = "#991b1b";
      adminAuthFb.textContent = data.error || "Authentication failed.";
      return;
    }
    state.adminMode = true;
    state.needsAdminSetup = false;
    state.csrfToken = data.csrfToken || "";
    adminModal?.classList.add("hidden");
    const cfgRes = await fetch("/api/config");
    if (cfgRes.ok) state.config = await cfgRes.json();
    await refreshMaterialsIndex();
    render();
  } catch {
    adminAuthFb.style.color = "#991b1b";
    adminAuthFb.textContent = "Server unreachable.";
  }
});

document.getElementById("changePasswordForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const curPw = document.getElementById("curAdminPwInput").value.trim();
  const newPw = document.getElementById("newAdminPwInput").value.trim();
  const fb = document.getElementById("pwChangeFeedback");
  const res = await fetch("/api/auth/change-password", {
    method: "POST",
    headers: adminHeaders(),
    body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok) {
    state.csrfToken = data.csrfToken || state.csrfToken;
    document.getElementById("curAdminPwInput").value = "";
    document.getElementById("newAdminPwInput").value = "";
    fb.style.color = "#065f46";
    fb.textContent = "Admin password updated!";
  } else {
    fb.style.color = "#991b1b";
    fb.textContent = data.error || "Password update failed.";
  }
});

document.getElementById("runVerifyBtn")?.addEventListener("click", () => {
  if (!state.currentMaterial) return;
  const checks = runMaterialVerificationChecks(state.currentMaterial);
  renderVerificationChecklist();
  const allNotesPass = checks.slice(0, 5).every((ch) => ch.pass);
  const vSel = document.getElementById("verificationStatusSelect");
  if (!allNotesPass) {
    if (vSel) vSel.value = "Verification Failed";
    els.reviewFeedback.style.color = "#991b1b";
    els.reviewFeedback.textContent = "Verification Failed: fix the failing items above before publishing.";
  } else if (!checks[5].pass) {
    if (vSel) vSel.value = "Under Review";
    els.reviewFeedback.style.color = "#9a3412";
    els.reviewFeedback.textContent = "Notes passed! Now play the Video Lecture through completion to mark Verified.";
  } else {
    if (vSel) vSel.value = "Verified";
    els.reviewFeedback.style.color = "#065f46";
    els.reviewFeedback.textContent = "All checks passed! Set to Approved and click Approve & Publish.";
  }
});

// AI Learning Assistant Chat
document.getElementById("assistantForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("assistantInput");
  const msgsEl = document.getElementById("assistantMessages");
  const sendBtn = document.getElementById("assistantSendBtn");
  const q = input.value.trim();
  if (!q) return;

  const userDiv = document.createElement("div");
  userDiv.className = "chat-msg user";
  userDiv.textContent = q;
  msgsEl.appendChild(userDiv);
  input.value = "";
  sendBtn.disabled = true;

  const botDiv = document.createElement("div");
  botDiv.className = "chat-msg bot";
  botDiv.textContent = "Thinking...";
  msgsEl.appendChild(botDiv);
  msgsEl.scrollTop = msgsEl.scrollHeight;

  const unit = state.syllabus?.units[state.selectedUnitIndex];
  const topic = unit?.topics?.[state.selectedTopicIndex];

  try {
    const res = await fetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        unitId: unit?.id || "",
        topicId: topic?.id || "",
        question: q,
        history: state.assistantHistory,
        lang: state.lang,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      botDiv.textContent = data.error || "Assistant unavailable.";
    } else {
      botDiv.innerHTML = escapeHtml(data.answer).replace(/\n/g, "<br/>");
      state.assistantHistory.push({ role: "user", text: q }, { role: "assistant", text: data.answer });
    }
  } catch {
    botDiv.textContent = "Network error reaching AI Assistant.";
  } finally {
    sendBtn.disabled = false;
    msgsEl.scrollTop = msgsEl.scrollHeight;
  }
});

els.configForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const apiKey = els.geminiKeyInput.value.trim();
  const model = els.geminiModelSelect.value;

  if (!apiKey && !state.config.hasApiKey) {
    els.configFeedback.style.color = "#991b1b";
    els.configFeedback.textContent = "Please paste your Gemini Free Tier API key first.";
    return;
  }

  els.configFeedback.style.color = "#1e40af";
  els.configFeedback.textContent = "Saving configuration...";

  try {
    const res = await fetch("/api/config", {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        geminiApiKey: apiKey,
        model,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      state.config = data;
      els.geminiKeyInput.value = "";
      els.configFeedback.style.color = "#065f46";
      els.configFeedback.textContent = `Saved! Connected (${data.maskedKey}) with ${data.model}.`;
      renderAdminSection();
    } else if (res.status === 404) {
      els.configFeedback.style.color = "#991b1b";
      els.configFeedback.textContent = "Old server is running (/api/config not found). Close the server window and run start_website.bat again.";
    } else {
      els.configFeedback.style.color = "#991b1b";
      els.configFeedback.textContent = data.error || `Save failed (HTTP ${res.status}).`;
    }
  } catch {
    els.configFeedback.style.color = "#991b1b";
    els.configFeedback.textContent = "Cannot reach server. Make sure you opened http://127.0.0.1:8000 via start_website.bat.";
  }
});

els.generateNextBtn.addEventListener("click", () => {
  const unit = state.syllabus.units[state.selectedUnitIndex];
  const idx = (unit.topics || []).findIndex((t) => getTopicStatus(unit.id, t.id) === "pending_generation");
  if (idx !== -1) generateTopicMaterial(unit.id, unit.topics[idx].id, idx);
});

els.generateSeqBtn.addEventListener("click", async () => {
  const unit = state.syllabus.units[state.selectedUnitIndex];
  const pendingIndices = (unit.topics || [])
    .map((t, idx) => (getTopicStatus(unit.id, t.id) === "pending_generation" ? idx : -1))
    .filter((idx) => idx !== -1);

  if (pendingIndices.length === 0) return;
  for (let i = 0; i < pendingIndices.length; i += 1) {
    const tIdx = pendingIndices[i];
    const topic = unit.topics[tIdx];
    if (i > 0) {
      const proceed = window.confirm(
        `Previous topic saved as draft. Generate next pending topic (${topic.code} ${topic.title})?`
      );
      if (!proceed) {
        els.generationProgressMsg.textContent = "Sequential generation paused by user.";
        break;
      }
    }
    const ok = await generateTopicMaterial(unit.id, topic.id, tIdx);
    if (!ok) {
      const cont = window.confirm(
        `Topic ${topic.code} failed to generate. Continue to the next pending topic?`
      );
      if (!cont) break;
    }
  }
});

els.generateTopicBtn.addEventListener("click", () => {
  const unit = state.syllabus.units[state.selectedUnitIndex];
  const topic = unit.topics[state.selectedTopicIndex];
  if (topic) generateTopicMaterial(unit.id, topic.id, state.selectedTopicIndex);
});

els.addPyqBtn.addEventListener("click", () => {
  const year = els.newPyqYear.value.trim();
  const question = els.newPyqQuestion.value.trim();
  if (!year || !question || !state.currentMaterial) return;
  state.currentMaterial.verifiedPyqs = state.currentMaterial.verifiedPyqs || [];
  state.currentMaterial.verifiedPyqs.push({ year, question });
  els.newPyqYear.value = "";
  els.newPyqQuestion.value = "";
  renderVerifiedPyqEditor();
});

els.saveDraftBtn.addEventListener("click", () => saveMaterial("draft"));
els.reviewForm.addEventListener("submit", (e) => {
  e.preventDefault();
  saveMaterial("published");
});

els.downloadPdfBtn.addEventListener("click", () => window.print());

els.syllabusForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const unit = state.syllabus.units[state.selectedUnitIndex];
  const rawTopics = els.adminTopicsInput.value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  unit.title = els.adminUnitTitle.value.trim() || `Unit ${unit.number}`;
  unit.titleHi = els.adminUnitTitleHi.value.trim();
  unit.topics = rawTopics.map((line, i) => {
    const match = line.match(/^(\d+\.\d+)\s+(.+)$/);
    return {
      id: `u${unit.number}-t${i + 1}`,
      code: match ? match[1] : `${unit.number}.${i + 1}`,
      title: match ? match[2] : line,
      status: getTopicStatus(unit.id, `u${unit.number}-t${i + 1}`),
    };
  });
  unit.status = els.adminUnitStatus.value;
  unit.incompleteReason = unit.status === "complete" ? "" : "Marked incomplete for later correction.";
  state.syllabus.lastUpdated = new Date().toISOString();

  const res = await fetch("/api/syllabus", {
    method: "POST",
    headers: adminHeaders(),
    body: JSON.stringify(state.syllabus),
  });
  els.saveFeedback.textContent = res.ok ? "Saved to data/syllabus.json!" : "Save failed.";
  render();
});

// Populate Subject Selector (Extensible for Future Diploma CS Subjects)
if (els.subjectSelect && window.AIStudyGuruDiagrams?.SUBJECT_REGISTRY) {
  els.subjectSelect.innerHTML = "";
  window.AIStudyGuruDiagrams.SUBJECT_REGISTRY.forEach((subj) => {
    const opt = document.createElement("option");
    opt.value = subj.id;
    opt.textContent = subj.active ? `${subj.name} (Active)` : `${subj.name} (Template Ready)`;
    els.subjectSelect.appendChild(opt);
  });
  els.subjectSelect.value = state.subjectId;
  els.subjectSelect.addEventListener("change", () => {
    const chosen = window.AIStudyGuruDiagrams.SUBJECT_REGISTRY.find((s) => s.id === els.subjectSelect.value);
    if (chosen && chosen.active) {
      switchSubject(chosen.id);
    } else if (chosen && !chosen.active) {
      els.statusBanner.innerHTML =
        `<strong>${escapeHtml(chosen.name)}</strong> is registered for future expansion (Diagram templates ready: ${escapeHtml((chosen.templates || []).join(", "))}). ` +
        `Staying on current active subject.`;
      els.subjectSelect.value = state.subjectId;
    }
  });
}

// Theme Toggle (Light / Dark) & Profile Dropdown
(function initThemeAndHeader() {
  const themeBtn = document.getElementById("themeToggleBtn");
  const ddThemeBtn = document.getElementById("ddThemeBtn");
  const profileBtn = document.getElementById("profileMenuBtn");
  const profileDropdown = document.getElementById("profileDropdown");
  const ddAdminBtn = document.getElementById("ddAdminBtn");

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("aiStudyGuruTheme_v1", theme);
    if (themeBtn) themeBtn.textContent = theme === "dark" ? "☀️ Light" : "🌙 Dark";
  }

  const savedTheme = localStorage.getItem("aiStudyGuruTheme_v1") || "light";
  applyTheme(savedTheme);

  const toggleTheme = () => {
    const cur = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    applyTheme(cur === "dark" ? "light" : "dark");
  };
  themeBtn?.addEventListener("click", toggleTheme);
  ddThemeBtn?.addEventListener("click", () => {
    toggleTheme();
    profileDropdown?.classList.add("hidden");
  });

  profileBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    const hidden = profileDropdown?.classList.toggle("hidden");
    profileBtn.setAttribute("aria-expanded", String(!hidden));
  });
  document.addEventListener("click", () => profileDropdown?.classList.add("hidden"));

  ddAdminBtn?.addEventListener("click", () => {
    els.toggleAdminBtn?.click();
    profileDropdown?.classList.add("hidden");
  });

  // Dashboard Quick Actions
  document.getElementById("dashOpenVideoBtn")?.addEventListener("click", () => {
    if (state.selectedTopicIndex === null) openTopic(0);
    setTimeout(() => document.getElementById("videoLectureSection")?.scrollIntoView({ behavior: "smooth" }), 250);
  });
  document.getElementById("dashOpenPdfBtn")?.addEventListener("click", () => {
    if (state.selectedTopicIndex === null) openTopic(0);
    setTimeout(() => document.getElementById("topicWorkspace")?.scrollIntoView({ behavior: "smooth" }), 250);
  });
  document.getElementById("dashOpenAiBtn")?.addEventListener("click", () => {
    if (state.selectedTopicIndex === null) openTopic(0);
    setTimeout(() => document.getElementById("assistantPanel")?.scrollIntoView({ behavior: "smooth" }), 250);
  });
})();

loadInitialData();
