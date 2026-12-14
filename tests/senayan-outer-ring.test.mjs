import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import {
  SENAYAN_OUTER_RING_CURATION,
  initSenayanOuterRing,
} from '../src/world/landmarks/senayan-outer-ring.js';
import { GBK_SOFTBALL_SUPPORT_CURATION } from '../src/world/landmarks/gbk-softball-stands.js';
import { inGbkField } from '../src/world/landmarks/gbk-softball-field-plan.js';
import { SENAYAN_GBK_DPR_CURATION } from '../src/world/landmarks/senayan-gbk-dpr.js';
import { SENAYAN_PRECINCT_CURATION } from '../src/world/landmarks/senayan-precinct-detail.js';
import { SENAYAN_SUDIRMAN_CURATION } from '../src/world/landmarks/senayan-sudirman-detail.js';
import { SENAYAN_CITY_ZONE_CURATION } from '../src/world/landmarks/senayan-city-zone.js';
import { DPR_SENAYAN_PALMERAH_CURATION } from '../src/world/landmarks/dpr-senayan-palmerah-blocks.js';

function loadExtract() {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const Qd = raw[0].q;
  const pts2 = (a) => {
    const o = [];
    for (let i = 0; i < a.length; i += 2) o.push([a[i] * Qd, a[i + 1] * Qd]);
    return o;
  };
  const blds = new Map();
  for (const d of raw.slice(1)) {
    if (d.k !== 'b') continue;
    const r = Array.isArray(d.r?.[0]) ? pts2(d.r[0]) : pts2(d.r || []);
    let sx = 0, sz = 0;
    for (const [x, z] of r) { sx += x; sz += z; }
    blds.set(d.id, { id: d.id, ring: r, cx: sx / r.length, cz: sz / r.length });
  }
  const extra = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/overture-gapfill.json.gz')));
  assert.equal(extra.meta.q, Qd);
  for (const b of extra.buildings) {
    if (GBK_SOFTBALL_SUPPORT_CURATION[b.id]) blds.set(b.id, {id:b.id, ring:pts2(b.r[0])});
  }
  const pitches = raw.filter(r => ['w403720888','w403720898','w403720899','w403720909'].includes(r.id))
    .map(r => ({ id:r.id, ring:pts2(r.r[0]) }));
  assert.equal(pitches.length, 4);
  return { blds, pitches };
}

test('SENAYAN_OUTER_RING_CURATION: all 15 IDs exist in jakpus.json.gz, own: true, zero duplicates, wired cleanly', () => {
  const { blds } = loadExtract();
  const ids = Object.keys(SENAYAN_OUTER_RING_CURATION);
  assert.equal(ids.length, 15, `Expected 15 curated outer Senayan buildings, got ${ids.length}`);
  for (const id of ids) {
    assert.ok(blds.has(id), `Missing OSM extract footprint for ${id}`);
    assert.equal(SENAYAN_OUTER_RING_CURATION[id].own, true, `${id} must set own: true`);
    assert.equal(SENAYAN_GBK_DPR_CURATION[id], undefined, `${id} collides with SENAYAN_GBK_DPR_CURATION`);
    assert.equal(SENAYAN_PRECINCT_CURATION[id], undefined, `${id} collides with SENAYAN_PRECINCT_CURATION`);
    assert.equal(SENAYAN_SUDIRMAN_CURATION[id], undefined, `${id} collides with SENAYAN_SUDIRMAN_CURATION`);
    assert.equal(SENAYAN_CITY_ZONE_CURATION[id], undefined, `${id} collides with SENAYAN_CITY_ZONE_CURATION`);
    assert.equal(DPR_SENAYAN_PALMERAH_CURATION[id], undefined, `${id} collides with DPR_SENAYAN_PALMERAH_CURATION`);
  }
  const osmBldSrc = fs.readFileSync('src/world/buildings/osm-buildings.js', 'utf8');
  const stage1Src = fs.readFileSync('src/world/landmarks/stage1-south.js', 'utf8');
  const outerSrc  = fs.readFileSync('src/world/landmarks/senayan-outer-ring.js', 'utf8');
  const gbkSrc    = fs.readFileSync('src/world/landmarks/senayan-gbk-dpr.js', 'utf8');
  const jakselSrc = fs.readFileSync('src/world/landmarks/jaksel-iconic-venues.js', 'utf8');
  const halteSrc  = fs.readFileSync('src/world/streetscape/transjakarta-haltes.js', 'utf8');

  assert.match(osmBldSrc, /\.\.\.GBK_SOFTBALL_SUPPORT_CURATION/);
  assert.match(osmBldSrc, /SENAYAN_OUTER_RING_CURATION/, 'osm-buildings.js must spread SENAYAN_OUTER_RING_CURATION');
  assert.match(stage1Src, /initSenayanOuterRing/, 'stage1-south.js must invoke initSenayanOuterRing');

  const codeOnly = outerSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.equal(codeOnly.includes('Math.random('), false, 'senayan-outer-ring.js must not call Math.random()');
  assert.equal(/\bpatch\s*\(/.test(codeOnly), false, 'senayan-outer-ring.js must not introduce new literal patch() keys');

  // Verify TRUE 3D architectural signage across outer ring & JCC/Hutan Kota/Indonesia Arena
  assert.equal(outerSrc.includes("'INDONESIA ARENA'"), true);
  assert.equal(outerSrc.includes("'JCC HALL A'"), true);
  assert.equal(outerSrc.includes("'GBK SOFTBALL'"), true);
  assert.equal(outerSrc.includes("'SENAYAN RESIDENCE'"), true);
  assert.equal(outerSrc.includes("'MASJID RAYA AL-INSAN'"), true);
  assert.equal(outerSrc.includes("'SMAN 82 JAKARTA'"), true);
  assert.equal(outerSrc.includes("'MASJID AT-TAQWA'"), true);
  assert.equal(outerSrc.includes("'BEAUTIKA'"), true);
  assert.equal(gbkSrc.includes("'HUTAN KOTA PLATARAN'"), true);
  assert.equal(gbkSrc.includes("'INDONESIA ARENA'"), true);
  assert.equal(jakselSrc.includes("put3DText(LMK, matWhiteClean, 'JAKARTA CONVENTION CENTER'"), true);
  assert.equal(jakselSrc.includes("makeSign('jccMainSign'"), false, 'Flat makeSign JCC banner must be replaced with 3D lettering');
  assert.equal(halteSrc.includes("arch: 'bundaran_senayan'"), true, 'Halte Bundaran Senayan must use revitalized bundaran_senayan arch');
  const scPlanSrc = fs.readFileSync('src/world/landmarks/senayan-city-zone-plan.js', 'utf8');
  const npMatch = scPlanSrc.match(/northPavilion:[\s\S]*?cz:\s*([\d.]+)[\s\S]*?d:\s*([\d.]+)/);
  assert.ok(npMatch, 'THE_SPACE_PLAZA.northPavilion must remain defined');
  const npNorthEdge = parseFloat(npMatch[1]) - parseFloat(npMatch[2]) * 0.5;
  assert.ok(npNorthEdge >= 4700.0, `THE_SPACE_PLAZA.northPavilion north edge (${npNorthEdge}) must stay >= 2 m clear of Cork & Screw w493602953 (4698.0)`);
});

test('initSenayanOuterRing builds 15 landmarks, 6 GBK ancillary plots + outer streetscapes with 0 topology defects & safe tree species', () => {
  const prevWin = globalThis.window;
  globalThis.window = globalThis.window || {};
  try {
    const { blds, pitches } = loadExtract();
    const frame = (cx, cz, a) => {
      const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]];
      return { cx, cz, a, u, v, ry: -a, P: (du, dv) => [cx + u[0] * du + v[0] * dv, cz + u[1] * du + v[1] * dv] };
    };
    const box = (fr, du, dv, y0, lu, h, lv) => {
      const [x, z] = fr.P(du, dv);
      return new THREE.BoxGeometry(lu, h, lv).rotateY(fr.ry).translate(x, y0 + h * 0.5, z);
    };
    const cyl = (x, z, y0, h, r0, r1, seg = 12) => new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y0 + h * 0.5, z);
    const ext = (rings, y0, y1) => {
      const sh = new THREE.Shape(rings[0].map((p) => new THREE.Vector2(p[0], -p[1])));
      rings.slice(1).forEach((h) => sh.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], -p[1])))));
      return new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI * 0.5).translate(0, y0, 0);
    };
    const edges = (ring, minL = 0) => {
      const out = [];
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
        if (l < minL) continue;
        out.push({ a, b, l, fr: frame(a[0], a[1], Math.atan2(dz, dx)), n: [dz / l, -dx / l] });
      }
      return out;
    };
    const safeInset = (ring, d) => {
      let sx = 0, sz = 0;
      for (const p of ring) { sx += p[0]; sz += p[1]; }
      sx /= ring.length; sz /= ring.length;
      return ring.map((p) => {
        const dx = p[0] - sx, dz = p[1] - sz, L = Math.hypot(dx, dz) || 1;
        return [p[0] - (dx / L) * Math.min(d, L * 0.4), p[1] - (dz / L) * Math.min(d, L * 0.4)];
      });
    };
    const hollowParapet = (ring, y0, y1, _o, wallT) => ext([ring, [...safeInset(ring, wallT)].reverse()], y0, y1);
    const polyLimasan = (ring, y0, h) => ext([ring], y0, y0 + h);
    const hip = (fr, u0, u1, v0, v1, y0, y1) => box(fr, (u0 + u1) * 0.5, (v0 + v1) * 0.5, y0, u1 - u0, y1 - y0, v1 - v0);
    const dummyMat = () => new THREE.MeshStandardMaterial();
    const session = createGeoAuditSession();
    const detCbs = new Map();
    const heights = new Map();
    let currentId;
    const ctx = {
      LK: { frame, hip, safeInset, hollowParapet, polyLimasan },
      LMK: {
        put(_mat, g, fid) {
          if (currentId === 'w403720960' || GBK_SOFTBALL_SUPPORT_CURATION[currentId]) {
            const pts = g.attributes.position;
            for (let i = 0; i < pts.count; i++) {
              const x = pts.getX(i), y = pts.getY(i), z = pts.getZ(i);
              heights.set(currentId, Math.max(y, heights.get(currentId) || 0));
              for (const pitch of pitches) {
                if (inGbkField(x, z, pitch.ring)) {
                  assert.fail(`${currentId} cuts into ${pitch.id} at ${x},${z}`);
                }
              }
            }
          }
          session.record(g, { id: `sor_${session.parts.length}`, fid, role: 'building' });
        },
      },
      addDet: (id, cb) => detCbs.set(id, cb),
      addFeat: () => 1,
      archGlassPBR: (m) => m, archSolidPBR: (m) => m,
      box, cyl, edges, ext,
      matAndesite: dummyMat(), matCyanGlass: dummyMat(), matTerra: dummyMat(),
      matWhiteClean: dummyMat(), spireM: dummyMat(), stoneLM: dummyMat(), woodLM: dummyMat(),
      state: {},
    };

    initSenayanOuterRing(ctx);
    assert.equal(Object.keys(GBK_SOFTBALL_SUPPORT_CURATION).length, 6);
    assert.deepEqual(new Set(detCbs.keys()), new Set([
      ...Object.keys(SENAYAN_OUTER_RING_CURATION), ...Object.keys(GBK_SOFTBALL_SUPPORT_CURATION)
    ]));
    for (const [id, cb] of detCbs) {
      const b = blds.get(id);
      assert.ok(b, `Missing footprint for ${id}`);
      currentId = id;
      cb({ fid: 1, cx: b.cx, cz: b.cz, ring: b.ring });
    }
    for (const [id, entry] of Object.entries(GBK_SOFTBALL_SUPPORT_CURATION)) {
      assert.equal(entry.own, true);
      assert.ok(Math.abs(heights.get(id) - entry.h) < 0.07, `${id}: geometry and height disagree`);
    }
    for (const id of ['ov_9f1dfa2f14', 'ov_45c935b621']) {
      assert.ok(heights.get(id) < 0.31, 'No building mass on the B/C practice rows');
    }
    assert.ok(session.parts.length >= 1600, `Expected >=1600 audited parts in outer Senayan ring, got ${session.parts.length}`);
    const defects = auditGeometryTopology(session.parts);
    assert.equal(defects.length, 0, `Outer Senayan ring topology defects: ${JSON.stringify(defects.slice(0, 5))}`);

    const bannedSidewalkSp = new Set([1, 6, 10, 14]);
    for (const t of (ctx.state.EXTRA_TREES || [])) {
      assert.equal(bannedSidewalkSp.has(t[2]), false, `Banned wide jungle species ${t[2]} placed at (${t[0]}, ${t[1]})`);
    }
    assert.ok((ctx.state.EXTRA_TREES || []).length >= 18, `Expected >=18 curated outer-ring compact trees, got ${(ctx.state.EXTRA_TREES || []).length}`);
  } finally {
    globalThis.window = prevWin;
  }
});
