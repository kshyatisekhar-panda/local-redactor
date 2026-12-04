import type { PreTrainedModel, PreTrainedTokenizer } from '@huggingface/transformers';
import { chunkText, decodeEntities, refineModelSpans, softmaxRows, titleCaseShoutedLines } from './ner';
import type { Span } from './types';

/**
 * Runs a token classification model over the text, chunk by chunk, and returns spans with
 * offsets in the original text. Used by the browser worker and by the Node evaluation.
 */
export async function runNer(
  text: string,
  tokenizer: PreTrainedTokenizer,
  model: PreTrainedModel,
  threshold: number,
): Promise<Span[]> {
  const id2label = (model.config as unknown as { id2label: Record<string, string> }).id2label;
  const spans: Span[] = [];
  // The model reads a copy with shouted lines in title case; offsets are identical.
  const readable = titleCaseShoutedLines(text);
  for (const chunk of chunkText(readable)) {
    const tokens = tokenizer.tokenize(chunk.text).slice(0, 510);
    const inputs = tokenizer(chunk.text, { truncation: true, max_length: 512 });
    const output = await model(inputs);
    let logits = output.logits;
    if (logits.type !== 'float32') logits = logits.to('float32');
    const [, seq, labels] = logits.dims as number[];
    // Drop the [CLS] row at the start and the [SEP] row at the end.
    const rows = Math.min(seq - 2, tokens.length);
    const data = (logits.data as Float32Array).subarray(labels, labels + rows * labels);
    const probs = softmaxRows(data, rows, labels);
    const decoded = decodeEntities(chunk.text, { tokens: tokens.slice(0, rows), probs }, { id2label, threshold });
    const found = refineModelSpans(chunk.text, decoded);
    for (const s of found) {
      const start = s.start + chunk.offset;
      const end = s.end + chunk.offset;
      spans.push({ ...s, start, end, text: text.slice(start, end) });
    }
  }
  return spans;
}
