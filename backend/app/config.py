"""Environment-backed application settings."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BACKEND_DIR / ".env")


def _env_bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


APP_NAME = "ScamShield Campus API"
APP_VERSION = "1.0.0"
DATABASE_PATH = Path(os.getenv("SCAMSHIELD_DATABASE_PATH", "").strip() or str(BACKEND_DIR / "scamshield_history.sqlite3"))
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(12 * 1024 * 1024)))
URL_REQUEST_TIMEOUT_SECONDS = float(os.getenv("URL_REQUEST_TIMEOUT_SECONDS", "3"))
URL_MAX_REDIRECTS = int(os.getenv("URL_MAX_REDIRECTS", "5"))
WHOIS_TIMEOUT_SECONDS = float(os.getenv("WHOIS_TIMEOUT_SECONDS", "3"))
DNS_TIMEOUT_SECONDS = float(os.getenv("DNS_TIMEOUT_SECONDS", "2"))
LLM_API_KEY = os.getenv("LLM_API_KEY", "").strip()
LLM_API_URL = os.getenv("LLM_API_URL", "https://api.openai.com/v1/chat/completions").strip()
LLM_MODEL = os.getenv("LLM_MODEL", "gpt-4o-mini").strip()
LLM_TIMEOUT_SECONDS = float(os.getenv("LLM_TIMEOUT_SECONDS", "6"))
USE_LLM_EXPLANATIONS = _env_bool("USE_LLM_EXPLANATIONS", False)
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
    ).split(",")
    if origin.strip()
]

SUSPICIOUS_TLDS = {
    "click", "country", "gq", "icu", "kim", "live", "loan", "monster", "rest", "shop", "top", "work", "xyz"
}
URL_SHORTENERS = {
    "bit.ly", "cutt.ly", "is.gd", "rb.gy", "shorturl.at", "tiny.cc", "tinyurl.com", "t.co"
}
BRAND_DOMAINS = {
    "aicte", "internshala", "unstop", "nptel", "sbi", "hdfc", "icici", "paytm",
    "gpay", "tcs", "infosys", "wipro", "accenture"
}
PERSONAL_EMAIL_DOMAINS = {"gmail.com", "yahoo.com", "yahoo.co.in", "outlook.com", "hotmail.com"}