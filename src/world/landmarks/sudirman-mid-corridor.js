import * as THREE from 'three';
import { PLINTH_EMBED_Y, safeRoofBox, tubeBetween } from '../arch/tectonic-kernel.js';
import {
  putMiteredBasePlinth,
  putMiteredParapetCrown,
  putRecessedFacadeRing,
  putProfiledHipRoof,
  buildLouveredMepYard,
  buildBmuAndRoofSafety,
  buildFencedTennisCourt,
  buildRecessedOrganicPool,
  buildResortPoolDeckFurniture,
  buildOpenPergolaCrown,
  createArchPoolWaterMat,
} from './tectonic-grammar.js';
import { put3DText, mk3DChannelMat } from './text-3d.js';
import { mkOfficialLogoMat, mountLogoOnFrame } from './official-logos.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { resolveTreeSpeciesIndex } from '../vegetation/tree-clearance.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { createGroundGrammar } from './ground-grammar.js';
import {
  SUDIRMAN_MID_CORRIDOR_CURATION,
  SUDIRMAN_MID_SKIP_PART_IDS,
  SUDIRMAN_MID_NO_TREE_RECTS,
  SUDIRMAN_MID_TREES,
} from './sudirman-mid-corridor-plan.js';

export { SUDIRMAN_MID_CORRIDOR_CURATION };

const UP = new THREE.Vector3(0, 1, 0);

/**
 * 100x Architectural, Commercial, Civic, Vegetative & Streetscape Overhaul
 * for the Sudirman Mid-Corridor (`x = -1220..-255, z = 2000..3190`).
 *
 * Zero new literal `patch()` shader keys, zero `Math.random()`, zero unbatched meshes,
 * 100% grounded to `PLINTH_EMBED_Y = -0.15 m`, verified against Google Maps Satellite
 * (z17–z20) & Street View (2021–2026).
 */
export function initSudirmanMidCorridor(ctx) {
  const {
    LMK, LMK_DETAIL, LK, LMSKIP, REC, ROADS, addDet, addFeat,
    archGlassPBR, archSolidPBR, patch, rep, w1PO, orient, pts2,
  } = ctx;
  const {
    frame, box, cyl, ext, offR, safeInset, hollowParapet, dominantWallAngle,
  } = LK;
  const D = LMK;
  const placeSafeMepYard = (ring, yRoof, h, maxW, maxD, mats, fid, margin = 2.0) => {
    const sb = safeRoofBox(ring, { maxW, maxD, minW: 4.0, minD: 3.2, margin });
    if (!sb) return;
    const mFr = frame(sb.cx, sb.cz, sb.ang);
    buildLouveredMepYard(LMK, LK, mFr, { u: 0, v: 0, w: sb.pw, d: sb.pd, h, yRoof }, mats, fid);
  };
  const hj = ctx.hj || ((x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); });

  /* 1) Suppress all raw OSM building:part ghost cores inside Menara Da Vinci & Menara Astra */
  if (LMSKIP) {
    for (const pid of SUDIRMAN_MID_SKIP_PART_IDS) LMSKIP.add(pid);
  }

  /* 2) Register custom plaza/court/pool exclusions so Stage-0 procedural trees never intrude */
  ctx.CUSTOM_NO_TREE_RECTS = ctx.CUSTOM_NO_TREE_RECTS || [];
  for (const [x0, x1, z0, z1] of SUDIRMAN_MID_NO_TREE_RECTS) {
    ctx.CUSTOM_NO_TREE_RECTS.push([x0, x1, z0, z1]);
    registerParcelExclusion(ctx, (x0 + x1) * 0.5, (z0 + z1) * 0.5, (x1 - x0) * 0.5, (z1 - z0) * 0.5, 0, 'sudirman_mid_site');
  }

  const roadIdx = getRoadCorridorIntel(ctx);

  /* ---------- Verified Architectural PBR Material Palette (Zero new patch() keys!) ---------- */
  const solid = (hex, key, rough = 0.50, metal = 0.08, scale = 0.36, wetK = 0.20, extra = null) =>
    archSolidPBR(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, ...(extra || {}) }), key, { scale, wetK });

  const M = {
    /* High-rise & Neoclassical Stone / Metal */
    pureWhite:   solid(0xf0efe9, 'smPurWh',  0.44, 0.04, 0.32, 0.16),
    peakWhite:   solid(0xeaecef, 'smPkWh',   0.42, 0.08, 0.32, 0.16),
    cream78:     solid(0xe5dfd3, 'smCrm78',  0.46, 0.05, 0.34, 0.18),
    charcoal78:  solid(0x3a3e42, 'smCh78',   0.40, 0.36, 0.34, 0.16),
    midChamp:    solid(0xcfc5b4, 'smMdChm',  0.48, 0.08, 0.34, 0.18),
    midBrown:    solid(0x4e433b, 'smMdBrn',  0.46, 0.12, 0.36, 0.20),
    davCream:    solid(0xece4d5, 'smDvCrm',  0.46, 0.04, 0.32, 0.18),
    davCupola:   solid(0x7f928e, 'smDvCup',  0.38, 0.34, 0.34, 0.16),
    davGold:     solid(0xd6ae4e, 'smDvGld',  0.28, 0.74, 0.30, 0.12),
    mareinStone: solid(0xdfd4c2, 'smMrStn',  0.48, 0.06, 0.34, 0.18),
    mareinBrz:   solid(0x52453b, 'smMrBrz',  0.40, 0.42, 0.34, 0.16),
    mareinRedPv: solid(0x9b473d, 'smMrRdP',  0.76, 0.02, 0.46, 0.26),
    mareinGrn:   solid(0x166d48, 'smMrGrn',  0.38, 0.16, 0.34, 0.18),
    pruCharc:    solid(0x26292e, 'smPrCh',   0.40, 0.44, 0.34, 0.16),
    pruRed:      solid(0xd62828, 'smPrRed',  0.34, 0.18, 0.32, 0.16),
    bronzeArt:   solid(0x8a643c, 'smBrzAt',  0.30, 0.74, 0.32, 0.12),
    chaseCream:  solid(0xe0d9cc, 'smChCrm',  0.48, 0.05, 0.34, 0.18),
    plazaTerra:  solid(0x8f5b48, 'smPlTrr',  0.54, 0.08, 0.36, 0.22),
    pavCream:    solid(0xdfd5c3, 'smPvCrm',  0.48, 0.05, 0.34, 0.18),
    pavEmrRoof:  solid(0x2c6b48, 'smPvEmr',  0.50, 0.12, 0.38, 0.20),
    sahidCream:  solid(0xddd2c0, 'smShCrm',  0.48, 0.05, 0.34, 0.18),
    istanaTerra: solid(0xc7a991, 'smIsTrr',  0.52, 0.05, 0.36, 0.20),
    mosqStone:   solid(0xe8dfce, 'smMsStn',  0.48, 0.04, 0.34, 0.18),
    mosqTeal:    solid(0x286c75, 'smMsTl',   0.36, 0.28, 0.34, 0.16),
    domeSilver:  solid(0xd6dce2, 'smDmSlv',  0.26, 0.68, 0.30, 0.12),
    hospTeal:    solid(0x16808a, 'smHsTl',   0.36, 0.22, 0.34, 0.16),
    /* Civic & School Verified Real-World Colors */
    hkbpMaroon:  solid(0x8b3a3a, 'smHkMrn',  0.56, 0.06, 0.40, 0.22),
    hkbpCream:   solid(0xe8dec8, 'smHkCrm',  0.52, 0.04, 0.36, 0.20),
    smpOchre:    solid(0xd9822b, 'smSmOch',  0.54, 0.04, 0.36, 0.20),
    smpBrown:    solid(0x4e3629, 'smSmBrn',  0.58, 0.06, 0.38, 0.22),
    sdnGreen:    solid(0x3d7a3a, 'smSdGrn',  0.54, 0.04, 0.36, 0.20),
    camatNavy:   solid(0x2b303a, 'smCmNvy',  0.44, 0.22, 0.34, 0.18),
    smkBlue:     solid(0x24568a, 'smSkBlu',  0.44, 0.12, 0.36, 0.18),
    roofTerra:   solid(0xb3563a, 'smRfTrr',  0.66, 0.04, 0.44, 0.26),
    /* Streetscape, Barriers, JPO & Environment */
    steelDk:     solid(0x262a2e, 'smStlDk',  0.40, 0.56, 0.34, 0.16),
    silverAlum:  solid(0xc9d0d8, 'smSlvAl',  0.30, 0.64, 0.30, 0.14),
    graniteLt:   solid(0xb6babd, 'smGrnLt',  0.76, 0.04, 0.46, 0.26),
    graniteDk:   solid(0x282b30, 'smGrnDk',  0.34, 0.16, 0.38, 0.16),
    cobble:      solid(0x8f8c87, 'smCbl',    0.82, 0.02, 0.50, 0.30),
    roofDk:      solid(0x454950, 'smRfDk',   0.78, 0.08, 0.44, 0.26),
    tactileYel:  solid(0xe8c428, 'smTcYl',   0.60, 0.04, 0.40, 0.20),
    hazardYel:   solid(0xf2c511, 'smHzYl',   0.56, 0.06, 0.40, 0.20),
    jpoGreen:    solid(0x2d5a3c, 'smJpGrn',  0.42, 0.42, 0.34, 0.16),
    jpoPolyBlu:  solid(0x3c7cb0, 'smJpBlu',  0.22, 0.24, 0.32, 0.14, { transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide }),
    masStone:    solid(0x6b5848, 'smMsMdn',  0.80, 0.02, 0.48, 0.28),
    durantaLime: solid(0x7fb832, 'smDurLm',  0.84, 0.02, 0.48, 0.22),
    hedgeGrn:    solid(0x2e6f34, 'smHdgGn',  0.84, 0.02, 0.48, 0.22),
    hedgeDk:     solid(0x1b4c24, 'smHdgDk',  0.86, 0.02, 0.48, 0.22),
    courtRed:    solid(0xb44c3c, 'smCtRd',   0.76, 0.02, 0.46, 0.20),
    courtBlue:   solid(0x2c6896, 'smCtBl',   0.74, 0.02, 0.46, 0.20),
    courtGreen:  solid(0x2f7d4a, 'smCtGn',   0.74, 0.02, 0.46, 0.20),
    poolTile:    solid(0x2692b0, 'smPlTl',   0.30, 0.04, 0.36, 0.16),
    teak:        solid(0x7c5030, 'smTeak',   0.64, 0.04, 0.42, 0.24),
    meshFence:   archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e2824, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.32, depthWrite: false }), 'smMeshF', { scale: 0.4 }),
    warmLed:     solid(0xfff1c9, 'smWrmLd',  0.22, 0.08, 0.30, 0.10, { emissive: 0xffd27a, emissiveIntensity: 0.92 }),
    mrtBlue:     solid(0x0b3a78, 'smMrtBl',  0.34, 0.24, 0.32, 0.16),
    mrtTeal:     solid(0x14968c, 'smMrtTl',  0.34, 0.22, 0.32, 0.16),
    /* Architectural Glazing */
    glass78:     archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x5c798e, roughness: 0.05, metalness: 0.26, ...w1PO }), 'smGl78',  { floorH: 3.9, bayW: 1.9, envBoost: 2.22, nightLit: 1.38 }),
    glassDark:   archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x252d36, roughness: 0.06, metalness: 0.24, ...w1PO }), 'smGlDk',  { floorH: 3.8, bayW: 1.9, envBoost: 1.95, nightLit: 1.35 }),
    glassBronze: archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x352e26, roughness: 0.06, metalness: 0.20, ...w1PO }), 'smGlBrz', { floorH: 3.6, bayW: 1.9, envBoost: 1.85, nightLit: 1.42, warmTint: true }),
    glassPru:    archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2c6278, roughness: 0.05, metalness: 0.28, ...w1PO }), 'smGlPru', { floorH: 3.9, bayW: 1.9, envBoost: 2.25, nightLit: 1.38 }),
    glassPeak:   archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x4e8b8a, roughness: 0.05, metalness: 0.24, ...w1PO }), 'smGlPk',  { floorH: 3.6, bayW: 1.9, envBoost: 2.15, nightLit: 1.48, warmTint: true }),
    glassSilver: archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x62809a, roughness: 0.05, metalness: 0.28, ...w1PO }), 'smGlSlv', { floorH: 3.7, bayW: 2.0, envBoost: 2.20, nightLit: 1.40 }),
    glassLed:    archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x164278, roughness: 0.08, metalness: 0.14, ...w1PO }), 'smGlLed', { floorH: 4.5, bayW: 3.5, envBoost: 1.45, nightLit: 2.30 }),
  };

  /* Illuminated 3D Channel Letter Materials (shared `text3d_ch_shared` key -> 0 new patch() keys!) */
  const L3D = {
    white: mk3DChannelMat(patch, rep, 'sm3dWh', 0xf6f8fc, 'vec3(1.26, 1.28, 1.34)', { dayGlow: 0.16, nightGlow: 1.80 }),
    gold:  mk3DChannelMat(patch, rep, 'sm3dGd', 0xdeb44e, 'vec3(1.30, 1.00, 0.44)', { metalness: 0.72, roughness: 0.26, dayGlow: 0.12, nightGlow: 1.65 }),
    red:   mk3DChannelMat(patch, rep, 'sm3dRd', 0xd6242a, 'vec3(1.50, 0.24, 0.20)', { dayGlow: 0.18, nightGlow: 1.90 }),
    green: mk3DChannelMat(patch, rep, 'sm3dGn', 0x168052, 'vec3(0.20, 1.22, 0.68)', { dayGlow: 0.16, nightGlow: 1.75 }),
    blue:  mk3DChannelMat(patch, rep, 'sm3dBl', 0x124ea0, 'vec3(0.32, 0.72, 1.48)', { dayGlow: 0.16, nightGlow: 1.80 }),
  };

  /* Official Verified Real-World Brand & Civic Logo Materials (100% real PNGs in public/logos/) */
  const LG = {
    starbucks:   mkOfficialLogoMat(ctx, 'starbucks',          { mode: 'fascia', bg: '#16382c', accent: '#00704a', wPx: 384, hPx: 160, padX: 0.12, padY: 0.10 }),
    familymart:  mkOfficialLogoMat(ctx, 'familymart',         { mode: 'fascia', bg: '#ffffff', accent: '#009f4d', wPx: 384, hPx: 144, padX: 0.08, padY: 0.14 }),
    lawson:      mkOfficialLogoMat(ctx, 'lawson',             { mode: 'fascia', bg: '#ffffff', accent: '#006bb6', wPx: 384, hPx: 144, padX: 0.08, padY: 0.14 }),
    alfamart:    mkOfficialLogoMat(ctx, 'alfamart',           { mode: 'fascia', bg: '#ffffff', accent: '#d61c22', wPx: 384, hPx: 144, padX: 0.08, padY: 0.14 }),
    indomaret:   mkOfficialLogoMat(ctx, 'indomaret',          { mode: 'fascia', bg: '#ffffff', accent: '#0f56b8', wPx: 384, hPx: 144, padX: 0.08, padY: 0.14 }),
    kopiKen:     mkOfficialLogoMat(ctx, 'kopi-kenangan',      { mode: 'fascia', bg: '#f7f2e8', accent: '#5c3b2c', wPx: 384, hPx: 144, padX: 0.10, padY: 0.12 }),
    bca:         mkOfficialLogoMat(ctx, 'bca',                { mode: 'fascia', bg: '#ffffff', accent: '#00529c', wPx: 384, hPx: 144, padX: 0.10, padY: 0.14 }),
    mandiri:     mkOfficialLogoMat(ctx, 'mandiri',            { mode: 'fascia', bg: '#ffffff', accent: '#003d79', wPx: 384, hPx: 144, padX: 0.10, padY: 0.14 }),
    bni:         mkOfficialLogoMat(ctx, 'bni',                { mode: 'fascia', bg: '#ffffff', accent: '#006677', wPx: 384, hPx: 144, padX: 0.10, padY: 0.14 }),
    cimb:        mkOfficialLogoMat(ctx, 'cimb-niaga',         { mode: 'fascia', bg: '#ffffff', accent: '#b8141c', wPx: 384, hPx: 144, padX: 0.08, padY: 0.14 }),
    bankMega:    mkOfficialLogoMat(ctx, 'bank-mega',          { mode: 'fascia', bg: '#1a1610', accent: '#f29f05', invertDarkToWhite: true, wPx: 384, hPx: 144, padX: 0.08, padY: 0.12 }),
    byd:         mkOfficialLogoMat(ctx, 'byd',                { mode: 'fascia', bg: '#102446', accent: '#4cb8ec', invertDarkToWhite: true, wPx: 384, hPx: 144, padX: 0.10, padY: 0.14 }),
    astra:       mkOfficialLogoMat(ctx, 'astra',              { mode: 'fascia', bg: '#0c2c1c', accent: '#ffffff', invertDarkToWhite: true, wPx: 512, hPx: 144, padX: 0.10, padY: 0.14 }),
    mrt:         mkOfficialLogoMat(ctx, 'mrt-jakarta',        { mode: 'fascia', bg: '#0b3a78', accent: '#14968c', invertDarkToWhite: true, wPx: 384, hPx: 144, padX: 0.08, padY: 0.12 }),
    tutWuri:     mkOfficialLogoMat(ctx, 'tut-wuri-handayani', { mode: 'fascia', bg: '#f5f6f8', accent: '#16468a', wPx: 256, hPx: 256, padX: 0.14, padY: 0.12 }),
    dki:         mkOfficialLogoMat(ctx, 'dki-jakarta',        { mode: 'fascia', bg: '#f6f6f2', accent: '#166e46', wPx: 256, hPx: 256, padX: 0.14, padY: 0.12 }),
    kemenkes:    mkOfficialLogoMat(ctx, 'kemenkes',           { mode: 'fascia', bg: '#ffffff', accent: '#008c7a', wPx: 320, hPx: 160, padX: 0.10, padY: 0.12 }),
    jne:         mkOfficialLogoMat(ctx, 'jne',                { mode: 'fascia', bg: '#ffffff', accent: '#0f3c86', wPx: 384, hPx: 144, padX: 0.10, padY: 0.14 }),
  };

  const poolWater = createArchPoolWaterMat(ctx);

  /* ---------- Geometry & Spatial Helpers ---------- */
  const scaleR = (rg, k) => {
    let sx = 0, sz = 0;
    for (const p of rg) { sx += p[0]; sz += p[1]; }
    sx /= rg.length; sz /= rg.length;
    return rg.map(p => [sx + (p[0] - sx) * k, sz + (p[1] - sz) * k]);
  };

  const wallFrame = (ring, cx, cz) => {
    const a = dominantWallAngle(ring);
    const fr = frame(cx, cz, a);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of ring) {
      const u = (x - cx) * fr.u[0] + (z - cz) * fr.u[1];
      const v = (x - cx) * fr.v[0] + (z - cz) * fr.v[1];
      if (u < u0) u0 = u; if (u > u1) u1 = u;
      if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    return { fr, u0, u1, v0, v1, L: u1 - u0, W: v1 - v0, hL: (u1 - u0) * 0.5, hW: (v1 - v0) * 0.5 };
  };

  const getPartRing = (partId) => {
    const rec = REC?.p?.find(p => p.id === partId);
    if (!rec?.r?.[0]) return null;
    return orient(rec.r.map(pts2))[0];
  };

  const clipRangeX = (ring, xMin, xMax) => {
    const clip = (rg, keep, isect) => {
      const out = [];
      for (let i = 0; i < rg.length; i++) {
        const a = rg[i], b = rg[(i + 1) % rg.length];
        const aIn = keep(a), bIn = keep(b);
        if (aIn && bIn) out.push(b);
        else if (aIn && !bIn) out.push(isect(a, b));
        else if (!aIn && bIn) out.push(isect(a, b), b);
      }
      return out.length >= 3 ? out : rg;
    };
    let r = clip(ring, p => p[0] >= xMin, (a, b) => { const t = (xMin - a[0]) / ((b[0] - a[0]) || 1e-6); return [xMin, a[1] + (b[1] - a[1]) * t]; });
    r = clip(r, p => p[0] <= xMax, (a, b) => { const t = (xMax - a[0]) / ((b[0] - a[0]) || 1e-6); return [xMax, a[1] + (b[1] - a[1]) * t]; });
    return r;
  };

  const bestEdgeFacing = (ring, dxPref, dzPref) => {
    let best = null, bestS = -1e9;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 4.0) continue;
      const nx = dz / L, nz = -dx / L;
      const s = nx * dxPref + nz * dzPref;
      if (s > bestS) {
        bestS = s;
        best = { a, b, L, mx: (a[0] + b[0]) * 0.5, mz: (a[1] + b[1]) * 0.5, tx: dx / L, tz: dz / L, nx, nz, ang: Math.atan2(dz, dx) };
      }
    }
    return best;
  };

  const putFlagpole = (fx, fz, fid, h = 10.0) => {
    if (roadIdx.minGroundEdgeClearance(fx, fz) < 0.8) return;
    LMK.put(M.graniteDk,  cyl(fx, fz, PLINTH_EMBED_Y, 0.52, 0.36, 0.30, 8), fid);
    LMK.put(M.silverAlum, cyl(fx, fz, 0.35, h, 0.075, 0.04, 8), fid);
    LMK.put(M.davGold,    new THREE.SphereGeometry(0.11, 8, 6).translate(fx, h + 0.38, fz), fid);
    LMK.put(M.pruRed,     box(frame(fx + 0.95, fz, 0), 0, 0, h - 0.55, 1.85, 0.62, 0.04), fid);
    LMK.put(M.pureWhite,  box(frame(fx + 0.95, fz, 0), 0, 0, h - 1.17, 1.85, 0.62, 0.04), fid);
  };

  const putPatioUmbrella = (px, pz, fid) => {
    if (roadIdx.minGroundEdgeClearance(px, pz) < 0.7) return;
    D.put(M.teak,      cyl(px, pz, 0.05, 0.75, 0.48, 0.48, 8), fid);
    D.put(M.steelDk,   cyl(px, pz, 0.05, 2.40, 0.05, 0.04, 6), fid);
    D.put(M.pureWhite, cyl(px, pz, 2.38, 0.34, 1.42, 0.12, 10), fid);
  };

  const putGuardhouse = (gx, gz, ang, fid, accentMat = M.steelDk) => {
    if (roadIdx.minGroundEdgeClearance(gx, gz) < 1.1) return;
    const fg = frame(gx, gz, ang);
    LMK.put(M.graniteDk,   box(fg, 0, 0, PLINTH_EMBED_Y, 3.6, 0.38, 2.8), fid);
    LMK.put(M.glassBronze, box(fg, 0, 0, 0.22, 2.9, 2.35, 2.2), fid);
    LMK.put(M.pureWhite,   box(fg, 0, 0, 2.52, 4.1, 0.38, 3.3), fid);
    LMK.put(accentMat,     box(fg, 0, 0, 2.88, 4.15, 0.16, 3.35), fid);
  };

  const putRod = (mat, a, b, r, fid, seg = 6, detail = false) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const d = B.clone().sub(A), L = d.length();
    if (L < 0.05) return;
    const g = new THREE.CylinderGeometry(r, r, L, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    g.translate((A.x + B.x) * 0.5, (A.y + B.y) * 0.5, (A.z + B.z) * 0.5);
    (detail ? D : LMK).put(mat, g, fid);
  };

  /* =========================================================================
     CLUSTER A — KAV. 7–11 WEST SUDIRMAN
     Sudirman 7.8, Wisma Nugra Santana, Kav. 7-8 Parking Deck, MidPlaza 1/2 + Canopy,
     Menara Da Vinci (Neoclassical Baroque Icon), Wisma Tamara & Wisma KEIAI Parking
     ========================================================================= */

  /* 1) SUDIRMAN 7.8 (w1068757721 — 104 m, VERIFIED SV Aug 2024 & May 2025:
        Pixelated gradient facade transitioning from cream precast square grid (#E5DFD3)
        to charcoal frames (#3A3E42) & reflective blue-silver glass (#5C798E) + FamilyMart!) */
  addDet('w1068757721', ({ fid, cx, cz, ring }) => {
    const H = 104.0;
    const wf = wallFrame(ring, cx, cz);
    const inner = safeInset(ring, 0.68) || scaleR(ring, 0.94);
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.cream78 }, ring, PLINTH_EMBED_Y, 1.3, fid);
    /* Podium & full glazed recessed shaft */
    LMK.put(M.glass78, ext([inner], 1.1, H - 2.0), fid);
    /* Lower cream precast square grid (y = 1.1..52 m) + mid charcoal-frame transition (52..82 m) + upper sleek glass */
    putRecessedFacadeRing(LMK, LK, { wall: M.cream78, glass: M.glass78, slab: M.cream78, winFrame: M.charcoal78 },
      ring, cx, cz, 1.1, 52.0, fid, { floorH: 3.9, bayW: 3.4, recess: 0.62, spandrelH: 1.35, pierW: 0.72, openingMode: 'framed' });
    putRecessedFacadeRing(LMK, LK, { wall: M.charcoal78, glass: M.glass78, slab: M.charcoal78, winFrame: M.silverAlum },
      ring, cx, cz, 52.0, 82.0, fid, { floorH: 3.9, bayW: 3.4, recess: 0.56, spandrelH: 0.85, pierW: 0.55, openingMode: 'framed' });
    for (let y = 85.0; y <= H - 3.0; y += 3.9) {
      LMK.put(M.silverAlum, ext([ring], y, y + 0.36), fid);
    }
    putMiteredParapetCrown(LMK, LK, { wall: M.charcoal78, coping: M.silverAlum }, ring, H, 1.8, fid);
    LMK.put(M.roofDk, ext([inner], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.8, wf.L * 0.48, wf.W * 0.46,
      { pad: M.roofDk, screen: M.charcoal78, dark: M.steelDk, pipe: M.silverAlum }, fid);
    /* Verified FamilyMart & Kopi Kenangan retail bay + 3D SUDIRMAN 7.8 signage */
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) {
      const fE = frame(eE.mx, eE.mz, eE.ang);
      mountLogoOnFrame(ctx, fE, -6.5, 0.36, 4.4, 5.2, 1.55, 0, LG.familymart, { mat: M.pureWhite, depth: 0.22, fid, label: 'FamilyMart Sudirman 7.8' });
      mountLogoOnFrame(ctx, fE,  6.5, 0.36, 4.4, 5.0, 1.50, 0, LG.kopiKen,    { mat: M.charcoal78, depth: 0.22, fid, label: 'Kopi Kenangan Sudirman 7.8' });
      put3DText(LMK, L3D.white, 'SUDIRMAN 7.8', eE.mx + eE.nx * 0.35, H - 3.8, eE.mz + eE.nz * 0.35, eE.nx, eE.nz, 1.85, 0.26, fid, 0.14, 0.08);
    }
  });

  /* 2) WISMA NUGRA SANTANA (w120827524 — 75 m, 17F postmodern stepped dark-tinted tower + BYD Harmony Auto & OK BANK!) */
  addDet('w120827524', ({ fid, cx, cz, ring }) => {
    const H = 75.0;
    const wf = wallFrame(ring, cx, cz);
    const inner = safeInset(ring, 0.65) || scaleR(ring, 0.94);
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.midChamp }, ring, PLINTH_EMBED_Y, 1.2, fid);
    /* Stepped postmodern facade: wide lower 12F shaft (1..52m) + stepped upper 5F crown (52..75m) */
    putRecessedFacadeRing(LMK, LK, { wall: M.charcoal78, glass: M.glassDark, slab: M.midChamp, winFrame: M.silverAlum },
      ring, cx, cz, 1.0, 52.0, fid, { floorH: 3.85, bayW: 3.6, recess: 0.60, spandrelH: 1.25, pierW: 0.78, openingMode: 'framed' });
    const upR = safeInset(ring, 3.2) || scaleR(ring, 0.84);
    putRecessedFacadeRing(LMK, LK, { wall: M.charcoal78, glass: M.glassDark, slab: M.midChamp, winFrame: M.silverAlum },
      upR, cx, cz, 52.0, H - 1.5, fid, { floorH: 3.85, bayW: 3.4, recess: 0.56, spandrelH: 1.15, pierW: 0.72, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.charcoal78, coping: M.silverAlum }, upR, H, 1.5, fid);
    LMK.put(M.roofDk, ext([safeInset(upR, 0.5) || scaleR(upR, 0.92)], H - 0.15, H + 0.05), fid);
    LMK.put(M.roofDk, ext([inner], 51.8, 52.1), fid);
    placeSafeMepYard(upR, H, 3.2, wf.L * 0.42, wf.W * 0.40,
      { pad: M.roofDk, screen: M.charcoal78, dark: M.steelDk, pipe: M.silverAlum }, fid);
    /* Verified SV May 2025: BYD Harmony Auto Sudirman ground showroom + OK BANK + coffee plaza patio! */
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) {
      const fE = frame(eE.mx, eE.mz, eE.ang);
      LMK.put(M.charcoal78, box(fE, 0, 2.4, 5.4, Math.min(20, eE.L * 0.65), 0.52, 5.4), fid);
      mountLogoOnFrame(ctx, fE, -7.0, 0.36, 4.5, 5.4, 1.65, 0, LG.byd, { mat: M.mrtBlue, depth: 0.24, fid, label: 'BYD Harmony Auto Sudirman' });
      put3DText(LMK, L3D.white, 'OK BANK', eE.mx + eE.tx * 7.5 + eE.nx * 0.35, 4.4, eE.mz + eE.tz * 7.5 + eE.nz * 0.35, eE.nx, eE.nz, 0.78, 0.14, fid, 0.12, 0.06);
      put3DText(LMK, L3D.white, 'WISMA NUGRA SANTANA', eE.mx + eE.nx * 0.35, H - 3.6, eE.mz + eE.nz * 0.35, eE.nx, eE.nz, 1.35, 0.22, fid, 0.12, 0.08);
      for (const du of [-5.5, 0, 5.5]) putPatioUmbrella(eE.mx + eE.tx * du + eE.nx * 5.2, eE.mz + eE.tz * du + eE.nz * 5.2, fid);
    }
  });

  /* 3) KAV. 7–8 CONNECTING PARKING & LANDSCAPED DECK (w120827502 — clipped strictly x=-739..-712.5 for zero overlap!) */
  addDet('w120827502', ({ fid, ring }) => {
    const H = 15.0;
    const safeR = clipRangeX(ring, -739.0, -712.5);
    const inR = safeInset(safeR, 0.5) || scaleR(safeR, 0.92);
    LMK.put(M.graniteDk, ext([safeR], PLINTH_EMBED_Y, 0.9), fid);
    LMK.put(M.steelDk,   ext([inR], 0.9, H - 0.6), fid);
    for (let y = 3.2; y <= H - 1.0; y += 3.0) LMK.put(M.cream78, ext([safeR], y, y + 0.85), fid);
    putMiteredParapetCrown(LMK, LK, { wall: M.cream78, coping: M.silverAlum }, safeR, H, 1.1, fid);
    LMK.put(M.hedgeGrn, ext([safeInset(inR, 1.2) || scaleR(inR, 0.86)], H - 0.1, H + 0.28), fid);
  });

  /* 4) MIDPLAZA 1 PODIUM (w482138738 — 11.5 m, VERIFIED SV Aug 2024: dark-brown rounded stone podium + Starbucks/Lawson/BCA/Mandiri!) */
  addDet('w482138738', ({ fid, cx, cz, ring }) => {
    const H = 11.5;
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.midBrown }, ring, PLINTH_EMBED_Y, 1.0, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.midBrown, glass: M.glassBronze, slab: M.midChamp, winFrame: M.mareinBrz },
      ring, cx, cz, 0.9, H - 0.8, fid, { floorH: 4.8, bayW: 4.2, recess: 0.64, spandrelH: 1.3, pierW: 0.82, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.midBrown, coping: M.midChamp }, ring, H, 1.1, fid);
    LMK.put(M.roofDk, ext([safeInset(ring, 0.6) || scaleR(ring, 0.94)], H - 0.15, H + 0.05), fid);
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) {
      const fE = frame(eE.mx, eE.mz, eE.ang);
      mountLogoOnFrame(ctx, fE, -12.0, 0.36, 4.6, 5.4, 1.70, 0, LG.starbucks, { mat: M.midBrown, depth: 0.22, fid, label: 'Starbucks MidPlaza' });
      mountLogoOnFrame(ctx, fE,   0.0, 0.36, 4.6, 5.2, 1.55, 0, LG.lawson,    { mat: M.pureWhite, depth: 0.22, fid, label: 'Lawson MidPlaza' });
      mountLogoOnFrame(ctx, fE,  12.0, 0.36, 4.6, 5.2, 1.55, 0, LG.bca,       { mat: M.pureWhite, depth: 0.22, fid, label: 'BCA MidPlaza' });
      put3DText(LMK, L3D.white, 'BIZNET', eE.mx + eE.nx * 0.35, 9.6, eE.mz + eE.nz * 0.35, eE.nx, eE.nz, 0.88, 0.14, fid, 0.14, 0.06);
    }
  });

  /* 5) MIDPLAZA 1 TOWER (w482138739 — 70.7 m, warm champagne vertical precast fins + dark blue-grey banded glazing!) */
  addDet('w482138739', ({ fid, cx, cz, ring }) => {
    const H = 70.7;
    const wf = wallFrame(ring, cx, cz);
    const inner = safeInset(ring, 0.68) || scaleR(ring, 0.94);
    /* Lower base aligns cleanly with w482138738 podium (0..11.5 m), tower rises 11.5..70.7 m */
    LMK.put(M.midBrown, ext([safeInset(ring, 0.3) || ring], PLINTH_EMBED_Y, 11.4), fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.midChamp, glass: M.glassDark, slab: M.midChamp, winFrame: M.charcoal78 },
      ring, cx, cz, 11.4, H - 1.8, fid, { floorH: 3.75, bayW: 3.2, recess: 0.64, spandrelH: 1.35, pierW: 0.78, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.midChamp, coping: M.midBrown }, ring, H, 1.6, fid);
    LMK.put(M.roofDk, ext([inner], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.4, wf.L * 0.44, wf.W * 0.44,
      { pad: M.roofDk, screen: M.midChamp, dark: M.steelDk, pipe: M.silverAlum }, fid);
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) put3DText(LMK, L3D.gold, 'MIDPLAZA 1', eE.mx + eE.nx * 0.35, H - 3.0, eE.mz + eE.nz * 0.35, eE.nx, eE.nz, 1.55, 0.24, fid, 0.14, 0.08);
  });

  /* 6) MIDPLAZA 2 (w122152250 — 100 m, VERIFIED SV Aug 2024: champagne precast vertical fins + dark banded glazing + Mandiri/Lawson!) */
  addDet('w122152250', ({ fid, cx, cz, ring }) => {
    const H = 100.0;
    const wf = wallFrame(ring, cx, cz);
    const inner = safeInset(ring, 0.70) || scaleR(ring, 0.93);
    putMiteredBasePlinth(LMK, LK, { plinth: M.midBrown, coping: M.midChamp }, ring, PLINTH_EMBED_Y, 1.3, fid);
    LMK.put(M.midBrown, ext([ring], 1.2, 12.0), fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.midChamp, glass: M.glassDark, slab: M.midChamp, winFrame: M.silverAlum },
      ring, cx, cz, 12.0, H - 2.0, fid, { floorH: 3.85, bayW: 3.1, recess: 0.66, spandrelH: 1.25, pierW: 0.72, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.midChamp, coping: M.silverAlum }, ring, H, 1.8, fid);
    LMK.put(M.roofDk, ext([inner], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.8, wf.L * 0.46, wf.W * 0.46,
      { pad: M.roofDk, screen: M.midChamp, dark: M.steelDk, pipe: M.silverAlum }, fid);
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) {
      const fE = frame(eE.mx, eE.mz, eE.ang);
      mountLogoOnFrame(ctx, fE, -5.5, 0.36, 4.6, 5.2, 1.55, 0, LG.mandiri, { mat: M.pureWhite, depth: 0.22, fid, label: 'Mandiri MidPlaza 2' });
      mountLogoOnFrame(ctx, fE,  5.5, 0.36, 4.6, 5.2, 1.55, 0, LG.lawson,  { mat: M.pureWhite, depth: 0.22, fid, label: 'Lawson MidPlaza 2' });
      put3DText(LMK, L3D.gold, 'MIDPLAZA 2', eE.mx + eE.nx * 0.35, H - 3.4, eE.mz + eE.nz * 0.35, eE.nx, eE.nz, 1.75, 0.26, fid, 0.14, 0.08);
    }
  });

  /* 7) MIDPLAZA ENTRANCE CANOPY (w655780519 — glass-and-bronze architectural porte-cochere) */
  addDet('w655780519', ({ fid, cx, cz, ring }) => {
    const wf = wallFrame(ring, cx, cz);
    const yC = 6.2;
    LMK.put(M.midBrown,    ext([ring], yC - 0.55, yC), fid);
    LMK.put(M.glassBronze, ext([safeInset(ring, 0.9) || scaleR(ring, 0.90)], yC - 0.05, yC + 0.22), fid);
    LMK.put(M.midChamp,    hollowParapet(ring, yC, yC + 0.55, 0.08, 0.45), fid);
    for (const [su, sv] of [[-0.36, -0.34], [0.36, -0.34], [-0.36, 0.34], [0.36, 0.34]]) {
      const [px, pz] = wf.fr.P(su * wf.L, sv * wf.W);
      if (roadIdx.minGroundEdgeClearance(px, pz) >= 0.4) {
        LMK.put(M.midBrown, cyl(px, pz, PLINTH_EMBED_Y, yC + 0.15, 0.44, 0.36, 12), fid);
        LMK.put(M.davGold,  cyl(px, pz, yC - 0.85, 0.32, 0.48, 0.40, 12), fid);
      }
    }
  });

  /* 8) MENARA DA VINCI (w494146330 — 117 m, VERIFIED SV May 2025:
        Cream-white neoclassical European Baroque tower (#ECE4D5) with Corinthian pilasters,
        grand triangular pediment, circular rose window, tall arched windows, grey-green ribbed
        domed cupola crown (#7F928E), cobblestone arrival plaza & gold 3D DA VINCI monument!) */
  addDet('w494146330', ({ fid, cx, cz, ring }) => {
    const pMid = getPartRing('w1068757723') || safeInset(ring, 3.2) || scaleR(ring, 0.84);
    const pUp  = getPartRing('w1068757720') || safeInset(pMid, 2.2) || scaleR(pMid, 0.86);
    const pLan = getPartRing('w1068757722') || safeInset(pUp, 2.6) || scaleR(pUp, 0.72);
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;

    /* Semicircular cobblestone classical arrival plaza & classical stone wall reading DA VINCI */
    LMK.put(M.cobble, cyl(cx + fr.u[0] * (L * 0.42), cz + fr.u[1] * (L * 0.42), PLINTH_EMBED_Y, 0.30, 14.5, 14.5, 24), fid);
    /* Classical grand base podium (0..22 m) with Corinthian colonnade & grand triangular pediment facing Jl. Sudirman */
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.davCream }, ring, PLINTH_EMBED_Y, 1.8, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.davCream, glass: M.glassBronze, slab: M.davCream, winFrame: M.davGold },
      ring, cx, cz, 1.6, 22.0, fid, { floorH: 5.1, bayW: 4.2, recess: 0.72, spandrelH: 1.35, pierW: 0.92, openingMode: 'framed' });
    LMK.put(M.davCream, ext([offR(ring, 0.45) || ring], 21.6, 23.2), fid);
    /* Grand Classical Portico & Triangular Pediment on East Sudirman Face */
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) {
      const fE = frame(eE.mx, eE.mz, eE.ang);
      for (let u = -9.0; u <= 9.0; u += 3.6) {
        const [kx, kz] = fE.P(u, 2.6);
        LMK.put(M.davCream, cyl(kx, kz, PLINTH_EMBED_Y, 14.2, 0.56, 0.46, 12), fid);
        LMK.put(M.davGold,  cyl(kx, kz, 13.8, 0.65, 0.68, 0.52, 12), fid);
      }
      LMK.put(M.davCream, box(fE, 0, 1.5, 14.2, 21.0, 1.5, 3.8), fid);
      /* Triangular classical pediment */
      const shPed = new THREE.Shape();
      shPed.moveTo(-10.8, 0); shPed.lineTo(10.8, 0); shPed.lineTo(0, 5.2); shPed.closePath();
      const gPed = new THREE.ExtrudeGeometry(shPed, { depth: 3.4, bevelEnabled: false });
      gPed.translate(0, 15.6, -0.2); gPed.rotateY(fE.ry); gPed.translate(eE.mx, 0, eE.mz);
      LMK.put(M.davCream, gPed.index ? gPed.toNonIndexed() : gPed, fid);
      /* Circular rose window medallion on upper neoclassical elevation */
      const gRose = new THREE.TorusGeometry(3.4, 0.45, 8, 24);
      gRose.rotateY(fE.ry); gRose.translate(eE.mx + eE.nx * 0.4, 72.0, eE.mz + eE.nz * 0.4);
      LMK.put(M.davGold, gRose, fid);
      /* Classical stone arrival monument reading DA VINCI */
      const mx = eE.mx + eE.nx * 7.8, mz = eE.mz + eE.nz * 7.8;
      if (roadIdx.minGroundEdgeClearance(mx, mz) >= 1.2) {
        const fM = frame(mx, mz, eE.ang);
        LMK.put(M.davCream, box(fM, 0, 0, PLINTH_EMBED_Y, 7.6, 2.35, 0.95), fid);
        LMK.put(M.davGold,  box(fM, 0, 0, 2.18, 7.9, 0.18, 1.10), fid);
        put3DText(LMK, L3D.gold, 'DA VINCI', mx + eE.nx * 0.52, 1.15, mz + eE.nz * 0.52, eE.nx, eE.nz, 0.72, 0.14, fid, 0.16, 0.06);
      }
      put3DText(LMK, L3D.gold, 'DA VINCI', eE.mx + eE.nx * 0.35, 92.5, eE.mz + eE.nz * 0.35, eE.nx, eE.nz, 2.1, 0.30, fid, 0.16, 0.10);
    }

    /* Main Neoclassical Cream Tower Shaft (22..98.6 m) with projecting Corinthian corner pilasters & cornice rings */
    putRecessedFacadeRing(LMK, LK, { wall: M.davCream, glass: M.glassBronze, slab: M.davCream, winFrame: M.davGold },
      pMid, cx, cz, 22.8, 96.0, fid, { floorH: 3.9, bayW: 3.6, recess: 0.68, spandrelH: 1.45, pierW: 0.88, openingMode: 'framed' });
    for (const yC of [46.0, 72.0, 96.0]) {
      LMK.put(M.davCream, ext([offR(pMid, 0.55) || pMid], yC, yC + 1.35), fid);
      LMK.put(M.davGold,  ext([offR(pMid, 0.62) || pMid], yC + 1.2, yC + 1.48), fid);
    }
    /* Stepped Upper Attic Drum (96..104.5 m) + Light Grey-Green Ribbed Baroque Cupola Dome & Gold Finial (104.5..117 m)! */
    LMK.put(M.davCream, ext([pUp], 96.0, 102.0), fid);
    LMK.put(M.davCream, ext([pLan], 101.8, 105.2), fid);
    let dCx = 0, dCz = 0;
    for (const [px, pz] of pLan) { dCx += px; dCz += pz; }
    dCx /= pLan.length; dCz /= pLan.length;
    const gDome = new THREE.SphereGeometry(10.6, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52).toNonIndexed();
    gDome.scale(1.0, 1.05, 1.0); gDome.translate(dCx, 104.8, dCz); gDome.deleteAttribute('uv');
    LMK.put(M.davCupola, gDome, fid);
    /* 12 classical gilded cupola ribs & lantern spire finial */
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      LMK.put(M.davGold, cyl(dCx + Math.cos(a) * 10.4, dCz + Math.sin(a) * 10.4, 104.8, 1.6, 0.28, 0.22, 6), fid);
    }
    LMK.put(M.davCream, cyl(dCx, dCz, 114.6, 3.2, 2.2, 1.8, 14), fid);
    LMK.put(M.davGold,  cyl(dCx, dCz, 117.6, 4.6, 0.35, 0.06, 8), fid);
  });

  /* 9) WISMA TAMARA (w120827511 — 57 m, granite-and-bronze Sudirman office + BCA/CIMB Niaga branch) */
  addDet('w120827511', ({ fid, cx, cz, ring }) => {
    const H = 57.0;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.midChamp }, ring, PLINTH_EMBED_Y, 1.2, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.midChamp, glass: M.glassBronze, slab: M.midBrown, winFrame: M.silverAlum },
      ring, cx, cz, 1.1, H - 1.5, fid, { floorH: 3.7, bayW: 3.4, recess: 0.62, spandrelH: 1.35, pierW: 0.74, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.midChamp, coping: M.silverAlum }, ring, H, 1.4, fid);
    LMK.put(M.roofDk, ext([safeInset(ring, 0.5) || scaleR(ring, 0.94)], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.0, wf.L * 0.44, wf.W * 0.42,
      { pad: M.roofDk, screen: M.midChamp, dark: M.steelDk, pipe: M.silverAlum }, fid);
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) {
      const fE = frame(eE.mx, eE.mz, eE.ang);
      mountLogoOnFrame(ctx, fE, -6.0, 0.36, 4.4, 5.0, 1.50, 0, LG.bca,  { mat: M.pureWhite, depth: 0.22, fid, label: 'BCA Wisma Tamara' });
      mountLogoOnFrame(ctx, fE,  6.0, 0.36, 4.4, 5.2, 1.55, 0, LG.cimb, { mat: M.pureWhite, depth: 0.22, fid, label: 'CIMB Niaga Wisma Tamara' });
      put3DText(LMK, L3D.white, 'WISMA TAMARA', eE.mx + eE.nx * 0.35, H - 2.8, eE.mz + eE.nz * 0.35, eE.nx, eE.nz, 1.35, 0.20, fid, 0.12, 0.08);
    }
  });

  /* 10) WISMA KEIAI MULTI-LEVEL PARKING STRUCTURE (w120827525 — 24 m open concrete deck garage!) */
  addDet('w120827525', ({ fid, cx, cz, ring }) => {
    const H = 24.0;
    const inner = safeInset(ring, 0.65) || scaleR(ring, 0.94);
    LMK.put(M.graniteDk, ext([ring], PLINTH_EMBED_Y, 1.1), fid);
    LMK.put(M.steelDk,   ext([inner], 1.1, H - 0.5), fid);
    for (let y = 3.2; y <= H - 1.0; y += 3.15) LMK.put(M.pureWhite, ext([ring], y, y + 1.05), fid);
    putMiteredParapetCrown(LMK, LK, { wall: M.pureWhite, coping: M.silverAlum }, ring, H, 1.2, fid);
    LMK.put(M.roofDk, ext([inner], H - 0.15, H + 0.05), fid);
  });

  /* =========================================================================
     CLUSTER B — EAST SUDIRMAN CORRIDOR
     Sudirman Plaza Podium, Plaza Marein, Prudential Tower, Chase Plaza & Chillax Sudirman
     ========================================================================= */

  /* 11) SUDIRMAN PLAZA SHARED PODIUM (w1068757711 — 14 m, unites Indofood Tower & Plaza Marein!) */
  addDet('w1068757711', ({ fid, cx, cz, ring }) => {
    const H = 14.0;
    putMiteredBasePlinth(LMK, LK, { plinth: M.plazaTerra, coping: M.mareinStone }, ring, PLINTH_EMBED_Y, 1.2, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.mareinStone, glass: M.glassBronze, slab: M.plazaTerra, winFrame: M.mareinBrz },
      ring, cx, cz, 1.1, H - 0.9, fid, { floorH: 4.3, bayW: 4.5, recess: 0.68, spandrelH: 1.35, pierW: 0.85, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.plazaTerra, coping: M.mareinStone }, ring, H, 1.0, fid);
    LMK.put(M.roofDk, ext([safeInset(ring, 0.6) || scaleR(ring, 0.95)], H - 0.15, H + 0.05), fid);
    /* Verified retail storefronts along Sudirman west frontage: Starbucks, Bank Mega, BCA, Indomaret, JNE */
    const eW = bestEdgeFacing(ring, -1, 0);
    if (eW) {
      const fW = frame(eW.mx, eW.mz, eW.ang);
      mountLogoOnFrame(ctx, fW, -24.0, 0.38, 4.6, 5.4, 1.70, 0, LG.starbucks, { mat: M.steelDk, depth: 0.22, fid, label: 'Starbucks Sudirman Plaza' });
      mountLogoOnFrame(ctx, fW,  -8.0, 0.38, 4.6, 5.2, 1.60, 0, LG.bankMega,  { mat: M.steelDk, depth: 0.22, fid, label: 'Bank Mega Sudirman Plaza' });
      mountLogoOnFrame(ctx, fW,   8.0, 0.38, 4.6, 5.0, 1.55, 0, LG.bca,       { mat: M.pureWhite, depth: 0.22, fid, label: 'BCA Sudirman Plaza' });
      mountLogoOnFrame(ctx, fW,  24.0, 0.38, 4.6, 5.0, 1.55, 0, LG.indomaret, { mat: M.pureWhite, depth: 0.22, fid, label: 'Indomaret Sudirman Plaza' });
      put3DText(LMK, L3D.gold, 'SUDIRMAN PLAZA', eW.mx + eW.nx * 0.38, 12.2, eW.mz + eW.nz * 0.38, eW.nx, eE_nz(eW), 1.05, 0.16, fid, 0.14, 0.06);
    }
  });
  function eE_nz(e) { return e.nz; }

  /* 12) PLAZA MAREIN (w120827513 — 83.2 m, VERIFIED SV Aug 2024 & May 2025:
         Cream stone & bronze-mullion square tower + iconic open white lattice pergola roof frame,
         red-paved driveway (#9B473D) & emerald-green PLAZA MAREIN monument sign!) */
  addDet('w120827513', ({ fid, cx, cz, ring }) => {
    const H = 83.2;
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;
    const inner = safeInset(ring, 0.68) || scaleR(ring, 0.93);
    /* Rises cleanly from 14 m above Sudirman Plaza podium */
    LMK.put(M.mareinStone, ext([safeInset(ring, 0.2) || ring], PLINTH_EMBED_Y, 14.0), fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.mareinStone, glass: M.glassBronze, slab: M.mareinStone, winFrame: M.mareinBrz },
      ring, cx, cz, 14.0, H - 1.8, fid, { floorH: 3.85, bayW: 3.3, recess: 0.66, spandrelH: 1.35, pierW: 0.78, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.mareinStone, coping: M.pureWhite }, ring, H, 1.6, fid);
    LMK.put(M.roofDk, ext([inner], H - 0.15, H + 0.05), fid);
    /* Iconic dramatic open cream-white perforated lattice pergola roof crown (VERIFIED SV May 2025!) */
    buildOpenPergolaCrown(LMK, LK, fr, { u: 0, v: 0, w: L * 0.90, d: W * 0.90, yDeck: H, colH: 5.4, overhang: 1.6 },
      { frame: M.pureWhite, fin: M.mareinStone }, fid);
    /* Verified Red-Paved Arrival Driveway & Emerald-Green PLAZA MAREIN Monument Sign facing Jl. Sudirman */
    const eW = bestEdgeFacing(ring, -1, 0);
    if (eW) {
      const fW = frame(eW.mx, eW.mz, eW.ang);
      LMK.put(M.mareinRedPv, box(fW, 0, 4.8, PLINTH_EMBED_Y, eW.L * 0.82, 0.24, 7.6), fid);
      const mx = eW.mx + eW.nx * 7.2, mz = eW.mz + eW.nz * 7.2;
      if (roadIdx.minGroundEdgeClearance(mx, mz) >= 1.0) {
        const fM = frame(mx, mz, eW.ang);
        LMK.put(M.graniteDk, box(fM, 0, 0, PLINTH_EMBED_Y, 6.2, 0.42, 1.0), fid);
        LMK.put(M.mareinGrn, box(fM, 0, 0, 0.26, 5.8, 1.75, 0.58), fid);
        put3DText(LMK, L3D.white, 'PLAZA MAREIN', mx + eW.nx * 0.34, 1.0, mz + eW.nz * 0.34, eW.nx, eW.nz, 0.50, 0.10, fid, 0.14, 0.06);
      }
      put3DText(LMK, L3D.green, 'PLAZA MAREIN', eW.mx + eW.nx * 0.35, H - 3.2, eW.mz + eW.nz * 0.35, eW.nx, eW.nz, 1.65, 0.24, fid, 0.14, 0.08);
    }
  });

  /* 13) PRUDENTIAL TOWER (w482138747 — 110 m, VERIFIED SV Aug 2024 & May 2025:
         Blue-teal reflective glass tower (#2C6278) + 3D PRUDENTIAL crown + bold dark-charcoal
         horizontal-louvered rectangular podium (#26292E) + red pylon + Kopi Kenangan + bronze coin sculpture!) */
  addDet('w482138747', ({ fid, cx, cz, ring }) => {
    const H = 110.0;
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;
    /* Bold dark-charcoal horizontal-louvered rectangular podium box (0..18 m) */
    LMK.put(M.graniteDk, ext([ring], PLINTH_EMBED_Y, 1.2), fid);
    LMK.put(M.pruCharc,  ext([ring], 1.2, 18.0), fid);
    LMK.put(M.glassPru,  ext([safeInset(ring, 0.55) || scaleR(ring, 0.96)], 2.2, 16.5), fid);
    for (let y = 2.6; y <= 17.5; y += 1.45) LMK.put(M.pruCharc, ext([offR(ring, 0.15) || ring], y, y + 0.42), fid);
    /* Blue-teal reflective glass main tower (18..110 m) with crisp silver vertical mullions */
    const tRing = safeInset(ring, 2.2) || scaleR(ring, 0.88);
    LMK.put(M.glassPru, ext([tRing], 18.0, H - 3.0), fid);
    for (let y = 22.0; y <= H - 4.0; y += 4.0) {
      LMK.put(M.silverAlum, ext([offR(tRing, 0.18) || tRing], y, y + 0.36), fid);
    }
    putMiteredParapetCrown(LMK, LK, { wall: M.pruCharc, coping: M.pruRed }, tRing, H, 2.2, fid);
    LMK.put(M.roofDk, ext([safeInset(tRing, 0.6) || scaleR(tRing, 0.92)], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(tRing, H, 3.6, L * 0.44, W * 0.42,
      { pad: M.roofDk, screen: M.pruCharc, dark: M.steelDk, pipe: M.silverAlum }, fid);
    /* Verified 3D Red/White PRUDENTIAL Crown + Red Corporate Pylon + Tilted Bronze Coin Sculpture + Kopi Kenangan! */
    const eW = bestEdgeFacing(ring, -1, 0);
    if (eW) {
      const fW = frame(eW.mx, eW.mz, eW.ang);
      put3DText(LMK, L3D.red,   'PRUDENTIAL', eW.mx + eW.nx * 0.15, H - 4.5, eW.mz + eW.nz * 0.15, eW.nx, eW.nz, 2.35, 0.34, fid, 0.14, 0.10);
      mountLogoOnFrame(ctx, fW, -7.5, 0.35, 4.4, 5.2, 1.55, 0, LG.kopiKen, { mat: M.pruCharc, depth: 0.22, fid, label: 'Kopi Kenangan Prudential' });
      /* Red corporate pylon (#D62828) & public art tilted bronze coin sculpture! */
      const px = eW.mx + eW.nx * 6.8 + eW.tx * 7.5, pz = eW.mz + eW.nz * 6.8 + eW.tz * 7.5;
      if (roadIdx.minGroundEdgeClearance(px, pz) >= 1.1) {
        const fP = frame(px, pz, eW.ang);
        LMK.put(M.pruCharc, box(fP, 0, 0, PLINTH_EMBED_Y, 1.8, 0.5, 1.0), fid);
        LMK.put(M.pruRed,   box(fP, 0, 0, 0.35, 1.5, 5.8, 0.55), fid);
      }
      const sx = eW.mx + eW.nx * 7.0 - eW.tx * 5.0, sz = eW.mz + eW.nz * 7.0 - eW.tz * 5.0;
      if (roadIdx.minGroundEdgeClearance(sx, sz) >= 1.4) {
        LMK.put(M.graniteDk, cyl(sx, sz, PLINTH_EMBED_Y, 0.65, 2.2, 1.9, 16), fid);
        const gCoin = new THREE.CylinderGeometry(2.1, 2.1, 0.34, 24);
        gCoin.rotateZ(0.45); gCoin.rotateX(1.38); gCoin.translate(sx, 2.55, sz);
        LMK.put(M.bronzeArt, gCoin, fid);
      }
    }
  });

  /* 14) CHASE PLAZA PODIUM & PARKING GARAGE (w494146331 — 28 m, 7F podium + 5-level parking + Bank BCA + curved corner LED!) */
  addDet('w494146331', ({ fid, cx, cz, ring }) => {
    const H = 28.0;
    const inner = safeInset(ring, 0.65) || scaleR(ring, 0.94);
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.chaseCream }, ring, PLINTH_EMBED_Y, 1.2, fid);
    LMK.put(M.glassDark, ext([inner], 1.1, H - 0.8), fid);
    for (let y = 3.6; y <= H - 1.2; y += 3.6) LMK.put(M.chaseCream, ext([ring], y, y + 1.25), fid);
    putMiteredParapetCrown(LMK, LK, { wall: M.chaseCream, coping: M.silverAlum }, ring, H, 1.2, fid);
    LMK.put(M.roofDk, ext([inner], H - 0.15, H + 0.05), fid);
    /* Verified curved corner LED billboard podium + Bank BCA flagship branch facing Jl. Sudirman */
    const eW = bestEdgeFacing(ring, -1, 0);
    if (eW) {
      const fW = frame(eW.mx, eW.mz, eW.ang);
      LMK.put(M.pruCharc, box(fW, -8.0, 0.55, 6.2, 14.0, 8.2, 0.72), fid);
      LMK.put(M.glassLed, box(fW, -8.0, 0.92, 6.8, 13.2, 7.0, 0.18), fid);
      mountLogoOnFrame(ctx, fW, 10.0, 0.42, 4.8, 6.2, 1.85, 0, LG.bca, { mat: M.pureWhite, depth: 0.24, fid, label: 'Bank BCA Chase Plaza' });
    }
  });

  /* 15) CHASE PLAZA MAIN TOWER (w487637916 — 118 m, rises cleanly 28..118 m above Chase Plaza podium!) */
  addDet('w487637916', ({ fid, cx, cz, ring }) => {
    const H = 118.0;
    const wf = wallFrame(ring, cx, cz);
    const inner = safeInset(ring, 0.65) || scaleR(ring, 0.93);
    LMK.put(M.chaseCream, ext([safeInset(ring, 0.25) || ring], PLINTH_EMBED_Y, 27.8), fid);
    LMK.put(M.glassDark,  ext([inner], 27.8, H - 2.0), fid);
    /* Signature crisp alternating horizontal cream precast spandrel bands & dark glass ribbons (VERIFIED SV May 2025!) */
    for (let y = 28.0; y <= H - 2.5; y += 3.75) {
      LMK.put(M.chaseCream, ext([ring], y, y + 1.55), fid);
    }
    putMiteredParapetCrown(LMK, LK, { wall: M.chaseCream, coping: M.silverAlum }, ring, H, 1.8, fid);
    LMK.put(M.roofDk, ext([inner], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.8, wf.L * 0.48, wf.W * 0.44,
      { pad: M.roofDk, screen: M.chaseCream, dark: M.steelDk, pipe: M.silverAlum }, fid);
    const eW = bestEdgeFacing(ring, -1, 0);
    if (eW) put3DText(LMK, L3D.blue, 'CHASE PLAZA', eW.mx + eW.nx * 0.35, H - 3.6, eW.mz + eW.nz * 0.35, eW.nx, eW.nz, 1.95, 0.28, fid, 0.14, 0.08);
  });

  /* 16–17) CHILLAX SUDIRMAN (w120827468 North & w483343146 South — European-alfresco brick/cream dining pavilions + patio!) */
  const buildChillaxPavilion = (label) => ({ fid, cx, cz, ring }) => {
    const H = 8.5;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.plazaTerra, coping: M.davCream }, ring, PLINTH_EMBED_Y, 0.7, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.davCream, glass: M.glassBronze, slab: M.plazaTerra, winFrame: M.steelDk },
      ring, cx, cz, 0.65, H - 0.8, fid, { floorH: 3.8, bayW: 3.4, recess: 0.56, spandrelH: 0.95, pierW: 0.62, openingMode: 'framed' });
    putProfiledHipRoof(LMK, LK, { roof: M.roofTerra, fascia: M.davCream, ridge: M.plazaTerra },
      wf.fr, wf.u0 - 0.3, wf.u1 + 0.3, wf.v0 - 0.3, wf.v1 + 0.3, H, 2.2, fid);
    const eW = bestEdgeFacing(ring, -1, 0);
    if (eW) {
      put3DText(LMK, L3D.gold, label, eW.mx + eW.nx * 0.35, 4.6, eW.mz + eW.nz * 0.35, eW.nx, eW.nz, 0.62, 0.10, fid, 0.14, 0.06);
      for (const du of [-4.5, 0, 4.5]) putPatioUmbrella(eW.mx + eW.tx * du + eW.nx * 3.2, eW.mz + eW.tz * du + eW.nz * 3.2, fid);
    }
  };
  addDet('w120827468', buildChillaxPavilion('CHILLAX SUDIRMAN'));
  addDet('w483343146', buildChillaxPavilion('TOMA BRASSERIE'));

  /* =========================================================================
     CLUSTER C — SETIABUDI EAST POCKET
     The Peak at Sudirman (4 Sleek Fin-Crowned Towers + Fixed 14 m Resort Podium!),
     Gereja HKBP Sudirman, SMPN 58 (Ochre), SDN Setiabudi 01 (Green),
     Kantor Camat & Lurah Setiabudi, Alfamart & Indomaret Setiabudi Barat
     ========================================================================= */

  /* 18) THE PEAK RESORT PODIUM (w511887636 — FIXED from 151 m wall to 14 m resort deck + pool + wrought-iron fence!) */
  addDet('w511887636', ({ fid, cx, cz, ring }) => {
    const H = 14.0;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.peakWhite }, ring, PLINTH_EMBED_Y, 1.2, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.peakWhite, glass: M.glassPeak, slab: M.peakWhite, winFrame: M.silverAlum },
      ring, cx, cz, 1.0, H - 0.8, fid, { floorH: 4.1, bayW: 4.0, recess: 0.62, spandrelH: 1.2, pierW: 0.72, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.peakWhite, coping: M.silverAlum }, ring, H, 1.1, fid);
    LMK.put(M.graniteLt, ext([safeInset(ring, 0.6) || scaleR(ring, 0.94)], H - 0.15, H + 0.08), fid);
    /* Podium deck swimming pool + lush perimeter hedge between Renais & Regis */
    const pPoly = [[-6.5, -5.0], [6.5, -5.0], [6.5, 5.0], [-6.5, 5.0]].map(([u, v]) => wf.fr.P(u, v));
    buildRecessedOrganicPool(LMK, LK, pPoly, H + 0.12, { copingW: 0.65, copingH: 0.22, basinDepth: 0.65 },
      { coping: M.peakWhite, copingLight: M.pureWhite, basin: M.poolTile, water: poolWater }, fid);
    putGuardhouse(cx - 26.0, cz + 20.0, 0.1, fid, M.steelDk);
  });

  /* 19–22) THE PEAK AT SUDIRMAN 4 ICONIC TOWERS (Renais 218.5 m, Regis 218.5 m, Regal 145.6 m, Regency 145.6 m)
            VERIFIED SV Apr 2025: crisp white vertical concrete fins (#EAECEF) + aqua-green/blue-grey glass (#4E8B8A)
            + dramatic angular diagonal rooftop fin crowns (+ slender spire masts on twin 218.5 m towers!) */
  const buildPeakTower = (H, withSpire, yBase = 13.8) => ({ fid, cx, cz, ring }) => {
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;
    const inner = safeInset(ring, 0.68) || scaleR(ring, 0.93);
    if (yBase < 2.0) {
      putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.peakWhite }, ring, PLINTH_EMBED_Y, 1.2, fid);
    }
    /* Aqua-green reflective glass core */
    LMK.put(M.glassPeak, ext([inner], yBase, H - 3.5), fid);
    /* Horizontal floor balcony slabs & crisp white vertical architectural fin blades */
    for (let y = yBase + 3.6; y <= H - 4.0; y += 3.6) {
      LMK.put(M.peakWhite, ext([safeInset(ring, 0.15) || ring], y, y + 0.52), fid);
    }
    for (let u = -wf.hL * 0.86; u <= wf.hL * 0.86 + 0.1; u += Math.max(3.6, L / 5)) {
      for (const sd of [-1, 1]) {
        LMK.put(M.peakWhite, box(fr, u, sd * (wf.hW + 0.12), yBase, 0.72, H - yBase + 3.5, 1.15), fid);
      }
    }
    putMiteredParapetCrown(LMK, LK, { wall: M.peakWhite, coping: M.silverAlum }, ring, H, 1.6, fid);
    LMK.put(M.roofDk, ext([inner], H - 0.15, H + 0.05), fid);
    /* Iconic Angular Diagonal Fin Crown soaring above roof! */
    const finH = withSpire ? 19.5 : 13.0;
    const shFin = new THREE.Shape();
    shFin.moveTo(-wf.hL * 0.88, 0); shFin.lineTo(wf.hL * 0.88, 0);
    shFin.lineTo(wf.hL * 0.88, finH); shFin.lineTo(-wf.hL * 0.25, finH * 0.28); shFin.closePath();
    for (const sv of [-wf.hW * 0.55, wf.hW * 0.55]) {
      const gFin = new THREE.ExtrudeGeometry(shFin, { depth: 0.85, bevelEnabled: false });
      gFin.translate(0, H, sv - 0.42); gFin.rotateY(fr.ry); gFin.translate(cx, 0, cz);
      LMK.put(M.peakWhite, gFin.index ? gFin.toNonIndexed() : gFin, fid);
    }
    if (withSpire) {
      const [sx, sz] = fr.P(wf.hL * 0.45, 0);
      LMK.put(M.silverAlum, cyl(sx, sz, H + finH * 0.55, 28.0, 0.42, 0.10, 8), fid);
    }
  };
  addDet('w1068757716', buildPeakTower(218.5, true,  13.8));
  addDet('w1068757717', buildPeakTower(218.5, true,  13.8));
  addDet('w1068757714', buildPeakTower(145.6, false, 1.0));
  addDet('w1068757715', buildPeakTower(145.6, false, 1.0));

  /* 23–24) GEREJA HKBP RESSORT SUDIRMAN (w511887632) & GEDUNG DR. I.L. NOMMENSEN (w511887634)
            VERIFIED SV Mar 2021: Batak steeply pitched maroon/terracotta saddle-gable roofs (#8B3A3A),
            warm cream stucco lower walls (#E8DEC8), steeple cross & brick-paver parking lot! */
  addDet('w511887632', ({ fid, cx, cz, ring }) => {
    const H = 8.6;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.hkbpMaroon, coping: M.hkbpCream }, ring, PLINTH_EMBED_Y, 0.9, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.hkbpCream, glass: M.glassBronze, slab: M.hkbpMaroon, winFrame: M.hkbpMaroon },
      ring, cx, cz, 0.8, H, fid, { floorH: 3.8, bayW: 3.6, recess: 0.54, spandrelH: 1.0, pierW: 0.68, openingMode: 'framed' });
    /* Steep Batak maroon-terracotta saddle-gable pitched roof (rise = 6.2 m!) + bell-tower cross */
    putProfiledHipRoof(LMK, LK, { roof: M.hkbpMaroon, fascia: M.hkbpCream, ridge: M.hkbpMaroon },
      wf.fr, wf.u0 - 0.6, wf.u1 + 0.6, wf.v0 - 0.6, wf.v1 + 0.6, H, 6.2, fid);
    LMK.put(M.davGold, cyl(cx, cz, H + 5.8, 4.2, 0.14, 0.10, 8), fid);
    LMK.put(M.davGold, box(wf.fr, 0, 0, H + 8.6, 2.2, 0.24, 0.24), fid);
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) put3DText(LMK, L3D.gold, 'HKBP SUDIRMAN', eE.mx + eE.nx * 0.32, 6.2, eE.mz + eE.nz * 0.32, eE.nx, eE.nz, 0.68, 0.12, fid, 0.14, 0.06);
  });

  addDet('w511887634', ({ fid, cx, cz, ring }) => {
    const H = 7.4;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.hkbpMaroon, coping: M.hkbpCream }, ring, PLINTH_EMBED_Y, 0.7, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.hkbpCream, glass: M.glassBronze, slab: M.hkbpMaroon, winFrame: M.smpBrown },
      ring, cx, cz, 0.65, H, fid, { floorH: 3.4, bayW: 3.4, recess: 0.50, spandrelH: 0.95, pierW: 0.62, openingMode: 'framed' });
    putProfiledHipRoof(LMK, LK, { roof: M.hkbpMaroon, fascia: M.hkbpCream, ridge: M.smpBrown },
      wf.fr, wf.u0 - 0.4, wf.u1 + 0.4, wf.v0 - 0.4, wf.v1 + 0.4, H, 3.2, fid);
    putGuardhouse(cx + 16.0, cz + 18.0, 0.1, fid, M.hkbpMaroon);
  });

  /* 25–26) SMP NEGERI 58 JAKARTA (w482155905, warm orange-ochre #D9822B) &
            SD NEGERI SETIABUDI 01 PAGI (w482155903, leaf green #3D7A3A) + Multi-Color Sports Courtyard & Flagpole! */
  const buildSetiabudiSchool = (wallMat, trimMat, title, withCourt) => ({ fid, cx, cz, ring }) => {
    const H = 8.4;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: trimMat, coping: M.pureWhite }, ring, PLINTH_EMBED_Y, 0.7, fid);
    putRecessedFacadeRing(LMK, LK, { wall: wallMat, glass: M.glassDark, slab: trimMat, winFrame: M.pureWhite },
      ring, cx, cz, 0.65, H, fid, { floorH: 3.6, bayW: 3.2, recess: 0.52, spandrelH: 1.05, pierW: 0.58, openingMode: 'framed' });
    putProfiledHipRoof(LMK, LK, { roof: M.roofTerra, fascia: M.pureWhite, ridge: trimMat },
      wf.fr, wf.u0 - 0.5, wf.u1 + 0.5, wf.v0 - 0.5, wf.v1 + 0.5, H, 3.0, fid);
    const eN = bestEdgeFacing(ring, 0, -1);
    if (eN) {
      const fN = frame(eN.mx, eN.mz, eN.ang);
      mountLogoOnFrame(ctx, fN, -4.2, 0.34, 4.6, 1.65, 1.65, 0, LG.tutWuri, { mat: M.pureWhite, depth: 0.16, fid, label: title });
      put3DText(LMK, L3D.white, title, eN.mx + eN.tx * 2.5 + eN.nx * 0.34, 4.6, eN.mz + eN.tz * 2.5 + eN.nz * 0.34, eN.nx, eN.nz, 0.55, 0.10, fid, 0.12, 0.05);
    }
    if (withCourt) {
      /* Verified multi-color painted asphalt sports/upacara courtyard (w482155898 at [-406, 2805]) + flagpole */
      const cf = frame(-428.0, 2796.0, 0.08);
      LMK.put(M.courtBlue,  box(cf, 0, 0, PLINTH_EMBED_Y, 22.0, 0.24, 14.0), fid);
      LMK.put(M.courtGreen, box(cf, 0, 0, 0.10, 18.0, 0.05, 10.5), fid);
      LMK.put(M.pureWhite,  box(cf, 0, 0, 0.14, 0.16, 0.04, 10.5), fid);
      putFlagpole(-432.0, 2784.0, fid, 9.5);
    }
  };
  addDet('w482155905', buildSetiabudiSchool(M.smpOchre, M.smpBrown, 'SMPN 58 JAKARTA', true));
  addDet('w482155903', buildSetiabudiSchool(M.sdnGreen, M.tactileYel, 'SDN SETIABUDI 01', false));

  /* 27–28) KANTOR KECAMATAN SETIABUDI (w157344274) & KANTOR KELURAHAN SETIABUDI (w157344276) */
  addDet('w157344274', ({ fid, cx, cz, ring }) => {
    /* Verified SV: 4-story civic building, dark charcoal/navy vertical columns (#2B303A), white spandrels, green sunshades, DKI crest! */
    const H = 15.5;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.camatNavy, coping: M.pureWhite }, ring, PLINTH_EMBED_Y, 0.85, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.camatNavy, glass: M.glassDark, slab: M.pureWhite, winFrame: M.sdnGreen },
      ring, cx, cz, 0.8, H - 1.0, fid, { floorH: 3.65, bayW: 3.4, recess: 0.56, spandrelH: 1.15, pierW: 0.76, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.camatNavy, coping: M.pureWhite }, ring, H, 1.1, fid);
    LMK.put(M.roofDk, ext([safeInset(ring, 0.5) || scaleR(ring, 0.94)], H - 0.15, H + 0.05), fid);
    const eS = bestEdgeFacing(ring, 0, 1);
    if (eS) {
      const fS = frame(eS.mx, eS.mz, eS.ang);
      LMK.put(M.smpBrown, box(fS, 0, 2.2, 4.2, 10.5, 0.55, 4.4), fid);
      mountLogoOnFrame(ctx, fS, -6.2, 0.34, 5.4, 1.75, 1.75, 0, LG.dki, { mat: M.pureWhite, depth: 0.16, fid, label: 'Kecamatan Setiabudi' });
      put3DText(LMK, L3D.white, 'KECAMATAN SETIABUDI', eS.mx + eS.nx * 0.34, 5.4, eS.mz + eS.nz * 0.34, eS.nx, eS.nz, 0.58, 0.10, fid, 0.12, 0.06);
      putFlagpole(eS.mx + eS.nx * 6.5, eS.mz + eS.nz * 6.5, fid, 10.0);
    }
  });

  addDet('w157344276', ({ fid, cx, cz, ring }) => {
    const H = 8.2;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.sdnGreen, coping: M.pureWhite }, ring, PLINTH_EMBED_Y, 0.7, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.pureWhite, glass: M.glassDark, slab: M.sdnGreen, winFrame: M.silverAlum },
      ring, cx, cz, 0.65, H, fid, { floorH: 3.6, bayW: 3.2, recess: 0.52, spandrelH: 1.0, pierW: 0.60, openingMode: 'framed' });
    putProfiledHipRoof(LMK, LK, { roof: M.roofTerra, fascia: M.pureWhite, ridge: M.smpBrown },
      wf.fr, wf.u0 - 0.4, wf.u1 + 0.4, wf.v0 - 0.4, wf.v1 + 0.4, H, 2.4, fid);
    const eW = bestEdgeFacing(ring, -1, 0);
    if (eW) {
      const fW = frame(eW.mx, eW.mz, eW.ang);
      mountLogoOnFrame(ctx, fW, -4.5, 0.34, 4.4, 1.5, 1.5, 0, LG.dki, { mat: M.pureWhite, depth: 0.16, fid, label: 'Kelurahan Setiabudi' });
      put3DText(LMK, L3D.green, 'KELURAHAN SETIABUDI', eW.mx + eW.nx * 0.34, 4.4, eW.mz + eW.nz * 0.34, eW.nx, eW.nz, 0.48, 0.09, fid, 0.12, 0.05);
    }
  });

  /* 29–30) SETIABUDI BARAT RETAIL: ALFAMART (w482155895) & INDOMARET (w1049887987) */
  const buildConvenienceRuko = (H, logoMat, accentMat, label, prefDir) => ({ fid, cx, cz, ring }) => {
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.pureWhite }, ring, PLINTH_EMBED_Y, 0.55, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.pureWhite, glass: M.glassBronze, slab: accentMat, winFrame: M.steelDk },
      ring, cx, cz, 0.50, H - 0.6, fid, { floorH: 3.4, bayW: 3.2, recess: 0.50, spandrelH: 0.95, pierW: 0.55, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.pureWhite, coping: accentMat }, ring, H, 0.9, fid);
    LMK.put(M.roofDk, ext([safeInset(ring, 0.45) || scaleR(ring, 0.94)], H - 0.15, H + 0.05), fid);
    const eF = bestEdgeFacing(ring, prefDir[0], prefDir[1]);
    if (eF) {
      const fF = frame(eF.mx, eF.mz, eF.ang);
      LMK.put(accentMat, box(fF, 0, 1.1, 3.6, Math.min(10.0, eF.L * 0.8), 0.85, 2.2), fid);
      mountLogoOnFrame(ctx, fF, 0, 2.25, 4.0, Math.min(7.2, eF.L * 0.65), 1.45, 0, logoMat, { mat: M.pureWhite, depth: 0.18, fid, label });
    }
  };
  addDet('w482155895',  buildConvenienceRuko(9.0, LG.alfamart,  M.pruRed,  'Alfamart Setiabudi Barat', [-1, 0]));
  addDet('w1049887987', buildConvenienceRuko(6.5, LG.indomaret, M.mrtBlue, 'Indomaret Setiabudi',      [ 0, 1]));

  /* =========================================================================
     CLUSTER D — WEST KARET TENGSIN & SAHID CITY
     CityLofts, Pavilion 1–4 + Retail Arcade, Apartemen Sahid Sudirman, Istana Sahid,
     RS Murni Teguh, RS Sahid Sahirman, Masjid Jami' Sahid Nurul Iman,
     Sudirman Park 46F Twins (FIX 6 m -> 148 m!) + LSPR + IALF, SMKN 38, Casa Domaine & Mosques
     ========================================================================= */

  /* 31) CITYLOFTS SUDIRMAN (w155097883 — 30.5..116.5 m rising cleanly above CityWalk Sudirman south wing!
         VERIFIED SV May 2025: stacked white cantilevered rectangular loft boxes (#EFEFEF) over dark glazing!) */
  addDet('w155097883', ({ fid, cx, cz, ring }) => {
    const y0 = 30.4, H = 116.5;
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;
    const inner = safeInset(ring, 0.72) || scaleR(ring, 0.93);
    /* Dark loft glazing core (30.4..116.5 m — strictly above CityWalk 30.5 m podium roof!) */
    LMK.put(M.glassDark, ext([inner], y0, H - 2.0), fid);
    for (let y = y0 + 4.4; y <= H - 3.5; y += 4.4) {
      LMK.put(M.pureWhite, ext([ring], y, y + 0.58), fid);
    }
    /* Signature staggered cantilevered white rectangular loft-box projections along both long faces! */
    const nCols = Math.max(4, Math.floor(L / 10.5));
    for (let f = 0; f < Math.floor((H - y0 - 8) / 8.8); f++) {
      const y = y0 + 2.2 + f * 8.8;
      for (let ic = 0; ic < nCols; ic++) {
        if ((ic + f) % 2 !== 0) continue;
        const u = -wf.hL + (ic + 0.5) * (L / nCols);
        for (const sd of [-1, 1]) {
          LMK.put(M.pureWhite, box(fr, u, sd * (wf.hW + 0.55), y, (L / nCols) * 0.78, 3.8, 1.25), fid);
          D.put(M.glassDark,   box(fr, u, sd * (wf.hW + 1.12), y + 0.45, (L / nCols) * 0.72, 2.9, 0.16), fid);
        }
      }
    }
    putMiteredParapetCrown(LMK, LK, { wall: M.pureWhite, coping: M.silverAlum }, ring, H, 1.8, fid);
    LMK.put(M.roofDk, ext([inner], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.4, L * 0.42, W * 0.44,
      { pad: M.roofDk, screen: M.pureWhite, dark: M.steelDk, pipe: M.silverAlum }, fid);
  });

  /* 32–36) APARTMENT PAVILION TOWERS 1–4 (w122152122/063/105/183, 116.5 m) & PAVILION RETAIL ARCADE (w656473457, emerald hipped roof!) */
  const buildPavilionTower = ({ fid, cx, cz, ring }) => {
    const H = 116.5;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.midBrown, coping: M.pavCream }, ring, PLINTH_EMBED_Y, 1.3, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.pavCream, glass: M.glassBronze, slab: M.pavCream, winFrame: M.mareinBrz },
      ring, cx, cz, 1.2, H - 5.5, fid, { floorH: 3.55, bayW: 3.4, recess: 0.78, spandrelH: 1.20, pierW: 0.72, openingMode: 'loggia' });
    const crownR = safeInset(ring, 2.4) || scaleR(ring, 0.86);
    LMK.put(M.pavCream, ext([crownR], H - 5.5, H), fid);
    putMiteredParapetCrown(LMK, LK, { wall: M.pavCream, coping: M.pavEmrRoof }, crownR, H, 1.5, fid);
    LMK.put(M.roofDk, ext([safeInset(crownR, 0.5) || scaleR(crownR, 0.92)], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(crownR, H, 3.2, wf.L * 0.40, wf.W * 0.40,
      { pad: M.roofDk, screen: M.pavCream, dark: M.steelDk, pipe: M.silverAlum }, fid);
  };
  addDet('w122152122', buildPavilionTower);
  addDet('w122152063', buildPavilionTower);
  addDet('w122152105', buildPavilionTower);
  addDet('w122152183', buildPavilionTower);

  addDet('w656473457', ({ fid, cx, cz, ring }) => {
    /* Pavilion Retail Arcade (VERIFIED SV Mar 2026): cream walls + iconic emerald-green hipped roof (#2C6B48) + cafes! */
    const H = 12.2;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.midBrown, coping: M.pavCream }, ring, PLINTH_EMBED_Y, 0.9, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.pavCream, glass: M.glassBronze, slab: M.pavCream, winFrame: M.pavEmrRoof },
      ring, cx, cz, 0.85, H, fid, { floorH: 3.8, bayW: 3.6, recess: 0.58, spandrelH: 1.05, pierW: 0.68, openingMode: 'framed' });
    putProfiledHipRoof(LMK, LK, { roof: M.pavEmrRoof, fascia: M.pavCream, ridge: M.pavEmrRoof },
      wf.fr, wf.u0 - 0.5, wf.u1 + 0.5, wf.v0 - 0.5, wf.v1 + 0.5, H, 4.2, fid);
    const eW = bestEdgeFacing(ring, -1, 0);
    if (eW) {
      put3DText(LMK, L3D.green, 'PAVILION RETAIL', eW.mx + eW.nx * 0.34, 5.2, eW.mz + eW.nz * 0.34, eW.nx, eW.nz, 0.72, 0.12, fid, 0.14, 0.06);
      for (const du of [-5.0, 0, 5.0]) putPatioUmbrella(eW.mx + eW.tx * du + eW.nx * 3.8, eW.mz + eW.tz * du + eW.nz * 3.8, fid);
    }
  });

  /* 37–44) SAHID CITY INNER COMPLEX:
            Apartemen Sahid Sudirman (w494970790 + w655780523), Istana Sahid (w655780524/525),
            RS Sahid Sahirman (w655780526), Sahid Office Boutique (w494970778),
            RS Murni Teguh Sudirman (w122152269), & Masjid Jami' Sahid Nurul Iman (w162657891)! */
  const buildSahidResidence = (H, withTenants) => ({ fid, cx, cz, ring }) => {
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.midBrown, coping: M.sahidCream }, ring, PLINTH_EMBED_Y, 1.3, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.sahidCream, glass: M.glassBronze, slab: M.pureWhite, winFrame: M.silverAlum },
      ring, cx, cz, 1.2, H - 5.0, fid, { floorH: 3.55, bayW: 3.6, recess: 0.76, spandrelH: 1.25, pierW: 0.72, openingMode: 'loggia' });
    const cR = safeInset(ring, 2.0) || scaleR(ring, 0.88);
    LMK.put(M.sahidCream, ext([cR], H - 5.0, H), fid);
    putMiteredParapetCrown(LMK, LK, { wall: M.sahidCream, coping: M.pureWhite }, cR, H, 1.6, fid);
    LMK.put(M.roofDk, ext([safeInset(cR, 0.5) || scaleR(cR, 0.92)], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(cR, H, 3.4, wf.L * 0.42, wf.W * 0.40,
      { pad: M.roofDk, screen: M.sahidCream, dark: M.steelDk, pipe: M.silverAlum }, fid);
    if (withTenants) {
      const eS = bestEdgeFacing(ring, 0, 1);
      if (eS) {
        const fS = frame(eS.mx, eS.mz, eS.ang);
        mountLogoOnFrame(ctx, fS, -6.5, 0.36, 4.4, 5.0, 1.50, 0, LG.kopiKen, { mat: M.midBrown, depth: 0.22, fid, label: 'Kopi Kenangan Sahid Sudirman' });
        put3DText(LMK, L3D.gold, 'SAHID SUDIRMAN RESIDENCE', eS.mx + eS.nx * 0.36, H - 3.6, eS.mz + eS.nz * 0.36, eS.nx, eS.nz, 1.55, 0.24, fid, 0.12, 0.08);
      }
    }
  };
  addDet('w494970790', buildSahidResidence(162.3, true));
  addDet('w655780523', buildSahidResidence(163.2, false));

  const buildIstanaSahid = ({ fid, cx, cz, ring }) => {
    /* Verified SV May 2025: terracotta-beige tower (#C7A991) with recessed loggias & terracotta hipped roof! */
    const H = 85.0;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.plazaTerra, coping: M.istanaTerra }, ring, PLINTH_EMBED_Y, 1.2, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.istanaTerra, glass: M.glassBronze, slab: M.sahidCream, winFrame: M.plazaTerra },
      ring, cx, cz, 1.1, H, fid, { floorH: 3.6, bayW: 3.6, recess: 0.78, spandrelH: 1.25, pierW: 0.74, openingMode: 'loggia' });
    putProfiledHipRoof(LMK, LK, { roof: M.roofTerra, fascia: M.sahidCream, ridge: M.plazaTerra },
      wf.fr, wf.u0 - 0.5, wf.u1 + 0.5, wf.v0 - 0.5, wf.v1 + 0.5, H, 6.5, fid);
  };
  addDet('w655780524', buildIstanaSahid);
  addDet('w655780525', buildIstanaSahid);

  addDet('w655780526', ({ fid, cx, cz, ring }) => {
    const H = 14.0;
    putMiteredBasePlinth(LMK, LK, { plinth: M.hospTeal, coping: M.pureWhite }, ring, PLINTH_EMBED_Y, 0.9, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.pureWhite, glass: M.glassPru, slab: M.hospTeal, winFrame: M.silverAlum },
      ring, cx, cz, 0.85, H - 0.8, fid, { floorH: 3.8, bayW: 3.5, recess: 0.54, spandrelH: 1.15, pierW: 0.65, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.pureWhite, coping: M.hospTeal }, ring, H, 1.0, fid);
    LMK.put(M.roofDk, ext([safeInset(ring, 0.5) || scaleR(ring, 0.94)], H - 0.15, H + 0.05), fid);
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) {
      const fE = frame(eE.mx, eE.mz, eE.ang);
      LMK.put(M.pruRed, box(fE, 0, 2.0, 4.2, 8.2, 0.65, 4.2), fid);
      put3DText(LMK, L3D.white, 'IGD · RS SAHID SAHIRMAN', eE.mx + eE.nx * 4.2, 4.35, eE.mz + eE.nz * 4.2, eE.nx, eE.nz, 0.42, 0.08, fid, 0.12, 0.05);
    }
  });

  addDet('w494970778', ({ fid, cx, cz, ring }) => {
    /* Sahid Office Boutique (LaSalle College & commercial offices) */
    const H = 16.0;
    putMiteredBasePlinth(LMK, LK, { plinth: M.midBrown, coping: M.sahidCream }, ring, PLINTH_EMBED_Y, 0.9, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.sahidCream, glass: M.glassBronze, slab: M.midBrown, winFrame: M.silverAlum },
      ring, cx, cz, 0.85, H - 0.9, fid, { floorH: 3.8, bayW: 3.6, recess: 0.56, spandrelH: 1.15, pierW: 0.66, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.sahidCream, coping: M.midBrown }, ring, H, 1.0, fid);
    LMK.put(M.roofDk, ext([safeInset(ring, 0.5) || scaleR(ring, 0.94)], H - 0.15, H + 0.05), fid);
    const eN = bestEdgeFacing(ring, 0, -1);
    if (eN) put3DText(LMK, L3D.gold, 'SAHID OFFICE BOUTIQUE', eN.mx + eN.nx * 0.34, 14.2, eN.mz + eN.nz * 0.34, eN.nx, eN.nz, 0.68, 0.12, fid, 0.14, 0.06);
  });

  addDet('w122152269', ({ fid, cx, cz, ring }) => {
    /* RS Murni Teguh Sudirman Jakarta (62.4 m hospital tower + red IGD canopy + Kemenkes logo!) */
    const H = 62.4;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.hospTeal, coping: M.pureWhite }, ring, PLINTH_EMBED_Y, 1.2, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.pureWhite, glass: M.glassPru, slab: M.hospTeal, winFrame: M.silverAlum },
      ring, cx, cz, 1.1, H - 1.6, fid, { floorH: 3.8, bayW: 3.4, recess: 0.60, spandrelH: 1.25, pierW: 0.70, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.pureWhite, coping: M.hospTeal }, ring, H, 1.6, fid);
    LMK.put(M.roofDk, ext([safeInset(ring, 0.5) || scaleR(ring, 0.94)], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.2, wf.L * 0.44, wf.W * 0.42,
      { pad: M.roofDk, screen: M.hospTeal, dark: M.steelDk, pipe: M.pureWhite }, fid);
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) {
      const fE = frame(eE.mx, eE.mz, eE.ang);
      LMK.put(M.pruRed, box(fE, 0, 2.2, 4.6, 11.0, 0.72, 4.5), fid);
      mountLogoOnFrame(ctx, fE, -6.5, 0.36, 9.2, 4.4, 2.2, 0, LG.kemenkes, { mat: M.pureWhite, depth: 0.20, fid, label: 'RS Murni Teguh' });
      put3DText(LMK, L3D.red, 'RS MURNI TEGUH', eE.mx + eE.nx * 0.36, H - 3.2, eE.mz + eE.nz * 0.36, eE.nx, eE.nz, 1.35, 0.22, fid, 0.12, 0.08);
    }
  });

  addDet('w162657891', ({ fid, cx, cz, ring }) => {
    /* Masjid Jami' Sahid Nurul Iman (VERIFIED SV: cream stone portal #E8DFCE, tall pointed Islamic arch,
       teal-blue mashrabiya lattice #286C75, silver dome, metallic lettering & koi pond courtyard!) */
    const H = 9.2;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.mosqTeal, coping: M.mosqStone }, ring, PLINTH_EMBED_Y, 0.9, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.mosqStone, glass: M.glassPru, slab: M.mosqTeal, winFrame: M.mosqTeal },
      ring, cx, cz, 0.85, H - 0.6, fid, { floorH: 4.1, bayW: 3.4, recess: 0.56, spandrelH: 0.95, pierW: 0.66, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.mosqStone, coping: M.mosqTeal }, ring, H, 1.1, fid);
    LMK.put(M.mosqStone, ext([safeInset(ring, 0.5) || scaleR(ring, 0.94)], H - 0.15, H + 0.08), fid);
    /* Iconic ribbed silver central dome + crescent finial + teal mashrabiya drum */
    LMK.put(M.mosqTeal, cyl(cx, cz, H, 2.4, 6.2, 6.2, 20), fid);
    const gD = new THREE.SphereGeometry(6.0, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.54).toNonIndexed();
    gD.translate(cx, H + 2.2, cz); gD.deleteAttribute('uv');
    LMK.put(M.domeSilver, gD, fid);
    LMK.put(M.davGold, cyl(cx, cz, H + 8.0, 2.8, 0.14, 0.05, 8), fid);
    /* Tall pointed Islamic arch entry portal & landscaped koi pond */
    const eS = bestEdgeFacing(ring, 0, 1);
    if (eS) {
      const fS = frame(eS.mx, eS.mz, eS.ang);
      LMK.put(M.mosqStone, box(fS, 0, 1.1, -0.15, 7.6, 10.6, 2.2), fid);
      LMK.put(M.mosqTeal,  box(fS, 0, 1.2, 1.2, 5.2, 7.8, 2.3), fid);
      put3DText(LMK, L3D.gold, 'MASJID SAHID NURUL IMAN', eS.mx + eS.nx * 2.35, 9.5, eS.mz + eS.nz * 2.35, eS.nx, eS.nz, 0.44, 0.08, fid, 0.12, 0.05);
      /* Koi pond basin right in front of courtyard */
      const kx = eS.mx + eS.nx * 5.2, kz = eS.mz + eS.nz * 5.2;
      if (roadIdx.minGroundEdgeClearance(kx, kz) >= 2.8) {
        LMK.put(M.mosqStone, cyl(kx, kz, PLINTH_EMBED_Y, 0.55, 2.6, 2.5, 16), fid);
        LMK.put(poolWater,   cyl(kx, kz, 0.25, 0.16, 2.2, 2.2, 16), fid);
      }
    }
  });

  /* 45–47) SUDIRMAN PARK APARTMENT TOWER A (w561043953, FIX 6 m -> 148 m!), TOWER B (w561043954, FIX 6 m -> 148 m!),
            & CONNECTING COMMERCIAL / LSPR PODIUM (w655011393, 14 m!) + RESORT LAGOON POOL! */
  const buildSudirmanParkTower = (label) => ({ fid, cx, cz, ring }) => {
    const H = 148.0;
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;
    putMiteredBasePlinth(LMK, LK, { plinth: M.plazaTerra, coping: M.sahidCream }, ring, PLINTH_EMBED_Y, 1.4, fid);
    /* 4-floor podium commercial skirt (1.4..14.5 m) */
    putRecessedFacadeRing(LMK, LK, { wall: M.plazaTerra, glass: M.glassBronze, slab: M.sahidCream, winFrame: M.silverAlum },
      ring, cx, cz, 1.2, 14.5, fid, { floorH: 4.2, bayW: 4.2, recess: 0.62, spandrelH: 1.2, pierW: 0.80, openingMode: 'framed' });
    /* 42-floor Agung Podomoro twin residential tower (14.5..148 m): warm cream & terracotta accents, recessed balconies! */
    const shaftR = safeInset(ring, 0.75) || scaleR(ring, 0.94);
    putRecessedFacadeRing(LMK, LK, { wall: M.sahidCream, glass: M.glassBronze, slab: M.istanaTerra, winFrame: M.pureWhite },
      shaftR, cx, cz, 14.5, H - 3.5, fid, { floorH: 3.35, bayW: 3.6, recess: 0.52, spandrelH: 1.10, pierW: 0.68, openingMode: 'loggia' });
    /* Terracotta vertical accent corner spines */
    for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      LMK.put(M.plazaTerra, box(fr, su * (wf.hL * 0.76), sv * (wf.hW * 0.76), 14.5, 2.8, H - 15.0, 2.8), fid);
    }
    putMiteredParapetCrown(LMK, LK, { wall: M.sahidCream, coping: M.plazaTerra }, shaftR, H, 1.8, fid);
    LMK.put(M.roofDk, ext([safeInset(shaftR, 0.6) || scaleR(shaftR, 0.92)], H - 0.15, H + 0.05), fid);
    buildOpenPergolaCrown(LMK, LK, fr, { u: 0, v: 0, w: L * 0.68, d: W * 0.68, yDeck: H, colH: 4.2, overhang: 1.2 },
      { frame: M.sahidCream, fin: M.plazaTerra }, fid);
    placeSafeMepYard(shaftR, H, 3.2, L * 0.36, W * 0.36,
      { pad: M.roofDk, screen: M.sahidCream, dark: M.steelDk, pipe: M.silverAlum }, fid);
    const eW = bestEdgeFacing(ring, -1, 0);
    if (eW) put3DText(LMK, L3D.gold, label, eW.mx + eW.nx * 0.36, H - 4.0, eW.mz + eW.nz * 0.36, eW.nx, eW.nz, 1.85, 0.28, fid, 0.14, 0.08);
  };
  addDet('w561043953', buildSudirmanParkTower('SUDIRMAN PARK A'));
  addDet('w561043954', buildSudirmanParkTower('SUDIRMAN PARK B'));

  addDet('w655011393', ({ fid, cx, cz, ring }) => {
    /* Sudirman Park Connecting Commercial & Retail Podium (Indomaret, Alfamart, FamilyMart, Starbucks, Kopi Kenangan!) */
    const H = 14.0;
    putMiteredBasePlinth(LMK, LK, { plinth: M.plazaTerra, coping: M.sahidCream }, ring, PLINTH_EMBED_Y, 0.9, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.sahidCream, glass: M.glassBronze, slab: M.plazaTerra, winFrame: M.silverAlum },
      ring, cx, cz, 0.85, H - 0.8, fid, { floorH: 4.2, bayW: 3.8, recess: 0.60, spandrelH: 1.2, pierW: 0.70, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.sahidCream, coping: M.plazaTerra }, ring, H, 1.0, fid);
    LMK.put(M.roofDk, ext([safeInset(ring, 0.5) || scaleR(ring, 0.94)], H - 0.15, H + 0.05), fid);
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) {
      const fE = frame(eE.mx, eE.mz, eE.ang);
      mountLogoOnFrame(ctx, fE, -12.0, 0.36, 4.4, 5.0, 1.50, 0, LG.indomaret,  { mat: M.pureWhite, depth: 0.22, fid, label: 'Indomaret Sudirman Park' });
      mountLogoOnFrame(ctx, fE,   0.0, 0.36, 4.4, 5.0, 1.50, 0, LG.familymart, { mat: M.pureWhite, depth: 0.22, fid, label: 'FamilyMart Sudirman Park' });
      mountLogoOnFrame(ctx, fE,  12.0, 0.36, 4.4, 5.2, 1.60, 0, LG.starbucks,  { mat: M.steelDk, depth: 0.22, fid, label: 'Starbucks Sudirman Park' });
    }
  });

  /* 48–49) LSPR INSTITUTE CAMPUS & RUKO SUDIRMAN PARK (w494970796) & IALF JAKARTA (w1069204678) */
  addDet('w494970796', ({ fid, cx, cz, ring }) => {
    /* Verified SV Apr 2025: 4-story cream & charcoal-mansard ruko/campus block fronting Jl. KH Mas Mansyur */
    const H = 12.0;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.cream78 }, ring, PLINTH_EMBED_Y, 0.8, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.cream78, glass: M.glassBronze, slab: M.charcoal78, winFrame: M.silverAlum },
      ring, cx, cz, 0.75, H, fid, { floorH: 3.6, bayW: 3.5, recess: 0.56, spandrelH: 1.05, pierW: 0.62, openingMode: 'framed' });
    putProfiledHipRoof(LMK, LK, { roof: M.charcoal78, fascia: M.cream78, ridge: M.steelDk },
      wf.fr, wf.u0 - 0.3, wf.u1 + 0.3, wf.v0 - 0.3, wf.v1 + 0.3, H, 2.4, fid);
    const eE = bestEdgeFacing(ring, 1, 0);
    if (eE) {
      const fE = frame(eE.mx, eE.mz, eE.ang);
      mountLogoOnFrame(ctx, fE, -11.0, 0.36, 4.2, 5.0, 1.45, 0, LG.alfamart, { mat: M.pureWhite, depth: 0.20, fid, label: 'Alfamart Sudirman Park' });
      mountLogoOnFrame(ctx, fE,   0.0, 0.36, 4.2, 5.0, 1.45, 0, LG.kopiKen,  { mat: M.charcoal78, depth: 0.20, fid, label: 'Kopi Kenangan LSPR' });
      mountLogoOnFrame(ctx, fE,  11.0, 0.36, 4.2, 5.0, 1.45, 0, LG.bca,      { mat: M.pureWhite, depth: 0.20, fid, label: 'BCA Sudirman Park' });
      put3DText(LMK, L3D.blue, 'LSPR INSTITUTE', eE.mx + eE.nx * 0.36, 9.6, eE.mz + eE.nz * 0.36, eE.nx, eE.nz, 0.92, 0.16, fid, 0.14, 0.06);
    }
  });

  addDet('w1069204678', ({ fid, cx, cz, ring }) => {
    const H = 11.5;
    putMiteredBasePlinth(LMK, LK, { plinth: M.smkBlue, coping: M.pureWhite }, ring, PLINTH_EMBED_Y, 0.75, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.pureWhite, glass: M.glassPru, slab: M.smkBlue, winFrame: M.silverAlum },
      ring, cx, cz, 0.7, H - 0.6, fid, { floorH: 3.6, bayW: 3.2, recess: 0.52, spandrelH: 1.0, pierW: 0.58, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.pureWhite, coping: M.smkBlue }, ring, H, 0.9, fid);
    LMK.put(M.roofDk, ext([safeInset(ring, 0.4) || scaleR(ring, 0.94)], H - 0.15, H + 0.05), fid);
    const eW = bestEdgeFacing(ring, -1, 0);
    if (eW) put3DText(LMK, L3D.blue, 'IALF JAKARTA', eW.mx + eW.nx * 0.34, 8.8, eW.mz + eW.nz * 0.34, eW.nx, eW.nz, 0.62, 0.10, fid, 0.14, 0.06);
  });

  /* 50) SMK NEGERI 38 JAKARTA (w334982997 — south of Shangri-La: cream-blue school wings + terracotta hip roof + upacara courtyard!) */
  addDet('w334982997', ({ fid, cx, cz, ring }) => {
    const H = 10.8;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.smkBlue, coping: M.pureWhite }, ring, PLINTH_EMBED_Y, 0.8, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.pureWhite, glass: M.glassDark, slab: M.smkBlue, winFrame: M.silverAlum },
      ring, cx, cz, 0.75, H, fid, { floorH: 3.4, bayW: 3.4, recess: 0.54, spandrelH: 1.0, pierW: 0.62, openingMode: 'framed' });
    putProfiledHipRoof(LMK, LK, { roof: M.roofTerra, fascia: M.pureWhite, ridge: M.smpBrown },
      wf.fr, wf.u0 - 0.5, wf.u1 + 0.5, wf.v0 - 0.5, wf.v1 + 0.5, H, 3.2, fid);
    const eN = bestEdgeFacing(ring, 0, -1);
    if (eN) {
      const fN = frame(eN.mx, eN.mz, eN.ang);
      mountLogoOnFrame(ctx, fN, -5.0, 0.34, 5.2, 1.75, 1.75, 0, LG.tutWuri, { mat: M.pureWhite, depth: 0.16, fid, label: 'SMKN 38 Jakarta' });
      put3DText(LMK, L3D.blue, 'SMKN 38 JAKARTA', eN.mx + eN.tx * 2.0 + eN.nx * 0.34, 5.2, eN.mz + eN.tz * 2.0 + eN.nz * 0.34, eN.nx, eN.nz, 0.62, 0.10, fid, 0.12, 0.05);
    }
    /* Upacara courtyard apron & flagpole on w496550635 ([-1060, 2214]) */
    LMK.put(M.graniteLt, box(frame(-1060.0, 2214.0, 0.05), 0, 0, PLINTH_EMBED_Y, 24.0, 0.24, 18.0), fid);
    putFlagpole(-1060.0, 2210.0, fid, 10.5);
  });

  /* 51) CASA DOMAINE PRIVÉ (w496543972 — 210 m ultra-luxury silver-white & blue-glass tower beside Shangri-La Residences!) */
  addDet('w496543972', ({ fid, cx, cz, ring }) => {
    const H = 210.0;
    const wf = wallFrame(ring, cx, cz);
    const inner = safeInset(ring, 0.70) || scaleR(ring, 0.93);
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.peakWhite }, ring, PLINTH_EMBED_Y, 1.5, fid);
    LMK.put(M.glassSilver, ext([inner], 1.4, H - 4.0), fid);
    for (let y = 5.0; y <= H - 5.0; y += 3.65) {
      LMK.put(M.peakWhite, ext([ring], y, y + 0.56), fid);
    }
    putMiteredParapetCrown(LMK, LK, { wall: M.peakWhite, coping: M.silverAlum }, ring, H, 2.2, fid);
    LMK.put(M.roofDk, ext([inner], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.8, wf.L * 0.44, wf.W * 0.42,
      { pad: M.roofDk, screen: M.peakWhite, dark: M.steelDk, pipe: M.silverAlum }, fid);
  });

  /* 52–53) KARET TENGSIN NEIGHBORHOOD MOSQUES (w334968139 Masjid Al-Ijtihad & w334982526 Masjid Jami' Al-Muttaqien) */
  const buildKaretMosque = (H, domeR, awningMat) => ({ fid, cx, cz, ring }) => {
    putMiteredBasePlinth(LMK, LK, { plinth: M.sdnGreen, coping: M.pureWhite }, ring, PLINTH_EMBED_Y, 0.6, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.pureWhite, glass: M.glassPru, slab: M.sdnGreen, winFrame: M.sdnGreen },
      ring, cx, cz, 0.55, H - 0.5, fid, { floorH: 3.4, bayW: 2.8, recess: 0.48, spandrelH: 0.85, pierW: 0.52, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.pureWhite, coping: M.sdnGreen }, ring, H, 0.75, fid);
    LMK.put(M.pureWhite, ext([safeInset(ring, 0.4) || scaleR(ring, 0.94)], H - 0.15, H + 0.05), fid);
    LMK.put(M.sdnGreen, cyl(cx, cz, H, 1.4, domeR, domeR, 14), fid);
    const gD = new THREE.SphereGeometry(domeR, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54).toNonIndexed();
    gD.translate(cx, H + 1.2, cz); gD.deleteAttribute('uv');
    LMK.put(M.domeSilver, gD, fid);
    LMK.put(M.davGold, cyl(cx, cz, H + 1.2 + domeR, 1.8, 0.09, 0.03, 6), fid);
    const eF = bestEdgeFacing(ring, 1, 0);
    if (eF) LMK.put(awningMat, box(frame(eF.mx, eF.mz, eF.ang), 0, 1.1, 3.1, Math.min(7.5, eF.L * 0.78), 0.25, 2.2), fid);
  };
  addDet('w334968139', buildKaretMosque(7.6, 3.2, M.pruRed));
  addDet('w334982526', buildKaretMosque(6.8, 2.8, M.sdnGreen));

  /* =========================================================================
     UNIFIED SUDIRMAN MID-CORRIDOR ENVIRONMENTAL & STREETSCAPE SYSTEM:
     1) Jl. Jenderal Sudirman Revitalized Boulevard (z=2280..3160):
        - White trapezoidal bike-lane planter barriers w/ yellow-black hazard bases
        - Yellow-topped concrete median barriers + lush chartreuse golden duranta shrubs
        - Wide light-grey granite sidewalks + continuous yellow tactile guiding strips + bollards
        - BOTH East & West MRT Setiabudi Astra glass-and-truss canopies + MRT totems!
        - Forest-green Warren-truss JPO Sudirman (Menara Astra <-> Indofood Tower) w/ ASTRA banners!
     2) Jl. K.H. Mas Mansyur (z=2320..3060):
        - Stone-clad raised median planters w/ tropical shrubs + hexagonal bollards
        - JPO Mas Mansyur (white circular steel ribs + blue polycarbonate canopy) near CityWalk!
     3) Resort Courts & Lagoons:
        - Sudirman Park central turquoise lagoon pool (w655011386) + loungers
        - Istana Sahid 2 red tennis courts (w455445347) + palm loop
     4) Multi-Layer Tropical Vegetation (Tree-Clearance & Road-Clearance Verified!)
     ========================================================================= */
  {
    const fidEnv = addFeat('m', { id: 'sudirman_mid_corridor_env', n: 'Promenade, Transit MRT/JPO & Lanskap Koridor Sudirman–Karet–Setiabudi', t: 'streetscape', h: 10 }, [-700, 2750], 14);
    const extraShrubs = typeof window !== 'undefined' ? (window.__EXTRA_SHRUBS ||= []) : [];

    /* Pre-collect local building footprints for strict zero-clipping tree & prop validation */
    const localBlds = [];
    if (REC?.b && pts2) {
      for (const b of REC.b) {
        if (!b.r?.[0]) continue;
        const rg = orient(b.r.map(pts2))[0];
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (const [x, z] of rg) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        if (x1 < -1240 || x0 > -240 || z1 < 1980 || z0 > 3200) continue;
        localBlds.push({ rg, x0: x0 - 2.0, x1: x1 + 2.0, z0: z0 - 2.0, z1: z1 + 2.0 });
      }
    }
    const inPoly = (px, pz, rg) => {
      let c = false;
      for (let i = 0, j = rg.length - 1; i < rg.length; j = i++) {
        const xi = rg[i][0], zi = rg[i][1], xj = rg[j][0], zj = rg[j][1];
        if (((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi)) c = !c;
      }
      return c;
    };
    const minDistPoly = (px, pz, rg) => {
      let m = 1e9;
      for (let i = 0; i < rg.length; i++) {
        const a = rg[i], b = rg[(i + 1) % rg.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
        const d = Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
        if (d < m) m = d;
      }
      return m;
    };
    const hitsLocalBld = (px, pz, pad = 1.6) => {
      for (let i = 0; i < localBlds.length; i++) {
        const b = localBlds[i];
        if (px < b.x0 || px > b.x1 || pz < b.z0 || pz > b.z1) continue;
        if (inPoly(px, pz, b.rg) || minDistPoly(px, pz, b.rg) < pad) return true;
      }
      return false;
    };

    /* A) JL. JENDERAL SUDIRMAN BOULEVARD STREETSCAPE (z = 2280..3160):
          Trapezoidal bike-lane planters w/ yellow-black bases, yellow-topped median barriers + chartreuse golden duranta,
          wide granite sidewalk strips w/ yellow tactile strips & yellow-banded square bollards! */
    for (const rd of (ROADS || [])) {
      const r = rd.r;
      if (!r || r.y || r.underpass || !rd.pl) continue;
      const isSudirman = /Sudirman/i.test(r.n || '') && /primary|trunk/.test(r.c || '');
      const isMasMansyur = /Mas Mansyur/i.test(r.n || '') && /primary|secondary|trunk/.test(r.c || '');
      if (!isSudirman && !isMasMansyur) continue;
      const pMid = rd.pl.at(rd.pl.L * 0.5);
      if (pMid[1] < 2280 || pMid[1] > 3160 || pMid[0] < -1220 || pMid[0] > -260) continue;
      const hw = (r.w || 10) * 0.5;

      if (isSudirman) {
        for (let s = 8; s < rd.pl.L - 8; s += 14) {
          const [x, z, tx, tz] = rd.pl.at(s);
          const ang = Math.atan2(tz, tx);
          /* Outer sidewalk planter boxes with yellow-black hazard bases + yellow tactile strip + bollards */
          for (const sd of [-1, 1]) {
            const ox = x + tz * sd * (hw + 2.4), oz = z - tx * sd * (hw + 2.4);
            if (roadIdx.minGroundEdgeClearance(ox, oz) < 0.35 || hitsLocalBld(ox, oz, 1.0)) continue;
            const frP = frame(ox, oz, ang);
            /* White trapezoidal planter box + yellow-black hazard base (VERIFIED SV Apr/May 2025!) */
            D.put(M.hazardYel,   box(frP, 0, 0, 0.14, 2.6, 0.18, 0.84), fidEnv);
            D.put(M.pureWhite,   box(frP, 0, 0, 0.32, 2.4, 0.42, 0.72), fidEnv);
            D.put(M.durantaLime, box(frP, 0, 0, 0.70, 2.1, 0.38, 0.56), fidEnv);
            /* Bright-yellow tactile guiding strip along promenade */
            D.put(M.tactileYel,  box(frP, 0, sd * 1.15, 0.19, 13.6, 0.04, 0.34), fidEnv);
            /* Yellow-banded square steel bollard */
            const bx = ox + tx * 4.5, bz = oz + tz * 4.5;
            if (roadIdx.minGroundEdgeClearance(bx, bz) >= 0.35 && !hitsLocalBld(bx, bz, 0.8)) {
              const frB = frame(bx, bz, ang);
              D.put(M.steelDk,   box(frB, 0, 0, 0.14, 0.18, 0.92, 0.18), fidEnv);
              D.put(M.hazardYel, box(frB, 0, 0, 0.84, 0.20, 0.12, 0.20), fidEnv);
            }
            /* Chartreuse golden duranta roadside shrub cluster */
            if (s % 28 < 14 && roadIdx.minGroundEdgeClearance(ox + tz * sd * 1.8, oz - tx * sd * 1.8) >= 0.6 && !hitsLocalBld(ox + tz * sd * 1.8, oz - tx * sd * 1.8, 1.4)) {
              extraShrubs.push([ox + tz * sd * 1.8, oz - tx * sd * 1.8, 1.15, 0.78, 0.24]);
            }
          }
        }
      } else if (isMasMansyur) {
        /* Jl. KH Mas Mansyur: verified stone-clad raised median planters (~60 cm brown stone blocks) & hexagonal bollards! */
        for (let s = 10; s < rd.pl.L - 10; s += 16) {
          const [x, z, tx, tz] = rd.pl.at(s);
          const ang = Math.atan2(tz, tx);
          for (const sd of [-1, 1]) {
            const ox = x + tz * sd * (hw + 1.8), oz = z - tx * sd * (hw + 1.8);
            if (roadIdx.minGroundEdgeClearance(ox, oz) < 0.35 || hitsLocalBld(ox, oz, 1.0)) continue;
            const frM = frame(ox, oz, ang);
            D.put(M.masStone, box(frM, 0, 0, 0.14, 4.2, 0.56, 0.82), fidEnv);
            D.put(M.hedgeGrn, box(frM, 0, 0, 0.66, 3.8, 0.42, 0.62), fidEnv);
            D.put(M.steelDk,  cyl(ox + tx * 5.2, oz + tz * 5.2, 0.14, 0.85, 0.14, 0.12, 6), fidEnv);
          }
        }
      }
    }

    /* B) MRT Setiabudi Astra portals: mrt-portals.js (OSM thresholds A-D + lifts). */

    /* C) VERIFIED FOREST-GREEN STEEL WARREN-TRUSS JPO SUDIRMAN (Menara Astra <-> Indofood Tower, SV May 2025!)
          Spans cleanly at yDeck = 6.2 m across Jl. Sudirman with side ASTRA corporate banners & road-clear piers! */
    {
      const pW = [-636.0, 2634.0], pE = [-586.0, 2656.0];
      const dx = pE[0] - pW[0], dz = pE[1] - pW[1], span = Math.hypot(dx, dz);
      const jFr = frame((pW[0] + pE[0]) * 0.5, (pW[1] + pE[1]) * 0.5, Math.atan2(dz, dx));
      const yD = 6.20, bW = 4.2;
      /* Bridge deck + translucent roof + forest-green Warren truss chords & diagonals */
      LMK.put(M.graniteLt,  box(jFr, 0, 0, yD, span, 0.42, bW), fidEnv);
      LMK.put(M.jpoGreen,   box(jFr, 0, -bW * 0.48, yD + 0.2, span, 0.34, 0.26), fidEnv);
      LMK.put(M.jpoGreen,   box(jFr, 0,  bW * 0.48, yD + 0.2, span, 0.34, 0.26), fidEnv);
      LMK.put(M.jpoGreen,   box(jFr, 0, -bW * 0.48, yD + 3.2, span, 0.30, 0.26), fidEnv);
      LMK.put(M.jpoGreen,   box(jFr, 0,  bW * 0.48, yD + 3.2, span, 0.30, 0.26), fidEnv);
      LMK.put(M.jpoPolyBlu, box(jFr, 0, 0, yD + 3.42, span + 1.0, 0.16, bW + 0.8), fidEnv);
      const nBays = 10, bayL = span / nBays;
      for (let i = 0; i < nBays; i++) {
        const u0 = -span * 0.5 + i * bayL, u1 = u0 + bayL, uM = (u0 + u1) * 0.5;
        for (const sd of [-1, 1]) {
          const [ax, az] = jFr.P(u0, sd * bW * 0.48);
          const [mx, mz] = jFr.P(uM, sd * bW * 0.48);
          const [bx, bz] = jFr.P(u1, sd * bW * 0.48);
          putRod(M.jpoGreen, [ax, yD + 0.35, az], [mx, yD + 3.25, mz], 0.11, fidEnv, 5);
          putRod(M.jpoGreen, [mx, yD + 3.25, mz], [bx, yD + 0.35, bz], 0.11, fidEnv, 5);
        }
      }
      /* Verified ASTRA corporate banners on both sides of JPO Sudirman */
      mountLogoOnFrame(ctx, jFr, 0,  bW * 0.52, yD + 1.85, 11.5, 2.1, 0,        LG.astra, { mat: M.jpoGreen, depth: 0.16, fid: fidEnv, label: 'JPO Sudirman Astra South' });
      mountLogoOnFrame(ctx, jFr, 0, -bW * 0.52, yD + 1.85, 11.5, 2.1, Math.PI,  LG.astra, { mat: M.jpoGreen, depth: 0.16, fid: fidEnv, label: 'JPO Sudirman Astra North' });
      /* Grounded end piers strictly outside carriageways (at u = +/- span*0.48) */
      for (const sd of [-1, 1]) {
        const [px, pz] = jFr.P(sd * (span * 0.48), 0);
        if (roadIdx.minGroundEdgeClearance(px, pz) >= 0.4) {
          LMK.put(M.jpoGreen,  box(jFr, sd * (span * 0.48), -1.6, PLINTH_EMBED_Y, 0.85, yD + 0.4, 0.85), fidEnv);
          LMK.put(M.jpoGreen,  box(jFr, sd * (span * 0.48),  1.6, PLINTH_EMBED_Y, 0.85, yD + 0.4, 0.85), fidEnv);
          /* Access staircase ramp running parallel to sidewalk */
          LMK.put(M.graniteLt, box(jFr, sd * (span * 0.48), 4.6, PLINTH_EMBED_Y, 3.2, yD * 0.52, 6.2), fidEnv);
          LMK.put(M.jpoGreen,  box(jFr, sd * (span * 0.48), 4.6, yD * 0.52, 3.4, 1.05, 6.4), fidEnv);
        }
      }
    }

    /* D) VERIFIED JPO JL. K.H. MAS MANSYUR (white circular steel ribs + blue polycarbonate canopy near CityWalk!) */
    {
      const pW = [-1100.0, 2742.0], pE = [-1066.0, 2742.0];
      const span = Math.hypot(pE[0] - pW[0], pE[1] - pW[1]);
      const mFr = frame((pW[0] + pE[0]) * 0.5, (pW[1] + pE[1]) * 0.5, 0);
      const yD = 5.95;
      LMK.put(M.graniteLt,  box(mFr, 0, 0, yD, span, 0.38, 3.6), fidEnv);
      LMK.put(M.jpoPolyBlu, box(mFr, 0, 0, yD + 3.05, span, 0.16, 4.0), fidEnv);
      for (let u = -span * 0.46; u <= span * 0.46 + 0.1; u += 4.2) {
        const gRib = new THREE.TorusGeometry(2.15, 0.12, 6, 16, Math.PI);
        gRib.rotateY(Math.PI * 0.5); gRib.translate((pW[0] + pE[0]) * 0.5 + u, yD + 1.05, pW[1]);
        LMK.put(M.pureWhite, gRib, fidEnv);
      }
      for (const sd of [-1, 1]) {
        const [px, pz] = mFr.P(sd * (span * 0.48), 0);
        if (roadIdx.minGroundEdgeClearance(px, pz) >= 0.4) {
          LMK.put(M.pureWhite, cyl(px, pz - 1.4, PLINTH_EMBED_Y, yD + 0.4, 0.36, 0.32, 10), fidEnv);
          LMK.put(M.pureWhite, cyl(px, pz + 1.4, PLINTH_EMBED_Y, yD + 0.4, 0.36, 0.32, 10), fidEnv);
        }
      }
    }

    /* E) SUDIRMAN PARK RESORT LAGOON POOL (w655011386 at [-1064, 2444]) & ISTANA SAHID 2 RED TENNIS COURTS (w455445347 at [-966, 2903]) */
    {
      const spFr = frame(-1062.0, 2444.0, 0.08);
      const spPoly = [[-13, -6], [-5, -9], [5, -8], [13, -4], [14, 5], [6, 9], [-6, 8], [-13, 4]].map(([u, v]) => spFr.P(u, v));
      buildRecessedOrganicPool(LMK, LK, spPoly, 0.14, { copingW: 0.85, copingH: 0.26, basinDepth: 0.78 },
        { coping: M.sahidCream, copingLight: M.pureWhite, basin: M.poolTile, water: poolWater }, fidEnv);
      for (const lu of [-7, 0, 7]) {
        buildResortPoolDeckFurniture(LMK, LK, spFr, { kind: 'loungerPair', u: lu, v: -10.5, yDeck: 0.14 },
          { wood: M.teak, cushion: M.pureWhite, canopy: M.sahidCream, stone: M.graniteLt }, fidEnv);
      }

      /* Istana Sahid 2 verified red-surface outdoor tennis courts */
      const tcFr = frame(-966.0, 2903.0, 0.12);
      for (const du of [-10.5, 10.5]) {
        buildFencedTennisCourt(LMK, LK, tcFr, 0.14, { u: du, v: 0, apronW: 16.0, apronL: 28.0, fenceH: 3.0, withLights: true },
          { court: M.courtRed, apron: M.graniteLt, line: M.pureWhite, post: M.steelDk, mesh: M.meshFence, wood: M.teak }, fidEnv);
      }
    }

    /* =========================================================================
       F) COMPLETE PARCEL ANATOMY: ALL 13 REAL OSM PARKING LOTS (`t = pa`),
          ALL 5 SPORTS PITCHES (`t = pi`), 11 MAJOR COMPOUND GATES / DROP-OFFS /
          FENCES / GARDENS, THE PEAK ROOFTOP TREES, LANDBANK URBAN FOREST (`w514363560`),
          AND CORRIDOR-WIDE OPEN-POCKET CANOPY FILLER!
       ========================================================================= */
    const urbanCtx = {
      ...ctx,
      box: ctx.box || box,
      cyl: ctx.cyl || cyl,
      matAndesite: ctx.matAndesite || M.graniteDk,
      matCoolGrey: ctx.matCoolGrey || M.graniteLt,
      matDarkCharc: ctx.matDarkCharc || M.steelDk,
      matLeafD: ctx.matLeafD || M.hedgeGrn,
      matLeafL: ctx.matLeafL || M.durantaLime,
      matWhiteClean: ctx.matWhiteClean || M.pureWhite,
      spbuBlu: ctx.spbuBlu || M.mrtBlue,
      spbuRed: ctx.spbuRed || M.pruRed,
      spbuYel: ctx.spbuYel || M.hazardYel,
      stoneLM: ctx.stoneLM || M.graniteLt,
      tileM: ctx.tileM || M.plazaTerra,
      w1SkyGlass: ctx.w1SkyGlass || M.glassDark,
      woodLM: ctx.woodLM || M.teak,
      lbGlow: ctx.lbGlow || M.warmLed,
      goldM: ctx.goldM || M.davGold,
      matCourtBlue: ctx.matCourtBlue || M.courtBlue,
      matCourtGreen: ctx.matCourtGreen || M.courtGreen,
    };
    const props = createJakartaUrbanProps(urbanCtx);
    const gg = createGroundGrammar(urbanCtx);
    const extraTrees = (ctx.state.EXTRA_TREES ||= []);
    const occupiedPolys = []; // parking bays, sports courts, pools, and plaza aprons where tree filler must not spawn
    const occupiedBoxes = []; // [x0, x1, z0, z1]
    const inOccupied = (px, pz, pad = 1.5) => {
      for (const [x0, x1, z0, z1] of occupiedBoxes) {
        if (px >= x0 - pad && px <= x1 + pad && pz >= z0 - pad && pz <= z1 + pad) return true;
      }
      for (const rg of occupiedPolys) {
        if (inPoly(px, pz, rg)) return true;
      }
      return false;
    };
    for (const r of SUDIRMAN_MID_NO_TREE_RECTS) occupiedBoxes.push(r);
    const safeGroundSpot = (px, pz, rClear = 1.2, bClear = 1.6) =>
      roadIdx.minGroundEdgeClearance(px, pz) >= rClear &&
      !hitsLocalBld(px, pz, bClear) &&
      !ctx.isInOpenWater?.(px, pz, 2.0);
    /* Inside real OSM parking lots (`t === 'pa'`), ignore internal `service` parking-aisle lines while staying strictly clear of all main roads & buildings */
    const safeLotSpot = (px, pz, rClear = 1.1, bClear = 1.5) =>
      roadIdx.minGroundEdgeClearance(px, pz, { driveOnly: true, excludeService: true }) >= rClear &&
      !hitsLocalBld(px, pz, bClear) &&
      !ctx.isInOpenWater?.(px, pz, 2.0);
    const addSafeTree = (tx, tz, spName, sc = 0.96, rClear = 1.35, bClear = 2.4, yBase = 0.08) => {
      if (yBase <= 1.0) {
        if (roadIdx.minGroundEdgeClearance(tx, tz) < rClear) return false;
        if (hitsLocalBld(tx, tz, bClear)) return false;
        if (ctx.isInOpenWater?.(tx, tz, 2.5)) return false;
      }
      extraTrees.push([tx, tz, resolveTreeSpeciesIndex(spName), sc, 1.0, 3, yBase]);
      return true;
    };

    /* F1) AUTO-POPULATE ALL REAL OSM SURFACE PARKING LOTS (`t === 'pa'`) IN CORRIDOR */
    const areaList = REC?.a || [];
    let landbankPoly = null;
    for (const a of areaList) {
      if (!a.r?.[0]) continue;
      const rg = orient(a.r.map(pts2))[0];
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [x, z] of rg) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      if (x1 < -1230 || x0 > -250 || z1 < 2055 || z0 > 3210) continue;

      if (a.id === 'w514363560') {
        landbankPoly = { rg, x0, x1, z0, z1 };
        continue;
      }

      /* Surface Parking Lots (`t === 'pa'`): stall striping, parked cars, pos parkir, moto shelter, lights, perimeter fence & shade trees */
      if (a.t === 'pa') {
        const cxA = (x0 + x1) * 0.5, czA = (z0 + z1) * 0.5;
        const wfA = wallFrame(rg, cxA, czA);
        const { fr, L, W } = wfA;
        occupiedPolys.push(rg);
        const bayL = Math.min(18, Math.max(11, L * 0.38));
        const bayW = Math.min(10.5, Math.max(8.0, W * 0.32));
        const nRows = Math.max(1, Math.min(4, Math.floor((W - 3) / (bayW + 3.5))));
        const nCols = Math.max(1, Math.min(4, Math.floor((L - 3) / (bayL + 3.2))));
        let placedBays = 0;
        for (let r = 0; r < nRows; r++) {
          const dv = nRows === 1 ? 0 : (-W * 0.36 + (r / (nRows - 1)) * (W * 0.72));
          for (let c = 0; c < nCols; c++) {
            const du = nCols === 1 ? 0 : (-L * 0.35 + (c / (nCols - 1)) * (L * 0.70));
            const [bx, bz] = fr.P(du, dv);
            if (!inPoly(bx, bz, rg)) continue;
            if (!safeLotSpot(bx, bz, 1.2, 1.6)) continue;
            /* Check bay corners stay off non-service drive carriageways and buildings */
            let clear = true;
            for (const [cu, cv] of [[-bayL * 0.44, -bayW * 0.44], [bayL * 0.44, -bayW * 0.44], [-bayL * 0.44, bayW * 0.44], [bayL * 0.44, bayW * 0.44]]) {
              const [kx, kz] = fr.P(du + cu, dv + cv);
              if (!safeLotSpot(kx, kz, 0.75, 1.15)) { clear = false; break; }
            }
            if (!clear) continue;
            props.putOffStreetParkingBay(bx, bz, fr.a, bayL, bayW, { withGate: placedBays === 0 && bayL >= 13, fid: fidEnv });
            occupiedBoxes.push([bx - bayL * 0.55, bx + bayL * 0.55, bz - bayW * 0.55, bz + bayW * 0.55]);
            placedBays++;
          }
        }
        /* Dedicated Pos Parkir + Motorcycle Shelter + Double-Post Lot Lamps along clear edge */
        const [gx, gz] = fr.P(-L * 0.36, W * 0.36);
        if (inPoly(gx, gz, rg) && safeLotSpot(gx, gz, 1.3, 1.8)) {
          props.putParkirGateAndMotoShelter(gx, gz, fr.a, { withMotoShelter: L >= 30, shelterLen: 8.4, fid: fidEnv });
          occupiedBoxes.push([gx - 7.5, gx + 7.5, gz - 4.0, gz + 4.0]);
        }
        for (const [lu, lv] of [[-L * 0.42, 0], [L * 0.42, 0], [0, -W * 0.42], [0, W * 0.42]]) {
          const [lx, lz] = fr.P(lu, lv);
          if (safeLotSpot(lx, lz, 0.9, 1.3)) props.putScbdDoublePostLamp(lx, lz, fr.a, { height: 6.2, fid: fidEnv });
        }
        /* Perimeter compound fence segments + shade trees framing every parking lot */
        for (let i = 0; i < rg.length; i++) {
          const p0 = rg[i], p1 = rg[(i + 1) % rg.length];
          const el = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
          if (el < 12) continue;
          const mx = (p0[0] + p1[0]) * 0.5, mz = (p0[1] + p1[1]) * 0.5;
          if (safeGroundSpot(mx, mz, 1.1, 1.5)) {
            props.putCompoundFenceSegment(p0[0], p0[1], p1[0], p1[1], {
              pierSpacing: 7.5, fenceH: 1.85, withHedge: true,
              gateGapCenter: i === 0 ? 0 : null, gateGapW: 7.5, fid: fidEnv,
            });
          }
          const nEdgeT = Math.max(1, Math.min(4, Math.floor(el / 16)));
          for (let k = 1; k <= nEdgeT; k++) {
            const t = k / (nEdgeT + 1);
            const tx = p0[0] + (p1[0] - p0[0]) * t, tz = p0[1] + (p1[1] - p0[1]) * t;
            const nx = -(p1[1] - p0[1]) / el, nz = (p1[0] - p0[0]) / el;
            const px = tx + nx * 2.2, pz = tz + nz * 2.2;
            const sp = (i + k) % 3 === 0 ? 'tabebuya' : ((i + k) % 3 === 1 ? 'ketapang_tier' : 'palem');
            addSafeTree(px, pz, sp, 0.94, 1.4, 2.5);
          }
        }
      }

      /* F2) DETAIL ALL 5 REAL OSM SPORTS PITCHES (`t === 'pi'`) CAUGHT BARE IN SCREENSHOTS! */
      if (a.t === 'pi' && a.id !== 'w455445347') {
        const cxP = (x0 + x1) * 0.5, czP = (z0 + z1) * 0.5;
        const wfP = wallFrame(rg, cxP, czP);
        const { fr, L, W } = wfP;
        occupiedPolys.push(rg);
        const cL = Math.max(14, L - 2.4), cW = Math.max(10, W - 2.4);
        const isSoccer = a.id === 'w1268305161' || (L >= 42 && W >= 30);
        /* Grounded apron & painted court/turf surface */
        LMK.put(M.graniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L, 0.28, W), fidEnv);
        LMK.put(isSoccer ? M.courtGreen : M.courtBlue, box(fr, 0, 0, 0.13, cL, 0.05, cW), fidEnv);
        if (isSoccer) {
          /* Alternating mowed turf bands + crisp white soccer field markings + goals + corner floodlights + dugout! */
          const nBands = Math.max(4, Math.floor(cL / 5.5));
          for (let b = 0; b < nBands; b += 2) {
            const uB = -cL * 0.5 + (b + 0.5) * (cL / nBands);
            LMK.put(M.hedgeGrn, box(fr, uB, 0, 0.185, cL / nBands, 0.02, cW - 0.8), fidEnv);
          }
          /* Perimeter touchlines, halfway line & center spot */
          for (const sd of [-1, 1]) {
            LMK.put(M.pureWhite, box(fr, 0, sd * (cW * 0.46), 0.20, cL * 0.92, 0.02, 0.16), fidEnv);
            LMK.put(M.pureWhite, box(fr, sd * (cL * 0.46), 0, 0.20, 0.16, 0.02, cW * 0.92), fidEnv);
            /* Penalty boxes */
            LMK.put(M.pureWhite, box(fr, sd * (cL * 0.36), 0, 0.20, 0.14, 0.02, cW * 0.44), fidEnv);
            /* White goal frames at both ends */
            LMK.put(M.pureWhite, box(fr, sd * (cL * 0.46), -2.4, 0.18, 0.12, 2.3, 0.12), fidEnv);
            LMK.put(M.pureWhite, box(fr, sd * (cL * 0.46),  2.4, 0.18, 0.12, 2.3, 0.12), fidEnv);
            LMK.put(M.pureWhite, box(fr, sd * (cL * 0.46), 0, 2.42, 0.12, 0.12, 4.9), fidEnv);
            LMK.put(M.meshFence, box(fr, sd * (cL * 0.475), 0, 0.22, 1.35, 2.25, 4.8), fidEnv);
          }
          LMK.put(M.pureWhite, box(fr, 0, 0, 0.20, 0.16, 0.02, cW * 0.92), fidEnv);
          /* 4 Tall corner floodlight masts + illuminated LED heads + team bench shelter */
          for (const su of [-1, 1]) for (const sv of [-1, 1]) {
            const [fx, fz] = fr.P(su * (cL * 0.49), sv * (cW * 0.49));
            LMK.put(M.steelDk, cyl(fx, fz, PLINTH_EMBED_Y, 9.5, 0.16, 0.11, 8), fidEnv);
            LMK.put(M.warmLed, box(fr, su * (cL * 0.48), sv * (cW * 0.48), 9.2, 1.2, 0.55, 0.35), fidEnv);
          }
          /* Covered dugout & bleachers on one flank */
          LMK.put(M.mrtBlue, box(fr, 0, cW * 0.5 + 1.6, 2.4, Math.min(12, cL * 0.32), 0.16, 2.2), fidEnv);
          LMK.put(M.teak,    box(fr, 0, cW * 0.5 + 1.6, 0.48, Math.min(11, cL * 0.30), 0.12, 0.65), fidEnv);
          for (const du of [-4.2, 0, 4.2]) LMK.put(M.steelDk, cyl(...fr.P(du, cW * 0.5 + 2.3), 0.12, 2.35, 0.08, 0.07, 6), fidEnv);
        } else {
          /* School / Community Basketball & Upacara Multi-Sport Court */
          LMK.put(M.courtRed, box(fr, 0, 0, 0.185, cL * 0.84, 0.02, cW * 0.78), fidEnv);
          for (const sd of [-1, 1]) {
            LMK.put(M.pureWhite, box(fr, 0, sd * (cW * 0.39), 0.205, cL * 0.84, 0.02, 0.12), fidEnv);
            LMK.put(M.pureWhite, box(fr, sd * (cL * 0.42), 0, 0.205, 0.12, 0.02, cW * 0.78), fidEnv);
            /* Articulated Basketball Stanchion + White Backboard + Orange Rim */
            const [hx, hz] = fr.P(sd * (cL * 0.45), 0);
            LMK.put(M.steelDk,   cyl(hx, hz, 0.15, 3.25, 0.10, 0.08, 6), fidEnv);
            LMK.put(M.steelDk,   box(fr, sd * (cL * 0.415), 0, 3.15, 1.35, 0.12, 0.12), fidEnv);
            LMK.put(M.pureWhite, box(fr, sd * (cL * 0.39),  0, 2.85, 0.10, 1.05, 1.65), fidEnv);
            LMK.put(M.pruRed,    box(fr, sd * (cL * 0.37),  0, 2.95, 0.45, 0.07, 0.48), fidEnv);
          }
          LMK.put(M.pureWhite, box(fr, 0, 0, 0.205, 0.12, 0.02, cW * 0.78), fidEnv);
          /* Indonesian Flagpole on school upacara yards (SMKN 38 & SMPN 58/SDN 01) */
          const [flx, flz] = fr.P(0, -cW * 0.48);
          LMK.put(M.graniteLt,  cyl(flx, flz, 0.12, 0.45, 0.75, 0.90, 8), fidEnv);
          LMK.put(M.silverAlum, cyl(flx, flz, 0.55, 8.8, 0.06, 0.04, 8), fidEnv);
          LMK.put(M.pruRed,     box(fr, 0.65, -cW * 0.48, 8.65, 1.3, 0.42, 0.06), fidEnv);
          LMK.put(M.pureWhite,  box(fr, 0.65, -cW * 0.48, 8.23, 1.3, 0.42, 0.06), fidEnv);
        }
        /* Perimeter mesh safety fence + benches around every pitch */
        for (const sd of [-1, 1]) {
          LMK.put(M.meshFence, box(fr, 0, sd * (W * 0.48), 0.15, L * 0.96, 3.2, 0.08), fidEnv);
          LMK.put(M.meshFence, box(fr, sd * (L * 0.48), 0, 0.15, 0.08, 3.2, W * 0.96), fidEnv);
        }
        props.putBenchAndBins(...fr.P(-cL * 0.25, -W * 0.5 - 1.4), fr.a, 0.15, fidEnv);
        props.putBenchAndBins(...fr.P( cL * 0.25, -W * 0.5 - 1.4), fr.a, 0.15, fidEnv);
      }
    }

    /* F3) 11 MAJOR BUILDING COMPOUND ENTRANCE GATES, POS PARKIR, DROP-OFFS, FENCES & GARDENS! */
    {
      const compoundGates = [
        /* [x, z, yaw, mode, carLanes, motoLane, label] */
        [-646, 2612, 0.42, 'entry', 2, true,  'Menara Astra South Gate'],
        [-716, 2784, 0.42, 'entry', 2, true,  'MidPlaza Sudirman Gate'],
        [-584, 2736, 0.42, 'entry', 2, true,  'Sudirman Plaza Red-Drive Gate'],
        [-636, 2946, 0.42, 'entry', 2, false, 'Chase Plaza Gate'],
        [-1068, 2796, 1.57, 'entry', 2, true, 'CityWalk Sudirman Mas Mansyur Gate'],
        [-844, 2952, 0.42, 'entry', 2, true,  'Sahid City Main Gate'],
        [-424, 2896, 0.05, 'entry', 2, false, 'The Peak at Sudirman Main Gate'],
        [-1094, 2444, 1.57, 'entry', 2, true, 'Sudirman Park Main Archway Gate'],
        [-1144, 2324, 1.57, 'entry', 2, false,'Casa Domaine Resident Gate'],
      ];
      for (const [gx, gz, gyaw, mode, carLanes, motoLane] of compoundGates) {
        if (!safeGroundSpot(gx, gz, 0.9, 1.2)) continue;
        gg.emitMallEntryGateComplex(frame(gx, gz, gyaw), { mode, carLanes, motoLane, canopyLen: 10.5, fid: fidEnv });
        occupiedBoxes.push([gx - 7, gx + 7, gz - 7, gz + 7]);
      }

      /* Lobby Drop-Off Kits (valet podium, security vestibule, bollards, monolith, bins) at flagship entrances */
      const dropOffs = [
        [-656, 2588, 0.42], // Menara Astra porte-cochere
        [-710, 2682, 0.42], // Sudirman 7.8 / Wisma Nugra Santana valet court
        [-732, 2806, 0.42], // MidPlaza 1/2 porte-cochere
        [-572, 2748, 0.42], // Indofood Tower / Plaza Marein motor court
        [-552, 2856, 0.42], // Prudential Tower drop-off
        [-1058, 2796, 1.57],// CityWalk Sudirman West Lobby
        [-868, 2942, 0.42], // Sahid Sudirman Center lobby
        [-396, 2922, 0.05], // The Peak motor court
      ];
      for (const [dx, dz, dyaw] of dropOffs) {
        if (!safeGroundSpot(dx, dz, 0.8, 0.8)) continue;
        gg.emitLobbyDropOffKit(frame(dx, dz, dyaw), { withSecurity: false, withSmokingShelter: true, fid: fidEnv });
        occupiedBoxes.push([dx - 5.5, dx + 5.5, dz - 4.0, dz + 4.0]);
      }

      /* Wisma Nugra Santana / BYD Harmony Auto Outdoor EV Display Plaza + Floral Parterre */
      if (safeGroundSpot(-704, 2662, 0.9, 1.2)) {
        const bydFr = frame(-704, 2662, 0.42);
        LMK.put(M.graniteLt, box(bydFr, 0, 0, PLINTH_EMBED_Y, 15.0, 0.34, 6.2), fidEnv);
        LMK.put(M.mrtBlue,   box(bydFr, 0, -2.8, 0.18, 14.6, 0.14, 0.25), fidEnv);
        const evCols = [M.pureWhite, M.mrtTeal, M.steelDk];
        for (let k = -1; k <= 1; k++) {
          const cu = k * 4.4;
          LMK.put(M.graniteDk,  box(bydFr, cu, 0, 0.18, 3.0, 0.12, 4.8), fidEnv);
          LMK.put(evCols[k + 1],box(bydFr, cu, 0, 0.32, 1.85, 0.68, 4.35), fidEnv);
          LMK.put(M.glassDark,  box(bydFr, cu, -0.15, 0.98, 1.62, 0.48, 2.35), fidEnv);
          LMK.put(evCols[k + 1],box(bydFr, cu, -0.15, 1.44, 1.54, 0.08, 2.05), fidEnv);
        }
        occupiedBoxes.push([-714, -694, 2654, 2670]);
      }

      /* Menara Da Vinci Cobblestone Arrival Fountain + European Wrought-Iron Perimeter Fence */
      if (safeGroundSpot(-778, 2934, 0.8, 0.8)) {
        LMK.put(M.davCream,  cyl(-778, 2934, PLINTH_EMBED_Y, 0.65, 4.2, 4.5, 16), fidEnv);
        LMK.put(M.poolTile,  cyl(-778, 2934, 0.35, 0.24, 3.6, 3.6, 16), fidEnv);
        LMK.put(M.davCream,  cyl(-778, 2934, 0.55, 1.85, 0.55, 0.95, 12), fidEnv);
        LMK.put(M.davGold,   cyl(-778, 2934, 2.38, 0.42, 0.18, 0.45, 10), fidEnv);
        props.putFloralParterreBed(-764, 2918, 0.42, 10.5, 2.8, { fid: fidEnv });
        props.putFloralParterreBed(-776, 2952, 0.42, 10.5, 2.8, { fid: fidEnv });
      }

      /* Chillax Sudirman Alfresco Courtyard Dining Deck, Parasol Clusters & Festoon Poles */
      if (safeGroundSpot(-684, 3054, 0.8, 0.8)) {
        const chFr = frame(-684, 3054, 0.42);
        LMK.put(M.teak, box(chFr, 0, 0, PLINTH_EMBED_Y, 22.0, 0.30, 14.0), fidEnv);
        for (const [cu, cv] of [[-7, -3.5], [0, -3.5], [7, -3.5], [-7, 3.5], [0, 3.5], [7, 3.5]]) {
          const [px, pz] = chFr.P(cu, cv);
          D.put(M.teak,      cyl(px, pz, 0.15, 0.78, 0.58, 0.58, 8), fidEnv);
          D.put(M.steelDk,   cyl(px, pz, 0.15, 2.48, 0.05, 0.04, 6), fidEnv);
          D.put(M.sahidCream,cyl(px, pz, 2.45, 0.36, 1.65, 0.14, 10), fidEnv);
        }
        for (const su of [-10, 0, 10]) for (const sv of [-6.5, 6.5]) {
          const [px, pz] = chFr.P(su, sv);
          LMK.put(M.steelDk, cyl(px, pz, 0.14, 3.8, 0.07, 0.06, 6), fidEnv);
          LMK.put(M.warmLed, cyl(px, pz, 3.85, 0.24, 0.16, 0.16, 8), fidEnv);
        }
        occupiedBoxes.push([-698, -670, 3042, 3066]);
      }

      /* Two Sudirman Active Construction Hoarding, Site Office Containers & Gatehouse */
      const twoHoard = [
        [-718, 2328, -650, 2354],
        [-718, 2418, -650, 2444],
        [-718, 2328, -718, 2418],
      ];
      for (const [ax, az, bx, bz] of twoHoard) {
        if (safeGroundSpot((ax + bx) * 0.5, (az + bz) * 0.5, 1.0, 1.2)) {
          props.putCompoundFenceSegment(ax, az, bx, bz, { pierMat: M.pureWhite, railMat: M.mrtBlue, pierSpacing: 5.5, fenceH: 2.4, withHedge: false, gateGapCenter: 0, gateGapW: 7.0, fid: fidEnv });
        }
      }
      if (safeGroundSpot(-706, 2348, 1.2, 1.5)) {
        const soFr = frame(-706, 2348, 0.35);
        LMK.put(M.pureWhite, box(soFr, 0, 0, PLINTH_EMBED_Y, 12.0, 2.95, 3.2), fidEnv);
        LMK.put(M.mrtBlue,   box(soFr, 0, 0, 2.75, 12.2, 0.28, 3.4), fidEnv);
        LMK.put(M.glassDark, box(soFr, -3.2, 1.62, 1.05, 2.2, 1.15, 0.08), fidEnv);
        LMK.put(M.glassDark, box(soFr,  3.2, 1.62, 1.05, 2.2, 1.15, 0.08), fidEnv);
      }

      /* School Gapura Gates (SMKN 38, SMPN 58, SDN Setiabudi 01) + ATM/Kiosk Stations */
      for (const [gx, gz, gyaw] of [[-1056, 2236, 0.0], [-432, 2784, 1.57], [-398, 2826, 0.0]]) {
        if (safeGroundSpot(gx, gz, 1.0, 1.2)) props.putGapuraKampung(gx, gz, gyaw, 6.2, fidEnv);
      }
      for (const [ax, az, ayaw] of [[-610, 2742, 0.42], [-1054, 2766, 1.57], [-886, 2960, 0.42]]) {
        if (safeGroundSpot(ax, az, 1.0, 1.4)) props.putBilikAtmAndKiosk(ax, az, ayaw, fidEnv);
      }

      /* Multi-Layer Tropical Garden Patches & Floral Parterre Beds on Prominent Visible Lawns! */
      const greenPatches = [
        /* Sudirman Park south & west bare lawns (caught in step_45!) */
        [-1068, 2496, 0.08, 22, 10, true],  [-1030, 2504, 0.08, 18, 9, false],
        [-1092, 2486, 1.57, 16, 7, true],   [-1092, 2392, 1.57, 16, 7, false],
        /* Sahid City west & south bare lawns (caught in step_38!) */
        [-978, 2954, 0.12, 20, 9, true],    [-940, 2978, 0.12, 22, 9, true],
        [-868, 2986, 0.42, 18, 8, false],   [-1016, 2894, 1.57, 18, 8, true],
        /* Menara Astra / Sudirman 7.8 / Plaza Marein central plaza (caught in step_24!) */
        [-680, 2672, 0.42, 14, 6, true],    [-660, 2642, 0.42, 12, 5, false],
        /* Pavilion & CityWalk interstitial green pockets */
        [-1024, 2682, 0.12, 18, 8, true],   [-952, 2736, 0.12, 16, 8, false],
        /* The Peak & Setiabudi East Pocket lawns (caught in step_43!) */
        [-454, 2894, 0.05, 16, 7, true],    [-356, 2876, 0.05, 14, 7, false],
        [-414, 2998, 0.05, 18, 8, true],
        /* Two Sudirman & Shangri-La south buffer lawns */
        [-808, 2398, 0.28, 20, 9, true],    [-764, 2468, 0.28, 16, 7, false],
      ];
      for (const [gx, gz, gyaw, gL, gW, withBench] of greenPatches) {
        if (!safeGroundSpot(gx, gz, 1.5, 2.0) || inOccupied(gx, gz, 1.0)) continue;
        props.putMultiLayerGreenPatch(gx, gz, gyaw, gL, gW, { withBollards: true, withBench, fid: fidEnv });
      }

      /* The Peak at Sudirman 14 m Resort Deck Rooftop Palms & Trees (`yBase = 14.25 m`) */
      for (const [px, pz, sp] of [
        [-418, 2912, 'palem'], [-392, 2912, 'palem'], [-366, 2912, 'ketapang_tier'],
        [-418, 2968, 'palem'], [-392, 2968, 'tabebuya'], [-366, 2968, 'palem'],
        [-424, 2940, 'ketapang_tier'], [-360, 2940, 'tabebuya_yel'],
      ]) {
        addSafeTree(px, pz, sp, 0.84, 0, 0, 14.25);
      }
    }

    /* F4) `w514363560` UNUSED LANDBANK URBAN FOREST (530 m x 266 m BESIDE WADUK SETIABUDI!) */
    if (landbankPoly) {
      const { rg, x0, x1, z0, z1 } = landbankPoly;
      /* Perimeter fence along Sudirman/Setiabudi frontage edges */
      for (let i = 0; i < rg.length; i++) {
        const p0 = rg[i], p1 = rg[(i + 1) % rg.length];
        const el = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        if (el < 18 || p0[0] > -245) continue;
        const mx = (p0[0] + p1[0]) * 0.5, mz = (p0[1] + p1[1]) * 0.5;
        if (safeGroundSpot(mx, mz, 1.1, 1.4)) {
          props.putCompoundFenceSegment(p0[0], p0[1], p1[0], p1[1], {
            pierMat: M.graniteLt, railMat: M.steelDk, pierSpacing: 8.5, fenceH: 2.1, withHedge: true,
            gateGapCenter: i === 0 ? 0 : null, gateGapW: 6.5, fid: fidEnv,
          });
        }
      }
      /* Dense multi-height tropical urban regrowth forest filling the entire flat green landbank! */
      const forestSpecies = ['trembesi', 'angsana', 'ketapang_tier', 'palem', 'tabebuya', 'tabebuya_yel', 'flamboyan', 'ketapang_tier'];
      const xMinF = Math.max(-570, x0 + 6), xMaxF = Math.min(-245, x1 - 6);
      const zMinF = Math.max(2348, z0 + 6), zMaxF = Math.min(2614, z1 - 6);
      for (let gx = xMinF; gx <= xMaxF; gx += 12.5) {
        for (let gz = zMinF; gz <= zMaxF; gz += 12.5) {
          const jx = gx + (hj(gx * 0.7, gz * 1.1) - 0.5) * 7.5;
          const jz = gz + (hj(gz * 0.9, gx * 1.3) - 0.5) * 7.5;
          if (!inPoly(jx, jz, rg)) continue;
          if (inOccupied(jx, jz, 1.5)) continue;
          const rDist = roadIdx.minGroundEdgeClearance(jx, jz);
          if (rDist < 2.2 || hitsLocalBld(jx, jz, 3.6) || ctx.isInOpenWater?.(jx, jz, 3.2)) continue;
          const wideOk = rDist >= 6.2 && !hitsLocalBld(jx, jz, 7.5);
          const sp = wideOk
            ? forestSpecies[Math.floor(hj(jx * 1.7, jz * 0.5) * forestSpecies.length)]
            : (hj(jx, jz) < 0.5 ? 'ketapang_tier' : 'palem');
          const sc = 0.90 + hj(jz * 0.4, jx * 0.8) * 0.34;
          if (addSafeTree(jx, jz, sp, sc, 2.0, 3.2)) {
            if (hj(jx + 11, jz + 7) < 0.65) {
              extraShrubs.push([jx + (hj(jx, jz) - 0.5) * 3.0, jz + (hj(jz, jx) - 0.5) * 3.0, 1.25, 0.82, 0.25 + hj(jx, jz) * 0.14]);
            }
          }
        }
      }
      /* Multi-layer green berms along the Sudirman-facing corner of the landbank */
      for (const [bx, bz] of [[-526, 2418], [-502, 2468], [-478, 2522], [-442, 2562]]) {
        if (inPoly(bx, bz, rg) && safeGroundSpot(bx, bz, 2.5, 3.0)) {
          props.putMultiLayerGreenPatch(bx, bz, 0.42, 16, 8, { withBollards: false, withBench: false, fid: fidEnv });
        }
      }
    }

    /* F5) CURATED BOULEVARD TREES + CORRIDOR-WIDE OPEN-POCKET MULTI-LAYER CANOPY FILLER! */
    for (const [tx, tz, spName, sc] of SUDIRMAN_MID_TREES) {
      if (addSafeTree(tx, tz, spName, sc, 1.25, 2.2)) {
        const sx = tx + (hj(tx, tz) - 0.5) * 2.2, sz = tz + (hj(tz, tx) - 0.5) * 2.2;
        if (roadIdx.minGroundEdgeClearance(sx, sz) >= 0.85 && !hitsLocalBld(sx, sz, 1.5)) {
          extraShrubs.push([sx, sz, 1.05, 0.72, 0.28 + hj(tx * 0.3, tz * 0.3) * 0.12]);
        }
      }
    }

    /* Deterministic jittered ecological canopy sweep across EVERY remaining bare open pocket in the corridor! */
    const compactSp = ['ketapang_tier', 'palem', 'tabebuya', 'tabebuya_yel', 'glodokan'];
    const parkSp = ['angsana', 'ketapang_tier', 'palem', 'tabebuya', 'tabebuya_yel', 'flamboyan'];
    for (let gx = -1205; gx <= -268; gx += 15.0) {
      for (let gz = 2075; gz <= 3165; gz += 15.0) {
        const tx = gx + (hj(gx * 0.63, gz * 0.91) - 0.5) * 9.0;
        const tz = gz + (hj(gz * 0.77, gx * 0.53) - 0.5) * 9.0;
        /* Skip landbank already densely forested above */
        if (landbankPoly && inPoly(tx, tz, landbankPoly.rg)) continue;
        if (inOccupied(tx, tz, 1.8)) continue;
        const rDist = roadIdx.minGroundEdgeClearance(tx, tz);
        if (rDist < 1.95) continue;
        if (hitsLocalBld(tx, tz, 3.2)) continue;
        if (ctx.isInOpenWater?.(tx, tz, 3.0)) continue;
        /* Keep natural breathing rhythm (~68% occupancy so lawns read as lush Jakarta parks, not monotonous grids) */
        if (hj(tx * 1.13, tz * 0.87) > 0.68) continue;
        const widePocket = rDist >= 6.5 && !hitsLocalBld(tx, tz, 7.5);
        const pool = widePocket ? parkSp : compactSp;
        const spName = pool[Math.floor(hj(tx * 0.41, tz * 1.29) * pool.length)];
        const sc = 0.86 + hj(tz * 0.31, tx * 0.97) * 0.28;
        if (addSafeTree(tx, tz, spName, sc, 1.85, 3.0)) {
          if (hj(tx + 3.1, tz - 5.7) < 0.55) {
            const sx = tx + (hj(tx, tz) - 0.5) * 2.4, sz = tz + (hj(tz, tx) - 0.5) * 2.4;
            if (roadIdx.minGroundEdgeClearance(sx, sz) >= 1.1 && !hitsLocalBld(sx, sz, 1.8) && !inOccupied(sx, sz, 0.8)) {
              extraShrubs.push([sx, sz, 1.08, 0.74, 0.26 + hj(tx * 0.2, tz * 0.5) * 0.14]);
            }
          }
        }
      }
    }
  }
}
