import test from 'node:test';
import assert from 'node:assert/strict';
import { indexSpawnWeights, pickSpawnEdge, scanSpawnEdges } from '../src/sim/spawn-weights.js';

test('static spawn pools match original subtraction and RNG draw count', () => {
  let seed = 0x4800cafe;
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (const n of [0, 1, 127, 128, 129, 257, 512, 2049, 45000]) {
    const edges = Array.from({ length: n }, (_, i) => ({ w: i % 5 ? rng() * 10 ** (i % 12 - 6) : 0 }));
    const index = indexSpawnWeights(edges);
    const total = edges.reduce((s, e) => s + e.w, 0);
    assert.equal(index.total, total);
    const check = u => {
      let draws = 0, t = u * total, expected = edges.at(-1) ?? null;
      for (const e of edges) if ((t -= e.w) <= 0) { expected = e; break; }
      const got = pickSpawnEdge(edges, index, () => { draws++; return u; });
      assert.equal(draws, +!!n);
      assert.equal(got, expected, 'n=' + n + ' draw=' + u);
    };
    check(0);
    check(1);
    for (let i = 0; i < 256; i++) check(rng());
    let prefix = 0;
    for (let i = 0; i < Math.min(n, 512); i++) {
      prefix += edges[i].w;
      const u = prefix / total;
      if (u > 0 && u < 1) for (const delta of [-Number.EPSILON, 0, Number.EPSILON]) check(u + delta);
    }
  }
});

test('dynamic candidate array can be reused with different weights', () => {
  const arr = [{ w: 1 }, { w: 3 }];
  assert.equal(scanSpawnEdges(arr, 1), arr[0]);
  assert.equal(scanSpawnEdges(arr, 2), arr[1]);
  arr.reverse();
  assert.equal(scanSpawnEdges(arr, 2), arr[0]);
});

test('ordinary large-pool query touches at most one block of edge objects', () => {
  let reads = 0;
  const edges = Array.from({ length: 45000 }, () => ({ get w() { reads++; return 1; } }));
  const index = indexSpawnWeights(edges);
  reads = 0;
  assert.equal(pickSpawnEdge(edges, index, () => 0.90001), edges[40500]);
  assert.ok(reads <= 16);
});
