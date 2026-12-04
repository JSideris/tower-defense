import { readFile } from "node:fs/promises";
import { init } from "../src/game.ts";
// Emscripten's browser-only loader fetches its sibling wasm URL even in Node.
const original = globalThis.fetch;
globalThis.fetch = async (input) =>
  new Response(await readFile(new URL(String(input))), {
    headers: { "Content-Type": "application/wasm" },
  });
try {
  await init();
} finally {
  globalThis.fetch = original;
}
