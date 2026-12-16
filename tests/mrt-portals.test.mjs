import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { initMath } from '../src/core/math.js';
import { ISTORA_PORTALS } from '../src/world/streetscape/istora-arrival-plan.js';
import { placeMrtPortals } from '../src/world/streetscape/istora-arrival.js';
import { MRT_STATIONS, MRT_PORTAL_NODES, MRT_PORTAL_SHELL_CURATION, MRT_PORTAL_SHELL_HOSTS, mrtBuildingBlocker, mrtPortalPlan } from '../src/world/streetscape/mrt-portals-plan.js';
import { DUKUH_ATAS_KOTA_BNI_CURATION } from '../src/world/landmarks/dukuh-atas-kota-bni-plan.js';

const gz = name => JSON.parse(gunzipSync(readFileSync(new URL('../public/' + name + '.json.gz', import.meta.url))));
const src = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8');
const fusion = gz('data/osm-fusion').records.filter(r => !r.deleted && r.kind === 'poi');
const UNDERGROUND = { ...MRT_STATIONS, istora: { at: [-2092, 4287] } };

test('every portal row is a mapped OSM entrance or lift, and none is missed', () => {
  const byId = new Map(fusion.map(r => [r.id, r]));
  for (const n of MRT_PORTAL_NODES) {
    const r = byId.get(n.node);
    assert.ok(r, n.node);
    assert.ok(Math.hypot(r.bbox[0] - n.x, r.bbox[1] - n.z) < 0.01, n.node + ' threshold moved');
    if (n.lift) assert.equal(r.tags.highway, 'elevator', n.node);
    else {
      assert.equal(r.tags.railway, 'subway_entrance', n.node);
      assert.equal(r.tags.ref || r.tags.name, n.ref, n.node);
    }
  }
  const known = new Set([...MRT_PORTAL_NODES.map(n => n.node), ...ISTORA_PORTALS.map(p => p.node)]);
  const near = r => Object.values(UNDERGROUND).some(s => Math.hypot(r.bbox[0] - s.at[0], r.bbox[1] - s.at[1]) < 200);
  const mapped = fusion.filter(r => (r.tags.railway === 'subway_entrance' || r.tags.highway === 'elevator') && near(r));
  assert.deepEqual(mapped.filter(r => !known.has(r.id)).map(r => r.id), []);
});

test('shell curation survives the ?curation-only split (declaration evaluated alone)', () => {
  const code = src('world/streetscape/mrt-portals-plan.js');
  const start = code.indexOf('export const MRT_PORTAL_SHELL_CURATION');
  const decl = code.slice(start, code.indexOf('\n};\n', start) + 3).replace(/^export /, '');
  const isolated = new Function(decl + '\nreturn MRT_PORTAL_SHELL_CURATION;')();
  assert.deepEqual(isolated, MRT_PORTAL_SHELL_CURATION);
  for (const v of Object.values(isolated)) assert.equal(v.own, true);
});

test('invented pavilion spots are gone from the host modules', () => {
  assert.doesNotMatch(src('world/landmarks/senayan-gbk-dpr.js'), /-3044\.0, 4950\.5|mrtSenayanEnt/);
  assert.doesNotMatch(src('world/streetscape/transit-decor.js'), /MRT_SPOTS|-520\.5, 1142/);
  assert.doesNotMatch(src('world/landmarks/sudirman-mid-corridor.js'), /mrtPairs|-694\.0, 2786\.0/);
  assert.doesNotMatch(src('world/streetscape/jaksel-env-details.js'), /mrtStops|-1368, 3678/);
  assert.doesNotMatch(src('world/landmarks/dukuh-atas-kota-bni.js'), /addDet\('w4941427(58|67)'/);
  assert.match(src('world/landmarks/stage1-central.js'), /\['mrtPortals', \(\) => initMrtPortals\(ctx\)\]/);
  assert.match(src('world/streetscape/jaksel-env-details.js'), /\.\.\.MRT_PORTAL_SHELL_CURATION/);
});

// The plan is a pure function of the compiled atlas. Lock what fits, so a
// road or data change that drops a portal fails here instead of silently.
const EXPECT_SKIPPED = {
  world: ['n10121357652', 'n11871166077', 'n13736908074'],
  'world-canonical': ['n10121357652', 'n13456511728', 'n13456511730', 'n11871166077', 'n13736908074'],
};

for (const variant of ['world', 'world-canonical']) test('portal envelopes clear asphalt, walks, buildings and each other: ' + variant, t => {
  const data = gz('compiled/' + variant), q = data[0].q;
  const pts2 = p => Array.from({ length: p.length / 2 }, (_, i) => [q * p[2 * i], q * p[2 * i + 1]]);
  const box = [-2900, 750, -400, 4900];
  const inBox = ([x, z]) => x > box[0] && z > box[1] && x < box[2] && z < box[3];
  const rs = data.filter(r => r.k === 'r' && !r.y && r.p && pts2(r.p).some(inBox));
  const raw = createRoadCorridorIndex(rs.map(r => ({ ...r, pts: pts2(r.p) })));
  const roads = createRoadCorridorIndex(rs.map(r => ({ ...r, pts: filletGroundRoad(r, pts2(r.p), false) })));
  const plan = mrtPortalPlan(roads, { blocked: mrtBuildingBlocker(data.filter(r => r.k === 'b'), pts2) });
  assert.deepEqual(plan.skipped.map(s => s.node).sort(), [...EXPECT_SKIPPED[variant]].sort());
  assert.equal(plan.active.length + plan.skipped.length, MRT_PORTAL_NODES.length);

  // Independent of the plan's own blocker: every building record except the
  // shells this kit owns, including those in the Dukuh Atas curation.
  const owned = new Set(Object.keys(MRT_PORTAL_SHELL_CURATION));
  assert.deepEqual([...owned].sort(), MRT_PORTAL_SHELL_HOSTS.map(([id]) => id).sort());
  assert.ok(!DUKUH_ATAS_KOTA_BNI_CURATION.w494142767 && !DUKUH_ATAS_KOTA_BNI_CURATION.w494142758, 'one owner per shell');
  // Each owned shell sits on the threshold of the portal that replaces it.
  for (const [id, node] of MRT_PORTAL_SHELL_HOSTS) {
    const b = data.find(r => r.id === id), n = MRT_PORTAL_NODES.find(m => m.node === node);
    const ring = pts2(b.r[0]), c = ring.reduce((s, [x, z]) => [s[0] + x / ring.length, s[1] + z / ring.length], [0, 0]);
    if (id==='w492893119') {
      // 25.5 m long: the doorway lies at the street end, not in its centre.
      const entry=plan.active.find(p=>p.node===node);
      assert.ok(entry && entry.ref==='B' && entry.tx<-.999);
      for (const u of [0,entry.depth]) for (const v of [-entry.hw,entry.hw]) {
        const [x,z]=entry.at(u,v);
        assert.ok(x>Math.min(...ring.map(p=>p[0])) && x<Math.max(...ring.map(p=>p[0])));
        assert.ok(z>Math.min(...ring.map(p=>p[1])) && z<Math.max(...ring.map(p=>p[1])));
      }
      assert.ok(Math.hypot(...entry.at(entry.depth/2,0).map((a,i)=>a-c[i]))<1);
    } else assert.ok(Math.hypot(c[0] - n.x, c[1] - n.z) < 8, id + ' is not at ' + node);
  }
  const ids = new Set(data.filter(r => r.k === 'b').map(r => r.id));
  for (const id of Object.keys(MRT_PORTAL_SHELL_CURATION)) assert.ok(ids.has(id), 'shell ' + id + ' missing from ' + variant);
  const blds = data.filter(r => r.k === 'b' && !owned.has(r.id) && r.r?.[0]?.length >= 6)
    .map(r => pts2(r.r[0])).filter(p => p.some(inBox));
  const pip = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };

  let minDrive = Infinity;
  for (const p of plan.active) {
    assert.ok(Math.hypot(p.at(0, 0)[0] - p.x, p.at(0, 0)[1] - p.z) < 1e-9, 'opens on the mapped threshold');
    const ex = new Set(p.id ? [p.id] : []);
    for (let i = 0; i <= 16; i++) for (const v of [-p.hw, -p.hw / 2, 0, p.hw / 2, p.hw]) {
      const [x, z] = p.at(i * p.depth / 16, v);
      for (const idx of [raw, roads]) {
        const d = idx.minGroundEdgeClearance(x, z, { driveOnly: true, excludeIds: ex, maxDist: 6 });
        assert.ok(d > 0.2, `${p.node} on asphalt at ${x.toFixed(1)},${z.toFixed(1)} (${d.toFixed(2)})`);
        minDrive = Math.min(minDrive, d);
      }
      assert.ok(!blds.some(b => pip(x, z, b)), `${p.node} inside a building at ${x.toFixed(1)},${z.toFixed(1)}`);
      for (const o of plan.active) if (o !== p) assert.ok(!inside(o, x, z), p.node + ' overlaps ' + o.node);
    }
  }
  t.diagnostic(JSON.stringify({ active: plan.active.length, minDrive: +minDrive.toFixed(2) }));
});

function inside(p, x, z) {
  const dx = x - p.x, dz = z - p.z, u = dx * p.tx + dz * p.tz, v = dz * p.tx - dx * p.tz;
  return u >= -1e-6 && u <= p.depth + 1e-6 && Math.abs(v) <= p.hw + 1e-6;
}

test('kit draws every active portal inside its own envelope, with the station badge', () => {
  const data = gz('compiled/world'), q = data[0].q;
  const pts2 = p => Array.from({ length: p.length / 2 }, (_, i) => [q * p[2 * i], q * p[2 * i + 1]]);
  const rs = data.filter(r => r.k === 'r' && !r.y && r.p && pts2(r.p).some(([x, z]) => x > -2900 && x < -400 && z > 750 && z < 4900));
  const roads = createRoadCorridorIndex(rs.map(r => ({ ...r, pts: filletGroundRoad(r, pts2(r.p), false) })));
  const plan = mrtPortalPlan(roads, { blocked: mrtBuildingBlocker(data.filter(r => r.k === 'b'), pts2) });
  const geometry = [];
  const frame = (x, z, a) => ({ ry: -a, P: (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), z + u * Math.sin(a) + v * Math.cos(a)] });
  const box = (f, u, v, y, w, h, d) => { const [x, z] = f.P(u, v); return new THREE.BoxGeometry(w, h, d).rotateY(f.ry).translate(x, y + h / 2, z); };
  const ctx = { state: {}, scene: new THREE.Scene(), REC: { a: [] }, pts2, roadIntel: roads, LK: { frame }, box, LMK: { put(m, g, id) { geometry.push({ m, g, id }); } } };
  initMath(ctx);
  const M = Object.fromEntries(['red', 'stone', 'warm', 'blue', 'glass', 'silver', 'metal'].map(k => [k, new THREE.MeshStandardMaterial()]));
  for (const [key, station] of Object.entries(MRT_STATIONS)) placeMrtPortals(ctx, plan.active.filter(p => p.station === key), M, station);
  assert.equal(ctx.FT.length, plan.active.length);
  assert.equal(ctx.scene.children.length, 0, 'everything batched through LMK');
  for (const p of plan.active) {
    const parts = geometry.filter(({ id }) => ctx.FT[id].rec.id === p.node);
    assert.ok(parts.length > 10, p.node);
    assert.equal(parts.filter(({ m }) => m === M.red).length, p.lift ? 0 : 1, p.node + ' line badge');
    for (const { g } of parts) {
      const a = g.getAttribute('position');
      for (let i = 0; i < a.count; i++) {
        const dx = a.getX(i) - p.x, dz = a.getZ(i) - p.z, y = a.getY(i);
        assert.ok(Number.isFinite(dx + dz + y));
        const u = dx * p.tx + dz * p.tz, v = dz * p.tx - dx * p.tz;
        assert.ok(u > -0.95 && u < p.depth + 0.2 && Math.abs(v) < p.hw + 0.2 && y > -0.3 && y < 4.2,
          `${p.node} part escapes its envelope (u=${u.toFixed(2)} v=${v.toFixed(2)} y=${y.toFixed(2)})`);
      }
    }
    assert.match(ctx.FT[parts[0].id].rec.n, new RegExp('^MRT ' + MRT_STATIONS[p.station].name + ' · ' + (p.lift ? 'Lift$' : 'Pintu ' + p.ref + '$')));
  }
});
