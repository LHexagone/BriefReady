"""BriefReady FastAPI backend server."""

import time
from collections import defaultdict, deque

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.extractor import ExtractorError, MissingAPIKeyError, extract_requirements
from app.ingestor import (
    IngestionError,
    build_canonical_corpus,
    extract_file_segments,
    parse_thread_segments,
)
from app.resolver import resolve_brief_updates
from app.sanitizer import InputValidationError, normalize_text
from app.schemas import AnalyzeRequest, AnalyzeResponse, ResolutionDiff, ResolveRequest
from app.verifier import verify_extraction

app = FastAPI(
    title="BriefReady API",
    version="2.0.0",
    description="Privacy-first project brief review API with backend quote verification.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)

# In-memory sliding-window IP rate limiter (no message bodies are ever stored or logged)
_request_timestamps: dict[str, deque[float]] = defaultdict(deque)
_WINDOW_SECONDS = 60.0


def reset_rate_limiter() -> None:
    """Clear in-memory rate-limit counters (used in automated tests)."""
    _request_timestamps.clear()


def _enforce_rate_limit(client_ip: str) -> None:
    now = time.monotonic()
    bucket = _request_timestamps[client_ip]
    cutoff = now - _WINDOW_SECONDS
    while bucket and bucket[0] <= cutoff:
        bucket.popleft()

    if len(bucket) >= settings.rate_limit_per_minute:
        retry_after = max(1, int(_WINDOW_SECONDS - (now - bucket[0])) + 1)
        raise HTTPException(
            status_code=429,
            detail=(
                f"Rate limit exceeded ({settings.rate_limit_per_minute} requests per minute). "
                f"Please wait {retry_after} seconds and try again."
            ),
            headers={"Retry-After": str(retry_after)},
        )

    bucket.append(now)


@app.get("/health")
@app.get("/api/health")
async def health_check() -> dict[str, object]:
    """Basic health and configuration status (never exposes secrets)."""
    return {
        "status": "ok",
        "mock_mode": settings.briefready_mock_mode,
        "model": settings.gemini_model,
        "rate_limit_per_minute": settings.rate_limit_per_minute,
        "max_input_chars": settings.max_input_chars,
        "max_upload_chars": settings.max_upload_chars,
    }


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze_message(payload: AnalyzeRequest, request: Request) -> AnalyzeResponse:
    """Run the 3-step accuracy pipeline on a single client message or pasted thread."""
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(client_ip)

    try:
        clean_text = normalize_text(payload.text)
        raw_segments = parse_thread_segments(clean_text)
        canonical_text, segments, _ = build_canonical_corpus(
            raw_segments,
            max_chars=settings.max_input_chars,
            mask_pii=False,
        )
    except (InputValidationError, IngestionError) as exc:
        status = exc.status_code if isinstance(exc, IngestionError) else 422
        return JSONResponse(status_code=status, content={"detail": str(exc)})  # type: ignore[return-value]

    try:
        raw_result = await extract_requirements(canonical_text, segments)
    except MissingAPIKeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ExtractorError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return verify_extraction(canonical_text, raw_result, segments=segments)


@app.post("/api/analyze/upload", response_model=AnalyzeResponse)
async def analyze_upload(
    request: Request,
    files: list[UploadFile] = File(default=[]),
    text: str = Form(default=""),
    mask_pii: bool = Form(default=True),
) -> AnalyzeResponse:
    """Ingest up to 3 uploaded files (.pdf, .docx, .txt) and/or pasted thread text."""
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(client_ip)

    if len(files) > settings.max_upload_files:
        return JSONResponse(
            status_code=422,
            content={"detail": f"Please upload at most {settings.max_upload_files} files at a time."},
        )  # type: ignore[return-value]

    raw_segments: list[dict[str, object]] = []
    any_file_redacted = False

    try:
        if text and text.strip():
            raw_segments.extend(parse_thread_segments(text))

        for upload in files:
            content = await upload.read()
            file_segs = extract_file_segments(
                filename=upload.filename or "upload",
                content=content,
                max_file_bytes=settings.max_file_size_bytes,
            )
            raw_segments.extend(file_segs)

        canonical_text, segments, redacted = build_canonical_corpus(
            raw_segments,
            max_chars=settings.max_upload_chars,
            mask_pii=mask_pii,
        )
        any_file_redacted = bool(files) and mask_pii and redacted
    except (InputValidationError, IngestionError) as exc:
        status = exc.status_code if isinstance(exc, IngestionError) else 422
        return JSONResponse(status_code=status, content={"detail": str(exc)})  # type: ignore[return-value]

    try:
        raw_result = await extract_requirements(canonical_text, segments)
    except MissingAPIKeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ExtractorError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return verify_extraction(
        canonical_text,
        raw_result,
        segments=segments,
        pii_redacted_server_side=any_file_redacted,
    )


@app.post("/api/resolve", response_model=ResolutionDiff)
async def resolve_open_items(payload: ResolveRequest, request: Request) -> ResolutionDiff:
    """Re-verify a client follow-up reply and/or inline question answers against the open brief."""
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(client_ip)

    try:
        return await resolve_brief_updates(payload)
    except InputValidationError as exc:
        return JSONResponse(status_code=422, content={"detail": str(exc)})  # type: ignore[return-value]
    except MissingAPIKeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ExtractorError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
