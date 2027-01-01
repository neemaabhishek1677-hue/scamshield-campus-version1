"""Deterministic weighted risk scoring shared by every scanner."""

from __future__ import annotations

from uuid import uuid4

from app.schemas import Analysis, RedFlag, ScanResponse, ScanType, Verdict
from app.services.report_generator import build_report_kit


def verdict_for_score(score: int) -> Verdict:
    if score <= 30:
        return "SAFE"
    if score <= 69:
        return "SUSPICIOUS"
    return "HIGH RISK"


def score_analysis(scan_type: ScanType, analysis: Analysis, processing_ms: int) -> ScanResponse:
    score = min(100, sum(finding.points for finding in analysis.findings))
    score = max(0, score)
    verdict = verdict_for_score(score)
    confidence = min(0.96, 0.56 + 0.07 * len(analysis.findings))
    red_flags = [
        RedFlag(
            code=finding.code,
            severity=finding.severity,
            title=finding.title,
            evidence=finding.evidence[:500],
            explanation=finding.explanation,
            legit_contrast=finding.legit_contrast,
        )
        for finding in analysis.findings
    ]
    if verdict == "HIGH RISK":
        actions = [
            "Do not pay, scan a QR code, share an OTP, or provide identity documents.",
            "Verify the sender using contact details from the organization's official website.",
            "Save the original message and report suspected financial fraud at cybercrime.gov.in.",
        ]
    elif verdict == "SUSPICIOUS":
        actions = [
            "Pause before clicking, replying, or sharing personal information.",
            "Verify the offer or sender through an independently found official contact.",
        ]
    else:
        actions = [
            "No strong scam indicators were found; this heuristic scan cannot guarantee safety.",
            "Continue to verify payment and identity requests through official channels.",
        ]

    if red_flags:
        lead = ", ".join(flag.title.lower() for flag in red_flags[:2])
        summary = f"This {scan_type} scan found {len(red_flags)} risk indicator(s), including {lead}. Treat the result as a warning and verify independently."
    else:
        summary = f"This {scan_type} scan found no strong known scam indicators. Automated checks can miss new or carefully targeted scams."

    response = ScanResponse(
        scan_id=str(uuid4()),
        scan_type=scan_type,
        risk_score=score,
        verdict=verdict,
        confidence=round(confidence, 2),
        summary=summary,
        red_flags=red_flags,
        highlighted_text=analysis.highlighted_text,
        recommended_actions=actions,
        metadata={
            "processing_ms": max(0, processing_ms),
            "target": analysis.target,
            "metrics": analysis.metrics,
        },
        report_kit={
            "cybercrime_draft": "",
            "whatsapp_alert": "",
            "safe_reply": "",
        },
    )
    return response.model_copy(update={"report_kit": build_report_kit(response)})