// GET /api/doc?id=<tokenId>&part=<n>[&download=1] -> one stored file/text part, read back from Walrus.
import { storedIndex, docName, entryName, readEntry, readJson } from "../lib/morse.js";

export default async function handler(req, res) {
  try {
    const id = Number(req.query.id);
    const part = Number(req.query.part ?? 0);
    if (!Number.isInteger(id) || id < 0 || !Number.isInteger(part) || part < 0) return res.status(400).json({ error: "bad id/part" });
    const index = await storedIndex();
    const hit = index[docName(id, part)];
    if (!hit) return res.status(404).json({ error: "no such part stored for this entry" });
    const { revision, bytes } = await readEntry(hit.entryId);
    let fileName = `arcwish-${id}-${part}`;
    const rec = index[entryName(id)];
    if (rec) fileName = (await readJson(rec.entryId)).data.content?.parts?.[part]?.fileName || fileName;
    const safe = fileName.replace(/[^\w.\- ]/g, "_");
    res.setHeader("Content-Type", revision.contentType);
    res.setHeader("Content-Disposition", `${req.query.download ? "attachment" : "inline"}; filename="${safe}"`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
    res.setHeader("Cache-Control", "public, max-age=86400, immutable");
    res.statusCode = 200;
    return res.end(Buffer.from(bytes));
  } catch (e) {
    console.error(e);
    return res.status(e.status || 500).json({ error: e.message });
  }
}
