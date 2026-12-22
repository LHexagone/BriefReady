"""BriefReady FastAPI backend server."""

import time
from collections import defaultdict, deque

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.extractor import ExtractorError, MissingAPIKeyError, extract_requirements
from app.sanitizer import InputValidationError, normalize_text
from app.schemas import AnalyzeRequest, AnalyzeResponse
from app.verifier import verify_extraction

app = FastAPI(
    title="BriefReady API",
    version="1.0.0",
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


@app.get("/api/health")
async def health_check() -> dict[str, object]:
    """Basic health and configuration status (never exposes secrets)."""
    return {
        "status": "ok",
        "mock_mode": settings.briefready_mock_mode,
        "model": settings.gemini_model,
        "rate_limit_per_minute": settings.rate_limit_per_minute,
        "max_input_chars": settings.max_input_chars,
    }


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze_message(payload: AnalyzeRequest, request: Request) -> AnalyzeResponse:
    """Run the 3-step accuracy pipeline on a single client message in memory."""
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(client_ip)

    # Step 1: Normalize and validate input (never logged)
    try:
        clean_text = normalize_text(payload.text)
    except InputValidationError as exc:
        return JSONResponse(status_code=422, content={"detail": str(exc)})  # type: ignore[return-value]

    # Step 2: Structured extraction (Gemini Flash or Mock Mode)
    try:
        raw_result = await extract_requirements(clean_text)
    except MissingAPIKeyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ExtractorError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    # Step 3: Python quote verification, offset mapping & TBC locking
    return verify_extraction(clean_text, raw_result)
