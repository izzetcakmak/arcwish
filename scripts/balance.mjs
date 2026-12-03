// Print the Walrus writer's Sui address and its SUI / WAL balances.
import { morse } from "../lib/morse.js";
const { client, keypair } = morse();
const owner = keypair.getPublicKey().toSuiAddress();
console.log(owner);
const res = await client.core.listBalances({ owner });
const list = res.balances ?? res.data ?? [];
if (!list.length) console.log("(no balances)", JSON.stringify(res).slice(0, 300));
for (const b of list) console.log(b.coinType, b.balance ?? b.totalBalance);
