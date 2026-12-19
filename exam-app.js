/* Phase-2+ Digitized Exam App:
   - Authentic CET-6 typography, Day/Night mode, separated Directions
   - Zero scroll-jump surgical DOM updates & clearable options
   - Exam-mode soft eye-friendly highlighting & Q-number evidence linking (vocab hidden during exam)
   - Single-viewport Banked Cloze with bottom Word Bank dock
   - Auto-loaded listening audio & interactive waveform + Cross-Paper Growth + Bidirectional Vocab Sync */
(function (global) {
  "use strict";

  const BUILTIN_PAPERS = [
    { id: "cet6_2026_06_1", label: "2026年6月六级真题（第1套）" },
    { id: "cet6_2026_06_2", label: "2026年6月六级真题（第2套）" },
    { id: "cet6_2026_06_3", label: "2026年6月六级真题（第3套）" },
    { id: "cet6_2025_12_1", label: "2025年12月六级真题（第1套）" },
    { id: "cet6_2025_12_2", label: "2025年12月六级真题（第2套）" },
    { id: "cet6_2025_12_3", label: "2025年12月六级真题（第3套）" },
    { id: "cet6_2025_06_1", label: "2025年6月六级真题（第1套）" },
    { id: "cet6_2025_06_2", label: "2025年6月六级真题（第2套）" },
    { id: "cet6_2025_06_3", label: "2025年6月六级真题（第3套）" },
    { id: "cet6_2024_12_1", label: "2024年12月六级真题（第1套）" },
    { id: "cet6_2024_12_2", label: "2024年12月六级真题（第2套）" },
    { id: "cet6_2024_12_3", label: "2024年12月六级真题（第3套）" },
    { id: "cet6_2024_06_1", label: "2024年6月六级真题（第1套）" },
    { id: "cet6_2024_06_2", label: "2024年6月六级真题（第2套）" },
    { id: "cet6_2024_06_3", label: "2024年6月六级真题（第3套）" },
    { id: "cet6_2023_12_1", label: "2023年12月六级真题（第1套）" },
    { id: "cet6_2023_12_2", label: "2023年12月六级真题（第2套）" },
    { id: "cet6_2023_12_3", label: "2023年12月六级真题（第3套）" },
    { id: "cet6_2023_06_1", label: "2023年6月六级真题（第1套）" },
    { id: "cet6_2023_06_2", label: "2023年6月六级真题（第2套）" },
    { id: "cet6_2023_06_3", label: "2023年6月六级真题（第3套）" },
    { id: "cet6_2022_12_1", label: "2022年12月六级真题（第1套）" },
    { id: "cet6_2022_12_2", label: "2022年12月六级真题（第2套）" },
    { id: "cet6_2022_12_3", label: "2022年12月六级真题（第3套）" },
    { id: "cet6_2022_06_1", label: "2022年6月六级真题（第1套）" },
    { id: "cet6_2022_06_2", label: "2022年6月六级真题（第2套）" },
    { id: "cet6_2022_06_3", label: "2022年6月六级真题（第3套）" },
    { id: "cet6_2021_12_1", label: "2021年12月六级真题（第1套）" },
    { id: "cet6_2021_12_2", label: "2021年12月六级真题（第2套）" },
    { id: "cet6_2021_12_3", label: "2021年12月六级真题（第3套）" }
  ];

  const SECTIONS = [
    { id: "writing", label: "Part I 写作", budgetMin: 30 },
    { id: "listening", label: "Part II 听力 (1–25)", budgetMin: 30 },
    { id: "readingC", label: "阅读精读 (46–55)", budgetMin: 20 },
    { id: "readingB", label: "阅读匹配 (36–45)", budgetMin: 15 },
    { id: "translation", label: "Part IV 翻译", budgetMin: 25 },
    { id: "readingA", label: "选词填空 (26–35)", budgetMin: 8 }
  ];

  const ERROR_CAUSES = [
    "生词/熟词僻义",
    "干扰项陷阱",
    "同义替换未识",
    "连读/走神断片",
    "长难句误读",
    "改错手",
    "时间不足蒙题"
  ];

  const DEFAULT_FIREBASE = {
    projectId: "vocab-trainer-b9016",
    apiKey: "AIzaSyCoXDa2BuxY9jGK6SoG0d1d5vMDeabGYXQ"
  };
  const CLOUD_CFG_KEY = "cet6_firebase_cfg_v1";
  const ATTEMPTS_KEY = "cet6_exam_attempts_v1";
  const VOCAB_STORAGE_KEY = "cet6_atomic_vocab_v1";
  const CUSTOM_VOCAB_KEY = "cet6_exam_custom_vocab_v1";
  const CUSTOM_PAPERS_KEY = "cet6_exam_custom_papers_v1";
  const THEME_KEY = "cet6_exam_theme_v1";

  global.__CET6_EXAMS__ = global.__CET6_EXAMS__ || {};

  let customPapers = [];
  let currentPaperId = BUILTIN_PAPERS[0].id;
  let currentPaper = null;
  let workspaceMode = "exam"; // "exam" | "review"
  let currentTab = "writing"; // exam section id
  let activeBlankNum = 26;
  let focusedQNum = null;
  let reviewFilter = "all";
  let reportSubTab = "overview"; // overview | writing | translation | readingC | readingB | readingA | growth
  let reviewOnlyFocus = true;
  let aiLoadingKey = "";
  let aiErrorByMod = {};
  let sharedAiConfig = { proxyUrl: "https://cet6-ai-proxy.jarfield-cet6.workers.dev", model: "deepseek-v4.1-flash" };
  let quickWordClickMode = false;
  let showTrainerHardOverlay = false;
  const collapsedDirs = new Set();

  // Live timer & audio state
  let timerRunning = false;
  let tickInterval = null;
  let lastQFocusTs = 0;
  let audioSrcUrl = "";
  let audioObjectUrl = null;
  let audioDecodedUrl = "";
  let audioEl = null;
  let lastAudioTime = 0;
  let manualMarkA = null;
  let lastWritingKeyTs = 0;
  let lastTransKeyTs = 0;

  // Selection & Highlight Popover State
  const hlRawTextMap = new Map(); // hlKey -> raw plain string
  let pendingSelection = null; // { mode: "new"|"edit", hlKey, start, end, text, context, source, qChoices, editId }

  let cloudCfg = { projectId: "", apiKey: "", syncId: "", displayName: "", passHash: "" };
  let attempts = [];
  let toastTimer = null;

  // Paragraph re-read IntersectionObserver state
  let paraObserver = null;
  const visibleParas = new Map();

  // Cached CET-6 vocab lookup
  let cet6WordIndex = null;
  let trainerHardWordsSet = new Set();

  function makeFreshSession(paperId) {
    return {
      id: `${paperId}_${Date.now()}`,
      paperId,
      startedAt: Date.now(),
      submittedAt: 0,
      submitted: false,
      elapsedSec: 0,
      sectionSec: { writing: 0, listening: 0, readingA: 0, readingB: 0, readingC: 0, translation: 0 },
      answers: {},
      history: {},
      eliminated: {},
      confidence: {},
      dwellMs: {},
      causes: {},
      highlights: [], // [{ id, hlKey, start, end, text, color, qNum }]
      aiReports: {},  // { writing, translation, readingC, readingB, readingA }
      paraTelemetry: {},
      audioReplays: [],
      audioBuckets: {},
      writingText: "",
      writingPauses: [],
      writingBackspaces: 0,
      writingScore: 10,
      translationText: "",
      translationPauses: [],
      translationBackspaces: 0,
      translationScore: 10,
      vocab: []
    };
  }

  let session = makeFreshSession(currentPaperId);

  function draftKey(paperId) { return `cet6_exam_draft_v1_${paperId}`; }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.display = "none"; }, 2600);
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtSec(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  }

  function countEnglishWords(text) {
    const m = String(text || "").trim().match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g);
    return m ? m.length : 0;
  }

  // --- Theme (Day / Night Mode) ---
  function applyTheme(theme) {
    const t = theme === "dark" ? "dark" : "light";
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.setAttribute("data-theme", t);
    }
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
    const btn = document.getElementById("btnTheme");
    if (btn) btn.textContent = t === "dark" ? "☀️ 日间" : "🌙 夜间";
    if (workspaceMode === "review" && reportSubTab === "growth") renderMainPreserveScroll();
  }

  function toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme") || "light";
    const next = cur === "dark" ? "light" : "dark";
    applyTheme(next);
    showToast(next === "dark" ? "🌙 已切换至夜间护眼模式" : "☀️ 已切换至日间纸质考卷模式");
  }

  function loadSavedTheme() {
    let saved = "light";
    try { saved = localStorage.getItem(THEME_KEY) || "light"; } catch (e) {}
    applyTheme(saved);
  }

  // --- Paper Normalization (Ensure Directions Separate from Formal Text) ---
  function normalizePaperDirections(paper) {
    if (!paper || !paper.reading) return paper;
    const secA = paper.reading.sectionA;
    if (secA && Array.isArray(secA.paragraphs) && secA.paragraphs.length) {
      const first = String(secA.paragraphs[0] || "").trim();
      if (/^Directions\s*[:：]/i.test(first)) {
        if (!secA.directions || !secA.directions.trim()) {
          secA.directions = first.replace(/^Directions\s*[:：]\s*/i, "");
        }
        secA.paragraphs = secA.paragraphs.slice(1);
      }
    }
    return paper;
  }

  function stripDirectionsPrefix(txt) {
    return String(txt || "").trim().replace(/^Directions\s*[:：]\s*/i, "");
  }

  function parseWritingDirections(raw) {
    const clean = stripDirectionsPrefix(raw);
    const qMatch = clean.match(/[“"]([^”"]{25,})[”"]/);
    if (!qMatch) return { directionsText: clean, openingSentence: "" };
    return { directionsText: clean, openingSentence: qMatch[1].trim() };
  }

  function renderDirectionsBox(dirId, rawText, titleLabel) {
    const body = stripDirectionsPrefix(rawText);
    if (!body) return "";
    const isCollapsed = collapsedDirs.has(dirId);
    return `
      <div class="directions-box ${isCollapsed ? "collapsed" : ""}" id="dirbox_${dirId}">
        <div class="directions-bar">
          <span>📋 ${escapeHtml(titleLabel || "DIRECTIONS")}</span>
          <button class="directions-toggle" onclick="toggleDirectionsBox('${dirId}')">${isCollapsed ? "展开 ▾" : "收起 ▴"}</button>
        </div>
        <div class="directions-body"><b class="dir-lead">Directions:</b> ${escapeHtml(body)}</div>
      </div>
    `;
  }

  function toggleDirectionsBox(dirId) {
    if (collapsedDirs.has(dirId)) collapsedDirs.delete(dirId);
    else collapsedDirs.add(dirId);
    const box = document.getElementById(`dirbox_${dirId}`);
    if (box) {
      const collapsed = collapsedDirs.has(dirId);
      box.classList.toggle("collapsed", collapsed);
      const btn = box.querySelector(".directions-toggle");
      if (btn) btn.textContent = collapsed ? "展开说明 ▾" : "收起说明 ▴";
    }
  }

  function getAllPapersMeta() {
    return [
      ...BUILTIN_PAPERS,
      ...customPapers.map(cp => ({ id: cp.id, label: `📂 ${cp.label}` }))
    ];
  }

  function refreshPaperSelect() {
    const sel = document.getElementById("paperSelect");
    if (!sel) return;
    sel.innerHTML = getAllPapersMeta()
      .map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.label)}</option>`)
      .join("");
    sel.value = currentPaperId;
  }

  // --- Loaders ---
  function loadCustomPapers() {
    try {
      const raw = localStorage.getItem(CUSTOM_PAPERS_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          customPapers = arr;
          arr.forEach(cp => { if (cp && cp.id && cp.data) global.__CET6_EXAMS__[cp.id] = normalizePaperDirections(cp.data); });
        }
      }
    } catch (e) {}
  }

  function saveCustomPapers() {
    try { localStorage.setItem(CUSTOM_PAPERS_KEY, JSON.stringify(customPapers)); } catch (e) {}
  }

  const PAPER_CACHE_PREFIX = "cet6_paper_cache_v2_";
  const WAVE_CACHE_PREFIX = "cet6_wave_cache_v1_";

  function loadPaperScript(paperId) {
    return new Promise((resolve, reject) => {
      if (global.__CET6_EXAMS__[paperId]) return resolve(normalizePaperDirections(global.__CET6_EXAMS__[paperId]));
      // Instant 0ms load from localStorage cache on repeat visits
      try {
        const cached = localStorage.getItem(PAPER_CACHE_PREFIX + paperId);
        if (cached) {
          const parsed = normalizePaperDirections(JSON.parse(cached));
          if (parsed && parsed.id === paperId) {
            global.__CET6_EXAMS__[paperId] = parsed;
            return resolve(parsed);
          }
        }
      } catch (e) {}
      const s = document.createElement("script");
      s.src = `exams/${paperId}.js`;
      s.onload = () => {
        if (global.__CET6_EXAMS__[paperId]) {
          const normalized = normalizePaperDirections(global.__CET6_EXAMS__[paperId]);
          try { localStorage.setItem(PAPER_CACHE_PREFIX + paperId, JSON.stringify(normalized)); } catch (e) {}
          resolve(normalized);
        } else reject(new Error("题库加载失败"));
      };
      s.onerror = () => reject(new Error(`无法加载 exams/${paperId}.js`));
      document.head.appendChild(s);
    });
  }

  function loadCet6BookScript() {
    return new Promise((resolve, reject) => {
      if (global.VOCAB_BOOKS && global.VOCAB_BOOKS.cet6) return resolve(global.VOCAB_BOOKS.cet6);
      global.VOCAB_BOOKS = global.VOCAB_BOOKS || {};
      const s = document.createElement("script");
      s.src = "books/cet6.js";
      s.onload = () => {
        if (global.VOCAB_BOOKS && global.VOCAB_BOOKS.cet6) resolve(global.VOCAB_BOOKS.cet6);
        else reject(new Error("词书加载失败"));
      };
      s.onerror = () => reject(new Error("无法加载 books/cet6.js"));
      document.head.appendChild(s);
    });
  }

  async function ensureCet6Index() {
    if (cet6WordIndex) return cet6WordIndex;
    try {
      const cards = await loadCet6BookScript();
      const map = new Map();
      cards.forEach(c => {
        const lw = (c.w || c.word || "").toLowerCase();
        if (!lw) return;
        if (!map.has(lw)) map.set(lw, []);
        map.get(lw).push(c.id);
      });
      cet6WordIndex = map;
      rebuildTrainerHardWordSet(cards);
      return map;
    } catch (e) {
      return null;
    }
  }

  function readLocalTrainerState() {
    try {
      const raw = localStorage.getItem(VOCAB_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return { known: {}, learned: {}, hard: {}, learnPool: [], reviewLater: [] };
  }

  function rebuildTrainerHardWordSet(cards) {
    const vState = readLocalTrainerState();
    const hardSet = new Set();
    const hardIds = new Set([
      ...Object.keys(vState.hard || {}).map(Number),
      ...(vState.reviewLater || []).map(Number),
      ...(vState.learnPool || []).map(Number)
    ]);
    (cards || (global.VOCAB_BOOKS && global.VOCAB_BOOKS.cet6) || []).forEach(c => {
      const word = (c.w || c.word || "").toLowerCase();
      if (hardIds.has(c.id) && word.length >= 3) hardSet.add(word);
    });
    trainerHardWordsSet = hardSet;
  }

  function candidateStems(word) {
    const w = String(word || "").toLowerCase().trim();
    const cands = [w];
    if (w.endsWith("ies") && w.length > 4) cands.push(w.slice(0, -3) + "y");
    if (w.endsWith("ied") && w.length > 4) cands.push(w.slice(0, -3) + "y");
    if (w.endsWith("es") && w.length > 3) cands.push(w.slice(0, -2));
    if (w.endsWith("s") && w.length > 3) cands.push(w.slice(0, -1));
    if (w.endsWith("ing") && w.length > 5) cands.push(w.slice(0, -3), w.slice(0, -3) + "e", w.slice(0, -4));
    if (w.endsWith("ed") && w.length > 4) cands.push(w.slice(0, -2), w.slice(0, -1), w.slice(0, -3));
    if (w.endsWith("ly") && w.length > 4) cands.push(w.slice(0, -2));
    return cands;
  }

  function getVocabAuditMap() {
    const audit = {};
    if (!cet6WordIndex) return audit;
    const vState = readLocalTrainerState();
    const known = vState.known || {};
    const learned = vState.learned || {};
    const hard = vState.hard || {};
    const rl = new Set((vState.reviewLater || []).map(Number));
    (session.vocab || []).forEach(v => {
      const lw = v.word.toLowerCase();
      let ids = null;
      for (const st of candidateStems(lw)) {
        if (cet6WordIndex.has(st)) { ids = cet6WordIndex.get(st); break; }
      }
      if (!ids) { audit[lw] = "unknown"; return; }
      const anyHard = ids.some(id => hard[id] || rl.has(id));
      const anyKnown = ids.some(id => known[id]);
      const anyLearned = ids.some(id => learned[id]);
      if (anyKnown && !anyHard) audit[lw] = "known";
      else if (anyHard) audit[lw] = "hard";
      else if (anyLearned) audit[lw] = "learned";
      else audit[lw] = "new";
    });
    return audit;
  }

  // --- Custom JSON Paper Import / Export ---
  function onImportPaperJson(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const obj = normalizePaperDirections(JSON.parse(String(reader.result || "")));
        if (!obj || !obj.id || !obj.reading || !obj.listening || !obj.answers) {
          throw new Error("JSON 缺少必要字段（id / listening / reading / answers）");
        }
        const id = String(obj.id).replace(/[^a-zA-Z0-9_-]/g, "_");
        obj.id = id;
        const label = obj.title || id;
        global.__CET6_EXAMS__[id] = obj;
        const existIdx = customPapers.findIndex(x => x.id === id);
        if (existIdx >= 0) customPapers[existIdx] = { id, label, data: obj };
        else customPapers.unshift({ id, label, data: obj });
        saveCustomPapers();
        refreshPaperSelect();
        closeModal("paperToolsModal");
        await onSwitchPaper(id);
        showToast(`✅ 已导入自定义试卷：${label}`);
      } catch (e) {
        showToast(`导入失败：${e.message}`);
      }
      input.value = "";
    };
    reader.readAsText(file);
  }

  function downloadCurrentPaperJson() {
    if (!currentPaper) return;
    const blob = new Blob([JSON.stringify(currentPaper, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentPaper.id}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`📄 已导出标准试卷 JSON：${currentPaper.id}.json`);
  }

  // --- Persistence ---
  function saveDraft() {
    try { localStorage.setItem(draftKey(currentPaperId), JSON.stringify(session)); } catch (e) {}
  }

  function loadDraftOrNew(paperId) {
    try {
      const raw = localStorage.getItem(draftKey(paperId));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.paperId === paperId) {
          const merged = Object.assign(makeFreshSession(paperId), parsed);
          if (!Array.isArray(merged.highlights)) merged.highlights = [];
          if (!merged.aiReports || typeof merged.aiReports !== "object") merged.aiReports = {};
          return merged;
        }
      }
    } catch (e) {}
    return makeFreshSession(paperId);
  }

  function loadAttempts() {
    try {
      const raw = localStorage.getItem(ATTEMPTS_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) attempts = arr;
      }
    } catch (e) {}
    const hc = document.getElementById("histCnt");
    if (hc) hc.textContent = attempts.length;
  }

  function saveAttempts() {
    try { localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts)); } catch (e) {}
    const hc = document.getElementById("histCnt");
    if (hc) hc.textContent = attempts.length;
  }

  // --- Paragraph Re-read Telemetry ---
  function flushVisibleParagraphs() {
    const now = Date.now();
    visibleParas.forEach((enteredTs, key) => {
      const delta = Math.min(180000, now - enteredTs);
      if (session.paraTelemetry[key] && delta > 300) {
        session.paraTelemetry[key].dwellMs += delta;
      }
    });
    visibleParas.clear();
  }

  function detachParaObserver() {
    flushVisibleParagraphs();
    if (paraObserver) {
      paraObserver.disconnect();
      paraObserver = null;
    }
  }

  function attachParaObserver() {
    detachParaObserver();
    if (session.submitted || typeof IntersectionObserver === "undefined") return;
    const nodes = document.querySelectorAll("[data-para-key]");
    if (!nodes.length) return;
    paraObserver = new IntersectionObserver((entries) => {
      const now = Date.now();
      entries.forEach(entry => {
        const el = entry.target;
        const key = el.getAttribute("data-para-key");
        const label = el.getAttribute("data-para-label") || key;
        const sec = el.getAttribute("data-para-sec") || currentTab;
        if (!session.paraTelemetry[key]) {
          session.paraTelemetry[key] = { label, section: sec, visits: 0, dwellMs: 0 };
        }
        if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
          if (!visibleParas.has(key)) {
            visibleParas.set(key, now);
            session.paraTelemetry[key].visits += 1;
          }
        } else {
          if (visibleParas.has(key)) {
            const delta = Math.min(180000, now - visibleParas.get(key));
            if (delta > 300) session.paraTelemetry[key].dwellMs += delta;
            visibleParas.delete(key);
          }
        }
      });
    }, { threshold: [0.1, 0.45, 0.8] });
    nodes.forEach(n => paraObserver.observe(n));
  }

  // --- Timer ---
  function startExamTimer() {
    if (session.submitted) return;
    timerRunning = true;
    updateTimerUI();
    if (!tickInterval) {
      tickInterval = setInterval(() => {
        if (!timerRunning || session.submitted) return;
        session.elapsedSec += 1;
        if (SECTIONS.some(s => s.id === currentTab)) {
          session.sectionSec[currentTab] = (session.sectionSec[currentTab] || 0) + 1;
        }
        if (session.elapsedSec % 5 === 0) saveDraft();
        updateTimerUI();
      }, 1000);
    }
  }

  function toggleExamTimer() {
    if (session.submitted) return;
    if (timerRunning) {
      timerRunning = false;
      saveDraft();
      updateTimerUI();
    } else {
      startExamTimer();
    }
  }

  function updateTimerUI() {
    const pill = document.getElementById("timerPill");
    if (!pill) return;
    document.getElementById("timerIcon").textContent = session.submitted ? "🏁" : (timerRunning ? "⏸" : "▶");
    document.getElementById("timerDisplay").textContent = fmtSec(session.elapsedSec);
    pill.classList.remove("warn", "over");
    if (session.elapsedSec >= 125 * 60) pill.classList.add("over");
    else if (session.elapsedSec >= 110 * 60) pill.classList.add("warn");
  }

  // --- Zero Scroll-Jump Surgical DOM Sync Helpers ---
  function updateToolbarProgressText() {
    const progEl = document.getElementById("sectionProgressText");
    if (!progEl) return;
    const countDone = (from, to) => {
      let c = 0;
      for (let n = from; n <= to; n++) if (session.answers[String(n)]) c++;
      return c;
    };
    if (currentTab === "listening") progEl.innerHTML = `听力进度：<b>${countDone(1, 25)}/25</b>`;
    else if (currentTab === "readingA") progEl.innerHTML = `选词进度：<b>${countDone(26, 35)}/10</b> ｜ 当前空：<b>${activeBlankNum}</b>`;
    else if (currentTab === "readingB") progEl.innerHTML = `匹配进度：<b>${countDone(36, 45)}/10</b>`;
    else if (currentTab === "readingC") progEl.innerHTML = `仔细阅读进度：<b>${countDone(46, 55)}/10</b>（每题 14.2 分）`;
  }

  function syncQuickMapDot(qNum) {
    const dot = document.querySelector(`.qm-dot[data-qm="${qNum}"]`);
    if (!dot) return;
    const k = String(qNum);
    dot.className = "qm-dot";
    if (session.submitted && currentPaper) {
      const ok = session.answers[k] === currentPaper.answers[k];
      const conf = session.confidence[k] || "sure";
      dot.classList.add(ok ? (conf === "sure" ? "rev-ok" : "rev-lucky") : "rev-bad");
    } else {
      if (session.answers[k]) dot.classList.add("done");
      if (session.confidence[k] === "unsure") dot.classList.add("unsure");
      if (session.confidence[k] === "guess") dot.classList.add("guess");
    }
  }

  function syncQuestionDOM(qNum) {
    const k = String(qNum);
    const chosen = session.answers[k] || "";
    const elim = session.eliminated[k] || [];
    const conf = session.confidence[k] || "sure";

    // Update focused class on q-cards without touching scroll
    document.querySelectorAll(".q-card.focused").forEach(el => {
      if (el.id !== `qcard_${qNum}`) el.classList.remove("focused");
    });
    const card = document.getElementById(`qcard_${qNum}`);
    if (card && !session.submitted) card.classList.add("focused");

    // Update A-D option rows
    document.querySelectorAll(`.opt-row[data-q="${qNum}"]`).forEach(row => {
      const L = row.getAttribute("data-opt");
      row.classList.toggle("selected", !session.submitted && L === chosen);
      row.classList.toggle("eliminated", !session.submitted && L !== chosen && elim.includes(L));
    });

    // Update Matching pills
    document.querySelectorAll(`.match-pill[data-q="${qNum}"]`).forEach(btn => {
      const L = btn.getAttribute("data-opt");
      btn.classList.toggle("selected", !session.submitted && L === chosen);
      btn.classList.toggle("eliminated", !session.submitted && L !== chosen && elim.includes(L));
    });

    // Update Confidence buttons
    document.querySelectorAll(`.conf-btn[data-q="${qNum}"]`).forEach(btn => {
      const lvl = btn.getAttribute("data-conf");
      btn.classList.toggle("active-unsure", lvl === "unsure" && conf === "unsure");
      btn.classList.toggle("active-guess", lvl === "guess" && conf === "guess");
    });

    syncQuickMapDot(qNum);
    updateToolbarProgressText();
  }

  function syncClozeDOM() {
    if (!currentPaper || !currentPaper.reading || !currentPaper.reading.sectionA) return;
    const secA = currentPaper.reading.sectionA;
    const usedLetters = new Set();
    for (let n = 26; n <= 35; n++) {
      if (session.answers[String(n)]) usedLetters.add(session.answers[String(n)]);
    }

    // Update blank slots in passage
    for (let n = 26; n <= 35; n++) {
      const k = String(n);
      const chosen = session.answers[k];
      const word = chosen ? secA.wordBank[chosen] : "";
      const slot = document.getElementById(`blank_slot_${n}`);
      if (slot) {
        slot.className = "blank-slot";
        if (session.submitted) slot.classList.add(chosen === currentPaper.answers[k] ? "rev-right" : "rev-wrong");
        else if (activeBlankNum === n) slot.classList.add("active-blank");
        else if (chosen) slot.classList.add("filled");
        slot.textContent = chosen ? `${n} · ${chosen} ${word}` : `${n} · ____`;
      }
      const sideVal = document.getElementById(`cloze_side_val_${n}`);
      if (sideVal) {
        sideVal.textContent = chosen ? `${chosen} · ${word}` : "—";
        sideVal.style.color = chosen ? "var(--text)" : "var(--muted)";
      }
      const sideCard = document.getElementById(`qcard_${n}`);
      if (sideCard && !session.submitted) {
        sideCard.classList.toggle("focused", activeBlankNum === n);
      }
      syncQuestionDOM(n);
    }

    // Update dock header
    const dockTitle = document.getElementById("clozeDockActiveNum");
    if (dockTitle) dockTitle.textContent = String(activeBlankNum);
    const clearBtn = document.getElementById("clozeClearBtn");
    if (clearBtn) clearBtn.style.display = session.answers[String(activeBlankNum)] ? "inline-flex" : "none";

    // Update word bank chips
    const activeAns = session.answers[String(activeBlankNum)] || "";
    const activeElim = session.eliminated[String(activeBlankNum)] || [];
    document.querySelectorAll(".wb-chip[data-wb]").forEach(chip => {
      const L = chip.getAttribute("data-wb");
      const isCurrentChoice = activeAns === L;
      const isUsedElsewhere = usedLetters.has(L) && !isCurrentChoice;
      chip.classList.toggle("active-choice", isCurrentChoice);
      chip.classList.toggle("used", isUsedElsewhere);
      chip.classList.toggle("eliminated", !isCurrentChoice && activeElim.includes(L));
      const tag = chip.querySelector(".wb-used-tag");
      if (tag) tag.textContent = isCurrentChoice ? "已选(再点置空)" : (isUsedElsewhere ? "已用" : "");
    });

    updateToolbarProgressText();
  }

  // --- Question Focus & Objective Actions (With Clearable Selection & Zero Scroll Jump) ---
  function touchQuestion(qNum) {
    const now = Date.now();
    if (focusedQNum && lastQFocusTs && !session.submitted) {
      const delta = Math.min(180000, now - lastQFocusTs);
      session.dwellMs[focusedQNum] = (session.dwellMs[focusedQNum] || 0) + delta;
    }
    focusedQNum = qNum;
    lastQFocusTs = now;
    if (!timerRunning && !session.submitted) startExamTimer();
  }

  function selectOption(qNum, letter) {
    if (session.submitted) return;
    // Do not select option if user just dragged to highlight text inside the option
    const sel = global.getSelection && global.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length >= 2) return;

    touchQuestion(qNum);
    const key = String(qNum);
    const aSec = (qNum <= 25 && audioEl && !isNaN(audioEl.currentTime)) ? Number(audioEl.currentTime.toFixed(1)) : null;
    if (!Array.isArray(session.history[key])) session.history[key] = [];

    if (session.answers[key] === letter) {
      // Toggle off -> clear selection!
      delete session.answers[key];
      session.history[key].push({ ans: "", cleared: letter, ts: Date.now(), audioSec: aSec });
    } else {
      session.answers[key] = letter;
      session.history[key].push({ ans: letter, ts: Date.now(), audioSec: aSec });
      if (Array.isArray(session.eliminated[key])) {
        session.eliminated[key] = session.eliminated[key].filter(x => x !== letter);
      }
    }

    saveDraft();
    renderSectionNav();
    if (currentTab === "readingA") syncClozeDOM();
    else syncQuestionDOM(qNum);
  }

  function toggleEliminate(qNum, letter, evt) {
    if (evt) { evt.preventDefault(); evt.stopPropagation(); }
    if (session.submitted) return;
    touchQuestion(qNum);
    const key = String(qNum);
    const arr = Array.isArray(session.eliminated[key]) ? session.eliminated[key] : [];
    session.eliminated[key] = arr.includes(letter) ? arr.filter(x => x !== letter) : [...arr, letter];
    saveDraft();
    if (currentTab === "readingA") syncClozeDOM();
    else syncQuestionDOM(qNum);
  }

  function toggleConfidence(qNum, level, evt) {
    if (evt) evt.stopPropagation();
    const key = String(qNum);
    session.confidence[key] = (session.confidence[key] === level) ? "sure" : level;
    saveDraft();
    if (session.submitted) {
      persistCurrentIntoAttempts();
      renderMainPreserveScroll();
    } else {
      syncQuestionDOM(qNum);
    }
  }

  function toggleErrorCause(qNum, cause) {
    const key = String(qNum);
    const arr = Array.isArray(session.causes[key]) ? session.causes[key] : [];
    session.causes[key] = arr.includes(cause) ? arr.filter(x => x !== cause) : [...arr, cause];
    saveDraft();
    persistCurrentIntoAttempts();
    renderMainPreserveScroll();
  }

  function selectBlank(num) {
    activeBlankNum = num;
    touchQuestion(num);
    syncClozeDOM();
  }

  function clearActiveBlank() {
    if (session.submitted) return;
    const key = String(activeBlankNum);
    const prev = session.answers[key];
    if (!prev) return;
    delete session.answers[key];
    if (!Array.isArray(session.history[key])) session.history[key] = [];
    session.history[key].push({ ans: "", cleared: prev, ts: Date.now(), audioSec: null });
    saveDraft();
    renderSectionNav();
    syncClozeDOM();
  }

  function fillBlank(wordLetter) {
    if (session.submitted) return;
    const key = String(activeBlankNum);
    const wasSame = session.answers[key] === wordLetter;
    selectOption(activeBlankNum, wordLetter);
    if (!wasSame) {
      for (let n = activeBlankNum + 1; n <= 35; n++) {
        if (!session.answers[String(n)]) {
          activeBlankNum = n;
          syncClozeDOM();
          return;
        }
      }
    }
  }

  function setReviewFilter(f) {
    reviewFilter = f;
    renderMainPreserveScroll();
  }

  // --- Writing & Translation Telemetry ---
  function onEditorInput(kind, el) {
    if (!timerRunning && !session.submitted) startExamTimer();
    const now = Date.now();
    const text = el.value;
    if (kind === "writing") {
      if (lastWritingKeyTs && now - lastWritingKeyTs > 5000 && text.trim().length > 10) {
        session.writingPauses.push({ sec: Math.round((now - lastWritingKeyTs) / 1000), snippet: text.trim().slice(-42) });
        if (session.writingPauses.length > 30) session.writingPauses.shift();
      }
      lastWritingKeyTs = now;
      session.writingText = text;
      const wc = document.getElementById("writingWc");
      if (wc) {
        const cnt = countEnglishWords(text);
        wc.textContent = cnt;
        wc.style.color = (cnt >= 150 && cnt <= 220) ? "var(--green-text)" : "var(--amber-text)";
      }
    } else {
      if (lastTransKeyTs && now - lastTransKeyTs > 5000 && text.trim().length > 10) {
        session.translationPauses.push({ sec: Math.round((now - lastTransKeyTs) / 1000), snippet: text.trim().slice(-42) });
        if (session.translationPauses.length > 30) session.translationPauses.shift();
      }
      lastTransKeyTs = now;
      session.translationText = text;
      const tc = document.getElementById("transWc");
      if (tc) tc.textContent = countEnglishWords(text);
    }
    saveDraft();
  }

  function onEditorKeydown(kind, e) {
    if (e.key === "Backspace" || e.key === "Delete") {
      if (kind === "writing") session.writingBackspaces += 1;
      else session.translationBackspaces += 1;
    }
  }

  // --- Soft Exam Highlighting + Question Linking + Review Vocab Rendering ---
  function decoratePlainChunkForReview(rawChunk) {
    const safe = escapeHtml(rawChunk);
    if (!session.submitted) return safe; // Exam mode: ZERO vocab highlights or click-word wrappers!
    const markedSet = new Set((session.vocab || []).map(v => v.word.toLowerCase()));
    return safe.replace(/\b([A-Za-z][A-Za-z'-]{1,28})\b/g, (word) => {
      const lw = word.toLowerCase();
      if (markedSet.has(lw)) {
        return `<mark class="vocab-hl" data-w="${lw}" title="已标真题生词（点击朗读）">${word}</mark>`;
      }
      if (showTrainerHardOverlay && trainerHardWordsSet.size > 0) {
        for (const st of candidateStems(lw)) {
          if (trainerHardWordsSet.has(st)) {
            return `<span class="trainer-hard-hl" data-w="${lw}" title="刷词器不熟/待复习词">${word}</span>`;
          }
        }
      }
      if (quickWordClickMode) {
        return `<span class="click-word" data-w="${lw}">${word}</span>`;
      }
      return word;
    });
  }

  function renderHighlightScopeInner(hlKey, rawText) {
    const text = String(rawText || "");
    const list = (session.highlights || [])
      .filter(h => h.hlKey === hlKey && h.end > h.start && h.start >= 0 && h.end <= text.length)
      .sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));

    if (!list.length) return decoratePlainChunkForReview(text);

    // Build non-overlapping segments
    let html = "";
    let cursor = 0;
    for (const h of list) {
      const s = Math.max(cursor, h.start);
      const e = Math.min(text.length, h.end);
      if (e <= s) continue;
      if (s > cursor) html += decoratePlainChunkForReview(text.slice(cursor, s));
      const color = ["yellow", "green", "blue", "purple"].includes(h.color) ? h.color : "yellow";
      const qBadge = h.qNum ? `<span class="hl-qtag" data-ignore-offset="1">Q${h.qNum}</span>` : "";
      html += `<mark class="exam-hl hl-${color}" data-hl-id="${escapeHtml(h.id)}" title="${h.qNum ? `关联 Q${h.qNum}（点击编辑或取消）` : "点击编辑颜色、关联题号或取消高亮"}">${decoratePlainChunkForReview(text.slice(s, e))}${qBadge}</mark>`;
      cursor = e;
    }
    if (cursor < text.length) html += decoratePlainChunkForReview(text.slice(cursor));
    return html;
  }

  function wrapHighlightScope(hlKey, rawText, qRangeStr, sourceTag) {
    hlRawTextMap.set(hlKey, String(rawText || ""));
    const inner = renderHighlightScopeInner(hlKey, rawText);
    return `<span class="hl-scope" data-hl-key="${escapeHtml(hlKey)}" data-qrange="${escapeHtml(qRangeStr || "")}" data-source="${escapeHtml(sourceTag || "")}">${inner}</span>`;
  }

  function refreshSingleHlScope(hlKey) {
    const el = document.querySelector(`.hl-scope[data-hl-key="${hlKey}"]`);
    if (!el || !hlRawTextMap.has(hlKey)) return;
    el.innerHTML = renderHighlightScopeInner(hlKey, hlRawTextMap.get(hlKey));
    const cntEl = document.getElementById("hlCountBadge");
    if (cntEl) cntEl.textContent = String((session.highlights || []).length);
  }

  function parseQRangeList(qRangeStr) {
    const out = [];
    if (!qRangeStr) return out;
    qRangeStr.split(",").forEach(part => {
      const m = part.trim().match(/^(\d+)-(\d+)$/);
      if (m) {
        const a = Number(m[1]), b = Number(m[2]);
        for (let n = a; n <= b; n++) out.push(n);
      } else if (/^\d+$/.test(part.trim())) {
        out.push(Number(part.trim()));
      }
    });
    return out;
  }

  // Compute exact character offset inside a `.hl-scope`, ignoring `.hl-qtag` badge text
  function getCleanOffsetInScope(scopeEl, targetNode, targetOffset) {
    let offset = 0;
    const walker = document.createTreeWalker(scopeEl, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement && node.parentElement.closest("[data-ignore-offset]")) continue;
      if (node === targetNode) return offset + targetOffset;
      offset += node.nodeValue.length;
    }
    // If targetNode is an element node inside scopeEl
    if (targetNode && targetNode.nodeType === 1) {
      const range = document.createRange();
      range.setStart(scopeEl, 0);
      try { range.setEnd(targetNode, targetOffset); } catch (e) { return offset; }
      const frag = range.cloneContents();
      frag.querySelectorAll("[data-ignore-offset]").forEach(n => n.remove());
      return frag.textContent.length;
    }
    return offset;
  }

  function hideSelPopover() {
    const pop = document.getElementById("selPopover");
    if (pop) pop.style.display = "none";
    pendingSelection = null;
  }

  function positionPopover(pop, rect) {
    pop.style.display = "flex";
    const popW = Math.min(340, pop.offsetWidth || 300);
    const popH = pop.offsetHeight || 86;
    const left = Math.max(12, Math.min(global.innerWidth - popW - 12, rect.left + rect.width / 2 - popW / 2));
    const top = rect.top - popH - 10 > 10 ? rect.top - popH - 10 : Math.min(global.innerHeight - popH - 12, rect.bottom + 8);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function renderSelPopover() {
    const pop = document.getElementById("selPopover");
    if (!pop || !pendingSelection) return;
    const p = pendingSelection;
    const isEdit = p.mode === "edit";
    const curHl = isEdit ? (session.highlights || []).find(h => h.id === p.editId) : null;
    const qChoices = p.qChoices || [];

    const swatches = `
      <div class="sel-pop-row">
        <span class="sel-pop-label">${isEdit ? "改色" : "高亮"}:</span>
        <button class="hl-swatch sw-yellow" title="柔和暖黄" onclick="applyHighlightAction('yellow', null)"></button>
        <button class="hl-swatch sw-green"  title="柔和薄荷绿" onclick="applyHighlightAction('green', null)"></button>
        <button class="hl-swatch sw-blue"   title="柔和天青蓝" onclick="applyHighlightAction('blue', null)"></button>
        <button class="hl-swatch sw-purple" title="柔和淡紫" onclick="applyHighlightAction('purple', null)"></button>
        ${isEdit ? `<button class="pop-act-btn danger" onclick="removeHighlightById('${escapeHtml(p.editId)}')">✕ 取消高亮</button>` : ""}
      </div>
    `;

    const qRow = qChoices.length ? `
      <div class="sel-pop-row">
        <span class="sel-pop-label">📌 关联题目:</span>
        ${isEdit && curHl && curHl.qNum ? `<button class="pop-q-btn" onclick="applyHighlightAction(null, 0)">取消关联</button>` : ""}
        ${qChoices.map(n => `
          <button class="pop-q-btn ${curHl && curHl.qNum === n ? "active" : ""}" onclick="applyHighlightAction(null, ${n})">Q${n}</button>
        `).join("")}
      </div>
    ` : "";

    // Vocab & pronunciation ONLY available in Review mode (after submission)!
    const reviewRow = (session.submitted && !isEdit && p.cleanWord && p.cleanWord.length >= 2) ? `
      <div class="sel-pop-row" style="padding-top:4px;border-top:1px dashed var(--border);">
        <button class="pop-act-btn" onclick="markSelectedWord()">🔖 标为生词</button>
        <button class="pop-act-btn" onclick="speakSelectedWord()">🔊 发音</button>
      </div>
    ` : "";

    pop.innerHTML = swatches + qRow + reviewRow;
  }

  function handleTextSelection(evt) {
    if (evt && evt.target && evt.target.closest("#selPopover")) return;
    const sel = global.getSelection && global.getSelection();
    if (!sel || sel.isCollapsed) return;
    const rawTxt = sel.toString();
    const txt = rawTxt.trim();
    if (!txt || txt.length < 2 || txt.length > 420) return;

    const range = sel.getRangeAt(0);
    const startEl = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    const endEl = range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentElement;
    if (!startEl || !endEl || startEl.closest("textarea, input, .modal-box, .topbar, #selPopover")) return;

    const scopeStart = startEl.closest(".hl-scope");
    const scopeEnd = endEl.closest(".hl-scope");
    if (!scopeStart || scopeStart !== scopeEnd) {
      // Fallback for review-mode vocab outside a single scope
      if (!session.submitted) { hideSelPopover(); return; }
      return;
    }

    const hlKey = scopeStart.getAttribute("data-hl-key");
    const rawScopeText = hlRawTextMap.get(hlKey) || "";
    const startOff = getCleanOffsetInScope(scopeStart, range.startContainer, range.startOffset);
    const endOff = getCleanOffsetInScope(scopeStart, range.endContainer, range.endOffset);
    if (endOff <= startOff || endOff > rawScopeText.length) return;

    const rect = range.getBoundingClientRect();
    if (!rect.width && !rect.height) return;

    const cleanWord = txt.length <= 45 ? txt.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, "") : "";
    const qChoices = parseQRangeList(scopeStart.getAttribute("data-qrange") || "");

    pendingSelection = {
      mode: "new",
      hlKey,
      start: startOff,
      end: endOff,
      text: rawScopeText.slice(startOff, endOff),
      cleanWord,
      context: rawScopeText.slice(Math.max(0, startOff - 30), Math.min(rawScopeText.length, endOff + 40)),
      source: scopeStart.getAttribute("data-source") || currentTab,
      qChoices
    };
    const pop = document.getElementById("selPopover");
    renderSelPopover();
    positionPopover(pop, rect);
  }

  function applyHighlightAction(color, qNum) {
    if (!pendingSelection) return;
    if (!Array.isArray(session.highlights)) session.highlights = [];

    if (pendingSelection.mode === "edit") {
      const h = session.highlights.find(x => x.id === pendingSelection.editId);
      if (h) {
        if (color) h.color = color;
        if (qNum !== null && qNum !== undefined) h.qNum = qNum === 0 ? null : Number(qNum);
        saveDraft();
        if (session.submitted) persistCurrentIntoAttempts();
        refreshSingleHlScope(h.hlKey);
        showToast(qNum ? `📌 已关联至 Q${qNum}` : (qNum === 0 ? "已取消题目关联" : "🖍️ 已更新高亮颜色"));
      }
      hideSelPopover();
      return;
    }

    const p = pendingSelection;
    // Remove overlapping highlights in the same scope so ranges stay clean
    session.highlights = session.highlights.filter(h =>
      h.hlKey !== p.hlKey || h.end <= p.start || h.start >= p.end
    );
    const chosenColor = color || (qNum ? "blue" : "yellow");
    session.highlights.push({
      id: `hl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      hlKey: p.hlKey,
      start: p.start,
      end: p.end,
      text: p.text,
      color: chosenColor,
      qNum: qNum ? Number(qNum) : null
    });
    saveDraft();
    if (session.submitted) persistCurrentIntoAttempts();
    refreshSingleHlScope(p.hlKey);
    if (global.getSelection) global.getSelection().removeAllRanges();
    hideSelPopover();
    showToast(qNum ? `📌 已高亮并关联至 Q${qNum}` : "🖍️ 已高亮关键词句");
  }

  function removeHighlightById(id) {
    const idx = (session.highlights || []).findIndex(h => h.id === id);
    if (idx < 0) return hideSelPopover();
    const hlKey = session.highlights[idx].hlKey;
    session.highlights.splice(idx, 1);
    saveDraft();
    if (session.submitted) persistCurrentIntoAttempts();
    refreshSingleHlScope(hlKey);
    hideSelPopover();
    showToast("已取消该处高亮");
  }

  function clearSectionHighlights() {
    if (!session.highlights || !session.highlights.length) return showToast("当前没有高亮标注");
    const scopes = Array.from(document.querySelectorAll(".hl-scope")).map(el => el.getAttribute("data-hl-key"));
    const scopeSet = new Set(scopes);
    const before = session.highlights.length;
    session.highlights = session.highlights.filter(h => !scopeSet.has(h.hlKey));
    const removed = before - session.highlights.length;
    if (!removed) return showToast("本板块暂无高亮标注");
    saveDraft();
    scopes.forEach(k => refreshSingleHlScope(k));
    showToast(`🧹 已清除本板块 ${removed} 处高亮`);
  }

  function handleDocumentClick(e) {
    // Keep popover open when clicking inside it
    if (e.target.closest("#selPopover")) return;

    // Click on existing exam highlight -> open edit/unlink/remove popover
    const examHl = e.target.closest("mark.exam-hl");
    if (examHl) {
      e.stopPropagation();
      const id = examHl.getAttribute("data-hl-id");
      const h = (session.highlights || []).find(x => x.id === id);
      const scope = examHl.closest(".hl-scope");
      if (h && scope) {
        pendingSelection = {
          mode: "edit",
          editId: id,
          hlKey: h.hlKey,
          qChoices: parseQRangeList(scope.getAttribute("data-qrange") || "")
        };
        const pop = document.getElementById("selPopover");
        renderSelPopover();
        positionPopover(pop, examHl.getBoundingClientRect());
        return;
      }
    }

    // Review-mode vocab click
    if (session.submitted) {
      const vhl = e.target.closest("mark.vocab-hl");
      if (vhl) {
        speakWord(vhl.getAttribute("data-w") || vhl.textContent);
        return;
      }
      if (quickWordClickMode) {
        const cw = e.target.closest(".click-word");
        if (cw) {
          e.stopPropagation();
          const w = (cw.getAttribute("data-w") || cw.textContent || "").trim();
          if (w.length >= 2) {
            const scope = cw.closest(".hl-scope");
            const src = scope ? scope.getAttribute("data-source") : currentTab;
            addWordToSessionVocab(w, ((scope && scope.textContent) || "").trim().slice(0, 140), src);
          }
          return;
        }
      }
    }

    // Hide popover if clicking elsewhere with no active selection
    const sel = global.getSelection && global.getSelection();
    if (!sel || sel.isCollapsed) hideSelPopover();
  }

  function addWordToSessionVocab(word, context, source) {
    if (!session.vocab.some(v => v.word.toLowerCase() === word.toLowerCase())) {
      session.vocab.push({ word, context, source, ts: Date.now() });
      saveDraft();
      if (session.submitted) persistCurrentIntoAttempts();
      document.getElementById("vocabCnt").textContent = session.vocab.length;
      showToast(`🔖 已标生词：${word}`);
      renderMainPreserveScroll();
    } else {
      showToast(`「${word}」已在生词本中`);
    }
  }

  function markSelectedWord() {
    if (!pendingSelection || !pendingSelection.cleanWord) return hideSelPopover();
    const p = pendingSelection;
    hideSelPopover();
    addWordToSessionVocab(p.cleanWord, p.context, p.source);
    if (global.getSelection) global.getSelection().removeAllRanges();
  }

  function speakWord(w) {
    if (!w) return;
    try {
      const a = new Audio(`https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(w)}&type=2`);
      a.play().catch(() => {});
    } catch (e) {}
  }

  function speakSelectedWord() {
    if (pendingSelection && pendingSelection.cleanWord) speakWord(pendingSelection.cleanWord);
  }

  function toggleQuickWordClick() {
    if (!session.submitted) return;
    quickWordClickMode = !quickWordClickMode;
    showToast(quickWordClickMode ? "🖊️ 已开启「单击英文词即标生词」" : "已关闭单击标生词");
    renderMainPreserveScroll();
  }

  async function toggleTrainerHardOverlay() {
    if (!session.submitted) return;
    showTrainerHardOverlay = !showTrainerHardOverlay;
    if (showTrainerHardOverlay) {
      await ensureCet6Index();
      showToast(`🔗 已联动高亮刷词器不熟词（${trainerHardWordsSet.size} 词）`);
    } else {
      showToast("已关闭刷词器不熟词联动高亮");
    }
    renderMainPreserveScroll();
  }

  // --- Auto-Loaded Audio & Waveform Binding ---
  function getDefaultAudioUrlForPaper(paper) {
    if (!paper) return "";
    if (paper.audioUrl) return paper.audioUrl;
    if (paper.audioFile) {
      if (/^https?:\/\//i.test(paper.audioFile)) return paper.audioFile;
      return `audio/${paper.audioFile}`;
    }
    return "";
  }

  function onPickAudioFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
    audioObjectUrl = URL.createObjectURL(file);
    audioSrcUrl = audioObjectUrl;
    audioDecodedUrl = audioObjectUrl;
    session._audioName = file.name;
    manualMarkA = null;
    showToast(`🎧 已切换本地音频：${file.name}，正在解码波形…`);
    if (global.ExamWaveform) {
      global.ExamWaveform.decodeFile(file, () => {
        const st = document.getElementById("waveStatusText");
        if (st && global.ExamWaveform.state.sentences.length) {
          st.textContent = `波形与智能断句已就绪（共 ${global.ExamWaveform.state.sentences.length} 句）`;
        }
      });
    }
    renderMainPreserveScroll();
  }

  function getListeningPins() {
    if (!currentPaper) return [];
    const pins = [];
    for (let n = 1; n <= 25; n++) {
      const h = session.history[String(n)];
      const lastAns = h && h.filter(x => x.ans).slice(-1)[0];
      if (lastAns && lastAns.audioSec != null) {
        pins.push({
          num: n,
          audioSec: lastAns.audioSec,
          isRight: session.answers[String(n)] === currentPaper.answers[String(n)],
          submitted: session.submitted
        });
      }
    }
    return pins;
  }

  function bindAudioAndWaveform() {
    audioEl = document.getElementById("listeningAudio");
    const canvas = document.getElementById("waveCanvas");
    if (!audioEl) return;
    lastAudioTime = audioEl.currentTime || 0;
    audioEl.addEventListener("play", () => {
      if (!timerRunning && !session.submitted) startExamTimer();
    });
    audioEl.addEventListener("timeupdate", () => {
      if (!audioEl.seeking) lastAudioTime = audioEl.currentTime;
    });
    audioEl.addEventListener("seeked", () => {
      const nowT = audioEl.currentTime;
      if (lastAudioTime - nowT >= 2.5) {
        session.audioReplays.push({ from: Number(lastAudioTime.toFixed(1)), to: Number(nowT.toFixed(1)), ts: Date.now() });
        saveDraft();
        if (session.submitted) persistCurrentIntoAttempts();
      }
      lastAudioTime = nowT;
    });

    // Auto-decode bundled MP3 waveform in background without blocking tab render
    // Restore cached waveform peaks/sentences in 0ms if previously decoded!
    if (audioSrcUrl && audioDecodedUrl !== audioSrcUrl && global.ExamWaveform) {
      audioDecodedUrl = audioSrcUrl;
      const wCacheKey = WAVE_CACHE_PREFIX + currentPaperId;
      let restored = false;
      if (!audioObjectUrl && global.ExamWaveform.restoreCache) {
        try {
          const raw = localStorage.getItem(wCacheKey);
          if (raw) restored = global.ExamWaveform.restoreCache(JSON.parse(raw));
        } catch (e) {}
      }
      if (restored) {
        const st = document.getElementById("waveStatusText");
        if (st && global.ExamWaveform.state.sentences.length) {
          st.textContent = `🎧 音频与波形已就绪（智能断句 ${global.ExamWaveform.state.sentences.length} 句）`;
        }
      } else if (global.ExamWaveform.decodeUrl) {
        const urlToDecode = audioSrcUrl;
        const pid = currentPaperId;
        setTimeout(() => {
          if (audioDecodedUrl !== urlToDecode || currentPaperId !== pid) return;
          global.ExamWaveform.decodeUrl(urlToDecode, () => {
            if (!audioObjectUrl && global.ExamWaveform.exportCache) {
              const snap = global.ExamWaveform.exportCache();
              if (snap) {
                try { localStorage.setItem(WAVE_CACHE_PREFIX + pid, JSON.stringify(snap)); } catch (e) {}
              }
            }
            const st = document.getElementById("waveStatusText");
            if (st && global.ExamWaveform.state.sentences.length) {
              st.textContent = `🎧 已自动导入音频与波形（智能断句 ${global.ExamWaveform.state.sentences.length} 句）`;
            }
          });
        }, 250);
      }
    }

    if (canvas && global.ExamWaveform) {
      global.ExamWaveform.attach(canvas, audioEl, session, getListeningPins, (txt) => {
        const el = document.getElementById("waveStatusText");
        if (el) el.textContent = txt;
      });
    }
  }

  function jumpAudio(delta) {
    if (audioEl) audioEl.currentTime = Math.max(0, (audioEl.currentTime || 0) + delta);
  }

  function setAudioRate(r) {
    if (audioEl) audioEl.playbackRate = Number(r);
  }

  function waveJumpSentence(delta) {
    if (!audioEl || !global.ExamWaveform) return;
    const res = global.ExamWaveform.jumpSentence(audioEl, delta);
    if (res) showToast(`🎧 跳转至第 ${res.idx + 1} 句 (${fmtSec(res.seg.start)}–${fmtSec(res.seg.end)})`);
  }

  function waveToggleLoop() {
    if (!audioEl || !global.ExamWaveform) return;
    const on = global.ExamWaveform.toggleSentenceLoop(audioEl);
    showToast(on ? "🔁 已开启当前单句循环精听" : "已关闭单句循环");
    const btn = document.getElementById("btnWaveLoop");
    if (btn) btn.className = `pill-btn ${on ? "purple" : "ghost"}`;
  }

  function waveSetPointA() {
    if (!audioEl) return;
    manualMarkA = audioEl.currentTime || 0;
    showToast(`📍 已设起点 A：${fmtSec(manualMarkA)}`);
  }

  function waveSetPointB() {
    if (!audioEl || !global.ExamWaveform) return;
    if (manualMarkA == null) { showToast("请先点「设A点」"); return; }
    const b = audioEl.currentTime || 0;
    if (b <= manualMarkA + 0.5) { showToast("B 点需要晚于 A 点至少 0.5 秒"); return; }
    global.ExamWaveform.setCustomLoop(manualMarkA, b, audioEl);
    showToast(`🔁 已开启 A–B 循环 (${fmtSec(manualMarkA)}–${fmtSec(b)})`);
  }

  function waveClearLoop() {
    manualMarkA = null;
    if (global.ExamWaveform) global.ExamWaveform.clearLoop();
    showToast("已清除循环");
  }

  function jumpToHotspot(startSec, endSec) {
    workspaceMode = "exam";
    currentTab = "listening";
    renderSectionNav();
    renderMain();
    setTimeout(() => {
      if (audioEl && global.ExamWaveform) {
        global.ExamWaveform.setCustomLoop(startSec, endSec, audioEl);
        showToast(`🔥 已定位并循环片段 ${fmtSec(startSec)}–${fmtSec(endSec)}`);
      }
    }, 100);
  }

  // --- Submit & Persist ---
  function submitExam() {
    if (session.submitted) {
      setWorkspaceMode("review");
      return;
    }
    const answered = Object.keys(session.answers).length;
    if (answered < 55) {
      if (!confirm(`当前客观题已作答 ${answered}/55 题，确定立刻交卷批改吗？`)) return;
    }
    if (focusedQNum) touchQuestion(focusedQNum);
    flushVisibleParagraphs();
    timerRunning = false;
    session.submitted = true;
    session.submittedAt = Date.now();
    saveDraft();
    persistCurrentIntoAttempts();
    pushCloudAttempts(true);
    if (session.vocab && session.vocab.length > 0) {
      ensureCet6Index().then(() => { if (workspaceMode === "review") renderMainPreserveScroll(); });
    }
    // Stay on graded exam paper in exam mode; show modal asking whether to jump to Review Mode
    workspaceMode = "exam";
    updateTimerUI();
    renderSectionNav();
    renderMainPreserveScroll();

    const a = global.ExamAnalytics.analyzeSession(session, currentPaper);
    const sumEl = document.getElementById("submitDoneSummary");
    if (sumEl) {
      sumEl.innerHTML =
        `当前卷面已批改完成（红绿标注已直接显示在原题上）：<br>` +
        `• 预估总分：<b style="color:var(--accent);font-size:1.05rem;">${a.total710}</b> / 710（用时 ${fmtSec(session.elapsedSec)}）<br>` +
        `• 客观对题：<b>${a.totalRight}/55</b>（听力 ${a.secStats.listening.right}/25 · 阅读 ${a.secStats.readingA.right + a.secStats.readingB.right + a.secStats.readingC.right}/30）<br>` +
        `• 是否现在切换到<b>复盘模式</b>，查看过程诊断与 AI 精批报告？`;
    }
    const modal = document.getElementById("submitDoneModal");
    if (modal) modal.classList.add("open");
  }

  function persistCurrentIntoAttempts() {
    const a = global.ExamAnalytics.analyzeSession(session, currentPaper);
    const snap = Object.assign({}, session, {
      _summary: {
        total710: a.total710,
        listen710: a.listen710,
        read710: a.read710,
        totalRight: a.totalRight,
        blindCnt: a.matrix.blind.length,
        luckyCnt: a.matrix.lucky.length,
        ruinFlips: a.flips.filter(f => f.outcome === "ruin").length,
        vocabCnt: session.vocab.length
      }
    });
    const idx = attempts.findIndex(x => x.id === session.id);
    if (idx >= 0) attempts[idx] = snap;
    else attempts.unshift(snap);
    attempts = attempts.slice(0, 40);
    saveAttempts();
  }

  // --- Workspace Mode & Navigation (Strict 1-Row Separation: Exam vs Review) ---
  function updateModeSwitchUI() {
    const msExam = document.getElementById("msExam");
    const msRev = document.getElementById("msReview");
    if (msExam) msExam.classList.toggle("active", workspaceMode === "exam");
    if (msRev) {
      msRev.classList.toggle("active", workspaceMode === "review");
      msRev.classList.toggle("review-on", workspaceMode === "review");
    }
    const btnSub = document.getElementById("btnSubmitExam");
    if (btnSub) {
      btnSub.style.display = session.submitted ? "none" : "inline-flex";
      btnSub.textContent = "✅ 交卷批改";
    }
    const btnVocab = document.getElementById("btnVocabTop");
    if (btnVocab) btnVocab.style.display = session.submitted ? "inline-flex" : "none";
    const vc = document.getElementById("vocabCnt");
    if (vc) vc.textContent = session.vocab.length;
  }

  function setWorkspaceMode(mode) {
    if (mode !== "exam" && mode !== "review") return;
    hideSelPopover();
    detachParaObserver();
    workspaceMode = mode;
    if (mode === "review") {
      if (!session.submitted) reportSubTab = "growth";
      else if (reportSubTab === "growth" && !attempts.some(a => a.submitted)) reportSubTab = "overview";
    }
    renderSectionNav();
    renderMain();
    global.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openGrowthTab() {
    workspaceMode = "review";
    reportSubTab = "growth";
    renderSectionNav();
    renderMain();
    global.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderSectionNav() {
    const nav = document.getElementById("sectionNav");
    updateModeSwitchUI();
    if (!nav) return;

    if (workspaceMode === "exam") {
      const countDone = (from, to) => {
        let c = 0;
        for (let n = from; n <= to; n++) if (session.answers[String(n)]) c++;
        return c;
      };
      const badgeFor = (id) => {
        if (id === "writing") return `${countEnglishWords(session.writingText)}词`;
        if (id === "listening") return `${countDone(1, 25)}/25`;
        if (id === "readingA") return `${countDone(26, 35)}/10`;
        if (id === "readingB") return `${countDone(36, 45)}/10`;
        if (id === "readingC") return `${countDone(46, 55)}/10`;
        if (id === "translation") return `${countEnglishWords(session.translationText)}词`;
        return "";
      };
      const tabsHtml = SECTIONS.map(s => `
        <button class="sec-tab ${currentTab === s.id ? "active" : ""}" onclick="switchTab('${s.id}')">
          <span>${s.label}</span>
          <span class="sub-badge">${badgeFor(s.id)} · ${fmtSec(session.sectionSec[s.id] || 0)}</span>
        </button>
      `).join("");
      const gradedHint = session.submitted
        ? `<button class="pill-btn green" onclick="setWorkspaceMode('review')">📊 查看复盘报告 →</button>`
        : "";
      nav.innerHTML = `<div class="section-nav-tabs">${tabsHtml}</div>${gradedHint}`;
      return;
    }

    // Review Mode: clean single-row review navigation (no nested subnav!)
    const reps = session.aiReports || {};
    const growthCnt = attempts.filter(a => a.submitted).length;
    const revTabs = session.submitted ? [
      { id: "overview", label: "📊 总览体检", dot: false },
      { id: "deepDiag", label: "🧠 深度认知诊断", dot: Boolean(reps.deepDiag) },
      { id: "writing", label: "✍️ 写作精批", dot: Boolean(reps.writing) },
      { id: "translation", label: "🌏 翻译精批", dot: Boolean(reps.translation) },
      { id: "readingC", label: "📖 精读报告", dot: Boolean(reps.readingC) },
      { id: "readingB", label: "📑 匹配报告", dot: Boolean(reps.readingB) },
      { id: "readingA", label: "🧩 选词报告", dot: Boolean(reps.readingA) },
      { id: "growth", label: `📈 跨卷成长 (${growthCnt})`, dot: false }
    ] : [
      { id: "growth", label: `📈 跨卷成长 (${growthCnt})`, dot: false }
    ];
    const busy = Boolean(aiLoadingKey);
    const tabsHtml = revTabs.map(t => `
      <button class="sec-tab ${t.id === "growth" ? "growth-tab" : "report-tab"} ${reportSubTab === t.id ? "active" : ""}" onclick="setReportSubTab('${t.id}')">
        <span>${t.label}</span>
        ${t.dot ? `<span class="rv-ready-dot" style="width:6px;height:6px;border-radius:999px;background:var(--green);display:inline-block;"></span>` : ""}
      </button>
    `).join("");
    const rightAction = session.submitted
      ? `<button class="pill-btn green" ${busy ? "disabled" : ""} onclick="generateAllModuleReviews()">${busy ? "⏳ AI 生成中…" : "✨ 一键生成全部精批"}</button>`
      : `<button class="pill-btn" onclick="setWorkspaceMode('exam')">← 返回当前作答卷面</button>`;
    nav.innerHTML = `<div class="section-nav-tabs">${tabsHtml}</div>${rightAction}`;
  }

  function switchTab(tabId) {
    hideSelPopover();
    detachParaObserver();
    workspaceMode = "exam";
    currentTab = tabId;
    renderSectionNav();
    renderMain();
    global.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderConfButtons(qNum) {
    const c = session.confidence[String(qNum)] || "sure";
    return `
      <div class="conf-group">
        <button class="conf-btn ${c === "unsure" ? "active-unsure" : ""}" data-q="${qNum}" data-conf="unsure" onclick="toggleConfidence(${qNum},'unsure',event)" title="标记犹豫（快捷键 U）">🤔 犹豫</button>
        <button class="conf-btn ${c === "guess" ? "active-guess" : ""}" data-q="${qNum}" data-conf="guess" onclick="toggleConfidence(${qNum},'guess',event)" title="标记蒙的（快捷键 G）">🎲 蒙的</button>
      </div>
    `;
  }

  function renderReviewStrip(qNum) {
    if (!session.submitted) return "";
    const k = String(qNum);
    const correct = currentPaper.answers[k];
    const chosen = session.answers[k] || "未答";
    const isRight = chosen === correct;
    const conf = session.confidence[k] || "sure";
    const hist = session.history[k] || [];
    const elim = session.eliminated[k] || [];
    const causes = session.causes[k] || [];
    const dwell = Math.round((session.dwellMs[qNum] || 0) / 1000);
    const linkedHls = (session.highlights || []).filter(h => Number(h.qNum) === qNum);

    let statusChip = "";
    if (isRight && conf === "sure") statusChip = `<span class="tag-chip good">🟢 稳对</span>`;
    else if (isRight && conf !== "sure") statusChip = `<span class="tag-chip warn">🟠 蒙对/犹豫对</span>`;
    else if (!isRight && conf === "sure") statusChip = `<span class="tag-chip bad">🔴 自信做错</span>`;
    else statusChip = `<span class="tag-chip bad">🟡 犹豫/蒙错</span>`;

    let flipChip = "";
    const nonEmptyHist = hist.filter(h => h && h.ans);
    if (nonEmptyHist.length >= 2 && nonEmptyHist[0].ans !== chosen) {
      const chain = hist.map(h => h.ans || "空").join(" → ");
      const ruined = nonEmptyHist[0].ans === correct && chosen !== correct;
      const fixed = nonEmptyHist[0].ans !== correct && chosen === correct;
      flipChip = `<span class="tag-chip ${ruined ? "bad" : fixed ? "good" : "warn"}">🔄 改选: ${chain}${ruined ? "（一改就错！）" : fixed ? "（改对了）" : ""}</span>`;
    }
    const elimChip = elim.length ? `<span class="tag-chip info">✕ 已排除: ${elim.join(",")}</span>` : "";
    const lastAudio = nonEmptyHist.slice(-1)[0];
    const audioMark = (qNum <= 25 && lastAudio && lastAudio.audioSec != null)
      ? `<span class="tag-chip info" style="cursor:pointer;" onclick="jumpToHotspot(${Math.max(0, lastAudio.audioSec - 8)}, ${lastAudio.audioSec + 3})">🎧 音频 ${fmtSec(lastAudio.audioSec)}（点此精听）</span>` : "";

    const evidenceRow = linkedHls.length ? `
      <div class="rev-row">
        <span class="tag-chip info">📌 考试定位句：${escapeHtml(linkedHls.map(h => `“${h.text.slice(0, 68)}${h.text.length > 68 ? "…" : ""}”`).join("；"))}</span>
      </div>
    ` : "";

    const causeHtml = (!isRight || conf !== "sure") ? `
      <div class="rev-row">
        <span style="color:var(--muted);">错因/隐患归因：</span>
        ${ERROR_CAUSES.map(cs => `<button class="cause-btn ${causes.includes(cs) ? "on" : ""}" onclick="toggleErrorCause(${qNum},'${cs}')">${cs}</button>`).join("")}
      </div>
    ` : "";

    return `
      <div class="rev-strip">
        <div class="rev-row">
          ${statusChip}
          <span class="tag-chip">你的答案: <b>${chosen}</b> ｜ 正确答案: <b style="color:var(--green-text);">${correct}</b></span>
          ${flipChip}${elimChip}${audioMark}
          ${dwell > 0 ? `<span class="tag-chip">⏱ ${dwell}s</span>` : ""}
        </div>
        ${evidenceRow}
        ${causeHtml}
      </div>
    `;
  }

  function qCardReviewClass(qNum) {
    if (!session.submitted) return focusedQNum === qNum ? "focused" : "";
    const k = String(qNum);
    const isRight = session.answers[k] === currentPaper.answers[k];
    const conf = session.confidence[k] || "sure";
    if (!isRight) return "rev-wrong";
    return conf === "sure" ? "rev-correct" : "rev-lucky";
  }

  function renderOptionRows(qNum, options, sourceTag) {
    const k = String(qNum);
    const chosen = session.answers[k];
    const correct = currentPaper.answers[k];
    const elim = session.eliminated[k] || [];
    return `<div class="opt-list">` + ["A", "B", "C", "D"].map(L => {
      let cls = "opt-row";
      if (session.submitted) {
        if (L === correct) cls += " ans-right";
        else if (L === chosen && L !== correct) cls += " ans-wrong";
        else if (elim.includes(L)) cls += " eliminated";
      } else {
        if (L === chosen) cls += " selected";
        else if (elim.includes(L)) cls += " eliminated";
      }
      return `
        <div class="${cls}" data-q="${qNum}" data-opt="${L}"
             onclick="selectOption(${qNum},'${L}')"
             oncontextmenu="toggleEliminate(${qNum},'${L}',event)"
             title="${!session.submitted ? "单击选中，再次单击可取消置空 · 右键划掉排除" : ""}">
          <span class="opt-key">${L}</span>
          <span class="opt-text">${wrapHighlightScope(`q${qNum}_opt_${L}`, options[L] || "", String(qNum), sourceTag)}</span>
          ${!session.submitted ? `<button class="opt-elim-btn" title="划掉排除此项（也可右键）" onclick="toggleEliminate(${qNum},'${L}',event)">✕</button>` : ""}
        </div>
      `;
    }).join("") + `</div>`;
  }

  function renderQuickMap(from, to) {
    let dots = "";
    for (let n = from; n <= to; n++) {
      const k = String(n);
      let cls = "qm-dot";
      if (session.submitted) {
        const ok = session.answers[k] === currentPaper.answers[k];
        const conf = session.confidence[k] || "sure";
        cls += ok ? (conf === "sure" ? " rev-ok" : " rev-lucky") : " rev-bad";
      } else {
        if (session.answers[k]) cls += " done";
        if (session.confidence[k] === "unsure") cls += " unsure";
        if (session.confidence[k] === "guess") cls += " guess";
      }
      dots += `<button class="${cls}" data-qm="${n}" onclick="scrollToQ(${n})">${n}</button>`;
    }
    return `<div class="q-map">${dots}</div>`;
  }

  function renderReadingToolbar(progressText) {
    const hlCnt = (session.highlights || []).length;
    if (!session.submitted) {
      // Authentic Exam Mode: Highlighting + Q-linking only, NO vocab buttons!
      return `
        <div class="hint-bar">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span>🖍️ 鼠标划选词句可<strong>护眼高亮</strong>或<strong>关联对应题号</strong> · 再次点击已选选项可<strong>取消置空</strong> · 右键排除干扰项</span>
            <span class="tag-chip info">标注 <b id="hlCountBadge">${hlCnt}</b> 处</span>
            <button class="pill-btn ghost" style="padding:2px 8px;font-size:0.74rem;" onclick="clearSectionHighlights()">🧹 清空本节高亮</button>
          </div>
          <span id="sectionProgressText">${progressText}</span>
        </div>
      `;
    }
    // Review Mode: Unlock vocab extraction & vocab-trainer sync overlay
    return `
      <div class="hint-bar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button class="pill-btn ${quickWordClickMode ? "amber" : "ghost"}" style="padding:3px 9px;" onclick="toggleQuickWordClick()">
            🖊️ ${quickWordClickMode ? "单击标生词：开" : "单击标生词：关"}
          </button>
          <button class="pill-btn ${showTrainerHardOverlay ? "purple" : "ghost"}" style="padding:3px 9px;" onclick="toggleTrainerHardOverlay()">
            🔗 ${showTrainerHardOverlay ? "刷词器不熟词高亮：开" : "联动高亮刷词器不熟词"}
          </button>
          <span>复盘模式：划选单词可标生词并双向同步至刷词器</span>
        </div>
        <span id="sectionProgressText">${progressText}</span>
      </div>
    `;
  }

  function paraTelemetryBadge(key) {
    if (!session.submitted) return "";
    const pt = session.paraTelemetry && session.paraTelemetry[key];
    if (!pt || (!pt.visits && !pt.dwellMs)) return "";
    const sec = Math.round((pt.dwellMs || 0) / 1000);
    const hot = pt.visits >= 3 || sec >= 45;
    return `<span class="tag-chip ${hot ? "warn" : "info"}" style="margin-left:6px;">👁 回看 ${pt.visits}次 · ${sec}s</span>`;
  }

  function scrollToQ(num) {
    workspaceMode = "exam";
    if (num <= 25) currentTab = "listening";
    else if (num >= 26 && num <= 35) { currentTab = "readingA"; activeBlankNum = num; }
    else if (num >= 36 && num <= 45) currentTab = "readingB";
    else if (num >= 46 && num <= 55) currentTab = "readingC";
    renderSectionNav();
    renderMain();
    setTimeout(() => {
      if (num >= 26 && num <= 35) {
        activeBlankNum = num;
        syncClozeDOM();
        const slot = document.getElementById(`blank_slot_${num}`);
        if (slot) slot.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      const el = document.getElementById(`qcard_${num}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  }

  // --- Section Views ---
  function renderWriting() {
    const w = currentPaper.writing;
    const wc = countEnglishWords(session.writingText);
    const parsed = parseWritingDirections(w.directions);
    return `
      <div class="card">
        <div class="card-head">
          <div class="card-title">✍️ Part I · Writing</div>
          <span class="no-spell-badge">🚫 已禁用拼写自动纠错</span>
        </div>
        ${renderDirectionsBox("writing", parsed.directionsText, "PART I · WRITING DIRECTIONS")}
        ${parsed.openingSentence ? `
          <div class="writing-prompt-box">
            <div class="writing-prompt-label">正式题目 · 给定开头句</div>
            “${wrapHighlightScope("writing_opening", parsed.openingSentence, "", "Writing")}”
          </div>
        ` : ""}
        <textarea class="essay-area" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off"
          placeholder="在此作答（请以给定首句开头，目标 150–200 词）..."
          oninput="onEditorInput('writing', this)"
          onkeydown="onEditorKeydown('writing', event)"
          ${session.submitted ? "readonly" : ""}>${escapeHtml(session.writingText)}</textarea>
        <div class="editor-meta">
          <span>当前词数：<b id="writingWc" style="color:${wc >= 150 && wc <= 220 ? "var(--green-text)" : "var(--amber-text)"};">${wc}</b> 词（要求 150–200 词）</span>
          <span>回删：<b>${session.writingBackspaces}</b> 次 ｜ >5s 停顿：<b>${session.writingPauses.length}</b> 次 ｜ 已用时：<b>${fmtSec(session.sectionSec.writing)}</b></span>
        </div>
        ${session.submitted && w.sample ? `<div class="sample-box"><b>📘 高分参考范文：</b>\n\n${escapeHtml(w.sample)}</div>` : ""}
      </div>
    `;
  }

  function renderListening() {
    const groups = currentPaper.listening.groups;
    const wf = global.ExamWaveform && global.ExamWaveform.state;
    const audioLabel = session._audioName || currentPaper.audioFile || "已就绪音频";

    let html = `
      <div class="audio-bar">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:9px;width:100%;">
          ${audioSrcUrl ? `
            <span class="tag-chip good">🎧 自动导入：${escapeHtml(audioLabel)}</span>
            <audio id="listeningAudio" controls preload="metadata" src="${escapeHtml(audioSrcUrl)}"></audio>
            <select class="paper-select" style="padding:4px 8px;font-size:0.76rem;" onchange="setAudioRate(this.value)">
              <option value="0.8">0.8x 精听</option>
              <option value="1" selected>1.0x 原速</option>
              <option value="1.15">1.15x 强化</option>
            </select>
          ` : `<div class="audio-meta">该试卷暂未内置音频，可点击右侧加载本地 MP3</div>`}
          <label class="audio-drop">
            📂 替换本地 MP3
            <input type="file" accept="audio/*" style="display:none;" onchange="onPickAudioFile(this)">
          </label>
        </div>
        ${audioSrcUrl ? `
          <div style="width:100%;">
            <canvas id="waveCanvas" class="wave-canvas"></canvas>
            <div class="wave-controls">
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                <button class="pill-btn ghost" style="padding:3px 9px;" onclick="waveJumpSentence(-1)">⏮ 上一句</button>
                <button class="pill-btn ghost" style="padding:3px 9px;" onclick="waveJumpSentence(1)">⏭ 下一句</button>
                <button class="pill-btn ${wf && wf.loopActive ? "purple" : "ghost"}" id="btnWaveLoop" style="padding:3px 9px;" onclick="waveToggleLoop()">🔁 单句循环</button>
                <button class="pill-btn ghost" style="padding:3px 9px;" onclick="waveSetPointA()">📍 设A点</button>
                <button class="pill-btn ghost" style="padding:3px 9px;" onclick="waveSetPointB()">📍 设B点</button>
                <button class="pill-btn ghost" style="padding:3px 8px;" onclick="waveClearLoop()">✕ 停循环</button>
                <button class="pill-btn ghost" style="padding:3px 8px;" onclick="jumpAudio(-5)">-5s</button>
                <button class="pill-btn ghost" style="padding:3px 8px;" onclick="jumpAudio(5)">+5s</button>
              </div>
              <span id="waveStatusText" style="font-size:0.75rem;color:var(--muted);">点击波形任意位置跳转 · 橙红区为高频重播热点</span>
            </div>
          </div>
        ` : ""}
      </div>
      ${renderReadingToolbar(`听力进度：<b>${Object.keys(session.answers).filter(n => Number(n) <= 25).length}/25</b>`)}
      ${renderQuickMap(1, 25)}
    `;

    groups.forEach((g, gIdx) => {
      if (g.directions) {
        html += renderDirectionsBox(`listen_sec_${g.section}_${gIdx}`, g.directions, `PART II · LISTENING SECTION ${g.section} DIRECTIONS`);
      }
      html += `<div class="card">`;
      html += `<div class="card-head"><div class="card-title">🎧 ${escapeHtml(g.label)} <span class="tag-chip info">${g.range}</span></div></div>`;
      html += `<p class="listening-prompt">${escapeHtml(g.prompt)}</p>`;
      g.questions.forEach(q => {
        html += `
          <div class="q-card ${qCardReviewClass(q.num)}" id="qcard_${q.num}" onclick="touchQuestion(${q.num})">
            <div class="q-head">
              <div class="q-num-wrap"><span class="q-num">${q.num}</span></div>
              ${renderConfButtons(q.num)}
            </div>
            ${renderOptionRows(q.num, q.options, `听力 Q${q.num}`)}
            ${renderReviewStrip(q.num)}
          </div>
        `;
      });
      html += `</div>`;
    });
    return html;
  }

  function renderReadingA() {
    const secA = currentPaper.reading.sectionA;
    const usedLetters = new Set();
    for (let n = 26; n <= 35; n++) if (session.answers[String(n)]) usedLetters.add(session.answers[String(n)]);

    const renderParaWithBlanks = (p, pIdx) => p.split(/(___\d{2}___)/g).map((part, segIdx) => {
      const m = part.match(/^___(\d{2})___$/);
      if (!m) return wrapHighlightScope(`secA_p${pIdx + 1}_s${segIdx}`, part, "26-35", "选词填空");
      const num = Number(m[1]);
      const chosen = session.answers[String(num)];
      const word = chosen ? secA.wordBank[chosen] : "";
      let cls = "blank-slot";
      if (session.submitted) cls += chosen === currentPaper.answers[String(num)] ? " rev-right" : " rev-wrong";
      else if (activeBlankNum === num) cls += " active-blank";
      else if (chosen) cls += " filled";
      return `<span class="${cls}" id="blank_slot_${num}" onclick="selectBlank(${num})">${num}${chosen ? ` · ${chosen} ${escapeHtml(word)}` : " · ____"}</span>`;
    }).join("");

    const activeAns = session.answers[String(activeBlankNum)] || "";
    const bankHtml = Object.entries(secA.wordBank).map(([L, word]) => {
      const isCur = activeAns === L;
      const isUsedElsewhere = usedLetters.has(L) && !isCur;
      const elim = (session.eliminated[String(activeBlankNum)] || []).includes(L);
      return `
        <div class="wb-chip ${isCur ? "active-choice" : ""} ${isUsedElsewhere ? "used" : ""} ${!isCur && elim ? "eliminated" : ""}"
             data-wb="${L}" onclick="fillBlank('${L}')" oncontextmenu="toggleEliminate(${activeBlankNum},'${L}',event)"
             title="单击填入第 ${activeBlankNum} 空，再点可置空 · 右键排除">
          <span style="display:inline-flex;align-items:center;min-width:0;overflow:hidden;text-overflow:ellipsis;"><span class="wb-key">${L}</span>${escapeHtml(word)}</span>
          <span class="wb-used-tag">${isCur ? "已选" : (isUsedElsewhere ? "已用" : "")}</span>
        </div>
      `;
    }).join("");

    let blankControls = "";
    for (let n = 26; n <= 35; n++) {
      const k = String(n);
      const chosen = session.answers[k];
      blankControls += `
        <div class="q-card ${qCardReviewClass(n)} ${!session.submitted && activeBlankNum === n ? "focused" : ""}" id="qcard_${n}" style="padding:8px 10px;margin-bottom:7px;cursor:pointer;" onclick="selectBlank(${n})">
          <div class="q-head" style="margin-bottom:${session.submitted ? "6px" : "0"};align-items:center;">
            <div class="q-num-wrap" style="align-items:center;gap:6px;">
              <span class="q-num">${n}</span>
              <span id="cloze_side_val_${n}" style="font-family:var(--font-exam-en);font-size:14.5px;font-weight:700;color:${chosen ? "var(--text)" : "var(--muted)"};">
                ${chosen ? `${chosen} · ${escapeHtml(secA.wordBank[chosen] || "")}` : "—"}
              </span>
            </div>
            ${renderConfButtons(n)}
          </div>
          ${renderReviewStrip(n)}
        </div>
      `;
    }

    return `
      ${renderReadingToolbar(`选词进度：<b>${Object.keys(session.answers).filter(n => Number(n) >= 26 && Number(n) <= 35).length}/10</b> ｜ 当前空：<b>${activeBlankNum}</b>`)}
      ${renderQuickMap(26, 35)}
      <div class="cloze-viewport">
        <div class="cloze-main-card">
          <div class="cloze-passage-scroll" data-scroll-id="cloze_passage">
            ${renderDirectionsBox("readingA", secA.directions, "PART III · SECTION A DIRECTIONS")}
            ${secA.paragraphs.map((p, idx) => `
              <p class="passage-p indent-p" data-para-key="secA_p${idx + 1}" data-para-label="选词填空 第${idx + 1}段" data-para-sec="readingA">
                ${renderParaWithBlanks(p, idx)}${paraTelemetryBadge(`secA_p${idx + 1}`)}
              </p>
            `).join("")}
          </div>
          <div class="cloze-bank-dock">
            <div class="cloze-bank-head">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span style="font-weight:800;color:var(--accent);">Word Bank · 当前第 <b id="clozeDockActiveNum">${activeBlankNum}</b> 空</span>
                <button id="clozeClearBtn" class="pill-btn ghost" style="padding:2px 8px;font-size:0.72rem;display:${activeAns ? "inline-flex" : "none"};" onclick="clearActiveBlank()">✕ 置空当前空</button>
              </div>
              <span style="font-size:0.74rem;color:var(--muted);">点击填入 · 再次点击已选词置空 · 右键排除</span>
            </div>
            <div class="word-bank-grid">${bankHtml}</div>
          </div>
        </div>
        <div class="cloze-side-scroll" data-scroll-id="cloze_side">${blankControls}</div>
      </div>
    `;
  }

  function renderReadingB() {
    const secB = currentPaper.reading.sectionB;
    const labels = secB.paragraphs.map(p => p.label);
    const stmtsHtml = secB.statements.map(st => {
      const k = String(st.num);
      const chosen = session.answers[k];
      const correct = currentPaper.answers[k];
      const elim = session.eliminated[k] || [];
      const pills = labels.map(L => {
        let cls = "match-pill";
        if (session.submitted) {
          if (L === correct) cls += " ans-right";
          else if (L === chosen && L !== correct) cls += " ans-wrong";
        } else {
          if (L === chosen) cls += " selected";
          else if (elim.includes(L)) cls += " eliminated";
        }
        return `<button class="${cls}" data-q="${st.num}" data-opt="${L}" onclick="selectOption(${st.num},'${L}')" oncontextmenu="toggleEliminate(${st.num},'${L}',event)" title="单击选中，再次单击取消置空 · 右键排除">${L}</button>`;
      }).join("");
      return `
        <div class="q-card ${qCardReviewClass(st.num)}" id="qcard_${st.num}" onclick="touchQuestion(${st.num})">
          <div class="q-head">
            <div class="q-num-wrap">
              <span class="q-num">${st.num}</span>
              <div class="q-stem">${wrapHighlightScope(`q${st.num}_stem`, st.text, String(st.num), `匹配 Q${st.num}`)}</div>
            </div>
            ${renderConfButtons(st.num)}
          </div>
          <div class="match-pills">${pills}</div>
          ${renderReviewStrip(st.num)}
        </div>
      `;
    }).join("");

    return `
      ${renderReadingToolbar(`匹配进度：<b>${Object.keys(session.answers).filter(n => Number(n) >= 36 && Number(n) <= 45).length}/10</b>`)}
      ${renderQuickMap(36, 45)}
      ${renderDirectionsBox("readingB", secB.directions, "PART III · SECTION B DIRECTIONS")}
      <div class="split-pane">
        <div class="card pane-scroll" data-scroll-id="readingB_left">
          <div class="passage-title">${wrapHighlightScope("secB_title", secB.title, "36-45", "长篇匹配")}</div>
          ${secB.paragraphs.map(p => `
            <p class="passage-p" data-para-key="secB_${p.label}" data-para-label="长篇匹配 段${p.label}" data-para-sec="readingB">
              <span class="para-label">${p.label}</span>${wrapHighlightScope(`secB_${p.label}`, p.text, "36-45", `匹配段 ${p.label}`)}${paraTelemetryBadge(`secB_${p.label}`)}
            </p>
          `).join("")}
        </div>
        <div class="pane-scroll" data-scroll-id="readingB_right">${stmtsHtml}</div>
      </div>
    `;
  }

  function renderReadingC() {
    const secC = currentPaper.reading.sectionC;
    let html = `
      ${renderReadingToolbar(`仔细阅读进度：<b>${Object.keys(session.answers).filter(n => Number(n) >= 46 && Number(n) <= 55).length}/10</b>（每题 14.2 分）`)}
      ${renderQuickMap(46, 55)}
      ${renderDirectionsBox("readingC", secC.directions, "PART III · SECTION C DIRECTIONS")}
    `;
    secC.passages.forEach((p, pIdx) => {
      const qNums = p.questions.map(q => q.num);
      const qRange = qNums.length ? `${qNums[0]}-${qNums[qNums.length - 1]}` : "46-55";
      const qsHtml = p.questions.map(q => `
        <div class="q-card ${qCardReviewClass(q.num)}" id="qcard_${q.num}" onclick="touchQuestion(${q.num})">
          <div class="q-head">
            <div class="q-num-wrap">
              <span class="q-num">${q.num}</span>
              <div class="q-stem">${wrapHighlightScope(`q${q.num}_stem`, q.stem, String(q.num), `${p.label} Q${q.num}`)}</div>
            </div>
            ${renderConfButtons(q.num)}
          </div>
          ${renderOptionRows(q.num, q.options, `${p.label} Q${q.num}`)}
          ${renderReviewStrip(q.num)}
        </div>
      `).join("");
      html += `
        <div class="split-pane" style="margin-bottom:18px;">
          <div class="card pane-scroll" data-scroll-id="readingC_p${pIdx}_left">
            <div class="card-head">
              <div class="card-title" style="font-family:var(--font-exam-en);font-size:1.05rem;">${escapeHtml(p.label)} <span class="tag-chip info" style="font-family:var(--font-ui);">${p.range}</span></div>
            </div>
            ${p.paragraphs.map((para, idx) => `
              <p class="passage-p indent-p" data-para-key="secC_p${pIdx + 1}_${idx + 1}" data-para-label="${p.label} 第${idx + 1}段" data-para-sec="readingC">
                ${wrapHighlightScope(`secC_p${pIdx + 1}_${idx + 1}`, para, qRange, p.label)}${paraTelemetryBadge(`secC_p${pIdx + 1}_${idx + 1}`)}
              </p>
            `).join("")}
          </div>
          <div class="pane-scroll" data-scroll-id="readingC_p${pIdx}_right">${qsHtml}</div>
        </div>
      `;
    });
    return html;
  }

  function renderTranslation() {
    const t = currentPaper.translation;
    const wc = countEnglishWords(session.translationText);
    return `
      <div class="card">
        <div class="card-head">
          <div class="card-title">🌏 Part IV · Translation</div>
          <span class="no-spell-badge">🚫 已禁用拼写自动纠错</span>
        </div>
        ${renderDirectionsBox("translation", t.directions, "PART IV · TRANSLATION DIRECTIONS")}
        <div class="trans-source-box">${wrapHighlightScope("trans_source", t.passage, "", "翻译原文")}</div>
        <textarea class="essay-area" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off"
          placeholder="在此输入英文译文..."
          oninput="onEditorInput('translation', this)"
          onkeydown="onEditorKeydown('translation', event)"
          ${session.submitted ? "readonly" : ""}>${escapeHtml(session.translationText)}</textarea>
        <div class="editor-meta">
          <span>译文字数：<b id="transWc">${wc}</b> 词</span>
          <span>回删：<b>${session.translationBackspaces}</b> 次 ｜ >5s 停顿：<b>${session.translationPauses.length}</b> 次 ｜ 已用时：<b>${fmtSec(session.sectionSec.translation)}</b></span>
        </div>
        ${session.submitted && t.sample ? `<div class="sample-box"><b>📘 高分参考译文：</b>\n\n${escapeHtml(t.sample)}</div>` : ""}
      </div>
    `;
  }

  function renderReport() {
    if (reportSubTab === "growth") {
      return global.ExamAnalytics.renderCrossPaperDashboard(attempts, getAllPapersMeta())
        + (global.ExamAnalytics.renderCrossPaperLesionCard ? global.ExamAnalytics.renderCrossPaperLesionCard(attempts) : "");
    }
    if (!session.submitted) {
      return `
        <div class="card">
          <div class="card-head">
            <div class="card-title">📊 本卷尚未交卷</div>
            <button class="pill-btn" onclick="setWorkspaceMode('exam')">← 返回答题卷面</button>
          </div>
          <p style="font-size:0.86rem;color:var(--muted);">完成作答并点击「交卷批改」后，这里将解锁总览体检与写作/翻译/阅读 5 份精批报告。</p>
        </div>
      `;
    }
    if (reportSubTab !== "overview" && global.ExamReview) {
      const err = aiErrorByMod[reportSubTab] || "";
      if (reportSubTab === "deepDiag" && global.ExamReview.renderDeepDiagnosisReport) {
        return global.ExamReview.renderDeepDiagnosisReport(session, currentPaper, aiLoadingKey, err, deepDiagStatusMsg);
      }
      if (reportSubTab === "writing" || reportSubTab === "translation") {
        return global.ExamReview.renderEssayModuleReport(reportSubTab, session, currentPaper, aiLoadingKey, err);
      }
      if (reportSubTab === "readingC") {
        return global.ExamReview.renderReadingCReport(session, currentPaper, aiLoadingKey, err, reviewOnlyFocus);
      }
      if (reportSubTab === "readingB") {
        return global.ExamReview.renderReadingBReport(session, currentPaper, aiLoadingKey, err);
      }
      if (reportSubTab === "readingA") {
        return global.ExamReview.renderReadingAReport(session, currentPaper, aiLoadingKey, err);
      }
    }

    const a = global.ExamAnalytics.analyzeSession(session, currentPaper);
    const vocabAudit = getVocabAuditMap();
    const falseKnownWords = (session.vocab || []).filter(v => vocabAudit[v.word.toLowerCase()] === "known");
    const ruinFlips = a.flips.filter(f => f.outcome === "ruin");
    const fixFlips = a.flips.filter(f => f.outcome === "fix");
    const stillFlips = a.flips.filter(f => f.outcome === "still_wrong");

    const jumpPills = (nums) => nums.length
      ? nums.map(n => `<button class="q-jump" onclick="scrollToQ(${n})">Q${n}</button>`).join("")
      : `<span style="font-size:0.78rem;color:var(--muted);">无</span>`;

    const paceRows = SECTIONS.map(s => {
      const spent = session.sectionSec[s.id] || 0;
      const budgetSec = s.budgetMin * 60;
      const pct = Math.min(100, Math.round((spent / budgetSec) * 100));
      const over = spent > budgetSec;
      return `
        <div class="bar-row">
          <span class="bar-lbl">${s.label.replace("Part ", "")}</span>
          <div class="bar-track"><div class="bar-fill ${over ? "over" : "ok"}" style="width:${pct}%"></div></div>
          <span class="bar-num">${fmtSec(spent)} / ${s.budgetMin}m${over ? " ⚠️" : ""}</span>
        </div>
      `;
    }).join("");

    const maxVisits = Math.max(1, ...a.paraStats.map(p => p.visits));
    const paraHtml = a.paraStats.length ? a.paraStats.slice(0, 8).map(p => {
      const pct = Math.min(100, Math.round((p.visits / maxVisits) * 100));
      const hot = p.visits >= 3 || p.dwellSec >= 45;
      return `
        <div class="bar-row">
          <span class="bar-lbl">${escapeHtml(p.label)}</span>
          <div class="bar-track"><div class="bar-fill ${hot ? "over" : ""}" style="width:${pct}%"></div></div>
          <span class="bar-num">回看 ${p.visits}次 · ${p.dwellSec}s</span>
        </div>
      `;
    }).join("") : `<p style="font-size:0.82rem;color:var(--muted);">在阅读板块滚动浏览段落时会自动采集各段回看次数与停留时长。</p>`;

    const hotspotsHtml = a.audioHotspots.length ? `
      <div style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--border);">
        <div style="font-size:0.83rem;font-weight:700;margin-bottom:6px;">🔥 精听高频重播热点（点任意标签直接循环精听）：</div>
        <div class="q-pill-list">
          ${a.audioHotspots.map(h => `
            <button class="q-jump" style="border-color:var(--amber);color:var(--amber-text);" onclick="jumpToHotspot(${h.start},${h.end})">
              🔁 ${h.label}（重播 ${h.maxCnt} 次）
            </button>
          `).join("")}
        </div>
      </div>
    ` : "";

    const listenCard = (a.lAudioMarks.length > 0 || a.audioHotspots.length > 0) ? `
      <div class="card">
        <div class="card-head">
          <div class="card-title">🎧 听力波形时间轴与精听热点</div>
          <span class="tag-chip info">答题时间戳 ${a.lAudioMarks.length} 题 · 倒带 ${session.audioReplays.length} 次</span>
        </div>
        ${a.lAudioMarks.length ? `
          <div class="q-pill-list">
            ${a.lAudioMarks.map(m => `
              <button class="q-jump" style="border-color:${m.isRight ? "var(--green)" : "var(--red)"};" onclick="jumpToHotspot(${Math.max(0, m.audioSec - 8)},${m.audioSec + 3})">
                Q${m.num} @ ${fmtSec(m.audioSec)} ${m.isRight ? "✓" : "✗"}
              </button>
            `).join("")}
          </div>
        ` : ""}
        ${hotspotsHtml}
      </div>
    ` : "";

    const falseKnownHtml = falseKnownWords.length ? `
      <div class="card" style="border-color:var(--amber);background:var(--amber-soft);">
        <div class="card-head">
          <div class="card-title" style="color:var(--amber-text);">⚠️ 双向闭环预警：发现 ${falseKnownWords.length} 个「假熟 / 熟词僻义回归词」</div>
          <button class="pill-btn amber" onclick="syncVocabToTrainer(true)">↩ 全部打回刷词器重练（本地+云端）</button>
        </div>
        <p style="font-size:0.82rem;color:var(--text-body);margin-bottom:8px;">
          以下单词你在「原子刷词器」中曾标记为已熟，但在本次真题语境中依然划为生词——高度疑似假熟或熟词僻义：
        </p>
        <div class="q-pill-list">
          ${falseKnownWords.map(v => `<span class="tag-chip warn" style="cursor:pointer;" onclick="speakWord('${escapeHtml(v.word).replace(/'/g, "\\'")}')">🔊 ${escapeHtml(v.word)} (${escapeHtml(v.source)})</span>`).join("")}
        </div>
      </div>
    ` : "";

    const flipsHtml = a.flips.length ? a.flips.map(f => {
      const tag = f.outcome === "ruin" ? `<span class="tag-chip bad">❌ 一改就错（原本选对了！）</span>`
        : f.outcome === "fix" ? `<span class="tag-chip good">✅ 改对了</span>`
        : `<span class="tag-chip warn">⚠️ 错改错</span>`;
      return `
        <div class="flip-item">
          <div>
            <button class="q-jump" style="margin-right:6px;" onclick="scrollToQ(${f.num})">Q${f.num}</button>
            <b>${f.chain.join(" → ")}</b>
            <span style="color:var(--muted);margin-left:8px;">正解 <b style="color:var(--green-text);">${f.correct}</b></span>
            ${f.elim.length ? `<span style="color:var(--muted);margin-left:8px;">曾排除: ${f.elim.join(",")}</span>` : ""}
          </div>
          ${tag}
        </div>
      `;
    }).join("") : `<p style="font-size:0.84rem;color:var(--muted);">本场未发生选项改选。</p>`;

    const filtered = a.details.filter(d => {
      if (reviewFilter === "wrong") return !d.isRight;
      if (reviewFilter === "blind") return d.quad === "blind";
      if (reviewFilter === "lucky") return d.quad === "lucky";
      if (reviewFilter === "flipped") return d.hist.filter(x => x.ans).length >= 2;
      return true;
    });

    const pauseList = (arr) => arr.length
      ? arr.slice(-6).map(p => `<div style="font-size:0.79rem;color:var(--amber-text);margin-top:4px;">⏸ 停顿 ${p.sec}s：<code>...${escapeHtml(p.snippet)}</code></div>`).join("")
      : `<div style="font-size:0.79rem;color:var(--muted);margin-top:4px;">未检测到 >5s 长停顿</div>`;

    return `
      <div class="card">
        <div class="card-head">
          <div class="card-title">📊 ${escapeHtml(currentPaper.title)} · 过程诊断总览</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="pill-btn green" onclick="copyAiDiagnosticPrompt()">🤖 复制 AI 复盘文本</button>
            <button class="pill-btn amber" onclick="openVocabModal()">📤 双向同步生词 (${session.vocab.length})</button>
            <button class="pill-btn purple" onclick="setReportSubTab('growth')">📈 跨卷成长</button>
            <button class="pill-btn ghost" onclick="startFreshAttempt()">🔄 重考本卷</button>
          </div>
        </div>
        <div class="kpi-grid">
          <div class="kpi-box">
            <div class="kpi-label">预估总分（710分制）</div>
            <div class="kpi-val" style="color:${a.total710 >= 550 ? "var(--green-text)" : a.total710 >= 425 ? "var(--accent)" : "var(--red-text)"};">${a.total710}</div>
            <div class="kpi-sub">客观题 ${a.totalRight}/55 ｜ 用时 ${fmtSec(session.elapsedSec)}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">🎧 听力估分 (248.5)</div>
            <div class="kpi-val">${a.listen710}</div>
            <div class="kpi-sub">${a.secStats.listening.right}/25 题 (原始 ${a.lRaw}/35)</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">📖 阅读估分 (248.5)</div>
            <div class="kpi-val">${a.read710}</div>
            <div class="kpi-sub">选词 ${a.secStats.readingA.right}/10 · 匹配 ${a.secStats.readingB.right}/10 · 精读 ${a.secStats.readingC.right}/10</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">✍️ 写译自评 (213)</div>
            <div class="kpi-val">${a.write710 + a.trans710}</div>
            <div class="kpi-sub">写作 ${session.writingScore}/15 · 翻译 ${session.translationScore}/15</div>
          </div>
        </div>
        <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center;background:var(--surface-sub);padding:10px 14px;border-radius:10px;border:1px solid var(--border);font-size:0.82rem;">
          <label>✍️ 写作自评（0–15）：<input type="range" min="0" max="15" value="${session.writingScore}" oninput="updateSelfScore('writing',this.value)"> <b>${session.writingScore}</b></label>
          <label>🌏 翻译自评（0–15）：<input type="range" min="0" max="15" value="${session.translationScore}" oninput="updateSelfScore('translation',this.value)"> <b>${session.translationScore}</b></label>
        </div>
      </div>

      ${(global.ExamReview && global.ExamReview.renderDeepOverviewBanner) ? global.ExamReview.renderDeepOverviewBanner(session, currentPaper, vocabAudit, Boolean(session.aiReports && session.aiReports.deepDiag), aiLoadingKey === "deepDiag") : ""}

      ${falseKnownHtml}

      <div class="card">
        <div class="card-head">
          <div class="card-title">🎯 2×2 信心 × 正确率诊断矩阵</div>
          <span style="font-size:0.78rem;color:var(--muted);">点击任意题号直接跳回原题面复盘并一键打错因标签</span>
        </div>
        <div class="matrix-grid">
          <div class="matrix-cell c-blind">
            <div class="matrix-head"><span class="matrix-title" style="color:var(--red-text);">🔴 自信做错</span><span class="matrix-cnt" style="color:var(--red-text);">${a.matrix.blind.length} 题</span></div>
            <div style="font-size:0.78rem;color:var(--text-body);">优先级 #1：以为稳了却答错，重点排查干扰项与审题。</div>
            <div class="q-pill-list">${jumpPills(a.matrix.blind)}</div>
          </div>
          <div class="matrix-cell c-lucky">
            <div class="matrix-head"><span class="matrix-title" style="color:var(--amber-text);">🟠 蒙对 / 犹豫对</span><span class="matrix-cnt" style="color:var(--amber-text);">${a.matrix.lucky.length} 题</span></div>
            <div style="font-size:0.78rem;color:var(--text-body);">优先级 #2：线下容易漏掉的隐患题，逐题复查。</div>
            <div class="q-pill-list">${jumpPills(a.matrix.lucky)}</div>
          </div>
          <div class="matrix-cell c-gap">
            <div class="matrix-head"><span class="matrix-title" style="color:var(--purple-text);">🟡 犹豫 / 蒙错</span><span class="matrix-cnt" style="color:var(--purple-text);">${a.matrix.gap.length} 题</span></div>
            <div style="font-size:0.78rem;color:var(--text-body);">生词、长难句或听觉辨音不足。</div>
            <div class="q-pill-list">${jumpPills(a.matrix.gap)}</div>
          </div>
          <div class="matrix-cell c-solid">
            <div class="matrix-head"><span class="matrix-title" style="color:var(--green-text);">🟢 稳对</span><span class="matrix-cnt" style="color:var(--green-text);">${a.matrix.solid.length} 题</span></div>
            <div style="font-size:0.78rem;color:var(--text-body);">有把握且答对，可直接跳过。</div>
            <div class="q-pill-list">${jumpPills(a.matrix.solid)}</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">🔄 改选路径诊断</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span class="tag-chip">共改选 <b>${a.flips.length}</b> 题</span>
            <span class="tag-chip good">改对 ${fixFlips.length}</span>
            <span class="tag-chip bad">改错 ${ruinFlips.length}</span>
            <span class="tag-chip warn">错改错 ${stillFlips.length}</span>
          </div>
        </div>
        ${flipsHtml}
      </div>

      ${listenCard}

      <div class="split-pane">
        <div class="card">
          <div class="card-head"><div class="card-title">📖 阅读段落回看定位热点（Top 8）</div></div>
          ${paraHtml}
        </div>
        <div class="card">
          <div class="card-head"><div class="card-title">⏱️ 各板块耗时 vs 考场预算</div></div>
          ${paceRows}
          <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);font-size:0.83rem;">
            <b>✍️ 写译停顿体检：</b>写作 ${countEnglishWords(session.writingText)}词(回删${session.writingBackspaces}) ｜ 翻译 ${countEnglishWords(session.translationText)}词(回删${session.translationBackspaces})
            ${pauseList([...session.writingPauses.slice(-3), ...session.translationPauses.slice(-3)])}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">🔍 快速筛题复盘</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="pill-btn ${reviewFilter === "all" ? "" : "ghost"}" onclick="setReviewFilter('all')">全部 (55)</button>
            <button class="pill-btn ${reviewFilter === "wrong" ? "red" : "ghost"}" onclick="setReviewFilter('wrong')">错题 (${55 - a.totalRight})</button>
            <button class="pill-btn ${reviewFilter === "blind" ? "red" : "ghost"}" onclick="setReviewFilter('blind')">🔴 自信错 (${a.matrix.blind.length})</button>
            <button class="pill-btn ${reviewFilter === "lucky" ? "amber" : "ghost"}" onclick="setReviewFilter('lucky')">🟠 蒙对 (${a.matrix.lucky.length})</button>
            <button class="pill-btn ${reviewFilter === "flipped" ? "purple" : "ghost"}" onclick="setReviewFilter('flipped')">🔄 改选 (${a.flips.length})</button>
          </div>
        </div>
        <div class="q-pill-list">
          ${filtered.map(d => `
            <button class="q-jump" style="border-color:${d.isRight ? (d.quad === "lucky" ? "var(--amber)" : "var(--green)") : "var(--red)"};" onclick="scrollToQ(${d.num})">
              Q${d.num} ${d.chosen || "-"}/${d.correct}${d.hist.filter(x => x.ans).length >= 2 ? " 🔄" : ""}${d.conf !== "sure" ? (d.conf === "guess" ? " 🎲" : " 🤔") : ""}
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }

  function setReportSubTab(tab) {
    workspaceMode = "review";
    reportSubTab = tab;
    renderSectionNav();
    renderMain();
    global.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setReviewModuleFocus(onlyFocus) {
    reviewOnlyFocus = Boolean(onlyFocus);
    renderMainPreserveScroll();
  }

  function focusUpgradePair(id) {
    const card = document.querySelector(`.rv-upgrade-card[data-up-card="${id}"]`);
    const spans = document.querySelectorAll(`.rv-up-span[data-up-id="${id}"]`);
    document.querySelectorAll(".rv-upgrade-card.pulse, .rv-up-span.pulse").forEach(el => el.classList.remove("pulse"));
    if (card) card.classList.add("pulse");
    spans.forEach(sp => sp.classList.add("pulse"));
    if (spans.length) spans[0].scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function focusClozeClue(num) {
    document.querySelectorAll(".rv-clue-row.pulse").forEach(el => el.classList.remove("pulse"));
    const el = document.getElementById(`rv_clue_${num}`);
    if (el) {
      el.classList.add("pulse");
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function quickAddVocabWord(word, source) {
    addWordToSessionVocab(word, "选词填空词库", source || "选词词库");
  }

  function getAiConfigDocUrl(cfg) {
    return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/vocab_users/_ai_config?key=${encodeURIComponent(cfg.apiKey)}`;
  }

  async function loadCloudAiConfig() {
    const cfg = getEffectiveCfg();
    if (!cfg.projectId || !cfg.apiKey) return;
    try {
      const resp = await fetch(getAiConfigDocUrl(cfg));
      if (!resp.ok) return;
      const doc = await resp.json();
      const raw = doc && doc.fields && doc.fields.payload && doc.fields.payload.stringValue;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          sharedAiConfig = Object.assign(sharedAiConfig, parsed);
        }
      }
    } catch (e) {}
  }

  let deepDiagStatusMsg = "";

  async function generateDeepDiagnosis() {
    if (!global.ExamReview || !global.ExamReview.runBrowserDiagnosticHarness || !currentPaper) return;
    if (!session.aiReports || typeof session.aiReports !== "object") session.aiReports = {};
    aiLoadingKey = "deepDiag";
    aiErrorByMod.deepDiag = "";
    deepDiagStatusMsg = "正在运行 Stage-1 对照降噪...";
    reportSubTab = "deepDiag";
    renderMainPreserveScroll();
    try {
      if (!sharedAiConfig.proxyUrl) await loadCloudAiConfig();
      const cfg = getEffectiveCfg();
      const isLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1";
      if (!isLocal && !cfg.syncId) throw new Error("请先点击右上角「登录/同步」登录账号后再使用深度诊断");
      const result = await global.ExamReview.runBrowserDiagnosticHarness(
        session,
        currentPaper,
        sharedAiConfig,
        cfg.displayName || "local_user",
        getVocabAuditMap(),
        (msg) => {
          deepDiagStatusMsg = msg;
          renderMainPreserveScroll();
        }
      );
      session.aiReports.deepDiag = result;
      saveDraft();
      persistCurrentIntoAttempts();
      pushCloudAttempts(true);
      showToast("🧠 已完成深层认知诊断（多轮反证收敛）");
    } catch (e) {
      aiErrorByMod.deepDiag = e.message;
      showToast(`深度诊断失败：${e.message}`);
    } finally {
      aiLoadingKey = "";
      deepDiagStatusMsg = "";
      renderMainPreserveScroll();
    }
  }

  async function syncDeepDiagTargetsToTrainer() {
    if (!currentPaper || !global.ExamAnalytics || !global.ExamAnalytics.extractSurgicalTargets) return;
    const rep = session.aiReports && session.aiReports.deepDiag;
    const targets = global.ExamAnalytics.extractSurgicalTargets(session, currentPaper, rep);
    if (!targets.length) return showToast("暂无高危词/搭配靶点可回流");
    session.vocab = Array.isArray(session.vocab) ? session.vocab : [];
    let added = 0;
    targets.forEach(t => {
      if (!session.vocab.some(v => (v.word || "").toLowerCase() === t.word.toLowerCase())) {
        session.vocab.push({ word: t.word, source: t.source, ts: Date.now() });
        added++;
      }
    });
    saveDraft();
    showToast(`🎯 已将 ${added} 个精准错因靶词写入错词池，正在打回重练...`);
    await syncVocabToTrainer(true);
  }

  async function generateModuleReview(modKey) {
    if (!global.ExamReview || !currentPaper) return;
    if (!session.aiReports || typeof session.aiReports !== "object") session.aiReports = {};
    aiLoadingKey = modKey;
    aiErrorByMod[modKey] = "";
    renderMainPreserveScroll();
    try {
      if (!sharedAiConfig.proxyUrl) await loadCloudAiConfig();
      const cfg = getEffectiveCfg();
      const isLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1";
      if (!isLocal && !cfg.syncId) throw new Error("请先点击右上角「登录/同步」登录账号后再使用 AI 精批");
      const result = await global.ExamReview.requestAiJson(
        modKey,
        session,
        currentPaper,
        sharedAiConfig,
        cfg.displayName || "local_user"
      );
      session.aiReports[modKey] = result;
      if (modKey === "writing" && result.score != null) session.writingScore = Math.round(Number(result.score));
      if (modKey === "translation" && result.score != null) session.translationScore = Math.round(Number(result.score));
      saveDraft();
      persistCurrentIntoAttempts();
      pushCloudAttempts(true);
      showToast(`✨ 已生成「${modKey}」精批报告`);
    } catch (e) {
      aiErrorByMod[modKey] = e.message;
      showToast(`生成失败：${e.message}`);
    } finally {
      aiLoadingKey = "";
      renderMainPreserveScroll();
    }
  }

  async function generateAllModuleReviews() {
    if (!global.ExamReview || !currentPaper) return;
    if (!session.aiReports || typeof session.aiReports !== "object") session.aiReports = {};
    const targets = [];
    if ((session.writingText || "").trim()) targets.push("writing");
    if ((session.translationText || "").trim()) targets.push("translation");
    targets.push("readingC", "readingB", "readingA");
    if (!sharedAiConfig.proxyUrl) await loadCloudAiConfig();
    const cfg = getEffectiveCfg();
    const isLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1";
    if (!isLocal && !cfg.syncId) {
      showToast("请先点击右上角「登录/同步」登录账号后再使用 AI 精批");
      openAuthModal();
      return;
    }
    aiLoadingKey = "all";
    renderMainPreserveScroll();
    let okCnt = 0;
    await Promise.all(targets.map(async (modKey) => {
      try {
        aiErrorByMod[modKey] = "";
        const res = await global.ExamReview.requestAiJson(
          modKey,
          session,
          currentPaper,
          sharedAiConfig,
          cfg.displayName || "local_user"
        );
        session.aiReports[modKey] = res;
        if (modKey === "writing" && res.score != null) session.writingScore = Math.round(Number(res.score));
        if (modKey === "translation" && res.score != null) session.translationScore = Math.round(Number(res.score));
        okCnt++;
      } catch (e) {
        aiErrorByMod[modKey] = e.message;
      }
    }));
    aiLoadingKey = "";
    saveDraft();
    persistCurrentIntoAttempts();
    pushCloudAttempts(true);
    renderMainPreserveScroll();
    showToast(okCnt === targets.length ? `✨ 已全部生成 ${okCnt} 份模块精批报告` : `已生成 ${okCnt}/${targets.length} 份报告`);
  }

  function updateSelfScore(kind, val) {
    if (kind === "writing") session.writingScore = Number(val);
    else session.translationScore = Number(val);
    saveDraft();
    persistCurrentIntoAttempts();
    renderMainPreserveScroll();
  }

  function renderMain() {
    detachParaObserver();
    hideSelPopover();
    hlRawTextMap.clear();
    const root = document.getElementById("mainRoot");
    if (!root) return;
    if (workspaceMode === "review") {
      if (reportSubTab === "growth") {
        root.innerHTML = global.ExamAnalytics.renderCrossPaperDashboard(attempts, getAllPapersMeta())
          + (global.ExamAnalytics.renderCrossPaperLesionCard ? global.ExamAnalytics.renderCrossPaperLesionCard(attempts) : "");
        return;
      }
      if (!currentPaper) { root.innerHTML = `<div class="card">正在加载真题…</div>`; return; }
      root.innerHTML = renderReport();
      return;
    }
    if (!currentPaper) { root.innerHTML = `<div class="card">正在加载真题…</div>`; return; }
    if (currentTab === "writing") root.innerHTML = renderWriting();
    else if (currentTab === "listening") { root.innerHTML = renderListening(); bindAudioAndWaveform(); }
    else if (currentTab === "readingA") { root.innerHTML = renderReadingA(); attachParaObserver(); }
    else if (currentTab === "readingB") { root.innerHTML = renderReadingB(); attachParaObserver(); }
    else if (currentTab === "readingC") { root.innerHTML = renderReadingC(); attachParaObserver(); }
    else if (currentTab === "translation") root.innerHTML = renderTranslation();
  }

  function renderMainPreserveScroll() {
    const winY = global.scrollY || 0;
    const saved = {};
    document.querySelectorAll("[data-scroll-id]").forEach(el => {
      saved[el.getAttribute("data-scroll-id")] = el.scrollTop;
    });
    renderMain();
    document.querySelectorAll("[data-scroll-id]").forEach(el => {
      const id = el.getAttribute("data-scroll-id");
      if (saved[id] != null) el.scrollTop = saved[id];
    });
    if (global.scrollTo) global.scrollTo(0, winY);
  }

  // --- AI Report Export ---
  function copyAiDiagnosticPrompt() {
    const a = global.ExamAnalytics.analyzeSession(session, currentPaper);
    const md = global.ExamAnalytics.buildAiMarkdownReport(session, currentPaper, a, getVocabAuditMap());
    navigator.clipboard.writeText(md).then(() => {
      showToast("📋 已复制完整 AI 诊断报告！直接粘贴到对话即可精讲批改");
    }).catch(() => {
      prompt("复制以下报告内容：", md);
    });
  }

  // --- Bidirectional Vocab Sync Modal ---
  async function openVocabModal() {
    document.getElementById("vocabSyncMsg").textContent = "";
    await ensureCet6Index();
    renderVocabModalBody();
    document.getElementById("vocabModal").classList.add("open");
  }

  function renderVocabModalBody() {
    const body = document.getElementById("vocabListBody");
    if (!session.vocab.length) {
      body.innerHTML = `<p style="font-size:0.84rem;color:var(--muted);">还没有标记生词。交卷复盘时划选任意英文单词（或开启「单击标生词」）即可一键收集。</p>`;
      return;
    }
    const audit = getVocabAuditMap();
    const badgeOf = (st) => {
      if (st === "known") return `<span class="tag-chip warn">⚠️ 刷词器曾标熟(假熟!)</span>`;
      if (st === "hard") return `<span class="tag-chip bad">🔥 刷词器不熟</span>`;
      if (st === "learned") return `<span class="tag-chip info">📘 刷词器已学待验</span>`;
      if (st === "new") return `<span class="tag-chip">📚 六级词书未刷</span>`;
      return `<span class="tag-chip">🆕 词库外短语</span>`;
    };
    body.innerHTML = session.vocab.map((v, i) => `
      <div class="vocab-item">
        <div>
          <div style="font-weight:800;color:var(--amber-text);display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            ${escapeHtml(v.word)} <span class="tag-chip">${escapeHtml(v.source)}</span> ${badgeOf(audit[v.word.toLowerCase()])}
          </div>
          <div style="font-size:0.76rem;color:var(--muted);margin-top:3px;">${escapeHtml(v.context)}</div>
        </div>
        <div style="display:flex;gap:5px;flex-shrink:0;">
          <button class="pill-btn ghost" style="padding:3px 7px;" onclick="speakWord('${escapeHtml(v.word).replace(/'/g, "\\'")}')">🔊</button>
          <button class="pill-btn red" style="padding:3px 7px;" onclick="removeVocab(${i})">删</button>
        </div>
      </div>
    `).join("");
  }

  function removeVocab(idx) {
    session.vocab.splice(idx, 1);
    saveDraft();
    if (session.submitted) persistCurrentIntoAttempts();
    document.getElementById("vocabCnt").textContent = session.vocab.length;
    renderVocabModalBody();
    renderMainPreserveScroll();
  }

  function addManualVocab() {
    const w = prompt("输入要记录的生词或短语：");
    if (!w || !w.trim()) return;
    addWordToSessionVocab(w.trim(), "手动添加", currentTab);
    renderVocabModalBody();
  }

  function copyVocabList() {
    if (!session.vocab.length) return showToast("暂无生词");
    const txt = session.vocab.map(v => `${v.word}  (${v.source})`).join("\n");
    navigator.clipboard.writeText(txt).then(() => showToast("📋 已复制生词表"));
  }

  async function syncVocabToTrainer(demoteFalseKnown) {
    if (!session.vocab.length) return showToast("暂无生词可同步");
    const msgEl = document.getElementById("vocabSyncMsg");
    if (msgEl) msgEl.textContent = "正在匹配六级词书并执行本地+云端双向同步…";
    try {
      const idxMap = await ensureCet6Index();
      if (!idxMap) throw new Error("六级词书加载失败");

      const matchedIds = [];
      const unmatched = [];
      session.vocab.forEach(v => {
        let found = null;
        for (const st of candidateStems(v.word)) {
          if (idxMap.has(st)) { found = idxMap.get(st); break; }
        }
        if (found) found.forEach(id => matchedIds.push(id));
        else unmatched.push(v);
      });
      const uniqueIds = Array.from(new Set(matchedIds));

      const vState = readLocalTrainerState();
      vState.known = vState.known || {};
      vState.hard = vState.hard || {};
      vState.reviewLater = Array.isArray(vState.reviewLater) ? vState.reviewLater : [];
      vState.learnPool = Array.isArray(vState.learnPool) ? vState.learnPool : [];

      let added = 0, demoted = 0;
      uniqueIds.forEach(id => {
        if (demoteFalseKnown && vState.known[id]) {
          delete vState.known[id];
          demoted++;
        }
        if (!vState.reviewLater.includes(id)) { vState.reviewLater.push(id); added++; }
        if (!vState.learnPool.includes(id)) vState.learnPool.push(id);
        if (!vState.known[id]) vState.hard[id] = true;
      });
      vState.updatedAt = Date.now();
      localStorage.setItem(VOCAB_STORAGE_KEY, JSON.stringify(vState));
      rebuildTrainerHardWordSet();

      if (unmatched.length) {
        const prevCustom = JSON.parse(localStorage.getItem(CUSTOM_VOCAB_KEY) || "[]");
        const merged = [...prevCustom];
        unmatched.forEach(u => {
          if (!merged.some(m => m.word.toLowerCase() === u.word.toLowerCase())) merged.push(u);
        });
        localStorage.setItem(CUSTOM_VOCAB_KEY, JSON.stringify(merged));
      }

      let cloudMsg = "";
      const cfg = getEffectiveCfg();
      if (cfg.syncId && uniqueIds.length) {
        try {
          const url = getUserDocUrl(cfg);
          const resp = await fetch(url);
          if (resp.ok) {
            const doc = await resp.json();
            const rawStr = doc && doc.fields && doc.fields.payload && doc.fields.payload.stringValue;
            if (rawStr) {
              const payload = JSON.parse(rawStr);
              const applyIds = (blk) => {
                if (!blk || typeof blk !== "object") return;
                const kSet = new Set((blk.k || []).map(Number));
                const hSet = new Set((blk.h || []).map(Number));
                const pSet = new Set((blk.p || []).map(Number));
                const rlSet = new Set((blk.rl || []).map(Number));
                uniqueIds.forEach(id => {
                  if (demoteFalseKnown) kSet.delete(id);
                  rlSet.add(id);
                  if (!kSet.has(id)) { hSet.add(id); pSet.add(id); }
                });
                blk.k = Array.from(kSet);
                blk.h = Array.from(hSet);
                blk.p = Array.from(pSet);
                blk.rl = Array.from(rlSet);
                blk.t = Date.now();
              };
              if (payload.books && payload.books.cet6) applyIds(payload.books.cet6);
              if (!payload.book || payload.book === "cet6") applyIds(payload);
              const fields = Object.assign({}, doc.fields, {
                payload: { stringValue: JSON.stringify(payload) },
                updatedAt: { integerValue: String(Date.now()) }
              });
              const pResp = await fetch(url, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ fields })
              });
              if (pResp.ok) cloudMsg = " + ☁️ 已同步至云端刷词器";
            }
          }
        } catch (ce) {
          cloudMsg = "（云端未连接，本机已保存）";
        }
      }

      const summary = `✅ 匹配 ${uniqueIds.length} 张六级词卡（新增复习 ${added} 张${demoted ? `，打回假熟词 ${demoted} 张` : ""}）${unmatched.length ? `；${unmatched.length} 个短语已归档` : ""}${cloudMsg}`;
      if (msgEl) msgEl.textContent = summary;
      showToast(summary);
      if (document.getElementById("vocabModal").classList.contains("open")) renderVocabModalBody();
      if (workspaceMode === "review") renderMainPreserveScroll();
    } catch (e) {
      if (msgEl) msgEl.textContent = `同步失败：${e.message}`;
    }
  }

  // --- History & Paper Tools Modals ---
  function openPaperToolsModal() {
    document.getElementById("paperToolsModal").classList.add("open");
  }

  function openHistoryModal() {
    const body = document.getElementById("historyListBody");
    if (!attempts.length) {
      body.innerHTML = `<p style="font-size:0.84rem;color:var(--muted);">暂无已交卷的模考记录。交卷后会自动保存并支持云端同步。</p>`;
    } else {
      const metas = getAllPapersMeta();
      body.innerHTML = attempts.map((at, idx) => {
        const s = at._summary || {};
        const dt = at.submittedAt ? new Date(at.submittedAt).toLocaleString() : "";
        const pMeta = metas.find(p => p.id === at.paperId);
        return `
          <div class="vocab-item">
            <div>
              <div style="font-weight:800;">${escapeHtml(pMeta ? pMeta.label : at.paperId)}</div>
              <div style="font-size:0.77rem;color:var(--muted);margin-top:2px;">
                ${dt} · 估分 <b style="color:var(--green-text);">${s.total710 || "-"}</b> · 客观 ${s.totalRight || 0}/55 · 自信错 ${s.blindCnt || 0} · 蒙对 ${s.luckyCnt || 0} · 改错 ${s.ruinFlips || 0}
              </div>
            </div>
            <div style="display:flex;gap:5px;flex-shrink:0;">
              <button class="pill-btn" onclick="loadAttemptByIdx(${idx})">查看</button>
              <button class="pill-btn red" onclick="deleteAttemptByIdx(${idx})">删</button>
            </div>
          </div>
        `;
      }).join("");
    }
    document.getElementById("historyModal").classList.add("open");
  }

  async function loadAttemptByIdx(idx) {
    const at = attempts[idx];
    if (!at) return;
    closeModal("historyModal");
    currentPaperId = at.paperId;
    refreshPaperSelect();
    currentPaper = await loadPaperScript(currentPaperId);
    audioSrcUrl = getDefaultAudioUrlForPaper(currentPaper);
    audioDecodedUrl = "";
    session = Object.assign(makeFreshSession(currentPaperId), JSON.parse(JSON.stringify(at)));
    timerRunning = false;
    workspaceMode = "review";
    reportSubTab = "overview";
    updateTimerUI();
    renderSectionNav();
    renderMain();
  }

  function deleteAttemptByIdx(idx) {
    if (!confirm("确定删除这条历史模考记录吗？")) return;
    attempts.splice(idx, 1);
    saveAttempts();
    pushCloudAttempts(true);
    if (document.getElementById("historyModal").classList.contains("open")) openHistoryModal();
    renderSectionNav();
    if (workspaceMode === "review" && reportSubTab === "growth") renderMainPreserveScroll();
  }

  function startFreshAttempt() {
    if (Object.keys(session.answers).length > 0 && !session.submitted) {
      if (!confirm("当前有未交卷的作答进度，确定清空重新开始本卷吗？")) return;
    }
    closeModal("historyModal");
    session = makeFreshSession(currentPaperId);
    saveDraft();
    timerRunning = false;
    workspaceMode = "exam";
    currentTab = "writing";
    updateTimerUI();
    renderSectionNav();
    renderMain();
    showToast("🔄 已开启全新作答记录");
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove("open");
  }

  // --- Firebase Cloud Auth & Exam Sync ---
  function toSafeDocId(rawId) {
    const cleaned = rawId.trim().toLowerCase();
    if (/^[a-z0-9_-]{2,40}$/.test(cleaned)) return cleaned;
    let hex = "u_";
    for (let i = 0; i < cleaned.length; i++) hex += cleaned.charCodeAt(i).toString(16);
    return hex.slice(0, 48);
  }

  async function hashPassword(user, pass) {
    const input = `vs_v1:${user.trim().toLowerCase()}:${pass}`;
    if (global.crypto && global.crypto.subtle && global.TextEncoder) {
      try {
        const buf = await global.crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
      } catch (e) {}
    }
    let h1 = 0xdeadbeef ^ input.length, h2 = 0x41c6ce57 ^ input.length;
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
  }

  function getEffectiveCfg() {
    return {
      projectId: cloudCfg.projectId || DEFAULT_FIREBASE.projectId,
      apiKey: cloudCfg.apiKey || DEFAULT_FIREBASE.apiKey,
      syncId: cloudCfg.syncId || "",
      displayName: cloudCfg.displayName || cloudCfg.syncId || "",
      passHash: cloudCfg.passHash || ""
    };
  }

  function getExamDocUrl(cfg) {
    const docId = encodeURIComponent(`exam_${toSafeDocId(cfg.syncId)}`);
    return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/vocab_users/${docId}?key=${encodeURIComponent(cfg.apiKey)}`;
  }

  function getUserDocUrl(cfg) {
    const docId = encodeURIComponent(toSafeDocId(cfg.syncId));
    return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/vocab_users/${docId}?key=${encodeURIComponent(cfg.apiKey)}`;
  }

  function loadCloudCfg() {
    try {
      const raw = localStorage.getItem(CLOUD_CFG_KEY);
      if (raw) cloudCfg = Object.assign(cloudCfg, JSON.parse(raw));
    } catch (e) {}
    refreshAuthUI();
  }

  function refreshAuthUI() {
    const cfg = getEffectiveCfg();
    const ready = !!(cfg.syncId && cfg.projectId && cfg.apiKey);
    const lbl = document.getElementById("authLabel");
    if (lbl) lbl.textContent = ready ? `${cfg.displayName} · ☁️` : "登录/同步";
    const btn = document.getElementById("btnAuth");
    if (btn) btn.classList.toggle("green", ready);
    const logged = document.getElementById("authLoggedBox");
    const form = document.getElementById("authForm");
    if (logged) logged.style.display = ready ? "block" : "none";
    if (form) form.style.display = ready ? "none" : "block";
    const info = document.getElementById("authLoggedInfo");
    if (info && ready) info.textContent = `当前已登录：${cfg.displayName}（与刷词器共用账号，支持双向云端同步）`;
  }

  function openAuthModal() {
    refreshAuthUI();
    document.getElementById("authStatusMsg").textContent = "";
    document.getElementById("authModal").classList.add("open");
  }

  async function loginCloud() {
    const user = document.getElementById("inpUser").value.trim();
    const pass = document.getElementById("inpPass").value;
    const st = document.getElementById("authStatusMsg");
    if (user.length < 2 || pass.length < 4) { st.textContent = "用户名至少 2 位，密码至少 4 位。"; return; }
    st.textContent = "正在验证账号…";
    const ph = await hashPassword(user, pass);
    const testCfg = Object.assign(getEffectiveCfg(), { syncId: user, displayName: user, passHash: ph });
    try {
      const resp = await fetch(getUserDocUrl(testCfg));
      if (resp.ok) {
        const doc = await resp.json();
        const remoteHash = doc && doc.fields && doc.fields.passHash && doc.fields.passHash.stringValue;
        if (remoteHash && remoteHash !== ph) { st.textContent = "❌ 密码不正确。"; return; }
      }
      cloudCfg = testCfg;
      localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(cloudCfg));
      refreshAuthUI();
      await pullCloudAttempts(false);
      st.textContent = `✅ 登录成功：${user}`;
    } catch (e) {
      st.textContent = `云端连接失败：${e.message}（本机记录仍完整可用）`;
    }
  }

  function logoutCloud() {
    cloudCfg.syncId = "";
    cloudCfg.displayName = "";
    cloudCfg.passHash = "";
    localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(cloudCfg));
    refreshAuthUI();
    showToast("已退出云端账号");
  }

  async function pushCloudAttempts(silent) {
    const cfg = getEffectiveCfg();
    if (!cfg.syncId) return false;
    try {
      const fields = {
        payload: { stringValue: JSON.stringify({ v: 2, attempts: attempts.slice(0, 20) }) },
        displayName: { stringValue: cfg.displayName },
        updatedAt: { integerValue: String(Date.now()) }
      };
      const resp = await fetch(getExamDocUrl(cfg), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields })
      });
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      if (!silent) {
        document.getElementById("authStatusMsg").textContent = `☁️ 已备份 ${attempts.length} 条模考记录至云端`;
        showToast("☁️ 模考记录已云端备份");
      }
      return true;
    } catch (e) {
      if (!silent) document.getElementById("authStatusMsg").textContent = `云端备份失败：${e.message}`;
      return false;
    }
  }

  async function pullCloudAttempts(silent) {
    const cfg = getEffectiveCfg();
    if (!cfg.syncId) return false;
    try {
      const resp = await fetch(getExamDocUrl(cfg));
      if (resp.status === 404) {
        if (attempts.length) await pushCloudAttempts(silent);
        return true;
      }
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      const doc = await resp.json();
      const raw = doc && doc.fields && doc.fields.payload && doc.fields.payload.stringValue;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.attempts)) {
          const byId = new Map();
          [...attempts, ...parsed.attempts].forEach(a => {
            const prev = byId.get(a.id);
            if (!prev || (a.submittedAt || 0) >= (prev.submittedAt || 0)) byId.set(a.id, a);
          });
          attempts = Array.from(byId.values()).sort((x, y) => (y.submittedAt || 0) - (x.submittedAt || 0)).slice(0, 40);
          saveAttempts();
          // Also merge newer cloud aiReports into the active session if same attempt!
          const matchCloud = attempts.find(a => a.id === session.id);
          if (matchCloud && matchCloud.aiReports && Object.keys(matchCloud.aiReports).length > 0) {
            const mergedReports = Object.assign({}, session.aiReports || {});
            let changed = false;
            Object.keys(matchCloud.aiReports).forEach(k => {
              const cRep = matchCloud.aiReports[k];
              const lRep = mergedReports[k];
              if (cRep && (!lRep || (cRep._generatedAt || 0) > (lRep._generatedAt || 0))) {
                mergedReports[k] = cRep;
                changed = true;
              }
            });
            if (changed) {
              session.aiReports = mergedReports;
              if (matchCloud.writingScore != null) session.writingScore = matchCloud.writingScore;
              if (matchCloud.translationScore != null) session.translationScore = matchCloud.translationScore;
              saveDraft();
              if (workspaceMode === "review") renderMainPreserveScroll();
            }
          }
          renderSectionNav();
          if (workspaceMode === "review" && reportSubTab === "growth") renderMainPreserveScroll();
        }
      }
      if (!silent) showToast(`☁️ 已合并云端模考记录（共 ${attempts.length} 条）`);
      return true;
    } catch (e) {
      if (!silent) showToast(`云端拉取失败：${e.message}`);
      return false;
    }
  }

  // --- Paper Switch & Boot ---
  async function onSwitchPaper(paperId) {
    if (focusedQNum) touchQuestion(focusedQNum);
    detachParaObserver();
    hideSelPopover();
    saveDraft();
    currentPaperId = paperId;
    timerRunning = false;
    if (audioObjectUrl) { URL.revokeObjectURL(audioObjectUrl); audioObjectUrl = null; }
    audioDecodedUrl = "";
    if (global.ExamWaveform) global.ExamWaveform.reset();
    document.getElementById("mainRoot").innerHTML = `<div class="card">正在加载 ${escapeHtml(paperId)}…</div>`;
    try {
      currentPaper = await loadPaperScript(paperId);
      audioSrcUrl = getDefaultAudioUrlForPaper(currentPaper);
      session = loadDraftOrNew(paperId);
      if (session.submitted) {
        workspaceMode = "review";
        reportSubTab = "overview";
      } else {
        workspaceMode = "exam";
        currentTab = "writing";
      }
      updateTimerUI();
      renderSectionNav();
      renderMain();
    } catch (e) {
      document.getElementById("mainRoot").innerHTML = `<div class="card" style="color:var(--red-text);">加载失败：${escapeHtml(e.message)}</div>`;
    }
  }

  document.addEventListener("mouseup", (e) => setTimeout(() => handleTextSelection(e), 20));
  document.addEventListener("click", handleDocumentClick);
  document.addEventListener("keydown", (e) => {
    if (e.target && /^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === "Escape") { hideSelPopover(); return; }
    if (!focusedQNum) return;
    if (e.key === "u" || e.key === "U") { toggleConfidence(focusedQNum, "unsure"); showToast(`Q${focusedQNum} 切换「🤔 犹豫」`); }
    else if (e.key === "g" || e.key === "G") { toggleConfidence(focusedQNum, "guess"); showToast(`Q${focusedQNum} 切换「🎲 蒙的」`); }
  });

  Object.assign(global, {
    toggleTheme, toggleDirectionsBox, setWorkspaceMode, openGrowthTab,
    onSwitchPaper, switchTab, toggleExamTimer, submitExam,
    touchQuestion, selectOption, toggleEliminate, toggleConfidence, toggleErrorCause,
    selectBlank, clearActiveBlank, fillBlank, setReviewFilter, scrollToQ,
    onEditorInput, onEditorKeydown,
    applyHighlightAction, removeHighlightById, clearSectionHighlights,
    markSelectedWord, speakSelectedWord, speakWord,
    toggleQuickWordClick, toggleTrainerHardOverlay,
    onPickAudioFile, jumpAudio, setAudioRate,
    waveJumpSentence, waveToggleLoop, waveSetPointA, waveSetPointB, waveClearLoop, jumpToHotspot,
    updateSelfScore, copyAiDiagnosticPrompt,
    openVocabModal, removeVocab, addManualVocab, copyVocabList, syncVocabToTrainer,
    openPaperToolsModal, onImportPaperJson, downloadCurrentPaperJson,
    openHistoryModal, loadAttemptByIdx, deleteAttemptByIdx, startFreshAttempt,
    openAuthModal, loginCloud, logoutCloud, pushCloudAttempts, pullCloudAttempts, closeModal,
    setReportSubTab, setReviewModuleFocus, focusUpgradePair, focusClozeClue,
    quickAddVocabWord, generateModuleReview, generateAllModuleReviews,
    generateDeepDiagnosis, syncDeepDiagTargetsToTrainer,
    __examTestApi: {
      makeFreshSession,
      normalizePaperDirections,
      candidateStems,
      getSession: () => session,
      setSession: (s) => { session = s; },
      setPaper: (p) => { currentPaper = normalizePaperDirections(p); audioSrcUrl = getDefaultAudioUrlForPaper(currentPaper); },
      setAttempts: (arr) => { attempts = arr; },
      renderReport,
      renderListening,
      renderReadingA,
      renderReadingB,
      renderReadingC,
      renderWriting,
      renderTranslation,
      renderHighlightScopeInner
    }
  });

  async function init() {
    loadSavedTheme();
    loadCustomPapers();
    refreshPaperSelect();
    const params = new URLSearchParams(location.search);
    const reqPaper = params.get("paper");
    if (reqPaper && getAllPapersMeta().some(p => p.id === reqPaper)) {
      currentPaperId = reqPaper;
      refreshPaperSelect();
    }
    loadAttempts();
    loadCloudCfg();
    await onSwitchPaper(currentPaperId);
    if (getEffectiveCfg().syncId) pullCloudAttempts(true);
    // Only lazy-load 424KB CET-6 vocab book when user actually has marked words on report view
    if (workspaceMode === "review" && session.vocab && session.vocab.length > 0) {
      ensureCet6Index().then(() => { if (workspaceMode === "review") renderMainPreserveScroll(); });
    }
  }

  if (!global.__DISABLE_EXAM_AUTOBOOT__) init();
})(window);
