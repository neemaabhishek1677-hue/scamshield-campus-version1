"""Rule-based analyzer for recruiter and part-time job chat threads."""

from __future__ import annotations

import re

from app.schemas import Analysis, Finding

RULES: tuple[tuple[str, str, int, str, re.Pattern[str], str, str], ...] = (
    ("PLATFORM_MIGRATION", "Recruiter moves chat off-platform", 24, "Moving a conversation to Telegram or another private channel can remove platform safeguards and make identity harder to verify.", re.compile(r"(?:linkedin.{0,100}telegram|telegram.{0,100}linkedin|move.{0,40}(?:telegram|whatsapp)|contact me on telegram)", re.IGNORECASE), "MEDIUM", "A verified recruiter can continue through the company's official email and documented hiring channels."),
    ("EASY_MONEY_BAIT", "Unrealistic daily earnings promised", 38, "Large guaranteed pay for simple likes, reviews, or clicks is a common task-scam lure targeting students.", re.compile(r"(?:₹|rs\.?\s*)?\s*\d[\d,]{2,}\s*(?:per\s*day|\/\s*day|daily).{0,100}(?:like|video|review|click|task)|(?:like|video|review|click).{0,100}(?:₹|rs\.?\s*)?\s*\d[\d,]{2,}\s*(?:per\s*day|\/\s*day|daily)", re.IGNORECASE), "HIGH", "A legitimate job describes real duties, selection, and compensation instead of guaranteed high pay for trivial engagement."),
    ("PREPAID_TASK_DEPOSIT", "Deposit requested to unlock tasks or earnings", 42, "Task scams commonly ask workers to top up an account or pay a refundable deposit before releasing fake earnings.", re.compile(r"(?:pay|send|deposit|recharge|top.up).{0,70}(?:task|wallet|account|unlock|withdraw|earning|refundable)|(?:task|wallet|account).{0,70}(?:deposit|recharge|top.up|unlock fee)", re.IGNORECASE), "HIGH", "A real employer pays workers for completed work and does not require prepaid deposits to access tasks or withdraw wages."),
    ("CHAT_URGENCY", "Artificial deadline in recruiter chat", 18, "Pressure to act immediately is designed to prevent students from checking the employer or payment request.", re.compile(r"(?:within\s+\d+\s+(?:minutes?|hours?)|today only|act now|last chance|offer expires|immediate payment)", re.IGNORECASE), "MEDIUM", "A legitimate recruiter allows reasonable time to verify an offer and does not demand rushed payment."),
    ("CHAT_CREDENTIAL_REQUEST", "OTP or account credential requested", 32, "Sharing an OTP or password can give someone access to a bank, email, or identity account.", re.compile(r"(?:send|share|tell me|forward).{0,35}(?:otp|password|pin|cvv)", re.IGNORECASE), "HIGH", "No legitimate recruiter needs an applicant's password, OTP, UPI PIN, or card security code."),
)


def scan_chat(text: str) -> Analysis:
    findings: list[Finding] = []
    highlighted_lines: set[int] = set()
    lines = text.splitlines()
    for code, title, points, explanation, pattern, severity, contrast in RULES:
        for index, line in enumerate(lines):
            if pattern.search(line):
                evidence = line.strip()[:400]
                findings.append(Finding(code=code, severity=severity, title=title, evidence=evidence, explanation=explanation, legit_contrast=contrast, points=points))
                highlighted_lines.add(index)
                break

    if not findings:
        findings.append(Finding(code="NO_KNOWN_CHAT_FLAGS", severity="LOW", title="No known task-scam phrases matched", evidence=f"message_lines={len(lines)}", explanation="This scan did not match common task-scam patterns; new or carefully worded scams can still be missed.", legit_contrast="Verify the recruiter through the organization's official website and never pay to receive wages.", points=0))
    marked = "\n".join(
        f"[[FLAG]]{line}[[/FLAG]]" if index in highlighted_lines else line
        for index, line in enumerate(lines)
    )
    return Analysis(target="Recruiter chat", findings=findings, highlighted_text=marked)