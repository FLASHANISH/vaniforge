"""VaniForge command line tool.

Examples:
    python3 cli/vaniforge.py tts --text "Hello world" --out hello.mp3
    python3 cli/vaniforge.py transcribe --file interview.wav --out transcript.json
    python3 cli/vaniforge.py translate --text "Hello" --source en --target hi
    python3 cli/vaniforge.py srt --segments segments.json --out subtitles.srt
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys

sys.path.insert(
    0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend")
)

from utils import build_srt, build_vtt, chunk_text  # noqa: E402


def _fail(message: str) -> int:
    print(f"Error: {message}", file=sys.stderr)
    return 1


async def _synthesize(text: str, voice: str, out_path: str) -> None:
    import edge_tts

    with open(out_path, "wb") as handle:
        for chunk in chunk_text(text, max_chars=600):
            communicate = edge_tts.Communicate(chunk, voice)
            async for part in communicate.stream():
                if part.get("type") == "audio" and part.get("data"):
                    handle.write(part["data"])


def cmd_tts(args: argparse.Namespace) -> int:
    try:
        import edge_tts  # noqa: F401
    except Exception:
        return _fail("edge-tts is not installed. Run: pip install edge-tts")
    text = args.text
    if args.file:
        with open(args.file, "r", encoding="utf-8") as handle:
            text = handle.read()
    if not text or not text.strip():
        return _fail("No text provided. Use --text or --file.")
    asyncio.run(_synthesize(text, args.voice, args.out))
    print(f"Wrote {args.out}")
    return 0


def cmd_transcribe(args: argparse.Namespace) -> int:
    try:
        from faster_whisper import WhisperModel
    except Exception:
        return _fail("faster-whisper is not installed. Run: pip install faster-whisper")
    if not os.path.isfile(args.file):
        return _fail(f"File not found: {args.file}")
    model = WhisperModel(args.model, device="cpu", compute_type="int8")
    language = None if args.language == "auto" else args.language
    segments_iter, info = model.transcribe(args.file, language=language, vad_filter=True)
    segments = [
        {"start": round(float(s.start), 3), "end": round(float(s.end), 3), "text": s.text.strip()}
        for s in segments_iter
    ]
    payload = {
        "language": getattr(info, "language", args.language),
        "segments": segments,
        "text": " ".join(s["text"] for s in segments).strip(),
    }
    with open(args.out, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)
    print(f"Wrote {args.out} ({len(segments)} segments)")
    return 0


def cmd_translate(args: argparse.Namespace) -> int:
    try:
        import httpx
    except Exception:
        return _fail("httpx is not installed. Run: pip install httpx")
    try:
        response = httpx.get(
            "https://api.mymemory.translated.net/get",
            params={"q": args.text, "langpair": f"{args.source}|{args.target}"},
            timeout=20.0,
        )
        response.raise_for_status()
        translated = response.json().get("responseData", {}).get("translatedText", "")
    except Exception as exc:
        return _fail(f"Translation failed: {exc}")
    if not translated:
        return _fail("Translation service returned no text.")
    print(translated)
    return 0


def cmd_srt(args: argparse.Namespace) -> int:
    if not os.path.isfile(args.segments):
        return _fail(f"File not found: {args.segments}")
    with open(args.segments, "r", encoding="utf-8") as handle:
        data = json.load(handle)
    segments = data.get("segments", data) if isinstance(data, dict) else data
    content = build_vtt(segments) if args.format == "vtt" else build_srt(segments)
    with open(args.out, "w", encoding="utf-8") as handle:
        handle.write(content)
    print(f"Wrote {args.out}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="vaniforge", description="VaniForge command line tool")
    sub = parser.add_subparsers(dest="command", required=True)

    p_tts = sub.add_parser("tts", help="Convert text to an MP3 file")
    p_tts.add_argument("--text", default="", help="Text to speak")
    p_tts.add_argument("--file", default="", help="UTF-8 text file to speak")
    p_tts.add_argument("--voice", default="en-US-AriaNeural", help="Engine voice name")
    p_tts.add_argument("--out", default="vaniforge-speech.mp3", help="Output MP3 path")
    p_tts.set_defaults(func=cmd_tts)

    p_tr = sub.add_parser("transcribe", help="Transcribe an audio file to JSON")
    p_tr.add_argument("--file", required=True, help="Audio file path")
    p_tr.add_argument("--language", default="auto", help="Language code or auto")
    p_tr.add_argument("--model", default="small", help="Transcription model name")
    p_tr.add_argument("--out", default="transcript.json", help="Output JSON path")
    p_tr.set_defaults(func=cmd_transcribe)

    p_tl = sub.add_parser("translate", help="Translate a short text")
    p_tl.add_argument("--text", required=True, help="Text to translate")
    p_tl.add_argument("--source", default="en", help="Source language code")
    p_tl.add_argument("--target", default="hi", help="Target language code")
    p_tl.set_defaults(func=cmd_translate)

    p_srt = sub.add_parser("srt", help="Build subtitles from a segments JSON file")
    p_srt.add_argument("--segments", required=True, help="Segments JSON path")
    p_srt.add_argument("--format", choices=["srt", "vtt"], default="srt")
    p_srt.add_argument("--out", default="subtitles.srt", help="Output subtitle path")
    p_srt.set_defaults(func=cmd_srt)

    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
