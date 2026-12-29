"""Unit tests for Improvement 1: multi-document ingestion, thread parsing, and PII redaction."""

import io
import zipfile

import pytest

try:
    from docx import Document
except ImportError:
    Document = None  # type: ignore[assignment]

from app.ingestor import (
    IngestionError,
    build_canonical_corpus,
    extract_docx_segments,
    extract_file_segments,
    parse_thread_segments,
)
from app.pii_redactor import redact_pii


def test_parse_whatsapp_thread_segments():
    thread = (
        "[14/04/26, 09:12] Maya (Client): We need a 3-page brochure site.\n"
        "[14/04/26, 09:20] Alex (Builder): Can you confirm checkout?\n"
        "[14/04/26, 11:05] Maya (Client): Actually add a 10-page product catalog with checkout."
    )
    segs = parse_thread_segments(thread)
    assert len(segs) == 3
    assert "Maya" in segs[0]["source_label"]
    assert segs[0]["timestamp_optional"] == "14/04/26, 09:12"
    canonical, source_segs, _ = build_canonical_corpus(segs, max_chars=25000)
    assert len(source_segs) == 3
    for s in source_segs:
        assert canonical[s.char_offset_start : s.char_offset_end] == s.text


def test_parse_email_and_chat_fallback():
    email = (
        "From: Maya <maya@example.com>\nNeed a 5-page website.\n\n"
        "On Tue, Apr 14, 2026 at 10:15 AM Alex wrote:\nPlease confirm budget."
    )
    segs = parse_thread_segments(email)
    assert len(segs) >= 2

    plain = "Just a single message with no thread markers."
    single = parse_thread_segments(plain)
    assert len(single) == 1
    assert single[0]["source_label"] == "Client Message"


def _build_sample_docx_bytes() -> bytes:
    buf = io.BytesIO()
    if Document is not None:
        doc = Document()
        doc.add_paragraph("Project brief for Acme Corp.")
        table = doc.add_table(rows=2, cols=2)
        table.cell(0, 0).text = "Scope"
        table.cell(0, 1).text = "5-page website"
        table.cell(1, 0).text = "Deadline"
        table.cell(1, 1).text = "June 30"
        doc.save(buf)
        return buf.getvalue()

    document_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        "<w:body>"
        "<w:p><w:r><w:t>Project brief for Acme Corp.</w:t></w:r></w:p>"
        "<w:tbl>"
        "<w:tr><w:tc><w:p><w:r><w:t>Scope</w:t></w:r></w:p></w:tc>"
        "<w:tc><w:p><w:r><w:t>5-page website</w:t></w:r></w:p></w:tc></w:tr>"
        "<w:tr><w:tc><w:p><w:r><w:t>Deadline</w:t></w:r></w:p></w:tc>"
        "<w:tc><w:p><w:r><w:t>June 30</w:t></w:r></w:p></w:tc></w:tr>"
        "</w:tbl>"
        "</w:body>"
        "</w:document>"
    )
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("word/document.xml", document_xml)
    return buf.getvalue()


def test_extract_docx_paragraphs_and_tables():
    segs = extract_docx_segments(_build_sample_docx_bytes(), "brief.docx")
    combined = "\n".join(s["text"] for s in segs)
    assert "Project brief for Acme Corp." in combined
    assert "5-page website" in combined
    assert "June 30" in combined


def test_invalid_files_rejected():
    with pytest.raises(IngestionError) as exc_ext:
        extract_file_segments("image.png", b"1234", max_file_bytes=5 * 1024 * 1024)
    assert exc_ext.value.status_code == 400

    with pytest.raises(IngestionError) as exc_empty:
        extract_file_segments("empty.txt", b"", max_file_bytes=5 * 1024 * 1024)
    assert exc_empty.value.status_code == 422

    with pytest.raises(IngestionError) as exc_big:
        extract_file_segments("big.txt", b"a" * 100, max_file_bytes=50)
    assert exc_big.value.status_code == 422

    with pytest.raises(IngestionError) as exc_pdf:
        extract_file_segments("corrupt.pdf", b"%PDF-not-a-real-pdf", max_file_bytes=5 * 1024 * 1024)
    assert exc_pdf.value.status_code == 422

    with pytest.raises(IngestionError) as exc_docx:
        extract_file_segments("corrupt.docx", b"not-a-zip-docx", max_file_bytes=5 * 1024 * 1024)
    assert exc_docx.value.status_code == 422


def test_pii_redactor_idempotent_and_preserves_project_terms():
    sample = (
        "Hi Sarah,\n"
        "Email maya@northwind.example or call 555-234-5678.\n"
        "We need a 5-page website before June 15 with a $2,500 budget."
    )
    redacted, count = redact_pii(sample)
    assert count >= 3
    assert "[REDACTED EMAIL #1]" in redacted
    assert "[REDACTED PHONE #1]" in redacted
    assert "5-page website" in redacted
    assert "$2,500" in redacted

    second, second_count = redact_pii(redacted)
    assert second == redacted
    assert second_count == 0


def test_extract_eml_html_strips_style_script_and_unescapes():
    from app.ingestor import extract_eml_segments

    eml = (
        b"From: Client <client@example.com>\r\n"
        b"Subject: HTML Brief\r\n"
        b"MIME-Version: 1.0\r\n"
        b"Content-Type: text/html; charset=utf-8\r\n\r\n"
        b"<html><head><style>body{color:red;}</style></head>"
        b"<body><script>alert(1)</script><p>Scope &amp; Timeline:&nbsp;Build site.</p></body></html>"
    )
    segs = extract_eml_segments(eml, "brief.eml")
    combined = "\n".join(s["text"] for s in segs)
    assert "color:red" not in combined
    assert "alert(1)" not in combined
    assert "Scope & Timeline:" in combined
    assert "Build site." in combined
