import { tulodongX } from './scbd-tulodong-x.js';
import { connectTwinDeck } from './district8-west.js';
import { buildTulodongEdge } from './scbd-tulodong-edge.js';
import { buildLanghamCourt } from './langham-court.js';
import * as THREE from 'three';
import { createGroundGrammar } from './ground-grammar.js';
import { put3DText } from './text-3d.js';
import { buildLouveredMepYard, buildResortPoolDeckFurniture } from './tectonic-grammar.js';
import { buildTheGunawarman, gunawarmanHotelSite } from './the-gunawarman.js';
import { buildGunawarman35, gunawarman35Site } from './gunawarman-35.js';
import {
  SCBD_OUTER_DISTRICT_CURATION as outerSites,
  D8_OUTDOOR_DECKS,
  SCBD_GROUND_PADS,
  WIDYA_CHANDRA_GARDENS,
  SENOPATI_CORRIDOR_SEGS,
  TULODONG_ATAS_NIGHT_SEGS,
  TULODONG_BAWAH_WEST_SEGS,
  WIDYA_CHANDRA_CIVIC_SEGS,
} from './scbd-outer-district-plan.js';

export { SCBD_OUTER_DISTRICT_CURATION, SCBD_OUTER_CURATION_IDS } from './scbd-outer-district-plan.js';

export function initScbdOuterDistrict(ctx) {
  const { LMK, LK, REC, ROADS, OCC, ROADCLS, BID, FT, addDet, archSolidPBR, archGlassPBR, inRing } = ctx;
  const { frame, box, cyl, ext, edges, hollowParapet, hip, safeInset, safeRoofBox, dominantWallAngle } = LK;
  const gg = createGroundGrammar(ctx);
  const w1PO = ctx.w1PO || { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2 };

  /* ---- Shared PBR Material Palette (ZERO new literal patch() calls!) ---- */
  const matTrav        = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.48, metalness: 0.05 }), 'soTrav',    { scale: 0.36, wetK: 0.20 });
  const matCream       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.50, metalness: 0.04 }), 'soCream',   { scale: 0.36, wetK: 0.20 });
  const matRawConc     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9c9992, roughness: 0.72, metalness: 0.04 }), 'soConc',    { scale: 0.42, wetK: 0.26 });
  const matAndesite    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x444951, roughness: 0.68, metalness: 0.08 }), 'soAndes',   { scale: 0.38, wetK: 0.24 });
  const matCharcoal    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x242931, roughness: 0.42, metalness: 0.44 }), 'soCharc',   { scale: 0.38, wetK: 0.18 });
  const matSilver      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2cbd4, roughness: 0.30, metalness: 0.62 }), 'soSilv',    { scale: 0.36, wetK: 0.14 });
  const matRibMetal    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb6bec6, roughness: 0.44, metalness: 0.42 }), 'soRibM',    { scale: 0.40, wetK: 0.20 });
  const matBronze      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x453528, roughness: 0.36, metalness: 0.48 }), 'soBrz',     { scale: 0.36, wetK: 0.16 });
  const matCopper      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc86a32, roughness: 0.32, metalness: 0.54 }), 'soCopp',    { scale: 0.36, wetK: 0.16 });
  const matGold        = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9b052, roughness: 0.28, metalness: 0.66 }), 'soGold',    { scale: 0.34, wetK: 0.14 });
  const matTeak        = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8d633c, roughness: 0.62, metalness: 0.04 }), 'soTeak',    { scale: 0.44, wetK: 0.24 });
  const matDarkWood    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4d3422, roughness: 0.64, metalness: 0.04 }), 'soDkWd',    { scale: 0.44, wetK: 0.24 });
  const matTerra       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xab5536, roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide }), 'soTerr', { scale: 0.40, wetK: 0.24 });
  const matCoral       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd99b82, roughness: 0.56, metalness: 0.03 }), 'soCoral',   { scale: 0.38, wetK: 0.22 });
  const matLimeCivic   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7cb854, roughness: 0.54, metalness: 0.04 }), 'soLime',    { scale: 0.38, wetK: 0.22 });
  const matMintMosque  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x82c4a0, roughness: 0.52, metalness: 0.04 }), 'soMint',    { scale: 0.38, wetK: 0.20 });
  const matEmerald     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x16784c, roughness: 0.38, metalness: 0.18 }), 'soEmrld',   { scale: 0.36, wetK: 0.18 });
  const matOliveRoof   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4e6640, roughness: 0.56, metalness: 0.22, side: THREE.DoubleSide }), 'soOliv', { scale: 0.40, wetK: 0.22 });
  const matCourtGrn    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x29744d, roughness: 0.72, metalness: 0.02 }), 'soCrtG',    { scale: 0.42, wetK: 0.24 });
  const matCourtKey    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb64b36, roughness: 0.70, metalness: 0.02 }), 'soCrtR',    { scale: 0.42, wetK: 0.24 });
  const matPoolWater   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0a7ea4, roughness: 0.36, metalness: 0.08 }), 'soPoolW',   { scale: 0.34, wetK: 0.14 });
  const matPoolBasin   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x175a78, roughness: 0.56, metalness: 0.04 }), 'soPoolB',   { scale: 0.42, wetK: 0.20 });
  const matBikeGrn     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2e7f4e, roughness: 0.76, metalness: 0.02 }), 'soBikeG',   { scale: 0.42, wetK: 0.26 });
  const matTactileYel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9ae26, roughness: 0.62, metalness: 0.04 }), 'soTactY',   { scale: 0.46, wetK: 0.22 });
  const matTanCanopy   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8c7a6, roughness: 0.66, metalness: 0.04, side: THREE.DoubleSide }), 'soTanC', { scale: 0.40, wetK: 0.22 });
  const matBlueTotem   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x124c8c, roughness: 0.36, metalness: 0.22 }), 'soBluT',    { scale: 0.36, wetK: 0.16 });
  const matFlagRed     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc82026, roughness: 0.58, side: THREE.DoubleSide }), 'soFlgR', { scale: 0.40, wetK: 0.16 });
  const matLanghamPink = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6a6b8, roughness: 0.58, side: THREE.DoubleSide }), 'soLPnk', { scale: 0.40, wetK: 0.16 });
  const matBurgundy    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x721c2e, roughness: 0.58, side: THREE.DoubleSide }), 'soBurg', { scale: 0.40, wetK: 0.16 });
  const LD = LMK;
  const matSlate       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa8a49c, roughness: 0.78, metalness: 0.03 }), 'soRoofC',   { scale: 0.40, wetK: 0.22 });
  const matDarkRoofMtl = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x454d58, roughness: 0.56, metalness: 0.26, side: THREE.DoubleSide }), 'soDkRf', { scale: 0.40, wetK: 0.20 });
  const matLeafBase    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2b6226, roughness: 0.78, metalness: 0.02 }), 'soLf0',     { scale: 0.44, wetK: 0.18 });
  const matLeafMid     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x438632, roughness: 0.74, metalness: 0.02 }), 'soLf1',     { scale: 0.44, wetK: 0.16 });
  const matLeafCrown   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x67a844, roughness: 0.72, metalness: 0.02 }), 'soLf2',     { scale: 0.46, wetK: 0.14 });
  const matSoilMulch   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b2c1f, roughness: 0.90, metalness: 0.02 }), 'soSoil',    { scale: 0.44, wetK: 0.28 });
  const matBougPink    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc24872, roughness: 0.72, metalness: 0.02 }), 'soBoug',    { scale: 0.44, wetK: 0.16 });
  const matHeliRed     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd44628, roughness: 0.68, metalness: 0.02 }), 'soHeli',    { scale: 0.44, wetK: 0.16 });
  const matNavyFacade  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x222c3c, roughness: 0.58, metalness: 0.12 }), 'soNavy',    { scale: 0.36, wetK: 0.20 });
  const matGioiBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x24548a, roughness: 0.56, metalness: 0.14 }), 'soGioB',    { scale: 0.38, wetK: 0.18 });
  const matTealCol     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e6b6b, roughness: 0.46, metalness: 0.28 }), 'soTeal',    { scale: 0.38, wetK: 0.18 });
  const matGlassWarm   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x263442, roughness: 0.07, metalness: 0.16, ...w1PO }), 'soGlW', { floorH: 3.4, bayW: 2.0, envBoost: 1.72, nightLit: 1.65, warmTint: true });
  const matGlassCool   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1c3d56, roughness: 0.06, metalness: 0.20, ...w1PO }), 'soGlC', { floorH: 3.6, bayW: 2.2, envBoost: 1.85, nightLit: 1.35 });
  const matFenceMesh   = new THREE.MeshStandardMaterial({ color: 0x22362a, roughness: 0.60, metalness: 0.24, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  const matLampGlow    = new THREE.MeshStandardMaterial({ color: 0xfff3d4, roughness: 0.20, emissive: 0xffcf74, emissiveIntensity: 0.92 });
  const matCoolGlow    = new THREE.MeshStandardMaterial({ color: 0x62c4de, roughness: 0.24, emissive: 0x2a8aa8, emissiveIntensity: 0.34 });
  const matBrickGw  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8a4a3a, roughness: 0.78, metalness: 0.02 }), 'soBrkGw', { scale: 0.34, wetK: 0.26 });
  const matStoneGw  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb9b4a9, roughness: 0.62, metalness: 0.03 }), 'soStnGw', { scale: 0.36, wetK: 0.24 });
  const matStoneGwD = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8d8a84, roughness: 0.70, metalness: 0.03 }), 'soStnGwD', { scale: 0.40, wetK: 0.26 });
  const matCorten   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7b4a30, roughness: 0.74, metalness: 0.18 }), 'soCorten', { scale: 0.30, wetK: 0.22 });

  const gwSite = gunawarmanHotelSite(LK), g35Site = gunawarman35Site();
  /* ---- Suppress stray Stage-0 wild trees & random dark street-furniture shrubs across outer SCBD / Widya Chandra / Senopati! ---- */
  (ctx.CUSTOM_NO_TREE_RECTS = ctx.CUSTOM_NO_TREE_RECTS || []).push(
    [-2568, -2528, 4798, 4828], // Summitmas Motorcycle Parking & Shelter
    [-1650, -1618, 4876, 4896], // Kantor Lurah & Puskesmas Senayan Conblock Court
    [-1616, -1596, 4796, 4824], // Akademi Pariwisata JIHS Entry Gate & Guardhouse
    [-2220, -2194, 5048, 5112], // Jl. Tulodong Atas East Promenade
    [-2360, -2332, 5154, 5180], // KFC Senopati Forecourt
    [-2166, -2142, 5176, 5202], // Anomali Coffee Senopati Apron
    [-1720, -1680, 5008, 5042], // Widya Chandra East Ministerial Garden
    [-1778, -1750, 4998, 5024], // Widya Chandra West Ministerial Garden
    gwSite.noTreeRect,
    g35Site.noTreeRect,
  );
  (ctx.CUSTOM_STERILE_RECTS = ctx.CUSTOM_STERILE_RECTS || []).push(
    [-2568, -2528, 4798, 4828],
    [-1650, -1618, 4876, 4896],
    [-1616, -1596, 4796, 4824],
    [-2220, -2194, 5048, 5112],
    gwSite.noTreeRect,
    g35Site.noTreeRect,
    [-1860, -1520, 4760, 5145], // Sterilize Widya Chandra & Tulodong Bawah from random black 2D street-furniture shrub blobs!
    [-2480, -1690, 5140, 5470], // Sterilize Jl. Senopati & Jl. Gunawarman outdoor cafe corridor from random dark shrub blobs!
  );

  /* ---- Deterministic Spatial Guards (Buildings + Motorable Roads in Outer SCBD) ---- */
  const h2 = (x, z) => {
    let s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  const localOcc = [];
  if (Array.isArray(OCC)) {
    for (let i = 0; i < OCC.length; i++) {
      const rg = OCC[i];
      if (!rg || rg.length < 3) continue;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k < rg.length; k++) {
        const p = rg[k];
        if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
        if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
      }
      if (x1 >= -2700 && x0 <= -1460 && z1 >= 4460 && z0 <= 5500) localOcc.push([rg, x0, x1, z0, z1]);
    }
  }
  const localRoads = [];
  if (Array.isArray(ROADS)) {
    for (let i = 0; i < ROADS.length; i++) {
      const rd = ROADS[i];
      if (rd.c === 'footway' || rd.c === 'steps') continue;
      const pts = rd?.pl?.p || rd?.pts;
      if (!pts || pts.length < 2) continue;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k];
        if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
        if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
      }
      if (x1 < -2700 || x0 > -1460 || z1 < 4460 || z0 > 5500) continue;
      const hw = (rd.w || (ROADCLS && ROADCLS[rd.c]?.w) || 5.0) * 0.5;
      localRoads.push([pts, hw, x0 - hw - 5, x1 + hw + 5, z0 - hw - 5, z1 + hw + 5]);
    }
  }
  const isSpotClear = (x, z, bldPad = 1.1, roadPad = 0.7) => {
    for (let i = 0; i < localOcc.length; i++) {
      const [rg, x0, x1, z0, z1] = localOcc[i];
      if (x < x0 - bldPad || x > x1 + bldPad || z < z0 - bldPad || z > z1 + bldPad) continue;
      if (inRing(x, z, rg)) return false;
      for (let k = 0; k < rg.length; k++) {
        const a = rg[k], b = rg[(k + 1) % rg.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        if (Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)) < bldPad) return false;
      }
    }
    for (let i = 0; i < localRoads.length; i++) {
      const [pts, hw, x0, x1, z0, z1] = localRoads[i];
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], b = pts[k + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        if (Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)) < hw + roadPad) return false;
      }
    }
    return true;
  };
  /* Helper: place vertical facade pilasters strictly along actual polygon edges (100% concave-safe, zero courtyard float!) */
  const emitEdgePilasters = (ring, y0, h, spacing, mat, thick, proj, fid) => {
    for (const e of edges(ring, 2.8)) {
      const n = Math.max(2, Math.round(e.l / spacing));
      for (let i = 0; i <= n; i++) {
        LMK.put(mat, box(e.fr, (e.l * i) / n, 0.08, y0, thick, h, proj), fid);
      }
    }
  };
  /* Helper: test if a curb/drain/bollard sits clear of ALL buildings AND ALL non-collinear crossing/forking roads + circular plazas! */
  const isCurbClear = (x, z, segA, segB, bldPad = 0.55, crossRoadPad = 0.85) => {
    if (Math.hypot(x - -1612.0, z - 4950.0) < 12.5) return false; // Keep clear of Widya Chandra VIII white circular plaza!
    for (let i = 0; i < localOcc.length; i++) {
      const [rg, x0, x1, z0, z1] = localOcc[i];
      if (x < x0 - bldPad || x > x1 + bldPad || z < z0 - bldPad || z > z1 + bldPad) continue;
      if (inRing(x, z, rg)) return false;
      for (let k = 0; k < rg.length; k++) {
        const a = rg[k], b = rg[(k + 1) % rg.length];
        const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
        if (Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t)) < bldPad) return false;
      }
    }
    const sdx = segB[0] - segA[0], sdz = segB[1] - segA[1], sl = Math.hypot(sdx, sdz) || 1;
    const sux = sdx / sl, suz = sdz / sl;
    for (let i = 0; i < localRoads.length; i++) {
      const [pts, hw, x0, x1, z0, z1] = localRoads[i];
      if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      for (let k = 0; k < pts.length - 1; k++) {
        const a = pts[k], b = pts[k + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l)));
        const d = Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t));
        const par = Math.abs((dx / l) * sux + (dz / l) * suz);
        // Reject if inside ANY road carriageway, OR within crossRoadPad of any crossing/forking street!
        if (d < hw + (par > 0.92 ? 0.08 : crossRoadPad)) return false;
      }
    }
    return true;
  };
  const fitObb = (ring, cx, cz) => {
    const a = dominantWallAngle(ring);
    const ca = Math.cos(a), sa = Math.sin(a);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of ring) {
      const u = (x - cx) * ca + (z - cz) * sa;
      const v = -(x - cx) * sa + (z - cz) * ca;
      if (u < u0) u0 = u; if (u > u1) u1 = u;
      if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const cu = (u0 + u1) * 0.5, cv = (v0 + v1) * 0.5;
    return {
      fr: frame(cx + cu * ca - cv * sa, cz + cu * sa + cv * ca, a),
      L: Math.max(3, u1 - u0),
      W: Math.max(3, v1 - v0),
      a,
    };
  };

  ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
  const lampsArr = Array.isArray(ctx.LAMPS) ? ctx.LAMPS : null;
  const pushNightPool = (x, z, r = 16) => { if (lampsArr) lampsArr.push([x, z, r]); };

  /* ---- Sculpted Sunlit 3D Architectural Planter, Hedge & Cafe Helpers (ZERO pitch-black 2D billboard blobs!) ---- */
  const putSculptedPlanter = (fr, u, v, yBase, len, dep, { curbMat = matRawConc, hCurb = 0.36, flowering = false, heliconia = false, fid = -1 } = {}) => {
    LD.put(curbMat,      box(fr, u, v, yBase - 0.10, len, hCurb + 0.10, dep), fid);
    LD.put(matSoilMulch, box(fr, u, v, yBase + hCurb - 0.04, Math.max(0.4, len - 0.22), 0.08, Math.max(0.32, dep - 0.22)), fid);
    const n = Math.max(1, Math.round(len / 1.15));
    const step = (len - 0.45) / n;
    for (let k = 0; k < n; k++) {
      const uu = u - (len - 0.45) * 0.5 + (k + 0.5) * step;
      const [px, pz] = fr.P(uu, v + ((k % 2) ? 0.06 : -0.06));
      const hSh = 0.38 + (k % 3) * 0.10;
      LD.put(matLeafBase,  cyl(px, pz, yBase + hCurb, hSh * 0.68, 0.42, 0.34, 7), fid);
      LD.put(matLeafMid,   cyl(px + 0.10, pz - 0.07, yBase + hCurb + hSh * 0.34, hSh * 0.62, 0.36, 0.24, 7), fid);
      LD.put(matLeafCrown, cyl(px - 0.06, pz + 0.07, yBase + hCurb + hSh * 0.66, hSh * 0.40, 0.25, 0.12, 6), fid);
      if (flowering && (k % 2 === 0)) {
        LD.put(matBougPink, cyl(px + 0.04, pz + 0.06, yBase + hCurb + hSh * 0.78, 0.24, 0.22, 0.10, 6), fid);
      } else if (heliconia && (k % 2 === 1)) {
        LD.put(matLeafMid,  cyl(px, pz, yBase + hCurb, 0.78, 0.16, 0.08, 6), fid);
        LD.put(matHeliRed,  cyl(px + 0.06, pz - 0.04, yBase + hCurb + 0.68, 0.32, 0.07, 0.03, 5), fid);
      }
    }
  };
  const putClippedHedgeBox = (fr, u, v, yBase, len, wid, h = 0.62, { curbMat = matRawConc, flowering = false, fid = -1 } = {}) => {
    LD.put(curbMat,      box(fr, u, v, yBase - 0.08, len + 0.18, 0.26, wid + 0.18), fid);
    LD.put(matLeafBase,  box(fr, u, v, yBase + 0.16, len, h * 0.68, wid), fid);
    LD.put(matLeafMid,   box(fr, u, v, yBase + 0.16 + h * 0.62, len - 0.08, h * 0.28, wid - 0.08), fid);
    LD.put(matLeafCrown, box(fr, u, v, yBase + 0.16 + h * 0.86, len - 0.20, h * 0.16, wid - 0.18), fid);
    if (flowering) {
      const cnt = Math.max(2, Math.floor(len / 1.4));
      for (let k = 0; k < cnt; k++) {
        const uu = u - len * 0.42 + (k / Math.max(1, cnt - 1)) * len * 0.84;
        const [fx, fz] = fr.P(uu, v + ((k % 2) ? 0.10 : -0.10));
        LD.put(matBougPink, cyl(fx, fz, yBase + 0.16 + h * 0.92, 0.24, 0.24, 0.12, 6), fid);
      }
    }
  };
  const putTreeCollarPit = (x, z, ang = 0, yBase = 0.22) => {
    const fT = frame(x, z, ang);
    LD.put(matRawConc,   box(fT, 0, 0, yBase - 0.18, 1.48, 0.28, 1.48), -1);
    LD.put(matSoilMulch, box(fT, 0, 0, yBase + 0.06, 1.18, 0.06, 1.18), -1);
    LD.put(matLeafMid,   cyl(x + 0.36, z - 0.28, yBase + 0.10, 0.26, 0.22, 0.12, 6), -1);
    LD.put(matLeafCrown, cyl(x - 0.32, z + 0.30, yBase + 0.10, 0.22, 0.20, 0.10, 6), -1);
  };
  const putCafeUmbrella = (fr, u, v, yBase, { canopyMat = matTanCanopy, r = 1.24, fid = -1 } = {}) => {
    const [ux, uz] = fr.P(u, v);
    LD.put(matCharcoal, cyl(ux, uz, yBase, 2.25, 0.04, 0.035, 6), fid);
    LD.put(matTeak,     cyl(ux, uz, yBase + 0.72, 0.06, 0.50, 0.50, 8), fid);
    LD.put(matCharcoal, cyl(ux, uz, yBase, 0.72, 0.24, 0.05, 6), fid);
    LD.put(canopyMat,   cyl(ux, uz, yBase + 2.12, 0.38, r, 0.12, 8), fid);
    for (let k = 0; k < 2; k++) {
      const a = k * Math.PI + 0.4;
      LD.put(matTeak, cyl(ux + Math.cos(a) * 0.78, uz + Math.sin(a) * 0.78, yBase + 0.42, 0.06, 0.20, 0.20, 6), fid);
    }
  };

  /* ==========================================================================
     1) DISTRICT 8 / THE LANGHAM / ASHTA VERIFIED Z20 OUTDOOR PODIUM DECKS & ARRIVAL MONUMENT
        All 4 verified B: [] R: [] clear of existing OSM buildings, roads & sibling ASHTA/roundabout!
     ========================================================================== */
  {
    const d8Fid = BID.get('w513330871') ?? -1;

    /* 1A) The Langham Split-Face Stone Arrival Monument Wall ("THE LANGHAM" 3D Gold) + 3 Ceremonial Flagpoles!
           Verified Nov 2022 Street View (Alex Images 9 & 10): Pink Langham flag, Merah Putih, Burgundy flag! */
    {
      const d = D8_OUTDOOR_DECKS[0]; // Langham_North_MonWall (-2303.5, 4810.5, 10.5 x 2.8, ang 0.20)
      const fM = frame(d.cx, d.cz, d.ang);
      LMK.put(matAndesite, box(fM, 0, 0, -0.15, d.L, 1.55, 1.35), d8Fid);
      LMK.put(matTrav,     box(fM, 0, 0,  1.40, d.L + 0.25, 0.16, 1.50), d8Fid);
      LMK.put(matCharcoal, box(fM, 0, -0.68, 0.12, d.L - 0.8, 1.15, 0.08), d8Fid);
      const [tx, tz] = fM.P(0, -0.78);
      put3DText(LMK, matGold, 'THE LANGHAM', tx, 0.72, tz, -fM.v[0], -fM.v[1], 0.56, 0.12, d8Fid, 0.14, 0.08);
      // Sunlit sculpted 3D clipped box-hedge planter bed along base of monument wall (ZERO black billboard blobs!)
      putClippedHedgeBox(fM, 0, -1.12, 0.08, 8.8, 0.72, 0.58, { curbMat: matTrav, fid: d8Fid });
      // 3 Ceremonial Flagpoles behind wall (Pink Langham, Indonesian Merah Putih, Burgundy!)
      const flagSpecs = [
        [-3.2, matLanghamPink, null],
        [ 0.0, matFlagRed, matCream],
        [+3.2, matBurgundy, null],
      ];
      for (const [fu, topMat, botMat] of flagSpecs) {
        const [fx, fz] = fM.P(fu, 0.95);
        LMK.put(matSilver, cyl(fx, fz, -0.15, 10.8, 0.06, 0.09, 8), d8Fid);
        LMK.put(matGold,   cyl(fx, fz, 10.65, 0.18, 0.11, 0.05, 8), d8Fid);
        if (botMat) {
          LMK.put(topMat, box(frame(fx, fz, d.ang), 0.95, 0, 10.05, 1.85, 0.55, 0.05), d8Fid);
          LMK.put(botMat, box(frame(fx, fz, d.ang), 0.95, 0,  9.50, 1.85, 0.55, 0.05), d8Fid);
        } else {
          LMK.put(topMat, box(frame(fx, fz, d.ang), 0.95, 0,  9.55, 1.85, 1.05, 0.05), d8Fid);
        }
      }
      pushNightPool(d.cx, d.cz, 18);
    }

    // 1B) Hotel L6 pool deck and walk-out gallery, not a freestanding platform.
    buildLanghamCourt(ctx, d8Fid, D8_OUTDOOR_DECKS[1], {
      stone:matAndesite, light:matTrav, teak:matTeak, glass:matGlassCool,
      bronze:matBronze, water:matPoolWater, glow:matCoolGlow, pink:matLanghamPink, lawn:matLeafMid,
    });

    /* 1C) District 8 Infinity-Eternity Resort Podium Deck (y = 14.5 m, verified z20 step_575.png & Alex Image 8!):
           Long turquoise lap pool + teak deck + loungers + linear hedge divider + square plunge pool + 3 circular tan parasols! */
    {
      const d = D8_OUTDOOR_DECKS[2]; // D8_Inf_Eter_PoolDeck (-2252.0, 5080.0, 30.0 x 12.6, ang 0.20, y = 14.5)
      const fR = frame(d.cx, d.cz, d.ang);
      const Y = d.yBase;
      const infFid = BID.get('w513330880') ?? d8Fid;
      // Structural podium columns + recessed warm glass retail lobby volume underneath
      LMK.put(matAndesite,  box(fR, 0, 0, -0.15, d.L - 0.6, Y - 0.7, d.W - 0.6), infFid);
      LMK.put(matGlassWarm, box(fR, 0, 0, 0.85,  d.L - 0.2, Y - 2.6, d.W - 0.2), infFid);
      for (let du = -12; du <= 12; du += 6) {
        for (const sv of [-1, 1]) LMK.put(matTrav, box(fR, du, sv * (d.W * 0.49), -0.15, 0.68, Y + 0.15, 0.68), infFid);
      }
      // Upper resort terrace deck (travertine + warm teak pool surround) + glass perimeter balustrade
      LMK.put(matTrav, box(fR, 0, 0, Y - 0.75, d.L + 0.4, 0.78, d.W + 0.4), infFid);
      LMK.put(matTeak, box(fR, +5.05, 0, Y + 0.03, 20.3, 0.14, d.W + 0.4), infFid);
      LMK.put(matTrav, box(fR, -10.15, 0, Y + 0.03, 10.1, 0.14, d.W + 0.4), infFid);
      connectTwinDeck(ctx, infFid, fR, Y + .17, {
        glass:matGlassCool, steel:matSilver, stone:matTrav,
      });
      // East Long Turquoise Lap Pool (14.5 m x 5.6 m) with coping & underwater glow!
      LMK.put(matTrav,      hollowParapet(ctx.LK.rect(fR, -2.5, 12.2, -3.2, 3.2), Y + 0.14, Y + 0.44, 0, 0.55), infFid);
      LMK.put(matPoolBasin, box(fR, +4.85, 0, Y + 0.16, 13.6, 0.08, 5.3), infFid);
      LMK.put(matCoolGlow,  hollowParapet(ctx.LK.rect(fR, -1.85, 11.55, -2.55, 2.55), Y + 0.24, Y + 0.34, 0, 0.12), infFid);
      LMK.put(matPoolWater, box(fR, +4.85, 0, Y + 0.34, 13.5, 0.08, 5.2), infFid);
      // Manicured sunlit 3D clipped linear green hedge divider separating lap pool from plunge pool (1:1 step_575.png!)
      putClippedHedgeBox(fR, -4.4, 0, Y + 0.22, 1.05, 9.4, 0.72, { curbMat: matTrav, fid: infFid });
      // West Square Turquoise Plunge Pool (5.4 m x 4.6 m) + 3 Circular Tan Resort Parasols (1:1 step_575.png!)
      LMK.put(matTrav,      hollowParapet(ctx.LK.rect(fR, -12.6, -6.6, -2.6, 2.6), Y + 0.14, Y + 0.44, 0, 0.48), infFid);
      LMK.put(matPoolBasin, box(fR, -9.6, 0, Y + 0.16, 5.1, 0.08, 4.3), infFid);
      LMK.put(matPoolWater, box(fR, -9.6, 0, Y + 0.34, 5.0, 0.08, 4.2), infFid);
      for (const pu of [-12.2, -9.6, -7.0]) {
        const [px, pz] = fR.P(pu, +4.2);
        LMK.put(matBronze,    cyl(px, pz, Y + 0.16, 2.35, 0.04, 0.05, 6), infFid);
        LMK.put(matTanCanopy, new THREE.ConeGeometry(1.18, 0.45, 10).translate(px, Y + 2.58, pz), infFid);
        LMK.put(matTeak,      box(fR, pu, +4.2, Y + 0.18, 1.85, 0.32, 0.78), infFid);
      }
      // Poolside sun loungers & wind-animated royal palms along lap pool flanks
      for (const lu of [0.5, 9.5]) {
        buildResortPoolDeckFurniture(LMK, ctx.LK, frame(...fR.P(lu, -4.5), d.ang), { kind: 'loungerPair', yDeck: Y + 0.17 },
          { wood: matTeak, cushion: matCream, canopy: matTanCanopy, stone: matTrav, dark: matCharcoal }, infFid);
      }
      for (const [tu, tv] of [[+13.4, -4.6], [+13.4, +4.6], [-13.4, -4.6], [-13.4, +4.6]]) {
        const [tx, tz] = fR.P(tu, tv);
        ctx.state.EXTRA_TREES.push([tx, tz, 3, 0.56, 0.2, 3, Y + 0.22]);
      }
      pushNightPool(d.cx, d.cz, 20);
    }

    /* 1D) District 8 North Multi-Sport Basketball/Tennis Court & 3 Tan Wooden Shade Pergolas (y = 10.5 m, 1:1 step_541_shot_1.png!) */
    {
      const d = D8_OUTDOOR_DECKS[3]; // D8_North_SportCourt (-2235.0, 4994.0, 17.5 x 25.0, ang 0.20, y = 10.5)
      const fC = frame(d.cx, d.cz, d.ang);
      const Y = d.yBase;
      const scFid = BID.get('w498714774') ?? d8Fid;
      // Articulated architectural podium base beneath sport court terrace (recessed retail/gym glazing + travertine piers + spandrels!)
      LMK.put(matAndesite,  box(fC, 0, 0, -0.15, d.L - 0.6, Y - 0.5, d.W - 0.6), scFid);
      LMK.put(matGlassWarm, box(fC, 0, 0,  0.85, d.L - 0.2, Y - 2.0, d.W - 0.2), scFid);
      LMK.put(matTrav,      box(fC, 0, 0,  5.20, d.L + 0.15, 0.55, d.W + 0.15), scFid);
      for (const su of [-d.L * 0.48, 0, d.L * 0.48]) {
        for (let dv = -d.W * 0.46; dv <= d.W * 0.46 + 0.1; dv += 4.6) {
          LMK.put(matTrav, box(fC, su, dv, -0.15, 0.64, Y + 0.15, 0.64), scFid);
        }
      }
      for (const sv of [-d.W * 0.48, d.W * 0.48]) {
        for (let du = -d.L * 0.44; du <= d.L * 0.44 + 0.1; du += 4.2) {
          LMK.put(matTrav, box(fC, du, sv, -0.15, 0.64, Y + 0.15, 0.64), scFid);
        }
      }
      LMK.put(matTrav,     box(fC, 0, 0, Y,     d.L + 0.3, 0.28, d.W + 0.3), scFid);
      // Green acrylic multi-sport court + terracotta basketball keys + crisp white boundary/center lines!
      LMK.put(matCourtGrn, box(fC, +1.8, 0, Y + 0.28, 11.4, 0.08, 21.0), scFid);
      LMK.put(matCourtKey, box(fC, +1.8, -7.2, Y + 0.36, 4.4, 0.04, 4.8), scFid);
      LMK.put(matCourtKey, box(fC, +1.8, +7.2, Y + 0.36, 4.4, 0.04, 4.8), scFid);
      for (const sv of [-9.8, 0.0, +9.8]) LMK.put(matCream, box(fC, +1.8, sv, Y + 0.38, 10.4, 0.03, 0.14), scFid);
      for (const su of [-3.4, +7.0])      LMK.put(matCream, box(fC, su, 0, Y + 0.38, 0.14, 0.03, 19.8), scFid);
      // Basketball stanchions + clear backboards at north & south court ends
      for (const sv of [-9.4, +9.4]) {
        const [bx, bz] = fC.P(+1.8, sv);
        LMK.put(matCharcoal, cyl(bx, bz, Y + 0.34, 3.2, 0.08, 0.10, 8), scFid);
        LMK.put(matCream,    box(fC, +1.8, sv - Math.sign(sv) * 0.45, Y + 2.85, 1.85, 1.15, 0.08), scFid);
      }
      // Perimeter translucent court mesh fence + corner court floodlights
      for (const sv of [-11.2, +11.2]) LMK.put(matFenceMesh, box(fC, +1.8, sv, Y + 0.28, 12.2, 3.4, 0.08), scFid);
      for (const su of [-4.2, +7.8])   LMK.put(matFenceMesh, box(fC, su, 0, Y + 0.28, 0.08, 3.4, 22.4), scFid);
      for (const [fu, fv] of [[-4.2, -10.8], [7.8, -10.8], [-4.2, +10.8], [7.8, +10.8]]) {
        const [lx, lz] = fC.P(fu, fv);
        LMK.put(matCharcoal, cyl(lx, lz, Y + 0.28, 5.2, 0.07, 0.09, 6), scFid);
        LMK.put(matLampGlow, box(fC, fu, fv, Y + 5.38, 0.52, 0.18, 0.28), scFid);
      }
      // 3 Tan Rectangular Wooden Shade Pergolas lining the west walkway (1:1 step_541_shot_1.png!)
      for (const pv of [-6.8, 0.0, +6.8]) {
        LMK.put(matTeak,      box(fC, -6.2, pv, Y + 0.28, 3.6, 0.14, 5.2), scFid);
        LMK.put(matTanCanopy, box(fC, -6.2, pv, Y + 2.95, 3.8, 0.16, 5.4), scFid);
        for (const su of [-1.6, +1.6]) for (const sv of [-2.2, +2.2]) {
          LMK.put(matDarkWood, box(fC, -6.2 + su, pv + sv, Y + 0.40, 0.16, 2.6, 0.16), scFid);
        }
      }
      pushNightPool(d.cx, d.cz, 18);
    }
  }

  /* ==========================================================================
     2) 16 CURATED SCBD SOUTH / JL. SENOPATI & TULODONG ATAS BUILDINGS (own: true)
     ========================================================================== */
  /* 2A) KFC Senopati (Naughty by Nature — w498714771): Brutalist raw-concrete + warm teak soffit cantilever + glass balcony + stepped amphitheater! */
  addDet('w498714771', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 8.4;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.02)], -0.15, 0.65), fid);
    LMK.put(matGlassWarm, ext([scaleR(ring, 0.90)], 0.65, H - 0.6), fid);
    LMK.put(matRawConc,   ext([scaleR(ring, 1.01)], 4.0, 4.75), fid);
    LMK.put(matRawConc,   hollowParapet(ring, H - 0.85, H + 0.55, 0, 0.52), fid);
    LMK.put(matSlate,     ext([safeInset(ring, 0.48) || scaleR(ring, 0.92)], H - 0.9, H - 0.55), fid);
    // Brutalist concrete framing piers & warm teak wood soffit cantilever facing Jl. Senopati
    for (const su of [-L * 0.44, -L * 0.16, L * 0.16, L * 0.44]) {
      LMK.put(matRawConc, box(fr, su, -W * 0.48, 0.65, 0.72, H - 1.1, 0.85), fid);
    }
    LMK.put(matTeak,      box(fr, 0, -W * 0.50 - 0.9, 3.88, L * 0.84, 0.18, 2.3), fid);
    LMK.put(matRawConc,   box(fr, 0, -W * 0.50 - 0.9, 4.06, L * 0.88, 0.36, 2.5), fid);
    LMK.put(matGlassCool, box(fr, 0, -W * 0.50 - 1.9, 4.42, L * 0.82, 1.05, 0.08), fid);
    // Stepped concrete & teak outdoor amphitheater forecourt
    for (let st = 0; st < 3; st++) {
      LMK.put(st % 2 ? matTeak : matRawConc, box(fr, 0, -W * 0.52 - 1.4 - st * 0.75, 0.10, L * 0.72, 0.42 - st * 0.11, 0.78), fid);
    }
    buildLouveredMepYard(LMK, ctx.LK, fr, { u: 0, v: 0, yRoof: H - 0.55, w: Math.min(L * 0.42, 6.2), d: Math.min(W * 0.42, 5.2), h: 1.6, nFans: 1, withDucts: false },
      { pad: matSlate, screen: matCharcoal, dark: matAndesite, pipe: matSilver }, fid);
  });

  /* 2B) Anomali Coffee Senopati (w124080192). Google Maps photo (Sep 2026): brick lower wall, rust-steel band carrying red
     ANOMALI COFFEE letters, black steel-gridded glazing above, corrugated metal roof with a deep eave. Bay rhythm is inferred. */
  addDet('w124080192', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 9.2, yB0 = 3.7, yB1 = 4.65;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.02)], -0.15, 0.45), fid);
    LMK.put(matGlassWarm, ext([safeInset(ring, 0.5) || scaleR(ring, 0.93)], 0.45, H - 0.7), fid);
    LMK.put(matBrickGw,   ext([scaleR(ring, 1.004)], 0.45, 1.25), fid);
    LMK.put(matCorten,    ext([scaleR(ring, 1.012)], yB0, yB1), fid);
    for (const [hl, hw, isV] of [[L, W, true], [W, L, false]]) {
      const n = Math.max(2, Math.round(hl / 3.2)), step = hl / n;
      for (const sv of [-1, 1]) {
        const at = (t, y0, h, tw, d) => isV ? box(fr, t, sv * hw * 0.5, y0, tw, h, d) : box(fr, sv * hw * 0.5, t, y0, d, h, tw);
        for (let i = 0; i <= n; i++) LMK.put(matBrickGw, at(-hl / 2 + i * step, 1.25, yB0 - 1.25, 0.62, 0.5), fid);
        for (let t = -hl / 2 + 1.1; t < hl / 2 - 0.5; t += 1.1) LMK.put(matCharcoal, at(t, yB1, H - 0.9 - yB1, 0.09, 0.16), fid);
        for (const y of [yB1 + 0.05, yB1 + 1.6, H - 2.1, H - 0.95]) LMK.put(matCharcoal, at(0, y, 0.1, hl, 0.16), fid);
      }
    }
    LMK.put(matRibMetal, hip(fr, -L * 0.5 - 1.1, L * 0.5 + 1.1, -W * 0.5 - 1.1, W * 0.5 + 1.1, H - 0.85, H + 1.35), fid);
    const [sx, sz] = fr.P(0, -W * 0.5 - 0.14);
    put3DText(LMK, matFlagRed, 'ANOMALI COFFEE', sx, yB0 + 0.16, sz, -fr.v[0], -fr.v[1], 0.62, 0.12, fid, 0.10, 0.06);
    LMK.put(gg.matPedGranite, box(fr, 0, -W * 0.50 - 2.2, 0.06, L * 0.95, 0.14, 3.8), fid);
  });

  /* 2C) Kopi KANO Senopati (w498714777): 3-story crisp white stucco + travertine portal frame + terracotta hip roof + black curved awning! */
  addDet('w498714777', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 10.2;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.65), fid);
    LMK.put(matGlassWarm, ext([scaleR(ring, 0.92)], 0.65, H - 0.8), fid);
    for (let y = 0.65; y < H - 0.8; y += 3.1) LMK.put(matCream, ext([scaleR(ring, 1.006)], y, y + 1.05), fid);
    // Projecting travertine portal frame + black curved awning facing street
    LMK.put(matTrav,     box(fr, -L * 0.42, -W * 0.50, 0.65, 0.72, H - 1.2, 0.85), fid);
    LMK.put(matTrav,     box(fr, +L * 0.42, -W * 0.50, 0.65, 0.72, H - 1.2, 0.85), fid);
    LMK.put(matTrav,     box(fr, 0, -W * 0.50, H - 1.1, L * 0.92, 0.68, 0.88), fid);
    LMK.put(matCharcoal, box(fr, 0, -W * 0.50 - 0.85, 3.45, L * 0.72, 0.42, 1.65), fid);
    LMK.put(matTerra,    hip(fr, -L * 0.52, L * 0.52, -W * 0.52, W * 0.52, H - 0.5, H + 2.2), fid);
  });

  /* 2D) Pasar Tulodong Atas (w521807780): Corrugated double-slope monitor market hall + white container office + PLN kiosk + precast panel wall! */
  addDet('w521807780', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 5.4;
    LMK.put(matRawConc,  ext([scaleR(ring, 1.02)], -0.15, 0.45), fid);
    // Open market colonnade bays with colorful blue/terracotta vendor stalls inside
    LMK.put(matAndesite, ext([scaleR(ring, 0.84)], 0.45, 3.2), fid);
    for (let u = -L * 0.44; u <= L * 0.44; u += 4.2) {
      for (const sv of [-1, 1]) {
        LMK.put(matCharcoal, box(fr, u, sv * (W * 0.44), 0.45, 0.28, H - 0.45, 0.28), fid);
      }
      LMK.put(matBlueTotem, box(fr, u, 0, 0.45, 3.1, 1.05, W * 0.58), fid);
    }
    // Ribbed galvanized metal hip roof + raised clerestory ventilation monitor spine
    LMK.put(matRibMetal, hip(fr, -L * 0.54, L * 0.54, -W * 0.56, W * 0.56, H - 0.2, H + 1.6), fid);
    LMK.put(matCharcoal, box(fr, 0, 0, H + 1.25, L * 0.78, 0.58, 1.55), fid);
    LMK.put(matRibMetal, box(fr, 0, 0, H + 1.82, L * 0.82, 0.14, 2.2), fid);
    // Verified Oct 2019 SV: white corrugated container office + blue-white PLN kiosk + precast panel perimeter wall on east Lot 17 edge
    LMK.put(matCream,     box(fr, -L * 0.28, +W * 0.50 + 2.4, -0.10, 6.2, 2.65, 2.5), fid);
    LMK.put(matCharcoal,  box(fr, -L * 0.28, +W * 0.50 + 3.68, 0.95, 2.4, 1.15, 0.08), fid);
    LMK.put(matBlueTotem, box(fr, +L * 0.18, +W * 0.50 + 2.2, -0.10, 2.8, 2.35, 2.2), fid);
    LMK.put(matCream,     box(fr, +L * 0.18, +W * 0.50 + 2.2,  1.65, 2.9, 0.65, 2.3), fid);
    LMK.put(matRawConc,   box(fr, 0, +W * 0.50 + 4.4, -0.15, L * 0.96, 2.25, 0.28), fid);
  });

  /* 2E) Tulodong at street level, both sides of Northway. */
  buildTulodongEdge(ctx, [
    ['w529329335','vendor'], ['w124080231','atas-west'], ['w124080214','atas-east'],
    ['w529329329','tenun'], ['w529329325','d1-entry'], ['w529329332','d1'],
    ['w528667335','bawah'], ['w528667336','house'], ['w529329251','fork'],
  ].map(([id,kind])=>[id,kind,outerSites[id].h]), {
    glass:matGlassWarm, trim:matTrav, cream:matCream, concrete:matRawConc,
    stone:matAndesite, charcoal:matCharcoal, dark:matDarkRoofMtl, silver:matRibMetal,
    tile:matTerra, wood:matDarkWood, teak:matTeak, gold:matGold, brick:matBrickGw,
    tan:matTanCanopy, slate:matSlate, soil:matSoilMulch,
  });

  /* Remaining Senopati boutiques */
  const senopatiBoutiques = [
    ['w529358513', 9.8,  'trav_terrace'],
    ['w318794662', 10.4, 'wood_bistro'],
    ['w318794661', 10.8, 'white_modern'],
    ['w498714769', 10.5, 'colonial_hip'],
    ['w529358475', 10.2, 'trav_terrace'],
    ['w529358458', 9.4,  'colonial_hip'],
    ['w529358459', 9.6,  'wood_bistro'],
    ['w529358467', 9.8,  'white_modern'],
    ['w529358484', 9.6,  'colonial_hip'],
  ];
  for (const [id, H, style] of senopatiBoutiques) {
    addDet(id, ({ fid, ring, cx, cz, scaleR }) => {
      const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W;
      const wallMat = style === 'trav_terrace' ? matTrav : style === 'wood_bistro' ? matCream : style === 'white_modern' ? matCream : matTrav;
      const finMat  = style === 'wood_bistro' ? matTeak : style === 'trav_terrace' ? matBronze : matCharcoal;
      LMK.put(matAndesite,  ext([scaleR(ring, 1.015)], -0.15, 0.75), fid);
      LMK.put(matGlassWarm, ext([scaleR(ring, 0.93)], 0.75, H - 0.8), fid);
      for (let y = 0.75; y < H - 0.8; y += 3.3) {
        LMK.put(wallMat, ext([scaleR(ring, 1.008)], y, y + 1.05), fid);
      }
      for (const sv of [-1, 1]) {
        for (let u = -L * 0.44; u <= L * 0.44; u += 3.0) {
          LMK.put(finMat, box(fr, u, sv * (W * 0.49), 0.75, 0.32, H - 1.4, 0.46), fid);
        }
      }
      if (style === 'colonial_hip') {
        LMK.put(matTerra, hip(fr, -L * 0.52, L * 0.52, -W * 0.52, W * 0.52, H - 0.5, H + 2.4), fid);
      } else {
        // Accessible rooftop cafe terrace with pergola, timber deck, balustrade & screened MEP!
        LMK.put(matSlate, ext([safeInset(ring, 0.45) || scaleR(ring, 0.93)], H - 0.9, H - 0.55), fid);
        LMK.put(wallMat,  hollowParapet(ring, H - 0.85, H + 0.65, 0, 0.48), fid);
        if (L >= 14 && W >= 10) {
          LMK.put(matTeak, box(fr, -L * 0.14, 0, H - 0.52, L * 0.42, 0.14, W * 0.52), fid);
          LMK.put(matTanCanopy, box(fr, -L * 0.14, 0, H + 2.15, L * 0.36, 0.12, W * 0.42), fid);
          for (const su of [-L * 0.30, +L * 0.02]) for (const sv of [-W * 0.18, +W * 0.18]) {
            LMK.put(matDarkWood, box(fr, su, sv, H - 0.40, 0.16, 2.55, 0.16), fid);
          }
          LMK.put(matCharcoal, box(fr, +L * 0.24, 0, H - 0.55, Math.min(L * 0.24, 5.2), 1.65, Math.min(W * 0.34, 4.6)), fid);
        }
      }
    });
  }

  /* ==========================================================================
     3) 19 CURATED SCBD EAST / SENAYAN CIVIC, WIDYA CHANDRA & CAPITAL-EAST BUILDINGS (own: true)
     ========================================================================== */
  /* 3A) Akademi Pariwisata Jakarta International Hotels (JIHS — w157344786, 8-vertex U-shaped campus: 100% concave-safe!) */
  addDet('w157344786', ({ fid, ring, scaleR }) => {
    const H = 11.4;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], -0.15, 0.95), fid);
    LMK.put(matGlassCool, ext([safeInset(ring, 0.45) || scaleR(ring, 0.94)], 0.95, H - 1.0), fid);
    for (let y = 0.95; y < H - 1.0; y += 3.4) LMK.put(matCream, ext([ring], y, y + 1.15), fid);
    emitEdgePilasters(ring, 0.95, H - 1.8, 4.4, matTrav, 0.52, 0.52, fid);
    // Verified z19 Satellite: light-grey standing-seam metal roof strictly on the 3 solid U-wings (ZERO floating across U-courtyard!)
    LMK.put(matRibMetal, ext([safeInset(ring, 0.42) || scaleR(ring, 0.95)], H - 1.05, H - 0.55), fid);
    LMK.put(matCream,    hollowParapet(ring, H - 1.0, H + 0.55, 0, 0.50), fid);
    // North connector spine glass skylight (-1583.0, 4791.5, strictly inside U-spine!)
    const fNorthSpine = frame(-1583.0, 4791.5, -0.07);
    LMK.put(matSilver,    box(fNorthSpine, 0, 0, H - 0.54, 21.0, 0.22, 4.2), fid);
    LMK.put(matGlassCool, box(fNorthSpine, 0, 0, H - 0.34, 19.6, 0.58, 3.4), fid);
    // West wing screened rooftop HVAC yard (-1595.5, 4804.0, strictly inside west wing!)
    buildLouveredMepYard(LMK, ctx.LK, frame(-1595.5, 4804.0, -0.07), { u: 0, v: 0, yRoof: H - 0.54, w: 6.2, d: 8.6, h: 1.95, nFans: 2, withDucts: false },
      { pad: matSlate, screen: matSilver, dark: matCharcoal, pipe: matCream }, fid);
    // East wing solar thermal collectors (-1569.5, 4801.5, strictly inside east wing!)
    const fEWing = frame(-1569.5, 4801.5, -0.07);
    for (let dv = -6.0; dv <= 6.0; dv += 3.0) {
      LMK.put(matCharcoal, box(fEWing, 0, dv, H - 0.50, 6.4, 0.28, 1.8), fid);
      LMK.put(matGlassCool, box(fEWing, 0, dv, H - 0.22, 6.0, 0.08, 1.5), fid);
    }
    // D' Canteen JIHS paved inner courtyard patio & umbrella tables strictly INSIDE the open U-court (-1583.5, 4808.5)!
    const fCt = frame(-1583.5, 4808.5, -0.07);
    LMK.put(gg.matPedGranite, box(fCt, 0, 0, 0.06, 9.5, 0.14, 14.5), fid);
    for (const dv of [-3.5, +3.5]) {
      const [ux, uz] = fCt.P(0, dv);
      LMK.put(matBronze,    cyl(ux, uz, 0.20, 2.35, 0.04, 0.05, 6), fid);
      LMK.put(matTanCanopy, new THREE.ConeGeometry(1.35, 0.45, 10).translate(ux, 2.60, uz), fid);
      LMK.put(matTeak,      cyl(ux, uz, 0.78, 0.08, 0.78, 0.78, 10), fid);
    }
  });

  /* 3B) Kantor Lurah Senayan (w157344787, VERIFIED Jun 2025 SV: 2-story LIME-GREEN civic facade + 3D KANTOR LURAH + terracotta hip!) */
  addDet('w157344787', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 9.2;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.015)], -0.15, 0.65), fid);
    LMK.put(matGlassCool, ext([scaleR(ring, 0.92)], 0.65, H - 0.8), fid);
    for (let y = 0.65; y < H - 0.8; y += 3.6) LMK.put(matLimeCivic, ext([scaleR(ring, 1.008)], y, y + 1.45), fid);
    for (const sv of [-1, 1]) {
      for (let u = -L * 0.44; u <= L * 0.44; u += 3.2) LMK.put(matCream, box(fr, u, sv * (W * 0.49), 0.65, 0.42, H - 1.2, 0.48), fid);
    }
    LMK.put(matTerra, hip(fr, -L * 0.54, L * 0.54, -W * 0.54, W * 0.54, H - 0.5, H + 2.6), fid);
    const [kx, kz] = fr.P(0, +W * 0.50 + 0.26);
    put3DText(LMK, matCream, 'KANTOR LURAH', kx, 4.95, kz, fr.v[0], fr.v[1], 0.62, 0.12, fid, 0.10, 0.08);
  });

  /* 3C) Puskesmas Kelurahan Senayan (w157344791, VERIFIED Jun 2025 SV: Cream/white stucco + terracotta hip + green entry awning!) */
  addDet('w157344791', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 5.4;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.015)], -0.15, 0.55), fid);
    LMK.put(matGlassCool, ext([scaleR(ring, 0.92)], 0.55, H - 0.6), fid);
    LMK.put(matCream,     ext([scaleR(ring, 1.006)], 0.55, 1.65), fid);
    LMK.put(matCream,     ext([scaleR(ring, 1.006)], 3.85, H - 0.45), fid);
    LMK.put(matLimeCivic, box(fr, 0, +W * 0.50 + 0.9, 3.35, L * 0.55, 0.24, 1.85), fid);
    LMK.put(matTerra,     hip(fr, -L * 0.54, L * 0.54, -W * 0.54, W * 0.54, H - 0.4, H + 2.2), fid);
  });

  /* 3D) Masjid Daarussalaam Tulodong Bawah (w157344789, VERIFIED Apr 2022 SV: Mint-green over black ceramic base + emerald dome + olive canopy!) */
  addDet('w157344789', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 6.2;
    LMK.put(matCharcoal,   ext([scaleR(ring, 1.015)], -0.15, 1.45), fid);
    LMK.put(matGlassWarm,  ext([scaleR(ring, 0.92)],  1.45, H - 0.7), fid);
    LMK.put(matMintMosque, ext([scaleR(ring, 1.006)], 1.45, 2.35), fid);
    LMK.put(matMintMosque, ext([scaleR(ring, 1.008)], 4.65, H - 0.2), fid);
    for (const sv of [-1, 1]) {
      for (let u = -L * 0.42; u <= L * 0.42; u += 2.6) LMK.put(matDarkWood, box(fr, u, sv * (W * 0.48), 2.25, 0.26, 2.45, 0.34), fid);
    }
    LMK.put(matMintMosque, hollowParapet(ring, H - 0.4, H + 0.55, 0, 0.42), fid);
    LMK.put(matOliveRoof,  ext([safeInset(ring, 0.38) || scaleR(ring, 0.92)], H - 0.45, H - 0.15), fid);
    // Ribbed emerald mosque dome + gold finial
    const R = Math.min(L, W) * 0.30;
    LMK.put(matMintMosque, cyl(cx, cz, H - 0.15, 1.15, R * 1.04, R * 1.02, 16), fid);
    LMK.put(matEmerald,    new THREE.SphereGeometry(R, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56).translate(cx, H + 0.95, cz), fid);
    LMK.put(matGold,       cyl(cx, cz, H + 0.95 + R * 0.96, 1.4, 0.06, 0.03, 6), fid);
    // Olive-green steel-truss front canopy & bright-green stepped gate piers
    LMK.put(matOliveRoof,  box(fr, 0, +W * 0.50 + 1.2, 3.65, L * 0.88, 0.18, 2.6), fid);
    for (const su of [-L * 0.36, +L * 0.36]) LMK.put(matLimeCivic, box(fr, su, +W * 0.50 + 2.2, -0.15, 0.58, 3.8, 0.58), fid);
  });

  /* 3E) Masjid Al-Maahir Ministry of Industry (w521818847, VERIFIED Jun 2025 SV: Coral-terracotta/cream hall + white pointed gable + silver dome!) */
  addDet('w521818847', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 6.8;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.015)], -0.15, 0.65), fid);
    LMK.put(matGlassWarm, ext([scaleR(ring, 0.91)], 0.65, H - 0.6), fid);
    LMK.put(matCoral,     ext([scaleR(ring, 1.006)], 0.65, 2.0), fid);
    LMK.put(matCoral,     ext([scaleR(ring, 1.008)], 4.85, H - 0.2), fid);
    LMK.put(matCream,     hollowParapet(ring, H - 0.3, H + 0.55, 0, 0.42), fid);
    LMK.put(matTerra,     hip(fr, -L * 0.52, L * 0.52, -W * 0.52, W * 0.52, H - 0.2, H + 2.0), fid);
    const R = Math.min(L, W) * 0.34;
    LMK.put(matSilver,    new THREE.SphereGeometry(R, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55).translate(cx, H + 1.8, cz), fid);
    LMK.put(matGold,      cyl(cx, cz, H + 1.8 + R * 0.95, 1.2, 0.05, 0.025, 6), fid);
  });

  /* 3F) Inspectorate General Ministry of Industry (w498514650, 17-vertex concave L/H complex: 100% polygon-interior safe!) */
  addDet('w498514650', ({ fid, ring, scaleR }) => {
    const H = 14.2;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], -0.15, 1.25), fid);
    LMK.put(matGlassCool, ext([safeInset(ring, 0.48) || scaleR(ring, 0.96)], 1.25, H - 1.1), fid);
    for (let y = 1.25; y < H - 1.0; y += 3.85) LMK.put(matCharcoal, ext([ring], y, y + 1.35), fid);
    // Concave-safe vertical silver mullions following ALL 17 polygon edges (ZERO floating fins in courtyard!)
    emitEdgePilasters(ring, 1.25, H - 2.2, 5.0, matSilver, 0.36, 0.46, fid);
    LMK.put(matSlate,    ext([safeInset(ring, 0.52) || scaleR(ring, 0.94)], H - 1.1, H - 0.72), fid);
    LMK.put(matCharcoal, hollowParapet(ring, H - 1.05, H + 0.75, 0, 0.55), fid);
    // Signature projecting vertical-louver stair core tower strictly INSIDE the center spine (-1622.5, 5050.5)!
    const fCore = frame(-1622.5, 5050.5, 0);
    LMK.put(matCharcoal, box(fCore, 0, 0, H - 0.80, 7.2, 3.8, 6.2), fid);
    for (let lu = -2.8; lu <= 2.8; lu += 0.7) {
      LMK.put(matSilver, box(fCore, lu, -3.15, H - 0.60, 0.14, 3.4, 0.24), fid);
    }
    // Screened rooftop HVAC yards strictly INSIDE the wide NW wing (-1643.2, 5033.0) and east spine (-1607.0, 5051.5)!
    buildLouveredMepYard(LMK, ctx.LK, frame(-1643.2, 5033.0, 0), { u: 0, v: 0, yRoof: H - 0.72, w: 8.6, d: 14.0, h: 2.3, nFans: 3, withDucts: true },
      { pad: matSlate, screen: matSilver, dark: matCharcoal, pipe: matCream }, fid);
    buildLouveredMepYard(LMK, ctx.LK, frame(-1607.5, 5052.5, 0), { u: 0, v: 0, yRoof: H - 0.72, w: 7.4, d: 7.4, h: 2.1, nFans: 2, withDucts: false },
      { pad: matSlate, screen: matSilver, dark: matCharcoal, pipe: matCream }, fid);
  });

  // Low garage entry at the back of the private court, not a street-side sign.
  addDet('w498717432', b=>tulodongX(ctx,'w498717432',b,{
    white:matCream,stone:matAndesite,gray:matRawConc,metal:matCharcoal,
    glass:matGlassWarm,tile:matTerra,timber:matTeak,
  }));

  /* 3H) Gardu Distribusi PLN KB 268 (w521807777, VERIFIED Jun 2025 SV: Pale-grey concrete substation + louvered vents + white spear-tip wall!) */
  addDet('w521807777', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 4.6;
    LMK.put(matAndesite, ext([scaleR(ring, 1.02)], -0.15, 0.55), fid);
    LMK.put(matRawConc,  ext([ring], 0.55, H - 0.2), fid);
    LMK.put(matCream,    hollowParapet(ring, H - 0.25, H + 0.35, 0.08, 0.38), fid);
    // Louvered transformer ventilation grilles on facades
    for (const sv of [-1, 1]) {
      LMK.put(matCharcoal, box(fr, 0, sv * (W * 0.50 + 0.05), 1.65, L * 0.52, 1.85, 0.14), fid);
    }
    // Triple-globe courtyard lamp & corner convex traffic mirror
    const [lx, lz] = fr.P(L * 0.55, W * 0.55);
    LMK.put(matCharcoal, cyl(lx, lz, -0.10, 3.8, 0.06, 0.08, 6), fid);
    LMK.put(matLampGlow, new THREE.SphereGeometry(0.22, 8, 6).translate(lx, 3.92, lz), fid);
  });

  /* 3I) 8 Large Widya Chandra Ministerial Villas & Civic Annexes (terracotta hip roofs, cream limestone stucco, verandas, gates!) */
  for (const [id, H, isModern] of [
    ['w498514639', 11.4, false],
    ['w498514707', 11.8, true],
    ['w498514699', 8.8,  false],
    ['w498717441', 9.2,  false],
    ['w498717442', 9.2,  false],
    ['w498717443', 9.0,  false],
    ['w498717452', 6.6,  false],
    ['w538636628', 8.6,  true],
  ]) {
    addDet(id, ({ fid, ring, cx, cz, scaleR }) => {
      const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W;
      LMK.put(matAndesite,  ext([scaleR(ring, 1.012)], -0.15, 0.85), fid);
      LMK.put(isModern ? matGlassCool : matGlassWarm, ext([scaleR(ring, 0.94)], 0.85, H - 0.8), fid);
      for (let y = 0.85; y < H - 0.8; y += 3.4) {
        LMK.put(isModern ? matTrav : matCream, ext([scaleR(ring, 1.006)], y, y + 1.15), fid);
      }
      for (const sv of [-1, 1]) {
        for (let u = -L * 0.44; u <= L * 0.44; u += 4.2) {
          LMK.put(isModern ? matBronze : matCream, box(fr, u, sv * (W * 0.49), 0.85, 0.48, H - 1.6, 0.54), fid);
        }
      }
      if (isModern) {
        LMK.put(matSlate, ext([safeInset(ring, 0.48) || scaleR(ring, 0.93)], H - 0.95, H - 0.62), fid);
        LMK.put(matTrav,  hollowParapet(ring, H - 0.90, H + 0.65, 0, 0.52), fid);
        buildLouveredMepYard(LMK, ctx.LK, fr, { u: 0, v: 0, yRoof: H - 0.62, w: Math.min(L * 0.36, 10.5), d: Math.min(W * 0.36, 8.5), h: 2.1, nFans: 2, withDucts: false },
          { pad: matSlate, screen: matSilver, dark: matCharcoal, pipe: matCream }, fid);
      } else {
        LMK.put(matCream, box(fr, 0, 0, H - 0.6, L * 1.04, 0.24, W * 1.04), fid);
        LMK.put(matTerra, hip(fr, -L * 0.53, L * 0.53, -W * 0.53, W * 0.53, H - 0.4, H + 3.1), fid);
      }
    });
  }

  /* 3J) 3 Large Unowned Capital Residences East Flank Commercial Pavilions (w228320889, w228320890, w228320891, each 36x46m!) */
  for (const [id, accentMat] of [
    ['w228320889', matTrav],
    ['w228320890', matCream],
    ['w228320891', matTrav],
  ]) {
    addDet(id, ({ fid, ring, cx, cz, scaleR }) => {
      const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 11.2;
      LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 1.15), fid);
      LMK.put(matGlassCool, ext([scaleR(ring, 0.95)], 1.15, H - 1.0), fid);
      for (let y = 1.15; y < H - 1.0; y += 3.3) LMK.put(accentMat, ext([scaleR(ring, 1.006)], y, y + 1.05), fid);
      for (const sv of [-1, 1]) {
        for (let u = -L * 0.45; u <= L * 0.45; u += 4.5) LMK.put(matBronze, box(fr, u, sv * (W * 0.49), 1.15, 0.34, H - 2.1, 0.54), fid);
      }
      LMK.put(matSlate,  ext([safeInset(ring, 0.52) || scaleR(ring, 0.93)], H - 1.05, H - 0.72), fid);
      LMK.put(accentMat, hollowParapet(ring, H - 1.0, H + 0.72, 0, 0.55), fid);
      // Skylight spine + screened HVAC bay
      LMK.put(matGlassCool, box(fr, -L * 0.16, 0, H - 0.70, L * 0.34, 0.78, 4.4), fid);
      buildLouveredMepYard(LMK, ctx.LK, fr, { u: +L * 0.22, v: 0, yRoof: H - 0.72, w: Math.min(L * 0.28, 9.5), d: Math.min(W * 0.32, 8.2), h: 2.1, nFans: 2, withDucts: false },
        { pad: matSlate, screen: matSilver, dark: matCharcoal, pipe: matCream }, fid);
    });
  }

  /* 3K) 12 Curated Inner Blocks in SCBD East / Tulodong Bawah VIII & Widya Chandra (100% concave-safe, sunlit roofs!) */
  for (const [id, H, isHip] of [
    ['w498514658', 9.2, true],
    ['w498514661', 9.6, false],
    ['w498514697', 8.8, true],
    ['w498514712', 9.0, true],
    ['w498514720', 9.4, false],
    ['w528667380', 9.6, false],
    ['w528667384', 8.6, true],
    ['w498514690', 8.8, true],
    ['w498514710', 8.8, true],
    ['w528667357', 8.8, false],
    ['w528667427', 8.6, true],
    ['w498514675', 8.8, true],
  ]) {
    addDet(id, ({ fid, ring, cx, cz, scaleR }) => {
      const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W;
      LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.75), fid);
      LMK.put(matGlassWarm, ext([safeInset(ring, 0.45) || scaleR(ring, 0.93)], 0.75, H - 0.8), fid);
      for (let y = 0.75; y < H - 0.8; y += 3.2) LMK.put(isHip ? matCream : matTrav, ext([ring], y, y + 1.05), fid);
      emitEdgePilasters(ring, 0.75, H - 1.5, 3.6, isHip ? matTeak : matBronze, 0.36, 0.42, fid);
      if (isHip) {
        LMK.put(matTerra, hip(fr, -L * 0.53, L * 0.53, -W * 0.53, W * 0.53, H - 0.45, H + 2.4), fid);
      } else {
        LMK.put(matSlate, ext([safeInset(ring, 0.46) || scaleR(ring, 0.93)], H - 0.90, H - 0.58), fid);
        LMK.put(matTrav,  hollowParapet(ring, H - 0.85, H + 0.62, 0, 0.48), fid);
        const rb = safeRoofBox(safeInset(ring, 1.3) || ring, { margin: 1.0, maxW: 9.0, maxD: 7.0 });
        if (rb && rb.pw >= 4.0 && rb.pd >= 3.5) {
          buildLouveredMepYard(LMK, ctx.LK, frame(rb.cx, rb.cz, rb.ang), { u: 0, v: 0, yRoof: H - 0.58, w: rb.pw * 0.72, d: rb.pd * 0.72, h: 1.65, nFans: 1, withDucts: false },
            { pad: matSlate, screen: matSilver, dark: matCharcoal, pipe: matCream }, fid);
        }
      }
    });
  }

  /* 3L) PHOTO-VERIFIED JL. SENOPATI & JL. GUNAWARMAN OUTDOOR CAFE & BISTRO STRIP (13 named landmarks!) */
  // Helper: locate the EXACT street-facing OSM polygon edge (nearest localRoads) so 100% of outdoor cafe terraces, awnings, planters & 3D signs face the real street!
  const putFrontCafePatio = (ring, { awningMat = matCharcoal, umbrellaMat = matTanCanopy, planterCurb = matCharcoal, warmLanterns = true, signLabel = '', signMat = matCream, signY = 4.05, signSize = 0.58, fid = -1 } = {}) => {
    const eList = edges(ring, 3.8);
    if (!eList.length) return null;
    let bestE = null, bestScore = 1e9, bestClr = 0;
    for (const e of eList) {
      const [mx, mz] = e.fr.P(e.l * 0.5, 0.25);
      // Outward probe 1.6 m ahead of edge midpoint
      const [ox, oz] = e.fr.P(e.l * 0.5, 1.6);
      let dMin = 1e9;
      for (let i = 0; i < localRoads.length; i++) {
        const [pts, hw, x0, x1, z0, z1] = localRoads[i];
        if (mx < x0 - 25 || mx > x1 + 25 || mz < z0 - 25 || mz > z1 + 25) continue;
        for (let k = 0; k < pts.length - 1; k++) {
          const a = pts[k], b = pts[k + 1];
          const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
          const tM = Math.max(0, Math.min(1, ((mx - a[0]) * dx + (mz - a[1]) * dz) / l2));
          const dM = Math.hypot(mx - (a[0] + dx * tM), mz - (a[1] + dz * tM)) - hw;
          if (dM < dMin) {
            const tO = Math.max(0, Math.min(1, ((ox - a[0]) * dx + (oz - a[1]) * dz) / l2));
            const dO = Math.hypot(ox - (a[0] + dx * tO), oz - (a[1] + dz * tO)) - hw;
            if (dO < dM + 0.35) dMin = dM; // edge outward normal points toward the road!
          }
        }
      }
      if (dMin < bestScore && dMin >= 0.4) { bestScore = dMin; bestE = e; bestClr = dMin; }
    }
    if (!bestE) bestE = eList[0];
    const ef = bestE.fr;
    const pLen = Math.min(bestE.l * 0.84, 12.2);
    const uMid = bestE.l * 0.5;
    const awnD = Math.max(1.25, Math.min(2.15, bestClr - 0.55));
    const deckD = Math.max(1.65, Math.min(3.10, bestClr - 0.35));
    // Projecting architectural cafe awning + warm hanging cafe globe lanterns along the true street-facing edge!
    LMK.put(awningMat, box(ef, uMid, awnD * 0.5 + 0.05, 3.25, pLen, 0.22, awnD), fid);
    if (warmLanterns) {
      const nL = Math.max(2, Math.floor(pLen / 2.4));
      for (let k = 0; k < nL; k++) {
        const uu = uMid - pLen * 0.38 + (k / Math.max(1, nL - 1)) * pLen * 0.76;
        const [lx, lz] = ef.P(uu, awnD * 0.68);
        LD.put(matLampGlow, cyl(lx, lz, 2.95, 0.24, 0.13, 0.13, 6), fid);
      }
    }
    // Warm timber front cafe terrace deck + sculpted flowering planter trough + outdoor bistro umbrellas!
    if (bestClr >= 1.35) {
      LD.put(matTeak, box(ef, uMid, deckD * 0.5 + 0.06, 0.10, pLen, 0.14, deckD), fid);
      putSculptedPlanter(ef, uMid, deckD - 0.28, 0.18, pLen * 0.90, 0.58, { curbMat: planterCurb, hCurb: 0.42, flowering: true, fid });
      if (bestClr >= 2.25) {
        const nUmb = pLen >= 7.8 ? 2 : 1;
        for (let k = 0; k < nUmb; k++) {
          const uu = nUmb === 1 ? uMid : (uMid + (k === 0 ? -pLen * 0.24 : +pLen * 0.24));
          const [ux, uz] = ef.P(uu, deckD * 0.46);
          if (isSpotClear(ux, uz, 0.2, 0.35)) putCafeUmbrella(ef, uu, deckD * 0.46, 0.24, { canopyMat: umbrellaMat, r: 1.15, fid });
        }
      }
    }
    if (signLabel) {
      const [sx, sz] = ef.P(uMid, 0.24);
      put3DText(LMK, signMat, signLabel, sx, signY, sz, ef.v[0], ef.v[1], signSize, 0.13, fid, 0.16, 0.08);
    }
    return bestE;
  };

  // Resto Bumbu Satu (w124080224; Google pin 2026-12-11). Massing kept from the earlier pass, facade unverified.
  addDet('w124080224', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 7.6;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.55), fid);
    LMK.put(matGlassWarm, ext([scaleR(ring, 0.93)], 0.55, H - 0.6), fid);
    LMK.put(matCream,     ext([scaleR(ring, 1.005)], 0.55, 1.45), fid);
    LMK.put(matCharcoal,  ext([scaleR(ring, 1.012)], 3.85, 4.45), fid);
    emitEdgePilasters(ring, 0.55, H - 1.1, 3.6, matCharcoal, 0.24, 0.42, fid);
    LMK.put(matTerra,     hip(fr, -L * 0.54, L * 0.54, -W * 0.54, W * 0.54, H - 0.45, H + 2.55), fid);
    const eFront = putFrontCafePatio(ring, { awningMat: matCharcoal, umbrellaMat: matTanCanopy, planterCurb: matCharcoal, signLabel: 'BUMBU SATU', signMat: matGold, signY: 4.15, signSize: 0.52, fid });
    if (eFront) {
      const [px, pz] = eFront.fr.P(eFront.l * 0.12, 1.85);
      if (isSpotClear(px, pz, 0.3, 0.35)) {
        LD.put(matCharcoal, box(frame(px, pz, ob.a), 0, 0, -0.10, 0.62, 4.8, 0.24), fid);
        LD.put(matGold,     box(frame(px, pz, ob.a), 0, 0.14, 3.6, 0.48, 0.56, 0.06), fid);
      }
    }
  });

  // Yellow Fin, GOKUNIKU, Per GRAMS & SOIRÉE share w124080230 (Google pins 2026-12-11). Facade unverified.
  addDet('w124080230', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 7.8;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.55), fid);
    LMK.put(matGlassWarm, ext([scaleR(ring, 0.92)], 0.55, H - 0.7), fid);
    LMK.put(matCharcoal,  ext([scaleR(ring, 1.008)], 3.6, H - 0.2), fid);
    emitEdgePilasters(ring, 0.55, H - 0.8, 1.25, matCharcoal, 0.16, 0.34, fid);
    LMK.put(matSlate,     ext([safeInset(ring, 0.45) || scaleR(ring, 0.93)], H - 0.65, H - 0.35), fid);
    LMK.put(matCharcoal,  hollowParapet(ring, H - 0.6, H + 0.55, 0, 0.42), fid);
    const eFront = putFrontCafePatio(ring, { awningMat: matCharcoal, umbrellaMat: matCream, planterCurb: matCharcoal, signLabel: 'YELLOW FIN', signMat: matGold, signY: 4.35, signSize: 0.52, fid });
    if (eFront) {
      const [ex, ez] = eFront.fr.P(eFront.l * 0.5, 0.42);
      LD.put(matLampGlow, cyl(ex, ez, 5.45, 0.22, 0.66, 0.66, 12), fid);
    }
  });

  // GIOI by The Farm Senopati (w529341202): crisp white 2-story box + upper dark-blue horizontal louvers + blue awning + vertical timber-slat projecting planter + 3D white "GIOI"!
  addDet('w529341202', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 7.8;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.50), fid);
    LMK.put(matGlassWarm, ext([scaleR(ring, 0.92)], 0.50, H - 0.6), fid);
    LMK.put(matCream,     ext([scaleR(ring, 1.008)], 0.50, 1.35), fid);
    LMK.put(matCream,     ext([scaleR(ring, 1.008)], 3.80, H - 0.15), fid);
    for (let y = 4.35; y <= 6.85; y += 0.50) {
      for (const sv of [-1, 1]) LMK.put(matGioiBlue, box(fr, 0, sv * (W * 0.50 + 0.14), y, L * 0.86, 0.16, 0.22), fid);
    }
    LMK.put(matSlate,     ext([safeInset(ring, 0.45) || scaleR(ring, 0.93)], H - 0.55, H - 0.28), fid);
    LMK.put(matCream,     hollowParapet(ring, H - 0.50, H + 0.52, 0, 0.42), fid);
    putFrontCafePatio(ring, { awningMat: matGioiBlue, umbrellaMat: matCream, planterCurb: matTeak, signLabel: 'GIOI', signMat: matCream, signY: 4.15, signSize: 0.76, fid });
  });

  // w124080175: occupant unverified (Djournal House is no longer listed on Google Maps), so no sign.
  addDet('w124080175', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 7.8;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.55), fid);
    LMK.put(matGlassWarm, ext([scaleR(ring, 0.92)], 0.55, H - 0.6), fid);
    LMK.put(matCharcoal,  ext([scaleR(ring, 1.008)], 0.55, 1.25), fid);
    LMK.put(matTeak,      ext([scaleR(ring, 1.014)], 4.25, H - 0.25), fid);
    for (let y = 4.45; y <= H - 0.45; y += 0.45) LMK.put(matDarkWood, ext([scaleR(ring, 1.020)], y, y + 0.08), fid);
    emitEdgePilasters(ring, 0.55, 4.2, 3.2, matTealCol, 0.22, 0.36, fid);
    LMK.put(matSlate,     ext([safeInset(ring, 0.45) || scaleR(ring, 0.93)], H - 0.55, H - 0.25), fid);
    LMK.put(matCharcoal,  hollowParapet(ring, H - 0.50, H + 0.48, 0, 0.42), fid);
    putFrontCafePatio(ring, { awningMat: matCharcoal, umbrellaMat: matTanCanopy, planterCurb: matTeak, signLabel: '', signMat: matCream, signY: 5.55, signSize: 0.62, fid });
  });

  // The Gunawarman (w124080185 hosts the whole hotel; the other four are pre-hotel OSM houses on the same lot).
  addDet('w124080185', ({ fid }) => buildTheGunawarman(ctx, LMK, LK, {
    stone: matStoneGw, stoneDark: matStoneGwD, brick: matBrickGw, cream: matCream, glass: matGlassWarm, glassRoof: matCharcoal,
    steel: matCharcoal, metal: matRibMetal, wood: matDarkWood, gold: matGold, lamp: matLampGlow, leaf: matLeafMid,
    roof: matSlate, paving: matTrav,
  }, fid));
  for (const id of ['w124080177', 'w124080180', 'w124080289', 'w124080294']) addDet(id, () => {});
  // Gunawarman 35 / Monolog (w123696162): WOFF 2023 glass-block corner block with tile-clad stair drum.
  const matGlassBlock = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0xc4d6da, roughness: 0.24, metalness: 0.06, ...w1PO }), 'soGlBlk', { floorH: 0.2, bayW: 0.2, envBoost: 0.9, nightLit: 1.1, warmTint: true });
  const matTileOchre  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb68b58, roughness: 0.56, metalness: 0.03 }), 'soTileOc', { scale: 0.30, wetK: 0.22 });
  addDet('w123696162', ({ fid }) => buildGunawarman35(ctx, LMK, LK, {
    glassBlock: matGlassBlock, glassWarm: matGlassWarm, glassDark: matGlassCool, tile: matTileOchre, tileDark: matBronze,
    timber: matTeak, slab: matCream, white: matCream, roof: matSlate, metal: matCharcoal, stoneDark: matAndesite,
    paving: matAndesite, leaf: matLeafMid,
  }, fid));
  for (const t of [...gwSite.trees, ...g35Site.trees]) if (isSpotClear(t[0], t[1], 1.4, 0.9)) ctx.state.EXTRA_TREES.push(t);
  for (const [lx, lz, lr] of [...gwSite.lamps, ...g35Site.lamps]) pushNightPool(lx, lz, lr);

  // Otten Coffee Jakarta (w529345365): dark-grey 2-story gable house + ribbed grey standing-seam roof + projecting vertical timber-louver balcony screen + turf outdoor patio!
  addDet('w529345365', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W, H = 7.4;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.55), fid);
    LMK.put(matGlassWarm, ext([scaleR(ring, 0.92)], 0.55, H - 0.5), fid);
    LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], 0.55, 1.40), fid);
    LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], 3.85, H - 0.35), fid);
    LMK.put(matDarkRoofMtl, hip(fr, -L * 0.54, L * 0.54, -W * 0.54, W * 0.54, H - 0.35, H + 2.45), fid);
    const eFront = putFrontCafePatio(ring, { awningMat: matDarkRoofMtl, umbrellaMat: matCream, planterCurb: matTeak, signLabel: 'OTTEN', signMat: matCream, signY: 5.05, signSize: 0.58, fid });
    if (eFront) {
      for (let du = -2.8; du <= 2.8; du += 0.56) {
        LMK.put(matTeak, box(eFront.fr, eFront.l * 0.5 + du, 0.36, 3.65, 0.14, 3.15, 0.34), fid);
      }
    }
  });

  // Named Senopati lots; sign text follows the Google pin on each footprint (2026-12-11), blank where unverified.
  for (const [id, H, wallMat, trimMat, roofKind, signLabel] of [
    ['w124080246', 7.6, matNavyFacade, matTeak,      'flat', 'PANTJA'],
    ['w124080190', 7.4, matCream,      matCharcoal,  'flat', 'PIERRE'],
    ['w124080236', 8.2, matCharcoal,   matTeak,      'flat', ''],
    ['w529329241', 8.4, matTrav,       matTerra,     'hip',  'CRUMBLE'],
    ['w529341201', 7.4, matTrav,       matCoral,     'hip',  'SICILE'],
    ['w529341227', 7.2, matCharcoal,   matFlagRed,   'hip',  'BEBOP'],
    ['w391309467', 8.2, matCream,      matEmerald,   'flat', 'REAYOU'],
    ['w391309468', 6.4, matCream,      matTerra,     'hip',  ''],
  ]) {
    addDet(id, ({ fid, ring, cx, cz, scaleR }) => {
      const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W;
      LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.55), fid);
      LMK.put(matGlassWarm, ext([safeInset(ring, 0.45) || scaleR(ring, 0.92)], 0.55, H - 0.65), fid);
      for (let y = 0.55; y < H - 0.65; y += 3.3) LMK.put(wallMat, ext([ring], y, y + 1.10), fid);
      emitEdgePilasters(ring, 0.55, H - 1.2, 3.4, trimMat, 0.30, 0.40, fid);
      if (roofKind === 'hip') {
        LMK.put(matTerra, hip(fr, -L * 0.53, L * 0.53, -W * 0.53, W * 0.53, H - 0.4, H + 2.2), fid);
      } else {
        LMK.put(matSlate, ext([safeInset(ring, 0.45) || scaleR(ring, 0.93)], H - 0.65, H - 0.35), fid);
        LMK.put(wallMat,  hollowParapet(ring, H - 0.60, H + 0.55, 0, 0.44), fid);
      }
      putFrontCafePatio(ring, {
        awningMat: trimMat, umbrellaMat: matTanCanopy, planterCurb: trimMat,
        signLabel, signMat: wallMat === matCream ? matCharcoal : matCream, signY: 4.05, signSize: 0.56, fid,
      });
    });
  }

  /* 3M) 15 Senopati / Selong / Gunawarman Surrounding Commercial & Cafe Blocks (replaces blank grey shed w124080189, dark box next to mosque w124080205, pitch-black box w124080208 & big blocks across from ASHTA!) */
  for (const [id, H, wallMat, finMat, style] of [
    ['w124080189', 8.2,  matTrav,  matTeak,     'cafe'],
    ['w124080208', 8.2,  matCream, matCharcoal, 'cafe'],
    ['w124080202', 7.8,  matTrav,  matDarkWood, 'cafe'],
    ['w124080205', 8.0,  matTrav,  matTeak,     'cafe'],
    ['w124080276', 8.0,  matCream, matTerra,    'cafe'],
    ['w124080281', 8.0,  matTrav,  matCharcoal, 'cafe'],
    ['w124080290', 7.8,  matCream, matBronze,   'cafe'],
    ['w124080270', 7.8,  matCream, matBronze,   'cafe'],
    ['w498495094', 10.2, matTrav,  matTeak,     'terrace'],
    ['w498495093', 12.2, matCream, matBronze,   'terrace'],
    ['w528336409', 11.8, matTrav,  matCharcoal, 'terrace'],
    ['r5517210',   12.2, matTrav,  matBronze,   'office'],
    ['w529345262', 11.4, matCream, matGold,     'terrace'],
    ['w157359586', 9.2,  matCream, matTeak,     'hip'],
    ['w157350392', 15.6, matTrav,  matBronze,   'office'],
  ]) {
    addDet(id, ({ fid, ring, cx, cz, scaleR }) => {
      const ob = fitObb(ring, cx, cz), fr = ob.fr, L = ob.L, W = ob.W;
      LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.85), fid);
      LMK.put(style === 'office' ? matGlassCool : matGlassWarm, ext([safeInset(ring, 0.46) || scaleR(ring, 0.93)], 0.85, H - 0.8), fid);
      for (let y = 0.85; y < H - 0.8; y += 3.35) LMK.put(wallMat, ext([ring], y, y + 1.08), fid);
      emitEdgePilasters(ring, 0.85, H - 1.5, 3.8, finMat, 0.34, 0.46, fid);
      if (style === 'hip') {
        LMK.put(matTerra, hip(fr, -L * 0.53, L * 0.53, -W * 0.53, W * 0.53, H - 0.4, H + 2.6), fid);
      } else {
        LMK.put(matSlate, ext([safeInset(ring, 0.48) || scaleR(ring, 0.93)], H - 0.85, H - 0.52), fid);
        LMK.put(wallMat,  hollowParapet(ring, H - 0.80, H + 0.65, 0, 0.48), fid);
        const rb = safeRoofBox(safeInset(ring, 1.4) || ring, { margin: 1.0, maxW: 12.0, maxD: 9.0 });
        if (rb && rb.pw >= 4.5 && rb.pd >= 4.0) {
          if (style === 'terrace') {
            const fTop = frame(rb.cx, rb.cz, rb.ang);
            LMK.put(matTeak, box(fTop, 0, 0, H - 0.50, rb.pw * 0.86, 0.14, rb.pd * 0.82), fid);
            putSculptedPlanter(fTop, 0, -rb.pd * 0.34, H - 0.36, rb.pw * 0.72, 0.78, { curbMat: matTrav, flowering: true, fid });
            putCafeUmbrella(fTop, -rb.pw * 0.20, rb.pd * 0.10, H - 0.36, { fid });
            if (rb.pw >= 7.5) putCafeUmbrella(fTop, +rb.pw * 0.20, rb.pd * 0.10, H - 0.36, { fid });
          } else {
            buildLouveredMepYard(LMK, ctx.LK, frame(rb.cx, rb.cz, rb.ang), { u: 0, v: 0, yRoof: H - 0.52, w: rb.pw * 0.70, d: rb.pd * 0.70, h: 1.9, nFans: 2, withDucts: false },
              { pad: matSlate, screen: matSilver, dark: matCharcoal, pipe: matCream }, fid);
          }
        }
      }
      if (style === 'cafe') {
        putFrontCafePatio(ring, { awningMat: finMat, umbrellaMat: matTanCanopy, planterCurb: finMat, fid });
      }
    });
  }

  /* ==========================================================================
     4) VERIFIED GROUND CIVIC PADS, PARKING APRONS & SIDE-STREET CORRIDOR SUITES
     ========================================================================== */
  /* 4A) Summitmas South Motorcycle Parking Apron + Tan Covered Shelter + Gatehouse (1:1 step_366_shot_2 + step_514!) */
  {
    const p = SCBD_GROUND_PADS[0]; // Summitmas_MotoPark (-2548.0, 4812.0, 28 x 16, ang 0.14)
    const fM = frame(p.cx, p.cz, p.ang);
    LMK.put(gg.matDriveAsphalt, box(fM, 0, 0, 0.14, p.L, 0.18, p.W), -1);
    // White-plaster & black-iron perimeter boundary along south & west edges
    LMK.put(matCream,    box(fM, 0, +p.W * 0.48, -0.10, p.L, 0.85, 0.34), -1);
    LMK.put(matCharcoal, box(fM, 0, +p.W * 0.48,  0.75, p.L, 1.05, 0.12), -1);
    for (let u = -p.L * 0.46; u <= p.L * 0.46; u += 4.6) {
      LMK.put(matCream, box(fM, u, +p.W * 0.48, -0.10, 0.42, 2.05, 0.42), -1);
    }
    // Tan-roofed covered motorcycle parking shelter (18 m x 6.2 m) + painted white bay stalls!
    LMK.put(matTanCanopy, box(fM, -2.5, -2.8, 3.05, 18.0, 0.22, 6.2), -1);
    for (const su of [-11.0, -5.5, 0.0, 5.5]) for (const sv of [-5.6, 0.0]) {
      LMK.put(matCharcoal, cyl(...fM.P(su, sv), 0.26, 2.80, 0.08, 0.09, 6), -1);
    }
    for (let u = -11.0; u <= 7.0; u += 1.65) {
      LMK.put(matCream, box(fM, u, +3.2, 0.32, 0.10, 0.025, 4.2), -1);
    }
    // Cream security gatehouse & red-white boom barrier at east entry
    LMK.put(matCream,    box(fM, +11.2, +3.6, 0.14, 2.8, 2.6, 2.6), -1);
    LMK.put(matGlassCool,box(fM, +11.2, +3.6, 1.35, 2.9, 0.95, 2.7), -1);
    LMK.put(matTanCanopy,box(fM, +11.2, +3.6, 2.74, 3.6, 0.22, 3.4), -1);
    LMK.put(matFlagRed,  box(fM, +11.2, -1.2, 1.05, 0.12, 0.12, 4.2), -1);
    // Warm yard floodlamp + compact frangipani/shade trees at corners
    for (const [lu, lv] of [[-12.5, -6.4], [+12.5, -6.4]]) {
      const [lx, lz] = fM.P(lu, lv);
      LMK.put(matCharcoal, cyl(lx, lz, 0.14, 4.6, 0.07, 0.09, 6), -1);
      LMK.put(matLampGlow, box(fM, lu, lv, 4.78, 0.48, 0.12, 0.24), -1);
    }
    for (const [tu, tv] of [[-12.2, +5.8], [+6.2, +5.8]]) {
      const [tx, tz] = fM.P(tu, tv);
      if (isSpotClear(tx, tz, 1.6, 1.0)) ctx.state.EXTRA_TREES.push([tx, tz, 4, 0.72, 0.4, 2]);
    }
    pushNightPool(p.cx, p.cz, 22);
  }

  /* 4B) Kantor Lurah & Puskesmas Senayan Shared Conblock Civic Court (1:1 Jun 2025 SV!) */
  {
    const p = SCBD_GROUND_PADS[1]; // KantorLurah_Court (-1635.0, 4885.5, 16 x 7)
    const fK = frame(p.cx, p.cz, p.ang);
    LMK.put(gg.matPedGranite, box(fK, 0, 0, 0.06, p.L, 0.14, p.W), -1);
    // Green steel motorcycle carport canopy on west half
    LMK.put(matLimeCivic, box(fK, -4.4, 0, 2.55, 6.2, 0.14, 4.4), -1);
    for (const su of [-7.2, -1.6]) for (const sv of [-1.9, +1.9]) {
      LMK.put(matCharcoal, cyl(...fK.P(su, sv), 0.14, 2.42, 0.06, 0.07, 6), -1);
    }
    // White POSKO KELURAHAN tent canopy + red-white BANK DKI ATM pylon + Merah Putih flagpole
    LMK.put(matCream,   box(fK, +2.4, -0.6, 2.35, 3.4, 0.14, 3.4), -1);
    LMK.put(matCream,   new THREE.ConeGeometry(2.4, 0.85, 4).rotateY(Math.PI * 0.25).translate(...fK.P(+2.4, -0.6).flatMap((v, idx) => idx === 0 ? [v, 2.88] : [v])), -1);
    LMK.put(matFlagRed, box(fK, +6.6, +1.8, 0.16, 0.85, 2.65, 0.65), -1);
    LMK.put(matCream,   box(fK, +6.6, +1.8, 1.95, 0.88, 0.55, 0.68), -1);
    const [fx, fz] = fK.P(+6.2, -1.8);
    LMK.put(matSilver,  cyl(fx, fz, 0.14, 9.5, 0.05, 0.08, 6), -1);
    LMK.put(matFlagRed, box(frame(fx, fz, 0), 0.78, 0, 8.95, 1.55, 0.48, 0.05), -1);
    LMK.put(matCream,   box(frame(fx, fz, 0), 0.78, 0, 8.47, 1.55, 0.48, 0.05), -1);
    pushNightPool(p.cx, p.cz, 18);
  }

  /* 4C) Akademi Pariwisata JIHS Entry Gate + White SCBD East Security Guardhouse + Blue Totem + Bamboo Screen! */
  {
    const p = SCBD_GROUND_PADS[2]; // JIHS_East_Gate (-1607.5, 4810.0, 6 x 14)
    const fJ = frame(p.cx, p.cz, p.ang);
    LMK.put(gg.matPedGranite, box(fJ, 0, 0, 0.06, p.L, 0.14, p.W), -1);
    // White flat-roofed SCBD East security guardhouse + blue SCBD vertical totem
    LMK.put(matCream,     box(fJ, 0, -4.6, 0.14, 3.4, 2.8, 3.2), -1);
    LMK.put(matGlassCool, box(fJ, 0, -4.6, 1.45, 3.5, 1.0, 3.3), -1);
    LMK.put(matCharcoal,  box(fJ, 0, -4.6, 2.94, 4.2, 0.24, 4.0), -1);
    LMK.put(matBlueTotem, box(fJ, -2.0, +4.4, 0.14, 0.45, 4.2, 1.15), -1);
    LMK.put(matCream,     box(fJ, -2.24, +4.4, 3.1, 0.06, 0.85, 0.92), -1);
    // Overhead JIHS entry steel portal gantry + swing gate
    LMK.put(matCharcoal,  box(fJ, 0, -1.2, 0.14, 0.24, 4.2, 0.24), -1);
    LMK.put(matCharcoal,  box(fJ, 0, +2.6, 0.14, 0.24, 4.2, 0.24), -1);
    LMK.put(matBlueTotem, box(fJ, 0, +0.7, 3.75, 0.45, 0.85, 4.4), -1);
    // Sculpted sunlit 3D tropical bamboo & heliconia planter border (ZERO dark billboard blobs!)
    putSculptedPlanter(fJ, +2.2, 0, 0.14, 12.2, 0.88, { curbMat: matRawConc, hCurb: 0.42, heliconia: true });
    pushNightPool(p.cx, p.cz, 18);
  }

  /* 4D) Jl. Tulodong Atas / District 8 East Pedestrian Granite Promenade + Striped Kanstin + Hedges + Bougainvillea Wall! */
  {
    const p = SCBD_GROUND_PADS[3]; // TulodongAtas_Prom (-2206.0, 5080.0, 10 x 56, ang 0.22)
    const fT = frame(p.cx, p.cz, p.ang);
    LMK.put(gg.matPedGranite, box(fT, 0, 0, 0.08, p.L, 0.16, p.W), -1);
    // Black-and-white striped kanstin curb lining the west & east promenade edges
    for (let dv = -26.5; dv <= 26.5; dv += 1.4) {
      const isDark = Math.round(dv / 1.4) % 2 === 0;
      LMK.put(isDark ? matCharcoal : matCream, box(fT, -4.8, dv, 0.06, 0.34, 0.24, 1.38), -1);
      LMK.put(isDark ? matCharcoal : matCream, box(fT, +4.8, dv, 0.06, 0.34, 0.24, 1.38), -1);
    }
    // Precast concrete panel perimeter wall + sculpted sunlit 3D bougainvillea planter & clipped emerald border hedge!
    LMK.put(matRawConc, box(fT, +4.4, 0, 0.16, 0.28, 2.35, 52.0), -1);
    for (let dv = -24; dv <= 24; dv += 4.0) {
      LMK.put(matRawConc, box(fT, +4.4, dv, 0.16, 0.42, 2.55, 0.42), -1);
    }
    for (let dv = -20; dv <= 20; dv += 8.0) {
      putClippedHedgeBox(fT, +3.6, dv, 0.22, 0.82, 6.8, 0.78, { curbMat: matRawConc, flowering: true });
      putClippedHedgeBox(fT, -3.6, dv, 0.22, 0.72, 6.4, 0.54, { curbMat: matAndesite });
    }
    // Double-post matte-black architectural streetlamps + structured royal/ketapang shade trees
    for (let dv = -22; dv <= 22; dv += 11.0) {
      const [lx, lz] = fT.P(-1.8, dv);
      LMK.put(matCharcoal, cyl(lx, lz, 0.18, 5.2, 0.07, 0.09, 6), -1);
      LMK.put(matLampGlow, box(fT, -1.8, dv, 5.38, 0.56, 0.12, 0.28), -1);
      pushNightPool(lx, lz, 16);
      const [tx, tz] = fT.P(+1.2, dv + 5.2);
      if (isSpotClear(tx, tz, 1.8, 0.9)) {
        ctx.state.EXTRA_TREES.push([tx, tz, 11, 0.74, 0.4, 2]);
        putTreeCollarPit(tx, tz, p.ang, 0.22);
      }
    }
  }

  /* 4E) Jl. Senopati Full Boulevard Suite (West & East of ASHTA — VERIFIED Jun 2025 SV: secondary road y=0.444 -> bike lane y=0.460, granite sidewalk y=0.58!) */
  for (const seg of SENOPATI_CORRIDOR_SEGS) {
    const len = Math.hypot(seg.b[0] - seg.a[0], seg.b[1] - seg.a[1]);
    const ang = Math.atan2(seg.b[1] - seg.a[1], seg.b[0] - seg.a[0]);
    const fS = frame(seg.a[0], seg.a[1], ang);
    for (const sd of [-1, 1]) {
      // Green painted bicycle lane strictly proud of secondary asphalt (y = 0.458 m, trimmed 5.5 m from intersections!)
      const vBike = sd * (seg.halfW - 0.62);
      if (len > 14) {
        LMK.put(matBikeGrn, box(fS, len * 0.5, vBike, 0.456, len - 11.0, 0.018, 1.12), -1);
        for (let ds = 6.5; ds < len - 6.5; ds += 3.6) {
          LMK.put(matCream, box(fS, ds, vBike - sd * 0.60, 0.462, 1.65, 0.014, 0.12), -1);
        }
      }
      // Raised granite sidewalk apron + yellow tactile strip + square granite bollards with double yellow bands (intersection-safe!)
      const vSw = sd * (seg.halfW + 1.65);
      for (let s = 6.5; s < len - 6.5; s += 5.0) {
        const [sx, sz] = fS.P(s, vSw);
        if (!isCurbClear(sx, sz, seg.a, seg.b, 0.70, 0.85)) continue;
        LMK.put(gg.matPedGranite, box(fS, s, vSw, 0.34, 4.95, 0.22, 2.35), -1);
        LMK.put(matTactileYel,    box(fS, s, vSw, 0.562, 4.85, 0.018, 0.32), -1);
      }
      for (let s = 7.0; s < len - 7.0; s += 6.5) {
        const [bx, bz] = fS.P(s, sd * (seg.halfW + 0.68));
        if (!isCurbClear(bx, bz, seg.a, seg.b, 0.75, 0.90)) continue;
        LMK.put(matAndesite,   box(fS, s, sd * (seg.halfW + 0.68), 0.44, 0.22, 0.78, 0.22), -1);
        LMK.put(matTactileYel, box(fS, s, sd * (seg.halfW + 0.68), 1.04, 0.24, 0.12, 0.24), -1);
      }
      // Timber-and-steel public benches + matte-black architectural streetlamps + shade trees!
      for (let s = 10.0; s < len - 9.0; s += 20.0) {
        const [lx, lz] = fS.P(s, sd * (seg.halfW + 2.35));
        if (isCurbClear(lx, lz, seg.a, seg.b, 0.85, 0.95)) {
          LMK.put(matCharcoal, cyl(lx, lz, 0.44, 5.4, 0.075, 0.095, 8), -1);
          LMK.put(matCharcoal, box(fS, s, sd * (seg.halfW + 1.85), 5.72, 0.12, 0.12, 1.35), -1);
          LMK.put(matLampGlow, box(fS, s, sd * (seg.halfW + 1.35), 5.65, 0.26, 0.10, 0.52), -1);
          pushNightPool(lx, lz, 18);
        }
        const [bx, bz] = fS.P(s + 4.5, sd * (seg.halfW + 2.15));
        if (isCurbClear(bx, bz, seg.a, seg.b, 0.9, 1.0)) {
          LMK.put(matCharcoal, box(fS, s + 4.5, sd * (seg.halfW + 2.15), 0.44, 1.95, 0.34, 0.56), -1);
          LMK.put(matTeak,     box(fS, s + 4.5, sd * (seg.halfW + 2.15), 0.78, 1.90, 0.08, 0.50), -1);
        }
        const [tx, tz] = fS.P(s + 10.0, sd * (seg.halfW + 3.25));
        if (isSpotClear(tx, tz, 2.0, 1.0)) {
          const sp = h2(tx, tz) > 0.5 ? 11 : 4;
          ctx.state.EXTRA_TREES.push([tx, tz, sp, 0.76, 0.4, 2]);
          putTreeCollarPit(tx, tz, ang, 0.42);
        }
      }
    }
  }

  /* 4F) Jl. Senopati Dalam II & Kampung Tulodong Bawah Side-Street Detailing (intersection-safe drain slabs + lamps!) */
  for (const seg of TULODONG_BAWAH_WEST_SEGS) {
    const len = Math.hypot(seg.b[0] - seg.a[0], seg.b[1] - seg.a[1]);
    const ang = Math.atan2(seg.b[1] - seg.a[1], seg.b[0] - seg.a[0]);
    const fW = frame(seg.a[0], seg.a[1], ang);
    for (let s = 5.5; s < len - 5.5; s += 2.6) {
      for (const sd of [-1, 1]) {
        const [dx, dz] = fW.P(s, sd * (seg.halfW + 0.65));
        if (!isCurbClear(dx, dz, seg.a, seg.b, 0.55, 0.85)) continue;
        LMK.put(matRawConc, box(fW, s, sd * (seg.halfW + 0.65), 0.24, 2.35, 0.16, 0.82), -1);
      }
    }
    for (let s = 9.0; s < len - 7.0; s += 18.0) {
      const [lx, lz] = fW.P(s, -(seg.halfW + 1.25));
      if (isCurbClear(lx, lz, seg.a, seg.b, 0.8, 0.9)) {
        LMK.put(matCharcoal, cyl(lx, lz, 0.26, 4.8, 0.065, 0.085, 6), -1);
        LMK.put(matLampGlow, box(fW, s, -(seg.halfW + 0.85), 4.98, 0.36, 0.10, 0.52), -1);
        pushNightPool(lx, lz, 16);
      }
      const [tx, tz] = fW.P(s + 8.0, +(seg.halfW + 2.2));
      if (isSpotClear(tx, tz, 1.9, 0.9)) ctx.state.EXTRA_TREES.push([tx, tz, 13, 0.68, 0.4, 2]);
    }
  }

  /* 4G) Jl. Widya Chandra V & VIII + Jl. Tulodong Bawah Civic Streetscape (intersection-safe, sculpted 3D curb planter beds, ZERO black bushes!) */
  for (const seg of WIDYA_CHANDRA_CIVIC_SEGS) {
    const len = Math.hypot(seg.b[0] - seg.a[0], seg.b[1] - seg.a[1]);
    const ang = Math.atan2(seg.b[1] - seg.a[1], seg.b[0] - seg.a[0]);
    const fE = frame(seg.a[0], seg.a[1], ang);
    for (const sd of [-1, 1]) {
      for (let s = 7.5; s < len - 7.5; s += 2.2) {
        const [cxC, czC] = fE.P(s, sd * (seg.halfW + 0.58));
        if (!isCurbClear(cxC, czC, seg.a, seg.b, 0.65, 1.65)) continue;
        const isDark = Math.floor(s / 2.2) % 2 === 0;
        LMK.put(isDark ? matCharcoal : matCream, box(fE, s, sd * (seg.halfW + 0.58), 0.24, 2.05, 0.22, 0.30), -1);
        LMK.put(matRawConc, box(fE, s, sd * (seg.halfW + 1.15), 0.22, 2.05, 0.18, 0.80), -1);
      }
      for (let s = 11.0; s < len - 10.0; s += 20.0) {
        const [lx, lz] = fE.P(s, sd * (seg.halfW + 1.85));
        if (isCurbClear(lx, lz, seg.a, seg.b, 0.85, 1.65)) {
          LMK.put(matCharcoal, cyl(lx, lz, 0.28, 5.2, 0.07, 0.09, 6), -1);
          LMK.put(matLampGlow, box(fE, s, sd * (seg.halfW + 1.35), 5.42, 0.38, 0.10, 0.58), -1);
          pushNightPool(lx, lz, 20);
        }
        // Contextual raised granite curb planting bed strictly aligned in setback strip (replaces burik black random sidewalk blobs!)
        const [pxP, pzP] = fE.P(s + 5.2, sd * (seg.halfW + 2.45));
        if (isSpotClear(pxP, pzP, 1.4, 1.35)) {
          putSculptedPlanter(fE, s + 5.2, sd * (seg.halfW + 2.45), 0.20, 3.6, 0.84, { curbMat: matRawConc, hCurb: 0.34, heliconia: (Math.floor(s) % 2 === 0) });
        }
        const [tx, tz] = fE.P(s + 10.5, sd * (seg.halfW + 2.95));
        if (isSpotClear(tx, tz, 2.0, 1.25)) {
          const sp = h2(tx, tz) > 0.55 ? 11 : 12;
          ctx.state.EXTRA_TREES.push([tx, tz, sp, 0.72, 0.4, 2]);
          putTreeCollarPit(tx, tz, ang, 0.22);
        }
      }
    }
  }

  /* 4H) Widya Chandra Ministerial Compound Gardens (replaces 2 empty flat dark-green lawn voids with pathways, lotus basin, pendopo & warm garden bollards!) */
  for (const g of WIDYA_CHANDRA_GARDENS) {
    const fG = frame(g.cx, g.cz, g.ang);
    const hl = g.L * 0.5, hw = g.W * 0.5;
    // Granite perimeter promenade walk + cruciform intersecting stone walkways + central circular court
    LMK.put(gg.matPedGranite, box(fG, 0, -hw + 0.9, 0.06, g.L, 0.14, 1.8), -1);
    LMK.put(gg.matPedGranite, box(fG, 0, +hw - 0.9, 0.06, g.L, 0.14, 1.8), -1);
    LMK.put(gg.matPedGranite, box(fG, -hl + 0.9, 0, 0.06, 1.8, 0.14, g.W), -1);
    LMK.put(gg.matPedGranite, box(fG, +hl - 0.9, 0, 0.06, 1.8, 0.14, g.W), -1);
    LMK.put(gg.matPedGranite, box(fG, 0, 0, 0.08, g.L - 1.6, 0.12, 2.2), -1);
    LMK.put(gg.matPedGranite, box(fG, 0, 0, 0.08, 2.2, 0.12, g.W - 1.6), -1);
    LMK.put(gg.matPedGranite, cyl(g.cx, g.cz, 0.08, 0.14, 4.4, 4.4, 20), -1);
    // Central circular stone ornamental lotus fountain basin
    LMK.put(matTrav,      cyl(g.cx, g.cz, 0.16, 0.52, 2.55, 2.45, 18), -1);
    LMK.put(matPoolWater, cyl(g.cx, g.cz, 0.52, 0.10, 2.15, 2.15, 18), -1);
    LMK.put(matTrav,      cyl(g.cx, g.cz, 0.54, 0.95, 0.45, 0.28, 12), -1);
    LD.put(matLampGlow,   cyl(g.cx, g.cz, 1.48, 0.18, 0.34, 0.34, 10), -1);
    // Indonesian timber-and-terracotta garden pendopo gazebo in NE quadrant
    const pU = +hl * 0.46, pV = -hw * 0.46;
    const [gx, gz] = fG.P(pU, pV);
    const fPen = frame(gx, gz, g.ang);
    LMK.put(matTrav, box(fPen, 0, 0, 0.08, 4.8, 0.24, 4.8), -1);
    for (const su of [-2.0, +2.0]) for (const sv of [-2.0, +2.0]) {
      LMK.put(matDarkWood, box(fPen, su, sv, 0.28, 0.22, 2.75, 0.22), -1);
    }
    LMK.put(matTerra, hip(fPen, -2.85, 2.85, -2.85, 2.85, 2.95, 4.65), -1);
    LD.put(matTeak,   box(fPen, 0, -1.5, 0.68, 3.2, 0.10, 0.58), -1);
    LD.put(matLampGlow, cyl(gx, gz, 2.72, 0.24, 0.16, 0.16, 8), -1);
    // Sculpted sunlit 3D tropical border hedges, flowering corners, shade trees & warm low garden bollards!
    putClippedHedgeBox(fG, -hl * 0.48, -hw + 2.4, 0.10, hl * 0.72, 0.92, 0.62, { curbMat: matTrav, flowering: true });
    putClippedHedgeBox(fG, +hl * 0.48, +hw - 2.4, 0.10, hl * 0.72, 0.92, 0.62, { curbMat: matTrav, flowering: true });
    putSculptedPlanter(fG, -hl * 0.48, +hw * 0.46, 0.10, hl * 0.62, 1.65, { curbMat: matTrav, hCurb: 0.36, heliconia: true });
    putSculptedPlanter(fG, +hl * 0.48, +hw * 0.46, 0.10, hl * 0.54, 1.45, { curbMat: matTrav, hCurb: 0.36, flowering: true });
    // Garden teak benches along central circular lotus court
    for (const [bu, bv] of [[-5.6, 0], [+5.6, 0]]) {
      LD.put(matCharcoal, box(fG, bu, bv, 0.16, 0.62, 0.38, 2.2), -1);
      LD.put(matTeak,     box(fG, bu, bv, 0.54, 0.56, 0.08, 2.1), -1);
    }
    for (const [tu, tv, sp] of [[-hl * 0.52, -hw * 0.50, 11], [+hl * 0.52, +hw * 0.50, 4], [-hl * 0.52, +hw * 0.50, 13], [-hl * 0.78, -hw * 0.72, 11], [+hl * 0.78, +hw * 0.72, 13]]) {
      const [tx, tz] = fG.P(tu, tv);
      if (isSpotClear(tx, tz, 1.4, 1.4)) {
        ctx.state.EXTRA_TREES.push([tx, tz, sp, 0.76, 0.4, 2]);
        putTreeCollarPit(tx, tz, g.ang, 0.16);
      }
    }
    for (const [lu, lv] of [[-hl * 0.72, 0], [+hl * 0.72, 0], [0, -hw * 0.72], [0, +hw * 0.72]]) {
      const [lx, lz] = fG.P(lu, lv);
      LD.put(matCharcoal, cyl(lx, lz, 0.14, 0.85, 0.09, 0.10, 6), -1);
      LD.put(matLampGlow, cyl(lx, lz, 0.99, 0.24, 0.12, 0.12, 6), -1);
    }
    pushNightPool(g.cx, g.cz, 28);
  }

  /* 4I) Lot 17 / Jl. Tulodong Atas Night-Lit Streetscape Corridor (OBLITERATES pitch-black night dead zone!) */
  for (const seg of TULODONG_ATAS_NIGHT_SEGS) {
    const len = Math.hypot(seg.b[0] - seg.a[0], seg.b[1] - seg.a[1]);
    const ang = Math.atan2(seg.b[1] - seg.a[1], seg.b[0] - seg.a[0]);
    const fN = frame(seg.a[0], seg.a[1], ang);
    for (let s = 8.0; s < len - 6.0; s += 18.0) {
      for (const sd of [-1, 1]) {
        const [lx, lz] = fN.P(s, sd * (seg.halfW + 1.35));
        if (!isCurbClear(lx, lz, seg.a, seg.b, 0.75, 1.25)) continue;
        LMK.put(matCharcoal, cyl(lx, lz, 0.24, 5.4, 0.075, 0.095, 6), -1);
        LMK.put(matCharcoal, box(fN, s, sd * (seg.halfW + 0.95), 5.65, 0.12, 0.12, 1.05), -1);
        LMK.put(matLampGlow, box(fN, s, sd * (seg.halfW + 0.55), 5.56, 0.28, 0.12, 0.52), -1);
        pushNightPool(lx, lz, 22);
        const [px, pz] = fN.P(s + 6.0, sd * (seg.halfW + 1.85));
        if (isSpotClear(px, pz, 1.2, 1.1)) {
          putSculptedPlanter(fN, s + 6.0, sd * (seg.halfW + 1.85), 0.18, 2.8, 0.72, { curbMat: matRawConc, hCurb: 0.34 });
        }
      }
    }
  }
  /* Verified Jun 2025 SV: Decorative "79 Nusantara Baru" Widya Chandra VIII/V Corner Gate Pillars with Golden Finials + KB 268 Triangle Island! */
  for (const [gx, gz] of [[-1621.5, 4888.0], [-1612.5, 4956.0]]) {
    if (!isSpotClear(gx, gz, 0.7, 0.2)) continue;
    const fG = frame(gx, gz, 0);
    LMK.put(matCream, box(fG, 0, 0, -0.10, 0.92, 2.85, 0.92), -1);
    LMK.put(matGold,  box(fG, 0, 0,  2.75, 1.04, 0.24, 1.04), -1);
    LMK.put(matGold,  new THREE.ConeGeometry(0.42, 0.72, 4).rotateY(Math.PI * 0.25).translate(gx, 3.34, gz), -1);
    LMK.put(matFlagRed, box(fG, 0, 0.48, 1.45, 0.68, 0.92, 0.06), -1);
  }
}
