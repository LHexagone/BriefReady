export interface PiiReplacement {
  token: string;
  original: string;
  kind: 'email' | 'phone' | 'name' | 'location';
}

export interface MaskResult {
  maskedText: string;
  emailCount: number;
  phoneCount: number;
  nameCount: number;
  locationCount: number;
  replacements: PiiReplacement[];
}

const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

// Matches common international and local phone formats without touching plain years/prices
const PHONE_REGEX =
  /(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{3}[\s.-])\d{3}[\s.-]?\d{4}(?!\w)/g;

// Words that must NEVER be redacted as a person's name or location
const SAFE_TERMS = new Set([
  // Greetings & generic audiences
  'there', 'team', 'all', 'everyone', 'folks', 'friend', 'friends', 'guys',
  'sir', 'madam', 'support', 'sales', 'hello', 'hi', 'hey', 'dear',
  // Common website pages & deliverables
  'home', 'menu', 'catering', 'about', 'contact', 'pricing', 'blog',
  'services', 'service', 'portfolio', 'gallery', 'checkout', 'login',
  'signup', 'dashboard', 'account', 'settings', 'careers', 'faq', 'shop',
  'store', 'landing', 'page', 'pages', 'website', 'site', 'app', 'portal',
  'booking', 'project', 'brief', 'draft', 'quote', 'budget', 'launch',
  'design', 'brand', 'content', 'copy', 'logo', 'domain', 'hosting',
  // Roles & titles
  'owner', 'founder', 'ceo', 'cto', 'manager', 'director', 'admin',
  'developer', 'designer', 'client', 'customer', 'user', 'users', 'staff',
  // Common tools & tech
  'react', 'vite', 'next', 'nextjs', 'stripe', 'wordpress', 'shopify',
  'webflow', 'figma', 'whatsapp', 'slack', 'google', 'apple', 'ios',
  'android', 'zoom', 'notion', 'jira', 'paypal', 'mailchimp', 'hubspot',
  // Days, months, seasons
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december',
  'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec',
  'summer', 'winter', 'spring', 'fall', 'autumn',
  // Misc
  'northwind', 'bakery', 'asap', 'mvp', 'seo', 'cms', 'api', 'redacted',
]);

function isSafePhrase(candidate: string): boolean {
  const cleaned = candidate.trim();
  if (!cleaned || cleaned.includes('[REDACTED')) return true;
  const words = cleaned.split(/\s+/);
  return words.every((w) => SAFE_TERMS.has(w.toLowerCase().replace(/[^a-z]/g, '')));
}

function containsRedactedToken(candidate: string): boolean {
  return candidate.includes('[REDACTED') || candidate.includes('REDACTED');
}

// 1. Street addresses: "123 Main St", "450 Market Street", "742 Evergreen Terrace"
const STREET_ADDRESS_REGEX =
  /\b\d{1,5}\s+(?:[A-Z][a-zA-Z0-9.'-]*\s+){1,3}(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Ln|Lane|Dr|Drive|Way|Ct|Court|Pl|Place|Pkwy|Parkway|Hwy|Highway|Terrace|Square|Sq)\.?\b/g;

// 2. "City, ST" or "City, State/Country" (+ optional 5- or 6-digit postal/ZIP code)
const REGION_CODES = [
  // US states
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC',
  // Canadian provinces & common countries
  'ON', 'BC', 'QC', 'AB', 'UK', 'UAE', 'USA', 'US', 'India', 'Canada',
  'Australia', 'Germany', 'France', 'Singapore', 'Japan',
  // Major Indian states
  'Karnataka', 'Maharashtra', 'Tamil Nadu', 'Delhi', 'Telangana',
  'Kerala', 'Gujarat', 'Rajasthan', 'Punjab', 'West Bengal',
  'Uttar Pradesh', 'Goa', 'Andhra Pradesh',
].join('|');

const CITY_REGION_REGEX = new RegExp(
  `\\b([A-Z][a-z]+(?:\\s+[A-Z][a-z]+){0,2}),\\s*(?:${REGION_CODES})(?:\\s+\\d{5,6}(?:-\\d{4})?)?\\b`,
  'g',
);

// 3. Contextual location phrases: "based in Bengaluru", "located in London"
const CONTEXT_LOCATION_REGEX =
  /\b([Bb]ased in|[Ll]ocated in|[Hh]eadquartered in|[Oo]ffices? in|[Ss]hop in|[Ss]tore in|[Ll]ive in|[Ll]iving in|[Nn]ear)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b/g;

// 1. Honorifics: "Dr. Priya Nair", "Mr. John Smith"
const HONORIFIC_NAME_REGEX =
  /\b(Mr\.?|Mrs\.?|Ms\.?|Miss|Dr\.?|Prof\.?)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/g;

// 2. Greetings: "Hi Sarah,", "Hello John Doe!"
const GREETING_NAME_REGEX =
  /\b(Hi|Hey|Hello|Dear)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)(?=\s*[,!\n])/g;

// 3. Self-introductions & attributions: "My name is David Kim", "From: Maya Patel"
const INTRO_NAME_REGEX =
  /\b([Mm]y name is|I['’]m|I am|This is|Ask for|From:|Attn:)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b/g;

// 4. Sign-off / signature names on the line following "Thanks,", "Best,", "Regards,", etc.
const SIGNOFF_NAME_REGEX =
  /((?:^|\n)(?:Thanks so much|Many thanks|Thank you|Thanks|Best regards|Kind regards|Warm regards|Regards|Best|Cheers|Sincerely|Warmly|Talk soon)[,!.\s]*\n)([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})(?=\s*(?:$|\n|,))/g;

/**
 * Masks emails, phone numbers, people's names, and places/locations locally in the browser
 * before any text is displayed (when toggled on) or sent to the backend.
 * Designed to preserve important project details (deliverables, pages, dates, budgets).
 */
export function maskPII(input: string): MaskResult {
  let emailCount = 0;
  let phoneCount = 0;
  let nameCount = 0;
  let locationCount = 0;
  const replacements: PiiReplacement[] = [];

  const kindMaps: Record<PiiReplacement['kind'], Map<string, string>> = {
    email: new Map(),
    phone: new Map(),
    name: new Map(),
    location: new Map(),
  };
  const kindLabels: Record<PiiReplacement['kind'], string> = {
    email: 'EMAIL',
    phone: 'PHONE',
    name: 'NAME',
    location: 'LOCATION',
  };

  const getToken = (kind: PiiReplacement['kind'], original: string): string => {
    const key = kind === 'phone' ? original.trim() : original.trim().toLowerCase();
    const map = kindMaps[kind];
    const existing = map.get(key);
    if (existing) return existing;
    const token = `[REDACTED ${kindLabels[kind]} #${map.size + 1}]`;
    map.set(key, token);
    replacements.push({ token, original, kind });
    return token;
  };

  let text = input;

  // Emails
  text = text.replace(EMAIL_REGEX, (match) => {
    emailCount += 1;
    return getToken('email', match);
  });

  // Phones
  text = text.replace(PHONE_REGEX, (match) => {
    phoneCount += 1;
    return getToken('phone', match);
  });

  // Locations (street addresses -> City, ST ZIP -> contextual phrases)
  text = text.replace(STREET_ADDRESS_REGEX, (match) => {
    if (containsRedactedToken(match)) return match;
    locationCount += 1;
    return getToken('location', match);
  });

  text = text.replace(CITY_REGION_REGEX, (match, city: string) => {
    if (containsRedactedToken(match) || isSafePhrase(city)) return match;
    locationCount += 1;
    return getToken('location', match);
  });

  text = text.replace(CONTEXT_LOCATION_REGEX, (match, prefix: string, place: string) => {
    if (containsRedactedToken(place) || isSafePhrase(place)) return match;
    locationCount += 1;
    return `${prefix} ${getToken('location', place)}`;
  });

  // Names (honorifics -> greetings -> intros -> sign-offs)
  text = text.replace(HONORIFIC_NAME_REGEX, (match, prefix: string, name: string) => {
    if (containsRedactedToken(name) || isSafePhrase(name)) return match;
    nameCount += 1;
    return `${prefix} ${getToken('name', name)}`;
  });

  text = text.replace(GREETING_NAME_REGEX, (match, prefix: string, name: string) => {
    if (containsRedactedToken(name) || isSafePhrase(name)) return match;
    nameCount += 1;
    return `${prefix} ${getToken('name', name)}`;
  });

  text = text.replace(INTRO_NAME_REGEX, (match, prefix: string, name: string) => {
    if (containsRedactedToken(name) || isSafePhrase(name)) return match;
    nameCount += 1;
    return `${prefix} ${getToken('name', name)}`;
  });

  text = text.replace(SIGNOFF_NAME_REGEX, (match, prefix: string, name: string) => {
    if (containsRedactedToken(name) || isSafePhrase(name)) return match;
    nameCount += 1;
    return `${prefix}${getToken('name', name)}`;
  });

  return { maskedText: text, emailCount, phoneCount, nameCount, locationCount, replacements };
}

/**
 * Restores redacted PII tokens strictly in the browser using the in-memory replacement map
 * produced by `maskPII`. Supports exact indexed token lookup (`#1`, `#2`, ...) as well as
 * backward-compatible fallback for legacy unindexed `[REDACTED ...]` tokens.
 */
export function restorePII(text: string, replacements: PiiReplacement[]): string {
  if (!text || replacements.length === 0) return text;
  const byToken = new Map<string, string>();
  const firstByKind: Partial<Record<PiiReplacement['kind'], string>> = {};
  const legacyQueues: Record<string, string[]> = {};

  for (const r of replacements) {
    byToken.set(r.token, r.original);
    if (!firstByKind[r.kind]) {
      firstByKind[r.kind] = r.original;
    }
    if (!/#\d+\]$/.test(r.token)) {
      if (!legacyQueues[r.token]) legacyQueues[r.token] = [];
      legacyQueues[r.token].push(r.original);
    }
  }

  const labelToKind: Record<string, PiiReplacement['kind']> = {
    EMAIL: 'email',
    PHONE: 'phone',
    NAME: 'name',
    LOCATION: 'location',
  };

  // 1. Exact lookup for indexed tokens
  let restored = text.replace(
    /\[REDACTED (?:EMAIL|PHONE|NAME|LOCATION) #\d+\]/g,
    (token) => byToken.get(token) ?? token,
  );

  // 2. Backward-compatible fallback for legacy unindexed tokens
  restored = restored.replace(
    /\[REDACTED (EMAIL|PHONE|NAME|LOCATION)\]/g,
    (token, label: string) => {
      const q = legacyQueues[token];
      if (q && q.length > 0) {
        return q.length === 1 ? q[0] : (q.shift() ?? token);
      }
      const kind = labelToKind[label];
      return (kind && firstByKind[kind]) || token;
    },
  );

  return restored;
}
