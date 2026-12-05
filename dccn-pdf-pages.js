/* AI Study Guru — DCCN Handwritten PDF Page Mapper, IndexedDB Cache & Upright Renderer */
(function () {
  const DB_NAME = "aiStudyGuruPdfStore_v1";
  const STORE_NAME = "pdfs";
  const PDF_KEY = "dccn_notes_pdf";

  // Exact page-to-topic mapping for the 44-page handwritten DCCN PDF
  const DCCN_TOPIC_PDF_MAP = {
    "dccn-u1-t1": [1],
    "dccn-u1-t2": [2, 3],
    "dccn-u1-t3": [4],
    "dccn-u1-t4": [5, 6],
    "dccn-u1-t5": [6, 7, 8],
    "dccn-u1-t6": [8, 9, 10],
    "dccn-u2-t1": [11, 12, 13, 14],
    "dccn-u2-t2": [15],
    "dccn-u2-t3": [16, 17],
    "dccn-u2-t4": [17, 18, 19],
    "dccn-u2-t5": [20, 21, 22],
    "dccn-u2-t6": [22, 23, 24],
    "dccn-u3-t1": [24, 25],
    "dccn-u3-t2": [26],
    "dccn-u3-t3": [27, 28],
    "dccn-u3-t4": [28, 29],
    "dccn-u3-t5": [29],
    "dccn-u4-t1": [30],
    "dccn-u4-t2": [31],
    "dccn-u4-t3": [32, 33],
    "dccn-u4-t4": [33, 34],
    "dccn-u5-t1": [35, 36],
    "dccn-u5-t2": [36, 37],
    "dccn-u5-t3": [37, 38, 39, 40],
    "dccn-u5-t4": [40, 41, 42, 43],
    "dccn-u5-t5": [43, 44],
  };

  // Upright pages: 1,2,3,4,9,15,16,18,22. Sideways pages need +270 deg rotation to read upright.
  const UPRIGHT_PAGES = new Set([1, 2, 3, 4, 9, 15, 16, 18, 22]);

  let pdfDoc = null;
  let pdfLoadingPromise = null;
  const pageImageCache = new Map(); // pageNum -> HTMLImageElement
  const customRotations = new Map(); // pageNum -> extra degrees

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("No IndexedDB"));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function savePdfBytes(arrayBuffer) {
    try {
      const db = await openDb();
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(arrayBuffer, PDF_KEY);
    } catch {
      // Ignore storage quota errors
    }
  }

  async function loadSavedPdfBytes() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(PDF_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async function ensurePdfLoaded() {
    if (pdfDoc) return pdfDoc;
    if (pdfLoadingPromise) return pdfLoadingPromise;
    if (!window.pdfjsLib) return null;

    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

    pdfLoadingPromise = (async () => {
      // 1. Try local server path data/dccn/dccn_notes.pdf
      try {
        const res = await fetch("data/dccn/dccn_notes.pdf");
        if (res.ok) {
          const buf = await res.arrayBuffer();
          pdfDoc = await window.pdfjsLib.getDocument({ data: buf }).promise;
          return pdfDoc;
        }
      } catch {
        // Ignore
      }
      // 2. Try saved IndexedDB PDF
      const saved = await loadSavedPdfBytes();
      if (saved) {
        pdfDoc = await window.pdfjsLib.getDocument({ data: saved }).promise;
        return pdfDoc;
      }
      return null;
    })();

    const result = await pdfLoadingPromise;
    pdfLoadingPromise = null;
    return result;
  }

  async function loadFromFile(file) {
    if (!file || !window.pdfjsLib) return false;
    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const buf = await file.arrayBuffer();
    // Save permanently on server so no re-upload is ever needed
    try {
      await fetch("/api/dccn/upload-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/pdf" },
        body: buf.slice(0),
      });
    } catch {
      // Fallback to IndexedDB only
    }
    await savePdfBytes(buf.slice(0));
    pageImageCache.clear();
    pdfDoc = await window.pdfjsLib.getDocument({ data: buf }).promise;
    return true;
  }

  function getPageRotation(pageNum, pdfIntrinsicRotate) {
    if (customRotations.has(pageNum)) {
      return (pdfIntrinsicRotate + customRotations.get(pageNum)) % 360;
    }
    const autoDelta = UPRIGHT_PAGES.has(pageNum) ? 0 : 270;
    return (pdfIntrinsicRotate + autoDelta) % 360;
  }

  async function renderPageToImage(pageNum) {
    const cacheKey = `${pageNum}_${customRotations.get(pageNum) || "auto"}`;
    if (pageImageCache.has(cacheKey)) return pageImageCache.get(cacheKey);
    const doc = await ensurePdfLoaded();
    if (!doc || pageNum < 1 || pageNum > doc.numPages) return null;

    const page = await doc.getPage(pageNum);
    const rotation = getPageRotation(pageNum, page.rotate || 0);
    const viewport = page.getViewport({ scale: 1.6, rotation });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport }).promise;

    const img = new Image();
    img.src = canvas.toDataURL("image/jpeg", 0.9);
    await new Promise((r) => {
      img.onload = r;
      img.onerror = r;
    });
    pageImageCache.set(cacheKey, img);
    return img;
  }

  async function renderTopicPdfViewer(container, topicId, onReadyImage) {
    if (!container) return;
    const pages = DCCN_TOPIC_PDF_MAP[topicId] || [];
    if (!pages.length) {
      container.innerHTML = "";
      return;
    }

    const doc = await ensurePdfLoaded();
    if (!doc) {
      container.innerHTML = `
        <div class="pdf-upload-prompt">
          <p><strong>📄 अपना Handwritten DCCN PDF यहाँ दिखाने के लिए एक बार चुनें (Pages ${pages.join(", ")}):</strong></p>
          <p class="muted" style="font-size:0.84rem;margin:4px 0 8px;">एक बार PDF चुनने के बाद यह ब्राउज़र में सेव हो जाएगा और हर टॉपिक व वीडियो लेक्चर में अपने-आप दिखेगा।</p>
          <label class="btn btn-primary btn-sm" style="cursor:pointer;display:inline-block;">
            📂 Select DCCN PDF File
            <input type="file" id="dccnPdfFileInput" accept="application/pdf" class="hidden" />
          </label>
        </div>
      `;
      const input = container.querySelector("#dccnPdfFileInput");
      input?.addEventListener("change", async (e) => {
        const f = e.target.files?.[0];
        if (f) {
          await loadFromFile(f);
          renderTopicPdfViewer(container, topicId, onReadyImage);
        }
      });
      return;
    }

    container.innerHTML = `
      <div class="pdf-pages-toolbar" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
        <span class="pill pill-ok">📄 Handwritten PDF Page(s): ${pages.join(", ")}</span>
        <label class="btn btn-outline btn-sm" style="cursor:pointer;">
          🔄 Change PDF
          <input type="file" id="dccnPdfChangeInput" accept="application/pdf" class="hidden" />
        </label>
      </div>
      <div id="dccnPdfPagesList" class="pdf-pages-list"></div>
    `;
    const listEl = container.querySelector("#dccnPdfPagesList");
    container.querySelector("#dccnPdfChangeInput")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (f) {
        await loadFromFile(f);
        renderTopicPdfViewer(container, topicId, onReadyImage);
      }
    });

    for (let i = 0; i < pages.length; i += 1) {
      const pNum = pages[i];
      const img = await renderPageToImage(pNum);
      if (!img) continue;
      if (i === 0 && typeof onReadyImage === "function") {
        onReadyImage(img, pNum);
      }
      const wrap = document.createElement("div");
      wrap.className = "pdf-page-card";
      wrap.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <small class="muted">Page ${pNum}</small>
          <button type="button" class="btn btn-outline btn-sm rotate-pdf-btn">↻ Rotate 90°</button>
        </div>
      `;
      img.style.width = "100%";
      img.style.borderRadius = "8px";
      img.style.border = "1px solid var(--border)";
      wrap.appendChild(img);
      wrap.querySelector(".rotate-pdf-btn")?.addEventListener("click", async () => {
        const cur = customRotations.has(pNum)
          ? customRotations.get(pNum)
          : UPRIGHT_PAGES.has(pNum)
          ? 0
          : 270;
        customRotations.set(pNum, (cur + 90) % 360);
        renderTopicPdfViewer(container, topicId, onReadyImage);
      });
      listEl.appendChild(wrap);
    }
  }

  async function getFirstPageImageForTopic(topicId) {
    const pages = DCCN_TOPIC_PDF_MAP[topicId];
    if (!pages || !pages.length) return null;
    return await renderPageToImage(pages[0]);
  }

  window.AIStudyGuruDccnPdf = {
    DCCN_TOPIC_PDF_MAP,
    renderTopicPdfViewer,
    getFirstPageImageForTopic,
  };
})();
