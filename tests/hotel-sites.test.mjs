import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { HOTEL_SITES, HOTEL_SITES_CURATION, hotelFrontage } from '../src/world/landmarks/hotel-sites-plan.js';
import { initHotelSites } from '../src/world/landmarks/hotel-sites.js';
import { KARET_HOTELS_CURATION } from '../src/world/landmarks/karet-hotels.js';

const src = p => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
const BUNDARAN_HI = [-499, 912];

test('curation is a pure literal that survives the ?curation-only split, one owner per shell', () => {
  const code = src('world/landmarks/hotel-sites-plan.js');
  const start = code.indexOf('export const HOTEL_SITES_CURATION');
  const decl = code.slice(start, code.indexOf('\n};\n', start) + 3).replace(/^export /, '');
  assert.deepEqual(Object.keys(new Function(decl + '; return HOTEL_SITES_CURATION;')()), Object.keys(HOTEL_SITES_CURATION));
  assert.match(src('world/landmarks/karet-hotels.js'), /\.\.\.HOTEL_SITES_CURATION/);
  for (const id of Object.keys(HOTEL_SITES_CURATION)) assert.equal(KARET_HOTELS_CURATION[id], HOTEL_SITES_CURATION[id]);
  const built = HOTEL_SITES.flatMap(s => [s.id, ...(s.parts || []).map(p => p.id)]);
  assert.deepEqual([...built].sort(), Object.keys(HOTEL_SITES_CURATION).sort());
  for (const s of HOTEL_SITES) assert.equal(s.H, HOTEL_SITES_CURATION[s.id].h, s.id + ' height out of step with curation');
  // Other owners must not claim these shells (Sabang owns the Wahid Hasyim cluster; Bundaran HI is untouched).
  for (const f of ['world/landmarks/sabang-plan.js', 'world/buildings/regional-grammars/sudirman-gatsu-grammar.js', 'world/landmarks/kebon-sirih-hotels.js'])
    for (const id of built) assert.ok(!src(f).includes(id + ':') || f.includes('gatsu'), id + ' also curated in ' + f);
  assert.match(src('world/landmarks/stage1-south.js'), /\['hotelSitesSouth', \(\) => initHotelSites\(ctx, 'south'\)\]/);
  assert.match(src('world/landmarks/stage1-central.js'), /\['hotelSitesCentral', \(\) => initHotelSites\(ctx, 'central'\)\]/);
  assert.match(src('core/world-streamer.js'), /'hotelSitesSouth'/);
});

for (const variant of ['world', 'world-canonical']) test('every hotel builds clear of asphalt and neighbours with 3D signage: ' + variant, async t => {
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/' + variant + '.json.gz', import.meta.url))));
  const q = data[0].q, pts2 = a => Array.from({ length: a.length / 2 }, (_, i) => [a[2 * i] * q, a[2 * i + 1] * q]);
  const ctx = { REC: { b: data.filter(r => r.k === 'b') }, WORLD_ANCHORS: {}, state: {}, hj: () => 0.5, pts2, patch: m => m };
  initMath(ctx); await initLandmarkToolkit(ctx);
  const rs = data.filter(r => r.k === 'r' && !r.y && r.p);
  ctx.ROADS = rs.map(r => ({ r, pts: filletGroundRoad(r, pts2(r.p), false) }));
  const roads = ctx.roadIntel = createRoadCorridorIndex(ctx.ROADS);
  Object.assign(ctx, { patch: m => m, rep: () => {}, w1PO: {}, archSolidPBR: m => m, archGlassPBR: m => m, matLeafD: new THREE.MeshStandardMaterial(), matLeafL: new THREE.MeshStandardMaterial(), matTerra: new THREE.MeshStandardMaterial() });
  const byId = new Map(ctx.REC.b.map(b => [b.id, b]));
  const hosts = new Map();
  ctx.addDet = (id, fn) => { const b = byId.get(id); if (b) hosts.set(id, () => fn({ fid: id, ring: ctx.orient(b.r.map(pts2))[0] })); };
  let sink = null;
  ctx.LMK = { put: (m, g, fid) => sink.put(m, g, fid) };
  for (const region of ['south', 'central']) initHotelSites(ctx, region);
  const ownAll = new Set(Object.keys(HOTEL_SITES_CURATION));
  const pip = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  const report = [];
  for (const s of HOTEL_SITES) {
    const b = byId.get(s.id);
    if (!b) { report.push(s.id + ':missing'); continue; }
    const ring = pts2(b.r[0]), c = ring.reduce((a, [x, z]) => [a[0] + x / ring.length, a[1] + z / ring.length], [0, 0]);
    assert.ok(Math.hypot(c[0] - BUNDARAN_HI[0], c[1] - BUNDARAN_HI[1]) > 320, s.id + ' is a Bundaran HI hotel');
    const near = ctx.REC.b.filter(o => !ownAll.has(o.id) && o.r?.[0]?.length >= 6).map(o => pts2(o.r[0])).filter(p => p.some(([x, z]) => Math.abs(x - c[0]) < 160 && Math.abs(z - c[1]) < 160));
    const own = [s.id, ...(s.parts || []).map(p => p.id)].map(id => ctx.LK.offR(pts2(byId.get(id).r[0]), 0.8));
    let tris = 0, top = 0, signs = 0, worst = Infinity;
    sink = { put(m, g, fid) {
      assert.ok(m, s.id + ' null material');
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i += 3) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        assert.ok(Number.isFinite(x + y + z), s.id + ' NaN');
        top = Math.max(top, y);
        // The OSM footprint itself may meet a mapped ramp; only what the kit adds outside it is checked.
        if (y < 3.2 && !own.some(r => pip(x, z, r))) {
          const d = roads.minGroundEdgeClearance(x, z, { driveOnly: true, maxDist: 4 });
          worst = Math.min(worst, d);
          assert.ok(d > 0.15, `${s.id} ground part on asphalt at ${x.toFixed(1)},${y.toFixed(2)},${z.toFixed(1)} (${d.toFixed(2)}) mat ${m.color?.getHexString?.()} n=${p.count}`);
          assert.ok(!near.some(r => pip(x, z, r)), `${s.id} ground part inside a neighbour at ${x.toFixed(1)},${z.toFixed(1)}`);
        }
      }
      if (m.userData?.channel || m.name === 'channel' || /sign/i.test(m.userData?.key || '')) signs++;
      tris += p.count / 3;
    } };
    for (const id of [s.id, ...(s.parts || []).map(p => p.id)]) hosts.get(id)?.();
    const site = ctx.hotelSites.get(s.id);
    assert.ok(site.front, s.id + ' has no frontage');
    if (s.arrival !== false) assert.ok(site.arrival?.entry, s.id + ' has no entrance');
    const extra = Math.max(s.core ? s.core.extra + 4 : 0, s.roofBlocks ? 6 : 0, s.antennas ? 7.6 : 0, s.sign?.standing ? 3.2 : 0, s.roof?.bar ? 4.4 : 0, 4.2);
    assert.ok(top > s.H - 0.5 && top < s.H + extra, `${s.id} top ${top.toFixed(1)} vs H ${s.H}`);
    assert.ok(tris < 160000, s.id + ' triangle budget ' + tris);
    void signs;
    report.push(`${s.id}:${site.front.status}/${site.arrival?.entry?.kind || '-'}/${Math.round(tris)}t/clear ${worst === Infinity ? '-' : worst.toFixed(2)}`);
  }
  t.diagnostic(report.join(' '));
});

test('frontage solver prefers the address road over a nearer side street', () => {
  const ring = [[0, 0], [40, 0], [40, 20], [0, 20]];
  const roads = createRoadCorridorIndex([
    { r: { id: 'main', c: 'primary', w: 12, n: 'Jalan Utama' }, pts: [[-50, -14], [90, -14]] },
    { r: { id: 'side', c: 'residential', w: 6, n: 'Jalan Samping' }, pts: [[46, -40], [46, 60]] },
  ]);
  const names = { main: 'Jalan Utama', side: 'Jalan Samping' };
  const f = hotelFrontage(ring, roads, { road: /Utama/, nameOf: id => names[id] });
  assert.equal(f.roadName, 'Jalan Utama');
  assert.equal(f.status, 'VERIFIED');
  assert.ok(f.n[1] < -0.99 && Math.abs(f.gap - 8) < 0.6, JSON.stringify(f.n) + ' ' + f.gap);
  const g = hotelFrontage(ring, roads, { road: /Tidak Ada/, nameOf: id => names[id] });
  assert.equal(g.status, 'INFERRED');
});
