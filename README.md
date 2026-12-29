# BriefReady: Project Brief Review Tool

BriefReady is a standalone, privacy-first web application that turns informal client messages, multi-message WhatsApp/email threads, and uploaded documents (`.pdf`, `.docx`, `.txt`, `.eml`, plus client-side OCR for scanned PDFs/images) into structured, editable, **Scope-Locked** project briefs **without guessing missing details**.

> **Live Deployment:** Deployed on Vercel (Frontend) and Render (Backend).  
> **Source Repository:** https://github.com/LHexagone/BriefReady  
> **Core Guarantee:** Every quoted claim is verified word-for-word against the original client source on the backend. Unsupported fields remain locked to **"To be confirmed"** until explicitly resolved by the client.

---

## Core Features (Round 3 Final Product)

### 1. Multi-Document & Thread Ingestion *(Round 3 Improvement 1)*
- Upload up to 3 `.pdf`, `.docx`, `.txt`, or `.eml` files (max 5 MB each, up to 20,000 normalized characters per request) or paste raw WhatsApp, email, or Slack threads.
- **Client-side OCR** (`pdfjs-dist` + `tesseract.js`) for scanned or image-based PDFs when text extraction yields no embedded text.
- Preserves speaker, timestamp, and page attribution across `SourceSegment` cards in the split-screen viewer.
- Detects **cross-message contradictions** (e.g., Message 1 asks for a 3-page site while Message 3 adds a 10-page catalog with checkout, including mixed-language / Hinglish contradiction handling).
- Pure-Python parsers (`pypdf`, `python-docx`, HTML/EML stripping) with clear HTTP 400/422 errors for unsupported, encrypted, oversized, trivial, or corrupt files.

### 2. Interactive Conflict Resolution & Scope Lock *(Round 3 Improvement 2)*
- Guided **5-step workspace** (`StepJourneyBar`): Input → Review & Proof Trail → Resolve Open Items → Boundaries & Diff → Client Approve & Export.
- Dedicated **Resolve Open Items** drawer with progress counter, full client reply paste (plus 1-click sample replies), and **inline answer boxes** on every P0/P1 question card.
- `POST /api/resolve` re-verifies every resolution quote word-for-word against the client's reply via `backend/app/verifier.py` before proposing a side-by-side Accept/Reject diff.
- Tracks a per-field **Change History Log**, supports **Scope Creep Check** (`ScopeCreepModal` / `ScopeCreepAnalyzer`), **Change Orders** (`ChangeOrderModal`), and **Boundaries diff view** (`BoundariesStepView`).
- Protects unresolved items with a **Scope Lock** warning modal requiring explicit acknowledgment of Open Assumptions, plus **SHA-256 Hash Verification** (`HashVerifierModal`) for tamper-evident briefs.

### 3. Exportable Client-Ready Documents & Local Session History *(Round 3 Improvement 3)*
- **Export Hub** (`ExportHubModal`) supporting formatted **PDF** (isolated print view), **Markdown (`.md`)**, **HTML (`.html`)**, **Statement of Work / SOW** (`SowModal`), **Google Drive** export option, and **Client Approve** view (`ClientApproveView`).
- Every export includes the Scope Lock badge, Authorship tags (`Client-Stated`, `Builder-Added`, `To be confirmed`), Deliverables Checklist, Open Questions, and a full **Proof Trail Appendix**.
- **Opt-in** browser-only `localStorage` history (defaults to **OFF** for maximum privacy), auto-save/refresh recovery when enabled, named snapshots, side-by-side **Revision Diff**, quota-exceeded guards, and 1-click *Clear All Local History*.

### 4. Additional Enhancements & UX Polish
- **Multi-language UI (i18n):** English (`EN`), Hindi (`HI`), Marathi (`MR`), Kannada (`KN`), and Telugu (`TE`).
- **Liquid Glass UI & Theme Calibration:** Light/dark mode contrast calibration, decluttered topbar, interactive background, reduced-motion support, and `CommandPaletteModal`.
- **Categorized Sample Picker:** Expanded sample briefs including vague, conflicting, and prompt-injection test cases.
- **Additional Planning Tools:** `TimelineCalculatorModal`, `ScopeFlowMap`, and `BR-` IDs with Given/When/Then acceptance criteria.
- **Reliability & Privacy Guardrails:** Browser-side PII masking before network transmission (plus idempotent, indexed in-memory backend PII redaction for uploads), early `GET /api/health` wake-up ping, 6-second Render cold-start notice, 60-second client timeout, `AbortController` double-click protection, proxy-aware IP rate limiting (15 req/min), security headers, and HTTP 429 retry countdown banner.
- **Offline Mock Mode:** Full `BRIEFREADY_MOCK_MODE=true` offline parity across `/api/analyze`, `/api/analyze/upload`, and `/api/resolve` so anyone can run the entire app without an API key.

---

## Architecture Overview

```text
React 19 + Vite 6 + TypeScript + Tailwind CSS v4 (Frontend)
  │  • Optional client-side PII masking & OCR (pdfjs-dist / tesseract.js)
  │  • 5-step workspace, split-screen QuoteHighlighter, i18n, localStorage history
  ▼  HTTPS (JSON / Multipart)
FastAPI + Uvicorn + Pydantic v2 (Backend)
  │  • sanitizer.py / ingestor.py / pii_redactor.py  (input normalization, file/thread parsing, redaction)
  │  • extractor.py / resolver.py                    (Gemini Flash at temp=0.0, strict JSON schema, or Mock Mode)
  │  • verifier.py                                   (word-for-word quote check, exact offsets, quarantine of unverified claims)
  ▼
Verified JSON response (zero database persistence, zero message-body logging)
```

---

## Prerequisites

- **Node.js** 20+ and `npm`
- **Python** 3.11+ (3.12+ recommended)
- **Optional:** Google Gemini API key (not required when `BRIEFREADY_MOCK_MODE=true`)

---

## Local Setup (Clone & Run)

```powershell
git clone https://github.com/LHexagone/BriefReady.git
cd BriefReady
```

### 1. Backend (FastAPI + Python Quote Verifier)

```powershell
# Create virtual environment and install dependencies
python -m venv backend\.venv
backend\.venv\Scripts\pip.exe install -r backend\requirements.txt

# Copy environment template (defaults to BRIEFREADY_MOCK_MODE=true for zero-key runs)
Copy-Item backend\.env.example backend\.env

# Start FastAPI server on http://127.0.0.1:8000
Set-Location backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

**macOS / Linux:**
```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
cd backend && ./.venv/bin/uvicorn app.main:app --reload --port 8000
```

Environment options in `backend/.env`:
- **Zero-key Local Demo mode:** `BRIEFREADY_MOCK_MODE=true`
- **Live Gemini mode:** set `GEMINI_API_KEY=<your key>`, `GEMINI_MODEL=gemini-3.5-flash-lite`, and `BRIEFREADY_MOCK_MODE=false`.

### 2. Frontend (React 19 + Vite 6 + TypeScript + Tailwind CSS v4)

Open a second terminal from the repository root:

```powershell
Set-Location frontend
npm install
# Optional: set VITE_API_BASE_URL=http://127.0.0.1:8000 (Vite proxies /api/* automatically in dev)
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Running Tests & Production Build

### Backend Tests (`pytest`)
Run from inside `backend/` so `app` imports resolve cleanly:
```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest tests -v
```
Covers API validation, upload & EML/DOCX/WhatsApp parsing, PII redaction idempotency, rate limiting, security headers, resolution verification, exact/normalized quote offsets, hallucination quarantine, segment-aware attribution, calendar rollovers, and prompt-injection/Hinglish contradictions (**32 tests passing**).

### Frontend Tests (`vitest`) & Production Build
```powershell
Set-Location frontend
npm test -- --run
npm run build
```
Covers OCR, utilities, audit fixes, hybrid features, phase 1–3 workflows, cohesion, integration, strategy features, and Round 3 checks (**13 test files, 71 tests passing**).

---

## Deployment

- **Backend (Render):** Configured via [`render.yaml`](render.yaml) (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`). Set `GEMINI_API_KEY`, `ALLOWED_ORIGINS`, and `BRIEFREADY_MOCK_MODE=false` in the Render dashboard.
- **Frontend (Vercel):** Configured via [`frontend/vercel.json`](frontend/vercel.json). Set `VITE_API_BASE_URL` to the deployed Render backend URL.

---

## Project Structure

```text
BriefReady/
├── backend/
│   ├── app/
│   │   ├── config.py        # Pydantic settings & environment config
│   │   ├── main.py          # FastAPI routes, CORS, security headers, rate limiting
│   │   ├── schemas.py       # Strict Pydantic v2 request/response models
│   │   ├── ingestor.py      # PDF/DOCX/TXT/EML & WhatsApp/email thread parser
│   │   ├── sanitizer.py     # Input normalization & prompt-injection delimiters
│   │   ├── pii_redactor.py  # Idempotent, indexed in-memory PII redaction
│   │   ├── extractor.py     # Gemini Flash extraction + full mock fallback
│   │   ├── resolver.py      # Targeted client-reply resolution pass
│   │   └── verifier.py      # Word-for-word quote matcher & offset highlighter
│   ├── tests/               # 32 pytest unit & integration tests
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/      # 30+ modular UI components (workspace, modals, exporters)
│   │   ├── data/            # Categorized sample briefs
│   │   ├── hooks/           # Custom React state & API hooks
│   │   ├── i18n/            # EN / HI / MR / KN / TE translations
│   │   ├── types/           # TypeScript types matching backend schemas
│   │   └── utils/           # PII masking, export formatters, OCR helpers
│   ├── package.json
│   └── vite.config.ts
├── render.yaml              # Render deployment blueprint
└── README.md
```

---

## Team & Disclosures

- **Team:** Rakshith Naik, Likhith Raghunandan, Lochan C Gowda, Rohan Raja Prashanth (CodeWarriors India 2026)
- **External Model API:** Google Gemini Flash (`gemini-3.5-flash-lite`, configurable via `GEMINI_MODEL`), invoked server-side only with `temperature=0.0` and strict JSON schema enforcement.
- **Privacy Guarantee:** Zero database storage and zero server-side logging of client message or document bodies.
- **AI Assistance Disclosure:** Built with AI coding assistance alongside the BriefReady team.
