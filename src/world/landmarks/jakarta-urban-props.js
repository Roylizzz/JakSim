import { measure3DText, mk3DChannelMat, put3DText } from './text-3d.js';
import { planGantry } from '../streetscape/rppj-gantry.js';
import * as THREE from 'three';
import { tubeBetween } from '../arch/tectonic-kernel.js';

/**
 * Reusable Jakarta Urban Environmental Props & Precinct Streetscape Kit.
 *
 * Designed for reuse across ANY JakSim district module (Tanah Abang, Monas/Gambir,
 * Tomang, Grogol, Menteng, Thamrin, Sudirman, Senayan, Blok M).
 *
 * Invariants:
 * - 100% deterministic via coordinate hashing (zero non-deterministic RNG).
 * - Zero new custom shader-patch keys (uses shared `archSolidPBR` + `ctx` materials).
 * - Grounded plinths & posts embedded to `y = -0.15 m` (`PLINTH_EMBED_Y`).
 * - Strictly right-handed local frames via `ctx.LK.frame(cx, cz, yaw)`.
 */
const pointIn = (W, x, z) => { let c = false; for (let i = 0, j = W.length - 1; i < W.length; j = i++) if ((W[i][1] > z) !== (W[j][1] > z) && x < (W[j][0] - W[i][0]) * (z - W[i][1]) / (W[j][1] - W[i][1]) + W[i][0]) c = !c; return c; };

export function createJakartaUrbanProps(ctx, extraMats = {}) {
  const { frame, hip } = ctx.LK;
  const box = ctx.box || ctx.LK.box;
  const cyl = ctx.cyl || ctx.LK.cyl;
  const {
    LMK, archSolidPBR, goldM,
    matAndesite, matCoolGrey, matCourtBlue, matCourtGreen, matCyanGlass, matDarkCharc,
    matLeafD, matLeafL, matPadel, matSolar, matWhiteClean,
    spbuBlu, spbuRed, spbuYel, stoneLM, tileM, w1SkyGlass, woodLM,
  } = ctx;

  const P3 = (fr, u, v, y) => { const p = fr.P(u, v); return new THREE.Vector3(p[0], y, p[1]); };
  const h01 = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  /* Shared Jakarta Civic & Streetscape PBR Palette (0 new shader keys) */
  const matDkiGreen  = extraMats.matDkiGreen  || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x166b47, roughness: 0.44, metalness: 0.14 }), 'jupDkiGrn',  { scale: 0.42, wetK: 0.20 });
  const matDkiBlue   = extraMats.matDkiBlue   || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1054a6, roughness: 0.36, metalness: 0.22 }), 'jupDkiBlu',  { scale: 0.38, wetK: 0.16 });
  const matSteelBlu  = extraMats.matSteelBlu  || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x265b8a, roughness: 0.40, metalness: 0.42 }), 'jupStlBlu',  { scale: 0.40, wetK: 0.18 });
  const matAluGalv   = extraMats.matAluGalv   || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2cad2, roughness: 0.34, metalness: 0.56 }), 'jupGalv',    { scale: 0.36, wetK: 0.16 });
  const matBrickWarm = extraMats.matBrickWarm || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa64a35, roughness: 0.78, metalness: 0.02 }), 'jupBrick',   { scale: 0.48, wetK: 0.26 });
  const matPlasterW  = extraMats.matPlasterW  || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf0eadc, roughness: 0.56, metalness: 0.03 }), 'jupPlast',   { scale: 0.36, wetK: 0.22 });
  const matLawn      = extraMats.matLawn      || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b7c38, roughness: 0.88, metalness: 0.01 }), 'jupLawn',    { scale: 0.55, wetK: 0.28 });
  const matPaveGran  = extraMats.matPaveGran  || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9fa3a6, roughness: 0.72, metalness: 0.04 }), 'jupPave',    { scale: 0.46, wetK: 0.24 });
  const matOrangeAcc = extraMats.matOrangeAcc || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd96824, roughness: 0.44, metalness: 0.10 }), 'jupOrng',    { scale: 0.42, wetK: 0.18 });
  const matMarkWhite = extraMats.matMarkWhite || archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xf4f3ee, roughness: 0.55, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'jupMarkW', { scale: 0.45, wetK: 0.16 });
  const matPoolWater = extraMats.matPoolWater || matPadel || archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0x1ca3c4, roughness: 0.14, metalness: 0.08,
  }), 'jupPoolW', { scale: 0.30, wetK: 0.10 });
  const matHeliPad = extraMats.matHeliPad || archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0x3b444e, roughness: 0.72, metalness: 0.06,
  }), 'jupHeliPad', { scale: 0.45, wetK: 0.24 });
  const matSolarCell = extraMats.matSolar || matSolar || matDarkCharc;
  const matSkylightG = extraMats.matCyanGlass || matCyanGlass || w1SkyGlass;
  const matTennisGrn = extraMats.matCourtGreen || matCourtGreen || matDkiGreen;
  const matTennisBlu = extraMats.matCourtBlue || matCourtBlue || matSteelBlu;
  /* Contextual Tropical Pastel Ornamental Floral & Architectural Accent Palette (ZERO new shader patch keys!) */
  const matPastelCoral = extraMats.matPastelCoral || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe69aa0, roughness: 0.76, metalness: 0.01 }), 'jupPasCor', { scale: 0.62, wetK: 0.22 });
  const matPastelCream = extraMats.matPastelCream || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf0df9f, roughness: 0.74, metalness: 0.01 }), 'jupPasCrm', { scale: 0.62, wetK: 0.22 });
  const matPastelLav   = extraMats.matPastelLav   || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbba8d8, roughness: 0.76, metalness: 0.01 }), 'jupPasLav', { scale: 0.62, wetK: 0.22 });
  const matPastelMint  = extraMats.matPastelMint  || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7cb083, roughness: 0.78, metalness: 0.01 }), 'jupPasMnt', { scale: 0.60, wetK: 0.24 });
  const PASTEL_FLORALS = [matPastelCoral, matPastelCream, matPastelLav, matPastelMint];

  const CAR_MATS = [matWhiteClean, matAluGalv, matDarkCharc, matDkiBlue, spbuRed, matPlasterW];

  /* 1) Twin-globe cast-iron heritage Jakarta Pusat streetlamp */
  const putHeritageLamp = (x, z, y0 = 0.20, yaw = 0, fid = -1) => {
    const fl = frame(x, z, yaw);
    LMK.put(stoneLM,       cyl(x, z, y0 - 0.15, 0.52, 0.26, 0.20, 8), fid);
    LMK.put(matDarkCharc,  cyl(x, z, y0 + 0.35, 3.85, 0.085, 0.055, 8), fid);
    LMK.put(matDarkCharc,  box(fl, 0, 0, y0 + 4.10, 1.15, 0.08, 0.08), fid);
    for (const sd of [-0.52, 0.52]) {
      LMK.put(matDarkCharc,  cyl(...fl.P(sd, 0), y0 + 4.12, 0.14, 0.08, 0.11, 8), fid);
      LMK.put(matWhiteClean, cyl(...fl.P(sd, 0), y0 + 4.24, 0.32, 0.14, 0.16, 10), fid);
      LMK.put(matDarkCharc,  cyl(...fl.P(sd, 0), y0 + 4.55, 0.10, 0.17, 0.04, 8), fid);
    }
  };

  /* Helper: Landscaped granite planter bed + bench/bin combo */
  const putPlanterBox = (cx, cz, yaw, L, W, y0 = 0.0, fid = -1) => {
    const fp = frame(cx, cz, yaw);
    LMK.put(stoneLM,   box(fp, 0, 0, y0 - 0.15, L + 0.36, 0.54, W + 0.36), fid);
    LMK.put(matLawn,   box(fp, 0, 0, y0 + 0.36, L, 0.12, W), fid);
    LMK.put(matLeafD,  box(fp, 0, 0, y0 + 0.46, Math.max(0.7, L - 0.45), 0.36, Math.max(0.5, W - 0.35)), fid);
    LMK.put(matLeafL,  box(fp, 0, 0, y0 + 0.72, Math.max(0.5, L - 1.10), 0.24, Math.max(0.35, W - 0.72)), fid);
  };

  const putBenchAndBins = (cx, cz, yaw, y0 = 0.20, fid = -1) => {
    const fb = frame(cx, cz, yaw);
    LMK.put(matDarkCharc, box(fb, -0.66, 0, y0, 0.12, 0.42, 0.48), fid);
    LMK.put(matDarkCharc, box(fb,  0.66, 0, y0, 0.12, 0.42, 0.48), fid);
    LMK.put(woodLM,       box(fb, 0, 0, y0 + 0.34, 1.76, 0.10, 0.50), fid);
    LMK.put(woodLM,       box(fb, 0, -0.22, y0 + 0.54, 1.76, 0.34, 0.08), fid);
    /* Twin sorted Jakarta recycling bins (organic green + inorganic yellow) */
    LMK.put(matDkiGreen,  cyl(...fb.P(1.32, 0), y0, 0.68, 0.18, 0.20, 8), fid);
    LMK.put(spbuYel,      cyl(...fb.P(1.74, 0), y0, 0.68, 0.18, 0.20, 8), fid);
  };

  /* 2) Kali / Canal Embankment Promenade, Retaining Coping, DKI Guardrail & Solar Lamps */
  const putKaliEmbankment = (ax, az, bx, bz, opts = {}) => {
    const { side = 1, walkW = 3.2, withRail = true, withLamps = true, withPlanters = true, fid = -1 } = opts;
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 4) return;
    const ang = Math.atan2(bz - az, bx - ax);
    const fe = frame((ax + bx) * 0.5, (az + bz) * 0.5, ang);
    /* Concrete embankment coping + paved riverside walkway */
    LMK.put(stoneLM,    box(fe, 0, side * (walkW * 0.5), -0.15, L, 0.44, walkW), fid);
    LMK.put(matPaveGran,box(fe, 0, side * (walkW * 0.5 + 0.12), 0.28, L - 0.3, 0.05, walkW - 0.55), fid);
    /* Continuous DKI green-and-yellow tubular riverside safety guardrail along canal edge */
    if (withRail) {
      LMK.put(matDkiGreen, box(fe, 0, 0.14 * side, 1.08, L, 0.08, 0.08), fid);
      LMK.put(spbuYel,     box(fe, 0, 0.14 * side, 0.68, L, 0.06, 0.06), fid);
      const nPost = Math.max(2, Math.floor(L / 2.6));
      for (let i = 0; i <= nPost; i++) {
        const u = -L * 0.5 + (i / nPost) * L;
        LMK.put(matDkiGreen, cyl(...fe.P(u, 0.14 * side), 0.12, 1.02, 0.055, 0.05, 6), fid);
      }
    }
    if (withLamps && L >= 14) {
      const nL = Math.max(1, Math.floor(L / 18));
      for (let i = 0; i < nL; i++) {
        const u = -L * 0.5 + ((i + 0.5) / nL) * L;
        const [lx, lz] = fe.P(u, side * (walkW - 0.45));
        putHeritageLamp(lx, lz, 0.28, ang, fid);
      }
    }
    if (withPlanters && L >= 18) {
      const nP = Math.max(1, Math.floor(L / 22));
      for (let i = 0; i < nP; i++) {
        const u = -L * 0.5 + ((i + 0.28) / nP) * L;
        const [px, pz] = fe.P(u, side * (walkW - 0.85));
        putPlanterBox(px, pz, ang, 3.8, 0.95, 0.28, fid);
      }
    }
  };

  /* 3) Authentic Jakarta Pintu Air / Floodwater Sluice Gate Gantry spanning a canal */
  const putPintuAirGantry = (cx, cz, yaw, spanW = 12.0, fid = -1) => {
    const fg = frame(cx, cz, yaw);
    const half = spanW * 0.5;
    /* Heavy concrete abutment piers + central divider pier embedded deep into canal bed */
    for (const u of [-half, 0, half]) {
      LMK.put(matAndesite, box(fg, u, 0, -1.8, 1.25, 5.4, 2.8), fid);
      LMK.put(stoneLM,     box(fg, u, 0,  3.5, 1.45, 0.32, 3.0), fid);
    }
    /* Overhead blue steel lifting gantry beam & operator catwalk deck */
    LMK.put(matSteelBlu,  box(fg, 0, 0, 3.65, spanW + 1.8, 0.65, 2.2), fid);
    LMK.put(matCoolGrey,  box(fg, 0, 0, 4.28, spanW + 1.4, 0.16, 1.85), fid);
    LMK.put(spbuYel,      box(fg, 0, -0.88, 5.20, spanW + 1.2, 0.08, 0.08), fid);
    LMK.put(spbuYel,      box(fg, 0,  0.88, 5.20, spanW + 1.2, 0.08, 0.08), fid);
    /* Twin submerged steel sluice gate leaves + threaded vertical lift screws & geared winch wheels */
    for (const bu of [-half * 0.5, half * 0.5]) {
      LMK.put(matDarkCharc, box(fg, bu, 0, -1.4, half - 1.35, 3.1, 0.24), fid);
      for (const sd of [-1, 1]) {
        LMK.put(matAluGalv, cyl(...fg.P(bu + sd * (half * 0.24), 0), 1.4, 3.8, 0.08, 0.08, 6), fid);
        LMK.put(matSteelBlu,box(fg, bu + sd * (half * 0.24), 0, 4.42, 0.52, 0.58, 0.52), fid);
        LMK.put(spbuRed,    cyl(...fg.P(bu + sd * (half * 0.24), 0.36), 4.88, 0.12, 0.38, 0.38, 10), fid);
      }
    }
  };

  /* 4) Tectonic Steel-Truss Pedestrian Canal Footbridge (Jembatan Penyeberangan Kali) */
  const putCanalFootbridge = (ax, az, bx, bz, width = 2.8, fid = -1) => {
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 6) return;
    const ang = Math.atan2(bz - az, bx - ax);
    const fb = frame((ax + bx) * 0.5, (az + bz) * 0.5, ang);
    const hw = width * 0.5;
    /* Concrete abutments at both canal banks */
    for (const su of [-1, 1]) {
      LMK.put(matAndesite, box(fb, su * (L * 0.5 + 0.6), 0, -1.6, 1.8, 2.25, width + 0.8), fid);
    }
    /* Non-slip steel-and-concrete bridge deck + side steel fascia girders */
    LMK.put(matCoolGrey,  box(fb, 0, 0, 0.52, L + 1.2, 0.26, width), fid);
    LMK.put(matSteelBlu,  box(fb, 0, -hw, 0.45, L + 1.2, 0.42, 0.18), fid);
    LMK.put(matSteelBlu,  box(fb, 0,  hw, 0.45, L + 1.2, 0.42, 0.18), fid);
    /* Warren steel side trusses with top chords & diagonal members */
    const bays = Math.max(3, Math.round(L / 3.2));
    const step = L / bays;
    for (const sv of [-hw, hw]) {
      LMK.put(matSteelBlu, box(fb, 0, sv, 2.05, L, 0.14, 0.14), fid);
      LMK.put(spbuYel,     box(fb, 0, sv, 1.38, L, 0.08, 0.08), fid);
      for (let i = 0; i <= bays; i++) {
        const u = -L * 0.5 + i * step;
        LMK.put(matSteelBlu, cyl(...fb.P(u, sv), 0.65, 1.48, 0.065, 0.065, 6), fid);
        if (i < bays && tubeBetween) {
          const uN = u + step;
          const pA = P3(fb, u, sv, i % 2 === 0 ? 0.72 : 2.04);
          const pB = P3(fb, uN, sv, i % 2 === 0 ? 2.04 : 0.72);
          LMK.put(matAluGalv, tubeBetween(pA, pB, 0.055, 5), fid);
        }
      }
    }
  };

  /* 5) Iconic Jakarta Gapura Gang / RW Neighborhood Entrance Archway */
  const putGapuraKampung = (cx, cz, yaw, width = 5.4, opts = {}) => {
    const { accentMat = matDkiGreen, fid = -1 } = opts;
    const fg = frame(cx, cz, yaw);
    const half = width * 0.5;
    for (const sd of [-1, 1]) {
      /* Stepped brick-and-plaster twin gate pillars with terracotta cap */
      LMK.put(matAndesite, box(fg, sd * half, 0, -0.15, 0.92, 0.85, 0.92), fid);
      LMK.put(matPlasterW, box(fg, sd * half, 0,  0.65, 0.74, 3.25, 0.74), fid);
      LMK.put(accentMat,   box(fg, sd * half, 0,  2.80, 0.82, 0.36, 0.82), fid);
      LMK.put(tileM,       hip(fg, sd * half - 0.52, sd * half + 0.52, -0.52, 0.52, 3.90, 4.45), fid);
      LMK.put(goldM,       cyl(...fg.P(sd * half, 0), 4.44, 0.38, 0.09, 0.03, 6), fid);
    }
    /* Overhead Betawi-trimmed arch header beam (clearance 3.55 m) */
    LMK.put(accentMat,   box(fg, 0, 0, 3.55, width + 0.2, 0.58, 0.42), fid);
    LMK.put(spbuYel,     box(fg, 0, 0, 3.50, width - 0.6, 0.14, 0.46), fid);
    LMK.put(tileM,       hip(fg, -half * 0.72, half * 0.72, -0.48, 0.48, 4.10, 4.82), fid);
  };

  /* 6) Authentic Jakarta Pos Ronda / Pos Kamling Neighborhood Security Post */
  const putPosKamling = (cx, cz, yaw, fid = -1) => {
    const fp = frame(cx, cz, yaw);
    LMK.put(matBrickWarm, box(fp, 0, 0, -0.15, 3.1, 0.62, 2.5), fid);
    LMK.put(woodLM,       box(fp, 0, 0,  0.46, 2.8, 0.16, 2.2), fid);
    /* Back half-wall & wooden balustrade */
    LMK.put(matPlasterW,  box(fp, 0, -0.96, 0.58, 2.8, 1.05, 0.16), fid);
    LMK.put(matDkiGreen,  box(fp, 0, -0.96, 1.56, 2.84, 0.14, 0.22), fid);
    for (const su of [-1.25, 1.25]) {
      for (const sv of [-0.95, 0.95]) LMK.put(woodLM, cyl(...fp.P(su, sv), 0.46, 2.18, 0.08, 0.075, 6), fid);
    }
    /* Sloped terracotta limasan roof + hanging bamboo kentongan */
    LMK.put(woodLM, box(fp, 0, 0, 2.58, 3.1, 0.14, 2.5), fid);
    LMK.put(tileM,  hip(fp, -1.85, 1.85, -1.55, 1.55, 2.68, 3.85), fid);
    LMK.put(woodLM, cyl(...fp.P(1.12, 0.75), 1.65, 0.68, 0.08, 0.075, 8), fid);
  };

  /* 7) Commercial Courtyard Pos Parkir + Boom Barrier + Kanopi Parkir Motor */
  const putParkirGateAndMotoShelter = (cx, cz, yaw, opts = {}) => {
    const { withMotoShelter = true, shelterLen = 8.4, fid = -1 } = opts;
    const fp = frame(cx, cz, yaw);
    /* Grounded Pos Parkir security kiosk */
    LMK.put(matAndesite,  box(fp, 0, 0, -0.15, 2.1, 0.38, 1.9), fid);
    LMK.put(matPlasterW,  box(fp, 0, 0,  0.22, 1.85, 1.05, 1.65), fid);
    LMK.put(w1SkyGlass,   box(fp, 0, 0,  1.25, 1.72, 1.08, 1.52), fid);
    LMK.put(matDkiBlue,   box(fp, 0, 0,  2.32, 2.35, 0.34, 2.15), fid);
    /* Boom barrier housing + red-white striped barrier arm */
    LMK.put(spbuYel,      box(fp, 1.65, 0.35, -0.15, 0.42, 1.15, 0.42), fid);
    for (let k = 0; k < 5; k++) {
      LMK.put(k % 2 === 0 ? spbuRed : matWhiteClean, box(fp, 2.25 + k * 0.62, 0.35, 0.92, 0.60, 0.08, 0.08), fid);
    }
    if (withMotoShelter) {
      const fm = frame(...fp.P(-shelterLen * 0.5 - 2.2, 0), yaw);
      LMK.put(matPaveGran, box(fm, 0, 0, -0.15, shelterLen + 0.6, 0.30, 3.4), fid);
      const nCols = Math.max(2, Math.round(shelterLen / 3.8) + 1);
      for (let i = 0; i < nCols; i++) {
        const u = -shelterLen * 0.46 + (i / (nCols - 1)) * (shelterLen * 0.92);
        LMK.put(matDarkCharc, cyl(...fm.P(u, -1.25), -0.15, 2.68, 0.075, 0.07, 6), fid);
        LMK.put(matDarkCharc, cyl(...fm.P(u,  1.25), -0.15, 2.38, 0.075, 0.07, 6), fid);
      }
      LMK.put(matSteelBlu, box(fm, 0, 0, 2.45, shelterLen + 0.4, 0.14, 3.2), fid);
      /* Neatly parked Jakarta scooters inside the shelter */
      for (let u = -shelterLen * 0.40; u <= shelterLen * 0.40; u += 1.35) {
        const scMat = CAR_MATS[Math.floor(h01(cx + u, cz) * CAR_MATS.length)];
        LMK.put(matDarkCharc, box(fm, u, 0.15, 0.24, 0.42, 0.42, 1.55), fid);
        LMK.put(scMat,        box(fm, u, 0.20, 0.62, 0.46, 0.40, 1.28), fid);
        LMK.put(matDarkCharc, box(fm, u, 0.72, 0.98, 0.62, 0.08, 0.12), fid);
      }
    }
  };

  /* 8) Halte JakLingko / TransJakarta Pengumpan Roadside Feeder Shelter */
  const putHalteFeeder = (cx, cz, yaw, fid = -1) => {
    const fh = frame(cx, cz, yaw);
    LMK.put(stoneLM,       box(fh, 0, 0, -0.15, 6.2, 0.36, 2.4), fid);
    LMK.put(spbuYel,       box(fh, 0, 0.96, 0.20, 5.8, 0.04, 0.26), fid);
    for (const du of [-2.4, 0, 2.4]) LMK.put(matDarkCharc, cyl(...fh.P(du, -0.78), 0.18, 2.68, 0.08, 0.075, 6), fid);
    LMK.put(w1SkyGlass,    box(fh, 0, -0.82, 0.85, 4.9, 1.75, 0.08), fid);
    LMK.put(matDkiBlue,    box(fh, 0, 0.05, 2.82, 6.1, 0.26, 2.35), fid);
    LMK.put(matWhiteClean, box(fh, 0, 1.20, 2.88, 6.0, 0.18, 0.12), fid);
    LMK.put(woodLM,        box(fh, -0.35, -0.35, 0.52, 3.6, 0.12, 0.52), fid);
    /* Route-map totem pillar */
    LMK.put(matDkiBlue,    box(fh, 2.55, 0.15, 0.20, 0.58, 2.15, 0.22), fid);
    LMK.put(matWhiteClean, box(fh, 2.55, 0.27, 1.35, 0.44, 0.78, 0.06), fid);
  };

  /* 9) Full Taman Kota / RPTRA Community Park Kit (Pendopo Gazebo, Fitness Bars, Playground, Paths & Lamps!) */
  const putTamanRPTRA = (cx, cz, yaw, L = 26, W = 18, opts = {}) => {
    const { withPlayground = true, withFitness = true, fid = -1 } = opts;
    const ft = frame(cx, cz, yaw);
    LMK.put(stoneLM,    box(ft, 0, 0, -0.15, L, 0.34, W), fid);
    LMK.put(matLawn,    box(ft, 0, 0,  0.18, L - 1.2, 0.08, W - 1.2), fid);
    /* Cross stone pedestrian walkways + circular central community plaza */
    LMK.put(matPaveGran,box(ft, 0, 0,  0.23, L - 0.6, 0.06, 2.6), fid);
    LMK.put(matPaveGran,box(ft, 0, 0,  0.23, 2.6, 0.06, W - 0.6), fid);
    const rPlz = Math.min(L, W) * 0.24;
    LMK.put(stoneLM,    cyl(cx, cz, 0.21, 0.10, rPlz, rPlz - 0.15, 20), fid);
    /* Central Pendopo Gazebo with terracotta limasan roof */
    const gS = Math.min(5.4, rPlz * 1.15);
    for (const su of [-gS * 0.42, gS * 0.42]) {
      for (const sv of [-gS * 0.42, gS * 0.42]) LMK.put(woodLM, cyl(...ft.P(su, sv), 0.26, 2.95, 0.11, 0.10, 6), fid);
    }
    LMK.put(woodLM, box(ft, 0, 0, 3.12, gS + 0.5, 0.18, gS + 0.5), fid);
    LMK.put(tileM,  hip(ft, -gS * 0.62, gS * 0.62, -gS * 0.62, gS * 0.62, 3.24, 4.75), fid);
    /* Kids Playground Quadrant (slide tower + twin swing frame on rubber mat) */
    if (withPlayground && L >= 18 && W >= 14) {
      const [px, pz] = ft.P(-L * 0.28, -W * 0.26);
      const fk = frame(px, pz, yaw);
      LMK.put(matOrangeAcc, box(fk, 0, 0, 0.23, 5.8, 0.06, 4.4), fid);
      /* Swing A-frame */
      for (const sd of [-1.4, 1.4]) LMK.put(matDkiBlue, cyl(...fk.P(sd - 1.0, 0), 0.26, 2.35, 0.06, 0.06, 6), fid);
      LMK.put(spbuYel,      box(fk, -1.0, 0, 2.55, 2.95, 0.10, 0.10), fid);
      /* Mini slide platform + sloped slide chute */
      LMK.put(matDkiGreen,  box(fk, 1.55, 0, 0.26, 1.35, 1.55, 1.35), fid);
      LMK.put(spbuRed,      hip(fk, 0.78, 2.32, -0.78, 0.78, 2.40, 3.05), fid);
      if (tubeBetween) {
        LMK.put(spbuYel, tubeBetween(P3(fk, 1.55, 0.65, 1.55), P3(fk, 1.55, 2.05, 0.34), 0.22, 6), fid);
      }
    }
    /* Outdoor Calisthenics / Community Fitness Bar Rack Quadrant */
    if (withFitness && L >= 18 && W >= 14) {
      const [fx, fz] = ft.P(L * 0.28, W * 0.26);
      const ff = frame(fx, fz, yaw);
      LMK.put(matCoolGrey, box(ff, 0, 0, 0.23, 5.2, 0.06, 3.8), fid);
      for (const du of [-1.8, 0, 1.8]) LMK.put(matDkiGreen, cyl(...ff.P(du, -0.5), 0.26, 2.25, 0.055, 0.055, 6), fid);
      LMK.put(matAluGalv,  box(ff, -0.9, -0.5, 2.38, 1.85, 0.06, 0.06), fid);
      LMK.put(matAluGalv,  box(ff,  0.9, -0.5, 1.92, 1.85, 0.06, 0.06), fid);
      for (const dv of [0.65, 1.15]) {
        LMK.put(spbuYel, box(ff, 0, dv, 1.15, 2.4, 0.06, 0.06), fid);
        for (const du of [-1.1, 1.1]) LMK.put(matDkiGreen, cyl(...ff.P(du, dv), 0.26, 0.92, 0.045, 0.045, 6), fid);
      }
    }
    /* Perimeter planters, seating & corner heritage lamps */
    putPlanterBox(...ft.P( L * 0.28, -W * 0.26), yaw, Math.min(5.6, L * 0.22), 1.8, 0.22, fid);
    putPlanterBox(...ft.P(-L * 0.28,  W * 0.26), yaw, Math.min(5.6, L * 0.22), 1.8, 0.22, fid);
    putBenchAndBins(...ft.P(-L * 0.22,  1.9), yaw, 0.24, fid);
    putBenchAndBins(...ft.P( L * 0.22, -1.9), yaw + Math.PI, 0.24, fid);
    putHeritageLamp(...ft.P(-L * 0.42, -W * 0.40), 0.22, yaw, fid);
    putHeritageLamp(...ft.P( L * 0.42,  W * 0.40), 0.22, yaw, fid);
  };

  /* 10) Commercial Precinct Bilik ATM Galeri & Tidy Kios Kopi / Warung Kuliner */
  const putBilikAtmAndKiosk = (cx, cz, yaw, opts = {}) => {
    const { withKiosk = true, fid = -1 } = opts;
    const fa = frame(cx, cz, yaw);
    /* Standalone Glazed ATM Gallery Booth */
    LMK.put(matAndesite,  box(fa, 0, 0, -0.15, 3.6, 0.36, 2.3), fid);
    LMK.put(matDkiBlue,   box(fa, 0, 0,  0.20, 3.3, 0.95, 2.0), fid);
    LMK.put(w1SkyGlass,   box(fa, 0, 0,  1.15, 3.15, 1.45, 1.85), fid);
    LMK.put(matDkiBlue,   box(fa, 0, 0,  2.58, 3.55, 0.56, 2.25), fid);
    LMK.put(spbuYel,      box(fa, 0, 1.12, 2.84, 3.45, 0.16, 0.14), fid);
    if (withKiosk) {
      const fk = frame(...fa.P(4.8, 0), yaw);
      LMK.put(stoneLM,       box(fk, 0, 0, -0.15, 4.4, 0.32, 3.2), fid);
      LMK.put(matPlasterW,   box(fk, 0, -0.35, 0.16, 3.6, 2.45, 2.1), fid);
      LMK.put(woodLM,        box(fk, 0,  0.74, 0.95, 3.4, 0.12, 0.46), fid);
      LMK.put(matOrangeAcc,  box(fk, 0,  0.25, 2.55, 4.1, 0.22, 3.0), fid);
      /* Two bistro tables in front of kiosk */
      for (const du of [-1.1, 1.1]) {
        LMK.put(matDarkCharc, cyl(...fk.P(du, 1.95), 0.16, 0.72, 0.05, 0.05, 6), fid);
        LMK.put(woodLM,       cyl(...fk.P(du, 1.95), 0.86, 0.08, 0.44, 0.44, 10), fid);
      }
    }
  };

  /* 11) Authentic Jakarta Gardu Distribusi PLN Utility Substation Kiosk */
  const putGarduPLN = (cx, cz, yaw, fid = -1) => {
    const fg = frame(cx, cz, yaw);
    LMK.put(matAndesite, box(fg, 0, 0, -0.15, 3.4, 0.48, 2.4), fid);
    LMK.put(matPlasterW, box(fg, 0, 0,  0.32, 3.0, 2.45, 2.0), fid);
    LMK.put(matCoolGrey, box(fg, 0, 0.98, 0.55, 2.2, 1.85, 0.14), fid);
    LMK.put(spbuYel,     box(fg, 0, 0,  2.55, 3.12, 0.24, 2.12), fid);
    LMK.put(matDarkCharc,box(fg, 0, 0,  2.78, 3.25, 0.18, 2.25), fid);
  };

  /* 12) Mosque Precinct Tempat Wudhu (Shaded Tiled Ablution Pavilion) */
  const putWudhuPavilion = (cx, cz, yaw, fid = -1) => {
    const fw = frame(cx, cz, yaw);
    LMK.put(stoneLM,      box(fw, 0, 0, -0.15, 5.4, 0.36, 3.0), fid);
    LMK.put(matWhiteClean,box(fw, 0, -0.95, 0.20, 4.8, 0.78, 0.55), fid);
    for (const du of [-2.2, 0, 2.2]) {
      LMK.put(matPlasterW, cyl(...fw.P(du, -1.1), 0.20, 2.55, 0.13, 0.11, 8), fid);
      LMK.put(matPlasterW, cyl(...fw.P(du,  1.1), 0.20, 2.55, 0.13, 0.11, 8), fid);
    }
    LMK.put(matDkiGreen,  box(fw, 0, 0, 2.72, 5.6, 0.22, 3.2), fid);
    LMK.put(tileM,        hip(fw, -2.95, 2.95, -1.75, 1.75, 2.92, 3.95), fid);
  };

  /* 13) Paved Off-Street Commercial / Office Parking Court with Stall Markings & Parked Vehicles */
  const putOffStreetParkingBay = (cx, cz, yaw, L = 18, W = 11, opts = {}) => {
    const { withGate = true, fid = -1 } = opts;
    const fp = frame(cx, cz, yaw);
    LMK.put(stoneLM,     box(fp, 0, 0, -0.15, L + 0.6, 0.34, W + 0.6), fid);
    LMK.put(matCoolGrey, box(fp, 0, 0,  0.19, L - 0.2, 0.06, W - 0.2), fid);
    const nStalls = Math.max(2, Math.floor((L - 3.0) / 2.8));
    for (let i = 0; i <= nStalls; i++) {
      const u = -L * 0.5 + 1.5 + i * 2.8;
      if (u > L * 0.5 - 1.2) break;
      LMK.put(matMarkWhite, box(fp, u, -W * 0.25, 0.25, 0.10, 0.03, 4.4), fid);
      if (i < nStalls && h01(cx + i * 3.1, cz + 7.3) < 0.72) {
        const cm = CAR_MATS[Math.floor(h01(cx + i * 5.7, cz) * CAR_MATS.length)];
        const cu = u + 1.4, cv = -W * 0.25;
        LMK.put(cm,          box(fp, cu, cv, 0.34, 1.76, 0.72, 4.15), fid);
        LMK.put(w1SkyGlass,  box(fp, cu, cv - 0.15, 1.04, 1.58, 0.52, 2.25), fid);
        LMK.put(cm,          box(fp, cu, cv - 0.15, 1.54, 1.52, 0.10, 2.05), fid);
      }
    }
    putPlanterBox(...fp.P(-L * 0.44, W * 0.34), yaw, 2.4, 1.4, 0.20, fid);
    putPlanterBox(...fp.P( L * 0.44, W * 0.34), yaw, 2.4, 1.4, 0.20, fid);
    if (withGate && L >= 14) {
      putParkirGateAndMotoShelter(...fp.P(0, W * 0.36), yaw, { withMotoShelter: false, fid });
    }
  };

  /* =========================================================================
     ROOFSCAPE ZONING & 5TH-FACADE ARCHITECTURAL PROPS KIT
     (Louvered MEP chiller yards, cooling towers, sky-gardens, photovoltaic solar
      arrays, recreational pool/tennis decks, aligned skylight monitors, helipads,
      BMU tracks & 4-layer tropical vegetation patches!)
     ========================================================================= */

  /* 14) Screened Rooftop MEP Yard: Acoustic Louver Wall + Twin Chillers + Cooling Towers + Duct Manifold */
  const putRoofMepYard = (cx, cz, yaw, yBase, W = 16, D = 10, opts = {}) => {
    const { screenMat = matPlasterW, screenH = 2.6, withCoolingTowers = true, withBulkhead = true, fid = -1 } = opts;
    if (W < 4 || D < 4) return;
    const fm = frame(cx, cz, yaw);
    /* Concrete housekeeping plinth */
    LMK.put(matCoolGrey, box(fm, 0, 0, yBase - 0.12, W, 0.28, D), fid);
    /* Perimeter slatted acoustic screen wall (4 sides with horizontal steel louver rails) */
    const wallT = 0.28;
    LMK.put(screenMat, box(fm, 0, -D * 0.5 + wallT * 0.5, yBase + 0.14, W, screenH, wallT), fid);
    LMK.put(screenMat, box(fm, 0,  D * 0.5 - wallT * 0.5, yBase + 0.14, W, screenH, wallT), fid);
    LMK.put(screenMat, box(fm, -W * 0.5 + wallT * 0.5, 0, yBase + 0.14, wallT, screenH, D - wallT * 2), fid);
    LMK.put(screenMat, box(fm,  W * 0.5 - wallT * 0.5, 0, yBase + 0.14, wallT, screenH, D - wallT * 2), fid);
    /* Crisp coping rim along top of MEP screen */
    LMK.put(matAluGalv, box(fm, 0, -D * 0.5 + wallT * 0.5, yBase + 0.14 + screenH, W + 0.22, 0.16, wallT + 0.16), fid);
    LMK.put(matAluGalv, box(fm, 0,  D * 0.5 - wallT * 0.5, yBase + 0.14 + screenH, W + 0.22, 0.16, wallT + 0.16), fid);
    LMK.put(matAluGalv, box(fm, -W * 0.5 + wallT * 0.5, 0, yBase + 0.14 + screenH, wallT + 0.16, 0.16, D + 0.16), fid);
    LMK.put(matAluGalv, box(fm,  W * 0.5 - wallT * 0.5, 0, yBase + 0.14 + screenH, wallT + 0.16, 0.16, D + 0.16), fid);
    /* Louver shadow ribs on long outer walls */
    const nLouv = Math.max(2, Math.floor(screenH / 0.55));
    for (let k = 1; k < nLouv; k++) {
      const ly = yBase + 0.14 + (k / nLouv) * screenH;
      for (const sd of [-1, 1]) LMK.put(matDarkCharc, box(fm, 0, sd * (D * 0.5 + 0.04), ly, W - 0.5, 0.10, 0.12), fid);
    }
    /* Interior HVAC chiller units & galvanized ductwork */
    const innerW = W - 1.8, innerD = D - 1.8;
    if (withCoolingTowers && innerW >= 5.5 && innerD >= 3.5) {
      const nCt = Math.min(4, Math.max(2, Math.floor(innerW / 3.6)));
      const ctR = Math.min(1.35, Math.max(0.72, Math.min(innerW / (nCt * 2.5), innerD * 0.34)));
      const ctH = Math.max(1.85, screenH * 0.86);
      for (let i = 0; i < nCt; i++) {
        const u = -innerW * 0.36 + (nCt === 1 ? 0 : (i / (nCt - 1)) * innerW * 0.72);
        const [tx, tz] = fm.P(u, -innerD * 0.18);
        LMK.put(matAluGalv,   box(fm, u, -innerD * 0.18, yBase + 0.16, ctR * 2.1, ctH, ctR * 2.1), fid);
        LMK.put(matDarkCharc, cyl(tx, tz, yBase + 0.16 + ctH, 0.42, ctR * 0.88, ctR * 0.94, 12), fid);
        LMK.put(matCoolGrey,  cyl(tx, tz, yBase + 0.16 + ctH + 0.10, 0.24, ctR * 0.68, ctR * 0.68, 10), fid);
      }
      /* Insulated chilled-water manifold duct & pipe rack */
      LMK.put(matAluGalv,   box(fm, 0, innerD * 0.28, yBase + 0.85, innerW * 0.82, 0.52, 0.58), fid);
      LMK.put(matDarkCharc, box(fm, 0, innerD * 0.28, yBase + 1.48, innerW * 0.78, 0.24, 0.24), fid);
      for (const du of [-innerW * 0.32, 0, innerW * 0.32]) {
        LMK.put(matDarkCharc, box(fm, du, innerD * 0.28, yBase + 0.16, 0.16, 0.72, 0.72), fid);
      }
    }
    if (withBulkhead && innerW >= 8 && innerD >= 5.5) {
      LMK.put(screenMat,    box(fm, innerW * 0.30, innerD * 0.24, yBase + 0.14, Math.min(4.2, innerW * 0.30), screenH + 0.95, Math.min(3.2, innerD * 0.42)), fid);
      LMK.put(matDarkCharc, box(fm, innerW * 0.30, innerD * 0.24, yBase + 0.14 + screenH + 0.95, Math.min(4.4, innerW * 0.32), 0.18, Math.min(3.4, innerD * 0.44)), fid);
    }
  };

  /* 15) Rooftop Landscaped Sky-Garden Terrace (Timber Deck, Raised Planter Walls, Layered Shrubs, Pergola & Benches) */
  const putRoofSkyGarden = (cx, cz, yaw, yBase, W = 18, D = 12, opts = {}) => {
    const { withPergola = true, fid = -1 } = opts;
    if (W < 5 || D < 4) return;
    const fg = frame(cx, cz, yaw);
    /* Timber/granite terrace deck plinth + perimeter glass-and-steel safety balustrade + warm deck lighting bollards */
    LMK.put(stoneLM, box(fg, 0, 0, yBase - 0.10, W, 0.24, D), fid);
    LMK.put(woodLM,  box(fg, 0, 0, yBase + 0.14, W - 1.2, 0.10, D - 1.2), fid);
    for (const sd of [-1, 1]) {
      LMK.put(matSkylightG, box(fg, 0, sd * (D * 0.5 - 0.14), yBase + 0.18, W - 0.3, 1.02, 0.08), fid);
      LMK.put(matAluGalv,   box(fg, 0, sd * (D * 0.5 - 0.14), yBase + 1.20, W - 0.2, 0.09, 0.12), fid);
      LMK.put(matSkylightG, box(fg, sd * (W * 0.5 - 0.14), 0, yBase + 0.18, 0.08, 1.02, D - 0.3), fid);
      LMK.put(matAluGalv,   box(fg, sd * (W * 0.5 - 0.14), 0, yBase + 1.20, 0.12, 0.09, D - 0.2), fid);
    }
    for (const su of [-W * 0.38, 0, W * 0.38]) {
      for (const sv of [-D * 0.36, D * 0.36]) {
        const [bx, bz] = fg.P(su, sv);
        LMK.put(matDarkCharc,  cyl(bx, bz, yBase + 0.22, 0.72, 0.07, 0.065, 6), fid);
        LMK.put(matPastelCream, cyl(bx, bz, yBase + 0.90, 0.10, 0.072, 0.072, 6), fid);
      }
    }
    /* Perimeter raised tropical planter troughs with layered dark/light greenery & pastel floral clusters */
    const pW = Math.max(1.2, Math.min(2.1, D * 0.19));
    for (const sd of [-1, 1]) {
      const pv = sd * (D * 0.5 - pW * 0.5 - 0.35);
      LMK.put(matPlasterW, box(fg, 0, pv, yBase + 0.16, W - 1.4, 0.56, pW), fid);
      LMK.put(matLawn,     box(fg, 0, pv, yBase + 0.70, W - 1.8, 0.10, pW - 0.35), fid);
      const nSh = Math.max(2, Math.floor((W - 2.4) / 3.2));
      for (let i = 0; i < nSh; i++) {
        const u = -(W - 3.6) * 0.5 + (nSh === 1 ? 0 : (i / (nSh - 1)) * (W - 3.6));
        const rLeaf = 0.52 + h01(cx + u, cz + pv) * 0.34;
        LMK.put(i % 2 === 0 ? matLeafD : matLeafL, cyl(...fg.P(u, pv), yBase + 0.76, 0.56 + rLeaf * 0.38, rLeaf * 0.92, rLeaf * 0.62, 8), fid);
        const flMat = PASTEL_FLORALS[(i + (sd > 0 ? 1 : 0)) % PASTEL_FLORALS.length];
        LMK.put(flMat, cyl(...fg.P(u + 0.35, pv * 0.96), yBase + 0.96, 0.34, rLeaf * 0.48, rLeaf * 0.32, 7), fid);
        if (i % 2 === 0 && W >= 10) {
          /* Ornamental potted rooftop palm/accent sapling */
          LMK.put(woodLM,   cyl(...fg.P(u, pv), yBase + 0.76, 1.85, 0.08, 0.06, 6), fid);
          LMK.put(matLeafL, cyl(...fg.P(u, pv), yBase + 2.45, 0.72, 0.18, 1.15, 8), fid);
        }
      }
    }
    /* Optional slatted timber-and-steel sky-lounge pergola pavilion */
    if (withPergola && W >= 10 && D >= 7) {
      const pgW = Math.min(9.5, W * 0.48), pgD = Math.min(5.2, D * 0.44);
      const pgH = 3.15;
      for (const su of [-pgW * 0.46, pgW * 0.46]) {
        for (const sv of [-pgD * 0.44, pgD * 0.44]) {
          LMK.put(matDarkCharc, box(fg, su, sv, yBase + 0.22, 0.20, pgH, 0.20), fid);
        }
      }
      LMK.put(matDarkCharc, box(fg, 0, -pgD * 0.44, yBase + 0.22 + pgH, pgW, 0.22, 0.22), fid);
      LMK.put(matDarkCharc, box(fg, 0,  pgD * 0.44, yBase + 0.22 + pgH, pgW, 0.22, 0.22), fid);
      const nSlats = Math.max(4, Math.floor(pgW / 0.85));
      for (let k = 0; k <= nSlats; k++) {
        const u = -pgW * 0.48 + (k / nSlats) * (pgW * 0.96);
        LMK.put(woodLM, box(fg, u, 0, yBase + 0.22 + pgH + 0.06, 0.16, 0.14, pgD + 0.35), fid);
      }
      /* Lounge benches beneath pergola */
      for (const sv of [-pgD * 0.22, pgD * 0.22]) {
        LMK.put(matPlasterW, box(fg, 0, sv, yBase + 0.24, pgW * 0.56, 0.44, 0.78), fid);
      }
    }
  };

  /* 16) Rooftop Photovoltaic Solar Panel Array (Tilted PV Racks on Steel Frames + Service Aisles) */
  const putRoofSolarArray = (cx, cz, yaw, yBase, W = 16, D = 10, opts = {}) => {
    const { fid = -1 } = opts;
    if (W < 4.5 || D < 3.5) return;
    const fs = frame(cx, cz, yaw);
    const nRows = Math.max(2, Math.floor(D / 2.6));
    const rowSpan = D / nRows;
    const bankW = W - 0.8;
    for (let r = 0; r < nRows; r++) {
      const v = -D * 0.5 + (r + 0.5) * rowSpan;
      /* Galvanized support struts & rear high leg vs front low leg */
      const nLeg = Math.max(2, Math.floor(bankW / 3.8) + 1);
      for (let k = 0; k < nLeg; k++) {
        const u = -bankW * 0.46 + (k / (nLeg - 1)) * (bankW * 0.92);
        LMK.put(matAluGalv, box(fs, u, v - 0.52, yBase, 0.12, 0.42, 0.12), fid);
        LMK.put(matAluGalv, box(fs, u, v + 0.52, yBase, 0.12, 0.84, 0.12), fid);
      }
      /* Tilted PV glass module bank */
      const gPan = new THREE.BoxGeometry(bankW, 0.10, Math.min(1.65, rowSpan * 0.68));
      gPan.rotateX(-0.24);
      gPan.translate(0, 0.62, 0);
      const [px, pz] = fs.P(0, v);
      gPan.rotateY(fs.ry);
      gPan.translate(px, yBase, pz);
      LMK.put(matSolarCell, (gPan.index ? gPan.toNonIndexed() : gPan), fid);
      /* Bright aluminum panel frame rails */
      LMK.put(matAluGalv, box(fs, 0, v - 0.65, yBase + 0.42, bankW, 0.08, 0.08), fid);
      LMK.put(matAluGalv, box(fs, 0, v + 0.65, yBase + 0.78, bankW, 0.08, 0.08), fid);
    }
  };

  /* 17) Rooftop / Podium Recreational Pool & Optional Tennis Court Deck (e.g. fX Sudirman, Senopati Suites!) */
  const putRoofPoolAndCourt = (cx, cz, yaw, yBase, W = 38, D = 20, opts = {}) => {
    const { withTennisCourt = true, withPool = true, fid = -1 } = opts;
    if (W < 10 || D < 8) return;
    const fp = frame(cx, cz, yaw);
    /* Raised deck base */
    LMK.put(stoneLM, box(fp, 0, 0, yBase - 0.10, W, 0.24, D), fid);
    if (withTennisCourt && withPool && W >= 30 && D >= 15) {
      /* Left half: Full-size rooftop hardcourt tennis court + white court markings + net + fence posts */
      const cW = Math.min(24.0, W * 0.54), cD = Math.min(12.2, D * 0.76);
      const cu = -W * 0.5 + cW * 0.5 + 1.4;
      LMK.put(matTennisGrn, box(fp, cu, 0, yBase + 0.14, cW + 1.6, 0.08, cD + 1.6), fid);
      LMK.put(matTennisBlu, box(fp, cu, 0, yBase + 0.20, cW - 1.2, 0.06, cD - 1.2), fid);
      /* Crisp white court baselines, sidelines & center service line */
      LMK.put(matMarkWhite, box(fp, cu, -(cD - 1.5) * 0.5, yBase + 0.26, cW - 1.4, 0.03, 0.14), fid);
      LMK.put(matMarkWhite, box(fp, cu,  (cD - 1.5) * 0.5, yBase + 0.26, cW - 1.4, 0.03, 0.14), fid);
      LMK.put(matMarkWhite, box(fp, cu - (cW - 1.5) * 0.5, 0, yBase + 0.26, 0.14, 0.03, cD - 1.4), fid);
      LMK.put(matMarkWhite, box(fp, cu + (cW - 1.5) * 0.5, 0, yBase + 0.26, 0.14, 0.03, cD - 1.4), fid);
      LMK.put(matMarkWhite, box(fp, cu, 0, yBase + 0.26, (cW - 1.4) * 0.55, 0.03, 0.12), fid);
      /* Center tennis net & dark steel fence corner posts */
      LMK.put(matWhiteClean, box(fp, cu, 0, yBase + 0.92, 0.10, 0.14, cD - 0.6), fid);
      LMK.put(matDarkCharc,  box(fp, cu, 0, yBase + 0.26, 0.06, 0.68, cD - 0.6), fid);
      for (const su of [-cW * 0.5 - 0.6, 0, cW * 0.5 + 0.6]) {
        for (const sv of [-cD * 0.5 - 0.6, cD * 0.5 + 0.6]) {
          LMK.put(matDarkCharc, cyl(...fp.P(cu + su, sv), yBase + 0.18, 3.2, 0.07, 0.07, 6), fid);
        }
      }
      LMK.put(matDarkCharc, box(fp, cu, -cD * 0.5 - 0.6, yBase + 3.32, cW + 1.2, 0.08, 0.08), fid);
      LMK.put(matDarkCharc, box(fp, cu,  cD * 0.5 + 0.6, yBase + 3.32, cW + 1.2, 0.08, 0.08), fid);
      /* Right half: Swimming pool + timber sun deck + sun loungers + tropical planter border */
      const pW = Math.max(8.5, W - cW - 4.2), pD = Math.min(11.5, D * 0.66);
      const pu = W * 0.5 - pW * 0.5 - 1.4;
      LMK.put(woodLM,       box(fp, pu, 0, yBase + 0.14, pW + 1.6, 0.12, D - 1.4), fid);
      LMK.put(matPlasterW,  box(fp, pu, 0, yBase + 0.24, pW, 0.34, pD), fid);
      LMK.put(matPoolWater, box(fp, pu, 0, yBase + 0.44, pW - 1.1, 0.18, pD - 1.1), fid);
      /* Sun loungers & parasols beside pool */
      const nLg = Math.max(2, Math.floor(pW / 3.4));
      for (let i = 0; i < nLg; i++) {
        const lu = pu - pW * 0.36 + (nLg === 1 ? 0 : (i / (nLg - 1)) * pW * 0.72);
        const lv = pD * 0.5 + 1.45;
        if (Math.abs(lv) < D * 0.45) {
          LMK.put(matWhiteClean, box(fp, lu, lv, yBase + 0.28, 0.82, 0.26, 1.85), fid);
          LMK.put(matDarkCharc,  cyl(...fp.P(lu + 0.85, lv), yBase + 0.26, 2.25, 0.04, 0.04, 6), fid);
          LMK.put(matPlasterW,   cyl(...fp.P(lu + 0.85, lv), yBase + 2.42, 0.38, 0.12, 1.28, 8), fid);
        }
      }
    } else if (withPool) {
      /* Standalone rooftop lap pool + timber deck + perimeter glass safety rails + sunbeds + floral planters */
      const pW = W * 0.68, pD = D * 0.52;
      LMK.put(woodLM,       box(fp, 0, 0, yBase + 0.14, W - 0.8, 0.12, D - 0.8), fid);
      for (const sd of [-1, 1]) {
        LMK.put(matSkylightG, box(fp, 0, sd * (D * 0.5 - 0.14), yBase + 0.18, W - 0.3, 1.02, 0.08), fid);
        LMK.put(matAluGalv,   box(fp, 0, sd * (D * 0.5 - 0.14), yBase + 1.20, W - 0.2, 0.09, 0.12), fid);
        LMK.put(matSkylightG, box(fp, sd * (W * 0.5 - 0.14), 0, yBase + 0.18, 0.08, 1.02, D - 0.3), fid);
        LMK.put(matAluGalv,   box(fp, sd * (W * 0.5 - 0.14), 0, yBase + 1.20, 0.12, 0.09, D - 0.2), fid);
      }
      LMK.put(matPlasterW,  box(fp, 0, 0, yBase + 0.24, pW + 0.9, 0.36, pD + 0.9), fid);
      LMK.put(matPoolWater, box(fp, 0, 0, yBase + 0.44, pW - 0.4, 0.18, pD - 0.4), fid);
      /* Twin lane divider floats + deck planters with pastel floral highlights + poolside loungers */
      LMK.put(matMarkWhite, box(fp, 0, -pD * 0.16, yBase + 0.62, pW - 0.8, 0.05, 0.09), fid);
      LMK.put(matMarkWhite, box(fp, 0,  pD * 0.16, yBase + 0.62, pW - 0.8, 0.05, 0.09), fid);
      for (const sd of [-1, 1]) {
        LMK.put(matPlasterW,    box(fp, 0, sd * (D * 0.40), yBase + 0.24, W * 0.72, 0.52, 1.15), fid);
        LMK.put(matLeafD,       box(fp, 0, sd * (D * 0.40), yBase + 0.72, W * 0.66, 0.42, 0.85), fid);
        LMK.put(sd > 0 ? matPastelCoral : matPastelCream, box(fp, 0, sd * (D * 0.40), yBase + 1.06, W * 0.44, 0.22, 0.46), fid);
      }
      if (W >= 16) {
        for (const lu of [-W * 0.42, W * 0.42]) {
          LMK.put(matWhiteClean, box(fp, lu, 0, yBase + 0.26, 0.85, 0.28, 2.0), fid);
          LMK.put(matDarkCharc,  cyl(...fp.P(lu, 1.35), yBase + 0.26, 2.2, 0.04, 0.04, 6), fid);
          LMK.put(matPastelCream, cyl(...fp.P(lu, 1.35), yBase + 2.38, 0.34, 0.12, 1.15, 8), fid);
        }
      }
    }
  };

  /* 18) Aligned Architectural Skylight Atrium Monitor (Curb + Pitched Glass Ridge + Structural Steel Mullions) */
  const putRoofSkylightAtrium = (cx, cz, yaw, yBase, W = 22, D = 12, opts = {}) => {
    const { curbMat = matPlasterW, frameMat = matAluGalv, glassMat = matSkylightG, ridgeH = 2.6, fid = -1 } = opts;
    if (W < 4 || D < 3) return;
    const fs = frame(cx, cz, yaw);
    /* Raised masonry atrium curb */
    LMK.put(curbMat, box(fs, 0, 0, yBase - 0.10, W + 0.8, 1.15, D + 0.8), fid);
    /* Pitched glazed skylight hip monitor */
    LMK.put(glassMat, hip(fs, -W * 0.48, W * 0.48, -D * 0.48, D * 0.48, yBase + 1.02, yBase + 1.02 + ridgeH), fid);
    /* Crisp structural steel ridge spine & perimeter glazing bar */
    const ridgeLen = Math.max(1.0, W - D * 0.78);
    LMK.put(frameMat, box(fs, 0, 0, yBase + 1.02 + ridgeH - 0.08, ridgeLen, 0.24, 0.26), fid);
    LMK.put(frameMat, box(fs, 0, -D * 0.48, yBase + 1.02, W + 0.1, 0.20, 0.24), fid);
    LMK.put(frameMat, box(fs, 0,  D * 0.48, yBase + 1.02, W + 0.1, 0.20, 0.24), fid);
    /* Transverse aluminum mullions across the skylight span */
    const nMull = Math.max(3, Math.floor(W / 3.2));
    for (let i = 1; i < nMull; i++) {
      const u = -W * 0.46 + (i / nMull) * (W * 0.92);
      const tEnd = Math.min(1, Math.max(0, (W * 0.48 - Math.abs(u)) / (D * 0.48 + 0.01)));
      const yR = yBase + 1.02 + ridgeH * tEnd;
      if (tubeBetween) {
        LMK.put(frameMat, tubeBetween(P3(fs, u, -D * 0.48, yBase + 1.06), P3(fs, u, 0, yR + 0.04), 0.09, 6), fid);
        LMK.put(frameMat, tubeBetween(P3(fs, u,  D * 0.48, yBase + 1.06), P3(fs, u, 0, yR + 0.04), 0.09, 6), fid);
      }
    }
  };

  /* 19) Elevated Structural Helipad Deck (Aiming Circle, Crisp H, Safety Net Apron & Approach Beacons) */
  const putRoofHelipadDeck = (cx, cz, yaw, yBase, size = 15, opts = {}) => {
    const { fid = -1 } = opts;
    const R = size * 0.5;
    const fh = frame(cx, cz, yaw);
    /* Steel support columns + structural deck platform */
    for (const su of [-R * 0.65, R * 0.65]) {
      for (const sv of [-R * 0.65, R * 0.65]) {
        LMK.put(matDarkCharc, cyl(...fh.P(su, sv), yBase - 0.15, 1.45, 0.28, 0.26, 8), fid);
      }
    }
    LMK.put(matHeliPad,   cyl(cx, cz, yBase + 1.18, 0.36, R, R, 24), fid);
    /* Perimeter cantilevered steel safety net apron */
    LMK.put(matAluGalv,   cyl(cx, cz, yBase + 1.12, 0.10, R + 1.15, R + 0.95, 24), fid);
    /* Yellow aiming circle + crisp white H markings */
    LMK.put(spbuYel,      cyl(cx, cz, yBase + 1.54, 0.04, R * 0.78, R * 0.78, 24), fid);
    LMK.put(matHeliPad,   cyl(cx, cz, yBase + 1.56, 0.04, R * 0.66, R * 0.66, 24), fid);
    const hS = R * 0.56;
    LMK.put(matMarkWhite, box(fh, -hS * 0.42, 0, yBase + 1.60, hS * 0.24, 0.04, hS * 1.35), fid);
    LMK.put(matMarkWhite, box(fh,  hS * 0.42, 0, yBase + 1.60, hS * 0.24, 0.04, hS * 1.35), fid);
    LMK.put(matMarkWhite, box(fh,  0,         0, yBase + 1.60, hS * 0.92, 0.04, hS * 0.26), fid);
    /* Corner safety beacon stanchions */
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      LMK.put(k % 2 === 0 ? spbuYel : matDkiGreen, cyl(cx + Math.cos(a) * (R + 0.3), cz + Math.sin(a) * (R + 0.3), yBase + 1.48, 0.35, 0.14, 0.14, 6), fid);
    }
  };

  /* 20) Rooftop Perimeter BMU Maintenance Track, Stair Overrun & Safety Rail */
  const putRoofMaintenanceWalkway = (cx, cz, yaw, yBase, W = 20, D = 14, opts = {}) => {
    const { withBmuArm = true, fid = -1 } = opts;
    if (W < 6 || D < 5) return;
    const fw = frame(cx, cz, yaw);
    /* Perimeter paved maintenance walkway strips + twin galvanized BMU crane rails */
    const ww = 1.35;
    LMK.put(matPaveGran, box(fw, 0, -D * 0.5 + ww * 0.5, yBase + 0.04, W, 0.08, ww), fid);
    LMK.put(matPaveGran, box(fw, 0,  D * 0.5 - ww * 0.5, yBase + 0.04, W, 0.08, ww), fid);
    LMK.put(matPaveGran, box(fw, -W * 0.5 + ww * 0.5, 0, yBase + 0.04, ww, 0.08, D - ww * 2), fid);
    LMK.put(matPaveGran, box(fw,  W * 0.5 - ww * 0.5, 0, yBase + 0.04, ww, 0.08, D - ww * 2), fid);
    /* Twin BMU steel guide rails inset along perimeter */
    for (const rOff of [0.35, 0.95]) {
      LMK.put(matAluGalv, box(fw, 0, -D * 0.5 + rOff, yBase + 0.14, W - rOff * 2, 0.09, 0.08), fid);
      LMK.put(matAluGalv, box(fw, 0,  D * 0.5 - rOff, yBase + 0.14, W - rOff * 2, 0.09, 0.08), fid);
      LMK.put(matAluGalv, box(fw, -W * 0.5 + rOff, 0, yBase + 0.14, 0.08, 0.09, D - rOff * 2), fid);
      LMK.put(matAluGalv, box(fw,  W * 0.5 - rOff, 0, yBase + 0.14, 0.08, 0.09, D - rOff * 2), fid);
    }
    /* Parked BMU facade-cleaning gondola davit crane at one corner */
    if (withBmuArm && W >= 10 && D >= 8) {
      const bu = -W * 0.5 + 0.65, bv = -D * 0.5 + 0.65;
      LMK.put(spbuYel,      box(fw, bu, bv, yBase + 0.18, 1.35, 0.85, 1.35), fid);
      LMK.put(matDarkCharc, cyl(...fw.P(bu, bv), yBase + 1.02, 1.45, 0.20, 0.16, 8), fid);
      if (tubeBetween) {
        LMK.put(matAluGalv, tubeBetween(P3(fw, bu, bv, yBase + 2.35), P3(fw, bu + 3.4, bv + 1.8, yBase + 3.25), 0.11, 6), fid);
      }
    }
  };

  /* 21) Multi-Layer Tropical Groundcover & Ornamental Shrub Bed (Layers 1 & 2 complementing physical trees!) */
  const putMultiLayerGreenPatch = (cx, cz, yaw, L = 14, W = 7, opts = {}) => {
    const { withBollards = true, withBench = false, fid = -1 } = opts;
    if (L < 3 || W < 2) return;
    const fg = frame(cx, cz, yaw);
    /* Layer 1: Low andesite garden curb + contoured tropical turf berm */
    LMK.put(stoneLM, box(fg, 0, 0, -0.15, L + 0.45, 0.36, W + 0.45), fid);
    LMK.put(matLawn, box(fg, 0, 0,  0.19, L, 0.12, W), fid);
    /* Layer 2: Organic staggered tropical shrub mounds (dark & lime foliage clusters) */
    const nClust = Math.max(2, Math.floor(L / 2.9));
    for (let i = 0; i < nClust; i++) {
      const t = nClust === 1 ? 0 : (i / (nClust - 1)) - 0.5;
      const u = t * (L - 2.0);
      const v = (h01(cx + i * 3.7, cz) - 0.5) * Math.max(0.5, W - 2.0);
      const r1 = 0.72 + h01(cx + u, cz + v) * 0.55;
      const h1 = 0.52 + h01(cz + v, cx + u) * 0.48;
      LMK.put(i % 2 === 0 ? matLeafD : matLeafL, cyl(...fg.P(u, v), 0.26, h1, r1, r1 * 0.65, 8), fid);
      /* Secondary pastel tropical flowering cluster (bougainvillea coral, frangipani cream, lavender, sage mint) */
      const r2 = r1 * 0.60;
      const flMat = PASTEL_FLORALS[i % PASTEL_FLORALS.length];
      LMK.put(flMat, cyl(...fg.P(u + 0.42, v * 0.55), 0.26 + h1 * 0.58, h1 * 0.54, r2, r2 * 0.46, 7), fid);
    }
    if (withBollards && L >= 8) {
      for (const su of [-L * 0.42, 0, L * 0.42]) {
        const [bx, bz] = fg.P(su, W * 0.5 + 0.36);
        LMK.put(matDarkCharc,   cyl(bx, bz, -0.15, 0.92, 0.08, 0.075, 6), fid);
        LMK.put(matPastelCream, cyl(bx, bz,  0.74, 0.10, 0.082, 0.082, 6), fid);
      }
    }
    if (withBench && L >= 8) {
      putBenchAndBins(...fg.P(0, W * 0.5 + 0.85), yaw, 0.16, fid);
    }
  };

  /* 22) Formal Pastel Tropical Floral Parterre Border Bed (Curbed Low Hedge + Layered Pastel Blooms + Uplights) */
  const putFloralParterreBed = (cx, cz, yaw, L = 12, W = 3.2, opts = {}) => {
    const { fid = -1 } = opts;
    if (L < 3 || W < 1.4) return;
    const fp = frame(cx, cz, yaw);
    LMK.put(matAndesite, box(fp, 0, 0, -0.15, L + 0.36, 0.38, W + 0.36), fid);
    LMK.put(matLawn,     box(fp, 0, 0,  0.22, L, 0.08, W), fid);
    /* Crisp manicured dark-green perimeter boxwood hedge framing soft pastel flowering inner ribbon */
    LMK.put(matLeafD, box(fp, 0, 0, 0.28, L - 0.3, 0.42, W - 0.3), fid);
    const nFl = Math.max(3, Math.floor((L - 1.0) / 1.9));
    for (let i = 0; i < nFl; i++) {
      const u = -(L - 2.0) * 0.5 + (nFl === 1 ? 0 : (i / (nFl - 1)) * (L - 2.0));
      const flMat = PASTEL_FLORALS[i % PASTEL_FLORALS.length];
      LMK.put(flMat, cyl(...fp.P(u, 0), 0.62, 0.36, Math.min(0.85, W * 0.34), Math.min(0.62, W * 0.25), 7), fid);
    }
    for (const su of [-L * 0.44, L * 0.44]) {
      const [bx, bz] = fp.P(su, W * 0.5 + 0.30);
      LMK.put(matDarkCharc,   cyl(bx, bz, -0.15, 0.84, 0.07, 0.065, 6), fid);
      LMK.put(matPastelCream, cyl(bx, bz,  0.66, 0.09, 0.072, 0.072, 6), fid);
    }
  };

  /* 23) Authentic Jakarta Civic / Luxury Perimeter Fence Wall (Andesite Plinth + Masonry Piers + Black Iron Pickets + Gate Option) */
  const putCompoundFenceSegment = (ax, az, bx, bz, opts = {}) => {
    const {
      pierMat = matPlasterW,
      railMat = matDarkCharc,
      pierSpacing = 6.0,
      fenceH = 2.05,
      withHedge = true,
      gateGapCenter = null,
      gateGapW = 6.5,
      fid = -1,
    } = opts;
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 3) return;
    const ang = Math.atan2(bz - az, bx - ax);
    const ff = frame((ax + bx) * 0.5, (az + bz) * 0.5, ang);
    const nBays = Math.max(1, Math.round(L / pierSpacing));
    const bayL = L / nBays;
    const inGate = u => gateGapCenter !== null && Math.abs(u - gateGapCenter) < gateGapW * 0.5;
    for (let i = 0; i <= nBays; i++) {
      const u = -L * 0.5 + i * bayL;
      const isGatePost = gateGapCenter !== null && Math.abs(Math.abs(u - gateGapCenter) - gateGapW * 0.5) < bayL * 0.6;
      if (inGate(u) && !isGatePost) continue;
      const pS = isGatePost ? 0.68 : 0.44;
      const pH = isGatePost ? fenceH + 0.55 : fenceH + 0.16;
      LMK.put(matAndesite, box(ff, u, 0, -0.15, pS + 0.14, 0.52, pS + 0.14), fid);
      LMK.put(pierMat,     box(ff, u, 0,  0.35, pS, pH - 0.35, pS), fid);
      LMK.put(matAndesite, box(ff, u, 0,  pH,   pS + 0.12, 0.14, pS + 0.12), fid);
      if (isGatePost) {
        LMK.put(matPastelCream, box(ff, u, 0, pH + 0.14, 0.28, 0.28, 0.28), fid);
      }
      if (i < nBays) {
        const uMid = u + bayL * 0.5;
        if (inGate(uMid)) continue;
        /* Solid low masonry dwarf wall + top/bottom wrought-iron rails + vertical picket bars */
        LMK.put(matAndesite, box(ff, uMid, 0, -0.15, bayL - pS * 0.5, 0.72, 0.28), fid);
        LMK.put(pierMat,     box(ff, uMid, 0,  0.54, bayL - pS * 0.5, 0.16, 0.34), fid);
        LMK.put(railMat,     box(ff, uMid, 0,  0.84, bayL - pS * 0.5, 0.08, 0.08), fid);
        LMK.put(railMat,     box(ff, uMid, 0,  fenceH - 0.12, bayL - pS * 0.5, 0.08, 0.08), fid);
        const nPick = Math.max(3, Math.floor((bayL - 0.6) / 0.55));
        for (let k = 1; k < nPick; k++) {
          const pu = u + (k / nPick) * bayL;
          LMK.put(railMat, box(ff, pu, 0, 0.72, 0.05, fenceH - 0.78, 0.05), fid);
        }
        if (withHedge) {
          LMK.put(matLeafD, box(ff, uMid, -0.58, 0.10, bayL - 0.4, 0.85, 0.68), fid);
          LMK.put(PASTEL_FLORALS[i % PASTEL_FLORALS.length], box(ff, uMid, -0.58, 0.92, bayL * 0.55, 0.18, 0.38), fid);
        }
      }
    }
  };

  /* 24) Coherent Jakarta Boulevard Sidewalk & Curb Promenade (Granite Paving, Kanstin Curb, Tactile Strip, Tree Pits, Bollards, Lamps & Benches) */
  const putBoulevardSidewalkSuite = (ax, az, bx, bz, opts = {}) => {
    const { side = 1, walkW = 4.2, withPits = true, withBenches = true, fid = -1 } = opts;
    const L = Math.hypot(bx - ax, bz - az);
    if (L < 6) return;
    const ang = Math.atan2(bz - az, bx - ax);
    const fs = frame((ax + bx) * 0.5, (az + bz) * 0.5, ang);
    /* Grounded andesite kanstin curb + granite promenade slab + yellow tactile guidance band */
    LMK.put(matAndesite, box(fs, 0, side * 0.22, -0.15, L, 0.46, 0.44), fid);
    LMK.put(matPaveGran, box(fs, 0, side * (walkW * 0.5 + 0.18), -0.10, L, 0.38, walkW), fid);
    LMK.put(spbuYel,     box(fs, 0, side * (walkW * 0.44), 0.275, L - 1.0, 0.03, 0.34), fid);
    /* Rhythmically spaced bollards, twin-globe lamps, recessed stone tree pits & benches */
    const nSeg = Math.max(1, Math.floor(L / 14.0));
    for (let i = 0; i <= nSeg; i++) {
      const u = -L * 0.46 + (nSeg === 0 ? 0 : (i / nSeg) * L * 0.92);
      const [bx0, bz0] = fs.P(u, side * 0.58);
      LMK.put(matDarkCharc,   cyl(bx0, bz0, 0.22, 0.85, 0.09, 0.085, 8), fid);
      LMK.put(matPastelCream, cyl(bx0, bz0, 1.02, 0.08, 0.092, 0.092, 8), fid);
      if (i % 2 === 0 && i < nSeg) {
        const [lx, lz] = fs.P(u + 3.2, side * 0.92);
        putHeritageLamp(lx, lz, 0.26, ang, fid);
      }
      if (withPits && i < nSeg) {
        const uPit = u + 7.0;
        if (Math.abs(uPit) < L * 0.44) {
          LMK.put(matAndesite, box(fs, uPit, side * 1.15, 0.26, 2.2, 0.12, 2.2), fid);
          LMK.put(matLawn,     box(fs, uPit, side * 1.15, 0.34, 1.75, 0.06, 1.75), fid);
        }
      }
      if (withBenches && i % 2 === 1 && i < nSeg) {
        const [bnx, bnz] = fs.P(u + 3.5, side * (walkW - 0.85));
        putBenchAndBins(bnx, bnz, ang + (side > 0 ? Math.PI : 0), 0.28, fid);
      }
    }
  };

  /* 25) Authentic Jakarta Cantilevered APILL Traffic Signal Mast Arm — synced 1:1 with authoritative JunctionController! */
  const putJakartaApillSignal = (x, z, yaw, opts = {}) => {
    const { armLen = 5.2, poleH = 6.2, fid = -1 } = opts;
    /* Delegate to live GPU-instanced authoritative APILL system whenever available (zero static decorative fake traffic lights!) */
    if (ctx.apillRegistry && ctx.apillRegistry.attachLandmarkApill(x, z, yaw, { armLen, poleH })) {
      return;
    }
    /* Headless/unit-test structural fallback (no static all-3-lit fake lenses) */
    const fa = frame(x, z, yaw);
    LMK.put(matAndesite,  cyl(x, z, -0.15, 0.52, 0.34, 0.28, 8), fid);
    LMK.put(matAluGalv,   cyl(x, z,  0.34, poleH, 0.14, 0.11, 8), fid);
    LMK.put(matDarkCharc, cyl(x, z,  0.34, 1.35, 0.155, 0.145, 8), fid);
    LMK.put(matAluGalv, box(fa, armLen * 0.5, 0, poleH - 0.12, armLen + 0.35, 0.14, 0.14), fid);
    LMK.put(matAluGalv, tubeBetween(P3(fa, 0.10, 0, poleH - 1.35), P3(fa, Math.min(2.1, armLen * 0.42), 0, poleH - 0.12), 0.055, 6), fid);
    LMK.put(matDarkCharc, box(fa, armLen * 0.82, 0, poleH - 0.52, 1.35, 0.44, 0.34), fid);
    LMK.put(matDarkCharc, box(fa, 0.22, 0.22, 3.65, 0.42, 1.32, 0.34), fid);
    LMK.put(matDarkCharc, box(fa, -0.22, 0, 2.35, 0.32, 0.58, 0.26), fid);
    LMK.put(matDkiGreen,  box(fa, armLen * 0.34, 0.14, poleH + 0.12, 2.15, 0.42, 0.08), fid);
  };

  /* 26) Indonesian CBD/Highway Overhead Tubular Truss Wayfinding Gantry (RPPJ green/blue signboards + optional clearance bar) */
  const gantryRoads = () => {
    if (!ctx._gantryRoads) {
      const bs = ctx.REC.b.map(b => ctx.pts2(b.r[0])).filter(l => l.length > 2), bsGrid = new Map();
      /* 160 m cells keyed by each ring's first vertex: the inBldg window is +-160 m around that vertex, so 3x3 cells cover it. */
      for (const l of bs) { const k = Math.floor(l[0][0] / 160) * 65536 + Math.floor(l[0][1] / 160); let c = bsGrid.get(k); if (!c) bsGrid.set(k, c = []); c.push(l); }
      ctx._gantryRoads = { bsGrid, roads: ctx.REC.r.map(r => ({ id: r.id, w: r.w || 3, c: r.c, n: r.n, o: r.o, ly: r.ly, l: ctx.pts2(r.p) })), bs, done: [] }; }
    return ctx._gantryRoads;
  };
  const signMat = () => ctx.mk3DSignWhite ||= mk3DChannelMat(ctx.patch, ctx.rep, 'rppjWh', 0xf6f8f4, 'vec3(0.75, 0.8, 0.75)');
  /* One board facing (nx, nz): green panel, white border, a sculpted arrow and street name on every row */
  const putDirectionBoard = (x, z, y0, nx, nz, w, lines, fid) => {
    const signWhite = signMat(), f = frame(x, z, Math.atan2(-nx, nz)), rows = Math.max(1, lines.length), rh = 0.66, h = rows * rh + 0.3;
    LMK.put(matDarkCharc, box(f, 0, 0.12, y0 - 0.05, w + 0.14, h + 0.1, 0.12), fid); LMK.put(signWhite, box(f, 0, 0.19, y0, w, h, 0.05), fid); LMK.put(matDkiGreen, box(f, 0, 0.21, y0 + 0.06, w - 0.12, h - 0.12, 0.05), fid);
    lines.forEach((l, i) => {
      const y = y0 + h - 0.15 - (i + 0.5) * rh, room = w - 1.15, ch = Math.min(0.36, room / measure3DText(l.text, 1, 0.1)), tw = measure3DText(l.text, ch, 0.1);
      const sh = new THREE.Shape([[0, 0.25], [0.22, 0], [0.085, 0], [0.085, -0.25], [-0.085, -0.25], [-0.085, 0], [-0.22, 0]].map(p => new THREE.Vector2(...p)));
      const turn = { '↑': 0, '←': Math.PI / 2, '→': -Math.PI / 2 }[l.arrow] ?? 0, [ax, az] = f.P(-w / 2 + 0.5, 0.235), [tx, tz] = f.P(-w / 2 + 0.92 + tw / 2, 0.235);
      LMK.put(signWhite, new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }).rotateZ(turn).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz))).translate(ax, y, az), fid);
      put3DText(LMK, signWhite, l.text, tx, y - ch / 2, tz, nx, nz, ch, 0.04, fid, 0.1, 0.02);
    });
    LMK.put(matDarkCharc, box(f, 0, 0.5, y0 - 0.18, w * 0.7, 0.07, 0.12), fid);
  };
  /* snap: move the portal onto the nearest carriageway, posts on both shoulders. Without it the portal keeps its spot and only reads its streets from the map. */
  const putWayfindingGantryRPPJ = (x, z, yaw, spanW = 13.5, opts = {}) => {
    const { clearH = 5.4, withClearanceBar = false, fid = -1, snap = true } = opts, G = gantryRoads();
    const inBldg = (a, b) => {
      const gi = Math.floor(a / 160), gj = Math.floor(b / 160);
      for (let i = gi - 1; i <= gi + 1; i++) for (let j = gj - 1; j <= gj + 1; j++) {
        const cell = G.bsGrid.get(i * 65536 + j);
        if (cell) for (const l of cell) if (Math.abs(l[0][0] - a) < 160 && Math.abs(l[0][1] - b) < 160 && pointIn(l, a, b)) return 0;
      }
      return 9;
    };
    const plan = planGantry(G.roads, x, z, inBldg);
    if (snap) { if (!plan || G.done.some(q => Math.hypot(q[0] - plan.x, q[1] - plan.z) < 70)) return null; G.done.push([plan.x, plan.z]); }
    const span = snap ? plan.span : spanW, fg = snap ? frame(plan.x, plan.z, plan.yaw) : frame(x, z, yaw), half = span / 2;
    for (const sd of [-1, 1]) {
      const [px, pz] = fg.P(sd * half, 0);
      LMK.put(matAndesite, box(fg, sd * half, 0, -0.15, 0.95, 0.72, 0.95), fid); LMK.put(matAluGalv, cyl(px, pz, 0.52, clearH + 1.9, 0.22, 0.17, 10), fid);
      for (let k = 0; k < 4; k++) LMK.put(k % 2 ? matDarkCharc : spbuYel, cyl(px, pz, 0.55 + k * 0.4, 0.4, 0.245, 0.245, 10), fid);
    }
    for (const y of [0.3, 1.5]) for (const v of [-0.3, 0.3]) LMK.put(matAluGalv, box(fg, 0, v, clearH + y, span + 0.5, 0.12, 0.12), fid);
    const n = Math.max(4, Math.round(span / 1.5));
    for (let i = 0; i <= n; i++) { const u = -half + i / n * span; LMK.put(matAluGalv, box(fg, u, 0, clearH + 0.3, 0.09, 1.3, 0.7), fid); }
    const boards = snap ? plan.boards : plan ? [-1, 1].map(s => ({ x, z, nx: fg.v[0] * s, nz: fg.v[1] * s, lines: plan.boards[0].lines, w: Math.min(5, span * 0.6) })) : [];
    for (const b of boards) if (b.lines.length) putDirectionBoard(b.x + b.nx * 0.32, b.z + b.nz * 0.32, clearH + 0.05, b.nx, b.nz, b.w, b.lines, fid);
    if (withClearanceBar) {
      const nS = Math.max(6, Math.round((span - 1.2) / 0.95)), sW = (span - 1.2) / nS;
      for (let i = 0; i < nS; i++) LMK.put(i % 2 === 0 ? spbuYel : matDarkCharc, box(fg, -(span - 1.2) * 0.5 + (i + 0.5) * sW, 0.18, clearH - 0.48, sW - 0.02, 0.34, 0.14), fid);
    }
    return plan;
  };

  /* 27) Photo-Verified Matte-Black Granite SCBD Corner District Monument Wall (sculpted 3D geometric batik-diamond crest!) */
  const putScbdCornerMonolith = (x, z, yaw, opts = {}) => {
    const { width = 5.8, height = 3.85, fid = -1 } = opts;
    const fm = frame(x, z, yaw);
    LMK.put(matAndesite,  box(fm, 0, 0, -0.15, width + 0.85, 0.58, 1.45), fid);
    LMK.put(matDarkCharc, box(fm, 0, 0,  0.42, width,        height, 0.72), fid);
    LMK.put(matAluGalv,   box(fm, 0, 0,  0.42 + height, width + 0.14, 0.14, 0.82), fid);
    /* Sculpted 3D silver SCBD batik-diamond emblem on BOTH front (+v) and rear (-v) monument faces */
    const yE = 0.42 + height * 0.66;
    for (const sd of [-1, 1]) {
      const fv = sd * 0.40;
      const rSq = 0.76;
      LMK.put(matAluGalv, box(fm, 0, fv, yE - rSq, rSq * 2.0, 0.10, 0.12), fid);
      LMK.put(matAluGalv, box(fm, 0, fv, yE + rSq, rSq * 2.0, 0.10, 0.12), fid);
      LMK.put(matAluGalv, box(fm, -rSq, fv, yE - rSq, 0.10, rSq * 2.0, 0.12), fid);
      LMK.put(matAluGalv, box(fm, +rSq, fv, yE - rSq, 0.10, rSq * 2.0, 0.12), fid);
      const pts = [[0, rSq * 0.88], [rSq * 0.88, 0], [0, -rSq * 0.88], [-rSq * 0.88, 0]];
      for (let k = 0; k < 4; k++) {
        const a = pts[k], b = pts[(k + 1) % 4];
        LMK.put(matAluGalv, tubeBetween(P3(fm, a[0], fv, yE + a[1]), P3(fm, b[0], fv, yE + b[1]), 0.055, 6), fid);
      }
      LMK.put(goldM || matPastelCream, box(fm, 0, fv, yE - 0.16, 0.32, 0.32, 0.14), fid);
      /* Bold silver bar representing SCBD emblem underline */
      LMK.put(matWhiteClean, box(fm, 0, fv, 0.42 + height * 0.22, width * 0.46, 0.12, 0.10), fid);
    }
    /* Manicured tropical planter hedge collar hugging monument base */
    LMK.put(matLeafD, box(fm, 0, 0.88, 0.10, width + 0.5, 0.62, 0.72), fid);
    LMK.put(matPastelLav, box(fm, 0, 0.88, 0.70, width * 0.72, 0.18, 0.42), fid);
  };

  /* 28) Authentic Jakarta Roadside Stormwater Grate, PLN Feeder Cabinet, Fire Hydrant & CCTV Utility Suite */
  const putStreetDrainageAndUtility = (x, z, yaw, opts = {}) => {
    const { withCabinet = true, withHydrant = true, withCctv = false, fid = -1 } = opts;
    const fu = frame(x, z, yaw);
    /* Slatted dark-iron stormwater curb-inlet drainage grate flush with gutter */
    LMK.put(matAndesite,  box(fu, 0, -0.35, -0.02, 2.05, 0.10, 0.56), fid);
    LMK.put(matDarkCharc, box(fu, 0, -0.35,  0.07, 1.85, 0.04, 0.42), fid);
    for (let u = -0.78; u <= 0.79; u += 0.26) {
      LMK.put(matAluGalv, box(fu, u, -0.35, 0.095, 0.06, 0.025, 0.36), fid);
    }
    if (withCabinet) {
      /* Compact dark-grey / green PLN electrical feeder cabinet tucked back on sidewalk verge */
      LMK.put(matAndesite, box(fu, -1.2, 0.95, -0.15, 1.25, 0.38, 0.78), fid);
      LMK.put(matCoolGrey, box(fu, -1.2, 0.95,  0.22, 1.08, 1.38, 0.62), fid);
      LMK.put(matDkiGreen, box(fu, -1.2, 0.95,  1.58, 1.16, 0.10, 0.68), fid);
      LMK.put(spbuYel,     box(fu, -1.2, 0.62,  1.05, 0.24, 0.22, 0.05), fid);
    }
    if (withHydrant) {
      const [hx, hz] = fu.P(+1.25, 0.72);
      LMK.put(spbuRed,     cyl(hx, hz, 0.18, 0.76, 0.14, 0.12, 8), fid);
      LMK.put(spbuRed,     cyl(hx, hz, 0.92, 0.16, 0.16, 0.07, 8), fid);
      LMK.put(matAluGalv,  box(fu, +1.25, 0.72, 0.68, 0.36, 0.10, 0.10), fid);
    }
    if (withCctv) {
      const [cx0, cz0] = fu.P(0, 1.05);
      LMK.put(matAluGalv,   cyl(cx0, cz0, -0.15, 5.4, 0.08, 0.06, 8), fid);
      LMK.put(matWhiteClean,box(fu, 0.28, 1.05, 5.15, 0.42, 0.16, 0.18), fid);
    }
  };

  /* 29) Modern SCBD Architectural Double-Post Matte-Black Boulevard Streetlamp (verified Jl. Senopati / ASHTA Street View!) */
  const putScbdDoublePostLamp = (x, z, yaw, opts = {}) => {
    const { height = 5.8, fid = -1 } = opts;
    const fl = frame(x, z, yaw);
    LMK.put(matAndesite,  box(fl, 0, 0, -0.15, 0.92, 0.56, 0.46), fid);
    LMK.put(matDarkCharc, box(fl, -0.24, 0, 0.38, 0.12, height, 0.12), fid);
    LMK.put(matDarkCharc, box(fl, +0.24, 0, 0.38, 0.12, height, 0.12), fid);
    LMK.put(matDarkCharc, box(fl, 0, 0, height - 0.10, 0.95, 0.12, 0.16), fid);
    LMK.put(matDarkCharc, box(fl, 0, 0, height - 0.75, 0.62, 0.09, 0.12), fid);
    LMK.put(matDarkCharc, box(fl, 0, +0.62, height + 0.02, 0.24, 0.10, 1.35), fid);
    LMK.put(matWhiteClean,box(fl, 0, +0.86, height - 0.04, 0.18, 0.06, 0.78), fid);
  };

  return {
    putHeritageLamp,
    putPlanterBox,
    putBenchAndBins,
    putKaliEmbankment,
    putPintuAirGantry,
    putCanalFootbridge,
    putGapuraKampung,
    putPosKamling,
    putParkirGateAndMotoShelter,
    putHalteFeeder,
    putTamanRPTRA,
    putBilikAtmAndKiosk,
    putGarduPLN,
    putWudhuPavilion,
    putOffStreetParkingBay,
    putRoofMepYard,
    putRoofSkyGarden,
    putRoofSolarArray,
    putRoofPoolAndCourt,
    putRoofSkylightAtrium,
    putRoofHelipadDeck,
    putRoofMaintenanceWalkway,
    putMultiLayerGreenPatch,
    putFloralParterreBed,
    putCompoundFenceSegment,
    putBoulevardSidewalkSuite,
    putJakartaApillSignal,
    putWayfindingGantryRPPJ,
    putScbdCornerMonolith,
    putStreetDrainageAndUtility,
    putScbdDoublePostLamp,
  };
}
