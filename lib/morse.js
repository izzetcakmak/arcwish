// Morse (Walrus storage kit) wiring shared by the API routes and scripts.
// The server holds one dedicated Sui testnet key that pays WAL + gas, so
// people making a wish only ever touch Arc and their own EVM wallet.
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import {
  KeypairAdapter,
  morseConfig,
  RpcPublicationReader,
  DefaultWalrusWriteAdapter,
  HttpAggregatorReadAdapter,
  addEntryFromBytes,
  toPublicationId,
  toPublisherCapId,
} from "@arcadiasystems/morse-sdk";

export const COLLECTION = "wishes";
const NETWORK = process.env.MORSE_NETWORK || "testnet";
const RELAYS = {
  testnet: "https://upload-relay.testnet.walrus.space",
  mainnet: "https://upload-relay.mainnet.walrus.space",
};

let ctx;
export function morse() {
  if (ctx) return ctx;
  const key = process.env.MORSE_PRIVATE_KEY;
  if (!key) throw new Error("MORSE_PRIVATE_KEY is not set");
  const config = morseConfig({ network: NETWORK });
  const client = new SuiGrpcClient({ network: NETWORK, baseUrl: config.rpcUrl });
  const keypair = Ed25519Keypair.fromSecretKey(key);
  const adapter = new KeypairAdapter(keypair, client);
  const reader = RpcPublicationReader.fromMorseConfig(config, client);
  const aggregator = HttpAggregatorReadAdapter.fromMorseConfig(config, client);
  // Serverless functions cannot reliably fan out to ~100 storage nodes, so
  // writes go through the Walrus upload relay (small SUI tip per upload).
  const useRelay = process.env.WALRUS_UPLOAD_RELAY !== "0";
  const walrus = DefaultWalrusWriteAdapter.fromConfig(
    {
      network: NETWORK,
      suiClient: client,
      ...(useRelay && { uploadRelay: { host: RELAYS[NETWORK], sendTip: { max: 10_000_000 } } }),
    },
    keypair,
  );
  ctx = { config, client, keypair, adapter, reader, aggregator, walrus, network: NETWORK };
  return ctx;
}

export function publication() {
  const pub = process.env.MORSE_PUBLICATION_ID;
  const cap = process.env.MORSE_PUBLISHER_CAP_ID;
  if (!pub || !cap) throw new Error("MORSE_PUBLICATION_ID / MORSE_PUBLISHER_CAP_ID not set (run scripts/setup-morse.mjs)");
  return { publicationId: toPublicationId(pub), publisherCapId: toPublisherCapId(cap) };
}

export const entryName = (tokenId) => `wish-${tokenId}`;

// Map of entry name -> { entryId, blobObjectId } for every stored wish.
export async function storedIndex() {
  const { reader } = morse();
  const { publicationId } = publication();
  const out = {};
  for await (const e of reader.scanEntries(publicationId, COLLECTION, { pageSize: 50 })) {
    const head = e.revisions[e.publicHead ?? e.revisions.length - 1];
    out[e.name] = {
      entryId: e.id,
      blobObjectId: head?.blobRef.kind === "blob" ? head.blobRef.blobObjectId : null,
    };
  }
  return out;
}

export const docName = (tokenId, part = 0) => `doc-${tokenId}-${part}`;

export async function storeBytes(name, bytes, contentType, epochs = 50) {
  const { adapter, config, walrus } = morse();
  const res = await addEntryFromBytes(adapter, config, {
    walrus,
    ...publication(),
    collectionName: COLLECTION,
    name,
    bytes,
    contentType,
    // Morse rejects non-deletable blobs by platform policy (entry::EBlobNotDeletable).
    upload: { epochs, deletable: true },
  });
  return { entryId: res.entryId, blobObjectId: res.blobObjectId, blobId: res.blobId, suiDigest: res.digest };
}

export const storeJson = (name, obj, epochs) =>
  storeBytes(name, new TextEncoder().encode(JSON.stringify(obj, null, 2)), "application/json", epochs);

export async function readEntry(entryId) {
  const { reader, aggregator } = morse();
  const { publicationId } = publication();
  const entry = await reader.getEntry(publicationId, COLLECTION, entryId);
  const revision = entry.revisions[entry.publicHead ?? entry.revisions.length - 1];
  const bytes = await aggregator.readBlobRef(revision.blobRef);
  return { entry, revision, bytes };
}

export async function readJson(entryId) {
  const { entry, revision, bytes } = await readEntry(entryId);
  return { entry, revision, data: JSON.parse(new TextDecoder().decode(bytes)) };
}

export const aggregatorUrl = (blobId) => `${morse().config.walrusEndpoints.aggregator}/v1/blobs/${blobId}`;
