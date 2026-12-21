# VaniForge

A local-first AI voice workspace by **Anish Kumar Sah**.

Speak text, design voices from plain-language descriptions, build
consent-based voice profiles, dictate and transcribe, dub videos with
timing-checked translations, narrate long scripts as a batch queue, and
generate original sound beds - from one workspace that runs on your own
device, with an optional local backend for neural speech downloads and file
transcription.

## Download

Ready-to-install builds for every platform are on the Releases page:

**[Download VaniForge](https://github.com/FLASHANISH/vaniforge/releases/latest)**

| Platform | File |
| --- | --- |
| Windows 10/11 | `VaniForge-1.0.0-Windows-Setup.exe` |
| Android | `VaniForge-1.0.0-Android.apk` |
| macOS | `VaniForge-1.0.0-macOS.dmg` |
| Linux | `VaniForge-1.0.0-Linux.AppImage` / `VaniForge-1.0.0-Linux.deb` |
| iPhone / iPad | Install the web version as a PWA (Add to Home Screen) |
| Web / Server | Run from source below, or `docker compose up -d` |

Step-by-step install instructions: [docs/DOWNLOAD.md](docs/DOWNLOAD.md).
A simple download page is included as `download.html`.

Try it in the browser without installing anything:
**https://flashanish.github.io/vaniforge/** (download page:
https://flashanish.github.io/vaniforge/download.html)

## Features

- **Speak** - Text-to-speech with a system voice picker, about 50 languages,
  rate/pitch/volume controls, a sentence queue with `[pause 500]` markers,
  and MP3 download through the optional backend.
- **Design** - Describe a voice ("warm, calm narrator") and VaniForge maps
  the words to pitch, rate, and a matching voice. Save reusable presets.
- **Profiles** - Record or upload a reference, analyse its pitch with an
  original autocorrelation estimator, and save a consent-gated profile for
  profile-based voice matching.
- **Dictate** - Live browser dictation with timed segments, TXT/SRT/VTT
  export, and backend transcription for audio files.
- **Dub** - Video preview, timed segment editing, one-click translation,
  characters-per-second timing fit scores, per-segment speech previews, and
  SRT/VTT/JSON export.
- **Narrate** - Chapter-aware script splitting, a batch playback queue with
  progress tracking, and project JSON export.
- **Sound Lab** - Calm drone, filtered-noise rain, and metronome generators
  rendered in the browser and downloadable as WAV files.
- **Library** - Projects, profiles, and presets stored locally, with JSON
  export and import.
- **Engines** - Live backend health checks showing which speech engines are
  installed.

## Quick start (Web)

No build step and no dependencies for the web app:

```sh
python3 -m http.server 8080
```

Open `http://127.0.0.1:8080` in your browser. On Windows you can run
`start-web.bat`; on macOS and Linux run `./start-web.sh`.

Browser speech works immediately. For neural MP3 downloads and file
transcription, start the optional backend:

```sh
cd backend
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000
```

## Platforms

VaniForge ships for every major platform from the same codebase. Full build
instructions are in [docs/PLATFORMS.md](docs/PLATFORMS.md).

| Platform | How |
| --- | --- |
| Web / PWA | `python3 -m http.server 8080`, or any static host; installable from the browser |
| Windows | `npm run dist:win` - NSIS installer |
| macOS | `npm run dist:mac` - DMG |
| Linux | `npm run dist:linux` - AppImage and deb |
| Android | Capacitor build, or install the PWA from Chrome |
| iOS | Capacitor build with Xcode on macOS |
| Server | `docker compose up` - app and API on port 8000 |

## Architecture

- `index.html`, `assets/css/app.css`, `assets/js/app.js` - the web app,
  written in original vanilla JavaScript with no runtime dependencies.
  Projects, profiles, presets, and settings live in `localStorage`.
- `backend/` - optional FastAPI service: `/health`, `/api/voices`,
  `/api/tts` (neural MP3), `/api/transcribe` (timed transcripts),
  `/api/translate`. Missing optional engines return HTTP 503 with setup
  instructions. The backend also serves the static app when present.
- `cli/vaniforge.py` - command line tool for speech, transcription,
  translation, and subtitle building.
- `electron/` - desktop shell for Windows, macOS, and Linux.
- `capacitor.config.json`, `manifest.webmanifest`, `sw.js` - Android/iOS
  wrappers and the installable, offline-capable web app.
- `tests/` - unit tests for the shared text and timing helpers.

## Honest capability notes

- Browser text-to-speech and dictation are built in and need no install.
  Dictation support depends on your browser (Chrome and Edge work best).
- Neural MP3 speech and file transcription run through the optional local
  backend engines, which you install yourself.
- Browser voice profiles use profile-based voice matching (pitch and voice
  selection derived from your reference). True neural voice cloning requires
  a neural engine connected through the backend.
- Only create profiles for your own voice or a voice you have clear consent
  to use, and disclose AI-generated speech where it matters. See
  [docs/VOICE-CONSENT.md](docs/VOICE-CONSENT.md).

## Tests

```sh
python3 -m unittest discover -s tests -v
```

## Owner and licence

Created by Anish Kumar Sah (GitHub: FLASHANISH).

VaniForge is proprietary software under the VaniForge Licence: one purchase
grants one licence for one end product, with no redistribution or resale of
the source. Third-party dependencies keep their own licences. See
[LICENSE.md](LICENSE.md) for the full terms.
