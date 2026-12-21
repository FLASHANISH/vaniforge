# Changelog

## 1.0.0 - 2026-12-21

First release of VaniForge by Anish Kumar Sah.

- Speak: text-to-speech with system voice picker, about 50 languages,
  rate/pitch/volume controls, sentence queue with `[pause N]` markers, and
  neural MP3 download through the optional backend.
- Design: plain-language voice descriptions mapped to pitch, rate, and voice,
  with saved presets.
- Profiles: reference recording and upload, original autocorrelation pitch
  analysis, consent-gated profile saving, and profile-based voice matching.
- Dictate: live browser dictation, timed segments, TXT/SRT/VTT export, and
  backend file transcription.
- Dub: video preview, timed segment editing, translation, timing fit scores,
  per-segment previews, and SRT/VTT/JSON export.
- Narrate: chapter-aware script splitting, batch playback queue with
  progress, and project export.
- Sound Lab: calm drone, filtered-noise rain, and metronome generators with
  WAV download.
- Library: local project management with JSON export and import.
- Engines: live backend health and engine status.
- Platforms: Web and installable PWA, Electron desktop builds for Windows,
  macOS, and Linux, Capacitor wrappers for Android and iOS, and a Docker
  server image that serves the app and API together.
- Backend: FastAPI service with health, voices, speech, transcription, and
  translation endpoints, plus a command line tool and unit tests.
