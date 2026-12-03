// GET /api/wishes -> every on-chain entry, typed (wish/essay/thesis) and flagged
// with its Walrus/Morse record if stored.
import { allWishes } from "../lib/arc.js";
import { storedIndex, entryName } from "../lib/morse.js";
import { parseMessage } from "../lib/seal.js";

export default async function handler(req, res) {
  try {
    const [wishes, index] = await Promise.all([allWishes(), storedIndex().catch((e) => (console.error(e), {}))]);
    const partCount = {};
    for (const name of Object.keys(index)) {
      const m = /^doc-(\d+)-\d+$/.exec(name);
      if (m) partCount[m[1]] = (partCount[m[1]] || 0) + 1;
    }
    const out = wishes.reverse().map((w) => {
      const meta = parseMessage(w.message);
      return {
        ...w,
        kind: meta.kind,
        title: meta.title,
        sha256: meta.sha256,
        walrus: index[entryName(w.tokenId)] || null,
        parts: partCount[w.tokenId] || 0,
      };
    });
    const stored = out.filter((w) => w.walrus).length;
    res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=60");
    return res.status(200).json({ count: out.length, stored, wishes: out });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: e.message });
  }
}
