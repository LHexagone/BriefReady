"""Improvement 1: Unified multi-document (.pdf, .docx, .txt) and thread ingestion service.

Normalizes pasted threads and uploaded files into ordered ``SourceSegment`` objects
with exact character offsets inside the concatenated canonical text.
Never logs client message or document contents.
"""

import html
import io
import re
import xml.etree.ElementTree as ET
import zipfile
from email import policy as email_policy
from email.parser import BytesParser
from pathlib import Path
from typing import Any

from app.config import settings
from app.pii_redactor import redact_pii
from app.sanitizer import normalize_newlines
from app.schemas import SourceSegment

SUPPORTED_EXTENSIONS = frozenset({".pdf", ".docx", ".txt", ".md", ".eml"})

# WhatsApp: "[12/04/26, 10:15] Maya:" or "12/04/2026, 10:15 AM - Maya:"
_WHATSAPP_RE = re.compile(
    r"^(?:\[?(\d{1,2}/\d{1,2}/\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\]?\s*(?:-\s*)?)"
    r"([^:\n]{1,40}):\s*(.*)$"
)

# Email reply separator: "On Tue, Apr 14, 2026 at 10:15 AM Maya <...> wrote:"
_EMAIL_ON_WROTE_RE = re.compile(r"^On\s+.+?\s+wrote:\s*$", re.IGNORECASE)
_EMAIL_FROM_RE = re.compile(r"^From:\s*(.+)$", re.IGNORECASE)

# Slack / generic chat prefix: "Client:" or "Maya Patel:"
_CHAT_SPEAKER_RE = re.compile(r"^([A-Z][A-Za-z0-9 .'\-]{0,28}):\s+(.*)$")
_NON_SPEAKER_LABELS = frozenset(
    {
        "http", "https", "note", "notes", "budget", "timeline", "deadline",
        "scope", "pages", "page", "subject", "to", "cc", "bcc", "date", "re",
        "fwd", "summary", "goal", "objective", "deliverables", "update",
    }
)


_HTML_STYLE_SCRIPT_RE = re.compile(
    r"<(style|script)\b[^>]*>.*?</\1>",
    re.IGNORECASE | re.DOTALL,
)
_HTML_TAG_RE = re.compile(r"<[^>]+>")
_MULTI_WHITESPACE_RE = re.compile(r"\s+")
_WORD_NS = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}


class IngestionError(ValueError):
    """Structured user-facing ingestion error with HTTP status code."""

    def __init__(self, message: str, status_code: int = 422) -> None:
        super().__init__(message)
        self.status_code = status_code


def _make_segment(
    *,
    source_label: str,
    text: str,
    speaker: str | None = None,
    timestamp_optional: str | None = None,
    page_number_optional: int | None = None,
) -> dict[str, Any]:
    return {
        "source_label": source_label,
        "speaker": speaker,
        "timestamp_optional": timestamp_optional,
        "page_number_optional": page_number_optional,
        "text": text,
    }


def _clean_speaker_label(raw: str) -> str:
    cleaned = raw.strip()
    if "<" in cleaned:
        cleaned = cleaned.split("<", 1)[0].strip()
    return cleaned.strip('"\'') or "Client"


def parse_thread_segments(text: str, source_prefix: str | None = None) -> list[dict[str, Any]]:
    """Detect WhatsApp, email reply chains, or Slack/chat speaker turns.

    Falls back cleanly to a single segment if no multi-message markers are found.
    """
    normalized = normalize_newlines(text).strip()
    if not normalized:
        return []

    lines = normalized.split("\n")

    # 1. WhatsApp thread detection
    whatsapp_hits: list[tuple[int, re.Match[str]]] = []
    for i, line in enumerate(lines):
        m = _WHATSAPP_RE.match(line.strip())
        if m:
            whatsapp_hits.append((i, m))
    if len(whatsapp_hits) >= 2:
        segments: list[dict[str, Any]] = []
        for idx, (start_line, first_match) in enumerate(whatsapp_hits):
            end_line = whatsapp_hits[idx + 1][0] if idx + 1 < len(whatsapp_hits) else len(lines)
            timestamp, speaker_raw, first_body = first_match.groups()
            speaker = _clean_speaker_label(speaker_raw)
            body_lines = [first_body] + lines[start_line + 1 : end_line]
            body = "\n".join(body_lines).strip()
            if not body:
                continue
            label_base = f"Message {len(segments) + 1} — {speaker}"
            source_label = f"{source_prefix} · {label_base}" if source_prefix else label_base
            segments.append(
                _make_segment(
                    source_label=source_label,
                    speaker=speaker,
                    timestamp_optional=timestamp.strip(),
                    text=body,
                )
            )
        if segments:
            return segments

    # 2. Email reply chain detection (From: or "On ... wrote:")
    email_boundaries: list[tuple[int, str | None]] = []
    for i, line in enumerate(lines):
        stripped = line.strip()
        from_match = _EMAIL_FROM_RE.match(stripped)
        if from_match:
            email_boundaries.append((i, _clean_speaker_label(from_match.group(1))))
        elif _EMAIL_ON_WROTE_RE.match(stripped):
            email_boundaries.append((i, "Reply"))

    if len(email_boundaries) >= 2 or (
        len(email_boundaries) == 1 and email_boundaries[0][0] > 0
    ):
        chunks: list[tuple[int, int, str | None]] = []
        first_start = email_boundaries[0][0]
        if first_start > 0:
            chunks.append((0, first_start, "Client"))
        for idx, (b_start, speaker) in enumerate(email_boundaries):
            b_end = email_boundaries[idx + 1][0] if idx + 1 < len(email_boundaries) else len(lines)
            chunks.append((b_start, b_end, speaker))

        segments = []
        for s_line, e_line, speaker in chunks:
            body = "\n".join(lines[s_line:e_line]).strip()
            if not body:
                continue
            who = speaker or "Client"
            label_base = f"Message {len(segments) + 1} — {who}"
            source_label = f"{source_prefix} · {label_base}" if source_prefix else label_base
            segments.append(
                _make_segment(
                    source_label=source_label,
                    speaker=who,
                    text=body,
                )
            )
        if len(segments) >= 2:
            return segments

    # 3. Slack / chat speaker prefixes ("Name: message")
    chat_hits: list[tuple[int, str, str]] = []
    for i, line in enumerate(lines):
        stripped = line.strip()
        m = _CHAT_SPEAKER_RE.match(stripped)
        if not m:
            continue
        candidate = m.group(1).strip()
        if candidate.lower() in _NON_SPEAKER_LABELS:
            continue
        if len(candidate.split()) > 3:
            continue
        chat_hits.append((i, candidate, m.group(2)))

    if len(chat_hits) >= 2:
        segments = []
        for idx, (start_line, speaker, first_body) in enumerate(chat_hits):
            end_line = chat_hits[idx + 1][0] if idx + 1 < len(chat_hits) else len(lines)
            body_lines = [first_body] + lines[start_line + 1 : end_line]
            body = "\n".join(body_lines).strip()
            if not body:
                continue
            label_base = f"Message {len(segments) + 1} — {speaker}"
            source_label = f"{source_prefix} · {label_base}" if source_prefix else label_base
            segments.append(
                _make_segment(
                    source_label=source_label,
                    speaker=speaker,
                    text=body,
                )
            )
        if len(segments) >= 2:
            return segments

    # Fallback: single segment
    return [_make_segment(source_label=source_prefix or "Client Message", text=normalized)]


def extract_pdf_segments(file_bytes: bytes, filename: str) -> list[dict[str, Any]]:
    """Extract text page-by-page from a PDF using pypdf."""
    from pypdf import PdfReader

    try:
        reader = PdfReader(io.BytesIO(file_bytes))
    except Exception as exc:
        raise IngestionError(
            f"Could not read '{filename}'. The PDF appears to be corrupted or malformed.",
            status_code=422,
        ) from exc

    if reader.is_encrypted:
        raise IngestionError(
            f"'{filename}' is password-protected or encrypted. Please upload an unlocked PDF or paste the text directly.",
            status_code=422,
        )

    segments: list[dict[str, Any]] = []
    extracted_chars = 0
    max_extracted_chars = settings.max_upload_chars * 2
    for page_idx, page in enumerate(reader.pages, start=1):
        try:
            page_text = normalize_newlines(page.extract_text() or "").strip()
        except Exception as exc:
            raise IngestionError(
                f"Could not extract text from page {page_idx} of '{filename}'.",
                status_code=422,
            ) from exc
        if page_text:
            extracted_chars += len(page_text)
            if extracted_chars > max_extracted_chars:
                raise IngestionError(
                    f"'{filename}' contains too much text to review (exceeds {settings.max_upload_chars:,} character limit).",
                    status_code=422,
                )
            segments.append(
                _make_segment(
                    source_label=f"{filename} — Page {page_idx}",
                    page_number_optional=page_idx,
                    text=page_text,
                )
            )

    if not segments:
        raise IngestionError(
            f"'{filename}' contains no extractable text (it may be a scanned image-only PDF). "
            "Please upload a text-based PDF or paste the text directly.",
            status_code=422,
        )

    return segments


def _extract_docx_parts_stdlib(file_bytes: bytes, filename: str) -> list[str]:
    """Fallback DOCX text extractor using stdlib zipfile + ElementTree when python-docx/lxml is unavailable."""
    try:
        with zipfile.ZipFile(io.BytesIO(file_bytes)) as zf:
            info = zf.getinfo("word/document.xml")
            if info.file_size > settings.max_file_size_bytes * 4:
                raise IngestionError(
                    f"'{filename}' is too large after decompression and cannot be processed safely.",
                    status_code=422,
                )
            xml_bytes = zf.read("word/document.xml")
        root = ET.fromstring(xml_bytes)
    except (zipfile.BadZipFile, KeyError, ET.ParseError, OSError) as exc:
        raise IngestionError(
            f"Could not read '{filename}'. The DOCX file appears to be corrupted or malformed.",
            status_code=422,
        ) from exc

    body = root.find("w:body", _WORD_NS)
    if body is None:
        return []

    def _paragraph_text(p_elem: ET.Element) -> str:
        return "".join(t.text or "" for t in p_elem.findall(".//w:t", _WORD_NS)).strip()

    parts: list[str] = []
    for child in body:
        if child.tag == f"{{{_WORD_NS['w']}}}p":
            txt = _paragraph_text(child)
            if txt:
                parts.append(txt)
        elif child.tag == f"{{{_WORD_NS['w']}}}tbl":
            for tr in child.findall("w:tr", _WORD_NS):
                cells: list[str] = []
                for tc in tr.findall("w:tc", _WORD_NS):
                    cell_text = "\n".join(
                        pt for pt in (_paragraph_text(p) for p in tc.findall("w:p", _WORD_NS)) if pt
                    ).strip()
                    if cell_text:
                        cells.append(cell_text)
                if cells:
                    parts.append(" | ".join(cells))
    return parts


def extract_docx_segments(file_bytes: bytes, filename: str) -> list[dict[str, Any]]:
    """Extract paragraphs and table rows from a DOCX document using python-docx (with stdlib fallback)."""
    parts: list[str] = []
    try:
        from docx import Document
    except ImportError:
        parts = _extract_docx_parts_stdlib(file_bytes, filename)
    else:
        try:
            doc = Document(io.BytesIO(file_bytes))
        except Exception as exc:
            raise IngestionError(
                f"Could not read '{filename}'. The DOCX file appears to be corrupted or malformed.",
                status_code=422,
            ) from exc

        for para in doc.paragraphs:
            t = para.text.strip()
            if t:
                parts.append(t)

        for table in doc.tables:
            for row in table.rows:
                cells = [c.text.strip() for c in row.cells if c.text.strip()]
                if cells:
                    parts.append(" | ".join(cells))

    combined = normalize_newlines("\n".join(parts)).strip()
    if not combined:
        raise IngestionError(
            f"'{filename}' contains no extractable text.",
            status_code=422,
        )

    return parse_thread_segments(combined, source_prefix=filename)


def extract_eml_segments(content: bytes, filename: str) -> list[dict[str, Any]]:
    """Parse an .eml email file using Python stdlib into attributed SourceSegments."""
    try:
        msg = BytesParser(policy=email_policy.default).parsebytes(content)
    except Exception as exc:
        raise IngestionError(
            f"Could not read email file '{filename}'. Please ensure it is a valid .eml file.",
            status_code=422,
        ) from exc

    sender = _clean_speaker_label(str(msg.get("From", "Client")))
    date_header = str(msg.get("Date", "")).strip() or None
    subject = str(msg.get("Subject", "")).strip()

    body = ""
    try:
        text_part = msg.get_body(preferencelist=("plain", "html"))
        if text_part is not None:
            raw_body = text_part.get_content()
            if isinstance(raw_body, bytes):
                raw_body = raw_body.decode("utf-8", errors="replace")
            if text_part.get_content_type() == "text/html":
                stripped_html = _HTML_STYLE_SCRIPT_RE.sub(" ", str(raw_body))
                body = _HTML_TAG_RE.sub(" ", stripped_html)
                body = html.unescape(body)
                body = _MULTI_WHITESPACE_RE.sub(" ", body).strip()
            else:
                body = normalize_newlines(str(raw_body)).strip()
    except Exception as exc:
        raise IngestionError(
            f"Could not decode email body in '{filename}'. Please ensure it is a valid .eml file.",
            status_code=422,
        ) from exc

    if not body:
        raise IngestionError(
            f"'{filename}' contains no readable email text.",
            status_code=422,
        )

    header_line = f"Subject: {subject}\n" if subject else ""
    parsed = parse_thread_segments(f"{header_line}{body}", source_prefix=filename)
    for seg in parsed:
        if not seg.get("speaker") or seg.get("speaker") == "Client":
            seg["speaker"] = sender
        if not seg.get("timestamp_optional") and date_header:
            seg["timestamp_optional"] = date_header
    return parsed


def extract_file_segments(
    filename: str,
    content: bytes,
    max_file_bytes: int,
) -> list[dict[str, Any]]:
    """Validate and extract text segments from a single uploaded file."""
    safe_name = Path(filename or "upload").name
    ext = Path(safe_name).suffix.lower()

    if ext not in SUPPORTED_EXTENSIONS:
        raise IngestionError(
            f"Unsupported file type '{ext or safe_name}'. Only .pdf, .docx, .txt, .md, and .eml files are supported.",
            status_code=400,
        )

    if len(content) == 0:
        raise IngestionError(
            f"'{safe_name}' is empty. Please upload a file containing text.",
            status_code=422,
        )

    if len(content) > max_file_bytes:
        limit_mb = max_file_bytes / (1024 * 1024)
        raise IngestionError(
            f"'{safe_name}' exceeds the {limit_mb:.0f} MB per-file size limit.",
            status_code=422,
        )

    if ext == ".pdf":
        return extract_pdf_segments(content, safe_name)
    if ext == ".docx":
        return extract_docx_segments(content, safe_name)
    if ext == ".eml":
        return extract_eml_segments(content, safe_name)

    try:
        decoded = content.decode("utf-8")
    except UnicodeDecodeError:
        decoded = content.decode("latin-1", errors="replace")

    segments = parse_thread_segments(decoded, source_prefix=safe_name)
    if not segments:
        raise IngestionError(
            f"'{safe_name}' contains no readable text.",
            status_code=422,
        )
    return segments


def build_canonical_corpus(
    raw_segments: list[dict[str, Any]],
    max_chars: int,
    mask_pii: bool = False,
) -> tuple[str, list[SourceSegment], bool]:
    """Build canonical concatenated text and exact ``SourceSegment`` offsets.

    Returns ``(canonical_text, source_segments, any_pii_redacted)``.
    """
    cleaned_segments: list[dict[str, Any]] = []
    total_redactions = 0

    for seg in raw_segments:
        text = normalize_newlines(str(seg.get("text", ""))).strip()
        if not text:
            continue
        if mask_pii:
            text, count = redact_pii(text)
            total_redactions += count
        cleaned_segments.append({**seg, "text": text})

    if not cleaned_segments:
        raise IngestionError(
            "Please paste a client message or upload a file with readable text before running the review.",
            status_code=422,
        )

    separator = "\n\n"
    canonical_parts: list[str] = []
    source_segments: list[SourceSegment] = []
    cursor = 0

    for idx, seg in enumerate(cleaned_segments, start=1):
        seg_text = seg["text"]
        if canonical_parts:
            cursor += len(separator)
        start = cursor
        end = start + len(seg_text)
        canonical_parts.append(seg_text)
        cursor = end

        source_segments.append(
            SourceSegment(
                segment_id=f"seg-{idx}",
                source_label=seg["source_label"],
                speaker=seg.get("speaker"),
                timestamp_optional=seg.get("timestamp_optional"),
                page_number_optional=seg.get("page_number_optional"),
                text=seg_text,
                char_offset_start=start,
                char_offset_end=end,
            )
        )

    canonical_text = separator.join(canonical_parts)
    if len(canonical_text) > max_chars:
        raise IngestionError(
            f"Combined text exceeds the maximum length of {max_chars:,} characters "
            f"(received {len(canonical_text):,}).",
            status_code=422,
        )

    return canonical_text, source_segments, total_redactions > 0
