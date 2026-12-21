# VaniForge Features

## Speak

- Text-to-speech using browser system voices across about 50 languages.
- Rate, pitch, and volume sliders with live labels.
- Sentence queue: text is split into sentences and spoken in order, with
  `[pause N]` markers (milliseconds) for timed pauses.
- Character and word counts plus an estimated speaking duration.
- Play, pause, resume, and stop controls.
- "Download MP3 (backend)" sends the text to the local backend neural
  speech engine and downloads the returned MP3. A clear message appears
  when the backend is offline.
- Save any script as a library project.

## Design

- Plain-language voice descriptions mapped to pitch, rate, and voice
  selection. Recognised style words: warm, deep, bright, calm, energetic,
  narrator, news, young, mature, soft, bold.
- One-click style chips, instant preview, and named presets saved locally.

## Profiles

- Record a reference with the microphone or upload an audio file.
- Original autocorrelation pitch analysis reports duration, median pitch,
  and a suggested speech pitch.
- A consent confirmation is required before a profile can be saved.
- Profiles apply to Speak with one click. Browser profiles provide
  profile-based voice matching; neural cloning engines connect through the
  backend.

## Dictate

- Live dictation through browser speech recognition where supported, with a
  clear unsupported-browser message otherwise.
- Final results become timed segments automatically.
- Export TXT, SRT, or VTT. Upload audio files to the backend for timed
  transcription when the transcription engine is installed.

## Dub

- Load a video file and scrub it while building timed segments.
- Translate source lines with a public translation API, or type dub lines
  manually.
- Timing fit scores (characters per second) label each line loose, good,
  tight, or over, so lines can be shortened before recording.
- Preview any dub line with speech, seek the video to a segment, and export
  SRT, VTT, or JSON.

## Narrate

- Long scripts split into a queue by chapter headings (lines starting with
  `#`) and sentences.
- Sequential playback with per-item status and an overall progress bar.
- Export the project as JSON or save it to the library.

## Sound Lab

- Calm drone (layered sine tones), filtered-noise rain, and a metronome
  with adjustable BPM.
- Live preview plus offline WAV rendering with an original WAV encoder.

## Library

- Create, open, export, and delete projects by type (Speak, Dub, Narrate,
  Dictate, General).
- Export and import the whole library (projects, profiles, presets) as
  JSON for backup or moving between devices.

## Engines

- Cards for Browser Native speech, backend neural speech, backend file
  transcription, and an offline voice slot for operator-run engines.
- Live health check against the local backend.

## Settings

- Owner branding, default language, and accent colour, persisted locally.
- One-click reset of all local VaniForge data.
