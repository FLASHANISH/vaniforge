# VaniForge Platforms and Build Guide

One codebase, every platform. The web app in `index.html` and `assets/` is
the core; each platform below wraps or serves those same files.

## Web and PWA

Run locally:

```sh
python3 -m http.server 8080
# or: npm run dev:web
# or: ./start-web.sh   (start-web.bat on Windows)
```

Open `http://127.0.0.1:8080`. For production, deploy the static files to
any HTTPS host (see DEPLOYMENT.md). On Chrome and Edge, the install icon
in the address bar installs VaniForge as an app; the service worker keeps
the app shell available offline.

## Windows (Electron)

```sh
npm install
npm start            # run the desktop app in development
npm run dist:win     # build the NSIS installer into dist/
```

The installer is unsigned by default. Windows SmartScreen will warn users
until the installer is code-signed with a paid code-signing certificate.

## macOS (Electron)

```sh
npm install
npm start
npm run dist:mac     # build the DMG into dist/
```

Distributing outside your own Mac requires an Apple Developer account
(99 USD per year) for code signing and notarization. Without it, users
must right-click and choose Open to bypass Gatekeeper.

## Linux (Electron)

```sh
npm install
npm start
npm run dist:linux   # build AppImage and deb into dist/
```

AppImage runs on most distributions without installation. The deb package
targets Debian and Ubuntu family systems.

## Android (Capacitor or PWA)

Fastest path: open the hosted web app in Chrome on Android and choose
"Install app" - the PWA installs with the VaniForge icon and works
offline for the app shell.

Native build path:

```sh
npm install
npx cap add android
npx cap sync
npx cap open android
```

Then build and run from Android Studio. Publishing to Google Play needs a
Google Play developer account (25 USD one-time) and a signed release
bundle (AAB) built in Android Studio.

## iOS (Capacitor or PWA)

Fastest path: open the hosted web app in Safari and choose "Add to Home
Screen" for an installable web app.

Native build path (requires a Mac with Xcode):

```sh
npm install
npx cap add ios
npx cap sync
npx cap open ios
```

Then build and run from Xcode. App Store distribution needs an Apple
Developer account (99 USD per year). Note that iOS web views have limited
speech recognition support; dictation works best in the web build on
Chrome or Edge.

## Server (Docker)

```sh
docker compose up --build
```

One container serves the web app and the backend API on port 8000. This is
the recommended way to share VaniForge with a team on a small server or
VPS. Put HTTPS in front of it for production use.

## Build matrix

| Platform | Command | Output | Paid account needed |
| --- | --- | --- | --- |
| Web | `python3 -m http.server 8080` | Browser app | No |
| Windows | `npm run dist:win` | NSIS installer | Optional (code signing) |
| macOS | `npm run dist:mac` | DMG | Yes for notarized distribution |
| Linux | `npm run dist:linux` | AppImage, deb | No |
| Android | `npx cap add android` + Android Studio | APK/AAB | Yes for Play Store |
| iOS | `npx cap add ios` + Xcode | IPA | Yes for App Store |
| Server | `docker compose up` | Container on port 8000 | No |

## Backend on desktop and mobile

Desktop and mobile builds run the web app locally. Neural MP3 downloads
and file transcription call the backend at `127.0.0.1:8000` by default;
run the backend on the same machine, or point `BACKEND_BASE` in
`assets/js/app.js` at your server before building.
