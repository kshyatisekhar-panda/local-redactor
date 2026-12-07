// Interface text in English and Swedish. Static text in index.html carries data-i18n keys;
// text the code writes at runtime goes through t() and the helpers below.
import type { EntityType } from './core/types';

export type Lang = 'en' | 'sv';

const LANG_KEY = 'local-redactor:lang';

const en = {
  skip: 'Skip to the text box',
  'nav.theme.toLight': 'Switch to light theme',
  'nav.theme.toDark': 'Switch to dark theme',
  'nav.lang': 'Language',
  'model.title': 'Name detection model',
  'model.badge.rules': 'Names off',
  'model.badge.loading': 'Loading',
  'model.badge.error': 'Error',
  'model.load': 'Turn on name detection',
  'model.webgpu': 'WebGPU',
  'hero.kicker': 'Private by design',
  'hero.title.a': 'Share text with AI.',
  'hero.title.b': 'Keep the',
  'hero.title.hidden': 'personal data',
  'hero.lede':
    'Paste an email, a ticket or meeting notes. Names, phone numbers, personnummer and addresses become placeholders like <code>[PERSON_1]</code>. When the AI answers, put the real values back.',
  'hero.trust.1': 'Runs in this tab',
  'hero.trust.2': 'No server, no tracking',
  'hero.trust.3': 'Your text is never saved',
  'demo.label.before': 'You paste',
  'demo.label.after': 'The AI sees',
  'step1.title': 'Your text',
  'step1.sv': 'Swedish example',
  'step1.en': 'English example',
  'step1.clear': 'Clear',
  'step1.label': 'Text to redact',
  'step1.placeholder': 'Paste an email, a support ticket or meeting notes. Swedish and English both work.',
  'step1.hint': 'Tip: press <kbd>Ctrl</kbd> + <kbd>Enter</kbd> to copy the redacted text.',
  'step2.title': 'What the AI will see',
  'step2.view': 'View',
  'step2.tab.review': 'Review',
  'step2.tab.output': 'Redacted text',
  'step2.legend': 'Types to redact',
  'step2.help': 'Click a highlight to keep that value visible. Select any other text to hide it too.',
  'step2.hideAs.a': 'Hide',
  'step2.hideAs.b': 'as',
  'step2.type': 'Type',
  'step2.hideIt': 'Hide it',
  'step2.manual': 'Add a value by typing it',
  'step2.value': 'Value to hide',
  'step2.add': 'Add',
  'step2.outputLabel': 'Redacted text',
  'step2.outputPlaceholder': 'The redacted text appears here.',
  'step2.copy': 'Copy redacted text',
  'step2.empty': 'Highlights appear here.',
  'step3.title': 'Got an answer? Put the real values back',
  'step3.copy': 'Copy result',
  'step3.answer': "The AI's answer",
  'step3.answerPlaceholder': 'Paste the reply that contains [PERSON_1] and friends.',
  'step3.restored': 'With real values',
  'step3.restoredPlaceholder': 'The answer with names and numbers back in place.',
  'map.title': 'Placeholder mapping',
  'map.note': 'Kept in memory only. It is gone when you close or reload this tab, or press Forget everything.',
  'map.placeholder': 'Placeholder',
  'map.value': 'Real value',
  'map.forget': 'Forget everything',
  foot:
    'No backend, no analytics, no cookies. The page only connects to itself and to Hugging Face for the model files. Detection is good, not perfect: always read the result before you share it.',
};

type Key = keyof typeof en;

const sv: Record<Key, string> = {
  skip: 'Hoppa till textrutan',
  'nav.theme.toLight': 'Byt till ljust tema',
  'nav.theme.toDark': 'Byt till mörkt tema',
  'nav.lang': 'Språk',
  'model.title': 'Modell för namn',
  'model.badge.rules': 'Namn av',
  'model.badge.loading': 'Laddar',
  'model.badge.error': 'Fel',
  'model.load': 'Slå på namnigenkänning',
  'model.webgpu': 'WebGPU',
  'hero.kicker': 'Privat från början',
  'hero.title.a': 'Dela text med AI.',
  'hero.title.b': 'Behåll',
  'hero.title.hidden': 'personuppgifterna',
  'hero.lede':
    'Klistra in ett mejl, ett ärende eller mötesanteckningar. Namn, telefonnummer, personnummer och adresser blir platshållare som <code>[PERSON_1]</code>. När AI:n svarar sätter du tillbaka de riktiga uppgifterna.',
  'hero.trust.1': 'Körs i den här fliken',
  'hero.trust.2': 'Ingen server, ingen spårning',
  'hero.trust.3': 'Din text sparas aldrig',
  'demo.label.before': 'Du klistrar in',
  'demo.label.after': 'AI:n ser',
  'step1.title': 'Din text',
  'step1.sv': 'Svenskt exempel',
  'step1.en': 'Engelskt exempel',
  'step1.clear': 'Rensa',
  'step1.label': 'Text att maskera',
  'step1.placeholder': 'Klistra in ett mejl, ett supportärende eller mötesanteckningar. Svenska och engelska fungerar.',
  'step1.hint': 'Tips: tryck <kbd>Ctrl</kbd> + <kbd>Enter</kbd> för att kopiera den maskerade texten.',
  'step2.title': 'Det här ser AI:n',
  'step2.view': 'Visa',
  'step2.tab.review': 'Granska',
  'step2.tab.output': 'Maskerad text',
  'step2.legend': 'Typer att maskera',
  'step2.help': 'Klicka på en markering för att visa värdet. Markera annan text med musen för att dölja den också.',
  'step2.hideAs.a': 'Dölj',
  'step2.hideAs.b': 'som',
  'step2.type': 'Typ',
  'step2.hideIt': 'Dölj',
  'step2.manual': 'Lägg till ett värde genom att skriva det',
  'step2.value': 'Värde att dölja',
  'step2.add': 'Lägg till',
  'step2.outputLabel': 'Maskerad text',
  'step2.outputPlaceholder': 'Den maskerade texten visas här.',
  'step2.copy': 'Kopiera maskerad text',
  'step2.empty': 'Markeringar visas här.',
  'step3.title': 'Fått ett svar? Sätt tillbaka de riktiga uppgifterna',
  'step3.copy': 'Kopiera resultat',
  'step3.answer': 'AI:ns svar',
  'step3.answerPlaceholder': 'Klistra in svaret som innehåller [PERSON_1] och de andra.',
  'step3.restored': 'Med riktiga uppgifter',
  'step3.restoredPlaceholder': 'Svaret med namn och nummer på plats igen.',
  'map.title': 'Platshållare',
  'map.note': 'Finns bara i minnet. Den försvinner när du stänger eller laddar om fliken, eller trycker på Glöm allt.',
  'map.placeholder': 'Platshållare',
  'map.value': 'Riktigt värde',
  'map.forget': 'Glöm allt',
  foot:
    'Ingen server, ingen analys, inga kakor. Sidan ansluter bara till sig själv och till Hugging Face för modellfilerna. Igenkänningen är bra men inte perfekt: läs alltid resultatet innan du delar det.',
};

const DICTS: Record<Lang, Record<Key, string>> = { en, sv };

const TYPE_LABELS_I18N: Record<Lang, Record<EntityType, string>> = {
  en: {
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
  },
  sv: {
    PERSON: 'Person',
    ORG: 'Organisation',
    LOCATION: 'Plats',
    ADDRESS: 'Adress',
    POSTCODE: 'Postnummer',
    EMAIL: 'E-post',
    PHONE: 'Telefon',
    PERSONNUMMER: 'Personnummer',
    SAMORDNINGSNUMMER: 'Samordningsnummer',
    ORGNR: 'Org.nr',
    BIRTHDATE: 'Födelsedatum',
    IBAN: 'IBAN',
    CARD: 'Kortnummer',
    IP: 'IP-adress',
    URL: 'Personlig länk',
    OTHER: 'Övrigt',
  },
};

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'sv') return saved;
  } catch {
    /* storage can be blocked */
  }
  return navigator.language?.toLowerCase().startsWith('sv') ? 'sv' : 'en';
}

export let lang: Lang = initialLang();

export function t(key: Key): string {
  return DICTS[lang][key];
}

export function typeLabel(type: EntityType): string {
  return TYPE_LABELS_I18N[lang][type];
}

export function setLang(next: Lang) {
  lang = next;
  try {
    localStorage.setItem(LANG_KEY, next);
  } catch {
    /* storage can be blocked */
  }
  applyStatic();
}

/** Fills every data-i18n element. Only our own dictionary strings are used as HTML. */
export function applyStatic() {
  document.documentElement.lang = lang;
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) el.textContent = t(el.dataset.i18n as Key);
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml as Key);
  for (const el of document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-i18n-placeholder]'))
    el.placeholder = t(el.dataset.i18nPlaceholder as Key);
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n-aria]'))
    el.setAttribute('aria-label', t(el.dataset.i18nAria as Key));
  for (const el of document.querySelectorAll<HTMLButtonElement>('[data-lang]'))
    el.setAttribute('aria-pressed', String(el.dataset.lang === lang));
}

/* Sentences the code builds at runtime ------------------------------------------------ */

export const msg = {
  hidden: (n: number, modelReady: boolean) =>
    lang === 'sv'
      ? `${n} ${n === 1 ? 'värde dolt' : 'värden dolda'}${modelReady ? '' : '. Namn kontrolleras först när namnigenkänning är på.'}`
      : `${n} ${n === 1 ? 'value' : 'values'} hidden${modelReady ? '' : '. Names are not checked until name detection is on.'}`,
  restored: (n: number) =>
    lang === 'sv'
      ? `${n} ${n === 1 ? 'platshållare återställd' : 'platshållare återställda'}.`
      : `${n} ${n === 1 ? 'placeholder' : 'placeholders'} restored.`,
  unknown: (list: string) => (lang === 'sv' ? `Finns inte i den här sessionen: ${list}.` : `Not in this session: ${list}.`),
  inMemory: (n: number) => (lang === 'sv' ? `${n} i minnet` : `${n} in memory`),
  kept: (label: string) =>
    lang === 'sv' ? `${label}, visas. Välj för att dölja igen.` : `${label}, kept visible. Select to hide it again.`,
  becomes: (label: string, ph: string) =>
    lang === 'sv' ? `${label}, blir ${ph}. Välj för att visa värdet.` : `${label}, becomes ${ph}. Select to keep it visible.`,
  keptList: () => (lang === 'sv' ? 'Visas:' : 'Kept visible:'),
  addedList: () => (lang === 'sv' ? 'Tillagda av dig:' : 'Added by you:'),
  hideAgain: () => (lang === 'sv' ? 'Dölj igen' : 'Hide again'),
  remove: () => (lang === 'sv' ? 'Ta bort' : 'Remove'),
  hiding: (v: string) => (lang === 'sv' ? `Döljer "${v}" överallt i texten` : `Hiding "${v}" everywhere in the text`),
  copied: (what: 'redacted' | 'restored') =>
    lang === 'sv'
      ? what === 'redacted'
        ? 'Maskerad text kopierad'
        : 'Återställd text kopierad'
      : what === 'redacted'
        ? 'Redacted text copied'
        : 'Restored text copied',
  cleared: () => (lang === 'sv' ? 'Text och platshållare rensade ur minnet' : 'Text and mapping cleared from memory'),
  checking: () => (lang === 'sv' ? 'Kontrollerar namn…' : 'Checking names…'),
  checkedIn: (ms: number) => (lang === 'sv' ? `Namn kontrollerade på ${ms} ms` : `Names checked in ${ms} ms`),
  checkFailed: (m: string) => (lang === 'sv' ? `Namnkontrollen misslyckades: ${m}` : `Name check failed: ${m}`),
  rulesText: (mb: number) =>
    lang === 'sv'
      ? `Namn hittas inte än. Nummer, e-post och adresser gör det. Namnigenkänningen laddar ner ${mb} MB en gång och körs sedan här.`
      : `Names are not detected yet. Numbers, emails and addresses are. Name detection downloads ${mb} MB once, then runs here.`,
  loadTitle: (wasm: number, gpu: number) =>
    lang === 'sv'
      ? `Laddar ner cirka ${wasm} MB med WASM eller ${gpu} MB med WebGPU, en gång`
      : `Downloads about ${wasm} MB on WASM or ${gpu} MB on WebGPU, once`,
  starting: () => (lang === 'sv' ? 'Startar modellen…' : 'Starting the model…'),
  status: (m: string) => {
    if (lang !== 'sv') return `${m}…`;
    if (m.includes('WebGPU')) return 'Laddar modellen med WebGPU…';
    if (m.includes('WASM')) return 'Laddar modellen med WASM…';
    return `${m}…`;
  },
  downloading: (a: string, b: string) =>
    lang === 'sv' ? `Laddar ner ${a} av ${b} MB (bara första gången)` : `Downloading ${a} of ${b} MB (only the first time)`,
  readyBadge: (where: string) =>
    lang === 'sv'
      ? `Namn kontrolleras${where.startsWith('WebGPU') ? ' (grafikkort)' : ' (processor)'}`
      : `Names checked${where.startsWith('WebGPU') ? ' (graphics card)' : ' (CPU)'}`,
  readyText: (where: string, dtype: string, secs: string, note?: string) =>
    (lang === 'sv'
      ? `Namnmodellen är klar med ${where}, ${dtype}-vikter, laddad på ${secs} s.`
      : `Name model ready on ${where}, ${dtype} weights, loaded in ${secs} s.`) + (note ? ` ${note}` : ''),
  startFailed: (m: string) => (lang === 'sv' ? `Modellen kunde inte starta: ${m}` : `The model could not start: ${m}`),
  loadFailed: (m: string) =>
    lang === 'sv'
      ? `Kunde inte ladda modellen: ${m}. Reglerna fungerar ändå.`
      : `Could not load the model: ${m}. Rules still work.`,
};
