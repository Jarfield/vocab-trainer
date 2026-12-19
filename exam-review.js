/* Post-Exam AI Review Engine & Per-Module One-Page Report Renderers
   Modules: Writing, Translation, Reading C (Careful), Reading B (Matching), Reading A (Cloze) */
(function (global) {
  "use strict";

  const CIRCLED = ["", "①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩"];
  function numBadge(n) { return CIRCLED[n] || `#${n}`; }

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

  function extractJson(rawText) {
    const str = String(rawText || "").trim();
    const fence = str.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const body = fence ? fence[1].trim() : str;
    const first = body.indexOf("{");
    const last = body.lastIndexOf("}");
    if (first < 0 || last <= first) throw new Error("模型未返回有效 JSON");
    return JSON.parse(body.slice(first, last + 1));
  }

  // --- Concise, Clear Prompts (No Bloated Constraints) ---
  function buildWritingPrompt(session, paper) {
    const promptText = (paper.writing && paper.writing.directions) || "";
    const userText = (session.writingText || "").trim();
    return {
      system: "你是资深英语六级写作指导老师。只输出合法 JSON，不输出多余文字。",
      prompt: `请为下面这篇六级作文生成一份一页式复盘报告，返回单个 JSON 对象。

【题目】
${promptText}

【我的原文】
${userText}

请按以下 JSON 结构返回：
{
  "score": 9.5,
  "summary": "2句简短总评",
  "edits": [
    { "wrong": "opion", "right": "opinion", "kind": "spelling", "note": "拼写错误" }
  ],
  "upgrades": [
    { "id": 1, "expr": "breathe new life into ...", "usage": "为……注入新活力（用于展开传统文化的现代表达）" }
  ],
  "rewrite": "完整的三段式高分改写全文（段落间用 \\n\\n 分隔），用 [[1]]...[[/1]]、[[2]]...[[/2]] 标出上面 upgrades 每一条在文中的实际使用位置。"
}

要求说明清楚：
1. edits 只抓原文里的拼写错误和明显基础语法错误，wrong 必须是原文里的精确短词（1-3 词，不要框整句），方便直接在原文旁边标注正确写法；
2. upgrades 给出 4-6 个真正适合这篇主题的高级表达或高分句型（如地道词组、倒装/强调/分词等句式，不要拿改错别字充数）；
3. rewrite 与 upgrades 严格一致：先理解我的核心思想并结合题目要求，放开手脚优化表述和整体行文逻辑（分成清晰的三段），同时把 upgrades 里的每一条都自然地用进改写全文并用 [[id]]...[[/id]] 标出。`
    };
  }

  function buildTranslationPrompt(session, paper) {
    const src = (paper.translation && paper.translation.passage) || "";
    const userText = (session.translationText || "").trim();
    return {
      system: "你是资深英语六级翻译指导老师。只输出合法 JSON，不输出多余文字。",
      prompt: `请为下面这篇六级汉译英生成一份一页式复盘报告，返回单个 JSON 对象。

【中文原文】
${src}

【我的译文】
${userText}

请按以下 JSON 结构返回：
{
  "score": 8.0,
  "summary": "2句简短总评",
  "edits": [
    { "wrong": "medinism", "right": "medicine", "kind": "spelling", "note": "拼写错误" }
  ],
  "upgrades": [
    { "id": 1, "expr": "make ... accessible to ...", "usage": "使……惠及……" }
  ],
  "rewrite": "完整地道的高分改写译文，用 [[1]]...[[/1]]、[[2]]...[[/2]] 标出上面 upgrades 每一条在文中的实际使用位置。"
}

要求说明清楚：
1. edits 只抓译文里的拼写错误和明显基础语法错，wrong 取最短精确词（1-3 词），方便直接在原文旁边标注正确写法；
2. upgrades 给出 4-6 个适合本篇的高分表达或句式（不要拿改错别字充数）；
3. rewrite 与 upgrades 严格一致：在忠实原意的前提下优化整体衔接与语序，把 upgrades 里的每一条自然用进译文并用 [[id]]...[[/id]] 标出。`
    };
  }

  function buildReadingCPrompt(session, paper) {
    const secC = paper.reading.sectionC;
    const passagesText = secC.passages.map((p, idx) =>
      `=== ${p.label} (${p.range}) ===\n` + p.paragraphs.map((para, i) => `[第${i + 1}段] ${para}`).join("\n")
    ).join("\n\n");

    const qLines = [];
    secC.passages.forEach(p => {
      p.questions.forEach(q => {
        const k = String(q.num);
        const u = session.answers[k] || "未答";
        const c = paper.answers[k];
        const conf = session.confidence[k] || "sure";
        const elim = (session.eliminated[k] || []).join(",");
        const hls = (session.highlights || []).filter(h => Number(h.qNum) === q.num).map(h => h.text).join(" / ");
        qLines.push(
          `Q${q.num}: ${q.stem}\n` +
          `  A) ${q.options.A}\n  B) ${q.options.B}\n  C) ${q.options.C}\n  D) ${q.options.D}\n` +
          `  考生选=${u} | 正解=${c} | 把握=${conf} | 排除=[${elim}]${hls ? ` | 考生定位句="${hls}"` : ""}`
        );
      });
    });

    return {
      system: "你是资深英语六级阅读讲师。输出严格合法的 JSON，语言精炼直接，不使用冗余套话。",
      prompt: `请为考生生成六级仔细阅读（Q46-Q55）复盘报告，返回单个 JSON 对象。

${passagesText}

【题目与考生作答】
${qLines.join("\n\n")}

请按以下 JSON 结构返回：
{
  "summary": "2-3句概括本板块表现、高频失误类型与核心改进方向",
  "items": [
    {
      "num": 46,
      "para": "Passage One 第1段",
      "evidence": "原文直接对应出题的英文原句",
      "paraphrase": [
        { "text": "原文关键词或短语", "option": "正确选项中的同义替换" }
      ],
      "analysis": "针对考生作答、排除项和定位情况的简明剖析；错题与犹豫题重点讲清干扰项陷阱，稳对题一句话点明考点即可",
      "takeaway": "一句话考场解题要点"
    }
  ]
}

请覆盖全部 10 题（Q46-Q55）。`
    };
  }

  function buildReadingBPrompt(session, paper) {
    const secB = paper.reading.sectionB;
    const parasText = secB.paragraphs.map(p => `[${p.label}] ${p.text}`).join("\n");
    const stLines = secB.statements.map(st => {
      const k = String(st.num);
      const u = session.answers[k] || "未答";
      const c = paper.answers[k];
      const conf = session.confidence[k] || "sure";
      const dwell = Math.round((session.dwellMs[st.num] || 0) / 1000);
      return `Q${st.num}: ${st.text}\n  考生选=${u} | 正解=${c} | 把握=${conf} | 耗时=${dwell}s`;
    }).join("\n");

    return {
      system: "你是资深英语六级阅读讲师。输出严格合法的 JSON，精炼高效。",
      prompt: `请为考生生成六级长篇匹配（Q36-Q45）速配复盘报告，返回单个 JSON 对象。

【文章标题】${secB.title}
${parasText}

【题目与作答】
${stLines}

请按以下 JSON 结构返回：
{
  "summary": "2句总结匹配准确度、耗时瓶颈与提速建议",
  "items": [
    {
      "num": 36,
      "keywords": ["题干最易定位的1-2个硬词"],
      "anchor": "对应正确段落里的英文锚点短语或关键句",
      "note": "错题、犹豫题或耗时过长题给出1句定位技巧；其余1句点明同义对应"
    }
  ]
}

请覆盖全部 10 题（Q36-Q45）。`
    };
  }

  function buildReadingAPrompt(session, paper) {
    const secA = paper.reading.sectionA;
    const passage = secA.paragraphs.join("\n\n");
    const bankLines = Object.entries(secA.wordBank).map(([L, w]) => `${L}) ${w}`).join("  ");
    const ansLines = [];
    for (let n = 26; n <= 35; n++) {
      const k = String(n);
      const u = session.answers[k] || "未答";
      const c = paper.answers[k];
      ansLines.push(`Q${n}: 考生选=${u}(${secA.wordBank[u] || "空"}) | 正解=${c}(${secA.wordBank[c] || ""})`);
    }

    return {
      system: "你是资深英语六级词汇与语法讲师。输出严格合法的 JSON，表述简洁精准。",
      prompt: `请为考生生成六级选词填空（Q26-Q35）复盘报告，返回单个 JSON 对象。

【文章】
${passage}

【词库】
${bankLines}

【考生作答】
${ansLines.join("\n")}

请按以下 JSON 结构返回：
{
  "summary": "2句总结词性判断与词汇搭配上的核心问题",
  "items": [
    {
      "num": 26,
      "needPos": "v.原形",
      "userPos": "v.三单",
      "posWrong": true,
      "clue": "1句说清语法锁词性线索与固定搭配"
    }
  ],
  "bank": [
    { "letter": "A", "word": "anywhere", "pos": "adv.", "group": "副词/介词", "zh": "任何地方" }
  ]
}

说明：items 覆盖 Q26-Q35 共 10 题；bank 覆盖 A-O 全部 15 个词，group 归入「动词」「名词」「形容词」「副词/介词」四类之一。`
    };
  }

  // --- Inline Red-Pen Original Text Renderer (No Duplication) ---
  function renderInlineAnnotatedText(rawText, edits) {
    const text = String(rawText || "");
    if (!Array.isArray(edits) || !edits.length) {
      return escapeHtml(text).replace(/\n/g, "<br>");
    }

    // Locate each edit sequentially/accurately without overlapping
    const matches = [];
    const usedRanges = [];
    const isOverlapping = (s, e) => usedRanges.some(r => !(e <= r.s || s >= r.e));

    function findWholeOrSub(haystack, needle, startFrom) {
      const isAlphaStart = /^[A-Za-z]/.test(needle);
      const isAlphaEnd = /[A-Za-z]$/.test(needle);
      let idx = haystack.indexOf(needle, startFrom);
      while (idx >= 0) {
        const beforeOk = !isAlphaStart || idx === 0 || !/[A-Za-z]/.test(haystack[idx - 1]);
        const afterOk = !isAlphaEnd || (idx + needle.length >= haystack.length) || !/[A-Za-z]/.test(haystack[idx + needle.length]);
        if (beforeOk && afterOk && !isOverlapping(idx, idx + needle.length)) return idx;
        idx = haystack.indexOf(needle, idx + 1);
      }
      return -1;
    }

    edits.forEach((ed, idx) => {
      const wrong = String(ed && ed.wrong || "").trim();
      if (!wrong) return;
      let pos = findWholeOrSub(text, wrong, 0);
      if (pos < 0) pos = findWholeOrSub(text.toLowerCase(), wrong.toLowerCase(), 0);
      if (pos < 0) {
        pos = text.indexOf(wrong);
        while (pos >= 0 && isOverlapping(pos, pos + wrong.length)) {
          pos = text.indexOf(wrong, pos + 1);
        }
      }
      if (pos >= 0) {
        usedRanges.push({ s: pos, e: pos + wrong.length });
        matches.push({ s: pos, e: pos + wrong.length, ed, idx });
      }
    });

    matches.sort((a, b) => a.s - b.s);

    let html = "";
    let cursor = 0;
    for (const m of matches) {
      if (m.s > cursor) html += escapeHtml(text.slice(cursor, m.s)).replace(/\n/g, "<br>");
      const isSpell = (m.ed.kind || "").toLowerCase().includes("spell");
      const cls = isSpell ? "rv-err-spell" : "rv-err-gram";
      const note = escapeHtml(m.ed.note || (isSpell ? "拼写错误" : "语法/用词修改"));
      const origSeg = escapeHtml(text.slice(m.s, m.e));
      const rightSeg = escapeHtml(m.ed.right || "");
      html += `<span class="rv-edit-pair" title="${note}"><span class="${cls}">${origSeg}</span><span class="rv-fix-pill">${rightSeg}</span></span>`;
      cursor = m.e;
    }
    if (cursor < text.length) html += escapeHtml(text.slice(cursor)).replace(/\n/g, "<br>");
    return html;
  }

  // --- Rewrite Renderer with Linked [[id]]...[[/id]] Spans (and graceful unpaired [[id]] handling) ---
  function renderLinkedRewrite(rewriteText, upgrades) {
    const safe = escapeHtml(String(rewriteText || ""));
    let linked = safe.replace(/\[\[(\d+)\]\]([\s\S]*?)\[\[\/\1\]\]/g, (_, idStr, inner) => {
      const id = Number(idStr);
      const up = (upgrades || []).find(u => Number(u.id) === id);
      const exprLabel = up ? (up.expr || up.to || "") : "";
      const tipLabel = up ? (up.usage || up.tip || "") : "";
      const tip = up ? escapeHtml(`${exprLabel}${tipLabel ? " · " + tipLabel : ""}`) : "";
      return `<span class="rv-up-span" data-up-id="${id}" title="${tip}" onclick="focusUpgradePair(${id})"><sup class="rv-up-num">${numBadge(id)}</sup>${inner.trim()}</span>`;
    });
    // Handle any unpaired [[id]] or stray [[/id]] gracefully without showing raw brackets
    linked = linked.replace(/\[\[(\d+)\]\]/g, (_, idStr) => {
      const id = Number(idStr);
      const up = (upgrades || []).find(u => Number(u.id) === id);
      const exprLabel = up ? (up.expr || up.to || "") : "";
      const tipLabel = up ? (up.usage || up.tip || "") : "";
      const tip = up ? escapeHtml(`${exprLabel}${tipLabel ? " · " + tipLabel : ""}`) : "";
      return `<span class="rv-up-span" data-up-id="${id}" title="${tip}" onclick="focusUpgradePair(${id})">${numBadge(id)}</span>`;
    });
    linked = linked.replace(/\[\[\/\d+\]\]/g, "");
    return linked
      .split(/\n{2,}/)
      .filter(p => p.trim())
      .map(p => `<p class="passage-p indent-p">${p.trim().replace(/\n/g, "<br>")}</p>`)
      .join("");
  }

  // --- Shared Empty / Loading Shell ---
  function renderGenerateBanner(modKey, title, subtitle, isLoading, hasReport, errorMsg) {
    return `
      <div class="card">
        <div class="card-head">
          <div class="card-title">${title}</div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <button class="pill-btn green" ${isLoading ? "disabled" : ""} onclick="generateModuleReview('${modKey}')">
              ${isLoading ? "⏳ AI 生成中…" : (hasReport ? "🔄 重新生成" : "✨ 生成精批报告")}
            </button>
          </div>
        </div>
        ${subtitle ? `<p style="font-size:0.84rem;color:var(--muted);">${subtitle}</p>` : ""}
        ${errorMsg ? `<div class="rv-error-box">${escapeHtml(errorMsg)}</div>` : ""}
      </div>
    `;
  }

  // --- 1. Writing & Translation One-Page Report ---
  function renderEssayModuleReport(modKey, session, paper, loadingKey, errorMsg) {
    const isWriting = modKey === "writing";
    const title = isWriting ? "✍️ 写作复盘报告" : "🌏 翻译复盘报告";
    const rawText = (isWriting ? session.writingText : session.translationText) || "";
    const rep = session.aiReports && session.aiReports[modKey];
    const isLoading = loadingKey === modKey;

    if (!rawText.trim()) {
      return `
        <div class="card">
          <div class="card-head"><div class="card-title">${title}</div></div>
          <p style="font-size:0.86rem;color:var(--muted);">本场未作答${isWriting ? "写作" : "翻译"}内容。</p>
        </div>
      `;
    }

    if (!rep) {
      return renderGenerateBanner(
        modKey,
        title,
        "点击右上角按钮，自动生成一页式报告：原文红笔原地批注、本篇高分表达包、基于你思路的完整重构改写。",
        isLoading,
        false,
        errorMsg
      );
    }

    const edits = Array.isArray(rep.edits) ? rep.edits : [];
    const upgrades = Array.isArray(rep.upgrades) ? rep.upgrades : [];
    const spellCnt = edits.filter(e => (e.kind || "").toLowerCase().includes("spell")).length;
    const gramCnt = edits.length - spellCnt;
    const wc = (rawText.trim().match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) || []).length;
    const spent = fmtSec((session.sectionSec && session.sectionSec[modKey]) || 0);

    const promptPreview = isWriting
      ? `<div class="rv-prompt-strip">${escapeHtml((paper.writing && paper.writing.directions) || "")}</div>`
      : `<div class="rv-prompt-strip zh">${escapeHtml((paper.translation && paper.translation.passage) || "")}</div>`;

    const editNotesHtml = edits.length ? `
      <details class="rv-details">
        <summary>查看全部 ${edits.length} 处批注明细</summary>
        <div class="rv-edit-list">
          ${edits.map(e => `
            <div class="rv-edit-row">
              <span class="tag-chip ${(e.kind || "").includes("spell") ? "bad" : "warn"}">${(e.kind || "").includes("spell") ? "拼写" : "语法"}</span>
              <span class="rv-inline-del">${escapeHtml(e.wrong)}</span>
              <span>→</span>
              <span class="rv-inline-ok">${escapeHtml(e.right)}</span>
              <span style="color:var(--muted);">${escapeHtml(e.note || "")}</span>
            </div>
          `).join("")}
        </div>
      </details>
    ` : "";

    const upgradesHtml = upgrades.length ? `
      <div class="rv-upgrade-grid">
        ${upgrades.map(u => {
          const mainExpr = u.expr || u.to || "";
          const desc = u.usage || u.tip || "";
          return `
          <div class="rv-upgrade-card" data-up-card="${u.id}" onclick="focusUpgradePair(${u.id})">
            <div class="rv-up-head">
              <span class="rv-up-badge">${numBadge(u.id)}</span>
              <span class="rv-up-to">${escapeHtml(mainExpr)}</span>
            </div>
            ${desc ? `<div class="rv-up-tip">${escapeHtml(desc)}</div>` : ""}
          </div>
        `;
        }).join("")}
      </div>
    ` : "";

    return `
      <div class="card rv-page-card">
        <div class="card-head">
          <div class="card-title">
            ${title}
            ${rep.score != null ? `<span class="tag-chip good">估分 ${escapeHtml(String(rep.score))} / 15</span>` : ""}
            <span class="tag-chip">${wc} 词 · ${spent}</span>
            <span class="tag-chip bad">拼写 ${spellCnt}</span>
            <span class="tag-chip warn">语法 ${gramCnt}</span>
          </div>
          <button class="pill-btn green" ${isLoading ? "disabled" : ""} onclick="generateModuleReview('${modKey}')">
            ${isLoading ? "⏳ 生成中…" : "🔄 重新生成"}
          </button>
        </div>

        ${errorMsg ? `<div class="rv-error-box">${escapeHtml(errorMsg)}</div>` : ""}
        ${rep.summary ? `<div class="rv-summary-bar">${escapeHtml(rep.summary)}</div>` : ""}

        <section class="rv-block">
          <div class="rv-block-title">
            <span>1. 原文批注</span>
            <span class="rv-legend">
              <span><i class="rv-dot spell"></i>红框：拼写错</span>
              <span><i class="rv-dot gram"></i>橙线：语法错</span>
              <span><i class="rv-dot fix"></i>绿标：正确写法</span>
            </span>
          </div>
          <div class="rv-annotated-body">${renderInlineAnnotatedText(rawText, edits)}</div>
          ${editNotesHtml}
        </section>

        <section class="rv-block">
          <div class="rv-block-title">
            <span>2. 本篇适用高级表达与句型</span>
            <span class="rv-legend">点击定位下方改写中的实际用法</span>
          </div>
          ${upgradesHtml}
        </section>

        <section class="rv-block">
          <div class="rv-block-title">
            <span>3. 重构改写</span>
            <span class="rv-legend">理解原思路与题目后的三段式升级版</span>
          </div>
          <div class="rv-rewrite-body">${renderLinkedRewrite(rep.rewrite || "", upgrades)}</div>
        </section>
      </div>
    `;
  }

  // --- 2. Reading C (Careful Reading) Report ---
  function renderReadingCReport(session, paper, loadingKey, errorMsg, onlyFocus) {
    const secC = paper.reading.sectionC;
    const rep = session.aiReports && session.aiReports.readingC;
    const isLoading = loadingKey === "readingC";

    let rightCnt = 0;
    const allQs = [];
    secC.passages.forEach(p => {
      p.questions.forEach(q => {
        const k = String(q.num);
        const u = session.answers[k] || "";
        const c = paper.answers[k];
        const ok = u === c;
        if (ok) rightCnt++;
        const conf = session.confidence[k] || "sure";
        allQs.push({ q, pLabel: p.label, u, c, ok, conf, elim: session.eliminated[k] || [] });
      });
    });

    const focusCnt = allQs.filter(x => !x.ok || x.conf !== "sure").length;
    const spent = fmtSec((session.sectionSec && session.sectionSec.readingC) || 0);

    if (!rep) {
      return renderGenerateBanner(
        "readingC",
        `📖 仔细阅读复盘报告 · ${rightCnt}/10 · ${spent}`,
        "自动对照原文出题句、同义替换桥与你的误选/误排陷阱。",
        isLoading,
        false,
        errorMsg
      );
    }

    const itemByNum = new Map((rep.items || []).map(it => [Number(it.num), it]));
    const visibleQs = onlyFocus ? allQs.filter(x => !x.ok || x.conf !== "sure") : allQs;

    const cardsHtml = visibleQs.map(x => {
      const it = itemByNum.get(x.q.num) || {};
      const userHls = (session.highlights || []).filter(h => Number(h.qNum) === x.q.num);
      const statusBadge = x.ok
        ? (x.conf === "sure" ? `<span class="tag-chip good">稳对</span>` : `<span class="tag-chip warn">犹豫/蒙对</span>`)
        : (x.conf === "sure" ? `<span class="tag-chip bad">自信做错</span>` : `<span class="tag-chip bad">犹豫/蒙错</span>`);

      const paraPairs = Array.isArray(it.paraphrase) && it.paraphrase.length ? `
        <div class="rv-para-bridge">
          <span class="rv-sub-lbl">同义替换</span>
          ${it.paraphrase.map(pr => `<span class="rv-bridge-chip">${escapeHtml(pr.text)} ⇄ <b>${escapeHtml(pr.option)}</b></span>`).join("")}
        </div>
      ` : "";

      return `
        <div class="rv-q-card ${x.ok ? (x.conf === "sure" ? "ok" : "warn") : "bad"}">
          <div class="rv-q-head">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="q-num">Q${x.q.num}</span>
              ${statusBadge}
              <span class="tag-chip">你选 <b>${x.u || "空"}</b> · 正解 <b style="color:var(--green-text);">${x.c}</b></span>
              ${x.elim.length ? `<span class="tag-chip info">曾排除 ${x.elim.join(",")}</span>` : ""}
              ${it.para ? `<span class="tag-chip">${escapeHtml(it.para)}</span>` : ""}
            </div>
            <button class="pill-btn ghost" style="padding:3px 9px;font-size:0.74rem;" onclick="scrollToQ(${x.q.num})">回原题</button>
          </div>
          <div class="rv-q-stem">${escapeHtml(x.q.stem)}</div>
          <div class="rv-opt-compare">
            ${!x.ok && x.u ? `<div class="rv-opt-line wrong"><span class="rv-opt-key">${x.u}</span><span>${escapeHtml(x.q.options[x.u] || "")}</span></div>` : ""}
            <div class="rv-opt-line right"><span class="rv-opt-key">${x.c}</span><span>${escapeHtml(x.q.options[x.c] || "")}</span></div>
          </div>
          ${it.evidence ? `
            <div class="rv-ev-box">
              <span class="rv-sub-lbl">原文出题句</span>
              <div class="rv-ev-text">${escapeHtml(it.evidence)}</div>
            </div>
          ` : ""}
          ${userHls.length ? `
            <div class="rv-ev-box user-hl">
              <span class="rv-sub-lbl">考试定位句</span>
              <div class="rv-ev-text">${escapeHtml(userHls.map(h => h.text).join(" / "))}</div>
            </div>
          ` : ""}
          ${paraPairs}
          ${it.analysis ? `<div class="rv-analysis-line">${escapeHtml(it.analysis)}</div>` : ""}
          ${it.takeaway ? `<div class="rv-takeaway-line">要点：${escapeHtml(it.takeaway)}</div>` : ""}
        </div>
      `;
    }).join("");

    return `
      <div class="card rv-page-card">
        <div class="card-head">
          <div class="card-title">
            📖 仔细阅读复盘报告
            <span class="tag-chip ${rightCnt >= 8 ? "good" : "info"}">${rightCnt}/10</span>
            <span class="tag-chip">用时 ${spent}</span>
            <span class="tag-chip warn">重点 ${focusCnt} 题</span>
          </div>
          <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center;">
            <button class="pill-btn ${onlyFocus ? "" : "ghost"}" onclick="setReviewModuleFocus(true)">只看重点题 (${focusCnt})</button>
            <button class="pill-btn ${!onlyFocus ? "" : "ghost"}" onclick="setReviewModuleFocus(false)">全部 10 题</button>
            <button class="pill-btn green" ${isLoading ? "disabled" : ""} onclick="generateModuleReview('readingC')">
              ${isLoading ? "⏳ 生成中…" : "🔄 重新生成"}
            </button>
          </div>
        </div>
        ${errorMsg ? `<div class="rv-error-box">${escapeHtml(errorMsg)}</div>` : ""}
        ${rep.summary ? `<div class="rv-summary-bar">${escapeHtml(rep.summary)}</div>` : ""}
        ${cardsHtml || `<p style="font-size:0.86rem;color:var(--muted);">本板块全部稳对，可切换到「全部 10 题」查看完整同义替换。</p>`}
      </div>
    `;
  }

  // --- 3. Reading B (Long Reading Matching) Report ---
  function renderReadingBReport(session, paper, loadingKey, errorMsg) {
    const secB = paper.reading.sectionB;
    const rep = session.aiReports && session.aiReports.readingB;
    const isLoading = loadingKey === "readingB";

    let rightCnt = 0;
    const rows = secB.statements.map(st => {
      const k = String(st.num);
      const u = session.answers[k] || "";
      const c = paper.answers[k];
      const ok = u === c;
      if (ok) rightCnt++;
      return { num: st.num, text: st.text, u, c, ok, conf: session.confidence[k] || "sure", dwell: Math.round((session.dwellMs[st.num] || 0) / 1000) };
    });

    // Detect swapped answer pairs (e.g. Q43=M, Q44=E while answers are E, M)
    const swapNote = {};
    rows.forEach(a => {
      if (a.ok || !a.u) return;
      const partner = rows.find(b => b.num !== a.num && !b.ok && b.u === a.c && b.c === a.u);
      if (partner) swapNote[a.num] = `与 Q${partner.num} 填反`;
    });

    const spent = fmtSec((session.sectionSec && session.sectionSec.readingB) || 0);
    if (!rep) {
      return renderGenerateBanner(
        "readingB",
        `📑 长篇匹配复盘报告 · ${rightCnt}/10 · ${spent}`,
        "生成一页速配对照表：题干硬定位词、原文锚点句、耗时瓶颈与串位识别。",
        isLoading,
        false,
        errorMsg
      );
    }

    const itemByNum = new Map((rep.items || []).map(it => [Number(it.num), it]));
    const trHtml = rows.map(r => {
      const it = itemByNum.get(r.num) || {};
      const slow = r.dwell >= 120;
      const kws = Array.isArray(it.keywords) ? it.keywords.map(k => `<span class="rv-kw-pill">${escapeHtml(k)}</span>`).join("") : "";
      return `
        <tr class="${r.ok ? "" : "rv-row-wrong"}">
          <td><button class="q-jump" onclick="scrollToQ(${r.num})">Q${r.num}</button></td>
          <td style="white-space:nowrap;">
            <b style="color:${r.ok ? "var(--green-text)" : "var(--red-text)"};">${r.u || "-"}</b> / <b style="color:var(--green-text);">${r.c}</b>
            ${swapNote[r.num] ? `<div><span class="tag-chip warn">${swapNote[r.num]}</span></div>` : ""}
          </td>
          <td>${kws}<div class="rv-tbl-sub">${escapeHtml(r.text)}</div></td>
          <td class="rv-tbl-en">${escapeHtml(it.anchor || "")}</td>
          <td style="white-space:nowrap;color:${slow ? "var(--red-text)" : "var(--muted)"};font-weight:${slow ? "700" : "400"};">${r.dwell}s</td>
          <td style="font-size:0.81rem;">${escapeHtml(it.note || "")}</td>
        </tr>
      `;
    }).join("");

    return `
      <div class="card rv-page-card">
        <div class="card-head">
          <div class="card-title">
            📑 长篇匹配复盘报告
            <span class="tag-chip ${rightCnt >= 8 ? "good" : "info"}">${rightCnt}/10</span>
            <span class="tag-chip">用时 ${spent}</span>
          </div>
          <button class="pill-btn green" ${isLoading ? "disabled" : ""} onclick="generateModuleReview('readingB')">
            ${isLoading ? "⏳ 生成中…" : "🔄 重新生成"}
          </button>
        </div>
        ${errorMsg ? `<div class="rv-error-box">${escapeHtml(errorMsg)}</div>` : ""}
        ${rep.summary ? `<div class="rv-summary-bar">${escapeHtml(rep.summary)}</div>` : ""}
        <div style="overflow-x:auto;">
          <table class="growth-table rv-match-table">
            <thead>
              <tr>
                <th>题号</th>
                <th>作答</th>
                <th>题干硬定位词</th>
                <th>原文锚点</th>
                <th>耗时</th>
                <th>复盘要点</th>
              </tr>
            </thead>
            <tbody>${trHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  // --- 4. Reading A (Banked Cloze) Report ---
  function renderReadingAReport(session, paper, loadingKey, errorMsg) {
    const secA = paper.reading.sectionA;
    const rep = session.aiReports && session.aiReports.readingA;
    const isLoading = loadingKey === "readingA";

    let rightCnt = 0;
    for (let n = 26; n <= 35; n++) {
      if (session.answers[String(n)] === paper.answers[String(n)]) rightCnt++;
    }
    const spent = fmtSec((session.sectionSec && session.sectionSec.readingA) || 0);

    if (!rep) {
      return renderGenerateBanner(
        "readingA",
        `🧩 选词填空复盘报告 · ${rightCnt}/10 · ${spent}`,
        "自动区分词性判错与词义错，在原文空位原地批注，并按词性整理 15 词速查表。",
        isLoading,
        false,
        errorMsg
      );
    }

    const itemByNum = new Map((rep.items || []).map(it => [Number(it.num), it]));
    let posWrongCnt = 0, meaningWrongCnt = 0;
    for (let n = 26; n <= 35; n++) {
      const ok = session.answers[String(n)] === paper.answers[String(n)];
      if (!ok) {
        const it = itemByNum.get(n);
        if (it && it.posWrong) posWrongCnt++;
        else meaningWrongCnt++;
      }
    }

    // Inline annotated passage
    const annotatedPassage = secA.paragraphs.map(p => {
      const inner = p.split(/(___\d{2}___)/g).map(part => {
        const m = part.match(/^___(\d{2})___$/);
        if (!m) return escapeHtml(part);
        const num = Number(m[1]);
        const u = session.answers[String(num)] || "";
        const c = paper.answers[String(num)];
        const uWord = u ? secA.wordBank[u] : "空";
        const cWord = secA.wordBank[c] || "";
        const ok = u === c;
        if (ok) {
          return `<span class="rv-cloze-ok" onclick="focusClozeClue(${num})"><b>${num}</b> ${escapeHtml(cWord)}</span>`;
        }
        return `<span class="rv-cloze-bad" onclick="focusClozeClue(${num})"><b>${num}</b> <span class="rv-inline-del">${escapeHtml(uWord)}</span> → <span class="rv-inline-ok">${escapeHtml(cWord)}</span></span>`;
      }).join("");
      return `<p class="passage-p indent-p">${inner}</p>`;
    }).join("");

    // Clue cards
    const cluesHtml = [];
    for (let n = 26; n <= 35; n++) {
      const k = String(n);
      const u = session.answers[k] || "";
      const c = paper.answers[k];
      const ok = u === c;
      const it = itemByNum.get(n) || {};
      cluesHtml.push(`
        <div class="rv-clue-row ${ok ? "ok" : "bad"}" id="rv_clue_${n}">
          <span class="q-num">${n}</span>
          <div style="flex:1;">
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:3px;">
              ${ok
                ? `<span class="tag-chip good">正确 · ${c} ${escapeHtml(secA.wordBank[c] || "")}</span>`
                : `<span class="tag-chip bad">${u ? `${u} ${escapeHtml(secA.wordBank[u] || "")}` : "未答"} → ${c} ${escapeHtml(secA.wordBank[c] || "")}</span>`
              }
              ${it.needPos ? `<span class="tag-chip info">需 ${escapeHtml(it.needPos)}</span>` : ""}
              ${!ok && u && it.posWrong ? `<span class="tag-chip warn">词性判错 · 所填为 ${escapeHtml(it.userPos || "")}</span>` : ""}
            </div>
            <div style="font-size:0.82rem;color:var(--text-body);">${escapeHtml(it.clue || "")}</div>
          </div>
        </div>
      `);
    }

    // POS-grouped Word Bank
    const groups = { "动词": [], "名词": [], "形容词": [], "副词/介词": [] };
    (rep.bank || []).forEach(b => {
      const g = groups[b.group] ? b.group : "副词/介词";
      groups[g].push(b);
    });
    const bankGroupsHtml = Object.entries(groups).filter(([, arr]) => arr.length).map(([gName, arr]) => `
      <div class="rv-pos-col">
        <div class="rv-pos-title">${gName} (${arr.length})</div>
        ${arr.map(b => `
          <div class="rv-bank-line">
            <span class="rv-bank-en"><span class="wb-key">${escapeHtml(b.letter)}</span>${escapeHtml(b.word)} <em style="color:var(--muted);font-size:0.78rem;">${escapeHtml(b.pos || "")}</em></span>
            <span class="rv-bank-zh">${escapeHtml(b.zh || "")}</span>
            <button class="pill-btn ghost" style="padding:1px 6px;font-size:0.7rem;" onclick="quickAddVocabWord('${escapeHtml(b.word).replace(/'/g, "\\'")}','选词词库')">+生词</button>
          </div>
        `).join("")}
      </div>
    `).join("");

    return `
      <div class="card rv-page-card">
        <div class="card-head">
          <div class="card-title">
            🧩 选词填空复盘报告
            <span class="tag-chip ${rightCnt >= 6 ? "good" : "info"}">${rightCnt}/10</span>
            <span class="tag-chip bad">词性判错 ${posWrongCnt}</span>
            <span class="tag-chip warn">词义错 ${meaningWrongCnt}</span>
            <span class="tag-chip">用时 ${spent}</span>
          </div>
          <button class="pill-btn green" ${isLoading ? "disabled" : ""} onclick="generateModuleReview('readingA')">
            ${isLoading ? "⏳ 生成中…" : "🔄 重新生成"}
          </button>
        </div>
        ${errorMsg ? `<div class="rv-error-box">${escapeHtml(errorMsg)}</div>` : ""}
        ${rep.summary ? `<div class="rv-summary-bar">${escapeHtml(rep.summary)}</div>` : ""}

        <section class="rv-block">
          <div class="rv-block-title"><span>1. 原文空位批注</span><span class="rv-legend">点击任意空位定位下方解析</span></div>
          <div class="rv-annotated-body">${annotatedPassage}</div>
        </section>

        <section class="rv-block">
          <div class="rv-block-title"><span>2. 逐空词性与搭配解析</span></div>
          <div class="rv-clue-list">${cluesHtml.join("")}</div>
        </section>

        ${bankGroupsHtml ? `
          <section class="rv-block">
            <div class="rv-block-title"><span>3. 15 词按词性速查</span></div>
            <div class="rv-pos-grid">${bankGroupsHtml}</div>
          </section>
        ` : ""}
      </div>
    `;
  }

  // --- Shared AI Gateway Transport ---
  async function postRawAiPrompt(system, prompt, aiConfig, userDisplayName) {
    const isLocalHost = typeof location !== "undefined" &&
      (location.hostname === "localhost" || location.hostname === "127.0.0.1");

    const proxyUrl = isLocalHost
      ? "/api/ai/review"
      : ((aiConfig && aiConfig.proxyUrl) || "").trim();

    if (!proxyUrl) {
      throw new Error("当前在线域名尚未绑定 HTTPS AI 代理（部署 tools/ai-proxy-worker.js 后将 URL 写入云端配置即可全员自动免配使用；本机运行 node tools/exam_local_server.js 可立即使用）。");
    }

    const resp = await fetch(proxyUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(userDisplayName ? { "X-Exam-User": userDisplayName } : {})
      },
      body: JSON.stringify({ system, prompt })
    });
    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data || !data.ok) {
      throw new Error((data && data.error) || `AI 服务请求失败 (HTTP ${resp.status})`);
    }
    return data;
  }

  async function requestAiJson(modKey, session, paper, aiConfig, userDisplayName) {
    let spec;
    if (modKey === "writing") spec = buildWritingPrompt(session, paper);
    else if (modKey === "translation") spec = buildTranslationPrompt(session, paper);
    else if (modKey === "readingC") spec = buildReadingCPrompt(session, paper);
    else if (modKey === "readingB") spec = buildReadingBPrompt(session, paper);
    else if (modKey === "readingA") spec = buildReadingAPrompt(session, paper);
    else throw new Error("未知模块：" + modKey);

    const data = await postRawAiPrompt(spec.system, spec.prompt, aiConfig, userDisplayName);
    const parsed = extractJson(data.text);
    parsed._generatedAt = Date.now();
    parsed._model = data.model || "";
    return parsed;
  }

  // --- Controlled-Context Cognitive Diagnostic Harness (H2 Winning Pipeline) ---
  const HARNESS_DIAG_SYSTEM = `你是一位精通心理测量学认知诊断 (CDM) 与二语习得 (SLA) 加工机制的 CET-6 首席认知诊断专家。
你的任务：穿透表面错题与行为遥测，锁定考生真正可改变的 1–3 个深层复合认知卡点（可能跨听力+阅读同构出现），用【同源正反例对比证伪】排除浅层误判，并开出考场 <10 秒可执行微动作与最小反事实自测探针。

【本地受限窄工具（严格按此参数名传参，每轮最多 3 个调用）】
1. \`fetch_questions\` -> \`{"q_nums": [46, 47, 48]}\`（一次最多查 8 题；返回题干、全部选项、考生选/正解、conf、elim、关键定位句与语言特征）
2. \`contrast_with_solid\` -> \`{"wrong_q": 48, "solid_q": 46}\`（把同篇/同题型的错题与稳对题并排对照，附句法长度、让步/否定极性、观点归属、尺度限定词等客观结构差）
3. \`fetch_context\` -> \`{"section": "readingC|readingB|readingA|listening", "selector": "Passage One|46,48|E,M|29"}\`（调取原文段落或选词句窗）
4. \`check_vocab_history\` -> \`{"words": ["address", "compromise"]}\`（核验刷词器历史与假熟词）

【六条铁律（违反任意一条直接判失败）】
1. 简体中文输出 & 零废话：禁止"多背单词/扩大词汇量/多听多练/细心审题/不要粗心/注意同义替换/加强长难句练习"等空泛套话；必须引用具体题号、原文短语、选项改选链或稳对反证。
2. 先取证再归因：首轮必须调用 \`fetch_questions\` / \`contrast_with_solid\` / \`fetch_context\` 读到真实题干、选项与原文定位句后再下结论。
3. 跨题正例证伪：必须用同篇/同组稳对题 (\`solid_qs\`) 说明为何"不是看不懂文章/不是词汇不够"，而是特定可复现认知触发条件失灵。
4. 基线噪声防火墙（高分防幻觉）：若某板块正确率 >=85% 且仅错 1–2 题且无同一跨题机制聚集，定性为偶发噪声；若全卷 >=49/55（错 <=6 题），仅输出 1 个经过实证的局部手术式卡点，严禁硬编多个缺陷。
5. 跨模态同构合并：若听力与阅读共同指向同一认知机制（如立场归属漂移、让步极性反转、后半程崩塌），合并成一条跨模态复合潜因并双向实证。
6. 严格 JSON 输出：
   - 调查轮：\`{"action": "call_tools", "hypothesis_update": "...", "calls": [{"tool": "...", "args": {...}}]}\`
   - 最终诊断轮：
     \`{"action": "final_report", "executive_diagnosis": "2句高密度因果综述（点明真潜因、被证伪的伪问题、最大提分杠杆）", "noise_filter_note": "被基线防火墙过滤掉的偶发噪声板块说明（如有）", "compound_lesions": [{"lesion_name": "精确认知机制名", "cognitive_dimension": "英文机理维度Tag", "causal_mechanism": "工作记忆/解码过程分步机制", "positive_evidence": ["Qxx: 实证..."], "falsification_check": "用稳对题 solid_qs 证伪了什么错误归因", "micro_action": "IF [考场触发信号] -> DO [10秒内物理/心理动作] -> RULE [决策规则]", "counterfactual_probe": "基于学生真实错题 Qxx 的 30 秒反事实自测小题（含题干改动与判定标准）"}], "item_deep_dives": [{"q": 48, "contrast_q": 46, "trap_mechanism": "...", "why_distractor_seduced": "..."}], "surgical_targets": [{"item": "英文单词或核心搭配", "q_ref": 29, "failure_locus": "polysemy|collocation|clause_scope|concession_polarity|inflection_pos|attribution"}]}\``;

  function parseDiagQNums(raw, cap) {
    const arr = Array.isArray(raw) ? raw : [raw];
    const out = [];
    for (const x of arr) {
      const m = String(x || "").match(/\d+/);
      if (m) {
        const n = Number(m[0]);
        if (n >= 1 && n <= 55 && !out.includes(n)) out.push(n);
      }
      if (out.length >= (cap || 8)) break;
    }
    return out;
  }

  function diagStopTokens(text) {
    const stop = new Set([
      "about", "after", "although", "always", "among", "another", "because", "become",
      "before", "between", "could", "despite", "different", "during", "either", "enough",
      "every", "first", "following", "found", "further", "however", "likely", "might",
      "never", "often", "other", "passage", "people", "rather", "really", "should",
      "since", "someone", "something", "sometimes", "still", "their", "there", "these",
      "thing", "think", "those", "though", "through", "under", "until", "usually",
      "where", "whether", "which", "while", "within", "without", "would", "author",
      "according", "learn", "speaker", "woman", "suggest", "imply", "indicate", "paragraph"
    ]);
    return new Set((String(text || "").toLowerCase().match(/[a-z]{4,}/g) || []).filter(w => !stop.has(w)));
  }

  function diagLingCues(text) {
    const s = String(text || "").trim();
    if (!s) return {};
    const low = s.toLowerCase();
    const sents = s.split(/(?<=[\.\?\!])\s+/).filter(x => x.trim().length > 10);
    const maxWords = sents.reduce((mx, c) => Math.max(mx, c.split(/\s+/).length), s.split(/\s+/).length);
    const pick = (arr) => arr.filter(w => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(low)).slice(0, 5);
    return {
      max_sent_words: maxWords,
      concessives: pick(["although", "though", "even though", "despite", "in spite of", "whereas", "while", "rather than", "instead of", "far from", "yet", "however", "notwithstanding"]),
      attributions: pick(["argue", "argues", "argued", "claim", "claims", "claimed", "contend", "critics", "opponents", "supporters", "researchers", "some believe", "used to", "conventional", "assume"]),
      extreme_scope: pick(["always", "never", "inevitably", "only", "completely", "all", "none", "every", "must", "solely"]),
      hedged_scope: pick(["may", "might", "could", "tend to", "likely", "some", "partly", "often", "rarely", "seldom", "hardly", "unlikely", "fail to"])
    };
  }

  function diagFindBestSent(paras, keyText, stem) {
    const target = diagStopTokens(`${keyText || ""} ${stem || ""}`);
    if (!target.size || !Array.isArray(paras)) return "";
    let bestOv = 0, best = "";
    paras.forEach((p, idx) => {
      String(p || "").split(/(?<=[\.\?\!])\s+/).forEach(sent => {
        let ov = 0;
        diagStopTokens(sent).forEach(t => { if (target.has(t)) ov++; });
        if (ov > bestOv) { bestOv = ov; best = `[P${idx + 1}] ${sent.trim()}`; }
      });
    });
    return best.slice(0, 360);
  }

  function diagLookupQuestion(paper, qn) {
    if (!paper) return null;
    if (qn <= 25) {
      for (const g of ((paper.listening && paper.listening.groups) || [])) {
        for (const q of (g.questions || [])) {
          if (Number(q.num) === qn) return { section: "listening", group: g.label || g.range, q };
        }
      }
    } else if (qn <= 35) {
      return { section: "readingA", wordBank: (paper.reading && paper.reading.sectionA && paper.reading.sectionA.wordBank) || {} };
    } else if (qn <= 45) {
      for (const st of ((paper.reading && paper.reading.sectionB && paper.reading.sectionB.statements) || [])) {
        if (Number(st.num) === qn) return { section: "readingB", q: st };
      }
    } else {
      for (const p of ((paper.reading && paper.reading.sectionC && paper.reading.sectionC.passages) || [])) {
        for (const q of (p.questions || [])) {
          if (Number(q.num) === qn) return { section: "readingC", passage: p.label, q, passageObj: p };
        }
      }
    }
    return null;
  }

  function buildLocalQPayload(qn, session, paper) {
    const k = String(qn);
    const u = (session.answers && session.answers[k]) || "";
    const c = (paper.answers && paper.answers[k]) || "";
    const cf = (session.confidence && session.confidence[k]) || "sure";
    const el = (session.eliminated && session.eliminated[k]) || [];
    const hl = (session.highlights || []).filter(h => Number(h.qNum) === qn).map(h => h.text || "");
    const info = diagLookupQuestion(paper, qn);
    if (!info) return { q: qn, error: "not found" };
    if (info.section === "listening") {
      const opts = info.q.options || {};
      return {
        q: qn, section: "listening", group: info.group, chosen: u, key: c, conf: cf, elim: el, options: opts,
        option_cues: { chosen: diagLingCues(opts[u]), key: diagLingCues(opts[c]) }
      };
    }
    if (info.section === "readingA") {
      const wb = info.wordBank;
      const paras = (paper.reading && paper.reading.sectionA && paper.reading.sectionA.paragraphs) || [];
      const marker = `___${qn}___`;
      let win = "";
      for (let i = 0; i < paras.length; i++) {
        const pos = paras[i].indexOf(marker);
        if (pos >= 0) {
          win = `[ReadingA P${i + 1}] ...${paras[i].slice(Math.max(0, pos - 140), pos)}${paras[i].slice(pos, pos + 150)}...`;
          break;
        }
      }
      return { q: qn, section: "readingA", chosen: `${u}(${wb[u] || ""})`, key: `${c}(${wb[c] || ""})`, conf: cf, window: win, window_cues: diagLingCues(win), wordBank: wb };
    }
    if (info.section === "readingB") {
      const pmap = {};
      ((paper.reading && paper.reading.sectionB && paper.reading.sectionB.paragraphs) || []).forEach(p => { pmap[p.label] = p.text; });
      const stmt = info.q.text || "";
      return {
        q: qn, section: "readingB", statement: stmt, chosen_para: u, key_para: c, conf: cf,
        chosen_para_excerpt: (pmap[u] || "").slice(0, 420),
        key_para_excerpt: (pmap[c] || "").slice(0, 420),
        cues: { stmt: diagLingCues(stmt), key_para: diagLingCues(pmap[c] || "") }
      };
    }
    const opts = info.q.options || {};
    const paras = (info.passageObj && info.passageObj.paragraphs) || [];
    const srcSent = diagFindBestSent(paras, opts[c], info.q.stem);
    const chosenSent = diagFindBestSent(paras, opts[u], "");
    return {
      q: qn, section: "readingC", passage: info.passage, stem: info.q.stem, options: opts,
      chosen: u, key: c, conf: cf, elim: el, student_highlights: hl,
      key_evidence_sent: srcSent,
      chosen_echo_sent: chosenSent !== srcSent ? chosenSent : "",
      option_cues: { chosen: diagLingCues(opts[u]), key: diagLingCues(opts[c]), src_sent: diagLingCues(srcSent) }
    };
  }

  function executeLocalEvidenceTools(calls, session, paper, vocabAudit) {
    const outList = [];
    const logs = [];
    const vMap = vocabAudit || {};
    (calls || []).slice(0, 3).forEach(call => {
      const tname = (call && call.tool) || "";
      const args = (call && call.args && typeof call.args === "object") ? call.args : {};
      let resObj;
      if (tname === "fetch_questions") {
        const qs = parseDiagQNums(args.q_nums || args.qs || args.ids || args.questions || args.anomaly_qs || [], 8);
        resObj = qs.map(qn => buildLocalQPayload(qn, session, paper));
      } else if (tname === "contrast_with_solid") {
        const wq = parseDiagQNums(args.wrong_q || args.wrong || args.target_q || args.anomaly_qs || [], 2);
        const sq = parseDiagQNums(args.solid_q || args.solid || args.anchor_q || args.solid_qs || [], 2);
        if (wq.length && sq.length) {
          resObj = wq.length === 1
            ? { wrong_item: buildLocalQPayload(wq[0], session, paper), solid_counter_anchor: buildLocalQPayload(sq[0], session, paper) }
            : wq.map((w, i) => ({ wrong_item: buildLocalQPayload(w, session, paper), solid_counter_anchor: buildLocalQPayload(sq[Math.min(i, sq.length - 1)], session, paper) }));
        } else {
          resObj = { error: "请传入 wrong_q 与 solid_q 题号，例如 {\"wrong_q\": 48, \"solid_q\": 46}" };
        }
      } else if (tname === "fetch_context") {
        const sec = String(args.section || args.unit || args.type || (args.related_qs ? "readingC" : "")).toLowerCase();
        const sel = String(args.selector || args.passage || args.paragraphs || args.target || args.related_qs || "").trim();
        if (sec.includes("readingc") || sec.includes("passage") || (!sec && sel)) {
          const passages = (paper.reading && paper.reading.sectionC && paper.reading.sectionC.passages) || [];
          const nums = (sel.match(/\d+/g) || []).map(Number);
          const tp = (sel.toLowerCase().includes("two") || sel.toLowerCase().includes("p2") || sel === "2" || nums.some(n => n >= 51)) ? (passages[1] || passages[0]) : passages[0];
          const paras = (tp && tp.paragraphs) || [];
          const pMap = {};
          paras.forEach((p, idx) => { pMap[`P${idx + 1}`] = { text: p.slice(0, 520), ling: diagLingCues(p) }; });
          resObj = { passage: tp && tp.label, paragraphs: pMap };
        } else if (sec.includes("readingb")) {
          const want = new Set(sel.split(/[,;\s]+/).map(x => x.trim().toUpperCase()).filter(Boolean));
          const paras = ((paper.reading && paper.reading.sectionB && paper.reading.sectionB.paragraphs) || [])
            .filter(p => !want.size || want.has(p.label));
          const pMap = {};
          paras.slice(0, 4).forEach(p => { pMap[p.label] = { text: p.text.slice(0, 550), ling: diagLingCues(p.text) }; });
          resObj = { section: "readingB", paragraphs: pMap };
        } else if (sec.includes("readinga")) {
          const paras = (paper.reading && paper.reading.sectionA && paper.reading.sectionA.paragraphs) || [];
          resObj = { paragraphs: paras.slice(0, 3).map(p => p.slice(0, 560)), wordBank: paper.reading.sectionA.wordBank };
        } else if (sec.includes("listen")) {
          const qns = parseDiagQNums(sel, 5);
          resObj = { note: "实考 JSON 不含原文音轨文本，下附该题组全部选项与语言特征：", items: (qns.length ? qns : [1, 2, 3, 4]).map(n => buildLocalQPayload(n, session, paper)) };
        } else {
          resObj = { error: `未知 section=${sec}，可用值: readingC / readingB / readingA / listening` };
        }
      } else if (tname === "check_vocab_history") {
        const words = Array.isArray(args.words) ? args.words : (Array.isArray(args.vocab_focus) ? args.vocab_focus : []);
        const marked = {};
        (session.vocab || []).forEach(v => { marked[String(v.word || "").toLowerCase()] = v.source || ""; });
        const mp = {};
        words.slice(0, 15).forEach(w => {
          const lw = String(w || "").toLowerCase().trim();
          mp[lw] = { trainer_state: vMap[lw] || "unseen", marked_in_exam: marked[lw] || "" };
        });
        resObj = mp;
      } else {
        resObj = { error: `未知工具 ${tname}` };
      }
      let txt = JSON.stringify(resObj);
      if (txt.length > 3600) txt = txt.slice(0, 3580) + "...[TRUNCATED]";
      outList.push(`Tool=${tname} Args=${JSON.stringify(args)} => ${txt}`);
      logs.push({ tool: tname, args, chars: txt.length });
    });
    return { text: outList.join("\n"), logs };
  }

  async function runBrowserDiagnosticHarness(session, paper, aiConfig, userDisplayName, vocabAudit, onStep) {
    const digest = (global.ExamAnalytics && global.ExamAnalytics.buildContrastiveDigest)
      ? global.ExamAnalytics.buildContrastiveDigest(session, paper, vocabAudit)
      : { score_summary: {}, contrast_groups: [] };
    session._analyticsDigest = digest;
    session._correctMap = (paper && paper.answers) || {};

    const digestJson = JSON.stringify(digest);
    const historyLog = [`[STAGE-1 CONTRASTIVE DIGEST (${digestJson.length} chars)]\n${digestJson}`];
    const toolLogs = [];
    let totalPromptBytes = 0;
    let totalModel = "";
    let finalObj = null;
    const maxTurns = 3;

    for (let turn = 1; turn <= maxTurns; turn++) {
      const forceFinal = turn === maxTurns;
      const hint = forceFinal
        ? "FINAL TURN: 禁止再调用工具！请立即综合以上实证生成严格 JSON 格式的 {\"action\": \"final_report\", ...}。"
        : `Turn ${turn}/${maxTurns - 1}: 请先调用 1-3 个窄取证工具读出关键错题/稳对正例的题干与原文定位句并排查假熟词；若证据已充分也可直接输出 final_report。`;
      if (onStep) onStep(forceFinal ? `正在综合 ${toolLogs.length} 条本地取证记录生成深度诊断...` : `第 ${turn} 轮受控推理与局部取证...`);
      const fullPrompt = `${historyLog.join("\n\n")}\n\n[INSTRUCTION]\n${hint}`;
      totalPromptBytes += fullPrompt.length;
      const data = await postRawAiPrompt(HARNESS_DIAG_SYSTEM, fullPrompt, aiConfig, userDisplayName);
      if (data.model) totalModel = data.model;
      let obj;
      try {
        obj = extractJson(data.text);
      } catch (e) {
        if (forceFinal) {
          finalObj = { action: "final_report", executive_diagnosis: data.text.slice(0, 600), compound_lesions: [] };
          break;
        }
        historyLog.push(`[TURN ${turn} NOTE] 输出未通过 JSON 校验，请只输出严格 JSON。`);
        continue;
      }

      const act = obj.action || "";
      if (act === "final_report" || (Array.isArray(obj.compound_lesions) && act !== "call_tool" && act !== "call_tools")) {
        finalObj = obj;
        break;
      }

      if (forceFinal) {
        const rescue = `${historyLog.join("\n\n").slice(0, 18000)}\n\n[INSTRUCTION]\n工具调用已关闭，请立即以严格 JSON 输出 {"action": "final_report", ...}。`;
        totalPromptBytes += rescue.length;
        const r2 = await postRawAiPrompt(HARNESS_DIAG_SYSTEM, rescue, aiConfig, userDisplayName);
        finalObj = extractJson(r2.text);
        break;
      }

      const calls = act === "call_tools" && Array.isArray(obj.calls)
        ? obj.calls
        : (act === "call_tool" ? [{ tool: obj.tool, args: obj.args }] : []);
      if (calls.length) {
        const exec = executeLocalEvidenceTools(calls, session, paper, vocabAudit);
        exec.logs.forEach(l => toolLogs.push(l));
        historyLog.push(`[TURN ${turn} HYPOTHESIS] ${obj.hypothesis_update || obj.hypothesis || ""}\n[EVIDENCE]\n${exec.text}`);
      } else {
        historyLog.push(`[TURN ${turn}] 未识别指令，请调用取证工具或输出 final_report。`);
      }
    }

    if (!finalObj) throw new Error("认知诊断未能收敛出有效结构化报告");
    finalObj._generatedAt = Date.now();
    finalObj._model = totalModel;
    finalObj._harnessMeta = {
      turns: historyLog.length,
      toolCalls: toolLogs.length,
      toolSummary: toolLogs.map(t => t.tool),
      promptBytes: totalPromptBytes,
      digestBytes: digestJson.length
    };
    return finalObj;
  }

  function renderDeepOverviewBanner(session, paper, vocabAudit, hasReport, isLoading) {
    if (!global.ExamAnalytics || !global.ExamAnalytics.buildContrastiveDigest) return "";
    const d = global.ExamAnalytics.buildContrastiveDigest(session, paper, vocabAudit);
    const sg = d.behavioral_smoking_guns || {};
    const dw = (d.score_summary && d.score_summary.avg_dwell_s) || {};
    const pills = [];
    if ((sg.ruin_flips || []).length) pills.push(`<span class="tag-chip bad">🔄 改错手 ${(sg.ruin_flips || []).length} 题 (初选本已对!)</span>`);
    if ((sg.eliminated_the_correct_key || []).length) pills.push(`<span class="tag-chip bad">✂️ 亲手划掉正解 ${(sg.eliminated_the_correct_key || []).length} 题</span>`);
    if ((sg.false_known_vocab_hits || []).length) pills.push(`<span class="tag-chip warn">🎭 假熟/熟词僻义回归 ${(sg.false_known_vocab_hits || []).length} 词</span>`);
    if (dw.readingC_P1 > 0 && dw.readingC_P2 > 0 && dw.readingC_P2 < dw.readingC_P1 * 0.6) {
      pills.push(`<span class="tag-chip warn">⏱️ 终端篇耗时骤降 (P1 ${dw.readingC_P1}s → P2 ${dw.readingC_P2}s)</span>`);
    }
    const rb = (d.contrast_groups || []).find(g => g.unit === "ReadingB_Matching");
    if (rb && (rb.swapped_pairs || []).length) pills.push(`<span class="tag-chip warn">🔀 段落互换 ${rb.swapped_pairs.join(" ")}</span>`);

    return `
      <div class="card" style="border-color:rgba(99,102,241,0.45);background:linear-gradient(135deg, rgba(99,102,241,0.08), rgba(16,185,129,0.05));">
        <div class="card-head">
          <div>
            <div class="card-title">🧠 受控上下文 · 深层认知诊断引擎 (H2 Contrastive Harness)</div>
            <div style="font-size:0.79rem;color:var(--muted);margin-top:2px;">已通过 Stage-1 正反例对照降噪浓缩全卷 55 题过程遥测（0 Token）；点击启动多轮本地取证 → 证伪假说 → 10 秒考场微动作处方。</div>
          </div>
          <button class="pill-btn purple" ${isLoading ? "disabled" : ""} onclick="generateDeepDiagnosis()">
            ${isLoading ? "⏳ 取证证伪推理中…" : (hasReport ? "🔄 重新运行深度诊断" : "🚀 生成深度认知诊断报告")}
          </button>
        </div>
        ${pills.length ? `<div class="q-pill-list" style="margin-top:6px;">${pills.join("")}</div>` : `<div style="font-size:0.8rem;color:var(--green-text);">✨ Stage-1 未检测到高危改错/乱删正解信号，若仍有局部错题可点右侧按钮定位底层认知机制。</div>`}
      </div>
    `;
  }

  function linkQChips(str) {
    return escapeHtml(str).replace(/Q(\d{1,2})/g, '<button class="q-jump" style="padding:1px 6px;margin:0 2px;font-size:0.75rem;" onclick="scrollToQ($1)">Q$1</button>');
  }

  function renderDeepDiagnosisReport(session, paper, loadingKey, errorMsg, loadingStatusMsg) {
    const rep = session && session.aiReports && session.aiReports.deepDiag;
    const isLoading = loadingKey === "deepDiag";
    const meta = (rep && rep._harnessMeta) || {};
    const lesions = (rep && rep.compound_lesions) || [];
    const dives = (rep && rep.item_deep_dives) || [];
    const targets = (rep && rep.surgical_targets) || [];

    const banner = `
      <div class="rv-head-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;">
          <div>
            <h2 style="margin:0;font-size:1.15rem;">🧠 CET-6 深层认知诊断报告</h2>
            <p style="margin:4px 0 0;font-size:0.82rem;color:var(--muted);">
              拒绝“多背单词 / 粗心”废话标签 · 结合 CDM 认知诊断与二语习得加工机制 · 多轮对照取证证伪
              ${rep && rep._model ? ` · 模型 <code>${escapeHtml(rep._model)}</code>` : ""}
              ${meta.toolCalls != null ? ` · 本地取证 ${meta.toolCalls} 次 (${meta.turns} 轮)` : ""}
            </p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="pill-btn purple" ${isLoading ? "disabled" : ""} onclick="generateDeepDiagnosis()">
              ${isLoading ? `⏳ ${escapeHtml(loadingStatusMsg || "多轮取证诊断中…")}` : (rep ? "🔄 重新深度诊断" : "🚀 生成深度认知诊断")}
            </button>
            ${rep ? `<button class="pill-btn amber" onclick="syncDeepDiagTargetsToTrainer()">📤 回流精准靶词至刷词本</button>` : ""}
          </div>
        </div>
        ${errorMsg ? `<div style="margin-top:10px;padding:9px 12px;border-radius:8px;background:rgba(239,68,68,0.1);color:var(--red-text);font-size:0.82rem;">⚠️ ${escapeHtml(errorMsg)}</div>` : ""}
      </div>
    `;

    if (!rep) {
      return `<div class="rv-shell">${banner}<div class="card"><p style="font-size:0.86rem;color:var(--muted);margin:0;">点击右上角「🚀 生成深度认知诊断」，系统将先以 Stage-1 对照压缩摘要做首轮假说生成，再按需调用本地真题证据工具执行正反例证伪与句法/词汇边界核查，最后开出 10 秒内可执行的微动作处方与可自测探针。</p></div></div>`;
    }

    const lesionsHtml = lesions.map((les, idx) => `
      <div class="card" style="border-left:4px solid var(--accent);">
        <div class="card-head">
          <div class="card-title">🎯 潜因 #${idx + 1}：${escapeHtml(les.lesion_name || "未命名机制")}</div>
          <span class="tag-chip purple">${escapeHtml(les.cognitive_dimension || "CDM-Latent")}</span>
        </div>
        ${les.causal_mechanism ? `<p style="font-size:0.86rem;line-height:1.65;margin:6px 0;"><b>🧬 认知机制：</b>${linkQChips(les.causal_mechanism)}</p>` : ""}
        ${(les.positive_evidence || []).length ? `
          <div style="font-size:0.83rem;line-height:1.6;margin:8px 0;padding:8px 10px;background:var(--surface-sub);border-radius:8px;">
            <b>📌 实证锚点：</b><br>${les.positive_evidence.map(e => `• ${linkQChips(e)}`).join("<br>")}
          </div>
        ` : ""}
        ${les.falsification_check ? `<p style="font-size:0.83rem;color:var(--green-text);margin:6px 0;"><b>🛡️ 正例证伪：</b>${linkQChips(les.falsification_check)}</p>` : ""}
        ${les.micro_action ? `
          <div style="margin:8px 0;padding:10px 12px;border-radius:8px;border:1px solid rgba(16,185,129,0.35);background:rgba(16,185,129,0.06);font-size:0.84rem;line-height:1.6;">
            <b>⚡ 考场 &lt;10 秒微动作处方：</b>${linkQChips(les.micro_action)}
          </div>
        ` : ""}
        ${les.counterfactual_probe ? `
          <div style="margin-top:8px;">
            <button class="pill-btn ghost" style="font-size:0.78rem;padding:4px 10px;" onclick="(function(b){var el=b.nextElementSibling;var show=el.style.display==='none';el.style.display=show?'block':'none';b.textContent=show?'🙈 收起自测探针':'🧪 展开 30 秒反事实自测探针';})(this)">🧪 展开 30 秒反事实自测探针</button>
            <div style="display:none;margin-top:6px;padding:10px 12px;border-radius:8px;border:1px dashed var(--amber);background:var(--amber-soft);font-size:0.83rem;line-height:1.6;">
              ${linkQChips(les.counterfactual_probe)}
            </div>
          </div>
        ` : ""}
      </div>
    `).join("");

    const divesHtml = dives.length ? `
      <div class="card">
        <div class="card-head"><div class="card-title">🔬 错题 vs 稳对题对比剖析</div></div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${dives.map(d => `
            <div style="padding:8px 10px;background:var(--surface-sub);border-radius:8px;font-size:0.83rem;line-height:1.55;">
              <button class="q-jump" onclick="scrollToQ(${Number(d.q) || 1})">Q${escapeHtml(d.q)}</button>
              <span style="color:var(--muted);margin:0 6px;">对照稳对 ${d.contrast_q ? `<button class="q-jump" onclick="scrollToQ(${Number(d.contrast_q) || 1})">Q${escapeHtml(d.contrast_q)}</button>` : "-"}</span>
              <b>${escapeHtml(d.trap_mechanism || "")}</b> ${escapeHtml(d.why_distractor_seduced || "")}
            </div>
          `).join("")}
        </div>
      </div>
    ` : "";

    const targetsHtml = targets.length ? `
      <div class="card">
        <div class="card-head">
          <div class="card-title">🎯 精准回流靶点 (${targets.length} 项)</div>
          <button class="pill-btn amber" onclick="syncDeepDiagTargetsToTrainer()">📤 回流精准靶词至刷词本</button>
        </div>
        <div class="q-pill-list">
          ${targets.map(t => `<span class="tag-chip warn"><code>${escapeHtml(t.item || "")}</code> · Q${escapeHtml(t.q_ref || "?")} · ${escapeHtml(t.failure_locus || "")}</span>`).join("")}
        </div>
      </div>
    ` : "";

    return `
      <div class="rv-shell">
        ${banner}
        <div class="card" style="border-color:var(--accent);background:var(--surface-sub);">
          <div class="card-head">
            <div class="card-title">🩺 核心因果综述</div>
            ${rep.noise_filter_note ? `<span class="tag-chip good">基线防火墙已过滤噪声</span>` : ""}
          </div>
          <p style="font-size:0.9rem;line-height:1.7;margin:0;font-weight:500;">${linkQChips(rep.executive_diagnosis || "")}</p>
          ${rep.noise_filter_note ? `<p style="font-size:0.8rem;color:var(--muted);margin:8px 0 0;">🛡️ <b>高分稳态确认 / 噪声过滤：</b>${linkQChips(rep.noise_filter_note)}</p>` : ""}
        </div>
        ${lesionsHtml}
        ${divesHtml}
        ${targetsHtml}
      </div>
    `;
  }

  global.ExamReview = {
    buildWritingPrompt,
    buildTranslationPrompt,
    buildReadingCPrompt,
    buildReadingBPrompt,
    buildReadingAPrompt,
    extractJson,
    renderInlineAnnotatedText,
    renderLinkedRewrite,
    renderEssayModuleReport,
    renderReadingCReport,
    renderReadingBReport,
    renderReadingAReport,
    requestAiJson,
    executeLocalEvidenceTools,
    runBrowserDiagnosticHarness,
    renderDeepOverviewBanner,
    renderDeepDiagnosisReport
  };
})(window);
