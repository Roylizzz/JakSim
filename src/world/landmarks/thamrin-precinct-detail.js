import { parkVehicle } from '../../sim/parked-cars.js';
import * as THREE from 'three';
import { mkOfficialLogoMat, mountLogoOnFrame, mountLogoFlushOnRing, pickEdgeFacing } from './official-logos.js';
import { put3DText } from './text-3d.js';
import { PLINTH_EMBED_Y, tubeBetween } from '../arch/tectonic-kernel.js';

/**
 * Curated metadata & real-world heights for the Jl. M.H. Thamrin Precinct Overhaul
 * (Djakarta Theater XXI, Thamrin 10, Sabang Culinary Strip, Kebon Sirih Corporate Corners,
 *  and Jl. K.H. Wahid Hasyim / Kebon Kacang Hotels, Civic School, Mosques & Ruko Fabric).
 * Every ID is verified absent from all sibling curation tables (0 duplicates) and owned here (`own: true`).
 */
export const THAMRIN_PRECINCT_CURATION = {
  w657131798: { n: 'Hotel Sari Pacific Jakarta · Porte-Cochère', h: 6.8, st: 3, t: 'commercial', own: true, note: 'Porte-cochère putih ikonik Hotel Sari Pacific Jakarta di atas tapak OSM asli: 4 kolom payung bercabang putih, plafon kayu hangat, huruf emas 3D SARI PACIFIC / AUTOGRAPH COLLECTION, & planter air terjun berlapis ivy.' },
  w118394238: { n: 'Djakarta Theater XXI · Ballroom & Cinema Complex', h: 21.0, st: 3, t: 'commercial', own: true, note: 'Djakarta Theater XXI (Jl. M.H. Thamrin No. 9, belakang Menara Cakrawala): bingkai beton berundak abu terang, kisi vertikal kayu walnut gelap, marquee emas 3D DJAKARTA THEATER XXI, Planet Sports, & atap limasan merah-cokelat gelap.' },
  w483591633: { n: 'Gedung Parkir Sari Pacific · Menara Cakrawala', h: 24.0, st: 3, t: 'parking', own: true, note: 'Gedung parkir bertingkat berkisi beton terbuka & dek mobil atap di antara Hotel Sari Pacific dan Djakarta Theater XXI.' },
  w483591600: { n: 'Masjid Al-Hikmah · Kebon Sirih / Thamrin', h: 12.5, st: 3, t: 'mosque', own: true, note: 'Masjid Al-Hikmah di belakang Hotel Sari Pacific & Thamrin 10: kolonade putih, kubah zamrud beralur, & pelataran teduh.' },
  w340868932: { n: 'Gedung Parkir Menara Thamrin', h: 24.5, st: 3, t: 'parking', own: true, note: 'Gedung parkir bertingkat Menara Thamrin berfasad kisi beton horizontal & parkiran atap.' },
  w120691296: { n: 'Paviliun Ritel & Bank Menara Thamrin', h: 18.0, st: 3, t: 'commercial', own: true, note: 'Sayap depan ritel & perbankan Menara Thamrin di Jl. M.H. Thamrin dengan gerai Starbucks, Kopi Kenangan, & BCA.' },
  w598383274: { n: 'JB Tower · Kebon Sirih', h: 126.0, hs: 1, heightSource: 'curated_levels_estimate', st: 3, t: 'office', own: true, note: 'JB Tower (Jl. Kebon Sirih No. 48-50): profil developer menyebut 36-story (26 office + 6 parking + garden terrace); Kompas groundbreaking menyebut rencana 131 m/32 lantai struktural. Tinggi final exact belum terbukti, jadi 126 m adalah estimasi 36 lantai OSM, bukan pengukuran resmi.' },
  w120691279: { n: 'Indosurya Center · Thamrin Kebon Sirih', h: 32.0, st: 3, t: 'office', own: true, note: 'Indosurya Center di sudut Jl. M.H. Thamrin × Kebon Sirih dengan fasad granit arang-kaca biru & ritel Alfamart/Kopi Kenangan.' },
  w657131795: { n: 'Kompleks Niaga Sudut Kebon Sirih · Bank Mandiri Utara', h: 14.0, st: 3, t: 'commercial', own: true, note: 'Blok niaga sudut Jl. Kebon Sirih × Jl. M.H. Thamrin dengan gerai Starbucks, HokBen, & Alfamart.' },
  w487355452: { n: 'Bank BNI · Cabang Sabang (Jl. H. Agus Salim)', h: 12.0, st: 3, t: 'bank', own: true, note: 'Kantor layanan Bank BNI Jl. H. Agus Salim (Sabang) dengan logo resmi BNI & galeri ATM.' },
  w487355453: { n: 'Kopi Oey Sabang · Heritage Shophouse', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Kedai legendaris Kopi Oey Jl. H. Agus Salim No. 18 (Sabang) bergaya kopitiam klasik beratap genteng terakota.' },
  w492902097: { n: 'Sabang 16 · Kuliner & Bakery Strip', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Deret niaga kuliner Jl. H. Agus Salim No. 16 (Sabang) dengan kanopi kafe & gerai Holland Bakery.' },
  w492902100: { n: 'Kopi Ko Acung Sabang', h: 9.0, st: 3, t: 'commercial', own: true, note: 'Rumah makan & kedai kopi khas Kalimantan Barat Kopi Ko Acung di koridor kuliner Sabang.' },
  w492902112: { n: 'Hotel Ashley Sabang Jakarta', h: 24.0, st: 3, t: 'hotel', own: true, note: 'Hotel Ashley Sabang (Jl. H. Agus Salim): hotel butik modern berfasad batu abu-hangat, jendela tinggi, & kanopi drop-off.' },
  w487355454: { n: 'MaxOne Hotel Sabang Jakarta', h: 18.0, st: 3, t: 'hotel', own: true, note: 'MaxOne Hotel Sabang (Jl. H. Agus Salim): hotel butik perkotaan berfasad putih-oranye & kanopi masuk.' },
  w120691265: { n: 'Gedung Hutrindo · Kebon Kacang / Wahid Hasyim', h: 18.5, st: 3, t: 'office', own: true, note: 'Gedung perkantoran Hutrindo 5 lantai berfasad batu krem-abu dengan sirip vertikal, kanopi masuk, & atap mekanikal berparapet.' },
  w155111921: { n: 'Gedung Eks-Bank BDN · Kebon Kacang', h: 18.0, st: 3, t: 'commercial', own: true, note: 'Kompleks komersial Eks-Bank BDN di sisi barat Jl. K.H. Wahid Hasyim dengan kolonade krem, atap limasan terakota, & ritel Indomaret/Alfamart.' },
  w484874638: { n: 'Swiss-Belinn Wahid Hasyim Jakarta', h: 26.0, st: 3, t: 'hotel', own: true, note: 'Swiss-Belinn Wahid Hasyim (Jl. K.H. Wahid Hasyim No. 135): fasad pita horizontal abu gelap, bingkai aksen biru kobalt, restoran bata lantai dasar, & parkiran depan.' },
  w313773638: { n: 'Kosenda Hotel & Awan Lounge Rooftop', h: 24.0, st: 3, t: 'hotel', own: true, note: 'Kosenda Hotel (Jl. K.H. Wahid Hasyim No. 127): fasad lipit geometris arang ikonik, 127 Cafe di lantai dasar, & taman bar atap Awan Lounge.' },
  w484874640: { n: 'Verse Luxe Hotel Wahid Hasyim', h: 20.0, st: 3, t: 'hotel', own: true, note: 'Verse Luxe Hotel Wahid Hasyim berfasad krem-kaca modern & gerai FamilyMart lantai dasar.' },
  w292990655: { n: 'Favehotel Wahid Hasyim Jakarta', h: 22.0, st: 3, t: 'hotel', own: true, note: 'Favehotel Wahid Hasyim berfasad putih beraksen magenta khas & minimarket Indomaret di sudut bawah.' },
  w492944985: { n: 'SD Negeri Kebon Kacang 05 Pagi', h: 11.0, st: 3, t: 'school', own: true, note: 'SD Negeri Kebon Kacang 05 Pagi: gedung sekolah 3 lantai berkoridor teduh, atap limasan genteng terakota, gapura gerbang, lapangan upacara & tiang bendera Merah-Putih.' },
  w162538834: { n: 'Masjid Al-Amin · Kebon Kacang', h: 10.5, st: 3, t: 'mosque', own: true, note: 'Masjid Al-Amin Kebon Kacang berkubah hijau zamrud, beranda putih, & halaman teduh.' },
  w491571630: { n: 'Masjid Al-Ihsan · Kampung Bali', h: 11.0, st: 3, t: 'mosque', own: true, note: 'Masjid Al-Ihsan Kampung Bali berkubah hijau zamrud, kolom lengkung putih, & pelataran batu alam.' },
};

/**
 * Full Thamrin Precinct Architectural, Commercial, Civic & Environmental Enrichment Module.
 * Uses ZERO new literal `patch()` keys (reuses `archSolidPBR`, `archGlassPBR`, `mkOfficialLogoMat`, `lbGlow`, `w1Pool`)
 * and ZERO `Math.random()` calls (100% deterministic!).
 */
export function initThamrinPrecinctDetail(ctx) {
  const { frame, hollowParapet, polyLimasan, safeInset } = ctx.LK;
  const {
    DX, FT, LMK, Qd, REC, addDet, archGlassPBR, archSolidPBR, box, cyl, edges, ext,
    goldM, lbGlow, matAndesite, matDarkCharc, matLeafL, matWhiteClean, obbOf,
    orient, pts2, stoneLM, w1PO, w1Pool, w1SkyGlass, woodLM,
  } = ctx;

  const hj = ctx.hj || ((x, z) => { const q = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return q - Math.floor(q); });

  /* ---- Zero-Patch PBR Materials (0 new literal patch() keys!) ---- */
  const matCream      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xebe6db, roughness: 0.46, metalness: 0.06 }), 'tpCream',   { scale: 0.36, wetK: 0.18 });
  const matWarmStone  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9beb0, roughness: 0.56, metalness: 0.05 }), 'tpStone',   { scale: 0.38, wetK: 0.22 });
  const matWalnut     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.60, metalness: 0.06 }), 'tpWalnut',  { scale: 0.44, wetK: 0.20 });
  const matDarkSlate  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x242830, roughness: 0.44, metalness: 0.28 }), 'tpSlate',   { scale: 0.40, wetK: 0.18 });
  const matAluSilver  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbcc4cc, roughness: 0.30, metalness: 0.56 }), 'tpAlu',     { scale: 0.36, wetK: 0.14 });
  const matTerraRoof  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9c462e, roughness: 0.62, metalness: 0.06 }), 'tpTerra',   { scale: 0.42, wetK: 0.24 });
  const matDarkTerra  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x622f24, roughness: 0.68, metalness: 0.08 }), 'tpDkTer',   { scale: 0.42, wetK: 0.24 });
  const matCobalt     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x164ea6, roughness: 0.34, metalness: 0.22 }), 'tpCobalt',  { scale: 0.40, wetK: 0.16 });
  const matMagenta    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc21e6a, roughness: 0.38, metalness: 0.14 }), 'tpMag',     { scale: 0.40, wetK: 0.16 });
  const matOrange     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6681c, roughness: 0.40, metalness: 0.12 }), 'tpOrg',     { scale: 0.40, wetK: 0.16 });
  const matEmerald    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x147a4c, roughness: 0.42, metalness: 0.14 }), 'tpEmrld',   { scale: 0.40, wetK: 0.18 });
  const matCrimson    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb81e28, roughness: 0.44, metalness: 0.10 }), 'tpCrim',    { scale: 0.40, wetK: 0.18 });
  const matHerring    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x988c82, roughness: 0.76, metalness: 0.03 }), 'tpHerr',    { scale: 0.44, wetK: 0.26 });
  const matTerraApron = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9e4c3a, roughness: 0.72, metalness: 0.04 }), 'tpTerAp',   { scale: 0.44, wetK: 0.24 });
  const matContGrey   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x606b76, roughness: 0.48, metalness: 0.36 }), 'tpContG',   { scale: 0.42, wetK: 0.18 });
  const matContWhite  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe8eaec, roughness: 0.46, metalness: 0.26 }), 'tpContW',   { scale: 0.42, wetK: 0.18 });
  const matFoamWhite  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xeef8fc, roughness: 0.22, metalness: 0.04, transparent: true, opacity: 0.84, depthWrite: false }), 'tpFoam', { scale: 0.34, wetK: 0.10 });
  const matHeliYel    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6b822, roughness: 0.54, metalness: 0.04 }), 'tpHeliY',   { scale: 0.36, wetK: 0.20 });
  const matCarBlk     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.24, metalness: 0.58 }), 'tpCarBlk',  { scale: 0.34, wetK: 0.12 });
  const matCarWht     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xebeef2, roughness: 0.26, metalness: 0.42 }), 'tpCarWht',  { scale: 0.34, wetK: 0.12 });
  const matCarSlv     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xaab2bc, roughness: 0.24, metalness: 0.56 }), 'tpCarSlv',  { scale: 0.34, wetK: 0.12 });
  const matCarBlu     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1b3a66, roughness: 0.24, metalness: 0.54 }), 'tpCarBlu',  { scale: 0.34, wetK: 0.12 });
  const matSolarPv    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x122645, roughness: 0.18, metalness: 0.42 }), 'tpSolPv',   { scale: 0.34, wetK: 0.12 });
  const matBlueG      = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1b486c, roughness: 0.06, metalness: 0.20, ...w1PO }), 'tpBluG', { floorH: 3.6, bayW: 2.0, envBoost: 1.88, nightLit: 1.20 });
  const matWarmG      = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x26323c, roughness: 0.07, metalness: 0.16, ...w1PO }), 'tpWrmG', { floorH: 3.4, bayW: 2.0, envBoost: 1.65, nightLit: 1.72, warmTint: true });

  const carMats = [matCarBlk, matCarWht, matCarSlv, matCarBlu];
  window.__EXTRA_SHRUBS ||= [];
  ctx.state ||= {};
  ctx.state.EXTRA_TREES ||= [];

  const putShrub = (x, z, sx, sy, sz, idx = 0, y = 0.22, flower = false) => {
    const pal = [[0.15, 0.46, 0.17], [0.21, 0.52, 0.19], [0.13, 0.40, 0.16], [0.25, 0.54, 0.20]];
    const col = flower ? (idx % 2 === 0 ? [0.78, 0.18, 0.22] : [0.82, 0.36, 0.16]) : pal[Math.abs(idx) % pal.length];
    window.__EXTRA_SHRUBS.push([x, y, z, (x * 0.37 + z * 0.23 + idx * 0.9) % 6.28, sx, sy, sz, col[0], col[1], col[2]]);
  };
  const pushTree = (x, z, sp = 11, sc = 0.94, rPad = 0.85) => {
    ctx.state.EXTRA_TREES.push([x, z, sp, sc, rPad, 2]);
  };
  const putParkedCar = (x, z, yaw, idx = 0, y0 = 0.18, fid = -1) => { parkVehicle(ctx, x, z, -yaw, y0); };
  /* Context-Aware Multi-Archetype Rooftop Composer (ZERO generic 1-box+2-cyl stamping!):
     - 'office_solar':    Screened acoustic louver chiller bay + stair bulkhead + angled navy solar PV banks + maintenance walkway
     - 'hotel_lounge':    Accessible teak rooftop terrace + pergola canopy + lush green planter border + screened BOH chillers
     - 'retail_skylight': Multi-bay glazed skylight atrium monitor + screened packaged AHU chiller yard + maintenance catwalk */
  const putRoofMEP = (ring, cx, cz, H, fid, opts = {}) => {
    const ob = obbOf(ring);
    const fr = frame(cx, cz, ob.a);
    const L = Math.max(9, ob.L), W = Math.max(8, ob.W);
    const mode = opts.mode || 'office_solar';
    const pL = Math.min(L * 0.36, 13.0), pW = Math.min(W * 0.42, 10.0), pH = opts.pentH || 2.6;
    /* Waterproof dark-slate roof deck + raised concrete maintenance catwalk */
    LMK.put(matDarkSlate, ext([safeInset(ring, 0.65) || ring], H - 0.18, H + 0.10), fid);
    LMK.put(matWarmStone, box(fr, 0, 0, H + 0.10, L * 0.65, 0.05, 1.2), fid);
    /* Screened louvered HVAC chiller & elevator bulkhead core */
    LMK.put(opts.pentMat || matWarmStone, box(fr, -L * 0.20, 0, H + 0.10, pL, pH, pW), fid);
    LMK.put(matDarkSlate, box(fr, -L * 0.20, 0, H + 0.10 + pH * 0.48, pL + 0.28, pH * 0.34, pW + 0.28), fid);
    LMK.put(matAluSilver, box(fr, -L * 0.20, 0, H + 0.10 + pH, pL + 0.42, 0.20, pW + 0.42), fid);
    const cR = Math.min(1.55, Math.min(L, W) * 0.075);
    for (const sgn of [-1, 1]) {
      const [c0x, c0z] = fr.P(-L * 0.20, sgn * Math.min(W * 0.24, pW * 0.34));
      LMK.put(matAluSilver, cyl(c0x, c0z, H + pH + 0.28, 1.35, cR * 0.85, cR * 0.78, 10), fid);
      LMK.put(matDarkSlate, cyl(c0x, c0z, H + pH + 1.62, 0.18, cR * 0.62, cR * 0.62, 10), fid);
    }
    /* Typology-Driven Secondary Roof Program Zone! */
    if (mode === 'hotel_lounge') {
      const dL = Math.min(L * 0.36, 11.5), dW = Math.min(W * 0.56, 9.5);
      LMK.put(woodLM,       box(fr, L * 0.18, 0, H + 0.10, dL, 0.16, dW), fid);
      LMK.put(matWalnut,    box(fr, L * 0.18, 0, H + 2.65, dL - 0.8, 0.16, dW - 1.0), fid);
      LMK.put(lbGlow,       box(fr, L * 0.18, 0, H + 2.54, dL - 1.6, 0.08, dW - 1.8), fid);
      for (const [lu, lv] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
        LMK.put(matDarkSlate, cyl(...fr.P(L * 0.18 + lu * dL, lv * dW), H + 0.26, 2.40, 0.10, 0.09, 6), fid);
      }
      LMK.put(matLeafL, box(fr, L * 0.18, -dW * 0.44, H + 0.26, dL * 0.80, 0.58, 0.95), fid);
      LMK.put(matLeafL, box(fr, L * 0.18,  dW * 0.44, H + 0.26, dL * 0.80, 0.58, 0.95), fid);
    } else if (mode === 'retail_skylight') {
      const sL = Math.min(L * 0.38, 14.0), sW = Math.min(W * 0.46, 8.5);
      LMK.put(matCream,     box(fr, L * 0.16, 0, H + 0.10, sL, 0.65, sW), fid);
      LMK.put(matBlueG,     box(fr, L * 0.16, 0, H + 0.72, sL - 0.8, 0.36, sW - 0.8), fid);
      LMK.put(matAluSilver, box(fr, L * 0.16, 0, H + 1.08, sL - 0.5, 0.12, 0.24), fid);
    } else {
      /* 'office_solar': Dual angled photovoltaic solar PV banks on raised aluminum racks */
      const pvW = Math.min(W * 0.58, 12.0);
      for (const du of [L * 0.10, L * 0.26]) {
        LMK.put(matAluSilver, box(fr, du, 0, H + 0.12, 1.8, 0.42, pvW), fid);
        const gPv = new THREE.BoxGeometry(2.2, 0.10, pvW + 0.15);
        gPv.rotateZ(0.24);
        gPv.rotateY(fr.ry);
        const [px, pz] = fr.P(du, 0);
        gPv.translate(px, H + 0.66, pz);
        LMK.put(matSolarPv, gPv, fid);
      }
    }
  };
  const putFlagpole = (x, z, y0 = 0.20, h = 9.5, fid = -1) => {
    LMK.put(matAndesite,   cyl(x, z, y0, 0.45, 0.36, 0.30, 8), fid);
    LMK.put(matAluSilver,  cyl(x, z, y0 + 0.45, h, 0.09, 0.045, 6), fid);
    LMK.put(goldM,         new THREE.SphereGeometry(0.14, 8, 6).translate(x, y0 + h + 0.50, z), fid);
    LMK.put(matCrimson,    box(frame(x + 0.95, z, 0), 0, 0, y0 + h - 0.58, 1.85, 0.52, 0.05), fid);
    LMK.put(matWhiteClean, box(frame(x + 0.95, z, 0), 0, 0, y0 + h - 1.10, 1.85, 0.52, 0.05), fid);
  };
  const putBench = (x, z, yaw = 0, y0 = 0.20, fid = -1) => {
    const fb = frame(x, z, yaw);
    LMK.put(matDarkSlate, box(fb, -0.85, 0, y0, 0.12, 0.42, 0.52), fid);
    LMK.put(matDarkSlate, box(fb,  0.85, 0, y0, 0.12, 0.42, 0.52), fid);
    LMK.put(woodLM,       box(fb, 0, 0, y0 + 0.42, 2.15, 0.08, 0.56), fid);
    LMK.put(woodLM,       box(fb, 0, -0.24, y0 + 0.72, 2.10, 0.34, 0.08), fid);
  };

  /* ==========================================================================
     0) HOTEL SARI PACIFIC JAKARTA · ICONIC WHITE MUSHROOM-COLUMN PORTE-COCHÈRE (`w657131798`, exact OSM canopy footprint!)
        1:1 `step_103_shot_2`: Crisp white architectural canopy spanning real OSM roof polygon,
        4 flared white mushroom/tree-branch columns, warm walnut soffit, TRUE 3D gold `SARI PACIFIC`
        & `AUTOGRAPH COLLECTION` directly on West fascia, + curved black ivy waterfall planter!
     ========================================================================== */
  addDet('w657131798', ({ fid, ring, cx, cz, scaleR }) => {
    const ob = obbOf(ring);
    const eW = pickEdgeFacing(edges, ring, cx, cz, -1, 0, 12);
    /* Thick crisp white fascia canopy slab matching exact OSM polygon + warm walnut soffit & LED cove */
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.008)], 5.45, 6.75), fid);
    LMK.put(matWalnut,     ext([safeInset(ring, 0.55) || scaleR(ring, 0.96)], 5.32, 5.46), fid);
    LMK.put(lbGlow,        ext([safeInset(ring, 1.35) || scaleR(ring, 0.88)], 5.25, 5.33), fid);
    /* Crisp parapet trim + roof membrane atop porte-cochere (clean aerial view!) */
    LMK.put(matWhiteClean, hollowParapet(scaleR(ring, 1.010), 6.68, 7.12, 0.0, 0.45), fid);
    LMK.put(matWarmStone,  ext([safeInset(ring, 0.55) || scaleR(ring, 0.96)], 6.68, 6.80), fid);
    if (eW) {
      const fW = frame(eW.mx, eW.mz, Math.atan2(-eW.ox, eW.oz));
      const span = Math.max(18.0, Math.min(28.0, eW.l - 4.0));
      /* 4 Sculpted Flared White Mushroom Tree-Branch Columns supporting West fascia (`step_103_shot_2`!) */
      for (const frac of [-0.42, -0.14, 0.14, 0.42]) {
        const [px, pz] = fW.P(span * frac, -1.6);
        LMK.put(matAndesite,   cyl(px, pz, PLINTH_EMBED_Y, 0.70, 0.60, 0.52, 10), fid);
        LMK.put(matWhiteClean, cyl(px, pz, 0.50, 3.45, 0.44, 0.42, 10), fid);
        for (const [bu, bv] of [[-1.35, 0], [1.35, 0], [0, -1.35], [0, 1.35]]) {
          const [tx, tz] = fW.P(span * frac + bu, -1.6 + bv);
          LMK.put(matWhiteClean, tubeBetween([px, 3.65, pz], [tx, 5.48, tz], 0.25, 6), fid);
        }
      }
      /* Rear 4 structural columns anchoring canopy along hotel lobby edge */
      for (const frac of [-0.42, -0.14, 0.14, 0.42]) {
        const [rx, rz] = fW.P(span * frac, -Math.max(8.5, Math.min(ob.L, ob.W) - 3.2));
        LMK.put(matWhiteClean, cyl(rx, rz, PLINTH_EMBED_Y, 5.65, 0.40, 0.40, 10), fid);
      }
      /* Iconic Lush Ivy-Draped Curved Black Waterfall Planter centered in front of arrival bay (`step_103_shot_2`!) */
      LMK.put(matDarkSlate, box(fW, 0, 1.45, PLINTH_EMBED_Y, 10.6, 1.70, 2.55), fid);
      LMK.put(matLeafL,     box(fW, 0, 1.55, 0.55, 9.8, 2.05, 2.05), fid);
      LMK.put(matDarkSlate, box(fW, 0, 1.95, 2.45, 10.8, 0.24, 2.65), fid);
      /* TRUE 3D Gold `SARI PACIFIC` + `AUTOGRAPH COLLECTION` mounted flush on West white fascia! */
      const [sxW, szW] = fW.P(0, 0.28);
      put3DText(LMK, goldM, 'SARI PACIFIC', sxW, 6.08, szW, eW.ox, eW.oz, 0.62, 0.11, fid, 0.14, 0.08);
      put3DText(LMK, goldM, 'AUTOGRAPH COLLECTION', sxW, 5.62, szW, eW.ox, eW.oz, 0.26, 0.07, fid, 0.18, 0.06);
    }
  });

  /* ==========================================================================
     1) DJAKARTA THEATER XXI HALL & CINEMA COMPLEX (w118394238, 1:1 `step_94_shot_2` Dec 2024!)
        Light-grey stepped concrete/stone outer frame, warm dark-walnut vertical timber louver drum,
        TRUE 3D gold `DJAKARTA THEATER` + official `xxi.png` cinema marquee on chamfered SW corner,
        `PLANET SPORTS` entrance lobby, dark-red-brown hipped roof + rooftop HVAC chillers!
     ========================================================================== */
  addDet('w118394238', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 19.5;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 1.2), fid);
    /* Stepped light-grey concrete/stone theater base + warm-lit ground cinema entrance lobby */
    LMK.put(matWarmG,      ext([safeInset(ring, 0.85) || scaleR(ring, 0.97)], 1.2, 7.2), fid);
    LMK.put(matCream,      ext([scaleR(ring, 1.002)], 1.2, 2.6), fid);
    LMK.put(matCream,      ext([scaleR(ring, 1.004)], 6.4, 7.8), fid);
    /* Iconic upper theater volume wrapped in dense vertical dark-walnut timber louvers (`step_94_shot_2`!) */
    LMK.put(matDarkSlate,  ext([safeInset(ring, 0.45) || scaleR(ring, 0.985)], 7.6, H - 0.6), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.2; s < e.l - 1.0; s += 1.45) {
        LMK.put(matWalnut, box(e.fr, s, -0.32 * outS, 7.8, 0.28, H - 8.6, 0.58), fid);
      }
      /* Bold stepped light-grey architectural corner framing piers (`step_94_shot_2`!) */
      LMK.put(matCream, box(e.fr, 2.2, -0.42 * outS, 1.2, 4.4, H - 1.2, 0.86), fid);
      LMK.put(matCream, box(e.fr, e.l - 2.2, -0.42 * outS, 1.2, 4.4, H - 1.2, 0.86), fid);
    }
    /* Crisp light-grey upper coping frame + dark red-brown sloped hipped theater roof + acoustic stage fly-tower monitor & 4 cinema AHU chillers! */
    LMK.put(matCream,     hollowParapet(scaleR(ring, 1.008), H - 0.8, H + 0.85, 0.0, 0.72), fid);
    LMK.put(matDarkTerra, polyLimasan(scaleR(ring, 0.98), H + 0.4, 3.8, 0.25, 5.5, 4), fid);
    const obDt = obbOf(ring);
    const fDt = frame(cx, cz, obDt.a);
    const yPlat = H + 3.95;
    LMK.put(matDarkSlate, box(fDt, -obDt.L * 0.18, 0, yPlat, Math.min(20.0, obDt.L * 0.32), 2.8, Math.min(13.0, obDt.W * 0.38)), fid);
    LMK.put(matAluSilver, box(fDt, -obDt.L * 0.18, 0, yPlat + 2.8, Math.min(20.6, obDt.L * 0.33), 0.24, Math.min(13.6, obDt.W * 0.39)), fid);
    for (let ai = 0; ai < 4; ai++) {
      LMK.put(matAluSilver, box(fDt, obDt.L * 0.08 + ai * 3.6, -2.5, yPlat, 2.6, 1.65, 4.2), fid);
      LMK.put(matDarkSlate, box(fDt, obDt.L * 0.08 + ai * 3.6, -2.5, yPlat + 1.65, 2.2, 0.25, 3.6), fid);
    }

    /* Prominent South Wahid Hasyim Cinema XXI Entrance Canopy, TRUE 3D Gold `DJAKARTA THEATER` + Official `xxi.png` Marquee (PROUD OF LOUVERS -> ZERO SLICING!) */
    const eS = pickEdgeFacing(edges, ring, cx, cz, 0, 1, 14);
    if (eS) {
      const fS = frame(eS.mx + eS.ox * 2.2, eS.mz + eS.oz * 2.2, Math.atan2(-eS.ox, eS.oz));
      LMK.put(matDarkSlate, box(fS, -10.0, 0, 5.4, 28.0, 0.75, 5.2), fid);
      LMK.put(lbGlow,       box(fS, -10.0, 0, 5.24, 26.2, 0.12, 4.2), fid);
      for (const du of [-22, -10, 2]) LMK.put(matDarkSlate, cyl(...fS.P(du, 2.0), PLINTH_EMBED_Y, 5.55, 0.28, 0.26, 8), fid);
      /* TRUE 3D Gold `DJAKARTA THEATER` + Official `xxi.png` glowing golden fascia mounted cleanly proud of walnut louvers (`dv = -1.22`!) */
      const [tx, tz] = fS.P(-16.0, -1.32);
      put3DText(LMK, goldM, 'DJAKARTA THEATER', tx, 15.8, tz, eS.ox, eS.oz, 1.35, 0.24, fid, 0.12, 0.14);
      const sXxi2 = mkOfficialLogoMat(ctx, 'xxi', {
        mode: 'badge-text', title: 'CINEMA XXI', sub: 'THE PREMIERE · DJAKARTA THEATER',
        bg: '#16181e', fg: '#f4c83c', accent: '#c99b2e', badgeFrac: 0.28, wPx: 1024, hPx: 256,
        glowCol: 'vec3(1.28, 1.04, 0.38)', nightGain: 2.35, dayGlow: 0.32,
      });
      mountLogoOnFrame(ctx, fS, 14.0, -1.24, 13.8, 16.0, 3.8, 0, sXxi2, { mat: matDarkSlate, depth: 0.48, fid, label: 'DjakartaTheater_XXI_S' });
      const sPs = mkOfficialLogoMat(ctx, null, {
        mode: 'cutout', wPx: 768, hPx: 240, glowCol: 'vec3(0.45, 0.82, 1.45)', nightGain: 1.95, dayGlow: 0.32,
        extraDraw: (c, w, h) => {
          c.fillStyle = '#0e4c92'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.font = '900 56px "Helvetica Neue", Arial, sans-serif';
          c.fillText('PLANET SPORTS', w * 0.5, h * 0.52);
        },
      });
      mountLogoOnFrame(ctx, fS, -12.0, -1.24, 11.4, 11.6, 2.8, 0, sPs, { mat: matDarkSlate, depth: 0.42, fid, label: 'DjakartaTheater_PlanetSports' });
    }
    if (fid >= 0 && FT[fid]) Object.assign(FT[fid], { top: H + 5, hTxt: '21 m (Djakarta Theater XXI)', hSrc: 'Djakarta Theater XXI (verifikasi foto Des 2024): kisi kayu vertikal walnut, bingkai beton berundak, huruf timbul emas 3D DJAKARTA THEATER, & Cinema XXI.' });
  });

  /* ==========================================================================
     2) MULTI-STORY OPEN-LOUVERED PARKING GARAGES (w483591633 Sari Pacific & w340868932 Menara Thamrin)
     ========================================================================== */
  for (const [pid, H] of [['w483591633', 24.0], ['w340868932', 24.5]]) {
    addDet(pid, ({ fid, ring, cx, cz, scaleR }) => {
      const ob = obbOf(ring);
      const fr = frame(cx, cz, ob.a);
      LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 1.2), fid);
      LMK.put(matDarkSlate, ext([safeInset(ring, 0.75) || scaleR(ring, 0.96)], 1.2, H - 0.8), fid);
      for (let y = 1.2; y < H; y += 3.1) {
        LMK.put(matCream, ext([scaleR(ring, 1.002)], y, y + 1.35), fid);
      }
      LMK.put(matWarmStone, hollowParapet(scaleR(ring, 1.006), H - 0.4, H + 1.15, 0.0, 0.65), fid);
      LMK.put(matDarkSlate, ext([safeInset(ring, 0.65) || scaleR(ring, 0.96)], H - 0.5, H + 0.06), fid);
      /* Rooftop open parking deck with white bay stripes & neatly parked sedans + stair core! */
      LMK.put(matCream, box(fr, -ob.L * 0.34, 0, H + 0.06, 6.2, 3.2, 7.2), fid);
      let ci = 0;
      for (let du = -ob.L * 0.20; du <= ob.L * 0.36; du += 4.2) {
        for (const dv of [-ob.W * 0.25, ob.W * 0.25]) {
          const [px, pz] = fr.P(du, dv);
          LMK.put(matWhiteClean, box(fr, du - 1.4, dv, H + 0.08, 0.10, 0.03, 4.6), fid);
          if (ci % 3 !== 2) putParkedCar(px, pz, ob.a + Math.PI * 0.5, ci, H + 0.08, fid);
          ci++;
        }
      }
    });
  }

  /* ==========================================================================
     3) MENARA THAMRIN FRONT RETAIL PODIUM (w120691296 — Starbucks, Kopi Kenangan, BCA!)
        & KEBON SIRIH CORPORATE CORNERS (w598383274 JB Tower, w120691279 Indosurya, w657131795 Mandiri N)
     ========================================================================== */
  addDet('w120691296', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 18.0;
    LMK.put(matAndesite, ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 1.2), fid);
    LMK.put(matWarmG,    ext([safeInset(ring, 0.55) || scaleR(ring, 0.97)], 1.2, H - 1.0), fid);
    for (let y = 5.4; y < H; y += 3.6) LMK.put(matCream, ext([scaleR(ring, 1.002)], y, y + 1.1), fid);
    LMK.put(matCream, hollowParapet(scaleR(ring, 1.008), H - 0.8, H + 0.85, 0.0, 0.55), fid);
    putRoofMEP(ring, cx, cz, H, fid, { mode: 'retail_skylight', pentH: 2.2 });
    const eE = pickEdgeFacing(edges, ring, cx, cz, 1, 0, 12);
    if (eE) {
      const fE = frame(eE.mx + eE.ox * 1.4, eE.mz + eE.oz * 1.4, Math.atan2(-eE.ox, eE.oz));
      LMK.put(matDarkSlate, box(fE, 0, 0, 4.65, Math.min(34, eE.l * 0.78), 0.55, 3.2), fid);
      LMK.put(woodLM,       box(fE, 0, 0, 4.54, Math.min(32, eE.l * 0.74), 0.12, 2.8), fid);
      LMK.put(lbGlow,       box(fE, 0, 0, 4.48, Math.min(30, eE.l * 0.70), 0.08, 0.20), fid);
      const sSbx = mkOfficialLogoMat(ctx, 'starbucks', { mode: 'badge-text', title: 'STARBUCKS', bg: '#16241d', fg: '#f6f8f5', accent: '#00704a', badgeFrac: 0.28, wPx: 768, hPx: 220, nightGain: 1.95 });
      const sKkn = mkOfficialLogoMat(ctx, 'kopi-kenangan', { mode: 'badge-text', title: 'KOPI KENANGAN', bg: '#201816', fg: '#f6ece2', accent: '#c83228', badgeFrac: 0.26, wPx: 768, hPx: 220, nightGain: 1.95 });
      const sBca = mkOfficialLogoMat(ctx, 'bca', { mode: 'fascia', bg: '#0c3e8c', accent: '#f4c83c', wPx: 768, hPx: 220, nightGain: 1.95 });
      mountLogoOnFrame(ctx, fE, -11.0, 1.65, 5.15, 7.6, 1.15, 0, sSbx, { mat: matDarkSlate, depth: 0.24, fid, label: 'MThamrin_Starbucks' });
      mountLogoOnFrame(ctx, fE,   0.0, 1.65, 5.15, 7.6, 1.15, 0, sKkn, { mat: matDarkSlate, depth: 0.24, fid, label: 'MThamrin_KopiKenangan' });
      mountLogoOnFrame(ctx, fE,  11.0, 1.65, 5.15, 7.6, 1.15, 0, sBca, { mat: matCobalt,    depth: 0.24, fid, label: 'MThamrin_BCA' });
    }
  });

  /* JB Tower: profil developer 36-story; massing memakai estimasi 126 m sampai tinggi arsitektural final terbukti. */
  addDet('w598383274', ({ fid, ring, cx, cz, scaleR }) => {
    ctx.LMSKIP?.add('w1244102880');
    const POD = 15.0, H = 126.0, towerSpan = H - POD;
    const ob = obbOf(ring);
    const fr = frame(cx, cz, ob.a);
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 1.8), fid);
    LMK.put(matBlueG,     ext([safeInset(ring, 0.55) || scaleR(ring, 0.98)], 1.8, POD), fid);
    LMK.put(matAluSilver, ext([scaleR(ring, 1.006)], POD - 1.0, POD + 0.5), fid);
    /* Main slender cantilevered glass tower shaft + staggered projecting sky-box modules (`step_79_shot_2`!) */
    const twL = Math.min(ob.L * 0.56, 52.0), twW = Math.min(ob.W * 0.54, 34.0);
    LMK.put(matBlueG, box(fr, 0, 0, POD, twL, H - POD, twW), fid);
    for (let y = POD + 4.0; y < H - 4.0; y += 4.0) {
      LMK.put(matAluSilver, box(fr, 0, 0, y, twL + 0.45, 0.42, twW + 0.45), fid);
    }
    /* Signature projecting stepped mid-tower & upper-tower cantilevered curtain-wall boxes */
    const midY = POD + towerSpan * 0.325, midH = towerSpan * 0.265, highY = POD + towerSpan * 0.639, highH = towerSpan * 0.289;
    LMK.put(matBlueG,     box(fr, -twL * 0.28, -twW * 0.14, midY, twL * 0.48, midH, twW * 0.86), fid);
    LMK.put(matAluSilver, box(fr, -twL * 0.28, -twW * 0.14, midY - 0.4, twL * 0.50, 0.65, twW * 0.88), fid);
    LMK.put(matAluSilver, box(fr, -twL * 0.28, -twW * 0.14, midY + midH, twL * 0.50, 0.65, twW * 0.88), fid);
    LMK.put(matBlueG,     box(fr,  twL * 0.22,  twW * 0.12, highY, twL * 0.52, highH, twW * 0.86), fid);
    /* Crown parapet, rooftop helipad & screened MEP penthouse */
    LMK.put(matDarkSlate, box(fr, 0, 0, H - 0.5, twL + 0.6, 1.4, twW + 0.6), fid);
    LMK.put(matAluSilver, box(fr, -twL * 0.22, 0, H + 0.8, 12.0, 4.2, 11.0), fid);
    const [hx, hz] = fr.P(twL * 0.18, 0);
    LMK.put(matDarkSlate, cyl(hx, hz, H + 0.9, 0.35, 8.2, 8.2, 22), fid);
    LMK.put(matHeliYel,   new THREE.TorusGeometry(6.8, 0.28, 6, 24).rotateX(Math.PI * 0.5).translate(hx, H + 1.28, hz), fid);
    LMK.put(lbGlow,       box(fr, 0, 0, H + 0.85, twL + 0.75, 0.26, twW + 0.75), fid);
    if (fid >= 0 && FT[fid]) Object.assign(FT[fid], { top: H + 8, hTxt: '±126 m (JB Tower Kebon Sirih, estimasi 36 lantai)', hSrc: 'JB Tower: profil developer 36-story; Kompas menyebut rencana 131 m/32 lantai struktural. Tinggi final exact belum terbukti.' });
  });

  /* Indosurya Center (w120691279, 32m) & Kebon Sirih Corner Commercial Block (w657131795, 14m) */
  addDet('w120691279', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 32.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 1.4), fid);
    LMK.put(matBlueG,     ext([safeInset(ring, 0.45) || scaleR(ring, 0.975)], 1.4, H - 1.2), fid);
    for (let y = 4.8; y < H; y += 3.6) LMK.put(matDarkSlate, ext([scaleR(ring, 1.002)], y, y + 1.05), fid);
    LMK.put(matDarkSlate, hollowParapet(scaleR(ring, 1.008), H - 0.6, H + 0.95, 0.0, 0.52), fid);
    putRoofMEP(ring, cx, cz, H, fid, { pentH: 2.5, pentMat: matDarkSlate });
    const sAlfa = mkOfficialLogoMat(ctx, 'alfamart', { mode: 'fascia', bg: '#d61c24', accent: '#f6c826', wPx: 768, hPx: 220, nightGain: 1.95 });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.004), cx, cz, -1, 0, 4.6, 8.2, 1.45, sAlfa, { minL: 8, backing: { mat: matCrimson, fid }, label: 'Indosurya_Alfamart' });
  });

  addDet('w657131795', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 14.0;
    LMK.put(matAndesite, ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 1.0), fid);
    LMK.put(matWarmG,    ext([safeInset(ring, 0.55) || scaleR(ring, 0.97)], 1.0, H - 0.8), fid);
    for (let y = 4.6; y < H; y += 3.8) LMK.put(matCream, ext([scaleR(ring, 1.003)], y, y + 1.25), fid);
    LMK.put(matCream, hollowParapet(scaleR(ring, 1.008), H - 0.6, H + 0.85, 0.0, 0.55), fid);
    putRoofMEP(ring, cx, cz, H, fid, { mode: 'retail_skylight', pentH: 2.0 });
    const eW = pickEdgeFacing(edges, ring, cx, cz, -1, 0, 12);
    if (eW) {
      const fW = frame(eW.mx + eW.ox * 1.4, eW.mz + eW.oz * 1.4, Math.atan2(-eW.ox, eW.oz));
      LMK.put(matDarkSlate, box(fW, 0, 0, 4.45, Math.min(34, eW.l * 0.78), 0.50, 3.0), fid);
      LMK.put(lbGlow,       box(fW, 0, 0, 4.35, Math.min(32, eW.l * 0.72), 0.08, 0.22), fid);
      const sSbx = mkOfficialLogoMat(ctx, 'starbucks', { mode: 'badge-text', title: 'STARBUCKS', bg: '#16241d', fg: '#f6f8f5', accent: '#00704a', badgeFrac: 0.28, wPx: 768, hPx: 220, nightGain: 1.95 });
      const sHok = mkOfficialLogoMat(ctx, 'hokben', { mode: 'fascia', bg: '#f6c826', accent: '#d61c24', wPx: 768, hPx: 220, nightGain: 1.95 });
      const sAlf = mkOfficialLogoMat(ctx, 'alfamart', { mode: 'fascia', bg: '#d61c24', accent: '#f6c826', wPx: 768, hPx: 220, nightGain: 1.95 });
      mountLogoOnFrame(ctx, fW, -10.5, 1.55, 4.95, 7.6, 1.12, 0, sSbx, { mat: matDarkSlate, depth: 0.22, fid, label: 'KSirih_Starbucks' });
      mountLogoOnFrame(ctx, fW,   0.0, 1.55, 4.95, 7.6, 1.12, 0, sHok, { mat: matHeliYel,   depth: 0.22, fid, label: 'KSirih_HokBen' });
      mountLogoOnFrame(ctx, fW,  10.5, 1.55, 4.95, 7.6, 1.12, 0, sAlf, { mat: matCrimson,   depth: 0.22, fid, label: 'KSirih_Alfamart' });
    }
  });

  /* ==========================================================================
     4) SABANG CULINARY & HOTEL STRIP (Jl. H. Agus Salim — directly east of Thamrin 10 & Wisma Mandiri!)
        BNI Sabang (w487355452), Kopi Oey (w487355453), Sabang 16 / Holland Bakery (w492902097),
        Kopi Ko Acung (w492902100), Hotel Ashley Sabang (w492902112), MaxOne Sabang (w487355454)
     ========================================================================== */
  const buildSabangShop = (id, H, wallMat, roofMat, logoKey, title, accentBg, accentFg, accentHex) => {
    addDet(id, ({ fid, ring, cx, cz, scaleR }) => {
      LMK.put(matAndesite, ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 0.65), fid);
      LMK.put(matWarmG,    ext([safeInset(ring, 0.45) || scaleR(ring, 0.96)], 0.65, H - 0.4), fid);
      LMK.put(wallMat,     ext([scaleR(ring, 1.002)], 3.8, 4.7), fid);
      if (H > 8.5) LMK.put(wallMat, ext([scaleR(ring, 1.002)], H - 1.8, H), fid);
      LMK.put(roofMat,     polyLimasan(scaleR(ring, 1.04), H - 0.1, 2.35, 0.22, 2.4, 4), fid);
      const eW = pickEdgeFacing(edges, ring, cx, cz, -1, 0, 6);
      if (eW) {
        const fW = frame(eW.mx + eW.ox * 1.1, eW.mz + eW.oz * 1.1, Math.atan2(-eW.ox, eW.oz));
        LMK.put(matDarkSlate, box(fW, 0, 0, 3.65, Math.min(12, eW.l * 0.85), 0.36, 2.2), fid);
        LMK.put(lbGlow,       box(fW, 0, 0, 3.56, Math.min(10, eW.l * 0.72), 0.08, 0.16), fid);
        const sLg = mkOfficialLogoMat(ctx, logoKey, {
          mode: logoKey ? 'badge-text' : 'cutout', title, bg: accentBg, fg: accentFg, accent: accentHex,
          badgeFrac: 0.28, wPx: 768, hPx: 220, nightGain: 1.95,
          ...(logoKey ? {} : {
            extraDraw: (c, w, h) => {
              c.fillStyle = accentBg; c.fillRect(0, 0, w, h);
              c.fillStyle = accentHex; c.fillRect(0, h - 18, w, 18);
              c.fillStyle = accentFg; c.textAlign = 'center'; c.textBaseline = 'middle';
              c.font = '900 66px Georgia, serif';
              c.fillText(title, w * 0.5, h * 0.48);
            },
          }),
        });
        mountLogoOnFrame(ctx, fW, 0, 1.15, 4.15, Math.min(9.5, eW.l * 0.76), 1.15, 0, sLg, { mat: matDarkSlate, depth: 0.20, fid, label: 'Sabang_' + id });
      }
    });
  };
  buildSabangShop('w487355452', 11.5, matCream, matTerraRoof, 'bni', 'BNI SABANG', '#005e6a', '#ffffff', '#f26522');
  buildSabangShop('w487355453', 10.2, matCream, matTerraRoof, null, 'KOPI OEY SABANG', '#241812', '#f6e7c8', '#c88c38');
  buildSabangShop('w492902097', 10.5, matWarmStone, matDarkTerra, 'holland-bakery', 'HOLLAND BAKERY', '#f6f4ef', '#9c2224', '#d99b24');
  buildSabangShop('w492902100',  9.0, matCream, matTerraRoof, null, 'KOPI KO ACUNG', '#781c1e', '#fff6e4', '#e8b638');

  for (const [hid, H, accentMat, title] of [
    ['w492902112', 24.0, matWarmStone, 'ASHLEY SABANG'],
    ['w487355454', 18.0, matOrange,    'MAXONE SABANG'],
  ]) {
    addDet(hid, ({ fid, ring, cx, cz, scaleR }) => {
      LMK.put(matAndesite, ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 1.2), fid);
      LMK.put(matWarmG,    ext([safeInset(ring, 0.50) || scaleR(ring, 0.975)], 1.2, H - 1.0), fid);
      for (let y = 4.2; y < H; y += 3.2) LMK.put(matCream, ext([scaleR(ring, 1.002)], y, y + 1.05), fid);
      LMK.put(accentMat, hollowParapet(scaleR(ring, 1.008), H - 0.8, H + 0.9, 0.0, 0.55), fid);
      putRoofMEP(ring, cx, cz, H, fid, { mode: 'hotel_lounge', pentH: 2.2, pentMat: matDarkSlate });
      const eW = pickEdgeFacing(edges, ring, cx, cz, -1, 0, 8);
      if (eW) {
        const [tx, tz] = [eW.mx + eW.ox * 0.55, eW.mz + eW.oz * 0.55];
        put3DText(LMK, goldM, title, tx, H - 1.8, tz, eW.ox, eW.oz, 0.72, 0.14, fid, 0.12, 0.10);
      }
    });
  }

  /* ==========================================================================
     5) KEBON KACANG / JL. K.H. WAHID HASYIM WEST (Alex Image 5 — killing the ugly flat blue roof
        of Hutrindo w120691265 & upgrading Ex-Bank BDN, Swiss-Belinn, Kosenda, Verse Luxe, Favehotel,
        SDN Kebon Kacang 05 civic school, & 3 neighborhood mosques!)
     ========================================================================== */
  /* 5A) Gedung Hutrindo (w120691265 — kills the ugly bright-blue flat roof in Alex Image 5!) */
  addDet('w120691265', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 18.5;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], PLINTH_EMBED_Y, 1.4), fid);
    LMK.put(matBlueG,     ext([safeInset(ring, 0.55) || scaleR(ring, 0.97)], 1.4, H - 1.2), fid);
    for (let y = 4.6; y < H - 1.0; y += 3.4) LMK.put(matCream, ext([scaleR(ring, 1.002)], y, y + 1.15), fid);
    for (const e of edges(ring, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.2; s < e.l - 1.8; s += 3.6) LMK.put(matWarmStone, box(e.fr, s, -0.28 * outS, 1.4, 0.55, H - 2.0, 0.56), fid);
    }
    LMK.put(matDarkSlate, hollowParapet(scaleR(ring, 1.008), H - 0.8, H + 0.95, 0.0, 0.58), fid);
    putRoofMEP(ring, cx, cz, H, fid, { pentH: 2.6, pentMat: matDarkSlate });
    const eS = pickEdgeFacing(edges, ring, cx, cz, 0, 1, 8);
    if (eS) {
      const fS = frame(eS.mx + eS.ox * 1.8, eS.mz + eS.oz * 1.8, Math.atan2(-eS.ox, eS.oz));
      LMK.put(matDarkSlate, box(fS, 0, 0, 4.4, 12.0, 0.52, 4.0), fid);
      LMK.put(lbGlow,       box(fS, 0, 0, 4.28, 10.6, 0.08, 2.8), fid);
      for (const du of [-4.8, 4.8]) LMK.put(matAluSilver, cyl(...fS.P(du, 1.5), PLINTH_EMBED_Y, 4.55, 0.22, 0.20, 8), fid);
      put3DText(LMK, matAluSilver, 'HUTRINDO', eS.mx + eS.ox * 0.55, H - 1.6, eS.mz + eS.oz * 0.55, eS.ox, eS.oz, 0.92, 0.16, fid, 0.14, 0.12);
    }
  });

  /* 5B) Ex-Bank BDN / Wahid Hasyim West Commercial Complex (w155111921 — terracotta hip roof + Indomaret/Alfamart/Mandiri!) */
  addDet('w155111921', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 16.5;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 1.4), fid);
    LMK.put(matWarmG,     ext([safeInset(ring, 0.65) || scaleR(ring, 0.97)], 1.4, H - 1.0), fid);
    for (let y = 4.6; y < H; y += 3.8) LMK.put(matCream, ext([scaleR(ring, 1.003)], y, y + 1.25), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 3.0; s < e.l - 2.0; s += 4.8) LMK.put(matCream, box(e.fr, s, -0.32 * outS, 1.4, 0.72, H - 1.8, 0.68), fid);
    }
    LMK.put(matTerraRoof, polyLimasan(scaleR(ring, 1.04), H - 0.1, 3.8, 0.28, 4.2, 4), fid);
    const sInd = mkOfficialLogoMat(ctx, 'indomaret', { mode: 'fascia', bg: '#0c4da2', accent: '#f6c826', wPx: 768, hPx: 220, nightGain: 1.95 });
    const sMan = mkOfficialLogoMat(ctx, 'mandiri',   { mode: 'fascia', bg: '#f6f7fa', accent: '#f0b418', wPx: 768, hPx: 220, nightGain: 1.95 });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.006), cx, cz, 0, 1, 4.6, 8.6, 1.45, sInd, { minL: 10, backing: { mat: matCobalt, fid }, label: 'BDN_Indomaret' });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.006), cx, cz, 1, 0, 4.6, 8.6, 1.45, sMan, { minL: 10, backing: { mat: matWhiteClean, fid }, label: 'BDN_Mandiri' });
  });

  /* 5C) Swiss-Belinn Wahid Hasyim (w484874638, 1:1 `step_59_shot_1` Apr 2025 SV: grey ribbon facade + cobalt-blue accent frame + dark brick ground restaurant!) */
  addDet('w484874638', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 26.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 0.8), fid);
    LMK.put(matDarkTerra, ext([scaleR(ring, 0.996)], 0.8, 4.6), fid); /* dark brick ground restaurant base (`step_59_shot_1`!) */
    LMK.put(matWarmG,     ext([safeInset(ring, 0.45) || scaleR(ring, 0.972)], 4.6, H - 1.2), fid);
    for (let y = 4.6; y < H; y += 3.1) LMK.put(matContGrey, ext([scaleR(ring, 1.002)], y, y + 1.15), fid);
    LMK.put(matContGrey, hollowParapet(scaleR(ring, 1.008), H - 0.8, H + 0.95, 0.0, 0.52), fid);
    putRoofMEP(ring, cx, cz, H, fid, { mode: 'hotel_lounge', pentH: 2.2, pentMat: matDarkSlate });
    const eN = pickEdgeFacing(edges, ring, cx, cz, 0, -1, 8);
    if (eN) {
      const fN = frame(eN.mx + eN.ox * 0.55, eN.mz + eN.oz * 0.55, Math.atan2(-eN.ox, eN.oz));
      /* Bold signature cobalt-blue vertical & top horizontal L-frame (`step_59_shot_1`!) */
      LMK.put(matCobalt,    box(fN, -3.6, 0, 4.6, 0.85, 8.2, 0.72), fid);
      LMK.put(matCobalt,    box(fN,  1.2, 0, 12.2, 10.6, 0.92, 0.72), fid);
      /* Cantilevered dark-grey drop-off canopy + 3D `SWISS-BELINN` lettering */
      LMK.put(matDarkSlate, box(fN,  1.0, 1.8, 4.4, 13.5, 0.48, 4.2), fid);
      LMK.put(lbGlow,       box(fN,  1.0, 1.8, 4.30, 12.0, 0.08, 3.2), fid);
      put3DText(LMK, matCrimson,    'SWISS-BELINN', eN.mx + eN.ox * 0.85, 5.45, eN.mz + eN.oz * 0.85, eN.ox, eN.oz, 0.65, 0.12, fid, 0.10, 0.10);
      put3DText(LMK, matWhiteClean, 'WAHID HASYIM', eN.mx + eN.ox * 0.85, 4.92, eN.mz + eN.oz * 0.85, eN.ox, eN.oz, 0.28, 0.08, fid, 0.14, 0.08);
    }
  });

  /* 5D) Kosenda Hotel (w313773638 — iconic folded dark-slate geometric facade + Awan Lounge rooftop bar pergola!) */
  addDet('w313773638', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 24.0;
    const ob = obbOf(ring);
    const fr = frame(cx, cz, ob.a);
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 1.0), fid);
    LMK.put(matWarmG,     ext([safeInset(ring, 0.55) || scaleR(ring, 0.96)], 1.0, H - 0.8), fid);
    for (let y = 4.4; y < H; y += 3.2) LMK.put(matDarkSlate, ext([scaleR(ring, 1.002)], y, y + 0.92), fid);
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.6; s < e.l - 1.2; s += 2.6) LMK.put(matDarkSlate, box(e.fr, s, -0.34 * outS, 4.4, 0.36, H - 4.4, 0.68), fid);
    }
    LMK.put(matDarkSlate, hollowParapet(scaleR(ring, 1.008), H - 0.4, H + 1.0, 0.0, 0.48), fid);
    /* Awan Lounge Rooftop Bar Garden: teak terrace deck, timber pergola beams, lush planter rims & warm night glow! */
    LMK.put(woodLM,   ext([safeInset(ring, 0.55) || scaleR(ring, 0.94)], H - 0.2, H + 0.18), fid);
    LMK.put(matLeafL, box(fr, -ob.L * 0.28, 0, H + 0.20, 2.2, 0.95, ob.W * 0.72), fid);
    LMK.put(matLeafL, box(fr,  ob.L * 0.28, 0, H + 0.20, 2.2, 0.95, ob.W * 0.72), fid);
    for (const du of [-ob.L * 0.18, ob.L * 0.18]) {
      for (const dv of [-ob.W * 0.28, ob.W * 0.28]) {
        LMK.put(matDarkSlate, cyl(...fr.P(du, dv), H + 0.18, 2.85, 0.10, 0.10, 6), fid);
      }
    }
    LMK.put(woodLM, box(fr, 0, 0, H + 2.95, ob.L * 0.42, 0.18, ob.W * 0.62), fid);
    LMK.put(lbGlow, box(fr, 0, 0, H + 2.82, ob.L * 0.34, 0.08, ob.W * 0.52), fid);
    const eN = pickEdgeFacing(edges, ring, cx, cz, 0, -1, 6);
    if (eN) put3DText(LMK, goldM, 'KOSENDA', eN.mx + eN.ox * 0.55, 5.2, eN.mz + eN.oz * 0.55, eN.ox, eN.oz, 0.62, 0.12, fid, 0.14, 0.10);
  });

  /* 5E) Verse Luxe Hotel (w484874640 + FamilyMart) & Favehotel Wahid Hasyim (w292990655 + Indomaret) */
  for (const [hid, H, accentMat, logoKey, title] of [
    ['w484874640', 20.0, matEmerald, 'familymart', 'VERSE LUXE'],
    ['w292990655', 22.0, matMagenta, 'indomaret',  'FAVEHOTEL'],
  ]) {
    addDet(hid, ({ fid, ring, cx, cz, scaleR }) => {
      LMK.put(matAndesite, ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 1.0), fid);
      LMK.put(matWarmG,    ext([safeInset(ring, 0.45) || scaleR(ring, 0.97)], 1.0, H - 1.0), fid);
      for (let y = 4.2; y < H; y += 3.1) LMK.put(matCream, ext([scaleR(ring, 1.002)], y, y + 1.05), fid);
      LMK.put(accentMat, hollowParapet(scaleR(ring, 1.008), H - 0.8, H + 0.95, 0.0, 0.52), fid);
      putRoofMEP(ring, cx, cz, H, fid, { mode: 'hotel_lounge', pentH: 2.1, pentMat: matDarkSlate });
      const sShop = mkOfficialLogoMat(ctx, logoKey, {
        mode: 'fascia', bg: logoKey === 'familymart' ? '#f5f8f6' : '#0c4da2', accent: logoKey === 'familymart' ? '#008c45' : '#f6c826',
        wPx: 768, hPx: 220, nightGain: 1.95,
      });
      mountLogoFlushOnRing(ctx, scaleR(ring, 1.006), cx, cz, 0, -1, 4.2, 7.6, 1.35, sShop, { minL: 6, backing: { mat: matWhiteClean, fid }, label: hid + '_' + logoKey });
      const eN = pickEdgeFacing(edges, ring, cx, cz, 0, -1, 6);
      if (eN) put3DText(LMK, accentMat, title, eN.mx + eN.ox * 0.55, H - 1.8, eN.mz + eN.oz * 0.55, eN.ox, eN.oz, 0.72, 0.14, fid, 0.12, 0.10);
    });
  }

  /* 5F) SD Negeri Kebon Kacang 05 Pagi (w492944985 — mandatory civic school detailing per AGENTS.md!) */
  addDet('w492944985', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 10.6;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], PLINTH_EMBED_Y, 0.8), fid);
    LMK.put(matWarmG,     ext([safeInset(ring, 0.55) || scaleR(ring, 0.96)], 0.8, H - 0.6), fid);
    for (const y of [0.8, 4.1, 7.4]) LMK.put(matCream, ext([scaleR(ring, 1.003)], y, y + 1.15), fid);
    for (const e of edges(ring, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.5; s += 3.6) LMK.put(matCream, box(e.fr, s, -0.25 * outS, 0.8, 0.42, H - 1.0, 0.45), fid);
    }
    LMK.put(matTerraRoof, polyLimasan(scaleR(ring, 1.06), H - 0.1, 3.2, 0.25, 3.6, 4), fid);
    /* School upacara courtyard apron, Merah-Putih flagpole & official Tut Wuri Handayani school signage */
    const eN = pickEdgeFacing(edges, ring, cx, cz, 0, -1, 10);
    if (eN) {
      const [fx, fz] = [eN.mx + eN.ox * 5.2, eN.mz + eN.oz * 5.2];
      LMK.put(matHerring, box(frame(fx, fz, 0), 0, 0, 0.10, 14.0, 0.08, 7.5), fid);
      putFlagpole(fx, fz, 0.18, 8.8, fid);
      const sSch = mkOfficialLogoMat(ctx, 'tut-wuri-handayani', {
        mode: 'badge-text', title: 'SDN KEBON KACANG 05', sub: 'TANAH ABANG · JAKARTA PUSAT',
        bg: '#f6f5f0', fg: '#143866', accent: '#c82026', badgeFrac: 0.22, wPx: 1024, hPx: 240,
      });
      mountLogoFlushOnRing(ctx, scaleR(ring, 1.006), cx, cz, 0, -1, 8.2, 11.5, 2.0, sSch, { minL: 10, backing: { mat: matWhiteClean, fid }, label: 'SDN_KebonKacang05' });
    }
  });

  /* 5G) 3 Neighborhood Mosques (w483591600 Masjid Al-Hikmah, w162538834 Masjid Al-Amin, w491571630 Masjid Al-Ihsan) */
  for (const [mid, H, domeR] of [['w483591600', 8.5, 6.4], ['w162538834', 7.2, 4.4], ['w491571630', 7.8, 5.2]]) {
    addDet(mid, ({ fid, ring, cx, cz, scaleR }) => {
      LMK.put(matAndesite,   ext([scaleR(ring, 1.006)], PLINTH_EMBED_Y, 0.75), fid);
      LMK.put(matWarmG,      ext([safeInset(ring, 0.55) || scaleR(ring, 0.96)], 0.75, H - 0.6), fid);
      LMK.put(matWhiteClean, ext([scaleR(ring, 1.004)], 0.75, 2.0), fid);
      LMK.put(matWhiteClean, ext([scaleR(ring, 1.006)], H - 1.4, H + 0.3), fid);
      LMK.put(matEmerald,    hollowParapet(scaleR(ring, 1.010), H + 0.2, H + 1.05, 0.0, 0.45), fid);
      for (const e of edges(ring, 5)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.0; s < e.l - 1.5; s += 3.2) LMK.put(matWhiteClean, box(e.fr, s, -0.25 * outS, 0.75, 0.36, H - 1.0, 0.38), fid);
      }
      /* Ribbed emerald dome + golden finial crescent */
      LMK.put(matWhiteClean, cyl(cx, cz, H + 0.1, 1.4, domeR * 1.06, domeR * 1.04, 16), fid);
      LMK.put(matEmerald, new THREE.SphereGeometry(domeR, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52).translate(cx, H + 1.35, cz), fid);
      LMK.put(goldM, cyl(cx, cz, H + 1.35 + domeR - 0.1, 2.2, 0.14, 0.04, 6), fid);
    });
  }

  /* ==========================================================================
     6) ENVIRONMENTAL URBAN PLAZAS, PARKS & MONUMENT PRECINCTS (Eliminating EVERY barren void in Alex's 5 screenshots!)
     ========================================================================== */

  /* 6A) THAMRIN 10 FOOD & CREATIVE PARK (`x:-456..-358, z:118..168`, 1:1 `step_98_shot_1/2/3` — fills the huge empty green void in Alex Image 2!) */
  {
    const fT10 = frame(-407.0, 143.0, 0);
    /* Elevated Paved Warm-Stone Culinary Courtyard Deck (top = 0.56m, clears undulating green terrain 100% with ZERO grass bleed!) */
    const Y_DECK = 0.56;
    LMK.put(matWarmStone, box(fT10, 0, 0, 0.04, 94.0, 0.52, 48.0), -1);
    /* Central Walnut Timber Boardwalk Promenade + Transverse Walkways (`step_98_shot_1`!) */
    LMK.put(matWalnut,    box(fT10, 0, 0, Y_DECK, 88.0, 0.04, 5.2), -1);
    LMK.put(matWalnut,    box(fT10, -20.0, 0, Y_DECK, 3.6, 0.04, 44.0), -1);
    LMK.put(matWalnut,    box(fT10,  20.0, 0, Y_DECK, 3.6, 0.04, 44.0), -1);
    LMK.put(matAndesite,  box(fT10, 0, -24.2, PLINTH_EMBED_Y, 95.0, 0.82, 0.65), -1);
    LMK.put(matAndesite,  box(fT10, 0,  24.2, PLINTH_EMBED_Y, 95.0, 0.82, 0.65), -1);
    /* 4 Raised Brick-Curbed Tropical Planter Islands with Vibrant Flowers framing dining zones */
    for (const [pu, pv] of [[-34, -18], [-34, 18], [34, -18], [34, 18]]) {
      const [ix, iz] = fT10.P(pu, pv);
      LMK.put(matDarkTerra, box(frame(ix, iz, 0), 0, 0, Y_DECK, 8.5, 0.42, 4.2), -1);
      LMK.put(matEmerald,   box(frame(ix, iz, 0), 0, 0, Y_DECK + 0.38, 7.8, 0.14, 3.5), -1);
      putShrub(ix - 2.2, iz, 1.6, 0.95, 1.6, Math.round(ix), Y_DECK + 0.45, true);
      putShrub(ix + 2.2, iz, 1.6, 0.95, 1.6, Math.round(iz), Y_DECK + 0.45, false);
    }

    /* Giant Illuminated Freestanding 3D `THAMRIN 10` Monumental Letters on colorful striped pedestal facing Jl. M.H. Thamrin (`step_98_shot_2`!) */
    const sxT10 = -451.0, szT10 = 142.0;
    LMK.put(matAndesite, box(frame(sxT10, szT10, 0), 0, 0, PLINTH_EMBED_Y, 2.6, 0.92, 16.8), -1);
    const stripeCols = [matCrimson, matHeliYel, matEmerald, matCobalt, matOrange];
    for (let si = 0; si < 10; si++) {
      LMK.put(stripeCols[si % stripeCols.length], box(frame(sxT10 - 1.24, szT10 - 7.2 + si * 1.6, 0), 0, 0, Y_DECK, 0.18, 0.42, 1.56), -1);
    }
    LMK.put(matDarkSlate, box(frame(sxT10 + 0.35, szT10, 0), 0, 0, Y_DECK + 0.42, 0.28, 2.2, 15.8), -1);
    put3DText(LMK, lbGlow, 'THAMRIN 10', sxT10 - 0.15, Y_DECK + 0.52, szT10, -1, 0, 1.75, 0.32, -1, 0.12, 0.10);
    LMK.put(lbGlow, box(frame(sxT10 - 1.15, szT10, 0), 0, 0, Y_DECK + 0.42, 0.24, 0.12, 15.4), -1);

    /* 10 Two-Story Corrugated Steel Shipping-Container F&B Stalls (`step_98_shot_1`!):
       West Row (x=-435) & East Row (x=-379), each w/ warm counter glow, upper seating deck railing, metal stairs & real Jakarta F&B logos! */
    const stallBrands = [
      ['kopi-kenangan', 'KOPI KENANGAN', '#201816', '#f6ece2', '#c83228'],
      ['janji-jiwa',    'JANJI JIWA',    '#1c1c1e', '#ffffff', '#e6a828'],
      ['mixue',         'MIXUE',         '#d61c24', '#ffffff', '#ffc72c'],
      ['bakmi-gm',      'BAKMI GM',      '#145c32', '#ffffff', '#f6c826'],
      ['hokben',        'HOKBEN',        '#f6c826', '#1c1816', '#d61c24'],
      ['chatime',       'CHATIME',       '#5a247a', '#ffffff', '#f082ac'],
      ['lawson',        'LAWSON',        '#0c58a8', '#ffffff', '#e63228'],
      ['solaria',       'SOLARIA',       '#4e2a6e', '#ffffff', '#f6c826'],
      ['jco',           'J.CO DONUTS',   '#4a2614', '#f8eee0', '#e67822'],
      ['starbucks',     'STARBUCKS',     '#16241d', '#f6f8f5', '#00704a'],
    ];
    let sbIdx = 0;
    for (const [cxRow, faceX] of [[-435.0, 1], [-379.0, -1]]) {
      for (let ri = 0; ri < 5; ri++) {
        const czRow = 124.5 + ri * 8.8;
        const fc = frame(cxRow, czRow, 0);
        const bodyMat = ri % 2 === 0 ? matContWhite : matContGrey;
        /* Lower shipping container F&B stall + recessed warm glowing service window + awning */
        LMK.put(bodyMat,      box(fc, 0, 0, Y_DECK, 5.4, 2.95, 7.2), -1);
        LMK.put(matWarmG,     box(fc, faceX * 2.52, 0, Y_DECK + 0.78, 0.45, 1.65, 5.6), -1);
        LMK.put(lbGlow,       box(fc, faceX * 2.76, 0, Y_DECK + 2.35, 0.18, 0.14, 5.8), -1);
        LMK.put(matDarkSlate, box(fc, faceX * 3.25, 0, Y_DECK + 2.58, 1.35, 0.14, 6.4), -1);
        /* Upper container rooftop dining deck + crisp white steel guardrail! */
        LMK.put(matDarkSlate,  box(fc, 0, 0, Y_DECK + 2.95, 5.6, 0.16, 7.4), -1);
        LMK.put(matWhiteClean, box(fc, faceX * 2.65, 0, Y_DECK + 3.88, 0.08, 0.08, 7.2), -1);
        for (let rz = -3.4; rz <= 3.41; rz += 1.7) {
          LMK.put(matWhiteClean, box(fc, faceX * 2.65, rz, Y_DECK + 3.10, 0.08, 0.85, 0.08), -1);
        }
        /* Real Jakarta F&B brand sign mounted cleanly above container counter (`public/logos/`) */
        const [bKey, bTitle, bBg, bFg, bAcc] = stallBrands[sbIdx % stallBrands.length];
        const sBrand = mkOfficialLogoMat(ctx, bKey, {
          mode: 'badge-text', title: bTitle, bg: bBg, fg: bFg, accent: bAcc, badgeFrac: 0.28, wPx: 512, hPx: 160, nightGain: 2.05, dayGlow: 0.28,
        });
        mountLogoOnFrame(ctx, fc, faceX * 2.86, 0, Y_DECK + 3.48, 5.2, 0.92, faceX > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, sBrand, { mat: matDarkSlate, depth: 0.18, label: 'T10_' + bKey + '_' + sbIdx });
        sbIdx++;
      }
    }

    /* Central Open-Air Picnic Tables, White Market Parasols, Catenary Light Poles & Glowing Festoon Bulbs (`step_98_shot_1/2`!) */
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        const px = -421.0 + col * 11.5;
        const pz = 126.0 + row * 9.5;
        const fp = frame(px, pz, 0);
        LMK.put(matWhiteClean, box(fp, 0, 0, Y_DECK + 0.72, 2.2, 0.08, 1.0), -1);
        LMK.put(matWhiteClean, box(fp, 0, -0.82, Y_DECK + 0.36, 2.1, 0.08, 0.36), -1);
        LMK.put(matWhiteClean, box(fp, 0,  0.82, Y_DECK + 0.36, 2.1, 0.08, 0.36), -1);
        LMK.put(matDarkSlate,  cyl(px, pz, Y_DECK, 2.65, 0.05, 0.04, 6), -1);
        LMK.put(matWhiteClean, cyl(px, pz, Y_DECK + 2.54, 0.50, 1.65, 0.14, 8), -1);
        LMK.put(lbGlow,        new THREE.SphereGeometry(0.16, 6, 6).translate(px, Y_DECK + 2.46, pz), -1);
      }
    }
    /* Catenary Light Poles + Bright Crisscrossing Warm Festival String Lights & Crimson Paper Lanterns overhead (`step_98_shot_1`!) */
    for (let lz = 124; lz <= 156; lz += 6.4) {
      LMK.put(matDarkSlate, cyl(-431.8, lz, Y_DECK, 4.95, 0.09, 0.07, 6), -1);
      LMK.put(matDarkSlate, cyl(-382.2, lz, Y_DECK, 4.95, 0.09, 0.07, 6), -1);
      LMK.put(matDarkSlate, tubeBetween([-431.8, Y_DECK + 4.85, lz], [-382.2, Y_DECK + 4.85, lz], 0.03, 4), -1);
      for (let k = 1; k <= 11; k++) {
        const t = k / 12;
        const lx = -431.8 + t * 49.6;
        const sag = Math.sin(t * Math.PI) * 0.65;
        LMK.put(k % 3 === 0 ? matCrimson : lbGlow, new THREE.SphereGeometry(k % 3 === 0 ? 0.25 : 0.18, 6, 6).translate(lx, Y_DECK + 4.72 - sag, lz), -1);
      }
    }
    /* South Live-Music Tensile Canopy Stage (`-410, 161.5`) + glowing stage apron + perimeter shade trees */
    const fStg = frame(-410.0, 161.5, 0);
    LMK.put(matDarkSlate,  box(fStg, 0, 0, Y_DECK, 14.0, 0.72, 6.2), -1);
    LMK.put(matWhiteClean, box(fStg, 0, 0, Y_DECK + 4.30, 15.2, 0.24, 7.2), -1);
    LMK.put(lbGlow,        box(fStg, 0, -2.8, Y_DECK + 4.10, 13.0, 0.18, 0.28), -1);
    LMK.put(lbGlow,        box(fStg, 0, -3.05, Y_DECK + 0.62, 13.4, 0.12, 0.14), -1);
    for (const [du, dv] of [[-6.4, -2.6], [6.4, -2.6], [-6.4, 2.6], [6.4, 2.6]]) {
      LMK.put(matAluSilver, cyl(...fStg.P(du, dv), Y_DECK + 0.72, 3.6, 0.12, 0.10, 6), -1);
    }
    for (const [tx, tz, sp] of [
      [-446, 122, 11], [-446, 162, 3], [-424, 120, 11], [-392, 120, 11],
      [-364, 126, 3],  [-364, 158, 11], [-392, 164, 13], [-428, 164, 13],
    ]) {
      pushTree(tx, tz, sp, 0.96, 0.85);
      putShrub(tx + 1.5, tz, 1.8, 1.05, 1.8, Math.round(tz), Y_DECK, Math.round(tx) % 2 === 0);
    }

    /* 6A-2) Thamrin 10 East Rear Valet Parking Court (`x:-354..-306, z:122..174`, eliminates bare grey-green rear patch!) */
    LMK.put(matHerring,  box(frame(-330.0, 148.0, 0), 0, 0, 0.06, 46.0, 0.28, 50.0), -1);
    LMK.put(matAndesite, box(frame(-330.0, 123.0, 0), 0, 0, 0.14, 46.5, 0.26, 0.50), -1);
    LMK.put(matAndesite, box(frame(-330.0, 173.0, 0), 0, 0, 0.14, 46.5, 0.26, 0.50), -1);
    for (let pi = 0; pi < 7; pi++) {
      const pz = 128.0 + pi * 6.4;
      LMK.put(matWhiteClean, box(frame(-342.0, pz - 1.6, 0), 0, 0, 0.34, 5.0, 0.02, 0.10), -1);
      LMK.put(matWhiteClean, box(frame(-318.0, pz - 1.6, 0), 0, 0, 0.34, 5.0, 0.02, 0.10), -1);
      if (pi !== 3) putParkedCar(-342.0, pz, 0, pi + 1, 0.34, -1);
      if (pi !== 2 && pi !== 5) putParkedCar(-318.0, pz, Math.PI, pi + 4, 0.34, -1);
    }
    LMK.put(matCream,     box(frame(-350.0, 168.0, 0), 0, 0, 0.34, 2.4, 2.5, 2.4), -1);
    LMK.put(matDarkSlate, box(frame(-350.0, 168.0, 0), 0, 0, 2.84, 3.0, 0.24, 3.0), -1);
    for (const [tx, tz] of [[-350, 126], [-330, 126], [-310, 126], [-310, 168], [-330, 168]]) {
      pushTree(tx, tz, 11, 0.94, 0.85);
      putShrub(tx + 1.4, tz, 1.7, 0.95, 1.7, Math.round(tz), 0.34, Math.round(tx) % 2 === 0);
    }
  }

  /* 6B) HOTEL SARI PACIFIC ARRIVAL VALET FORECOURT (`x:-454..-432, z:216..266`, Alex Image 2!) */
  {
    LMK.put(matHerring, box(frame(-443.0, 241.0, 0), 0, 0, 0.08, 22.0, 0.10, 50.0), -1);
    /* Central Circular Arrival Fountain & Palm Island (`-443.0, 238.0`, clr=+10.27 m!) */
    const fx = -443.0, fz = 238.0;
    LMK.put(matAndesite,  cyl(fx, fz, PLINTH_EMBED_Y, 0.56, 5.2, 5.0, 22), -1);
    LMK.put(matDarkSlate, cyl(fx, fz, 0.40, 0.55, 3.4, 3.3, 20), -1);
    LMK.put(w1Pool,       cyl(fx, fz, 0.86, 0.12, 3.05, 3.05, 20), -1);
    LMK.put(matFoamWhite, cyl(fx, fz, 0.96, 1.65, 0.35, 0.10, 10), -1);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      putShrub(fx + Math.cos(a) * 4.2, fz + Math.sin(a) * 4.2, 1.25, 0.72, 1.25, k, 0.44, k % 2 === 0);
    }
    /* Parked luxury VIP sedans + specimen palms + warm lamp bollards */
    for (let vi = 0; vi < 6; vi++) {
      const vz = 219.0 + vi * 7.8;
      if (Math.abs(vz - 238.0) < 6.5) continue;
      putParkedCar(-448.0, vz, 0.04, vi, 0.18, -1);
      putParkedCar(-437.5, vz, Math.PI - 0.04, vi + 2, 0.18, -1);
    }
    for (const [tx, tz] of [[-451, 218], [-451, 238], [-451, 260], [-435, 218], [-435, 262]]) {
      pushTree(tx, tz, 3, 1.02, 0.72);
      LMK.put(matDarkSlate, cyl(tx + 1.2, tz, 0.18, 0.88, 0.07, 0.06, 6), -1);
      LMK.put(lbGlow,       cyl(tx + 1.2, tz, 1.02, 0.14, 0.08, 0.08, 6), -1);
    }
  }

  /* 6C) GEDUNG JAYA WEST VALET & 24H MCDONALD'S OJOL STAGING COURT (`x:-572..-542, z:286..344`, Alex Image 1!) */
  {
    LMK.put(matHerring,  box(frame(-556.0, 315.0, 0), 0, 0, 0.08, 28.0, 0.10, 56.0), -1);
    LMK.put(matAndesite, box(frame(-570.2, 315.0, 0), 0, 0, 0.14, 0.45, 0.24, 56.0), -1);
    for (let vi = 0; vi < 8; vi++) {
      const vz = 292.0 + vi * 6.2;
      LMK.put(matWhiteClean, box(frame(-563.0, vz - 1.6, 0), 0, 0, 0.18, 5.2, 0.02, 0.10), -1);
      if (vi !== 3) putParkedCar(-563.0, vz, 0.0, vi, 0.18, -1);
    }
    /* Covered Ojol (Grab/Gojek) Delivery Rider Shelter & Security Pos Satpam for 24h McDonald's Thamrin Jaya! */
    const fOjl = frame(-548.5, 336.0, 0);
    LMK.put(matAndesite,  box(fOjl, 0, 0, 0.14, 6.2, 0.18, 10.5), -1);
    LMK.put(matEmerald,   box(fOjl, 0, 0, 2.85, 6.4, 0.24, 10.8), -1);
    LMK.put(lbGlow,       box(fOjl, 0, 0, 2.74, 5.4, 0.08, 9.6), -1);
    for (const [du, dv] of [[-2.7, -4.6], [2.7, -4.6], [-2.7, 4.6], [2.7, 4.6]]) {
      LMK.put(matDarkSlate, cyl(...fOjl.P(du, dv), 0.30, 2.58, 0.08, 0.08, 6), -1);
    }
    putBench(-548.5, 334.0, Math.PI * 0.5, 0.30, -1);
    putBench(-548.5, 338.0, Math.PI * 0.5, 0.30, -1);
    for (const [tx, tz] of [[-568, 290], [-568, 316], [-568, 340], [-546, 292]]) {
      pushTree(tx, tz, 11, 0.92, 0.80);
      putShrub(tx + 1.2, tz, 1.6, 0.95, 1.6, Math.round(tz), 0.22);
    }
  }

  /* 6D) AIR MANCUR THAMRIN (`-515.3, -330.4`), PATUNG KUDA (`-521.7, -402.6`), BANK INDONESIA SOUTH BOTANICAL PARK (`-582..-526, -80..-42`) & TUGU JAM FLOWERBED (Alex Images 3 & 4!) */
  {
    /* 1) Air Mancur Thamrin Circular Fountain Roundabout (`step_111_shot_2`!):
          Terracotta-red brick-paved roundabout apron, stepped black stone central fountain pedestal,
          dramatic tall central foaming plume + 12 arched concentric water-jet streams + glowing underwater ring lights! */
    const ax = -515.3, az = -330.4;
    LMK.put(matTerraApron, new THREE.RingGeometry(23.2, 26.8, 48).rotateX(-Math.PI * 0.5).translate(ax, 0.16, az), -1);
    LMK.put(matWhiteClean, new THREE.TorusGeometry(23.6, 0.32, 8, 48).rotateX(Math.PI * 0.5).translate(ax, 0.56, az), -1);
    /* Central multi-tier fountain pedestal & dramatic 9.5 m tall foaming plume + 12 arched water jets! */
    LMK.put(matAndesite,  cyl(ax, az, 0.10, 0.95, 4.8, 4.4, 24), -1);
    LMK.put(matDarkSlate, cyl(ax, az, 1.05, 0.72, 2.8, 2.2, 20), -1);
    LMK.put(matFoamWhite, cyl(ax, az, 1.72, 7.80, 1.15, 0.22, 14), -1);
    LMK.put(matFoamWhite, new THREE.TorusGeometry(2.6, 0.42, 8, 20).rotateX(Math.PI * 0.5).translate(ax, 1.75, az), -1);
    LMK.put(lbGlow,       new THREE.TorusGeometry(4.2, 0.18, 6, 28).rotateX(Math.PI * 0.5).translate(ax, 0.92, az), -1);
    for (let ji = 0; ji < 12; ji++) {
      const ja = (ji / 12) * Math.PI * 2;
      const rIn = 3.2, rMid = 9.5, rOut = 15.2;
      const p0 = [ax + Math.cos(ja) * rIn,  1.6, az + Math.sin(ja) * rIn];
      const p1 = [ax + Math.cos(ja) * rMid, 4.4, az + Math.sin(ja) * rMid];
      const p2 = [ax + Math.cos(ja) * rOut, 0.55, az + Math.sin(ja) * rOut];
      LMK.put(matFoamWhite, tubeBetween(p0, p1, 0.16, 6), -1);
      LMK.put(matFoamWhite, tubeBetween(p1, p2, 0.14, 6), -1);
      LMK.put(lbGlow, cyl(ax + Math.cos(ja) * 14.5, az + Math.sin(ja) * 14.5, 0.42, 0.22, 0.18, 0.18, 6), -1);
    }

    /* 2) Patung Kuda Arjuna Wijaya Ceremonial 5 Flagpoles & Floral Rock Cascade Rim (`-521.7, -402.6`, `step_65_shot_2` & `step_111_shot_1`!) */
    for (let fi = -2; fi <= 2; fi++) {
      putFlagpole(-512.2, -402.6 + fi * 4.4, 0.20, 11.5, -1);
    }
    for (let si = 0; si < 12; si++) {
      const sa = (si / 12) * Math.PI * 2;
      putShrub(-521.7 + Math.cos(sa) * 11.2, -402.6 + Math.sin(sa) * 18.2, 1.45, 0.85, 1.45, si, 0.24, si % 2 === 0);
    }

    /* 3) Bank Indonesia South Ceremonial Botanical Park on REAL OSM green lawns `w655649081` & `w655649079` (fills the massive bare green triangle in Alex Image 4!) */
    const Y_BI = 0.48;
    /* East Lawn (`w655649081`, center -575, -112): limestone rotunda fountain + continuous raised promenades */
    const fBiE = frame(-575.0, -112.0, 0);
    LMK.put(matWarmStone, box(fBiE, 0, 0, 0.06, 44.0, 0.42, 4.4), -1);
    LMK.put(matWarmStone, box(fBiE, 0, 0, 0.06, 4.4, 0.42, 52.0), -1);
    LMK.put(matAndesite,  cyl(-575.0, -112.0, 0.06, 0.52, 8.2, 8.0, 24), -1);
    LMK.put(matCream,     cyl(-575.0, -112.0, 0.56, 0.14, 7.0, 7.0, 24), -1);
    LMK.put(matDarkSlate, cyl(-575.0, -112.0, 0.68, 0.52, 3.6, 3.5, 20), -1);
    LMK.put(w1Pool,       cyl(-575.0, -112.0, 1.12, 0.12, 3.2, 3.2, 20), -1);
    LMK.put(matFoamWhite, cyl(-575.0, -112.0, 1.22, 2.25, 0.42, 0.12, 10), -1);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      putShrub(-575.0 + Math.cos(a) * 5.6, -112.0 + Math.sin(a) * 5.6, 1.45, 0.85, 1.45, k, 0.58, k % 2 === 0);
    }
    /* West Lawn (`w655649079`, center -645, -100): diagonal botanical promenade + shaded executive teak pergola + formal benches */
    const fBiW = frame(-645.0, -100.0, 0.18);
    LMK.put(matWarmStone, box(fBiW, 0, 0, 0.06, 56.0, 0.42, 4.0), -1);
    LMK.put(matWarmStone, box(fBiW, 0, 0, 0.06, 4.0, 0.42, 34.0), -1);
    LMK.put(matCream,     box(fBiW, 0, 0, Y_BI, 11.5, 0.18, 7.8), -1);
    LMK.put(matWalnut,    box(fBiW, 0, 0, Y_BI + 3.25, 12.0, 0.24, 8.2), -1);
    LMK.put(lbGlow,       box(fBiW, 0, 0, Y_BI + 3.12, 10.6, 0.10, 6.8), -1);
    for (const [du, dv] of [[-5.0, -3.2], [5.0, -3.2], [-5.0, 3.2], [5.0, 3.2]]) {
      LMK.put(matDarkSlate, cyl(...fBiW.P(du, dv), Y_BI + 0.16, 3.1, 0.14, 0.12, 6), -1);
    }
    putBench(-645.0, -98.0, 0, Y_BI + 0.18, -1);
    putBench(-645.0, -102.0, Math.PI, Y_BI + 0.18, -1);
    putBench(-564.0, -112.0, Math.PI * 0.5, Y_BI + 0.04, -1);
    putBench(-586.0, -112.0, -Math.PI * 0.5, Y_BI + 0.04, -1);
    /* Ceremonial Bank Indonesia Black Wrought-Iron & Gold Spear Fence along East Thamrin & South Kebon Sirih (with clean pedestrian gate at footpath x=-605!) */
    for (let fz = -150; fz <= -84; fz += 5.5) {
      LMK.put(matAndesite,  box(frame(-551.0, fz, 0), 0, 0, PLINTH_EMBED_Y, 0.58, 1.15, 5.4), -1);
      LMK.put(matDarkSlate, box(frame(-551.0, fz, 0), 0, 0, 1.00, 0.12, 1.70, 5.3), -1);
      LMK.put(goldM,        box(frame(-551.0, fz, 0), 0, 0, 2.66, 0.16, 0.16, 5.3), -1);
    }
    for (let fx = -680; fx <= -554; fx += 6.0) {
      if (fx > -612 && fx < -582) continue; // Crisp open pedestrian gateway clearing the N-S park footpath 100%!
      LMK.put(matAndesite,  box(frame(fx, -78.0, 0), 0, 0, PLINTH_EMBED_Y, 5.9, 1.15, 0.58), -1);
      LMK.put(matDarkSlate, box(frame(fx, -78.0, 0), 0, 0, 1.00, 5.8, 1.70, 0.12), -1);
      LMK.put(goldM,        box(frame(fx, -78.0, 0), 0, 0, 2.66, 5.8, 0.16, 0.16), -1);
    }
    /* Symmetrical Royal Palms, Ketapang Kencana & Flowering Bougainvillea Beds across BOTH Bank Indonesia South Lawns! */
    for (const [tx, tz, sp] of [
      [-558, -142, 3], [-558, -124, 3], [-558, -100, 3], [-558, -86, 3],
      [-592, -140, 11], [-592, -90, 13], [-575, -142, 11], [-575, -86, 13],
      [-622, -118, 3], [-622, -84, 3], [-645, -120, 11], [-645, -82, 13],
      [-672, -114, 11], [-672, -84, 3],
    ]) {
      pushTree(tx, tz, sp, 1.04, 0.85);
      putShrub(tx + 2.2, tz, 2.2, 1.20, 2.2, Math.round(tz), 0.30, Math.round(tx) % 3 === 0);
      LMK.put(matDarkSlate, cyl(tx - 1.8, tz, 0.24, 0.90, 0.08, 0.06, 6), -1);
      LMK.put(lbGlow,       cyl(tx - 1.8, tz, 1.10, 0.16, 0.09, 0.09, 6), -1);
    }

    /* 4) Tugu Jam MH Thamrin Authentic Curbed Tropical Heliconia Flowerbed Island (`DX.art.d` -> `[-497.5, -33.5]`, `step_125_shot_3`!) */
    const jamEntry = (DX?.art?.d || []).find((a) => /Tugu Jam/i.test(a[2] || ''));
    const qScale = Qd || 0.5;
    const jx = jamEntry ? jamEntry[0] * qScale : -497.5;
    const jz = jamEntry ? jamEntry[1] * qScale : -33.5;
    LMK.put(matAndesite, cyl(jx, jz, PLINTH_EMBED_Y, 0.72, 3.85, 3.65, 20), -1);
    LMK.put(matEmerald,  cyl(jx, jz, 0.52, 0.16, 3.35, 3.35, 20), -1);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      putShrub(jx + Math.cos(a) * 2.95, jz + Math.sin(a) * 2.95, 1.15, 0.85, 1.15, k, 0.60, k % 2 === 0);
    }
    LMK.put(lbGlow, new THREE.TorusGeometry(2.30, 0.12, 6, 18).rotateX(Math.PI * 0.5).translate(jx, 0.68, jz), -1);

    /* 5) M.H. Thamrin Monument Statue Curbed Floral Rim (`-460.5, -331.5`, East of Air Mancur Thamrin!) */
    const mhtEntry = (DX?.art?.d || []).find((a) => /M\.H\. Thamrin/i.test(a[2] || ''));
    const mx = mhtEntry ? mhtEntry[0] * qScale : -460.5;
    const mz = mhtEntry ? mhtEntry[1] * qScale : -331.5;
    LMK.put(matAndesite, cyl(mx, mz, PLINTH_EMBED_Y, 0.56, 4.4, 4.2, 20), -1);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      putShrub(mx + Math.cos(a) * 3.55, mz + Math.sin(a) * 3.55, 1.15, 0.72, 1.15, k, 0.42, k % 2 === 0);
    }
    LMK.put(lbGlow, new THREE.TorusGeometry(2.45, 0.10, 6, 16).rotateX(Math.PI * 0.5).translate(mx, 0.52, mz), -1);
  }

  /* 6E) KEBON KACANG / JL. K.H. WAHID HASYIM WEST COMMERCIAL COURTYARDS & STREETLIFE (Alex Image 5!) */
  {
    /* Dressed Herringbone Parking Courts & Sidewalk Planters filling ALL muddy empty parcels in Image 5 */
    for (const [cxL, czL, wL, lL] of [
      [-655.0, 325.0, 22.0, 26.0],
      [-652.0, 355.0, 20.0, 20.0],
      [-735.0, 325.0, 24.0, 28.0],
    ]) {
      LMK.put(matHerring,  box(frame(cxL, czL, 0), 0, 0, 0.08, wL, 0.24, lL), -1);
      LMK.put(matAndesite, box(frame(cxL, czL - lL * 0.5, 0), 0, 0, 0.14, wL, 0.24, 0.4), -1);
      const nStalls = lL > 22 ? 5 : 3;
      for (let pi = 0; pi < nStalls; pi++) {
        const pz = czL - (nStalls - 1) * 2.25 + pi * 4.5;
        LMK.put(matWhiteClean, box(frame(cxL - 4.5, pz - 1.5, 0), 0, 0, 0.32, 4.8, 0.02, 0.10), -1);
        if (pi !== 2) putParkedCar(cxL - 4.5, pz, 0, pi + Math.round(Math.abs(cxL)), 0.32, -1);
        if (pi % 2 === 0) putParkedCar(cxL + 5.2, pz, Math.PI, pi + 3, 0.32, -1);
      }
      /* Pos Parkir booth + shade trees + tropical planters */
      LMK.put(matCream,     box(frame(cxL + wL * 0.34, czL + lL * 0.34, 0), 0, 0, 0.32, 2.2, 2.45, 2.2), -1);
      LMK.put(matDarkSlate, box(frame(cxL + wL * 0.34, czL + lL * 0.34, 0), 0, 0, 2.76, 2.8, 0.22, 2.8), -1);
      pushTree(cxL - wL * 0.36, czL + lL * 0.36, 11, 0.90, 0.80);
      pushTree(cxL + wL * 0.36, czL - lL * 0.36, 3,  0.94, 0.80);
      putShrub(cxL - wL * 0.36, czL - lL * 0.36, 1.8, 1.0, 1.8, Math.round(Math.abs(cxL)), 0.32, true);
    }
    /* Jl. K.H. Wahid Hasyim West hotel-strip shade trees, planters & warm bollards (`x:-785..-605, z:380..384`) */
    for (let wx = -780, wi = 0; wx <= -610; wx += 24, wi++) {
      pushTree(wx, 381.5, wi % 2 === 0 ? 11 : 3, 0.92, 0.78);
      putShrub(wx + 4.5, 381.5, 1.8, 0.95, 1.2, wi, 0.22, wi % 3 === 0);
      LMK.put(matDarkSlate, cyl(wx - 3.5, 381.5, 0.18, 0.86, 0.07, 0.06, 6), -1);
      LMK.put(lbGlow,       cyl(wx - 3.5, 381.5, 1.00, 0.14, 0.08, 0.08, 6), -1);
    }
  }
  void hj;
}
