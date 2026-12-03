// Arc testnet side: the existing "Arc Dilek Agaci" wish contract. Every wish
// pays WISH_FEE (0.01 USDC, Arc's native gas token) and mints an ERC-721.
import { ethers } from "ethers";

export const ARC_CHAIN_ID = 5042002n;
export const WISH_CONTRACT = "0x7C51Acfdcff284c7cEc7b907ADc81948B632593a";
export const ARC_EXPLORER = "https://explorer.testnet.arc.io";
const RPCS = (process.env.ARC_RPC || "https://arc-testnet.drpc.org,https://rpc.testnet.arc.network")
  .split(",").map((s) => s.trim()).filter(Boolean);

export const ABI = [
  "function makeAWish(string _message) payable",
  "function WISH_FEE() view returns (uint256)",
  "function getAllWishes() view returns ((address sender, string message, uint256 nftId, uint256 timestamp)[])",
  "function allWishes(uint256) view returns (address sender, string message, uint256 nftId, uint256 timestamp)",
  "function nextNFTId() view returns (uint256)",
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)",
];
const iface = new ethers.Interface(ABI);

let provider;
export function arc() {
  if (!provider) {
    const net = ethers.Network.from(Number(ARC_CHAIN_ID));
    const ps = RPCS.map((u, i) => ({
      provider: new ethers.JsonRpcProvider(u, net, { staticNetwork: net }),
      priority: i + 1, weight: 1, stallTimeout: 4000,
    }));
    provider = ps.length === 1 ? ps[0].provider : new ethers.FallbackProvider(ps, net, { quorum: 1 });
  }
  return provider;
}

export const wishContract = () => new ethers.Contract(WISH_CONTRACT, ABI, arc());

export async function allWishes() {
  const ws = await wishContract().getAllWishes();
  return ws.map((w) => ({
    tokenId: Number(w.nftId),
    sender: w.sender,
    message: w.message,
    timestamp: Number(w.timestamp),
  }));
}

// Proves a tx is a successful, paid makeAWish call and returns the wish it minted.
export async function verifyWishTx(txHash) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash || "")) throw httpError(400, "bad txHash");
  const p = arc();
  const [tx, receipt] = await Promise.all([p.getTransaction(txHash), p.getTransactionReceipt(txHash)]);
  if (!tx || !receipt) throw httpError(404, "tx not found yet");
  if (receipt.status !== 1) throw httpError(400, "tx reverted");
  if ((tx.to || "").toLowerCase() !== WISH_CONTRACT.toLowerCase()) throw httpError(400, "not a wish tx");
  const call = iface.parseTransaction({ data: tx.data, value: tx.value });
  if (call?.name !== "makeAWish") throw httpError(400, "not a makeAWish call");
  const mint = receipt.logs
    .filter((l) => l.address.toLowerCase() === WISH_CONTRACT.toLowerCase())
    .map((l) => { try { return iface.parseLog(l); } catch { return null; } })
    .find((l) => l?.name === "Transfer" && l.args.from === ethers.ZeroAddress);
  if (!mint) throw httpError(400, "no NFT minted in tx");
  const block = await p.getBlock(receipt.blockNumber);
  return {
    tokenId: Number(mint.args.tokenId),
    sender: tx.from,
    message: call.args._message,
    paidUSDC: ethers.formatEther(tx.value),
    txHash,
    blockNumber: receipt.blockNumber,
    timestamp: block?.timestamp ?? null,
  };
}

// Finds the tx that minted tokenId via the Arc explorer (Blockscout) API;
// public RPCs cap eth_getLogs at ~100 blocks, too small to scan history.
export async function findMintTx(tokenId) {
  const url = `${ARC_EXPLORER}/api/v2/tokens/${WISH_CONTRACT}/instances/${tokenId}/transfers`;
  const r = await fetch(url, { headers: { accept: "application/json" } });
  if (!r.ok) throw new Error(`explorer ${r.status} for token ${tokenId}`);
  const { items = [] } = await r.json();
  const mint = items.find((i) => i.from?.hash === ethers.ZeroAddress);
  return mint?.transaction_hash ?? null;
}

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}
