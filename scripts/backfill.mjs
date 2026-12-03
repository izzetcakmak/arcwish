// Keep the newest N existing wishes on Walrus too.
// Run: node --env-file=.env scripts/backfill.mjs [N=20]
import { allWishes, findMintTx } from "../lib/arc.js";
import { sealWish } from "../lib/seal.js";
import { storedIndex, entryName } from "../lib/morse.js";

const n = Number(process.argv[2] || 20);
const index = await storedIndex();
const todo = (await allWishes()).reverse().filter((w) => !index[entryName(w.tokenId)]).slice(0, n);
console.log(`${Object.keys(index).filter((k) => k.startsWith("wish-")).length} wishes already stored, sealing ${todo.length}`);
for (const w of todo) {
  try {
    const tx = await findMintTx(w.tokenId);
    if (!tx) { console.log(`#${w.tokenId}: mint tx not found`); continue; }
    const r = await sealWish(tx, { index });
    console.log(`#${w.tokenId}: entry ${r.entryId} blob ${r.blobId}`);
  } catch (e) {
    console.log(`#${w.tokenId}: FAILED ${e.message}`);
  }
}
