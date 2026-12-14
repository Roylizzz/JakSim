import test from 'node:test';
import assert from 'node:assert/strict';
import { inPoly, polyIndex } from '../src/world/landmarks/grogol-campus-plan.js';

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Star-shaped (often concave) rings on a 0.5 m lattice so queries land exactly on vertices, edges and box sides.
function rings(r, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const cx = Math.round((r() - 0.5) * 400) / 2, cz = Math.round((r() - 0.5) * 400) / 2, m = 3 + ((r() * 9) | 0), W = [];
    for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2, d = 2 + r() * 40; W.push([Math.round((cx + Math.cos(a) * d) * 2) / 2, Math.round((cz + Math.sin(a) * d) * 2) / 2]); }
    out.push(W);
  }
  if (r() < 0.3) out.push([[0, 0], [NaN, 5], [10, 10]]);
  return out;
}

test('polyIndex answers exactly like a full inPoly scan (closed and open box modes)', () => {
  let hits = 0, edge = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const r = mulberry(seed), P = rings(r, 1 + ((r() * 80) | 0)), any = polyIndex(P, 8 + r() * 40);
    const strict = polyIndex(P, 8 + r() * 40, true);
    const qs = [];
    for (let i = 0; i < 1500; i++) qs.push([Math.round((r() - 0.5) * 520) / 2, Math.round((r() - 0.5) * 520) / 2]);
    for (const W of P) for (const p of W) qs.push([p[0], p[1]], [p[0] + 0.25, p[1]], [p[0], p[1] - 0.25]);
    qs.push([NaN, 0], [0, NaN], [Infinity, 3]);
    for (const [x, z] of qs) {
      const want = P.some(W => inPoly(W, x, z));
      const wantStrict = P.some(W => {
        const xs = W.map(p => p[0]), zs = W.map(p => p[1]);
        return x > Math.min(...xs) && x < Math.max(...xs) && z > Math.min(...zs) && z < Math.max(...zs) && inPoly(W, x, z);
      });
      assert.equal(any(x, z), want, `seed ${seed} closed (${x}, ${z})`);
      assert.equal(strict(x, z), wantStrict, `seed ${seed} open (${x}, ${z})`);
      hits += want; edge += want !== wantStrict;
    }
  }
  assert.ok(hits > 1000, `only ${hits} inside queries`);
  assert.ok(edge > 0, 'no query separated the open and closed box modes');
});
