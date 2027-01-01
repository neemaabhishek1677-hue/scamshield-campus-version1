"""PDF and image text extraction plus Indian campus scam indicators."""

from __future__ import annotations

import io
import re
from pathlib import Path

from app.schemas import Analysis, Finding

RULES: list[tuple[str, str, int, str, re.Pattern[str], str, str]] = [
    ("UPFRONT_FEE", "Upfront fee requested", 42, "Legitimate internships generally do not require candidates to pay registration or training charges.", re.compile(r"(?:registration|training|application|processing|refundable|security)\s+(?:fee|charge|deposit)", re.IGNORECASE), "HIGH", "A legitimate employer does not charge candidates to apply or activate an internship offer."),
    ("LAPTOP_COURIER_FEE", "Laptop or courier payment requested", 38, "Fake recruiters may ask students to pay a refundable laptop, equipment, or courier charge before sending an offer.", re.compile(r"(?:(?:laptop|computer|equipment).{0,45}(?:courier|fee|deposit|charge|payment)|(?:courier|shipping).{0,45}(?:fee|deposit|charge|payment))", re.IGNORECASE), "HIGH", "A real employer arranges and pays for required work equipment; candidates should not pay a recruiter to ship it."),
    ("UPI_PAYMENT_PRESSURE", "UPI payment requested", 32, "UPI transfers are difficult to reverse, and scammers often use them to collect advance fees quickly.", re.compile(r"(?:upi\s*(?:id|payment|transfer)?|paytm|phonepe|gpay|google\s*pay|@[\w.-]+)", re.IGNORECASE), "HIGH", "A legitimate hiring process does not collect candidate fees through a personal UPI handle."),
    ("PERSONAL_HR_EMAIL", "Recruiter uses a personal email provider", 20, "A personal mailbox is not proof of fraud, but a recruiter should be independently verified through the employer's official domain.", re.compile(r"\b[A-Z0-9._%+-]+@(gmail\.com|yahoo\.com|yahoo\.co\.in|outlook\.com|hotmail\.com)\b", re.IGNORECASE), "MEDIUM", "A company recruiter can be verified through an email address on the organization's official domain."),
    ("URGENT_DEADLINE", "Urgent deadline or payment pressure", 18, "Artificial urgency can pressure students into paying or sharing details before verifying an offer.", re.compile(r"(?:within\s+\d+\s+hours?|today only|immediate(?:ly)?|urgent|limited slots?|last date|before midnight|act now|seat will be cancelled)", re.IGNORECASE), "MEDIUM", "A legitimate employer gives candidates time to review and verify an offer without demanding immediate payment."),
    ("SENSITIVE_DATA_REQUEST", "Sensitive identity or account data requested", 28, "A recruiter should not ask for passwords, OTPs, or full payment credentials during an application.", re.compile(r"(?:otp|one.time password|bank password|cvv|aadhaar number|pan number)", re.IGNORECASE), "HIGH", "A real recruiter never asks for account passwords, OTPs, or card security codes."),
    ("GENERIC_COPY_PASTE", "Generic selection wording", 12, "Mass-sent templates can claim guaranteed selection without a real interview or verifiable role details.", re.compile(r"(?:dear candidate|congratulations.{0,30}selected|guaranteed selection|no interview required|work from home.{0,25}guaranteed)", re.IGNORECASE), "MEDIUM", "A real hiring process identifies the role and company and explains the actual selection steps."),
]


def _extract_pdf(data: bytes) -> str:
    import pymupdf

    document = pymupdf.open(stream=data, filetype="pdf")
    try:
        return "\n".join(page.get_text("text") for page in document)[:100_000]
    finally:
        document.close()


def _extract_image(data: bytes) -> str:
    from PIL import Image

    image = Image.open(io.BytesIO(data)).convert("RGB")
    try:
        import pytesseract

        return pytesseract.image_to_string(image)[:100_000]
    except (ImportError, OSError, RuntimeError):
        return ""


def scan_document(filename: str, data: bytes) -> Analysis:
    suffix = Path(filename).suffix.lower()
    text = ""
    extraction_error = False
    try:
        if suffix == ".pdf":
            text = _extract_pdf(data)
        elif suffix in {".png", ".jpg", ".jpeg", ".webp", ".bmp"}:
            text = _extract_image(data)
        else:
            extraction_error = True
    except Exception:
        extraction_error = True

    findings: list[Finding] = []
    highlighted_lines: set[int] = set()
    lines = text.splitlines()
    line_offsets: list[tuple[int, int]] = []
    offset = 0
    for line in lines:
        line_offsets.append((offset, offset + len(line)))
        offset += len(line) + 1

    for code, title, points, explanation, pattern, severity, contrast in RULES:
        match = pattern.search(text)
        if match:
            line_number = next((index for index, (start, end) in enumerate(line_offsets) if start <= match.start() <= end), 0)
            evidence = lines[line_number].strip()[:300] if lines else match.group(0).strip()
            if evidence:
                highlighted_lines.add(line_number)
            findings.append(Finding(code=code, severity=severity, title=title, evidence=evidence, explanation=explanation, legit_contrast=contrast, points=points))

    if text.strip():
        has_cin = re.search(r"\bCIN\s*[:\-]?\s*[A-Z0-9]{10,24}\b", text, re.IGNORECASE)
        has_address = re.search(r"\b(?:registered office|corporate office|office address|address\s*:|head office)\b", text, re.IGNORECASE)
        if not has_cin and not has_address:
            findings.append(Finding(code="MISSING_COMPANY_DETAILS", severity="MEDIUM", title="Company registration and office details missing", evidence="No CIN or office address detected in extracted text", explanation="Missing legal identity details make it harder for students to verify who is making the offer.", legit_contrast="A registered Indian company can provide its legal name, CIN, and independently verifiable office or registered-address details.", points=14))

        email_domains = {match.group(1).lower() for match in re.finditer(r"\b[A-Z0-9._%+-]+@([A-Z0-9.-]+\.[A-Z]{2,})\b", text, re.IGNORECASE)}
        url_domains = {match.group(1).lower() for match in re.finditer(r"https?://(?:www\.)?([A-Z0-9.-]+\.[A-Z]{2,})", text, re.IGNORECASE)}
        official_domains = {domain for domain in email_domains if domain not in {"gmail.com", "yahoo.com", "outlook.com", "hotmail.com"}}
        if official_domains and url_domains and not any(left == right or left.endswith("." + right) or right.endswith("." + left) for left in official_domains for right in url_domains):
            findings.append(Finding(code="DOMAIN_MISMATCH", severity="MEDIUM", title="Recruiter email and offer link domains differ", evidence=f"email_domains={','.join(sorted(official_domains))}; link_domains={','.join(sorted(url_domains))}"[:300], explanation="Different unrelated domains can indicate a copied offer or impersonation; independently verify the employer's official domain.", legit_contrast="A genuine employer normally uses consistent, verifiable company domains for recruiter email and application links.", points=20))

    if not text.strip():
        reason = "The file could not be read; install Tesseract for image OCR or upload a text-based PDF." if not extraction_error else "The uploaded file type is unsupported or could not be decoded."
        findings.append(Finding(code="DOCUMENT_UNREADABLE", severity="MEDIUM", title="Document text could not be extracted", evidence=suffix or "missing extension", explanation=reason, points=35))
    elif not findings:
        findings.append(Finding(code="NO_KNOWN_DOCUMENT_FLAGS", severity="LOW", title="No known scam phrases matched", evidence=f"extracted_characters={len(text)}", explanation="Text matching did not find common student scam phrases; this is not a guarantee that the offer is genuine.", points=0))

    highlighted = "\n".join(
        f"[[FLAG]]{line}[[/FLAG]]" if index in highlighted_lines else line
        for index, line in enumerate(lines)
    )
    return Analysis(target=Path(filename).name[:160] or "uploaded document", findings=findings, highlighted_text=highlighted)