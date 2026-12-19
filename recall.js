// Shared by the practice dialog and the offline timing simulation.
function nextReview(level, previous, trials, now, pace) {
  const fast = level === "fast";
  if (fast && (!previous || previous.once)) return null;
  const gap = {miss:3, help:8, slow:20, fast:20}[level];
  const ms = {miss:10000, help:15000, slow:30000, fast:30000}[level];
  return { once:fast, level, due:trials + Math.ceil(gap * pace), after:now + ms * pace };
}

// One prompt per spelling. Recall progress is separate from the per-sense cloud records.
if (typeof module !== "undefined") module.exports = nextReview;
else (() => {
  const el = id => document.getElementById(id);
  const dialog = el("recall");
  const entries = new Map();
  const pairs = new Map();
  for (const group of [
    "adapt 适应 · adopt 采纳、收养 · adept 熟练的",
    "effective 有效果 · efficient 有效率 · effect 效果 · affect 影响",
    "economic 经济的 · economical 节约的",
    "compliment 称赞 · complement 补足",
    "stationary 静止的 · stationery 文具",
    "principle 原则 · principal 主要的、校长",
    "personal 个人的 · personnel 人员",
    "sensible 明智的 · sensitive 敏感的",
    "implicit 含蓄的 · explicit 明确的",
    "assure 向人保证 · ensure 确保结果 · insure 投保",
    "considerable 相当大的 · considerate 体贴的",
    "subtle 微妙的 · slight 轻微的 · delicate 精细而易受影响的",
    "desert 沙漠、抛弃 · dessert 甜点",
    "access 进入、使用权 · assess 评估 · excess 过量",
    "precede 在前 · proceed 继续",
    "infer 推断 · imply 暗示",
    "attitude 态度 · altitude 海拔 · latitude 纬度",
    "conscious 有意识的 · conscientious 认真的",
    "assume 假设、承担 · consume 消耗 · resume 恢复",
    "contract 合同、收缩 · contact 联系 · contrast 对比",
    "comprehensive 全面的 · comprehension 理解 · compulsory 强制的",
    "preserve 保存 · reserve 预留 · deserve 值得",
    "perspective 视角 · prospective 潜在的、未来的",
    "classic 经典的 · classical 古典的",
    "continual 反复发生的 · continuous 连续不断的",
    "objective 客观的、目标 · subjective 主观的",
    "emerge 出现 · merge 合并 · immerse 浸入",
    "industrial 工业的 · industrious 勤奋的",
    "suspect 怀疑 · expect 预期 · inspect 检查",
    "vague 模糊的 · ambiguous 有歧义的",
    "cite 引用 · site 地点 · sight 视力、景象",
    "expand 扩大 · expend 耗费 · extend 延伸",
    "respect 尊重 · respective 各自的 · irrespective 不考虑的",
    "conserve 保护、节约 · conservative 保守的 · conservation 保护",
    "valuable 很有价值的 · invaluable 极宝贵的 · worthless 无价值的",
    "confirm 确认 · conform 遵守 · confront 面对",
    "discrete 分离的 · discreet 谨慎的",
    "arise 出现 · raise 提高、筹集 · rise 上升",
    "consequent 随之而来的 · subsequent 随后的 · frequent 频繁的",
    "attribute 归因于 · contribute 促成 · distribute 分发"
  ]) for (const item of group.split(" · ")) pairs.set(item.split(" ")[0], group);
  const bridges = {
    account: "account for 可表示解释、占比。另记 bank account 银行账户。",
    novel: "a novel approach 新颖的方法，a novel 作名词指小说。",
    sound: "sound advice 可靠的建议。另记 sound 作名词指声音，作动词可表示听起来。",
    charge: "联想把某物加上去。给账单加费用、给人加罪名、给电池充电。",
    approach: "靠近目标的路 → 走近、接洽、解决问题的方法。",
    issue: "从源头发出 → 发行、发出。讨论中提出来的事就是议题。",
    stem: "植物从茎上长出 → stem from 源于。另记 stem the flow 阻止流动。",
    address: "把话对准听众就是致辞，把注意力对准问题就是着手处理。",
    volume: "想象一大卷书，放进箱里占体积，朗读时调音量。",
    absorb: "海绵吸水，头脑吸收知识，好故事吸引注意力。",
    reflect: "镜面反射光，现象反映问题，把思绪转回来就是反思。",
    contract: "签合同用名词，肌肉收缩、感染疾病用动词。注意词性和重音。",
    grasp: "手抓住绳子，脑子抓住要点，就理解了。",
    conduct: "指挥、实施用动词，行为举止用名词。",
    extract: "从整体取出一部分 → 提取、摘录、提取物。"
  };
  const pronunciation = {
    conduct:"n. /ˈkɑːndʌkt/ 行为 · v. /kənˈdʌkt/ 实施、指挥",
    contract:"n. /ˈkɑːntrækt/ 合同 · v. /kənˈtrækt/ 收缩、感染",
    object:"n. /ˈɑːbdʒekt/ 物体 · v. /əbˈdʒekt/ 反对",
    abuse:"n. /əˈbjuːs/ · v. /əˈbjuːz/",
    resume:"v. /rɪˈzuːm/ 恢复 · résumé /ˈrezəmeɪ/ 简历",
    project:"n. /ˈprɑːdʒekt/ 项目 · v. /prəˈdʒekt/ 投射"
  };
  function compare() {
    const target = el("rcTwin").value.trim().toLowerCase();
    const match = target && [...entries.keys()].find(w=>w.toLowerCase() === target);
    const other = match && match !== word ? entries.get(match) : null;
    el("rcCompare").textContent = !target ? (pairs.get(word) || "")
      : other ? match + " · " + other.map(c=>c.zh).join(" / ") + "　" + (window.recallPhrases?.[match] || "")
      : "请输入本书中另一个完整的英文单词";
    return other;
  }
  let clues, started;
  function buildClues(cards) {
    const sense = cards[(run.misses[word] || 0) % cards.length];
    const options = {
      mix: activeBook === "cet6" && window.learnLinks?.[sense.id],
      pair: window.recallPhrases?.[word],
      cue: bridges[word] || window.recallCue?.(word),
      note: run.notes[word],
      initial: cards.some(c => firstHint(c.zh)) && hintText(cards)
    };
    const ids = ["mix","pair","cue","note","initial"].filter(id => options[id]);
    const first = run.style === "auto" ? (run.misses[word] || 0) % ids.length : ids.indexOf(run.style);
    if (first > 0) ids.push(...ids.splice(0, first));
    return ids.map(id => ({ id, text: options[id] }));
  }
  let key, run, word, revealed, mode, pending, timer, saved, hinted;
  const fresh = words => ({ todo: words, total: words.length, trials: 0, retry: {} });

  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(run));
      saved = true;
    } catch { saved = false; }
  }

  function open() {
    if (appMode === "evaluate" && ["counting", "timeout_reveal", "known_flash"].includes(evalPhase)) togglePause();
    entries.clear();
    for (const card of ALL_CARDS) {
      if (!entries.has(card.w)) entries.set(card.w, []);
      entries.get(card.w).push(card);
    }
    key = getActiveStorageKey() + "_recall_v1";
    saved = true;
    try { run = JSON.parse(localStorage.getItem(key)); } catch { run = null; }
    const words = [...entries.keys()];
    if (!run || run.all?.total !== words.length || !run.all.todo.every(w => entries.has(w))) {
      run = { all: fresh(words), missed: [], hard: null };
    }
    run.notes ||= {};
    run.hints ||= {};
    run.misses ||= {};
    run.twins ||= {};
    run.style ||= "auto";
    run.pace ||= 1;
    el("rcStyle").value = run.style;
    el("rcPace").value = String(run.pace);
    run.sweep ??= activeBook === "cet6";
    el("rcSweep").checked = run.sweep;
    mode = run.mode === "hard" && run.hard ? "hard" : "all";
    el("rcTitle").textContent = BOOK_MAP[activeBook].label + " · 英译中";
    dialog.showModal();
    render();
  }

  function render() {
    clearTimeout(timer);
    revealed = false;
    started = Date.now();
    el("rcPair").textContent = el("rcCompare").textContent = "";
    el("rcMore").hidden = true;
    el("rcMore").open = false;
    el("rcLong").textContent = "";
    for (const id of ["rcSpeak","rcSlow","rcHelp"]) el(id).hidden = true;
    el("rcHint").hidden = true;
    el("rcSweep").disabled = false;
    el("rcPlan").hidden = mode !== "all";
    el("rcNote").hidden = true;
    el("rcTwin").hidden = true;
    el("rcTwin").value = "";
    el("rcNote").value = "";
    const round = run[mode];
    const retries = Object.entries(round.retry).sort((a,b) => a[1].due - b[1].due);
    // At most one retry between new words, so even a difficult deck keeps moving.
    const ready = retries.find(([,r]) => r.due <= round.trials && r.after <= Date.now());
    pending = ready && (!round.lastRetry || !round.todo.length) ? ready[0] : null;
    if (mode === "all" && run.sweep && round.todo.length) pending = null;
    word = pending || round.todo[0];
    const seen = round.total - round.todo.length;
    el("rcAll").setAttribute("aria-pressed", mode === "all");
    el("rcHard").setAttribute("aria-pressed", mode === "hard");
    el("rcHard").disabled = !run.missed.length;
    el("rcHard").textContent = "错词复测 · " + run.missed.length;
    el("rcBar").max = round.total;
    el("rcBar").value = seen;
    el("rcStats").textContent = "已测 " + seen + " / " + round.total + " 词　待巩固 " + retries.length;
    if (mode === "all" && run.sweep && round.todo.length && round.clock?.n >= 30) {
      const left = Math.ceil(round.clock.ms / round.clock.n * round.todo.length / 60000);
      el("rcStats").textContent += " · 按实测速度扫完首轮约剩 " + left + " 分钟（不含复测）";
    }
    el("rcAnswer").textContent = el("rcCue").textContent = "";
    el("rcMiss").hidden = true;
    el("rcNext").disabled = false;
    el("rcFoot").textContent = saved ? "空格翻卡或秒答 · 回车忘记 · H 提示 · 错词需间隔答对两次" : "浏览器无法保存进度，请勿刷新";
    if (!word && retries.length) {
      // Tail of a short deck: never count an immediate repeat as recall.
      const first = retries.reduce((a,b) => a[1].after < b[1].after ? a : b);
      if (first[1].after <= Date.now()) {
        pending = word = first[0];
      } else {
        el("rcWord").textContent = "休息一下";
        el("rcMeta").textContent = "稍后再凭记忆说出中文，也可以退出后继续。";
        el("rcNext").disabled = true;
        el("rcNext").textContent = Math.ceil((first[1].after - Date.now()) / 1000) + " 秒后复测";
        timer = setTimeout(render, 1000);
        return;
      }
    }
    if (!word) {
      el("rcWord").textContent = mode === "all" ? "全书已测完" : "错词复测完成";
      el("rcMeta").textContent = "本轮共 " + round.trials + " 次回想，错词清单已保留。";
      el("rcNext").textContent = mode === "all" ? "乱序再测全书" : "返回全书";
      return;
    }
    const cards = entries.get(word);
    clues = buildClues(cards);
    hinted = Number(run.hints[word]) || 0;
    el("rcSpeak").hidden = false;
    el("rcWord").textContent = word;
    el("rcMeta").textContent = (pending ? "再测 · " : "") + [...new Set(cards.map(c => c.pos))].join(" / ") + " · " + cards.length + " 张释义卡";
    showHint();
    el("rcNext").textContent = "看中文　Space";
  }

  function showHint() {
    const labels = {mix:"口语短句", pair:"英文搭配", note:"我的笔记", cue:"联想助记", initial:"中文首字"};
    el("rcHint").hidden = !clues[hinted];
    if (clues[hinted]) el("rcHint").textContent = "提示 · " + labels[clues[hinted].id] + " H";
    const clue = clues[hinted-1];
    if (clue?.id === "mix") renderMixedLine(el("rcCue"), word, clue.text);
    else el("rcCue").textContent = clue?.text || "先说中文，再翻卡";
    if (hinted) el("rcFoot").textContent = "已用提示 · 本次将加入复测";
  }

  function grade(level) {
    if (!revealed) return;
    if (hinted && level !== "miss") level = "help";
    const ok = level === "fast";
    if (!ok) run.misses[word] = (run.misses[word] || 0) + 1;
    delete run.hints[word];
    const round = run[mode];
    round.trials++;
    // Include time spent reading the answer. Ignore long interruptions and synthetic double clicks.
    const elapsed = Date.now() - started;
    if (!pending && elapsed >= 500 && elapsed <= 60000) {
      round.clock ||= {n:0,ms:0};
      round.clock.n++;
      round.clock.ms += elapsed;
    }
    round.lastRetry = Boolean(pending);
    if (!pending) round.todo.shift();
    const review = nextReview(level, round.retry[word], round.trials, Date.now(), run.pace);
    if (review) {
      if (!run.missed.includes(word)) run.missed.push(word);
      round.retry[word] = review;
    } else {
      delete round.retry[word];
    }
    persist();
    render();
  }

  function advance() {
    if (el("rcNext").disabled) return;
    if (!word) {
      if (mode === "hard") run.hard = null;
      else run.all = fresh(shuffleArray([...entries.keys()]));
      mode = "all";
      run.mode = mode;
      persist();
      render();
    } else if (revealed) grade("fast");
    else {
      revealed = true;
      el("rcSweep").disabled = true;
      el("rcHint").hidden = true;
      el("rcNote").hidden = false;
      el("rcNote").value = run.notes[word] || "";
      const cards = entries.get(word);
      el("rcAnswer").textContent = cards.map(c => [
        word === "conduct" && c.si > 1 ? "v." : c.pos,c.zh
      ].filter(Boolean).join(" ")).join("\n");
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      el("rcMeta").textContent = (pronunciation[word] || (cards[0].ph ? "/" + cards[0].ph + "/" : "")) + " · " + seconds + " 秒翻卡 · 曾需巩固 " + (run.misses[word] || 0) + " 次";
      el("rcCue").textContent = "";
      el("rcMore").hidden = false;
      el("rcLong").textContent = bridges[word] || window.recallCue?.(word) || "";
      el("rcPair").textContent = window.recallPhrases?.[word] || "";
      el("rcTwin").hidden = false;
      el("rcTwin").value = run.twins[word] || "";
      compare();
      el("rcMiss").hidden = false;
      el("rcSlow").hidden = el("rcHelp").hidden = Boolean(hinted);
      el("rcNext").textContent = hinted ? "靠提示 · 继续" : "秒答 4";
      el("rcFoot").textContent = "有遗漏选忘记 · 独立想全但较慢选迟疑";
    }
  }

  function firstHint(zh) {
    const chars = zh.split(/[，,；;、。]/)[0].match(/[\u4e00-\u9fff]/g) || [];
    return chars.length > 1 ? chars[0] + "＿".repeat(Math.min(chars.length-1, 6)) : "";
  }
  function hintText(cards) {
    return cards.map(c => firstHint(c.zh) || "？").join(" / ") + "　· 再想一次";
  }
  el("rcHint").onclick = () => {
    if (revealed || !word || !clues[hinted]) return;
    run.hints[word] = ++hinted;
    showHint();
    persist();
  };
  el("rcSweep").onchange = e => {
    run.sweep = e.target.checked;
    e.target.blur();
    persist();
    render();
  };
  el("recallStart").onclick = open;
  el("rcSpeak").onclick = () => speakText(word);
  el("rcStyle").onchange = e => {
    run.style = e.target.value;
    if (word && !revealed && !hinted) { clues = buildClues(entries.get(word)); showHint(); }
    persist();
    e.target.blur();
  };
  el("rcPace").onchange = e => { run.pace = Number(e.target.value); persist(); e.target.blur(); };
  el("rcClose").onclick = () => dialog.close();
  dialog.onclose = () => clearTimeout(timer);
  el("rcNext").onclick = advance;
  el("rcMiss").onclick = () => grade("miss");
  el("rcSlow").onclick = () => grade("slow");
  el("rcHelp").onclick = () => grade("help");
  el("rcTwin").oninput = e => {
    if (compare()) run.twins[word] = e.target.value.trim();
    else delete run.twins[word];
    persist();
  };
  el("rcNote").oninput = e => {
    run.notes[word] = e.target.value;
    persist();
    if (!saved) el("rcFoot").textContent = "浏览器无法保存进度，请勿刷新";
  };
  el("rcAll").onclick = () => { run.mode = mode = "all"; persist(); render(); };
  el("rcHard").onclick = () => {
    if (!run.hard || (!run.hard.todo.length && !Object.keys(run.hard.retry).length)) {
      run.hard = fresh(shuffleArray(run.missed));
    }
    run.mode = mode = "hard";
    persist();
    render();
  };
  document.addEventListener("keydown", e => {
    if (!dialog.open) return;
    if (e.target === el("rcSweep") && e.code === "Space") return;
    if (e.isComposing || e.target === el("rcNote") || e.target === el("rcTwin")) {
      if (!e.isComposing && e.key === "Enter") {
        e.preventDefault();
        el("rcNext").focus();
      }
      return;
    }
    if (e.target.closest("#rcPrefs") || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.tagName === "SUMMARY" && e.key === "Enter") return;
    if (["1","2","3","4","h","H"].includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) {
        if (e.code === "KeyH") el("rcHint").click();
        else grade(["miss","help","slow","fast"][Number(e.key)-1]);
      }
      return;
    }
    if (!["Space","Enter","NumpadEnter"].includes(e.code)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (e.code === "Space") advance();
    else if (revealed) grade("miss");
    else if (word) advance();
  });
})();
