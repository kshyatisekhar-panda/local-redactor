import { defineConfig } from 'vitest/config';

// Cross origin isolation lets the ONNX runtime use several WASM threads. The same two
// headers must be set by whatever static host serves the built site.
const isolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

export default defineConfig({
  server: { port: 5173, strictPort: true, headers: isolation },
  preview: { port: 5173, strictPort: true, headers: isolation },
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@huggingface/transformers'] },
  build: { target: 'es2022' },
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
