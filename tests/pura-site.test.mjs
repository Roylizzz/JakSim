import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as P from '../src/world/landmarks/pura-site-plan.js';

const osm = JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))));
const q = osm[0].q || 0.5;
const byId = id => osm.find(f => f.id === id);
const pts = flat => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push([flat[i] * q, flat[i + 1] * q]); return out; };
const segDist = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
};
const roadClear = (id, x, z) => { const r = byId(id), p = pts(r.p); let d = Infinity; for (let i = 0; i < p.length - 1; i++) d = Math.min(d, segDist(x, z, p[i], p[i + 1])); return d - (r.w || 3) / 2; };
const gap = JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/data/overture-gapfill.json.gz', import.meta.url))));
const inside = (x, z, ring) => ring.reduce((hit, [ax, az], i) => {
  const [bx, bz] = ring[(i + 1) % ring.length];
  return (az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az) ? !hit : hit;
}, false);
const corners = c => [[c.x0, c.z0], [c.x1, c.z0], [c.x1, c.z1], [c.x0, c.z1]];
const rectOf = (x, z, lx, lz) => ({ x0: x - lx / 2, x1: x + lx / 2, z0: z - lz / 2, z1: z + lz / 2 });
const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;

test('Pura yard keeps clear of Jl. Kesehatan and Jl. Petojo Melintang carriageways', () => {
  for (const [xl, zl] of corners(P.COURT)) {
    const [x, z] = P.world(xl, zl);
    assert.ok(roadClear('w31295290', x, z) >= 0.5, `Kesehatan ${x},${z} ${roadClear('w31295290', x, z).toFixed(2)}`);
    assert.ok(roadClear('w1108814698', x, z) >= 2.5, `Petojo Melintang ${x},${z}`);
  }
  const [gx, gz] = P.world(P.GATE.x, P.GATE.z);
  assert.ok(gz > P.world(P.COURT.x1, 0)[1], 'street gate is on the south wall, the back wall is to the north');
  assert.ok(roadClear('w31295290', gx, gz) >= 2, 'gate mouth is clear of the carriageway');
});

test('Pura yard stays out of the OSM halls, the tile hall and the Overture building beside it', () => {
  const rings = ['w484269174', 'w484269175', 'w1567013670'].map(id => pts(byId(id).r[0]));
  const ov = (gap.buildings || gap).find(b => b.id === 'ov_e180411a1e');
  assert.ok(ov, 'ov_e180411a1e must still exist in the gap-fill data; if it was dropped the yard can widen');
  rings.push(pts(ov.r[0]));
  for (let xl = P.COURT.x0; xl <= P.COURT.x1; xl += 0.25) for (let zl = P.COURT.z0; zl <= P.COURT.z1; zl += 0.25) {
    const [x, z] = P.world(xl, zl);
    rings.forEach((ring, i) => assert.equal(inside(x, z, ring), false, `ring ${i} at ${x.toFixed(1)},${z.toFixed(1)}`));
  }
});

test('Pura components sit inside the yard, on its axis and clear of each other', () => {
  const k = P.KORI, kor = { x0: k.x - k.depth / 2, x1: k.x + k.depth / 2, z0: k.z - k.width / 2 - 1.65, z1: k.z + k.width / 2 + 1.65 }, stairs = { x0: k.x - k.depth / 2 - 1.8, x1: k.x - k.depth / 2, z0: k.z - 1.9, z1: k.z + 1.9 };
  const parts = {
    kori: kor, stairs, padmasana: rectOf(P.PADMASANA.x, P.PADMASANA.z, 2.8, 3.2), peliksari: rectOf(P.PELIKSARI.x, P.PELIKSARI.z, P.PELIKSARI.size, P.PELIKSARI.size),
    pawedan: rectOf(P.PAWEDAN.x, P.PAWEDAN.z, P.PAWEDAN.lenX, P.PAWEDAN.lenZ), ganesha: rectOf(P.GANESHA.x, P.GANESHA.z, 1.6, 1.6), prasasti: rectOf(P.PRASASTI.x, P.PRASASTI.z, 0.8, 1.4),
  };
  for (const [n, r] of Object.entries(parts)) for (const [x, z] of corners(r)) assert.ok(P.inCourt(x, z), `${n} corner ${x},${z} outside the yard`);
  const names = Object.keys(parts);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) assert.equal(overlap(parts[names[i]], parts[names[j]]), false, `${names[i]} overlaps ${names[j]}`);
  assert.equal(P.PADMASANA.z, k.z, 'padmasana on the Kori Agung axis');
  assert.equal(P.GATE.z, k.z, 'street gate on the Kori Agung axis');
  assert.ok(P.PADMASANA.x > k.x && k.x > P.GATE.x, 'order along the axis: street gate, Kori Agung, Padmasana');
  for (const [n, r] of [['peliksari', parts.peliksari], ['pawedan', parts.pawedan]]) assert.ok(r.x0 > k.x + k.depth / 2, `${n} stands inside the Kori Agung`);
});

test('Pura paths run on the axis and lamps, discs and trees stay in the yard clear of the structures', () => {
  for (const p of P.PATHS) assert.ok(P.GATE.z > p.z0 && P.GATE.z < p.z1, 'path covers the axis');
  for (const [x, z] of [...P.LAMPS, ...P.PEBBLE_DISCS, ...P.TREES]) assert.ok(P.inCourt(x, z, 0.3), `${x},${z}`);
  const solids = [{ x0: -3.1, x1: 1.3, z0: -3.9, z1: 3.9 }, rectOf(P.PADMASANA.x, P.PADMASANA.z, 3, 3.4), rectOf(P.PELIKSARI.x, P.PELIKSARI.z, P.PELIKSARI.size, P.PELIKSARI.size), rectOf(P.PAWEDAN.x, P.PAWEDAN.z, P.PAWEDAN.lenX, P.PAWEDAN.lenZ)];
  for (const [x, z] of [...P.LAMPS, ...P.TREES]) for (const s of solids) assert.equal(x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1, false, `${x},${z} inside a structure`);
});

test('Pura module is deterministic, uses the verified temple name and date, and carries the real component names', () => {
  const src = fs.readFileSync(new URL('../src/world/landmarks/pura-wira-satya-bhuana.js', import.meta.url), 'utf8');
  assert.equal(/Math\.random/.test(src), false);
  assert.equal(P.TEXT.line1, 'PURA AGUNG WIRA SATYA BHUANA');
  assert.match(P.TEXT.line2, /18 Pebruari 1992/);
  for (const w of ['Kori Agung', 'Padmasana', 'Bale Peliksari', 'Bale Pawedan', 'apit lawang']) assert.ok(new RegExp(w, 'i').test(src), w);
  assert.equal(/Candi Bentar|Meru/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), false, 'the old invented Candi Bentar / Meru design must not return');
});
