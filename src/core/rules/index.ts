import type { Span } from '../types';
import { detectAddresses, detectPostcodes } from './address';
import { detectBirthdates } from './birthdate';
import { detectEmails, detectIps, detectPhones, detectUrls } from './contact';
import { detectCards, detectIbans } from './finance';
import { detectSwedishIds } from './personnummer';

export { luhnValid, ibanValid } from './checksums';
export { parsePersonnummer, parseOrgnr } from './personnummer';

/** Runs every rule detector. The result may contain overlaps; see resolveOverlaps. */
export function detectRules(text: string): Span[] {
  return [
    ...detectEmails(text),
    ...detectUrls(text),
    ...detectIbans(text),
    ...detectCards(text),
    ...detectSwedishIds(text),
    ...detectBirthdates(text),
    ...detectIps(text),
    ...detectPhones(text),
    ...detectAddresses(text),
    ...detectPostcodes(text),
  ];
}
