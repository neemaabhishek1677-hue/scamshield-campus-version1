"""Create the fictional PDF and non-speech audio demo assets on demand."""

from __future__ import annotations

import math
import struct
import wave
from pathlib import Path

import pymupdf


SAMPLE_TEXT = """NORTHSTAR AI CAREERS (FICTIONAL DEMO)
INTERNSHIP SELECTION NOTICE

Date: 12 January 2027
Candidate: Demo Student
Position: AI Research Intern

Congratulations! You have been selected for a remote internship with a monthly
stipend of Rs. 45,000. To activate your offer, pay a refundable registration fee
of Rs. 1,499 via UPI to northstar.hr@gmail.com within 24 hours. Your laptop
courier deposit must also be paid today or your seat will be cancelled.

This document is fictional sample material created for a safety demonstration.
Do not make any payment. No real company or student is represented here.
"""


def ensure_demo_samples() -> tuple[Path, Path]:
    sample_dir = Path(__file__).resolve().parents[2] / "samples"
    sample_dir.mkdir(parents=True, exist_ok=True)
    pdf_path = sample_dir / "fake_internship_offer.pdf"
    audio_path = sample_dir / "synthetic_tone_demo.wav"

    if not pdf_path.is_file():
        document = pymupdf.open()
        page = document.new_page(width=595, height=842)
        page.insert_textbox(
            pymupdf.Rect(54, 60, 540, 790),
            SAMPLE_TEXT,
            fontsize=12,
            fontname="helv",
            lineheight=1.5,
            color=(0.12, 0.16, 0.22),
        )
        document.set_metadata({"title": "Fictional ScamShield Campus Demo Offer", "author": "ScamShield Campus"})
        document.save(pdf_path)
        document.close()

    if not audio_path.is_file():
        sample_rate = 22050
        duration_seconds = 3
        with wave.open(str(audio_path), "wb") as audio_file:
            audio_file.setnchannels(1)
            audio_file.setsampwidth(2)
            audio_file.setframerate(sample_rate)
            samples = (
                struct.pack("<h", int(12000 * math.sin(2 * math.pi * 440 * index / sample_rate)))
                for index in range(sample_rate * duration_seconds)
            )
            audio_file.writeframes(b"".join(samples))
    return pdf_path, audio_path