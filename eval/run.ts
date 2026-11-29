/**
 * Measures the detectors on the synthetic set in eval/data/dataset.json.
 *
 *   npm run eval                       rules only, then rules plus the default model
 *   npm run eval -- --rules-only       rules only
 *   npm run eval -- --model mbert-hrl  rules plus another model from src/core/models.ts
 *   npm run eval -- --compare          every model in src/core/models.ts
 *   npm run eval -- --set hard         the hand written hard cases instead of the synthetic set
 *   npm run eval -- --dtype fp16       other weights, for example the ones used on WebGPU
 *
 * The model runs in onnxruntime-node on the CPU with the same weights the browser uses on
 * WASM, through the same decoding code (src/core/ner-runner.ts).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DEFAULT_MODEL, NER_MODELS, type NerModelConfig } from '../src/core/models';
import { runNer } from '../src/core/ner-runner';
import { detectAll } from '../src/core/pipeline';
import { ENTITY_TYPES, MODEL_TYPES, type EntityType, type Span } from '../src/core/types';
import type { Example, GoldSpan } from './generate';

const args = process.argv.slice(2);
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const setName = arg('--set') ?? 'synthetic';
const dtypeOverride = arg('--dtype');

const root = fileURLToPath(new URL('.', import.meta.url));

interface HardCase {
  id: string;
  lang: 'sv' | 'en';
  text: string;
  labels: [EntityType, string][];
}

/**
 * The hard set lists labels as substrings. Every whole word occurrence is labelled, longest
 * labels first, so "hope" inside "hope.gallagher@example.net" stays part of the email.
 */
function loadHard(): Example[] {
  const cases: HardCase[] = JSON.parse(readFileSync(`${root}data/hard.json`, 'utf8'));
  return cases.map((c) => {
    const spans: GoldSpan[] = [];
    for (const [type, value] of [...c.labels].sort((a, b) => b[1].length - a[1].length)) {
      let from = 0;
      let found = false;
      for (;;) {
        const idx = c.text.indexOf(value, from);
        if (idx === -1) break;
        from = idx + 1;
        const end = idx + value.length;
        const edge = (ch: string | undefined) => ch === undefined || !/[\p{L}\d]/u.test(ch);
        if (!edge(c.text[idx - 1]) || !edge(c.text[end])) continue;
        if (spans.some((s) => s.start < end && idx < s.end)) continue;
        spans.push({ start: idx, end, type, text: value });
        found = true;
      }
      if (!found) throw new Error(`${c.id}: label "${value}" not found in text`);
    }
    return { id: c.id, lang: c.lang, kind: 'hard', text: c.text, spans: spans.sort((a, b) => a.start - b.start) };
  });
}

const dataset: Example[] = setName === 'hard' ? loadHard() : JSON.parse(readFileSync(`${root}data/dataset.json`, 'utf8'));

interface Counts {
  tp: number;
  fp: number;
  fn: number;
}

interface Report {
  name: string;
  examples: number;
  perType: Partial<Record<EntityType, Counts>>;
  perLang: Record<string, Counts>;
  /** Only the types the model is responsible for: PERSON, ORG and LOCATION. */
  names: Counts;
  overall: Counts;
  chars: { goldChars: number; coveredChars: number; predictedChars: number; correctChars: number };
  msPerText: number;
  errors: string[];
}

function prf(c: Counts) {
  const p = c.tp + c.fp ? c.tp / (c.tp + c.fp) : 0;
  const r = c.tp + c.fn ? c.tp / (c.tp + c.fn) : 0;
  const f = p + r ? (2 * p * r) / (p + r) : 0;
  return { p, r, f };
}

function score(name: string, predictions: Span[][], ms: number): Report {
  const perType: Partial<Record<EntityType, Counts>> = {};
  const overall: Counts = { tp: 0, fp: 0, fn: 0 };
  const names: Counts = { tp: 0, fp: 0, fn: 0 };
  const perLang: Record<string, Counts> = {};
  const chars = { goldChars: 0, coveredChars: 0, predictedChars: 0, correctChars: 0 };
  const errors: string[] = [];
  let lang = '';
  const bump = (t: EntityType, k: keyof Counts) => {
    perType[t] ??= { tp: 0, fp: 0, fn: 0 };
    perType[t][k]++;
    overall[k]++;
    perLang[lang] ??= { tp: 0, fp: 0, fn: 0 };
    perLang[lang][k]++;
    if (MODEL_TYPES.includes(t)) names[k]++;
  };
  dataset.forEach((ex, i) => {
    lang = ex.lang;
    const pred = predictions[i];
    const key = (s: { start: number; end: number; type: string }) => `${s.start}:${s.end}:${s.type}`;
    const goldKeys = new Set(ex.spans.map(key));
    const predKeys = new Set(pred.map(key));
    for (const g of ex.spans) {
      if (predKeys.has(key(g))) bump(g.type, 'tp');
      else {
        bump(g.type, 'fn');
        const near = pred.find((p) => p.start < g.end && g.start < p.end);
        errors.push(`${ex.id}  MISSED ${g.type} "${g.text}"${near ? `  (got ${near.type} "${near.text}")` : ''}`);
      }
    }
    for (const p of pred) {
      if (!goldKeys.has(key(p))) {
        bump(p.type, 'fp');
        const near = ex.spans.find((g: GoldSpan) => p.start < g.end && g.start < p.end);
        if (!near) errors.push(`${ex.id}  EXTRA  ${p.type} "${p.text}" (${p.source})`);
      }
    }
    // Character level: which characters of personal data ended up hidden, whatever the label.
    const goldMask = new Uint8Array(ex.text.length);
    const predMask = new Uint8Array(ex.text.length);
    for (const g of ex.spans) goldMask.fill(1, g.start, g.end);
    for (const p of pred) predMask.fill(1, p.start, p.end);
    for (let c = 0; c < ex.text.length; c++) {
      if (/\s/.test(ex.text[c])) continue;
      chars.goldChars += goldMask[c];
      chars.predictedChars += predMask[c];
      if (goldMask[c] && predMask[c]) {
        chars.coveredChars++;
        chars.correctChars++;
      }
    }
  });
  return { name, examples: dataset.length, perType, perLang, names, overall, chars, msPerText: ms / dataset.length, errors };
}

const pct = (x: number) => (x * 100).toFixed(1);

function table(reports: Report[]): string {
  const types = ENTITY_TYPES.filter((t) => reports.some((r) => r.perType[t]));
  const head = `| Type | Gold | ${reports.map((r) => `${r.name} P | R | F1`).join(' | ')} |`;
  const sep = `|---|---:|${reports.map(() => '---:|---:|---:').join('|')}|`;
  const rows = types.map((t) => {
    const gold = reports[0].perType[t] ? reports[0].perType[t]!.tp + reports[0].perType[t]!.fn : 0;
    const cells = reports.map((r) => {
      const c = r.perType[t] ?? { tp: 0, fp: 0, fn: 0 };
      const { p, r: rec, f } = prf(c);
      // Precision is undefined when nothing of that type was predicted.
      return c.tp + c.fp === 0 ? `n/a | ${pct(rec)} | n/a` : `${pct(p)} | ${pct(rec)} | ${pct(f)}`;
    });
    return `| ${t} | ${gold} | ${cells.join(' | ')} |`;
  });
  const summaryRow = (label: string, pick: (r: Report) => Counts, bold = false) => {
    const total = pick(reports[0]).tp + pick(reports[0]).fn;
    const b = (s: string) => (bold ? `**${s}**` : s);
    const cells = reports.map((r) => {
      const c = pick(r);
      if (c.tp + c.fp === 0) return `n/a | ${pct(prf(c).r)} | n/a`;
      const { p, r: rec, f } = prf(c);
      return `${b(pct(p))} | ${b(pct(rec))} | ${b(pct(f))}`;
    });
    return `| ${b(label)} | ${total} | ${cells.join(' | ')} |`;
  };
  const overall = [
    summaryRow('Names only (PERSON, ORG, LOCATION)', (r) => r.names),
    summaryRow('Swedish texts', (r) => r.perLang.sv ?? { tp: 0, fp: 0, fn: 0 }),
    summaryRow('English texts', (r) => r.perLang.en ?? { tp: 0, fp: 0, fn: 0 }),
    summaryRow('All (micro)', (r) => r.overall, true),
  ].join('\n');
  const charRows = reports.map((r) => {
    const recall = r.chars.coveredChars / r.chars.goldChars;
    const precision = r.chars.correctChars / r.chars.predictedChars;
    return `| ${r.name} | ${pct(recall)} | ${pct(precision)} | ${r.msPerText.toFixed(1)} |`;
  });
  return [
    head,
    sep,
    ...rows,
    overall,
    '',
    'Character level, ignoring labels: how much personal text ended up hidden, and how much hidden text was personal.',
    '',
    '| Setup | Personal characters hidden | Hidden characters that were personal | ms per text |',
    '|---|---:|---:|---:|',
    ...charRows,
  ].join('\n');
}

async function loadModel(cfg: NerModelConfig) {
  const { AutoModelForTokenClassification, AutoTokenizer, env } = await import('@huggingface/transformers');
  env.cacheDir = fileURLToPath(new URL('../.cache/models', import.meta.url));
  const tokenizer = await AutoTokenizer.from_pretrained(cfg.tokenizerRepo);
  const model = await AutoModelForTokenClassification.from_pretrained(cfg.modelRepo, {
    subfolder: cfg.subfolder,
    dtype: (dtypeOverride ?? cfg.dtype.wasm) as 'q8',
  });
  return { tokenizer, model };
}

async function evaluateModel(cfg: NerModelConfig): Promise<Report> {
  const { tokenizer, model } = await loadModel(cfg);
  const predictions: Span[][] = [];
  const t0 = performance.now();
  for (const ex of dataset) {
    const modelSpans = await runNer(ex.text, tokenizer, model, cfg.threshold);
    predictions.push(detectAll(ex.text, { modelSpans }));
  }
  const label = `rules + ${cfg.key}${dtypeOverride ? ` (${dtypeOverride})` : ''}`;
  const report = score(label, predictions, performance.now() - t0);
  await model.dispose();
  return report;
}

function evaluateRules(): Report {
  const t0 = performance.now();
  const predictions = dataset.map((ex) => detectAll(ex.text));
  return score('rules only', predictions, performance.now() - t0);
}

function save(reports: Report[], name: string) {
  mkdirSync(`${root}results`, { recursive: true });
  const file = setName === 'synthetic' ? name : `${setName}-${name}`;
  const md = table(reports);
  writeFileSync(`${root}results/${file}.md`, md + '\n');
  writeFileSync(
    `${root}results/${file}.json`,
    JSON.stringify(reports.map(({ errors, ...r }) => ({ ...r, errorCount: errors.length })), null, 2) + '\n',
  );
  for (const r of reports) {
    writeFileSync(`${root}results/errors-${setName}-${r.name.replace(/[^a-z0-9]+/gi, '-')}.txt`, r.errors.join('\n') + '\n');
  }
  console.log(md);
}

const modelArg = arg('--model') ?? DEFAULT_MODEL;

console.log(`${setName} set: ${dataset.length} examples, ${dataset.reduce((n, e) => n + e.spans.length, 0)} labelled spans\n`);
if (args.includes('--rules-only')) {
  save([evaluateRules()], 'rules');
} else if (args.includes('--compare')) {
  const reports = [evaluateRules()];
  for (const cfg of Object.values(NER_MODELS)) {
    console.log(`running ${cfg.key}...`);
    reports.push(await evaluateModel(cfg));
  }
  save(reports, 'compare');
} else {
  const cfg = NER_MODELS[modelArg];
  if (!cfg) throw new Error(`Unknown model ${modelArg}. Known: ${Object.keys(NER_MODELS).join(', ')}`);
  save([evaluateRules(), await evaluateModel(cfg)], dtypeOverride ? `summary-${dtypeOverride}` : 'summary');
}
