// Round-trip a binary file (icon PNG) through Morse/Walrus and compare sha256.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { storeBytes, readEntry, aggregatorUrl } from "../lib/morse.js";

const bytes = readFileSync("public/apple-icon-180x180.png");
const h = (b) => createHash("sha256").update(b).digest("hex");
const s = await storeBytes(`debug-bin-${Date.now()}`, new Uint8Array(bytes), "image/png", 5);
const back = await readEntry(s.entryId);
const pub = Buffer.from(await (await fetch(aggregatorUrl(s.blobId))).arrayBuffer());
console.log({ entryId: s.entryId, size: bytes.length, sdkMatch: h(back.bytes) === h(bytes), aggregatorMatch: h(pub) === h(bytes), type: back.revision.contentType });
