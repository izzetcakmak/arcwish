// Verify a paid entry on Arc, then keep it on Walrus via Morse (idempotent).
//
// Every entry is one 0.01 USDC makeAWish call. The on-chain message is either
//   a plain wish (text only, <= 280 chars), or
//   "[wish|essay|thesis] <text or title> · sha256:<fingerprint>"
// where the entry carries up to MAX_PARTS parts (essay text, photos, PDFs…)
// and fingerprint = sha256( hex(sha256(part_1)) + "\n" + … + hex(sha256(part_n)) ).
// The server only stores parts whose fingerprint equals the one paid for on
// Arc, so the Arc tx is a timestamped proof of authorship for exactly them.
import { createHash } from "node:crypto";
import { verifyWishTx, WISH_CONTRACT, ARC_CHAIN_ID, httpError } from "./arc.js";
import { storeJson, storeBytes, storedIndex, entryName, docName, morse, aggregatorUrl } from "./morse.js";

export const MAX_PARTS = 5;
export const MAX_TOTAL_BYTES = 3 * 1024 * 1024; // Vercel request bodies cap at 4.5 MB (base64 overhead)
const PART_TYPES = /^(application\/pdf|text\/(plain|markdown)|application\/(msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document|epub\+zip)|image\/(png|jpeg|webp|gif))$/;
const MSG_RE = /^\[(wish|essay|thesis)\]\s+(.+?)\s+·\s+sha256:([0-9a-f]{64})$/s;

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
export const fingerprint = (partHashes) => sha256(partHashes.join("\n"));

export function parseMessage(message) {
  const m = MSG_RE.exec(message.trim());
  return m ? { kind: m[1], title: m[2], sha256: m[3] } : { kind: "wish", title: null, sha256: null };
}

function checkParts(rawParts, expected) {
  if (!Array.isArray(rawParts) || rawParts.length === 0) throw httpError(400, "this entry needs its files/text to be uploaded");
  if (rawParts.length > MAX_PARTS) throw httpError(400, `at most ${MAX_PARTS} parts`);
  const parts = rawParts.map((p) => {
    const bytes = Buffer.from(p?.dataBase64 || "", "base64");
    if (!bytes.length) throw httpError(400, "empty part");
    if (!PART_TYPES.test(p.contentType || "")) throw httpError(415, `unsupported file type: ${p.contentType}`);
    return { bytes, contentType: p.contentType, fileName: String(p.fileName || "").slice(0, 120) || null, sha256: sha256(bytes) };
  });
  if (parts.reduce((n, p) => n + p.bytes.length, 0) > MAX_TOTAL_BYTES) throw httpError(413, "files must total 3 MB or less");
  if (fingerprint(parts.map((p) => p.sha256)) !== expected) throw httpError(400, "content does not match the fingerprint paid for on Arc");
  return parts;
}

const inflight = new Map();

export async function sealWish(txHash, { index, parts: rawParts } = {}) {
  const wish = await verifyWishTx(txHash);
  const name = entryName(wish.tokenId);
  const existing = (index || (await storedIndex()))[name];
  if (existing) return { tokenId: wish.tokenId, already: true, ...existing };

  const meta = parseMessage(wish.message);
  const parts = meta.sha256 ? checkParts(rawParts, meta.sha256) : [];

  if (!inflight.has(name)) {
    inflight.set(name, (async () => {
      const stored = [];
      for (const [i, p] of parts.entries()) {
        const s = await storeBytes(docName(wish.tokenId, i), new Uint8Array(p.bytes), p.contentType);
        stored.push({
          part: i,
          fileName: p.fileName,
          contentType: p.contentType,
          bytes: p.bytes.length,
          sha256: p.sha256,
          morseEntryId: s.entryId,
          walrusBlobId: s.blobId,
          walrusBlobObjectId: s.blobObjectId,
          url: aggregatorUrl(s.blobId),
        });
      }
      const record = {
        app: "arcwish",
        version: 2,
        kind: meta.kind,
        tokenId: wish.tokenId,
        title: meta.kind === "wish" ? null : meta.title,
        message: meta.kind === "wish" ? (meta.title ?? wish.message) : null,
        author: wish.sender,
        timestamp: wish.timestamp,
        content: stored.length ? { fingerprint: meta.sha256, fingerprintRule: "sha256(join(part_sha256_hex, '\\n'))", parts: stored } : null,
        payment: { asset: "USDC", amount: wish.paidUSDC, chain: "arc-testnet", chainId: Number(ARC_CHAIN_ID) },
        proof: { contract: WISH_CONTRACT, txHash: wish.txHash, blockNumber: wish.blockNumber, onchainMessage: wish.message },
        storedAt: new Date().toISOString(),
      };
      const r = await storeJson(name, record);
      return { ...r, kind: meta.kind, parts: stored.length };
    })().finally(() => inflight.delete(name)));
  }
  const result = await inflight.get(name);
  return { tokenId: wish.tokenId, network: morse().network, ...result };
}
