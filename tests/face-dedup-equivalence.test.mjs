import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cleanCoplanarAndInternalFaces, planeKey } from '../src/world/arch/face-dedup.js';
import { cleanCoplanarAndInternalFaces as reference } from './fixtures/face-dedup-reference.mjs';

// tests/fixtures/face-dedup-reference.mjs is the string-keyed cleaner as of 187ca4d. The fast cleaner must cull exactly the same triangles.
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function scene(seed, { span = 16000, buildings = 40, parts = 14 } = {}) {
  const r = mulberry(seed), q = v => Math.round(v * 20) / 20, out = [];
  const tri = (fid, rank, ...v) => out.push({ fid, roleRank: rank, geo: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)) });
  for (let b = 0; b < buildings; b++) {
    const bx = q((r() - 0.5) * span), bz = q((r() - 0.5) * span), fid = r() < 0.8 ? b : -1;
    let y = 0;
    for (let p = 0; p < parts; p++) {
      const w = q(0.5 + r() * 12), h = q(0.2 + r() * 5), d = q(0.5 + r() * 12);
      const g = new THREE.BoxGeometry(w, h, d, 1 + (r() * 3 | 0), 1, 1 + (r() * 3 | 0)).toNonIndexed();
      const m = r();
      const ox = m < 0.4 ? 0 : q((r() - 0.5) * 8), oz = m < 0.4 ? 0 : q((r() - 0.5) * 8);
      const oy = m < 0.4 ? (y += h) - h / 2 : m < 0.7 ? h / 2 : q(r() * 12) + h / 2;
      if (r() < 0.25) g.rotateY([Math.PI / 2, Math.PI, Math.PI / 4][r() * 3 | 0]);
      g.translate(bx + ox, oy, bz + oz);
      out.push({ geo: g, roleRank: 1 + (r() * 6 | 0), fid, isTransparent: r() < 0.03 });
      if (r() < 0.1) out.push({ geo: g.clone(), roleRank: 1 + (r() * 6 | 0), fid });
      if (r() < 0.1) {
        const n = g.attributes.position.count, k = Math.max(1, (n / 3 * r()) | 0) * 3, dup = new THREE.BufferGeometry();
        for (const nm of Object.keys(g.attributes)) {
          const s = g.attributes[nm], a = new Float32Array((n + k) * s.itemSize);
          a.set(s.array); a.set(s.array.subarray(0, k * s.itemSize), n * s.itemSize);
          dup.setAttribute(nm, new THREE.BufferAttribute(a, s.itemSize));
        }
        out.push({ geo: dup, roleRank: 3, fid });
      }
    }
    if (r() < 0.2) tri(fid, 2, bx, 0, bz, bx, 0, bz, bx, 0, bz);
    if (r() < 0.2) tri(fid, 2, bx, NaN, bz, bx + 1, 0, bz, bx, 0, bz + 1, bx, NaN, bz, bx + 1, 0, bz, bx, 0, bz + 1);
    if (r() < 0.2) tri(fid, 4, -0, 0, -0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0);
  }
  return out;
}

function snapshot(items) {
  return items.map(it => Object.fromEntries(Object.keys(it.geo.attributes).sort().map(k => [k, Buffer.from(it.geo.attributes[k].array.buffer, it.geo.attributes[k].array.byteOffset, it.geo.attributes[k].array.byteLength).toString('base64')])));
}

test('fast face cleaner culls exactly what the string-keyed reference culls', () => {
  const cases = [];
  for (let s = 1; s <= 24; s++) cases.push([s, {}]);
  cases.push([101, { span: 1e6, buildings: 12 }]);   // plane buckets beyond 2^20: string-key fallback path
  cases.push([102, { span: 40, buildings: 30 }]);    // dense overlaps in one 32 m cell
  let culled = 0;
  for (const [seed, opt] of cases) {
    const a = scene(seed, opt), b = scene(seed, opt);
    const sa = cleanCoplanarAndInternalFaces(a), sb = reference(b);
    assert.deepEqual(sa, sb, `stats seed ${seed}`);
    assert.deepEqual(snapshot(a), snapshot(b), `geometry seed ${seed}`);
    culled += sa.trisRemoved;
    assert.ok(sa.selfDupCulled + sa.internalCulled + sa.coplanarCulled > 0 || opt.span, `seed ${seed} exercised nothing`);
  }
  assert.ok(culled > 1000, `only ${culled} triangles culled across cases`);
});

test('plane keys are injective, including bucket edges and the string fallback', () => {
  const seen = new Map();
  const D = [0, 1, -1, 2, 1048574, 1048575, 1048576, -1048575, -1048576, 2097152, -2097152, 3e7, NaN, Infinity];
  for (let qx = -16; qx <= 16; qx += 4) for (let qy = -16; qy <= 16; qy += 4) for (let qz = -16; qz <= 16; qz++) for (const d of D) {
    const k = planeKey(qx, qy, qz, d), id = `${qx},${qy},${qz},${d}`;
    assert.ok(!seen.has(k) || seen.get(k) === id, `${id} collides with ${seen.get(k)}`);
    seen.set(k, id);
  }
  assert.equal(planeKey(0, 16, 0, 5) + 1, planeKey(0, 16, 0, 6));
});

test('coplanar faces straddling the number/string bucket boundary are still compared', () => {
  // Bucket 2^20 - 1 is the last numeric key and 2^20 the first string key (3 cm buckets, about 31.46 km).
  const quad = (y, x0, rank) => {
    const v = [x0, y, 0, x0, y, 4, x0 + 4, y, 0, x0 + 4, y, 0, x0, y, 4, x0 + 4, y, 4];
    return { fid: 7, roleRank: rank, geo: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)) };
  };
  for (const bkt of [(1 << 20) - 2, (1 << 20) - 1, -(1 << 20), -(1 << 20) + 1]) {
    const lo = Math.fround(bkt * 0.03 + 0.0145), hi = Math.fround(lo + 0.004);
    assert.notEqual(Math.round(lo / 0.03), Math.round(hi / 0.03), `bucket ${bkt}: quads must sit in adjacent buckets`);
    const mk = () => [quad(hi, 0, 3), quad(lo, 0, 5)];
    const a = mk(), b = mk();
    const sa = cleanCoplanarAndInternalFaces(a), sb = reference(b);
    assert.ok(sb.coplanarCulled > 0, `bucket ${bkt}: reference culled nothing, case is vacuous`);
    assert.deepEqual(sa, sb, `bucket ${bkt}`);
    assert.deepEqual(snapshot(a), snapshot(b), `bucket ${bkt}`);
  }
});

test('dedup scratch does not stay pinned after one huge part', async () => {
  const n = 70000, pos = new Float32Array(n * 9);
  for (let t = 0; t < n; t++) pos.set([t, 0, 0, t + 1, 0, 0, t, 0, 1], t * 9);
  cleanCoplanarAndInternalFaces([{ fid: 1, roleRank: 3, geo: new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)) }]);
  const { dedupScratchTris } = await import('../src/world/arch/face-dedup.js');
  assert.ok(dedupScratchTris() <= 1 << 16, `scratch still holds ${dedupScratchTris()} triangles`);
});
