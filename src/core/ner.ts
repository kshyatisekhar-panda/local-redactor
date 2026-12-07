import type { EntityType, Span } from './types';

/**
 * Model independent helpers for named entity recognition. The browser worker and the
 * Node evaluation both use these, so what is measured is exactly what ships.
 */

export interface TextChunk {
  /** Offset of the chunk in the full text. */
  offset: number;
  text: string;
}

/**
 * BERT models read at most 512 tokens. Text is cut at line breaks and sentence ends into
 * chunks of at most `maxChars` characters, which keeps each chunk well under that limit
 * while keeping sentences whole so the model sees context.
 */
export function chunkText(text: string, maxChars = 800): TextChunk[] {
  // Cut after sentence punctuation followed by whitespace, and after line breaks. The pieces
  // are contiguous, so gluing them back together gives exactly the original text.
  const pieces: TextChunk[] = [];
  let from = 0;
  for (const m of text.matchAll(/[.!?]+\s+|\n+/g)) {
    const cut = m.index + m[0].length;
    pieces.push({ offset: from, text: text.slice(from, cut) });
    from = cut;
  }
  if (from < text.length) pieces.push({ offset: from, text: text.slice(from) });
  const chunks: TextChunk[] = [];
  let current: TextChunk | null = null;
  for (const p of pieces) {
    // Very long sentences are split on whitespace.
    const parts = p.text.length > maxChars ? splitLong(p, maxChars) : [p];
    for (const part of parts) {
      if (current && current.text.length + part.text.length <= maxChars) {
        current.text += part.text;
      } else {
        if (current) chunks.push(current);
        current = { offset: part.offset, text: part.text };
      }
    }
  }
  if (current) chunks.push(current);
  return chunks.filter((c) => c.text.trim().length > 0);
}

function splitLong(p: TextChunk, maxChars: number): TextChunk[] {
  const out: TextChunk[] = [];
  let start = 0;
  while (start < p.text.length) {
    let end = Math.min(p.text.length, start + maxChars);
    if (end < p.text.length) {
      const space = p.text.lastIndexOf(' ', end);
      if (space > start + maxChars / 2) end = space;
    }
    out.push({ offset: p.offset + start, text: p.text.slice(start, end) });
    start = end;
  }
  return out;
}

/** Removes diacritics one character at a time, so offsets stay the same as in the original. */
function fold(s: string, lowercase: boolean): string {
  let out = '';
  for (const ch of s) {
    let f = ch.normalize('NFD').replace(/\p{M}+/gu, '');
    if (f.length !== ch.length) f = ch;
    out += lowercase ? f.toLowerCase() : f;
  }
  return out;
}

/**
 * Finds the character offsets of WordPiece tokens in the text. The tokenizer in
 * transformers.js does not return offsets, so they are recovered by searching forward.
 * Unknown tokens ([UNK]) get the gap between their aligned neighbours.
 */
export function alignTokens(text: string, tokens: string[], lowercase = false): ({ start: number; end: number } | null)[] {
  const folded = fold(text, lowercase);
  const result: ({ start: number; end: number } | null)[] = new Array(tokens.length).fill(null);
  let cursor = 0;
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok === '[UNK]' || tok === '<unk>') continue;
    const piece = fold(tok.startsWith('##') ? tok.slice(2) : tok, lowercase);
    if (!piece) continue;
    const idx = folded.indexOf(piece, cursor);
    if (idx === -1 || idx - cursor > 200) continue;
    result[i] = { start: idx, end: idx + piece.length };
    cursor = idx + piece.length;
  }
  for (let i = 0; i < tokens.length; i++) {
    if (result[i] || (tokens[i] !== '[UNK]' && tokens[i] !== '<unk>')) continue;
    const prevEnd = findPrev(result, i)?.end ?? 0;
    const nextStart = findNext(result, i)?.start ?? text.length;
    let s = prevEnd;
    while (s < nextStart && /\s/.test(text[s])) s++;
    let e = s;
    while (e < nextStart && !/\s/.test(text[e])) e++;
    if (e > s) result[i] = { start: s, end: e };
  }
  return result;
}

function findPrev<T>(arr: (T | null)[], i: number): T | null {
  for (let j = i - 1; j >= 0; j--) if (arr[j]) return arr[j];
  return null;
}
function findNext<T>(arr: (T | null)[], i: number): T | null {
  for (let j = i + 1; j < arr.length; j++) if (arr[j]) return arr[j];
  return null;
}

/** Maps a model label such as "B-PER", "PRS" or "I-private_person" to our types. */
export function mapLabel(label: string): { type: EntityType | null; begin: boolean } {
  const m = /^([BIES])-(.+)$/.exec(label);
  const begin = m ? m[1] === 'B' || m[1] === 'S' : false;
  const core = (m ? m[2] : label).toUpperCase();
  let type: EntityType | null = null;
  if (core === 'PER' || core === 'PRS' || core === 'PERSON' || core === 'PRIVATE_PERSON') type = 'PERSON';
  else if (core === 'ORG' || core === 'ORGANIZATION' || core === 'ORGANISATION') type = 'ORG';
  else if (core === 'LOC' || core === 'LOCATION' || core === 'GPE') type = 'LOCATION';
  return { type, begin };
}

export interface TokenScores {
  /** WordPiece tokens without [CLS] and [SEP]. */
  tokens: string[];
  /** Softmax probabilities per token, one row per token. */
  probs: Float32Array[];
}

export interface DecodeOptions {
  id2label: Record<string | number, string>;
  /** Entities whose average word confidence is lower than this are dropped. */
  threshold: number;
  lowercase?: boolean;
}

interface Word {
  start: number;
  end: number;
  type: EntityType | null;
  begin: boolean;
  score: number;
  /** The WordPiece tokens of this word. */
  pieces: string[];
}

/**
 * Turns per token probabilities into entity spans. Words take the label of their first
 * sub token (the "first" strategy in Hugging Face pipelines), then neighbouring words with
 * the same type are joined unless the model starts a new entity with a B- label.
 */
export function decodeEntities(text: string, scores: TokenScores, opts: DecodeOptions): Span[] {
  const offsets = alignTokens(text, scores.tokens, opts.lowercase);
  const words: Word[] = [];
  for (let i = 0; i < scores.tokens.length; i++) {
    const off = offsets[i];
    if (!off) continue;
    const isContinuation = scores.tokens[i].startsWith('##');
    if (isContinuation && words.length) {
      const last = words[words.length - 1];
      if (off.start === last.end) {
        last.end = off.end;
        last.pieces.push(scores.tokens[i]);
        continue;
      }
    }
    const row = scores.probs[i];
    let best = 0;
    for (let j = 1; j < row.length; j++) if (row[j] > row[best]) best = j;
    const { type, begin } = mapLabel(opts.id2label[best] ?? 'O');
    words.push({ start: off.start, end: off.end, type, begin, score: row[best], pieces: [scores.tokens[i]] });
  }

  const spans: Span[] = [];
  let cur: { start: number; end: number; type: EntityType; scores: number[]; last: Word } | null = null;
  const flush = () => {
    if (cur) {
      // Swedish genitive: "Astrids" splits into "Astrid" + "##s" when the vocabulary knows the
      // name but not the inflected form. Dropping the s gives "Astrid" the same placeholder
      // everywhere. A name that really ends in s, like "Jonas", is normally one token.
      const pieces = cur.last.pieces;
      if (cur.type === 'PERSON' && pieces.length === 2 && pieces[1] === '##s' && pieces[0].length >= 3) cur.end -= 1;
      const score = cur.scores.reduce((a, b) => a + b, 0) / cur.scores.length;
      const span = cleanSpan(text, cur.start, cur.end, cur.type, score);
      if (span && span.score >= opts.threshold) spans.push(span);
    }
    cur = null;
  };
  for (const w of words) {
    if (!w.type) {
      flush();
      continue;
    }
    const gap = cur ? text.slice(cur.end, w.start) : '';
    const joinable = cur !== null && cur.type === w.type && !w.begin && /^[\s\-'’]{0,2}$/.test(gap) && !gap.includes('\n');
    if (joinable && cur) {
      cur.end = w.end;
      cur.scores.push(w.score);
      cur.last = w;
    } else {
      flush();
      cur = { start: w.start, end: w.end, type: w.type, scores: [w.score], last: w };
    }
  }
  flush();
  return spans;
}

/** Trims punctuation from the edges and drops fragments that cannot be a name. */
function cleanSpan(text: string, start: number, end: number, type: EntityType, score: number): Span | null {
  while (start < end && /[\s\p{P}]/u.test(text[start])) start++;
  while (end > start && /[\s\p{P}]/u.test(text[end - 1])) {
    // Keep the dot of an abbreviation such as "Inc." or an initial such as "J.".
    if (text[end - 1] === '.' && /(?:^|[\s.])(?:\p{Lu}|Inc|Ltd|Corp|Co)\.$/u.test(text.slice(start, end))) break;
    end--;
  }
  if (end - start < 2) return null;
  const value = text.slice(start, end);
  if (!/\p{L}/u.test(value)) return null;
  return { start, end, type, text: value, source: 'model', score };
}

/**
 * Short words that the models in models.ts tend to tag as organisations even though they
 * are not names in the texts this tool sees: "IBAN", "IT" (the department) and so on.
 */
const NOT_A_NAME = new Set(['IBAN', 'IT', 'HR', 'IP', 'VAT', 'CEO', 'CTO', 'CFO', 'VD', 'PDF', 'SMS', 'OK', 'ID', 'FAQ', 'AI', 'API', 'URL', 'Dr', 'Hej', 'Hi',
  // Sign-off abbreviations: MVH (med vänlig hälsning), VH, BR (best regards), KR (kind regards).
  'MVH', 'Mvh', 'VH', 'Vh', 'BR', 'KR']);

/**
 * Drops known non names and strips an English possessive, so "Sarah's" becomes "Sarah".
 */
export function refineModelSpans(text: string, spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const s of spans) {
    if (NOT_A_NAME.has(s.text)) continue;
    const possessive = /['’]s$/.exec(s.text);
    const end = possessive ? s.end - possessive[0].length : s.end;
    out.push({ ...s, end, text: text.slice(s.start, end) });
  }
  return out;
}

export function softmaxRows(data: ArrayLike<number>, rows: number, cols: number): Float32Array[] {
  const out: Float32Array[] = [];
  for (let r = 0; r < rows; r++) {
    const row = new Float32Array(cols);
    let max = -Infinity;
    for (let c = 0; c < cols; c++) max = Math.max(max, Number(data[r * cols + c]));
    let sum = 0;
    for (let c = 0; c < cols; c++) {
      row[c] = Math.exp(Number(data[r * cols + c]) - max);
      sum += row[c];
    }
    for (let c = 0; c < cols; c++) row[c] /= sum;
    out.push(row);
  }
  return out;
}

/**
 * Name models lean heavily on capital letters, so a signature in all caps ("MÄRTA HOLMGREN")
 * is often missed. This returns a copy of the text where every short line written entirely in
 * capitals is turned into title case ("Märta Holmgren"). Each character is changed in place, so
 * offsets in the copy match the original exactly. Normal sentences, and capitals inside them
 * such as GDPR or IBAN, are left alone.
 */
export function titleCaseShoutedLines(text: string, maxWords = 6): string {
  return text.replace(/[^\n]+/g, (line) => {
    const letters = line.match(/\p{L}/gu) ?? [];
    if (letters.length < 4) return line;
    if (letters.some((c) => c !== c.toUpperCase() || c === c.toLowerCase())) return line;
    const words = line.trim().split(/\s+/);
    if (words.length < 2 || words.length > maxWords) return line;
    let out = '';
    let startOfWord = true;
    for (const c of line) {
      const lower = c.toLowerCase();
      // Keep the character as it is if lower casing would change the length (rare, e.g. İ).
      out += startOfWord || lower.length !== c.length ? c : lower;
      startOfWord = !/[\p{L}\d]/u.test(c);
    }
    return out;
  });
}
