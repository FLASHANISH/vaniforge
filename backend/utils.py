"""Original text and timing helpers for VaniForge.

These functions are shared by the HTTP backend and the command line tool.
They deal with sentence splitting, subtitle timestamp formatting, subtitle
file building, dubbing timing scores, and text chunking for speech engines.
"""

from __future__ import annotations

import re

_SENTENCE_END = re.compile(r"(?<=[.!?।])\s+")
_WHITESPACE = re.compile(r"\s+")


def split_sentences(text: str) -> list[str]:
    """Split a block of text into trimmed sentences.

    Handles Latin terminators (. ! ?) and the Devanagari danda (।).
    Empty fragments are dropped. Text without a terminator is returned
    as a single sentence.
    """
    if not text or not text.strip():
        return []
    cleaned = _WHITESPACE.sub(" ", text.strip())
    parts = _SENTENCE_END.split(cleaned)
    return [p.strip() for p in parts if p.strip()]


def _clamp_seconds(seconds: float) -> float:
    try:
        value = float(seconds)
    except (TypeError, ValueError):
        return 0.0
    return value if value > 0 else 0.0


def _hms_parts(seconds: float) -> tuple[int, int, int, int]:
    total_ms = int(round(_clamp_seconds(seconds) * 1000))
    hours, rem = divmod(total_ms, 3_600_000)
    minutes, rem = divmod(rem, 60_000)
    secs, millis = divmod(rem, 1000)
    return hours, minutes, secs, millis


def format_srt_time(seconds: float) -> str:
    """Format seconds as an SRT timestamp, e.g. 00:01:23,456."""
    h, m, s, ms = _hms_parts(seconds)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def format_vtt_time(seconds: float) -> str:
    """Format seconds as a WebVTT timestamp, e.g. 00:01:23.456."""
    h, m, s, ms = _hms_parts(seconds)
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"


def _segment_text(segment: dict) -> str:
    text = segment.get("text") or segment.get("translated") or segment.get("source") or ""
    return str(text).strip()


def _segment_bounds(segment: dict) -> tuple[float, float]:
    start = _clamp_seconds(segment.get("start", 0))
    end = _clamp_seconds(segment.get("end", start))
    if end < start:
        end = start
    return start, end


def build_srt(segments: list[dict]) -> str:
    """Build an SRT subtitle document from timed segments."""
    blocks: list[str] = []
    index = 1
    for segment in segments or []:
        text = _segment_text(segment)
        if not text:
            continue
        start, end = _segment_bounds(segment)
        blocks.append(
            f"{index}\n{format_srt_time(start)} --> {format_srt_time(end)}\n{text}"
        )
        index += 1
    return "\n\n".join(blocks) + ("\n" if blocks else "")


def build_vtt(segments: list[dict]) -> str:
    """Build a WebVTT subtitle document from timed segments."""
    lines: list[str] = ["WEBVTT", ""]
    for segment in segments or []:
        text = _segment_text(segment)
        if not text:
            continue
        start, end = _segment_bounds(segment)
        lines.append(f"{format_vtt_time(start)} --> {format_vtt_time(end)}")
        lines.append(text)
        lines.append("")
    return "\n".join(lines)


def fit_score(text: str, start: float, end: float) -> dict:
    """Score how comfortably spoken text fits a time window.

    Returns characters-per-second plus a label: "good" for a natural pace,
    "tight" when the line must be spoken quickly, "loose" when there is
    plenty of room, and "invalid" for a zero-length window.
    """
    duration = _clamp_seconds(end) - _clamp_seconds(start)
    chars = len((text or "").strip())
    if duration <= 0:
        return {"chars_per_second": 0.0, "label": "invalid", "duration": 0.0}
    cps = chars / duration
    if cps <= 14:
        label = "loose"
    elif cps <= 20:
        label = "good"
    elif cps <= 26:
        label = "tight"
    else:
        label = "over"
    return {
        "chars_per_second": round(cps, 2),
        "label": label,
        "duration": round(duration, 3),
    }


def chunk_text(text: str, max_chars: int = 280) -> list[str]:
    """Split long text into chunks no longer than max_chars.

    Sentences are packed together when possible; a single sentence longer
    than the limit is hard-split on word boundaries.
    """
    if max_chars < 20:
        max_chars = 20
    sentences = split_sentences(text)
    if not sentences:
        return []
    chunks: list[str] = []
    current = ""
    for sentence in sentences:
        if len(sentence) > max_chars:
            if current:
                chunks.append(current)
                current = ""
            words = sentence.split(" ")
            piece = ""
            for word in words:
                candidate = f"{piece} {word}".strip()
                if len(candidate) <= max_chars:
                    piece = candidate
                else:
                    if piece:
                        chunks.append(piece)
                    piece = word
            if piece:
                chunks.append(piece)
            continue
        candidate = f"{current} {sentence}".strip()
        if len(candidate) <= max_chars:
            current = candidate
        else:
            if current:
                chunks.append(current)
            current = sentence
    if current:
        chunks.append(current)
    return chunks


def estimate_duration_seconds(text: str, rate: float = 1.0) -> float:
    """Rough spoken-duration estimate at about 15 characters per second."""
    chars = len((text or "").strip())
    if chars == 0:
        return 0.0
    safe_rate = rate if rate and rate > 0 else 1.0
    return round(chars / (15.0 * safe_rate), 2)
