import type { Span } from '../types';
import { IBAN_LENGTHS, ibanValid, luhnValid } from './checksums';
import { digitsOnly, makeSpan } from './util';

const IBAN_CANDIDATE = /(?<![\p{L}\d])[A-Z]{2}\d{2}(?: ?[A-Z0-9]){10,30}/gu;

/**
 * Finds IBANs. The candidate is greedy, so it is cut to the length the country prescribes
 * before the mod 97 check. Unknown countries are tried from the longest length down.
 */
export function detectIbans(text: string): Span[] {
  const spans: Span[] = [];
  for (const m of text.matchAll(IBAN_CANDIDATE)) {
    const raw = m[0];
    const known = IBAN_LENGTHS[raw.slice(0, 2)];
    const lengths = known !== undefined ? [known] : Array.from({ length: 20 }, (_, i) => 34 - i);
    for (const len of lengths) {
      const end = endOffsetForChars(raw, len);
      if (end === -1) continue;
      const candidate = raw.slice(0, end);
      // The next character must not continue a word, or we cut in the middle of something.
      if (/[\p{L}\d]/u.test(text[m.index + end] ?? '')) continue;
      if (ibanValid(candidate)) {
        spans.push(makeSpan(text, m.index, m.index + end, 'IBAN'));
        break;
      }
    }
  }
  return spans;
}

/** Offset in `s` right after the n-th non space character, or -1 if there are fewer. */
function endOffsetForChars(s: string, n: number): number {
  let count = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== ' ') count++;
    if (count === n) return i + 1;
  }
  return -1;
}

const CARD_CANDIDATE = /(?<![\d-])\d(?:[ -]?\d){12,18}(?![\d])/g;

/** Checks issuer prefix and length for the card networks people actually paste. */
export function looksLikeCard(digits: string): boolean {
  const len = digits.length;
  const p2 = Number(digits.slice(0, 2));
  const p4 = Number(digits.slice(0, 4));
  let networkOk = false;
  if (digits.startsWith('4')) networkOk = len === 13 || len === 16 || len === 19;
  else if ((p2 >= 51 && p2 <= 55) || (p4 >= 2221 && p4 <= 2720)) networkOk = len === 16;
  else if (p2 === 34 || p2 === 37) networkOk = len === 15;
  else if (digits.startsWith('6011') || p2 === 65 || (p4 >= 6440 && p4 <= 6499)) networkOk = len >= 16 && len <= 19;
  else if (p2 === 35) networkOk = len >= 16 && len <= 19;
  else if (p2 === 36 || p2 === 30 || p2 === 38) networkOk = len === 14;
  return networkOk && luhnValid(digits);
}

export function detectCards(text: string): Span[] {
  const spans: Span[] = [];
  for (const m of text.matchAll(CARD_CANDIDATE)) {
    if (looksLikeCard(digitsOnly(m[0]))) spans.push(makeSpan(text, m.index, m.index + m[0].length, 'CARD'));
  }
  return spans;
}
