// POST /api/seal { txHash } -> verifies the paid wish on Arc, stores it on Walrus.
import { sealWish } from "../lib/seal.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    return res.status(200).json({ ok: true, ...(await sealWish(body.txHash)) });
  } catch (e) {
    console.error("seal failed:", e);
    return res.status(e.status || 500).json({ error: e.message || String(e) });
  }
}
