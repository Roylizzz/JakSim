import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import {
  HI_FOOTPRINT_ID, HI_SLAB, HI_WING, HI_TERRACE, HI_LOBBY, HI_PORTE, HI_PODIUM, HI_GARDEN, rectRing, hiSlabRoof, hiWingRoof, wingVaults,
} from '../src/world/landmarks/hotel-indonesia-plan.js';

const raw = JSON.parse(gunzipSync(readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))));
const q = raw[0].q;
const pairs = a => Array.from({ length: a.length / 2 }, (_, i) => [a[2 * i] * q, a[2 * i + 1] * q]);
const FOOT = pairs(raw.find(r => r.id === HI_FOOTPRINT_ID).r[0]);
const ROADS = raw.filter(r => r.k === 'r').map(r => ({ id: r.id, w: r.w || 3, pts: pairs(r.p) }));

const inside = (p, rg) => {
  let c = false;
  for (let i = 0, j = rg.length - 1; i < rg.length; j = i++) {
    const [xi, zi] = rg[i], [xj, zj] = rg[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < (xj - xi) * (p[1] - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const segDist = (p, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
};
const lineDist = (p, pts) => Math.min(...pts.slice(1).map((b, i) => segDist(p, pts[i], b)));
const ringDist = (p, rg) => lineDist(p, [...rg, rg[0]]);
const inFoot = (p, tol) => inside(p, FOOT) || ringDist(p, FOOT) <= tol;
const carriage = p => Math.min(...ROADS.filter(r => r.pts.some(v => Math.abs(v[0] - p[0]) < 150 && Math.abs(v[1] - p[1]) < 150))
  .map(r => lineDist(p, r.pts) - r.w / 2));
const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0));

test('every massing part stays on the OSM footprint', () => {
  for (const [name, part, tol] of [['slab', HI_SLAB, 0.6], ['wing', HI_WING, 0.6], ['terrace', HI_TERRACE, 0.3], ['lobby', HI_LOBBY, 0.3]]) {
    for (const p of rectRing(part)) assert.ok(inFoot(p, tol), `${name} corner ${p} off footprint`);
  }
  for (const p of HI_PODIUM.ring) assert.ok(inFoot(p, 0.9), `podium vertex ${p} off footprint`);
  const { oval: o, skylight: s } = HI_PODIUM;
  for (const p of [[o.cx - o.rx, o.cz], [o.cx + o.rx, o.cz], [o.cx, o.cz - o.rz], [o.cx, o.cz + o.rz],
    [s.cx - s.w / 2, s.cz - s.d / 2], [s.cx + s.w / 2, s.cz + s.d / 2]]) assert.ok(inside(p, HI_PODIUM.ring), `podium roof feature ${p}`);
});

test('massing parts abut without overlapping', () => {
  const parts = { slab: HI_SLAB, wing: HI_WING, terrace: HI_TERRACE, lobby: HI_LOBBY };
  const names = Object.keys(parts);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    assert.ok(overlap(parts[names[i]], parts[names[j]]) < 1e-6, `${names[i]} overlaps ${names[j]}`);
  }
  assert.equal(HI_WING.z0, HI_SLAB.z1);
  assert.equal(HI_LOBBY.x0, HI_SLAB.x1);
  assert.equal(HI_PODIUM.ring[2][0], HI_SLAB.x0);
});

test('long teal east-west Ramayana rises above white 8-storey Ganesha, sign wall clears crown', () => {
  assert.equal(HI_WING.floors+1,14);
  assert.equal(HI_SLAB.floors+1,8);
  assert.ok(HI_WING.x1-HI_WING.x0>120 && HI_SLAB.z1-HI_SLAB.z0>90);
  assert.ok(hiWingRoof() > hiSlabRoof() + 10 && hiWingRoof() > HI_PODIUM.h + 10 && hiSlabRoof() > HI_LOBBY.h);
  assert.ok(HI_WING.endWall.top - hiWingRoof() > 2 * HI_WING.sign.charH);
  const v = wingVaults();
  assert.equal(v.length, HI_WING.vaults);
  assert.ok(v[0].x0 >= HI_WING.x0 && v.at(-1).x1 <= HI_WING.endWall.x0 + 1e-9);
});

test('porte-cochere spans the drop-off lane with its columns off every carriageway', () => {
  const drive = ROADS.find(r => r.id === 'w229295072');
  const mid = [(HI_PORTE.x0 + HI_PORTE.x1) / 2, (HI_PORTE.z0 + HI_PORTE.z1) / 2];
  assert.ok(lineDist(mid, drive.pts) < 3, 'canopy is not over the drop-off lane');
  for (const z of HI_PORTE.cols) {
    assert.ok(carriage([HI_PORTE.colX, z]) > 0.8, `column at z ${z} is on a carriageway`);
    assert.ok(!inside([HI_PORTE.colX, z], FOOT));
  }
  assert.equal(HI_PORTE.x0, HI_LOBBY.x1);
});

test('Sky Pool on shared mall roof west of the drum, never atop the bedrooms or the PV field', () => {
  for(const name of ['jakpus','jakpus-canonical']){
    const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/data/'+name+'.json.gz',import.meta.url))));
    const host=pairs(rows.find(r=>r.id==='w120691243').r[0]);
    for(const corner of rectRing(HI_GARDEN))assert.ok(inside(corner,host),name+' '+corner);
    for(const [u,v] of HI_GARDEN.pool){
      const p=[u-668,v+1310];
      assert.ok(inside(p,rectRing(HI_GARDEN))&&inside(p,host)&&!inside(p,FOOT));
    }
    assert.equal(HI_GARDEN.z1,HI_WING.z0);
    assert.ok(HI_GARDEN.deck<hiWingRoof() && HI_GARDEN.deck>HI_PODIUM.h+1.35);
  }
});
