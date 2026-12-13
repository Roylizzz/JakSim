import * as THREE from 'three';
import { mkOfficialLogoMat, mountLogoFlushOnRing, mountLogoOnFrame } from './official-logos.js';
import { safeInset, safeRoofBox, dominantWallAngle, tubeBetween } from '../arch/tectonic-kernel.js';

/**
 * Blok M · M Bloc Space · Kota Peruri · Taman Kota Peruri · Lapangan Bhayangkara ·
 * PT PLN Kantor Pusat · Terminal Blok M · Blok M Hub Gojek · Blok M Square ·
 * Jl. Sunan Kalijaga · Jl. Palatehan · Jl. Falatehan I · Melawai I-IX
 *
 * 100% real-world Street View (Mei 2025 / Mei 2026) & satellite-verified 6-scale builder.
 * Zero new `patch()` shader keys, zero `Math.random()`, strict `safeInset` / `safeRoofBox`
 * containment on all concave footprints, and `PLINTH_EMBED_Y = -0.15 m` grounding.
 */
export function initBlokmMblocSquareDetail(ctx, shared) {
  const { frame } = ctx.LK;
  const {
    LMK, addDet, addFeat, archSolidPBR, box, cyl, edges, ext, goldM,
    matAndesite, matTerra, orient, pts2, spbuRed, stoneLM, woodLM,
  } = ctx;
  const {
    matCswWhite, matCswAlum, matCswSteel, matMrtBlue, matMrtGlass,
    matAseanGlass, matPuprGlass, matKejagWhite, matKejagGlass, matKejagGreen,
    matRoofDark, matSqCream, matBrickRed, matJengkiWhite, matJengkiMint,
    matJengkiOchre, matJengkiRed, matRoster, matMural, matMblocMedia,
    matMblocWarm, matSkylight, matGrassPark, matPlnSkyBlue, matCswLed,
    matPoolRefl, matTokyoLantern,
    logoMBloc, logoTJ, logoXxi, logoPolri, logoPupr,
    scaleR, ringWallBand, gableRoof, curvedCanopyRoof,
    addRealTree, addBush, addSeat,
  } = shared;

  /* Additional shared-shader PBR accents (archSolidPBR ONLY — zero new patch() shader keys!) */
  const matGalvalume   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcbd0d6, roughness: 0.32, metalness: 0.52, side: THREE.DoubleSide }), 'mblGalv', { scale: 0.30, wetK: 0.16 });
  const matTrackRed    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa44a3c, roughness: 0.84, metalness: 0.02 }), 'bhayTrk', { scale: 0.42, wetK: 0.24 });
  const matBlokMOrange = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe2832e, roughness: 0.36, metalness: 0.18 }), 'bmsqOrg', { scale: 0.34, wetK: 0.16 });
  const matBlokMTeal   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b8e8c, roughness: 0.38, metalness: 0.16 }), 'bmsqTel', { scale: 0.34, wetK: 0.16 });
  const matTactileYel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6bf28, roughness: 0.56, metalness: 0.04 }), 'jktTact', { scale: 0.40, wetK: 0.18 });
  const matBikeGreen   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2d8a4e, roughness: 0.72, metalness: 0.02 }), 'jktBike', { scale: 0.42, wetK: 0.20 });
  const matRustSlats   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7b3228, roughness: 0.62, metalness: 0.20 }), 'trmRust', { scale: 0.38, wetK: 0.22 });
  const matLimeRuko    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8eb84a, roughness: 0.52, metalness: 0.04 }), 'melLime', { scale: 0.38, wetK: 0.20 });
  const matTarpBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e63b8, roughness: 0.66, metalness: 0.04, side: THREE.DoubleSide }), 'wrgTrpB', { scale: 0.38, wetK: 0.18 });
  const matDomeSilver  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6f8fa4, roughness: 0.26, metalness: 0.62 }), 'bmsqDom', { scale: 0.28, wetK: 0.14 });

  /* Official logos (all existing PNGs in public/logos/ — zero 404s!) */
  const logoPln = mkOfficialLogoMat(ctx, 'bumn', {
    mode: 'badge-text', bg: '#005b9f', fg: '#ffffff',
    title: 'PT PLN (PERSERO)', sub: 'KANTOR PUSAT · TRUNOJOYO',
    accent: '#f7d117', invertDarkToWhite: true, badgeFrac: 0.20, wPx: 768, hPx: 176,
  });
  const logoBlokMSq = mkOfficialLogoMat(ctx, 'plaza-blok-m', {
    mode: 'badge-text', bg: '#0e4d8a', fg: '#ffffff',
    title: 'BLOK M SQUARE', sub: 'PUSAT PERBELANJAAN · MELAWAI',
    accent: '#f28c28', badgeFrac: 0.18, wPx: 768, hPx: 176,
  });
  const logoMandiri = mkOfficialLogoMat(ctx, 'mandiri', { mode: 'fascia', bg: '#003d79', accent: '#f4b41a', invertDarkToWhite: true, wPx: 512, hPx: 160, padX: 0.12, padY: 0.14 });
  const logoBsi = mkOfficialLogoMat(ctx, 'bsi', { mode: 'fascia', bg: '#00a39d', accent: '#f5a623', invertDarkToWhite: true, wPx: 512, hPx: 160, padX: 0.12, padY: 0.14 });

  /* Sterile plaza exclusions so procedural grass/trees NEVER penetrate Terminal Blok M, M Bloc Yard, Taman Kota Peruri ponds, or Lapangan Bhayangkara pitch! */
  ctx.CUSTOM_STERILE_RECTS.push(
    [-3196, -2966, 6246, 6468], // Taman Kota Peruri + M Bloc Space + Perum Peruri compound
    [-2938, -2796, 6240, 6348], // Lapangan Bhayangkara Mabes Polri running track & pitch
    [-3146, -2748, 6592, 6654], // Terminal Blok M 6 busway lanes + Blok M Hub Gojek (ZERO stray trees in terminal!)
    [-3052, -2904, 6674, 6806], // Blok M Square & 4-side tiled sidewalks
  );

  /* Reusable street-furniture helpers matching Mei 2025/2026 Jakarta Selatan Street View */
  const addBetawiLamp = (x, z, yaw = 0, fid = -1) => {
    const lf = frame(x, z, yaw);
    LMK.put(stoneLM, cyl(x, z, -0.15, 0.55, 0.24, 0.20, 8), fid);
    LMK.put(matCswWhite, cyl(x, z, 0.40, 6.2, 0.10, 0.07, 6), fid);
    LMK.put(goldM, cyl(x, z, 5.2, 0.25, 0.13, 0.13, 6), fid); // Betawi collar accent
    LMK.put(matCswWhite, box(lf, 0.85, 0, 6.45, 1.9, 0.12, 0.12), fid);
    LMK.put(matMblocWarm, box(lf, 1.65, 0, 6.32, 0.42, 0.14, 0.26), fid);
  };
  const addFacetBollard = (x, z, fid = -1) => {
    LMK.put(matCswSteel, box(frame(x, z, 0.2), 0, 0, -0.10, 0.24, 0.92, 0.24), fid);
    LMK.put(matCswAlum, box(frame(x, z, 0.2), 0, 0, 0.42, 0.26, 0.18, 0.14), fid);
  };
  const addTwinGlobeLamp = (x, z, yaw = 0, fid = -1) => {
    const lf = frame(x, z, yaw);
    LMK.put(matMrtBlue, cyl(x, z, -0.15, 4.4, 0.11, 0.08, 6), fid);
    LMK.put(matMrtBlue, box(lf, 0, 0, 4.15, 1.5, 0.10, 0.10), fid);
    for (const sd of [-0.72, 0.72]) {
      const [gx, gz] = lf.P(sd, 0);
      LMK.put(matMblocWarm, new THREE.SphereGeometry(0.28, 8, 6).translate(gx, 4.48, gz), fid);
    }
  };
  const addTactileWalkStrip = (x0, z0, x1, z1, width = 3.2, fid = -1) => {
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
    if (L < 2) return;
    const fr = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, Math.atan2(dz, dx));
    LMK.put(stoneLM, box(fr, 0, 0, 0.04, L, 0.14, width), fid);
    LMK.put(matTactileYel, box(fr, 0, 0, 0.18, L - 0.6, 0.025, 0.36), fid);
  };

  /* Reusable architectural commercial / ruko / office kit (safeInset + safeRoofBox -> ZERO concave float!) */
  const buildCommercialBlock = (ring, fid, opts = {}) => {
    const {
      H = 11.5, podH = 4.0, wallMat = matCswWhite, glassMat = matMrtGlass,
      finMat = matCswAlum, accentMat = matBlokMTeal, awningMat = matCswSteel,
      roofStyle = 'flat', roofMat = matRoofDark, floorStep = 3.4, pilasterStep = 4.8,
      holes = null,
    } = opts;
    const rings = holes && holes.length ? [ring, ...holes] : [ring];
    const baseR = safeInset(ring, 0.08) || ring;
    const glsR = safeInset(ring, 0.50) || scaleR(ring, 0.945);
    const spandR = safeInset(ring, 0.12) || ring;
    const roofInR = safeInset(ring, 0.55) || scaleR(ring, 0.93);
    LMK.put(stoneLM, ext(rings, -0.15, 0.65), fid);
    if (holes && holes.length) {
      LMK.put(wallMat, ext(rings, 0.65, H - 0.7), fid);
      for (const rg of rings) {
        for (let y = 1.4; y < H - 1.5; y += floorStep) {
          LMK.put(glassMat, ringWallBand(rg, y, Math.min(H - 1.2, y + 1.8), 0.24, 0.35), fid);
          LMK.put(finMat, ringWallBand(rg, y + 1.8, y + 2.2, 0.58, 0.45), fid);
        }
        LMK.put(wallMat, ringWallBand(rg, H - 0.8, H + 0.75, 0.72, 0.5), fid);
      }
      LMK.put(roofMat, ext(rings, H - 0.4, H + 0.15), fid);
      return;
    }
    LMK.put(wallMat, ext([baseR], 0.65, Math.min(podH, H - 1.2)), fid);
    /* Active ground-floor retail/cafe storefront glow + projecting awning band */
    LMK.put(matMblocWarm, ringWallBand(ring, 0.85, Math.min(3.4, podH - 0.5), 0.24, 0.35), fid);
    if (awningMat) LMK.put(awningMat, ringWallBand(ring, Math.min(3.55, podH - 0.3), Math.min(3.95, podH + 0.1), 1.35, -0.35), fid);
    if (H > podH + 1.6) {
      LMK.put(glassMat, ext([glsR], podH, H - 1.2), fid);
      for (let y = podH + floorStep; y < H - 1.4; y += floorStep) {
        LMK.put(finMat, ext([spandR], y, y + 0.48), fid);
      }
      for (const e of edges(spandR, 6.5)) {
        const nP = Math.max(2, Math.floor(e.l / pilasterStep));
        for (let k = 0; k <= nP; k++) {
          LMK.put(wallMat, box(e.fr, (k / nP) * e.l, -0.30, podH - 0.08, 0.54, H - podH - 0.9, 0.68), fid);
        }
      }
    }
    if (accentMat) LMK.put(accentMat, ringWallBand(ring, H - 1.45, H - 0.75, 0.78, 0.45), fid);
    LMK.put(wallMat, ringWallBand(ring, H - 0.9, H + 0.85, 0.68, 0.5), fid);
    LMK.put(roofMat, ext([roofInR], H - 0.45, H + 0.15), fid);
    if (roofStyle === 'pitched') {
      const rb = safeRoofBox(ring, { maxW: 36.0, maxD: 22.0, minW: 4.0, minD: 3.0, margin: 0.6 });
      if (rb) LMK.put(roofMat, gableRoof(frame(rb.cx, rb.cz, rb.ang), 0, 0, H + 0.15, rb.pw + 0.8, rb.pd + 0.8, Math.min(3.2, rb.pd * 0.22)), fid);
    } else {
      const rb = safeRoofBox(ring, { maxW: 8.5, maxD: 5.5, minW: 2.8, minD: 2.2, margin: 1.8 });
      if (rb) LMK.put(matCswSteel, box(frame(rb.cx, rb.cz, rb.ang), 0, 0, H + 0.15, Math.min(6.4, rb.pw * 0.75), 1.45, Math.min(4.6, rb.pd * 0.75)), fid);
    }
  };

  /* =========================================================================
     1) M BLOC SPACE · PERUM PERURI · TAMAN KOTA PERURI (100% CURATED, ZERO GENERIC!)
        Verified directly from Google Maps Satellite + Mei 2025 / Mei 2026 Street View!
     ========================================================================= */

  /* 1A) M BLOC SPACE FRONTAGE — 16 Heritage 1950s Peruri Jengki Houses on Jl. Panglima Polim No. 37 (w498427722) */
  addDet('w498427722', ({ fid, f, o }) => {
    const L = Math.max(132, Math.min(144, o.L));
    const W = Math.max(13.5, Math.min(16.5, o.W));
    const nBay = 16, bayL = L / nBay;
    const jMats = [matJengkiWhite, matKejagWhite, matJengkiWhite, matJengkiMint];
    /* Continuous car-free geometric paver promenade & tactile strip along Jl. Panglima Polim (-v = West) */
    LMK.put(stoneLM, box(f, 0, -2.5, -0.15, L + 10, 0.34, W + 11.5), fid);
    LMK.put(matTactileYel, box(f, 0, -(W * 0.5 + 5.6), 0.19, L + 6, 0.03, 0.42), fid);
    /* Green bicycle lane + black-and-white curb edge facing Jl. Panglima Polim */
    LMK.put(matBikeGreen, box(f, 0, -(W * 0.5 + 8.9), 0.06, L + 6, 0.03, 1.55), fid);

    for (let i = 0; i < nBay; i++) {
      const u = -L * 0.5 + (i + 0.5) * bayL;
      const isCenterLobby = i === 7 || i === 8;
      if (isCenterLobby) {
        /* Signature recessed bright-white M Bloc Main Pedestrian Entry Lobby (exact Mei 2025 Street View!) */
        LMK.put(matCswWhite, box(f, u, 2.2, 0.18, bayL + 0.1, 6.2, W - 4.8), fid);
        LMK.put(matMblocWarm, box(f, u, -1.6, 0.55, bayL * 0.85, 3.3, 0.35), fid);
        LMK.put(matCswWhite, box(f, u, -(W * 0.5 - 0.5), 4.0, bayL + 0.2, 2.8, 3.2), fid);
        LMK.put(matTerra, gableRoof(f, u, 1.2, 6.45, bayL + 0.15, W - 2.2, 2.5), fid);
        continue;
      }
      const bodyM = jMats[i % jMats.length];
      LMK.put(bodyM, box(f, u, 0, 0.18, bayL - 0.16, 6.5, W - 0.6), fid);
      /* Warm glowing indie storefronts (Marté M Bloc, Mbok Ndoro, Tokyo Skipjack, Oeang, Hattori, Monsora) */
      LMK.put(matMblocWarm, box(f, u, -(W * 0.5 - 0.22), 0.72, bayL * 0.74, 2.85, 0.36), fid);
      /* Accent storefront lintels (Mbok Ndoro red, Marté navy, Hattori charcoal) */
      const trimM = i === 3 ? matJengkiRed : i === 1 ? matMrtBlue : i >= 13 ? matCswSteel : woodLM;
      LMK.put(trimM, box(f, u, -(W * 0.5 + 0.02), 3.42, bayL * 0.82, 0.42, 0.46), fid);
      /* Concrete Jengki breeze-block roster upper screens & pentagon ventilations */
      LMK.put(matRoster, box(f, u, -(W * 0.5 - 0.08), 4.25, bayL * 0.48, 1.65, 0.36), fid);
      /* Warm terracotta clay tile Jengki pitched roofs */
      LMK.put(matTerra, gableRoof(f, u, 0, 6.65, bayL + 0.16, W + 0.9, i % 2 === 0 ? 2.55 : 2.15), fid);
      /* Tilted V-shaped Jengki concrete columns supporting front horizontal marquee */
      const colFr = frame(...f.P(u - bayL * 0.38, -(W * 0.5 + 2.35)), f.a);
      const colG = new THREE.CylinderGeometry(0.44, 0.22, 3.65, 6);
      colG.rotateZ(0.14); colG.rotateY(colFr.ry); colG.translate(colFr.cx, 2.0, colFr.cz);
      LMK.put(matJengkiWhite, colG, fid);
    }
    /* Continuous white Jengki marquee + bright white center lobby fascia + M Bloc Media LED ribbon */
    LMK.put(matJengkiWhite, box(f, 0, -(W * 0.5 + 1.85), 3.70, L + 1.8, 0.44, 4.5), fid);
    LMK.put(matCswWhite, box(f, 0, -(W * 0.5 + 2.10), 3.62, bayL * 2.4, 1.25, 5.2), fid);
    LMK.put(matMblocMedia, box(f, 0, -(W * 0.5 + 4.18), 3.92, L * 0.52, 1.05, 0.18), fid);
    /* Iconic red-and-white M BLOC rooftop sign above central lobby marquee (exact Mei 2025 Street View!) */
    mountLogoOnFrame(ctx, f, 0, -(W * 0.5 + 4.0), 6.55, 11.8, 4.9, Math.PI, logoMBloc, {
      rooftop: { roofY: 4.82, postMat: matCswSteel, fid }, label: 'M Bloc Lobby Sign',
    });
    /* Signature yellow geometric "M" street sculpture + red fire hydrant + faceted bollards + twin-arm lamps */
    const [mx, mz] = f.P(-10.5, -(W * 0.5 + 4.3));
    const mf = frame(mx, mz, f.a);
    const [mLx, mLz] = mf.P(-0.85, 0), [mRx, mRz] = mf.P(0.85, 0);
    LMK.put(matTactileYel, box(mf, -0.85, 0, 0.18, 0.42, 2.6, 0.42), fid);
    LMK.put(matTactileYel, box(mf,  0.85, 0, 0.18, 0.42, 2.6, 0.42), fid);
    LMK.put(matTactileYel, tubeBetween([mLx, 2.6, mLz], [mx, 1.4, mz], 0.22, 6), fid);
    LMK.put(matTactileYel, tubeBetween([mRx, 2.6, mRz], [mx, 1.4, mz], 0.22, 6), fid);
    LMK.put(matJengkiRed, cyl(...f.P(L * 0.47, -(W * 0.5 + 3.2)), 0.18, 0.88, 0.16, 0.18, 8), fid); // corner fire hydrant
    for (let u = -L * 0.48; u <= L * 0.48; u += 6.5) {
      const [bx, bz] = f.P(u, -(W * 0.5 + 6.9));
      addFacetBollard(bx, bz, fid);
    }
    for (let u = -L * 0.44; u <= L * 0.44; u += 20.0) {
      const [lx, lz] = f.P(u, -(W * 0.5 + 7.2));
      addBetawiLamp(lx, lz, f.a - Math.PI * 0.5, fid);
    }
  });

  /* 1B) M BLOC LIVE HOUSE, CREATIVE HALL & MATALOKAL (Bright Silver/Galvalume Multi-Bay Industrial Warehouses — Satellite Verified!) */
  const buildGalvalumeWarehouse = (ring, fid, f, o, H = 10.6, bays = 4) => {
    const inR = safeInset(ring, 0.12) || ring;
    const rfR = safeInset(ring, 0.52) || scaleR(ring, 0.94);
    LMK.put(stoneLM, ext([ring], -0.15, 0.6), fid);
    LMK.put(matBrickRed, ext([inR], 0.6, H - 0.6), fid);
    LMK.put(matMblocWarm, ringWallBand(ring, 1.0, 4.1, 0.24, 0.38), fid);
    LMK.put(matRoster, ringWallBand(ring, 4.6, Math.min(H - 1.8, 6.8), 0.28, 0.42), fid);
    LMK.put(matCswSteel, ringWallBand(ring, H - 0.65, H + 0.42, 0.68, 0.5), fid);
    for (const e of edges(inR, 8)) {
      const nP = Math.max(3, Math.floor(e.l / 7.5));
      for (let k = 0; k <= nP; k++) LMK.put(matCswSteel, box(e.fr, (k / nP) * e.l, -0.22, 0.55, 0.46, H - 0.45, 0.46), fid);
    }
    LMK.put(matGalvalume, ext([rfR], H - 0.35, H + 0.18), fid);
    /* Bright corrugated silver/galvalume multi-bay vaulted/gabled factory roofs strictly contained inside safeRoofBox */
    const rb = safeRoofBox(ring, { maxW: Math.min(68, o.L * 0.92), maxD: Math.min(40, o.W * 0.92), minW: 6.0, minD: 4.5, margin: 0.9 });
    if (rb) {
      const rFr = frame(rb.cx, rb.cz, rb.ang);
      const nB = Math.max(1, Math.min(bays, Math.floor(rb.pw / 9.5)));
      const bW = rb.pw / nB;
      for (let i = 0; i < nB; i++) {
        const u = -rb.pw * 0.5 + (i + 0.5) * bW;
        LMK.put(matGalvalume, gableRoof(rFr, u, 0, H + 0.18, bW * 0.98, rb.pd, Math.min(2.6, bW * 0.16)), fid);
        LMK.put(matSkylight, box(rFr, u, 0, H + 0.35, bW * 0.18, Math.min(2.3, bW * 0.14), rb.pd * 0.82), fid);
      }
    }
  };
  addDet('w659855775', ({ fid, ring, f, o }) => buildGalvalumeWarehouse(ring, fid, f, o, 11.4, 4)); // M Bloc Live House & Creative Hall
  addDet('w659855776', ({ fid, ring, f, o }) => buildGalvalumeWarehouse(ring, fid, f, o, 10.8, 2)); // Ex-Gudang Percetakan Timur
  addDet('w659855778', ({ fid, ring, f, o }) => buildGalvalumeWarehouse(ring, fid, f, o, 8.6, 2));  // M Bloc Market South Hall
  addDet('w659855779', ({ fid, ring, f, o }) => buildGalvalumeWarehouse(ring, fid, f, o, 8.6, 2));  // M Bloc Gallery Mid Hall
  addDet('w659855780', ({ fid, ring, f, o }) => buildGalvalumeWarehouse(ring, fid, f, o, 8.8, 2));  // M Bloc Creative Hall North
  addDet('w659855774', ({ fid, ring, f, o }) => buildGalvalumeWarehouse(ring, fid, f, o, 8.4, 1));  // Matalokal / Ex-Peruri Annex

  /* 1C) M BLOC WANDELGANG, MURAL ALLEY, OPEN AMPHITHEATER & CREATIVE COURTYARD (w659855777 + w659855773) */
  addDet('w659855777', ({ fid, ring, f, o }) => {
    const L = Math.min(43, Math.max(28, o.L * 0.94)), W = Math.min(19, Math.max(13, o.W * 0.92));
    LMK.put(matAndesite, ext([ring], -0.15, 0.24), fid);
    /* Exposed brick gallery + vibrant street-art mural wall + white concrete roster screen */
    LMK.put(matBrickRed, box(f, -L * 0.22, W * 0.28, 0.22, L * 0.48, 5.2, 5.2), fid);
    LMK.put(matMural, box(f, -L * 0.22, W * 0.28 - 2.68, 0.85, L * 0.44, 3.6, 0.16), fid);
    LMK.put(matRoster, box(f, L * 0.24, W * 0.30, 0.22, L * 0.40, 3.8, 0.44), fid);
    /* Stepped timber-and-brick outdoor amphitheater + warm Edison string light pergola */
    for (let st = 0; st < 4; st++) {
      LMK.put(st % 2 === 0 ? woodLM : matBrickRed, box(f, L * 0.16, -W * 0.12 + st * 1.15, 0.22 + st * 0.40, 15.5 - st * 1.1, 0.42, 1.1), fid);
    }
    for (let u = -L * 0.36; u <= L * 0.36; u += 7.5) {
      const [px, pz] = f.P(u, -W * 0.26);
      LMK.put(matCswSteel, cyl(px, pz, 0.22, 4.4, 0.08, 0.07, 6), fid);
      addSeat(f, u, -W * 0.28, 0.22, 2.2, 1);
    }
    LMK.put(matMblocWarm, box(f, 0, -W * 0.26, 4.55, L * 0.74, 0.14, 0.14), fid);
    /* Southern terrace koi pond & wooden deck strip */
    LMK.put(matPoolRefl, box(f, -L * 0.20, -W * 0.30, 0.20, 9.5, 0.18, 3.6), fid);
    LMK.put(woodLM, box(f, -L * 0.20, -W * 0.10, 0.24, 10.5, 0.14, 2.4), fid);
  });

  /* 1D) PERUM PERURI 1950s HERITAGE PRODUCTION COMPLEX (Warm Terracotta Clay-Tile Roofs & Cream Art-Deco Walls — Satellite + Street View Verified!) */
  const peruriTerracottaHalls = [
    ['w659855773', 9.2, matJengkiWhite, true],  // Matalokal / Creative Wing Utara
    ['w659855766', 10.2, matSqCream, false],
    ['w659855768', 9.6, matJengkiWhite, false],
    ['w659855769', 10.5, matSqCream, false],
    ['w659855770', 9.8, matJengkiWhite, false],
    ['w659855771', 10.6, matSqCream, false],    // Peruri NE Heritage Courtyard Hall (L/U-shape!)
    ['w659855772', 10.2, matSqCream, false],
    ['w659855781', 10.4, matSqCream, false],    // Peruri East Heritage Wing facing Jl. Palatehan
    ['w498427710', 9.8, matJengkiWhite, false], // Peruri North Heritage Wing facing Taman Kota Peruri
    ['w659855767', 6.4, matBrickRed, false],
    ['w498427715', 4.6, matCswWhite, false],    // Peruri East Guardhouse / Covered Gate
  ];
  for (const [pid, pH, wallM, hasMural] of peruriTerracottaHalls) {
    addDet(pid, ({ fid, ring }) => {
      const inR = safeInset(ring, 0.10) || ring;
      const rfR = safeInset(ring, 0.55) || scaleR(ring, 0.94);
      LMK.put(stoneLM, ext([ring], -0.15, 0.65), fid);
      LMK.put(wallM, ext([inR], 0.65, pH - 0.8), fid);
      LMK.put(matMblocWarm, ringWallBand(ring, 1.1, 3.6, 0.22, 0.36), fid);
      LMK.put(matRoster, ringWallBand(ring, 4.4, Math.min(pH - 1.6, 6.4), 0.26, 0.42), fid);
      LMK.put(matJengkiWhite, ringWallBand(ring, pH - 0.85, pH + 0.35, 0.66, 0.5), fid);
      LMK.put(matTerra, ext([rfR], pH - 0.3, pH + 0.25), fid);
      /* Terracotta hipped/gabled heritage roof strictly contained via safeRoofBox (ZERO U-courtyard float!) */
      const rb = safeRoofBox(ring, { maxW: 72.0, maxD: 26.0, minW: 4.5, minD: 3.5, margin: 0.7 });
      if (rb) {
        const rFr = frame(rb.cx, rb.cz, rb.ang);
        LMK.put(matTerra, gableRoof(rFr, 0, 0, pH + 0.20, rb.pw + 1.0, rb.pd + 1.0, Math.min(3.1, rb.pd * 0.22)), fid);
        if (hasMural) LMK.put(matMural, box(rFr, 0, -(rb.pd * 0.5 + 0.35), 1.0, Math.min(24, rb.pw * 0.42), 3.8, 0.16), fid);
      }
    });
  }

  /* 1E) M BLOC SOUTH EDGE (Hattori Corner w498430695, Kedai Kopi Nopo & Southern Peruri Heritage Row w539176313..23) */
  const mblocSouthRow = [
    ['w498430695', 9.2, matJengkiWhite, matCswSteel], // Hattori Blok M Japanese Shabu & Yakiniku AYCE
    ['w539176313', 6.8, matSqCream, woodLM],
    ['w539176314', 7.4, matJengkiWhite, matBrickRed],
    ['w539176315', 5.8, matJengkiMint, woodLM],
    ['w539176316', 7.6, matSqCream, matCswSteel],
    ['w539176317', 6.8, matJengkiWhite, matJengkiOchre],
    ['w539176318', 6.4, matSqCream, woodLM],
    ['w539176319', 6.4, matJengkiWhite, matBrickRed],
    ['w539176320', 6.6, matJengkiMint, matCswSteel],
    ['w539176321', 7.8, matSqCream, woodLM],
    ['w539176322', 6.2, matJengkiWhite, matCswSteel],
    ['w539176323', 7.4, matBrickRed, matCswSteel],
    ['w539176962', 8.2, matJengkiWhite, woodLM], // Kedai Kopi Nopo corner
  ];
  for (const [sid, sH, wM, awnM] of mblocSouthRow) {
    addDet(sid, ({ fid, ring }) => {
      buildCommercialBlock(ring, fid, {
        H: sH, podH: 3.6, wallMat: wM, glassMat: matMrtGlass,
        finMat: matJengkiWhite, accentMat: null, awningMat: awnM,
        roofStyle: 'pitched', roofMat: matTerra, floorStep: 3.3, pilasterStep: 4.5,
      });
    });
  }

  /* 1F) TAMAN KOTA PERURI (w28715528) — ARUÉ (w498427718/19/20/1488117819), 3 OSM Retention Ponds, Boardwalks,
         Menara Peruri Brick Chimney (w1488117802), Jl. Trunojoyo Mint-Roster Wall & THE TRUNO Gate, & Jl. Palatehan Heritage Wall! */
  for (const [aid, aH, wM, rStyle] of [
    ['w498427718', 7.2, matJengkiWhite, 'pitched'], // ARUÉ creative house NW corner
    ['w498427719', 8.6, matSqCream, 'pitched'],     // Peruri North Villa East
    ['w498427720', 8.4, matJengkiMint, 'pitched'],  // Peruri North Villa Center (Street View Mei 2026!)
    ['w1488117819', 4.6, woodLM, 'flat'],           // Taman Kota Peruri Park Pavilion
  ]) {
    addDet(aid, ({ fid, ring }) => {
      buildCommercialBlock(ring, fid, {
        H: aH, podH: 3.6, wallMat: wM, glassMat: matPuprGlass,
        finMat: matCswWhite, accentMat: matKejagGreen, awningMat: matCswSteel,
        roofStyle: rStyle, roofMat: matTerra, floorStep: 3.4, pilasterStep: 4.6,
      });
    });
  }
  {
    const fid = addFeat('m', { id: 'jaksel_taman_kota_peruri', n: 'Taman Kota Peruri (Kota Peruri Park)', t: 'park', h: 26 }, [-3125, 6296], 10);
    /* Lush garden-city lawn floor & gravel/andesite festival plaza (w1488117801) */
    LMK.put(matGrassPark, box(frame(-3115, 6294, 0), 0, 0, 0.03, 152, 0.14, 78), fid);
    LMK.put(stoneLM, box(frame(-3178, 6289, 0), 0, 0, 0.12, 18.0, 0.12, 21.0), fid); // Amphitheater/festival plaza
    /* 3 Real OSM Retention Ponds & Bioswales (w1488117809, w1488117810, w1488117813) + Lit Wooden Boardwalks */
    const ponds = [
      [-3130, 6324, 18, 15],
      [-3098, 6303, 28, 34],
      [-3171, 6325, 13, 12],
    ];
    for (const [px, pz, pw, pd] of ponds) {
      LMK.put(stoneLM, box(frame(px, pz, 0.08), 0, 0, 0.08, pw + 1.4, 0.28, pd + 1.4), fid);
      LMK.put(matPoolRefl, box(frame(px, pz, 0.08), 0, 0, 0.16, pw, 0.24, pd), fid);
      /* Timber boardwalk bridging across retention pond + warm walkway LED rail */
      LMK.put(woodLM, box(frame(px, pz, 0.08), 0, 0, 0.42, pw + 3.2, 0.14, 2.8), fid);
      for (const sd of [-1.32, 1.32]) {
        LMK.put(matCswSteel, box(frame(px, pz, 0.08), 0, sd, 1.25, pw + 2.8, 0.08, 0.08), fid);
        LMK.put(matMblocWarm, box(frame(px, pz, 0.08), 0, sd, 0.62, pw + 2.2, 0.08, 0.08), fid);
      }
    }
    /* Historic Brick Chimney "Menara Peruri" (exact OSM w1488117802 @ -3096, 6331!) */
    ctx.LMSKIP?.add('w1488117802');
    LMK.put(stoneLM, box(frame(-3096, 6331, 0), 0, 0, -0.15, 5.2, 2.4, 5.2), fid);
    LMK.put(matBrickRed, cyl(-3096, 6331, 2.2, 23.5, 1.75, 1.05, 12), fid);
    for (const yBand of [6.5, 12.5, 18.5, 24.6]) {
      const rB = 1.78 - ((yBand - 2.2) / 23.5) * 0.70;
      LMK.put(matCswSteel, cyl(-3096, 6331, yBand, 0.35, rB, rB, 12), fid);
    }
    /* Jl. Trunojoyo North Perimeter Wall (exact Mei 2026 Street View step_45.png: black split-stone base + mint-green breeze-block roster framed in blue + THE TRUNO portal!) */
    for (let x = -3184; x <= -2974; x += 6.0) {
      if (x > -3040 && x < -3018) continue; // Gate gap
      LMK.put(matCswSteel, box(frame(x, 6245.5, 0), 0, 0, -0.15, 5.8, 1.05, 0.38), fid);
      LMK.put(matJengkiMint, box(frame(x, 6245.5, 0), 0, 0, 0.90, 5.4, 1.35, 0.24), fid);
      LMK.put(matPlnSkyBlue, box(frame(x, 6245.5, 0), 0, 0, 2.25, 5.9, 0.18, 0.42), fid);
      LMK.put(matCswSteel, box(frame(x - 2.9, 6245.5, 0), 0, 0, -0.15, 0.45, 2.55, 0.48), fid);
    }
    /* Overhead brown THE TRUNO Portal Gate + yellow tactile sidewalk + faceted bollards + green bike lane */
    const fTruno = frame(-3029, 6245.5, 0);
    LMK.put(matCswSteel, box(fTruno, -8.5, 0, -0.15, 1.15, 4.4, 1.15), fid);
    LMK.put(matCswSteel, box(fTruno,  8.5, 0, -0.15, 1.15, 4.4, 1.15), fid);
    LMK.put(woodLM, box(fTruno, 0, 0, 3.85, 18.4, 1.55, 0.65), fid);
    LMK.put(matCswAlum, box(fTruno, 0, -0.35, 4.35, 12.0, 0.55, 0.14), fid);
    addTactileWalkStrip(-3190, 6242.2, -2966, 6242.2, 3.4, fid);
    LMK.put(matBikeGreen, box(frame(-3078, 6238.8, 0), 0, 0, 0.05, 224, 0.03, 1.5), fid);
    for (let x = -3184; x <= -2972; x += 8.0) addFacetBollard(x, 6240.6, fid);

    /* Jl. Palatehan East Peruri Heritage Perimeter Wall (exact Mei 2025 Street View step_59.png: crazy-paved cream stone piers + white globe lamps + white steel picket fence!) */
    for (let z = 6250; z <= 6456; z += 5.5) {
      if (z > 6338 && z < 6352) continue; // Peruri East gate
      LMK.put(matSqCream, box(frame(-2962.5, z, Math.PI * 0.5), 0, 0, -0.15, 5.3, 0.85, 0.42), fid);
      LMK.put(matCswWhite, box(frame(-2962.5, z, Math.PI * 0.5), 0, 0, 0.70, 5.1, 1.25, 0.12), fid);
      LMK.put(matSqCream, box(frame(-2962.5, z - 2.75, 0), 0, 0, -0.15, 0.56, 2.25, 0.56), fid);
      if (Math.round(z) % 11 === 0) {
        LMK.put(matMblocWarm, new THREE.SphereGeometry(0.24, 8, 6).translate(-2962.5, 2.38, z - 2.75), fid);
      }
    }
    addTactileWalkStrip(-2959.5, 6248, -2959.5, 6468, 3.0, fid);
  }

  /* =========================================================================
     2) LAPANGAN BHAYANGKARA MABES POLRI (w28197985 + w529429593 + w1296446324)
        Exact Satellite + Street View Mei 2025/2026: 400m Red Running Track, Dual Soccer Pitches,
        Grandstand, Twin Gold-Medallion POLRI Iron Gate (Palatehan) & Pendopo Gate (Trunojoyo)!
     ========================================================================= */
  addDet('w1296446324', ({ fid, f, o }) => {
    /* Covered Grandstand Tribunes on North Edge of Lapangan Bhayangkara */
    const L = Math.max(44, o.L * 0.96), W = Math.max(9.5, o.W * 0.94);
    LMK.put(stoneLM, box(f, 0, 0, -0.15, L, 0.75, W), fid);
    for (let st = 0; st < 4; st++) {
      LMK.put(matKejagWhite, box(f, 0, -W * 0.35 + st * 1.45, 0.60 + st * 0.55, L - 2.0, 0.52, 1.35), fid);
    }
    LMK.put(matCswSteel, box(f, 0, 0, 4.6, L + 1.2, 0.32, W + 2.2), fid);
    LMK.put(matTerra, box(f, 0, 0, 4.92, L + 1.6, 0.42, W + 2.6), fid);
    for (let u = -L * 0.46; u <= L * 0.46; u += 9.5) {
      LMK.put(matCswSteel, box(f, u, -W * 0.42, 0.55, 0.38, 4.1, 0.38), fid);
    }
  });
  for (const [bid, bH] of [['w529429595', 6.2], ['w529429596', 6.2]]) {
    addDet(bid, ({ fid, ring }) => {
      buildCommercialBlock(ring, fid, {
        H: bH, podH: 3.4, wallMat: matKejagWhite, glassMat: matPuprGlass,
        finMat: matCswWhite, accentMat: goldM, awningMat: matTerra, roofStyle: 'pitched', roofMat: matTerra,
      });
    });
  }
  {
    const cx = -2867.5, cz = 6294.0;
    const fid = addFeat('m', { id: 'jaksel_lapangan_bhayangkara', n: 'Lapangan Bhayangkara Mabes Polri', t: 'park', h: 16 }, [cx, cz], 10);
    const fBh = frame(cx, cz, 0);
    /* Base park turf + 400m oval synthetic red running track + white lane lines */
    LMK.put(matGrassPark, box(fBh, 0, 0, 0.02, 138, 0.12, 100), fid);
    LMK.put(matTrackRed, box(fBh, 0, 0, 0.12, 78, 0.08, 66), fid);
    for (const sd of [-39, 39]) {
      LMK.put(matTrackRed, cyl(cx + sd, cz, 0.12, 0.08, 33.0, 33.0, 28), fid);
    }
    /* Inner lush green soccer/mini-soccer field + crisp white touchlines & twin center circles (matching Satellite photo!) */
    LMK.put(matGrassPark, box(fBh, 0, 0, 0.18, 76, 0.08, 50), fid);
    for (const sd of [-38, 38]) LMK.put(matGrassPark, cyl(cx + sd, cz, 0.18, 0.08, 25.0, 25.0, 24), fid);
    LMK.put(matCswWhite, box(fBh, 0, -23.5, 0.26, 74, 0.03, 0.32), fid);
    LMK.put(matCswWhite, box(fBh, 0,  23.5, 0.26, 74, 0.03, 0.32), fid);
    LMK.put(matCswWhite, box(fBh, -37, 0, 0.26, 0.32, 0.03, 47.4), fid);
    LMK.put(matCswWhite, box(fBh,  37, 0, 0.26, 0.32, 0.03, 47.4), fid);
    LMK.put(matCswWhite, box(fBh,   0, 0, 0.26, 0.32, 0.03, 47.4), fid);
    for (const offX of [-18.5, 18.5]) {
      LMK.put(matCswWhite, new THREE.TorusGeometry(6.8, 0.16, 4, 24).rotateX(Math.PI * 0.5).translate(cx + offX, 0.27, cz), fid);
    }
    /* 4 Stadium Floodlight Masts */
    for (const sx of [-58, 58]) {
      for (const sz of [-38, 38]) {
        LMK.put(matCswAlum, cyl(cx + sx, cz + sz, -0.15, 18.5, 0.38, 0.18, 8), fid);
        LMK.put(matCswLed, box(frame(cx + sx, cz + sz, Math.atan2(-sz, -sx)), 0, 0, 18.2, 0.45, 1.35, 3.4), fid);
      }
    }
    /* Monumental West Gate on Jl. Palatehan (exact Mei 2025 Street View step_61.png: sandstone inlay cream piers + spire finials + arched iron gate + twin gold POLRI medallions!) */
    const fWG = frame(-2938.5, 6294.0, Math.PI * 0.5);
    for (const du of [-7.2, 7.2]) {
      LMK.put(matJengkiOchre, box(fWG, du, 0, -0.15, 1.9, 5.2, 1.9), fid);
      LMK.put(stoneLM, box(fWG, du, 0, 0.55, 2.02, 3.8, 1.15), fid);
      LMK.put(matRustSlats, box(fWG, du, 0, 5.0, 2.5, 0.65, 2.5), fid);
      LMK.put(matCswSteel, cyl(...fWG.P(du, 0), 5.65, 1.5, 0.08, 0.03, 6), fid);
    }
    LMK.put(matCswSteel, box(fWG, 0, 0, 0.25, 12.6, 3.6, 0.14), fid);
    for (const du of [-2.8, 2.8]) {
      const [mgx, mgz] = fWG.P(du, 0);
      LMK.put(goldM, new THREE.CylinderGeometry(1.05, 1.05, 0.22, 16).rotateX(Math.PI * 0.5).rotateY(fWG.ry).translate(mgx, 1.9, mgz), fid);
    }
    for (const sd of [-1, 1]) {
      LMK.put(matJengkiOchre, box(fWG, sd * 13.5, 0, -0.15, 10.5, 3.2, 0.55), fid);
      LMK.put(matRustSlats, box(fWG, sd * 13.5, 0, 3.05, 10.8, 0.28, 0.68), fid);
    }
    /* North Perimeter Wall & Brown-Roofed Pendopo Entrance Gate on Jl. Trunojoyo (Street View Mei 2026 step_49.png!) */
    for (let x = -2934; x <= -2800; x += 6.5) {
      if (x > -2878 && x < -2856) continue;
      LMK.put(matSqCream, box(frame(x, 6241.5, 0), 0, 0, -0.15, 0.85, 2.6, 0.85), fid);
      LMK.put(matRustSlats, box(frame(x, 6241.5, 0), 0, 0, 2.45, 1.08, 0.35, 1.08), fid);
      LMK.put(matCswSteel, box(frame(x + 3.25, 6241.5, 0), 0, 0, 0.45, 5.6, 1.85, 0.12), fid);
    }
    LMK.put(matRustSlats, gableRoof(frame(-2867, 6242.5, 0), 0, 0, 4.2, 22.0, 8.5, 2.4), fid);
    for (const dx of [-8.5, 8.5]) LMK.put(matSqCream, box(frame(-2867 + dx, 6242.5, 0), 0, 0, -0.15, 1.2, 4.4, 1.2), fid);
    mountLogoOnFrame(ctx, frame(-2867, 6241.5, 0), 0, -4.4, 4.5, 8.8, 2.1, Math.PI, logoPolri, { mat: matCswSteel, depth: 0.32, fid, label: 'Lapangan Bhayangkara Gate' });
    /* Green Bike Lane + Orange YANKA POLRI Traffic Barriers on Jl. Trunojoyo */
    LMK.put(matBikeGreen, box(frame(-2867, 6236.8, 0), 0, 0, 0.05, 138, 0.03, 1.5), fid);
    for (let x = -2926; x <= -2810; x += 14) {
      LMK.put(matBlokMOrange, box(frame(x, 6236.2, 0), 0, 0, 0.06, 1.15, 0.85, 0.46), fid);
    }
    addTactileWalkStrip(-2941.5, 6246, -2941.5, 6346, 3.0, fid);
  }

  /* =========================================================================
     3) KANTOR PUSAT PT PLN (PERSERO) (w28715519, w659855758, r10674798, w659855760)
        Exact Mei 2025 Street View (step_55.png) + Satellite Waffle-Skylight Atrium!
     ========================================================================= */
  addDet('w28715519', ({ fid, cx, cz, ring }) => {
    /* Main PLN HQ Slab (white horizontal spandrels + teal ribbon glazing + signature BRIGHT PLN-BLUE cantilevered roof fascia!) */
    const H = 36.0;
    const baseR = safeInset(ring, 0.08) || ring;
    const glsR = safeInset(ring, 0.56) || scaleR(ring, 0.94);
    const spandR = safeInset(ring, 0.14) || ring;
    LMK.put(stoneLM, ext([ring], -0.15, 1.2), fid);
    LMK.put(matCswWhite, ext([baseR], 1.2, 5.2), fid);
    LMK.put(matPuprGlass, ext([glsR], 5.2, H - 2.6), fid);
    for (let y = 5.2; y <= H - 3.2; y += 3.4) {
      LMK.put(matCswWhite, ext([spandR], y, y + 1.35), fid);
    }
    /* Signature bright PLN-blue deep cantilevered crown fascia + golden lightning accent */
    LMK.put(matPlnSkyBlue, ringWallBand(ring, H - 2.6, H + 0.85, 1.35, -0.15), fid);
    LMK.put(goldM, ringWallBand(ring, H - 2.95, H - 2.60, 0.92, 0.35), fid);
    LMK.put(matRoofDark, ext([safeInset(ring, 0.65) || scaleR(ring, 0.92)], H - 0.5, H + 0.15), fid);
    const rb = safeRoofBox(ring, { maxW: 16.0, maxD: 8.5, minW: 4.5, minD: 3.5, margin: 1.8 });
    if (rb) LMK.put(matCswSteel, box(frame(rb.cx, rb.cz, rb.ang), 0, 0, H + 0.15, rb.pw, 2.2, rb.pd), fid);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.99), cx, cz, 0, -1, H - 1.0, 20.0, 4.2, logoPln, {
      backing: { mat: matPlnSkyBlue, depth: 0.42, fid }, label: 'PT PLN Kantor Pusat North',
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.99), cx, cz, -1, 0, H - 1.0, 14.0, 3.4, logoPln, {
      backing: { mat: matPlnSkyBlue, depth: 0.42, fid }, label: 'PT PLN Kantor Pusat West',
    });
  });

  addDet('w659855760', ({ fid, ring }) => {
    /* PLN HQ West Iconic Waffle-Skylight Atrium Building (31x30 m — unmistakably visible on Google Maps satellite!) */
    const H = 18.5;
    buildCommercialBlock(ring, fid, {
      H, podH: 4.5, wallMat: matCswWhite, glassMat: matPuprGlass,
      finMat: matCswWhite, accentMat: matPlnSkyBlue, awningMat: null, roofMat: matCswWhite,
    });
    /* 4x3 recessed waffle skylight grid right on the white roof deck! */
    const rb = safeRoofBox(ring, { maxW: 24.0, maxD: 24.0, minW: 10.0, minD: 10.0, margin: 1.8 });
    if (rb) {
      const rFr = frame(rb.cx, rb.cz, rb.ang);
      LMK.put(matSkylight, box(rFr, 0, 0, H + 0.18, rb.pw, 0.45, rb.pd), fid);
      for (let k = -1.5; k <= 1.5; k += 1.0) {
        LMK.put(matCswWhite, box(rFr, (k / 2) * rb.pw, 0, H + 0.25, 0.85, 0.65, rb.pd + 0.6), fid);
        LMK.put(matCswWhite, box(rFr, 0, (k / 2) * rb.pd, H + 0.25, rb.pw + 0.6, 0.65, 0.85), fid);
      }
    }
  });

  for (const [plnId, pH] of [['w659855758', 46.0], ['r10674798', 22.0]]) {
    addDet(plnId, ({ fid, ring }) => {
      buildCommercialBlock(ring, fid, {
        H: pH, podH: 5.0, wallMat: matKejagWhite, glassMat: matPuprGlass,
        finMat: matCswWhite, accentMat: matPlnSkyBlue, awningMat: null, floorStep: 3.5, pilasterStep: 5.5,
      });
    });
  }
  /* PLN Main Cantilevered Steel Gate Canopy facing Jl. Trunojoyo (Street View step_55.png!) */
  {
    const fPG = frame(-2688, 6245, 0);
    LMK.put(matCswSteel, box(fPG, 0, 0, 4.6, 28.0, 0.68, 7.2), -1);
    for (const du of [-11.5, 11.5]) LMK.put(matCswSteel, box(fPG, du, 0, -0.15, 1.4, 4.8, 3.8), -1);
    LMK.put(matCswAlum, box(fPG, 0, 0, 0.2, 20.0, 2.2, 0.16), -1);
    mountLogoOnFrame(ctx, fPG, 0, -3.65, 4.95, 11.0, 2.2, Math.PI, logoPln, { mat: matPlnSkyBlue, depth: 0.34, fid: -1, label: 'PLN Main Gate' });
  }
  for (const [id, h] of [['w498498947', 10.5], ['w498498937', 10.5], ['w528298798', 9.5], ['w498498949', 7.5]]) {
    addDet(id, ({ fid, ring }) => {
      buildCommercialBlock(ring, fid, {
        H: h, podH: 3.8, wallMat: matKejagWhite, glassMat: matPuprGlass,
        finMat: matCswWhite, accentMat: matPlnSkyBlue, awningMat: matCswSteel,
      });
    });
  }

  /* =========================================================================
     4) TERMINAL BLOK M & BLOK M HUB GOJEK (w539176312 + w1047011060 + 4 ISLAND CANOPIES!)
        FIXES 100% OF:
        - Giant broken 340x48m OBB tin sheet smothering 6 busway lanes & Melawai shops!
        - Stray orange-roofed "rumah nyasar" (w1047011060) poking through the terminal roof!
        - Stray trees growing through the busway!
        Builds EXACT Street View (step_80.png, step_129.png, step_133.png, final_step_86.png) architecture!
     ========================================================================= */
  const buildMalBlokMOctagonDome = (cx, cz, fid) => {
    /* Iconic Octagonal Stair/Escalator Dome Pavilion of Mal Blok M / Terminal Blok M (step_133.png & step_129.png!) */
    const fr = frame(cx, cz, 0);
    LMK.put(stoneLM, cyl(cx, cz, -0.15, 0.55, 5.2, 5.0, 8), fid);
    /* Teal square corner columns + warm glowing interior stair entry visible at night */
    LMK.put(matMrtGlass, cyl(cx, cz, 0.40, 3.6, 3.8, 3.8, 8), fid);
    LMK.put(matMblocWarm, cyl(cx, cz, 0.90, 2.5, 3.35, 3.35, 8), fid);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      LMK.put(matBlokMTeal, cyl(cx + Math.cos(a) * 4.2, cz + Math.sin(a) * 4.2, 0.35, 3.8, 0.32, 0.32, 6), fid);
    }
    /* Rust-red painted steel X-truss parapet frieze + warm night collar accent */
    LMK.put(matRustSlats, cyl(cx, cz, 4.10, 1.35, 4.65, 4.65, 8), fid);
    LMK.put(matMblocWarm, cyl(cx, cz, 4.02, 0.18, 4.78, 4.78, 8), fid);
    LMK.put(matCswWhite, cyl(cx, cz, 5.38, 0.22, 4.82, 4.82, 8), fid);
    /* Octagonal dark-ribbed hip roof + bulbous blue-teal ribbed onion lantern dome finial */
    LMK.put(matRoofDark, cyl(cx, cz, 5.55, 2.45, 4.85, 1.65, 8), fid);
    LMK.put(matBlokMTeal, new THREE.SphereGeometry(1.48, 12, 10).scale(1.0, 1.12, 1.0).translate(cx, 8.95, cz), fid);
    LMK.put(goldM, cyl(cx, cz, 10.4, 1.6, 0.14, 0.04, 6), fid);
    /* Adjacent translucent arched barrel-vault escalator descent canopy with warm soffit strip */
    LMK.put(matSkylight, curvedCanopyRoof(fr, 11.5, 4.6, 3.8, 1.45, 8), fid);
    LMK.put(matRustSlats, box(fr, 0, 0, 3.65, 11.8, 0.32, 4.9), fid);
    LMK.put(matMblocWarm, box(fr, 0, 0, 3.56, 10.6, 0.14, 1.4), fid);
  };

  /* Exterminate the exact "rumah nyasar" w1047011060 -> turn it into its TRUE Mal Blok M Octagonal Blue-Domed Escalator Pavilion! */
  addDet('w1047011060', ({ fid, cx, cz }) => {
    buildMalBlokMOctagonDome(cx, cz, fid);
  });

  addDet('w539176312', ({ fid, ring }) => {
    /* 4A) Exact 42-vertex OSM polygon of Blok M Hub / Terminal Blok M Southern Underground Concourse Spine (NO giant 340x48 m OBB box!) */
    const inR = safeInset(ring, 0.14) || ring;
    LMK.put(stoneLM, ext([ring], -0.15, 0.55), fid);
    LMK.put(matSqCream, ext([inR], 0.55, 4.65), fid);
    /* Arched basement portals + horizontal white ventilation louver grilles facing north bus lanes (step_80.png!) */
    LMK.put(matCswWhite, ringWallBand(ring, 3.25, 4.35, 0.35, 0.35), fid);
    LMK.put(matRoofDark, ext([safeInset(ring, 0.45) || inR], 4.45, 4.85), fid);
    LMK.put(matRustSlats, ringWallBand(ring, 4.55, 5.15, 0.62, 0.5), fid);

    /* 4B) Signature Series of Octagonal Blue-Domed Stair Pavilions along the spine (step_117, step_129, step_133!) */
    for (const px of [-3088, -2910, -2835, -2782]) {
      buildMalBlokMOctagonDome(px, 6644.5, fid);
    }

    /* 4C) Western Blok M Hub Gojek Plaza (x = -3136..-3090, z = 6599..6644 — exact Mei 2025 Street View final_step_86.png!) */
    const fHub = frame(-3118, 6618, -0.12);
    LMK.put(stoneLM, box(fHub, 0, 0, 0.04, 38.0, 0.18, 34.0), fid);
    /* White perforated steel truss canopy over crisp white retail/ticket kiosk booths */
    LMK.put(matCswAlum, box(fHub, 0, -4.0, 5.2, 26.0, 1.45, 11.5), fid);
    LMK.put(matCswWhite, box(fHub, 0, -4.0, 6.65, 26.8, 0.25, 12.2), fid);
    for (const du of [-11.5, -3.8, 3.8, 11.5]) {
      LMK.put(matCswSteel, cyl(...fHub.P(du, -8.8), 0.15, 5.1, 0.20, 0.18, 8), fid);
      LMK.put(matCswSteel, cyl(...fHub.P(du,  0.8), 0.15, 5.1, 0.20, 0.18, 8), fid);
    }
    for (const du of [-7.5, 0, 7.5]) {
      LMK.put(matCswWhite, box(fHub, du, -4.0, 0.22, 5.4, 3.3, 4.6), fid);
      LMK.put(matMblocWarm, box(fHub, du, -1.65, 0.85, 4.4, 1.85, 0.20), fid);
    }
    /* Dark-green Gojek ride-hail pickup shelter + white tubular lattice entrance arch */
    LMK.put(matKejagGreen, gableRoof(fHub, 0, 9.5, 4.1, 22.0, 6.2, 1.25), fid);
    for (const du of [-9.5, 0, 9.5]) LMK.put(matCswSteel, cyl(...fHub.P(du, 9.5), 0.15, 4.0, 0.16, 0.14, 6), fid);
    LMK.put(matCswWhite, box(fHub, -16.5, 0, 5.6, 0.75, 0.85, 16.0), fid); // white lattice arch top
    for (const dv of [-7.5, 7.5]) LMK.put(matCswWhite, box(fHub, -16.5, dv, 0.15, 0.75, 5.6, 0.75), fid);

    /* 4D) 4 OPEN-AIR TRANSJAKARTA / TERMINAL BLOK M ISLAND PLATFORM CANOPIES (z = 6607, 6613, 6619, 6625)
           Strictly narrow (2.8 m) so all 6 concrete busway lanes STAY WIDE OPEN for live TransJakarta/Metrotrans buses!
           Pitched silver-grey metal roofs + deep rust-red slatted fascia aprons + yellow-black jersey dividers (step_80 & step_133!) */
    const laneZs = [6607.0, 6613.0, 6619.0, 6625.0];
    for (let li = 0; li < laneZs.length; li++) {
      const lz = laneZs[li];
      const lenEast = li < 2 ? 195 : 225;
      const cxBay = li < 2 ? -2905 : -2920;
      const fBay = frame(cxBay, lz, 0);
      /* Raised passenger platform curb */
      LMK.put(stoneLM, box(fBay, 0, 0, 0.04, lenEast, 0.42, 2.35), fid);
      /* Deep rust-red horizontal-slatted fascia apron + pitched silver-grey metal roof + bright warm night soffit strip */
      LMK.put(matRustSlats, box(fBay, 0, 0, 4.25, lenEast + 1.2, 0.72, 3.15), fid);
      LMK.put(matGalvalume, gableRoof(fBay, 0, 0, 4.92, lenEast + 1.6, 3.55, 0.78), fid);
      LMK.put(matMblocWarm, box(fBay, 0, 0, 4.12, lenEast - 4.0, 0.16, 1.55), fid);
      LMK.put(matCswLed, box(fBay, 0, -1.62, 4.30, lenEast - 4.0, 0.14, 0.10), fid);
      LMK.put(matCswLed, box(fBay, 0,  1.62, 4.30, lenEast - 4.0, 0.14, 0.10), fid);
      for (let u = -lenEast * 0.46; u <= lenEast * 0.46; u += 14.0) {
        LMK.put(matCswSteel, box(fBay, u, 0, 0.42, 0.28, 3.9, 0.28), fid);
      }
      /* Yellow-and-black jersey barrier strip dividing open bus lanes */
      for (let bx = cxBay - lenEast * 0.46; bx <= cxBay + lenEast * 0.46; bx += 5.2) {
        LMK.put(Math.round(bx) % 2 === 0 ? matTactileYel : matCswSteel, box(frame(bx, lz - 3.0, 0), 0, 0, 0.04, 2.2, 0.76, 0.42), fid);
      }
    }
    /* Twin blue-curved white globe street lamps & Betawi lamps + Royal-blue north fence along Jl. Sultan Hasanudin */
    for (let lx = -3050; lx <= -2780; lx += 22) {
      addTwinGlobeLamp(lx, 6634.2, 0, fid);
      addBetawiLamp(lx + 10, 6594.5, Math.PI * 0.5, fid);
    }
    for (let fx = -3040; fx <= -2800; fx += 8.0) {
      LMK.put(matMrtBlue, box(frame(fx, 6596.5, 0), 0, 0, 0.35, 7.6, 1.35, 0.14), fid);
    }
    mountLogoOnFrame(ctx, frame(-3005, 6607.0, 0), 0, -1.72, 4.65, 11.5, 2.4, Math.PI, logoTJ, { mat: matCswSteel, depth: 0.34, fid, label: 'Terminal Blok M TJ North' });
  });

  /* Adjacent service/substation pavilions near Terminal Blok M */
  for (const [uid, uH] of [['w539176331', 5.4], ['w516587661', 4.6], ['w516566466', 4.6]]) {
    addDet(uid, ({ fid, ring }) => {
      buildCommercialBlock(ring, fid, {
        H: uH, podH: 3.2, wallMat: matSqCream, glassMat: matMrtGlass,
        finMat: matCswSteel, accentMat: matMrtBlue, awningMat: null,
      });
    });
  }

  /* =========================================================================
     5) BLOK M SQUARE (w516775426) — COMPLETE 4-SIDE + 5-TIER CHECKERED SPIRE +
        ROOFTOP MASJID NURUL IMAN REBUILD (EXACT MEI 2025 / AGU 2024 STREET VIEW!)
     ========================================================================= */
  addDet('w516775426', ({ fid, cx, cz, ring, f }) => {
    const H = 26.8;
    const baseR = safeInset(ring, 0.08) || ring;
    const glsR = safeInset(ring, 0.58) || scaleR(ring, 0.955);
    const spandR = safeInset(ring, 0.16) || ring;
    const roofInR = safeInset(ring, 0.70) || scaleR(ring, 0.92);

    /* 5A) Full 4-side Checkered Cream/Terracotta Perimeter Sidewalk Apron + Granite Plinth */
    LMK.put(matSqCream, box(f, 0, 0, -0.15, 138, 0.28, 122), fid);
    LMK.put(stoneLM, ext([ring], -0.15, 1.0), fid);
    /* Active ground-floor retail arcade & warm interior glow on all 4 facades */
    LMK.put(matSqCream, ext([baseR], 1.0, 5.4), fid);
    LMK.put(matMblocWarm, ringWallBand(ring, 1.1, 4.6, 0.28, 0.36), fid);

    /* 5B) Upper Facades: Teal-Green Reflective Curtain Wall + Folded Geometric Orange & Sage-Teal Chevron ACP Bands!
           Capped cleanly at y = 20.0 m with a crisp cornice belt so the upper signage crown (y = 20.8..26.8 m) has ZERO overlap! */
    LMK.put(matMrtGlass, ext([glsR], 5.4, H - 1.2), fid);
    for (let y = 9.0; y <= 18.0; y += 4.2) {
      LMK.put(matKejagWhite, ext([spandR], y, y + 0.52), fid);
    }
    /* Crisp architectural cornice belt separating chevron panels (5.6..20.0 m) from clean upper signage frieze (20.8..26.8 m) */
    LMK.put(matCswWhite, ringWallBand(ring, 20.0, 20.75, 0.92, 0.45), fid);
    LMK.put(matSqCream, ringWallBand(ring, 20.75, H - 0.85, 0.46, 0.50), fid);
    /* Alternating diagonal/folded geometric Orange/Amber & Sage-Teal ACP facade ribbon panels strictly below y = 20.0 m (ZERO sign clipping!) */
    for (const e of edges(spandR, 24)) {
      const nPan = Math.max(4, Math.floor(e.l / 9.2));
      const panW = e.l / nPan;
      for (let k = 0; k < nPan; k++) {
        const u = (k + 0.5) * panW;
        const isCorner = k === 0 || k === nPan - 1;
        if (isCorner) continue; // Corner checkered towers handle corners!
        const pMat = k % 3 === 0 ? matBlokMOrange : k % 3 === 1 ? matBlokMTeal : matSqCream;
        const panH = 14.0; // y = 5.8..19.8 m -> cleanly below cornice & signage crown!
        const gDiag = new THREE.BoxGeometry(panW * 0.56, panH, 0.58);
        gDiag.rotateZ(k % 2 === 0 ? 0.10 : -0.10);
        const [px, pz] = e.fr.P(u, -0.22);
        gDiag.rotateY(e.fr.ry);
        gDiag.translate(px, 5.8 + panH * 0.5, pz);
        LMK.put(pMat, gDiag, fid);
      }
    }

    /* 5C) ALL 4 CHECKERED RED/TERRACOTTA/CREAM ACP CORNER TOWERS + ICONIC NW 5-TIER STEPPED PYRAMIDAL CHECKERED SPIRE! */
    const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const corners = [
      [minX + 8.5, minZ + 8.5, true],  // NW Corner -> 5-tier stepped checkered beacon spire (step_80 & step_127!)
      [maxX - 8.5, minZ + 8.5, false], // NE Corner
      [maxX - 8.5, maxZ - 8.5, false], // SE Corner
      [minX + 8.5, maxZ - 8.5, false], // SW Corner
    ];
    for (const [kx, kz, isMainSpire] of corners) {
      const cFr = frame(kx, kz, 0);
      const cw = isMainSpire ? 15.6 : 12.4;
      /* Checkered mosaic courses rising from podium to roof */
      const nLev = 6, levH = (H - 4.8) / nLev;
      for (let lv = 0; lv < nLev; lv++) {
        const y0 = 5.0 + lv * levH;
        LMK.put(lv % 2 === 0 ? matJengkiRed : matCswWhite, box(cFr, -cw * 0.25, -cw * 0.25, y0, cw * 0.52, levH + 0.05, cw * 0.52), fid);
        LMK.put(lv % 2 === 0 ? matCswWhite : matJengkiRed, box(cFr,  cw * 0.25, -cw * 0.25, y0, cw * 0.52, levH + 0.05, cw * 0.52), fid);
        LMK.put(lv % 2 === 0 ? matCswWhite : matJengkiRed, box(cFr, -cw * 0.25,  cw * 0.25, y0, cw * 0.52, levH + 0.05, cw * 0.52), fid);
        LMK.put(lv % 2 === 0 ? matJengkiRed : matCswWhite, box(cFr,  cw * 0.25,  cw * 0.25, y0, cw * 0.52, levH + 0.05, cw * 0.52), fid);
      }
      if (isMainSpire) {
        /* 5-Tier Stepped Pyramidal Red-and-White Checkered Beacon Tower (EXACT Street View step_80.png & step_127.png!) */
        const spireTiers = [
          [H + 0.0, 4.2, 13.8],
          [H + 4.2, 3.8, 11.2],
          [H + 8.0, 3.6,  8.6],
          [H + 11.6, 3.4, 6.2],
          [H + 15.0, 3.2, 4.0],
        ];
        for (let ti = 0; ti < spireTiers.length; ti++) {
          const [ty, th, tw] = spireTiers[ti];
          for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
              const isRed = ((ti + (sx > 0 ? 1 : 0) + (sz > 0 ? 1 : 0)) % 2) === 0;
              LMK.put(isRed ? matJengkiRed : matCswWhite, box(cFr, sx * tw * 0.25, sz * tw * 0.25, ty, tw * 0.51, th + 0.04, tw * 0.51), fid);
            }
          }
        }
        /* Diagonal white/red top fin + sleek 13.5 m silver pinnacle needle spire */
        LMK.put(matCswWhite, box(cFr, 0, 0, H + 18.2, 2.2, 3.4, 2.2), fid);
        LMK.put(matCswAlum, cyl(kx, kz, H + 21.4, 13.5, 0.34, 0.06, 8), fid);
      }
    }

    /* 5D) 4-SIDE LOBBY CANOPIES & DROP-OFFS (Exact Street View step_110 Lobby Zamrud + step_98/117 East/NE Tie-Rod Canopies!) */
    /* South Lobby Zamrud Porte-Cochère: white chamfered canopy on thick YELLOW (west) & TURQUOISE (east) structural columns */
    const fZam = frame(cx, maxZ + 3.2, 0);
    LMK.put(stoneLM, box(fZam, 0, 0, -0.15, 32.0, 0.45, 7.6), fid);
    LMK.put(matCswWhite, box(fZam, 0, 0, 5.2, 28.0, 0.85, 7.2), fid);
    LMK.put(matCswLed, box(fZam, 0, 0, 5.10, 22.0, 0.12, 4.6), fid);
    LMK.put(matTactileYel, cyl(cx - 10.5, maxZ + 5.8, 0.2, 5.0, 0.62, 0.56, 10), fid);
    LMK.put(matBlokMTeal,  cyl(cx + 10.5, maxZ + 5.8, 0.2, 5.0, 0.62, 0.56, 10), fid);
    /* East, West, & North Cantilevered White ACP Canopies with Diagonal Steel Tie-Rods (`tubeBetween`!) */
    const lobbySpecs = [
      [maxX + 2.4, cz, Math.PI * 0.5, 22.0], // East Lobby Berlian / Mutiara
      [minX - 2.4, cz, -Math.PI * 0.5, 22.0], // West Lobby Teratai
      [cx + 10.0, minZ - 2.4, Math.PI, 26.0], // North Lobby facing Terminal Blok M
    ];
    for (const [lx, lz, la, llen] of lobbySpecs) {
      const lf = frame(lx, lz, la);
      LMK.put(matCswWhite, box(lf, 0, 0, 4.8, llen, 0.46, 4.8), fid);
      LMK.put(matCswLed, box(lf, 0, 0, 4.72, llen - 3.0, 0.10, 2.8), fid);
      for (const du of [-llen * 0.36, 0, llen * 0.36]) {
        const aTop = lf.P(du, -2.3), bOut = lf.P(du, 2.0);
        LMK.put(matCswSteel, tubeBetween([aTop[0], 8.2, aTop[1]], [bOut[0], 5.1, bOut[1]], 0.07, 6), fid);
      }
    }

    /* 5E) FIFTH FACADE (ROOFTOP): MASJID NURUL IMAN BLOK M SQUARE (NIGHT-LIT!) + SMOOTH ARCHED ATRIUM SKYLIGHT + CHILLERS! */
    LMK.put(matKejagWhite, ringWallBand(ring, H - 0.9, H + 1.25, 0.85, 0.5), fid);
    LMK.put(matCswSteel, ringWallBand(ring, H + 1.20, H + 1.42, 0.92, 0.5), fid); // Clean coping cap
    LMK.put(matRoofDark, ext([roofInR], H - 0.5, H + 0.22), fid);
    /* Rooftop Masjid Nurul Iman Blok M Square (7th-floor community rooftop mosque — white marble terrace, warm lit arcade, & ribbed blue-silver dome!) */
    const mx = cx + 22.0, mz = cz + 8.0;
    const fMsq = frame(mx, mz, 0);
    LMK.put(matKejagWhite, box(fMsq, 0, 0, H + 0.22, 42.0, 0.38, 38.0), fid); // Rooftop marble plaza
    LMK.put(matMblocWarm, box(fMsq, 0, 0, H + 0.52, 42.4, 0.12, 38.4), fid);  // Warm night plaza rim
    LMK.put(matCswWhite, box(fMsq, 0, 0, H + 0.60, 28.0, 5.4, 26.0), fid);
    LMK.put(matMblocWarm, box(fMsq, 0, 0, H + 1.4, 28.45, 3.2, 22.0), fid);   // Warm illuminated mosque windows
    LMK.put(matMblocWarm, box(fMsq, 0, 0, H + 1.4, 22.0, 3.2, 26.45), fid);
    LMK.put(matCswWhite, cyl(mx, mz, H + 6.0, 2.2, 9.6, 9.2, 16), fid);       // Mosque drum
    LMK.put(matMblocWarm, cyl(mx, mz, H + 7.9, 0.28, 9.45, 9.45, 16), fid);   // Warm dome uplight ring
    LMK.put(matDomeSilver, new THREE.SphereGeometry(9.0, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.54).translate(mx, H + 8.1, mz), fid);
    LMK.put(goldM, cyl(mx, mz, H + 17.0, 3.2, 0.24, 0.05, 8), fid);
    /* Clean Smooth Barrel-Vault Glass Atrium Skylight (zero protruding heatsink fins!) + warm atrium underglow */
    const fSky = frame(cx - 22, cz - 2, 0);
    LMK.put(matCswWhite, box(fSky, 0, 0, H + 0.22, 35.0, 0.65, 25.0), fid);
    LMK.put(matMblocWarm, box(fSky, 0, 0, H + 0.85, 32.0, 0.45, 21.0), fid);
    LMK.put(matSkylight, curvedCanopyRoof(fSky, 34.4, 24.4, H + 0.85, 4.4, 14), fid);
    LMK.put(matCswAlum, box(fSky, 0, 0, H + 5.15, 34.8, 0.32, 0.55), fid); // Sleek top ridge spine
    LMK.put(matCswSteel, box(frame(cx - 22, cz + 32, 0), 0, 0, H + 0.25, 24.0, 2.6, 14.0), fid);

    /* Official BLOK M SQUARE & XXI signage mounted cleanly inside unobstructed upper frieze (y = 23.5 m, ZERO panel overlap!) */
    mountLogoFlushOnRing(ctx, ring, cx, cz, 0, -1, 23.6, 22.0, 4.6, logoBlokMSq, {
      off: 0.42, backing: { mat: matMrtBlue, depth: 0.46, fid }, label: 'Blok M Square North',
    });
    mountLogoFlushOnRing(ctx, ring, cx, cz, 1, 0, 23.6, 15.0, 4.2, logoXxi, {
      off: 0.42, backing: { mat: matCswSteel, depth: 0.42, fid }, label: 'Blok M Square XXI East',
    });
    mountLogoFlushOnRing(ctx, ring, cx, cz, 0, 1, 23.6, 20.0, 4.4, logoBlokMSq, {
      off: 0.42, backing: { mat: matMrtBlue, depth: 0.44, fid }, label: 'Blok M Square South',
    });
    /* Perimeter Betawi lamps & tactile crosswalks around all 4 sides of Blok M Square */
    addTactileWalkStrip(minX - 3, minZ - 4.2, maxX + 3, minZ - 4.2, 3.2, fid);
    addTactileWalkStrip(minX - 3, maxZ + 4.2, maxX + 3, maxZ + 4.2, 3.2, fid);
    for (let x = minX + 12; x <= maxX - 12; x += 26) {
      addBetawiLamp(x, minZ - 5.2, Math.PI * 0.5, fid);
      addBetawiLamp(x, maxZ + 5.2, -Math.PI * 0.5, fid);
    }
  });

  /* =========================================================================
     6) CORRIDOR BEHIND TERMINAL BLOK M: JL. SUNAN KALIJAGA (Bara Futsal, FTL Gym,
        Blue X-Brace Modern Commercial, 65 Jl. Sunan Kalijaga Neoclassical Ruko,
        Scarlett's House Blok M, Nirmana Falatehan!)
     ========================================================================= */
  addDet('w498430711', ({ fid, cx, cz, ring, o }) => {
    /* Bara Futsal (25x72 m): FULL-SPAN modern curved silver-galvalume sports arena roof + teal fascia + warm glow! */
    const H = 8.6;
    LMK.put(stoneLM, ext([ring], -0.15, 0.55), fid);
    LMK.put(matCswSteel, ext([safeInset(ring, 0.12) || ring], 0.55, H), fid);
    LMK.put(matMblocWarm, ringWallBand(ring, 1.0, 3.6, 0.24, 0.36), fid);
    LMK.put(matBlokMTeal, ringWallBand(ring, H - 1.2, H + 0.25, 0.72, 0.45), fid);
    const ang = dominantWallAngle(ring);
    const fullL = Math.max(o.L, o.W) * 0.94;
    const fullW = Math.min(o.L, o.W) * 0.92;
    const rFr = frame(cx, cz, ang + (o.W > o.L ? Math.PI * 0.5 : 0));
    LMK.put(matGalvalume, curvedCanopyRoof(rFr, fullL, fullW + 0.8, H + 0.1, 3.6, 12), fid);
  });

  addDet('w539176327', ({ fid, ring }) => {
    /* Iconic Blue X-Brace Modern Commercial Building on Jl. Sunan Kalijaga (EXACT Mei 2025 Street View step_121.png!) */
    const H = 11.4;
    buildCommercialBlock(ring, fid, {
      H, podH: 3.8, wallMat: matCswSteel, glassMat: matAseanGlass,
      finMat: matCswAlum, accentMat: matPlnSkyBlue, awningMat: matCswSteel,
    });
    for (const e of edges(ring, 8)) {
      const a0 = e.fr.P(1.2, -0.55), a1 = e.fr.P(e.l - 1.2, -0.55);
      LMK.put(matPlnSkyBlue, tubeBetween([a0[0], 1.2, a0[1]], [a1[0], H - 0.6, a1[1]], 0.44, 6), fid);
      LMK.put(matPlnSkyBlue, tubeBetween([a1[0], 1.2, a1[1]], [a0[0], H - 0.6, a0[1]], 0.44, 6), fid);
    }
  });

  addDet('w539176328', ({ fid, ring }) => {
    /* 65 Jl. Sunan Kalijaga: 5-Story Cream Neoclassical Arched-Top Ruko (EXACT Mei 2025 Street View step_121.png!) */
    const H = 16.5;
    buildCommercialBlock(ring, fid, {
      H, podH: 4.0, wallMat: matSqCream, glassMat: matMrtGlass,
      finMat: matJengkiOchre, accentMat: matCswWhite, awningMat: matCswAlum, floorStep: 3.2,
    });
    const rb = safeRoofBox(ring, { maxW: 12.0, maxD: 8.0, minW: 4.0, minD: 3.0, margin: 1.4 });
    if (rb) LMK.put(matCswWhite, cyl(rb.cx, rb.cz, H, 2.4, Math.min(4.2, rb.pd * 0.45), Math.min(3.8, rb.pd * 0.40), 12), fid);
  });

  const sunanKalijagaCluster = [
    ['w539176325', 11.5, matCswWhite, matBlokMTeal, matCswSteel],   // FTL Gym Blok M (modern glass gym)
    ['w539176334', 10.5, matJengkiWhite, matBrickRed, woodLM],      // Nirmana Falatehan
    ['w539176333', 10.8, matSqCream, matBlokMOrange, matCswSteel],  // Scarlett's House Blok M cafe & bakery
    ['w539176332', 10.2, matJengkiMint, matCswWhite, matCswSteel],  // Mint-green 3F corner commercial (Street View!)
    ['w539176326', 8.2,  matCswWhite, matBlokMTeal, woodLM],
    ['w539176329', 8.4,  matSqCream, matJengkiOchre, matCswSteel],
    ['w539176330', 8.0,  matJengkiWhite, matBrickRed, woodLM],
    ['w539176324', 5.8,  matJengkiWhite, matKejagGreen, woodLM],
  ];
  for (const [id, h, wM, accM, awnM] of sunanKalijagaCluster) {
    addDet(id, ({ fid, ring }) => {
      buildCommercialBlock(ring, fid, {
        H: h, podH: 3.8, wallMat: wM, glassMat: matMrtGlass,
        finMat: matCswWhite, accentMat: accM, awningMat: awnM,
      });
    });
  }
  /* Jl. Sunan Kalijaga tactile sidewalk & diamond-faceted bollards (Street View step_121.png!) */
  addTactileWalkStrip(-3160, 6486, -2965, 6486, 3.0, -1);
  for (let x = -3152; x <= -2972; x += 9.5) addFacetBollard(x, 6484.8, -1);

  /* =========================================================================
     7) JL. PALATEHAN · JL. FALATEHAN I · JL. SULTAN HASANUDIN · GRAHA ISKANDARSYAH · GEREJA EFFATHA
     ========================================================================= */
  addDet('w122160046', ({ fid, ring }) => {
    /* Gedung Victoria (Jl. Sultan Hasanudin, 21x65 m): mid-rise corporate office landmark */
    buildCommercialBlock(ring, fid, {
      H: 22.0, podH: 4.8, wallMat: matKejagWhite, glassMat: matAseanGlass,
      finMat: matCswAlum, accentMat: matMrtBlue, awningMat: matCswSteel, floorStep: 3.5, pilasterStep: 5.2,
    });
  });
  addDet('w498498955', ({ fid, cx, cz, ring }) => {
    /* PPDPP Kementerian PUPR (Jl. Palatehan) */
    buildCommercialBlock(ring, fid, {
      H: 18.0, podH: 4.5, wallMat: matCswWhite, glassMat: matPuprGlass,
      finMat: matCswWhite, accentMat: matMrtBlue, awningMat: null,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.99), cx, cz, -1, 0, 16.4, 11.0, 2.6, logoPupr, { backing: { mat: matMrtBlue, depth: 0.34, fid }, label: 'PPDPP PUPR' });
  });
  addDet('w516566445', ({ fid, cx, cz, ring }) => {
    /* Bank Mandiri Falatehan (official Mandiri logo!) */
    buildCommercialBlock(ring, fid, {
      H: 15.5, podH: 4.4, wallMat: matCswWhite, glassMat: matMrtGlass,
      finMat: matCswAlum, accentMat: matMrtBlue, awningMat: matMrtBlue,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.99), cx, cz, 0, 1, 13.8, 10.5, 2.6, logoMandiri, { backing: { mat: matMrtBlue, depth: 0.34, fid }, label: 'Bank Mandiri Falatehan' });
  });
  addDet('w122159975', ({ fid, cx, cz, ring }) => {
    /* Bank Syariah Indonesia (BSI Sultan Hasanudin — official BSI logo!) */
    buildCommercialBlock(ring, fid, {
      H: 18.5, podH: 4.4, wallMat: matCswWhite, glassMat: matPuprGlass,
      finMat: matCswWhite, accentMat: matBlokMTeal, awningMat: matBlokMTeal,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.99), cx, cz, -1, 0, 16.8, 10.0, 2.5, logoBsi, { backing: { mat: matBlokMTeal, depth: 0.34, fid }, label: 'BSI Hasanudin' });
  });
  addDet('w122159997', ({ fid, ring }) => {
    /* Asuransi Bhakti Bhayangkara (4F white neoclassical fluted pilasters + arched portico + gold crest — Street View!) */
    buildCommercialBlock(ring, fid, {
      H: 15.2, podH: 4.4, wallMat: matCswWhite, glassMat: matAseanGlass,
      finMat: matCswWhite, accentMat: goldM, awningMat: matMrtBlue, floorStep: 3.4, pilasterStep: 4.2,
    });
  });
  addDet('w516566459', ({ fid, ring }) => {
    /* Salmon-Red Vertical Pilaster Dark-Glass Office Tower on Jl. Palatehan (exact Street View!) */
    buildCommercialBlock(ring, fid, {
      H: 20.5, podH: 4.6, wallMat: matJengkiRed, glassMat: matAseanGlass,
      finMat: matCswSteel, accentMat: matCswAlum, awningMat: matCswSteel, floorStep: 3.4, pilasterStep: 4.4,
    });
  });
  addDet('w122159961', ({ fid, ring }) => {
    /* Graha Iskandarsyah (36 m office tower) */
    buildCommercialBlock(ring, fid, {
      H: 36.0, podH: 5.4, wallMat: matCswWhite, glassMat: matAseanGlass,
      finMat: matCswAlum, accentMat: matMrtBlue, awningMat: null, floorStep: 3.6, pilasterStep: 5.6,
    });
  });
  /* Gereja Effatha Heritage Church Complex (w516775436 + w516566471 + w516566469) */
  addDet('w516775436', ({ fid, ring }) => {
    const H = 9.5;
    LMK.put(stoneLM, ext([ring], -0.15, 0.85), fid);
    LMK.put(matKejagWhite, ext([safeInset(ring, 0.10) || ring], 0.85, H), fid);
    LMK.put(matAseanGlass, ringWallBand(ring, 2.2, H - 1.6, 0.24, 0.36), fid);
    const rb = safeRoofBox(ring, { maxW: 30, maxD: 18, minW: 6, minD: 5, margin: 0.5 });
    if (rb) {
      const rFr = frame(rb.cx, rb.cz, rb.ang);
      LMK.put(matTerra, gableRoof(rFr, 0, 0, H - 0.1, rb.pw + 1.2, rb.pd + 1.2, 4.8), fid);
      LMK.put(goldM, box(rFr, -rb.pw * 0.42, 0, H + 4.4, 0.32, 3.6, 0.32), fid);
      LMK.put(goldM, box(rFr, -rb.pw * 0.42, 0, H + 6.6, 0.32, 0.32, 2.2), fid);
    }
  });
  for (const [eid, eH] of [['w516566471', 8.8], ['w516566469', 7.2]]) {
    addDet(eid, ({ fid, ring }) => {
      buildCommercialBlock(ring, fid, {
        H: eH, podH: 3.6, wallMat: matKejagWhite, glassMat: matMrtGlass,
        finMat: matCswWhite, accentMat: matTerra, awningMat: woodLM, roofStyle: 'pitched', roofMat: matTerra,
      });
    });
  }

  /* Remaining Palatehan / Falatehan I / Sultan Hasanudin named & commercial strip (The Maleo, LP3I, Daniprisma, Klinik Aditya, Sate Asli Cempe, Falatehan ruko rows!) */
  const falatehanStrip = [
    ['w498495924', 14.0, matCswWhite, matMrtBlue, matCswSteel],    // Politeknik LP3I Jakarta
    ['w529429594', 12.5, matSqCream, matBlokMTeal, matCswSteel],   // Gedung Daniprisma Plaza
    ['w498495899', 9.2,  matCswWhite, matKejagGreen, matCswWhite], // Klinik Aditya
    ['w516586108', 15.0, matCswAlum, matMrtBlue, matCswSteel],
    ['w539176977', 11.0, matSqCream, matBlokMOrange, woodLM],
    ['w539176974', 11.0, matCswWhite, matBlokMTeal, matCswSteel],
    ['w539176966', 10.5, matJengkiWhite, matBrickRed, woodLM],
    ['w539176994', 10.5, matSqCream, matJengkiOchre, matCswSteel],  // The Maleo Resto & Bar corridor
    ['w539176990', 11.5, matCswWhite, matBlokMOrange, matCswSteel],
    ['w539176983', 10.5, matJengkiWhite, matBlokMTeal, woodLM],
    ['w498495897', 10.5, matSqCream, matMrtBlue, matCswSteel],
    ['w539176963', 10.0, matCswWhite, matJengkiRed, matCswSteel],
    ['w539176978', 10.5, matKejagWhite, matBlokMTeal, woodLM],
    ['w498495867', 8.5,  matSqCream, matCswSteel, woodLM],
    ['w539176979', 10.2, matCswWhite, matBlokMOrange, matCswSteel],
    ['w539176961', 10.2, matJengkiWhite, matMrtBlue, matCswSteel],
    ['w498495891', 10.5, matSqCream, matBlokMTeal, woodLM],
    ['w539176964', 9.8,  matCswWhite, matBrickRed, matCswSteel],
    ['w539176965', 9.8,  matSqCream, matBlokMTeal, woodLM],
    ['w539176989', 10.2, matCswWhite, matJengkiOchre, matCswSteel],
    ['w529429603', 9.5,  matJengkiWhite, matBrickRed, woodLM],      // Sate Asli Cempe strip
    ['w539176968', 10.0, matSqCream, matCswSteel, matCswSteel],
    ['w659827165', 9.8,  matCswWhite, matBlokMTeal, woodLM],
    ['w539176969', 10.0, matJengkiWhite, matBlokMOrange, matCswSteel],
    ['w539176967', 9.6,  matSqCream, matMrtBlue, woodLM],
    ['w529429602', 9.2,  matJengkiWhite, matBrickRed, woodLM],
    ['w659827169', 9.6,  matCswWhite, matBlokMTeal, matCswSteel],
    ['w659827167', 8.2,  matSqCream, matJengkiOchre, woodLM],
    ['w659827163', 8.2,  matCswWhite, matCswSteel, matCswSteel],
    ['w659827168', 8.4,  matJengkiWhite, matBlokMOrange, woodLM],
    ['w539176972', 8.0,  matSqCream, matBlokMTeal, woodLM],
    ['w539176971', 8.2,  matCswWhite, matBrickRed, matCswSteel],
    ['w539176970', 7.8,  matJengkiWhite, matCswSteel, woodLM],
    ['w539176981', 6.4,  matSqCream, matBlokMTeal, woodLM],
    ['w539176980', 6.2,  matJengkiWhite, matJengkiOchre, woodLM],
    ['w529429601', 7.6,  matSqCream, matBrickRed, woodLM],
  ];
  for (const [id, h, wM, accM, awnM] of falatehanStrip) {
    addDet(id, ({ fid, ring }) => {
      buildCommercialBlock(ring, fid, {
        H: h, podH: 3.6, wallMat: wM, glassMat: matMrtGlass,
        finMat: matCswWhite, accentMat: accM, awningMat: awnM,
      });
    });
  }
  /* Authentic contextual Jakarta blue-tarp Soto Ayam warung tent on Jl. Falatehan I (Street View step_63.png!) */
  {
    const fWrg = frame(-2860.5, 6462.0, Math.PI * 0.5);
    LMK.put(matTarpBlue, gableRoof(fWrg, 0, 0, 2.35, 6.2, 3.4, 0.65), -1);
    LMK.put(matTactileYel, box(fWrg, 0, -1.65, 1.35, 3.6, 1.05, 0.08), -1);
    for (const du of [-2.8, 2.8]) for (const dv of [-1.5, 1.5]) {
      LMK.put(matCswSteel, cyl(...fWrg.P(du, dv), 0.05, 2.35, 0.04, 0.04, 6), -1);
    }
  }

  /* =========================================================================
     8) BLOK M SQUARE MELAWAI RING (Jl. Melawai I/III/IV/V/VIII/9 — 50+ Curated Ruko,
        Hotel Losari, HAKA Dimsum, RUCI Art Space, NHB Building, Löwe & Lime-Green Strips!)
     ========================================================================= */
  addDet('r9174792', ({ r, fid }) => {
    /* Courtyard-preserving mid-rise commercial block at NW Blok M Square / Melawai */
    const rings = orient(r.r.map(pts2));
    buildCommercialBlock(rings[0], fid, {
      H: 18.0, podH: 4.4, wallMat: matCswWhite, glassMat: matMrtGlass,
      finMat: matCswAlum, accentMat: matBlokMTeal, holes: rings.slice(1),
    });
  });

  const melawaiRing = [
    ['w659806385', 14.5, matSqCream, matMrtBlue, matCswSteel],      // Hotel Losari Blok M
    ['w659806383', 9.2,  matJengkiRed, matTactileYel, woodLM],      // HAKA Dimsum Shop Blok M
    ['w659808481', 9.5,  matCswWhite, matCswSteel, woodLM],         // RUCI Art Space
    ['w529405113', 18.5, matCswWhite, matMrtBlue, matCswSteel],     // NHB Building
    ['w659806402', 11.5, matCswWhite, matBlokMTeal, woodLM],
    ['w659808508', 14.0, matSqCream, matBlokMOrange, matCswSteel],  // East Melawai anchor
    ['w659808512', 13.5, matCswWhite, matBlokMTeal, matCswSteel],
    ['w659808514', 11.0, matJengkiWhite, matJengkiRed, woodLM],
    ['w659808506', 10.8, matSqCream, matBlokMOrange, woodLM],       // Little Salt Bread / East Melawai F&B
    ['w659808505', 10.5, matCswWhite, matBlokMTeal, matCswSteel],
    ['w659808504', 10.5, matJengkiWhite, matJengkiOchre, woodLM],
    ['w659808517', 10.5, matSqCream, matMrtBlue, matCswSteel],
    ['w659808521', 10.8, matCswWhite, matBlokMTeal, woodLM],
    ['w659808520', 10.8, matJengkiWhite, matBrickRed, matCswSteel],
    ['w659808507', 10.0, matSqCream, matBlokMOrange, woodLM],
    ['w659808509', 9.2,  matCswWhite, matBlokMTeal, woodLM],
    ['w659808511', 9.2,  matJengkiWhite, matCswSteel, woodLM],
    /* West & North Melawai V/VI/VIII Strip (Löwe white-grid + Toko Kopi TUKU + Maiku Cafe + Little Tokyo!) */
    ['w659806386', 11.2, matCswWhite, matCswSteel, woodLM],
    ['w659806388', 11.2, matSqCream, matBlokMOrange, woodLM],
    ['w659806389', 11.5, matCswWhite, matBlokMTeal, woodLM],        // Toko Kopi TUKU / Melawai creative row
    ['w659806390', 11.5, matJengkiWhite, matBrickRed, woodLM],      // Maiku Cafe / The Full Yolk row
    ['w659806391', 9.8,  matCswWhite, matBlokMTeal, woodLM],
    ['w659806392', 9.8,  matSqCream, matJengkiOchre, woodLM],
    ['w659806393', 9.8,  matCswWhite, matBrickRed, woodLM],
    ['w659806394', 9.6,  matJengkiWhite, matBlokMTeal, woodLM],
    ['w659806395', 9.6,  matSqCream, matBlokMOrange, woodLM],
    ['w659806399', 9.6,  matCswWhite, matCswSteel, woodLM],
    ['w659806403', 9.8,  matJengkiWhite, matBrickRed, woodLM],
    ['w659806404', 9.8,  matSqCream, matBlokMTeal, woodLM],
    ['w659806407', 10.4, matCswWhite, matBlokMOrange, woodLM],
    ['w659806408', 9.6,  matJengkiWhite, matMrtBlue, woodLM],
    ['w1047011061', 10.2, matCswWhite, matBlokMTeal, matCswSteel],
    ['w659806366', 11.2, matCswWhite, matBlokMTeal, matCswSteel],   // Jl. Melawai VIII white-grid strip (step_104!)
    ['w659806355', 11.2, matCswWhite, matCswSteel, woodLM],
    ['w659806364', 11.0, matSqCream, matBlokMTeal, woodLM],
    ['w228031802', 14.5, matCswWhite, matMrtBlue, matCswSteel],
    ['w228031800', 11.0, matJengkiWhite, matBrickRed, woodLM],
    ['w659808487', 11.0, matCswWhite, matBlokMTeal, woodLM],
    ['w659808485', 11.0, matSqCream, matJengkiOchre, woodLM],
    ['w659808495', 11.2, matCswWhite, matCswSteel, woodLM],
    /* South Melawai 9 Strip: Signature Lime-Green & Cream Ruko Row with Teal Awnings (Street View step_108!) */
    ['w659806378', 11.5, matLimeRuko, matBlokMTeal, matBlokMTeal],
    ['w659806375', 11.5, matLimeRuko, matBlokMTeal, matBlokMTeal],
    ['w659808500', 11.2, matSqCream, matBlokMTeal, matBlokMTeal],
    ['w659808502', 11.2, matLimeRuko, matCswWhite, matBlokMTeal],
    ['w529405115', 11.8, matSqCream, matBlokMTeal, matBlokMTeal],
    ['w529405111', 11.8, matCswWhite, matBlokMOrange, matCswSteel],
    ['w529405102', 11.5, matLimeRuko, matBlokMTeal, matBlokMTeal],
    ['w659808464', 11.5, matSqCream, matMrtBlue, matCswSteel],
    ['w659808468', 11.5, matCswWhite, matBlokMTeal, matCswSteel],
    ['w659808472', 11.5, matSqCream, matBlokMOrange, woodLM],
    /* Remaining 8 Melawai immediate perimeter infill rukos */
    ['w228031796', 10.5, matCswWhite, matBlokMTeal, woodLM],
    ['w659806365', 9.2,  matSqCream, matBrickRed, woodLM],
    ['w659806401', 9.2,  matCswWhite, matBlokMOrange, woodLM],
    ['w659806409', 9.4,  matJengkiWhite, matBlokMTeal, woodLM],
    ['w659806411', 9.4,  matSqCream, matMrtBlue, woodLM],
    ['w659808510', 9.2,  matCswWhite, matBlokMTeal, woodLM],
    ['w659808513', 9.4,  matSqCream, matBlokMOrange, woodLM],
    ['w659808515', 9.2,  matJengkiWhite, matCswSteel, woodLM],
  ];
  for (const [id, h, wM, accM, awnM] of melawaiRing) {
    addDet(id, ({ fid, ring }) => {
      buildCommercialBlock(ring, fid, {
        H: h, podH: 3.8, wallMat: wM, glassMat: matMrtGlass,
        finMat: matCswWhite, accentMat: accM, awningMat: awnM, floorStep: 3.3, pilasterStep: 4.5,
      });
    });
  }

  /* =========================================================================
     9) MULTI-SPECIES URBAN CANOPY & SHRUB LANDSCAPING (EXTRA_TREES -> tree-clearance.js!)
        Taman Kota Peruri forest + Lapangan Bhayangkara perimeter + Jl. Palatehan angsana row +
        Jl. Trunojoyo Ketapang Kencana + Jl. Sunan Kalijaga & Melawai planters (ZERO terminal overlap!)
     ========================================================================= */
  const mblocEnvTrees = [
    /* Taman Kota Peruri urban forest (dense shade canopy around ponds & lawns!) */
    [-3182, 6268, 11], [-3158, 6268, 13], [-3142, 6282, 1], [-3118, 6278, 11], [-3092, 6276, 7],
    [-3168, 6306, 11], [-3148, 6308, 6],  [-3116, 6316, 13], [-3082, 6282, 11], [-3184, 6312, 3],
    [-3184, 6292, 3],  [-3050, 6266, 11], [-3018, 6268, 13], [-2986, 6268, 11], [-2986, 6298, 7],
    /* Lapangan Bhayangkara perimeter Ketapang Kencana & Angsana */
    [-2932, 6252, 11], [-2902, 6248, 11], [-2836, 6248, 11], [-2806, 6252, 13],
    [-2934, 6338, 11], [-2896, 6342, 7],  [-2842, 6342, 11], [-2804, 6338, 13],
    [-2954, 6272, 1],  [-2954, 6316, 1],  [-2954, 6366, 11], [-2954, 6416, 13], [-2954, 6456, 11],
    /* Kantor Pusat PT PLN & Jl. Trunojoyo green boulevard */
    [-2748, 6248, 3],  [-2716, 6248, 3],  [-2680, 6248, 3],  [-2644, 6248, 11],
    [-2764, 6296, 11], [-2764, 6340, 13], [-2764, 6412, 11], [-2764, 6476, 7],
    /* Jl. Sunan Kalijaga & Melawai perimeter shade trees (strictly outside Terminal Blok M bus lanes!) */
    [-3164, 6486, 11], [-3120, 6486, 13], [-3064, 6486, 11], [-3016, 6486, 7],
    [-3044, 6720, 11], [-3044, 6766, 13], [-2904, 6718, 11], [-2904, 6766, 7],
    [-3014, 6814, 11], [-2948, 6814, 13], [-2786, 6716, 11], [-2786, 6768, 13],
  ];
  for (const [tx, tz, sp] of mblocEnvTrees) {
    addRealTree(tx, tz, sp);
    addBush(tx + 1.8, tz + 1.3, (tx + tz) * 0.07, 1.32, 0.78, 1.18, sp === 13 ? [0.76, 0.60, 0.18] : [0.18, 0.54, 0.22]);
  }
  /* Lush flowering red/pink bougainvillea & heliconia shrub strips along Jl. Trunojoyo, Jl. Palatehan & Terminal berm */
  for (let x = -3184; x <= -2804; x += 7.0) {
    addBush(x, 6243.4, 0.1, 1.45, 0.72, 1.15, Math.abs(Math.round(x)) % 14 < 7 ? [0.72, 0.24, 0.34] : [0.22, 0.56, 0.22]);
  }
  for (let x = -3040; x <= -2800; x += 8.5) {
    addBush(x, 6595.4, 0.2, 1.40, 0.74, 1.10, Math.abs(Math.round(x)) % 17 < 8 ? [0.78, 0.28, 0.42] : [0.20, 0.54, 0.22]);
  }
}
