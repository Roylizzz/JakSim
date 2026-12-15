import { buildSariTower, buildSariPodium } from './sari-pacific-26.js';
import { buildSundaTower, buildGeha, buildFrenchScreen, buildInstitute } from './sunda-timor.js';
import { buildSarinahPodium, buildSarinahTower } from './sarinah-2026.js';
import { thamrinVerge } from '../streetscape/thamrin-verge.js';
import * as THREE from 'three';
import { buildPlazaBII, buildBawaslu } from './thamrin-plaza-bii.js';
import { mkOfficialLogoMat, mountLogoOnEdge, mountLogoFlushOnRing, pickEdgeFacing } from './official-logos.js';
import { jayaPub, skylineCorner } from './wahid-hasyim.js';
import { mk3DChannelMat, put3DText } from './text-3d.js';
import { buildJayaRear, jayaAnnex } from './jaya-rear.js';
import { buildThamrinJaya } from './thamrin-jaya.js';
import { tubeBetween } from '../arch/tectonic-kernel.js';

/**
 * Curated metadata & real-world heights for Wave 3: Mid-Thamrin Protocol Corridor.
 * Exported and spread into `PETOJO_CURATION` in `osm-buildings.js`.
 */
export const THAMRIN_CORRIDOR_CURATION = {
  w97550317:   { n: 'Sarinah Thamrin · Podium & Skydeck', h: 16.5, st: 3, t: 'commercial', own: true, note: 'Sarinah (1966, revitalisasi 2022): Anjungan Thamrin, fasad anyaman, dan Skydeck lantai 3. Susunan taman dan konten layar ilustratif.' },
  w1514023978: { n: 'Sarinah Thamrin · Menara Utama (1966)', h: 74, st: 3, t: 'commercial', own: true, note: 'Menara Sarinah, Jl. M.H. Thamrin No. 11. Tinggi dan jumlah lantai mengacu pada Pola Gondola. Detail atap servis merupakan perkiraan.' },
  w483591630:  { n: 'Hotel Sari Pacific Jakarta, Autograph Collection · Podium', h: 17.5, st: 3, t: 'hotel', own: true, note: 'Podium Sari Pacific, Jl. M.H. Thamrin No. 6. Kolam sisi timur direpresentasikan dalam status renovasi; posisi perangkat atap perkiraan.' },
  w483591629:  { n: 'Hotel Sari Pacific Jakarta, Autograph Collection (18 Lantai)', h: 72, st: 3, t: 'hotel', own: true, note: 'Hotel Sari Pacific Jakarta, Autograph Collection. Fasad dengan balkon melengkung dan mahkota merah berdasarkan foto Marriott; tinggi hingga inti atap mengikuti estimasi data OSM.' },
  w120691313:  { n: 'Menara Cakrawala (Skyline Building)', h: 63, st: 3, t: 'office', own: true, note: 'Menara Cakrawala / Skyline Building (1974, 18 lantai, Jl. M.H. Thamrin No. 9): 18 lapis sabuk beton putih horizontal kantilever, layar LED raksasa, & ritel Starbucks/Subway.' },
  w658653977:  { n: 'Skyline · Podium Menara Cakrawala', h: 14.2, st: 3, t: 'commercial', own: true, note: 'Podium ritel Skyline di sebelah barat pintu bioskop. Layar sudut merupakan ilustrasi, bukan iklan aktual.' },
  // Existing rear footprints; heights from the atlas. No assumed store identity.
  w481717463: {n:'', h:7, st:2, t:'service', own:true, note:'Bangunan sempit di utara parkir. Detail servis perkiraan.'},
  w481717478: {n:'', h:3.5, st:1, t:'service', own:true, note:'Bangunan rendah di parkir. Sisi utara disesuaikan dengan jalan servis.'},
  ov_8e7e317b21: {n:'', h:10.2, st:3, t:'commercial', own:true, note:'Bangunan utara di belakang Gedung Jaya. Fasad dan atap perkiraan.'},
  ov_905c51f027: {n:'', h:4.2, st:1, t:'service', own:true, note:'Bangunan kecil di tepi pelataran. Fungsi belum terkonfirmasi.'},
  ov_42106e0136: {n:'', h:6.8, st:2, t:'commercial', own:true, note:'Bangunan di sebelah barat parkir. Lokasi setiap penyewa belum terverifikasi.'},
  w481717515: { n: 'Gedung komersial · The Jaya Pub', h: 11.5, st: 3, t: 'commercial', own: true, note: 'The Jaya Pub di belakang Gedung Jaya. Letak pintu dan bentuk lantai atas merupakan perkiraan.' },
  w120691249:  { n: 'Sinarmas Land Plaza · Tower 2 (Plaza BII)', h: 160.3, st: 3, t: 'office', own: true, note: 'Sinarmas Land Plaza Tower 2 (39 lantai, 160,3 m, Jl. M.H. Thamrin No. 51): fasad granit krem-salmon & kaca biru reflektif dengan kanopi lengkung, mahkota bertingkat, dan helipad.' },
  w120691311:  { n: 'Sinarmas Land Plaza · Tower 1 (Bank Sinarmas)', h: 48, st: 3, t: 'office', own: true, note: 'Sinarmas Land Plaza Tower 1 / Bank Sinarmas (12 lantai, Jl. M.H. Thamrin No. 51).' },
  w120691355:  { n: 'Sinarmas Land Plaza · Tower 3', h: 52, st: 3, t: 'office', own: true, note: 'Sinarmas Land Plaza Tower 3 (12 lantai, sayap utara Jl. M.H. Thamrin).' },
  w155111918:  { n: 'Kementerian Koordinator Bidang Kemaritiman & Investasi (Ex-BPPT I)', h: 74, st: 3, t: 'government_office', own: true, note: 'Gedung Kemenko Marves (Jl. M.H. Thamrin No. 8): menara aluminium perak chamfer dengan lambang resmi & tulisan vertikal biru menyala.' },
  w229238440:  { n: 'Kementerian Agama / Haji & Umrah RI (Menara Diagrid Thamrin)', h: 67, st: 3, t: 'government_office', own: true, note: 'Gedung Kementerian Agama / Haji & Umrah RI (Jl. M.H. Thamrin No. 6): fasad eksoskeleton diagrid belah ketupat putih penuh membungkus kaca gelap & lambang resmi Kemenag.' },
  w229238441:  { n: 'Gedung B.J. Habibie · BRIN (Badan Riset & Inovasi Nasional)', h: 84, st: 3, t: 'government_office', own: true, note: 'Gedung B.J. Habibie BRIN (Jl. M.H. Thamrin No. 8, eks BPPT II): menara panel grid komposit putih-perak, menara pendingin silinder atap khas, & logo resmi BRIN.' },
  w262167416:  { n: 'Menara Thamrin', h: 91, st: 3, t: 'office', own: true, note: 'Menara Thamrin (26 lantai, 91 m, Kajima Corp, Jl. M.H. Thamrin Kav. 3): menara perkantoran modernis krem-granit berkisi kaca vertikal rapi.' },
  w120691393:  { n: 'Wisma Mandiri II · Bank Mandiri Thamrin', h: 77, st: 3, t: 'office', own: true, note: 'Wisma Mandiri (Bank Mandiri Jl. M.H. Thamrin No. 5): arsitektur modernis-brutalis cokelat-abu berpilar vertikal kokoh & logo resmi Bank Mandiri.' },
  w120691378:  { n: 'Wisma Mandiri I · Bank Mandiri Thamrin', h: 42, st: 3, t: 'office', own: true, note: 'Wisma Mandiri I (eks Gedung BBD, Jl. M.H. Thamrin No. 5): sayap modernis cokelat-krem berpita jendela gelap.' },
  w155111929:  { n: 'Gedung Jaya Thamrin · McDonald\'s Thamrin Jaya (Perempatan Sarinah)', h: 46, st: 3, t: 'office', own: true, note: 'Gedung Jaya (Jl. M.H. Thamrin No. 12) & flagship 2 lantai McDonald\'s Thamrin Jaya di Perempatan Sarinah: fasad kisi vertikal, teras lantai dua di bawah videotron lengkung, dan Golden Arches menghadap simpang.' },
  w851599142:  { n: 'Lippo Thamrin', h: 57, st: 3, t: 'office', own: true, note: 'Lippo Thamrin (Jl. M.H. Thamrin No. 20): menara butik kaca biru kontemporer bersirip atap miring perak & logo resmi Lippo.' },
  w120691385:  { n: 'Menara Topas Thamrin', h: 56, st: 3, t: 'office', own: true, note: 'Menara Topas (Jl. M.H. Thamrin Kav. 9): fasad granit hangat & kaca biru-perunggu dengan mahkota bertingkat.' },
  w120691255:  { n: 'Plasa Permata Thamrin', h: 69, st: 3, t: 'office', own: true, note: 'Plasa Permata (Jl. M.H. Thamrin Kav. 57): perkantoran bertingkat kaca biru-perak & batu krem dekat Bundaran HI.' },
  w120691287:  { n: 'Badan Pengawas Pemilu RI (Bawaslu RI)', h: 35, st: 3, t: 'government_office', own: true, note: 'Gedung Bawaslu RI (Jl. M.H. Thamrin No. 14, seberang Sarinah): delapan lantai dan penthouse, kisi beton krem, serambi berkolom, dan lambang kotak suara.' },
  /* Halte TransJakarta M.H. Thamrin (w1226072558) dibangun penuh di transjakarta-haltes.js (paviliun 1-lantai + pintu PSD aktif + transfer vestibule JPO + penumpang live!) */
  w380531360:  { n: 'Holiday Inn Express Jakarta Wahid Hasyim', h: 28, st: 3, t: 'hotel', own: true, note: 'Holiday Inn Express Jakarta Wahid Hasyim (Jl. K.H. Wahid Hasyim No. 123, tepat di seberang McDonald\'s Thamrin Jaya).' },
  w658653978:  { n: 'Menara di Jalan Sunda', h: 35, st: 3, t: 'office', own: true, note: 'Menara kaca berpita horizontal di Jl. Sunda, terpisah dari Wisma Geha di Jl. Timor. Nama resmi belum terkonfirmasi.' },
  w122140863:  { n: 'Kedutaan Besar Prancis untuk Indonesia', h: 21.3, st: 3, t: 'embassy', own: true, note: 'Segond-Guyon: selubung aluminium putih berlipat di atas podium batu vulkanis bersama IFI. Tinggi hingga puncak kisi adalah perkiraan.' },
  w481722154:  { n: 'Institut Français d’Indonésie (IFI Thamrin)', h: 12, st: 3, t: 'commercial', own: true, note: 'Sayap budaya IFI di sisi selatan kompleks rancangan Segond-Guyon. Tinggi dan susunan jendela merupakan perkiraan.' },
  w120691326:  { n: 'Kedutaan Besar Jepang untuk Indonesia', h: 28, st: 3, t: 'embassy', own: true, note: 'Kedutaan Besar Jepang (Jl. M.H. Thamrin Kav. 24): paviliun diplomatik modernis putih berkolonade kisi beton dalam & pelataran protokol.' },
  w120691348:  { n: 'Plaza Bank Index Thamrin', h: 49, st: 3, t: 'office', own: true, note: 'Plaza Bank Index (Jl. M.H. Thamrin Kav. 57): menara perkantoran kaca biru-zamrud berdenah-H dengan spandrel perak & mahkota cahaya.' },
  w120691346:  { n: 'Wisma Geha · Jakarta Art Hub', h: 17.5, st: 3, t: 'office', own: true, note: 'Gedung lima lantai di Jl. Timor No. 25. Wadah galeri seni Jakarta Art Hub sejak 2023. Detail eksterior diperkirakan.' },
  w1514023981: { n: 'Polsubsektor Sarinah · Pos Polisi Thamrin', h: 7.5, st: 3, t: 'government_office', own: true, note: 'Pos Polisi Polsubsektor Sarinah di sisi Jl. Sunda / belakang kompleks Sarinah Thamrin.' },
};

/**
 * Wave 3: Photo-Verified Mid-Thamrin Protocol Corridor.
 * Every building carries its real architectural material language and official Wikimedia logo.
 */
export function initThamrinCorridor(ctx) {
  const { frame } = ctx.LK;
  const {
    FT, LMK, REC, ROADS,
    addDet, archGlassPBR, archSolidPBR, box, cyl, edges, ext,
    goldM, hoverable, inRing, matAndesite, matDarkCharc, matLeafL, matWhiteClean,
    obbOf, orient, patch, pts2, rep, stoneLM, w1Champ, w1PO, woodLM,
  } = ctx;

  /* ---- Bespoke Photo-Verified PBR Materials for Mid-Thamrin ---- */
  const matSarCream   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xeae5da, roughness: 0.44, metalness: 0.06 }), 'tcSarCrm', { scale: 0.34, wetK: 0.18 });
  const matSarPureW   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4f3ee, roughness: 0.40, metalness: 0.08 }), 'tcSarWht', { scale: 0.32, wetK: 0.16 });
  const matSariChamp  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe3d7c0, roughness: 0.46, metalness: 0.10 }), 'tcSariCh', { scale: 0.36, wetK: 0.18 });
  const matCakraConc  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdad8d2, roughness: 0.56, metalness: 0.04 }), 'tcCakCon', { scale: 0.38, wetK: 0.22 });
  const matSinarGran  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd4beb0, roughness: 0.48, metalness: 0.08 }), 'tcSinGrn', { scale: 0.36, wetK: 0.20 });
  const matMarvesAlu  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2cad2, roughness: 0.30, metalness: 0.58 }), 'tcMrvAlu', { scale: 0.36, wetK: 0.14 });
  const matBrinWhite  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe3e4e0, roughness: 0.42, metalness: 0.16 }), 'tcBrinW',  { scale: 0.34, wetK: 0.18 });
  const matMandBrut   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8d8174, roughness: 0.62, metalness: 0.06 }), 'tcMndBrt', { scale: 0.38, wetK: 0.24 });
  const matTopasStone = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb99882, roughness: 0.52, metalness: 0.06 }), 'tcTopStn', { scale: 0.36, wetK: 0.20 });
  const matBawasluRed = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb01e24, roughness: 0.40, metalness: 0.12 }), 'tcBawRed', { scale: 0.42, wetK: 0.18 });
  const matDarkRib    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.42, metalness: 0.38 }), 'tcDkRib',  { scale: 0.40, wetK: 0.18 });
  const matJayaBronze = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8e6f5a, roughness: 0.42, metalness: 0.28 }), 'tcJyBrz',  { scale: 0.36, wetK: 0.18 });
  const matMcdWood    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc8954c, roughness: 0.48, metalness: 0.08 }), 'tcMcWd',   { scale: 0.44, wetK: 0.16 });
  const matMcdAlu     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbac3cd, roughness: 0.30, metalness: 0.50 }), 'tcMcAlu',  { scale: 0.38, wetK: 0.14 });
  const matMcdGold    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xffc72c, roughness: 0.28, metalness: 0.14 }), 'tcMcGld',  { scale: 0.45, wetK: 0.12 });
  const matSbxGreen   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x006241, roughness: 0.38, metalness: 0.10 }), 'tcSbxGn',  { scale: 0.42, wetK: 0.16 });
  const matTjBlue     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0058c4, roughness: 0.34, metalness: 0.18 }), 'tcTjBlu',  { scale: 0.42, wetK: 0.16 });
  const matPromGran   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd0cdc5, roughness: 0.62, metalness: 0.04 }), 'tcPrmGr',  { scale: 0.28, wetK: 0.24 });
  const matConeOrg    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xee5514, roughness: 0.44, metalness: 0.06 }), 'tcCnOrg',  { scale: 0.50, wetK: 0.16 });
  const matSariRedRf  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb82422, roughness: 0.46, metalness: 0.12 }), 'tcSarRed', { scale: 0.36, wetK: 0.22 });
  const matBsiTeal    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x00a39d, roughness: 0.32, metalness: 0.26 }), 'tcBsiTl',  { scale: 0.38, wetK: 0.14 });
  const matMcdCrim    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.38, metalness: 0.12 }), 'tcMcCrm',  { scale: 0.38, wetK: 0.16 });
  const matRoofDeck   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x484d54, roughness: 0.78, metalness: 0.06 }), 'tcRfDck',  { scale: 0.34, wetK: 0.26 });
  const matHeliYel    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6b822, roughness: 0.54, metalness: 0.04 }), 'tcHliYl',  { scale: 0.36, wetK: 0.20 });
  const matSolarPv    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x122645, roughness: 0.18, metalness: 0.42 }), 'tcSolPv',  { scale: 0.34, wetK: 0.12 });
  const matOrangeStar = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4981c, roughness: 0.32, metalness: 0.18 }), 'tcOrgSt',  { scale: 0.36, wetK: 0.14 });

  const matThamBlueG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1b4668, roughness: 0.06, metalness: 0.18, ...w1PO }), 'tcBluG', { floorH: 3.7, bayW: 2.1, envBoost: 1.85, nightLit: 1.15 });
  const matThamDarkG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1a2632, roughness: 0.06, metalness: 0.16, ...w1PO }), 'tcDrkG', { floorH: 3.6, bayW: 2.1, envBoost: 1.72, nightLit: 1.25 });
  const matHotelWarmG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2a343d, roughness: 0.07, metalness: 0.14, ...w1PO }), 'tcHotG', { floorH: 3.3, bayW: 2.0, envBoost: 1.65, nightLit: 1.75, warmTint: true });
  const matLippoSkyG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1e6ea8, roughness: 0.05, metalness: 0.22, ...w1PO }), 'tcLipG', { floorH: 3.8, bayW: 2.1, envBoost: 2.02, nightLit: 1.15 });

  // The perforated aluminium sits in front of recessed glass. Resolve a woven
  // diamond cell close up; average its coverage at city scale rather than shimmer.
  const matSarinahAnyaman = patch(new THREE.MeshStandardMaterial({ color: 0xe4be77, roughness: 0.38, metalness: 0.24 }), 'sarinahAnyaman', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vec2((vWPos.x + vWPos.z) / 0.46, vWPos.y / 0.72);
        vec2 weave = vec2(q.x + q.y, q.x - q.y);
        vec2 aa = max(vec2(0.015), fwidth(weave) * 0.45);
        vec2 thread = 1.0 - smoothstep(0.15 - aa, 0.15 + aa, abs(fract(weave) - 0.5));
        float coverage = max(thread.x, thread.y * 0.76);
        float farCell = smoothstep(0.12, 0.5, max(aa.x,aa.y));
        diffuseColor.rgb *= mix(0.18 + 0.99 * coverage, 0.67, farCell); }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.25, 0.19, 0.11) * smoothstep(0.06, 0.65, uNight);`);
  });

  /* Custom Emerald-Teal Reflective Glass behind White Diamond Diagrid Exoskeleton for Kemenag Thamrin Tower (1:1 May 2025 Street View `step_82_shot_1`!) */
  const matDiagridGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x166e64, roughness: 0.06, metalness: 0.18, ...w1PO }), 'kemenagDiagG', { floorH: 3.6, bayW: 2.0, envBoost: 1.92, nightLit: 1.15 });
  const matGoldLed = patch(new THREE.MeshStandardMaterial({ color: 0xffe49a, roughness: 0.20, emissive: 0xffc648, emissiveIntensity: 0.08 }), 'tcGoldLed', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.30, 0.95, 0.35) * (0.04 + 1.35 * uNight);');
  });
  const matCyanLed = patch(new THREE.MeshStandardMaterial({ color: 0x48c6ff, roughness: 0.20, emissive: 0x22a8ff, emissiveIntensity: 0.12 }), 'tcCyanLed', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.28, 0.88, 1.48) * (0.12 + 1.45 * uNight);');
  });

  const addRimLed = (mat, ring, y0, h, fid, thick = 0.40) => {
    for (const e of edges(ring, 3)) {
      LMK.put(mat, box(e.fr, e.l * 0.5, 0, y0, e.l + 0.12, h, thick), fid);
    }
  };

  /* Context-Aware Architectural Fifth-Facade Roofscape Composer (4 real Jakarta roof archetypes — ZERO generic tiny boxes!):
     - 'helipad_exec': Elevated structural steel helipad platform + safety-net collar + H-ring + 4 corner lights + windsock + opposite-wing screened chiller plant & stair core
     - 'solar_gov':    Recessed dark waterproof deck + slatted louvered HVAC chiller yard (3 cooling drums + headers) + angled photovoltaic solar PV collector banks + telecom mast
     - 'modernist_mep':Two-tier louvered mechanical crown + glass skylight clerestory + 3-drum cooling tower battery + maintenance catwalk + BMU crane rail
     - 'sky_terrace':  Accessible teak rooftop terrace + shade pergola + lush green planter borders + screened BOH chiller enclosure */
  const addTowerRooftopMEP = (ring, cx, cz, H, fid, opts = {}) => {
    /* Align rooftop mechanical penthouse strictly to dominant wall edge angle (ZERO PCA obbOf() 45° diagonal drift!) */
    let bestAng = 0, bestLen = 0;
    for (const e of edges(ring, 4)) {
      if (e.l > bestLen) { bestLen = e.l; bestAng = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]); }
    }
    const fr = frame(cx, cz, bestAng);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const pt of ring) {
      const dx = pt[0] - cx, dz = pt[1] - cz;
      const u = dx * fr.u[0] + dz * fr.u[1], v = dx * fr.v[0] + dz * fr.v[1];
      if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const ob = { a: bestAng, L: u1 - u0, W: v1 - v0 };
    const L = Math.max(12, ob.L), W = Math.max(10, ob.W);
    const minS = Math.min(L, W);
    const arch = opts.archetype || (opts.helipad ? 'helipad_exec' : 'modernist_mep');

    /* 1) Recessed dark-slate waterproof membrane deck + subtle raised maintenance walkways */
    LMK.put(matRoofDeck, ext([scaleR_safe(ring, cx, cz, 0.96)], H - 0.12, H + 0.14), fid);
    LMK.put(matMarvesAlu, box(fr, 0, 0, H + 0.14, L * 0.72, 0.06, 1.4), fid);
    LMK.put(matMarvesAlu, box(fr, 0, 0, H + 0.14, 1.4, 0.06, W * 0.68), fid);

    /* 2) Screened Mechanical Penthouse & Louvered Acoustic Chiller Yard (proportional to real roof area!) */
    const pL = Math.min(L * 0.36, 17.5), pW = Math.min(W * 0.44, 13.5), pH = opts.pentH || 3.6;
    const pu = opts.pu ?? -L * 0.20, pv = opts.pv ?? 0;
    LMK.put(opts.pentMat || matDarkRib, box(fr, pu, pv, H + 0.14, pL, pH, pW), fid);
    LMK.put(matDarkRib,   box(fr, pu, pv, H + 0.14 + pH * 0.48, pL + 0.32, pH * 0.34, pW + 0.32), fid);
    LMK.put(matMarvesAlu, box(fr, pu, pv, H + 0.14 + pH, pL + 0.50, 0.26, pW + 0.50), fid);
    /* Stair/elevator service overrun bulkhead stepped cleanly beside penthouse */
    LMK.put(matSarPureW,  box(fr, pu - pL * 0.28, pv + pW * 0.18, H + 0.14 + pH * 0.85, Math.max(3.2, pL * 0.34), 1.65, Math.max(3.0, pW * 0.36)), fid);

    /* 3) Ordered Cooling-Tower Battery (2–3 drums inside louvered steel screen + silver chilled-water manifold header!) */
    const cu = opts.cu ?? (arch === 'helipad_exec' ? pu : L * 0.18);
    const cv = opts.cv ?? (arch === 'helipad_exec' ? -W * 0.26 : 0);
    const cR = Math.min(2.15, Math.max(1.15, minS * 0.082));
    const nDrums = minS >= 22 ? 3 : 2;
    const cSpan = (nDrums - 1) * cR * 2.35;
    LMK.put(matDarkRib, box(fr, cu, cv, H + 0.14, cR * 2.6, 1.55, cSpan + cR * 2.8), fid);
    for (let di = 0; di < nDrums; di++) {
      const dv = -cSpan * 0.5 + di * cR * 2.35;
      const [cx0, cz0] = fr.P(cu, cv + dv);
      LMK.put(matMarvesAlu, cyl(cx0, cz0, H + 0.16, 2.75, cR, cR * 0.90, 12), fid);
      LMK.put(matDarkRib,   cyl(cx0, cz0, H + 2.88, 0.32, cR * 0.72, cR * 0.72, 12), fid);
    }
    if (Math.hypot(cu - pu, cv - pv) > 3.0) {
      const [pA, pAz] = fr.P(pu, pv);
      const [pB, pBz] = fr.P(cu, cv);
      LMK.put(matMarvesAlu, tubeBetween([pA, H + 1.15, pAz], [pB, H + 1.15, pBz], 0.22, 6), fid);
    }

    /* 4) Archetype-Specific Rooftop Program Zone! */
    if (arch === 'helipad_exec' || opts.helipad) {
      const hR = Math.min(8.4, minS * 0.31);
      const hu = opts.hu ?? L * 0.18, hv = opts.hv ?? 0;
      const [hx, hz] = fr.P(hu, hv);
      const fH = frame(hx, hz, ob.a);
      /* Elevated steel helipad platform (+1.15m on 6 structural piers) + perimeter safety-net collar */
      for (let pi = 0; pi < 6; pi++) {
        const pa = (pi / 6) * Math.PI * 2;
        LMK.put(matDarkRib, cyl(hx + Math.cos(pa) * (hR * 0.68), hz + Math.sin(pa) * (hR * 0.68), H + 0.12, 1.08, 0.28, 0.28, 6), fid);
      }
      LMK.put(matMarvesAlu, cyl(hx, hz, H + 1.05, 0.14, hR + 1.35, hR + 1.35, 24), fid);
      LMK.put(matDarkRib,   cyl(hx, hz, H + 1.18, 0.28, hR + 0.45, hR + 0.45, 24), fid);
      LMK.put(matHeliYel,   new THREE.TorusGeometry(hR * 0.84, 0.28, 6, 28).rotateX(Math.PI * 0.5).translate(hx, H + 1.48, hz), fid);
      LMK.put(matSarPureW,  box(fH, -hR * 0.26, 0, H + 1.48, 0.78, 0.06, hR * 0.78), fid);
      LMK.put(matSarPureW,  box(fH,  hR * 0.26, 0, H + 1.48, 0.78, 0.06, hR * 0.78), fid);
      LMK.put(matSarPureW,  box(fH,  0,         0, H + 1.48, hR * 0.52, 0.06, 0.78), fid);
      /* 4 Corner Helipad Approach Lights + Aviation Windsock Pole */
      for (const [lu, lv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const [lx, lz] = fH.P(lu * (hR * 0.72), lv * (hR * 0.72));
        LMK.put(matGoldLed, cyl(lx, lz, H + 1.46, 0.24, 0.22, 0.18, 8), fid);
      }
      const [wx, wz] = fH.P(-hR - 1.1, hR * 0.7);
      LMK.put(matMcdAlu,  cyl(wx, wz, H + 0.14, 4.2, 0.08, 0.06, 6), fid);
      LMK.put(matMcdCrim, box(frame(wx + 0.7, wz, 0.2), 0, 0, H + 3.9, 1.35, 0.36, 0.36), fid);
    } else if (arch === 'solar_gov') {
      /* Tilted Photovoltaic Solar PV Collector Banks on silver frames */
      const su = opts.su ?? L * 0.18, sW = Math.min(W * 0.62, 16.0);
      const nBanks = L >= 32 ? 3 : 2;
      for (let bi = 0; bi < nBanks; bi++) {
        const bu = su - (nBanks - 1) * 2.1 + bi * 4.2;
        if (Math.abs(bu - pu) < pL * 0.58) continue;
        LMK.put(matMarvesAlu, box(fr, bu, 0, H + 0.16, 2.2, 0.45, sW), fid);
        const gPv = new THREE.BoxGeometry(2.65, 0.12, sW + 0.2);
        gPv.rotateZ(0.24);
        gPv.rotateY(fr.ry);
        const [px, pz] = fr.P(bu, 0);
        gPv.translate(px, H + 0.76, pz);
        LMK.put(matSolarPv, gPv, fid);
      }
    } else if (arch === 'sky_terrace') {
      /* Accessible Rooftop Teak Lounge Deck, Shade Pergola & Planter Beds */
      const tu = opts.tu ?? L * 0.16, tL = Math.min(L * 0.36, 14.0), tW = Math.min(W * 0.56, 12.0);
      LMK.put(matMcdWood,  box(fr, tu, 0, H + 0.14, tL, 0.18, tW), fid);
      LMK.put(matDarkRib,  box(fr, tu, 0, H + 2.85, tL - 1.2, 0.18, tW - 1.4), fid);
      for (const [lu, lv] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) {
        LMK.put(matDarkRib, cyl(...fr.P(tu + lu * tL, lv * tW), H + 0.30, 2.55, 0.12, 0.10, 6), fid);
      }
      LMK.put(matLeafL, box(fr, tu, -tW * 0.46, H + 0.30, tL * 0.82, 0.65, 1.2), fid);
      LMK.put(matLeafL, box(fr, tu,  tW * 0.46, H + 0.30, tL * 0.82, 0.65, 1.2), fid);
    } else {
      /* 'modernist_mep': Raised Glass Skylight Atrium Monitor + BMU Maintenance Gantry Frame */
      const mu = opts.mu ?? L * 0.18, mL = Math.min(L * 0.32, 12.5), mW = Math.min(W * 0.42, 9.5);
      LMK.put(matSarPureW,  box(fr, mu, 0, H + 0.14, mL, 0.68, mW), fid);
      LMK.put(matThamBlueG, box(fr, mu, 0, H + 0.80, mL - 0.9, 0.34, mW - 0.9), fid);
      LMK.put(matMarvesAlu, box(fr, mu, 0, H + 1.14, mL - 0.6, 0.12, 0.24), fid);
    }

    if (opts.antenna) {
      const [ax, az] = fr.P(pu, pv);
      LMK.put(matMcdAlu, cyl(ax, az, H + pH + 0.35, 9.5, 0.15, 0.04, 6), fid);
      LMK.put(matMcdCrim, new THREE.SphereGeometry(0.24, 6, 6).translate(ax, H + pH + 9.85, az), fid);
    }
  };
  const scaleR_safe = (ring, cx, cz, k) => ring.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
  const putHollowParapet = (mat, ring, y0, y1, fid, thick = 0.55) => {
    const h = Math.max(0.2, y1 - y0);
    for (const e of edges(ring, 2)) {
      LMK.put(mat, box(e.fr, e.l * 0.5, 0, y0, e.l + thick * 0.5, h, thick), fid);
    }
  };

  // Both parts share one fixed datum at the public third-floor roof. The
  // anjungan belongs to the podium, not to a remote CFD decoration feature.
  const sarM = {
    wall: matSarPureW, cream: matSarCream, weave: matSarinahAnyaman,
    glass: matThamDarkG, blue: matThamBlueG, metal: matMarvesAlu,
    stone: matAndesite, dark: matDarkRib, roof: matRoofDeck,
    paver: matPromGran, wood: woodLM, lamp: matGoldLed, plant: matLeafL,
    amber: matMcdWood, bronze: matJayaBronze, granite: matMandBrut, carmine: matMcdCrim,
    red: ctx.thamrinRedChannel ??= mk3DChannelMat(patch,rep,'tc3dRed',0xd81f24,'vec3(1.52, 0.22, 0.18)',{dayGlow:.26,nightGlow:2.05}),
  };
  addDet('w97550317', p => buildSarinahPodium(ctx, p, sarM));
  addDet('w1514023978', p => buildSarinahTower(ctx, p, sarM));

  // Marriott photo evidence: individual rounded balconies, black-stone and
  // brick podium, a separate eastern court and a red pitched roof surround.
  const sariMats = {
    stone: matSariChamp, cream: matSarCream, red: matSariRedRf, dark: matDarkRib,
    roof: matRoofDeck, glass: matHotelWarmG, metal: matMarvesAlu,
    brick: archSolidPBR(new THREE.MeshStandardMaterial({color:0xa66c50,roughness:.78,metalness:.04}),
      'tcSariBrick',{scale:.29,wetK:.24}),
    bronze: matJayaBronze, paver: matPromGran, cover: matMarvesAlu, leaf: matLeafL,
  };
  addDet('w483591630', data => buildSariPodium(ctx,data,sariMats));
  addDet('w483591629', data => buildSariTower(ctx,data,sariMats));

  /* ============================================================================
     3) MENARA CAKRAWALA / SKYLINE BUILDING (w120691313, 63 m) & DJAKARTA THEATER XXI / STARBUCKS SKYLINE (w658653977, 16 m)
        1:1 FOTO Des 2024 bawaslu_cakrawala_1.jpg & Perempatan Sarinah NE Corner:
        - Tower (w120691313): 18 crisp cantilevered horizontal white concrete slabs rising cleanly above podium (ZERO overlap!)
        - Podium (w658653977): SW Perempatan Sarinah corner = Starbucks Skyline Flagship (dark glass + teak wood soffit +
          outdoor emerald patio umbrellas + glowing giant Cakrawala corner LED billboard!), East wing = Djakarta Theater XXI!
     ============================================================================ */
  addDet('w120691313', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const POD = 14.5, H = 63.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], 0, 1.2), fid);
    LMK.put(matThamDarkG, ext([scaleR(ring, 0.975)], 1.2, H - 1.5), fid);
    /* 18 iconic projecting horizontal white concrete slabs wrapping Menara Cakrawala (stop strictly at H-1.5 so roof deck is NEVER buried!) */
    for (let y = POD; y <= H - 1.5; y += 3.0) {
      LMK.put(matCakraConc, ext([scaleR(ring, 1.028)], y, y + 1.05), fid);
    }
    LMK.put(matCakraConc, ext([scaleR(ring, 1.026)], H - 1.2, H), fid);
    putHollowParapet(matCakraConc, scaleR(ring, 1.026), H, H + 1.15, fid, 0.58);
    /* Menara Cakrawala / Skyline Building authentic modernist MEP roofscape (`step_94_shot_1`!) */
    addTowerRooftopMEP(ring, cx, cz, H, fid, { archetype: 'modernist_mep', pentH: 4.6, pentMat: matDarkRib, pu: -5.5, cu: 7.5, antenna: true });
    if (fid >= 0) Object.assign(FT[fid], { top: H + 12, hTxt: '63 m (18 lantai, 1974)', hSrc: 'Menara Cakrawala (Skyline Building): 18 sabuk beton horizontal kantilever, penthouse mekanikal atap, Starbucks Skyline, Burger King, Subway, & Djakarta Theater XXI.' });
  });

  const junctionMaterials={white:matSarPureW,stone:matAndesite,metal:matMarvesAlu,dark:matDarkRib,
    gold:matMcdGold,glass:matThamDarkG,blue:matTjBlue,leaf:matLeafL,green:matSbxGreen,
    wood:matMcdWood,light:ctx.lbGlow??matSarPureW,red:matMcdCrim,orange:matOrangeStar};
  const pubPlants=[];
  addDet('w481717515',site=>jayaPub(ctx,site,{...junctionMaterials,clay:ctx.matTerra},pubPlants));
  addDet('w481717463',site=>jayaAnnex(ctx,site,sarM,THAMRIN_CORRIDOR_CURATION[site.r.id]));
  addDet('w481717478',site=>jayaAnnex(ctx,site,sarM,THAMRIN_CORRIDOR_CURATION[site.r.id]));
  addDet('ov_8e7e317b21',site=>jayaAnnex(ctx,site,sarM,THAMRIN_CORRIDOR_CURATION[site.r.id]));
  addDet('ov_905c51f027',site=>jayaAnnex(ctx,site,sarM,THAMRIN_CORRIDOR_CURATION[site.r.id]));
  addDet('ov_42106e0136',site=>jayaAnnex(ctx,site,sarM,THAMRIN_CORRIDOR_CURATION[site.r.id]));
  addDet('w658653977', ({fid,ring}) => {
    // The flyback at the retail roof follows the south edge. The office
    // tower owns the deep northern part above the podium.
    const upper=[[-454,311.5],[-453,355],[-439,355.17],[-439,346.3],
      [-413.5,346.3],[-413.5,334.5],[-444.5,334.5],[-444.5,311.5]];
    LMK.put(matAndesite,ext([ring],-.15,.6),fid);
    LMK.put(matDarkRib,ext([ring],.6,6.65),fid);
    LMK.put(matThamDarkG,ext([upper],6.65,13.8),fid);
    LMK.put(matRoofDeck,ext([upper],13.8,14.2),fid);
    putHollowParapet(matSarPureW,upper,14.19,14.85,fid,.38);
    const roof=frame(-446,344,0);
    LMK.put(matMarvesAlu,box(roof,0,0,14.19,9.2,.48,7.6),fid);
    LMK.put(matThamBlueG,box(roof,0,0,14.67,8.86,.14,7.2),fid);
    for(let i=-3;i<=3;i++) LMK.put(matSarPureW,box(roof,i*1.17,0,14.79,.09,.11,7.26),fid);
    LMK.put(matMarvesAlu,box(roof,21,-3.6,14.19,12,1.68,5.58),fid);
    for(let i=0;i<4;i++) LMK.put(matDarkRib,box(roof,21,-.78,14.41+i*.35,11.9,.155,.18),fid);
    for(const u of [17.3,21,24.7]) LMK.put(matDarkRib,cyl(...roof.P(u,-3.6),15.87,.24,1.41,1.41,12),fid);
    skylineCorner(ctx,{ring,fid},junctionMaterials);
  });

  /* 4) SINARMAS LAND PLAZA / PLAZA BII. Shared material set with Bawaslu, section 6E. */
  const plazaMaterials = {
    glass: matThamBlueG, dark: matThamDarkG, granite: matSinarGran, cream: matSarCream,
    stone: matAndesite, white: matSarPureW, metal: matMarvesAlu, red: matBawasluRed,
    green: matSbxGreen, charcoal: matDarkRib, gold: goldM, deck: matRoofDeck,
  };
  addDet('w120691249', b => buildPlazaBII(ctx, b, plazaMaterials, 2));
  addDet('w120691311', b => buildPlazaBII(ctx, b, plazaMaterials, 1));
  addDet('w120691355', b => buildPlazaBII(ctx, b, plazaMaterials, 3));

  /* ============================================================================
     5) KEMENKO MARVES (w155111918, 74m), KEMENAG DIAGRID TOWER (w229238440, 67m), & GEDUNG B.J. HABIBIE BRIN (w229238441, 84m)
        1:1 FOTO bawaslu_cakrawala_1.jpg (left background) & brin_habibie_0.jpg!
     ============================================================================ */
  /* 5A) KEMENKO MARITIM & INVESTASI (w155111918, 74m — chamfered silver aluminum tower + gold round crest + cyan vertical lettering!) */
  addDet('w155111918', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 74.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], 0, 2.4), fid);
    LMK.put(matThamDarkG, ext([scaleR(ring, 0.980)], 2.4, H - 7.5), fid);
    for (let y = 2.4; y < H - 7.5; y += 3.7) {
      LMK.put(matMarvesAlu, ext([scaleR(ring, 1.002)], y, y + 1.95), fid);
    }
    LMK.put(matMarvesAlu, ext([scaleR(ring, 1.004)], H - 7.5, H - 0.4), fid);
    /* Deep vertical silver structural fins wrapping ALL 4 facades (`step_82_shot_1` background!) */
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.2; s < e.l - 1.6; s += 3.2) {
        LMK.put(matMarvesAlu, box(e.fr, s, -0.28 * outS, 2.4, 0.42, H - 2.6, 0.52), fid);
      }
    }
    /* Solid silver aluminum crown frieze + central vertical silver spine facing Thamrin (+X), embedded into wall */
    const eE = pickEdgeFacing(edges, scaleR(ring, 1.004), cx, cz, 1, 0, 12);
    if (eE) {
      const fE = frame(eE.mx + eE.ox * 0.15, eE.mz + eE.oz * 0.15, Math.atan2(-eE.ox, eE.oz));
      LMK.put(matMarvesAlu, box(fE, 0, 0, 4.0, 7.6, H - 4.0, 1.05), fid); // front face at 0.15 + 0.525 = 0.675
      const sMarv = mkOfficialLogoMat(ctx, 'kemenko-marves', {
        mode: 'cutout', wPx: 512, hPx: 512,
        glowCol: 'vec3(1.15, 1.0, 0.55)', nightGain: 2.10, dayGlow: 0.14,
      });
      mountLogoOnEdge(ctx, eE, cx, cz, H - 5.2, 5.8, 5.8, sMarv, 0.76, { label: 'Kemenko_Marves_Crest' });
      const sMarvTxt = mkOfficialLogoMat(ctx, null, {
        mode: 'cutout', wPx: 512, hPx: 512, glowCol: 'vec3(0.35, 0.92, 1.45)', nightGain: 2.40, dayGlow: 0.25,
        extraDraw: (c, w, h) => {
          c.fillStyle = '#24b4ff'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.font = '800 44px "Helvetica Neue", Arial, sans-serif';
          ['KEMENTERIAN', 'KOORDINATOR', 'BIDANG', 'KEMARITIMAN', 'DAN INVESTASI'].forEach((t, i) => {
            c.fillText(t, w * 0.5, 95 + i * 76, w - 30);
          });
        },
      });
      mountLogoOnEdge(ctx, eE, cx, cz, H - 14.2, 7.2, 8.6, sMarvTxt, 0.76, { label: 'Kemenko_Marves_Txt' });
    }
    addRimLed(matCyanLed, scaleR(ring, 1.006), H + 0.05, 0.34, fid);
    putHollowParapet(matMarvesAlu, scaleR(ring, 1.006), H - 0.5, H + 1.15, fid, 0.58);
    addTowerRooftopMEP(ring, cx, cz, H - 0.15, fid, { archetype: 'solar_gov', pentH: 3.8, pentMat: matDarkRib, antenna: true });
  });

  /* 5B) KEMENTERIAN AGAMA / HAJI & UMRAH RI — WHITE DIAMOND DIAGRID EXOSKELETON TOWER (w229238440, 67m — 1:1 bawaslu_cakrawala_1.jpg!) */
  addDet('w229238440', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 67.0;
    LMK.put(matAndesite,     ext([scaleR(ring, 1.006)], 0, 2.2), fid);
    LMK.put(matDiagridGlass, ext([scaleR(ring, 0.985)], 2.2, H), fid);
    /* Crisp 3D WHITE DIAMOND DIAGRID EXOSKELETON wrapping every broad facade (1:1 bawaslu_cakrawala_1.jpg!) */
    for (const e of edges(ring, 12)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      const dFr = frame(mx + e.n[0] * 0.36 * outS, mz + e.n[1] * 0.36 * outS, Math.atan2(-e.n[0] * outS, e.n[1] * outS));
      /* Vertical framing edge ribs + diagonal X-brace struts every 7.5 m floor module */
      LMK.put(matSarPureW, box(dFr, -e.l * 0.48, 0, 2.2, 0.95, H - 2.2, 0.85), fid);
      LMK.put(matSarPureW, box(dFr,  e.l * 0.48, 0, 2.2, 0.95, H - 2.2, 0.85), fid);
      const nBays = Math.max(2, Math.round(e.l / 7.6));
      const bayW = e.l / nBays;
      const flStep = 8.0;
      for (let y = 2.5; y < H - flStep + 1; y += flStep) {
        const diagLen = Math.hypot(bayW, flStep);
        const ang = Math.atan2(flStep, bayW);
        for (let k = 0; k < nBays; k++) {
          const uC = -e.l * 0.5 + (k + 0.5) * bayW;
          for (const sg of [-1, 1]) {
            const g = new THREE.BoxGeometry(diagLen, 0.48, 0.62);
            g.rotateZ(sg * ang);
            g.rotateY(dFr.ry);
            const [px, pz] = dFr.P(uC, 0);
            g.translate(px, y + flStep * 0.5, pz);
            LMK.put(matSarPureW, g, fid);
          }
        }
      }
    }
    LMK.put(matSarPureW, ext([scaleR(ring, 1.012)], H - 1.2, H), fid);
    putHollowParapet(matSarPureW, scaleR(ring, 1.012), H, H + 1.25, fid, 0.58);
    addTowerRooftopMEP(ring, cx, cz, H, fid, { archetype: 'solar_gov', pentH: 3.8, pentMat: matDarkRib, pu: -7.0, cu: -7.0, cv: 9.0, su: 8.5, antenna: true });
    const sKag = mkOfficialLogoMat(ctx, 'kemenag', {
      mode: 'badge-text', title: 'KEMENTERIAN AGAMA RI', sub: 'JL. M.H. THAMRIN NO. 6',
      bg: '#f5f6f2', fg: '#164b2c', accent: '#1b8a4b', badgeFrac: 0.22, wPx: 1024, hPx: 256,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.000), cx, cz, 1, 0, 10.5, 19, 3.6, sKag, {
      minL: 12, off: 0.68, backing: { mat: matSarPureW, fid }, label: 'Kemenag_RI',
    });
  });

  /* 5C) GEDUNG B.J. HABIBIE · BRIN (w229238441, 84 m — 1:1 FOTO brin_habibie_0.jpg!)
         White gridded composite panels + cylindrical rooftop cooling drum + FLUSH REAL BRIN LOGO! */
  addDet('w229238441', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 84.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 2.4), fid);
    LMK.put(matThamBlueG, ext([scaleR(ring, 0.980)], 2.4, H - 14), fid);
    for (let y = 2.4; y < H - 14; y += 3.8) {
      LMK.put(matBrinWhite, ext([scaleR(ring, 1.002)], y, y + 1.95), fid);
    }
    const rBrinTop = scaleR(ring, 1.004);
    /* Articulated upper mechanical crown with dark recessed acoustic louvers + white pilasters (ZERO blank white forehead!) */
    LMK.put(matDarkRib,   ext([scaleR(ring, 0.985)], H - 13.5, H - 1.2), fid);
    LMK.put(matBrinWhite, ext([rBrinTop], H - 14.0, H - 11.2), fid);
    LMK.put(matBrinWhite, ext([rBrinTop], H - 2.6, H - 0.2), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.4; s < e.l - 1.8; s += 4.2) {
        LMK.put(matBrinWhite, box(e.fr, s, -0.32 * outS, 2.4, 0.72, H - 2.6, 0.62), fid);
      }
    }
    putHollowParapet(matBrinWhite, scaleR(ring, 1.008), H - 0.2, H + 1.25, fid, 0.62);
    /* Full BRIN Innovation HQ Fifth-Facade Roofscape: dark waterproof deck, iconic cylindrical cooling drum, louvered chiller house, & solar PV arrays! */
    addTowerRooftopMEP(ring, cx, cz, H - 0.1, fid, { archetype: 'solar_gov', pentH: 4.2, pentMat: matDarkRib, pu: -12.0, cu: -12.0, cv: 11.0, su: 12.0, antenna: true });
    LMK.put(matMarvesAlu, cyl(cx, cz, H + 0.05, 5.8, 5.6, 5.2, 20), fid);
    LMK.put(matDarkCharc, cyl(cx, cz, H + 1.0, 2.2, 5.75, 5.75, 20), fid);
    LMK.put(matDarkRib,   cyl(cx, cz, H + 5.75, 0.45, 4.6, 4.4, 20), fid);
    const sBrin = mkOfficialLogoMat(ctx, 'brin', {
      mode: 'fascia', bg: '#f2f3f0', accent: '#c81c24',
      wPx: 1024, hPx: 420, glowCol: 'vec3(1.0, 0.96, 0.96)', nightGain: 1.85,
    });
    const mBE = mountLogoFlushOnRing(ctx, rBrinTop, cx, cz, 1, 0, H - 6.2, 19, 7.2, sBrin, {
      minL: 12, backing: { mat: matBrinWhite, fid }, label: 'BRIN_E',
    });
    const mBN = mountLogoFlushOnRing(ctx, rBrinTop, cx, cz, 0, -1, H - 6.2, 19, 7.2, sBrin, {
      minL: 12, backing: { mat: matBrinWhite, fid }, label: 'BRIN_N',
    });
    if (mBE && mBN && Math.hypot(mBE.edge.mx - mBN.edge.mx, mBE.edge.mz - mBN.edge.mz) < 2) ctx.scene.remove(mBN.mesh);
  });

  /* ============================================================================
     6) MID-THAMRIN CORPORATE & CIVIC ANCHORS (Individual Architecture — Zero Copy-Paste!)
     ============================================================================ */
  /* 6A) Menara Thamrin (w262167416, 91 m — Kajima modernist beige-granite vertical bay tower, FIXED GLASS CORE OUTSIDE-IN!) */
  addDet('w262167416', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 91.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], 0, 2.5), fid);
    /* Continuous recessed blue-silver glazing visible cleanly on ALL 4 FACADES (never swallowed by opaque solid block!) */
    LMK.put(matThamBlueG, ext([scaleR(ring, 0.976)], 2.5, H - 4.5), fid);
    LMK.put(matSariChamp, ext([scaleR(ring, 1.004)], 2.5, 5.2), fid);
    for (let y = 8.4; y < H - 4.2; y += 3.6) LMK.put(matSariChamp, ext([scaleR(ring, 1.004)], y, y + 1.15), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      /* Bold corner structural piers + crisp vertical Kajima granite mullions on EVERY facade! */
      LMK.put(matSariChamp, box(e.fr, 0.9, -0.36 * outS, 2.5, 1.85, H - 2.5, 0.85), fid);
      LMK.put(matSariChamp, box(e.fr, e.l - 0.9, -0.36 * outS, 2.5, 1.85, H - 2.5, 0.85), fid);
      for (let s = 3.2; s < e.l - 2.4; s += 3.4) LMK.put(matSariChamp, box(e.fr, s, -0.32 * outS, 2.5, 0.65, H - 2.5, 0.64), fid);
    }
    LMK.put(matSariChamp, ext([scaleR(ring, 1.014)], H - 4.5, H), fid);
    putHollowParapet(matSariChamp, scaleR(ring, 1.015), H, H + 1.35, fid, 0.65);
    addTowerRooftopMEP(ring, cx, cz, H, fid, { archetype: 'helipad_exec', pentH: 4.2, pentMat: matDarkRib, helipad: true, hu: 5.5, hv: 0.0, pu: -11.5, cu: -11.5, cv: 9.0, antenna: true });
    const eMT = pickEdgeFacing(edges, scaleR(ring, 1.015), cx, cz, 1, 0, 12);
    if (eMT) put3DText(LMK, goldM, 'MENARA THAMRIN', eMT.mx + eMT.ox * 0.35, H - 2.8, eMT.mz + eMT.oz * 0.35, eMT.ox, eMT.oz, 1.55, 0.24, fid, 0.14, 0.10);
    addRimLed(matGoldLed, scaleR(ring, 1.016), H + 1.28, 0.32, fid);
  });

  /* 6B) Wisma Mandiri II (w120691393, 77m + Helipad!) & Wisma Mandiri I / Gedung BSI Thamrin (w120691378, 42m — 1:1 `step_121_shot_1/2`!) */
  for (const [id, H, isMain] of [['w120691393', 77, true], ['w120691378', 42, false]]) {
    addDet(id, ({ r, fid, ring, cx, cz, scaleR }) => {
      LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], 0, 2.4), fid);
      /* Continuous recessed dark-bronze glazing visible cleanly on ALL 4 FACADES (FIXED: no opaque shell swallowing glass!) */
      LMK.put(matThamDarkG, ext([scaleR(ring, 0.976)], 2.4, H - 4.8), fid);
      LMK.put(matMandBrut,  ext([scaleR(ring, 1.004)], 2.4, 5.0), fid);
      for (let y = 8.0; y < H - 4.4; y += 3.6) LMK.put(matMandBrut, ext([scaleR(ring, 1.004)], y, y + 1.15), fid);
      for (const e of edges(ring, 8)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        LMK.put(matMandBrut, box(e.fr, 0.95, -0.38 * outS, 2.4, 1.9, H - 2.4, 0.86), fid);
        LMK.put(matMandBrut, box(e.fr, e.l - 0.95, -0.38 * outS, 2.4, 1.9, H - 2.4, 0.86), fid);
        for (let s = 3.2; s < e.l - 2.4; s += 3.6) LMK.put(matMandBrut, box(e.fr, s, -0.36 * outS, 2.4, 0.82, H - 2.4, 0.72), fid);
      }
      LMK.put(isMain ? matSarPureW : matMandBrut, ext([scaleR(ring, 1.012)], H - 4.8, H), fid);
      putHollowParapet(isMain ? matSarPureW : matMandBrut, scaleR(ring, 1.012), H, H + 1.30, fid, 0.62);
      if (isMain) {
        /* Wisma Mandiri II authentic rooftop elevated "H" helipad + screened chiller yard (`step_6.png` satellite!) */
        addTowerRooftopMEP(ring, cx, cz, H, fid, { archetype: 'helipad_exec', pentH: 4.0, pentMat: matDarkRib, helipad: true, hu: 5.5, hv: 0.0, pu: -12.0, cu: -12.0, cv: 9.0, antenna: true });
        const sMan = mkOfficialLogoMat(ctx, 'mandiri', {
          mode: 'fascia', bg: '#f6f7fa', accent: '#f0b418',
          wPx: 1024, hPx: 300, glowCol: 'vec3(0.95, 0.98, 1.0)', nightGain: 1.95,
        });
        mountLogoFlushOnRing(ctx, scaleR(ring, 1.012), cx, cz, -1, 0, H - 2.4, 19, 4.4, sMan, {
          minL: 12, backing: { mat: matSarPureW, fid }, label: 'Wisma_Mandiri_II',
        });
      } else {
        /* Wisma Mandiri I / Gedung BSI Thamrin (`step_121_shot_1/2`!): solar/MEP roof + steel space-frame rooftop truss carrying 3D teal `BSI` + orange star + vertical green LED! */
        addTowerRooftopMEP(ring, cx, cz, H, fid, { archetype: 'solar_gov', pentH: 3.6, pentMat: matDarkRib, pu: -7.0, cu: -7.0, cv: 7.5, su: 7.5, antenna: true });
        const sBsiW = mkOfficialLogoMat(ctx, 'bsi', {
          mode: 'fascia', bg: '#f5f8f7', accent: '#00a39d', border: '#f8ad3c',
          wPx: 1024, hPx: 280, glowCol: 'vec3(0.85, 1.05, 0.98)', nightGain: 2.05,
        });
        mountLogoFlushOnRing(ctx, scaleR(ring, 1.014), cx, cz, -1, 0, H - 2.4, 16.5, 4.0, sBsiW, {
          minL: 10, backing: { mat: matMandBrut, fid }, label: 'Wisma_Mandiri_BSI_W',
        });
        const eW = pickEdgeFacing(edges, scaleR(ring, 1.012), cx, cz, -1, 0, 10);
        if (eW) {
          const fLed = frame(eW.mx + eW.ox * 0.45, eW.mz + eW.oz * 0.45, Math.atan2(-eW.ox, eW.oz));
          LMK.put(matBsiTeal, box(fLed, 0, 0, 12.0, 4.2, 20.0, 0.44), fid);
          /* Photo-verified `step_121_shot_2` steel truss rooftop sign frame carrying bold 3D teal `BSI` + orange star! */
          LMK.put(matDarkRib, box(fLed, 0, -0.35, H + 1.25, 14.5, 0.28, 0.85), fid);
          for (let tu = -6.5; tu <= 6.51; tu += 2.6) {
            LMK.put(matDarkRib, box(fLed, tu, -0.45, H + 1.35, 0.16, 3.4, 0.16), fid);
          }
          put3DText(LMK, matBsiTeal, 'BSI', eW.mx + eW.ox * 0.65, H + 1.55, eW.mz + eW.oz * 0.65, eW.ox, eW.oz, 3.0, 0.48, fid, 0.14, 0.14);
          const [stX, stZ] = fLed.P(4.2, 0.25);
          LMK.put(matOrangeStar, cyl(stX, stZ, H + 4.05, 0.95, 0.62, 0.62, 5), fid);
        }
      }
    });
  }

  // 6C. The two-level restaurant belongs to the Gedung Jaya shell.
  const matJayaLobbyGlass = new THREE.MeshStandardMaterial({ color:0x5b756b, roughness:.28, metalness:.16, transparent:true, opacity:.38, depthWrite:false });
  const jayaLit = (color,emissive,gain) => {
    const mat=new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:gain,roughness:.57});
    return patch(mat,'jayaSpill',sh=>{
      hoverable(sh);
      sh.fragmentShader=rep(sh.fragmentShader,'#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance *= smoothstep(0.0,0.65,uNight);');
    });
  };
  const litArches=jayaLit(0xffc32a,0xffaf07,1.28);
  const litFabric=jayaLit(0xfff3dc,0xffc584,.32);
  const litStone=jayaLit(0xa19688,0xffb77a,.095);
  addDet('w155111929', site => buildThamrinJaya(ctx, site, {
    bronze: matJayaBronze, stone: matSariChamp, rib: matDarkRib, glass: matThamDarkG,
    warm: matHotelWarmG, lobbyGlass: matJayaLobbyGlass, blue: matThamBlueG, alu: matMcdAlu, wood: matMcdWood,
    white: matSarPureW, grey: matAndesite, paving: matPromGran, orange: matConeOrg,
    screen: matMcdGold, light: matGoldLed, gold: matMcdGold, leaf:ctx.matLeafD??matSbxGreen, red:matMcdCrim,
    litArches,litFabric,litStone,
    parapet: putHollowParapet, roof: addTowerRooftopMEP,
  }));
  addDet('w120691385', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 56;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.005)], 0, 2.2), fid);
    LMK.put(matHotelWarmG, ext([scaleR(ring, 0.980)], 2.2, H - 4.0), fid);
    for (let y = 2.2; y < H - 4.0; y += 3.8) LMK.put(matTopasStone, ext([scaleR(ring, 1.002)], y, y + 1.85), fid);
    LMK.put(matTopasStone, ext([scaleR(ring, 0.92)], H - 4.0, H), fid);
    putHollowParapet(matTopasStone, scaleR(ring, 0.92), H, H + 1.15, fid, 0.55);
    addTowerRooftopMEP(scaleR(ring, 0.92), cx, cz, H, fid, { archetype: 'modernist_mep', pentH: 3.4, pentMat: matDarkRib, antenna: true });
    addRimLed(matGoldLed,  scaleR(ring, 0.925), H + 1.08, 0.32, fid);
  });
  addDet('w120691255', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 69;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 2.4), fid);
    LMK.put(matSariChamp, ext([scaleR(ring, 0.996)], 2.4, 14), fid);
    LMK.put(matThamBlueG, ext([scaleR(ring, 0.985)], 14, H - 5), fid);
    for (let y = 16; y < H - 5; y += 3.8) LMK.put(matMarvesAlu, ext([scaleR(ring, 1.002)], y, y + 0.55), fid);
    LMK.put(matSariChamp, ext([scaleR(ring, 0.94)], H - 5, H - 1.2), fid);
    /* VERIFIED 2026 z20 Satellite (step_18_shot_2): recessed slate roof deck + iconic circular rooftop disc + perimeter MEP & parapet */
    LMK.put(matDarkRib,   ext([scaleR(ring, 0.91)], H - 1.25, H - 0.85), fid);
    putHollowParapet(matSariChamp, scaleR(ring, 0.94), H - 1.2, H + 0.65, fid, 0.72);
    const fPP = frame(cx, cz, 0);
    // Circular rooftop architectural disc centered at the roof polygon's true pole of inaccessibility (r = 7.8 m, >= 4.6 m inside parapet!)
    LMK.put(matAndesite,  cyl(cx + 0.5, cz - 5.0, H - 0.85, 1.15, 7.6, 7.8, 24), fid);
    LMK.put(matMarvesAlu, cyl(cx + 0.5, cz - 5.0, H + 0.25, 0.22, 7.8, 7.8, 24), fid);
    LMK.put(matDarkRib,   cyl(cx + 0.5, cz - 5.0, H + 0.44, 0.14, 7.0, 7.0, 24), fid);
    // Axis-aligned MEP housings seated strictly inside the full NW & SE roof wings (>= 2.0 m inside parapet, >= 3.0 m clear of circular disc!)
    for (const [mu, mv, mw, md] of [[-11.5, -12.5, 4.8, 4.2], [15.5, 11.5, 6.0, 4.6]]) {
      LMK.put(matMarvesAlu, box(fPP, mu, mv, H - 0.85, mw, 2.2, md), fid);
      LMK.put(matDarkRib,   box(fPP, mu, mv, H + 1.35, mw - 0.6, 0.18, md - 0.6), fid);
    }
    addRimLed(matGoldLed, scaleR(ring, 0.945), H + 0.58, 0.30, fid);
  });

  /* 6D) Lippo Thamrin (w851599142, 57 m — sleek sky-blue glass boutique tower + silver fin crown + OFFICIAL LIPPO LOGO!) */
  addDet('w851599142', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 57;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 2.2), fid);
    LMK.put(matLippoSkyG, ext([scaleR(ring, 0.992)], 2.2, H - 2.0), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.5; s += 3.0) LMK.put(matMarvesAlu, box(e.fr, s, -0.25 * outS, 2.2, 0.28, H + 1.2, 0.55), fid);
    }
    LMK.put(matMarvesAlu, ext([scaleR(ring, 1.012)], H - 2.2, H), fid);
    putHollowParapet(matMarvesAlu, scaleR(ring, 1.012), H, H + 1.25, fid, 0.55);
    addTowerRooftopMEP(ring, cx, cz, H, fid, { archetype: 'modernist_mep', pentH: 3.6, pentMat: matDarkRib, antenna: true });
    addRimLed(matCyanLed, scaleR(ring, 1.014), H + 1.15, 0.34, fid);
    const sLippo = mkOfficialLogoMat(ctx, 'lippo', {
      mode: 'fascia', bg: '#f6f7fa', accent: '#12468a',
      wPx: 1024, hPx: 360, glowCol: 'vec3(0.95, 0.98, 1.0)', nightGain: 1.85,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.012), cx, cz, 1, 0, H - 3.6, 17, 4.8, sLippo, {
      minL: 12, off: 0.48, backing: { mat: matMarvesAlu, fid }, label: 'Lippo_Thamrin',
    });
  });

  /* 6E) Bawaslu RI, across Jl. M.H. Thamrin from Sarinah. */
  addDet('w120691287', b => buildBawaslu(ctx, b, plazaMaterials));

  /* ============================================================================
     7) MISSING THAMRIN PROTOCOL LANDMARKS (Holiday Inn Express, French Embassy/IFI,
        Japanese Embassy, Plaza Bank Index, Wisma Geha, Polsubsektor Sarinah)
        (Halte M.H. Thamrin w1226072558 dibangun 100% di transjakarta-haltes.js -> nol duplikasi!)
     ============================================================================ */

  /* 7B) Holiday Inn Express Jakarta Wahid Hasyim (w380531360, 28m — seberang Gedung Jaya) */
  addDet('w380531360', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 28.0;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.005)], 0, 1.6), fid);
    LMK.put(matHotelWarmG, ext([scaleR(ring, 0.978)], 1.6, H - 1.6), fid);
    for (let y = 1.6; y < H - 1.6; y += 3.1) {
      LMK.put(matSarPureW, ext([scaleR(ring, 1.002)], y, y + 1.05), fid);
    }
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.8; s < e.l - 2.0; s += 4.2) {
        LMK.put(matSarPureW, box(e.fr, s, -0.26 * outS, 1.6, 0.52, H - 3.0, 0.54), fid);
      }
    }
    putHollowParapet(matTjBlue, scaleR(ring, 1.010), H - 1.5, H + 1.05, fid, 0.62);
    /* Holiday Inn Express Context-Aware Hotel Roofscape: dark slate deck + timber lounge pergola + screened chiller core! */
    addTowerRooftopMEP(ring, cx, cz, H, fid, { archetype: 'sky_terrace', pentH: 2.8, pentMat: matDarkRib, pu: -5.5, cu: -5.5, cv: 6.0, tu: 6.5, antenna: false });
    addRimLed(matCyanLed, scaleR(ring, 1.012), H + 0.92, 0.26, fid, 0.26);
    const sHie = mkOfficialLogoMat(ctx, 'holiday-inn-express', {
      mode: 'fascia', bg: '#0c4da2', accent: '#38bdf8', wPx: 1024, hPx: 320,
      glowCol: 'vec3(0.45, 0.85, 1.45)', nightGain: 2.20,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.010), cx, cz, 1, -1, H - 2.2, 13.5, 4.2, sHie, {
      minL: 10, off: 0.34, backing: { mat: matTjBlue, fid }, label: 'Holiday_Inn_Express_WH',
    });
  });

  /* 7C) Sunda–Timor: independent owners and one shared material palette. */
  const sunda = {
    glass: matThamDarkG, dark: matDarkRib, roof: matRoofDeck, trim: matMarvesAlu,
    stone: matCakraConc, ivory: matSarPureW, paving: matPromGran,
    salmon: matSinarGran, soil: matAndesite, tactile: matHeliYel,
  };
  addDet('w658653978', b => buildSundaTower(ctx,b,sunda));
  addDet('w120691346', b => buildGeha(ctx,b,sunda));
  addDet('w122140863', b => buildFrenchScreen(ctx,b,sunda));
  addDet('w481722154', b => buildInstitute(ctx,b,sunda));

  /* 7D) Kedutaan Besar Jepang (w120691326 — VERIFIED May 2025 Street View 55 Jl. M.H. Thamrin + z20 satellite:
         monumental stepped warm-taupe ashlar granite monolith, deep recessed horizontal loggias, recessed penthouse
         crown with slate roof/skylights, dark-granite Thamrin security gatehouse & manicured boxy hedges!) */
  addDet('w120691326', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 26.5, HTOP = 31.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], -0.15, 2.6), fid);
    LMK.put(matThamDarkG, ext([scaleR(ring, 0.955)], 2.6, H - 1.6), fid);
    // Warm-taupe granite ashlar floor bands + deep recessed central loggia galleries (floors 3-5)
    for (let y = 2.6; y < H - 1.4; y += 3.85) {
      LMK.put(matMandBrut, ext([scaleR(ring, 1.002)], y, y + 1.55), fid);
    }
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      // Monumental solid corner stone pylons framing central horizontal loggia strip
      LMK.put(matMandBrut, box(e.fr, 3.2, -0.32 * outS, 2.6, 6.2, H - 3.6, 0.95), fid);
      LMK.put(matMandBrut, box(e.fr, e.l - 3.2, -0.32 * outS, 2.6, 6.2, H - 3.6, 0.95), fid);
      // Lower security horizontal aluminum louver bands
      for (const ly of [7.2, 10.6]) {
        LMK.put(matMarvesAlu, box(e.fr, e.l * 0.5, -0.28 * outS, ly, Math.max(4, e.l - 13.0), 1.35, 0.36), fid);
      }
      // Deep stone piers dividing upper recessed loggia
      for (let s = 8.5; s < e.l - 8.0; s += 5.2) {
        LMK.put(matMandBrut, box(e.fr, s, -0.45 * outS, 12.2, 0.72, H - 13.8, 1.05), fid);
      }
    }
    // Recessed dark slate roof deck + stepped upper penthouse + screened MEP + twin glass skylight bays (ZERO bare white roof!)
    LMK.put(matDarkRib,  ext([scaleR(ring, 0.96)], H - 1.65, H - 1.25), fid);
    putHollowParapet(matMandBrut, scaleR(ring, 1.008), H - 1.6, H + 0.55, fid, 0.68);
    LMK.put(matMandBrut, ext([scaleR(ring, 0.68)], H - 1.2, HTOP - 0.8), fid);
    LMK.put(matDarkRib,  ext([scaleR(ring, 0.64)], HTOP - 0.85, HTOP - 0.50), fid);
    putHollowParapet(matMandBrut, scaleR(ring, 0.68), HTOP - 0.8, HTOP + 0.45, fid, 0.52);
    const fJpR = frame(cx, cz, o ? o.a : 0);
    for (const du of [-7.5, 7.5]) {
      LMK.put(matMarvesAlu, box(fJpR, du, 0, HTOP - 0.50, 5.8, 1.65, 8.2), fid);
      LMK.put(matThamBlueG, box(fJpR, du, 0, HTOP + 1.15, 5.2, 0.16, 7.4), fid);
    }
    // Dark-granite diplomatic perimeter guardhouse + curved bronze gate canopy + manicured boxy hedges facing Jl. M.H. Thamrin (+X)
    const eE = pickEdgeFacing(edges, ring, cx, cz, 1, 0, 10);
    if (eE) {
      const fGate = frame(eE.mx + eE.ox * 5.8, eE.mz + eE.oz * 5.8, Math.atan2(-eE.ox, eE.oz));
      LMK.put(matAndesite,  box(fGate, -3.6, 0, -0.15, 11.5, 3.6, 3.2), fid);
      LMK.put(matDarkRib,   box(fGate, -3.6, 1.55, 0.4, 5.8, 2.2, 0.25), fid);
      LMK.put(matAndesite,  box(fGate,  7.2, 0, -0.15, 7.8, 3.6, 3.2), fid);
      LMK.put(matJayaBronze,box(fGate,  7.2, 0.2, 3.55, 9.2, 0.55, 4.4), fid);
      LMK.put(matMarvesAlu, box(fGate,  1.8, 0.4, 3.72, 20.5, 0.28, 3.8), fid);
      // Iconic crimson solar diplomatic crest plaque
      LMK.put(matSarPureW,   box(fGate, -3.6, 1.72, 2.2, 2.2, 1.1, 0.14), fid);
      LMK.put(matBawasluRed, cyl(...fGate.P(-3.6, 1.82), 2.55, 0.14, 0.34, 0.34, 12), fid);
    }
  });

  /* 7E) Plaza Bank Index (w120691348, 49m — VERIFIED 2026 z20 satellite: recessed slate roof, twin skylight/MEP strips & parapet),
         & Polsubsektor Sarinah (w1514023981, 7.5m) */
  addDet('w120691348', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 49.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 2.0), fid);
    LMK.put(matLippoSkyG, ext([scaleR(ring, 0.986)], 2.0, H - 2.6), fid);
    for (let y = 5.5; y < H - 2.6; y += 3.6) LMK.put(matMarvesAlu, ext([scaleR(ring, 1.004)], y, y + 0.72), fid);
    LMK.put(matDarkRib,   ext([scaleR(ring, 0.97)], H - 2.6, H - 1.95), fid);
    const fBi = frame(cx, cz, o ? o.a : 0);
    LMK.put(matMarvesAlu, box(fBi, 0, -5.5, H - 1.95, 24.0, 2.8, 8.2), fid);
    LMK.put(matDarkRib,   box(fBi, 0, -5.5, H + 0.85, 22.8, 0.22, 7.2), fid);
    for (const su of [-7.5, 7.5]) {
      LMK.put(matAndesite,  box(fBi, su, 6.2, H - 1.95, 9.5, 1.8, 6.4), fid);
      LMK.put(matMarvesAlu, cyl(...fBi.P(su, 6.2), H - 0.15, 0.75, 1.6, 1.5, 12), fid);
    }
    putHollowParapet(matMarvesAlu, scaleR(ring, 1.010), H - 2.6, H + 0.6, fid, 0.56);
    addRimLed(matCyanLed, scaleR(ring, 1.012), H + 0.45, 0.30, fid, 0.28);
  });
  addDet('w1514023981', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 7.5;
    LMK.put(matSarPureW, ext([scaleR(ring, 0.996)], 0, H - 1.2), fid);
    LMK.put(matTjBlue,   ext([scaleR(ring, 1.012)], H - 1.3, H - 0.5), fid);
    putHollowParapet(matSarPureW, scaleR(ring, 1.018), H - 0.5, H + 0.35, fid, 0.42);
  });

  // 8. Public realm. roads.js owns the curb, drainage, tactile path and
  // JPO; TransJakarta owns the stop. There is no second pair of MRT portals
  // beside Sarinah. Keep the station approach and crossing cuts free.
  {
    const verge = thamrinVerge(ctx);
    const publicRows = pubPlants;
    ctx.state.EXTRA_TREES ||= [];
    const blocked = (x,z,r) => verge.road(x,z,r) || verge.building(x,z,r)
      || verge.reserved(x,z,r) || ctx.roadIntel?.isOnGroundCarriageway?.(x,z,r);
    // Concrete trough with a clipped rim and recessed soil. All foliage
    // (including flowers) goes to the city's wind/silhouette atlas.
    function bed(x,z,halfX,halfZ,idx,tree=false) {
      const outline = (w,l,k) => [
        [x-w+k,z-l],[x+w-k,z-l],[x+w,z-l+k],[x+w,z+l-k],
        [x+w-k,z+l],[x-w+k,z+l],[x-w,z+l-k],[x-w,z-l+k],
      ];
      const w=halfX-.05, l=halfZ-.05;
      const cut=outline(w-.12,l-.12,.16);
      const y=tree ? .32 : .67;
      LMK.put(matSarCream,ext([outline(w,l,.23)],.025,y-.07),-1);
      LMK.put(matSarPureW,ext([outline(w+.03,l+.03,.25),cut.slice().reverse()],y-.07,y),-1);
      LMK.put(matAndesite,ext([cut],y-.07,y-.035),-1);
      if (tree) return;
      for (let i=-1;i<=1;i++) {
        const bloom=i===0 && idx%3===0;
        const tint=bloom ? [.73,.29,.35] : (i ? [.19,.42,.16] : [.31,.49,.16]);
        const transverse=halfX>halfZ;
        publicRows.push([x+(transverse?i*.76:0),y-.04,z+(transverse?0:i*1.11),(idx+i)*.17,transverse?.72:1.04,i ? .67 : .80,transverse?.85:1.07,
          ...tint,bloom?'shrubBloom':(i?'shrub':'shrubPucuk')]);
      }
    }
    function bench(x,z,side,angle=0) {
      const f=frame(x,z,angle);
      const solid=(material,u,v,y,w,h,d)=>LMK.put(material,box(f,u,v,y,w,h,d),-1);
      for (const v of [-.86,.86]) {
        solid(matDarkRib,0,v,.09,.57,.49,.09);
        solid(matDarkRib,side*.29,v,.48,.075,.69,.085);
        solid(matDarkRib,0,v,.77,.64,.055,.072);
      }
      for (const u of [-.20,0,.20]) solid(matMcdWood,u,0,.58,.18,.064,2.17);
      for (const y of [.85,1.025]) solid(matMcdWood,side*.24,0,y,.066,.14,2.17);
      for (const dz of [-.60,.60]) {
        const [sx,sz]=f.P(0,dz);
        ctx.WORLD_ANCHORS?.seats?.push({
          x:sx,y:.22,z:sz,yaw:(side<0?0:Math.PI)+angle,kind:'thamrin',occ:-1,
        });
      }
    }
    function binPair(x,z) {
      const f=frame(x,z,0);
      LMK.put(matAndesite,box(f,0,0,.09,.55,.20,1.05),-1);
      for (const sign of [-1,1]) {
        const dz=sign*.26;
        LMK.put(matDarkRib,box(f,0,dz,.29,.45,.67,.47),-1);
        LMK.put(sign<0?matSbxGreen:matMcdGold,box(f,0,dz,.96,.47,.08,.49),-1);
        for (const j of [-1,1]) LMK.put(matMcdAlu,box(f,0,dz+j*.20,1.04,.42,.16,.04),-1);
      }
      LMK.put(matDarkRib,box(f,0,0,1.20,.56,.065,1.05),-1);
    }
    const bays=verge.plan();
    for (const {x,z,side,kind,halfX,halfZ,idx} of verge.wahidBays()) {
      if (kind==='bench') bench(x,z,side,Math.PI/2);
      else if (kind==='bin') binPair(x,z);
      else {
        bed(x,z,halfX,halfZ,idx,kind==='tree');
        if (kind==='tree') ctx.state.EXTRA_TREES.push([x,z,side>0?'palem':'ketapang_tier',.83,1.1,2]);
      }
    }
    for (const apron of verge.aprons) LMK.put(matPromGran,ext([apron],.01,.208),-1);
    for (const {x,z,kind,halfX,halfZ,idx,sign,narrow} of bays) {
      if (kind==='bed') bed(x,z,halfX,halfZ,idx);
      if (kind==='bench') bench(x,z,sign);
      if (kind==='bin') binPair(x,z);
      if (kind==='lamp') {
        // cyl(x,z,base,height,...) takes a height, never an end elevation.
        LMK.put(matDarkRib,cyl(x,z,.08,3.08,.095,.066,8),-1);
        LMK.put(matGoldLed,cyl(x,z,3.16,.34,.14,.16,8),-1);
        LMK.put(matDarkRib,cyl(x,z,3.50,.12,.20,.11,8),-1);
      }
      if (kind==='tree') {
        const species=narrow ? 'glodokan' : ['ketapang_tier','palem','ketapang_tier','tabebuya'][idx%4];
        bed(x,z,halfX,halfZ,idx,true);
        ctx.state.EXTRA_TREES.push([x,z,species,narrow ? .74 : .82,1.15,2]);
      }
    }

    {
      const pushThamCompact = (tx,tz,sp,sc=.90) => {
        if (blocked(tx,tz,1.45)) return;
        ctx.state.EXTRA_TREES.push([tx,tz,sp,sc,0,2]);
      };
      const pushThamShrub = (x,z,angle,w,h,d,r,g,b) => {
        if (blocked(x,z,Math.max(w,d)*.62)) return;
        publicRows.push([x,.16,z,angle,w,h,d,r,g,b,'shrub']);
      };
      const thamCompSp=['ketapang_tier','tabebuya','glodokan','palem','tabebuya_yel','ketapang_tier'];
      // Inner boundary is often a busway, not the car lane. Only use a
      // refuge where the opposing swept envelopes leave enough real space.
      for (let z=-265,i=0;z<969;z+=14,i++) {
        if ((z> -63 && z<7) || (z>337 && z<550) || (z>247 && z<307)) continue;
        const p=verge.profile(z);
        if (!p || p.clear<3.2) continue;
        pushThamCompact(p.median,z,thamCompSp[i%thamCompSp.length],.81);
        for (const dz of [-3,3]) {
          const at=verge.profile(z+dz);
          if (at && at.clear>2.8) pushThamShrub(at.median,z+dz,.02,1.3,.56,1.77,.25,.51,.19);
        }
      }
      buildJayaRear(ctx,{...sarM,green:matSbxGreen,gold:matHeliYel},publicRows,blocked);
      // Central landmarks can run before or after the street renderer.
      // Submit once per batch, not once per pot or as a second mesh.
      if (ctx.streetStreamer?.enqueueShrubs) {
        for (let i=0;i<publicRows.length;i+=256)
          ctx.streetStreamer.enqueueShrubs('thamrin-verge-'+(i/256),publicRows.slice(i,i+256));
      } else (window.__EXTRA_SHRUBS ||= []).push(...publicRows);
    }
  }
}
