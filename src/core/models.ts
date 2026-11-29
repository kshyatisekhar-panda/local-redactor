/**
 * Named entity models that were tried. All of them load in transformers.js and were
 * measured with `npm run eval -- --model <key>`; see the README for the numbers.
 */
export interface NerModelConfig {
  key: string;
  /** Repository with the ONNX weights and config.json. */
  modelRepo: string;
  /** Repository with tokenizer.json. Usually the same as modelRepo. */
  tokenizerRepo: string;
  /** Folder inside the repository that holds the .onnx files. */
  subfolder: string;
  /** dtype per backend. q8 is small and fast on WASM; WebGPU wants float weights. */
  dtype: { wasm: string; webgpu: string };
  /** Approximate download size in megabytes for each dtype, shown before the user agrees to download. */
  downloadMb: { wasm: number; webgpu: number };
  description: string;
  threshold: number;
}

export const NER_MODELS: Record<string, NerModelConfig> = {
  'kb-swedish': {
    key: 'kb-swedish',
    modelRepo: 'psvensk/bert-base-swedish-cased-ner-onnx',
    tokenizerRepo: 'psvensk/bert-base-swedish-cased-ner-onnx',
    subfolder: 'onnx',
    dtype: { wasm: 'q8', webgpu: 'fp32' },
    downloadMb: { wasm: 128, webgpu: 500 },
    description: 'KBLab Swedish BERT NER (National Library of Sweden), ONNX export',
    threshold: 0.5,
  },
  'mbert-hrl': {
    key: 'mbert-hrl',
    modelRepo: 'Xenova/bert-base-multilingual-cased-ner-hrl',
    tokenizerRepo: 'Xenova/bert-base-multilingual-cased-ner-hrl',
    subfolder: 'onnx',
    dtype: { wasm: 'q8', webgpu: 'fp16' },
    downloadMb: { wasm: 182, webgpu: 358 },
    description: 'Multilingual BERT NER (Davlan, ten high resource languages, no Swedish in training)',
    threshold: 0.5,
  },
  'scandi-ner': {
    key: 'scandi-ner',
    modelRepo: 'Dazarang/nbailab-base-ner-scandi-onnx',
    tokenizerRepo: 'saattrupdan/nbailab-base-ner-scandi',
    subfolder: '',
    dtype: { wasm: 'fp32', webgpu: 'fp32' },
    downloadMb: { wasm: 358, webgpu: 358 },
    description: 'ScandiNER (Alexandra Institute), Scandinavian NER, fp16 ONNX export',
    threshold: 0.5,
  },
  'nordic-pii': {
    key: 'nordic-pii',
    modelRepo: 'dagthomas/nordic-ner',
    tokenizerRepo: 'dagthomas/nordic-ner',
    subfolder: 'onnx',
    dtype: { wasm: 'q8', webgpu: 'q8' },
    downloadMb: { wasm: 138, webgpu: 138 },
    description: 'Nordic PII DistilBERT (persons only, undocumented training data)',
    threshold: 0.5,
  },
};

export const DEFAULT_MODEL = 'mbert-hrl';
