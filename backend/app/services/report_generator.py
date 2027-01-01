"""Copy-ready student incident and verification messages."""

from __future__ import annotations

from app.schemas import ReportKit, ScanResponse


def build_report_kit(scan: ScanResponse) -> ReportKit:
    flag_lines = "\n".join(
        f"- {flag.title} ({flag.severity}): {flag.evidence[:240]}"
        for flag in scan.red_flags[:8]
    ) or "- No known matching indicators were found."
    cybercrime_draft = (
        "Draft for review before submitting at cybercrime.gov.in or calling 1930:\n"
        f"I would like to report a suspected {scan.scan_type} scam targeting a student. "
        f"An automated screening returned {scan.verdict} with a risk score of {scan.risk_score}/100.\n"
        f"Reference: {scan.metadata.target}\n"
        f"Observed indicators:\n{flag_lines}\n"
        "I can provide the original message/file and relevant transaction details securely if requested. "
        "No payment or account credentials should be included in this draft."
    )
    whatsapp_alert = (
        f"Campus safety heads-up: a suspicious {scan.scan_type} scam pattern was flagged "
        f"({scan.verdict}, {scan.risk_score}/100). Indicators: "
        + (", ".join(flag.title for flag in scan.red_flags[:3]) or "unverified content")
        + ". Do not pay, share OTPs, or forward personal details. Verify offers through official channels."
    )
    safe_reply = (
        "Thanks. Before I proceed, please share the official company careers page and an email "
        "address from that verified company domain. I will not pay a fee, share an OTP, or scan a "
        "payment QR to receive an offer."
    )
    return ReportKit(
        cybercrime_draft=cybercrime_draft,
        whatsapp_alert=whatsapp_alert,
        safe_reply=safe_reply,
    )