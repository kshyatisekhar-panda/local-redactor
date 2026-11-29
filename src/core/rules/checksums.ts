/**
 * Luhn (mod 10) check used by Swedish personnummer, samordningsnummer,
 * organisationsnummer and payment card numbers.
 * Accepts a string of digits only.
 */
export function luhnValid(digits: string): boolean {
  if (!/^\d+$/.test(digits) || digits.length < 2) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Computes the Luhn check digit for a string of digits (without the check digit). */
export function luhnCheckDigit(digits: string): number {
  for (let c = 0; c <= 9; c++) {
    if (luhnValid(digits + c)) return c;
  }
  throw new Error('unreachable');
}

/** ISO 13616 IBAN check: move the first four characters to the end, map letters to numbers, mod 97 must be 1. */
export function ibanValid(iban: string): boolean {
  const s = iban.replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(s)) return false;
  const expected = IBAN_LENGTHS[s.slice(0, 2)];
  if (expected !== undefined && s.length !== expected) return false;
  const rearranged = s.slice(4) + s.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const code = ch.charCodeAt(0);
    const value = code >= 65 ? String(code - 55) : ch;
    for (const digit of value) {
      remainder = (remainder * 10 + (digit.charCodeAt(0) - 48)) % 97;
    }
  }
  return remainder === 1;
}

/** IBAN lengths for the countries a Swedish or British user is most likely to meet. */
export const IBAN_LENGTHS: Record<string, number> = {
  AT: 20, BE: 16, CH: 21, CZ: 24, DE: 22, DK: 18, EE: 20, ES: 24, FI: 18, FO: 18,
  FR: 27, GB: 22, GL: 18, IE: 22, IS: 26, IT: 27, LT: 20, LU: 20, LV: 21, NL: 18,
  NO: 15, PL: 28, PT: 25, SE: 24,
};
