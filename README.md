# BriefReady: Project Brief Review Tool

BriefReady is a standalone, privacy-first web application that turns informal, unclear client messages (WhatsApp texts, emails, Slack messages) into structured, editable project briefs **without guessing missing details**.

---

## Core Features

1. **Verified Proof Trail & Authorship Distinction**
   - Every extracted quote is verified word-for-word against the original pasted text by a custom Python matcher (`backend/app/verifier.py`).
   - Exact `(start_index, end_index)` offsets power click-to-highlight auto-scrolling in the split-screen viewer.
   - Unverified claims are dropped and counted in the Audit Summary; unsupported Draft Brief fields and Deliverables are locked to `"To be confirmed"`.
   - Inline edits and Builder Notes are visually tagged `Builder-Added`, keeping `Client-Stated` quotes intact and clickable.
2. **Feasibility-Tension & Risk Detection**
   - Flags vague words (`"modern"`, `"quickly"`, `"ASAP"`, `"simple"`, `"clean"`, etc.) and internal mismatches (e.g., conflicting launch vs. copy deadlines or complex scope + short deadline).
   - Tags every gap with a risk type: `Scope Risk`, `Timeline Risk`, or `Ownership Risk`.
3. **Browser-Side PII Masking & Copy-Ready Replies**
   - Optional local toggle replaces emails and phone numbers with `[REDACTED EMAIL]` and `[REDACTED PHONE]` before text leaves the browser.
   - One-click clipboard export for **Draft Brief** (Markdown / Plain Text) and checked **P0/P1 Client Questions** (Polite Email / Short Chat).

---

## Local Setup

### 1. Backend (FastAPI + Python Quote Verifier)

```powershell
# Create virtual environment with uv (Python 3.12 recommended)
uv venv --python 3.12 backend\.venv
uv pip install --python backend\.venv\Scripts\python.exe -r backend\requirements.txt

# Copy environment template
Copy-Item backend\.env.example backend\.env
```

In `backend/.env`:
- **Live Gemini mode**: set `GEMINI_API_KEY=<your key>` and `BRIEFREADY_MOCK_MODE=false`.
- **Local Demo mode (no API key required)**: set `BRIEFREADY_MOCK_MODE=true`.

Start the backend server:
```powershell
Set-Location backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 2. Frontend (React 19 + Vite + TypeScript + Tailwind CSS)

```powershell
Set-Location frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests to `http://127.0.0.1:8000` during local development.

---

## Running Tests

### Backend Tests (`pytest`)
```powershell
backend\.venv\Scripts\pytest.exe backend\tests -v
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
- **Backend Stack**: FastAPI, Uvicorn, Pydantic v2, pydantic-settings, `google-genai`, httpx, pytest.
- **External Model API**: Google Gemini Flash (`gemini-2.5-flash` configurable via `GEMINI_MODEL`), invoked server-side only with `temperature=0.0` and strict JSON schema enforcement.
- **Privacy Guarantee**: Client messages are processed strictly in memory per request with zero database persistence and zero logging of message bodies.
- **AI Assistance Disclosure**: Built with AI coding assistance alongside the BriefReady team's Round 1 Plan & Technical Writeup.
