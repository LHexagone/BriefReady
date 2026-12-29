"""Step 3: Python quote verifier, exact/normalized offset mapper, segment attribution, and TBC locker."""

import datetime
import re
import unicodedata

from app.schemas import (
    AnalyzeResponse,
    AuditSummary,
    BriefField,
    BriefFieldUpdate,
    ClientQuestion,
    DeliverableItem,
    DeterministicCheck,
    DraftBrief,
    ExtractedRequirement,
    FeasibilityTension,
    FilteredClaim,
    PromotedDeliverable,
    RawBriefField,
    RawExtractionResult,
    RawResolutionResult,
    ResolutionDiff,
    ResolvedTension,
    ResolveRequest,
    ScopeCreepAlert,
    SourceSegment,
    VagueTerm,
    VerifiedQuote,
)

_CURRENCY_RE = re.compile(r"(₹|\$|€|£)\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(k|K)?")
_ISO_DATE_RE = re.compile(r"\b(20\d{2})-(\d{2})-(\d{2})\b")
_MONTH_MAP = {
    "jan": 1, "january": 1, "feb": 2, "february": 2, "mar": 3, "march": 3,
    "apr": 4, "april": 4, "may": 5, "jun": 6, "june": 6,
    "jul": 7, "july": 7, "aug": 8, "august": 8, "sep": 9, "sept": 9, "september": 9,
    "oct": 10, "october": 10, "nov": 11, "november": 11, "dec": 12, "december": 12,
}
_NAMED_DATE_RE = re.compile(
    r"\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|"
    r"Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)"
    r"\s+(\d{1,2})(?:st|nd|rd|th)?(?:,\s*(20\d{2}))?\b",
    re.IGNORECASE,
)
_FIXED_HOLIDAYS = {
    (1, 1): "New Year's Day",
    (1, 26): "Republic Day (IN)",
    (7, 4): "Independence Day (US)",
    (8, 15): "Independence Day (IN)",
    (10, 2): "Gandhi Jayanti (IN)",
    (12, 25): "Christmas Day",
}

_TECH_VENDORS = (
    "stripe",
    "razorpay",
    "paypal",
    "shopify",
    "wordpress",
    "webflow",
    "react",
    "next.js",
    "nextjs",
    "aws",
    "firebase",
    "supabase",
    "postgres",
    "postgresql",
    "mongodb",
    "hubspot",
    "salesforce",
    "twilio",
    "sendgrid",
)

_TECH_VENDOR_RE = re.compile(
    r"(?<![A-Za-z0-9])("
    + "|".join(re.escape(v) for v in _TECH_VENDORS)
    + r")(?![A-Za-z0-9])",
    re.IGNORECASE,
)

_TIMEFRAME_RE = re.compile(
    r"\b(\d+)\s+(?:business\s+)?(day|week|month)s?\b",
    re.IGNORECASE,
)

_MEASURABLE_BYPASS_RE = re.compile(
    r"(?:<\s*|under\s+|within\s+|at\s+least\s+)?\b\d+(?:\.\d+)?\s*(?:ms|s|sec|seconds?|%|px|kb|mb|fps)\b"
    r"|\b(?:aes-?256|tls\s*1\.[23]|wcag\s*2\.[012]|oauth\s*2|pci-?dss|gdpr|hipaa|soc\s*2|lcp|ttfb|lighthouse\s*\d+)\b",
    re.IGNORECASE,
)

_QUANTIFIABLE_VAGUE_TERMS = frozenset(
    {
        "fast",
        "quickly",
        "secure",
        "clean",
        "modern",
        "accessible",
        "scalable",
        "reliable",
        "responsive",
    }
)

_VAGUE_CHOICES_MAP: dict[str, list[str]] = {
    "modern": [
        "Match 2–3 reference sites provided by client",
        "Mobile-first responsive layout with Tailwind design tokens",
        "Light/dark mode toggle + subtle motion (< 200ms transitions)",
    ],
    "clean": [
        "Minimalist 1-column reading layout with 2 brand colors",
        "Max 3 primary actions per screen (no clutter)",
        "WCAG 2.1 AA contrast & consistent 8px spacing grid",
    ],
    "simple": [
        "1-page MVP landing flow only (no dashboard or login)",
        "Max 3 core pages; defer secondary flows to Phase 2",
        "Single-step form submission without multi-step wizard",
    ],
    "fast": [
        "LCP page load under 2.5 seconds on 4G mobile",
        "Lighthouse Performance score >= 90 on desktop & mobile",
        "API responses under 300ms p95 under normal traffic",
    ],
    "quickly": [
        "Launch MVP within 10 business days of final content receipt",
        "Soft launch on a fixed calendar date (confirm YYYY-MM-DD)",
        "Phased delivery: Phase 1 core in 2 weeks, extras in Phase 2",
    ],
    "asap": [
        "Fixed target date (YYYY-MM-DD) assuming content is ready",
        "Rush delivery window (7 days) with reduced MVP scope",
        "Standard timeline starting after kickoff deposit & assets",
    ],
    "soon": [
        "Within 2 weeks of final content sign-off",
        "By end of current calendar month",
        "Within 30 days with weekly milestone reviews",
    ],
    "nice": [
        "Follow existing brand kit (logo, fonts, hex colors)",
        "Adopt one approved template/UI kit with custom copy",
        "Include 1 custom design concept + 2 revision rounds",
    ],
    "affordable": [
        "Fixed MVP cap (e.g., $2,000–$3,500) with trimmed scope",
        "Time-and-materials with weekly budget ceiling & alerts",
        "Phased build starting with highest-ROI core deliverable",
    ],
    "user-friendly": [
        "First-time users complete core task in <= 3 clicks",
        "WCAG 2.1 AA keyboard navigation & form error messages",
        "Tested on latest Chrome, Safari, iOS, and Android",
    ],
    "professional": [
        "Corporate brand voice using approved copy & photography",
        "Formal stakeholder review sign-off before go-live",
        "Custom domain, SSL, and clean SEO meta tags included",
    ],
    "intuitive": [
        "Core flow requires zero onboarding tooltip or manual",
        "Guided empty states with 1 clear primary action",
        "Validated by 1–2 client walkthroughs prior to launch",
    ],
    "seamless": [
        "Single sign-on or zero-redirect embedded checkout",
        "Automated webhook sync with clear retry/error states",
        "End-to-end smoke tests covering happy & failure paths",
    ],
}


def _suggest_vague_choices(term: str) -> list[str]:
    key = (term or "").strip().lower()
    if key in _VAGUE_CHOICES_MAP:
        return list(_VAGUE_CHOICES_MAP[key])
    return [
        f"Provide 2–3 concrete examples defining \"{term}\"",
        f"Set a measurable target or acceptance threshold for \"{term}\"",
        f"Confirm standard baseline scope for \"{term}\" (extras as Phase 2)",
    ]


def _build_acceptance_criteria(label: str, status: str, quote: str | None) -> str:
    if status == "Confirmed" and quote:
        compact_quote = quote.strip().replace("\n", " ")
        return (
            f'Given the agreed scope, When "{label}" is delivered, '
            f'Then it satisfies the client-stated requirement ("{compact_quote}").'
        )
    return "Blocked on clarification — confirm exact scope before writing acceptance tests."

_STOP_WORDS = frozenset(
    {
        "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
        "will", "would", "could", "should", "have", "has", "had", "not", "but",
        "you", "your", "our", "they", "their", "them", "its", "can", "may", "all",
        "any", "into", "about", "only", "also", "more", "some", "such", "than",
        "then", "when", "what", "who", "how", "why", "need", "needs", "want",
        "wants", "like", "just", "make", "very", "been", "being", "over", "under",
        "first", "later", "new", "use", "using", "per", "etc",
    }
)

_SYNONYM_GROUPS: tuple[frozenset[str], ...] = (
    frozenset({"budget", "cost", "price", "pricing", "fee", "fees", "quote", "ceiling", "usd", "inr"}),
    frozenset({"launch", "deadline", "timeline", "date", "target", "deliver", "delivery", "ship", "milestone"}),
    frozenset({"copy", "copywriting", "content", "text", "photo", "photos", "image", "images", "asset", "assets", "logo"}),
    frozenset({"store", "shop", "ecommerce", "commerce", "checkout", "cart", "catalog", "product", "products", "booking"}),
    frozenset({"site", "website", "web", "page", "pages", "brochure", "landing", "portal", "app"}),
    frozenset({"modern", "clean", "simple", "design", "style", "look", "visual", "aesthetic", "nice", "minimal"}),
    frozenset({"revision", "revisions", "edit", "edits", "sign", "signoff", "approval", "done", "handoff", "testing"}),
    frozenset({"host", "hosting", "domain", "server", "deploy", "deployment", "dns"}),
    frozenset({"payment", "payments", "gateway", "processor", "billing", "invoice"}),
)


def _get_holiday_name(d: datetime.date) -> str | None:
    """Return a fixed or common floating holiday name for date ``d`` (pure Python)."""
    fixed = _FIXED_HOLIDAYS.get((d.month, d.day))
    if fixed:
        return fixed
    wd = d.weekday()
    if d.month == 1 and wd == 0 and 15 <= d.day <= 21:
        return "MLK Jr. Day (US)"
    if d.month == 2 and wd == 0 and 15 <= d.day <= 21:
        return "Presidents' Day (US)"
    if d.month == 5 and wd == 0 and d.day <= 7:
        return "Early May Bank Holiday (UK)"
    if d.month == 5 and wd == 0 and d.day >= 25:
        return "Memorial Day (US) / Spring Bank Holiday (UK)"
    if d.month == 8 and wd == 0 and d.day >= 25:
        return "Summer Bank Holiday (UK)"
    if d.month == 9 and wd == 0 and d.day <= 7:
        return "Labor Day (US)"
    if d.month == 11 and wd == 3 and 22 <= d.day <= 28:
        return "Thanksgiving Day (US)"
    return None


def _extract_currency_values(text: str) -> set[tuple[str, float]]:
    values: set[tuple[str, float]] = set()
    for m in _CURRENCY_RE.finditer(text):
        sym = m.group(1)
        num_str = m.group(2).replace(",", "")
        mult = 1000.0 if m.group(3) else 1.0
        try:
            values.add((sym, float(num_str) * mult))
        except ValueError:
            continue
    return values


def _extract_timeframes(text: str) -> set[tuple[int, str]]:
    frames: set[tuple[int, str]] = set()
    for m in _TIMEFRAME_RE.finditer(text):
        try:
            frames.add((int(m.group(1)), m.group(2).lower()))
        except ValueError:
            continue
    return frames


_CONTENT_TOKEN_RE = re.compile(r"[a-z0-9]{3,}")
_CLAUSE_BREAK_RE = re.compile(r"[.;\n]")


class _SourceFacts:
    """Pre-extracted vendors, currency figures, and timeframes for a source corpus."""

    def __init__(self, source_text: str) -> None:
        self.vendors = {m.group(1).lower() for m in _TECH_VENDOR_RE.finditer(source_text)}
        self.currency = _extract_currency_values(source_text)
        self.timeframes = _extract_timeframes(source_text)


class _TextSearchIndex:
    """Caches lowercased and normalized representations of a source text."""

    def __init__(self, text: str) -> None:
        self.text = text
        self.lower_text = text.lower()
        self._norm_cache: tuple[str, list[int]] | None = None

    @property
    def normalized(self) -> tuple[str, list[int]]:
        if self._norm_cache is None:
            self._norm_cache = _normalize_with_map(self.text)
        return self._norm_cache

    def find_quote(self, quote: str) -> tuple[int, int] | None:
        if not quote or not quote.strip():
            return None
        candidate = quote.strip()
        pos = self.text.find(candidate)
        if pos != -1:
            return pos, pos + len(candidate)
        lower_cand = candidate.lower()
        if len(self.lower_text) == len(self.text) and len(lower_cand) == len(candidate):
            pos = self.lower_text.find(lower_cand)
            if pos != -1:
                return pos, pos + len(candidate)
        norm_text, index_map = self.normalized
        norm_cand, _ = _normalize_with_map(candidate)
        if not norm_cand:
            return None
        pos = norm_text.find(norm_cand)
        if pos == -1:
            return None
        return index_map[pos], index_map[pos + len(norm_cand) - 1] + 1


def detect_fabricated_specifics(
    claim_text: str,
    source_text: str,
    *,
    _facts: _SourceFacts | None = None,
) -> list[str]:
    """Detect concrete vendors/stacks, currency figures, or timeframes in ``claim_text``
    that do not appear anywhere in ``source_text``."""
    if not claim_text or not source_text:
        return []
    lower_claim = claim_text.lower()
    if "(demo mode" in lower_claim:
        return []

    facts = _facts or _SourceFacts(source_text)
    fabricated: list[str] = []
    seen: set[str] = set()

    # 1. Vendors / tech stacks
    source_vendors = facts.vendors
    for m in _TECH_VENDOR_RE.finditer(claim_text):
        raw_vendor = m.group(1)
        key = raw_vendor.lower()
        # Treat next.js and nextjs as equivalent
        equiv_present = key in source_vendors or (
            key in {"next.js", "nextjs"} and bool(source_vendors & {"next.js", "nextjs"})
        )
        if not equiv_present and key not in seen:
            seen.add(key)
            fabricated.append(raw_vendor)

    # 2. Currency figures
    source_currency = facts.currency
    for m in _CURRENCY_RE.finditer(claim_text):
        sym = m.group(1)
        num_str = m.group(2).replace(",", "")
        mult = 1000.0 if m.group(3) else 1.0
        try:
            val = float(num_str) * mult
        except ValueError:
            continue
        if (sym, val) not in source_currency:
            raw_amt = m.group(0).strip()
            k = f"cur:{sym}{val}"
            if k not in seen:
                seen.add(k)
                fabricated.append(raw_amt)

    # 3. Numeric timeframes
    source_frames = facts.timeframes
    for m in _TIMEFRAME_RE.finditer(claim_text):
        pair = (int(m.group(1)), m.group(2).lower())
        if pair not in source_frames:
            raw_tf = m.group(0).strip()
            k = f"tf:{pair[0]}:{pair[1]}"
            if k not in seen:
                seen.add(k)
                fabricated.append(raw_tf)

    return fabricated


def _content_tokens(text: str) -> set[str]:
    return {
        tok
        for tok in _CONTENT_TOKEN_RE.findall(text.lower())
        if tok not in _STOP_WORDS
    }


def verify_semantic_support(claim_text: str, quote_text: str) -> bool:
    """Return False when a multi-word claim has zero token, stem, or synonym overlap
    with its supporting quote."""
    if not claim_text or not quote_text:
        return True
    if "(demo mode" in claim_text.lower():
        return True

    claim_tokens = _content_tokens(claim_text)
    quote_tokens = _content_tokens(quote_text)

    if len(claim_tokens) < 3 or len(quote_tokens) < 3:
        return True

    if claim_tokens & quote_tokens:
        return True

    claim_stems = {t[:4] for t in claim_tokens if len(t) >= 4}
    quote_stems = {t[:4] for t in quote_tokens if len(t) >= 4}
    if claim_stems & quote_stems:
        return True

    for group in _SYNONYM_GROUPS:
        if (claim_tokens & group) and (quote_tokens & group):
            return True

    return False


def run_deterministic_checks(
    text: str,
    today: datetime.date | None = None,
) -> list[DeterministicCheck]:
    """Run zero-hallucination pure-Python budget-math and calendar/holiday checks."""
    checks: list[DeterministicCheck] = []
    ref_today = today or datetime.date.today()

    # 1. Budget-math / conflicting currency amounts check
    seen_amounts: list[tuple[str, float, str]] = []
    seen_values: set[tuple[str, float]] = set()
    for m in _CURRENCY_RE.finditer(text):
        sym = m.group(1)
        num_str = m.group(2).replace(",", "")
        mult = 1000.0 if m.group(3) else 1.0
        try:
            val = float(num_str) * mult
        except ValueError:
            continue
        if (sym, val) not in seen_values:
            seen_values.add((sym, val))
            seen_amounts.append((sym, val, m.group(0).strip()))

    if len(seen_amounts) >= 2:
        by_currency: dict[str, list[tuple[float, str]]] = {}
        for sym, val, raw in seen_amounts:
            by_currency.setdefault(sym, []).append((val, raw))
        for sym, vals in by_currency.items():
            if len(vals) >= 2:
                summary = " vs ".join(r for _, r in vals[:4])
                checks.append(
                    DeterministicCheck(
                        id=f"det-budget-{len(checks) + 1}",
                        kind="budget_math",
                        severity="warning",
                        title=f"Multiple {sym} figures detected ({summary})",
                        detail=(
                            "Verify whether these amounts are conflicting total budgets or "
                            "separate line items that should sum to a confirmed total."
                        ),
                        quote=vals[0][1],
                    )
                )

    # 2. Calendar weekend & fixed/floating holiday check (rolling past dateless dates forward)
    checked_dates: set[tuple[int, int, int]] = set()
    found_dates: list[tuple[datetime.date, str]] = []
    for m in _ISO_DATE_RE.finditer(text):
        try:
            d = datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            if (d.year, d.month, d.day) not in checked_dates:
                checked_dates.add((d.year, d.month, d.day))
                found_dates.append((d, m.group(0)))
        except ValueError:
            continue
    for m in _NAMED_DATE_RE.finditer(text):
        month = _MONTH_MAP.get(m.group(1).lower())
        day = int(m.group(2))
        explicit_year = m.group(3)
        year = int(explicit_year) if explicit_year else ref_today.year
        if month:
            try:
                d = datetime.date(year, month, day)
                if not explicit_year and d < ref_today:
                    d = datetime.date(ref_today.year + 1, month, day)
                if (d.year, d.month, d.day) not in checked_dates:
                    checked_dates.add((d.year, d.month, d.day))
                    found_dates.append((d, m.group(0)))
            except ValueError:
                continue

    for d, raw_date in found_dates[:3]:
        hol = _get_holiday_name(d)
        if hol:
            checks.append(
                DeterministicCheck(
                    id=f"det-cal-{len(checks) + 1}",
                    kind="calendar",
                    severity="warning",
                    title=f"Target date falls on {hol} ({raw_date})",
                    detail="Confirm whether launch/delivery support is expected on this public holiday.",
                    quote=raw_date,
                )
            )
        elif d.weekday() >= 5:
            day_name = "Saturday" if d.weekday() == 5 else "Sunday"
            checks.append(
                DeterministicCheck(
                    id=f"det-cal-{len(checks) + 1}",
                    kind="calendar",
                    severity="warning",
                    title=f"Target date falls on a {day_name} ({raw_date})",
                    detail="Verify if weekend deployment or sign-off availability is confirmed.",
                    quote=raw_date,
                )
            )

    return checks

TBC = "To be confirmed"

_SMART_QUOTE_MAP = {
    "\u2018": "'",
    "\u2019": "'",
    "\u201c": '"',
    "\u201d": '"',
    "\u2013": "-",
    "\u2014": "-",
    "\u2026": "...",
    "\u00a0": " ",
}

_BRIEF_FIELD_LABELS: list[tuple[str, str]] = [
    ("project_title", "Project Title"),
    ("objective", "Objective"),
    ("confirmed_scope", "Confirmed Scope"),
    ("timeline", "Timeline"),
    ("constraints_and_budget", "Constraints & Budget"),
    ("content_and_responsibilities", "Content & Responsibilities"),
    ("definition_of_done", "Definition of Done"),
]

_BRIEF_FIELD_LABEL_MAP = dict(_BRIEF_FIELD_LABELS)


def _normalize_with_map(text: str) -> tuple[str, list[int]]:
    """Build a lowercase, whitespace-collapsed, smart-quote-normalized string
    together with a parallel index map back to original character offsets."""
    norm_chars: list[str] = []
    index_map: list[int] = []
    prev_was_space = True

    for idx, ch in enumerate(text):
        mapped = _SMART_QUOTE_MAP.get(ch, ch)
        mapped = unicodedata.normalize("NFKC", mapped)
        if mapped.isspace():
            if not prev_was_space:
                norm_chars.append(" ")
                index_map.append(idx)
                prev_was_space = True
            continue
        prev_was_space = False
        for sub_ch in mapped.lower():
            norm_chars.append(sub_ch)
            index_map.append(idx)

    while norm_chars and norm_chars[-1] == " ":
        norm_chars.pop()
        index_map.pop()

    return "".join(norm_chars), index_map


def find_quote_span(text: str, quote: str) -> tuple[int, int] | None:
    """Locate ``quote`` inside ``text`` and return ``(start_index, end_index)``.

    Strategy:
    1. Exact substring match.
    2. Case-insensitive exact match.
    3. Whitespace & smart-quote normalized match mapped back to original offsets.
    """
    if not quote or not quote.strip():
        return None

    candidate = quote.strip()

    # 1. Exact match
    pos = text.find(candidate)
    if pos != -1:
        return pos, pos + len(candidate)

    # 2. Case-insensitive exact match (only when .lower() preserves lengths)
    lower_text = text.lower()
    lower_cand = candidate.lower()
    if len(lower_text) == len(text) and len(lower_cand) == len(candidate):
        pos = lower_text.find(lower_cand)
        if pos != -1:
            return pos, pos + len(candidate)

    # 3. Normalized match with original index map
    norm_text, index_map = _normalize_with_map(text)
    norm_cand, _ = _normalize_with_map(candidate)
    if not norm_cand:
        return None

    pos = norm_text.find(norm_cand)
    if pos == -1:
        return None

    orig_start = index_map[pos]
    orig_end = index_map[pos + len(norm_cand) - 1] + 1
    return orig_start, orig_end


def find_quote_span_in_segments(
    text: str,
    quote: str,
    segments: list[SourceSegment],
    preferred_label: str | None = None,
) -> tuple[int, int] | None:
    """Locate ``quote`` preferring the segment matching ``preferred_label`` first,
    then falling back to full-corpus ``find_quote_span``."""
    if preferred_label and preferred_label.strip() and segments:
        needle = preferred_label.strip().lower()
        exact_matches = [s for s in segments if s.source_label.lower() == needle]
        candidates = exact_matches or [
            s
            for s in segments
            if needle in s.source_label.lower() or s.source_label.lower() in needle
        ]
        for seg in candidates:
            rel_span = find_quote_span(seg.text, quote)
            if rel_span is not None:
                return seg.char_offset_start + rel_span[0], seg.char_offset_start + rel_span[1]
    return find_quote_span(text, quote)


def _locate_segment(
    start: int,
    end: int,
    segments: list[SourceSegment],
) -> SourceSegment | None:
    """Find the ``SourceSegment`` owning the character span ``(start, end)``."""
    for seg in segments:
        if seg.char_offset_start <= start < seg.char_offset_end:
            return seg
    for seg in segments:
        if seg.char_offset_start < end and start < seg.char_offset_end:
            return seg
    return None


def _is_tbc(value: str) -> bool:
    stripped = (value or "").strip().lower()
    return stripped in {"", "to be confirmed", "tbc", "tbd", "none", "n/a", "unknown"}


def _check_claim_grounding(
    claim_text: str,
    quote_text: str,
    source_text: str,
    facts: _SourceFacts,
    *,
    category: str,
    semantic_reason: str,
    fabricated_prefix: str = "Fabricated specific(s) not present in source text",
    check_semantic: bool = True,
) -> FilteredClaim | None:
    """Return a FilteredClaim if ``claim_text`` fails fabrication or semantic-overlap checks."""
    fabricated = detect_fabricated_specifics(claim_text, source_text, _facts=facts)
    if fabricated:
        return FilteredClaim(
            category=category,
            claim=claim_text,
            reason=f"{fabricated_prefix}: {', '.join(fabricated)}.",
        )
    if check_semantic and not verify_semantic_support(claim_text, quote_text):
        return FilteredClaim(
            category=category,
            claim=claim_text,
            reason=semantic_reason,
        )
    return None


def _tbc_brief_field(key: str, label: str) -> BriefField:
    return BriefField(
        key=key,
        label=label,
        value=TBC,
        authorship=TBC,
        supporting_quotes=[],
        builder_notes="",
    )


def _tbc_deliverable(deliv_id: str, item_text: str) -> DeliverableItem:
    return DeliverableItem(
        id=deliv_id,
        item=item_text,
        status=TBC,
        quote=None,
        start_index=None,
        end_index=None,
        segment_id=None,
        source_label=None,
    )


def _find_quote_span_in_segments_cached(
    index: _TextSearchIndex,
    quote: str,
    segments: list[SourceSegment],
    preferred_label: str | None = None,
) -> tuple[int, int] | None:
    if preferred_label and preferred_label.strip() and segments:
        needle = preferred_label.strip().lower()
        exact_matches = [s for s in segments if s.source_label.lower() == needle]
        candidates = exact_matches or [
            s
            for s in segments
            if needle in s.source_label.lower() or s.source_label.lower() in needle
        ]
        for seg in candidates:
            rel_span = find_quote_span(seg.text, quote)
            if rel_span is not None:
                return seg.char_offset_start + rel_span[0], seg.char_offset_start + rel_span[1]
    return index.find_quote(quote)


def verify_extraction(
    normalized_text: str,
    raw: RawExtractionResult,
    segments: list[SourceSegment] | None = None,
    pii_redacted_server_side: bool = False,
) -> AnalyzeResponse:
    """Verify every extracted claim against ``normalized_text``.

    Unverified quotes are dropped and counted in ``filtered_claims_count``.
    Unsupported Draft Brief fields and Deliverables are locked to ``"To be confirmed"``.
    When ``segments`` are provided, each verified quote is attributed to its owning
    ``segment_id`` and ``source_label``.
    """
    seg_list = segments or []
    search_index = _TextSearchIndex(normalized_text)
    source_facts = _SourceFacts(normalized_text)
    lower_corpus = search_index.lower_text
    verified_quotes_count = 0
    filtered_claims_count = 0
    filtered_claims: list[FilteredClaim] = []

    # 1. Extracted Requirements
    verified_requirements: list[ExtractedRequirement] = []
    for idx, req in enumerate(raw.extracted_requirements, start=1):
        if req.status == "Missing":
            verified_requirements.append(
                ExtractedRequirement(
                    id=f"req-{idx}",
                    type=req.type,
                    status="Missing",
                    risk_type=req.risk_type,
                    summary=req.summary.strip(),
                    quote=None,
                    start_index=None,
                    end_index=None,
                    segment_id=None,
                    source_label=None,
                )
            )
            continue

        span = _find_quote_span_in_segments_cached(
            search_index,
            req.quote or "",
            seg_list,
            preferred_label=req.source_label,
        )
        if span is None:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category="Requirement",
                    claim=req.summary.strip(),
                    reason="Supporting quote not found verbatim in source text.",
                )
            )
            continue

        start, end = span
        quote_text = normalized_text[start:end]
        summary_text = req.summary.strip()

        rejection = _check_claim_grounding(
            summary_text,
            quote_text,
            normalized_text,
            source_facts,
            category="Requirement",
            semantic_reason="Summary lacks semantic overlap with its cited quote.",
        )
        if rejection is not None:
            filtered_claims_count += 1
            filtered_claims.append(rejection)
            continue

        seg = _locate_segment(start, end, seg_list)
        verified_quotes_count += 1
        verified_requirements.append(
            ExtractedRequirement(
                id=f"req-{idx}",
                type=req.type,
                status=req.status,
                risk_type=req.risk_type,
                summary=summary_text,
                quote=quote_text,
                start_index=start,
                end_index=end,
                segment_id=seg.segment_id if seg else None,
                source_label=seg.source_label if seg else None,
            )
        )

    # 2. Vague Terms
    verified_vague: list[VagueTerm] = []
    for idx, vt in enumerate(raw.vague_terms, start=1):
        span = _find_quote_span_in_segments_cached(
            search_index,
            vt.surrounding_phrase,
            seg_list,
            preferred_label=vt.source_label,
        )
        if span is None:
            span = _find_quote_span_in_segments_cached(
                search_index,
                vt.term,
                seg_list,
                preferred_label=vt.source_label,
            )
        if span is None:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category="Vague Term",
                    claim=vt.term.strip(),
                    reason="Phrase not found verbatim in source text.",
                )
            )
            continue

        start, end = span
        seg = _locate_segment(start, end, seg_list)
        term_lower = vt.term.strip().lower()
        last_and = lower_corpus.rfind(" and ", 0, start) if len(lower_corpus) == len(normalized_text) else normalized_text[:start].lower().rfind(" and ")
        clause_start = max(
            normalized_text.rfind(".", 0, start) + 1,
            normalized_text.rfind(";", 0, start) + 1,
            normalized_text.rfind("\n", 0, start) + 1,
            last_and + 5 if last_and != -1 else 0,
            max(0, start - 20),
        )
        clause_end = min(
            len(normalized_text),
            end + 35,
        )
        next_break = _CLAUSE_BREAK_RE.search(normalized_text[end:clause_end])
        if next_break:
            clause_end = end + next_break.start()
        local_window = normalized_text[clause_start:clause_end]
        if term_lower in _QUANTIFIABLE_VAGUE_TERMS and _MEASURABLE_BYPASS_RE.search(local_window):
            # Already quantified with measurable/technical criteria — skip false positive
            continue

        verified_quotes_count += 1
        verified_vague.append(
            VagueTerm(
                id=f"vague-{idx}",
                term=vt.term.strip(),
                surrounding_phrase=normalized_text[start:end],
                start_index=start,
                end_index=end,
                clarification_note=vt.clarification_note.strip(),
                risk_type=vt.risk_type,
                segment_id=seg.segment_id if seg else None,
                source_label=seg.source_label if seg else None,
                suggested_choices=_suggest_vague_choices(vt.term),
            )
        )

    # 3. Feasibility Tensions (both quotes must verify)
    verified_tensions: list[FeasibilityTension] = []
    for idx, t in enumerate(raw.feasibility_tensions, start=1):
        span_a = _find_quote_span_in_segments_cached(
            search_index,
            t.quote_a,
            seg_list,
            preferred_label=t.source_label_a,
        )
        span_b = _find_quote_span_in_segments_cached(
            search_index,
            t.quote_b,
            seg_list,
            preferred_label=t.source_label_b,
        )
        if span_a is None or span_b is None:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category="Tension",
                    claim=t.title.strip(),
                    reason="One or both contradiction quotes were not found verbatim in source text.",
                )
            )
            continue

        sa, ea = span_a
        sb, eb = span_b
        seg_a = _locate_segment(sa, ea, seg_list)
        seg_b = _locate_segment(sb, eb, seg_list)
        is_cross = bool(seg_a and seg_b and seg_a.segment_id != seg_b.segment_id)
        verified_quotes_count += 2
        verified_tensions.append(
            FeasibilityTension(
                id=f"tension-{idx}",
                title=t.title.strip(),
                description=t.description.strip(),
                risk_type=t.risk_type,
                quote_a=normalized_text[sa:ea],
                start_a=sa,
                end_a=ea,
                quote_b=normalized_text[sb:eb],
                start_b=sb,
                end_b=eb,
                segment_id_a=seg_a.segment_id if seg_a else None,
                source_label_a=seg_a.source_label if seg_a else None,
                segment_id_b=seg_b.segment_id if seg_b else None,
                source_label_b=seg_b.source_label if seg_b else None,
                is_cross_message=is_cross,
            )
        )

    # 4. Draft Brief (7 standard fields, strict grounding)
    brief_fields: dict[str, BriefField] = {}
    for key, label in _BRIEF_FIELD_LABELS:
        raw_field: RawBriefField = getattr(raw.draft_brief, key)
        valid_quotes: list[VerifiedQuote] = []
        for q in raw_field.supporting_quotes:
            span = search_index.find_quote(q)
            if span is None:
                filtered_claims_count += 1
                filtered_claims.append(
                    FilteredClaim(
                        category=f"Brief ({label})",
                        claim=q.strip() or label,
                        reason="Supporting quote not found verbatim in source text.",
                    )
                )
                continue
            s, e = span
            seg = _locate_segment(s, e, seg_list)
            valid_quotes.append(
                VerifiedQuote(
                    quote=normalized_text[s:e],
                    start_index=s,
                    end_index=e,
                    segment_id=seg.segment_id if seg else None,
                    source_label=seg.source_label if seg else None,
                )
            )

        if valid_quotes and not _is_tbc(raw_field.value):
            field_val = raw_field.value.strip()
            combined_quotes = " ".join(q.quote for q in valid_quotes)
            rejection = _check_claim_grounding(
                field_val,
                combined_quotes,
                normalized_text,
                source_facts,
                category=f"Brief ({label})",
                semantic_reason="Draft brief value lacks semantic overlap with its supporting quotes.",
                check_semantic=key != "project_title",
            )
            if rejection is not None:
                filtered_claims_count += 1
                filtered_claims.append(rejection)
                brief_fields[key] = _tbc_brief_field(key, label)
            else:
                verified_quotes_count += len(valid_quotes)
                brief_fields[key] = BriefField(
                    key=key,
                    label=label,
                    value=field_val,
                    authorship="Client-Stated",
                    supporting_quotes=valid_quotes,
                    builder_notes="",
                )
        else:
            if not _is_tbc(raw_field.value) and not valid_quotes:
                filtered_claims_count += 1
                filtered_claims.append(
                    FilteredClaim(
                        category=f"Brief ({label})",
                        claim=raw_field.value.strip(),
                        reason="Draft brief value lacked a verified supporting quote and was locked to To be confirmed.",
                    )
                )
            brief_fields[key] = _tbc_brief_field(key, label)

    draft_brief = DraftBrief(**brief_fields)

    # 5. Deliverables Checklist
    verified_deliverables: list[DeliverableItem] = []
    for idx, d in enumerate(raw.deliverables_checklist, start=1):
        deliv_id = f"deliv-{idx}"
        item_text = d.item.strip()
        if d.status == "Confirmed":
            span = search_index.find_quote(d.quote or "")
            if span is not None:
                s, e = span
                quote_text = normalized_text[s:e]
                rejection = _check_claim_grounding(
                    item_text,
                    quote_text,
                    normalized_text,
                    source_facts,
                    category="Deliverable",
                    semantic_reason="Deliverable item lacks semantic overlap with its cited quote.",
                )
                if rejection is not None:
                    filtered_claims_count += 1
                    filtered_claims.append(rejection)
                    verified_deliverables.append(_tbc_deliverable(deliv_id, item_text))
                else:
                    seg = _locate_segment(s, e, seg_list)
                    verified_quotes_count += 1
                    verified_deliverables.append(
                        DeliverableItem(
                            id=deliv_id,
                            item=item_text,
                            status="Confirmed",
                            quote=quote_text,
                            start_index=s,
                            end_index=e,
                            segment_id=seg.segment_id if seg else None,
                            source_label=seg.source_label if seg else None,
                        )
                    )
            else:
                filtered_claims_count += 1
                filtered_claims.append(
                    FilteredClaim(
                        category="Deliverable",
                        claim=item_text,
                        reason="Deliverable quote not found verbatim in source text; downgraded to To be confirmed.",
                    )
                )
                verified_deliverables.append(_tbc_deliverable(deliv_id, item_text))
        else:
            verified_deliverables.append(_tbc_deliverable(deliv_id, item_text))

    # 6. Assign stable BR-XXX IDs and Given/When/Then acceptance criteria
    br_counter = 1
    for d in verified_deliverables:
        d.br_id = f"BR-{br_counter:03d}"
        d.acceptance_criteria = _build_acceptance_criteria(d.item, d.status, d.quote)
        br_counter += 1
    for req_item in verified_requirements:
        req_item.br_id = f"BR-{br_counter:03d}"
        req_item.acceptance_criteria = _build_acceptance_criteria(
            req_item.summary,
            req_item.status,
            req_item.quote,
        )
        br_counter += 1

    # 7. Client Questions (cap at 7, P0 before P1)
    sorted_questions = sorted(
        raw.client_questions,
        key=lambda q: 0 if q.priority == "P0" else 1,
    )[:7]
    verified_questions = [
        ClientQuestion(
            id=f"q-{idx}",
            priority=q.priority,
            question=q.question.strip(),
            reason=q.reason.strip(),
            risk_type=q.risk_type,
        )
        for idx, q in enumerate(sorted_questions, start=1)
    ]

    # 8. Audit Summary
    audit_summary = AuditSummary(
        input_char_count=len(normalized_text),
        verified_quotes_count=verified_quotes_count,
        filtered_claims_count=filtered_claims_count,
    )

    return AnalyzeResponse(
        normalized_text=normalized_text,
        audit_summary=audit_summary,
        extracted_requirements=verified_requirements,
        vague_terms=verified_vague,
        feasibility_tensions=verified_tensions,
        draft_brief=draft_brief,
        deliverables_checklist=verified_deliverables,
        client_questions=verified_questions,
        segments=seg_list,
        pii_redacted_server_side=pii_redacted_server_side,
        filtered_claims=filtered_claims,
        deterministic_checks=run_deterministic_checks(normalized_text),
    )


def verify_resolution(
    reply_corpus: str,
    reply_segments: list[SourceSegment],
    req: ResolveRequest,
    raw: RawResolutionResult,
) -> ResolutionDiff:
    """Verify every proposed resolution quote word-for-word against ``reply_corpus``.

    Unverified claims are dropped and counted in ``filtered_claims_count``.
    ``builder_notes`` on existing brief fields are never silently overwritten.
    """
    reply_index = _TextSearchIndex(reply_corpus)
    reply_facts = _SourceFacts(reply_corpus)
    verified_quotes_count = 0
    filtered_claims_count = 0
    filtered_claims: list[FilteredClaim] = []

    tensions_by_id = {t.id: t for t in req.open_tensions}
    delivs_by_id = {d.id: d for d in req.deliverables}

    resolved_tensions: list[ResolvedTension] = []
    seen_tensions: set[str] = set()
    for rt in raw.resolved_tensions:
        target = tensions_by_id.get(rt.tension_id)
        if not target or rt.tension_id in seen_tensions:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category="Resolution (Tension)",
                    claim=rt.resolution_summary.strip() or rt.tension_id,
                    reason="Unknown or duplicate tension ID.",
                )
            )
            continue
        span = reply_index.find_quote(rt.quote)
        if span is None:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category="Resolution (Tension)",
                    claim=rt.resolution_summary.strip() or target.title,
                    reason="Resolution quote not found verbatim in client reply.",
                )
            )
            continue
        s, e = span
        quote_text = reply_corpus[s:e]
        summary_text = rt.resolution_summary.strip()
        rejection = _check_claim_grounding(
            summary_text,
            quote_text,
            reply_corpus,
            reply_facts,
            category="Resolution (Tension)",
            semantic_reason="Resolution summary lacks semantic overlap with cited reply quote.",
            fabricated_prefix="Fabricated specific(s) not present in client reply",
        )
        if rejection is not None:
            filtered_claims_count += 1
            filtered_claims.append(rejection)
            continue
        seg = _locate_segment(s, e, reply_segments)
        verified_quotes_count += 1
        seen_tensions.add(rt.tension_id)
        resolved_tensions.append(
            ResolvedTension(
                tension_id=target.id,
                title=target.title,
                resolution_summary=summary_text,
                verified_quote=VerifiedQuote(
                    quote=quote_text,
                    start_index=s,
                    end_index=e,
                    segment_id=seg.segment_id if seg else None,
                    source_label=seg.source_label if seg else f"Client Reply #{req.reply_round}",
                ),
            )
        )

    updated_fields: list[BriefFieldUpdate] = []
    seen_fields: set[str] = set()
    for fu in raw.updated_brief_fields:
        if fu.field_key not in _BRIEF_FIELD_LABEL_MAP or fu.field_key in seen_fields:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category="Resolution (Brief Field)",
                    claim=fu.proposed_value.strip() or fu.field_key,
                    reason="Unknown or duplicate brief field key.",
                )
            )
            continue
        if _is_tbc(fu.proposed_value):
            continue
        span = reply_index.find_quote(fu.quote)
        if span is None:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category=f"Resolution ({_BRIEF_FIELD_LABEL_MAP[fu.field_key]})",
                    claim=fu.proposed_value.strip(),
                    reason="Supporting quote not found verbatim in client reply.",
                )
            )
            continue
        s, e = span
        quote_text = reply_corpus[s:e]
        proposed_text = fu.proposed_value.strip()
        rejection = _check_claim_grounding(
            proposed_text,
            quote_text,
            reply_corpus,
            reply_facts,
            category=f"Resolution ({_BRIEF_FIELD_LABEL_MAP[fu.field_key]})",
            semantic_reason="Proposed field value lacks semantic overlap with cited reply quote.",
            fabricated_prefix="Fabricated specific(s) not present in client reply",
        )
        if rejection is not None:
            filtered_claims_count += 1
            filtered_claims.append(rejection)
            continue
        seg = _locate_segment(s, e, reply_segments)
        existing_field: BriefField = getattr(req.current_brief, fu.field_key)
        verified_quotes_count += 1
        seen_fields.add(fu.field_key)
        updated_fields.append(
            BriefFieldUpdate(
                field_key=fu.field_key,
                field_label=_BRIEF_FIELD_LABEL_MAP[fu.field_key],
                previous_value=existing_field.value,
                proposed_value=proposed_text,
                authorship="Client-Stated",
                verified_quote=VerifiedQuote(
                    quote=quote_text,
                    start_index=s,
                    end_index=e,
                    segment_id=seg.segment_id if seg else None,
                    source_label=seg.source_label if seg else f"Client Reply #{req.reply_round}",
                ),
                has_builder_notes=bool(existing_field.builder_notes.strip()),
            )
        )

    promoted_deliverables: list[PromotedDeliverable] = []
    seen_delivs: set[str] = set()
    for pd in raw.promoted_deliverables:
        target = delivs_by_id.get(pd.deliverable_id)
        if not target or target.status == "Confirmed" or pd.deliverable_id in seen_delivs:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category="Resolution (Deliverable)",
                    claim=pd.deliverable_id,
                    reason="Unknown, duplicate, or already confirmed deliverable ID.",
                )
            )
            continue
        span = reply_index.find_quote(pd.quote)
        if span is None:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category="Resolution (Deliverable)",
                    claim=target.item,
                    reason="Confirmation quote not found verbatim in client reply.",
                )
            )
            continue
        s, e = span
        seg = _locate_segment(s, e, reply_segments)
        verified_quotes_count += 1
        seen_delivs.add(pd.deliverable_id)
        promoted_deliverables.append(
            PromotedDeliverable(
                deliverable_id=target.id,
                item=target.item,
                previous_status=target.status,
                new_status="Confirmed",
                verified_quote=VerifiedQuote(
                    quote=reply_corpus[s:e],
                    start_index=s,
                    end_index=e,
                    segment_id=seg.segment_id if seg else None,
                    source_label=seg.source_label if seg else f"Client Reply #{req.reply_round}",
                ),
            )
        )

    scope_creep_alerts: list[ScopeCreepAlert] = []
    for idx, alert in enumerate(raw.scope_creep_alerts, start=1):
        span = reply_index.find_quote(alert.quote)
        if span is None:
            filtered_claims_count += 1
            filtered_claims.append(
                FilteredClaim(
                    category="Resolution (Scope Creep)",
                    claim=alert.summary.strip(),
                    reason="Scope-creep quote not found verbatim in client reply.",
                )
            )
            continue
        s, e = span
        seg = _locate_segment(s, e, reply_segments)
        verified_quotes_count += 1
        scope_creep_alerts.append(
            ScopeCreepAlert(
                id=f"creep-{idx}",
                summary=alert.summary.strip(),
                impact_type=alert.impact_type,
                verified_quote=VerifiedQuote(
                    quote=reply_corpus[s:e],
                    start_index=s,
                    end_index=e,
                    segment_id=seg.segment_id if seg else None,
                    source_label=seg.source_label if seg else f"Client Reply #{req.reply_round}",
                ),
                recommended_action=alert.recommended_action.strip(),
            )
        )

    # Compute still_open_items if LLM didn't populate any
    still_open = [item.strip() for item in raw.still_open_items if item.strip()]
    if not still_open:
        for t in req.open_tensions:
            if t.id not in seen_tensions:
                still_open.append(f"Tension: {t.title}")
        for key, label in _BRIEF_FIELD_LABELS:
            f: BriefField = getattr(req.current_brief, key)
            if f.authorship == TBC and key not in seen_fields:
                still_open.append(f"{label} (To be confirmed)")

    return ResolutionDiff(
        resolved_tensions=resolved_tensions,
        updated_brief_fields=updated_fields,
        promoted_deliverables=promoted_deliverables,
        scope_creep_alerts=scope_creep_alerts,
        still_open_items=still_open,
        verified_quotes_count=verified_quotes_count,
        filtered_claims_count=filtered_claims_count,
        filtered_claims=filtered_claims,
        reply_source_label=f"Client Reply #{req.reply_round}",
    )
