import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';

import { auditGeometryTopology, createGeoAuditSession } from '../src/world/arch/geo-audit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import {
  put3DPlazaSenayanLogo,
  put3DPlazaSenayanPalmEmblem,
  put3DPlazaSenayanSerif,
  put3DPlazaSenayanSerifOnVerticalArc,
  put3DMetroSerifLogo,
  put3DSogoSerifLogo,
  PLAZA_SENAYAN_SERIF_CHARS,
} from '../src/world/landmarks/plaza-senayan-mark.js';
import { initSenayanGbkDpr } from '../src/world/landmarks/senayan-gbk-dpr.js';
import { initSenayanPrecinctDetail } from '../src/world/landmarks/senayan-precinct-detail.js';

function makeMockLMK() {
  const entries = [];
  return {
    entries,
    put(mat, geo, fid = -1) { entries.push({ mat, geo, fid }); },
    flush() {},
  };
}

function pointInRing(px, pz, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if (((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi)) inside = !inside;
  }
  return inside;
}

function loadRealOsm() {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const Q = raw[0].q;
  const pts2 = (a) => {
    const o = [];
    for (let i = 0; i < a.length; i += 2) o.push([a[i] * Q, a[i + 1] * Q]);
    return o;
  };
  const blds = new Map();
  const rawBlds = [];
  const rawRoads = [];
  const roads = [];
  for (const d of raw.slice(1)) {
    if (d.k === 'b' && d.r?.[0]) {
      rawBlds.push(d);
      const ring = pts2(d.r[0]);
      let sx = 0, sz = 0;
      for (const [x, z] of ring) { sx += x; sz += z; }
      blds.set(d.id, { id: d.id, ring, cx: sx / ring.length, cz: sz / ring.length, raw: d });
    } else if (d.k === 'r') {
      rawRoads.push(d);
      roads.push({ ...d, pts: pts2(d.p || []) });
    }
  }
  return { blds, rawBlds, rawRoads, roads, pts2 };
}

test('plaza-senayan-mark.js builds 0-defect 3D palm emblem, classical Roman serif glyphs, curved rotunda arc, METRO & SOGO', () => {
  const mTeal = { id: 'teal' }, mGold = { id: 'gold' }, mRed = { id: 'red' }, mRail = { id: 'rail' };

  // 1) All 22 Roman serif glyphs
  {
    const lmk = makeMockLMK();
    const w = put3DPlazaSenayanSerif(lmk, mTeal, PLAZA_SENAYAN_SERIF_CHARS.join(''), 0, 0, 0, -1, 0, 2.0, 0.30, 1);
    assert.ok(w > 30, `Expected full serif alphabet width > 30 m, got ${w}`);
    const s = createGeoAuditSession();
    lmk.entries.forEach((e, i) => s.record(e.geo, { id: `g_${i}` }));
    assert.equal(auditGeometryTopology(s.parts).length, 0, 'All Roman serif glyphs must have 0 topology defects');
  }

  // 2) Two-tone 7-frond teal + 3-bar gold palm emblem + serif PLAZA SENAYAN
  {
    const lmk = makeMockLMK();
    const w = put3DPlazaSenayanLogo(lmk, mTeal, mGold, -3185.7, 19.65, 4728.5, -1, 0, 1.66, 0.30, 1);
    assert.ok(w > 18 && w < 26, `Unexpected PLAZA SENAYAN logo width: ${w.toFixed(2)} m`);
    const goldParts = lmk.entries.filter((e) => e.mat === mGold);
    const tealParts = lmk.entries.filter((e) => e.mat === mTeal);
    assert.equal(goldParts.length, 3, 'Palm emblem must emit 3 tapering gold-ochre trunk segments');
    assert.ok(tealParts.length >= 40, `Expected >=40 teal palm+serif parts, got ${tealParts.length}`);
    const s = createGeoAuditSession();
    lmk.entries.forEach((e, i) => s.record(e.geo, { id: `ps_${i}` }));
    assert.equal(auditGeometryTopology(s.parts).length, 0);
  }

  // 3) Curved vertical-arc Roman serif PLAZA SENAYAN on rotunda R=17.02 facing West (-X):
  //    Verify left-to-right reading direction ('P' is strictly North / smaller Z than 'N'!) and radial embed/projection!
  {
    const lmk = makeMockLMK();
    const w = put3DPlazaSenayanSerifOnVerticalArc(lmk, mTeal, 'PLAZA SENAYAN', -3170.5, 15.96, 4638.0, 17.02, Math.PI, 1.62, 0.28, 1);
    assert.ok(w > 16, `Expected curved rotunda wordmark > 16 m, got ${w.toFixed(2)} m`);
    const firstBox = new THREE.Box3().setFromBufferAttribute(lmk.entries[0].geo.getAttribute('position'));
    const lastBox = new THREE.Box3().setFromBufferAttribute(lmk.entries[lmk.entries.length - 1].geo.getAttribute('position'));
    const zFirst = (firstBox.min.z + firstBox.max.z) * 0.5;
    const zLast = (lastBox.min.z + lastBox.max.z) * 0.5;
    assert.ok(zFirst < zLast - 10.0, `Curved rotunda PLAZA SENAYAN must read North->South (left->right facing West): zFirst=${zFirst.toFixed(2)}, zLast=${zLast.toFixed(2)}`);
    const s = createGeoAuditSession();
    lmk.entries.forEach((e, i) => s.record(e.geo, { id: `arc_${i}` }));
    assert.equal(auditGeometryTopology(s.parts).length, 0);
  }

  // 4) METRO bevel-framed interlocking M monogram + classical Roman serif METRO (with raycast open-counter check)
  {
    const lmk = makeMockLMK();
    put3DMetroSerifLogo(lmk, mRed, mRail, 0, 0, 0, 0, 1, 2.0, 0.30, 1);
    const frameGeo = lmk.entries[0].geo;
    const mesh = new THREE.Mesh(frameGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const box3 = new THREE.Box3().setFromBufferAttribute(frameGeo.getAttribute('position'));
    const c = new THREE.Vector3(); box3.getCenter(c);
    const ray = new THREE.Raycaster(new THREE.Vector3(c.x, c.y, 5), new THREE.Vector3(0, 0, -1));
    assert.equal(ray.intersectObject(mesh).length, 0, 'METRO outer frame center must be an open counter');
    const s = createGeoAuditSession();
    lmk.entries.forEach((e, i) => s.record(e.geo, { id: `met_${i}` }));
    assert.equal(auditGeometryTopology(s.parts).length, 0);
  }

  // 5) SOGO ring + hourglass + serif
  {
    const lmk = makeMockLMK();
    const w = put3DSogoSerifLogo(lmk, mRed, mRail, 0, 0, 0, -1, 0, 2.2, 0.32, 1);
    assert.ok(w > 10, `Expected SOGO logo width > 10 m, got ${w}`);
    const s = createGeoAuditSession();
    lmk.entries.forEach((e, i) => s.record(e.geo, { id: `sog_${i}` }));
    assert.equal(auditGeometryTopology(s.parts).length, 0);
  }
});

test('plaza-senayan-mark.js & plaza-senayan-detail.js obey determinism and zero new patch() shader keys', () => {
  for (const file of ['src/world/landmarks/plaza-senayan-mark.js', 'src/world/landmarks/plaza-senayan-detail.js']) {
    const src = fs.readFileSync(file, 'utf8');
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.equal(code.includes('Math.random('), false, `${file} must not call Math.random()`);
    assert.equal(/\bpatch\s*\(/.test(code), false, `${file} must not add new patch() shader keys`);
  }
  const gbkSrc = fs.readFileSync('src/world/landmarks/senayan-gbk-dpr.js', 'utf8');
  assert.equal(gbkSrc.includes('const spCx = -2992.5'), false, 'Disconnected NE spiral ramp must remain deleted');
  assert.equal(gbkSrc.includes('const gPetW = new THREE.BoxGeometry'), false, 'Primitive 5-box lotus emblem must remain deleted');
  assert.equal(gbkSrc.includes('const fTer = frame(-2947.5, 4547.0'), false, 'Tower-A-penetrating Arcadia deck must remain deleted');
});

test('Plaza Senayan, Gedung Parkir Selatan, Arcadia & Precinct Corridors achieve 0 corner-level neighbor overlaps & 0 floating east/NE parking bays', () => {
  const prevWin = globalThis.window;
  const prevDoc = globalThis.document;
  const prevImg = globalThis.Image;
  globalThis.window = globalThis.window || {};
  globalThis.Image = class { set src(_) {} };
  globalThis.document = {
    createElement: () => ({
      width: 512, height: 128,
      getContext: () => new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}) }),
    }),
  };
  try {
    const { blds, rawBlds, rawRoads, roads, pts2 } = loadRealOsm();
    const roadIdx = createRoadCorridorIndex(roads);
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

    const byId = new Map();
    const lmk = makeMockLMK();
    const dummyMat = new THREE.MeshStandardMaterial();
    const matNames = new Map();
    const tagMat = (m, k) => { if (m && !matNames.has(m)) matNames.set(m, k); return m; };
    const targetIds = new Set(['w119772912', 'w162174047', 'w119773145', 'w162174048', 'w121870613', 'w162174050']);
    const fidToId = new Map();
    let fidSeq = 1;
    const ctx = {
      R: { capabilities: { getMaxAnisotropy: () => 4 } },
      renderer: { capabilities: { getMaxAnisotropy: () => 4 } },
      LMK: lmk,
      REC: { b: rawBlds, r: rawRoads },
      ROADS: roads,
      SLAB_CLIP: [],
      CUSTOM_NO_TREE_RECTS: [],
      CUSTOM_STERILE_RECTS: [],
      state: { EXTRA_TREES: [], JAKSEL_FOUNTAINS: [] },
      LK: { frame, box, cyl, ext, hip, safeInset, hollowParapet, hipOBB: () => box(frame(0, 0, 0), 0, 0, 0, 1, 1, 1), polyLimasan, offR: (r) => r },
      addDet(id, fn) {
        if (!targetIds.has(id)) return;
        const b = blds.get(id);
        const fid = fidSeq++;
        fidToId.set(fid, id);
        const start = lmk.entries.length;
        fn({ fid, cx: b.cx, cz: b.cz, ring: b.ring, f: {}, o: {} });
        byId.set(id, lmk.entries.slice(start));
      },
      addFeat() {},
      archGlassPBR: (m, k) => tagMat(m, k),
      archSolidPBR: (m, k) => tagMat(m, k),
      box, cyl, edges, ext,
      centroid: (r) => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length],
      inRing: pointInRing,
      lbGlow: dummyMat, matAndesite: dummyMat, matCyanGlass: dummyMat, matLeafD: dummyMat,
      matLeafL: dummyMat, matTerra: dummyMat, matWhiteClean: dummyMat,
      mkArchSign: () => dummyMat, orient: (rs) => rs, patch: (m, k) => tagMat(m, k), pts2, putArchSign() {},
      rep: (s) => s, scene: { add() {} }, spireM: dummyMat, stoneLM: dummyMat, w1Bronze: dummyMat,
      w1Champ: dummyMat, w1PO: {}, woodLM: dummyMat,
      _roadCorridorIntel: roadIdx,
    };

    initSenayanGbkDpr(ctx);

    // 1) Check Plaza Senayan (w119772912) ALL 4 GROUND CORNERS against Sentral Senayan 1/2/3 & Tower A!
    const psParts = byId.get('w119772912') || [];
    assert.ok(psParts.length >= 1200, `Expected rich Plaza Senayan geometry (>=1200 parts), got ${psParts.length}`);
    const s3Ring = blds.get('w162174050').ring;
    const towerARing = blds.get('w119773146').ring;
    const s1Ring = blds.get('w162174048').ring;
    const s2Ring = blds.get('w121870613').ring;
    const psSession = createGeoAuditSession();
    for (let i = 0; i < psParts.length; i++) {
      const geo = psParts[i].geo;
      psSession.record(geo, { id: `ps_${i}` });
      const b3 = new THREE.Box3().setFromBufferAttribute(geo.getAttribute('position'));
      const corners = [
        [b3.min.x, b3.min.z], [b3.max.x, b3.min.z], [b3.min.x, b3.max.z], [b3.max.x, b3.max.z],
        [(b3.min.x + b3.max.x) * 0.5, (b3.min.z + b3.max.z) * 0.5],
      ];
      for (const [px, pz] of corners) {
        assert.equal(pointInRing(px, pz, s3Ring), false, `w119772912 part #${i} corner (${px.toFixed(1)}, ${pz.toFixed(1)}) penetrates Sentral Senayan 3!`);
        assert.equal(pointInRing(px, pz, towerARing), false, `w119772912 part #${i} corner (${px.toFixed(1)}, ${pz.toFixed(1)}) penetrates Apartemen Tower A!`);
        assert.equal(pointInRing(px, pz, s1Ring), false, `w119772912 part #${i} corner (${px.toFixed(1)}, ${pz.toFixed(1)}) penetrates Sentral Senayan 1!`);
        assert.equal(pointInRing(px, pz, s2Ring), false, `w119772912 part #${i} corner (${px.toFixed(1)}, ${pz.toFixed(1)}) penetrates Sentral Senayan 2!`);
      }
      // Zero floating bays or disconnected spiral tower in NE notch (x > -3003, z = 4512..4552)
      const cxP = (b3.min.x + b3.max.x) * 0.5, czP = (b3.min.z + b3.max.z) * 0.5;
      assert.equal(cxP > -3003.0 && czP > 4512.0 && czP < 4552.0, false, `Floating NE notch part #${i} at (${cxP.toFixed(1)}, ${czP.toFixed(1)})!`);
    }
    assert.equal(auditGeometryTopology(psSession.parts).length, 0, 'Plaza Senayan must have 0 topology defects');

    // 1B) Zero coplanar z-fighting across West facade windows, Porte-Cochere sign, SW stairwell cap, East parking & roof walkways!
    const psBoxes = psParts.map((e, i) => ({
      i,
      mat: matNames.get(e.mat) || e.mat?.name || 'other',
      b3: new THREE.Box3().setFromBufferAttribute(e.geo.getAttribute('position')),
    }));
    const zfViolations = [];
    for (let a = 0; a < psBoxes.length; a++) {
      const A = psBoxes[a];
      for (let b = a + 1; b < psBoxes.length; b++) {
        const B = psBoxes[b];
        if (A.mat === B.mat) continue;
        const ovX = Math.min(A.b3.max.x, B.b3.max.x) - Math.max(A.b3.min.x, B.b3.min.x);
        const ovY = Math.min(A.b3.max.y, B.b3.max.y) - Math.max(A.b3.min.y, B.b3.min.y);
        const ovZ = Math.min(A.b3.max.z, B.b3.max.z) - Math.max(A.b3.min.z, B.b3.min.z);
        const yLo = Math.max(A.b3.min.y, B.b3.min.y);
        const yHi = Math.min(A.b3.max.y, B.b3.max.y);
        const zLo = Math.max(A.b3.min.z, B.b3.min.z);
        const zHi = Math.min(A.b3.max.z, B.b3.max.z);
        const xLo = Math.max(A.b3.min.x, B.b3.min.x);
        const xHi = Math.min(A.b3.max.x, B.b3.max.x);

        // (a) West facade windows & vitrines (x in [-3187.5, -3183.5], y in [1.0, 15.5], z in [4515, 4755])
        if (ovY > 0.05 && ovZ > 0.05 && yHi > 1.0 && yLo < 15.5 && zHi > 4515 && zLo < 4755) {
          if (A.b3.min.x >= -3187.5 && A.b3.min.x <= -3183.5 && Math.abs(A.b3.min.x - B.b3.min.x) < 0.025) {
            zfViolations.push(`West -X (${A.mat} vs ${B.mat}) at x=${A.b3.min.x.toFixed(3)} y=[${yLo.toFixed(2)},${yHi.toFixed(2)}] z=[${zLo.toFixed(1)},${zHi.toFixed(1)}] d=${Math.abs(A.b3.min.x - B.b3.min.x).toFixed(4)}`);
          }
        }
        if (ovX > 0.05 && ovZ > 0.05 && xHi > -3187.5 && xLo < -3183.5 && zHi > 4515 && zLo < 4755) {
          const yTop = A.b3.max.y;
          if (yTop >= 1.5 && yTop <= 15.5 && Math.abs(A.b3.max.y - B.b3.max.y) < 0.025) {
            zfViolations.push(`West +Y (${A.mat} vs ${B.mat}) at y=${yTop.toFixed(3)} x=[${xLo.toFixed(2)},${xHi.toFixed(2)}] z=[${zLo.toFixed(1)},${zHi.toFixed(1)}] d=${Math.abs(A.b3.max.y - B.b3.max.y).toFixed(4)}`);
          }
        }
        // (b) Porte-Cochere 3D sign vs glass transom
        if (ovY > 0.05 && ovZ > 0.05 && ((A.mat === 'sncCanG' && B.mat === 'psLgTl') || (B.mat === 'sncCanG' && A.mat === 'psLgTl'))) {
          if (Math.abs(A.b3.max.x - B.b3.max.x) < 0.025 || Math.abs(A.b3.min.x - B.b3.min.x) < 0.025) {
            zfViolations.push(`Porte-Cochere sign vs glass (${A.mat} vs ${B.mat}) at x=${A.b3.max.x.toFixed(3)}`);
          }
        }
        // (c) SW stairwell drum cap (y ~ 22.8)
        if (ovX > 0.05 && ovZ > 0.05 && Math.abs(A.b3.max.y - 22.8) < 0.05 && Math.abs(A.b3.max.y - B.b3.max.y) < 0.025) {
          zfViolations.push(`SW stairwell +Y (${A.mat} vs ${B.mat}) at y=${A.b3.max.y.toFixed(3)}`);
        }
        // (d) East multi-story parking planters & Ballroom glass (x > -3003)
        if (ovY > 0.05 && ovZ > 0.05 && A.b3.max.x > -3003 && B.b3.max.x > -3003) {
          if (Math.abs(A.b3.max.x - B.b3.max.x) < 0.025 || Math.abs(A.b3.min.x - B.b3.min.x) < 0.025) {
            if (A.mat !== 'other' && B.mat !== 'other') {
              zfViolations.push(`East parking X (${A.mat} vs ${B.mat}) at x=${A.b3.max.x.toFixed(3)} y=[${yLo.toFixed(2)},${yHi.toFixed(2)}]`);
            }
          }
        }
        // (e) SOGO/METRO/XXI roof joints vs walkways (y >= 25.0)
        if (ovX > 0.05 && ovZ > 0.05 && A.b3.max.y >= 25.0 && Math.abs(A.b3.max.y - B.b3.max.y) < 0.02) {
          const roofPair = new Set([A.mat, B.mat]);
          if (roofPair.has('senRfDk') && (roofPair.has('psRfMd') || roofPair.has('sncAcp') || roofPair.has('psCrm'))) {
            zfViolations.push(`Roof +Y (${A.mat} vs ${B.mat}) at y=${A.b3.max.y.toFixed(3)} x=[${xLo.toFixed(1)},${xHi.toFixed(1)}]`);
          }
        }
      }
    }
    assert.equal(
      zfViolations.length,
      0,
      `Plaza Senayan has ${zfViolations.length} coplanar z-fighting collisions:\n${zfViolations.slice(0, 15).join('\n')}`,
    );

    // 2) Check Gedung Parkir Selatan (w162174047) topology + skybridge clearance (>= 6.0 m over service lane z = 4730..4736)
    const pkParts = byId.get('w162174047') || [];
    assert.ok(pkParts.length >= 120, `Expected detailed Gedung Parkir Selatan (>=120 parts), got ${pkParts.length}`);
    let skybridgeParts = 0;
    const pkSession = createGeoAuditSession();
    for (let i = 0; i < pkParts.length; i++) {
      const geo = pkParts[i].geo;
      pkSession.record(geo, { id: `pk_${i}` });
      const b3 = new THREE.Box3().setFromBufferAttribute(geo.getAttribute('position'));
      const czP = (b3.min.z + b3.max.z) * 0.5;
      if (czP > 4730.0 && czP < 4736.0 && b3.min.y >= 5.8) skybridgeParts++;
    }
    assert.ok(skybridgeParts >= 8, `Expected elevated pedestrian skybridge parts over service lane, got ${skybridgeParts}`);
    assert.equal(auditGeometryTopology(pkSession.parts).length, 0, 'Gedung Parkir Selatan must have 0 topology defects');

    // 3) Check Arcadia (w119773145) achieves 0 overlap with Apartemen Tower A (w119773146)!
    const arcParts = byId.get('w119773145') || [];
    const arcSession = createGeoAuditSession();
    for (let i = 0; i < arcParts.length; i++) {
      const geo = arcParts[i].geo;
      arcSession.record(geo, { id: `arc_${i}` });
      const b3 = new THREE.Box3().setFromBufferAttribute(geo.getAttribute('position'));
      const cxA = (b3.min.x + b3.max.x) * 0.5, czA = (b3.min.z + b3.max.z) * 0.5;
      assert.equal(pointInRing(cxA, czA, towerARing), false, `Arcadia part #${i} at (${cxA.toFixed(1)}, ${czA.toFixed(1)}) penetrates Tower A!`);
    }
    assert.equal(auditGeometryTopology(arcSession.parts).length, 0, 'Arcadia must have 0 topology defects');

    // 4) Check initSenayanPrecinctDetail emits ZERO corridor props or trees inside any of the 8 Plaza Senayan precinct buildings!
    const precLmk = makeMockLMK();
    const precCtx = {
      ...ctx,
      LMK: precLmk,
      state: { EXTRA_TREES: [], JAKSEL_FOUNTAINS: [] },
      addDet() {}, // test corridors, lamps, parking gates & lots directly
    };
    initSenayanPrecinctDetail(precCtx);
    const guardIds = ['w119772912', 'w162174047', 'w119773145', 'w162174048', 'w119773146', 'w228318461', 'w228318462', 'w1066747086', 'w1066747087', 'w228318463'];
    const guardRings = guardIds.map((id) => ({ id, ring: blds.get(id).ring }));
    let bldPenetrations = 0;
    for (const e of precLmk.entries) {
      const b3 = new THREE.Box3().setFromBufferAttribute(e.geo.getAttribute('position'));
      const px = (b3.min.x + b3.max.x) * 0.5, pz = (b3.min.z + b3.max.z) * 0.5;
      for (const g of guardRings) {
        if (pointInRing(px, pz, g.ring)) bldPenetrations++;
      }
    }
    assert.equal(bldPenetrations, 0, `senayan-precinct-detail corridor/parking props penetrated Plaza Senayan precinct buildings (${bldPenetrations} hits)!`);
    for (const t of precCtx.state.EXTRA_TREES) {
      for (const g of guardRings) {
        assert.equal(pointInRing(t[0], t[1], g.ring), false, `Precinct tree at (${t[0].toFixed(1)}, ${t[1].toFixed(1)}) penetrates ${g.id}!`);
      }
    }
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.Image = prevImg;
  }
});
