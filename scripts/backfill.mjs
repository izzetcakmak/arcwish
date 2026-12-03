// Keep existing wishes on Walrus too, newest first. Safe to re-run: wishes
// already stored are skipped. Stops after 3 failures in a row (usually an
// empty SUI/WAL balance) so it does not burn through the rest of the list.
// Run: node --env-file=.env scripts/backfill.mjs [N=all]
import { allWishes, findMintTx } from "../lib/arc.js";
import { sealWish } from "../lib/seal.js";
import { storedIndex, entryName } from "../lib/morse.js";

const n = process.argv[2] ? Number(process.argv[2]) : Infinity;
const index = await storedIndex();
const done = Object.keys(index).filter((k) => k.startsWith("wish-")).length;
const todo = (await allWishes()).reverse().filter((w) => !index[entryName(w.tokenId)]).slice(0, n);
console.log(`${done} wishes already stored, sealing ${todo.length}`);

let ok = 0, failedInRow = 0;
const started = Date.now();
for (const w of todo) {
  try {
    const tx = await findMintTx(w.tokenId);
    if (!tx) { console.log(`#${w.tokenId}: mint tx not found, skipped`); continue; }
    const r = await sealWish(tx, { index });
    ok++; failedInRow = 0;
    console.log(`#${w.tokenId}: entry ${r.entryId} blob ${r.blobId} (${ok}/${todo.length}, ${((Date.now() - started) / 60000).toFixed(1)} min)`);
  } catch (e) {
    failedInRow++;
    console.log(`#${w.tokenId}: FAILED ${e.message?.split("\n")[0]}${e.cause ? " <- " + e.cause.message : ""}`);
    if (failedInRow >= 3) { console.log("3 failures in a row, stopping. Check balances: node --env-file=.env scripts/balance.mjs"); break; }
  }
}
console.log(`done: ${ok} sealed this run, ${done + ok} wishes on Walrus in total`);
