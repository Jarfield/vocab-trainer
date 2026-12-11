/* Phase-2 Digitized Exam App: Generalized JSON Papers, Paragraph Re-read Telemetry,
   Waveform Integration, Cross-Paper Growth & Bidirectional Vocab-Trainer Sync */
(function (global) {
  "use strict";

  const BUILTIN_PAPERS = [
    { id: "cet6_2026_06_1", label: "2026年6月六级真题（第1套）" },
    { id: "cet6_2025_12_1", label: "2025年12月六级真题（第1套）" },
    { id: "cet6_2025_06_1", label: "2025年6月六级真题（第1套）" },
    { id: "cet6_2024_12_1", label: "2024年12月六级真题（第1套）" }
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

  global.__CET6_EXAMS__ = global.__CET6_EXAMS__ || {};

  let customPapers = []; // [{ id, label, data }]
  let currentPaperId = BUILTIN_PAPERS[0].id;
  let currentPaper = null;
  let currentTab = "writing"; // section id | "report" | "growth"
  let activeBlankNum = 26;
  let focusedQNum = null;
  let reviewFilter = "all";
  let quickWordClickMode = false;
  let showTrainerHardOverlay = false;

  // Live timer & local audio
  let timerRunning = false;
  let tickInterval = null;
  let lastQFocusTs = 0;
  let audioObjectUrl = null;
  let audioEl = null;
  let lastAudioTime = 0;
  let manualMarkA = null;
  let lastWritingKeyTs = 0;
  let lastTransKeyTs = 0;
  let pendingSelection = { text: "", context: "", source: "" };
  let cloudCfg = { projectId: "", apiKey: "", syncId: "", displayName: "", passHash: "" };
  let attempts = [];
  let toastTimer = null;

  // Paragraph re-read IntersectionObserver state
  let paraObserver = null;
  const visibleParas = new Map(); // key -> enteredTs

  // Cached CET-6 vocab lookup for bidirectional awareness
  let cet6WordIndex = null; // lowerWord -> [cardIds]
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
      paraTelemetry: {}, // key -> { label, section, visits, dwellMs }
      audioReplays: [],
      audioBuckets: {},  // 2-sec bucket index -> play count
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
    toastTimer = setTimeout(() => { el.style.display = "none"; }, 2800);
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
          arr.forEach(cp => { if (cp && cp.id && cp.data) global.__CET6_EXAMS__[cp.id] = cp.data; });
        }
      }
    } catch (e) {}
  }

  function saveCustomPapers() {
    try { localStorage.setItem(CUSTOM_PAPERS_KEY, JSON.stringify(customPapers)); } catch (e) {}
  }

  function loadPaperScript(paperId) {
    return new Promise((resolve, reject) => {
      if (global.__CET6_EXAMS__[paperId]) return resolve(global.__CET6_EXAMS__[paperId]);
      const s = document.createElement("script");
      s.src = `exams/${paperId}.js`;
      s.onload = () => {
        if (global.__CET6_EXAMS__[paperId]) resolve(global.__CET6_EXAMS__[paperId]);
        else reject(new Error("题库加载失败"));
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
      if (hardIds.has(c.id) && word.length >= 3) {
        hardSet.add(word);
      }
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
      if (anyKnown && !anyHard) audit[lw] = "known"; // False-known / regression word!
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
        const obj = JSON.parse(String(reader.result || ""));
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
          return Object.assign(makeFreshSession(paperId), parsed);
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

  // --- Paragraph Re-read Telemetry (IntersectionObserver) ---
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

  // --- Question Focus & Objective Actions ---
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
    touchQuestion(qNum);
    const key = String(qNum);
    if (session.answers[key] === letter) return;
    session.answers[key] = letter;
    if (!Array.isArray(session.history[key])) session.history[key] = [];
    const aSec = (qNum <= 25 && audioEl && !isNaN(audioEl.currentTime)) ? Number(audioEl.currentTime.toFixed(1)) : null;
    session.history[key].push({ ans: letter, ts: Date.now(), audioSec: aSec });
    if (Array.isArray(session.eliminated[key])) {
      session.eliminated[key] = session.eliminated[key].filter(x => x !== letter);
    }
    saveDraft();
    renderSectionNav();
    renderMain();
  }

  function toggleEliminate(qNum, letter, evt) {
    if (evt) { evt.preventDefault(); evt.stopPropagation(); }
    if (session.submitted) return;
    touchQuestion(qNum);
    const key = String(qNum);
    const arr = Array.isArray(session.eliminated[key]) ? session.eliminated[key] : [];
    session.eliminated[key] = arr.includes(letter) ? arr.filter(x => x !== letter) : [...arr, letter];
    saveDraft();
    renderMain();
  }

  function toggleConfidence(qNum, level, evt) {
    if (evt) evt.stopPropagation();
    const key = String(qNum);
    session.confidence[key] = (session.confidence[key] === level) ? "sure" : level;
    saveDraft();
    if (session.submitted) persistCurrentIntoAttempts();
    renderMain();
  }

  function toggleErrorCause(qNum, cause) {
    const key = String(qNum);
    const arr = Array.isArray(session.causes[key]) ? session.causes[key] : [];
    session.causes[key] = arr.includes(cause) ? arr.filter(x => x !== cause) : [...arr, cause];
    saveDraft();
    persistCurrentIntoAttempts();
    renderMain();
  }

  function selectBlank(num) {
    activeBlankNum = num;
    touchQuestion(num);
    renderMain();
  }

  function setReviewFilter(f) {
    reviewFilter = f;
    renderMain();
  }

  function fillBlank(wordLetter) {
    if (session.submitted) return;
    selectOption(activeBlankNum, wordLetter);
    for (let n = activeBlankNum + 1; n <= 35; n++) {
      if (!session.answers[String(n)]) { activeBlankNum = n; renderMain(); return; }
    }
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
      if (wc) wc.textContent = countEnglishWords(text);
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

  // --- Highlighted Vocab & Trainer Hard-Word Overlay ---
  function highlightPassageText(rawText) {
    const markedSet = new Set((session.vocab || []).map(v => v.word.toLowerCase()));
    const safe = escapeHtml(rawText);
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

  function handlePassageClick(e) {
    const hl = e.target.closest("mark.vocab-hl");
    if (hl) {
      speakWord(hl.getAttribute("data-w") || hl.textContent);
      return;
    }
    if (!quickWordClickMode) return;
    const cw = e.target.closest(".click-word");
    if (!cw) return;
    e.stopPropagation();
    const w = (cw.getAttribute("data-w") || cw.textContent || "").trim();
    if (w.length < 2) return;
    const block = cw.closest(".passage-p, .q-card, .directions") || cw;
    const srcEl = cw.closest("[data-source]");
    addWordToSessionVocab(w, (block.textContent || "").trim().slice(0, 140), srcEl ? srcEl.getAttribute("data-source") : currentTab);
  }

  function addWordToSessionVocab(word, context, source) {
    if (!session.vocab.some(v => v.word.toLowerCase() === word.toLowerCase())) {
      session.vocab.push({ word, context, source, ts: Date.now() });
      saveDraft();
      if (session.submitted) persistCurrentIntoAttempts();
      document.getElementById("vocabCnt").textContent = session.vocab.length;
      showToast(`🔖 已标生词：${word}`);
      renderMain();
    } else {
      showToast(`「${word}」已在生词本中`);
    }
  }

  function handleTextSelection() {
    const sel = global.getSelection();
    const pop = document.getElementById("selPopover");
    if (!pop) return;
    if (!sel || sel.isCollapsed) { pop.style.display = "none"; return; }
    const txt = sel.toString().trim();
    if (!txt || txt.length > 48 || !/[A-Za-z]{2,}/.test(txt)) { pop.style.display = "none"; return; }
    const node = sel.anchorNode;
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || el.closest("textarea, input, .modal-box, .topbar")) { pop.style.display = "none"; return; }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect.width && !rect.height) { pop.style.display = "none"; return; }
    const cleanWord = txt.replace(/^[^A-Za-z]+|[^A-Za-z'-]+$/g, "");
    if (cleanWord.length < 2) { pop.style.display = "none"; return; }
    const blockText = (el.closest(".passage-p, .q-card, .directions") || el).textContent || "";
    const sourceEl = el.closest("[data-source]");
    pendingSelection = {
      text: cleanWord,
      context: blockText.trim().slice(0, 140),
      source: sourceEl ? sourceEl.getAttribute("data-source") : currentTab
    };
    pop.style.left = `${Math.max(12, Math.min(global.innerWidth - 180, rect.left + rect.width / 2 - 75))}px`;
    pop.style.top = `${Math.max(12, rect.top - 42)}px`;
    pop.style.display = "inline-flex";
  }

  function markSelectedWord() {
    document.getElementById("selPopover").style.display = "none";
    if (!pendingSelection.text) return;
    addWordToSessionVocab(pendingSelection.text, pendingSelection.context, pendingSelection.source);
    global.getSelection().removeAllRanges();
  }

  function speakWord(w) {
    if (!w) return;
    try {
      const a = new Audio(`https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(w)}&type=2`);
      a.play().catch(() => {});
    } catch (e) {}
  }

  function speakSelectedWord() {
    if (pendingSelection.text) speakWord(pendingSelection.text);
  }

  function toggleQuickWordClick() {
    quickWordClickMode = !quickWordClickMode;
    showToast(quickWordClickMode ? "🖊️ 已开启「单击英文词即标生词」模式" : "已切回普通划选模式");
    renderMain();
  }

  async function toggleTrainerHardOverlay() {
    showTrainerHardOverlay = !showTrainerHardOverlay;
    if (showTrainerHardOverlay) {
      await ensureCet6Index();
      showToast(`🔗 已联动高亮刷词器不熟词（${trainerHardWordsSet.size} 词）`);
    } else {
      showToast("已关闭刷词器不熟词联动高亮");
    }
    renderMain();
  }

  // --- Audio & Waveform Binding ---
  function onPickAudioFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
    audioObjectUrl = URL.createObjectURL(file);
    session._audioName = file.name;
    manualMarkA = null;
    showToast(`🎧 已加载本地音频：${file.name}，正在本地解码波形…`);
    if (global.ExamWaveform) {
      global.ExamWaveform.decodeFile(file, () => {
        if (currentTab === "listening") renderMain();
      });
    }
    renderMain();
  }

  function getListeningPins() {
    if (!currentPaper) return [];
    const pins = [];
    for (let n = 1; n <= 25; n++) {
      const h = session.history[String(n)];
      if (h && h.length && h[h.length - 1].audioSec != null) {
        pins.push({
          num: n,
          audioSec: h[h.length - 1].audioSec,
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
    renderMain();
  }

  function waveSetPointA() {
    if (!audioEl) return;
    manualMarkA = audioEl.currentTime || 0;
    showToast(`📍 已设起点 A：${fmtSec(manualMarkA)}（再点「设B点」开启区间循环）`);
  }

  function waveSetPointB() {
    if (!audioEl || !global.ExamWaveform) return;
    if (manualMarkA == null) { showToast("请先点「设A点」"); return; }
    const b = audioEl.currentTime || 0;
    if (b <= manualMarkA + 0.5) { showToast("B 点需要晚于 A 点至少 0.5 秒"); return; }
    global.ExamWaveform.setCustomLoop(manualMarkA, b, audioEl);
    showToast(`🔁 已开启 A–B 精听循环 (${fmtSec(manualMarkA)}–${fmtSec(b)})`);
    renderMain();
  }

  function waveClearLoop() {
    manualMarkA = null;
    if (global.ExamWaveform) global.ExamWaveform.clearLoop();
    showToast("已清除 A–B 循环");
    renderMain();
  }

  function jumpToHotspot(startSec, endSec) {
    currentTab = "listening";
    renderSectionNav();
    renderMain();
    setTimeout(() => {
      if (audioEl && global.ExamWaveform) {
        global.ExamWaveform.setCustomLoop(startSec, endSec, audioEl);
        showToast(`🔥 已定位并循环热点片段 ${fmtSec(startSec)}–${fmtSec(endSec)}`);
      } else {
        showToast("请先在听力页加载本地 MP3 音频即可直接循环该热点");
      }
    }, 80);
  }

  // --- Submit & Persist ---
  function submitExam() {
    if (session.submitted) {
      currentTab = "report";
      renderSectionNav();
      renderMain();
      return;
    }
    const answered = Object.keys(session.answers).length;
    if (answered < 55) {
      if (!confirm(`当前客观题已作答 ${answered}/55 题，确定立刻交卷并生成诊断报告吗？`)) return;
    }
    if (focusedQNum) touchQuestion(focusedQNum);
    flushVisibleParagraphs();
    timerRunning = false;
    session.submitted = true;
    session.submittedAt = Date.now();
    saveDraft();
    persistCurrentIntoAttempts();
    pushCloudAttempts(true);
    ensureCet6Index().then(() => { if (currentTab === "report") renderMain(); });
    currentTab = "report";
    updateTimerUI();
    renderSectionNav();
    renderMain();
    showToast("🏁 已交卷！二期多维诊断报告已生成");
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

  // --- Rendering ---
  function renderSectionNav() {
    const nav = document.getElementById("sectionNav");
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
    let html = SECTIONS.map(s => `
      <button class="sec-tab ${currentTab === s.id ? "active" : ""}" onclick="switchTab('${s.id}')">
        <span>${s.label}</span>
        <span class="sub-badge">${badgeFor(s.id)} · ${fmtSec(session.sectionSec[s.id] || 0)}</span>
      </button>
    `).join("");
    if (session.submitted) {
      html += `<button class="sec-tab report-tab ${currentTab === "report" ? "active" : ""}" onclick="switchTab('report')">📊 本卷诊断</button>`;
    }
    html += `<button class="sec-tab growth-tab ${currentTab === "growth" ? "active" : ""}" onclick="switchTab('growth')">📈 跨卷成长 (${attempts.filter(a => a.submitted).length})</button>`;
    nav.innerHTML = html;
    document.getElementById("btnSubmitExam").textContent = session.submitted ? "📊 本卷诊断" : "✅ 交卷诊断";
    document.getElementById("vocabCnt").textContent = session.vocab.length;
  }

  function switchTab(tabId) {
    detachParaObserver();
    currentTab = tabId;
    renderSectionNav();
    renderMain();
    global.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderConfButtons(qNum) {
    const c = session.confidence[String(qNum)] || "sure";
    return `
      <div class="conf-group">
        <button class="conf-btn ${c === "unsure" ? "active-unsure" : ""}" onclick="toggleConfidence(${qNum},'unsure',event)" title="标记犹豫（快捷键 U）">🤔 犹豫</button>
        <button class="conf-btn ${c === "guess" ? "active-guess" : ""}" onclick="toggleConfidence(${qNum},'guess',event)" title="标记蒙的（快捷键 G）">🎲 蒙的</button>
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

    let statusChip = "";
    if (isRight && conf === "sure") statusChip = `<span class="tag-chip good">🟢 稳对</span>`;
    else if (isRight && conf !== "sure") statusChip = `<span class="tag-chip warn">🟠 蒙对/犹豫对（高危假会）</span>`;
    else if (!isRight && conf === "sure") statusChip = `<span class="tag-chip bad">🔴 自信做错（高危盲区）</span>`;
    else statusChip = `<span class="tag-chip bad">🟡 犹豫/蒙错</span>`;

    let flipChip = "";
    if (hist.length >= 2) {
      const chain = hist.map(h => h.ans).join(" → ");
      const ruined = hist[0].ans === correct && chosen !== correct;
      const fixed = hist[0].ans !== correct && chosen === correct;
      flipChip = `<span class="tag-chip ${ruined ? "bad" : fixed ? "good" : "warn"}">🔄 改选: ${chain}${ruined ? "（一改就错！）" : fixed ? "（改对了）" : ""}</span>`;
    }
    const elimChip = elim.length ? `<span class="tag-chip info">✕ 已排除: ${elim.join(",")}</span>` : "";
    const audioMark = (qNum <= 25 && hist.length && hist[hist.length - 1].audioSec != null)
      ? `<span class="tag-chip info" style="cursor:pointer;" onclick="jumpToHotspot(${Math.max(0, hist[hist.length - 1].audioSec - 8)}, ${hist[hist.length - 1].audioSec + 3})">🎧 音频 ${fmtSec(hist[hist.length - 1].audioSec)}（点此精听）</span>` : "";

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
          <span class="tag-chip">你的答案: <b>${chosen}</b> ｜ 正确答案: <b style="color:#86efac;">${correct}</b></span>
          ${flipChip}${elimChip}${audioMark}
          ${dwell > 0 ? `<span class="tag-chip">⏱ ${dwell}s</span>` : ""}
        </div>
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
        <div class="${cls}" data-source="${sourceTag}"
             onclick="selectOption(${qNum},'${L}')"
             oncontextmenu="toggleEliminate(${qNum},'${L}',event)">
          <span class="opt-key">${L}</span>
          <span class="opt-text">${highlightPassageText(options[L] || "")}</span>
          ${!session.submitted ? `<button class="opt-elim-btn" title="划掉排除此项（也可右键点击）" onclick="toggleEliminate(${qNum},'${L}',event)">✕</button>` : ""}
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
      dots += `<button class="${cls}" onclick="scrollToQ(${n})">${n}</button>`;
    }
    return `<div class="q-map">${dots}</div>`;
  }

  function renderReadingToolbar(progressText) {
    return `
      <div class="hint-bar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button class="pill-btn ${quickWordClickMode ? "amber" : "ghost"}" style="padding:3px 9px;" onclick="toggleQuickWordClick()">
            🖊️ ${quickWordClickMode ? "单击划词：开" : "单击划词：关"}
          </button>
          <button class="pill-btn ${showTrainerHardOverlay ? "purple" : "ghost"}" style="padding:3px 9px;" onclick="toggleTrainerHardOverlay()">
            🔗 ${showTrainerHardOverlay ? "刷词器不熟词高亮：开" : "联动高亮刷词器不熟词"}
          </button>
          <span>系统正静默记录段落回看次数与停留时长</span>
        </div>
        <span>${progressText}</span>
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
    if (num <= 25 && currentTab !== "listening") { currentTab = "listening"; renderSectionNav(); renderMain(); }
    else if (num >= 26 && num <= 35 && currentTab !== "readingA") { currentTab = "readingA"; activeBlankNum = num; renderSectionNav(); renderMain(); }
    else if (num >= 36 && num <= 45 && currentTab !== "readingB") { currentTab = "readingB"; renderSectionNav(); renderMain(); }
    else if (num >= 46 && num <= 55 && currentTab !== "readingC") { currentTab = "readingC"; renderSectionNav(); renderMain(); }
    setTimeout(() => {
      const el = document.getElementById(`qcard_${num}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  }

  // --- Section Views ---
  function renderWriting() {
    const w = currentPaper.writing;
    const wc = countEnglishWords(session.writingText);
    return `
      <div class="card">
        <div class="card-head">
          <div class="card-title">✍️ Part I · Writing（建议 30 分钟）</div>
          <span class="no-spell-badge">🚫 已禁用浏览器拼写自动纠错（真实暴露拼写盲区）</span>
        </div>
        <div class="directions" data-source="Writing">${highlightPassageText(w.directions)}</div>
        <textarea class="essay-area" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off"
          placeholder="在此作答（请按题目要求以给定首句开头，目标 150–200 词）..."
          oninput="onEditorInput('writing', this)"
          onkeydown="onEditorKeydown('writing', event)"
          ${session.submitted ? "readonly" : ""}>${escapeHtml(session.writingText)}</textarea>
        <div class="editor-meta">
          <span>当前词数：<b id="writingWc" style="color:${wc >= 150 && wc <= 220 ? "#86efac" : "#fde68a"};">${wc}</b> 词（要求 150–200 词）</span>
          <span>回删：<b>${session.writingBackspaces}</b> 次 ｜ >5s 停顿：<b>${session.writingPauses.length}</b> 次 ｜ 已用时：<b>${fmtSec(session.sectionSec.writing)}</b></span>
        </div>
        ${session.submitted && w.sample ? `<div class="sample-box"><b>📘 高分参考范文：</b>\n\n${escapeHtml(w.sample)}</div>` : ""}
      </div>
    `;
  }

  function renderListening() {
    const groups = currentPaper.listening.groups;
    const wf = global.ExamWaveform && global.ExamWaveform.state;
    const audioHint = session._audioName
      ? `当前音频：<b>${escapeHtml(session._audioName)}</b>`
      : `选择本地 MP3（如 <code>${escapeHtml(currentPaper.audioFile)}</code>），自动生成可交互波形、静音断句与重播热力图（纯本地内存解码，绝不上传）`;

    let html = `
      <div class="audio-bar">
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;width:100%;">
          <label class="audio-drop">
            📂 加载本地 MP3
            <input type="file" accept="audio/*" style="display:none;" onchange="onPickAudioFile(this)">
          </label>
          ${audioObjectUrl ? `
            <audio id="listeningAudio" controls src="${audioObjectUrl}"></audio>
            <select class="paper-select" style="padding:4px 8px;font-size:0.76rem;" onchange="setAudioRate(this.value)">
              <option value="0.8">0.8x 精听</option>
              <option value="1" selected>1.0x 原速</option>
              <option value="1.15">1.15x 强化</option>
            </select>
          ` : `<div class="audio-meta">${audioHint}</div>`}
        </div>
        ${audioObjectUrl ? `
          <div style="width:100%;">
            <canvas id="waveCanvas" class="wave-canvas"></canvas>
            <div class="wave-controls">
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                <button class="pill-btn ghost" style="padding:3px 9px;" onclick="waveJumpSentence(-1)">⏮ 上一句</button>
                <button class="pill-btn ghost" style="padding:3px 9px;" onclick="waveJumpSentence(1)">⏭ 下一句</button>
                <button class="pill-btn ${wf && wf.loopActive ? "purple" : "ghost"}" style="padding:3px 9px;" onclick="waveToggleLoop()">🔁 单句循环</button>
                <button class="pill-btn ghost" style="padding:3px 9px;" onclick="waveSetPointA()">📍 设A点</button>
                <button class="pill-btn ghost" style="padding:3px 9px;" onclick="waveSetPointB()">📍 设B点</button>
                ${wf && wf.loopActive ? `<button class="pill-btn red" style="padding:3px 9px;" onclick="waveClearLoop()">✕ 停循环</button>` : ""}
                <button class="pill-btn ghost" style="padding:3px 8px;" onclick="jumpAudio(-5)">-5s</button>
                <button class="pill-btn ghost" style="padding:3px 8px;" onclick="jumpAudio(5)">+5s</button>
              </div>
              <span id="waveStatusText" style="font-size:0.76rem;color:var(--muted);">点击波形任意位置跳转 · 橙红区为高频重播热点</span>
            </div>
          </div>
        ` : ""}
      </div>
      ${renderReadingToolbar(`听力进度：<b>${Object.keys(session.answers).filter(n => Number(n) <= 25).length}/25</b>`)}
      ${renderQuickMap(1, 25)}
    `;

    groups.forEach(g => {
      html += `<div class="card">`;
      html += `<div class="card-head"><div class="card-title">🎧 ${escapeHtml(g.label)} <span class="tag-chip info">${g.range}</span></div></div>`;
      if (g.directions) html += `<div class="directions">${escapeHtml(g.directions)}</div>`;
      html += `<p style="font-size:0.84rem;color:var(--muted);margin-bottom:10px;font-style:italic;">${escapeHtml(g.prompt)}</p>`;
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

    const renderParaWithBlanks = (p) => p.split(/(___\d{2}___)/g).map(part => {
      const m = part.match(/^___(\d{2})___$/);
      if (!m) return highlightPassageText(part);
      const num = Number(m[1]);
      const chosen = session.answers[String(num)];
      const word = chosen ? secA.wordBank[chosen] : "";
      let cls = "blank-slot";
      if (session.submitted) cls += chosen === currentPaper.answers[String(num)] ? " rev-right" : " rev-wrong";
      else if (activeBlankNum === num) cls += " active-blank";
      else if (chosen) cls += " filled";
      return `<span class="${cls}" id="qcard_${num}" onclick="selectBlank(${num})">${num}${chosen ? ` · ${chosen}) ${escapeHtml(word)}` : " · ____"}</span>`;
    }).join("");

    const bankHtml = Object.entries(secA.wordBank).map(([L, word]) => {
      const used = usedLetters.has(L);
      const elim = (session.eliminated[String(activeBlankNum)] || []).includes(L);
      return `
        <div class="wb-chip ${used ? "used" : ""} ${elim ? "eliminated" : ""}" data-source="选词词库"
             onclick="fillBlank('${L}')" oncontextmenu="toggleEliminate(${activeBlankNum},'${L}',event)">
          <span><b>${L})</b> ${highlightPassageText(word)}</span>
          ${used ? `<span style="font-size:0.7rem;color:var(--muted);">已用</span>` : ""}
        </div>
      `;
    }).join("");

    let blankControls = "";
    for (let n = 26; n <= 35; n++) {
      const k = String(n);
      const chosen = session.answers[k];
      blankControls += `
        <div class="q-card ${qCardReviewClass(n)}" style="padding:9px 12px;" onclick="selectBlank(${n})">
          <div class="q-head" style="margin-bottom:${session.submitted ? "6px" : "0"};align-items:center;">
            <div class="q-num-wrap" style="align-items:center;">
              <span class="q-num">${n}</span>
              <span style="font-size:0.86rem;font-weight:700;color:${chosen ? "#e2e8f0" : "var(--muted)"};">
                ${chosen ? `${chosen}) ${escapeHtml(secA.wordBank[chosen] || "")}` : "点左侧词库填入"}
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
      <div class="split-pane">
        <div class="card pane-scroll">
          <div class="card-head"><div class="card-title">📄 Part III · Section A 选词填空</div></div>
          <div class="directions">${escapeHtml(secA.directions)}</div>
          ${secA.paragraphs.map((p, idx) => `
            <p class="passage-p" data-source="选词填空" data-para-key="secA_p${idx + 1}" data-para-label="选词填空 第${idx + 1}段" data-para-sec="readingA">
              ${renderParaWithBlanks(p)}${paraTelemetryBadge(`secA_p${idx + 1}`)}
            </p>
          `).join("")}
          <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
            <div style="font-size:0.84rem;font-weight:700;color:var(--accent);">Word Bank（点击填入第 ${activeBlankNum} 空 · 右键排除）</div>
            <div class="word-bank-grid">${bankHtml}</div>
          </div>
        </div>
        <div class="pane-scroll">${blankControls}</div>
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
        return `<button class="${cls}" onclick="selectOption(${st.num},'${L}')" oncontextmenu="toggleEliminate(${st.num},'${L}',event)">${L}</button>`;
      }).join("");
      return `
        <div class="q-card ${qCardReviewClass(st.num)}" id="qcard_${st.num}" onclick="touchQuestion(${st.num})">
          <div class="q-head">
            <div class="q-num-wrap">
              <span class="q-num">${st.num}</span>
              <div class="q-stem" data-source="匹配 Q${st.num}">${highlightPassageText(st.text)}</div>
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
      <div class="split-pane">
        <div class="card pane-scroll">
          <div class="card-head"><div class="card-title">📑 Part III · Section B 长篇匹配</div></div>
          <div class="directions">${escapeHtml(secB.directions)}</div>
          <div class="passage-title" data-source="长篇匹配">${highlightPassageText(secB.title)}</div>
          ${secB.paragraphs.map(p => `
            <p class="passage-p" data-source="匹配段 ${p.label}" data-para-key="secB_${p.label}" data-para-label="长篇匹配 段${p.label}" data-para-sec="readingB">
              <span class="para-label">${p.label}</span>${highlightPassageText(p.text)}${paraTelemetryBadge(`secB_${p.label}`)}
            </p>
          `).join("")}
        </div>
        <div class="pane-scroll">${stmtsHtml}</div>
      </div>
    `;
  }

  function renderReadingC() {
    const secC = currentPaper.reading.sectionC;
    let html = `
      ${renderReadingToolbar(`仔细阅读进度：<b>${Object.keys(session.answers).filter(n => Number(n) >= 46 && Number(n) <= 55).length}/10</b>（每题 14.2 分）`)}
      ${renderQuickMap(46, 55)}
    `;
    secC.passages.forEach((p, pIdx) => {
      const qsHtml = p.questions.map(q => `
        <div class="q-card ${qCardReviewClass(q.num)}" id="qcard_${q.num}" onclick="touchQuestion(${q.num})">
          <div class="q-head">
            <div class="q-num-wrap">
              <span class="q-num">${q.num}</span>
              <div class="q-stem" data-source="${p.label} Q${q.num}">${highlightPassageText(q.stem)}</div>
            </div>
            ${renderConfButtons(q.num)}
          </div>
          ${renderOptionRows(q.num, q.options, `${p.label} Q${q.num}`)}
          ${renderReviewStrip(q.num)}
        </div>
      `).join("");
      html += `
        <div class="split-pane" style="margin-bottom:18px;">
          <div class="card pane-scroll">
            <div class="card-head">
              <div class="card-title">📖 ${escapeHtml(p.label)} <span class="tag-chip info">${p.range}</span></div>
            </div>
            ${p.paragraphs.map((para, idx) => `
              <p class="passage-p" data-source="${p.label}" data-para-key="secC_p${pIdx + 1}_${idx + 1}" data-para-label="${p.label} 第${idx + 1}段" data-para-sec="readingC">
                ${highlightPassageText(para)}${paraTelemetryBadge(`secC_p${pIdx + 1}_${idx + 1}`)}
              </p>
            `).join("")}
          </div>
          <div class="pane-scroll">${qsHtml}</div>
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
          <div class="card-title">🌏 Part IV · Translation（建议 25 分钟）</div>
          <span class="no-spell-badge">🚫 已禁用浏览器拼写自动纠错</span>
        </div>
        <div class="directions">${escapeHtml(t.directions)}</div>
        <div style="background:rgba(15,23,42,0.75);border:1px solid var(--border);border-radius:11px;padding:14px 16px;font-size:1rem;line-height:1.9;margin-bottom:14px;color:#f1f5f9;">
          ${escapeHtml(t.passage)}
        </div>
        <textarea class="essay-area" spellcheck="false" autocorrect="off" autocapitalize="off" autocomplete="off"
          placeholder="在此输入英文译文..."
          oninput="onEditorInput('translation', this)"
          onkeydown="onEditorKeydown('translation', event)"
          ${session.submitted ? "readonly" : ""}>${escapeHtml(session.translationText)}</textarea>
        <div class="editor-meta">
          <span>译文字数：<b id="transWc">${wc}</b> 词</span>
          <span>回删：<b>${session.translationBackspaces}</b> 次 ｜ >5s 停顿：<b>${session.translationPauses.length}</b> 次 ｜ 已用时：<b>${fmtSec(session.sectionSec.translation)}</b></span>
        </div>
        ${session.submitted && t.sample ? `<div class="sample-box"><b>📘 高配参考译文：</b>\n\n${escapeHtml(t.sample)}</div>` : ""}
      </div>
    `;
  }

  function renderReport() {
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

    // Paragraph re-read heatmap card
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

    // Listening replay hotspots + timeline
    const hotspotsHtml = a.audioHotspots.length ? `
      <div style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--border);">
        <div style="font-size:0.83rem;font-weight:700;margin-bottom:6px;">🔥 精听高频重播热点（点任意标签直接循环精听）：</div>
        <div class="q-pill-list">
          ${a.audioHotspots.map(h => `
            <button class="q-jump" style="border-color:var(--amber);color:#fde68a;" onclick="jumpToHotspot(${h.start},${h.end})">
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

    // Bidirectional false-known words alert
    const falseKnownHtml = falseKnownWords.length ? `
      <div class="card" style="border-color:rgba(245,158,11,0.6);background:rgba(245,158,11,0.06);">
        <div class="card-head">
          <div class="card-title" style="color:#fde68a;">⚠️ 双向闭环预警：发现 ${falseKnownWords.length} 个「假熟 / 熟词僻义回归词」</div>
          <button class="pill-btn amber" onclick="syncVocabToTrainer(true)">↩ 全部打回刷词器重练（本地+云端）</button>
        </div>
        <p style="font-size:0.82rem;color:#fef3c7;margin-bottom:8px;">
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
            <span style="color:var(--muted);margin-left:8px;">正解 <b style="color:#86efac;">${f.correct}</b></span>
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
      if (reviewFilter === "flipped") return d.hist.length >= 2;
      return true;
    });

    const pauseList = (arr) => arr.length
      ? arr.slice(-6).map(p => `<div style="font-size:0.79rem;color:#fde68a;margin-top:4px;">⏸ 停顿 ${p.sec}s：<code>...${escapeHtml(p.snippet)}</code></div>`).join("")
      : `<div style="font-size:0.79rem;color:var(--muted);margin-top:4px;">未检测到 >5s 长停顿</div>`;

    return `
      <div class="card">
        <div class="card-head">
          <div class="card-title">📊 ${escapeHtml(currentPaper.title)} · 多维过程诊断报告</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="pill-btn green" onclick="copyAiDiagnosticPrompt()">🤖 复制 AI 深度复盘报告</button>
            <button class="pill-btn amber" onclick="openVocabModal()">📤 双向同步生词 (${session.vocab.length})</button>
            <button class="pill-btn purple" onclick="switchTab('growth')">📈 看跨卷成长曲线</button>
            <button class="pill-btn ghost" onclick="startFreshAttempt()">🔄 重考本卷</button>
          </div>
        </div>
        <div class="kpi-grid">
          <div class="kpi-box">
            <div class="kpi-label">预估总分（710分制）</div>
            <div class="kpi-val" style="color:${a.total710 >= 550 ? "#86efac" : a.total710 >= 425 ? "#38bdf8" : "#fca5a5"};">${a.total710}</div>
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
        <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center;background:rgba(15,23,42,0.55);padding:10px 14px;border-radius:10px;border:1px solid var(--border);font-size:0.82rem;">
          <label>✍️ 写作自评（0–15）：<input type="range" min="0" max="15" value="${session.writingScore}" oninput="updateSelfScore('writing',this.value)"> <b>${session.writingScore}</b></label>
          <label>🌏 翻译自评（0–15）：<input type="range" min="0" max="15" value="${session.translationScore}" oninput="updateSelfScore('translation',this.value)"> <b>${session.translationScore}</b></label>
        </div>
      </div>

      ${falseKnownHtml}

      <div class="card">
        <div class="card-head">
          <div class="card-title">🎯 2×2 信心 × 正确率诊断矩阵</div>
          <span style="font-size:0.78rem;color:var(--muted);">点击任意题号直接跳回原题面复盘并一键打错因标签</span>
        </div>
        <div class="matrix-grid">
          <div class="matrix-cell c-blind">
            <div class="matrix-head"><span class="matrix-title" style="color:#fca5a5;">🔴 自信做错（高危盲区）</span><span class="matrix-cnt" style="color:#fca5a5;">${a.matrix.blind.length} 题</span></div>
            <div style="font-size:0.78rem;color:#fecaca;">优先级 #1：以为稳了却错了（干扰项陷阱 / 熟词僻义）。</div>
            <div class="q-pill-list">${jumpPills(a.matrix.blind)}</div>
          </div>
          <div class="matrix-cell c-lucky">
            <div class="matrix-head"><span class="matrix-title" style="color:#fde68a;">🟠 蒙对 / 犹豫对（高危假会）</span><span class="matrix-cnt" style="color:#fde68a;">${a.matrix.lucky.length} 题</span></div>
            <div style="font-size:0.78rem;color:#fef3c7;">优先级 #2：线下一定会漏掉的隐患，必须逐题复查！</div>
            <div class="q-pill-list">${jumpPills(a.matrix.lucky)}</div>
          </div>
          <div class="matrix-cell c-gap">
            <div class="matrix-head"><span class="matrix-title" style="color:#e9d5ff;">🟡 犹豫 / 蒙错（能力缺口）</span><span class="matrix-cnt" style="color:#e9d5ff;">${a.matrix.gap.length} 题</span></div>
            <div style="font-size:0.78rem;color:#f3e8ff;">生词、长难句或听觉辨音不足。</div>
            <div class="q-pill-list">${jumpPills(a.matrix.gap)}</div>
          </div>
          <div class="matrix-cell c-solid">
            <div class="matrix-head"><span class="matrix-title" style="color:#86efac;">🟢 稳对（已掌握）</span><span class="matrix-cnt" style="color:#86efac;">${a.matrix.solid.length} 题</span></div>
            <div style="font-size:0.78rem;color:#dcfce7;">有把握且答对，可直接跳过。</div>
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
              Q${d.num} ${d.chosen || "-"}/${d.correct}${d.hist.length >= 2 ? " 🔄" : ""}${d.conf !== "sure" ? (d.conf === "guess" ? " 🎲" : " 🤔") : ""}
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }

  function updateSelfScore(kind, val) {
    if (kind === "writing") session.writingScore = Number(val);
    else session.translationScore = Number(val);
    saveDraft();
    persistCurrentIntoAttempts();
    renderMain();
  }

  function renderMain() {
    detachParaObserver();
    const root = document.getElementById("mainRoot");
    if (!root) return;
    if (currentTab === "growth") {
      root.innerHTML = global.ExamAnalytics.renderCrossPaperDashboard(attempts, getAllPapersMeta());
      return;
    }
    if (!currentPaper) { root.innerHTML = `<div class="card">正在加载真题…</div>`; return; }
    if (currentTab === "writing") root.innerHTML = renderWriting();
    else if (currentTab === "listening") { root.innerHTML = renderListening(); bindAudioAndWaveform(); }
    else if (currentTab === "readingA") { root.innerHTML = renderReadingA(); attachParaObserver(); }
    else if (currentTab === "readingB") { root.innerHTML = renderReadingB(); attachParaObserver(); }
    else if (currentTab === "readingC") { root.innerHTML = renderReadingC(); attachParaObserver(); }
    else if (currentTab === "translation") root.innerHTML = renderTranslation();
    else if (currentTab === "report") root.innerHTML = renderReport();
  }

  // --- AI Report Export ---
  function copyAiDiagnosticPrompt() {
    const a = global.ExamAnalytics.analyzeSession(session, currentPaper);
    const md = global.ExamAnalytics.buildAiMarkdownReport(session, currentPaper, a, getVocabAuditMap());
    navigator.clipboard.writeText(md).then(() => {
      showToast("📋 已复制二期 AI 深度复盘报告，直接粘贴发给教练即可！");
    }).catch(() => prompt("请复制以下诊断报告：", md));
  }

  // --- Bidirectional Vocab Sync (Local + Firebase Cloud vocab_users/{safeDocId}) ---
  async function openVocabModal() {
    document.getElementById("vocabSyncMsg").textContent = "";
    await ensureCet6Index();
    renderVocabModalBody();
    document.getElementById("vocabModal").classList.add("open");
  }

  function renderVocabModalBody() {
    const body = document.getElementById("vocabListBody");
    if (!session.vocab.length) {
      body.innerHTML = `<p style="font-size:0.84rem;color:var(--muted);">还没有标记生词。做题时划选任意英文单词（或开启「单击划词」）即可一键收集。</p>`;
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
          <div style="font-weight:800;color:#fde68a;display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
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
    renderMain();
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

      // 1. Safe Local Merge into vocab-trainer CET-6 state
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

      // 2. Bidirectional Cloud Push to vocab_users/{safeDocId} (preserving all existing fields!)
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
      if (currentTab === "report") renderMain();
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
                ${dt} · 估分 <b style="color:#86efac;">${s.total710 || "-"}</b> · 客观 ${s.totalRight || 0}/55 · 自信错 ${s.blindCnt || 0} · 蒙对 ${s.luckyCnt || 0} · 改错 ${s.ruinFlips || 0}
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
    session = Object.assign(makeFreshSession(currentPaperId), JSON.parse(JSON.stringify(at)));
    timerRunning = false;
    currentTab = "report";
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
    if (currentTab === "growth") renderMain();
  }

  function startFreshAttempt() {
    if (Object.keys(session.answers).length > 0 && !session.submitted) {
      if (!confirm("当前有未交卷的作答进度，确定清空重新开始本卷吗？")) return;
    }
    closeModal("historyModal");
    session = makeFreshSession(currentPaperId);
    saveDraft();
    timerRunning = false;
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

  // --- Firebase Cloud Auth & Exam Sync (Isolated Doc: vocab_users/exam_<safeDocId>) ---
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
          renderSectionNav();
          if (currentTab === "growth") renderMain();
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
    saveDraft();
    currentPaperId = paperId;
    timerRunning = false;
    if (audioObjectUrl) { URL.revokeObjectURL(audioObjectUrl); audioObjectUrl = null; }
    if (global.ExamWaveform) global.ExamWaveform.reset();
    document.getElementById("mainRoot").innerHTML = `<div class="card">正在加载 ${escapeHtml(paperId)}…</div>`;
    try {
      currentPaper = await loadPaperScript(paperId);
      session = loadDraftOrNew(paperId);
      currentTab = session.submitted ? "report" : "writing";
      updateTimerUI();
      renderSectionNav();
      renderMain();
    } catch (e) {
      document.getElementById("mainRoot").innerHTML = `<div class="card" style="color:#fca5a5;">加载失败：${escapeHtml(e.message)}</div>`;
    }
  }

  document.addEventListener("mouseup", () => setTimeout(handleTextSelection, 20));
  document.addEventListener("click", handlePassageClick);
  document.addEventListener("keydown", (e) => {
    if (e.target && /^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName)) return;
    if (!focusedQNum) return;
    if (e.key === "u" || e.key === "U") { toggleConfidence(focusedQNum, "unsure"); showToast(`Q${focusedQNum} 切换「🤔 犹豫」`); }
    else if (e.key === "g" || e.key === "G") { toggleConfidence(focusedQNum, "guess"); showToast(`Q${focusedQNum} 切换「🎲 蒙的」`); }
  });

  // Expose handlers for inline HTML attributes
  Object.assign(global, {
    onSwitchPaper, switchTab, toggleExamTimer, submitExam,
    touchQuestion, selectOption, toggleEliminate, toggleConfidence, toggleErrorCause,
    selectBlank, setReviewFilter, fillBlank, scrollToQ, onEditorInput, onEditorKeydown,
    markSelectedWord, speakSelectedWord, speakWord,
    toggleQuickWordClick, toggleTrainerHardOverlay,
    onPickAudioFile, jumpAudio, setAudioRate,
    waveJumpSentence, waveToggleLoop, waveSetPointA, waveSetPointB, waveClearLoop, jumpToHotspot,
    updateSelfScore, copyAiDiagnosticPrompt,
    openVocabModal, removeVocab, addManualVocab, copyVocabList, syncVocabToTrainer,
    openPaperToolsModal, onImportPaperJson, downloadCurrentPaperJson,
    openHistoryModal, loadAttemptByIdx, deleteAttemptByIdx, startFreshAttempt,
    openAuthModal, loginCloud, logoutCloud, pushCloudAttempts, pullCloudAttempts, closeModal,
    // Test helpers
    __examTestApi: {
      makeFreshSession,
      candidateStems,
      getSession: () => session,
      setSession: (s) => { session = s; },
      setPaper: (p) => { currentPaper = p; },
      setAttempts: (arr) => { attempts = arr; },
      renderReport,
      renderListening,
      renderReadingA,
      renderReadingB,
      renderReadingC,
      renderWriting,
      renderTranslation
    }
  });

  async function init() {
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
    ensureCet6Index().then(() => { if (currentTab === "report") renderMain(); });
  }

  if (!global.__DISABLE_EXAM_AUTOBOOT__) init();
})(window);
