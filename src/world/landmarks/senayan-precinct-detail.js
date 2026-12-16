import { parkVehicle } from '../../sim/parked-cars.js';
import * as THREE from 'three';
import {
  PLINTH_EMBED_Y,
  dominantWallAngle,
  safeRoofBox,
  tubeBetween,
  strutBetween,
} from '../arch/tectonic-kernel.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { put3DText, put3DTextOnRing } from './text-3d.js';
import {
  PINTU_SATU_SPINE,
  CITIUS_GATEWAY_ARCH,
  SENAYAN_INTERNAL_CORRIDORS,
  SENAYAN_PARKING_LOT_ZONES,
  SENAYAN_SURFACE_PARKING_LOTS,
  SPARK_EAST_LOT_POLY,
} from './senayan-precinct-plan.js';

/**
 * FULL SENAYAN PRECINCT — PREVIOUSLY GENERIC BUILDINGS + COMPLETE CORRIDOR STREETSCAPE
 * ------------------------------------------------------------------------------------
 * Grounded in May 2025 Google Street View (`SV-SEN-01..09`) & 2026 Satellite (`SAT-SEN-01..06`):
 *  1) 12 newly owned (`own: true`) bespoke Senayan buildings (zero collisions with existing modules):
 *     - ARTOTEL Gelora Senayan Jakarta (`w119772921`, 68 m): crisp white rectilinear tower,
 *       staggered dark vertical/square window grid, white chevron glass portal, broad porte-cochere,
 *       NW turquoise pool & tennis court, rooftop MEP/lounge & TRUE 3D `ARTOTEL GELORA SENAYAN`!
 *     - Masjid Jami' Al-Bina GBK (`w755282394`): two-level white pointed-arch Islamic colonnade
 *       courtyard mosque + blue-and-white diamond-patterned octagonal dome + TRUE 3D `MASJID AL-BINA`!
 *     - PPK GBK (`w119772934`, 42 m): iconic dark-brown 2-tier pyramidal Joglo front pavilion (`BUNKR`),
 *       stone retaining wall, white flagpoles, TRUE 3D red `GBK` monument + white/blue office tower!
 *     - Wisma Fajar (`w119772933`, 38.5 m) & 8 adjacent Pintu Satu / Masjid Al-Bina / GBK buildings!
 *  2) Complete Senayan Road Corridors, Parking Systems, Lighting & Landscaping:
 *     - Iconic white steel `CITIUS ALTIUS FORTIUS` gateway arch spanning Jl. Pintu Satu Senayan!
 *     - Full Jl. Pintu Satu Senayan boulevard (red-grey brick sidewalk, yellow tactile strip,
 *       green bike lane, Jersey-barrier grass median, black GBK fence, dark-grey PJU lamps, palms).
 *     - Full Plaza Senayan East/North/South internal ring road, Jl. Tinju, Jl. New Delhi & Jl. Jakarta
 *       5-globe vintage dark-green lamps & warm bollards (eliminating the pitch-black night void!),
 *       shaded conblock surface parking lots with parked vehicles, ticket kiosks, boom barriers & `P` signs!
 *
 * Zero new `patch()` shader keys; 100% deterministic; every `own: true` entry paired 1:1 with `addDet`.
 */

export const SENAYAN_PRECINCT_CURATION = {
  w119772921: { n: 'ARTOTEL Gelora Senayan Jakarta', h: 68.0, st: 2, t: 'hotel', own: true, note: 'Hotel 17 lantai ARTOTEL Gelora Senayan berfasad putih berjendela kotak ritmis, portal chevron kaca, porte-cochere lebar, kolam renang & lapangan tenis NW serta huruf 3D ARTOTEL GELORA SENAYAN.' },
  w755282394: { n: "Masjid Jami' Al-Bina GBK Senayan", h: 11.5, st: 2, t: 'mosque', own: true, note: "Masjid Jami' Al-Bina Kompleks GBK berkolonade lengkung runcing putih 2 lantai, kubah motif wajik biru-putih & pelataran plaza batu." },
  w119772934: { n: 'Pusat Pengelolaan Komplek Gelora Bung Karno (PPKGBK)', h: 42.0, st: 2, t: 'government_office', own: true, note: 'Kompleks PPKGBK Jl. Pintu Satu Senayan: paviliun depan beratap Joglo limasan cokelat gelap bertingkat (BUNKR), dinding batu alam, tiang bendera, huruf 3D GBK merah & gedung kantor putih-biru.' },
  w119772933: { n: 'Wisma Fajar Senayan', h: 38.5, st: 1, t: 'hotel', own: true, note: 'Wisma & perkantoran modern Wisma Fajar di Jl. Pintu Satu Senayan berfasad batu terang, kaca gelap reses, kanopi masuk & huruf 3D WISMA FAJAR.' },
  w228318509: { n: 'Gedung Perkantoran Jl. Pintu Satu Timur', h: 38.5, st: 1, t: 'office', own: true, note: 'Gedung perkantoran 10 lantai koridor Jl. Pintu Satu Senayan berfasad sirip beton putih, kaca reses 4 sisi & atap MEP tersaring.' },
  w436509170: { n: 'Paviliun Administrasi KONI / GBK', h: 8.5, st: 1, t: 'government_office', own: true, note: 'Paviliun administrasi & operasional GBK/KONI beratap limasan cokelat-terakota & serambi kolom krem.' },
  w506905250: { n: 'Kantin Serbaguna & Paviliun Taman GBK', h: 8.0, st: 1, t: 'commercial', own: true, note: 'Paviliun kuliner & Kantin Serbaguna GBK beratap limasan tropis lebar & teras teduh di tepi parkir Jl. Tinju.' },
  w506905252: { n: 'Paviliun Layanan & Pos Keamanan Jl. New Delhi', h: 5.8, st: 1, t: 'commercial', own: true, note: 'Paviliun layanan operasional & pos keamanan koridor Jl. New Delhi berkanopi masuk & atap limasan rapi.' },
  w755282389: { n: 'Balai Serbaguna Timur Masjid Al-Bina GBK', h: 11.5, st: 1, t: 'public', own: true, note: 'Gedung aula & balai kegiatan Kompleks Masjid Al-Bina GBK berfasad kolom putih, kaca gelap reses & atap limasan tropis.' },
  w755282391: { n: 'Paviliun Wudhu & Utilitas Masjid Al-Bina', h: 5.5, st: 1, t: 'public', own: true, note: 'Paviliun wudhu & fasilitas jamaah putih berteralis arsitektural di pelataran selatan Masjid Al-Bina.' },
  w755282392: { n: 'Paviliun Perpustakaan & Sekretariat Al-Bina', h: 5.8, st: 1, t: 'public', own: true, note: 'Paviliun sekretariat & ruang kajian beratap limasan di tepi barat pelataran Masjid Al-Bina.' },
  w755282393: { n: 'Gedung Penunjang Kompleks Al-Bina GBK', h: 8.2, st: 1, t: 'public', own: true, note: 'Gedung penunjang 2 lantai koridor utara Jl. Pintu Satu Senayan beratap limasan terakota & serambi putih.' },
};

export function initSenayanPrecinctDetail(ctx) {
  const { frame, hip, safeInset, hollowParapet, polyLimasan } = ctx.LK;
  const {
    LMK, addDet, addFeat, archGlassPBR, archSolidPBR, box, cyl, edges, ext,
    matAndesite, matCyanGlass, matTerra, matWhiteClean, spireM, stoneLM, woodLM,
  } = ctx;

  const roadIdx = getRoadCorridorIntel(ctx);
  const jup = createJakartaUrbanProps(ctx);

  // Tight sterile rects ONLY over curated parking bays & Masjid Al-Bina plaza so Stage-1 trees render freely!
  ctx.CUSTOM_STERILE_RECTS = ctx.CUSTOM_STERILE_RECTS || [];
  ctx.CUSTOM_STERILE_RECTS.push(
    [-2992, -2942, 4565, 4748], // Plaza Senayan East conblock parking lot
    [-2926, -2842, 4348, 4432], // Gedung Serbaguna surface lot
    [-2856, -2796, 4150, 4216], // Masjid Al-Bina stone plaza
    [-3125, -3040, 4856, 4912], // STC / Panin shared parking lot
  );

  /* Shared PBR Materials (ZERO new literal patch() keys!) */
  const matWhite     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf0efe9, roughness: 0.42, metalness: 0.05 }), 'spWht',  { scale: 0.34, wetK: 0.18 });
  const matCream     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe3dccb, roughness: 0.50, metalness: 0.04 }), 'spCrm',  { scale: 0.36, wetK: 0.20 });
  const matStone     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbcb8ae, roughness: 0.68, metalness: 0.03 }), 'spStn',  { scale: 0.44, wetK: 0.24 });
  const matDarkCharc = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.46, metalness: 0.48 }), 'spChrc', { scale: 0.38, wetK: 0.18 });
  const matSilverAcp = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcbd3dc, roughness: 0.34, metalness: 0.44 }), 'spAcp',  { scale: 0.34, wetK: 0.16 });
  const matJogloBrn  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x523127, roughness: 0.68, metalness: 0.08 }), 'spJglB', { scale: 0.40, wetK: 0.24 });
  const matGbkRed    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc62c28, roughness: 0.36, metalness: 0.22 }), 'spGbkR', { scale: 0.36, wetK: 0.16 });
  const matDomeBlue  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1b64b0, roughness: 0.32, metalness: 0.28 }), 'spDmBl', { scale: 0.34, wetK: 0.14 });
  const matDomeTeal  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2896a8, roughness: 0.34, metalness: 0.24 }), 'spDmTl', { scale: 0.34, wetK: 0.14 });
  const matGold      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd4ad52, roughness: 0.30, metalness: 0.72 }), 'spGold', { scale: 0.34, wetK: 0.14 });
  const matPsLampGrn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1c4b39, roughness: 0.42, metalness: 0.50 }), 'spLmpG', { scale: 0.38, wetK: 0.16 });
  const matBikeGrn   = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0x2a8652, roughness: 0.68, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'spBkeG', { scale: 0.44, wetK: 0.22 });
  const matBrickRed  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x995343, roughness: 0.76, metalness: 0.02 }), 'spBrkR', { scale: 0.36, wetK: 0.26 });
  const matTactileY  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdfb72a, roughness: 0.58, metalness: 0.04 }), 'spTacY', { scale: 0.42, wetK: 0.18 });
  const matKanstinB  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.74, metalness: 0.04 }), 'spKstB', { scale: 0.42, wetK: 0.22 });
  const matTurf      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.88, metalness: 0.01 }), 'spTrf',  { scale: 0.36, wetK: 0.24 });
  const matHedge     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x225626, roughness: 0.84, metalness: 0.01 }), 'spHdg',  { scale: 0.52, wetK: 0.24 });
  const matPoolBlu   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1f9ec2, roughness: 0.14, metalness: 0.10 }), 'spPool', { scale: 0.30, wetK: 0.10 });
  const matCourtBlu  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x244c78, roughness: 0.76, metalness: 0.02 }), 'spCtBl', { scale: 0.42, wetK: 0.24 });
  const matCourtRed  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9c4634, roughness: 0.78, metalness: 0.02 }), 'spCtRd', { scale: 0.42, wetK: 0.24 });
  const matRoofDark  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3d424a, roughness: 0.74, metalness: 0.08 }), 'spRfDk', { scale: 0.44, wetK: 0.24 });
  const matMarkW     = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xf4f3ee, roughness: 0.56, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'spMrkW', { scale: 0.45, wetK: 0.16 });
  const matWarmLit   = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xfff3d4, emissive: new THREE.Color(0xffca72), emissiveIntensity: 0.95, roughness: 0.30, metalness: 0.05,
  }), 'spWrmL', { scale: 0.32, wetK: 0.10 });
  const matCarBlk    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x20252d, roughness: 0.26, metalness: 0.58 }), 'spCrBk', { scale: 0.32, wetK: 0.12 });
  const matCarSlv    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbac2cc, roughness: 0.28, metalness: 0.62 }), 'spCrSl', { scale: 0.32, wetK: 0.12 });
  const matCarWht    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe9ebee, roughness: 0.30, metalness: 0.36 }), 'spCrWh', { scale: 0.32, wetK: 0.12 });
  const matCarBlue   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2974c7, roughness: 0.30, metalness: 0.44 }), 'spCrBl', { scale: 0.32, wetK: 0.12 });
  const matGlassDk   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1a364a, roughness: 0.07, metalness: 0.18 }), 'spGlDk', { floorH: 3.6, bayW: 2.2, envBoost: 1.82, nightLit: 1.24 });
  const matGlassBlu  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1e4a70, roughness: 0.08, metalness: 0.18 }), 'spGlBl', { floorH: 3.5, bayW: 2.1, envBoost: 1.78, nightLit: 1.18 });
  const matGlassWrm  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x263844, roughness: 0.09, metalness: 0.14 }), 'spGlWm', { floorH: 3.4, bayW: 2.0, envBoost: 1.60, nightLit: 1.28, warmTint: true });

  const extraTrees = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
  const extraShrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);
  const addSafeTree = (x, z, sp = 11, sc = 0.92) => {
    if (roadIdx && roadIdx.isOnGroundCarriageway(x, z, 0.55)) return;
    extraTrees.push([x, z, sp, sc, 0.45, 2, 0.14]);
  };
  const addSafeShrub = (x, y, z, yaw, sx, sy, sz, r, g, b, kind = 'shrub') => {
    if (roadIdx && roadIdx.isOnGroundCarriageway(x, z, 0.22)) return;
    extraShrubs.push([x, y, z, yaw, sx, sy, sz, r, g, b, kind]);
  };

  /* Helper: Plaza Senayan 5-Globe Ornate Dark-Green Lamp Post (`SV-SEN-01/03`, step_96_shot_1.png!) */
  const putPsVintageLamp = (lx, lz, fidL) => {
    if (roadIdx && roadIdx.isOnGroundCarriageway(lx, lz, 0.20)) return;
    LMK.put(matPsLampGrn, cyl(lx, lz, PLINTH_EMBED_Y, 0.72, 0.22, 0.16, 8), fidL);
    LMK.put(matPsLampGrn, cyl(lx, lz, 0.54, 4.75, 0.095, 0.068, 8), fidL);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI * 0.5) + Math.PI * 0.25;
      const gx = lx + Math.cos(a) * 0.54, gz = lz + Math.sin(a) * 0.54;
      LMK.put(matPsLampGrn, tubeBetween(new THREE.Vector3(lx, 4.65, lz), new THREE.Vector3(gx, 5.10, gz), 0.032, 6), fidL);
      LMK.put(matWarmLit,   new THREE.SphereGeometry(0.21, 8, 6).translate(gx, 5.34, gz), fidL);
    }
    LMK.put(matWarmLit, new THREE.SphereGeometry(0.25, 8, 6).translate(lx, 5.62, lz), fidL);
  };

  /* Helper: Sleek Modern Dark-Grey GBK PJU Streetlamp (`SV-SEN-09`, step_80_shot_1.png!) */
  const putGbkPjuLamp = (lx, lz, yaw, isDouble, fidL) => {
    LMK.put(matAndesite,  box(frame(lx, lz, yaw), 0, 0, PLINTH_EMBED_Y, 0.44, 0.55, 0.44), fidL);
    LMK.put(matDarkCharc, cyl(lx, lz, 0.35, 8.8, 0.12, 0.075, 8), fidL);
    const dirs = isDouble ? [-1, 1] : [1];
    const fL = frame(lx, lz, yaw);
    for (const d of dirs) {
      const [ax, az] = fL.P(0, d * 1.85);
      LMK.put(matDarkCharc, tubeBetween(new THREE.Vector3(lx, 8.95, lz), new THREE.Vector3(ax, 9.40, az), 0.048, 6), fidL);
      LMK.put(matDarkCharc, box(frame(ax, az, yaw), 0, 0, 9.34, 0.34, 0.12, 0.72), fidL);
      LMK.put(matWarmLit,   box(frame(ax, az, yaw), 0, 0, 9.28, 0.26, 0.06, 0.58), fidL);
    }
  };

  /* Helper: Clean Illuminated Pedestrian Bollard */
  const putLitBollard = (bx, bz, fidL) => {
    LMK.put(matDarkCharc, cyl(bx, bz, PLINTH_EMBED_Y, 1.02, 0.095, 0.088, 8), fidL);
    LMK.put(matWarmLit,   cyl(bx, bz, 0.84, 0.16, 0.098, 0.098, 8), fidL);
  };

  /* Helper: Articulated Parked Car (non-primitive stepped cabin + glass + headlights!) */
  const putParkedCar = (cx, cz, yaw, bodyMat, fidL) => { parkVehicle(ctx, cx, cz, -yaw, 0.1); };

  /* Helper: Automated Parking Ticket Kiosk + Red-White Boom Gate + Overhead `P` Clearance Bar */
  const putParkingGate = (gx, gz, yaw, spanW, fidL) => {
    const fG = frame(gx, gz, yaw);
    // Raised concrete island + glazed ticketing booth
    LMK.put(matAndesite,  box(fG, 0, 0, PLINTH_EMBED_Y, 2.0, 0.38, 3.6), fidL);
    LMK.put(matWhite,     box(fG, 0, 0, 0.22, 1.45, 1.05, 2.15), fidL);
    LMK.put(matGlassDk,   box(fG, 0, 0, 1.25, 1.38, 1.05, 2.05), fidL);
    LMK.put(matPsLampGrn, box(fG, 0, 0, 2.28, 1.85, 0.26, 2.55), fidL);
    // Boom gate pedestals & striped red-white arms flanking booth
    for (const sd of [-1, 1]) {
      LMK.put(matTactileY, box(fG, sd * 1.15, 0.95, 0.22, 0.42, 1.08, 0.42), fidL);
      LMK.put(matWhite,    box(fG, sd * (1.25 + spanW * 0.22), 0.95, 0.98, spanW * 0.42, 0.10, 0.09), fidL);
      LMK.put(matGbkRed,   box(fG, sd * (1.25 + spanW * 0.15), 0.95, 0.98, 0.65, 0.11, 0.11), fidL);
      LMK.put(matGbkRed,   box(fG, sd * (1.25 + spanW * 0.32), 0.95, 0.98, 0.65, 0.11, 0.11), fidL);
    }
    // Overhead green-and-white parking clearance gantry (`MAX 2.1M`) + 3D `P`
    const hw = spanW * 0.5 + 1.2;
    for (const sd of [-hw, hw]) {
      LMK.put(matPsLampGrn, cyl(...fG.P(sd, 0), PLINTH_EMBED_Y, 4.15, 0.18, 0.16, 8), fidL);
    }
    LMK.put(matPsLampGrn, box(fG, 0, 0, 3.85, hw * 2 + 0.5, 0.62, 0.55), fidL);
    LMK.put(matTactileY,  box(fG, 0, 0, 3.68, hw * 2 - 0.8, 0.18, 0.32), fidL);
    LMK.put(matWarmLit,   box(fG, 0, 0, 3.80, hw * 1.6, 0.08, 0.40), fidL);
  };

  /* Helper: Full-Assembly Articulated Modern/Tropical Building (front/sides/rear + recessed glazing + closed roof) */
  const buildSenayanBlock = (ring, H, fid, opts = {}) => {
    const {
      wallMat = matWhite, pilMat = matCream, glassMat = matGlassDk,
      roofMode = 'flatMep', floorH = 3.55, spandrelH = 0.85, pilSpacing = 4.8,
      accentMat = null, withCanopy = true,
    } = opts;
    const innerG = safeInset(ring, 0.54) || safeInset(ring, 0.36) || ring;
    const outerS = safeInset(ring, 0.06) || ring;
    let rcx = 0, rcz = 0;
    for (const p of ring) { rcx += p[0]; rcz += p[1]; }
    rcx /= ring.length; rcz /= ring.length;
    const outSign = (e) => {
      const [zx, zz] = e.fr.P(e.l * 0.5, 0), [px, pz] = e.fr.P(e.l * 0.5, 1);
      return ((px - zx) * (zx - rcx) + (pz - zz) * (zz - rcz)) >= 0 ? 1 : -1;
    };

    LMK.put(matAndesite, ext([ring], PLINTH_EMBED_Y, 0.95), fid);
    LMK.put(glassMat,    ext([innerG], 0.95, H - 0.80), fid);
    for (let y = 0.95 + floorH - spandrelH; y <= H - 1.25; y += floorH) {
      LMK.put(wallMat, ext([outerS], y, y + spandrelH), fid);
    }
    if (accentMat) {
      LMK.put(accentMat, ext([ring], H - 1.35, H - 0.55), fid);
    }
    let bestFront = null;
    for (const e of edges(ring, 4.0)) {
      const os = outSign(e);
      const nP = Math.max(2, Math.floor(e.l / pilSpacing));
      for (let k = 0; k <= nP; k++) {
        LMK.put(pilMat, box(e.fr, (k / nP) * e.l, -os * 0.20, 0.95, (k === 0 || k === nP) ? 0.62 : 0.42, H - 1.75, 0.62), fid);
      }
      if (!bestFront || e.l > bestFront.l) bestFront = e;
    }
    if (withCanopy && bestFront && bestFront.l >= 10) {
      const os = outSign(bestFront);
      const cw = Math.min(11.5, bestFront.l * 0.42);
      const um = bestFront.l * 0.5;
      LMK.put(stoneLM,      box(bestFront.fr, um, os * 1.4, PLINTH_EMBED_Y, cw + 1.4, 0.46, 2.8), fid);
      LMK.put(matDarkCharc, box(bestFront.fr, um, os * 1.7, 3.85, cw, 0.36, 3.4), fid);
      LMK.put(matCyanGlass, box(bestFront.fr, um, os * 1.7, 4.21, cw - 0.8, 0.10, 2.6), fid);
      LMK.put(matWarmLit,   box(bestFront.fr, um, os * 1.7, 3.74, cw - 1.4, 0.08, 2.2), fid);
      for (const sd of [-cw * 0.40, cw * 0.40]) {
        LMK.put(matDarkCharc, cyl(...bestFront.fr.P(um + sd, os * 3.0), PLINTH_EMBED_Y, 4.0, 0.13, 0.11, 8), fid);
      }
    }

    if (roofMode === 'hipTerra' || roofMode === 'hipBrown') {
      const rMat = roofMode === 'hipBrown' ? matJogloBrn : matTerra;
      LMK.put(wallMat, ext([ring], H - 0.72, H + 0.12), fid);
      LMK.put(rMat, polyLimasan(ring, H + 0.10, Math.min(3.4, Math.max(1.8, H * 0.28)), 0.32, 3.6, 4), fid);
    } else {
      const parH = H >= 24 ? 1.35 : 0.95;
      LMK.put(wallMat,      hollowParapet(ring, H - 0.95, H + parH, 0.0, 1.05), fid);
      LMK.put(matSilverAcp, hollowParapet(ring, H + parH - 0.06, H + parH + 0.10, -0.04, 1.12), fid);
      const rfIn = safeInset(ring, 0.92) || innerG;
      LMK.put(matRoofDark,  ext([rfIn], H - 0.95, H - 0.32), fid);
      const rb = safeRoofBox(ring, { margin: 2.0, maxW: 22.0, maxD: 16.0 });
      if (rb && rb.pw >= 6 && rb.pd >= 5) {
        const fR = frame(rb.cx, rb.cz, rb.ang);
        const mw = Math.min(rb.pw * 0.62, 16.0), md = Math.min(rb.pd * 0.56, 10.0);
        LMK.put(matSilverAcp, box(fR, 0, 0, H - 0.32, mw, 2.05, md), fid);
        LMK.put(matDarkCharc, box(fR, 0, 0, H + 1.72, mw - 0.6, 0.22, md - 0.6), fid);
        LMK.put(matStone,     box(fR, 0, md * 0.5 + 1.2, H - 0.30, mw * 0.8, 0.06, 1.4), fid);
        if (H >= 24) {
          // Twin rooftop chiller cooling units & maintenance railing for mid/high-rise Jl. Pintu Satu towers
          for (const du of [-mw * 0.25, mw * 0.25]) {
            LMK.put(matDarkCharc, cyl(...fR.P(du, -md * 0.15), H + 1.85, 0.72, 0.95, 0.95, 10), fid);
            LMK.put(matSilverAcp, cyl(...fR.P(du, -md * 0.15), H + 2.55, 0.14, 1.02, 1.02, 10), fid);
          }
          LMK.put(matGlassBlu, box(fR, 0, -md * 0.5 - 1.4, H - 0.12, mw * 0.82, 0.28, 1.8), fid);
        }
      }
    }
  };

  /* =========================================================================
     1) ARTOTEL GELORA SENAYAN JAKARTA (`w119772921`, 68 m — VERIFIED `SV-SEN-06` & `SAT-SEN-06`!)
        - Pure crisp white rectilinear tower with staggered dark vertical/square window grid
        - Signature pointed-chevron glass atrium portal + broad cantilevered white porte-cochere
        - TRUE 3D `ARTOTEL GELORA SENAYAN` channel lettering on NE & SW crowns
        - NW outdoor turquoise swimming pool + dark-blue/red tennis court + rooftop lounge & MEP!
     ========================================================================= */
  addDet('w119772921', ({ fid, cx, cz, ring }) => {
    const H = 68.0, podH = 12.0;
    const ang = dominantWallAngle(ring);
    const inPod = safeInset(ring, 0.52) || ring;
    const inTw  = safeInset(ring, 0.62) || ring;

    // 1) Crisp white 3-story podium with recessed dark lobby glass & clean colonnade bays (`step_84_shot_2`)
    LMK.put(matAndesite, ext([ring], PLINTH_EMBED_Y, 1.0), fid);
    LMK.put(matGlassDk,  ext([inPod], 1.0, podH - 0.6), fid);
    for (const yP of [4.8, 8.4, podH - 0.8]) {
      LMK.put(matWhite, ext([ring], yP, yP + 0.92), fid);
    }

    // 2) Crisp white 17-floor rectilinear tower with staggered dark vertical/square window pattern (`SV-SEN-06`)
    LMK.put(matGlassDk, ext([inTw], podH, H - 1.6), fid);
    for (let y = podH + 2.8; y <= H - 2.6; y += 3.35) {
      LMK.put(matWhite, ext([safeInset(ring, 0.08) || ring], y, y + 1.08), fid);
    }
    let frontEdge = null;
    for (const e of edges(ring, 10)) {
      const nBay = Math.max(4, Math.floor(e.l / 3.8));
      for (let k = 0; k <= nBay; k++) {
        const u = (k / nBay) * e.l;
        // Full-height white structural mullions + staggered wide white infill panels creating ARTOTEL's iconic checkerboard grid!
        LMK.put(matWhite, box(e.fr, u, -0.24, 1.0, (k === 0 || k === nBay) ? 1.35 : 0.62, H - 2.2, 0.72), fid);
        if (k < nBay) {
          for (let fl = 0; fl < 15; fl++) {
            if ((fl + k) % 3 === 0) {
              const yF = podH + 0.8 + fl * 3.35;
              if (yF < H - 4.0) {
                LMK.put(matWhite, box(e.fr, u + (e.l / nBay) * 0.5, -0.22, yF, (e.l / nBay) * 0.48, 2.35, 0.48), fid);
              }
            }
          }
        }
      }
      if (!frontEdge || e.l > frontEdge.l) frontEdge = e;
    }

    // 3) Rooftop parapet, screened MEP, stair bulkhead & sky-lounge deck with glass balustrade!
    LMK.put(matWhite,     hollowParapet(ring, H - 1.8, H + 1.85, 0.0, 1.35), fid);
    LMK.put(matDarkCharc, hollowParapet(ring, H + 1.78, H + 2.02, -0.04, 1.42), fid);
    LMK.put(matRoofDark,  ext([safeInset(ring, 1.2) || inTw], H - 1.4, H - 0.35), fid);
    const rb = safeRoofBox(ring, { margin: 3.0, maxW: 34.0, maxD: 22.0 });
    if (rb && rb.pw >= 8 && rb.pd >= 6) {
      const fR = frame(rb.cx, rb.cz, rb.ang);
      LMK.put(matWhite,     box(fR, -rb.pw * 0.18, 0, H - 0.35, rb.pw * 0.44, 3.2, rb.pd * 0.54), fid);
      LMK.put(matDarkCharc, box(fR, -rb.pw * 0.18, 0, H + 2.85, rb.pw * 0.40, 0.32, rb.pd * 0.50), fid);
      LMK.put(woodLM,       box(fR,  rb.pw * 0.22, 0, H - 0.32, rb.pw * 0.34, 0.24, rb.pd * 0.52), fid);
      LMK.put(matWarmLit,   box(fR,  rb.pw * 0.22, 0, H + 2.45, rb.pw * 0.28, 0.12, rb.pd * 0.42), fid);
      LMK.put(matWhite,     box(fR,  rb.pw * 0.22, 0, H + 2.55, rb.pw * 0.32, 0.18, rb.pd * 0.48), fid);
    }

    // 4) Flush-Anchored Articulated Porte-Cochere strictly on ARTOTEL's NE building facade (ZERO road/driveway intrusion!)
    {
      // Pick the building edge facing NE (+0.65, -0.75) toward Jl. Pintu Satu Senayan
      let neEdge = null, bestDot = -Infinity;
      for (const e of edges(ring, 18.0)) {
        const d = e.n[0] * 0.65 + e.n[1] * -0.75;
        if (d > bestDot) { bestDot = d; neEdge = e; }
      }
      if (neEdge) {
        const [emx, emz] = neEdge.fr.P(neEdge.l * 0.5, 0);
        const outSign = (neEdge.fr.v[0] * neEdge.n[0] + neEdge.fr.v[1] * neEdge.n[1]) >= 0 ? 1 : -1;
        const proj = 5.4;
        const [pxC, pzC] = neEdge.fr.P(neEdge.l * 0.5, outSign * (proj * 0.5));
        const clearOfRoad = !roadIdx || !roadIdx.isOnGroundCarriageway(pxC, pzC, 0.8);
        if (clearOfRoad) {
          const fPort = frame(pxC, pzC, neEdge.fr.a);
          const span = Math.min(20.0, neEdge.l * 0.36);
          // Grounded dark-andesite drop-off plinth + glazed revolving lobby portal + articulated ribbed soffit canopy
          LMK.put(matAndesite, box(fPort, 0, 0, PLINTH_EMBED_Y, span + 2.4, 0.28 - PLINTH_EMBED_Y, proj + 0.6), fid);
          LMK.put(matGlassDk,  box(fPort, 0, -outSign * (proj * 0.48), 0.28, span * 0.65, 4.4, 0.28), fid);
          LMK.put(matDarkCharc, box(fPort, 0, 0, 4.88, span + 0.4, 0.32, proj + 0.4), fid);
          LMK.put(matWhite,     box(fPort, 0, 0, 5.18, span + 1.2, 0.52, proj + 0.9), fid);
          LMK.put(matSilverAcp, box(fPort, 0, 0, 5.70, span + 1.4, 0.14, proj + 1.0), fid);
          LMK.put(matWarmLit,   box(fPort, 0, 0, 4.80, span - 1.6, 0.09, proj - 1.2), fid);
          // Tapered white concrete porte-cochere columns anchored strictly inside building apron
          for (const du of [-span * 0.42, -span * 0.16, span * 0.16, span * 0.42]) {
            const [cxP, czP] = fPort.P(du, outSign * (proj * 0.42));
            LMK.put(matAndesite, cyl(cxP, czP, PLINTH_EMBED_Y, 0.55 - PLINTH_EMBED_Y, 0.40, 0.36, 10), fid);
            LMK.put(matWhite,    cyl(cxP, czP, 0.52, 4.45, 0.30, 0.26, 10), fid);
          }
          // Flanking stone planter boxes strictly hugging the facade wall (NEVER crossing the service lane!)
          for (const sideU of [-span * 0.72, span * 0.72]) {
            const [bx, bz] = neEdge.fr.P(neEdge.l * 0.5 + sideU, outSign * 1.4);
            if (!roadIdx || !roadIdx.isOnGroundCarriageway(bx, bz, 0.8)) {
              const fb = frame(bx, bz, neEdge.fr.a);
              LMK.put(matAndesite, box(fb, 0, 0, PLINTH_EMBED_Y, 5.2, 0.56 - PLINTH_EMBED_Y, 1.35), fid);
              LMK.put(matHedge,    box(fb, 0, 0, 0.48, 4.6, 0.72, 0.92), fid);
            }
          }
        }
        void emx; void emz;
      }
    }

    // 5) Private Plot-Contained NW Resort Swimming Pool & Deck (strictly clear of ARTOTEL service lane!)
    {
      const fRec = frame(-2764.0, 4364.0, ang);
      const poolOk = !roadIdx || (!roadIdx.isOnGroundCarriageway(-2764.0, 4364.0, 4.5));
      if (poolOk) {
        LMK.put(matStone,   box(fRec, 0, 0, PLINTH_EMBED_Y, 22.0, 0.34 - PLINTH_EMBED_Y, 13.5), fid);
        LMK.put(woodLM,     box(fRec, 0, 0, 0.20, 20.6, 0.08, 12.2), fid);
        LMK.put(matPoolBlu, box(fRec, 0, 0, 0.25, 14.5, 0.12, 7.6), fid);
        for (const sd of [-1, 1]) {
          LMK.put(matWhite, box(fRec, 0, sd * 4.2, 0.26, 15.6, 0.14, 0.9), fid);
          LMK.put(matHedge, box(fRec, 0, sd * 6.0, 0.26, 20.4, 0.62, 0.85), fid);
        }
        // Resort sun loungers & shade umbrellas along pool deck
        for (const du of [-5.0, -1.6, 1.8, 5.2]) {
          LMK.put(matWhite, box(fRec, du, 5.0, 0.28, 1.7, 0.34, 0.72), fid);
          LMK.put(matWhite, cyl(...fRec.P(du, -5.0), 0.28, 2.2, 0.05, 0.05, 6), fid);
          LMK.put(matWhite, cyl(...fRec.P(du, -5.0), 2.38, 0.45, 0.06, 1.25, 8), fid);
        }
      }
    }

    // 6) TRUE 3D HIGH-CONTRAST CHARCOAL `ARTOTEL GELORA SENAYAN` channel lettering on crisp white crown (`SV-SEN-06`, step_84_shot_2!)
    put3DTextOnRing(LMK, edges, matDarkCharc, 'ARTOTEL GELORA SENAYAN', ring, cx, cz,  0.65, -0.75, H - 0.85, 2.05, 0.42, fid, {
      track: 0.14, embed: 0.24, carrierMat: matWhite, maxFrac: 0.86,
    });
    put3DTextOnRing(LMK, edges, matDarkCharc, 'ARTOTEL GELORA SENAYAN', ring, cx, cz, -0.65,  0.75, H - 0.85, 2.05, 0.42, fid, {
      track: 0.14, embed: 0.24, carrierMat: matWhite, maxFrac: 0.86,
    });
  });

  /* =========================================================================
     2) MASJID JAMI' AL-BINA GBK (`w755282394` — VERIFIED `SV-SEN-07` & `SAT-SEN-06`!)
        - Pure white 2-level pointed-arch Islamic colonnade courtyard mosque
        - Iconic octagonal BLUE-AND-WHITE DIAMOND-PATTERNED DOME on white clerestory drum
        - Formal grey stone entrance plaza, white perimeter balustrade & TRUE 3D `MASJID AL-BINA`!
     ========================================================================= */
  addDet('w755282394', ({ fid, cx, cz, ring }) => {
    const H = 10.8;
    const ang = dominantWallAngle(ring);
    const inCore = safeInset(ring, 2.2) || safeInset(ring, 0.8) || ring;
    const inGls  = safeInset(ring, 0.65) || ring;

    // 1) Broad formal grey-stone mosque arrival plaza, dark-slate SW open plaza & patterned ceramic courtyard
    const fPlz = frame(cx, cz, ang);
    LMK.put(stoneLM,     box(fPlz, 0, 0, PLINTH_EMBED_Y, 64.0, 0.34, 68.0), fid);
    LMK.put(matAndesite, box(fPlz, -24.0, 14.0, 0.14, 24.0, 0.16, 26.0), fid); // SW dark-slate open plaza beside minaret
    LMK.put(matCream,    box(fPlz, 18.0, 22.0, 0.16, 28.0, 0.14, 18.0), fid);  // SE patterned ceramic serambi courtyard
    LMK.put(matAndesite, ext([ring], -0.15, 0.85), fid);
    // Extended curved white tensile membrane SE serambi canopy (kanopi membran — VERIFIED 2024-2026!)
    for (let k = -2; k <= 2; k++) {
      const cu = 8.0 + k * 5.2;
      const [px0, pz0] = fPlz.P(cu, 26.5);
      LMK.put(matWhite, cyl(px0, pz0, 0.28, 4.6, 0.16, 0.14, 8), fid);
      const gTent = new THREE.ConeGeometry(3.8, 1.35, 4);
      gTent.rotateY(Math.PI * 0.25 + fPlz.ry);
      const [txT, tzT] = fPlz.P(cu, 22.5);
      gTent.translate(txT, 5.25, tzT);
      LMK.put(matWhite, gTent, fid);
    }
    LMK.put(matWarmLit, box(fPlz, 8.0, 22.5, 4.55, 22.0, 0.10, 0.24), fid);

    // 2) Two-level pure white Islamic colonnade with recessed shaded arched gallery & warm interior glow
    LMK.put(matGlassWrm, ext([inGls], 0.85, H - 0.8), fid);
    LMK.put(matWhite,    ext([ring], 0.85, 1.45), fid);
    LMK.put(matWhite,    ext([ring], 5.15, 6.05), fid);
    LMK.put(matWhite,    hollowParapet(ring, H - 1.15, H + 1.25, 0.0, 1.15), fid);
    LMK.put(matWhite,    ext([safeInset(ring, 1.0) || inCore], H - 1.0, H - 0.25), fid);
    // Pointed-arch arcade piers & decorative white Islamic cresting around all 4 facades (`step_290_shot_3`)
    for (const e of edges(ring, 6.0)) {
      const nBay = Math.max(3, Math.floor(e.l / 4.2));
      const bayW = e.l / nBay;
      for (let k = 0; k <= nBay; k++) {
        const u = k * bayW;
        LMK.put(matWhite, box(e.fr, u, -0.35, 0.85, 0.68, H - 0.85, 0.88), fid);
        if (k < nBay) {
          // Twin pointed arch spandrel lintels on Ground & Upper galleries
          LMK.put(matWhite, box(e.fr, u + bayW * 0.5, -0.35, 4.35, bayW * 0.92, 0.88, 0.68), fid);
          LMK.put(matWhite, box(e.fr, u + bayW * 0.5, -0.35, 9.25, bayW * 0.92, 0.95, 0.68), fid);
          LMK.put(matWarmLit, box(e.fr, u + bayW * 0.5, -0.15, 4.15, bayW * 0.45, 0.10, 0.24), fid);
        }
      }
    }

    // 3) White clerestory octagonal drum + STUNNING BLUE-AND-WHITE DIAMOND-PATTERNED CENTRAL DOME (`step_290_shot_3`!)
    const dR = 11.2;
    LMK.put(matWhite,    cyl(cx, cz, H - 0.2, 3.6, dR + 0.9, dR + 0.6, 16), fid);
    LMK.put(matGlassWrm, cyl(cx, cz, H + 0.6, 2.2, dR + 0.72, dR + 0.72, 16), fid);
    LMK.put(matWhite,    new THREE.TorusGeometry(dR + 0.75, 0.34, 8, 24).rotateX(Math.PI * 0.5).translate(cx, H + 3.4, cz), fid);
    // Primary ribbed cobalt-blue dome + 2 tiers of alternating white/teal diamond mosaic chevron ribs!
    const gDome = new THREE.SphereGeometry(dR, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.54);
    gDome.scale(1.0, 1.02, 1.0);
    gDome.translate(cx, H + 3.2, cz);
    LMK.put(matDomeBlue, (gDome.index ? gDome.toNonIndexed() : gDome), fid);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const matBand = (k % 2 === 0) ? matWhite : matDomeTeal;
      for (const [el, szD] of [[0.22, 1.85], [0.46, 1.65], [0.72, 1.30]]) {
        const yD = H + 3.2 + Math.sin(el * Math.PI * 0.5) * dR * 1.01;
        const rD = Math.cos(el * Math.PI * 0.5) * dR * 1.015;
        const fDia = frame(cx + Math.cos(a + (el > 0.3 && el < 0.6 ? Math.PI / 16 : 0)) * rD, cz + Math.sin(a + (el > 0.3 && el < 0.6 ? Math.PI / 16 : 0)) * rD, a);
        const gDia = new THREE.BoxGeometry(0.28, szD, szD);
        gDia.rotateX(Math.PI * 0.25);
        gDia.rotateY(fDia.ry);
        gDia.translate(fDia.cx, yD, fDia.cz);
        LMK.put(matBand, (gDia.index ? gDia.toNonIndexed() : gDia), fid);
      }
    }
    // Golden crescent finial (`mustaka`), 4 white corner mini-domes/turrets & slender corner white minaret
    LMK.put(matGold,  cyl(cx, cz, H + 14.3, 3.6, 0.28, 0.06, 10), fid);
    LMK.put(matGold,  new THREE.SphereGeometry(0.68, 10, 8).translate(cx, H + 15.2, cz), fid);
    for (const cu of [-17.5, 17.5]) for (const cv of [-17.5, 17.5]) {
      const [tx, tz] = fPlz.P(cu, cv);
      LMK.put(matWhite, cyl(tx, tz, H + 0.4, 2.2, 2.3, 2.1, 10), fid);
      const gMini = new THREE.SphereGeometry(2.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54);
      gMini.translate(tx, H + 2.5, tz);
      LMK.put(matWhite, (gMini.index ? gMini.toNonIndexed() : gMini), fid);
      LMK.put(matGold,  cyl(tx, tz, H + 4.55, 1.05, 0.10, 0.03, 6), fid);
    }
    const [mnX, mnZ] = fPlz.P(-22.5, -21.5);
    LMK.put(matWhite,    cyl(mnX, mnZ, PLINTH_EMBED_Y, 22.0, 1.55, 1.18, 12), fid);
    LMK.put(matWhite,    cyl(mnX, mnZ, 18.5, 0.75, 1.85, 1.85, 12), fid);
    LMK.put(matDomeBlue, new THREE.ConeGeometry(1.35, 3.4, 12).translate(mnX, 23.5, mnZ), fid);
    LMK.put(matGold,     cyl(mnX, mnZ, 25.0, 1.8, 0.10, 0.03, 6), fid);

    // 4) TRUE 3D `MASJID AL-BINA` entrance signage facing Jl. Pintu Satu Senayan (SW) + plaza lamps!
    put3DTextOnRing(LMK, edges, matDomeBlue, 'MASJID AL-BINA', ring, cx, cz, -0.45, 0.89, H - 0.15, 1.25, 0.26, fid, {
      track: 0.14, embed: 0.20, carrierMat: matWhite,
    });
    for (const [lu, lv] of [[-24, 24], [0, 26], [24, 24], [-24, -24], [24, -24], [-34, 6], [34, 6]]) {
      putPsVintageLamp(...fPlz.P(lu, lv), fid);
    }
    // Palm-lined Parkiran Mesjid Al-Bina asphalt apron & lush shade buffer facing Jl. Pintu Satu Senayan
    LMK.put(matDarkCharc, box(fPlz, 0, 38.5, 0.08, 52.0, 0.12, 16.0), fid);
    for (let pi = -4; pi <= 4; pi++) {
      LMK.put(matWhite, box(fPlz, pi * 5.2, 38.5, 0.205, 0.16, 0.03, 12.0), fid);
    }
    for (const [pu, pv] of [[-28, 34], [-14, 48], [0, 48], [14, 48], [28, 34], [-34, -14], [34, -14]]) {
      const [pxT, pzT] = fPlz.P(pu, pv);
      (ctx.state.EXTRA_TREES ||= []).push([pxT, pzT, 8, 0.90, 1.0, 2]);
    }
  });

  /* =========================================================================
     3) PPK GBK (`w119772934`, 42 m — VERIFIED `SV-SEN-08` step_277_shot_3.png & `SAT-SEN-03`!)
        - Iconic dark-brown 2-tier pyramidal Joglo front pavilion (`BUNKR`)
        - Angled grey stone retaining wall, dark plaque, ceremonial white flagpoles, 3D RED `GBK`!
     ========================================================================= */
  addDet('w119772934', ({ fid, cx, cz, ring }) => {
    const H = 10.5; // Front iconic pyramidal Joglo pavilion (`BUNKR` / PPK GBK ceremonial hall at Jl. Pintu Satu!)
    const ang = dominantWallAngle(ring);
    const fP = frame(cx, cz, ang);
    const inG = safeInset(ring, 0.85) || ring;

    // 1) Angled natural stone retaining plinth + cream lower pavilion + recessed dark ribbon glazing (`step_277_shot_3`)
    LMK.put(matStone,   ext([ring], PLINTH_EMBED_Y, 1.65), fid);
    LMK.put(matCream,   ext([safeInset(ring, 0.25) || ring], 1.65, 3.4), fid);
    LMK.put(matGlassDk, ext([inG], 3.4, 7.6), fid);
    for (const e of edges(ring, 8)) {
      const nP = Math.max(3, Math.floor(e.l / 5.4));
      for (let k = 0; k <= nP; k++) {
        LMK.put(matCream, box(e.fr, (k / nP) * e.l, -0.30, 1.65, 0.62, 6.2, 0.72), fid);
      }
    }
    // 2) Dramatic 2-tier DARK-BROWN PYRAMIDAL JOGLO ROOF (`step_277_shot_3`!)
    LMK.put(matJogloBrn, ext([ring], 7.4, 8.35), fid);
    LMK.put(matJogloBrn, polyLimasan(ring, 8.30, 5.2, 0.22, 6.5, 4), fid);
    const upperR = safeInset(ring, 5.2) || ring;
    LMK.put(matJogloBrn, polyLimasan(upperR, 12.6, 5.8, 0.14, 1.2, 4), fid);
    LMK.put(matGold,     cyl(cx, cz, 18.2, 1.6, 0.22, 0.05, 8), fid);

    // 3) Ceremonial front clipped hedge, stone retaining monument, 3D RED `GBK` ground emblem & 6 white flagpoles facing Jl. Pintu Satu!
    LMK.put(matAndesite, box(fP, 0, -23.5, PLINTH_EMBED_Y, 34.0, 1.35, 1.8), fid);
    LMK.put(matHedge,    box(fP, 0, -23.5, 1.15, 33.0, 0.85, 1.35), fid);
    const [gx, gz] = fP.P(-8.5, -24.8);
    put3DText(LMK, matGbkRed, 'GBK', gx, 1.35, gz, Math.sin(ang), -Math.cos(ang), 1.65, 0.36, fid, 0.16, 0.10, { carrierMat: matDarkCharc });
    const [px, pz] = fP.P(8.5, -24.8);
    LMK.put(matDarkCharc, box(frame(px, pz, ang), 0, 0, PLINTH_EMBED_Y, 11.5, 2.35, 0.65), fid);
    put3DText(LMK, matGold, 'PPK GBK', px, 1.15, pz, Math.sin(ang), -Math.cos(ang), 0.72, 0.14, fid, 0.14, 0.08);
    for (let fi = -2; fi <= 3; fi++) {
      const [fx, fz] = fP.P(-22.0 + fi * 2.4, -22.5);
      LMK.put(matWhite, cyl(fx, fz, PLINTH_EMBED_Y, 11.5, 0.075, 0.04, 6), fid);
    }
    void H;
  });

  /* =========================================================================
     4) WISMA FAJAR (`w119772933`, 38.5 m) & 8 REMAINING SURROUNDING SENAYAN BUILDINGS
     ========================================================================= */
  addDet('w119772933', ({ fid, cx, cz, ring }) => {
    const H = 38.5;
    buildSenayanBlock(ring, H, fid, {
      wallMat: matWhite, pilMat: matSilverAcp, glassMat: matGlassBlu,
      roofMode: 'flatMep', floorH: 3.65, spandrelH: 0.90, pilSpacing: 4.5, accentMat: matDomeBlue,
    });
    put3DTextOnRing(LMK, edges, matWhite, 'WISMA FAJAR', ring, cx, cz, 0.38, -0.92, H - 0.8, 1.45, 0.30, fid, {
      track: 0.14, embed: 0.20, carrierMat: matDomeBlue,
    });
  });

  addDet('w228318509', ({ fid, ring }) => {
    buildSenayanBlock(ring, 38.5, fid, {
      wallMat: matCream, pilMat: matWhite, glassMat: matGlassDk,
      roofMode: 'flatMep', floorH: 3.65, spandrelH: 0.90, pilSpacing: 4.6,
    });
  });

  const auxPavilions = [
    ['w436509170',  8.5, 'hipBrown', matCream,  matGlassWrm],
    ['w506905250',  8.0, 'hipTerra', matCream,  matGlassWrm],
    ['w506905252',  5.8, 'hipTerra', matWhite,  matGlassWrm],
    ['w755282389', 10.5, 'flatMep',  matWhite,  matGlassWrm],
    ['w755282391',  5.2, 'flatMep',  matWhite,  matGlassWrm],
    ['w755282392',  5.4, 'flatMep',  matWhite,  matGlassWrm],
    ['w755282393',  6.2, 'flatMep',  matWhite,  matGlassWrm],
  ];
  for (const [id, H, roofMode, wallMat, glassMat] of auxPavilions) {
    addDet(id, ({ fid, ring }) => {
      buildSenayanBlock(ring, H, fid, {
        wallMat, pilMat: matWhite, glassMat, roofMode,
        floorH: 3.45, pilSpacing: 4.4, withCanopy: H >= 7.5,
      });
    });
  }

  /* =========================================================================
     5) COMPLETE SENAYAN ROAD CORRIDORS, `CITIUS ALTIUS FORTIUS` ARCH,
        PARKING SYSTEMS, STREET LIGHTING & CONTEXTUAL VEGETATION!
     ========================================================================= */
  const fidRoad = addFeat('m', { id: 'senayan_precinct_corridors', n: 'Koridor Jl. Pintu Satu Senayan, Jl. New Delhi, Parkir & Pencahayaan Kawasan Senayan', t: 'streetscape', h: 12 }, [-2960, 4480], 26);

  /* 5A) ICONIC WHITE STEEL `CITIUS ALTIUS FORTIUS` GATEWAY ARCH SPANNING JL. PINTU SATU SENAYAN (`SV-SEN-09`, step_88_shot_1!)
         Positioned strictly on the straight OSM segment beside FX Sudirman with exact perpendicular yaw! */
  {
    const { cx: ax, cz: az, roadYaw, span, clearH } = CITIUS_GATEWAY_ARCH;
    // Frame aligned strictly perpendicular across carriageway (`u` = across road, `v` = along traffic)
    const archYaw = roadYaw + Math.PI * 0.5;
    const fArch = frame(ax, az, archYaw);
    const hw = span * 0.5;
    // Twin grounded sculpted white portal piers on outer sidewalks + sleek cylindrical center median pier!
    for (const sd of [-hw, hw]) {
      LMK.put(matAndesite,  box(fArch, sd, 0, PLINTH_EMBED_Y, 2.15, 0.65, 2.15), fidRoad);
      LMK.put(matWhite,     box(fArch, sd, 0, 0.45, 1.58, clearH + 2.55, 1.52), fidRoad);
      LMK.put(matSilverAcp, box(fArch, sd, 0, 2.4,  1.66, 0.16, 1.60), fidRoad);
      LMK.put(matSilverAcp, box(fArch, sd, 0, 5.0,  1.66, 0.16, 1.60), fidRoad);
    }
    LMK.put(matWhite, cyl(ax, az, PLINTH_EMBED_Y, clearH + 0.35, 0.32, 0.28, 12), fidRoad);
    // Clean flat-top white fascia beam (`y = clearH + 0.4 .. clearH + 2.95`) over curved tubular lower arch soffit!
    LMK.put(matWhite,     box(fArch, 0, 0, clearH + 0.85, span + 1.6, 2.10, 1.50), fidRoad);
    LMK.put(matSilverAcp, box(fArch, 0, 0, clearH + 2.95, span + 1.9, 0.18, 1.68), fidRoad);
    LMK.put(matWarmLit,   box(fArch, 0, 0, clearH + 0.72, span - 1.2, 0.12, 0.65), fidRoad);
    const nSeg = 12;
    for (let i = 0; i < nSeg; i++) {
      const t0 = i / nSeg, t1 = (i + 1) / nSeg;
      const u0 = -hw + t0 * span, u1 = -hw + t1 * span;
      const y0 = clearH - 0.15 + Math.sin(t0 * Math.PI) * 1.10;
      const y1 = clearH - 0.15 + Math.sin(t1 * Math.PI) * 1.10;
      const [p0x, p0z] = fArch.P(u0, 0), [p1x, p1z] = fArch.P(u1, 0);
      LMK.put(matWhite, strutBetween(new THREE.Vector3(p0x, y0, p0z), new THREE.Vector3(p1x, y1, p1z), 1.38, 0.44), fidRoad);
    }
    // 5 Sculpted Olympic-inspired tubular rings crest perched cleanly atop the horizontal crown (`step_88_shot_1`!)
    const ringCols = [matDomeBlue, matGold, matDarkCharc, matBikeGrn, matGbkRed];
    for (let r = 0; r < 5; r++) {
      const ru = (r - 2) * 1.65;
      const ryOff = (r % 2 === 1) ? -0.45 : 0.15;
      const [rx, rz] = fArch.P(ru, 0);
      LMK.put(ringCols[r], new THREE.TorusGeometry(0.95, 0.10, 8, 20).rotateY(fArch.ry).translate(rx, clearH + 4.25 + ryOff, rz), fidRoad);
    }
    // BOLD TRUE 3D RED `CITIUS ALTIUS FORTIUS` channel letters mounted cleanly proud (+0.95 m) on BOTH NW & SE faces!
    const nxF = -Math.sin(archYaw), nzF = Math.cos(archYaw);
    const [tFx, tFz] = fArch.P(0,  0.96);
    const [tBx, tBz] = fArch.P(0, -0.96);
    put3DText(LMK, matGbkRed, 'CITIUS ALTIUS FORTIUS', tFx, clearH + 1.32, tFz,  nxF,  nzF, 1.14, 0.32, fidRoad, 0.11, 0.18);
    put3DText(LMK, matGbkRed, 'CITIUS ALTIUS FORTIUS', tBx, clearH + 1.32, tBz, -nxF, -nzF, 1.14, 0.32, fidRoad, 0.11, 0.18);
  }

  /* 5B) JL. PINTU SATU SENAYAN BOULEVARD STREETSCAPE:
         Now generated 100% smoothly along actual curved OSM road polylines (`w652158384`, `w652304278`,
         `w1109613970`, `w652355153`) by `gbk-road-corridor-engine.js` with automatic driveway & S-bend
         clipping (eliminating the legacy straight-chord `PINTU_SATU_SPINE` overlap)! */
  void PINTU_SATU_SPINE;

  /* 5C) PLAZA SENAYAN EAST / NORTH / SOUTH INTERNAL RING ROAD, JL. TINJU, JL. NEW DELHI & JL. JAKARTA
         (Complete 5-Globe Vintage Lamps, Warm Bollards, Kanstin Curbs, Crosswalks, Taxi Queue & Shade Trees —
          STRICTLY FILTERED AGAINST ALL LOCAL OSM BUILDINGS + CARRIAGEWAYS SO ZERO PARTS PENETRATE ANY BUILDING!) */
  const localBlds = [];
  if (ctx.REC?.b && ctx.pts2) {
    for (const b of ctx.REC.b) {
      if (!b.r?.[0]) continue;
      const ring = ctx.pts2(b.r[0]);
      let mnX = 1e9, mxX = -1e9, mnZ = 1e9, mxZ = -1e9;
      for (const [x, z] of ring) {
        if (x < mnX) mnX = x; if (x > mxX) mxX = x;
        if (z < mnZ) mnZ = z; if (z > mxZ) mxZ = z;
      }
      if (mxX >= -3450 && mnX <= -2330 && mxZ >= 3020 && mnZ <= 4955) {
        localBlds.push({ ring, mnX: mnX - 2.6, mxX: mxX + 2.6, mnZ: mnZ - 2.6, mxZ: mxZ + 2.6 });
      }
    }
  }
  const hitsLocalBld = (px, pz, edgePad = 2.5) => {
    for (let i = 0; i < localBlds.length; i++) {
      const b = localBlds[i];
      if (px < b.mnX || px > b.mxX || pz < b.mnZ || pz > b.mxZ) continue;
      const r = b.ring;
      let inside = false;
      for (let a = 0, j = r.length - 1; a < r.length; j = a++) {
        const xi = r[a][0], zi = r[a][1], xj = r[j][0], zj = r[j][1];
        if (((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi)) inside = !inside;
      }
      if (inside) return true;
      for (let a = 0; a < r.length; a++) {
        const p0 = r[a], p1 = r[(a + 1) % r.length];
        const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((px - p0[0]) * dx + (pz - p0[1]) * dz) / l2));
        if (Math.hypot(px - (p0[0] + dx * t), pz - (p0[1] + dz * t)) < edgePad) return true;
      }
    }
    return false;
  };
  {
    const sampleCorridor = (pts, spacing, opts = {}) => {
      const { lampStyle = 'vintage', sideOff = 6.2, withTrees = true, withCurbs = true, withBollards = true } = opts;
      let idx = 0;
      for (let s = 0; s < pts.length - 1; s++) {
        const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const ang = Math.atan2(bz - az, bx - ax);
        const n = Math.max(2, Math.round(len / spacing));
        const dl = len / n;
        for (let i = 0; i < n; i++, idx++) {
          const t = (i + 0.5) / n;
          const mx = ax + (bx - ax) * t, mz = az + (bz - az) * t;
          const fS = frame(mx, mz, ang);
          for (const sd of [-1, 1]) {
            const [px, pz] = fS.P(0, sd * sideOff);
            if (roadIdx && roadIdx.isOnGroundCarriageway(px, pz, 0.35)) continue;
            if (hitsLocalBld(px, pz, 1.85)) continue;
            if (withCurbs) {
              const [sx0, sz0] = fS.P(-dl * 0.42, sd * (sideOff + 0.9));
              const [sx1, sz1] = fS.P( dl * 0.42, sd * (sideOff + 0.9));
              if (!hitsLocalBld(sx0, sz0, 1.35) && !hitsLocalBld(sx1, sz1, 1.35)) {
                LMK.put((idx % 2 === 0) ? matKanstinB : matWhiteClean, box(fS, 0, sd * (sideOff - 0.6), PLINTH_EMBED_Y, dl - 0.08, 0.34, 0.26), fidRoad);
                LMK.put(stoneLM, box(fS, 0, sd * (sideOff + 0.9), PLINTH_EMBED_Y, dl - 0.08, 0.30, 2.6), fidRoad);
              }
            }
            if (idx % 2 === (sd > 0 ? 0 : 1)) {
              if (lampStyle === 'vintage') putPsVintageLamp(px, pz, fidRoad);
              else putGbkPjuLamp(px, pz, ang + (sd > 0 ? Math.PI : 0), false, fidRoad);
            }
            if (withBollards && idx % 2 === 0) {
              const [bxP, bzP] = fS.P(dl * 0.35, sd * (sideOff - 0.2));
              if (!hitsLocalBld(bxP, bzP, 1.35) && (!roadIdx || !roadIdx.isOnGroundCarriageway(bxP, bzP, 0.25))) {
                putLitBollard(bxP, bzP, fidRoad);
              }
            }
            if (withTrees && idx % 3 === 1) {
              const [tx, tz] = fS.P(0, sd * (sideOff + 2.2));
              if (!hitsLocalBld(tx, tz, 2.8) && (!roadIdx || !roadIdx.isOnGroundCarriageway(tx, tz, 0.85))) {
                addSafeTree(tx, tz, (idx % 6 === 1) ? 3 : 11, 0.92);
              }
            }
          }
        }
      }
    };

    sampleCorridor(SENAYAN_INTERNAL_CORRIDORS.psEastDriveway, 14.0, { lampStyle: 'vintage', sideOff: 6.0, withTrees: true });
    sampleCorridor(SENAYAN_INTERNAL_CORRIDORS.jlTinju,        15.0, { lampStyle: 'vintage', sideOff: 6.2, withTrees: true });
    sampleCorridor(SENAYAN_INTERNAL_CORRIDORS.jlNewDelhi,     16.0, { lampStyle: 'pju',     sideOff: 6.6, withTrees: true });
    sampleCorridor(SENAYAN_INTERNAL_CORRIDORS.jlJakarta,      15.0, { lampStyle: 'pju',     sideOff: 6.4, withTrees: true });
    sampleCorridor(SENAYAN_INTERNAL_CORRIDORS.psNorthLoop,    14.0, { lampStyle: 'vintage', sideOff: 5.8, withTrees: true });
    sampleCorridor(SENAYAN_INTERNAL_CORRIDORS.psSouthLoop,    15.0, { lampStyle: 'vintage', sideOff: 6.2, withTrees: true });

    // Authentic Bluebird Taxi Queue & Clipped Hedge Border along Jl. New Delhi (`SV-SEN-05`, step_92_shot_1!)
    const ndAng = Math.atan2(4548 - 4468, -2820 - (-2714));
    for (let k = 0; k < 6; k++) {
      const tx = -2730.0 - k * 7.2, tz = 4478.0 + k * 5.4;
      if (!hitsLocalBld(tx, tz, 2.0) && (!roadIdx || roadIdx.minGroundEdgeClearance(tx, tz) >= 0.2)) {
        putParkedCar(tx, tz, ndAng, k === 0 ? matCarBlk : matCarBlue, fidRoad);
      }
    }

    // Illuminated Plaza Senayan Apartments A-D Internal Courtyard Lamps, Walkways & Arrival Monument!
    const aptLampPts = [
      [-3018, 4416], [-3002, 4424], [-2984, 4442], [-2976, 4466], [-2968, 4494],
      [-3032, 4448], [-3024, 4476], [-2996, 4488], [-2952, 4512], [-2930, 4524],
      [-2912, 4578], [-2884, 4596], [-2858, 4572], [-2864, 4532],
    ];
    for (const [lx, lz] of aptLampPts) {
      if (!hitsLocalBld(lx, lz, 1.6) && (!roadIdx || !roadIdx.isOnGroundCarriageway(lx, lz, 0.45))) {
        putPsVintageLamp(lx, lz, fidRoad);
      }
    }
    // Plaza Senayan East, South & Fairmont East Parking Entry/Exit Ticket Kiosks + Boom Barriers + Overhead `P` Portals!
    putParkingGate(-2986.5, 4588.0, 0.08, 7.6, fidRoad);  // Plaza Senayan East Parking North Entry
    putParkingGate(-2986.5, 4712.0, 0.08, 7.6, fidRoad);  // Plaza Senayan East Parking South Exit
    putParkingGate(-3068.0, 4784.0, 0.00, 7.4, fidRoad);  // Plaza Senayan South Parking Portal (`w162174047`)
    putParkingGate(-3080.0, 4256.0, 1.57, 7.2, fidRoad);  // Fairmont East Parking Entry (`w1066747084`, shifted clear of road!)
    // The old STC/Panin portal occupied the interior of the staff canteen.
  }

  /* 5D) OSM-AISLE-ALIGNED SURFACE PARKING LOTS (EAST PLAZA SENAYAN, GEDUNG SERBAGUNA, STC/PANIN)
         Populates EVERY real OSM diagonal `service` parking aisle inside all 3 huge striped lots with
         articulated parked cars, white stall dividers, concrete wheel stops, shaded tree islands & 5-globe lamps! */
  {
    const carMats = [matCarBlk, matCarSlv, matCarWht, matCarBlk, matCarSlv, matCarBlue];

    // Systemic public carriageway & busway exclusion guard (ZERO parked cars or stripes may ever spill onto streets or busways!)
    const PUBLIC_ROAD_RE = /^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|residential|unclassified|busway)$/;
    const pubRoadSegs = [];
    const collectPubRoad = (pts, cls, w) => {
      if (!pts || pts.length < 2 || !PUBLIC_ROAD_RE.test(cls || '')) return;
      const hw = Math.max(3.6, (w || (cls === 'busway' ? 6.5 : cls === 'trunk' || cls === 'primary' ? 11.0 : 7.0)) * 0.5);
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        if (Math.max(ax, bx) < -3480 || Math.min(ax, bx) > -2300 || Math.max(az, bz) < 2940 || Math.min(az, bz) > 5020) continue;
        pubRoadSegs.push([ax, az, bx, bz, hw]);
      }
    };
    if (ctx.REC?.r && ctx.pts2) {
      for (const r of ctx.REC.r) {
        if (r.y && r.y > 2.2) continue;
        if (r.p) collectPubRoad(ctx.pts2(r.p), r.c, r.w);
      }
    } else {
      for (const rd of (ctx.ROADS || [])) {
        const meta = rd.r || rd;
        if (meta.y && meta.y > 2.2) continue;
        const pts = rd.pts || rd.pl?.pts || rd.pl?.p || (meta.p && ctx.pts2 ? ctx.pts2(meta.p) : null);
        collectPubRoad(pts, meta.c, meta.w);
      }
    }
    const hitsPublicRoad = (px, pz, pad = 4.6) => {
      if (roadIdx && roadIdx.isOnGroundCarriageway(px, pz, pad, { arterialOnly: true })) return true;
      for (let i = 0; i < pubRoadSegs.length; i++) {
        const [ax, az, bx, bz, hw] = pubRoadSegs[i];
        const padR = hw + pad;
        if (px < Math.min(ax, bx) - padR || px > Math.max(ax, bx) + padR) continue;
        if (pz < Math.min(az, bz) - padR || pz > Math.max(az, bz) + padR) continue;
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
        if (Math.hypot(px - (ax + dx * t), pz - (az + dz * t)) < padR) return true;
      }
      return false;
    };
    const pointInPoly2 = (px, pz, poly) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
        if (((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi)) inside = !inside;
      }
      return inside;
    };
    const minEdgeDistPoly = (px, pz, poly) => {
      let md = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
        const d = Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
        if (d < md) md = d;
      }
      return md;
    };

    // Spatial occupancy grid (cell 3.2 m) preventing any two cars/islands from overlapping across adjacent aisles!
    const occGrid = new Map();
    const CELL_P = 3.2;
    const isOccupied = (px, pz, minSep = 2.85) => {
      const gx = Math.floor(px / CELL_P), gz = Math.floor(pz / CELL_P);
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        const arr = occGrid.get((gx + ox) * 8192 + (gz + oz));
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          if (Math.hypot(arr[k][0] - px, arr[k][1] - pz) < minSep) return true;
        }
      }
      return false;
    };
    const markOccupied = (px, pz) => {
      const gx = Math.floor(px / CELL_P), gz = Math.floor(pz / CELL_P);
      const key = gx * 8192 + gz;
      let arr = occGrid.get(key);
      if (!arr) occGrid.set(key, arr = []);
      arr.push([px, pz]);
    };

    // Decode real OSM `service` / `parking_aisle` roads directly from `ctx.REC.r` (live browser) or `ctx.ROADS` fallback!
    const aisleSource = [];
    if (ctx.REC?.r && ctx.pts2) {
      for (const r of ctx.REC.r) {
        if ((r.c !== 'service' && r.c !== 'parking_aisle') || r.n || !r.p) continue;
        const pts = ctx.pts2(r.p);
        if (pts && pts.length >= 2) aisleSource.push(pts);
      }
    } else {
      for (const rd of (ctx.ROADS || [])) {
        const meta = rd.r || rd;
        if (meta.c && meta.c !== 'service' && meta.c !== 'parking_aisle') continue;
        if (meta.n) continue;
        const pts = rd.pts || rd.pl?.pts || rd.pl?.p || (meta.p && ctx.pts2 ? ctx.pts2(meta.p) : null);
        if (pts && pts.length >= 2) aisleSource.push(pts);
      }
    }
    let lotIdx = 0;
    for (const zone of SENAYAN_PARKING_LOT_ZONES) {
      lotIdx++;
      if (zone.structuredOnly) continue; // SPARK East Lot uses its own single-pass polygon-clipped layout (ZERO double-stripe flicker!)
      let aisleIdx = 0;
      for (let ri = 0; ri < aisleSource.length; ri++) {
        const pts = aisleSource[ri];
        for (let si = 0; si < pts.length - 1; si++) {
          const [ax, az] = pts[si], [bx, bz] = pts[si + 1];
          const midX = (ax + bx) * 0.5, midZ = (az + bz) * 0.5;
          if (midX < zone.x0 || midX > zone.x1 || midZ < zone.z0 || midZ > zone.z1) continue;
          const segLen = Math.hypot(bx - ax, bz - az);
          if (segLen < 4.5) continue;
          aisleIdx++;
          const ang = Math.atan2(bz - az, bx - ax);
          const nStalls = Math.max(1, Math.floor((segLen - 2.0) / zone.spacing));
          for (let st = 0; st < nStalls; st++) {
            const dist = 1.4 + (st + 0.5) * ((segLen - 2.8) / nStalls);
            const sx = ax + Math.cos(ang) * dist, sz = az + Math.sin(ang) * dist;
            const fAisle = frame(sx, sz, ang);
            for (const sd of [-1, 1]) {
              const [px, pz] = fAisle.P(0, sd * zone.aisleOffset);
              if (px < zone.x0 || px > zone.x1 || pz < zone.z0 || pz > zone.z1) continue;
              if (hitsLocalBld(px, pz) || hitsPublicRoad(px, pz, 4.6) || isOccupied(px, pz, 2.85)) continue;
              markOccupied(px, pz);
              const fStall = frame(px, pz, ang + Math.PI * 0.5);
              LMK.put(matMarkW, box(fStall, 0, zone.spacing * 0.5, 0.145, 4.4, 0.025, 0.11), fidRoad);
              LMK.put(matStone, box(fStall, 1.95 * sd, 0, 0.145, 0.22, 0.12, 1.75), fidRoad);
              const detHash = Math.abs(Math.round(px * 13 + pz * 7 + lotIdx * 31 + aisleIdx * 17 + st * 5)) % 100;
              if (st === 0 && sd === 1 && (aisleIdx % 3 === 0)) {
                LMK.put(matAndesite, box(fStall, 0, 0, PLINTH_EMBED_Y, 4.0, 0.44, 2.2), fidRoad);
                LMK.put(matHedge,    box(fStall, 0, 0, 0.28, 3.4, 0.42, 1.6), fidRoad);
                addSafeTree(px, pz, 11, 0.92);
                putPsVintageLamp(px, pz, fidRoad);
                addSafeShrub(px, 0.65, pz, ang, 0.95, 0.44, 0.85, 0.88, 0.54, 0.64, 'shrubBloom');
              } else if (detHash < Math.round(zone.occupancy * 100)) {
                const cm = carMats[(detHash + lotIdx) % carMats.length];
                const carYaw = ang + (sd > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) + (detHash % 3 === 0 ? Math.PI : 0);
                putParkedCar(px, pz, carYaw, cm, fidRoad);
              }
            }
          }
        }
      }
    }
    // Single-pass polygon-clipped SPARK East Parking Lot strictly inside OSM `w839639781` (ZERO Gatot Subroto / Busway overlap, ZERO double-stripe flicker!)
    {
      const lotPoly = SPARK_EAST_LOT_POLY;
      const fLotGrid = frame(-2395.0, 3110.0, 0.46); // aligned parallel to Jl. Gatot Subroto east edge!
      // Perimeter granite curb edging hugging real OSM lot edges cleanly inside lot
      for (let i = 0; i < lotPoly.length; i++) {
        const [ax, az] = lotPoly[i], [bx, bz] = lotPoly[(i + 1) % lotPoly.length];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 3.0) continue;
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        if (hitsPublicRoad(mx, mz, 2.4)) continue;
        LMK.put(matStone, box(frame(mx, mz, Math.atan2(bz - az, bx - ax)), 0, 0, PLINTH_EMBED_Y, len, 0.42, 0.45), fidRoad);
      }
      // Double-loaded parking bays separated by clean 6.8 m driving aisles (`rowStep = 16.5 m`, `bayStep = 3.25 m`)
      let rowIdx = 0;
      for (let du = -54.0; du <= 54.0; du += 16.5) {
        rowIdx++;
        for (const side of [-2.45, 2.45]) {
          let stallIdx = 0;
          for (let dv = -92.0; dv <= 92.0; dv += 3.25) {
            stallIdx++;
            const [sx, sz] = fLotGrid.P(du + side, dv);
            if (!pointInPoly2(sx, sz, lotPoly) || minEdgeDistPoly(sx, sz, lotPoly) < 3.8) continue;
            if (hitsLocalBld(sx, sz) || hitsPublicRoad(sx, sz, 5.2) || isOccupied(sx, sz, 2.85)) continue;
            markOccupied(sx, sz);
            const fSt = frame(sx, sz, fLotGrid.a);
            LMK.put(matMarkW, box(fSt, 0, 1.62, 0.16, 4.45, 0.025, 0.11), fidRoad);
            LMK.put(matStone, box(fSt, side < 0 ? 1.95 : -1.95, 0, 0.16, 0.22, 0.12, 1.75), fidRoad);
            const dh = Math.abs(Math.round(sx * 11 + sz * 13 + rowIdx * 23 + stallIdx * 7)) % 100;
            if (stallIdx % 8 === 0 && side > 0) {
              LMK.put(matAndesite, box(fSt, 0, 0, PLINTH_EMBED_Y, 4.2, 0.46, 2.2), fidRoad);
              LMK.put(matHedge,    box(fSt, 0, 0, 0.30, 3.6, 0.42, 1.65), fidRoad);
              addSafeTree(sx, sz, 11, 0.90);
              putPsVintageLamp(sx, sz, fidRoad);
            } else if (dh < 64) {
              putParkedCar(sx, sz, fLotGrid.a + (dh % 2 === 0 ? 0 : Math.PI), carMats[dh % carMats.length], fidRoad);
            }
          }
        }
      }
      // SPARK East entry security booth & boom gate cleanly inside SW lot entrance (`-2408, 3145`)
      const fGateSp = frame(-2404.0, 3148.0, 0.46);
      if (pointInPoly2(-2404.0, 3148.0, lotPoly) && !hitsPublicRoad(-2404.0, 3148.0, 4.5)) {
        LMK.put(matWhite,     box(fGateSp, 0, 0, PLINTH_EMBED_Y, 2.2, 2.8, 3.0), fidRoad);
        LMK.put(matDarkCharc, box(fGateSp, 0, 0, 2.65, 2.8, 0.25, 3.6), fidRoad);
        LMK.put(matGbkRed,    box(fGateSp, 2.8, 0, 1.02, 3.4, 0.11, 0.11), fidRoad);
      }
    }
    // Keep reference to legacy surface lot anchor islands for perimeter shade & vintage lamps
    for (let li = 0; li < SENAYAN_SURFACE_PARKING_LOTS.length; li++) {
      const lot = SENAYAN_SURFACE_PARKING_LOTS[li];
      if (lot.id === 'stc_panin_lot') continue; // Panin owns the islands too.
      const fLot = frame(lot.cx, lot.cz, lot.yaw);
      for (const sd of [-1, 1]) {
        const [lx, lz] = fLot.P(sd * 9.0, 0);
        if (!hitsLocalBld(lx, lz)) {
          putPsVintageLamp(lx, lz, fidRoad);
          addSafeTree(lx + sd * 1.4, lz, 11, 0.92);
        }
      }
    }
  }
}
