import type { Span } from '../types';
import { makeSpan } from './util';

/*
 * Dates of birth. A date on its own is not personal data (meetings, deadlines, invoices),
 * so a date only counts when a birth keyword stands right before it:
 *   "född 16 november 1990", "födelsedatum: 1990-11-16", "born on 16/11/1990", "DOB 11/16/1990".
 * Only the date itself is hidden; the keyword stays so the AI still knows what it is.
 */

const SV_MONTHS = 'januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december';
const EN_MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december';
const SHORT_MONTHS = 'jan|feb|mar|apr|jun|jul|aug|sep|sept|okt|oct|nov|dec';
const MONTH = String.raw`(?:${SV_MONTHS}|${EN_MONTHS}|${SHORT_MONTHS})\.?`;

const DAY = String.raw`(?:0?[1-9]|[12]\d|3[01])`;
const MON_NUM = String.raw`(?:0?[1-9]|1[0-2])`;
const YEAR = String.raw`(?:19|20)\d{2}`;

const DATE = [
  String.raw`${YEAR}[-/.]${MON_NUM}[-/.]${DAY}`, // 1990-11-16
  String.raw`${DAY}[-/.]${MON_NUM}[-/.]${YEAR}`, // 16/11/1990, 16.11.1990
  String.raw`${MON_NUM}/${DAY}/${YEAR}`, // 11/16/1990 (US)
  String.raw`${DAY}(?:st|nd|rd|th|:e|:a)?(?:\s+of)?\s+${MONTH}\s+${YEAR}`, // 16 november 1990, 16th of November 1990
  String.raw`${MONTH}\s+${DAY}(?:st|nd|rd|th)?,?\s+${YEAR}`, // November 16, 1990
].join('|');

const KEYWORD = [
  'född',
  'födelsedatum',
  'födelsedag',
  'födelsedagen',
  'born',
  'date of birth',
  'birth date',
  'birthdate',
  'birthday',
  String.raw`d\.?o\.?b\.?`,
].join('|');

// Keyword, then up to two connecting words ("on", "the", "den", "is"), then the date.
const BIRTHDATE = new RegExp(
  String.raw`(?<![\p{L}\d])(?:${KEYWORD})(?!\p{L})[\s:,-]*(?:(?:on|the|den|är|is|was|var)\s+){0,2}(?<date>${DATE})(?![\p{L}\d])`,
  'giu',
);

export function detectBirthdates(text: string): Span[] {
  const spans: Span[] = [];
  for (const m of text.matchAll(BIRTHDATE)) {
    const date = m.groups!.date;
    const start = m.index + m[0].length - date.length;
    spans.push(makeSpan(text, start, start + date.length, 'BIRTHDATE'));
  }
  return spans;
}
