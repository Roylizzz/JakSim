import * as THREE from 'three';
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
import { put3DText, put3DTextOnRing, mk3DChannelMat } from './text-3d.js';
import { mkOfficialLogoMat, mountLogoOnFrame } from './official-logos.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { safeRoofBox } from '../arch/tectonic-kernel.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { resolveTreeSpeciesIndex } from '../vegetation/tree-clearance.js';
import {
  DUKUH_ATAS_KOTA_BNI_CURATION,
  DUKUH_ATAS_SKIP_PART_IDS,
  JPM_DUKUH_ATAS_SPINE,
  WELERI_ROAD_LINE,
  DUKUH_ATAS_ENV_PLAN,
  DUKUH_ATAS_NO_TREE_RECTS,
} from './dukuh-atas-kota-bni-plan.js';
import { KOTA_BNI_EXTRA_CURATION, KOTA_BNI_NO_TREE_RECTS } from './kota-bni-plan.js';
import {
  buildWisma46Tower,
  buildGrhaBniTower,
  buildKotaBniAuxiliaryBuildings,
  buildKotaBniSuperblockEnvironment,
} from './kota-bni-detail.js';

export { DUKUH_ATAS_KOTA_BNI_CURATION, KOTA_BNI_EXTRA_CURATION };

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Holistic Dukuh Atas TOD, Waduk Setiabudi & Kota BNI / Sudirman North Architectural Rebuild.
 * Zero new literal patch() shader keys, 100% deterministic, grounded to PLINTH_EMBED_Y (-0.15 m).
 */
export function initDukuhAtasKotaBni(ctx) {
  const {
    LMK, LK, REC, ROADS, addDet, addFeat, archGlassPBR, archSolidPBR,
    matLeafD, matLeafL, patch, rep, w1PO,
  } = ctx;
  const {
    frame, box, cyl, ext, edges, offR, safeInset, hollowParapet, dominantWallAngle,
  } = LK;
  const D = LMK;
  const placeSafeMepYard = (ring, yRoof, h, maxW, maxD, mats, fid, margin = 2.0) => {
    const sb = safeRoofBox(ring, { maxW, maxD, minW: 4.0, minD: 3.2, margin });
    if (!sb) return;
    const mFr = frame(sb.cx, sb.cz, sb.ang);
    buildLouveredMepYard(LMK, LK, mFr, { u: 0, v: 0, w: sb.pw, d: sb.pd, h, yRoof }, mats, fid);
  };

  /* Register raw OSM building:part IDs into LMSKIP so bespoke towers never double-extrude ghost shells */
  if (ctx.LMSKIP) {
    for (const pid of DUKUH_ATAS_SKIP_PART_IDS) ctx.LMSKIP.add(pid);
  }

  /* Clear procedural Stage-0 trees & street props from JPM, plazas, solar array, construction site, Kota BNI superblock & Sudirman Koridor 1 median */
  ctx.CUSTOM_NO_TREE_RECTS = ctx.CUSTOM_NO_TREE_RECTS || [];
  for (const [x0, x1, z0, z1] of [...DUKUH_ATAS_NO_TREE_RECTS, ...KOTA_BNI_NO_TREE_RECTS]) {
    ctx.CUSTOM_NO_TREE_RECTS.push([x0, x1, z0, z1]);
    registerParcelExclusion(ctx, (x0 + x1) * 0.5, (z0 + z1) * 0.5, (x1 - x0) * 0.5, (z1 - z0) * 0.5, 0, 'dukuh_atas_site');
  }

  const roadIdx = getRoadCorridorIntel(ctx);

  /* ---------- Materials (100% archSolidPBR / archGlassPBR / shared mk3DChannelMat -> ZERO new patch() keys!) ---------- */
  const solid = (hex, key, rough = 0.52, metal = 0.08, scale = 0.36, wetK = 0.20, extra = null) =>
    archSolidPBR(new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal, ...(extra || {}) }), key, { scale, wetK });

  const M = {
    /* JPM Dukuh Atas & Transit Metals */
    acpWhite:    solid(0xeceef0, 'daAcpW',   0.32, 0.34, 0.30, 0.14),
    acpSilver:   solid(0xc9cfd6, 'daAcpS',   0.34, 0.42, 0.30, 0.14),
    jpmSteel:    solid(0x3a424c, 'daJpmSt',  0.40, 0.58, 0.34, 0.16),
    jpmCoral:    solid(0xc45a46, 'daJpmCr',  0.48, 0.14, 0.36, 0.18),
    jpmRoof:     solid(0xf1f3f5, 'daJpmRf',  0.34, 0.26, 0.30, 0.16, { side: THREE.DoubleSide }),
    concrete:    solid(0x9a9c99, 'daConc',   0.78, 0.04, 0.44, 0.28),
    darkConc:    solid(0x464a50, 'daDkConc', 0.72, 0.08, 0.44, 0.26),
    /* Transport Hub & Halte Galunggung */
    hubOrange:   solid(0xc85c34, 'daHubOrg', 0.54, 0.06, 0.34, 0.22),
    hubLtGrey:   solid(0xd2d4d6, 'daHubLG',  0.46, 0.10, 0.34, 0.20),
    hubMdGrey:   solid(0x7c828a, 'daHubMG',  0.48, 0.14, 0.34, 0.20),
    hubCharc:    solid(0x282d34, 'daHubCh',  0.42, 0.26, 0.34, 0.18),
    halteCream:  solid(0xe5dfd0, 'daHltCr',  0.48, 0.06, 0.36, 0.20),
    buswayRed:   solid(0xb63a2e, 'daBusRd',  0.76, 0.02, 0.46, 0.24),
    tactileYel:  solid(0xe0b624, 'daTacYl',  0.64, 0.04, 0.40, 0.20),
    /* Landmark Centre Twin Dark Towers */
    lmkCharc:    solid(0x1f252c, 'daLmkCh',  0.34, 0.48, 0.32, 0.16),
    lmkMullion:  solid(0x9da5ae, 'daLmkMl',  0.32, 0.52, 0.32, 0.14),
    lmkRoofDk:   solid(0x3a3e44, 'daLmkRf',  0.74, 0.08, 0.44, 0.26),
    fenceMint:   solid(0x6d9c72, 'daFncMn',  0.44, 0.32, 0.36, 0.18),
    /* Kota BNI: Wisma 46 & Grha BNI */
    w46Granite:  solid(0xdad6cd, 'daW46Gr',  0.46, 0.06, 0.34, 0.18),
    w46NibSteel: solid(0xdce2e8, 'daW46Nb',  0.24, 0.72, 0.30, 0.12),
    w46Spandrel: solid(0x4a7b8c, 'daW46Sp',  0.34, 0.44, 0.32, 0.14),
    w46Blue:     solid(0x0072bc, 'daW46Bl',  0.32, 0.24, 0.32, 0.16),
    bniGranite:  solid(0xded9cf, 'daBniGr',  0.48, 0.05, 0.34, 0.18),
    bniTeal:     solid(0x006875, 'daBniTl',  0.34, 0.26, 0.32, 0.16),
    bniOrange:   solid(0xe86122, 'daBniOr',  0.34, 0.22, 0.32, 0.16),
    bronzeDark:  solid(0x3b352f, 'daBrzDk',  0.38, 0.56, 0.34, 0.16),
    goldBrass:   solid(0xd2a84a, 'daGldBr',  0.30, 0.72, 0.30, 0.14),
    terraPlaza:  solid(0xa8553e, 'daTerPl',  0.74, 0.04, 0.44, 0.26),
    hedgeGrn:    solid(0x2f7636, 'daHdgGn',  0.84, 0.02, 0.48, 0.24),
    hedgeDark:   solid(0x1b4f26, 'daHdgDk',  0.86, 0.02, 0.48, 0.24),
    warmLed:     solid(0xfff1c9, 'daWrmLd',  0.22, 0.08, 0.30, 0.10, { emissive: 0xffd27a, emissiveIntensity: 0.95 }),
    carBlk:      solid(0x1d2128, 'daCarBk',  0.26, 0.58, 0.30, 0.14),
    carSlv:      solid(0xbcc3cc, 'daCarSv',  0.24, 0.68, 0.30, 0.14),
    carWht:      solid(0xedeff2, 'daCarWh',  0.28, 0.38, 0.30, 0.14),
    carBlu:      solid(0x234a78, 'daCarBl',  0.26, 0.54, 0.30, 0.14),
    /* Sudirman Towers: Indocement, Two Sudirman, Keiai, Prince, Bumiputera, Anandamaya, SkyGarden */
    pureWhite:   solid(0xf1f0eb, 'daPurWh',  0.44, 0.04, 0.32, 0.16),
    indocRed:    solid(0xc92228, 'daIndRd',  0.36, 0.16, 0.32, 0.16),
    indocBlue:   solid(0x124c94, 'daIndBl',  0.34, 0.22, 0.32, 0.16),
    princeCream: solid(0xddd5c5, 'daPrnCr',  0.50, 0.04, 0.34, 0.20),
    princeRose:  solid(0x9c543a, 'daPrnRs',  0.54, 0.04, 0.36, 0.22),
    bumiStone:   solid(0xd9cebc, 'daBmiSt',  0.48, 0.05, 0.34, 0.18),
    maybankYel:  solid(0xf6c81e, 'daMybYl',  0.36, 0.14, 0.32, 0.16),
    craneLime:   solid(0x7ac142, 'daCrnLm',  0.40, 0.34, 0.32, 0.14),
    anandaDark:  solid(0x1b2735, 'daAnaDk',  0.36, 0.42, 0.34, 0.16),
    anandaSilv:  solid(0xe8ecef, 'daAnaSv',  0.34, 0.46, 0.32, 0.14),
    anandaPool:  solid(0x2bb8b8, 'daAnaPl',  0.24, 0.06, 0.36, 0.14),
    anandaClay:  solid(0xb5493a, 'daAnaCl',  0.76, 0.02, 0.46, 0.20),
    skyWhite:    solid(0xeeede8, 'daSkyWh',  0.46, 0.05, 0.34, 0.18),
    shangCream:  solid(0xe8e0d0, 'daShgCr',  0.48, 0.05, 0.34, 0.18),
    /* Construction Site (Two Sudirman) */
    rawConc:     solid(0x888a86, 'daRawCn',  0.84, 0.02, 0.46, 0.30),
    craneYel:    solid(0xe6b41c, 'daCrnYl',  0.38, 0.42, 0.32, 0.14),
    safetyNet:   solid(0x217a68, 'daSafNt',  0.76, 0.04, 0.42, 0.22),
    hoardBlue:   solid(0x1f4c7a, 'daHrdBl',  0.52, 0.18, 0.36, 0.20),
    /* Environment: Waduk, Solar, Bronze Statue, Menteng Houses */
    sluiceBlue:  solid(0x28649e, 'daSluBl',  0.40, 0.44, 0.36, 0.16),
    solarBlue:   solid(0x243a58, 'daSolBl',  0.18, 0.56, 0.28, 0.10),
    bronze:      solid(0x3a3228, 'daBronz',  0.38, 0.68, 0.36, 0.14),
    graniteDk:   solid(0x24262a, 'daGrnDk',  0.30, 0.18, 0.38, 0.14),
    paveGranite: solid(0xbdb6aa, 'daPvGrn',  0.76, 0.04, 0.46, 0.28),
    asphalt:     solid(0x32353a, 'daAsph',   0.86, 0.02, 0.50, 0.32),
    terraTile:   solid(0xa94a30, 'daTerTl',  0.76, 0.02, 0.44, 0.28),
    mentengWht:  solid(0xece6d8, 'daMntWh',  0.58, 0.03, 0.40, 0.24),
    courtGreen:  solid(0x2c7848, 'daCrtGn',  0.74, 0.02, 0.46, 0.20),
    courtApron:  solid(0x963f32, 'daCrtAp',  0.78, 0.02, 0.46, 0.20),
    meshFence:   archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e2824, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.32, depthWrite: false }), 'daMeshF', { scale: 0.4 }),
    poolTile:    solid(0x258da8, 'daPlTil',  0.30, 0.04, 0.36, 0.18),
    teak:        solid(0x845736, 'daTeak',   0.64, 0.04, 0.42, 0.24),
    /* Architectural Glazing */
    w46Glass:       archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1e94b8, roughness: 0.04, metalness: 0.26, ...w1PO }), 'daW46Gl', { floorH: 3.8, bayW: 2.0, envBoost: 2.25, nightLit: 1.35 }),
    w46AtriumGlass: archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2ca9cc, roughness: 0.04, metalness: 0.22, ...w1PO }), 'daW46Ag', { floorH: 4.5, bayW: 2.4, envBoost: 2.35, nightLit: 1.65, warmTint: true }),
    lmkGlass:    archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x5d767e, roughness: 0.06, metalness: 0.28, ...w1PO }), 'daLmkGl', { floorH: 3.9, bayW: 1.8, envBoost: 2.05, nightLit: 1.20 }),
    bronzeGlass: archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x352e26, roughness: 0.06, metalness: 0.20, ...w1PO }), 'daBrzGl', { floorH: 3.6, bayW: 2.0, envBoost: 1.75, nightLit: 1.30, warmTint: true }),
    darkGlass:   archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x203442, roughness: 0.06, metalness: 0.22, ...w1PO }), 'daDrkGl', { floorH: 3.6, bayW: 2.0, envBoost: 1.85, nightLit: 1.35 }),
    sageGlass:   archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2f685a, roughness: 0.06, metalness: 0.20, ...w1PO }), 'daSagGl', { floorH: 3.4, bayW: 2.0, envBoost: 1.80, nightLit: 1.40, warmTint: true }),
    anandaGlass: archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2c3c48, roughness: 0.05, metalness: 0.24, ...w1PO }), 'daAnaGl', { floorH: 3.5, bayW: 2.1, envBoost: 1.95, nightLit: 1.45, warmTint: true }),
    vtronGlass:  archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x163868, roughness: 0.08, metalness: 0.14, ...w1PO }), 'daVtrGl', { floorH: 5.0, bayW: 4.0, envBoost: 1.40, nightLit: 2.20 }),
  };

  /* Illuminated 3D Channel Letter Materials (shares text-3d.js unified shader key -> 0 new patch() keys!) */
  const L3D = {
    white:  mk3DChannelMat(patch, rep, 'da3dWh', 0xf6f7fa, 'vec3(1.22, 1.20, 1.15)', { dayGlow: 0.16, nightGlow: 1.75 }),
    orange: mk3DChannelMat(patch, rep, 'da3dOr', 0xe25624, 'vec3(1.50, 0.54, 0.18)', { dayGlow: 0.18, nightGlow: 1.85 }),
    teal:   mk3DChannelMat(patch, rep, 'da3dTl', 0x007c8a, 'vec3(0.14, 1.15, 1.25)', { dayGlow: 0.14, nightGlow: 1.80 }),
    silver: mk3DChannelMat(patch, rep, 'da3dSv', 0xe4e8ee, 'vec3(1.18, 1.20, 1.24)', { metalness: 0.65, roughness: 0.24, dayGlow: 0.10, nightGlow: 1.55 }),
    red:    mk3DChannelMat(patch, rep, 'da3dRd', 0xd42228, 'vec3(1.48, 0.24, 0.20)', { dayGlow: 0.18, nightGlow: 1.80 }),
    blue:   mk3DChannelMat(patch, rep, 'da3dBl', 0x1450a0, 'vec3(0.32, 0.72, 1.45)', { dayGlow: 0.14, nightGlow: 1.70 }),
  };
  L3D.bniOrange = L3D.orange;
  L3D.bniTeal = L3D.teal;

  const poolWater = createArchPoolWaterMat(ctx);
  const logoEpsonDA   = mkOfficialLogoMat(ctx, 'epson',   { mode: 'fascia', bg: '#ffffff', accent: '#003399', wPx: 384, hPx: 144, padX: 0.10, padY: 0.16 });
  const logoMaybankDA = mkOfficialLogoMat(ctx, 'maybank', { mode: 'fascia', bg: '#f6c81e', accent: '#181818', wPx: 384, hPx: 144, padX: 0.08, padY: 0.14 });

  /* ---------- Geometry Helpers ---------- */
  const rod = (a, b, r, seg = 6) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const d = B.clone().sub(A), L = d.length();
    if (L < 0.05) return null;
    const g = new THREE.CylinderGeometry(r, r, L, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    return g.translate((A.x + B.x) * 0.5, (A.y + B.y) * 0.5, (A.z + B.z) * 0.5);
  };

  const putRod = (mat, a, b, r, fid, seg = 6, detail = false) => {
    const g = rod(a, b, r, seg);
    if (g) (detail ? D : LMK).put(mat, g, fid);
  };

  const scaleR = (rg, k) => {
    let sx = 0, sz = 0;
    for (const p of rg) { sx += p[0]; sz += p[1]; }
    sx /= rg.length; sz /= rg.length;
    return rg.map(p => [sx + (p[0] - sx) * k, sz + (p[1] - sz) * k]);
  };

  const ringBounds = (rg) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, sx = 0, sz = 0;
    for (const [x, z] of rg) {
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
      sx += x; sz += z;
    }
    return { x0, x1, z0, z1, cx: sx / rg.length, cz: sz / rg.length };
  };

  const getPartRing = (partId) => {
    const rec = REC?.p?.find(p => p.id === partId);
    if (!rec?.r?.[0]) return null;
    return ctx.orient(rec.r.map(ctx.pts2))[0];
  };

  const ringEdges = (rg) => {
    const out = [];
    for (let i = 0; i < rg.length; i++) {
      const a = rg[i], b = rg[(i + 1) % rg.length];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      if (L < 0.4) continue;
      const tx = dx / L, ty = dy / L;
      out.push({ a, b, mx: (a[0] + b[0]) * 0.5, my: (a[1] + b[1]) * 0.5, L, tx, ty, nx: ty, ny: -tx });
    }
    return out;
  };

  /* Orthogonal frame locked to dominant wall angle (never PCA-skewed) */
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
    return { fr, u0, u1, v0, v1, L: u1 - u0, W: v1 - v0, uMid: (u0 + u1) * 0.5, vMid: (v0 + v1) * 0.5 };
  };

  /* Road clearance helper so zero piers, signs, or props touch asphalt */
  const localRoads = (ROADS || []).filter(rd => {
    const p0 = rd.pl?.p?.[0];
    return p0 && p0[0] > -1250 && p0[0] < 120 && p0[1] > 1800 && p0[1] < 2800 &&
      !rd.r?.y && !/^(footway|steps|pedestrian|cycleway|path)$/.test(rd.r?.c || '');
  });
  const hitsDriveRoad = (x, z, pad = 1.0) => {
    for (const rd of localRoads) {
      const pts = rd.pl.p, hw = (rd.r.w || 6) * 0.5 + pad;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const ex = ax + dx * u - x, ez = az + dz * u - z;
        if (ex * ex + ez * ez < hw * hw) return true;
      }
    }
    return false;
  };

  /* =========================================================================
     1) JPM DUKUH ATAS (SERAMBI TEMU — w1330926130)
        Fixes massive road-and-canal overlap! Elevated silver-white ACP & steel
        multi-purpose skybridge (yDeck = 6.40 m, yRoof = 10.55 m) with V-pier
        portal soaring cleanly over Jl. Galunggung & Warren truss over BKB.
     ========================================================================= */
  addDet('w1330926130', ({ fid }) => {
    const S = JPM_DUKUH_ATAS_SPINE;
    const yD = S.yDeck, yR = S.yRoof;

    const buildSpan = (seg) => {
      const [ax, az] = seg.a, [bx, bz] = seg.b;
      const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
      const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
      const fr = frame(mx, mz, ang);
      const W = seg.w;

      if (seg.kind === 'gallery') {
        /* 2-level elevated commercial/transit gallery linking LRT Dukuh Atas west end to Jl. Galunggung portal */
        LMK.put(M.jpmSteel, box(fr, 0, 0, yD - 0.85, L + 1.5, 0.85, W - 0.6), fid);
        LMK.put(M.acpSilver, box(fr, 0, 0, yD - 0.25, L + 1.8, 0.45, W + 0.4), fid);
        /* Recessed glazed retail belt & dark steel mullions */
        LMK.put(M.darkGlass, box(fr, 0, 0, yD + 0.20, L - 1.5, 3.25, W - 1.1), fid);
        /* Sculpted white-silver chamfered upper fascia + roof deck */
        LMK.put(M.acpWhite, box(fr, 0, 0, yR - 0.85, L + 2.2, 0.92, W + 0.9), fid);
        LMK.put(M.jpmRoof, box(fr, 0, 0, yR + 0.05, L + 2.6, 0.24, W + 1.2), fid);
        /* Lower level pedestrian ramp/access deck on west side (clearing Waduk Setiabudi) */
        LMK.put(M.acpSilver, box(fr, 0, 0, 2.85, L * 0.86, 0.35, W - 1.4), fid);
        LMK.put(M.darkGlass, box(fr, 0, 0, 3.20, L * 0.82, 2.40, W - 2.0), fid);
        /* Grounded concrete piers along gallery edge */
        for (let u = -L * 0.42; u <= L * 0.42; u += 14.5) {
          for (const sd of [-1, 1]) {
            const [px, pz] = fr.P(u, sd * (W * 0.36));
            if (!hitsDriveRoad(px, pz, 0.8)) {
              LMK.put(M.concrete, box(fr, u, sd * (W * 0.36), -0.15, 1.35, yD - 0.5, 1.35), fid);
            }
          }
          D.put(M.jpmSteel, box(fr, u, +(W * 0.48), yD + 0.20, 0.26, 3.40, 0.28), fid);
          D.put(M.jpmSteel, box(fr, u, -(W * 0.48), yD + 0.20, 0.26, 3.40, 0.28), fid);
        }
      } else if (seg.kind === 'portal') {
        /* Iconic sculpted angled silver-white portal spanning cleanly OVER Jl. Galunggung! */
        LMK.put(M.jpmSteel, box(fr, 0, 0, yD - 0.95, L + 2.5, 0.95, W - 0.4), fid);
        LMK.put(M.acpWhite, box(fr, 0, 0, yD - 0.30, L + 2.8, 0.55, W + 0.8), fid);
        LMK.put(M.acpSilver, box(fr, 0, 0, yD + 0.25, L + 1.0, 1.15, W - 0.2), fid);
        /* Semi-open viewing gallery & glazed bays */
        LMK.put(M.darkGlass, box(fr, -L * 0.20, 0, yD + 1.25, L * 0.44, 2.35, W - 1.2), fid);
        /* Sweeping silver-white sculpted roof canopy */
        LMK.put(M.acpWhite, box(fr, 0, 0, yR - 0.65, L + 3.4, 0.80, W + 1.4), fid);
        LMK.put(M.jpmRoof, box(fr, 0, 0, yR + 0.12, L + 3.8, 0.22, W + 1.6), fid);
        /* Signature angled architectural fascia & illuminated billboard frame over Jl. Galunggung (both faces) */
        for (const sd of [-1, 1]) {
          LMK.put(M.acpSilver, box(fr, 0, sd * (W * 0.52 + 0.30), yD - 0.15, L * 0.62, 2.35, 0.42), fid);
          LMK.put(M.acpWhite, box(fr, 0, sd * (W * 0.52 + 0.52), yD + 0.15, L * 0.46, 1.72, 0.16), fid);
        }
        /* Sculptural V-piers grounded STRICTLY at south & north ends OUTSIDE Jl. Galunggung asphalt! */
        for (const uEnd of [-L * 0.44, +L * 0.44]) {
          for (const sd of [-1, 1]) {
            const [bx0, bz0] = fr.P(uEnd, sd * (W * 0.38));
            if (hitsDriveRoad(bx0, bz0, 0.5)) continue;
            const [t1x, t1z] = fr.P(uEnd - Math.sign(uEnd) * 3.8, sd * (W * 0.42));
            const [t2x, t2z] = fr.P(uEnd + Math.sign(uEnd) * 2.2, sd * (W * 0.42));
            LMK.put(M.concrete, box(fr, uEnd, sd * (W * 0.38), -0.15, 2.2, 1.4, 1.8), fid);
            putRod(M.acpSilver, [bx0, 0.8, bz0], [t1x, yD - 0.5, t1z], 0.58, fid, 8);
            putRod(M.acpSilver, [bx0, 0.8, bz0], [t2x, yD - 0.5, t2z], 0.52, fid, 8);
          }
        }
      } else if (seg.kind === 'truss') {
        /* Open-air covered steel-truss pedestrian bridge soaring cleanly OVER Kanal Banjir Barat (Ciliwung) */
        LMK.put(M.jpmSteel, box(fr, 0, 0, yD - 0.65, L + 1.5, 0.65, W - 0.5), fid);
        LMK.put(M.acpSilver, box(fr, 0, 0, yD - 0.15, L + 2.0, 0.36, W + 0.3), fid);
        /* Signature coral-red / terracotta interior balustrade stripe + dark steel columns (VERIFIED Waskita drone!) */
        for (const sd of [-1, 1]) {
          LMK.put(M.jpmCoral, box(fr, 0, sd * (W * 0.44), yD + 0.20, L + 0.5, 1.12, 0.16), fid);
          D.put(M.acpSilver, box(fr, 0, sd * (W * 0.47), yD + 1.28, L + 0.6, 0.12, 0.14), fid);
        }
        /* Open underside steel Warren truss diagonal web */
        const nBay = 7;
        for (let i = 0; i < nBay; i++) {
          const ua = -L * 0.48 + (i / nBay) * (L * 0.96);
          const ub = -L * 0.48 + ((i + 1) / nBay) * (L * 0.96);
          const um = (ua + ub) * 0.5;
          for (const sd of [-1, 1]) {
            const v = sd * (W * 0.43);
            const [ax0, az0] = fr.P(ua, v), [mx0, mz0] = fr.P(um, v), [bx0, bz0] = fr.P(ub, v);
            putRod(M.jpmSteel, [ax0, yD - 0.4, az0], [mx0, yD - 2.1, mz0], 0.14, fid, 6, true);
            putRod(M.jpmSteel, [mx0, yD - 2.1, mz0], [bx0, yD - 0.4, bz0], 0.14, fid, 6, true);
            if (i < nBay - 1) {
              const [nx0, nz0] = fr.P(um + (L * 0.96) / nBay, v);
              putRod(M.jpmSteel, [mx0, yD - 2.1, mz0], [nx0, yD - 2.1, nz0], 0.15, fid, 6, true);
            }
            /* Vertical roof canopy stanchions */
            D.put(M.jpmSteel, box(fr, ua, sd * (W * 0.46), yD + 0.2, 0.22, yR - yD - 0.3, 0.22), fid);
          }
        }
        /* Bright silver-white roof canopy */
        LMK.put(M.acpWhite, box(fr, 0, 0, yR - 0.40, L + 2.2, 0.48, W + 1.1), fid);
        LMK.put(M.jpmRoof, box(fr, 0, 0, yR + 0.08, L + 2.4, 0.18, W + 1.4), fid);
      } else {
        /* North landing canopy & stair concourse docking into Stasiun KRL Sudirman & Jl. Kendal */
        LMK.put(M.acpSilver, box(fr, 0, 0, yD - 0.45, L + 1.0, 0.55, W), fid);
        LMK.put(M.acpWhite, box(fr, 0, 0, yR - 0.45, L + 1.8, 0.55, W + 1.2), fid);
        LMK.put(M.jpmRoof, box(fr, 0, 0, yR + 0.08, L + 2.0, 0.18, W + 1.5), fid);
        for (const sd of [-1, 1]) {
          LMK.put(M.jpmCoral, box(fr, 0, sd * (W * 0.44), yD + 0.12, L, 1.08, 0.16), fid);
          for (const u of [-L * 0.36, 0, +L * 0.36]) {
            const [px, pz] = fr.P(u, sd * (W * 0.40));
            if (!hitsDriveRoad(px, pz, 0.6)) {
              LMK.put(M.concrete, box(fr, u, sd * (W * 0.40), -0.15, 0.85, yR - 0.2, 0.85), fid);
            }
          }
        }
      }
    };

    buildSpan(S.southGallery);
    buildSpan(S.galunggungSpan);
    buildSpan(S.canalSpan);
    buildSpan(S.northLanding);
    buildSpan(S.westStairArm);

    /* Grounded circular escalator/staircore docking west arm onto Jl. Kendal north bank */
    LMK.put(M.darkGlass, box(frame(-241.0, 2138.0, 0.18), 0, 0, -0.15, 5.2, yR - 0.2, 5.4), fid);
    LMK.put(M.acpWhite, box(frame(-241.0, 2138.0, 0.18), 0, 0, yR - 0.35, 6.0, 0.55, 6.2), fid);
  });

  /* =========================================================================
     2) HALTE TRANSJAKARTA GALUNGGUNG (w1214088254 — Koridor 4 & 6)
        Sleek low-slung revitalized BRT shelter tucked strictly INSIDE the island
        between Jl. Galunggung north/south lanes & cleanly UNDER +10.5 m LRT viaduct
        (ZERO red slab bleed into general traffic, ZERO cars driving into elevator!).
     ========================================================================= */
  addDet('w1214088254', ({ fid, cx, cz, ring }) => {
    const wf = wallFrame(ring, cx, cz);
    const { fr } = wf;
    const L = Math.min(48, Math.max(40, wf.L * 0.66));
    const W = Math.min(6.4, Math.max(5.6, wf.W * 0.60));
    /* Shift slightly east (+4.5 m) so west entrance clears Jl. Galunggung turning junction (-494.5, 2282) 100%! */
    const eastSign = fr.u[0] >= 0 ? 1 : -1;
    const uShift = eastSign * 5.0;

    /* Elevated granite BRT island platform (y = -0.15..1.15 m, no duplicate asphalt slab Z-fighting OSM busway!) */
    LMK.put(M.darkConc, box(fr, uShift, 0, -0.15, L, 1.18, W), fid);
    LMK.put(M.halteCream, box(fr, uShift, 0, 1.03, L - 0.4, 0.12, W - 0.4), fid);
    D.put(M.tactileYel, box(fr, uShift, +(W * 0.38), 1.15, L - 4, 0.03, 0.34), fid);
    D.put(M.tactileYel, box(fr, uShift, -(W * 0.38), 1.15, L - 4, 0.03, 0.34), fid);

    /* Sleek low roof deck (y = 4.18..4.68 m -> > 4.2 m clear below LRT viaduct!) */
    LMK.put(M.hubCharc, box(fr, uShift, 0, 4.18, L + 1.0, 0.44, W + 0.9), fid);
    LMK.put(M.acpWhite, box(fr, uShift, 0, 4.62, L + 1.4, 0.14, W + 1.2), fid);

    /* Angled cream-beige structural piers + glazed white-framed Platform Screen Doors (VERIFIED halte_galunggung.jpg!) */
    for (let u = -L * 0.44; u <= L * 0.44; u += 6.0) {
      for (const sd of [-1, 1]) {
        LMK.put(M.halteCream, box(fr, uShift + u, sd * (W * 0.44), 1.08, 0.52, 3.12, 0.40), fid);
        D.put(M.pureWhite, box(fr, uShift + u + 2.6, sd * (W * 0.45), 1.14, 2.0, 1.25, 0.14), fid);
        D.put(M.darkGlass, box(fr, uShift + u + 4.8, sd * (W * 0.45), 1.14, 1.8, 1.20, 0.10), fid);
      }
    }
    /* Compact pedestrian transfer ramp at west end strictly checked clear of Jl. Galunggung drive lanes! */
    const uRamp = uShift - eastSign * (L * 0.5 + 3.2);
    const [rx, rz] = fr.P(uRamp, 0);
    if (!hitsDriveRoad(rx, rz, 1.4)) {
      LMK.put(M.acpSilver, box(fr, uRamp, 0, 1.10, 5.6, 0.28, 2.8), fid);
      LMK.put(M.acpWhite, box(fr, uRamp, 0, 4.15, 6.0, 0.22, 3.2), fid);
      for (const sd of [-1, 1]) {
        D.put(M.acpSilver, box(fr, uRamp, sd * 1.28, 1.25, 5.4, 1.05, 0.10), fid);
      }
    }

    /* Verified 3D white fascia lettering `GALUNGGUNG` on dark charcoal canopy rim (both faces) */
    for (const sd of [-1, 1]) {
      const [sx, sz] = fr.P(uShift, sd * (W * 0.55 + 0.08));
      const nx = fr.v[0] * sd, nz = fr.v[1] * sd;
      put3DText(LMK, L3D.white, 'GALUNGGUNG', sx, 4.24, sz, nx, nz, 0.42, 0.10, fid, 0.12, 0.08);
    }
  });

  /* =========================================================================
     3) TRANSPORT HUB DUKUH ATAS · ARTOTEL HUB SIMPANG TEMU (w303431059)
        12-story modular Tetris grey/charcoal/terracotta-orange facade +
        giant 3D corner sculpture `TRANSPORT` / `HUB` + white stacked cube totem
        + pedestrianized granite Jl. Kendal promenade (VERIFIED SV Jan 2026!).
     ========================================================================= */
  addDet('w303431059', ({ fid, cx, cz, ring }) => {
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;
    const H = 42.0;

    /* Grounded dark granite plinth & pedestrianized Jl. Kendal stepped terrace */
    putMiteredBasePlinth(LMK, LK, { plinth: M.hubCharc, coping: M.paveGranite }, ring, -0.15, 1.15, fid, { outBot: 0.25, outTop: 0.12 });

    /* Recessed glazed structural core across full building height (strict >= 0.60 m glazing recess) */
    const coreRing = safeInset(ring, 0.65) || scaleR(ring, 0.94);
    LMK.put(M.darkGlass, ext([coreRing], 1.0, H - 1.5), fid);

    /* Interlocking Tetris modular facade panels (VERIFIED jpm_waskita.jpg + SV Jan 2026!):
       - Bold terracotta-orange lower-south/east corner volume (floors 2-5, y = 4.6..19.2 m)
       - Dark charcoal curtain-wall bay flanking north/right of terracotta block
       - Crisp interlocking light-grey & medium-grey Tetris upper modules with punched horizontal window ribbons */
    const uS = L * 0.5, vS = W * 0.5;
    /* Guarantee exact cardinal orientation: southDir points strictly South (+Z toward Jl. Kendal!), westDir points West (-X) */
    const southDir = fr.u[1] >= 0 ? 1 : -1;
    const westDir = fr.v[0] <= 0 ? 1 : -1;

    /* Lower ground retail colonnade & dark ARTOTEL HUB canopy */
    LMK.put(M.hubCharc, box(fr, 0, 0, 4.20, L + 0.8, 0.85, W + 0.8), fid);
    for (let u = -uS + 4; u <= uS - 4; u += 8.2) {
      LMK.put(M.hubCharc, box(fr, u, +vS - 0.4, 0.8, 0.85, 3.5, 0.85), fid);
      LMK.put(M.hubCharc, box(fr, u, -vS + 0.4, 0.8, 0.85, 3.5, 0.85), fid);
    }

    /* Bold terracotta-orange corner volume strictly at SW Jl. Kendal corner (floors 2-5, VERIFIED SV Jan 2026!) */
    const uOrange = southDir * (uS * 0.54);
    const vOrange = westDir * (vS * 0.18);
    LMK.put(M.hubOrange, box(fr, uOrange, vOrange, 5.0, L * 0.42, 14.5, W * 0.72), fid);
    /* Crisp punched recessed square windows on SW terracotta corner volume (both South & West faces!) */
    for (const wy of [8.2, 13.4]) {
      for (let du = -L * 0.15; du <= L * 0.15; du += 3.6) {
        D.put(M.hubCharc, box(fr, uOrange + du, vOrange + westDir * (W * 0.36 + 0.08), wy, 1.5, 1.9, 0.36), fid);
      }
      for (let dv = -W * 0.24; dv <= W * 0.24; dv += 3.6) {
        D.put(M.hubCharc, box(fr, southDir * (uS + 0.08), vOrange + dv, wy, 0.36, 1.9, 1.5), fid);
      }
    }

    /* Interlocking modular grey/charcoal pixel-box tiers across upper tower (y = 5..42 m) */
    const modules = [
      /* [uFrac, vFrac, y0, h, lFrac, wFrac, mat] */
      [-0.22 * southDir,  0.00,  5.0, 11.5, 0.54, 1.01, M.hubLtGrey],
      [-0.26 * southDir,  0.00, 16.5,  8.5, 0.46, 1.02, M.hubCharc],
      [+0.26 * southDir,  0.00, 19.5,  8.5, 0.46, 1.02, M.hubMdGrey],
      [-0.08 * southDir,  0.00, 25.0,  8.5, 0.58, 1.01, M.hubLtGrey],
      [+0.32 * southDir,  0.00, 28.0,  7.0, 0.34, 1.02, M.hubCharc],
      [-0.24 * southDir,  0.00, 33.5,  8.2, 0.50, 1.01, M.hubMdGrey],
      [+0.18 * southDir,  0.00, 35.0,  6.8, 0.62, 1.01, M.hubLtGrey],
    ];
    for (const [uf, vf, y0, mh, lf, wf2, mat] of modules) {
      const mL = L * lf, mW = W * wf2;
      /* Solid horizontal spandrel bands framing recessed dark window strips */
      LMK.put(mat, box(fr, uf * L, vf * W, y0, mL, 1.55, mW), fid);
      LMK.put(mat, box(fr, uf * L, vf * W, y0 + mh - 1.55, mL, 1.55, mW), fid);
      LMK.put(mat, box(fr, uf * L - mL * 0.44, vf * W, y0, mL * 0.12, mh, mW), fid);
      LMK.put(mat, box(fr, uf * L + mL * 0.44, vf * W, y0, mL * 0.12, mh, mW), fid);
      /* Mid horizontal spandrel inside taller module */
      if (mh > 8.0) LMK.put(mat, box(fr, uf * L, vf * W, y0 + mh * 0.46, mL, 1.25, mW), fid);
    }

    /* Clean hollow rooftop parapet + rooftop garden pergola & louvered MEP yard */
    putMiteredParapetCrown(LMK, LK, { wall: M.hubMdGrey, coping: M.acpSilver }, ring, H, 1.35, fid);
    LMK.put(M.lmkRoofDk, ext([coreRing], H - 0.25, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.2, L * 0.34, W * 0.48,
      { pad: M.lmkRoofDk, screen: M.acpSilver, dark: M.hubCharc, pipe: M.hubLtGrey }, fid, 2.0);
    buildOpenPergolaCrown(LMK, LK, fr, { u: +southDir * L * 0.20, v: 0, w: L * 0.34, d: W * 0.56, yDeck: H, colH: 3.4 },
      { frame: M.hubCharc, fin: M.teak }, fid);

    /* VERIFIED Jan 2026 Street-Level 3D Corner Sculpture: white `TRANSPORT` stacked over giant orange `HUB`!
       Mounted cleanly on SW Jl. Kendal corner plaza facing South (+Z)! */
    const [sx, sz] = [-421.5, 2063.0];
    const scFr = frame(sx, sz, 0.16);
    if (!hitsDriveRoad(sx, sz, 0.4)) {
      LMK.put(M.hubCharc, box(scFr, 0, 0, -0.15, 7.6, 1.05, 1.65), fid);
      const nx = scFr.v[0], nz = scFr.v[1];
      put3DText(LMK, L3D.orange, 'HUB', sx, 0.90, sz, nx, nz, 2.25, 0.58, fid, 0.10, 0.08);
      put3DText(LMK, L3D.white, 'TRANSPORT', sx, 3.25, sz, nx, nz, 0.84, 0.30, fid, 0.10, 0.06);
      /* Stacked white cube MRT Jakarta / ARTOTEL HUB pylon totem beside entrance (VERIFIED SV Jan 2026!) */
      const [px, pz] = scFr.P(6.4, 0);
      if (!hitsDriveRoad(px, pz, 0.4)) {
        LMK.put(M.hubCharc, box(scFr, 6.4, 0, -0.15, 1.15, 6.8, 1.15), fid);
        for (let k = 0; k < 5; k++) {
          LMK.put(M.pureWhite, box(scFr, 6.4, 0, 0.8 + k * 1.18, 1.38, 1.02, 1.38), fid);
        }
        LMK.put(M.bniTeal, box(scFr, 6.4, 0, 6.22, 1.40, 0.36, 1.40), fid);
      }
    }
    /* Canopy 3D lettering `ARTOTEL HUB` facing South Jl. Kendal */
    const [cxSign, czSign] = fr.P(southDir * (uS + 0.55), 0);
    put3DText(LMK, L3D.white, 'ARTOTEL HUB', cxSign, 4.38, czSign, fr.u[0] * southDir, fr.u[1] * southDir, 0.54, 0.12, fid, 0.12, 0.08);
  });

  /* =========================================================================
     4) THE LANDMARK CENTRE (w120827497 Tower 1, w651622334 Tower 2, w651622335 Podium)
        Twin 133 m dark charcoal-black anodized curtain-wall monoliths with crisp
        horizontal reflective glass ribbons & Tower 2 white-outlined `H` helipad!
     ========================================================================= */
  const buildLandmarkTower = (isEastTower) => ({ fid, cx, cz, ring }) => {
    const H = 133.0;
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;

    /* Grounded dark granite podium base & deep recessed lobby arcade */
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.lmkMullion }, ring, -0.15, 1.4, fid, { outBot: 0.2, outTop: 0.1 });
    const inner = safeInset(ring, 0.65) || scaleR(ring, 0.94);
    LMK.put(M.lmkGlass, ext([inner], 1.2, H - 2.4), fid);

    /* Crisp Nihon Sekkei dark charcoal horizontal spandrel bands + closely spaced vertical mullions (32 floors) */
    const nFloors = 32, flH = (H - 4.0) / nFloors;
    for (let i = 0; i <= nFloors; i++) {
      const y = 3.6 + i * flH;
      LMK.put(M.lmkCharc, ext([ring], y, y + 1.55), fid);
    }
    /* Corner & bay dark structural pilasters + fine silver-grey mullions */
    const eList = ringEdges(ring);
    for (const e of eList) {
      if (e.L < 4) continue;
      const eFr = frame(e.mx, e.my, Math.atan2(e.ty, e.tx));
      const nBay = Math.max(4, Math.round(e.L / 2.8));
      for (let k = 0; k <= nBay; k++) {
        const u = -e.L * 0.5 + (k / nBay) * e.L;
        const isCorner = k === 0 || k === nBay;
        LMK.put(isCorner ? M.lmkCharc : M.lmkMullion, box(eFr, u, 0.08, 1.2, isCorner ? 1.45 : 0.24, H - 1.2, isCorner ? 1.45 : 0.36), fid);
      }
    }

    /* Recessed mechanical roof well + dark parapet (VERIFIED SAT z19.5 step_20_shot_1!) */
    putMiteredParapetCrown(LMK, LK, { wall: M.lmkCharc, coping: M.lmkMullion }, ring, H, 2.2, fid);
    LMK.put(M.lmkRoofDk, ext([inner], H - 0.6, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.4, L * 0.62, W * 0.62,
      { pad: M.lmkRoofDk, screen: M.lmkMullion, dark: M.lmkCharc, pipe: M.acpSilver }, fid, 2.0);

    if (isEastTower) {
      /* VERIFIED SAT z19.5: Prominent raised white-outlined helipad with `H` on Tower 2 roof! */
      const hy = H + 3.55;
      LMK.put(M.lmkRoofDk, box(fr, 0, 0, hy, 18.5, 0.45, 18.5), fid);
      LMK.put(M.pureWhite, box(fr, 0, +8.8, hy + 0.42, 18.0, 0.14, 0.48), fid);
      LMK.put(M.pureWhite, box(fr, 0, -8.8, hy + 0.42, 18.0, 0.14, 0.48), fid);
      LMK.put(M.pureWhite, box(fr, +8.8, 0, hy + 0.42, 0.48, 0.14, 18.0), fid);
      LMK.put(M.pureWhite, box(fr, -8.8, 0, hy + 0.42, 0.48, 0.14, 18.0), fid);
      /* Crisp 3D `H` mark on helipad deck */
      LMK.put(M.pureWhite, box(fr, -2.6, 0, hy + 0.46, 1.15, 0.14, 7.6), fid);
      LMK.put(M.pureWhite, box(fr, +2.6, 0, hy + 0.46, 1.15, 0.14, 7.6), fid);
      LMK.put(M.pureWhite, box(fr, 0, 0, hy + 0.46, 5.2, 0.14, 1.15), fid);
    } else {
      buildBmuAndRoofSafety(LMK, LK, ring, H + 0.1, { inset: 2.0, withCrane: true, withBeacons: false },
        { steel: M.lmkMullion, dark: M.lmkCharc }, fid);
    }
  };
  addDet('w120827497', buildLandmarkTower(false));
  addDet('w651622334', buildLandmarkTower(true));

  addDet('w651622335', ({ fid, cx, cz, ring }) => {
    /* Central Connecting Podium & Glazed Atrium between Landmark Tower 1 & 2 + Landscaped Forecourt */
    const H = 15.0;
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.lmkMullion }, ring, -0.15, 1.2, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.lmkCharc, glass: M.lmkGlass, slab: M.lmkMullion, winFrame: M.lmkMullion },
      ring, cx, cz, 1.0, H - 0.8, fid, { floorH: 4.4, bayW: 4.6, recess: 0.68, spandrelH: 1.35, pierW: 0.72, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.lmkCharc, coping: M.lmkMullion }, ring, H, 1.1, fid);
    LMK.put(M.lmkRoofDk, ext([safeInset(ring, 0.35) || scaleR(ring, 0.96)], H - 0.15, H + 0.08), fid);
    /* Glazed atrium skylight ridge on podium roof */
    LMK.put(M.lmkGlass, box(fr, 0, 0, H + 0.1, L * 0.52, 2.2, W * 0.38), fid);
    LMK.put(M.lmkMullion, box(fr, 0, 0, H + 2.25, L * 0.54, 0.32, W * 0.40), fid);
    /* North porte-cochere & monument wall facing Jl. Galunggung */
    const [ncx, ncz] = fr.P(0, -W * 0.56);
    if (!hitsDriveRoad(ncx, ncz, 1.2)) {
      LMK.put(M.lmkCharc, box(fr, 0, -W * 0.56, 5.2, 16.0, 0.65, 6.4), fid);
      for (const du of [-6.8, 0, 6.8]) LMK.put(M.lmkMullion, cyl(...fr.P(du, -W * 0.56 - 2.6), -0.15, 5.4, 0.34, 0.34, 10), fid);
      const [sx, sz] = fr.P(0, -W * 0.56 - 3.25);
      put3DText(LMK, L3D.silver, 'THE LANDMARK', sx, 5.26, sz, -fr.v[0], -fr.v[1], 0.56, 0.14, fid, 0.14, 0.08);
    }
    /* South landscaped parking court planter islands only (no duplicate asphalt slab Z-fighting OSM parking!) */
    const pkFr = frame(-378.0, 2266.0, 0.21);
    for (let u = -28; u <= 28; u += 14) {
      const [px, pz] = pkFr.P(u, 0);
      if (!hitsDriveRoad(px, pz, 1.2)) {
        LMK.put(M.concrete, box(pkFr, u, 0, 0.14, 1.6, 0.28, 15.0), fid);
      }
    }
  });

  /* =========================================================================
     5) WISMA 46 · KOTA BNI (w334982528 — 261.9 m) & GRHA BNI (w367527389 — 136 m)
        plus all 8 Kota BNI Auxiliary Buildings & Canopies (delegated to kota-bni-detail.js)
     ========================================================================= */
  addDet('w334982528', ({ fid, ring }) => {
    buildWisma46Tower({ LMK, LK, M, L3D, fid, ring, getPartRing, roadIdx });
  });

  addDet('w367527389', ({ fid, ring }) => {
    buildGrhaBniTower({ LMK, LK, M, L3D, fid, ring, getPartRing });
  });

  buildKotaBniAuxiliaryBuildings({ addDet, LMK, LK, M, L3D, roadIdx });

  /* =========================================================================
     7) WISMA INDOCEMENT (w228954340 — 79.1 m) & PODIUM (w514363506 — 11.5 m)
        VERIFIED Colliers + SV May 2025: pure crisp white slab monolith, 17 dark-bronze
        ribbon windows, tall 3-story executive bronze-glass bay, & circular 3D
        red-and-blue `SEMEN TIGA RODA` 3-ring emblem centered on top forehead!
     ========================================================================= */
  addDet('w228954340', ({ fid, cx, cz, ring }) => {
    const H = 79.1;
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;

    /* Pure white monolith shell & recessed bronze-glass window column */
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.pureWhite }, ring, -0.15, 1.2, fid);
    const inner = safeInset(ring, 0.72) || scaleR(ring, 0.92);
    LMK.put(M.bronzeGlass, ext([inner], 1.0, H - 11.5), fid);

    /* Solid pure-white flanking end walls + 17 horizontal white ribbon spandrel bands (y = 2..59 m) */
    for (const sd of [-1, 1]) {
      LMK.put(M.pureWhite, box(fr, sd * (L * 0.42), 0, -0.15, L * 0.17, H + 0.15, W + 0.2), fid);
    }
    for (let i = 0; i < 17; i++) {
      const y = 2.4 + i * 3.30;
      LMK.put(M.pureWhite, box(fr, 0, 0, y, L * 0.72, 1.48, W + 0.15), fid);
    }
    /* Tall 3-story executive bronze-glass bay (y = 58.5..67.5 m) + solid white upper forehead (67.5..79.1 m) */
    LMK.put(M.pureWhite, box(fr, 0, 0, 67.5, L + 0.2, H - 67.5, W + 0.2), fid);
    putMiteredParapetCrown(LMK, LK, { wall: M.pureWhite, coping: M.acpSilver }, ring, H, 1.1, fid);
    LMK.put(M.lmkRoofDk, ext([inner], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(ring, H, 2.8, L * 0.44, W * 0.46,
      { pad: M.lmkRoofDk, screen: M.acpSilver, dark: M.hubCharc, pipe: M.pureWhite }, fid, 2.0);

    /* VERIFIED 3D Circular Red-and-Blue `SEMEN TIGA RODA` (3-ring) Emblem centered on BOTH main broad faces + Sudirman west face (y = 73.2 m)! */
    const putTigaRodaEmblem = (ex, ez, nx, nz, ryAng) => {
      const emFr = frame(ex, ez, Math.atan2(-nx, nz));
      const gBlue = new THREE.CylinderGeometry(3.45, 3.45, 0.40, 20);
      gBlue.rotateX(Math.PI * 0.5); gBlue.rotateY(ryAng); gBlue.translate(ex, 73.2, ez);
      LMK.put(M.indocBlue, gBlue, fid);
      const gRed = new THREE.CylinderGeometry(2.60, 2.60, 0.48, 18);
      gRed.rotateX(Math.PI * 0.5); gRed.rotateY(ryAng); gRed.translate(ex + nx * 0.10, 73.2, ez + nz * 0.10);
      LMK.put(M.indocRed, gRed, fid);
      for (const [du, dy] of [[0, +0.78], [-0.74, -0.52], [+0.74, -0.52]]) {
        const [rx, rz] = emFr.P(du, 0.34);
        const gR = new THREE.TorusGeometry(0.68, 0.16, 6, 14);
        gR.rotateY(ryAng); gR.translate(rx, 73.2 + dy, rz);
        LMK.put(M.pureWhite, gR, fid);
      }
    };
    for (const sd of [-1, 1]) {
      const [ex, ez] = fr.P(0, sd * (W * 0.5 + 0.34));
      putTigaRodaEmblem(ex, ez, fr.v[0] * sd, fr.v[1] * sd, fr.ry + (sd < 0 ? Math.PI : 0));
    }
    /* Also mount on Sudirman-facing West forehead if frame U-axis runs E-W */
    const westSign = fr.u[0] <= 0 ? 1 : -1;
    const [wx, wz] = fr.P(westSign * (L * 0.5 + 0.34), 0);
    putTigaRodaEmblem(wx, wz, fr.u[0] * westSign, fr.u[1] * westSign, fr.ry + (westSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5));
  });

  addDet('w514363506', ({ fid, cx, cz, ring }) => {
    /* Clean white-and-glass Wisma Indocement podium (replaces generic terracotta box!) */
    const H = 11.5;
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.pureWhite }, ring, -0.15, 0.95, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.pureWhite, glass: M.bronzeGlass, slab: M.pureWhite, winFrame: M.acpSilver },
      ring, cx, cz, 0.80, H - 0.8, fid, { floorH: 3.6, bayW: 4.2, recess: 0.62, spandrelH: 1.35, pierW: 0.72, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.pureWhite, coping: M.acpSilver }, ring, H, 0.95, fid);
    LMK.put(M.paveGranite, ext([safeInset(ring, 0.35) || scaleR(ring, 0.95)], H - 0.12, H + 0.05), fid);
  });

  /* =========================================================================
     8) TWO SUDIRMAN (w494145163 & w162657892 — VERIFIED ACTIVE CONSTRUCTION 2025/2026!)
        Instead of fake finished white office boxes, model real rising concrete
        elevator/shear cores, exposed floor slabs, blue-green safety netting,
        site project hoarding, & 4 realistic yellow/white luffing-jib tower cranes!
     ========================================================================= */
  const buildTwoSudirmanSite = (coreH, deckTopH, craneAngles) => ({ fid, cx, cz, ring }) => {
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;

    /* Verified SV Apr 2025: Crisp white perimeter project hoarding fence & clean full concrete work pad */
    const outer = offR(ring, 2.8) || ring;
    LMK.put(M.rawConc, ext([outer], -0.15, 0.16), fid);
    putMiteredParapetCrown(LMK, LK, { wall: M.pureWhite, coping: M.hoardBlue }, outer, 0.15, 2.9, fid);

    /* Rising multi-floor raw concrete structural slabs & perimeter columns */
    const inner = safeInset(ring, 1.5) || scaleR(ring, 0.90);
    for (let y = 3.8; y <= deckTopH; y += 3.8) {
      LMK.put(M.rawConc, ext([inner], y, y + 0.55), fid);
    }
    /* Perimeter raw concrete columns up to deckTopH */
    for (let u = -L * 0.40; u <= L * 0.40; u += 8.2) {
      for (const sd of [-1, 1]) {
        LMK.put(M.rawConc, box(fr, u, sd * (W * 0.38), 0, 1.05, deckTopH + 1.2, 1.05), fid);
      }
    }
    /* Upper-floor climbing blue-green safety screen/netting band (top 4 floors) */
    LMK.put(M.safetyNet, ext([inner], Math.max(8, deckTopH - 15.0), deckTopH + 1.6), fid);

    /* Rising Central Concrete Shear-Wall Lift Core extending above slabs */
    LMK.put(M.rawConc, box(fr, 0, 0, -0.15, L * 0.34, coreH, W * 0.34), fid);
    LMK.put(M.hoardBlue, box(fr, 0, 0, coreH - 4.2, L * 0.36, 4.4, W * 0.36), fid);

    /* Realistic Tall Lime-Green Lattice Luffing-Jib Tower Cranes (VERIFIED SV Apr 2025!) */
    for (let ci = 0; ci < craneAngles.length; ci++) {
      const [uOff, vOff, mastH, jibYaw] = craneAngles[ci];
      const [kx, kz] = fr.P(uOff, vOff);
      const crFr = frame(kx, kz, jibYaw);
      /* Lattice vertical mast tower */
      LMK.put(M.craneLime, box(crFr, 0, 0, -0.15, 2.2, mastH, 2.2), fid);
      LMK.put(M.hubCharc, box(crFr, 0, 0, mastH - 1.2, 3.2, 2.6, 3.2), fid);
      /* Operator cab & counter-jib with concrete ballast blocks */
      LMK.put(M.pureWhite, box(crFr, -3.2, 0, mastH + 0.6, 3.0, 2.8, 2.4), fid);
      LMK.put(M.craneLime, box(crFr, -9.0, 0, mastH + 1.2, 14.0, 1.4, 1.8), fid);
      LMK.put(M.rawConc, box(crFr, -14.5, 0, mastH + 0.2, 3.8, 3.2, 2.4), fid);
      /* Dramatic upward-angled luffing jib boom & steel tension cables */
      const jibTip = [...crFr.P(34.0, 0)];
      const jibEndY = mastH + 26.0;
      putRod(M.craneLime, [kx, mastH + 1.4, kz], [jibTip[0], jibEndY, jibTip[1]], 0.72, fid, 6);
      const [apexX, apexZ] = crFr.P(-1.0, 0);
      putRod(M.pureWhite, [kx, mastH + 1.4, kz], [apexX, mastH + 13.0, apexZ], 0.42, fid, 6);
      putRod(M.jpmSteel, [apexX, mastH + 13.0, apexZ], [jibTip[0], jibEndY, jibTip[1]], 0.14, fid, 5, true);
      putRod(M.jpmSteel, [jibTip[0], jibEndY, jibTip[1]], [jibTip[0], mastH - 12.0, jibTip[1]], 0.09, fid, 4, true);
    }
  };
  addDet('w494145163', (args) => {
    buildTwoSudirmanSite(74.0, 56.0, [[-14, -14, 92, 0.55], [+15, +12, 84, -1.05]])(args);
    /* Verified SV Apr 2025: White site portal gate reading TWO SUDIRMAN facing Jl. Sudirman + clean concrete site apron */
    const gateFr = frame(-652.0, 2348.0, 0.42);
    if (!hitsDriveRoad(-652.0, 2348.0, 1.2)) {
      LMK.put(M.pureWhite, box(gateFr, 0, 0, -0.15, 0.9, 5.4, 12.6), args.fid);
      LMK.put(M.hoardBlue, box(gateFr, 0, 0, 4.9, 1.05, 0.55, 12.8), args.fid);
      put3DText(LMK, L3D.blue, 'TWO SUDIRMAN', -651.4, 3.6, 2348.0, Math.cos(0.42), Math.sin(0.42), 0.72, 0.12, args.fid, 0.14, 0.06);
    }
  });
  addDet('w162657892', buildTwoSudirmanSite(56.0, 42.0, [[-16, +8, 76, 1.35], [+14, -10, 68, -0.45]]));

  /* =========================================================================
     9) WISMA KEIAI (w120827519 — 120 m), PRINCE CENTRE (w334968140 — 58.3 m),
        WISMA BUMIPUTERA (w120827520 — 83.2 m), SHANGRI-LA RESIDENCES (w228954339 — 130 m)
     ========================================================================= */
  addDet('w120827519', ({ fid, cx, cz, ring }) => {
    const H = 120.0;
    const pShaft = getPartRing('w1068757724') || safeInset(ring, 1.2) || ring;
    const wf = wallFrame(pShaft, cx, cz);
    const pf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.pureWhite }, ring, -0.15, 1.2, fid);
    /* Verified SV Apr 2025: 3-story dark-glass podium bearing blue/white EPSON sign + yellow Maybank ground monument! */
    LMK.put(M.darkGlass, ext([safeInset(ring, 0.35) || ring], 1.0, 14.5), fid);
    LMK.put(M.hubCharc,  ext([ring], 13.6, 15.2), fid);
    const eEast = ringEdges(ring).reduce((best, cur) => (cur.nx > (best?.s ?? -9) ? { s: cur.nx, e: cur } : best), null)?.e;
    if (eEast) {
      const fE = frame(eEast.mx, eEast.my, Math.atan2(eEast.ty, eEast.tx));
      mountLogoOnFrame(ctx, fE, 0, 0.45, 11.4, 7.6, 2.2, 0, logoEpsonDA, { mat: M.pureWhite, depth: 0.24, fid, label: 'Epson Wisma KEIAI' });
      const mx = eEast.mx + eEast.nx * 5.4, mz = eEast.my + eEast.ny * 5.4;
      if (!hitsDriveRoad(mx, mz, 1.0)) {
        const fMb = frame(mx, mz, Math.atan2(eEast.ty, eEast.tx));
        LMK.put(M.graniteDk,  box(fMb, 0, 0, -0.15, 4.6, 0.45, 0.95), fid);
        LMK.put(M.maybankYel, box(fMb, 0, 0,  0.30, 4.2, 1.85, 0.58), fid);
        mountLogoOnFrame(ctx, fMb, 0, 0.32, 1.22, 3.8, 1.35, 0, logoMaybankDA, { mat: M.maybankYel, depth: 0.14, fid, label: 'Maybank Wisma KEIAI' });
      }
    }
    /* Crisp white-clad modernist grid tower with deep punched dark square windows (VERIFIED SV Apr 2025!) */
    putRecessedFacadeRing(LMK, LK, { wall: M.pureWhite, glass: M.darkGlass, slab: M.pureWhite, winFrame: M.acpSilver },
      pShaft, cx, cz, 15.0, H - 2.0, fid, { floorH: 3.85, bayW: 3.1, recess: 0.68, spandrelH: 1.55, pierW: 0.76, openingMode: 'framed' });
    putMiteredParapetCrown(LMK, LK, { wall: M.pureWhite, coping: M.acpSilver }, pShaft, H, 1.8, fid);
    LMK.put(M.lmkRoofDk, ext([safeInset(pShaft, 0.4) || scaleR(pShaft, 0.95)], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(pShaft, H, 4.2, wf.L * 0.50, wf.W * 0.50,
      { pad: M.lmkRoofDk, screen: M.acpSilver, dark: M.hubCharc, pipe: M.pureWhite }, fid, 2.0);
  });

  addDet('w334968140', ({ fid, cx, cz, ring }) => {
    /* Prince Centre (58.3 m, VERIFIED SV Apr 2025!): cream precast (#DDD5C5) + warm terracotta-brown accents (#9C543A) + Kopi Nako patio */
    const H = 58.3;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.princeRose }, ring, -0.15, 1.1, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.princeCream, glass: M.bronzeGlass, slab: M.princeRose, winFrame: M.princeRose },
      ring, cx, cz, 0.95, H - 1.5, fid, { floorH: 3.7, bayW: 3.2, recess: 0.64, spandrelH: 1.55, pierW: 0.78, openingMode: 'framed' });
    for (let y = 8.0; y <= H - 4.0; y += 7.4) {
      LMK.put(M.princeRose, ext([ring], y, y + 0.55), fid);
    }
    putMiteredParapetCrown(LMK, LK, { wall: M.princeCream, coping: M.princeRose }, ring, H, 1.4, fid);
    LMK.put(M.lmkRoofDk, ext([safeInset(ring, 0.4) || scaleR(ring, 0.95)], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.0, wf.L * 0.44, wf.W * 0.48,
      { pad: M.lmkRoofDk, screen: M.princeRose, dark: M.hubCharc, pipe: M.princeCream }, fid, 2.0);
  });

  addDet('w120827520', ({ fid, cx, cz, ring }) => {
    /* Wisma Bumiputera (83.2 m, VERIFIED SV May 2025!): octagonal cream/sandstone vertical stone pilasters (#D9CEBC),
       bronze-tinted ribbon glass, octagonal stepped roof & curved corner LED digital billboard facing Sudirman! */
    const H = 83.2;
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.bumiStone }, ring, -0.15, 1.2, fid);
    const inner = safeInset(ring, 0.68) || scaleR(ring, 0.93);
    LMK.put(M.bronzeGlass, ext([inner], 1.0, H - 1.5), fid);
    /* Sandstone/cream central vertical spines & horizontal floor trims */
    LMK.put(M.bumiStone, box(fr, 0, 0, 1.0, L * 0.30, H - 1.0, W + 0.25), fid);
    LMK.put(M.bumiStone, box(fr, 0, 0, 1.0, L + 0.25, H - 1.0, W * 0.30), fid);
    for (let y = 4.0; y <= H - 4.0; y += 3.9) {
      LMK.put(M.bumiStone, ext([ring], y, y + 0.62), fid);
    }
    const stepR = safeInset(ring, 2.2) || scaleR(ring, 0.86);
    LMK.put(M.bumiStone, ext([stepR], H - 1.5, H + 2.4), fid);
    putMiteredParapetCrown(LMK, LK, { wall: M.bumiStone, coping: M.indocBlue }, stepR, H + 2.4, 1.4, fid);
    LMK.put(M.lmkRoofDk, ext([safeInset(stepR, 0.6) || scaleR(stepR, 0.92)], H + 2.2, H + 2.45), fid);
    /* Signature curved corner LED digital billboard wrapping Sudirman corner podium + crown 3D lettering */
    const eWest = ringEdges(ring).reduce((best, cur) => (-cur.nx > (best?.s ?? -9) ? { s: -cur.nx, e: cur } : best), null)?.e;
    if (eWest) {
      const vFr = frame(eWest.mx + eWest.nx * 0.55, eWest.my + eWest.ny * 0.55, Math.atan2(eWest.ty, eWest.tx));
      LMK.put(M.hubCharc, box(vFr, 0, 0.25, 16.0, 11.2, 24.0, 0.72), fid);
      LMK.put(M.vtronGlass, box(vFr, 0, 0.62, 16.8, 10.4, 22.4, 0.18), fid);
      put3DText(LMK, L3D.blue, 'BUMIPUTERA', eWest.mx + eWest.nx * 0.3, H - 2.6, eWest.my + eWest.ny * 0.3, eWest.nx, eWest.ny, 1.15, 0.22, fid, 0.10, 0.08);
    }
  });

  addDet('w228954339', ({ fid, cx, cz, ring }) => {
    /* Shangri-La Residences Jakarta (130 m): warm-cream ribbed luxury residential tower */
    const H = 130.0;
    const wf = wallFrame(ring, cx, cz);
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.shangCream }, ring, -0.15, 1.3, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.shangCream, glass: M.bronzeGlass, slab: M.shangCream, winFrame: M.acpSilver },
      ring, cx, cz, 1.1, H - 6.0, fid, { floorH: 3.55, bayW: 3.4, recess: 0.72, spandrelH: 1.30, pierW: 0.68, openingMode: 'framed' });
    const crownR = safeInset(ring, 2.2) || scaleR(ring, 0.88);
    LMK.put(M.shangCream, ext([crownR], H - 6.0, H), fid);
    putMiteredParapetCrown(LMK, LK, { wall: M.shangCream, coping: M.acpSilver }, crownR, H, 1.6, fid);
    LMK.put(M.lmkRoofDk, ext([safeInset(crownR, 0.4) || scaleR(crownR, 0.94)], H - 0.15, H + 0.05), fid);
    placeSafeMepYard(crownR, H, 3.4, wf.L * 0.44, wf.W * 0.44,
      { pad: M.lmkRoofDk, screen: M.acpSilver, dark: M.hubCharc, pipe: M.shangCream }, fid, 2.0);
  });

  /* =========================================================================
     10) ANANDAMAYA RESIDENCES (w655783619 Tower 1 197.5 m & w655783618 Tower 2/3 176.4 m)
         VERIFIED anandamaya.webp + SAT z18.2: sleek dark-charcoal & silver luxury
         towers with staggered cantilevered white sky-balcony boxes & dark crown frames!
     ========================================================================= */
  const buildAnandamayaTower = (H) => ({ fid, cx, cz, ring }) => {
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;
    putMiteredBasePlinth(LMK, LK, { plinth: M.graniteDk, coping: M.anandaSilv }, ring, -0.15, 1.4, fid);
    const inner = safeInset(ring, 0.72) || scaleR(ring, 0.94);
    LMK.put(M.anandaGlass, ext([inner], 1.2, H - 6.0), fid);

    /* Sleek dark-charcoal slab bands & vertical metallic mullions + 2 recessed mid-tower sky-garden notches */
    for (let y = 4.0; y <= H - 8.0; y += 3.65) {
      const isNotch = Math.abs(y - H * 0.42) < 4.0 || Math.abs(y - H * 0.74) < 4.0;
      LMK.put(isNotch ? M.anandaDark : M.anandaSilv, ext([ring], y, y + (isNotch ? 1.15 : 0.42)), fid);
    }
    /* Signature staggered cantilevered white sky-balcony boxes strictly on long exterior flanks */
    const eMain = ringEdges(ring).filter(e => e.L > 14);
    for (const e of eMain) {
      const eFr = frame(e.mx, e.my, Math.atan2(e.ty, e.tx));
      for (let fIdx = 3; fIdx < Math.floor((H - 12) / 3.65); fIdx += 2) {
        const y = 3.0 + fIdx * 3.65;
        const uOff = ((fIdx % 4 === 1) ? -1 : 1) * Math.min(e.L * 0.22, 6.8);
        LMK.put(M.pureWhite, box(eFr, uOff, 0.95, y, Math.min(e.L * 0.26, 6.8), 1.35, 1.85), fid);
        D.put(M.anandaGlass, box(eFr, uOff, 1.84, y + 0.55, Math.min(e.L * 0.25, 6.5), 1.15, 0.14), fid);
      }
    }
    /* Sculpted dark-charcoal crown frame (y = H - 6..H) + safeRoofBox-aligned MEP yard strictly inside concave parapet! */
    LMK.put(M.anandaDark, ext([ring], H - 6.2, H), fid);
    LMK.put(M.lmkRoofDk, ext([inner], H - 0.35, H + 0.05), fid);
    placeSafeMepYard(ring, H, 3.4, L * 0.44, W * 0.44,
      { pad: M.lmkRoofDk, screen: M.anandaSilv, dark: M.anandaDark, pipe: M.anandaSilv }, fid, 2.2);
  };
  addDet('w655783619', (args) => {
    buildAnandamayaTower(197.5)(args);
    /* Verified Google Maps Satellite: Anandamaya Residences resort podium amenities — turquoise lagoon pool deck
       (#2BB8B8) with cabanas/loungers & terracotta-red outdoor tennis court (#B5493A) on west deck! */
    const poolFr = frame(-828.0, 2634.0, 0.42);
    const poolPoly = [[-13, -5], [-5, -8], [6, -7], [13, -3], [14, 4], [7, 8], [-6, 8], [-13, 4]].map(([u, v]) => poolFr.P(u, v));
    buildRecessedOrganicPool(LMK, LK, poolPoly, 0.18, { copingW: 0.85, copingH: 0.26, basinDepth: 0.80 },
      { coping: M.pureWhite, copingLight: M.anandaSilv, basin: M.anandaPool, water: poolWater }, args.fid);
    for (const lu of [-7, 0, 7]) {
      buildResortPoolDeckFurniture(LMK, LK, poolFr, { kind: 'loungerPair', u: lu, v: -9.8, yDeck: 0.18 },
        { wood: M.teak, cushion: M.pureWhite, canopy: M.pureWhite, stone: M.paveGranite }, args.fid);
    }
    const ctFr = frame(-858.0, 2628.0, 0.42);
    buildFencedTennisCourt(LMK, LK, ctFr, 0.18, { apronW: 15.2, apronL: 28.6, fenceH: 3.0, withLights: true },
      { court: M.anandaClay, apron: M.paveGranite, line: M.pureWhite, post: M.jpmSteel, mesh: M.meshFence, wood: M.teak }, args.fid);
  });
  addDet('w655783618', buildAnandamayaTower(176.4));

  /* =========================================================================
     11) SETIABUDI SKYGARDEN (w488154258 Autumn, w488154259 Winter, w488154260 Spring, w488154261 Summer)
         VERIFIED skygarden.jpg + SAT z18.0: 4 chamfered octagonal crisp white &
         emerald-sage glass high-rises (145.6 m) + cantilevered white rooftop pergola crowns
         framing a central landscaped resort courtyard with pool & east green tennis court!
     ========================================================================= */
  const buildSkyGardenTower = ({ fid, cx, cz, ring }) => {
    const H = 145.6;
    const wf = wallFrame(ring, cx, cz);
    const { fr, L, W } = wf;

    putMiteredBasePlinth(LMK, LK, { plinth: M.paveGranite, coping: M.skyWhite }, ring, -0.15, 1.3, fid);
    const inner = safeInset(ring, 0.68) || scaleR(ring, 0.94);
    LMK.put(M.sageGlass, ext([inner], 1.1, H - 3.5), fid);

    /* Crisp white horizontal balcony slabs & vertical corner white spine piers (40 floors) */
    for (let y = 4.2; y <= H - 4.0; y += 3.55) {
      LMK.put(M.skyWhite, ext([ring], y, y + 0.72), fid);
    }
    /* Symmetrical vertical white corner ribs matching skygarden.jpg */
    for (const [su, sv] of [[-1, -1], [+1, -1], [-1, +1], [+1, +1]]) {
      LMK.put(M.skyWhite, box(fr, su * (L * 0.36), sv * (W * 0.36), 1.0, 2.8, H - 1.0, 2.8), fid);
    }
    /* Signature cantilevered open-frame white rooftop sky-pergola crown (y = H..H + 5.2 m!) */
    putMiteredParapetCrown(LMK, LK, { wall: M.skyWhite, coping: M.acpSilver }, ring, H, 1.4, fid);
    LMK.put(M.lmkRoofDk, ext([inner], H - 0.15, H + 0.05), fid);
    buildOpenPergolaCrown(LMK, LK, fr, { u: 0, v: 0, w: L * 0.84, d: W * 0.84, yDeck: H, colH: 4.8, overhang: 1.8 },
      { frame: M.skyWhite, fin: M.skyWhite }, fid);
  };
  addDet('w488154258', buildSkyGardenTower);
  addDet('w488154259', buildSkyGardenTower);
  addDet('w488154260', buildSkyGardenTower);
  addDet('w488154261', buildSkyGardenTower);

  /* =========================================================================
     12) JALAN WELERI NON-OVERLAPPING MENTENG RESIDENCES (w481716037, w481716042, w481716043)
         Clips north face strictly >= 2.85 m south of Jl. Weleri centerline so
         ZERO buildings overlap Jalan Weleri!
     ========================================================================= */
  const weleriZAtX = (x) => {
    const [a, b, c] = WELERI_ROAD_LINE;
    if (x <= b[0]) {
      const t = (x - a[0]) / ((b[0] - a[0]) || 1);
      return a[1] + (b[1] - a[1]) * t;
    }
    const t = (x - b[0]) / ((c[0] - b[0]) || 1);
    return b[1] + (c[1] - b[1]) * t;
  };
  const buildWeleriHouse = ({ fid, ring }) => {
    /* Clip every vertex so z >= weleriZAtX(x) + 3.0 m (clean 3 m clearance south of Jl. Weleri!) */
    const safeRing = ring.map(([x, z]) => [x, Math.max(z, weleriZAtX(x) + 3.0)]);
    const rb = ringBounds(safeRing);
    const wf = wallFrame(safeRing, rb.cx, rb.cz);
    const H = 6.2;
    putMiteredBasePlinth(LMK, LK, { plinth: M.concrete, coping: M.mentengWht }, safeRing, -0.15, 0.65, fid);
    putRecessedFacadeRing(LMK, LK, { wall: M.mentengWht, glass: M.bronzeGlass, slab: M.mentengWht, winFrame: M.teak },
      safeRing, rb.cx, rb.cz, 0.50, H, fid, { floorH: 3.0, bayW: 2.8, recess: 0.48, spandrelH: 1.05, pierW: 0.55, openingMode: 'framed' });
    putProfiledHipRoof(LMK, LK, { roof: M.terraTile, fascia: M.mentengWht, ridge: M.terraTile },
      wf.fr, wf.u0 - 0.35, wf.u1 + 0.35, wf.v0 - 0.35, wf.v1 + 0.35, H, 2.2, fid);
  };
  addDet('w481716037', buildWeleriHouse);
  addDet('w481716042', buildWeleriHouse);
  addDet('w481716043', buildWeleriHouse);

  /* =========================================================================
     12B) MRT DUKUH ATAS BNI ESCALATOR ENTRANCE PAVILIONS (w494142758 & w494142767)
          Replaces bare grey flat OSM `roof` sheds beside Jl. Sudirman north seam!
          Sleek angled stainless-steel & laminated glass escalator canopy + MRT blue/teal fascia!
     ========================================================================= */
  /* Entrance roofs A-E and lifts: mrt-portals.js (OSM thresholds). */

  /* =========================================================================
     13) CONTEXTUAL URBAN ENVIRONMENT & INFRASTRUCTURE COMPOSITIONS:
         A) Patung Jenderal Sudirman Bronze Monument (Sudirman Island)
         B) Waduk Setiabudi Barat Turap Promenade, White Railings, Blue Sluice Posts
            & Pompa Setiabudi Barat Gedung Lama Pump-House Complex
         C) Verified 3-Row Solar Panel Farm South of LRT Dukuh Atas
         D) Setiabudi SkyGarden Central Resort Pool, Deck & East Green Tennis Court
         E) Dukuh Atas Skatepark, Riverview Promenade, Jl. Galunggung Pale-Green Fence
         F) Dense Contextual Urban Forest Groves in Unused Landbank & Canal Banks
     ========================================================================= */
  {
    const fidEnv = addFeat('m', { id: 'dukuh_atas_kota_bni_env', n: 'Lingkungan & Infrastruktur TOD Dukuh Atas · Waduk Setiabudi · Kota BNI', t: 'streetscape', h: 12 }, [-420, 2280], 14);

    /* A) PATUNG JENDERAL SUDIRMAN (VERIFIED SV May 2025 + wisma_indocement.jpg!) */
    const ps = DUKUH_ATAS_ENV_PLAN.patungSudirman;
    const psFr = frame(ps.x, ps.z, ps.yaw);
    /* Stepped circular granite island + tall dark-stone architectural pedestal (y = 0..5.8 m) */
    LMK.put(M.paveGranite, cyl(ps.x, ps.z, -0.15, 0.45, 7.2, 7.4, 24), fidEnv);
    LMK.put(M.graniteDk, box(psFr, 0, 0, 0.25, 4.4, 1.0, 4.4), fidEnv);
    LMK.put(M.graniteDk, box(psFr, 0, 0, 1.25, 3.2, 4.6, 3.2), fidEnv);
    LMK.put(M.acpSilver, box(psFr, 0, 0, 5.75, 3.4, 0.22, 3.4), fidEnv);
    /* Sculpted 6.5 m tall dark-bronze standing saluting statue of Jenderal Sudirman */
    LMK.put(M.bronze, cyl(ps.x, ps.z, 5.95, 3.8, 0.72, 0.88, 12), fidEnv); // long military greatcoat
    LMK.put(M.bronze, box(psFr, 0, 0, 9.65, 1.45, 1.65, 0.82), fidEnv);    // broad shoulders / torso
    LMK.put(M.bronze, cyl(ps.x, ps.z, 11.30, 0.92, 0.42, 0.44, 10), fidEnv); // head
    LMK.put(M.bronze, box(psFr, 0, 0, 12.10, 0.95, 0.36, 0.95), fidEnv);   // iconic iket/blangkon cap
    /* Raised right arm in salute */
    putRod(M.bronze, psFr.P3(0.75, 0, 10.6), psFr.P3(1.45, 0.2, 11.1), 0.22, fidEnv, 6);
    putRod(M.bronze, psFr.P3(1.45, 0.2, 11.1), psFr.P3(0.55, 0.25, 11.9), 0.20, fidEnv, 6);

    /* B) WADUK SETIABUDI BARAT (w28192081): Stepped Concrete Turap Promenade, White Balustrade & Pump House! */
    const wadukRec = REC?.a?.find(a => a.id === 'w28192081');
    if (wadukRec?.r?.[0]) {
      const wRing = ctx.orient(wadukRec.r.map(ctx.pts2))[0];
      const wEdges = ringEdges(wRing);
      const yTurap = 0.42;
      for (const e of wEdges) {
        if (e.L < 4.0) continue;
        const eFr = frame(e.mx, e.my, Math.atan2(e.ty, e.tx));
        /* Concrete stepped retaining wall descending cleanly into carved lake basin (-1.15..+0.42 m) */
        LMK.put(M.concrete, box(eFr, 0, 0.35, -1.15, e.L + 0.3, 1.57, 1.15), fidEnv);
        /* Cream pedestrian walkway apron along outer crest */
        const [wx, wz] = eFr.P(0, 1.65);
        if (!hitsDriveRoad(wx, wz, 0.4)) {
          LMK.put(M.paveGranite, box(eFr, 0, 1.55, 0.08, e.L + 0.4, 0.32, 2.25), fidEnv);
        }
        /* White concrete balustrade rail & periodic blue steel sluice posts (VERIFIED waduk_setiabudi.jpg!) */
        D.put(M.pureWhite, box(eFr, 0, 0.45, yTurap + 0.78, e.L, 0.14, 0.16), fidEnv);
        D.put(M.pureWhite, box(eFr, 0, 0.45, yTurap + 0.38, e.L, 0.08, 0.10), fidEnv);
        const nPost = Math.max(2, Math.floor(e.L / 6.0));
        for (let k = 0; k <= nPost; k++) {
          const u = -e.L * 0.5 + (k / nPost) * e.L;
          const isSluice = k % 5 === 0;
          D.put(isSluice ? M.sluiceBlue : M.pureWhite, box(eFr, u, 0.45, yTurap, 0.22, 0.96, 0.22), fidEnv);
        }
      }
    }

    /* Pompa Setiabudi Barat Gedung Lama on north bank of Waduk Setiabudi Barat (VERIFIED SAT z18.0!) */
    const pm = DUKUH_ATAS_ENV_PLAN.pompaSetiabudi;
    const pmFr = frame(pm.cx, pm.cz, pm.yaw);
    LMK.put(M.concrete, box(pmFr, 0, 0, -1.15, pm.w, 1.65, pm.d), fidEnv);
    LMK.put(M.halteCream, box(pmFr, -4.5, -1.0, 0.45, 22.0, 5.2, 10.5), fidEnv);
    LMK.put(M.jpmSteel, box(pmFr, -4.5, -1.0, 5.65, 23.2, 0.45, 11.6), fidEnv);
    LMK.put(M.sluiceBlue, box(pmFr, +11.5, 0, 0.45, 9.5, 4.2, 8.2), fidEnv);
    LMK.put(M.acpSilver, box(pmFr, +11.5, 0, 4.65, 10.4, 0.38, 9.0), fidEnv);
    /* Intake trash-rack & blue sluice gates extending into water */
    for (let u = -12; u <= 12; u += 4.8) {
      D.put(M.sluiceBlue, box(pmFr, u, +pm.d * 0.48, -0.85, 0.42, 3.2, 0.42), fidEnv);
    }

    /* C) VERIFIED 3-ROW BLUE-GREY SOLAR PANEL PHOTOVOLTAIC FARM SOUTH OF LRT DUKUH ATAS (SAT z18.0!) */
    const sol = DUKUH_ATAS_ENV_PLAN.solarArray;
    const solFr = frame(sol.cx, sol.cz, sol.yaw);
    LMK.put(M.concrete, box(solFr, 0, 0, -0.05, 68.0, 0.16, 48.0), fidEnv);
    for (let row = 0; row < sol.rows; row++) {
      for (let col = 0; col < sol.cols; col++) {
        const u = (col - (sol.cols - 1) * 0.5) * 12.2;
        const v = (row - (sol.rows - 1) * 0.5) * 10.5;
        const [px, pz] = solFr.P(u, v);
        /* Steel racking posts */
        D.put(M.acpSilver, box(solFr, u - 4.2, v, 0.10, 0.22, 1.35, 0.22), fidEnv);
        D.put(M.acpSilver, box(solFr, u + 4.2, v, 0.10, 0.22, 1.35, 0.22), fidEnv);
        /* Tilted dark-blue PV solar table */
        const gPv = new THREE.BoxGeometry(10.8, 0.14, 7.6);
        gPv.rotateX(0.18); gPv.rotateY(solFr.ry); gPv.translate(px, 1.55, pz);
        LMK.put(M.solarBlue, gPv, fidEnv);
        const gFr = new THREE.BoxGeometry(11.0, 0.10, 7.8);
        gFr.rotateX(0.18); gFr.rotateY(solFr.ry); gFr.translate(px, 1.46, pz);
        D.put(M.acpSilver, gFr, fidEnv);
      }
    }

    /* D) SETIABUDI SKYGARDEN CENTRAL RESORT POOL, DECK & EAST GREEN TENNIS COURT (VERIFIED SAT z18.0!) */
    const sg = DUKUH_ATAS_ENV_PLAN.skyGardenResort;
    const pFr = frame(sg.poolCx, sg.poolCz, sg.poolYaw);
    const poolCtrl = [
      [-14, -6], [-6, -9], [4, -8], [13, -4], [15, 4], [8, 9], [-4, 10], [-14, 5],
    ].map(([u, v]) => pFr.P(u, v));
    buildRecessedOrganicPool(LMK, LK, poolCtrl, 0.14, { copingW: 0.90, copingH: 0.28, basinDepth: 0.85 },
      { coping: M.skyWhite, copingLight: M.pureWhite, basin: M.poolTile, water: poolWater }, fidEnv);
    for (const lu of [-8, 0, +8]) {
      buildResortPoolDeckFurniture(LMK, LK, pFr, { kind: 'loungerPair', u: lu, v: -11.2, yDeck: 0.14 },
        { wood: M.teak, cushion: M.pureWhite, canopy: M.skyWhite, stone: M.concrete }, fidEnv);
    }
    const tFr = frame(sg.tennisCx, sg.tennisCz, sg.tennisYaw);
    buildFencedTennisCourt(LMK, LK, tFr, 0.14, { apronW: 16.4, apronL: 31.8, fenceH: 3.2, withLights: true },
      { court: M.courtGreen, apron: M.courtApron, line: M.pureWhite, post: M.jpmSteel, mesh: M.meshFence, wood: M.teak }, fidEnv);

    /* E) DUKUH ATAS SKATEPARK (w743185467) & JL. GALUNGGUNG PALE-GREEN RIVERSIDE FENCE */
    const sk = DUKUH_ATAS_ENV_PLAN.skatepark;
    const skFr = frame(sk.cx, sk.cz, sk.yaw);
    LMK.put(M.paveGranite, box(skFr, 0, 0, 0.06, 56.0, 0.14, 15.0), fidEnv);
    /* Concrete skate quarter-pipes, funbox & steel grind rails */
    for (const u of [-18, +18]) {
      LMK.put(M.concrete, box(skFr, u, 0, 0.18, 4.2, 1.35, 11.5), fidEnv);
      D.put(M.acpSilver, box(skFr, u - Math.sign(u) * 2.1, 0, 1.50, 0.18, 0.16, 11.5), fidEnv);
    }
    LMK.put(M.concrete, box(skFr, 0, 0, 0.18, 8.6, 0.72, 5.2), fidEnv);
    D.put(M.jpmSteel, box(skFr, 0, +4.2, 0.65, 12.0, 0.08, 0.08), fidEnv);
    /* Pale-green heritage metal railing lining Jl. Galunggung north of Landmark & Waduk (VERIFIED SV May 2025!) */
    const galFenceA = [-455, 2178], galFenceB = [-288, 2214];
    const gdx = galFenceB[0] - galFenceA[0], gdz = galFenceB[1] - galFenceA[1], gL = Math.hypot(gdx, gdz);
    const gFr = frame((galFenceA[0] + galFenceB[0]) * 0.5, (galFenceA[1] + galFenceB[1]) * 0.5, Math.atan2(gdz, gdx));
    D.put(M.fenceMint, box(gFr, 0, 0, 1.15, gL, 0.08, 0.08), fidEnv);
    D.put(M.fenceMint, box(gFr, 0, 0, 0.45, gL, 0.06, 0.06), fidEnv);
    for (let u = -gL * 0.5; u <= gL * 0.5; u += 3.2) {
      D.put(M.fenceMint, box(gFr, u, 0, 0.08, 0.10, 1.18, 0.10), fidEnv);
    }

    /* F) KOTA BNI SUPERBLOCK ENVIRONMENT: Twin-Fountain Forecourt, Roundabout, Monoliths, OSM Parking & Trees */
    buildKotaBniSuperblockEnvironment({ LMK, LK, M, L3D, ctx, REC, ROADS, roadIdx, fidEnv, poolWater });

    /* G) CONTEXTUAL STAGE-1 TREES: Dense Unused Landbank Urban Grove + Kanal Banjir Barat Shade + Royal Palms!
          Strict river & open-water exclusion so ZERO trees ever stand inside Kanal Banjir Barat or Waduk Setiabudi! */
    const zRiverBkb = x => 2191.5 + (x + 132.5) * 0.2263;
    const extraTrees = ctx.state?.EXTRA_TREES;
    if (Array.isArray(extraTrees)) {
      for (const [x, z, sp, sc] of DUKUH_ATAS_ENV_PLAN.landbankGrove) {
        if (!hitsDriveRoad(x, z, 1.8) && !ctx.isInOpenWater?.(x, z, 2.5)) {
          extraTrees.push([x, z, resolveTreeSpeciesIndex(sp), sc, 1.1, 3]);
        }
      }
      for (const [x, z, sp, sc] of DUKUH_ATAS_ENV_PLAN.canalTrees) {
        if (Math.abs(z - zRiverBkb(x)) < 16.5 && x > -510 && x < -60) continue;
        if (!hitsDriveRoad(x, z, 1.4) && !ctx.isInOpenWater?.(x, z, 2.8)) {
          extraTrees.push([x, z, resolveTreeSpeciesIndex(sp), sc, 1.1, 3]);
        }
      }
    }
  }
}
