// POST /api/seal { txHash, parts?: [{ dataBase64, contentType, fileName }] }
// Verifies the paid entry on Arc, then stores it (and its files) on Walrus.
import { sealWish } from "../lib/seal.js";

export const config = { api: { bodyParser: { sizeLimit: "4.5mb" } } };

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    return res.status(200).json({ ok: true, ...(await sealWish(body.txHash, { parts: body.parts })) });
  } catch (e) {
    console.error("seal failed:", e);
    return res.status(e.status || 500).json({ error: e.message || String(e) });
  }
}
