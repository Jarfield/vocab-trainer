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

  // --- AI Gateway Request ---
  async function requestAiJson(modKey, session, paper, aiConfig, userDisplayName) {
    let spec;
    if (modKey === "writing") spec = buildWritingPrompt(session, paper);
    else if (modKey === "translation") spec = buildTranslationPrompt(session, paper);
    else if (modKey === "readingC") spec = buildReadingCPrompt(session, paper);
    else if (modKey === "readingB") spec = buildReadingBPrompt(session, paper);
    else if (modKey === "readingA") spec = buildReadingAPrompt(session, paper);
    else throw new Error("未知模块：" + modKey);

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
      body: JSON.stringify({ system: spec.system, prompt: spec.prompt })
    });
    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data || !data.ok) {
      throw new Error((data && data.error) || `AI 服务请求失败 (HTTP ${resp.status})`);
    }
    const parsed = extractJson(data.text);
    parsed._generatedAt = Date.now();
    parsed._model = data.model || "";
    return parsed;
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
    requestAiJson
  };
})(window);
