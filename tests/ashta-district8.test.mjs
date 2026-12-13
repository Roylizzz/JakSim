import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { ASHTA_PLAN } from '../src/world/landmarks/ashta-district8.js';

const inPoly = (x, z, rg) => {
  let c = false;
  for (let i = 0, j = rg.length - 1; i < rg.length; j = i++) {
    const [xi, zi] = rg[i], [xj, zj] = rg[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const distToPolyline = (x, z, pts) => {
  let d = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return d;
};
assert.ok(inPoly(0.5, 0.5, [[0, 0], [1, 0], [1, 1], [0, 1]]) && !inPoly(2, 0.5, [[0, 0], [1, 0], [1, 1], [0, 1]]), 'inPoly self-check');
assert.ok(Math.abs(distToPolyline(0, 1, [[-1, 0], [1, 0]]) - 1) < 1e-9, 'distToPolyline self-check');

const raw = JSON.parse(gunzipSync(readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))));
const q = raw[0].q;
const pairs = (a) => Array.from({ length: a.length / 2 }, (_, i) => [a[2 * i] * q, a[2 * i + 1] * q]);
const near = (pts) => pts.some(([x, z]) => Math.abs(x + 2285) < 160 && Math.abs(z - 5060) < 160);
const BLD = raw.filter((r) => r.k === 'b' && r.r?.[0]).map((r) => ({ id: r.id, h: r.h, ring: pairs(r.r[0]) })).filter((b) => near(b.ring));
const ROADS = raw.filter((r) => r.k === 'r' && r.p && !/^(footway|steps|pedestrian|path|cycleway)$/.test(r.c || ''))
  .map((r) => ({ id: r.id, w: r.w || 4, pts: pairs(r.p) })).filter((r) => near(r.pts));
const envSrc = readFileSync(new URL('../src/world/landmarks/scbd-district-env.js', import.meta.url), 'utf8');
const ashtaSrc = readFileSync(new URL('../src/world/landmarks/ashta-district8.js', import.meta.url), 'utf8');

const fP = (f, u, v) => [f.cx + u * Math.cos(f.ang) - v * Math.sin(f.ang), f.cz + u * Math.sin(f.ang) + v * Math.cos(f.ang)];
const rectPts = (f, uc, vc, L, W, n = 6) => {
  const pts = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) pts.push(fP(f, uc + (i / n - 0.5) * L, vc + (j / n - 0.5) * W));
  return pts;
};
const clearOfBuildings = (pts, label, skip = []) => {
  for (const [x, z] of pts) for (const b of BLD) {
    if (skip.includes(b.id)) continue;
    assert.ok(!inPoly(x, z, b.ring), `${label} (${x.toFixed(1)}, ${z.toFixed(1)}) inside ${b.id}`);
  }
};
const clearOfRoads = (pts, label, pad) => {
  for (const [x, z] of pts) for (const r of ROADS) {
    const d = distToPolyline(x, z, r.pts);
    assert.ok(d >= r.w * 0.5 + pad, `${label} (${x.toFixed(1)}, ${z.toFixed(1)}) on road ${r.id} (d ${d.toFixed(2)})`);
  }
};

test('w498714775 is the 138 m 25hours hotel tower, not a capped mall block', () => {
  const t = BLD.find((b) => b.id === ASHTA_PLAN.hotelId);
  assert.ok(t, 'hotel tower missing from extract');
  assert.equal(ASHTA_PLAN.hotel.H, t.h, 'tower height must follow the extract');
  const line = envSrc.split('\n').find((l) => l.trim().startsWith(`${ASHTA_PLAN.hotelId}:`));
  assert.match(line, /h:\s*138\b/);
  assert.match(line, /t:\s*'hotel'/);
  assert.ok(ASHTA_PLAN.hotel.podiumH < 24 && ASHTA_PLAN.hotel.podiumH > 16, 'four retail floors');
  assert.ok(!/syn_ashta_south/.test(ashtaSrc), 'the old south wing sat on the Senopati drive');
});

test('Eternity ring in the plan matches the extract', () => {
  const e = BLD.find((b) => b.id === ASHTA_PLAN.eternity.id);
  assert.ok(e);
  ASHTA_PLAN.eternity.ring.forEach((p, i) => assert.ok(Math.hypot(p[0] - e.ring[i][0], p[1] - e.ring[i][1]) < 0.3, `eternity[${i}]`));
});

test('synthetic ASHTA wings stay off every OSM building and motorable road', () => {
  for (const [id, poly] of Object.entries(ASHTA_PLAN.wings)) {
    const [a,b,,d] = poly;
    const pts = [];
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) {
      // Check the whole rotated base, not the vacant corners of an AABB.
      pts.push(a.map((x,k)=>x+(b[k]-x)*i/10+(d[k]-x)*j/10));
    }
    clearOfRoads(pts, id, 0);
    clearOfBuildings(pts, id);
  }
  const NF = ASHTA_PLAN.northFrame;
  clearOfBuildings(rectPts(NF, 0, 0, 46.6, 30.6), 'north wing');
  clearOfBuildings(rectPts({ cx: -2292, cz: 5032, ang: 0.2 }, 0, 0, 24.4, 39.2), 'connector');
});

test('Senopati water wall sits on the drive island; palms clear of drive and tower', () => {
  const W = ASHTA_PLAN.waterWall;
  const wall = rectPts(W, 0, 0, W.L, W.T + 2.4);
  clearOfBuildings(wall, 'water wall');
  clearOfRoads(wall, 'water wall', 0.4);
  for (const [x, z] of ASHTA_PLAN.forecourtPalms) {
    clearOfRoads([[x, z]], 'palm', 2.0);
    for (const b of BLD) {
      assert.ok(!inPoly(x, z, b.ring), `palm in ${b.id}`);
      let d = Infinity;
      for (let i = 0; i < b.ring.length; i++) d = Math.min(d, distToPolyline(x, z, [b.ring[i], b.ring[(i + 1) % b.ring.length]]));
      assert.ok(d >= 4.0, `palm ${x},${z} only ${d.toFixed(1)} m from ${b.id}`);
    }
  }
});

test('SCBD lobby fountain sits in front of the north wing, clear of Prosperity and roads', () => {
  const NF = ASHTA_PLAN.northFrame, SF = ASHTA_PLAN.scbdFountain;
  const pts = rectPts(NF, SF.u, SF.v, SF.w, SF.d);
  clearOfBuildings(pts, 'fountain');
  clearOfRoads(pts, 'fountain', 0.5);
  assert.ok(SF.v + SF.d / 2 < -21.6 - 1.0, 'fountain must stand clear of the canopy column row');
});

test('ASHTA screen and pylon hang on the Eternity podium corner, beside the drive', () => {
  const E = ASHTA_PLAN.eternity;
  const [nw, sw] = E.ring;
  const len = Math.hypot(nw[0] - sw[0], nw[1] - sw[1]);
  assert.ok(E.westLen < len - 2, 'west screen within the west face');
  const [tx, tz] = ASHTA_PLAN.totem;
  clearOfBuildings([[tx, tz]], 'pylon');
  clearOfRoads([[tx, tz]], 'pylon', 0.9);
});
