import type { Span } from '../types';
import { digitsOnly, makeSpan } from './util';

const EMAIL = /(?<![\p{L}\d._%+-])[\p{L}\d._%+-]+@[\p{L}\d-]+(?:\.[\p{L}\d-]+)*\.\p{L}{2,}(?![\p{L}\d-])/gu;

export function detectEmails(text: string): Span[] {
  return [...text.matchAll(EMAIL)].map((m) => makeSpan(text, m.index, m.index + m[0].length, 'EMAIL'));
}

/**
 * Phone candidates: an optional + or 00 prefix, then digits with the separators people
 * actually type (space, hyphen, slash, dot, brackets). Validation happens afterwards.
 */
const PHONE_CANDIDATE = /(?<![\p{L}\d+\-./])(?:\+|00)?\(?\d[\d \-/().]{5,22}\d(?![\p{L}\d])/gu;

const DATE_LIKE = /^(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})$/;
const US_STYLE = /^(?:\+?1[ .-]?)?(?:\(\d{3}\)\s?|\d{3}[ .-])\d{3}[ .-]\d{4}$/;

/** Decides whether a candidate string really looks like a phone number. */
export function looksLikePhone(raw: string): boolean {
  const s = raw.trim();
  if (DATE_LIKE.test(s)) return false;
  const digits = digitsOnly(s);
  if (US_STYLE.test(s)) return digits.length === 10 || digits.length === 11;
  // Dots only appear in US style numbers in our target languages; anything else with dots is
  // far more likely to be a version, an amount or an IP address.
  if (s.includes('.')) return false;
  if (s.startsWith('+')) return digits.length >= 8 && digits.length <= 15;
  // After the 00 prefix comes a country code, and no country code starts with 0.
  if (s.startsWith('00')) return /^00[1-9]/.test(digits) && digits.length >= 10 && digits.length <= 16;
  if (s.startsWith('0') || s.startsWith('(0')) {
    // National Swedish (8 to 10 digits) and British (10 or 11 digits) numbers.
    if (digits.length < 8 || digits.length > 11) return false;
    // Require some structure, or a plain run that is a typical mobile number.
    if (/^0\d+$/.test(s)) return /^07\d{8}$/.test(s) || /^0\d{9,10}$/.test(s);
    return true;
  }
  return false;
}

export function detectPhones(text: string): Span[] {
  const spans: Span[] = [];
  for (const m of text.matchAll(PHONE_CANDIDATE)) {
    let raw = m[0];
    let start = m.index;
    // Trim a dangling opening bracket or separator that the greedy match picked up.
    while (raw.length && /[\s\-/(.]$/.test(raw)) raw = raw.slice(0, -1);
    // An unmatched closing bracket at the end belongs to the surrounding prose.
    if (raw.endsWith(')') && !raw.includes('(')) raw = raw.slice(0, -1);
    if (raw.startsWith('(') && !raw.slice(1).includes(')')) {
      raw = raw.slice(1);
      start += 1;
    }
    if (looksLikePhone(raw)) spans.push(makeSpan(text, start, start + raw.length, 'PHONE'));
  }
  return spans;
}

const IPV4 = /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?!\d|\.\d)/g;
const IPV6_CANDIDATE = /(?<![\p{L}\d:])[0-9A-Fa-f]{0,4}(?::[0-9A-Fa-f]{0,4}){2,7}(?![\p{L}\d:])/gu;

export function isIPv6(s: string): boolean {
  if (!s.includes(':')) return false;
  const halves = s.split('::');
  if (halves.length > 2) return false;
  const groups = halves.flatMap((h) => (h === '' ? [] : h.split(':')));
  if (!groups.every((g) => /^[0-9A-Fa-f]{1,4}$/.test(g))) return false;
  if (halves.length === 2) return groups.length < 8;
  return groups.length === 8;
}

export function detectIps(text: string): Span[] {
  const spans: Span[] = [];
  for (const m of text.matchAll(IPV4)) {
    const ok = m[0].split('.').every((o) => Number(o) <= 255 && !(o.length > 1 && o.startsWith('0')));
    if (ok) spans.push(makeSpan(text, m.index, m.index + m[0].length, 'IP'));
  }
  for (const m of text.matchAll(IPV6_CANDIDATE)) {
    if (isIPv6(m[0])) spans.push(makeSpan(text, m.index, m.index + m[0].length, 'IP'));
  }
  return spans;
}

const URL_CANDIDATE = /(?:https?:\/\/|www\.)[^\s<>"'\]]+|(?<![\p{L}\d.@])(?:linkedin\.com\/in|github\.com|facebook\.com|instagram\.com|x\.com|twitter\.com)\/[^\s<>"'\]]+/giu;

const PROFILE_HOSTS = /(?:^|\.)(?:linkedin\.com|facebook\.com|instagram\.com|twitter\.com|x\.com|github\.com|gitlab\.com|tiktok\.com|youtube\.com|medium\.com|threads\.net|mastodon\.social|calendly\.com)$/i;
const PERSONAL_QUERY = /[?&](?:e-?mail|user(?:name)?|uid|user_?id|customer(?:_?id)?|token|name|phone|pnr|personnummer|ssn|account)=/i;

/** URLs are only redacted when the path or query points at a person rather than a public page. */
export function isPersonalUrl(url: string): boolean {
  const withProto = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  let parsed: URL;
  try {
    parsed = new URL(withProto);
  } catch {
    return false;
  }
  const path = decodeURIComponent(parsed.pathname);
  if (PERSONAL_QUERY.test(parsed.search)) return true;
  if (path.includes('@') || /\/~[\w.-]+/.test(path)) return true;
  if (PROFILE_HOSTS.test(parsed.hostname)) {
    const first = path.split('/').filter(Boolean)[0];
    const generic = ['company', 'jobs', 'about', 'help', 'login', 'legal', 'features', 'pricing', 'explore', 'topics', 'watch', 'results'];
    return first !== undefined && !generic.includes(first.toLowerCase());
  }
  return false;
}

export function detectUrls(text: string): Span[] {
  const spans: Span[] = [];
  for (const m of text.matchAll(URL_CANDIDATE)) {
    let raw = m[0];
    while (/[.,;:!?)]$/.test(raw) && !(raw.endsWith(')') && raw.includes('('))) raw = raw.slice(0, -1);
    if (isPersonalUrl(raw)) spans.push(makeSpan(text, m.index, m.index + raw.length, 'URL'));
  }
  return spans;
}
