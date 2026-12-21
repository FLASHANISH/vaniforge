# VaniForge Deployment

## Static web hosting

The web app is fully static. Upload these files to any static host
(Netlify, Vercel, GitHub Pages, nginx, S3, and similar):

- `index.html`
- `assets/`
- `manifest.webmanifest`
- `sw.js`

Serve over HTTPS so the service worker, microphone recording, and PWA
install prompt work. The backend URL in `assets/js/app.js` points at
`http://127.0.0.1:8000` for local development; when you host the backend
elsewhere, update `BACKEND_BASE` to your backend origin.

## Backend server

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

Environment variables:

- `VANIFORGE_WHISPER_MODEL` - transcription model name, default `small`.

Put the service behind a reverse proxy with HTTPS before exposing it to a
network. Restrict CORS origins in `backend/main.py` to your own domains for
production use.

## Docker

```sh
docker compose up --build
```

The container serves the web app at `/` and the API under `/api` on port
8000. Transcription downloads its model on first use, so give the container
network access and enough disk space for the model cache.

## Desktop and mobile releases

See [PLATFORMS.md](PLATFORMS.md) for Windows, macOS, Linux, Android, and
iOS build commands, signing notes, and store requirements.

## Data and privacy notes

- The web app stores projects, profiles, and settings in browser
  `localStorage`. Nothing is uploaded by the web app itself.
- Dictation uses your browser vendor's speech recognition, which may
  process audio on their servers depending on the browser.
- Translation requests go to a public translation API with the text you
  submit.
- Backend transcription writes uploads to a temporary file and deletes
  them after processing.
