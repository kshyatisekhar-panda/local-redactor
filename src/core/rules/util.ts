import type { EntityType, Span } from '../types';

export function makeSpan(text: string, start: number, end: number, type: EntityType, score = 1): Span {
  return { start, end, type, text: text.slice(start, end), source: 'rule', score };
}

/** True when the pattern matches somewhere in the `window` characters before `index`. */
export function keywordBefore(text: string, index: number, pattern: RegExp, window: number): boolean {
  return pattern.test(text.slice(Math.max(0, index - window), index));
}

/** Strips everything except digits. */
export function digitsOnly(s: string): string {
  return s.replace(/\D+/g, '');
}
