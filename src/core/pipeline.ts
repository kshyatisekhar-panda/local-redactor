import { detectRules } from './rules';
import { propagateRepeats, resolveOverlaps } from './spans';
import type { EntityType, Span } from './types';
import { normalizeValue } from './vault';

export interface UserTerm {
  text: string;
  type: EntityType;
}

export interface DetectOptions {
  /** Spans from the named entity model, if it is loaded. */
  modelSpans?: Span[];
  /** Values the user asked to always redact. */
  userTerms?: UserTerm[];
  /** Keys from ignoreKey() for values the user chose to keep visible. */
  ignored?: Set<string>;
  /** Types the user switched off. */
  disabledTypes?: Set<EntityType>;
}

/** Identifies a value regardless of where it appears, so "keep visible" applies to every occurrence. */
export function ignoreKey(type: EntityType, value: string): string {
  return `${type}|${normalizeValue(type, value)}`;
}

function userSpans(text: string, terms: UserTerm[]): Span[] {
  const spans: Span[] = [];
  for (const term of terms) {
    const needle = term.text;
    if (!needle.trim()) continue;
    let from = 0;
    for (;;) {
      const idx = text.indexOf(needle, from);
      if (idx === -1) break;
      spans.push({ start: idx, end: idx + needle.length, type: term.type, text: needle, source: 'user', score: 1 });
      from = idx + needle.length;
    }
  }
  return spans;
}

/** Everything the redactor would replace in `text`, without overlaps, in reading order. */
export function detectAll(text: string, opts: DetectOptions = {}): Span[] {
  const disabled = opts.disabledTypes ?? new Set<EntityType>();
  const candidates = [...detectRules(text), ...(opts.modelSpans ?? []), ...userSpans(text, opts.userTerms ?? [])].filter(
    (s) => s.source === 'user' || !disabled.has(s.type),
  );
  const resolved = propagateRepeats(text, resolveOverlaps(candidates), ['PERSON', 'ORG', 'LOCATION', 'OTHER']);
  const ignored = opts.ignored;
  return ignored && ignored.size ? resolved.filter((s) => s.source === 'user' || !ignored.has(ignoreKey(s.type, s.text))) : resolved;
}
