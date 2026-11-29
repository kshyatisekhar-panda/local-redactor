import { describe, expect, it } from 'vitest';
import { detectAddresses, detectPostcodes } from '../src/core/rules/address';
import { ibanValid, luhnCheckDigit } from '../src/core/rules/checksums';
import { detectEmails, detectIps, detectPhones, detectUrls, isPersonalUrl, looksLikePhone } from '../src/core/rules/contact';
import { detectCards, detectIbans, looksLikeCard } from '../src/core/rules/finance';
import { detectRules } from '../src/core/rules';
import { resolveOverlaps } from '../src/core/spans';

const texts = (spans: { text: string }[]) => spans.map((s) => s.text);

describe('email', () => {
  it('finds addresses, including Swedish letters', () => {
    expect(texts(detectEmails('Mejla anna.lindqvist@example.com eller åsa.öberg@example.org.'))).toEqual([
      'anna.lindqvist@example.com',
      'åsa.öberg@example.org',
    ]);
  });
  it('ignores things that only look a bit like email', () => {
    expect(detectEmails('Twitter handle @anna and a@b')).toEqual([]);
  });
});

describe('phone', () => {
  it.each([
    '070-174 06 05',
    '0701740605',
    '070 174 06 05',
    '+46 70 174 06 05',
    '+46 (0)70-174 06 05',
    '08-465 004 12',
    '031-390 06 50',
    '0046 70 174 06 05',
    '07700 900123',
    '+44 7700 900123',
    '020 7946 0123',
    '(202) 555-0143',
    '202-555-0143',
  ])('accepts %s', (n) => {
    expect(looksLikePhone(n)).toBe(true);
    expect(texts(detectPhones(`Ring ${n} idag.`))).toEqual([n]);
  });

  it.each(['2026-03-14', '14/03/2026', '1 250 000', '1.2.3', '12345', '4839201234', '000812345678'])('rejects %s', (n) => {
    expect(detectPhones(`Värde ${n} här`)).toEqual([]);
  });

  it('does not swallow the closing bracket of the sentence', () => {
    expect(texts(detectPhones('(ring 070-174 06 05)'))).toEqual(['070-174 06 05']);
  });
});

describe('IP addresses', () => {
  it('finds IPv4 and IPv6', () => {
    expect(texts(detectIps('Från 192.0.2.15. Sedan 2001:db8::1 och 2001:db8:85a3::8a2e:370:7334.'))).toEqual([
      '192.0.2.15',
      '2001:db8::1',
      '2001:db8:85a3::8a2e:370:7334',
    ]);
  });
  it('rejects octets over 255, version numbers and clock times', () => {
    expect(detectIps('256.1.1.1 och 1.2.3 och 10:30:00 och 1.2.3.4.5')).toEqual([]);
  });
});

describe('URLs', () => {
  it('redacts profile links and links that carry personal parameters', () => {
    expect(isPersonalUrl('https://www.linkedin.com/in/anna-lindqvist-12a1/')).toBe(true);
    expect(isPersonalUrl('github.com/anowak-dev')).toBe(true);
    expect(isPersonalUrl('https://app.example.com/reset?email=a%40example.com&token=1')).toBe(true);
  });
  it('leaves public pages alone', () => {
    expect(isPersonalUrl('https://www.skatteverket.se/privat')).toBe(false);
    expect(isPersonalUrl('https://github.com/features')).toBe(false);
    expect(isPersonalUrl('https://www.linkedin.com/company/example')).toBe(false);
  });
  it('trims sentence punctuation', () => {
    expect(texts(detectUrls('Se https://www.linkedin.com/in/anna-l.'))).toEqual(['https://www.linkedin.com/in/anna-l']);
  });
});

describe('IBAN', () => {
  it('validates the mod 97 checksum', () => {
    expect(ibanValid('SE45 5000 0000 0583 9825 7466')).toBe(true);
    expect(ibanValid('GB82 WEST 1234 5698 7654 32')).toBe(true);
    expect(ibanValid('NO93 8601 1117 947')).toBe(true);
    expect(ibanValid('SE45 5000 0000 0583 9825 7467')).toBe(false);
    expect(ibanValid('SE45 5000 0000 0583 9825 746')).toBe(false); // too short for SE
  });
  it('finds IBANs with and without spaces and stops at the right length', () => {
    expect(texts(detectIbans('Till SE45 5000 0000 0583 9825 7466 12 maj'))).toEqual(['SE45 5000 0000 0583 9825 7466']);
    expect(texts(detectIbans('IBAN GB33BUKB20201555555555.'))).toEqual(['GB33BUKB20201555555555']);
  });
});

describe('cards', () => {
  it('accepts test card numbers from the big networks', () => {
    for (const n of ['4111111111111111', '5555555555554444', '378282246310005', '6011111111111117']) {
      expect(looksLikeCard(n), n).toBe(true);
    }
  });
  it('rejects Luhn failures and unknown prefixes', () => {
    expect(looksLikeCard('4111111111111112')).toBe(false);
    expect(looksLikeCard('9111111111111111')).toBe(false);
  });
  it('finds grouped numbers in text', () => {
    expect(texts(detectCards('Kort 4111 1111 1111 1111 och 5555-5555-5555-4444.'))).toEqual([
      '4111 1111 1111 1111',
      '5555-5555-5555-4444',
    ]);
  });
});

describe('addresses', () => {
  it('finds Swedish street addresses with optional flat, postcode and city', () => {
    expect(texts(detectAddresses('Bor på Drottninggatan 12B, 111 51 Stockholm sedan maj.'))).toEqual(['Drottninggatan 12B, 111 51 Stockholm']);
    expect(texts(detectAddresses('Hamngatan 3, lgh 1201, 211 22 Malmö'))).toEqual(['Hamngatan 3, lgh 1201, 211 22 Malmö']);
    expect(texts(detectAddresses('Möts vid Lilla torget 3 och Ängsvägen 12 B'))).toEqual(['Lilla torget 3', 'Ängsvägen 12 B']);
    expect(texts(detectAddresses('Box 1234, 111 22 Stockholm'))).toEqual(['Box 1234, 111 22 Stockholm']);
  });
  it('finds British style addresses', () => {
    expect(texts(detectAddresses('Send it to Flat 3, 47 Mill Road, Cambridge CB1 2AB please'))).toEqual(['Flat 3, 47 Mill Road, Cambridge CB1 2AB']);
    expect(texts(detectAddresses('I live at 14 Willow Lane.'))).toEqual(['14 Willow Lane']);
  });
  it('does not treat a street name without a number as an address', () => {
    expect(detectAddresses('Vi gick längs Storgatan igår.')).toEqual([]);
  });
});

describe('postcodes', () => {
  it('needs a city after it or a keyword before it', () => {
    expect(texts(detectPostcodes('Patient, 303 51 Göteborg.'))).toEqual(['303 51']);
    expect(texts(detectPostcodes('Postnummer: 413 01'))).toEqual(['413 01']);
    expect(detectPostcodes('Faktura #47430\nLeverantör')).toEqual([]);
    expect(detectPostcodes('Summa 123 45 kr')).toEqual([]);
  });
});

describe('overlap resolution', () => {
  it('keeps the longest rule match', () => {
    const text = 'Adress: Kvarngatan 14, 413 01 Göteborg';
    const spans = resolveOverlaps(detectRules(text));
    expect(spans.map((s) => [s.type, s.text])).toEqual([['ADDRESS', 'Kvarngatan 14, 413 01 Göteborg']]);
  });
  it('prefers a personnummer over a phone number for the same characters', () => {
    // Someone born in 2005: the number starts with 0 just like a Swedish phone number.
    const pnr = `050709-123${luhnCheckDigit('050709123')}`;
    expect(looksLikePhone(pnr)).toBe(true);
    const spans = resolveOverlaps(detectRules(`Pnr ${pnr}`));
    expect(spans.map((s) => [s.type, s.text])).toEqual([['PERSONNUMMER', pnr]]);
  });
});
