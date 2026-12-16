import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import { THAMRIN_PRECINCT_NO_TREE_RECTS, THAMRIN_PLAZA_ANCHORS } from '../src/world/landmarks/thamrin-precinct-plan.js';
import { THAMRIN_PRECINCT_CURATION, initThamrinPrecinctDetail } from '../src/world/landmarks/thamrin-precinct-detail.js';
import { THAMRIN_CORRIDOR_CURATION, initThamrinCorridor } from '../src/world/landmarks/thamrin-corridor.js';
import { MONAS_RING_CURATION } from '../src/world/landmarks/monas-park-bi.js';
import { KEBON_SIRIH_HOTELS_CURATION } from '../src/world/landmarks/kebon-sirih-hotels.js';
import { THAMRIN_CFD_SHOWCASE_CURATION } from '../src/world/landmarks/thamrin-cfd-showcase.js';
import { THAMRIN_NINE_HI_CURATION } from '../src/world/landmarks/thamrin-nine-hi.js';

function loadExtract() {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const Qd = raw[0].q;
  const pts2 = (a) => {
    const o = [];
    for (let i = 0; i < a.length; i += 2) o.push([a[i] * Qd, a[i + 1] * Qd]);
    return o;
  };
  const blds = new Map();
  const recB = [];
  const recM = [];
  const roads = [];
  for (const d of raw.slice(1)) {
    if (d.k === 'b') {
      const r = Array.isArray(d.r?.[0]) ? pts2(d.r[0]) : pts2(d.r || []);
      blds.set(d.id, { ...d, ring: r });
      recB.push(d);
    } else if (d.k === 'r') {
      roads.push({ ...d, pts: pts2(d.p || []) });
    } else if (d.k === 'm') {
      recM.push(d);
    }
  }
  return { blds, recB, recM, roads, Qd, pts2 };
}

test('THAMRIN_PRECINCT_CURATION IDs all exist in OSM extract, set own:true, and have zero sibling collisions', () => {
  const { blds } = loadExtract();
  const ids = Object.keys(THAMRIN_PRECINCT_CURATION);
  assert.equal(ids.length, 24, `Expected 24 curated Thamrin precinct IDs (incl. w657131798 Sari Pacific porte-cochère), got ${ids.length}`);

  const siblings = {
    THAMRIN_CORRIDOR_CURATION,
    MONAS_RING_CURATION,
    KEBON_SIRIH_HOTELS_CURATION,
    THAMRIN_CFD_SHOWCASE_CURATION,
    THAMRIN_NINE_HI_CURATION,
  };

  for (const id of ids) {
    const entry = THAMRIN_PRECINCT_CURATION[id];
    assert.ok(blds.has(id), `Curated ID ${id} missing from jakpus.json.gz`);
    assert.equal(entry.own, true, `Curated ID ${id} must set own: true`);
    assert.ok(typeof entry.h === 'number' && entry.h >= 6, `Curated ID ${id} must declare valid real-world height`);
    for (const [sibName, sibMap] of Object.entries(siblings)) {
      assert.equal(id in sibMap, false, `Ownership collision: ${id} is in both THAMRIN_PRECINCT_CURATION and ${sibName}`);
    }
  }
});

test('Thamrin precinct modules ban Math.random(), add zero literal patch() keys, and keep Stage-0 no-tree rects valid', () => {
  for (const fp of [
    'src/world/landmarks/thamrin-precinct-plan.js',
    'src/world/landmarks/thamrin-precinct-detail.js',
  ]) {
    const src = fs.readFileSync(fp, 'utf8');
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.equal(codeOnly.includes('Math.random('), false, `${fp} must never call Math.random()`);
    assert.equal(/\bpatch\s*\(/.test(codeOnly), false, `${fp} must not introduce new literal patch() shader keys`);
  }
  const corridorSrc = fs.readFileSync('src/world/landmarks/thamrin-corridor.js', 'utf8');
  const corridorCode = corridorSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.equal(corridorCode.includes('Math.random('), false, 'thamrin-corridor.js must never call Math.random()');
  assert.equal(corridorCode.includes('geoPortalM'), false, 'Legacy stacked ground-floor McDonald M (geoPortalM) must remain deleted');
  assert.equal(corridorCode.includes('matSariRedRf'), true, 'Hotel Sari Pacific must include crimson-red sloped mansard roof material');
  assert.match(corridorCode, /addDet\('w380531360', b=>buildHolidayExpress\(/, 'Holiday Inn uses the documented folded front and service-only roof');
  assert.equal(THAMRIN_PRECINCT_CURATION.w292990655.n, 'Swiss-Belinn Wahid Hasyim Jakarta');
  assert.notEqual(THAMRIN_PRECINCT_CURATION.w484874638.t, 'hotel', 'Swiss-Belinn is not duplicated at the low east roof');

  assert.equal(THAMRIN_PRECINCT_NO_TREE_RECTS.length, 10);
  for(const [x,z] of [[-395,12],[-456,51]])assert.ok(THAMRIN_PRECINCT_NO_TREE_RECTS.some(([l,r,t,b])=>x>l&&x<r&&z>t&&z<b),'keep generic trees outside Mandiri arrival courts');
  for (const rc of THAMRIN_PRECINCT_NO_TREE_RECTS) {
    assert.ok(rc.length === 4 && rc[0] < rc[1] && rc[2] < rc[3], `Invalid no-tree rect ${JSON.stringify(rc)}`);
  }
});

test('All 14 THAMRIN_PLAZA_ANCHORS clear every live OSM road corridor', () => {
  const { roads } = loadExtract();
  const roadIdx = createRoadCorridorIndex(roads);
  assert.equal(THAMRIN_PLAZA_ANCHORS.length, 14);
  for (const a of THAMRIN_PLAZA_ANCHORS) {
    const clr = roadIdx.minGroundEdgeClearance(a.x, a.z);
    assert.ok(
      clr >= a.minClr,
      `${a.label} (${a.x}, ${a.z}) road clearance ${clr.toFixed(2)}m < required ${a.minClr}m`,
    );
  }
});

function buildMockCtx({ blds, recB, recM, pts2 }, session) {
  const frame = (cx, cz, a) => {
    const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]];
    const P = (du, dv) => [cx + u[0] * du + v[0] * dv, cz + u[1] * du + v[1] * dv];
    return { cx, cz, a, u, v, ry: -a, P, P3: (du,dv,y) => { const [x,z]=P(du,dv); return [x,y,z]; } };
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
  const orient = (rings) => rings.map((r) => {
    let a = 0;
    for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * (-q[1]) - q[0] * (-p[1]); }
    return a < 0 ? [...r].reverse() : r;
  });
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
  const obbOf = (ring) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of ring) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const f = frame(cx, cz, 0);
    return { ...f, L: Math.max(1, x1 - x0), W: Math.max(1, z1 - z0) };
  };
  const polyLimasan = (ring, y0, h) => ext([ring], y0, y0 + h);
  const hollowParapet = (ring, y0, y1, _o, t) => ext([ring, [...safeInset(ring, t)].reverse()], y0, y1);
  const scaleR = (ring, cx, cz, sx, sz = sx) => ring.map(([x, z]) => [cx + (x - cx) * sx, cz + (z - cz) * sz]);

  const FT = [];
  let fidSeq = 1;
  const bMap = new Map();
  for (const [id, rec] of blds) {
    const ring = orient([rec.ring])[0];
    let sx = 0, sz = 0;
    for (const p of ring) { sx += p[0]; sz += p[1]; }
    const cx = sx / ring.length, cz = sz / ring.length;
    const o = obbOf(ring);
    const fid = fidSeq++;
    const h = THAMRIN_PRECINCT_CURATION[id]?.h || THAMRIN_CORRIDOR_CURATION[id]?.h || 20;
    FT[fid] = { h, name: rec.n || id };
    bMap.set(id, { r: rec, fid, ring, o, cx, cz, scaleR: (rg, k) => scaleR(rg, cx, cz, k) });
  }

  let partsCount = 0;
  const LMK = {
    put: (mat, geo, fid = -1) => {
      if (!geo) return;
      partsCount++;
      session.record(geo, `fid_${fid}`, mat);
    },
  };
  const stubMat = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const stubCanvas = () => ({
    width: 64, height: 64,
    getContext: () => ({
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', globalAlpha: 1,
      fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
      arc() {}, fill() {}, stroke() {}, fillText() {}, clearRect() {}, save() {}, restore() {},
      translate() {}, rotate() {}, scale() {},
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
    }),
  });
  const inRing = (x, z, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi)) inside = !inside;
    }
    return inside;
  };
  const ctx = {
    LK: { frame, box, cyl, ext, edges, hollowParapet, polyLimasan, safeInset, obbOf,
      quad: (a,b,c,d)=>[a,b,c,a,c,d],
      tris: p=>new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(p.flat(),3)),
      offR: (r,d) => safeInset(r,-d) },
    LMK, FT, REC: { b: recB, m: recM }, ROADS: [],
    WORLD_ANCHORS: { seats: [] },
    addFeat: () => -1, inRing,
    addDet: (id, fn) => { const b = bMap.get(id); if (b) fn(b); },
    state: { TREEDATA: [], EXTRA_TREES: [] },
    archGlassPBR: (m) => m, archSolidPBR: (m) => m, patch: (m) => m, rep: (s) => s,
    mkArchSign: () => stubMat, putArchSign: () => {},
    box, cyl, edges, ext, obbOf, orient, pts2,
    goldM: stubMat, lbGlow: stubMat, matAndesite: stubMat, matDarkCharc: stubMat,
    matLeafL: stubMat, matWhiteClean: stubMat, stoneLM: stubMat, woodLM: stubMat,
    matMaroon: stubMat, matTerra: stubMat, matCyanGlass: stubMat, matBrassPBR: stubMat,
    matCoolGrey: stubMat, spbuRed: stubMat, spbuYel: stubMat, spbuBlu: stubMat,
    w1Bronze: stubMat, w1Champ: stubMat, w1Pool: stubMat, w1SkyGlass: stubMat,
    w1DarkG: stubMat, w1PO: {},
    scene: { add() {} },
    renderer: { capabilities: { getMaxAnisotropy: () => 4 } },
    _getPartsCount: () => partsCount,
    _stubCanvas: stubCanvas,
  };
  return ctx;
}

test('initThamrinPrecinctDetail & initThamrinCorridor execute cleanly with 0 topology defects and emit rich geometry + vegetation', () => {
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevImg = globalThis.Image;
  const data = loadExtract();
  const session = createGeoAuditSession('thamrin-full-runtime');
  const ctx = buildMockCtx(data, session);

  globalThis.window = { __EXTRA_SHRUBS: [] };
  globalThis.document = { createElement: () => ctx._stubCanvas() };
  globalThis.Image = class FakeImage { set src(_v) {} };

  try {
    initThamrinPrecinctDetail(ctx);
    const precinctParts = ctx._getPartsCount();
    assert.ok(precinctParts >= 400, `Expected >=400 parts from initThamrinPrecinctDetail, got ${precinctParts}`);
    assert.ok(ctx.state.EXTRA_TREES.length >= 25, `Expected >=25 curated Stage-1 trees, got ${ctx.state.EXTRA_TREES.length}`);
    assert.ok(globalThis.window.__EXTRA_SHRUBS.length >= 40, `Expected >=40 curated Stage-1 shrubs/flowers, got ${globalThis.window.__EXTRA_SHRUBS.length}`);

    initThamrinCorridor(ctx);
    const totalParts = ctx._getPartsCount();
    const corridorParts = totalParts - precinctParts;
    assert.ok(corridorParts >= 600, `Expected >=600 parts from initThamrinCorridor, got ${corridorParts}`);

    const defects = auditGeometryTopology(session.parts);
    assert.equal(defects.length, 0, `Thamrin runtime topology defects: ${JSON.stringify(defects.slice(0, 6))}`);
  } finally {
    if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
    if (prevImg === undefined) delete globalThis.Image; else globalThis.Image = prevImg;
  }
});
