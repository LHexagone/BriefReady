"""BriefReady FastAPI backend server."""

import asyncio
import threading
import time
from collections import defaultdict, deque

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.extractor import ExtractorError, MissingAPIKeyError, extract_requirements_with_meta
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


@app.middleware("http")
async def security_headers_and_body_guard(request: Request, call_next):
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            parsed_length = int(content_length)
        except ValueError:
            return JSONResponse(
                status_code=400,
                content={"detail": "Invalid Content-Length header."},
            )
        if parsed_length < 0:
            return JSONResponse(
                status_code=400,
                content={"detail": "Invalid Content-Length header."},
            )
        if parsed_length > settings.max_request_body_bytes:
            return JSONResponse(
                status_code=413,
                content={"detail": "Request payload too large."},
            )

    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault(
        "Permissions-Policy",
        "camera=(), microphone=(self), geolocation=()",
    )
    return response


# Thread-safe in-memory sliding-window IP rate limiter (never stores or logs message bodies)
_rate_limit_lock = threading.Lock()
_request_timestamps: dict[str, deque[float]] = defaultdict(deque)
_WINDOW_SECONDS = 60.0
_MAX_TRACKED_IPS = 10_000


def reset_rate_limiter() -> None:
    """Clear in-memory rate-limit counters (used in automated tests)."""
    with _rate_limit_lock:
        _request_timestamps.clear()


def _prune_rate_limit_buckets(cutoff: float) -> None:
    """Evict expired IP buckets and cap dictionary size against rotating spoofed IPs."""
    stale_keys = []
    for ip, ts_deque in _request_timestamps.items():
        while ts_deque and ts_deque[0] <= cutoff:
            ts_deque.popleft()
        if not ts_deque:
            stale_keys.append(ip)
    for ip in stale_keys:
        del _request_timestamps[ip]

    if len(_request_timestamps) > _MAX_TRACKED_IPS:
        overflow = len(_request_timestamps) - _MAX_TRACKED_IPS
        oldest_ips = sorted(
            _request_timestamps.keys(),
            key=lambda ip: _request_timestamps[ip][0] if _request_timestamps[ip] else 0.0,
        )[:overflow]
        for ip in oldest_ips:
            del _request_timestamps[ip]


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "").strip()
    if forwarded and settings.trusted_proxy_hops > 0:
        parts = [p.strip() for p in forwarded.split(",") if p.strip()]
        if parts:
            idx = max(0, len(parts) - settings.trusted_proxy_hops)
            return parts[idx]
    return request.client.host if request.client else "unknown"


def _enforce_rate_limit(client_ip: str) -> None:
    now = time.monotonic()
    cutoff = now - _WINDOW_SECONDS
    with _rate_limit_lock:
        if len(_request_timestamps) > _MAX_TRACKED_IPS:
            _prune_rate_limit_buckets(cutoff)

        bucket = _request_timestamps[client_ip]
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
        "fallback_model_configured": bool(settings.gemini_fallback_model),
        "rate_limit_per_minute": settings.rate_limit_per_minute,
        "max_input_chars": settings.max_input_chars,
        "max_upload_chars": settings.max_upload_chars,
    }


@app.get("/api/oauth/google-config")
async def google_oauth_config() -> dict[str, object]:
    """Public Google OAuth Web Client ID for client-side Drive export (never exposes secrets)."""
    client_id = settings.google_client_id.strip()
    return {
        "client_id": client_id,
        "enabled": bool(client_id),
    }


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze_message(payload: AnalyzeRequest, request: Request) -> AnalyzeResponse:
    """Run the 3-step accuracy pipeline on a single client message or pasted thread."""
    client_ip = _get_client_ip(request)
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
        raise HTTPException(status_code=status, detail=str(exc)) from exc

    try:
        raw_result, fallback_used = await extract_requirements_with_meta(
            canonical_text,
            segments,
            force_fallback=payload.force_fallback,
        )
    except MissingAPIKeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ExtractorError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    response = verify_extraction(canonical_text, raw_result, segments=segments)
    response.fallback_used = fallback_used
    return response


@app.post("/api/analyze/upload", response_model=AnalyzeResponse)
async def analyze_upload(
    request: Request,
    files: list[UploadFile] = File(default_factory=list),
    text: str = Form(default=""),
    mask_pii: bool = Form(default=True),
) -> AnalyzeResponse:
    """Ingest up to 3 uploaded files (.pdf, .docx, .txt) and/or pasted thread text."""
    client_ip = _get_client_ip(request)
    _enforce_rate_limit(client_ip)

    if len(files) > settings.max_upload_files:
        for upload in files:
            await upload.close()
        raise HTTPException(
            status_code=422,
            detail=f"Please upload at most {settings.max_upload_files} files at a time.",
        )

    raw_segments: list[dict[str, object]] = []
    any_file_redacted = False

    try:
        if text and text.strip():
            clean_text = (
                normalize_text(text, max_chars=settings.max_upload_chars)
                if not files
                else text
            )
            raw_segments.extend(parse_thread_segments(clean_text))

        for upload in files:
            try:
                content = await upload.read(settings.max_file_size_bytes + 1)
            finally:
                await upload.close()
            file_segs = await asyncio.to_thread(
                extract_file_segments,
                filename=upload.filename or "upload",
                content=content,
                max_file_bytes=settings.max_file_size_bytes,
            )
            raw_segments.extend(file_segs)

        canonical_text, segments, redacted = await asyncio.to_thread(
            build_canonical_corpus,
            raw_segments,
            max_chars=settings.max_upload_chars,
            mask_pii=mask_pii,
        )
        any_file_redacted = bool(files) and mask_pii and redacted
    except (InputValidationError, IngestionError) as exc:
        status = exc.status_code if isinstance(exc, IngestionError) else 422
        raise HTTPException(status_code=status, detail=str(exc)) from exc

    try:
        raw_result, fallback_used = await extract_requirements_with_meta(canonical_text, segments)
    except MissingAPIKeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ExtractorError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    response = verify_extraction(
        canonical_text,
        raw_result,
        segments=segments,
        pii_redacted_server_side=any_file_redacted,
    )
    response.fallback_used = fallback_used
    return response


@app.post("/api/resolve", response_model=ResolutionDiff)
async def resolve_open_items(payload: ResolveRequest, request: Request) -> ResolutionDiff:
    """Re-verify a client follow-up reply and/or inline question answers against the open brief."""
    client_ip = _get_client_ip(request)
    _enforce_rate_limit(client_ip)

    try:
        return await resolve_brief_updates(payload)
    except InputValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except MissingAPIKeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ExtractorError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
