import { sarinahSignature } from './sarinah-anjungan.js';
import { thamrinVerge } from '../streetscape/thamrin-verge.js';
import * as THREE from 'three';
import { buildPlazaBII, buildBawaslu } from './thamrin-plaza-bii.js';
import { mkOfficialLogoMat, mountLogoOnEdge, mountLogoOnFrame, mountLogoFlushOnRing, pickEdgeFacing } from './official-logos.js';
import { put3DText } from './text-3d.js';
import { buildThamrinJaya } from './thamrin-jaya.js';
import { tubeBetween } from '../arch/tectonic-kernel.js';

/**
 * Curated metadata & real-world heights for Wave 3: Mid-Thamrin Protocol Corridor.
 * Exported and spread into `PETOJO_CURATION` in `osm-buildings.js`.
 */
export const THAMRIN_CORRIDOR_CURATION = {
  w97550317:   { n: 'Sarinah Thamrin · Podium & Plaza (Revitalisasi 2022)', h: 16.5, st: 3, t: 'commercial', own: true, note: 'Sarinah Thamrin (1962 / Revitalisasi 2022): pusat perbelanjaan modern pertama Indonesia dengan podium layar aluminium motif anyaman emas-krem, amfiteater plaza terbuka, relief sejarah Bung Karno, & logo skrip merah resmi Sarinah.' },
  w1514023978: { n: 'Sarinah Thamrin · Menara Utama (1962)', h: 53, st: 3, t: 'commercial', own: true, note: 'Menara Utama Sarinah (14 lantai, 53 m, Jl. M.H. Thamrin No. 11): monolit modernis 1962 berkisi vertikal putih-krem bersih & atap overstek datar lebar.' },
  w483591630:  { n: 'Hotel Sari Pacific Jakarta, Autograph Collection · Podium', h: 14, st: 3, t: 'hotel', own: true, note: 'Podium, porte-cochère melengkung beraksen Gigi Balang Betawi, & Sari Delicatessen Hotel Sari Pacific Jakarta (Jl. M.H. Thamrin No. 6).' },
  w483591629:  { n: 'Hotel Sari Pacific Jakarta, Autograph Collection (18 Lantai)', h: 63, st: 3, t: 'hotel', own: true, note: 'Hotel Sari Pacific Jakarta, Autograph Collection (18 lantai, 63 m): fasad pita horizontal krem-sampanye klasik Thamrin & branding resmi Autograph Collection.' },
  w120691313:  { n: 'Menara Cakrawala (Skyline Building)', h: 63, st: 3, t: 'office', own: true, note: 'Menara Cakrawala / Skyline Building (1974, 18 lantai, Jl. M.H. Thamrin No. 9): 18 lapis sabuk beton putih horizontal kantilever, layar LED raksasa, & ritel Starbucks/Subway.' },
  w658653977:  { n: 'Djakarta Theater XXI · Skyline Complex', h: 16, st: 3, t: 'commercial', own: true, note: 'Djakarta Theater XXI di kompleks Menara Cakrawala Thamrin: fasad rusuk vertikal arang gelap & papan cahaya emas Djakarta Theater XXI.' },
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
  w122140863:  { n: 'Kedutaan Besar Perancis untuk Indonesia', h: 18, st: 3, t: 'embassy', own: true, note: 'Kedutaan Besar Perancis (Jl. M.H. Thamrin No. 20): arsitektur kontemporer batu kapur-krem berkisi vertikal aluminium & kompleks diplomasi.' },
  w481722154:  { n: 'Institut Français d\'Indonésie (IFI Thamrin)', h: 12, st: 3, t: 'commercial', own: true, note: 'Institut Français d\'Indonésie (IFI) di kompleks Kedubes Perancis Jl. M.H. Thamrin No. 20: galeri budaya, perpustakaan, & auditorium kaca.' },
  w120691326:  { n: 'Kedutaan Besar Jepang untuk Indonesia', h: 28, st: 3, t: 'embassy', own: true, note: 'Kedutaan Besar Jepang (Jl. M.H. Thamrin Kav. 24): paviliun diplomatik modernis putih berkolonade kisi beton dalam & pelataran protokol.' },
  w120691348:  { n: 'Plaza Bank Index Thamrin', h: 49, st: 3, t: 'office', own: true, note: 'Plaza Bank Index (Jl. M.H. Thamrin Kav. 57): menara perkantoran kaca biru-zamrud berdenah-H dengan spandrel perak & mahkota cahaya.' },
  w120691346:  { n: 'Wisma Geha Thamrin', h: 20, st: 3, t: 'office', own: true, note: 'Wisma Geha (Jl. Timor No. 25 / pojok Thamrin): perkantoran modernis klasik putih bersirip peneduh horizontal.' },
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
  const matPoolCyan   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1aa6b7, roughness: 0.14, metalness: 0.18 }), 'tcPlCyn',  { scale: 0.30, wetK: 0.08 });
  const matSolarPv    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x122645, roughness: 0.18, metalness: 0.42 }), 'tcSolPv',  { scale: 0.34, wetK: 0.12 });
  const matOrangeStar = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4981c, roughness: 0.32, metalness: 0.18 }), 'tcOrgSt',  { scale: 0.36, wetK: 0.14 });

  const matThamBlueG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1b4668, roughness: 0.06, metalness: 0.18, ...w1PO }), 'tcBluG', { floorH: 3.7, bayW: 2.1, envBoost: 1.85, nightLit: 1.15 });
  const matThamDarkG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1a2632, roughness: 0.06, metalness: 0.16, ...w1PO }), 'tcDrkG', { floorH: 3.6, bayW: 2.1, envBoost: 1.72, nightLit: 1.25 });
  const matHotelWarmG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2a343d, roughness: 0.07, metalness: 0.14, ...w1PO }), 'tcHotG', { floorH: 3.3, bayW: 2.0, envBoost: 1.65, nightLit: 1.75, warmTint: true });
  const matLippoSkyG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1e6ea8, roughness: 0.05, metalness: 0.22, ...w1PO }), 'tcLipG', { floorH: 3.8, bayW: 2.1, envBoost: 2.02, nightLit: 1.15 });

  /* Custom Woven Golden-Tan Bamboo/Rattan Anyaman Screen Shader for Sarinah 2022 Podium (1:1 sarinah_new_0.jpg!) */
  const matSarinahAnyaman = patch(new THREE.MeshStandardMaterial({ color: 0xb99d6b, roughness: 0.42, metalness: 0.34 }), 'sarinahAnyaman', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
      { vec2 _auv = vec2((vWPos.x + vWPos.z) * 1.45, vWPos.y * 1.45);
        float _afw = max(fwidth(_auv.x), fwidth(_auv.y));
        float _afade = 1.0 - smoothstep(0.14, 0.38, _afw);
        float _w1 = abs(fract(_auv.x + _auv.y) - 0.5);
        float _w2 = abs(fract(_auv.x - _auv.y) - 0.5);
        float _weave = mix(0.86, 0.62 + 0.38 * smoothstep(0.08, 0.26, min(_w1, _w2)), _afade);
        float _slit = 1.0 - 0.55 * (1.0 - smoothstep(0.06, 0.12, abs(fract((vWPos.x + vWPos.z) * 0.18) - 0.5))) * _afade;
        diffuseColor.rgb *= _weave * _slit; }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.42, 0.28, 0.10) * smoothstep(0.06, 0.65, uNight) * 0.55;`);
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

  /* ============================================================================
     1) SARINAH THAMRIN (w97550317 Podium + w1514023978 53m Tower — 1:1 FOTO 2022 sarinah_new_0.jpg!)
        - Podium: woven golden-tan anyaman aluminum screen over dark vertical window slits, stepped open entrance plaza,
          crisp white canopy flanked by paired square white columns, & REAL OFFICIAL RED CURSIVE `Sarinah` LOGO (`sarinah.png`)!
        - Tower (1962): off-white cream vertical fin grid + glazed corners + wide flat cantilevered top roof slab!
     ============================================================================ */
  addDet('w97550317', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const POD = 16.5;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 1.2), fid);
    /* Recessed dark-glass ground floor gallery (1.2 -> 6.8 m) */
    LMK.put(matThamDarkG, ext([scaleR(ring, 0.965)], 1.2, 6.8), fid);
    LMK.put(matSarPureW,  ext([scaleR(ring, 1.008)], 6.4, 7.6), fid); // crisp white entrance canopy fascia ribbon
    /* Iconic woven golden-tan Anyaman perforated screen wrapping levels 2-3 (7.6 -> 15.8 m, sarinah_new_0.jpg!) */
    LMK.put(matSarinahAnyaman, ext([scaleR(ring, 0.996)], 7.6, POD - 0.6), fid);
    for (const e of edges(ring, 12)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 3.2; s < e.l - 2.5; s += 6.2) {
        LMK.put(matThamDarkG, box(e.fr, s, -0.32 * outS, 8.2, 1.35, 6.8, 0.45), fid); // dark vertical window slits breaking anyaman
      }
      for (let s = 2.5; s < e.l - 2.0; s += 7.5) {
        LMK.put(matSarPureW, box(e.fr, s, -0.52 * outS, 1.2, 0.68, 6.4, 0.68), fid); // slender cream ground columns
      }
    }
    /* Public Skydeck is only the west side of the podium; east remains a
       conventional service roof. Keep the tower footprint and escape routes open. */
    LMK.put(matSarPureW, ext([scaleR(ring, 1.012)], POD - 0.6, POD + 0.35), fid);
    const fSky = frame(-440, 448, Math.PI/2);
    LMK.put(matPromGran,box(fSky,0,0,POD+.35,71,.23,16),fid);
    for(const s of [-1,1]) {
      LMK.put(matAndesite,box(fSky,s*29.4,6.9,POD+.58,9.6,.55,1.45),fid);
      LMK.put(matLeafL,box(fSky,s*29.4,6.9,POD+1.13,9.3,.12,1.19),fid);
      LMK.put(matMcdWood,box(fSky,s*29.4,5.65,POD+.85,6.4,.12,.50),fid);
    }
    for(let u=-31;u<=31;u+=4.4) {
      LMK.put(matDarkRib,box(fSky,u,7.76,POD+.59,.065,1.16,.07),fid);
    }
    for(const y of [POD+.72,POD+1.69])LMK.put(matDarkRib,box(fSky,0,7.76,y,69,.072,.072),fid);

    /* Anjungan meets the west doors, not a fake relief wall. The restored
       relief is indoors; the sign outside is physical lettering on fascia. */
    const fAnj = frame(-451.5, 427.5, Math.PI/2);
    LMK.put(matPromGran, box(fAnj, 0, 0.82, -0.12, 38.6, 3.09, 1.47), fid);
    LMK.put(matSarPureW, box(fAnj, 0, 1.00, 6.50, 36.5, 1.08, 4.0), fid);
    for(const s of [-1,1]) {
      LMK.put(matSarPureW,box(fAnj,s*17.3,2.3,2.97,.58,3.7,.6),fid);
    }
    LMK.put(matMcdCrim,sarinahSignature(-454.54,6.65,427.5,4.8,.12),fid);
  });

  addDet('w1514023978', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const POD = 16.5, H = 53.0;
    LMK.put(matThamDarkG, ext([scaleR(ring, 0.980)], POD, H - 1.8), fid);
    /* Crisp 1962 cream-white modernist vertical fin grid & horizontal floor spandrels (sarinah_new_0.jpg!) */
    for (let y = POD; y < H - 1.2; y += 3.25) {
      LMK.put(matSarCream, ext([scaleR(ring, 1.004)], y, y + 0.92), fid);
    }
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.4; s < e.l - 2.0; s += 2.8) {
        LMK.put(matSarCream, box(e.fr, s, -0.26 * outS, POD, 0.54, H - POD - 1.2, 0.62), fid);
      }
      /* Solid modernist white corner structural panels flanking the glazed corner bays */
      LMK.put(matSarPureW, box(e.fr, 3.4, -0.30 * outS, POD, 2.2, H - POD - 1.2, 0.72), fid);
      LMK.put(matSarPureW, box(e.fr, e.l - 3.4, -0.30 * outS, POD, 2.2, H - POD - 1.2, 0.72), fid);
    }
    /* Iconic wide flat projecting cantilevered roof cornice overhang + articulated Sarinah 1962 Skydeck & MEP Roof! */
    LMK.put(matSarPureW, ext([scaleR(ring, 1.055)], H - 1.5, H), fid);
    putHollowParapet(matSarPureW, scaleR(ring, 1.050), H, H + 1.05, fid, 0.55);
    addTowerRooftopMEP(ring, cx, cz, H, fid, { archetype: 'modernist_mep', pentH: 3.4, pentMat: matSarCream, antenna: false });
    if (fid >= 0) Object.assign(FT[fid], { top: H + 4, hTxt: '53 m (14 lantai, Heritage 1962)', hSrc: 'Sarinah Thamrin (Revitalisasi 2022): podium anyaman emas-krem, huruf timbul 3D merah SARINAH, amfiteater plaza, & menara 1962 putih-krem.' });
  });

  /* ============================================================================
     2) HOTEL SARI PACIFIC JAKARTA, AUTOGRAPH COLLECTION (w483591630 Podium + w483591629 63m Tower)
        - Classic 18-story champagne-cream horizontal hotel slab + Betawi Gigi Balang crown detail
        - Curved grand porte-cochère facing Jl. Thamrin (-X) + REAL OFFICIAL `Autograph Collection` + SARI PACIFIC signage!
     ============================================================================ */
  addDet('w483591630', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const POD = 14.0;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.005)], 0, 1.6), fid);
    /* Recessed glass core (0.980) + opaque stone spandrels (1.002) — zero w1PO occlusion! */
    LMK.put(matHotelWarmG, ext([scaleR(ring, 0.980)], 1.6, POD - 0.8), fid);
    LMK.put(matSariChamp,  ext([scaleR(ring, 1.002)], 1.6, 3.4), fid);
    LMK.put(matSariChamp,  ext([scaleR(ring, 1.002)], 6.6, 8.2), fid);
    LMK.put(matSariChamp,  ext([scaleR(ring, 1.002)], 11.2, POD - 0.8), fid);
    LMK.put(matSarPureW,   ext([scaleR(ring, 1.014)], POD - 0.8, POD + 0.4), fid);
    putHollowParapet(matSarPureW, scaleR(ring, 1.014), POD + 0.2, POD + 1.15, fid, 0.55);
    LMK.put(matRoofDeck,   ext([scaleR(ring, 0.96)], POD + 0.28, POD + 0.44), fid);
    /* Podium Rooftop Resort Swimming Pool + Teak Sun Deck (south wing atop Sari Pacific podium!) */
    const fSpPool = frame(cx + 4.5, cz + 26.0, 0);
    LMK.put(matMcdWood,  box(fSpPool, 0, 0, POD + 0.40, 16.5, 0.22, 24.0), fid);
    LMK.put(matSarPureW, box(fSpPool, 0, 0, POD + 0.60, 10.6, 0.18, 18.4), fid);
    LMK.put(matPoolCyan, box(fSpPool, 0, 0, POD + 0.68,  9.4, 0.14, 17.2), fid);
    for (let pz = -6.5; pz <= 6.5; pz += 3.25) {
      LMK.put(matSarPureW, box(fSpPool, -6.5, pz, POD + 0.62, 1.8, 0.34, 0.85), fid);
      LMK.put(matSarPureW, box(fSpPool,  6.5, pz, POD + 0.62, 1.8, 0.34, 0.85), fid);
    }
    /* East Podium Rooftop Landscaped Garden Deck, Atrium Skylights & Screened HVAC Chiller Plant (no bare white slab!) */
    const fSpEast = frame(cx + 15.0, cz - 8.0, 0);
    LMK.put(matMcdWood,   box(fSpEast,  0.0,  12.0, POD + 0.42, 18.0, 0.18, 22.0), fid);
    LMK.put(matLeafL,     box(fSpEast, -6.2,  12.0, POD + 0.56,  2.6, 0.72, 18.0), fid);
    LMK.put(matLeafL,     box(fSpEast,  6.2,  12.0, POD + 0.56,  2.6, 0.72, 18.0), fid);
    LMK.put(matSarPureW,  box(fSpEast,  0.0,  12.0, POD + 0.58,  7.6, 0.65, 13.5), fid);
    LMK.put(matThamBlueG, box(fSpEast,  0.0,  12.0, POD + 1.18,  6.6, 0.22, 12.4), fid);
    /* North-East Screened HVAC Chiller Enclosure + 3 Cooling Drums */
    LMK.put(matDarkRib,   box(fSpEast,  0.0, -14.0, POD + 0.42, 16.5, 2.85, 13.0), fid);
    LMK.put(matMarvesAlu, box(fSpEast,  0.0, -14.0, POD + 3.25, 16.8, 0.24, 13.3), fid);
    for (const dxC of [-5.2, 0.0, 5.2]) {
      const [cxC, czC] = fSpEast.P(dxC, -25.5);
      LMK.put(matMarvesAlu, cyl(cxC, czC, POD + 0.42, 2.25, 1.65, 1.55, 10), fid);
      LMK.put(matDarkRib,   cyl(cxC, czC, POD + 2.60, 0.22, 1.35, 1.35, 10), fid);
    }
    /* Note: Iconic White Mushroom-Column Porte-Cochère is now built 1:1 on actual OSM canopy footprint `w657131798` in thamrin-precinct-detail.js! */
  });
  addDet('w483591629', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const POD = 14.0, H = 63.0;
    const obS = obbOf(ring);
    LMK.put(matHotelWarmG, ext([scaleR(ring, 0.976)], POD, H - 3.5), fid);
    for (let y = POD; y < H - 2.5; y += 3.1) {
      LMK.put(matSariChamp, ext([scaleR(ring, 1.008)], y, y + 1.15), fid);
    }
    /* Deep waffle-grid precast facade bays (step_103_shot_1!) */
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.4; s < e.l - 2.0; s += 3.6) {
        LMK.put(matSariChamp, box(e.fr, s, -0.34 * outS, POD, 0.78, H - POD, 0.68), fid);
      }
    }
    /* 1:1 `step_103_shot_1`: ICONIC BRIGHT CRIMSON-RED SLOPED MANSARD ROOF CROWN + TALL BEIGE REAR ELEVATOR SHAFT + CHILLERS! */
    LMK.put(matSariChamp, ext([scaleR(ring, 1.016)], H - 3.6, H + 0.6), fid);
    putHollowParapet(matSariChamp, scaleR(ring, 1.016), H + 0.2, H + 1.2, fid, 0.65);
    LMK.put(matRoofDeck, ext([scaleR(ring, 0.96)], H - 0.1, H + 0.35), fid);
    /* Stepped crimson-red sloped mansard crown penthouse with crisp standing-seam ribs & central skylight gallery (NOT flat red box!) */
    const fSariRf = frame(cx, cz, obS.a);
    const mL = Math.min(obS.L * 0.72, 58.0), mW = Math.min(obS.W * 0.66, 17.5);
    LMK.put(matSariRedRf, box(fSariRf, 0, 0, H + 0.35, mL, 2.2, mW), fid);
    LMK.put(matSariRedRf, box(fSariRf, 0, 0, H + 2.55, mL - 2.4, 2.0, mW - 2.2), fid);
    LMK.put(matRoofDeck,  box(fSariRf, 0, 0, H + 4.55, mL - 4.8, 0.35, mW - 4.4), fid);
    LMK.put(matSariRedRf, box(fSariRf, 0, -(mW - 4.4) * 0.46, H + 4.55, mL - 4.4, 1.35, 1.1), fid);
    LMK.put(matSariRedRf, box(fSariRf, 0,  (mW - 4.4) * 0.46, H + 4.55, mL - 4.4, 1.35, 1.1), fid);
    for (let du = -mL * 0.42; du <= mL * 0.42; du += 5.5) {
      LMK.put(matSariChamp, box(fSariRf, du, 0, H + 4.88, 0.24, 0.22, mW - 5.2), fid);
    }
    LMK.put(matThamBlueG, box(fSariRf, -6.0, 0, H + 4.92, 14.0, 0.72, 5.6), fid);
    /* Tall beige-cream rear elevator/MEP core tower rising above red mansard (`step_103_shot_1` upper-right!) */
    LMK.put(matSariChamp, box(fSariRf, mL * 0.32, 2.2, H + 0.35, 11.5, 9.8, 9.2), fid);
    LMK.put(matDarkRib,   box(fSariRf, mL * 0.32, 2.2, H + 10.15, 11.9, 0.28, 9.6), fid);
    /* Rooftop cooling drums flanking mansard */
    for (const du of [-mL * 0.42, mL * 0.44]) {
      const [rxC, rzC] = fSariRf.P(du, -2.5);
      LMK.put(matMarvesAlu, cyl(rxC, rzC, H + 0.35, 2.6, 1.85, 1.75, 10), fid);
    }
    addRimLed(matGoldLed, scaleR(ring, 1.018), H + 0.4, 0.32, fid);
    const sSariTop = mkOfficialLogoMat(ctx, 'autograph-collection', {
      mode: 'cutout', forceMonoColor: '#fff4d4',
      wPx: 1024, hPx: 300, glowCol: 'vec3(1.18, 0.98, 0.64)', nightGain: 2.25, dayGlow: 0.12,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.016), cx, cz, -1, 0, H - 1.9, 22, 5.2, sSariTop, {
      minL: 14, off: 0.22, label: 'Sari_Pacific_Top',
    });
    if (fid >= 0) Object.assign(FT[fid], { top: H + 11, hTxt: '63 m (18 lantai)', hSrc: 'Hotel Sari Pacific Jakarta, Autograph Collection: fasad waffle krem, mahkota atap merah ikonik, kolom payung putih, 3D SARI PACIFIC, & kolam podium.' });
  });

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

  /* Skyline Podium + Starbucks Skyline Corner Flagship + Burger King + Subway (w658653977, Perempatan Sarinah NE corner — 1:1 `step_94_shot_1`!) */
  addDet('w658653977', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 14.2;
    LMK.put(matAndesite, ext([scaleR(ring, 1.004)], 0, 0.6), fid);
    LMK.put(matDarkRib,  ext([scaleR(ring, 0.996)], 0.6, H - 1.4), fid);
    putHollowParapet(matSarPureW, scaleR(ring, 1.008), H - 1.4, H + 0.65, fid, 0.52);
    LMK.put(matRoofDeck, ext([scaleR(ring, 0.96)], H - 0.55, H - 0.08), fid);
    /* Articulated Skyline Podium Roofscape (skylight gallery, planter terrace strip, screened HVAC chillers & cooling drums!) */
    const fPodRf = frame(-438.0, 342.0, 0);
    LMK.put(matSarPureW,  box(fPodRf,  0.0,  0.0, H - 0.06, 16.0, 0.72, 10.5), fid);
    LMK.put(matThamBlueG, box(fPodRf,  0.0,  0.0, H + 0.64, 14.6, 0.22,  9.2), fid);
    LMK.put(matMcdWood,   box(fPodRf,  0.0, -7.8, H - 0.06, 20.0, 0.18,  3.2), fid);
    LMK.put(matLeafL,     box(fPodRf,  0.0, -8.2, H + 0.12, 18.0, 0.65,  1.6), fid);
    LMK.put(matMarvesAlu, box(fPodRf, 16.0, -4.0, H - 0.06, 11.0, 2.25,  8.0), fid);
    LMK.put(matDarkRib,   box(fPodRf, 16.0, -4.0, H + 2.18, 11.3, 0.22,  8.3), fid);
    for (const dxC of [12.5, 17.0, 21.5]) {
      const [cxC, czC] = fPodRf.P(dxC, 6.2);
      LMK.put(matMarvesAlu, cyl(cxC, czC, H - 0.06, 1.95, 1.45, 1.38, 10), fid);
      LMK.put(matDarkRib,   cyl(cxC, czC, H + 1.86, 0.20, 1.20, 1.20, 10), fid);
    }
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      /* Skip vertical fins along South/West branded signage faces (`Djakarta_Theater_XXI`, `Skyline LED`, `Starbucks`) -> ZERO fin-through-logo slicing! */
      const isSouthOrWestSignWall = (mz > cz + 3.0) || (mx < cx - 3.0);
      if (isSouthOrWestSignWall) continue;
      for (let s = 2.0; s < e.l - 1.4; s += 2.0) {
        LMK.put(matDarkCharc, box(e.fr, s, -0.22 * outS, 5.2, 0.34, H - 6.8, 0.46), fid);
      }
    }
    // SW Perempatan Sarinah Corner (-453.0, 355.0): STARBUCKS + BURGER KING + SUBWAY + CURVED SKYLINE LED (`step_94_shot_1`!)
    const fSky = frame(-453.0, 355.0, 0.0);
    // Double-height warm-lit Starbucks / Burger King / Subway glass retail frontage
    LMK.put(matHotelWarmG, box(fSky, 12.0, -0.4, 0.2, 24.5, 5.2, 1.2), fid);
    LMK.put(matHotelWarmG, box(fSky, -0.4, -9.5, 0.2,  1.2, 5.2, 18.5), fid);
    // Crisp WHITE architectural fascia canopy over Starbucks (`step_94_shot_1`: crisp white fascia + warm wood soffit + dark espresso trim!)
    LMK.put(matSarPureW, box(fSky,  5.8,  1.2, 5.45, 13.8, 1.15, 3.3), fid);
    LMK.put(matMcdWood,  box(fSky,  5.8,  1.1, 5.32, 13.0, 0.14, 2.9), fid);
    LMK.put(matSarPureW, box(fSky, -1.2, -9.5, 5.45,  3.3, 1.15, 22.0), fid);
    LMK.put(matMcdWood,  box(fSky, -1.1, -9.5, 5.32,  2.9, 0.14, 21.0), fid);
    // Burger King crimson-and-cream canopy extension east of Starbucks + Subway green-yellow awning (`step_94_shot_1`!)
    LMK.put(matMcdCrim,  box(fSky, 16.5,  1.2, 5.45,  7.6, 1.05, 3.1), fid);
    LMK.put(matSbxGreen, box(fSky, 23.8,  1.2, 5.45,  7.0, 1.05, 3.1), fid);
    LMK.put(matGoldLed,  box(fSky, 11.5,  2.72, 5.42, 26.5, 0.10, 0.12), fid);
    LMK.put(matGoldLed,  box(fSky, -2.72, -9.5, 5.42, 0.12, 0.10, 21.6), fid);
    // Iconic White-Framed Giant Skyline Digital Videotron perched cleanly above Starbucks canopy (`step_94_shot_1`!)
    LMK.put(matSarPureW, box(fSky,  6.5, -0.5, 6.7, 15.2, 7.6, 1.0), fid);
    LMK.put(matDarkRib,  box(fSky,  6.5,  0.02, 7.0, 14.4, 7.0, 0.25), fid);
    LMK.put(matSarPureW, box(fSky, -0.5, -7.5, 6.7,  1.0, 7.6, 15.2), fid);
    LMK.put(matDarkRib,  box(fSky, -1.02, -7.5, 7.0, 0.25, 7.0, 14.4), fid);
    const sSkyLed = mkOfficialLogoMat(ctx, null, {
      mode: 'cutout', wPx: 1024, hPx: 512, glowCol: 'vec3(0.95, 0.96, 1.05)', nightGain: 1.55, dayGlow: 0.42,
      extraDraw: (c, w, h) => {
        const g = c.createLinearGradient(0, 0, w, h);
        g.addColorStop(0, '#0a1e42'); g.addColorStop(0.55, '#0e4c8a'); g.addColorStop(1, '#00704a');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255, 199, 44, 0.94)'; c.fillRect(0, h * 0.80, w, h * 0.20);
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillStyle = '#ffffff'; c.font = '900 72px "Helvetica Neue", Arial, sans-serif';
        c.fillText('MENARA CAKRAWALA', 48, h * 0.28);
        c.fillStyle = '#bae6fd'; c.font = '800 42px "Helvetica Neue", Arial, sans-serif';
        c.fillText('STARBUCKS · BURGER KING · SUBWAY · XXI', 48, h * 0.54);
        c.fillStyle = '#0a1e42'; c.font = '900 38px "Helvetica Neue", Arial, sans-serif';
        c.fillText('SKYLINE BUILDING · JL. M.H. THAMRIN NO. 9', 48, h * 0.90);
      },
    });
    mountLogoOnFrame(ctx, fSky,  6.5,  0.18, 10.5, 14.0, 6.6, 0, sSkyLed, { label: 'Skyline_LED_S' });
    mountLogoOnFrame(ctx, fSky, -1.18, -7.5, 10.5, 14.0, 6.6, -Math.PI * 0.5, sSkyLed, { label: 'Skyline_LED_W' });
    // Authentic Official Starbucks Siren + `STARBUCKS` (white fascia), Burger King, & Subway logos (`public/logos/`!)
    const sSbx = mkOfficialLogoMat(ctx, 'starbucks', {
      mode: 'badge-text', title: 'STARBUCKS', bg: '#f6f8f5', fg: '#006241', accent: '#00704a', badgeFrac: 0.26,
      wPx: 1024, hPx: 256, glowCol: 'vec3(0.88, 1.08, 0.94)', nightGain: 2.05, dayGlow: 0.34,
    });
    const sBk = mkOfficialLogoMat(ctx, 'burger-king', {
      mode: 'badge-text', title: 'BURGER KING', bg: '#f9f0e2', fg: '#d62300', accent: '#ff8732', badgeFrac: 0.28,
      wPx: 768, hPx: 240, glowCol: 'vec3(1.15, 0.95, 0.74)', nightGain: 2.05, dayGlow: 0.32,
    });
    const sSub = mkOfficialLogoMat(ctx, 'subway', {
      mode: 'fascia', bg: '#006241', accent: '#ffc72c', wPx: 768, hPx: 220,
      glowCol: 'vec3(1.0, 0.98, 0.78)', nightGain: 2.00, dayGlow: 0.32,
    });
    mountLogoOnFrame(ctx, fSky,  5.6,  2.92, 6.08, 11.4, 1.48, 0, sSbx, { mat: matSarPureW, depth: 0.26, fid, label: 'Starbucks_Skyline_S' });
    mountLogoOnFrame(ctx, fSky, -2.92, -7.2, 6.08, 11.4, 1.48, -Math.PI * 0.5, sSbx, { mat: matSarPureW, depth: 0.26, fid, label: 'Starbucks_Skyline_W' });
    mountLogoOnFrame(ctx, fSky, 16.5,  2.88, 6.04,  7.4, 1.38, 0, sBk,  { mat: matMcdCrim, depth: 0.26, fid, label: 'BurgerKing_Skyline_S' });
    mountLogoOnFrame(ctx, fSky, 23.8,  2.88, 6.04,  6.8, 1.38, 0, sSub, { mat: matSbxGreen, depth: 0.26, fid, label: 'Subway_Skyline_S' });
    // Outdoor Starbucks emerald patio umbrellas, teak tables & red valet bollards on SW forecourt
    for (let ui = 0; ui < 4; ui++) {
      const [ux, uz] = fSky.P(2.5 + ui * 4.6, 4.4);
      LMK.put(matDarkRib,  cyl(ux, uz, 0.0, 2.45, 0.05, 0.06, 6), fid);
      LMK.put(ui < 2 ? matSbxGreen : matMcdCrim, box(fSky, 2.5 + ui * 4.6, 4.4, 2.38, 2.55, 0.14, 2.55), fid);
      LMK.put(matMcdWood,  cyl(ux, uz, 0.0, 0.78, 0.48, 0.48, 8), fid);
    }
    // Djakarta Theater XXI glowing golden marquee linking Skyline Podium to w118394238 Djakarta Theater Hall!
    const sXxi = mkOfficialLogoMat(ctx, 'xxi', {
      mode: 'badge-text', title: 'Djakarta Theater', bg: '#181a1f', fg: '#f4c83c', badgeFrac: 0.26,
      wPx: 1024, hPx: 256, glowCol: 'vec3(1.25, 1.02, 0.36)', nightGain: 2.25,
    });
    mountLogoOnFrame(ctx, fSky, 31.0, 0.65, 9.8, 16.0, 3.6, 0, sXxi, { mat: matDarkRib, depth: 0.55, fid, label: 'Djakarta_Theater_XXI' });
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

  /* 7C) Kedutaan Besar Perancis (w122140863, 18m) & Institut Français d'Indonésie / IFI (w481722154, 12m) */
  for (const [id, H] of [['w122140863', 18.0], ['w481722154', 12.0]]) {
    addDet(id, ({ r, fid, ring, cx, cz, scaleR }) => {
      LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 1.4), fid);
      LMK.put(matThamDarkG, ext([scaleR(ring, 0.976)], 1.4, H - 1.2), fid);
      for (let y = 1.4; y < H - 1.2; y += 3.6) LMK.put(matSarCream, ext([scaleR(ring, 1.002)], y, y + 1.05), fid);
      for (const e of edges(ring, 8)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.6; s < e.l - 1.2; s += 2.2) {
          LMK.put(matMarvesAlu, box(e.fr, s, -0.34 * outS, 1.4, 0.22, H - 2.6, 0.62), fid);
        }
      }
      putHollowParapet(matSarCream, scaleR(ring, 1.008), H - 1.2, H + 0.55, fid, 0.52);
      if (id === 'w122140863') {
        // Subtle French Tricolor diplomatic fascia emblem facing Jl. M.H. Thamrin (-X)
        const eW = pickEdgeFacing(edges, ring, cx, cz, -1, 0, 10);
        if (eW) {
          const fF = frame(eW.mx + eW.ox * 0.55, eW.mz + eW.oz * 0.55, Math.atan2(-eW.ox, eW.oz));
          LMK.put(matTjBlue,     box(fF, -1.6, 0, H - 3.0, 1.5, 2.2, 0.16), fid);
          LMK.put(matSarPureW,   box(fF,  0.0, 0, H - 3.0, 1.5, 2.2, 0.16), fid);
          LMK.put(matBawasluRed, box(fF,  1.6, 0, H - 3.0, 1.5, 2.2, 0.16), fid);
        }
      }
    });
  }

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
         Wisma Geha (w120691346, 20m), & Polsubsektor Sarinah (w1514023981, 7.5m) */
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
  addDet('w120691346', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 20.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 1.2), fid);
    LMK.put(matThamDarkG, ext([scaleR(ring, 0.976)], 1.2, H - 1.2), fid);
    for (let y = 1.2; y < H - 1.0; y += 3.4) LMK.put(matSarPureW, ext([scaleR(ring, 1.012)], y, y + 0.92), fid);
    putHollowParapet(matSarPureW, scaleR(ring, 1.010), H - 1.2, H + 0.5, fid, 0.48);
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
    const publicRows = [];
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
        publicRows.push([x,y-.04,z+i*1.11,(idx+i)*.17,1.04,i ? .67 : .80,1.07,
          ...tint,bloom?'shrubBloom':(i?'shrub':'shrubPucuk')]);
      }
    }
    function bench(x,z,side) {
      const f=frame(x,z,0);
      const solid=(material,u,v,y,w,h,d)=>LMK.put(material,box(f,u,v,y,w,h,d),-1);
      for (const v of [-.86,.86]) {
        solid(matDarkRib,0,v,.09,.57,.49,.09);
        solid(matDarkRib,side*.29,v,.48,.075,.69,.085);
        solid(matDarkRib,0,v,.77,.64,.055,.072);
      }
      for (const u of [-.20,0,.20]) solid(matMcdWood,u,0,.58,.18,.064,2.17);
      for (const y of [.85,1.025]) solid(matMcdWood,side*.24,0,y,.066,.14,2.17);
      for (const dz of [-.60,.60]) ctx.WORLD_ANCHORS?.seats?.push({
        x,y:.22,z:z+dz,yaw:side<0?0:Math.PI,kind:'thamrin',occ:-1,
      });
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

    // Sarinah: keep the open forecourt from becoming a second line of street
    // furniture. The longitudinal BRT/pedestrian approaches cross this space.
    for (const [px,pz,wx,lz] of [[-459.5,426,14.5,40],[-458.5,480,13.5,28],[-464.5,512,15,36]]) {
      LMK.put(matPromGran,box(frame(px,pz,0),0,0,.02,wx,.16,lz),-1);
    }
    for (let i=0;i<3;i++) {
      const f=frame(-454-i*1.15,427,0);
      LMK.put(i%2===0?matSarCream:matSariChamp,box(f,0,0,.18+i*.36,1.12,.36,26),-1);
      if (i===0) LMK.put(matGoldLed,box(f,-.58,0,.50,.06,.06,25.4),-1);
    }
    for (const [x,z,col] of [
      [-462.5,416,matSarPureW],[-462.5,424.5,matConeOrg],[-462.5,433,matSbxGreen],[-462.5,441.5,matSarPureW],
      [-457.5,486,matConeOrg],[-457.5,493.5,matSarPureW],[-455.5,504,matSbxGreen],
      [-455.5,512,matSarPureW],[-455.5,520,matConeOrg],
    ]) {
      if (!verge.available(x,z,1.55,1.55)) continue;
      LMK.put(matDarkRib,cyl(x,z,.16,.74,.09,.05,6),-1);
      LMK.put(matMcdWood,cyl(x,z,.90,.08,.62,.62,12),-1);
      LMK.put(matMcdAlu,cyl(x,z,.97,1.82,.035,.035,6),-1);
      LMK.put(col,cyl(x,z,2.48,.38,1.55,.14,12),-1);
      for (const [dx,dz] of [[-.91,0],[.91,0],[0,-.91],[0,.91]])
        LMK.put(matDarkRib,cyl(x+dx,z+dz,.16,.46,.22,.22,8),-1);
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
      // w28934575 separates the EV parking area from Gedung Jaya. Keep the
      // single hardstand west of the canal and below the north outbuildings.
      LMK.put(matPromGran, box(frame(-565, 316.5, 0), 0, 0, 0.02, 18, 0.12, 53), -1);
      /* Sleek green-and-white Voltron EV Charging Canopy + charger pedestals */
      const fEv = frame(-564.0, 304.0, 0);
      LMK.put(matSarPureW, box(fEv, 0, 0, 3.65, 14.0, 0.36, 5.2), -1);
      LMK.put(matSbxGreen, box(fEv, 0, 0, 3.95, 14.2, 0.18, 5.4), -1);
      for (const du of [-5.5, 0, 5.5]) {
        LMK.put(matMarvesAlu, cyl(-564.0 + du, 304.0, 0.14, 3.55, 0.14, 0.12, 6), -1);
        LMK.put(matSbxGreen,  box(fEv, du, 1.8, 0.14, 0.55, 1.45, 0.42), -1);
        LMK.put(matDarkRib,box(fEv,du,2.023,.94,.33,.43,.04),-1);
        LMK.put(matGoldLed,box(fEv,du,2.049,1.32,.24,.036,.022),-1);
        LMK.put(matGoldLed,box(fEv,du,1.25,3.59,2.2,.065,.14),-1);
        for (const side of [-1,1]) {
          LMK.put(matDarkRib,cyl(...fEv.P(du+side*.61,1.89),.14,.76,.075,.075,8),-1);
          LMK.put(matMcdGold,cyl(...fEv.P(du+side*.61,1.89),.68,.10,.082,.082,8),-1);
        }
      }
      for (const du of [-4.12,-1.38,1.38,4.12]) {
        LMK.put(matSbxGreen,box(fEv,du,5,.14,2.54,.024,5.1),-1);
        LMK.put(matDarkRib,box(fEv,du,2.91,.164,1.65,.13,.24),-1);
        LMK.put(matSarPureW,box(fEv,du,7.37,.164,2.35,.016,.096),-1);
      }
      for (const z of [296,312,325,337]) {
        const edge=frame(-572.05,z,0);
        LMK.put(matPromGran,box(edge,0,0,.14,1.95,.24,7.65),-1);
        for (let i=-3;i<=3;i++) pushThamShrub(-572.05,z+i,0,1.48,.86,1.38,.22,.47,.15);
      }
      /* Lush compact tropical tree grove around The Jaya Pub & Voltron parking forest (sat_thamrin_sarinah_core.png!) */
      let jIdx = 0;
      for (let jx = -624; jx <= -576; jx += 12.0) {
        for (let jz = 258; jz <= 362; jz += 13.0) {
          if (jx === -576 && jz >= 288 && jz <= 346) continue; // keep the west parking aisle clear
          pushThamCompact(jx + ((jIdx * 5) % 4), jz + ((jIdx * 7) % 4), thamCompSp[jIdx % thamCompSp.length], 0.94);
          if (jIdx % 2 === 0) pushThamShrub(jx + 2.8, jz + 2.0, jIdx * 0.4, 1.75, 0.72, 1.55, 0.22, 0.52, 0.18);
          jIdx++;
        }
      }
      /* Terra Charge EV Forecourt & Palm Garden north of Hotel Sari Pacific (x = -456..-420, z = 166..210) */
      for (let tx = -454; tx <= -426; tx += 9.5) {
        pushThamCompact(tx, 174.0, 'palem', 0.94);
        pushThamCompact(tx + 3.5, 198.0, 'ketapang_tier', 0.88);
        pushThamShrub(tx + 1.5, 184.0, 0, 1.55, 0.65, 1.8, 0.24, 0.52, 0.20);
      }

      // Central landmarks can run before or after the street renderer.
      // Submit once per batch, not once per pot or as a second mesh.
      if (ctx.streetStreamer?.enqueueShrubs) {
        for (let i=0;i<publicRows.length;i+=256)
          ctx.streetStreamer.enqueueShrubs('thamrin-verge-'+(i/256),publicRows.slice(i,i+256));
      } else (window.__EXTRA_SHRUBS ||= []).push(...publicRows);
    }
  }
}
