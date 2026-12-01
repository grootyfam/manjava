// Serverless function Vercel: penyimpanan data bersama (Upstash Redis via REST)
const crypto = require("crypto");

const COLS = ["tx", "cap", "stok", "paket", "cfg"];
const PREFIX = "barber:";

function redisEnv() {
  return {
    url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
  };
}

async function pipeline(cmds) {
  const { url, token } = redisEnv();
  const r = await fetch(url.replace(/\/$/, "") + "/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error("redis " + r.status);
  return r.json();
}

function pinOk(given) {
  const want = process.env.APP_PIN || "";
  const h = (v) => crypto.createHash("sha256").update(String(v || "")).digest();
  return want.length > 0 && crypto.timingSafeEqual(h(given), h(want));
}

function pairs(raw) {
  if (Array.isArray(raw)) {
    const o = {};
    for (let i = 0; i < raw.length; i += 2) o[raw[i]] = raw[i + 1];
    return o;
  }
  return raw && typeof raw === "object" ? raw : {};
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const { url, token } = redisEnv();
  if (!process.env.APP_PIN) return res.status(500).json({ error: "APP_PIN belum diatur" });
  if (!url || !token) return res.status(500).json({ error: "Database Redis belum terhubung" });
  if (!pinOk(req.headers["x-pin"])) return res.status(401).json({ error: "PIN salah" });

  try {
    if (req.method === "GET") {
      const out = await pipeline(COLS.map((c) => ["HGETALL", PREFIX + c]));
      const data = {};
      COLS.forEach((c, i) => {
        const map = pairs(out[i] && out[i].result);
        const parsed = {};
        Object.keys(map).forEach((id) => {
          try { parsed[id] = typeof map[id] === "string" ? JSON.parse(map[id]) : map[id]; } catch (e) {}
        });
        data[c] = c === "cfg" ? parsed : Object.keys(parsed).sort().map((id) => parsed[id]);
      });
      return res.status(200).json(data);
    }

    if (req.method === "POST") {
      let b = req.body;
      if (typeof b === "string") { try { b = JSON.parse(b); } catch (e) { b = null; } }
      if (!b || !COLS.includes(b.col) || !/^[A-Za-z0-9_-]{1,64}$/.test(String(b.id || ""))) {
        return res.status(400).json({ error: "Permintaan tidak valid" });
      }
      const key = PREFIX + b.col;
      if (b.op === "set") {
        if (!b.data || typeof b.data !== "object") return res.status(400).json({ error: "Data tidak valid" });
        const json = JSON.stringify(b.data);
        if (json.length > 20000) return res.status(413).json({ error: "Data terlalu besar" });
        await pipeline([["HSET", key, b.id, json]]);
        return res.status(200).json({ ok: true });
      }
      if (b.op === "del") {
        await pipeline([["HDEL", key, b.id]]);
        return res.status(200).json({ ok: true });
      }
      return res.status(400).json({ error: "Operasi tidak dikenal" });
    }

    return res.status(405).json({ error: "Method tidak diizinkan" });
  } catch (e) {
    return res.status(500).json({ error: "Kesalahan server" });
  }
};
