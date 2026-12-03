import { morse } from "../lib/morse.js";
const { client, keypair } = morse();
const owner = keypair.getPublicKey().toSuiAddress();
const { balances } = await client.core.listBalances({ owner });
console.log(owner);
for (const b of balances) console.log(b.coinType, b.balance);
