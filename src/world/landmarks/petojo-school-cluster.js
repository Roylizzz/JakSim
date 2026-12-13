import * as THREE from 'three';
import { PLINTH_EMBED_Y, tubeBetween } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';

export const PETOJO_SCHOOL_CLUSTER_CURATION = Object.freeze({
  w501876125: { n: 'SMKS Bunda Mulia 1 · Gedung Utama', h: 10.5, st: 3, t: 'school', own: true, rf: 0, note: 'SMKS Bunda Mulia 1 (Jl. A.M. Sangaji No. 20, Google Maps -6.167241,106.813421): gedung kelas 3 lantai beratap membran gelap dengan service bulkhead, koridor putih-abu, aksen merah, dan utilitas atap; bukan kampus sport-club SBM Petojo di utara.' },
  w501876124: { n: 'SMKS Bunda Mulia 1 · Sayap Tengah', h: 7.0, st: 2, t: 'school', own: true, rf: 0, note: 'Sayap tengah SMKS Bunda Mulia 1: blok kelas 2 lantai beratap datar, koridor horizontal putih-abu, terrace aktivitas teal yang terlihat pada citra, parapet, utilitas atap, dan hubungan courtyard ke SMAN 25.' },
  w501876123: { n: 'SMKS Bunda Mulia 1 · Sayap Timur / Gerbang', h: 7.4, st: 2, t: 'school', own: true, rf: 0, note: 'Sayap timur SMKS Bunda Mulia 1 menghadap dua throat akses OSM dari Jl. A.M. Sangaji: blok kelas 2 lantai, entrance canopy, parapet, roof garden/nursery grid yang terlihat pada citra, dan frontage gerbang teduh.' },
});

const SANGAJI_ROAD_ID = 'w1001361831';
const COURT_ANG = -0.2936437;

export function initPetojoSchoolCluster(ctx) {
  const { frame, hollowParapet, polyLimasan, safeInset } = ctx.LK;
  const {
    LMK, OCC, addDet, archGlassPBR, archSolidPBR, box, centroid, cyl, edges, ext,
    matAndesite, matCoolGrey, matDarkCharc, matWhiteClean,
    spbuRed, spbuYel, stoneLM, w1PO,
  } = ctx;

  const solid = (key, color, roughness = 0.52, metalness = 0.05, scale = 0.42, wetK = 0.20) =>
    archSolidPBR(new THREE.MeshStandardMaterial({ color, roughness, metalness }), key, { scale, wetK });
  const glass = (key, color, opacity = 0.72) => archGlassPBR(new THREE.MeshStandardMaterial({
    color, roughness: 0.10, metalness: 0.18, transparent: opacity < 0.98,
    opacity, depthWrite: opacity >= 0.98, ...(w1PO || {}),
  }), key, { floorH: 3.15, bayW: 2.15, envBoost: 1.72, nightLit: 1.06 });

  const matSmanCream  = solid('ptoSmanCream', 0xe8dcc4, 0.58, 0.04, 0.38, 0.24);
  const matSmanOrange = solid('ptoSmanOrange', 0xd98a25, 0.54, 0.04, 0.40, 0.24);
  const matSmanGreen  = solid('ptoSmanGreen', 0x1f995c, 0.46, 0.10, 0.40, 0.20);
  const matSmanBlue   = solid('ptoSmanBlue', 0x15539b, 0.42, 0.16, 0.38, 0.18);
  const matSmanGlass  = glass('ptoSmanGlass', 0x183f55, 0.82);
  const matTerraDark  = solid('ptoTerraDark', 0x6f2e22, 0.76, 0.03, 0.48, 0.30);
  const matCourtBlue  = solid('ptoCourtBlue', 0x1e67a8, 0.78, 0.02, 0.52, 0.22);
  const matCourtRed   = solid('ptoCourtRed', 0xa84032, 0.80, 0.02, 0.54, 0.24);
  const matTurf       = solid('ptoTurf', 0x3f8238, 0.86, 0.01, 0.56, 0.26);
  const matPave       = solid('ptoPave', 0xa6a19a, 0.76, 0.03, 0.50, 0.25);
  const matPaveDark   = solid('ptoPaveDark', 0x5e6062, 0.78, 0.04, 0.48, 0.25);
  const matBundaWhite = solid('ptoBundaWhite', 0xe9ebe4, 0.46, 0.06, 0.36, 0.18);
  const matBundaGrey  = solid('ptoBundaGrey', 0x9da7ad, 0.42, 0.18, 0.38, 0.18);
  const matBundaRed   = solid('ptoBundaRed', 0xd84a28, 0.42, 0.12, 0.40, 0.18);
  const matBundaGlass = glass('ptoBundaGlass', 0x254f64, 0.76);
  const matRoofMem    = solid('ptoRoofMem', 0x555d62, 0.74, 0.05, 0.44, 0.24);
  const matTurfLight = solid('ptoTurfLight', 0x62a844, 0.86, 0.01, 0.56, 0.26);
  const matCoreGlass = glass('ptoCoreGlass', 0x2c9aa5, 0.66);
  const matRoofTeal = solid('ptoRoofTeal', 0x3b9c91, 0.78, 0.02, 0.48, 0.22);
  const matSoil = solid('ptoSoil', 0x4b3324, 0.88, 0.01, 0.54, 0.28);
  const matCanopyMetal = solid('ptoCanopyMetal', 0xb8beb8, 0.42, 0.34, 0.36, 0.16);
  const matPebble = solid('ptoPebbleWash', 0xb5aa96, 0.84, 0.01, 0.58, 0.28);
  const matWood = solid('ptoWoodBench', 0x8a552e, 0.58, 0.02, 0.42, 0.20);
  const matPondWater = glass('ptoPondWater', 0x2f8ea4, 0.72);
  const matCorrugate  = solid('ptoCorrugate', 0x496d5b, 0.58, 0.18, 0.42, 0.20);
  const matRoadRed    = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0x9d2f2c, roughness: 0.82, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -7,
  }), 'ptoRoadRed', { scale: 0.48, wetK: 0.18 });
  const matPaintWhite = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xf1efe6, roughness: 0.62, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'ptoPaintWhite', { scale: 0.42, wetK: 0.14 });
  const matGateYellow = solid('ptoGateYellow', 0xd6a12c, 0.46, 0.12, 0.38, 0.18);
  const matSignWhite  = solid('ptoSignWhite', 0xf4f0df, 0.38, 0.10, 0.34, 0.16);

  const urban = createJakartaUrbanProps(ctx, {
    matDkiGreen: matSmanGreen,
    matPaveGran: matPave,
    matLawn: matTurf,
  });

  const pushOccRect = (cx, cz, hw, hd) => {
    if (OCC) OCC.push([[cx - hw, cz - hd], [cx + hw, cz - hd], [cx + hw, cz + hd], [cx - hw, cz + hd]]);
  };
  const addTree = (x, z, species = 'ketapang_tier', scale = 1.0, pad = 0.35) => {
    ctx.state?.EXTRA_TREES?.push([x, z, species, scale, pad, 2]);
  };
  const edgeAt = (ring, idx) => edges(ring, 0.1)[idx];
  const surfaceBox = (e, u, out, y, w, h, thick, mat, fid) => {
    LMK.put(mat, box(e.fr, u, -out, y, w, h, thick), fid);
  };
  const rectSpec = ring => {
    const [cx, cz] = centroid(ring);
    let best = null;
    for (const e of edges(ring, 0.1)) if (!best || e.l > best.l) best = e;
    const a = Math.atan2(best.t[1], best.t[0]);
    const fr = frame(cx, cz, a);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of ring) {
      const dx = x - cx, dz = z - cz;
      const du = dx * fr.u[0] + dz * fr.u[1];
      const dv = dx * fr.v[0] + dz * fr.v[1];
      u0 = Math.min(u0, du); u1 = Math.max(u1, du);
      v0 = Math.min(v0, dv); v1 = Math.max(v1, dv);
    }
    return { fr, cx, cz, a, L: u1 - u0, W: v1 - v0, u0, u1, v0, v1 };
  };
  const putFlagpole = (x, z, yaw, fid = -1) => {
    const f = frame(x, z, yaw);
    LMK.put(stoneLM, cyl(x, z, PLINTH_EMBED_Y, 0.62, 0.34, 0.28, 10), fid);
    LMK.put(matBundaGrey, cyl(x, z, 0.44, 6.7, 0.055, 0.035, 8), fid);
    LMK.put(spbuRed, box(f, 0.58, 0, 6.50, 1.16, 0.28, 0.035), fid);
    LMK.put(matWhiteClean, box(f, 0.58, 0, 6.23, 1.16, 0.27, 0.035), fid);
  };

  const irregularRing = (cx, cz, yaw, ru, rv, n = 14, phase = 0) => {
    const f = frame(cx, cz, yaw);
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const q = 1 + 0.075 * Math.sin(phase + k * 1.73) + 0.035 * Math.cos(phase * 0.7 + k * 2.31);
      pts.push(f.P(Math.cos(a) * ru * q, Math.sin(a) * rv * q));
    }
    return pts;
  };
  const slopedPanelGeo = (f, u0, u1, v0, v1, y0, y1, thick = 0.12, slopeAxis = 'v') => {
    const yAt = (u, v) => {
      /* signed span: a mirrored panel (v1 < v0, e.g. a booth on boothSide -1) must slope, not divide by the 1e-6 floor */
      const span = slopeAxis === 'u' ? u1 - u0 : v1 - v0;
      const q = Math.abs(span) < 1e-6 ? 0 : (slopeAxis === 'u' ? u - u0 : v - v0) / span;
      return y0 + (y1 - y0) * q;
    };
    const top = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => {
      const p = f.P(u, v);
      return [p[0], yAt(u, v), p[1]];
    });
    const bot = top.map(p => [p[0], p[1] - thick, p[2]]);
    const pts = [];
    const quad = (a, b, c, d) => { pts.push(a, b, c, a, c, d, a, c, b, a, d, c); };
    quad(top[0], top[1], top[2], top[3]);
    quad(bot[3], bot[2], bot[1], bot[0]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(top[i], top[j], bot[j], bot[i]);
    }
    const arr = new Float32Array(pts.length * 3);
    pts.forEach((p, i) => { arr[i * 3] = p[0]; arr[i * 3 + 1] = p[1]; arr[i * 3 + 2] = p[2]; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.computeVertexNormals();
    return g;
  };

  const putBasketHoop = (x, z, yaw, fid = -1, yBase = 0) => {
    const f = frame(x, z, yaw);
    LMK.put(matDarkCharc, cyl(x, z, yBase + PLINTH_EMBED_Y, 3.35, 0.075, 0.065, 8), fid);
    LMK.put(matDarkCharc, box(f, 0, -0.34, yBase + 2.82, 0.10, 0.10, 0.78), fid);
    LMK.put(matSignWhite, box(f, 0, -0.72, yBase + 2.72, 1.30, 0.86, 0.08), fid);
    LMK.put(spbuRed, box(f, 0, -0.79, yBase + 2.34, 0.46, 0.045, 0.045), fid);
    LMK.put(spbuRed, box(f, -0.22, -0.79, yBase + 2.20, 0.045, 0.30, 0.045), fid);
    LMK.put(spbuRed, box(f,  0.22, -0.79, yBase + 2.20, 0.045, 0.30, 0.045), fid);
  };

  const putScooter = (x, z, yaw, bodyMat, fid = -1) => {
    const f = frame(x, z, yaw);
    LMK.put(matDarkCharc, box(f, -0.55, 0, 0.20, 0.28, 0.42, 0.16), fid);
    LMK.put(matDarkCharc, box(f,  0.55, 0, 0.20, 0.28, 0.42, 0.16), fid);
    LMK.put(bodyMat,      box(f, 0, 0, 0.46, 1.10, 0.34, 0.34), fid);
    LMK.put(matDarkCharc, box(f, -0.12, 0, 0.76, 0.66, 0.14, 0.38), fid);
    LMK.put(matDarkCharc, box(f,  0.48, 0, 0.78, 0.12, 0.58, 0.10), fid);
    LMK.put(matDarkCharc, box(f,  0.55, 0, 1.22, 0.55, 0.07, 0.07), fid);
  };

  const putVendorCart = (x, z, yaw, canopyMat, fid = -1) => {
    const f = frame(x, z, yaw);
    for (const du of [-0.72, 0.72]) {
      LMK.put(matDarkCharc, box(f, du, 0.42, 0.16, 0.22, 0.32, 0.12), fid);
      LMK.put(matDarkCharc, box(f, du, -0.50, 0.16, 0.22, 0.32, 0.12), fid);
    }
    LMK.put(matWood, box(f, 0, 0, 0.38, 1.70, 0.86, 1.05), fid);
    LMK.put(matBundaGlass, box(f, 0, -0.12, 1.00, 1.46, 0.48, 0.74), fid);
    LMK.put(matSignWhite, box(f, 0, 0.50, 0.86, 1.62, 0.28, 0.12), fid);
    for (const du of [-0.78, 0.78]) for (const dv of [-0.48, 0.48]) {
      LMK.put(matDarkCharc, box(f, du, dv, 1.08, 0.055, 1.32, 0.055), fid);
    }
    for (let k = 0; k < 4; k++) {
      LMK.put(k % 2 ? matSignWhite : canopyMat, box(f, -0.63 + k * 0.42, 0, 2.24, 0.42, 0.10, 1.34), fid);
    }
    LMK.put(canopyMat, box(f, 0, -0.72, 1.76, 1.78, 0.24, 0.10), fid);
  };
  const putFunctionalSign = (x, z, yaw, label, panelMat, fid = -1) => {
    const f = frame(x, z, yaw);
    LMK.put(matDarkCharc, cyl(x, z, PLINTH_EMBED_Y, 2.35, 0.065, 0.055, 8), fid);
    LMK.put(panelMat, box(f, 0, 0, 1.72, 1.55, 0.72, 0.12), fid);
    const nx = Math.sin(yaw), nz = -Math.cos(yaw);
    put3DText(LMK, matSignWhite, label, x + nx * 0.09, 1.88, z + nz * 0.09, nx, nz, 0.19, 0.07, fid, 0.055, 0.08);
  };

  const putSchoolInfoBoard = (x, z, yaw, fid = -1) => {
    const f = frame(x, z, yaw);
    for (const du of [-0.82, 0.82]) {
      LMK.put(matSmanGreen, box(f, du, 0, PLINTH_EMBED_Y, 0.12, 2.25, 0.12), fid);
    }
    LMK.put(matSignWhite, box(f, 0, 0, 1.18, 2.05, 1.10, 0.11), fid);
    LMK.put(matSmanGreen, box(f, 0, 0, 2.22, 2.18, 0.12, 0.16), fid);
    LMK.put(matSmanBlue, box(f, -0.72, -0.07, 1.83, 0.30, 0.30, 0.045), fid);
    for (let row = 0; row < 3; row++) {
      LMK.put(matDarkCharc, box(f, 0.22, -0.07, 1.92 - row * 0.25, 0.96 - row * 0.10, 0.055, 0.04), fid);
    }
    const nx = Math.sin(yaw), nz = -Math.cos(yaw);
    put3DText(LMK, matDarkCharc, 'INFORMASI', x + nx * 0.10, 1.63, z + nz * 0.10, nx, nz, 0.105, 0.035, fid, 0.032, 0.045);
  };

  const putCar = (x, z, yaw, bodyMat, fid = -1) => {
    const f = frame(x, z, yaw);
    LMK.put(bodyMat,       box(f, 0, 0, 0.30, 4.05, 0.72, 1.72), fid);
    LMK.put(matBundaGlass, box(f, -0.18, 0, 0.92, 2.10, 0.64, 1.46), fid);
    for (const du of [-1.32, 1.32]) for (const dv of [-0.82, 0.82]) {
      LMK.put(matDarkCharc, box(f, du, dv, 0.10, 0.55, 0.48, 0.20), fid);
    }
  };

  const putCourtMarkings = (f, y, L, W, fid) => {
    const line = 0.07;
    LMK.put(matPaintWhite, box(f, 0, -W * 0.5 + line, y, L - 0.20, 0.018, line), fid);
    LMK.put(matPaintWhite, box(f, 0,  W * 0.5 - line, y, L - 0.20, 0.018, line), fid);
    LMK.put(matPaintWhite, box(f, -L * 0.5 + line, 0, y, line, 0.018, W - 0.20), fid);
    LMK.put(matPaintWhite, box(f,  L * 0.5 - line, 0, y, line, 0.018, W - 0.20), fid);
    LMK.put(matPaintWhite, box(f, 0, 0, y, line, 0.018, W - 0.30), fid);
    LMK.put(matPaintWhite, box(f, -L * 0.22, 0, y, line, 0.018, W * 0.48), fid);
    LMK.put(matPaintWhite, box(f,  L * 0.22, 0, y, line, 0.018, W * 0.48), fid);
  };

  const putSchoolGate = (cx, cz, yaw, spec, fid = -1) => {
    const {
      width = 6.2, pierMat = matSmanGreen, gateMat = matGateYellow,
      boothSide = -1, label = '', labelY = 2.98, textMat = matDarkCharc,
    } = spec;
    const f = frame(cx, cz, yaw);
    for (const su of [-width * 0.5, width * 0.5]) {
      LMK.put(matAndesite, box(f, su, 0, PLINTH_EMBED_Y, 0.92, 0.52, 0.92), fid);
      LMK.put(pierMat,     box(f, su, 0, 0.34, 0.72, 0.92, 0.72), fid);
      LMK.put(matSignWhite, box(f, su, 0, 1.24, 0.72, 1.82, 0.72), fid);
      LMK.put(pierMat,     box(f, su, 0, 3.04, 0.78, 0.18, 0.78), fid);
    }
    /* Street View April 2025: white signage beam, black uppercase school name,
       terracotta gate canopy, rust-gold gate frame, and white vertical pickets. */
    LMK.put(matSignWhite, box(f, 0, 0, 2.64, width + 0.82, 0.68, 0.54), fid);
    LMK.put(matSmanBlue, box(f, -width * 0.5 + 0.24, -0.29, 2.82, 0.28, 0.28, 0.06), fid);
    LMK.put(matSmanGreen, box(f, width * 0.5 - 0.24, -0.29, 2.82, 0.28, 0.28, 0.06), fid);
    LMK.put(matTerraDark, slopedPanelGeo(f, -width * 0.5 - 0.58, width * 0.5 + 0.58, -0.82, 1.46, 3.92, 3.48, 0.16, 'v'), fid);
    LMK.put(matTerraDark, box(f, 0, -0.86, 3.83, width + 1.30, 0.15, 0.22), fid);
    for (const leaf of [-1, 1]) {
      const lx = leaf * width * 0.225;
      const leafW = width * 0.43;
      LMK.put(matDarkCharc, box(f, lx, 0.04, 0.38, leafW, 1.86, 0.075), fid);
      for (const yy of [0.48, 1.86]) {
        LMK.put(gateMat, box(f, lx, -0.035, yy, leafW, 0.12, 0.085), fid);
      }
      for (const sideU of [lx - leafW * 0.5, lx + leafW * 0.5]) {
        LMK.put(gateMat, box(f, sideU, -0.035, 0.48, 0.12, 1.50, 0.085), fid);
      }
      for (let k = 0; k < 6; k++) {
        const bu = lx - leafW * 0.38 + k * (leafW * 0.76 / 5);
        LMK.put(matSignWhite, box(f, bu, -0.075, 0.56, 0.055, 1.22, 0.055), fid);
      }
    }
    const bu = width * 0.5 + 1.55 * boothSide;
    LMK.put(matAndesite, box(f, bu, boothSide * 1.35, PLINTH_EMBED_Y, 1.85, 0.38, 1.85), fid);
    LMK.put(matSmanGreen, box(f, bu, boothSide * 1.35, 0.22, 1.58, 0.92, 1.58), fid);
    LMK.put(matSignWhite, box(f, bu, boothSide * 1.35, 1.12, 1.58, 1.02, 1.58), fid);
    LMK.put(matBundaGlass, box(f, bu, boothSide * 0.53, 1.34, 1.18, 0.56, 0.08), fid);
    LMK.put(matTerraDark, slopedPanelGeo(f, bu - 1.03, bu + 1.03, boothSide * 0.25, boothSide * 2.45, 2.52, 2.26, 0.14, 'v'), fid);
    if (label) {
      const nx = Math.sin(yaw), nz = -Math.cos(yaw);
      put3DText(LMK, textMat, label, cx + nx * 0.35, labelY, cz + nz * 0.35, nx, nz, 0.205, 0.065, fid, 0.055, 0.065);
    }
    return f;
  };

  const fenceRun = (cx, cz, yaw, u0, u1, opts = {}) => {
    const f = frame(cx, cz, yaw);
    const a = f.P(u0, 0), b = f.P(u1, 0);
    urban.putCompoundFenceSegment(a[0], a[1], b[0], b[1], {
      pierSpacing: opts.pierSpacing ?? 5.8,
      fenceH: opts.fenceH ?? 2.05,
      withHedge: opts.withHedge ?? false,
      pierMat: opts.pierMat || matSmanGreen,
      railMat: opts.railMat || matDarkCharc,
      fid: opts.fid ?? -1,
    });
  };

  const putSmanShell = () => {
    addDet('w492106148', ({ fid, ring }) => {
      const fS = frame(-1549.0, -1769.0, COURT_ANG);
      const ringRect = (u0, u1, v0, v1) => [fS.P(u0, v0), fS.P(u1, v0), fS.P(u1, v1), fS.P(u0, v1)];
      const facePiece = (u, v, y, w, h, d, mat) => LMK.put(mat, box(fS, u, v, y, w, h, d), fid);
      const endPiece = (u, v, y, d, h, w, mat) => LMK.put(mat, box(fS, u, v, y, d, h, w), fid);

      const putWing = (spec) => {
        const {
          u0, u1, v0, v1, H, rise = 1.55,
          accentMat = matSmanGreen, finMat = matSmanBlue, accentSide = null, accentFull = false,
        } = spec;
        const um = (u0 + u1) * 0.5, vm = (v0 + v1) * 0.5;
        const L = u1 - u0, W = v1 - v0;
        LMK.put(matAndesite, box(fS, um, vm, PLINTH_EMBED_Y, L + 0.28, 0.72, W + 0.28), fid);
        LMK.put(matSmanCream, box(fS, um, vm, 0.72, L + 0.06, 2.42, W + 0.06), fid);
        LMK.put(matSmanBlue, box(fS, um, vm, 0.72, L + 0.10, 0.34, W + 0.10), fid);
        LMK.put(matSmanCream, box(fS, um, vm, 3.02, L, H - 3.02, W), fid);
        LMK.put(matSmanCream, box(fS, um, vm, H - 0.16, L + 0.20, 0.28, W + 0.20), fid);
        LMK.put(matTerraDark, polyLimasan(ringRect(u0 - 0.12, u1 + 0.12, v0 - 0.12, v1 + 0.12), H + 0.04, rise, 0.30, Math.max(1.1, Math.min(3.1, W * 0.42)), 5), fid);

        const floors = Math.max(2, Math.round((H - 1.0) / 3.12));
        const nBay = Math.max(3, Math.floor(L / 3.15));
        for (const side of ['v0', 'v1']) {
          const vs = side === 'v0' ? v0 : v1;
          const out = side === 'v0' ? -1 : 1;
          const isAccent = accentSide === side || accentSide === 'both';
          if (isAccent) {
            const ay = accentFull ? 0.74 : 3.08;
            facePiece(um, vs + out * 0.035, ay, L - 0.28, H - ay - 0.17, 0.07, accentMat);
          }
          for (let k = 0; k <= nBay; k++) {
            const u = u0 + (k / nBay) * L;
            facePiece(u, vs + out * 0.26, 0.72, 0.22, H - 0.92, 0.52, isAccent && k % 2 === 0 ? finMat : matSmanCream);
          }
          for (let fl = 0; fl < floors; fl++) {
            const yBand = 0.92 + fl * 3.12;
            if (yBand + 1.55 > H - 0.34) continue;
            facePiece(um, vs + out * 0.20, yBand + 2.02, L - 0.10, 0.25, 0.40, isAccent ? accentMat : matSmanCream);
            for (let k = 0; k < nBay; k++) {
              const u = u0 + ((k + 0.5) / nBay) * L;
              const bayW = Math.min(2.05, L / nBay - 0.72);
              facePiece(u, vs + out * 0.055, yBand + 0.34, bayW, 1.28, 0.09, matSmanGlass);
              facePiece(u, vs + out * 0.12, yBand + 0.18, bayW + 0.28, 0.12, 0.20, isAccent ? finMat : matSmanCream);
              facePiece(u, vs + out * 0.12, yBand + 1.62, bayW + 0.28, 0.12, 0.20, isAccent ? finMat : matSmanCream);
            }
          }
        }
        for (const side of ['u0', 'u1']) {
          const us = side === 'u0' ? u0 : u1;
          const out = side === 'u0' ? -1 : 1;
          const nEnd = Math.max(1, Math.floor(W / 2.7));
          for (let k = 0; k <= nEnd; k++) {
            const v = v0 + (k / nEnd) * W;
            endPiece(us + out * 0.19, v, 0.72, 0.38, H - 0.92, 0.20, matSmanCream);
          }
          for (let fl = 0; fl < floors; fl++) {
            const yBand = 0.92 + fl * 3.12;
            if (yBand + 1.55 > H - 0.34) continue;
            for (let k = 0; k < nEnd; k++) {
              const v = v0 + ((k + 0.5) / nEnd) * W;
              endPiece(us + out * 0.045, v, yBand + 0.34, 0.08, 1.22, Math.min(1.45, W / nEnd - 0.55), matSmanGlass);
            }
          }
        }
      };

      putWing({ u0: -30.0, u1: 26.0, v0: 3.15, v1: 10.05, H: 10.8, rise: 1.55, accentMat: matSmanGreen, finMat: matSmanBlue, accentSide: 'v0' });
      putWing({ u0: -6.5, u1: 25.6, v0: -11.45, v1: -5.05, H: 10.4, rise: 1.48, accentMat: matSmanOrange, finMat: matSmanBlue, accentSide: 'both', accentFull: true });
      putWing({ u0: -30.7, u1: -22.7, v0: -34.8, v1: 2.35, H: 7.8, rise: 1.38, accentMat: matSmanGreen, finMat: matSmanGreen, accentSide: 'u1' });
      putWing({ u0: -21.5, u1: -15.0, v0: -34.8, v1: -7.8, H: 10.2, rise: 1.50, accentMat: matSmanGreen, finMat: matSmanBlue, accentSide: 'u1' });

      /* Open L-shaped corridor slabs inside the amalgamated OSM outline: paved circulation, not building mass. */
      facePiece(9.7, -0.95, 0.025, 31.8, 0.075, 3.75, matPave);
      facePiece(-11.55, -16.2, 0.028, 4.65, 0.075, 36.6, matPave);
      for (const u of [-4.8, -1.2, 2.4, 6.0, 9.6, 13.2, 16.8, 20.4, 24.0]) {
        facePiece(u, 1.05, PLINTH_EMBED_Y, 0.18, 3.12, 0.18, matSmanGreen);
        facePiece(u, -2.85, PLINTH_EMBED_Y, 0.18, 3.12, 0.18, matSmanGreen);
      }
      facePiece(9.6, -0.90, 3.04, 31.0, 0.18, 4.55, matTerraDark);
      facePiece(9.6, -0.90, 2.88, 30.6, 0.12, 4.05, matSmanGreen);
      for (const v of [-32.5, -29.0, -25.5, -22.0, -18.5, -15.0, -11.5, -8.0]) {
        facePiece(-13.55, v, PLINTH_EMBED_Y, 0.18, 3.05, 0.18, matSmanGreen);
      }
      facePiece(-13.55, -20.2, 2.96, 2.35, 0.17, 26.5, matTerraDark);
      for (const u of [0.8, 8.8, 16.8]) {
        facePiece(u, 0.78, 0.42, 1.85, 0.18, 0.46, matWood);
        facePiece(u - 0.62, 0.78, 0.10, 0.20, 0.42, 0.36, matWood);
        facePiece(u + 0.62, 0.78, 0.10, 0.20, 0.42, 0.36, matWood);
      }
      for (const u of [-2.8, 4.8, 12.8, 20.8]) {
        const pp = fS.P(u, -2.55);
        LMK.put(stoneLM, cyl(pp[0], pp[1], 0.02, 0.48, 0.23, 0.20, 9), fid);
        addTree(pp[0], pp[1], 'semak_tropis', 0.30, 0.12);
      }

      /* Main courtyard-facing entrance portico on the northern wing, aligned with the OSM north inner edge. */
      const portalU = 10.2, portalV = -11.48;
      facePiece(portalU, portalV - 0.20, 0.74, 5.0, 2.52, 0.36, matSmanBlue);
      facePiece(portalU, portalV - 0.39, 0.98, 3.30, 1.84, 0.12, matSmanGlass);
      facePiece(portalU - 2.72, portalV - 0.30, 0.92, 0.50, 2.12, 0.42, matSignWhite);
      facePiece(portalU + 2.72, portalV - 0.30, 0.92, 0.50, 2.12, 0.42, matSignWhite);
      facePiece(portalU, portalV - 1.15, 3.08, 6.2, 0.32, 2.2, matTerraDark);
      for (const du of [-2.55, 2.55]) {
        const p = fS.P(portalU + du, portalV - 1.78);
        LMK.put(matSmanBlue, cyl(p[0], p[1], PLINTH_EMBED_Y, 3.16, 0.12, 0.10, 8), fid);
      }
      facePiece(portalU - 1.72, portalV - 1.42, 0.24, 2.30, 1.06, 0.54, stoneLM);
      facePiece(portalU, portalV - 0.62, 2.24, 3.75, 0.55, 0.12, matSmanBlue);
      facePiece(portalU, portalV - 2.02, 0.02, 4.75, 0.18, 1.18, matWhiteClean);
      facePiece(portalU, portalV - 2.52, 0.00, 5.20, 0.12, 1.02, matPave);
      for (const du of [-3.20, -2.42, 2.42, 3.20]) {
        const pp = fS.P(portalU + du, portalV - 2.18);
        LMK.put(stoneLM, cyl(pp[0], pp[1], 0.02, 0.52, 0.27, 0.23, 9), fid);
        addTree(pp[0], pp[1], 'semak_tropis', 0.34, 0.14);
      }

      const e8 = edgeAt(ring, 8);
      if (e8) {
        const mx = (e8.a[0] + e8.b[0]) * 0.5, mz = (e8.a[1] + e8.b[1]) * 0.5;
        const nx = e8.n[0], nz = e8.n[1];
        put3DText(LMK, matSignWhite, 'SMAN 25 JAKARTA', mx + nx * 0.25, 6.92, mz + nz * 0.25, nx, nz, 0.54, 0.16, fid, 0.12, 0.13);
      }
    });
  };

  const putSmanCourtyard = () => {
    const fc = frame(-1552.0, -1787.5, COURT_ANG);
    LMK.put(matPaveDark, box(fc, 0, 0, 0.025, 17.2, 0.075, 9.0), -1);
    LMK.put(matCourtBlue, box(fc, 0, 0, 0.095, 15.0, 0.035, 7.0), -1);
    LMK.put(matCourtRed, box(fc, -5.2, 0, 0.118, 3.2, 0.025, 4.2), -1);
    LMK.put(matCourtRed, box(fc,  5.2, 0, 0.118, 3.2, 0.025, 4.2), -1);
    putCourtMarkings(fc, 0.145, 15.0, 7.0, -1);
    const hA = fc.P(-7.35, 0), hB = fc.P(7.35, 0);
    putBasketHoop(hA[0], hA[1], COURT_ANG, -1);
    putBasketHoop(hB[0], hB[1], COURT_ANG + Math.PI, -1);
    pushOccRect(-1552, -1787.5, 9.2, 5.3);

    const gardenRing = irregularRing(-1563.0, -1789.4, COURT_ANG, 5.3, 3.15, 15, 0.7);
    LMK.put(matPebble, ext([gardenRing], 0.025, 0.105), -1);
    const pondOuter = irregularRing(-1564.5, -1790.0, COURT_ANG + 0.2, 2.05, 1.25, 12, 1.9);
    const pondInner = irregularRing(-1564.5, -1790.0, COURT_ANG + 0.2, 1.58, 0.88, 12, 1.9);
    LMK.put(stoneLM, ext([pondOuter], 0.09, 0.34), -1);
    LMK.put(matPondWater, ext([pondInner], 0.24, 0.29), -1);
    putEllipseBand(-1562.4, -1788.7, COURT_ANG - 0.1, 3.75, 2.15, 2.82, 1.30, 0.138, matWood, -1);
    urban.putMultiLayerGreenPatch(-1561.0, -1788.6, COURT_ANG + Math.PI * 0.5, 5.8, 2.4, { withBollards: false, withBench: false, fid: -1 });
    for (const [bx, bz, byaw] of [[-1561.0, -1791.6, COURT_ANG + 0.36], [-1565.3, -1787.4, COURT_ANG - 0.72]]) {
      const fb = frame(bx, bz, byaw);
      LMK.put(matWood, box(fb, 0, 0, 0.42, 2.35, 0.20, 0.46), -1);
      LMK.put(matWood, box(fb, -0.78, 0, 0.10, 0.30, 0.44, 0.38), -1);
      LMK.put(matWood, box(fb,  0.78, 0, 0.10, 0.30, 0.44, 0.38), -1);
    }
    for (const [tx, tz, sp, sc, pad] of [
      [-1564.3, -1788.0, 'ketapang_tier', 0.98, 0.45], [-1566.6, -1794.0, 'ketapang_tier', 1.04, 0.50],
      [-1558.0, -1782.0, 'tabebuya_yel', 0.88, 0.40], [-1561.8, -1792.7, 'palem', 0.68, 0.30],
      [-1565.8, -1788.4, 'semak_tropis', 0.52, 0.16], [-1560.2, -1789.7, 'semak_tropis', 0.48, 0.16],
      [-1563.0, -1786.7, 'semak_tropis', 0.44, 0.16], [-1559.5, -1791.8, 'semak_tropis', 0.46, 0.16],
    ]) addTree(tx, tz, sp, sc, pad);
    pushOccRect(-1563.0, -1789.4, 5.8, 3.6);

    const fm = frame(-1566.2, -1794.5, COURT_ANG);
    LMK.put(matPaveDark, box(fm, 0, -1.7, 0.03, 10.2, 0.07, 11.4), -1);
    for (const dv of [-6.9, -3.2, 0.5, 4.2]) {
      for (const du of [-4.25, 4.25]) {
        LMK.put(matSmanGreen, cyl(...fm.P(du, dv), PLINTH_EMBED_Y, du < 0 ? 4.88 : 3.56, 0.105, 0.085, 8), -1);
      }
    }
    // Google Maps SMAN 25 courtyard photo (Maruhal Mangasi, Oct 2021):
    // metal sheets and triangulated steel below, not a white fabric canopy.
    // Member dimensions are inferred; keep the existing roof footprint and post grid.
    LMK.put(matCanopyMetal, slopedPanelGeo(fm, -4.85, 4.85, -7.75, 4.75, 4.92, 3.58, 0.13, 'u'), -1);
    for (const dv of [-6.9, -3.2, 0.5, 4.2]) {
      const top = u => fm.P3(u, dv, 4.92 - ((u + 4.85) / 9.7) * 1.34 - 0.14);
      const bottom = u => fm.P3(u, dv, 3.40);
      const brace = (a, b) => LMK.put(matCanopyMetal, tubeBetween(a, b, 0.036, 5), -1);
      brace(top(-4.25), top(4.25));
      brace(bottom(-4.25), bottom(4.25));
      for (const [u, v] of [[-4.25, -2.55], [-2.55, -0.85], [-0.85, 0.85], [0.85, 2.55], [2.55, 4.25]]) {
        brace(bottom(u), top(v));
      }
    }
    for (const dv of [-7.45, -4.65, -1.85, 0.95, 3.75]) {
      const pa = fm.P(-4.82, dv), pb = fm.P(4.82, dv);
      LMK.put(matDarkCharc, tubeBetween([pa[0], 4.90, pa[1]], [pb[0], 3.61, pb[1]], 0.032, 5), -1);
    }
    LMK.put(matSmanGreen, box(fm, -4.88, -1.5, 4.72, 0.16, 0.20, 12.8), -1);
    LMK.put(matSmanGreen, box(fm,  4.88, -1.5, 3.42, 0.16, 0.20, 12.8), -1);
    for (let i = 0; i < 7; i++) {
      const p = fm.P(i % 2 ? -0.82 : 0.58, -6.7 + i * 1.55);
      putScooter(p[0], p[1], COURT_ANG + Math.PI * 0.5 + (i % 2 ? 0.08 : -0.06), i % 3 === 0 ? matSmanBlue : i % 3 === 1 ? spbuRed : matDarkCharc, -1);
    }

    putFlagpole(-1543.2, -1787.0, COURT_ANG, -1);
    pushOccRect(-1566.2, -1794.5, 5.8, 6.8);
  };

  const putSmanGateAndFence = () => {
    const gx = -1520.6, gz = -1778.1, yaw = 1.1868;
    fenceRun(gx, gz, yaw, -13.0, -3.2, { pierMat: matSmanGreen, fenceH: 2.00, fid: -1 });
    fenceRun(gx, gz, yaw,  3.2, 13.0, { pierMat: matSmanGreen, fenceH: 2.00, fid: -1 });
    putSchoolGate(gx, gz, yaw, {
      width: 7.15,
      pierMat: matSmanGreen,
      gateMat: matGateYellow,
      boothSide: -1,
      label: 'SMA NEGERI 25 JAKARTA',
      labelY: 2.91,
    }, -1);
    urban.putMultiLayerGreenPatch(-1522.8, -1785.7, yaw, 5.8, 1.25, { withBollards: false, fid: -1 });
    putSchoolInfoBoard(-1516.7, -1776.5, yaw, -1);
    for (const [px, pz] of [[-1518.8, -1779.2], [-1522.4, -1780.1]]) {
      LMK.put(matAndesite, cyl(px, pz, 0.02, 0.34, 0.34, 0.28, 8), -1);
      LMK.put(matTurf, cyl(px, pz, 0.34, 0.52, 0.42, 0.30, 8), -1);
    }
    pushOccRect(gx, gz, 5.0, 4.0);
  };

  const ellipseBandGeo = (cx, cz, ang, rxo, rzo, rxi, rzi, y, seg = 56) => {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const pt = (rx, rz, a) => {
      const du = rx * Math.cos(a), dv = rz * Math.sin(a);
      return [cx + ca * du - sa * dv, y, cz + sa * du + ca * dv];
    };
    const pts = [];
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2, a1 = ((k + 1) / seg) * Math.PI * 2;
      const o0 = pt(rxo, rzo, a0), o1 = pt(rxo, rzo, a1);
      const i0 = pt(rxi, rzi, a0), i1 = pt(rxi, rzi, a1);
      pts.push(o0, i0, i1, o0, i1, o1);
      pts.push(o0, i1, i0, o0, o1, i1);
    }
    const arr = new Float32Array(pts.length * 3);
    pts.forEach((p, i) => { arr[i * 3] = p[0]; arr[i * 3 + 1] = p[1]; arr[i * 3 + 2] = p[2]; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.computeVertexNormals();
    return g;
  };
  const putEllipseBand = (cx, cz, ang, rxo, rzo, rxi, rzi, y, mat, fid = -1) => {
    LMK.put(mat, ellipseBandGeo(cx, cz, ang, rxo, rzo, rxi, rzi, y), fid);
  };

  const buildBundaBlock = (id, H, kind) => {
    addDet(id, ({ fid, ring, scaleR }) => {
      const spec = rectSpec(ring);
      const insetWall = safeInset(scaleR(ring, 1.0), 0.18) || scaleR(ring, 0.98);
      LMK.put(matAndesite, ext([scaleR(ring, 1.006)], PLINTH_EMBED_Y, 0.64), fid);
      LMK.put(matBundaWhite, ext([insetWall], 0.64, H), fid);
      LMK.put(matBundaGrey, ext([scaleR(ring, 1.012)], H - 0.28, H + 0.18), fid);
      LMK.put(hollowParapet ? matBundaWhite : matBundaGrey, hollowParapet(ring, H + 0.10, H + 0.78, 0.02, 0.34), fid);
      const roofIn = safeInset(ring, 0.52) || scaleR(ring, 0.91);
      LMK.put(matRoofMem, ext([roofIn], H + 0.08, H + 0.18), fid);

      const floors = Math.max(2, Math.round((H - 1.0) / 3.15));
      const longEdges = [];
      for (const e of edges(ring, 0.1)) {
        if (e.l < 3.8) continue;
        longEdges.push(e);
        const nBay = Math.max(1, Math.floor(e.l / 3.0));
        for (let fl = 0; fl < floors; fl++) {
          const y0 = 0.92 + fl * 3.12;
          if (y0 + 2.62 > H - 0.42) continue;
          surfaceBox(e, e.l * 0.5, 0.035, y0 + 0.48, e.l - 0.54, 1.48, 0.09, matBundaGlass, fid);
          surfaceBox(e, e.l * 0.5, 0.28, y0, e.l - 0.32, 0.82, 0.34, matBundaWhite, fid);
          surfaceBox(e, e.l * 0.5, 0.31, y0 + 0.82, e.l - 0.24, 0.065, 0.36, matDarkCharc, fid);
          surfaceBox(e, e.l * 0.5, 0.34, y0 + 2.44, e.l - 0.18, 0.24, 0.43, matBundaWhite, fid);
          surfaceBox(e, e.l * 0.5, 0.365, y0 + 2.24, e.l - 0.12, 0.075, 0.45, matBundaRed, fid);
        }
        for (let k = 0; k <= nBay; k++) {
          const u = (k / nBay) * e.l;
          const redFin = k % 3 === 0;
          surfaceBox(e, u, 0.43, 0.70, redFin ? 0.34 : 0.17, H - 0.88, redFin ? 0.56 : 0.40, redFin ? matBundaRed : matBundaGrey, fid);
        }
      }

      if (longEdges.length && kind === 'main') {
        const eCore = longEdges.reduce((a, b) => (a.l > b.l ? a : b));
        const uc = eCore.l * 0.53;
        surfaceBox(eCore, uc, 0.55, 0.82, 5.4, H - 1.30, 0.42, matCoreGlass, fid);
        surfaceBox(eCore, uc - 2.98, 0.66, 0.72, 0.48, H - 0.86, 0.58, matBundaRed, fid);
        surfaceBox(eCore, uc + 2.98, 0.66, 0.72, 0.48, H - 0.86, 0.58, matBundaRed, fid);
        surfaceBox(eCore, uc, 0.68, H - 0.58, 6.18, 0.34, 0.58, matBundaRed, fid);
        for (let fl = 0; fl < floors - 1; fl++) {
          const ya = 1.38 + fl * 3.12, yb = ya + 2.28;
          const ua = uc + (fl % 2 ? 1.85 : -1.85), ub = uc + (fl % 2 ? -1.85 : 1.85);
          const pa = eCore.fr.P(ua, -0.83), pb = eCore.fr.P(ub, -0.83);
          LMK.put(matSignWhite, tubeBetween([pa[0], ya, pa[1]], [pb[0], yb, pb[1]], 0.105, 5), fid);
          const pl = eCore.fr.P(ub, -0.84);
          LMK.put(matSignWhite, box(frame(pl[0], pl[1], Math.atan2(eCore.t[1], eCore.t[0])), 0, 0, yb - 0.08, 0.92, 0.16, 0.42), fid);
        }
      }

      if (kind === 'east' && longEdges.length) {
        const eEnt = longEdges.reduce((a, b) => {
          const sa = a.n[0] + a.n[1] * 0.22, sb = b.n[0] + b.n[1] * 0.22;
          return sa > sb ? a : b;
        });
        const ue = eEnt.l * 0.52;
        surfaceBox(eEnt, ue, 0.16, 0.72, 4.4, 1.86, 0.11, matBundaGlass, fid);
        surfaceBox(eEnt, ue, 0.92, 2.74, 5.6, 0.28, 1.95, matBundaWhite, fid);
        surfaceBox(eEnt, ue, 1.00, 2.50, 5.7, 0.12, 2.02, matBundaRed, fid);
        for (const du of [-2.28, 2.28]) {
          const pp = eEnt.fr.P(ue + du, -1.52);
          LMK.put(matBundaRed, cyl(pp[0], pp[1], PLINTH_EMBED_Y, 2.86, 0.11, 0.09, 8), fid);
        }
      }

      const f = spec.fr;
      const roofY = H + 0.20;
      if (kind === 'main') {
        /* Evidence-locked fifth facade: the satellite-readable dark membrane roof carries
           small white service penetrations and grouped utilities, not the unrelated
           SBM Sports Club barrel-vault basketball deck farther north. */
        LMK.put(matBundaWhite, box(f, -spec.L * 0.34, -spec.W * 0.18, roofY, 3.20, 2.05, 2.35), fid);
        LMK.put(matDarkCharc, box(f, -spec.L * 0.34, -spec.W * 0.18, roofY + 2.05, 3.30, 0.16, 2.45), fid);
        LMK.put(matBundaRed, box(f, -spec.L * 0.34, -spec.W * 0.18 - 1.21, roofY + 0.82, 1.05, 0.92, 0.08), fid);
        for (const [du, dv, lu, lv] of [
          [-9.8, 2.55, 2.20, 1.35], [-5.8, 2.48, 1.45, 1.10], [-1.2, 2.62, 2.00, 1.30],
          [4.1, 2.42, 1.35, 1.05], [8.8, 2.55, 2.10, 1.28],
        ]) {
          LMK.put(matSignWhite, box(f, du, dv, roofY + 0.02, lu, 0.34, lv), fid);
          LMK.put(matBundaGrey, box(f, du, dv, roofY + 0.36, lu + 0.12, 0.10, lv + 0.12), fid);
        }
        for (const [du, dv] of [[3.2, -2.65], [5.0, -2.65], [6.8, -2.65], [10.2, -2.55]]) {
          LMK.put(matBundaGrey, box(f, du, dv, roofY, 1.15, 0.72, 0.95), fid);
          LMK.put(matDarkCharc, box(f, du, dv - 0.51, roofY + 0.26, 0.86, 0.25, 0.06), fid);
        }
        for (const [du, dv] of [[-2.8, -2.75], [-0.9, -2.75]]) {
          const pp = f.P(du, dv);
          LMK.put(stoneLM, cyl(pp[0], pp[1], roofY, 1.18, 0.52, 0.48, 10), fid);
          LMK.put(matDarkCharc, cyl(pp[0], pp[1], roofY + 1.18, 0.12, 0.55, 0.55, 10), fid);
        }
        LMK.put(matPaveDark, box(f, 0, 0, roofY + 0.015, spec.L - 3.2, 0.045, 0.72), fid);
        for (const dv of [-spec.W * 0.5 + 0.20, spec.W * 0.5 - 0.20]) {
          LMK.put(matBundaGrey, box(f, 0, dv, roofY + 0.03, spec.L - 2.0, 0.12, 0.16), fid);
        }
      } else if (kind === 'middle') {
        /* Teal rooftop activity terrace visible in the satellite tile: small resilient
           deck and safety rail for a dense vocational-school site, not a fabricated
           full sport pitch. */
        LMK.put(matPaveDark, box(f, 0, 0, roofY + 0.01, spec.L - 1.35, 0.055, spec.W - 1.35), fid);
        LMK.put(matRoofTeal, box(f, -0.45, 0.18, roofY + 0.075, spec.L - 3.25, 0.045, spec.W - 3.15), fid);
        LMK.put(matPaintWhite, box(f, -0.45, 0.18, roofY + 0.13, 0.055, 0.018, spec.W - 3.35), fid);
        LMK.put(matPaintWhite, box(f, -0.45, 0.18, roofY + 0.13, spec.L - 3.45, 0.018, 0.055), fid);
        for (const dv of [-spec.W * 0.5 + 0.58, spec.W * 0.5 - 0.58]) {
          LMK.put(matDarkCharc, box(f, 0, dv, roofY + 0.12, spec.L - 1.25, 0.065, 0.065), fid);
          LMK.put(matDarkCharc, box(f, 0, dv, roofY + 0.92, spec.L - 1.25, 0.065, 0.065), fid);
          for (let k = 0; k <= 5; k++) {
            const pu = -spec.L * 0.5 + 0.72 + (k / 5) * (spec.L - 1.44);
            LMK.put(matDarkCharc, box(f, pu, dv, roofY + 0.10, 0.055, 0.88, 0.055), fid);
          }
        }
        LMK.put(matBundaWhite, box(f, spec.L * 0.5 - 1.35, -spec.W * 0.5 + 1.35, roofY, 1.65, 1.55, 1.55), fid);
        LMK.put(matBundaRed, box(f, spec.L * 0.5 - 1.35, -spec.W * 0.5 + 0.54, roofY + 0.52, 0.82, 0.70, 0.07), fid);
      } else {
        /* East roof reads in z20 satellite as a dense tan deck with regular dark rows:
           a vocational-school roof nursery / planting terrace. Model the evidence as
           ordered planter troughs, pavers, irrigation, and access bulkhead. */
        LMK.put(matPebble, box(f, 0, 0, roofY + 0.005, spec.L - 1.30, 0.055, spec.W - 1.25), fid);
        for (const dv of [-3.65, -1.85, 0.0, 1.85, 3.65]) {
          LMK.put(matSoil, box(f, -0.45, dv, roofY + 0.08, spec.L - 4.15, 0.22, 0.50), fid);
          for (let k = 0; k < 12; k++) {
            const pu = -spec.L * 0.5 + 2.45 + k * ((spec.L - 4.9) / 11);
            LMK.put(k % 2 ? matTurf : matTurfLight, box(f, pu, dv, roofY + 0.28, 0.46, 0.38 + (k % 3) * 0.06, 0.42), fid);
          }
        }
        for (const dv of [-2.75, -0.92, 0.92, 2.75]) {
          LMK.put(matPaveDark, box(f, -0.45, dv, roofY + 0.065, spec.L - 3.50, 0.035, 0.28), fid);
        }
        for (const dv of [-4.55, 4.55]) {
          const pa = f.P(-spec.L * 0.5 + 1.2, dv), pb = f.P(spec.L * 0.5 - 1.2, dv);
          LMK.put(matDarkCharc, tubeBetween([pa[0], roofY + 0.18, pa[1]], [pb[0], roofY + 0.18, pb[1]], 0.026, 5), fid);
        }
        LMK.put(matBundaWhite, box(f, spec.L * 0.5 - 1.25, spec.W * 0.5 - 1.28, roofY, 1.55, 1.42, 1.48), fid);
        LMK.put(matDarkCharc, box(f, spec.L * 0.5 - 1.25, spec.W * 0.5 - 1.28, roofY + 1.42, 1.65, 0.12, 1.58), fid);
      }

      if (kind === 'main') {
        const eLong = edges(ring, 0.1).reduce((a, b) => (a.l > b.l ? a : b));
        const mx = (eLong.a[0] + eLong.b[0]) * 0.5, mz = (eLong.a[1] + eLong.b[1]) * 0.5;
        put3DText(LMK, matSignWhite, 'SMK BUNDA MULIA 1', mx + eLong.n[0] * 0.30, H - 1.20, mz + eLong.n[1] * 0.30, eLong.n[0], eLong.n[1], 0.42, 0.14, fid, 0.10, 0.12);
      }
    });
  };

  const putBundaGroundCampus = () => {
    buildBundaBlock('w501876125', 10.5, 'main');
    buildBundaBlock('w501876124', 7.0, 'middle');
    buildBundaBlock('w501876123', 7.4, 'east');

    /* Dense-campus access truth: OSM has two short service throats ending directly at
       the east wing. There is no physical room for a car court or ground mini-soccer
       parcel here, so the design is a compressed white-wall / twin-black-gate edge. */
    const driveways = [
      { ox: -1511.0, oz: -1808.5, ix: -1527.5, iz: -1803.5 },
      { ox: -1509.5, oz: -1802.5, ix: -1527.5, iz: -1797.0 },
    ];
    for (const d of driveways) {
      const dx = d.ix - d.ox, dz = d.iz - d.oz, len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len;
      const cx = d.ix + ux * 2.35, cz = d.iz + uz * 2.35;
      const ang = Math.atan2(uz, ux);
      const fa = frame(cx, cz, ang);
      LMK.put(matPave, box(fa, 0, 0, 0.035, 5.7, 0.075, 3.28), -1);
      LMK.put(matPaveDark, box(fa, 0.10, 0, 0.116, 5.15, 0.022, 2.58), -1);
      LMK.put(spbuYel, box(fa, 0, -1.48, 0.142, 5.35, 0.018, 0.10), -1);
      LMK.put(matPaintWhite, box(fa, -2.28, 0, 0.145, 0.09, 0.018, 2.38), -1);
      pushOccRect(cx, cz, 3.2, 2.2);
    }

    const wallCx = -1525.5, wallCz = -1801.0, wallYaw = 1.25;
    const wf = frame(wallCx, wallCz, wallYaw);
    const putWhiteWallRun = (u0, u1) => {
      const um = (u0 + u1) * 0.5, len = u1 - u0;
      LMK.put(matAndesite, box(wf, um, 0, -0.12, len + 0.18, 0.40, 0.46), -1);
      LMK.put(matBundaWhite, box(wf, um, 0, 0.25, len, 1.46, 0.30), -1);
      LMK.put(matSignWhite, box(wf, um, 0, 1.69, len + 0.10, 0.16, 0.38), -1);
      const nPier = Math.max(1, Math.round(len / 3.8));
      for (let i = 0; i <= nPier; i++) {
        const pu = u0 + (i / nPier) * len;
        LMK.put(matBundaWhite, box(wf, pu, 0, 0.02, 0.44, 1.94, 0.44), -1);
        LMK.put(matAndesite, box(wf, pu, 0, 1.94, 0.54, 0.14, 0.54), -1);
      }
    };
    putWhiteWallRun(-10.6, -4.75);
    putWhiteWallRun(-1.25, 1.25);
    putWhiteWallRun(4.75, 10.6);

    const putBlackSlidingGate = u => {
      const gp = wf.P(u, 0);
      const gf = frame(gp[0], gp[1], wallYaw);
      LMK.put(matAndesite, box(gf, 0, 0.12, -0.08, 3.55, 0.16, 0.24), -1);
      for (const gu of [-1.62, 1.62]) {
        LMK.put(matBundaWhite, box(gf, gu, 0, 0.05, 0.44, 2.05, 0.44), -1);
        LMK.put(matAndesite, box(gf, gu, 0, 2.08, 0.54, 0.14, 0.54), -1);
      }
      LMK.put(matDarkCharc, box(gf, 0, -0.03, 0.42, 3.10, 0.14, 0.09), -1);
      LMK.put(matDarkCharc, box(gf, 0, -0.03, 1.48, 3.10, 0.12, 0.09), -1);
      LMK.put(matDarkCharc, box(gf, 0, -0.03, 1.84, 3.10, 0.10, 0.09), -1);
      for (let k = 0; k < 10; k++) {
        const gu = -1.36 + k * (2.72 / 9);
        LMK.put(matDarkCharc, box(gf, gu, -0.03, 0.42, 0.055, 1.43, 0.055), -1);
      }
      LMK.put(matBundaGrey, box(gf, -1.82, 0.42, 0.54, 0.34, 0.70, 0.42), -1);
      pushOccRect(gp[0], gp[1], 2.4, 2.1);
    };
    putBlackSlidingGate(-3.0);
    putBlackSlidingGate(3.0);

    const signP = wf.P(0, -0.27);
    const nx = Math.sin(wallYaw), nz = -Math.cos(wallYaw);
    put3DText(LMK, matDarkCharc, 'SMK BUNDA MULIA 1', signP[0] + nx * 0.05, 1.08, signP[1] + nz * 0.05, nx, nz, 0.135, 0.045, -1, 0.042, 0.055);

    const guardP = wf.P(4.35, 1.55);
    const gf = frame(guardP[0], guardP[1], wallYaw);
    LMK.put(matAndesite, box(gf, 0, 0, PLINTH_EMBED_Y, 1.46, 0.34, 1.46), -1);
    LMK.put(matBundaWhite, box(gf, 0, 0, 0.18, 1.24, 1.90, 1.24), -1);
    LMK.put(matBundaGlass, box(gf, 0, -0.66, 0.96, 0.86, 0.56, 0.07), -1);
    LMK.put(matBundaGrey, box(gf, 0, 0, 2.08, 1.52, 0.16, 1.52), -1);

    for (const [tx, tz, sc] of [[-1534.1, -1820.1, 1.08], [-1530.3, -1821.2, 1.02], [-1519.6, -1808.4, 0.96]]) {
      addTree(tx, tz, 'ketapang_tier', sc, 0.55);
    }
    urban.putPlanterBox(-1536.8, -1818.6, COURT_ANG, 4.4, 1.15, 0, -1);

    const c1 = Math.atan2(4.0, -13.5);
    putCar(-1516.8, -1806.5, c1, matWhiteClean, -1);
    for (let i = 0; i < 3; i++) {
      putScooter(-1517.0 - i * 1.10, -1800.1 + i * 0.34, c1 + Math.PI * 0.5 + (i - 1) * 0.05, i % 2 ? matDarkCharc : spbuRed, -1);
    }
  };

  const roadSampler = () => {
    const rec = ctx.REC?.r?.find(r => r.id === SANGAJI_ROAD_ID);
    if (!rec) return null;
    const pts = ctx.pts2(rec.p);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const at = s => {
      const L = cum[cum.length - 1];
      const q = Math.max(0, Math.min(L, s));
      let i = 1;
      while (i < cum.length - 1 && cum[i] < q) i++;
      const t = (q - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
      const a = pts[i - 1], b = pts[i];
      const x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      const dx = b[0] - a[0], dz = b[1] - a[1], dl = Math.hypot(dx, dz) || 1;
      return [x, z, dx / dl, dz / dl];
    };
    return { at, L: cum[cum.length - 1] };
  };

  const putZossLetters = (cx, cz, ang, fid = -1) => {
    const fg = frame(cx, cz, ang);
    const y = 0.462;
    const seg = (cu, cv, lu, lv, rot = 0) => {
      const pp = fg.P(cu, cv);
      LMK.put(matPaintWhite, box(frame(pp[0], pp[1], ang + rot), 0, 0, y, lu, 0.018, lv), fid);
    };
    const glyphZ = u0 => {
      seg(u0 + 0.40, 0, 0.13, 0.82);
      seg(u0 - 0.40, 0, 0.13, 0.82);
      seg(u0, 0, 0.78, 0.13, -0.72);
    };
    const glyphO = u0 => {
      seg(u0 + 0.40, 0, 0.13, 0.82);
      seg(u0 - 0.40, 0, 0.13, 0.82);
      seg(u0, -0.35, 0.72, 0.13);
      seg(u0,  0.35, 0.72, 0.13);
    };
    const glyphS = u0 => {
      seg(u0 + 0.40, 0, 0.13, 0.82);
      seg(u0, 0, 0.13, 0.76);
      seg(u0 - 0.40, 0, 0.13, 0.82);
      seg(u0 + 0.20, -0.35, 0.38, 0.13);
      seg(u0 - 0.20,  0.35, 0.38, 0.13);
    };
    glyphZ(1.42);
    glyphO(0.46);
    glyphS(-0.50);
    glyphS(-1.46);
  };

  const putZossPatch = (cx, cz, ang, fid = -1) => {
    const fp = frame(cx, cz, ang);
    LMK.put(matRoadRed, box(fp, 0, 0, 0.426, 3.25, 0.026, 5.38), fid);
    for (const du of [-1.56, 1.56]) {
      LMK.put(matPaintWhite, box(fp, du, 0, 0.455, 0.085, 0.018, 5.30), fid);
    }
    for (const dv of [-2.56, 2.56]) {
      LMK.put(matPaintWhite, box(fp, 0, dv, 0.455, 3.10, 0.018, 0.085), fid);
    }
    putZossLetters(cx, cz, ang, fid);
  };

  const putSangajiStreetscape = () => {
    const sm = roadSampler();
    if (!sm) return;
    const step = 7.5;
    for (let s = 0; s < sm.L - step; s += step) {
      const a = sm.at(s), b = sm.at(s + step);
      const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
      if (mz < -1842 || mz > -1728) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      const ux = dx / L, uz = dz / L;
      const nx = -uz, nz = ux;
      const ang = Math.atan2(dz, dx);
      const putStrip = (off, width, y, h, mat) => {
        const f = frame(mx + nx * off, mz + nz * off, ang);
        LMK.put(mat, box(f, 0, 0, y, L + 0.10, h, width), -1);
      };
      putStrip(4.72, 1.85, 0.285, 0.055, matPave);
      putStrip(4.86, 0.16, 0.348, 0.022, spbuYel);
      putStrip(-4.42, 1.48, 0.285, 0.052, matPave);
      putStrip(-4.42, 0.16, 0.348, 0.022, spbuYel);
      const nCurb = Math.max(2, Math.floor(L / 1.35));
      for (let k = 0; k < nCurb; k++) {
        const t = (k + 0.5) / nCurb;
        for (const side of [-1, 1]) {
          const px = a[0] + dx * t + nx * side * 3.02, pz = a[1] + dz * t + nz * side * 3.02;
          const fc = frame(px, pz, ang);
          LMK.put(k % 2 ? matDarkCharc : matWhiteClean, box(fc, 0, 0, -0.02, L / nCurb - 0.08, 0.47, 0.25), -1);
        }
      }
    }

    for (const zCross of [-1781.4, -1804.8]) {
      let bestS = 0, bestD = 1e9;
      for (let s = 0; s <= sm.L; s += 2.0) {
        const p = sm.at(s), d = Math.abs(p[1] - zCross);
        if (d < bestD) { bestD = d; bestS = s; }
      }
      const p = sm.at(bestS), ang = Math.atan2(p[3], p[2]);
      for (let k = -3; k <= 3; k++) {
        const cx = p[0] + p[2] * k * 0.55, cz = p[1] + p[3] * k * 0.55;
        LMK.put(matPaintWhite, box(frame(cx, cz, ang), 0, 0, 0.432, 0.34, 0.026, 5.85), -1);
      }
      for (const dir of [-1, 1]) {
        const cx = p[0] + p[2] * dir * 3.05, cz = p[1] + p[3] * dir * 3.05;
        putZossPatch(cx, cz, ang, -1);
      }
    }

    for (const [x0, z0, x1, z1, width] of [
      [-1504.0, -1782.5, -1509.5, -1781.0, 5.2],
      [-1511.0, -1808.5, -1524.5, -1804.5, 4.8],
      [-1509.5, -1802.5, -1523.5, -1798.5, 4.4],
    ]) {
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
      const ux = dx / len, uz = dz / len, throat = Math.min(8.2, len + 1.0);
      const cx = x0 + ux * throat * 0.48, cz = z0 + uz * throat * 0.48;
      const fa = frame(cx, cz, ang);
      LMK.put(matPave, box(fa, 0, 0, 0.34, throat, 0.095, width), -1);
      LMK.put(matPaveDark, box(fa, 0.8, 0, 0.445, throat * 0.62, 0.025, width - 1.0), -1);
      for (const sv of [-1, 1]) {
        LMK.put(spbuYel, box(fa, 0.4, sv * (width * 0.5 - 0.18), 0.455, throat * 0.72, 0.022, 0.12), -1);
      }
    }

    const poleZs = [-1834, -1809, -1784, -1759, -1736];
    const poles = [];
    for (const zTarget of poleZs) {
      let bestS = 0, bestD = 1e9;
      for (let s = 0; s <= sm.L; s += 2.5) {
        const p = sm.at(s), d = Math.abs(p[1] - zTarget);
        if (d < bestD) { bestD = d; bestS = s; }
      }
      const p = sm.at(bestS);
      const nx = -p[3], nz = p[2];
      const x = p[0] + nx * 5.35, z = p[1] + nz * 5.35;
      const yaw = Math.atan2(p[3], p[2]);
      const fp = frame(x, z, yaw);
      LMK.put(matCoolGrey, cyl(x, z, PLINTH_EMBED_Y, 8.2, 0.15, 0.11, 8), -1);
      LMK.put(matDarkCharc, box(fp, 0, 0, 7.40, 0.13, 0.11, 1.65), -1);
      LMK.put(matDarkCharc, box(fp, 0, 0, 6.72, 0.11, 0.10, 1.20), -1);
      LMK.put(matSignWhite, box(fp, 0, 0.16, 3.05, 0.36, 0.55, 0.25), -1);
      poles.push([x, z]);
    }
    for (let i = 1; i < poles.length; i++) {
      const a = poles[i - 1], b = poles[i];
      for (const [dy, off] of [[7.35, 0], [6.92, 0.30], [6.58, -0.30]]) {
        const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
        LMK.put(matDarkCharc, tubeBetween([a[0], dy, a[1]], [mx, dy - 0.34, mz], 0.035, 5), -1);
        LMK.put(matDarkCharc, tubeBetween([mx, dy - 0.34, mz], [b[0], dy, b[1]], 0.035, 5), -1);
      }
    }

    for (let z = -1838, i = 0; z <= -1732; z += 8.4, i++) {
      let bestS = 0, bestD = 1e9;
      for (let s = 0; s <= sm.L; s += 4) {
        const p = sm.at(s), d = Math.abs(p[1] - z);
        if (d < bestD) { bestD = d; bestS = s; }
      }
      const p = sm.at(bestS);
      const nx = -p[3], nz = p[2];
      const nearSmanGate = Math.abs(z + 1778) < 4.8, nearBundaGate = Math.abs(z + 1805) < 5.2;
      if (!nearSmanGate && !nearBundaGate) {
        addTree(p[0] + nx * 5.55, p[1] + nz * 5.55, i % 4 === 2 ? 'tabebuya_yel' : 'ketapang_tier', 1.00 + (i % 3) * 0.045, 0.32);
      }
      addTree(p[0] - nx * 5.05, p[1] - nz * 5.05, 'ketapang_tier', 0.94 + (i % 3) * 0.04, 0.34);
    }
  };

  putSmanShell();
  putSmanCourtyard();
  putSmanGateAndFence();
  putBundaGroundCampus();
  putSangajiStreetscape();

  if (ctx.CUSTOM_STERILE_RECTS) {
    ctx.CUSTOM_STERILE_RECTS.push(
      [-1562, -1540, -1798, -1780],
      [-1554, -1524, -1821, -1804],
    );
  }

}
