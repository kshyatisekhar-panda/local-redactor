import { luhnValid } from './checksums';
import type { Span } from '../types';
import { keywordBefore, makeSpan } from './util';
import { looksLikePhone } from './contact';

export interface ParsedId {
  kind: 'personnummer' | 'samordningsnummer';
  /** The ten digits the checksum is computed over (YYMMDDNNNC). */
  digits10: string;
  /** True when the number is written with a separator or a century, which makes it far less likely to be something else. */
  explicit: boolean;
}

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function validDate(month: number, day: number, fullYear?: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  let max = DAYS_IN_MONTH[month - 1];
  if (month === 2 && fullYear !== undefined && !isLeap(fullYear)) max = 28;
  return day <= max;
}

/**
 * Parses a Swedish personal identity number or coordination number.
 * Accepted shapes: YYMMDD-NNNN, YYMMDD+NNNN, YYMMDDNNNN, YYYYMMDD-NNNN, YYYYMMDDNNNN.
 * Returns null when the date part is impossible or the Luhn check digit is wrong.
 */
export function parsePersonnummer(input: string): ParsedId | null {
  const m = /^(\d{2})?(\d{2})(\d{2})(\d{2})([-+])?(\d{4})$/.exec(input.trim());
  if (!m) return null;
  const [, century, yy, mm, dd, sep, serial] = m;
  if (century !== undefined && !['18', '19', '20'].includes(century)) return null;
  if (century !== undefined && sep === '+') return null;
  const month = Number(mm);
  let day = Number(dd);
  let kind: ParsedId['kind'] = 'personnummer';
  if (day > 60) {
    kind = 'samordningsnummer';
    day -= 60;
  }
  const fullYear = century !== undefined ? Number(century + yy) : undefined;
  if (!validDate(month, day, fullYear)) return null;
  const digits10 = yy + mm + dd + serial;
  if (!luhnValid(digits10)) return null;
  return { kind, digits10, explicit: century !== undefined || sep !== undefined };
}

/**
 * Parses a Swedish organisationsnummer (NNNNNN-NNNN, optionally prefixed with 16).
 * The third digit is always 2 or higher, which is what separates it from a personnummer.
 */
export function parseOrgnr(input: string): { digits10: string } | null {
  const m = /^(16)?(\d{6})-?(\d{4})$/.exec(input.trim());
  if (!m) return null;
  const digits10 = m[2] + m[3];
  if (Number(digits10[2]) < 2) return null;
  if (!luhnValid(digits10)) return null;
  return { digits10 };
}

const ID_CANDIDATE = /(?<![\d\w-])(?:\d{2})?\d{6}[-+]?\d{4}(?![\d\w-])/g;
const PNR_KEYWORDS = /(person(?:nummer|nr)|pnr|p-nr|personal (?:identity )?number|samordningsnummer|samordnings-?nr|id-?nummer|född|born|ssn|national id)/i;
const ORG_KEYWORDS = /(org(?:anisations)?[\s.-]*(?:nummer|nr)|org\.? ?no|company (?:reg(?:istration)?\.? )?(?:no|number)|corporate id|registration number)/i;

/** Finds personnummer, samordningsnummer and organisationsnummer in free text. */
export function detectSwedishIds(text: string): Span[] {
  const spans: Span[] = [];
  for (const m of text.matchAll(ID_CANDIDATE)) {
    const raw = m[0];
    const start = m.index;
    const end = start + raw.length;
    const pnr = parsePersonnummer(raw);
    if (pnr) {
      // A bare ten digit string such as 0701740612 is far more often a Swedish phone number,
      // unless a keyword right before it says otherwise.
      const bare = !pnr.explicit;
      if (bare && looksLikePhone(raw) && !keywordBefore(text, start, PNR_KEYWORDS, 40)) continue;
      spans.push(makeSpan(text, start, end, pnr.kind === 'personnummer' ? 'PERSONNUMMER' : 'SAMORDNINGSNUMMER', bare ? 0.9 : 1));
      continue;
    }
    const org = parseOrgnr(raw);
    if (org) {
      const hasHyphen = raw.includes('-');
      if (!hasHyphen && !keywordBefore(text, start, ORG_KEYWORDS, 40)) continue;
      spans.push(makeSpan(text, start, end, 'ORGNR', hasHyphen ? 1 : 0.9));
    }
  }
  return spans;
}
