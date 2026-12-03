// Hand the Morse publication's OwnerCap to another Sui address (e.g. the
// project owner's main wallet). The server keeps writing with its
// PublisherCap; the new owner can revoke that cap at any time.
// Run: node --env-file=.env scripts/transfer-owner.mjs <recipient>
import { transferOwnership, toOwnerCapId, toSuiAddress } from "@arcadiasystems/morse-sdk";
import { morse } from "../lib/morse.js";

const recipient = process.argv[2];
const capId = process.env.MORSE_OWNER_CAP_ID;
if (!recipient || !capId) throw new Error("usage: transfer-owner.mjs <recipient>  (needs MORSE_OWNER_CAP_ID in .env)");
const { adapter, config } = morse();
const res = await transferOwnership(adapter, config, { ownerCapId: toOwnerCapId(capId), recipient: toSuiAddress(recipient) });
console.log("OwnerCap", capId, "->", recipient, "digest", res.digest);
