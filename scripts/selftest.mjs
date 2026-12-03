// Offline checks for the fingerprint rule and message parsing (no network).
import assert from "node:assert/strict";
import { createHash, webcrypto } from "node:crypto";
import { fingerprint, parseMessage } from "../lib/seal.js";

const enc = new TextEncoder();
const parts = [enc.encode("# Essay\nhello"), new Uint8Array([0x25, 0x50, 0x44, 0x46, 1, 2, 3])];
const hex = (b) => createHash("sha256").update(b).digest("hex");

// Browser-side algorithm, as in public/index.html (WebCrypto).
async function browserFp(ps) {
  const h = async (b) => Buffer.from(await webcrypto.subtle.digest("SHA-256", b)).toString("hex");
  const hs = [];
  for (const p of ps) hs.push(await h(p));
  return h(enc.encode(hs.join("\n")));
}
const fp = fingerprint(parts.map(hex));
assert.equal(await browserFp(parts), fp);

assert.deepEqual(parseMessage("Çok param olsun "), { kind: "wish", title: null, sha256: null });
assert.deepEqual(parseMessage(`[essay] On · dots · sha256:${fp}`), { kind: "essay", title: "On · dots", sha256: fp });
assert.deepEqual(parseMessage(`[wish] A house by the sea · sha256:${fp}`).kind, "wish");
assert.equal(parseMessage(`[thesis] T · sha256:${fp.slice(1)}`).kind, "wish"); // malformed hash stays a plain wish
console.log("selftest ok", fp);
