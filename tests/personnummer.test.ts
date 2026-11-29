import { describe, expect, it } from 'vitest';
import { luhnCheckDigit, luhnValid } from '../src/core/rules/checksums';
import { detectSwedishIds, parseOrgnr, parsePersonnummer } from '../src/core/rules/personnummer';

/** Builds a number with a correct check digit, so date rules can be tested on their own. */
function withCheck(yymmdd: string, serial3: string): string {
  return `${yymmdd}-${serial3}${luhnCheckDigit(yymmdd + serial3)}`;
}

describe('Luhn', () => {
  it('accepts known valid numbers', () => {
    expect(luhnValid('79927398713')).toBe(true);
    expect(luhnValid('4111111111111111')).toBe(true);
    expect(luhnValid('8112189876')).toBe(true);
  });
  it('rejects a single changed digit', () => {
    expect(luhnValid('79927398710')).toBe(false);
    expect(luhnValid('8112189875')).toBe(false);
  });
  it('rejects input that is not only digits', () => {
    expect(luhnValid('811218-9876')).toBe(false);
    expect(luhnValid('')).toBe(false);
  });
  it('computes check digits', () => {
    expect(luhnCheckDigit('811218987')).toBe(6);
  });
});

describe('parsePersonnummer', () => {
  it('accepts every common way of writing the same number', () => {
    for (const s of ['811218-9876', '19811218-9876', '8112189876', '198112189876']) {
      expect(parsePersonnummer(s), s).toMatchObject({ kind: 'personnummer', digits10: '8112189876' });
    }
  });

  it('accepts Skatteverket test numbers', () => {
    expect(parsePersonnummer('19901116-2964')?.kind).toBe('personnummer');
    expect(parsePersonnummer('189001019802')?.kind).toBe('personnummer');
    expect(parsePersonnummer('200008162380')?.kind).toBe('personnummer');
  });

  it('rejects a wrong check digit', () => {
    expect(parsePersonnummer('811218-9877')).toBeNull();
    expect(parsePersonnummer('19811218-9870')).toBeNull();
  });

  it('accepts + for people aged 100 or more, but only in the short form', () => {
    expect(parsePersonnummer('811218+9876')?.kind).toBe('personnummer');
    expect(parsePersonnummer('19811218+9876')).toBeNull();
  });

  it('rejects impossible dates even when the checksum is right', () => {
    expect(parsePersonnummer(withCheck('811318', '987'))).toBeNull(); // month 13
    expect(parsePersonnummer(withCheck('810018', '987'))).toBeNull(); // month 0
    expect(parsePersonnummer(withCheck('811200', '987'))).toBeNull(); // day 0
    expect(parsePersonnummer(withCheck('811232', '987'))).toBeNull(); // day 32
    expect(parsePersonnummer(withCheck('810431', '987'))).toBeNull(); // 31 April
    expect(parsePersonnummer(withCheck('811245', '987'))).toBeNull(); // between 31 and 61
  });

  it('knows leap years when the century is written out', () => {
    const leap = withCheck('000229', '123');
    expect(parsePersonnummer('20' + leap)?.kind).toBe('personnummer'); // 2000 was a leap year
    expect(parsePersonnummer('19' + leap)).toBeNull(); // 1900 was not
    // Without a century we cannot know, so 29 February is allowed.
    expect(parsePersonnummer(leap)?.kind).toBe('personnummer');
  });

  it('only accepts the centuries 18, 19 and 20', () => {
    expect(parsePersonnummer('21811218-9876')).toBeNull();
    expect(parsePersonnummer('17811218-9876')).toBeNull();
  });

  it('recognises samordningsnummer, where 60 is added to the day', () => {
    expect(parsePersonnummer('701063-2391')).toMatchObject({ kind: 'samordningsnummer' });
    expect(parsePersonnummer(withCheck('811278', '987'))?.kind).toBe('samordningsnummer'); // day 18
    expect(parsePersonnummer(withCheck('811291', '987'))?.kind).toBe('samordningsnummer'); // day 31
    expect(parsePersonnummer(withCheck('811292', '987'))).toBeNull(); // day 32
    expect(parsePersonnummer(withCheck('810290', '987'))).toBeNull(); // 30 February
  });

  it('rejects the wrong number of digits', () => {
    expect(parsePersonnummer('81121-9876')).toBeNull();
    expect(parsePersonnummer('8112189876543')).toBeNull();
  });
});

describe('parseOrgnr', () => {
  it('accepts valid organisationsnummer with and without the 16 prefix', () => {
    expect(parseOrgnr('556721-0934')).toEqual({ digits10: '5567210934' });
    expect(parseOrgnr('5567210934')).toEqual({ digits10: '5567210934' });
    expect(parseOrgnr('16556721-0934')).toEqual({ digits10: '5567210934' });
  });
  it('rejects a wrong check digit', () => {
    expect(parseOrgnr('556721-0935')).toBeNull();
  });
  it('rejects numbers whose third digit is below 2, because those are personnummer', () => {
    expect(parseOrgnr('811218-9876')).toBeNull();
  });
});

describe('detectSwedishIds', () => {
  const types = (text: string) => detectSwedishIds(text).map((s) => [s.type, s.text]);

  it('finds numbers in running text', () => {
    expect(types('Mitt personnummer är 19901116-2964, tack.')).toEqual([['PERSONNUMMER', '19901116-2964']]);
    expect(types('Samordningsnummer 701063-2391.')).toEqual([['SAMORDNINGSNUMMER', '701063-2391']]);
    expect(types('Fjällvind Konsult AB (556721-0934)')).toEqual([['ORGNR', '556721-0934']]);
  });

  it('does not treat a phone number written without spaces as a personnummer', () => {
    // 0701740655 reads as 7 January with day 74, a valid samordningsnummer date.
    expect(types('Ring 0701740655 imorgon')).toEqual([]);
  });

  it('does accept such a number when a keyword says it is one', () => {
    const phoneShaped = withCheck('070174', '065').replace('-', '');
    expect(types(`Ring ${phoneShaped}`)).toEqual([]);
    expect(types(`Personnummer: ${phoneShaped}`)).toEqual([['SAMORDNINGSNUMMER', phoneShaped]]);
  });

  it('accepts a bare number from the 2000s that cannot be a phone number', () => {
    // 00 followed by 0 is not a valid international prefix.
    expect(types('Patient 0008162380')).toEqual([['PERSONNUMMER', '0008162380']]);
  });

  it('ignores order numbers that fail the checks', () => {
    expect(types('Ordernummer 4839201234 och 2026-0412')).toEqual([]);
    expect(types('Ärende 811218-9877')).toEqual([]);
  });

  it('wants a keyword for an organisationsnummer without hyphen', () => {
    expect(types('Kundnummer 5567210934')).toEqual([]);
    expect(types('Org.nr 5567210934')).toEqual([['ORGNR', '5567210934']]);
  });

  it('does not match inside longer digit runs', () => {
    expect(types('ref 1198112189876')).toEqual([]);
  });
});
