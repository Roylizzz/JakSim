import { hatiSuciSchool, hatiSuciWing } from './hati-suci.js';
import * as THREE from 'three';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';

/**
 * Tanah Abang Extended Surroundings — Photo-Verified Architecture & Environment Module
 *
 * Covers the 4 adjacent corridors surrounding Tanah Abang I–III:
 * - Zone 12: Jl. Abdul Muis No. 59–66 (BAPENDA / Dinas Teknis Abdul Muis, SPBU Pertamina
 *            COCO 31.102.02, Bank Danamon, Gedung Berca Hardayaperkasa, BRI KC Tanah Abang)
 * - Zone 13: Kompleks Sekolah Hati Suci (1929 Cagar Budaya hollow colonial courtyard),
 *            Hotel Arthama Jakarta (11F), Pasar Gandaria, Pos Damkar Tanah Abang 112,
 *            East Wahid Hasyim & Kebon Kacang Raya hospitality/civic blocks
 * - Zone 14: Jatibaru North & Cideng (17F Dinas Teknis Jatibaru, Polsek Metro Gambir,
 *            Gereja Maria Bunda Perantara Paroki Cideng, BNN DKI, SMP GIKI 5, SDN Cideng)
 * - Zone 15: Petojo Selatan / Jl. Tanah Abang I–IV / Jl. Kesehatan (Golden Rama HQ,
 *            Wisma Purna Batara, Graha Lestari, Graha Dinamika, Andi's Gallery,
 *            Puskesmas Petojo Selatan, Masjid Al-Falah, Masjid Asy-Syarief, RPTRA Tanah Abang 3)
 *
 * Invariants:
 * - 100% deterministic (zero non-deterministic RNG).
 * - Zero new custom shader-patch keys (shared archSolidPBR + ctx materials).
 * - Grounded plinths & posts embedded to y = -0.15 m.
 * - Never caps open-air courtyards (Kompleks Sekolah Hati Suci hollow quadrangle).
 */
export function initTanahAbangSurroundings(ctx, shared) {
  const {
    frame, gable, hip, offR, safeInset, hollowParapet, polyLimasan,
    dominantWallAngle, safeRoofBox,
  } = ctx.LK;
  /* These precincts were written for the retired safeRoofBox(ring, angle, inset) -> {L, W, a} API.
     Map onto the kernel box (largest inscribed rect, dominant-wall frame) so L/W/a are real numbers. */
  const roofRectLW = (rg, inset) => {
    const sb = safeRoofBox(rg, { margin: inset, maxW: 1e4, maxD: 1e4 });
    return sb ? { ...sb, L: sb.pw, W: sb.pd, a: sb.ang } : null;
  };
  const {
    LMK, addDet, archSolidPBR, box, cyl, ext, goldM,
    matAndesite, matCoolGrey, matDarkCharc,
    matLeafD, matLeafL, matWhiteClean, placeSignOnEdge, pts2,
    spbuBlu, spbuRed, spbuYel, stoneLM, tileM, w1SkyGlass, woodLM,
  } = ctx;
  const {
    matTaCream, matTaOrange, matRusunCoral,
    matRusunBlue, matBlackMarble, matAluSilver,
    matCemLawn, matCourtBlue, matCourtGreen, makeLabelSign, longestEdges,
  } = shared;

  /* ---------- Extended PBR Palette (shared archSolidPBR -> 0 new shader keys) ---------- */
  const matSurIvory   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.54, metalness: 0.03 }), 'tasIvry',   { scale: 0.36, wetK: 0.22 });
  const matSurSand    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdcc9a8, roughness: 0.58, metalness: 0.04 }), 'tasSand',   { scale: 0.38, wetK: 0.22 });
  const matSurTrav    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9b89c, roughness: 0.64, metalness: 0.04 }), 'tasTrav',   { scale: 0.42, wetK: 0.24 });
  const matSurTealGl  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1c585c, roughness: 0.16, metalness: 0.52 }), 'tasTealG',  { scale: 0.28, wetK: 0.12 });
  const matSurBronze  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b4238, roughness: 0.28, metalness: 0.44 }), 'tasBrnz',   { scale: 0.32, wetK: 0.15 });
  const matSurEmer    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x166b47, roughness: 0.44, metalness: 0.12 }), 'tasEmer',   { scale: 0.42, wetK: 0.20 });
  const matSurNavy    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0e3b75, roughness: 0.36, metalness: 0.24 }), 'tasNavy',   { scale: 0.38, wetK: 0.18 });
  const matSurSlate   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x525c67, roughness: 0.52, metalness: 0.28 }), 'tasSlate',  { scale: 0.44, wetK: 0.22 });
  const matSurDeck    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x76746e, roughness: 0.80, metalness: 0.04 }), 'tasDeck',   { scale: 0.50, wetK: 0.26 });
  const matSurGranRed = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6f392d, roughness: 0.46, metalness: 0.10 }), 'tasGrnR',   { scale: 0.42, wetK: 0.20 });
  const matSurGold    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6b62e, roughness: 0.34, metalness: 0.42 }), 'tasGold',   { scale: 0.40, wetK: 0.16 });
  const matSurTeal    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a8784, roughness: 0.44, metalness: 0.12 }), 'tasTeal',   { scale: 0.42, wetK: 0.20 });
  const matSurTimber  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.66, metalness: 0.04 }), 'tasTimb',   { scale: 0.46, wetK: 0.24 });
  const matSurMark    = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xf4f3ee, roughness: 0.55, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'tasMark', { scale: 0.45, wetK: 0.16 });

  const outSign = (e, cx, cz) => {
    const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
    return ((mx - cx) * e.fr.v[0] + (mz - cz) * e.fr.v[1]) >= 0 ? 1 : -1;
  };
  const domeRadAt = (r, t) => (t >= 1 ? 0.02 : Math.max(0.02, r * Math.sin((1 - t) * Math.PI * 0.5)));
  const buildDome = (cx, cz, y0, r, h, seg = 16) => {
    const steps = 6;
    const pts = [];
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      const r0 = domeRadAt(r, t0), r1 = domeRadAt(r, t1);
      const yA = y0 + h * t0, yB = y0 + h * t1;
      for (let s = 0; s < seg; s++) {
        const a0 = (s / seg) * Math.PI * 2, a1 = ((s + 1) / seg) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const p00 = [cx + c0 * r0, yA, cz + s0 * r0], p10 = [cx + c1 * r0, yA, cz + s1 * r0];
        const p11 = [cx + c1 * r1, yB, cz + s1 * r1], p01 = [cx + c0 * r1, yB, cz + s1 * r1];
        pts.push(p00, p10, p11, p00, p11, p01);
      }
    }
    return ctx.LK.tris(pts);
  };
  const putHvacCluster = (fR, u0, u1, vOff, yRoof, fid) => {
    const span = Math.abs(u1 - u0);
    const n = Math.max(2, Math.min(5, Math.floor(span / 2.6)));
    LMK.put(matCoolGrey, box(fR, (u0 + u1) * 0.5, vOff, yRoof, span + 0.6, 0.24, 2.3), fid);
    for (let i = 0; i < n; i++) {
      const u = u0 + ((i + 0.5) / n) * span;
      LMK.put(matWhiteClean, box(fR, u, vOff, yRoof + 0.24, 1.55, 1.05, 1.35), fid);
      LMK.put(matDarkCharc,  cyl(...fR.P(u, vOff), yRoof + 1.28, 0.14, 0.42, 0.42, 8), fid);
    }
  };
  const putFlagpole = (x, z, y0, h, fid = -1) => {
    LMK.put(stoneLM,       cyl(x, z, y0 - 0.15, 0.55, 0.52, 0.36, 8), fid);
    LMK.put(matAluSilver,  cyl(x, z, y0 + 0.35, h, 0.08, 0.05, 8), fid);
    LMK.put(goldM,         new THREE.SphereGeometry(0.14, 8, 6).translate(x, y0 + h + 0.46, z), fid);
    const ff = frame(x, z, 0.22);
    LMK.put(spbuRed,       box(ff, 0.95, 0, y0 + h - 0.35, 1.85, 0.56, 0.06), fid);
    LMK.put(matWhiteClean, box(ff, 0.95, 0, y0 + h - 0.91, 1.85, 0.56, 0.06), fid);
  };

  /* ---------- Shared Tectonic Builders for Surrounding Corridors ---------- */
  const buildCivic = (id, opts = {}) => {
    const {
      wallMat = matSurIvory, accentMat = matSurEmer, roofMat = tileM,
      label = null, sub = null, signBg = '#145a3c', signAccent = '#e6c24a',
      hasFlag = false, minH = 9.2,
    } = opts;
    addDet(id, ({ r, fid, ring, cx, cz }) => {
      const H = Math.max(minH, r.h || minH);
      const a = dominantWallAngle(ring);
      const rb = roofRectLW(ring, 0.6);
      LMK.put(stoneLM, ext([offR(ring, 0.06)], -0.15, 0.58), fid);
      LMK.put(wallMat, ext([safeInset(ring, 0.68)], 0.58, H), fid);
      const nFl = Math.max(2, Math.round(H / 3.6));
      const flH = (H - 0.58) / nFl;
      for (let f = 0; f < nFl; f++) {
        const yF = 0.58 + f * flH;
        LMK.put(w1SkyGlass, ext([safeInset(ring, 0.18)], yF + 0.95, yF + Math.min(2.35, flH - 0.55)), fid);
        if (f > 0) LMK.put(accentMat, hollowParapet(ring, yF - 0.18, yF + 0.40, 0.18, 0.42), fid);
      }
      LMK.put(accentMat, hollowParapet(ring, H - 0.48, H + 0.24, 0.24, 0.48), fid);
      const es = longestEdges(ring, 8);
      for (const e of es.slice(0, 4)) {
        const sOut = outSign(e, cx, cz);
        const step = Math.max(4.4, e.l / Math.max(3, Math.round(e.l / 5.2)));
        for (let s = 0; s <= e.l + 0.1; s += step) {
          LMK.put(wallMat, box(e.fr, Math.min(e.l, s), sOut * 0.22, -0.15, 0.44, H + 0.15, 0.46), fid);
        }
      }
      if (rb && rb.L > 10 && rb.W > 6 && (rb.L * rb.W) > 0.55 * (Math.hypot(rb.L, rb.W) * 4)) {
        const fR = frame(rb.cx, rb.cz, rb.a);
        const rise = Math.min(4.4, Math.max(2.2, Math.min(rb.L, rb.W) * 0.22));
        LMK.put(roofMat, polyLimasan(ring, H + 0.08, rise, 0.52, 6, 4), fid);
        LMK.put(matWhiteClean, box(fR, 0, 0, H + rise - 0.12, Math.max(2.0, rb.L - rb.W * 0.75), 0.24, 0.34), fid);
      } else {
        LMK.put(roofMat, polyLimasan(ring, H + 0.08, 3.0, 0.48, 6, 4), fid);
      }
      if (es[0]) {
        const e0 = es[0], sOut = outSign(e0, cx, cz);
        const pw = Math.min(10.5, e0.l * 0.42);
        LMK.put(accentMat, box(e0.fr, e0.l * 0.5, sOut * 1.85, 3.60, pw, 0.46, 3.5), fid);
        LMK.put(roofMat,   hip(e0.fr, e0.l * 0.5 - pw * 0.54, e0.l * 0.5 + pw * 0.54, sOut > 0 ? 0.1 : -3.7, sOut > 0 ? 3.7 : -0.1, 4.05, 5.45), fid);
        for (const du of [-pw * 0.40, pw * 0.40]) {
          LMK.put(wallMat, cyl(...e0.fr.P(e0.l * 0.5 + du, sOut * 3.10), -0.15, 3.80, 0.22, 0.22, 8), fid);
        }
        if (label) {
          const sMat = makeLabelSign('tasCiv_' + id, label, sub || 'JAKARTA PUSAT', signBg, '#ffffff', signAccent, 768, 176);
          placeSignOnEdge(e0, cx, cz, 4.20, Math.min(pw - 0.8, 9.4), 1.25, sMat, 3.68);
        }
        if (hasFlag) {
          const [fx, fz] = e0.fr.P(e0.l * 0.5 + Math.min(5.8, pw * 0.55), sOut * 4.6);
          putFlagpole(fx, fz, 0.22, 8.6, fid);
        }
      }
    });
  };

  const buildOfficeMidrise = (id, opts = {}) => {
    const {
      wallMat = matSurIvory, accentMat = matSurSlate, glassMat = w1SkyGlass,
      awnMat = matSurNavy, roofMat = matSurSlate, label = null, sub = null,
      signBg = '#1b3d5c', signAccent = '#e6b62e', minH = 14.0,
    } = opts;
    addDet(id, ({ r, fid, ring, cx, cz }) => {
      const H = Math.max(minH, r.h || minH);
      const a = dominantWallAngle(ring);
      const rb = roofRectLW(ring, 0.8) || roofRectLW(ring, 0.35);
      LMK.put(matAndesite, ext([offR(ring, 0.06)], -0.15, 0.85), fid);
      LMK.put(glassMat,    ext([safeInset(ring, 0.50)], 0.78, 4.2), fid);
      LMK.put(wallMat,     ext([safeInset(ring, 0.76)], 4.2, H - 0.5), fid);
      LMK.put(matSurDeck,  ext([safeInset(ring, 0.30)], H - 0.5, H), fid);
      LMK.put(accentMat,   hollowParapet(ring, H - 1.5, H - 0.35, 0.22, 0.50), fid);
      LMK.put(wallMat,     hollowParapet(ring, H - 0.35, H + 1.05, 0.18, 0.52), fid);
      for (let y = 4.2; y < H - 1.8; y += 3.7) {
        const yTop = Math.min(H - 0.55, y + 2.52);
        if (yTop > y + 0.9) LMK.put(glassMat, ext([safeInset(ring, 0.26)], y + 0.72, yTop), fid);
        LMK.put(wallMat,  hollowParapet(ring, y, Math.min(H - 0.45, y + 0.50), 0.16, 0.42), fid);
      }
      const es = longestEdges(ring, 9);
      for (const e of es.slice(0, 4)) {
        const sOut = outSign(e, cx, cz);
        const step = Math.max(5.0, e.l / Math.max(3, Math.round(e.l / 6.2)));
        for (let s = 0; s <= e.l + 0.1; s += step) {
          LMK.put(wallMat, box(e.fr, Math.min(e.l, s), sOut * 0.20, -0.15, 0.54, H + 0.4, 0.54), fid);
        }
        LMK.put(awnMat, box(e.fr, e.l * 0.5, sOut * 1.0, 3.85, e.l - 1.2, 0.26, 1.9), fid);
      }
      if (label && es[0]) {
        const sMat = makeLabelSign('tasOff_' + id, label, sub || 'PETOJO SELATAN · JAKARTA PUSAT', signBg, '#ffffff', signAccent, 768, 176);
        placeSignOnEdge(es[0], cx, cz, H - 0.6, Math.min(16.0, es[0].l * 0.65), 1.9, sMat, 0.85);
      }
      if (rb && rb.L > 7 && rb.W > 5.5) {
        const fR = frame(rb.cx, rb.cz, rb.a);
        const mL = rb.L * 0.58, mW = Math.min(rb.W * 0.48, 11.0);
        LMK.put(matCoolGrey, box(fR, -rb.L * 0.08, 0, H, mL, 1.45, mW), fid);
        const gM = gable(fR, -rb.L * 0.08 - mL * 0.5, -rb.L * 0.08 + mL * 0.5, mW * 0.52, H + 1.45, H + 3.1, 0.26);
        LMK.put(roofMat,    gM.roof, fid);
        LMK.put(wallMat,    gM.ends, fid);
        putHvacCluster(fR, rb.L * 0.24, rb.L * 0.44, 0, H, fid);
      } else if (es[0] && es[0].l > 11) {
        const fR = frame(cx, cz, a);
        const mL = Math.min(20.0, es[0].l * 0.48);
        const mW = Math.min(8.0, (es[1]?.l || 12) * 0.36);
        LMK.put(matCoolGrey, box(fR, -mL * 0.14, 0, H, mL * 0.72, 1.35, mW), fid);
        const gM = gable(fR, -mL * 0.50, mL * 0.22, mW * 0.52, H + 1.35, H + 2.75, 0.24);
        LMK.put(roofMat,    gM.roof, fid);
        LMK.put(wallMat,    gM.ends, fid);
        putHvacCluster(fR, mL * 0.26, mL * 0.52, 0, H, fid);
      }
    });
  };

  const buildMosque = (id, opts = {}) => {
    const { domeMat = matSurEmer, wallMat = matSurIvory, hasLimasan = true } = opts;
    addDet(id, ({ fid, ring, cx, cz }) => {
      const H = 7.4;
      const a = dominantWallAngle(ring);
      const rb = roofRectLW(ring, 0.5);
      const minDim = rb ? Math.min(rb.L, rb.W) : 11.0;
      const domeR = Math.min(4.4, Math.max(2.4, minDim * 0.30));
      LMK.put(stoneLM,     ext([offR(ring, 0.08)], -0.15, 0.62), fid);
      LMK.put(wallMat,     ext([ring], 0.62, 2.05), fid);
      LMK.put(w1SkyGlass,  ext([safeInset(ring, 0.32)], 1.98, 5.28), fid);
      LMK.put(wallMat,     ext([ring], 5.22, H), fid);
      LMK.put(matSurEmer,  hollowParapet(ring, H - 0.62, H + 0.32, 0.18, 0.44), fid);
      LMK.put(matSurGold,  hollowParapet(ring, H + 0.28, H + 0.48, 0.22, 0.32), fid);
      for (const e of longestEdges(ring, 5).slice(0, 4)) {
        const sOut = outSign(e, cx, cz);
        const step = Math.max(2.8, e.l / Math.max(3, Math.round(e.l / 3.4)));
        for (let s = 0; s <= e.l + 0.1; s += step) {
          LMK.put(wallMat,    box(e.fr, Math.min(e.l, s), sOut * 0.18, 0.60, 0.40, H - 0.50, 0.42), fid);
          LMK.put(matSurEmer, box(e.fr, Math.min(e.l, s), sOut * 0.22, 5.05, 0.46, 0.26, 0.46), fid);
        }
        LMK.put(matSurGold, box(e.fr, e.l * 0.5, sOut * 0.12, 2.02, e.l - 0.3, 0.16, 0.28), fid);
      }
      if (hasLimasan) {
        LMK.put(tileM, polyLimasan(ring, H + 0.15, 2.4, 0.45, 5, 4), fid);
      } else {
        LMK.put(matSurDeck, ext([safeInset(ring, 0.25)], H - 0.15, H + 0.12), fid);
      }
      const yDrum = hasLimasan ? H + 1.7 : H + 0.12;
      LMK.put(wallMat, cyl(cx, cz, yDrum, 1.55, domeR * 1.05, domeR * 1.03, 10), fid);
      LMK.put(domeMat, buildDome(cx, cz, yDrum + 1.45, domeR, domeR * 1.15, 16), fid);
      LMK.put(goldM,   cyl(cx, cz, yDrum + 1.45 + domeR * 1.12, 1.35, 0.12, 0.04, 6), fid);
      const fM = frame(cx, cz, a);
      const [mx, mz] = fM.P((rb ? rb.L * 0.36 : 4.2), (rb ? rb.W * 0.34 : 3.8));
      LMK.put(wallMat,    cyl(mx, mz, -0.15, H + 6.8, 1.0, 0.88, 8), fid);
      LMK.put(matSurEmer, cyl(mx, mz, H + 6.0, 0.80, 1.12, 1.20, 8), fid);
      LMK.put(domeMat,    buildDome(mx, mz, H + 6.7, 0.92, 1.45, 12), fid);
      LMK.put(goldM,      cyl(mx, mz, H + 8.1, 0.90, 0.09, 0.04, 6), fid);
    });
  };

  /* ============================================================================
     ZONE 12 — JL. ABDUL MUIS NO. 59–66 CIVIC & BANKING CORRIDOR
     (Verified via Google Maps Street View & Satellite!)
     ============================================================================ */

  /* 1) Gedung Dinas Teknis Abdul Muis / BAPENDA DKI Jakarta (w28934538, Jl. Abdul Muis No. 66, 52 m!) */
  addDet('w28934538', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(52.0, r.h || 52.0);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 1.2) || roofRectLW(ring, 0.5);
    /* Travertine & granite civic podium + recessed dark bronze/green curtain-wall glazing */
    LMK.put(matAndesite,  ext([offR(ring, 0.10)], -0.15, 1.15), fid);
    LMK.put(matSurTrav,   ext([safeInset(ring, 0.18)], 1.15, 5.4), fid);
    LMK.put(matSurTealGl, ext([safeInset(ring, 0.52)], 1.20, 5.2), fid);
    /* Main tower core: off-white ACP panels + green-tinted horizontal ribbon windows + dark bronze mid-band! */
    LMK.put(matSurTealGl, ext([safeInset(ring, 0.44)], 5.4, H - 0.8), fid);
    LMK.put(matSurBronze, ext([safeInset(ring, 0.36)], 18.0, 29.0), fid);
    LMK.put(matSurDeck,   ext([safeInset(ring, 0.32)], H - 0.8, H), fid);
    for (let y = 5.4; y < H - 1.2; y += 3.35) {
      const spMat = (y >= 18.0 && y <= 28.5) ? matSurBronze : matSurIvory;
      LMK.put(spMat, hollowParapet(ring, y, y + 1.05, 0.16, 0.48), fid);
    }
    LMK.put(matSurIvory, hollowParapet(ring, H - 1.1, H + 1.65, 0.22, 0.56), fid);
    LMK.put(matSurNavy,  hollowParapet(ring, H + 1.55, H + 1.95, 0.24, 0.42), fid);

    const es = longestEdges(ring, 14);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      const step = Math.max(4.8, e.l / Math.max(5, Math.round(e.l / 5.4)));
      for (let s = 0; s <= e.l + 0.1; s += step) {
        LMK.put(matSurIvory, box(e.fr, Math.min(e.l, s), sOut * 0.22, -0.15, 0.62, H + 1.4, 0.58), fid);
      }
    }
    if (es[0]) {
      const e0 = es[0];
      const bSign = makeLabelSign('tasBapenda26', 'DINAS TEKNIS ABDUL MUIS · BAPENDA DKI', 'JL. ABDUL MUIS NO. 66 · BANK DKI · DEKRANASDA', '#0e3b75', '#ffffff', '#e6b62e', 768, 176);
      placeSignOnEdge(e0, cx, cz, H - 1.2, Math.min(22.0, e0.l * 0.62), 2.3, bSign, 0.90);
    }
    /* Verified rectangular rooftop mechanical penthouse + chiller yard (explicit T-wing placement so concave footprint NEVER gets bare flat roof!) */
    {
      const fEast = frame(-988.0, -616.0, 0);
      LMK.put(matSurIvory,  box(fEast, 0, -4.0, H, 13.0, 3.8, 22.0), fid);
      LMK.put(matDarkCharc, box(fEast, 0, -4.0, H + 1.2, 13.3, 1.4, 16.0), fid);
      LMK.put(matAluSilver, box(fEast, 0, -4.0, H + 3.78, 13.8, 0.30, 22.8), fid);
      putHvacCluster(fEast, -5.0, 5.0, 12.5, H, fid);
      const fWest = frame(-1026.0, -614.5, 0);
      LMK.put(matCoolGrey,  box(fWest, -4.0, 0, H, 22.0, 2.2, 11.5), fid);
      LMK.put(matAluSilver, box(fWest, -4.0, 0, H + 2.18, 22.8, 0.24, 12.2), fid);
      putHvacCluster(fWest, 10.0, 22.0, 0, H, fid);
    }
    /* East Abdul Muis frontage porte-cochere, travertine piers, black granite DINAS TEKNIS monument & hipped guard booth */
    {
      const fFr = frame(-975.8, -616.0, Math.PI * 0.5);
      LMK.put(matCoolGrey, box(fFr, 0, -3.1, 4.95, 16.5, 0.65, 6.2), fid);
      LMK.put(matSurIvory, box(fFr, 0, -6.0, 5.10, 16.8, 0.32, 0.38), fid);
      for (const du of [-6.8, -2.4, 2.4, 6.8]) {
        LMK.put(matSurTrav, box(fFr, du, -5.2, -0.15, 0.72, 5.15, 0.72), fid);
      }
      LMK.put(matBlackMarble, box(fFr, -11.5, -7.4, -0.15, 5.6, 2.15, 0.68), fid);
      LMK.put(matSurGold,     box(fFr, -11.5, -7.76, 1.35, 4.8, 0.24, 0.08), fid);
      LMK.put(matSurIvory,    box(fFr,  11.5, -7.2, -0.15, 2.6, 2.55, 2.4), fid);
      LMK.put(w1SkyGlass,     box(fFr,  11.5, -7.2,  1.20, 2.45, 1.05, 2.25), fid);
      LMK.put(matDarkCharc,   hip(fFr,  9.85, 13.15, -8.75, -5.65, 2.40, 3.45), fid);
      putFlagpole(-967.4, -612.0, 0.20, 11.5, fid);
    }
    void rb;
  });

  /* 2) SPBU Pertamina COCO 31.102.02 Abdul Muis (w761841671) is routed directly into spbu-pertamina-sim.js
        for full official Pertamina livery, Bright Store, SSK-E EV charger & live Traffic.js fueling NPCs! */

  /* 3) Bank Danamon Jakarta Abdul Muis (w153748595, Verified white/silver ACP + blue-grey curtain wall + green/orange sign!) */
  addDet('w153748595', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(22.0, r.h || 22.0);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.9) || roofRectLW(ring, 0.35);
    LMK.put(matAndesite,  ext([offR(ring, 0.08)], -0.15, 0.95), fid);
    LMK.put(w1SkyGlass,   ext([safeInset(ring, 0.46)], 0.90, H - 0.5), fid);
    LMK.put(matSurDeck,   ext([safeInset(ring, 0.30)], H - 0.5, H), fid);
    for (let y = 4.4; y < H - 1.0; y += 3.55) {
      LMK.put(matAluSilver, hollowParapet(ring, y, y + 0.72, 0.16, 0.46), fid);
    }
    LMK.put(matWhiteClean, hollowParapet(ring, H - 0.9, H + 1.2, 0.20, 0.52), fid);
    LMK.put(matTaOrange,   hollowParapet(ring, 3.9, 4.45, 0.24, 0.44), fid);
    const es = longestEdges(ring, 10);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      for (let s = 0; s <= e.l + 0.1; s += Math.max(4.0, e.l / 7)) {
        LMK.put(matAluSilver, box(e.fr, Math.min(e.l, s), sOut * 0.18, -0.15, 0.36, H + 0.8, 0.44), fid);
      }
    }
    if (es[0]) {
      const dSign = makeLabelSign('tasDanamonAM', 'BANK DANAMON', 'JAKARTA ABDUL MUIS NO. 60', '#e36f1e', '#ffffff', '#1c7c54', 768, 176);
      placeSignOnEdge(es[0], cx, cz, 4.85, Math.min(14.0, es[0].l * 0.55), 1.65, dSign, 0.85);
    }
    {
      const fR = frame(rb ? rb.cx : cx, rb ? rb.cz : cz, rb ? rb.a : a);
      const rL = rb ? rb.L : 26.0, rW = rb ? rb.W : 14.0;
      LMK.put(matCoolGrey,  box(fR, -rL * 0.14, 0, H, rL * 0.42, 2.3, rW * 0.44), fid);
      LMK.put(matAluSilver, box(fR, -rL * 0.14, 0, H + 2.28, rL * 0.45, 0.24, rW * 0.48), fid);
      putHvacCluster(fR, rL * 0.14, rL * 0.38, 0, H, fid);
    }
  });

  /* 4) Gedung Berca Hardayaperkasa (w496834882, Verified 5-6F cream stone + central blue glass atrium + circular red/white BERCA emblem!) */
  addDet('w496834882', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(20.0, r.h || 20.0);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.8) || roofRectLW(ring, 0.35);
    LMK.put(matBlackMarble, ext([offR(ring, 0.08)], -0.15, 0.90), fid);
    LMK.put(matSurSand,     ext([safeInset(ring, 0.32)], 0.90, H - 0.5), fid);
    LMK.put(matSurDeck,     ext([safeInset(ring, 0.28)], H - 0.5, H), fid);
    for (let y = 4.0; y < H - 1.2; y += 3.35) {
      const yTop = Math.min(H - 0.55, y + 2.25);
      if (yTop > y + 0.85) LMK.put(matSurTealGl, ext([safeInset(ring, 0.22)], y + 0.65, yTop), fid);
      LMK.put(matSurSand,   hollowParapet(ring, y, Math.min(H - 0.45, y + 0.55), 0.18, 0.42), fid);
    }
    LMK.put(matSurSand, hollowParapet(ring, H - 0.8, H + 1.25, 0.20, 0.52), fid);
    const es = longestEdges(ring, 10);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      for (let s = 0; s <= e.l + 0.1; s += Math.max(4.6, e.l / 5)) {
        LMK.put(matSurSand, box(e.fr, Math.min(e.l, s), sOut * 0.20, -0.15, 0.56, H + 0.6, 0.52), fid);
      }
    }
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      /* Tall central blue-reflective glass curtain-wall atrium bay framed by cream piers */
      const bayW = Math.min(8.5, e0.l * 0.32);
      LMK.put(w1SkyGlass, box(e0.fr, e0.l * 0.5, sOut * 0.46, 0.80, bayW, H - 0.5, 0.72), fid);
      for (const du of [-bayW * 0.52, bayW * 0.52]) {
        LMK.put(matSurSand, box(e0.fr, e0.l * 0.5 + du, sOut * 0.54, -0.15, 0.72, H + 1.35, 0.92), fid);
      }
      /* Circular red/white BERCA rooftop parapet emblem */
      const [bx, bz] = e0.fr.P(e0.l * 0.5, sOut * 0.65);
      LMK.put(spbuRed,       cyl(bx, bz, H + 1.15, 0.22, 1.55, 1.55, 16), fid);
      LMK.put(matWhiteClean, cyl(bx, bz, H + 1.38, 0.12, 1.10, 1.10, 16), fid);
      const bSign = makeLabelSign('tasBercaAM', 'GEDUNG BERCA', 'PT BERCA HARDAYAPERKASA · ABDUL MUIS 62', '#8f1d24', '#ffffff', '#e6b62e', 768, 176);
      placeSignOnEdge(e0, cx, cz, 4.4, Math.min(11.5, e0.l * 0.50), 1.45, bSign, 0.90);
    }
    {
      const fR = frame(rb ? rb.cx : cx, rb ? rb.cz : cz, rb ? rb.a : a);
      const rL = rb ? rb.L : 22.0, rW = rb ? rb.W : 11.0;
      LMK.put(matSurSand,   box(fR, -rL * 0.18, 0, H, rL * 0.34, 2.1, rW * 0.42), fid);
      putHvacCluster(fR, rL * 0.08, rL * 0.36, 0, H, fid);
    }
  });

  /* 5) BRI KC Tanah Abang (w153748598, Verified 4F white ACP + dark-blue central atrium + continuous blue/orange BANK BRI fascia + reddish-brown granite entry piers!) */
  addDet('w153748598', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(16.5, r.h || 16.5);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.8) || roofRectLW(ring, 0.35);
    LMK.put(matSurGranRed, ext([offR(ring, 0.10)], -0.15, 1.05), fid);
    LMK.put(matWhiteClean, ext([safeInset(ring, 0.30)], 1.05, H - 0.4), fid);
    LMK.put(matSurDeck,    ext([safeInset(ring, 0.26)], H - 0.4, H), fid);
    for (let y = 4.2; y < H - 1.5; y += 3.65) {
      const yTop = Math.min(H - 0.55, y + 2.35);
      if (yTop > y + 0.80) LMK.put(matSurTealGl, ext([safeInset(ring, 0.20)], y + 0.60, yTop), fid);
      LMK.put(matWhiteClean, hollowParapet(ring, y, Math.min(H - 0.45, y + 0.52), 0.18, 0.42), fid);
    }
    /* Continuous blue-and-orange BANK BRI roofline fascia band */
    LMK.put(matSurNavy,  hollowParapet(ring, H - 0.85, H + 0.65, 0.24, 0.54), fid);
    LMK.put(matTaOrange, hollowParapet(ring, H + 0.62, H + 1.08, 0.26, 0.48), fid);
    const es = longestEdges(ring, 10);
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      const bayW = Math.min(8.0, e0.l * 0.32);
      LMK.put(matSurNavy,  box(e0.fr, e0.l * 0.5, sOut * 0.38, 0.90, bayW + 0.6, H - 0.2, 0.62), fid);
      LMK.put(w1SkyGlass,  box(e0.fr, e0.l * 0.5, sOut * 0.48, 1.20, bayW - 0.4, H - 0.9, 0.54), fid);
      /* Raised entry steps flanked by verified reddish-brown granite piers */
      LMK.put(matSurGranRed, box(e0.fr, e0.l * 0.5, sOut * 2.1, -0.15, bayW + 1.2, 0.65, 3.6), fid);
      for (const du of [-bayW * 0.52, bayW * 0.52]) {
        LMK.put(matSurGranRed, box(e0.fr, e0.l * 0.5 + du, sOut * 2.8, -0.15, 0.95, 4.4, 0.95), fid);
      }
      LMK.put(matSurNavy, box(e0.fr, e0.l * 0.5, sOut * 1.9, 4.25, bayW + 1.8, 0.48, 3.4), fid);
      /* Vertical blue/white KC Jakarta Tanah Abang pylon sign */
      const [px, pz] = e0.fr.P(e0.l * 0.16, sOut * 3.8);
      LMK.put(matSurNavy,    box(frame(px, pz, 0), 0, 0, -0.15, 1.15, 5.2, 0.36), fid);
      LMK.put(matTaOrange,   box(frame(px, pz, 0), 0, 0,  4.95, 1.20, 0.38, 0.40), fid);
      const bSign = makeLabelSign('tasBriTA', 'BANK BRI', 'KC JAKARTA TANAH ABANG · ABDUL MUIS', '#0e3b75', '#ffffff', '#f37021', 768, 176);
      placeSignOnEdge(e0, cx, cz, H + 0.25, Math.min(14.5, e0.l * 0.62), 1.65, bSign, 0.85);
    }
    {
      const fR = frame(rb ? rb.cx : cx, rb ? rb.cz : cz, rb ? rb.a : a);
      const rL = rb ? rb.L : 20.0, rW = rb ? rb.W : 14.0;
      LMK.put(matWhiteClean, box(fR, -rL * 0.16, 0, H, rL * 0.36, 2.1, rW * 0.42), fid);
      LMK.put(matSurNavy,    box(fR, -rL * 0.16, 0, H + 2.08, rL * 0.38, 0.24, rW * 0.46), fid);
      putHvacCluster(fR, rL * 0.10, rL * 0.34, 0, H, fid);
    }
  });

  /* ============================================================================
     ZONE 13 — KOMPLEKS SEKOLAH HATI SUCI (1929 CAGAR BUDAYA!), HOTEL ARTHAMA (11F),
               PASAR GANDARIA, POS DAMKAR TANAH ABANG 112 & WAHID HASYIM EAST
     ============================================================================ */

  /* 6) Hati Suci: classroom galleries around an open court, access from the west. */
  addDet('r7296736', b=>hatiSuciSchool(ctx,shared,b,matSurEmer));

  /* 7) Arthama Hotel Wahid-Hasyim Jakarta (w497054895 — Verified 11F 34 m dark charcoal ACP + bold horizontal orange accent band + blue/gold canopy!) */
  addDet('w497054895', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(34.0, r.h || 34.0);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.7) || roofRectLW(ring, 0.30);
    /* 2-story charcoal & dark-glass podium */
    LMK.put(matBlackMarble, ext([offR(ring, 0.08)], -0.15, 0.95), fid);
    LMK.put(w1SkyGlass,     ext([safeInset(ring, 0.44)], 0.90, 7.2), fid);
    LMK.put(matDarkCharc,   hollowParapet(ring, 0.90, 1.65, 0.16, 0.46), fid);
    LMK.put(matDarkCharc,   hollowParapet(ring, 3.90, 4.55, 0.16, 0.46), fid);
    /* VERIFIED bold horizontal orange accent band right above the 2-story podium! */
    LMK.put(matTaOrange,    hollowParapet(ring, 6.85, 8.15, 0.28, 0.56), fid);
    /* Main 11F dark charcoal-grey ACP tower shaft + recessed dark-blue glass strips */
    LMK.put(w1SkyGlass,     ext([safeInset(ring, 0.48)], 7.2, H - 0.6), fid);
    LMK.put(matSurDeck,     ext([safeInset(ring, 0.30)], H - 0.6, H), fid);
    for (let y = 8.15; y < H - 1.2; y += 3.15) {
      LMK.put(matDarkCharc, hollowParapet(ring, y, y + 0.78, 0.18, 0.48), fid);
    }
    LMK.put(matDarkCharc,   hollowParapet(ring, H - 0.8, H + 1.4, 0.22, 0.54), fid);
    LMK.put(matTaOrange,    hollowParapet(ring, H + 1.35, H + 1.65, 0.24, 0.44), fid);
    const es = longestEdges(ring, 10);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      for (let s = 0; s <= e.l + 0.1; s += Math.max(3.6, e.l / 6)) {
        LMK.put(matDarkCharc, box(e.fr, Math.min(e.l, s), sOut * 0.22, -0.15, 0.52, H + 1.1, 0.56), fid);
      }
      /* Projecting rectangular window bays on upper floors */
      for (let y = 11.4; y < H - 3.5; y += 6.3) {
        LMK.put(matCoolGrey, box(e.fr, e.l * 0.5, sOut * 0.42, y, e.l * 0.34, 2.25, 0.58), fid);
      }
    }
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      LMK.put(matDarkCharc, box(e0.fr, e0.l * 0.5, sOut * 2.1, 4.35, 11.5, 0.52, 4.0), fid);
      LMK.put(matSurGold,   box(e0.fr, e0.l * 0.5, sOut * 4.0, 4.50, 11.8, 0.22, 0.28), fid);
      const aSign = makeLabelSign('tasArthama', 'ARTHAMA HOTEL JAKARTA', 'JL. KH WAHID HASYIM NO. 165–167', '#13284a', '#ffffff', '#e6b62e', 768, 176);
      placeSignOnEdge(e0, cx, cz, 7.55, Math.min(13.5, e0.l * 0.60), 1.65, aSign, 0.85);
    }
    {
      const fR = frame(rb ? rb.cx : cx, rb ? rb.cz : cz, rb ? rb.a : a);
      const rL = rb ? rb.L : 22.0, rW = rb ? rb.W : 11.0;
      LMK.put(matDarkCharc, box(fR, -rL * 0.15, 0, H, rL * 0.44, 2.6, rW * 0.50), fid);
      LMK.put(matTaOrange,  box(fR, -rL * 0.15, 0, H + 2.55, rL * 0.46, 0.22, rW * 0.52), fid);
      putHvacCluster(fR, rL * 0.14, rL * 0.40, 0, H, fid);
    }
  });

  /* 8) Pasar Gandaria (w492944996 — Verified square market block with light-grey clerestory pitched upper roof & perimeter awnings!) */
  addDet('w492944996', ({ fid, ring, cx, cz }) => {
    const H = 6.2;
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.6);
    LMK.put(stoneLM,       ext([offR(ring, 0.08)], -0.15, 0.45), fid);
    LMK.put(matSurSand,    ext([safeInset(ring, 0.72)], 0.45, H), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.22)], 1.2, 3.8), fid);
    LMK.put(matSurEmer,    hollowParapet(ring, H - 0.55, H + 0.18, 0.20, 0.42), fid);
    const es = longestEdges(ring, 10);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      LMK.put(matCoolGrey, box(e.fr, e.l * 0.5, sOut * 1.15, 3.35, e.l - 1.2, 0.18, 2.2), fid);
      for (let s = 0; s <= e.l + 0.1; s += Math.max(4.5, e.l / 5)) {
        LMK.put(matSurSand, box(e.fr, Math.min(e.l, s), sOut * 0.18, -0.15, 0.44, H, 0.44), fid);
      }
    }
    LMK.put(matCoolGrey, polyLimasan(ring, H + 0.08, 2.8, 0.45, 5, 4), fid);
    {
      const fR = frame(rb ? rb.cx : cx, rb ? rb.cz : cz, rb ? rb.a : a);
      const rL = rb ? rb.L : 24.0, rW = rb ? rb.W : 20.0;
      /* Raised ventilated market clerestory monitor */
      LMK.put(matWhiteClean, box(fR, 0, 0, H + 2.3, rL * 0.52, 1.35, rW * 0.38), fid);
      LMK.put(matAluSilver,  hip(fR, -rL * 0.29, rL * 0.29, -rW * 0.22, rW * 0.22, H + 3.6, H + 4.8), fid);
    }
    if (es[0]) {
      const gSign = makeLabelSign('tasGandaria', 'PASAR GANDARIA', 'PERUMDA PASAR JAYA · KEBON KACANG', '#166b47', '#ffffff', '#e6b62e', 768, 176);
      placeSignOnEdge(es[0], cx, cz, 4.4, Math.min(12.0, es[0].l * 0.55), 1.35, gSign, 0.65);
    }
  });

  /* 9) Pos Pemadam Kebakaran Tanah Abang (w491571747 — Authentic DKI DAMKAR 112 red/white fire station + parked fire truck!) */
  addDet('w491571747', ({ fid, ring, cx, cz }) => {
    const H = 8.2;
    const a = dominantWallAngle(ring);
    LMK.put(matAndesite,   ext([offR(ring, 0.08)], -0.15, 0.40), fid);
    LMK.put(matWhiteClean, ext([safeInset(ring, 0.68)], 0.40, H), fid);
    LMK.put(spbuRed,       hollowParapet(ring, 4.10, 4.85, 0.24, 0.46), fid);
    LMK.put(spbuRed,       hollowParapet(ring, H - 0.65, H + 0.35, 0.26, 0.50), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.18)], 5.15, 7.15), fid);
    LMK.put(matSurSlate,   polyLimasan(ring, H + 0.28, 2.2, 0.42, 5, 4), fid);
    const es = longestEdges(ring, 6);
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      /* Twin apparatus garage bay openings + parked red fire engine nose */
      for (const du of [-2.1, 2.1]) {
        LMK.put(matDarkCharc, box(e0.fr, e0.l * 0.5 + du, sOut * 0.16, 0.40, 3.1, 3.55, 0.42), fid);
      }
      LMK.put(spbuRed,       box(e0.fr, e0.l * 0.5 - 2.1, sOut * 1.4, 0.55, 2.2, 2.35, 2.8), fid);
      LMK.put(w1SkyGlass,    box(e0.fr, e0.l * 0.5 - 2.1, sOut * 2.7, 1.65, 2.0, 0.92, 0.18), fid);
      LMK.put(matWhiteClean, box(e0.fr, e0.l * 0.5 - 2.1, sOut * 1.4, 1.35, 2.26, 0.22, 2.86), fid);
      const dSign = makeLabelSign('tasDamkarTA', 'POS DAMKAR TANAH ABANG', 'GULKARMAT JAKARTA PUSAT · 112', '#c61b26', '#ffffff', '#f5c400', 768, 176);
      placeSignOnEdge(e0, cx, cz, 4.55, Math.min(8.6, e0.l * 0.85), 1.15, dSign, 0.48);
      putFlagpole(...e0.fr.P(e0.l * 0.15, sOut * 3.2), 0.20, 8.2, fid);
    }
  });

  /* East Wahid Hasyim / Kebon Kacang Raya surrounding hotels, school & commercial blocks */
  buildOfficeMidrise('w376203150', { wallMat: matSurIvory,   accentMat: matSurEmer,   awnMat: matSurEmer,   roofMat: matSurSlate, label: 'GREEN APPLE RESIDENCE', sub: 'KEBON SIRIH · JAKARTA PUSAT', signBg: '#166b47', minH: 13.5 });
  buildCivic('w494051900',         { wallMat: matSurIvory,   accentMat: matTaOrange,  label: 'RESTORAN SEDERHANA', sub: 'MASAKAN PADANG · KEBON KACANG', signBg: '#8c2d23', minH: 9.5 });
  buildCivic('w492945019',         { wallMat: matSurIvory,   accentMat: matSurEmer,   label: 'SMP & SMK AL IHSAN', sub: 'KEBON KACANG · TANAH ABANG', hasFlag: true, minH: 9.5 });
  buildMosque('w492945080',        { domeMat: matSurEmer,    hasLimasan: true });
  buildOfficeMidrise('w497054860', { wallMat: matTaCream,    accentMat: matSurSlate,  awnMat: matSurNavy,   roofMat: matSurSlate, minH: 16.0 });
  buildOfficeMidrise('w497093159', { wallMat: matSurIvory,   accentMat: matSurTeal,   awnMat: matSurTeal,   roofMat: tileM,       minH: 14.0 });
  buildOfficeMidrise('w497093151', { wallMat: matSurSand,    accentMat: matRusunCoral,awnMat: matRusunCoral,roofMat: matSurSlate, minH: 15.0 });
  addDet('w497096981', b=>hatiSuciWing(ctx,shared,b));

  /* ============================================================================
     ZONE 14 — JATIBARU NORTH & CIDENG (Verified 17F Dinas Teknis Jatibaru,
               Polsek Metro Gambir, Gereja Maria Bunda Perantara Paroki Cideng, BNN DKI!)
     ============================================================================ */

  /* 10) Gedung Dinas Teknis Jatibaru (w1443046217 — Verified 17F 56 m white precast concrete grid + blue-green glass + louvered roof pergola with twin pylons!) */
  addDet('w1443046217', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(56.0, r.h || 56.0);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 1.0) || roofRectLW(ring, 0.45);
    LMK.put(matAndesite,  ext([offR(ring, 0.10)], -0.15, 1.15), fid);
    LMK.put(matSurTealGl, ext([safeInset(ring, 0.46)], 1.05, H - 0.8), fid);
    LMK.put(matSurDeck,   ext([safeInset(ring, 0.30)], H - 0.8, H), fid);
    /* Crisp white/light-grey precast concrete structural grid across all 17 stories */
    for (let y = 4.6; y < H - 1.0; y += 3.25) {
      LMK.put(matWhiteClean, hollowParapet(ring, y, y + 0.82, 0.18, 0.48), fid);
    }
    LMK.put(matWhiteClean, hollowParapet(ring, H - 1.0, H + 1.5, 0.24, 0.56), fid);
    const es = longestEdges(ring, 12);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      const step = Math.max(3.8, e.l / Math.max(5, Math.round(e.l / 4.4)));
      for (let s = 0; s <= e.l + 0.1; s += step) {
        LMK.put(matWhiteClean, box(e.fr, Math.min(e.l, s), sOut * 0.22, -0.15, 0.54, H + 1.3, 0.56), fid);
      }
    }
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      LMK.put(matWhiteClean, box(e0.fr, e0.l * 0.5, sOut * 2.5, 4.65, 14.5, 0.55, 4.8), fid);
      for (const du of [-5.8, 0, 5.8]) LMK.put(matCoolGrey, cyl(...e0.fr.P(e0.l * 0.5 + du, sOut * 4.4), -0.15, 4.8, 0.28, 0.26, 8), fid);
      const jSign = makeLabelSign('tasDtJatibaru', 'DINAS TEKNIS JATIBARU', 'PEMPROV DKI JAKARTA · CIPTA KARYA & BINA MARGA', '#0e3b75', '#ffffff', '#e6b62e', 768, 176);
      placeSignOnEdge(e0, cx, cz, H - 1.1, Math.min(20.0, e0.l * 0.65), 2.2, jSign, 0.88);
      putFlagpole(...e0.fr.P(e0.l * 0.24, sOut * 6.2), 0.20, 11.0, fid);
    }
    /* VERIFIED louvered rooftop pergola/screen flanked by two vertical side pylons! */
    {
      const fR = frame(rb ? rb.cx : cx, rb ? rb.cz : cz, rb ? rb.a : a);
      const rL = rb ? rb.L : 34.0, rW = rb ? rb.W : 13.0;
      LMK.put(matWhiteClean, box(fR, -rL * 0.40, 0, H, 2.2, 5.4, rW * 0.72), fid);
      LMK.put(matWhiteClean, box(fR,  rL * 0.40, 0, H, 2.2, 5.4, rW * 0.72), fid);
      LMK.put(matAluSilver,  box(fR, 0, 0, H + 4.35, rL * 0.82, 0.42, rW * 0.68), fid);
      for (let u = -rL * 0.32; u <= rL * 0.32; u += 3.2) {
        LMK.put(matCoolGrey, box(fR, u, 0, H + 4.75, 0.24, 0.34, rW * 0.66), fid);
      }
      LMK.put(matCoolGrey,   box(fR, 0, 0, H, rL * 0.48, 2.9, rW * 0.46), fid);
      putHvacCluster(fR, -rL * 0.24, rL * 0.24, rW * 0.34, H, fid);
    }
  });

  /* 11) Polsek Metropolitan Gambir (w492512034 — Verified 2F white/cream stucco + dark-grey hipped roof + cantilevered Police portico!) */
  buildCivic('w492512034', {
    wallMat: matSurIvory, accentMat: matSurNavy, roofMat: matSurSlate,
    label: 'POLSEK METRO GAMBIR', sub: 'POLRES METRO JAKARTA PUSAT · CIDENG BARAT',
    signBg: '#122744', signAccent: '#f5c400', hasFlag: true, minH: 8.8,
  });

  /* 12) Gereja Maria Bunda Perantara Paroki Cideng (w492512042 — Verified 2F dark-grey/silver pitched-gable sanctuary + cross!) */
  addDet('w492512042', ({ fid, ring, cx, cz }) => {
    const H = 10.6;
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.45);
    LMK.put(stoneLM,       ext([offR(ring, 0.08)], -0.15, 0.78), fid);
    LMK.put(matSurIvory,   ext([safeInset(ring, 0.68)], 0.78, H), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.18)], 2.4, 8.2), fid);
    LMK.put(matSurSlate,   hollowParapet(ring, H - 0.50, H + 0.20, 0.18, 0.42), fid);
    for (const e of longestEdges(ring, 7).slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      for (let s = 0; s <= e.l + 0.1; s += Math.max(4.0, e.l / 5)) {
        LMK.put(matWhiteClean, box(e.fr, Math.min(e.l, s), sOut * 0.20, -0.15, 0.48, H + 0.1, 0.50), fid);
      }
    }
    if (rb && rb.L > 8 && rb.W > 6) {
      const fR = frame(rb.cx, rb.cz, rb.a);
      const gCh = gable(fR, -rb.L * 0.54, rb.L * 0.54, rb.W * 0.54, H, H + 4.8, 0.40);
      LMK.put(matSurSlate, gCh.roof, fid);
      LMK.put(matSurIvory, gCh.ends, fid);
      /* Golden Latin Cross mounted on front sanctuary gable peak */
      const [gx, gz] = fR.P(rb.L * 0.50, 0);
      const fCr = frame(gx, gz, rb.a);
      LMK.put(goldM, box(fCr, 0, 0, H + 4.7, 0.24, 3.2, 0.24), fid);
      LMK.put(goldM, box(fCr, 0, 0, H + 6.7, 0.24, 0.24, 1.85), fid);
    } else {
      LMK.put(matSurSlate, polyLimasan(ring, H + 0.05, 4.0, 0.48, 5, 4), fid);
    }
    const es = longestEdges(ring, 8);
    if (es[0]) {
      const cSign = makeLabelSign('tasParokiCideng', 'GEREJA MARIA BUNDA PERANTARA', 'PAROKI CIDENG · JL. TANAH ABANG II NO. 105', '#2a3748', '#ffffff', '#e6c24a', 768, 176);
      placeSignOnEdge(es[0], cx, cz, 3.9, Math.min(11.0, es[0].l * 0.62), 1.30, cSign, 0.72);
    }
  });

  /* Cideng / Jatibaru civic & school neighbors */
  buildCivic('w492512031', { wallMat: matWhiteClean, accentMat: matSurNavy, label: 'BNN PROVINSI DKI JAKARTA', sub: 'JL. TANAH ABANG II · CIDENG', signBg: '#0e3b75', hasFlag: true, minH: 10.5 });
  buildCivic('w492512040', { wallMat: matSurIvory,   accentMat: matSurEmer, label: 'SMP GIKI 5 JAKARTA', sub: 'CIDENG · GAMBIR', hasFlag: true, minH: 9.2 });
  buildCivic('w492512053', { wallMat: matSurSand,    accentMat: matSurNavy, label: 'SDN CIDENG 04 · 09 · 10 · 13', sub: 'DINAS PENDIDIKAN DKI JAKARTA', hasFlag: true, minH: 9.0 });
  buildCivic('w492512035', { wallMat: matWhiteClean, accentMat: matSurTeal, label: 'KLINIK HATI CIDENG', sub: 'PELAYANAN KESEHATAN', signBg: '#1a8784', minH: 7.8 });
  buildOfficeMidrise('w493653359', { wallMat: matTaCream, accentMat: matSurSlate, awnMat: matSurNavy, roofMat: matSurSlate, minH: 21.0 });

  /* ============================================================================
     ZONE 15 — PETOJO SELATAN / JL. TANAH ABANG I–IV / JL. KESEHATAN
     (Verified Golden Rama HQ, Wisma Purna Batara, Graha Lestari, Graha Dinamika,
      Andi's Gallery, Puskesmas Petojo Selatan, Mosques & 11 Major Office Blocks!)
     ============================================================================ */

  /* 13) Golden Rama Tours & Travel HQ (w494110686 — Verified 4-5F white/silver metal panel + exterior louver sunshades + brown stone ground piers!) */
  addDet('w494110686', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(16.5, r.h || 16.5);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.8) || roofRectLW(ring, 0.35);
    /* Verified brown stone-clad ground podium + piers */
    LMK.put(matSurBronze,  ext([offR(ring, 0.08)], -0.15, 0.90), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.45)], 0.85, 4.4), fid);
    LMK.put(matWhiteClean, ext([safeInset(ring, 0.72)], 4.4, H - 0.5), fid);
    LMK.put(matSurDeck,    ext([safeInset(ring, 0.28)], H - 0.5, H), fid);
    for (let y = 4.4; y < H - 1.5; y += 3.55) {
      const yTop = Math.min(H - 0.55, y + 2.25);
      if (yTop > y + 0.75) LMK.put(w1SkyGlass, ext([safeInset(ring, 0.22)], y + 0.55, yTop), fid);
      /* Verified exterior horizontal louver sunshades above every window ribbon! */
      if (y + 2.55 < H - 0.45) LMK.put(matAluSilver, hollowParapet(ring, y + 2.20, y + 2.55, 0.48, 0.45), fid);
      LMK.put(matWhiteClean,hollowParapet(ring, y, Math.min(H - 0.45, y + 0.52), 0.16, 0.42), fid);
    }
    LMK.put(matAluSilver, hollowParapet(ring, H - 0.8, H + 1.15, 0.20, 0.50), fid);
    const es = longestEdges(ring, 10);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      for (let s = 0; s <= e.l + 0.1; s += Math.max(4.8, e.l / 5)) {
        LMK.put(matSurBronze, box(e.fr, Math.min(e.l, s), sOut * 0.24, -0.15, 0.68, 4.5, 0.64), fid);
        LMK.put(matAluSilver, box(e.fr, Math.min(e.l, s), sOut * 0.20, 4.4, 0.44, H - 3.6, 0.46), fid);
      }
    }
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      LMK.put(matWhiteClean, box(e0.fr, e0.l * 0.5, sOut * 2.1, 4.30, 11.0, 0.42, 3.8), fid);
      const grSign = makeLabelSign('tasGoldenRama', 'GOLDEN RAMA TOURS & TRAVEL', 'JL. TANAH ABANG II NO. 73–75', '#0e3b75', '#ffffff', '#e6b62e', 768, 176);
      placeSignOnEdge(e0, cx, cz, H - 0.5, Math.min(15.0, e0.l * 0.65), 1.75, grSign, 0.85);
    }
    {
      const fR = frame(rb ? rb.cx : cx, rb ? rb.cz : cz, rb ? rb.a : a);
      const rL = rb ? rb.L : 20.0, rW = rb ? rb.W : 12.0;
      LMK.put(matCoolGrey, box(fR, -rL * 0.15, 0, H, rL * 0.38, 1.9, rW * 0.42), fid);
      putHvacCluster(fR, rL * 0.10, rL * 0.36, 0, H, fid);
    }
  });

  /* 14) Wisma Purna Batara / Dana Pensiun BTN (w497065021 — Verified light-grey rusticated stone base + teal-green glass + red vertical trim strips!) */
  addDet('w497065021', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(18.5, r.h || 18.5);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.8) || roofRectLW(ring, 0.35);
    LMK.put(stoneLM,      ext([offR(ring, 0.08)], -0.15, 4.2), fid);
    LMK.put(matSurTealGl, ext([safeInset(ring, 0.34)], 4.2, H - 0.5), fid);
    LMK.put(matSurDeck,   ext([safeInset(ring, 0.28)], H - 0.5, H), fid);
    for (let y = 4.2; y < H - 1.0; y += 3.55) {
      LMK.put(matWhiteClean, hollowParapet(ring, y, Math.min(H - 0.45, y + 0.65), 0.16, 0.44), fid);
    }
    LMK.put(matWhiteClean, hollowParapet(ring, H - 0.7, H + 1.15, 0.20, 0.50), fid);
    const es = longestEdges(ring, 10);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      /* VERIFIED bold red vertical trim strips framing teal-green curtain wall! */
      for (let s = 2.0; s < e.l - 1.5; s += Math.max(4.6, e.l / 5)) {
        LMK.put(spbuRed, box(e.fr, s, sOut * 0.22, 4.1, 0.36, H - 3.3, 0.44), fid);
      }
    }
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      LMK.put(matWhiteClean, box(e0.fr, e0.l * 0.5, sOut * 2.0, 4.25, 10.5, 0.38, 3.6), fid);
      LMK.put(w1SkyGlass,    box(e0.fr, e0.l * 0.5, sOut * 2.0, 4.55,  9.6, 0.12, 3.0), fid);
      const wpSign = makeLabelSign('tasWismaPB', 'WISMA PURNA BATARA', 'JL. KESEHATAN NO. 56–58 · PETOJO SELATAN', '#1c585c', '#ffffff', '#e6b62e', 768, 176);
      placeSignOnEdge(e0, cx, cz, H - 0.4, Math.min(14.0, e0.l * 0.62), 1.65, wpSign, 0.85);
    }
    {
      const fR = frame(rb ? rb.cx : cx, rb ? rb.cz : cz, rb ? rb.a : a);
      const rL = rb ? rb.L : 20.0, rW = rb ? rb.W : 12.0;
      LMK.put(matWhiteClean, box(fR, -rL * 0.16, 0, H, rL * 0.40, 2.1, rW * 0.44), fid);
      LMK.put(matSurTeal,    box(fR, -rL * 0.16, 0, H + 2.08, rL * 0.42, 0.24, rW * 0.46), fid);
      putHvacCluster(fR, rL * 0.12, rL * 0.38, 0, H, fid);
    }
  });

  /* Remaining verified Petojo Selatan / Jl. Tanah Abang I–IV / Kesehatan landmarks & large office blocks */
  buildOfficeMidrise('w497064984', { wallMat: matSurIvory,   accentMat: matSurNavy,   awnMat: matSurNavy,   roofMat: matSurSlate, label: 'GRAHA LESTARI', sub: 'JL. KESEHATAN · PETOJO SELATAN', signBg: '#0e3b75', minH: 17.5 });
  buildOfficeMidrise('w501876677', { wallMat: matWhiteClean, accentMat: matSurTeal,   awnMat: matSurTeal,   roofMat: matSurSlate, label: 'GRAHA DINAMIKA', sub: 'PETOJO SELATAN · JAKARTA PUSAT', signBg: '#1c585c', minH: 21.0 });
  buildOfficeMidrise('w497064923', { wallMat: matTaCream,    accentMat: matTaOrange,  awnMat: matTaOrange,  roofMat: matSurSlate, label: 'GRAHA WOW', sub: 'JL. KESEHATAN · TANAH ABANG', signBg: '#b84f18', minH: 14.5 });
  buildOfficeMidrise('w494110492', { wallMat: matSurSand,    accentMat: matSurSlate,  awnMat: matSurSlate,  roofMat: tileM,       label: 'WISMA 67', sub: 'JL. TANAH ABANG II', signBg: '#2b3947', minH: 14.5 });
  buildCivic('w496834854',         { wallMat: matWhiteClean, accentMat: matSurTimber, roofMat: tileM,       label: "ANDI'S GALLERY", sub: 'GALERI SENI RUPA · TANAH ABANG IV', signBg: '#3a2a1d', minH: 8.6 });
  buildCivic('w494153277',         { wallMat: matWhiteClean, accentMat: matSurEmer,   roofMat: tileM,       label: 'PUSKESMAS PETOJO SELATAN', sub: 'DINAS KESEHATAN DKI JAKARTA', signBg: '#145a3c', minH: 7.8 });
  buildMosque('w155115576',        { domeMat: matSurEmer,    hasLimasan: true });
  buildMosque('w494153296',        { domeMat: matSurTeal,    hasLimasan: true });
  buildMosque('w155115584',        { domeMat: matSurEmer,    hasLimasan: true });

  /* 11 large unowned Petojo Selatan / Jl. Tanah Abang I–III commercial & government office buildings (750–1150 m2) */
  buildOfficeMidrise('w497064839', { wallMat: matSurIvory,   accentMat: matSurSlate,  awnMat: matSurNavy,   roofMat: matSurSlate, minH: 15.0 });
  buildOfficeMidrise('w497065063', { wallMat: matWhiteClean, accentMat: matSurNavy,   awnMat: matSurNavy,   roofMat: matSurSlate, minH: 21.0 });
  buildOfficeMidrise('w497065025', { wallMat: matTaCream,    accentMat: matRusunCoral,awnMat: matRusunCoral,roofMat: matSurSlate, minH: 21.0 });
  buildOfficeMidrise('w497064878', { wallMat: matSurSand,    accentMat: matSurTeal,   awnMat: matSurTeal,   roofMat: tileM,       minH: 14.5 });
  buildOfficeMidrise('w496834894', { wallMat: matSurIvory,   accentMat: matSurEmer,   awnMat: matSurEmer,   roofMat: tileM,       minH: 15.0 });
  buildOfficeMidrise('w497064903', { wallMat: matWhiteClean, accentMat: matSurSlate,  awnMat: matSurSlate,  roofMat: matSurSlate, minH: 21.0 });
  buildOfficeMidrise('w497065059', { wallMat: matSurSand,    accentMat: matSurTimber, awnMat: matSurTimber, roofMat: tileM,       minH: 13.5 });
  buildOfficeMidrise('w496834852', { wallMat: matTaCream,    accentMat: matSurNavy,   awnMat: matSurNavy,   roofMat: matSurSlate, minH: 15.0 });
  buildOfficeMidrise('w496834891', { wallMat: matSurIvory,   accentMat: matTaOrange,  awnMat: matTaOrange,  roofMat: matSurSlate, minH: 15.0 });
  buildOfficeMidrise('w496834886', { wallMat: matWhiteClean, accentMat: matSurTeal,   awnMat: matSurTeal,   roofMat: tileM,       minH: 15.0 });
  buildOfficeMidrise('w494153356', { wallMat: matSurSand,    accentMat: matSurNavy,   awnMat: matSurNavy,   roofMat: matSurSlate, minH: 21.0 });

  /* ============================================================================
     ENVIRONMENTAL ARCHITECTURE, WATERFRONT PROMENADE, VERIFIED PARKS & REUSABLE PROPS
     (100% mathematically pre-verified clear of roads, buildings & waterways!)
     ============================================================================ */
  {
    const jup = createJakartaUrbanProps(ctx, {
      matDkiGreen: matSurEmer, matDkiBlue: matSurNavy, matPlasterW: matSurIvory,
      matLawn: matCemLawn, matOrangeAcc: matTaOrange, matMarkWhite: matSurMark,
    });

    /* 1) Kali Krukut Reach 3 North Promenade ([-948,-558] -> [-870,-686]) passing SPBU Pertamina, BAPENDA DKI, Berca, Danamon & BRI! */
    const kAng3 = Math.atan2(-722.5 - (-403), -848 - (-1042));
    const k3nx = -Math.sin(kAng3), k3nz = Math.cos(kAng3);
    jup.putKaliEmbankment(-948 + k3nx * 9.0, -558 + k3nz * 9.0, -870 + k3nx * 9.0, -686 + k3nz * 9.0, { side:  1, walkW: 3.0 });
    jup.putKaliEmbankment(-948 - k3nx * 9.0, -558 - k3nz * 9.0, -870 - k3nx * 9.0, -686 - k3nz * 9.0, { side: -1, walkW: 3.0 });
    /* 3rd Warren Steel-Truss Pedestrian Canal Footbridge crossing Kali Krukut at [-922.4, -600.0] (BAPENDA DKI <-> Petojo Selatan!) */
    jup.putCanalFootbridge(-922.4 + k3nx * 9.6, -600.0 + k3nz * 9.6, -922.4 - k3nx * 9.6, -600.0 - k3nz * 9.6, 2.8);

    /* 2) VERIFIED RPTRA Tanah Abang 3 (w496643324 at [-1410.3, -741.5], Jl. Taman Tanah Abang III)
       Street View confirmed colorful children's playground + green-and-blue painted court + silver/blue wire-mesh fence! */
    jup.putTamanRPTRA(-1410.3, -741.5, 0.04, 24.0, 15.0, { withPlayground: true, withFitness: true });
    {
      const fTa3 = frame(-1402.0, -741.5, 0.04);
      LMK.put(matCourtGreen, box(fTa3, 0, 0, 0.25, 8.6, 0.05, 6.4), -1);
      LMK.put(matCourtBlue,  box(fTa3, 0, 0, 0.28, 6.8, 0.04, 4.8), -1);
      LMK.put(matSurMark,    box(fTa3, 0, 0, 0.31, 0.08, 0.03, 4.7), -1);
    }

    /* 3) VERIFIED Taman Cideng / Taman Jatibaru (w28932377 at [-1721.8, -524.3], 27.5m x 56.5m N-S park!) */
    jup.putTamanRPTRA(-1721.8, -524.3, Math.PI * 0.5, 36.0, 19.0, { withPlayground: true, withFitness: true });

    /* 4) Curated Off-Street Parking Courts, Moto Shelters, ATM/Kiosks, Halte Feeder, Gapura & Pos Kamling
          (Strictly seated inside mathematically verified open pockets: rd>=6.5 m, bd>=7.0 m, wd>=6.5 m!) */
    // Abdul Muis / BAPENDA / Petojo Selatan pockets
    jup.putOffStreetParkingBay(-1130.0, -556.0, 0.08, 18.0, 11.0, { withGate: true });
    jup.putParkirGateAndMotoShelter(-1094.0, -556.0, 0.08, { withMotoShelter: true, shelterLen: 9.0 });
    jup.putBilikAtmAndKiosk(-986.0, -556.0, 0.14, { withKiosk: true });
    jup.putOffStreetParkingBay(-1328.0, -826.0, 0.04, 18.0, 10.5, { withGate: true });
    jup.putBilikAtmAndKiosk(-1220.0, -826.0, 0.04, { withKiosk: true });
    jup.putGarduPLN(-1598.0, -754.0, 0.08);
    // Jatibaru North / Dinas Teknis / Polsek Gambir / Cideng pockets
    jup.putOffStreetParkingBay(-1832.0, -268.0, 0.08, 20.0, 11.5, { withGate: true });
    jup.putParkirGateAndMotoShelter(-1796.0, -268.0, 0.08, { withMotoShelter: true, shelterLen: 9.5 });
    jup.putHalteFeeder(-1724.0, -268.0, 0.08);
    jup.putBilikAtmAndKiosk(-1850.0, -340.0, 0.10, { withKiosk: true });
    jup.putPosKamling(-1922.0, -430.0, 0.12);
    jup.putGarduPLN(-1940.0, -862.0, 0.06);
    // East Hati Suci / Kebon Sirih / Wahid Hasyim pockets
    jup.putOffStreetParkingBay(-932.0, -16.0, 0.06, 18.0, 10.5, { withGate: true });
    jup.putBilikAtmAndKiosk(-950.0, 38.0, 0.06, { withKiosk: true });
    jup.putPosKamling(-914.0, -52.0, 0.08);
    jup.putPosKamling(-1454.0, 506.0, 0.08);
    jup.putWudhuPavilion(-1594.0, -642.0, 0.04);
    jup.putHeritageLamp(-1010.0, -594.0, 0.20, 0.22);
    jup.putHeritageLamp(-966.0, -692.0, 0.20, 0.22);
    jup.putHeritageLamp(-1398.0, -752.0, 0.20, 0.04);

    /* 5) 56 Mathematically Verified Shade Trees across Zones 12–15 (rd>=3.4 m, bd>=4.2 m, wd>=4.0 m, outside all parks/courts!) */
    ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
    const SUR_TREES = [
      [-1940,-875,'ketapang_tier',0.96,0.2,3], [-1940,-435,'tabebuya_yel',0.94,0.8,3],
      [-1940,-127,'palem',1.02,1.1,3],         [-1940, -17,'ketapang_tier',0.96,0.4,3],
      [-1940, 335,'tabebuya_yel',0.94,0.9,3],  [-1918,-633,'ketapang_tier',0.96,0.3,3],
      [-1918,  71,'palem',1.02,0.7,3],         [-1918, 225,'tabebuya_yel',0.94,1.3,3],
      [-1896,-325,'ketapang_tier',0.96,0.5,3], [-1896,-215,'palem',1.02,1.0,3],
      [-1896, 269,'tabebuya_yel',0.94,0.2,3],  [-1896, 379,'ketapang_tier',0.96,0.6,3],
      [-1874,-831,'palem',1.02,1.2,3],         [-1874, -17,'tabebuya_yel',0.94,0.4,3],
      [-1852,-875,'ketapang_tier',0.96,0.9,3], [-1852, 159,'palem',1.02,0.3,3],
      [-1852, 313,'tabebuya_yel',0.94,0.8,3],  [-1830, 313,'ketapang_tier',0.96,1.4,3],
      [-1830, 423,'palem',1.02,0.1,3],         [-1830, 533,'tabebuya_yel',0.94,0.7,3],
      [-1808,-105,'ketapang_tier',0.96,1.1,3], [-1808, 423,'tabebuya_yel',0.94,0.5,3],
      [-1808, 533,'palem',1.02,0.2,3],         [-1786,-325,'ketapang_tier',0.96,0.9,3],
      [-1786, -61,'tabebuya_yel',0.94,0.4,3],  [-1764,  93,'palem',1.02,1.3,3],
      [-1764, 269,'ketapang_tier',0.96,0.6,3], [-1720,-127,'tabebuya_yel',0.94,0.3,3],
      [-1698,-237,'palem',1.02,0.8,3],         [-1654,-545,'ketapang_tier',0.96,1.0,3],
      [-1632,-589,'tabebuya_yel',0.94,0.2,3],  [-1610,  93,'palem',1.02,0.7,3],
      [-1566,-721,'ketapang_tier',0.96,0.5,3], [-1522, 379,'tabebuya_yel',0.94,1.2,3],
      [-1478,-853,'palem',1.02,0.4,3],         [-1478, 511,'ketapang_tier',0.96,0.9,3],
      [-1390,-435,'tabebuya_yel',0.94,0.1,3],  [-1280, 489,'palem',1.02,0.6,3],
      [-1236,-457,'ketapang_tier',0.96,1.3,3], [-1214,-457,'tabebuya_yel',0.94,0.3,3],
      [-1170, 401,'palem',1.02,0.8,3],         [-1148,-611,'ketapang_tier',0.96,0.4,3],
      [-1126,-853,'tabebuya_yel',0.94,1.1,3],  [-1104,-875,'palem',1.02,0.2,3],
      [-1104, 401,'ketapang_tier',0.96,0.7,3], [-1082, 379,'tabebuya_yel',0.94,0.5,3],
      [-1060, 379,'palem',1.02,1.0,3],         [-1038,-479,'ketapang_tier',0.96,0.3,3],
      [-1016,-677,'tabebuya_yel',0.94,0.9,3],  [-1016, -61,'palem',1.02,0.4,3],
      [-994, -193,'ketapang_tier',0.96,1.2,3], [-972, -809,'tabebuya_yel',0.94,0.6,3],
      [-972,  -61,'palem',1.02,0.1,3],         [-928, -523,'ketapang_tier',0.96,0.8,3],
      [-928, -347,'tabebuya_yel',0.94,0.5,3],  [-906, -435,'palem',1.02,1.1,3],
    ];
    for (const t of SUR_TREES) ctx.state.EXTRA_TREES.push(t);

    /* Sterile & no-tree exclusion rects for all new parks, inner Hati Suci court & parking bays */
    ctx.CUSTOM_STERILE_RECTS = (ctx.CUSTOM_STERILE_RECTS || []).concat([
      [-1424, -1396, -751, -732], // RPTRA Tanah Abang 3
      [-1734, -1710, -544, -504], // Taman Cideng / Taman Jatibaru
      [-1104, -1089,   14,   44], // Kompleks Sekolah Hati Suci Inner Courtyard Sports Court
      [-1142, -1084, -566, -546], // Petojo Selatan / Abdul Muis Parking & Moto Shelter
      [-1845, -1786, -278, -258], // Dinas Teknis Jatibaru Parking & Moto Shelter
      [-1340, -1316, -834, -818], // Petojo Selatan North Parking Court
      [-944,  -920,   -24,   -8], // Kebon Sirih East Parking Court
    ]);
    ctx.CUSTOM_NO_TREE_RECTS = (ctx.CUSTOM_NO_TREE_RECTS || []).concat([
      [-1424, -1396, -751, -732], // Keep RPTRA Tanah Abang 3 playground & court clear
      [-1734, -1710, -544, -504], // Keep Taman Cideng pendopo & playground clear
      [-1104, -1089,   14,   44], // Keep Sekolah Hati Suci inner sports court clear
      [-1142, -1084, -566, -546], // Keep Abdul Muis parking stalls clear
      [-1845, -1786, -278, -258], // Keep Jatibaru parking stalls clear
      [-1340, -1316, -834, -818], // Keep Petojo Selatan parking stalls clear
      [-944,  -920,   -24,   -8], // Keep Kebon Sirih parking stalls clear
    ]);
  }
}
