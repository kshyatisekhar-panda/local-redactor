import type { EntityType, Span, SpanSource } from './types';

const SOURCE_RANK: Record<SpanSource, number> = { user: 3, rule: 2, repeat: 1, model: 1 };

/** Tie breaker when two rule spans cover exactly the same characters. */
const TYPE_PRIORITY: Partial<Record<EntityType, number>> = {
  EMAIL: 100,
  URL: 95,
  IBAN: 90,
  CARD: 85,
  PERSONNUMMER: 80,
  SAMORDNINGSNUMMER: 80,
  ORGNR: 75,
  IP: 70,
  ADDRESS: 65,
  PHONE: 60,
  POSTCODE: 50,
};

export function overlaps(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Picks a non overlapping set of spans. User choices beat rules, rules beat the model,
 * and within a source the longer span wins, so an email inside a URL or a postcode inside
 * a full address does not get split into pieces.
 */
export function resolveOverlaps(spans: Span[]): Span[] {
  const ordered = [...spans].sort(
    (a, b) =>
      SOURCE_RANK[b.source] - SOURCE_RANK[a.source] ||
      b.end - b.start - (a.end - a.start) ||
      (TYPE_PRIORITY[b.type] ?? 0) - (TYPE_PRIORITY[a.type] ?? 0) ||
      b.score - a.score ||
      a.start - b.start,
  );
  const kept: Span[] = [];
  for (const s of ordered) {
    if (!kept.some((k) => overlaps(k, s))) kept.push(s);
  }
  return kept.sort((a, b) => a.start - b.start);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The model sees each mention on its own and can miss a name the second time it appears.
 * Every other occurrence of an already detected name is marked too, so the same value is
 * always replaced.
 */
export function propagateRepeats(text: string, spans: Span[], types: EntityType[]): Span[] {
  const extra: Span[] = [];
  const all = [...spans];
  const seen = new Set<string>();
  for (const s of spans) {
    if (!types.includes(s.type)) continue;
    const key = `${s.type}\u0000${s.text}`;
    if (seen.has(key) || s.text.trim().length < 2) continue;
    seen.add(key);
    const re = new RegExp(String.raw`(?<![\p{L}\d])` + escapeRegExp(s.text) + String.raw`(?![\p{L}\d])`, 'gu');
    for (const m of text.matchAll(re)) {
      const candidate: Span = { start: m.index, end: m.index + m[0].length, type: s.type, text: m[0], source: 'repeat', score: s.score };
      if (!all.some((k) => overlaps(k, candidate))) {
        extra.push(candidate);
        all.push(candidate);
      }
    }
  }
  return [...spans, ...extra].sort((a, b) => a.start - b.start);
}
