/** Every kind of personal data the redactor knows about. */
export const ENTITY_TYPES = [
  'PERSON',
  'ORG',
  'LOCATION',
  'ADDRESS',
  'POSTCODE',
  'EMAIL',
  'PHONE',
  'PERSONNUMMER',
  'SAMORDNINGSNUMMER',
  'ORGNR',
  'BIRTHDATE',
  'IBAN',
  'CARD',
  'IP',
  'URL',
  'OTHER',
] as const;

export type EntityType = (typeof ENTITY_TYPES)[number];

/** Where a detection came from. */
export type SpanSource = 'rule' | 'model' | 'user' | 'repeat';

export interface Span {
  /** Start offset in the original text, inclusive. */
  start: number;
  /** End offset in the original text, exclusive. */
  end: number;
  type: EntityType;
  /** The exact substring text.slice(start, end). */
  text: string;
  source: SpanSource;
  /** Model confidence between 0 and 1. Rules report 1. */
  score: number;
}

/** Entity types produced by the rule detectors. */
export const RULE_TYPES: EntityType[] = [
  'EMAIL',
  'URL',
  'IBAN',
  'CARD',
  'PERSONNUMMER',
  'SAMORDNINGSNUMMER',
  'ORGNR',
  'BIRTHDATE',
  'IP',
  'PHONE',
  'ADDRESS',
  'POSTCODE',
];

/** Entity types produced by the language model. */
export const MODEL_TYPES: EntityType[] = ['PERSON', 'ORG', 'LOCATION'];

export const TYPE_LABELS: Record<EntityType, string> = {
  PERSON: 'Person',
  ORG: 'Organisation',
  LOCATION: 'Place',
  ADDRESS: 'Address',
  POSTCODE: 'Postcode',
  EMAIL: 'Email',
  PHONE: 'Phone',
  PERSONNUMMER: 'Personnummer',
  SAMORDNINGSNUMMER: 'Samordningsnummer',
  ORGNR: 'Org. number',
  BIRTHDATE: 'Date of birth',
  IBAN: 'IBAN',
  CARD: 'Card number',
  IP: 'IP address',
  URL: 'Personal URL',
  OTHER: 'Other',
};
