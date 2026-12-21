# VaniForge Backend

Optional companion service for the VaniForge web app. The web app works on
its own with browser speech features; this backend adds downloadable neural
speech (MP3), file transcription, and a translation proxy.

## Requirements

- Python 3.10 or newer
- Internet access for the speech and translation engines

## Setup

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

On Windows, activate the environment with `.venv\Scripts\activate`.

## Run

```sh
uvicorn main:app --host 127.0.0.1 --port 8000
```

Then open the web app. The Engines view checks `http://127.0.0.1:8000/health`
and shows which engines are installed.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Service and engine status |
| GET | `/api/voices` | Neural voice list (needs edge-tts) |
| POST | `/api/tts` | Text to MP3 (needs edge-tts) |
| POST | `/api/transcribe` | Audio file to timed transcript (needs faster-whisper) |
| POST | `/api/translate` | Translation through a public translation API |

When an optional engine is not installed, its endpoint returns HTTP 503 with
the exact install command.

## Configuration

- `VANIFORGE_WHISPER_MODEL` — transcription model name, default `small`.
  Larger models are more accurate and slower.

## Notes

- The service binds to localhost by default. Put a reverse proxy with HTTPS
  in front of it before exposing it to a network.
- No API keys or secrets are stored in this code.
- Uploaded audio for transcription is written to a temporary file and
  deleted after processing.
