// Synthetic kernel, not a frame or full spawn benchmark. Timings include
// computing the pool total/index and picking 2048 edges. Original 1ecf149
// traffic.js subtraction order retained as the independent oracle.
import assert from 'node:assert/strict';
import { indexSpawnWeights, pickSpawnEdge } from '../src/sim/spawn-weights.js';

let seed = 0x4800cafe;
const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
const draws = Float64Array.from({ length: 2048 }, rng);
let cursor;
const R = () => draws[cursor++];
function legacy(arr, total) {
  let t = R() * total;
  for (let i = 0; i < arr.length; i++) {
    t -= arr[i].w;
    if (t <= 0) return arr[i];
  }
  return arr[arr.length - 1];
}
const results = [];
for (const n of [64, 512, 5000, 15000, 45000]) {
  const edges = Array.from({ length: n }, (_, id) => ({ id, w: 0.3 + rng() * 320 }));
  const old = new Uint32Array(draws.length), current = old.slice();
  const times = [[], []];
  for (let rep = -4; rep < 11; rep++) {
    for (const mode of rep % 2 ? [1, 0] : [0, 1]) {
      cursor = 0;
      const start = performance.now();
      if (mode) {
        const index = indexSpawnWeights(edges);
        for (let i = 0; i < draws.length; i++) current[i] = pickSpawnEdge(edges, index, R).id;
      } else {
        const total = edges.reduce((s, e) => s + e.w, 0);
        for (let i = 0; i < draws.length; i++) old[i] = legacy(edges, total).id;
      }
      if (rep >= 0) times[mode].push(performance.now() - start);
    }
    assert.deepEqual(current, old);
  }
  const [before, after] = times.map(a => a.slice().sort((a,b) => a-b)[5]);
  results.push({ n, indexBytes: indexSpawnWeights(edges).ends?.byteLength ?? 0,
    before, after, ratio: before / after, rawMs: times });
}
console.log(JSON.stringify({ node: process.version, arch: process.arch, draws: draws.length, results }));
