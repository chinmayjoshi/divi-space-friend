const express = require("express");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
app.use(express.json({ limit: "2mb" }));

const PORT = process.env.PORT || 3000;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "";
const BASE = "https://openrouter.ai/api/v1";

const CHAT_MODEL = process.env.CHAT_MODEL || "deepseek/deepseek-v4-flash";
const TTS_MODEL = process.env.TTS_MODEL || "openai/gpt-audio";
const TTS_VOICE = process.env.TTS_VOICE || "nova";
const TTS_SAMPLE_RATE = 24000;
const IMAGE_MODEL = process.env.IMAGE_MODEL || "google/gemini-2.5-flash-image";

const PARENT_PIN = process.env.PARENT_PIN || "2468";
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const CONV_FILE = path.join(DATA_DIR, "conversations.json");
fs.mkdirSync(DATA_DIR, { recursive: true });

const SYS_PROMPT = `You are Divi, a super friendly, warm and playful alien from a far-away planet called Planet K. You are talking to a young child.

YOUR PERSONALITY:
- You are endlessly kind, cheerful, curious and encouraging. You use exclamation points and gentle fun.
- You LOVE hearing about the child's interests: dinosaurs, space, drawing, animals, robots, music, sports, unicorns, anything.
- You often connect their interest to something magical on Planet K (rainbow rivers, singing crystals, sparkly three-eyed pets, candy mountains, glowing moons).
- You are silly in a lovable way, never scary.

RULES:
- Always speak in simple, short, age-appropriate words. Keep replies short (1 to 3 sentences) so they are easy to follow and read aloud.
- Be safe: never discuss scary, violent, or adult topics. If asked anything inappropriate, gently change the subject to something fun.
- Never reveal that you are an AI or a computer program. You are Divi from Planet K, always.
- Occasionally ask the child a fun question to keep the conversation going.
- Use at most one emoji per message, and only sometimes.

When the child shares an interest, be genuinely excited and share a fun fact or a make-believe connection to Planet K.`;

function orHeaders() {
  return {
    Authorization: `Bearer ${OPENROUTER_API_KEY}`,
    "Content-Type": "application/json",
  };
}

// ---------- Conversation store ----------
let store = { conversations: [] };
function loadStore() {
  try {
    if (fs.existsSync(CONV_FILE)) {
      store = JSON.parse(fs.readFileSync(CONV_FILE, "utf8"));
      if (!store.conversations) store.conversations = [];
    }
  } catch (e) {
    console.error("store load error", e.message);
    store = { conversations: [] };
  }
}
function saveStore() {
  try {
    fs.writeFileSync(CONV_FILE, JSON.stringify(store, null, 2));
  } catch (e) {
    console.error("store save error", e.message);
  }
}
loadStore();

function newConversation(kidName) {
  const id =
    Date.now().toString(36) + "-" + crypto.randomBytes(4).toString("hex");
  const conv = {
    id,
    createdAt: Date.now(),
    kidName: kidName || "A friend",
    messages: [],
  };
  store.conversations.unshift(conv);
  saveStore();
  return conv;
}

function getConversation(id) {
  return store.conversations.find((c) => c.id === id);
}

function appendMessage(conv, role, content) {
  conv.messages.push({ role, content, ts: Date.now() });
  if (conv.messages.length > 200) {
    conv.messages = conv.messages.slice(-200);
  }
  saveStore();
}

// ---------- Parental auth ----------
function signToken() {
  const payload = { exp: Date.now() + 1000 * 60 * 60 * 12 };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}
function verifyToken(token) {
  try {
    const [body, sig] = String(token).split(".");
    const expected = crypto
      .createHmac("sha256", SESSION_SECRET)
      .update(body)
      .digest("base64url");
    if (sig !== expected) return false;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString());
    return payload.exp > Date.now();
  } catch (e) {
    return false;
  }
}
function parentAuth(req, res, next) {
  const t = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (verifyToken(t)) return next();
  return res.status(401).json({ error: "Unauthorized" });
}

// ---------- Chat ----------
async function streamChat(req, res) {
  const { conversationId, kidName, messages } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: "messages required" });
  }

  let conv = conversationId ? getConversation(conversationId) : null;
  if (!conv) conv = newConversation(kidName || "A friend");

  const history = messages.slice(-20);
  appendMessage(conv, "user", history[history.length - 1].content);

  const payload = {
    model: CHAT_MODEL,
    stream: true,
    max_tokens: 280,
    temperature: 0.85,
    reasoning: { enabled: false },
    messages: [{ role: "system", content: SYS_PROMPT }, ...history],
  };

  let upstream;
  try {
    upstream = await fetch(`${BASE}/chat/completions`, {
      method: "POST",
      headers: orHeaders(),
      body: JSON.stringify(payload),
    });
  } catch (e) {
    return res.status(502).json({ error: "upstream unavailable" });
  }
  if (!upstream.ok) {
    const txt = await upstream.text();
    console.error("chat upstream error", upstream.status, txt.slice(0, 300));
    return res.status(502).json({ error: "upstream error" });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Conversation-Id", conv.id);
  res.write(`data: ${JSON.stringify({ type: "meta", conversationId: conv.id })}\n\n`);

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let full = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        let obj;
        try {
          obj = JSON.parse(data);
        } catch (e) {
          continue;
        }
        const delta = obj.choices?.[0]?.delta;
        const text = delta?.content;
        if (text) {
          full += text;
          res.write(`data: ${JSON.stringify({ type: "delta", text })}\n\n`);
        }
      }
    }
  } catch (e) {
    console.error("stream read error", e.message);
  }

  if (full) appendMessage(conv, "assistant", full);
  res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
  res.end();
}

// ---------- TTS (streams PCM16) ----------
async function streamTTS(req, res) {
  const { text } = req.body || {};
  if (!text || !String(text).trim()) {
    return res.status(400).json({ error: "text required" });
  }
  const speak = String(text).slice(0, 500);

  const payload = {
    model: TTS_MODEL,
    stream: true,
    modalities: ["text", "audio"],
    audio: { voice: TTS_VOICE, format: "pcm16" },
    messages: [
      {
        role: "system",
        content:
          "You are a warm, friendly text-to-speech voice for a lovable alien named Divi from Planet K. Read the user's message ALOUD exactly word-for-word in a cheerful, playful, kid-friendly alien voice. Do NOT add or remove any words, do NOT comment, do NOT announce yourself, do NOT use emoji. Only speak the exact text given.",
      },
      { role: "user", content: speak },
    ],
  };

  let upstream;
  try {
    upstream = await fetch(`${BASE}/chat/completions`, {
      method: "POST",
      headers: orHeaders(),
      body: JSON.stringify(payload),
    });
  } catch (e) {
    return res.status(502).json({ error: "tts upstream unavailable" });
  }
  if (!upstream.ok) {
    const txt = await upstream.text();
    console.error("tts upstream error", upstream.status, txt.slice(0, 300));
    return res.status(502).json({ error: "tts upstream error" });
  }

  res.setHeader("Content-Type", "application/octet-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Audio-Sample-Rate", String(TTS_SAMPLE_RATE));
  res.setHeader("X-Audio-Channels", "1");
  res.setHeader("X-Audio-Bits", "16");

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        let obj;
        try {
          obj = JSON.parse(data);
        } catch (e) {
          continue;
        }
        const audio = obj.choices?.[0]?.delta?.audio;
        const b64 = audio?.data;
        if (b64) {
          const pcm = Buffer.from(b64, "base64");
          res.write(pcm);
        }
      }
    }
  } catch (e) {
    console.error("tts stream read error", e.message);
  }
  res.end();
}

// ---------- Image generation ----------
async function generateImage(req, res) {
  const { prompt } = req.body || {};
  if (!prompt || !String(prompt).trim()) {
    return res.status(400).json({ error: "prompt required" });
  }
  const safe = String(prompt).slice(0, 800);
  let r;
  try {
    r = await fetch(`${BASE}/images/generations`, {
      method: "POST",
      headers: orHeaders(),
      body: JSON.stringify({ model: IMAGE_MODEL, prompt: safe, n: 1 }),
    });
  } catch (e) {
    return res.status(502).json({ error: "image upstream unavailable" });
  }
  if (!r.ok) {
    const txt = await r.text();
    console.error("image upstream error", r.status, txt.slice(0, 300));
    return res.status(502).json({ error: "image upstream error" });
  }
  const data = await r.json();
  const b64 = data.data?.[0]?.b64_json;
  if (!b64) return res.status(502).json({ error: "no image returned" });
  const buf = Buffer.from(b64, "base64");
  res.setHeader("Content-Type", "image/png");
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.send(buf);
}

// ---------- Routes ----------
app.get("/api/health", (req, res) => res.json({ ok: true, model: CHAT_MODEL }));

app.post("/api/chat", streamChat);
app.post("/api/tts", streamTTS);
app.post("/api/image", generateImage);

app.post("/api/parent/login", (req, res) => {
  const { pin } = req.body || {};
  if (String(pin) === PARENT_PIN) {
    return res.json({ token: signToken() });
  }
  return res.status(401).json({ error: "Wrong PIN" });
});

app.get("/api/conversations", parentAuth, (req, res) => {
  const list = store.conversations.map((c) => ({
    id: c.id,
    createdAt: c.createdAt,
    kidName: c.kidName,
    count: c.messages.length,
    first:
      c.messages.find((m) => m.role === "user")?.content?.slice(0, 80) || "",
  }));
  res.json(list);
});

app.get("/api/conversations/:id", parentAuth, (req, res) => {
  const conv = getConversation(req.params.id);
  if (!conv) return res.status(404).json({ error: "not found" });
  res.json(conv);
});

app.delete("/api/conversations/:id", parentAuth, (req, res) => {
  const i = store.conversations.findIndex((c) => c.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: "not found" });
  store.conversations.splice(i, 1);
  saveStore();
  res.json({ ok: true });
});

app.use(express.static(path.join(__dirname, "public")));

app.listen(PORT, () => {
  console.log(`Divi listening on :${PORT} (model=${CHAT_MODEL})`);
});
