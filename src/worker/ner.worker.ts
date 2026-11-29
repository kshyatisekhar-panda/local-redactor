/// <reference lib="webworker" />
/**
 * Runs the named entity model off the main thread, so typing and scrolling never stall.
 * The only network traffic here is the one time download of the model files from the
 * Hugging Face CDN. The text itself is passed in with postMessage and never leaves the tab.
 */
import { AutoModelForTokenClassification, AutoTokenizer, env, type PreTrainedModel, type PreTrainedTokenizer } from '@huggingface/transformers';
import ortMjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url';
import ortWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import { NER_MODELS, type NerModelConfig } from '../core/models';
import { runNer } from '../core/ner-runner';
import type { Device, FromWorker, ToWorker } from './protocol';

declare const self: DedicatedWorkerGlobalScope;

// Serve the ONNX runtime from this site instead of a public CDN.
env.allowLocalModels = false;
const onnx = env.backends.onnx as { wasm?: { wasmPaths?: unknown; numThreads?: number } };
if (onnx.wasm) {
  onnx.wasm.wasmPaths = { mjs: new URL(ortMjsUrl, self.location.href).href, wasm: new URL(ortWasmUrl, self.location.href).href };
  // Threads need cross origin isolation. Without it the runtime quietly uses one thread.
  onnx.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
}

let tokenizer: PreTrainedTokenizer | null = null;
let model: PreTrainedModel | null = null;
let config: NerModelConfig | null = null;

const post = (msg: FromWorker) => self.postMessage(msg);

async function webGpuUsable(): Promise<boolean> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown | null> } }).gpu;
  if (!gpu) return false;
  try {
    return (await gpu.requestAdapter()) !== null;
  } catch {
    return false;
  }
}

async function loadOn(cfg: NerModelConfig, device: Device): Promise<{ dtype: string }> {
  const files = new Map<string, { loaded: number; total: number }>();
  const progress_callback = (info: { status: string; file?: string; loaded?: number; total?: number }) => {
    if (info.status !== 'progress' || !info.file || !info.total) return;
    files.set(info.file, { loaded: info.loaded ?? 0, total: info.total });
    let loaded = 0;
    let total = 0;
    for (const f of files.values()) {
      loaded += f.loaded;
      total += f.total;
    }
    post({ type: 'progress', loaded, total, file: info.file });
  };
  const dtype = cfg.dtype[device];
  tokenizer = await AutoTokenizer.from_pretrained(cfg.tokenizerRepo, { progress_callback });
  model = await AutoModelForTokenClassification.from_pretrained(cfg.modelRepo, {
    subfolder: cfg.subfolder,
    dtype: dtype as 'q8',
    device,
    progress_callback,
  });
  // A tiny warm up run compiles the kernels, so the first real request is not slow.
  await runNer('Hej Anna.', tokenizer, model, cfg.threshold);
  return { dtype };
}

async function load(modelKey: string, preferWebGpu: boolean) {
  const cfg = NER_MODELS[modelKey];
  if (!cfg) throw new Error(`Unknown model ${modelKey}`);
  config = cfg;
  const t0 = performance.now();
  let note: string | undefined;
  if (preferWebGpu && (await webGpuUsable())) {
    try {
      post({ type: 'status', message: 'Loading the model on WebGPU' });
      const { dtype } = await loadOn(cfg, 'webgpu');
      post({ type: 'ready', device: 'webgpu', dtype, loadMs: performance.now() - t0 });
      return;
    } catch (err) {
      note = `WebGPU failed (${(err as Error).message}), using WASM instead.`;
      await model?.dispose().catch(() => undefined);
      model = null;
    }
  }
  post({ type: 'status', message: 'Loading the model on WASM' });
  const { dtype } = await loadOn(cfg, 'wasm');
  post({ type: 'ready', device: 'wasm', dtype, loadMs: performance.now() - t0, note });
}

self.onmessage = async (event: MessageEvent<ToWorker>) => {
  const msg = event.data;
  try {
    if (msg.type === 'load') {
      await load(msg.modelKey, msg.preferWebGpu);
    } else if (msg.type === 'detect') {
      if (!tokenizer || !model || !config) throw new Error('Model is not loaded');
      const t0 = performance.now();
      const spans = await runNer(msg.text, tokenizer, model, config.threshold);
      post({ type: 'result', id: msg.id, spans, ms: performance.now() - t0 });
    }
  } catch (err) {
    post({ type: 'error', message: (err as Error).message ?? String(err), id: msg.type === 'detect' ? msg.id : undefined });
  }
};
