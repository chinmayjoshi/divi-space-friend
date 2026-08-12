"use strict";

/* ============ Starfield background ============ */
const bgCanvas = document.getElementById("bg");
const bgCtx = bgCanvas.getContext("2d");
let stars = [];
let shooting = [];
let warpSpeed = 0;

function resizeBg() {
  bgCanvas.width = window.innerWidth;
  bgCanvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeBg);
resizeBg();

function makeStars() {
  stars = [];
  const n = Math.floor((bgCanvas.width * bgCanvas.height) / 6000);
  for (let i = 0; i < n; i++) {
    stars.push({
      x: Math.random() * bgCanvas.width,
      y: Math.random() * bgCanvas.height,
      r: Math.random() * 1.8 + 0.4,
      tw: Math.random() * Math.PI * 2,
    });
  }
}
makeStars();

function drawBg() {
  bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
  for (const s of stars) {
    const alpha = 0.4 + 0.6 * Math.abs(Math.sin(s.tw));
    bgCtx.beginPath();
    bgCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    bgCtx.fillStyle = `rgba(255,255,255,${alpha})`;
    bgCtx.fill();
    s.tw += 0.02;
    if (warpSpeed > 0) {
      s.x -= warpSpeed;
      s.y += warpSpeed * 0.15;
      if (s.x < 0) s.x = bgCanvas.width;
      if (s.y > bgCanvas.height) s.y = 0;
    }
  }
  if (Math.random() < 0.005 && warpSpeed === 0) {
    shooting.push({
      x: Math.random() * bgCanvas.width,
      y: Math.random() * bgCanvas.height * 0.4,
      vx: -6 - Math.random() * 6,
      vy: 3 + Math.random() * 3,
      life: 1,
    });
  }
  for (let i = shooting.length - 1; i >= 0; i--) {
    const m = shooting[i];
    m.x += m.vx;
    m.y += m.vy;
    m.life -= 0.02;
    bgCtx.beginPath();
    bgCtx.moveTo(m.x, m.y);
    bgCtx.lineTo(m.x - m.vx * 6, m.y - m.vy * 6);
    bgCtx.strokeStyle = `rgba(255,255,255,${m.life})`;
    bgCtx.lineWidth = 2;
    bgCtx.stroke();
    if (m.life <= 0) shooting.splice(i, 1);
  }
  requestAnimationFrame(drawBg);
}
drawBg();

/* ============ Helpers ============ */
const $ = (id) => document.getElementById(id);
const sparkles = $("sparkles");

function rnd(min, max) { return Math.random() * (max - min) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

const MAGIC_COLORS = ["#f0abfc", "#67e8f9", "#facc15", "#a3e635", "#fb923c", "#f472b6", "#a855f7"];

function playBeep(freq = 600, dur = 0.12, type = "sine") {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  } catch (e) {}
}

/* ============ Divi UI reactions ============ */
const diviAvatar = $("diviAvatar");
const diviBubble = $("diviBubble");

function diviSay(text) {
  diviBubble.textContent = text;
  diviBubble.style.opacity = 1;
}
function diviTalk(on) {
  diviAvatar.classList.toggle("talking", on);
}
function diviWave() {
  diviAvatar.classList.add("wave");
  setTimeout(() => diviAvatar.classList.remove("wave"), 1100);
}

/* ============ Magic effects ============ */
function spawnParticle(el, opts) {
  el.style.left = opts.x + "px";
  el.style.top = opts.y + "px";
  el.style.width = opts.size + "px";
  el.style.height = opts.size + "px";
  el.style.background = opts.bg || "white";
  el.style.borderRadius = "50%";
  document.body.appendChild(el);
  return el;
}

function starRain(count = 40) {
  playBeep(900, 0.15);
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "particle";
    const size = rnd(8, 22);
    const x = rnd(0, window.innerWidth);
    const y = rnd(-200, -20);
    spawnParticle(el, { x, y, size, bg: pick(MAGIC_COLORS) });
    const sway = rnd(-1, 1);
    const spin = rnd(0, 360);
    el.animate(
      [
        { transform: `translate(0,0) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${sway * 80}px, ${window.innerHeight + 100}px) rotate(${spin}deg)`, opacity: 0 },
      ],
      { duration: rnd(2500, 4500), easing: "linear" }
    ).onfinish = () => el.remove();
  }
}

function bubbleParty(count = 30) {
  playBeep(400, 0.12, "triangle");
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "bubble";
    const size = rnd(20, 70);
    const x = rnd(0, window.innerWidth);
    el.style.width = size + "px";
    el.style.height = size + "px";
    el.style.left = x + "px";
    el.style.top = window.innerHeight + 40 + "px";
    document.body.appendChild(el);
    el.animate(
      [
        { transform: "translate(0,0)", opacity: 0.9 },
        { transform: `translate(${rnd(-60, 60)}px, -${window.innerHeight + 120}px)`, opacity: 0 },
      ],
      { duration: rnd(3000, 6000), easing: "ease-out" }
    ).onfinish = () => el.remove();
  }
}

function confettiBlast(count = 120) {
  playBeep(700, 0.2, "square");
  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "confetti";
    const size = rnd(8, 16);
    const x = window.innerWidth / 2 + rnd(-30, 30);
    const y = window.innerHeight * 0.6;
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.style.width = size + "px";
    el.style.height = size * rnd(0.6, 1.6) + "px";
    el.style.background = pick(MAGIC_COLORS);
    document.body.appendChild(el);
    const angle = rnd(-Math.PI, 0);
    const power = rnd(6, 16);
    el.animate(
      [
        { transform: "translate(0,0) rotate(0deg)", opacity: 1 },
        { transform: `translate(${Math.cos(angle) * power * 40}px, ${Math.sin(angle) * power * 40}px) rotate(${rnd(360, 720)}deg)`, opacity: 0 },
      ],
      { duration: rnd(1200, 2600), easing: "cubic-bezier(.1,.7,.3,1)" }
    ).onfinish = () => el.remove();
  }
}

function planetPop() {
  playBeep(500, 0.1, "triangle");
  const planets = ["🪐", "🌍", "🌕", "🛸", "☄️", "🌟", "🍩"];
  const emojis = [];
  for (let i = 0; i < 8; i++) {
    const el = document.createElement("div");
    el.className = "particle";
    const size = rnd(40, 70);
    const x = rnd(size, window.innerWidth - size);
    const y = rnd(size, window.innerHeight - size);
    el.style.left = x + "px";
    el.style.top = y + "px";
    el.style.fontSize = size + "px";
    el.textContent = pick(planets);
    el.style.background = "transparent";
    el.style.cursor = "pointer";
    document.body.appendChild(el);
    emojis.push(el);
    el.addEventListener("pointerdown", () => {
      playBeep(rnd(600, 1200), 0.15, "sine");
      const burst = document.createElement("div");
      burst.className = "particle";
      burst.style.left = el.style.left;
      burst.style.top = el.style.top;
      burst.style.fontSize = size * 1.4 + "px";
      burst.textContent = "💥";
      burst.style.background = "transparent";
      document.body.appendChild(burst);
      burst.animate([{ transform: "scale(.5)", opacity: 1 }, { transform: "scale(2)", opacity: 0 }], { duration: 500 }).onfinish = () => burst.remove();
      el.remove();
    });
  }
  setTimeout(() => emojis.forEach((e) => e.remove()), 6000);
}

function hyperspace() {
  warpSpeed = 18;
  diviAvatar.classList.add("talking");
  setTimeout(() => {
    warpSpeed = 0;
    diviAvatar.classList.remove("talking");
  }, 1500);
}

let sparkleCursor = false;
document.addEventListener("pointermove", (e) => {
  if (!sparkleCursor) return;
  if (Math.random() < 0.5) {
    const el = document.createElement("div");
    el.className = "particle";
    const size = rnd(4, 10);
    el.style.left = e.clientX + rnd(-12, 12) + "px";
    el.style.top = e.clientY + rnd(-12, 12) + "px";
    el.style.width = size + "px";
    el.style.height = size + "px";
    el.style.background = pick(MAGIC_COLORS);
    el.style.boxShadow = `0 0 10px ${pick(MAGIC_COLORS)}`;
    document.body.appendChild(el);
    el.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(0)", opacity: 0 }], { duration: 600 }).onfinish = () => el.remove();
  }
});

const magicHandlers = {
  stars: () => starRain(50),
  bubbles: () => bubbleParty(35),
  confetti: () => confettiBlast(140),
  rainbow: () => { document.body.classList.toggle("rainbow"); $("rainbow").classList.toggle("active"); playBeep(800, 0.2, "triangle"); },
  hyperspace: hyperspace,
  planets: planetPop,
  sparklecursor: () => {
    sparkleCursor = !sparkleCursor;
    document.body.style.cursor = sparkleCursor ? "crosshair" : "default";
    if (sparkleCursor) playBeep(1000, 0.2, "sine");
  },
  night: () => { document.body.classList.toggle("night"); playBeep(200, 0.3); },
  draw: () => openDraw(),
};

document.querySelectorAll(".magic").forEach((btn) => {
  btn.addEventListener("click", () => {
    const m = btn.dataset.magic;
    const fn = magicHandlers[m];
    if (fn) fn();
    diviWave();
    if (m !== "rainbow" && m !== "sparklecursor" && m !== "night" && m !== "draw") {
      btn.animate([{ transform: "scale(1)" }, { transform: "scale(1.25)" }, { transform: "scale(1)" }], { duration: 400 });
    }
  });
});

/* ============ Keyword magic from Divi replies ============ */
function triggerMagicFromText(text) {
  const t = text.toLowerCase();
  if (t.includes("rain stars") || t.includes("star rain")) return starRain(50);
  if (t.includes("bubble")) return bubbleParty(35);
  if (t.includes("confetti")) return confettiBlast(140);
  if (t.includes("rainbow")) { if (!document.body.classList.contains("rainbow")) magicHandlers.rainbow(); return; }
  if (t.includes("warp") || t.includes("hyperspace") || t.includes("zoom")) return hyperspace();
  if (t.includes("night") || t.includes("dark")) { if (!document.body.classList.contains("night")) magicHandlers.night(); return; }
}

/* ============ Welcome ============ */
let kidName = localStorage.getItem("diviKidName") || "";
if (kidName) {
  $("welcome").hidden = true;
  diviSay(`Welcome back, ${kidName}! 💜`);
} else {
  diviSay("Hi friend! 👋");
}

$("startBtn").addEventListener("click", () => {
  const n = $("kidName").value.trim() || "friend";
  kidName = n;
  localStorage.setItem("diviKidName", n);
  $("welcome").hidden = true;
  diviSay(`Yay! Nice to meet you, ${n}! 💜`);
  diviWave();
  playBeep(900, 0.15);
  addMessage("divi", `Beep-boop! Hi ${n}! I'm Divi from Planet K. 🪐 What do you love to do for fun?`);
  speak(`Beep boop! Hi ${n}! I'm Divi from Planet K. What do you love to do for fun?`);
});

$("kidName").addEventListener("keydown", (e) => { if (e.key === "Enter") $("startBtn").click(); });

/* ============ Chat ============ */
const chatEl = $("chat");
let conversationId = null;
let history = [];

function addMessage(role, text) {
  const wrap = document.createElement("div");
  wrap.className = "msg " + (role === "assistant" ? "divi" : "kid");
  const avatar = document.createElement("img");
  avatar.className = "avatar";
  if (role === "assistant") {
    avatar.src = "assets/divi-avatar.png";
  } else {
    avatar.src = "data:image/svg+xml;utf8," + encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80'><circle cx='40' cy='40' r='40' fill='#7c3aed'/><text x='40' y='54' font-size='38' text-anchor='middle'>🧒</text></svg>`
    );
  }
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;
  wrap.appendChild(avatar);
  wrap.appendChild(bubble);
  chatEl.appendChild(wrap);
  chatEl.scrollTop = chatEl.scrollHeight;
  return bubble;
}

function setTyping(on) { $("typing").hidden = !on; }

async function sendMessage(text) {
  if (!text.trim()) return;
  $("input").value = "";
  addMessage("kid", text);
  history.push({ role: "user", content: text });

  setTyping(true);
  diviTalk(true);

  let full = "";

  try {
    const resp = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, kidName, messages: history }),
    });
    if (!resp.ok) throw new Error("chat failed");
    conversationId = resp.headers.get("X-Conversation-Id") || conversationId;

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    let bubble = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const data = t.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        let obj;
        try { obj = JSON.parse(data); } catch (e) { continue; }
        if (obj.type === "meta") conversationId = obj.conversationId;
        if (obj.type === "delta") {
          full += obj.text;
          if (!bubble) bubble = addMessage("assistant", "");
          bubble.textContent = full;
          chatEl.scrollTop = chatEl.scrollHeight;
        }
      }
    }
  } catch (e) {
    if (!full) addMessage("assistant", "Oops! My antennae got tangled. Can you try again? 🙈");
  }

  setTyping(false);
  diviTalk(false);

  if (full) {
    history.push({ role: "assistant", content: full });
    const short = full.split(/[.!?]/, 1)[0] || full;
    diviSay(short.slice(0, 60));
    triggerMagicFromText(full);
    speak(full);
  }
}

function speak(text) {
  const useAI = $("voiceToggle").textContent.includes("AI");
  const clean = text.replace(/[🪐🌟✨💜🦖🎨🚀😄🙈🎉🌈🫧⭐]/gu, "").trim();
  if (!clean) return;
  if (useAI) {
    speakAI(clean);
  } else {
    speakBrowser(clean);
  }
}

function speakBrowser(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.05;
  u.pitch = 1.15;
  const voices = window.speechSynthesis.getVoices();
  const v = voices.find((v) => /en.*(female|samantha|zira|aria|natural)/i.test(v.name)) || voices.find((v) => v.lang.startsWith("en"));
  if (v) u.voice = v;
  window.speechSynthesis.speak(u);
}

async function speakAI(text) {
  try {
    const resp = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!resp.ok) throw new Error("tts failed");
    const sampleRate = Number(resp.headers.get("X-Audio-Sample-Rate")) || 24000;
    const player = new PCMPlayer(sampleRate);
    await player.playStream(resp.body);
  } catch (e) {
    speakBrowser(text);
  }
}

class PCMPlayer {
  constructor(sampleRate) {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.sampleRate = sampleRate;
    this.nextTime = 0;
    if (this.ctx.state === "suspended") this.ctx.resume();
  }
  async playStream(body) {
    const reader = body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = value.slice ? value.slice() : new Uint8Array(value);
      const int16 = new Int16Array(chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength));
      const f32 = new Float32Array(int16.length);
      for (let i = 0; i < int16.length; i++) f32[i] = int16[i] / 32768;
      this.schedule(f32);
    }
    await this.ctx.resume();
  }
  schedule(f32) {
    if (f32.length === 0) return;
    const buf = this.ctx.createBuffer(1, f32.length, this.sampleRate);
    buf.copyToChannel(f32, 0);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.ctx.destination);
    const now = this.ctx.currentTime;
    if (this.nextTime < now) this.nextTime = now;
    src.start(this.nextTime);
    this.nextTime += buf.duration;
  }
}

$("sendBtn").addEventListener("click", () => sendMessage($("input").value));
$("input").addEventListener("keydown", (e) => { if (e.key === "Enter") sendMessage($("input").value); });

/* ============ Voice input (speech to text) ============ */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;
let listening = false;
if (SR) {
  recognition = new SR();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = "en-US";
  recognition.onresult = (e) => {
    const text = e.results[0][0].transcript;
    $("input").value = text;
    sendMessage(text);
  };
  recognition.onend = () => {
    listening = false;
    $("micBtn").classList.remove("listening");
    $("micBtn").textContent = "🎤";
  };
}

$("micBtn").addEventListener("click", () => {
  if (!recognition) { addMessage("divi", "Sorry, my magic ears only work on some browsers. You can type to me instead! ⌨️"); return; }
  if (listening) { recognition.stop(); return; }
  listening = true;
  $("micBtn").classList.add("listening");
  $("micBtn").textContent = "🔴";
  recognition.start();
});

/* ============ Voice toggle ============ */
$("voiceToggle").addEventListener("click", () => {
  const ai = $("voiceToggle").textContent.includes("AI");
  $("voiceToggle").textContent = ai ? "🔊 Fast voice" : "🔊 AI voice";
  playBeep(ai ? 500 : 900, 0.12);
});

/* ============ Draw mode ============ */
function openDraw() {
  $("drawOverlay").hidden = false;
  const c = $("drawCanvas");
  c.width = c.clientWidth || 600;
  c.height = 360;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, c.width, c.height);
  let drawing = false;
  let last = null;
  const pos = (e) => {
    const r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
  };
  const drawLine = (a, b) => {
    ctx.strokeStyle = $("drawColor").value;
    ctx.lineWidth = $("drawSize").value;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  c.onpointerdown = (e) => { drawing = true; last = pos(e); drawLine(last, last); };
  c.onpointermove = (e) => { if (drawing) { const p = pos(e); drawLine(last, p); last = p; } };
  c.onpointerup = () => { drawing = false; };
  $("drawClear").onclick = () => { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); };
}
$("drawClose").addEventListener("click", () => {
  $("drawOverlay").hidden = true;
  diviSay("What a masterpiece! 🎨");
  playBeep(800, 0.15);
});

/* ============ Parental dashboard ============ */
let parentToken = sessionStorage.getItem("diviParentToken") || "";
$("parentsBtn").addEventListener("click", () => {
  $("parentsOverlay").hidden = false;
  if (parentToken) { $("pinView").hidden = true; $("convoView").hidden = false; loadConversations(); }
});
$("parentsClose").addEventListener("click", () => { $("parentsOverlay").hidden = true; });

$("pinBtn").addEventListener("click", async () => {
  const pin = $("pinInput").value;
  const resp = await fetch("/api/parent/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin }),
  });
  if (resp.ok) {
    const data = await resp.json();
    parentToken = data.token;
    sessionStorage.setItem("diviParentToken", parentToken);
    $("pinView").hidden = true;
    $("convoView").hidden = false;
    $("pinError").hidden = true;
    loadConversations();
  } else {
    $("pinError").hidden = false;
    playBeep(150, 0.3);
  }
});
$("pinInput").addEventListener("keydown", (e) => { if (e.key === "Enter") $("pinBtn").click(); });

async function loadConversations() {
  const resp = await fetch("/api/conversations", { headers: { Authorization: "Bearer " + parentToken } });
  if (!resp.ok) { sessionStorage.removeItem("diviParentToken"); parentToken = ""; $("pinView").hidden = false; $("convoView").hidden = true; return; }
  const list = await resp.json();
  const el = $("convoList");
  el.innerHTML = "";
  if (!list.length) { el.innerHTML = '<div class="convo-item muted">No conversations yet.</div>'; return; }
  for (const c of list) {
    const d = document.createElement("div");
    d.className = "convo-item";
    const date = new Date(c.createdAt).toLocaleString();
    d.innerHTML = `<div class="meta">${c.kidName} · ${date} · ${c.count} messages</div><div class="first">${c.first || "…"}</div>`;
    d.onclick = () => viewConversation(c.id);
    el.appendChild(d);
  }
}

async function viewConversation(id) {
  const resp = await fetch("/api/conversations/" + id, { headers: { Authorization: "Bearer " + parentToken } });
  if (!resp.ok) return;
  const conv = await resp.json();
  const el = $("convoDetail");
  el.innerHTML = "";
  const head = document.createElement("div");
  head.className = "meta";
  head.style.marginBottom = "10px";
  head.textContent = `${conv.kidName} — ${new Date(conv.createdAt).toLocaleString()}`;
  el.appendChild(head);
  for (const m of conv.messages) {
    const line = document.createElement("div");
    line.className = "line " + (m.role === "assistant" ? "assistant" : "user");
    line.innerHTML = `<div class="who">${m.role === "assistant" ? "Divi 🛸" : "Child 👦"}</div><div class="bubble">${escapeHtml(m.content)}</div>`;
    el.appendChild(line);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* Initial greeting if returning kid */
if (kidName && !sessionStorage.getItem("diviGreeted")) {
  sessionStorage.setItem("diviGreeted", "1");
  setTimeout(() => {
    addMessage("divi", `Beep-boop! Welcome back, ${kidName}! 💜 I missed you! What shall we talk about today?`);
    speak(`Beep boop! Welcome back, ${kidName}! I missed you! What shall we talk about today?`);
  }, 800);
}
