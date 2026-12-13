import { buildSarinahAnjungan } from './sarinah-anjungan.js';
import * as THREE from 'three';
import { pointInRing, distToRingBoundary } from '../arch/tectonic-kernel.js';
import { pickEdgeFacing } from './official-logos.js';
import { buildSkyeRooftop } from './skye-rooftop.js';
import { put3DText, put3DTextOnRing, put3DStandingSign, put3DTextOnArc, put3DBcaLogo, mk3DChannelMat } from './text-3d.js';
import {
  buildSlopedCurvedDrum, buildBowedFinFacade, buildAnchoredPorteCochere,
  buildSteppedArchitecturalMast, buildCorporateMonolithTotem,
  putMiteredBasePlinth, putMiteredParapetCrown, putRecessedFacadeRing,
  putTectonicColumn, putTectonicCanopy,
  putTectonicCosmoTownhouse, putTectonicGazebo,
} from './tectonic-grammar.js';

/**
 * Curated metadata & real-world heights for Thamrin CFD Super-Corridor Showcase:
 * - Thamrin City Superblock (Mall + Rotunda + Cosmo Park rooftop village + Cosmo Mansion/Residence + Ascott + Thamrin Residences)
 * - Menara BCA (230 m RTKL chamfered glass tower + SKYE circular crown + 3D BCA lettering)
 * - Indonesia-1 North (303 m) & South (306 m) Twin Supertalls (Mercurio Design Lab)
 * - Fifty Seven Promenade (Sky57 201.6 m & City57 130 m + 82 m Skybridge Pool)
 * - North Thamrin Heritage & Protocol: Gereja Santa Theresia (1934), Sekolah Santa Theresia, Parkir Sarinah, Oil Center, Artotel
 * All `own: true` so ZERO Stage-2 wireframe ghosts or generic OSM balok ever appear!
 */
export const THAMRIN_CFD_SHOWCASE_CURATION = {
  w121706055: { n: 'Thamrin City Mall & Cosmo Park Rooftop', h: 38.5, st: 3, t: 'commercial', own: true, note: 'Thamrin City (JaCC, DP Architects / Airmas Asri): pusat belanja batik & grosir modern dengan fasad atrium lengkung utara, rotunda kaca biru NE & SE, huruf 3D merah ThamrinCity, 3 menara lentera piramida emas, & komplek perumahan atap Cosmo Park (73 rumah klaster 2 lantai sesuai OSM, jalan lingkar ber-medali radial merah-krem, kolam laguna jembatan kayu, lapangan tenis utara-selatan & taman zig-zag!).' },
  w849812055: { n: 'Thamrin City · North Curved Skylight Arcade', h: 10.5, st: 3, t: 'commercial', own: true, note: 'Kanopi arkade skylight kaca hijau-biru melengkung di sepanjang drop-off utama utara Jl. H.M. Saleh Ishak.' },
  w849812054: { n: 'Thamrin City · North Main Porte-Cochere', h: 7.0, st: 3, t: 'commercial', own: true, note: 'Porte-cochere lobi utama utara 5-bay berusuk beton putih + jembatan pejalan kaki beratap menuju halte drop-off Jl. H.M. Saleh Ishak.' },
  w849812056: { n: 'Cosmo Terrace · Thamrin City', h: 158, st: 3, t: 'apartments', own: true, note: 'Cosmo Terrace Thamrin City (158 m): menara apartemen putih ber-kisi terakota & mahkota pergola beton bertingkat 2 + sky-garden atap.' },
  w849812058: { n: 'Cosmo Mansion · Thamrin City', h: 138, st: 3, t: 'apartments', own: true, note: 'Cosmo Mansion Thamrin City (138 m): menara hunian putih ber-balkon cekung dengan sabuk kaca mahkota & rangka baja piramida belah-ketupat putih 3D.' },
  w849812057: { n: 'Cosmo Residence · Thamrin City', h: 101, st: 3, t: 'apartments', own: true, note: 'Cosmo Residence Thamrin City (101 m): menara hunian L-shape krem-putih di sisi timur-selatan dengan penthouse louver tengah & 2 menara piramida sudut kembar.' },
  w121706082: { n: 'Hotel Ascott Jakarta', h: 87.5, st: 3, t: 'hotel', own: true, note: 'Ascott Jakarta (Jl. Kebon Kacang Raya No. 2): menara kembar U-shape batu abu-krem berbingkai jendela terakota oranye ikonik, mahkota portal terbuka putih, bundaran air mancur, paviliun piramida terakota, & huruf timbul 3D ASCOTT.' },
  w498751669: { n: 'Thamrin Residences · Podium & Lagoon Deck', h: 24.5, st: 3, t: 'apartments', own: true, note: 'Thamrin Residences (Jl. Thamrin Boulevard): podium parkir & dek resor tropis berisi kolam renang laguna, dek kayu, bar kolam, & 2 lapangan tenis.' },
  w849812136: { n: 'Thamrin Executive Residence · Podium', h: 31.5, st: 3, t: 'apartments', own: true, note: 'Podium Thamrin Executive Residence dengan dek kolam renang lap & dek kayu jati tepi Jl. Kebon Kacang.' },
  w849812135: { n: 'Thamrin Executive Residence Tower', h: 183, st: 3, t: 'apartments', own: true, note: 'Menara Thamrin Executive Residence (183 m): menara apartemen eksekutif putih-perak dengan sky-garden tengah & mahkota portal kembar.' },
  w122152146: { n: 'Grha Niaga Thamrin', h: 16, st: 3, t: 'office', own: true, note: 'Grha Niaga Thamrin (Jl. Kebon Melati / barat Thamrin Residences): gedung perkantoran & komersial modern krem-kaca.' },
  w849812138: { n: 'Alamanda Tower · Thamrin Residences', h: 146, st: 3, t: 'apartments', own: true, note: 'Alamanda Tower Thamrin Residences (42 lantai, 146 m).' },
  w849812142: { n: 'Edelweiss Tower · Thamrin Residences', h: 146, st: 3, t: 'apartments', own: true, note: 'Edelweiss Tower Thamrin Residences (42 lantai, 146 m).' },
  w849812140: { n: 'Bougenville Tower · Thamrin Residences', h: 146, st: 3, t: 'apartments', own: true, note: 'Bougenville Tower Thamrin Residences (42 lantai, 146 m).' },
  w849812141: { n: 'Daisy Tower · Thamrin Residences', h: 146, st: 3, t: 'apartments', own: true, note: 'Daisy Tower Thamrin Residences (42 lantai, 146 m).' },
  w849812139: { n: 'Crysant Tower · Thamrin Residences', h: 146, st: 3, t: 'apartments', own: true, note: 'Crysant Tower Thamrin Residences (42 lantai, 146 m).' },
  w492250605: { n: 'Menara BCA (Grand Indonesia)', h: 230, st: 3, t: 'office', own: true, note: 'Menara BCA (RTKL, 230 m, 56 lantai, Jl. M.H. Thamrin No. 1): menara kaca biru-toska chamfer ber-sirip perak, paviliun kubah kaca SKYE lantai 56 + spire, & huruf timbul 3D BCA.' },
  w851599145: { n: 'Indonesia-1 North Tower', h: 303, st: 3, t: 'office', own: true, note: 'Indonesia-1 North Tower (Mercurio Design Lab, 303 m): menara kembar supertall kaca sampanye-perak, skybridge kantilever bertingkat di tengah, & kubus mahkota kaca berisi atrium pahatan emas melayang.' },
  w851599144: { n: 'Indonesia-1 South Tower', h: 280, st: 3, t: 'office', own: true, note: 'Indonesia-1 South Tower (Mercurio Design Lab, 280 m): menara kembar supertall kaca sampanye-perak dengan mahkota kisi diagrid 3D & skybridge kantilever penghubung.' },
  w884084448: { n: 'Fifty Seven Promenade · Sky57 Tower', h: 201.6, st: 3, t: 'apartments', own: true, note: 'Sky57 Fifty Seven Promenade (Broadway Malyan, 201,6 m): menara residensial kaca sampanye dengan skybridge kolam renang 82 m.' },
  w884084449: { n: 'Fifty Seven Promenade · City57 Tower', h: 130, st: 3, t: 'apartments', own: true, note: 'City57 Fifty Seven Promenade (Broadway Malyan, 130 m): menara kondominium kembar terhubung skybridge ke Sky57.' },
  w485813982: { n: 'Gereja Katolik Santa Theresia Menteng (1934)', h: 24, st: 3, t: 'church', own: true, note: 'Gereja Santa Theresia Menteng (1934, J.Th. van Oyen, Cagar Budaya): gereja Art Deco kolonial berbentuk salib beratap pelana genteng terakota curam, 3 portal kaca patri, & menara lonceng putih bersalib emas.' },
  w127338668: { n: 'Sekolah Santa Theresia · Gedung B', h: 12, st: 3, t: 'school', own: true, note: 'Kompleks Sekolah Santa Theresia Menteng (Gedung B): sayap kolonial beratap genteng terakota mengelilingi lapangan hijau.' },
  w486500801: { n: 'TK Santa Theresia Menteng', h: 9.5, st: 3, t: 'kindergarten', own: true, note: 'TK Santa Theresia Menteng: paviliun sekolah heritage beratap genteng terakota.' },
  w486500803: { n: 'Sekolah Santa Theresia · Gedung A', h: 12, st: 3, t: 'school', own: true, note: 'Sekolah Santa Theresia Menteng (Gedung A): bangunan pendidikan heritage beratap genteng terakota.' },
  w1514023977:{ n: 'Gedung Parkir Sarinah Thamrin', h: 16, st: 3, t: 'parking', own: true, note: 'Gedung Parkir Bertingkat Sarinah (belakang Sarinah Thamrin): dek beton berkisi louver terbuka & parkiran atap.' },
  w120691386: { n: 'Oil Center · Pertamina Training & Consulting', h: 32, st: 3, t: 'office', own: true, note: 'Oil Center Thamrin (Jl. M.H. Thamrin Kav. 55): perkantoran modernis krem-biru tepat di selatan Sinarmas Land Plaza.' },
  /* ARTOTEL Thamrin (w317753794) owned canonically by kebon-sirih-hotels.js */
  w123620142: { n: 'AI Hotel Thamrin', h: 35, st: 3, t: 'hotel', own: true, note: 'AI Hotel Thamrin (Jl. Blora / Jl. M.H. Thamrin selatan Chubb Square): hotel butik modern fasad kaca & batu abu.' },
  w499209228: { n: 'Liberty Hotel Thamrin', h: 28, st: 3, t: 'hotel', own: true, note: 'Liberty Hotel Thamrin (Jl. Kendal / Thamrin Nine selatan): hotel butik krem-perunggu modern.' },
  w120827500: { n: 'Smart Hotel Thamrin', h: 45.5, st: 3, t: 'hotel', own: true, note: 'Smart Hotel Thamrin (Jl. M.H. Thamrin selatan Chubb Square): menara hotel modern 12 lantai putih-biru.' },
  /* Immediate Bundaran HI & Thamrin Nine neighboring buildings — bespoke own:true eliminating raw procedural blocks! */
  w276160438: { n: 'Menara BCA South Annex', h: 28, st: 3, t: 'office', own: true, note: 'Gedung Perkantoran Thamrin Selatan Menara BCA: fasad batu krem & kaca biru-perak ber-pilaster.' },
  w276160439: { n: 'Thamrin Commercial Pavilion', h: 14, st: 3, t: 'commercial', own: true, note: 'Paviliun Komersial Jl. M.H. Thamrin utara Thamrin Plaza: podium ritel kaca modern & taman atap.' },
  w120827473: { n: 'Thamrin Nine East Annex', h: 35, st: 3, t: 'office', own: true, note: 'Gedung Perkantoran Jl. M.H. Thamrin selatan UOB Plaza: menara kaca biru-baja & spandrel perak.' },
  w203858729: { n: 'Deutsche Bank Entrance Pavilion', h: 12, st: 3, t: 'office', own: true, note: 'Paviliun Lobi Timur Deutsche Bank Building (Jl. Imam Bonjol): kaca lobi modern & kanopi perak.' },
  w203858715: { n: 'Daun Muda Soulfood Menteng', h: 14, st: 3, t: 'restaurant', own: true, note: 'Daun Muda Menteng (Jl. Imam Bonjol / Wolter Monginsidi): vila kolonial tropis beratap genteng terakota & taman teduh.' },
  w338596271: { n: 'Seribu Rasa Menteng', h: 9, st: 3, t: 'restaurant', own: true, note: 'Seribu Rasa Menteng (Jl. H. Agus Salim): restoran tropis modern ber-kanopi kayu-batu & taman palem.' },
  w122140788: { n: 'Wisma Nusantara East Annex', h: 46, st: 3, t: 'office', own: true, note: 'Menara Perkantoran Timur Wisma Nusantara / Pullman: fasad modernis putih-biru ber-kisi horizontal.' },
  w120827523: { n: 'Gedung Tatapuri Thamrin', h: 45, st: 3, t: 'office', own: true, note: 'Gedung Tatapuri (Jl. Kebon Kacang / Thamrin Nine selatan): menara perkantoran modernis krem-kaca & parapet gelap.' },
  /* All Seasons Jakarta Thamrin (w120827522) owned canonically by kebon-sirih-hotels.js (zero duplicate shell!) */
  w499209227: { n: 'Asia Pro Building', h: 25, st: 3, t: 'office', own: true, note: 'Asia Pro Building (Jl. Kota Bumi / Thamrin Nine selatan): gedung kantor kaca biru-krem.' },
  w303431173: { n: 'Clay Hotel Jakarta', h: 25, st: 3, t: 'hotel', own: true, note: 'Clay Hotel Jakarta (Jl. Blora / Dukuh Atas): hotel butik modern putih-terakota.' },
};

export function initThamrinCfdShowcase(ctx) {
  const { frame } = ctx.LK;
  const {
    BID, FT, LMK, OCC, REC, ROADS, SLAB_CLIP, addFeat,
    addDet, archGlassPBR, archSolidPBR, box, centroid, cyl, edges, ext,
    goldM, hoverable, inRing, lbGlow, matAndesite, matDarkCharc, matLeafD, matLeafL,
    matWhiteClean, obbOf, orient, patch, pts2, rep, scene, spireM, stoneLM,
    w1Bronze, w1Champ, w1Green, w1PO, w1Pool, w1SkyGlass, woodLM,
  } = ctx;

  /* ---- Bespoke Photo-Verified PBR Materials (100% archSolidPBR / archGlassPBR / patch compliant!) ---- */
  const matTcCream    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.50, metalness: 0.05 }), 'tcShCrm', { scale: 0.34, wetK: 0.20 });
  const matTcWhite    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.42, metalness: 0.06 }), 'tcShWht', { scale: 0.32, wetK: 0.18 });
  const matTcTan      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd4be9c, roughness: 0.54, metalness: 0.06 }), 'tcShTan', { scale: 0.36, wetK: 0.22 });
  const matTcDark     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.42, metalness: 0.48 }), 'tcShDrk', { scale: 0.40, wetK: 0.18 });
  const matTcAlu      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9d1da, roughness: 0.26, metalness: 0.66 }), 'tcShAlu', { scale: 0.36, wetK: 0.14 });
  const matTcTerra    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa64632, roughness: 0.56, metalness: 0.06, side: THREE.DoubleSide }), 'tcShTer', { scale: 0.34, wetK: 0.22 });
  const matTcAsphalt  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.84, metalness: 0.04 }), 'tcShAsp', { scale: 0.46, wetK: 0.26 });
  const matTcLawn     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x347d38, roughness: 0.86, metalness: 0.02 }), 'tcShLwn', { scale: 0.52, wetK: 0.18 });
  const matTcGranite  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xccc8be, roughness: 0.68, metalness: 0.05 }), 'tcShGrn', { scale: 0.38, wetK: 0.22 });
  const matTcRoofDeck = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2bdb2, roughness: 0.72, metalness: 0.04 }), 'tcRfDk',  { scale: 0.42, wetK: 0.22 });
  const matTcBrickRed = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8d3d35, roughness: 0.74, metalness: 0.04 }), 'tcBrkR',  { scale: 0.44, wetK: 0.24 });
  const matTcWood     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x996b3d, roughness: 0.62, metalness: 0.04 }), 'tcShWd',  { scale: 0.42, wetK: 0.22 });
  const matTcCourt    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x206094, roughness: 0.72, metalness: 0.04 }), 'tcShCrt', { scale: 0.46, wetK: 0.20 });
  const matTcStripeR  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd02626, roughness: 0.40, metalness: 0.14 }), 'tcStpR',  { scale: 0.38, wetK: 0.18 });
  const matTcStripeO  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe87b1e, roughness: 0.40, metalness: 0.14 }), 'tcStpO',  { scale: 0.38, wetK: 0.18 });
  const matTcStripeY  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe8b824, roughness: 0.40, metalness: 0.14 }), 'tcStpY',  { scale: 0.38, wetK: 0.18 });
  const matTcStripeB  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1b6cc4, roughness: 0.40, metalness: 0.16 }), 'tcStpB',  { scale: 0.38, wetK: 0.18 });
  const matTcStripeG  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x289246, roughness: 0.42, metalness: 0.12 }), 'tcStpG',  { scale: 0.38, wetK: 0.18 });
  const matBougainv   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb6285a, roughness: 0.80, metalness: 0.02 }), 'tcBoug',  { scale: 0.56, wetK: 0.16 });
  const matMrtBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0c4a8a, roughness: 0.34, metalness: 0.32 }), 'tcMrtB',  { scale: 0.36, wetK: 0.16 });
  const matMrtGreen   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x189656, roughness: 0.38, metalness: 0.22 }), 'tcMrtG',  { scale: 0.36, wetK: 0.16 });
  const matCanalWall  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8a877e, roughness: 0.78, metalness: 0.04 }), 'tcCnlW',  { scale: 0.42, wetK: 0.28 });
  const matCosmoRoof  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x664636, roughness: 0.60, metalness: 0.06, side: THREE.DoubleSide }), 'tcCmRf', { scale: 0.34, wetK: 0.22 });
  const matTcOchre    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc98a32, roughness: 0.46, metalness: 0.14 }), 'tcOch',   { scale: 0.34, wetK: 0.20 });
  const matTcCrimson  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7b2029, roughness: 0.48, metalness: 0.08 }), 'tcCrm',   { scale: 0.34, wetK: 0.20 });
  const matAscottStn  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd3d1ca, roughness: 0.46, metalness: 0.06 }), 'tcAscS',  { scale: 0.32, wetK: 0.18 });
  const matAscottOrg  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc96c38, roughness: 0.50, metalness: 0.08 }), 'tcAscO',  { scale: 0.34, wetK: 0.20 });
  const matAscottNavy = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x15355a, roughness: 0.28, metalness: 0.24 }), 'tcAscNv', { scale: 0.30, wetK: 0.14 });
  const matTcGreyBelt = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c636c, roughness: 0.52, metalness: 0.14 }), 'tcGryBt', { scale: 0.36, wetK: 0.22 });
  const matCourtGrn   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x266b42, roughness: 0.74, metalness: 0.04 }), 'tcCrtG',  { scale: 0.44, wetK: 0.20 });
  const matBargeOrg   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe05822, roughness: 0.44, metalness: 0.22 }), 'tcBrgO',  { scale: 0.36, wetK: 0.22 });
  const matAscottG    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2b6e78, roughness: 0.06, metalness: 0.22, ...w1PO }), 'tcAscG', { floorH: 3.4, bayW: 1.9, envBoost: 1.92, nightLit: 1.55, warmTint: true });
  const matTcGreenG   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x234c48, roughness: 0.06, metalness: 0.20, ...w1PO }), 'tcGrnG', { floorH: 3.35, bayW: 2.0, envBoost: 1.82, nightLit: 1.62, warmTint: true });
  const ROOF_PARK_CARS = []; // Shared with ground PARK_CARS InstancedMesh (supports per-instance Y!)

  const matTcRotundaG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1e6da6, roughness: 0.05, metalness: 0.24, ...w1PO }), 'tcRotG', { floorH: 3.6, bayW: 2.0, envBoost: 2.08, nightLit: 1.45, warmTint: true });
  const matBcaGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1c4a5e, roughness: 0.05, metalness: 0.26, ...w1PO }), 'tcBcaG', { floorH: 3.8, bayW: 2.0, envBoost: 2.15, nightLit: 1.25 });
  const matInd1Glass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x866d42, roughness: 0.06, metalness: 0.28, ...w1PO }), 'tcIn1G', { floorH: 4.0, bayW: 2.1, envBoost: 2.08, nightLit: 1.22, warmTint: true });
  const matResWarmG   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x263440, roughness: 0.07, metalness: 0.16, ...w1PO }), 'tcResG', { floorH: 3.3, bayW: 2.0, envBoost: 1.72, nightLit: 1.68, warmTint: true });
  const matChurchG    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x3b4f78, roughness: 0.10, metalness: 0.12, ...w1PO }), 'tcChG',  { floorH: 4.5, bayW: 1.6, envBoost: 1.50, nightLit: 1.85, warmTint: true });

  /* ---- True 3D Extruded Illuminated Channel Letter Materials ---- */
  const mat3dRed   = mk3DChannelMat(patch, rep, 'tc3dRed', 0xd81f24, 'vec3(1.52, 0.22, 0.18)', { dayGlow: 0.26, nightGlow: 2.05 });
  const mat3dWhite = mk3DChannelMat(patch, rep, 'tc3dWht', 0xf6f7fa, 'vec3(1.22, 1.20, 1.16)', { dayGlow: 0.22, nightGlow: 1.90 });
  const mat3dGold  = mk3DChannelMat(patch, rep, 'tc3dGld', 0xe6be54, 'vec3(1.36, 1.06, 0.40)', { dayGlow: 0.24, nightGlow: 1.95, metalness: 0.54 });
  const mat3dBca   = mk3DChannelMat(patch, rep, 'tc3dBca', 0x1668d4, 'vec3(0.45, 0.92, 1.75)', { dayGlow: 0.26, nightGlow: 2.15 });

  const matWarmLed = patch(new THREE.MeshStandardMaterial({ color: 0xfff0cc, roughness: 0.20, emissive: 0xffce72, emissiveIntensity: 0.08 }), 'tcShWLd', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.28, 0.96, 0.42) * (0.05 + 1.45 * uNight);');
  });
  const matCoolLed = patch(new THREE.MeshStandardMaterial({ color: 0xe6f6ff, roughness: 0.18, emissive: 0x72c8ff, emissiveIntensity: 0.08 }), 'tcShCLd', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.55, 1.08, 1.65) * (0.06 + 1.55 * uNight);');
  });

  /* Mitered concave-safe hollow parapet helper (zero corner box stubs, zero coplanar z-fighting!) */
  const putHollowParapet = (mat, ring, y0, y1, fid, thick = 0.68) => {
    LMK.put(mat, ctx.LK.hollowParapet(ring, y0, y1, 0.0, thick), fid);
  };
  const pushRoofTriW = (arr, a, b, c) => {
    const e1x = b[0] - a[0], e1z = b[2] - a[2], e2x = c[0] - a[0], e2z = c[2] - a[2];
    if (e1z * e2x - e1x * e2z < 0) arr.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
    else                           arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };
  const pushRoofQuadW = (arr, a, b, c, d) => { pushRoofTriW(arr, a, b, c); pushRoofTriW(arr, a, c, d); };
  const mkVertMesh = (verts) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    return g;
  };
  const addPitchedRoof = (fr, u0, u1, v0, v1, yEave, ridgeH, ridgeAlongU, roofMat, wallMat, fid) => {
    const toW = (u, v, y) => { const [wx, wz] = fr.P(u, v); return [wx, y, wz]; };
    const uM = (u0 + u1) * 0.5, vM = (v0 + v1) * 0.5, yTop = yEave + ridgeH;
    const rv = [], ev = [];
    if (ridgeAlongU) {
      const a0 = toW(u0, v0, yEave), a1 = toW(u1, v0, yEave), b0 = toW(u0, v1, yEave), b1 = toW(u1, v1, yEave);
      const r0 = toW(u0, vM, yTop),  r1 = toW(u1, vM, yTop);
      pushRoofQuadW(rv, a0, a1, r1, r0);
      pushRoofQuadW(rv, r0, r1, b1, b0);
      ev.push(...a0, ...b0, ...r0, ...a1, ...r1, ...b1);
    } else {
      const a0 = toW(u0, v0, yEave), a1 = toW(u0, v1, yEave), b0 = toW(u1, v0, yEave), b1 = toW(u1, v1, yEave);
      const r0 = toW(uM, v0, yTop),  r1 = toW(uM, v1, yTop);
      pushRoofQuadW(rv, a0, r0, r1, a1);
      pushRoofQuadW(rv, r0, b0, b1, r1);
      ev.push(...a0, ...r0, ...b0, ...a1, ...b1, ...r1);
    }
    LMK.put(roofMat, mkVertMesh(rv), fid);
    if (wallMat) LMK.put(wallMat, mkVertMesh(ev), fid);
  };
  /* True 4-sided hipped roof helper (authentic modern tropical Jakarta cluster roofs!) */
  const addHippedRoof = (fr, u0, u1, v0, v1, yEave, ridgeH, roofMat, fid) => {
    const toW = (u, v, y) => { const [wx, wz] = fr.P(u, v); return [wx, y, wz]; };
    const du = u1 - u0, dv = v1 - v0, yTop = yEave + ridgeH;
    const inset = Math.min(du, dv) * 0.28;
    const a0 = toW(u0, v0, yEave), a1 = toW(u1, v0, yEave), b1 = toW(u1, v1, yEave), b0 = toW(u0, v1, yEave);
    const rv = [];
    if (du >= dv) {
      const r0 = toW(u0 + inset, (v0 + v1) * 0.5, yTop), r1 = toW(u1 - inset, (v0 + v1) * 0.5, yTop);
      pushRoofQuadW(rv, a0, a1, r1, r0);
      pushRoofQuadW(rv, r0, r1, b1, b0);
      pushRoofTriW(rv, a0, r0, b0);
      pushRoofTriW(rv, a1, b1, r1);
    } else {
      const r0 = toW((u0 + u1) * 0.5, v0 + inset, yTop), r1 = toW((u0 + u1) * 0.5, v1 - inset, yTop);
      pushRoofQuadW(rv, a0, r0, r1, b0);
      pushRoofQuadW(rv, r0, a1, b1, r1);
      pushRoofTriW(rv, a0, a1, r0);
      pushRoofTriW(rv, b0, r1, b1);
    }
    LMK.put(roofMat, mkVertMesh(rv), fid);
  };
  /* Point-in-ring & min edge distance invariant check so ZERO rooftop elements can ever float outside a polygon! */
  const distToRingEdge = (ring, px, pz) => {
    let best = 1e9;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
      const d = Math.hypot(px - (a[0] + t * dx), pz - (a[1] + t * dz));
      if (d < best) best = d;
    }
    return best;
  };
  /* Reusable fenced blue-in-green tennis court builder (Cosmo Park, Thamrin Residences, Ascott!) */
  const addTennisCourt = (cx, cz, y0, ang, W, D, fid, opts = {}) => {
    const fC = frame(cx, cz, ang);
    const greenBorder = opts.greenBorder !== false;
    const courtMat = opts.allGreen ? matCourtGrn : matTcCourt;
    const iW = W * 0.80, iD = D * 0.72;
    if (greenBorder) LMK.put(matCourtGrn, box(fC, 0, 0, y0, W, 0.14, D), fid);
    LMK.put(courtMat,   box(fC, 0, 0, y0 + 0.08, iW, 0.12, iD), fid);
    /* Crisp white tennis court markings (baselines, sidelines, service boxes, center line) */
    LMK.put(matTcWhite, box(fC, 0, -iD * 0.46, y0 + 0.18, iW * 0.92, 0.04, 0.16), fid);
    LMK.put(matTcWhite, box(fC, 0,  iD * 0.46, y0 + 0.18, iW * 0.92, 0.04, 0.16), fid);
    LMK.put(matTcWhite, box(fC, -iW * 0.46, 0, y0 + 0.18, 0.16, 0.04, iD * 0.92), fid);
    LMK.put(matTcWhite, box(fC,  iW * 0.46, 0, y0 + 0.18, 0.16, 0.04, iD * 0.92), fid);
    LMK.put(matTcWhite, box(fC, -iW * 0.24, 0, y0 + 0.18, 0.14, 0.04, iD * 0.74), fid);
    LMK.put(matTcWhite, box(fC,  iW * 0.24, 0, y0 + 0.18, 0.14, 0.04, iD * 0.74), fid);
    LMK.put(matTcWhite, box(fC, 0, 0, y0 + 0.18, iW * 0.48, 0.04, 0.14), fid);
    /* Center net + posts */
    LMK.put(matTcDark,  box(fC, 0, 0, y0 + 0.20, 0.10, 0.92, iD * 0.96), fid);
    LMK.put(matTcWhite, box(fC, 0, 0, y0 + 1.08, 0.12, 0.12, iD * 0.96), fid);
    /* 4-sided perimeter dark steel fence posts, rails & 4 tall court floodlights */
    const fH = 3.2;
    const hw = W * 0.49, hd = D * 0.49;
    for (const sgn of [-1, 1]) {
      LMK.put(matTcDark, box(fC, 0, sgn * hd, y0 + fH, W, 0.12, 0.12), fid);
      LMK.put(matTcDark, box(fC, 0, sgn * hd, y0 + fH * 0.5, W, 0.08, 0.08), fid);
      LMK.put(matTcDark, box(fC, sgn * hw, 0, y0 + fH, 0.12, 0.12, D), fid);
      LMK.put(matTcDark, box(fC, sgn * hw, 0, y0 + fH * 0.5, 0.08, 0.08, D), fid);
      for (let u = -hw; u <= hw + 0.1; u += W / 5) LMK.put(matTcDark, cyl(...fC.P(u, sgn * hd), y0, fH, 0.06, 0.06, 5), fid);
      for (let v = -hd + D / 3; v < hd - 0.1; v += D / 3) LMK.put(matTcDark, cyl(...fC.P(sgn * hw, v), y0, fH, 0.06, 0.06, 5), fid);
    }
    for (const su of [-hw * 0.85, hw * 0.85]) for (const sv of [-hd, hd]) {
      const [lx, lz] = fC.P(su, sv);
      LMK.put(matTcAlu,   cyl(lx, lz, y0, 7.6, 0.08, 0.12, 6), fid);
      LMK.put(matCoolLed, box(fC, su, sv * 0.94, y0 + 7.5, 0.95, 0.34, 0.22), fid);
    }
  };
  /* Articulated Botanical Royal/Tropical Palm (arched 2-segment fronds + ringed crownshaft — ZERO Lego flat blades!) */
  const addPalm = (x, z, y0, H, fid) => {
    LMK.put(stoneLM, cyl(x, z, y0, 0.42, 0.56, 0.50, 8), fid);
    LMK.put(woodLM,  cyl(x, z, y0 + 0.42, H * 0.82, 0.22, 0.14, 7), fid);
    LMK.put(matLeafD, cyl(x, z, y0 + 0.42 + H * 0.80, H * 0.20, 0.15, 0.19, 7), fid); // green crownshaft!
    const yC = y0 + 0.42 + H;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + ((x * 0.17 + z * 0.13) % 0.8);
      const ca = Math.cos(a), sa = Math.sin(a);
      const p0 = new THREE.Vector3(x, yC - 0.12, z);
      const p1 = new THREE.Vector3(x + ca * 1.15, yC + 0.58 + (k % 2) * 0.18, z + sa * 1.15);
      const p2 = new THREE.Vector3(x + ca * 2.25, yC + 0.08 - (k % 2) * 0.22, z + sa * 2.25);
      const matF = k % 2 ? matLeafD : matLeafL;
      LMK.put(matF, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([p0, p1, p2]), 4, 0.18, 4), fid);
      const fLeaf = frame(x + ca * 1.35, z + sa * 1.35, a);
      LMK.put(matF, box(fLeaf, 0, 0, yC + 0.22, 1.45, 0.10, 0.52), fid);
    }
  };

  /* ============================================================================
     1) THAMRIN CITY MALL + CURVED NORTH ATRIUM + NE/SE ROTUNDAS + 100% OSM-EXACT COSMO PARK ROOFTOP (w121706055)
        Verified 1:1 against Google Maps Satellite z20 (`step_14/16/18/20/24/26.png`), drone aerials (`cosmo_drone1/6/9/10.jpg`),
        and exterior photos (`cosmo_mansion.png`, `tc_ext1.jpg`, `tc_ext2.jpg`):
        - Warm travertine-concrete base roof deck (kills dark charcoal tar void!)
        - Monumental curved North Atrium facade (bronze-louver glass center, white slit-window bays, crimson diamond accents,
          golden-ochre piers, flush 3D red `ThamrinCity`, flanked by 3 full-height golden-ochre pyramidal lantern towers!)
        - Hero NE Blue-Glass Rotunda (`-1090, 1178`) + golden-orange fluted wall + grounded standing 3D red `ThamrinCity`
        - Fixed SE Blue-Glass Rotunda (`-1111.5, 1305.5`) with grounded standing 3D red `ThamrinCity` on stone planter pedestal
          (ZERO overlap with marquee/glass!), framed tenant boxes above, & flush west cheek rainbow louvers
        - ALL 63 real OSM `REC.p` Cosmo Park townhouses + 10 satellite-verified east poolside townhouses = 73 exact homes
        - Parallax-corrected asphalt loop streets with alternating B&W curbs, yellow dashes & 4 sunburst brick-red plazas
        - N-S Blue-in-Green Tennis Court + Zig-Zag Diamond Promenade (5 palm planters, 5 bench alcoves, reflecting pond!)
        - S-Curved Turquoise Lagoon Pool + Timber Footbridge + North Striped Gazebo + South Ochre Pavilion + 3-Story Clubhouse Link
          + Grand Cream-Stone East Plaza w/ Octagonal Blue Fountain + SE Cross-Pathed Roof Garden + Exact SW Helical Ramp Drum!
     ============================================================================ */
  addDet('w121706055', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 38.5;
    /* 1. Grounded mitered base plinth + recessed retail ground floor + recessed louvered parking envelope */
    putMiteredBasePlinth(LMK, ctx.LK, { plinth: matAndesite, coping: matTcCream }, ring, 0, 1.8, fid, { outBot: 0.32, outTop: 0.12 });
    putRecessedFacadeRing(LMK, ctx.LK, {
      wall: matTcCream, slab: matTcCream, glass: matResWarmG,
    }, ring, cx, cz, 1.8, 7.6, fid, {
      floorH: 5.8, bayW: 7.6, recess: 0.58, spandrelH: 1.05, pierW: 0.92, cornerPierW: 1.48, minEdge: 10.0, openingMode: 'none',
    });
    putRecessedFacadeRing(LMK, ctx.LK, {
      wall: matTcCream, slab: matTcTan, trim: matTcWhite, glass: matTcDark,
    }, ring, cx, cz, 7.6, H - 1.2, fid, {
      floorH: 3.85, bayW: 7.4, recess: 0.72, spandrelH: 1.48, pierW: 0.88, cornerPierW: 1.42, minEdge: 10.0, openingMode: 'none', eyebrowEvery: 2, eyebrowOut: 0.22,
    });
    /* Mitered concave-safe parapet, coping cap & warm travertine-concrete roof deck (NO MORE BLACK TAR VOID!) */
    putMiteredParapetCrown(LMK, ctx.LK, {
      parapet: matTcWhite, coping: matTcCream, roof: matTcRoofDeck,
    }, ring, H, 1.35, fid, { wallThick: 0.78, corniceOut: 0.34, copingOut: 0.16, copingH: 0.24 });
    /* High steel anti-fall perimeter safety fence anchored directly into coping cap + neat perimeter shrub buffer */
    for (const e of edges(ring, 4.0)) {
      const vFence = 0.39;
      LMK.put(matTcDark, box(e.fr, e.l * 0.5, vFence, H + 3.45, e.l, 0.10, 0.10), fid);
      LMK.put(matTcDark, box(e.fr, e.l * 0.5, vFence, H + 2.45, e.l, 0.08, 0.08), fid);
      for (let s = 1.5; s < e.l - 0.8; s += 5.5) {
        LMK.put(matTcDark, box(e.fr, s, vFence, H + 1.45, 0.10, 2.08, 0.10), fid);
      }
      LMK.put(matLeafD, box(e.fr, e.l * 0.5, 1.48, H + 0.02, Math.max(0.8, e.l - 0.8), 0.72, 1.35), fid);
    }

    /* ---- 1A-NORTH) MONUMENTAL CURVED NORTH MAIN ATRIUM FACADE (cosmo_drone6.jpg & step_26.png 1:1!) ---- */
    {
      /* Exact chord alignment (+0.123 rad) matching w121706055 curved north wall (-1279.5,1168 -> -1223,1175) so BOTH wings sit 100% symmetrically flush! */
      const fNA = frame(-1253.5, 1174.4, 0.123);
      LMK.put(matTcRotundaG, box(fNA, 0, -1.35, 10.4, 25.5, 25.2, 2.8), fid);
      for (let yL = 11.6; yL <= 35.0; yL += 1.35) {
        LMK.put(matTcDark, box(fNA, 0, -2.85, yL, 26.2, 0.34, 0.45), fid);
      }
      for (let uM = -12.0; uM <= 12.0; uM += 4.0) {
        LMK.put(matTcAlu, box(fNA, uM, -2.75, 10.4, 0.28, 25.2, 0.42), fid);
      }
      /* Symmetrical white vertical slit-window masonry wings flanking the curved atrium + golden-ochre piers + crimson relief panels */
      for (const sd of [-1, 1]) {
        const vCurve = -2.25; // steps slightly forward on curved flanks so neither east nor west wing buries inside the curved wall!
        LMK.put(matTcWhite, box(fNA, sd * 21.0, vCurve, 10.4, 16.8, 26.8, 3.2), fid);
        for (let k = -2; k <= 2; k++) {
          LMK.put(matTcDark, box(fNA, sd * 21.0 + k * 2.7, vCurve - 1.68, 14.5, 0.92, 15.2, 0.32), fid);
        }
        LMK.put(matTcWhite,   box(fNA, sd * 21.0, vCurve - 1.65, 31.0, 17.2, 6.0, 0.55), fid);
        LMK.put(matTcOchre,   box(fNA, sd * 30.8, vCurve - 0.85, 7.6, 4.0, 30.8, 3.4), fid);
        LMK.put(matTcCrimson, box(fNA, sd * 45.5, vCurve - 3.60, 8.2, 13.5, 14.2, 2.2), fid);
        LMK.put(matTcOchre,   box(fNA, sd * 54.0, vCurve - 5.20, 7.6, 3.8, 30.8, 2.8), fid);
      }
      /* Flush architectural header fascia + bold 3D red mixed-case `ThamrinCity` cleanly centered inside header (ZERO overhang!) */
      LMK.put(matTcWhite, box(fNA, 0, -2.95, 35.1, 30.8, 4.35, 0.72), fid);
      LMK.put(matTcDark,  box(fNA, 0, -3.32, 35.55, 27.6, 0.30, 0.22), fid);
      const [naX, naZ] = fNA.P(0, -3.38);
      put3DText(LMK, mat3dRed, 'ThamrinCity', naX, 35.72, naZ, -fNA.v[0], -fNA.v[1], 2.48, 0.42, fid, 0.12, 0.22);
    }

    /* ---- 1A-NE) HERO NE BLUE-GLASS ROTUNDA & GOLDEN-ORANGE FLUTED WING (x=-1090, z=1178 — cosmo_mansion.png bottom-left!) ---- */
    {
      const nxR = -1089.5, nzR = 1178.0;
      const neAng = -0.68; // points dead NE toward Jl. H.M. Saleh Ishak / Jl. Thamrin Boulevard corner!
      /* Bright golden-orange fluted facade bay immediately west of NE Rotunda (proud of north wall!) */
      const fNeOrg = frame(-1115.5, 1164.0, 0.16);
      LMK.put(matTcOchre, box(fNeOrg, 0, -1.6, 7.6, 23.0, 29.8, 3.2), fid);
      for (let u = -9.5; u <= 9.5; u += 3.8) {
        LMK.put(matTcWhite, box(fNeOrg, u, -3.25, 7.6, 0.95, 29.8, 0.48), fid);
      }
      /* NE Blue-Glass Cylindrical Rotunda Atrium (R = 15.2 m — sits PROUD of the 14.5 m OSM circular lobe!) */
      LMK.put(matTcRotundaG, cyl(nxR, nzR, 5.2, 21.8, 15.2, 15.2, 28), fid);
      for (let k = 0; k < 18; k++) {
        const a = neAng - 1.65 + (k / 17) * 3.30;
        LMK.put(matTcAlu, cyl(nxR + Math.cos(a) * 15.42, nzR + Math.sin(a) * 15.42, 5.2, 21.8, 0.16, 0.16, 6), fid);
      }
      for (const ym of [9.6, 14.0, 18.4, 22.8, 26.8]) {
        LMK.put(matTcAlu, new THREE.TorusGeometry(15.42, 0.22, 6, 28).rotateX(Math.PI * 0.5).translate(nxR, ym, nzR), fid);
      }
      LMK.put(matTcWhite,    cyl(nxR, nzR, 27.0, 0.95, 15.9, 15.9, 28), fid);
      LMK.put(matTcRoofDeck, cyl(nxR, nzR, 27.85, 0.25, 15.0, 15.0, 26), fid);
      /* Sweeping Curved Ground Entrance Marquee + Stone Planter Pedestal Wall + Grounded Standing 3D Red `ThamrinCity` (ZERO overlap!) */
      LMK.put(matTcWhite,   cyl(nxR, nzR, 4.75, 1.55, 16.9, 16.9, 30), fid);
      LMK.put(matWarmLed,   cyl(nxR, nzR, 4.65, 0.12, 16.1, 16.1, 28), fid);
      LMK.put(matTcGranite, cyl(nxR, nzR, -0.15, 1.98, 17.8, 17.8, 30), fid);
      LMK.put(matLeafD,     cyl(nxR, nzR,  1.82, 0.50, 17.0, 17.0, 28), fid);
      put3DTextOnArc(LMK, mat3dRed, matTcDark, 'ThamrinCity', nxR, 1.98, nzR, 17.45, neAng, 1.95, 0.42, fid, { track: 0.10, railH: 0.22 });
    }

    /* ---- 1A-SE) HERO SE MAIN ROTUNDA ENTRANCE (x=-1111.5, z=1305.5 — 1:1 tc_ext1.jpg & tc_ext2.jpg!) ---- */
    {
      const rx = -1111.5, rz = 1305.5;
      const fRot = frame(rx, rz, -0.22); // +v points SSE toward Jl. Thamrin Boulevard entrance!
      const rotCenterAng = Math.atan2(fRot.v[1], fRot.v[0]);

      /* Deep crimson curved architectural backing wall behind rotunda */
      LMK.put(matTcCrimson, cyl(rx - 2.6, rz - 4.2, 11.5, 18.0, 19.2, 19.2, 26), fid);
      LMK.put(matTcCream,   cyl(rx - 2.6, rz - 4.2, 29.4, 0.55, 19.55, 19.55, 26), fid);

      /* Recessed Blue-Glass Cylindrical Rotunda Atrium (R = 18.0 m — sits cleanly PROUD of the 17.4 m SE OSM circular lobe!) */
      LMK.put(matTcRotundaG, cyl(rx, rz, 6.2, 21.0, 18.0, 18.0, 32), fid);
      for (let k = 0; k < 22; k++) {
        const a = -0.35 + (k / 21) * (Math.PI + 0.70);
        LMK.put(matTcAlu, cyl(rx + Math.cos(a) * 18.24, rz + Math.sin(a) * 18.24, 6.2, 21.0, 0.18, 0.18, 6), fid);
      }
      for (const ym of [10.4, 14.6, 18.8, 23.0, 26.8]) {
        LMK.put(matTcAlu, new THREE.TorusGeometry(18.24, 0.24, 6, 32).rotateX(Math.PI * 0.5).translate(rx, ym, rz), fid);
      }
      /* Overhanging beveled aluminum rotunda rim deck + recessed upper cream drum + coping */
      LMK.put(matTcAlu,   cyl(rx, rz, 26.95, 0.68, 18.75, 18.75, 32), fid);
      LMK.put(matTcCream, cyl(rx, rz, 27.55, 8.45, 16.60, 16.60, 28), fid);
      LMK.put(matTcTan,   cyl(rx, rz, 35.85, 0.85, 17.10, 17.10, 28), fid);
      put3DTextOnArc(LMK, mat3dGold, matTcDark, "GOLD'S GYM", rx, 27.64, rz, 18.42, rotCenterAng, 1.98, 0.42, fid, { track: 0.12, railH: 0.22 });

      /* Sweeping Curved White Entrance Marquee Canopy (R = 21.35 m, y = 4.90..6.90 m) + Framed Tenant Sign Boxes */
      LMK.put(matTcDark,     cyl(rx, rz, 0.0, 4.88, 17.6, 17.6, 26), fid);
      LMK.put(matTcRotundaG, cyl(rx, rz, 0.2, 4.65, 18.1, 18.1, 26), fid);
      LMK.put(matTcWhite,    cyl(rx, rz, 4.90, 2.02, 21.35, 21.35, 32), fid);
      LMK.put(matTcCream,    new THREE.TorusGeometry(21.38, 0.18, 6, 32).rotateX(Math.PI * 0.5).translate(rx, 6.92, rz), fid);
      LMK.put(matWarmLed,    cyl(rx, rz, 4.78, 0.14, 20.30, 20.30, 30), fid);
      for (let c = 0; c < 6; c++) {
        const angC = 0.32 + (c / 5) * 2.15;
        putTectonicColumn(LMK, ctx.LK, { plinth: matAndesite, shaft: matTcWhite, capital: matTcAlu },
          rx + Math.cos(angC) * 20.2, rz + Math.sin(angC) * 20.2, 0.05, 4.90, 0.34, fid);
      }
      const tenantMats = [matTcStripeO, matTcStripeR, matTcWhite, matTcStripeB, matTcStripeY, matTcStripeG];
      for (let t = 0; t < 6; t++) {
        const angT = 0.56 + t * 0.34;
        const tx = rx + Math.cos(angT) * 21.42, tz = rz + Math.sin(angT) * 21.42;
        const fT = frame(tx, tz, angT - Math.PI * 0.5);
        LMK.put(matTcDark,     box(fT, 0, 0, 5.20, 2.75, 1.52, 0.32), fid);
        LMK.put(tenantMats[t], box(fT, 0, 0.14, 5.28, 2.48, 1.32, 0.20), fid);
      }
      /* 1:1 tc_ext1.jpg & tc_ext2.jpg: Grounded Curved Stone Planter Wall + Hedges + Standing 3D Red `ThamrinCity` BELOW Marquee (ZERO overlap!) */
      LMK.put(matTcGranite, cyl(rx, rz, -0.15, 2.05, 23.10, 23.10, 32), fid);
      LMK.put(matTcCream,   new THREE.TorusGeometry(23.12, 0.14, 6, 32).rotateX(Math.PI * 0.5).translate(rx, 1.92, rz), fid);
      LMK.put(matLeafD,     cyl(rx, rz, 1.92, 0.58, 22.35, 22.35, 30), fid);
      LMK.put(matBougainv,  cyl(rx, rz, 2.04, 0.46, 22.70, 22.70, 30), fid);
      put3DTextOnArc(LMK, mat3dRed, matTcDark, 'ThamrinCity', rx, 2.08, rz, 22.85, rotCenterAng, 2.38, 0.48, fid, { track: 0.10, railH: 0.24 });

      /* Paved Arrival Apron + Striped Stalls + Grand Entry Staircase w/ Handrails */
      LMK.put(matTcAsphalt, box(fRot, -2.0, 32.5, 0.04, 56.0, 0.14, 19.5), fid);
      LMK.put(matTcGranite, box(fRot, -2.0, 23.6, 0.08, 48.0, 0.18, 4.5), fid);
      for (let st = 0; st < 6; st++) {
        LMK.put(matTcGranite, box(fRot, -19.0, 20.2 + st * 0.9, 0.10 + (5 - st) * 0.35, 11.5, 0.38, 1.15), fid);
      }
      for (const sd of [-6.0, 6.0]) {
        LMK.put(matTcWhite, box(fRot, -19.0 + sd, 22.5, 0.10, 0.55, 2.35, 5.8), fid);
        LMK.put(matTcAlu,   box(fRot, -19.0 + sd, 22.5, 2.48, 0.14, 0.10, 5.6), fid);
      }

      /* Right Wing: Recessed Blue-Glass Cantilevered Box Grounded on Tectonic Pilotis + Smooth Pier Ramp */
      LMK.put(matTcRotundaG, box(fRot, 22.0, 11.2, 7.2, 16.0, 10.4, 11.0), fid);
      LMK.put(matTcAlu,      box(fRot, 22.0, 11.2, 6.65, 17.0, 0.62, 12.0), fid);
      LMK.put(matTcAlu,      box(fRot, 22.0, 11.2, 17.60, 17.2, 0.68, 12.2), fid);
      for (const yt of [10.6, 14.1]) LMK.put(matTcAlu, box(fRot, 22.0, 11.2, yt, 16.6, 0.24, 11.6), fid);
      for (let mu = 14.2; mu <= 29.8; mu += 3.9) LMK.put(matTcAlu, box(fRot, mu, 16.95, 7.2, 0.24, 10.4, 0.38), fid);
      for (const [pu, pv] of [[15.2, 15.8], [28.8, 15.8], [28.8, 6.8]]) {
        putTectonicColumn(LMK, ctx.LK, { plinth: matAndesite, shaft: matTcCream, capital: matTcAlu },
          ...fRot.P(pu, pv), 0.0, 6.85, 0.44, fid, { square: true });
      }
      {
        const [rAx, rAz] = fRot.P(24.5, 26.5);
        const [rBx, rBz] = fRot.P(42.5,  2.5);
        const rLen = Math.hypot(rBx - rAx, rBz - rAz), rRise = 9.2;
        const rPitch = Math.atan2(rRise, rLen), rSlopeL = Math.hypot(rLen, rRise);
        const fRamp = frame((rAx + rBx) * 0.5, (rAz + rBz) * 0.5, Math.atan2(rBz - rAz, rBx - rAx));
        LMK.put(matTcAsphalt, new THREE.BoxGeometry(rSlopeL, 0.72, 7.8).rotateZ(rPitch).rotateY(fRamp.ry).translate(fRamp.cx, 0.55 + rRise * 0.5, fRamp.cz), fid);
        for (const sv of [-3.75, 3.75]) {
          const [px, pz] = fRamp.P(0, sv);
          LMK.put(matTcWhite, new THREE.BoxGeometry(rSlopeL, 1.12, 0.42).rotateZ(rPitch).rotateY(fRamp.ry).translate(px, 1.25 + rRise * 0.5, pz), fid);
        }
        for (const frac of [0.22, 0.52, 0.82]) {
          const uP = (frac - 0.5) * rLen, yDeck = 0.55 + frac * rRise;
          for (const sv of [-2.8, 2.8]) {
            putTectonicColumn(LMK, ctx.LK, { plinth: matAndesite, shaft: matTcCream, capital: matTcWhite }, ...fRamp.P(uP, sv), 0.0, yDeck, 0.36, fid, { square: true });
          }
        }
      }
    }

    /* ---- 1B) EAST THAMRIN BOULEVARD MAIN DROP-OFF LOBBY (TECTONIC CANOPY + MIXED-CASE 3D `ThamrinCity`!) ---- */
    {
      const fEastC = frame(-1069.5, 1219.0, 0.14 - Math.PI * 0.5);
      putTectonicCanopy(LMK, ctx.LK, {
        fascia: matTcWhite, soffit: matWarmLed, steel: matTcDark,
      }, fEastC, 0, 0, 5.2, 28.0, 7.2, fid, { dir: 1, fasciaH: 0.88, support: 'columns', yGround: 0 });
      const [eX, eZ] = fEastC.P(0, 6.85);
      put3DStandingSign(LMK, mat3dRed, matTcDark, 'ThamrinCity', eX, 6.12, eZ, fEastC.v[0], fEastC.v[1], 2.15, 0.44, fid, { track: 0.10 });
    }

    /* ---- 1C) 3 REAL FULL-HEIGHT GOLDEN-OCHRE PYRAMIDAL LANTERN TOWERS (EXACT OSM GAPS — cosmo_drone1/6/9.jpg & step_26.png!) ---- */
    for (const [tx, tz, angT, fullShaft] of [
      [-1297.5, 1170.5, 0.32, true],  // West Curved Atrium Lantern Pier (between w849812068 & w849812069!)
      [-1216.5, 1182.5, -0.22, true], // East Curved Atrium Lantern Pier (between w849812060 & w849812063!)
      [-1356.5, 1150.0, 0.14, false], // NW Corner Lantern Tower (beside Cosmo Terrace, cosmo_drone1.jpg!)
    ]) {
      if (!inRing(tx, tz, ring)) continue;
      const fTur = frame(tx, tz, angT);
      if (fullShaft) {
        /* Full-height articulated ochre & glass stair/lantern shaft rising up the curved north facade (cosmo_drone6.jpg!) */
        LMK.put(matTcCream,    box(fTur, 0, -2.0, 7.6, 8.8, H - 7.6, 5.2), fid);
        LMK.put(matTcRotundaG, box(fTur, 0, -4.5, 8.4, 4.4, H - 9.4, 0.65), fid);
        for (let yB = 10.0; yB < H - 1.5; yB += 3.6) {
          LMK.put(matTcOchre, box(fTur, -3.4, -4.4, yB, 2.1, 1.4, 0.85), fid);
          LMK.put(matTcOchre, box(fTur,  3.4, -4.4, yB, 2.1, 1.4, 0.85), fid);
        }
      }
      /* Grounded roof pedestal + recessed square dark clerestory windows + crisp cream eave cornice (cosmo_drone9.jpg!) */
      LMK.put(matTcCream, box(fTur, 0, 0, H - 0.25, 8.8, 3.25, 8.8), fid);
      for (let kw = -2.4; kw <= 2.4; kw += 2.4) {
        LMK.put(matTcDark, box(fTur, kw, -4.42, H + 0.95, 1.25, 1.45, 0.25), fid);
        LMK.put(matTcDark, box(fTur, kw,  4.42, H + 0.95, 1.25, 1.45, 0.25), fid);
        LMK.put(matTcDark, box(fTur, -4.42, kw, H + 0.95, 0.25, 1.45, 1.25), fid);
        LMK.put(matTcDark, box(fTur,  4.42, kw, H + 0.95, 0.25, 1.45, 1.25), fid);
      }
      LMK.put(matTcWhite, box(fTur, 0, 0, H + 2.95, 9.4, 0.55, 9.4), fid);
      /* Authentic 2-tone muted warm-ochre & cream truncated 4-slope pyramid + recessed square skylight well (step_26.png!) */
      LMK.put(matTcOchre, new THREE.CylinderGeometry(2.5, 5.2, 7.6, 4).rotateY(Math.PI * 0.25 - angT).translate(tx, H + 3.45 + 3.8, tz), fid);
      LMK.put(matTcCream, new THREE.CylinderGeometry(3.4, 4.4, 2.2, 4).rotateY(Math.PI * 0.25 - angT).translate(tx, H + 6.8, tz), fid);
      LMK.put(matTcWhite, box(fTur, 0, 0, H + 11.05, 4.2, 0.52, 4.2), fid);
      LMK.put(matTcDark,  box(fTur, 0, 0, H + 11.45, 2.6, 0.22, 2.6), fid); // recessed skylight aperture!
      LMK.put(matTcAlu,   cyl(tx, tz, H + 11.55, 2.0, 0.08, 0.03, 6), fid);
    }

    /* ---- 1D) 100% OSM-EXACT COSMO PARK ROOFTOP VILLAGE (63 REAL OSM TOWNHOUSES + 10 POOLSIDE + EXACT STREETS & AMENITIES!) ---- */
    {
      const ry = H;
      const CP_ANG = 0.145; // Exact Thamrin City south-block orientation (+8.3 deg, aligned 1:1 with OSM townhouses!)

      /* Exact parallax-corrected Cosmo Park rooftop street polylines running dead-center between ALL 73 townhouses! */
      const roofRoadPolys = [
        /* North Curved Street (between North Curve homes & Inner Cluster!) */
        [[-1334, 1166], [-1324, 1175], [-1304, 1189], [-1276, 1200], [-1245, 1204], [-1212, 1200], [-1192, 1193]],
        /* South Straight Street (between Inner Cluster & South 16-house row!) */
        [[-1336, 1244], [-1266, 1254.5], [-1196, 1265]],
        /* West Straight Street (between West row & Inner Cluster!) */
        [[-1334, 1152], [-1335, 1195], [-1336, 1244]],
        /* East Straight Street (between Inner Cluster & 10 East Poolside homes!) */
        [[-1191, 1184], [-1193.5, 1226], [-1196.5, 1272]],
      ];

      /* Helper: find nearest point on Cosmo Park rooftop road network for auto-orienting every OSM townhouse front/carport! */
      const nearestRoofRoad = (px, pz) => {
        let bestD2 = 1e12, bestX = px, bestZ = pz;
        for (const poly of roofRoadPolys) {
          for (let i = 0; i < poly.length - 1; i++) {
            const [ax, az] = poly[i], [bx, bz] = poly[i + 1];
            const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
            const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
            const qx = ax + dx * t, qz = az + dz * t;
            const d2 = (px - qx) * (px - qx) + (pz - qz) * (pz - qz);
            if (d2 < bestD2) { bestD2 = d2; bestX = qx; bestZ = qz; }
          }
        }
        return [bestX, bestZ, Math.sqrt(bestD2)];
      };

      /* 1D-i) COSMO PARK ASPHALT LOOP STREETS WITH ALTERNATING B&W KANSTIN CURBS, YELLOW DASHES & 4 SUNBURST PLAZAS! */
      const roadW = 6.6;
      for (const poly of roofRoadPolys) {
        for (let i = 0; i < poly.length - 1; i++) {
          const [ax, az] = poly[i], [bx, bz] = poly[i + 1];
          const segL = Math.hypot(bx - ax, bz - az);
          const angR = Math.atan2(bz - az, bx - ax);
          const fR = frame((ax + bx) * 0.5, (az + bz) * 0.5, angR);
          LMK.put(matTcAsphalt, box(fR, 0, 0, ry + 0.06, segL + 1.8, 0.14, roadW), fid);
          /* Alternating black-and-white kanstin curbs (cosmo_drone9.jpg 1:1!) */
          const nK = Math.max(2, Math.floor(segL / 2.2));
          const kStep = segL / nK;
          for (let k = 0; k < nK; k++) {
            const uK = -segL * 0.5 + (k + 0.5) * kStep;
            const matK = (k % 2 === 0) ? matTcWhite : matTcDark;
            for (const sv of [-roadW * 0.5 - 0.16, roadW * 0.5 + 0.16]) {
              LMK.put(matK, box(fR, uK, sv, ry + 0.14, kStep * 0.96, 0.18, 0.30), fid);
            }
            if (k % 2 === 0) {
              LMK.put(matTcStripeY, box(fR, uK, 0, ry + 0.19, kStep * 0.72, 0.03, 0.18), fid);
            }
          }
        }
      }
      /* 4 Iconic Radiating Sunburst Brick-Red & Charcoal Paving Plazas w/ Golden-Yellow Center Hubs (step_14/16 & cosmo_mansion.png!) */
      for (const [jx, jz, jR] of [[-1334, 1166, 7.6], [-1336, 1244, 8.2], [-1192, 1193, 7.6], [-1196, 1265, 6.8]]) {
        LMK.put(matTcGranite,  cyl(jx, jz, ry + 0.08, 0.16, jR + 0.6, jR + 0.6, 20), fid);
        LMK.put(matTcBrickRed, cyl(jx, jz, ry + 0.10, 0.17, jR, jR, 20), fid);
        for (let k = 0; k < 12; k++) {
          const fSp = frame(jx, jz, (k / 12) * Math.PI);
          LMK.put(k % 2 ? matTcDark : matTcGranite, box(fSp, 0, 0, ry + 0.12, jR * 1.94, 0.17, 0.82), fid);
        }
        LMK.put(matTcBrickRed, cyl(jx, jz, ry + 0.14, 0.16, jR * 0.44, jR * 0.44, 16), fid);
        LMK.put(matTcStripeY,  cyl(jx, jz, ry + 0.16, 0.17, 1.45, 1.45, 14), fid);
      }

      /* 1D-ii) EXACT N-S BLUE-IN-GREEN TENNIS COURT + ZIG-ZAG DIAMOND PROMENADE GARDEN (cosmo_drone10.jpg 1:1!) */
      {
        /* West half of exact OSM gap (-1289..-1255, z=1209..1244): N-S Tennis Court (players play along N-S!) */
        const tcAng = CP_ANG + Math.PI * 0.5;
        addTennisCourt(-1278.0, 1226.5, ry + 0.12, tcAng, 29.0, 15.6, fid);
        /* White covered viewing shelter + south basketball backboard inside court (cosmo_drone10.jpg!) */
        const fTc = frame(-1278.0, 1226.5, CP_ANG);
        LMK.put(matTcWhite, box(fTc, -8.8, 0.0, ry + 0.14, 2.2, 2.6, 5.8), fid);
        LMK.put(matTcRoofDeck, box(fTc, -8.8, 0.0, ry + 2.74, 2.6, 0.24, 6.4), fid);
        LMK.put(matTcWhite, box(fTc, 0.0, -13.2, ry + 2.65, 1.8, 1.15, 0.12), fid); // basketball hoop board!

        /* East half of exact OSM gap (-1267.5..-1256.5): Zig-Zag Diamond Brick Promenade (cosmo_drone10.jpg 1:1!) */
        const fPr = frame(-1262.0, 1226.5, CP_ANG);
        LMK.put(matTcGranite, box(fPr, 0, 0, ry + 0.08, 11.4, 0.16, 30.2), fid);
        /* Slender dark-blue reflecting water pond along east edge of zig-zag terrace */
        LMK.put(w1Pool, box(fPr, 4.6, 0, ry + 0.16, 1.85, 0.16, 26.0), fid);
        /* 5 Diamond Brick Paver Medallions + 5 White Diamond Palm Planters + 5 Zig-Zag White Bench Alcoves + Bollard Lamps */
        for (let k = -2; k <= 2; k++) {
          const vz = k * 5.4;
          const fDia = frame(...fPr.P(-1.5, vz), CP_ANG + Math.PI * 0.25);
          LMK.put(matTcBrickRed, box(fDia, 0, 0, ry + 0.14, 3.1, 0.14, 3.1), fid);
          LMK.put(matTcWhite,    box(fDia, 0, 0, ry + 0.24, 1.8, 0.42, 1.8), fid);
          LMK.put(matLeafL,      box(fDia, 0, 0, ry + 0.62, 1.4, 0.35, 1.4), fid);
          addPalm(...fPr.P(-1.5, vz), ry + 0.28, 3.6, fid);
          /* Zig-zag white bench alcove + slim black garden lamp post */
          const fAlc = frame(...fPr.P(2.3, vz), CP_ANG + Math.PI * 0.25);
          LMK.put(matTcWhite, box(fAlc, 0, 0, ry + 0.20, 2.2, 0.56, 2.2), fid);
          LMK.put(matTcWood,  box(fAlc, -0.35, -0.35, ry + 0.52, 1.4, 0.10, 0.52), fid);
          LMK.put(matTcDark,  cyl(...fPr.P(1.4, vz + 2.4), ry + 0.20, 2.4, 0.06, 0.07, 6), fid);
          LMK.put(matWarmLed, cyl(...fPr.P(1.4, vz + 2.4), ry + 2.58, 0.26, 0.14, 0.14, 6), fid);
        }
      }

      /* 1D-iii) EAST FREEFORM S-CURVED TURQUOISE LAGOON POOL + TIMBER FOOTBRIDGE + CLUBHOUSE LINK + OCTAGONAL FOUNTAIN PLAZA (cosmo_mansion.png & step_16/18.png 1:1!) */
      {
        const fPl = frame(-1159.0, 1226.0, CP_ANG);
        /* Warm travertine sun deck + lush deep-green tropical lawn surround (NO black tar!) */
        LMK.put(matTcLawn,     box(fPl, 0, 0, ry + 0.04, 32.0, 0.14, 72.0), fid);
        LMK.put(matTcGranite,  box(fPl, 2.0, 0, ry + 0.12, 23.0, 0.18, 62.0), fid);
        /* S-curved turquoise lagoon pool (north lagoon + curved waist + south lagoon) */
        LMK.put(w1Pool, cyl(...fPl.P(-1.0, -16.5), ry + 0.22, 0.20, 8.6, 8.6, 22), fid);
        LMK.put(w1Pool, box(fPl, -0.8, -1.0, ry + 0.22, 11.4, 0.20, 30.0), fid);
        LMK.put(w1Pool, cyl(...fPl.P( 1.2,  15.0), ry + 0.22, 0.20, 9.0, 9.0, 22), fid);
        /* Arched Timber Pedestrian Footbridge w/ Grounded Stone Abutments & Handrails (cosmo_mansion.png!) */
        for (const au of [-6.8, 6.8]) LMK.put(matTcGranite, box(fPl, au, -2.5, ry + 0.20, 1.6, 0.56, 3.2), fid);
        LMK.put(matTcWood, box(fPl, 0, -2.5, ry + 0.64, 14.4, 0.26, 2.7), fid);
        for (const sv of [-1.22, 1.22]) {
          LMK.put(matTcWood, box(fPl, 0, -2.5 + sv, ry + 1.40, 14.4, 0.13, 0.13), fid);
          for (let bu = -6.0; bu <= 6.0; bu += 2.4) LMK.put(matTcWood, box(fPl, bu, -2.5 + sv, ry + 0.84, 0.09, 0.58, 0.09), fid);
        }
        /* North Poolside Striped Pergola Gazebo (-1152, 1196) + South Round Glass-and-Ochre Pavilion (-1160, 1258, cosmo_mansion.png!) */
        putTectonicGazebo(LMK, ctx.LK, {
          base: matTcGranite, col: matTcWhite, roof: matTcGreyBelt, trim: matTcWhite,
        }, ...fPl.P(-1.2, -29.0), ry + 0.14, 4.4, fid, { cols: 6, colH: 2.9, roofH: 1.55 });
        const [sgx, sgz] = fPl.P(1.4, 27.5);
        LMK.put(matTcGranite,  cyl(sgx, sgz, ry + 0.12, 0.30, 5.4, 5.4, 16), fid);
        LMK.put(matTcRotundaG, cyl(sgx, sgz, ry + 0.40, 3.15, 4.6, 4.6, 16), fid);
        LMK.put(matTcOchre,    cyl(sgx, sgz, ry + 3.55, 0.52, 5.3, 5.1, 16), fid);
        LMK.put(matTcCream,    cyl(sgx, sgz, ry + 4.05, 0.22, 4.8, 4.5, 16), fid);
        for (const [pu, pv] of [[-12, -24], [12, -24], [-11, -8], [11, -10], [11, 12], [-11, 22], [11, 26]]) {
          addPalm(...fPl.P(pu, pv), ry + 0.16, 5.8, fid);
        }
        /* 3-Story Cream-White & Blue-Glass Residential Clubhouse / Gym Link between Cosmo Mansion & Cosmo Residence (cosmo_mansion.png!) */
        const fClb = frame(-1131.5, 1239.0, CP_ANG);
        LMK.put(matTcCream,    box(fClb, 0, 0, ry, 14.5, 10.6, 30.0), fid);
        LMK.put(matTcRotundaG, box(fClb, -6.9, 0, ry + 1.0, 1.0, 8.6, 26.5), fid);
        for (let vB = -12.0; vB <= 12.0; vB += 4.0) LMK.put(matTcWhite, box(fClb, -7.25, vB, ry, 0.65, 10.6, 0.68), fid);
        LMK.put(matTcWhite,    box(fClb, 0, 0, ry + 10.5, 15.2, 0.72, 30.6), fid);
        LMK.put(matTcLawn,     box(fClb, 0, 0, ry + 11.15, 12.8, 0.16, 27.5), fid); // lush clubhouse green roof!
        /* Grand Cream-Stone East Plaza Deck + Octagonal Blue Mosaic Water Fountain Medallion (step_16/18.png!) */
        const fEp = frame(-1101.0, 1244.0, CP_ANG);
        LMK.put(matTcCream,   box(fEp, 0, 0, ry + 0.08, 34.0, 0.20, 32.0), fid);
        LMK.put(matTcGranite, cyl(-1100.5, 1244.0, ry + 0.24, 0.34, 7.6, 7.6, 8), fid);
        LMK.put(w1Pool,       cyl(-1100.5, 1244.0, ry + 0.42, 0.26, 6.2, 6.2, 18), fid);
        LMK.put(matTcWhite,   cyl(-1100.5, 1244.0, ry + 0.56, 0.75, 1.4, 1.1, 12), fid);
        /* SE Cross-Pathed Landscaped Roof Garden behind Cosmo Residence (step_18.png!) */
        const fSeG = frame(-1098.0, 1280.0, CP_ANG);
        LMK.put(matTcLawn,    box(fSeG, 0, 0, ry + 0.08, 22.0, 0.16, 22.0), fid);
        LMK.put(matTcCream,   box(fSeG, 0, 0, ry + 0.18, 22.0, 0.12, 2.8), fid);
        LMK.put(matTcCream,   box(fSeG, 0, 0, ry + 0.18, 2.8, 0.12, 22.0), fid);
        for (const [gu, gv] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) addPalm(...fSeG.P(gu, gv), ry + 0.18, 4.8, fid);
      }

      /* 1D-iv) EXACT SW CIRCULAR HELICAL CAR RAMP DRUM (-1348, 1249, step_20.png!) + 4 NW COOLING TOWERS (step_24.png!) */
      {
        const rpx = -1348.0, rpz = 1249.0;
        LMK.put(matTcRoofDeck, cyl(rpx, rpz, ry + 0.06, 0.42, 13.4, 13.8, 26), fid);
        LMK.put(matTcAsphalt,  cyl(rpx, rpz, ry + 0.44, 0.16, 12.2, 12.2, 26), fid);
        LMK.put(matTcWhite,    new THREE.TorusGeometry(13.1, 0.42, 6, 26).rotateX(Math.PI * 0.5).translate(rpx, ry + 0.96, rpz), fid);
        /* Security pos satpam & red-white boom barrier at ramp exit onto SW Sunburst Plaza */
        const fRp = frame(-1339.5, 1237.5, CP_ANG);
        LMK.put(matTcGranite, box(fRp, 0, 0, ry + 0.06, 4.4, 0.22, 3.4), fid);
        LMK.put(matTcCream,   box(fRp, 0, 0, ry + 0.26, 3.8, 2.4, 3.0), fid);
        LMK.put(matTcDark,    box(fRp, 0, 0, ry + 2.66, 4.4, 0.24, 3.6), fid);
        LMK.put(matTcStripeR, box(fRp, 3.8, 0, ry + 1.12, 4.6, 0.12, 0.12), fid);
        /* 4 White Circular Cooling Towers at NW low corner beside Cosmo Terrace (step_24.png top!) */
        for (let k = 0; k < 4; k++) {
          const [ctxT, ctzT] = frame(-1372.0, 1150.5, 0.14).P(-6.0 + k * 4.2, 0);
          if (inRing(ctxT, ctzT, ring)) {
            LMK.put(matTcWhite, cyl(ctxT, ctzT, ry + 0.10, 2.8, 1.75, 1.65, 14), fid);
            LMK.put(matTcDark,  cyl(ctxT, ctzT, ry + 2.85, 0.22, 1.25, 1.25, 12), fid);
          }
        }
      }

      /* 1D-v) ALL 63 EXACT OSM `REC.p` COSMO PARK TOWNHOUSES + 10 SATELLITE-VERIFIED POOLSIDE TOWNHOUSES (= 73 EXACT HOMES!) */
      const CAR_COL = [0xf2f4f8, 0x222830, 0x9fa8b4, 0x2a4066, 0x8e2828, 0x384048];
      const cosmoHouseMats = {
        white: matTcWhite, cream: matTcCream, glass: matResWarmG, dark: matTcDark,
        alu: matTcAlu, roof: matCosmoRoof, granite: matTcGranite, lawn: matTcLawn, leaf: matLeafL,
      };
      const TOWER_IDS = new Set(['w849812056', 'w849812057', 'w849812058']);
      let hIdx = 0;
      const emitCosmoUnit = (hx, hz, ang, wSpan, dSpan, faceSign) => {
        hIdx++;
        const fH = frame(hx, hz, ang);
        const hW = Math.max(5.6, Math.min(8.6, wSpan - 0.35));
        const hD = Math.max(6.8, Math.min(9.2, dSpan - 0.45));
        putTectonicCosmoTownhouse(LMK, ctx.LK, cosmoHouseMats, fH, 0, 0, ry, faceSign, fid, {
          w: hW, d: hD,
          bodyMat: (hIdx % 3 === 0) ? matTcCream : matTcWhite,
          altRoof: (hIdx % 2 === 0),
        });
        if (hIdx % 3 !== 0) {
          const [cxC, czC] = fH.P(0.9, faceSign * (hD * 0.5 + 0.25));
          ROOF_PARK_CARS.push({ x: cxC, y: ry + 0.56, z: czC, yaw: -ang + (faceSign > 0 ? 0 : Math.PI), col: CAR_COL[hIdx % CAR_COL.length] });
        }
      };

      /* A) Exact 63 OSM digitized `REC.p` Cosmo Park townhouses! */
      if (REC && Array.isArray(REC.p)) {
        for (let i = 0; i < REC.p.length; i++) {
          const p = REC.p[i];
          if (!p || !p.r || !p.r[0] || TOWER_IDS.has(p.id)) continue;
          const hRing = orient([pts2(p.r[0])])[0];
          const [hx, hz] = centroid(hRing);
          if (!inRing(hx, hz, ring)) continue;
          if (ctx.LMSKIP) ctx.LMSKIP.add(p.id);
          /* Compute exact OSM footprint orientation + dimensions and auto-face toward nearest Cosmo Park street! */
          let bestL = 0, edgeAng = CP_ANG;
          for (let k = 0; k < hRing.length; k++) {
            const a = hRing[k], b = hRing[(k + 1) % hRing.length];
            const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (L > bestL) { bestL = L; edgeAng = Math.atan2(b[1] - a[1], b[0] - a[0]); }
          }
          const [rxN, rzN] = nearestRoofRoad(hx, hz);
          const toRdX = rxN - hx, toRdZ = rzN - hz;
          const fCand = frame(hx, hz, edgeAng);
          const dotU = toRdX * fCand.u[0] + toRdZ * fCand.u[1];
          const dotV = toRdX * fCand.v[0] + toRdZ * fCand.v[1];
          /* Choose orientation so +v (or -v) points directly toward the street! */
          let finalAng = edgeAng, faceSign = 1;
          if (Math.abs(dotU) > Math.abs(dotV)) {
            finalAng = edgeAng + Math.PI * 0.5;
            const fRot90 = frame(hx, hz, finalAng);
            faceSign = (toRdX * fRot90.v[0] + toRdZ * fRot90.v[1]) >= 0 ? 1 : -1;
          } else {
            faceSign = dotV >= 0 ? 1 : -1;
          }
          const fMeas = frame(hx, hz, finalAng);
          let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
          for (const [px, pz] of hRing) {
            const du = (px - hx) * fMeas.u[0] + (pz - hz) * fMeas.u[1];
            const dv = (px - hx) * fMeas.v[0] + (pz - hz) * fMeas.v[1];
            if (du < u0) u0 = du; if (du > u1) u1 = du; if (dv < v0) v0 = dv; if (dv > v1) v1 = dv;
          }
          emitCosmoUnit(hx, hz, finalAng, u1 - u0, v1 - v0, faceSign);
        }
      }
      /* B) 9 Satellite-Verified East Poolside Townhouses (east of East Street, clear of NE & SE sunburst plazas, step_16.png!) */
      {
        const fEastRow = frame(-1182.5, 1235.5, CP_ANG + Math.PI * 0.5);
        for (let k = -4.0; k <= 4.0; k += 1.0) {
          const [hx, hz] = fEastRow.P(k * 8.3, 0);
          if (inRing(hx, hz, ring) && distToRingEdge(ring, hx, hz) >= 2.2) {
            emitCosmoUnit(hx, hz, CP_ANG + Math.PI * 0.5, 8.0, 8.4, 1); // +v faces West onto East Street!
          }
        }
      }
      /* C) Landscaped Tropical Pocket Courtyard (inside east inner cluster) & NE Poolside Garden Park (cosmo_mansion.png!) */
      {
        const fCrt = frame(-1234.0, 1231.5, CP_ANG);
        LMK.put(matTcLawn,    box(fCrt, 0, 0, ry + 0.08, 36.0, 0.14, 9.2), fid);
        LMK.put(matTcGranite, box(fCrt, 0, 0, ry + 0.16, 34.0, 0.10, 2.4), fid);
        for (const uG of [-13.5, -4.5, 4.5, 13.5]) {
          addPalm(...fCrt.P(uG, 2.4), ry + 0.18, 4.2, fid);
          LMK.put(matLeafD, cyl(...fCrt.P(uG - 2.2, -2.5), ry + 0.18, 0.85, 1.35, 1.25, 7), fid);
        }
        /* Lush tropical lawn park north of Lagoon Pool extending neatly toward NE parapet & Cosmo Mansion (cosmo_mansion.png!) */
        const fNeG = frame(-1152.0, 1185.0, CP_ANG);
        LMK.put(matTcLawn,    box(fNeG, 0, 0, ry + 0.06, 36.0, 0.14, 16.5), fid);
        LMK.put(matTcGranite, box(fNeG, 0, 1.5, ry + 0.15, 32.0, 0.10, 2.6), fid);
        for (const [gu, gv] of [[-13, -4], [-4, -4], [5, -4], [13, -4], [-9, 4], [8, 4]]) {
          const [px, pz] = fNeG.P(gu, gv);
          if (inRing(px, pz, ring) && distToRingEdge(ring, px, pz) >= 3.2) addPalm(px, pz, ry + 0.16, 5.2, fid);
        }
      }

      /* Lush green pocket corner triangles & tropical roadside palms lining Cosmo Park avenues (cosmo_drone9.jpg!) */
      for (const [gx, gz] of [
        [-1325, 1181], [-1315, 1192], [-1284, 1194], [-1248, 1198], [-1212, 1194],
        [-1322, 1249], [-1294, 1252], [-1248, 1258], [-1210, 1264], [-1185, 1186],
      ]) {
        if (inRing(gx, gz, ring)) addPalm(gx, gz, ry + 0.14, 4.6, fid);
      }
    }
    if (fid >= 0) Object.assign(FT[fid], { top: H + 15, hTxt: '38,5 m (Mal + Komplek Atap Cosmo Park)', hSrc: 'Thamrin City & Cosmo Park: fasad atrium lengkung utara, rotunda kaca biru NE & SE, huruf 3D merah ThamrinCity, 3 menara lentera piramida emas, 73 rumah klaster OSM, jalan lingkar ber-medali radial, kolam laguna jembatan kayu, clubhouse & lapangan tenis.' });
  });

  /* Thamrin City North Curved Glass Skylight Arcade (w849812055 — OPEN-SIDED SKYLIGHT OVER DROP-OFF, step_26.png 1:1!) */
  addDet('w849812055', ({ r, fid, ring }) => {
    const yCan = 7.4;
    /* Open-sided blue-green curved glass skylight roof slab + white steel perimeter frame (ZERO solid ground wall blocking w1066399528!) */
    LMK.put(matTcRotundaG, ext([ctx.LK.safeInset(ring, 0.45)], yCan, yCan + 0.42), fid);
    putHollowParapet(matTcWhite, ring, yCan - 0.15, yCan + 0.85, fid, 0.55);
    /* Crisp transverse white steel structural ribs + perimeter columns strictly along outer curb edge */
    const fSk = frame(-1255.0, 1168.5, 0.04);
    for (let u = -22.0; u <= 22.0; u += 4.4) {
      LMK.put(matTcWhite, box(fSk, u, 0, yCan + 0.44, 0.34, 0.32, 12.2), fid);
      if (Math.abs(u) > 12.0 || Math.abs(u) % 8.8 < 0.5) {
        putTectonicColumn(LMK, ctx.LK, { plinth: matAndesite, shaft: matTcWhite, capital: matTcAlu },
          ...fSk.P(u, -5.8), 0.0, yCan, 0.30, fid);
      }
    }
  });

  /* Thamrin City North Main 5-Bay Ribbed Porte-Cochere + Covered Pedestrian Bridge & Shelter (w849812054 — step_26.png 1:1!) */
  addDet('w849812054', ({ r, fid, ring }) => {
    const fPc = frame(-1253.5, 1155.5, 0.12); // -v points North toward Jl. H.M. Saleh Ishak!
    const yRoof = 6.95; // 2.3 m ABOVE the 4.65 m pedestrian bridge roof so 3D `ThamrinCity` has 100% unobstructed sightline!
    /* Open-sided 5-bay skylight canopy with 6 bold white transverse structural ribs (step_26.png center!) */
    LMK.put(matTcRotundaG, box(fPc, 0, 0, yRoof, 24.4, 0.36, 11.4), fid);
    LMK.put(matWarmLed,    box(fPc, 0, 0, yRoof - 0.08, 22.0, 0.10, 9.2), fid);
    LMK.put(matTcWhite,    box(fPc, 0, -5.55, yRoof - 0.14, 25.4, 1.52, 0.72), fid); // North hero header fascia!
    LMK.put(matTcWhite,    box(fPc, 0,  5.55, yRoof - 0.14, 25.4, 1.25, 0.65), fid);
    for (let k = 0; k <= 5; k++) {
      const uRib = -12.0 + k * 4.8;
      LMK.put(matTcWhite, box(fPc, uRib, 0, yRoof + 0.18, 0.86, 0.72, 11.9), fid);
      if (k === 0 || k === 2 || k === 3 || k === 5) {
        putTectonicColumn(LMK, ctx.LK, { plinth: matAndesite, shaft: matTcWhite, capital: matTcAlu },
          ...fPc.P(uRib, -5.2), 0.0, yRoof, 0.38, fid, { square: true });
        putTectonicColumn(LMK, ctx.LK, { plinth: matAndesite, shaft: matTcWhite, capital: matTcAlu },
          ...fPc.P(uRib,  5.2), 0.0, yRoof, 0.38, fid, { square: true });
      }
    }
    /* Crisp flush 3D red mixed-case `ThamrinCity` bolted cleanly onto North Porte-Cochere header fascia (ZERO bridge/tree overlap!) */
    const [pcX, pcZ] = fPc.P(0, -5.94);
    put3DText(LMK, mat3dRed, 'ThamrinCity', pcX, yRoof + 0.04, pcZ, -fPc.v[0], -fPc.v[1], 1.22, 0.26, fid, 0.11, 0.16);
    /* White-roofed Covered Pedestrian Bridge spanning North across drop-off driveway to outer Jl. H.M. Saleh Ishak curved shelter (step_26.png!) */
    LMK.put(matTcWhite, box(fPc, 0, -13.5, 4.65, 3.8, 0.42, 15.8), fid);
    LMK.put(matTcAlu,   box(fPc, -1.65, -13.5, 4.45, 0.18, 0.22, 15.4), fid);
    LMK.put(matTcAlu,   box(fPc,  1.65, -13.5, 4.45, 0.18, 0.22, 15.4), fid);
    for (const vP of [-9.5, -17.5]) {
      for (const uP of [-1.6, 1.6]) {
        LMK.put(matTcAlu, cyl(...fPc.P(uP, vP), 0.0, 4.65, 0.12, 0.12, 6), fid);
      }
    }
    /* Long Cream-White Curved Drop-Off / Bus Shelter Canopy lining Jl. H.M. Saleh Ishak (step_26.png upper-center!) */
    const fSh = frame(-1256.5, 1134.5, 0.20);
    LMK.put(matTcGranite, box(fSh, 0, 0, -0.04, 48.0, 0.26, 4.6), fid);
    LMK.put(matTcCream,   box(fSh, 0, 0,  3.85, 48.6, 0.46, 5.2), fid);
    LMK.put(matWarmLed,   box(fSh, 0, 0,  3.78, 44.0, 0.08, 1.4), fid);
    for (let uS = -21.0; uS <= 21.0; uS += 7.0) {
      putTectonicColumn(LMK, ctx.LK, { plinth: matAndesite, shaft: matTcWhite, capital: matTcAlu },
        ...fSh.P(uS, 0), 0.18, 3.88, 0.20, fid);
    }
  });

  const addPartDet = (id, fn) => {
    const r = (REC.b && REC.b.find(x => x.id === id)) || (REC.p && REC.p.find(x => x.id === id));
    if (!r || !r.r || !r.r[0]) return;
    if (ctx.LMSKIP) ctx.LMSKIP.add(id);
    const ring = orient(r.r.map(pts2))[0];
    const [cx, cz] = centroid(ring);
    const o = obbOf(ring);
    const scaleR = (rg, s) => rg.map(p => [cx + (p[0] - cx) * s, cz + (p[1] - cz) * s]);
    const meta = THAMRIN_CFD_SHOWCASE_CURATION[id];
    const fid = (BID && BID.get(id) != null) ? BID.get(id) : addFeat('b', { id, n: meta?.n || r.n || id, t: meta?.t || 'apartments', h: meta?.h || r.h || 100 }, [cx, cz], Math.max(o.L, o.W) * 0.5);
    fn({ r, fid, ring, o, cx, cz, scaleR });
  };

  /* ============================================================================
     1D-B) 3 COSMO TOWERS (1:1 PHOTO & SATELLITE z20 ACCURACY!)
     - Cosmo Terrace (w849812056, 158 m): white grid + slender vertical terracotta fins + flush recessed grey core +
       2-tier stepped white/terracotta pergola trellis crown framing rooftop sky garden (cosmo_terrace.png & step_24.png!)
     - Cosmo Mansion (w849812058, 138 m): off-white recessed balcony loggias + dark-bronze glazed crown belt +
       ICONIC 3D WHITE OPEN-LATTICE ROTATED-DIAMOND PYRAMIDAL SPACE-FRAME CROWN (cosmo_mansion.png & step_16.png!)
     - Cosmo Residence (w849812057, 101 m): off-white L-massing + central cool-grey louvered penthouse w/ open chiller yard +
       TWO symmetrical muted-beige truncated pyramidal corner turrets on NW & NE corners (cosmo_mansion.png & step_18.png!)
     ============================================================================ */
  addPartDet('w849812056', ({ fid, ring, o, cx, cz }) => {
    const POD = 38.5, H = 158.0;
    const uC = (o.u0 + o.u1) * 0.5, vC = (o.v0 + o.v1) * 0.5;
    LMK.put(matTcCream, ext([ring], 0, POD), fid);
    putRecessedFacadeRing(LMK, ctx.LK, {
      wall: matTcWhite, slab: matTcCream, trim: matTcWhite, glass: matResWarmG, winFrame: matTcDark, accent: matAscottOrg,
    }, ring, cx, cz, POD, H - 2.2, fid, {
      floorH: 3.35, bayW: 4.1, recess: 0.68, spandrelH: 1.05, pierW: 0.78, cornerPierW: 1.45,
      openingMode: 'framed', accentEvery: 3, eyebrowEvery: 6, eyebrowOut: 0.28,
    });
    /* Flush recessed cool-grey vertical core spine (strictly recessed, zero ugly protruding grey wall!) */
    LMK.put(matTcGreyBelt, box(o, uC, vC, POD, Math.min(6.2, o.L * 0.11), H - POD, o.W - 0.12), fid);
    putMiteredParapetCrown(LMK, ctx.LK, { parapet: matTcWhite, coping: matTcCream, roof: matTcRoofDeck }, ring, H - 2.2, 2.2, fid, { wallThick: 0.72, corniceOut: 0.32 });
    /* 1:1 step_24.png & cosmo_terrace.png: 2-Tier Stepped White Concrete Pergola Trellis Framing Rooftop Sky Garden + Terracotta Accent Trim! */
    const fL = o.L * 0.88, fW = o.W * 0.82;
    /* North taller mechanical bay + white pergola cage */
    LMK.put(matTcGreyBelt, box(o, uC - fL * 0.22, vC, H - 0.1, fL * 0.42, 4.4, fW * 0.62), fid);
    LMK.put(matTcWhite,    box(o, uC - fL * 0.22, vC, H + 4.3, fL * 0.44, 0.38, fW * 0.64), fid);
    /* South open rooftop sky-garden terrace with paved garden deck, lush shrub beds & perimeter white trellis ribs! */
    LMK.put(matTcGranite,  box(o, uC + fL * 0.20, vC, H + 0.04, fL * 0.46, 0.16, fW * 0.72), fid);
    LMK.put(matLeafD,      box(o, uC + fL * 0.20, vC, H + 0.20, fL * 0.28, 0.65, fW * 0.36), fid);
    const pTop = H + 4.8;
    for (const sv of [-fW * 0.45, fW * 0.45]) {
      LMK.put(matTcWhite,   box(o, uC, vC + sv, pTop, fL, 0.72, 0.78), fid);
      LMK.put(matAscottOrg, box(o, uC, vC + sv, pTop + 0.72, fL, 0.24, 0.56), fid);
      for (const su of [-fL * 0.46, -fL * 0.16, fL * 0.16, fL * 0.46]) {
        LMK.put(matTcWhite, box(o, uC + su, vC + sv, H - 0.1, 0.74, pTop - H + 0.2, 0.74), fid);
      }
    }
    for (let uR = -fL * 0.46; uR <= fL * 0.47; uR += fL * 0.115) {
      LMK.put(matTcWhite, box(o, uC + uR, vC, pTop + 0.12, 0.38, 0.52, fW * 0.90), fid);
    }
    LMK.put(matTcAlu, cyl(...o.P(uC - fL * 0.28, vC), H + 4.6, 6.8, 0.11, 0.04, 6), fid);
  });

  addPartDet('w849812058', ({ fid, ring, o, cx, cz }) => {
    const POD = 38.5, H = 138.0;
    const uC = (o.u0 + o.u1) * 0.5, vC = (o.v0 + o.v1) * 0.5;
    LMK.put(matTcCream, ext([ring], 0, POD), fid);
    putRecessedFacadeRing(LMK, ctx.LK, {
      wall: matTcWhite, slab: matTcCream, trim: matTcWhite, glass: matResWarmG, rail: matTcDark,
    }, ring, cx, cz, POD, H - 7.5, fid, {
      floorH: 3.35, bayW: 4.4, recess: 0.72, spandrelH: 1.05, pierW: 0.82, cornerPierW: 1.48,
      openingMode: 'loggia', eyebrowEvery: 5, eyebrowOut: 0.28,
    });
    /* Iconic Dark-Bronze Glazed Upper Crown Belt (`cosmo_mansion.png` top-left, y = 130.5..138.0 m!) */
    putRecessedFacadeRing(LMK, ctx.LK, {
      wall: matTcDark, slab: matTcDark, trim: matTcAlu, glass: matTcRotundaG,
    }, ring, cx, cz, H - 7.5, H - 1.4, fid, {
      floorH: 3.05, bayW: 2.8, recess: 0.35, spandrelH: 0.48, pierW: 0.32, cornerPierW: 1.25, openingMode: 'none',
    });
    putMiteredParapetCrown(LMK, ctx.LK, { parapet: matTcWhite, coping: matTcCream, roof: matTcRoofDeck }, ring, H - 1.4, 1.4, fid, { wallThick: 0.68, corniceOut: 0.32 });
    /* ICONIC 3D WHITE OPEN-LATTICE ROTATED-DIAMOND PYRAMIDAL SPACE-FRAME CROWN (step_16.png 1:1!) */
    const sBase = Math.min(o.L, o.W) * 0.72;
    const fCr0 = frame(cx, cz, o.a);
    const fCr45 = frame(cx, cz, o.a + Math.PI * 0.25);
    const addSquareLatticeRing = (frL, side, yL, thick = 0.48) => {
      const hs = side * 0.5;
      LMK.put(matTcWhite, box(frL, 0, -hs, yL, side, thick, thick), fid);
      LMK.put(matTcWhite, box(frL, 0,  hs, yL, side, thick, thick), fid);
      LMK.put(matTcWhite, box(frL, -hs, 0, yL, thick, thick, side), fid);
      LMK.put(matTcWhite, box(frL,  hs, 0, yL, thick, thick, side), fid);
    };
    LMK.put(matTcGreyBelt, box(fCr0, 0, 0, H - 0.05, sBase * 0.56, 3.6, sBase * 0.56), fid); // mechanical core inside lattice
    addSquareLatticeRing(fCr0,  sBase,        H + 1.8, 0.56);
    addSquareLatticeRing(fCr45, sBase * 0.88, H + 3.6, 0.52);
    addSquareLatticeRing(fCr0,  sBase * 0.66, H + 5.6, 0.48);
    addSquareLatticeRing(fCr45, sBase * 0.44, H + 7.6, 0.44);
    addSquareLatticeRing(fCr0,  sBase * 0.22, H + 9.4, 0.40);
    /* Diagonal rising pyramidal space-frame ribs converging from both 0° & 45° corners to central crown apex! */
    const pApex = new THREE.Vector3(cx, H + 11.4, cz);
    for (const [frRib, radRib] of [[fCr0, sBase * 0.5], [fCr45, sBase * 0.44]]) {
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const [bx, bz] = frRib.P(su * radRib, sv * radRib);
        LMK.put(matTcWhite, cyl(bx, bz, H - 0.1, 2.1, 0.34, 0.34, 6), fid);
        LMK.put(matTcWhite, new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(bx, H + 1.9, bz), pApex), 3, 0.24, 5), fid);
      }
    }
    LMK.put(matTcAlu, cyl(cx, cz, H + 11.3, 6.2, 0.12, 0.04, 6), fid);
  });

  addPartDet('w849812057', ({ fid, ring, o, cx, cz }) => {
    const POD = 38.5, H = 101.0;
    LMK.put(matTcCream, ext([ring], 0, POD), fid);
    putRecessedFacadeRing(LMK, ctx.LK, {
      wall: matTcWhite, slab: matTcCream, trim: matTcTan, glass: matResWarmG, rail: matTcDark,
    }, ring, cx, cz, POD, H - 2.0, fid, {
      floorH: 3.35, bayW: 4.4, recess: 0.70, spandrelH: 1.05, pierW: 0.78, cornerPierW: 1.40,
      openingMode: 'loggia', eyebrowEvery: 5, eyebrowOut: 0.28,
    });
    putMiteredParapetCrown(LMK, ctx.LK, { parapet: matTcWhite, coping: matTcCream, roof: matTcAsphalt }, ring, H - 2.0, 2.0, fid, { wallThick: 0.64, corniceOut: 0.30 });
    /* 1:1 cosmo_mansion.png & step_18.png: Central Cool-Grey Louvered Mechanical Penthouse + TWO Symmetrical Muted-Beige Corner Pyramid Turrets (ZERO bright mustard blob!) */
    const fCr = frame(-1125.0, 1272.0, 0.145);
    /* Central taller rectangular cool-grey louvered chiller/MEP penthouse w/ open lattice top */
    LMK.put(matTcGreyBelt, box(fCr, 0, -4.5, H - 0.1, 14.2, 6.4, 11.5), fid);
    LMK.put(matTcAlu,      box(fCr, 0, -4.5, H + 6.2, 14.6, 0.42, 11.9), fid);
    LMK.put(matTcDark,     box(fCr, 0, -4.5, H + 6.45, 11.8, 0.22, 9.2), fid);
    for (let uL = -5.5; uL <= 5.5; uL += 2.2) {
      LMK.put(matTcWhite, box(fCr, uL, -10.32, H + 0.5, 0.22, 5.5, 0.20), fid);
      LMK.put(matTcWhite, box(fCr, uL,   1.32, H + 0.5, 0.22, 5.5, 0.20), fid);
    }
    /* Two symmetrical muted grey-beige truncated pyramidal turrets on NW & NE corners (cosmo_mansion.png center-right!) */
    for (const [tu, tv] of [[-17.2, -9.2], [17.2, -9.2]]) {
      const [tx, tz] = fCr.P(tu, tv);
      if (!inRing(tx, tz, ring)) continue;
      LMK.put(matTcGranite, box(fCr, tu, tv, H - 0.1, 7.6, 2.2, 7.6), fid);
      LMK.put(matTcGreyBelt, new THREE.CylinderGeometry(1.75, 4.4, 5.8, 4).rotateY(Math.PI * 0.25 - 0.145).translate(tx, H + 2.0 + 2.9, tz), fid);
      LMK.put(matTcWhite, box(fCr, tu, tv, H + 7.75, 2.8, 0.38, 2.8), fid);
    }
    /* South wing concrete rooftop equipment pad (step_18.png!) */
    LMK.put(matTcRoofDeck, box(fCr, -15.5, 12.5, H + 0.04, 11.5, 0.24, 13.5), fid);
    LMK.put(matTcAlu, cyl(...fCr.P(0, -4.5), H + 6.6, 6.2, 0.11, 0.04, 6), fid);
  });

  /* ============================================================================
     1E) HOTEL ASCOTT JAKARTA (w121706082 — TECTONIC REBUILD, 1:1 ascott1.jpg & ascott2.jpg!)
         - TRUE 3D RECESSED TERRACOTTA-FRAMED WINDOWS (recessed teal glass core + hollow sandstone floor
           spandrels + continuous grounded piers + terracotta surrounds seated INSIDE each window recess!)
         - South Wing (88.5 m): Open-frame white architectural portal crown cage w/ true open square sky cutouts
           + framed white header panel holding deep architectural navy 3D beveled `ASCOTT`!
         - North Wing (84.5 m): Stepped dark-slate louvered penthouse + crisp white 3D `ASCOTT`!
         - East U-Courtyard: Tectonic porte-cochere + circular multi-tier fountain roundabout + 7-tier
           stepped pyramidal terracotta pavilion w/ recessed portal + formal stone-pillar fence + green tennis court!
     ============================================================================ */
  addDet('w121706082', ({ r, fid, ring, cx, cz }) => {
    const fAsc = frame(-996.0, 1244.0, 0.2268);
    const POD = 11.5, HN = 84.5, HS = 88.5, HC = 71.5;

    /* Grounded sandstone podium following exact 14-vertex U-ring w/ recessed lobby glazing & piers */
    putMiteredBasePlinth(LMK, ctx.LK, { plinth: matAndesite, coping: matAscottStn }, ring, 0, 1.8, fid);
    putRecessedFacadeRing(LMK, ctx.LK, {
      wall: matAscottStn, slab: matAscottStn, trim: matTcWhite, glass: matAscottG,
    }, ring, cx, cz, 1.8, POD, fid, {
      floorH: 4.85, bayW: 5.2, recess: 0.62, spandrelH: 1.35, pierW: 0.95, cornerPierW: 1.45, minEdge: 6.0, openingMode: 'none',
    });

    /* True Positive-Negative Recessed Window System for Ascott Wings (ZERO flat pasted outside tiles!) */
    const buildAscottWing = (uC, vC, W, D, y0, y1) => {
      const spanH = y1 - y0;
      const rec = 0.68;
      const wIn = W - rec * 2.0, dIn = D - rec * 2.0;
      /* Layer A: Recessed teal-glass core strictly inside sandstone masonry frame */
      LMK.put(matAscottG, box(fAsc, uC, vC, y0, wIn, spanH, dIn), fid);

      /* Layer B: Hollow horizontal sandstone floor spandrels (4 perimeter strips framing the glass recess!) */
      for (let y = y0; y < y1 - 0.5; y += 3.4) {
        const sh = Math.min(1.20, y1 - y);
        for (const sv of [-D * 0.5 + rec * 0.5, D * 0.5 - rec * 0.5]) {
          LMK.put(matAscottStn, box(fAsc, uC, vC + sv, y, W, sh, rec + 0.08), fid);
        }
        for (const su of [-W * 0.5 + rec * 0.5, W * 0.5 - rec * 0.5]) {
          LMK.put(matAscottStn, box(fAsc, uC + su, vC, y, rec + 0.08, sh, D - rec * 1.8), fid);
        }
        /* Recessed terracotta-orange horizontal window sill & lintel bands seated INSIDE the cavity (clear mid-zoom color read!) */
        for (const sv of [-D * 0.5 + rec * 0.48, D * 0.5 - rec * 0.48]) {
          LMK.put(matAscottOrg, box(fAsc, uC, vC + sv, y + sh - 0.04, W - 2.6, 0.28, 0.44), fid);
          LMK.put(matAscottOrg, box(fAsc, uC, vC + sv, y + 3.4 - 0.24, W - 2.6, 0.24, 0.38), fid);
        }
        for (const su of [-W * 0.5 + rec * 0.48, W * 0.5 - rec * 0.48]) {
          LMK.put(matAscottOrg, box(fAsc, uC + su, vC, y + sh - 0.04, 0.44, 0.28, D - 2.6), fid);
          LMK.put(matAscottOrg, box(fAsc, uC + su, vC, y + 3.4 - 0.24, 0.38, 0.24, D - 2.6), fid);
        }
      }
      /* Top transfer fascia closing recessed facade cleanly */
      LMK.put(matAscottStn, box(fAsc, uC, vC, y1 - 1.2, W, 1.2, D), fid);

      /* Layer C: Continuous Grounded Sandstone Corner Walls, Structural Piers & Recessed Terracotta Jambs! */
      for (const su of [-W * 0.5 + 1.1, W * 0.5 - 1.1]) for (const sv of [-D * 0.5 + 1.1, D * 0.5 - 1.1]) {
        LMK.put(matAscottStn, box(fAsc, uC + su, vC + sv, y0, 2.2, spanH, 2.2), fid);
      }
      for (const su of [-W * 0.42, W * 0.42]) {
        LMK.put(matTcDark, box(fAsc, uC + su, vC, y0, 1.55, spanH, D + 0.32), fid);
      }
      const nU = Math.max(4, Math.round((W - 4.4) / 3.5));
      const stepU = (W - 4.4) / nU;
      for (let i = 0; i <= nU; i++) {
        const du = -(W - 4.4) * 0.5 + i * stepU;
        for (const sv of [-D * 0.5 + rec * 0.5, D * 0.5 - rec * 0.5]) {
          LMK.put(matAscottStn, box(fAsc, uC + du, vC + sv, y0, 1.05, spanH, rec + 0.14), fid);
          if (i < nU) {
            LMK.put(matAscottOrg, box(fAsc, uC + du + 0.64, vC + sv * 0.985, y0, 0.26, spanH, 0.40), fid);
            LMK.put(matAscottOrg, box(fAsc, uC + du + stepU - 0.64, vC + sv * 0.985, y0, 0.26, spanH, 0.40), fid);
          }
        }
      }
      const nV = Math.max(3, Math.round((D - 4.4) / 3.5));
      const stepV = (D - 4.4) / nV;
      for (let j = 0; j <= nV; j++) {
        const dv = -(D - 4.4) * 0.5 + j * stepV;
        for (const su of [-W * 0.5 + rec * 0.5, W * 0.5 - rec * 0.5]) {
          LMK.put(matAscottStn, box(fAsc, uC + su, vC + dv, y0, rec + 0.14, spanH, 1.05), fid);
          if (j < nV) {
            LMK.put(matAscottOrg, box(fAsc, uC + su * 0.985, vC + dv + 0.64, y0, 0.40, spanH, 0.26), fid);
            LMK.put(matAscottOrg, box(fAsc, uC + su * 0.985, vC + dv + stepV - 0.64, y0, 0.40, spanH, 0.26), fid);
          }
        }
      }
    };

    /* 1) NORTH WING (u=-1.0, v=-28.8, W=52.0, D=33.5, H=84.5 m) + Stepped Dark-Slate Louvered Penthouse */
    buildAscottWing(-1.0, -28.8, 52.0, 33.5, POD, HN);
    LMK.put(matTcWhite,    box(fAsc, -1.0, -28.8, HN - 0.9, 52.8, 1.5, 34.3), fid);
    LMK.put(matTcDark,     box(fAsc, -3.0, -28.8, HN + 0.6, 38.0, 6.8, 22.0), fid);
    for (const yp of [HN + 2.2, HN + 4.4, HN + 6.4]) {
      LMK.put(matTcGreyBelt, box(fAsc, -3.0, -28.8, yp, 38.4, 0.35, 22.4), fid);
    }
    LMK.put(matTcAlu, box(fAsc, -6.0, -28.8, HN + 7.4, 22.0, 3.0, 14.0), fid);
    LMK.put(matTcAlu, cyl(...fAsc.P(14.0, -28.8), HN + 7.4, 8.5, 0.14, 0.05, 6), fid);
    /* Crisp dark fascia band + white 3D `ASCOTT` on North Wing East & North elevations */
    LMK.put(matTcDark, box(fAsc, 25.1, -28.8, HN + 0.4, 0.65, 4.4, 22.0), fid);
    const [anEx, anEz] = fAsc.P(25.45, -28.8);
    put3DText(LMK, mat3dWhite, 'ASCOTT', anEx, HN + 0.95, anEz, fAsc.u[0], fAsc.u[1], 3.3, 0.52, fid, 0.16, 0.34);
    LMK.put(matTcDark, box(fAsc, -1.0, -45.6, HN + 0.4, 24.0, 4.4, 0.65), fid);
    const [anNx, anNz] = fAsc.P(-1.0, -45.95);
    put3DText(LMK, mat3dWhite, 'ASCOTT', anNx, HN + 0.95, anNz, -fAsc.v[0], -fAsc.v[1], 3.5, 0.52, fid, 0.16, 0.34);

    /* 2) SOUTH WING (u=-3.0, v=+34.7, W=38.8, D=26.2, H=88.5 m) + ICONIC OPEN-FRAME WHITE PORTAL CROWN CAGE (ascott1/2.jpg!) */
    buildAscottWing(-3.0, 34.7, 38.8, 26.2, POD, HS - 6.5);
    LMK.put(matAscottG, box(fAsc, -3.0, 34.7, HS - 6.5, 32.8, 8.0, 20.6), fid);
    LMK.put(matTcWhite, box(fAsc, -3.0, 34.7, HS - 6.8, 39.4, 1.15, 26.8), fid);
    /* Hollow perimeter top crown ring beams (true open sky cutouts, NOT a solid roof lid!) */
    for (const dv of [-12.7, 12.7]) LMK.put(matTcWhite, box(fAsc, -3.0, 34.7 + dv, HS + 3.8, 39.4, 1.35, 1.55), fid);
    for (const du of [-18.9, 18.9]) LMK.put(matTcWhite, box(fAsc, -3.0 + du, 34.7, HS + 3.8, 1.55, 1.35, 26.8), fid);
    for (let i = -3; i <= 3; i++) {
      const du = (i / 3) * 18.8;
      for (const dv of [-12.7, 12.7]) LMK.put(matTcWhite, box(fAsc, -3.0 + du, 34.7 + dv, HS - 6.5, 1.15, 10.6, 1.15), fid);
    }
    for (let j = -2; j <= 2; j++) {
      const dv = (j / 2) * 12.7;
      for (const du of [-18.8, 18.8]) LMK.put(matTcWhite, box(fAsc, -3.0 + du, 34.7 + dv, HS - 6.5, 1.15, 10.6, 1.15), fid);
    }
    LMK.put(matTcAlu, box(fAsc, -3.0, 34.7, HS + 1.5, 18.0, 2.4, 12.0), fid);
    LMK.put(matTcAlu, cyl(...fAsc.P(-10.0, 34.7), HS + 4.8, 9.5, 0.12, 0.05, 6), fid);
    LMK.put(matTcAlu, cyl(...fAsc.P(  4.0, 34.7), HS + 4.8, 7.5, 0.12, 0.05, 6), fid);
    /* Framed white architectural header panels on East & South portal crowns holding DEEP ARCHITECTURAL NAVY `ASCOTT` (1:1 ascott1.jpg!) */
    LMK.put(matTcDark,  box(fAsc, 16.35, 34.7, HS - 0.65, 0.45, 4.7, 21.6), fid);
    LMK.put(matTcWhite, box(fAsc, 16.58, 34.7, HS - 0.45, 0.42, 4.3, 21.0), fid);
    const [asEx, asEz] = fAsc.P(16.82, 34.7);
    put3DText(LMK, matAscottNavy, 'ASCOTT', asEx, HS + 0.15, asEz, fAsc.u[0], fAsc.u[1], 3.15, 0.46, fid, 0.16, 0.30);
    LMK.put(matTcDark,  box(fAsc, -3.0, 47.65, HS - 0.65, 22.8, 4.7, 0.45), fid);
    LMK.put(matTcWhite, box(fAsc, -3.0, 47.88, HS - 0.45, 22.2, 4.3, 0.42), fid);
    const [asSx, asSz] = fAsc.P(-3.0, 48.12);
    put3DText(LMK, matAscottNavy, 'ASCOTT', asSx, HS + 0.15, asSz, fAsc.v[0], fAsc.v[1], 3.25, 0.46, fid, 0.16, 0.30);

    /* 3) CENTRAL CONNECTING BRIDGE WING (u=-14.5, v=+5.0, H=71.5 m) — Recessed Turquoise Ribbon Glazing + White Eyebrows */
    LMK.put(matAscottG, box(fAsc, -14.5, 5.0, POD, 23.4, HC - POD, 32.4), fid);
    for (let y = POD; y <= HC; y += 3.35) {
      LMK.put(matTcWhite, box(fAsc, -14.5, 5.0, y, 24.8, 0.96, 33.6), fid);
    }
    LMK.put(matTcWhite, box(fAsc, -14.5, 5.0, HC, 24.8, 1.1, 33.6), fid);
    LMK.put(matTcLawn,  box(fAsc, -14.5, 5.0, HC + 0.95, 20.5, 0.38, 28.5), fid);

    /* 4) EAST U-COURTYARD ARRIVAL PLAZA: TECTONIC PORTE-COCHERE + FOUNTAIN ROUNDABOUT + 7-TIER TERRACOTTA PAVILION! */
    LMK.put(matTcAsphalt, box(fAsc, 11.5, 5.5, 0.06, 28.0, 0.14, 34.0), fid);
    /* Tectonic Porte-Cochere jutting East (+u) from central wing */
    const fAscCan = frame(...fAsc.P(-2.2, 7.5), fAsc.a - Math.PI * 0.5); // +v points along +fAsc.u (East)!
    putTectonicCanopy(LMK, ctx.LK, {
      fascia: matTcCream, soffit: matWarmLed, steel: matAscottOrg,
    }, fAscCan, 0, 0, 4.75, 13.8, 6.2, fid, { dir: 1, fasciaH: 0.72, support: 'columns', yGround: 0.08 });
    /* Multi-Tier Granite Fountain Roundabout */
    const [fx, fz] = fAsc.P(11.5, 8.0);
    LMK.put(matTcGranite, cyl(fx, fz, 0.14, 0.45, 6.6, 6.8, 24), fid);
    LMK.put(matLeafL,     cyl(fx, fz, 0.56, 0.52, 6.0, 6.0, 24), fid);
    LMK.put(matTcWhite,   cyl(fx, fz, 0.62, 0.72, 4.2, 4.4, 24), fid);
    LMK.put(w1Pool,       cyl(fx, fz, 0.96, 0.32, 3.6, 3.6, 24), fid);
    LMK.put(matTcWhite,   cyl(fx, fz, 1.05, 1.85, 0.22, 0.65, 12), fid);
    LMK.put(matTcWhite,   cyl(fx, fz, 2.35, 0.24, 1.15, 0.72, 16), fid);
    /* 7-Tier Stepped Pyramidal Terracotta Entrance Pavilion w/ Grounded Granite Plinth & Recessed Dark Portal! */
    LMK.put(matTcGranite, box(fAsc, 18.2, -5.2, 0.06, 11.8, 0.32, 11.8), fid);
    LMK.put(matTcDark,    box(fAsc, 18.2, -5.2, 0.34, 4.4, 2.6, 10.9), fid); // recessed entry portal shadow
    for (let st = 0; st < 7; st++) {
      const sz = 10.6 - st * 1.25;
      LMK.put(st % 2 ? matAscottOrg : matTcTan, box(fAsc, 18.2, -5.2, 0.34 + st * 0.82, sz, 0.84, sz), fid);
    }
    LMK.put(matTcOchre, cyl(...fAsc.P(18.2, -5.2), 6.18, 0.85, 0.32, 0.08, 6), fid);
    /* Formal Stone-Pillar Boundary Wall w/ Wrought-Iron Grille + Gatehouse w/ Overhanging Roof */
    for (const vSeg of [-7.5, 22.5, 36.5]) {
      LMK.put(matAndesite, box(fAsc, 25.5, vSeg, 0.04, 0.72, 0.45, 8.6), fid);
      LMK.put(matTcCream,  box(fAsc, 25.5, vSeg, 0.46, 0.52, 1.75, 8.5), fid);
      LMK.put(matTcDark,   box(fAsc, 25.5, vSeg, 2.22, 0.16, 0.95, 8.2), fid);
    }
    for (const vp of [-11.5, -3.5, 18.5, 27.0, 35.5, 44.0]) {
      LMK.put(matAndesite, box(fAsc, 25.5, vp, 0.04, 1.15, 0.45, 1.15), fid);
      LMK.put(matTcCream,  box(fAsc, 25.5, vp, 0.48, 0.92, 2.85, 0.92), fid);
      LMK.put(matTcWhite,  box(fAsc, 25.5, vp, 3.32, 1.12, 0.22, 1.12), fid);
    }
    LMK.put(matTcGranite, box(fAsc, 22.8, 17.2, 0.06, 3.2, 0.22, 3.4), fid);
    LMK.put(matTcWhite,   box(fAsc, 22.8, 17.2, 0.26, 2.6, 2.5, 2.8), fid);
    LMK.put(matAscottOrg, box(fAsc, 22.8, 17.2, 2.74, 3.4, 0.32, 3.6), fid);
    const [atx, atz] = fAsc.P(11.0, 56.2);
    addTennisCourt(atx, atz, 0.10, 0.2268, 20.5, 12.2, fid, { allGreen: true });
    for (const [pu, pv] of [[-12, 54], [-4, 56], [22, 54], [22, 64]]) addPalm(...fAsc.P(pu, pv), 0.14, 6.2, fid);
    if (fid >= 0) Object.assign(FT[fid], { top: HS + 14, hTxt: '88,5 m (Twin-Wing U-Shape + Portal Crown)', hSrc: 'Ascott Jakarta: menara kembar U-shape berbingkai jendela terakota cekung sejati, mahkota portal terbuka putih, huruf 3D navy ASCOTT, bundaran air mancur, & paviliun piramida terakota.' });
  });

  /* ============================================================================
     1F) THAMRIN RESIDENCES (w498751669 + 5 TOWERS w849812138..142 — 1:1 thamrin_res_real2.jpg!)
         + THAMRIN EXECUTIVE RESIDENCE (w849812136 + w849812135 ASYMMETRIC 3-MASS STEPPED 183 m — 1:1 thamrin_exec_real.jpg!)
         + GRHA NIAGA THAMRIN (w122152146)
     ============================================================================ */
  addDet('w498751669', ({ r, fid, ring, cx, cz, scaleR }) => {
    const POD = 24.5;
    putMiteredBasePlinth(LMK, ctx.LK, { plinth: matAndesite, coping: matTcCream }, ring, 0, 1.8, fid);
    putRecessedFacadeRing(LMK, ctx.LK, {
      wall: matTcWhite, slab: matTcCream, trim: matTcWhite, glass: matTcDark,
    }, ring, cx, cz, 1.8, POD - 0.8, fid, {
      floorH: 3.55, bayW: 6.4, recess: 0.60, spandrelH: 1.35, pierW: 0.82, cornerPierW: 1.35, minEdge: 8.0, openingMode: 'none',
    });
    putMiteredParapetCrown(LMK, ctx.LK, { parapet: matTcWhite, coping: matTcCream, roof: matTcLawn }, ring, POD, 1.15, fid, { wallThick: 0.68, corniceOut: 0.28 });

    /* Dark Andesite Promenade + Teak Sun Deck + Emerald Lap & Lagoon Pools + Tectonic Cabana Bar (1:1 thamrin_res_real2.jpg!) */
    const fTr = frame(-1179.0, 1513.0, 0.0);
    LMK.put(matAndesite,  box(fTr, 0, 0, POD + 0.04, 32.0, 0.22, 66.0), fid);
    LMK.put(matTcWood,    box(fTr, 0, 0, POD + 0.24, 25.0, 0.18, 56.0), fid);
    LMK.put(w1Pool,       box(fTr, 0, -8.0, POD + 0.38, 13.5, 0.18, 34.0), fid);
    LMK.put(w1Pool,       cyl(-1179.0, 1532.0, POD + 0.38, 0.18, 9.2, 9.2, 20), fid);
    /* Tectonic Poolside Bar & Shaded Cabana Pavilion */
    LMK.put(matTcDark,  box(fTr, 8.2, 6.0, POD + 0.42, 5.0, 3.1, 7.6), fid);
    LMK.put(matTcWhite, box(fTr, 8.2, 6.0, POD + 3.52, 6.8, 0.38, 9.6), fid);
    LMK.put(matWarmLed, box(fTr, 8.2, 6.0, POD + 3.44, 6.0, 0.10, 8.6), fid);
    for (const sv of [2.0, 10.0]) {
      putTectonicColumn(LMK, ctx.LK, { plinth: matAndesite, shaft: matTcWhite, capital: matTcDark }, ...fTr.P(5.2, sv), POD + 0.42, POD + 3.52, 0.18, fid);
    }
    for (let zL = -24; zL <= 24; zL += 6.0) {
      LMK.put(matTcWhite, box(fTr, -9.8, zL, POD + 0.46, 2.2, 0.32, 0.95), fid);
      if (Math.abs(zL) % 12 === 0) {
        const [ux, uz] = fTr.P(-9.8, zL + 2.2);
        LMK.put(matTcWood,  cyl(ux, uz, POD + 0.44, 2.2, 0.05, 0.05, 5), fid);
        LMK.put(matTcWhite, new THREE.ConeGeometry(1.5, 0.52, 8).translate(ux, POD + 2.78, uz), fid);
      }
      addPalm(...fTr.P(11.8, zL), POD + 0.36, 6.4, fid);
    }

    /* 2 Exact OSM Fenced Tennis Courts + Tectonic Resort Gazebos */
    addTennisCourt(-1132.0, 1527.8, POD + 0.12, Math.PI * 0.5, 31.0, 17.5, fid);
    addTennisCourt(-1131.0, 1494.0, POD + 0.12, Math.PI * 0.5, 31.0, 17.5, fid);
    LMK.put(matTcGranite, box(frame(-1152.0, 1564.0, 0), 0, 0, POD + 0.12, 48.0, 0.16, 4.2), fid);
    for (const [gx, gz] of [[-1132, 1566], [-1172, 1566]]) {
      putTectonicGazebo(LMK, ctx.LK, { base: matTcGranite, col: matTcWood, roof: matTcTerra, trim: matTcCream }, gx, gz, POD + 0.10, 3.6, fid);
    }
    for (const [px, pz] of [
      [-1150, 1474], [-1150, 1510], [-1150, 1554], [-1125, 1552], [-1144, 1570],
      [-1164, 1570], [-1184, 1568], [-1184, 1458], [-1164, 1458], [-1134, 1474],
    ]) {
      /* Enforce strict >= 3.0 m interior setback from podium parapet ring so zero planters overhang the rim! */
      if (!pointInRing(px, pz, ring) || distToRingBoundary(px, pz, ring) < 3.0) continue;
      LMK.put(matLeafD, cyl(px, pz, POD + 0.10, 0.85, 1.8, 1.6, 7), fid);
      addPalm(px, pz, POD + 0.16, 6.2, fid);
    }
    put3DTextOnRing(LMK, edges, mat3dWhite, 'THAMRIN RESIDENCES', scaleR(ring, 1.004), cx, cz, 1, 0, 7.2, 2.0, 0.38, fid, { minL: 16, maxFrac: 0.62 });
  });

  /* 5 Thamrin Residences 146 m Towers (1:1 thamrin_res_real2.jpg: Dark Grey Transfer Belt + Deep Recessed Loggias + Flush Stepped White Crown!) */
  for (const [id, H, hasHeli] of [
    ['w849812138', 146, false], ['w849812142', 146, true], ['w849812140', 146, false],
    ['w849812141', 146, false], ['w849812139', 146, false],
  ]) {
    addDet(id, ({ r, fid, ring, o, cx, cz }) => {
      const y0 = 24.5, yBelt = 32.5;
      const uC = (o.u0 + o.u1) * 0.5, vC = (o.v0 + o.v1) * 0.5;
      /* Grounded Double-Height Dark Cool-Grey Transfer Lobby Belt connecting tower cleanly to podium (thamrin_res_real2.jpg!) */
      putRecessedFacadeRing(LMK, ctx.LK, {
        wall: matTcGreyBelt, slab: matTcGreyBelt, trim: matTcAlu, glass: matTcDark,
      }, ring, cx, cz, y0, yBelt, fid, {
        floorH: 4.0, bayW: 4.8, recess: 0.55, spandrelH: 1.15, pierW: 0.88, cornerPierW: 1.45, openingMode: 'none',
      });
      LMK.put(matTcWhite, ext([ctx.LK.offR(ring, 0.24)], yBelt - 0.35, yBelt + 0.45), fid);

      /* Main Bright Off-White Articulated Tower Shaft w/ Deep Recessed Dark-Railed Balcony Loggias & Green-Tinted Glazing! */
      putRecessedFacadeRing(LMK, ctx.LK, {
        wall: matTcWhite, slab: matTcWhite, trim: matTcCream, accent: matTcWhite, glass: matTcGreenG, rail: matTcDark,
      }, ring, cx, cz, yBelt + 0.45, H - 2.2, fid, {
        floorH: 3.35, bayW: 4.5, recess: 0.78, spandrelH: 1.08, pierW: 0.82, cornerPierW: 1.50,
        openingMode: 'loggia', eyebrowEvery: 6, eyebrowOut: 0.30, accentEvery: 3,
      });

      /* Authentic Sleek Flush Stepped White Crown strictly conforming to tower polygon via safeInset (ZERO concave L-corner overhang!) */
      putMiteredParapetCrown(LMK, ctx.LK, {
        parapet: matTcWhite, coping: matTcAlu, roof: matTcDark,
      }, ring, H - 2.2, 2.35, fid, { wallThick: 0.68, corniceOut: 0.32, copingOut: 0.14 });
      const rMech = ctx.LK.safeInset(ring, 3.3);
      const rCler = ctx.LK.safeInset(ring, 3.6);
      const rCap  = ctx.LK.safeInset(ring, 2.95);
      const rElev = ctx.LK.safeInset(ring, 5.8);
      LMK.put(matTcGreyBelt, ext([rMech], H - 0.08, H + 3.65), fid);
      LMK.put(matAscottG,    ext([rCler], H + 3.65, H + 4.60), fid); // turquoise clerestory glass band!
      LMK.put(matTcWhite,    ext([rCap],  H + 4.60, H + 5.22), fid);
      if (hasHeli) {
        /* Flush helipad centered cleanly inside solid roof core (no colliding elevator box!) */
        const [ox, oz] = centroid(rMech);
        const hr = Math.min(o.L, o.W) * 0.28;
        LMK.put(matTcDark,  cyl(ox, oz, H + 5.24, 0.24, hr, hr, 20), fid);
        LMK.put(matTcWhite, new THREE.TorusGeometry(hr * 0.78, 0.18, 6, 20).rotateX(Math.PI * 0.5).translate(ox, H + 5.50, oz), fid);
      } else {
        LMK.put(matTcAlu, ext([rElev], H + 5.22, H + 7.10), fid);
      }
      const [mcx, mcz] = centroid(rElev);
      LMK.put(matTcAlu, cyl(mcx, mcz, H + (hasHeli ? 5.25 : 7.05), 7.5, 0.11, 0.04, 6), fid);
      LMK.put(mat3dRed, cyl(mcx, mcz, H + (hasHeli ? 12.65 : 14.45), 0.45, 0.22, 0.22, 8), fid);
    });
  }

  /* Thamrin Executive Residence Articulated Stepped Podium (w849812136, 31.5 m — 1:1 thamrin_exec_real.jpg!) */
  addDet('w849812136', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 31.5;
    putMiteredBasePlinth(LMK, ctx.LK, { plinth: matAndesite, coping: matTcCream }, ring, 0, 1.8, fid);
    putRecessedFacadeRing(LMK, ctx.LK, {
      wall: matTcWhite, slab: matTcWhite, trim: matTcCream, glass: matTcDark, accent: matLeafD,
    }, ring, cx, cz, 1.8, H - 0.8, fid, {
      floorH: 3.55, bayW: 6.2, recess: 0.65, spandrelH: 1.25, pierW: 0.85, cornerPierW: 1.40,
      minEdge: 7.5, openingMode: 'none', accentEvery: 4, eyebrowEvery: 3, eyebrowOut: 0.28,
    });
    putMiteredParapetCrown(LMK, ctx.LK, { parapet: matTcWhite, coping: matTcAlu, roof: matTcWood }, ring, H, 1.20, fid, { wallThick: 0.64, corniceOut: 0.30 });
    /* Podium Arrival Gold Portal Canopy + Rooftop Lap Pool & Cantilevered Bronze Clubhouse */
    const eEast = pickEdgeFacing(edges, ring, cx, cz, 1, 0, 14);
    if (eEast) {
      const fExC = frame(eEast.mx, eEast.mz, Math.atan2(-eEast.ox, eEast.oz));
      const snEx = (fExC.v[0] * eEast.ox + fExC.v[1] * eEast.oz) >= 0 ? 1 : -1;
      putTectonicCanopy(LMK, ctx.LK, {
        fascia: matTcOchre, soffit: matWarmLed, steel: matTcDark,
      }, fExC, 0, 0, 5.6, Math.min(18.0, eEast.l * 0.55), 5.6, fid, { dir: snEx, fasciaH: 0.78, support: 'columns', yGround: 0 });
    }
    const fExP = frame(-1225.5, 1410.0, 0.0);
    LMK.put(matAndesite, box(fExP, 0, 0, H + 0.04, 28.0, 0.16, 14.5), fid);
    LMK.put(w1Pool,      box(fExP, -2.5, 0, H + 0.18, 21.0, 0.18, 9.2), fid);
    LMK.put(matTcOchre,  box(fExP, 11.2, 0, H + 3.15, 5.2, 0.45, 7.6), fid);
    LMK.put(matBcaGlass, box(fExP, 11.2, 0, H + 0.22, 4.2, 2.95, 6.4), fid);
    for (const dx of [-11, -4, 4, 11]) addPalm(-1225.5 + dx, 1403.5, H + 0.12, 5.2, fid);
    put3DTextOnRing(LMK, edges, mat3dGold, 'THAMRIN EXECUTIVE', scaleR(ring, 1.006), cx, cz, 1, 0, 8.2, 1.70, 0.34, fid, { minL: 14, maxFrac: 0.68 });
  });

  /* Thamrin Executive Residence 183 m Tower (w849812135 — ASYMMETRIC 3-MASS STEPPED SILHOUETTE + CARVED SKY-GARDENS + KNIFE-EDGE FINS, 1:1 thamrin_exec_real.jpg!) */
  addPartDet('w849812135', ({ fid, ring, o }) => {
    const POD = 31.5;
    const u0 = o.u0, u1 = o.u1, vC = (o.v0 + o.v1) * 0.5;
    const L = o.L, W = o.W;

    /* Helper: builds one recessed stepped architectural tower mass w/ knife-edge vertical concrete shear fins rising past roofline! */
    const buildExecMass = (ua, ub, wMass, yBot, yTop, finOver, skyGardens = []) => {
      const mL = ub - ua, uM = (ua + ub) * 0.5, rec = 0.72;
      const gBands = [];
      let cur = yBot;
      for (const [ga, gb] of skyGardens) {
        if (ga > cur + 1) gBands.push([cur, ga]);
        cur = gb;
      }
      if (yTop > cur + 1) gBands.push([cur, yTop]);

      /* Recessed teal-blue curtain-wall glass core per solid band (carved cleanly open at sky-gardens!) */
      for (const [ba, bb] of gBands) {
        LMK.put(matBcaGlass, box(o, uM, vC, ba, mL - rec * 1.4, bb - ba, wMass - rec * 1.6), fid);
        for (let y = ba; y < bb - 0.5; y += 3.45) {
          LMK.put(matTcWhite, box(o, uM, vC, y, mL, 0.88, wMass), fid);
          LMK.put(matTcDark,  box(o, uM, vC, y + 1.45, mL - 0.35, 0.12, wMass - 0.35), fid); // recessed balcony rail
        }
      }
      /* Carved Positive-Negative Green Sky-Garden Loggia Caverns (exposed structural piers + lush greenery + glowing soffit visible on both flanks!) */
      for (const [ga, gb] of skyGardens) {
        LMK.put(matTcDark,  box(o, uM, vC, ga, mL * 0.54, gb - ga, wMass * 0.52), fid);
        LMK.put(matTcWhite, box(o, uM, vC, ga, mL + 0.25, 0.80, wMass + 0.95), fid);
        LMK.put(matTcLawn,  box(o, uM, vC, ga + 0.80, mL - 0.6, 0.75, wMass + 0.55), fid);
        LMK.put(matLeafL,   box(o, uM, vC, ga + 1.50, mL - 1.0, 2.8, wMass + 0.35), fid);
        LMK.put(matWarmLed, box(o, uM, vC, gb - 0.40, mL - 0.6, 0.28, wMass + 0.25), fid);
        LMK.put(matTcWhite, box(o, uM, vC, gb - 0.12, mL + 0.25, 0.80, wMass + 0.95), fid);
      }
      /* Signature Perimeter Knife-Edge White Concrete Shear Fins Protruding on BOTH Long Faces & Rising `+finOver m` Past Roofline!
         (Preserves open recessed glazing & balcony slabs on ALL 4 elevations — ZERO solid blank end-wall blockers!) */
      for (const su of [ua + 0.45, uM, ub - 0.45]) {
        for (const sv of [-wMass * 0.5 + 0.45, wMass * 0.5 - 0.45]) {
          LMK.put(matTcWhite, box(o, su, vC + sv, yBot, 0.88, (yTop - yBot) + finOver, 2.35), fid);
        }
      }
      /* End-face structural corner mullions framing the recessed glazing cleanly on both short ends */
      for (const su of [ua + 0.38, ub - 0.38]) {
        for (const sv of [-wMass * 0.24, 0, wMass * 0.24]) {
          LMK.put(matTcCream, box(o, su, vC + sv, yBot, 0.55, yTop - yBot, 0.68), fid);
        }
      }
      /* Hollow stepped flush roof parapet & recessed dark roof deck */
      LMK.put(matTcDark,  box(o, uM, vC, yTop - 0.4, mL - 1.1, 0.45, wMass - 1.1), fid);
      for (const sv of [-wMass * 0.5 + 0.32, wMass * 0.5 - 0.32]) LMK.put(matTcWhite, box(o, uM, vC + sv, yTop - 0.5, mL + 0.2, 1.55, 0.64), fid);
      for (const su of [ua + 0.32, ub - 0.32]) LMK.put(matTcWhite, box(o, su, vC, yTop - 0.5, 0.64, 1.55, wMass + 0.2), fid);
    };

    /* 1) Tall Primary Wing (u0 .. u0 + 0.46*L, y = 31.5..183.0 m, fins rising to 190.5 m!) */
    buildExecMass(u0, u0 + L * 0.46, W, POD, 183.0, 7.5, []);
    /* 2) Recessed Central Spine (u0 + 0.42*L .. u0 + 0.68*L, y = 31.5..167.0 m, 2 carved sky-garden loggias!) */
    buildExecMass(u0 + L * 0.42, u0 + L * 0.68, W - 2.4, POD, 167.0, 6.5, [[92.0, 102.5], [130.0, 140.5]]);
    /* 3) Stepped Outer Wing lifted on Exposed Tectonic Pilotis Columns over Podium Pool (y = 39.5..150.0 m!) */
    const u3a = u0 + L * 0.65, u3b = u1;
    for (const pu of [u3a + 1.8, (u3a + u3b) * 0.5, u3b - 1.8]) {
      for (const pv of [vC - W * 0.36, vC + W * 0.36]) {
        putTectonicColumn(LMK, ctx.LK, { plinth: matAndesite, shaft: matTcWhite, capital: matTcCream }, ...o.P(pu, pv), POD, 39.8, 0.62, fid, { square: true });
      }
    }
    buildExecMass(u3a, u3b, W * 0.94, 39.5, 150.0, 6.0, []);
    /* Recessed louvered mechanical bulkhead tucked behind Tall Wing knife-edge fins + twin slim masts */
    LMK.put(matTcGreyBelt, box(o, u0 + L * 0.23, vC, 183.0, L * 0.28, 4.4, W * 0.56), fid);
    LMK.put(matTcAlu,      cyl(...o.P(u0 + L * 0.23, vC), 187.4, 9.5, 0.14, 0.05, 6), fid);
    LMK.put(mat3dRed,      cyl(...o.P(u0 + L * 0.23, vC), 196.8, 0.50, 0.24, 0.24, 8), fid);
  });

  /* Grha Niaga Thamrin (w122152146 — Tectonic 16 m Modern Commercial Office) */
  addDet('w122152146', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 16.0;
    putMiteredBasePlinth(LMK, ctx.LK, { plinth: matAndesite, coping: matTcCream }, ring, 0, 1.4, fid);
    putRecessedFacadeRing(LMK, ctx.LK, {
      wall: matTcCream, slab: matTcCream, trim: matTcAlu, glass: matBcaGlass,
    }, ring, cx, cz, 1.4, H - 1.0, fid, {
      floorH: 3.4, bayW: 4.4, recess: 0.48, spandrelH: 1.15, pierW: 0.62, cornerPierW: 1.10, openingMode: 'ribbon',
    });
    putMiteredParapetCrown(LMK, ctx.LK, { parapet: matTcWhite, coping: matTcAlu, roof: matTcDark }, ring, H - 1.0, 1.5, fid, { wallThick: 0.55 });
    LMK.put(matTcGreyBelt, ext([scaleR(ring, 0.50)], H - 0.1, H + 2.3), fid);
  });

  /* ============================================================================
     2) MENARA BCA (w492250605, 230 m / 56F, RTKL Associates — TRUE TECTONIC REBUILD!)
        4-Volume Interlocking Architectural Composition grounded 100% inside w492250605:
        - Vol 4 (0..24m): Grounded podium following full OSM footprint + double-height crystal
          lobby arcade + tectonic Thamrin porte-cochère (columns + tension tie-rods) + BCA totem!
        - Vol 1 (0..217.5m): Bowed vertical-fin curtain-wall slab facing Bundaran HI & Sudirman
          with 3 carved negative-space sky-gallery shadow slots & exposed structural mega-columns,
          crowned by authentic sculpted 3D beveled `[Bunga Cengkeh Oval] + Bold Italic BCA`
          anchored on twin horizontal structural carrier rails!
        - Deep continuous vertical shadow reveal separating Vol 1 from Vol 2!
        - Vol 2 (0..226.5m): Taller stepped horizontal-spandrel glass core wing on NW flank
          with stepped outer shoulder (215.5m -> 226.5m) & RTKL twin-rail stainless mast (246m)!
        - Vol 3 (217.2..234.5m): Custom BufferGeometry vertical curved elliptical SKYE Level 56
          glass drum crown with smooth arched/sloped roof, surface-anchored vertical+horizontal
          mullions, swept coping, & SKYE Level 56 panoramic teak terrace + infinity-edge pool!
     ============================================================================ */
  addDet('w492250605', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const POD = 24.0;
    const H_FIN = 217.5;    // Volume 1: bowed vertical-fin front/rear slab cornice
    const H_CORE = 226.5;   // Volume 2: taller horizontal-spandrel NW core spine
    const H_SHOULD = 215.5; // Volume 2: stepped NW outer corner shoulder

    /* Local canonical tectonic anchor frame strictly inside w492250605 wide tower core:
       +u = (+0.545, +0.839) SE along Thamrin, -v = (+0.839, -0.545) ENE facing Bundaran HI & Jl. Thamrin! */
    const fBCA = frame(-562.0, 1435.0, 0.995);

    /* ---- VOLUME 4: GROUNDED DOUBLE-HEIGHT CRYSTAL LOBBY PODIUM & THAMRIN PARCEL (y = 0..24.0m) ---- */
    LMK.put(matAndesite, ext([scaleR(ring, 1.003)], 0.00, 1.85), fid);
    LMK.put(matBcaGlass, ext([scaleR(ring, 0.992)], 1.88, 10.60), fid);
    LMK.put(matTcCream,  ext([scaleR(ring, 0.998)], 10.64, POD - 0.14), fid);
    LMK.put(matTcDark,   ext([scaleR(ring, 0.990)], POD - 0.10, POD + 0.12), fid);
    putHollowParapet(matTcAlu, scaleR(ring, 1.004), POD - 0.12, POD + 0.85, fid, 0.68);
    /* Podium perimeter colonnade piers, lobby lintel & upper podium ribbon glazing on full OSM edges */
    const pC = centroid(ring);
    for (const e of edges(ring, 7.0)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - pC[0]) * e.n[0] + (mz - pC[1]) * e.n[1] >= 0) ? 1 : -1;
      const snV = (e.fr.v[0] * e.n[0] * outS + e.fr.v[1] * e.n[1] * outS) >= 0 ? 1 : -1;
      /* Lobby double-height perimeter piers & transfer transom beam */
      LMK.put(matTcAlu, box(e.fr, e.l * 0.5, snV * 0.28, 10.30, e.l + 0.25, 0.55, 0.58), fid);
      const stepC = Math.max(4.5, e.l / Math.max(2, Math.round(e.l / 5.4)));
      for (let u = 1.0; u <= e.l - 0.8; u += stepC) {
        LMK.put(matTcCream, box(e.fr, u, snV * 0.22, 1.85, 0.88, 8.75, 0.58), fid);
      }
      /* Upper podium horizontal architectural glazing ribbons (y = 12.2..22.4m) */
      for (const yp of [12.4, 17.2]) {
        LMK.put(matBcaGlass, box(e.fr, e.l * 0.5, snV * 0.12, yp, e.l - 2.0, 2.85, 0.22), fid);
        LMK.put(matTcAlu,    box(e.fr, e.l * 0.5, snV * 0.24, yp + 2.90, e.l - 0.8, 0.28, 0.34), fid);
      }
    }
    /* Landscaped Podium Roof Terrace Garden on SE Thamrin podium spur (u = +28..+46, y = 24.15m) */
    LMK.put(matTcLawn, box(fBCA, 36.0, -0.5, POD + 0.18, 16.5, 0.32, 11.0), fid);
    LMK.put(matTcWood, box(fBCA, 34.0, -5.0, POD + 0.22, 12.0, 0.22, 3.6), fid);
    /* Tectonic Thamrin Arrival Porte-Cochère (anchored columns + diagonal steel tension tie-rods!) + Corporate Monolith Totem */
    {
      const eTham = pickEdgeFacing(edges, ring, pC[0], pC[1], 0.96, -0.25, 14);
      if (eTham) {
        const fEnt = frame(eTham.mx, eTham.mz, Math.atan2(-eTham.ox, eTham.oz));
        const snE = (fEnt.v[0] * eTham.ox + fEnt.v[1] * eTham.oz) >= 0 ? 1 : -1;
        buildAnchoredPorteCochere(LMK, box, cyl, fEnt, {
          u0: 0, vWall: 0, outSign: snE, spanW: Math.min(18.0, eTham.l * 0.72), projD: 5.4,
          yBeam: 6.4, yBase: 0.0, nCols: 3, withTieRods: true,
        }, { metal: matTcAlu, dark: matTcDark, glass: matBcaGlass, glow: matWarmLed }, fid);
        /* Stepped granite entry apron + stainless bollards + grounded BCA Corporate Monolith Totem */
        LMK.put(matTcGranite, box(fEnt, 0, snE * 3.1, 0.02, Math.min(22.0, eTham.l * 0.84), 0.16, 6.4), fid);
        for (const bu of [-7.5, -4.5, 4.5, 7.5]) {
          LMK.put(matTcAlu, cyl(...fEnt.P(bu, snE * 5.85), 0.14, 0.88, 0.08, 0.08, 6), fid);
        }
        buildCorporateMonolithTotem(LMK, box, fEnt, {
          u: 9.8, v: snE * 4.4, yBase: 0.08, w: 1.55, h: 4.5, d: 0.44,
        }, { plinth: matAndesite, dark: matTcDark, brand: mat3dBca, metal: matTcAlu }, fid);
      }
    }

    /* ---- VOLUME 1: BOWED VERTICAL-FIN FRONT/REAR TOWER SLAB (u = -6.0..+24.0, y = 0..217.5m) ---- */
    /* Solid grounded structural tower core rising uninterrupted from y = 0 through podium to H_FIN */
    LMK.put(matBcaGlass, box(fBCA, 9.0, -1.0, 0.00, 29.6, H_FIN - 0.10, 29.6), fid);
    /* Bowed ENE (Bundaran HI / Jl. Thamrin) vertical-fin curtain wall with 3 carved negative-space sky-gallery loggias! */
    const finFront = buildBowedFinFacade(LMK, fBCA, {
      u0: -6.0, u1: 24.0, vBase: -16.0, bowAmp: 2.6, outSign: -1,
      y0: POD, y1: H_FIN, segs: 16, finPitch: 1.48, finDepth: 0.56, finWidth: 0.19, spandrelStep: 3.9,
      slots: [[40.0, 44.6, 5], [96.0, 101.4, 5], [156.0, 161.4, 5]],
    }, { glass: matBcaGlass, metal: matTcAlu, dark: matTcDark, column: matTcWhite }, fid);
    /* Bowed SW (Sudirman / Grand Indonesia West) vertical-fin curtain wall with matching carved sky-gallery loggias! */
    const finBack = buildBowedFinFacade(LMK, fBCA, {
      u0: -6.0, u1: 24.0, vBase: 14.0, bowAmp: 2.2, outSign: 1,
      y0: POD, y1: H_FIN, segs: 16, finPitch: 1.52, finDepth: 0.52, finWidth: 0.19, spandrelStep: 3.9,
      slots: [[40.0, 44.6, 5], [96.0, 101.4, 5], [156.0, 161.4, 5]],
    }, { glass: matBcaGlass, metal: matTcAlu, dark: matTcDark, column: matTcWhite }, fid);
    /* Articulated SE End Wall (u = +24.0) with vertical fin pleats, recessed corner framing & crisp parapet cap */
    LMK.put(matBcaGlass, box(fBCA, 23.95, -1.0, POD, 0.40, H_FIN - POD, 29.6), fid);
    for (let v = -15.2; v <= 13.4; v += 1.90) {
      LMK.put(matTcAlu, box(fBCA, 24.30, v, POD, 0.52, H_FIN - POD + 0.55, 0.22), fid);
    }
    for (let y = POD + 3.9; y < H_FIN; y += 3.9) {
      LMK.put(matTcAlu, box(fBCA, 24.14, -1.0, y, 0.26, 0.24, 30.0), fid);
    }
    LMK.put(matTcAlu, box(fBCA, 24.25, -1.0, H_FIN - 0.35, 0.85, 1.02, 30.8), fid);

    /* AUTHENTIC 3D BEVELED `[Bunga Cengkeh Oval] + Bold Italic BCA` EMBEDDED ON STRUCTURAL CARRIER RAILS!
       Mounted cleanly near the top of BOTH bowed vertical-fin elevations (Bundaran HI ENE & Sudirman SW — 1:1 Photos 2, 3, 4!) */
    {
      const pNE = finFront.evalCurve(0.50);
      put3DBcaLogo(
        LMK, mat3dWhite, matTcDark,
        pNE.wx + pNE.ox * 0.62, H_FIN - 10.8, pNE.wz + pNE.oz * 0.62,
        pNE.ox, pNE.oz, 5.15, 0.72, fid, { italic: 0.24, embed: 0.56 }
      );
      const pSW = finBack.evalCurve(0.50);
      put3DBcaLogo(
        LMK, mat3dWhite, matTcDark,
        pSW.wx + pSW.ox * 0.60, H_FIN - 10.8, pSW.wz + pSW.oz * 0.60,
        pSW.ox, pSW.oz, 5.15, 0.72, fid, { italic: 0.24, embed: 0.56 }
      );
    }

    /* ---- DEEP CONTINUOUS FULL-HEIGHT VERTICAL SHADOW REVEAL SLOT (u = -7.8..-6.0, 1:1 Photos 2, 3, 4!) ---- */
    LMK.put(matTcDark, box(fBCA, -6.9, -0.8, 0.00, 2.2, H_FIN - 0.4, 25.4), fid);

    /* ---- VOLUME 2: TALLER STEPPED HORIZONTAL-SPANDREL GLASS CORE WING + TWIN STEEL MAST (u = -25.0..-7.6) ---- */
    /* High Core Spine (u = -18.2..-7.6, rising to H_CORE = 226.5m — 9.0m taller than Volume 1!) */
    LMK.put(matBcaGlass, box(fBCA, -12.9, -0.8, 0.00, 10.6, H_CORE, 25.6), fid);
    for (let y = POD + 3.9; y < H_CORE; y += 3.9) {
      LMK.put(matTcAlu, box(fBCA, -12.9, -0.8, y, 10.95, 0.30, 26.0), fid);
    }
    /* Crisp architectural vertical corner framing blades on the taller glass spine */
    for (const su of [-18.2, -7.6]) for (const sv of [-13.6, 12.0]) {
      LMK.put(matTcAlu, box(fBCA, su, sv, POD, 0.52, H_CORE - POD + 0.65, 0.52), fid);
    }
    LMK.put(matTcAlu,  box(fBCA, -12.9, -0.8, H_CORE - 0.35, 11.2, 1.05, 26.4), fid);
    LMK.put(matTcDark, box(fBCA, -12.9, -0.8, H_CORE + 0.02, 9.6, 0.32, 24.4), fid);
    /* Outer NW Stepped Shoulder (u = -25.0..-18.2, rising to H_SHOULD = 215.5m — iconic stepped corner notch in Photos 2 & 4!) */
    LMK.put(matBcaGlass, box(fBCA, -21.6, -0.6, 0.00, 6.8, H_SHOULD, 21.8), fid);
    for (let y = POD + 3.9; y < H_SHOULD; y += 3.9) {
      LMK.put(matTcAlu, box(fBCA, -21.6, -0.6, y, 7.15, 0.28, 22.2), fid);
    }
    LMK.put(matTcAlu,  box(fBCA, -21.6, -0.6, H_SHOULD - 0.35, 7.4, 0.95, 22.6), fid);
    /* Enclosed dark-louvered MEP penthouse unit tucked cleanly onto the lower NW stepped shoulder */
    LMK.put(matTcDark, box(fBCA, -21.4, -0.6, H_SHOULD + 0.20, 4.8, 3.6, 14.5), fid);
    LMK.put(matTcAlu,  box(fBCA, -21.4, -0.6, H_SHOULD + 3.80, 5.1, 0.28, 14.9), fid);

    /* RTKL Twin-Rail Stepped Stainless Steel Architectural Mast anchored cleanly on Volume 2 outer high corner (1:1 Photos 2 & 4!) */
    buildSteppedArchitecturalMast(LMK, box, cyl, fBCA, {
      u: -17.6, v: -12.4, yBase: H_CORE + 0.1, mainH: 22.5, railSep: 1.75,
    }, { metal: matTcAlu, dark: matTcDark, beacon: mat3dRed }, fid);

    /* ---- VOLUME 3: ICONIC VERTICAL CURVED ELLIPTICAL GLASS SKYE CROWN DRUM + LEVEL 56 INFINITY POOL TERRACE! ---- */
    /* Custom BufferGeometry vertical elliptical glass drum (axis = Y!) rising smoothly from SE (220.2m) up to arched NW crest (234.5m) */
    buildSlopedCurvedDrum(LMK, fBCA, {
      uOff: -3.2, vOff: -1.0, rx: 15.6, rz: 11.8, y0: H_FIN - 0.3, segs: 30,
      /* Smooth arched/sloped crown rising gracefully toward Volume 2 high core & steel mast (-u -> cos(th) = -1)! */
      yTopFn: (th) => {
        const towardHigh = 0.5 * (1.0 - Math.cos(th)); // 0 at SE low end, 1 at NW high crest!
        const archLift = Math.sin(towardHigh * Math.PI) * 2.6;
        return 220.4 + towardHigh * 13.6 + archLift;
      },
      domeLift: 1.05,
      mullStepY: 3.35,
      mullStride: 1,
      copingH: 0.95,
      copingOut: 0.30,
      roofInset: 0.38,
    }, { glass: matBcaGlass, metal: matTcAlu, roof: matTcDark, glow: matCoolLed }, fid);

    /* SKYE Level 56 Panoramic Open-Air Lounge Terrace & Signature Infinity Pool Deck (wrapping SE panoramic apron, y = H_FIN!) */
    /* Structural roof slab closing Volume 1 cleanly under terrace */
    LMK.put(matTcDark,   box(fBCA, 9.0, -1.0, H_FIN - 0.24, 29.2, 0.34, 29.2), fid);
    /* SKYE Rooftop Dining & Lounge terrace around the drum: see skye-rooftop.js and its layout plan. */
    buildSkyeRooftop(ctx, fBCA, H_FIN, {
      glass: matBcaGlass, metal: matTcAlu, cream: matTcCream, granite: matTcGranite, dark: matTcDark, wood: matTcWood,
      water: w1Pool, coolLed: matCoolLed, warmLed: matWarmLed, leafL: matLeafL, leafD: matLeafD, letters: mat3dGold,
    }, fid);

    if (fid >= 0) Object.assign(FT[fid], {
      top: H_CORE + 22,
      hTxt: '230 m (56 lantai · RTKL Associates · SKYE Level 56)',
      hSrc: 'Menara BCA (RTKL 2008): 4-volume saling mengunci — fasad lengkung sirip vertikal + 3 galeri kolong berkolom mega, inti kaca bertingkat + menara mast kembar, kubah drum kaca vertikal SKYE Level 56 + kolam infinity, & logo 3D bevel Bunga Cengkeh + BCA italic.',
      note: 'Aset arsitektural tektonik penuh Menara BCA (RTKL) + mahkota drum kaca vertikal SKYE & emblem 3D Bunga Cengkeh BCA.',
    });
  });

  /* ============================================================================
     3) INDONESIA-1 NORTH (w851599145, 303 m) & SOUTH (w851599144, 280 m) — `own: true`, 1:1 CTBUH PHOTOS #2 & #3!
        - Sleek champagne-gold & silver gridded twin supertalls (Mercurio Design Lab)
        - High-ceiling colonnaded retail podium (0..24 m) + diagonal crystal corner glass pavilion
        - ONE dramatic mid-height cantilevered double-deck Skybridge (y = 114..132 m) projecting past BOTH tower flanks!
        - North Crown (268..303 m): Full-width crystal glass cube enclosing carved floating golden sculptural sky-atrium!
        - South Crown (248..280 m): Dense champagne-silver 3D diagrid lattice crown wrapping all 4 upper faces!
     ============================================================================ */
  const indCenters = {};
  for (const [id, H, isSouth] of [['w851599145', 303, false], ['w851599144', 280, true]]) {
    addDet(id, ({ r, fid, ring, o, cx, cz, scaleR }) => {
      indCenters[id] = { cx, cz, fid, ring, o };
      const POD = 24.0;
      const H_SHAFT = isSouth ? 248.0 : 268.0;
      /* Colonnaded tall ground podium (0..24 m) with double-height vertical silver/champagne piers */
      LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], 0, 1.8), fid);
      LMK.put(matInd1Glass, ext([scaleR(ring, 0.945)], 1.8, POD), fid);
      LMK.put(w1Champ,      ext([scaleR(ring, 1.010)], POD - 1.4, POD + 0.5), fid);
      for (const e of edges(ring, 6)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.6; s <= e.l - 1.2; s += 3.2) {
          LMK.put(matTcAlu, box(e.fr, s, -0.35 * outS, 1.8, 0.52, POD - 2.6, 1.25), fid);
        }
      }
      /* Main Champagne-Gold & Silver Gridded Curtain-Wall Shaft (24 -> H_SHAFT) */
      LMK.put(matInd1Glass, ext([scaleR(ring, 0.986)], POD, H_SHAFT), fid);
      for (let y = POD + 4.4; y < H_SHAFT; y += 4.4) {
        LMK.put(y % 17.6 < 4.4 ? w1Champ : matTcAlu, ext([scaleR(ring, 1.005)], y, y + 0.42), fid);
      }
      for (const ym of [94, 178]) LMK.put(matTcDark, ext([scaleR(ring, 1.007)], ym, ym + 2.4), fid);
      for (const e of edges(ring, 6)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.8; s <= e.l - 1.4; s += 3.8) {
          LMK.put(w1Champ, box(e.fr, s, -0.28 * outS, POD, 0.34, H_SHAFT - POD, 0.58), fid);
        }
        /* Bold vertical silver corner framing piers */
        LMK.put(matTcAlu, box(e.fr, 0.4, -0.38 * outS, POD, 1.05, H - POD, 1.05), fid);
      }
      /* CROWN DESIGN — 1:1 CTBUH PHOTOS #2 & #3! */
      const cH = H - H_SHAFT;
      if (!isSouth) {
        /* NORTH TOWER CROWN (268 -> 303 m): Full-width crystal glass cube enclosure housing carved floating GOLDEN sculptural sky-atrium! */
        LMK.put(matBcaGlass, ext([scaleR(ring, 0.988)], H_SHAFT, H), fid);
        for (const e of edges(ring, 6)) {
          const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
          const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
          for (let s = 3.0; s < e.l - 2.0; s += 5.5) LMK.put(matTcAlu, box(e.fr, s, -0.22 * outS, H_SHAFT, 0.24, cH, 0.42), fid);
        }
        putHollowParapet(matTcAlu, scaleR(ring, 1.002), H - 1.2, H + 0.6, fid, 0.65);
        /* Sculpted Carved Golden Floating Atrium Portal protruding/glowing through upper glass cube! */
        const fCr = frame(cx, cz, o.a);
        const gw = Math.min(o.L, o.W) * 0.88;
        LMK.put(w1Champ,    box(fCr, 0, 0, H_SHAFT + cH * 0.56, gw, cH * 0.24, gw * 0.94), fid); // golden upper overhang hood
        LMK.put(w1Champ,    box(fCr, -gw * 0.36, 0, H_SHAFT + cH * 0.22, gw * 0.26, cH * 0.58, gw * 0.88), fid); // sculpted side cheek
        LMK.put(w1Champ,    box(fCr,  gw * 0.36, 0, H_SHAFT + cH * 0.22, gw * 0.26, cH * 0.58, gw * 0.88), fid);
        LMK.put(matWarmLed, box(fCr, 0, 0, H_SHAFT + cH * 0.54, gw * 0.68, 0.48, gw * 0.82), fid); // iconic glowing golden sky-atrium cavern!
        LMK.put(matTcDark,  box(fCr, 0, 0, H_SHAFT + cH * 0.24, gw * 0.44, cH * 0.30, gw * 0.48), fid); // dramatic dark carved void center
        LMK.put(matTcDark,  ext([scaleR(ring, 0.96)], H - 1.0, H - 0.35), fid);
        for (const e of edges(scaleR(ring, 0.996), 4)) LMK.put(matCoolLed, box(e.fr, e.l * 0.5, 0, H + 0.48, e.l + 0.2, 0.30, 0.42), fid);
      } else {
        /* SOUTH TOWER CROWN (248 -> 280 m): Dense champagne-silver 3D Diagonal Diagrid Lattice Crown (1:1 CTBUH Photos #2 & #3!) */
        LMK.put(matInd1Glass, ext([scaleR(ring, 0.960)], H_SHAFT, H - 0.8), fid);
        for (const e of edges(ring, 6)) {
          const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
          const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
          const nCols = Math.max(5, Math.round(e.l / 5.2)), nRows = 5;
          const du = e.l / nCols, dy = cH / nRows;
          for (let ci = 0; ci < nCols; ci++) {
            for (let ri = 0; ri < nRows; ri++) {
              const uC = (ci + 0.5) * du, yC = H_SHAFT + (ri + 0.5) * dy;
              const dLen = Math.hypot(du, dy);
              const dAng = Math.atan2(dy, du);
              for (const sgn of [-1, 1]) {
                const gD = new THREE.BoxGeometry(dLen, 0.48, 0.68);
                gD.rotateZ(sgn * dAng);
                gD.rotateY(e.fr.ry);
                const [px, pz] = e.fr.P(uC, -0.34 * outS);
                gD.translate(px, yC, pz);
                LMK.put(w1Champ, gD, fid);
              }
            }
          }
          /* Horizontal ring bands every 2 tiers */
          for (let ri = 0; ri <= nRows; ri += 2) {
            LMK.put(matTcAlu, box(e.fr, e.l * 0.5, -0.38 * outS, H_SHAFT + ri * dy, e.l + 0.5, 0.52, 0.72), fid);
          }
        }
        putHollowParapet(w1Champ, scaleR(ring, 1.004), H - 1.2, H + 0.6, fid, 0.68);
        LMK.put(matTcDark, ext([scaleR(ring, 0.95)], H - 1.1, H - 0.35), fid);
        for (const e of edges(scaleR(ring, 0.996), 4)) LMK.put(matWarmLed, box(e.fr, e.l * 0.5, 0, H + 0.48, e.l + 0.2, 0.30, 0.42), fid);
      }
      put3DTextOnRing(LMK, edges, mat3dGold, 'INDONESIA 1', scaleR(ring, 1.008), cx, cz, 1, 0, 14.5, 2.2, 0.42, fid, { minL: 12, maxFrac: 0.70 });

      /* Connecting Podium Gallery + ONE ICONIC CANTILEVERED MID-HEIGHT SKYBRIDGE (y = 114..132 m, 1:1 CTBUH Photos #2 & #3!) */
      if (indCenters.w851599145 && indCenters.w851599144) {
        const iN = indCenters.w851599145, iS = indCenters.w851599144;
        const dx = iS.cx - iN.cx, dz = iS.cz - iN.cz, dist = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
        const fBr = frame((iN.cx + iS.cx) * 0.5, (iN.cz + iS.cz) * 0.5, ang); // u = North->South between towers, v = East/West overhang!
        /* Sleek low glazed retail gallery + corner crystalline entrance pavilion (y = 0..19 m) */
        LMK.put(matInd1Glass, box(fBr, 0, 0, 0.4, dist * 0.62, 16.5, 22.0), iN.fid);
        LMK.put(matTcAlu,     box(fBr, 0, 0, 16.9, dist * 0.65, 0.85, 22.8), iN.fid);
        LMK.put(matTcLawn,    box(fBr, 0, 0, 17.75, dist * 0.56, 0.55, 18.5), iN.fid);
        LMK.put(matBcaGlass,  box(fBr, dist * 0.68, -22.0, 0.4, 20.0, 12.0, 18.0), iS.fid); // diagonal crystal entrance pavilion (CTBUH Photo #3!)
        LMK.put(matTcAlu,     box(fBr, dist * 0.68, -22.0, 12.4, 20.6, 0.65, 18.6), iS.fid);

        /* THE ICONIC CANTILEVERED DOUBLE-DECKER SKYBRIDGE (y = 114 -> 132 m, projecting boldly +13 m past BOTH flanks!) */
        const sbSpan = dist * 0.78, sbCant = 54.0; // spans between towers AND projects wide left/right just like CTBUH Photos #2 & #3!
        /* Lower & upper cantilevered fuselage decks */
        LMK.put(matTcAlu,     box(fBr, 0, 0, 114.0, sbSpan, 1.4, sbCant), iN.fid);
        LMK.put(matInd1Glass, box(fBr, 0, 0, 115.4, sbSpan - 1.2, 6.2, sbCant - 1.2), iN.fid);
        LMK.put(matTcAlu,     box(fBr, 0, 0, 121.6, sbSpan + 0.8, 1.4, sbCant + 1.2), iN.fid);
        LMK.put(matInd1Glass, box(fBr, 0, 0, 123.0, sbSpan - 1.2, 6.2, sbCant - 1.2), iN.fid);
        LMK.put(matTcAlu,     box(fBr, 0, 0, 129.2, sbSpan + 0.6, 1.4, sbCant + 0.8), iN.fid);
        /* Sculpted vertical white-silver center knuckle spine wrapping the cantilevered wing (CTBUH Photo #2!) */
        LMK.put(matTcWhite,   box(fBr, 0, 0, 113.4, 7.2, 18.2, sbCant + 2.4), iN.fid);
        /* Sleek silver-slate aerospace rooftop deck atop Skybridge + twin recessed green sky-planter strips (1:1 CTBUH Photos #2 & #3!) */
        LMK.put(matTcDark,  box(fBr, 0, 0, 130.6, sbSpan * 0.92, 0.35, sbCant * 0.92), iN.fid);
        for (const sv of [-sbCant * 0.30, sbCant * 0.30]) {
          LMK.put(matTcLawn, box(fBr, 0, sv, 130.95, sbSpan * 0.72, 0.45, 3.2), iN.fid);
        }
        for (const sv of [-sbCant * 0.5, sbCant * 0.5]) {
          LMK.put(matWarmLed, box(fBr, 0, sv, 114.4, sbSpan - 1.0, 0.36, 0.42), iN.fid);
          LMK.put(matWarmLed, box(fBr, 0, sv, 122.2, sbSpan - 1.0, 0.32, 0.42), iN.fid);
        }
      }
      if (fid >= 0) Object.assign(FT[fid], { top: H + 4, hTxt: `${H} m (Indonesia-1 ${isSouth ? 'South' : 'North'})`, hSrc: 'Indonesia-1 Twin Towers (Mercurio Design Lab): menara kembar kaca sampanye-perak, skybridge kantilever 2-tingkat, mahkota kaca atrium emas (North) & kisi diagrid 3D (South).', note: `Aset arsitektural penuh Indonesia-1 ${isSouth ? 'South' : 'North'} Tower (Mercurio Design Lab) + skybridge kantilever & mahkota khas.` });
    });
  }

  /* ============================================================================
     4) FIFTY SEVEN PROMENADE: SKY57 (w884084448, 201.6 m) & CITY57 (w884084449, 130 m) — `own: true`!
     ============================================================================ */
  const p57Centers = {};
  for (const [id, H] of [['w884084448', 201.6], ['w884084449', 130.0]]) {
    addDet(id, ({ r, fid, ring, cx, cz, scaleR }) => {
      p57Centers[id] = { cx, cz, fid };
      LMK.put(matAndesite, ext([scaleR(ring, 1.004)], 0, 2.0), fid);
      LMK.put(matBcaGlass, ext([scaleR(ring, 0.982)], 2.0, H), fid);
      for (let y = 6.0; y < H; y += 3.8) LMK.put(w1Champ, ext([scaleR(ring, 1.004)], y, y + 0.42), fid);
      for (let yh = 24; yh < H - 4; yh += 24) LMK.put(w1Champ, ext([scaleR(ring, 1.018)], yh, yh + 0.95), fid);
      putHollowParapet(w1Champ, scaleR(ring, 1.006), H - 1.5, H + 3.2, fid, 0.65);
      if (p57Centers.w884084448 && p57Centers.w884084449) {
        const s = p57Centers.w884084448, c = p57Centers.w884084449;
        const dx = c.cx - s.cx, dz = c.cz - s.cz, dist = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
        const fBr = frame((s.cx + c.cx) * 0.5, (s.cz + c.cz) * 0.5, ang);
        LMK.put(matBcaGlass, box(fBr, 0, 0, 82, dist * 0.80, 7.2, 10.5), s.fid);
        LMK.put(w1Champ,     box(fBr, 0, 0, 81.4, dist * 0.82, 0.72, 11.2), s.fid);
        LMK.put(w1Pool,      box(fBr, 0, 0, 89.3, dist * 0.46, 0.45, 5.8), s.fid);
        LMK.put(matTcLawn,   box(fBr, dist * 0.30, 0, 89.3, dist * 0.13, 0.8, 8.8), s.fid);
        LMK.put(matTcLawn,   box(fBr, -dist * 0.30, 0, 89.3, dist * 0.13, 0.8, 8.8), s.fid);
      }
    });
  }

  /* ============================================================================
     5) NORTH THAMRIN LANDMARKS (1:1 ALEX PHOTO #1!):
        - Gereja Katolik Santa Theresia Menteng (w485813982, 1934 J.Th. van Oyen Art Deco cruciform church!)
        - Kompleks Sekolah Santa Theresia (w127338668, w486500801, w486500803)
        - Gedung Parkir Sarinah (w1514023977)
        - Pertamina Oil Center (w120691386) & ARTOTEL Thamrin (w317753794)
     ============================================================================ */
  /* 5A) Gereja Katolik Santa Theresia (w485813982 — 1:1 Photo #1 Right!) */
  addDet('w485813982', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const fCh = frame(o.cx, o.cz, o.a);
    const L = Math.max(28, o.L), W = Math.max(20, o.W);
    const Hnave = 10.8;
    /* Cruciform cream-stucco masonry nave + dark plinth + tall stained-glass arched side windows */
    LMK.put(matAndesite, ext([scaleR(ring, 1.006)], 0, 1.0), fid);
    LMK.put(matTcCream,  ext([scaleR(ring, 0.996)], 1.0, Hnave), fid);
    for (const e of edges(ring, 5)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.6; s < e.l - 2.2; s += 4.2) {
        LMK.put(matChurchG, box(e.fr, s, -0.22 * outS, 2.4, 1.55, 5.8, 0.36), fid);
      }
    }
    /* Steep Terracotta-Red Tiled Cruciform Gable Roofs (Main Nave + Transept Cross Arms!) */
    addPitchedRoof(fCh, -L * 0.48, L * 0.48, -W * 0.28, W * 0.28, Hnave, 6.2, true,  matTcTerra, matTcCream, fid);
    addPitchedRoof(fCh, -L * 0.20, L * 0.24, -W * 0.48, W * 0.48, Hnave, 5.4, false, matTcTerra, matTcCream, fid);
    /* Iconic 1934 Square Front Art Deco Bell Tower (24 m) + Louvered Belfry + Glowing Golden Cross! */
    const btU = -L * 0.42;
    LMK.put(matTcWhite, box(fCh, btU, 0, 0.0, 6.8, 22.5, 6.8), fid);
    LMK.put(matTcTerra, box(fCh, btU, 0, 22.5, 7.4, 0.95, 7.4), fid);
    LMK.put(matChurchG, box(fCh, btU, 0, 14.5, 7.1, 4.2, 3.2), fid);
    LMK.put(matChurchG, box(fCh, btU, 0, 14.5, 3.2, 4.2, 7.1), fid);
    /* Golden Cross crowning bell tower summit */
    const [bx, bz] = fCh.P(btU, 0);
    LMK.put(mat3dGold, box(fCh, btU, 0, 23.4, 0.42, 4.8, 0.42), fid);
    LMK.put(mat3dGold, box(fCh, btU, 0, 26.2, 0.42, 0.42, 2.6), fid);
    /* Three grand entrance arches on front churchyard portal */
    for (const dv of [-3.4, 0, 3.4]) {
      LMK.put(matTcWood, box(fCh, -L * 0.50 - 0.12, dv, 0.4, 0.45, 4.6, 2.1), fid);
    }
    if (fid >= 0) Object.assign(FT[fid], { top: 28, hTxt: '24 m (Cagar Budaya 1934)', hSrc: 'Gereja Santa Theresia Menteng (J.Th. van Oyen, 1934): gereja salib Art Deco beratap genteng terakota & menara lonceng bersalib emas.' });
  });

  /* 5B) Kompleks Sekolah Santa Theresia (colonial terracotta-roofed courtyard wings, Photo #1 bottom-right!) */
  for (const [id, H] of [['w127338668', 10.5], ['w486500801', 8.5], ['w486500803', 10.5]]) {
    addDet(id, ({ r, fid, ring, scaleR }) => {
      LMK.put(matAndesite, ext([scaleR(ring, 1.004)], 0, 0.9), fid);
      LMK.put(matTcCream,  ext([scaleR(ring, 0.996)], 0.9, H - 2.4), fid);
      LMK.put(matResWarmG, ext([scaleR(ring, 0.986)], 2.2, H - 3.0), fid);
      for (let y = 1.6; y < H - 2.2; y += 3.5) LMK.put(matTcCream, ext([scaleR(ring, 1.002)], y, y + 1.25), fid);
      /* Crisp colonial terracotta tiled eaves & pitched roof cap matching Photo #1 */
      LMK.put(matTcTerra, ext([scaleR(ring, 1.028)], H - 2.4, H - 1.1), fid);
      LMK.put(matTcTerra, ext([scaleR(ring, 0.90)],  H - 1.1, H + 0.4), fid);
      LMK.put(matTcTerra, ext([scaleR(ring, 0.72)],  H + 0.4, H + 1.5), fid);
    });
  }

  /* 5C) Gedung Parkir Sarinah (w1514023977, 16 m — open concrete louvered parking deck + rooftop cars!) */
  addDet('w1514023977', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 15.5;
    LMK.put(matTcDark, ext([scaleR(ring, 0.975)], 0, H - 0.6), fid);
    for (let y = 0.0; y <= H - 1.0; y += 3.1) {
      LMK.put(matTcWhite, ext([scaleR(ring, 1.004)], y, y + 1.15), fid);
    }
    LMK.put(matTcAsphalt, ext([scaleR(ring, 0.985)], H - 0.6, H), fid);
    putHollowParapet(matTcWhite, scaleR(ring, 1.006), H - 0.6, H + 0.95, fid, 0.55);
    /* Neat rows of parked cars on Gedung Parkir Sarinah rooftop deck! */
    const fPk = frame(o.cx, o.cz, o.a);
    const carP = [matTcWhite, matTcDark, matTcAlu, matTcStripeR, matTcStripeB];
    for (let u = -o.L * 0.42; u <= o.L * 0.42; u += 4.2) {
      for (const dv of [-5.2, 5.2]) {
        const cm = carP[Math.abs(Math.round(u + dv)) % carP.length];
        LMK.put(cm,        box(fPk, u, dv, H + 0.06, 1.85, 0.85, 4.2), fid);
        LMK.put(matTcDark, box(fPk, u, dv, H + 0.90, 1.52, 0.48, 2.0), fid);
      }
    }
  });

  /* 5D) Pertamina Oil Center · Pertamina Training & Consulting (w120691386, 32 m — FULL ARCHITECTURAL UPGRADE!) & ARTOTEL Thamrin */
  addDet('w120691386', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 32.0, POD = 7.4;
    LMK.put(matAndesite, ext([scaleR(ring, 1.006)], 0, 1.6), fid);
    LMK.put(matBcaGlass, ext([scaleR(ring, 0.968)], 1.6, H - 1.8), fid);
    LMK.put(matTcCream,  ext([scaleR(ring, 1.004)], POD - 0.8, POD + 0.6), fid);
    for (let y = POD + 3.4; y < H - 1.6; y += 3.4) {
      LMK.put(matTcCream, ext([scaleR(ring, 1.004)], y, y + 1.15), fid);
    }
    /* Crisp vertical cream precast brise-soleil sun-breakers + deep glazing reveals on all 4 facades */
    for (const e of edges(ring, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.8; s < e.l - 1.4; s += 3.6) {
        LMK.put(matTcWhite, box(e.fr, s, -0.34 * outS, POD, 0.44, H - POD - 1.2, 0.72), fid);
      }
      /* Double-height lobby stone columns along Thamrin front */
      for (let s = 2.4; s < e.l - 1.8; s += 6.0) {
        LMK.put(matAndesite, box(e.fr, s, -0.32 * outS, 1.6, 0.65, POD - 2.2, 0.68), fid);
      }
    }
    putHollowParapet(matTcWhite, scaleR(ring, 1.010), H - 1.8, H + 0.8, fid, 0.62);
    /* Louvered mechanical penthouse & rooftop chiller plant */
    LMK.put(matTcDark, ext([scaleR(ring, 0.55)], H - 0.1, H + 3.0), fid);
    LMK.put(matTcAlu,  ext([scaleR(ring, 0.57)], H + 2.6, H + 3.15), fid);
    /* Cantilevered Thamrin arrival porte-cochère facing West (-X) + 3D `PERTAMINA` + Tricolor Emblem! */
    const eW = pickEdgeFacing(edges, ring, cx, cz, -1, 0, 20);
    if (eW) {
      const fCan = frame(eW.mx + eW.ox * 2.8, eW.mz + eW.oz * 2.8, Math.atan2(-eW.ox, eW.oz));
      LMK.put(matTcDark,  box(fCan, 0, 0, 5.4, 18.0, 0.68, 6.2), fid);
      LMK.put(matWarmLed, box(fCan, 0, 0, 5.18, 16.0, 0.16, 5.2), fid);
      for (const du of [-7.5, -2.5, 2.5, 7.5]) LMK.put(matTcAlu, cyl(...fCan.P(du, 2.5), 0.0, 5.6, 0.24, 0.20, 8), fid);
      /* Flush 3D Pertamina tricolor emblem (red, blue, green) + 3D white `PERTAMINA` on Thamrin upper cornice & canopy */
      const [cnX, cnZ] = fCan.P(0, 2.8);
      put3DStandingSign(LMK, mat3dWhite, matTcDark, 'PERTAMINA', cnX, 6.08, cnZ, eW.ox, eW.oz, 1.25, 0.30, fid, { track: 0.16 });
      const mP = put3DTextOnRing(LMK, edges, mat3dWhite, 'PERTAMINA', scaleR(ring, 1.008), cx, cz, -1, 0, H - 3.6, 2.2, 0.42, fid, { minL: 20, maxFrac: 0.58, embed: 0.32 });
      if (mP) {
        const fEm = frame(mP.wx + mP.ox * 0.22 - mP.oz * (mP.wOut * 0.5 + 2.8), mP.wz + mP.oz * 0.22 + mP.ox * (mP.wOut * 0.5 + 2.8), Math.atan2(-mP.ox, mP.oz));
        LMK.put(matTcStripeR, box(fEm, -0.7, 0, H - 2.3, 1.35, 1.15, 0.44), fid);
        LMK.put(matMrtBlue,   box(fEm,  0.6, 0, H - 3.6, 1.35, 1.15, 0.44), fid);
        LMK.put(matMrtGreen,  box(fEm,  0.6, 0, H - 2.1, 1.35, 1.15, 0.44), fid);
      }
    }
    if (fid >= 0) Object.assign(FT[fid], { top: H + 4, hTxt: '32 m (Oil Center · Pertamina Training)', hSrc: 'Oil Center Thamrin / Pertamina Training & Consulting: brise-soleil vertikal krem-putih, kanopi drop-off Thamrin, & huruf timbul 3D PERTAMINA.', note: 'Aset arsitektural penuh Oil Center / Pertamina Training & Consulting + huruf timbul 3D PERTAMINA.' });
  });
  /* Artotel Thamrin (w317753794) is owned canonically by kebon-sirih-hotels.js (full Darbotz 360° mural); zero duplicate shell here! */

  /* 5E) South Thamrin Nine & Bundaran HI Surrounding Mid-Rise Buildings (ALL bespoke own:true — ZERO raw procedural boxes!) */
  for (const [id, H, stoneM, glassM, roofType] of [
    ['w123620142', 35.0, matTcCream, matResWarmG, 'flat'],
    ['w499209228', 28.0, matTcTan,   matResWarmG, 'flat'],
    ['w120827500', 45.5, matTcWhite, matBcaGlass, 'flat'],
    ['w276160438', 28.0, matTcCream, matBcaGlass, 'flat'],
    ['w276160439', 14.0, matTcWhite, matBcaGlass, 'garden'],
    ['w120827473', 35.0, matTcAlu,   matBcaGlass, 'flat'],
    ['w203858729', 12.0, matTcAlu,   matBcaGlass, 'flat'],
    ['w203858715', 14.0, matTcCream, matResWarmG, 'terra'],
    ['w338596271',  9.0, matTcTan,   matResWarmG, 'terra'],
    ['w122140788', 46.0, matTcWhite, matBcaGlass, 'flat'],
    ['w120827523', 45.0, matTcCream, matBcaGlass, 'flat'],
    ['w499209227', 25.0, matTcCream, matBcaGlass, 'flat'],
    ['w303431173', 25.0, matTcWhite, matResWarmG, 'flat'],
  ]) {
    addDet(id, ({ r, fid, ring, cx, cz, scaleR }) => {
      LMK.put(matAndesite, ext([scaleR(ring, 1.004)], 0, 1.5), fid);
      LMK.put(glassM,      ext([scaleR(ring, 0.974)], 1.5, H - 1.5), fid);
      for (let y = 1.5; y < H - 1.4; y += 3.5) LMK.put(stoneM, ext([scaleR(ring, 1.003)], y, y + 1.10), fid);
      for (const e of edges(ring, 8)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.4; s < e.l - 1.8; s += 4.6) {
          LMK.put(stoneM, box(e.fr, s, -0.26 * outS, 1.5, 0.42, H - 3.0, 0.54), fid);
        }
      }
      if (roofType === 'terra') {
        LMK.put(matTcTerra, ext([scaleR(ring, 1.030)], H - 1.6, H - 0.5), fid);
        LMK.put(matTcTerra, ext([scaleR(ring, 0.86)],  H - 0.5, H + 0.9), fid);
        LMK.put(matTcTerra, ext([scaleR(ring, 0.64)],  H + 0.9, H + 2.0), fid);
      } else {
        putHollowParapet(stoneM, scaleR(ring, 1.008), H - 1.5, H + 0.65, fid, 0.55);
        if (roofType === 'garden') LMK.put(matTcLawn, ext([scaleR(ring, 0.84)], H - 0.1, H + 0.45), fid);
        else LMK.put(matTcDark, ext([scaleR(ring, 0.58)], H - 0.1, H + 2.4), fid);
      }
    });
  }

  /* ============================================================================
     6) 3D LETTERING & ARCHITECTURAL ELEVATIONS ON EXISTING HEROES
        (Sarinah 3D Red Standing Letters + 2022 Amphitheater, Sinarmas Tower 2 Circular Helipad + 3D Letters,
         The Plaza Sloped Glass Sail Crown + 3D `THE PLAZA`, Grand Hyatt 3D `GRAND HYATT`, Plaza Indonesia & Grand Indonesia 3D Letters!)
     ============================================================================ */
  {
    const fidUp = addFeat('m', { id: 'thamrin_cfd_3d_upgrades', n: 'Kompleks Thamrin · 3D Signage & Amphitheater', t: 'commercial', h: 12 }, [-492, 1050], 16);

    /* 6A) Photo-backed west steps and seating, with a single physical script
       sign. The podium owns its canopy and the tower owns its mechanical roof. */
    if (REC.b.some(b => b.id === 'w97550317')) {
      buildSarinahAnjungan(ctx,fidUp,{
        paver:matTcGranite,stone:matTcDark,wood:matTcWood,
        rail:matTcAlu,soil:matTcLawn,red:mat3dRed,
      });
    }

    /* 6B) Plaza BII's helipad and sign are part of the w120691249 tower
       assembly in thamrin-corridor, not this independent CFD overlay. */

    /* 6C) The Plaza Office Tower rooftop crown (208 m green-and-white H helipad, chiller yards, BMU & 3D `ThePlaza`)
           is owned and built flush inside katedral-istiqlal-hi.js (zero duplicate sloped crown burying the helipad!). */

    /* 6D) Grand Hyatt & Plaza Indonesia 3D lettering (`HYATT` & `PLAZA INDONESIA`) now built flush inside katedral-istiqlal-hi.js (zero floating / duplicate text!) */

    /* 6E) Grand Indonesia 3D lettering is now mounted flush on verified OSM edges inside katedral-istiqlal-hi.js (zero floating!) */
  }

  /* ============================================================================
     7) JL. M.H. THAMRIN CFD BOULEVARD, PUBLIC REALM, MRT ENTRANCES,
        TREE-LINED SURFACE PARKING LOTS (PULLMAN / WISMA NUSANTARA / SARINAH / SINARMAS),
        & SALURAN CIDENG CANAL EMBANKMENT (1:1 ALEX PHOTOS #1, #2, #3!)
     ============================================================================ */
  {
    const fidEnv = addFeat('m', { id: 'thamrin_cfd_streetscape_kit', n: 'Koridor CFD Jl. M.H. Thamrin · Promenade, Parkiran & Fasilitas Publik', t: 'civic', h: 5 }, [-492, 1120], 20);
    const TREES = ctx.state && Array.isArray(ctx.state.TREEDATA) ? ctx.state.TREEDATA : null;
    if (!ctx.state.EXTRA_TREES) ctx.state.EXTRA_TREES = [];
    if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];

    const pushTree = (x, z, sp) => {
      ctx.state.EXTRA_TREES.push([x, z, sp, 0.96, 1.8, 2]);
    };
    const pushShrub = (x, z, sc = 1.35) => {
      window.__EXTRA_SHRUBS.push([x, 0.18, z, (x + z) * 0.1, sc, sc * 0.65, sc * 0.92, 0.18, 0.54, 0.22]);
    };
    /* Fast local spatial exclusion for ENTIRE Thamrin City + Waduk Melati + Bundaran HI + Thamrin Nine super-corridor! */
    const hiOcc = [];
    if (Array.isArray(OCC)) {
      for (let i = 0; i < OCC.length; i++) {
        const rg = OCC[i]; if (!rg || rg.length < 3) continue;
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let k = 0; k < rg.length; k++) { const p = rg[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
        if (x1 >= -1520 && x0 <= -250 && z1 >= 720 && z0 <= 1940) hiOcc.push([rg, x0, x1, z0, z1]);
      }
    }
    const hiWaters = [];
    if (REC && Array.isArray(REC.a)) {
      for (let i = 0; i < REC.a.length; i++) {
        const a = REC.a[i];
        if (!a || a.t !== 'wa' || !a.r || !a.r[0]) continue;
        const rg = orient(a.r.map(pts2))[0];
        if (!rg || rg.length < 3) continue;
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let k = 0; k < rg.length; k++) { const p = rg[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
        if (x1 >= -1520 && x0 <= -250 && z1 >= 720 && z0 <= 1940) hiWaters.push([rg, x0, x1, z0, z1, a.id]);
      }
    }
    const hiRoads = [];
    if (Array.isArray(ROADS)) {
      for (let i = 0; i < ROADS.length; i++) {
        const rd = ROADS[i]; const pts = rd?.pl?.p || rd?.pts;
        if (!pts || pts.length < 2) continue;
        let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let k = 0; k < pts.length; k++) { const p = pts[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
        if (x1 >= -1520 && x0 <= -250 && z1 >= 720 && z0 <= 1940) hiRoads.push([pts, (rd.r?.w || 6) * 0.5, x0, x1, z0, z1]);
      }
    }
    const distSeg2 = (px, pz, ax, az, bx, bz) => {
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
      let t = ((px - ax) * dx + (pz - az) * dz) / l2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const ex = ax + dx * t - px, ez = az + dz * t - pz;
      return ex * ex + ez * ez;
    };
    const inHiWater = (x, z, pad = 2.0) => {
      const pad2 = pad * pad;
      for (let i = 0; i < hiWaters.length; i++) {
        const w = hiWaters[i];
        if (x < w[1] - pad || x > w[2] + pad || z < w[3] - pad || z > w[4] + pad) continue;
        const rg = w[0];
        if (inRing(x, z, rg)) return true;
        if (pad > 0.25) {
          for (let k = 0; k < rg.length; k++) {
            const p1 = rg[k], p2 = rg[(k + 1) % rg.length];
            if (distSeg2(x, z, p1[0], p1[1], p2[0], p2[1]) < pad2) return true;
          }
        }
      }
      return false;
    };
    const inHiBld = (x, z, pad = 2.0) => {
      /* Never plant inside Bundaran HI roundabout & water basin circle (center ~(-496, 1264), outer asphalt R~72 m)! */
      if (Math.hypot(x + 496, z - 1264) < 74 + pad) return true;
      /* Exclude Plaza Indonesia / Grand Hyatt SE Arrival Forecourt sightline & Halte Bundaran HI ASTRA box */
      if (x > -506 && x < -484 && z > 1018 && z < 1182) return true;
      if (x > -562 && x < -530 && z > 1150 && z < 1184) return true;
      /* Exclude Thamrin City NE Rotunda (-1090, 1178), SE Rotunda (-1111, 1305), & North Porte-Cochere bridge sightlines so NO tree blocks 3D ThamrinCity logos! */
      if (Math.hypot(x + 1089.5, z - 1178.0) < 22.0) return true;
      if (Math.hypot(x + 1111.5, z - 1305.5) < 28.5) return true;
      if (x > -1266 && x < -1242 && z > 1134 && z < 1160) return true;
      if (inHiWater(x, z, pad)) return true;
      const pad2 = pad * pad;
      for (let i = 0; i < hiOcc.length; i++) {
        const b = hiOcc[i];
        if (x < b[1] - pad || x > b[2] + pad || z < b[3] - pad || z > b[4] + pad) continue;
        const rg = b[0];
        if (inRing(x, z, rg)) return true;
        if (pad > 0.25) {
          for (let k = 0; k < rg.length; k++) {
            const p1 = rg[k], p2 = rg[(k + 1) % rg.length];
            if (distSeg2(x, z, p1[0], p1[1], p2[0], p2[1]) < pad2) return true;
          }
        }
      }
      return false;
    };
    const nearHiRoad = (x, z, pad = 2.2) => {
      if (typeof ctx.roadNear === 'function' && ctx.roadNear(x, z, -1, pad)) return true;
      for (let i = 0; i < hiRoads.length; i++) {
        const rd = hiRoads[i], hw = rd[1] + pad;
        if (x < rd[2] - hw || x > rd[3] + hw || z < rd[4] - hw || z > rd[5] + hw) continue;
        const pts = rd[0], hw2 = hw * hw;
        for (let k = 0; k < pts.length - 1; k++) {
          if (distSeg2(x, z, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]) < hw2) return true;
        }
      }
      return false;
    };
    const safePlant = (x, z, sp = 1, withShrub = true, padBld = 2.0, padRd = 2.2) => {
      if (inHiBld(x, z, padBld) || nearHiRoad(x, z, padRd)) return false;
      pushTree(x, z, sp);
      if (withShrub) pushShrub(x + 1.3, z - 0.9, 1.45);
      return true;
    };
    const scatterParkBelt = (x0, x1, z0, z1, stepX = 11.5, stepZ = 11.5, palmChance = 0.28, addTurf = false) => {
      let sG = ((Math.round(x0 * 7) ^ Math.round(z0 * 13)) >>> 0) + 9137;
      const rn = () => { sG = (sG * 1664525 + 1013904223) >>> 0; return sG / 4294967296; };
      for (let x = x0; x <= x1; x += stepX) {
        for (let z = z0; z <= z1; z += stepZ) {
          const px = x + (rn() - 0.5) * stepX * 0.48;
          const pz = z + (rn() - 0.5) * stepZ * 0.48;
          if (inHiBld(px, pz, 2.2) || nearHiRoad(px, pz, 2.4)) continue;
          const sp = rn() < palmChance ? 3 : (rn() < 0.35 ? 11 : 1);
          pushTree(px, pz, sp);
          pushShrub(px + (rn() - 0.5) * 2.8, pz + (rn() - 0.5) * 2.8, 1.25 + rn() * 0.65);
          if (addTurf && !inHiBld(px, pz, 4.2) && !nearHiRoad(px, pz, 4.2)) {
            LMK.put(matTcLawn, box(frame(px, pz, 0), 0, 0, 0.03, stepX * 0.85, 0.14, stepZ * 0.85), fidEnv);
          }
        }
      }
    };

    /* 7A) Continuous Revitalized Thamrin Wide Granite CFD Promenades (verified clear of road asphalt curbs!) */
    const addCfdPromenade = (xMid, zMid, wX, lZ, sideSign) => {
      const fP = frame(xMid, zMid, 0);
      LMK.put(matTcGranite, box(fP, 0, 0, 0.02, wX, 0.16, lZ), fidEnv);
      LMK.put(matAndesite,  box(fP, sideSign * (wX * 0.5 - 0.22), 0, 0.04, 0.44, 0.18, lZ), fidEnv);
      const nB = Math.max(2, Math.floor(lZ / 18.0));
      for (let i = 0; i < nB; i++) {
        const bz = -lZ * 0.42 + (nB === 1 ? 0 : (lZ * 0.84) * (i / (nB - 1)));
        const bx = sideSign * (wX * 0.5 - 1.35);
        /* Granite planter bed + lush shrubs + shade tree */
        LMK.put(matTcCream, box(fP, bx, bz, 0.18, 1.65, 0.52, 5.2), fidEnv);
        LMK.put(matLeafL,   box(fP, bx, bz, 0.68, 1.35, 0.62, 4.7), fidEnv);
        const [tx, tz] = fP.P(bx, bz);
        if (i % 2 === 0) pushTree(tx, tz, (i % 4 === 0) ? 1 : 3);
        /* Warm wooden CFD pedestrian bench */
        if (bz + 4.4 < lZ * 0.46) {
          LMK.put(matTcDark, box(fP, bx, bz + 4.0, 0.18, 0.58, 0.40, 2.2), fidEnv);
          LMK.put(matTcWood, box(fP, bx, bz + 4.0, 0.54, 0.64, 0.09, 2.3), fidEnv);
        }
        /* Stainless steel protective bollards + modern slim boulevard streetlamp */
        for (const dz of [-3.2, 0.0, 3.2]) {
          const [blX, blZ] = fP.P(sideSign * (wX * 0.5 - 0.35), bz + dz);
          LMK.put(matTcAlu, cyl(blX, blZ, 0.18, 0.82, 0.075, 0.08, 6), fidEnv);
        }
        if (i % 2 === 1) {
          const [lx, lz] = fP.P(sideSign * (wX * 0.5 - 0.65), bz + 6.5);
          LMK.put(matTcDark,  cyl(lx, lz, 0.18, 7.2, 0.10, 0.14, 6), fidEnv);
          LMK.put(matWarmLed, box(fP, sideSign * (wX * 0.5 - 1.15), bz + 6.5, 7.25, 1.15, 0.16, 0.32), fidEnv);
        }
      }
    };
    /* East Thamrin (South of Sarinah -> Sinarmas -> Pullman -> Wisma Nusantara -> Mandarin Oriental -> ICBC) */
    addCfdPromenade(-462.5,  645.0,  9.5, 225.0, -1); // Sinarmas Land Plaza & Jl. Sunda -> Jl. Lombok
    addCfdPromenade(-462.5,  975.0,  9.5, 260.0, -1); // Oil Center -> Plaza Bank Index -> Plasa Permata -> Pullman
    addCfdPromenade(-457.0, 1525.0,  9.5, 210.0, -1); // Kedutaan Jerman -> Graha Mandiri -> ICBC North
    /* West Thamrin (Menara Topas -> Lippo -> Indonesia-1 -> Japan Embassy -> Plaza Indonesia -> Menara BCA -> Thamrin Nine) */
    addCfdPromenade(-521.5,  645.0,  8.5, 215.0,  1); // Menara Topas -> Lippo Thamrin
    addCfdPromenade(-522.0,  955.0,  9.5, 240.0,  1); // Indonesia-1 -> Japan Embassy -> Plaza Indonesia North
    addCfdPromenade(-521.5, 1560.0,  9.5, 225.0,  1); // Menara BCA -> Thamrin Plaza -> UOB Plaza

    /* 7B) Crisp White CFD Zebra Crossings Spanning Jl. M.H. Thamrin at Every Protocol Junction! */
    for (const zCross of [995, 1185, 1345, 1590, 1745]) {
      const fZ = frame(-492.0, zCross, 0);
      for (let sx = -20.0; sx <= 20.0; sx += 2.2) {
        if (Math.abs(sx) < 2.2) continue; // preserve central TransJakarta median divider!
        LMK.put(matTcWhite, box(fZ, sx, 0, 0.08, 1.05, 0.04, 5.4), fidEnv);
      }
    }

    /* 7C) 4 Architectural Glass-and-Steel MRT Bundaran HI Bank DKI Entrance Canopies + Blue-Green MRT Totems! */
    for (const [mx, mz, dir] of [[-521.5, 1142, 1], [-521.5, 1068, 1], [-462.5, 1138, -1], [-462.5, 1066, -1]]) {
      const fM = frame(mx, mz, 0);
      LMK.put(matTcGranite, box(fM, 0, 0, 0.16, 4.6, 0.25, 11.5), fidEnv);
      LMK.put(matBcaGlass,  box(fM, 0, 0, 0.40, 4.2, 3.25, 10.6), fidEnv);
      LMK.put(matMrtBlue,   box(fM, 0, 0, 3.65, 4.9, 0.52, 11.8), fidEnv);
      LMK.put(matMrtGreen,  box(fM, dir * 2.48, 0, 3.72, 0.12, 0.26, 11.2), fidEnv);
      /* Iconic vertical MRT Jakarta blue-green wayfinding totem */
      LMK.put(matMrtBlue,  box(fM, dir * 1.4, 6.8, 0.18, 0.65, 4.2, 0.35), fidEnv);
      LMK.put(matMrtGreen, box(fM, dir * 1.4, 6.8, 3.45, 0.70, 0.65, 0.38), fidEnv);
      LMK.put(matCoolLed,  box(fM, dir * 1.4, 6.8, 2.85, 0.68, 0.32, 0.38), fidEnv);
    }

    /* 7D) Car Free Day (CFD) Community Activity Canopies, Hydration Booths, Bike Racks & Stage Aprons! */
    for (const [tx, tz, ang, count] of [
      [-454.0, 1178.0, 0, 3],  // Bundaran HI NE CFD Hydration & Aerobic tents
      [-523.5, 1490.0, 0, 2],  // Menara BCA / Grand Indonesia CFD community booths
    ]) {
      const fCfd = frame(tx, tz, ang);
      for (let k = 0; k < count; k++) {
        const dz = (k - (count - 1) * 0.5) * 6.8;
        /* Crisp white pop-up 3.4x3.4m pyramidal event canopy tent + table + hydration dispenser */
        for (const sx of [-1.5, 1.5]) for (const sz of [-1.5, 1.5]) {
          LMK.put(matTcAlu, cyl(...fCfd.P(sx, dz + sz), 0.18, 2.35, 0.045, 0.045, 6), fidEnv);
        }
        const gTop = new THREE.ConeGeometry(2.55, 1.15, 4).rotateY(Math.PI * 0.25);
        const [px, pz] = fCfd.P(0, dz);
        gTop.translate(px, 3.05, pz);
        LMK.put(k % 2 ? matTcWhite : matMrtBlue, gTop, fidEnv);
        LMK.put(matTcWhite, box(fCfd, 0, dz, 0.18, 1.6, 0.82, 2.2), fidEnv);
      }
      /* Stainless steel CFD bicycle parking racks beside the tents */
      for (let r = 0; r < 5; r++) {
        LMK.put(matTcAlu, box(fCfd, 0, (count * 3.4) + 1.4 + r * 0.85, 0.18, 1.25, 0.72, 0.08), fidEnv);
      }
    }

    /* 7E) REAL TREE-LINED SURFACE PARKING LOTS FILLED WITH INSTANCED PARKED CARS (THAMRIN + THAMRIN CITY + COSMO PARK ROOFTOP!) */
    const PARK_CARS = [...ROOF_PARK_CARS];
    let _sP = 481927;
    const rndP = () => { _sP = (_sP * 1664525 + 1013904223) >>> 0; return _sP / 4294967296; };
    const CAR_PAL = [0x1a1e24, 0x262c36, 0xdfe2e8, 0x9aa2ad, 0x22385c, 0x8e2424, 0x3b424c, 0xc8c5bc];
    const fillParkingLot = (x0, x1, z0, z1, rowStepZ = 10.5, slotStepX = 3.2, withTrees = true, safeCheck = false) => {
      const wL = x1 - x0, dL = z1 - z0, mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      if (!safeCheck) {
        LMK.put(matTcAsphalt, box(frame(mx, mz, 0), 0, 0, 0.04, wL, 0.12, dL), fidEnv);
      } else {
        /* Clean granite-bordered asphalt parking cells (eliminates raw checkerboard tar holes!) */
        for (let bx = x0 + 4; bx <= x1 - 4; bx += 8) {
          for (let bz = z0 + 4; bz <= z1 - 4; bz += 8) {
            if (inHiBld(bx, bz, 2.2) || nearHiRoad(bx, bz, 2.4)) continue;
            LMK.put(matTcRoofDeck, box(frame(bx, bz, 0), 0, 0, 0.04, 8.2, 0.10, 8.2), fidEnv);
            LMK.put(matTcAsphalt,  box(frame(bx, bz, 0), 0, 0, 0.06, 7.8, 0.10, 7.8), fidEnv);
          }
        }
      }
      for (let z = z0 + 4.5; z <= z1 - 4.5; z += rowStepZ) {
        if (!safeCheck) {
          LMK.put(matTcWhite, box(frame(mx, z, 0), 0, 0, 0.15, wL - 4.0, 0.04, 0.24), fidEnv);
        }
        for (let x = x0 + 3.2; x <= x1 - 3.2; x += slotStepX) {
          if (safeCheck && (inHiBld(x, z, 2.8) || nearHiRoad(x, z, 3.0))) continue;
          if (safeCheck) LMK.put(matTcWhite, box(frame(x, z, 0), 0, 0, 0.16, slotStepX - 0.3, 0.03, 0.22), fidEnv);
          if (rndP() < 0.22) continue;
          if (!safeCheck || (!inHiBld(x, z - 2.3, 2.2) && !nearHiRoad(x, z - 2.3, 2.4))) {
            PARK_CARS.push({ x, y: 0.52, z: z - 2.3, yaw: 0, col: CAR_PAL[(rndP() * CAR_PAL.length) | 0] });
          }
          if (rndP() > 0.26 && (!safeCheck || (!inHiBld(x, z + 2.3, 2.2) && !nearHiRoad(x, z + 2.3, 2.4)))) {
            PARK_CARS.push({ x, y: 0.52, z: z + 2.3, yaw: Math.PI, col: CAR_PAL[(rndP() * CAR_PAL.length) | 0] });
          }
        }
        if (withTrees) {
          for (let x = x0 + 6.0; x <= x1 - 6.0; x += 18.0) {
            if (safeCheck && (inHiBld(x, z, 2.8) || nearHiRoad(x, z, 2.8))) continue;
            pushTree(x, z, 1);
            pushShrub(x + 1.2, z + 0.6, 1.15);
          }
        }
      }
    };
    fillParkingLot(-368, -333, 1060, 1148, 11.5, 3.4, true);  // Pullman & Wisma Nusantara East Parking Lot (w203858825)
    fillParkingLot(-456, -372, 1173, 1210, 11.5, 3.4, true);  // Wisma Nusantara South Plaza Parking (w203858783)
    fillParkingLot(-366, -280, 1166, 1222, 12.0, 3.6, true);  // Wisma Nusantara SE Garden Parking Lot (w203858788)
    fillParkingLot(-444, -372,  498,  528, 11.0, 3.5, false); // Sarinah South Rear Parking Apron (w1514023986)
    fillParkingLot(-443, -415,  846,  912, 11.5, 3.4, true);  // Sinarmas / Oil Center Rear Parking Lot (w203858820)

    /* ---- NEW THAMRIN CITY / WADUK MELATI / KEBON KACANG SURFACE PARKING LOTS (ELIMINATES ALL EMPTY CONCRETE VOIDS!) ---- */
    fillParkingLot(-1194, -1086, 1344, 1430, 11.5, 3.3, false, true); // Zone A: Thamrin City South Main Surface Parking Plaza (open sightline!)
    fillParkingLot(-1372, -1258, 1296, 1368, 11.5, 3.4, true, true);  // Zone C: Thamrin City SW Kebon Kacang Surface Parking!
    fillParkingLot(-1368, -1254, 1432, 1492, 11.5, 3.5, true, true);  // Grha Niaga / Thamrin Residences West Surface Parking!
    fillParkingLot(-994,  -916,  1540, 1574, 11.0, 3.4, true, true);  // Waduk Melati SE Community & Pujasera Parking Strip!

    if (PARK_CARS.length && ctx.WORLD_ANCHORS) {
      if (!ctx.WORLD_ANCHORS.parkedVehicles) ctx.WORLD_ANCHORS.parkedVehicles = [];
      const pv = ctx.WORLD_ANCHORS.parkedVehicles;
      const _c = new THREE.Color();
      const kinds = ['car', 'suv', 'sedan', 'hatch', 'mpvLux'];
      for (let i = 0; i < PARK_CARS.length; i++) {
        const c = PARK_CARS[i];
        const cy = c.y != null ? Math.max(0.10, c.y - 0.36) : 0.14;
        _c.setHex(c.col);
        pv.push({ x: c.x, y: cy, z: c.z, yaw: c.yaw + Math.PI * 0.5, kind: kinds[i % kinds.length], r: _c.r, g: _c.g, b: _c.b });
      }
    }

    /* 7F) SALURAN CIDENG CANAL EMBANKMENT & LUSH GREEN BANK (Photo #1 bottom-left, x=-620..-555, z=560..760!) */
    for (let k = 0; k < 14; k++) {
      const t = k / 13;
      const cx0 = -562.0 - t * 68.0, cz0 = 565.0 + t * 185.0;
      const fC = frame(cx0, cz0, Math.atan2(185, -68));
      LMK.put(matCanalWall, box(fC, 0, -4.5, -0.2, 16.5, 1.35, 0.65), fidEnv);
      LMK.put(matCanalWall, box(fC, 0,  4.5, -0.2, 16.5, 1.35, 0.65), fidEnv);
      LMK.put(matTcAlu,     box(fC, 0, -4.5,  1.25, 16.0, 0.12, 0.14), fidEnv);
      LMK.put(matTcAlu,     box(fC, 0,  4.5,  1.25, 16.0, 0.12, 0.14), fidEnv);
      pushTree(cx0 - 9.5, cz0 + 2.0, (k % 3 === 0) ? 11 : 1);
      pushShrub(cx0 - 7.5, cz0 + 3.2, 1.55);
      pushShrub(cx0 + 7.5, cz0 - 2.0, 1.40);
    }

    /* 7G) BUNDARAN HI FULL LUSH TROPICAL GREEN BELT, GARDENS, PLANTERS & THAMRIN NINE PARK CORRIDOR (1:1 ALEX PHOTOS #5, #7, #8, #9!)
           Eliminates EVERY barren dirt/grey patch around Plaza Indonesia, Kempinski, GI, Mandarin Oriental, Wisma Nusantara,
           Deutsche Bank, Indonesia-1, Autograph/Agora, Jl. Palembang/Baturaja/Kota Bumi, & Jl. Sumenep / The City Tower! */
    /* 1) Bundaran HI SE Quadrant — Mandarin Oriental, Deutsche Bank & Ex-British Embassy Dense Tropical Canopy Grove (Photo #5 foreground!) */
    scatterParkBelt(-468, -325, 1228, 1438, 10.5, 10.5, 0.30, true);
    /* 2) Bundaran HI SW Quadrant — Hotel Indonesia Kempinski Heritage Lawn & Grand Indonesia East/North Green Buffer (Photos #5 & #7!) */
    scatterParkBelt(-675, -518, 1196, 1408, 11.0, 11.0, 0.38, true);
    /* 3) Bundaran HI NE Quadrant — Wisma Nusantara & Pullman Palm Forecourt & Gardens (Photo #4!) */
    scatterParkBelt(-468, -366, 1038, 1218, 11.0, 11.0, 0.46, true);
    /* 4) Bundaran HI NW Quadrant — Plaza Indonesia & Grand Hyatt Thamrin + Jl. H.M. Saleh Ishak Luxury Green Promenade (Photo #1 & #9!) */
    scatterParkBelt(-720, -512, 982, 1198, 11.5, 11.5, 0.42, false);
    /* Crisp sculpted limestone planter boxes + trimmed hedges + benches lining Plaza Indonesia East Thamrin frontage (zero barren grey strip!) */
    for (const [px, pz, rot] of [
      [-524.5, 1004, 0.27], [-521.8, 1020, 0.24], [-519.2, 1062, 0.14],
      [-518.6, 1084, 0.04], [-519.0, 1106, 0.04], [-520.2, 1134, 0.04],
      [-523.5, 1158, -0.35], [-548.0, 1184, 0.0], [-578.0, 1185, 0.0],
      [-618.0, 1175, -0.14], [-642.0, 1171, -0.14], [-676.0, 1166, -0.14],
    ]) {
      if (inHiBld(px, pz, 0.8) || nearHiRoad(px, pz, 1.2)) continue;
      const fPl = frame(px, pz, rot);
      LMK.put(matTcCream, box(fPl, 0, 0, 0.16, 2.2, 0.56, 6.2), fidEnv);
      LMK.put(matLeafL,   box(fPl, 0, 0, 0.70, 1.8, 0.68, 5.6), fidEnv);
      LMK.put(matTcWood,  box(fPl, 1.45, 0, 0.52, 0.58, 0.10, 2.4), fidEnv);
      LMK.put(matTcDark,  box(fPl, 1.45, 0, 0.16, 0.52, 0.38, 2.2), fidEnv);
      safePlant(px, pz, 3, false, 1.0, 1.2);
    }
    /* 5) Indonesia-1 North/South, Japan Embassy & Oil Center / Pertamina Landscaped Park Belt (CTBUH Photo #3!) */
    scatterParkBelt(-685, -445, 755, 982, 11.5, 11.5, 0.24, true);
    /* 6) Thamrin Nine, Agora, Le Parc, Jl. Palembang/Baturaja/Kota Bumi & Jl. Sumenep / The City Tower Dense Green Belt (Photo #8!) */
    scatterParkBelt(-810, -510, 1495, 1895, 12.0, 12.0, 0.22, true);
    scatterParkBelt(-468, -285, 1445, 1860, 10.5, 10.5, 0.25, true); // Dense Jl. Sumenep & City Tower tropical tree grove (Photo #8 right!)

    /* ============================================================================
       7H) THAMRIN CITY, WADUK MELATI, ASCOTT & THAMRIN RESIDENCES FULL SITE KIT & PUBLIC ENVIRONMENT
           - Exact-polygon concrete sheet-pile retaining walls (turap beton), inspection jogging promenades & railings around
             Waduk Melati (w28789240) & Saluran Cideng (w28958445) + UPK Badan Air floating barge + Pump House + 2 Bridges!
           - Taman Kota Timur Waduk Melati (x=-1008..-906, z=1350..1542): lush green park, paved jogging path, 3 gazebos,
             outdoor basketball/futsal court, park benches, boundary wall, Pujasera tents, & dense tropical tree canopy!
           - Thamrin City South & SW Public Plazas: pos parkir + boom barrier gates, covered Parkir Motor canopies,
             Ojol/TransJakarta Feeder shelters, shuttle vans, kanstin sidewalks, bollards, streetlamps, & zebra crossings!
       ============================================================================ */
    {
      const fidWm = addFeat('m', { id: 'waduk_melati_thamrin_city_site_kit', n: 'Taman Waduk Melati, Parkiran & Fasilitas Publik Thamrin City', t: 'park', h: 6 }, [-1050, 1410], 24);

      /* 7H-1) EXACT-POLYGON CONCRETE SHEET-PILE EMBANKMENT (TURAP BETON), JOGGING PROMENADE & RAILING AROUND WADUK MELATI & CIDENG! */
      for (const wRec of hiWaters) {
        const wId = wRec[5];
        if (wId !== 'w28789240' && wId !== 'w28958445') continue;
        const wRing = wRec[0];
        const wc = centroid(wRing);
        for (const e of edges(wRing, 2.5)) {
          const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
          if (mz > 1650 || mz < 1165) continue;
          /* Determine true outward direction AWAY from water interior using test probe point! */
          const testX = mx + e.n[0] * 1.5, testZ = mz + e.n[1] * 1.5;
          const outDir = inRing(testX, testZ, wRing) ? -1 : 1; // +1 means +e.n points into land, -1 means -e.n points into land
          /* Note: in box(e.fr, u, v, ...), +v corresponds to -e.n! So v = -outDir * dist goes OUTWARD onto land! */
          /* Concrete sheet-pile retaining wall (turap beton) anchored deep into carved canal/waduk bed + cap beam right on water edge */
          LMK.put(matCanalWall, box(e.fr, e.l * 0.5, -outDir * 0.38, -1.55, e.l + 0.5, 2.65, 0.78), fidWm);
          LMK.put(matTcGranite, box(e.fr, e.l * 0.5, -outDir * 0.38,  1.05, e.l + 0.5, 0.16, 0.92), fidWm);
          /* 2.8 m concrete paving-block waterfront inspection & jogging promenade + steel safety railing */
          LMK.put(matTcGranite, box(e.fr, e.l * 0.5, -outDir * 2.1,  0.08, e.l + 0.6, 0.22, 2.8), fidWm);
          /* Smooth continuous landscaped green berm hugging landward edge of Waduk Melati West Bank (replaces checkerboard squares!) */
          if (wId === 'w28789240' && mx < -1042 && mz > 1320 && mz < 1610) {
            LMK.put(matTcLawn, box(e.fr, e.l * 0.5, -outDir * 5.6, 0.05, e.l + 1.0, 0.14, 4.4), fidWm);
          }
          LMK.put(matTcAlu,     box(e.fr, e.l * 0.5, -outDir * 0.72, 1.18, e.l,       0.09, 0.10), fidWm);
          LMK.put(matTcAlu,     box(e.fr, e.l * 0.5, -outDir * 0.72, 0.68, e.l,       0.06, 0.08), fidWm);
          for (let s = 2.0; s < e.l - 1.0; s += 4.5) {
            LMK.put(matTcAlu, box(e.fr, s, -outDir * 0.72, 0.28, 0.08, 0.95, 0.08), fidWm);
          }
          /* Waterfront park lamps & overhanging tropical shade trees along the landward promenade edge */
          for (let s = 8.0; s < e.l - 4.0; s += 20.0) {
            const [lx, lz] = e.fr.P(s, -outDir * 3.1);
            if (!nearHiRoad(lx, lz, 2.2) && !inHiBld(lx, lz, 1.5)) {
              LMK.put(matTcDark,  cyl(lx, lz, 0.20, 5.4, 0.08, 0.11, 6), fidWm);
              LMK.put(matWarmLed, cyl(lx, lz, 5.55, 0.38, 0.24, 0.18, 8), fidWm);
            }
            const [tx, tz] = e.fr.P(s + 5.0, -outDir * 5.8);
            safePlant(tx, tz, (Math.round(tx + tz) % 3 === 0) ? 11 : 1, true, 1.8, 2.2);
          }
        }
        void wc;
      }

      /* 2 Real Bridges Spanning Saluran Cideng (w28958445) w/ Grounded Canal Abutments & Structural Girders */
      {
        /* Bridge 1: Steel-truss covered pedestrian footbridge w/ grounded bank abutments & steel girders (z=1232) */
        const fBr1 = frame(-1042.5, 1232.0, -0.14);
        for (const au of [-11.2, 11.2]) LMK.put(matCanalWall, box(fBr1, au, 0, -1.60, 2.4, 3.0, 4.6), fidWm);
        for (const sv of [-1.45, 1.45]) LMK.put(matTcDark, box(fBr1, 0, sv, 0.82, 22.0, 0.42, 0.28), fidWm);
        LMK.put(matTcGranite, box(fBr1, 0, 0, 1.18, 22.4, 0.42, 3.8), fidWm);
        for (const sv of [-1.85, 1.85]) {
          LMK.put(matTcAlu, box(fBr1, 0, sv, 1.58, 22.0, 1.12, 0.14), fidWm);
          LMK.put(matTcAlu, box(fBr1, 0, sv, 4.15, 22.0, 0.18, 0.18), fidWm);
          for (let u = -9.5; u <= 9.5; u += 3.8) LMK.put(matTcAlu, box(fBr1, u, sv, 1.55, 0.16, 2.65, 0.16), fidWm);
        }
        LMK.put(matBcaGlass, box(fBr1, 0, 0, 4.25, 22.5, 0.18, 4.3), fidWm);
        /* Bridge 2: Jl. Kebon Kacang / Thamrin Boulevard concrete bridge w/ grounded bank abutments & box girders (z=1296) */
        const fBr2 = frame(-1046.0, 1296.0, -0.14);
        for (const au of [-13.2, 13.2]) LMK.put(matCanalWall, box(fBr2, au, 0, -1.60, 2.8, 2.40, 16.4), fidWm);
        for (const sv of [-5.2, 0, 5.2]) LMK.put(matCanalWall, box(fBr2, 0, sv, -0.08, 26.0, 0.62, 0.72), fidWm);
        LMK.put(matTcAsphalt, box(fBr2, 0, 0, 0.45, 26.4, 0.65, 13.5), fidWm);
        for (const sv of [-6.8, 6.8]) {
          LMK.put(matTcGranite, box(fBr2, 0, sv, 0.55, 26.4, 0.65, 1.6), fidWm);
          for (let k = -4; k <= 4; k++) {
            LMK.put(k % 2 ? matTcStripeY : matTcDark, box(fBr2, k * 2.7, sv + (sv > 0 ? 0.65 : -0.65), 1.15, 2.55, 0.85, 0.28), fidWm);
          }
        }
      }

      /* Dinas SDA Rumah Pompa Waduk Melati (Dry Land on North-East Bank!) + Iconic Orange UPK Badan Air Floating Barge (waduk_melati.jpg!) */
      {
        const fPm = frame(-976.0, 1344.0, -0.18);
        LMK.put(matTcGranite, box(fPm, 0, 0, 0.06, 14.5, 0.18, 10.5), fidWm);
        LMK.put(matTcWhite,   box(fPm, 0, 0, 0.22, 11.5, 4.4, 7.6), fidWm);
        LMK.put(matMrtBlue,   box(fPm, 0, 0, 4.55, 12.2, 0.65, 8.2), fidWm);
        addPitchedRoof(fPm, -6.0, 6.0, -4.2, 4.2, 5.15, 1.9, true, matMrtBlue, matTcWhite, fidWm);
        /* Orange UPK Badan Air floating dredging/trash-skimmer barge anchored to Waduk Melati waterline! */
        const fBg = frame(-1044.0, 1435.0, 0.18);
        const bgY0 = (ctx.terrain && ctx.terrain.mode !== 'flat') ? (ctx.terrain.constants.LAKE_WATER_Y - 0.14) : 0.12;
        LMK.put(matBargeOrg, box(fBg, 0, 0, bgY0, 4.8, 0.95, 11.5), fidWm);
        LMK.put(matTcDark,   box(fBg, 0, 0.5, bgY0 + 0.83, 3.2, 0.85, 7.2), fidWm);
        LMK.put(matTcStripeY, box(fBg, 0, -3.5, bgY0 + 0.93, 2.2, 1.6, 2.4), fidWm); // mini excavator cabin!
      }

      /* 7H-2) TAMAN KOTA & RUANG TERBUKA HIJAU TIMUR WADUK MELATI (Zone B: SMOOTH CONTINUOUS POLYGON PARK + SMOOTH CURVED JOGGING TRACK!) */
      {
        /* Smooth continuous green park polygon hugging Waduk Melati East shoreline (ZERO checkerboard squares!) */
        const eastParkPoly = [
          [-1031, 1396], [-1033, 1474], [-1001, 1488], [-998, 1538],
          [-914, 1536], [-914, 1412], [-968, 1364], [-1018, 1364],
        ];
        LMK.put(matTcLawn, ext([eastParkPoly], 0.03, 0.13), fidWm);
        /* Smooth continuous tangent-aligned granite jogging track curving gracefully through Taman Waduk Melati Timur! */
        const jogPts = [
          [-988, 1372], [-974, 1388], [-964, 1410], [-962, 1432],
          [-970, 1456], [-984, 1478], [-988, 1502], [-978, 1524],
        ];
        for (let i = 0; i < jogPts.length - 1; i++) {
          const [x0, z0] = jogPts[i], [x1, z1] = jogPts[i + 1];
          const len = Math.hypot(x1 - x0, z1 - z0);
          const fJ = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, Math.atan2(z1 - z0, x1 - x0));
          LMK.put(matTcGranite, box(fJ, 0, 0, 0.13, len + 1.4, 0.09, 3.2), fidWm);
        }
        /* Public Outdoor Basketball / Futsal Multi-Court (x=-954, z=1468) with hoops, lines, fence & floodlights */
        {
          const bx = -954.0, bz = 1468.0;
          if (!inHiBld(bx, bz, 6.0) && !nearHiRoad(bx, bz, 4.0)) {
            const fBk = frame(bx, bz, 0.0);
            LMK.put(matCourtGrn,  box(fBk, 0, 0, 0.12, 19.5, 0.14, 31.0), fidWm);
            LMK.put(matTcTerra,   box(fBk, 0, 0, 0.20, 15.2, 0.12, 26.5), fidWm);
            LMK.put(matTcWhite,   box(fBk, 0, 0, 0.30, 14.8, 0.04, 0.18), fidWm);
            LMK.put(matTcWhite,   new THREE.TorusGeometry(2.2, 0.10, 6, 16).rotateX(Math.PI * 0.5).translate(bx, 0.33, bz), fidWm);
            for (const sz of [-12.2, 12.2]) {
              LMK.put(matTcDark,  cyl(bx, bz + sz, 0.24, 3.4, 0.10, 0.12, 6), fidWm);
              LMK.put(matTcWhite, box(fBk, 0, sz * 0.94, 2.95, 1.85, 1.15, 0.12), fidWm); // basketball backboard!
            }
            for (const sx of [-9.4, 9.4]) for (const sz of [-14.8, 14.8]) {
              LMK.put(matTcAlu,   cyl(bx + sx, bz + sz, 0.20, 7.2, 0.08, 0.11, 6), fidWm);
              LMK.put(matCoolLed, box(fBk, sx * 0.94, sz * 0.94, 7.1, 0.85, 0.30, 0.22), fidWm);
            }
          }
        }
        /* 3 Tectonic Park Gazebos (grounded plinth -> pedestal columns -> ring beam -> cone roof + finial!) + Benches */
        for (const [gx, gz] of [[-982, 1412], [-948, 1420], [-976, 1506]]) {
          if (inHiBld(gx, gz, 4.0) || nearHiRoad(gx, gz, 3.5)) continue;
          putTectonicGazebo(LMK, ctx.LK, { base: matTcGranite, col: matTcWood, roof: matTcTerra, trim: matTcCream }, gx, gz, 0.12, 3.8, fidWm);
          LMK.put(matTcWood,  box(frame(gx + 5.2, gz, 0), 0, 0, 0.50, 0.60, 0.10, 2.4), fidWm);
          LMK.put(matTcDark,  box(frame(gx + 5.2, gz, 0), 0, 0, 0.16, 0.54, 0.36, 2.2), fidWm);
        }
        /* Pujasera / Street-Food Canopy Cluster along South edge of Taman Waduk Melati */
        for (let k = 0; k < 5; k++) {
          const tx = -982 + k * 7.2, tz = 1528.0;
          if (inHiBld(tx, tz, 3.0) || nearHiRoad(tx, tz, 3.0)) continue;
          const fSt = frame(tx, tz, 0);
          for (const sx of [-1.6, 1.6]) for (const sz of [-1.6, 1.6]) LMK.put(matTcAlu, cyl(tx + sx, tz + sz, 0.14, 2.4, 0.05, 0.05, 5), fidWm);
          LMK.put(k % 2 ? matTcStripeB : matTcStripeO, new THREE.ConeGeometry(2.6, 1.1, 4).rotateY(Math.PI * 0.25).translate(tx, 3.05, tz), fidWm);
          LMK.put(matTcWhite, box(fSt, 0, 0, 0.16, 2.2, 0.85, 1.1), fidWm);
        }
        /* Dense tropical park trees & lush multi-tier shrub groves covering East & West banks of Waduk Melati (ZERO square turf artifacts!) */
        scatterParkBelt(-1008, -908, 1352, 1538, 10.5, 10.5, 0.22, false);
        scatterParkBelt(-1115, -1064, 1340, 1595, 10.5, 10.5, 0.28, false); // West Bank lush trees & shrubs hugging continuous green berm!
      }

      /* 7H-3) THAMRIN CITY SOUTH & SW PUBLIC PARKING PLAZA PROPS: POS PARKIR, BOOM GATES, PARKIR MOTOR, SHUTTLE VANS, OJOL SHELTERS & CROSSWALKS! */
      {
        const addPosParkirAndGate = (gx, gz, ang) => {
          if (inHiBld(gx, gz, 2.5) || nearHiRoad(gx, gz, 2.2)) return;
          const fG = frame(gx, gz, ang);
          LMK.put(matTcGranite, box(fG, 0.6, 0, -0.06, 5.2, 0.28, 3.4), fidWm); // grounded concrete island plinth!
          LMK.put(matBcaGlass,  box(fG, 0, 0, 0.22, 2.4, 2.45, 2.2), fidWm);    // recessed booth glazing core
          LMK.put(matTcWhite,   box(fG, 0, 0, 0.22, 2.8, 1.05, 2.6), fidWm);    // lower masonry knee wall
          for (const sx of [-1.22, 1.22]) for (const sz of [-1.12, 1.12]) LMK.put(matTcWhite, box(fG, sx, sz, 1.25, 0.36, 1.50, 0.36), fidWm);
          LMK.put(matMrtBlue,   box(fG, 0, 0, 2.72, 3.5, 0.44, 3.3), fidWm);
          LMK.put(matTcStripeO, box(fG, 2.1, 0, 0.20, 0.48, 1.15, 0.48), fidWm);
          for (let b = 0; b < 5; b++) {
            LMK.put(b % 2 ? matTcWhite : matTcStripeR, box(fG, 2.7 + b * 0.85, 0, 1.02, 0.82, 0.12, 0.10), fidWm);
          }
          LMK.put(matTcGranite, box(fG, -2.4, 0, -0.06, 0.9, 0.30, 0.9), fidWm);
          LMK.put(matTcAlu,     cyl(...fG.P(-2.4, 0), 0.22, 4.1, 0.09, 0.10, 6), fidWm);
          LMK.put(matMrtBlue,   box(fG, -2.4, 0, 4.2, 1.4, 1.4, 0.26), fidWm);
          LMK.put(matTcWhite,   box(fG, -2.4, 0.15, 4.45, 0.65, 0.85, 0.08), fidWm);
        };
        const addMotorbikeCanopy = (mx, mz, ang, len = 18.0) => {
          if (inHiBld(mx, mz, 3.0) || nearHiRoad(mx, mz, 2.8)) return;
          const fM = frame(mx, mz, ang);
          LMK.put(matTcGranite, box(fM, 0, 0, -0.04, len + 0.4, 0.28, 5.4), fidWm);
          LMK.put(matTcDark,    box(fM, 0, -2.2, 2.66, len + 0.2, 0.16, 0.16), fidWm); // longitudinal steel purlins
          LMK.put(matTcDark,    box(fM, 0,  2.2, 2.66, len + 0.2, 0.16, 0.16), fidWm);
          LMK.put(matTcAlu,     box(fM, 0, 0, 2.82, len + 0.8, 0.14, 5.6), fidWm);
          for (let u = -len * 0.45; u <= len * 0.45 + 0.1; u += len * 0.3) {
            LMK.put(matTcDark, box(fM, u, 0, 2.64, 0.14, 0.16, 4.6), fidWm); // transverse steel rafters
            for (const sv of [-2.2, 2.2]) {
              LMK.put(matTcDark, box(fM, u, sv, 0.20, 0.30, 0.14, 0.30), fidWm); // base plate
              LMK.put(matTcDark, cyl(...fM.P(u, sv), 0.28, 2.42, 0.08, 0.08, 6), fidWm);
            }
          }
          const mCols = [matTcDark, matTcStripeR, matTcWhite, matTcStripeB, matTcAlu];
          for (let u = -len * 0.42; u <= len * 0.42; u += 1.45) {
            for (const sv of [-1.25, 1.25]) {
              LMK.put(mCols[(Math.abs(Math.round(u * 3)) + (sv > 0 ? 1 : 0)) % mCols.length], box(fM, u, sv, 0.26, 0.62, 0.82, 1.85), fidWm);
            }
          }
        };
        const addShuttleBus = (bx, bz, ang, matCol) => {
          if (inHiBld(bx, bz, 2.5) || nearHiRoad(bx, bz, 2.2)) return;
          const fB = frame(bx, bz, ang);
          LMK.put(matCol,     box(fB, 0, 0, 0.42, 2.35, 2.35, 7.6), fidWm);
          LMK.put(matTcDark,  box(fB, 0, 0, 1.65, 2.40, 0.85, 6.4), fidWm);
          LMK.put(matTcWhite, box(fB, 0, 0, 2.78, 1.65, 0.32, 3.8), fidWm);
        };
        const addOjolShelter = (ox, oz, ang) => {
          if (inHiBld(ox, oz, 2.5) || nearHiRoad(ox, oz, 2.2)) return;
          const fO = frame(ox, oz, ang);
          LMK.put(matTcGranite, box(fO, 0, 0, -0.04, 9.8, 0.30, 3.6), fidWm);
          LMK.put(matTcDark,    box(fO, 0, -1.2, 2.72, 9.4, 0.16, 0.18), fidWm);
          LMK.put(matMrtGreen,  box(fO, 0, 0, 2.86, 10.0, 0.24, 3.8), fidWm);
          LMK.put(matWarmLed,   box(fO, 0, 0, 2.76, 8.2, 0.08, 0.45), fidWm);
          for (const du of [-4.2, 0, 4.2]) {
            LMK.put(matTcDark, box(fO, du, -1.2, 0.22, 0.28, 0.14, 0.28), fidWm);
            LMK.put(matTcAlu,  cyl(...fO.P(du, -1.2), 0.30, 2.50, 0.08, 0.08, 6), fidWm);
            LMK.put(matTcDark, box(fO, du, 0.0, 2.74, 0.12, 0.14, 2.8), fidWm);
          }
          LMK.put(matTcWood, box(fO, 0, -0.8, 0.58, 6.5, 0.10, 0.62), fidWm);
          LMK.put(matTcDark, box(fO, 0, -0.8, 0.24, 6.0, 0.34, 0.54), fidWm);
        };

        /* Zone A (Thamrin City South Parking Plaza, x=-1196..-1084, z=1332..1432) */
        addPosParkirAndGate(-1096.0, 1344.0, 0.0);
        addPosParkirAndGate(-1182.0, 1418.0, Math.PI * 0.5);
        addMotorbikeCanopy(-1178.0, 1352.0, 0.0, 22.0);
        addMotorbikeCanopy(-1112.0, 1414.0, 0.0, 20.0);
        addOjolShelter(-1142.0, 1340.0, 0.0);
        addShuttleBus(-1100.0, 1368.0, 0.0, matTcWhite);
        addShuttleBus(-1100.0, 1380.0, 0.0, matMrtBlue);
        addShuttleBus(-1100.0, 1392.0, 0.0, matTcWhite);
        /* Landscaped central pedestrian promenade island cutting across Thamrin City South Plaza (trees + benches + bollards + PJU!) */
        for (let px = -1188; px <= -1096; px += 12.0) {
          const pz = 1388.0;
          if (inHiBld(px, pz, 2.6) || nearHiRoad(px, pz, 2.6)) continue;
          const fIs = frame(px, pz, 0);
          LMK.put(matTcGranite, box(fIs, 0, 0, 0.12, 11.8, 0.22, 5.2), fidWm);
          LMK.put(matTcCream,   box(fIs, 0, 0, 0.30, 5.4, 0.45, 2.4), fidWm);
          LMK.put(matLeafL,     box(fIs, 0, 0, 0.72, 4.8, 0.62, 1.9), fidWm);
          LMK.put(matTcWood,    box(fIs, 4.2, 0, 0.56, 2.2, 0.10, 0.62), fidWm);
          LMK.put(matTcDark,    box(fIs, 4.2, 0, 0.24, 2.0, 0.34, 0.54), fidWm);
          LMK.put(matTcDark,    cyl(px - 4.5, pz, 0.24, 6.8, 0.09, 0.12, 6), fidWm);
          LMK.put(matWarmLed,   box(fIs, -4.5, 0, 6.95, 1.2, 0.14, 0.32), fidWm);
          safePlant(px, pz, 3, false, 1.8, 2.0);
        }

        /* Zone C (Thamrin City SW Kebon Kacang Surface Parking & Warung Kiosk Terrace, x=-1378..-1252, z=1292..1368) */
        addPosParkirAndGate(-1266.0, 1304.0, 0.0);
        addMotorbikeCanopy(-1348.0, 1306.0, -0.10, 20.0);
        addOjolShelter(-1295.0, 1296.0, -0.10);
        addShuttleBus(-1274.0, 1336.0, 0.0, matTcWhite);
        addShuttleBus(-1274.0, 1348.0, 0.0, matTcStripeO);
        for (let k = 0; k < 4; k++) {
          const kx = -1356 + k * 7.5, kz = 1358.0;
          if (inHiBld(kx, kz, 2.5) || nearHiRoad(kx, kz, 2.5)) continue;
          for (const sx of [-1.5, 1.5]) for (const sz of [-1.5, 1.5]) LMK.put(matTcAlu, cyl(kx + sx, kz + sz, 0.14, 2.35, 0.05, 0.05, 5), fidWm);
          LMK.put(k % 2 ? matTcWhite : matTcStripeR, new THREE.ConeGeometry(2.5, 1.05, 4).rotateY(Math.PI * 0.25).translate(kx, 3.0, kz), fidWm);
        }

        /* Crisp Zebra Crossings & PJU Streetlamps lining Jl. Thamrin Boulevard, Jl. Kebon Kacang Raya & Jl. H.M. Saleh Ishak! */
        for (const [zx, zz, ang] of [
          [-1098, 1332, 0.0], [-1158, 1332, 0.0], [-1218, 1344, Math.PI * 0.5],
          [-1068, 1295, Math.PI * 0.5], [-1044, 1170, 0.0], [-958, 1255, Math.PI * 0.5],
          [-1256, 1130, 0.18], [-1180, 1141, 0.14],
        ]) {
          const fZb = frame(zx, zz, ang);
          for (let s = -4.2; s <= 4.2; s += 1.4) LMK.put(matTcWhite, box(fZb, s, 0, 0.10, 0.65, 0.04, 4.4), fidWm);
        }

        /* Thamrin City North Curved Arrival Forecourt — Security Boom Gates, Landscaped Median Island & Royal Palm Promenade (step_26.png!) */
        addPosParkirAndGate(-1176.0, 1146.5, 0.14);
        addPosParkirAndGate(-1310.0, 1126.0, 0.42);
        {
          /* Landscaped curved drop-off divider island between inner drop-off & outer Jl. H.M. Saleh Ishak (step_26.png!) */
          const islPts = [[-1302, 1138], [-1284, 1148], [-1264, 1152], [-1232, 1155], [-1206, 1154], [-1188, 1148]];
          for (let i = 0; i < islPts.length - 1; i++) {
            const [x0, z0] = islPts[i], [x1, z1] = islPts[i + 1];
            const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
            if (inHiBld(mx, mz, 2.0) || nearHiRoad(mx, mz, 1.8)) continue;
            const fI = frame(mx, mz, Math.atan2(z1 - z0, x1 - x0));
            const lI = Math.hypot(x1 - x0, z1 - z0);
            LMK.put(matTcGranite, box(fI, 0, 0, 0.06, lI, 0.24, 2.2), fidWm);
            LMK.put(matTcLawn,    box(fI, 0, 0, 0.22, Math.max(1.0, lI - 0.8), 0.14, 1.4), fidWm);
            safePlant(mx, mz, 3, true, 1.6, 1.6);
          }
          /* Crisp granite north pedestrian sidewalk & royal palms along Jl. H.M. Saleh Ishak */
          for (let xS = -1320; xS <= -1100; xS += 14.0) {
            const zS = 1128.0 + (xS + 1320) * 0.115;
            if (inHiBld(xS, zS, 1.8) || nearHiRoad(xS, zS, 1.8)) continue;
            LMK.put(matTcGranite, box(frame(xS, zS, 0.12), 0, 0, 0.06, 13.8, 0.20, 3.2), fidWm);
            LMK.put(matTcDark, cyl(xS, zS, 0.24, 6.4, 0.08, 0.11, 6), fidWm);
            LMK.put(matWarmLed, box(frame(xS, zS, 0.12), 0, 0.45, 6.55, 0.34, 0.14, 1.1), fidWm);
            safePlant(xS + 4.5, zS, (Math.abs(Math.round(xS)) % 28 === 0) ? 1 : 3, false, 1.8, 1.8);
          }
        }

        /* Dense street trees, palms, shrubs covering ALL remaining empty setbacks across the Thamrin City superblock (keeping rotunda forecourt & parking bays open!) */
        scatterParkBelt(-1420, -1040, 1110, 1178, 12.0, 12.0, 0.34, false); // Jl. Kebon Kacang Raya / Jl. H.M. Saleh Ishak North Frontage!
        scatterParkBelt(-1405, -1245, 1260, 1585, 12.0, 12.0, 0.24, false); // West Kebon Melati / Grha Niaga / Thamrin City SW green buffers!
        scatterParkBelt(-1220, -1196, 1320, 1438, 12.0, 12.0, 0.45, false); // West edge palm screen beside Thamrin Executive & South Parking!
        scatterParkBelt(-1035,  -925, 1135, 1345, 12.0, 12.0, 0.38, false); // Ascott Jakarta & Jl. Kebon Kacang Raya tropical palms!
      }
    }
  }
}
