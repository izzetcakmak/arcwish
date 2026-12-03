// GET /api/wishes -> every on-chain wish, flagged with its Walrus/Morse record if stored.
import { allWishes } from "../lib/arc.js";
import { storedIndex, entryName } from "../lib/morse.js";

export default async function handler(req, res) {
  try {
    const [wishes, index] = await Promise.all([allWishes(), storedIndex().catch((e) => (console.error(e), {}))]);
    const out = wishes.reverse().map((w) => ({ ...w, walrus: index[entryName(w.tokenId)] || null }));
    res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=60");
    return res.status(200).json({ count: out.length, stored: Object.keys(index).length, wishes: out });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  }
}
