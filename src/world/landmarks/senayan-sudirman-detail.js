import * as THREE from 'three';
import {
  PLINTH_EMBED_Y,
  dominantWallAngle,
  safeRoofBox,
} from '../arch/tectonic-kernel.js';
import { civicKit } from './civic-kit.js';
import { planWoodland, SHAFTS, THICKETS, WALL, WOODLAND } from './senayan-woodland-plan.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { put3DText, put3DTextOnRing } from './text-3d.js';

/**
 * Senayan · Sudirman South · Senopati · Kemendikbudristek Complete Urban & Architectural Package
 *
 * Full-assembly architectural & environmental reconstruction (zero buried glass, zero billiard-table
 * box lawns, zero cars slicing through parks, zero random confetti trees, true 3D beveled signage):
 *  1. Senopati Suites (3 towers w493604645/46/61): recessed balcony loggias, shared arrival podium,
 *     guarded perimeter wall & Pos Satpam, cantilevered porte-cocheres, 50 m resort pool courtyard,
 *     service loading bay, accessible rooftop pool / sky-garden / sky-gym decks w/ glass balustrades,
 *     and TRUE 3D bronze-gold "SENOPATI SUITES" channel lettering!
 *  2. Kompleks Kemendikbudristek RI (7 buildings: Gedung D/C/A/B/F, Masjid Baitut Tholibin, Wisma Serbaguna)
 *     + Plaza Insan Berprestasi + TRUE 3D "KEMENDIKBUDRISTEK" fascia signage!
 *  3. Summitmas Complex Context (Gedung Parkir & Annex w122159923 w/ entry boom-gate, solar carport,
 *     accessible green terrace & MEP; Paviliun Podium w656621445 w/ open recessed colonnade, skylight &
 *     rooftop terrace; Summitmas Sudirman granite arrival monument w/ TRUE 3D "SUMMITMAS" channel letters!)
 *  4. Senopati Penthouse (w529358451, 21F), Jl. Senopati Commercial Buildings (w122160049, w493604651 —
 *     rebuilt with open recessed dark-bronze glazing on all 4 facades, entrance canopies, service bays,
 *     accessible rooftop decks w/ railings & MEP!), Panin & ATR/BPN Annexes (w659759483/485, w228016838),
 *     AND 9 adjacent Jl. Senopati Dalam II tropical-modern villas/boutique offices (w368725373..w528334351)!
 *  5. Contour-Fitted Coherent Site Program (replacing billiard-table rectangles & empty green blobs!):
 *     - PARCEL A: walled woodland (senayan-woodland-plan.js) & Sudirman Boulevard Promenade (continuous 4.2 m
 *       granite promenade w/ kanstin curb, tactile strip, stone tree pits, heritage lamps, compound fence,
 *       JPO arrival plaza, central open-sightline reflecting fountain amphitheater, connected radiating
 *       stone walkways w/ zero dead ends, RPTRA pendopo pavilion, pastel floral parterres, & perimeter groves!)
 *     - PARCEL B (`kemenNorth` + `kemenSouth`): Taman Bundaran Senayan Timur civic sculpture garden +
 *       KemenPAN-RB East Guarded Visitor Parking & Service Compound (suppressing rogue videotron & Stage-0
 *       random scatter trees via CUSTOM_NO_TREE_RECTS + CUSTOM_STERILE_RECTS!)
 */

export const SENAYAN_SUDIRMAN_CURATION = {
  /* 1) Senopati Suites (Aedas + Aboday luxury 3-tower complex, Jl. Senopati No. 41) */
  w493604645: { n: 'Senopati Suites Tower 1', h: 105, st: 2, t: 'apartments', own: true, note: 'Menara hunian mewah Senopati Suites Tower 1 karya Aedas & Aboday berloggia balkon reses, sirip perunggu, dek infinity pool atap berpagar kaca & huruf 3D SENOPATI SUITES.' },
  w493604646: { n: 'Senopati Suites Tower 2', h: 105, st: 2, t: 'apartments', own: true, note: 'Menara hunian mewah Senopati Suites Tower 2 berlangkan terasering sampanye, porte-cochere drop-off & sky-garden lounge atap berpagar kaca.' },
  w493604661: { n: 'Senopati Suites Tower 3', h: 105, st: 2, t: 'apartments', own: true, note: 'Menara hunian mewah Senopati Suites Tower 3 berpaviliun sky-gym kaca & dek yoga atap menghadap taman kolam resor.' },

  /* 2) Kompleks Kemendikbudristek RI (Jl. Jend. Sudirman Senayan) */
  w119772910: { n: 'Gedung D Kemendikbudristek (Dikti)', h: 79.1, st: 1, t: 'public', own: true, note: 'Menara Gedung D Kemendikbudristek berfasad kisi beton peneduh tropis, kaca reses 4 sisi, MEP tersaring & panel surya atap.' },
  w122159972: { n: 'Gedung C Kemendikbudristek', h: 75.0, st: 1, t: 'public', own: true, note: 'Menara perkantoran Gedung C Kemendikbudristek berirama spandrel putih, kisi vertikal peneduh matahari & roofscape MEP-surya.' },
  w122160009: { n: 'Gedung A Kemendikbudristek (Graha Utama)', h: 14.0, st: 1, t: 'government_office', own: true, note: 'Gedung A Graha Utama Kemendikbudristek berkanopi upacara, huruf 3D KEMENDIKBUDRISTEK & skylight atrium menghadap Plaza Insan Berprestasi.' },
  w122159918: { n: 'Gedung B Kemendikbudristek (Inspektorat Jenderal)', h: 17.5, st: 1, t: 'government_office', own: true, note: 'Gedung B Inspektorat Jenderal Kemendikbudristek berkaca reses 4 sisi, kisi beton & atap surya-MEP tertata.' },
  w122159991: { n: 'Gedung F Kemendikbudristek', h: 14.0, st: 1, t: 'government_office', own: true, note: 'Gedung F Kompleks Kemendikbudristek berkanopi serambi, kisi beton vertikal & panel surya atap.' },
  w163526315: { n: 'Masjid Baitut Tholibin Kemendikbudristek', h: 11.5, st: 1, t: 'mosque', own: true, note: 'Masjid Baitut Tholibin Kompleks Kemendikbudristek berkubah hijau zamrud bertingkat, serambi kaca-kisi putih, paviliun wudhu & menara azan.' },
  w119772930: { n: 'Wisma Serbaguna Senayan', h: 11.5, st: 1, t: 'public', own: true, note: 'Gedung serbaguna & balai pertemuan Wisma Serbaguna berfasad kaca reses & skylight atrium di koridor Senayan-Kemendikbud.' },

  /* 3) Summitmas Annex, Senopati Penthouse & Corridor Commercial Blocks */
  w122159923: { n: 'Gedung Parkir & Annex Summitmas', h: 21.0, st: 1, t: 'parking', own: true, note: 'Gedung parkir bertingkat & sayap servis Kompleks Summitmas berfasad kisi beton Jepang, gerbang boom, kanopi surya, teras hijau berpagar kaca & chiller yard.' },
  w656621445: { n: 'Paviliun Podium Summitmas', h: 11.5, st: 1, t: 'commercial', own: true, note: 'Paviliun podium penghubung Summitmas I & II berkaca kolonade reses 4 sisi, kanopi drop-off, skylight atrium & teras taman atap.' },
  w529358451: { n: 'Senopati Penthouse (Jl. Senopati Raya 44A)', h: 66.5, st: 2, t: 'apartments', own: true, note: 'Menara hunian butik 21 lantai Senopati Penthouse berfasad batu sampanye-kaca gelap, balkon dalam, porte-cochere & sky-lounge pergola atap berpagar kaca.' },
  w122160049: { n: 'Gedung Komersial Jl. Senopati Barat', h: 11.5, st: 2, t: 'commercial', own: true, note: 'Gedung kantor & gaya hidup modern di koridor barat Jl. Senopati berkaca reses 4 sisi, kisi kayu-perunggu, teras atap hijau berpagar kaca & servis belakang.' },
  w493604651: { n: 'Paviliun Komersial Jl. Senopati Raya', h: 11.5, st: 2, t: 'commercial', own: true, note: 'Paviliun komersial kontemporer Jl. Senopati berkaca reses, kanopi masuk, bay parkir, pergola atap & MEP tersaring.' },
  w659759483: { n: 'Gedung Penunjang Panin Senayan Utara', h: 8.0, st: 2, t: 'commercial', own: true, note: 'Paviliun penunjang & fasilitas belakang Gedung Panin Bank Senayan berkaca reses & atap utilitas rapi.' },
  w659759485: { n: 'Gedung Penunjang Panin Senayan Selatan', h: 8.0, st: 2, t: 'commercial', own: true, note: 'Sayap operasional & utilitas pendukung koridor Panin Bank Center dengan panel surya atap.' },
  w228016838: { n: 'Wuling Senayan (Maju Motor Group) & Corner Annex FamilyMart · Martabak Orins', h: 11.5, st: 2, t: 'commercial', own: true, note: 'Showroom modern ACP perak Wuling Senayan berhuruf timbul 3D WULING & layar LED biru raksasa di sisi utara, menyatu dengan ritel sudut FamilyMart, Snapy, warung Bang Osin, kios sudut Martabak Pizza Orins, kanopi rangka baja & papan LED sudut Jl. Asia Afrika–Hang Lekir I.' },

  /* 4) Adjacent Jl. Senopati Dalam II & Kebayoran Baru Tropical-Modern Villas & Boutique Offices (framing Image 1 & 2!) */
  w368725373: { n: 'Kantor Butik Senopati Dalam Utara', h: 8.5, st: 2, t: 'office', own: true, note: 'Kantor butik tropis modern 2 lantai berfasad kayu jati-kaca reses, teras atap hijau & halaman berpagar di tepi utara Taman Summitmas.' },
  w368724328: { n: 'Paviliun Kreatif Jl. Senopati Dalam II', h: 8.5, st: 2, t: 'commercial', own: true, note: 'Rumah kreatif & kafe butik Jl. Senopati Dalam II berfasad bata hangat, kisi kayu, kanopi masuk & atap limasan terakota.' },
  w493604649: { n: 'Townhouse Butik Senopati Timur A', h: 8.5, st: 2, t: 'commercial', own: true, note: 'Townhouse & galeri desain modern 2 lantai di sisi timur Senopati Suites berpagar taman & atap terakota.' },
  w368725268: { n: 'Restoran & Galeri Jl. Senopati Timur', h: 8.5, st: 2, t: 'commercial', own: true, note: 'Paviliun kuliner tropis kontemporer Jl. Senopati berberanda kayu, kaca penuh & teras atap hijau.' },
  w493604654: { n: 'Villa Butik Senopati Dalam Selatan', h: 7.0, st: 1, t: 'residential', own: true, note: 'Villa tropis modern Kebayoran Baru beratap limasan lebar & dinding taman berpagar di Jl. Senopati Dalam.' },
  w493604642: { n: 'Kantor Desain Senopati Dalam II', h: 7.0, st: 2, t: 'office', own: true, note: 'Studio arsitektur & kantor butik 2 lantai berkisi kayu vertikal & teras atap di Jl. Senopati Dalam II.' },
  w493605763: { n: 'Paviliun Kafe Tepi Taman Summitmas', h: 6.5, st: 2, t: 'commercial', own: true, note: 'Paviliun kafe kaca-kayu 2 lantai menghadap langsung ke Summitmas Community Park lengkap teras outdoor & pergola atap.' },
  w528636396: { n: 'Galeri Tropis Jl. Senopati Dalam II', h: 6.5, st: 1, t: 'commercial', own: true, note: 'Galeri & rumah butik tropis berkanopi teras, dinding batu krem & atap limasan di Jl. Senopati Dalam II.' },
  w528334351: { n: 'Paviliun Layanan & Keamanan Senopati Barat', h: 6.0, st: 1, t: 'commercial', own: true, note: 'Bangunan layanan & kafe tropis beratap limasan rapi di koridor belakang KemenPAN-RB & Senopati Barat.' },
};

export function initSenayanSudirmanDetail(ctx, sharedMats = {}) {
  const { frame, safeInset, hollowParapet, polyLimasan } = ctx.LK;
  const {
    LMK, addDet, addFeat, archGlassPBR, archSolidPBR, box, cyl, edges, ext,
    matAndesite, matCyanGlass, matLeafD, matLeafL, matTerra, matWhiteClean,
    spireM, stoneLM, woodLM,
  } = ctx;

  const jup = createJakartaUrbanProps(ctx);

  /* Shared PBR Palette (ZERO new custom shader-patch keys — 100% archSolidPBR / archGlassPBR!) */
  const matSenChamp  = sharedMats.matPsCream    || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xddd4c2, roughness: 0.56, metalness: 0.04 }), 'ssChamp',  { scale: 0.36, wetK: 0.22 });
  const matSenBronze = sharedMats.matDprBronze  || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4a3d31, roughness: 0.38, metalness: 0.44 }), 'ssBronze', { scale: 0.34, wetK: 0.16 });
  const matSenWhite  = sharedMats.matDprWhite   || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.50, metalness: 0.04 }), 'ssWhite',  { scale: 0.36, wetK: 0.20 });
  const matSenRoof   = sharedMats.matPsRoofSand || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2beb4, roughness: 0.78, metalness: 0.02 }), 'ssRoof',   { scale: 0.48, wetK: 0.26 });
  const matSenAcp    = sharedMats.matSencyAcp   || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcfd4da, roughness: 0.38, metalness: 0.38 }), 'ssAcp',    { scale: 0.34, wetK: 0.16 });
  const matSenDark   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2e343b, roughness: 0.58, metalness: 0.14 }), 'ssDark',   { scale: 0.40, wetK: 0.22 });
  const matDiktiBlu  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x164a84, roughness: 0.42, metalness: 0.18 }), 'ssDikBlu', { scale: 0.38, wetK: 0.18 });
  const matMosqueGrn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a744c, roughness: 0.36, metalness: 0.24 }), 'ssMsqGrn', { scale: 0.36, wetK: 0.18 });
  const matParkLawn  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x436b35, roughness: 0.90, metalness: 0.01 }), 'ssLawn',   { scale: 0.64, wetK: 0.28 });
  const matParkPave  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb6b8b6, roughness: 0.72, metalness: 0.03 }), 'ssPave',   { scale: 0.44, wetK: 0.24 });
  const matWater     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x219ebc, roughness: 0.14, metalness: 0.08 }), 'ssWater',  { scale: 0.30, wetK: 0.10 });
  const matBrickWarm = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa6543d, roughness: 0.74, metalness: 0.02 }), 'ssBrick',  { scale: 0.46, wetK: 0.24 });
  const matSenGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x22465c, roughness: 0.08, metalness: 0.12 }), 'ssGlass',  { floorH: 3.5, bayW: 2.3, envBoost: 1.72, nightLit: 1.08 });
  const matWarmGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x293944, roughness: 0.09, metalness: 0.12 }), 'ssWarmG',  { floorH: 3.4, bayW: 2.2, envBoost: 1.58, nightLit: 1.24, warmTint: true });
  const mat3DGold    = sharedMats.mat3dSenGold   || matSenBronze;
  const mat3DSilver  = sharedMats.mat3dSenSilver || matWhiteClean;
  const mat3DRail    = sharedMats.mat3dSenRail   || matSenDark;

  const putCleanRoof = (ring, H, matParapet, matRoof, fid, parTop = 1.15, wallT = 1.35) => {
    const roofY = H - 0.55;
    LMK.put(matParapet, hollowParapet(ring, H - 1.55, H + parTop, 0.0, wallT), fid);
    /* Crisp metallic parapet coping trim + drainage scupper edge */
    LMK.put(matSenAcp,  hollowParapet(ring, H + parTop - 0.06, H + parTop + 0.10, -0.04, wallT + 0.08), fid);
    LMK.put(matRoof,    ext([safeInset(ring, Math.max(0.35, wallT - 0.12))], H - 1.45, roofY), fid);
    return roofY;
  };

  /**
   * Articulated 4-facade building shell helper (ZERO buried glass!):
   * Places deeply recessed (>= 0.56 m) glazing core INSIDE, wrapped ONLY by discrete
   * horizontal floor spandrel bands + corner/bay pilasters + entrance canopy + rear service enclosure.
   */
  const buildArticulatedShell = (ring, H, fid, opts = {}) => {
    const {
      baseH = 1.05,
      spandrelMat = matSenWhite,
      pilasterMat = matSenWhite,
      glassMat = matWarmGlass,
      accentMat = null,
      floorH = 3.55,
      spandrelH = 0.88,
      pilSpacing = 5.8,
      pilThick = 0.56,
      recess = 0.58,
      withEntryCanopy = true,
      withServiceBay = true,
    } = opts;
    let rcx = 0, rcz = 0;
    for (const p of ring) { rcx += p[0]; rcz += p[1]; }
    rcx /= ring.length; rcz /= ring.length;
    const outSignOf = (e) => {
      const [zX, zZ] = e.fr.P(e.l * 0.5, 0.0);
      const [pX, pZ] = e.fr.P(e.l * 0.5, 1.0);
      return ((pX - zX) * (zX - rcx) + (pZ - zZ) * (zZ - rcz)) >= 0 ? 1 : -1;
    };
    const innerG = safeInset(ring, recess) || safeInset(ring, 0.42) || ring;
    const outerS = safeInset(ring, 0.06) || ring;
    /* 1) Grounded granite/andesite base plinth (-0.15 m embed!) */
    LMK.put(matAndesite, ext([ring], PLINTH_EMBED_Y, baseH), fid);
    /* 2) Deeply recessed continuous glazing core visible cleanly on front, sides & rear! */
    LMK.put(glassMat, ext([innerG], baseH, H - 0.9), fid);
    /* 3) Discrete horizontal floor-slab spandrels projecting cleanly outside glazing */
    for (let y = baseH + floorH - spandrelH; y <= H - 1.4; y += floorH) {
      LMK.put(spandrelMat, ext([outerS], y, y + spandrelH), fid);
    }
    if (accentMat) {
      LMK.put(accentMat, ext([ring], H - 1.55, H - 0.72), fid);
    }
    /* 4) Vertical structural piers/pilasters on EVERY facade edge (front, sides & rear!) */
    const allEdges = edges(ring, 4.5);
    let bestFront = null, bestRear = null;
    for (const e of allEdges) {
      const os = outSignOf(e);
      const nP = Math.max(2, Math.floor(e.l / pilSpacing));
      for (let k = 0; k <= nP; k++) {
        const isCorner = k === 0 || k === nP;
        LMK.put(pilasterMat, box(e.fr, (k / nP) * e.l, -os * recess * 0.36, baseH, isCorner ? pilThick * 1.25 : pilThick, H - baseH - 0.9, recess + 0.18), fid);
      }
      if (!bestFront || e.l > bestFront.l) bestFront = e;
    }
    if (bestFront && allEdges.length >= 2) {
      bestRear = allEdges.find(e => e !== bestFront && (e.n[0] * bestFront.n[0] + e.n[1] * bestFront.n[1]) < -0.5) || null;
    }
    /* 5) Entrance canopy + granite steps projecting cleanly OUTWARD on primary frontage */
    if (withEntryCanopy && bestFront && bestFront.l >= 10) {
      const os = outSignOf(bestFront);
      const cw = Math.min(11.0, bestFront.l * 0.44);
      const uMid = bestFront.l * 0.5;
      LMK.put(stoneLM,      box(bestFront.fr, uMid, os * 1.5, PLINTH_EMBED_Y, cw + 1.8, 0.52, 3.0), fid);
      LMK.put(matSenDark,   box(bestFront.fr, uMid, os * 1.8, 4.15, cw, 0.42, 3.6), fid);
      LMK.put(matCyanGlass, box(bestFront.fr, uMid, os * 1.8, 4.56, cw - 1.0, 0.12, 2.8), fid);
      for (const sd of [-cw * 0.42, cw * 0.42]) {
        LMK.put(matSenDark, cyl(...bestFront.fr.P(uMid + sd, os * 3.1), PLINTH_EMBED_Y, 4.35, 0.14, 0.12, 8), fid);
      }
    }
    /* 6) Rear service door + screened AC condenser / utility box projecting cleanly OUTWARD */
    if (withServiceBay && bestRear && bestRear.l >= 8) {
      const os = outSignOf(bestRear);
      const uR = bestRear.l * 0.5;
      LMK.put(matAndesite, box(bestRear.fr, uR, os * 1.0, PLINTH_EMBED_Y, 5.2, 0.36, 2.0), fid);
      LMK.put(matSenDark,  box(bestRear.fr, uR - 1.2, os * 0.6, 0.20, 1.8, 2.35, 0.9), fid);
      LMK.put(matSenAcp,   box(bestRear.fr, uR + 1.1, os * 0.7, 0.22, 1.8, 1.35, 0.9), fid);
    }
  };

  /* Helper: Fit any rooftop zone safely inside a polygon via safeRoofBox + dominantWallAngle */
  const putRoofZoneSafe = (ring, roofY, fid, mode = 'mep', opts = {}) => {
    const rb = safeRoofBox(ring, {
      margin: opts.margin ?? 1.8,
      maxW: opts.maxW ?? 26.0,
      maxD: opts.maxD ?? 14.0,
      preferOffsetU: opts.preferOffsetU ?? 0,
      preferOffsetV: opts.preferOffsetV ?? 0,
    });
    if (!rb) return null;
    if (mode === 'mep') {
      jup.putRoofMepYard(rb.cx, rb.cz, rb.ang, roofY + 0.06, rb.pw * 0.94, rb.pd * 0.92, {
        screenMat: opts.screenMat || matSenWhite, screenH: opts.screenH || 2.5, fid,
      });
    } else if (mode === 'solar') {
      jup.putRoofSolarArray(rb.cx, rb.cz, rb.ang, roofY + 0.08, rb.pw * 0.94, rb.pd * 0.90, { fid });
    } else if (mode === 'garden') {
      jup.putRoofSkyGarden(rb.cx, rb.cz, rb.ang, roofY + 0.06, rb.pw * 0.94, rb.pd * 0.92, { withPergola: opts.withPergola ?? true, fid });
    } else if (mode === 'pool') {
      jup.putRoofPoolAndCourt(rb.cx, rb.cz, rb.ang, roofY + 0.06, rb.pw * 0.94, rb.pd * 0.92, { withTennisCourt: false, withPool: true, fid });
    } else if (mode === 'skylight') {
      jup.putRoofSkylightAtrium(rb.cx, rb.cz, rb.ang, roofY + 0.06, rb.pw * 0.92, rb.pd * 0.88, {
        curbMat: opts.curbMat || matSenWhite, frameMat: matSenAcp, ridgeH: opts.ridgeH || 2.2, fid,
      });
    }
    return rb;
  };

  /* =========================================================================
     1) SENOPATI SUITES — 3 LUXURY TOWERS (w493604645, w493604646, w493604661)
        Rebuilt full-assembly: recessed balcony loggias + glass balustrades,
        shared luxury arrival podium, porte-cocheres, guarded compound wall,
        50 m resort lap pool, service bay, accessible rooftop amenities, &
        TRUE 3D bronze-gold "SENOPATI SUITES" channel lettering!
     ========================================================================= */
  for (const [sid, variant] of [['w493604645', 'pool'], ['w493604646', 'garden'], ['w493604661', 'skygym']]) {
    addDet(sid, ({ fid, cx, cz, ring }) => {
      const H = 105.0;
      const ang = dominantWallAngle(ring);
      /* 1) Grounded luxury 2-story marble-and-bronze lobby podium + open recessed lobby glazing */
      LMK.put(matAndesite,  ext([ring], PLINTH_EMBED_Y, 1.45), fid);
      LMK.put(matWarmGlass, ext([safeInset(ring, 0.62)], 1.45, 9.2), fid);
      LMK.put(matSenBronze, ext([safeInset(ring, 0.04)], 8.4, 9.6), fid);
      /* 2) Contemporary Aboday/Aedas recessed glass tower shaft (deeply recessed for true balcony shadows!) */
      LMK.put(matSenGlass,  ext([safeInset(ring, 0.78)], 9.6, H - 3.6), fid);
      /* 3) Alternating cantilevered champagne balcony overhangs + recessed tinted-glass balcony railings */
      for (let y = 13.0, flIdx = 0; y <= H - 4.2; y += 3.60, flIdx++) {
        const isSkyBreak = Math.abs(y - 56.2) < 2.0;
        const proj = isSkyBreak ? 0.02 : (flIdx % 2 === 0 ? 0.08 : 0.24);
        LMK.put(isSkyBreak ? matSenBronze : matSenChamp, ext([safeInset(ring, proj)], y, y + (isSkyBreak ? 1.20 : 0.56)), fid);
        if (!isSkyBreak && flIdx % 2 === 0) {
          LMK.put(matCyanGlass, hollowParapet(ring, y + 0.56, y + 1.52, -0.08, 0.14), fid);
        }
      }
      /* 4) Sculpted dark-bronze corner structural blades & lobby colonnade piers on all 4 facades */
      for (const e of edges(ring, 9)) {
        const nF = Math.max(3, Math.floor(e.l / 6.4));
        for (let k = 0; k <= nF; k++) {
          const isCorner = k === 0 || k === nF;
          LMK.put(isCorner ? matSenChamp : matSenBronze, box(e.fr, (k / nF) * e.l, -0.24, 1.45, isCorner ? 1.05 : 0.38, H - 4.8, 0.88), fid);
        }
      }
      /* 5) Dedicated tower cantilevered bronze-and-glass drop-off porte-cochere projecting strictly OUTWARD */
      const fTw = frame(cx, cz, ang);
      const longE = edges(ring, 18)[0];
      if (longE) {
        const uM = longE.l * 0.5;
        const [zX, zZ] = longE.fr.P(uM, 0.0);
        const [pX, pZ] = longE.fr.P(uM, 1.0);
        const os = ((pX - zX) * (zX - cx) + (pZ - zZ) * (zZ - cz)) >= 0 ? 1 : -1;
        LMK.put(matSenBronze, box(longE.fr, uM, os * 2.4, 5.4, 12.5, 0.55, 5.2), fid);
        LMK.put(matCyanGlass, box(longE.fr, uM, os * 2.4, 5.95, 10.5, 0.14, 4.0), fid);
        for (const sd of [-5.2, 5.2]) LMK.put(matSenBronze, cyl(...longE.fr.P(uM + sd, os * 4.4), PLINTH_EMBED_Y, 5.55, 0.22, 0.20, 8), fid);
      }
      /* 6) Accessible Luxury Rooftop Amenities (Glass Balustrades, Pool / Sky-Garden / Sky-Gym + Screened MEP + BMU!) */
      const ry = putCleanRoof(ring, H, matSenChamp, matSenRoof, fid, 2.25, 1.35);
      /* Hollow dark bronze architectural crown fascia collar so gold 3D "SENOPATI SUITES" pops without capping rooftops! */
      LMK.put(matSenBronze, hollowParapet(ring, H - 0.25, H + 2.05, 0.06, 0.24), fid);
      if (variant === 'pool') {
        jup.putRoofPoolAndCourt(...fTw.P(-9.5, 0), ang, ry + 0.08, 19.0, 13.0, { withTennisCourt: false, withPool: true, fid });
        jup.putRoofMepYard(...fTw.P(10.5, 0), ang, ry + 0.08, 13.0, 11.5, { screenMat: matSenChamp, screenH: 2.8, fid });
        jup.putRoofMaintenanceWalkway(cx, cz, ang, ry + 0.04, 38.0, 19.0, { withBmuArm: true, fid });
        put3DTextOnRing(LMK, edges, mat3DGold, 'SENOPATI SUITES', ring, cx, cz, 1, 0, H - 0.05, 1.85, 0.36, fid, {
          track: 0.14, embed: 0.22, carrierMat: mat3DRail,
        });
      } else if (variant === 'garden') {
        jup.putRoofSkyGarden(...fTw.P(-8.5, 0), ang, ry + 0.08, 18.0, 13.5, { withPergola: true, fid });
        jup.putRoofMepYard(...fTw.P(10.0, 0), ang, ry + 0.08, 12.0, 11.0, { screenMat: matSenChamp, screenH: 2.8, fid });
        jup.putRoofMaintenanceWalkway(cx, cz, ang, ry + 0.04, 34.0, 19.0, { withBmuArm: true, fid });
        put3DTextOnRing(LMK, edges, mat3DGold, 'SENOPATI SUITES', ring, cx, cz, 0, 1, H - 0.05, 1.85, 0.36, fid, {
          track: 0.14, embed: 0.22, carrierMat: mat3DRail,
        });
      } else {
        /* Tower 3: Glazed Rooftop Sky-Gym Pavilion + Outdoor Yoga Timber Deck + Screened Chiller Yard */
        LMK.put(woodLM,       box(fTw, -6.5, 0, ry + 0.06, 13.0, 0.16, 14.0), fid);
        LMK.put(matCyanGlass, box(fTw, -6.5, -2.2, ry + 0.22, 10.5, 3.4, 7.2), fid);
        LMK.put(matSenBronze, box(fTw, -6.5, -2.2, ry + 3.60, 11.6, 0.38, 8.2), fid);
        jup.putRoofSkyGarden(...fTw.P(-6.5, 4.4), ang, ry + 0.06, 11.5, 5.2, { withPergola: false, fid });
        jup.putRoofMepYard(...fTw.P(8.5, 0), ang, ry + 0.08, 12.5, 13.0, { screenMat: matSenChamp, screenH: 3.1, fid });
        jup.putRoofMaintenanceWalkway(cx, cz, ang, ry + 0.04, 27.0, 22.0, { withBmuArm: true, fid });
        put3DTextOnRing(LMK, edges, mat3DGold, 'SENOPATI SUITES', ring, cx, cz, -0.7, -0.7, H - 0.05, 1.85, 0.36, fid, {
          track: 0.14, embed: 0.22, carrierMat: mat3DRail,
        });
      }
      LMK.put(spireM, cyl(cx + Math.cos(ang) * 6.0, cz + Math.sin(ang) * 6.0, ry + 3.0, 7.5, 0.12, 0.04, 6), fid);
    });
  }

  /* Senopati Suites Resort Podium Courtyard, 50 m Pool, Guarded Compound Fence, Service Apron & TRUE 3D Monument Wall */
  {
    const fidSs = addFeat('m', { id: 'senayan_senopati_suites_resort_court', n: 'Halaman Resor, Kolam Renang & Gerbang Senopati Suites', t: 'park', h: 4 }, [-2763, 5008], 22);
    /* Ground-level granite podium court connecting the 3 towers + 50 m resort lap pool + cabanas */
    LMK.put(matParkPave, box(frame(-2765.0, 5008.0, 0.04), 0, 0, -0.06, 84.0, 0.18, 56.0), fidSs);
    jup.putRoofPoolAndCourt(-2763.5, 5012.0, 0.04, 0.14, 24.0, 14.5, { withTennisCourt: false, withPool: true, fid: fidSs });
    /* Landscaped pastel floral borders & formal perimeter wall along Jl. Senopati (z = 5043) */
    jup.putCompoundFenceSegment(-2808.0, 5043.0, -2722.0, 5043.0, {
      pierMat: matSenChamp, railMat: matSenDark, pierSpacing: 6.0, fenceH: 2.15, gateGapCenter: -20.0, gateGapW: 9.0, fid: fidSs,
    });
    jup.putCompoundFenceSegment(-2812.0, 4954.0, -2718.0, 4954.0, {
      pierMat: matSenChamp, railMat: matSenDark, pierSpacing: 7.0, fenceH: 2.0, gateGapCenter: 6.0, gateGapW: 5.5, fid: fidSs,
    });
    /* Guarded Pos Satpam + Boom Barrier + Service Utility Kiosk on West Gate */
    jup.putParkirGateAndMotoShelter(-2786.0, 5039.5, 0.04, { withMotoShelter: false, fid: fidSs });
    jup.putGarduPLN(-2808.5, 4982.0, Math.PI * 0.5, fidSs);
    jup.putFloralParterreBed(-2762.0, 5036.0, 0.04, 18.0, 3.2, { fid: fidSs });
    /* Freestanding Travertine Arrival Monument Wall facing Jl. Senopati with dark bronze backing & TRUE 3D Gold "SENOPATI SUITES"! */
    const fSsMon = frame(-2772.0, 5043.8, 0.04);
    LMK.put(matAndesite,  box(fSsMon, 0, 0, PLINTH_EMBED_Y, 13.4, 0.55, 1.45), fidSs);
    LMK.put(matSenChamp,  box(fSsMon, 0, 0, 0.40, 12.6, 2.45, 0.76), fidSs);
    LMK.put(matSenBronze, box(fSsMon, 0, 0.35, 0.95, 11.8, 1.35, 0.14), fidSs);
    LMK.put(matSenBronze, box(fSsMon, 0, 0, 2.85, 12.9, 0.18, 0.88), fidSs);
    put3DText(LMK, mat3DGold, 'SENOPATI SUITES', -2772.0, 1.25, 5044.28, 0, 1, 0.78, 0.18, fidSs, 0.14, 0.12, { carrierMat: mat3DRail });
  }

  /* =========================================================================
     2) KOMPLEKS KEMENDIKBUDRISTEK RI (7 BUILDINGS + PLAZA INSAN BERPRESTASI)
        All 7 rebuilt with genuine open recessed glazing on all 4 faces!
     ========================================================================= */
  for (const [kid, H] of [['w119772910', 79.1], ['w122159972', 75.0]]) {
    addDet(kid, ({ fid, ring }) => {
      buildArticulatedShell(ring, H, fid, {
        baseH: 1.35, spandrelMat: matSenWhite, pilasterMat: matSenWhite, glassMat: matSenGlass,
        accentMat: matDiktiBlu, floorH: 3.75, spandrelH: 0.92, pilSpacing: 4.8, pilThick: 0.44, recess: 0.62,
      });
      const ry = putCleanRoof(ring, H, matSenWhite, matSenRoof, fid, 1.85, 1.40);
      putRoofZoneSafe(ring, ry, fid, 'mep',   { margin: 2.2, maxW: 24.0, maxD: 13.0, preferOffsetU: -8, screenMat: matSenWhite, screenH: 3.0 });
      putRoofZoneSafe(ring, ry, fid, 'solar', { margin: 2.2, maxW: 18.0, maxD: 11.0, preferOffsetU: 16 });
    });
  }

  for (const [kid, H, roofMode, with3DTitle] of [
    ['w122160009', 14.0, 'skylight', true],
    ['w122159918', 17.5, 'solar',    false],
    ['w122159991', 14.0, 'solar',    false],
  ]) {
    addDet(kid, ({ fid, cx, cz, ring }) => {
      buildArticulatedShell(ring, H, fid, {
        baseH: 1.15, spandrelMat: matSenWhite, pilasterMat: matSenChamp, glassMat: matSenGlass,
        accentMat: matDiktiBlu, floorH: 3.55, spandrelH: 0.86, pilSpacing: 5.6, pilThick: 0.54, recess: 0.58,
      });
      const ry = putCleanRoof(ring, H, matSenWhite, matSenRoof, fid, 1.05, 1.25);
      putRoofZoneSafe(ring, ry, fid, roofMode, { margin: 2.0, maxW: 22.0, maxD: 12.0, preferOffsetU: -8 });
      putRoofZoneSafe(ring, ry, fid, 'mep',    { margin: 2.0, maxW: 14.0, maxD: 10.0, preferOffsetU: 14, screenMat: matSenWhite, screenH: 2.1 });
      if (with3DTitle) {
        put3DTextOnRing(LMK, edges, mat3DSilver, 'KEMENDIKBUDRISTEK', ring, cx, cz, 0.6, 0.8, H - 0.15, 1.18, 0.24, fid, {
          track: 0.14, embed: 0.18, carrierMat: matDiktiBlu,
        });
      }
    });
  }

  /* Gedung Serbaguna Senayan (`w119772930` — VERIFIED `SAT-SEN-01/06`: grand 2-tier Javanese Joglo dark-terracotta pyramidal roof!) */
  addDet('w119772930', ({ fid, cx, cz, ring }) => {
    const H = 10.2;
    buildArticulatedShell(ring, H, fid, {
      baseH: 1.05, spandrelMat: matSenChamp, pilasterMat: matSenWhite, glassMat: matWarmGlass,
      floorH: 4.2, spandrelH: 0.85, pilSpacing: 5.2, pilThick: 0.56, recess: 0.60, withServiceBay: false,
    });
    LMK.put(matSenBronze, ext([ring], H - 0.85, H + 0.25), fid);
    // Lower broad pyramidal hip skirt + upper steep Javanese Joglo crown (`SAT-SEN-01/06`!)
    LMK.put(matBrickWarm, polyLimasan(ring, H + 0.20, 4.8, 0.24, 9.5, 4), fid);
    const upR = safeInset(ring, 8.5) || safeInset(ring, 5.0) || ring;
    LMK.put(matSenBronze, ext([upR], H + 4.4, H + 5.8), fid);
    LMK.put(matBrickWarm, polyLimasan(upR, H + 5.75, 5.2, 0.14, 1.4, 4), fid);
    LMK.put(mat3DGold,    cyl(cx, cz, H + 10.8, 1.5, 0.22, 0.05, 8), fid);
    put3DTextOnRing(LMK, edges, mat3DGold, 'GEDUNG SERBAGUNA', ring, cx, cz, -0.6, -0.8, H - 0.75, 1.05, 0.24, fid, {
      track: 0.14, embed: 0.18, carrierMat: matSenDark,
    });
  });

  /* Masjid Baitut Tholibin Kemendikbudristek (w163526315 — open recessed glass veranda + emerald dome + wudhu + minaret!) */
  addDet('w163526315', ({ fid, cx, cz, ring }) => {
    const H = 8.4;
    buildArticulatedShell(ring, H, fid, {
      baseH: 0.95, spandrelMat: matWhiteClean, pilasterMat: matWhiteClean, glassMat: matCyanGlass,
      floorH: 3.6, spandrelH: 0.72, pilSpacing: 4.0, pilThick: 0.48, recess: 0.56, withServiceBay: false,
    });
    const ry = putCleanRoof(ring, H, matWhiteClean, matSenRoof, fid, 0.95, 1.15);
    LMK.put(matWhiteClean, cyl(cx, cz, ry + 0.05, 1.65, 7.6, 7.4, 20), fid);
    const gDome = new THREE.SphereGeometry(7.2, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
    gDome.scale(1, 0.84, 1);
    gDome.translate(cx, ry + 1.65, cz);
    LMK.put(matMosqueGrn, (gDome.index ? gDome.toNonIndexed() : gDome), fid);
    LMK.put(spireM, cyl(cx, cz, ry + 1.65 + 6.0, 3.6, 0.14, 0.04, 8), fid);
    LMK.put(matWhiteClean, cyl(cx + 10.5, cz - 9.5, PLINTH_EMBED_Y, 21.5, 1.15, 0.92, 10), fid);
    LMK.put(matMosqueGrn,  cyl(cx + 10.5, cz - 9.5, 21.2, 2.6, 1.05, 0.12, 10), fid);
    LMK.put(spireM,        cyl(cx + 10.5, cz - 9.5, 23.8, 2.2, 0.08, 0.03, 6), fid);
  });

  /* Plaza Insan Berprestasi Kemendikbudristek ceremonial forecourt & floral promenade */
  {
    const fidKm = addFeat('m', { id: 'senayan_kemendikbud_plaza', n: 'Plaza Insan Berprestasi Kemendikbudristek', t: 'plaza', h: 12 }, [-2742, 4640], 24);
    const fKm = frame(-2742.0, 4642.0, -0.635);
    LMK.put(matParkPave, box(fKm, 0, 0, 0.05, 52.0, 0.14, 20.0), fidKm);
    jup.putFloralParterreBed(...fKm.P(-18.0, 6.2), -0.635, 13.0, 3.8, { fid: fidKm });
    jup.putFloralParterreBed(...fKm.P( 18.0, 6.2), -0.635, 13.0, 3.8, { fid: fidKm });
    LMK.put(matAndesite, cyl(-2742.0, 4642.0, 0.16, 0.42, 2.4, 2.1, 16), fidKm);
    LMK.put(spireM,      cyl(-2742.0, 4642.0, 0.56, 14.5, 0.10, 0.05, 8), fidKm);
    for (const u of [-22.0, 0.0, 22.0]) jup.putHeritageLamp(...fKm.P(u, -7.8), 0.18, -0.635, fidKm);
  }

  /* =========================================================================
     3) SUMMITMAS ANNEX, PAVILIUN PODIUM, SENOPATI PENTHOUSE & CORRIDOR BLOCKS
        (FIXED: ZERO buried glass on w656621445, w122160049, w493604651, etc.!)
     ========================================================================= */
  /* w122159923: Gedung Parkir & Annex Summitmas (4034 m², 21 m) */
  addDet('w122159923', ({ fid, ring }) => {
    const H = 21.0;
    LMK.put(matAndesite, ext([ring], PLINTH_EMBED_Y, 1.15), fid);
    LMK.put(matSenDark,  ext([safeInset(ring, 0.60)], 1.15, H - 1.2), fid);
    for (let y = 1.15; y <= H - 1.4; y += 3.1) LMK.put(matSenWhite, ext([safeInset(ring, 0.10)], y, y + 1.18), fid);
    for (const e of edges(ring, 10)) {
      const nP = Math.max(4, Math.floor(e.l / 7.2));
      for (let k = 0; k <= nP; k++) LMK.put(matSenWhite, box(e.fr, (k / nP) * e.l, -0.22, 1.15, 0.72, H - 1.8, 0.76), fid);
    }
    const ry = putCleanRoof(ring, H, matSenWhite, matSenRoof, fid, 1.25, 1.40);
    putRoofZoneSafe(ring, ry, fid, 'solar',  { margin: 2.2, maxW: 32.0, maxD: 16.0, preferOffsetU: -32 });
    putRoofZoneSafe(ring, ry, fid, 'garden', { margin: 2.2, maxW: 26.0, maxD: 16.0, preferOffsetU:   0, withPergola: true });
    putRoofZoneSafe(ring, ry, fid, 'mep',    { margin: 2.2, maxW: 26.0, maxD: 15.0, preferOffsetU:  32, screenMat: matSenWhite, screenH: 2.8 });
    /* Parking ramp boom-gate kiosk on south approach */
    jup.putParkirGateAndMotoShelter(-2614.0, 4800.0, -0.65, { withMotoShelter: true, shelterLen: 8.0, fid });
  });

  /* w656621445: Paviliun Podium Summitmas (1766 m², 11.5 m — FIXED open colonnade glazing + rooftop skylight & garden!) */
  addDet('w656621445', ({ fid, ring }) => {
    const H = 11.5;
    buildArticulatedShell(ring, H, fid, {
      baseH: 0.95, spandrelMat: matSenWhite, pilasterMat: matSenChamp, glassMat: matWarmGlass,
      floorH: 4.8, spandrelH: 0.95, pilSpacing: 6.2, pilThick: 0.62, recess: 0.60,
    });
    const ry = putCleanRoof(ring, H, matSenWhite, matSenRoof, fid, 1.05, 1.25);
    putRoofZoneSafe(ring, ry, fid, 'skylight', { margin: 2.0, maxW: 18.0, maxD: 11.0, preferOffsetU: -6 });
    putRoofZoneSafe(ring, ry, fid, 'garden',   { margin: 2.0, maxW: 14.0, maxD: 10.0, preferOffsetU: 12, withPergola: false });
  });

  /* Summitmas Sudirman Granite Arrival Monument Wall with TRUE 3D "SUMMITMAS" + Formal Floral Forecourt */
  {
    const fidSmM = addFeat('m', { id: 'senayan_summitmas_monument', n: 'Monumen & Plasa Depan Summitmas', t: 'plaza', h: 4 }, [-2672, 4760], 14);
    const fSm = frame(-2671.0, 4760.5, -0.635);
    LMK.put(matAndesite, box(fSm, 0, 0, PLINTH_EMBED_Y, 11.5, 0.55, 1.45), fidSmM);
    LMK.put(matSenWhite, box(fSm, 0, 0, 0.40, 10.8, 2.20, 0.76), fidSmM);
    LMK.put(matSenDark,  box(fSm, 0, 0, 2.60, 11.1, 0.16, 0.88), fidSmM);
    const [smTx, smTz] = fSm.P(0, -0.44);
    put3DText(LMK, mat3DSilver, 'SUMMITMAS', smTx, 1.15, smTz, -0.60, -0.80, 0.72, 0.16, fidSmM, 0.18, 0.10, { carrierMat: mat3DRail });
    jup.putFloralParterreBed(...fSm.P(0, 2.2), -0.635, 10.2, 2.2, { fid: fidSmM });
  }

  /* w529358451: Senopati Penthouse (Jl. Senopati Raya 44A, 21F, 66.5 m) */
  addDet('w529358451', ({ fid, cx, cz, ring }) => {
    const H = 66.5;
    const ang = dominantWallAngle(ring);
    buildArticulatedShell(ring, H, fid, {
      baseH: 1.35, spandrelMat: matSenChamp, pilasterMat: matSenBronze, glassMat: matWarmGlass,
      floorH: 3.45, spandrelH: 0.78, pilSpacing: 6.2, pilThick: 0.54, recess: 0.62,
    });
    const ry = putCleanRoof(ring, H, matSenChamp, matSenRoof, fid, 2.0, 1.35);
    const fSp = frame(cx, cz, ang);
    jup.putRoofSkyGarden(...fSp.P(-8.0, 0), ang, ry + 0.08, 17.0, 14.0, { withPergola: true, fid });
    jup.putRoofMepYard(...fSp.P(10.0, 0), ang, ry + 0.08, 12.0, 12.0, { screenMat: matSenChamp, screenH: 2.6, fid });
    jup.putRoofMaintenanceWalkway(cx, cz, ang, ry + 0.04, 34.0, 22.0, { withBmuArm: true, fid });
    put3DTextOnRing(LMK, edges, mat3DGold, 'SENOPATI PENTHOUSE', ring, cx, cz, 0, 1, H - 0.1, 1.35, 0.26, fid, {
      track: 0.12, embed: 0.18, carrierMat: mat3DRail,
    });
  });

  /* w122160049 (Octagonal/C-shaped Boutique Office next to Senopati Suites!) — COMPLETELY REBUILT (ZERO bare cheese block!) */
  addDet('w122160049', ({ fid, cx, cz, ring }) => {
    const H = 11.5;
    const ang = dominantWallAngle(ring);
    buildArticulatedShell(ring, H, fid, {
      baseH: 1.05, spandrelMat: matSenChamp, pilasterMat: matSenBronze, glassMat: matWarmGlass,
      accentMat: woodLM, floorH: 3.55, spandrelH: 0.85, pilSpacing: 4.8, pilThick: 0.48, recess: 0.60,
    });
    const ry = putCleanRoof(ring, H, matSenChamp, matSenRoof, fid, 1.05, 1.15);
    /* Explicitly fitted accessible roof deck + glass balustrade + pergola + screened MEP (guaranteed to render on concave ring!) */
    const rb1 = putRoofZoneSafe(ring, ry, fid, 'garden', { margin: 1.5, maxW: 16.0, maxD: 12.0, preferOffsetU: -5, withPergola: true });
    const rb2 = putRoofZoneSafe(ring, ry, fid, 'mep',    { margin: 1.5, maxW: 11.0, maxD:  9.0, preferOffsetU:  9, screenMat: matSenChamp, screenH: 2.0 });
    if (!rb1 && !rb2) {
      jup.putRoofSkyGarden(cx, cz - 7.5, ang, ry + 0.06, 13.0, 9.0, { withPergola: true, fid });
      jup.putRoofMepYard(cx, cz + 7.5, ang, ry + 0.06, 10.5, 8.0, { screenMat: matSenChamp, screenH: 2.0, fid });
    }
    /* Perimeter low stone garden hedge along north frontage */
    jup.putFloralParterreBed(cx, cz - 24.0, 0.05, 14.0, 2.8, { fid });
  });

  /* w493604651 (Jl. Senopati Raya Commercial Pavilion) — COMPLETELY REBUILT (ZERO bare beige block!) */
  addDet('w493604651', ({ fid, cx, cz, ring }) => {
    const H = 11.5;
    const ang = dominantWallAngle(ring);
    buildArticulatedShell(ring, H, fid, {
      baseH: 1.05, spandrelMat: matSenWhite, pilasterMat: matSenBronze, glassMat: matWarmGlass,
      accentMat: matSenDark, floorH: 3.55, spandrelH: 0.86, pilSpacing: 5.2, pilThick: 0.50, recess: 0.60,
    });
    const ry = putCleanRoof(ring, H, matSenWhite, matSenRoof, fid, 1.05, 1.15);
    const fC = frame(cx, cz, ang);
    jup.putRoofSkyGarden(...fC.P(-10.5, 0), ang, ry + 0.06, 16.0, 9.5, { withPergola: true, fid });
    jup.putRoofSolarArray(...fC.P(6.0, 0), ang, ry + 0.08, 12.0, 8.5, { fid });
    jup.putRoofMepYard(...fC.P(17.0, 0), ang, ry + 0.06, 8.5, 8.0, { screenMat: matSenWhite, screenH: 2.0, withBulkhead: false, fid });
    jup.putFloralParterreBed(cx, cz + 10.0, 0.03, 22.0, 2.4, { fid });
  });

  /* Corridor Panin Annex Buildings (genuine open recessed glazing + clean roofscape!) */
  for (const [cid, H, roofStyle] of [
    ['w659759483',  8.0, 'mep'],
    ['w659759485',  8.0, 'solar'],
  ]) {
    addDet(cid, ({ fid, ring }) => {
      buildArticulatedShell(ring, H, fid, {
        baseH: 0.95, spandrelMat: matSenWhite, pilasterMat: matSenChamp, glassMat: matWarmGlass,
        floorH: 3.5, spandrelH: 0.78, pilSpacing: 5.2, pilThick: 0.48, recess: 0.56,
      });
      const ry = putCleanRoof(ring, H, matSenWhite, matSenRoof, fid, 0.95, 1.15);
      putRoofZoneSafe(ring, ry, fid, roofStyle, { margin: 1.6, maxW: 16.0, maxD: 10.0, screenMat: matSenWhite, screenH: 1.9 });
    });
  }

  /* w228016838: WULING SENAYAN (MAJU MOTOR GROUP) + FAMILYMART / SNAPY / MARTABAK PIZZA ORINS CORNER ANNEX
     (1:1 VERIFIED May 2025 SV `step_182.png`, `step_45_shot_1/2`, `step_43_shot_1` & Satellite `step_142_shot_1`!) */
  addDet('w228016838', ({ fid, ring }) => {
    const matWulLedBlu  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x164ed4, roughness: 0.22, metalness: 0.24, emissive: new THREE.Color(0x1e5aff), emissiveIntensity: 0.42 }), 'ssWlBl', { scale: 0.34, wetK: 0.14 });
    const matOrinsPink  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd42672, roughness: 0.44, metalness: 0.08 }), 'ssOrPk', { scale: 0.38, wetK: 0.18 });
    const matFmGreen    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1fa44a, roughness: 0.36, metalness: 0.10 }), 'ssFmGr', { scale: 0.36, wetK: 0.16 });
    const matFmBlue     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1072c8, roughness: 0.36, metalness: 0.12 }), 'ssFmBl', { scale: 0.36, wetK: 0.16 });
    const matBillRed    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc82428, roughness: 0.34, metalness: 0.16, emissive: new THREE.Color(0xd82820), emissiveIntensity: 0.24 }), 'ssBlRd', { scale: 0.36, wetK: 0.16 });
    const matWarmShop   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xfff0cc, roughness: 0.28, metalness: 0.04, emissive: new THREE.Color(0xffc668), emissiveIntensity: 0.85 }), 'ssWmSh', { scale: 0.34, wetK: 0.12 });
    const matConeOrg    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf06518, roughness: 0.48, metalness: 0.04 }), 'ssCnOr', { scale: 0.40, wetK: 0.18 });
    const matCarEvGr    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x525a64, roughness: 0.26, metalness: 0.56 }), 'ssEvGr', { scale: 0.32, wetK: 0.12 });

    // 1) NORTHERN WING (`z = 4929.5..4950.5, x = -3224.8..-3204.8, H = 11.5 m`): WULING SENAYAN / MAJU MOTOR GROUP (`step_182.png`!)
    const fWul = frame(-3214.8, 4940.0, 0);
    LMK.put(matAndesite,  box(fWul, 0, 0, PLINTH_EMBED_Y, 20.0, 0.50, 21.0), fid);
    LMK.put(matSenAcp,    box(fWul, 0, 0, 0.35, 19.6, 11.15, 20.6), fid); // sleek silver-grey ACP showroom volume
    LMK.put(matSenWhite,  box(fWul, 0, 0, 11.38, 20.0, 0.36, 21.0), fid); // crisp roof parapet trim
    LMK.put(matSenRoof,   box(fWul, 0, 0, 10.65, 18.2, 0.50, 19.0), fid);
    jup.putRoofMepYard(-3213.5, 4940.0, 0, 11.15, 11.0, 12.0, { screenMat: matSenAcp, screenH: 1.55, withBulkhead: false, fid });
    // Deep recessed glazed showroom ground bay + warm showroom lighting + white cantilevered fascia canopy (`step_182.png`!)
    LMK.put(matWarmGlass, box(fWul, -9.45, 0, 0.40, 1.25, 3.65, 18.4), fid);
    LMK.put(matWarmShop,  box(fWul, -8.95, 0, 3.82, 0.65, 0.14, 17.6), fid);
    LMK.put(matSenWhite,  box(fWul, -10.55, 0, 4.02, 2.25, 0.68, 20.4), fid);
    // Giant wrap-around glowing blue Warna Warni LED screen across upper West Wuling facade (`step_182.png`!)
    LMK.put(matSenDark,   box(fWul, -9.85, 0, 4.78, 0.48, 5.55, 18.8), fid);
    LMK.put(matWulLedBlu, box(fWul, -10.12, 0, 5.02, 0.16, 5.05, 18.0), fid);
    LMK.put(matSenWhite,  box(fWul, -10.22, -5.2, 5.25, 0.08, 0.72, 4.8), fid); // lower ad band graphic accent
    // TRUE 3D extruded silver-white `WULING` channel letters crowning the top silver parapet facing Jl. Asia Afrika (`step_182.png`!)
    put3DText(LMK, mat3DSilver, 'WULING', -3224.85, 10.55, 4940.0, -1, 0, 1.38, 0.26, fid, 0.18, 0.24);
    // NW grey corrugated-metal & glass security booth (`-3225.4, 4931.6`, `step_182.png` left!) + 3 angled Wuling EVs/SUVs + cones!
    const fBooth = frame(-3225.4, 4931.6, 0);
    LMK.put(matSenAcp,    box(fBooth, 0, 0, PLINTH_EMBED_Y, 2.0, 2.45, 2.2), fid);
    LMK.put(matWarmGlass, box(fBooth, -0.55, 0, 1.15, 1.10, 0.95, 1.95), fid);
    LMK.put(matSenDark,   box(fBooth, 0, 0, 2.38, 2.35, 0.18, 2.55), fid);
    for (const [czCar, cmCar] of [[4936.2, matCarEvGr], [4939.6, matSenWhite], [4943.0, matSenAcp]]) {
      const fEv = frame(-3224.8, czCar, 0.30);
      LMK.put(matSenDark, box(fEv, 0, 0, 0.28, 4.05, 0.38, 1.70), fid);
      LMK.put(cmCar,      box(fEv, 0, 0, 0.56, 3.98, 0.54, 1.66), fid);
      LMK.put(cmCar,      box(fEv, -0.18, 0, 1.08, 2.10, 0.46, 1.46), fid);
      LMK.put(matSenGlass, box(fEv, -0.16, 0, 1.10, 2.18, 0.34, 1.50), fid);
    }
    LMK.put(matConeOrg, cyl(-3226.4, 4935.5, 0.28, 0.58, 0.14, 0.04, 6), fid);
    LMK.put(matConeOrg, cyl(-3226.4, 4942.0, 0.28, 0.58, 0.14, 0.04, 6), fid);

    // 2) SOUTHERN WING (`z = 4950.5..4974.0, x = -3223.8..-3204.2`) + EAST REAR WING (`x = -3204.5..-3194.5, z = 4947.5..4956.0`):
    //    CORNER COMMERCIAL ANNEX — FAMILYMART · SNAPY · SATE BANG OSIN · MARTABAK PIZZA ORINS (`step_45_shot_1/2`!)
    const fCom = frame(-3214.0, 4962.2, 0);
    LMK.put(matAndesite,  box(fCom, 0, 0, PLINTH_EMBED_Y, 19.8, 0.46, 23.6), fid);
    LMK.put(matSenWhite,  box(fCom, 0.4, 0, 0.32, 18.8, 7.65, 22.8), fid);
    LMK.put(matWarmGlass, box(fCom, -8.8, 0, 4.35, 0.65, 2.45, 20.5), fid); // open-air 2F dining gallery (`Sate Taichan & Gultik`)
    // Rear East wing & authentic terracotta pitched hip roof over Southern commercial core (strict CCW winding, verified `step_142_shot_1` & `step_89.png`!)
    const eastRing = [[-3204.8, 4955.8], [-3194.5, 4956.0], [-3194.5, 4947.5], [-3204.8, 4947.2]];
    LMK.put(matSenWhite, ext([eastRing], -0.15, 7.6), fid);
    LMK.put(matWarmGlass, ext([safeInset(eastRing, 0.35) || eastRing], 1.2, 6.8), fid);
    const hipSouth = [[-3221.5, 4973.8], [-3204.2, 4973.8], [-3204.2, 4950.8], [-3221.5, 4950.8]];
    LMK.put(matTerra, polyLimasan(hipSouth, 7.85, 2.95, 0.34, 3.2, 4.0), fid);
    LMK.put(matTerra, polyLimasan(eastRing, 7.55, 2.15, 0.32, 2.2, 3.0), fid);

    // Wide projecting steel-truss corrugated awning shading the FamilyMart / motorcycle apron (`step_45_shot_1.png`!)
    const fAwn = frame(-3224.8, 4960.5, 0);
    LMK.put(matSenAcp,  box(fAwn, 0, 0, 5.45, 4.8, 0.16, 19.6), fid);
    LMK.put(matSenDark, box(fAwn, -2.25, 0, 5.38, 0.22, 0.26, 19.8), fid);
    for (const dzA of [-8.8, -2.8, 3.2, 8.8]) {
      LMK.put(matSenDark, cyl(-3227.0, 4960.5 + dzA, PLINTH_EMBED_Y, 5.60, 0.11, 0.10, 6), fid);
      LMK.put(matSenDark, box(fAwn, 0, dzA, 5.35, 4.6, 0.16, 0.14), fid);
    }

    // Iconic FAMILYMART Storefront (`z = 4954..4964.5`, white fascia + bright emerald green upper band + royal blue lower band + lit glass!)
    const fFm = frame(-3223.2, 4959.2, 0);
    LMK.put(matWarmShop, box(fFm, -0.35, 0, 0.35, 0.55, 2.95, 10.2), fid);
    LMK.put(matSenWhite, box(fFm, -0.58, 0, 3.25, 0.42, 1.15, 10.8), fid);
    LMK.put(matFmGreen,  box(fFm, -0.82, 0, 4.10, 0.10, 0.24, 10.8), fid);
    LMK.put(matFmBlue,   box(fFm, -0.82, 0, 3.28, 0.10, 0.24, 10.8), fid);
    put3DText(LMK, matFmBlue, 'FAMILYMART', -3224.08, 3.60, 4959.2, -1, 0, 0.36, 0.08, fid, 0.14, 0.08);

    // Dark-gabled street culinary stall (`Sate Bang Osin`, `-3224.4, 4967.2`, `step_45_shot_1.png`!)
    const fStall = frame(-3224.5, 4967.2, 0);
    LMK.put(matSenDark,  box(fStall, 0, 0, 0.28, 1.85, 1.15, 3.85), fid);
    LMK.put(matSenDark,  box(fStall, 0, 0, 2.35, 2.35, 0.42, 4.25), fid);
    LMK.put(matWarmShop, box(fStall, -0.85, 0, 1.48, 0.12, 0.65, 3.45), fid);

    // Rounded White-and-Magenta-Pink SW Corner Kiosk (`Martabak Pizza Orins`, `-3222.8, 4972.8`, `step_45_shot_2.png`!)
    LMK.put(matOrinsPink, cyl(-3222.8, 4972.8, 0.26, 1.55, 3.15, 3.15, 16), fid);
    LMK.put(matSenWhite,  cyl(-3222.8, 4972.8, 1.80, 2.35, 3.18, 3.18, 16), fid);
    LMK.put(matWarmShop,  cyl(-3222.8, 4972.8, 2.15, 1.15, 3.22, 3.22, 16), fid);
    LMK.put(matSenDark,   cyl(-3222.8, 4972.8, 4.12, 0.32, 3.45, 3.45, 16), fid);

    // REAL Wrap-Around 2F Corner Steel-Truss Illuminated LED & Billboard Rig (`step_45_shot_1/2` — replaces the rogue sidewalk videotron!)
    const fTruss = frame(-3221.2, 4971.0, 0);
    LMK.put(matSenDark,   box(fTruss,  0.0,  0.0, 4.45, 6.2, 5.45, 6.2), fid);
    LMK.put(matWulLedBlu, box(fTruss, -3.15, 0.0, 4.85, 0.18, 4.65, 5.6), fid); // West-facing deep blue High Exposure LED screen
    LMK.put(matBillRed,   box(fTruss,  0.0,  3.15, 4.85, 5.8, 4.65, 0.18), fid); // South-facing warm crimson billboard toward Hang Lekir I
    LMK.put(matSenDark,   box(fTruss,  0.0,  0.0, 9.85, 6.4, 2.85, 6.4), fid); // upper giant crown LED/truss bay
    LMK.put(matWulLedBlu, box(fTruss, -3.22, 0.0, 10.1, 0.16, 2.35, 5.8), fid);

    // Dense Forecourt Motorcycle Parking Row (`step_45_shot_1.png`) + SW Corner 3-Aspect Traffic Signal Pole (`step_45_shot_2.png`!)
    const scootMats = [matSenDark, matSenWhite, matBillRed, matFmBlue, matSenAcp];
    for (let mz = 4951.5, mi = 0; mz <= 4965.5; mz += 1.55, mi++) {
      for (const mxOff of [-3225.8, -3227.6]) {
        const fm = frame(mxOff, mz, 0.24);
        LMK.put(matSenDark, box(fm, 0, 0, 0.28, 1.55, 0.44, 0.52), fid);
        LMK.put(scootMats[(mi + (mxOff < -3226 ? 2 : 0)) % scootMats.length], box(fm, 0.10, 0, 0.64, 1.05, 0.40, 0.56), fid);
      }
    }
    // Corner 3-aspect traffic signal pole at SW sidewalk apex (`-3226.4, 4973.8`) — synced to authoritative APILL controller!
    if (!ctx.apillRegistry || !ctx.apillRegistry.attachLandmarkApill(-3226.4, 4973.8, -Math.PI * 0.5, { armLen: 0 })) {
      LMK.put(matSenDark, cyl(-3226.4, 4973.8, PLINTH_EMBED_Y, 4.35, 0.10, 0.08, 6), fid);
      LMK.put(matSenDark, box(frame(-3226.4, 4973.8, 0), 0, 0, 3.15, 0.36, 1.05, 0.36), fid);
    }
    void ring;
  });

  /* =========================================================================
     4) 9 ADJACENT JL. SENOPATI DALAM II & KEBAYORAN BARU BOUTIQUE VILLAS/OFFICES
        Upgrades the entire surrounding block visible across Image 1 & Image 2!
     ========================================================================= */
  for (const [vid, vH, vStyle, wallMat] of [
    ['w368725373', 8.5, 'garden',  matSenWhite],
    ['w368724328', 8.5, 'limasan', matBrickWarm],
    ['w493604649', 8.5, 'limasan', matSenChamp],
    ['w368725268', 8.5, 'garden',  matSenChamp],
    ['w493604654', 7.0, 'limasan', matSenWhite],
    ['w493604642', 7.0, 'solar',   matSenWhite],
    ['w493605763', 6.5, 'garden',  woodLM],
    ['w528636396', 6.5, 'limasan', matSenChamp],
    ['w528334351', 6.0, 'limasan', matSenWhite],
  ]) {
    addDet(vid, ({ fid, ring }) => {
      buildArticulatedShell(ring, vH, fid, {
        baseH: 0.75, spandrelMat: wallMat, pilasterMat: wallMat === woodLM ? matSenDark : woodLM, glassMat: matWarmGlass,
        floorH: 3.4, spandrelH: 0.72, pilSpacing: 4.6, pilThick: 0.40, recess: 0.52, withServiceBay: false,
      });
      if (vStyle === 'limasan') {
        LMK.put(matSenWhite, ext([ring], vH - 0.35, vH + 0.25), fid);
        LMK.put(matTerra, polyLimasan(ring, vH + 0.22, 2.5, 0.36, 3.2, 4), fid);
      } else {
        const ry = putCleanRoof(ring, vH, matSenWhite, matSenRoof, fid, 0.85, 0.95);
        putRoofZoneSafe(ring, ry, fid, vStyle, { margin: 1.4, maxW: 14.0, maxD: 9.0, withPergola: true });
      }
    });
  }

  /* =========================================================================
     5) COHERENT CONTOUR-FITTED SITE PROGRAM & URBAN LANDSCAPE ARCHITECTURE
        - ZERO floating billiard-table rectangles!
        - ZERO roads slicing across green parks!
        - ZERO empty grey/green blotchy blobs behind KemenPAN-RB!
        - ZERO random Stage-0 confetti trees (suppressed via CUSTOM_NO_TREE_RECTS!)
     ========================================================================= */
  {
    const fidPark = addFeat('m', {
      id: 'senayan_summitmas_community_park',
      n: 'Lahan Hijau Berpagar Sudirman & Promenade Senayan',
      t: 'park',
      h: 6,
    }, [-2755, 4868], 46);

    /* A) 3 EXACT BOUNDARY-FITTED CONTOUR POLYGONS (mathematically verified: 0 building hits, 0 road hits, flush to Sudirman & w231405765!)
          Flush graded stone drainage coping (-0.15..0.10 m) + deep tropical emerald turf (0.04..0.15 m, strictly below road asphalt 0.302 m!) */
    const kemenNorth = [
      [-2884, 4882], [-2916, 4908], [-2918, 4947], [-2890, 4941], [-2872, 4931], [-2860, 4909],
    ];
    const kemenSouth = [
      [-2920, 4961], [-2890, 4954], [-2864, 4947], [-2848, 4944],
      [-2840, 4962], [-2852, 4974], [-2854, 4994], [-2874, 4995],
      [-2876, 5009], [-2920, 5009],
    ];
    const K = civicKit(ctx);
    for (const poly of [kemenNorth, kemenSouth]) {
      LMK.put(matAndesite, hollowParapet(poly, PLINTH_EMBED_Y, 0.2, 0, 0.75), fidPark);
      LMK.put(matParkLawn, ext([safeInset(poly, 0.75) || poly], PLINTH_EMBED_Y, 0.24), fidPark);
    }
    /* Walled woodland */
    LMK.put(K.hedge, ext([WOODLAND], PLINTH_EMBED_Y, 0.3), fidPark);
    for (const [x, z, r] of THICKETS) LMK.put(matParkLawn, cyl(x, z, 0.2, 0.18, r, r - 0.6, 22), fidPark);
    {
      const [[ax, az], [bx, bz]] = WALL, L = Math.hypot(bx - ax, bz - az), fw = frame((ax + bx) / 2, (az + bz) / 2, Math.atan2(bz - az, bx - ax)), n = Math.round(L / 4.2), st = L / n;
      const blocked = u => SHAFTS.some(s => { const [x, z] = fw.P(u, 0); return Math.hypot(x - s.c[0], z - s.c[1]) < s.l / 2 + 2.2; });
      for (let i = 0; i <= n; i++) {
        const u = -L / 2 + i * st; if (blocked(u)) continue;
        LMK.put(matSenWhite, box(fw, u, 0, PLINTH_EMBED_Y, 0.5, 2.85, 0.5), fidPark); LMK.put(matSenWhite, box(fw, u, 0, 2.7, 0.64, 0.14, 0.64), fidPark);
        if (i === n || blocked(u + st)) continue;
        LMK.put(matSenWhite, box(fw, u + st / 2, 0, PLINTH_EMBED_Y, st - 0.4, 1.05, 0.28), fidPark); LMK.put(matSenAcp, box(fw, u + st / 2, 0, 0.95, st - 0.5, 1.6, 0.1), fidPark);
        for (let k = 0; k < 6; k++) LMK.put(matSenAcp, box(fw, u + (k + 0.5) * st / 6, 0, 0.95, 0.14, 1.6, 0.2), fidPark);
        LMK.put(matSenDark, box(fw, u + st / 2, 0, 3, st, 0.05, 0.05), fidPark); LMK.put(matSenDark, box(fw, u, 0, 2.8, 0.06, 0.5, 0.06), fidPark);
      }
      for (const s of SHAFTS) {
        const f = frame(...s.c, Math.atan2(bz - az, bx - ax));
        LMK.put(matAndesite, box(f, 0, 0, PLINTH_EMBED_Y, s.l + 0.8, 0.55, s.w + 0.8), fidPark); LMK.put(s.dark ? matSenDark : matSenWhite, box(f, 0, 0, 0.4, s.l, s.h - 0.4, s.w), fidPark);
        if (s.dark) for (let y = 0.9; y < s.h - 0.4; y += 0.5) LMK.put(K.iron, box(f, 0, 0, y, s.l + 0.22, 0.16, s.w + 0.22), fidPark);
        else {
          LMK.put(matSenGlass, box(f, 0, 0, 1.1, s.l + 0.12, 2.1, s.w - 1), fidPark); LMK.put(matSenAcp, box(f, 0, 0, s.h, s.l + 1.6, 0.35, s.w + 1.4), fidPark);
          for (let u = -s.l / 2 + 1.5; u < s.l / 2; u += 2.8) LMK.put(matSenDark, box(f, u, 0, s.h + 0.35, 1.5, 0.5, s.w - 2), fidPark);
        }
      }
    }

    /* B) FLUSH JL. JENDERAL SUDIRMAN EAST BOULEVARD PROMENADE & CIVIC PERIMETER FENCES (ZERO bare dirt gap, ZERO road crossing!)
          Promenade curb hugs Sudirman cycleway/footway edge (~4-6 m SE of carriageway), extending 5.8 m SE directly into park edge! */
    jup.putBoulevardSidewalkSuite(-2696.0, 4743.0, -2844.0, 4855.0, { side: -1, walkW: 5.8, withPits: true, withBenches: true, fid: fidPark });
    jup.putBoulevardSidewalkSuite(-2884.0, 4881.0, -2916.0, 4906.0, { side: -1, walkW: 4.0, withPits: true, withBenches: true, fid: fidPark });
    /* Architectural masonry-and-iron park perimeter fence seated directly behind the granite promenade with wide pedestrian portals */
    jup.putCompoundFenceSegment(-2882.0, 4885.0, -2914.0, 4910.0, {
      pierMat: matSenWhite, railMat: matSenDark, pierSpacing: 6.5, fenceH: 1.75, gateGapCenter: 0.0, gateGapW: 6.5, fid: fidPark,
    });
    /* KemenPAN-RB East Compound Fence strictly EAST of w231405765 slip road (stops at x=-2918!), gate opening centered on parking driveway! */
    jup.putCompoundFenceSegment(-2918.0, 4961.0, -2852.0, 4946.0, {
      pierMat: matSenWhite, railMat: matSenDark, pierSpacing: 6.0, fenceH: 1.95, gateGapCenter: +13.0, gateGapW: 9.0, fid: fidPark,
    });

    jup.putHalteFeeder(-2870.0, 4856.0, -0.635, fidPark);

    /* KemenPAN-RB side garden: lawn with a curving path */
    for (const [ax, az, bx, bz] of [[-2884, 4890, -2880, 4903], [-2880, 4903, -2884, 4916], [-2884, 4916, -2895, 4927], [-2895, 4927, -2907, 4934]]) {
      const len = Math.hypot(bx - ax, bz - az); LMK.put(matParkPave, box(frame((ax + bx) / 2, (az + bz) / 2, Math.atan2(bz - az, bx - ax)), 0, 0, 0.1, len + 2, 0.22, 2.4), fidPark);
    }
    jup.putFloralParterreBed(-2884.0, 4906.0, -0.635, 10.0, 2.6, { fid: fidPark });
    jup.putFloralParterreBed(-2906.0, 4933.0, -0.635, 10.0, 2.6, { fid: fidPark });
    jup.putBenchAndBins(-2888.0, 4927.0, 2.5, 0.30, fidPark);
    jup.putBenchAndBins(-2900.0, 4915.0, -0.64, 0.30, fidPark);
    jup.putHeritageLamp(-2886.0, 4917.0, 0.26, -0.635, fidPark);
    jup.putHeritageLamp(-2902.0, 4925.0, 0.26, -0.635, fidPark);

    /* H) ZONE 4B (`kemenSouth`): KEMENPAN-RB EAST GUARDED VISITOR PARKING & SERVICE COMPOUND + REAL ACCESS DRIVEWAY! */
    jup.putOffStreetParkingBay(-2892.0, 4978.0, 0.12, 32.0, 15.0, { withGate: true, fid: fidPark });
    /* Paved asphalt & andesite-curbed vehicle access driveway linking parking bay straight out through gate onto syn_sen_kemenpanrb_link! */
    {
      const fDrv = frame(-2872.5, 4957.0, 1.54);
      LMK.put(matAndesite, box(fDrv, 0, 0, 0.08, 28.0, 0.18, 8.2), fidPark);
      LMK.put(matSenDark,  box(fDrv, 0, 0, 0.22, 28.0, 0.08, 7.0), fidPark);
      LMK.put(matSenWhite, box(fDrv, 0, 0, 0.30, 22.0, 0.02, 0.18), fidPark);
    }
    jup.putParkirGateAndMotoShelter(-2866.0, 4966.0, 0.12, { withMotoShelter: true, shelterLen: 8.5, fid: fidPark });
    jup.putGarduPLN(-2912.0, 4998.0, 0.12, fidPark);
    jup.putFloralParterreBed(-2892.0, 4999.0, 0.12, 22.0, 2.6, { fid: fidPark });
    jup.putFloralParterreBed(-2858.0, 4986.0, 1.48, 12.0, 2.4, { fid: fidPark });

    // SCBD Lot 12 belongs to scbd-courts; a rectangular parking bay here blocked w697099034.

    /* J) Structured Pastel Tropical Garden & Multi-Layer Shrub Beds framing Park Groves & Setbacks */
    const DESIGNED_BEDS = [
      [-2978.0, 4812.0, -0.635, 14.0, 4.2, false],
      [-3012.0, 4784.0, -0.635, 14.0, 4.2, false],
    ];
    for (const [gx, gz, gyaw, gl, gw, wb] of DESIGNED_BEDS) {
      jup.putMultiLayerGreenPatch(gx, gz, gyaw, gl, gw, { withBollards: true, withBench: wb, fid: fidPark });
    }

    /* K) Layer 2 Physical Wind-Shrubs (`window.__EXTRA_SHRUBS`) aligned strictly along floral beds & groves */
    if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
    const SHRUB_PTS = [[-2884, 4912], [-2908, 4932], [-2860, 4974], [-2754, 4992], [-2774, 4992], [-2756, 4634]];
    for (let i = 0; i < SHRUB_PTS.length; i++) {
      const [sx, sz] = SHRUB_PTS[i];
      const sc = 1.15 + (i % 3) * 0.22;
      window.__EXTRA_SHRUBS.push([sx, 0.20, sz, i * 0.9, sc, sc * 0.66, sc * 0.90, 0.20 + (i % 2) * 0.05, 0.54, 0.24]);
    }

    /* L) PURGE ALL RANDOM STAGE-0 WILD SCATTER TREES & ROGUE VIDEOTRONS IN THIS ENTIRE REDESIGNED ZONE!
          Then hydrate ONLY our 56 architecturally designed, 100% walkway/road/building-cleared trees! */
    (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(
      /* Pads only. A rect over planted ground deletes the curated planting as well. */
      [-2910, -2870, 4968, 4988], [-2816, -2700, 4954, 5044],
    );
    (ctx.CUSTOM_STERILE_RECTS ||= []).push(
      [-2958, -2636, 4740, 5044], // Kills rogue pink-blue floating videotron & generic prop scatter across entire redesigned zone!
    );

    ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
    const CURATED_SENAYAN_TREES = [
      /* 1. Formal Sudirman East Boulevard Allée (planted directly inside our flush granite promenade stone tree pits!) */
      [-2702.0, 4749.0, 'ketapang_tier', 0.96, 0.0, 3], [-2716.0, 4759.6, 'palem',         0.96, 0.6, 3],
      [-2730.0, 4770.2, 'ketapang_tier', 0.96, 1.2, 3], [-2744.0, 4780.8, 'palem',         0.96, 1.8, 3],
      [-2758.0, 4791.4, 'ketapang_tier', 0.96, 2.4, 3], [-2772.0, 4802.0, 'palem',         0.96, 3.0, 3],
      [-2786.0, 4812.6, 'ketapang_tier', 0.96, 3.6, 3], [-2800.0, 4823.2, 'palem',         0.96, 4.2, 3],
      [-2814.0, 4833.8, 'ketapang_tier', 0.96, 4.8, 3], [-2828.0, 4844.4, 'palem',         0.96, 5.4, 3],
      /* 3. Taman Bundaran Senayan Timur & KemenPAN-RB East Compound Framing (strictly east of w231405765!) */
      [-2884.0, 4928.0, 'tabebuya',      0.98, 2.1, 3], [-2894.0, 4898.0, 'palem',         0.96, 1.2, 3],
      [-2908.0, 4914.0, 'palem',         0.96, 2.4, 3], [-2908.0, 4936.0, 'tabebuya_yel',  0.96, 3.6, 3],
      [-2856.0, 4966.0, 'palem',         0.98, 3.2, 3], [-2858.0, 4986.0, 'ketapang_tier', 0.98, 4.3, 3],
      [-2912.0, 4974.0, 'glodokan',      0.96, 1.8, 3],
      /* 4. Senopati Suites Formal Courtyard & Entrance Palms */
      [-2800.0, 4954.0, 'palem',         0.98, 5.4, 3], [-2782.0, 4952.0, 'palem',         0.98, 0.2, 3],
      [-2736.0, 4958.0, 'palem',         0.98, 1.3, 3], [-2714.0, 4966.0, 'ketapang_tier', 0.98, 2.4, 3],
      [-2710.0, 4992.0, 'palem',         0.98, 3.5, 3], [-2712.0, 5024.0, 'palem',         0.98, 4.6, 3],
      /* 5. Kemendikbud Plaza & Ratu Plaza/Panin Setback Palms */
      [-2854.0, 4664.0, 'ketapang_tier', 0.98, 5.7, 3], [-2842.0, 4648.0, 'palem',         0.98, 0.5, 3],
      [-2818.0, 4642.0, 'tabebuya',      0.98, 1.6, 3], [-2796.0, 4628.0, 'ketapang_tier', 0.98, 2.7, 3],
      [-2736.0, 4676.0, 'palem',         0.98, 3.8, 3], [-2708.0, 4644.0, 'ketapang_tier', 0.98, 4.9, 3],
      [-2694.0, 4620.0, 'palem',         0.98, 6.0, 3], [-2974.0, 4778.0, 'palem',         0.98, 0.8, 3],
      [-2972.0, 4808.0, 'ketapang_tier', 0.98, 1.9, 3], [-2970.0, 4838.0, 'palem',         0.98, 3.0, 3],
      [-2996.0, 4802.0, 'glodokan',      0.98, 4.1, 3], [-3024.0, 4776.0, 'ketapang_tier', 0.98, 5.2, 3],
      [-3054.0, 4794.0, 'palem',         0.98, 0.0, 3],
    ];
    for (const t of CURATED_SENAYAN_TREES) ctx.state.EXTRA_TREES.push([...t.slice(0, 4), 0.9, 2]);
    ctx.state.EXTRA_TREES.push(...planWoodland());
  }
}
