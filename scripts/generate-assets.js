const fs = require("fs");
const path = require("path");

const API_KEY = process.env.OPENROUTER_API_KEY;
const BASE = "https://openrouter.ai/api/v1";

const OUT = path.join(__dirname, "..", "public", "assets");

async function generateImage(model, prompt, filename) {
  const res = await fetch(`${BASE}/images/generations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, prompt, n: 1, size: "1024x1024" }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Image gen failed (${res.status}) for ${filename}: ${txt.slice(0, 300)}`);
  }
  const data = await res.json();
  const b64 = data.data && data.data[0] && (data.data[0].b64_json || data.data[0].url);
  if (!b64) {
    throw new Error(`No image data for ${filename}: ${JSON.stringify(data).slice(0, 300)}`);
  }
  if (b64.startsWith("http")) {
    const r = await fetch(b64);
    const buf = Buffer.from(await r.arrayBuffer());
    fs.writeFileSync(path.join(OUT, filename), buf);
  } else {
    fs.writeFileSync(path.join(OUT, filename), Buffer.from(b64, "base64"));
  }
  console.log("WROTE", filename);
}

async function main() {
  if (!API_KEY) throw new Error("OPENROUTER_API_KEY not set");
  fs.mkdirSync(OUT, { recursive: true });

  const images = [
    {
      name: "divi-avatar.png",
      prompt:
        "Cute friendly cartoon alien child named Divi from planet K. Soft lavender-purple skin, big warm kind sparkling eyes, three little antennae with glowing tips, happy open smile, small rounded body, waving one hand. Cheerful and adorable, kids book illustration style, vibrant colors, clean soft gradient background of teal and purple.",
    },
    {
      name: "planet-k.png",
      prompt:
        "Fantasy cartoon planet K in outer space, dreamy colorful alien world with floating glowing crystals, rainbow rivers, candy-like mountains, two purple moons, sparkling stars, friendly tiny spaceships, vibrant children's book illustration style, no text.",
    },
    {
      name: "divi-lab.png",
      prompt:
        "Cozy cartoon alien laboratory room on planet K, cute gadgets and glowing potion bottles, a friendly purple alien child named Divi excitedly mixing a sparkly potion, floating stars and bubbles, warm cheerful children's book illustration, no text.",
    },
    {
      name: "divi-rocket.png",
      prompt:
        "Cute friendly cartoon alien child named Divi (purple skin, three antennae, big kind eyes) flying in a colorful toy rocket ship through space toward a magical rainbow planet, trailing stardust, happy and adventurous, children's book illustration style, no text.",
    },
  ];

  for (const img of images) {
    try {
      await generateImage("google/gemini-2.5-flash-image", img.prompt, img.name);
    } catch (e) {
      console.error("FAILED", img.name, e.message);
    }
  }
  console.log("DONE");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
