import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import test from 'node:test';
import * as THREE from 'three';

import { GUNAWARMAN_HOTEL, buildTheGunawarman, gunawarmanHotelSite } from '../src/world/landmarks/the-gunawarman.js';
import { SENOPATI_CORRIDOR_SEGS, SCBD_OUTER_DISTRICT_CURATION, SCBD_OUTER_NIGHT_LAMPS } from '../src/world/landmarks/scbd-outer-district-plan.js';
import { GUNAWARMAN_35, buildGunawarman35, gunawarman35Site } from '../src/world/landmarks/gunawarman-35.js';
import { GUNAWARMAN_PIN_EVIDENCE, PLACE_PINS } from '../src/data/place-pins.js';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import { buildOwnershipIndex } from '../scripts/lib/ownership-index.mjs';
import { offR, safeInset, PLINTH_EMBED_Y } from '../src/world/arch/tectonic-kernel.js';
import { SPEC_CR } from '../src/world/vegetation/tree-clearance.js';

const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
const [LON0, LAT0, KX, KZ] = raw[0].o, Q = raw[0].q;
const toXZ = (lon, lat) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
const GUNAWARMAN_ROADS = raw.filter(v => v.k === 'r' && /^Jalan (Gunawarman|Senopati)$/.test(v.n || ''))
  .map(v => { const p = []; for (let i = 0; i < v.p.length; i += 2) p.push([v.p[i] * Q, v.p[i + 1] * Q]); return p; });
const distToRoad = (x, z) => {
  let best = Infinity;
  for (const pl of GUNAWARMAN_ROADS) for (let i = 0; i + 1 < pl.length; i++) {
    const [a, b] = [pl[i], pl[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
  }
  return best;
};

const frame = (cx, cz, a) => {
  const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]];
  return { cx, cz, a, u, v, ry: -a, P: (du, dv) => [cx + u[0] * du + v[0] * dv, cz + u[1] * du + v[1] * dv], P3: (du, dv, y) => [cx + u[0] * du + v[0] * dv, y, cz + u[1] * du + v[1] * dv] };
};
const box = (fr, du, dv, y0, lu, h, lv) => { const [x, z] = fr.P(du, dv); return new THREE.BoxGeometry(lu, h, lv).rotateY(fr.ry).translate(x, y0 + h / 2, z); };
const cyl = (x, z, y0, h, r0, r1, seg = 12) => new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y0 + h / 2, z);
const ext = (rings, y0, y1) => {
  const sh = new THREE.Shape(rings[0].map(p => new THREE.Vector2(p[0], -p[1])));
  rings.slice(1).forEach(h => sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], -p[1])))));
  return new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, y0, 0);
};
const hollowParapet = (rg, y0, y1, outerOff = 0, thick = 1.35) => {
  const outR = Math.abs(outerOff) > 1e-4 ? (outerOff > 0 ? offR(rg, outerOff) : safeInset(rg, -outerOff)) : rg;
  return ext([outR, [...safeInset(outR, thick)].reverse()], y0, y1);
};
const edges = (ring, minL = 0.5) => {
  const o = [];
  for (let k = 0; k < ring.length; k++) {
    const a = ring[k], b = ring[(k + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < minL) continue;
    const t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    o.push({ a, b, l, t, n: [t[1], -t[0]], fr: frame(a[0], a[1], Math.atan2(t[1], t[0])) });
  }
  return o;
};
const LK = { frame, box, cyl, ext, hollowParapet, safeInset, edges };

function buildBounds() {
  const parts = [];
  const LMK = { put: (mat, geo) => { assert.ok(mat, 'null material'); geo.computeBoundingBox(); parts.push(geo.boundingBox.clone()); } };
  const M = new Proxy({}, { get: (_, k) => ({ name: String(k) }) });
  buildTheGunawarman({}, LMK, LK, M, 7);
  return parts;
}

test('The Gunawarman sits on the Google Maps pin, east of Jl. Gunawarman, facing the street', () => {
  const S = GUNAWARMAN_HOTEL, fr = frame(S.cx, S.cz, S.ang);
  const [px, pz] = toXZ(106.8078386, -6.2316194);
  const du = (px - S.cx) * fr.u[0] + (pz - S.cz) * fr.u[1], dv = (px - S.cx) * fr.v[0] + (pz - S.cz) * fr.v[1];
  assert.ok(du > S.main.u0 && du < S.main.u1 && dv > S.wing.v0 && dv < S.main.v1, `pin (${du.toFixed(1)}, ${dv.toFixed(1)}) outside hotel lot`);
  const [fx, fz] = fr.P(0, S.main.v1), [bx, bz] = fr.P(0, S.wing.v0);
  assert.ok(distToRoad(fx, fz) < distToRoad(bx, bz), 'street elevation (+v) must face Jl. Gunawarman');
  const dFront = distToRoad(fx, fz);
  assert.ok(dFront > 8 && dFront < 18, `front setback ${dFront.toFixed(1)} m out of the satellite-measured range`);
});

test('hotel geometry is grounded, bounded to its lot and never NaN', () => {
  const S = GUNAWARMAN_HOTEL, fr = frame(S.cx, S.cz, S.ang), parts = buildBounds();
  assert.ok(parts.length > 300, `only ${parts.length} parts; facade grammar missing`);
  const lot = [[S.main.u0 - 1.2, S.wing.v0 - 1.2], [S.main.u1 + 1.2, S.main.v1 + S.canopyProj + 1.6]];
  let minY = Infinity, maxY = -Infinity;
  for (const b of parts) {
    for (const v of [b.min, b.max]) assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z), 'NaN vertex');
    minY = Math.min(minY, b.min.y); maxY = Math.max(maxY, b.max.y);
    for (const [x, z] of [[b.min.x, b.min.z], [b.max.x, b.max.z]]) {
      const du = (x - S.cx) * fr.u[0] + (z - S.cz) * fr.u[1], dv = (x - S.cx) * fr.v[0] + (z - S.cz) * fr.v[1];
      assert.ok(du > lot[0][0] - 1.5 && du < lot[1][0] + 1.5 && dv > lot[0][1] - 1.5 && dv < lot[1][1], `part escapes lot at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
  }
  assert.ok(Math.abs(minY - PLINTH_EMBED_Y) < 1e-3, `lowest part at ${minY}, must embed to PLINTH_EMBED_Y`);
  assert.ok(maxY > 19 && maxY < 23.5, `roofline ${maxY.toFixed(2)} m is not a 4-storey hotel with rooftop plant`);
});

test('street trees clear the facade and canopy, and the lot stays free of yard trees', () => {
  const S = GUNAWARMAN_HOTEL, fr = frame(S.cx, S.cz, S.ang), site = gunawarmanHotelSite(LK);
  const [x0, x1, z0, z1] = site.noTreeRect;
  for (const [x, z, sp, sc] of site.trees) {
    assert.ok(!(x > x0 && x < x1 && z > z0 && z < z1), 'street tree inside the no-tree lot rect');
    const dv = (x - S.cx) * fr.v[0] + (z - S.cz) * fr.v[1];
    assert.ok(dv - S.main.v1 >= SPEC_CR[sp] * sc + 0.42, 'crown clips the facade');
    assert.ok(dv - S.main.v1 - SPEC_CR[sp] * sc > S.canopyProj, 'crown clips the entrance canopy');
    assert.ok(distToRoad(x, z) > 3.2, 'tree trunk on the carriageway');
  }
  for (const [x, z] of SCBD_OUTER_NIGHT_LAMPS) assert.ok(!(x > x0 + 6 && x < x1 && z > z0 && z < z1), `night pool (${x}, ${z}) baked inside the hotel`);
});

test('Senopati and Gunawarman corridor polylines follow the OSM centreline instead of cutting through lots', () => {
  for (const seg of SENOPATI_CORRIDOR_SEGS) {
    for (let t = 0; t <= 1; t += 0.1) {
      const x = seg.a[0] + (seg.b[0] - seg.a[0]) * t, z = seg.a[1] + (seg.b[1] - seg.a[1]) * t;
      assert.ok(distToRoad(x, z) < 1.5, `${seg.id} drifts ${distToRoad(x, z).toFixed(1)} m off the OSM centreline at t=${t.toFixed(1)}`);
    }
  }
});

test('Google pin names reach the compiled parcels and never shadow a curated lot', () => {
  const bIds = new Set(raw.filter(v => v.k === 'b').map(v => v.id));
  const own = buildOwnershipIndex();
  const curated = id => own.own.has(id) || (own.byId.get(id) || []).some(r => r.role === 'identity' && (r.name || r.type || r.ownFlag));
  for (const [id, names] of Object.entries(PLACE_PINS)) {
    assert.ok(bIds.has(id), `${id} is not an OSM building`);
    assert.ok(!curated(id), `${id} has a curated identity, so its pin entry is dead data`);
    assert.ok(names.length && names.every(n => typeof n === 'string' && n.trim() && !n.includes('|')), `${id} has an empty or raw pin name`);
  }
  const meta = JSON.parse(fs.readFileSync('public/compiled/parcels-meta.json', 'utf8'));
  const buf = zlib.gunzipSync(fs.readFileSync('public/compiled/parcels.bin.gz'));
  const store = new ParcelStore(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), meta.parcels.count, meta.parcels.stride);
  const out = {};
  for (const [id, names] of Object.entries(PLACE_PINS)) {
    if (!store.readInto(id, out)) continue;
    assert.equal(out.placeName, names[0], `${id} compiled with a stale place name`);
  }
  for (const id of Object.keys(GUNAWARMAN_PIN_EVIDENCE)) {
    assert.ok(bIds.has(id) && curated(id) && !PLACE_PINS[id], `${id} needs a curated owner instead of a fallback pin`);
    const identity = own.byId.get(id).find(r => r.role === 'identity' && r.name);
    assert.equal(store.readInto(id, out) && out.placeName, identity.name, `${id} lost its curated label`);
  }
  assert.equal(store.readInto('w528351538', out) && out.placeName, 'Publish Gunawarman / DND Bar', 'Sofia must not be bound to the lot at z 5684');
  assert.equal(store.readInto('w124080185', out) && out.placeName, 'The Gunawarman');
});

test('Gunawarman 35 sits on the Monolog pin at the Erlangga I corner and stays grounded and finite', () => {
  const G = GUNAWARMAN_35;
  const [px, pz] = toXZ(106.8078113, -6.2351171);
  assert.ok(px > G.x0 && px < G.x1 && pz > G.z0 && pz < G.z1, `Monolog pin (${px.toFixed(1)}, ${pz.toFixed(1)}) outside the block`);
  assert.ok(distToRoad(G.x0, (G.z0 + G.z1) / 2) < distToRoad(G.x1, (G.z0 + G.z1) / 2), 'curved street face must be the west face');
  const parts = [];
  const LMK = { put: (mat, geo) => { assert.ok(mat, 'null material'); geo.computeBoundingBox(); parts.push(geo.boundingBox.clone()); } };
  buildGunawarman35({}, LMK, LK, new Proxy({}, { get: (_, k) => ({ name: String(k) }) }), 3);
  assert.ok(parts.length > 60);
  let minY = Infinity, maxY = -Infinity;
  for (const b of parts) {
    for (const v of [b.min, b.max]) assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z), 'NaN vertex');
    assert.ok(b.min.x > G.forecourt.x0 - 0.5 && b.max.x < G.x1 + 0.5 && b.min.z > G.forecourt.z0 - 0.5 && b.max.z < G.forecourt.z1 + 0.5, 'part escapes the lot');
    minY = Math.min(minY, b.min.y); maxY = Math.max(maxY, b.max.y);
  }
  assert.ok(Math.abs(minY - PLINTH_EMBED_Y) < 1e-3, `lowest part ${minY}`);
  assert.ok(maxY > 13 && maxY < 14.5, `stair drum top ${maxY}`);
  for (const [x, z, sp, sc] of gunawarman35Site().trees) {
    assert.ok(G.x0 - x >= SPEC_CR[sp] * sc + 0.42, 'street tree crown clips the facade');
    assert.ok(distToRoad(x, z) > 3.2, 'tree trunk on the carriageway');
  }
});
