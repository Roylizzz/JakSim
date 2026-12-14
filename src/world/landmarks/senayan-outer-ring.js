import { initGbkSoftballStand } from './gbk-softball-stands.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import * as THREE from 'three';
import {
  PLINTH_EMBED_Y,
  dominantWallAngle,
  safeRoofBox,
  tubeBetween,
} from '../arch/tectonic-kernel.js';
import { put3DText, put3DTextOnRing } from './text-3d.js';

/**
 * GREATER SENAYAN OUTER RING — 15 BESPOKE LANDMARKS & COMPLETE CONTEXTUAL STREETSCAPES
 * ------------------------------------------------------------------------------------
 * Grounded in 2026 Google Maps Satellite + May/Jun 2025 & Nov 2024 Street View
 * (`docs/research/senayan-outer-ring-gate1.md`):
 *   1) Indonesia Arena GBK Outer Plaza & Gallery (`w754516403` — suppresses duplicate 9m shell!)
 *   2) Balai Sidang JCC Assembly Hall & Concourse (`w153303496` — replaces flat matte-orange slab!)
 *      + Exhibition Hall A (`w1371873079`)
 *   3) GBK Baseball & Softball Stadium Grandstand (`w403720960`)
 *   4) Apartemen Senayan Residence Towers 1–3 (`w227727334`, `w227727336`, `w227727338`),
 *      Clubhouse (`w493601508`), interior turquoise lagoon pool deck & neoclassical `GATE 1`
 *   5) Masjid Raya Al-Insan Patal Senayan (`w227727335`)
 *   6) SMA Negeri 82 Jakarta (`w157350396`) + blue Betawi gateway & ceremony/basketball court
 *   7) Masjid Jami' At-Taqwa Sriwijaya (`w519511045`) + twin-domed Islamic archway
 *   8) Beautika Hang Lekir (`w124485226`) + diamond-lattice 2F screen & red popup tent
 *   9) GIS Senayan PLN (`w498465844`), Samba Futsal (`w493579945`), Masjid Nurul Falah (`w493582386`)
 *  10) Contextual Site & Corridor Environments:
 *      - SPBU 34.102.06 Hang Lekir adjacent terrain cleanup, Pertamina totem, ATM booth & planters
 *      - Jl. Patal Senayan 1 & Simprug Boulevard + Senayan Golf slotted concrete wall & safety net
 *      - Jl. Hang Tuah / Jl. Daha / Jl. Sriwijaya sidewalks, kanstin curbs & warm night PJU lamps
 *
 * Zero new literal `patch()` shader keys; 100% deterministic (zero `Math.random()`);
 * every `own: true` entry paired 1:1 with `addDet`; safe compact Stage-1 tree species only.
 */

export const SENAYAN_OUTER_RING_CURATION = {
  w754516403:  { n: 'Indonesia Arena GBK (Plasa & Galeri Luar)', h: 12.0, st: 2, t: 'stadium', own: true, note: 'Plasa granit bertingkat, galeri roster berlubang, pagar GBK & monumen huruf 3D INDONESIA ARENA yang menggantikan poligon duplikat 9 m di bawah Indonesia Arena (w29203124).' },
  w153303496:  { n: 'Balai Sidang Jakarta Convention Center (Assembly Hall)', h: 16.0, st: 2, t: 'public', own: true, note: 'Kompleks Assembly Hall & Cendrawasih JCC berfasad batu travertin-kaca gelap, atap berusuk tembaga-terakota dengan skylight monitor, halaman utilitas MEP & huruf 3D JAKARTA CONVENTION CENTER.' },
  w1371873079: { n: 'Hall A Jakarta Convention Centre', h: 16.5, st: 2, t: 'public', own: true, note: 'Sayap pameran selatan Hall A JCC sepanjang Jl. Gerbang Pemuda berkolonade putih, atap pameran berusuk perak-tembaga, kanopi drop-off & huruf 3D JCC HALL A.' },
  w403720960:  { n: 'Tribun Stadion Softball GBK', h: 15.1, st: 2, t: 'stadium', own: true, note: 'Tribun terbuka dua sisi beratap baja miring dan galeri penghubung. Tinggi dan detail perkiraan.' },
  w227727334:  { n: 'Apartemen Senayan Residence Tower 1', h: 84.0, st: 2, t: 'apartments', own: true, note: 'Menara hunian neoklasik krem-beige Apartemen Senayan Residence Tower 1 berloggia balkon reses & atap mahkota limas merah-cokelat gelap dengan lentera cupola.' },
  w227727336:  { n: 'Apartemen Senayan Residence Tower 2', h: 84.0, st: 2, t: 'apartments', own: true, note: 'Menara hunian neoklasik krem-beige Apartemen Senayan Residence Tower 2 berloggia balkon reses & atap mahkota limas merah-cokelat gelap dengan lentera cupola.' },
  w227727338:  { n: 'Apartemen Senayan Residence Tower 3', h: 84.0, st: 2, t: 'apartments', own: true, note: 'Menara hunian neoklasik krem-beige Apartemen Senayan Residence Tower 3 berloggia balkon reses & atap mahkota limas merah-cokelat gelap dengan lentera cupola.' },
  w493601508:  { n: 'Clubhouse & Kolam Resor Apartemen Senayan Residence', h: 9.5, st: 2, t: 'commercial', own: true, note: 'Clubhouse neoklasik, dek kolam renang laguna toska, kabana taman & gerbang lengkung GATE 1 berpos satpam di Jl. Patal Senayan Simprug.' },
  w227727335:  { n: 'Masjid Raya Al-Insan Patal Senayan', h: 13.5, st: 2, t: 'mosque', own: true, note: 'Masjid Raya Al-Insan berfasad batu pasir hangat & pilar arang, 3 kanopi teras lengkung perunggu gelap, jendela kaca patri, atap tajug bertingkat & monumen 3D MASJID RAYA AL-INSAN.' },
  w157350396:  { n: 'SMA Negeri 82 Jakarta', h: 9.2, st: 2, t: 'school', own: true, note: 'Kompleks sekolah 2 lantai warna kuning mustar-krem beratap genteng terakota, lapangan upacara/basket & tiang bendera, gerbang lengkung biru Betawi & huruf 3D SMAN 82 JAKARTA.' },
  w519511045:  { n: "Masjid Jami' At-Taqwa Sriwijaya", h: 12.0, st: 2, t: 'mosque', own: true, note: 'Masjid putih-krem beratap limasan cokelat gelap berkubah tengah & menara, portiko gable bertingkat berhuruf emas 3D MASJID AT-TAQWA & gerbang kubah kembar Jl. Sriwijaya.' },
  w124485226:  { n: 'Beautika Hang Lekir', h: 8.5, st: 2, t: 'restaurant', own: true, note: 'Restoran Manado 2 lantai di sudut Jl. Hang Lekir berlayar kisi wajik hijau-putih lantai 2, kanopi gelombang, tenda merah, pelataran parkir konblok diagonal & huruf 3D BEAUTIKA.' },
  w498465844:  { n: 'GIS Senayan (Gardu Induk PLN 150kV)', h: 12.5, st: 1, t: 'industrial', own: true, note: 'Gedung Gardu Induk Gas-Insulated PLN Senayan berfasad kisi ventilasi industri, atap utilitas rapi & pagar pengaman.' },
  w493579945:  { n: 'Samba Futsal Senayan', h: 8.0, st: 1, t: 'sports', own: true, note: 'Aula olahraga futsal beratap lengkung baja perak-toska, dinding jaring ventilasi & pelataran parkir di koridor Patal Senayan.' },
  w493582386:  { n: 'Masjid Nurul Falah PLTD Senayan', h: 9.0, st: 1, t: 'mosque', own: true, note: 'Masjid lingkungan PLTD Senayan berfasad putih-hijau lembut, atap limasan berkubah puncak & halaman wudhu.' },
};

function ringBounds(ring) {
  let mnX = Infinity, mxX = -Infinity, mnZ = Infinity, mxZ = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const x = ring[i][0], z = ring[i][1];
    if (x < mnX) mnX = x;
    if (x > mxX) mxX = x;
    if (z < mnZ) mnZ = z;
    if (z > mxZ) mxZ = z;
  }
  return { mnX, mxX, mnZ, mxZ, cx: (mnX + mxX) * 0.5, cz: (mnZ + mxZ) * 0.5, w: mxX - mnX, d: mxZ - mnZ };
}

export function initSenayanOuterRing(ctx) {
  const { frame, hip, safeInset, hollowParapet, polyLimasan } = ctx.LK;
  const {
    LMK, addDet, addFeat, archGlassPBR, archSolidPBR, box, cyl, edges, ext,
    matAndesite, matCyanGlass, matTerra, matWhiteClean, spireM, stoneLM, woodLM,
  } = ctx;

  // Register curated outdoor plazas/courts as sterile so procedural clutter never drops inside them
  ctx.CUSTOM_STERILE_RECTS = ctx.CUSTOM_STERILE_RECTS || [];
  ctx.CUSTOM_STERILE_RECTS.push(
    [-3740, -3632, 4255, 4368], // Senayan Residence resort lagoon courtyard
    [-3358, -3292, 5002, 5066], // SPBU 34.102.06 Hang Lekir cleaned forecourt
    [-3108, -3062, 5205, 5322], // SMA Negeri 82 courtyard & ceremony court
    [-2774, -2704, 5196, 5244], // Masjid At-Taqwa forecourt
  );

  /* Shared PBR Materials (ZERO new literal patch() shader keys!) */
  const matCream      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.48, metalness: 0.04 }), 'sorCrm',  { scale: 0.36, wetK: 0.20 });
  const matSandstone  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd6c4a4, roughness: 0.56, metalness: 0.04 }), 'sorSnd',  { scale: 0.38, wetK: 0.22 });
  const matTravertine = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdccbb0, roughness: 0.52, metalness: 0.04 }), 'sorTrv',  { scale: 0.36, wetK: 0.22 });
  const matWhite      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf1f0ea, roughness: 0.42, metalness: 0.05 }), 'sorWht',  { scale: 0.34, wetK: 0.18 });
  const matStone      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbcb9b0, roughness: 0.68, metalness: 0.03 }), 'sorStn',  { scale: 0.44, wetK: 0.24 });
  const matAsphalt    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x353941, roughness: 0.78, metalness: 0.04 }), 'sorAsp',  { scale: 0.46, wetK: 0.28 });
  const matDarkCharc  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.44, metalness: 0.46 }), 'sorChrc', { scale: 0.38, wetK: 0.18 });
  const matBronze     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b382c, roughness: 0.38, metalness: 0.54 }), 'sorBrz',  { scale: 0.36, wetK: 0.16 });
  const matSilverAcp  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9d1da, roughness: 0.34, metalness: 0.48 }), 'sorAcp',  { scale: 0.34, wetK: 0.16 });
  const matCopperRoof = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa6583e, roughness: 0.52, metalness: 0.24 }), 'sorCop',  { scale: 0.38, wetK: 0.22 });
  const matRedBrown   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c2d24, roughness: 0.62, metalness: 0.08 }), 'sorRbr',  { scale: 0.40, wetK: 0.22 });
  const matDarkBrown  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c3728, roughness: 0.58, metalness: 0.06 }), 'sorDbr',  { scale: 0.40, wetK: 0.22 });
  const matTealRoof   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e5c52, roughness: 0.48, metalness: 0.22 }), 'sorTeal', { scale: 0.38, wetK: 0.20 });
  const matMustard    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xddb652, roughness: 0.58, metalness: 0.03 }), 'sorMus',  { scale: 0.36, wetK: 0.22 });
  const matBetawiBlu  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1d68b8, roughness: 0.42, metalness: 0.18 }), 'sorBBl',  { scale: 0.36, wetK: 0.16 });
  const matPertRed    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.38, metalness: 0.18 }), 'sorRed',  { scale: 0.36, wetK: 0.16 });
  const matPertGrn    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e6b3e, roughness: 0.46, metalness: 0.24 }), 'sorGrn',  { scale: 0.38, wetK: 0.18 });
  const matGold       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8b254, roughness: 0.28, metalness: 0.74 }), 'sorGld',  { scale: 0.34, wetK: 0.14 });
  const matClayField  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb8764a, roughness: 0.88, metalness: 0.02 }), 'sorBrk',  { scale: 0.38, wetK: 0.26 });
  const matBikeGrn    = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0x2b8753, roughness: 0.68, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'sorBke', { scale: 0.44, wetK: 0.22 });
  const matTurf       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b7135, roughness: 0.88, metalness: 0.01 }), 'sorTrf',  { scale: 0.36, wetK: 0.24 });
  const matHedge      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x225827, roughness: 0.84, metalness: 0.01 }), 'sorHdg',  { scale: 0.50, wetK: 0.24 });
  const matPoolLagoon = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1da8c8, roughness: 0.12, metalness: 0.12 }), 'sorPlL',  { scale: 0.30, wetK: 0.10 });
  const matCourtBlu   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x25507d, roughness: 0.74, metalness: 0.02 }), 'sorCtB',  { scale: 0.42, wetK: 0.24 });
  const matRoofDark   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.74, metalness: 0.08 }), 'sorRfD',  { scale: 0.44, wetK: 0.24 });
  const matKanstinB   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1f2228, roughness: 0.74, metalness: 0.04 }), 'sorKsB',  { scale: 0.42, wetK: 0.22 });
  const matWarmLit    = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xfff3d4, emissive: new THREE.Color(0xffc96b), emissiveIntensity: 1.05, roughness: 0.28, metalness: 0.05,
  }), 'sorWmL', { scale: 0.32, wetK: 0.10 });
  const matFloodLed   = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xf4f8ff, emissive: new THREE.Color(0xe6f0ff), emissiveIntensity: 1.15, roughness: 0.24, metalness: 0.10,
  }), 'sorFld', { scale: 0.32, wetK: 0.10 });
  const matCarBlk     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x20252d, roughness: 0.26, metalness: 0.58 }), 'sorCBk',  { scale: 0.32, wetK: 0.12 });
  const matCarSlv     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbac2cc, roughness: 0.28, metalness: 0.62 }), 'sorCSl',  { scale: 0.32, wetK: 0.12 });
  const matCarWht     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe8eaed, roughness: 0.30, metalness: 0.36 }), 'sorCWh',  { scale: 0.32, wetK: 0.12 });
  const matGlassWrm   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x283a46, roughness: 0.09, metalness: 0.14 }), 'sorGlW',  { floorH: 3.3, bayW: 2.0, envBoost: 1.58, nightLit: 1.32, warmTint: true });
  const matGlassDk    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1a3448, roughness: 0.08, metalness: 0.18 }), 'sorGlD',  { floorH: 3.6, bayW: 2.2, envBoost: 1.76, nightLit: 1.18 });
  const matGlassStn   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x26546c, roughness: 0.10, metalness: 0.16 }), 'sorGlS',  { floorH: 3.4, bayW: 1.8, envBoost: 1.64, nightLit: 1.42, warmTint: true });

  const extraTrees  = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
  const extraShrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);
  const addSafeTree = (x, z, sp = 11, sc = 0.92) => {
    // Only compact urban species (3=palem, 8=tabebuya, 11=glodokan/ketapang_tier, 13=palem_botol)
    const safeSp = (sp === 3 || sp === 8 || sp === 11 || sp === 13) ? sp : 11;
    extraTrees.push([x, z, safeSp, sc, 0.90, 2]);
  };
  const addSafeShrub = (x, y, z, yaw, sx, sy, sz, r, g, b) => {
    extraShrubs.push([x, y, z, yaw, sx, sy, sz, r, g, b]);
  };

  const putParkedCar = (x, z, yaw, bodyMat, fid) => { parkVehicle(ctx, x, z, -yaw, 0.2); };

  const hipRect = (fr, du, dv, y0, w, d, h) => {
    const [cxH, czH] = fr.P(du, dv);
    if (w >= d) return hip(frame(cxH, czH, fr.a), -w * 0.5, w * 0.5, -d * 0.5, d * 0.5, y0, y0 + h);
    return hip(frame(cxH, czH, fr.a + Math.PI * 0.5), -d * 0.5, d * 0.5, -w * 0.5, w * 0.5, y0, y0 + h);
  };

  const putWarmLamp = (x, z, h = 5.4, poleMat = matDarkCharc, fid = -1) => {
    LMK.put(poleMat,    cyl(x, z, PLINTH_EMBED_Y, h + 0.15, 0.10, 0.06, 8), fid);
    LMK.put(poleMat,    cyl(x, z, h - 0.10, 0.16, 0.24, 0.12, 8), fid);
    LMK.put(matWarmLit, cyl(x, z, h + 0.06, 0.30, 0.22, 0.20, 8), fid);
  };

  const putFenceSegment = (ax, az, bx, bz, postMat, railMat, fid, h = 2.05, step = 4.5) => {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1.5) return;
    const ang = Math.atan2(bz - az, bx - ax);
    const fS = frame((ax + bx) * 0.5, (az + bz) * 0.5, ang);
    LMK.put(postMat, box(fS, 0, 0, PLINTH_EMBED_Y, len, 0.58, 0.34), fid);
    LMK.put(railMat, box(fS, 0, 0, h - 0.16, len, 0.08, 0.09), fid);
    LMK.put(railMat, box(fS, 0, 0, 0.68, len, 0.07, 0.08), fid);
    const nPost = Math.max(2, Math.floor(len / step));
    for (let k = 0; k <= nPost; k++) {
      const u = -len * 0.5 + (k / nPost) * len;
      LMK.put(postMat, box(fS, u, 0, 0.40, 0.32, h - 0.30, 0.38), fid);
      if (k < nPost) {
        const sub = Math.max(2, Math.floor((len / nPost) / 0.85));
        for (let s = 1; s < sub; s++) {
          const su = u + (s / sub) * (len / nPost);
          LMK.put(railMat, box(fS, su, 0, 0.42, 0.05, h - 0.52, 0.05), fid);
        }
      }
    }
  };

  /* =========================================================================
     1) INDONESIA ARENA GBK OUTER PLAZA & GALLERY (`w754516403` — VERIFIED May 2025 SV!)
        Suppresses duplicate 9m generic OSM podium swallowing `w29203124`,
        replaces with stepped granite plaza, perforated perimeter roster apron,
        green bike lane, GBK fence & TRUE 3D `INDONESIA ARENA` entry monument!
     ========================================================================= */
  addDet('w754516403', ({ fid, ring }) => {
    const b = ringBounds(ring);
    const ang = dominantWallAngle(ring);
    // Crisp stepped outer granite arrival terrace strictly low (y <= 0.65m) so w29203124's colonnade shines clean!
    LMK.put(matStone,     ext([ring], PLINTH_EMBED_Y, 0.34), fid);
    LMK.put(matWhite,     hollowParapet(ring, 0.32, 0.72, 0.0, 0.95), fid);
    LMK.put(matBikeGrn,   box(frame(b.cx, b.mxZ + 4.8, 0), 0, 0, 0.14, b.w * 0.86, 0.04, 2.6), fid);
    // Warm architectural plaza bollards & perimeter uplight lamps along South & West Jl. Gerbang Pemuda approach
    for (let x = b.mnX + 10; x <= b.mxX - 10; x += 14) {
      putWarmLamp(x, b.mxZ + 2.4, 5.6, matDarkCharc, fid);
      LMK.put(matAndesite, box(frame(x + 7, b.mxZ + 1.8, 0), 0, 0, PLINTH_EMBED_Y, 4.2, 0.62, 1.4), fid);
      LMK.put(matHedge,    box(frame(x + 7, b.mxZ + 1.8, 0), 0, 0, 0.45, 3.6, 0.58, 0.95), fid);
      if (Math.round(x) % 28 === 0) addSafeTree(x + 7, b.mxZ + 8.0, 11, 0.94);
    }
    // Iconic South Entrance Monument Wall with TRUE 3D `INDONESIA ARENA` facing Jl. Gerbang Pemuda!
    const fMon = frame(b.cx - 14, b.mxZ + 0.8, 0);
    LMK.put(matDarkCharc, box(fMon, 0, 0, PLINTH_EMBED_Y, 22.0, 3.45, 1.35), fid);
    LMK.put(matSilverAcp, box(fMon, 0, 0, 3.30, 22.6, 0.24, 1.55), fid);
    LMK.put(matWarmLit,   box(fMon, 0, 0.72, 0.45, 20.5, 0.14, 0.12), fid);
    const [mX, mZ] = fMon.P(0, 0.74);
    put3DText(LMK, matWhite, 'INDONESIA ARENA', mX, 1.40, mZ, fMon.v[0], fMon.v[1], 1.25, 0.24, fid, 0.14, 0.12);
    void ang;
  });

  /* =========================================================================
     2) BALAI SIDANG JAKARTA CONVENTION CENTER (`w153303496` + Hall A `w1371873079`)
        Eliminates giant flat matte-orange generic slab (`vp10`) while strictly
        clearing `jaksel-iconic-venues.js`'s Plenary Dome (`-2166, 3352`) and Hall B (`-2302, 3350`)!
     ========================================================================= */
  addDet('w153303496', ({ fid, ring }) => {
    const H = 11.4;
    const inGls = safeInset(ring, 0.65) || ring;
    const inRf  = safeInset(ring, 1.30) || inGls;
    // 1) Crisp white travertine podium base & recessed dark-glass concourse perimeter
    LMK.put(matStone,      ext([ring], PLINTH_EMBED_Y, 0.65), fid);
    LMK.put(matGlassDk,    ext([inGls], 0.65, H - 1.2), fid);
    LMK.put(matTravertine, ext([ring], 0.65, 2.25), fid);
    LMK.put(matWhite,      hollowParapet(ring, H - 1.2, H + 1.35, 0.0, 1.35), fid);
    LMK.put(matDarkCharc,  hollowParapet(ring, H + 1.30, H + 1.55, -0.04, 1.42), fid);
    LMK.put(matRoofDark,   ext([inRf], H - 1.0, H - 0.18), fid);

    // 2) Exterior structural travertine pilasters on all major outer walls
    for (const e of edges(ring, 12.0)) {
      const nBay = Math.max(2, Math.floor(e.l / 7.5));
      for (let k = 0; k <= nBay; k++) {
        LMK.put(matTravertine, box(e.fr, (k / nBay) * e.l, -0.25, 0.65, 0.85, H - 0.55, 0.95), fid);
      }
      LMK.put(matWhite, box(e.fr, e.l * 0.5, -0.20, 6.2, e.l, 0.58, 0.72), fid);
    }

    // 3) Assembly Hall SE & Cendrawasih SW Standing-Seam Ribbed Terracotta-Copper Roofs + Skylight Monitors
    //    (Strictly south of z >= 3418 so 100% clear of Plenary Dome at z=3352 and Hall B at z<=3401!)
    const fAsm = frame(-2192.0, 3458.0, 0);
    LMK.put(matWhite,      box(fAsm, 0, 0, H - 0.18, 128.0, 3.6, 66.0), fid);
    LMK.put(matRoofDark,   box(fAsm, 0, 0, H + 3.40, 125.0, 0.28, 63.0), fid);
    for (let u = -56; u <= 56; u += 11.2) {
      LMK.put(matCopperRoof, box(fAsm, u, 0, H + 3.65, 7.6, 1.35, 60.0), fid);
      LMK.put(matSilverAcp,  box(fAsm, u, 0, H + 5.00, 1.15, 0.28, 60.6), fid);
    }
    // Central clerestory skylight lantern + screened MEP chiller yard on Assembly roof
    LMK.put(matSilverAcp, box(fAsm, -6, 0, H + 4.95, 58.0, 1.45, 9.5), fid);
    LMK.put(matCyanGlass, box(fAsm, -6, 0, H + 6.35, 54.0, 0.24, 7.8), fid);
    for (const [mu, mv] of [[44, -18], [44, 18]]) {
      LMK.put(matDarkCharc, box(fAsm, mu, mv, H + 3.65, 16.0, 2.35, 11.5), fid);
      LMK.put(matSilverAcp, box(fAsm, mu, mv, H + 6.00, 15.2, 0.24, 10.6), fid);
    }

    const fCen = frame(-2305.0, 3454.0, 0);
    LMK.put(matWhite,      box(fCen, 0, 0, H - 0.18, 72.0, 2.9, 68.0), fid);
    for (let v = -27; v <= 27; v += 10.8) {
      LMK.put(matCopperRoof, box(fCen, 0, v, H + 2.70, 68.0, 1.10, 7.2), fid);
      LMK.put(matCyanGlass,  box(fCen, 0, v, H + 3.80, 62.0, 0.22, 1.8), fid);
    }

    // 4) South Jl. Gerbang Pemuda Arrival Plaza & Warm Perimeter Lamps
    for (let x = -2336; x <= -2140; x += 22) {
      putWarmLamp(x, 3534.5, 6.0, matDarkCharc, fid);
    }
  });

  addDet('w1371873079', ({ fid, cx, cz, ring }) => {
    const H = 16.2;
    const b = ringBounds(ring);
    const ang = dominantWallAngle(ring);
    const fH = frame(b.cx, b.cz, ang);
    const inGls = safeInset(ring, 0.65) || ring;
    LMK.put(matStone,     ext([ring], PLINTH_EMBED_Y, 0.55), fid);
    LMK.put(matGlassDk,   ext([inGls], 0.55, H - 1.4), fid);
    LMK.put(matWhite,     ext([ring], 0.55, 2.1), fid);
    LMK.put(matWhite,     hollowParapet(ring, H - 1.4, H + 1.25, 0.0, 1.15), fid);
    LMK.put(matRoofDark,  ext([safeInset(ring, 1.1) || inGls], H - 1.2, H - 0.2), fid);
    // Bold white colonnade pilasters & horizontal sun-brise fins facing Jl. Gerbang Pemuda (+Z)
    for (const e of edges(ring, 12.0)) {
      const nBay = Math.max(4, Math.floor(e.l / 7.2));
      for (let k = 0; k <= nBay; k++) {
        LMK.put(matWhite, box(e.fr, (k / nBay) * e.l, -0.30, 0.55, 0.78, H - 0.5, 1.05), fid);
      }
      LMK.put(matSilverAcp, box(e.fr, e.l * 0.5, -0.35, 7.6, e.l, 0.52, 0.85), fid);
    }
    // Ribbed standing-seam silver-copper exhibition roof bays across full 218 m hall
    for (let u = -96; u <= 96; u += 12.0) {
      LMK.put(matSilverAcp,  box(fH, u, 0, H - 0.15, 8.2, 1.45, 16.5), fid);
      LMK.put(matCopperRoof, box(fH, u, 0, H + 1.28, 7.2, 0.28, 15.6), fid);
    }
    // Covered south main drop-off canopy + TRUE 3D `JCC HALL A`
    LMK.put(matWhite,     box(fH, 0, 13.5, 5.4, 38.0, 0.85, 8.2), fid);
    LMK.put(matWarmLit,   box(fH, 0, 13.5, 5.26, 34.0, 0.12, 6.4), fid);
    for (const du of [-16, -5.5, 5.5, 16]) {
      LMK.put(matTravertine, cyl(...fH.P(du, 16.8), PLINTH_EMBED_Y, 5.65, 0.42, 0.36, 10), fid);
    }
    put3DTextOnRing(LMK, edges, matWhite, 'JCC HALL A', ring, cx, cz, 0, 1, H - 0.55, 1.95, 0.38, fid, {
      track: 0.16, embed: 0.22, carrierMat: matDarkCharc, maxFrac: 0.42,
    });
  });

  /* =========================================================================
     3) GBK Softball Stadium: two exposed seating banks and shared access.
     ========================================================================= */
  initGbkSoftballStand(ctx, {
    stone: matStone, white: matWhite, dark: matDarkCharc, glass: matGlassDk,
    teal: matTealRoof, silver: matSilverAcp, lamp: matFloodLed,
    clay: matClayField, turf: matTurf,
  }, 'GBK SOFTBALL');

  /* =========================================================================
     4) APARTEMEN SENAYAN RESIDENCE TOWERS 1–3 (`w227727334`, `w227727336`, `w227727338`)
        & CLUBHOUSE + LAGOON POOL + GATE 1 (`w493601508`) — VERIFIED `step_253_shot_1` & `step_259_shot_1`!
     ========================================================================= */
  const buildSenayanResTower = (id, label) => {
    addDet(id, ({ fid, ring }) => {
      const H = 84.0, podH = 9.5;
      const inGls = safeInset(ring, 0.62) || ring;
      const inRf  = safeInset(ring, 1.20) || inGls;
      const b = ringBounds(ring);
      const ang = dominantWallAngle(ring);

      // 1) Travertine residential podium & warm-lit lobby colonnade
      LMK.put(matStone,      ext([ring], PLINTH_EMBED_Y, 0.85), fid);
      LMK.put(matGlassWrm,   ext([inGls], 0.85, podH - 0.6), fid);
      LMK.put(matTravertine, ext([ring], 0.85, 2.2), fid);
      LMK.put(matCream,      ext([ring], podH - 1.1, podH + 0.35), fid);

      // 2) Neoclassical cream/beige shaft with recessed glazing & crisp horizontal floor cornices
      LMK.put(matGlassWrm, ext([inGls], podH + 0.35, H - 3.6), fid);
      for (let y = podH + 3.2; y <= H - 4.2; y += 3.35) {
        LMK.put(matCream, ext([ring], y, y + 0.72), fid);
      }
      // Corner pilasters, recessed balcony mullions & dark bronze balcony railings on ALL facades
      for (const e of edges(ring, 5.0)) {
        const nBay = Math.max(2, Math.floor(e.l / 4.2));
        const bayW = e.l / nBay;
        for (let k = 0; k <= nBay; k++) {
          const u = k * bayW;
          const isCorner = (k === 0 || k === nBay);
          LMK.put(matCream, box(e.fr, u, -0.26, 0.85, isCorner ? 1.15 : 0.62, H - 3.6, isCorner ? 1.15 : 0.78), fid);
          if (k < nBay) {
            for (let fl = 0; fl < 21; fl += 2) {
              const yB = podH + 0.85 + fl * 3.35;
              if (yB < H - 5.2) {
                LMK.put(matBronze, box(e.fr, u + bayW * 0.5, -0.45, yB, bayW * 0.76, 0.95, 0.14), fid);
              }
            }
          }
        }
      }

      // 3) Neoclassical entablature + SIGNATURE DARK REDDISH-BROWN PYRAMIDAL HIPPED CROWN & CUPOLA (`step_253_shot_1`!)
      LMK.put(matCream,     hollowParapet(ring, H - 3.6, H + 0.45, 0.0, 1.35), fid);
      LMK.put(matSandstone, hollowParapet(ring, H + 0.42, H + 1.15, -0.18, 1.55), fid);
      LMK.put(matRoofDark,  ext([inRf], H - 1.2, H - 0.15), fid);

      const rb = safeRoofBox(ring, { margin: 1.4, maxW: 38.0, maxD: 24.0 });
      if (rb && rb.pw >= 8 && rb.pd >= 6) {
        const fR = frame(rb.cx, rb.cz, rb.ang);
        const rw = rb.pw * 0.96, rd = rb.pd * 0.96;
        // Steep reddish-brown pyramidal hip crown matching satellite & Street View
        LMK.put(matRedBrown, hipRect(fR, 0, 0, H + 0.45, rw, rd, 7.6), fid);
        // Warm illuminated cupola lantern crowning the pyramidal peak
        LMK.put(matCream,    box(fR, 0, 0, H + 7.2, 6.2, 2.2, 5.2), fid);
        LMK.put(matWarmLit,  box(fR, 0, 0, H + 7.6, 5.4, 1.2, 4.4), fid);
        LMK.put(matRedBrown, hipRect(fR, 0, 0, H + 9.4, 6.8, 5.8, 2.4), fid);
        LMK.put(matGold,     cyl(rb.cx, rb.cz, H + 11.7, 2.4, 0.10, 0.04, 6), fid);
      } else {
        LMK.put(matRedBrown, polyLimasan(ring, H + 0.45, 6.8), fid);
      }
      void b; void ang; void label;
    });
  };
  buildSenayanResTower('w227727334', 'Tower 1');
  buildSenayanResTower('w227727336', 'Tower 2');
  buildSenayanResTower('w227727338', 'Tower 3');

  addDet('w493601508', ({ fid, ring }) => {
    const H = 9.2;
    const inGls = safeInset(ring, 0.60) || ring;
    const b = ringBounds(ring);
    const ang = dominantWallAngle(ring);

    // 1) Neoclassical Clubhouse with recessed arched gallery & dark reddish-brown hipped roof
    LMK.put(matStone,    ext([ring], PLINTH_EMBED_Y, 0.55), fid);
    LMK.put(matGlassWrm, ext([inGls], 0.55, H - 1.2), fid);
    LMK.put(matCream,    ext([ring], 0.55, 1.75), fid);
    LMK.put(matCream,    ext([ring], H - 1.35, H), fid);
    for (const e of edges(ring, 4.5)) {
      const nBay = Math.max(2, Math.floor(e.l / 3.8));
      for (let k = 0; k <= nBay; k++) {
        LMK.put(matCream, box(e.fr, (k / nBay) * e.l, -0.22, 0.55, 0.55, H - 0.5, 0.68), fid);
      }
    }
    LMK.put(matRedBrown, polyLimasan(ring, H, 3.6), fid);

    // 2) Interior Turquoise Resort Lagoon Pool Deck, Cabanas, Loungers & Tropical Palms
    //    (Nestled cleanly in courtyard between Towers 1, 2 & 3 at `x:-3722..-3676, z:4290..4335`!)
    const fLag = frame(-3702.0, 4312.5, 0);
    LMK.put(matTravertine, box(fLag, 0, 0, PLINTH_EMBED_Y, 44.0, 0.34, 42.0), fid);
    LMK.put(matTurf,       box(fLag, 0, 0, 0.14, 41.0, 0.08, 39.0), fid);
    LMK.put(matTravertine, box(fLag, 0, 0, 0.18, 34.0, 0.16, 30.0), fid);
    // Freeform dual-lobe turquoise resort lagoon pool + crisp white coping
    LMK.put(matWhite,      cyl(-3705.0, 4308.0, 0.24, 0.16, 12.2, 12.2, 24), fid);
    LMK.put(matPoolLagoon, cyl(-3705.0, 4308.0, 0.30, 0.14, 11.2, 11.2, 24), fid);
    LMK.put(matWhite,      cyl(-3694.5, 4320.0, 0.24, 0.16, 9.2, 9.2, 20), fid);
    LMK.put(matPoolLagoon, cyl(-3694.5, 4320.0, 0.30, 0.14, 8.2, 8.2, 20), fid);
    LMK.put(matPoolLagoon, box(frame(-3699.5, 4314.0, -0.78), 0, 0, 0.30, 12.0, 0.14, 9.5), fid);
    // Teak timber sun-lounger decks, umbrellas & twin woven resort cabanas
    LMK.put(woodLM, box(frame(-3716.0, 4318.0, 0), 0, 0, 0.26, 7.5, 0.14, 14.0), fid);
    for (const lz of [4313.5, 4318.0, 4322.5]) {
      LMK.put(matWhite,    box(frame(-3716.0, lz, 0), 0, 0, 0.42, 1.95, 0.28, 0.72), fid);
      LMK.put(matBronze,   cyl(-3714.2, lz, 0.38, 2.3, 0.05, 0.04, 6), fid);
      LMK.put(matCream,    cyl(-3714.2, lz, 2.55, 0.42, 1.35, 0.16, 8), fid);
    }
    for (const [cxP, czP] of [[-3687.5, 4300.0], [-3714.0, 4296.5]]) {
      const fCab = frame(cxP, czP, 0);
      LMK.put(woodLM,      box(fCab, 0, 0, 0.24, 5.6, 0.18, 4.8), fid);
      LMK.put(matRedBrown, hipRect(fCab, 0, 0, 3.2, 6.2, 5.4, 1.6), fid);
      LMK.put(matWarmLit,  box(fCab, 0, 0, 3.05, 3.6, 0.10, 3.0), fid);
      for (const du of [-2.4, 2.4]) for (const dv of [-2.0, 2.0]) {
        LMK.put(matCream, cyl(...fCab.P(du, dv), 0.24, 3.0, 0.14, 0.12, 8), fid);
      }
    }
    for (const [tx, tz] of [[-3685, 4328], [-3719, 4305], [-3684, 4294], [-3706, 4331]]) {
      addSafeTree(tx, tz, 3, 0.96);
      putWarmLamp(tx + 2.0, tz, 4.2, matBronze, fid);
    }

    // 3) Iconic Neoclassical Cream Arched `GATE 1` Guardhouse Portico on Jl. Patal Senayan Simprug (`step_259_shot_1`!)
    const fGate = frame(-3632.0, 4345.0, -0.18);
    LMK.put(matAsphalt,  box(fGate, 0, 0, PLINTH_EMBED_Y, 18.0, 0.30, 14.0), fid);
    LMK.put(matCream,    box(fGate, 0, 0, 4.65, 11.5, 0.95, 7.6), fid);
    LMK.put(matRedBrown, hipRect(fGate, 0, 0, 5.60, 12.6, 8.6, 2.8), fid);
    LMK.put(matGold,     cyl(...fGate.P(0, 0), 8.35, 1.25, 0.08, 0.03, 6), fid);
    LMK.put(matWarmLit,  box(fGate, 0, 0, 4.52, 9.2, 0.12, 5.6), fid);
    for (const du of [-4.8, 0, 4.8]) {
      for (const dv of [-3.0, 3.0]) {
        LMK.put(matCream, box(fGate, du, dv, PLINTH_EMBED_Y, 0.92, 4.9, 0.92), fid);
      }
    }
    // Central pos satpam booth + striped boom gates
    LMK.put(matCream,   box(fGate, 0, 0, PLINTH_EMBED_Y, 2.2, 3.1, 3.6), fid);
    LMK.put(matGlassWrm, box(fGate, 0, 0, 1.15, 2.3, 1.35, 2.6), fid);
    LMK.put(matPertRed, box(fGate, -2.5, 2.8, 1.05, 3.4, 0.12, 0.12), fid);
    LMK.put(matPertRed, box(fGate,  2.5, 2.8, 1.05, 3.4, 0.12, 0.12), fid);
    // Flanking neoclassical cream perimeter wall + black iron fence + TRUE 3D `SENAYAN RESIDENCE` monument!
    const fMon = frame(-3622.5, 4353.5, -0.18);
    LMK.put(matCream,   box(fMon, 0, 0, PLINTH_EMBED_Y, 13.5, 2.8, 0.95), fid);
    LMK.put(matSandstone, box(fMon, 0, 0, 2.65, 14.0, 0.22, 1.15), fid);
    LMK.put(matHedge,   box(fMon, 0, 1.15, 0.18, 12.5, 0.65, 1.05), fid);
    const [smX, smZ] = fMon.P(0, 0.54);
    put3DText(LMK, matGold, 'SENAYAN RESIDENCE', smX, 1.15, smZ, fMon.v[0], fMon.v[1], 0.78, 0.16, fid, 0.12, 0.10);
    putFenceSegment(-3624, 4334, -3614, 4260, matCream, matDarkCharc, fid, 2.3, 4.8);
    putFenceSegment(-3636, 4358, -3692, 4374, matCream, matDarkCharc, fid, 2.3, 4.8);
    void b; void ang;
  });

  /* =========================================================================
     5) MASJID RAYA AL-INSAN PATAL SENAYAN (`w227727335`, `-3638.2, 4228.7`)
        VERIFIED `step_261_shot_1` (Nov 2024 SV): sandstone + dark-charcoal piers,
        3 dark-bronze vaulted arched porch canopies, stained-glass arched windows,
        multi-tier dark-charcoal tajug/dome roof, green iron fence & 3D monument!
     ========================================================================= */
  addDet('w227727335', ({ fid, cx, cz, ring }) => {
    const H = 10.6;
    const b = ringBounds(ring);
    const ang = dominantWallAngle(ring);
    const fM = frame(b.cx, b.cz, ang);
    const inGls = safeInset(ring, 0.62) || ring;

    // 1) Stepped granite mosque courtyard & sandstone plinth
    LMK.put(matStone,     box(fM, 0, 0, PLINTH_EMBED_Y, b.w + 14.0, 0.34, b.d + 14.0), fid);
    LMK.put(matSandstone, ext([ring], -0.10, 1.05), fid);

    // 2) Warm sandstone walls with dark-charcoal piers & deeply recessed stained-glass arched bays
    LMK.put(matGlassStn,  ext([inGls], 1.05, H - 0.9), fid);
    LMK.put(matSandstone, ext([ring], 1.05, 2.15), fid);
    LMK.put(matSandstone, ext([ring], 5.45, 6.25), fid);
    LMK.put(matDarkCharc, hollowParapet(ring, H - 1.0, H + 0.65, 0.0, 1.15), fid);
    LMK.put(matRoofDark,  ext([safeInset(ring, 1.0) || inGls], H - 0.85, H - 0.15), fid);

    let eastEdge = null;
    for (const e of edges(ring, 6.0)) {
      const nBay = Math.max(3, Math.floor(e.l / 4.8));
      const bayW = e.l / nBay;
      for (let k = 0; k <= nBay; k++) {
        LMK.put(matDarkCharc, box(e.fr, k * bayW, -0.32, 1.05, 0.72, H - 0.95, 0.95), fid);
        if (k < nBay) {
          LMK.put(matSandstone, box(e.fr, (k + 0.5) * bayW, -0.26, H - 2.0, bayW * 0.88, 1.05, 0.65), fid);
          LMK.put(matWarmLit,   box(e.fr, (k + 0.5) * bayW, -0.18, 5.25, bayW * 0.42, 0.12, 0.22), fid);
        }
      }
      // Identify East-facing Jl. Patal Senayan street entrance facade
      const mx = (e.a[0] + e.b[0]) * 0.5;
      if (!eastEdge || mx > (eastEdge.a[0] + eastEdge.b[0]) * 0.5) eastEdge = e;
    }

    // 3) 3 Signature Dark-Bronze Vaulted Arched Porch Canopies along Jl. Patal Senayan frontage (`step_261_shot_1`!)
    if (eastEdge) {
      for (const frac of [0.22, 0.50, 0.78]) {
        const u = eastEdge.l * frac;
        const [px, pz] = eastEdge.fr.P(u, -2.6);
        const fCan = frame(px, pz, eastEdge.fr.a);
        LMK.put(matBronze, box(fCan, 0, 0, 4.4, 5.2, 0.42, 4.6), fid);
        const gVault = new THREE.CylinderGeometry(2.35, 2.35, 4.5, 14, 1, false, 0, Math.PI);
        gVault.rotateZ(Math.PI * 0.5);
        gVault.rotateY(eastEdge.fr.ry);
        gVault.translate(px, 4.82, pz);
        LMK.put(matDarkCharc, gVault, fid);
        LMK.put(matWarmLit,  box(fCan, 0, 0, 4.26, 4.2, 0.10, 3.6), fid);
        for (const du of [-2.1, 2.1]) {
          LMK.put(matDarkCharc, cyl(...fCan.P(du, -1.8), PLINTH_EMBED_Y, 4.6, 0.22, 0.20, 8), fid);
        }
      }
    }

    // 4) Multi-Tier Dark-Charcoal Javanese Tajug Pyramidal Roof + Central Dome + Crescent Finial & Minaret
    const rb = safeRoofBox(ring, { margin: 1.8, maxW: 34.0, maxD: 32.0 });
    const rcx = rb ? rb.cx : b.cx, rcz = rb ? rb.cz : b.cz;
    const fR = frame(rcx, rcz, rb ? rb.ang : ang);
    const rw = rb ? rb.pw * 0.92 : 28.0, rd = rb ? rb.pd * 0.92 : 26.0;
    LMK.put(matDarkCharc, hipRect(fR, 0, 0, H + 0.15, rw, rd, 4.6), fid);
    LMK.put(matSandstone, box(fR, 0, 0, H + 4.35, rw * 0.56, 1.75, rd * 0.56), fid);
    LMK.put(matWarmLit,   box(fR, 0, 0, H + 4.85, rw * 0.58, 0.65, rd * 0.58), fid);
    LMK.put(matDarkCharc, hipRect(fR, 0, 0, H + 6.05, rw * 0.62, rd * 0.62, 3.8), fid);
    const gDome = new THREE.SphereGeometry(5.6, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
    gDome.translate(rcx, H + 9.4, rcz);
    LMK.put(matDarkCharc, gDome, fid);
    LMK.put(matGold,      cyl(rcx, rcz, H + 14.8, 3.2, 0.12, 0.04, 8), fid);
    // Slender sandstone & dark-charcoal corner minaret
    const [mnX, mnZ] = fM.P(b.w * 0.38, -b.d * 0.36);
    LMK.put(matSandstone, box(frame(mnX, mnZ, ang), 0, 0, PLINTH_EMBED_Y, 4.2, 23.5, 4.2), fid);
    LMK.put(matDarkCharc, box(frame(mnX, mnZ, ang), 0, 0, 23.3, 4.8, 0.65, 4.8), fid);
    LMK.put(matDarkCharc, hipRect(frame(mnX, mnZ, ang), 0, 0, 23.9, 4.6, 4.6, 4.2), fid);
    LMK.put(matGold,      cyl(mnX, mnZ, 28.0, 2.2, 0.08, 0.03, 6), fid);

    // 5) Dark-green iron fence + signature green-gold 3D `MASJID RAYA AL-INSAN` entrance monument!
    putFenceSegment(b.mxX + 5.5, b.mnZ - 3.0, b.mxX + 5.5, b.mxZ + 3.0, matSandstone, matPertGrn, fid, 2.0, 4.6);
    const fMon = frame(b.mxX + 6.2, b.cz + 6.0, Math.PI * 0.5);
    LMK.put(matPertGrn, box(fMon, 0, 0, PLINTH_EMBED_Y, 12.8, 2.35, 0.78), fid);
    LMK.put(matGold,    box(fMon, 0, 0, 2.20, 13.1, 0.16, 0.88), fid);
    const [amX, amZ] = fMon.P(0, 0.44);
    put3DText(LMK, matGold, 'MASJID RAYA AL-INSAN', amX, 0.92, amZ, fMon.v[0], fMon.v[1], 0.62, 0.14, fid, 0.12, 0.08);
    putWarmLamp(b.mxX + 4.0, b.mnZ + 2.0, 5.2, matPertGrn, fid);
    putWarmLamp(b.mxX + 4.0, b.mxZ - 2.0, 5.2, matPertGrn, fid);
    void cx; void cz;
  });

  /* =========================================================================
     6) SMA NEGERI 82 JAKARTA (`w157350396`, `-3086.7, 5254.7`) — VERIFIED `step_301_shot_1` (Jun 2025 SV)!
        2-story mustard-yellow & cream colonnade wings, terracotta pitched roofs,
        NW paved ceremony/basketball court + flagpole, iconic BLUE BETAWI arched gateway!
     ========================================================================= */
  addDet('w157350396', ({ fid, cx, cz, ring }) => {
    const H = 8.4;
    const inGls = safeInset(ring, 0.58) || ring;
    const b = ringBounds(ring);

    // 1) School compound paving + 2-story mustard-yellow & cream institutional wings
    LMK.put(matStone,   ext([ring], PLINTH_EMBED_Y, 0.48), fid);
    LMK.put(matGlassDk, ext([inGls], 0.48, H - 0.65), fid);
    LMK.put(matCream,   ext([ring], 0.48, 1.35), fid);
    LMK.put(matMustard, ext([ring], 3.95, 4.85), fid);
    LMK.put(matMustard, ext([ring], H - 0.95, H), fid);

    // Exterior recessed verandah colonnade piers & classroom spandrels around entire L/U footprint
    for (const e of edges(ring, 5.0)) {
      const nBay = Math.max(2, Math.floor(e.l / 4.2));
      const bayW = e.l / nBay;
      for (let k = 0; k <= nBay; k++) {
        LMK.put(matCream, box(e.fr, k * bayW, -0.26, 0.48, 0.46, H - 0.45, 0.62), fid);
        if (k < nBay) {
          LMK.put(matCream, box(e.fr, (k + 0.5) * bayW, -0.26, 4.05, bayW * 0.92, 0.95, 0.18), fid);
        }
      }
    }
    // Terracotta clay-tile hipped roofs (`polyLimasan`) cleanly matching the L/U school wings
    LMK.put(matTerra, polyLimasan(ring, H, 3.2), fid);

    // 2) Interior NW Paved Ceremony & Basketball Court + Flagpole (tucked inside real OSM NW notch `-3096, 5224`!)
    const fCt = frame(-3097.0, 5224.0, 0);
    LMK.put(matStone,    box(fCt, 0, 0, PLINTH_EMBED_Y, 19.5, 0.30, 29.5), fid);
    LMK.put(matCourtBlu, box(fCt, 0, 0, 0.16, 14.5, 0.05, 23.5), fid);
    LMK.put(matWhite,    box(fCt, 0, 0, 0.21, 14.2, 0.03, 0.16), fid);
    // Twin basketball hoops + ceremony flagpole with Indonesian red-white flag
    for (const dv of [-10.8, 10.8]) {
      LMK.put(matDarkCharc, cyl(...fCt.P(0, dv), 0.16, 3.4, 0.10, 0.08, 6), fid);
      LMK.put(matWhite,     box(fCt, 0, dv * 0.94, 3.05, 1.85, 1.15, 0.10), fid);
    }
    LMK.put(matSilverAcp, cyl(-3089.5, 5224.0, 0.16, 11.5, 0.09, 0.05, 8), fid);
    LMK.put(matPertRed,   box(frame(-3088.3, 5224.0, 0), 0, 0, 10.65, 2.1, 0.65, 0.06), fid);
    LMK.put(matWhite,     box(frame(-3088.3, 5224.0, 0), 0, 0, 10.00, 2.1, 0.65, 0.06), fid);

    // 3) Iconic BLUE BETAWI Arched Entrance Gateway + Dark-Tiled Guardhouse + Black Iron Fence on Jl. Daha (`step_301_shot_1`!)
    const fGate = frame(-3061.5, 5232.0, Math.PI * 0.5);
    LMK.put(matStone,     box(fGate, 0, 0, PLINTH_EMBED_Y, 12.0, 0.30, 7.5), fid);
    LMK.put(matBetawiBlu, box(fGate, -4.4, 0, PLINTH_EMBED_Y, 1.15, 5.4, 1.15), fid);
    LMK.put(matBetawiBlu, box(fGate,  4.4, 0, PLINTH_EMBED_Y, 1.15, 5.4, 1.15), fid);
    LMK.put(matBetawiBlu, box(fGate,  0, 0, 4.65, 10.4, 1.05, 1.25), fid);
    LMK.put(matMustard,   box(fGate,  0, 0, 5.65, 10.8, 0.28, 1.35), fid);
    LMK.put(matTerra,     hipRect(fGate,  0, 0, 5.90, 10.6, 2.4, 1.5), fid);
    // Dark-tiled pos satpam beside gateway
    LMK.put(matCream,     box(fGate, 7.6, -0.8, PLINTH_EMBED_Y, 3.2, 2.9, 2.8), fid);
    LMK.put(matGlassWrm,  box(fGate, 7.6,  0.4, 1.1, 2.2, 1.15, 0.25), fid);
    LMK.put(matDarkBrown, hipRect(fGate, 7.6, -0.8, 2.8, 3.8, 3.4, 1.25), fid);
    const [gX, gZ] = fGate.P(0, 0.68);
    put3DText(LMK, matWhite, 'SMAN 82 JAKARTA', gX, 4.82, gZ, fGate.v[0], fGate.v[1], 0.64, 0.14, fid, 0.12, 0.08);
    putFenceSegment(b.mxX + 3.2, b.mnZ, b.mxX + 3.2, 5225.5, matMustard, matDarkCharc, fid, 2.0, 4.5);
    putFenceSegment(b.mxX + 3.2, 5240.0, b.mxX + 3.2, b.mxZ, matMustard, matDarkCharc, fid, 2.0, 4.5);
    for (const lz of [5214, 5246, 5278, 5310]) {
      putWarmLamp(b.mxX + 4.4, lz, 5.2, matDarkCharc, fid);
      addSafeTree(b.mxX + 5.6, lz + 6.0, 11, 0.88);
    }
    void cx; void cz;
  });

  /* =========================================================================
     7) MASJID JAMI' AT-TAQWA SRIWIJAYA (`w519511045`, `-2736.5, 5220`)
        VERIFIED `step_301_shot_2` (May 2025 SV): cream/white mosque, dark-brown
        hipped roof + central dome + minaret, stepped-gable white portico with
        gold 3D `MASJID AT-TAQWA`, twin-domed white Islamic archway & conblock lot!
     ========================================================================= */
  addDet('w519511045', ({ fid, cx, cz, ring }) => {
    const H = 9.4;
    const b = ringBounds(ring);
    const ang = dominantWallAngle(ring);
    const fM = frame(b.cx, b.cz, ang);
    const inGls = safeInset(ring, 0.62) || ring;

    // 1) Strictly plot-bounded interlocking-paver forecourt (x:-2773..-2705, z:5202..5251 — ZERO bleed into north neighbor w124085908 or Jl. Galuh!)
    LMK.put(matStone,    box(frame(-2739.0, 5226.5, 0), 0, 0, PLINTH_EMBED_Y, 68.0, 0.30, 49.0), fid);
    LMK.put(matTravertine, box(frame(-2739.0, 5244.5, 0), 0, 0, 0.14, 58.0, 0.04, 10.5), fid);
    LMK.put(matCream,    ext([ring], -0.10, 0.95), fid);
    LMK.put(matGlassWrm, ext([inGls], 0.95, H - 0.85), fid);
    LMK.put(matWhite,    ext([ring], 0.95, 1.95), fid);
    LMK.put(matWhite,    ext([ring], H - 1.15, H), fid);

    for (const e of edges(ring, 5.5)) {
      const nBay = Math.max(2, Math.floor(e.l / 4.4));
      const bayW = e.l / nBay;
      for (let k = 0; k <= nBay; k++) {
        LMK.put(matWhite, box(e.fr, k * bayW, -0.28, 0.95, 0.58, H - 0.85, 0.76), fid);
        if (k < nBay) {
          LMK.put(matCream, box(e.fr, (k + 0.5) * bayW, -0.22, H - 1.85, bayW * 0.88, 0.85, 0.45), fid);
        }
      }
    }

    // 2) Warm brown pitched hipped roof (`polyLimasan`) + white clerestory drum + central dome + SW courtyard minaret (100% clear of neighbors!)
    LMK.put(matDarkBrown, polyLimasan(ring, H, 3.8), fid);
    const rb = safeRoofBox(ring, { margin: 2.0, maxW: 32.0, maxD: 24.0 });
    const dcx = rb ? rb.cx : b.cx, dcz = rb ? rb.cz : b.cz;
    LMK.put(matWhite,     cyl(dcx, dcz, H + 2.4, 2.4, 7.6, 7.4, 16), fid);
    LMK.put(matWarmLit,   cyl(dcx, dcz, H + 3.0, 1.1, 7.55, 7.55, 16), fid);
    const gDome = new THREE.SphereGeometry(7.2, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    gDome.translate(dcx, H + 4.7, dcz);
    LMK.put(matDarkBrown, gDome, fid);
    LMK.put(matGold,      cyl(dcx, dcz, H + 11.7, 3.0, 0.11, 0.04, 8), fid);
    // Slender white-and-gold minaret cleanly inside SW mosque courtyard (`-2766.5, 5243.5` -> ZERO collision with north house w124085908!)
    const [mnX, mnZ] = [-2766.5, 5243.5];
    LMK.put(matWhite,     cyl(mnX, mnZ, PLINTH_EMBED_Y, 21.5, 1.75, 1.38, 12), fid);
    LMK.put(matGold,      cyl(mnX, mnZ, 18.8, 0.55, 2.15, 2.05, 12), fid);
    LMK.put(matDarkBrown, new THREE.SphereGeometry(1.58, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6).translate(mnX, 21.4, mnZ), fid);
    LMK.put(matGold,      cyl(mnX, mnZ, 23.0, 2.0, 0.07, 0.03, 6), fid);

    // 3) Stepped-Gable White South Entrance Portico facing Jl. Galuh (`z = 5242.5`) with TRUE 3D Gold `MASJID AT-TAQWA` (`step_301_shot_2`!)
    const fPort = frame(-2739.0, 5242.8, 0);
    LMK.put(matWhite,   box(fPort, 0, 0, 5.2, 13.5, 1.35, 5.6), fid);
    LMK.put(matWhite,   box(fPort, 0, 0, 6.55, 9.6, 1.15, 5.0), fid);
    LMK.put(matGold,    box(fPort, 0, 0, 7.65, 10.0, 0.22, 5.2), fid);
    LMK.put(matWarmLit, box(fPort, 0, 0, 5.08, 11.2, 0.12, 4.2), fid);
    for (const du of [-5.6, -1.8, 1.8, 5.6]) {
      LMK.put(matWhite, cyl(...fPort.P(du, 2.2), PLINTH_EMBED_Y, 5.4, 0.34, 0.30, 10), fid);
    }
    const [atX, atZ] = fPort.P(0, 2.86);
    put3DText(LMK, matGold, 'MASJID AT-TAQWA', atX, 5.65, atZ, fPort.v[0], fPort.v[1], 0.78, 0.16, fid, 0.12, 0.10);

    // 4) Iconic Twin-Domed White Islamic Entrance Archway & Black Iron Fence strictly along SOUTH Jl. Galuh edge (`z = 5250.5`, ZERO neighbor overlap!)
    const fArch = frame(-2739.0, 5250.5, 0);
    for (const du of [-5.0, 5.0]) {
      const [ax, az] = fArch.P(du, 0);
      LMK.put(matWhite,     box(fArch, du, 0, PLINTH_EMBED_Y, 1.35, 5.0, 1.35), fid);
      LMK.put(matDarkBrown, new THREE.SphereGeometry(0.88, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6).translate(ax, 4.9, az), fid);
      LMK.put(matGold,      cyl(ax, az, 5.75, 0.80, 0.05, 0.02, 6), fid);
    }
    LMK.put(matWhite, box(fArch, 0, 0, 4.25, 11.0, 0.90, 1.05), fid);
    LMK.put(matGold,  box(fArch, 0, 0, 5.10, 11.4, 0.18, 1.15), fid);
    putFenceSegment(-2773.0, 5250.5, -2745.2, 5250.5, matWhite, matDarkCharc, fid, 1.95, 4.5);
    putFenceSegment(-2732.8, 5250.5, -2705.5, 5250.5, matWhite, matDarkCharc, fid, 1.95, 4.5);
    // Clean courtyard planter beds, ornamental palms, parked cars & warm lamps inside South yard
    putParkedCar(-2722.0, 5246.2, 0, matCarWht, fid);
    putParkedCar(-2714.0, 5246.2, 0, matCarSlv, fid);
    putWarmLamp(-2752.0, 5248.0, 5.0, matDarkCharc, fid);
    putWarmLamp(-2726.0, 5248.0, 5.0, matDarkCharc, fid);
    addSafeTree(-2758.0, 5247.5, 3, 0.90);
    addSafeTree(-2708.5, 5247.5, 3, 0.90);
    void cx; void cz;
  });

  /* =========================================================================
     8) BEAUTIKA HANG LEKIR (`w124485226`, `-3429.4, 5096.9`) — VERIFIED `step_299_shot_3`!
        2-story Manado corner restaurant: dark-green & white diamond-lattice 2F grille,
        corrugated metal overhang, red Tehbotol popup tent, diagonal paver parking & 3D `BEAUTIKA`!
     ========================================================================= */
  addDet('w124485226', ({ fid, cx, cz, ring }) => {
    const H = 8.4;
    const b = ringBounds(ring);
    const ang = dominantWallAngle(ring);
    const fB = frame(b.cx, b.cz, ang);
    const inGls = safeInset(ring, 0.56) || ring;

    // 1) Diagonal interlocking-paver parking apron & warm ground-floor dining storefront
    LMK.put(matStone,    box(fB, 0, 0, PLINTH_EMBED_Y, b.w + 11.0, 0.28, b.d + 11.0), fid);
    LMK.put(matGlassWrm, ext([inGls], 0.15, H - 0.6), fid);
    LMK.put(matWhite,    ext([ring], 0.15, 0.95), fid);
    LMK.put(matPertGrn,  ext([ring], 3.75, 4.45), fid);
    LMK.put(matPertGrn,  ext([ring], H - 0.75, H), fid);

    // 2) Signature dark-green & white diamond/vertical lattice screen wrapping 2nd floor (`step_299_shot_3`!)
    for (const e of edges(ring, 4.0)) {
      const nBay = Math.max(4, Math.floor(e.l / 2.2));
      const step = e.l / nBay;
      for (let k = 0; k <= nBay; k++) {
        LMK.put(matWhite,   box(e.fr, k * step, -0.22, 0.15, 0.28, 3.65, 0.44), fid);
        LMK.put(matPertGrn, box(e.fr, k * step, -0.26, 4.40, 0.22, 3.40, 0.34), fid);
        if (k < nBay) {
          // Crisp diamond-lattice white crossbars on 2F screen
          LMK.put(matWhite, box(e.fr, (k + 0.5) * step, -0.32, 6.10, step * 0.92, 0.14, 0.16), fid);
          LMK.put(matWhite, box(e.fr, (k + 0.5) * step, -0.32, 5.15, step * 0.55, 0.12, 0.14), fid);
          LMK.put(matWhite, box(e.fr, (k + 0.5) * step, -0.32, 7.05, step * 0.55, 0.12, 0.14), fid);
        }
      }
      // Corrugated metal storefront overhang + warm under-canopy dining strip
      LMK.put(matSilverAcp, box(e.fr, e.l * 0.5, -1.35, 3.62, e.l + 0.6, 0.22, 2.35), fid);
      LMK.put(matWarmLit,   box(e.fr, e.l * 0.5, -1.10, 3.50, e.l * 0.85, 0.08, 0.22), fid);
    }

    // 3) Pitched roof + rooftop AC condensers
    LMK.put(matDarkBrown, polyLimasan(ring, H, 2.4), fid);

    // 4) Verified Red Tehbotol Popup Tent/Kiosk beside forecourt + parked customer cars + TRUE 3D `BEAUTIKA`!
    const fTent = frame(b.mxX + 4.2, b.cz - 3.5, ang);
    LMK.put(matPertRed, hipRect(fTent, 0, 0, 2.65, 3.6, 3.6, 1.15), fid);
    for (const du of [-1.6, 1.6]) for (const dv of [-1.6, 1.6]) {
      LMK.put(matSilverAcp, cyl(...fTent.P(du, dv), 0.12, 2.6, 0.05, 0.05, 6), fid);
    }
    putParkedCar(b.mxX + 4.4, b.cz + 3.2, ang + 0.35, matCarBlk, fid);
    putParkedCar(b.cx + 2.5, b.mnZ - 4.2, ang + 0.25, matCarWht, fid);
    putWarmLamp(b.mxX + 4.8, b.mnZ - 3.0, 4.8, matDarkCharc, fid);
    addSafeShrub(b.mxX + 2.5, 0.45, b.mxZ + 2.2, 0, 1.2, 0.65, 1.0, 0.86, 0.26, 0.48);
    put3DTextOnRing(LMK, edges, matWhite, 'BEAUTIKA', ring, cx, cz, 1, -1, 4.10, 0.92, 0.20, fid, {
      track: 0.14, embed: 0.12, carrierMat: matPertGrn, maxFrac: 0.72,
    });
  });

  /* =========================================================================
     9) NORTH-WEST OUTER SENAYAN UTILITY & SPORTS TRIO:
        GIS Senayan PLN (`w498465844`), Samba Futsal (`w493579945`), Masjid Nurul Falah (`w493582386`)
     ========================================================================= */
  addDet('w498465844', ({ fid, cx, cz, ring }) => {
    const H = 12.2;
    const inCore = safeInset(ring, 0.55) || ring;
    LMK.put(matStone,     ext([ring], PLINTH_EMBED_Y, 0.55), fid);
    LMK.put(matDarkCharc, ext([inCore], 0.55, H - 0.8), fid);
    LMK.put(matSilverAcp, ext([ring], 0.55, 2.2), fid);
    LMK.put(matSilverAcp, hollowParapet(ring, H - 0.9, H + 0.95, 0.0, 1.05), fid);
    LMK.put(matRoofDark,  ext([safeInset(ring, 1.0) || inCore], H - 0.8, H - 0.15), fid);
    for (const e of edges(ring, 6.0)) {
      const nBay = Math.max(2, Math.floor(e.l / 4.8));
      for (let k = 0; k <= nBay; k++) {
        LMK.put(matSilverAcp, box(e.fr, (k / nBay) * e.l, -0.24, 0.55, 0.65, H - 0.4, 0.78), fid);
      }
      LMK.put(matBetawiBlu, box(e.fr, e.l * 0.5, -0.28, H - 1.4, e.l, 0.45, 0.34), fid);
    }
    put3DTextOnRing(LMK, edges, matWhite, 'PLN GIS SENAYAN', ring, cx, cz, 1, 0, H - 0.35, 0.95, 0.22, fid, {
      track: 0.12, embed: 0.12, carrierMat: matBetawiBlu, maxFrac: 0.70,
    });
  });

  addDet('w493579945', ({ fid, cx, cz, ring }) => {
    const H = 7.4;
    const b = ringBounds(ring);
    const ang = dominantWallAngle(ring);
    const fF = frame(b.cx, b.cz, ang);
    const inGls = safeInset(ring, 0.60) || ring;
    LMK.put(matStone,     ext([ring], PLINTH_EMBED_Y, 0.42), fid);
    LMK.put(matGlassWrm,  ext([inGls], 0.42, H - 0.5), fid);
    LMK.put(matDarkCharc, ext([ring], 0.42, 1.65), fid);
    for (const e of edges(ring, 6.0)) {
      const nBay = Math.max(3, Math.floor(e.l / 5.5));
      for (let k = 0; k <= nBay; k++) {
        LMK.put(matDarkCharc, box(e.fr, (k / nBay) * e.l, -0.24, 0.42, 0.45, H - 0.3, 0.58), fid);
      }
    }
    // Vaulted curved silver-teal sports hall roof with longitudinal ribs
    LMK.put(matTealRoof,  polyLimasan(ring, H, 2.8), fid);
    for (let u = -b.w * 0.38; u <= b.w * 0.38; u += 6.5) {
      LMK.put(matSilverAcp, box(fF, u, 0, H + 0.15, 0.42, 0.42, b.d * 0.88), fid);
    }
    put3DTextOnRing(LMK, edges, matWhite, 'SAMBA FUTSAL', ring, cx, cz, 1, 0, H - 0.4, 1.05, 0.22, fid, {
      track: 0.14, embed: 0.12, carrierMat: matTealRoof, maxFrac: 0.65,
    });
  });

  addDet('w493582386', ({ fid, ring }) => {
    const H = 7.8;
    const b = ringBounds(ring);
    const inGls = safeInset(ring, 0.58) || ring;
    LMK.put(matStone,    ext([ring], PLINTH_EMBED_Y, 0.45), fid);
    LMK.put(matGlassWrm, ext([inGls], 0.45, H - 0.6), fid);
    LMK.put(matWhite,    ext([ring], 0.45, 1.45), fid);
    LMK.put(matWhite,    ext([ring], H - 0.85, H), fid);
    for (const e of edges(ring, 5.0)) {
      const nBay = Math.max(2, Math.floor(e.l / 4.2));
      for (let k = 0; k <= nBay; k++) {
        LMK.put(matWhite, box(e.fr, (k / nBay) * e.l, -0.22, 0.45, 0.46, H - 0.4, 0.58), fid);
      }
    }
    LMK.put(matPertGrn, polyLimasan(ring, H, 2.8), fid);
    const gD = new THREE.SphereGeometry(3.8, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
    gD.translate(b.cx, H + 2.5, b.cz);
    LMK.put(matPertGrn, gD, fid);
    LMK.put(matGold,    cyl(b.cx, b.cz, H + 6.2, 1.9, 0.07, 0.02, 6), fid);
  });

  /* =========================================================================
     10) OUTER-RING ENVIRONMENTAL CORRIDORS, STREETSCAPES & TERRAIN CLEANUPS
         - SPBU 34.102.06 Hang Lekir adjacent vacant-blotch cleanup (`vp04`)
         - Jl. Patal Senayan 1 & Simprug Boulevard + Senayan Golf slotted concrete wall
         - Jl. Hang Tuah / Jl. Daha / Jl. Sriwijaya sidewalks, curbs & lighting
     ========================================================================= */
  const fidEnv = addFeat('m', { id: 'senayan_outer_ring_streetscape', n: 'Koridor & Lingkungan Kawasan Luar Senayan', t: 'streetscape', h: 6 }, [-3320, 4920], 40);
  {
    /* A) SPBU 34.102.06 Hang Lekir Adjacent Forecourt & Vacant-Blotch Cleanup (`vp04` fix!)
          Strictly surrounds `w759916848` (`-3354.5..-3336.5, 5008..5034`) without colliding with its canopy! */
    const fSpbu = frame(-3324.0, 5032.0, 0);
    // Smooth clean asphalt forecourt apron + landscaped green south-east berm covering the ugly gray terrain patch
    LMK.put(matAsphalt, box(fSpbu, -6.0, -4.0, PLINTH_EMBED_Y, 64.0, 0.25, 58.0), fidEnv);
    LMK.put(matTurf,    box(frame(-3306.0, 5046.0, 0), 0, 0, -0.06, 28.0, 0.22, 26.0), fidEnv);
    LMK.put(matStone,   box(frame(-3320.0, 5046.0, 0), 0, 0, -0.02, 1.1, 0.28, 26.0), fidEnv);
    // Signature Pertamina Blue/Red/Green Price Totem Pylon on Jl. Hang Lekir corner (`step_299_shot_2`!)
    const fTot = frame(-3358.5, 5004.5, 0.18);
    LMK.put(matBetawiBlu, box(fTot, 0, 0, PLINTH_EMBED_Y, 2.35, 7.6, 0.68), fidEnv);
    LMK.put(matPertRed,   box(fTot, 0, 0, 6.25, 2.42, 1.35, 0.74), fidEnv);
    LMK.put(matPertGrn,   box(fTot, 0, 0, 0.15, 2.42, 0.95, 0.74), fidEnv);
    LMK.put(matWarmLit,   box(fTot, 0, 0.36, 4.45, 1.95, 0.42, 0.08), fidEnv);
    LMK.put(matWarmLit,   box(fTot, 0, 0.36, 3.65, 1.95, 0.42, 0.08), fidEnv);
    LMK.put(matWarmLit,   box(fTot, 0, 0.36, 2.85, 1.95, 0.42, 0.08), fidEnv);
    // ATM Center & Bright Convenience Booth + Maroon Perimeter Planter Troughs + Fueling Cars
    const fAtm = frame(-3326.5, 5028.0, 0);
    LMK.put(matWhite,     box(fAtm, 0, 0, PLINTH_EMBED_Y, 8.6, 3.5, 4.8), fidEnv);
    LMK.put(matPertRed,   box(fAtm, 0, 0, 3.25, 9.2, 0.65, 5.4), fidEnv);
    LMK.put(matGlassWrm,  box(fAtm, 0, -2.42, 0.45, 6.8, 2.25, 0.20), fidEnv);
    for (const pz of [5006, 5020, 5034]) {
      LMK.put(matRedBrown, box(frame(-3317.5, pz, 0), 0, 0, PLINTH_EMBED_Y, 1.15, 0.68, 6.8), fidEnv);
      LMK.put(matHedge,    box(frame(-3317.5, pz, 0), 0, 0, 0.54, 0.85, 0.62, 6.2), fidEnv);
    }
    putParkedCar(-3342.0, 5016.0, Math.PI * 0.5, matCarWht, fidEnv);
    putParkedCar(-3349.5, 5025.0, Math.PI * 0.5, matCarBlk, fidEnv);
    putParkedCar(-3334.0, 5014.0, 0, matCarSlv, fidEnv);
    for (const [lx, lz] of [[-3356, 5026], [-3326, 5006], [-3314, 5036], [-3300, 5048]]) {
      putWarmLamp(lx, lz, 5.8, matDarkCharc, fidEnv);
      if (lx > -3318) addSafeTree(lx + 2.5, lz + 2.0, 11, 0.90);
    }

    /* B) Jl. Patal Senayan 1 & Simprug Boulevard + Senayan Golf Slotted Concrete Wall (`step_261_shot_2`!) */
    for (let z = 3995; z <= 4395; z += 18.0) {
      const mx = -3596.0 - ((z - 3995) / 400) * 14.0;
      // Divided grass median with alternating black-white kanstin curbs
      LMK.put(matTurf,     box(frame(mx, z, 0), 0, 0, -0.06, 2.1, 0.24, 17.6), fidEnv);
      const isB = Math.round(z / 18) % 2 === 0;
      LMK.put(isB ? matKanstinB : matWhite, box(frame(mx - 1.1, z, 0), 0, 0, -0.04, 0.24, 0.28, 17.4), fidEnv);
      LMK.put(isB ? matWhite : matKanstinB, box(frame(mx + 1.1, z, 0), 0, 0, -0.04, 0.24, 0.28, 17.4), fidEnv);
      if (Math.round(z) % 36 === 0) {
        putWarmLamp(mx, z, 6.4, matPertGrn, fidEnv);
        addSafeTree(mx, z + 7.5, 3, 0.94);
      }
      // East side: Senayan Golf light-grey concrete wall with dark vertical slots + tall safety net poles!
      const gx = mx + 12.5;
      LMK.put(matStone,     box(frame(gx, z, 0), 0, 0, PLINTH_EMBED_Y, 0.36, 2.65, 17.6), fidEnv);
      LMK.put(matDarkCharc, box(frame(gx - 0.16, z, 0), 0, 0, 0.95, 0.10, 1.35, 15.0), fidEnv);
      LMK.put(matSilverAcp, cyl(gx + 0.6, z, PLINTH_EMBED_Y, 11.5, 0.10, 0.07, 6), fidEnv);
      if (z < 4377) {
        LMK.put(matDarkCharc, tubeBetween([gx + 0.6, 10.8, z], [gx + 0.6 - 0.63, 10.8, z + 18.0], 0.04, 5), fidEnv);
      }
    }

    /* D) Jl. Hang Tuah / Jl. Daha / Jl. Sriwijaya South Senayan Corridors (curbs, sidewalks, lamps & compact shade trees) */
    const southStreetSpines = [
      // Jl. Hang Tuah Raya (west -> east from Beautika toward Bundaran Senayan / SMA 82)
      [[-3410, 5078], [-3345, 5096], [-3275, 5115], [-3200, 5136], [-3125, 5158], [-3048, 5182]],
      // Jl. Sriwijaya (SMA 82 -> Masjid At-Taqwa)
      [[-3025, 5202], [-2945, 5205], [-2865, 5206], [-2795, 5205]],
    ];
    for (const spine of southStreetSpines) {
      for (let i = 0; i < spine.length - 1; i++) {
        const [ax, az] = spine[i], [bx, bz] = spine[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const ang = Math.atan2(bz - az, bx - ax);
        const fSeg = frame((ax + bx) * 0.5, (az + bz) * 0.5, ang);
        for (const sd of [-1, 1]) {
          // Sidewalk slab + alternating kanstin curb
          LMK.put(matStone, box(fSeg, 0, sd * 6.8, -0.08, len, 0.24, 2.4), fidEnv);
          LMK.put(i % 2 === 0 ? matKanstinB : matWhite, box(fSeg, 0, sd * 5.65, -0.04, len, 0.28, 0.24), fidEnv);
          const [lx, lz] = fSeg.P(0, sd * 7.2);
          if (sd === 1) putWarmLamp(lx, lz, 5.6, matDarkCharc, fidEnv);
          if (i % 2 === 0) {
            const [tx, tz] = fSeg.P(len * 0.28, sd * 7.8);
            addSafeTree(tx, tz, 8, 0.88);
          }
        }
      }
    }
  }
}
