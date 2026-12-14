import test from 'node:test';
import assert from 'node:assert/strict';
import { rectIndex } from '../src/world/vegetation/rect-index.js';

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const scan = (R, x, z) => R.some(b => x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3]);

test('rectIndex answers exactly like the linear closed-box scan', () => {
  let hits = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const r = mulberry(seed), q = v => Math.round(v * 2) / 2, R = [];
    const n = (r() * 300) | 0;
    for (let k = 0; k < n; k++) {
      const x = q((r() - 0.5) * 3000), z = q((r() - 0.5) * 3000), w = q(r() < 0.05 ? r() * 4000 : r() * 60), h = q(r() * 60);
      R.push(r() < 0.03 ? [x + w, x, z, z + h] : [x, x + w, z, z + h]);
    }
    if (seed % 7 === 0) R.push([NaN, 5, 0, 5], [-Infinity, Infinity, 10, 11], [0, 0, 0, 0]);
    const f = rectIndex(R, 8 + r() * 120, 1 + ((r() * 300) | 0));
    const qs = [[NaN, 0], [0, NaN], [Infinity, 10.5], [0, 0]];
    for (let i = 0; i < 2000; i++) qs.push([q((r() - 0.5) * 3200), q((r() - 0.5) * 3200)]);
    for (const b of R) qs.push([b[0], b[2]], [b[1], b[3]], [b[0] - 0.5, b[2]], [b[1], b[3] + 0.5]);
    for (const [x, z] of qs) { const want = scan(R, x, z); assert.equal(f(x, z), want, `seed ${seed} (${x}, ${z})`); hits += want; }
  }
  assert.ok(hits > 2000, `only ${hits} inside queries`);
});
