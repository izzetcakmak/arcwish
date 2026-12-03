// Generates a fresh Sui testnet keypair for the Arcwish Walrus writer and
// stores it in .env. Refuses to overwrite an existing key.
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import { existsSync, readFileSync, appendFileSync } from "node:fs";

const env = existsSync(".env") ? readFileSync(".env", "utf8") : "";
if (/^MORSE_PRIVATE_KEY=/m.test(env)) {
  console.log("MORSE_PRIVATE_KEY already set in .env, not touching it.");
  process.exit(0);
}
const kp = new Ed25519Keypair();
appendFileSync(".env", `MORSE_NETWORK=testnet\nMORSE_PRIVATE_KEY=${kp.getSecretKey()}\n`);
console.log("Sui writer address:", kp.getPublicKey().toSuiAddress());
