// GET /api/wish?id=<tokenId> -> the wish record read back from Walrus.
import { storedIndex, entryName, readJson, publication, morse } from "../lib/morse.js";

export default async function handler(req, res) {
  try {
    const id = Number(req.query.id);
    if (!Number.isInteger(id) || id < 0) return res.status(400).json({ error: "bad id" });
    const hit = (await storedIndex())[entryName(id)];
    if (!hit) return res.status(404).json({ error: "not stored on Walrus yet" });
    const { revision, data } = await readJson(hit.entryId);
    res.setHeader("Cache-Control", "s-maxage=3600");
    return res.status(200).json({
      network: morse().network,
      publicationId: publication().publicationId,
      entryId: hit.entryId,
      blobObjectId: hit.blobObjectId,
      contentType: revision.contentType,
      author: revision.author,
      record: data,
    });
  } catch (e) {
    console.error(e);
    return res.status(e.status || 500).json({ error: e.message });
  }
}
