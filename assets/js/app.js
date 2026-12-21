// VaniForge web app - original vanilla JavaScript implementation.
// Local-first: projects, profiles, presets and settings live in localStorage.
// Browser speech features work with no install; the optional local backend
// adds neural MP3 downloads and file transcription.

// Backend address resolution:
// 1. A backend URL saved in Settings always wins.
// 2. Local runs (file, localhost, desktop app) use the local backend.
// 3. Hosted web builds use the same origin, where the Docker backend serves
//    /health next to the app; on static-only hosting that check returns 404
//    and the app honestly reports the backend as offline instead of probing
//    the visitor's own machine.
function resolveBackendBase() {
  try {
    const raw = localStorage.getItem("vaniforge.settings");
    const saved = raw ? JSON.parse(raw) : null;
    if (saved && typeof saved.backendUrl === "string" && saved.backendUrl.trim()) {
      return saved.backendUrl.trim().replace(/\/+$/, "");
    }
  } catch (err) { /* fall through to defaults */ }
  const host = window.location.hostname;
  const protocol = window.location.protocol;
  if (protocol === "file:" || host === "localhost" || host === "127.0.0.1" || host === "") {
    return "http://127.0.0.1:8000";
  }
  return "";
}

let BACKEND_BASE = resolveBackendBase();

const LANGUAGES = [
  ["en-US", "English (US)"], ["en-GB", "English (UK)"], ["en-IN", "English (India)"],
  ["hi-IN", "Hindi"], ["bn-IN", "Bengali"], ["ta-IN", "Tamil"], ["te-IN", "Telugu"],
  ["mr-IN", "Marathi"], ["gu-IN", "Gujarati"], ["kn-IN", "Kannada"], ["ml-IN", "Malayalam"],
  ["pa-IN", "Punjabi"], ["ur-IN", "Urdu"], ["ne-NP", "Nepali"], ["si-LK", "Sinhala"],
  ["es-ES", "Spanish"], ["es-MX", "Spanish (Mexico)"], ["fr-FR", "French"], ["de-DE", "German"],
  ["it-IT", "Italian"], ["pt-BR", "Portuguese (Brazil)"], ["pt-PT", "Portuguese (Portugal)"],
  ["ru-RU", "Russian"], ["ar-SA", "Arabic"], ["ar-EG", "Arabic (Egypt)"], ["tr-TR", "Turkish"],
  ["nl-NL", "Dutch"], ["pl-PL", "Polish"], ["uk-UA", "Ukrainian"], ["sv-SE", "Swedish"],
  ["da-DK", "Danish"], ["nb-NO", "Norwegian"], ["fi-FI", "Finnish"], ["cs-CZ", "Czech"],
  ["sk-SK", "Slovak"], ["hu-HU", "Hungarian"], ["ro-RO", "Romanian"], ["el-GR", "Greek"],
  ["he-IL", "Hebrew"], ["fa-IR", "Persian"], ["id-ID", "Indonesian"], ["ms-MY", "Malay"],
  ["th-TH", "Thai"], ["vi-VN", "Vietnamese"], ["fil-PH", "Filipino"], ["ja-JP", "Japanese"],
  ["ko-KR", "Korean"], ["zh-CN", "Chinese (Simplified)"], ["zh-TW", "Chinese (Traditional)"],
  ["zh-HK", "Chinese (Hong Kong)"], ["yue-HK", "Cantonese"]
];

const VIEW_META = {
  overview: ["Overview", "Your local-first voice workspace."],
  speak: ["Speak", "Turn text into speech with system or neural voices."],
  design: ["Design", "Describe a voice in words and shape it."],
  profiles: ["Profiles", "Consent-based voice profiles from reference recordings."],
  dictate: ["Dictate", "Live dictation and file transcription with subtitle export."],
  dub: ["Dub", "Timed, translated, timing-checked video dubbing."],
  narrate: ["Narrate", "Long scripts as a managed batch queue."],
  sound: ["Sound Lab", "Original generated sound beds as WAV files."],
  library: ["Library", "Projects stored locally in your browser."],
  engines: ["Engines", "Speech engines and backend status."],
  settings: ["Settings", "Owner, language, and appearance preferences."]
};

const LS_KEYS = {
  projects: "vaniforge.projects",
  profiles: "vaniforge.profiles",
  presets: "vaniforge.presets",
  settings: "vaniforge.settings",
  dubSegments: "vaniforge.dubSegments",
  dictateSegments: "vaniforge.dictateSegments"
};

function $(id) { return document.getElementById(id); }

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}

function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* storage full */ }
}

function uid() {
  return "vf-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

function toast(message) {
  const box = $("toast");
  box.textContent = message;
  box.classList.add("show");
  window.clearTimeout(toast._timer);
  toast._timer = window.setTimeout(() => box.classList.remove("show"), 4200);
}

function escapeHtml(text) {
  return String(text == null ? "" : text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function downloadText(text, filename, type) {
  downloadBlob(new Blob([text], { type: type || "text/plain;charset=utf-8" }), filename);
}

// ---------- Text helpers (original implementations) ----------

function splitSentences(text) {
  const cleaned = String(text || "").replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  const parts = cleaned.split(/(?<=[.!?।])\s+/);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function parseSpeakQueue(text) {
  // Splits text into speakable sentences and [pause N] markers (milliseconds).
  const tokens = [];
  const pattern = /\[pause\s+(\d{1,5})\]/gi;
  let lastIndex = 0;
  let match;
  const pushText = (chunk) => {
    splitSentences(chunk).forEach((sentence) => tokens.push({ type: "say", text: sentence }));
  };
  while ((match = pattern.exec(text)) !== null) {
    pushText(text.slice(lastIndex, match.index));
    tokens.push({ type: "pause", ms: Math.min(10000, parseInt(match[1], 10) || 0) });
    lastIndex = pattern.lastIndex;
  }
  pushText(text.slice(lastIndex));
  return tokens;
}

function estimateSeconds(text, rate) {
  const chars = String(text || "").replace(/\[pause\s+\d+\]/gi, "").trim().length;
  const pauseMs = (String(text || "").match(/\[pause\s+(\d+)\]/gi) || [])
    .reduce((sum, m) => sum + (parseInt(m.replace(/\D/g, ""), 10) || 0), 0);
  const safeRate = rate > 0 ? rate : 1;
  return chars / (15 * safeRate) + pauseMs / 1000;
}

function formatClock(seconds) {
  const total = Math.max(0, Math.round(seconds || 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m + ":" + String(s).padStart(2, "0");
}

function srtTime(seconds) {
  const totalMs = Math.max(0, Math.round((seconds || 0) * 1000));
  const h = Math.floor(totalMs / 3600000);
  const m = Math.floor((totalMs % 3600000) / 60000);
  const s = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  const pad = (n, w) => String(n).padStart(w, "0");
  return pad(h, 2) + ":" + pad(m, 2) + ":" + pad(s, 2) + "," + pad(ms, 3);
}

function vttTime(seconds) {
  return srtTime(seconds).replace(",", ".");
}

function segmentDisplayText(seg) {
  return (seg.translated || seg.text || seg.source || "").trim();
}

function buildSrt(segments) {
  const blocks = [];
  let index = 1;
  segments.forEach((seg) => {
    const text = segmentDisplayText(seg);
    if (!text) return;
    blocks.push(index + "\n" + srtTime(seg.start) + " --> " + srtTime(seg.end) + "\n" + text);
    index += 1;
  });
  return blocks.length ? blocks.join("\n\n") + "\n" : "";
}

function buildVtt(segments) {
  let out = "WEBVTT\n\n";
  segments.forEach((seg) => {
    const text = segmentDisplayText(seg);
    if (!text) return;
    out += vttTime(seg.start) + " --> " + vttTime(seg.end) + "\n" + text + "\n\n";
  });
  return out;
}

function fitScore(text, start, end) {
  const duration = (end || 0) - (start || 0);
  const chars = String(text || "").trim().length;
  if (duration <= 0) return { cps: 0, label: "invalid", duration: 0 };
  const cps = chars / duration;
  let label = "loose";
  if (cps > 26) label = "over";
  else if (cps > 20) label = "tight";
  else if (cps > 14) label = "good";
  return { cps: Math.round(cps * 100) / 100, label, duration };
}

// ---------- Settings and navigation ----------

const settings = Object.assign(
  { lang: "en-US", accent: "#2dd4bf" },
  loadJSON(LS_KEYS.settings, {})
);

function applyAccent() {
  document.documentElement.style.setProperty("--accent", settings.accent || "#2dd4bf");
}

function fillLanguageSelect(select, selected) {
  select.innerHTML = "";
  LANGUAGES.forEach(([code, label]) => {
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = label + " (" + code + ")";
    select.appendChild(opt);
  });
  select.value = selected || settings.lang || "en-US";
  if (!select.value) select.value = "en-US";
}

function showView(name) {
  document.querySelectorAll(".view").forEach((el) => el.classList.remove("active"));
  const target = $("view-" + name);
  if (target) target.classList.add("active");
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === name);
  });
  const meta = VIEW_META[name] || [name, ""];
  $("viewTitle").textContent = meta[0];
  $("viewSubtitle").textContent = meta[1];
  if (name === "overview") refreshOverview();
  if (name === "engines") refreshEngines();
}

function refreshOverview() {
  $("statProjects").textContent = loadJSON(LS_KEYS.projects, []).length;
  $("statProfiles").textContent = loadJSON(LS_KEYS.profiles, []).length;
  $("statJobs").textContent = narrateQueue.length;
  $("statSegments").textContent = dubSegments.length;
}

// ---------- Speech engine (browser) ----------

const synth = window.speechSynthesis || null;
let systemVoices = [];

function refreshVoices() {
  if (!synth) return;
  systemVoices = synth.getVoices() || [];
  fillVoiceSelect($("speakVoice"), $("speakLang").value);
  fillVoiceSelect($("narrateVoice"), $("narrateLang").value);
}

function fillVoiceSelect(select, lang) {
  const previous = select.value;
  select.innerHTML = "";
  const matching = systemVoices.filter((v) => v.lang && v.lang.toLowerCase().startsWith((lang || "").slice(0, 2).toLowerCase()));
  const list = matching.length ? matching : systemVoices;
  if (!list.length) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "No system voices found";
    select.appendChild(opt);
    return;
  }
  list.forEach((voice) => {
    const opt = document.createElement("option");
    opt.value = voice.name;
    opt.textContent = voice.name + " (" + voice.lang + ")";
    select.appendChild(opt);
  });
  if (previous && list.some((v) => v.name === previous)) select.value = previous;
}

function pickVoice(lang, preferredName) {
  if (!systemVoices.length) return null;
  if (preferredName) {
    const named = systemVoices.find((v) => v.name === preferredName);
    if (named) return named;
  }
  const prefix = (lang || "").slice(0, 2).toLowerCase();
  return systemVoices.find((v) => v.lang && v.lang.toLowerCase().startsWith(prefix)) || systemVoices[0];
}

function speakOne(text, options) {
  return new Promise((resolve) => {
    if (!synth) { resolve(false); return; }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = options.lang || "en-US";
    const voice = pickVoice(utter.lang, options.voiceName);
    if (voice) utter.voice = voice;
    utter.rate = options.rate || 1;
    utter.pitch = options.pitch || 1;
    utter.volume = options.volume == null ? 1 : options.volume;
    utter.onend = () => resolve(true);
    utter.onerror = () => resolve(false);
    synth.speak(utter);
  });
}

function waitMs(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

// Speak view state
let speakRunning = false;
let speakCancelled = false;

function currentSpeakOptions() {
  return {
    lang: $("speakLang").value,
    voiceName: $("speakVoice").value,
    rate: parseFloat($("speakRate").value),
    pitch: parseFloat($("speakPitch").value),
    volume: parseFloat($("speakVolume").value)
  };
}

function renderSpeakQueue(tokens, activeIndex) {
  const list = $("speakQueue");
  list.innerHTML = "";
  tokens.forEach((token, i) => {
    const li = document.createElement("li");
    li.textContent = token.type === "pause" ? "[pause " + token.ms + " ms]" : token.text;
    if (i === activeIndex) li.className = "current";
    else if (i < activeIndex) li.className = "done";
    list.appendChild(li);
  });
}

async function playSpeakQueue() {
  if (!synth) { toast("Speech synthesis is not supported in this browser."); return; }
  const text = $("speakText").value.trim();
  if (!text) { toast("Enter some text first."); return; }
  synth.cancel();
  speakCancelled = false;
  speakRunning = true;
  const tokens = parseSpeakQueue(text);
  const options = currentSpeakOptions();
  $("speechStatus").textContent = "Speaking";
  for (let i = 0; i < tokens.length; i += 1) {
    if (speakCancelled) break;
    renderSpeakQueue(tokens, i);
    const token = tokens[i];
    if (token.type === "pause") {
      await waitMs(token.ms);
    } else {
      await speakOne(token.text, options);
    }
  }
  renderSpeakQueue(tokens, tokens.length);
  speakRunning = false;
  $("speechStatus").textContent = speakCancelled ? "Stopped" : "Speech ready";
}

function updateSpeakMeta() {
  const text = $("speakText").value;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  $("speakCount").textContent = text.length + " characters, " + words + " words";
  $("speakEstimate").textContent = "About " + formatClock(estimateSeconds(text, parseFloat($("speakRate").value)));
  renderSpeakQueue(parseSpeakQueue(text), -1);
}

async function downloadSpeakMp3() {
  const text = $("speakText").value.replace(/\[pause\s+\d+\]/gi, " ").trim();
  if (!text) { toast("Enter some text first."); return; }
  toast("Requesting MP3 from the local backend...");
  try {
    const response = await fetch(BACKEND_BASE + "/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, voice: backendVoiceFor($("speakLang").value) })
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(detail || ("Backend returned " + response.status));
    }
    const blob = await response.blob();
    downloadBlob(blob, "vaniforge-speech.mp3");
    toast("MP3 downloaded.");
  } catch (err) {
    toast("Backend unavailable. Start it with: cd backend && uvicorn main:app --port 8000");
    $("speakBackendNote").textContent = "MP3 download failed: " + err.message + ". Browser Play still works without the backend.";
  }
}

function backendVoiceFor(lang) {
  const map = {
    "hi-IN": "hi-IN-SwaraNeural", "en-IN": "en-IN-NeerjaNeural", "en-GB": "en-GB-SoniaNeural",
    "es-ES": "es-ES-ElviraNeural", "fr-FR": "fr-FR-DeniseNeural", "de-DE": "de-DE-KatjaNeural",
    "ja-JP": "ja-JP-NanamiNeural", "ko-KR": "ko-KR-SunHiNeural", "zh-CN": "zh-CN-XiaoxiaoNeural",
    "ar-SA": "ar-SA-ZariyahNeural", "pt-BR": "pt-BR-FranciscaNeural", "ru-RU": "ru-RU-SvetlanaNeural",
    "it-IT": "it-IT-ElsaNeural", "tr-TR": "tr-TR-EmelNeural", "bn-IN": "bn-IN-TanishaaNeural",
    "ta-IN": "ta-IN-PallaviNeural", "te-IN": "te-IN-ShrutiNeural"
  };
  return map[lang] || "en-US-AriaNeural";
}

// ---------- Voice design ----------

const DESIGN_RULES = {
  warm: { pitch: -0.08, rate: -0.04, hint: "warm" },
  deep: { pitch: -0.35, rate: -0.06, hint: "deep" },
  bright: { pitch: 0.22, rate: 0.05, hint: "bright" },
  calm: { pitch: -0.05, rate: -0.14, hint: "calm" },
  energetic: { pitch: 0.12, rate: 0.18, hint: "energetic" },
  narrator: { pitch: -0.08, rate: -0.08, hint: "narrator" },
  news: { pitch: 0.0, rate: 0.08, hint: "news" },
  young: { pitch: 0.2, rate: 0.04, hint: "young" },
  mature: { pitch: -0.18, rate: -0.05, hint: "mature" },
  soft: { pitch: 0.05, rate: -0.1, hint: "soft" },
  bold: { pitch: -0.12, rate: 0.06, hint: "bold" }
};

let currentDesign = null;

function designFromDescription(description, lang) {
  const words = String(description || "").toLowerCase().split(/[^a-z]+/).filter(Boolean);
  let pitch = 1;
  let rate = 1;
  const matched = [];
  words.forEach((word) => {
    const rule = DESIGN_RULES[word];
    if (rule) {
      pitch += rule.pitch;
      rate += rule.rate;
      matched.push(word);
    }
  });
  pitch = Math.min(1.8, Math.max(0.55, Math.round(pitch * 100) / 100));
  rate = Math.min(1.7, Math.max(0.6, Math.round(rate * 100) / 100));
  const voice = pickVoice(lang || "en-US", "");
  return {
    description: String(description || "").trim(),
    lang: lang || "en-US",
    pitch,
    rate,
    voiceName: voice ? voice.name : "",
    matched
  };
}

function describeDesign(design) {
  return "Pitch " + design.pitch.toFixed(2) + ", rate " + design.rate.toFixed(2) +
    ", voice " + (design.voiceName || "default") + ", language " + design.lang +
    (design.matched.length ? ". Matched words: " + design.matched.join(", ") + "." : ". No known style words matched; neutral settings applied.");
}

function applyDesignToSpeak(design) {
  $("speakLang").value = design.lang;
  fillVoiceSelect($("speakVoice"), design.lang);
  if (design.voiceName) $("speakVoice").value = design.voiceName;
  $("speakPitch").value = design.pitch;
  $("speakRate").value = design.rate;
  syncSliderLabels();
  updateSpeakMeta();
}

function renderPresets() {
  const presets = loadJSON(LS_KEYS.presets, []);
  const box = $("designPresets");
  box.innerHTML = "";
  if (!presets.length) {
    box.innerHTML = "<div class=\"empty-note\">No saved presets yet.</div>";
    return;
  }
  presets.forEach((preset) => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML =
      "<div class=\"item-title\">" + escapeHtml(preset.name) + "</div>" +
      "<div class=\"item-meta\">" + escapeHtml(describeDesign(preset)) + "</div>" +
      "<div class=\"btn-row\"><button class=\"btn\" data-act=\"use\">Use in Speak</button>" +
      "<button class=\"btn\" data-act=\"preview\">Preview</button>" +
      "<button class=\"btn danger\" data-act=\"delete\">Delete</button></div>";
    item.querySelector("[data-act=use]").addEventListener("click", () => {
      currentDesign = preset;
      applyDesignToSpeak(preset);
      showView("speak");
      toast("Preset applied in Speak.");
    });
    item.querySelector("[data-act=preview]").addEventListener("click", () => {
      speakOne("This is a preview of the " + preset.name + " voice design.", {
        lang: preset.lang, voiceName: preset.voiceName, rate: preset.rate, pitch: preset.pitch, volume: 1
      });
    });
    item.querySelector("[data-act=delete]").addEventListener("click", () => {
      saveJSON(LS_KEYS.presets, presets.filter((p) => p.id !== preset.id));
      renderPresets();
      toast("Preset deleted.");
    });
    box.appendChild(item);
  });
}

// ---------- Voice profiles ----------

let mediaRecorder = null;
let recordedChunks = [];
let referenceBlob = null;
let referenceAnalysis = null;

// Original autocorrelation pitch estimator over a short audio buffer.
function estimatePitchAutocorrelation(samples, sampleRate) {
  const size = samples.length;
  if (size < 512) return 0;
  let rms = 0;
  for (let i = 0; i < size; i += 1) rms += samples[i] * samples[i];
  rms = Math.sqrt(rms / size);
  if (rms < 0.01) return 0;
  let r1 = 0;
  let r2 = size - 1;
  const threshold = 0.2;
  for (let i = 0; i < size / 2; i += 1) {
    if (Math.abs(samples[i]) < threshold) { r1 = i; break; }
  }
  for (let i = 1; i < size / 2; i += 1) {
    if (Math.abs(samples[size - i]) < threshold) { r2 = size - i; break; }
  }
  const trimmed = samples.slice(r1, r2);
  const n = trimmed.length;
  if (n < 256) return 0;
  const correlations = new Float32Array(n);
  for (let lag = 0; lag < n; lag += 1) {
    let sum = 0;
    for (let i = 0; i < n - lag; i += 1) sum += trimmed[i] * trimmed[i + lag];
    correlations[lag] = sum;
  }
  let d = 0;
  while (d < n - 1 && correlations[d] > correlations[d + 1]) d += 1;
  let maxValue = -1;
  let maxIndex = -1;
  for (let i = d; i < n; i += 1) {
    if (correlations[i] > maxValue) { maxValue = correlations[i]; maxIndex = i; }
  }
  if (maxIndex <= 0) return 0;
  const freq = sampleRate / maxIndex;
  return freq >= 50 && freq <= 500 ? freq : 0;
}

function median(values) {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function analyseReferenceAudio(blob) {
  const arrayBuffer = await blob.arrayBuffer();
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  try {
    const buffer = await ctx.decodeAudioData(arrayBuffer);
    const channel = buffer.getChannelData(0);
    const frameSize = 2048;
    const pitches = [];
    for (let start = 0; start + frameSize <= channel.length; start += frameSize) {
      const frame = channel.slice(start, start + frameSize);
      const pitch = estimatePitchAutocorrelation(frame, buffer.sampleRate);
      if (pitch > 0) pitches.push(pitch);
    }
    const medianPitch = median(pitches);
    const duration = buffer.duration;
    // Map a human pitch range (about 85-300 Hz) onto the speech pitch control.
    let speechPitch = 1;
    if (medianPitch > 0) {
      speechPitch = Math.min(1.6, Math.max(0.6, Math.round((medianPitch / 150) * 100) / 100));
    }
    return {
      durationSeconds: Math.round(duration * 10) / 10,
      medianPitchHz: Math.round(medianPitch),
      speechPitch,
      framesAnalysed: pitches.length
    };
  } finally {
    if (ctx.close) ctx.close();
  }
}

function renderProfiles() {
  const profiles = loadJSON(LS_KEYS.profiles, []);
  const box = $("profileList");
  box.innerHTML = "";
  const select = $("speakProfile");
  select.innerHTML = "<option value=\"\">No profile</option>";
  if (!profiles.length) {
    box.innerHTML = "<div class=\"empty-note\">No profiles yet. Record a reference and save your first profile.</div>";
  }
  profiles.forEach((profile) => {
    const opt = document.createElement("option");
    opt.value = profile.id;
    opt.textContent = profile.name;
    select.appendChild(opt);

    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML =
      "<div class=\"item-title\">" + escapeHtml(profile.name) + "</div>" +
      "<div class=\"item-meta\">Language " + escapeHtml(profile.lang) +
      " | Pitch " + profile.pitch.toFixed(2) + " | Rate " + profile.rate.toFixed(2) +
      " | Source " + escapeHtml(profile.source) +
      (profile.medianPitchHz ? " | Reference pitch about " + profile.medianPitchHz + " Hz" : "") +
      "</div><div class=\"btn-row\"><button class=\"btn\" data-act=\"use\">Use in Speak</button>" +
      "<button class=\"btn\" data-act=\"preview\">Preview</button>" +
      "<button class=\"btn danger\" data-act=\"delete\">Delete</button></div>";
    item.querySelector("[data-act=use]").addEventListener("click", () => applyProfile(profile, true));
    item.querySelector("[data-act=preview]").addEventListener("click", () => {
      speakOne("Hello, this is the " + profile.name + " profile preview.", {
        lang: profile.lang, voiceName: profile.voiceName, rate: profile.rate, pitch: profile.pitch, volume: 1
      });
    });
    item.querySelector("[data-act=delete]").addEventListener("click", () => {
      saveJSON(LS_KEYS.profiles, profiles.filter((p) => p.id !== profile.id));
      renderProfiles();
      refreshOverview();
      toast("Profile deleted.");
    });
    box.appendChild(item);
  });
}

function applyProfile(profile, navigate) {
  $("speakLang").value = profile.lang;
  fillVoiceSelect($("speakVoice"), profile.lang);
  if (profile.voiceName) $("speakVoice").value = profile.voiceName;
  $("speakPitch").value = profile.pitch;
  $("speakRate").value = profile.rate;
  $("speakProfile").value = profile.id;
  syncSliderLabels();
  updateSpeakMeta();
  if (navigate) showView("speak");
  toast("Profile applied: " + profile.name);
}

async function startRecording() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
    toast("Recording is not supported in this browser. Upload an audio file instead.");
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordedChunks = [];
    mediaRecorder = new MediaRecorder(stream);
    mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size) recordedChunks.push(event.data);
    };
    mediaRecorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      referenceBlob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || "audio/webm" });
      $("profileAudio").src = URL.createObjectURL(referenceBlob);
      $("profileRecordStatus").textContent = "Reference recorded";
      $("profileStopRecord").disabled = true;
      $("profileRecord").disabled = false;
      toast("Recording saved. Analyse it, then save the profile.");
    };
    mediaRecorder.start();
    $("profileRecordStatus").textContent = "Recording... speak naturally for 10 to 20 seconds";
    $("profileStopRecord").disabled = false;
    $("profileRecord").disabled = true;
  } catch (err) {
    toast("Microphone access was blocked. Allow microphone permission or upload a file.");
  }
}

// ---------- Dictate and transcribe ----------

let recognition = null;
let dictating = false;
let dictateStartedAt = 0;
let dictateSegments = loadJSON(LS_KEYS.dictateSegments, []);

function renderDictateSegments() {
  const box = $("dictateSegments");
  box.innerHTML = "";
  if (!dictateSegments.length) {
    box.innerHTML = "<div class=\"empty-note\">No timed segments yet. Dictation and backend transcription add segments here.</div>";
    return;
  }
  dictateSegments.forEach((seg, index) => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML =
      "<div class=\"item-meta\">" + formatClock(seg.start) + " to " + formatClock(seg.end) + "</div>" +
      "<div>" + escapeHtml(seg.text) + "</div>" +
      "<div class=\"btn-row\"><button class=\"btn danger\" data-act=\"delete\">Delete segment</button></div>";
    item.querySelector("[data-act=delete]").addEventListener("click", () => {
      dictateSegments.splice(index, 1);
      saveJSON(LS_KEYS.dictateSegments, dictateSegments);
      renderDictateSegments();
    });
    box.appendChild(item);
  });
}

function addDictateSegment(text, start, end) {
  const clean = String(text || "").trim();
  if (!clean) return;
  dictateSegments.push({ start: Math.max(0, start || 0), end: Math.max(start || 0, end || (start || 0) + 3), text: clean });
  saveJSON(LS_KEYS.dictateSegments, dictateSegments);
  renderDictateSegments();
}

function setupDictation() {
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Ctor) {
    $("dictateSupport").textContent = "Live dictation is not supported in this browser. Use Chrome or Edge for dictation, or transcribe a file through the backend.";
    $("dictateStart").disabled = true;
    return;
  }
  $("dictateSupport").textContent = "Live dictation uses your browser speech recognition. Audio may be processed by your browser vendor.";
  recognition = new Ctor();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const transcript = result[0].transcript;
      if (result.isFinal) {
        const now = (Date.now() - dictateStartedAt) / 1000;
        const area = $("dictateText");
        area.value = (area.value + " " + transcript.trim()).trim();
        addDictateSegment(transcript, Math.max(0, now - 4), now);
      } else {
        interim += transcript;
      }
    }
    if (interim) $("dictateStatus").textContent = "Hearing: " + interim.slice(0, 60);
  };
  recognition.onerror = (event) => {
    $("dictateStatus").textContent = "Dictation error: " + (event.error || "unknown");
    if (event.error === "not-allowed") toast("Microphone permission was blocked for dictation.");
  };
  recognition.onend = () => {
    if (dictating) {
      try { recognition.start(); } catch (err) { /* already running */ }
    }
  };
}

async function transcribeFileWithBackend() {
  const file = $("transcribeFile").files[0];
  if (!file) { toast("Choose an audio file first."); return; }
  const lang = $("dictateLang").value.slice(0, 2);
  const form = new FormData();
  form.append("file", file);
  toast("Transcribing through the backend...");
  try {
    const response = await fetch(BACKEND_BASE + "/api/transcribe?language=" + encodeURIComponent(lang), {
      method: "POST",
      body: form
    });
    if (!response.ok) throw new Error(await response.text());
    const data = await response.json();
    $("dictateText").value = data.text || "";
    dictateSegments = (data.segments || []).map((seg) => ({ start: seg.start, end: seg.end, text: seg.text }));
    saveJSON(LS_KEYS.dictateSegments, dictateSegments);
    renderDictateSegments();
    toast("Transcription complete: " + dictateSegments.length + " segments.");
  } catch (err) {
    toast("Transcription failed. Start the backend and install faster-whisper, then retry.");
    $("dictateStatus").textContent = "Backend transcription unavailable";
  }
}

// ---------- Dubbing ----------

let dubSegments = loadJSON(LS_KEYS.dubSegments, []);

function renderDubSegments() {
  const box = $("dubSegments");
  box.innerHTML = "";
  if (!dubSegments.length) {
    box.innerHTML = "<div class=\"empty-note\">No segments yet. Load a video, set times, add a source line, translate it, and add the segment.</div>";
    return;
  }
  const sorted = dubSegments.slice().sort((a, b) => a.start - b.start);
  sorted.forEach((seg) => {
    const fit = fitScore(seg.translated || seg.source, seg.start, seg.end);
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML =
      "<div class=\"item-meta\">" + formatClock(seg.start) + " to " + formatClock(seg.end) +
      " | <span class=\"fit-" + fit.label + "\">" + fit.label + " (" + fit.cps + " chars/sec)</span></div>" +
      "<div><strong>Source:</strong> " + escapeHtml(seg.source) + "</div>" +
      "<div><strong>Dub:</strong> " + escapeHtml(seg.translated || "(not translated yet)") + "</div>" +
      "<div class=\"btn-row\"><button class=\"btn\" data-act=\"preview\">Preview dub</button>" +
      "<button class=\"btn\" data-act=\"seek\">Seek video</button>" +
      "<button class=\"btn danger\" data-act=\"delete\">Delete</button></div>";
    item.querySelector("[data-act=preview]").addEventListener("click", () => {
      speakOne(seg.translated || seg.source, {
        lang: $("dubTargetLang").value, voiceName: "", rate: 1, pitch: 1, volume: 1
      });
    });
    item.querySelector("[data-act=seek]").addEventListener("click", () => {
      const video = $("dubVideo");
      video.currentTime = seg.start;
      video.play();
    });
    item.querySelector("[data-act=delete]").addEventListener("click", () => {
      dubSegments = dubSegments.filter((s) => s.id !== seg.id);
      saveJSON(LS_KEYS.dubSegments, dubSegments);
      renderDubSegments();
      refreshOverview();
    });
    box.appendChild(item);
  });
}

function updateSegFit() {
  const start = parseFloat($("segStart").value) || 0;
  const end = parseFloat($("segEnd").value) || 0;
  const text = $("segTranslated").value.trim() || $("segSource").value.trim();
  const fit = fitScore(text, start, end);
  $("segFit").innerHTML = "Timing fit: <span class=\"fit-" + fit.label + "\"><strong>" + fit.label +
    "</strong></span> at " + fit.cps + " characters per second over " + fit.duration.toFixed(1) +
    " seconds. Aim for 15 to 20 characters per second for a natural dub.";
}

async function translateText(text, sourceLang, targetLang) {
  const source = (sourceLang || "en").slice(0, 2);
  const target = (targetLang || "hi").slice(0, 2);
  const url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(text) +
    "&langpair=" + encodeURIComponent(source + "|" + target);
  const response = await fetch(url);
  if (!response.ok) throw new Error("Translation service returned " + response.status);
  const data = await response.json();
  const translated = data && data.responseData ? data.responseData.translatedText : "";
  if (!translated) throw new Error("Translation service returned no text.");
  return translated;
}

// ---------- Narrate and batch ----------

let narrateQueue = [];
let narrateRunning = false;
let narrateCancelled = false;

function buildNarrateQueue(script) {
  const lines = String(script || "").split(/\n+/);
  const queue = [];
  let chapter = "Opening";
  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) return;
    if (line.startsWith("#")) {
      chapter = line.replace(/^#+\s*/, "") || chapter;
      return;
    }
    splitSentences(line).forEach((sentence) => {
      queue.push({ id: uid(), chapter, text: sentence, status: "queued" });
    });
  });
  return queue;
}

function renderNarrateQueue() {
  const box = $("narrateQueue");
  box.innerHTML = "";
  if (!narrateQueue.length) {
    box.innerHTML = "<div class=\"empty-note\">No queue yet. Paste a script and build the batch queue.</div>";
    $("narrateProgress").style.width = "0%";
    $("narrateProgressText").textContent = "No queue built yet.";
    return;
  }
  const done = narrateQueue.filter((item) => item.status === "done").length;
  const percent = Math.round((done / narrateQueue.length) * 100);
  $("narrateProgress").style.width = percent + "%";
  $("narrateProgressText").textContent = done + " of " + narrateQueue.length + " items complete (" + percent + "%).";
  narrateQueue.forEach((item) => {
    const row = document.createElement("div");
    row.className = "list-item";
    row.innerHTML =
      "<div class=\"item-meta\">" + escapeHtml(item.chapter) + " | " + escapeHtml(item.status) + "</div>" +
      "<div>" + escapeHtml(item.text) + "</div>";
    box.appendChild(row);
  });
  refreshOverview();
}

async function playNarrateQueue() {
  if (!synth) { toast("Speech synthesis is not supported in this browser."); return; }
  if (!narrateQueue.length) { toast("Build the queue first."); return; }
  synth.cancel();
  narrateCancelled = false;
  narrateRunning = true;
  const options = {
    lang: $("narrateLang").value,
    voiceName: $("narrateVoice").value,
    rate: 1, pitch: 1, volume: 1
  };
  for (const item of narrateQueue) {
    if (narrateCancelled) { item.status = "stopped"; break; }
    item.status = "speaking";
    renderNarrateQueue();
    const ok = await speakOne(item.text, options);
    item.status = narrateCancelled ? "stopped" : (ok ? "done" : "failed");
    renderNarrateQueue();
  }
  narrateRunning = false;
  toast(narrateCancelled ? "Narration queue stopped." : "Narration queue finished.");
}

// ---------- Sound Lab ----------

let soundContext = null;
let soundNodes = [];

function stopSoundPreview() {
  soundNodes.forEach((node) => {
    try { if (node.stop) node.stop(); } catch (err) { /* already stopped */ }
    try { node.disconnect(); } catch (err) { /* ignore */ }
  });
  soundNodes = [];
  if (soundContext && soundContext.state !== "closed") {
    soundContext.close();
    soundContext = null;
  }
  $("soundStatus").textContent = "Sound Lab ready.";
}

function buildSoundGraph(ctx, destination, kind, bpm) {
  const nodes = [];
  if (kind === "drone") {
    const gain = ctx.createGain();
    gain.gain.value = 0.12;
    gain.connect(destination);
    [110, 164.81, 220].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start();
      nodes.push(osc);
    });
    nodes.push(gain);
  } else if (kind === "rain") {
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    source.start();
    nodes.push(source, filter, gain);
  } else {
    const gain = ctx.createGain();
    gain.gain.value = 0.4;
    gain.connect(destination);
    const interval = 60 / Math.max(40, Math.min(220, bpm || 90));
    const startAt = ctx.currentTime + 0.05;
    const beats = Math.ceil(130 / interval);
    for (let i = 0; i < beats; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = i % 4 === 0 ? 1200 : 800;
      const beatGain = ctx.createGain();
      const t = startAt + i * interval;
      beatGain.gain.setValueAtTime(0, t);
      beatGain.gain.linearRampToValueAtTime(1, t + 0.005);
      beatGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(beatGain);
      beatGain.connect(gain);
      osc.start(t);
      osc.stop(t + 0.12);
      nodes.push(osc, beatGain);
    }
    nodes.push(gain);
  }
  return nodes;
}

// Original 16-bit PCM WAV encoder.
function encodeWav(audioBuffer) {
  const channels = Math.min(2, audioBuffer.numberOfChannels);
  const sampleRate = audioBuffer.sampleRate;
  const frames = audioBuffer.length;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataBytes = frames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);
  const writeString = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataBytes, true);
  const channelData = [];
  for (let c = 0; c < channels; c += 1) channelData.push(audioBuffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < frames; i += 1) {
    for (let c = 0; c < channels; c += 1) {
      const sample = Math.max(-1, Math.min(1, channelData[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([buffer], { type: "audio/wav" });
}

async function downloadSoundWav() {
  const kind = $("soundKind").value;
  const seconds = Math.max(2, Math.min(120, parseInt($("soundSeconds").value, 10) || 20));
  const bpm = parseInt($("soundBpm").value, 10) || 90;
  $("soundStatus").textContent = "Rendering WAV...";
  try {
    const offline = new OfflineAudioContext(2, 44100 * seconds, 44100);
    buildSoundGraph(offline, offline.destination, kind, bpm);
    const rendered = await offline.startRendering();
    downloadBlob(encodeWav(rendered), "vaniforge-" + kind + ".wav");
    $("soundStatus").textContent = "WAV downloaded: " + kind + ", " + seconds + " seconds.";
  } catch (err) {
    $("soundStatus").textContent = "WAV rendering failed in this browser: " + err.message;
  }
}

// ---------- Library ----------

function renderProjects() {
  const projects = loadJSON(LS_KEYS.projects, []);
  const box = $("projectList");
  box.innerHTML = "";
  if (!projects.length) {
    box.innerHTML = "<div class=\"empty-note\">No projects yet. Create one here, or save from Speak, Dub, or Narrate.</div>";
    return;
  }
  projects.forEach((project) => {
    const item = document.createElement("div");
    item.className = "list-item";
    item.innerHTML =
      "<div class=\"item-title\">" + escapeHtml(project.name) + "</div>" +
      "<div class=\"item-meta\">Type " + escapeHtml(project.type) + " | Updated " +
      escapeHtml(new Date(project.updatedAt).toLocaleString()) + "</div>" +
      "<div class=\"btn-row\"><button class=\"btn\" data-act=\"open\">Open</button>" +
      "<button class=\"btn\" data-act=\"export\">Export JSON</button>" +
      "<button class=\"btn danger\" data-act=\"delete\">Delete</button></div>";
    item.querySelector("[data-act=open]").addEventListener("click", () => openProject(project));
    item.querySelector("[data-act=export]").addEventListener("click", () => {
      downloadText(JSON.stringify(project, null, 2), "vaniforge-project.json", "application/json");
    });
    item.querySelector("[data-act=delete]").addEventListener("click", () => {
      saveJSON(LS_KEYS.projects, projects.filter((p) => p.id !== project.id));
      renderProjects();
      refreshOverview();
      toast("Project deleted.");
    });
    box.appendChild(item);
  });
}

function saveProject(name, type, data) {
  const projects = loadJSON(LS_KEYS.projects, []);
  const project = {
    id: uid(),
    name: (name || "Untitled project").trim() || "Untitled project",
    type: type || "general",
    data: data || {},
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  projects.unshift(project);
  saveJSON(LS_KEYS.projects, projects);
  renderProjects();
  refreshOverview();
  toast("Project saved: " + project.name);
  return project;
}

function openProject(project) {
  const data = project.data || {};
  if (project.type === "speak" && data.text) {
    $("speakText").value = data.text;
    if (data.lang) $("speakLang").value = data.lang;
    updateSpeakMeta();
    showView("speak");
  } else if (project.type === "dub" && Array.isArray(data.segments)) {
    dubSegments = data.segments;
    saveJSON(LS_KEYS.dubSegments, dubSegments);
    renderDubSegments();
    showView("dub");
  } else if (project.type === "narrate" && data.script) {
    $("narrateScript").value = data.script;
    $("narrateTitle").value = project.name;
    narrateQueue = buildNarrateQueue(data.script);
    renderNarrateQueue();
    showView("narrate");
  } else if (project.type === "dictate" && data.text) {
    $("dictateText").value = data.text;
    showView("dictate");
  } else {
    showView("library");
    toast("Project opened. It has no editor payload to load.");
    return;
  }
  toast("Project opened: " + project.name);
}

// ---------- Engines ----------

const ENGINE_INFO = [
  { key: "browser", name: "Browser Native", desc: "Built-in speech synthesis and dictation from your browser. Works instantly, no install.", needs: "Nothing" },
  { key: "edge_tts", name: "Neural Speech (backend)", desc: "Downloadable neural voices as MP3 through the local backend.", needs: "pip install edge-tts" },
  { key: "faster_whisper", name: "File Transcription (backend)", desc: "Timed transcripts from uploaded audio through the local backend.", needs: "pip install faster-whisper" },
  { key: "piper", name: "Offline Voice Slot", desc: "Reserved slot for an offline voice engine you run yourself and connect through the backend.", needs: "Your own engine service" }
];

async function refreshEngines() {
  const cards = $("engineCards");
  cards.innerHTML = "";
  let health = null;
  try {
    const response = await fetch(BACKEND_BASE + "/health");
    if (response.ok) health = await response.json();
  } catch (err) {
    health = null;
  }
  const backendUp = Boolean(health);
  $("backendPill").textContent = backendUp ? "Backend: online" : "Backend: offline";
  $("enginesStatus").textContent = backendUp ? "Backend online" : "Backend offline";
  ENGINE_INFO.forEach((engine) => {
    let statusText;
    let statusClass;
    if (engine.key === "browser") {
      statusText = synth ? "Available" : "Not supported in this browser";
      statusClass = synth ? "ok" : "off";
    } else if (engine.key === "piper") {
      statusText = "Slot ready - connect your engine";
      statusClass = "off";
    } else if (!backendUp) {
      statusText = "Backend offline";
      statusClass = "off";
    } else {
      const installed = health.engines && health.engines[engine.key];
      statusText = installed ? "Installed" : "Not installed";
      statusClass = installed ? "ok" : "off";
    }
    const card = document.createElement("div");
    card.className = "engine-card";
    card.innerHTML =
      "<h3>" + escapeHtml(engine.name) + "</h3>" +
      "<div class=\"engine-status " + statusClass + "\">" + escapeHtml(statusText) + "</div>" +
      "<p class=\"muted small\">" + escapeHtml(engine.desc) + "</p>" +
      "<p class=\"muted small\">Needs: " + escapeHtml(engine.needs) + "</p>";
    cards.appendChild(card);
  });
  $("enginesDetail").textContent = backendUp
    ? "Backend " + health.app + " " + health.version + " is online. Engines: " + JSON.stringify(health.engines)
    : "Backend is offline. Local: start it with cd backend && uvicorn main:app --host 127.0.0.1 --port 8000. Hosted web build: set your backend URL in Settings, or run the Docker server which serves the app and backend together.";
  showDesktopPlatform();
}

function showDesktopPlatform() {
  const info = window.vaniforgeDesktop;
  const text = info
    ? "Desktop app platform: " + info.platform + " (Electron " + (info.versions && info.versions.electron ? info.versions.electron : "unknown") + ")."
    : "Running in a browser or installed web app. Desktop builds are available for Windows, macOS, and Linux.";
  const a = $("desktopPlatformLine");
  const b = $("settingsPlatformLine");
  if (a) a.textContent = text;
  if (b) b.textContent = text;
}

// ---------- Shared UI helpers ----------

function syncSliderLabels() {
  $("rateVal").textContent = parseFloat($("speakRate").value).toFixed(2);
  $("pitchVal").textContent = parseFloat($("speakPitch").value).toFixed(2);
  $("volumeVal").textContent = parseFloat($("speakVolume").value).toFixed(2);
}

// ---------- Initialisation ----------

function init() {
  applyAccent();
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => showView(btn.dataset.view));
  });
  document.querySelectorAll("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => showView(btn.dataset.goto));
  });

  ["speakLang", "designLang", "profileLang", "dictateLang", "dubSourceLang", "dubTargetLang", "narrateLang", "settingsLang"]
    .forEach((id) => fillLanguageSelect($(id), settings.lang));
  $("dubTargetLang").value = "hi-IN";
  $("settingsAccent").value = settings.accent || "#2dd4bf";
  $("settingsBackendUrl").value = settings.backendUrl || "";

  if (synth) {
    refreshVoices();
    if (typeof synth.onvoiceschanged !== "undefined") synth.onvoiceschanged = refreshVoices;
  } else {
    $("speechStatus").textContent = "Speech not supported";
  }

  // Speak wiring
  $("speakLang").addEventListener("change", () => { fillVoiceSelect($("speakVoice"), $("speakLang").value); });
  $("narrateLang").addEventListener("change", () => { fillVoiceSelect($("narrateVoice"), $("narrateLang").value); });
  ["speakRate", "speakPitch", "speakVolume"].forEach((id) => {
    $(id).addEventListener("input", () => { syncSliderLabels(); updateSpeakMeta(); });
  });
  $("speakText").addEventListener("input", updateSpeakMeta);
  $("speakPlay").addEventListener("click", playSpeakQueue);
  $("speakPause").addEventListener("click", () => { if (synth) synth.pause(); $("speechStatus").textContent = "Paused"; });
  $("speakResume").addEventListener("click", () => { if (synth) synth.resume(); $("speechStatus").textContent = "Speaking"; });
  $("speakStop").addEventListener("click", () => {
    speakCancelled = true;
    if (synth) synth.cancel();
    $("speechStatus").textContent = "Stopped";
  });
  $("speakDownload").addEventListener("click", downloadSpeakMp3);
  $("speakSaveProject").addEventListener("click", () => {
    saveProject("Speak project " + new Date().toLocaleTimeString(), "speak", {
      text: $("speakText").value, lang: $("speakLang").value
    });
  });
  $("speakProfile").addEventListener("change", () => {
    const id = $("speakProfile").value;
    if (!id) return;
    const profile = loadJSON(LS_KEYS.profiles, []).find((p) => p.id === id);
    if (profile) applyProfile(profile, false);
  });

  // Design wiring
  $("designChips").addEventListener("click", (event) => {
    const word = event.target.dataset ? event.target.dataset.word : "";
    if (!word) return;
    const area = $("designDesc");
    area.value = (area.value.trim() ? area.value.trim() + ", " : "") + word;
  });
  $("designApply").addEventListener("click", () => {
    currentDesign = designFromDescription($("designDesc").value, $("designLang").value);
    $("designResult").textContent = describeDesign(currentDesign);
  });
  $("designPreview").addEventListener("click", () => {
    if (!currentDesign) currentDesign = designFromDescription($("designDesc").value, $("designLang").value);
    $("designResult").textContent = describeDesign(currentDesign);
    speakOne("This is a preview of your designed voice. Warm, clear, and ready to narrate.", {
      lang: currentDesign.lang, voiceName: currentDesign.voiceName,
      rate: currentDesign.rate, pitch: currentDesign.pitch, volume: 1
    });
  });
  $("designSave").addEventListener("click", () => {
    if (!currentDesign) currentDesign = designFromDescription($("designDesc").value, $("designLang").value);
    const name = $("designName").value.trim() || "Voice preset";
    const presets = loadJSON(LS_KEYS.presets, []);
    presets.unshift(Object.assign({ id: uid(), name }, currentDesign));
    saveJSON(LS_KEYS.presets, presets);
    renderPresets();
    toast("Preset saved: " + name);
  });
  $("designUseSpeak").addEventListener("click", () => {
    if (!currentDesign) currentDesign = designFromDescription($("designDesc").value, $("designLang").value);
    applyDesignToSpeak(currentDesign);
    showView("speak");
    toast("Design applied in Speak.");
  });

  // Profiles wiring
  $("profileRecord").addEventListener("click", startRecording);
  $("profileStopRecord").addEventListener("click", () => {
    if (mediaRecorder && mediaRecorder.state !== "inactive") mediaRecorder.stop();
  });
  $("profileFile").addEventListener("change", () => {
    const file = $("profileFile").files[0];
    if (!file) return;
    referenceBlob = file;
    $("profileAudio").src = URL.createObjectURL(file);
    $("profileRecordStatus").textContent = "Reference file loaded";
    toast("Reference file loaded. Analyse it next.");
  });
  $("profileAnalyse").addEventListener("click", async () => {
    if (!referenceBlob) { toast("Record or upload a reference first."); return; }
    $("profileAnalysis").textContent = "Analysing reference audio...";
    try {
      referenceAnalysis = await analyseReferenceAudio(referenceBlob);
      $("profileAnalysis").textContent =
        "Duration " + referenceAnalysis.durationSeconds + " seconds. Median pitch about " +
        (referenceAnalysis.medianPitchHz || "unknown") + " Hz from " + referenceAnalysis.framesAnalysed +
        " voiced frames. Suggested speech pitch " + referenceAnalysis.speechPitch.toFixed(2) +
        ". This profile uses profile-based voice matching; connect a neural engine through the backend for true cloning.";
    } catch (err) {
      $("profileAnalysis").textContent = "Analysis failed: " + err.message + ". Try a WAV or MP3 reference.";
    }
  });
  $("profileSave").addEventListener("click", () => {
    if (!$("profileConsent").checked) {
      toast("Confirm consent before saving a profile.");
      return;
    }
    const name = $("profileName").value.trim() || "My voice profile";
    const lang = $("profileLang").value;
    const voice = pickVoice(lang, "");
    const profile = {
      id: uid(),
      name,
      lang,
      pitch: referenceAnalysis ? referenceAnalysis.speechPitch : 1,
      rate: 1,
      voiceName: voice ? voice.name : "",
      source: referenceBlob ? "reference recording" : "manual",
      medianPitchHz: referenceAnalysis ? referenceAnalysis.medianPitchHz : 0,
      createdAt: Date.now()
    };
    const profiles = loadJSON(LS_KEYS.profiles, []);
    profiles.unshift(profile);
    saveJSON(LS_KEYS.profiles, profiles);
    renderProfiles();
    refreshOverview();
    toast("Profile saved: " + name);
  });

  // Dictate wiring
  setupDictation();
  $("dictateStart").addEventListener("click", () => {
    if (!recognition) return;
    recognition.lang = $("dictateLang").value;
    dictateStartedAt = Date.now();
    dictating = true;
    try { recognition.start(); } catch (err) { /* already running */ }
    $("dictateStart").disabled = true;
    $("dictateStop").disabled = false;
    $("dictateStatus").textContent = "Listening...";
  });
  $("dictateStop").addEventListener("click", () => {
    dictating = false;
    if (recognition) recognition.stop();
    $("dictateStart").disabled = false;
    $("dictateStop").disabled = true;
    $("dictateStatus").textContent = "Dictation idle";
  });
  $("transcribeUpload").addEventListener("click", transcribeFileWithBackend);
  $("dictateAddSegment").addEventListener("click", () => {
    const text = $("dictateText").value.trim();
    if (!text) { toast("Transcript is empty."); return; }
    const lastEnd = dictateSegments.length ? dictateSegments[dictateSegments.length - 1].end : 0;
    addDictateSegment(text, lastEnd, lastEnd + Math.max(2, estimateSeconds(text, 1)));
    toast("Segment added.");
  });
  $("dictateExportTxt").addEventListener("click", () => downloadText($("dictateText").value, "vaniforge-transcript.txt"));
  $("dictateExportSrt").addEventListener("click", () => downloadText(buildSrt(dictateSegments), "vaniforge-transcript.srt"));
  $("dictateExportVtt").addEventListener("click", () => downloadText(buildVtt(dictateSegments), "vaniforge-transcript.vtt", "text/vtt;charset=utf-8"));
  $("dictateClear").addEventListener("click", () => {
    $("dictateText").value = "";
    dictateSegments = [];
    saveJSON(LS_KEYS.dictateSegments, dictateSegments);
    renderDictateSegments();
  });

  // Dub wiring
  $("dubVideoFile").addEventListener("change", () => {
    const file = $("dubVideoFile").files[0];
    if (!file) return;
    $("dubVideo").src = URL.createObjectURL(file);
    toast("Video loaded: " + file.name);
  });
  $("dubVideo").addEventListener("timeupdate", () => {
    $("dubVideoTime").textContent = "Video time: " + $("dubVideo").currentTime.toFixed(1) + "s";
  });
  $("segUseTime").addEventListener("click", () => {
    const t = $("dubVideo").currentTime || 0;
    $("segStart").value = t.toFixed(1);
    $("segEnd").value = (t + 3).toFixed(1);
    updateSegFit();
  });
  ["segStart", "segEnd", "segSource", "segTranslated"].forEach((id) => {
    $(id).addEventListener("input", updateSegFit);
  });
  $("segTranslate").addEventListener("click", async () => {
    const source = $("segSource").value.trim();
    if (!source) { toast("Enter the source line first."); return; }
    toast("Translating...");
    try {
      const translated = await translateText(source, $("dubSourceLang").value, $("dubTargetLang").value);
      $("segTranslated").value = translated;
      updateSegFit();
      toast("Translation ready. Check the timing fit before adding.");
    } catch (err) {
      toast("Translation failed: " + err.message + ". Type the dub line manually.");
    }
  });
  $("segAdd").addEventListener("click", () => {
    const start = parseFloat($("segStart").value) || 0;
    const end = parseFloat($("segEnd").value) || 0;
    const source = $("segSource").value.trim();
    const translated = $("segTranslated").value.trim();
    if (!source && !translated) { toast("Enter a source or dub line first."); return; }
    if (end <= start) { toast("End time must be after start time."); return; }
    dubSegments.push({ id: uid(), start, end, source, translated });
    saveJSON(LS_KEYS.dubSegments, dubSegments);
    renderDubSegments();
    refreshOverview();
    toast("Segment added.");
  });
  $("segPreview").addEventListener("click", () => {
    const text = $("segTranslated").value.trim() || $("segSource").value.trim();
    if (!text) { toast("Enter a dub line first."); return; }
    speakOne(text, { lang: $("dubTargetLang").value, voiceName: "", rate: 1, pitch: 1, volume: 1 });
  });
  $("dubExportSrt").addEventListener("click", () => downloadText(buildSrt(dubSegments), "vaniforge-dub.srt"));
  $("dubExportVtt").addEventListener("click", () => downloadText(buildVtt(dubSegments), "vaniforge-dub.vtt", "text/vtt;charset=utf-8"));
  $("dubExportJson").addEventListener("click", () => downloadText(JSON.stringify({ segments: dubSegments }, null, 2), "vaniforge-dub.json", "application/json"));
  $("dubSaveProject").addEventListener("click", () => {
    saveProject("Dub project " + new Date().toLocaleTimeString(), "dub", { segments: dubSegments });
  });

  // Narrate wiring
  $("narrateBuild").addEventListener("click", () => {
    narrateQueue = buildNarrateQueue($("narrateScript").value);
    renderNarrateQueue();
    toast(narrateQueue.length ? "Queue built: " + narrateQueue.length + " items." : "No speakable lines found.");
  });
  $("narratePlayAll").addEventListener("click", playNarrateQueue);
  $("narrateStop").addEventListener("click", () => {
    narrateCancelled = true;
    if (synth) synth.cancel();
  });
  $("narrateExport").addEventListener("click", () => {
    downloadText(JSON.stringify({
      title: $("narrateTitle").value.trim() || "Narration project",
      lang: $("narrateLang").value,
      script: $("narrateScript").value,
      queue: narrateQueue
    }, null, 2), "vaniforge-narration.json", "application/json");
  });
  $("narrateSaveProject").addEventListener("click", () => {
    saveProject($("narrateTitle").value.trim() || "Narration project", "narrate", {
      script: $("narrateScript").value, lang: $("narrateLang").value
    });
  });

  // Sound wiring
  $("soundPlay").addEventListener("click", () => {
    stopSoundPreview();
    soundContext = new (window.AudioContext || window.webkitAudioContext)();
    soundNodes = buildSoundGraph(soundContext, soundContext.destination, $("soundKind").value, parseInt($("soundBpm").value, 10) || 90);
    $("soundStatus").textContent = "Preview playing: " + $("soundKind").value + ".";
  });
  $("soundStop").addEventListener("click", stopSoundPreview);
  $("soundDownload").addEventListener("click", downloadSoundWav);

  // Library wiring
  $("projectCreate").addEventListener("click", () => {
    saveProject($("projectName").value.trim() || "Untitled project", $("projectType").value, {});
    $("projectName").value = "";
  });
  $("libraryExport").addEventListener("click", () => {
    downloadText(JSON.stringify({
      projects: loadJSON(LS_KEYS.projects, []),
      profiles: loadJSON(LS_KEYS.profiles, []),
      presets: loadJSON(LS_KEYS.presets, [])
    }, null, 2), "vaniforge-library.json", "application/json");
  });
  $("libraryImport").addEventListener("change", async () => {
    const file = $("libraryImport").files[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (Array.isArray(data.projects)) saveJSON(LS_KEYS.projects, data.projects);
      if (Array.isArray(data.profiles)) saveJSON(LS_KEYS.profiles, data.profiles);
      if (Array.isArray(data.presets)) saveJSON(LS_KEYS.presets, data.presets);
      renderProjects();
      renderProfiles();
      renderPresets();
      refreshOverview();
      toast("Library imported.");
    } catch (err) {
      toast("Import failed: file is not valid VaniForge JSON.");
    }
  });

  // Engines wiring
  $("enginesRefresh").addEventListener("click", refreshEngines);

  // Settings wiring
  $("settingsSave").addEventListener("click", () => {
    settings.lang = $("settingsLang").value;
    settings.accent = $("settingsAccent").value;
    settings.backendUrl = $("settingsBackendUrl").value.trim().replace(/\/+$/, "");
    saveJSON(LS_KEYS.settings, settings);
    BACKEND_BASE = resolveBackendBase();
    applyAccent();
    refreshEngines();
    $("settingsResult").textContent = "Settings saved. Default language " + settings.lang + ". Backend: " + (BACKEND_BASE || "same origin (hosted)") + ".";
    toast("Settings saved.");
  });
  $("settingsResetData").addEventListener("click", () => {
    Object.values(LS_KEYS).forEach((key) => localStorage.removeItem(key));
    dubSegments = [];
    dictateSegments = [];
    narrateQueue = [];
    renderProjects();
    renderProfiles();
    renderPresets();
    renderDubSegments();
    renderDictateSegments();
    renderNarrateQueue();
    refreshOverview();
    toast("Local VaniForge data reset.");
  });

  syncSliderLabels();
  updateSpeakMeta();
  renderPresets();
  renderProfiles();
  renderDictateSegments();
  renderDubSegments();
  updateSegFit();
  renderNarrateQueue();
  renderProjects();
  refreshOverview();
  refreshEngines();
  showDesktopPlatform();

  if ("serviceWorker" in navigator && /^https?:$/.test(window.location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* offline support is optional */ });
  }
}

document.addEventListener("DOMContentLoaded", init);
