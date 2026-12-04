import { describe, expect, it } from 'vitest';
import { titleCaseShoutedLines } from '../src/core/ner';

describe('titleCaseShoutedLines', () => {
  it('turns an all caps signature into title case', () => {
    expect(titleCaseShoutedLines('MVH\nMÄRTA HOLMGREN\nEkonomi')).toBe('MVH\nMärta Holmgren\nEkonomi');
    expect(titleCaseShoutedLines('Thanks,\nKWAME MENSAH')).toBe('Thanks,\nKwame Mensah');
  });

  it('handles hyphenated names', () => {
    expect(titleCaseShoutedLines('ANNA-KARIN EKLUND')).toBe('Anna-Karin Eklund');
  });

  it('keeps every offset: same length, same line breaks', () => {
    const text = 'Hej!\nÅSA ÖBERG\nRing 070-123 45 67';
    const out = titleCaseShoutedLines(text);
    expect(out.length).toBe(text.length);
    expect(out.split('\n').map((l) => l.length)).toEqual(text.split('\n').map((l) => l.length));
  });

  it.each([
    'Please send the GDPR report and the IBAN today.',
    'MVH',
    'OK',
    'THIS LINE HAS FAR TOO MANY WORDS TO BE A NAME OR A SIGNATURE',
    'Märta Holmgren',
  ])('leaves %j alone', (line) => {
    expect(titleCaseShoutedLines(line)).toBe(line);
  });
});
