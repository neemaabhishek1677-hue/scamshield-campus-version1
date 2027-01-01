"""Generate a clearly fictional scam-awareness internship offer PDF."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.sample_builder import ensure_demo_samples


def main() -> None:
    pdf_path, audio_path = ensure_demo_samples()
    print(f"Created {pdf_path}")
    print(f"Created {audio_path}")


if __name__ == "__main__":
    main()