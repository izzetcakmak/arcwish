# Arcwish

**Make a wish. Publish an essay. Preserve your thesis and photos. Forever.**

Arcwish turns a 0.01 USDC payment on Arc into a certificate of authorship. Arc proves who wrote something and exactly when. Walrus, through Morse, keeps what was written: the text, the photos and the documents themselves. A sha256 fingerprint written into the Arc transaction ties the two together, so anyone can check that the bytes on Walrus are exactly what the author paid for.

Live app: https://arcwish.xyz (also https://arcwish-two.vercel.app)
Docs: https://arcwish.xyz/docs

## How it works

1. **Write and attach.** A wish (up to 280 characters), an essay (title and Markdown body) or a thesis (title and a PDF). Up to five photos or documents can be attached to any entry. Large photos are resized in the browser.
2. **Fingerprint in the browser.** Every part is hashed with sha256 and the hashes are combined into one fingerprint. Nothing leaves the device yet.
3. **Pay 0.01 USDC on Arc.** The wallet calls `makeAWish` on the Arcwish contract with the text or title plus the fingerprint. The contract mints an NFT certificate to the author.
4. **Seal on Walrus.** The server reads the transaction from Arc, checks that it is a paid `makeAWish` call, recomputes the fingerprint from the uploaded parts and refuses anything that does not match. Only then does it write each part and a JSON record to a Morse publication on Walrus.
5. **Verify any time.** The proof dialog downloads every part back from Walrus, recomputes the fingerprint in the browser and compares it with the Arc transaction.

## Fingerprint rule

```
h_i         = hex(sha256(part_i))
fingerprint = hex(sha256(h_1 + "\n" + h_2 + "\n" + ... + h_n))
```

The onchain message is either a plain wish, or `[wish|essay|thesis] <text or title> · sha256:<fingerprint>`.

## What lives where

| Layer | What it holds |
| --- | --- |
| Arc Testnet | The USDC payment, author address, block timestamp, onchain message with the fingerprint, NFT certificate |
| Walrus Testnet via Morse | `wish-<tokenId>`: JSON record with the proof. `doc-<tokenId>-<part>`: raw bytes of every attached part |
| Sui Testnet | The Morse publication object, owned by the project owner's wallet through its OwnerCap |

All 193 wishes made since the original Arcwish launch are stored on Walrus as well, so the full history of the wall can be read straight from Walrus.

## Addresses

| Item | Value |
| --- | --- |
| Arcwish contract (Arc Testnet, chain id 5042002) | `0x7C51Acfdcff284c7cEc7b907ADc81948B632593a` |
| Entry fee | 0.01 USDC (`WISH_FEE()`) |
| Morse publication (Sui Testnet) | `0x1b864bd77bd4ab53274d0f5f2c821cfdb4f89dd05a9c7cc32aa814c1f1df50db` |
| Walrus aggregator | `https://aggregator.walrus-testnet.walrus.space` |

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/wishes` | Every entry, newest first, with its kind, fingerprint and Walrus status |
| GET | `/api/wish?id=<tokenId>` | The full Walrus record and its Morse ids |
| GET | `/api/doc?id=<tokenId>&part=<n>` | The raw bytes of one part, served from Walrus in a sandbox |
| POST | `/api/seal` | Stores the parts of a paid entry after verifying the Arc transaction and fingerprint |

## Project layout

```
api/        Vercel functions: seal, wishes, wish, doc
lib/arc.js  Arc RPC, contract reads, payment verification
lib/morse.js Morse SDK wiring: publication, Walrus writes and reads
lib/seal.js Fingerprint rule, validation, the seal flow
public/     The app (index.html) and the docs (docs.html)
scripts/    Setup, balance, WAL exchange, backfill, local dev server, self tests
```

## Run locally

Requires Node 20 or later.

```
npm install
node scripts/new-key.mjs              # creates the Morse writer key in .env
node --env-file=.env scripts/setup-morse.mjs   # creates the publication and collection
node --env-file=.env scripts/dev.mjs  # http://localhost:3000
```

Environment variables: `MORSE_NETWORK`, `MORSE_PRIVATE_KEY`, `MORSE_PUBLICATION_ID`, `MORSE_PUBLISHER_CAP_ID`, and optionally `ARC_RPC` (a comma separated list, defaults to `https://arc-testnet.drpc.org`). The writer wallet needs testnet SUI for gas and WAL for storage; `scripts/get-wal.mjs` exchanges SUI for WAL.

## Honest notes

* The Arc proof is permanent. Walrus storage is bought in epochs (50 per blob) and can be renewed at any time.
* Morse requires deletable blobs, so the publication owner could delete a blob. The Arc fingerprint would remain, so content can never be silently replaced.
* Everything stored is public. Arcwish runs on Arc Testnet and Walrus Testnet.

Built by İzzet Çakmak for the Arc + Walrus Challenge.
