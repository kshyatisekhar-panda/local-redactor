/**
 * Builds the synthetic evaluation set: eval/data/dataset.json.
 * Run with `npm run eval:data`. The seed is fixed, so the output is the same every time.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { EntityType } from '../src/core/types';
import {
  CITIES, ORGS, Picker, card, enStreet, englishPhone, fullAddress, iban, ip, makePerson, orgnr, personnummer, rng,
  samordningsnummer, svPostcode, svStreet, swedishPhone, type Lang, type Person,
} from './fake';
import { TEMPLATES } from './templates';

export interface GoldSpan {
  start: number;
  end: number;
  type: EntityType;
  text: string;
}

export interface Example {
  id: string;
  lang: Lang;
  kind: string;
  text: string;
  spans: GoldSpan[];
}

type Segment = { text: string; type?: EntityType };

const INSTANCES_PER_TEMPLATE = 4;
const SEED = 20261129;

function distractor(p: Picker, lang: Lang, name: string): string {
  switch (name) {
    case 'date':
      return lang === 'sv'
        ? p.pick([`${p.int(1, 28)} ${p.pick(['januari', 'mars', 'maj', 'oktober'])}`, `2026-0${p.int(1, 9)}-${String(p.int(10, 28))}`])
        : p.pick([`${p.int(1, 28)} ${p.pick(['January', 'March', 'May', 'October'])}`, `${String(p.int(10, 28))}/0${p.int(1, 9)}/2026`]);
    case 'time':
      return lang === 'sv' ? `${p.int(8, 16)}.${p.pick(['00', '15', '30', '45'])}` : `${p.int(8, 16)}:${p.pick(['00', '15', '30', '45'])}`;
    case 'amount':
      return lang === 'sv' ? `${p.int(1, 24)} ${p.int(100, 999)} kr` : `£${p.int(1, 9)},${p.int(100, 999)}.00`;
    case 'order':
      return p.pick([`ORD-${p.int(10000, 99999)}`, `${p.int(2025, 2026)}-${p.int(1000, 9999)}`, `#${p.int(100000, 999999)}`]);
    case 'ticket':
      return p.pick([`#${p.int(10000, 99999)}`, `INC${p.int(100000, 999999)}`, `SR-${p.int(1000, 9999)}`]);
    case 'puburl':
      return p.pick(['https://www.example.com/help/delivery', 'https://status.example.org', 'https://www.example.net/support/faq']);
    case 'version':
      return `${p.int(1, 9)}.${p.int(0, 20)}.${p.int(0, 9)}`;
    case 'room':
      return `${p.int(1, 9)}${p.pick(['A', 'B', 'C'])}`;
    case 'num':
      // Customer numbers and durations: plain numbers that are not personal data.
      return p.pick([String(p.int(15, 90)), String(p.int(100000, 9999999)), `${p.int(10, 99)}-${p.int(1000, 9999)}`]);
    default:
      throw new Error(`unknown slot ${name}`);
  }
}

function fillSlot(p: Picker, lang: Lang, slot: string, people: Map<string, Person>, cache: Map<string, Segment[]>): Segment[] {
  const cached = cache.get(slot);
  if (cached) return cached;
  let result: Segment[];
  const person = /^(p\d)(?:\.(first|last|email|url|github))?$/.exec(slot);
  const base = slot.replace(/\d+$/, '');
  if (person) {
    const key = person[1];
    if (!people.has(key)) people.set(key, makePerson(p, lang));
    const who = people.get(key)!;
    switch (person[2]) {
      case 'first':
        result = [{ text: who.first, type: 'PERSON' }];
        break;
      case 'last':
        result = [{ text: who.last, type: 'PERSON' }];
        break;
      case 'email':
        result = [{ text: who.email, type: 'EMAIL' }];
        break;
      case 'url':
        result = [{ text: who.url, type: 'URL' }];
        break;
      case 'github':
        result = [{ text: who.github, type: 'URL' }];
        break;
      default:
        result = [{ text: who.full, type: 'PERSON' }];
    }
  } else {
    const used = (xs: Segment[][]) => new Set(xs.flat().map((s) => s.text));
    const fresh = (pool: string[]) => {
      const taken = used([...cache.values()]);
      const options = pool.filter((x) => !taken.has(x));
      return p.pick(options.length ? options : pool);
    };
    switch (base) {
      case 'org':
        result = [{ text: fresh(ORGS[lang]), type: 'ORG' }];
        break;
      case 'city':
        result = [{ text: fresh(CITIES[lang]), type: 'LOCATION' }];
        break;
      case 'phone':
        result = [{ text: lang === 'sv' ? swedishPhone(p) : englishPhone(p), type: 'PHONE' }];
        break;
      case 'pnr':
        result = [{ text: personnummer(p), type: 'PERSONNUMMER' }];
        break;
      case 'snr':
        result = [{ text: samordningsnummer(p), type: 'SAMORDNINGSNUMMER' }];
        break;
      case 'orgnr':
        result = [{ text: orgnr(p), type: 'ORGNR' }];
        break;
      case 'iban':
        result = [{ text: iban(p, lang), type: 'IBAN' }];
        break;
      case 'card':
        result = [{ text: card(p), type: 'CARD' }];
        break;
      case 'ip':
        result = [{ text: ip(p), type: 'IP' }];
        break;
      case 'addr':
        result = [{ text: fullAddress(p, lang, fresh(CITIES.sv)), type: 'ADDRESS' }];
        break;
      case 'street':
        result = [{ text: lang === 'sv' ? svStreet(p) : enStreet(p), type: 'ADDRESS' }];
        break;
      case 'postcity':
        result = [
          { text: svPostcode(p), type: 'POSTCODE' },
          { text: ' ' },
          { text: fresh(CITIES.sv), type: 'LOCATION' },
        ];
        break;
      default:
        result = [{ text: distractor(p, lang, base) }];
        // Distractors are fresh every time they appear.
        return result;
    }
  }
  cache.set(slot, result);
  return result;
}

export function generate(): Example[] {
  const p = new Picker(rng(SEED));
  const examples: Example[] = [];
  for (const lang of ['sv', 'en'] as const) {
    TEMPLATES[lang].forEach((tpl, ti) => {
      for (let k = 0; k < INSTANCES_PER_TEMPLATE; k++) {
        const people = new Map<string, Person>();
        const cache = new Map<string, Segment[]>();
        let text = '';
        const spans: GoldSpan[] = [];
        let lastValue = '';
        for (const part of tpl.text.split(/(\{[a-z0-9.]+\})/)) {
          const m = /^\{([a-z0-9.]+)\}$/.exec(part);
          if (!m) {
            // Swedish genitive: "Annas" but "Thomas", not "Thomass".
            text += /[sxz]$/.test(lastValue) && /^s(?!\p{L})/u.test(part) ? part.slice(1) : part;
            lastValue = '';
            continue;
          }
          for (const seg of fillSlot(p, lang, m[1], people, cache)) {
            if (seg.type) spans.push({ start: text.length, end: text.length + seg.text.length, type: seg.type, text: seg.text });
            text += seg.text;
            lastValue = seg.text;
          }
        }
        examples.push({ id: `${lang}-${String(ti + 1).padStart(2, '0')}-${k + 1}`, lang, kind: tpl.kind, text, spans });
      }
    });
  }
  return examples;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const examples = generate();
  const out = fileURLToPath(new URL('./data/dataset.json', import.meta.url));
  writeFileSync(out, JSON.stringify(examples, null, 1) + '\n');
  const counts: Record<string, number> = {};
  for (const e of examples) for (const s of e.spans) counts[s.type] = (counts[s.type] ?? 0) + 1;
  console.log(`Wrote ${examples.length} examples to ${out}`);
  console.log(counts);
}
