import { parkVehicle } from '../../sim/parked-cars.js';
import * as THREE from 'three';
import { put3DText } from './text-3d.js';
import { TAMAN_PANDANG_RING } from './monas-park-plan.js';
import * as KD from './komdigi-site-plan.js';
import { mkOfficialLogoMat, mountLogoOnEdge, mountLogoOnFrame } from './official-logos.js';
import { FRONTAGE_Z as RRI_Z } from './rri-site-plan.js';
import { FRONTAGE_Z as MK_Z } from './mk-site-plan.js';
import { buildMk2Podium, buildMk2Tower } from './mk-complex.js';
import { buildRriWing, buildRriNorthRoof } from './rri-complex.js';

/**
 * Curated April-May 2025 Google Maps Satellite & Street View verified architecture
 * across Jl. Medan Merdeka Utara (Kemendagri, MA-Kemendagri Gatehouses, Mabesad, Setkab)
 * and Jl. Medan Merdeka Barat (Kemenko Polkam, Kemenkomdigi, Kemenhub, Kemenko Perekonomian,
 * Kemendes, RRI, Kemenko PMK, Bank Mandiri Merdeka Barat, Kemhan West Annex).
 *
 * Every entry sets `own: true` and is paired 1:1 with a literal `addDet('<id>', ...)` builder below.
 * Zero new `patch()` shader keys — 100% shared `archSolidPBR`, `archGlassPBR`, `lampLM`, `lbGlow`, `goldM`.
 */
export const MONAS_MERDEKA_CORRIDOR_CURATION = {
  /* ---- JL. MEDAN MERDEKA UTARA: PURGE MISPLACED KAMPUNG HOUSES & DETAIL KEMENDAGRI + MABESAD + SETKAB ---- */
  w1047010270: { n: 'Pos Pengamanan & Gerbang Timur Mahkamah Agung RI', h: 3.8, st: 3, t: 'government_office', own: true, note: 'Paviliun pos pengamanan & portal gerbang timur Mahkamah Agung RI di tepi Jl. Veteran II (Apr 2025 Street View): massa rendah atap datar putih-granit, jendela kaca gelap, & pagar besi tempa seremonial.' },
  w1047010271: { n: 'Paviliun Keamanan Timur Mahkamah Agung RI', h: 3.6, st: 3, t: 'government_office', own: true, note: 'Paviliun keamanan & utilitas rendah kompleks timur Mahkamah Agung RI beratap dak beton gelap & parapet putih.' },
  w492890848:  { n: 'Pos Pengamanan & Gerbang Barat Kemendagri RI', h: 3.8, st: 3, t: 'government_office', own: true, note: 'Pos pengamanan barat Kementerian Dalam Negeri RI di sudut Jl. Veteran II & Jl. Medan Merdeka Utara: gardu beton putih datar & kanopi inspeksi kendaraan.' },
  w492890846:  { n: 'Portal Masuk Barat Kementerian Dalam Negeri RI', h: 3.6, st: 3, t: 'government_office', own: true, note: 'Portal masuk kendaraan & gardu protokol sisi barat halaman Kementerian Dalam Negeri RI.' },
  w28706103:   { n: 'Kementerian Dalam Negeri Republik Indonesia · Gedung Utama', h: 31.5, st: 3, t: 'government_office', own: true, note: 'Gedung Utama Kementerian Dalam Negeri RI (Jl. Medan Merdeka Utara No. 7): blok modernis putih pracetak 8 lantai ber-grid jendela persegi menjorok, kornis chamfer lebar bertuliskan 3D KEMENTERIAN DALAM NEGERI, & dak atap gelap ber-parapet rongga.' },
  w492890870:  { n: 'Kementerian Dalam Negeri RI · Menara Seremonial Timur', h: 34.0, st: 3, t: 'government_office', own: true, note: 'Menara Seremonial Timur Kemendagri RI (Apr 2025 Street View): menara vertikal putih monolitik diapit dua pilaster sudut arang penuh, mahkota kornis ber-slot gelap dengan tiang antena putih, & lambang Garuda-Kemendagri 3D monumental menghadap Monas.' },
  w292266495:  { n: 'Kementerian Dalam Negeri RI · Gedung B (Sekretariat Jenderal)', h: 28.0, st: 3, t: 'government_office', own: true, note: 'Gedung Sekretariat Jenderal Kemendagri RI (8 lantai): grid fasad beton putih pracetak serasi Gedung Utama & atap dak MEP.' },
  w493608147:  { n: 'Kementerian Dalam Negeri RI · Gedung C', h: 35.0, st: 3, t: 'government_office', own: true, note: 'Gedung C Kompleks Kementerian Dalam Negeri RI (10 lantai): menara perkantoran negara putih-abu ber-pita kaca tersembunyi & parapet rongga.' },
  w493608165:  { n: 'Kementerian Dalam Negeri RI · Gedung F (Utara)', h: 35.0, st: 3, t: 'government_office', own: true, note: 'Gedung F sisi utara Kompleks Kementerian Dalam Negeri RI (10 lantai).' },
  w492891133:  { n: 'Paviliun Pelayanan & Gerbang Timur Kemendagri RI', h: 7.5, st: 3, t: 'government_office', own: true, note: 'Paviliun pelayanan publik & gerbang timur Kemendagri RI menghadap Jl. Medan Merdeka Utara.' },
  w28706202:   { n: 'Kementerian Sekretariat Negara · Sekretariat Kabinet RI', h: 18.5, st: 3, t: 'government_office', own: true, note: 'Gedung Sekretariat Kabinet RI (Jl. Veteran / Merdeka Utara barat): arsitektur kenegaraan putih-krem ber-pilaster klasik, jendela menjorok, & atap limasan terakota.' },

  /* ---- JL. MEDAN MERDEKA BARAT: KEMENKO POLKAM, KOMDIGI, KEMENHUB, PEREKONOMIAN, RRI, PMK & SKYLINE ---- */
  w492953272:  { n: 'Kementerian Koordinator Bidang Politik dan Keamanan RI · Pendopo Utama', h: 12.5, st: 3, t: 'government_office', own: true, note: 'Pendopo Utama Kemenko Polkam RI (Jl. Medan Merdeka Barat No. 15, Apr 2025 Street View): paviliun seremonial beratap joglo limasan arang gelap ikonik di atas selasar putih & monumen Garuda emas.' },
  w28932386:   { n: 'Kementerian Koordinator Bidang Politik dan Keamanan RI · Gedung Kantor', h: 24.5, st: 3, t: 'government_office', own: true, note: 'Gedung Kantor Kemenko Polkam RI (7 lantai): fasad putih modernis ber-pita horizontal rapi, jendela gelap tersembunyi, & atap dak parapet rongga.' },
  w28932388:   { n: 'Kementerian PPPA RI · Menara Utama', h: 68.0, st: 3, t: 'government_office', own: true, note: 'Gedung Kementerian Pemberdayaan Perempuan dan Perlindungan Anak RI (Jl. Medan Merdeka Barat No. 15, Apr 2025 Street View): menara putih 18 lantai dengan atrium kaca biru lengkung & mahkota busur putih KEMEN PPPA.' },
  w497570494:  { n: 'Paviliun Protokol Kemenko Polkam RI', h: 10.5, st: 3, t: 'government_office', own: true, note: 'Paviliun protokol selatan Kompleks Kemenko Polkam RI beratap limasan arang.' },
  w28717125:   { n: 'Kementerian Komunikasi dan Digital RI (Kemenkomdigi · Gedung Utama)', h: 26.5, st: 3, t: 'government_office', own: true, note: 'Gedung Utama Kementerian Komunikasi dan Digital RI (Jl. Medan Merdeka Barat No. 9, Apr 2025 Street View): atap kanopi overstek putih melebar monumental ber-tulisan 3D KOMDIGI RI, 7 lantai pita putih-kaca biru langit, layar videotron biru raksasa, & kanopi membran lengkung.' },
  w497570504:  { n: 'Kementerian Komunikasi dan Digital RI · Gedung Belakang', h: 25.0, st: 3, t: 'government_office', own: true, note: 'Gedung belakang Kompleks Kementerian Komunikasi dan Digital RI ber-pita jendela biru & dak MEP.' },
  w496843543:  { n: 'Kementerian Komunikasi dan Digital RI · Direktorat Jenderal Komunikasi Publik dan Media', h: 10.5, st: 3, t: 'government_office', own: true, note: 'Blok 3 lantai beratap datar di halaman tengah kompleks Komdigi (satelit Airbus/Maxar 2026): dek beton abu muda, dua kubah hijau, skylight kisi, pagar atap putih; BUKAN rumah beratap genteng.' },
  w497570502:  { n: 'Kementerian Perhubungan RI · Gedung Karsa (Soejoedi 45° Twin Diamonds)', h: 42.0, st: 3, t: 'government_office', own: true, note: 'Gedung Karsa Kementerian Perhubungan RI (karya Ir. Soejoedi Wirjoatmodjo, Jl. Medan Merdeka Barat No. 8): dua menara kembar berputar 45° bertingkat putih-arang, 4 menara pendingin bundar di atap selatan, taman atap hijau utara, kanopi lengkung kaca, & layar LED biru vertikal.' },
  w497570501:  { n: 'Kementerian Perhubungan RI · Gedung Karya (Menara Utama 25F & Helipad)', h: 95.0, st: 3, t: 'government_office', own: true, note: 'Gedung Karya Kementerian Perhubungan RI (Jl. Medan Merdeka Barat No. 8, 25 lantai / 95 m, Apr 2025 Street View & Sat 2026): menara putih-perak ber-pita horizontal menerus, arkade mekanikal 4-slot puncak, helipad atap hijau berlingkaran & huruf H putih, & tulisan 3D KEMENTERIAN PERHUBUNGAN.' },
  w656103596:  { n: 'Kementerian Perhubungan RI · Sayap Selatan & Panel Surya', h: 21.0, st: 3, t: 'government_office', own: true, note: 'Sayap selatan Kompleks Kementerian Perhubungan RI ber-pita putih, deretan panel surya biru di atap, & 3 menara pendingin bundar (verified Airbus/Maxar Sat 2026).' },
  w496843542:  { n: 'Gedung II Mahkamah Konstitusi RI (Podium Taman Atap)', h: 15.5, st: 3, t: 'government_office', own: true, note: 'Gedung II Mahkamah Konstitusi RI (selatan kubah MK, Apr 2025 Street View & Sat 2026): podium 4 lantai marmer putih ber-taman atap hijau luas, layar LED biru, kanopi kaca lengkung, & barisan bendera seremonial.' },
  w121716538:  { n: 'Gedung II Mahkamah Konstitusi RI · Menara Jl. Abdul Muis', h: 39.0, st: 3, t: 'government_office', own: true, note: 'Menara Gedung II MK (papan nama MAHKAMAH KONSTITUSI di Street View Apr 2025; OSM masih menyebut Kementerian Desa): sayap putih berundak mengapit segitiga terbalik gelap, atap oktagon marun.' },
  w122152287:  { n: 'Radio Republik Indonesia (RRI Pusat)', h: 28.0, st: 3, t: 'government_office', own: true, note: 'Kantor Pusat Radio Republik Indonesia (Jl. Medan Merdeka Barat No. 4-5, Apr 2025 Street View): 8 bay sirip vertikal putih pracetak, kolonade parapet puncak, lis biru kobalt RADIO REPUBLIK INDONESIA, monumen granit emas, 3 parabola satelit, & menara pemancar.' },
  w122152251:  { n: 'Radio Republik Indonesia · Gedung Studio & Auditorium', h: 32.0, st: 3, t: 'government_office', own: true, note: 'Gedung Studio & Auditorium RRI Pusat (Apr 2025 Street View): fasad akustik krem polos ber-celah tangga kaca vertikal & menara kisi pemancar merah-putih raksasa.' },
  w493617141:  { n: 'Gedung Baru RRI Pusat (Menara Kaca Biru 15 Lantai)', h: 58.0, st: 3, t: 'government_office', own: true, note: 'Menara Baru LPP RRI 15 lantai (Adhi Karya, Apr 2025 Street View): menara curtain-wall kaca cermin biru kobalt bermahkota atap miring monopitch & menara core beton putih-perak di sisi utara.' },
  w493617088:  { n: 'Gedung Cagar Budaya Batu Kelabu · Merdeka Barat Utara A', h: 10.5, st: 3, t: 'government_office', own: true, note: 'Bangunan cagar budaya kolonial batu kelabu arang (Jl. Medan Merdeka Barat utara Kemenko PMK, Apr 2025 Street View): menara sudut oktagonal ber-balustrade, jendela lengkung besi, & gerbang besi tempa klasik.' },
  w493617060:  { n: 'Gedung Cagar Budaya Batu Kelabu · Merdeka Barat Utara B', h: 10.0, st: 3, t: 'government_office', own: true, note: 'Sayap depan kompleks heritage batu kelabu arang ber-atap pelana sabak gelap & pagar pilar batu-bata.' },
  w493617125:  { n: 'Paviliun Cagar Budaya Merdeka Barat Utara', h: 9.0, st: 3, t: 'government_office', own: true, note: 'Paviliun penghubung kompleks cagar budaya batu kelabu utara Kemenko PMK beratap sabak gelap.' },
  w493617133:  { n: 'Kementerian Koordinator Bidang Pembangunan Manusia dan Kebudayaan (Kemenko PMK)', h: 52.5, st: 3, t: 'government_office', own: true, note: 'Kemenko PMK RI (Jl. Medan Merdeka Barat No. 3, Apr 2025 Street View & Sat 2026): paviliun cagar budaya 2 lantai beratap limasan terakota di depan menara 14 lantai putih-krem beratap limasan cokelat-terakota & huruf 3D emas KEMENKO PMK.' },
  w656103603:  { n: 'Kemenko PMK RI · Sayap Barat (Atrium Kaca Toska)', h: 38.0, st: 3, t: 'government_office', own: true, note: 'Sayap barat Kemenko PMK RI (10 lantai / 38 m, Apr 2025 Street View): massa batu krem pracetak mengapit atrium kaca biru-toska tengah & pelataran servis sisi timur Kali Krukut.' },
  w496643325:  { n: 'Grha Tirta Medical Centre · 23 Century Life', h: 16.0, st: 3, t: 'clinic', own: true, note: 'Grha Tirta Medical Centre (Jl. Abdul Muis, verified Sat 2026): gedung klinik modern 4 lantai putih-hijau ber-atap beton terang dengan skylight atrium & 4 chiller, kanopi drop-off pasien, & parkir bergaris.' },
  w493617059:  { n: 'Karya Minang Jaya · Sudut Jl. Tanah Abang I – Abdul Muis', h: 9.5, st: 3, t: 'commercial', own: true, note: 'Bangunan niaga & RM Karya Minang Jaya sudut Jl. Tanah Abang I & Jl. Abdul Muis (verified Sat 2026): atap limasan terakota bertingkat, beranda kolonial, & parkir depan.' },
  w432055920:  { n: 'Gedung Perkantoran Petojo Selatan Blok A', h: 10.0, st: 3, t: 'commercial', own: true, note: 'Bangunan perkantoran 3 lantai belakang Motor City beratap limasan terakota & dinding krem-kaca rapi.' },
  w431945287:  { n: 'Gedung Perkantoran Petojo Selatan Blok B', h: 11.0, st: 3, t: 'commercial', own: true, note: 'Bangunan perkantoran 3 lantai barat Grha Tirta beratap limasan terakota & pelataran parkir.' },
  w496843541:  { n: 'Gedung Perkantoran Granit · Go-Jek Sahabat Abdul Muis (No. 28)', h: 9.5, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran modernis 2 lantai Jl. Abdul Muis No. 28 (Apr 2025 Street View): batu granit abu gelap, kaca reflektif, dak beton terang ber-skylight & unit AC, parkir bergaris, & pagar besi tempa.' },
  w431918191:  { n: 'Kantor Pusat Fajar Paper · Jl. Abdul Muis No. 30', h: 11.5, st: 3, t: 'commercial', own: true, note: 'Kantor Pusat PT Fajar Surya Wisesa Tbk / Fajar Paper (Jl. Abdul Muis No. 30, Apr 2025 Street View & Sat 2026): fasad granit arang-kaca modern, atap limasan krem-terang, parkir bergaris, & tulisan 3D FAJAR PAPER.' },
  w380212251:  { n: 'Gedung Perkantoran Modernis Jl. Abdul Muis No. 32', h: 9.5, st: 3, t: 'commercial', own: true, note: 'Gedung perkantoran 2 lantai Jl. Abdul Muis No. 32 (Apr 2025 Street View): kantilever beton putih bersih, lobi kaca sudut gelap, dak beton terang ber-pergola atap, parkir bergaris, & pagar pilar putih.' },
  w496843555:  { n: 'Kompleks Perkantoran Jl. Abdul Muis No. 34–36', h: 11.5, st: 3, t: 'commercial', own: true, note: 'Kompleks perkantoran 3 lantai Jl. Abdul Muis No. 34–36 utara Wisma BSG (Apr 2025 Street View): sayap beratap limasan terakota mengapit dak servis terang, halaman parkir bergaris, & pagar pilar putih.' },
  w155110864:  { n: 'SMK Jakarta Pusat 1 · Gedung Utara', h: 9.5, st: 3, t: 'school', own: true, note: 'Sayap utara kampus SMK Jakarta Pusat 1 (Jl. Abdul Muis No. 44): bangunan sekolah 2 lantai krem-terakota ber-selasar kelas & gerbang sekolah.' },
  w496811360:  { n: 'SMK Jakarta Pusat 1 · Gedung Utama', h: 11.0, st: 3, t: 'school', own: true, note: 'Gedung utama 3 lantai SMK Jakarta Pusat 1 (Jl. Abdul Muis No. 44) menghadap lapangan upacara & tiang bendera.' },
  w496643329:  { n: 'SMK Jakarta Pusat 1 · Gedung Timur & Gerbang', h: 8.5, st: 3, t: 'school', own: true, note: 'Sayap timur & gerbang utama SMK Jakarta Pusat 1 ber-atap limasan terakota & plakat 3D SMK JAKARTA PUSAT 1.' },
  w496811357:  { n: 'Masjid Baitul Ilmi · SMK Jakarta Pusat 1', h: 8.5, st: 3, t: 'mosque', own: true, note: 'Masjid Baitul Ilmi di kompleks SMK Jakarta Pusat 1 (Jl. Abdul Muis): dinding putih lengkung & kubah hijau zamrud bermastaka emas.' },
  w122152097:  { n: 'Gedung Bank Mandiri · Jl. Tanah Abang Timur / Merdeka Barat', h: 42.0, st: 3, t: 'office', own: true, note: 'Gedung perkantoran modern 11 lantai ber-grid batu granit terang, kaca biru tua tersembunyi, & mahkota parapet rongga.' },
  w492953263:  { n: 'Kompleks Kementerian Pertahanan RI · Gedung Sayap Barat', h: 63.0, st: 3, t: 'government_office', own: true, note: 'Menara perkantoran 17 lantai sisi barat kompleks Kemhan RI ber-fasad putih-abu tegas & dak atap gelap ber-MEP.' },
};

export function initMonasMerdekaCorridors(ctx) {
  const { frame, hollowParapet, polyLimasan, safeInset } = ctx.LK;
  const {
    LMK, OCC, ORN, WORLD_ANCHORS,
    addDet, archGlassPBR, archSolidPBR, box, centroid, cyl, edges, ext,
    goldM, insetRing, lampLM, lbGlow, matAndesite, matDarkCharc, matLeafD, matLeafL,
    matTerra, matWhiteClean, monasMarble, monasPlazaMat, obbOf,
    spireM, stoneLM, tileM, w1PO, waterMat, woodLM,
  } = ctx;

  /* ---- Shared PBR Material Palette (100% archSolidPBR / archGlassPBR -> ZERO new patch() keys!) ---- */
  const matCivicWhite = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xeeeae2, roughness: 0.44, metalness: 0.04 }), 'mmCivWht', { scale: 0.34, wetK: 0.18 });
  const matCivicSand  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcab89e, roughness: 0.54, metalness: 0.05 }), 'mmCivSnd', { scale: 0.36, wetK: 0.20 });
  const matCivicSlate = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x30363f, roughness: 0.64, metalness: 0.14 }), 'mmCivSlt', { scale: 0.44, wetK: 0.24 });
  const matCivicIron  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1b2024, roughness: 0.44, metalness: 0.56 }), 'mmCivIrn', { scale: 0.38, wetK: 0.18 });
  const matCivicAlu   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.30, metalness: 0.58 }), 'mmCivAlu', { scale: 0.34, wetK: 0.14 });
  const matCivicNavy  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x153566, roughness: 0.36, metalness: 0.22 }), 'mmCivNav', { scale: 0.36, wetK: 0.18 });
  const matCivicRed   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb62024, roughness: 0.44, metalness: 0.08 }), 'mmCivRed', { scale: 0.38, wetK: 0.18 });
  const matCivicBrick = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9b5649, roughness: 0.78, metalness: 0.03 }), 'mmBrick',  { scale: 0.42, wetK: 0.28 });
  const matCivicGrass = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b6e2f, roughness: 0.88, metalness: 0.02 }), 'mmGrass',  { scale: 0.48, wetK: 0.26 });
  const matBikeGreen  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2a8858, roughness: 0.74, metalness: 0.03 }), 'mmBikeGn', { scale: 0.42, wetK: 0.26 });
  const matAsphDark   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2d3138, roughness: 0.82, metalness: 0.04 }), 'mmAsphD',  { scale: 0.44, wetK: 0.30 });
  const matHazardYel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe2a820, roughness: 0.48, metalness: 0.08 }), 'mmHazYel', { scale: 0.38, wetK: 0.18 });
  const matBlueGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1e5c8e, roughness: 0.06, metalness: 0.18, ...w1PO }), 'mmBluGls', { floorH: 3.7, bayW: 2.1, envBoost: 1.95, nightLit: 1.25 });
  const matDarkGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x192b3a, roughness: 0.07, metalness: 0.18, ...w1PO }), 'mmDrkGls', { floorH: 3.6, bayW: 2.0, envBoost: 1.80, nightLit: 1.35 });
  const matRoofConcrete = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb6b9be, roughness: 0.80, metalness: 0.04 }), 'mmRfCon', { scale: 0.44, wetK: 0.26 });
  const matMaroonTile   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c2e28, roughness: 0.72, metalness: 0.05 }), 'mmMrnTl', { scale: 0.40, wetK: 0.24 });
  const matCobaltGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1a5496, roughness: 0.05, metalness: 0.22, ...w1PO }), 'mmCobGls', { floorH: 3.6, bayW: 2.0, envBoost: 2.15, nightLit: 1.25 });
  const matCourtOchre = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd6a23c, roughness: 0.66, metalness: 0.02 }), 'mmCrtOch', { scale: 0.40, wetK: 0.28 });
  const matDomeGreen  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4d7d70, roughness: 0.46, metalness: 0.20 }), 'mmDomeGn', { scale: 0.36, wetK: 0.18 });
  const logoKomdigi = mkOfficialLogoMat(ctx, 'komdigi', { mode: 'fascia', bg: '#ffffff', padX: 0.07, padY: 0.07, wPx: 512, hPx: 440, nightGain: 1.25 });
  const matCarBlack   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.22, metalness: 0.54 }), 'mmCarBlk', { scale: 0.30, wetK: 0.16 });
  const matCarSilver  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc4cbd2, roughness: 0.26, metalness: 0.56 }), 'mmCarSlv', { scale: 0.30, wetK: 0.16 });
  const matCarBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1b79cc, roughness: 0.26, metalness: 0.44 }), 'mmCarBlu', { scale: 0.30, wetK: 0.16 });

  const pickFacingEdge = (ring, cx, cz, dirX, dirZ, minL = 8) => {
    const es = edges(ring, minL);
    let best = null, bestS = -1e9;
    for (const e of es) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      let nx = e.n[0], nz = e.n[1];
      if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const sc = (nx * dirX + nz * dirZ) * 3.0 + Math.min(e.l, 55) * 0.025;
      if (sc > bestS) { bestS = sc; best = { ...e, ox: nx, oz: nz, mx, mz }; }
    }
    return best;
  };

  /* Recessed dark waterproof roof deck + hollow architectural parapet + screened MEP house */
  const finishFifthFacade = (ring, o, H, wallMat, fid, opts = {}) => {
    const parH = opts.parH ?? 1.15;
    const thick = opts.thick ?? 1.15;
    const mepH = opts.mepH ?? 2.4;
    LMK.put(matCivicSlate, ext([ring], H - 0.55, H + 0.05), fid);
    LMK.put(wallMat, hollowParapet(ring, H - 0.50, H + parH, 0.12, thick), fid);
    if (opts.capMat) LMK.put(opts.capMat, hollowParapet(ring, H + parH - 0.12, H + parH + 0.12, 0.18, thick + 0.12), fid);
    const mw = Math.min(18, Math.max(5.5, (o.u1 - o.u0) * 0.38));
    const md = Math.min(14, Math.max(4.5, (o.v1 - o.v0) * 0.36));
    const um = (o.u0 + o.u1) * 0.5, vm = (o.v0 + o.v1) * 0.5;
    if (mw >= 5.0 && md >= 4.2 && !opts.noMep) {
      LMK.put(matCivicSlate, box(o, um, vm, H + 0.05, mw, mepH, md), fid);
      LMK.put(matCivicIron,  box(o, um, vm, H + 0.05 + mepH, mw + 0.24, 0.18, md + 0.24), fid);
      /* Subtle recessed louver bands on penthouse sides (matte dark — ZERO specular white-cube bloom!) */
      LMK.put(matCivicIron,  box(o, um, vm, H + 0.45, mw + 0.12, mepH * 0.45, md * 0.72), fid);
      if (opts.skylight) {
        LMK.put(matBlueGlass, box(o, um + mw * 0.65, vm, H + 0.05, Math.min(8.0, mw * 0.45), 0.75, Math.min(6.0, md * 0.55)), fid);
      }
    }
  };

  /* Lightweight merged parked sedan/bus strictly off-road in civic lots & IRTI */
  const putParkedCar = (wx, wz, yaw, matBody, y0 = 0.16, isBus = false) => {
    if (!isBus) return parkVehicle(ctx, wx, wz, -yaw, y0);
    const fc = frame(wx, wz, yaw);
    const len = isBus ? 10.6 : 4.45, wid = isBus ? 2.45 : 1.82, h = isBus ? 3.15 : 1.44;
    if (isBus) {
      LMK.put(matBody,     box(fc, 0, 0, y0 + 0.36, len, h * 0.42, wid), -1);
      LMK.put(matDarkGlass, box(fc, 0.12, 0, y0 + 0.36 + h * 0.40, len * 0.94, h * 0.34, wid * 0.96), -1);
      LMK.put(matCivicWhite, box(fc, 0, 0, y0 + 0.36 + h * 0.74, len * 0.96, 0.26, wid * 0.94), -1);
      LMK.put(matCivicAlu, box(fc, 0, 0, y0 + 0.36 + h * 0.82, len * 0.44, 0.28, wid * 0.56), -1);
    } else {
      LMK.put(matBody,     box(fc, 0, 0, y0 + 0.24, len, h * 0.44, wid), -1);
      LMK.put(matDarkGlass, box(fc, -0.18, 0, y0 + 0.24 + h * 0.42, len * 0.54, h * 0.36, wid * 0.86), -1);
      LMK.put(matBody,     box(fc, -0.18, 0, y0 + 0.24 + h * 0.78, len * 0.48, 0.08, wid * 0.82), -1);
    }
    LMK.put(lbGlow,      box(fc,  len * 0.50, 0, y0 + 0.54, 0.06, 0.16, wid * 0.70), -1);
    LMK.put(matCivicRed, box(fc, -len * 0.50, 0, y0 + 0.54, 0.06, 0.16, wid * 0.70), -1);
  };

  /* Modern curved silver Merdeka boulevard PJU streetlamp + glowing warm LED head */
  const putBoulevardLamp = (wx, wz, yaw, twin = false, hPole = 7.4) => {
    const fl = frame(wx, wz, yaw);
    LMK.put(matCivicSlate, cyl(wx, wz, -0.12, 0.62, 0.24, 0.18, 6), -1);
    LMK.put(matCivicAlu,   cyl(wx, wz, 0.48, hPole, 0.095, 0.065, 6), -1);
    if (twin) {
      LMK.put(matCivicAlu, box(fl, 0, 0, hPole + 0.32, 0.10, 0.12, 2.95), -1);
      for (const dv of [-1.42, 1.42]) {
        LMK.put(matCivicSlate, box(fl, 0, dv, hPole + 0.26, 0.34, 0.14, 0.68), -1);
        LMK.put(lbGlow,        box(fl, 0, dv, hPole + 0.18, 0.28, 0.07, 0.56), -1);
      }
    } else {
      LMK.put(matCivicAlu,   box(fl, 0, 0.78, hPole + 0.32, 0.09, 0.12, 1.65), -1);
      LMK.put(matCivicSlate, box(fl, 0, 1.55, hPole + 0.26, 0.32, 0.14, 0.66), -1);
      LMK.put(lbGlow,        box(fl, 0, 1.55, hPole + 0.18, 0.26, 0.07, 0.54), -1);
    }
  };

  /* Classic Monas/Merdeka twin-globe heritage park lantern */
  const putParkLantern = (wx, wz, y0 = 0.16, h = 4.4) => {
    LMK.put(spireM, cyl(wx, wz, y0 - 0.12, 0.65, 0.24, 0.17, 6), -1);
    LMK.put(spireM, cyl(wx, wz, y0 + 0.50, h - 0.50, 0.085, 0.055, 6), -1);
    LMK.put(spireM, new THREE.BoxGeometry(1.05, 0.08, 0.08).translate(wx, y0 + h - 0.10, wz), -1);
    for (const sd of [-0.46, 0.46]) {
      LMK.put(lampLM, new THREE.SphereGeometry(0.24, 7, 6).translate(wx + sd, y0 + h + 0.12, wz), -1);
      LMK.put(goldM,  new THREE.ConeGeometry(0.26, 0.16, 7).translate(wx + sd, y0 + h + 0.34, wz), -1);
    }
  };

  /* ============================================================================
     PART 1: JL. MEDAN MERDEKA UTARA — PURGE KAMPUNG HOUSES + KEMENDAGRI + MABESAD
     ============================================================================ */

  /* 1A) 4 Sleek Civic Security Gatehouses & Portals flanking Jl. Veteran II (replaces 2 ugly kampung houses in Screenshot 3!) */
  const buildCivicGatehouse = (id, H = 3.6) => {
    addDet(id, ({ fid, ring, o, cx, cz, scaleR }) => {
      LMK.put(matAndesite,   ext([scaleR(ring, 1.03)], -0.18, 0.55), fid);
      LMK.put(matDarkGlass,  ext([safeInset(ring, 0.46) || scaleR(ring, 0.92)], 1.20, H - 0.85), fid);
      LMK.put(matCivicWhite, ext([ring], 0.55, 1.25), fid);
      LMK.put(matCivicWhite, ext([ring], H - 0.95, H - 0.45), fid);
      for (const e of edges(ring, 2.5)) {
        LMK.put(matCivicWhite, box(e.fr, 0.4, -0.16, 0.55, 0.65, H - 0.95, 0.32), fid);
        LMK.put(matCivicWhite, box(e.fr, e.l - 0.4, -0.16, 0.55, 0.65, H - 0.95, 0.32), fid);
      }
      /* Flat projecting cantilevered civic canopy roof + dark waterproof top + warm soffit light */
      LMK.put(matCivicWhite, ext([scaleR(ring, 1.12)], H - 0.45, H + 0.08), fid);
      LMK.put(matCivicSlate, ext([scaleR(ring, 1.04)], H + 0.06, H + 0.24), fid);
      LMK.put(lbGlow, box(o, (o.u0 + o.u1) * 0.5, (o.v0 + o.v1) * 0.5, H - 0.52, (o.u1 - o.u0) * 0.55, 0.08, (o.v1 - o.v0) * 0.55), fid);
    });
  };
  buildCivicGatehouse('w1047010270', 3.8);
  buildCivicGatehouse('w1047010271', 3.6);
  buildCivicGatehouse('w492890848', 3.8);
  buildCivicGatehouse('w492890846', 3.6);

  /* 1B) KEMENTERIAN DALAM NEGERI RI — GEDUNG UTAMA (w28706103, 31.5 m, Apr 2025 Street View step_47_shot_1!) */
  addDet('w28706103', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 31.5;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.005)], -0.18, 2.6), fid);
    LMK.put(matDarkGlass,  ext([scaleR(ring, 0.980)], 2.6, H - 3.6), fid);
    for (let y = 2.6; y < H - 3.6; y += 3.55) {
      LMK.put(matCivicWhite, ext([scaleR(ring, 1.002)], y, y + 1.55), fid);
    }
    /* Deep precast vertical mullions framing crisp square punched windows on all 4 facades */
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.6; s < e.l - 1.0; s += 3.2) {
        LMK.put(matCivicWhite, box(e.fr, s, -0.26 * outS, 2.6, 0.76, H - 6.0, 0.52), fid);
      }
    }
    /* Signature chamfered white cornice fascia crown + true 3D dark-navy "KEMENTERIAN DALAM NEGERI" channel letters! */
    LMK.put(matCivicWhite, ext([scaleR(ring, 1.018)], H - 3.6, H), fid);
    finishFifthFacade(ring, o, H, matCivicWhite, fid, { parH: 1.35, capMat: matCivicSlate, mepH: 2.8, skylight: true });
    const eSouth = pickFacingEdge(ring, cx, cz, 0, 1, 12);
    if (eSouth) {
      const fS = frame(eSouth.mx + eSouth.ox * 0.75, eSouth.mz + eSouth.oz * 0.75, Math.atan2(-eSouth.ox, eSouth.oz));
      LMK.put(matCivicWhite, box(fS, 0, 0, H + 0.15, Math.min(eSouth.l * 0.88, 34.0), 2.35, 0.85), fid);
      put3DText(LMK, matCivicNavy, 'KEMENTERIAN DALAM NEGERI', eSouth.mx + eSouth.ox * 1.24, H + 0.72, eSouth.mz + eSouth.oz * 1.24, eSouth.ox, eSouth.oz, 1.15, 0.24, fid, 0.14, 0.10);
      /* Deeply embedded ceremonial forecourt apron + vehicle drop-off canopy */
      LMK.put(stoneLM,       box(fS, 0, 10.5, -0.18, Math.min(eSouth.l * 1.15, 58.0), 0.34, 22.0), fid);
      LMK.put(matCivicWhite, box(fS, 0, 3.8, 4.4, 14.0, 0.75, 6.8), fid);
      LMK.put(lbGlow,        box(fS, 0, 3.8, 4.30, 11.5, 0.08, 4.8), fid);
      for (const du of [-5.8, 5.8]) LMK.put(matCivicWhite, box(fS, du, 6.4, -0.18, 0.85, 4.6, 0.85), fid);
    }
  });

  /* 1C) KEMENDAGRI ICONIC EAST CEREMONIAL TOWER (w492890870 — 1:1 Apr 2025 Street View step_47_shot_1!)
         Wing base + rising square vertical ceremonial tower framed by twin full-height charcoal edge pilasters,
         dark-slotted cantilevered attic crown, tall white antenna mast, & HUGE sculpted 3D Kemendagri crest! */
  addDet('w492890870', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 28.0;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.005)], -0.18, 2.6), fid);
    LMK.put(matDarkGlass,  ext([scaleR(ring, 0.980)], 2.6, H - 2.2), fid);
    for (let y = 2.6; y < H - 2.2; y += 3.6) LMK.put(matCivicWhite, ext([scaleR(ring, 1.002)], y, y + 1.65), fid);
    finishFifthFacade(ring, o, H, matCivicWhite, fid, { parH: 1.15, capMat: matCivicSlate, mepH: 2.0 });
    /* Rising iconic square vertical ceremonial tower block on South frontage facing Monas (Apr 2025 step_47_shot_1!) */
    const eSouth = pickFacingEdge(ring, cx, cz, 0, 1, 10);
    if (eSouth) {
      const TH = 41.0, tW = 16.5, tD = 13.5;
      const fT = frame(eSouth.mx - eSouth.ox * 5.8, eSouth.mz - eSouth.oz * 5.8, Math.atan2(-eSouth.ox, eSouth.oz));
      LMK.put(matCivicWhite, box(fT, 0, 0, 2.2, tW, TH - 5.2, tD), fid);
      for (const sd of [-1, 1]) {
        LMK.put(matCivicIron, box(fT, sd * (tW * 0.5 - 0.55), tD * 0.5 - 0.10, 2.2, 1.25, TH - 5.0, 0.95), fid);
      }
      /* Projecting dark-slotted attic cornice crown (step_47_shot_1!) */
      LMK.put(matCivicSlate, box(fT, 0, 0, TH - 3.6, tW + 1.8, 0.85, tD + 1.6), fid);
      LMK.put(matCivicWhite, box(fT, 0, 0, TH - 2.75, tW + 2.4, 3.05, tD + 2.0), fid);
      LMK.put(matCivicSlate, box(fT, 0, 0, TH + 0.30, tW + 1.4, 0.35, tD + 1.2), fid);
      for (let su = -tW * 0.42; su <= tW * 0.42; su += 2.5) {
        LMK.put(matCivicIron, box(fT, su, tD * 0.5 + 0.96, TH - 2.05, 0.95, 1.55, 0.24), fid);
      }
      /* HUGE sculpted 3D Kemendagri Garuda / Shield Crest mounted squarely on the vertical white tower facing Monas! */
      const crY = TH * 0.64;
      LMK.put(matCivicSlate, box(fT, 0, tD * 0.5 + 0.16, crY - 3.4, 5.6, 7.4, 0.38), fid);
      LMK.put(goldM,         box(fT, 0, tD * 0.5 + 0.36, crY - 3.1, 4.9, 6.5, 0.28), fid);
      LMK.put(matCivicRed,   box(fT, 0, tD * 0.5 + 0.52, crY - 1.4, 2.6, 3.1, 0.22), fid);
      LMK.put(matCivicWhite, box(fT, 0, tD * 0.5 + 0.52, crY - 2.6, 2.6, 1.4, 0.22), fid);
      LMK.put(lbGlow,        box(fT, 0, tD * 0.5 + 0.45, crY - 4.1, 5.2, 0.14, 0.24), fid);
      ORN.garuda(fT, 0, tD * 0.5 + 0.58, crY + 2.3, 1.32, fid);
      const [mxT, mzT] = fT.P(0, 0);
      LMK.put(matCivicAlu, cyl(mxT, mzT, TH + 0.6, 17.5, 0.24, 0.06, 8), fid);
    }
  });

  /* 1D) Cohesive Kemendagri Campus Wings (w292266495, w493608147, w493608165, w492891133) */
  const buildKemendagriWing = (id, H) => {
    addDet(id, ({ fid, ring, o, cx, cz, scaleR }) => {
      LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], -0.18, 2.2), fid);
      LMK.put(matDarkGlass, ext([scaleR(ring, 0.982)], 2.2, H - 1.4), fid);
      for (let y = 2.2; y < H - 1.4; y += 3.6) LMK.put(matCivicWhite, ext([scaleR(ring, 1.002)], y, y + 1.55), fid);
      for (const e of edges(ring, 8)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.4; s < e.l - 1.6; s += 4.2) {
          LMK.put(matCivicWhite, box(e.fr, s, -0.22 * outS, 2.2, 0.58, H - 3.6, 0.42), fid);
        }
      }
      finishFifthFacade(ring, o, H, matCivicWhite, fid, { parH: 1.15, capMat: matCivicSlate, mepH: H > 15 ? 2.4 : 1.4 });
    });
  };
  buildKemendagriWing('w292266495', 28.0);
  buildKemendagriWing('w493608147', 35.0);
  buildKemendagriWing('w493608165', 35.0);
  buildKemendagriWing('w492891133', 7.5);

    const buildIndiesCivic = (id, H, wallMat, roofMat) => {
    addDet(id, ({ fid, ring, o, cx, cz, scaleR }) => {
      LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], -0.18, 1.6), fid);
      LMK.put(matDarkGlass, ext([scaleR(ring, 0.980)], 1.6, H - 1.2), fid);
      for (let y = 1.6; y < H - 1.2; y += 3.6) LMK.put(wallMat, ext([scaleR(ring, 1.002)], y, y + 1.45), fid);
      for (const e of edges(ring, 6)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.0; s < e.l - 1.2; s += 3.8) {
          LMK.put(wallMat, box(e.fr, s, -0.26 * outS, 1.6, 0.72, H - 2.6, 0.48), fid);
        }
      }
      LMK.put(wallMat, ext([scaleR(ring, 1.015)], H - 1.2, H), fid);
      LMK.put(roofMat, polyLimasan(ring, H, 3.8, 0.45, 6.2, 5), fid);
    });
  };
  /* Gedung Sekretariat Kabinet RI (w28706202): verified Google Maps Satellite flat-roofed white modernist 4-story government wing with solar PV arrays & porte-cochere (ZERO orange hip roof!) */
  addDet('w28706202', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 16.2;
    const gRing = (insetRing && insetRing(ring, 0.55)) || scaleR(ring, 0.968);
    LMK.put(matAndesite,   ext([scaleR(ring, 1.005)], -0.18, 1.65), fid);
    LMK.put(matDarkGlass,  ext([gRing], 1.65, H - 1.0), fid);
    for (let y = 1.65; y < H - 1.2; y += 3.55) {
      LMK.put(matCivicWhite, ext([scaleR(ring, 1.003)], y, y + 1.22), fid);
      LMK.put(matCivicAlu,   ext([scaleR(ring, 1.012)], y + 1.18, y + 1.34), fid);
    }
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.4; s += 3.6) {
        LMK.put(matCivicWhite, box(e.fr, s, -0.26 * outS, 1.65, 0.58, H - 2.55, 0.50), fid);
      }
    }
    finishFifthFacade(ring, o, H, matCivicWhite, fid, { parH: 1.10, capMat: matCivicSlate, mepH: 1.85 });
    /* Rooftop Solar PV Panel Arrays strictly contained inside the L-shaped parapet (ZERO overhang past diagonal notch! verified sat_setneg_west_zoom.png!) */
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    const inPoly = (px, pz) => {
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
        if (((zi > pz) !== (zj > pz)) && (px < (xj - xi) * (pz - zi) / ((zj - zi) || 1e-9) + xi)) inside = !inside;
      }
      return inside;
    };
    const uMin = o.u0 + 5.5, uMax = o.u1 - 5.5, vMin = o.v0 + 5.5, vMax = o.v1 - 5.5;
    for (let dv = vMin; dv <= vMax; dv += 4.6) {
      for (let du = uMin; du <= uMax; du += 9.0) {
        if (Math.abs(du - uM) < 9.5 && Math.abs(dv - vM) < 7.8) continue; // clear central MEP penthouse
        const pC = o.P(du, dv), pA = o.P(du - 3.6, dv - 1.1), pB = o.P(du + 3.6, dv + 1.1), pD = o.P(du - 3.6, dv + 1.1), pE = o.P(du + 3.6, dv - 1.1);
        if (inPoly(pC[0], pC[1]) && inPoly(pA[0], pA[1]) && inPoly(pB[0], pB[1]) && inPoly(pD[0], pD[1]) && inPoly(pE[0], pE[1])) {
          LMK.put(matCivicAlu,  box(o, du, dv, H + 0.08, 6.8, 0.14, 2.2), fid);
          LMK.put(matCivicNavy, box(o, du, dv, H + 0.22, 6.5, 0.10, 2.0), fid);
        }
      }
    }
    /* Crisp white cantilevered porte-cochere facing north courtyard */
    const feN = pickFacingEdge(ring, cx, cz, 0, -1, 10);
    if (feN) {
      const cf = frame(feN.mx + feN.ox * 4.2, feN.mz + feN.oz * 4.2, Math.atan2(feN.oz, feN.ox));
      LMK.put(matCivicWhite, box(cf, 0, 0, 4.35, 8.2, 0.52, 13.5), fid);
      LMK.put(matDarkGlass,  box(cf, -0.2, 0, 4.85, 7.2, 0.08, 12.2), fid);
      for (const dv of [-5.6, 5.6]) {
        const [px, pz] = cf.P(3.2, dv);
        LMK.put(matCivicWhite, cyl(px, pz, -0.12, 4.48, 0.26, 0.24, 8), fid);
      }
    }
  });

  /* ============================================================================
     PART 2: JL. MEDAN MERDEKA BARAT — KEMENKO POLKAM, KOMDIGI, KEMENHUB, RRI, PMK
     ============================================================================ */

  /* 2A) KEMENKO POLKAM RI — DRAMATIC DARK-CHARCOAL JOGLO PAVILION (w492953272 — Apr 2025 Street View step_14_shot_4!) */
  addDet('w492953272', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 8.4;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.006)], -0.18, 1.4), fid);
    LMK.put(matDarkGlass,  ext([scaleR(ring, 0.975)], 1.4, H - 0.8), fid);
    LMK.put(matCivicWhite, ext([scaleR(ring, 1.004)], 1.4, 3.0), fid);
    LMK.put(matCivicWhite, ext([scaleR(ring, 1.004)], H - 1.2, H), fid);
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.5; s += 3.8) LMK.put(matCivicWhite, box(e.fr, s, -0.28 * outS, 1.4, 0.65, H - 2.4, 0.52), fid);
    }
    /* Signature steep charcoal-black Joglo pyramid ceremonial roof (step_14_shot_4.png!) */
    LMK.put(matCivicSlate, polyLimasan(ring, H, 5.4, 0.85, 7.5, 6), fid);
    const inJ = (insetRing && insetRing(ring, 4.5)) || scaleR(ring, 0.65);
    LMK.put(matCivicIron,  polyLimasan(inJ, H + 4.4, 3.2, 0.25, 4.5, 4), fid);
    /* Embedded ceremonial forecourt + 1:1 Apr 2025 Street View Kemenko Polkam RI Frontage (sv_sapta_pesona_clean.png & sv_kemenko_polkam_front.png!):
       - Stepped Javanese pyramid-cap white concrete piers + black granite Garuda emblem walls + white sliding Garuda gates
       - Charcoal hip-roof Guardhouse (Pos Jaga) south of gate + GIANT freestanding illuminated LED Videotron billboard!
       - Red-terracotta Jakarta sidewalk + black-white bollards + white concrete flower pots + tricolor bins + 6 Karangan Bunga boards! */
    const eEast = pickFacingEdge(ring, cx, cz, 1, 0, 8);
    if (eEast) {
      const fE = frame(eEast.mx + eEast.ox * 24.0, eEast.mz + eEast.oz * 24.0, 0);
      LMK.put(matAsphDark, box(fE, -8.0, 0, -0.18, 34.0, 0.34, 48.0), fid);
      const monX = -551.2, monZ = cz;
      /* Iconic Kemenko Polkam RI black-granite lower wall plaques w/ gold Garuda shields flanking the wide white sliding gate */
      for (const sd of [-1, 1]) {
        const pz = monZ + sd * 9.5;
        LMK.put(matCivicIron,  box(frame(monX, pz, 0), 0, 0, -0.18, 0.85, 2.25, 7.6), fid);
        LMK.put(matCivicWhite, box(frame(monX, pz - sd * 4.0, 0), 0, 0, -0.18, 1.05, 2.75, 1.05), fid);
        /* Stepped Javanese pyramid cap on white concrete piers (sv_sapta_pesona_clean.png!) */
        LMK.put(matCivicWhite, box(frame(monX, pz - sd * 4.0, 0), 0, 0, 2.58, 1.24, 0.38, 1.24), fid);
        LMK.put(matCivicWhite, box(frame(monX, pz - sd * 4.0, 0), 0, 0, 2.96, 0.88, 0.34, 0.88), fid);
        LMK.put(matCivicWhite, box(frame(monX, pz - sd * 4.0, 0), 0, 0, 3.30, 0.48, 0.28, 0.48), fid);
        LMK.put(goldM,         cyl(monX + 0.46, pz, 1.15, 0.14, 0.72, 0.72, 12), fid);
        ORN.garuda(frame(monX + 0.56, pz, 0), 0, 0, 1.18, 0.62, fid);
      }
      /* Crisp white ornamental sliding entrance gate w/ dual black-and-gold circular Garuda medallions (sv_sapta_pesona_clean.png!) */
      LMK.put(matCivicWhite, box(frame(monX, monZ, 0), 0, 0, 0.20, 0.12, 2.15, 10.6), fid);
      for (const gz of [monZ - 2.6, monZ + 2.6]) {
        LMK.put(matCivicIron, box(frame(monX + 0.08, gz, 0), 0, 0, 0.85, 0.10, 0.92, 0.92), fid);
        LMK.put(goldM,        box(frame(monX + 0.14, gz, 0), 0, 0, 0.96, 0.06, 0.68, 0.68), fid);
      }
      /* White stepped-cap piers & curved-top white steel fence continuing north & south */
      for (let fz = cz - 28; fz <= cz + 28; fz += 6.0) {
        if (Math.abs(fz - cz) < 14.2) continue;
        LMK.put(matCivicWhite, box(frame(monX, fz, 0), 0, 0, -0.18, 0.82, 2.55, 0.82), fid);
        LMK.put(matCivicWhite, box(frame(monX, fz, 0), 0, 0,  2.38, 1.02, 0.34, 1.02), fid);
        LMK.put(matCivicWhite, box(frame(monX, fz, 0), 0, 0,  2.72, 0.64, 0.28, 0.64), fid);
        LMK.put(matCivicWhite, box(frame(monX, fz + 3.0, 0), 0, 0, 0.65, 0.09, 1.65, 5.2), fid);
      }
      /* Charcoal-tiled hip-roof Guardhouse (Pos Jaga) south of Kemenko Polkam main gate (sv_sapta_pesona_clean.png!) */
      const fPos = frame(-556.5, monZ + 11.5, 0);
      LMK.put(matCivicWhite, box(fPos, 0, 0, -0.15, 6.2, 3.35, 7.6), fid);
      LMK.put(matDarkGlass,  box(fPos, 3.12, 0, 1.25, 0.14, 1.35, 4.6), fid);
      LMK.put(matCivicSlate, ctx.LK.hip(fPos, -3.6, 3.6, -4.3, 4.3, 3.20, 5.15), fid);
      /* GIANT freestanding illuminated LED Videotron billboard inside Kemenko Polkam courtyard (sv_sapta_pesona_clean.png!) */
      const fVidP = frame(-557.2, monZ - 8.8, 0);
      LMK.put(matCivicWhite, box(fVidP, 0, 0, -0.15, 1.25, 4.4, 2.2), fid);
      LMK.put(matCivicAlu,   box(fVidP, 0, 0,  4.2,  0.95, 4.2, 7.6), fid);
      LMK.put(lbGlow,        box(fVidP, 0.52, 0, 4.4, 0.10, 3.7, 7.0), fid);
      /* Red-terracotta Jakarta sidewalk + black-white bollards + white concrete flower pots + tricolor bins + 6 Karangan Bunga boards! */
      LMK.put(matCivicBrick, box(frame(-547.8, cz, 0), 0, 0, -0.15, 4.6, 0.28, 60.0), fid);
      for (const bz of [cz - 6.8, cz - 5.4, cz + 5.4, cz + 6.8]) {
        LMK.put(matCivicIron,  cyl(-546.8, bz, -0.06, 0.92, 0.09, 0.09, 8), fid);
        LMK.put(matCivicWhite, cyl(-546.8, bz,  0.62, 0.14, 0.095, 0.095, 8), fid);
      }
      for (const pz of [cz - 24, cz - 18, cz + 18, cz + 24]) {
        LMK.put(matCivicWhite, cyl(-546.5, pz, -0.08, 0.78, 0.42, 0.54, 10), fid);
        LMK.put(matCivicGrass, new THREE.SphereGeometry(0.60, 8, 6).scale(1.1, 0.85, 1.1).translate(-546.5, 1.04, pz), fid);
      }
      /* Tricolor Jakarta recycling bins (sv_kemenko_polkam_front.png!) */
      for (const [bo, bm] of [[-0.55, matCivicRed], [0, goldM], [0.55, matCivicGrass]]) {
        LMK.put(bm, box(frame(-547.2, cz - 14.8 + bo, 0), 0, 0, 0.14, 0.42, 0.84, 0.42), -1);
      }
      /* 7 Colorful Karangan Bunga boards lined up along BOTH sides of Kemenko Polkam fence facing Jl. Medan Merdeka Barat! */
      const kbM = [matCivicNavy, matCivicRed, matCivicGrass, matCarBlue];
      const kbZs = [cz - 25.5, cz - 22.0, cz - 18.5, cz - 15.0, cz + 15.0, cz + 18.5, cz + 22.0];
      for (let ki = 0; ki < kbZs.length; ki++) {
        const kz = kbZs[ki];
        const fkb = frame(-550.2, kz, Math.PI * 0.5);
        for (const du of [-0.68, 0.68]) LMK.put(matCivicIron, box(fkb, du, -0.15, -0.10, 0.07, 1.85, 0.07), fid);
        LMK.put(kbM[ki % kbM.length], box(fkb, 0, -0.04, 0.68, 1.98, 1.24, 0.10), fid);
        LMK.put(goldM,                box(fkb, 0, -0.02, 1.88, 2.06, 0.14, 0.14), fid);
        LMK.put(matCivicWhite,        box(fkb, 0,  0.03, 1.48, 1.42, 0.14, 0.04), fid);
        LMK.put(matCivicWhite,        box(fkb, 0,  0.03, 1.18, 1.18, 0.11, 0.04), fid);
        LMK.put((ki % 2 === 0) ? matCivicRed : goldM, box(fkb, -0.82, 0.04, 1.84, 0.42, 0.34, 0.16), fid);
        LMK.put((ki % 2 === 0) ? goldM : matCivicRed, box(fkb,  0.82, 0.04, 1.84, 0.42, 0.34, 0.16), fid);
      }
      put3DText(LMK, goldM, 'KEMENKO POLKAM RI', monX + 0.62, 1.55, monZ - 9.5, 1, 0, 0.48, 0.12, fid, 0.10, 0.06);
    }
  });

  const buildModernMinistry = (id, H, glassMat, wallMat, opts = {}) => {
    addDet(id, ({ fid, ring, o, cx, cz, scaleR }) => {
      LMK.put(matAndesite, ext([scaleR(ring, 1.005)], -0.18, 2.6), fid);
      LMK.put(glassMat,    ext([scaleR(ring, 0.982)], 2.6, H - 1.6), fid);
      const flH = opts.flH ?? 3.7;
      for (let y = 2.6; y < H - 1.6; y += flH) {
        LMK.put(wallMat, ext([scaleR(ring, 1.003)], y, y + (opts.spanH ?? 1.45)), fid);
      }
      if (!opts.ribbonOnly) {
        for (const e of edges(ring, 8)) {
          const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
          const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
          for (let s = 2.4; s < e.l - 1.4; s += (opts.bay ?? 4.6)) {
            LMK.put(wallMat, box(e.fr, s, -0.24 * outS, 2.6, 0.62, H - 4.0, 0.48), fid);
          }
        }
      }
      finishFifthFacade(ring, o, H, wallMat, fid, { parH: 1.25, capMat: matCivicSlate, mepH: H > 35 ? 3.2 : 2.1, skylight: opts.skylight });
      if (opts.label3d) {
        const eF = pickFacingEdge(ring, cx, cz, 1, 0, 10);
        if (eF) {
          put3DText(LMK, opts.labelMat || matCivicNavy, opts.label3d, eF.mx + eF.ox * 0.65, H - 0.15, eF.mz + eF.oz * 0.65, eF.ox, eF.oz, opts.labelH || 1.2, 0.24, fid, 0.14, 0.10);
        }
      }
    });
  };
  buildModernMinistry('w28932386', 24.5, matDarkGlass, matCivicWhite, { ribbonOnly: true, spanH: 1.65, label3d: 'KEMENKO POLKAM', labelH: 1.05 });
  /* Gedung Kementerian PPPA RI (w28932388 — 1:1 sv_sapta_pesona_clean.png!):
     Bright white flanking punched-window wings framing a recessed central arched blue-silver glass curtain-wall bay
     crowned by a bold curved white parabolic arch & blue KEMEN PPPA 3D signage! */
  addDet('w28932388', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 68.0;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.005)], -0.18, 2.8), fid);
    LMK.put(matBlueGlass,  ext([scaleR(ring, 0.980)], 2.8, H - 1.6), fid);
    for (let y = 2.8; y < H - 1.6; y += 3.6) {
      LMK.put(matCivicWhite, ext([scaleR(ring, 1.002)], y, y + 1.45), fid);
    }
    for (const e of edges(ring, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.4; s < e.l - 1.4; s += 4.2) {
        LMK.put(matCivicWhite, box(e.fr, s, -0.24 * outS, 2.8, 0.65, H - 4.2, 0.48), fid);
      }
    }
    finishFifthFacade(ring, o, H, matCivicWhite, fid, { parH: 1.35, capMat: matCivicSlate, mepH: 3.0 });
    /* Iconic central curved-arch blue-glass curtain wall + sweeping parabolic white arch crown facing Merdeka Barat (+X) */
    const eEast = pickFacingEdge(ring, cx, cz, 1, 0, 12);
    if (eEast) {
      const fA = frame(eEast.mx + eEast.ox * 0.55, eEast.mz + eEast.oz * 0.55, Math.atan2(-eEast.ox, eEast.oz));
      const bayW = Math.min(eEast.l * 0.56, 22.0);
      LMK.put(matBlueGlass,  box(fA, 0, 0, 16.0, bayW, H - 17.5, 0.72), fid);
      for (let y = 19.5; y < H - 2.0; y += 3.6) LMK.put(matCivicAlu, box(fA, 0, 0.36, y, bayW + 0.2, 0.16, 0.16), fid);
      for (const sd of [-1, 1]) LMK.put(matCivicWhite, box(fA, sd * (bayW * 0.5 + 1.1), 0.12, 16.0, 2.4, H - 13.0, 1.05), fid);
      /* Sweeping white stepped parabolic crown arch framing 'KEMEN PPPA' (sv_sapta_pesona_clean.png!) */
      for (let k = -4; k <= 4; k++) {
        const uK = k * (bayW * 0.115), archY = H + 2.8 - (k * k) * 0.16;
        LMK.put(matCivicWhite, box(fA, uK, 0.14, H - 1.6, bayW * 0.14, archY - (H - 1.6), 1.08), fid);
      }
      put3DText(LMK, matCivicNavy, 'KEMEN PPPA', eEast.mx + eEast.ox * 1.18, H + 0.45, eEast.mz + eEast.oz * 1.18, eEast.ox, eEast.oz, 1.15, 0.22, fid, 0.14, 0.10);
    }
  });
  buildIndiesCivic('w497570494',   10.5, matCivicWhite, matCivicSlate);

  /* 2B) KEMENTERIAN KOMUNIKASI DAN DIGITAL RI — KOMDIGI (w28717125, Jl. Medan Merdeka Barat No. 9)
         Parcel layout comes from komdigi-site-plan.js, cut against the real OSM U-drive (w1040131008) and its two stubs
         so nothing sits on the drive. Facade grammar (white spandrels, blue glass, flared white overhang, videotron) is INFERRED. */
  addDet('w28717125', ({ fid, ring, o, cx, cz, scaleR }) => {
    const { offR } = ctx.LK;
    const L0 = 4.6, FLH = 3.05, NFL = 7, TOP = 23.7, ROOF = 26.15;
    /* 1) Shell: raised andesite podium, recessed ground-floor lobby behind a colonnade, then deep-reveal office floors */
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], -0.18, 0.75), fid);
    LMK.put(matBlueGlass, ext([safeInset(ring, 1.8)], 0.75, L0), fid);
    LMK.put(matCivicWhite, ext([ring], L0, L0 + 0.15), fid);
    LMK.put(matBlueGlass, ext([safeInset(ring, 0.55)], L0 + 0.15, TOP), fid);
    for (const e of edges(ring, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      const out = d => -d * outS;
      /* long faces wrap the corners; short faces stop 0.15 m short so no two band tops overlap at a corner */
      const bandL = e.l > 50 ? e.l + 1.0 : e.l - 0.3;
      for (let k = 0; k < NFL; k++) LMK.put(matCivicWhite, box(e.fr, e.l * 0.5, out(0.18), L0 + k * FLH, bandL, 1.15, 0.62), fid);
      for (let s = 1.55; s < e.l - 1.2; s += 3.1) {
        LMK.put(matCivicWhite, box(e.fr, s, out(0.10), L0, 0.34, TOP - L0, 1.30), fid);
        if (s + 1.55 < e.l - 1.2) LMK.put(matCivicAlu, box(e.fr, s + 1.55, out(-0.49), L0 + 1.15, 0.07, TOP - L0 - 1.15, 0.10), fid);
      }
      for (let s = 1.55; s < e.l - 1.0; s += 6.2) {
        const [qx, qz] = e.fr.P(s, out(-0.9));
        LMK.put(matCivicWhite, cyl(qx, qz, 0.75, L0 - 0.75, 0.38, 0.38, 12), fid);
      }
    }
    /* 2) Fifth facade: crown band, flared overhang plate with soffit light + upturned lip, set-back parapet deck */
    LMK.put(matCivicWhite, ext([offR(ring, 0.9)], TOP, 24.8), fid);
    LMK.put(matCivicWhite, ext([offR(ring, 2.0)], 24.8, 25.6), fid);
    LMK.put(lbGlow,        hollowParapet(ring, 24.74, 24.8, 1.85, 0.2), fid);
    LMK.put(matCivicWhite, hollowParapet(ring, 25.6, 26.0, 2.0, 0.28), fid);
    LMK.put(matCivicNavy,  hollowParapet(ring, 26.0, 26.08, 2.02, 0.32), fid);
    finishFifthFacade(ring, o, ROOF, matCivicWhite, fid, { parH: 1.05, capMat: matCivicNavy, mepH: 2.6, skylight: true });
    const deck = ROOF + 0.05;
    /* north-facing PV rows on racks, kept clear of the central plant house and skylight */
    for (const dz of [-31.0, -28.2, -25.4, -22.6, -19.8, 19.8, 22.6, 25.4, 28.2, 31.0]) {
      LMK.put(matCivicNavy, new THREE.BoxGeometry(31.0, 0.05, 1.75).rotateX(-0.17).translate(cx, deck + 0.55, cz + dz), fid);
      LMK.put(matCivicIron, box(frame(cx, cz + dz - 0.6, 0), 0, 0, deck, 31.0, 0.42, 0.08), fid);
      LMK.put(matCivicIron, box(frame(cx, cz + dz + 0.6, 0), 0, 0, deck, 31.0, 0.62, 0.08), fid);
    }
    for (const dz of [-3.5, 3.5]) {
      LMK.put(matCivicIron,  box(frame(cx - 11.75, cz + dz, 0), 0, 0, deck, 2.4, 1.2, 2.4), fid);
      LMK.put(matCivicWhite, cyl(cx - 11.75, cz + dz, deck + 1.2, 2.2, 1.15, 1.15, 14), fid);
    }
    { const fl = frame(cx + 11.25, cz - 9.5, 0);
      LMK.put(matCivicWhite, box(fl, 0, 0, deck, 3.6, 3.4, 4.4), fid);
      LMK.put(matCivicSlate, box(fl, 0, 0, deck + 3.4, 4.0, 0.2, 4.8), fid);
      LMK.put(matCivicIron,  box(fl, -1.82, 0, deck, 0.06, 2.2, 1.0), fid);
      LMK.put(matCivicAlu,   cyl(cx + 11.25, cz - 9.5, deck + 3.6, 3.2, 0.03, 0.03, 6), fid);
    }
    const eEast = pickFacingEdge(ring, cx, cz, 1, 0, 12);
    if (eEast) put3DText(LMK, matCivicNavy, 'KOMDIGI RI', eEast.mx + eEast.ox * 2.0, 24.88, eEast.mz + eEast.oz * 2.0, eEast.ox, eEast.oz, 0.95, 0.22, fid, 0.14, 0.10);

    /* 3) Site surfaces, every top on its own rung of the KD ladder so none shares a plane with land-use or sidewalk */
    const F = KD.KOMDIGI_FACE_X, fx = KD.faceX, xd = KD.driveCenterX, EDGE = KD.DRIVE_EDGE;
    const slab = (mat, pts, y0, y1) => LMK.put(mat, ext([pts], y0, y1), fid);
    const A = KD.APRON, EL = KD.EAST_LAWN;
    slab(stoneLM, [[fx(A.z0) - 0.3, A.z0], [xd(A.z0) - EDGE, A.z0], [xd(A.z1) - EDGE, A.z1], [fx(A.z1) - 0.3, A.z1]], 0.02, KD.Y_APRON);
    for (let z = A.z0 + 3.0; z < A.z1 - 0.5; z += 3.0) {
      const xr = xd(z) - EDGE - 0.15, xl = fx(z) + 0.15;
      LMK.put(matAndesite, box(frame((xl + xr) * 0.5, z, 0), 0, 0, KD.Y_APRON, xr - xl, 0.02, 0.08), fid);
    }
    slab(matCivicGrass, [[xd(EL.z0) + EDGE, EL.z0], [KD.FENCE_X - 0.4, EL.z0], [KD.FENCE_X - 0.4, EL.z1], [xd(EL.z1) + EDGE, EL.z1]], 0.02, KD.Y_LAWN);
    LMK.put(matCivicGrass, box(frame((F - 0.3 + KD.FENCE_X - 0.4) * 0.5, (KD.SOUTH_POCKET.z0 + KD.SOUTH_POCKET.z1) * 0.5, 0), 0, 0, 0.02, KD.FENCE_X - 0.4 - F + 0.3, KD.Y_LAWN - 0.02, KD.SOUTH_POCKET.z1 - KD.SOUTH_POCKET.z0), fid);
    { const B = KD.BEND_FILLER;
      LMK.put(matCivicGrass, box(frame((F - 0.3 + B.x1) * 0.5, (B.z0 + B.z1) * 0.5, 0), 0, 0, 0.02, B.x1 - F + 0.3, KD.Y_LAWN - 0.02, B.z1 - B.z0), fid); }
    /* lawn verge between fence and sidewalk, granite edge against the sidewalk */
    const vx = (KD.VERGE_X0 + KD.VERGE_X1) * 0.5, vw = KD.VERGE_X1 - KD.VERGE_X0;
    for (const [z0, z1] of [[KD.KOMDIGI_Z0, KD.GATE_OUT.z0], [KD.GATE_OUT.z1, KD.GATE_IN.z0]]) {
      LMK.put(matCivicGrass, box(frame(vx, (z0 + z1) * 0.5, 0), 0, 0, 0.02, vw, KD.Y_LAWN - 0.02, z1 - z0), fid);
      LMK.put(matAndesite,   box(frame(KD.VERGE_X1 - 0.15, (z0 + z1) * 0.5, 0), 0, 0, 0.02, 0.3, KD.Y_EDGE - 0.02, z1 - z0), fid);
    }
    /* pedestrian path on the entrance axis, sidewalk to drive, then a raised zebra table across the drive */
    { const x0 = xd(KD.AXIS_Z) + EDGE, x1 = KD.VERGE_X1;
      LMK.put(stoneLM, box(frame((x0 + x1) * 0.5, KD.AXIS_Z, 0), 0, 0, 0.10, x1 - x0, KD.Y_PATH - 0.10, KD.PED_HW * 2), fid);
      const xc = xd(KD.AXIS_Z);
      LMK.put(matAndesite, box(frame(xc, KD.AXIS_Z, 0), 0, 0, 0.10, EDGE * 2, KD.Y_TABLE - 0.10, KD.PED_HW * 2), fid);
      for (let k = -2; k <= 2; k++) LMK.put(matCivicWhite, box(frame(xc + k * 0.6, KD.AXIS_Z, 0), 0, 0, KD.Y_TABLE, 0.36, 0.03, KD.PED_HW * 2 - 0.4), fid);
      /* entrance steps from the apron up to the podium */
      const fa = fx(KD.AXIS_Z);
      LMK.put(stoneLM, box(frame(fa + 0.6, KD.AXIS_Z, 0), 0, 0, KD.Y_APRON, 1.8, 0.21, 12.0), fid);
      LMK.put(stoneLM, box(frame(fa + 0.15, KD.AXIS_Z, 0), 0, 0, KD.Y_APRON + 0.21, 0.9, 0.20, 11.0), fid);
    }
    /* granite kanstin along both edges of the drive, broken where the zebra table crosses */
    const kerb = ([ax, az], [bx, bz], sides) => {
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
      if (len < 0.3) return;
      const fk = frame((ax + bx) * 0.5, (az + bz) * 0.5, Math.atan2(dz, dx));
      for (const sd of sides) LMK.put(matAndesite, box(fk, 0, sd * KD.KERB_OFF, 0.02, len, KD.Y_KERB - 0.02, KD.KERB_W), fid);
    };
    { const P = KD.DRIVE_LOOP, zc0 = KD.AXIS_Z - KD.PED_HW - 0.1, zc1 = KD.AXIS_Z + KD.PED_HW + 0.1;
      kerb(P[0], P[1], [-1, 1]); kerb(P[1], P[2], [-1, 1]);
      kerb(P[2], [xd(zc0), zc0], [-1, 1]); kerb([xd(zc1), zc1], P[3], [-1, 1]);
      kerb(P[3], P[4], [-1, 1]);
      const clip = ([ax, az], [bx, bz], xStop) => { const t = (xStop - ax) / (bx - ax); return [xStop, az + (bz - az) * t]; };
      const xs = KD.VERGE_X1 - 0.1;
      kerb(KD.DRIVE_IN_STUB[0], clip(KD.DRIVE_IN_STUB[0], KD.DRIVE_IN_STUB[1], xs), [-1, 1]);
      kerb(clip(KD.DRIVE_OUT_STUB[0], KD.DRIVE_OUT_STUB[1], xs), KD.DRIVE_OUT_STUB[1], [-1, 1]);
    }
    /* 4) Porte-cochere over the drop-off lane: slab cantilevered off the podium, two steel columns past the kerb */
    { const C = KD.CANOPY, x0 = fx(KD.AXIS_Z) - 0.2, x1 = C.colX + 0.9;
      const fc = frame((x0 + x1) * 0.5, (C.z0 + C.z1) * 0.5, 0);
      LMK.put(matCivicWhite, box(fc, 0, 0, C.y, x1 - x0, 0.5, C.z1 - C.z0), fid);
      LMK.put(matCivicNavy,  box(frame(x1 - 0.06, (C.z0 + C.z1) * 0.5, 0), 0, 0, C.y + 0.12, 0.14, 0.28, C.z1 - C.z0 + 0.1), fid);
      LMK.put(lbGlow,        box(fc, 0.6, 0, C.y - 0.05, x1 - x0 - 2.4, 0.05, C.z1 - C.z0 - 1.6), fid);
      for (const z of [C.z0 + 1.0, C.z1 - 1.0]) LMK.put(matCivicAlu, cyl(C.colX, z, KD.Y_LAWN, C.y - KD.Y_LAWN, 0.30, 0.26, 10), fid);
      /* official lightbox on the canopy front edge, facing the street; placement INFERRED, logo VERIFIED (Kepmen 656/2024) */
      mountLogoOnFrame(ctx, frame(x1 - 1.2, KD.AXIS_Z, 0), 0.2, 0, C.y + 2.4, 4.0, 3.45, Math.PI * 0.5, logoKomdigi, { mat: matCivicNavy, depth: 0.3, fid });
    }
    /* 5) Perimeter: andesite plinth, white piers, black pickets, set back behind the lawn verge */
    const FX = KD.FENCE_X;
    const fenceRun = (z0, z1, alongX = false) => {
      const len = Math.abs(z1 - z0), mid = (z0 + z1) * 0.5;
      const fr0 = alongX ? frame(mid, KD.KOMDIGI_Z0 - 0.3, Math.PI * 0.5) : frame(FX, mid, 0);
      LMK.put(matAndesite, box(fr0, 0, 0, -0.15, 0.46, 0.80, len), fid);
      LMK.put(matCivicIron, box(fr0, 0, 0, 2.22, 0.06, 0.06, len), fid);
      LMK.put(matCivicIron, box(fr0, 0, 0, 0.72, 0.06, 0.06, len), fid);
      const nP = Math.max(1, Math.round(len / 3.0)), sp = len / nP;
      for (let i = 0; i <= nP; i++) {
        const v = -len * 0.5 + i * sp;
        LMK.put(matCivicWhite, box(fr0, 0, v, 0.5, 0.5, 1.95, 0.5), fid);
        LMK.put(matCivicWhite, box(fr0, 0, v, 2.45, 0.62, 0.12, 0.62), fid);
      }
      for (let v = -len * 0.5 + 0.3; v < len * 0.5 - 0.2; v += 0.24) LMK.put(matCivicIron, box(fr0, 0, v, 0.65, 0.035, 1.65, 0.035), fid);
    };
    const pierZ = KD.PED_HW + 0.3;
    fenceRun(KD.KOMDIGI_Z0 - 0.3, KD.GATE_OUT.z0 - 0.4);
    fenceRun(KD.GATE_OUT.z1 + 0.4, KD.AXIS_Z - pierZ - 0.4);
    fenceRun(KD.AXIS_Z + pierZ + 0.4, KD.GATE_IN.z0 - 0.4);
    fenceRun(FX, F + 0.3, true);
    for (const gz of [KD.GATE_IN.z0, KD.GATE_IN.z1, KD.GATE_OUT.z0, KD.GATE_OUT.z1, KD.AXIS_Z - pierZ, KD.AXIS_Z + pierZ]) {
      LMK.put(matCivicWhite, box(frame(FX, gz, 0), 0, 0, -0.15, 0.8, 3.05, 0.8), fid);
      LMK.put(matCivicNavy,  box(frame(FX, gz, 0), 0, 0, 2.9, 0.96, 0.14, 0.96), fid);
      LMK.put(lbGlow,        cyl(FX, gz, 3.04, 0.42, 0.18, 0.2, 8), fid);
      LMK.put(matCivicIron,  cyl(FX, gz, 3.46, 0.1, 0.24, 0.05, 8), fid);
    }
    /* drop-arm barriers just inside each vehicle gate */
    for (const G of [KD.GATE_IN, KD.GATE_OUT]) {
      const bx = FX - 1.3, pz = G.z0 + 0.35, span = G.z1 - G.z0 - 0.9;
      LMK.put(matCivicIron,  box(frame(bx, pz, 0), 0, 0, -0.1, 0.32, 1.15, 0.32), fid);
      LMK.put(matCivicWhite, box(frame(bx, pz + span * 0.5, 0), 0, 0, 0.92, 0.08, 0.09, span), fid);
      for (let k = 0; k < 3; k++) LMK.put(matCivicRed, box(frame(bx, pz + 0.7 + k * span * 0.3, 0), 0, 0, 0.915, 0.09, 0.10, 0.4), fid);
    }
    /* 6) Pos jaga at both vehicle gates: plinth, dado, wrap glass band, overhanging flat roof with navy fascia */
    for (const g of KD.GUARD_POSTS) {
      const fg = frame(g.x, g.z, 0);
      LMK.put(matAndesite,   box(fg, 0, 0, -0.15, g.lx + 0.3, 0.50, g.lz + 0.3), fid);
      LMK.put(matCivicWhite, box(fg, 0, 0, 0.35, g.lx, 0.95, g.lz), fid);
      LMK.put(matBlueGlass,  box(fg, 0, 0, 1.30, g.lx - 0.08, 1.05, g.lz - 0.08), fid);
      LMK.put(matCivicWhite, box(fg, 0, 0, 2.35, g.lx, 0.30, g.lz), fid);
      LMK.put(matCivicSlate, box(fg, 0, 0, 2.65, g.lx + 0.9, 0.2, g.lz + 0.9), fid);
      LMK.put(matCivicNavy,  box(fg, 0, 0, 2.58, g.lx + 0.94, 0.08, g.lz + 0.94), fid);
    }
    /* 7) Videotron facing the street (on the lawn, clear of the drive), flagpole, name wall, axis lanterns */
    { const V = KD.VIDEOTRON, fv = frame(V.x, V.z, 0);
      LMK.put(matAndesite,  box(fv, 0, 0, 0.1, 1.6, 0.45, V.width + 0.6), fid);
      for (const dz of [-3.0, 3.0]) LMK.put(matCivicAlu, cyl(V.x, V.z + dz, 0.55, V.y0 - 0.55, 0.26, 0.26, 10), fid);
      LMK.put(matCivicNavy, box(fv, 0, 0, V.y0, V.depth, V.y1 - V.y0, V.width), fid);
      LMK.put(lbGlow,       box(fv, V.depth * 0.5 + 0.02, 0, V.y0 + 0.25, 0.05, V.y1 - V.y0 - 0.5, V.width - 0.5), fid);
    }
    { const P = KD.FLAGPOLE, ff = frame(P.x, P.z, 0);
      LMK.put(matAndesite,   cyl(P.x, P.z, 0.05, 0.45, 1.7, 1.9, 8), fid);
      LMK.put(matCivicWhite, cyl(P.x, P.z, 0.5, 0.5, 0.42, 0.30, 8), fid);
      LMK.put(matCivicAlu,   cyl(P.x, P.z, 1.0, P.h - 1.0, 0.11, 0.06, 8), fid);
      LMK.put(goldM, new THREE.SphereGeometry(0.18, 8, 6).translate(P.x, P.h + 0.12, P.z), fid);
      LMK.put(matCivicRed,   box(ff, 1.55, 0, P.h - 1.15, 3.0, 0.96, 0.08), fid);
      LMK.put(matCivicWhite, box(ff, 1.55, 0, P.h - 2.11, 3.0, 0.96, 0.08), fid);
    }
    { const N = KD.NAME_WALL, fn = frame(N.x, N.z, 0);
      LMK.put(matAndesite,   box(fn, 0, 0, 0.05, 0.6, 1.5, N.len), fid);
      LMK.put(matCivicWhite, box(fn, 0, 0, 1.55, 0.72, 0.12, N.len + 0.2), fid);
      mountLogoOnFrame(ctx, fn, 0.33, -N.len * 0.5 + 1.0, 0.82, 1.35, 1.16, Math.PI * 0.5, logoKomdigi);
      put3DText(LMK, goldM, 'KEMENTERIAN KOMUNIKASI', N.x + 0.31, 0.88, N.z + 0.55, 1, 0, 0.3, 0.06, fid, 0.10, 0.06);
      put3DText(LMK, goldM, 'DAN DIGITAL RI', N.x + 0.31, 0.42, N.z + 0.55, 1, 0, 0.3, 0.06, fid, 0.10, 0.06);
    }
    for (const lx of KD.LANTERN_X) for (const sd of [-1, 1]) putParkLantern(lx, KD.AXIS_Z + sd * (KD.PED_HW + 0.8), KD.Y_LAWN, 3.6);
    /* Security / reception pavilion on the Google Open Buildings footprint + flat canopy over the exit lane (satellite) */
    { const R = KD.PAVILION_RING, OV = KD.PAVILION_OVERHANG;
      LMK.put(matAndesite,   ext([offR(R, 0.15)], -0.15, 0.45), fid);
      LMK.put(matCivicWhite, ext([R], 0.45, 1.3), fid);
      LMK.put(matBlueGlass,  ext([safeInset(R, 0.12)], 1.3, 2.7), fid);
      for (const [px, pz] of R) LMK.put(matCivicWhite, cyl(px, pz, 0.45, 2.3, 0.2, 0.2, 8), fid);
      LMK.put(matCivicWhite, ext([R], 2.7, 3.2), fid);
      LMK.put(matCivicSand,  ext([offR(R, OV)], 3.2, 3.42), fid);
      LMK.put(matCivicNavy,  hollowParapet(R, 3.12, 3.2, OV + 0.02, 0.22), fid);
      const E = KD.EXIT_CANOPY, fe = frame((E.x0 + E.x1) * 0.5, (E.z0 + E.z1) * 0.5, 0);
      LMK.put(matCivicSlate, box(fe, 0, 0, E.y, E.x1 - E.x0, 0.36, E.z1 - E.z0), fid);
      LMK.put(matCivicWhite, box(fe, 0, 0, E.y + 0.36, E.x1 - E.x0 + 0.2, 0.14, E.z1 - E.z0 + 0.2), fid);
      LMK.put(lbGlow,        box(fe, 0, 0, E.y - 0.04, E.x1 - E.x0 - 1.2, 0.04, E.z1 - E.z0 - 1.2), fid);
      for (const [qx, qz] of E.cols) LMK.put(matCivicAlu, cyl(qx, qz, 0.1, E.y - 0.1, 0.22, 0.22, 10), fid);
    }
    /* 8) Planting: clipped hedge inside the fence, curated trees in holes cut from the no-tree rects */
    window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || [];
    const hedgeSkip = z => KD.GUARD_POSTS.some(g => Math.abs(z - g.z) < 2.4) || Math.abs(z - KD.AXIS_Z) < pierZ + 0.6
      || (z > KD.GATE_OUT.z0 - 0.6 && z < KD.GATE_OUT.z1 + 0.6) || z > KD.GATE_IN.z0 - 0.6;
    for (let z = KD.KOMDIGI_Z0 + 0.8; z < KD.GATE_IN.z0; z += 1.3) {
      if (hedgeSkip(z)) continue;
      window.__EXTRA_SHRUBS.push([FX - 0.75, KD.Y_LAWN + 0.1, z, (z * 1.7) % 6.28, 0.95, 0.62, 0.80, 0.20, 0.46, 0.17]);
    }
    ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
    for (const [tx, tz, sp, sc] of KD.PARCEL_TREES) ctx.state.EXTRA_TREES.push([tx, tz, sp, sc, 1.1, 2]);
    const noTree = (ctx.CUSTOM_NO_TREE_RECTS ||= []);
    for (const r of KD.rectsWithHoles(KD.SITE_RECT, KD.PARCEL_TREES.map(t => [t[0], t[1]]))) noTree.push(r);
    if (ctx.CUSTOM_STERILE_RECTS) ctx.CUSTOM_STERILE_RECTS.push(KD.SITE_RECT);
  });
  /* Komdigi Rear Complex (w497570504, Pintu Belakang Kementerian Komdigi — 1:1 Apr 2025 sv_am36_komdigi_rear.png!):
     Light grey-white precast grid with bright sky-blue reflective glass, bright white connector roof, south solar PV,
     courtyard garden, white-pier black wrought-iron fence STRICTLY EAST of Kali Krukut (ZERO canal overlap!),
     & iconic 3D blue-white KEMENTERIAN KOMDIGI signage over the rear canopy! */
  addDet('w497570504', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 25.0;
    const gRing = (safeInset && safeInset(ring, 0.48)) || scaleR(ring, 0.976);
    const matSkyKom = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x3b7ec2, roughness: 0.06, metalness: 0.16, ...w1PO }), 'komSkyGls', { floorH: 3.3, bayW: 2.0, envBoost: 1.95, nightLit: 1.25 });
    LMK.put(matAndesite, ext([scaleR(ring, 1.004)], -0.18, 2.4), fid);
    LMK.put(matSkyKom,   ext([gRing], 2.4, H - 1.2), fid);
    for (let y = 2.4; y < H - 1.2; y += 3.25) {
      LMK.put(matCivicWhite, ext([scaleR(ring, 1.003)], y, y + 1.38), fid);
    }
    for (const e of edges(ring, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.6; s < e.l - 2.0; s += 5.4) LMK.put(matCivicWhite, box(e.fr, s, -0.22 * outS, 2.4, 0.58, H - 3.6, 0.46), fid);
    }
    /* Sculpted fifth facade: light-grey waterproof deck, 3 tilted solar PV racks with service aisles, vaulted central barrel-roof skylight,
       louvered north chiller deck & landscaped inner courtyard with stone pathways + covered employee walkway! (1:1 sat_south_komdigi_bsg.png!) */
    LMK.put(matRoofConcrete, ext([ring], H - 0.35, H + 0.06), fid);
    LMK.put(matCivicWhite,   hollowParapet(ring, H - 0.30, H + 1.15, 0.10, 0.95), fid);
    LMK.put(matCivicNavy,    hollowParapet(ring, H + 1.05, H + 1.25, 0.14, 1.05), fid);
    for (let rz = -927.5; rz <= -917.5; rz += 3.3) {
      const fPv = frame(-672.0, rz, 0);
      LMK.put(matCivicAlu,  box(fPv, 0, 0, H + 0.08, 34.0, 0.32, 0.16), fid);
      LMK.put(matCivicNavy, new THREE.BoxGeometry(34.5, 0.14, 2.25).rotateX(0.24).translate(-672.0, H + 0.44, rz), fid);
    }
    /* Curved vaulted translucent barrel-roof skylight hall over the central N-S link */
    LMK.put(matCivicWhite, new THREE.CylinderGeometry(5.2, 5.2, 29.0, 14, 1, false, 0, Math.PI).rotateZ(Math.PI * 0.5).rotateY(Math.PI * 0.5).scale(1, 0.52, 1).translate(-678.0, H + 0.12, -948.0), fid);
    for (let vz = -960; vz <= -936; vz += 4.8) LMK.put(matCivicAlu, new THREE.BoxGeometry(10.6, 0.24, 0.24).translate(-678.0, H + 2.75, vz), fid);
    /* North wing louvered HVAC screen + twin cooling drums */
    LMK.put(matCivicSlate, new THREE.BoxGeometry(10.5, 2.0, 7.2).translate(-686.0, H + 1.05, -968.0), fid);
    for (const dx of [-2.4, 2.4]) LMK.put(matCivicWhite, cyl(-686.0 + dx, -968.0, H + 0.10, 2.2, 1.45, 1.50, 12), fid);
    /* Paved granite & landscaped courtyard between Komdigi Front (w28717125) and Rear (w497570504) + covered glass link canopy! */
    LMK.put(stoneLM,       new THREE.BoxGeometry(44.0, 0.295, 58.0).translate(-624.0, -0.002, -945.0), fid);
    /* Lapangan Olahraga Komdigi (Google Maps pin, satellite Airbus/Maxar 2026): two ochre hard courts on the grey paved court, not a lawn */
    for (const c of KD.COURTS) {
      LMK.put(matCourtOchre, box(frame(c.x, c.z, 0), 0, 0, 0.02, c.lx, KD.Y_COURT - 0.02, c.lz), fid);
      LMK.put(matCivicWhite, box(frame(c.x, c.z, 0), 0, 0, KD.Y_COURT, c.lx - 0.5, 0.012, 0.08), fid);
      for (const sd of [-1, 1]) LMK.put(matCivicWhite, box(frame(c.x, c.z + sd * (c.lz * 0.5 - 0.3), 0), 0, 0, KD.Y_COURT, c.lx - 0.5, 0.012, 0.08), fid);
      for (const sd of [-1, 1]) LMK.put(matCivicWhite, box(frame(c.x + sd * (c.lx * 0.5 - 0.3), c.z, 0), 0, 0, KD.Y_COURT, 0.08, 0.012, c.lz - 0.5), fid);
      const hx = c.x + c.hoop * (c.lx * 0.5 - 0.1), fh = frame(hx, c.z, 0);
      LMK.put(matCivicIron,  cyl(hx + c.hoop * 0.9, c.z, 0.02, 3.4, 0.07, 0.07, 8), fid);
      LMK.put(matCivicWhite, box(fh, c.hoop * 0.82, 0, 2.7, 0.06, 1.05, 1.8), fid);
      LMK.put(matCivicRed,   box(fh, c.hoop * 0.58, 0, 2.62, 0.45, 0.04, 0.45), fid);
    }
    LMK.put(matCivicWhite, new THREE.BoxGeometry(44.0, 0.26, 3.8).translate(-624.0, 3.45, -944.0), fid);
    for (let cxL = -642; cxL <= -606; cxL += 9.0) LMK.put(matCivicAlu, cyl(cxL, -944.0, 0.14, 3.32, 0.14, 0.12, 6), fid);
    for (const pz of [-952, -946, -934, -928]) putParkedCar(-640.0, pz, 0, (Math.abs(pz) % 4 === 0) ? matCarBlack : matCarSilver, 0.16, false);
    { const B = KD.REAR_BUS_LOT;
      LMK.put(matAsphDark, box(frame((B.x0 + B.x1) * 0.5, (B.z0 + B.z1) * 0.5, 0), 0, 0, 0.02, B.x1 - B.x0, KD.Y_COURT - 0.02, B.z1 - B.z0), fid);
      for (const [bx, bz] of B.buses) putParkedCar(bx, bz, Math.PI * 0.5, bz < -950 ? matCivicWhite : matCarBlue, KD.Y_COURT, true);
    }
    /* Rear Entrance Canopy, Blue-White 3D KEMENTERIAN KOMDIGI Fascia, Guardhouse & Fence STRICTLY EAST of Kali Krukut (zero canal cover!) */
    const eWest = pickFacingEdge(ring, cx, cz, -1, 0, 10);
    if (eWest) {
      LMK.put(matCivicNavy, box(frame(eWest.mx - 1.6, eWest.mz, 0), 0, 0, 4.15, 3.6, 1.35, Math.min(26.0, eWest.l * 0.72)), fid);
      put3DText(LMK, matCivicWhite, 'KEMENTERIAN KOMDIGI', eWest.mx - 3.55, 4.55, eWest.mz, -1, 0, 0.72, 0.14, fid, 0.10, 0.08);
      put3DText(LMK, matCivicNavy,  'KOMDIGI RI', eWest.mx + eWest.ox * 0.65, H - 1.15, eWest.mz + eWest.oz * 0.65, eWest.ox, eWest.oz, 1.15, 0.22, fid, 0.12, 0.10);
      mountLogoOnEdge(ctx, eWest, cx, cz, 9.6, 3.4, 2.9, logoKomdigi, 0.62, { mat: matCivicWhite, depth: 0.3, fid });
    }
    LMK.put(matCivicWhite, new THREE.BoxGeometry(3.8, 3.0, 3.4).translate(-708.5, 1.40, -919.0), fid);
    LMK.put(matCivicNavy,  new THREE.BoxGeometry(4.4, 0.38, 4.0).translate(-708.5, 2.95, -919.0), fid);
  });

  /* Dirjen Komunikasi Publik dan Media block (w496843543, OSM lv=3): flat-roofed modern block in the inner court.
     Google Maps satellite (Airbus/Maxar 2026) shows a light-grey flat deck, two green domes, a lattice skylight and a small green-roof
     pavilion at the north-east tip. The old generic hip-tile roof was wrong. Facade grammar copies the compound (INFERRED); roof is VERIFIED. */
  addDet('w496843543', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 10.5, L0 = 3.6;
    const gRing = (safeInset && safeInset(ring, 0.5)) || scaleR(ring, 0.96);
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], -0.18, 0.9), fid);
    LMK.put(matBlueGlass, ext([gRing], 0.9, H - 0.7), fid);
    for (const y of [L0, L0 + 3.2]) LMK.put(matCivicWhite, ext([scaleR(ring, 1.004)], y, y + 1.05), fid);
    for (const e of edges(ring, 4)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.3; s < e.l - 0.9; s += 3.4) LMK.put(matCivicWhite, box(e.fr, s, -0.2 * outS, 0.9, 0.42, H - 1.9, 0.38), fid);
    }
    LMK.put(matRoofConcrete, ext([ring], H - 0.35, H + 0.06), fid);
    LMK.put(matCivicWhite,   hollowParapet(ring, H - 0.30, H + 0.95, 0.10, 0.80), fid);
    LMK.put(matCivicSlate,   hollowParapet(ring, H + 0.85, H + 1.05, 0.14, 0.90), fid);
    for (const [dx, dz, r] of [[-647.5, -957.5, 1.9], [-650.2, -944.5, 1.7]]) {
      LMK.put(matCivicWhite, cyl(dx, dz, H + 0.05, 0.5, r + 0.25, r + 0.25, 16), fid);
      LMK.put(matDomeGreen,  new THREE.SphereGeometry(r, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.62, 1).translate(dx, H + 0.55, dz), fid);
    }
    const fs = frame(-646.1, -951.5, 1.82);
    LMK.put(matCivicAlu,  box(fs, 0, 0, H + 0.05, 6.4, 0.30, 4.2), fid);
    LMK.put(matBlueGlass, box(fs, 0, 0, H + 0.30, 5.8, 0.12, 3.6), fid);
    for (let k = -2; k <= 2; k++) LMK.put(matCivicAlu, box(fs, k * 1.2, 0, H + 0.42, 0.06, 0.12, 3.6), fid);
    for (const k of [-1, 0, 1]) LMK.put(matCivicAlu, box(fs, 0, k * 1.1, H + 0.42, 5.8, 0.12, 0.06), fid);
    const fp = frame(-641.5, -958.0, 1.82);
    LMK.put(matCivicWhite, box(fp, 0, 0, H + 0.05, 4.0, 0.5, 2.4), fid);
    LMK.put(matCivicGrass, box(fp, 0, 0, H + 0.55, 3.6, 0.10, 2.0), fid);
  });

  /* 2C) KEMENTERIAN PERHUBUNGAN RI — GEDUNG KARSA (IR. SOEJOEDI MASTERPIECE: TRUE TWIN 45° ROTATED STEPPED DIAMOND TOWERS,
         4 WHITE CIRCULAR COOLING TOWERS ON SOUTH DIAMOND, GREEN TERRACE ON NORTH DIAMOND, CURVED BARREL-VAULT DRIVEWAY CANOPY &
         COBALT-BLUE VERTICAL LED BOARD — 1:1 gmaps3d_ne_look_sw.png & sv_mmb_karsa_karya.png!) */
  addDet('w497570502', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 42.0;
    /* Ground-floor dark granite pilotis lobby plinth linking the two 45°-rotated Soejoedi diamond towers */
    LMK.put(matAndesite,  ext([scaleR(ring, 0.96)], -0.18, 3.2), fid);
    LMK.put(matDarkGlass, ext([scaleR(ring, 0.88)], 3.2, 22.0), fid);
    for (let y = 3.2; y < 22.0; y += 3.85) LMK.put(matCivicWhite, ext([scaleR(ring, 0.92)], y, y + 1.95), fid);
    /* TRUE TWIN 45°-ROTATED INTERLOCKING SOEJOEDI DIAMOND TOWERS (gmaps3d_ne_look_sw.png 1:1!):
       - North Diamond (cx+2.5, cz-15.5, 22.5×22.5 m, H=34.5 m): stepped white trays + green roof terrace!
       - South Diamond (cx+2.5, cz+12.5, 24.5×24.5 m, H=42.0 m): stepped white trays + 4 white circular cooling towers! */
    const diamonds = [
      { dx: 2.5, dz: -15.5, sz: 22.5, hD: 34.5, isSouth: false },
      { dx: 2.5, dz:  12.5, sz: 24.5, hD: 42.0, isSouth: true  },
    ];
    for (const d of diamonds) {
      const fD = frame(cx + d.dx, cz + d.dz, Math.PI * 0.25);
      /* Deep recessed dark-glass core with Soejoedi's crisp projecting pure-white horizontal slab bands & Javanese narrow window slits */
      LMK.put(matDarkGlass, box(fD, 0, 0, 3.2, d.sz - 1.4, d.hD - 4.4, d.sz - 1.4), fid);
      for (let y = 3.2; y < d.hD - 1.6; y += 3.85) {
        LMK.put(matCivicWhite, box(fD, 0, 0, y, d.sz + 0.35, 2.25, d.sz + 0.35), fid);
        /* Recessed horizontal shadow-line reveal under each projecting white band */
        LMK.put(matCivicSlate, box(fD, 0, 0, y - 0.14, d.sz - 0.3, 0.16, d.sz - 0.3), fid);
      }
      /* Bright architectural light-concrete rooftop parapet deck (NEVER black box!) */
      LMK.put(matRoofConcrete, box(fD, 0, 0, d.hD - 1.2, d.sz - 0.8, 0.55, d.sz - 0.8), fid);
      for (const sd of [-1, 1]) {
        LMK.put(matCivicWhite, box(fD, 0, sd * (d.sz * 0.48), d.hD - 0.9, d.sz + 0.2, 1.45, 0.85), fid);
        LMK.put(matCivicWhite, box(fD, sd * (d.sz * 0.48), 0, d.hD - 0.9, 0.85, 1.45, d.sz + 0.2), fid);
      }
      if (d.isSouth) {
        /* 4 White Circular Cooling Towers arranged 2x2 on the South Diamond roof deck (1:1 gmaps3d_ne_look_sw.png!) */
        for (const du of [-3.6, 3.6]) for (const dv of [-3.6, 3.6]) {
          const [tx, tz] = fD.P(du, dv);
          LMK.put(matCivicWhite, cyl(tx, tz, d.hD - 0.6, 3.2, 2.15, 2.25, 14), fid);
          LMK.put(matCivicSlate, cyl(tx, tz, d.hD + 2.55, 0.32, 1.55, 1.55, 14), fid);
        }
      } else {
        /* Landscaped green sky-garden terrace + stepped skylight on the North Diamond roof (gmaps3d_ne_look_sw.png!) */
        LMK.put(matCivicGrass, box(fD, 0, 0, d.hD - 0.6, d.sz - 4.8, 0.28, d.sz - 4.8), fid);
        LMK.put(matCivicWhite, box(fD, 0, 0, d.hD - 0.3, 5.2, 1.85, 5.2), fid);
      }
    }
    const eEast = pickFacingEdge(ring, cx, cz, 1, 0, 10);
    if (eEast) {
      /* Lush manicured emerald lawn (w656103597) + granite driveway + CURVED BARREL-VAULT GLASS DRIVEWAY CANOPY (sv_mmb_karsa_karya.png!) */
      LMK.put(matCivicGrass, box(frame(-558.0, cz, 0), 0, 0, -0.18, 22.0, 0.30, 52.0), fid);
      LMK.put(stoneLM,       box(frame(-556.0, cz - 28.0, 0), 0, 0, -0.16, 26.0, 0.30, 10.5), fid);
      /* Curved dark-tinted polycarbonate/glass barrel-vault entrance canopy spanning the north driveway (sv_mmb_karsa_karya.png left!) */
      LMK.put(matBlueGlass,  new THREE.CylinderGeometry(5.0, 5.0, 16.5, 14, 1, false, 0, Math.PI).rotateZ(Math.PI * 0.5).scale(1, 0.34, 1).translate(-556.0, 4.1, cz - 28.0), fid);
      for (const dx of [-7.5, -2.5, 2.5, 7.5]) {
        LMK.put(matCivicIron, cyl(-556.0 + dx, cz - 33.0, 0.14, 4.05, 0.14, 0.12, 6), fid);
        LMK.put(matCivicIron, cyl(-556.0 + dx, cz - 23.0, 0.14, 4.05, 0.14, 0.12, 6), fid);
      }
      /* Red-white road barrier blocks + Pos Jaga + BRIGHT COBALT-BLUE VERTICAL LED BOARD (sv_mmb_karsa_karya.png!) */
      LMK.put(matCivicRed,   box(frame(-547.0, cz - 32.5, 0), 0, 0, 0.14, 0.65, 0.85, 1.85), fid);
      LMK.put(matCivicWhite, box(frame(-550.5, cz - 21.5, 0), 0, 0, -0.14, 3.8, 2.85, 4.6), fid);
      LMK.put(matCivicSlate, ctx.LK.hip(frame(-550.5, cz - 21.5, 0), -2.4, 2.4, -2.8, 2.8, 2.75, 4.15), fid);
      LMK.put(matCivicNavy,  box(frame(-549.5, cz - 14.5, 0), 0, 0, 0.14, 1.15, 6.8, 4.2), fid);
      LMK.put(lbGlow,        box(frame(-548.88, cz - 14.5, 0), 0, 0, 1.6, 0.10, 4.2, 3.6), fid);
      LMK.put(matCivicIron,  box(frame(-546.5, cz + 4.0, 0), 0, 0, -0.18, 1.1, 2.6, 12.5), fid);
      put3DText(LMK, goldM, 'KEMENTERIAN PERHUBUNGAN', -545.88, 1.25, cz + 4.0, 1, 0, 0.56, 0.12, fid, 0.10, 0.08);
      for (let fz = cz - 20; fz <= cz + 26; fz += 6.2) {
        if (Math.abs(fz - (cz + 4.0)) < 7.0) continue;
        LMK.put(matAndesite,  box(frame(-546.2, fz, 0), 0, 0, -0.16, 0.65, 2.65, 0.65), fid);
        LMK.put(matCivicIron, box(frame(-546.2, fz + 3.1, 0), 0, 0, 0.55, 0.08, 1.75, 5.5), fid);
      }
    }
  });
  /* GEDUNG KARYA KEMENHUB (w497570501, 25F / 95 m — 1:1 gmaps3d_ne_look_sw.png & sv_abdulmuis_north_mk.png!):
     Continuous white horizontal aluminum ribbons, solid corner piers, top 2F 4-slot mechanical arcade,
     AND THE ICONIC GREEN ROOFTOP HELIPAD DECK WITH WHITE CIRCLE, BOLD 3D 'H' & SAFETY NETTING (ZERO generic black box!) */
  addDet('w497570501', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 95.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], -0.18, 3.8), fid);
    LMK.put(matDarkGlass, ext([scaleR(ring, 0.980)], 3.8, H - 4.4), fid);
    for (let y = 3.8; y < H - 8.2; y += 3.55) LMK.put(matCivicWhite, ext([scaleR(ring, 1.006)], y, y + 1.98), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (const sEnd of [1.8, e.l - 1.8]) LMK.put(matCivicWhite, box(e.fr, sEnd, -0.34 * outS, 3.8, 3.6, H - 3.8, 0.72), fid);
      for (let k = 1; k <= 4; k++) {
        LMK.put(matCivicWhite, box(e.fr, (k / 5) * e.l, -0.28 * outS, H - 8.4, 1.65, 5.4, 0.62), fid);
      }
    }
    LMK.put(matCivicWhite, ext([scaleR(ring, 1.014)], H - 3.8, H), fid);
    /* ICONIC FIFTH FACADE: Light-concrete perimeter deck + GREEN HELIPAD SQUARE + WHITE CIRCLE + BOLD 'H' + SAFETY NETTING (gmaps3d_ne_look_sw.png 1:1!) */
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matRoofConcrete, ext([ring], H - 0.35, H + 0.12), fid);
    LMK.put(matCivicWhite,   hollowParapet(ring, H - 0.30, H + 1.65, 0.12, 1.35), fid);
    /* Raised emerald-sage helipad landing deck (23 x 21 m) with white perimeter framing & safety net brackets */
    const matHeliGrn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b6e44, roughness: 0.76, metalness: 0.04 }), 'khHeliG', { scale: 0.40, wetK: 0.24 });
    LMK.put(matCivicAlu,  box(o, uM, vM, H + 0.14, 25.0, 0.42, 23.0), fid);
    LMK.put(matHeliGrn,   box(o, uM, vM, H + 0.54, 22.8, 0.16, 20.8), fid);
    const [hx, hz] = o.P(uM, vM);
    /* Crisp white circular aiming ring + bold white 3D 'H' marking centered on helipad */
    LMK.put(matCivicWhite, new THREE.RingGeometry(6.8, 7.6, 32).rotateX(-Math.PI / 2).translate(hx, H + 0.74, hz), fid);
    LMK.put(matCivicWhite, box(o, uM - 2.3, vM, H + 0.70, 1.15, 0.08, 7.4), fid);
    LMK.put(matCivicWhite, box(o, uM + 2.3, vM, H + 0.70, 1.15, 0.08, 7.4), fid);
    LMK.put(matCivicWhite, box(o, uM,       vM, H + 0.70, 5.2,  0.08, 1.15), fid);
    /* 4 corner helipad floodlight beacons + windsock + twin aviation comms masts on side apron */
    for (const su of [-11.5, 11.5]) for (const sv of [-10.5, 10.5]) {
      const [bx, bz] = o.P(uM + su, vM + sv);
      LMK.put(lbGlow, cyl(bx, bz, H + 0.65, 0.45, 0.24, 0.24, 6), fid);
    }
    LMK.put(matCivicAlu, cyl(...o.P(uM - 15.5, vM - 11.5), H + 0.15, 15.0, 0.22, 0.06, 8), fid);
    LMK.put(matCivicRed, cyl(...o.P(uM - 15.5, vM - 11.5), H + 12.0, 2.6, 0.35, 0.16, 6), fid);
    LMK.put(matCivicAlu, cyl(...o.P(uM + 15.5, vM + 11.5), H + 0.15, 11.5, 0.18, 0.05, 8), fid);
    for (const dirX of [1, -1]) {
      const eF = pickFacingEdge(ring, cx, cz, dirX, 0, 12);
      if (eF) {
        put3DText(LMK, matCivicNavy, 'KEMENTERIAN PERHUBUNGAN', eF.mx + eF.ox * 0.78, H - 2.35, eF.mz + eF.oz * 0.78, eF.ox, eF.oz, 1.35, 0.28, fid, 0.14, 0.12);
      }
    }
    LMK.put(matCivicAlu, new THREE.BoxGeometry(5.6, 0.42, 15.0).translate(-672.5, 4.4, -1030.0), fid);
  });
  /* Kemenhub South Wing (w656103596 — Verified sat_south_komdigi_bsg.png: light-grey roof + tilted blue solar PV rack array + 3 circular cooling towers!) */
  addDet('w656103596', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 21.0;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], -0.18, 2.4), fid);
    LMK.put(matDarkGlass, ext([scaleR(ring, 0.980)], 2.4, H - 1.2), fid);
    for (let y = 2.4; y < H - 1.2; y += 3.35) LMK.put(matCivicWhite, ext([scaleR(ring, 1.003)], y, y + 1.48), fid);
    LMK.put(matRoofConcrete, ext([ring], H - 0.35, H + 0.06), fid);
    LMK.put(matCivicWhite,   hollowParapet(ring, H - 0.30, H + 1.15, 0.10, 0.95), fid);
    for (let rz = -1004.0; rz <= -990.0; rz += 3.5) {
      LMK.put(matCivicNavy, new THREE.BoxGeometry(36.0, 0.14, 2.4).rotateX(0.22).translate(-644.0, H + 0.42, rz), fid);
    }
    for (const tz of [-1004.5, -997.5, -990.5]) {
      LMK.put(matCivicWhite, cyl(-676.0, tz, H + 0.05, 3.2, 2.45, 2.55, 14), fid);
      LMK.put(matCivicSlate, cyl(-676.0, tz, H + 3.22, 0.35, 1.85, 1.85, 14), fid);
    }
    LMK.put(stoneLM, new THREE.BoxGeometry(82.0, 0.295, 16.0).translate(-646.0, -0.002, -979.0), fid);
  });

  /* 2D) GEDUNG II MAHKAMAH KONSTITUSI: podium + tower (OSM still calls the tower Kementerian Desa), then RRI */
  const rriMats = {
    matCivicWhite, matCivicIron, matCivicAlu, matCivicSlate, matDarkGlass, matRoofConcrete, matCivicBrick, matCivicGrass,
    matAsphDark, matCivicRed, matCivicNavy, matCivicSand, matCarSilver, matCarBlack, putParkedCar,
  };
  addDet('w496843542', ({ fid, ring }) => buildMk2Podium(ctx, rriMats, { fid, ring }));
  addDet('w121716538', ({ fid, o }) => buildMk2Tower(ctx, rriMats, { fid, o }));
  /* RRI Pusat east wing and its forecourt: geometry in rri-complex.js, numbers in rri-site-plan.js */
  addDet('w122152287', ({ fid, ring }) => buildRriWing(ctx, rriMats, { fid, ring }));
  /* RRI Studio & Auditorium (w122152251, 1:1 Apr 2025 sv_am20_rri_pmk.png & gmaps3d_sw_look_ne.png!):
     Light-beige acoustic blind-facade studio block, light-grey mechanical roof with rooftop dome of Masjid Ar-Rahman & GIANT red-white lattice tower! */
  addDet('w122152251', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 32.0;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.004)], -0.18, 2.8), fid);
    LMK.put(matCivicSand,  ext([ring], 2.8, H - 1.2), fid);
    for (let y = 6.2; y < H - 2.0; y += 4.2) LMK.put(matCivicWhite, ext([scaleR(ring, 1.008)], y, y + 0.48), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      LMK.put(matDarkGlass, box(e.fr, e.l * 0.5, -0.16 * outS, 3.0, 2.2, H - 4.8, 0.32), fid);
    }
    LMK.put(matRoofConcrete, ext([ring], H - 0.35, H + 0.08), fid);
    LMK.put(matCivicSand,    hollowParapet(ring, H - 0.30, H + 1.15, 0.12, 0.95), fid);
    buildRriNorthRoof(ctx, rriMats, fid, H);
    /* Iconic towering red-and-white RRI lattice broadcast tower rising prominently above the studio roof (sv_am20_rri_pmk.png!) */
    for (let seg = 0; seg < 6; seg++) {
      const y0 = H + 0.2 + seg * 5.4, r0 = 2.8 - seg * 0.36;
      const mT = seg % 2 === 0 ? matCivicRed : matCivicWhite;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        LMK.put(mT, cyl(cx - 4 + sx * r0, cz - 2 + sz * r0, y0, 5.5, 0.15, 0.13, 5), fid);
      }
      LMK.put(mT, new THREE.BoxGeometry(r0 * 2.1, 0.16, r0 * 2.1).translate(cx - 4, y0 + 5.3, cz - 2), fid);
    }
    LMK.put(matCivicRed, cyl(cx - 4, cz - 2, H + 32.6, 10.5, 0.16, 0.05, 6), fid);
  });
  /* GEDUNG BARU RRI PUSAT 15 LANTAI (w493617141 — 1:1 sv_mmb_karsa_karya.png & sv_kemendes_mk_kemenhub.png!):
     Stunning SLEEK ALL-BLUE-MIRROR CURTAIN-WALL GLASS TOWER with thin metallic horizontal spandrel bands,
     SIGNATURE SLOPED MONOPITCH ANGLED CROWN ROOF, & VERTICAL SILVER-WHITE ELEVATOR SERVICE CORE ON NORTH SIDE! */
  addDet('w493617141', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 56.0;
    const gRing = (safeInset && safeInset(ring, 0.22)) || scaleR(ring, 0.99);
    LMK.put(matAndesite,    ext([scaleR(ring, 1.005)], -0.18, 3.6), fid);
    /* Pure mirror-blue all-glass shaft (ZERO chunky white columns!) */
    LMK.put(matCobaltGlass, ext([gRing], 3.6, H - 0.4), fid);
    /* Thin crisp horizontal silver-aluminum floor spandrel ribbons */
    for (let y = 3.6; y < H - 0.6; y += 3.55) {
      LMK.put(matCivicAlu, ext([scaleR(ring, 1.006)], y, y + 0.56), fid);
    }
    /* Signature SLOPED MONOPITCH ANGLED GLASS-AND-STEEL ROOF CROWN (sv_mmb_karsa_karya.png right of MK dome!) */
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5, uS = o.u1 - o.u0, vS = o.v1 - o.v0;
    const fSl = frame(...o.P(uM, vM), o.a);
    LMK.put(matCivicAlu,    new THREE.BoxGeometry(uS + 0.8, 1.25, vS + 0.8).rotateX(-0.16).rotateY(fSl.ry).translate(cx, H + 2.2, cz), fid);
    LMK.put(matCobaltGlass, new THREE.BoxGeometry(uS - 0.6, 3.2, vS - 0.6).rotateX(-0.16).rotateY(fSl.ry).translate(cx, H + 0.2, cz), fid);
    /* Distinctive vertical silver-white concrete service core flanking north-west edge (sv_kemendes_mk_kemenhub.png!) */
    LMK.put(matCivicWhite,  box(o, uM - uS * 0.44, vM - vS * 0.28, 0, 5.2, H + 3.2, 7.6), fid);
    LMK.put(matCivicAlu,    cyl(cx + 4, cz + 2, H + 3.5, 11.0, 0.16, 0.05, 6), fid);
  });
  /* CHARCOAL-STONE COLONIAL HERITAGE MANSION NORTH OF KEMENKO PMK (w493617088, w493617060, w493617125 — 1:1 Apr 2025 sv_mmb_pmk_front.png!):
     Gothic-colonial charcoal-grey ashlar stone facade, octagonal crenellated turret bay, arched iron windows, dark slate roof & ornate wrought-iron gate! */
  for (const [hId, hH, hasTurret] of [['w493617088', 10.5, true], ['w493617060', 10.0, true], ['w493617125', 9.0, false]]) {
    addDet(hId, ({ fid, ring, o, cx, cz, scaleR }) => {
      const matAshlar = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x52575e, roughness: 0.72, metalness: 0.06 }), 'herAshlar', { scale: 0.36, wetK: 0.24 });
      const gRing = (safeInset && safeInset(ring, 0.48)) || scaleR(ring, 0.97);
      LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.18, 1.2), fid);
      LMK.put(matDarkGlass, ext([gRing], 1.2, hH - 1.2), fid);
      LMK.put(matAshlar,    ext([ring], 1.2, 2.2), fid);
      LMK.put(matAshlar,    ext([ring], hH - 1.6, hH), fid);
      for (const e of edges(ring, 5)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.6; s < e.l - 1.2; s += 3.2) LMK.put(matAshlar, box(e.fr, s, -0.24 * outS, 1.2, 0.72, hH - 2.4, 0.46), fid);
      }
      LMK.put(matCivicSlate, polyLimasan(ring, hH - 0.05, 3.6, 0.52, 4.0, 4), fid);
      if (hasTurret) {
        /* Signature octagonal ashlar stone bay tower with crenellated parapet & stone entrance portico (sv_mmb_pmk_front.png!) */
        LMK.put(matAshlar,    cyl(cx + 5.5, cz, -0.14, hH + 2.4, 4.4, 4.6, 8), fid);
        LMK.put(matDarkGlass, cyl(cx + 5.5, cz, 2.2,   hH - 3.6, 4.1, 4.1, 8), fid);
        LMK.put(matCivicSlate,cyl(cx + 5.5, cz, hH + 2.2, 0.55, 4.7, 4.7, 8), fid);
        LMK.put(matAndesite,  box(frame(cx + 9.2, cz, 0), 0, 0, 4.2, 4.6, 0.65, 6.4), fid);
        for (const dz of [-2.4, 2.4]) LMK.put(matAshlar, box(frame(cx + 10.8, cz + dz, 0), 0, 0, 0.14, 0.65, 4.1, 0.65), fid);
      }
    });
  }

  /* 2E) KEMENKO PMK RI (w493617133 + w656103603 — 1:1 Apr 2025 SV & Sat 2026!)
         2-story colonial heritage pavilion + 14-story cream-white vertical-fin tower crowned with AUTHENTIC terracotta-brown pitched hip roof! */
  addDet('w493617133', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 52.5;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.004)], -0.18, 2.8), fid);
    LMK.put(matDarkGlass,  ext([scaleR(ring, 0.980)], 2.8, H - 3.6), fid);
    for (let y = 2.8; y < H - 3.6; y += 3.55) LMK.put(matCivicWhite, ext([scaleR(ring, 1.003)], y, y + 1.65), fid);
    for (const e of edges(ring, 8)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.8; s < e.l - 1.2; s += 3.8) LMK.put(matCivicWhite, box(e.fr, s, -0.26 * outS, 2.8, 0.85, H - 6.0, 0.54), fid);
    }
    /* Signature terracotta-brown pitched hipped crown roof matching sat_north_mk_kemenhub.png (NOT flat dark box!) */
    LMK.put(matCivicWhite, ext([scaleR(ring, 1.016)], H - 3.6, H), fid);
    LMK.put(tileM,         polyLimasan(ring, H - 0.05, 6.2, 0.65, 5.5, 4), fid);
    const eEast = pickFacingEdge(ring, cx, cz, 1, 0, 10);
    if (eEast) {
      /* 2-story colonial heritage front pavilion with terracotta hipped roof + paved stone forecourt + flagpole + fence */
      const fC = frame(eEast.mx + eEast.ox * 7.2, eEast.mz + eEast.oz * 7.2, Math.atan2(-eEast.ox, eEast.oz));
      LMK.put(stoneLM,       box(frame(-554.0, cz, 0), 0, 0, -0.18, 22.0, 0.30, 56.0), fid);
      LMK.put(matCivicWhite, box(fC, 0, 0, -0.18, 28.0, 6.8, 10.5), fid);
      LMK.put(matDarkGlass,  box(fC, 0, 5.28, 1.8, 24.0, 3.2, 0.18), fid);
      LMK.put(tileM,         ctx.LK.hip(fC, -14.8, 14.8, -6.0, 6.0, 6.6, 10.6), fid);
      /* Ceremonial flagpole & 3D gold KEMENKO PMK crown + dark granite monolith + wrought-iron fence */
      LMK.put(monasMarble,   cyl(-551.0, cz - 16.0, 0.14, 0.45, 1.15, 1.30, 8), fid);
      LMK.put(matCivicAlu,   cyl(-551.0, cz - 16.0, 0.55, 14.0, 0.09, 0.05, 8), fid);
      put3DText(LMK, goldM, 'KEMENKO PMK', eEast.mx + eEast.ox * 0.78, H - 2.4, eEast.mz + eEast.oz * 0.78, eEast.ox, eEast.oz, 1.4, 0.26, fid, 0.14, 0.10);
      LMK.put(matCivicIron, box(frame(-546.2, cz, 0), 0, 0, -0.18, 1.05, 2.55, 11.2), fid);
      put3DText(LMK, goldM, 'KEMENKO PMK RI', -545.6, 1.28, cz, 1, 0, 0.48, 0.10, fid, 0.08, 0.06);
      for (let fz = cz - 24; fz <= cz + 24; fz += 6.0) {
        if (Math.abs(fz - cz) < 6.5 || Math.abs(fz - (cz - 18)) < 4.5) continue;
        LMK.put(matCivicWhite, box(frame(-546.2, fz, 0), 0, 0, -0.16, 0.65, 2.65, 0.65), fid);
        LMK.put(matCivicIron,  box(frame(-546.2, fz + 3.0, 0), 0, 0, 0.55, 0.08, 1.75, 5.4), fid);
      }
    }
  });
  /* Kemenko PMK West Wing (w656103603, 1:1 Apr 2025 sv_am20_rri_pmk.png!):
     True 10F (~38 m, NOT 52.5 m giant waffle slab!) warm-cream precast stone wings framing a recessed teal-glass central curtain-wall bay! */
  addDet('w656103603', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 38.0;
    const matTealAtrium = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2a6d7e, roughness: 0.06, metalness: 0.16, ...w1PO }), 'pmkTealGls', { floorH: 3.6, bayW: 2.0, envBoost: 1.95, nightLit: 1.25 });
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], -0.18, 2.8), fid);
    LMK.put(matDarkGlass, ext([scaleR(ring, 0.978)], 2.8, H - 2.0), fid);
    for (let y = 2.8; y < H - 2.0; y += 3.5) LMK.put(matCivicSand, ext([scaleR(ring, 1.003)], y, y + 2.05), fid);
    /* Central recessed cyan-teal curtain-wall atrium bay facing Jl. Abdul Muis (exact match to sv_am20_rri_pmk.png!) */
    const eW = pickFacingEdge(ring, cx, cz, -1, 0, 14);
    if (eW) {
      LMK.put(matTealAtrium, box(eW.fr, eW.l * 0.5, -0.22, 3.0, Math.min(22.0, eW.l * 0.34), H - 5.2, 0.52), fid);
      for (let y = 6.2; y < H - 3.0; y += 3.5) {
        LMK.put(matCivicAlu, box(eW.fr, eW.l * 0.5, -0.34, y, Math.min(22.0, eW.l * 0.34), 0.24, 0.30), fid);
      }
    }
    LMK.put(matCivicWhite, ext([scaleR(ring, 1.012)], H - 2.0, H), fid);
    finishFifthFacade(ring, o, H, matCivicSand, fid, { parH: 1.15, capMat: matCivicSlate, mepH: 2.4 });
  });
  /* Grha Tirta Medical Centre (w496643325, Jl. Abdul Muis — Verified gmaps3d_sw_look_ne.png!):
     4F white/emerald healthcare parcel with BRIGHT CONCRETE ROOF + translucent atrium skylight + 4 white chillers + striped patient parking! */
  addDet('w496643325', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 16.0;
    const gRing = (safeInset && safeInset(ring, 0.48)) || scaleR(ring, 0.976);
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], -0.18, 1.8), fid);
    LMK.put(matBlueGlass, ext([gRing], 1.8, H - 1.4), fid);
    for (let y = 1.8; y < H - 1.4; y += 3.45) LMK.put(matCivicWhite, ext([scaleR(ring, 1.005)], y, y + 1.35), fid);
    LMK.put(matBikeGreen, ext([scaleR(ring, 1.012)], H - 1.15, H - 0.55), fid);
    /* Bright architectural concrete fifth facade with translucent medical skylight + 4 white chiller drums + solar rack (ZERO black box!) */
    LMK.put(matRoofConcrete, ext([ring], H - 0.35, H + 0.08), fid);
    LMK.put(matCivicWhite,   hollowParapet(ring, H - 0.30, H + 1.05, 0.10, 0.88), fid);
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matBlueGlass,  box(o, uM + 4.0, vM, H + 0.12, 9.5, 1.35, 6.2), fid);
    LMK.put(matCivicWhite, box(o, uM + 4.0, vM, H + 1.45, 9.8, 0.18, 6.5), fid);
    for (const du of [-9.5, -5.5]) for (const dv of [-3.0, 3.0]) LMK.put(matCivicWhite, cyl(...o.P(uM + du, vM + dv), H + 0.10, 1.8, 1.25, 1.30, 10), fid);
    const eE = pickFacingEdge(ring, cx, cz, 1, 0, 10);
    if (eE) {
      put3DText(LMK, matBikeGreen, 'GRHA TIRTA MEDICAL', eE.mx + eE.ox * 0.85, H - 0.85, eE.mz + eE.oz * 0.85, eE.ox, eE.oz, 0.72, 0.16, fid, 0.10, 0.08);
      const fG = frame(eE.mx + eE.ox * 3.6, eE.mz + eE.oz * 3.6, Math.atan2(-eE.ox, eE.oz));
      LMK.put(monasPlazaMat, box(fG, 0, 1.8, -0.15, Math.min(34.0, eE.l * 0.88), 0.295, 10.5), fid);
      LMK.put(matCivicWhite, box(fG, 0, -1.6, 4.15, 13.5, 0.42, 4.4), fid);
      LMK.put(matBikeGreen,  box(fG, 0,  0.6, 4.15, 13.5, 0.34, 0.18), fid);
      for (const du of [-5.8, 0, 5.8]) LMK.put(matCivicAlu, cyl(...fG.P(du, 0.4), 0.14, 4.05, 0.16, 0.14, 6), fid);
      for (let ci = 0; ci < 4; ci++) {
        LMK.put(matCivicWhite, box(fG, -11.5 + ci * 6.0, 3.8, 0.15, 0.12, 0.02, 4.4), fid);
        const [vx, vz] = fG.P(-9.0 + ci * 6.0, 3.8);
        if (!ctx.roadNear?.(vx, vz, -1, 2.2) && !ctx.inBld?.(vx, vz, 1.6)) {
          putParkedCar(vx, vz, fG.a + Math.PI * 0.5, ci % 2 === 0 ? matCivicWhite : matCarSilver, 0.16, false);
        }
      }
      for (let du = -14; du <= 14; du += 5.6) {
        if (Math.abs(du) < 4.5) continue;
        LMK.put(matCivicWhite, box(fG, du, 6.8, -0.14, 0.52, 2.35, 0.52), fid);
        LMK.put(matCivicIron,  box(fG, du + 2.8, 6.8, 0.48, 5.0, 1.60, 0.08), fid);
      }
    }
  });
  /* West Jl. Abdul Muis Corner (Karya Minang Jaya w493617059) & Mid-Block Heritage Commercial Offices (w432055920, w431945287) */
  for (const [bId, bH] of [['w493617059', 9.5], ['w432055920', 10.0], ['w431945287', 11.0]]) {
    addDet(bId, ({ fid, ring, o, cx, cz, scaleR }) => {
      const gRing = (safeInset && safeInset(ring, 0.48)) || scaleR(ring, 0.976);
      LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], -0.18, 1.0), fid);
      LMK.put(matDarkGlass, ext([gRing], 1.0, bH - 1.0), fid);
      for (let y = 1.0; y < bH - 1.0; y += 3.4) LMK.put(matCivicSand, ext([scaleR(ring, 1.004)], y, y + 1.45), fid);
      for (const e of edges(ring, 6)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.2; s < e.l - 1.8; s += 4.6) LMK.put(matCivicWhite, box(e.fr, s, -0.22 * outS, 1.0, 0.56, bH - 2.0, 0.42), fid);
      }
      LMK.put(matCivicWhite, ext([scaleR(ring, 1.016)], bH - 1.0, bH), fid);
      LMK.put(tileM, polyLimasan(ring, bH - 0.05, 3.6, 0.54, 4.2, 4), fid);
      const eE = pickFacingEdge(ring, cx, cz, 1, 0, 8);
      if (eE && bId === 'w493617059') {
        const fA = frame(eE.mx + eE.ox * 2.8, eE.mz + eE.oz * 2.8, Math.atan2(-eE.ox, eE.oz));
        LMK.put(stoneLM,       box(fA, 0, 1.4, -0.15, Math.min(26.0, eE.l * 0.85), 0.295, 7.6), fid);
        LMK.put(matCivicWhite, box(fA, 0, -1.2, 3.65, 10.5, 0.34, 3.4), fid);
      }
    });
  }
  /* Jl. Abdul Muis No. 28 (w496843541 Go-Jek Sahabat) — 2F Dark Granite & Glass + Bright Concrete Roof w/ Skylight & AC Bank (ZERO black roof!) */
  addDet('w496843541', ({ fid, ring, o, cx, cz, scaleR }) => {
    const bH = 9.5;
    const gRing = (safeInset && safeInset(ring, 0.48)) || scaleR(ring, 0.976);
    LMK.put(matAndesite,     ext([scaleR(ring, 1.006)], -0.18, 4.2), fid);
    LMK.put(matBlueGlass,    ext([gRing], 4.2, bH - 1.1), fid);
    LMK.put(matCivicSlate,   ext([scaleR(ring, 1.008)], bH - 1.1, bH), fid);
    LMK.put(matRoofConcrete, ext([ring], bH - 0.30, bH + 0.08), fid);
    LMK.put(matCivicWhite,   hollowParapet(ring, bH - 0.25, bH + 0.95, 0.10, 0.78), fid);
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matBlueGlass,  box(o, uM + 2.0, vM, bH + 0.10, 7.5, 1.05, 4.8), fid);
    for (const dv of [-3.2, 0, 3.2]) LMK.put(matCivicWhite, box(o, uM - 5.5, vM + dv, bH + 0.10, 2.2, 1.35, 1.6), fid);
    const eE = pickFacingEdge(ring, cx, cz, 1, 0, 8);
    if (eE) {
      const fA = frame(eE.mx + eE.ox * 3.4, eE.mz + eE.oz * 3.4, Math.atan2(-eE.ox, eE.oz));
      LMK.put(stoneLM,       box(fA, 0, 1.6, -0.15, Math.min(26.0, eE.l * 0.88), 0.295, 9.2), fid);
      LMK.put(matBikeGreen,  box(fA, 0, -2.0, 3.85, 9.6, 0.36, 3.6), fid);
      for (let du = -11; du <= 11; du += 5.5) {
        if (Math.abs(du) < 3.5) continue;
        LMK.put(matCivicWhite, box(fA, du, 5.8, -0.14, 0.48, 2.25, 0.48), fid);
        LMK.put(matCivicIron,  box(fA, du + 2.75, 5.8, 0.46, 4.9, 1.55, 0.08), fid);
      }
      for (let ci = 0; ci < 3; ci++) {
        LMK.put(matCivicWhite, box(fA, -8.2 + ci * 5.5, 2.6, 0.15, 0.12, 0.02, 4.4), fid);
        const [vx, vz] = fA.P(-5.5 + ci * 5.5, 2.6);
        if (!ctx.roadNear?.(vx, vz, -1, 2.0) && !ctx.inBld?.(vx, vz, 1.4)) putParkedCar(vx, vz, fA.a + Math.PI * 0.5, ci === 1 ? matCarSilver : matCarBlack, 0.16, false);
      }
    }
  });
  /* Kantor Pusat Fajar Paper · Jl. Abdul Muis No. 30 (w431918191 — 1:1 gmaps3d_sw_look_ne.png & sv_am_west_380_496.png!):
     Dark charcoal granite ground podium + dark reflective glass + BRIGHT CREAM-LIGHT PITCHED HIP ROOF + 3D FAJAR PAPER + flagpole! */
  addDet('w431918191', ({ fid, ring, o, cx, cz, scaleR }) => {
    const bH = 11.2;
    const gRing = (safeInset && safeInset(ring, 0.48)) || scaleR(ring, 0.976);
    LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], -0.18, 4.5), fid);
    LMK.put(matBlueGlass, ext([gRing], 4.5, bH - 1.1), fid);
    for (let y = 4.5; y < bH - 1.1; y += 3.4) LMK.put(matCivicSlate, ext([scaleR(ring, 1.005)], y, y + 1.15), fid);
    LMK.put(matCivicWhite, ext([scaleR(ring, 1.016)], bH - 1.1, bH), fid);
    /* Authentic bright cream-white pitched hip roof matching gmaps3d_sw_look_ne.png! */
    LMK.put(matCivicWhite, polyLimasan(ring, bH - 0.05, 3.8, 0.52, 4.4, 4), fid);
    const eE = pickFacingEdge(ring, cx, cz, 1, 0, 8);
    if (eE) {
      put3DText(LMK, goldM, 'FAJAR PAPER', eE.mx + eE.ox * 0.82, bH - 0.65, eE.mz + eE.oz * 0.82, eE.ox, eE.oz, 0.68, 0.14, fid, 0.10, 0.06);
      const fA = frame(eE.mx + eE.ox * 3.4, eE.mz + eE.oz * 3.4, Math.atan2(-eE.ox, eE.oz));
      LMK.put(stoneLM,       box(fA, 0, 1.6, -0.15, Math.min(26.0, eE.l * 0.88), 0.295, 9.2), fid);
      LMK.put(matCivicAlu,   box(fA, 0, -2.0, 4.15, 10.5, 0.36, 4.0), fid);
      LMK.put(matCivicAlu,   cyl(...fA.P(-9.5, 3.8), 0.14, 9.0, 0.07, 0.04, 6), fid);
      for (let du = -11; du <= 11; du += 5.5) {
        if (Math.abs(du) < 3.5) continue;
        LMK.put(matCivicWhite, box(fA, du, 5.8, -0.14, 0.48, 2.25, 0.48), fid);
        LMK.put(matCivicIron,  box(fA, du + 2.75, 5.8, 0.46, 4.9, 1.55, 0.08), fid);
      }
      for (let ci = 0; ci < 3; ci++) {
        LMK.put(matCivicWhite, box(fA, -8.2 + ci * 5.5, 2.6, 0.15, 0.12, 0.02, 4.4), fid);
        const [vx, vz] = fA.P(-5.5 + ci * 5.5, 2.6);
        if (!ctx.roadNear?.(vx, vz, -1, 2.0) && !ctx.inBld?.(vx, vz, 1.4)) putParkedCar(vx, vz, fA.a + Math.PI * 0.5, ci === 0 ? matCarBlack : matCarSilver, 0.16, false);
      }
    }
  });
  /* Jl. Abdul Muis No. 32 (w380212251 — 1:1 Apr 2025 sv_am_west_380_496.png left!):
     Pure-white cantilevered 2F modernist slabs + recessed dark-violet showroom glazing + light-concrete pergola terrace roof + striped parking! */
  addDet('w380212251', ({ fid, ring, o, cx, cz, scaleR }) => {
    const bH = 9.2;
    const gRing = (safeInset && safeInset(ring, 0.48)) || scaleR(ring, 0.976);
    LMK.put(matAndesite,     ext([scaleR(ring, 1.005)], -0.18, 0.8), fid);
    LMK.put(matDarkGlass,    ext([gRing], 0.8, bH - 1.0), fid);
    LMK.put(matCivicWhite,   ext([scaleR(ring, 1.024)], 4.0, 5.35), fid);
    LMK.put(matCivicWhite,   ext([scaleR(ring, 1.028)], bH - 1.1, bH), fid);
    LMK.put(matRoofConcrete, ext([ring], bH - 0.30, bH + 0.08), fid);
    LMK.put(matCivicWhite,   hollowParapet(ring, bH - 0.25, bH + 0.95, 0.10, 0.82), fid);
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    /* Architectural timber-and-steel rooftop shade pergola + planters (ZERO black cube!) */
    LMK.put(woodLM,       box(o, uM, vM, bH + 2.6, 10.5, 0.22, 6.8), fid);
    for (const du of [-4.6, 4.6]) for (const dv of [-2.8, 2.8]) LMK.put(matCivicIron, cyl(...o.P(uM + du, vM + dv), bH + 0.10, 2.52, 0.12, 0.12, 6), fid);
    LMK.put(matCivicGrass, box(o, uM - 9.5, vM, bH + 0.12, 5.5, 0.32, 9.0), fid);
    const eE = pickFacingEdge(ring, cx, cz, 1, 0, 8);
    if (eE) {
      const fA = frame(eE.mx + eE.ox * 3.4, eE.mz + eE.oz * 3.4, Math.atan2(-eE.ox, eE.oz));
      LMK.put(monasPlazaMat, box(fA, 0, 1.8, -0.15, Math.min(34.0, eE.l * 0.88), 0.295, 9.6), fid);
      LMK.put(matCivicWhite, box(fA, 0, -2.0, 3.85, 12.5, 0.38, 4.0), fid);
      for (let du = -14; du <= 14; du += 5.6) {
        if (Math.abs(du) < 4.0) continue;
        LMK.put(matCivicWhite, box(fA, du, 6.2, -0.14, 0.48, 2.25, 0.48), fid);
        LMK.put(matCivicIron,  box(fA, du + 2.8, 6.2, 0.46, 5.0, 1.55, 0.08), fid);
      }
      for (let ci = 0; ci < 4; ci++) {
        LMK.put(matCivicWhite, box(fA, -10.5 + ci * 5.2, 2.8, 0.15, 0.12, 0.02, 4.4), fid);
        const [vx, vz] = fA.P(-8.0 + ci * 5.2, 2.8);
        if (!ctx.roadNear?.(vx, vz, -1, 2.0) && !ctx.inBld?.(vx, vz, 1.4)) putParkedCar(vx, vz, fA.a + Math.PI * 0.5, ci % 2 === 0 ? matCarBlack : matCarSilver, 0.16, false);
      }
    }
  });
  /* Kompleks Perkantoran Jl. Abdul Muis No. 34–36 (w496843555 — Verified sat_south_komdigi_bsg.png!):
     Stepped 3F cream-white commercial complex crowned with WARM TERRACOTTA HIPPED ROOF + front striped parking & planter island! */
  addDet('w496843555', ({ fid, ring, o, cx, cz, scaleR }) => {
    const bH = 11.5;
    const gRing = (safeInset && safeInset(ring, 0.48)) || scaleR(ring, 0.976);
    LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], -0.18, 1.2), fid);
    LMK.put(matBlueGlass, ext([gRing], 1.2, bH - 1.1), fid);
    for (let y = 1.2; y < bH - 1.1; y += 3.4) LMK.put(matCivicSand, ext([scaleR(ring, 1.006)], y, y + 1.45), fid);
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.4; s < e.l - 1.8; s += 5.2) LMK.put(matCivicWhite, box(e.fr, s, -0.24 * outS, 1.2, 0.65, bH - 2.3, 0.46), fid);
    }
    LMK.put(matCivicWhite, ext([scaleR(ring, 1.018)], bH - 1.1, bH), fid);
    LMK.put(tileM, polyLimasan(ring, bH - 0.05, 5.2, 0.56, 2.2, 4), fid);
    /* Crisp terracotta-and-white central skylight monitor crowning the hip roof peak */
    LMK.put(matCivicWhite, box(o, (o.u0 + o.u1) * 0.5, (o.v0 + o.v1) * 0.5, bH + 4.9, 14.0, 1.15, 8.5), fid);
    LMK.put(matBlueGlass,  box(o, (o.u0 + o.u1) * 0.5, (o.v0 + o.v1) * 0.5, bH + 5.95, 12.6, 0.32, 7.2), fid);
    const eE = pickFacingEdge(ring, cx, cz, 1, 0, 8);
    if (eE) {
      const fA = frame(eE.mx + eE.ox * 3.4, eE.mz + eE.oz * 3.4, Math.atan2(-eE.ox, eE.oz));
      LMK.put(monasPlazaMat, box(fA, 0, 1.8, -0.15, Math.min(34.0, eE.l * 0.88), 0.295, 9.6), fid);
      LMK.put(matCivicWhite, box(fA, 0, -2.0, 3.95, 13.0, 0.40, 4.2), fid);
      LMK.put(matCivicGrass, box(fA, -12.5, 3.2, 0.14, 5.2, 0.24, 4.8), fid);
      for (let du = -14; du <= 14; du += 5.6) {
        if (Math.abs(du) < 4.0) continue;
        LMK.put(matCivicWhite, box(fA, du, 6.2, -0.14, 0.48, 2.25, 0.48), fid);
        LMK.put(matCivicIron,  box(fA, du + 2.8, 6.2, 0.46, 5.0, 1.55, 0.08), fid);
      }
      for (let ci = 0; ci < 4; ci++) {
        LMK.put(matCivicWhite, box(fA, -6.5 + ci * 5.2, 2.8, 0.15, 0.12, 0.02, 4.4), fid);
        const [vx, vz] = fA.P(-4.0 + ci * 5.2, 2.8);
        if (!ctx.roadNear?.(vx, vz, -1, 2.0) && !ctx.inBld?.(vx, vz, 1.4)) putParkedCar(vx, vz, fA.a + Math.PI * 0.5, ci % 2 === 0 ? matCarSilver : matCarBlack, 0.16, false);
      }
    }
  });
  /* SMK Jakarta Pusat 1 Campus (w155110864, w496811360, w496643329) & Masjid Baitul Ilmi (w496811357) — Verified sat_south_komdigi_bsg.png! */
  for (const [sId, sH, isMain] of [['w155110864', 9.5, false], ['w496811360', 11.0, false], ['w496643329', 8.5, true]]) {
    addDet(sId, ({ fid, ring, o, cx, cz, scaleR }) => {
      const gRing = (safeInset && safeInset(ring, 0.48)) || scaleR(ring, 0.976);
      LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], -0.18, 0.9), fid);
      LMK.put(matDarkGlass, ext([gRing], 0.9, sH - 0.9), fid);
      for (let y = 0.9; y < sH - 0.9; y += 3.3) LMK.put(matCivicSand, ext([scaleR(ring, 1.004)], y, y + 1.35), fid);
      LMK.put(matCivicWhite, ext([scaleR(ring, 1.018)], sH - 0.9, sH), fid);
      LMK.put(tileM, polyLimasan(ring, sH - 0.05, 3.2, 0.55, 3.8, 4), fid);
      if (isMain) {
        /* Upacara school courtyard, Merah Putih flagpole & 3D SMK JAKARTA PUSAT 1 gate header */
        LMK.put(monasPlazaMat, new THREE.BoxGeometry(22.0, 0.295, 16.0).translate(-818.0, -0.002, -912.0), fid);
        LMK.put(monasMarble,   cyl(-818.0, -912.0, 0.14, 0.40, 0.95, 1.10, 8), fid);
        LMK.put(matCivicAlu,   cyl(-818.0, -912.0, 0.52, 11.5, 0.08, 0.045, 6), fid);
        const eE = pickFacingEdge(ring, cx, cz, 1, 0, 8);
        if (eE) put3DText(LMK, matCivicNavy, 'SMK JAKARTA PUSAT 1', eE.mx + eE.ox * 0.72, sH - 0.65, eE.mz + eE.oz * 0.72, eE.ox, eE.oz, 0.58, 0.12, fid, 0.08, 0.06);
      }
    });
  }
  addDet('w496811357', ({ fid, ring, cx, cz, scaleR }) => {
    const H = 6.8;
    const gRing = (safeInset && safeInset(ring, 0.45)) || scaleR(ring, 0.96);
    LMK.put(matAndesite,   ext([scaleR(ring, 1.01)], -0.18, 0.75), fid);
    LMK.put(matBlueGlass,  ext([gRing], 1.2, H - 1.2), fid);
    LMK.put(matCivicWhite, ext([ring], 0.75, 1.35), fid);
    LMK.put(matCivicWhite, ext([ring], H - 1.25, H), fid);
    LMK.put(matBikeGreen,  cyl(cx, cz, H, 1.5, 4.4, 4.6, 8), fid);
    LMK.put(matBikeGreen,  new THREE.SphereGeometry(4.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54).translate(cx, H + 1.45, cz), fid);
    LMK.put(goldM,         cyl(cx, cz, H + 5.5, 1.8, 0.09, 0.03, 6), fid);
  });
  buildModernMinistry('w122152097', 42.0, matBlueGlass, matCivicSand,  { bay: 4.4, spanH: 1.45 });
  buildModernMinistry('w492953263', 63.0, matDarkGlass, matCivicWhite, { bay: 4.6, spanH: 1.50 });

  /* ============================================================================
     PART 3: MONAS INTERIOR PROMENADES, IRTI/LENGGANG & 4-BOULEVARD STREETSCAPE
     ============================================================================ */
  const mC = ctx.state.MONAS ? ctx.state.MONAS.c : [-39.25, -908.0];
  const [mx, mz] = mC;

  /* 3A) MONAS INTERIOR: Real Jl. Tugu Monas cobblestone rounded-square ring road, North Gate Plaza,
         Air Mancur Pesona Monas Amphitheater, Taman Pandang Istana, Exact-Footprint IRTI, & Istiqlal West Plaza */
  {
    /* 1) Border path of the central lawn block: 4 m terracotta paving on a rounded square, half 128.5 m, corner R 30 m
          (Esri z18 imagery; the wide paved Pelataran Merdeka ring outside it comes from monas-park-plan.js). Lanterns stand
          on the ring side of the path; their rhythm is PROPOSED, the imagery cannot resolve poles. */
    const ringPts = [];
    const rHalf = 128.5, rCrn = 30.0, rIn = rHalf - rCrn;
    const addCornerArc = (cxC, czC, a0, a1, nSeg = 14) => {
      for (let i = 0; i <= nSeg; i++) {
        const a = a0 + (a1 - a0) * (i / nSeg);
        ringPts.push([mx + cxC + Math.cos(a) * rCrn, mz + czC + Math.sin(a) * rCrn]);
      }
    };
    addCornerArc( rIn,  rIn, 0, Math.PI * 0.5);
    addCornerArc(-rIn,  rIn, Math.PI * 0.5, Math.PI);
    addCornerArc(-rIn, -rIn, Math.PI, Math.PI * 1.5);
    addCornerArc( rIn, -rIn, Math.PI * 1.5, Math.PI * 2);
    for (let i = 0; i < ringPts.length; i++) {
      const p0 = ringPts[i], p1 = ringPts[(i + 1) % ringPts.length];
      const segL = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (segL < 0.2) continue;
      const midX = (p0[0] + p1[0]) * 0.5, midZ = (p0[1] + p1[1]) * 0.5;
      const fs = frame(midX, midZ, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
      LMK.put(stoneLM, box(fs, 0, 0, 0.02, segL + 0.45, 0.14, 4.0), -1);
      LMK.put(monasMarble, box(fs, 0, -2.08, 0.02, segL + 0.45, 0.22, 0.26), -1);
      LMK.put(monasMarble, box(fs, 0,  2.08, 0.02, segL + 0.45, 0.22, 0.26), -1);
    }
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2 + Math.PI / 28;
      const ca = Math.cos(a), sa = Math.sin(a);
      const sqR = (rHalf + 3.2) / Math.max(Math.abs(ca), Math.abs(sa));
      if (Math.abs(Math.abs(ca) - Math.abs(sa)) < 0.12) continue;
      putParkLantern(mx + ca * sqR, mz + sa * sqR, 0.14, 4.6);
      if (k % 2 === 0) {
        const bx = mx + ca * (sqR + 1.8), bz = mz + sa * (sqR + 1.8);
        const byaw = Math.abs(ca) > Math.abs(sa) ? Math.PI * 0.5 : 0;
        const fb = frame(bx, bz, byaw);
        LMK.put(stoneLM, box(fb, 0, 0, 0.14, 2.2, 0.42, 0.58), -1);
        LMK.put(woodLM,  box(fb, 0, 0, 0.56, 2.28, 0.08, 0.62), -1);
      }
    }

    /* 2) North Axis Ceremonial Promenade connecting Pelataran Utara -> North Reflecting Pool -> North Gate Plaza (-36.5, -1308)! */
    LMK.put(monasPlazaMat, new THREE.BoxGeometry(20.0, 0.30, 148.0).translate(-36.5, -0.02, -1258.0), -1);
    for (let pz = -1324; pz <= -1198; pz += 18.0) {
      for (const sd of [-1, 1]) {
        putParkLantern(-36.5 + sd * 13.5, pz, 0.14, 4.5);
        LMK.put(stoneLM,  new THREE.BoxGeometry(1.8, 0.46, 8.5).translate(-36.5 + sd * 15.6, 0.25, pz), -1);
        LMK.put(matLeafD, new THREE.BoxGeometry(1.3, 0.38, 7.6).translate(-36.5 + sd * 15.6, 0.58, pz), -1);
      }
    }
    /* North Monas Gate Ceremonial Welcome Plaza (links North Diamond Plaza cleanly to Jl. Medan Merdeka Utara — ZERO duplicate horse!) */
    LMK.put(monasMarble, new THREE.BoxGeometry(36.0, 0.36, 22.0).translate(-36.5, -0.02, -1312.0), -1);
    LMK.put(matAndesite, new THREE.BoxGeometry(28.0, 0.06, 14.0).translate(-36.5, 0.17, -1312.0), -1);
    for (const sd of [-1, 1]) {
      LMK.put(monasMarble, new THREE.BoxGeometry(3.2, 4.4, 2.2).translate(-36.5 + sd * 14.5, 2.02, -1321.5), -1);
      LMK.put(goldM,       new THREE.BoxGeometry(3.5, 0.32, 2.5).translate(-36.5 + sd * 14.5, 4.35, -1321.5), -1);
      putParkLantern(-36.5 + sd * 19.0, -1312.0, 0.14, 4.8);
    }

    /* 3) AIR MANCUR PESONA MONAS WEST AMPHITHEATER PLAZA (exact OSM basin w1155592733: x[-401..-321], z[-939..-892], center (-360.5,-915.3)) */
    {
      const fx = -360.5, fz = -915.3;
      /* Wide embedded granite viewing apron encircling all 4 sides of the 80x47m dancing fountain basin */
      LMK.put(monasPlazaMat, new THREE.BoxGeometry(108.0, 0.32, 74.0).translate(fx, -0.03, fz), -1);
      /* Crisp raised cream marble fountain basin coping framing exact basin edge */
      for (const sd of [-1, 1]) {
        LMK.put(monasMarble, new THREE.BoxGeometry(82.8, 0.46, 1.35).translate(fx, 0.22, fz + sd * 24.4), -1);
        LMK.put(monasMarble, new THREE.BoxGeometry(1.35, 0.46, 49.6).translate(fx + sd * 41.2, 0.22, fz), -1);
        /* North & South shaded architectural viewing pergolas + stepped stone planter beds */
        LMK.put(stoneLM,       new THREE.BoxGeometry(46.0, 0.48, 3.6).translate(fx, 0.24, fz + sd * 33.5), -1);
        LMK.put(matLeafD,      new THREE.BoxGeometry(44.2, 0.38, 2.4).translate(fx, 0.56, fz + sd * 33.5), -1);
        LMK.put(matCivicSlate, new THREE.BoxGeometry(28.0, 0.24, 5.2).translate(fx, 3.85, fz + sd * 29.5), -1);
        LMK.put(lbGlow,        new THREE.BoxGeometry(24.0, 0.08, 3.4).translate(fx, 3.70, fz + sd * 29.5), -1);
        for (const px of [-12.0, -4.0, 4.0, 12.0]) {
          LMK.put(monasMarble, cyl(fx + px, fz + sd * 31.4, 0.12, 3.75, 0.18, 0.16, 6), -1);
          LMK.put(woodLM, new THREE.BoxGeometry(2.4, 0.44, 0.62).translate(fx + px, 0.34, fz + sd * 27.6), -1);
        }
      }
      /* 20 warm twin-globe heritage lanterns wrapping the entire Air Mancur Pesona Monas promenade */
      for (let wx = -408; wx <= -312; wx += 19.2) {
        putParkLantern(wx, fz - 35.8, 0.14, 4.6);
        putParkLantern(wx, fz + 35.8, 0.14, 4.6);
      }
      for (let wz = -936; wz <= -894; wz += 21.0) {
        putParkLantern(-412.0, wz, 0.14, 4.6);
        putParkLantern(-309.0, wz, 0.14, 4.6);
      }
      /* Ceremonial Dancing Fountain Nozzle Rings & Illuminated Plumes inside the 80x47m Pesona Monas Basin */
      for (const [ox, rRing, hJet, nNoz] of [[0, 6.2, 5.2, 8], [-22.5, 4.2, 3.6, 6], [22.5, 4.2, 3.6, 6]]) {
        LMK.put(matAndesite, cyl(fx + ox, fz, 0.08, 0.38, 1.45, 1.65, 12), -1);
        LMK.put(lbGlow,      cyl(fx + ox, fz, 0.42, hJet, 0.22, 0.48, 8), -1);
        for (let k = 0; k < nNoz; k++) {
          const a = (k / nNoz) * Math.PI * 2;
          const nxP = fx + ox + Math.cos(a) * rRing, nzP = fz + Math.sin(a) * rRing;
          LMK.put(matAndesite, cyl(nxP, nzP, 0.08, 0.28, 0.42, 0.52, 8), -1);
          LMK.put(lbGlow,      cyl(nxP, nzP, 0.34, hJet * 0.62, 0.14, 0.28, 6), -1);
        }
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        LMK.put(monasMarble, new THREE.BoxGeometry(6.8, 0.56, 6.8).translate(fx + sx * 45.5, 0.28, fz + sz * 29.5), -1);
        LMK.put(matLeafL,    new THREE.BoxGeometry(5.4, 0.44, 5.4).translate(fx + sx * 45.5, 0.66, fz + sz * 29.5), -1);
        LMK.put(matCivicRed, new THREE.BoxGeometry(2.8, 0.34, 2.8).translate(fx + sx * 45.5, 0.94, fz + sz * 29.5), -1);
      }
    }

    /* 4) TAMAN PANDANG ISTANA (exact OSM footprint w1160791201: x[-472..-439.5], z[-1271..-1248], strictly clear of Silang NW carriageways & Monas perimeter fence!) */
    {
      const cx = -456.5, cz = -1259.8;
      /* Exact-footprint sandstone terrace plinth + low granite perimeter coping inside w1160791201 */
      const tpPlinth = (safeInset ? safeInset(TAMAN_PANDANG_RING, 0.45) : insetRing(TAMAN_PANDANG_RING, 0.45)) || TAMAN_PANDANG_RING;
      const tpParapet = (safeInset ? safeInset(TAMAN_PANDANG_RING, 0.40) : insetRing(TAMAN_PANDANG_RING, 0.40)) || TAMAN_PANDANG_RING;
      LMK.put(monasPlazaMat, ext([tpPlinth], -0.15, 0.34), -1);
      LMK.put(monasMarble,   hollowParapet(tpParapet, 0.30, 0.46, 0, 0.42), -1);
      /* Central dark-andesite circular expression court + 2 inlaid pale-granite quote rings */
      LMK.put(matAndesite, cyl(cx, cz, 0.32, 0.08, 5.8, 5.8, 24), -1);
      for (const rr of [4.5, 2.5]) {
        LMK.put(monasMarble, new THREE.RingGeometry(rr - 0.14, rr + 0.14, 32).rotateX(-Math.PI / 2).translate(cx, 0.408, cz), -1);
      }
      /* 3-tier curved exposed-concrete amphitheater steps along south arc facing Istana Merdeka (North -Z) */
      const stepRadii = [6.4, 7.5, 8.6];
      const stepTops  = [0.62, 0.94, 1.26];
      const arcSegs = 7, a0 = 0.28, a1 = 2.86, da = (a1 - a0) / arcSegs;
      for (let tier = 0; tier < 3; tier++) {
        const rad = stepRadii[tier], yTop = stepTops[tier];
        const chordLen = 2 * rad * Math.sin(da * 0.5) + 0.16;
        const stepMat = tier % 2 === 0 ? monasMarble : stoneLM;
        for (let s = 0; s < arcSegs; s++) {
          const ang = a0 + (s + 0.5) * da;
          const sx = cx + Math.cos(ang) * rad, sz = cz + Math.sin(ang) * rad;
          const fStep = frame(sx, sz, ang + Math.PI * 0.5);
          LMK.put(stepMat, box(fStep, 0, 0, 0.30, chordLen, yTop - 0.30, 1.06), -1);
        }
      }
      /* Contemporary red-white sculptural architectural portal frame facing Istana Merdeka (North -Z) */
      const pzPortal = -1266.8;
      LMK.put(matCivicRed,   new THREE.BoxGeometry(0.76, 4.10, 0.76).translate(cx - 4.10, 2.30, pzPortal), -1);
      LMK.put(matCivicWhite, new THREE.BoxGeometry(0.76, 4.10, 0.76).translate(cx + 4.10, 2.30, pzPortal), -1);
      LMK.put(matCivicRed,   new THREE.BoxGeometry(9.20, 0.64, 0.96).translate(cx, 4.22, pzPortal), -1);
      LMK.put(lbGlow,        new THREE.BoxGeometry(7.80, 0.08, 0.44).translate(cx, 3.86, pzPortal), -1);
      put3DText(LMK, matCivicWhite, 'TAMAN PANDANG', cx, 4.22, pzPortal - 0.50, 0, -1, 0.42, 0.12, -1, 0.10, 0.08);
      /* Sculptural exposed-concrete monolith carrying 3D RAGAM INSAN lettering facing NNW */
      const ragYaw = -0.45;
      const fRag = frame(-448.0, -1259.4, ragYaw);
      LMK.put(stoneLM,     box(fRag, 0, 0, 0.30, 4.8, 0.42, 1.30), -1);
      LMK.put(monasMarble, box(fRag, 0, 0, 0.70, 4.4, 1.55, 0.46), -1);
      const [rxT, rzT] = fRag.P(0, -0.26);
      put3DText(LMK, matCivicSlate, 'RAGAM INSAN', rxT, 1.54, rzT, Math.sin(ragYaw), -Math.cos(ragYaw), 0.38, 0.10, -1, 0.10, 0.06);
      /* Compact dark-slate + teak cantilevered west shade pavilion strictly inside w1160791201 */
      const pxPav = -466.0, pzPav = -1256.2;
      LMK.put(woodLM,        new THREE.BoxGeometry(4.6, 0.14, 6.6).translate(pxPav, 0.37, pzPav), -1);
      LMK.put(matCivicSlate, new THREE.BoxGeometry(4.8, 0.22, 6.8).translate(pxPav, 3.35, pzPav), -1);
      LMK.put(lbGlow,        new THREE.BoxGeometry(3.4, 0.06, 5.2).translate(pxPav, 3.21, pzPav), -1);
      for (const ox of [-1.9, 1.9]) for (const oz of [-2.8, 2.8]) {
        LMK.put(spireM, cyl(pxPav + ox, pzPav + oz, 0.34, 2.94, 0.10, 0.09, 6), -1);
      }
      for (const boz of [-1.4, 1.4]) {
        LMK.put(woodLM,       new THREE.BoxGeometry(0.54, 0.08, 2.1).translate(pxPav + 0.85, 0.80, pzPav + boz), -1);
        LMK.put(matCivicIron, new THREE.BoxGeometry(0.48, 0.36, 0.10).translate(pxPav + 0.85, 0.60, pzPav + boz - 0.78), -1);
        LMK.put(matCivicIron, new THREE.BoxGeometry(0.48, 0.36, 0.10).translate(pxPav + 0.85, 0.60, pzPav + boz + 0.78), -1);
      }
      /* Perimeter clipped tropical shrub planters & 6 heritage park lanterns strictly inside w1160791201 */
      for (const [sx, sz, rad] of [
        [-444.2, -1261.2, 1.15], [-446.5, -1266.2, 1.10], [-451.5, -1268.6, 1.05],
        [-462.5, -1267.8, 1.10], [-467.8, -1263.4, 1.15], [-469.6, -1251.4, 1.15],
        [-462.5, -1250.6, 1.10], [-449.5, -1252.2, 1.15], [-443.2, -1256.8, 1.10],
      ]) {
        LMK.put(stoneLM, cyl(sx, sz, 0.32, 0.36, rad, rad * 0.92, 10), -1);
        window.__EXTRA_SHRUBS?.push([sx, 0.56, sz, (sx * 0.3) % 3.14, rad * 0.88, 0.72, rad * 0.88, 0.24, 0.52, 0.16]);
      }
      for (const [lx, lz] of [
        [-463.4, -1265.2], [-449.6, -1266.2], [-443.4, -1259.6],
        [-449.0, -1253.0], [-463.0, -1251.6], [-469.2, -1260.4],
      ]) {
        putParkLantern(lx, lz, 0.32, 4.4);
      }
    }

    /* 5) EXACT-FOOTPRINT LAPANGAN PARKIR IRTI MONAS (OSM w1160194190: x[-211..-113], z[-509..-369], center (-161,-438))
          Eliminates empty grey south tarmac desert & dark night void: landscaped tree-curb islands, tour coaches,
          36 visitor sedans, exit ticket gatehouse + boom barriers, pedestrian canopy to Plaza Selatan & 12 high-mast LED floodlights! */
    {
      LMK.put(matAsphDark, new THREE.BoxGeometry(92.0, 0.32, 132.0).translate(-162.0, -0.02, -438.0), -1);
      /* 3 landscaped concrete curb divider islands with compact shade trees & shrubs */
      for (const iz of [-476.0, -438.0, -400.0]) {
        LMK.put(monasMarble, new THREE.BoxGeometry(74.0, 0.36, 3.2).translate(-162.0, 0.04, iz), -1);
        LMK.put(matCivicGrass, new THREE.BoxGeometry(72.0, 0.40, 2.2).translate(-162.0, 0.06, iz), -1);
        for (let tx = -190; tx <= -134; tx += 18.0) {
          if (ctx.state.EXTRA_TREES) ctx.state.EXTRA_TREES.push([tx, iz, 3, 0.82, 0.95, 2]);
          window.__EXTRA_SHRUBS?.push([tx + 6.0, 0.22, iz, tx * 0.3, 1.35, 1.05, 1.35, 0.22, 0.50, 0.16]);
        }
      }
      /* North section: 9 parked tourist & TransJakarta charter coaches */
      for (let bx = -196; bx <= -128; bx += 8.5) {
        LMK.put(matCivicWhite, new THREE.BoxGeometry(0.16, 0.04, 12.0).translate(bx - 4.2, 0.16, -492.0), -1);
        putParkedCar(bx, -492.0, Math.PI * 0.5, (Math.round(bx) % 2 === 0) ? matCarBlue : matCivicRed, 0.16, true);
      }
      /* Middle & South sections: 3 neat rows x 12 visitor cars/MPVs with bay striping */
      const carMats = [matCarBlack, matCarSilver, matCivicWhite, matCarBlue];
      let ci = 0;
      for (const rz of [-458.0, -419.0, -384.0]) {
        for (let cxP = -196; cxP <= -124; cxP += 6.2) {
          LMK.put(matCivicWhite, new THREE.BoxGeometry(0.14, 0.04, 5.2).translate(cxP - 3.0, 0.16, rz), -1);
          if ((ci % 5) !== 3) {
            putParkedCar(cxP, rz, Math.PI * 0.5, carMats[ci % carMats.length], 0.16, false);
          }
          ci++;
        }
      }
      /* IRTI South Entrance/Exit Ticket Gatehouse & yellow-black boom barriers (facing Jl. Medan Merdeka Selatan) */
      LMK.put(matCivicWhite, new THREE.BoxGeometry(14.5, 0.42, 6.2).translate(-162.0, 3.65, -372.5), -1);
      LMK.put(matCivicSlate, new THREE.BoxGeometry(14.8, 0.20, 6.4).translate(-162.0, 3.92, -372.5), -1);
      LMK.put(lbGlow,        new THREE.BoxGeometry(12.2, 0.08, 4.0).translate(-162.0, 3.40, -372.5), -1);
      for (const gx of [-167.5, -162.0, -156.5]) {
        LMK.put(matCivicWhite, new THREE.BoxGeometry(1.5, 2.8, 2.2).translate(gx, 1.54, -372.5), -1);
        LMK.put(matDarkGlass,  new THREE.BoxGeometry(1.56, 1.1, 2.26).translate(gx, 2.05, -372.5), -1);
      }
      LMK.put(matHazardYel, new THREE.BoxGeometry(3.4, 0.12, 0.12).translate(-164.8, 1.05, -370.5), -1);
      LMK.put(matHazardYel, new THREE.BoxGeometry(3.4, 0.12, 0.12).translate(-159.2, 1.05, -370.5), -1);
      /* Covered pedestrian walkway connecting IRTI East edge directly into Plaza Selatan (-112..-90, -455) */
      LMK.put(monasPlazaMat, new THREE.BoxGeometry(24.0, 0.30, 6.2).translate(-101.0, -0.01, -455.0), -1);
      LMK.put(matCivicSlate, new THREE.BoxGeometry(22.0, 0.22, 4.6).translate(-101.0, 3.45, -455.0), -1);
      LMK.put(lbGlow,        new THREE.BoxGeometry(19.0, 0.08, 2.4).translate(-101.0, 3.30, -455.0), -1);
      for (const px of [-110, -101, -92]) for (const sd of [-1.9, 1.9]) {
        LMK.put(spireM, cyl(px, -455.0 + sd, 0.14, 3.32, 0.12, 0.10, 6), -1);
      }
      /* 12 warm high-mast twin-head LED floodlight poles lighting every bay of IRTI at night! */
      for (const lx of [-198, -162, -126]) for (const lz of [-496, -458, -419, -380]) {
        putBoulevardLamp(lx, lz, 0, true, 8.2);
      }
    }

    /* 6) Air Mancur Masjid Istiqlal (w692558957, exact OSM center (337.2, -1297.7)) is now owned
          exclusively by katedral-istiqlal-hi.js (1:1 Silaban flared chalice, Ø40 m ring in emerald
          reflecting lake, Jl. Al Ikhlas brick promenade, Jl. Perwira fence & shelters, zero overlap!). */
  }

  /* 3B) JL. MEDAN MERDEKA UTARA (exact OSM median z = -1357.5 between north w382743656 [-1371] & south w681332273 [-1343]!) */
  {
    const northMedians = [[-415, -230], [-192, -40], [-18, 108]];
    for (const [x0, x1] of northMedians) {
      const wM = x1 - x0, cxM = (x0 + x1) * 0.5, mzM = -1357.5;
      LMK.put(matCivicGrass, new THREE.BoxGeometry(wM, 0.34, 7.6).translate(cxM, -0.01, mzM), -1);
      for (let kx = x0 + 0.8; kx <= x1 - 0.8; kx += 2.4) {
        const isW = ((Math.round(kx / 2.4)) & 1) === 0;
        LMK.put(isW ? matCivicWhite : matCivicIron, new THREE.BoxGeometry(1.18, 0.28, 0.34).translate(kx, 0.10, mzM - 3.85), -1);
        LMK.put(isW ? matCivicWhite : matCivicIron, new THREE.BoxGeometry(1.18, 0.28, 0.34).translate(kx, 0.10, mzM + 3.85), -1);
      }
      for (let bx = x0 + 6; bx <= x1 - 6; bx += 14.0) {
        LMK.put(matLeafL, new THREE.BoxGeometry(8.5, 0.42, 3.8).translate(bx, 0.34, mzM), -1);
        LMK.put(matCivicSlate, new THREE.BoxGeometry(0.95, 0.08, 0.95).translate(bx + 5.2, 0.16, mzM + 3.1), -1);
        window.__EXTRA_SHRUBS?.push([bx, 0.18, mzM, bx * 0.4, 1.45, 1.15, 1.45, 0.24, 0.52, 0.16]);
      }
      for (let lx = x0 + 8; lx <= x1 - 8; lx += 24.0) {
        putBoulevardLamp(lx, mzM, 0, true, 7.6);
        if (ctx.state.EXTRA_TREES) ctx.state.EXTRA_TREES.push([lx + 11.0, mzM, 3, 0.86, 1.0, 2]);
      }
    }
    /* North sidewalk cleanly split around Jl. Veteran II (x = -36..-22) so ZERO sidewalk clips across the junction! */
    LMK.put(matCivicBrick, new THREE.BoxGeometry(34.0, 0.32, 4.8).translate(-54.0, -0.02, -1380.8), -1);
    LMK.put(matCivicBrick, new THREE.BoxGeometry(132.0, 0.32, 4.8).translate(46.0, -0.02, -1380.8), -1);
    for (let fx = -48; fx <= 106; fx += 6.2) {
      if ((fx > -38 && fx < -18) || (fx > 8 && fx < 26) || (fx > 68 && fx < 88)) continue;
      LMK.put(matCivicWhite, new THREE.BoxGeometry(0.62, 2.75, 0.62).translate(fx, 1.22, -1384.2), -1);
      LMK.put(matCivicWhite, new THREE.BoxGeometry(5.5, 0.80, 0.32).translate(fx + 3.1, 0.24, -1384.2), -1);
      LMK.put(matCivicIron,  new THREE.BoxGeometry(5.5, 1.75, 0.08).translate(fx + 3.1, 1.52, -1384.2), -1);
    }
    for (const [px, pz] of [[5, -1404], [12, -1404], [19, -1404], [32, -1404], [39, -1404], [-82, -1406], [-74, -1406]]) {
      putParkedCar(px, pz, Math.PI * 0.5, (Math.abs(px) % 2 === 0) ? matCarBlack : matCarSilver, 0.16, false);
    }
    /* Wide sandstone Monas-north promenade sidewalk strictly south of south carriageway (-1343) */
    LMK.put(monasPlazaMat, new THREE.BoxGeometry(540.0, 0.30, 5.2).translate(-145.0, -0.02, -1336.5), -1);
    for (let lx = -405; lx <= 120; lx += 28.0) putBoulevardLamp(lx, -1336.5, Math.PI, false, 7.2);
  }

  /* 3C) JL. MEDAN MERDEKA BARAT: Taper-exact terracotta red-brick west sidewalk + planters + Monas sandstone promenade (0.0m road/Taman Pandang overlap!) */
  {
    const xWestBarat = z => -548.5 - (z + 450) * 0.024;
    const inRri = z => z > RRI_Z[0] && z < MK_Z[1]; // rri-complex.js and mk-complex.js pave this stretch up to the real sidewalk
    const xEastBarat = z => -500.0 - (z + 470) * 0.029;
    const segsWest = [[-1300, -912], [-886, -490]]; // cleanly open across Jl. Museum (-912..-886)!
    const segsEast = [[-1246, -912], [-886, -490]]; // terminates cleanly south of Taman Pandang Istana (w1160791201)!
    for (const [z0, z1] of segsWest) {
      const zMid = (z0 + z1) * 0.5, len = z1 - z0;
      const xW0 = xWestBarat(z0), xW1 = xWestBarat(z1), yawW = Math.atan2(z1 - z0, xW1 - xW0);
      LMK.put(matCivicBrick, box(frame((xW0 + xW1) * 0.5 - 2.6, zMid, yawW), 0, 0, -0.18, len, 0.32, 5.4), -1);
      for (let kz = z0 + 2; kz <= z1 - 2; kz += 2.6) {
        if (inRri(kz)) continue;
        const isW = ((Math.round(kz / 2.6)) & 1) === 0;
        LMK.put(isW ? matCivicWhite : matCivicIron, new THREE.BoxGeometry(0.36, 0.28, 1.28).translate(xWestBarat(kz), 0.10, kz), -1);
      }
      for (let pz = z0 + 6; pz <= z1 - 6; pz += 11.5) {
        if (inRri(pz) || Math.abs(pz + 812) < 9 || Math.abs(pz + 718) < 9 || Math.abs(pz + 563) < 8) continue;
        const px = xWestBarat(pz) - 1.2;
        LMK.put(matCivicWhite, cyl(px, pz, 0.12, 0.68, 0.46, 0.34, 8), -1);
        LMK.put(matLeafD,      new THREE.SphereGeometry(0.46, 7, 6).translate(px, 0.96, pz), -1);
      }
      for (let lz = z0 + 10; lz <= z1 - 10; lz += 26.0) {
        putBoulevardLamp(xWestBarat(lz) - 1.1, lz, -Math.PI * 0.5, false, 7.6);
      }
    }
    for (const [z0, z1] of segsEast) {
      const zMid = (z0 + z1) * 0.5, len = z1 - z0;
      const xE0 = xEastBarat(z0), xE1 = xEastBarat(z1), yawE = Math.atan2(z1 - z0, xE1 - xE0);
      LMK.put(monasPlazaMat, box(frame((xE0 + xE1) * 0.5 + 3.0, zMid, yawE), 0, 0, -0.18, len, 0.30, 6.2), -1);
      for (let lz = z0 + 10; lz <= z1 - 10; lz += 26.0) {
        putBoulevardLamp(xEastBarat(lz) + 1.2, lz,  Math.PI * 0.5, false, 7.4);
      }
    }
  }

  /* 3D) JL. MEDAN MERDEKA SELATAN: Exact OSM carriageway slope (zSouth -318..-344, zNorth -350..-370) -> ZERO overlap inside Monas Park! */
  {
    const zSouthEdge = x => -314.0 - (x + 420) * 0.044;
    const zNorthEdge = x => -355.5 - (x + 420) * 0.038;
    const sPts = [[-410, -155], [-135, 175], [195, 345]];
    for (const [x0, x1] of sPts) {
      const xm = (x0 + x1) * 0.5, zS0 = zSouthEdge(x0), zS1 = zSouthEdge(x1);
      const zN0 = zNorthEdge(x0), zN1 = zNorthEdge(x1);
      const lenS = Math.hypot(x1 - x0, zS1 - zS0), yawS = Math.atan2(zS1 - zS0, x1 - x0);
      const lenN = Math.hypot(x1 - x0, zN1 - zN0), yawN = Math.atan2(zN1 - zN0, x1 - x0);
      const fS = frame(xm, (zS0 + zS1) * 0.5, yawS);
      const fN = frame(xm, (zN0 + zN1) * 0.5, yawN);
      LMK.put(monasPlazaMat, box(fS, 0,  2.8, -0.18, lenS, 0.30, 5.2), -1);
      LMK.put(matBikeGreen,  box(fS, 0, -0.9,  0.11, lenS, 0.05, 1.65), -1);
      LMK.put(monasPlazaMat, box(fN, 0, -2.8, -0.18, lenN, 0.30, 5.2), -1);
      for (let kx = x0 + 2; kx <= x1 - 2; kx += 2.6) {
        const isW = ((Math.round(kx / 2.6)) & 1) === 0;
        LMK.put(isW ? matCivicWhite : matCivicIron, new THREE.BoxGeometry(1.28, 0.28, 0.36).translate(kx, 0.10, zSouthEdge(kx)), -1);
      }
      for (let lx = x0 + 10; lx <= x1 - 10; lx += 28.0) {
        const zs = zSouthEdge(lx), zn = zNorthEdge(lx);
        putBoulevardLamp(lx, zs + 1.4, Math.PI, false, 7.5);
        putBoulevardLamp(lx, zn - 1.4, 0, false, 7.2);
        if ((Math.round(lx) % 56) === 0) {
          LMK.put(matCivicNavy, box(frame(lx + 4.5, zs + 2.8, 0), 0, 0, 0.14, 0.72, 2.35, 0.22), -1);
          LMK.put(lbGlow,       box(frame(lx + 4.5, zs + 2.66, 0), 0, 0, 1.55, 0.56, 0.65, 0.05), -1);
          for (const [bo, bm] of [[-0.45, matBikeGreen], [0, matHazardYel], [0.45, matCivicRed]]) {
            LMK.put(bm, box(frame(lx + 7.2 + bo, zs + 3.2, 0), 0, 0, 0.14, 0.36, 0.78, 0.36), -1);
          }
        }
      }
    }
    for (const [px, pz] of [[-132, -294], [-125, -294], [-118, -294], [14, -300], [21, -300]]) {
      putParkedCar(px, pz, Math.PI * 0.5, (Math.abs(px) % 2 === 0) ? matCarBlack : matCarSilver, 0.16, false);
    }
  }

  /* 3E) JL. MEDAN MERDEKA TIMUR (exact diagonal taper [282,-1185] -> [384,-820] -> [468,-530]), STASIUN GAMBIR & KRL UNDERPASSES */
  {
    const xTimur = z => z < -820 ? (384.0 + (-820.0 - z) * (-102.0 / 365.0)) : (384.0 + (z + 820.0) * (84.0 / 290.0));
    /* Stasiun Gambir West Drop-Off & Damri Plaza (-0.18..0.14 m embedded asphalt + canopy lights + Bluebird taxis!) */
    LMK.put(matAsphDark, new THREE.BoxGeometry(34.0, 0.32, 134.0).translate(310.0, -0.02, -775.0), -1);
    LMK.put(monasPlazaMat, new THREE.BoxGeometry(7.8, 0.34, 130.0).translate(328.5, -0.01, -775.0), -1);
    for (let gz = -828; gz <= -722; gz += 12.0) {
      putParkedCar(314.0, gz, 0, (Math.abs(Math.round(gz)) % 24 === 0) ? matCarBlue : matCarSilver, 0.16, false);
      putBoulevardLamp(324.0, gz + 5.0, Math.PI * 0.5, false, 6.8);
    }
    /* Diagonal Jl. Medan Merdeka Timur east sidewalk & PJU lamps following exact OSM carriageway alignment */
    for (let lz = -1175; lz <= -545; lz += 28.0) {
      const tx = xTimur(lz) + 8.5;
      putBoulevardLamp(tx, lz, -Math.PI * 0.5, false, 7.6);
    }
    /* Note: KRL viaduct crossings (Jl. Medan Merdeka Selatan, Utara & Perwira) already render true elevated
       box-girder decks & piers at y = 9 m from rail geometry; disconnected floating 5 m underpass light/hazard
       bars removed permanently so zero orphan bars float over Monas NE grass or TransJakarta lanes. */
  }

  /* 3F) JL. ABDUL MUIS · KALI KRUKUT · JL. TANAH ABANG I · JL. MUSEUM COMPLETE CORRIDOR STREETSCAPE (1:1 Apr 2025 SV & Sat 2026!)
         Eliminates bare brown void behind Ministerial superblock: stone Kali Krukut turap walls, white guardrails, 6 concrete
         ministerial access bridges, iconic 3D KEMENTERIAN PERHUBUNGAN canal-wall monument, Jl. Abdul Muis terracotta sidewalks +
         black-white kanstin curbs + 4 TransJakarta/JakLingko shelters, Jl. Tanah Abang I floral median, Jl. Museum sidewalks &
         90+ lush road/water/building-clear boulevard canopy trees along BOTH Jl. Abdul Muis & Jl. Medan Merdeka Barat! */
  {
    const pushShrub = (x, y, z, yaw, sx, sy, sz, r, g, b) => {
      if (typeof window !== 'undefined' && window.__EXTRA_SHRUBS) {
        window.__EXTRA_SHRUBS.push([x, y, z, yaw, sx, sy, sz, r, g, b]);
      }
    };
    const pushSafeTree = (tx, tz, sp, sc) => {
      if (!ctx.state?.EXTRA_TREES) return;
      if (ctx.roadNear?.(tx, tz, -1, 1.35) || ctx.inBld?.(tx, tz, 1.45)) return;
      ctx.state.EXTRA_TREES.push([tx, tz, sp, sc, 0, 2]);
    };

    /* 1) KALI KRUKUT (OSM w497132105): Clean concrete turap coping, planted green embankment verges, lush water-safe canopy trees
          (ketapang_tier / glodokan / palem / tabebuya -> NEVER culled by Stage-1 4.6m open-water rule!), & blue-railed bridges (sv_am36_komdigi_rear.png!) */
    const krukutPts = [
      [-762.5, -872.5], [-713.5, -972.5], [-670.0, -1073.0], [-629.5, -1191.0], [-625.5, -1269.5],
    ];
    for (let i = 0; i < krukutPts.length - 1; i++) {
      const [x0, z0] = krukutPts[i], [x1, z1] = krukutPts[i + 1];
      const dx = x1 - x0, dz = z1 - z0, segL = Math.hypot(dx, dz);
      if (segL < 4) continue;
      const yaw = Math.atan2(dz, dx);
      const fk = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, yaw);
      /* Clean concrete turap coping + tubular guardrail strictly outside water channel (±7.35 m), skipping road intersections */
      for (const sd of [-1, 1]) {
        LMK.put(matAndesite,   box(fk, 0, sd * 7.35, -1.35, segL + 0.6, 1.68, 0.72), -1);
        LMK.put(monasMarble,   box(fk, 0, sd * 7.35,  0.30, segL + 0.6, 0.14, 0.86), -1);
        LMK.put(matCivicWhite, box(fk, 0, sd * 7.62,  1.05, segL, 0.07, 0.07), -1);
        LMK.put(matCivicWhite, box(fk, 0, sd * 7.62,  0.68, segL, 0.05, 0.05), -1);
        for (let u = -segL * 0.46; u <= segL * 0.46; u += 4.8) {
          LMK.put(matCivicWhite, box(fk, u, sd * 7.62, 0.34, 0.07, 0.78, 0.07), -1);
        }
      }
      /* East-bank lush green embankment planter bed (sv_abdulmuis_mid.png & sv_am36_komdigi_rear.png!) + dense surviving water-safe canopy trees! */
      LMK.put(matCivicGrass, box(fk, 0, 9.2, -0.08, segL, 0.34, 3.0), -1);
      for (let u = -segL * 0.46; u <= segL * 0.46; u += 5.2) {
        const [sx, sz] = fk.P(u, 9.0);
        if (!ctx.roadNear?.(sx, sz, -1, 1.1) && !ctx.inBld?.(sx, sz, 1.1)) {
          pushShrub(sx, 0.24, sz, yaw, 1.55, 0.92, 1.35, 0.22, 0.52, 0.16);
        }
        /* West-bank roadside shrub planter right beside Kali Krukut wall facing Jl. Abdul Muis (sv_am36_komdigi_rear.png!) */
        const [wsx, wsz] = fk.P(u, -8.5);
        if (!ctx.roadNear?.(wsx, wsz, -1, 1.0) && !ctx.inBld?.(wsx, wsz, 1.0)) {
          pushShrub(wsx, 0.20, wsz, yaw, 1.35, 0.78, 1.15, 0.26, 0.54, 0.18);
        }
      }
      const bankSpecies = ['ketapang_tier', 'glodokan', 'ketapang_tier', 'tabebuya', 'palem', 'ketapang_tier'];
      let bIdx = 0;
      for (let u = -segL * 0.46; u <= segL * 0.46; u += 8.5) {
        const [txE, tzE] = fk.P(u, 9.4);
        pushSafeTree(txE, tzE, bankSpecies[bIdx % bankSpecies.length], 1.10);
        const [txW, tzW] = fk.P(u + 4.2, -9.0);
        pushSafeTree(txW, tzW, bankSpecies[(bIdx + 2) % bankSpecies.length], 1.06);
        bIdx++;
      }
    }
    /* Iconic giant 3D navy-and-silver KEMENTERIAN PERHUBUNGAN canal-wall monument facing Jl. Abdul Muis (sv_abdulmuis_mid.png!) */
    { const [bx0, bz0] = [-713.5, -972.5], [bx1, bz1] = [-670.0, -1073.0];
      const bdx = bx1 - bx0, bdz = bz1 - bz0, bL = Math.hypot(bdx, bdz);
      const bYaw = Math.atan2(bdz, bdx);
      const fSign = frame(bx0 + bdx * 0.52, bz0 + bdz * 0.52, bYaw);
      const [sx, sz] = fSign.P(0, 8.25);
      const nxW = -bdz / bL, nzW = bdx / bL;
      LMK.put(monasMarble, box(fSign, 0, 8.15, 0.15, 36.0, 0.95, 0.68), -1);
      put3DText(LMK, matCivicNavy, 'KEMENTERIAN PERHUBUNGAN', sx + nxW * 0.42, 1.32, sz + nzW * 0.42, nxW, nzW, 1.15, 0.22, -1, 0.12, 0.08);
    }
    /* Clean Vehicular Ministerial Access Bridges & Blue-Rail Jl. Museum Bridge spanning Kali Krukut (sv_am36_komdigi_rear.png!) */
    const interpKrukut = zTarget => {
      for (let i = 0; i < krukutPts.length - 1; i++) {
        const [x0, z0] = krukutPts[i], [x1, z1] = krukutPts[i + 1];
        if ((zTarget <= z0 && zTarget >= z1) || (zTarget >= z0 && zTarget <= z1)) {
          const t = (zTarget - z0) / (z1 - z0);
          return { x: x0 + (x1 - x0) * t, z: zTarget, yaw: Math.atan2(z1 - z0, x1 - x0) };
        }
      }
      return null;
    };
    for (const [bz, bW, isBlueRail] of [[-1245.0, 7.6, false], [-1182.0, 7.6, false], [-1115.0, 8.2, false], [-1074.0, 8.0, false], [-1024.0, 8.2, false], [-948.0, 8.0, true], [-900.0, 12.5, true]]) {
      const kHit = interpKrukut(bz);
      if (!kHit) continue;
      const fb = frame(kHit.x, kHit.z, kHit.yaw);
      const railM = isBlueRail ? matCivicNavy : matCivicWhite;
      LMK.put(matAsphDark, box(fb, 0, 0, 0.10, bW, 0.28, 16.0), -1);
      LMK.put(monasMarble, box(fb, -bW * 0.5, 0, 0.08, 0.42, 0.52, 16.0), -1);
      LMK.put(monasMarble, box(fb,  bW * 0.5, 0, 0.08, 0.42, 0.52, 16.0), -1);
      LMK.put(railM,       box(fb, -bW * 0.5, 0, 1.12, 0.12, 0.10, 15.6), -1);
      LMK.put(railM,       box(fb,  bW * 0.5, 0, 1.12, 0.12, 0.10, 15.6), -1);
      LMK.put(railM,       box(fb, -bW * 0.5, 0, 0.72, 0.08, 0.08, 15.6), -1);
      LMK.put(railM,       box(fb,  bW * 0.5, 0, 0.72, 0.08, 0.08, 15.6), -1);
    }

    /* 2) JL. ABDUL MUIS NORTH CURVED TRAFFIC ISLAND (sv_am_pmk_rri.png Apr 2025 1:1!)
          Curved terracotta-paved nose + black-white kanstin + low black-stone planter wall with yellow trim! */
    { const fIsl = frame(-645.5, -1308.0, 0.16);
      LMK.put(matCivicBrick, box(fIsl, 0, 0, -0.12, 5.2, 0.30, 14.5), -1);
      LMK.put(matAndesite,   box(fIsl, 0, 0,  0.18, 2.8, 0.55, 11.0), -1);
      LMK.put(matHazardYel,  box(fIsl, 0, 0,  0.74, 3.0, 0.12, 11.2), -1);
      LMK.put(matCivicGrass, box(fIsl, 0, 0,  0.65, 2.2, 0.22, 10.2), -1);
      pushShrub(-645.5, 0.78, -1308.0, 0.16, 1.8, 0.85, 2.2, 0.24, 0.52, 0.16);
    }

    /* 3) JL. ABDUL MUIS SIDEWALKS, RAISED PINK-GREEN SHRUB PLANTER VERGES, BETAWI BUS SHELTERS & LUSH BOULEVARD CANOPY TUNNEL! */
    const amSegs = [
      [[-651.5, -1322.0], [-641.5, -1255.0]],
      [[-641.5, -1245.0], [-649.5, -1190.0]],
      [[-660.5, -1158.0], [-680.0, -1096.0]],
      [[-687.5, -1077.0], [-711.5, -1016.5]],
      [[-711.5, -1016.5], [-726.5, -983.0]],
      [[-726.5, -983.0],  [-756.0, -922.0]],
      [[-768.0, -898.0],  [-790.5, -857.5]],
    ];
    for (const [[x0, z0], [x1, z1]] of amSegs) {
      const dx = x1 - x0, dz = z1 - z0, segL = Math.hypot(dx, dz);
      if (segL < 8) continue;
      const yaw = Math.atan2(dz, dx);
      const fa = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, yaw);
      /* NOTE: amSegs runs North->South (dz>0), so +v points WEST (onto West sidewalk & planter verge)! */
      LMK.put(matCivicBrick, box(fa, 0, 6.8, -0.15, segL, 0.30, 4.2), -1);
      /* Continuous yellow tactile pedestrian strip along West sidewalk (sv_am36_wisma_bsg.png!) */
      LMK.put(matHazardYel,  box(fa, 0, 7.6,  0.145, segL, 0.02, 0.34), -1);
      /* Raised green/pink-variegated curbside planter verge between road curb and sidewalk (sv_am_west_380_496.png!) */
      LMK.put(matCivicGrass, box(fa, 0, 5.2, -0.06, segL - 2.0, 0.28, 1.5), -1);
      for (let u = -segL * 0.48; u <= segL * 0.48; u += 2.4) {
        const isW = ((Math.round(u / 2.4)) & 1) === 0;
        const km = isW ? matCivicWhite : matCivicIron;
        LMK.put(km, box(fa, u,  4.40, 0.04, 1.18, 0.24, 0.30), -1);
        LMK.put(km, box(fa, u, -4.40, 0.04, 1.18, 0.24, 0.30), -1);
      }
      for (let u = -segL * 0.42; u <= segL * 0.42; u += 22.0) {
        const [lx, lz] = fa.P(u, 5.5);
        if (!ctx.roadNear?.(lx, lz, -1, 0.7) && !ctx.inBld?.(lx, lz, 0.7)) putBoulevardLamp(lx, lz, yaw + Math.PI, false, 7.2);
      }
      const westSpecies = ['ketapang_tier', 'angsana', 'mahoni', 'ketapang_tier', 'tabebuya'];
      let wIdx = 0;
      for (let u = -segL * 0.45; u <= segL * 0.45; u += 8.8) {
        const [tx, tz] = fa.P(u, 6.4);
        pushSafeTree(tx, tz, westSpecies[wIdx % westSpecies.length], 1.10);
        const [sx, sz] = fa.P(u + 3.2, 5.2);
        if (!ctx.roadNear?.(sx, sz, -1, 0.8) && !ctx.inBld?.(sx, sz, 0.8)) {
          /* Pink-green variegated ornamental shrubs matching sv_am_west_380_496.png & sv_am36_wisma_bsg.png! */
          pushShrub(sx, 0.20, sz, yaw, 1.45, 0.68, 1.20, (wIdx % 2 === 0) ? 0.56 : 0.28, 0.48, 0.34);
        }
        wIdx++;
      }
    }
    /* 4 Authentic Terracotta-Orange Betawi-Style Halte Bus Shelters on West sidewalk of Jl. Abdul Muis (1:1 sv_am36_wisma_bsg.png!) */
    for (const [bx, bz, byaw] of [
      [-684.5, -1122.0, 1.24], // Motor City stop
      [-714.5, -1042.0, 1.18], // Kemenhub stop
      [-756.5, -956.0,  1.08], // Komdigi / Wisma BSG stop
      [-789.0, -885.0,  1.06], // SMK Jkt Pusat 1 / Museum stop
    ]) {
      if (ctx.roadNear?.(bx, bz, -1, 1.0) || ctx.inBld?.(bx, bz, 1.2)) continue;
      const fs = frame(bx, bz, byaw);
      LMK.put(stoneLM,       box(fs, 0, 0, -0.12, 6.4, 0.30, 2.3), -1);
      LMK.put(matCivicBrick, box(fs, 0, 0, 2.75, 6.8, 0.32, 2.6), -1);
      LMK.put(tileM,         ctx.LK.hip(fs, -3.5, 3.5, -1.35, 1.35, 2.95, 3.65), -1);
      LMK.put(woodLM,        box(fs, 0, -0.95, 0.45, 5.6, 2.25, 0.14), -1);
      LMK.put(lbGlow,        box(fs, 0, 0, 2.68, 5.0, 0.06, 1.1), -1);
      LMK.put(woodLM,        box(fs, 0, -0.52, 0.56, 4.8, 0.12, 0.50), -1);
      for (const du of [-2.8, 2.8]) LMK.put(matCivicBrick, box(fs, du, -0.85, 0.16, 0.24, 2.62, 0.24), -1);
    }

    /* 4) JL. TANAH ABANG I LANDSCAPED FLORAL MEDIAN + ICONIC TUGU BOLA BUNGA COPPER SCULPTURE & RPPJ GANTRY (1:1 Apr 2025 sv_am20_motorcity.png & sv_am_rri_mk.png!) */
    { const [tx0, tz0] = [-840.0, -1233.0], [tx1, tz1] = [-684.0, -1182.0];
      const tL = Math.hypot(tx1 - tx0, tz1 - tz0), tYaw = Math.atan2(tz1 - tz0, tx1 - tx0);
      const fm = frame((tx0 + tx1) * 0.5, (tz0 + tz1) * 0.5, tYaw);
      LMK.put(matCivicGrass, box(fm, 0, 0, -0.14, tL, 0.34, 3.6), -1);
      for (let u = -tL * 0.48; u <= tL * 0.48; u += 2.4) {
        const km = ((Math.round(u / 2.4)) & 1) === 0 ? matCivicWhite : matCivicIron;
        LMK.put(km, box(fm, u, -1.85, 0.06, 1.18, 0.26, 0.30), -1);
        LMK.put(km, box(fm, u,  1.85, 0.06, 1.18, 0.26, 0.30), -1);
      }
      for (let u = -tL * 0.44; u <= tL * 0.42; u += 5.8) {
        const [sx, sz] = fm.P(u, 0);
        const isYel = (Math.abs(Math.round(u)) % 2 === 0);
        pushShrub(sx, 0.22, sz, tYaw, 2.1, 0.65, 1.85, isYel ? 0.78 : 0.48, isYel ? 0.70 : 0.32, isYel ? 0.16 : 0.30);
      }
      for (let u = -tL * 0.42; u <= tL * 0.36; u += 12.0) {
        const [px, pz] = fm.P(u, 0);
        pushSafeTree(px, pz, 'palem', 1.04);
      }
      /* Iconic Tugu Bola Bunga Sculpture at east prow of Jl. Tanah Abang I median (sv_am20_motorcity.png Apr 2025!):
         Raised concrete plinth + 8 dark-grey curved steel cradle ribs + 3.0 m perforated bronze/copper floral orb! */
      const [gx, gz] = fm.P(tL * 0.46, 0);
      const matCopper = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9c5a2b, roughness: 0.42, metalness: 0.56 }), 'taCopper', { scale: 0.32, wetK: 0.16 });
      LMK.put(stoneLM,       box(frame(gx, gz, tYaw), 0, 0, -0.10, 3.6, 0.72, 2.8), -1);
      LMK.put(matCivicSlate, cyl(gx, gz, 0.60, 2.15, 0.28, 0.34, 8), -1);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const fRib = frame(gx + Math.cos(a) * 0.95, gz + Math.sin(a) * 0.95, a);
        LMK.put(matCivicSlate, box(fRib, 0, 0, 0.60, 0.22, 2.35, 0.24), -1);
        LMK.put(matCivicSlate, box(fRib, 0.38, 0, 2.55, 0.85, 0.24, 0.22), -1);
      }
      LMK.put(matCopper, new THREE.IcosahedronGeometry(1.55, 1).translate(gx, 4.15, gz), -1);
      LMK.put(lbGlow,    new THREE.SphereGeometry(0.95, 10, 8).translate(gx, 4.15, gz), -1);
      /* Green Indonesian RPPJ overhead cantilever directional sign on Jl. Tanah Abang I north sidewalk (sv_am_rri_mk.png!) */
      const [rx, rz] = fm.P(tL * 0.32, -5.8);
      if (!ctx.roadNear?.(rx, rz, -1, 0.6)) {
        const fRppj = frame(rx, rz, tYaw);
        LMK.put(matCivicAlu,  cyl(rx, rz, -0.12, 5.4, 0.14, 0.11, 8), -1);
        LMK.put(matCivicAlu,  box(fRppj, 0, 1.8, 4.85, 0.14, 0.14, 4.0), -1);
        LMK.put(matBikeGreen, box(fRppj, 0, 2.1, 4.15, 0.16, 1.55, 3.4), -1);
      }
    }

    /* 4) JL. MUSEUM CORRIDOR (z = -900, linking Jl. Medan Merdeka Barat <-> Jl. Abdul Muis between Komdigi & Museum Nasional!) */
    { const fMus = frame(-648.0, -899.5, 0);
      LMK.put(matCivicBrick, box(fMus, 0, -7.2, -0.15, 180.0, 0.30, 3.2), -1);
      LMK.put(matCivicBrick, box(fMus, 0,  7.2, -0.15, 180.0, 0.30, 3.2), -1);
      for (let u = -86; u <= 86; u += 2.4) {
        const km = ((Math.round(u / 2.4)) & 1) === 0 ? matCivicWhite : matCivicIron;
        LMK.put(km, box(fMus, u, -5.5, 0.04, 1.18, 0.24, 0.30), -1);
        LMK.put(km, box(fMus, u,  5.5, 0.04, 1.18, 0.24, 0.30), -1);
      }
      /* Komdigi South wrought-iron boundary fence + shade trees along Jl. Museum */
      for (let fx = -732; fx <= -564; fx += 6.0) {
        if (Math.abs(fx + 710) < 6.0) continue; // open at Pintu Belakang Komdigi!
        LMK.put(matCivicWhite, box(frame(fx, -909.2, 0), 0, 0, -0.14, 0.56, 2.55, 0.56), -1);
        LMK.put(matCivicIron,  box(frame(fx + 3.0, -909.2, 0), 0, 0, 0.55, 5.4, 1.70, 0.08), -1);
      }
      for (let lx = -728; lx <= -566; lx += 24.0) {
        putBoulevardLamp(lx, -906.8, 0, false, 7.0);
        pushSafeTree(lx + 10.0, -908.0, 'ketapang_tier', 1.02);
        pushSafeTree(lx + 6.0,  -891.5, 'angsana', 1.04);
      }
    }

    /* 5) JL. MEDAN MERDEKA BARAT & JL. ABDUL MUIS MICRO-PROPS, BOLLARDS, BOOM BARRIERS, DISHUB SIGNS & CANOPY BELT! */
    for (let tz = -1290; tz <= -920; tz += 12.0) {
      const xEdge = -548.5 - (tz + 450) * 0.024 - 4.2;
      pushSafeTree(xEdge, tz, (Math.abs(Math.round(tz)) % 3 === 0) ? 'ketapang_tier' : (Math.abs(Math.round(tz)) % 3 === 1) ? 'angsana' : 'palem', 1.08);
      /* White pedestrian bollards + cream utility feeder cabinets + 3-bin DKI trash stations along Merdeka Barat west sidewalk (sv_mmb_pmk_front.png!) */
      const xBoll = -548.5 - (tz + 450) * 0.024 - 0.65;
      if (!ctx.roadNear?.(xBoll, tz, -1, 0.45)) {
        LMK.put(matCivicWhite, cyl(xBoll, tz, 0.14, 0.88, 0.09, 0.09, 6), -1);
        LMK.put(matCivicIron,  cyl(xBoll, tz, 0.88, 0.08, 0.095, 0.095, 6), -1);
      }
      if ((Math.abs(Math.round(tz)) % 36) === 0) {
        const xBin = xBoll - 2.2;
        if (!ctx.roadNear?.(xBin, tz, -1, 0.6) && !ctx.inBld?.(xBin, tz, 0.8)) {
          /* 3-bin DKI Jakarta sorting trash station (green organic / yellow inorganic / red B3) + Dishub no-parking pole */
          for (const [dzB, mB] of [[-0.45, matBikeGreen], [0, matHazardYel], [0.45, matCivicRed]]) {
            LMK.put(mB, new THREE.BoxGeometry(0.36, 0.78, 0.36).translate(xBin, 0.52, tz + dzB), -1);
          }
          LMK.put(matCivicAlu, cyl(xBoll - 0.4, tz + 3.0, 0.14, 2.85, 0.05, 0.05, 6), -1);
          LMK.put(matCivicRed, cyl(xBoll - 0.4, tz + 3.0, 2.75, 0.06, 0.34, 0.34, 10), -1);
        }
      }
    }
    /* Jl. Abdul Muis micro-props: cream electrical feeder cabinets (sv_am20_rri_pmk.png), 3-bin trash stations, bollards,
       & yellow-black security boom barriers at the east bridge gates into the ministerial compounds! */
    for (const [[x0, z0], [x1, z1]] of amSegs) {
      const dx = x1 - x0, dz = z1 - z0, segL = Math.hypot(dx, dz);
      if (segL < 14) continue;
      const yaw = Math.atan2(dz, dx);
      const fa = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, yaw);
      for (let u = -segL * 0.42; u <= segL * 0.42; u += 18.0) {
        const [cxC, czC] = fa.P(u, 7.9);
        if (!ctx.roadNear?.(cxC, czC, -1, 0.6) && !ctx.inBld?.(cxC, czC, 0.8)) {
          /* Cream steel feeder cabinet + green Jakarta street-name/Dishub sign pole */
          LMK.put(matCivicWhite, box(frame(cxC, czC, yaw), 0, 0, 0.14, 0.75, 1.35, 0.55), -1);
          LMK.put(matCivicSlate, box(frame(cxC, czC, yaw), 0, 0, 1.48, 0.82, 0.12, 0.62), -1);
        }
        const [bxB, bzB] = fa.P(u + 6.0, 4.75);
        if (!ctx.roadNear?.(bxB, bzB, -1, 0.5)) {
          LMK.put(matCivicWhite, cyl(bxB, bzB, 0.14, 0.82, 0.08, 0.08, 6), -1);
        }
      }
    }
    for (const bz of [-1245.0, -1182.0, -1115.0, -1074.0, -1024.0, -948.0]) {
      const kHit = interpKrukut(bz);
      if (!kHit) continue;
      const fb = frame(kHit.x, kHit.z, kHit.yaw);
      /* Security boom-gate pedestal + yellow-black arm on the east (ministry) side of every Kali Krukut bridge */
      LMK.put(matHazardYel,  box(fb, -3.4, 8.6, 0.14, 0.42, 1.05, 0.42), -1);
      LMK.put(matCivicWhite, box(fb, -0.6, 8.6, 0.92, 5.2, 0.10, 0.10), -1);
      LMK.put(matCivicRed,   box(fb, -1.8, 8.6, 0.92, 0.65, 0.11, 0.11), -1);
      LMK.put(matCivicRed,   box(fb,  0.4, 8.6, 0.92, 0.65, 0.11, 0.11), -1);
    }

    /* 6) JL. MEDAN MERDEKA BARAT SOUTH CORRIDOR & 3 POCKET LAWNS COMPACT VEGETATION (z = -760..-405)
          Strictly compact, slim-trunk, ZERO-buttress-root species ONLY (`ketapang_tier`, `glodokan`, `palem`, `tabebuya`, `tabebuya_yel`)
          + multi-layer flowering tropical ornamental shrubs (`__EXTRA_SHRUBS`) — ZERO wide-root `beringin`/`trembesi`! */
    {
      const compactSp = ['ketapang_tier', 'tabebuya', 'glodokan', 'palem', 'tabebuya_yel', 'ketapang_tier'];
      const pushCompactTree = (tx, tz, sp, sc = 0.94) => {
        if (!ctx.state?.EXTRA_TREES) return;
        if (ctx.roadNear?.(tx, tz, -1, 1.45) || ctx.inBld?.(tx, tz, 1.55)) return;
        ctx.state.EXTRA_TREES.push([tx, tz, sp, sc, 0, 2]);
      };
      const pushOrnShrub = (sx, sz, yaw, sxS, syS, szS, r, g, b) => {
        if (ctx.roadNear?.(sx, sz, -1, 0.9) || ctx.inBld?.(sx, sz, 0.9)) return;
        pushShrub(sx, 0.18, sz, yaw, sxS, syS, szS, r, g, b);
      };
      const xMedBarat = z => -523.5 - (z + 440.0) * 0.027;
      const xWestSide = z => -548.5 - (z + 450.0) * 0.024;
      const xEastSide = z => -493.5 - (z + 440.0) * 0.027;

      /* 6A) ENTIRE Jl. Medan Merdeka Barat Central Green Median & East/West Boulevard Verges (z = -1315..-422, skipping JPO -475..-445 & Halte Monas -822..-758!) */
      let mIdx = 0;
      for (let tz = -1315; tz <= -424; tz += 11.5) {
        if ((tz >= -475 && tz <= -445) || (tz >= -822 && tz <= -758)) continue; // keep JPO BI & Halte Monas clear!
        const xm = xMedBarat(tz);
        /* Twin staggered slim-trunk avenues along the wide central green median */
        pushCompactTree(xm - 4.6, tz,       compactSp[mIdx % compactSp.length],       0.92);
        pushCompactTree(xm + 4.6, tz + 5.5, compactSp[(mIdx + 2) % compactSp.length], 0.90);
        if (mIdx % 2 === 0) pushCompactTree(xm, tz + 2.8, 'palem', 0.96);
        /* Lush flowering ornamental shrub beds lining the median curbs */
        const isFlow = (mIdx % 3 === 0);
        pushOrnShrub(xm - 6.8, tz + 2.0, 0.03, 1.65, 0.68, 2.4, isFlow ? 0.68 : 0.22, isFlow ? 0.42 : 0.52, isFlow ? 0.46 : 0.18);
        pushOrnShrub(xm + 6.8, tz + 5.0, 0.03, 1.65, 0.68, 2.4, (mIdx % 3 === 1) ? 0.78 : 0.24, (mIdx % 3 === 1) ? 0.66 : 0.50, 0.18);
        pushOrnShrub(xm,       tz + 6.5, 0.03, 2.10, 0.58, 1.8, 0.20, 0.48, 0.18);
        /* Slim vertical glodokan/palem/tabebuya accents along West & East boulevard verges */
        pushCompactTree(xWestSide(tz) - 2.4, tz + 3.0, compactSp[(mIdx + 1) % compactSp.length], 0.88);
        pushCompactTree(xEastSide(tz) + 2.6, tz + 1.5, compactSp[(mIdx + 3) % compactSp.length], 0.92);
        pushOrnShrub(xWestSide(tz) - 1.6, tz + 6.0, 0.03, 1.35, 0.60, 2.0, 0.24, 0.52, 0.20);
        mIdx++;
      }

      /* 6A-bis) Monas West Lawn Bare Green Pocket (x = -484..-418, z = -1025..-885 — fills empty lawn opposite Komdigi/Kemenhub!) */
      let mwIdx = 0;
      for (let mxP = -480; mxP <= -424; mxP += 14.0) {
        for (let mzP = -1018; mzP <= -892; mzP += 15.0) {
          if (mxP > -425 && mzP > -945 && mzP < -888) continue; // keep Air Mancur Pesona Monas apron clear!
          const jx = ((mwIdx * 7) % 5) - 2, jz = ((mwIdx * 11) % 5) - 2;
          pushCompactTree(mxP + jx, mzP + jz, compactSp[mwIdx % compactSp.length], 0.96);
          if (mwIdx % 2 === 0) pushOrnShrub(mxP + jx + 3.0, mzP + jz + 2.5, mwIdx * 0.5, 1.85, 0.72, 1.65, 0.22, 0.52, 0.18);
          mwIdx++;
        }
      }

      /* 6B) Pink Circle #1: Kemhan RI South Green Lawn Pocket (x = -602..-552, z = -676..-624, between Helipad & Gedung S.Parman!) */
      const kemhanPocketTrees = [
        [-596, -668, 'ketapang_tier', 0.96], [-582, -668, 'tabebuya', 0.92],      [-568, -668, 'glodokan', 0.94],      [-556, -666, 'palem', 0.96],
        [-598, -654, 'glodokan', 0.94],      [-584, -654, 'ketapang_tier', 0.98], [-570, -654, 'tabebuya_yel', 0.92],  [-556, -652, 'ketapang_tier', 0.94],
        [-596, -640, 'tabebuya_yel', 0.92],  [-582, -640, 'palem', 0.98],         [-568, -640, 'ketapang_tier', 0.96], [-556, -638, 'tabebuya', 0.90],
        [-594, -628, 'ketapang_tier', 0.94], [-580, -628, 'glodokan', 0.94],      [-566, -628, 'palem', 0.95],         [-556, -628, 'glodokan', 0.92],
      ];
      for (let i = 0; i < kemhanPocketTrees.length; i++) {
        const [tx, tz, sp, sc] = kemhanPocketTrees[i];
        pushCompactTree(tx, tz, sp, sc);
        pushOrnShrub(tx + 3.2, tz + 2.4, i * 0.6, 1.85, 0.76, 1.65, (i % 3 === 0) ? 0.66 : 0.22, (i % 3 === 0) ? 0.36 : 0.50, (i % 3 === 0) ? 0.42 : 0.18);
      }

      /* 6C) Pink Oval #2: Bare Sidewalk & Verge at Sapta Pesona Parking Entrance / Kemenko Polkam South (x = -562..-545, z = -552..-492) */
      for (let tz = -550; tz <= -494; tz += 9.0) {
        const sp = ((Math.abs(Math.round(tz)) % 3) === 0) ? 'glodokan' : ((Math.abs(Math.round(tz)) % 3) === 1) ? 'palem' : 'ketapang_tier';
        pushCompactTree(-551.5, tz, sp, 0.88);
        pushCompactTree(-560.0, tz + 4.5, 'tabebuya_yel', 0.86);
        pushOrnShrub(-548.5, tz + 3.0, 0.03, 1.45, 0.64, 2.2, 0.26, 0.54, 0.20);
        pushOrnShrub(-556.0, tz + 1.5, 0.03, 1.55, 0.62, 1.8, 0.64, 0.38, 0.22);
      }

      /* 6D) Pink Circle #3: Bare Green Corner Island beside Masjid Rihlatul Jannah & Patung Kuda Turn Loop (x = -604..-544, z = -456..-384) */
      const patungKudaPocketTrees = [
        [-576, -450, 'palem', 0.96],         [-564, -448, 'tabebuya', 0.92],      [-552, -448, 'ketapang_tier', 0.94],
        [-576, -438, 'ketapang_tier', 0.94], [-564, -436, 'glodokan', 0.94],      [-552, -436, 'palem', 0.96],
        [-576, -424, 'tabebuya_yel', 0.92],  [-564, -424, 'ketapang_tier', 0.96], [-552, -424, 'tabebuya', 0.90],
        [-574, -412, 'glodokan', 0.92],      [-560, -412, 'palem', 0.96],         [-548, -412, 'ketapang_tier', 0.92],
        /* Turn-loop green triangle right south-east of Masjid Rihlatul Jannah (z = -416..-386, x = -604..-566) */
        [-598, -412, 'ketapang_tier', 0.92], [-588, -408, 'tabebuya', 0.90],      [-578, -404, 'palem', 0.94],
        [-596, -398, 'glodokan', 0.92],      [-584, -394, 'tabebuya_yel', 0.90],  [-570, -392, 'ketapang_tier', 0.92],
      ];
      for (let i = 0; i < patungKudaPocketTrees.length; i++) {
        const [tx, tz, sp, sc] = patungKudaPocketTrees[i];
        pushCompactTree(tx, tz, sp, sc);
        pushOrnShrub(tx + 2.8, tz + 2.2, i * 0.7, 1.75, 0.72, 1.55, (i % 2 === 0) ? 0.74 : 0.24, (i % 2 === 0) ? 0.62 : 0.52, (i % 2 === 0) ? 0.20 : 0.18);
      }
    }
  }
}
