# BriefReady: Project Brief Review Tool

BriefReady is a standalone, privacy-first web application that turns informal client messages, multi-message WhatsApp/email threads, and uploaded documents (`.pdf`, `.docx`, `.txt`) into structured, editable, Scope-Locked project briefs **without guessing missing details**.

---

## Core Features (Round 3 Complete)

1. **Multi-Document & Thread Ingestion (Improvement 1)**
   - Upload up to 3 `.pdf`, `.docx`, or `.txt` files (max 5 MB each, max 25,000 normalized characters) or paste WhatsApp/email/Slack threads.
   - Preserves speaker, timestamp, and page attribution across `SourceSegment` cards in the split-screen viewer.
   - Flags **cross-message contradictions** (e.g., Message 1 asks for a 3-page site while Message 3 adds a 10-page catalog with checkout).
   - Pure-Python parsers (`pypdf`, `python-docx`) with clear HTTP 400/422 errors for unsupported, encrypted, scanned 0-text, oversized, or corrupt files.
2. **Interactive Conflict Resolution & Scope Lock (Improvement 2)**
   - Dedicated **Resolve Open Items** drawer with progress counter, full reply paste (plus 1-click *Load Sample Client Reply*), and **inline answer boxes** on every P0/P1 question card.
   - `POST /api/resolve` re-verifies every resolution quote word-for-word against the client's reply via `backend/app/verifier.py` before proposing a side-by-side Accept/Reject diff.
   - Tracks a per-field **Change History Log** and protects unresolved items with a **Scope Lock** warning modal requiring explicit acknowledgment of Open Assumptions.
3. **Exportable Client-Ready Documents & Local Session History (Improvement 3)**
   - Client-side **PDF** (isolated print view), **Markdown (`.md`)**, and **HTML (`.html`)** downloads with Scope Lock badge, Authorship tags (`Client-Stated`, `Builder-Added`, `To be confirmed`), Deliverables Checklist, Open Questions, and a full **Proof Trail Appendix**.
   - **Opt-in** browser-only `localStorage` history (defaults to **OFF** for maximum privacy), auto-save/refresh recovery when enabled, named snapshots, side-by-side **Revision Diff**, quota-exceeded guards, and 1-click *Clear All Local History*.
4. **Reliability & Privacy Guardrails**
   - Browser-side PII masking before network transmission for pasted text/replies + immediate in-memory backend PII redaction for uploaded files when enabled.
   - Early `GET /api/health` wake-up ping, 6-second Render cold-start notice, 60-second client timeout, `AbortController` double-click protection, and HTTP 429 retry countdown banner.
   - Full `BRIEFREADY_MOCK_MODE=true` offline parity across `/api/analyze`, `/api/analyze/upload`, and `/api/resolve`.

---

## Prerequisites

- **Node.js** 20+ and `npm`
- **Python** 3.11+ (3.12 recommended)
- **Optional**: Google Gemini API key (not required when `BRIEFREADY_MOCK_MODE=true`)

---

## Local Setup

### 1. Backend (FastAPI + Python Quote Verifier)

```powershell
# Create virtual environment and install dependencies
python -m venv backend\.venv
backend\.venv\Scripts\pip.exe install -r backend\requirements.txt

# Copy environment template (defaults to BRIEFREADY_MOCK_MODE=true for zero-key runs)
Copy-Item backend\.env.example backend\.env

# Start FastAPI server
Set-Location backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

In `backend/.env`:
- **Zero-key Local Demo mode**: `BRIEFREADY_MOCK_MODE=true`
- **Live Gemini mode**: set `GEMINI_API_KEY=<your key>`, `GEMINI_MODEL=gemini-3.5-flash-lite`, and `BRIEFREADY_MOCK_MODE=false`.

### 2. Frontend (React 19 + Vite + TypeScript + Tailwind CSS)

```powershell
Set-Location frontend
npm install
# Optional: set VITE_API_BASE_URL=http://127.0.0.1:8000 (Vite proxies /api/* automatically in dev)
npm run dev
```

Open `http://localhost:5173`.

---

## Running Tests

### Backend Tests (`pytest`)
Run from inside `backend/` so `app` imports resolve cleanly:
```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest tests -v
```

### Frontend Tests (`vitest`) & Production Build
```powershell
Set-Location frontend
npm test -- --run
npm run build
```

---

## Tool & AI Disclosures

- **Frontend Stack**: React 19, Vite 6, TypeScript, Tailwind CSS v4, Lucide Icons, Vitest.
- **Backend Stack**: FastAPI, Uvicorn, Pydantic v2, pydantic-settings, `pypdf`, `python-docx`, `python-multipart`, `google-genai`, httpx, pytest.
- **External Model API**: Google Gemini Flash (`gemini-3.5-flash-lite` configurable via `GEMINI_MODEL`), invoked server-side only with `temperature=0.0` and strict JSON schema enforcement.
- **Privacy Guarantee**: Zero database storage and zero server-side logging of client message or document bodies.
- **AI Assistance Disclosure**: Built with AI coding assistance alongside the BriefReady team.
