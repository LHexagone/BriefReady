# Round 3 — The Final Product: Google Form Answers

**Form URL:** https://forms.gle/1pkdCQHFDAYFgNwp7  
**Direct Form Link:** https://docs.google.com/forms/d/e/1FAIpQLSdrMGbOuL_eGLPKHEQLcYfXLbU0xFWACVCaceHrSK9NQNWEUA/viewform  
**Note:** Test every link in an **Incognito / Private** window before submitting. Only the **Team Leader** submits this form once for the whole team.

---

### 1. Enter the name of the hackathon: *(Required — Multiple Choice)*
**Selection:**
```
CodeWarriors India 2026
```

---

## Your Team

### 2. Team Name *(Required — Short Answer)*
*(Fill in the exact team name you used in Rounds 1 & 2 and during payment.)*
```
[INSERT EXACT TEAM NAME FROM ROUNDS 1 & 2]
```

### 3. Team Leader — Full Name *(Required — Short Answer)*
```
[INSERT TEAM LEADER FULL NAME]
```

### 4. Team Leader — Email Address (Certificate will go in this mail) *(Required — Email)*
*(Use the exact same email you used in Rounds 1 and 2.)*
```
[INSERT TEAM LEADER EMAIL ADDRESS]
```

### 5. Team Members name, use comma between each name (The below names will be used in certificate) *(Required — Short Answer)*
```
Rakshith Naik, Likhith Raghunandan, Lochan C Gowda, Rohan Raja Prashanth
```

---

## Your Final Product

### 6. The final working project link *(Required — URL)*
```
[INSERT YOUR LIVE VERCEL FRONTEND URL — test in incognito first]
```

### 7. The final source-code repository *(Required — URL)*
```
https://github.com/LHexagone/BriefReady
```
*(Ensure the repository is **PUBLIC** and all final commits are pushed before submitting.)*

### 8. Google Drive link to your final product PDF *(Required — URL)*
```
[INSERT GOOGLE DRIVE LINK TO FINAL PDF — set sharing to "Anyone with the link" as Viewer]
```

---

## What You Built

### 9. The complete list of features *(Required — Paragraph, one per line)*
```text
Multi-document upload for up to 3 .pdf, .docx, .txt, or .eml files (max 5 MB each, up to 20,000 normalized characters per request)
Multi-message WhatsApp, email, and Slack thread parsing with preserved speaker, timestamp, and page attribution
Client-side OCR (pdfjs-dist + tesseract.js) for scanned or image-based PDFs when no embedded text is present
Cross-message contradiction detection (e.g., conflicting page counts, scope additions, or deadlines across separate messages, including Hinglish/mixed-language cases)
3-step accuracy and verification pipeline using Gemini Flash (temperature=0.0, strict JSON schema) followed by a custom Python word-for-word quote verifier (verifier.py)
Exact character-offset (start_index, end_index) click-to-highlight proof trail linking every claim, vague term, and tension card to the original source line
Authorship distinction tagging every item as Client-Stated, Builder-Added, or To be confirmed
Unsupported brief fields locked to "To be confirmed" to prevent AI hallucination or accidental promises
Feasibility-tension and risk detection (Scope Risk, Timeline Risk, Ownership Risk) plus vague-word flagging with surrounding context
Guided 5-step workspace (Input, Review & Proof Trail, Resolve Open Items, Boundaries & Diff, Client Approve & Export)
Dedicated Resolve Open Items drawer with progress counter, full client reply paste, 1-click sample replies, and inline answer boxes on every P0/P1 question card
Targeted POST /api/resolve re-verification pass that checks client reply quotes word-for-word and proposes side-by-side Accept/Reject diffs
Per-field Change History Log tracking updates between Client-Stated and Builder-Added edits
Scope Lock warning modal requiring explicit acknowledgment of unresolved Open Assumptions before final lock
Boundaries diff view comparing confirmed scope against excluded/out-of-scope items
Scope Creep Checker and Change Order generator for post-lock client additions
Deliverables checklist separating Confirmed (quote-backed) vs. To be confirmed items, with BR- IDs and Given/When/Then acceptance criteria
Up to 7 prioritized P0 (Must-Answer) and P1 (Good-to-Know) client follow-up questions with selective checkboxes and copy-ready templates
Export Hub with one-click client-side PDF (isolated print view), Markdown (.md), HTML (.html), Statement of Work (SOW), and Google Drive export options
Full Proof Trail Appendix included inside exported client-ready documents along with Scope Lock badge and authorship tags
SHA-256 Hash Verifier modal for tamper-evident brief verification
Client Approve view and Client Reply view for sharing final decisions clearly
Opt-in browser-only localStorage draft history (defaults to OFF for privacy), with auto-save/refresh recovery, named snapshots, side-by-side Revision Diff, quota-exceeded guards, and 1-click Clear All Local History
Timeline Calculator modal and visual Scope Flow Map
Command Palette modal (keyboard-accessible quick navigation)
Categorized sample brief picker including vague, conflicting, and prompt-injection test cases
Multi-language UI (i18n) supporting English (EN), Hindi (HI), Marathi (MR), Kannada (KN), and Telugu (TE)
Light and dark mode UI with Liquid Glass styling, calibrated contrast, and reduced-motion accessibility support
Browser-side PII masking before network transmission plus idempotent, indexed in-memory backend PII redaction for uploaded files
Proxy-aware IP rate limiting (15 req/min), strict CORS, security headers, oversized-body guards, and HTTP 429 retry countdown banner
Early GET /api/health wake-up ping, 6-second Render cold-start notice, 60-second client timeout, and AbortController double-click protection
Full offline mock mode (BRIEFREADY_MOCK_MODE=true) with parity across /api/analyze, /api/analyze/upload, and /api/resolve for zero-key local runs
```

### 10. Technical architecture and implementation summary *(Required — Paragraph)*
```text
BriefReady uses a decoupled, stateless, privacy-first frontend/backend architecture with zero database storage and zero server-side logging of client message or document bodies.

Frontend (React 19, Vite 6, TypeScript, Tailwind CSS v4, Lucide Icons, Vitest):
- Provides the 5-step workspace (StepJourneyBar), split-screen QuoteHighlighter, inline 7-field DraftBriefEditor, ResolutionDrawer, BoundariesStepView, ExportHubModal, ScopeCreepModal, ChangeOrderModal, SowModal, HashVerifierModal, HistoryDrawer, TimelineCalculatorModal, CommandPaletteModal, and ClientApproveView.
- Supports client-side OCR via pdfjs-dist and tesseract.js for scanned PDFs with no embedded text layer.
- Performs optional browser-side PII masking before any text leaves the browser.
- Manages opt-in local draft history, snapshots, and side-by-side revision diffs exclusively in browser localStorage (default OFF).
- Implements multi-language UI (EN, HI, MR, KN, TE) via frontend/src/i18n.
- Uses an early GET /api/health wake-up ping, AbortController double-click protection, 6-second Render cold-start notice, 60-second client timeout, and HTTP 429 retry countdown banner.

Backend (FastAPI, Uvicorn, Pydantic v2, pydantic-settings, google-genai, pypdf, python-docx):
- main.py exposes /api/health, /api/analyze, /api/analyze/upload, and /api/resolve with strict CORS, security headers, oversized-body guards, and proxy-aware in-memory IP rate limiting (15 requests/minute).
- ingestor.py extracts text from .pdf (pypdf), .docx (python-docx including paragraphs and tables), .txt, and .eml (HTML style/script stripping and unescaping) and parses pasted WhatsApp/email/chat threads into attributed SourceSegment objects preserving speaker, timestamp, and page numbers.
- sanitizer.py normalizes whitespace/line breaks, enforces character limits (up to 20,000 normalized characters), rejects trivial greetings/gibberish, and wraps untrusted client text in strict delimiter boundaries to resist prompt injection.
- pii_redactor.py runs idempotent, indexed in-memory PII redaction for uploaded files while preserving legitimate project terms.
- extractor.py and resolver.py call Google Gemini Flash (gemini-3.5-flash-lite, configurable via GEMINI_MODEL) server-side only at temperature=0.0 with strict Pydantic JSON schema enforcement. A complete BRIEFREADY_MOCK_MODE=true path mirrors all three endpoints offline without an API key.
- verifier.py is the core accuracy layer: it verifies every extracted quote and resolution quote word-for-word against the original normalized text (with smart-quote and whitespace normalization), computes exact (start_index, end_index) character spans, matches quotes segment-aware to avoid first-match misattribution, quarantines fabricated or unsupported claims into the Audit Summary counter, and locks unsupported fields to "To be confirmed."

Infrastructure & Deployment:
- Frontend deployed on Vercel (frontend/vercel.json).
- Backend deployed on Render (render.yaml) running uvicorn app.main:app.

Hardest Problem Solved:
Preventing LLM hallucination and quote misattribution across multi-message threads while keeping the system fast and stateless. When the same short phrase appears in multiple messages (e.g., "by Friday" or "3 pages"), naive substring matching highlights the wrong message. We solved this with segment-aware quote matching inside verifier.py combined with strict claim quarantine: any claim without a verbatim, segment-aligned match in the source text is dropped from confirmed fields, counted transparently in the Audit Summary, and kept locked as "To be confirmed."
```

### 11. Testing details *(Required — Paragraph)*
```text
We tested BriefReady across automated backend unit/integration tests, automated frontend tests, production build checks, and manual end-to-end verification of the main user journeys.

Backend Automated Testing (pytest — 32/32 tests passing in 2.38s):
Run from backend/ with `pytest tests -v`:
- test_api.py (12 tests): Health endpoint, TXT upload with PII redaction, vague and conflicting sample analysis, empty/oversized/trivial-greeting/gibberish input rejection (400/422), IP rate-limit enforcement at the 16th request (HTTP 429), proxy-aware rate-limit client isolation, forced fallback flag behavior, security headers, and oversized-body guards.
- test_ingestor.py (6 tests): WhatsApp thread segment parsing, email/chat fallback parsing, DOCX paragraph and table extraction, invalid/corrupt/unsupported file rejection, PII redactor idempotency preserving project terms, and EML HTML stripping/unescaping.
- test_resolve.py (3 tests): /api/resolve with pasted replies and inline answers, empty payload HTTP 422 rejection, and quote re-verification dropping unverified claims while preserving builder notes.
- test_verifier.py (11 tests): Exact quote span matching, smart-quote and whitespace normalization, unverified claim quarantine, 100% verified offsets across all 15 prompts in test_prompts.json, indexed PII redactor idempotency, calendar year rollover & floating holidays, fabricated-specifics quarantine, segment-aware quote matching avoiding first-match misattribution, measurable target bypass & vague word choices, BR- IDs with Given/When/Then acceptance criteria, and adversarial prompt-injection + Hinglish contradiction cases.

Frontend Automated Testing (Vitest — 13 test files, 71/71 tests passing):
- Covers OCR helpers (ocr.test.ts), utility functions (utils.test.ts), audit fixes (auditFixes.test.ts), hybrid features (hybridFeatures.test.ts), phase 1/2/3 workflows (phase1.test.ts, phase1Features.test.ts, phase2.test.ts, phase2Features.test.ts, phase3.test.ts), cohesion (cohesion.test.ts), integration (integration.test.ts), competitive strategy features (strategyFeatures.test.ts), and Round 3 end-to-end checks (round3.test.ts).

Manual & Edge-Case Testing:
- Verified empty input, trivial greetings, oversized inputs, bad file uploads, browser refresh (with localStorage history both OFF and ON), double-click submission protection (AbortController), Render cold-start notice, HTTP 429 retry banner, and full end-to-end flow across all 5 steps in both light and dark modes and multiple languages.

Known Imperfections / Honest Limitations:
- Render free-tier backend experiences a cold start after periods of inactivity (mitigated in the UI with an early /api/health ping and a 6-second cold-start notice).
- Rate limiting is in-memory per running backend instance and resets on restart.
- Heuristic vague-word/tension detection is strongest on English text (though core Hinglish contradictions are tested and handled).
- Scanned PDF OCR runs client-side in the browser via Tesseract.js, so very large or low-contrast scans take longer than native digital PDFs.
```

---

## The Three Improvements You Committed To

### 12. Improvement 1 — what you committed to, and what you delivered *(Required — Paragraph)*
```text
What we committed to at Round 2:
Multi-Document & Thread Ingestion (PDF / DOCX / Multi-Message Parsing) — allow users to upload client PDFs, Word documents, or pasted multi-message email/WhatsApp threads, extract text while preserving speaker and message attribution so every verified quote links back to both the exact wording and its source message/page, and catch contradictions across multiple messages.

What we delivered in Round 3:
- Implemented backend/app/ingestor.py and POST /api/analyze/upload supporting up to 3 uploaded files (.pdf via pypdf, .docx paragraphs & tables via python-docx, .txt, and .eml with HTML stripping), capped at 5 MB per file and up to 20,000 normalized characters total.
- Added client-side OCR (pdfjs-dist + tesseract.js) on the frontend so scanned/image-based PDFs without embedded text can still be ingested.
- Added WhatsApp, email, and chat thread parsing into structured SourceSegment cards preserving speaker, timestamp, and page attribution.
- Upgraded verifier.py to perform segment-aware quote matching so identical phrases across different messages map to the exact right SourceSegment and avoid misattribution.
- Added cross-message contradiction detection (including mixed-language Hinglish contradictions) and clear HTTP 400/422 errors for unsupported, encrypted, corrupt, or trivial files.
- Verified with unit and integration tests in backend/tests/test_ingestor.py, backend/tests/test_api.py, and backend/tests/test_verifier.py.
```

### 13. Improvement 2 — what you committed to, and what you delivered *(Required — Paragraph)*
```text
What we committed to at Round 2:
Interactive Conflict Resolution & Scope Lock Workflow — add a guided resolution panel for every Feasibility Tension and "To be confirmed" item, letting users paste a client's reply to re-run a targeted diff/verification pass that automatically updates resolved fields, promotes confirmed deliverables, and preserves a clear Client-Stated vs. Builder-Added change history before exporting a final scope-locked brief.

What we delivered in Round 3:
- Built the dedicated Resolve Open Items drawer (ResolutionDrawer.tsx) with a live progress counter, full client reply paste box (with 1-click sample client replies), and inline answer boxes on every P0/P1 question card.
- Implemented POST /api/resolve and backend/app/resolver.py to re-run targeted extraction on the client's reply and pass every proposed resolution quote through verifier.py word-for-word before surfacing a side-by-side Accept/Reject diff.
- Added a per-field Change History Log preserving Client-Stated vs. Builder-Added authorship across edits and resolutions.
- Added the Scope Lock warning modal (ScopeLockModal.tsx) that flags any remaining unresolved items and requires explicit acknowledgment of Open Assumptions before locking the brief.
- Extended the workflow with the Boundaries diff view (BoundariesStepView.tsx), Scope Creep Check (ScopeCreepModal.tsx), and Change Order generator (ChangeOrderModal.tsx) inside a guided 5-step workspace (StepJourneyBar.tsx).
- Verified with backend/tests/test_resolve.py and frontend phase2/phase3/integration tests.
```

### 14. Improvement 3 — what you committed to, and what you delivered *(Required — Paragraph)*
```text
What we committed to at Round 2:
Exportable Client-Ready Documents & Local Session History — add direct one-click export to formatted PDF and downloadable Markdown/HTML briefs with a full Proof Trail appendix, plus optional client-side-only (browser localStorage) draft history so freelancers can pause, resume, and compare brief revisions without storing any client data on a server.

What we delivered in Round 3:
- Built the Export Hub (ExportHubModal.tsx) providing one-click client-side exports to formatted PDF (isolated print view), downloadable Markdown (.md), HTML (.html), Statement of Work / SOW (SowModal.tsx), and Google Drive export support.
- Every exported document includes the Scope Lock badge, Authorship tags (Client-Stated, Builder-Added, To be confirmed), Deliverables Checklist, Open Questions, and a full Proof Trail Appendix linking claims back to exact source quotes.
- Implemented opt-in, browser-only localStorage draft history (HistoryDrawer.tsx) that defaults to OFF for maximum privacy, supports auto-save and refresh recovery when enabled, named snapshots, side-by-side Revision Diff, storage quota-exceeded guards, and 1-click Clear All Local History.
- Zero client data is ever stored in a backend database or logged server-side.
```

### 15. Anything else you improved after Round 2 *(Required — Paragraph)*
```text
Yes. Beyond the three committed improvements, we also shipped:
- Full multi-language UI (i18n) supporting English (EN), Hindi (HI), Marathi (MR), Kannada (KN), and Telugu (TE).
- Guided 5-step workspace navigation (StepJourneyBar) and a keyboard-accessible Command Palette (CommandPaletteModal).
- Liquid Glass UI polish with calibrated light and dark mode contrast, decluttered topbar, and reduced-motion accessibility styles.
- Categorized sample brief picker with expanded samples including vague, conflicting, and prompt-injection test cases.
- Client Approve view, Client Reply view, Scope Flow Map, Timeline Calculator modal, and SHA-256 Hash Verifier modal for tamper-evident briefs.
- BR- requirement IDs with Given/When/Then acceptance criteria in verification outputs.
- Proxy-aware IP rate limiting, security headers, oversized-body guards, AbortController double-click protection, Render cold-start notice, HTTP 429 retry countdown banner, and raised input limit to 20,000 characters.
- Complete offline mock mode parity across /api/analyze, /api/analyze/upload, and /api/resolve.
- Expanded automated test coverage (32 backend pytest tests + 71 frontend Vitest tests across 13 test files).
```

---

## Where It Goes Next

### 16. Product roadmap and future development plan *(Required — Paragraph)*
```text
Target Audience:
Freelance developers, designers, small agencies, and independent consultants who receive informal project scopes over WhatsApp, email, or Slack and lose time/money to ambiguous requirements and scope creep.

Planned Sequence:
1. Shared Rate Limiting & Production Observability (Near-term — 1 to 2 months): Move IP rate limiting from in-memory to Redis/Upstash so limits persist across restarts and multi-instance deployments. Add privacy-safe operational metrics (latency, verification drop rate, fallback rate) with zero logging of client message bodies.
2. Multilingual Extraction & Vague-Term Tuning (2 to 3 months): Expand the heuristic vague-word, timeline, and contradiction rules to match our existing 5-language UI (Hindi, Marathi, Kannada, Telugu) plus common code-mixed messaging styles (Hinglish, etc.) with dedicated native-speaker evaluation datasets.
3. Optional End-to-End Encrypted Share Links (3 to 4 months): Allow freelancers to send a client a read-only Scope Lock approval link where the brief is encrypted client-side in the browser (fragment key never sent to the server), so clients can click Approve or leave inline answers directly without exposing plaintext to any server.
4. Freelancer Workflow Integrations (4 to 6 months): Build lightweight optional connectors to import email/Slack threads directly and export locked SOWs into common invoicing/project tools (e.g., Notion, Linear, Stripe invoicing) once users opt in.
5. Team Workspaces & Domain Templates (6+ months): Add reusable brief templates for web dev, mobile apps, UI/UX, and marketing retainers, plus historical benchmark insights showing which vague phrases most commonly cause change orders.

What It Will Take:
Managed Redis for distributed rate limiting, multilingual prompt/eval test suites reviewed by native speakers, an encrypted static blob store for optional share links, and ongoing user testing with working freelancers to validate template ergonomics and client-approval conversion.
```

---

## Final Confirmation

### 17. Confirm before you submit *(Required — Checkboxes, tick ALL 6)*
- [ ] `I opened every link above in a private window and all of them worked`
- [ ] `The source-code repository is PUBLIC and all our final code is pushed to it`
- [ ] `The Drive link to the final PDF is set to "Anyone with the link" as Viewer`
- [ ] `The features I listed are working in the live product`
- [ ] `My answers about the three improvements are accurate and can be verified in the product`
- [ ] `Only the team leader has submitted this form, once, for our whole team`

### 18. Declaration *(Required — Checkbox)*
- [ ] `This product is our team’s own work, and I understand that plagiarised, misrepresented or unverifiable submissions will be disqualified.`
