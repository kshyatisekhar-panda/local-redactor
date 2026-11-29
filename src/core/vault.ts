import type { EntityType, Span } from './types';

export interface VaultEntry {
  placeholder: string;
  type: EntityType;
  /** The value as it was first seen. Restoring puts this back. */
  value: string;
}

/**
 * Two spellings of the same thing should share a placeholder:
 * "070-174 06 05" and "+46 70 174 06 05", or "19850709-9805" and "850709-9805".
 */
export function normalizeValue(type: EntityType, value: string): string {
  const v = value.trim();
  switch (type) {
    case 'PHONE': {
      let d = v.replace(/\D+/g, '');
      if (d.startsWith('00')) d = d.slice(2);
      if (d.startsWith('46') && v.trim().match(/^(\+|00)/)) d = '0' + d.slice(2).replace(/^0/, '');
      return d;
    }
    case 'PERSONNUMMER':
    case 'SAMORDNINGSNUMMER':
    case 'ORGNR':
      return v.replace(/\D+/g, '').slice(-10);
    case 'CARD':
    case 'POSTCODE':
      return v.replace(/\D+/g, '');
    case 'IBAN':
      return v.replace(/\s+/g, '').toUpperCase();
    default:
      return v.replace(/\s+/g, ' ').toLowerCase();
  }
}

/**
 * Keeps the mapping between placeholders and real values. It lives in memory only:
 * nothing here is written to storage, and clearing it is final.
 */
export class Vault {
  private byKey = new Map<string, VaultEntry>();
  private byPlaceholder = new Map<string, VaultEntry>();
  private counters = new Map<EntityType, number>();

  placeholderFor(type: EntityType, value: string): string {
    const key = `${type}\u0000${normalizeValue(type, value)}`;
    const existing = this.byKey.get(key);
    if (existing) return existing.placeholder;
    const n = (this.counters.get(type) ?? 0) + 1;
    this.counters.set(type, n);
    const entry: VaultEntry = { placeholder: `[${type}_${n}]`, type, value };
    this.byKey.set(key, entry);
    this.byPlaceholder.set(entry.placeholder, entry);
    return entry.placeholder;
  }

  lookup(placeholder: string): VaultEntry | undefined {
    return this.byPlaceholder.get(placeholder);
  }

  entries(): VaultEntry[] {
    return [...this.byPlaceholder.values()];
  }

  get size(): number {
    return this.byPlaceholder.size;
  }

  /** A copy that can take new values without changing this one. */
  clone(): Vault {
    const copy = new Vault();
    copy.byKey = new Map(this.byKey);
    copy.byPlaceholder = new Map(this.byPlaceholder);
    copy.counters = new Map(this.counters);
    return copy;
  }

  clear(): void {
    this.byKey.clear();
    this.byPlaceholder.clear();
    this.counters.clear();
  }
}

/** Replaces each span with its placeholder. Spans must not overlap. */
export function redact(text: string, spans: Span[], vault: Vault): string {
  const sorted = [...spans].sort((a, b) => a.start - b.start);
  let out = '';
  let cursor = 0;
  for (const s of sorted) {
    if (s.start < cursor) continue;
    out += text.slice(cursor, s.start) + vault.placeholderFor(s.type, s.text);
    cursor = s.end;
  }
  return out + text.slice(cursor);
}

export interface RestoreResult {
  text: string;
  restored: number;
  /** Placeholders that look like ours but are not in the vault, for example ones the AI invented. */
  unknown: string[];
}

/**
 * Chat models sometimes change placeholders a little: "[person_1]", "[PERSON 1]" or the
 * Markdown escaped "\[PERSON\_1\]". All of those are accepted.
 */
const PLACEHOLDER = /\\?\[\s*([A-Za-z]+)(?:\\?_|\s)?(\d+)\s*\\?\]/g;

export function restore(text: string, vault: Vault): RestoreResult {
  let restored = 0;
  const unknown = new Set<string>();
  const out = text.replace(PLACEHOLDER, (match, type: string, n: string) => {
    const canonical = `[${type.toUpperCase()}_${Number(n)}]`;
    const entry = vault.lookup(canonical);
    if (!entry) {
      unknown.add(canonical);
      return match;
    }
    restored++;
    return entry.value;
  });
  return { text: out, restored, unknown: [...unknown] };
}
