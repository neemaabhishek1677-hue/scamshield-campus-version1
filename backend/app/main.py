"""FastAPI entry point for ScamShield Campus."""

from __future__ import annotations

import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse
from starlette.datastructures import UploadFile as StarletteUploadFile

from app.config import ALLOWED_ORIGINS, APP_NAME, APP_VERSION, MAX_UPLOAD_BYTES
from app.config import BACKEND_DIR
from app.db import get_analytics, get_history, initialize_database, save_scan
from app.schemas import Analysis, ChatScanRequest, Finding, QuizAnswerRequest, ScanResponse, ScanType, UpiScanRequest, UrlScanRequest
from app.services.audio_scanner import scan_audio
from app.services.chat_scanner import scan_chat
from app.services.doc_scanner import scan_document
from app.services.explainer import enrich_explanation
from app.services.quiz_data import check_answer, public_scenarios
from app.services.report_generator import build_report_kit
from app.services.risk_engine import score_analysis
from app.services.upi_scanner import scan_upi
from app.services.url_scanner import scan_url


@asynccontextmanager
async def lifespan(_app: FastAPI):
    initialize_database()
    yield


app = FastAPI(title=APP_NAME, version=APP_VERSION, lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
    allow_origin_regex=r"chrome-extension://[a-p]{32}",
)


def _failure_analysis(evidence: str, target: str = "Input could not be processed") -> Analysis:
    return Analysis(
        target=target,
        findings=[Finding(
            code="INPUT_COULD_NOT_BE_PROCESSED",
            severity="MEDIUM",
            title="Input could not be processed",
            evidence=evidence[:300],
            explanation="Check the input format and try again. No safety conclusion can be made from an input that could not be analyzed.",
            points=35,
        )],
    )


def _finish(scan_type: ScanType, analysis: Analysis, started: float) -> ScanResponse:
    response = score_analysis(scan_type, analysis, int((time.perf_counter() - started) * 1000))
    response = enrich_explanation(response)
    save_scan(response)
    return response


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, _exc: RequestValidationError) -> JSONResponse:
    path = request.url.path
    scan_type: ScanType = (
        "url" if path.endswith("scan-url")
        else "chat" if path.endswith("scan-chat")
        else "upi" if path.endswith("scan-upi")
        else "audio" if path.endswith("scan-audio")
        else "document"
    )
    response = score_analysis(scan_type, _failure_analysis("Request body or upload was missing or malformed"), 0)
    return JSONResponse(status_code=200, content=response.model_dump(mode="json"))


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "service": APP_NAME, "version": APP_VERSION}


@app.get("/api/history")
async def history(limit: int = 50) -> dict[str, object]:
    return {"items": get_history(limit)}


@app.get("/api/analytics")
async def analytics() -> dict[str, object]:
    return get_analytics()


@app.get("/api/quiz")
async def quiz() -> dict[str, object]:
    return {"duration_seconds": 60, "scenario_count": 6, "scenarios": public_scenarios()}


@app.post("/api/quiz")
async def quiz_answer(payload: QuizAnswerRequest) -> dict[str, object]:
    result = check_answer(payload.scenario_id, payload.answer)
    if result is None:
        raise HTTPException(status_code=404, detail="Quiz scenario not found")
    return result


@app.post("/api/generate-report")
async def generate_report(payload: ScanResponse) -> dict[str, object]:
    return build_report_kit(payload).model_dump(mode="json")


@app.get("/api/demo/document")
async def demo_document() -> FileResponse:
    sample_path = BACKEND_DIR / "samples" / "fake_internship_offer.pdf"
    if not sample_path.is_file():
        from app.services.sample_builder import ensure_demo_samples

        ensure_demo_samples()
    return FileResponse(sample_path, media_type="application/pdf", filename=sample_path.name)


@app.get("/api/demo/audio")
async def demo_audio() -> FileResponse:
    from app.services.sample_builder import ensure_demo_samples

    _pdf_path, audio_path = ensure_demo_samples()
    return FileResponse(audio_path, media_type="audio/wav", filename=audio_path.name)


@app.post("/api/scan-url", response_model=ScanResponse)
async def scan_url_endpoint(payload: UrlScanRequest) -> ScanResponse:
    started = time.perf_counter()
    try:
        analysis = await run_in_threadpool(scan_url, payload.url)
        return _finish("url", analysis, started)
    except Exception:
        return _finish("url", _failure_analysis("URL scan failed unexpectedly"), started)


@app.post("/api/scan-chat", response_model=ScanResponse)
async def scan_chat_endpoint(payload: ChatScanRequest) -> ScanResponse:
    started = time.perf_counter()
    try:
        analysis = await run_in_threadpool(scan_chat, payload.text)
        return _finish("chat", analysis, started)
    except Exception:
        return _finish("chat", _failure_analysis("Chat scan failed unexpectedly", "Recruiter chat"), started)


@app.post("/api/scan-upi", response_model=ScanResponse)
async def scan_upi_endpoint(request: Request) -> ScanResponse:
    started = time.perf_counter()
    value = ""
    qr_image: bytes | None = None
    filename = ""
    upload: StarletteUploadFile | None = None
    try:
        content_type = request.headers.get("content-type", "").lower()
        if "application/json" in content_type:
            payload = UpiScanRequest.model_validate(await request.json())
            value = payload.upi
        elif "multipart/form-data" in content_type or "application/x-www-form-urlencoded" in content_type:
            form = await request.form()
            value = str(form.get("upi", "")).strip()
            potential_upload = form.get("file")
            if isinstance(potential_upload, StarletteUploadFile):
                upload = potential_upload
                filename = upload.filename or "upi-qr-image"
                qr_image = await upload.read(MAX_UPLOAD_BYTES + 1)
                if len(qr_image) > MAX_UPLOAD_BYTES:
                    qr_image = None
                    value = ""
        else:
            value = (await request.body()).decode("utf-8", errors="replace").strip()

        if not value and qr_image is None:
            analysis = _failure_analysis("Provide a UPI ID, upi://pay URI, or readable QR image", filename or "UPI input")
        else:
            analysis = await run_in_threadpool(scan_upi, value, qr_image, filename)
        return _finish("upi", analysis, started)
    except Exception:
        return _finish("upi", _failure_analysis("UPI scan could not be completed", filename or "UPI input"), started)
    finally:
        if upload is not None:
            await upload.close()


async def _read_upload(upload: UploadFile) -> bytes:
    contents = await upload.read(MAX_UPLOAD_BYTES + 1)
    if len(contents) > MAX_UPLOAD_BYTES:
        return b""
    return contents


@app.post("/api/scan-document", response_model=ScanResponse)
async def scan_document_endpoint(file: UploadFile = File(...)) -> ScanResponse:
    started = time.perf_counter()
    filename = file.filename or "uploaded-document"
    try:
        contents = await _read_upload(file)
        if not contents:
            analysis = _failure_analysis("File is empty or exceeds the upload size limit", filename)
        else:
            analysis = await run_in_threadpool(scan_document, filename, contents)
        return _finish("document", analysis, started)
    except Exception:
        return _finish("document", _failure_analysis("Document scan failed unexpectedly", filename), started)
    finally:
        await file.close()


@app.post("/api/scan-audio", response_model=ScanResponse)
async def scan_audio_endpoint(file: UploadFile = File(...)) -> ScanResponse:
    started = time.perf_counter()
    filename = file.filename or "uploaded-audio.wav"
    if not filename.lower().endswith((".mp3", ".wav", ".ogg")):
        await file.close()
        return _finish("audio", _failure_analysis("Allowed audio extensions are .mp3, .wav, and .ogg", filename), started)
    try:
        contents = await _read_upload(file)
        if not contents:
            analysis = _failure_analysis("File is empty or exceeds the upload size limit", filename)
        else:
            analysis = await run_in_threadpool(scan_audio, filename, contents)
        return _finish("audio", analysis, started)
    except Exception:
        return _finish("audio", _failure_analysis("Audio scan failed unexpectedly", filename), started)
    finally:
        await file.close()