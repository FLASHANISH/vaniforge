# Download and install VaniForge

VaniForge v1.0.0 installers are published on the GitHub Releases page:

**https://github.com/FLASHANISH/vaniforge/releases/latest**

Pick the file for your platform, download it, and install it with the steps
below. Every installer contains the full VaniForge workspace (Speak, Design,
Profiles, Dictate, Dub, Narrate, Sound Lab, Library, Engines, Settings).

## Windows

1. Download `VaniForge-1.0.0-Windows-Setup.exe`.
2. Double-click it. If Windows SmartScreen appears, click **More info** and
   then **Run anyway** (the installer is not code-signed yet).
3. Follow the setup wizard. VaniForge appears in the Start menu.

## macOS

1. Download `VaniForge-1.0.0-macOS.dmg`.
2. Open the DMG and drag **VaniForge** into **Applications**.
3. First launch: right-click the app and choose **Open**, then confirm
   (the build is not notarized yet, so macOS asks once).

## Linux

AppImage (works on most distributions):

1. Download `VaniForge-1.0.0-Linux.AppImage`.
2. Make it executable: `chmod +x VaniForge-1.0.0-Linux.AppImage`
3. Run it: `./VaniForge-1.0.0-Linux.AppImage`

Debian / Ubuntu:

1. Download `VaniForge-1.0.0-Linux.deb`.
2. Install: `sudo apt install ./VaniForge-1.0.0-Linux.deb`

## Android

1. Download `VaniForge-1.0.0-Android.apk` on your phone.
2. Tap the file. If Android asks, allow **Install unknown apps** for your
   browser or file manager, then tap **Install**.
3. Open VaniForge from your app drawer.

This APK is a direct-install build. A Play Store release needs a signed
Android App Bundle with your own keystore - see `docs/PLATFORMS.md`.

## iPhone / iPad

Apple requires a paid Apple Developer account and a signed build for iOS
distribution, so there is no direct IPA download. Two options:

- Open **https://flashanish.github.io/vaniforge/** in Safari and use
  **Share -> Add to Home Screen** to install VaniForge as a PWA. The same
  link works in Android Chrome (**Install app**) and desktop browsers.
- Build from source with Capacitor and Xcode - see `docs/PLATFORMS.md`.

## Web (no install)

Try it instantly in any modern browser - no download needed:

**https://flashanish.github.io/vaniforge/**

Download page with direct installer buttons:
https://flashanish.github.io/vaniforge/download.html

Or run the static app locally:

```sh
git clone https://github.com/FLASHANISH/vaniforge.git
cd vaniforge
python3 -m http.server 8080
```

Open http://localhost:8080 - or deploy the folder to any static host.

## Server (Docker)

```sh
docker compose up -d
```

Then open http://localhost:8000 - the container serves the app and the
optional backend API (MP3 downloads, file transcription) together.

## Optional backend engines

The installers run the full workspace with built-in browser speech. For
downloadable MP3 narration and file transcription, run the optional local
backend - see `backend/README.md`.

## Licence

VaniForge is licensed under the VaniForge Licence - see `LICENSE.md`.
Copyright (c) 2026 Anish Kumar Sah (FLASHANISH).
