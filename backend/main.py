"""VaniForge backend service.

Optional companion service for the VaniForge web app. It provides neural
text-to-speech downloads, file transcription, and translation through
third-party libraries that the operator installs. Every engine is optional:
when a library is missing, the endpoint returns HTTP 503 with a setup hint
instead of failing silently.

Run from this folder:
    uvicorn main:app --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

import io
import os
import tempfile

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

try:  # Support both "uvicorn main:app" and package-style imports.
    from utils import chunk_text
except ImportError:  # pragma: no cover
    from backend.utils import chunk_text  # type: ignore

APP_NAME = "VaniForge"
APP_VERSION = "1.0.0"

app = FastAPI(title="VaniForge Backend", version=APP_VERSION)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:8080",
        "http://localhost:8080",
        "http://127.0.0.1:8000",
        "http://localhost:8000",
        "null",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class TtsRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=8000)
    voice: str = "en-US-AriaNeural"
    rate: str = "+0%"
    pitch: str = "+0Hz"


class TranslateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=2000)
    source: str = "en"
    target: str = "hi"


def _engine_status() -> dict:
    status = {"edge_tts": False, "faster_whisper": False}
    try:
        import edge_tts  # noqa: F401

        status["edge_tts"] = True
    except Exception:
        pass
    try:
        import faster_whisper  # noqa: F401

        status["faster_whisper"] = True
    except Exception:
        pass
    return status


@app.get("/health")
def health() -> dict:
    return {
        "app": APP_NAME,
        "version": APP_VERSION,
        "status": "ok",
        "engines": _engine_status(),
    }


@app.get("/api/voices")
async def voices() -> dict:
    try:
        import edge_tts
    except Exception:
        return {
            "voices": [],
            "note": "edge-tts is not installed. Run: pip install edge-tts",
        }
    try:
        raw = await edge_tts.list_voices()
    except Exception as exc:  # Network or upstream failure.
        raise HTTPException(status_code=502, detail=f"Voice list failed: {exc}") from exc
    cleaned = [
        {
            "name": v.get("ShortName", ""),
            "locale": v.get("Locale", ""),
            "gender": v.get("Gender", ""),
            "friendly_name": v.get("FriendlyName", ""),
        }
        for v in raw
        if v.get("ShortName")
    ]
    return {"voices": cleaned, "note": "Voices provided by the edge-tts engine."}


@app.post("/api/tts")
async def tts(payload: TtsRequest) -> Response:
    try:
        import edge_tts
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Text-to-speech engine missing. Run: pip install edge-tts",
        )
    audio = io.BytesIO()
    try:
        for chunk in chunk_text(payload.text, max_chars=600):
            communicate = edge_tts.Communicate(
                chunk, payload.voice, rate=payload.rate, pitch=payload.pitch
            )
            async for part in communicate.stream():
                if part.get("type") == "audio" and part.get("data"):
                    audio.write(part["data"])
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Speech synthesis failed: {exc}") from exc
    data = audio.getvalue()
    if not data:
        raise HTTPException(status_code=502, detail="Speech synthesis returned no audio.")
    return Response(
        content=data,
        media_type="audio/mpeg",
        headers={"Content-Disposition": 'attachment; filename="vaniforge-speech.mp3"'},
    )


@app.post("/api/transcribe")
async def transcribe(file: UploadFile = File(...), language: str = "auto") -> dict:
    try:
        from faster_whisper import WhisperModel
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Transcription engine missing. Run: pip install faster-whisper",
        )
    suffix = os.path.splitext(file.filename or "audio")[1] or ".bin"
    tmp_path = ""
    try:
        raw = await file.read()
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(raw)
            tmp_path = tmp.name
        model_name = os.environ.get("VANIFORGE_WHISPER_MODEL", "small")
        model = WhisperModel(model_name, device="cpu", compute_type="int8")
        lang = None if language in ("", "auto") else language
        segments_iter, info = model.transcribe(tmp_path, language=lang, vad_filter=True)
        segments = [
            {
                "start": round(float(seg.start), 3),
                "end": round(float(seg.end), 3),
                "text": seg.text.strip(),
            }
            for seg in segments_iter
        ]
        return {
            "language": getattr(info, "language", language),
            "segments": segments,
            "text": " ".join(seg["text"] for seg in segments).strip(),
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Transcription failed: {exc}") from exc
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)


@app.post("/api/translate")
async def translate(payload: TranslateRequest) -> dict:
    try:
        import httpx
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="HTTP client missing. Run: pip install httpx",
        )
    langpair = f"{payload.source}|{payload.target}"
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.get(
                "https://api.mymemory.translated.net/get",
                params={"q": payload.text, "langpair": langpair},
            )
            response.raise_for_status()
            data = response.json()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Translation failed: {exc}") from exc
    translated = (
        data.get("responseData", {}).get("translatedText", "")
        if isinstance(data, dict)
        else ""
    )
    if not translated:
        raise HTTPException(status_code=502, detail="Translation service returned no text.")
    return {"translated_text": translated, "source": payload.source, "target": payload.target}


# Serve the static web app from the same process when the files are present.
# This lets a single container or a single uvicorn command host everything.
_STATIC_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if os.path.isdir(os.path.join(_STATIC_ROOT, "assets")) and os.path.isfile(
    os.path.join(_STATIC_ROOT, "index.html")
):
    from fastapi.staticfiles import StaticFiles

    app.mount("/", StaticFiles(directory=_STATIC_ROOT, html=True), name="static")
