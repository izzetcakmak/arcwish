// Store a tiny test entry and print the full error chain on failure.
import { storeJson } from "../lib/morse.js";
try {
  console.log(await storeJson(`debug-${Date.now()}`, { hello: "walrus", at: new Date().toISOString() }, 5));
} catch (e) {
  let c = e, d = 0;
  while (c && d < 6) {
    console.log(`--- [${d}] ${c.name}: ${c.message}`);
    for (const k of Object.keys(c)) if (!["message", "stack", "cause"].includes(k)) console.log("   ", k, "=", String(c[k]).slice(0, 400));
    c = c.cause; d++;
  }
}
