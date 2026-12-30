// Swar Studio — Simple Vanilla JavaScript Client

const DEFAULT_SCRIPT = `Imagine karo tum online shopping kar rahe ho.

Tumne Pay Now button click kiya, lekin internet slow hone ki wajah se response nahi aaya.

Tumne socha payment nahi hui, aur dobara button click kar diya.

Aur suddenly… tumhare account se do baar paise deduct ho gaye!

Ye sirf tumhare saath nahi hota. Ye ek real-world software engineering problem hai.

But why does this happen?

Jab user payment request send karta hai, network delay ya timeout ki wajah se response late aa sakta hai.

Lekin iska matlab ye nahi ki payment process nahi hui.

Agar application same request dobara process kar de, toh duplicate payment create ho sakti hai.

Ab iska solution kya hai?

Developers use karte hain Idempotency Keys.

Jab payment request generate hoti hai, backend us request ke saath ek unique key attach karta hai.

Agar same request dobara aati hai, toh system usse new payment ki tarah process nahi karta.

Instead, pehle wale result ko return karta hai.

Frontend par Pay Now button temporarily disable karna bhi helpful hai, lekin sirf button disable karna complete solution nahi hai.

Actual protection backend par implement honi chahiye.

Agar tum sirf technology use nahi, balki uske peeche ki engineering bhi samajhna chahte ho, toh abhi YouTube par CODING BYTES ko Subscribe karo aur Instagram par @coding_bytes ko Follow karo!

Yahan milenge real-world tech problems, smart solutions aur aisi knowledge jo tumhari coding skills ko next level tak le jaayegi.

Subscribe karo, Follow karo aur technology ke saath updated raho!

CODING BYTES — REAL TECH. REAL SOLUTIONS!`;

const VOICES = [
  {
    id: "Charon",
    name: "Rohan",
    archetype: "Deep Explainer",
    desc: "Baritone, crisp Hindi-English articulation for tech breakdowns.",
    avatar: "./images/rohan.jpg",
    note: "Confident Indian male software engineer voice, deep warm studio baritone, clear natural Hindi-English (Hinglish) accent from India, crisp diction on English tech terms.",
  },
  {
    id: "Puck",
    name: "Arjun",
    archetype: "Energetic Creator",
    desc: "Bright, punchy pacing ideal for YouTube Shorts and Reels.",
    avatar: "./images/arjun.jpg",
    note: "Energetic young Indian male tech YouTuber speaking natural Hinglish with relatable warmth, brisk conversational pacing, engaging inflection on hooks and strong punch on the CTA.",
  },
  {
    id: "Fenrir",
    name: "Vikram",
    archetype: "Documentary Host",
    desc: "Grounded, composed tone with dramatic storytelling pauses.",
    avatar: "./images/vikram.jpg",
    note: "Warm, authoritative Indian male documentary narrator speaking natural Hindi-English (Hinglish), steady confident cadence with deliberate suspenseful pauses.",
  },
];

const STYLES = [
  {
    id: "explainer",
    label: "Tech Explainer",
    prompt:
      "Confident, clear Indian male educator speaking natural Hinglish. Balanced conversational pace, clean emphasis on 'Idempotency Keys', natural pauses, and upbeat closing sign-off.",
  },
  {
    id: "reel",
    label: "Fast Reel",
    prompt:
      "High-energy Indian male tech content creator recording a Reel in natural Hinglish. Crisp hook delivery, dynamic suspense on 'do baar paise deduct ho gaye', brisk rhythm, and punchy CTA.",
  },
  {
    id: "calm",
    label: "Calm Deep Dive",
    prompt:
      "Calm, articulate Indian male senior engineer explaining system design in natural Hinglish. Measured pacing, thoughtful pauses, clear diction.",
  },
  {
    id: "dramatic",
    label: "Bold Story",
    prompt:
      "Compelling Indian male documentary host narrating a real-world engineering problem in Hinglish. Build tension in the opening lines and finish strongly on 'CODING BYTES'.",
  },
];

const state = {
  view: "studio",
  voiceId: "Charon",
  styleId: "explainer",
  direction: STYLES[0].prompt,
  language: "hi-IN",
  model: "gemini-3.8-flash-tts",
  script: DEFAULT_SCRIPT,
  speed: 1,
  takes: [],
  activeTakeId: null,
  segmentsMap: {},
  isGenerating: false,
  isBatchRunning: false,
  playingSegmentId: null,
  takeCounter: 1,
  timerId: null,
  elapsed: 0,
};

// DOM references
const el = {
  brandBtn: document.getElementById("brandBtn"),
  navLinks: document.querySelectorAll(".nav-link"),
  takesNavBtn: document.getElementById("takesNavBtn"),
  headerGenerateBtn: document.getElementById("headerGenerateBtn"),
  sideGenerateBtn: document.getElementById("sideGenerateBtn"),
  playOrGenerateBtn: document.getElementById("playOrGenerateBtn"),
  restartBtn: document.getElementById("restartBtn"),
  downloadBtn: document.getElementById("downloadBtn"),
  speedControls: document.getElementById("speedControls"),
  metaLine: document.getElementById("metaLine"),
  errorBanner: document.getElementById("errorBanner"),
  errorText: document.getElementById("errorText"),
  dismissErrorBtn: document.getElementById("dismissErrorBtn"),
  masterAudio: document.getElementById("masterAudio"),
  segmentAudio: document.getElementById("segmentAudio"),
  deckTitle: document.getElementById("deckTitle"),
  deckMeta: document.getElementById("deckMeta"),
  timecode: document.getElementById("timecode"),
  waveformCanvas: document.getElementById("waveformCanvas"),
  waveLoading: document.getElementById("waveLoading"),
  waveElapsed: document.getElementById("waveElapsed"),
  scriptEditor: document.getElementById("scriptEditor"),
  charCount: document.getElementById("charCount"),
  devanagariBtn: document.getElementById("devanagariBtn"),
  tightenBtn: document.getElementById("tightenBtn"),
  copyBtn: document.getElementById("copyBtn"),
  resetBtn: document.getElementById("resetBtn"),
  jumpSegmentsBtn: document.getElementById("jumpSegmentsBtn"),
  viewStudio: document.getElementById("viewStudio"),
  viewSegments: document.getElementById("viewSegments"),
  viewTakes: document.getElementById("viewTakes"),
  voiceList: document.getElementById("voiceList"),
  styleGrid: document.getElementById("styleGrid"),
  directionInput: document.getElementById("directionInput"),
  localeGrid: document.getElementById("localeGrid"),
  modelList: document.getElementById("modelList"),
  segmentsList: document.getElementById("segmentsList"),
  pauseSelect: document.getElementById("pauseSelect"),
  renderAllBtn: document.getElementById("renderAllBtn"),
  takesList: document.getElementById("takesList"),
  takesCount: document.getElementById("takesCount"),
};

// Helpers
function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "00:00.0";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const t = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${t}`;
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function base64ToBlob(base64, mimeType = "audio/wav") {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType });
}

function triggerDownload(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name.endsWith(".wav") ? name : `${name}.wav`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function currentVoice() {
  return VOICES.find((v) => v.id === state.voiceId) || VOICES[0];
}

function currentStyle() {
  return STYLES.find((s) => s.id === state.styleId) || STYLES[0];
}

function activeTake() {
  return state.takes.find((t) => t.id === state.activeTakeId) || null;
}

function showError(msg) {
  el.errorText.textContent = msg;
  el.errorBanner.classList.remove("hidden");
}

function clearError() {
  el.errorBanner.classList.add("hidden");
}

function splitBeats(script) {
  const paras = script.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  if (!paras.length) return [];
  const names = ["Hook", "The Problem", "How It Happens", "Solution", "Engineering Rule", "Outro & CTA"];
  const chunkSize = Math.ceil(paras.length / 5);
  const beats = [];
  for (let i = 0; i < paras.length; i += chunkSize) {
    const slice = paras.slice(i, i + chunkSize);
    const isLast = i + chunkSize >= paras.length;
    const title = isLast && /CODING BYTES|Subscribe/i.test(slice.join(" "))
      ? "Outro & CTA"
      : names[beats.length] || `Beat ${beats.length + 1}`;
    beats.push({ id: `beat-${beats.length + 1}`, index: beats.length + 1, title, text: slice.join("\n\n") });
  }
  return beats;
}

async function decodePeaks(blob, barCount = 96) {
  try {
    const ab = await blob.arrayBuffer();
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    try {
      const audio = await ctx.decodeAudioData(ab.slice(0));
      const data = audio.getChannelData(0);
      const block = Math.max(1, Math.floor(data.length / barCount));
      const raw = [];
      let max = 0;
      for (let i = 0; i < barCount; i++) {
        let sumSq = 0;
        const start = i * block;
        const end = Math.min(data.length, start + block);
        for (let j = start; j < end; j++) sumSq += data[j] * data[j];
        const rms = Math.sqrt(sumSq / Math.max(1, end - start));
        if (rms > max) max = rms;
        raw.push(rms);
      }
      const norm = max > 0.0001 ? max : 1;
      return { peaks: raw.map((v) => Math.max(0.06, Math.min(1, v / norm))), duration: audio.duration };
    } finally {
      await ctx.close().catch(() => {});
    }
  } catch {
    return { peaks: Array.from({ length: barCount }, () => 0.14), duration: 0 };
  }
}

// PCM WAV stitcher for Beat-by-Beat studio
function extractPcm(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let sampleRate = 24000;
  let channels = 1;
  let bitsPerSample = 16;
  let dataOffset = 44;
  let dataSize = Math.max(0, bytes.byteLength - 44);
  let offset = 12;

  while (offset + 8 <= bytes.byteLength) {
    const id = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (id === "fmt " && start + 16 <= bytes.byteLength) {
      channels = view.getUint16(start + 2, true);
      sampleRate = view.getUint32(start + 4, true);
      bitsPerSample = view.getUint16(start + 14, true);
    } else if (id === "data") {
      dataOffset = start;
      dataSize = Math.min(size, bytes.byteLength - start);
      break;
    }
    offset = start + size + (size % 2);
  }
  return { sampleRate, channels, bitsPerSample, pcm: bytes.subarray(dataOffset, dataOffset + dataSize) };
}

async function concatWavBlobs(blobs, pauseMs) {
  const parts = [];
  for (const b of blobs) parts.push(extractPcm(new Uint8Array(await b.arrayBuffer())));
  const { sampleRate, channels, bitsPerSample } = parts[0];
  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  const silenceBytes = Math.round((sampleRate * pauseMs) / 1000) * channels * bytesPerSample;

  let total = 0;
  parts.forEach((p, idx) => {
    total += p.pcm.byteLength + (idx < parts.length - 1 ? silenceBytes : 0);
  });

  const merged = new Uint8Array(total);
  let cursor = 0;
  parts.forEach((p, idx) => {
    merged.set(p.pcm, cursor);
    cursor += p.pcm.byteLength + (idx < parts.length - 1 ? silenceBytes : 0);
  });

  const wavBuf = new ArrayBuffer(44 + merged.byteLength);
  const view = new DataView(wavBuf);
  const writeStr = (o, s) => [...s].forEach((c, i) => view.setUint8(o + i, c.charCodeAt(0)));
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + merged.byteLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, "data");
  view.setUint32(40, merged.byteLength, true);
  new Uint8Array(wavBuf, 44).set(merged);

  const durationSeconds = merged.byteLength / (sampleRate * channels * bytesPerSample);
  return { blob: new Blob([wavBuf], { type: "audio/wav" }), durationSeconds: Number(durationSeconds.toFixed(2)), sampleRate };
}

// Rendering UI
function drawWaveform(hoverRatio = null) {
  const canvas = el.waveformCanvas;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(240, Math.floor(rect.width));
  const height = 84;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  const midY = height / 2;
  const take = activeTake();
  if (!take || !take.peaks.length) {
    ctx.strokeStyle = "rgba(148,163,184,0.22)";
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(width, midY);
    ctx.stroke();
    return;
  }

  const dur = el.masterAudio.duration || take.durationSeconds || 1;
  const progress = Math.min(1, Math.max(0, (el.masterAudio.currentTime || 0) / dur));
  const step = width / take.peaks.length;
  const barW = Math.max(2, Math.min(4, step * 0.56));

  take.peaks.forEach((p, i) => {
    const ratio = i / take.peaks.length;
    const amp = Math.max(3, p * height * 0.42);
    ctx.fillStyle =
      ratio <= progress
        ? "#e85d2a"
        : hoverRatio !== null && ratio <= hoverRatio
        ? "rgba(232,93,42,0.45)"
        : "rgba(148,163,184,0.34)";
    ctx.fillRect(i * step + (step - barW) / 2, midY - amp, barW, amp * 2);
  });
}

function updateMeta() {
  const words = state.script.trim() ? state.script.trim().split(/\s+/).length : 0;
  const est = Math.round(words / 2.25);
  const voice = currentVoice();
  el.metaLine.textContent = `Indian Male Hindi Voiceover · ${words} words · ~${est}s est. · ${voice.name} (${voice.id})`;
  el.charCount.textContent = `${state.script.length} / 8,000 characters`;
  el.resetBtn.classList.toggle("hidden", state.script === DEFAULT_SCRIPT);
  el.jumpSegmentsBtn.textContent = `Split into ${splitBeats(state.script).length} editable beats`;
  el.takesNavBtn.textContent = state.takes.length ? `Takes (${state.takes.length})` : "Takes";
  el.takesCount.textContent = `${state.takes.length} ${state.takes.length === 1 ? "take" : "takes"}`;
}

function updateDeck() {
  const take = activeTake();
  el.waveLoading.classList.toggle("hidden", !state.isGenerating);
  el.waveformCanvas.classList.toggle("hidden", state.isGenerating);

  el.headerGenerateBtn.disabled = state.isGenerating;
  el.sideGenerateBtn.disabled = state.isGenerating;
  el.headerGenerateBtn.textContent = state.isGenerating ? `Generating · ${state.elapsed}s` : "Generate Voiceover";
  el.sideGenerateBtn.textContent = state.isGenerating ? `Generating take · ${state.elapsed}s` : "Generate Full Voiceover";

  if (!take) {
    el.deckTitle.textContent = "Master Audio Output";
    el.deckMeta.textContent = "Ready to render a 24 kHz mono WAV take from your script.";
    el.playOrGenerateBtn.textContent = "Generate & Play";
    el.restartBtn.disabled = true;
    el.downloadBtn.disabled = true;
    el.timecode.textContent = "00:00.0 / 00:00.0";
  } else {
    el.deckTitle.textContent = take.label;
    el.deckMeta.textContent = `${take.voiceName} (${take.voice}) · ${take.styleLabel} · 24 kHz WAV · ${formatSize(take.byteLength)}`;
    el.playOrGenerateBtn.textContent = el.masterAudio.paused ? "Play Take" : "Pause";
    el.restartBtn.disabled = false;
    el.downloadBtn.disabled = false;
    el.timecode.textContent = `${formatTime(el.masterAudio.currentTime || 0)} / ${formatTime(el.masterAudio.duration || take.durationSeconds)}`;
  }

  drawWaveform();
}

function renderVoices() {
  el.voiceList.replaceChildren();
  VOICES.forEach((v) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `voice-card ${state.voiceId === v.id ? "active" : ""}`;

    const img = document.createElement("img");
    img.src = v.avatar;
    img.alt = v.name;
    img.className = "voice-avatar";

    const body = document.createElement("div");
    body.style.flex = "1";
    const top = document.createElement("div");
    top.className = "voice-top";
    const name = document.createElement("strong");
    name.textContent = v.name;
    const arch = document.createElement("span");
    arch.className = "muted-xs";
    arch.textContent = v.archetype;
    top.append(name, arch);

    const desc = document.createElement("p");
    desc.className = "voice-desc";
    desc.textContent = v.desc;
    body.append(top, desc);

    btn.append(img, body);
    btn.onclick = () => {
      state.voiceId = v.id;
      renderVoices();
      updateMeta();
    };
    el.voiceList.appendChild(btn);
  });
}

function renderStyles() {
  el.styleGrid.replaceChildren();
  STYLES.forEach((s) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `seg-btn ${state.styleId === s.id ? "active" : ""}`;
    btn.textContent = s.label;
    btn.onclick = () => {
      state.styleId = s.id;
      state.direction = s.prompt;
      el.directionInput.value = s.prompt;
      renderStyles();
    };
    el.styleGrid.appendChild(btn);
  });
}

function renderSegments() {
  el.segmentsList.replaceChildren();
  const beats = splitBeats(state.script);
  beats.forEach((seg) => {
    const rendered = state.segmentsMap[seg.id];
    const row = document.createElement("div");
    row.className = "list-row";

    const body = document.createElement("div");
    body.className = "list-row-body";
    const title = document.createElement("strong");
    title.textContent = `${String(seg.index).padStart(2, "0")}. ${seg.title}`;
    if (rendered) {
      const info = document.createElement("span");
      info.className = "muted-xs mono";
      info.textContent = ` · ${formatTime(rendered.durationSeconds)} · ${rendered.voiceName}`;
      title.appendChild(info);
    }
    const p = document.createElement("p");
    p.textContent = seg.text;
    body.append(title, p);

    const actions = document.createElement("div");
    actions.className = "toolbar";

    if (rendered) {
      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "btn btn-secondary btn-xs";
      playBtn.textContent = state.playingSegmentId === seg.id ? "Pause" : "Play";
      playBtn.onclick = () => {
        if (state.playingSegmentId === seg.id) {
          el.segmentAudio.pause();
          state.playingSegmentId = null;
        } else {
          el.segmentAudio.src = rendered.url;
          el.segmentAudio.play().catch(() => {});
          state.playingSegmentId = seg.id;
        }
        renderSegments();
      };
      actions.appendChild(playBtn);
    }

    const genBtn = document.createElement("button");
    genBtn.type = "button";
    genBtn.className = "btn btn-ghost btn-xs";
    genBtn.textContent = rendered ? "Redo" : "Render Beat";
    genBtn.disabled = state.isBatchRunning;
    genBtn.onclick = async () => {
      clearError();
      genBtn.disabled = true;
      genBtn.textContent = "Rendering...";
      try {
        const audio = await callTts(seg.text);
        if (rendered) URL.revokeObjectURL(rendered.url);
        state.segmentsMap[seg.id] = {
          blob: audio.blob,
          url: URL.createObjectURL(audio.blob),
          durationSeconds: audio.durationSeconds,
          voiceName: currentVoice().name,
        };
      } catch (err) {
        showError(err.message);
      } finally {
        renderSegments();
      }
    };
    actions.appendChild(genBtn);

    row.append(body, actions);
    el.segmentsList.appendChild(row);
  });
}

function renderTakes() {
  el.takesList.replaceChildren();
  if (!state.takes.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "No takes generated yet. Click Generate Voiceover to create your first take.";
    el.takesList.appendChild(empty);
    return;
  }

  state.takes.forEach((t) => {
    const row = document.createElement("div");
    row.className = "list-row";
    const body = document.createElement("div");
    body.className = "list-row-body";
    const strong = document.createElement("strong");
    strong.textContent = t.label + (t.id === state.activeTakeId ? "  (Active)" : "");
    const meta = document.createElement("div");
    meta.className = "muted-xs mono";
    meta.textContent = `${t.voiceName} · ${t.styleLabel} · ${formatTime(t.durationSeconds)} · ${formatSize(t.byteLength)} · ${t.createdAt}`;
    body.append(strong, meta);

    const actions = document.createElement("div");
    actions.className = "toolbar";
    const loadBtn = document.createElement("button");
    loadBtn.type = "button";
    loadBtn.className = "btn btn-secondary btn-xs";
    loadBtn.textContent = t.id === state.activeTakeId ? "Loaded" : "Load";
    loadBtn.onclick = () => {
      loadTake(t.id);
      switchView("studio");
    };
    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "btn btn-ghost btn-xs";
    dlBtn.textContent = "WAV";
    dlBtn.onclick = () => triggerDownload(t.blob, `coding-bytes-${t.voiceName.toLowerCase()}`);

    actions.append(loadBtn, dlBtn);
    row.append(body, actions);
    el.takesList.appendChild(row);
  });
}

function switchView(view) {
  state.view = view;
  el.navLinks.forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  el.viewStudio.classList.toggle("hidden", view !== "studio");
  el.viewSegments.classList.toggle("hidden", view !== "segments");
  el.viewTakes.classList.toggle("hidden", view !== "takes");
  if (view === "segments") renderSegments();
  if (view === "takes") renderTakes();
}

function loadTake(id) {
  state.activeTakeId = id;
  const take = activeTake();
  if (take) {
    el.masterAudio.src = take.url;
    el.masterAudio.playbackRate = state.speed;
  }
  updateDeck();
}

async function callTts(text) {
  const voice = currentVoice();
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      voice: state.voiceId,
      model: state.model,
      language: state.language,
      style: `${voice.note} ${state.direction}`.trim(),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Voiceover synthesis failed.");
  return {
    blob: base64ToBlob(data.audioBase64, data.mimeType || "audio/wav"),
    durationSeconds: Number(data.durationSeconds) || 0,
    sampleRate: Number(data.sampleRate) || 24000,
    byteLength: Number(data.byteLength) || 0,
  };
}

async function generateFullTake() {
  const text = state.script.trim();
  if (!text) return showError("Please enter script text first.");
  clearError();
  state.isGenerating = true;
  state.elapsed = 0;
  el.waveElapsed.textContent = "0s elapsed";
  const start = Date.now();
  state.timerId = setInterval(() => {
    state.elapsed = Math.floor((Date.now() - start) / 1000);
    el.waveElapsed.textContent = `${state.elapsed}s elapsed`;
    updateDeck();
  }, 500);
  updateDeck();

  try {
    const audio = await callTts(text);
    const decoded = await decodePeaks(audio.blob, 96);
    const take = {
      id: `take-${Date.now()}`,
      label: `Take ${state.takeCounter++} · ${currentVoice().name} (${currentStyle().label})`,
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      voice: state.voiceId,
      voiceName: currentVoice().name,
      styleLabel: currentStyle().label,
      durationSeconds: audio.durationSeconds || Number(decoded.duration.toFixed(2)),
      byteLength: audio.byteLength || audio.blob.size,
      blob: audio.blob,
      url: URL.createObjectURL(audio.blob),
      peaks: decoded.peaks,
    };
    state.takes.unshift(take);
    loadTake(take.id);
    updateMeta();
  } catch (err) {
    showError(err.message);
  } finally {
    clearInterval(state.timerId);
    state.isGenerating = false;
    updateDeck();
  }
}

async function adaptScript(mode) {
  clearError();
  const btn = mode === "devanagari" ? el.devanagariBtn : el.tightenBtn;
  const orig = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Working...";
  try {
    const res = await fetch("/api/script/adapt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: state.script, mode }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not adapt script.");
    state.script = data.text;
    el.scriptEditor.value = data.text;
    state.segmentsMap = {};
    updateMeta();
  } catch (err) {
    showError(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = orig;
  }
}

// Event bindings
el.brandBtn.onclick = () => switchView("studio");
el.jumpSegmentsBtn.onclick = () => switchView("segments");
el.navLinks.forEach((b) => (b.onclick = () => switchView(b.dataset.view)));
el.dismissErrorBtn.onclick = clearError;
el.headerGenerateBtn.onclick = generateFullTake;
el.sideGenerateBtn.onclick = generateFullTake;

el.playOrGenerateBtn.onclick = () => {
  if (!activeTake()) return generateFullTake();
  if (el.masterAudio.paused) {
    el.masterAudio.play().catch(() => {});
  } else {
    el.masterAudio.pause();
  }
  updateDeck();
};

el.restartBtn.onclick = () => {
  el.masterAudio.currentTime = 0;
  el.masterAudio.play().catch(() => {});
  updateDeck();
};

el.downloadBtn.onclick = () => {
  const take = activeTake();
  if (take) triggerDownload(take.blob, `coding-bytes-${take.voiceName.toLowerCase()}-hindi`);
};

el.masterAudio.ontimeupdate = updateDeck;
el.masterAudio.onplay = updateDeck;
el.masterAudio.onpause = updateDeck;
el.masterAudio.onended = updateDeck;
el.segmentAudio.onended = () => {
  state.playingSegmentId = null;
  renderSegments();
};

el.waveformCanvas.onclick = (e) => {
  const take = activeTake();
  if (!take) return;
  const rect = e.target.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
  el.masterAudio.currentTime = ratio * (el.masterAudio.duration || take.durationSeconds || 0);
  updateDeck();
};

el.waveformCanvas.onmousemove = (e) => {
  const rect = e.target.getBoundingClientRect();
  drawWaveform(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
};
el.waveformCanvas.onmouseleave = () => drawWaveform();

el.speedControls.querySelectorAll(".seg-btn").forEach((b) => {
  b.onclick = () => {
    state.speed = Number(b.dataset.speed);
    el.masterAudio.playbackRate = state.speed;
    el.speedControls.querySelectorAll(".seg-btn").forEach((x) => x.classList.toggle("active", x === b));
  };
});

el.localeGrid.querySelectorAll(".seg-btn").forEach((b) => {
  b.onclick = () => {
    state.language = b.dataset.lang;
    el.localeGrid.querySelectorAll(".seg-btn").forEach((x) => x.classList.toggle("active", x === b));
  };
});

el.modelList.querySelectorAll(".model-card").forEach((card) => {
  card.onclick = () => {
    state.model = card.dataset.model;
    el.modelList.querySelectorAll(".model-card").forEach((c) => {
      const active = c === card;
      c.classList.toggle("active", active);
      c.querySelector("span").textContent = active ? "Selected" : "";
    });
  };
});

el.scriptEditor.oninput = () => {
  state.script = el.scriptEditor.value;
  updateMeta();
};

el.directionInput.oninput = () => {
  state.direction = el.directionInput.value;
};

el.devanagariBtn.onclick = () => adaptScript("devanagari");
el.tightenBtn.onclick = () => adaptScript("tighten");
el.resetBtn.onclick = () => {
  state.script = DEFAULT_SCRIPT;
  el.scriptEditor.value = DEFAULT_SCRIPT;
  state.segmentsMap = {};
  updateMeta();
};
el.copyBtn.onclick = async () => {
  await navigator.clipboard.writeText(state.script).catch(() => {});
  el.copyBtn.textContent = "Copied";
  setTimeout(() => (el.copyBtn.textContent = "Copy"), 1500);
};

el.renderAllBtn.onclick = async () => {
  clearError();
  const beats = splitBeats(state.script);
  if (!beats.length) return;
  state.isBatchRunning = true;
  el.renderAllBtn.disabled = true;
  el.renderAllBtn.textContent = "Stitching...";
  try {
    const blobs = [];
    for (const seg of beats) {
      if (!state.segmentsMap[seg.id]) {
        const audio = await callTts(seg.text);
        state.segmentsMap[seg.id] = {
          blob: audio.blob,
          url: URL.createObjectURL(audio.blob),
          durationSeconds: audio.durationSeconds,
          voiceName: currentVoice().name,
        };
        renderSegments();
      }
      blobs.push(state.segmentsMap[seg.id].blob);
    }
    const merged = await concatWavBlobs(blobs, Number(el.pauseSelect.value) || 280);
    const decoded = await decodePeaks(merged.blob, 96);
    const take = {
      id: `take-${Date.now()}`,
      label: `Take ${state.takeCounter++} · Master Stitch (${blobs.length} beats)`,
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      voice: state.voiceId,
      voiceName: currentVoice().name,
      styleLabel: "Stitched Beats",
      durationSeconds: merged.durationSeconds || Number(decoded.duration.toFixed(2)),
      byteLength: merged.blob.size,
      blob: merged.blob,
      url: URL.createObjectURL(merged.blob),
      peaks: decoded.peaks,
    };
    state.takes.unshift(take);
    loadTake(take.id);
    updateMeta();
    switchView("studio");
  } catch (err) {
    showError(err.message);
  } finally {
    state.isBatchRunning = false;
    el.renderAllBtn.disabled = false;
    el.renderAllBtn.textContent = "Render All & Stitch";
    renderSegments();
  }
};

// Initial boot
el.scriptEditor.value = state.script;
el.directionInput.value = state.direction;
renderVoices();
renderStyles();
updateMeta();
updateDeck();
window.addEventListener("resize", () => drawWaveform());
