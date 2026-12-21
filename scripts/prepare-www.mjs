// VaniForge - assemble the web bundle used by Capacitor (Android/iOS).
// Copies the static app into www/ so native projects ship only the app shell.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "www");

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const entries = [
  "index.html",
  "download.html",
  "manifest.webmanifest",
  "sw.js",
  "assets",
];

for (const entry of entries) {
  const src = join(root, entry);
  if (!existsSync(src)) {
    console.warn(`skip missing: ${entry}`);
    continue;
  }
  cpSync(src, join(out, entry), { recursive: true });
  console.log(`copied ${entry}`);
}

console.log("www bundle ready");
