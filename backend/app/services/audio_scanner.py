"""Acoustic measurements used as cautious, non-diagnostic voice-note signals."""

from __future__ import annotations

import os
import tempfile

from app.schemas import Analysis, Finding


def scan_audio(filename: str, data: bytes) -> Analysis:
    suffix = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ".wav"
    findings: list[Finding] = []
    metrics: dict[str, float] = {}
    temp_path: str | None = None
    try:
        import librosa
        import numpy as np

        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as audio_file:
            audio_file.write(data)
            temp_path = audio_file.name
        signal, sample_rate = librosa.load(temp_path, sr=22050, mono=True, duration=120)
        if signal.size < sample_rate // 2:
            return Analysis(target=filename, findings=[Finding(code="AUDIO_TOO_SHORT", severity="MEDIUM", title="Audio is too short to assess", evidence=f"duration_seconds={signal.size / sample_rate:.2f}", explanation="A short or empty clip does not provide enough speech context for acoustic screening, so authenticity cannot be assessed.", points=35)])

        mfcc = librosa.feature.mfcc(y=signal, sr=sample_rate, n_mfcc=13)
        mfcc_variance = float(np.mean(np.var(mfcc, axis=1)))
        stable_frames = mfcc[:, 3:-3] if mfcc.shape[1] > 6 else mfcc
        stable_mfcc_variance = float(np.mean(np.var(stable_frames, axis=1)))
        flatness = float(np.mean(librosa.feature.spectral_flatness(y=signal)))
        zcr = float(np.mean(librosa.feature.zero_crossing_rate(signal)))
        silence_ratio = float(np.mean(np.abs(signal) < 0.01))
        metrics = {
            "mfcc_variance": round(mfcc_variance, 5),
            "spectral_flatness": round(flatness, 6),
            "zero_crossing_rate": round(zcr, 5),
            "silence_ratio": round(silence_ratio, 5),
        }

        if silence_ratio > 0.55:
            findings.append(Finding(code="HIGH_SILENCE_RATIO", severity="LOW", title="Large amount of silence or very low volume", evidence=f"silence_ratio={silence_ratio:.2f}", explanation="Long quiet sections can make a short voice note difficult to verify and can distort automated acoustic checks.", points=8))
        if mfcc_variance < 12 and flatness < 0.01 and silence_ratio < 0.8:
            findings.append(Finding(code="LOW_ACOUSTIC_VARIATION", severity="MEDIUM", title="Unusually uniform audio texture", evidence=f"mfcc_variance={mfcc_variance:.2f}; spectral_flatness={flatness:.4f}", explanation="Highly uniform spectral features can occur in generated or heavily processed audio, but this simple heuristic cannot identify a deepfake on its own.", points=22))
        if stable_mfcc_variance < 0.1 and flatness < 0.0005:
            findings.append(Finding(code="NON_SPEECH_TONE_PROFILE", severity="HIGH", title="Clip is not speech-like", evidence=f"stable_mfcc_variance={stable_mfcc_variance:.5f}; spectral_flatness={flatness:.5f}", explanation="This recording is dominated by a steady tone rather than natural speech, so a speaker or message cannot be verified. Acoustic shape alone is not proof of a deepfake.", points=75))
        if zcr < 0.015 or zcr > 0.28:
            findings.append(Finding(code="UNUSUAL_ZERO_CROSSING_RATE", severity="LOW", title="Unusual high-frequency texture", evidence=f"zero_crossing_rate={zcr:.3f}", explanation="An unusual zero-crossing rate may reflect processing, noise, or the recording setup; it is only a weak review signal.", points=8))
        if not findings:
            findings.append(Finding(code="NO_STRONG_ACOUSTIC_ANOMALY", severity="LOW", title="No strong acoustic anomaly detected", evidence=f"mfcc_variance={mfcc_variance:.2f}; spectral_flatness={flatness:.4f}; zero_crossing_rate={zcr:.3f}; silence_ratio={silence_ratio:.2f}", explanation="These basic acoustic measurements did not show a strong anomaly. They cannot establish whether a speaker or recording is authentic.", points=0))
    except Exception:
        findings.append(Finding(code="AUDIO_ANALYSIS_UNAVAILABLE", severity="MEDIUM", title="Audio analysis could not be completed", evidence="librosa decode or feature extraction failed", explanation="The file may use an unsupported codec or required audio libraries may be unavailable; no authenticity conclusion can be drawn.", points=35))
    finally:
        if temp_path:
            try:
                os.unlink(temp_path)
            except OSError:
                pass

    return Analysis(target=filename.rsplit("/", 1)[-1].rsplit("\\", 1)[-1][:160], findings=findings, metrics=metrics)