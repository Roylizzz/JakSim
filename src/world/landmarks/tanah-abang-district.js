import { kampungBaliSchool, hatiSuciPark, wismaSakura, hatiSuciWing } from './hati-suci.js';
import * as THREE from 'three';
import { createFachrudinWest } from './fachrudin-west.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { initTanahAbangSurroundings } from './tanah-abang-surroundings.js';

/**
 * Full-District Tanah Abang Architectural & Environmental Polish Module
 * (Zones 1, 2, 3, 5, 6, 7 & 8 across Kecamatan Tanah Abang:
 *  Fachrudin North / Bank Mandiri / Plaza Djayanti / Expedisi Tekstil / Ex-Onderdil,
 *  Jatibaru & Blok G wholesale blocks, Jl. KH Mas Mansyur South / RSUD Tanah Abang / Jamiat Kheir /
 *  Rusun Kebon Kacang, Kebon Kacang East / Aga Khan Award Masjid Said Naum & Sekolah Said Naum,
 *  Kebon Melati / Pasar Lontar Annex / Kelurahan & 7 neighborhood mosques,
 *  Jl. KH Wahid Hasyim / PMTA / BCA / Bank Danamon / Juno & Focus Hotels / Kampung Bali schools,
 *  plus district-wide plazas, median planters, sports court, streetscape furniture & boulevard trees!)
 *
 * Strictly deterministic (zero RNG calls), 0 new literal patch() keys, grounded plinths (-0.15 m).
 */
export function initTanahAbangDistrict(ctx, shared) {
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
    matRusunMint, matRusunBlue, matBlackMarble, matAluSilver,
    matCemLawn, matCourtBlue, matCourtGreen, makeLabelSign, longestEdges,
  } = shared;

  /* ---------- District PBR Palette (shared archSolidPBR -> 0 new patch() shader keys!) ---------- */
  const matDistIvory  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf0eadc, roughness: 0.56, metalness: 0.03 }), 'taDistIvry',  { scale: 0.36, wetK: 0.22 });
  const matDistSand   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdcc7a1, roughness: 0.58, metalness: 0.04 }), 'taDistSand',  { scale: 0.38, wetK: 0.22 });
  const matDistEmer   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x166b47, roughness: 0.44, metalness: 0.12 }), 'taDistEmer',  { scale: 0.42, wetK: 0.20 });
  const matDistBcaBlu = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x104c9c, roughness: 0.34, metalness: 0.24 }), 'taDistBca',   { scale: 0.38, wetK: 0.16 });
  const matDistMandNv = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0b2e5e, roughness: 0.38, metalness: 0.22 }), 'taDistMand',  { scale: 0.38, wetK: 0.18 });
  const matDistGold   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6b62e, roughness: 0.34, metalness: 0.42 }), 'taDistGold',  { scale: 0.40, wetK: 0.16 });
  const matDistBrick  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa64a35, roughness: 0.78, metalness: 0.02 }), 'taDistBrik',  { scale: 0.46, wetK: 0.26 });
  const matDistSlate  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5d6772, roughness: 0.54, metalness: 0.28 }), 'taDistSlat',  { scale: 0.44, wetK: 0.22 });
  const matDistDeck   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x76746e, roughness: 0.80, metalness: 0.04 }), 'taDistDeck',  { scale: 0.50, wetK: 0.26 });
  const matDistTeal   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a8784, roughness: 0.44, metalness: 0.12 }), 'taDistTeal',  { scale: 0.42, wetK: 0.20 });
  const matDistTimber = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.66, metalness: 0.04 }), 'taDistTimb',  { scale: 0.46, wetK: 0.24 });
  const matDistMark   = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xf4f3ee, roughness: 0.55, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'taDistMark', { scale: 0.45, wetK: 0.16 });

  const outSign = (e, cx, cz) => {
    const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
    return ((mx - cx) * e.fr.v[0] + (mz - cz) * e.fr.v[1]) >= 0 ? 1 : -1;
  };
  const domeRadAt = (r, t) => {
    if (t >= 1) return 0.02;
    const swell = 1.0 + 0.08 * Math.sin(Math.min(1, t * 2.2) * Math.PI);
    return Math.max(0.02, r * 0.96 * swell * Math.pow(Math.cos(t * Math.PI * 0.5), 0.78));
  };
  const buildDome = (x, z, y0, r, h, seg = 16) => {
    const prof = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      prof.push(new THREE.Vector2(domeRadAt(r, t), h * t));
    }
    return new THREE.LatheGeometry(prof, seg).translate(x, y0, z);
  };
  const putHvacCluster = (fr, u0, u1, v, y0, fid) => {
    const span = Math.abs(u1 - u0);
    const n = Math.max(2, Math.floor(span / 3.8));
    LMK.put(matDarkCharc, box(fr, (u0 + u1) * 0.5, v, y0, span + 0.8, 0.28, 3.0), fid);
    for (let i = 0; i < n; i++) {
      const u = u0 + ((i + 0.5) / n) * (u1 - u0);
      LMK.put(matWhiteClean, box(fr, u, v, y0 + 0.28, 2.1, 1.35, 1.85), fid);
      LMK.put(matDarkCharc,  cyl(...fr.P(u, v), y0 + 1.62, 0.20, 0.58, 0.58, 8), fid);
    }
  };
  const putFlagpole = (x, z, y0 = 0.20, h = 9.2, fid = -1) => {
    LMK.put(stoneLM,       cyl(x, z, y0 - 0.15, 0.65, 0.78, 0.68, 8), fid);
    LMK.put(matAluSilver,  cyl(x, z, y0 + 0.45, h, 0.095, 0.055, 8), fid);
    LMK.put(goldM,         new THREE.SphereGeometry(0.14, 8, 6).translate(x, y0 + h + 0.52, z), fid);
    const ff = frame(x, z, 0.25);
    LMK.put(spbuRed,       box(ff, 0.95, 0, y0 + h - 0.35, 1.85, 0.58, 0.06), fid);
    LMK.put(matWhiteClean, box(ff, 0.95, 0, y0 + h - 0.93, 1.85, 0.58, 0.06), fid);
  };

  /* ---------- Reusable Tectonic Archetype Builders ---------- */
  const buildCivicOrSchool = (id, opts = {}) => {
    const {
      wallMat = matDistIvory, accentMat = matDistEmer, roofMat = tileM,
      label = null, sub = null, signBg = '#145a3c', signAccent = '#e6c24a',
      hasFlag = false, minH = 9.5,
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
        if (f > 0) LMK.put(accentMat, hollowParapet(ring, yF - 0.18, yF + 0.42, 0.18, 0.42), fid);
      }
      LMK.put(accentMat, hollowParapet(ring, H - 0.48, H + 0.25, 0.24, 0.48), fid);

      const es = longestEdges(ring, 10);
      for (const e of es.slice(0, 4)) {
        const sOut = outSign(e, cx, cz);
        const step = Math.max(4.5, e.l / Math.max(3, Math.round(e.l / 5.2)));
        for (let s = 0; s <= e.l + 0.1; s += step) {
          LMK.put(wallMat, box(e.fr, Math.min(e.l, s), sOut * 0.24, -0.15, 0.44, H + 0.15, 0.46), fid);
        }
      }
      /* Cohesive full-footprint pitched terracotta hip/limasan roof (ZERO pasted tiny caps on flat dark slabs!) */
      if (rb && rb.L > 10 && rb.W > 6 && (rb.L * rb.W) > 0.55 * (Math.hypot(rb.L, rb.W) * 4)) {
        const fR = frame(rb.cx, rb.cz, rb.a);
        const rise = Math.min(4.6, Math.max(2.4, Math.min(rb.L, rb.W) * 0.22));
        LMK.put(roofMat, polyLimasan(ring, H + 0.08, rise, 0.55, 6, 4), fid);
        LMK.put(matWhiteClean, box(fR, 0, 0, H + rise - 0.12, Math.max(2.0, rb.L - rb.W * 0.75), 0.24, 0.34), fid);
      } else {
        LMK.put(roofMat, polyLimasan(ring, H + 0.08, 3.2, 0.50, 6, 4), fid);
      }
      /* Shaded entrance portico + optional signage & flagpole */
      if (es[0]) {
        const e0 = es[0], sOut = outSign(e0, cx, cz);
        const pw = Math.min(11.0, e0.l * 0.42);
        LMK.put(accentMat, box(e0.fr, e0.l * 0.5, sOut * 1.85, 3.65, pw, 0.48, 3.6), fid);
        LMK.put(roofMat,   hip(e0.fr, e0.l * 0.5 - pw * 0.54, e0.l * 0.5 + pw * 0.54, sOut > 0 ? 0.1 : -3.8, sOut > 0 ? 3.8 : -0.1, 4.10, 5.55), fid);
        for (const du of [-pw * 0.40, pw * 0.40]) {
          LMK.put(wallMat, cyl(...e0.fr.P(e0.l * 0.5 + du, sOut * 3.15), -0.15, 3.85, 0.22, 0.24, 8), fid);
        }
        if (label) {
          const sMat = makeLabelSign('taDist_' + id, label, sub || 'TANAH ABANG · JAKARTA PUSAT', signBg, '#ffffff', signAccent, 768, 176);
          placeSignOnEdge(e0, cx, cz, 4.25, Math.min(pw - 0.8, 9.6), 1.25, sMat, 3.72);
        }
        if (hasFlag) {
          const [fx, fz] = e0.fr.P(e0.l * 0.5 + Math.min(6.2, pw * 0.55), sOut * 4.8);
          putFlagpole(fx, fz, 0.22, 8.8, fid);
        }
      }
    });
  };

  const buildWholesaleCommercial = (id, opts = {}) => {
    const {
      wallMat = matTaCream, accentMat = matDistSlate, awnMat = matDistEmer,
      roofMat = matDistSlate, label = null, sub = null, signBg = '#1b3d5c', signAccent = '#e6b62e',
      isBigHall = false,
    } = opts;
    addDet(id, ({ r, fid, ring, cx, cz }) => {
      const H = Math.max(14, r.h || 18);
      const a = dominantWallAngle(ring);
      const rb = roofRectLW(ring, 1.0);
      LMK.put(matAndesite,  ext([offR(ring, 0.06)], -0.15, 0.85), fid);
      LMK.put(w1SkyGlass,   ext([safeInset(ring, 0.52)], 0.75, 4.2), fid);
      LMK.put(wallMat,      ext([safeInset(ring, 0.76)], 4.2, H - 0.5), fid);
      LMK.put(matDistDeck,  ext([safeInset(ring, 0.30)], H - 0.5, H), fid);
      LMK.put(accentMat,    hollowParapet(ring, H - 1.6, H - 0.4, 0.22, 0.52), fid);
      LMK.put(wallMat,      hollowParapet(ring, H - 0.4, H + 1.05, 0.18, 0.52), fid);

      for (let y = 4.2; y < H - 1.8; y += 3.8) {
        LMK.put(w1SkyGlass, ext([safeInset(ring, 0.26)], y + 0.75, y + 2.55), fid);
        LMK.put(wallMat,    hollowParapet(ring, y, y + 0.52, 0.16, 0.42), fid);
      }
      const es = longestEdges(ring, 11);
      for (const e of es.slice(0, 4)) {
        const sOut = outSign(e, cx, cz);
        const step = Math.max(5.5, e.l / Math.max(3, Math.round(e.l / 6.5)));
        for (let s = 0; s <= e.l + 0.1; s += step) {
          LMK.put(wallMat, box(e.fr, Math.min(e.l, s), sOut * 0.20, -0.15, 0.58, H + 0.4, 0.58), fid);
        }
        LMK.put(awnMat, box(e.fr, e.l * 0.5, sOut * 1.05, 3.85, e.l - 1.2, 0.26, 2.0), fid);
      }
      if (label && es[0]) {
        const sMat = makeLabelSign('taWh_' + id, label, sub || 'TANAH ABANG · JAKARTA PUSAT', signBg, '#ffffff', signAccent, 768, 176);
        placeSignOnEdge(es[0], cx, cz, H - 0.7, Math.min(18.0, es[0].l * 0.65), 2.1, sMat, 0.85);
      }
      /* Articulated fifth-facade rooftop monitor + screened HVAC chillers + water-tank enclosure (edge-inset fallback for narrow blocks!) */
      if (isBigHall) {
        const fC = frame(cx, cz, a);
        const L = Math.min(48, (es[0]?.l || 50) * 0.62);
        const W = Math.min(26, (es[1]?.l || 32) * 0.50);
        for (const sv of [-W * 0.30, W * 0.30]) {
          const fBay = frame(...fC.P(0, sv), a);
          LMK.put(matCoolGrey, box(fBay, 0, 0, H, L * 0.84, 1.35, Math.min(8.5, W * 0.36)), fid);
          const gB = gable(fBay, -L * 0.42, L * 0.42, Math.min(4.5, W * 0.19), H + 1.35, H + 3.1, 0.28);
          LMK.put(roofMat,    gB.roof, fid);
          LMK.put(wallMat,    gB.ends, fid);
          LMK.put(w1SkyGlass, box(fBay, 0, 0, H + 2.85, L * 0.68, 0.65, 2.0), fid);
        }
        putHvacCluster(fC, -L * 0.32, L * 0.32, 0, H, fid);
      } else {
        const rbUse = (rb && rb.L > 9 && rb.W > 7) ? rb : roofRectLW(ring, 0.35);
        if (rbUse && rbUse.L > 8 && rbUse.W > 5.5) {
          const fR = frame(rbUse.cx, rbUse.cz, rbUse.a);
          const mL = rbUse.L * 0.62, mW = Math.min(rbUse.W * 0.48, 12.0);
          LMK.put(matCoolGrey, box(fR, -rbUse.L * 0.08, 0, H, mL, 1.5, mW), fid);
          const gM = gable(fR, -rbUse.L * 0.08 - mL * 0.5, -rbUse.L * 0.08 + mL * 0.5, mW * 0.52, H + 1.5, H + 3.4, 0.30);
          LMK.put(roofMat,       gM.roof, fid);
          LMK.put(wallMat,       gM.ends, fid);
          LMK.put(w1SkyGlass,    box(fR, -rbUse.L * 0.08, 0, H + 3.1, mL * 0.76, 0.62, 1.8), fid);
          putHvacCluster(fR, rbUse.L * 0.28, rbUse.L * 0.44, 0, H, fid);
        } else if (es[0] && es[0].l > 12) {
          const e0 = es[0], sOut = outSign(e0, cx, cz);
          const mL = Math.min(e0.l * 0.56, 22.0);
          const [mcx, mcz] = e0.fr.P(e0.l * 0.44, -sOut * 4.2);
          const fM = frame(mcx, mcz, Math.atan2(e0.b[1] - e0.a[1], e0.b[0] - e0.a[0]));
          LMK.put(matCoolGrey, box(fM, 0, 0, H, mL, 1.4, 4.6), fid);
          const gM = gable(fM, -mL * 0.5, mL * 0.5, 2.4, H + 1.4, H + 3.0, 0.25);
          LMK.put(roofMat,     gM.roof, fid);
          LMK.put(wallMat,     gM.ends, fid);
          const [tx, tz] = e0.fr.P(e0.l * 0.80, -sOut * 4.0);
          LMK.put(matAluSilver, box(frame(tx, tz, 0), 0, 0, H, 3.4, 0.32, 3.2), fid);
          LMK.put(matRusunBlue, cyl(tx - 0.75, tz, H + 0.32, 1.65, 0.62, 0.62, 8), fid);
          LMK.put(matTaOrange,  cyl(tx + 0.75, tz, H + 0.32, 1.65, 0.62, 0.62, 8), fid);
        }
      }
    });
  };

  const buildNeighborhoodMosque = (id, name, opts = {}) => {
    const { domeMat = matDistEmer, wallMat = matDistIvory, hasLimasan = true } = opts;
    addDet(id, ({ fid, ring, cx, cz }) => {
      const H = 7.4;
      const a = dominantWallAngle(ring);
      const rb = roofRectLW(ring, 0.5);
      const minDim = rb ? Math.min(rb.L, rb.W) : 12.0;
      const domeR = Math.min(4.6, Math.max(2.6, minDim * 0.30));

      LMK.put(stoneLM,       ext([offR(ring, 0.08)], -0.15, 0.62), fid);
      /* Split wall dado + deeply recessed arched glazing band + upper frieze so windows actually read on every face! */
      LMK.put(wallMat,       ext([ring], 0.62, 2.05), fid);
      LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.32)], 1.98, 5.28), fid);
      LMK.put(wallMat,       ext([ring], 5.22, H), fid);
      LMK.put(matDistEmer,   hollowParapet(ring, H - 0.62, H + 0.32, 0.18, 0.44), fid);
      LMK.put(matDistGold,   hollowParapet(ring, H + 0.28, H + 0.48, 0.22, 0.32), fid);
      /* Articulated perimeter pilasters + Islamic dado sills on all main elevations */
      const es = longestEdges(ring, 5);
      for (const e of es.slice(0, 4)) {
        const sOut = outSign(e, cx, cz);
        const step = Math.max(2.8, e.l / Math.max(3, Math.round(e.l / 3.4)));
        for (let s = 0; s <= e.l + 0.1; s += step) {
          LMK.put(wallMat,     box(e.fr, Math.min(e.l, s), sOut * 0.18, 0.60, 0.42, H - 0.50, 0.44), fid);
          LMK.put(matDistEmer, box(e.fr, Math.min(e.l, s), sOut * 0.22, 5.05, 0.48, 0.26, 0.48), fid);
        }
        LMK.put(matDistGold, box(e.fr, e.l * 0.5, sOut * 0.12, 2.02, e.l - 0.3, 0.16, 0.28), fid);
      }
      if (hasLimasan) {
        LMK.put(tileM, polyLimasan(ring, H + 0.15, 2.5, 0.45, 5, 4), fid);
      } else {
        LMK.put(matDistDeck, ext([safeInset(ring, 0.25)], H - 0.15, H + 0.12), fid);
      }
      const yDrum = hasLimasan ? H + 1.8 : H + 0.12;
      LMK.put(wallMat, cyl(cx, cz, yDrum, 1.65, domeR * 1.05, domeR * 1.03, 10), fid);
      LMK.put(domeMat, buildDome(cx, cz, yDrum + 1.55, domeR, domeR * 1.15, 16), fid);
      LMK.put(goldM,   cyl(cx, cz, yDrum + 1.55 + domeR * 1.12, 1.4, 0.13, 0.05, 6), fid);
      /* Slender corner minaret seated cleanly inside perimeter */
      const fM = frame(cx, cz, a);
      const [mx, mz] = fM.P((rb ? rb.L * 0.38 : 4.5), (rb ? rb.W * 0.36 : 4.0));
      LMK.put(wallMat, cyl(mx, mz, -0.15, H + 7.2, 1.05, 0.92, 8), fid);
      LMK.put(matDistEmer, cyl(mx, mz, H + 6.4, 0.85, 1.15, 1.24, 8), fid);
      LMK.put(domeMat, buildDome(mx, mz, H + 7.1, 0.96, 1.55, 12), fid);
      LMK.put(goldM,   cyl(mx, mz, H + 8.6, 0.95, 0.09, 0.04, 6), fid);
      void name;
    });
  };

  /* ============================================================================
     ZONE 2: FACHRUDIN NORTH / KAMPUNG BALI WEST COMMERCIAL & LOGISTICS
     (Bank Mandiri 15m, Plaza Djayanti 19m, Expedisi Tekstil 18m, Ex-Onderdil 11m,
      Kelurahan Kampung Bali 12m — Midpoint Place & Ibis Styles owned by kebon-sirih-hotels.js)
     ============================================================================ */

  /* Bank Mandiri KC Tanah Abang (w491571607, upgraded from flat 3.5m -> 15 m navy-and-gold banking hall!) */
  addDet('w491571607', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(15.0, r.h || 15.0);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 1.0);
    LMK.put(matBlackMarble, ext([offR(ring, 0.08)], -0.15, 0.95), fid);
    LMK.put(w1SkyGlass,     ext([safeInset(ring, 0.55)], 0.90, 4.6), fid);
    LMK.put(matDistMandNv,  ext([safeInset(ring, 0.80)], 4.6, H - 0.6), fid);
    for (const y of [4.6, 8.2, 11.8]) {
      LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.30)], y + 0.65, y + 2.55), fid);
      LMK.put(matAluSilver,  hollowParapet(ring, y, y + 0.48, 0.18, 0.46), fid);
    }
    LMK.put(matDistGold,   hollowParapet(ring, H - 1.5, H - 0.45, 0.26, 0.52), fid);
    LMK.put(matDistMandNv, hollowParapet(ring, H - 0.45, H + 1.25, 0.20, 0.56), fid);
    LMK.put(matDistDeck,   ext([safeInset(ring, 0.35)], H - 0.6, H), fid);

    const es = longestEdges(ring, 12);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      for (let s = 0; s <= e.l + 0.1; s += Math.max(6.0, e.l / 5)) {
        LMK.put(matWhiteClean, box(e.fr, Math.min(e.l, s), sOut * 0.22, -0.15, 0.62, H + 0.4, 0.62), fid);
      }
    }
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      LMK.put(matDistMandNv, box(e0.fr, e0.l * 0.5, sOut * 2.4, 4.45, 13.5, 0.52, 4.6), fid);
      LMK.put(matDistGold,   box(e0.fr, e0.l * 0.5, sOut * 4.5, 4.60, 13.8, 0.28, 0.36), fid);
      for (const du of [-5.2, 5.2]) LMK.put(matAluSilver, cyl(...e0.fr.P(e0.l * 0.5 + du, sOut * 4.1), -0.15, 4.6, 0.26, 0.26, 8), fid);
      const mSign = makeLabelSign('taMandiri25', 'BANK MANDIRI', 'KCP TANAH ABANG · FACHRUDIN', '#0b2e5e', '#ffffff', '#e6b62e', 768, 176);
      placeSignOnEdge(e0, cx, cz, H + 0.2, 16.0, 2.0, mSign, 0.85);
    }
    if (rb && rb.L > 10 && rb.W > 8) {
      const fR = frame(rb.cx, rb.cz, rb.a);
      /* Full proportional fifth facade (penthouse + glazed skylight gallery + solar canopy + cooling yard!) */
      LMK.put(matDistSlate,  box(fR, -rb.L * 0.16, 0, H, rb.L * 0.42, 2.8, rb.W * 0.44), fid);
      LMK.put(w1SkyGlass,    box(fR, -rb.L * 0.16, 0, H + 0.9, rb.L * 0.43, 1.1, rb.W * 0.30), fid);
      LMK.put(matAluSilver,  box(fR, -rb.L * 0.16, 0, H + 2.75, rb.L * 0.45, 0.28, rb.W * 0.48), fid);
      const gSk = gable(fR, rb.L * 0.08, rb.L * 0.38, rb.W * 0.24, H + 0.8, H + 2.6, 0.24);
      LMK.put(w1SkyGlass,    gSk.roof, fid);
      LMK.put(matDistMandNv, gSk.ends, fid);
      putHvacCluster(fR, -rb.L * 0.32, rb.L * 0.26, rb.W * 0.34, H, fid);
      putHvacCluster(fR, -rb.L * 0.32, rb.L * 0.26, -rb.W * 0.34, H, fid);
    } else if (es[0] && es[0].l > 16) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      const eAng = Math.atan2(e0.b[1] - e0.a[1], e0.b[0] - e0.a[0]);
      const [mcx, mcz] = e0.fr.P(e0.l * 0.5, -sOut * 11.0);
      const fR = frame(mcx, mcz, eAng);
      LMK.put(matDistSlate, box(fR, -e0.l * 0.14, 0, H, e0.l * 0.38, 2.6, 12.0), fid);
      LMK.put(matAluSilver, box(fR, -e0.l * 0.14, 0, H + 2.55, e0.l * 0.40, 0.26, 12.8), fid);
      const gSk = gable(fR, e0.l * 0.08, e0.l * 0.36, 5.5, H + 0.7, H + 2.5, 0.24);
      LMK.put(w1SkyGlass,   gSk.roof, fid);
      LMK.put(matDistMandNv,gSk.ends, fid);
      putHvacCluster(fR, -e0.l * 0.26, e0.l * 0.26, 8.5, H, fid);
    }
  });

  /* 4) Plaza Djayanti (w121706043), Expedisi Tekstil (w155111925) & Ex-Onderdil Wholesale Pavilion (w155111924) */
  buildWholesaleCommercial('w121706043', { wallMat: matTaCream, accentMat: matRusunCoral, awnMat: matDistMandNv, roofMat: tileM, label: 'PLAZA DJAYANTI', sub: 'PUSAT TEKSTIL & KONVEKSI', signBg: '#8c2d23', isBigHall: true });
  buildWholesaleCommercial('w155111925', { wallMat: matDistSand, accentMat: matDistSlate, awnMat: matTaOrange, roofMat: matDistSlate, label: 'EXPEDISI TEKSTIL TANAH ABANG', sub: 'LOGISTIK KARGO NUSANTARA', signBg: '#1c3b57', isBigHall: true });

  /* Replace bare flat dark-grey canopy shed w155111924 (seen in Zone 2 Shot 1!) with a proper articulated dual-gable Jakarta wholesale pavilion */
  addDet('w155111924', ({ fid, ring, cx, cz }) => {
    const H = 8.4;
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.6);
    LMK.put(stoneLM,       ext([offR(ring, 0.08)], -0.15, 0.55), fid);
    LMK.put(matDistIvory,  ext([safeInset(ring, 0.82)], 0.55, 4.4), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.32)], 1.2, 3.8), fid);
    LMK.put(matDistSlate,  hollowParapet(ring, 4.4, H, 0.16, 0.42), fid);
    LMK.put(matTaOrange,   hollowParapet(ring, H - 0.65, H + 0.15, 0.24, 0.44), fid);
    const es = longestEdges(ring, 10);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      for (let s = 0; s <= e.l + 0.1; s += Math.max(5.5, e.l / 6)) {
        LMK.put(matDistSlate, box(e.fr, Math.min(e.l, s), sOut * 0.18, -0.15, 0.46, H + 0.2, 0.46), fid);
      }
      LMK.put(matTaOrange, box(e.fr, e.l * 0.5, sOut * 0.95, 4.15, e.l - 1.2, 0.24, 1.85), fid);
    }
    if (rb && rb.L > 10 && rb.W > 10) {
      const fR = frame(rb.cx, rb.cz, rb.a);
      /* Dual ventilated steel-truss gable bays + central translucent skylight ridge */
      for (const sd of [-1, 1]) {
        const bayW = rb.W * 0.24;
        const fBay = frame(...fR.P(0, sd * rb.W * 0.24), rb.a);
        const gB = gable(fBay, -rb.L * 0.49, rb.L * 0.49, bayW, H, H + 3.1, 0.35);
        LMK.put(matAluSilver, gB.roof, fid);
        LMK.put(matDistIvory, gB.ends, fid);
        LMK.put(w1SkyGlass,   box(fBay, 0, 0, H + 2.85, rb.L * 0.78, 0.68, 2.0), fid);
      }
    } else {
      LMK.put(matAluSilver, polyLimasan(ring, H, 2.8, 0.4, 5, 4), fid);
    }
  });

  buildCivicOrSchool('w491571551', { wallMat: matDistIvory, accentMat: matDistEmer, label: 'KELURAHAN KAMPUNG BALI', sub: 'KECAMATAN TANAH ABANG · DKI JAKARTA', hasFlag: true, minH: 11.5 });

  /* ============================================================================
     ZONE 3: JATIBARU & BLOK G WHOLESALE COMMERCIAL CORRIDOR (6 major blocks!)
     ============================================================================ */
  buildWholesaleCommercial('w497538183', { wallMat: matTaCream,   accentMat: matDistEmer,   awnMat: matDistEmer,   roofMat: matDistSlate });
  buildWholesaleCommercial('w497538199', { wallMat: matDistSand,  accentMat: matRusunCoral, awnMat: matRusunCoral, roofMat: tileM });
  buildWholesaleCommercial('w497538202', { wallMat: matDistIvory, accentMat: matDistBcaBlu, awnMat: matDistBcaBlu, roofMat: matDistSlate });
  buildWholesaleCommercial('w497539338', { wallMat: matTaCream,   accentMat: matTaOrange,   awnMat: matTaOrange,   roofMat: tileM });
  buildWholesaleCommercial('w495306396', { wallMat: matDistSand,  accentMat: matDistEmer,   awnMat: matDistTeal,   roofMat: matDistSlate });
  buildWholesaleCommercial('w675978270', { wallMat: matDistIvory, accentMat: matDistSlate,  awnMat: matDistMandNv, roofMat: tileM });

  /* ============================================================================
     ZONE 5: JL. KH MAS MANSYUR SOUTH — RSUD TANAH ABANG, KELURAHAN KEBON KACANG,
     JAMIAT KHEIR, RUSUN KEBON KACANG 3-WING COMPLEX & HOTELS/BANKS!
     ============================================================================ */

  /* RSUD Tanah Abang (w492945012, 16 m — DKI Rumah Sehat Jakarta municipal hospital + IGD 24 JAM!) */
  addDet('w492945012', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(16.0, r.h || 16.0);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 1.0);
    LMK.put(stoneLM,       ext([offR(ring, 0.08)], -0.15, 0.9), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.55)], 0.85, 4.4), fid);
    LMK.put(matWhiteClean, ext([safeInset(ring, 0.76)], 4.4, H - 0.5), fid);
    LMK.put(matDistDeck,   ext([safeInset(ring, 0.30)], H - 0.5, H), fid);
    LMK.put(matDistTeal,   hollowParapet(ring, H - 1.5, H - 0.4, 0.24, 0.54), fid);
    LMK.put(matWhiteClean, hollowParapet(ring, H - 0.4, H + 1.25, 0.20, 0.56), fid);

    for (const y of [4.4, 8.2, 12.0]) {
      LMK.put(w1SkyGlass,  ext([safeInset(ring, 0.26)], y + 0.65, y + 2.55), fid);
      LMK.put(matDistTeal, hollowParapet(ring, y, y + 0.48, 0.16, 0.44), fid);
    }
    const es = longestEdges(ring, 12);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      for (let s = 0; s <= e.l + 0.1; s += Math.max(5.5, e.l / 6)) {
        LMK.put(matWhiteClean, box(e.fr, Math.min(e.l, s), sOut * 0.20, -0.15, 0.54, H + 0.4, 0.54), fid);
      }
    }
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      /* Projecting red-white IGD 24 JAM ambulance porte-cochere canopy */
      LMK.put(spbuRed,       box(e0.fr, e0.l * 0.32, sOut * 2.5, 4.35, 11.5, 0.62, 4.8), fid);
      LMK.put(matWhiteClean, box(e0.fr, e0.l * 0.32, sOut * 2.5, 4.95, 11.8, 0.22, 5.0), fid);
      for (const du of [-4.6, 4.6]) LMK.put(matWhiteClean, cyl(...e0.fr.P(e0.l * 0.32 + du, sOut * 4.3), -0.15, 4.55, 0.24, 0.24, 8), fid);
      const igdSign = makeLabelSign('taRsudIgd', 'IGD 24 JAM', 'RSUD TANAH ABANG', '#c61f26', '#ffffff', '#ffffff', 512, 144);
      placeSignOnEdge(e0, cx, cz, 4.7, 7.2, 0.95, igdSign, 4.95);
      const hSign = makeLabelSign('taRsudMain', 'RSUD TANAH ABANG', 'RUMAH SEHAT UNTUK JAKARTA · DKI', '#0e6f68', '#ffffff', '#e6c24a', 896, 176);
      placeSignOnEdge(e0, cx, cz, H + 0.2, 18.0, 2.0, hSign, 0.85);
    }
    if (rb && rb.L > 10 && rb.W > 8) {
      const fR = frame(rb.cx, rb.cz, rb.a);
      LMK.put(matWhiteClean, box(fR, -rb.L * 0.18, 0, H, rb.L * 0.32, 3.0, rb.W * 0.46), fid);
      LMK.put(matDistTeal,   box(fR, -rb.L * 0.18, 0, H + 3.0, rb.L * 0.34, 0.35, rb.W * 0.48), fid);
      LMK.put(w1SkyGlass,    box(fR,  rb.L * 0.16, 0, H, rb.L * 0.26, 1.4, rb.W * 0.36), fid);
      putHvacCluster(fR, rb.L * 0.05, rb.L * 0.35, rb.W * 0.30, H, fid);
    }
  });

  buildCivicOrSchool('w492945011', { wallMat: matDistIvory, accentMat: matDistEmer, label: 'KELURAHAN KEBON KACANG', sub: 'KECAMATAN TANAH ABANG · DKI', hasFlag: true, minH: 10.5 });
  buildCivicOrSchool('w492944987', { wallMat: matDistSand,  accentMat: matDistEmer, label: 'IAI JAMIAT KHEIR', sub: 'PERGURUAN ISLAM TANAH ABANG · 1901', hasFlag: true, minH: 10.8 });
  buildCivicOrSchool('w291628948', { wallMat: matDistIvory, accentMat: matDistEmer, label: 'SMP JAMIAT KHEIR', sub: 'YAYASAN PENDIDIKAN JAMIAT KHEIR', hasFlag: false, minH: 12.0 });

  /* Rusun Kebon Kacang / Rusun Tanah Abang 3-Wing Complex (w497066159, w497066154, w497066157 — replaces bleak dark cubes seen in Zone 5 Shot 3!) */
  const buildRusunWing = (id, accentMat, H) => {
    addDet(id, ({ fid, ring, cx, cz }) => {
      const a = dominantWallAngle(ring);
      const rb = roofRectLW(ring, 1.0);
      LMK.put(stoneLM,       ext([offR(ring, 0.06)], -0.15, 0.75), fid);
      LMK.put(matDistIvory,  ext([safeInset(ring, 0.98)], 0.75, H - 0.4), fid);
      LMK.put(matDistDeck,   ext([safeInset(ring, 0.35)], H - 0.4, H), fid);
      LMK.put(matDistIvory,  hollowParapet(ring, H - 0.4, H + 1.05, 0.16, 0.50), fid);
      LMK.put(accentMat,     hollowParapet(ring, H - 1.15, H - 0.35, 0.22, 0.45), fid);
      /* Rhythmic open apartment balcony corridors with warm colored spandrel rails */
      const nFl = Math.max(4, Math.round((H - 3.6) / 3.2));
      for (let f = 0; f < nFl; f++) {
        const y = 3.6 + f * 3.2;
        if (y > H - 2.0) break;
        LMK.put(w1SkyGlass, ext([safeInset(ring, 0.48)], y + 0.95, y + 2.65), fid);
        LMK.put(f % 2 === 0 ? accentMat : matDistIvory, hollowParapet(ring, y, y + 0.95, 0.16, 0.46), fid);
      }
      const es = longestEdges(ring, 14);
      for (const e of es.slice(0, 4)) {
        const sOut = outSign(e, cx, cz);
        const step = Math.max(5.5, e.l / Math.max(4, Math.round(e.l / 6.2)));
        for (let s = 0; s <= e.l + 0.1; s += step) {
          LMK.put(matDistIvory, box(e.fr, Math.min(e.l, s), sOut * 0.20, -0.15, 0.46, H + 0.5, 0.52), fid);
        }
        /* Ground community warung/arcade shade awnings */
        LMK.put(accentMat, box(e.fr, e.l * 0.5, sOut * 0.95, 3.25, e.l - 1.6, 0.22, 1.85), fid);
      }
      /* Multi-wing edge-inset rooftop stair-core pavilions, water tanks & solar racks (guaranteed inside U/H-shaped Rusun roofs!) */
      if (rb && rb.L > 14 && rb.W > 7) {
        const fR = frame(rb.cx, rb.cz, rb.a);
        const nPav = Math.max(2, Math.round(rb.L / 28));
        const pStep = (rb.L * 0.82) / nPav;
        for (let i = 0; i < nPav; i++) {
          const pu = -rb.L * 0.41 + (i + 0.5) * pStep;
          LMK.put(matDistIvory, box(fR, pu, 0, H, pStep * 0.55, 2.2, Math.min(7.5, rb.W * 0.55)), fid);
          LMK.put(tileM,        hip(fR, pu - pStep * 0.30, pu + pStep * 0.30, -Math.min(4.2, rb.W * 0.30), Math.min(4.2, rb.W * 0.30), H + 2.2, H + 4.4), fid);
        }
        for (const tu of [-rb.L * 0.35, rb.L * 0.35]) {
          LMK.put(matAluSilver, box(fR, tu, 0, H, 3.6, 0.35, 3.6), fid);
          LMK.put(matRusunBlue, cyl(...fR.P(tu - 0.85, 0), H + 0.35, 1.65, 0.65, 0.65, 8), fid);
          LMK.put(matTaOrange,  cyl(...fR.P(tu + 0.85, 0), H + 0.35, 1.65, 0.65, 0.65, 8), fid);
        }
      } else {
        /* Complex L/U/H-shaped Rusun footprint: inset stair pavilions, toren tanks & pergola ribs strictly 3.6 m inside every long outer wing! */
        for (const e of es.slice(0, 6)) {
          if (e.l < 15) continue;
          const sOut = outSign(e, cx, cz);
          const eAng = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
          const nWing = Math.max(1, Math.min(3, Math.round(e.l / 24)));
          for (let k = 0; k < nWing; k++) {
            const sMid = ((k + 0.5) / nWing) * e.l;
            const [px, pz] = e.fr.P(sMid, -sOut * 3.8);
            const fP = frame(px, pz, eAng);
            if (k % 2 === 0) {
              const pw = Math.min(9.5, e.l / (nWing * 1.65));
              LMK.put(matDistIvory, box(fP, 0, 0, H, pw, 2.2, 4.6), fid);
              LMK.put(tileM,        hip(fP, -pw * 0.55, pw * 0.55, -2.55, 2.55, H + 2.2, H + 4.1), fid);
            } else {
              LMK.put(matAluSilver, box(fP, 0, 0, H, 5.2, 0.36, 3.6), fid);
              LMK.put(matRusunBlue, cyl(...fP.P(-1.3, 0), H + 0.36, 1.65, 0.62, 0.62, 8), fid);
              LMK.put(matTaOrange,  cyl(...fP.P( 1.3, 0), H + 0.36, 1.65, 0.62, 0.62, 8), fid);
            }
          }
        }
      }
    });
  };
  buildRusunWing('w497066159', matRusunCoral, 21.0);
  buildRusunWing('w497066154', matRusunMint,  21.0);
  buildRusunWing('w497066157', matDistGold,   16.5);

  /* Southern Tanah Abang Hotels & Regional Bank (Hotel Nusantara, Shalva Hotel, Bank Maluku) */
  buildWholesaleCommercial('w155110269', { wallMat: matDistIvory, accentMat: matDistTimber, awnMat: matDistEmer,  roofMat: tileM, label: 'HOTEL NUSANTARA', sub: 'JL. KH MAS MANSYUR · TANAH ABANG', signBg: '#3a2b20' });
  buildWholesaleCommercial('w155106930', { wallMat: matWhiteClean,accentMat: matDistBcaBlu, awnMat: matDistGold,  roofMat: matDistSlate, label: 'BANK MALUKU MALUT', sub: 'CABANG JAKARTA', signBg: '#0f3c78' });

  /* ============================================================================
     ZONE 6: KEBON KACANG EAST — AGA KHAN AWARD MASJID SAID NAUM (1977)
     & KOMPLEKS PENDIDIKAN ISLAM SAID NAUM (ALL 5 WINGS + SPORTS COURT!)
     ============================================================================ */

  /* Masjid Said Naum (w492945014 — Iconic 3-Tiered Floating Javanese-Betawi Joglo Terracotta Roof + Brick Colonnade!) */
  addDet('w492945014', ({ fid, ring, cx, cz }) => {
    const a = dominantWallAngle(ring);
    const fM = frame(cx, cz, a);
    /* Warm paved stone sanctuary plinth + exposed terracotta-brick prayer hall with shaded wrap colonnade */
    LMK.put(stoneLM,      ext([offR(ring, 0.25)], -0.15, 0.95), fid);
    LMK.put(matDistBrick, ext([safeInset(ring, 2.50)], 0.95, 7.6), fid);
    LMK.put(w1SkyGlass,   ext([safeInset(ring, 2.0)], 2.2, 5.8), fid);
    LMK.put(matDistIvory, hollowParapet(ring, 6.8, 7.6, 0.20, 0.55), fid);
    /* Wrap-around colonnade piers supporting lower eave */
    const es = longestEdges(ring, 10);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      for (let s = 1.5; s <= e.l - 1.5; s += 4.2) {
        LMK.put(matDistIvory, box(e.fr, s, sOut * -0.45, 0.95, 0.52, 6.4, 0.52), fid);
      }
    }
    /* Signature 3-Tiered Floating Javanese-Betawi Tajug/Joglo Stepped Terracotta Clay-Tile Roof (Aga Khan Award!) */
    LMK.put(tileM,        hip(fM, -15.5, 15.5, -15.0, 15.0, 7.4, 11.4), fid);
    LMK.put(matDistIvory, box(fM, 0, 0, 10.6, 17.5, 1.35, 17.0), fid);
    LMK.put(w1SkyGlass,   box(fM, 0, 0, 10.8, 17.8, 0.85, 14.5), fid);
    LMK.put(tileM,        hip(fM, -10.8, 10.8, -10.5, 10.5, 11.8, 15.2), fid);
    LMK.put(matDistIvory, box(fM, 0, 0, 14.5, 9.6, 1.25, 9.4), fid);
    LMK.put(tileM,        hip(fM, -6.4, 6.4, -6.2, 6.2, 15.6, 19.6), fid);
    LMK.put(goldM,        cyl(cx, cz, 19.5, 1.85, 0.18, 0.06, 8), fid);
    /* Iconic slender warm-brick octagonal minaret at NE corner */
    const [mx, mz] = fM.P(13.5, -12.5);
    LMK.put(matDistBrick, cyl(mx, mz, -0.15, 18.5, 1.55, 1.35, 8), fid);
    LMK.put(matDistIvory, cyl(mx, mz, 17.6, 1.2, 1.65, 1.85, 8), fid);
    LMK.put(tileM,        cyl(mx, mz, 18.8, 3.2, 1.95, 0.12, 8), fid);
    LMK.put(goldM,        cyl(mx, mz, 21.9, 1.3, 0.11, 0.05, 6), fid);
  });

  /* All 5 Sekolah Islam Said Naum wings: cohesive FULL pitched terracotta roofs (ZERO pasted mini-caps!) */
  buildCivicOrSchool('w492944990', { wallMat: matDistIvory, accentMat: matDistEmer, label: 'TKIT SAID NAUM',  sub: 'YAYASAN SAID NAUM · KEBON KACANG', minH: 7.4 });
  buildCivicOrSchool('w492944991', { wallMat: matDistIvory, accentMat: matDistEmer, label: 'SMK ISLAM SAID NAUM', sub: 'KEBON KACANG · TANAH ABANG', minH: 9.2 });
  buildCivicOrSchool('w492944992', { wallMat: matDistIvory, accentMat: matDistEmer, label: 'SMPIT SAID NAUM', sub: 'KOMPLEKS PENDIDIKAN SAID NAUM', hasFlag: true, minH: 9.4 });
  buildCivicOrSchool('w492944993', { wallMat: matDistIvory, accentMat: matDistEmer, label: 'SDIT SAID NAUM',  sub: 'KEBON KACANG · TANAH ABANG', minH: 9.2 });
  buildCivicOrSchool('w492944994', { wallMat: matDistIvory, accentMat: matDistEmer, label: 'SMA ISLAM SAID NAUM', sub: 'KEBON KACANG · TANAH ABANG', minH: 9.4 });
  buildWholesaleCommercial('w497066199', { wallMat: matTaCream, accentMat: matDistEmer, awnMat: matDistEmer, roofMat: tileM, label: 'WISMA RAUDHAH', sub: 'KEBON KACANG · TANAH ABANG', signBg: '#165a3c' });

  /* ============================================================================
     ZONE 7: KEBON MELATI WEST — PASAR LONTAR ANNEX, KELURAHAN, SDN & 7 MOSQUES!
     ============================================================================ */

  /* Pasar Lontar Kebon Melati East Annex (w497582366 — ventilated double-gable Pasar Jaya market hall!) */
  addDet('w497582366', ({ fid, ring, cx, cz }) => {
    const H = 8.2;
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.7);
    LMK.put(stoneLM,       ext([offR(ring, 0.08)], -0.15, 0.55), fid);
    LMK.put(matTaCream,    ext([safeInset(ring, 0.75)], 0.55, H), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.25)], 1.4, 3.8), fid);
    LMK.put(matTaOrange,   hollowParapet(ring, H - 0.85, H + 0.15, 0.24, 0.44), fid);
    const es = longestEdges(ring, 10);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      LMK.put(spbuBlu, box(e.fr, e.l * 0.5, sOut * 1.15, 3.75, e.l - 1.2, 0.26, 2.2), fid);
    }
    if (rb && rb.L > 10 && rb.W > 10) {
      const fR = frame(rb.cx, rb.cz, rb.a);
      const gM = gable(fR, -rb.L * 0.48, rb.L * 0.48, rb.W * 0.48, H, H + 3.6, 0.4);
      LMK.put(matAluSilver, gM.roof, fid);
      LMK.put(matTaCream,   gM.ends, fid);
      LMK.put(matDarkCharc, box(fR, 0, 0, H + 3.4, rb.L * 0.76, 1.05, 3.2), fid);
      LMK.put(matAluSilver, box(fR, 0, 0, H + 4.4, rb.L * 0.80, 0.22, 3.8), fid);
    } else {
      LMK.put(matAluSilver, polyLimasan(ring, H, 2.8, 0.4, 5, 4), fid);
    }
  });

  buildCivicOrSchool('w492962101', { wallMat: matDistIvory, accentMat: matDistEmer, label: 'KELURAHAN KEBON MELATI', sub: 'KECAMATAN TANAH ABANG · DKI', hasFlag: true, minH: 10.5 });
  buildCivicOrSchool('w155102297', { wallMat: matDistIvory, accentMat: matDistBcaBlu, label: 'SDN KEBON MELATI 01·02·03', sub: 'DINAS PENDIDIKAN DKI JAKARTA', hasFlag: true, minH: 10.5 });
  buildWholesaleCommercial('w155110126', { wallMat: matDistSand, accentMat: matDistTimber, awnMat: matRusunCoral, roofMat: tileM, label: 'HOTEL CARAVAN', sub: 'KEBON MELATI · TANAH ABANG', signBg: '#5e2e24' });

  /* 7 Named Neighborhood Mosques across Tanah Abang (eliminates broken flat-roof/poking-cap mosques in Zone 7 Shot 5!) */
  buildNeighborhoodMosque('w155105679', 'Masjid Al-Barkah',             { domeMat: matDistEmer, hasLimasan: true });
  buildNeighborhoodMosque('w155105680', 'Masjid Al Ikhlash',            { domeMat: matDistTeal, hasLimasan: true });
  buildNeighborhoodMosque('w162539987', 'Masjid Jami\' An-Ni\'mah',     { domeMat: matDistEmer, hasLimasan: true });
  buildNeighborhoodMosque('w491571687', 'Masjid Al Mu\'awanah',         { domeMat: matDistGold, hasLimasan: false });
  buildNeighborhoodMosque('w491571544', 'Masjid Al-Falah',              { domeMat: matDistEmer, hasLimasan: true });
  buildNeighborhoodMosque('w155111933', 'Masjid Jami\' Quba',           { domeMat: matDistTeal, hasLimasan: true });
  buildNeighborhoodMosque('w492962189', 'Masjid Al Islamiyyah',         { domeMat: matDistEmer, hasLimasan: true });

  /* ============================================================================
     ZONE 8: JL. KH WAHID HASYIM & KAMPUNG BALI EAST — PMTA, BCA, DANAMON,
     JUNO HOTEL, HOTEL FOCUS, WISMA DAVINCI SABRINA & KAMPUNG BALI SCHOOLS!
     ============================================================================ */

  /* Pusat Mode Tanah Abang / PMTA (w491034907, 24 m — NE corner of Simpang Wahid Hasyim, visible in Shot 1!) */
  buildWholesaleCommercial('w491034907', {
    wallMat: matWhiteClean, accentMat: matRusunCoral, awnMat: matDistMandNv, roofMat: matDistSlate,
    label: 'PUSAT MODE TANAH ABANG', sub: 'PMTA · WAHID HASYIM', signBg: '#9a242c', signAccent: '#f0c640',
  });

  /* BCA KCU Tanah Abang (w155110262, 19 m — royal blue glass & crisp silver fins!) */
  addDet('w155110262', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(19.0, r.h || 19.0);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.9);
    LMK.put(matBlackMarble, ext([offR(ring, 0.08)], -0.15, 0.95), fid);
    LMK.put(w1SkyGlass,     ext([safeInset(ring, 0.55)], 0.9, 4.6), fid);
    LMK.put(matDistBcaBlu,  ext([safeInset(ring, 0.80)], 4.6, H - 0.6), fid);
    LMK.put(matDistDeck,    ext([safeInset(ring, 0.35)], H - 0.6, H), fid);
    for (let y = 4.6; y < H - 1.2; y += 3.6) {
      LMK.put(w1SkyGlass,   ext([safeInset(ring, 0.30)], y + 0.55, y + 2.45), fid);
      LMK.put(matAluSilver, hollowParapet(ring, y, y + 0.52, 0.22, 0.48), fid);
    }
    LMK.put(matDistBcaBlu, hollowParapet(ring, H - 1.8, H + 1.4, 0.22, 0.58), fid);
    const es = longestEdges(ring, 10);
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      LMK.put(matDistBcaBlu, box(e0.fr, e0.l * 0.5, sOut * 2.1, 4.4, 11.5, 0.52, 4.0), fid);
      const bSign = makeLabelSign('taBcaWahid', 'BANK BCA', 'KCU TANAH ABANG · WAHID HASYIM', '#0e4595', '#ffffff', '#e6b832', 768, 176);
      placeSignOnEdge(e0, cx, cz, H + 0.1, 13.5, 2.0, bSign, 0.85);
    }
    if (rb && rb.L > 8 && rb.W > 7) {
      const fR = frame(rb.cx, rb.cz, rb.a);
      LMK.put(matAluSilver, box(fR, 0, 0, H, rb.L * 0.46, 2.4, rb.W * 0.44), fid);
      putHvacCluster(fR, -rb.L * 0.22, rb.L * 0.22, rb.W * 0.30, H, fid);
    }
  });

  /* Bank Danamon (w491571552, 25 m — dark glass & warm Danamon amber-orange vertical fins!) */
  addDet('w491571552', ({ r, fid, ring, cx, cz }) => {
    const H = Math.max(25.0, r.h || 25.0);
    const a = dominantWallAngle(ring);
    const rb = roofRectLW(ring, 0.8);
    LMK.put(matBlackMarble, ext([offR(ring, 0.08)], -0.15, 1.0), fid);
    LMK.put(w1SkyGlass,     ext([safeInset(ring, 0.42)], 1.0, H - 0.6), fid);
    LMK.put(matDistDeck,    ext([safeInset(ring, 0.35)], H - 0.6, H), fid);
    for (let y = 4.4; y < H - 1.0; y += 3.5) {
      LMK.put(matTaOrange, hollowParapet(ring, y, y + 0.55, 0.20, 0.46), fid);
    }
    LMK.put(matDistGold,   hollowParapet(ring, H - 1.6, H + 1.5, 0.24, 0.55), fid);
    const es = longestEdges(ring, 8);
    if (es[0]) {
      const dSign = makeLabelSign('taDanamon', 'Bank Danamon', 'WAHID HASYIM · TANAH ABANG', '#c95c10', '#ffffff', '#f5c230', 640, 160);
      placeSignOnEdge(es[0], cx, cz, H + 0.1, Math.min(11.0, es[0].l * 0.82), 1.85, dSign, 0.85);
    }
    if (rb && rb.L > 6 && rb.W > 6) {
      LMK.put(matDarkCharc, box(frame(rb.cx, rb.cz, rb.a), 0, 0, H, rb.L * 0.52, 2.6, rb.W * 0.52), fid);
    }
  });

  /* Wahid Hasyim Boutique Hotels & Kampung Bali Schools */
  buildWholesaleCommercial('w155110265', { wallMat: matDistIvory, accentMat: matDistTimber, awnMat: matDarkCharc,  roofMat: matDistSlate, label: 'JUNO HOTEL', sub: 'TANAH ABANG · WAHID HASYIM', signBg: '#262320', signAccent: '#d9a452' });
  buildWholesaleCommercial('w495320568', { wallMat: matTaCream,   accentMat: matDistTeal,   awnMat: matDistTeal,   roofMat: matDistSlate, label: 'HOTEL FOCUS', sub: 'KEBON KACANG · TANAH ABANG', signBg: '#125458' });
  buildWholesaleCommercial('w497054909', { wallMat: matDistSand,  accentMat: matDistTimber, awnMat: matRusunCoral, roofMat: tileM, label: 'WISMA DAVINCI', sub: 'SABRINA RESIDENCE · KEBON KACANG', signBg: '#4c2c20' });
  buildWholesaleCommercial('w497054910', { wallMat: matDistIvory, accentMat: matDistTimber, awnMat: matDistEmer,   roofMat: tileM });
  buildCivicOrSchool('w491571531', { wallMat: matDistIvory, accentMat: matDistEmer, label: 'SEKOLAH KAMPUNG BALI', sub: 'KECAMATAN TANAH ABANG · DKI', hasFlag: true, minH: 10.5 });
  addDet('w491571527', b=>kampungBaliSchool(ctx,shared,b,matDistEmer));

  /* ============================================================================
     ZONE 9 & 10: TANAH ABANG I–III, RS BUDI KEMULIAAN, KALI CIDENG & FACHRUDIN NORTH
     (100% Unowned buildings — zero overlap with monas-park-bi.js or kebon-sirih-hotels.js!)
     ============================================================================ */

  /* 9A) RS Budi Kemuliaan Complex (4 wings: w497570470 24.5m main tower w/ MEP penthouse & helipad + w497570471/472/473) */
  const buildBudiKemuliaanWing = (id, H, isMain = false) => {
    addDet(id, ({ fid, ring, cx, cz }) => {
      const a = dominantWallAngle(ring);
      const rb = roofRectLW(ring, 0.8) || roofRectLW(ring, 0.35);
      LMK.put(stoneLM,       ext([offR(ring, 0.08)], -0.15, 0.9), fid);
      LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.52)], 0.85, 4.4), fid);
      LMK.put(matWhiteClean, ext([safeInset(ring, 0.78)], 4.4, H - 0.5), fid);
      LMK.put(matDistDeck,   ext([safeInset(ring, 0.30)], H - 0.5, H), fid);
      LMK.put(matDistTeal,   hollowParapet(ring, H - 1.5, H - 0.4, 0.24, 0.52), fid);
      LMK.put(matWhiteClean, hollowParapet(ring, H - 0.4, H + 1.2, 0.20, 0.56), fid);
      for (let y = 4.4; y < H - 1.6; y += 3.6) {
        LMK.put(w1SkyGlass,  ext([safeInset(ring, 0.28)], y + 0.65, y + 2.45), fid);
        LMK.put(matDistTeal, hollowParapet(ring, y, y + 0.44, 0.16, 0.42), fid);
      }
      const es = longestEdges(ring, 10);
      for (const e of es.slice(0, 4)) {
        const sOut = outSign(e, cx, cz);
        for (let s = 0; s <= e.l + 0.1; s += Math.max(5.2, e.l / 6)) {
          LMK.put(matWhiteClean, box(e.fr, Math.min(e.l, s), sOut * 0.20, -0.15, 0.52, H + 0.4, 0.52), fid);
        }
      }
      if (isMain && es[0]) {
        const e0 = es[0], sOut = outSign(e0, cx, cz);
        LMK.put(spbuRed,       box(e0.fr, e0.l * 0.45, sOut * 2.4, 4.4, 12.5, 0.58, 4.6), fid);
        LMK.put(matWhiteClean, box(e0.fr, e0.l * 0.45, sOut * 2.4, 4.95, 12.8, 0.22, 4.8), fid);
        for (const du of [-5.0, 5.0]) LMK.put(matWhiteClean, cyl(...e0.fr.P(e0.l * 0.45 + du, sOut * 4.2), -0.15, 4.6, 0.24, 0.24, 8), fid);
        const bkSign = makeLabelSign('taRsBk25', 'RS BUDI KEMULIAAN', 'EST. 1917 · JL. BUDI KEMULIAAN', '#0e6f68', '#ffffff', '#e6c24a', 896, 176);
        placeSignOnEdge(e0, cx, cz, H + 0.2, 18.0, 2.1, bkSign, 0.85);
      }
      if (rb && rb.L > 9 && rb.W > 7) {
        const fR = frame(rb.cx, rb.cz, rb.a);
        LMK.put(matWhiteClean, box(fR, -rb.L * 0.18, 0, H, rb.L * 0.34, 2.8, rb.W * 0.46), fid);
        LMK.put(matDistTeal,   box(fR, -rb.L * 0.18, 0, H + 2.8, rb.L * 0.36, 0.32, rb.W * 0.48), fid);
        if (isMain && rb.L > 18 && rb.W > 14) {
          /* Elevated hospital helipad deck on 24.5m main tower */
          LMK.put(matCoolGrey,   cyl(...fR.P(rb.L * 0.22, 0), H, 0.36, 6.4, 6.2, 20), fid);
          LMK.put(matDistMark,   cyl(...fR.P(rb.L * 0.22, 0), H + 0.36, 0.06, 5.4, 5.4, 20), fid);
          LMK.put(matDistDeck,   cyl(...fR.P(rb.L * 0.22, 0), H + 0.41, 0.05, 4.8, 4.8, 20), fid);
          LMK.put(matDistMark,   box(fR, rb.L * 0.22 - 1.35, 0, H + 0.46, 0.48, 0.06, 3.8), fid);
          LMK.put(matDistMark,   box(fR, rb.L * 0.22 + 1.35, 0, H + 0.46, 0.48, 0.06, 3.8), fid);
          LMK.put(matDistMark,   box(fR, rb.L * 0.22,        0, H + 0.46, 2.70, 0.06, 0.48), fid);
        } else {
          LMK.put(tileM, hip(fR, -rb.L * 0.38, rb.L * 0.38, -rb.W * 0.36, rb.W * 0.36, H + 0.1, H + 2.5), fid);
        }
        putHvacCluster(fR, -rb.L * 0.24, rb.L * 0.06, rb.W * 0.32, H, fid);
      } else if (!isMain) {
        LMK.put(tileM, polyLimasan(ring, H + 0.08, 2.6, 0.45, 5, 4), fid);
      }
    });
  };
  buildBudiKemuliaanWing('w497570470', 24.5, true);
  buildBudiKemuliaanWing('w497570471', 14.0, false);
  buildBudiKemuliaanWing('w497570472', 14.0, false);
  buildBudiKemuliaanWing('w497570473', 14.0, false);

  /* 9B) Tanah Abang Timur / Abdul Muis Heritage Civic Hall (w497570558 — replaces blocky terracotta cube in Shot B!) */
  addDet('w497570558', ({ fid, ring, cx, cz }) => {
    const H = 13.5;
    const a = dominantWallAngle(ring);
    const fH = frame(cx, cz, a);
    LMK.put(stoneLM,       ext([offR(ring, 0.16)], -0.15, 1.05), fid);
    LMK.put(matDistIvory,  ext([safeInset(ring, 0.92)], 1.05, H), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.42)], 2.2, 4.8), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.42)], 6.4, 9.2), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.42)], 10.4, 12.6), fid);
    for (const y of [5.2, 9.6, H - 0.5]) LMK.put(matDistSand, hollowParapet(ring, y, y + 0.58, 0.18, 0.52), fid);
    const es = longestEdges(ring, 10);
    for (const e of es.slice(0, 8)) {
      const sOut = outSign(e, cx, cz);
      const step = Math.max(4.8, e.l / Math.max(4, Math.round(e.l / 5.4)));
      for (let s = 0; s <= e.l + 0.1; s += step) {
        LMK.put(matWhiteClean, box(e.fr, Math.min(e.l, s), sOut * 0.24, -0.15, 0.58, H + 0.2, 0.62), fid);
      }
      LMK.put(matDistTimber, box(e.fr, e.l * 0.5, sOut * 0.85, 5.15, e.l - 1.2, 0.24, 1.55), fid);
    }
    /* Articulated two-tier Nusantara terracotta hipped roof + raised ventilated clerestory ridge monitor! */
    LMK.put(tileM,         polyLimasan(ring, H + 0.05, 5.2, 0.72, 6, 4), fid);
    LMK.put(matDistIvory,  box(fH, 0, 0, H + 4.3, 24.0, 1.65, 12.0), fid);
    LMK.put(w1SkyGlass,    box(fH, 0, 0, H + 4.5, 24.4, 0.95, 9.6), fid);
    LMK.put(tileM,         hip(fH, -13.2, 13.2, -7.2, 7.2, H + 5.9, H + 8.6), fid);
    LMK.put(matWhiteClean, box(fH, 0, 0, H + 8.55, 12.5, 0.26, 0.36), fid);
  });

  /* 9C) True Hollow-Courtyard Heritage Building r9117637 (strictly preserves open central courtyard void + landscaped inner garden!) */
  addDet('r9117637', ({ r, fid, ring, cx, cz }) => {
    const H = 10.5;
    const fullRings = r.r.map(pts2);
    const a = dominantWallAngle(ring);
    const fC = frame(cx, cz, a);
    LMK.put(stoneLM,       ext(fullRings, -0.15, 0.85), fid);
    LMK.put(matDistIvory,  ext(fullRings, 0.85, H), fid);
    LMK.put(matDistSlate,  hollowParapet(ring, H - 0.55, H + 0.85, 0.16, 0.48), fid);
    for (const y of [3.8, 7.2]) LMK.put(matDistSand, hollowParapet(ring, y, y + 0.45, 0.18, 0.42), fid);
    const es = longestEdges(ring, 12);
    for (const e of es.slice(0, 4)) {
      const sOut = outSign(e, cx, cz);
      const step = Math.max(4.6, e.l / Math.max(4, Math.round(e.l / 5.2)));
      for (let s = 0; s <= e.l + 0.1; s += step) {
        LMK.put(matWhiteClean, box(e.fr, Math.min(e.l, s), sOut * 0.22, -0.15, 0.48, H + 0.5, 0.52), fid);
      }
      /* Continuous pitched terracotta wing roofs capping ONLY the 4 solid perimeter wings, keeping inner courtyard 100% open air! */
      const eAng = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
      const [wx, wz] = e.fr.P(e.l * 0.5, -sOut * 4.4);
      const fW = frame(wx, wz, eAng);
      const gW = gable(fW, -e.l * 0.48, e.l * 0.48, 4.4, H + 0.15, H + 2.75, 0.35);
      LMK.put(tileM,        gW.roof, fid);
      LMK.put(matDistIvory, gW.ends, fid);
    }
    /* Landscaped inner courtyard garden strictly inside the open courtyard hole! */
    LMK.put(stoneLM,    box(fC, 0, 0, -0.15, 11.5, 0.32, 16.5), fid);
    LMK.put(matCemLawn, box(fC, 0, 0,  0.18,  8.8, 0.10, 13.2), fid);
    LMK.put(matLeafD,   box(fC, 0, -3.5, 0.28, 4.2, 0.48, 3.6), fid);
    LMK.put(matLeafL,   box(fC, 0,  3.5, 0.28, 4.2, 0.48, 3.6), fid);
  });

  /* 9D) Surrounding Tanah Abang Timur / Abdul Muis / Petojo Selatan Civic, Bank & Mosque Buildings (Shot B) */
  buildCivicOrSchool('w497570556', { wallMat: matDistIvory, accentMat: matDistEmer, label: 'SEKOLAH TANAH ABANG TIMUR', sub: 'GAMBIR · JAKARTA PUSAT', minH: 9.2 });
  buildCivicOrSchool('w155110863', { wallMat: matDistIvory, accentMat: matDistBcaBlu, label: 'SDN PETOJO SELATAN 01', sub: 'DINAS PENDIDIKAN DKI JAKARTA', hasFlag: true, minH: 10.5 });
  buildCivicOrSchool('w155110865', { wallMat: matDistSand,  accentMat: matDistEmer, label: 'SMP NEGERI 94 JAKARTA', sub: 'PETOJO SELATAN · GAMBIR', hasFlag: true, minH: 10.5 });
  addDet('w497048607', b=>hatiSuciWing(ctx,shared,b,matDistEmer));
  buildWholesaleCommercial('w497570567', { wallMat: matWhiteClean, accentMat: matDistMandNv, awnMat: matDistMandNv, roofMat: matDistSlate, label: 'GEDUNG PERBANKAN ABDUL MUIS', sub: 'TANAH ABANG TIMUR · JAKARTA PUSAT', signBg: '#0b2e5e' });
  buildWholesaleCommercial('w655652497', { wallMat: matDistIvory,  accentMat: matDistSlate,  awnMat: matDistTeal,   roofMat: tileM });
  buildWholesaleCommercial('w497570559', { wallMat: matTaCream,    accentMat: matRusunCoral, awnMat: matRusunCoral, roofMat: tileM });
  buildWholesaleCommercial('w497570560', { wallMat: matDistSand,   accentMat: matDistSlate,  awnMat: matDistEmer,   roofMat: tileM });
  buildWholesaleCommercial('w497570563', { wallMat: matDistIvory,  accentMat: matDistTeal,   awnMat: matDistTeal,   roofMat: matDistSlate });
  buildWholesaleCommercial('w497570483', { wallMat: matWhiteClean, accentMat: matDistBcaBlu, awnMat: matDistBcaBlu, roofMat: matDistSlate });
  addDet('w155111946', b=>wismaSakura(ctx,shared,b));
  addDet('w497097016', b=>hatiSuciWing(ctx,shared,b));
  addDet('w497097017', b=>hatiSuciWing(ctx,shared,b));
  buildNeighborhoodMosque('w155115578', 'Masjid Ar-Rahmah', { domeMat: matDistEmer, hasLimasan: true });

  /* 9E) Tanah Abang II–III & Fachrudin North Commercial, Church, Hotel & School Cluster (Shots A & C!) */
  const west = createFachrudinWest(ctx, {
    ivory: matDistIvory, sand: matDistSand, slate: matDistSlate, stone: stoneLM, glass: w1SkyGlass,
    brick: matDistBrick, dark: matDarkCharc, metal: matAluSilver, white: matWhiteClean,
    teal: matDistTeal, deck: matDistDeck, timber: matDistTimber, line: matDistMark, soil: matLeafD,
    red: spbuRed, orange: matTaOrange, blue: spbuBlu, yellow: spbuYel, mint: matRusunMint, green: matDistEmer,
  });
  addDet('w491544393', west.amaris);
  addDet('w491544394', west.westOfAmaris);
  addDet('w121706065', west.sinarOffice);
  addDet('w497098768', west.alleyEast);
  addDet('w497098769', west.alleyMid);
  addDet('w497098770', west.alleyWest);
  addDet('w497098771', west.southEnd);
  addDet('w121706056', west.eastOfAmaris);
  addDet('w506860885', west.curve);
  addDet('w491571549', west.church);
  addDet('w313773340', west.canalCorner);
  addDet('w491544396', west.oasis);
  addDet('w491544402', west.jatiCourt);
  addDet('w491544384', west.rearCourt);
  addDet('w491544385', west.tugu);
  addDet('w497101162', west.jatibaruEast);
  addDet('w501879830', west.jatibaruMid);
  addDet('w501879854', west.pharmacy);
  addDet('w497101056', west.jatibaruWest);
  addDet('w491544387', west.narrow);
  buildWholesaleCommercial('w491544399', { wallMat: matTaCream,    accentMat: matDistTimber, awnMat: matDistTimber, roofMat: tileM, label: 'HOTEL JATI', sub: 'TANAH ABANG III · JAKARTA', signBg: '#3c261c' });
  buildNeighborhoodMosque('w491571542', 'Masjid Hasbiyallah', { domeMat: matDistEmer, hasLimasan: true });
  buildCivicOrSchool('w491571528', { wallMat: matDistIvory, accentMat: matDistBcaBlu, label: 'SDN KAMPUNG BALI 01', sub: 'DINAS PENDIDIKAN DKI JAKARTA', hasFlag: true, minH: 9.0 });
  /* Shot C Fachrudin West & Tanah Rendah commercial blocks (replacing bare sheds & low-detail boxes!) */
  buildWholesaleCommercial('w501956157', { wallMat: matDistSand,   accentMat: matRusunCoral, awnMat: matRusunCoral, roofMat: tileM });
  buildWholesaleCommercial('w497048832', { wallMat: matTaCream,    accentMat: matDistTeal,   awnMat: matDistEmer,   roofMat: tileM });
  buildCivicOrSchool('w497048871', { wallMat: matDistIvory, accentMat: matDistEmer, minH: 7.4 });
  buildCivicOrSchool('w491571765', { wallMat: matDistSand,  accentMat: matDistEmer, label: 'BALAI RW 05 KAMPUNG BALI', sub: 'TANAH ABANG · JAKARTA PUSAT', hasFlag: true, minH: 6.8 });

  /* ============================================================================
     ZONE 11: FULL SHOT 2 & SHOT 3 & NORTH TANAH ABANG I–III ARCHITECTURAL SWEEP
     (Gedung Sarana Jaya 56m, Pompa Kali Cideng, Shot 3 Twin Halls & Commercial Blocks,
      RS Budi Kemuliaan North Heritage Cluster & Cideng Timur — 47 new bespoke IDs!)
     ============================================================================ */

  /* 11A) Gedung Sarana Jaya (w497547356, 56 m — flagship 15-story Tanah Abang Timur / Budi Kemuliaan tower!) */
  addDet('w497547356', ({ r, fid, ring, cx, cz }) => {
    const POD = 11.5, H = Math.max(56.0, r.h || 56.0);
    const a = dominantWallAngle(ring);
    const fTop = frame(cx, cz, a);
    LMK.put(matBlackMarble, ext([offR(ring, 0.10)], -0.15, 1.4), fid);
    LMK.put(w1SkyGlass,     ext([safeInset(ring, 0.58)], 1.3, POD - 0.6), fid);
    LMK.put(matAluSilver,   hollowParapet(ring, POD - 0.8, POD + 0.8, 0.22, 0.66), fid);
    LMK.put(w1SkyGlass,     ext([safeInset(ring, 0.52)], POD + 0.6, H - 0.8), fid);
    LMK.put(matDistDeck,    ext([safeInset(ring, 0.38)], H - 0.9, H), fid);
    for (let y = POD + 3.8; y < H - 2.4; y += 3.8) LMK.put(matAluSilver, hollowParapet(ring, y, y + 0.56, 0.16, 0.52), fid);
    LMK.put(matDistMandNv,  hollowParapet(ring, H - 2.6, H + 2.2, 0.24, 0.72), fid);
    LMK.put(matDistGold,    hollowParapet(ring, H + 1.8, H + 2.45, 0.28, 0.64), fid);
    const es = longestEdges(ring, 14);
    for (const e of es.slice(0, 6)) {
      const sOut = outSign(e, cx, cz);
      for (let s = 3.2; s < e.l - 2.2; s += 4.8) {
        LMK.put(matAluSilver, box(e.fr, s, sOut * 0.22, -0.15, 0.34, H + 1.4, 0.54), fid);
      }
    }
    if (es[0]) {
      const e0 = es[0], sOut = outSign(e0, cx, cz);
      LMK.put(matDistMandNv, box(e0.fr, e0.l * 0.5, sOut * 2.8, 5.2, 18.0, 0.60, 5.4), fid);
      LMK.put(matDistGold,   box(e0.fr, e0.l * 0.5, sOut * 5.4, 5.38, 18.4, 0.26, 0.36), fid);
      for (const du of [-7.2, 0, 7.2]) LMK.put(matAluSilver, cyl(...e0.fr.P(e0.l * 0.5 + du, sOut * 4.8), -0.15, 5.4, 0.32, 0.32, 8), fid);
      const sjSign = makeLabelSign('taSaranaJaya', 'GEDUNG SARANA JAYA', 'JL. BUDI KEMULIAAN · JAKARTA PUSAT', '#0b2e5e', '#ffffff', '#e6b62e', 896, 176);
      placeSignOnEdge(e0, cx, cz, H + 0.4, 22.0, 2.4, sjSign, 0.92);
    }
    /* Articulated Fifth-Facade Mechanical Penthouse + Glazed Sky-Atrium + Dual Chiller Yards + Comms Mast */
    LMK.put(matDistSlate,  box(fTop, -8.0, 0, H, 26.0, 4.4, 16.0), fid);
    LMK.put(w1SkyGlass,    box(fTop, -8.0, 0, H + 1.2, 26.5, 1.8, 11.4), fid);
    LMK.put(matAluSilver,  box(fTop, -8.0, 0, H + 4.35, 27.6, 0.38, 17.2), fid);
    LMK.put(matWhiteClean, box(fTop, 16.0, 0, H, 12.5, 3.0, 12.5), fid);
    LMK.put(matDistMandNv, box(fTop, 16.0, 0, H + 2.95, 13.0, 0.32, 13.0), fid);
    LMK.put(matAluSilver,  cyl(...fTop.P(-18.0, -6.5), H + 4.4, 10.5, 0.18, 0.07, 6), fid);
    putHvacCluster(fTop, -14, 12,  13.5, H, fid);
    putHvacCluster(fTop, -14, 12, -13.5, H, fid);
  });

  /* 11B) Civic Office Tower beside Sarana Jaya (w499205079, 24.5 m) & Rumah Pompa Suku Dinas Tata Air Jakpus (w497570479) */
  buildWholesaleCommercial('w499205079', { wallMat: matDistIvory, accentMat: matDistEmer, awnMat: matDistEmer, roofMat: tileM, label: 'KANTOR LAYANAN JAKPUS', sub: 'BUDI KEMULIAAN · TANAH ABANG', signBg: '#165a3c' });
  addDet('w497570479', ({ fid, ring, cx, cz }) => {
    const H = 5.4;
    const a = dominantWallAngle(ring);
    const fP = frame(cx, cz, a);
    LMK.put(matAndesite,  ext([offR(ring, 0.15)], -0.15, 0.65), fid);
    LMK.put(matDistBcaBlu,ext([ring], 0.65, H), fid);
    LMK.put(matWhiteClean,hollowParapet(ring, 3.8, 4.6, 0.16, 0.32), fid);
    LMK.put(matAluSilver, polyLimasan(ring, H, 1.8, 0.35, 4, 4), fid);
    /* Twin steel diesel-pump exhaust stacks for Dinas SDA flood control */
    LMK.put(matDarkCharc, cyl(...fP.P(-1.0, 0), H, 3.8, 0.24, 0.20, 8), fid);
    LMK.put(matDarkCharc, cyl(...fP.P( 1.0, 0), H, 3.4, 0.24, 0.20, 8), fid);
  });

  /* 11C) North Budi Kemuliaan / Petojo Selatan Civic & Commercial Cluster */
  buildCivicOrSchool('w497570464', { wallMat: matDistIvory, accentMat: matDistEmer, minH: 9.2 });
  buildCivicOrSchool('w497570465', { wallMat: matDistSand,  accentMat: matDistTeal, minH: 8.6 });
  buildCivicOrSchool('w497570467', { wallMat: matDistIvory, accentMat: matDistEmer, minH: 8.8 });
  buildCivicOrSchool('w497570468', { wallMat: matDistSand,  accentMat: matDistBcaBlu, minH: 8.8 });
  buildWholesaleCommercial('w497570463', { wallMat: matTaCream,    accentMat: matDistSlate,  awnMat: matDistEmer,   roofMat: tileM });
  buildWholesaleCommercial('w497570466', { wallMat: matWhiteClean, accentMat: matDistBcaBlu, awnMat: matDistBcaBlu, roofMat: matDistSlate });
  buildWholesaleCommercial('w497570573', { wallMat: matDistSand,   accentMat: matRusunCoral, awnMat: matRusunCoral, roofMat: tileM });
  buildWholesaleCommercial('w497547360', { wallMat: matTaCream,    accentMat: matDistMandNv, awnMat: matDistMandNv, roofMat: matDistSlate });
  buildWholesaleCommercial('w497101087', { wallMat: matDistIvory,  accentMat: matDistTeal,   awnMat: matDistTeal,   roofMat: tileM });
  buildWholesaleCommercial('w153748597', { wallMat: matDistSand,   accentMat: matRusunCoral, awnMat: matTaOrange,   roofMat: tileM, label: 'SENTRA KULINER TANAH ABANG I', sub: 'RUMAH MAKAN & KANTIN PERKANTORAN', signBg: '#8c2d23' });
  buildWholesaleCommercial('w497547367', { wallMat: matDistIvory,  accentMat: matDistSlate,  awnMat: matDistEmer,   roofMat: tileM });
  buildWholesaleCommercial('w497547377', { wallMat: matTaCream,    accentMat: matDistTimber, awnMat: matDistTimber, roofMat: tileM });
  buildWholesaleCommercial('w497547380', { wallMat: matDistSand,   accentMat: matDistTeal,   awnMat: matDistTeal,   roofMat: matDistSlate });
  buildCivicOrSchool('w497547387', { wallMat: matDistIvory, accentMat: matDistEmer, minH: 7.4 });
  buildCivicOrSchool('w497547392', { wallMat: matDistSand,  accentMat: matDistBcaBlu, minH: 7.4 });
  buildCivicOrSchool('w497547399', { wallMat: matDistIvory, accentMat: matDistEmer, minH: 7.4 });
  buildNeighborhoodMosque('w155115587', 'Mushola Syuhada', { domeMat: matDistTeal, hasLimasan: true });
  buildNeighborhoodMosque('w155115577', 'Masjid An Nur',   { domeMat: matDistEmer, hasLimasan: true });

  /* 11D) Shot 3 Twin Rectangular Halls (w497101132 & w497101121) + All 17 Shot 3 Tanah Abang II–III Commercial & Cideng Blocks! */
  buildCivicOrSchool('w497101132', { wallMat: matDistIvory, accentMat: matDistBcaBlu, label: 'GEDUNG KOPERASI TANAH ABANG II', sub: 'PETOJO SELATAN · JAKARTA PUSAT', minH: 10.5 });
  buildCivicOrSchool('w497101121', { wallMat: matTaCream,   accentMat: matDistEmer,   minH: 10.5 });
  buildWholesaleCommercial('w491544395', { wallMat: matWhiteClean, accentMat: matDistBcaBlu, awnMat: matDistBcaBlu, roofMat: matDistSlate });
  buildCivicOrSchool('w497098801', { wallMat: matDistIvory, accentMat: matDistEmer, minH: 8.4 });
  buildWholesaleCommercial('w497105273', { wallMat: matDistSand,   accentMat: matDistTimber, awnMat: matDistEmer,   roofMat: tileM });
  buildWholesaleCommercial('w493653129', { wallMat: matTaCream,    accentMat: matRusunCoral, awnMat: matRusunCoral, roofMat: tileM });
  buildWholesaleCommercial('w493653128', { wallMat: matWhiteClean, accentMat: matDistSlate,  awnMat: matDistBcaBlu, roofMat: matDistSlate });
  buildWholesaleCommercial('w493653127', { wallMat: matDistIvory,  accentMat: matDistTeal,   awnMat: matDistTeal,   roofMat: tileM });
  buildCivicOrSchool('w491544374', { wallMat: matDistIvory, accentMat: matDistEmer, minH: 8.2 });
  buildCivicOrSchool('w497105267', { wallMat: matDistSand,  accentMat: matDistBcaBlu, minH: 8.0 });
  buildWholesaleCommercial('w493653125', { wallMat: matWhiteClean, accentMat: matDistMandNv, awnMat: matDistBcaBlu, roofMat: matDistSlate });
  buildWholesaleCommercial('w493653161', { wallMat: matTaCream,    accentMat: matDistTeal,   awnMat: matDistTeal,   roofMat: matDistSlate });
  buildWholesaleCommercial('w493652998', { wallMat: matDistSand,   accentMat: matRusunCoral, awnMat: matRusunCoral, roofMat: tileM });
  buildWholesaleCommercial('w497101221', { wallMat: matDistIvory,  accentMat: matDistSlate,  awnMat: matDistEmer,   roofMat: tileM });
  buildWholesaleCommercial('w497101032', { wallMat: matTaCream,    accentMat: matDistTimber, awnMat: matTaOrange,   roofMat: tileM });
  buildCivicOrSchool('w497064960', { wallMat: matDistIvory, accentMat: matDistEmer, minH: 8.4 });

  /* ============================================================================
     COMPLIMENTARY ENVIRONMENTAL ARCHITECTURE, PLAZAS, COURTS & BOULEVARD GREENING
     (Mathematically pre-verified roadDist >= 1.5 m & bldgDist >= 3.0 m across ALL 8 Zones!)
     ============================================================================ */
  {
    /* Helper: Landscaped Granite Planter Bed with layered tropical shrubs + curb coping */
    const putPlanterBed = (cx, cz, yaw, L, W) => {
      const fp = frame(cx, cz, yaw);
      LMK.put(stoneLM,    box(fp, 0, 0, -0.15, L + 0.4, 0.56, W + 0.4), -1);
      LMK.put(matCemLawn, box(fp, 0, 0,  0.38, L, 0.14, W), -1);
      LMK.put(matLeafD,   box(fp, 0, 0,  0.50, Math.max(0.8, L - 0.5), 0.36, Math.max(0.6, W - 0.4)), -1);
      LMK.put(matLeafL,   box(fp, 0, 0,  0.76, Math.max(0.6, L - 1.2), 0.24, Math.max(0.4, W - 0.8)), -1);
    };
    const putBenchAndBin = (cx, cz, yaw) => {
      const fb = frame(cx, cz, yaw);
      LMK.put(matDarkCharc, box(fb, -0.65, 0, 0.18, 0.12, 0.42, 0.48), -1);
      LMK.put(matDarkCharc, box(fb,  0.65, 0, 0.18, 0.12, 0.42, 0.48), -1);
      LMK.put(woodLM,       box(fb, 0, 0, 0.52, 1.75, 0.10, 0.52), -1);
      LMK.put(woodLM,       box(fb, 0, -0.22, 0.72, 1.75, 0.34, 0.08), -1);
      LMK.put(matDistEmer,  cyl(...fb.P(1.35, 0), 0.18, 0.72, 0.20, 0.22, 8), -1);
    };

    /* 1) ZONE 6 — Said Naum Schoolyard Basketball/Futsal Court & Ceremonial Flagpole Plaza ([-1212, 882], replaces huge bare SW grass!) */
    {
      const fCt = frame(-1214.0, 882.0, -0.04);
      LMK.put(stoneLM,       box(fCt, 0, 0, -0.15, 29.0, 0.36, 17.5), -1);
      LMK.put(matCourtGreen, box(fCt, 0, 0,  0.20, 26.8, 0.06, 15.6), -1);
      LMK.put(matCourtBlue,  box(fCt, 0, 0,  0.24, 22.8, 0.05, 12.6), -1);
      /* Crisp court boundary, center line & half-court circle */
      LMK.put(matDistMark, box(fCt, 0, -6.2, 0.28, 22.6, 0.04, 0.14), -1);
      LMK.put(matDistMark, box(fCt, 0,  6.2, 0.28, 22.6, 0.04, 0.14), -1);
      LMK.put(matDistMark, box(fCt, -11.2, 0, 0.28, 0.14, 0.04, 12.5), -1);
      LMK.put(matDistMark, box(fCt,  11.2, 0, 0.28, 0.14, 0.04, 12.5), -1);
      LMK.put(matDistMark, box(fCt, 0, 0, 0.28, 0.14, 0.04, 12.5), -1);
      /* Twin basketball hoop stanchions */
      for (const sd of [-1, 1]) {
        const [hx, hz] = fCt.P(sd * 11.8, 0);
        LMK.put(matDarkCharc,  cyl(hx, hz, 0.20, 3.3, 0.10, 0.12, 6), -1);
        LMK.put(matWhiteClean, box(fCt, sd * 11.0, 0, 2.85, 0.10, 1.05, 1.65), -1);
        LMK.put(matTaOrange,   box(fCt, sd * 10.6, 0, 2.95, 0.52, 0.08, 0.52), -1);
      }
      putBenchAndBin(...fCt.P(-6.0, -8.2), -0.04);
      putBenchAndBin(...fCt.P( 6.0, -8.2), -0.04);
      putFlagpole(...fCt.P(-13.2, -7.2), 0.22, 9.5, -1);
    }

    /* 2) ZONE 5 — RSUD Tanah Abang Arrival Forecourt & Ambulance Bay ([-1412, 835]) + Mas Mansyur Central Median Planters! */
    {
      const fRs = frame(-1412.5, 835.0, -0.18);
      LMK.put(stoneLM,       box(fRs, 0, 0, -0.15, 13.5, 0.38, 9.2), -1);
      LMK.put(matCoolGrey,   box(fRs, 0, 0,  0.22, 12.6, 0.06, 8.2), -1);
      /* Parked DKI White-Red Ambulance inside RSUD drop-off bay */
      const fAmb = frame(-1414.5, 834.0, -0.18);
      LMK.put(matWhiteClean, box(fAmb, 0, 0, 0.42, 4.9, 1.95, 1.88), -1);
      LMK.put(spbuRed,       box(fAmb, 0, 0, 1.05, 4.96, 0.28, 1.92), -1);
      LMK.put(w1SkyGlass,    box(fAmb, 1.65, 0, 1.45, 0.85, 0.62, 1.82), -1);
      LMK.put(spbuRed,       box(fAmb, 1.35, 0, 2.38, 0.45, 0.18, 1.15), -1);
      putPlanterBed(-1407.5, 837.5, -0.18, 4.2, 1.6);
      putBenchAndBin(-1409.0, 831.5, -0.18);

      /* Continuous landscaped granite median planter beds along Jl. KH Mas Mansyur South (z = 755..970, clear of crosswalk z=808!) */
      const MED_PLANTERS = [
        [-1372.0, 765.0, 1.75, 12.0, 1.35],
        [-1376.0, 787.0, 1.75, 10.5, 1.35],
        [-1386.0, 832.0, 1.75, 12.5, 1.35],
        [-1390.5, 854.0, 1.75, 12.5, 1.35],
        [-1395.0, 876.0, 1.75, 11.5, 1.35],
        [-1412.0, 964.0, 1.75, 11.0, 1.35],
      ];
      for (const [mx, mz, yaw, l, w] of MED_PLANTERS) putPlanterBed(mx, mz, yaw, l, w);
      /* Sidewalk benches & bins along Mas Mansyur South + Rusun Kebon Kacang east-curb landscaped planters (replaces suppressed triangular gap!) */
      putBenchAndBin(-1402.0, 830.0, 1.75);
      putBenchAndBin(-1368.5, 832.0, -1.38);
      putBenchAndBin(-1418.0, 902.0, 1.75);
      putBenchAndBin(-1387.5, 922.0, -1.38);
      putPlanterBed(-1377.0, 876.0, 1.75, 8.2, 1.5);
      putPlanterBed(-1382.5, 892.0, 1.75, 7.2, 1.5);
    }

    /* 2B) ZONE 6 — Said Naum SW Community Promenade ([-1172, 875], connects Sports Court to Masjid Said Naum!) */
    {
      const fSnW = frame(-1172.0, 875.0, -0.04);
      LMK.put(stoneLM,     box(fSnW, 0, 0, -0.15, 36.0, 0.34, 6.2), -1);
      LMK.put(matCoolGrey, box(fSnW, 0, 0,  0.19, 34.8, 0.06, 5.2), -1);
      putPlanterBed(...fSnW.P(-10.0, 2.0), -0.04, 6.4, 1.5);
      putPlanterBed(...fSnW.P( 10.0, 2.0), -0.04, 6.4, 1.5);
      putBenchAndBin(...fSnW.P(0, -1.6), -0.04);
    }

    /* 3) ZONE 1 & 2 — Blok A East Promenade ([-1347, 424]) & Fachrudin North Pocket Park ([-1315, 92]!) */
    {
      const fBa = frame(-1347.5, 422.0, Math.PI * 0.5 - 0.12);
      LMK.put(stoneLM,     box(fBa, 0, 0, -0.15, 24.0, 0.38, 6.2), -1);
      LMK.put(matCoolGrey, box(fBa, 0, 0,  0.22, 22.8, 0.06, 5.2), -1);
      putPlanterBed(...fBa.P(-7.0, 0), Math.PI * 0.5 - 0.12, 4.8, 1.8);
      putPlanterBed(...fBa.P( 7.0, 0), Math.PI * 0.5 - 0.12, 4.8, 1.8);
      putBenchAndBin(...fBa.P(0, -1.2), Math.PI * 0.5 - 0.12);

      /* Menara Tekno / Bank Mandiri landscaped corner pocket garden (replaces empty green lawn in Zone 2 Shot 1!) */
      const fFn = frame(-1315.0, 92.0, 0.12);
      LMK.put(stoneLM,     box(fFn, 0, 0, -0.15, 12.0, 0.36, 9.0), -1);
      LMK.put(matCemLawn,  box(fFn, 0, 0,  0.20, 10.6, 0.10, 7.6), -1);
      LMK.put(matCoolGrey, box(fFn, 0, 0,  0.26, 11.4, 0.08, 2.2), -1);
      putPlanterBed(...fFn.P(0, -2.5), 0.12, 6.2, 1.6);
      putBenchAndBin(...fFn.P(-2.2, 2.2), 0.12);
    }

    /* 4) ZONE 8 — Jl. KH Wahid Hasyim Commercial Promenade Planters & Seating (in front of Ramayana, PMTA, BCA, Juno!) */
    for (const [wx, wz] of [[-1260, 376], [-1220, 376], [-1170, 376], [-1130, 404], [-1190, 404], [-1260, 404]]) {
      putPlanterBed(wx, wz, 0.04, 3.6, 1.25);
    }
    putBenchAndBin(-1150, 404, 0.04);
    putBenchAndBin(-1240, 404, 0.04);

    /* 5) ZONE 3 — Jatibaru Wholesale Loading Pocket ([-1744, 348], polishes dead-end lawn in Zone 3 Shot 2!) */
    {
      const fJb = frame(-1745.0, 348.0, 0.06);
      LMK.put(stoneLM,     box(fJb, 0, 0, -0.15, 9.5, 0.36, 14.5), -1);
      LMK.put(matCoolGrey, box(fJb, 0, 0,  0.22, 8.6, 0.06, 13.4), -1);
      for (const du of [-2.8, 0, 2.8]) LMK.put(spbuYel, cyl(...fJb.P(du, -6.2), 0.22, 0.72, 0.09, 0.09, 6), -1);
      /* Stacked textile pallets inside tidy loading bay */
      LMK.put(woodLM,        box(fJb, -2.0, 2.5, 0.28, 2.2, 0.16, 1.5), -1);
      LMK.put(matWhiteClean, box(fJb, -2.0, 2.5, 0.44, 1.9, 0.85, 1.2), -1);
      LMK.put(woodLM,        box(fJb,  1.8, 3.2, 0.28, 2.0, 0.16, 1.4), -1);
      LMK.put(matRusunBlue,  box(fJb,  1.8, 3.2, 0.44, 1.7, 0.75, 1.1), -1);
      putPlanterBed(...fJb.P(0, -4.4), 0.06, 5.2, 1.4);
    }

    /* 5B) ZONE 9 & 10 — TANAH ABANG I–III ENVIRONMENTAL ARCHITECTURE:
           RPTRA Hati Suci, RS Budi Kemuliaan Ambulance Court, Fachrudin / Sinarmas Plazas,
           Kali Cideng West Community Park, & Fachrudin West Commercial Pocket Courts! */
    {
      /* Helper: Shaded Tropical Timber Gazebo / Pergola Pavilion */
      const putPergola = (cx, cz, yaw, L, W) => {
        const fp = frame(cx, cz, yaw);
        LMK.put(stoneLM,      box(fp, 0, 0, -0.15, L + 1.4, 0.36, W + 1.4), -1);
        LMK.put(matCoolGrey,  box(fp, 0, 0,  0.20, L + 0.4, 0.06, W + 0.4), -1);
        for (const su of [-L * 0.44, L * 0.44]) {
          for (const sv of [-W * 0.44, W * 0.44]) LMK.put(matDarkCharc, cyl(...fp.P(su, sv), 0.18, 2.95, 0.12, 0.13, 6), -1);
        }
        LMK.put(woodLM, box(fp, 0, 0, 3.05, L + 0.8, 0.20, W + 0.8), -1);
        LMK.put(tileM,  hip(fp, -L * 0.56, L * 0.56, -W * 0.56, W * 0.56, 3.20, 4.55), -1);
      };

      hatiSuciPark(ctx,shared,matDistEmer);

      /* (ii) RS Budi Kemuliaan Arrival Forecourt & Ambulance Bay ([-1052, -312] — verified rd=6.7, bd=10.9, wd=31.2!) */
      const fBk = frame(-1052.0, -312.0, 0.22);
      LMK.put(stoneLM,       box(fBk, 0, 0, -0.15, 14.5, 0.36, 11.0), -1);
      LMK.put(matCoolGrey,   box(fBk, 0, 0,  0.20, 13.4, 0.06,  9.8), -1);
      const fBkAmb = frame(-1054.0, -311.5, 0.22);
      LMK.put(matWhiteClean, box(fBkAmb, 0, 0, 0.40, 4.9, 1.95, 1.88), -1);
      LMK.put(spbuRed,       box(fBkAmb, 0, 0, 1.04, 4.96, 0.28, 1.92), -1);
      LMK.put(w1SkyGlass,    box(fBkAmb, 1.65, 0, 1.44, 0.85, 0.62, 1.82), -1);
      LMK.put(spbuRed,       box(fBkAmb, 1.35, 0, 2.36, 0.45, 0.18, 1.15), -1);
      putPlanterBed(...fBk.P(4.2, 2.6), 0.22, 4.6, 1.8);
      putBenchAndBin(...fBk.P(4.0, -2.8), 0.22);

      /* (iii) Tanah Abang Timur / Kali Cideng West Community Park & Circular Plaza ([-1188, -318] & [-1220, -334] & [-1068, -286]!) */
      const fCid = frame(-1188.0, -318.0, 0.14);
      LMK.put(stoneLM,     box(fCid, 0, 0, -0.15, 36.0, 0.34, 24.0), -1);
      LMK.put(matCemLawn,  box(fCid, 0, 0,  0.19, 34.2, 0.08, 22.2), -1);
      LMK.put(matCoolGrey, box(fCid, 0, 0,  0.24, 35.0, 0.06,  3.2), -1);
      LMK.put(matCoolGrey, box(fCid, 0, 0,  0.24,  3.2, 0.06, 23.0), -1);
      LMK.put(stoneLM,     cyl(-1188.0, -318.0, 0.20, 0.16, 6.5, 6.2, 20), -1);
      putPergola(-1188.0, -318.0, 0.14, 5.8, 5.8);
      putPlanterBed(...fCid.P(-10.5, -6.2), 0.14, 7.6, 2.4);
      putPlanterBed(...fCid.P( 10.5,  6.2), 0.14, 7.6, 2.4);
      putBenchAndBin(...fCid.P(-9.5,  5.5), 0.14);
      putBenchAndBin(...fCid.P( 9.5, -5.5), 0.14);
      putBenchAndBin(-1068.0, -286.0, 0.18);
      putPlanterBed(-1068.0, -281.5, 0.18, 6.8, 1.8);

      /* (iv) Shot A — Bank Sinarmas / Midpoint / Ibis Landscaped Arrival Plazas ([-1310, -18], [-1332, -126], [-1366, 76]!) */
      for (const [px, pz, yaw, pL, pW] of [
        [-1310.0,  -18.0, 0.10, 10.5, 6.5],
        [-1332.0, -126.0, 0.06, 16.5, 11.5],
        [-1366.0,   76.0, 0.12, 13.5, 8.5],
      ]) {
        const fp = frame(px, pz, yaw);
        LMK.put(stoneLM,     box(fp, 0, 0, -0.15, pL, 0.34, pW), -1);
        LMK.put(matCoolGrey, box(fp, 0, 0,  0.19, pL - 1.0, 0.06, pW - 1.0), -1);
        putPlanterBed(...fp.P(0, -pW * 0.28), yaw, pL * 0.56, 1.5);
        putBenchAndBin(...fp.P(0,  pW * 0.24), yaw);
      }

      /* (v) Shot C — Fachrudin West Commercial Pocket Courts ([-1476, 74], [-1508, 10], [-1420, -14] — kills muddy bare ground!) */
      for (const [px, pz, yaw, pL, pW, hasGazebo] of [
        [-1476.0,  74.0,  0.12, 13.5,  9.5, false],
        [-1508.0,  10.0,  0.08, 18.0, 12.5, true],
        [-1420.0, -14.0, -0.10, 17.5, 12.0, true],
      ]) {
        const fp = frame(px, pz, yaw);
        LMK.put(stoneLM,     box(fp, 0, 0, -0.15, pL, 0.34, pW), -1);
        LMK.put(matCoolGrey, box(fp, 0, 0,  0.19, pL - 1.0, 0.06, pW - 1.0), -1);
        if (hasGazebo) putPergola(px, pz, yaw, 5.2, 4.4);
        putPlanterBed(...fp.P(-pL * 0.28, -pW * 0.28), yaw, 4.4, 1.6);
        putPlanterBed(...fp.P( pL * 0.28,  pW * 0.28), yaw, 4.4, 1.6);
        putBenchAndBin(...fp.P(pL * 0.26, -pW * 0.26), yaw);
      }

      /* ============================================================================
         5C) REUSABLE JAKARTA URBAN ENVIRONMENTAL PROPS DEPLOYMENT ACROSS SHOTS 1, 2 & 3
             (Canal Embankments, Sluice Gates, Steel Footbridges, Full RPTRA Parks,
              Off-Street Parking Courts, Moto Shelters, ATM/Kiosks, Gapuras, Pos Kamling!)
         ============================================================================ */
      const jup = createJakartaUrbanProps(ctx, {
        matDkiGreen: matDistEmer, matDkiBlue: matDistBcaBlu, matPlasterW: matDistIvory,
        matBrickWarm: matDistBrick, matLawn: matCemLawn, matOrangeAcc: matTaOrange, matMarkWhite: matDistMark,
      });

      /* (a) Kali Krukut & Kali Cideng Continuous Embankment Promenades, DKI Guardrails, Sluice Gates & Footbridges */
      // Kali Krukut Reach 1 ([-1155, -214] -> [-1048, -394]), broken cleanly around yellow road bridge at [-1105, -298]!
      const kAng = Math.atan2(-394 - (-214), -1048 - (-1155));
      const knx = -Math.sin(kAng), knz = Math.cos(kAng);
      for (const [ax, az, bx, bz] of [[-1155, -214, -1116, -279], [-1094, -316, -1052, -387]]) {
        jup.putKaliEmbankment(ax + knx * 9.0, az + knz * 9.0, bx + knx * 9.0, bz + knz * 9.0, { side:  1, walkW: 3.0 });
        jup.putKaliEmbankment(ax - knx * 9.0, az - knz * 9.0, bx - knx * 9.0, bz - knz * 9.0, { side: -1, walkW: 3.0 });
      }
      // Kali Krukut Reach 2 North of Jl. Tanah Abang Timur Bridge (past Pompa Jakpus & Gedung Sarana Jaya!)
      const kAng2 = Math.atan2(-722.5 - (-403), -848 - (-1042));
      const k2nx = -Math.sin(kAng2), k2nz = Math.cos(kAng2);
      jup.putKaliEmbankment(-1034 + k2nx * 9.0, -416 + k2nz * 9.0, -948 + k2nx * 9.0, -558 + k2nz * 9.0, { side:  1, walkW: 3.0 });
      jup.putKaliEmbankment(-1034 - k2nx * 9.0, -416 - k2nz * 9.0, -948 - k2nx * 9.0, -558 - k2nz * 9.0, { side: -1, walkW: 3.0 });
      // Kali Cideng Westward Embankments through Shot 3 ([-1315, -162] -> [-1419, -195] -> [-1471, -213] -> [-1530, -238])
      for (const [ax, az, bx, bz] of [[-1315, -162, -1419, -195], [-1419, -195, -1471, -213], [-1471, -213, -1530, -238]]) {
        const ca = Math.atan2(bz - az, bx - ax), nx = -Math.sin(ca), nz = Math.cos(ca);
        jup.putKaliEmbankment(ax + nx * 5.6, az + nz * 5.6, bx + nx * 5.6, bz + nz * 5.6, { side:  1, walkW: 2.6, withPlanters: false });
        jup.putKaliEmbankment(ax - nx * 5.6, az - nz * 5.6, bx - nx * 5.6, bz - nz * 5.6, { side: -1, walkW: 2.6, withPlanters: false });
      }
      // 2 Tectonic Floodwater Sluice Gates squarely perpendicular on exact OSM canal centerlines (68m clear of road bridges!)
      jup.putPintuAirGantry(-1007.0, -460.7, kAng2 + Math.PI * 0.5, 15.5);
      jup.putPintuAirGantry(-1175.0, -180.0, Math.atan2(-182.5 - (-170), -1173.5 - (-1181)) + Math.PI * 0.5, 14.0);
      // 2 Tectonic Steel-Truss Pedestrian Canal Footbridges crossing open water (Kali Krukut RS Budi Kemuliaan + Kali Cideng Shot 3)
      jup.putCanalFootbridge(-1089 + knx * 9.6, -324 + knz * 9.6, -1089 - knx * 9.6, -324 - knz * 9.6, 2.8);
      const cidA = Math.atan2(-195 - (-162), -1419 - (-1315)), cnx = -Math.sin(cidA), cnz = Math.cos(cidA);
      jup.putCanalFootbridge(-1365 + cnx * 6.4, -178 + cnz * 6.4, -1365 - cnx * 6.4, -178 - cnz * 6.4, 2.6);

      /* (b) Shot 3 — Full Taman RPTRA Tanah Abang II–III ([-1340, -310]), Civic Connector Plaza, Community Court, Parking Courts & Kampung Props! */
      jup.putTamanRPTRA(-1340.0, -310.0, 0.08, 34.0, 24.0, { withPlayground: true, withFitness: true });
      /* Granite Civic Connector Promenade bridging RPTRA ([-1340,-310]) to Off-Street Parking Bay ([-1280,-320]) — kills grey asphalt void! */
      {
        const fRc = frame(-1312.0, -314.0, 0.08);
        LMK.put(stoneLM,     box(fRc, 0, 0, -0.15, 22.0, 0.34, 16.0), -1);
        LMK.put(matCoolGrey, box(fRc, 0, 0,  0.19, 20.6, 0.06, 14.6), -1);
        LMK.put(matCemLawn,  box(fRc, 0, -5.0, 0.22, 16.0, 0.08, 3.2), -1);
        LMK.put(matCemLawn,  box(fRc, 0,  5.0, 0.22, 16.0, 0.08, 3.2), -1);
        jup.putPlanterBox(...fRc.P(-4.5, -5.0), 0.08, 5.2, 1.8, 0.22);
        jup.putPlanterBox(...fRc.P( 4.5,  5.0), 0.08, 5.2, 1.8, 0.22);
        jup.putBenchAndBins(...fRc.P(4.5, -4.6), 0.08, 0.24);
        jup.putBenchAndBins(...fRc.P(-4.5, 4.6), 0.08 + Math.PI, 0.24);
        jup.putHeritageLamp(...fRc.P(-8.5, -6.2), 0.22, 0.08);
        jup.putHeritageLamp(...fRc.P( 8.5,  6.2), 0.22, 0.08);
      }
      /* Lapangan Warga Kampung Bali (Shot 3 Upper-Left Community Futsal/Badminton Court at [-1462,-262], rd=22.9m, bd=13.6m!) */
      {
        const fS3c = frame(-1462.0, -262.0, 0.14);
        LMK.put(stoneLM,       box(fS3c, 0, 0, -0.15, 21.0, 0.34, 14.0), -1);
        LMK.put(matCourtGreen, box(fS3c, 0, 0,  0.19, 19.4, 0.06, 12.4), -1);
        LMK.put(matCourtBlue,  box(fS3c, 0, 0,  0.23, 16.2, 0.05,  9.8), -1);
        LMK.put(matDistMark,   box(fS3c, 0, -4.8, 0.27, 16.0, 0.04, 0.12), -1);
        LMK.put(matDistMark,   box(fS3c, 0,  4.8, 0.27, 16.0, 0.04, 0.12), -1);
        LMK.put(matDistMark,   box(fS3c, -8.0, 0, 0.27, 0.12, 0.04, 9.7), -1);
        LMK.put(matDistMark,   box(fS3c,  8.0, 0, 0.27, 0.12, 0.04, 9.7), -1);
        LMK.put(matDistMark,   box(fS3c,  0.0, 0, 0.27, 0.12, 0.04, 9.7), -1);
        jup.putBenchAndBins(...fS3c.P(-4.5, -6.4), 0.14, 0.22);
        jup.putBenchAndBins(...fS3c.P( 4.5, -6.4), 0.14, 0.22);
        jup.putHeritageLamp(...fS3c.P(-9.5,  6.2), 0.22, 0.14);
        jup.putHeritageLamp(...fS3c.P( 9.5, -6.2), 0.22, 0.14);
      }
      jup.putOffStreetParkingBay(-1280.0, -320.0, 0.08, 22.0, 12.5, { withGate: true });
      jup.putOffStreetParkingBay(-1510.0, -290.0, 0.14, 18.0, 11.5, { withGate: true });
      jup.putParkirGateAndMotoShelter(-1370.0, -310.0, 0.08, { withMotoShelter: true, shelterLen: 10.5 });
      jup.putBilikAtmAndKiosk(-1300.0, -260.0, 0.10, { withKiosk: true });
      jup.putGapuraKampung(-1454.0, -172.0, 0.24, 5.0);
      jup.putGapuraKampung(-1386.0, -158.0, 0.08, 4.8);
      jup.putPosKamling(-1440.0, -184.0, 0.15);
      jup.putPosKamling(-1330.0, -130.0, 0.08);
      jup.putWudhuPavilion(-1412.0, -134.0, 0.08);
      jup.putGarduPLN(-1470.0, -250.0, 0.12);
      jup.putHalteFeeder(-1510.0, -200.0, 0.22);

      /* (c) Shot 2 — Upgraded Taman Kota Kali Cideng (RPTRA + Fitness + Playground), RS Budi Kemuliaan Parking & Civic Precinct Props! */
      jup.putTamanRPTRA(-1214.0, -340.0, 0.14, 28.0, 20.0, { withPlayground: true, withFitness: true });
      jup.putOffStreetParkingBay(-1046.0, -280.0, 0.22, 18.0, 11.0, { withGate: true });
      jup.putParkirGateAndMotoShelter(-1070.0, -292.0, 0.22, { withMotoShelter: true, shelterLen: 9.0 });
      jup.putBilikAtmAndKiosk(-1214.0, -292.0, 0.14, { withKiosk: true });
      jup.putHalteFeeder(-1178.0, -292.0, 0.14);
      jup.putWudhuPavilion(-1118.0, -326.0, 0.12);
      jup.putPosKamling(-1238.0, -388.0, 0.12);
      jup.putGarduPLN(-1010.0, -340.0, 0.22);
      jup.putHeritageLamp(-1094.0, -520.0, 0.20, 0.12);
      jup.putHeritageLamp(-1076.0, -408.0, 0.20, 0.12);

      /* (d) Shot 1 — Commercial Forecourt Amenities around Bank Sinarmas, Midpoint Place & Fachrudin North */
      jup.putBilikAtmAndKiosk(-1332.0, -126.0, 0.06, { withKiosk: true });
      jup.putParkirGateAndMotoShelter(-1366.0, 76.0, 0.12, { withMotoShelter: true, shelterLen: 8.5 });
      jup.putGarduPLN(-1310.0, -18.0, 0.10);
      jup.putHeritageLamp(-1358.0, 42.0, 0.20, 0.10);
      jup.putHeritageLamp(-1312.0, -8.0, 0.20, 0.10);
    }

    /* 6) DISTRICT-WIDE VERIFIED TROPICAL SHADE TREES (roadDist >= 1.5 m & bldgDist >= 3.0 m across ALL 8 Zones!) */
    ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
    const DIST_TREES = [
      /* Zone 5: Jl. KH Mas Mansyur South Boulevard & Central Median (previously treeless!) */
      [-1372, 765, 'palem',         1.02, 0.2, 3], [-1376, 787, 'tabebuya_yel',  0.90, 0.7, 3],
      [-1386, 831, 'palem',         1.04, 1.1, 3], [-1390, 853, 'tabebuya_yel',  0.90, 0.4, 3],
      [-1394, 875, 'palem',         1.02, 0.9, 3], [-1412, 963, 'palem',         1.00, 1.4, 3],
      [-1384, 743, 'ketapang_tier', 0.96, 0.3, 3], [-1388, 765, 'tabebuya_yel',  0.94, 0.8, 3],
      [-1392, 787, 'ketapang_tier', 0.96, 1.2, 3], [-1402, 831, 'ketapang_tier', 0.96, 0.5, 3],
      [-1410, 875, 'tabebuya_yel',  0.94, 1.0, 3], [-1416, 897, 'ketapang_tier', 0.95, 0.2, 3],
      [-1420, 919, 'tabebuya_yel',  0.94, 0.6, 3], [-1424, 941, 'ketapang_tier', 0.95, 1.3, 3],
      [-1426, 963, 'palem',         1.02, 0.4, 3], [-1352, 743, 'ketapang_tier', 0.95, 0.9, 3],
      [-1358, 765, 'tabebuya_yel',  0.94, 0.1, 3], [-1362, 787, 'ketapang_tier', 0.96, 0.7, 3],
      [-1364, 809, 'palem',         1.02, 1.1, 3], [-1370, 831, 'ketapang_tier', 0.96, 0.4, 3],
      [-1374, 853, 'tabebuya_yel',  0.94, 0.8, 3], [-1378, 875, 'ketapang_tier', 0.96, 1.4, 3],
      [-1388, 919, 'ketapang_tier', 0.95, 0.3, 3], [-1392, 941, 'tabebuya_yel',  0.94, 1.0, 3],
      [-1396, 963, 'ketapang_tier', 0.96, 0.5, 3],
      /* Zone 8: Jl. KH Wahid Hasyim Commercial Promenade (Ramayana, PMTA, BCA, Juno, Danamon!) */
      [-1290, 365, 'palem',         1.02, 0.3, 3], [-1280, 405, 'ketapang_tier', 0.94, 0.8, 3],
      [-1260, 375, 'tabebuya_yel',  0.92, 1.2, 3], [-1240, 405, 'ketapang_tier', 0.95, 0.4, 3],
      [-1220, 375, 'palem',         1.00, 0.9, 3], [-1220, 425, 'tabebuya_yel',  0.92, 0.2, 3],
      [-1190, 375, 'ketapang_tier', 0.94, 1.3, 3], [-1190, 405, 'tabebuya_yel',  0.94, 0.6, 3],
      [-1170, 375, 'palem',         1.02, 0.1, 3], [-1170, 405, 'ketapang_tier', 0.94, 1.0, 3],
      [-1150, 405, 'tabebuya_yel',  0.92, 0.5, 3], [-1130, 405, 'palem',         1.02, 1.4, 3],
      [-1110, 375, 'ketapang_tier', 0.95, 0.7, 3],
      /* Zone 1 & 2: Blok A East Promenade & Fachrudin North (Midpoint, Ibis, Bank Mandiri, Menara Tekno!) */
      [-1348, 412, 'palem',         1.02, 0.2, 3], [-1347, 426, 'tabebuya_yel',  0.92, 0.9, 3],
      [-1440, 22,  'ketapang_tier', 0.96, 0.4, 3], [-1426, 50,  'tabebuya_yel',  0.94, 1.1, 3],
      [-1412, 92,  'ketapang_tier', 0.96, 0.7, 3], [-1398, 120, 'palem',         1.02, 0.3, 3],
      [-1384, 92,  'tabebuya_yel',  0.94, 1.3, 3], [-1370, 92,  'ketapang_tier', 0.95, 0.6, 3],
      [-1356, 36,  'palem',         1.02, 0.8, 3], [-1356, 64,  'tabebuya_yel',  0.94, 0.2, 3],
      [-1356, 148, 'ketapang_tier', 0.96, 1.0, 3], [-1384, 218, 'ketapang_tier', 0.95, 0.5, 3],
      /* Zone 6: Kebon Kacang East / Kompleks Masjid & Sekolah Said Naum */
      [-1260, 882, 'ketapang_tier', 0.96, 0.4, 3], [-1246, 798, 'palem',         1.02, 0.9, 3],
      [-1246, 882, 'tabebuya_yel',  0.94, 1.2, 3], [-1232, 882, 'ketapang_tier', 0.96, 0.3, 3],
      [-1218, 798, 'ketapang_tier', 0.95, 0.7, 3], [-1190, 882, 'tabebuya_yel',  0.94, 1.1, 3],
      [-1162, 868, 'palem',         1.04, 0.5, 3], [-1148, 868, 'ketapang_tier', 0.95, 0.2, 3],
      [-1064, 868, 'palem',         1.05, 0.8, 3], [-1050, 868, 'tabebuya_yel',  0.94, 1.4, 3],
      [-1036, 854, 'ketapang_tier', 0.96, 0.6, 3],
      /* Zone 7: Kebon Melati / Pasar Lontar / Kelurahan Kebon Melati (+ 10 verified compact kampung-alley shade trees!) */
      [-1740, 964, 'ketapang_tier', 0.96, 0.3, 3], [-1724, 996,  'tabebuya_yel',  0.94, 0.9, 3],
      [-1724, 1044,'ketapang_tier', 0.96, 1.2, 3], [-1692, 996,  'palem',         1.02, 0.5, 3],
      [-1628, 836, 'ketapang_tier', 0.96, 0.7, 3], [-1564, 836,  'tabebuya_yel',  0.94, 0.2, 3],
      [-1564, 916, 'ketapang_tier', 0.95, 1.1, 3],
      [-1589, 979, 'palem',         0.92, 0.4, 3], [-1649, 922,  'glodokan',      0.90, 0.8, 3],
      [-1646, 1015,'palem',         0.92, 1.1, 3], [-1613, 988,  'glodokan',      0.88, 0.3, 3],
      [-1601, 979, 'palem',         0.90, 0.9, 3], [-1625, 988,  'glodokan',      0.88, 0.5, 3],
      [-1598, 925, 'palem',         0.92, 1.3, 3], [-1595, 955,  'glodokan',      0.88, 0.2, 3],
      [-1577, 979, 'palem',         0.90, 0.7, 3], [-1610, 952,  'glodokan',      0.86, 1.0, 3],
      /* Zone 3: Jatibaru & Blok G Corridor */
      [-1820, 284, 'ketapang_tier', 0.96, 0.4, 3], [-1820, 316, 'tabebuya_yel',  0.94, 0.8, 3],
      [-1820, 348, 'palem',         1.02, 1.3, 3], [-1820, 380, 'ketapang_tier', 0.96, 0.2, 3],
      [-1804, 444, 'tabebuya_yel',  0.94, 0.9, 3], [-1804, 476, 'ketapang_tier', 0.95, 0.5, 3],
      [-1804, 524, 'palem',         1.02, 1.1, 3], [-1804, 572, 'ketapang_tier', 0.96, 0.7, 3],
      /* Zone 9 & 10: Tanah Abang I–III, Fachrudin North, RS Budi Kemuliaan & Kali Cideng West (100% road/bldg/water-verified!) */
      [-1420, -68, 'ketapang_tier', 0.96, 0.2, 3], [-1420, -32, 'palem',         1.02, 0.8, 3],
      [-1420,  22, 'tabebuya_yel',  0.94, 1.1, 3], [-1420,  40, 'ketapang_tier', 0.95, 0.4, 3],
      [-1402, -68, 'tabebuya_yel',  0.94, 0.7, 3], [-1402, -14, 'ketapang_tier', 0.96, 1.2, 3],
      [-1402,   4, 'palem',         1.02, 0.3, 3], [-1384, -68, 'ketapang_tier', 0.96, 0.9, 3],
      [-1384, -50, 'tabebuya_yel',  0.94, 0.5, 3], [-1366, -86, 'palem',         1.00, 1.4, 3],
      [-1366, -68, 'ketapang_tier', 0.96, 0.1, 3], [-1366,  58, 'tabebuya_yel',  0.94, 0.6, 3],
      [-1348,-140, 'ketapang_tier', 0.96, 1.0, 3], [-1348,-122, 'tabebuya_yel',  0.94, 0.3, 3],
      [-1348, -86, 'palem',         1.02, 0.8, 3], [-1330,-140, 'ketapang_tier', 0.96, 1.2, 3],
      [-1330,-104, 'tabebuya_yel',  0.94, 0.5, 3], [-1540, -70, 'ketapang_tier', 0.96, 0.2, 3],
      [-1540, -54, 'tabebuya_yel',  0.94, 0.9, 3], [-1540, -38, 'palem',         1.02, 1.3, 3],
      [-1540,  -6, 'ketapang_tier', 0.96, 0.4, 3], [-1540,  10, 'tabebuya_yel',  0.94, 0.7, 3],
      [-1524, -54, 'ketapang_tier', 0.96, 0.6, 3],
      [-1524, -22, 'tabebuya_yel',  0.94, 0.1, 3], [-1524,  -6, 'palem',         1.02, 0.8, 3],
      [-1524,  58, 'ketapang_tier', 0.95, 1.4, 3], [-1492,  26, 'tabebuya_yel',  0.94, 0.3, 3],
      [-1476, -70, 'ketapang_tier', 0.96, 0.9, 3], [-1476, -54, 'palem',         1.02, 0.5, 3],
      [-1240,-400, 'ketapang_tier', 0.96, 0.2, 3], [-1240,-380, 'tabebuya_yel',  0.94, 1.0, 3],
      [-1240,-360, 'palem',         1.02, 0.4, 3], [-1240,-340, 'ketapang_tier', 0.96, 0.8, 3],
      [-1240,-320, 'tabebuya_yel',  0.94, 1.3, 3], [-1240,-280, 'ketapang_tier', 0.96, 0.6, 3],
      [-1220,-400, 'tabebuya_yel',  0.94, 0.9, 3],
      [-1220,-360, 'ketapang_tier', 0.96, 0.5, 3],
      [-1220,-300, 'ketapang_tier', 0.96, 0.3, 3], [-1220,-260, 'tabebuya_yel',  0.94, 0.7, 3],
      [-1220,-220, 'palem',         1.02, 1.4, 3],
      [-1172,-294, 'tabebuya_yel',  0.94, 0.8, 3], [-1172, -70, 'ketapang_tier', 0.96, 0.4, 3],
      [-1068,-296, 'ketapang_tier', 0.96, 0.3, 3],
      /* Zone 11: Shot 2, Shot 3 & North Tanah Abang I–III Mathematically Verified Canopy Shade Trees (rd>=2.6, bd>=3.8, wd>=3.6!) */
      [-1580,-436, 'ketapang_tier', 0.96, 0.2, 3], [-1538,-352, 'tabebuya_yel',  0.94, 0.7, 3],
      [-1524,-352, 'palem',         1.02, 1.1, 3], [-1524,-268, 'ketapang_tier', 0.96, 0.4, 3],
      [-1524,-184, 'tabebuya_yel',  0.94, 0.9, 3], [-1510,-198, 'palem',         1.02, 0.3, 3],
      [-1496,-310, 'ketapang_tier', 0.96, 0.8, 3], [-1496,-212, 'tabebuya_yel',  0.94, 1.3, 3],
      [-1482,-310, 'palem',         1.02, 0.5, 3], [-1468,-324, 'ketapang_tier', 0.96, 1.0, 3],
      [-1454,-282, 'ketapang_tier', 0.96, 0.6, 3],
      [-1440,-310, 'palem',         1.02, 1.2, 3], [-1426,-310, 'tabebuya_yel',  0.94, 0.4, 3],
      [-1412,-310, 'ketapang_tier', 0.96, 0.9, 3], [-1412,-156, 'palem',         1.00, 0.2, 3],
      [-1398,-324, 'tabebuya_yel',  0.94, 0.7, 3], [-1384,-450, 'ketapang_tier', 0.96, 1.4, 3],
      [-1370,-450, 'palem',         1.02, 0.3, 3], [-1370,-240, 'tabebuya_yel',  0.94, 0.8, 3],
      [-1356,-352, 'ketapang_tier', 0.96, 1.1, 3], [-1356,-226, 'palem',         1.02, 0.5, 3],
      [-1342,-394, 'tabebuya_yel',  0.94, 0.2, 3], [-1342,-142, 'ketapang_tier', 0.96, 0.9, 3],
      [-1328,-338, 'palem',         1.02, 0.6, 3], [-1328,-268, 'tabebuya_yel',  0.94, 1.2, 3],
      [-1314,-394, 'ketapang_tier', 0.96, 0.4, 3],
      [-1314,-142, 'tabebuya_yel',  0.94, 0.1, 3],
      [-1300,-240, 'palem',         1.00, 0.7, 3], [-1286,-408, 'tabebuya_yel',  0.94, 0.3, 3],
      [-1272,-394, 'ketapang_tier', 0.96, 1.3, 3], [-1258,-324, 'palem',         1.02, 0.5, 3],
      [-1244,-422, 'tabebuya_yel',  0.94, 0.9, 3], [-1244,-338, 'ketapang_tier', 0.96, 0.2, 3],
      [-1230,-436, 'palem',         1.02, 1.1, 3], [-1230,-282, 'tabebuya_yel',  0.94, 0.6, 3],
      [-1202,-422, 'palem',         1.02, 0.8, 3],
      [-1202,-268, 'tabebuya_yel',  0.94, 1.2, 3], [-1174,-156, 'ketapang_tier', 0.96, 0.3, 3],
      [-1160,-310, 'palem',         1.02, 0.7, 3], [-1160,-156, 'tabebuya_yel',  0.94, 1.0, 3],
      [-1146,-198, 'ketapang_tier', 0.96, 0.5, 3], [-1118,-184, 'palem',         1.02, 0.1, 3],
      [-1090,-520, 'tabebuya_yel',  0.94, 0.9, 3], [-1076,-408, 'ketapang_tier', 0.96, 0.4, 3],
      [-1062,-268, 'palem',         1.02, 1.3, 3],
    ];
    for (const t of DIST_TREES) ctx.state.EXTRA_TREES.push(t);

    /* Sterile rects for new curated courts & median planters so random procedural clutter never collides */
    ctx.CUSTOM_STERILE_RECTS = (ctx.CUSTOM_STERILE_RECTS || []).concat([
      [-1232, -1196, 870, 895],   // Said Naum Schoolyard Basketball/Futsal Court
      [-1192, -1152, 870, 880],   // Said Naum SW Community Promenade
      [-1422, -1404, 826, 845],   // RSUD Tanah Abang Arrival Forecourt & Ambulance Bay
      [-1354, -1341, 408, 438],   // Blok A East Pedestrian Promenade
      [-1323, -1307, 84, 100],    // Fachrudin North Pocket Park
      [-1752, -1738, 338, 358],   // Jatibaru Wholesale Loading Pocket
      [-1060, -1044, -319, -305], // RS Budi Kemuliaan Ambulance Forecourt
      [-1230, -1165, -356, -280], // Tanah Abang Timur / Kali Cideng RPTRA & Community Park
      [-1384, -1264, -334, -252], // Shot 3 Taman RPTRA Tanah Abang II-III + Civic Connector + Parking Courts + ATM/Kiosk
      [-1476, -1448, -272, -252], // Shot 3 Lapangan Warga Kampung Bali Futsal/Badminton Court
      [-1526, -1494, -304, -276], // Shot 3 West Commercial Parking Court
      [-1060, -1032, -294, -268], // RS Budi Kemuliaan Off-Street Parking Bay
      [-1518, -1498, 2, 18],      // Fachrudin West Pocket Court
      [-1430, -1410, -21, -7],    // Tanah Abang II-III Pocket Court
    ]);
    ctx.CUSTOM_NO_TREE_RECTS = (ctx.CUSTOM_NO_TREE_RECTS || []).concat([
      [-1229, -1199, 873, 891],   // Keep basketball court surface clear of random trees
      [-1421, -1406, 828, 842],   // Keep RSUD ambulance court clear
      [-1059, -1045, -318, -306], // Keep RS Budi Kemuliaan ambulance court clear
      [-1194, -1182, -324, -312], // Keep Tanah Abang Timur gazebo center clear
      [-1364, -1264, -332, -290], // Keep Shot 3 RPTRA + Civic Connector Plaza + Parking Bay clear of stray trees!
      [-1476, -1448, -272, -252], // Keep Shot 3 Lapangan Warga Kampung Bali court clear!
      [-1520, -1500, -298, -282], // Keep Shot 3 West Parking Bay stalls clear
      [-1056, -1036, -288, -272], // Keep RS Budi Kemuliaan Parking Bay clear
    ]);
  }

  /* Extended Photo-Verified Tanah Abang Surroundings (Zones 12–15: Abdul Muis, Hati Suci, Wahid Hasyim East, Jatibaru/Cideng, Petojo Selatan!) */
  initTanahAbangSurroundings(ctx, shared);
}
