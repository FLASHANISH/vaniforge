"""Unit tests for the VaniForge text and timing helpers."""

import os
import sys
import unittest

sys.path.insert(
    0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backend")
)

from utils import (  # noqa: E402
    build_srt,
    build_vtt,
    chunk_text,
    estimate_duration_seconds,
    fit_score,
    format_srt_time,
    format_vtt_time,
    split_sentences,
)


class TestSplitSentences(unittest.TestCase):
    def test_basic_split(self):
        self.assertEqual(
            split_sentences("Hello world. How are you? Great!"),
            ["Hello world.", "How are you?", "Great!"],
        )

    def test_empty_input(self):
        self.assertEqual(split_sentences(""), [])
        self.assertEqual(split_sentences("   "), [])

    def test_no_terminator(self):
        self.assertEqual(split_sentences("just one line"), ["just one line"])

    def test_devanagari_danda(self):
        result = split_sentences("नमस्ते दुनिया। आप कैसे हैं?")
        self.assertEqual(len(result), 2)

    def test_whitespace_collapsed(self):
        self.assertEqual(split_sentences("One.\n\n  Two."), ["One.", "Two."])


class TestTimeFormatting(unittest.TestCase):
    def test_srt_time(self):
        self.assertEqual(format_srt_time(0), "00:00:00,000")
        self.assertEqual(format_srt_time(83.456), "00:01:23,456")
        self.assertEqual(format_srt_time(3723.5), "01:02:03,500")

    def test_vtt_time(self):
        self.assertEqual(format_vtt_time(0), "00:00:00.000")
        self.assertEqual(format_vtt_time(83.456), "00:01:23.456")

    def test_negative_clamped(self):
        self.assertEqual(format_srt_time(-5), "00:00:00,000")


class TestSubtitleBuilders(unittest.TestCase):
    def setUp(self):
        self.segments = [
            {"start": 0, "end": 2.5, "text": "First line"},
            {"start": 2.5, "end": 5, "text": "Second line"},
        ]

    def test_build_srt(self):
        srt = build_srt(self.segments)
        self.assertIn("1\n00:00:00,000 --> 00:00:02,500\nFirst line", srt)
        self.assertIn("2\n00:00:02,500 --> 00:00:05,000\nSecond line", srt)

    def test_build_vtt(self):
        vtt = build_vtt(self.segments)
        self.assertTrue(vtt.startswith("WEBVTT"))
        self.assertIn("00:00:00.000 --> 00:00:02.500", vtt)
        self.assertIn("Second line", vtt)

    def test_empty_segments_skipped(self):
        srt = build_srt([{"start": 0, "end": 1, "text": "  "}])
        self.assertEqual(srt, "")

    def test_translated_field_used(self):
        srt = build_srt([{"start": 0, "end": 1, "source": "Hello", "translated": "Namaste"}])
        self.assertIn("Namaste", srt)


class TestFitScore(unittest.TestCase):
    def test_good_pace(self):
        score = fit_score("x" * 90, 0, 5)
        self.assertEqual(score["label"], "good")
        self.assertEqual(score["chars_per_second"], 18.0)

    def test_loose_pace(self):
        self.assertEqual(fit_score("short", 0, 10)["label"], "loose")

    def test_over_pace(self):
        self.assertEqual(fit_score("x" * 300, 0, 5)["label"], "over")

    def test_invalid_window(self):
        self.assertEqual(fit_score("text", 5, 5)["label"], "invalid")


class TestChunkText(unittest.TestCase):
    def test_chunks_within_limit(self):
        text = " ".join(["This is a sentence."] * 30)
        chunks = chunk_text(text, max_chars=80)
        self.assertTrue(chunks)
        self.assertTrue(all(len(c) <= 80 for c in chunks))

    def test_long_sentence_hard_split(self):
        text = " ".join(["word"] * 100)
        chunks = chunk_text(text, max_chars=50)
        self.assertTrue(all(len(c) <= 50 for c in chunks))

    def test_empty(self):
        self.assertEqual(chunk_text(""), [])


class TestEstimateDuration(unittest.TestCase):
    def test_estimate(self):
        self.assertEqual(estimate_duration_seconds("x" * 150), 10.0)
        self.assertEqual(estimate_duration_seconds("x" * 150, rate=2.0), 5.0)
        self.assertEqual(estimate_duration_seconds(""), 0.0)


if __name__ == "__main__":
    unittest.main()
