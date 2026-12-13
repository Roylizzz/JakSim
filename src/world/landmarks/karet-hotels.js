import * as THREE from 'three';
import { put3DText, put3DTextOnRing, mk3DChannelMat } from './text-3d.js';
import {
  buildFencedTennisCourt, buildRecessedOrganicPool, buildResortPoolDeckFurniture, buildBalineseResortPavilion,
  createArchPoolWaterMat, putRecessedFacadeRing, putMiteredBasePlinth, putMiteredParapetCrown,
} from './tectonic-grammar.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import {
  SHANGRI_LA as SL, AYANA as AY, KARET_ROADS, KARET_TREES, KARET_NO_TREE_RECTS,
  offsetPolyline, samplePolyline, roadEdgeRun, ayanaCanopyColumns, colonnadeSections,
} from './karet-hotels-plan.js';
import { HOTEL_SITES_CURATION } from './hotel-sites-plan.js';

/** Bespoke ownership for the Karet Tengsin hotel sites; evidence and positions live in karet-hotels-plan.js. */
export const KARET_HOTELS_CURATION = {
  /* Researched hotels outside Bundaran HI (hotel-sites.js); spread here so osm-buildings.js needs no new import. */
  ...HOTEL_SITES_CURATION,
  w506865791: { n: 'Shangri-La Jakarta', h: 115, st: 3, t: 'hotel', own: true, note: 'Shangri-La Jakarta (Kota BNI, Jl. Jend. Sudirman Kav. 1): white slab tower with a punched window grid, stepped crown with gold 3D SHANGRI-LA lettering facing Jl. RM Margono.' },
  w334982527: { n: 'Shangri-La Jakarta Podium', h: 11.4, st: 3, t: 'hotel', own: true, note: 'Shangri-La podium: lobby, ballroom and three tennis courts on the roof; lagoon pool garden to the south.' },
  w655780514: { n: 'AYANA Midplaza Jakarta', h: 155, st: 3, t: 'hotel', own: true, note: 'AYANA Midplaza Jakarta (Jl. Jend. Sudirman Kav. 10-11): three cream residential wings around a blue glass bay, copper-banded round porte-cochere, granite AYANA monument with fountain at the Sudirman corner.' },
  w655780517: { n: 'AYANA Midplaza Porte-Cochere', h: 8, st: 3, t: 'roof', own: true, note: 'Round porte-cochere with stacked copper bands over the hotel drive.' },
};

export function initKaretHotels(ctx) {
  const { LMK, LK, addDet, archSolidPBR, archGlassPBR, patch, rep, matLeafD, matLeafL, matCourtGreen, matTerra, w1PO } = ctx;
  const { frame, box, cyl, ext, edges, offR, safeInset, hollowParapet, tris, quad, dominantWallAngle } = LK;
  const hj = ctx.hj || ((x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); });

  const solid = (hex, key, rough = 0.6, metal = 0.04, scale = 0.38, wetK = 0.22) =>
    archSolidPBR(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal }), key, { scale, wetK });
  const M = {
    slWhite: solid(0xf0ede4, 'krSlWhite', 0.5, 0.04, 0.34, 0.18),
    slFrame: solid(0xd9d6cf, 'krSlFrame', 0.42, 0.18),
    slRoof: solid(0x8d9196, 'krSlRoof', 0.82, 0.02),
    wallMauve: solid(0x6c6570, 'krWallMauve', 0.78, 0.02, 0.44, 0.3),
    wallCap: solid(0x4f4a53, 'krWallCap', 0.7, 0.04),
    steel: solid(0x18191c, 'krSteel', 0.4, 0.55),
    granite: solid(0x242427, 'krGranite', 0.24, 0.1, 0.4, 0.12),
    masonry: solid(0xf4f2ec, 'krMasonry', 0.62, 0.02),
    canopyGreen: archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f6a3d, roughness: 0.38, metalness: 0.2, side: THREE.DoubleSide }), 'krCanopyGreen', { scale: 0.4, wetK: 0.3 }),
    kerbYel: solid(0xe2b81f, 'krKerbYel', 0.62),
    kerbBlk: solid(0x1d1d1f, 'krKerbBlk', 0.7),
    kerbWht: solid(0xeeeeea, 'krKerbWht', 0.62),
    paver: solid(0x9c5b49, 'krPaver', 0.86, 0.02, 0.5, 0.34),
    walkStone: solid(0xc2b7a3, 'krWalkStone', 0.84, 0.02, 0.5, 0.3),
    splitStone: solid(0xa7967c, 'krSplitStone', 0.9, 0.02, 0.6, 0.3),
    teak: solid(0x7b4f2e, 'krTeak', 0.66, 0.02),
    travertine: solid(0xdccfb4, 'krTravertine', 0.7, 0.02, 0.44, 0.28),
    poolTile: solid(0x2b8aa3, 'krPoolTile', 0.32, 0.04),
    cushion: solid(0xf3f0e8, 'krCushion', 0.9, 0.0),
    apron: solid(0x9a3d30, 'krCourtApron', 0.78, 0.02),
    lineW: solid(0xf6f6f2, 'krCourtLine', 0.6, 0.0),
    mesh: archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1f2a24, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.32, depthWrite: false }), 'krCourtMesh', { scale: 0.4 }),
    pot: solid(0xa4553a, 'krPot', 0.8, 0.02),
    redLeaf: solid(0x8e2632, 'krRedLeaf', 0.84, 0.0, 0.6, 0.2),
    pinkLeaf: solid(0xc45a7d, 'krPinkLeaf', 0.84, 0.0, 0.6, 0.2),
    ayCream: solid(0xe4d9c2, 'krAyCream', 0.56, 0.04),
    ayWhite: solid(0xf2efe7, 'krAyWhite', 0.5, 0.04),
    copper: solid(0xa8643a, 'krCopper', 0.36, 0.72, 0.4, 0.14),
    sandstone: solid(0xc9b38c, 'krSandstone', 0.82, 0.02, 0.5, 0.3),
    beigeWall: solid(0xd6cab1, 'krBeigeWall', 0.78, 0.02, 0.44, 0.3),
    flagRed: solid(0xc8102e, 'krFlagRed', 0.8, 0.0),
    slGlass: archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2c3a46, roughness: 0.06, metalness: 0.18, ...w1PO }), 'krSlGlass', { floorH: 3.38, bayW: 1.6, envBoost: 1.6, nightLit: 1.6, warmTint: true }),
    warmGlass: archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x3a3a30, roughness: 0.08, metalness: 0.12, ...w1PO }), 'krWarmGlass', { floorH: 3.2, bayW: 1.8, envBoost: 1.3, nightLit: 1.8, warmTint: true }),
    ayGlass: archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2f6f96, roughness: 0.05, metalness: 0.22, ...w1PO }), 'krAyGlass', { floorH: 3.8, bayW: 1.5, envBoost: 2.0, nightLit: 1.2 }),
    ayBalcGlass: archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x33424c, roughness: 0.07, metalness: 0.16, ...w1PO }), 'krAyBalcGlass', { floorH: 3.8, bayW: 2.0, envBoost: 1.5, nightLit: 1.5, warmTint: true }),
  };
  const gold = mk3DChannelMat(patch, rep, 'krGold', 0xd2a446, 'vec3(1.25, 0.95, 0.45)', { metalness: 0.78, roughness: 0.26, dayGlow: 0.05, nightGlow: 1.2 });
  const champagne = mk3DChannelMat(patch, rep, 'krChamp', 0xd9d0bb, 'vec3(1.1, 1.02, 0.88)', { metalness: 0.7, roughness: 0.3, dayGlow: 0.03, nightGlow: 0.9 });
  const poolWater = createArchPoolWaterMat(ctx);
  const leaves = [matLeafD, matLeafL];

  /* ---------- small geometry helpers ---------- */
  const UP = new THREE.Vector3(0, 1, 0);
  const rod = (a, b, r, seg = 6) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const g = new THREE.CylinderGeometry(r, r, L, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  };
  /* Local basis: X along the face (reading direction of put3DText), Y up, Z out of the face along (nx, nz). */
  const faceBasis = (nx, nz) => new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), UP, new THREE.Vector3(nx, 0, nz));
  const inRing = (p, rg) => {
    let c = false;
    for (let i = 0, j = rg.length - 1; i < rg.length; j = i++) {
      const [xi, zi] = rg[i], [xj, zj] = rg[j];
      if ((zi > p[1]) !== (zj > p[1]) && p[0] < (xj - xi) * (p[1] - zi) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  /* Sutherland-Hodgman clip of a ring against keep(p) >= 0, where keep is affine. */
  const clipHalf = (rg, keep) => {
    const out = [];
    for (let i = 0; i < rg.length; i++) {
      const a = rg[i], b = rg[(i + 1) % rg.length], ka = keep(a), kb = keep(b);
      if (ka >= 0) out.push(a);
      if ((ka >= 0) !== (kb >= 0)) { const t = ka / (ka - kb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out.filter((p, i) => Math.hypot(p[0] - out[(i + 1) % out.length][0], p[1] - out[(i + 1) % out.length][1]) > 0.05);
  };
  const localU = (fr, p) => (p[0] - fr.cx) * fr.u[0] + (p[1] - fr.cz) * fr.u[1];
  const clipU = (rg, fr, lo, hi) => clipHalf(clipHalf(rg, p => localU(fr, p) - lo), p => hi - localU(fr, p));
  /* Parapet only on the edges of a roof piece that face open air (not on the cut lines where a taller tier continues). */
  const exposedParapet = (piece, isCut, y0, h, mat, capMat, fid) => {
    for (const e of edges(piece, 0.4)) {
      if (isCut(e.a) && isCut(e.b)) continue;
      const mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
      const s = inRing([mid[0] + e.fr.v[0] * 0.3, mid[1] + e.fr.v[1] * 0.3], piece) ? 1 : -1;
      LMK.put(mat, box(e.fr, e.l / 2, s * 0.22, y0, e.l, h, 0.44), fid);
      LMK.put(capMat, box(e.fr, e.l / 2, s * 0.22, y0 + h, e.l + 0.1, 0.12, 0.58), fid);
    }
  };
  /* Keep only the points of a sampled run where its direction turns: straight boxes between them, posts hide the joints. */
  const corners = run => run.filter((p, i) => i === 0 || i === run.length - 1 || Math.abs(p[2] * run[i + 1][3] - p[3] * run[i + 1][2]) > 0.004);
  const segFrame = (a, b) => frame((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]));
  const alongRun = (run, step, fn) => {
    const pts = run.map(p => [p[0], p[1]]);
    samplePolyline(pts, step).forEach((p, i) => fn(p, i));
  };

  /** Masonry wall with pilasters and a steel palisade above (Shangri-La boundary, VERIFIED form). */
  const palisadeWall = (run, fid, { wallH = 2.4, thick = 0.3, fenceH = 1.2, razor = false, wallMat = M.wallMauve, capMat = M.wallCap, pitch = 0.2 } = {}) => {
    const cs = corners(run);
    for (let i = 0; i + 1 < cs.length; i++) {
      const a = cs[i], b = cs[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.3) continue;
      const f = segFrame(a, b);
      LMK.put(wallMat, box(f, 0, 0, -0.15, L, wallH + 0.15, thick), fid);
      LMK.put(capMat, box(f, 0, 0, wallH, L, 0.09, thick + 0.12), fid);
      if (fenceH > 0) {
        for (const y of [wallH + 0.16, wallH + fenceH - 0.06]) LMK.put(M.steel, box(f, 0, 0, y, L, 0.06, 0.05), fid);
        const n = Math.max(1, Math.round(L / pitch));
        for (let k = 0; k < n; k++) LMK.put(M.steel, box(f, -L / 2 + (k + 0.5) * L / n, 0, wallH + 0.09, 0.025, fenceH - 0.02, 0.025), fid);
      }
    }
    alongRun(run, 3.0, ([x, z, tx, tz]) => {
      const f = frame(x, z, Math.atan2(tz, tx));
      LMK.put(wallMat, box(f, 0, 0, -0.15, 0.5, wallH + 0.27, 0.48), fid);
      LMK.put(capMat, box(f, 0, 0, wallH + 0.12, 0.62, 0.1, 0.6), fid);
      if (fenceH > 0) LMK.put(M.steel, box(f, 0, 0, wallH + 0.22, 0.08, fenceH + 0.08, 0.08), fid);
    });
    if (razor) {
      const yR = wallH + fenceH + 0.32;
      alongRun(run, 0.55, ([x, z, tx, tz]) => {
        const g = new THREE.TorusGeometry(0.24, 0.012, 3, 10).rotateY(Math.atan2(tx, tz)).translate(x, yR, z);
        LMK.put(M.steel, g, fid);
      });
    }
  };
  /** Painted kerb blocks alternating two colours, 0.6 m per block (VERIFIED on the gate drive). */
  const stripedKerb = (pts, matA, matB, fid) => {
    alongRun(pts.map(p => [p[0], p[1], 0, 0]), 0.6, ([x, z, tx, tz], i) => {
      LMK.put(i % 2 ? matA : matB, box(frame(x, z, Math.atan2(tz, tx)), 0, 0, 0.05, 0.6, 0.22, 0.26), fid);
    });
  };
  /** Clipped hedge: blocks along a run with seeded height steps, two greens. */
  const hedge = (run, h, w, fid) => {
    alongRun(run, 1.6, ([x, z, tx, tz]) => {
      const k = hj(x * 0.31, z * 0.27);
      LMK.put(leaves[k < 0.5 ? 0 : 1], box(frame(x, z, Math.atan2(tz, tx)), 0, 0, 0.05, 1.66, h * (0.86 + 0.24 * k), w), fid);
    });
  };
  /** Terracotta pot with a clump of areca stems and drooping frond blades (no lollipop crowns). */
  const pottedPalm = (x, z, fid, s = 1) => {
    const prof = [[0, 0], [0.26, 0], [0.3, 0.06], [0.38, 0.62], [0.42, 0.66], [0.4, 0.72], [0.34, 0.7], [0, 0.7]].map(([r, y]) => new THREE.Vector2(r * s, y * s));
    LMK.put(M.pot, new THREE.LatheGeometry(prof, 12).translate(x, 0.04, z), fid);
    const pts = [];
    for (let k = 0; k < 4; k++) {
      const a0 = hj(x + k, z) * Math.PI * 2, lean = 0.12 + 0.1 * k;
      const top = [x + Math.cos(a0) * lean, 0.7 * s + 1.3 + 0.25 * k, z + Math.sin(a0) * lean];
      LMK.put(matLeafD, rod([x + Math.cos(a0) * 0.06, 0.6 * s, z + Math.sin(a0) * 0.06], top, 0.025, 4), fid);
      for (let j = 0; j < 5; j++) {
        const a = a0 + j * 1.26, L = 0.9 + 0.2 * hj(j, k);
        const tip = [top[0] + Math.cos(a) * L, top[1] - 0.45, top[2] + Math.sin(a) * L];
        const side = [-Math.sin(a) * 0.14, Math.cos(a) * 0.14];
        const mid = [top[0] + Math.cos(a) * L * 0.5, top[1] + 0.06, top[2] + Math.sin(a) * L * 0.5];
        pts.push(top, [mid[0] + side[0], mid[1], mid[2] + side[1]], tip, top, tip, [mid[0] - side[0], mid[1], mid[2] - side[1]]);
      }
    }
    LMK.put(matLeafL, tris(pts, true), fid);
  };

  /* ================= SHANGRI-LA JAKARTA ================= */
  addDet('w334982527', ({ fid, ring }) => {
    const H = SL.podiumH;
    putMiteredBasePlinth(LMK, LK, { plinth: M.splitStone, coping: M.slWhite }, ring, 0, 0.7, fid, { outBot: 0.2, outTop: 0.08 });
    putRecessedFacadeRing(LMK, LK, { wall: M.slWhite, glass: M.warmGlass, slab: M.slWhite, winFrame: M.slFrame }, ring, 0, 0, 0.7, H, fid,
      { floorH: 5.35, bayW: 4.6, recess: 0.6, spandrelH: 1.5, pierW: 0.9, cornerPierW: 1.2, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.slWhite, coping: M.slFrame, roof: M.slRoof }, ring, H, 1.0, fid, { wallThick: 0.45, corniceOut: 0.32 });

    /* Roof: three fenced tennis courts (SAT) and the checkerboard lawn on the south-west wing (SAT). */
    const a = Math.atan2(9.5, 37), C = SL.courts, cf = frame(C.cx, C.cz, a);
    for (let i = 0; i < C.n; i++) {
      buildFencedTennisCourt(LMK, LK, cf, H, { u: (i - (C.n - 1) / 2) * C.pitch, v: 0, apronW: C.apronW, apronL: C.apronL, fenceH: 3.4, withLights: i !== 1 },
        { apron: M.apron, court: matCourtGreen, line: M.lineW, post: M.steel, mesh: M.mesh, light: M.lineW, wood: M.teak }, fid);
    }
    const Lw = SL.checkerLawn, lf = frame(Lw.cx, Lw.cz, a), t = Lw.size / Lw.tiles;
    for (let i = 0; i < Lw.tiles; i++) for (let j = 0; j < Lw.tiles; j++) {
      LMK.put((i + j) % 2 ? matCourtGreen : matLeafL, box(lf, (i - (Lw.tiles - 1) / 2) * t, (j - (Lw.tiles - 1) / 2) * t, H - 0.05, t, 0.2 + ((i + j) % 2) * 0.03, t), fid);
    }
    for (const s of [-1, 1]) {
      LMK.put(M.travertine, box(lf, 0, s * (Lw.size / 2 + 0.15), H - 0.05, Lw.size + 0.6, 0.34, 0.3), fid);
      LMK.put(M.travertine, box(lf, s * (Lw.size / 2 + 0.15), 0, H - 0.05, 0.3, 0.34, Lw.size), fid);
    }

    /* ---- North gate on Jl. RM Margono (SV May 2025) ---- */
    const G = SL.gate, ga = Math.atan2(17, 75);
    const laneIn = KARET_ROADS[G.laneIds[0]].pts, laneOut = KARET_ROADS[G.laneIds[1]].pts;
    const zCut = (pts, z0, z1) => samplePolyline(pts, 0.5).filter(p => p[1] >= z0 && p[1] <= z1).map(p => [p[0], p[1]]);
    /* Raised median between the lanes: black-white kerb (VERIFIED), pavers on top. */
    const medW = zCut(offsetPolyline(laneIn, 1.95), 2059.5, G.lineZ - 0.4), medE = zCut(offsetPolyline(laneOut, 1.95), 2059.5, G.lineZ - 0.4);
    if (medW.length > 2 && medE.length > 2) {
      const isl = [...medW, ...medE];
      LMK.put(M.paver, ext([isl], -0.1, 0.2), fid);
      stripedKerb(medW, M.kerbBlk, M.kerbWht, fid);
      stripedKerb(medE, M.kerbBlk, M.kerbWht, fid);
      stripedKerb([medW[medW.length - 1], medE[0]], M.kerbBlk, M.kerbWht, fid);
    }
    stripedKerb(zCut(offsetPolyline(laneIn, -1.95), 2058.5, G.lineZ), M.kerbBlk, M.kerbYel, fid);
    stripedKerb(zCut(offsetPolyline(laneOut, -1.95), 2056.5, G.lineZ), M.kerbBlk, M.kerbYel, fid);

    /* Masonry gate posts and sliding steel leaves parked open along the fence line. */
    const gf = frame(G.postsX[1], G.lineZ, ga);
    for (const x of G.postsX) {
      const pf = frame(x, G.lineZ, ga);
      LMK.put(M.masonry, box(pf, 0, 0, -0.15, 0.9, 2.75, 0.9), fid);
      LMK.put(M.slFrame, box(pf, 0, 0, 2.6, 1.08, 0.16, 1.08), fid);
      LMK.put(M.slFrame, box(pf, 0, 0, 2.76, 0.7, 0.12, 0.7), fid);
    }
    const leaf = (u0, dir) => {
      const L = 3.6, uc = u0 + dir * (L / 2 + 0.5);
      for (const y of [0.12, 1.02, 2.0]) LMK.put(M.steel, box(gf, uc, 0.75, y, L, 0.08, 0.07), fid);
      for (const s of [-1, 1]) LMK.put(M.steel, box(gf, uc + s * L / 2, 0.75, 0.05, 0.09, 2.03, 0.09), fid);
      for (let k = 1; k < 28; k++) LMK.put(M.steel, box(gf, uc - L / 2 + k * L / 28, 0.75, 0.12, 0.022, 1.9, 0.022), fid);
      for (const s of [-1, 1]) LMK.put(M.steel, cyl(...gf.P(uc + s * L * 0.4, 0.75), 0.0, 0.12, 0.07, 0.07, 6), fid);
    };
    leaf(G.postsX[0] - G.postsX[1], -1);
    leaf(G.postsX[2] - G.postsX[1], 1);
    /* Barrier arms across both lanes from the median post (red and white segments). */
    for (const dir of [-1, 1]) {
      LMK.put(M.masonry, box(gf, dir * 0.85, -1.4, 0.2, 0.4, 1.0, 0.4), fid);
      for (let k = 0; k < 11; k++) LMK.put(k % 2 ? M.lineW : M.flagRed, box(gf, dir * (1.3 + k * 0.5), -1.4, 1.02, 0.5, 0.09, 0.09), fid);
    }
    /* Guard booth on the median (white walls, glazed band, flat roof with overhang). */
    const bf = frame(G.booth.cx, G.booth.cz, ga);
    LMK.put(M.masonry, box(bf, 0, 0, 0.2, 2.0, 0.95, 2.2), fid);
    LMK.put(M.warmGlass, box(bf, 0, 0, 1.15, 1.8, 1.15, 2.0), fid);
    for (const su of [-1, 1]) for (const sv of [-1, 1]) LMK.put(M.masonry, box(bf, su * 0.92, sv * 1.02, 1.15, 0.16, 1.15, 0.16), fid);
    LMK.put(M.slWhite, box(bf, 0, 0, 2.3, 2.6, 0.22, 2.8), fid);
    /* Green barrel canopy over the out lane (VERIFIED), columns on the median and the east verge. */
    const c0 = [-902, 2060], c1 = [-904, 2068.5], cfn = frame((c0[0] + c1[0]) / 2, (c0[1] + c1[1]) / 2, Math.atan2(c1[1] - c0[1], c1[0] - c0[0]));
    const half = 4.2, span = 3.3, yS = 4.5, rise = 1.1, NS = 12;
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      const [px, pz] = cfn.P(su * (half - 0.4), sv * span);
      LMK.put(M.steel, cyl(px, pz, -0.15, yS + 0.15, 0.13, 0.13, 8), fid);
      LMK.put(M.masonry, cyl(px, pz, -0.15, 0.6, 0.26, 0.26, 8), fid);
    }
    const arcY = s => yS + rise * Math.sqrt(Math.max(0, 1 - (s / (span + 0.25)) ** 2));
    const shell = [];
    for (let k = 0; k < NS; k++) {
      const v0 = -span - 0.25 + (k / NS) * 2 * (span + 0.25), v1 = -span - 0.25 + ((k + 1) / NS) * 2 * (span + 0.25);
      shell.push(...quad(cfn.P3(-half, v0, arcY(v0)), cfn.P3(half, v0, arcY(v0)), cfn.P3(half, v1, arcY(v1)), cfn.P3(-half, v1, arcY(v1))));
      for (const u of [-half, 0, half]) LMK.put(M.steel, rod(cfn.P3(u, v0, arcY(v0) - 0.06), cfn.P3(u, v1, arcY(v1) - 0.06), 0.05, 5), fid);
    }
    LMK.put(M.canopyGreen, tris(shell, true), fid);
    for (const sv of [-1, 1]) LMK.put(M.steel, box(cfn, 0, sv * span, yS - 0.25, 2 * half, 0.25, 0.2), fid);

    /* Dark stone name wall with gold 3D letters and a square emblem (VERIFIED), west of the drive. */
    const NW = G.nameWall, nf = frame(NW.cx, NW.cz, ga), nx = -nf.v[0], nz = -nf.v[1];
    LMK.put(M.granite, box(nf, 0, 0, -0.15, NW.w + 0.5, 0.45, 1.3), fid);
    LMK.put(M.granite, box(nf, 0, 0.1, 0.3, NW.w, NW.h - 0.3, 0.8), fid);
    LMK.put(M.slFrame, box(nf, 0, 0.1, NW.h, NW.w + 0.1, 0.08, 0.9), fid);
    const textH = 0.46, fx = NW.cx + nx * 0.3, fz = NW.cz + nz * 0.3;
    const tw = put3DText(LMK, gold, NW.text, fx + nf.u[0] * -0.45, 1.05, fz + nf.u[1] * -0.45, nx, nz, textH, 0.06, fid, 0.16, 0.04);
    shangriEmblem(fx + nf.u[0] * (tw / 2 + 0.2), 0.98, fz + nf.u[1] * (tw / 2 + 0.2), nx, nz, 0.62, 0.06, fid);
    hedge([[NW.cx - nf.u[0] * 3 + nx * 1.1, NW.cz - nf.u[1] * 3 + nz * 1.1], [NW.cx + nf.u[0] * 3 + nx * 1.1, NW.cz + nf.u[1] * 3 + nz * 1.1]], 0.5, 0.7, fid);

    /* Frontage: low wall, palisade and hedge (VERIFIED); potted palms along the outer kerbs of the drive. */
    const F = G.fence, fr = roadEdgeRun(F.roadId, F.offset, 0, F.x[0], F.x[1], 2);
    palisadeWall(fr, fid, { wallH: 0.6, thick: 0.34, fenceH: 1.55, wallMat: M.wallCap, capMat: M.slFrame, pitch: 0.18 });
    hedge(roadEdgeRun(F.roadId, F.offset + 1.0, 0, F.x[0] + 1, F.x[1] - 1, 2), 1.05, 0.9, fid);
    const canopyCols = [-1, 1].flatMap(su => [-1, 1].map(sv => cfn.P(su * (half - 0.4), sv * span)));
    for (const [pts, z0] of [[offsetPolyline(laneIn, -2.7), 2059], [offsetPolyline(laneOut, -2.7), 2058]]) {
      for (const p of samplePolyline(pts, 3.4).filter(q => q[1] >= z0 && q[1] <= G.lineZ - 1.2)) {
        if (canopyCols.every(c => Math.hypot(c[0] - p[0], c[1] - p[1]) > 1.4)) pottedPalm(p[0], p[1], fid);
      }
    }

    /* ---- Boundary walls with tactile strip and bollards on the public sidewalk (SV May 2025) ---- */
    const W = SL.westWall, S = SL.southWall;
    palisadeWall(roadEdgeRun(W.roadId, W.offset, 1, W.z[0], W.z[1], 2), fid);
    palisadeWall(roadEdgeRun(S.roadId, S.offset, 0, S.x[0], S.x[1], 2), fid, { razor: S.razor });
    for (const [id, axis, lo, hi] of [[W.roadId, 1, W.z[0], W.z[1]], [S.roadId, 0, S.x[0], S.x[1]]]) {
      const cs = corners(roadEdgeRun(id, SL.tactile.offset, axis, lo, hi, 2));
      for (let i = 0; i + 1 < cs.length; i++) {
        const L = Math.hypot(cs[i + 1][0] - cs[i][0], cs[i + 1][1] - cs[i][1]);
        if (L > 0.3) LMK.put(M.kerbYel, box(segFrame(cs[i], cs[i + 1]), 0, 0, 0.2, L, 0.075, 0.3), fid);
      }
    }
    alongRun(roadEdgeRun(W.roadId, KARET_ROADS[W.roadId].w / 2 + 0.45, 1, W.z[0] + 2, W.z[1] - 2, 2), 6.0, ([x, z]) => {
      LMK.put(M.steel, cyl(x, z, 0.1, 0.9, 0.1, 0.09, 8), fid);
      LMK.put(M.steel, cyl(x, z, 1.0, 0.06, 0.11, 0.06, 8), fid);
    });

    /* ---- South garden: lagoon pool, deck, loungers, pavilion and pergola (SAT) ---- */
    /* Coping tops out at 0.24, two centimetres proud of the 0.22 deck, so the two never share a plane. */
    const P = SL.pool, yDeck = 0.22;
    const poolRing = buildRecessedOrganicPool(LMK, LK, P.ctrl, 0.0, { samples: 60, copingW: 0.8, copingH: 0.24, basinDepth: 0.9 },
      { coping: M.travertine, copingLight: M.lineW, basin: M.poolTile, water: poolWater, soil: matLeafD, wood: M.teak, dark: M.steel }, fid);
    if (poolRing) {
      const hull = convexHull(poolRing), deckOuter = offR(hull, P.deckOut + 0.9) || hull;
      LMK.put(M.walkStone, ext([deckOuter, (offR(poolRing, 0.7) || poolRing).slice().reverse()], -0.12, yDeck), fid);
      const busy = [[SL.pavilion.cx, SL.pavilion.cz, 7], [SL.pergola.cx, SL.pergola.cz, 5]];
      const ring2 = offR(hull, 2.5) || hull;
      samplePolyline([...ring2, ring2[0]], 8.5).forEach(([x, z]) => {
        if (busy.some(([bx, bz, r]) => Math.hypot(x - bx, z - bz) < r) || inRing([x, z], poolRing)) return;
        let best = null;
        for (const q of poolRing) { const d = Math.hypot(q[0] - x, q[1] - z); if (!best || d < best.d) best = { d, q }; }
        const nx2 = (best.q[0] - x) / best.d, nz2 = (best.q[1] - z) / best.d;
        buildResortPoolDeckFurniture(LMK, LK, frame(x, z, Math.atan2(-nx2, nz2)), { kind: 'loungerPair', yDeck },
          { wood: M.teak, cushion: M.cushion, stone: M.travertine, canopy: M.cushion, dark: M.steel }, fid);
      });
    }
    const a2 = Math.atan2(9.5, 37);
    buildBalineseResortPavilion(LMK, LK, frame(SL.pavilion.cx, SL.pavilion.cz, a2), 0.15,
      { w: SL.pavilion.w, d: SL.pavilion.d, wallH: 3.2, roofH: 2.6, eaveOver: 1.1 },
      { plinth: M.splitStone, glass: M.warmGlass, wood: M.teak, tile: matTerra, ridge: M.wallCap }, fid);
    buildResortPoolDeckFurniture(LMK, LK, frame(SL.pergola.cx, SL.pergola.cz, a2),
      { kind: 'pergola', yDeck, w: SL.pergola.w, d: SL.pergola.d, h: 2.9 }, { wood: M.teak, stone: M.splitStone }, fid);

    /* ---- East garden colonnade along the D-shaped drive (SV Apr 2015) ---- */
    const sec = colonnadeSections(), yE = 2.95, yR = 4.25, over = 0.7;
    const eave = (s, side) => { const p = side ? s.outer : s.inner, o = side ? s.inner : s.outer, d = Math.hypot(p[0] - o[0], p[1] - o[1]);
      return [p[0] + (p[0] - o[0]) / d * over, yE, p[1] + (p[1] - o[1]) / d * over]; };
    const roof = [], ceil = [];
    for (let i = 0; i < sec.length; i++) {
      const s = sec[i];
      LMK.put(M.splitStone, box(frame(s.outer[0], s.outer[1], Math.atan2(s.t[1], s.t[0])), 0, 0, -0.15, 0.62, yE - 0.1, 0.62), fid);
      LMK.put(M.splitStone, box(frame(s.inner[0], s.inner[1], Math.atan2(s.t[1], s.t[0])), 0, 0, -0.15, 0.5, 0.75, 0.5), fid);
      LMK.put(M.teak, cyl(s.inner[0], s.inner[1], 0.6, yE - 0.7, 0.13, 0.13, 8), fid);
      if (i + 1 < sec.length) {
        const n = sec[i + 1], fo = segFrame(s.outer, n.outer), Lo = Math.hypot(n.outer[0] - s.outer[0], n.outer[1] - s.outer[1]);
        LMK.put(M.splitStone, box(fo, 0, 0, -0.15, Lo, 1.05, 0.32), fid);
        LMK.put(M.travertine, box(fo, 0, 0, 0.9, Lo + 0.05, 0.08, 0.44), fid);
        for (const side of ['inner', 'outer']) {
          const fb = segFrame(s[side], n[side]), Lb = Math.hypot(n[side][0] - s[side][0], n[side][1] - s[side][1]);
          LMK.put(M.teak, box(fb, 0, 0, yE - 0.3, Lb + 0.3, 0.3, 0.2), fid);
        }
        LMK.put(M.paver, ext([[s.inner, n.inner, n.outer, s.outer]], -0.1, 0.24), fid);
        const r0 = [s.mid[0], yR, s.mid[1]], r1 = [n.mid[0], yR, n.mid[1]];
        roof.push(...quad(eave(s, 0), eave(n, 0), r1, r0), ...quad(r0, r1, eave(n, 1), eave(s, 1)));
        const yc = yE - 0.05;
        ceil.push(...quad([s.inner[0], yc, s.inner[1]], [n.inner[0], yc, n.inner[1]], [n.outer[0], yc, n.outer[1]], [s.outer[0], yc, s.outer[1]]));
        LMK.put(M.teak, rod(r0, r1, 0.09, 5), fid);
      }
    }
    for (const s of [sec[0], sec[sec.length - 1]]) roof.push(eave(s, 0), eave(s, 1), [s.mid[0], yR, s.mid[1]]);
    LMK.put(matTerra, tris(roof, true), fid);
    LMK.put(M.teak, tris(ceil, true), fid);
  });

  addDet('w506865791', ({ fid, ring }) => {
    const H = SL.towerH, fh = SL.floorH, y0 = SL.podiumH;
    let a = dominantWallAngle(ring);
    const span = ang => { const u = [Math.cos(ang), Math.sin(ang)]; let lo = 1e9, hi = -1e9; for (const p of ring) { const d = p[0] * u[0] + p[1] * u[1]; lo = Math.min(lo, d); hi = Math.max(hi, d); } return hi - lo; };
    if (span(a + Math.PI / 2) > span(a)) a += Math.PI / 2;
    if (Math.cos(a) < 0) a += Math.PI;
    let f = frame(0, 0, a), u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const p of ring) { const u = localU(f, p), v = p[0] * f.v[0] + p[1] * f.v[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    f = frame(f.u[0] * cu + f.v[0] * cv, f.u[1] * cu + f.v[1] * cv, a);
    const hl = (u1 - u0) / 2, uA = hl * 0.74, uB = hl * 0.38;
    /* Body 25 storeys, a two-storey shoulder, then the central bay to the crown band. */
    const yB = y0 + 25 * fh, yA = yB + 2 * fh, yC = H - 4.8;
    const tierA = clipU(ring, f, -uA, uA), tierB = clipU(ring, f, -uB, uB);
    const mats = { wall: M.slWhite, glass: M.slGlass, slab: M.slWhite, winFrame: M.slFrame };
    /* Punched grid: deep white spandrels and piers, windows recessed 0.55 m with light frames (SV May 2025). */
    const grid = { floorH: fh, bayW: 3.3, recess: 0.55, spandrelH: 1.3, pierW: 1.15, cornerPierW: 1.5, openingMode: 'framed', minEdge: 3.2 };
    putRecessedFacadeRing(LMK, LK, mats, ring, 0, 0, y0, yB, fid, grid);
    putRecessedFacadeRing(LMK, LK, mats, tierA, 0, 0, yB, yA, fid, grid);
    putRecessedFacadeRing(LMK, LK, mats, tierB, 0, 0, yA, yC, fid, grid);
    LMK.put(M.slWhite, ext([tierB], yC, H), fid);
    const cutAt = c => p => Math.abs(Math.abs(localU(f, p)) - c) < 0.06;
    for (const [lo, hi, yTop, cut] of [[-hl - 1, -uA, yB, uA], [uA, hl + 1, yB, uA], [-uA, -uB, yA, uB], [uB, uA, yA, uB]]) {
      const piece = clipU(ring, f, lo, hi);
      if (piece.length < 3) continue;
      const mem = safeInset(piece, 0.3);
      if (mem && mem.length >= 3) LMK.put(M.slRoof, ext([mem], yTop - 0.5, yTop - 0.06), fid);
      exposedParapet(piece, cutAt(cut), yTop, 1.05, M.slWhite, M.slFrame, fid);
    }
    LMK.put(M.slWhite, hollowParapet(tierB, H, H + 1.1, 0, 0.45), fid);
    LMK.put(M.slFrame, hollowParapet(tierB, H + 1.1, H + 1.22, 0.06, 0.58), fid);
    /* Helipad on the top roof (SAT): raised deck on a steel frame, yellow ring and H in white. */
    const [hx, hz] = f.P(0, 0);
    LMK.put(M.steel, cyl(hx, hz, H - 0.1, 1.2, 5.6, 5.6, 24), fid);
    LMK.put(M.slRoof, cyl(hx, hz, H + 1.1, 0.24, 6.6, 6.6, 32), fid);
    LMK.put(M.kerbYel, cyl(hx, hz, H + 1.34, 0.03, 6.1, 6.1, 32), fid);
    LMK.put(M.slRoof, cyl(hx, hz, H + 1.36, 0.03, 5.7, 5.7, 32), fid);
    for (const s of [-1, 1]) LMK.put(M.lineW, box(f, s * 1.3, 0, H + 1.38, 0.55, 0.03, 4.2), fid);
    LMK.put(M.lineW, box(f, 0, 0, H + 1.38, 2.2, 0.03, 0.55), fid);
    /* Gold 3D SHANGRI-LA with emblem on the north face of the crown (VERIFIED SV May 2025, heading 192). The central bay's
       longest north edge is ~17 m, so letters clamp to ~1.3 m and maxFrac 0.66 keeps the emblem on the same face. */
    const sign = put3DTextOnRing(LMK, edges, gold, SL.crownSign.text, tierB, f.cx, f.cz, -f.v[0], -f.v[1], yC + 0.85,
      SL.crownSign.charH, 0.34, fid, { minL: 8, maxFrac: 0.66, wallOff: 0.02, embed: 0.16 });
    if (sign) {
      const xa = [sign.oz, -sign.ox];
      const off = sign.wOut / 2 + sign.hEff * 0.95;
      shangriEmblem(sign.wx - xa[0] * off, yC + 0.85 - sign.hEff * 0.18, sign.wz - xa[1] * off, sign.ox, sign.oz, sign.hEff * 1.36, 0.3, fid);
    }
  });

  /** Square gold emblem: frame plus mountain peaks over their reflection (simplified reading of the brand mark). */
  function shangriEmblem(wx, y0, wz, nx, nz, size, depth, fid) {
    const sq = (a, b) => [new THREE.Vector2(a, a), new THREE.Vector2(b, a), new THREE.Vector2(b, b), new THREE.Vector2(a, b)];
    const frameShape = new THREE.Shape(sq(0, 1));
    frameShape.holes.push(new THREE.Path(sq(0.1, 0.9).reverse()));
    const peaks = new THREE.Shape([[0.18, 0.5], [0.36, 0.8], [0.5, 0.6], [0.64, 0.84], [0.82, 0.5], [0.64, 0.16], [0.5, 0.4], [0.36, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)));
    const m = faceBasis(nx, nz);
    for (const sh of [frameShape, peaks]) {
      const g = new THREE.ExtrudeGeometry(sh, { depth: depth + 0.12, bevelEnabled: false, curveSegments: 1 });
      g.translate(-0.5, 0, 0).scale(size, size, 1).translate(0, 0, -0.12).applyMatrix4(m).translate(wx, y0, wz);
      LMK.put(gold, g, fid);
    }
  }

  /* ================= AYANA MIDPLAZA ================= */
  for (const id of AY.partIds) ctx.LMSKIP?.add(id);
  addDet('w655780514', ({ fid, ring }) => {
    const H = AY.h, yP = AY.podiumH;
    const partRec = ctx.REC?.p?.find(p => p.id === AY.partIds[0]);
    const part = partRec ? ctx.orient(partRec.r.map(ctx.pts2))[0] : null;
    /* Podium: framed banquet storeys with copper eave bands (VERIFIED SV north road, heading 170). */
    putMiteredBasePlinth(LMK, LK, { plinth: M.sandstone, coping: M.ayWhite }, ring, 0, 0.8, fid, { outBot: 0.2, outTop: 0.08 });
    putRecessedFacadeRing(LMK, LK, { wall: M.ayWhite, glass: M.warmGlass, slab: M.ayWhite, winFrame: M.ayCream }, ring, 0, 0, 0.8, yP - 0.55, fid,
      { floorH: 5.2, bayW: 4.2, recess: 0.7, spandrelH: 1.6, pierW: 0.9, openingMode: 'framed' });
    const inner = safeInset(ring, 0.35);
    for (const y of [10.6, yP - 0.55]) {
      const outer = offR(ring, y > 11 ? 1.1 : 0.7);
      if (outer && inner) LMK.put(M.copper, ext([outer, inner.slice().reverse()], y, y + 0.55), fid);
    }
    const mem = safeInset(ring, 0.5);
    if (mem) LMK.put(M.slRoof, ext([mem], yP - 0.6, yP - 0.06), fid);

    /* Wings on the 155 m part: loggias with glass rails, cream piers (SV May 2025). */
    const wings = part || safeInset(ring, 6);
    putRecessedFacadeRing(LMK, LK, { wall: M.ayCream, glass: M.ayBalcGlass, slab: M.ayWhite, rail: M.steel }, wings, 0, 0, yP, H - 7, fid,
      { floorH: 3.8, bayW: 4.0, recess: 1.1, spandrelH: 1.0, pierW: 0.7, cornerPierW: 1.3, openingMode: 'loggia', minEdge: 4 });
    LMK.put(M.ayWhite, ext([wings], H - 7, H - 1.0), fid);
    LMK.put(M.ayWhite, hollowParapet(wings, H - 1.0, H + 0.4, 0, 0.5), fid);
    LMK.put(M.copper, hollowParapet(wings, H - 7.2, H - 6.7, 0.35, 0.8), fid);

    /* Blue glass bay in the north-east quadrant between the wings (VERIFIED SV + SAT): vertical fins and floor transoms. */
    const bay = clipHalf(clipHalf(ring, p => p[0] - AY.glassBay.minX), p => AY.glassBay.maxZ - p[1]);
    if (bay.length >= 3) {
      const yTop = H - 3;
      LMK.put(M.ayGlass, ext([bay], yP, yTop), fid);
      const cut = p => Math.abs(p[0] - AY.glassBay.minX) < 0.06 || Math.abs(p[1] - AY.glassBay.maxZ) < 0.06;
      for (const e of edges(bay, 0.5)) {
        if (cut(e.a) && cut(e.b)) continue;
        const mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], s = inRing([mid[0] + e.fr.v[0] * 0.3, mid[1] + e.fr.v[1] * 0.3], bay) ? -1 : 1;
        const n = Math.max(1, Math.round(e.l / 1.5));
        for (let k = 0; k <= n; k++) LMK.put(M.ayWhite, box(e.fr, k * e.l / n, s * 0.14, yP, 0.12, yTop - yP, 0.3), fid);
      }
      for (let y = yP + 3.8; y < yTop - 1; y += 3.8) LMK.put(M.ayWhite, hollowParapet(bay, y, y + 0.16, 0.12, 0.3), fid);
      LMK.put(M.ayWhite, ext([bay], yTop, yTop + 0.45), fid);
      const bc = bay.reduce((s, p) => [s[0] + p[0] / bay.length, s[1] + p[1] / bay.length], [0, 0]);
      for (const p of bay.filter((_, i) => i % 2 === 0)) if (!cut(p)) LMK.put(M.ayWhite, rod([bc[0], yTop + 1.6, bc[1]], [p[0], yTop + 0.45, p[1]], 0.12, 5), fid);
    }
    /* Antenna mast over the wings (VERIFIED SV crown). */
    const wc = wings.reduce((s, p) => [s[0] + p[0] / wings.length, s[1] + p[1] / wings.length], [0, 0]);
    LMK.put(M.steel, cyl(wc[0], wc[1], H - 1.0, 17, 0.5, 0.14, 8), fid);
    for (const y of [H + 4, H + 9]) LMK.put(M.steel, cyl(wc[0], wc[1], y, 0.18, 1.1, 1.1, 10), fid);

    /* ---- Forecourt monument at the Sudirman corner (VERIFIED SV May 2025) ---- */
    const Mo = AY.monument, n3 = [Mo.nx, Mo.nz], t3 = [-Mo.nz, Mo.nx];
    const mb = faceBasis(Mo.nx, Mo.nz), w2 = Mo.w / 2, sag = 0.55, R = (w2 * w2 + sag * sag) / (2 * sag);
    const arch = new THREE.Shape();
    arch.moveTo(-w2, 0); arch.lineTo(w2, 0); arch.lineTo(w2, Mo.h - sag);
    for (let k = 1; k <= 16; k++) { const x = w2 - (k / 16) * Mo.w; arch.lineTo(x, Mo.h - R + Math.sqrt(R * R - x * x)); }
    const xa = [Mo.nz, -Mo.nx];
    const wallG = new THREE.ExtrudeGeometry(arch, { depth: 0.85, bevelEnabled: false, curveSegments: 1 });
    wallG.translate(0, 0, -0.85).applyMatrix4(mb).translate(Mo.cx, 0.25, Mo.cz);
    LMK.put(M.granite, wallG, fid);
    LMK.put(M.granite, box(frame(Mo.cx - n3[0] * 0.42, Mo.cz - n3[1] * 0.42, Math.atan2(xa[1], xa[0])), 0, 0, -0.15, Mo.w + 0.5, 0.42, 1.4), fid);
    const fx = Mo.cx + n3[0] * 0.01, fz = Mo.cz + n3[1] * 0.01;
    const tw = put3DText(LMK, champagne, 'AYANA', fx + xa[0] * 0.35, 1.5, fz + xa[1] * 0.35, Mo.nx, Mo.nz, 0.52, 0.05, fid, 0.3, 0.03);
    put3DText(LMK, champagne, 'MIDPLAZA JAKARTA', fx + xa[0] * 0.35, 1.18, fz + xa[1] * 0.35, Mo.nx, Mo.nz, 0.17, 0.03, fid, 0.3, 0.03);
    const ex = fx + xa[0] * (0.35 - tw / 2 - 0.62), ez = fz + xa[1] * (0.35 - tw / 2 - 0.62);
    LMK.put(champagne, new THREE.CylinderGeometry(0.46, 0.46, 0.08, 28).rotateX(Math.PI / 2).translate(0, 0, 0.02).applyMatrix4(mb).translate(ex, 1.66, ez), fid);
    LMK.put(M.granite, new THREE.TorusGeometry(0.3, 0.035, 6, 24).translate(0, 0, 0.07).applyMatrix4(mb).translate(ex, 1.66, ez), fid);
    /* Tiered bowl fountain in a round basin half-sunk into the wall, red and pink groundcover bed around it. */
    const pcx = Mo.cx + n3[0] * 1.3, pcz = Mo.cz + n3[1] * 1.3, pr = Mo.poolR;
    const rim = [[pr - 0.22, 0.32], [pr - 0.22, 0.56], [pr, 0.56], [pr, 0.0]].map(([r, y]) => new THREE.Vector2(r, y));
    LMK.put(M.granite, new THREE.LatheGeometry(rim, 32).translate(pcx, 0.0, pcz), fid);
    LMK.put(poolWater, cyl(pcx, pcz, 0.2, 0.24, pr - 0.2, pr - 0.2, 28), fid);
    const bowl = [[0.1, 0], [0.12, 0.62], [0.72, 0.74], [0.78, 0.82], [0.7, 0.84], [0.12, 0.76], [0.08, 1.1], [0.36, 1.18], [0.4, 1.24], [0.3, 1.25], [0.05, 1.2], [0, 1.2]];
    LMK.put(M.granite, new THREE.LatheGeometry(bowl.map(([r, y]) => new THREE.Vector2(r, y)), 20).translate(pcx, 0.3, pcz), fid);
    LMK.put(poolWater, cyl(pcx, pcz, 1.5, 0.42, 0.05, 0.02, 6), fid);
    LMK.put(M.redLeaf, cyl(pcx, pcz, -0.1, 0.36, Mo.bedR, Mo.bedR, 28), fid);
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2, r = pr + 0.5 + hj(k, 3.1) * (Mo.bedR - pr - 0.9);
      const g = new THREE.SphereGeometry(0.42, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1).translate(pcx + Math.cos(a) * r, 0.24, pcz + Math.sin(a) * r);
      LMK.put(k % 3 ? M.redLeaf : M.pinkLeaf, g, fid);
    }
    /* Black bollards along the kerb of the slow lane in front of the corner (VERIFIED SV heading 205). */
    alongRun(roadEdgeRun('w48036296', -(KARET_ROADS.w48036296.w / 2 + 0.5), 1, 2774, 2792, 1), 1.6, ([bx, bz]) => {
      LMK.put(M.steel, cyl(bx, bz, 0.1, 0.85, 0.11, 0.1, 10), fid);
      LMK.put(M.steel, cyl(bx, bz, 0.95, 0.07, 0.12, 0.05, 10), fid);
    });
    /* Six flagpoles behind the monument; the red-and-white one is VERIFIED, the others plain white (UNKNOWN designs). */
    const Fl = AY.flags;
    for (let k = 0; k < Fl.n; k++) {
      const s = -Fl.half + (k / (Fl.n - 1)) * 2 * Fl.half;
      const x = Mo.cx - n3[0] * Fl.back + t3[0] * s, z = Mo.cz - n3[1] * Fl.back + t3[1] * s;
      LMK.put(M.granite, cyl(x, z, -0.15, 0.5, 0.32, 0.28, 10), fid);
      LMK.put(M.ayWhite, cyl(x, z, 0.3, Fl.h, 0.075, 0.05, 8), fid);
      LMK.put(champagne, new THREE.SphereGeometry(0.12, 8, 6).translate(x, Fl.h + 0.42, z), fid);
      const ff = frame(x + t3[0] * 0.95, z + t3[1] * 0.95, Math.atan2(t3[1], t3[0]));
      if (k === 1) {
        LMK.put(M.flagRed, box(ff, 0, 0, Fl.h - 0.55, 1.8, 0.6, 0.02), fid);
        LMK.put(M.lineW, box(ff, 0, 0, Fl.h - 1.15, 1.8, 0.6, 0.02), fid);
      } else {
        LMK.put(M.lineW, box(ff, 0, 0, Fl.h - 1.15, 1.8, 1.2, 0.02), fid);
      }
    }

    /* ---- Street edges: grooved planter wall on the north road, sandstone and steel rail on the Sudirman slow lane ---- */
    const Nw = AY.northWall, nRun = roadEdgeRun(Nw.roadId, Nw.offset, 0, Nw.x[0], Nw.x[1], 2), nc = corners(nRun);
    for (let i = 0; i + 1 < nc.length; i++) {
      const fs = segFrame(nc[i], nc[i + 1]), L = Math.hypot(nc[i + 1][0] - nc[i][0], nc[i + 1][1] - nc[i][1]);
      LMK.put(M.beigeWall, box(fs, 0, 0, -0.15, L, 1.25, 0.42), fid);
      LMK.put(M.ayWhite, box(fs, 0, 0, 1.1, L + 0.04, 0.08, 0.5), fid);
      const ng = Math.round(L / 0.32);
      for (let k = 0; k < ng; k++) LMK.put(M.sandstone, box(fs, -L / 2 + (k + 0.5) * L / ng, -0.23, 0.0, 0.07, 1.08, 0.05), fid);
    }
    hedge(roadEdgeRun(Nw.roadId, Nw.offset + 0.9, 0, Nw.x[0], Nw.x[1], 2), 1.5, 1.1, fid);
    const Er = AY.eastRail, eRun = roadEdgeRun(Er.roadId, Er.offset, 1, Er.z[0], Er.z[1], 2), ec = corners(eRun);
    alongRun(eRun, 2.4, ([x, z, tx, tz]) => LMK.put(M.sandstone, box(frame(x, z, Math.atan2(tz, tx)), 0, 0, -0.15, 0.34, 1.05, 0.34), fid));
    for (let i = 0; i + 1 < ec.length; i++) {
      const fs = segFrame(ec[i], ec[i + 1]), L = Math.hypot(ec[i + 1][0] - ec[i][0], ec[i + 1][1] - ec[i][1]);
      for (const y of [0.4, 0.78]) LMK.put(M.steel, box(fs, 0, 0, y, L, 0.05, 0.05), fid);
      LMK.put(M.sandstone, box(fs, 0, 0, -0.15, L, 0.3, 0.26), fid);
    }
    hedge(roadEdgeRun(Er.roadId, Er.offset - 1.0, 1, Er.z[0], Er.z[1], 2), 0.6, 0.9, fid);
  });

  /* Copper porte-cochere on its OSM footprint: soffit deck, three stepped copper bands, columns clear of the drive. */
  addDet('w655780517', ({ fid, ring }) => {
    const hC = AY.canopy.h, inset = d => safeInset(ring, d), band = (o, i, y0, y1) => {
      const ro = o > 0 ? offR(ring, o) : inset(-o), ri = inset(i);
      if (ro && ri) LMK.put(M.copper, ext([ro, ri.slice().reverse()], y0, y1), fid);
    };
    LMK.put(M.ayWhite, ext([ring], hC - 0.4, hC - 0.06), fid);
    band(0.06, 0.6, hC - 0.75, hC);
    band(-0.7, 1.4, hC, hC + 0.5);
    band(-1.4, 2.1, hC + 0.5, hC + 0.95);
    const top = inset(2.05);
    if (top) LMK.put(M.slRoof, ext([top], hC + 0.2, hC + 0.85), fid);
    for (const [x, z] of ayanaCanopyColumns()) {
      LMK.put(M.sandstone, cyl(x, z, -0.15, 0.6, 0.42, 0.42, 12), fid);
      LMK.put(M.ayWhite, cyl(x, z, 0.45, hC - 0.85, 0.3, 0.3, 12), fid);
      LMK.put(M.copper, cyl(x, z, hC - 0.75, 0.35, 0.3, 0.42, 12), fid);
    }
  });

  /* ---- Planting and exclusions ---- */
  const noTree = ctx.CUSTOM_NO_TREE_RECTS || (ctx.CUSTOM_NO_TREE_RECTS = []);
  for (const r of KARET_NO_TREE_RECTS) noTree.push([...r]);
  for (const [x, z, sp, sc] of KARET_TREES) ctx.state.EXTRA_TREES.push([x, z, sp, sc, 1.0, 3, 0.08]);
  registerParcelExclusion(ctx, -976, 2240, 26, 30, 0, 'karet_sl_pool_garden');
  registerParcelExclusion(ctx, -913, 2066, 18, 10, 0, 'karet_sl_gate');
  registerParcelExclusion(ctx, -903, 2211, 14, 24, 0, 'karet_sl_colonnade');
  registerParcelExclusion(ctx, -808, 2786, 10, 10, 0, 'karet_ay_monument');
  registerParcelExclusion(ctx, -832.6, 2783.4, 11, 11, 0, 'karet_ay_canopy');
}

/** Andrew's monotone chain hull of [x, z] points. */
function convexHull(pts) {
  const p = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.slice().reverse()) { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
