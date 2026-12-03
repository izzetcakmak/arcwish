// One-time: create the Arcwish publication + "wishes" collection on Morse and
// append their IDs to .env. Run: node --env-file=.env scripts/setup-morse.mjs
import { appendFileSync } from "node:fs";
import { createPublication, createCollection, StorageMode } from "@arcadiasystems/morse-sdk";
import { morse, COLLECTION } from "../lib/morse.js";

if (process.env.MORSE_PUBLICATION_ID) {
  console.log("Already set up:", process.env.MORSE_PUBLICATION_ID);
  process.exit(0);
}
const { adapter, config } = morse();
const pub = await createPublication(adapter, config, {
  name: "Arcwish — wishes made on Arc",
  slug: `arcwish-${Date.now()}`,
});
console.log("publication", pub);
await createCollection(adapter, config, {
  publicationId: pub.publicationId,
  publisherCapId: pub.publisherCapId,
  name: COLLECTION,
  storageMode: StorageMode.Blob,
});
appendFileSync(".env",
  `MORSE_PUBLICATION_ID=${pub.publicationId}\nMORSE_PUBLISHER_CAP_ID=${pub.publisherCapId}\nMORSE_OWNER_CAP_ID=${pub.ownerCapId}\n`);
console.log("collection created; IDs written to .env");
