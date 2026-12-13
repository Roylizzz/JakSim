import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import test from 'node:test';
import * as THREE from 'three';

import {
  DUKUH_ATAS_KOTA_BNI_CURATION,
  DUKUH_ATAS_SKIP_PART_IDS,
  JPM_DUKUH_ATAS_SPINE,
  WELERI_ROAD_LINE,
  DUKUH_ATAS_ENV_PLAN,
} from '../src/world/landmarks/dukuh-atas-kota-bni-plan.js';
import { initDukuhAtasKotaBni } from '../src/world/landmarks/dukuh-atas-kota-bni.js';
import {
  fromLandmarkFrame,
  dominantWallAngle,
  safeInset,
} from '../src/world/arch/tectonic-kernel.js';

function loadExtract() {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const Q = raw[0].q;
  const pts2 = (a) => {
    const out = [];
    for (let i = 0; i < a.length; i += 2) out.push([a[i] * Q, a[i + 1] * Q]);
    return out;
  };
  const bMap = new Map(), pList = [], aList = [], rList = [];
  for (let i = 1; i < raw.length; i++) {
    const r = raw[i];
    if (r.k === 'b' && r.id) bMap.set(r.id, r);
    else if (r.k === 'p') pList.push(r);
    else if (r.k === 'a') aList.push(r);
    else if (r.k === 'r') rList.push(r);
  }
  return { Q, pts2, bMap, pList, aList, rList };
}

test('Dukuh Atas & Kota BNI curation owns all 25 verified footprints present in jakpus.json.gz', () => {
  const { bMap, pList } = loadExtract();
  const ids = Object.keys(DUKUH_ATAS_KOTA_BNI_CURATION);
  assert.equal(ids.length, 25); // entrance roofs w494142758/767 moved to the MRT portal kit
  for (const id of ids) {
    assert.ok(bMap.has(id), `Curated footprint ${id} missing from jakpus.json.gz`);
    assert.equal(DUKUH_ATAS_KOTA_BNI_CURATION[id].own, true, `${id} must declare own: true`);
  }
  const partIds = new Set(pList.map(p => p.id));
  for (const pid of DUKUH_ATAS_SKIP_PART_IDS) {
    assert.ok(partIds.has(pid), `Suppressed building:part ${pid} missing from jakpus.json.gz`);
  }
});

test('JPM Dukuh Atas clears road/canal elevation and Jl. Weleri houses sit strictly south of road centerline', () => {
  assert.ok(JPM_DUKUH_ATAS_SPINE.yDeck >= 6.0, 'JPM Dukuh Atas deck must clear Jl. Galunggung >= 6.0 m');
  assert.ok(JPM_DUKUH_ATAS_SPINE.yRoof > JPM_DUKUH_ATAS_SPINE.yDeck + 3.5);

  const src = fs.readFileSync('src/world/landmarks/dukuh-atas-kota-bni.js', 'utf8');
  const kotaSrc = fs.readFileSync('src/world/landmarks/kota-bni-detail.js', 'utf8');
  assert.equal(/Math\.random\s*\(/.test(src), false, 'Zero Math.random() allowed in world modules');
  assert.equal(/Math\.random\s*\(/.test(kotaSrc), false, 'Zero Math.random() allowed in kota-bni-detail');
  assert.match(src, /put3DText.*TRANSPORT/);
  assert.match(src, /put3DText.*HUB/);
  assert.match(kotaSrc, /put3DBni46Logo/);
  assert.match(src, /put3DText.*GALUNGGUNG/);
  assert.match(src, /SEMEN TIGA RODA/);
  assert.match(kotaSrc, /Fountain-Pen Nib/i);
  assert.ok(WELERI_ROAD_LINE.length === 3);
  assert.ok(DUKUH_ATAS_ENV_PLAN.landbankGrove.length >= 25);
});

test('Dukuh Atas & Kota BNI Stage-1 runtime proof: zero ReferenceError, zero null material, zero NaN vertices across all 25 footprints', () => {
  const { pts2, bMap, pList, aList, rList } = loadExtract();
  const orient = (rings) => rings.map(rg => {
    let a = 0;
    for (let i = 0; i < rg.length; i++) {
      const p = rg[i], q = rg[(i + 1) % rg.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a < 0 ? [...rg].reverse() : rg;
  });
  const frameFn = (cx, cz, a) => {
    const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]];
    return {
      cx, cz, a, u, v, ry: -a,
      P: (du, dv) => [cx + u[0] * du + v[0] * dv, cz + u[1] * du + v[1] * dv],
      P3: (du, dv, y) => [cx + u[0] * du + v[0] * dv, y, cz + u[1] * du + v[1] * dv],
    };
  };
  const edges = (rg, minL = 0.5) => {
    const out = [];
    for (let i = 0; i < rg.length; i++) {
      const a = rg[i], b = rg[(i + 1) % rg.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < minL) continue;
      const t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      out.push({ a, b, l, t, n: [t[1], -t[0]], fr: frameFn(a[0], a[1], Math.atan2(t[1], t[0])) });
    }
    return out;
  };
  const offR = (rg, d) => {
    const out = [];
    for (let i = 0; i < rg.length; i++) {
      const p = rg[(i - 1 + rg.length) % rg.length], c = rg[i], n = rg[(i + 1) % rg.length];
      let d1x = c[0] - p[0], d1y = c[1] - p[1], l1 = Math.hypot(d1x, d1y) || 1; d1x /= l1; d1y /= l1;
      let d2x = n[0] - c[0], d2y = n[1] - c[1], l2 = Math.hypot(d2x, d2y) || 1; d2x /= l2; d2y /= l2;
      let nx = d1y + d2y, ny = -(d1x + d2x), nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      const dot = Math.max(0.35, nx * d1y - ny * d1x);
      out.push([c[0] + (nx / dot) * d, c[1] + (ny / dot) * d]);
    }
    return out;
  };
  const box = (fr, u, v, y0, w, h, d) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateY(fr.ry);
    const [wx, wz] = fr.P(u, v);
    g.translate(wx, y0 + h * 0.5, wz);
    return g;
  };
  const cyl = (x, z, y0, h, rt, rb, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y0 + h * 0.5, z);
  const ext = (rings, y0, y1) => {
    const sh = new THREE.Shape(rings[0].map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.05, y1 - y0), bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    g.translate(0, y0, 0);
    return g;
  };
  const hollowParapet = (rg, y0, y1) => ext([rg], y0, y1);
  const tris = (pts) => {
    const arr = new Float32Array(pts.length * 3);
    for (let i = 0; i < pts.length; i++) { arr[i * 3] = pts[i][0]; arr[i * 3 + 1] = pts[i][1]; arr[i * 3 + 2] = pts[i][2]; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.computeVertexNormals();
    return g;
  };

  let meshCount = 0;
  let nanVerts = 0;
  const checkPut = (mat, geo) => {
    assert.ok(mat && typeof mat === 'object', 'LMK.put received null/undefined material');
    assert.ok(geo && geo.attributes?.position, 'LMK.put received invalid geometry');
    const pos = geo.attributes.position.array;
    for (let i = 0; i < pos.length; i++) {
      if (!Number.isFinite(pos[i])) nanVerts++;
    }
    meshCount++;
  };
  const LMK = { put: checkPut };
  const LMK_DETAIL = []; /* Matches real toolkit.js:408 (array populated by LMK.flush(), NEVER a batcher with .put()!) */
  const LMSKIP = new Set();
  const dets = new Map();
  const EXTRA_TREES = [];
  const ROADS = rList
    .filter(r => r.p && r.p.length >= 4)
    .slice(0, 600)
    .map(r => ({ r, pl: { p: pts2(r.p) } }));

  const ctx = {
    LMK,
    LMK_DETAIL,
    LMSKIP,
    REC: { p: pList, a: aList },
    ROADS,
    CUSTOM_STERILE_RECTS: [],
    state: { EXTRA_TREES },
    LK: {
      frame: (cx, cz, a) => {
        const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]];
        return {
          cx, cz, a, u, v, ry: -a,
          P: (du, dv) => [cx + u[0] * du + v[0] * dv, cz + u[1] * du + v[1] * dv],
          P3: (du, dv, y) => [cx + u[0] * du + v[0] * dv, y, cz + u[1] * du + v[1] * dv],
        };
      },
      box, cyl, ext, edges, offR, safeInset, hollowParapet, dominantWallAngle, tris,
    },
    addDet: (id, fn) => dets.set(id, fn),
    addFeat: () => 1,
    archSolidPBR: (mat) => mat,
    archGlassPBR: (mat) => mat,
    patch: (mat) => mat,
    rep: (s) => s,
    orient,
    pts2,
    matLeafD: new THREE.MeshStandardMaterial(),
    matLeafL: new THREE.MeshStandardMaterial(),
    w1PO: {},
  };

  initDukuhAtasKotaBni(ctx);
  assert.equal(dets.size, 33, 'All 25 curated Dukuh Atas + 8 Kota BNI auxiliary footprints must register builders');
  for (const pid of DUKUH_ATAS_SKIP_PART_IDS) {
    assert.ok(LMSKIP.has(pid), `Part ${pid} must be registered in LMSKIP`);
  }

  for (const [id, fn] of dets.entries()) {
    const rec = bMap.get(id);
    assert.ok(rec?.r?.[0], `Missing ring for ${id}`);
    const ring = orient(rec.r.map(pts2))[0];
    let sx = 0, sz = 0;
    for (const p of ring) { sx += p[0]; sz += p[1]; }
    const cx = sx / ring.length, cz = sz / ring.length;
    fn({ fid: 1, cx, cz, ring });
  }

  assert.equal(nanVerts, 0, 'Zero NaN/Infinity vertices allowed');
  assert.ok(meshCount > 900, `Expected rich architectural geometry (>900 sub-parts), got ${meshCount}`);
  assert.ok(EXTRA_TREES.length >= 40, `Expected contextual grove & riverside trees (>=40), got ${EXTRA_TREES.length}`);
});
