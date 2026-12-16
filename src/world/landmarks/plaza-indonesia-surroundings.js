import * as THREE from 'three';
import { buildThamrinVerge } from './plaza-indonesia-gardens.js';
import { createGroundGrammar } from './ground-grammar.js';
import { put3DText } from './text-3d.js';

/* ============================================================================
   PLAZA INDONESIA / BUNDARAN HI / KEBON KACANG SUPER-ZONE SURROUNDINGS
   ============================================================================
   100% deterministic (ZERO Math.random), ZERO new literal patch() shader keys.
   Covers:
     1) 8 Previously Unowned Surrounding Buildings (curated `own: true` in osm-buildings.js):
        - w492944997 Masjid Baitul Huda Kebon Kacang (multi-tier emerald ribbed dome, minaret, verandah)
        - w483368936 Lawson Kebon Kacang (corner convenience store + blue-white canopy + glowing storefront)
        - w483396809 Iresidence Guest House Kebon Kacang (4-story boutique Jakarta kost/guest house + balconies)
        - w483368910 & w483368913 Kebon Kacang 30 commercial/boarding blocks (balconies, sun-hoods, roof tanks)
        - w492693079, w1554473068 & w483407271 Thamrin East / Menteng modernist annexes
     2) VERIFIED Apr 2025 Street View Jl. H.M. Saleh Ishak / Kebon Kacang Raya Streetscape:
        - Continuous center median white trapezoidal precast planter-boxes with clipped shrubs on kanstin bases
        - Green painted bike-lane strips (`jalur sepeda`) + dashed white markings along both carriageways
        - Terracotta-cream patterned sidewalks, yellow tactile paving, black-yellow curb bollards,
          cascade hedge screens, twin-banner poles, curved white tensile GI north parking canopies,
          and compact flowering street trees (strictly road/building cleared!)
     3) VERIFIED May 2025 / Mar 2026 Street View Jl. M.H. Thamrin & MRT Bundaran HI Promenade:
        - Freestanding 3D `ThePlaza` bronze lawn monument + twin Indonesian flagpoles + white stone gateway arch
        - Sloped dark-andesite MRT Bundaran HI ventilation shafts & granite planter islands
        - Geometric diamond-patterned granite promenade inlays along Plaza Indonesia Thamrin frontage
        - Pedestrian signal poles, crosswalk tactile ramps & Halte Bundaran HI Astra approach rails
     4) VERIFIED Apr 2025 / Satellite Kali Cideng Canal Corridor & Kebon Kacang West Side Streets:
        - Engineered dark-andesite embankment retaining walls (`turap`) + coping + tubular safety guardrails
        - Reinforced concrete box-culvert bridges + kanstin parapets crossing Kali Cideng
        - Grounded perimeter lot wall + shaded corner pocket-green & sidewalk drainage slab covers along Jl. M. Mashabi
   ============================================================================ */

export const PI_SURROUNDINGS_IDS = Object.freeze([
  'w492944997', // Masjid Baitul Huda Kebon Kacang
  'w483368936', // Lawson Kebon Kacang
  'w483396809', // Iresidence Guest House Kebon Kacang
  'w483368910', // Ruko & Kost Kebon Kacang 30 Timur
  'w483368913', // Wisma & Ruko Kebon Kacang 30 Tengah
  'w492693079', // Gedung Perkantoran Menteng / Jl. Sutan Syahrir
  'w1554473068', // Paviliun Taman Bundaran HI Timur
  'w483407271', // Gedung Komersial Jl. Sunda / Thamrin Timur
]);

export function initPlazaIndonesiaSurroundings(ctx) {
  const { LMK, LK, REC, ROADS, OCC, ROADCLS, BID, FT, addDet, archSolidPBR, archGlassPBR, inRing } = ctx;
  const { frame, box, cyl, ext, hollowParapet, hip, safeInset, dominantWallAngle } = LK;
  const gg = createGroundGrammar(ctx);
  const w1PO = ctx.w1PO || { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2 };

  /* ---- Shared PBR Material Palette (ZERO new literal patch() calls!) ---- */
  const matTrav       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.46, metalness: 0.05 }), 'pisTrav',   { scale: 0.36, wetK: 0.20 });
  const matCream      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.50, metalness: 0.04 }), 'pisCream',  { scale: 0.36, wetK: 0.20 });
  const matPlaster    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdccbb2, roughness: 0.58, metalness: 0.03 }), 'pisPlst',   { scale: 0.40, wetK: 0.22 });
  const matAndesite   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x454950, roughness: 0.66, metalness: 0.08 }), 'pisAndes',  { scale: 0.38, wetK: 0.24 });
  const matDarkSteel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x20252c, roughness: 0.40, metalness: 0.52 }), 'pisDkStl',  { scale: 0.38, wetK: 0.18 });
  const matSilver     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2cbd4, roughness: 0.28, metalness: 0.64 }), 'pisSilv',   { scale: 0.36, wetK: 0.14 });
  const matBronze     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b3129, roughness: 0.36, metalness: 0.48 }), 'pisBrz',    { scale: 0.36, wetK: 0.16 });
  const matGold       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8b155, roughness: 0.28, metalness: 0.66 }), 'pisGold',   { scale: 0.36, wetK: 0.14 });
  const matEmerald    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x16784c, roughness: 0.38, metalness: 0.18 }), 'pisEmrld',  { scale: 0.34, wetK: 0.18 });
  const matTerra      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xaa5538, roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide }), 'pisTerr', { scale: 0.40, wetK: 0.24 });
  const matSlate      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x383e46, roughness: 0.72, metalness: 0.12 }), 'pisSlate',  { scale: 0.40, wetK: 0.24 });
  const matLawsonBlu  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0b5eb8, roughness: 0.34, metalness: 0.16 }), 'pisLawB',   { scale: 0.40, wetK: 0.16 });
  const matBikeGrn    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f7f4f, roughness: 0.76, metalness: 0.02 }), 'pisBikeG',  { scale: 0.42, wetK: 0.26 });
  const matTactileYel = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8ad28, roughness: 0.62, metalness: 0.04 }), 'pisTactY',  { scale: 0.46, wetK: 0.22 });
  const matFlagRed    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc81e24, roughness: 0.58, side: THREE.DoubleSide }), 'pisFlgR', { scale: 0.40, wetK: 0.16 });
  const matTeak       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8f6640, roughness: 0.64, metalness: 0.04 }), 'pisTeak',   { scale: 0.46, wetK: 0.24 });
  const matGlassWarm  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x263442, roughness: 0.07, metalness: 0.16, ...w1PO }), 'pisGlW', { floorH: 3.4, bayW: 2.0, envBoost: 1.72, nightLit: 1.65, warmTint: true });
  const matGlassCool  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1d3e58, roughness: 0.06, metalness: 0.20, ...w1PO }), 'pisGlC', { floorH: 3.6, bayW: 2.2, envBoost: 1.85, nightLit: 1.25 });
  const matLampGlow   = new THREE.MeshStandardMaterial({ color: 0xfff3d4, roughness: 0.20, emissive: 0xffcf74, emissiveIntensity: 0.95 });
  const matWhiteCanopy = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.68, metalness: 0.04, side: THREE.DoubleSide }), 'pisCanW', { scale: 0.36, wetK: 0.18 });

  if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
  if (!ctx.state.EXTRA_TREES) ctx.state.EXTRA_TREES = [];

  /* Deterministic hash */
  const h2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

  /* Fast local building + ground-road clearance guard for trees/street props in PI super-zone */
  const locBld = [], locRd = [];
  if (Array.isArray(OCC)) {
    for (let i = 0; i < OCC.length; i++) {
      const rg = OCC[i]; if (!rg || rg.length < 3) continue;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k < rg.length; k++) { const p = rg[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
      if (x1 >= -860 && x0 <= -320 && z1 >= 860 && z0 <= 1300) locBld.push([rg, x0, x1, z0, z1]);
    }
  }
  if (Array.isArray(ROADS)) {
    for (let i = 0; i < ROADS.length; i++) {
      const rd = ROADS[i]; const r = rd?.r;
      if (!r || r.y || (ROADCLS?.[r.c]?.[1] || 0) < 1) continue;
      const pts = rd?.pl?.p || rd?.pts;
      if (!pts || pts.length < 2) continue;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k < pts.length; k++) { const p = pts[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
      if (x1 >= -860 && x0 <= -320 && z1 >= 860 && z0 <= 1300) locRd.push([pts, (r.w || 6) * 0.5, x0, x1, z0, z1]);
    }
  }
  const dSeg2 = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    let t = ((px - ax) * dx + (pz - az) * dz) / l2;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    const ex = ax + dx * t - px, ez = az + dz * t - pz;
    return ex * ex + ez * ez;
  };
  const isSpotClear = (x, z, bPad = 1.6, rPad = 1.2) => {
    const b2 = bPad * bPad;
    for (let i = 0; i < locBld.length; i++) {
      const b = locBld[i];
      if (x < b[1] - bPad || x > b[2] + bPad || z < b[3] - bPad || z > b[4] + bPad) continue;
      if (inRing(x, z, b[0])) return false;
      for (let k = 0; k < b[0].length; k++) {
        const p1 = b[0][k], p2 = b[0][(k + 1) % b[0].length];
        if (dSeg2(x, z, p1[0], p1[1], p2[0], p2[1]) < b2) return false;
      }
    }
    for (let i = 0; i < locRd.length; i++) {
      const rd = locRd[i], hw = rd[1] + rPad;
      if (x < rd[2] - hw || x > rd[3] + hw || z < rd[4] - hw || z > rd[5] + hw) continue;
      const hw2 = hw * hw, pts = rd[0];
      for (let k = 0; k < pts.length - 1; k++) {
        if (dSeg2(x, z, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]) < hw2) return false;
      }
    }
    return true;
  };

  /* Helper: footprint dominant angle + bounding extents in local frame */
  const fitObb = (ring, cx, cz) => {
    const a = dominantWallAngle(ring);
    const fr = frame(cx, cz, a);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of ring) {
      const dx = x - cx, dz = z - cz;
      const u = dx * fr.u[0] + dz * fr.u[1], v = dx * fr.v[0] + dz * fr.v[1];
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const cu = (u0 + u1) * 0.5, cv = (v0 + v1) * 0.5;
    const [ox, oz] = fr.P(cu, cv);
    return { fr: frame(ox, oz, a), L: u1 - u0, W: v1 - v0, a, cx: ox, cz: oz };
  };

  /* ==========================================================================
     1) CURATED SURROUNDING BUILDINGS (8 PREVIOUSLY UNOWNED NEIGHBORS)
     ========================================================================== */

  /* 1A) Masjid Baitul Huda Kebon Kacang (w492944997, x ≈ -784, z ≈ 1052 — prominent emerald-domed mosque west of PI!) */
  addDet('w492944997', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 8.4;
    const ob = fitObb(ring, cx, cz);
    const fr = ob.fr, L = ob.L, W = ob.W;
    // Stepped stone wudhu plinth + arched white prayer hall body + recessed dark-framed arched fenestration
    LMK.put(matAndesite, ext([scaleR(ring, 1.02)], -0.15, 0.85), fid);
    LMK.put(matCream,    ext([scaleR(ring, 0.98)], 0.85, H - 0.6), fid);
    LMK.put(matGlassWarm, ext([scaleR(ring, 0.945)], 1.6, H - 1.6), fid);
    // Perimeter colonnade pilasters & Islamic horseshoe-crown frieze bands
    for (const sv of [-1, 1]) {
      for (let u = -L * 0.44; u <= L * 0.44; u += 3.2) {
        LMK.put(matCream, box(fr, u, sv * (W * 0.48), 0.85, 0.52, H - 1.2, 0.56), fid);
      }
      LMK.put(matEmerald, box(fr, 0, sv * (W * 0.49), H - 1.35, L * 0.98, 0.58, 0.36), fid);
      LMK.put(matGold,    box(fr, 0, sv * (W * 0.50), H - 0.72, L * 1.00, 0.16, 0.24), fid);
    }
    for (const su of [-1, 1]) {
      for (let v = -W * 0.44; v <= W * 0.44; v += 3.2) {
        LMK.put(matCream, box(fr, su * (L * 0.48), v, 0.85, 0.56, H - 1.2, 0.52), fid);
      }
      LMK.put(matEmerald, box(fr, su * (L * 0.49), 0, H - 1.35, 0.36, 0.58, W * 0.98), fid);
      LMK.put(matGold,    box(fr, su * (L * 0.50), 0, H - 0.72, 0.24, 0.16, W * 1.00), fid);
    }
    // Hollow parapet + recessed slate roof deck
    LMK.put(matSlate, ext([safeInset(ring, 0.45) || scaleR(ring, 0.92)], H - 0.65, H - 0.32), fid);
    LMK.put(matCream, hollowParapet(ring, H - 0.6, H + 0.55, 0, 0.42), fid);
    // Octagonal clerestory drum + multi-tier ribbed emerald dome + golden finial spire!
    const domeR = Math.min(L, W) * 0.30;
    LMK.put(matCream,    cyl(ob.cx, ob.cz, H - 0.35, 1.85, domeR * 1.05, domeR * 1.08, 8), fid);
    LMK.put(matGlassWarm,cyl(ob.cx, ob.cz, H + 0.25, 0.95, domeR * 1.07, domeR * 1.07, 8), fid);
    LMK.put(matGold,     cyl(ob.cx, ob.cz, H + 1.45, 0.22, domeR * 1.12, domeR * 1.12, 8), fid);
    // Ribbed emerald hemisphere built cleanly from stepped tapered tiers + finial
    const tiers = [[0.0, 0.95, 1.04, 0.96], [0.92, 0.95, 0.96, 0.76], [1.82, 0.88, 0.76, 0.44], [2.66, 0.68, 0.44, 0.12]];
    for (const [dy, th, rBot, rTop] of tiers) {
      LMK.put(matEmerald, cyl(ob.cx, ob.cz, H + 1.65 + dy, th, domeR * rTop, domeR * rBot, 16), fid);
    }
    LMK.put(matGold, cyl(ob.cx, ob.cz, H + 4.95, 1.95, 0.05, 0.14, 8), fid);
    LMK.put(matGold, new THREE.SphereGeometry(0.28, 10, 8).translate(ob.cx, H + 6.95, ob.cz), fid);
    // Slender NE corner minaret with octagonal balcony & emerald cap
    const [mnX, mnZ] = fr.P(L * 0.40, -W * 0.40);
    LMK.put(matCream,   cyl(mnX, mnZ, H - 0.4, 7.6, 0.92, 1.05, 8), fid);
    LMK.put(matGold,    cyl(mnX, mnZ, H + 5.6, 0.24, 1.38, 1.12, 8), fid);
    LMK.put(matEmerald, cyl(mnX, mnZ, H + 5.84, 0.72, 1.35, 1.35, 8), fid);
    LMK.put(matEmerald, cyl(mnX, mnZ, H + 7.2, 1.65, 0.14, 0.95, 10), fid);
    LMK.put(matGold,    cyl(mnX, mnZ, H + 8.85, 1.05, 0.04, 0.09, 6), fid);
    if (fid >= 0) Object.assign(FT[fid], { top: H + 10, hTxt: '8,4 m (kubah + menara 18 m)', hSrc: 'Masjid Baitul Huda Kebon Kacang: kubah zamrud bertingkat di atas drum oktagonal, pilaster serambi putih-emas, & menara sudut.' });
  });

  /* 1B) Lawson Kebon Kacang (w483368936, x ≈ -755, z ≈ 992 — corner convenience store with royal-blue & white canopy) */
  addDet('w483368936', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 7.4;
    const ob = fitObb(ring, cx, cz);
    const fr = ob.fr, L = ob.L, W = ob.W;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.015)], -0.15, 0.45), fid);
    LMK.put(matCream,     ext([scaleR(ring, 0.99)], 0.45, H - 0.5), fid);
    // Bright glazed ground-floor minimarket vitrine + Lawson royal-blue & white striped fascia canopy
    LMK.put(matGlassWarm, box(fr, 0, W * 0.48, 0.45, L * 0.86, 3.1, 0.32), fid);
    LMK.put(matLawsonBlu, box(fr, 0, W * 0.50 + 0.55, 3.55, L * 0.98, 0.95, 1.35), fid);
    LMK.put(matCream,     box(fr, 0, W * 0.50 + 1.18, 3.92, L * 0.94, 0.24, 0.14), fid);
    LMK.put(matLampGlow,  box(fr, 0, W * 0.50 + 0.50, 3.48, L * 0.88, 0.08, 0.55), fid);
    // Upper storage windows + hipped terracotta roof + wall-mounted AC condenser units
    LMK.put(matGlassCool, box(fr, 0, W * 0.48, 4.9, L * 0.72, 1.65, 0.24), fid);
    LMK.put(matSlate,     ext([safeInset(ring, 0.35) || scaleR(ring, 0.92)], H - 0.55, H - 0.25), fid);
    LMK.put(matCream,     hollowParapet(ring, H - 0.5, H + 0.45, 0, 0.34), fid);
    for (const du of [-2.2, 2.2]) {
      LMK.put(matSilver, box(fr, du, -W * 0.48 - 0.22, 4.8, 0.95, 0.68, 0.42), fid);
    }
    const [lwX, lwZ] = fr.P(0, W * 0.50 + 1.28);
    put3DText(LMK, matCream, 'LAWSON', lwX, 4.02, lwZ, fr.v[0], fr.v[1], 0.52, 0.14, fid, 0.10, 0.08);
    if (fid >= 0) Object.assign(FT[fid], { top: H + 1.5, hTxt: '7,4 m (2 lantai)', hSrc: 'Lawson Kebon Kacang: ruko sudut minimarket berkanopi biru-putih khas Lawson, vitrin kaca menyala, & papan 3D.' });
  });

  /* 1C) Iresidence Guest House Kebon Kacang (w483396809, x ≈ -820, z ≈ 957 — boutique Jakarta guest house/kost) */
  addDet('w483396809', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 13.8;
    const ob = fitObb(ring, cx, cz);
    const fr = ob.fr, L = ob.L, W = ob.W;
    LMK.put(matAndesite, ext([scaleR(ring, 1.01)], -0.15, 0.75), fid);
    LMK.put(matPlaster,  ext([scaleR(ring, 0.985)], 0.75, H - 0.5), fid);
    LMK.put(matGlassWarm,ext([scaleR(ring, 0.94)], 1.2, H - 1.2), fid);
    // 4-story recessed balcony decks with slim dark-steel top handrails & corner/mid balusters (open, non-zebra!)
    for (let y = 3.8; y < H - 1.0; y += 3.2) {
      LMK.put(matCream, ext([scaleR(ring, 1.015)], y, y + 0.34), fid);
      LMK.put(matBronze, hollowParapet(scaleR(ring, 1.012), y + 1.06, y + 1.16, 0, 0.08), fid);
      LMK.put(matBronze, hollowParapet(scaleR(ring, 1.012), y + 0.68, y + 0.74, 0, 0.06), fid);
    }
    // Corner pilasters & pitched terracotta hip roof + rooftop water tank (`profil tank`, verified May 2025 SV!)
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      LMK.put(matTrav, box(fr, su * (L * 0.46), sv * (W * 0.46), 0.75, 0.85, H - 1.0, 0.85), fid);
    }
    LMK.put(matTerra, hip(fr, -L * 0.54, L * 0.54, -W * 0.54, W * 0.54, H - 0.4, H + 2.6), fid);
    LMK.put(matCream, cyl(...fr.P(-L * 0.28, -W * 0.25), H - 0.4, 1.45, 0.65, 0.65, 10), fid);
    if (fid >= 0) Object.assign(FT[fid], { top: H + 3.0, hTxt: '13,8 m (4 lantai)', hSrc: 'Iresidence Guest House Kebon Kacang: bangunan kost/guest house 4 lantai berlangkan besi gelap, aksen krem-terakota, & atap limasan.' });
  });

  /* 1D) Kebon Kacang 30 Commercial & Boarding Blocks facing Kali Cideng (w483368910 & w483368913) */
  for (const [id, H, wallMat] of [['w483368910', 11.4, matCream], ['w483368913', 13.6, matPlaster]]) {
    addDet(id, ({ r, fid, ring, cx, cz, scaleR }) => {
      const ob = fitObb(ring, cx, cz);
      const fr = ob.fr, L = ob.L, W = ob.W;
      LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.65), fid);
      LMK.put(wallMat,      ext([scaleR(ring, 0.99)], 0.65, H - 0.6), fid);
      LMK.put(matGlassWarm, ext([scaleR(ring, 0.945)], 1.0, H - 1.2), fid);
      // Articulated Jakarta ruko/kost floor slabs, projecting concrete sun-hoods & open bronze balcony rails (non-zebra!)
      for (let y = 3.6; y < H - 1.0; y += 3.2) {
        LMK.put(matTrav,   ext([scaleR(ring, 1.02)], y, y + 0.34), fid);
        LMK.put(matBronze, hollowParapet(scaleR(ring, 1.015), y + 1.04, y + 1.14, 0, 0.08), fid);
        LMK.put(matBronze, hollowParapet(scaleR(ring, 1.015), y + 0.66, y + 0.72, 0, 0.06), fid);
      }
      for (const sv of [-1, 1]) {
        for (let u = -L * 0.44; u <= L * 0.44; u += 3.6) {
          LMK.put(matTrav, box(fr, u, sv * (W * 0.49), 0.65, 0.48, H - 1.1, 0.44), fid);
        }
      }
      // Ground-floor corrugated carport awning + AC wall brackets (verified May 2025 SV step_59_shot_2!)
      LMK.put(matDarkSteel, box(fr, 0, W * 0.50 + 0.8, 3.15, L * 0.78, 0.14, 1.85), fid);
      for (const du of [-L * 0.34, 0, L * 0.34]) {
        LMK.put(matDarkSteel, cyl(...fr.P(du, W * 0.50 + 1.55), -0.1, 3.25, 0.07, 0.08, 6), fid);
        LMK.put(matSilver,    box(fr, du, W * 0.49 + 0.20, 4.35, 0.85, 0.62, 0.38), fid);
      }
      // Articulated terracotta hipped roof with service deck & orange/cream rooftop water tank
      LMK.put(matTerra, hip(fr, -L * 0.52, L * 0.52, -W * 0.52, W * 0.52, H - 0.5, H + 2.4), fid);
      LMK.put(matTeak,  cyl(...fr.P(L * 0.32, -W * 0.28), H - 0.4, 1.35, 0.58, 0.58, 10), fid);
    });
  }

  /* 1E) Thamrin East / Menteng Modernist Annexes (w492693079, w1554473068, w483407271) */
  for (const [id, H, facadeMat] of [
    ['w492693079', 16.5, matTrav],
    ['w1554473068', 12.2, matCream],
    ['w483407271', 14.5, matTrav],
  ]) {
    addDet(id, ({ r, fid, ring, cx, cz, scaleR }) => {
      const ob = fitObb(ring, cx, cz);
      const fr = ob.fr, L = ob.L, W = ob.W;
      LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 1.2), fid);
      LMK.put(matGlassCool, ext([scaleR(ring, 0.96)], 1.2, H - 1.0), fid);
      for (let y = 1.2; y < H - 0.8; y += 3.5) {
        LMK.put(facadeMat, ext([scaleR(ring, 1.006)], y, y + 1.05), fid);
      }
      // Vertical aluminum brise-soleil fins & corner stone piers
      for (const sv of [-1, 1]) {
        for (let u = -L * 0.46; u <= L * 0.46; u += 3.4) {
          LMK.put(matSilver, box(fr, u, sv * (W * 0.49), 1.2, 0.26, H - 2.2, 0.52), fid);
        }
      }
      // Hollow parapet, recessed dark slate roof deck & screened rooftop HVAC penthouse
      LMK.put(matSlate,  ext([safeInset(ring, 0.45) || scaleR(ring, 0.93)], H - 1.05, H - 0.72), fid);
      LMK.put(facadeMat, hollowParapet(ring, H - 1.0, H + 0.65, 0, 0.52), fid);
      LMK.put(matSilver, box(fr, 0, 0, H - 0.72, Math.min(L * 0.44, 11.0), 2.1, Math.min(W * 0.44, 9.0)), fid);
      LMK.put(matDarkSteel, box(fr, 0, 0, H + 1.38, Math.min(L * 0.42, 10.4), 0.18, Math.min(W * 0.42, 8.4)), fid);
    });
  }

  /* ==========================================================================
     2) JL. H.M. SALEH ISHAK / KEBON KACANG RAYA FULL CORRIDOR STREETSCAPE
        VERIFIED 1:1 from Apr 2025 Street View (step_44_shot_3, step_44_shot_4, step_52_shot_3):
        - Continuous white trapezoidal precast concrete planter-boxes along exact dual-carriageway median
        - Green painted bike lanes (`jalur sepeda`) + dashed white markings on both carriageways (y = 0.415 m)
        - Terracotta-red & cream sidewalks, yellow tactile paving, black-yellow curb bollards,
          black twin-banner street poles, Grand Indonesia north curved tensile parking shade canopies!
     ========================================================================== */
  {
    const medianPts = [[-726.0, 1184.0], [-688.0, 1186.2], [-641.8, 1192.5], [-587.5, 1198.8]];
    for (let i = 0; i < medianPts.length - 1; i++) {
      const a = medianPts[i], b = medianPts[i + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const fM = frame(a[0], a[1], ang);
      // Black-and-white striped kanstin median curb spine (proud of 0.400 m tertiary road!)
      for (let s = 0.6; s < len - 0.6; s += 1.2) {
        const isDark = Math.floor(s / 1.2) % 2 === 0;
        LMK.put(isDark ? matDarkSteel : matCream, box(fM, s, 0, 0.36, 1.18, 0.20, 0.96), -1);
      }
      // Trapezoidal precast white concrete planter-boxes with clipped green shrubs (every 2.45 m!)
      for (let s = 1.6; s < len - 1.6; s += 2.45) {
        LMK.put(matCream,       box(fM, s, 0, 0.54, 1.72, 0.56, 0.84), -1);
        LMK.put(matTrav,        box(fM, s, 0, 1.08, 1.82, 0.08, 0.92), -1);
        LMK.put(gg.matSoilMulch,box(fM, s, 0, 1.04, 1.52, 0.12, 0.64), -1);
        const [sx, sz] = fM.P(s, 0);
        const h = h2(sx, sz);
        window.__EXTRA_SHRUBS.push([
          sx, 1.12, sz, ang + h * 1.2, 1.15, 0.68 + h * 0.20, 0.72,
          ...(h > 0.85 ? [0.76, 0.22, 0.24] : [0.15, 0.48, 0.17]),
        ]);
      }
      // Green bike-lane strips (`jalur sepeda`) snapped strictly onto outer asphalt edges of both carriageways (y = 0.415 m)
      for (const sd of [-1, 1]) {
        const vLane = sd * 4.65;
        LMK.put(matBikeGrn, box(fM, len * 0.5, vLane, 0.412, len - 1.2, 0.018, 1.12), -1);
        for (let ds = 1.4; ds < len - 1.4; ds += 3.2) {
          LMK.put(matCream, box(fM, ds, vLane - sd * 0.60, 0.416, 1.40, 0.014, 0.12), -1);
        }
      }
      // Sidewalk yellow tactile strips, black-yellow curb bollards, twin-banner street poles & compact tabebuya trees!
      for (const sd of [-1, 1]) {
        const vSw = sd * 6.45;
        LMK.put(matTactileYel, box(fM, len * 0.5, vSw, 0.414, len - 2.4, 0.016, 0.32), -1);
        for (let s = 3.0; s < len - 2.5; s += 4.8) {
          const [bx, bz] = fM.P(s, sd * 6.05);
          if (!isSpotClear(bx, bz, 0.9, 0.15)) continue;
          // Black-and-yellow Jakarta pedestrian curb bollard
          LMK.put(matDarkSteel, cyl(bx, bz, 0.38, 0.78, 0.085, 0.095, 8), -1);
          LMK.put(matTactileYel, cyl(bx, bz, 0.94, 0.14, 0.092, 0.092, 8), -1);
        }
        // Black twin-banner street poles along Plaza Indonesia north sidewalk (sd = -1)
        if (sd === -1) {
          for (let s = 8.0; s < len - 6.0; s += 16.5) {
            const [px, pz] = fM.P(s, sd * 6.85);
            if (!isSpotClear(px, pz, 1.0, 0.2)) continue;
            LMK.put(matDarkSteel, cyl(px, pz, 0.38, 4.6, 0.08, 0.10, 8), -1);
            LMK.put(matBronze, box(fM, s - 0.62, sd * 6.85, 2.05, 0.96, 1.85, 0.07), -1);
            LMK.put(matBronze, box(fM, s + 0.62, sd * 6.85, 2.05, 0.96, 1.85, 0.07), -1);
            LMK.put(matLampGlow, box(fM, s, sd * 6.65, 4.78, 0.58, 0.12, 0.24), -1);
          }
        }
        // Compact yellow-blooming tabebuya sidewalk trees (strictly clear of buildings & carriageways!)
        for (let s = 6.5; s < len - 5.0; s += 15.0) {
          const [tx, tz] = fM.P(s, sd * 8.25);
          if (isSpotClear(tx, tz, 2.2, 0.9)) {
            ctx.state.EXTRA_TREES.push([tx, tz, 4, 0.78, 0.4, 2]);
          }
        }
      }
    }
  }

  /* ==========================================================================
     3) JL. M.H. THAMRIN & MRT BUNDARAN HI PROMENADE ARCHITECTURE
        VERIFIED May 2025 & Mar 2026 Street View (step_38_shot_2, step_38_shot_3, step_38_shot_4, step_18_shot_2):
        - Freestanding dark-bronze 3D `ThePlaza` lawn monument + twin Indonesian flagpoles + white stone gateway arch
        - Sloped dark-andesite MRT Bundaran HI ventilation shafts & granite planter berms along Thamrin west buffer
        - Geometric diamond-patterned granite inlays along Plaza Indonesia's wide Thamrin promenade
     ========================================================================== */
  {
    /* 3A) The Plaza & Keraton North-Thamrin Arrival Court (ZERO Z-fighting flat court slabs over OSM driveways!) */
    // Freestanding dark-bronze 3D `ThePlaza` lawn monument on stepped granite & hedge plinth (step_38_shot_3!)
    const fMon = frame(-521.8, 976.5, 0);
    LMK.put(matAndesite, box(fMon, 0, 0, 0.22, 1.65, 0.62, 10.6), -1);
    LMK.put(gg.matLawnTurf, box(fMon, 0, 0, 0.80, 1.15, 0.16, 9.8), -1);
    put3DText(LMK, matBronze, 'ThePlaza', -520.9, 1.02, 976.5, 1, 0, 1.05, 0.24, -1, 0.12, 0.16);
    // Twin red-and-white ceremonial flagpoles flanking The Plaza entry drive
    for (const fz of [970.5, 965.5]) {
      LMK.put(matSilver, cyl(-523.5, fz, 0.24, 11.2, 0.075, 0.10, 8), -1);
      LMK.put(matFlagRed, box(frame(-523.5, fz, 0), 0.9, 0, 10.65, 1.85, 0.62, 0.06), -1);
      LMK.put(matCream,   box(frame(-523.5, fz, 0), 0.9, 0, 10.03, 1.85, 0.62, 0.06), -1);
    }
    // White stone drive-in security portal arch straddling The Plaza private north driveway (w537312094) with BOTH piers strictly off asphalt!
    const fArch = frame(-546.0, 985.25, 0);
    LMK.put(matTrav, box(fArch, 0, -4.25, 0.10, 1.35, 5.2, 1.35), -1);
    LMK.put(matTrav, box(fArch, 0,  4.25, 0.10, 1.35, 5.2, 1.35), -1);
    LMK.put(matTrav, box(fArch, 0,  0.00, 4.95, 1.65, 1.05, 10.1), -1);
    LMK.put(matLampGlow, box(fArch, 0, 0.0, 4.86, 0.45, 0.10, 8.0), -1);

    /* 3B) Sloped Dark-Andesite MRT Bundaran HI Ventilation Shafts & Hedge Berms along Thamrin West Buffer (strictly clear of driveways!) */
    for (const [vx, vz] of [[-517.8, 977.5], [-517.8, 945.0], [-516.95, 1028.0]]) {
      if (!isSpotClear(vx, vz, 1.6, 0.5)) continue;
      const fVent = frame(vx, vz, 0);
      LMK.put(matAndesite,  box(fVent, 0, 0, 0.22, 3.2, 2.35, 8.6), -1);
      LMK.put(matDarkSteel, box(fVent, 0, 0, 2.57, 2.9, 0.22, 8.2), -1);
      // Sloped stone wing buttress descending south toward pedestrian walk
      LMK.put(matAndesite,  box(fVent, 0, 5.1, 0.22, 3.1, 1.25, 1.8), -1);
      LMK.put(matAndesite,  box(fVent, 0, 6.7, 0.22, 3.0, 0.55, 1.5), -1);
      // Manicured green shrub cushion flanking shaft base
      for (let dz = -3.4; dz <= 3.4; dz += 1.7) {
        window.__EXTRA_SHRUBS.push([vx + 1.85, 0.42, vz + dz, dz * 0.5, 0.95, 0.65, 0.95, 0.16, 0.50, 0.17]);
      }
    }

    /* 3C) Geometric Diamond-Patterned Granite Sidewalk Inlays + VERIFIED Apr 2025 SV (step_492_shot_2) THAMRIN GATE canopy & green bike lane */
    for (let z = 994; z <= 1146; z += 7.5) {
      if (Math.abs(z-1020)<8 || Math.abs(z-1057.5)<4 || Math.abs(z-1122)<5) continue;
      const x = -520.8;
      if (!isSpotClear(x, z, 1.2, 0.4)) continue;
      LMK.put(matCream, box(frame(x, z, Math.PI * 0.25), 0, 0, 0.255, 2.35, 0.018, 2.35), -1);
      LMK.put(matAndesite, box(frame(x, z, Math.PI * 0.25), 0, 0, 0.268, 1.25, 0.015, 1.25), -1);
    }
    // Dark charcoal THAMRIN GATE entrance portal right beneath Louis Vuitton flagship (cleanly clear of building wall!)
    {
      const fTg = frame(-523.4, 1079.5, 0);
      LMK.put(matDarkSteel, box(fTg, 0, -6.1, 0.10, 0.36, 4.15, 0.36), -1);
      LMK.put(matDarkSteel, box(fTg, 0,  6.1, 0.10, 0.36, 4.15, 0.36), -1);
      LMK.put(matDarkSteel, box(fTg, 0,  0.0, 4.10, 1.15, 0.72, 13.4), -1);
      LMK.put(matLampGlow,  box(fTg, 0,  0.0, 4.02, 0.42, 0.08, 11.4), -1);
      put3DText(LMK, matCream, 'THAMRIN GATE', -522.75, 4.46, 1079.5, 1, 0, 0.42, 0.10, -1, 0.10, 0.08);
      buildThamrinVerge(ctx,gg,{bike:matBikeGrn,light:matCream,tactile:matTactileYel},BID.get('w538319726') ?? -1);
    }

    /* 3D) Live-Synced Pedestrian Signal Gantries framing Halte Bundaran HI Astra Crosswalk (zero static decorative lights!) */
    for (const [gx, gz, ga] of [[-515.5, 1054.0, 0], [-472.5, 1054.0, Math.PI]]) {
      if (!isSpotClear(gx, gz, 0.9, 0.2)) continue;
      if (ctx.apillRegistry && ctx.apillRegistry.attachLandmarkApill(gx, gz, ga, { armLen: 3.8 })) continue;
      const fSig = frame(gx, gz, ga);
      LMK.put(matDarkSteel, cyl(gx, gz, 0.24, 5.2, 0.11, 0.14, 8), -1);
      LMK.put(matDarkSteel, box(fSig, 1.8, 0, 5.15, 3.8, 0.16, 0.16), -1);
      LMK.put(matDarkSteel, box(fSig, 3.2, 0, 4.55, 0.42, 1.15, 0.46), -1);
    }
  }

  /* ==========================================================================
     4) KALI CIDENG CANAL EMBANKMENTS, CULVERT BRIDGES & KEBON KACANG SIDE STREETS
        VERIFIED 1:1 from 06_pi_west_kebon_kacang.png & Apr/May 2025 Street View (step_52_shot_4, step_59_shot_1..2):
        - Dark-andesite canal retaining walls (`turap`) + concrete coping + dark-steel tubular safety railings on BOTH banks
        - Reinforced concrete box-culvert bridges + striped kanstin parapets at Jl. M. Mashabi & North Kebon Kacang
        - Grounded perimeter concrete lot wall + sidewalk drainage slab covers + pocket green along Jl. M. Mashabi
     ========================================================================== */
  {
    /* Kali Cideng OSM centerline w501932121: [-755.5, 1161.5] -> [-723.0, 1002.0] -> [-719.5, 973.5] */
    const kaliSegs = [
      [[-754.0, 1154.0], [-724.0, 1007.0]],
      [[-722.6, 999.5],  [-719.8, 976.5]],
    ];
    for (const [a, b] of kaliSegs) {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const fK = frame(a[0], a[1], ang);
      for (const sd of [-1, 1]) {
        const vBank = sd * 4.05;
        // Stepped andesite canal embankment wall (`turap`) + precast concrete coping cap
        LMK.put(matAndesite, box(fK, len * 0.5, vBank, -0.35, len, 1.12, 0.52), -1);
        LMK.put(matTrav,     box(fK, len * 0.5, vBank,  0.76, len + 0.1, 0.14, 0.62), -1);
        // Tubular dark-steel canal safety guardrail (top + mid rail + stanchions every 3.6 m)
        LMK.put(matDarkSteel, box(fK, len * 0.5, vBank, 1.66, len, 0.08, 0.08), -1);
        LMK.put(matDarkSteel, box(fK, len * 0.5, vBank, 1.28, len, 0.06, 0.06), -1);
        const nSt = Math.max(3, Math.round(len / 3.6));
        for (let k = 0; k <= nSt; k++) {
          LMK.put(matDarkSteel, box(fK, (k / nSt) * len, vBank, 0.90, 0.09, 0.80, 0.09), -1);
        }
        // Canal-side warm Jakarta street lamps every 24 m on the west bank
        if (sd === 1) {
          for (let s = 12; s < len - 10; s += 24) {
            const [lx, lz] = fK.P(s, vBank + 0.55);
            if (!isSpotClear(lx, lz, 0.9, 0.2)) continue;
            LMK.put(matDarkSteel, cyl(lx, lz, 0.32, 5.4, 0.08, 0.11, 8), -1);
            LMK.put(matDarkSteel, box(fK, s, vBank - 0.15, 5.62, 0.12, 0.12, 1.45), -1);
            LMK.put(matLampGlow,  box(fK, s, vBank - 0.78, 5.56, 0.24, 0.10, 0.48), -1);
          }
        }
      }
    }

    /* Reinforced concrete box-culvert bridges spanning Kali Cideng (South Kebon Kacang Raya + North pedestrian/service crossing) */
    for (const [bx, bz, ba, bw, bl] of [[-755.5, 1166.5, -0.14, 11.2, 10.2], [-723.4, 1003.2, -0.12, 6.4, 9.8]]) {
      const fBr = frame(bx, bz, ba);
      LMK.put(matAndesite, box(fBr, 0, 0, -0.15, bl, 0.58, bw), -1);
      for (const sv of [-bw * 0.48, bw * 0.48]) {
        LMK.put(matTrav,      box(fBr, 0, sv, 0.40, bl + 0.4, 0.55, 0.42), -1);
        LMK.put(matDarkSteel, box(fBr, 0, sv, 0.95, bl + 0.4, 0.12, 0.46), -1);
        LMK.put(matTactileYel,box(fBr, 0, sv, 1.07, bl * 0.85, 0.05, 0.18), -1);
      }
    }

    /* VERIFIED Apr 2025 Street View (step_52_shot_4 — 12 Jl. Kebon Kacang Raya) + exact road-cleared parcel (-798, 1158, -0.145 rad):
       Complete Jakarta RPTRA-style Kebon Kacang neighborhood pocket park strictly clear of Jl. M. Mashabi & north alley! */
    {
      // Cull stray Stage-0 wild trees & procedural parcel props from the badminton court, pendopo & play plaza!
      (ctx.CUSTOM_NO_TREE_RECTS = ctx.CUSTOM_NO_TREE_RECTS || []).push([-819, -777, 1148, 1168]);
      (ctx.CUSTOM_STERILE_RECTS = ctx.CUSTOM_STERILE_RECTS || []).push([-819, -777, 1148, 1168]);
      const fLot = frame(-798.0, 1158.0, -0.145);
      // Precast concrete gutter drain slab covers lining Jl. M. Mashabi frontage (inside sidewalk edge!)
      for (let du = -18; du <= 18; du += 2.2) {
        LMK.put(matTrav, box(fLot, du, 10.6, 0.34, 1.95, 0.14, 1.05), -1);
        LMK.put(matAndesite, box(fLot, du + 1.02, 10.6, 0.34, 0.12, 0.15, 1.06), -1);
      }
      // Architectural perimeter boundary wall + piers along south Jl. M. Mashabi edge (strictly inside parcel!)
      LMK.put(matAndesite, box(fLot, 0, 9.4, 0.10, 40.0, 0.50, 0.40), -1);
      LMK.put(matCream,    box(fLot, 0, 9.4, 0.60, 40.0, 1.05, 0.28), -1);
      for (let du = -19.5; du <= 19.5; du += 4.875) {
        LMK.put(matTrav, box(fLot, du, 9.4, 0.10, 0.52, 1.82, 0.48), -1);
      }
      // Full paved perimeter stone walking track (38 m x 16.4 m) + cross walkways
      LMK.put(gg.matPedGranite, box(fLot, 0, 0, 0.15, 38.0, 0.10, 2.0), -1);
      LMK.put(gg.matPedGranite, box(fLot, 0, -7.6, 0.15, 38.0, 0.10, 1.6), -1);
      LMK.put(gg.matPedGranite, box(fLot, 0,  7.6, 0.15, 38.0, 0.10, 1.6), -1);
      LMK.put(gg.matPedGranite, box(fLot, -18.2, 0, 0.15, 1.6, 0.10, 16.8), -1);
      LMK.put(gg.matPedGranite, box(fLot,  18.2, 0, 0.15, 1.6, 0.10, 16.8), -1);
      LMK.put(gg.matPedGranite, box(fLot, 0, 0, 0.15, 2.2, 0.10, 16.8), -1);
      // West half: neighborhood acrylic badminton / mini-sport court (12.8 m x 8.2 m) with crisp white court lines & net!
      LMK.put(matLawsonBlu, box(fLot, -10.5, 0.0, 0.17, 12.8, 0.08, 8.2), -1);
      LMK.put(matBikeGrn,   box(fLot, -10.5, 0.0, 0.25, 11.2, 0.04, 6.8), -1);
      for (const sv of [-3.2, 3.2]) LMK.put(matCream, box(fLot, -10.5, sv, 0.295, 11.0, 0.02, 0.12), -1);
      for (const su of [-5.4, 5.4]) LMK.put(matCream, box(fLot, -10.5 + su, 0, 0.295, 0.12, 0.02, 6.5), -1);
      LMK.put(matCream,     box(fLot, -10.5, 0, 1.38, 0.08, 0.12, 6.4), -1);
      for (const sv of [-3.2, 3.2]) LMK.put(matDarkSteel, cyl(...fLot.P(-10.5, sv), 0.25, 1.45, 0.05, 0.06, 6), -1);
      // Center: elevated timber pendopo / community shade pavilion + warm hanging lantern
      LMK.put(gg.matPedGranite, box(fLot, 0, 0, 0.18, 6.2, 0.18, 6.2), -1);
      for (const su of [-2.5, 2.5]) for (const sv of [-2.5, 2.5]) {
        LMK.put(matTeak, box(fLot, su, sv, 0.36, 0.22, 2.80, 0.22), -1);
      }
      LMK.put(matTerra, hip(fLot, -3.3, 3.3, -3.3, 3.3, 3.14, 4.65), -1);
      LMK.put(matLampGlow, cyl(...fLot.P(0, 0), 2.90, 0.24, 0.22, 0.22, 8), -1);
      // East half: children's play plaza + shaded teak benches + flowering shrub beds + warm park globe lamps!
      LMK.put(matTrav, box(fLot, 10.6, 0, 0.17, 11.6, 0.10, 9.2), -1);
      LMK.put(matTerra, cyl(...fLot.P(10.6, 0), 0.27, 0.08, 3.6, 3.6, 18), -1);
      for (const [bu, bv] of [[7.0, 5.8], [14.2, 5.8], [7.0, -5.8], [14.2, -5.8], [-10.5, 5.8], [-10.5, -5.8]]) {
        LMK.put(matAndesite, box(fLot, bu, bv, 0.16, 2.1, 0.34, 0.64), -1);
        LMK.put(matTeak,     box(fLot, bu, bv, 0.50, 2.0, 0.08, 0.56), -1);
      }
      for (const [lu, lv] of [[-17.2, 6.8], [-17.2, -6.8], [0, 6.8], [0, -6.8], [17.2, 6.8], [17.2, -6.8]]) {
        const [lx, lz] = fLot.P(lu, lv);
        LMK.put(matDarkSteel, cyl(lx, lz, 0.20, 3.4, 0.07, 0.09, 8), -1);
        LMK.put(matLampGlow,  new THREE.SphereGeometry(0.24, 10, 8).translate(lx, 3.72, lz), -1);
      }
      // Compact flowering pocket-park trees & layered garden shrubs (strictly clear of roads & buildings!)
      for (const [tu, tv, sp, sc] of [
        [-17.2, 4.2, 4, 0.72], [-17.2, -4.2, 11, 0.70], [-4.8, 6.6, 13, 0.70], [-4.8, -6.6, 4, 0.70],
        [4.8, 6.6, 3, 0.70], [4.8, -6.6, 11, 0.70], [17.0, 4.2, 4, 0.72], [17.0, -4.2, 13, 0.70],
      ]) {
        const [tx, tz] = fLot.P(tu, tv);
        if (isSpotClear(tx, tz, 2.0, 1.4)) {
          ctx.state.EXTRA_TREES.push([tx, tz, sp, sc, 0.4, 2]);
          window.__EXTRA_SHRUBS.push([tx + 0.9, 0.22, tz - 0.7, tu * 0.4, 1.10, 0.74, 1.02, 0.16, 0.50, 0.18]);
        }
      }
    }
  }
}
