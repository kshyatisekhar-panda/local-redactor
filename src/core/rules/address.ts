import type { Span } from '../types';
import { makeSpan } from './util';

// Patterns are written as plain strings and compiled with the `u` flag, so `\p{L}` covers å, ä and ö.
// JavaScript's `\b` is ASCII only, which is why word edges use lookarounds instead.

/** Swedish street name endings: "Drottninggatan", "Sveavägen", "Lilla torget" and so on. */
const SV_SUFFIX =
  String.raw`(?:gatan|gata|vägen|väg|gränd|gränden|torget|torg|platsen|plan|allé|allén|backe|backen|stigen|stig|leden|kajen|stranden|strand|esplanaden|parken|liden|slingan|ringen|gången|promenaden|bron)`;
const SV_NAME = String.raw`(?:(?:Lilla|Stora|Gamla|Norra|Södra|Västra|Östra|Nya|Sankt|S:t)\s\p{L}*?${SV_SUFFIX}|[A-ZÅÄÖ]\p{L}*?${SV_SUFFIX})`;
const SV_CITY = String.raw`[A-ZÅÄÖ]\p{L}+(?:[ -][A-ZÅÄÖ]\p{L}+)?`;
const SV_POSTCODE = String.raw`(?:SE-?\s?)?[1-9]\d{2}\s?\d{2}`;

const SV_STREET = new RegExp(
  String.raw`(?<![\p{L}\d])${SV_NAME}\s\d{1,4}(?:\s?[A-Ha-h](?![\p{L}\d]))?` +
    String.raw`(?:,?\s(?:lgh|lägenhet)\.?\s?\d{4})?` +
    String.raw`(?:,?\s{1,2}${SV_POSTCODE}\s${SV_CITY})?`,
  'gu',
);

/** "Box 123, 111 22 Stockholm" */
const SV_BOX = new RegExp(String.raw`(?<![\p{L}\d])Box\s\d{1,5},?\s${SV_POSTCODE}\s${SV_CITY}`, 'gu');

const EN_SUFFIX = String.raw`(?:Street|Road|Avenue|Lane|Drive|Close|Way|Court|Place|Terrace|Crescent|Boulevard|Gardens|Square|Row|Mews|Grove|(?:St|Rd|Ave|Ln|Dr|Ct|Pl|Blvd)\.?)`;
const UK_POSTCODE = String.raw`[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}`;
const US_ZIP = String.raw`(?:[A-Z]{2}\s)?\d{5}(?:-\d{4})?`;

const EN_STREET = new RegExp(
  String.raw`(?<![\p{L}\d])(?:(?:Flat|Apt\.?|Apartment|Unit)\s\d{1,4}[A-Z]?,?\s)?\d{1,5}[A-Z]?\s(?:[A-Z][a-z]+\s){1,3}${EN_SUFFIX}(?![\p{L}])` +
    String.raw`(?:,\s[A-Z][a-z]+(?:\s[A-Z][a-z]+)?)?` +
    String.raw`(?:,?\s(?:${UK_POSTCODE}|${US_ZIP}))?(?![\p{L}\d])`,
  'gu',
);

/**
 * A standalone Swedish postcode, only in the written form "123 45" and only when a city name
 * follows on the same line. "12345" on its own is far too often an order or invoice number.
 */
const SV_POSTCODE_ALONE = new RegExp(String.raw`(?<![\p{L}\d#-])(?:SE-?\s?)?[1-9]\d{2} \d{2}(?= [A-ZÅÄÖ]\p{Ll})`, 'gu');
/** Or when a keyword names it. */
const POSTCODE_KEYWORD = new RegExp(
  String.raw`(?:postnummer|postnr|postal code|post code|postcode|zip)\s?:?\s?(${SV_POSTCODE}|${UK_POSTCODE})(?![\p{L}\d])`,
  'giu',
);

export function detectAddresses(text: string): Span[] {
  const spans: Span[] = [];
  for (const re of [SV_STREET, SV_BOX, EN_STREET]) {
    for (const m of text.matchAll(re)) {
      spans.push(makeSpan(text, m.index, m.index + m[0].length, 'ADDRESS'));
    }
  }
  return spans;
}

export function detectPostcodes(text: string): Span[] {
  const spans: Span[] = [];
  for (const m of text.matchAll(SV_POSTCODE_ALONE)) {
    spans.push(makeSpan(text, m.index, m.index + m[0].length, 'POSTCODE'));
  }
  for (const m of text.matchAll(POSTCODE_KEYWORD)) {
    const code = m[1];
    const start = m.index + m[0].lastIndexOf(code);
    spans.push(makeSpan(text, start, start + code.length, 'POSTCODE'));
  }
  return spans;
}
