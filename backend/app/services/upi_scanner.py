"""UPI handle, payment URI, and optional QR payload inspection."""

from __future__ import annotations

import io
import re
from decimal import Decimal, InvalidOperation
from urllib.parse import parse_qs, urlsplit

from app.schemas import Analysis, Finding

VPA_PATTERN = re.compile(r"(?<![\w.-])([A-Z0-9._-]{2,256}@[A-Z][A-Z0-9.-]{1,63})(?![\w.-])", re.IGNORECASE)
SUSPICIOUS_HANDLES = {"refund", "verify", "prize", "job", "hr", "kyc", "reward", "support", "claim"}


def _read_qr(data: bytes) -> tuple[str | None, str | None]:
    try:
        from PIL import Image
        from pyzbar.pyzbar import decode

        codes = decode(Image.open(io.BytesIO(data)))
        if codes:
            return codes[0].data.decode("utf-8", errors="replace"), None
        return None, "No QR payload could be read from this image."
    except Exception:
        return None, "QR decoder is unavailable or the image could not be decoded."


def scan_upi(value: str = "", qr_image: bytes | None = None, filename: str = "") -> Analysis:
    findings: list[Finding] = []
    source = value.strip()
    if qr_image:
        decoded, decode_error = _read_qr(qr_image)
        if decoded:
            source = decoded.strip()
        else:
            findings.append(Finding(code="QR_UNREADABLE", severity="MEDIUM", title="QR payload could not be verified", evidence=decode_error or "QR decoding failed", explanation="Without the encoded payment address and amount, the QR destination cannot be checked. Do not approve a payment prompt just to inspect it.", legit_contrast="A legitimate merchant can provide a readable payment address and itemized amount for independent verification.", points=35))

    payment_uri = source.lower().startswith("upi://pay?")
    params: dict[str, list[str]] = {}
    if payment_uri:
        try:
            params = parse_qs(urlsplit(source).query, keep_blank_values=True)
        except ValueError:
            params = {}
    addresses = params.get("pa", []) if payment_uri else []
    handle_match = VPA_PATTERN.search(addresses[0] if addresses else source)
    handle = handle_match.group(1) if handle_match else ""

    if not handle:
        findings.append(Finding(code="UPI_ADDRESS_MISSING", severity="MEDIUM", title="No valid UPI address found", evidence=source[:300] or filename or "empty input", explanation="A UPI payment string should identify the recipient; this scan could not verify a payee address.", legit_contrast="Before paying, verify the displayed recipient name and UPI ID with the intended merchant through a trusted channel.", points=28))
    else:
        local_part = handle.split("@", 1)[0].lower()
        matched_keywords = sorted(keyword for keyword in SUSPICIOUS_HANDLES if keyword in local_part)
        if matched_keywords:
            findings.append(Finding(code="SUSPICIOUS_UPI_HANDLE", severity="HIGH", title="UPI handle uses a suspicious payment keyword", evidence=handle, explanation=f"The payee handle includes {', '.join(matched_keywords)}, which is unusual for a refund, prize, hiring, or verification payment and may impersonate a support desk.", legit_contrast="Banks and employers do not ask students to pay a personal handle to receive a refund, prize, or job offer.", points=38))

    if payment_uri:
        merchant_code = params.get("mc", [""])[0].strip()
        if not merchant_code:
            findings.append(Finding(code="MERCHANT_CODE_MISSING", severity="LOW", title="Merchant category code is absent", evidence="upi://pay URI has no mc parameter", explanation="The payment request does not include a merchant category code. This is not proof of fraud, but the payee should be checked carefully.", legit_contrast="A registered merchant QR commonly includes merchant details that can be cross-checked before approving payment.", points=8))
        amount_value = params.get("am", [""])[0].strip()
        if amount_value:
            try:
                amount = Decimal(amount_value)
                if amount > 0:
                    findings.append(Finding(code="PREFILLED_DEBIT_AMOUNT", severity="MEDIUM", title="Payment URI pre-fills a debit amount", evidence=f"am={amount_value}", explanation="A pre-filled UPI amount is a payment request, not a way to receive money; review the payee and amount before approving.", legit_contrast="A recipient should never ask a student to approve a debit to receive a refund or placement payment.", points=22))
            except InvalidOperation:
                findings.append(Finding(code="INVALID_UPI_AMOUNT", severity="MEDIUM", title="Payment URI amount is malformed", evidence=f"am={amount_value[:80]}", explanation="A malformed amount makes the payment request harder to verify; do not approve it without checking through the official merchant channel.", legit_contrast="A valid merchant request clearly displays an expected amount and verified payee name.", points=15))

    if not findings:
        findings.append(Finding(code="NO_KNOWN_UPI_FLAGS", severity="LOW", title="No known suspicious UPI indicators matched", evidence=handle or source[:200], explanation="No known suspicious handle or payment-request pattern was found. Always confirm the recipient and amount in your UPI app before approving.", legit_contrast="A genuine payment shows the expected recipient and amount before the payer authorizes it.", points=0))
    highlighted = f"[[FLAG]]{source}[[/FLAG]]" if source and findings and findings[0].points > 0 else source
    return Analysis(target=handle or ("UPI payment request" if payment_uri else filename or "UPI input"), findings=findings, highlighted_text=highlighted)