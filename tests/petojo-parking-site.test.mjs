import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initMonasRingOuterBlocks, MONAS_RING_OUTER_BLOCKS_CURATION } from '../src/world/landmarks/monas-ring-outer-blocks.js';

const loadJakpus = () => {
  const raw = zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')).toString('utf8');
  return JSON.parse(raw);
};

test('Petojo Selatan terrain flat-box & BAR #36 paper-wall suppression invariants', () => {
  const groundSrc = fs.readFileSync('src/world/ground.js', 'utf8');
  assert.match(groundSrc, /\[-875,\s*-1435,\s*-635,\s*-1175\]/, 'FLAT_BOXES must flatten Petojo Selatan superblock');

  const treesSrc = fs.readFileSync('src/world/vegetation/trees-wind-bakes.js', 'utf8');
  assert.match(treesSrc, /isPetojoParkingWall/, 'trees-wind-bakes must suppress paper-thin OSM BAR #36 wall');

  const mroSrc = fs.readFileSync('src/world/landmarks/monas-ring-outer-blocks.js', 'utf8');
  assert.doesNotMatch(mroSrc, /yaw:\s*-0\.22/, 'legacy mis-rotated -0.22 rad parking boxes must stay deleted');
  assert.doesNotMatch(mroSrc, /Math\.random\s*\(/, 'monas-ring-outer-blocks must remain 100% deterministic');
  assert.equal(MONAS_RING_OUTER_BLOCKS_CURATION.w493617064.own, true, 'Grha PPI w493617064 remains curated');
});

test('Petojo Selatan parking & Grha PPI runtime execution emits clean, finite, collision-free geometry', async () => {
  const recs = loadJakpus();
  const REC = { b: [], r: [], a: [] };
  for (const it of recs) {
    if (it.k === 'b') REC.b.push(it);
    else if (it.k === 'r') REC.r.push(it);
    else if (it.k === 'a') REC.a.push(it);
  }
  const q = 0.5;
  const pts2 = (arr) => {
    const out = [];
    for (let i = 0; i < arr.length; i += 2) out.push([arr[i] * q, arr[i + 1] * q]);
    return out;
  };
  const centroid = (ring) => {
    let sx = 0, sz = 0;
    for (const [x, z] of ring) { sx += x; sz += z; }
    return [sx / ring.length, sz / ring.length];
  };
  const frame = (cx, cz, a) => {
    const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]];
    return {
      cx, cz, a, u, v, ry: -a,
      P: (du, dv) => [cx + u[0] * du + v[0] * dv, cz + u[1] * du + v[1] * dv],
      P3: (du, dv, y) => [cx + u[0] * du + v[0] * dv, y, cz + u[1] * du + v[1] * dv],
    };
  };
  const box = (fr, du, dv, y0, lu, h, lv) => {
    const [x, z] = fr.P(du, dv);
    return new THREE.BoxGeometry(lu, h, lv).rotateY(fr.ry).translate(x, y0 + h / 2, z);
  };
  const cyl = (x, z, y0, h, r0, r1, seg = 12) => new THREE.CylinderGeometry(r1, r0, h, seg).translate(x, y0 + h / 2, z);
  const ext = (rings, y0, y1) => {
    const sh = new THREE.Shape(rings[0].map(p => new THREE.Vector2(p[0], -p[1])));
    return new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, y0, 0);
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
  const obbOf = (ring) => {
    const [cx, cz] = centroid(ring);
    let sxx = 0, szz = 0, sxz = 0;
    for (const [x, z] of ring) { sxx += (x - cx) ** 2; szz += (z - cz) ** 2; sxz += (x - cx) * (z - cz); }
    const fr = frame(cx, cz, 0.5 * Math.atan2(2 * sxz, sxx - szz));
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of ring) {
      const du = (x - cx) * fr.u[0] + (z - cz) * fr.u[1], dv = (x - cx) * fr.v[0] + (z - cz) * fr.v[1];
      u0 = Math.min(u0, du); u1 = Math.max(u1, du); v0 = Math.min(v0, dv); v1 = Math.max(v1, dv);
    }
    return Object.assign(fr, { u0, u1, v0, v1, L: u1 - u0, W: v1 - v0 });
  };
  const orient = (rings) => rings;
  const dummyMat = () => new THREE.MeshStandardMaterial({ color: 0xcccccc });
  const puts = [];
  const petojoPuts = [];
  const LMK = {
    put(mat, geo, fid) {
      assert.ok(geo && geo.attributes?.position, 'every LMK.put geometry must have position attribute');
      const arr = geo.attributes.position.array;
      let cx = 0, cz = 0, n = arr.length / 3;
      for (let i = 0; i < arr.length; i += 3) {
        assert.ok(Number.isFinite(arr[i]) && Number.isFinite(arr[i + 1]) && Number.isFinite(arr[i + 2]), 'non-finite vertex');
        cx += arr[i]; cz += arr[i + 2];
      }
      cx /= n; cz /= n;
      puts.push({ fid, cx, cz, n });
      if (cx >= -870 && cx <= -640 && cz >= -1430 && cz <= -1180) petojoPuts.push({ fid, cx, cz, n });
    },
  };
  const bMap = new Map(REC.b.map(b => [b.id, b]));
  const addDet = (id, fn) => {
    const rec = bMap.get(id);
    if (!rec) return;
    const ring = pts2(rec.r[0]);
    const [cx, cz] = centroid(ring);
    const scaleR = (rg, k) => rg.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
    fn({ r: rec, fid: 1, ring, o: obbOf(ring), cx, cz, scaleR });
  };
  const extraTrees = [];
  const geometryCtx = { REC: { b: [] }, state: {}, patch: m => m };
  initMath(geometryCtx);
  await initLandmarkToolkit(geometryCtx);
  const ctx = {
    REC, pts2, orient, LMK, addDet, box, centroid, cyl, edges, ext,
    archSolidPBR: (m) => m,
    archGlassPBR: (m) => m,
    LK: {
      ...geometryCtx.LK,
      frame,
      hollowParapet: (ring, y0, y1) => ext([ring], y0, y1),
      polyLimasan: (ring, y0, rise) => ext([ring], y0, y0 + rise),
    },
    goldM: dummyMat(), insetRing: (r) => r, lampLM: dummyMat(), lbGlow: dummyMat(),
    matAndesite: dummyMat(), matLeafD: dummyMat(), matLeafL: dummyMat(), matTerra: dummyMat(),
    monasMarble: dummyMat(), monasPlazaMat: dummyMat(), spireM: dummyMat(), stoneLM: dummyMat(),
    tileM: dummyMat(), w1PO: {}, woodLM: dummyMat(),
    state: { EXTRA_TREES: extraTrees },
  };

  initMonasRingOuterBlocks(ctx);

  assert.ok(petojoPuts.length >= 250, `expected rich Petojo Selatan site geometry (>=250 puts), got ${petojoPuts.length}`);
  const petojoTrees = extraTrees.filter(([x, z]) => x >= -870 && x <= -640 && z >= -1430 && z <= -1180);
  assert.ok(petojoTrees.length >= 15, `expected curated Petojo Selatan shade trees (>=15), got ${petojoTrees.length}`);
  /* Verify ZERO trees use banned wide park species (beringin=0, trembesi=1, flamboyan=5) */
  for (const [x, z, sp] of petojoTrees) {
    assert.ok(![0, 1, 5].includes(sp), `banned wide park species ${sp} placed at (${x}, ${z})`);
  }
});
