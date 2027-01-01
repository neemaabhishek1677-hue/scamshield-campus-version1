"""Pydantic models for the shared scanner API contract."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

ScanType = Literal["url", "document", "chat", "upi", "audio"]
Verdict = Literal["SAFE", "SUSPICIOUS", "HIGH RISK"]
Severity = Literal["HIGH", "MEDIUM", "LOW"]


class UrlScanRequest(BaseModel):
    url: str = Field(min_length=1, max_length=4096)


class ChatScanRequest(BaseModel):
    text: str = Field(min_length=1, max_length=30_000)


class UpiScanRequest(BaseModel):
    upi: str = Field(min_length=1, max_length=4096)


class QuizAnswerRequest(BaseModel):
    scenario_id: str = Field(min_length=1, max_length=80)
    answer: Literal["SAFE", "SCAM"]


class RedFlag(BaseModel):
    code: str
    severity: Severity
    title: str
    evidence: str
    explanation: str
    legit_contrast: str


class ReportKit(BaseModel):
    cybercrime_draft: str
    whatsapp_alert: str
    safe_reply: str


class ScanMetadata(BaseModel):
    processing_ms: int = Field(ge=0)
    target: str
    metrics: dict[str, float] = Field(default_factory=dict)


class ScanResponse(BaseModel):
    scan_id: str
    scan_type: ScanType
    risk_score: int = Field(ge=0, le=100)
    verdict: Verdict
    confidence: float = Field(ge=0.0, le=1.0)
    summary: str
    red_flags: list[RedFlag]
    highlighted_text: str
    recommended_actions: list[str]
    report_kit: ReportKit
    metadata: ScanMetadata


class Finding(BaseModel):
    code: str
    severity: Severity
    title: str
    evidence: str
    explanation: str
    legit_contrast: str = "A legitimate organization provides independently verifiable details and does not pressure students to pay or disclose credentials."
    points: int = Field(ge=0, le=100)


class Analysis(BaseModel):
    findings: list[Finding] = Field(default_factory=list)
    target: str
    highlighted_text: str = ""
    metrics: dict[str, float] = Field(default_factory=dict)