/* ============================================================================
   ASHTA DISTRICT 8 + 25HOURS HOTEL THE ODDBIRD (District 8, SCBD Lot 28 / Jl. Senopati)
   ============================================================================
   Evidence (Gate 1, 2026-12-09):
     - OSM w498714775 is "District 8 Residential Tower 3", h 138, 34 levels. Skyscraper Center
       lists it under the same record (22646) as 25hours Hotel The Oddbird, opened 22 Nov 2024;
       the press releases put the tower directly above ASHTA Mall. VERIFIED. The tower used to be
       capped at 24 m as a mall block; it now stands at its full 138 m on the ASHTA podium.
     - ASHTA has no OSM footprint. Google Maps satellite (2026 imagery) shows the tenant pins
       (Flix, Common Grounds, Angsley, Hiyoko, Coffee Academics, Saturdays...) on the low roofs
       north of the hotel tower and on the hotel and Eternity podia: the north wing and the
       connector are INFERRED from those low roofs; the podium height is INFERRED (one review
       calls ASHTA a four-storey retail podium).
     - Street View Jun 2025, Jl. Senopati at the District 8 driveway: the old south wing stood
       on the drop-off drive (OSM service roads). That space is the drive, a low black granite
       water wall lettered THE COFFEE ACADEMICS, palms at the tower base (VERIFIED). The ASHTA
       grey perforated screen with vertical ASHTA letters and the tenant pylon sit on the
       Eternity podium corner right of the drive (VERIFIED position, screen extent INFERRED).
     - Alex's SCBD Lobby photos (black steel louver canopy, 3D ASHTA, stepped basalt fountain):
       the lobby faces SCBD, so canopy, SCBD LOBBY portal and fountain sit on the north wing.
       Fountain spot INFERRED. Pedestrian canopy, flanking timber palm seats
       and stepped water jets: https://manual.co.id/article/ashta-district-8/
       and https://dynamic-media-cdn.tripadvisor.com/media/photo-o/33/41/3b/46/caption.jpg
       Separate drive with perforated facade: PANI investor deck p.10
       https://storage.googleapis.com/panifiles/pdf/company_presentation_PT_PIK2_Tbk_July_2023.pdf#page=10
       The 2021 lobby panorama CIHM0ogKEICAgIDy5eLxhQE corroborates an
       open axis with substantial piers, not surveyed exterior dimensions.
     - Level 8 rooftop garden (Manual.co.id): which roof carries it is UNKNOWN; it is kept on
       the low north wing and connector roofs (INFERRED). Hotel crown signage UNKNOWN, omitted.
   ============================================================================ */
import * as THREE from 'three';
import { ASHTA_FRONT, ASHTA_BASES, ashtaBaseRing } from './ashta-podium-plan.js';
import { buildAshtaWalk, buildOddbirdReturn } from './ashta-terraces.js';
import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { build3DChannelTextGeo } from './text-3d.js';

export const ASHTA_PLAN = {
  hotelId: 'w498714775',
  hotel: { H: 138, podiumH: 20.4, shaftInset: 1.8, floorH: 3.4 },
  /* registered footprints of the synthetic ASHTA volumes, world XZ */
  wings: Object.fromEntries(Object.entries(ASHTA_BASES).map(([id,base])=>[id,ashtaBaseRing(base)])),
  northFrame: ASHTA_FRONT,
  scbdFountain: { u: 0, v: -25.6, w: 7.6, d: 3.8 },
  /* island between the drive's way out (z 5108..5116) and its way in (turning west at z 5125..5130) */
  waterWall: { cx: -2310, cz: 5118.5, ang: 0.21, L: 24, T: 0.9, H: 1.9 },
  forecourtPalms: [[-2313, 5104.5], [-2305, 5105.5], [-2297, 5107.0]],
  eternity: {
    id: 'w513330878',
    ring: [[-2270, 5087.5], [-2280, 5136], [-2239, 5144], [-2229.5, 5095.5]],
    screenOff: 1.1, y0: 5.6, y1: 19.6, westLen: 22, southLen: 14,
  },
  totem: [-2283.0, 5134.6],
};


export function buildAshtaDistrict8(ctx, deps, { fid, cx, cz, ring }) {
  const { frame, hollowParapet } = ctx.LK;
  const { LMK, REC, box, cyl, ext, archSolidPBR, archGlassPBR, matAndesite, w1PO } = ctx;
  const {
    rectFrameOf, insetRing, outsetRing, hollowRimMiter, recessedShell,
    putFrame3DText, pushWindTree, extShapeOnFrame, hitsScbdRoad,
    matAshtaTrav, matAshtaBasalt, matAshtaGlass, matAshtaBrass, matWarmDeck,
    matScbdDark, matScbdWhite, matScbdRimWarm, mat3DWhite, mat3DGold, mat3DRed,
    matWarmBulb, matSoftEave, matCafeGlass, matWaterRef, matFountainAmb, matCapWarmWash,
  } = deps;

  const LD = LMK;

  /* ---- Dedicated ASHTA PBR Palette (ZERO new literal patch() shader keys!) ---- */
  const matPerfBronze  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.42, metalness: 0.48 }), 'ashPrf', { scale: 0.24, wetK: 0.18 });
  const matPerfGrey    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8b9096, roughness: 0.48, metalness: 0.38 }), 'ashPrG', { scale: 0.24, wetK: 0.18 });
  const matTimberDeck  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa4774c, roughness: 0.64, metalness: 0.04 }), 'ashTmb', { scale: 0.34, wetK: 0.22 });
  const matSoffitWood  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8a5c35, roughness: 0.58, metalness: 0.04 }), 'ashSft', { scale: 0.38, wetK: 0.16 });
  const matLawnBright  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x458034, roughness: 0.84, metalness: 0.02 }), 'ashLwn', { scale: 0.48, wetK: 0.20 });
  const matPlanterSoil = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.90, metalness: 0.02 }), 'ashSol', { scale: 0.44, wetK: 0.28 });
  const matPlazaDark   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3c4048, roughness: 0.52, metalness: 0.08 }), 'ashPlD', { scale: 0.28, wetK: 0.24 });
  const matPlazaLight  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x70757e, roughness: 0.48, metalness: 0.06 }), 'ashPlL', { scale: 0.28, wetK: 0.22 });
  const matGraniteCurb = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.52, metalness: 0.04 }), 'ashCrb', { scale: 0.34, wetK: 0.18 });
  const matUmbrellaTan = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6dac4, roughness: 0.76, metalness: 0.02 }), 'ashUmb', { scale: 0.44, wetK: 0.20 });
  const matTerracotta  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb66040, roughness: 0.62, metalness: 0.04 }), 'ashTrc', { scale: 0.36, wetK: 0.20 });
  const matKitsuneGrn  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e4a38, roughness: 0.56, metalness: 0.06 }), 'ashKit', { scale: 0.36, wetK: 0.18 });
  const matBasaltWet   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.32, metalness: 0.22 }), 'ashFnt', { scale: 0.22, wetK: 0.36 });
  const matBalcGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x7ea6b8, roughness: 0.06, metalness: 0.16, ...w1PO }), 'ashBlG', { floorH: 1.4, bayW: 1.6, envBoost: 1.75, nightLit: 0.15 });
  const matMistJet     = new THREE.MeshStandardMaterial({ color: 0xeaf4f8, roughness: 0.20, metalness: 0.06, emissive: 0xffe4b8, emissiveIntensity: 0.26 });

  const addLamp = (x, z, y, r = 18.0) => {
    if (ctx.LAMPS) ctx.LAMPS.push([x, z, r]);
    // Elevated Level-8 rooftop decks (y >= 18 m) sit above ground LMAP: emit grounded warm garden bollard lanterns!
    if (y >= 18.0) {
      const yDeck = y - 2.0;
      LD.put(matScbdDark, cyl(x, z, yDeck, 0.72, 0.08, 0.09, 6), fid);
      LD.put(matWarmBulb, cyl(x, z, yDeck + 0.72, 0.24, 0.11, 0.11, 6), fid);
    }
  };

  // One native foliage batch. No cylindrical shrubs or extra rooftop
  // trees from the district-wide filler pass.
  const shrubRows=[];
  const shrub=(x,y,z,sc)=>shrubRows.push([x,y,z,x+z,sc,sc*.79,sc,.34,.49,.10,'shrubPucuk']);

  /* ---- Sculpted Sunlit 3D Planter Trough & Cloud-Pruned Foliage Helpers (ZERO black billboards!) ---- */
  const putPlanterTrough = (fr, u0, u1, v, yBase, depth = 0.95, hCurb = 0.52, { curbMat = matGraniteCurb, lush = true } = {}) => {
    const len = Math.max(1.2, u1 - u0);
    const um = (u0 + u1) * 0.5;
    LD.put(curbMat, box(fr, um, v, yBase, len, hCurb, depth), fid);
    LD.put(matPlanterSoil, box(fr, um, v, yBase + hCurb - 0.04, len - 0.24, 0.08, Math.max(0.32, depth - 0.24)), fid);
    if (!lush) return;
    const step = 1.15;
    const cnt = Math.max(1, Math.floor((len - 0.5) / step));
    for (let k = 0; k < cnt; k++) {
      const uu = u0 + 0.55 + (k + 0.5) * ((len - 1.1) / cnt);
      const [px, pz] = fr.P(uu, v + ((k % 2) ? 0.08 : -0.08));
      shrub(px,yBase+hCurb,pz,.73+(k%3)*.09);
    }
  };

  const putTreeBenchPlanter = (fr, u, v, yBase, { rOuter = 1.65, hSeat = 0.56, sp = 11, sc = 0.58 } = {}) => {
    const [tx, tz] = fr.P(u, v);
    LD.put(matBasaltWet,  cyl(tx, tz, yBase, 0.16, rOuter + 0.14, rOuter + 0.10, 14), fid);
    LD.put(matTimberDeck, cyl(tx, tz, yBase + 0.14, hSeat - 0.14, rOuter, rOuter, 14), fid);
    LD.put(matPlanterSoil, cyl(tx, tz, yBase + hSeat - 0.06, 0.09, rOuter - 0.38, rOuter - 0.38, 12), fid);
    for (let k = 0; k < 5; k++) {
      const a = k * 1.2566 + 0.3;
      const sx = tx + Math.cos(a) * (rOuter - 0.68), sz = tz + Math.sin(a) * (rOuter - 0.68);
      shrub(sx,yBase+hSeat,sz,.54);
    }
    pushWindTree(tx, tz, sp, sc, 0.25, yBase + hSeat + 0.04);
  };

  const putCafeUmbrellaSet = (fr, u, v, yBase, { rUmb = 1.42 } = {}) => {
    const [ux, uz] = fr.P(u, v);
    LD.put(matScbdDark, cyl(ux, uz, yBase, 2.38, 0.045, 0.04, 6), fid);
    LD.put(matTimberDeck, cyl(ux, uz, yBase + 0.72, 0.06, 0.56, 0.56, 8), fid);
    LD.put(matScbdDark, cyl(ux, uz, yBase, 0.72, 0.26, 0.06, 6), fid);
    LD.put(matUmbrellaTan, cyl(ux, uz, yBase + 2.24, 0.42, rUmb, 0.14, 8), fid);
    LD.put(matSoffitWood, cyl(ux, uz, yBase + 2.18, 0.06, rUmb * 0.94, rUmb * 0.94, 8), fid);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.0944 + 0.4;
      const cx0 = ux + Math.cos(a) * 0.86, cz0 = uz + Math.sin(a) * 0.86;
      LD.put(matTimberDeck, cyl(cx0, cz0, yBase + 0.42, 0.06, 0.22, 0.22, 6), fid);
      LD.put(matScbdDark, cyl(cx0, cz0, yBase, 0.42, 0.05, 0.04, 5), fid);
    }
  };

  const putGlassBalustrade = (fr, u0, u1, v, yBase, hRail = 1.15) => {
    const len = Math.max(1.0, u1 - u0);
    const um = (u0 + u1) * 0.5;
    LD.put(matAshtaBasalt, box(fr, um, v, yBase, len, 0.12, 0.14), fid);
    LD.put(matBalcGlass,   box(fr, um, v, yBase + 0.12, len - 0.08, hRail - 0.18, 0.06), fid);
    LD.put(matAshtaBrass,  box(fr, um, v, yBase + hRail - 0.06, len + 0.04, 0.07, 0.10), fid);
  };

  const putGlassBalustradeV = (fr, u, v0, v1, yBase, hRail = 1.15) => {
    const len = Math.max(1.0, v1 - v0);
    const vm = (v0 + v1) * 0.5;
    LD.put(matAshtaBasalt, box(fr, u, vm, yBase, 0.14, 0.12, len), fid);
    LD.put(matBalcGlass,   box(fr, u, vm, yBase + 0.12, 0.06, hRail - 0.18, len - 0.08), fid);
    LD.put(matAshtaBrass,  box(fr, u, vm, yBase + hRail - 0.06, 0.10, 0.07, len + 0.04), fid);
  };

  const putFestoonStringPoles = (fr, pts, yBase, hPole = 3.1) => {
    for (let i = 0; i < pts.length; i++) {
      const [pu, pv] = pts[i];
      const [wx, wz] = fr.P(pu, pv);
      LD.put(matScbdDark, cyl(wx, wz, yBase, hPole, 0.06, 0.045, 6), fid);
      if (i + 1 < pts.length) {
        const [nu, nv] = pts[i + 1];
        const steps = 6;
        for (let k = 1; k < steps; k++) {
          const t = k / steps;
          const sag = Math.sin(t * Math.PI) * 0.34;
          const [bx, bz] = fr.P(pu + (nu - pu) * t, pv + (nv - pv) * t);
          LD.put(matWarmBulb, cyl(bx, bz, yBase + hPole - 0.14 - sag, 0.11, 0.07, 0.07, 6), fid);
        }
      }
    }
  };

  /* ---- True 3D Perforated Bronze/Charcoal Geometric Lattice Screen Panel (Alex Photo 2!) ---- */
  const putPerforatedScreenFace = (fr, u0, u1, vFace, y0, y1, normalSign = +1, { frameMat = matPerfBronze, accentMat = matAshtaBrass, backMat = matCafeGlass } = {}) => {
    const len = u1 - u0;
    const h = y1 - y0;
    const um = (u0 + u1) * 0.5;
    // Deep warm glowing interior retail glass backing (strictly >= 0.72 m behind screen face!)
    LMK.put(backMat, box(fr, um, vFace - normalSign * 0.74, y0 + 0.12, len - 0.4, h - 0.24, 0.24), fid);
    // Heavy perimeter bronze-charcoal box frame
    LMK.put(frameMat, box(fr, um, vFace, y0, len + 0.3, 0.42, 0.54), fid);
    LMK.put(frameMat, box(fr, um, vFace, y1 - 0.44, len + 0.3, 0.48, 0.58), fid);
    LMK.put(frameMat, box(fr, u0, vFace, y0, 0.46, h, 0.54), fid);
    LMK.put(frameMat, box(fr, u1, vFace, y0, 0.46, h, 0.54), fid);
    // Primary vertical & horizontal laser-cut architectural lattice mullions
    const nCol = Math.max(4, Math.round(len / 2.2));
    const nRow = Math.max(3, Math.round(h / 2.2));
    const du = len / nCol, dy = h / nRow;
    for (let c = 1; c < nCol; c++) {
      LMK.put(frameMat, box(fr, u0 + c * du, vFace, y0 + 0.35, 0.20, h - 0.70, 0.34), fid);
    }
    for (let r = 1; r < nRow; r++) {
      LMK.put(frameMat, box(fr, um, vFace, y0 + r * dy, len - 0.3, 0.20, 0.34), fid);
    }
    // Secondary woven geometric perforated cassette fretwork (lets warm retail glow peek through!)
    for (let c = 0; c < nCol; c++) {
      for (let r = 0; r < nRow; r++) {
        const cu = u0 + (c + 0.5) * du;
        const cy = y0 + (r + 0.5) * dy;
        const alt = (c + r) % 2 === 0;
        LD.put(frameMat, box(fr, cu, vFace + normalSign * 0.04, cy - 0.14, du * 0.72, 0.14, 0.22), fid);
        LD.put(frameMat, box(fr, cu + (alt ? -du * 0.20 : du * 0.20), vFace + normalSign * 0.04, y0 + r * dy + 0.22, 0.14, dy * 0.68, 0.22), fid);
        if (alt) {
          LD.put(accentMat, box(fr, cu, vFace + normalSign * 0.08, cy + dy * 0.16, du * 0.44, 0.08, 0.12), fid);
        }
      }
    }
  };

  /* ---- Perforated Bronze Lattice Screen on East/West Side Elevations (along v axis — ZERO blank charcoal side walls!) ---- */
  const putPerforatedScreenSideV = (fr, uFace, v0, v1, y0, y1, normalSign = +1) => {
    const len = v1 - v0;
    const h = y1 - y0;
    const vm = (v0 + v1) * 0.5;
    LMK.put(matCafeGlass,  box(fr, uFace - normalSign * 0.74, vm, y0 + 0.12, 0.24, h - 0.24, len - 0.4), fid);
    LMK.put(matPerfBronze, box(fr, uFace, vm, y0, 0.54, 0.42, len + 0.3), fid);
    LMK.put(matPerfBronze, box(fr, uFace, vm, y1 - 0.44, 0.58, 0.48, len + 0.3), fid);
    LMK.put(matPerfBronze, box(fr, uFace, v0, y0, 0.54, h, 0.46), fid);
    LMK.put(matPerfBronze, box(fr, uFace, v1, y0, 0.54, h, 0.46), fid);
    const nCol = Math.max(4, Math.round(len / 2.3));
    const nRow = Math.max(3, Math.round(h / 2.2));
    const dv = len / nCol, dy = h / nRow;
    for (let c = 1; c < nCol; c++) LMK.put(matPerfBronze, box(fr, uFace, v0 + c * dv, y0 + 0.35, 0.34, h - 0.70, 0.20), fid);
    for (let r = 1; r < nRow; r++) LMK.put(matPerfBronze, box(fr, uFace, vm, y0 + r * dy, 0.34, 0.20, len - 0.3), fid);
    for (let c = 0; c < nCol; c++) {
      for (let r = 0; r < nRow; r++) {
        const cv = v0 + (c + 0.5) * dv, cy = y0 + (r + 0.5) * dy;
        const alt = (c + r) % 2 === 0;
        LD.put(matPerfBronze, box(fr, uFace + normalSign * 0.04, cv, cy - 0.14, 0.22, 0.14, dv * 0.72), fid);
        LD.put(matPerfBronze, box(fr, uFace + normalSign * 0.04, cv + (alt ? -dv * 0.20 : dv * 0.20), y0 + r * dy + 0.22, 0.22, dy * 0.68, 0.14), fid);
        if (alt) LD.put(matAshtaBrass, box(fr, uFace + normalSign * 0.08, cv, cy + dy * 0.16, 0.12, 0.08, dv * 0.44), fid);
      }
    }
  };

  /* ---- Kidney / Organic Curved Concrete-Curbed Manicured Lawn Island (ASHTA Level 8 Rooftop Garden!) ---- */
  const putOrganicLawnIsland = (fr, u, v, yBase, rx, rz, { rot = 0.15 } = {}) => {
    const shOuter = new THREE.Shape();
    const shInner = new THREE.Shape();
    const segs = 22;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const pinch = 1.0 + 0.16 * Math.sin(a * 2.0 + rot) - 0.08 * Math.cos(a * 3.0);
      const px = u + Math.cos(a) * rx * pinch;
      const py = -(v + Math.sin(a) * rz * pinch);
      const ix = u + Math.cos(a) * Math.max(0.6, rx * pinch - 0.58);
      const iy = -(v + Math.sin(a) * Math.max(0.6, rz * pinch - 0.58));
      if (i === 0) { shOuter.moveTo(px, py); shInner.moveTo(ix, iy); }
      else { shOuter.lineTo(px, py); shInner.lineTo(ix, iy); }
    }
    LMK.put(matGraniteCurb, extShapeOnFrame(shOuter, fr, yBase, yBase + 0.48, 12), fid);
    // Warm architectural LED cove ring tucked along concrete seating-curb base so Level 8 lawn islands glow at night!
    LD.put(matSoftEave,     extShapeOnFrame(shOuter, fr, yBase + 0.06, yBase + 0.16, 12), fid);
    LMK.put(matLawnBright,  extShapeOnFrame(shInner, fr, yBase + 0.40, yBase + 0.56, 12), fid);
    // Low sunlit sculpted shrub accents nestled around the lawn perimeter
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.45;
      const [sx, sz] = fr.P(u + Math.cos(a) * rx * 0.58, v + Math.sin(a) * rz * 0.58);
      shrub(sx,yBase+.54,sz,.87);
    }
  };

  /* ---- Timber-Slat Rooftop Shade Pergola Lounge ---- */
  const putTimberPergola = (fr, u, v, yBase, len, wid, h = 3.05) => {
    const hl = len * 0.5 - 0.24, hw = wid * 0.5 - 0.24;
    for (const su of [-hl, hl]) {
      for (const sv of [-hw, hw]) {
        LMK.put(matScbdDark, box(fr, u + su, v + sv, yBase, 0.20, h, 0.20), fid);
      }
    }
    LMK.put(matScbdDark, box(fr, u, v - hw, yBase + h - 0.16, len, 0.20, 0.18), fid);
    LMK.put(matScbdDark, box(fr, u, v + hw, yBase + h - 0.16, len, 0.20, 0.18), fid);
    const nSlats = Math.max(5, Math.round(len / 0.62));
    for (let k = 0; k <= nSlats; k++) {
      const su = u - len * 0.5 + (k / nSlats) * len;
      LD.put(matTimberDeck, box(fr, su, v, yBase + h, 0.11, 0.14, wid + 0.24), fid);
    }
    // Built-in warm timber lounge benches & subtle warm soffit glow bar
    LD.put(matTimberDeck, box(fr, u, v - wid * 0.24, yBase + 0.42, len * 0.72, 0.10, 0.62), fid);
    LD.put(matTimberDeck, box(fr, u, v + wid * 0.24, yBase + 0.42, len * 0.72, 0.10, 0.62), fid);
    LD.put(matSoftEave,   box(fr, u, v, yBase + h - 0.12, len * 0.64, 0.06, 0.16), fid);
  };

  /* =========================================================================
     A) 25HOURS HOTEL THE ODDBIRD (w498714775, 138 m) ON THE ASHTA PODIUM
        Street View Jun 2025, Jl. Senopati heading 5 (VERIFIED): travertine slab panel in a
        charcoal granite frame, a dark perforated panel beside it, a dark slot-window band at the
        podium top, then a blue-grey shaft with dark floor bands. Bronze fins on the east podium
        face read between the hotel and Eternity (INFERRED host). Podium height, shaft inset and
        floor height are INFERRED.
     ========================================================================= */
  const HP = ASHTA_PLAN.hotel;
  const rf = rectFrameOf(ring, [1, 0]);
  const hL = rf.hL, hW = rf.hW;

  LMK.put(matAshtaBasalt, ext([outsetRing(ring, 0.35)], PLINTH_EMBED_Y, 0.6), fid);
  recessedShell(ring, 0.6, 6.4, matAshtaBasalt, matCafeGlass, fid, {
    recess: 0.9, baseH: 0.25, topBand: 0.7, spandrels: false, finSpacing: 4.2, finMat: matAshtaBasalt, finThick: 0.6,
  });
  recessedShell(ring, 6.4, 16.4, matAshtaBasalt, matAshtaGlass, fid, {
    recess: 0.9, baseH: 0.5, topBand: 0.5, floorH: 5.0, spandrelH: 0.7, finSpacing: 2.4, finMat: matAshtaBasalt, finThick: 0.5,
  });
  recessedShell(ring, 16.4, HP.podiumH, matAshtaBasalt, matCafeGlass, fid, {
    recess: 0.7, baseH: 0.4, topBand: 0.6, spandrels: false, finSpacing: 1.25, finMat: matAshtaBasalt, finThick: 0.85,
  });
  LMK.put(matSoffitWood, ext([outsetRing(ring, 0.6)], 6.1, 6.35), fid);

  /* Senopati face (+v): the travertine slab sits proud of the piers in a granite frame */
  const sU = -3.0, sLen = 12.0, sY0 = 6.6, sY1 = 16.2, sV = hW + 0.45;
  LMK.put(matAshtaTrav, box(rf, sU, sV, sY0, sLen, sY1 - sY0, 0.5), fid);
  LMK.put(matAshtaBasalt, box(rf, sU, sV + 0.05, sY0 - 0.35, sLen + 0.9, 0.35, 0.62), fid);
  LMK.put(matAshtaBasalt, box(rf, sU, sV + 0.05, sY1, sLen + 0.9, 0.4, 0.62), fid);
  for (const sd of [-1, 1]) LMK.put(matAshtaBasalt, box(rf, sU + sd * (sLen * 0.5 + 0.22), sV + 0.05, sY0 - 0.35, 0.45, sY1 - sY0 + 0.75, 0.62), fid);
  for (let y = sY0 + 2.4; y < sY1 - 0.5; y += 2.4) LD.put(matAshtaBasalt, box(rf, sU, sV + 0.26, y, sLen - 0.2, 0.05, 0.03), fid);
  putPerforatedScreenFace(rf, 3.6, 11.4, hW + 0.75, 6.6, 16.2, +1);

  /* east podium face toward Eternity: bronze vertical fins over the gallery glazing */
  for (let v = -hW + 2.0; v <= hW - 2.0; v += 1.5) {
    LMK.put(matAshtaBrass, box(rf, hL + 0.62, v, 6.5, 0.9, HP.podiumH - 6.9, 0.2), fid);
  }

  /* podium roof: capped parapet, paved terrace ring and planters around the shaft foot */
  // Break the north parapet and planter around the connecting walk.
  // North entrance projects to u=-7.2 in the 25hours local frame.
  const HPY=HP.podiumH+.10;
  for (const u of [-hL+.13,hL-.13])
    LMK.put(matAshtaBasalt, box(rf,u,0,HP.podiumH,.45,1.15,hW*2),fid);
  LMK.put(matAshtaBasalt,box(rf,0,hW-.13,HP.podiumH,hL*2,1.15,.45),fid);
  for (const [a,b] of [[-hL,-11.04],[-3.36,hL]]) {
    LMK.put(matAshtaBasalt,box(rf,(a+b)/2,-hW+.13,HP.podiumH,b-a,1.15,.45),fid);
    putPlanterTrough(rf,a+.73,b-.73,-hW+1,HPY,.80,.5);
  }
  LMK.put(matGraniteCurb, ext([insetRing(ring,.06)], HP.podiumH-.20, HPY), fid);
  putPlanterTrough(rf,-hL+1.4,hL-1.4,hW-1,HPY,.8,.5);

  /* shaft: recessed blue-grey glass, dark floor bands, slim mullions */
  const sh = insetRing(ring, HP.shaftInset);
  const yS = HP.podiumH + 0.1, yTop = HP.H - 4.2;
  recessedShell(sh, yS, yTop, matScbdDark, matAshtaGlass, fid, {
    recess: 0.55, baseH: 0.9, topBand: 0.9, floorH: HP.floorH, spandrelH: 0.55,
    finSpacing: 1.9, finMat: matScbdDark, finThick: 0.12, finProj: 0.62,
  });

  /* crown: glass screen with a dark coping hiding the roof plant (sibling District 8 towers end the same way) */
  LMK.put(matAshtaGlass, hollowRimMiter(sh, yTop, HP.H - 0.45, 0.0, 0.32), fid);
  LMK.put(matScbdDark, hollowRimMiter(sh, HP.H - 0.45, HP.H, 0.06, 0.5), fid);
  LMK.put(matAshtaBasalt, ext([insetRing(sh, 0.4)], yTop - 0.3, yTop + 0.5), fid);
  const pL = hL - HP.shaftInset - 4.0, pW = hW - HP.shaftInset - 4.0;
  LMK.put(matScbdDark, box(rf, -pL * 0.30, 0, yTop + 0.5, pL * 0.9, 2.6, pW * 0.9), fid);
  LD.put(matPerfBronze, box(rf, -pL * 0.30, 0, yTop + 3.1, pL * 0.9 + 0.2, 0.12, pW * 0.9 + 0.2), fid);
  for (const dv of [-pW * 0.45, pW * 0.45]) {
    LMK.put(matScbdWhite, cyl(...rf.P(pL * 0.55, dv), yTop + 0.5, 2.4, 1.5, 1.5, 12), fid);
    LD.put(matScbdDark, cyl(...rf.P(pL * 0.55, dv), yTop + 2.9, 0.3, 1.2, 1.2, 12), fid);
  }

  /* =========================================================================
     B) ASHTA NORTH SCBD PLAZA WING & GLASS ARCADE CONNECTOR
        (Trimmed cleanly to 46 m width so ZERO collision with Infinity /
         Prosperity / Residence 8 B, and ZERO "TA" sign occlusion!)
     ========================================================================= */
  const NF = ASHTA_PLAN.northFrame;
  const fNorth = frame(NF.cx, NF.cz, NF.ang);
  const base=ASHTA_BASES.syn_ashta_north;
  const front=(mat,...dims)=>LMK.put(mat,box(fNorth,...dims),fid);
  front(matAshtaBasalt,0,(base.v0+base.v1)/2,PLINTH_EMBED_Y,base.width,.56,base.v1-base.v0);
  // Recess the ground-floor shopfront itself. Leaving the former solid glass
  // box behind a dressed portal would still block the pedestrian axis.
  const lobby=[[-21.3,-13.3],[-4.9,-13.3],[-4.9,-10.6],[4.9,-10.6],
    [4.9,-13.3],[21.3,-13.3],[21.3,13.3],[-21.3,13.3]];
  LMK.put(matCafeGlass,ext([lobby.map(([u,v])=>fNorth.P(u,v))],.40,6.33),fid);
  front(matCafeGlass,0,0,6.41,42.6,12.5,26.6);
  for (const ySlab of [6.4, 12.8, 19.0]) {
    LMK.put(ySlab > 12 ? matPerfBronze : matAshtaTrav, box(fNorth, 0, 0, ySlab, 45.8 - (ySlab - 6) * 0.10, 0.95, 30.6 - (ySlab - 6) * 0.15), fid);
    LMK.put(matSoffitWood, box(fNorth, 0, 0, ySlab - 0.12, 45.7, 0.14, 30.2), fid);
  }
  // Champagne-travertine deep architectural fins on West half + Perforated Bronze Screen on East half (North SCBD elevation!)
  for (let du = -21.0; du <= -1.0; du += 2.8) {
    for (const sd of [-1,1]) {
      // At a portal the fin is carried by the transfer slab, not by air
      // or the entrance aisle. Outboard fins bear on the plinth.
      const lift=sd<0 ? Math.abs(du)<6.6 : Math.abs(du)<10.2;
      const y=lift ? 6.38 : .4;
      front(matAshtaTrav,du,sd*14.8,y,.42,19-y,.88);
    }
  }
  putPerforatedScreenFace(fNorth, +0.5, +21.5, -14.85, 6.8, 18.8, -1);
  // The pedestrian lobby and the separate Senopati drive are different
  // arrivals. The canopy has an open steel grid, not a solid black roof.
  for (const v of [-21.38,-18.2,-15.02]) front(matScbdDark,0,v,5.72,18,.34,.32);
  for (let i=-8;i<=8;i++) front(matScbdDark,i*1.10,-18.2,6.02,.15,.28,6.8);
  for (const side of [-1,1]) {
    front(matScbdDark,side*7.4,-20.8,PLINTH_EMBED_Y,.34,5.77-PLINTH_EMBED_Y,.34);
    front(matScbdDark,side*7.4,-18.2,5.55,.36,.20,6.8);
    // Set the jambs into the notched recess, with paired sliding leaves
    // stacked to the sides. Keep the 3.6 m centre and the grading clear.
    front(matAshtaTrav,side*5.55,-14.57,PLINTH_EMBED_Y,1.3,5.75-PLINTH_EMBED_Y,3.18);
    front(matCafeGlass,side*3.4,-14.96,.40,3.12,3.85,.16);
    front(matAshtaGlass,side*2.66,-15.18,.40,1.64,3.85,.12);
    for (const u of [1.84,3.46,4.88]) front(matScbdDark,side*u,-15.2,.40,.12,3.9,.16);
    front(matAshtaBrass,side*1.94,-15.32,1.32,.07,1.10,.10);
    front(matWarmBulb,side*3.93,-13.13,5.47,.12,.10,4.9);
    // Both channel-letter rails bear on the steel truss.
    for (const u of [1.3,4.45]) front(matScbdDark,side*u,-21.28,6.02,.13,1.86,.16);
  }
  front(matScbdDark,0,-13.10,5.53,9.85,.78,5.04);
  front(matAshtaBasalt,0,-15.39,4.18,10.22,1.40,.56);
  putFrame3DText(fNorth,0,-21.43,6.32,-1,'ASHTA',2.00,.26,mat3DWhite,fid,
    {track:.26,carrierMat:matScbdDark});
  putFrame3DText(fNorth,0,-15.67,4.58,-1,'SCBD LOBBY',.55,.12,mat3DWhite,fid,{track:.22});

  // Rectangular timber-edged palm seats flank the water. Native wind
  // foliage, not a new local palm mesh. The western crosswalk stays open.
  for (const side of [-1,1]) {
    const u=side*8.95, v=-26.42;
    front(matGraniteCurb,u,v,.32,2.46,.42,4.10);
    front(matTimberDeck,u,v,.72,2.52,.10,4.16);
    front(matTimberDeck,u,v,.81,1.32,.47,2.86);
    front(matPlanterSoil,u,v,1.26,1.12,.07,2.66);
    pushWindTree(...fNorth.P(u,v),'palem',.74,.28,1.33);
  }
  /* stepped black basalt cascade in front of the canopy with amber LED lips (Alex's lobby photos; spot INFERRED) */
  {
    const SF = ASHTA_PLAN.scbdFountain;
    LMK.put(matBasaltWet, box(fNorth, SF.u, SF.v, PLINTH_EMBED_Y, SF.w, 0.5, SF.d), fid);
    LMK.put(matWaterRef,  box(fNorth, SF.u, SF.v, 0.36, SF.w - 0.6, 0.06, SF.d - 0.6), fid);
    const tiers = [[0.80, 0.62], [0.62, 0.46], [0.44, 0.30], [0.28, 0.18]];
    let y = 0.42;
    for (const [kw, kd] of tiers) {
      LMK.put(matBasaltWet, box(fNorth, SF.u, SF.v, y, SF.w * kw, 0.34, SF.d * kd), fid);
      LD.put(matFountainAmb, box(fNorth, SF.u, SF.v, y + 0.27, SF.w * kw + 0.06, 0.07, SF.d * kd + 0.06), fid);
      y += 0.34;
    }
    LMK.put(matWaterRef, box(fNorth, SF.u, SF.v, y, SF.w * 0.24, 0.06, SF.d * 0.14), fid);
    // Short water arcs land in the lower pool. One merged set of narrow
    // crossed ribbons, no particle loop or new per-frame work.
    const arcs=[];
    for (const side of [-1,1]) for (const u of [-2.45,-1.25,0,1.25,2.45]) {
      const point=(t,du,dv)=>fNorth.P3(SF.u+u+du,SF.v+side*(1.48-t*.61)+dv,
        .408+.32*t+2.08*t*(1-t));
      for(let k=0;k<5;k++) for(const [dx,dz] of [[.023,0],[0,.023]]) {
        const a=k/5,b=(k+1)/5;
        arcs.push(...ctx.LK.quad(point(a,-dx,-dz),point(b,-dx,-dz),
          point(b,dx,dz),point(a,dx,dz)));
      }
    }
    LMK.put(matMistJet,ctx.LK.tris(arcs,true),fid);
    addLamp(...fNorth.P(SF.u, SF.v), 2.2, 13.0);
  }
  // North Wing Level-8 Timber & Organic Lawn Rooftop Garden (y = 19.95 m)
  LMK.put(matTimberDeck, box(fNorth, 0, 0, 19.88, 43.2, 0.28, 27.6), fid);
  putGlassBalustrade(fNorth, -21.2, 21.2, -13.6, 20.16, 1.24);
  putGlassBalustrade(fNorth, -21.2,-11.2,13.6,20.16,1.24);
  putGlassBalustrade(fNorth, +11.2,21.2,13.6,20.16,1.24);
  putGlassBalustradeV(fNorth, -21.2, -13.6, 13.6, 20.16, 1.24);
  putGlassBalustradeV(fNorth, +21.2, -13.6, 13.6, 20.16, 1.24);
  putOrganicLawnIsland(fNorth, -11.5, 0, 20.16, 6.6, 7.15, { rot: 0.4 });
  putOrganicLawnIsland(fNorth, +11.5, 0, 20.16, 6.6, 7.15, { rot: -0.3 });
  putTimberPergola(fNorth, 8.2,-10.2,20.16,7.32,4.12,3.05);
  for (const [du, dv] of [[-17.9,-8.25],[-17.9,8.25],[17.9,-8.25],[17.9,8.25]]) {
    putTreeBenchPlanter(fNorth, du, dv, 20.16, { rOuter: 1.45, hSeat: 0.52, sp: 'ketapang_tier', sc: 0.58 });
  }
  putFestoonStringPoles(fNorth, [[-19.9,-12.3],[-19.9,12.3],[-12.2,12.3]], 20.16, 3.0);
  addLamp(...fNorth.P(0, -19.5), 5.0, 18.0, [1.0, 0.80, 0.48], 0.90);
  addLamp(...fNorth.P(-19.7, 0), 22.16, 22.0, [1.0, 0.80, 0.50], 0.84);

  const terraceKit = {
    trav:matAshtaTrav, bronze:matPerfBronze, glass:matCafeGlass,
    deck:matTimberDeck, dark:matAshtaBasalt, wood:matSoffitWood, steel:matAshtaBrass,
    light:matScbdWhite, water:matWaterRef, green:matKitsuneGrn,
    rail:putGlassBalustrade, railV:putGlassBalustradeV, tree:putTreeBenchPlanter,
    lawn:putOrganicLawnIsland, cafe:putCafeUmbrellaSet, pergola:putTimberPergola,
    bed:putPlanterTrough,
  };
  buildAshtaWalk(ctx,fid,fNorth,terraceKit);
  buildOddbirdReturn(ctx,fid,terraceKit);

  /* =========================================================================
     C) JL. SENOPATI FORECOURT (Street View Jun 2025 at the District 8 driveway)
        The drive itself is the OSM service loop; only its island, the tower-base palms and the
        ASHTA screen on the Eternity podium corner are built here.
     ========================================================================= */
  const WW = ASHTA_PLAN.waterWall;
  const fW = frame(WW.cx, WW.cz, WW.ang); // +v faces Jl. Senopati
  const wFace = WW.T * 0.5;
  LMK.put(matAshtaBasalt, box(fW, 0, 0, PLINTH_EMBED_Y, WW.L, WW.H + 0.15, WW.T), fid);
  LMK.put(matAshtaBasalt, box(fW, 0, 0, WW.H, WW.L + 0.2, 0.12, WW.T + 0.2), fid);
  /* water sheet down the west two thirds of the face into a basalt catch trough */
  LMK.put(matWaterRef, box(fW, -5.5, wFace + 0.03, 0.5, 12.4, WW.H - 0.62, 0.05), fid);
  LMK.put(matBasaltWet, box(fW, -5.5, wFace + 0.5, PLINTH_EMBED_Y, 13.0, 0.6, 0.9), fid);
  LMK.put(matWaterRef, box(fW, -5.5, wFace + 0.5, 0.38, 12.6, 0.05, 0.7), fid);
  LD.put(matFountainAmb, box(fW, -5.5, wFace + 0.06, 0.4, 12.4, 0.06, 0.06), fid);
  putFrame3DText(fW, +6.2, wFace + 0.02, 1.05, +1, 'THE COFFEE ACADEMICS', 0.34, 0.06, mat3DGold, fid, { track: 0.18 });
  /* planting on the island behind the wall */
  putPlanterTrough(fW, -11.4, 11.4, -wFace - 0.7, PLINTH_EMBED_Y + 0.15, 1.1, 0.55, { curbMat: matAshtaBasalt });
  for (const [px, pz] of ASHTA_PLAN.forecourtPalms) pushWindTree(px, pz, 3, 0.86, 0.3, 0.08);
  addLamp(...fW.P(-5.5, wFace + 1.2), 1.2, 12.0);

  /* ASHTA screen on the Eternity podium corner: grey perforated cassettes standing off the west
     and south faces, vertical 3D ASHTA reading bottom to top on the west face */
  const ER = ASHTA_PLAN.eternity;
  const [eNW, eSW, eSE] = ER.ring;
  const westA = Math.atan2(eNW[1] - eSW[1], eNW[0] - eSW[0]);
  const frEW = frame(eSW[0], eSW[1], westA); // +u runs north from the SW corner, -v points out (west)
  putPerforatedScreenFace(frEW, 0.6, ER.westLen, -ER.screenOff, ER.y0, ER.y1, -1, { frameMat: matPerfGrey, accentMat: matScbdWhite, backMat: matScbdDark });
  const southA = Math.atan2(eSE[1] - eSW[1], eSE[0] - eSW[0]);
  const frES = frame(eSW[0], eSW[1], southA); // +v points out (south)
  putPerforatedScreenFace(frES, 0.6, ER.southLen, +ER.screenOff, ER.y0, ER.y1, +1, { frameMat: matPerfGrey, accentMat: matScbdWhite, backMat: matScbdDark });
  LMK.put(matPerfGrey, box(frEW, -0.5, -ER.screenOff, ER.y0, 2.2, ER.y1 - ER.y0, 0.58), fid);
  for (const u of [3.0, 9.0, 15.0, 21.0]) {
    LD.put(matScbdDark, box(frEW, u, -ER.screenOff * 0.5, ER.y0 + 0.4, 0.16, 0.16, ER.screenOff), fid);
    LD.put(matScbdDark, box(frEW, u, -ER.screenOff * 0.5, ER.y1 - 0.8, 0.16, 0.16, ER.screenOff), fid);
  }
  {
    const tg = build3DChannelTextGeo('ASHTA', 0, 0, 0, 0, 1, { charH: 2.2, depth: 0.3, embed: 0.05, track: 0.3, maxWidth: 12.5 });
    if (tg) {
      const nx = Math.sin(westA), nz = -Math.cos(westA);
      const [lx, lz] = frEW.P(4.8, -(ER.screenOff + 0.34));
      tg.geo.translate(0, -tg.charH * 0.5, 0).rotateZ(Math.PI * 0.5).rotateY(Math.atan2(nx, nz)).translate(lx, (ER.y0 + ER.y1) * 0.5, lz);
      LMK.put(mat3DWhite, tg.geo, fid);
    }
  }

  /* multi-tenant pylon at the screen corner beside the drive (Jun 2025 panorama: Roca legible, other panels left unassigned) */
  const [totX, totZ] = ASHTA_PLAN.totem;
  if (!hitsScbdRoad(totX, totZ, 0.9)) {
    const fTot = frame(totX, totZ, westA);
    LD.put(matAndesite,    box(fTot, 0, 0, PLINTH_EMBED_Y, 1.45, 0.48, 0.85), fid);
    LD.put(matAshtaBasalt, box(fTot, 0, 0, 0.32, 1.08, 7.6, 0.38), fid);
    LD.put(mat3DGold,      box(fTot, 0, -0.22, 6.2, 0.88, 0.92, 0.06), fid);
    LD.put(mat3DRed,       box(fTot, 0, -0.22, 5.0, 0.88, 0.86, 0.06), fid);
    LD.put(matAshtaBasalt,box(fTot,0,-.22,3.8,1.04,.86,.06),fid);
    putFrame3DText(fTot,0,-.27,4.11,-1,'ROCA',.21,.063,mat3DWhite,fid,{track:.09,embed:.02});
    LD.put(matAshtaTrav,   box(fTot, 0, -0.22, 2.5, 0.88, 0.98, 0.06), fid);
  }

  ctx.streetStreamer?.enqueueShrubs?.('ashta-gardens',shrubRows);

  // Register the synthetic ASHTA volumes into REC.p + LMSKIP (footprint contract for sibling/outer clearance tests)
  if (REC.p && ctx.LMSKIP) {
    const step=ctx.Qd??.5;
    for (const [aid, pts] of Object.entries(ASHTA_PLAN.wings)) {
      ctx.LMSKIP.add(aid);
      const flat = [];
      for (const [px, pz] of pts) flat.push(Math.round(px / step), Math.round(pz / step));
      REC.p.push({ id: aid, h: 21, mh: 0, lm: true, r: [flat] });
    }
  }
  void matWarmDeck; void matScbdRimWarm; void matCapWarmWash;
}
