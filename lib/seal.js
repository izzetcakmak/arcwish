// Verify a paid wish on Arc, then keep it on Walrus via Morse (idempotent).
import { verifyWishTx, WISH_CONTRACT, ARC_CHAIN_ID } from "./arc.js";
import { storeJson, storedIndex, entryName, morse } from "./morse.js";

const inflight = new Map();

export async function sealWish(txHash, { index } = {}) {
  const wish = await verifyWishTx(txHash);
  const name = entryName(wish.tokenId);
  const existing = (index || (await storedIndex()))[name];
  if (existing) return { tokenId: wish.tokenId, already: true, ...existing };

  if (!inflight.has(name)) {
    const record = {
      app: "arcwish",
      version: 1,
      wish: { tokenId: wish.tokenId, message: wish.message, sender: wish.sender, timestamp: wish.timestamp },
      payment: { asset: "USDC", amount: wish.paidUSDC, chain: "arc-testnet", chainId: Number(ARC_CHAIN_ID) },
      proof: { contract: WISH_CONTRACT, txHash: wish.txHash, blockNumber: wish.blockNumber },
      storedAt: new Date().toISOString(),
    };
    inflight.set(name, storeJson(name, record).finally(() => inflight.delete(name)));
  }
  const stored = await inflight.get(name);
  return { tokenId: wish.tokenId, network: morse().network, ...stored };
}
