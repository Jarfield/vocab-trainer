/* Process Telemetry Analyzer, Paragraph Re-read Heatmap, Cross-Paper SVG Growth Charts & AI Report Builder */
(function (global) {
  "use strict";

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

  function countWords(text) {
    const m = String(text || "").trim().match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g);
    return m ? m.length : 0;
  }

  function analyzeSession(session, paper) {
    const keys = (paper && paper.answers) || {};
    const details = [];
    let lRaw = 0, rRaw = 0;
    const secStats = {
      listening: { right: 0, total: 25 },
      readingA: { right: 0, total: 10 },
      readingB: { right: 0, total: 10 },
      readingC: { right: 0, total: 10 }
    };
    const matrix = { blind: [], lucky: [], gap: [], solid: [] };
    const flips = [];

    for (let num = 1; num <= 55; num++) {
      const k = String(num);
      const correct = keys[k] || "";
      const chosen = (session.answers && session.answers[k]) || "";
      const isRight = Boolean(chosen && chosen === correct);
      const conf = (session.confidence && session.confidence[k]) || "sure";
      const hist = (session.history && Array.isArray(session.history[k])) ? session.history[k] : [];
      const elim = (session.eliminated && Array.isArray(session.eliminated[k])) ? session.eliminated[k] : [];
      const sec = num <= 25 ? "listening" : num <= 35 ? "readingA" : num <= 45 ? "readingB" : "readingC";

      if (isRight) {
        secStats[sec].right += 1;
        if (num <= 15) lRaw += 1;
        else if (num <= 25) lRaw += 2;
        else if (num <= 35) rRaw += 0.5;
        else if (num <= 45) rRaw += 1;
        else rRaw += 2;
      }

      let quad = "solid";
      if (isRight && conf === "sure") quad = "solid";
      else if (isRight && conf !== "sure") quad = "lucky";
      else if (!isRight && conf === "sure") quad = "blind";
      else quad = "gap";
      matrix[quad].push(num);

      let flipOutcome = null;
      const nonEmptyHist = hist.filter(h => h && h.ans);
      if (nonEmptyHist.length >= 2) {
        const firstAns = nonEmptyHist[0].ans;
        const finalAns = chosen || nonEmptyHist[nonEmptyHist.length - 1].ans;
        if (firstAns !== finalAns) {
          if (firstAns !== correct && finalAns === correct) flipOutcome = "fix";
          else if (firstAns === correct && finalAns !== correct) flipOutcome = "ruin";
          else flipOutcome = "still_wrong";
          flips.push({
            num,
            chain: hist.map(h => h.ans || "空"),
            correct,
            outcome: flipOutcome,
            elim,
            conf
          });
        }
      }

      details.push({
        num, sec, chosen, correct, isRight, conf, quad, hist, elim, flipOutcome,
        dwellSec: Math.round(((session.dwellMs && session.dwellMs[num]) || 0) / 1000),
        causes: (session.causes && session.causes[k]) || []
      });
    }

    const listen710 = Math.round((lRaw / 35) * 178.5 + (lRaw > 0 ? 70 : 0));
    const read710 = Math.round((rRaw / 35) * 178.5 + (rRaw > 0 ? 70 : 0));
    const write710 = Math.round(((session.writingScore || 0) / 15) * 106.5);
    const trans710 = Math.round(((session.translationScore || 0) / 15) * 106.5);
    const total710 = Math.min(710, listen710 + read710 + write710 + trans710);

    const lAudioMarks = [];
    for (let n = 1; n <= 25; n++) {
      const h = session.history && session.history[String(n)];
      if (h && h.length && h[h.length - 1].audioSec != null) {
        lAudioMarks.push({
          num: n,
          audioSec: h[h.length - 1].audioSec,
          isRight: details[n - 1].isRight,
          submitted: !!session.submitted
        });
      }
    }

    const causeCounts = {};
    details.forEach(d => (d.causes || []).forEach(c => { causeCounts[c] = (causeCounts[c] || 0) + 1; }));

    // Paragraph re-read & dwell telemetry summary
    const paraMap = session.paraTelemetry || {};
    const paraStats = Object.keys(paraMap)
      .map(key => ({
        key,
        label: paraMap[key].label || key,
        section: paraMap[key].section || "",
        visits: Number(paraMap[key].visits || 0),
        dwellSec: Math.round((Number(paraMap[key].dwellMs || 0)) / 1000)
      }))
      .filter(p => p.visits > 0 || p.dwellSec > 0)
      .sort((a, b) => (b.visits - a.visits) || (b.dwellSec - a.dwellSec));

    const audioHotspots = (global.ExamWaveform && global.ExamWaveform.computeHotspots)
      ? global.ExamWaveform.computeHotspots(session, 6)
      : [];

    return {
      details, secStats, matrix, flips, lRaw, rRaw,
      listen710, read710, write710, trans710, total710,
      lAudioMarks, causeCounts, paraStats, audioHotspots,
      totalRight: secStats.listening.right + secStats.readingA.right + secStats.readingB.right + secStats.readingC.right
    };
  }

  // --- SVG Chart Builders (Zero Dependencies) ---
  function buildLineSvg(seriesList, labels, opts) {
    const W = 620, H = 220;
    const padL = 42, padR = 20, padT = 20, padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const yMin = opts.yMin != null ? opts.yMin : 0;
    const yMax = opts.yMax != null ? opts.yMax : 710;
    const n = labels.length;

    const xOf = (i) => n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW;
    const yOf = (v) => padT + plotH - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / Math.max(1, yMax - yMin)) * plotH;

    const isLight = typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") !== "dark";
    const bgHex = isLight ? "#fafaf9" : "#0b1220";
    const borderHex = isLight ? "#d6d3cb" : "#334155";
    const gridHex = isLight ? "#e5e7eb" : "#334155";
    const labelHex = isLight ? "#57534e" : "#94a3b8";
    const dotStroke = isLight ? "#ffffff" : "#0f172a";

    let grid = "";
    const ticks = opts.yTicks || [0, 200, 425, 550, 710];
    ticks.forEach(t => {
      const y = yOf(t);
      const isRef = opts.refLines && opts.refLines.some(r => r.val === t);
      grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="${isRef ? "#d97706" : gridHex}" stroke-width="${isRef ? 1.2 : 0.8}" stroke-dasharray="${isRef ? "5,4" : "2,3"}" opacity="${isRef ? 0.85 : 0.8}"/>`;
      grid += `<text x="${padL - 6}" y="${y + 4}" text-anchor="end" font-size="10" fill="${labelHex}">${t}</text>`;
    });

    if (opts.refLines) {
      opts.refLines.forEach(r => {
        const y = yOf(r.val);
        grid += `<text x="${W - padR}" y="${y - 4}" text-anchor="end" font-size="10" font-weight="700" fill="${isLight ? "#b45309" : (r.color || "#fde68a")}">${escapeHtml(r.label)}</text>`;
      });
    }

    let xLabels = "";
    labels.forEach((lbl, i) => {
      const x = xOf(i);
      xLabels += `<text x="${x}" y="${H - 10}" text-anchor="middle" font-size="10" fill="${labelHex}">${escapeHtml(lbl)}</text>`;
    });

    let paths = "";
    seriesList.forEach(s => {
      if (!s.values.length) return;
      const pts = s.values.map((v, i) => `${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(" ");
      if (s.values.length >= 2) {
        paths += `<polyline fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${pts}"/>`;
      }
      s.values.forEach((v, i) => {
        const cx = xOf(i).toFixed(1);
        const cy = yOf(v).toFixed(1);
        paths += `<circle cx="${cx}" cy="${cy}" r="4.2" fill="${s.color}" stroke="${dotStroke}" stroke-width="1.5"><title>${escapeHtml(s.name)} (${escapeHtml(labels[i])}): ${v}</title></circle>`;
        if (s.showVal) {
          paths += `<text x="${cx}" y="${Number(cy) - 8}" text-anchor="middle" font-size="10" font-weight="700" fill="${s.color}">${v}</text>`;
        }
      });
    });

    const legend = seriesList.map(s => `
      <span style="display:inline-flex;align-items:center;gap:5px;font-size:0.76rem;color:var(--muted);">
        <span style="width:10px;height:10px;border-radius:3px;background:${s.color};display:inline-block;"></span>${escapeHtml(s.name)}
      </span>
    `).join("");

    return `
      <div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:6px;">${legend}</div>
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:${bgHex};border:1px solid ${borderHex};border-radius:10px;display:block;">
        ${grid}${xLabels}${paths}
      </svg>
    `;
  }

  function renderCrossPaperDashboard(attempts, papersMeta) {
    const ordered = [...(attempts || [])]
      .filter(a => a && a.submitted)
      .sort((a, b) => (a.submittedAt || 0) - (b.submittedAt || 0));

    if (!ordered.length) {
      return `
        <div class="card">
          <div class="card-head"><div class="card-title">📈 跨套卷能力成长曲线</div></div>
          <p style="font-size:0.9rem;color:var(--muted);">
            完成至少 <b>1 套</b>模考并交卷后，这里将自动生成你的跨套卷 710 分制趋势曲线、过程健康度走势（自信错 / 蒙对假会 / 一改就错）及跨卷错因帕累托图。
          </p>
        </div>
      `;
    }

    const labels = ordered.map((at, idx) => {
      const m = String(at.paperId || "").match(/(\d{4})_(\d{2})/);
      const tag = m ? `${m[1].slice(2)}.${m[2]}` : `#${idx + 1}`;
      return `#${idx + 1} (${tag})`;
    });

    const totals = [];
    const listens = [];
    const reads = [];
    const blinds = [];
    const luckys = [];
    const ruins = [];
    const globalCauses = {};
    let totalVocab = 0;

    ordered.forEach(at => {
      const s = at._summary || {};
      totals.push(Number(s.total710 || 0));
      listens.push(Number(s.listen710 || 0));
      reads.push(Number(s.read710 || 0));
      blinds.push(Number(s.blindCnt || 0));
      luckys.push(Number(s.luckyCnt || 0));
      ruins.push(Number(s.ruinFlips || 0));
      totalVocab += Array.isArray(at.vocab) ? at.vocab.length : Number(s.vocabCnt || 0);
      Object.values(at.causes || {}).forEach(arr => {
        (arr || []).forEach(c => { globalCauses[c] = (globalCauses[c] || 0) + 1; });
      });
    });

    const latest = ordered[ordered.length - 1]._summary || {};
    const first = ordered[0]._summary || {};
    const deltaScore = (latest.total710 || 0) - (first.total710 || 0);

    const scoreSvg = buildLineSvg([
      { name: "总分 (710)", values: totals, color: "#38bdf8", showVal: true },
      { name: "听力 (248.5)", values: listens, color: "#a855f7", showVal: false },
      { name: "阅读 (248.5)", values: reads, color: "#22c55e", showVal: false }
    ], labels, {
      yMin: 0, yMax: 710,
      yTicks: [0, 200, 425, 550, 710],
      refLines: [
        { val: 425, label: "425 及格线", color: "#94a3b8" },
        { val: 550, label: "550 目标线", color: "#fde68a" }
      ]
    });

    const maxProc = Math.max(10, ...blinds, ...luckys, ...ruins) + 2;
    const healthSvg = buildLineSvg([
      { name: "🔴 自信做错", values: blinds, color: "#ef4444", showVal: true },
      { name: "🟠 蒙对假会", values: luckys, color: "#f59e0b", showVal: true },
      { name: "🔄 一改就错", values: ruins, color: "#c084fc", showVal: false }
    ], labels, {
      yMin: 0, yMax: maxProc,
      yTicks: [0, Math.round(maxProc / 2), maxProc]
    });

    // Global Pareto
    const causeEntries = Object.entries(globalCauses).sort((a, b) => b[1] - a[1]);
    const causeTotal = causeEntries.reduce((s, x) => s + x[1], 0) || 1;
    const paretoHtml = causeEntries.length ? causeEntries.map(([c, cnt]) => {
      const pct = Math.round((cnt / causeTotal) * 100);
      return `
        <div class="bar-row">
          <span class="bar-lbl">${escapeHtml(c)}</span>
          <div class="bar-track"><div class="bar-fill over" style="width:${pct}%"></div></div>
          <span class="bar-num">${cnt} 次 (${pct}%)</span>
        </div>
      `;
    }).join("") : `<p style="font-size:0.82rem;color:var(--muted);">复盘时给错题/蒙对题点选错因标签，这里会自动生成跨卷丢分帕累托图。</p>`;

    // Chronological comparison table (newest first)
    const rowsHtml = [...ordered].reverse().map((at) => {
      const origIdx = attempts.findIndex(x => x.id === at.id);
      const s = at._summary || {};
      const pMeta = (papersMeta || []).find(p => p.id === at.paperId);
      const dt = at.submittedAt ? new Date(at.submittedAt).toLocaleString() : "-";
      return `
        <tr>
          <td><b>${escapeHtml(pMeta ? pMeta.label : at.paperId)}</b><div style="font-size:0.72rem;color:var(--muted);">${dt}</div></td>
          <td><b style="color:${(s.total710 || 0) >= 550 ? "#86efac" : "#38bdf8"};">${s.total710 || "-"}</b></td>
          <td>${s.listen710 || "-"} / ${s.read710 || "-"}</td>
          <td>${s.totalRight || 0}/55</td>
          <td style="color:#fca5a5;">${s.blindCnt || 0}</td>
          <td style="color:#fde68a;">${s.luckyCnt || 0}</td>
          <td style="color:#e9d5ff;">${s.ruinFlips || 0}</td>
          <td>
            <button class="pill-btn" style="padding:3px 9px;" onclick="loadAttemptByIdx(${origIdx})">诊断报告</button>
            <button class="pill-btn red" style="padding:3px 8px;" onclick="deleteAttemptByIdx(${origIdx})">删</button>
          </td>
        </tr>
      `;
    }).join("");

    return `
      <div class="card">
        <div class="card-head">
          <div class="card-title">📈 跨套卷能力成长曲线（累计 ${ordered.length} 场模考）</div>
          <span class="tag-chip info">目标线 550+ ｜ 累计划出真题生词 ${totalVocab} 个</span>
        </div>
        <div class="kpi-grid">
          <div class="kpi-box">
            <div class="kpi-label">最新估分（较首套变化）</div>
            <div class="kpi-val" style="color:${(latest.total710 || 0) >= 550 ? "#86efac" : "#38bdf8"};">${latest.total710 || "-"}</div>
            <div class="kpi-sub">${ordered.length > 1 ? (deltaScore >= 0 ? `📈 +${deltaScore} 分` : `📉 ${deltaScore} 分`) : "首场基准模考"}</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">最高模考估分</div>
            <div class="kpi-val" style="color:#86efac;">${Math.max(...totals)}</div>
            <div class="kpi-sub">平均 ${Math.round(totals.reduce((a, b) => a + b, 0) / totals.length)} 分</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">最近一场高危盲区（自信错）</div>
            <div class="kpi-val" style="color:#fca5a5;">${latest.blindCnt || 0}</div>
            <div class="kpi-sub">越低说明判断校准越稳</div>
          </div>
          <div class="kpi-box">
            <div class="kpi-label">最近一场一改就错</div>
            <div class="kpi-val" style="color:#e9d5ff;">${latest.ruinFlips || 0}</div>
            <div class="kpi-sub">持续压到 ≤ 1 题为佳</div>
          </div>
        </div>

        <div class="split-pane">
          <div>
            <div style="font-size:0.86rem;font-weight:800;margin-bottom:6px;">🎯 710 分制成绩走势</div>
            ${scoreSvg}
          </div>
          <div>
            <div style="font-size:0.86rem;font-weight:800;margin-bottom:6px;">🧠 过程健康度走势（越低越好）</div>
            ${healthSvg}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div class="card-title">🔥 跨套卷累计错因帕累托（找到占 70% 丢分的主因）</div></div>
        ${paretoHtml}
      </div>

      <div class="card" style="overflow-x:auto;">
        <div class="card-head"><div class="card-title">📋 历次模考纵向对比表</div></div>
        <table class="growth-table">
          <thead>
            <tr>
              <th>试卷 / 时间</th>
              <th>总分</th>
              <th>听力 / 阅读</th>
              <th>客观对题</th>
              <th>🔴 自信错</th>
              <th>🟠 蒙对</th>
              <th>🔄 改错</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  function buildAiMarkdownReport(session, paper, a, vocabAudit) {
    const lines = [];
    lines.push(`# CET-6 线上全真模考过程诊断报告（二期完全体）`);
    lines.push(`- 试卷：${paper.title} (\`${paper.id}\`)`);
    lines.push(`- 总用时：${fmtSec(session.elapsedSec)} ｜ 预估总分：**${a.total710}/710**（听力 ${a.listen710} / 阅读 ${a.read710} / 写译自评 ${a.write710 + a.trans710}）`);
    lines.push(`- 板块表现：听力 ${a.secStats.listening.right}/25（${fmtSec(session.sectionSec.listening)}）｜ 选词 ${a.secStats.readingA.right}/10（${fmtSec(session.sectionSec.readingA)}）｜ 匹配 ${a.secStats.readingB.right}/10（${fmtSec(session.sectionSec.readingB)}）｜ 精读 ${a.secStats.readingC.right}/10（${fmtSec(session.sectionSec.readingC)}）`);
    lines.push(``);
    lines.push(`## 1. 2×2 信心诊断矩阵`);
    lines.push(`- 🔴 自信做错（高危盲区，${a.matrix.blind.length}题）：${a.matrix.blind.map(n => "Q" + n).join(", ") || "无"}`);
    lines.push(`- 🟠 蒙对/犹豫对（高危假会，${a.matrix.lucky.length}题）：${a.matrix.lucky.map(n => "Q" + n).join(", ") || "无"}`);
    lines.push(`- 🟡 犹豫/蒙错（能力缺口，${a.matrix.gap.length}题）：${a.matrix.gap.map(n => "Q" + n).join(", ") || "无"}`);
    lines.push(`- 🟢 稳对：${a.matrix.solid.length} 题`);
    lines.push(``);
    lines.push(`## 2. 改选路径诊断（共 ${a.flips.length} 题：改对 ${a.flips.filter(f => f.outcome === "fix").length} / 改错 ${a.flips.filter(f => f.outcome === "ruin").length}）`);
    a.flips.forEach(f => {
      lines.push(`- Q${f.num}: ${f.chain.join(" → ")}（正解 ${f.correct}，${f.outcome === "ruin" ? "一改就错" : f.outcome === "fix" ? "改对" : "错改错"}${f.elim.length ? `，曾排除 ${f.elim.join("/")}` : ""}）`);
    });
    if (a.paraStats.length) {
      lines.push(``);
      lines.push(`## 3. 阅读段落回看定位热点（Top 6）`);
      a.paraStats.slice(0, 6).forEach(p => {
        lines.push(`- ${p.label}：回看 ${p.visits} 次，累计停留 ${p.dwellSec}s`);
      });
    }
    if (a.audioHotspots.length) {
      lines.push(``);
      lines.push(`## 4. 听力精听高频重播热点`);
      a.audioHotspots.forEach(h => {
        lines.push(`- [${h.label}] 最高重播 ${h.maxCnt} 次`);
      });
    }
    lines.push(``);
    lines.push(`## 5. 重点复盘题明细（错题 + 蒙对假会）`);
    a.details.filter(d => !d.isRight || d.quad === "lucky").forEach(d => {
      const bits = [`Q${d.num}[${d.sec}] 选 ${d.chosen || "空"} / 正解 ${d.correct}`, d.quad];
      if (d.hist.length >= 2) bits.push(`改选:${d.hist.map(h => h.ans).join("->")}`);
      if (d.elim.length) bits.push(`排除:${d.elim.join("/")}`);
      if (d.causes.length) bits.push(`错因:${d.causes.join("+")}`);
      lines.push(`- ${bits.join(" | ")}`);
    });
    if (session.highlights && session.highlights.length) {
      const linked = session.highlights.filter(h => h.qNum);
      if (linked.length) {
        lines.push(``);
        lines.push(`## 5b. 考试中划出的题目定位句（共 ${linked.length} 处）`);
        linked.forEach(h => {
          lines.push(`- Q${h.qNum} (${h.paraKey}): "${h.text.slice(0, 120)}"`);
        });
      }
    }
    if (session.vocab && session.vocab.length) {
      lines.push(``);
      lines.push(`## 6. 划词标记生词（${session.vocab.length}个，含刷词器双向状态）`);
      session.vocab.forEach(v => {
        const st = vocabAudit && vocabAudit[v.word.toLowerCase()];
        const badge = st === "known" ? "⚠️ 刷词器曾标熟(假熟/熟词僻义!)" : st === "hard" ? "刷词器不熟" : st === "learned" ? "刷词器待验" : "词库外/新词";
        lines.push(`- **${v.word}** (${v.source}) — ${badge}`);
      });
    }
    if ((session.writingText || "").trim()) {
      lines.push(``);
      lines.push(`## 7. 我的写作（${countWords(session.writingText)}词，回删${session.writingBackspaces}次，用时${fmtSec(session.sectionSec.writing)}）`);
      lines.push(session.writingText.trim());
      if ((session.writingPauses || []).length) {
        lines.push(`> 写作卡壳停顿(>5s)：` + session.writingPauses.slice(-5).map(p => `${p.sec}s @ "${p.snippet}"`).join("；"));
      }
    }
    if ((session.translationText || "").trim()) {
      lines.push(``);
      lines.push(`## 8. 我的翻译（${countWords(session.translationText)}词，回删${session.translationBackspaces}次，用时${fmtSec(session.sectionSec.translation)}）`);
      lines.push(session.translationText.trim());
      if ((session.translationPauses || []).length) {
        lines.push(`> 翻译卡壳停顿(>5s)：` + session.translationPauses.slice(-5).map(p => `${p.sec}s @ "${p.snippet}"`).join("；"));
      }
    }
    lines.push(``);
    lines.push(`请结合以上过程数据，帮我：1) 诊断最致命的丢分与定位卡壳模式；2) 剖析「自信做错」「蒙对假会」和「假熟回归词」；3) 对写作和翻译逐句批改并升级到 550+/600+ 档。`);
    return lines.join("\n");
  }

  global.ExamAnalytics = {
    analyzeSession,
    renderCrossPaperDashboard,
    buildAiMarkdownReport
  };
})(window);
