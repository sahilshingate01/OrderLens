import * as ort from "onnxruntime-web/wasm";
import { link, parse, type Run, type Input } from "./engine";
const base = new URL(import.meta.env.BASE_URL + "model/", document.baseURI)
  .href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = base;
let session: Promise<ort.InferenceSession> | undefined;
let words: Map<string, number>;
async function load() {
  const resp = await fetch(base + "vocab.txt");
  if (!resp.ok) throw Error("Missing vocabulary");
  words = new Map((await resp.text()).split(/\r?\n/).map((w, i) => [w, i]));
  if (words.get("[CLS]") !== 101) throw Error("Invalid vocabulary");
  return ort.InferenceSession.create(base + "model.onnx", {
    executionProviders: ["wasm"],
  });
}
function encode(s: string) {
  const tokens = [101];
  for (const word of s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? []) {
    let start = 0,
      sub: number[] = [];
    while (start < word.length) {
      let end = word.length,
        id: number | undefined;
      while (end > start) {
        id = words.get((start ? "##" : "") + word.slice(start, end));
        if (id !== undefined) break;
        end--;
      }
      if (id === undefined) {
        sub = [100];
        break;
      }
      sub.push(id);
      start = end;
    }
    tokens.push(...sub);
  }
  return [...tokens.slice(0, 63), 102];
}
export async function embed(text: string[]) {
  const model = await (session ??= load());
  const all = text.map(encode),
    out: number[][] = [];
  for (let k = 0; k < all.length; k += 12) {
    const batch = all.slice(k, k + 12),
      width = Math.max(...batch.map((b) => b.length));
    const tensor = (val: (id: number) => number) =>
      new ort.Tensor(
        "int64",
        BigInt64Array.from(
          batch.flatMap((b) =>
            Array.from({ length: width }, (_, i) => BigInt(val(b[i] ?? 0))),
          ),
        ),
        [batch.length, width],
      );
    const result = await model.run({
      input_ids: tensor((id) => id),
      attention_mask: tensor((id) => +!!id),
      token_type_ids: tensor(() => 0),
    });
    const hidden = result[model.outputNames[0]];
    if (hidden.dims[2] !== 384) throw Error("Unexpected model shape");
    const values = hidden.data as Float32Array;
    batch.forEach((ids, i) => {
      const vector = Array.from(
        { length: 384 },
        (_, j) =>
          ids.reduce((s, _, u) => s + values[(i * width + u) * 384 + j], 0) /
          ids.length,
      );
      const norm = Math.hypot(...vector) || 1;
      out.push(vector.map((v) => v / norm));
    });
    Object.values(result).forEach((v) => v.dispose());
  }
  return { out, tokens: all.reduce((s, x) => s + x.length, 0) };
}
export async function analyze(input: Input, start: number): Promise<Run> {
  const tick = performance.now();
  const q = parse(input.a, input.currency),
    p = parse(input.b, input.currency);
  let scores = q.map(() => p.map(() => 0)),
    tokens = 0,
    model = false;
  try {
    const vectors = await embed([...q, ...p].map((x) => x.name));
    scores = q.map((_, i) =>
      p.map((_, j) =>
        Math.min(
          1,
          vectors.out[i].reduce(
            (s, n, k) => s + n * vectors.out[q.length + j][k],
            0,
          ),
        ),
      ),
    );
    tokens = vectors.tokens;
    model = true;
  } catch (e) {
    session = undefined;
    console.warn("Local inference unavailable. Using exact matches only.", e);
  }
  const links = link(q, p, scores);
  return {
    q,
    p,
    scores,
    links,
    model,
    tokens,
    ms: Math.round(performance.now() - tick),
    input,
    choices: {},
    log: [model ? "Local MiniLM + exact checks" : "Fallback to exact checks"],
    start,
  };
}
