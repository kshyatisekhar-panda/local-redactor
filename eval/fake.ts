/**
 * Fake data for the synthetic test set. Every person here is invented by combining common
 * first names and surnames at random. Numbers come from ranges that are reserved for testing
 * or fiction, or are generated with valid checksums, as noted for each one.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { luhnCheckDigit } from '../src/core/rules/checksums';

export type Lang = 'sv' | 'en';

/** Small seeded generator (mulberry32) so the dataset is the same on every run. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Picker {
  constructor(private r: () => number) {}
  int(min: number, max: number): number {
    return min + Math.floor(this.r() * (max - min + 1));
  }
  pick<T>(xs: readonly T[]): T {
    return xs[Math.floor(this.r() * xs.length)];
  }
  chance(p: number): boolean {
    return this.r() < p;
  }
  digits(n: number): string {
    let s = '';
    for (let i = 0; i < n; i++) s += String(this.int(0, 9));
    return s;
  }
}

export const FIRST_NAMES: Record<Lang, string[]> = {
  sv: [
    'Anna', 'Erik', 'Maria', 'Lars', 'Karin', 'Johan', 'Elin', 'Mikael', 'Sara', 'Anders', 'Ingrid', 'Oskar',
    'Linnea', 'Gustav', 'Maja', 'Nils', 'Astrid', 'Henrik', 'Frida', 'Viktor', 'Ebba', 'Fredrik', 'Klara',
    'Per', 'Sofia', 'Magnus', 'Jonas', 'Hanna', 'Olof', 'Åsa', 'Göran', 'Märta', 'Ahmed', 'Fatima', 'Aleksandra',
  ],
  en: [
    'Sarah', 'Michael', 'Emily', 'James', 'Olivia', 'Daniel', 'Charlotte', 'Thomas', 'Grace', 'Oliver', 'Hannah',
    'William', 'Chloe', 'George', 'Amelia', 'Ryan', 'Priya', 'Lucas', 'Mei', 'Kwame', 'Siobhan', 'Rachel', 'Ben',
  ],
};

export const LAST_NAMES: Record<Lang, string[]> = {
  sv: [
    'Lindqvist', 'Andersson', 'Bergström', 'Nyberg', 'Holmgren', 'Sundberg', 'Ek', 'Wallin', 'Lundgren', 'Hedlund',
    'Forsberg', 'Sandberg', 'Åkesson', 'Öberg', 'Engström', 'Dahl', 'Björk', 'Strand', 'Nordin', 'Sjöberg',
    'Håkansson', 'Hassan', 'Nowak', 'Karlsson', 'Lindgren',
  ],
  en: [
    'Turner', 'Whitaker', 'Patel', 'Okafor', 'Hughes', 'Fletcher', 'Morrison', 'Clarke', 'Bennett', 'Harding',
    'Kowalski', 'Nguyen', 'Ramirez', "O'Brien", 'Thornton', 'Gallagher', 'Mensah', 'Chen', 'Doyle', 'Ashworth',
  ],
};

/** Invented organisation names. */
export const ORGS: Record<Lang, string[]> = {
  sv: [
    'Norrsken Logistik AB', 'Fjällvind Konsult AB', 'Blåklint Fastigheter', 'Granskog Data AB', 'Solvik Tandvård',
    'Kvarnbo Redovisning', 'Havsörn IT AB', 'Mälarstrand Advokatbyrå', 'Lingonberg Bygg AB', 'Skärgårdens Elservice',
    'Tallåsen Vårdcentral', 'Västanvind Försäkring',
  ],
  en: [
    'Bluefin Analytics', 'Harrowgate Software', 'Copperleaf Consulting', 'Northbridge Insurance', 'Pinecrest Medical',
    'Redwater Logistics', 'Ashford & Lowe', 'Brightmoor Systems', 'Kestrel Payroll', 'Oakhurst Lettings',
  ],
};

/** Real places, which is fine: a city on its own does not identify anyone, but it is still location data. */
export const CITIES: Record<Lang, string[]> = {
  sv: ['Stockholm', 'Göteborg', 'Malmö', 'Uppsala', 'Umeå', 'Lund', 'Kiruna', 'Västerås', 'Örebro', 'Linköping', 'Sundsvall', 'Visby'],
  en: ['London', 'Manchester', 'Leeds', 'Bristol', 'Edinburgh', 'Dublin', 'Cardiff', 'Glasgow', 'Oslo', 'Berlin', 'Stockholm'],
};

const SV_STREET_BASES = ['Lingon', 'Björk', 'Kvarn', 'Ekbacks', 'Rönn', 'Sjö', 'Tall', 'Hamn', 'Skol', 'Kyrk', 'Gran', 'Lönn', 'Älv', 'Ängs'];
const SV_STREET_SUFFIX = ['gatan', 'vägen', 'gränd', 'stigen', 'backen', 'allén'];
const EN_STREET_BASES = ['Willow', 'Mill', 'Station', 'Church', 'Elm', 'Kingsley', 'Harbour', 'Orchard', 'Chapel', 'Beech'];
const EN_STREET_SUFFIX = ['Street', 'Road', 'Lane', 'Avenue', 'Close', 'Drive', 'Way', 'Terrace'];

export interface Person {
  first: string;
  last: string;
  full: string;
  email: string;
  url: string;
  github: string;
}

function ascii(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z]/g, '')
    .toLowerCase();
}

/** Reserved by RFC 2606, so no real inbox can be behind them. */
const EMAIL_DOMAINS = ['example.com', 'example.org', 'example.net', 'mail.example.com'];

export function makePerson(p: Picker, lang: Lang): Person {
  // About one in five people in a Swedish text has an English name and the other way round.
  const nameLang: Lang = p.chance(0.2) ? (lang === 'sv' ? 'en' : 'sv') : lang;
  const first = p.pick(FIRST_NAMES[nameLang]);
  const last = p.pick(LAST_NAMES[nameLang]);
  const local = p.pick([`${ascii(first)}.${ascii(last)}`, `${ascii(first)[0]}${ascii(last)}`, `${ascii(first)}${p.int(1, 99)}`]);
  const domain = p.pick(EMAIL_DOMAINS);
  return {
    first,
    last,
    full: `${first} ${last}`,
    email: `${local}@${domain}`,
    url: `https://www.linkedin.com/in/${ascii(first)}-${ascii(last)}-${p.int(10, 99)}${p.pick(['a1', 'b7', 'x2'])}`,
    github: `https://github.com/${ascii(first)}${ascii(last)}${p.int(1, 9)}`,
  };
}

// Swedish phone numbers reserved by PTS for use in fiction.
const SV_FICTION_RANGES: { prefix: string; from: number; to: number; width: number; format: (rest: string) => string }[] = [
  { prefix: '070', from: 1740605, to: 1740699, width: 7, format: (r) => `${r.slice(0, 3)} ${r.slice(3, 5)} ${r.slice(5)}` },
  { prefix: '031', from: 3900600, to: 3900699, width: 7, format: (r) => `${r.slice(0, 3)} ${r.slice(3, 5)} ${r.slice(5)}` },
  { prefix: '040', from: 6280400, to: 6280499, width: 7, format: (r) => `${r.slice(0, 3)} ${r.slice(3, 5)} ${r.slice(5)}` },
  { prefix: '08', from: 46500400, to: 46500499, width: 8, format: (r) => `${r.slice(0, 3)} ${r.slice(3, 6)} ${r.slice(6)}` },
];

export function swedishPhone(p: Picker): string {
  const range = p.pick(SV_FICTION_RANGES);
  const rest = String(p.int(range.from, range.to)).padStart(range.width, '0');
  const style = p.int(0, 4);
  const national = range.prefix.slice(1);
  switch (style) {
    case 0:
      return `${range.prefix}-${range.format(rest)}`;
    case 1:
      return `${range.prefix}${rest}`;
    case 2:
      return `${range.prefix} ${range.format(rest)}`;
    case 3:
      return `+46 ${national} ${range.format(rest)}`;
    default:
      return `+46${national}${rest}`;
  }
}

// British numbers reserved by Ofcom for drama, and US 555-01xx numbers.
export function englishPhone(p: Picker): string {
  const style = p.int(0, 4);
  switch (style) {
    case 0:
      return `07700 900${String(p.int(0, 999)).padStart(3, '0')}`;
    case 1:
      return `+44 7700 900${String(p.int(0, 999)).padStart(3, '0')}`;
    case 2:
      return `020 7946 0${String(p.int(0, 999)).padStart(3, '0')}`;
    case 3:
      return `0161 496 0${String(p.int(0, 999)).padStart(3, '0')}`;
    default:
      return `(${p.pick(['202', '312', '415'])}) 555-01${String(p.int(0, 99)).padStart(2, '0')}`;
  }
}

const here = fileURLToPath(new URL('.', import.meta.url));
/** A sample of Skatteverket's published test personnummer (open data). They belong to nobody. */
const TEST_PNR: string[] = JSON.parse(readFileSync(`${here}data/skatteverket-testpersonnummer.json`, 'utf8'));

export function personnummer(p: Picker): string {
  const n = p.pick(TEST_PNR); // YYYYMMDDNNNC
  const style = p.int(0, 3);
  const y = Number(n.slice(0, 4));
  // The short form with a hyphen is only right for people under 100.
  if (y < 1926 && style !== 2) return `${n.slice(0, 8)}-${n.slice(8)}`;
  switch (style) {
    case 0:
      return `${n.slice(0, 8)}-${n.slice(8)}`;
    case 1:
      return `${n.slice(2, 8)}-${n.slice(8)}`;
    case 2:
      return n;
    default:
      return `${n.slice(2, 8)}${n.slice(8)}`;
  }
}

/**
 * Samordningsnummer: a test personnummer with 60 added to the day and the check digit
 * recomputed. Generated, not taken from a published list.
 */
export function samordningsnummer(p: Picker): string {
  const n = p.pick(TEST_PNR);
  const yymmdd = n.slice(2, 6) + String(Number(n.slice(6, 8)) + 60);
  const nine = yymmdd + n.slice(8, 11);
  const c = luhnCheckDigit(nine);
  return p.chance(0.7) ? `${yymmdd}-${n.slice(8, 11)}${c}` : `${n.slice(0, 2)}${yymmdd}-${n.slice(8, 11)}${c}`;
}

/** Generated organisationsnummer for an aktiebolag (prefix 55) with a valid check digit. */
export function orgnr(p: Picker): string {
  const nine = '55' + p.pick(['6', '9']) + p.digits(6);
  const ten = nine + luhnCheckDigit(nine);
  return `${ten.slice(0, 6)}-${ten.slice(6)}`;
}

function ibanCheck(country: string, bban: string): string {
  const rearranged = bban + country + '00';
  let rem = 0;
  for (const ch of rearranged) {
    const v = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of v) rem = (rem * 10 + Number(d)) % 97;
  }
  return String(98 - rem).padStart(2, '0');
}

/** Generated Swedish IBANs, plus the standard documentation examples for Britain and Germany. */
export function iban(p: Picker, lang: Lang): string {
  if (lang === 'en' && p.chance(0.5)) return p.pick(['GB82 WEST 1234 5698 7654 32', 'GB33BUKB20201555555555', 'DE89 3704 0044 0532 0130 00']);
  const bban = p.pick(['500', '800', '600', '300']) + p.digits(17);
  const raw = 'SE' + ibanCheck('SE', bban) + bban;
  return p.chance(0.7) ? raw.replace(/(.{4})/g, '$1 ').trim() : raw;
}

/** Public test card numbers from payment providers' documentation. */
export function card(p: Picker): string {
  return p.pick(['4111 1111 1111 1111', '4242 4242 4242 4242', '5555 5555 5555 4444', '5105105105105100', '3782 822463 10005', '4000 0566 5566 5556']);
}

/** Addresses from the documentation ranges in RFC 5737 and RFC 3849. */
export function ip(p: Picker): string {
  if (p.chance(0.25)) return `2001:db8::${p.int(1, 255).toString(16)}`;
  return `${p.pick(['192.0.2', '198.51.100', '203.0.113'])}.${p.int(1, 254)}`;
}

export function svStreet(p: Picker): string {
  const name = p.pick(SV_STREET_BASES) + p.pick(SV_STREET_SUFFIX);
  return `${name} ${p.int(1, 48)}${p.chance(0.2) ? p.pick(['A', 'B', 'C']) : ''}`;
}

export function svPostcode(p: Picker): string {
  return `${p.int(111, 984)} ${String(p.int(10, 99))}`;
}

export function enStreet(p: Picker): string {
  return `${p.int(2, 180)} ${p.pick(EN_STREET_BASES)} ${p.pick(EN_STREET_SUFFIX)}`;
}

const UK_TOWNS: [string, string][] = [
  ['Bristol', 'BS1'],
  ['Leeds', 'LS6'],
  ['Manchester', 'M14'],
  ['London', 'SE15'],
  ['Cardiff', 'CF10'],
];

/** A full address in the style of the language, as one string. */
export function fullAddress(p: Picker, lang: Lang, city: string): string {
  if (lang === 'sv') {
    const lgh = p.chance(0.2) ? `, lgh ${p.int(1001, 1304)}` : '';
    return `${svStreet(p)}${lgh}, ${svPostcode(p)} ${city}`;
  }
  const [town, district] = p.pick(UK_TOWNS);
  return `${enStreet(p)}, ${town} ${district} ${p.int(1, 9)}${p.pick(['AB', 'QT', 'XY', 'NW', 'PL'])}`;
}
