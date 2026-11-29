import { describe, expect, it } from 'vitest';
import { alignTokens, chunkText, decodeEntities, mapLabel, refineModelSpans } from '../src/core/ner';
import { detectAll, ignoreKey } from '../src/core/pipeline';
import type { Span } from '../src/core/types';
import { Vault, redact, restore } from '../src/core/vault';

describe('vault', () => {
  it('gives the same value the same placeholder, and new values new numbers', () => {
    const v = new Vault();
    expect(v.placeholderFor('PERSON', 'Anna Lindqvist')).toBe('[PERSON_1]');
    expect(v.placeholderFor('PERSON', 'Erik Ek')).toBe('[PERSON_2]');
    expect(v.placeholderFor('PERSON', 'anna  lindqvist')).toBe('[PERSON_1]');
    expect(v.placeholderFor('EMAIL', 'a@example.com')).toBe('[EMAIL_1]');
  });

  it('treats different spellings of a number as one value', () => {
    const v = new Vault();
    const a = v.placeholderFor('PHONE', '070-174 06 05');
    expect(v.placeholderFor('PHONE', '+46 70 174 06 05')).toBe(a);
    expect(v.placeholderFor('PHONE', '0701740605')).toBe(a);
    const p = v.placeholderFor('PERSONNUMMER', '19901116-2964');
    expect(v.placeholderFor('PERSONNUMMER', '901116-2964')).toBe(p);
  });

  it('round trips a text through redact and restore', () => {
    const text = 'Anna Lindqvist (anna@example.com) ringer Anna Lindqvist.';
    const spans = detectAll(text, {
      modelSpans: [{ start: 0, end: 14, type: 'PERSON', text: 'Anna Lindqvist', source: 'model', score: 0.99 }],
    });
    const v = new Vault();
    const red = redact(text, spans, v);
    expect(red).toBe('[PERSON_1] ([EMAIL_1]) ringer [PERSON_1].');
    expect(restore(red, v)).toEqual({ text, restored: 3, unknown: [] });
  });

  it('accepts the small changes chat models make to placeholders', () => {
    const v = new Vault();
    v.placeholderFor('PERSON', 'Anna');
    const out = restore('Hi [person_1], [PERSON 1] and \\[PERSON\\_1\\]. Also [PERSON_7].', v);
    expect(out.text).toBe('Hi Anna, Anna and Anna. Also [PERSON_7].');
    expect(out.restored).toBe(3);
    expect(out.unknown).toEqual(['[PERSON_7]']);
  });

  it('keeps earlier placeholders when cloned and extended', () => {
    const a = new Vault();
    a.placeholderFor('PERSON', 'Anna');
    const b = a.clone();
    b.placeholderFor('PERSON', 'Erik');
    expect(a.size).toBe(1);
    expect(b.lookup('[PERSON_1]')?.value).toBe('Anna');
    expect(b.lookup('[PERSON_2]')?.value).toBe('Erik');
  });
});

describe('pipeline', () => {
  it('lets the user keep a value visible everywhere', () => {
    const text = 'Ring 070-174 06 05 eller 0701740605.';
    const ignored = new Set([ignoreKey('PHONE', '070-174 06 05')]);
    expect(detectAll(text, { ignored })).toEqual([]);
  });

  it('lets the user add a value that the detectors missed', () => {
    const text = 'Projekt Blåbär startar. Blåbär är hemligt.';
    const spans = detectAll(text, { userTerms: [{ text: 'Blåbär', type: 'OTHER' }] });
    expect(spans.map((s) => s.start)).toEqual([8, 24]);
  });

  it('marks every repeat of a name the model found once', () => {
    const text = 'Elin ringde. Sen ringde Elin igen.';
    const spans = detectAll(text, {
      modelSpans: [{ start: 0, end: 4, type: 'PERSON', text: 'Elin', source: 'model', score: 0.9 }],
    });
    expect(spans.map((s) => [s.start, s.source])).toEqual([
      [0, 'model'],
      [24, 'repeat'],
    ]);
  });

  it('drops model names that overlap a rule match', () => {
    const text = 'Mejla anna.ek@example.com';
    const spans = detectAll(text, {
      modelSpans: [{ start: 6, end: 13, type: 'PERSON', text: 'anna.ek', source: 'model', score: 0.9 }],
    });
    expect(spans.map((s) => s.type)).toEqual(['EMAIL']);
  });
});

describe('NER decoding', () => {
  const id2label = { 0: 'O', 1: 'B-PER', 2: 'I-PER', 3: 'B-ORG', 4: 'I-ORG' };
  const row = (label: number, p = 0.96) => {
    const r = new Float32Array(5).fill((1 - p) / 4);
    r[label] = p;
    return r;
  };

  it('maps the label schemes of the different models', () => {
    expect(mapLabel('B-PER')).toEqual({ type: 'PERSON', begin: true });
    expect(mapLabel('I-ORG')).toEqual({ type: 'ORG', begin: false });
    expect(mapLabel('PRS')).toEqual({ type: 'PERSON', begin: false });
    expect(mapLabel('LOC')).toEqual({ type: 'LOCATION', begin: false });
    expect(mapLabel('I-private_person')).toEqual({ type: 'PERSON', begin: false });
    expect(mapLabel('MISC').type).toBeNull();
  });

  it('aligns WordPiece tokens to character offsets', () => {
    const text = 'Hej Åsa Öberg-Lind!';
    const tokens = ['Hej', 'Å', '##sa', 'Ö', '##berg', '-', 'Lind', '!'];
    expect(alignTokens(text, tokens).map((o) => o && text.slice(o.start, o.end))).toEqual(['Hej', 'Å', 'sa', 'Ö', 'berg', '-', 'Lind', '!']);
  });

  it('gives unknown tokens the gap between their neighbours', () => {
    const text = 'Hej 😀 Anna';
    const offsets = alignTokens(text, ['Hej', '[UNK]', 'Anna']);
    expect(text.slice(offsets[1]!.start, offsets[1]!.end)).toBe('😀');
  });

  it('joins sub tokens and words into one entity and labels words by their first token', () => {
    const text = 'Hej Anna Lindqvist, välkommen.';
    const tokens = ['Hej', 'Anna', 'Lin', '##d', '##qvist', ',', 'välkommen', '.'];
    // The last sub token disagrees; the first one decides.
    const probs = [row(0), row(1), row(2), row(2), row(3), row(0), row(0), row(0)];
    const spans = decodeEntities(text, { tokens, probs }, { id2label, threshold: 0.5 });
    expect(spans.map((s) => [s.type, s.text])).toEqual([['PERSON', 'Anna Lindqvist']]);
  });

  it('starts a new entity on a B- label', () => {
    const text = 'Anna Erik';
    const spans = decodeEntities(text, { tokens: ['Anna', 'Erik'], probs: [row(1), row(1)] }, { id2label, threshold: 0.5 });
    expect(spans.map((s) => s.text)).toEqual(['Anna', 'Erik']);
  });

  it('drops entities below the confidence threshold', () => {
    const spans = decodeEntities('Anna', { tokens: ['Anna'], probs: [row(1, 0.4)] }, { id2label, threshold: 0.5 });
    expect(spans).toEqual([]);
  });

  it('removes a Swedish genitive s when the tokenizer split it off', () => {
    const text = 'Astrids nummer';
    const spans = decodeEntities(text, { tokens: ['Astrid', '##s', 'nummer'], probs: [row(1), row(2), row(0)] }, { id2label, threshold: 0.5 });
    expect(spans.map((s) => s.text)).toEqual(['Astrid']);
  });

  it('removes an English possessive and known non names', () => {
    const text = "Sarah's IBAN";
    const spans: Span[] = [
      { start: 0, end: 7, type: 'PERSON', text: "Sarah's", source: 'model', score: 0.9 },
      { start: 8, end: 12, type: 'ORG', text: 'IBAN', source: 'model', score: 0.9 },
    ];
    expect(refineModelSpans(text, spans).map((s) => s.text)).toEqual(['Sarah']);
  });
});

describe('chunking', () => {
  it('produces contiguous chunks that rebuild the original text', () => {
    const text = 'Första meningen. Andra meningen!\nNy rad utan punkt\n\nSista. ' + 'ord '.repeat(400);
    const chunks = chunkText(text, 200);
    expect(chunks.every((c) => c.text.length <= 200)).toBe(true);
    for (const c of chunks) expect(text.slice(c.offset, c.offset + c.text.length)).toBe(c.text);
    expect(chunks.map((c) => c.text).join('').trim()).toBe(text.trim());
  });

  it('keeps short texts in one chunk', () => {
    expect(chunkText('Hej Anna. Hur mår du?')).toEqual([{ offset: 0, text: 'Hej Anna. Hur mår du?' }]);
  });
});
