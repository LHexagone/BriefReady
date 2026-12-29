"""In-memory PII redaction mirroring frontend/src/utils/piiMasker.ts.

Applied to uploaded file contents before any upstream Gemini API call when
``mask_pii=true``. Never logs input or output text.
"""

import re

_EMAIL_REGEX = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")

_PHONE_REGEX = re.compile(
    r"(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{3}[\s.-])\d{3}[\s.-]?\d{4}(?!\w)"
)

_SAFE_TERMS = frozenset(
    {
        # Greetings & generic audiences
        "there", "team", "all", "everyone", "folks", "friend", "friends", "guys",
        "sir", "madam", "support", "sales", "hello", "hi", "hey", "dear",
        # Common website pages & deliverables
        "home", "menu", "catering", "about", "contact", "pricing", "blog",
        "services", "service", "portfolio", "gallery", "checkout", "login",
        "signup", "dashboard", "account", "settings", "careers", "faq", "shop",
        "store", "landing", "page", "pages", "website", "site", "app", "portal",
        "booking", "project", "brief", "draft", "quote", "budget", "launch",
        "design", "brand", "content", "copy", "logo", "domain", "hosting",
        # Roles & titles
        "owner", "founder", "ceo", "cto", "manager", "director", "admin",
        "developer", "designer", "client", "customer", "user", "users", "staff",
        # Common tools & tech
        "react", "vite", "next", "nextjs", "stripe", "wordpress", "shopify",
        "webflow", "figma", "whatsapp", "slack", "google", "apple", "ios",
        "android", "zoom", "notion", "jira", "paypal", "mailchimp", "hubspot",
        # Days, months, seasons
        "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
        "january", "february", "march", "april", "may", "june", "july", "august",
        "september", "october", "november", "december",
        "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec",
        "summer", "winter", "spring", "fall", "autumn",
        # Misc
        "northwind", "bakery", "asap", "mvp", "seo", "cms", "api", "redacted",
    }
)

_REGION_CODES = "|".join(
    [
        "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
        "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
        "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
        "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
        "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC",
        "ON", "BC", "QC", "AB", "UK", "UAE", "USA", "US", "India", "Canada",
        "Australia", "Germany", "France", "Singapore", "Japan",
        "Karnataka", "Maharashtra", "Tamil Nadu", "Delhi", "Telangana",
        "Kerala", "Gujarat", "Rajasthan", "Punjab", "West Bengal",
        "Uttar Pradesh", "Goa", "Andhra Pradesh",
    ]
)

_STREET_ADDRESS_REGEX = re.compile(
    r"\b\d{1,5}\s+(?:[A-Z][a-zA-Z0-9.'-]*\s+){1,3}"
    r"(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Ln|Lane|Dr|Drive|Way|Ct|Court|Pl|Place|Pkwy|Parkway|Hwy|Highway|Terrace|Square|Sq)\.?\b"
)

_CITY_REGION_REGEX = re.compile(
    rf"\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){{0,2}}),\s*(?:{_REGION_CODES})(?:\s+\d{{5,6}}(?:-\d{{4}})?)?\b"
)

_CONTEXT_LOCATION_REGEX = re.compile(
    r"\b(based in|located in|headquartered in|offices? in|shop in|store in|live in|living in|near)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b"
)

_HONORIFIC_NAME_REGEX = re.compile(
    r"\b(Mr\.?|Mrs\.?|Ms\.?|Miss|Dr\.?|Prof\.?)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b"
)

_GREETING_NAME_REGEX = re.compile(
    r"\b(Hi|Hey|Hello|Dear)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)(?=\s*[,!\n])"
)

_INTRO_NAME_REGEX = re.compile(
    r"\b(My name is|I'm|I am|This is|Ask for|From:|Attn:)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b"
)

_SIGNOFF_NAME_REGEX = re.compile(
    r"((?:^|\n)(?:Thanks so much|Many thanks|Thank you|Thanks|Best regards|Kind regards|Warm regards|Regards|Best|Cheers|Sincerely|Warmly|Talk soon)[,!. \t]*(?:\n[ \t]*)+)"
    r"([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})(?=\s*(?:$|\n|,))"
)
_NON_ALPHA_LOWER_RE = re.compile(r"[^a-z]")


def _contains_redacted(candidate: str) -> bool:
    return "REDACTED" in candidate


def _is_safe_phrase(candidate: str) -> bool:
    cleaned = candidate.strip()
    if not cleaned or _contains_redacted(cleaned):
        return True
    words = cleaned.split()
    return all(_NON_ALPHA_LOWER_RE.sub("", w.lower()) in _SAFE_TERMS for w in words)


def redact_pii(text: str) -> tuple[str, int]:
    """Redact emails, phone numbers, names, and locations in memory using indexed tokens.

    Returns ``(redacted_text, total_redactions_count)``. Strictly idempotent.
    """
    count = 0
    kind_maps: dict[str, dict[str, str]] = {
        "EMAIL": {},
        "PHONE": {},
        "LOCATION": {},
        "NAME": {},
    }

    def _get_token(label: str, original: str) -> str:
        key = original.strip() if label == "PHONE" else original.strip().lower()
        mapping = kind_maps[label]
        existing = mapping.get(key)
        if existing is not None:
            return existing
        token = f"[REDACTED {label} #{len(mapping) + 1}]"
        mapping[key] = token
        return token

    def _sub_email(m: re.Match[str]) -> str:
        nonlocal count
        count += 1
        return _get_token("EMAIL", m.group(0))

    def _sub_phone(m: re.Match[str]) -> str:
        nonlocal count
        count += 1
        return _get_token("PHONE", m.group(0))

    def _sub_street(m: re.Match[str]) -> str:
        nonlocal count
        match = m.group(0)
        if _contains_redacted(match):
            return match
        count += 1
        return _get_token("LOCATION", match)

    def _sub_city_region(m: re.Match[str]) -> str:
        nonlocal count
        match, city = m.group(0), m.group(1)
        if _contains_redacted(match) or _is_safe_phrase(city):
            return match
        count += 1
        return _get_token("LOCATION", match)

    def _sub_context_loc(m: re.Match[str]) -> str:
        nonlocal count
        prefix, place = m.group(1), m.group(2)
        if _contains_redacted(place) or _is_safe_phrase(place):
            return m.group(0)
        count += 1
        return f"{prefix} {_get_token('LOCATION', place)}"

    def _sub_prefix_name(m: re.Match[str]) -> str:
        nonlocal count
        prefix, name = m.group(1), m.group(2)
        if _contains_redacted(name) or _is_safe_phrase(name):
            return m.group(0)
        count += 1
        return f"{prefix} {_get_token('NAME', name)}"

    def _sub_signoff_name(m: re.Match[str]) -> str:
        nonlocal count
        prefix, name = m.group(1), m.group(2)
        if _contains_redacted(name) or _is_safe_phrase(name):
            return m.group(0)
        count += 1
        return f"{prefix}{_get_token('NAME', name)}"

    out = _EMAIL_REGEX.sub(_sub_email, text)
    out = _PHONE_REGEX.sub(_sub_phone, out)
    out = _STREET_ADDRESS_REGEX.sub(_sub_street, out)
    out = _CITY_REGION_REGEX.sub(_sub_city_region, out)
    out = _CONTEXT_LOCATION_REGEX.sub(_sub_context_loc, out)
    out = _HONORIFIC_NAME_REGEX.sub(_sub_prefix_name, out)
    out = _GREETING_NAME_REGEX.sub(_sub_prefix_name, out)
    out = _INTRO_NAME_REGEX.sub(_sub_prefix_name, out)
    out = _SIGNOFF_NAME_REGEX.sub(_sub_signoff_name, out)

    return out, count
