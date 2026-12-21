// VaniForge - patch the generated Android project after `cap add android`.
// Adds the microphone permissions the voice-profile recorder needs inside the
// Android WebView. Capacitor's default template does not declare them, and
// without RECORD_AUDIO the in-app recording silently fails on Android.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(root, "android", "app", "src", "main", "AndroidManifest.xml");

if (!existsSync(manifestPath)) {
  console.error(`AndroidManifest.xml not found at ${manifestPath} - run "npx cap add android" first.`);
  process.exit(1);
}

const PERMISSIONS = [
  "android.permission.RECORD_AUDIO",
  "android.permission.MODIFY_AUDIO_SETTINGS",
];

let xml = readFileSync(manifestPath, "utf8");
let changed = false;

for (const permission of PERMISSIONS) {
  if (xml.includes(permission)) {
    console.log(`already declared: ${permission}`);
    continue;
  }
  const line = `    <uses-permission android:name="${permission}" />\n`;
  if (xml.includes("<uses-permission")) {
    // Insert before the first existing permission entry.
    xml = xml.replace(/(\s*<uses-permission)/, `\n${line}$1`);
  } else if (xml.includes("<application")) {
    xml = xml.replace(/(\s*<application)/, `\n${line}$1`);
  } else {
    console.error("Could not find a place to insert permissions in AndroidManifest.xml.");
    process.exit(1);
  }
  changed = true;
  console.log(`added: ${permission}`);
}

if (changed) {
  writeFileSync(manifestPath, xml);
  console.log("AndroidManifest.xml patched");
} else {
  console.log("AndroidManifest.xml already has all VaniForge permissions");
}
