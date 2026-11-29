import type { Span } from '../core/types';

export type Device = 'webgpu' | 'wasm';

export type ToWorker =
  | { type: 'load'; modelKey: string; preferWebGpu: boolean }
  | { type: 'detect'; id: number; text: string };

export type FromWorker =
  | { type: 'progress'; loaded: number; total: number; file: string }
  | { type: 'status'; message: string }
  | { type: 'ready'; device: Device; dtype: string; loadMs: number; note?: string }
  | { type: 'result'; id: number; spans: Span[]; ms: number }
  | { type: 'error'; message: string; id?: number };
