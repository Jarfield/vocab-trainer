/* Interactive Listening Waveform, Sentence Segmentation, A-B Loop & Replay Hotspot Heatmap */
(function (global) {
  "use strict";

  const state = {
    peaks: [],          // normalized 0..1 amplitude bars
    duration: 0,
    sentences: [],      // [{ start, end }]
    loopActive: false,
    loopStart: null,
    loopEnd: null,
    rafId: null,
    lastBucketIdx: -1,
    decoding: false,
    error: ""
  };

  function reset() {
    state.peaks = [];
    state.duration = 0;
    state.sentences = [];
    state.loopActive = false;
    state.loopStart = null;
    state.loopEnd = null;
    state.lastBucketIdx = -1;
    state.decoding = false;
    state.error = "";
    stopRaf();
  }

  function stopRaf() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  }

  function detectSentences(channelData, sampleRate, duration) {
    // Compute RMS energy in 50ms windows
    const winSamples = Math.max(1, Math.floor(sampleRate * 0.05));
    const totalWins = Math.floor(channelData.length / winSamples);
    if (totalWins < 10) return [{ start: 0, end: duration }];

    const rms = new Float32Array(totalWins);
    let sumAll = 0;
    for (let w = 0; w < totalWins; w++) {
      let s = 0;
      const base = w * winSamples;
      // Stride by 4 for fast decoding on long 30-min MP3s
      let cnt = 0;
      for (let i = 0; i < winSamples; i += 4) {
        const v = channelData[base + i];
        s += v * v;
        cnt++;
      }
      const val = Math.sqrt(s / Math.max(1, cnt));
      rms[w] = val;
      sumAll += val;
    }

    const avg = sumAll / totalWins;
    const thresh = Math.max(0.008, avg * 0.28);
    const minSilenceWins = 9; // 0.45s silence splits a sentence

    const splitPoints = [0];
    let silentRun = 0;
    for (let w = 0; w < totalWins; w++) {
      if (rms[w] < thresh) {
        silentRun++;
      } else {
        if (silentRun >= minSilenceWins) {
          const midWin = w - Math.floor(silentRun / 2);
          const t = midWin * 0.05;
          if (t - splitPoints[splitPoints.length - 1] >= 2.2) {
            splitPoints.push(Number(t.toFixed(2)));
          }
        }
        silentRun = 0;
      }
    }
    if (duration - splitPoints[splitPoints.length - 1] >= 1.0) {
      splitPoints.push(Number(duration.toFixed(2)));
    } else if (splitPoints.length > 1) {
      splitPoints[splitPoints.length - 1] = Number(duration.toFixed(2));
    }

    // Subdivide overly long segments (>18s) at lowest-energy local valley
    const regions = [];
    for (let i = 0; i < splitPoints.length - 1; i++) {
      let a = splitPoints[i];
      let b = splitPoints[i + 1];
      while (b - a > 18) {
        const target = a + 10;
        const wStart = Math.max(0, Math.floor((target - 3) / 0.05));
        const wEnd = Math.min(totalWins - 1, Math.floor((target + 3) / 0.05));
        let bestW = Math.floor(target / 0.05);
        let bestV = Infinity;
        for (let w = wStart; w <= wEnd; w++) {
          if (rms[w] < bestV) { bestV = rms[w]; bestW = w; }
        }
        const cut = Number((bestW * 0.05).toFixed(2));
        regions.push({ start: a, end: cut });
        a = cut;
      }
      if (b - a >= 0.8) regions.push({ start: a, end: b });
    }
    return regions.length ? regions : [{ start: 0, end: duration }];
  }

  async function decodeArrayBuffer(arrBuf, onUpdate) {
    // Keep existing RAF loop alive; only clear decoded arrays
    state.peaks = [];
    state.duration = 0;
    state.sentences = [];
    state.error = "";
    state.decoding = true;
    if (onUpdate) onUpdate();
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) throw new Error("浏览器不支持 Web Audio API");
      const ctx = new AudioCtx();
      const audioBuf = await ctx.decodeAudioData(arrBuf);
      const ch = audioBuf.getChannelData(0);
      const duration = audioBuf.duration || 0;
      const barCount = 360;
      const step = Math.max(1, Math.floor(ch.length / barCount));
      const peaks = [];
      let maxPeak = 0.001;
      for (let i = 0; i < barCount; i++) {
        const start = i * step;
        const end = Math.min(ch.length, start + step);
        let p = 0;
        const stride = Math.max(1, Math.floor((end - start) / 120));
        for (let j = start; j < end; j += stride) {
          const v = Math.abs(ch[j]);
          if (v > p) p = v;
        }
        peaks.push(p);
        if (p > maxPeak) maxPeak = p;
      }
      state.peaks = peaks.map(p => Math.min(1, p / maxPeak));
      state.duration = duration;
      state.sentences = detectSentences(ch, audioBuf.sampleRate, duration);
      state.decoding = false;
      try { await ctx.close(); } catch (e) {}
    } catch (e) {
      state.decoding = false;
      state.error = e.message || "波形解码失败";
    }
    if (onUpdate) onUpdate();
  }

  async function decodeFile(file, onUpdate) {
    try {
      const arrBuf = await file.arrayBuffer();
      await decodeArrayBuffer(arrBuf, onUpdate);
    } catch (e) {
      state.decoding = false;
      state.error = e.message || "文件读取失败";
      if (onUpdate) onUpdate();
    }
  }

  async function decodeUrl(url, onUpdate) {
    state.peaks = [];
    state.duration = 0;
    state.sentences = [];
    state.error = "";
    state.decoding = true;
    if (onUpdate) onUpdate();
    try {
      const resp = await fetch(url);
      if (!resp.ok) throw new Error("音频加载失败 (HTTP " + resp.status + ")");
      const arrBuf = await resp.arrayBuffer();
      await decodeArrayBuffer(arrBuf, onUpdate);
    } catch (e) {
      state.decoding = false;
      state.error = "音频可直接播放（本地 file:// 打开时波形需通过在线地址或手动选择文件解码）";
      if (onUpdate) onUpdate();
    }
  }

  function findSentenceIndex(sec) {
    if (!state.sentences.length) return -1;
    for (let i = 0; i < state.sentences.length; i++) {
      if (sec >= state.sentences[i].start && sec <= state.sentences[i].end) return i;
    }
    for (let i = state.sentences.length - 1; i >= 0; i--) {
      if (sec >= state.sentences[i].start) return i;
    }
    return 0;
  }

  function jumpSentence(audioEl, delta) {
    if (!audioEl || !state.sentences.length) return null;
    const curIdx = findSentenceIndex(audioEl.currentTime || 0);
    const nextIdx = Math.max(0, Math.min(state.sentences.length - 1, curIdx + delta));
    const seg = state.sentences[nextIdx];
    audioEl.currentTime = seg.start;
    if (state.loopActive) {
      state.loopStart = seg.start;
      state.loopEnd = seg.end;
    }
    return { idx: nextIdx, seg };
  }

  function toggleSentenceLoop(audioEl) {
    if (!audioEl || !state.sentences.length) return false;
    if (state.loopActive) {
      state.loopActive = false;
      state.loopStart = null;
      state.loopEnd = null;
      return false;
    }
    const idx = findSentenceIndex(audioEl.currentTime || 0);
    const seg = state.sentences[Math.max(0, idx)];
    state.loopActive = true;
    state.loopStart = seg.start;
    state.loopEnd = seg.end;
    audioEl.currentTime = seg.start;
    audioEl.play().catch(() => {});
    return true;
  }

  function setCustomLoop(startSec, endSec, audioEl) {
    if (endSec <= startSec + 0.5) return;
    state.loopActive = true;
    state.loopStart = startSec;
    state.loopEnd = endSec;
    if (audioEl) {
      audioEl.currentTime = startSec;
      audioEl.play().catch(() => {});
    }
  }

  function clearLoop() {
    state.loopActive = false;
    state.loopStart = null;
    state.loopEnd = null;
  }

  function recordPlayBucket(sec, session) {
    if (!session) return;
    if (!session.audioBuckets || typeof session.audioBuckets !== "object") {
      session.audioBuckets = {};
    }
    const idx = Math.floor((sec || 0) / 2);
    if (idx >= 0 && idx !== state.lastBucketIdx) {
      session.audioBuckets[idx] = (session.audioBuckets[idx] || 0) + 1;
      state.lastBucketIdx = idx;
    }
  }

  function computeHotspots(session, limit) {
    const buckets = (session && session.audioBuckets) || {};
    const hotIndices = Object.keys(buckets)
      .map(k => ({ idx: Number(k), cnt: Number(buckets[k]) }))
      .filter(x => x.cnt >= 2)
      .sort((a, b) => a.idx - b.idx);
    if (!hotIndices.length) return [];

    // Merge contiguous 2s buckets into regions
    const regions = [];
    for (const item of hotIndices) {
      const last = regions[regions.length - 1];
      if (last && item.idx <= last.endIdx + 2) {
        last.endIdx = item.idx;
        last.maxCnt = Math.max(last.maxCnt, item.cnt);
        last.totalPlays += item.cnt;
      } else {
        regions.push({
          startIdx: item.idx,
          endIdx: item.idx,
          maxCnt: item.cnt,
          totalPlays: item.cnt
        });
      }
    }
    return regions
      .map(r => ({
        start: r.startIdx * 2,
        end: (r.endIdx + 1) * 2,
        maxCnt: r.maxCnt,
        label: `${fmt(r.startIdx * 2)}–${fmt((r.endIdx + 1) * 2)}`
      }))
      .sort((a, b) => b.maxCnt - a.maxCnt || a.start - b.start)
      .slice(0, limit || 6);
  }

  function drawCanvas(canvas, audioEl, session, answerPins) {
    if (!canvas) return;
    const dpr = Math.min(2, global.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width || 600));
    const h = Math.max(76, Math.floor(rect.height || 86));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Theme-aware background
    const isLight = typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") !== "dark";
    ctx.fillStyle = isLight ? "#f8fafc" : "#0b1220";
    ctx.fillRect(0, 0, w, h);

    const dur = state.duration || (audioEl && audioEl.duration) || 0;
    const cur = (audioEl && audioEl.currentTime) || 0;
    const buckets = (session && session.audioBuckets) || {};

    // Draw replay hotspot heat bands underneath waveform
    if (dur > 0) {
      Object.keys(buckets).forEach(k => {
        const cnt = Number(buckets[k]);
        if (cnt < 2) return;
        const idx = Number(k);
        const x1 = ((idx * 2) / dur) * w;
        const x2 = (((idx + 1) * 2) / dur) * w;
        ctx.fillStyle = cnt >= 4
          ? "rgba(239, 68, 68, 0.34)"
          : cnt === 3
          ? "rgba(249, 115, 22, 0.28)"
          : "rgba(245, 158, 11, 0.22)";
        ctx.fillRect(x1, 0, Math.max(2, x2 - x1), h);
      });
    }

    // Highlight current sentence segment
    if (dur > 0 && state.sentences.length) {
      const si = findSentenceIndex(cur);
      if (si >= 0) {
        const seg = state.sentences[si];
        const sx = (seg.start / dur) * w;
        const ex = (seg.end / dur) * w;
        ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
        ctx.fillRect(sx, 0, Math.max(2, ex - sx), h);
      }
    }

    // Highlight A-B loop region
    if (dur > 0 && state.loopActive && state.loopStart != null && state.loopEnd != null) {
      const lx = (state.loopStart / dur) * w;
      const rx = (state.loopEnd / dur) * w;
      ctx.fillStyle = "rgba(168, 85, 247, 0.24)";
      ctx.fillRect(lx, 0, Math.max(3, rx - lx), h);
      ctx.fillStyle = "#c084fc";
      ctx.fillRect(lx, 0, 2, h);
      ctx.fillRect(rx - 2, 0, 2, h);
    }

    // Draw waveform bars
    const peaks = state.peaks;
    if (peaks.length) {
      const barW = w / peaks.length;
      const midY = h * 0.54;
      const maxH = h * 0.42;
      const playedRatio = dur > 0 ? cur / dur : 0;
      for (let i = 0; i < peaks.length; i++) {
        const x = i * barW;
        const bh = Math.max(2, peaks[i] * maxH);
        const ratio = i / peaks.length;
        const bIdx = dur > 0 ? Math.floor((ratio * dur) / 2) : -1;
        const heat = Number(buckets[bIdx] || 0);
        if (heat >= 4) ctx.fillStyle = "#ef4444";
        else if (heat === 3) ctx.fillStyle = "#f97316";
        else if (heat === 2) ctx.fillStyle = "#eab308";
        else ctx.fillStyle = ratio <= playedRatio ? (isLight ? "#0284c7" : "#38bdf8") : (isLight ? "#cbd5e1" : "#334155");
        ctx.fillRect(x, midY - bh, Math.max(1.2, barW - 0.7), bh * 2);
      }
    } else {
      ctx.fillStyle = isLight ? "#64748b" : "#94a3b8";
      ctx.font = "12px sans-serif";
      ctx.fillText(state.decoding ? "正在自动解码听力波形与智能断句…" : (state.error || "听力音频已就绪，点击播放"), 14, h / 2 + 4);
    }

    // Draw Q1-Q25 answer pins on top strip
    if (dur > 0 && Array.isArray(answerPins)) {
      answerPins.forEach(pin => {
        const px = (pin.audioSec / dur) * w;
        ctx.fillStyle = pin.submitted
          ? (pin.isRight ? "#22c55e" : "#ef4444")
          : "#38bdf8";
        ctx.fillRect(px - 0.8, 0, 1.6, 16);
        ctx.beginPath();
        ctx.arc(px, 12, 4, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Playhead needle
    if (dur > 0) {
      const cx = (cur / dur) * w;
      ctx.fillStyle = isLight ? "#0f172a" : "#f8fafc";
      ctx.fillRect(cx - 1, 0, 2, h);
    }
  }

  function attach(canvas, audioEl, session, getPins, onStateText) {
    stopRaf();
    if (!canvas || !audioEl) return;

    canvas.onclick = (e) => {
      const dur = state.duration || audioEl.duration || 0;
      if (!dur) return;
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      audioEl.currentTime = ratio * dur;
      drawCanvas(canvas, audioEl, session, getPins ? getPins() : []);
    };

    const loopTick = () => {
      if (!document.body.contains(canvas)) { stopRaf(); return; }
      if (!audioEl.paused && !audioEl.ended) {
        recordPlayBucket(audioEl.currentTime, session);
        if (state.loopActive && state.loopStart != null && state.loopEnd != null) {
          if (audioEl.currentTime >= state.loopEnd) {
            audioEl.currentTime = state.loopStart;
          }
        }
      }
      drawCanvas(canvas, audioEl, session, getPins ? getPins() : []);
      if (onStateText && state.sentences.length) {
        const idx = findSentenceIndex(audioEl.currentTime || 0);
        const seg = state.sentences[idx];
        onStateText(
          `第 ${idx + 1}/${state.sentences.length} 句 (${fmt(seg.start)}–${fmt(seg.end)})` +
          (state.loopActive ? ` ｜ 🔁 循环中 (${fmt(state.loopStart)}–${fmt(state.loopEnd)})` : "")
        );
      }
      state.rafId = requestAnimationFrame(loopTick);
    };
    drawCanvas(canvas, audioEl, session, getPins ? getPins() : []);
    state.rafId = requestAnimationFrame(loopTick);
  }

  function exportCache() {
    if (!state.peaks.length || !state.duration) return null;
    return {
      duration: Number(state.duration.toFixed(2)),
      peaks: state.peaks.map(p => Number(p.toFixed(3))),
      sentences: state.sentences
    };
  }

  function restoreCache(obj) {
    if (!obj || !Array.isArray(obj.peaks) || !obj.peaks.length || !obj.duration) return false;
    state.peaks = obj.peaks;
    state.duration = Number(obj.duration);
    state.sentences = Array.isArray(obj.sentences) ? obj.sentences : [];
    state.decoding = false;
    state.error = "";
    return true;
  }

  global.ExamWaveform = {
    state,
    reset,
    decodeFile,
    decodeUrl,
    exportCache,
    restoreCache,
    findSentenceIndex,
    jumpSentence,
    toggleSentenceLoop,
    setCustomLoop,
    clearLoop,
    computeHotspots,
    drawCanvas,
    attach
  };
})(window);
