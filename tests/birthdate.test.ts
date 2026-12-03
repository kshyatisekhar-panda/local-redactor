import { describe, expect, it } from 'vitest';
import { detectBirthdates } from '../src/core/rules/birthdate';
import { detectRules } from '../src/core/rules';
import { resolveOverlaps } from '../src/core/spans';

const found = (text: string) => detectBirthdates(text).map((s) => s.text);

describe('date of birth', () => {
  it.each([
    ['Johan är född 16 november 1990.', '16 november 1990'],
    ['Född: 1990-11-16', '1990-11-16'],
    ['Födelsedatum 16/11/1990', '16/11/1990'],
    ['född den 3:e maj 1985 i Malmö', '3:e maj 1985'],
    ['Hon föddes inte här, men född 1 jan. 2001.', '1 jan. 2001'],
    ['He was born on 16 November 1990.', '16 November 1990'],
    ['Born: November 16, 1990', 'November 16, 1990'],
    ['Date of birth: 16.11.1990', '16.11.1990'],
    ['DOB 11/16/1990', '11/16/1990'],
    ['D.O.B.: 1990-11-16', '1990-11-16'],
    ['born the 16th of November 1990', '16th of November 1990'],
    ['Birthday is 4 July 1976', '4 July 1976'],
  ])('finds the date in %j', (text, date) => {
    expect(found(text)).toEqual([date]);
  });

  it.each([
    'The meeting is on 16 November 1990.',
    'Faktura daterad 1990-11-16.',
    'She was born in Stockholm.',
    'Född i Göteborg, uppvuxen i Malmö.',
    'Deadline 16/11/2026 for the newborn ward report.',
    'Reborn 2020-01-01 as a new company.',
  ])('ignores %j', (text) => {
    expect(found(text)).toEqual([]);
  });

  it('hides only the date and keeps the keyword', () => {
    const [span] = detectBirthdates('Född: 1990-11-16');
    expect(span.type).toBe('BIRTHDATE');
    expect(span.start).toBe(6);
  });

  it('does not clash with a personnummer next to it', () => {
    const spans = resolveOverlaps(detectRules('Född 16 november 1990, personnummer 19901116-2964.'));
    expect(spans.map((s) => s.type).sort()).toEqual(['BIRTHDATE', 'PERSONNUMMER']);
  });
});
