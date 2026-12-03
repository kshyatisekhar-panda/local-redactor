import './styles.css';
import { DEFAULT_MODEL, NER_MODELS } from './core/models';
import { detectAll, ignoreKey, type UserTerm } from './core/pipeline';
import { ENTITY_TYPES, type EntityType, type Span } from './core/types';
import { applyStatic, lang, msg, setLang, t, typeLabel, type Lang } from './i18n';
import { Vault, redact, restore } from './core/vault';
import { EXAMPLES } from './examples';
import type { FromWorker, ToWorker } from './worker/protocol';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const els = {
  input: $<HTMLTextAreaElement>('input'),
  review: $<HTMLDivElement>('review'),
  legend: $<HTMLDivElement>('legend'),
  output: $<HTMLTextAreaElement>('output'),
  outputSummary: $<HTMLParagraphElement>('output-summary'),
  answer: $<HTMLTextAreaElement>('answer'),
  restored: $<HTMLTextAreaElement>('restored'),
  restoreSummary: $<HTMLParagraphElement>('restore-summary'),
  detectStatus: $<HTMLSpanElement>('detect-status'),
  selectionBar: $<HTMLDivElement>('selection-bar'),
  selectionText: $<HTMLElement>('selection-text'),
  selectionType: $<HTMLSelectElement>('selection-type'),
  selectionAdd: $<HTMLButtonElement>('selection-add'),
  termForm: $<HTMLFormElement>('term-form'),
  termText: $<HTMLInputElement>('term-text'),
  termType: $<HTMLSelectElement>('term-type'),
  choices: $<HTMLDivElement>('choices'),
  mappingBody: $<HTMLTableSectionElement>('mapping-body'),
  mappingCount: $<HTMLSpanElement>('mapping-count'),
  modelBadge: $<HTMLSpanElement>('model-badge'),
  modelText: $<HTMLSpanElement>('model-text'),
  modelLoad: $<HTMLButtonElement>('model-load'),
  modelWebGpu: $<HTMLInputElement>('model-webgpu'),
  modelProgress: $<HTMLDivElement>('model-progress'),
  modelProgressBar: $<HTMLSpanElement>('model-progress-bar'),
  modelProgressText: $<HTMLSpanElement>('model-progress-text'),
  toast: $<HTMLDivElement>('toast'),
};

/** Colour groups for the highlights. */
const GROUP: Record<EntityType, string> = {
  PERSON: 'person',
  ORG: 'org',
  LOCATION: 'place',
  ADDRESS: 'place',
  POSTCODE: 'place',
  EMAIL: 'contact',
  PHONE: 'contact',
  URL: 'contact',
  IP: 'contact',
  PERSONNUMMER: 'id',
  SAMORDNINGSNUMMER: 'id',
  ORGNR: 'id',
  BIRTHDATE: 'id',
  IBAN: 'money',
  CARD: 'money',
  OTHER: 'other',
};

// Everything below lives in memory only. Nothing about the text is ever written to storage.
const state = {
  text: '',
  modelSpans: [] as Span[],
  userTerms: [] as UserTerm[],
  /** Values the user chose to keep visible: key from ignoreKey() to the value as shown. */
  ignored: new Map<string, string>(),
  disabledTypes: new Set<EntityType>(),
  /** Values copied out so far keep their placeholders for the rest of the session. */
  sessionVault: new Vault(),
  /** The vault behind what is on screen right now: the session vault plus any new values. */
  previewVault: new Vault(),
  spans: [] as Span[],
  modelReady: false,
  pendingId: 0,
};

// A per viewer convenience: if name detection was on last time, turn it on again. The model
// itself is cached by the browser, so this does not download it twice.
const PREF_KEY = 'local-redactor:model-enabled';
function readPref(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) === '1';
  } catch {
    return false;
  }
}
function writePref(on: boolean) {
  try {
    if (on) localStorage.setItem(PREF_KEY, '1');
    else localStorage.removeItem(PREF_KEY);
  } catch {
    /* storage can be blocked, which is fine */
  }
}

/* Model worker ---------------------------------------------------------------------- */

let worker: Worker | null = null;
const modelCfg = NER_MODELS[DEFAULT_MODEL];

type Kind = '' | 'ready' | 'error';
let modelView: { badge: () => string; text: () => string; kind: Kind } = {
  badge: () => t('model.badge.rules'),
  text: () => msg.rulesText(modelCfg.downloadMb.wasm),
  kind: '',
};
function setModelUi(badge: () => string, text: () => string, kind: Kind = '') {
  modelView = { badge, text, kind };
  renderModelUi();
}
function renderModelUi() {
  els.modelBadge.textContent = modelView.badge();
  els.modelBadge.className = `badge ${modelView.kind}`.trim();
  els.modelText.textContent = modelView.text();
  // Once ready, the technical details move into the badge's tooltip.
  els.modelBadge.title = modelView.kind === 'ready' ? modelView.text() : '';
  els.modelLoad.title = msg.loadTitle(modelCfg.downloadMb.wasm, modelCfg.downloadMb.webgpu);
}

function startModel() {
  if (worker) return;
  els.modelLoad.disabled = true;
  els.modelWebGpu.disabled = true;
  els.modelProgress.hidden = false;
  setModelUi(() => t('model.badge.loading'), msg.starting);
  worker = new Worker(new URL('./worker/ner.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<FromWorker>) => onWorkerMessage(e.data);
  worker.onerror = (e) => {
    setModelUi(() => t('model.badge.error'), () => msg.startFailed(e.message), 'error');
    els.modelLoad.disabled = false;
  };
  const loadMsg: ToWorker = { type: 'load', modelKey: modelCfg.key, preferWebGpu: els.modelWebGpu.checked };
  worker.postMessage(loadMsg);
}

const mb = (bytes: number) => (bytes / 1_000_000).toFixed(0);

function onWorkerMessage(m: FromWorker) {
  switch (m.type) {
    case 'progress': {
      const pct = m.total ? Math.min(100, (m.loaded / m.total) * 100) : 0;
      els.modelProgressBar.style.width = `${pct.toFixed(1)}%`;
      els.modelProgressText.textContent = msg.downloading(mb(m.loaded), mb(m.total));
      break;
    }
    case 'status':
      setModelUi(() => t('model.badge.loading'), () => msg.status(m.message));
      break;
    case 'ready': {
      state.modelReady = true;
      writePref(true);
      els.modelProgress.hidden = true;
      els.modelLoad.hidden = true;
      els.modelWebGpu.closest('label')!.hidden = true;
      const where = m.device === 'webgpu' ? 'WebGPU' : 'WASM (CPU)';
      setModelUi(
        () => msg.readyBadge(where),
        () => msg.readyText(where, m.dtype, (m.loadMs / 1000).toFixed(1), m.note),
        'ready',
      );
      requestModel();
      break;
    }
    case 'result':
      if (m.id !== state.pendingId) return;
      state.modelSpans = m.spans;
      els.detectStatus.textContent = msg.checkedIn(Math.round(m.ms));
      update();
      break;
    case 'error':
      if (m.id !== undefined) {
        els.detectStatus.textContent = msg.checkFailed(m.message);
        return;
      }
      state.modelReady = false;
      els.modelProgress.hidden = true;
      els.modelLoad.disabled = false;
      els.modelWebGpu.disabled = false;
      worker?.terminate();
      worker = null;
      setModelUi(() => t('model.badge.error'), () => msg.loadFailed(m.message), 'error');
      break;
  }
}

let modelTimer: number | undefined;
function requestModel() {
  if (!worker || !state.modelReady) return;
  window.clearTimeout(modelTimer);
  const id = ++state.pendingId;
  if (!state.text.trim()) {
    state.modelSpans = [];
    els.detectStatus.textContent = '';
    return;
  }
  els.detectStatus.textContent = msg.checking();
  modelTimer = window.setTimeout(() => {
    const detectMsg: ToWorker = { type: 'detect', id, text: state.text };
    worker!.postMessage(detectMsg);
  }, 350);
}

/* Detection and rendering ----------------------------------------------------------- */

function update() {
  const base = { modelSpans: state.modelSpans, userTerms: state.userTerms, disabledTypes: state.disabledTypes };
  const shown = detectAll(state.text, base);
  const counts = new Map<EntityType, number>();
  for (const s of detectAll(state.text, { modelSpans: state.modelSpans, userTerms: state.userTerms })) {
    counts.set(s.type, (counts.get(s.type) ?? 0) + 1);
  }
  state.spans = shown.filter((s) => s.source === 'user' || !state.ignored.has(ignoreKey(s.type, s.text)));
  state.previewVault = state.sessionVault.clone();
  els.output.value = redact(state.text, state.spans, state.previewVault);

  renderReview(shown);
  renderLegend(counts);
  renderChoices();
  renderMapping();
  updateRestore();

  const n = state.spans.length;
  els.outputSummary.textContent = state.text.trim()
    ? msg.hidden(n, state.modelReady)
    : '';
}

function renderReview(spans: Span[]) {
  const frag = document.createDocumentFragment();
  let cursor = 0;
  const text = state.text;
  const plain = (start: number, end: number) => {
    if (end <= start) return;
    const node = document.createElement('span');
    node.dataset.start = String(start);
    node.textContent = text.slice(start, end);
    frag.append(node);
  };
  const vault = state.previewVault;
  for (const s of spans) {
    plain(cursor, s.start);
    const kept = s.source !== 'user' && state.ignored.has(ignoreKey(s.type, s.text));
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hl${kept ? ' kept' : ''}${s.source === 'user' ? ' user' : ''}`;
    btn.dataset.group = GROUP[s.type];
    btn.dataset.start = String(s.start);
    btn.dataset.type = s.type;
    btn.dataset.value = s.text;
    btn.dataset.source = s.source;
    btn.textContent = s.text;
    const label = typeLabel(s.type);
    const placeholder = kept ? '' : vault.placeholderFor(s.type, s.text);
    btn.title = kept ? msg.kept(label) : msg.becomes(label, placeholder);
    btn.setAttribute('aria-label', `${s.text}: ${btn.title}`);
    btn.setAttribute('aria-pressed', String(!kept));
    frag.append(btn);
    cursor = s.end;
  }
  plain(cursor, text.length);
  els.review.replaceChildren(frag);
}

function renderLegend(counts: Map<EntityType, number>) {
  const frag = document.createDocumentFragment();
  for (const type of ENTITY_TYPES) {
    const n = counts.get(type) ?? 0;
    if (!n && !state.disabledTypes.has(type)) continue;
    const label = document.createElement('label');
    label.className = 'chip';
    label.dataset.group = GROUP[type];
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = !state.disabledTypes.has(type);
    input.addEventListener('change', () => {
      if (input.checked) state.disabledTypes.delete(type);
      else state.disabledTypes.add(type);
      update();
    });
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.setAttribute('aria-hidden', 'true');
    label.append(input, sw, `${typeLabel(type)} ${n}`);
    frag.append(label);
  }
  els.legend.replaceChildren(frag);
}

function renderChoices() {
  const frag = document.createDocumentFragment();
  const list = (title: string, items: { text: string; action: string; onClick: () => void }[]) => {
    if (!items.length) return;
    const wrap = document.createElement('div');
    const ul = document.createElement('ul');
    ul.className = 'choice-list';
    ul.setAttribute('aria-label', title);
    const head = document.createElement('li');
    head.className = 'muted';
    head.style.background = 'none';
    head.style.border = '0';
    head.textContent = title;
    ul.append(head);
    for (const item of items) {
      const li = document.createElement('li');
      li.append(item.text);
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = item.action;
      b.setAttribute('aria-label', `${item.action}: ${item.text}`);
      b.addEventListener('click', item.onClick);
      li.append(b);
      ul.append(li);
    }
    wrap.append(ul);
    frag.append(wrap);
  };
  list(
    msg.keptList(),
    [...state.ignored].map(([key, value]) => {
      return {
        text: value,
        action: msg.hideAgain(),
        onClick: () => {
          state.ignored.delete(key);
          update();
        },
      };
    }),
  );
  list(
    msg.addedList(),
    state.userTerms.map((t, i) => ({
      text: `${t.text} (${typeLabel(t.type)})`,
      action: msg.remove(),
      onClick: () => {
        state.userTerms.splice(i, 1);
        update();
      },
    })),
  );
  els.choices.replaceChildren(frag);
}

function renderMapping() {
  const entries = state.previewVault.entries();
  els.mappingCount.textContent = entries.length ? msg.inMemory(entries.length) : '';
  const frag = document.createDocumentFragment();
  for (const e of entries) {
    const tr = document.createElement('tr');
    const a = document.createElement('td');
    a.textContent = e.placeholder;
    const b = document.createElement('td');
    b.textContent = e.value;
    tr.append(a, b);
    frag.append(tr);
  }
  els.mappingBody.replaceChildren(frag);
}

function updateRestore() {
  const answer = els.answer.value;
  if (!answer.trim()) {
    els.restored.value = '';
    els.restoreSummary.textContent = '';
    return;
  }
  const result = restore(answer, state.previewVault);
  els.restored.value = result.text;
  const parts = [msg.restored(result.restored)];
  if (result.unknown.length) parts.push(msg.unknown(result.unknown.join(', ')));
  els.restoreSummary.textContent = parts.join(' ');
}

/* Interaction ----------------------------------------------------------------------- */

function setText(text: string) {
  // Keep model spans whose text still sits at the same place, so names do not flicker
  // while the model looks at the new version.
  state.modelSpans = state.modelSpans.filter((s) => text.slice(s.start, s.end) === s.text);
  state.text = text;
  update();
  requestModel();
}

els.input.addEventListener('input', () => setText(els.input.value));

for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-example]')) {
  btn.addEventListener('click', () => {
    els.input.value = EXAMPLES[btn.dataset.example as keyof typeof EXAMPLES];
    setText(els.input.value);
    els.input.focus();
  });
}

$('clear-input').addEventListener('click', () => {
  els.input.value = '';
  setText('');
  els.input.focus();
});

els.review.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button.hl');
  if (!btn) return;
  const type = btn.dataset.type as EntityType;
  const value = btn.dataset.value!;
  if (btn.dataset.source === 'user') {
    state.userTerms = state.userTerms.filter((t) => !(t.text === value && t.type === type));
  } else {
    const key = ignoreKey(type, value);
    if (state.ignored.has(key)) state.ignored.delete(key);
    else state.ignored.set(key, value);
  }
  const start = btn.dataset.start;
  update();
  // Keep keyboard focus on the same highlight after the re-render.
  els.review.querySelector<HTMLButtonElement>(`button.hl[data-start="${start}"]`)?.focus();
});

/** Converts a DOM selection inside the review panel into text offsets. */
function selectionOffsets(): { start: number; end: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!els.review.contains(range.commonAncestorContainer)) return null;
  const toOffset = (node: Node, offset: number): number | null => {
    const el = (node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element))?.closest<HTMLElement>('[data-start]');
    if (!el) return node === els.review ? (offset === 0 ? 0 : state.text.length) : null;
    return Number(el.dataset.start) + (node.nodeType === Node.TEXT_NODE ? offset : 0);
  };
  const start = toOffset(range.startContainer, range.startOffset);
  const end = toOffset(range.endContainer, range.endOffset);
  if (start === null || end === null || end <= start) return null;
  return { start, end };
}

let pendingSelection = '';
function onSelectionChange() {
  const off = selectionOffsets();
  const value = off ? state.text.slice(off.start, off.end).trim() : '';
  if (value.length < 2) {
    els.selectionBar.hidden = true;
    pendingSelection = '';
    return;
  }
  pendingSelection = value;
  els.selectionText.textContent = value.length > 60 ? `${value.slice(0, 57)}…` : value;
  els.selectionBar.hidden = false;
}
document.addEventListener('selectionchange', () => {
  // The bar's own controls take focus away from the review panel, which must not hide it.
  if (els.selectionBar.contains(document.activeElement)) return;
  onSelectionChange();
});

function addTerm(text: string, type: EntityType) {
  const value = text.trim();
  if (!value) return;
  if (!state.userTerms.some((t) => t.text === value && t.type === type)) state.userTerms.push({ text: value, type });
  update();
  toast(msg.hiding(value));
}

els.selectionAdd.addEventListener('click', () => {
  addTerm(pendingSelection, els.selectionType.value as EntityType);
  els.selectionBar.hidden = true;
  window.getSelection()?.removeAllRanges();
});

els.termForm.addEventListener('submit', (e) => {
  e.preventDefault();
  addTerm(els.termText.value, els.termType.value as EntityType);
  els.termText.value = '';
});

function fillTypeSelects() {
  for (const select of [els.selectionType, els.termType]) {
    const current = select.value;
    select.replaceChildren();
    for (const type of ['PERSON', 'ORG', 'LOCATION', 'ADDRESS', 'EMAIL', 'PHONE', 'OTHER'] as EntityType[]) {
      const opt = document.createElement('option');
      opt.value = type;
      opt.textContent = typeLabel(type);
      select.append(opt);
    }
    if (current) select.value = current;
  }
}

async function copy(text: string, what: 'redacted' | 'restored') {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Older browsers, or a blocked clipboard: fall back to selecting the text.
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.append(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  toast(msg.copied(what));
}

function copyOutput() {
  // From now on the values in this text keep their placeholders, even if you paste
  // another text later. That way an answer about either text restores correctly.
  state.sessionVault = state.previewVault.clone();
  void copy(els.output.value, 'redacted');
}

$('copy-output').addEventListener('click', copyOutput);
$('copy-restored').addEventListener('click', () => void copy(els.restored.value, 'restored'));
els.input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    copyOutput();
  }
});
els.answer.addEventListener('input', updateRestore);

$('forget').addEventListener('click', () => {
  state.sessionVault.clear();
  state.previewVault.clear();
  state.userTerms = [];
  state.ignored.clear();
  state.modelSpans = [];
  els.input.value = '';
  els.answer.value = '';
  setText('');
  toast(msg.cleared());
});

els.modelLoad.setAttribute('aria-describedby', 'model-text');
els.modelLoad.addEventListener('click', startModel);

let toastTimer: number | undefined;
function toast(message: string) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => els.toast.classList.remove('show'), 1800);
}

/* Language and theme ------------------------------------------------------------------ */

function applyLang() {
  applyStatic();
  els.review.dataset.empty = t('step2.empty');
  fillTypeSelects();
  renderModelUi();
  renderThemeButton();
  update();
}

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-lang]')) {
  b.addEventListener('click', () => {
    if (b.dataset.lang === lang) return;
    setLang(b.dataset.lang as Lang);
    applyLang();
  });
}

const THEME_KEY = 'local-redactor:theme';
const themeBtn = $<HTMLButtonElement>('theme-toggle');
function currentTheme(): 'light' | 'dark' {
  const set = document.documentElement.dataset.theme;
  if (set === 'light' || set === 'dark') return set;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function renderThemeButton() {
  const label = currentTheme() === 'dark' ? t('nav.theme.toLight') : t('nav.theme.toDark');
  themeBtn.setAttribute('aria-label', label);
  themeBtn.title = label;
}
themeBtn.addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* storage can be blocked */
  }
  renderThemeButton();
});
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderThemeButton);

applyLang();
if (readPref()) startModel();

/* View tabs: review highlights or the redacted text ----------------------------------- */

const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-tab]')];
function showTab(name: string) {
  for (const t of tabs) {
    const on = t.dataset.tab === name;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    $(`pane-${t.dataset.tab}`).hidden = !on;
  }
}
for (const t of tabs) {
  t.addEventListener('click', () => showTab(t.dataset.tab!));
  t.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const i = tabs.indexOf(t);
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    showTab(next.dataset.tab!);
    next.focus();
  });
}
showTab('review');
