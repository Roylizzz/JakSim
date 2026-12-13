import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import {
  put3DTextOnVerticalArc,
  put3DSenayanCityMark,
  put3DSctvMark,
  put3DPaninMark,
  put3DStcMark,
} from '../src/world/landmarks/text-3d.js';
import { put3DSogoMark, put3DMetroMark } from '../src/world/landmarks/plaza-senayan-mark.js';
import {
  ASIA_AFRIKA_BUS_STOPS,
  computeAsiaAfrikaCorridorPlan,
  initSenayanAsiaAfrikaCorridor,
} from '../src/world/landmarks/senayan-asia-afrika-corridor.js';
import { initSenayanGbkDpr } from '../src/world/landmarks/senayan-gbk-dpr.js';

function loadRealOsmRoads() {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
  const Qd = raw[0].q;
  const pts2 = (a) => {
    const o = [];
    for (let i = 0; i < a.length; i += 2) o.push([a[i] * Qd, a[i + 1] * Qd]);
    return o;
  };
  return raw.slice(1).filter((d) => d.k === 'r').map((r) => ({ ...r, pts: pts2(r.p) }));
}

function makeMockLMK() {
  const entries = [];
  return {
    entries,
    put(mat, geo, fid = -1) {
      entries.push({ mat, geo, fid });
    },
  };
}

function measureNormalBounds(entries, wx, wz, nx, nz) {
  const nLen = Math.hypot(nx, nz) || 1;
  const ux = nx / nLen, uz = nz / nLen;
  let minN = Infinity, maxN = -Infinity, triCount = 0;
  const session = createGeoAuditSession();
  for (let idx = 0; idx < entries.length; idx++) {
    const { geo } = entries[idx];
    session.record(geo, { id: `mark_${idx}`, role: 'sign' });
    const pos = geo.getAttribute('position');
    triCount += geo.index ? geo.index.count / 3 : pos.count / 3;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), pz = pos.getZ(i);
      const d = (px - wx) * ux + (pz - wz) * uz;
      if (d < minN) minN = d;
      if (d > maxN) maxN = d;
    }
  }
  const defects = auditGeometryTopology(session.parts);
  assert.equal(defects.length, 0, `3D mark geometry topology defects: ${JSON.stringify(defects)}`);
  return { minN, maxN, spanN: maxN - minN, triCount };
}

test('Senayan 3D channel marks & emblems produce solid beveled 3D returns, wall embed, and valid open-counter topology', () => {
  const matA = { id: 'A' }, matB = { id: 'B' }, matC = { id: 'C' }, matR = { id: 'R' };

  // 1) Curved 3D `PLAZA SENAYAN` on cylindrical rotunda ring R=17.02 facing West (-X)
  {
    const lmk = makeMockLMK();
    const wOut = put3DTextOnVerticalArc(lmk, matA, 'PLAZA SENAYAN', -3170.5, 15.92, 4638.0, 17.02, Math.PI, 1.62, 0.24, 1, { embed: 0.26 });
    assert.ok(wOut > 12, `Expected wide curved wordmark, got ${wOut.toFixed(2)} m`);
    assert.ok(lmk.entries.length >= 12, `Expected >=12 letter solids, got ${lmk.entries.length}`);
    let minR = Infinity, maxR = -Infinity;
    const arcSession = createGeoAuditSession();
    for (let idx = 0; idx < lmk.entries.length; idx++) {
      const { geo } = lmk.entries[idx];
      arcSession.record(geo, { id: `arc_${idx}`, role: 'sign' });
      const pos = geo.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        const r = Math.hypot(pos.getX(i) - (-3170.5), pos.getZ(i) - 4638.0);
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
      }
    }
    const arcDefects = auditGeometryTopology(arcSession.parts);
    assert.equal(arcDefects.length, 0, `Curved 3D mark topology defects: ${JSON.stringify(arcDefects)}`);
    assert.ok(minR < 16.95, `Curved 3D letters must embed into R=17.0 drum (minR=${minR.toFixed(3)})`);
    assert.ok(maxR > 17.20, `Curved 3D letters must project proud of R=17.0 drum (maxR=${maxR.toFixed(3)})`);
  }

  // 2) Planar sculpted 3D marks: SOGO, METRO, APL | SENAYAN ∞ CITY, SCTV, PANIN
  const matRibbon = { id: 'RIBBON' };
  const cases = [
    ['SOGO', (lmk) => put3DSogoMark(lmk, matA, matR, -3184.6, 23.85, 4526.0, -1, 0, 2.35, 0.34, 1), -3184.6, 4526.0, -1, 0],
    ['METRO', (lmk) => put3DMetroMark(lmk, matA, matR, -3185.6, 19.6, 4732.0, -1, 0, 2.15, 0.32, 1), -3185.6, 4732.0, -1, 0],
    ['SENAYAN CITY', (lmk) => put3DSenayanCityMark(lmk, matA, matB, matC, matR, -3284.15, 21.8, 4793.5, 0.999, 0.043, 1.88, 0.38, 1, { embed: 0.68, ribbonMat: matRibbon }), -3284.15, 4793.5, 0.999, 0.043],
    ['SCTV', (lmk) => put3DSctvMark(lmk, matA, matB, matC, matR, -3358.0, 95.2, 4905.1, 0, 1, 3.45, 0.46, 1), -3358.0, 4905.1, 0, 1],
    ['PANIN', (lmk) => put3DPaninMark(lmk, matA, matB, matR, -3304.4, 101.8, 4760.8, 0, -1, 3.15, 0.44, 1), -3304.4, 4760.8, 0, -1],
    ['STC', (lmk) => put3DStcMark(lmk, matA, matB, matC, null, -3220.55, 22.45, 4872.5, -1, 0, 2.05, 0.34, 1, { embed: 0.32 }), -3220.55, 4872.5, -1, 0],
  ];

  for (const [name, fn, wx, wz, nx, nz] of cases) {
    const lmk = makeMockLMK();
    const totalW = fn(lmk);
    assert.ok(totalW > 6.0, `${name}: total width ${totalW.toFixed(2)} m too narrow`);
    const b = measureNormalBounds(lmk.entries, wx, wz, nx, nz);
    assert.ok(b.minN < -0.15, `${name}: must embed behind wall (minN=${b.minN.toFixed(3)})`);
    assert.ok(b.maxN > 0.25, `${name}: must extrude proud of wall (maxN=${b.maxN.toFixed(3)})`);
    assert.ok(b.spanN > 0.50, `${name}: must have true 3D depth return (spanN=${b.spanN.toFixed(3)})`);
    assert.ok(b.triCount > 200, `${name}: expected rich beveled 3D glyph+emblem mesh, got ${b.triCount} tris`);
  }

  // 3) Raycast open-counter proof on METRO square frame AND APL outer bezel + infinity ribbon verification on SENAYAN CITY!
  {
    const lmk = makeMockLMK();
    put3DMetroMark(lmk, matA, null, 0, 0, 0, 0, 1, 2.0, 0.30, 1);
    const frameGeo = lmk.entries[0].geo; // hollow square emblem frame
    const mesh = new THREE.Mesh(frameGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const box3 = new THREE.Box3().setFromBufferAttribute(frameGeo.getAttribute('position'));
    const center = new THREE.Vector3();
    box3.getCenter(center);
    const ray = new THREE.Raycaster(new THREE.Vector3(center.x, center.y, 5), new THREE.Vector3(0, 0, -1));
    assert.equal(ray.intersectObject(mesh).length, 0, 'METRO outer frame center must be an open counter (hole), not a solid box');
  }
  {
    const lmk = makeMockLMK();
    put3DSenayanCityMark(lmk, matA, matB, matC, matR, 0, 0, 0, 0, 1, 2.0, 0.38, 1, { embed: 0.50, ribbonMat: matRibbon });
    const aplFrameGeo = lmk.entries[1].geo; // rounded-square royal-blue APL bezel with open interior counter
    const mesh = new THREE.Mesh(aplFrameGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const box3 = new THREE.Box3().setFromBufferAttribute(aplFrameGeo.getAttribute('position'));
    const center = new THREE.Vector3();
    box3.getCenter(center);
    const ray = new THREE.Raycaster(new THREE.Vector3(center.x, center.y, 5), new THREE.Vector3(0, 0, -1));
    assert.equal(ray.intersectObject(mesh).length, 0, 'APL rounded-square bezel center must be an open counter (hole)');
    const ribbonEntries = lmk.entries.filter((e) => e.mat === matRibbon);
    assert.equal(ribbonEntries.length, 1, 'SENAYAN CITY mark must emit the sculpted 3D lime-gold infinity ribbon');
    const rPos = ribbonEntries[0].geo.getAttribute('position');
    assert.ok(rPos.count >= 400, `Expected smooth 3D TubeGeometry infinity ribbon (>=400 verts), got ${rPos.count}`);
  }
});

test('Jl. Asia Afrika corridor plan achieves 0.000 m carriageway encroachment against real OSM jakpus.json.gz + mutation proof', () => {
  const roads = loadRealOsmRoads();
  const roadIdx = createRoadCorridorIndex(roads);
  const plan = computeAsiaAfrikaCorridorPlan(roadIdx);

  assert.ok(plan.medianSamples.length >= 40, `Expected >=40 central median samples along Jl. Asia Afrika, got ${plan.medianSamples.length}`);
  for (const s of plan.medianSamples) {
    const clr = roadIdx.minGroundEdgeClearance(s.x, s.z);
    assert.ok(clr >= 0.24, `Median sample (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) encroaches carriageway: clr=${clr.toFixed(3)} m`);
  }

  assert.ok(plan.eastBufferSamples.length >= 25, `Expected >=25 east buffer samples along Plaza Senayan, got ${plan.eastBufferSamples.length}`);
  for (const s of plan.eastBufferSamples) {
    const clr = roadIdx.minGroundEdgeClearance(s.x, s.z);
    assert.ok(clr >= 0.45, `East buffer (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) clips road/driveway: clr=${clr.toFixed(3)} m`);
  }

  assert.ok(plan.jpoPiers.length >= 2, `Expected >=2 safe JPO piers across Jl. Asia Afrika, got ${plan.jpoPiers.length}`);
  for (const p of plan.jpoPiers) {
    const clr = roadIdx.minGroundEdgeClearance(p.x, p.z);
    assert.ok(clr >= 0.55, `JPO pier (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) clips carriageway: clr=${clr.toFixed(3)} m`);
  }

  assert.equal(plan.busStops.length, ASIA_AFRIKA_BUS_STOPS.length);
  for (const st of plan.busStops) {
    const clr = roadIdx.minGroundEdgeClearance(st.x, st.z);
    assert.ok(clr >= 0.65, `Bus shelter ${st.name} at (${st.x}, ${st.z}) clips carriageway: clr=${clr.toFixed(3)} m`);
  }

  assert.ok(plan.golfWallSamples.length >= 16, `Expected >=16 Senayan Golf perimeter wall bays, got ${plan.golfWallSamples.length}`);
  for (const w of plan.golfWallSamples) {
    const clr = roadIdx.minGroundEdgeClearance(w.x, w.z);
    assert.ok(clr >= 0.65, `Golf wall at (${w.x}, ${w.z}) clips carriageway: clr=${clr.toFixed(3)} m`);
  }

  // Mutation proof: legacy Plaza Senayan floral planter (-3211.2, 4638, R=4.6) clipped crossover driveway z=4640;
  // twin flanking arrival planters at (-3209.5, 4630.0) & (-3209.0, 4650.0) (R=2.35) clear every carriageway & driveway!
  const legacyClr = roadIdx.minGroundEdgeClearance(-3211.2, 4638.0);
  const northClr = roadIdx.minGroundEdgeClearance(-3209.5, 4630.0);
  const southClr = roadIdx.minGroundEdgeClearance(-3209.0, 4650.0);
  assert.ok(legacyClr < 4.6, `Mutation proof: legacy R=4.6 planter must violate driveway clearance (got ${legacyClr.toFixed(2)} m)`);
  assert.ok(northClr > 2.35, `North R=2.35 arrival planter must clear driveways (got ${northClr.toFixed(2)} m)`);
  assert.ok(southClr > 2.35, `South R=2.35 arrival planter must clear driveways (got ${southClr.toFixed(2)} m)`);

  // Every grounded Senayan City forecourt prop, Valet Oculus, and STC Senayan column/pylon/totem MUST clear carriageways (>= +0.50 m)
  const groundedAnchors = [
    ['Sency Monsieur Spoon NE', -3276.0, 4784.0],
    ['Sency Grand Stairs E-N', -3261.0, 4782.0],
    ['Sency Grand Stairs E-S', -3261.0, 4794.0],
    ['Sency Retaining Terrace N', -3262.0, 4770.0],
    ['Sency Retaining Terrace S', -3262.0, 4802.0],
    ['Sency Pelican Traffic Gantry', -3259.4, 4782.5],
    ['Sency Panin Pylon N', -3263.5, 4774.5],
    ['Sency Panin Pylon S', -3263.5, 4798.5],
    ['Sency Mirror Display Pylon 1', -3261.2, 4778.0],
    ['Sency Mirror Display Pylon 2', -3260.5, 4834.0],
    ['Sency Mirror Display Pylon 3', -3260.5, 4856.0],
    ['Sency Escalator Canopy', -3276.0, 4808.0],
    ['Sency Lobby Entry Totem', -3276.5, 4836.0],
    ['Sency Forecourt Island N', -3275.5, 4832.0],
    ['Sency Forecourt Island S', -3275.5, 4862.0],
    ['Sency Outer Sidewalk Island', -3261.0, 4838.0],
    ['Sency Ramp W Wall', -3272.2, 4884.0],
    ['Sency Ramp E Wall', -3267.8, 4884.0],
    ['Sency SE Arcade Col N', -3289.5, 4892.0],
    ['Sency SE Arcade Col S', -3289.5, 4901.0],
    ['Valet 106 Col 1', -3414.5, 4917.8],
    ['Valet 106 Col 2', -3380.5, 4917.8],
    ['Valet 106 Col 3', -3406.0, 4919.0],
    ['Valet 106 Col 4', -3389.5, 4919.0],
    ['Valet 108 Col 1', -3347.8, 4917.5],
    ['Valet 108 Col 2', -3334.0, 4917.5],
    ['STC Porte-Cochere Col N', -3221.4, 4880.6],
    ['STC Porte-Cochere Col S', -3221.4, 4895.4],
    ['STC Prisma Totem 1', -3221.6, 4868.0],
    ['STC Prisma Totem 2', -3221.6, 4878.0],
    ['STC Prisma Totem 3', -3220.4, 4896.0],
    ['STC Prisma Totem 4', -3220.4, 4904.0],
    ['STC Prisma Totem 5', -3220.4, 4910.0],
    ['STC Flagpole', -3221.5, 4865.0],
  ];
  for (const [label, gx, gz] of groundedAnchors) {
    const clr = roadIdx.minGroundEdgeClearance(gx, gz);
    assert.ok(clr >= 0.50, `Grounded prop "${label}" at (${gx}, ${gz}) encroaches carriageway/driveway: clr=${clr.toFixed(2)} m`);
  }
});

test('senayan-gbk-dpr.js eliminates primitive lollipop spheres & flat decals on Plaza Senayan, Senayan City, SCTV, Panin & STC', () => {
  const src = fs.readFileSync('src/world/landmarks/senayan-gbk-dpr.js', 'utf8');
  for (const banned of [
    'logoPsSerifOpen',
    'logoSencyOpen',
    'logoSctvOpen',
    'signSogo',
    'signMetro',
    'signGucciOpen',
    'signDebenhamsOpen',
    'signStc',
    'matSencyRainbowLed',
    'matSencyBillboard',
    'SphereGeometry(5.6',
    'SphereGeometry(5.2',
    'const fLim =',
    'const fSe =',
    'gStcDome',
  ]) {
    assert.equal(src.includes(banned), false, `Found banned legacy primitive/flat-decal token: ${banned}`);
  }
  for (const required of [
    'put3DTextOnVerticalArc',
    'put3DSogoMark',
    'put3DMetroMark',
    'put3DSenayanCityMark',
    'put3DSctvMark',
    'put3DPaninMark',
    'put3DStcMark',
    'putSweptCanopyStrip',
    'putOculusCanopy',
    'putQuarterArcSailCrown',
    'putParabolicDish',
    'initSenayanAsiaAfrikaCorridor',
    'outerArc',
    'fCobalt',
    'rCupTop',
    'gVault',
  ]) {
    assert.equal(src.includes(required), true, `Missing required non-primitive / 3D architectural builder: ${required}`);
  }
  const sudSrc = fs.readFileSync('src/world/landmarks/senayan-sudirman-detail.js', 'utf8');
  assert.ok(sudSrc.includes("'WULING'") && sudSrc.includes("'FAMILYMART'"), 'w228016838 must model verified Wuling Senayan + FamilyMart/Orins corner annex');
});

test('all 12 rebuilt Senayan landmarks & Jl. Asia Afrika corridor emit >2500 parts with 0 topology defects and 0 tree-building clips', () => {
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
    const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/jakpus.json.gz')));
    const Qd = raw[0].q;
    const pts2 = (a) => {
      const o = [];
      for (let i = 0; i < a.length; i += 2) o.push([a[i] * Qd, a[i + 1] * Qd]);
      return o;
    };
    const roads = raw.slice(1).filter((d) => d.k === 'r').map((r) => ({ ...r, pts: pts2(r.p) }));
    const targetIds = new Set([
      'w119772912', 'w162174048', 'w121870613', 'w162174050', 'w162174047',
      'w48036723', 'w1503119106', 'w1503119108', 'w1408408526', 'w1408408527',
      'w1335039740', 'w119772927',
    ]);
    const bldMap = new Map();
    for (const d of raw.slice(1)) {
      if (d.k === 'b' && targetIds.has(d.id)) {
        const r = Array.isArray(d.r?.[0]) ? pts2(d.r[0]) : pts2(d.r || []);
        let sx = 0, sz = 0;
        for (const [x, z] of r) { sx += x; sz += z; }
        bldMap.set(d.id, { fid: bldMap.size + 1, id: d.id, ring: r, cx: sx / r.length, cz: sz / r.length });
      }
    }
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
    const dummyMat = () => new THREE.MeshStandardMaterial();
    const session = createGeoAuditSession();
    const detCbs = new Map();
    const partBoxes = new Map();
    let curId = '';
    const ctx = {
      renderer: { capabilities: { getMaxAnisotropy: () => 4 } },
      LK: { frame, box, cyl, ext, hip: () => new THREE.BoxGeometry(1, 1, 1), safeInset, hollowParapet, hipOBB: () => new THREE.BoxGeometry(1, 1, 1), polyLimasan, offR: safeInset },
      LMK: {
        put(_mat, g, fid) {
          session.record(g, { id: `sen_${session.parts.length}`, fid, role: 'building' });
          if (curId) {
            g.computeBoundingBox();
            if (!partBoxes.has(curId)) partBoxes.set(curId, []);
            partBoxes.get(curId).push(g.boundingBox.clone());
          }
        },
      },
      REC: new Map(), ROADS: roads, SLAB_CLIP: [],
      addDet: (id, cb) => { if (targetIds.has(id)) detCbs.set(id, cb); },
      addFeat: () => 1,
      archGlassPBR: (m) => m, archSolidPBR: (m) => m,
      box, cyl, edges, ext,
      inRing: () => false, lbGlow: () => dummyMat(),
      matAndesite: dummyMat(), matCyanGlass: dummyMat(), matLeafD: dummyMat(), matLeafL: dummyMat(), matTerra: dummyMat(), matWhiteClean: dummyMat(),
      mkArchSign: () => dummyMat(), orient: () => ({ L: 40, W: 25 }), patch: (m) => m, pts2, putArchSign: () => {}, rep: (s) => s,
      scene: { add: () => {} }, spireM: dummyMat(), stoneLM: dummyMat(), w1Bronze: dummyMat(), w1Champ: dummyMat(), w1PO: {}, woodLM: dummyMat(),
      state: {},
    };
    initSenayanGbkDpr(ctx);
    assert.equal(detCbs.size, targetIds.size, `Expected all ${targetIds.size} Senayan landmarks registered`);
    for (const [id, cb] of detCbs) {
      const b = bldMap.get(id);
      assert.ok(b, `Missing OSM footprint for ${id}`);
      curId = id;
      cb({ fid: b.fid, cx: b.cx, cz: b.cz, ring: b.ring, f: frame(b.cx, b.cz, 0), o: { L: 50, W: 25 } });
    }
    curId = '';
    initSenayanAsiaAfrikaCorridor(ctx, {});
    assert.ok(session.parts.length >= 2500, `Expected >=2500 audited Senayan parts, got ${session.parts.length}`);
    const defects = auditGeometryTopology(session.parts);
    assert.equal(defects.length, 0, `Senayan topology defects: ${JSON.stringify(defects.slice(0, 5))}`);

    // Cross-building non-overlap invariant: 0 Plaza Senayan parts in neighbors, 0 tower piers in Senayan City, 0 Senayan City mullions in towers!
    const ptInPoly = (x, z, ring) => {
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
        if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi)) inside = !inside;
      }
      return inside;
    };
    for (const neighbor of ['w162174047', 'w162174048', 'w121870613', 'w162174050']) {
      const nb = bldMap.get(neighbor);
      for (const pb of partBoxes.get('w119772912')) {
        if ((pb.max.x - pb.min.x) > 140 && (pb.max.z - pb.min.z) > 200) continue;
        const cx = (pb.min.x + pb.max.x) * 0.5, cz = (pb.min.z + pb.max.z) * 0.5;
        assert.equal(ptInPoly(cx, cz, nb.ring), false, `Plaza Senayan part overlaps ${neighbor} at (${cx.toFixed(1)}, ${cz.toFixed(1)})`);
      }
    }
    const scRing = bldMap.get('w48036723').ring;
    for (const tower of ['w1408408526', 'w1408408527', 'w1335039740']) {
      const tb = bldMap.get(tower);
      for (const pb of partBoxes.get(tower)) {
        if ((pb.max.x - pb.min.x) > 35 && (pb.max.z - pb.min.z) > 15) continue;
        if (pb.min.y >= 28.0) continue;
        const cx = (pb.min.x + pb.max.x) * 0.5, cz = (pb.min.z + pb.max.z) * 0.5;
        assert.equal(ptInPoly(cx, cz, scRing), false, `${tower} sub-podium part overlaps Senayan City at (${cx.toFixed(1)}, ${cz.toFixed(1)})`);
      }
      for (const pb of partBoxes.get('w48036723')) {
        if ((pb.max.x - pb.min.x) > 120 && (pb.max.z - pb.min.z) > 100) continue;
        const cx = (pb.min.x + pb.max.x) * 0.5, cz = (pb.min.z + pb.max.z) * 0.5;
        assert.equal(ptInPoly(cx, cz, tb.ring), false, `Senayan City part overlaps ${tower} at (${cx.toFixed(1)}, ${cz.toFixed(1)})`);
      }
    }
  } finally {
    globalThis.window = prevWin;
    globalThis.document = prevDoc;
    globalThis.Image = prevImg;
  }
});

test('zero parallel low-poly box/sphere human NPC subsystems exist outside trains-peds-life.js detailed 12-joint pedMesh', () => {
  assert.equal(fs.existsSync('src/world/landmarks/senayan-life-sim.js'), false, 'Fake low-poly senayan-life-sim.js must remain deleted');
  const walk = (dir, out = []) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${ent.name}`;
      if (ent.isDirectory()) walk(p, out);
      else if (ent.name.endsWith('.js') || ent.name.endsWith('.mjs')) out.push(p);
    }
    return out;
  };
  const bannedTokens = ['SenayanLifeNPCs', 'StationCommuterLifeNPCs', 'initSenayanLifeSim', 'stepSenayanLife', 'imTorso', 'attTorsoMesh', 'custTorsoMesh'];
  for (const file of walk('src')) {
    const src = fs.readFileSync(file, 'utf8');
    for (const tok of bannedTokens) {
      assert.equal(src.includes(tok), false, `${file} contains banned fake low-poly human NPC token: ${tok}`);
    }
  }
  const pedsSrc = fs.readFileSync('src/sim/trains-peds-life.js', 'utf8');
  assert.equal(pedsSrc.includes('extraPeds'), true, 'trains-peds-life.js must expose unified extraPeds channel on single pedMesh');
});

test('Senayan City terrain-overlap fixes, ROADCLS elevation alignment & lush 1:1 East frontage vegetation stay locked', () => {
  const gbkSrc = fs.readFileSync('src/world/landmarks/senayan-gbk-dpr.js', 'utf8');
  const aaSrc = fs.readFileSync('src/world/landmarks/senayan-asia-afrika-corridor.js', 'utf8');
  // 1) Coplanar 0.140===0.140 porphyry zebra bars & coplanar step nosings must stay eliminated
  assert.equal(gbkSrc.includes('matSencyPorph : matSencyStairGr'), false, 'Coplanar 0.140m zebra inlay stripes must remain deleted');
  assert.equal(gbkSrc.includes('sh - 0.05, 0.06, 0.05, 12.0'), false, 'Coplanar stair nosing strips must remain fixed');
  assert.match(gbkSrc, /sh \+ 0\.002, 0\.07, 0\.016/);
  // 2) Crystal Lagoon rotunda stays strictly clear of w458184110 driveway (x=-3291.4, NEVER -3286.8)
  assert.match(gbkSrc, /const \[crX, crZ\] = \[-3291\.4, 4867\.0\]/);
  // 3) Jl. Asia Afrika bus shelters, red brick sidewalk, central median & crosswalks match ROADCLS primary (0.488m) datum
  assert.match(aaSrc, /const yPlat = 0\.60;/);
  assert.match(aaSrc, /box\(frame\(-3257\.6, 4904\.0, 0\), 0, 0, -0\.15, 3\.4, 0\.71, 86\.0\)/);
  assert.match(aaSrc, /box\(frame\(sx, zc, 0\), 0, 0, 0\.500/);
  // 4) East frontage Stage-1 palms are no longer globally blocked by legacy [-3298, -3254, 4766, 4928]
  assert.equal(aaSrc.includes('[-3298, -3254, 4766, 4928]'), false, 'Overbroad Senayan City East no-tree rect must remain split');
});

test('STC Senayan w119772927 enforces strict 3-tier non-coplanar facade rings & outward SW chamfer videotron (0 Z-fighting)', () => {
  const gbkSrc = fs.readFileSync('src/world/landmarks/senayan-gbk-dpr.js', 'utf8');
  const stcStart = gbkSrc.indexOf("addDet('w119772927'");
  const stcEnd = gbkSrc.indexOf('/* =', stcStart + 40);
  const stcBlock = gbkSrc.slice(stcStart, stcEnd > stcStart ? stcEnd : stcStart + 14000);
  assert.ok(stcStart > 0 && stcBlock.length > 2000, 'Could not isolate STC Senayan w119772927 builder');
  // 1) Upper ivory-cream wall (`wallRing`) & golden-ochre bands (`bandRing`) MUST NEVER extrude from identical `ring`
  assert.equal(stcBlock.includes('LMK.put(matPsCream, ext([ring], 8.6'), false, 'Legacy coplanar matPsCream ext([ring]) must remain deleted');
  assert.equal(stcBlock.includes('LMK.put(matStcOchre, ext([ring], y0, y1)'), false, 'Legacy coplanar matStcOchre ext([ring]) must remain deleted');
  assert.ok(stcBlock.includes('const bandRing = safeInset(ring, 0.18)'), 'STC must separate belt courses via bandRing (0.18m inset)');
  assert.ok(stcBlock.includes('const wallRing = safeInset(ring, 0.36)'), 'STC must separate main wall shaft via wallRing (0.36m inset)');
  // 2) SW chamfer videotron layers must step outward along +v (never buried inward along -v or 0.02m grazing!)
  assert.equal(stcBlock.includes('box(fSwCh, 0, -1.32'), false, 'Inward-buried SW chamfer videotron must remain fixed');
  assert.equal(stcBlock.includes('box(fSwCh, 0, -1.42'), false, 'Near-coplanar 2cm SW videotron display face must remain fixed');
  assert.ok(stcBlock.includes('box(fSwCh, 0, 1.28, 11.8'), 'SW chamfer videotron display face must project cleanly outward along +v');
});
