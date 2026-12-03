// Swap part of the writer's testnet SUI for WAL at the Walrus testnet exchange.
// Run: node --env-file=.env scripts/get-wal.mjs [SUI=0.5]
import { Transaction } from "@mysten/sui/transactions";
import { morse } from "../lib/morse.js";

const EXCHANGE_PKG = "0x82593828ed3fcb8c6a235eac9abd0adbe9c5f9bbffa9b1e7a45cdd884481ef9f";
const EXCHANGE_ID = "0xf4d164ea2def5fe07dc573992a029e010dba09b1a8dcbc44c5c2e79567f39073";
if (morse().network !== "testnet") throw new Error("testnet only");

const sui = Number(process.argv[2] || 0.5);
const { client, keypair } = morse();
const owner = keypair.getPublicKey().toSuiAddress();
const tx = new Transaction();
const [coin] = tx.splitCoins(tx.gas, [BigInt(Math.round(sui * 1e9))]);
const wal = tx.moveCall({ target: `${EXCHANGE_PKG}::wal_exchange::exchange_all_for_wal`, arguments: [tx.object(EXCHANGE_ID), coin] });
tx.transferObjects([wal], owner);
const res = await client.signAndExecuteTransaction({ transaction: tx, signer: keypair, include: { effects: true } });
console.log("digest", res.Transaction?.digest ?? res.digest ?? JSON.stringify(res).slice(0, 300));
