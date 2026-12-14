import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { neighbourBlocker } from '../src/world/landmarks/hotel-sites-plan.js';

function mulberry(seed) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function naiveBlocker(buildings, ringOf, centre, ownIds, radius = 120) {
  const rings = [];
  for (const b of buildings || []) {
    if (ownIds.has(b.id) || !(b.r?.[0]?.length >= 6)) continue;
    const ring = ringOf(b.r[0]);
    if (!ring.some(([x, z]) => Math.abs(x - centre[0]) < radius && Math.abs(z - centre[1]) < radius)) continue;
    rings.push(ring);
  }
  return (x, z) => rings.some(p => {
    let c = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [xi, zi] = p[i], [xj, zj] = p[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
    }
    return c;
  });
}

test('neighbourBlocker with cached projected rings matches the uncached predicate', () => {
  const rnd = mulberry(0x5eed);
  const buildings = [];
  for (let i = 0; i < 600; i++) {
    const cx = rnd() * 2000 - 1000, cz = rnd() * 2000 - 1000, r = 4 + rnd() * 40, n = 3 + Math.floor(rnd() * 9);
    const raw = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + rnd() * 0.3; raw.push([cx + Math.cos(a) * r * (0.6 + rnd() * 0.4), cz + Math.sin(a) * r * (0.6 + rnd() * 0.4)]); }
    raw.push(raw[0]);
    buildings.push({ id: 'b' + i, r: [raw] });
  }
  // Rings whose vertices sit exactly on the radius boundary exercise the strict `<` edge.
  buildings.push({ id: 'edge', r: [[[120, 0], [130, 0], [130, 10], [120, 10], [120, 5], [125, 5], [120, 0]]] });
  const ringOf = raw => raw.map(([x, z]) => [x * 1.0, z * 1.0]);
  for (let trial = 0; trial < 60; trial++) {
    const centre = trial === 0 ? [0, 0] : [rnd() * 1800 - 900, rnd() * 1800 - 900];
    const own = new Set(['b' + Math.floor(rnd() * 600)]);
    const radius = trial % 3 === 0 ? 120 : 20 + rnd() * 200;
    const a = neighbourBlocker(buildings, ringOf, centre, own, radius), b = naiveBlocker(buildings, ringOf, centre, own, radius);
    for (let q = 0; q < 400; q++) {
      const x = centre[0] + (rnd() * 2 - 1) * radius * 1.3, z = centre[1] + (rnd() * 2 - 1) * radius * 1.3;
      assert.equal(a(x, z), b(x, z), `trial ${trial} query ${x},${z}`);
    }
  }
});

test('golf drape water skip reads cached vertex heights, not fresh terrain samples', () => {
  const src = fs.readFileSync(fileURLToPath(new URL('../src/world/landmarks/jaksel-iconic-venues.js', import.meta.url)), 'utf8');
  const skip = src.slice(src.indexOf('const skipWaterTri'), src.indexOf('};', src.indexOf('const skipWaterTri')));
  assert.ok(skip.length > 0);
  assert.doesNotMatch(skip, /rawGroundY\([abc]\[0\]/, 'per-vertex terrain must come from the drape cache');
  assert.match(src, /skipTriFn\(cx, cz, a, b, c, gy\[tris\[t\]\], gy\[tris\[t \+ 1\]\], gy\[tris\[t \+ 2\]\]\)/);
});

test('gantry junction index lists the same legs, in road order, as scanning every road', async () => {
  const { junctionIndex } = await import('../src/world/streetscape/rppj-gantry.js');
  const zlib = await import('node:zlib');
  const data = JSON.parse(zlib.gunzipSync(fs.readFileSync(fileURLToPath(new URL('../public/data/jakpus.json.gz', import.meta.url)))));
  const pts = q => { const o = []; for (let i = 0; i < q.length; i += 2) o.push([q[i] / 2, q[i + 1] / 2]); return o; };
  const roads = data.filter(r => r.k === 'r').map(r => ({ id: r.id, n: r.n, c: r.c, w: r.w || 3, o: r.o, ly: r.ly, l: pts(r.p) }));
  const DRIVE = /^(trunk|primary|secondary|tertiary|residential|unclassified)(_link)?$/;
  const key = p => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;
  const idx = junctionIndex(roads), rnd = mulberry(91);
  /* Closed and doubled-back ways repeat a key: findIndex keeps only the first, so must the index. */
  const repeated = [];
  for (const r of roads) { if (r.ly || !DRIVE.test(r.c)) continue; const seen = new Set(); for (const p of r.l) { const k = key(p); if (seen.has(k)) { repeated.push(k); break; } seen.add(k); } }
  assert.ok(repeated.length >= 5, `expected ways with repeated keys, got ${repeated.length}`);
  const sample = [...repeated.slice(0, 200)];
  for (let q = 0; q < 300; q++) { const r = roads[Math.floor(rnd() * roads.length)]; sample.push(key(r.l[Math.floor(rnd() * r.l.length)])); }
  for (const k of sample) {
    const brute = [];
    for (const o of roads) { if (o.ly || !DRIVE.test(o.c)) continue; const j = o.l.findIndex(p => key(p) === k); if (j >= 0) brute.push([o.id, j]); }
    assert.deepEqual((idx.get(k) || []).map(([o, j]) => [o.id, j]), brute, k);
  }
});
