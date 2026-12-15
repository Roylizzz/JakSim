import { gambirPublicRealm } from './gambir-public-realm.js';
import { veteranFrontage } from './veteran-frontage.js';
import { prasastiSurroundings } from './prasasti-surroundings.js';
import * as THREE from 'three';
import { put3DText } from './text-3d.js';
import { pointInPoly, distToPolyline } from './monas-park-plan.js';

/**
 * Curated superblock architecture & urban environment across all outer quadrants ringing Kawasan Monas:
 * - US Embassy Jakarta New Chancery Campus (Jl. Medan Merdeka Selatan East)
 * - SE Tugu Tani / Pejambon / Kebon Sirih civic & diplomatic infill + Lenggang Jakarta/IRTI Walkway
 * - NW Istana / Kementerian Sekretariat Negara / Harmoni Civic Corner (incl. Gardu Listrik Setneg)
 * - North Veteran / Mabes TNI AD / Kemendagri Rear Government Superblock & Mosques
 * - NE / East Merdeka Timur: PT Pertamina West Annex, Kwartir Nasional Pramuka, Kostrad, SMPN 4, Gambir West Entry
 * - West Rear Abdul Muis / Budi Kemuliaan: Wisma BSG, Ditjen Renhan Kemhan, Motor City, 3x 42m towers & Mosque
 * - Ground & Parking Campus Transformations: Abdul Muis Motor Pool, Stasiun Gambir West Concourse, BI/Sapta Pesona Lot
 * - 4 Corner Junction Streetscapes: Patung Kuda, Harmoni, Istiqlal/Perwira, & Tugu Tani/Merdeka Selatan-Timur
 *
 * Zero new `patch()` shader keys; 100% shared `archSolidPBR`, `archGlassPBR`, `lampLM`, `lbGlow`, `goldM`.
 * Every `own: true` entry is paired 1:1 with a traceable `addDet(...)` call below.
 */
export const MONAS_RING_OUTER_BLOCKS_CURATION = {
  /* ---- 1) US EMBASSY NEW CHANCERY CAMPUS (JL. MEDAN MERDEKA SELATAN EAST) ---- */
  w492896438:  { n: 'Kedutaan Besar Amerika Serikat · Gedung Parkir & Layanan Konsuler', h: 14.0, st: 3, t: 'government_office', own: true, note: 'Gedung parkir bertingkat & dukungan konsuler timur kompleks Kedubes AS ber-kisi beton pracetak vertikal & dak atap gelap.' },

  /* ---- 2) SE TUGU TANI / PEJAMBON / GALNAS INFILL + MONAS LENGGANG WALKWAY ---- */
  w122152195:  { n: 'Nunsiatura Apostolik · Kedutaan Besar Takhta Suci Vatikan', h: 10.5, st: 3, t: 'government_office', own: true, note: 'Kedutaan Besar Vatikan (Jl. Medan Merdeka Timur No. 18): bangunan cagar budaya putih klasik ber-selasar kolonade, atap limasan genteng terakota, & taman tenang.' },
  w122152264:  { n: 'Gedung Perkantoran Negara Pejambon–Tugu Tani', h: 52.5, st: 3, t: 'government_office', own: true, note: 'Menara perkantoran pemerintah 15 lantai sudut Pejambon–Kebon Sirih ber-kaca biru reflektif & grid batu granit terang.' },
  w483365947:  { n: 'Direktorat Jenderal Pajak Madya Jakarta Pusat', h: 56.0, st: 3, t: 'government_office', own: true, note: 'KPP Madya / Direktorat Jenderal Pajak Jakarta Pusat (16 lantai): menara modernis biru-krem ber-aksen emas mahkota & tulisan 3D DJP MADYA.' },
  w492896437:  { n: 'Gedung Layanan & Arsip KKP · Pejambon', h: 14.0, st: 3, t: 'government_office', own: true, note: 'Gedung pendukung kawasan Pejambon–Merdeka Timur ber-pita jendela gelap & parapet dak rapi.' },
  w492896448:  { n: 'Gedung Sayap Timur Galeri Nasional–Pejambon', h: 14.0, st: 3, t: 'government_office', own: true, note: 'Sayap institusional 4 lantai bergaya tropis modern beratap limasan terakota serasi kawasan cagar budaya Galnas.' },
  w157490764:  { n: 'Paviliun Cagar Budaya Pejambon Selatan', h: 8.5, st: 3, t: 'government_office', own: true, note: 'Bangunan heritage 2 lantai beratap genteng terakota di koridor Pejambon.' },
  w492937017:  { n: 'Gedung Perkantoran Pejambon Utara', h: 9.0, st: 3, t: 'government_office', own: true, note: 'Gedung pemerintahan 2 lantai beratap limasan terakota dan beranda kolonade putih.' },
  w1160194188: { n: 'Selasar & Kanopi Kuliner Lenggang Jakarta–IRTI Monas', h: 4.8, st: 3, t: 'commercial', own: true, note: 'Selasar pejalan kaki dan kanopi teduh beratap limasan memanjang antara kawasan kuliner Lenggang Jakarta dan Lapangan Parkir IRTI Monas (menggantikan dinding OSM 14m yang keliru).' },

  /* ---- 3) NW ISTANA / KEMENTERIAN SEKRETARIAT NEGARA / HARMONI BLOCK ---- */
  w1452665156: { n: 'Gardu Induk & Paviliun Utilitas Sekretariat Negara RI', h: 6.2, st: 3, t: 'government_office', own: true, note: 'Paviliun utilitas & gardu listrik Sekretariat Negara di sudut Majapahit–Merdeka Utara: fasad batu kapur krem ber-pilaster klasik, kisi ventilasi perunggu, dak gelap, & pagar besi tempa.' },
  w1452665138: { n: 'Gedung Utama Kementerian Sekretariat Negara RI', h: 16.5, st: 3, t: 'government_office', own: true, note: 'Gedung Utama Kementerian Sekretariat Negara RI (Jl. Veteran No. 17-18): bangunan kenegaraan putih-krem neoklasik ber-pilaster seragam, atap limasan terakota, & huruf 3D SEKRETARIAT NEGARA RI.' },
  w28706191:   { n: 'Gedung I Kementerian Sekretariat Negara RI', h: 12.0, st: 3, t: 'government_office', own: true, note: 'Gedung I kompleks Sekretariat Negara RI bergaya kolonial-klasik putih dengan atap limasan terakota & selasar depan.' },
  w28706209:   { n: 'Gedung II Kementerian Sekretariat Negara RI', h: 14.5, st: 3, t: 'government_office', own: true, note: 'Gedung II kompleks Sekretariat Negara RI dengan fasad krem-putih ber-jendela menjorok & atap limasan terakota.' },
  w493617061:  { n: 'Graha Berdikari · Sudut Majapahit–Merdeka Barat', h: 12.5, st: 3, t: 'office', own: true, note: 'Graha Berdikari di sudut Jl. Majapahit–Medan Merdeka Barat: gedung kantor 3 lantai ber-fasad batu terang, pita kaca biru gelap, & dak parapet rongga.' },
  w493617064:  { n: 'Grha PPI (PT Perusahaan Perdagangan Indonesia)', h: 14.5, st: 3, t: 'office', own: true, note: 'Grha PPI (Jl. Abdul Muis No. 6, Petojo Selatan): gedung cagar budaya 4 lantai berdenah segiempat beratap limasan genteng marun-terakota mengelilingi atrium skylight tengah, beranda kaca Covare Cafe, & huruf 3D GRHA PPI di taman depan.' },
  w493626355:  { n: 'Gedung AOSET · Kompleks Majapahit–Harmoni', h: 17.5, st: 3, t: 'office', own: true, note: 'Gedung perkantoran memanjang kawasan Majapahit–Harmoni (5 lantai) ber-sirip vertikal krem & kaca gelap.' },
  w448433532:  { n: 'Gedung Sayap Barat Sekretariat Negara RI', h: 12.0, st: 3, t: 'government_office', own: true, note: 'Sayap barat kompleks Sekretariat Negara RI menghadap Jl. Majapahit ber-atap limasan terakota & fasad putih klasik.' },

  /* ---- 4) NORTH VETERAN / MABES TNI AD / KEMENDAGRI REAR GOVERNMENT BLOCK ---- */
  w493611565:  { n: 'Kantor Mabes TNI AD · Gedung Protokol Veteran', h: 12.5, st: 3, t: 'government_office', own: true, note: 'Gedung protokol Mabesad di sepanjang Jl. Veteran beratap limasan terakota.' },
  w153748556:  { n: 'Kantor Sekretariat Militer Presiden (Setmilpres RI)', h: 28.0, st: 3, t: 'government_office', own: true, note: 'Kantor Sekretariat Militer Presiden RI (Jl. Veteran): gedung negara 8 lantai putih-abu ber-grid vertikal tegas & dak atap gelap ber-parapet rongga.' },
  w122152230:  { n: 'Menara Perkantoran Negara Veteran–Kemendagri', h: 42.0, st: 3, t: 'government_office', own: true, note: 'Menara perkantoran pemerintah 12 lantai utara Kemendagri ber-fasad putih pracetak & kaca gelap.' },
  w292266497:  { n: 'Lembaga Administrasi Negara Republik Indonesia (LAN RI)', h: 38.5, st: 3, t: 'government_office', own: true, note: 'Kantor Pusat LAN RI (Jl. Veteran No. 10): menara modernis 11 lantai ber-kisi horizontal putih-biru, dak MEP gelap, & huruf 3D LAN RI.' },
  w122152235:  { n: 'Kementerian Hukum dan HAM · Ditjen Pemasyarakatan', h: 21.0, st: 3, t: 'government_office', own: true, note: 'Gedung Ditjen Pemasyarakatan (Jl. Veteran No. 11): gedung kantor negara 6 lantai ber-pita kaca biru gelap & parapet putih.' },
  w121706058:  { n: 'Menara Instansi Negara Veteran Timur', h: 56.0, st: 3, t: 'government_office', own: true, note: 'Menara perkantoran negara 15 lantai kawasan Veteran ber-fasad tirai kaca biru-abu & sirip batu terang.' },
  w493608112:  { n: 'Gedung Krida Bhakti Sekretariat Negara', h: 24.5, st: 3, t: 'government_office', own: true, note: 'Krida Bhakti, Jl. Veteran 12A. Fasad bawah mengacu pada foto Kemensetneg; 7 lantai dari peta. Ukuran dan penempatan elemen merupakan interpretasi.' },
  w122152127:  { n: 'Gedung Perkantoran Veteran III', h: 42, st: 3, t: 'government_office', own: true, note: 'Menara di koridor Veteran III; 12 lantai dari peta. Fasad perkiraan, identitas penyewa belum dipastikan.' },
  w493608148:  { n: 'Bangunan rendah Veteran III', h: 7, st: 3, t: 'government_office', own: true, note: 'Massa rendah mengikuti tapak peta, ketinggian dan fasad perkiraan.' },
  r7247047:    { n: 'Gedung berpelataran Veteran', h: 14, st: 3, t: 'government_office', own: true, note: 'Pelataran terbuka sesuai poligon dalam OSM. Ketinggian, fasad dan bentuk atap perkiraan.' },
  w493611544:  { n: 'Masjid At Taqwa · Kompleks Mabes TNI AD', h: 9.5, st: 3, t: 'mosque', own: true, note: 'Masjid At Taqwa Mabesad: masjid bergaya Nusantara modern berkubah hijau zamrud, bingkai putih lengkung, & menara ramping.' },
  w493608089:  { n: 'Masjid Al-Ikhlas · Kompleks Kemendagri / Veteran', h: 8.0, st: 3, t: 'mosque', own: true, note: 'Masjid kompleks perkantoran Veteran–Kemendagri berkubah hijau zamrud & serambi putih.' },
  w157489872:  { n: 'Paviliun Dinas & Protokol Veteran', h: 8.5, st: 3, t: 'government_office', own: true, note: 'Paviliun protokol 2 lantai beratap limasan kelabu tua berdasarkan citra udara; rincian muka dan tinggi belum terverifikasi.' },

  /* ---- 5) NE / EAST MERDEKA TIMUR: PERTAMINA ANNEX, PRAMUKA, KOSTRAD, SMPN 4, GAMBIR ---- */
  w328302014:  { n: 'PT Pertamina (Persero) · Gedung Annex Barat & Perwira', h: 16.5, st: 3, t: 'office', own: true, note: 'Kompleks Annex Barat PT Pertamina (Persero) di sudut Jl. Perwira–Medan Merdeka Timur: gedung kantor modernis kaca-batu terang 4 lantai ber-aksen merah-biru-hijau halus, panel surya atap, & taman depan.' },
  w659012894:  { n: 'Gedung Kwartir Nasional Gerakan Pramuka (Kwarnas)', h: 15.5, st: 3, t: 'government_office', own: true, note: 'Gedung Kwarnas Gerakan Pramuka (Jl. Medan Merdeka Timur No. 6): arsitektur Nusantara modern beratap limasan bertingkat gelap, dinding krem-cokelat Pramuka, & huruf 3D PRAMUKA.' },
  w659012892:  { n: 'Markas Kostrad · Gedung Serbaguna Timur', h: 14.5, st: 3, t: 'government_office', own: true, note: 'Gedung Serbaguna Markas Kostrad (Jl. Medan Merdeka Timur): massa institusional tegas beratap limasan terakota & beranda kolom.' },
  w490039539:  { n: 'Gedung Sayap Barat Kompleks Pertamina–Kostrad', h: 14.0, st: 3, t: 'government_office', own: true, note: 'Gedung perkantoran 4 lantai ber-pita jendela gelap & dak MEP rapi di sisi Jl. Medan Merdeka Timur.' },
  w490039530:  { n: 'Gedung Staf & Logistik Kostrad', h: 11.5, st: 3, t: 'government_office', own: true, note: 'Bangunan dinas 3 lantai kompleks Kostrad beratap limasan terakota.' },
  w490039538:  { n: 'Paviliun Protokol Pertamina–Merdeka Timur', h: 8.5, st: 3, t: 'office', own: true, note: 'Paviliun kantor 2 lantai beratap limasan terakota & kanopi masuk.' },
  w492893384:  { n: 'Gedung Pendukung Kwarnas Pramuka', h: 11.0, st: 3, t: 'government_office', own: true, note: 'Sayap gedung Kwarnas Pramuka beratap limasan cokelat-terakota serasi gedung utama.' },
  w499209522:  { n: 'Paviliun Layanan Pertamina Perwira', h: 8.0, st: 3, t: 'office', own: true, note: 'Paviliun layanan modernis 2 lantai ber-parapet putih & dak atap gelap.' },
  w155110690:  { n: 'SMP Negeri 4 Jakarta (Cagar Budaya Perwira)', h: 12.5, st: 3, t: 'school', own: true, note: 'SMP Negeri 4 Jakarta (Jl. Perwira No. 10): kompleks sekolah bersejarah beratap genteng terakota, selasar panjang putih-krem, & halaman upacara.' },
  w1160795929: { n: 'Paviliun Lobi Barat & Tiket Stasiun Gambir', h: 5.8, st: 3, t: 'transportation', own: true, note: 'Paviliun lobi barat & layanan penumpang Stasiun Gambir ber-kanopi hijau zamrud-putih serasi kubah atap utama Gambir.' },

  /* ---- 6) WEST REAR ABDUL MUIS / BUDI KEMULIAAN SUPERBLOCK ---- */
  w122152095:  { n: 'Menara Perkantoran Abdul Muis Selatan A', h: 42.0, st: 3, t: 'office', own: true, note: 'Menara perkantoran modern 12 lantai koridor Jl. Abdul Muis–Budi Kemuliaan ber-kaca biru gelap & sirip batu granit.' },
  w122152198:  { n: 'Menara Perkantoran Abdul Muis Selatan B', h: 42.0, st: 3, t: 'office', own: true, note: 'Menara perkantoran 12 lantai kembaran selatan koridor Abdul Muis ber-mahkota parapet rongga & dak MEP gelap.' },
  w122152124:  { n: 'Menara Perkantoran Abdul Muis Tengah', h: 42.0, st: 3, t: 'office', own: true, note: 'Gedung kantor 12 lantai koridor Abdul Muis ber-pita jendela tersembunyi & kisi vertikal terang.' },
  w121716561:  { n: 'Wisma BSG (Bank SulutGo · Jl. Abdul Muis)', h: 42.0, st: 3, t: 'office', own: true, note: 'Wisma BSG (Jl. Abdul Muis No. 40): menara korporasi 12 lantai ber-fasad kaca reflektif biru-perak, dak gelap, & tulisan 3D WISMA BSG.' },
  w492941896:  { n: 'Ditjen Renhan Kementerian Pertahanan RI', h: 35.0, st: 3, t: 'government_office', own: true, note: 'Gedung Direktorat Jenderal Perencanaan Pertahanan Kemhan RI (Jl. Budi Kemuliaan): menara negara 10 lantai putih-abu tegas & huruf 3D DITJEN RENHAN.' },
  w121716573:  { n: 'Motor City · Gedung Otomotif & Niaga Abdul Muis', h: 12.5, st: 3, t: 'commercial', own: true, note: 'Kompleks niaga & showroom otomotif Jl. Abdul Muis: blok komersial modern 3 lantai ber-fasad kaca lebar, kanopi abu gelap, & dak MEP.' },
  w655904973:  { n: 'Gedung Layanan & Penghubung Komdigi–Kemenhub', h: 12.0, st: 3, t: 'government_office', own: true, note: 'Bangunan layanan panjang 3 lantai antara Kemenkomdigi & Kemenhub ber-pita kaca gelap & parapet putih.' },
  w1544856686: { n: 'Masjid Rihlatul Jannah · Budi Kemuliaan', h: 8.5, st: 3, t: 'mosque', own: true, note: 'Masjid Rihlatul Jannah (koridor Budi Kemuliaan–Merdeka Barat): masjid berkubah hijau zamrud, dinding putih-krem, & kubah pendamping.' },
};

export function gambirBays(parcel, roads, obstacles) {
  if (!roads || !parcel?.length) return [];
  const outline=[...parcel,parcel[0]], bays=[];
  // The northern court serves DAMRI. Leave a continuous central aisle
  // between the two southern rows and keep the station threshold empty.
  for (const [x,start,end,step,bus] of [[285,-818,-778,6,true],[285,-748,-716,3.3,false],
    [288,-688,-642,3.3,false],[309,-687,-627,3.3,false],[327,-680,-621,3.3,false]]) {
    const half=bus?5.65:2.65, depth=bus?1.7:1.38, radius=Math.hypot(half,depth);
    for (let z=start;z<=end;z+=step) {
      if (!pointInPoly(x,z,parcel) || distToPolyline(x,z,outline)<radius) continue;
      if (roads.findGroundRoadAtFootprint(x,z,1,0,half,depth,.35,true)) continue;
      if (obstacles.some(p=>pointInPoly(x,z,p) || distToPolyline(x,z,p)<radius)) continue;
      bays.push({x,z,bus,half,depth});
    }
  }
  return bays;
}

export function initMonasRingOuterBlocks(ctx) {
  const { frame, hollowParapet, polyLimasan } = ctx.LK;
  const {
    LMK, REC, addDet, archGlassPBR, archSolidPBR, box, centroid, cyl, edges, ext,
    goldM, insetRing, lampLM, lbGlow, matAndesite, matLeafD, matLeafL,
    matTerra, monasMarble, monasPlazaMat, orient, pts2, spireM, stoneLM, tileM, w1PO, woodLM,
  } = ctx;

  /* ---- Shared PBR Materials (100% archSolidPBR / archGlassPBR -> ZERO new patch() shader keys!) ---- */
  const matWhite    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xede9e0, roughness: 0.48, metalness: 0.04 }), 'mroWht',   { scale: 0.34, wetK: 0.18 });
  const matTrav     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd4c7b2, roughness: 0.56, metalness: 0.05 }), 'mroTrav',  { scale: 0.36, wetK: 0.22 });
  const matCream    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe2d8c5, roughness: 0.52, metalness: 0.04 }), 'mroCrm',   { scale: 0.36, wetK: 0.20 });
  const matRoofDk   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x323842, roughness: 0.72, metalness: 0.10 }), 'mroRfDk',  { scale: 0.46, wetK: 0.26 });
  const matIron     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e2328, roughness: 0.46, metalness: 0.52 }), 'mroIrn',   { scale: 0.38, wetK: 0.18 });
  const matBronze   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6b563e, roughness: 0.44, metalness: 0.42 }), 'mroBrz',   { scale: 0.38, wetK: 0.18 });
  const matNavy     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x163664, roughness: 0.40, metalness: 0.22 }), 'mroNav',   { scale: 0.36, wetK: 0.18 });
  const matEmerald  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e6b52, roughness: 0.42, metalness: 0.22 }), 'mroEmr',   { scale: 0.38, wetK: 0.20 });
  const matRed      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb82226, roughness: 0.46, metalness: 0.08 }), 'mroRed',   { scale: 0.38, wetK: 0.18 });
  const matGreen    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f7d42, roughness: 0.56, metalness: 0.06 }), 'mroGrn',   { scale: 0.40, wetK: 0.22 });
  const matYellow   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdfa61c, roughness: 0.46, metalness: 0.10 }), 'mroYel',   { scale: 0.38, wetK: 0.18 });
  const matSolar    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a2c44, roughness: 0.24, metalness: 0.48 }), 'mroSol',   { scale: 0.40, wetK: 0.20 });
  const matAsph     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2e333a, roughness: 0.84, metalness: 0.04 }), 'mroAsph',  { scale: 0.44, wetK: 0.30 });
  const matLawn     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b6e31, roughness: 0.88, metalness: 0.02 }), 'mroLwn',   { scale: 0.48, wetK: 0.24 });
  const matAlu      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2cad2, roughness: 0.34, metalness: 0.52 }), 'mroAlu',   { scale: 0.34, wetK: 0.16 });
  const matBlueGls  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1d5888, roughness: 0.06, metalness: 0.18, ...w1PO }), 'mroBluG', { floorH: 3.7, bayW: 2.1, envBoost: 1.92, nightLit: 1.22 });
  const matDarkGls  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x192938, roughness: 0.07, metalness: 0.18, ...w1PO }), 'mroDrkG', { floorH: 3.6, bayW: 2.0, envBoost: 1.78, nightLit: 1.32 });
  const matCarBlk   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.24, metalness: 0.52 }), 'mroCBlk',  { scale: 0.30, wetK: 0.16 });
  const matCarSlv   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc0c7ce, roughness: 0.28, metalness: 0.54 }), 'mroCSlv',  { scale: 0.30, wetK: 0.16 });
  const matCarBlu   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1b74c4, roughness: 0.26, metalness: 0.44 }), 'mroCBlu',  { scale: 0.30, wetK: 0.16 });
  const matCarGrey  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b515a, roughness: 0.28, metalness: 0.48 }), 'mroCGry',  { scale: 0.30, wetK: 0.16 });
  const matCarRed   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8f2428, roughness: 0.28, metalness: 0.40 }), 'mroCRed',  { scale: 0.30, wetK: 0.16 });
  const matBusCream = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdcd7cc, roughness: 0.36, metalness: 0.20 }), 'mroBCrm',  { scale: 0.32, wetK: 0.16 });
  const matConcLot  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.84, metalness: 0.03 }), 'mroCLot',  { scale: 0.42, wetK: 0.28 });
  const matPadLight = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x82868c, roughness: 0.82, metalness: 0.02 }), 'mroPadL',  { scale: 0.44, wetK: 0.24 });
  const matConblock = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x70747a, roughness: 0.80, metalness: 0.04 }), 'mroCblk',  { scale: 0.40, wetK: 0.26 });
  const matCurb     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb9b6ae, roughness: 0.68, metalness: 0.04 }), 'mroCurb',  { scale: 0.36, wetK: 0.20 });
  const matWallGrey = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8b8982, roughness: 0.72, metalness: 0.04 }), 'mroWGr',   { scale: 0.38, wetK: 0.22 });
  const matMaroonRf = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c2420, roughness: 0.74, metalness: 0.06 }), 'mroMRf',   { scale: 0.44, wetK: 0.28 });
  const matThatch   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b3526, roughness: 0.88, metalness: 0.02 }), 'mroTht',   { scale: 0.46, wetK: 0.24 });
  const matCanopyDk = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2a3632, roughness: 0.62, metalness: 0.26 }), 'mroCnDk',  { scale: 0.38, wetK: 0.20 });
  const matOrange   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd95f18, roughness: 0.46, metalness: 0.08 }), 'mroOrg',   { scale: 0.36, wetK: 0.18 });
  const matEvGreen  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x248248, roughness: 0.64, metalness: 0.06 }), 'mroEvGn',  { scale: 0.40, wetK: 0.22 });

  const pickFacingEdge = (ring, cx, cz, dirX, dirZ, minL = 7) => {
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

  /* Matte dark fifth-facade roof assembly (ZERO blinding white/specular caps!) */
  const putMatteRoof = (ring, o, H, wallMat, fid, opts = {}) => {
    const parH = opts.parH ?? 1.15;
    const thick = opts.thick ?? 1.05;
    const mepH = opts.mepH ?? 2.3;
    LMK.put(matRoofDk, ext([ring], H - 0.52, H + 0.05), fid);
    LMK.put(wallMat,   hollowParapet(ring, H - 0.48, H + parH, 0.12, thick), fid);
    LMK.put(matRoofDk, hollowParapet(ring, H + parH - 0.10, H + parH + 0.12, 0.16, thick + 0.10), fid);
    const mw = Math.min(18, Math.max(4.8, (o.u1 - o.u0) * 0.36));
    const md = Math.min(14, Math.max(4.2, (o.v1 - o.v0) * 0.34));
    const um = (o.u0 + o.u1) * 0.5, vm = (o.v0 + o.v1) * 0.5;
    if (mw >= 4.8 && md >= 4.2 && !opts.noMep) {
      LMK.put(matRoofDk, box(o, um, vm, H + 0.05, mw, mepH, md), fid);
      LMK.put(matIron,   box(o, um, vm, H + 0.05 + mepH, mw + 0.22, 0.18, md + 0.22), fid);
      if (opts.solar) {
        LMK.put(matSolar, box(o, um - mw * 0.55, vm, H + 0.26, Math.min(8.5, mw * 0.48), 0.16, Math.min(8.5, md * 0.65)), fid);
      }
    }
  };

  /* Helper 1: Modernist/Institutional Tower or Mid-Rise (single-level wrapper calling addDet) */
  const buildCivicModern = (id, H, wallMat, glassMat, opts = {}) => {
    addDet(id, ({ fid, ring, o, cx, cz, scaleR }) => {
      const bay = opts.bay ?? 3.8;
      const flH = opts.flH ?? 3.55;
      const spH = opts.spH ?? 1.35;
      const pilMat = opts.pilMat ?? wallMat;
      LMK.put(matAndesite, ext([scaleR(ring, 1.005)], -0.18, 2.2), fid);
      LMK.put(glassMat,    ext([scaleR(ring, 0.980)], 2.2, H - 1.4), fid);
      for (let y = 2.2; y < H - 1.6; y += flH) {
        LMK.put(wallMat, ext([scaleR(ring, 1.002)], y, y + spH), fid);
      }
      for (const e of edges(ring, 6)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.8; s < e.l - 1.2; s += bay) {
          LMK.put(pilMat, box(e.fr, s, -0.26 * outS, 2.2, opts.pilW ?? 0.56, H - 3.4, opts.pilD ?? 0.52), fid);
        }
      }
      if (opts.accentMat) {
        LMK.put(opts.accentMat, ext([scaleR(ring, 1.012)], H - 2.4, H - 0.6), fid);
      }
      putMatteRoof(ring, o, H, wallMat, fid, { parH: opts.parH ?? 1.2, mepH: H > 26 ? 2.8 : 1.6, solar: !!opts.solar, noMep: !!opts.noMep });
      if (opts.label) {
        const [dx, dz] = opts.labelDir ?? [0, -1];
        const eFace = pickFacingEdge(ring, cx, cz, dx, dz, 10);
        if (eFace) {
          put3DText(LMK, opts.labelMat ?? goldM, opts.label, eFace.mx + eFace.ox * 0.58, H - 1.6, eFace.mz + eFace.oz * 0.58, eFace.ox, eFace.oz, opts.labelSize ?? 1.15, 0.24, fid, 0.14, 0.10);
        }
      }
      if (opts.canopyDir) {
        const [dx, dz] = opts.canopyDir;
        const eEnt = pickFacingEdge(ring, cx, cz, dx, dz, 10);
        if (eEnt) {
          const fc = frame(eEnt.mx + eEnt.ox * 3.2, eEnt.mz + eEnt.oz * 3.2, Math.atan2(-eEnt.ox, eEnt.oz));
          const cw = Math.min(15.0, eEnt.l * 0.55);
          LMK.put(wallMat,  box(fc, 0, 0, 4.4, cw, 0.55, 5.8), fid);
          LMK.put(matRoofDk, box(fc, 0, 0, 4.95, cw - 0.2, 0.14, 5.6), fid);
          LMK.put(lbGlow,   box(fc, 0, 0, 4.30, cw - 2.0, 0.08, 3.8), fid);
          for (const du of [-cw * 0.40, cw * 0.40]) {
            LMK.put(matAndesite, cyl(...fc.P(du, 2.2), -0.18, 4.6, 0.28, 0.24, 8), fid);
          }
        }
      }
    });
  };

  /* Helper 2: Colonial / Tropical Heritage Building with Terracotta Hipped Roof */
  const buildHeritageVilla = (id, H, wallMat, roofMat, opts = {}) => {
    addDet(id, ({ fid, ring, cx, cz, scaleR }) => {
      LMK.put(matAndesite, ext([scaleR(ring, 1.006)], -0.18, 1.4), fid);
      LMK.put(matDarkGls,  ext([scaleR(ring, 0.980)], 1.4, H - 1.0), fid);
      for (let y = 1.4; y < H - 1.0; y += 3.5) {
        LMK.put(wallMat, ext([scaleR(ring, 1.002)], y, y + 1.35), fid);
      }
      for (const e of edges(ring, 5)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.8; s < e.l - 1.0; s += 3.6) {
          LMK.put(wallMat, box(e.fr, s, -0.26 * outS, 1.4, 0.68, H - 2.2, 0.48), fid);
        }
      }
      LMK.put(wallMat, ext([scaleR(ring, 1.018)], H - 1.0, H), fid);
      LMK.put(roofMat, polyLimasan(ring, H, opts.rise ?? 3.6, 0.45, opts.inStep ?? 5.6, 5), fid);
      if (opts.label) {
        const [dx, dz] = opts.labelDir ?? [0, 1];
        const eFace = pickFacingEdge(ring, cx, cz, dx, dz, 10);
        if (eFace) {
          put3DText(LMK, opts.labelMat ?? goldM, opts.label, eFace.mx + eFace.ox * 0.62, H - 0.85, eFace.mz + eFace.oz * 0.62, eFace.ox, eFace.oz, opts.labelSize ?? 0.95, 0.22, fid, 0.14, 0.10);
        }
      }
    });
  };

  /* Helper 3: Civic / Institutional Mosque with Sculpted Emerald Dome & Crescent Finial */
  const buildCivicMosque = (id, H) => {
    addDet(id, ({ fid, ring, o, cx, cz, scaleR }) => {
      LMK.put(monasMarble, ext([scaleR(ring, 1.010)], -0.18, 1.1), fid);
      LMK.put(matWhite,    ext([scaleR(ring, 0.996)], 1.1, H - 0.6), fid);
      LMK.put(matDarkGls,  ext([scaleR(ring, 1.002)], 2.0, H - 1.8), fid);
      for (const e of edges(ring, 4)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.6; s < e.l - 1.0; s += 3.2) {
          LMK.put(matWhite, box(e.fr, s, -0.22 * outS, 1.1, 0.52, H - 1.5, 0.44), fid);
        }
      }
      LMK.put(matRoofDk, ext([scaleR(ring, 0.985)], H - 0.6, H + 0.12), fid);
      LMK.put(matWhite,  hollowParapet(ring, H - 0.5, H + 0.95, 0.12, 0.72), fid);
      const rDome = Math.min(7.2, Math.max(3.6, Math.min(o.u1 - o.u0, o.v1 - o.v0) * 0.28));
      LMK.put(matWhite,   cyl(cx, cz, H + 0.12, 1.8, rDome + 0.45, rDome + 0.25, 20), fid);
      LMK.put(matEmerald, new THREE.SphereGeometry(rDome, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 0.88, 1).translate(cx, H + 1.85, cz), fid);
      LMK.put(goldM,      cyl(cx, cz, H + 1.85 + rDome * 0.86, 2.2, 0.16, 0.05, 8), fid);
    });
  };

  const putVehicle = (wx, wz, yaw, matBody, y0 = 0.16, isBus = false) => {
    const fc = frame(wx, wz, yaw);
    const len = isBus ? 10.6 : 4.45, wid = isBus ? 2.45 : 1.82, h = isBus ? 3.15 : 1.44;
    /* Grounded wheel/underbody sill so vehicles sit solidly on asphalt/concrete with zero hover gap */
    LMK.put(matIron, box(fc,  len * 0.30, 0, y0, isBus ? 1.15 : 0.68, isBus ? 0.52 : 0.36, wid * 0.98), -1);
    LMK.put(matIron, box(fc, -len * 0.30, 0, y0, isBus ? 1.15 : 0.68, isBus ? 0.52 : 0.36, wid * 0.98), -1);
    if (isBus) {
      LMK.put(matBody,    box(fc, 0, 0, y0 + 0.36, len, h * 0.42, wid), -1);
      LMK.put(matDarkGls, box(fc, 0.12, 0, y0 + 0.36 + h * 0.40, len * 0.94, h * 0.34, wid * 0.96), -1);
      LMK.put(matWhite,   box(fc, 0, 0, y0 + 0.36 + h * 0.74, len * 0.96, 0.24, wid * 0.94), -1);
    } else {
      LMK.put(matBody,    box(fc, 0, 0, y0 + 0.24, len, h * 0.44, wid), -1);
      LMK.put(matDarkGls, box(fc, -0.18, 0, y0 + 0.24 + h * 0.42, len * 0.54, h * 0.36, wid * 0.86), -1);
      LMK.put(matBody,    box(fc, -0.18, 0, y0 + 0.24 + h * 0.78, len * 0.48, 0.08, wid * 0.82), -1);
    }
    LMK.put(lbGlow, box(fc,  len * 0.50, 0, y0 + 0.54, 0.06, 0.16, wid * 0.70), -1);
    LMK.put(matRed, box(fc, -len * 0.50, 0, y0 + 0.54, 0.06, 0.16, wid * 0.70), -1);
  };

  const putStreetLamp = (wx, wz, yaw, twin = false, hPole = 7.4) => {
    const fl = frame(wx, wz, yaw);
    LMK.put(matRoofDk, cyl(wx, wz, -0.12, 0.62, 0.24, 0.18, 6), -1);
    LMK.put(matAlu,    cyl(wx, wz, 0.48, hPole, 0.095, 0.065, 6), -1);
    if (twin) {
      LMK.put(matAlu,    box(fl, 0, 0, hPole + 0.32, 0.10, 0.12, 2.95), -1);
      for (const dv of [-1.42, 1.42]) {
        LMK.put(matRoofDk, box(fl, 0, dv, hPole + 0.26, 0.34, 0.14, 0.68), -1);
        LMK.put(lbGlow,    box(fl, 0, dv, hPole + 0.18, 0.28, 0.07, 0.56), -1);
      }
    } else {
      LMK.put(matAlu,    box(fl, 0, 0.78, hPole + 0.32, 0.09, 0.12, 1.65), -1);
      LMK.put(matRoofDk, box(fl, 0, 1.55, hPole + 0.26, 0.32, 0.14, 0.66), -1);
      LMK.put(lbGlow,    box(fl, 0, 1.55, hPole + 0.18, 0.26, 0.07, 0.54), -1);
    }
  };

  /* ============================================================================
     1) US EMBASSY NEW CHANCERY CAMPUS (4 buildings + security wall & gardens)
     ============================================================================ */
  buildCivicModern('w492896438',  14.0, matTrav, matDarkGls, { bay: 2.4, pilW: 0.52, pilD: 0.65, pilMat: matCream, spH: 1.15, flH: 3.1, solar: true });

  /* ============================================================================
     2) SE TUGU TANI / PEJAMBON / GALNAS INFILL + LENGGANG JAKARTA WALKWAY (8)
     ============================================================================ */
  buildHeritageVilla('w122152195', 10.5, matWhite, tileM, { rise: 3.4, label: 'NUNSIATURA APOSTOLIK', labelDir: [-1, 0], labelSize: 0.72 });
  buildCivicModern('w122152264',   52.5, matWhite, matBlueGls, { bay: 4.0, accentMat: matNavy, solar: true, canopyDir: [-1, 0] });
  buildCivicModern('w483365947',   56.0, matCream, matBlueGls, { bay: 3.8, accentMat: matNavy, solar: true, label: 'DJP MADYA', labelDir: [-1, 0], labelMat: goldM, labelSize: 1.45, canopyDir: [-1, 0] });
  buildCivicModern('w492896437',   14.0, matWhite, matDarkGls, { bay: 3.8, accentMat: matNavy });
  buildHeritageVilla('w492896448', 14.0, matWhite, tileM, { rise: 3.4 });
  buildHeritageVilla('w157490764',  8.5, matWhite, tileM, { rise: 2.8 });
  buildHeritageVilla('w492937017',  9.0, matCream, tileM, { rise: 2.9 });

  /* Replace bogus 14m grey OSM wall inside Monas SW (w1160194188) with airy 4.8m Lenggang Jakarta–IRTI Colonnaded Walkway! */
  addDet('w1160194188', ({ fid, ring, o, cx, cz }) => {
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(monasPlazaMat, ext([ring], -0.18, 0.24), fid);
    LMK.put(matRoofDk,     ext([ring], 3.75, 4.18), fid);
    LMK.put(matTerra,      polyLimasan(ring, 4.18, 1.35, 0.20, 2.2, 3), fid);
    LMK.put(lbGlow,        box(o, uM, vM, 3.66, Math.max(2.0, uS * 0.86), 0.08, Math.max(2.0, vS * 0.55)), fid);
    const longU = uS >= vS;
    const span = longU ? uS : vS;
    const halfW = (longU ? vS : uS) * 0.42;
    for (let s = -span * 0.46; s <= span * 0.46; s += 6.5) {
      for (const sd of [-1, 1]) {
        const [px, pz] = longU ? o.P(uM + s, vM + sd * halfW) : o.P(uM + sd * halfW, vM + s);
        LMK.put(monasMarble, cyl(px, pz, 0.16, 3.65, 0.20, 0.16, 6), fid);
      }
    }
  });

  /* ============================================================================
     3) NW ISTANA / KEMENTERIAN SEKRETARIAT NEGARA / HARMONI BLOCK (8 buildings)
     ============================================================================ */
  /* Gardu Induk & Paviliun Utilitas Setneg (w1452665156): replaces ugly bare dark-grey L-box at Harmoni corner! */
  addDet('w1452665156', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 6.2;
    LMK.put(monasPlazaMat, ext([scaleR(ring, 1.18)], -0.18, 0.20), fid);
    LMK.put(matAndesite,   ext([scaleR(ring, 1.01)], -0.18, 1.05), fid);
    LMK.put(matCream,      ext([ring], 1.05, H - 0.55), fid);
    for (const e of edges(ring, 5)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.2; s < e.l - 1.6; s += 3.8) {
        LMK.put(matWhite,  box(e.fr, s, -0.26 * outS, 1.05, 0.62, H - 1.4, 0.46), fid);
        LMK.put(matBronze, box(e.fr, s + 1.9, -0.12 * outS, 2.2, 2.2, 2.4, 0.24), fid);
      }
    }
    putMatteRoof(ring, o, H, matWhite, fid, { parH: 0.95, mepH: 1.2, solar: true });
    /* TRUE CURVED JL. MAJAPAHIT PERIMETER FENCE + RED-BRICK SIDEWALK (strictly +10.5 m INSIDE real OSM w450695545 + w449551315 + w830894741 -> 0.00 m road intrusion & ZERO grass-slicing!) */
    const matRedBrick = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9b4f42, roughness: 0.84, metalness: 0.02 }), 'mroRBrk', { scale: 0.42, wetK: 0.26 });
    const setnegFenceSeg = (x0, z0, x1, z1, withWalk = true) => {
      const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
      if (L < 3) return;
      const ang = Math.atan2(dz, dx), ff = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, ang);
      const nBays = Math.max(1, Math.round(L / 4.4));
      const bayL = L / nBays;
      LMK.put(matWhite, box(ff, 0, 0, -0.15, L, 0.54, 0.36), fid);
      LMK.put(matIron,  box(ff, 0, 0, 0.38, L, 1.76, 0.08), fid);
      LMK.put(goldM,    box(ff, 0, 0, 2.14, L, 0.12, 0.10), fid);
      for (let i = 0; i <= nBays; i++) {
        const u = -L * 0.5 + i * bayL;
        LMK.put(matWhite, box(ff, u, 0, -0.15, 0.58, 2.60, 0.58), fid);
        LMK.put(matCream, box(ff, u, 0, 2.45, 0.70, 0.18, 0.70), fid);
      }
      if (withWalk) {
        /* Red-brick Jl. Majapahit sidewalk hugging outside (-v = West/SW) of the fence, strictly clear of asphalt */
        LMK.put(matRedBrick, box(ff, 0, -1.65, -0.14, L + 0.5, 0.32, 2.6), fid);
      }
    };
    const majCurve = [
      [-676, -1726], [-664, -1645], [-654, -1575], [-651, -1536],
      [-645, -1512], [-635, -1480], [-610, -1447], [-598, -1435],
      [-578, -1418], [-566, -1411], [-548, -1403], [-520, -1394], [-494, -1389],
    ];
    for (let i = 0; i < majCurve.length - 1; i++) {
      /* Leave clean vehicular opening at Pintu Majapahit Kemensetneg (segment 3: [-651,-1536] -> [-645,-1512] straddling OSM driveway w594008596/w1485842573!) */
      if (i === 3) continue;
      setnegFenceSeg(majCurve[i][0], majCurve[i][1], majCurve[i + 1][0], majCurve[i + 1][1], true);
    }
    /* Pintu Majapahit Kemensetneg: crisp white cantilevered modernist gatehouse canopy + glass security booth + gold signage straddling REAL OSM driveway w594008596/w1485842573! */
    { const fg = frame(-651.0, -1524.0, Math.atan2(5.0, -4.0));
      LMK.put(matAndesite, box(fg, 0, 0, -0.15, 9.6, 0.295, 13.5), fid);
      LMK.put(matWhite,    box(fg, 0, 0, 3.85, 7.6, 0.68, 13.2), fid);
      LMK.put(matRoofDk,   box(fg, 0, 0, 4.52, 7.2, 0.14, 12.8), fid);
      LMK.put(matDarkGls,  box(fg, 0.2, -4.6, 0.20, 3.6, 3.6, 3.2), fid);
      LMK.put(matWhite,    box(fg, 0.2, -4.6, 0.20, 3.9, 1.05, 3.5), fid);
      for (const dv of [-5.8, 5.8]) {
        LMK.put(matWhite, box(fg,  2.5, dv, 0.20, 0.68, 3.65, 0.68), fid);
        LMK.put(matWhite, box(fg, -2.5, dv, 0.20, 0.68, 3.65, 0.68), fid);
      }
      const [sx, sz] = fg.P(3.92, 0);
      put3DText(LMK, goldM, 'KEMENTERIAN SEKRETARIAT NEGARA RI', sx, 4.02, sz, fg.u[0], fg.u[1], 0.32, 0.08, fid);
    }
    /* Two Verified Blue-and-Green Hard-Court Tennis Courts built 1:1 directly from REAL OSM polygons w1321788282 & w1321788283 (ZERO overlap with roads or duplicate hoops!) */
    { const matCourtBlu = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x26548a, roughness: 0.78, metalness: 0.02 }), 'snCtBlu', { scale: 0.42, wetK: 0.24 });
      const matCourtGrn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2a6640, roughness: 0.80, metalness: 0.02 }), 'snCtGrn', { scale: 0.42, wetK: 0.24 });
      for (const tcId of ['w1321788282', 'w1321788283']) {
        const aRec = (REC.a || []).find(a => a.id === tcId);
        if (!aRec || !aRec.r?.[0]) continue;
        const tRing = orient(aRec.r.map(pts2))[0];
        const [tcx, tcz] = centroid(tRing);
        let bestL = 0, bestA = 0;
        for (const eT of edges(tRing, 2)) {
          if (eT.l > bestL) { bestL = eT.l; bestA = Math.atan2(eT.b[1] - eT.a[1], eT.b[0] - eT.a[0]); }
        }
        const oT = frame(tcx, tcz, bestA);
        let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
        for (const pt of tRing) {
          const dx = pt[0] - tcx, dz = pt[1] - tcz;
          const u = dx * oT.u[0] + dz * oT.u[1], v = dx * oT.v[0] + dz * oT.v[1];
          if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v;
        }
        const uM = (u0 + u1) * 0.5, vM = (v0 + v1) * 0.5;
        const cLen = Math.min(23.77, Math.max(18.0, (u1 - u0) - 4.0));
        const cWid = Math.min(10.97, Math.max(9.2, (v1 - v0) - 3.6));
        /* Grounded forest-green surround following exact OSM polygon, embedded -0.15 m */
        LMK.put(matCourtGrn, ext([tRing], -0.15, 0.21), fid);
        /* Crisp royal-blue playing rectangle + white regulation lines + net centered inside OSM polygon */
        LMK.put(matCourtBlu, box(oT, uM, vM, 0.215, cLen, 0.03, cWid), fid);
        for (const ds of [-cWid * 0.5, cWid * 0.5]) LMK.put(matWhite, box(oT, uM, vM + ds, 0.245, cLen, 0.02, 0.10), fid);
        for (const du of [-cLen * 0.5, -cLen * 0.27, cLen * 0.27, cLen * 0.5]) LMK.put(matWhite, box(oT, uM + du, vM, 0.245, 0.10, 0.02, cWid), fid);
        LMK.put(matWhite, box(oT, uM, vM, 0.245, cLen * 0.54, 0.02, 0.08), fid);
        LMK.put(matIron,  box(oT, uM, vM, 0.24, 0.06, 0.96, cWid + 1.4), fid);
        LMK.put(matWhite, box(oT, uM, vM, 1.18, 0.08, 0.08, cWid + 1.4), fid);
        /* Clean single perimeter chain-link fence posts strictly on OSM polygon corners/edges */
        for (const eT of edges(tRing, 4)) {
          for (let s = 0; s <= eT.l; s += 5.0) {
            const [px, pz] = eT.fr.P(s, 0);
            LMK.put(matIron, cyl(px, pz, 0.18, 3.0, 0.055, 0.055, 5), fid);
          }
        }
      }
    }
    /* Formal Circular Fountain Courtyard LOCKED 1:1 to real OSM fountain w201190626 ([-563.0, -1642.0]) inside w28706214 + Sub-Road Paved Campus Hardscape! */
    { const fx = -563.0, fz = -1642.0;
      const fCt = frame(fx, fz, -0.10);
      /* Sub-road dark-asphalt & granite campus hardscape (yTop = 0.145 m -> strictly BELOW 0.24..0.28 m OSM roads, ZERO overlap/Z-fight, eliminates bare green grass!) */
      LMK.put(matConcLot,   new THREE.BoxGeometry(66.0, 0.295, 86.0).translate(-612.0, -0.002, -1644.0), fid); // VIP parking ring under real OSM aisles w201190462/493/1452665149!
      LMK.put(matPadLight,  new THREE.BoxGeometry(92.0, 0.295, 118.0).translate(-548.0, -0.002, -1635.0), fid); // Gedung I, II & Setkab paved campus forecourt
      LMK.put(matConcLot,   new THREE.BoxGeometry(44.0, 0.295, 72.0).translate(-506.0, -0.002, -1527.0), fid); // OSM parking lot w1452665153 base pad
      /* Manicured raised emerald garden parterre (w28706214: x=-578..-547, z=-1664..-1620) with granite cross-walkways & white fountain at exact OSM [-563, -1642]! */
      LMK.put(matLawn,      box(fCt, 0, 0, 0.148, 28.0, 0.04, 40.0), fid);
      LMK.put(monasPlazaMat,box(fCt, 0, 0, 0.175, 28.6, 0.04, 3.8), fid);
      LMK.put(monasPlazaMat,box(fCt, 0, 0, 0.175, 3.8, 0.04, 40.6), fid);
      LMK.put(monasPlazaMat,cyl(fx, fz, 0.16, 0.08, 8.8, 8.8, 24), fid);
      LMK.put(matAndesite,  cyl(fx, fz, 0.22, 0.44, 4.6, 4.8, 24), fid);
      LMK.put(matWhite,     cyl(fx, fz, 0.64, 0.22, 4.4, 4.4, 24), fid);
      LMK.put(matBlueGls,   cyl(fx, fz, 0.62, 0.12, 3.9, 3.9, 20), fid);
      LMK.put(matWhite,     cyl(fx, fz, 0.70, 1.65, 0.52, 0.32, 10), fid);
      LMK.put(matWhite,     cyl(fx, fz, 2.12, 0.32, 1.55, 0.58, 14), fid);
      LMK.put(matWhite,     cyl(fx, fz, 2.42, 0.92, 0.20, 0.07, 8), fid);
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI * 0.5 + Math.PI * 0.25;
        const bx = fx + Math.cos(a) * 7.6, bz = fz + Math.sin(a) * 7.6;
        LMK.put(woodLM,   box(frame(bx, bz, -a), 0, 0, 0.48, 2.0, 0.10, 0.56), fid);
        LMK.put(matWhite, box(frame(bx, bz, -a), -0.78, 0, 0.20, 0.16, 0.32, 0.52), fid);
        LMK.put(matWhite, box(frame(bx, bz, -a),  0.78, 0, 0.20, 0.16, 0.32, 0.52), fid);
        if (ctx.WORLD_ANCHORS?.seats) ctx.WORLD_ANCHORS.seats.push({ x: bx, y: 0.24, z: bz, yaw: -a, kind: 'bench', occ: -1 });
      }
      /* Strictly Road-Clear Official Ministerial Sedans & Buses parked ONLY between real OSM parking aisles (guarded by ctx.roadNear & ctx.inBld -> ZERO road overlap!) */
      const carMats = [matCarBlk, matCarBlk, matCarSlv, matCarGrey, matCarBlk, matCarBlu];
      const putOfficialVeh = (vx, vz, yaw, isBus, idx) => {
        if (ctx.roadNear?.(vx, vz, -1, isBus ? 3.2 : 2.2) || ctx.inBld?.(vx, vz, 1.8)) return;
        const fc = frame(vx, vz, yaw);
        if (isBus) {
          LMK.put(matBusCream, box(fc, 0, 0, 0.38, 8.6, 1.58, 2.38), fid);
          LMK.put(matDarkGls,  box(fc, 0.12, 0, 1.74, 8.0, 0.96, 2.40), fid);
          LMK.put(matWhite,    box(fc, 0, 0, 2.68, 8.4, 0.24, 2.32), fid);
        } else {
          const cm = carMats[idx % carMats.length];
          LMK.put(cm,         box(fc, 0, 0, 0.24, 4.45, 0.68, 1.84), fid);
          LMK.put(matDarkGls, box(fc, -0.16, 0, 0.88, 2.38, 0.52, 1.64), fid);
          LMK.put(cm,         box(fc, -0.16, 0, 1.38, 2.08, 0.10, 1.56), fid);
        }
      };
      /* 1) VIP Parking Ring bays strictly between OSM aisles w201190462 (-1627), w201190493 (-1639), w1452665149 (-1652), w201190458 (-1668) */
      for (let ci = 0; ci < 9; ci++) {
        putOfficialVeh(-634 + ci * 5.2, -1633.0, Math.PI * 0.5, false, ci);
        putOfficialVeh(-634 + ci * 5.2, -1645.5, Math.PI * 0.5, false, ci + 3);
        putOfficialVeh(-628 + ci * 5.2, -1661.5, Math.PI * 0.5, ci < 3, ci + 6);
        putOfficialVeh(-628 + ci * 5.2, -1616.5, Math.PI * 0.5, false, ci + 9);
      }
      /* 2) Staff Parking Lot w1452665153 bays strictly clear of OSM aisles w594008582 & w594008580 */
      for (let ci = 0; ci < 8; ci++) {
        putOfficialVeh(-522.0, -1556.0 + ci * 6.2, 0.08, false, ci + 1);
        putOfficialVeh(-503.5, -1556.0 + ci * 6.2, 0.08, false, ci + 4);
      }
      /* Formal Wrought-Iron & Gold-Spear Entrance Gate across Jl. Veteran IV (sv_setneg_utama_vet.png Apr 2025!) */
      const fVet4 = frame(-488.5, -1742.5, -0.11);
      for (const sd of [-1, 1]) {
        LMK.put(matWhite, box(fVet4, sd * 5.8, 0, -0.12, 0.92, 3.15, 0.92), fid);
        LMK.put(matCream, box(fVet4, sd * 5.8, 0, 3.00, 1.08, 0.22, 1.08), fid);
      }
      /* LUSH KEMENSETNEG PARKLAND FOREST (85+ layered tropical trees guarded strictly against roads & buildings, rPad = 0 so crowns are NOT deleted by Stage-1 filter!) */
      if (ctx.state?.EXTRA_TREES) {
        const setnegTrees = [
          [-664, -1712, 'angsana', 1.16], [-658, -1688, 'mahoni', 1.12],  [-652, -1662, 'trembesi', 1.18],
          [-648, -1636, 'angsana', 1.14], [-644, -1608, 'mahoni', 1.12],  [-640, -1580, 'trembesi', 1.16],
          [-638, -1554, 'angsana', 1.12], [-630, -1494, 'ketapang_tier', 1.08], [-622, -1472, 'angsana', 1.14],
          [-610, -1452, 'trembesi', 1.18],[-596, -1440, 'mahoni', 1.12],  [-578, -1426, 'angsana', 1.14],
          [-560, -1416, 'trembesi', 1.16],[-542, -1408, 'mahoni', 1.10],  [-524, -1402, 'ketapang_tier', 1.06],
          [-636, -1696, 'mahoni', 1.10],  [-626, -1706, 'angsana', 1.12], [-634, -1596, 'ketapang_tier', 1.08],
          [-624, -1586, 'trembesi', 1.14],[-614, -1536, 'angsana', 1.10], [-608, -1502, 'mahoni', 1.10],
          [-612, -1478, 'tabebuya', 0.98],[-596, -1470, 'ketapang_tier', 1.08], [-584, -1458, 'angsana', 1.12],
          [-602, -1454, 'palem', 1.00],   [-586, -1442, 'palem', 0.98],   [-568, -1434, 'tabebuya_yel', 0.96],
          [-534, -1434, 'angsana', 1.12], [-518, -1446, 'ketapang_tier', 1.06], [-514, -1416, 'palem', 0.98],
          [-538, -1462, 'mahoni', 1.08],  [-522, -1468, 'angsana', 1.10], [-512, -1474, 'ketapang_tier', 1.04],
          [-616, -1678, 'ketapang_tier', 1.06], [-604, -1682, 'angsana', 1.12], [-594, -1678, 'mahoni', 1.08],
          [-584, -1600, 'trembesi', 1.14],[-598, -1594, 'angsana', 1.10], [-610, -1584, 'glodokan', 0.98],
          [-578, -1578, 'ketapang_tier', 1.06], [-564, -1546, 'glodokan', 0.98], [-542, -1546, 'palem', 0.96],
          [-560, -1494, 'tabebuya', 0.96],[-542, -1494, 'palem', 0.96],   [-528, -1494, 'ketapang_tier', 1.04],
          [-574, -1658, 'palem', 0.98],   [-574, -1626, 'palem', 0.98],   [-550, -1658, 'palem', 0.98],
          [-550, -1626, 'palem', 0.98],   [-563, -1662, 'tabebuya', 0.94],[-563, -1622, 'tabebuya_yel', 0.94],
          [-648, -1744, 'angsana', 1.14], [-624, -1744, 'mahoni', 1.10],  [-598, -1744, 'trembesi', 1.16],
          [-572, -1746, 'angsana', 1.12], [-544, -1748, 'ketapang_tier', 1.08], [-518, -1750, 'glodokan', 0.98],
          [-474, -1752, 'angsana', 1.10], [-446, -1758, 'trembesi', 1.16],[-420, -1762, 'ketapang_tier', 1.08],
          [-348, -1768, 'angsana', 1.12], [-322, -1770, 'trembesi', 1.16],[-296, -1772, 'mahoni', 1.10],
          [-268, -1774, 'angsana', 1.12], [-252, -1776, 'ketapang_tier', 1.06],
        ];
        for (const [tx, tz, sp, sc] of setnegTrees) {
          if (ctx.roadNear?.(tx, tz, -1, 1.8) || ctx.inBld?.(tx, tz, 1.8)) continue;
          ctx.state.EXTRA_TREES.push([tx, tz, sp, sc, 0]);
        }
      }
    }
    putStreetLamp(cx + 26, cz + 24, -Math.PI * 0.5, false, 6.8);
    putStreetLamp(cx - 24, cz + 24,  Math.PI * 0.5, false, 6.8);
  });

  /* Helper for Kemensetneg Modernist White Flat-Roof Solar Buildings (Gedung I & Gedung II — verified gmaps_sat_istana.png!) */
  const buildSetnegModernSolar = (id, H, opts = {}) => {
    addDet(id, ({ fid, ring, o, cx, cz, scaleR }) => {
      const flH = 3.55;
      const gRing = (insetRing && insetRing(ring, 0.55)) || scaleR(ring, 0.968);
      LMK.put(matAndesite, ext([scaleR(ring, 1.005)], -0.18, 1.45), fid);
      LMK.put(matDarkGls,  ext([gRing], 1.45, H - 0.95), fid);
      /* Cantilevered horizontal white tropical sun-breaker ledges per floor */
      for (let y = 1.45; y < H - 1.1; y += flH) {
        LMK.put(matWhite, ext([scaleR(ring, 1.004)], y, y + 1.18), fid);
        LMK.put(matCream, ext([scaleR(ring, 1.014)], y + 1.12, y + 1.32), fid);
      }
      /* Crisp vertical precast structural piers */
      for (const e of edges(ring, 6)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.0; s < e.l - 1.4; s += 3.6) {
          LMK.put(matWhite, box(e.fr, s, -0.24 * outS, 1.45, 0.54, H - 2.35, 0.48), fid);
        }
      }
      /* Flat recessed dark waterproof roof + hollow white parapet + REAL multi-row rooftop Solar PV Arrays (gmaps_sat_istana.png!) */
      putMatteRoof(ring, o, H, matWhite, fid, { parH: 1.05, thick: 0.95, mepH: 1.65, noMep: true });
      const uSpan = (o.u1 - o.u0) * 0.72, vSpan = (o.v1 - o.v0) * 0.68;
      const uMid = (o.u0 + o.u1) * 0.5, vMid = (o.v0 + o.v1) * 0.5;
      const nRows = Math.max(2, Math.min(6, Math.floor(vSpan / 4.2)));
      const rowStep = vSpan / Math.max(1, nRows);
      for (let ri = 0; ri < nRows; ri++) {
        const dv = vMid - vSpan * 0.5 + (ri + 0.5) * rowStep;
        LMK.put(matAlu,   box(o, uMid, dv, H + 0.08, uSpan, 0.14, 2.2), fid);
        LMK.put(matSolar, box(o, uMid, dv, H + 0.22, uSpan - 0.3, 0.10, 2.05), fid);
      }
      if (opts.canopyDir) {
        const fe = pickFacingEdge(ring, cx, cz, opts.canopyDir[0], opts.canopyDir[1], 10);
        if (fe) {
          const cf = frame(fe.mx + fe.ox * 3.8, fe.mz + fe.oz * 3.8, Math.atan2(fe.oz, fe.ox));
          LMK.put(matWhite,   box(cf, 0, 0, 4.15, 7.2, 0.48, 12.6), fid);
          LMK.put(matDarkGls, box(cf, -0.2, 0, 4.62, 6.4, 0.08, 11.4), fid);
          for (const dv of [-5.2, 5.2]) {
            const [px, pz] = cf.P(2.8, dv);
            LMK.put(matWhite, cyl(px, pz, -0.12, 4.30, 0.24, 0.22, 8), fid);
          }
        }
      }
    });
  };
  /* Gedung Utama Kemensetneg (w1452665138, east of Jl. Veteran IV): dark charcoal/slate hip roof (NOT bright orange!), colonnade & 3D signage! */
  buildHeritageVilla('w1452665138', 15.5, matWhite, matRoofDk, { rise: 4.2, label: 'SEKRETARIAT NEGARA RI', labelDir: [-1, 0], labelSize: 0.92 });
  /* Gedung I & II Kemensetneg (w28706191, w28706209): verified flat-roofed white modernist buildings with rooftop solar PV panels! */
  buildSetnegModernSolar('w28706191', 14.8, { canopyDir: [0, 1] });
  buildSetnegModernSolar('w28706209', 14.8, { canopyDir: [-1, 0] });
  buildCivicModern('w493617061',    12.5, matWhite, matBlueGls, { bay: 3.4, accentMat: matNavy, canopyDir: [1, 0] });
  /* Grha PPI (w493617064, Jl. Abdul Muis No. 6): verified 4-story colonial-heritage quadrangle with maroon-terracotta
     hipped quadrangle roof around central skylit atrium, Covare Cafe dark-steel-and-glass gabled east porch & steps! */
  addDet('w493617064', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 13.8;
    LMK.put(matAndesite, ext([scaleR(ring, 1.006)], -0.18, 1.35), fid);
    LMK.put(matDarkGls,  ext([scaleR(ring, 0.976)], 1.35, H - 1.0), fid);
    for (let y = 1.35; y < H - 1.0; y += 3.35) {
      LMK.put(matWhite, ext([scaleR(ring, 1.003)], y, y + 1.25), fid);
    }
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.8; s < e.l - 1.2; s += 3.4) {
        LMK.put(matWhite, box(e.fr, s, -0.28 * outS, 1.35, 0.66, H - 2.15, 0.52), fid);
      }
    }
    LMK.put(matCream,    ext([scaleR(ring, 1.016)], H - 1.0, H), fid);
    LMK.put(matMaroonRf, polyLimasan(ring, H, 4.2, 0.65, 11.5, 5), fid);
    /* Central recessed courtyard atrium & framed barrel-vault skylight matching Google Maps z20 satellite */
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    const atU = Math.max(16, (o.u1 - o.u0) * 0.44), atV = Math.max(8, (o.v1 - o.v0) * 0.34);
    LMK.put(matRoofDk,  box(o, uM, vM, H + 3.55, atU, 0.55, atV), fid);
    LMK.put(matBronze,  box(o, uM, vM, H + 4.02, atU + 0.5, 0.24, atV + 0.5), fid);
    LMK.put(matBlueGls, box(o, uM + atU * 0.10, vM, H + 4.22, atU * 0.56, 0.62, atV * 0.44), fid);
    for (let ru = -atU * 0.16; ru <= atU * 0.36; ru += 3.2) {
      LMK.put(matAlu, box(o, uM + ru, vM, H + 4.24, 0.14, 0.68, atV * 0.46), fid);
    }
    /* Mechanical louver deck on west half of central courtyard well */
    LMK.put(matAndesite, box(o, uM - atU * 0.26, vM, H + 4.10, atU * 0.26, 0.65, atV * 0.55), fid);
    /* Covare Cafe & Workspace dark-steel & glass gabled entrance porch + concrete steps facing East Jl. Abdul Muis */
    const eEast = pickFacingEdge(ring, cx, cz, 1, 0, 12);
    if (eEast) {
      const fCov = frame(eEast.mx + eEast.ox * 2.8, eEast.mz + eEast.oz * 2.8, Math.atan2(-eEast.ox, eEast.oz));
      LMK.put(matCurb,    box(fCov, -4.5, 0.0, -0.15, 8.8, 0.95, 5.2), fid);
      LMK.put(matCurb,    box(fCov, -4.5, 3.2, -0.15, 8.2, 0.65, 1.6), fid);
      LMK.put(matCurb,    box(fCov, -4.5, 4.3, -0.15, 7.6, 0.35, 1.1), fid);
      LMK.put(matDarkGls, box(fCov, -4.5, -0.3, 0.80, 6.8, 3.4, 4.0), fid);
      LMK.put(matIron,    box(fCov, -4.5, -0.3, 4.20, 7.4, 0.38, 4.6), fid);
      LMK.put(matBlueGls, box(fCov, -4.5, -0.3, 4.58, 5.8, 1.15, 3.8), fid);
      LMK.put(lbGlow,     box(fCov, -4.5, -0.3, 3.98, 5.4, 0.08, 3.2), fid);
    }
  });
  buildCivicModern('w493626355',    17.5, matCream, matDarkGls, { bay: 3.6, accentMat: matNavy, solar: true });
  buildHeritageVilla('w448433532',  12.0, matWhite, tileM, { rise: 3.4 });

  /* ============================================================================
     4) NORTH VETERAN / MABES TNI AD / KEMENDAGRI REAR GOVERNMENT BLOCK (15)
     ============================================================================ */
  buildHeritageVilla('w493611565', 12.5, matCream, tileM, { rise: 3.4 });
  buildCivicModern('w153748556',   28.0, matWhite, matDarkGls, { bay: 3.8, accentMat: matNavy, solar: true });
  buildCivicModern('w122152230',   42.0, matWhite, matBlueGls, { bay: 3.5, spH: 1.58, pilW: .74, pilD:.96, accentMat: matRoofDk, noMep:true });
  buildCivicModern('w292266497',   38.5, matWhite, matBlueGls, { bay: 3.6, accentMat: matNavy, solar: true, label: 'LAN RI', labelDir: [0, 1], labelMat: goldM, labelSize: 1.35 });
  buildCivicModern('w122152235',   21.0, matCream, matBlueGls, { bay: 3.6, accentMat: matNavy, solar: true });
  buildCivicModern('w121706058',   56.0, matWhite, matBlueGls, { bay: 4.0, accentMat: matNavy, solar: true });
  const veteran = { grey: matWallGrey, white: matWhite, cream: matCream, glass: matDarkGls, blue: matBlueGls,
    stone: matAndesite, alu: matAlu, roof: matRoofDk, walk: matCurb, soil: matLawn, tile: tileM };
  addDet('w493608112', b => veteranFrontage(ctx, b, veteran, 'krida'));
  addDet('w122152127', b => veteranFrontage(ctx, b, veteran, 'tower'));
  addDet('w493608148', b => veteranFrontage(ctx, b, veteran, 'low'));
  addDet('r7247047', b => veteranFrontage(ctx, b, veteran, 'court'));
  buildCivicMosque('w493611544',    9.5);
  buildCivicMosque('w493608089',    8.0);
  buildHeritageVilla('w157489872',  8.5, matWhite, matRoofDk, { rise: 2.15, inStep:5.5 });

  /* ============================================================================
     5) NE / EAST MERDEKA TIMUR: PERTAMINA ANNEX, PRAMUKA, KOSTRAD, SMPN 4, GAMBIR (10)
     ============================================================================ */
  /* Replaces giant ugly brown-grey slab (w328302014) at prominent Monas NE / Istiqlal / Jl. Perwira corner! */
  addDet('w328302014', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 16.5;
    LMK.put(matAndesite, ext([scaleR(ring, 1.005)], -0.18, 2.0), fid);
    LMK.put(matBlueGls,  ext([scaleR(ring, 0.980)], 2.0, H - 1.6), fid);
    for (let y = 2.0; y < H - 1.8; y += 3.6) {
      LMK.put(matWhite, ext([scaleR(ring, 1.002)], y, y + 1.35), fid);
    }
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.2; s < e.l - 1.6; s += 4.2) {
        LMK.put(matWhite, box(e.fr, s, -0.26 * outS, 2.0, 0.56, H - 3.4, 0.52), fid);
      }
    }
    /* Subtle corporate Pertamina red-blue-green horizontal architectural reveal under matte dark roof parapet */
    LMK.put(matNavy,  ext([scaleR(ring, 1.010)], H - 1.6, H - 0.95), fid);
    LMK.put(matRed,   ext([scaleR(ring, 1.012)], H - 0.95, H - 0.52), fid);
    LMK.put(matGreen, ext([scaleR(ring, 1.010)], H - 0.52, H - 0.12), fid);
    putMatteRoof(ring, o, H, matWhite, fid, { parH: 1.25, mepH: 2.2, solar: true });
    const eW = pickFacingEdge(ring, cx, cz, -1, 0, 12);
    if (eW) {
      put3DText(LMK, matWhite, 'PERTAMINA', eW.mx + eW.ox * 0.65, H - 1.5, eW.mz + eW.oz * 0.65, eW.ox, eW.oz, 1.35, 0.24, fid, 0.14, 0.10);
    }
  });
  /* Kwartir Nasional Gerakan Pramuka (w659012894) facing Jl. Medan Merdeka Timur */
  buildHeritageVilla('w659012894', 15.5, matCream, matBronze, { rise: 4.6, label: 'KWARNAS PRAMUKA', labelDir: [-1, 0], labelMat: goldM, labelSize: 1.05 });
  buildHeritageVilla('w659012892', 14.5, matCream, tileM, { rise: 3.8 });
  buildCivicModern('w490039539',   14.0, matWhite, matDarkGls, { bay: 4.0, accentMat: matBronze });
  buildHeritageVilla('w490039530', 11.5, matCream, tileM, { rise: 3.4 });
  buildHeritageVilla('w490039538',  8.5, matWhite, tileM, { rise: 2.8 });
  buildHeritageVilla('w492893384', 11.0, matCream, matBronze, { rise: 3.2 });
  buildCivicModern('w499209522',    8.0, matWhite, matBlueGls, { bay: 3.4, noMep: true });
  buildHeritageVilla('w155110690', 12.5, matWhite, tileM, { rise: 3.6, label: 'SMPN 4 JAKARTA', labelDir: [0, -1], labelSize: 0.90 });

  /* Stasiun Gambir West Entry & Ticketing Pavilion (w1160795929) matching Gambir emerald-sage roof */
  addDet('w1160795929', ({ fid, ring, o }) => {
    const H = 5.4;
    LMK.put(monasPlazaMat, ext([ring], -0.18, 0.35), fid);
    LMK.put(matBlueGls,    ext([insetRing ? (insetRing(ring, 0.45) || ring) : ring], 0.35, H - 0.8), fid);
    LMK.put(matWhite,      ext([ring], H - 0.85, H - 0.15), fid);
    LMK.put(matEmerald,    polyLimasan(ring, H - 0.15, 2.2, 0.35, 3.2, 4), fid);
    LMK.put(lbGlow,        box(o, (o.u0 + o.u1) * 0.5, (o.v0 + o.v1) * 0.5, H - 0.95, Math.max(3, (o.u1 - o.u0) * 0.72), 0.10, Math.max(3, (o.v1 - o.v0) * 0.72)), fid);
  });

  /* ============================================================================
     6) WEST REAR ABDUL MUIS / BUDI KEMULIAAN SUPERBLOCK (8 buildings)
     ============================================================================ */
  buildCivicModern('w122152095', 42.0, matCream, matBlueGls, { bay: 4.0, accentMat: matRoofDk, solar: true });
  buildCivicModern('w122152198', 42.0, matWhite, matDarkGls, { bay: 4.0, accentMat: matNavy, solar: true });
  buildCivicModern('w122152124', 42.0, matCream, matBlueGls, { bay: 3.8, accentMat: matBronze, solar: true });
  /* Wisma BSG (w121716561, Jl. Abdul Muis No. 40 — 12F / 42m Sculptural Stepped-Back Terraced Corporate Tower!):
     True receding terraced massing stepping back away from Jl. Abdul Muis (sewakantorjakarta.asia + sat_south_komdigi_bsg.png!),
     warm cream-beige travertine piers + sparkling cyan-blue curtain wall + sky-terrace planters + curved porte-cochere + striped parking! */
  addDet('w121716561', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 42.0;
    const gRing = (insetRing && insetRing(ring, 0.52)) || scaleR(ring, 0.972);
    const matCyanGls = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x3b8ab8, roughness: 0.06, metalness: 0.16, ...w1PO }), 'bsgCynGls', { floorH: 3.4, bayW: 2.0, envBoost: 1.95, nightLit: 1.25 });
    const matRoofLt  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.78, metalness: 0.05 }), 'bsgRfLt', { scale: 0.42, wetK: 0.24 });
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    /* 1) Wide 4-story Travertine & Cyan-Glass Base Podium (0..14.8 m) following exact OSM footprint */
    LMK.put(matAndesite, ext([scaleR(ring, 1.006)], -0.18, 3.4), fid);
    LMK.put(matCyanGls,  ext([gRing], 3.4, 14.8), fid);
    for (const y of [3.4, 7.0, 10.6, 14.0]) LMK.put(matCream, ext([scaleR(ring, 1.006)], y, y + 1.05), fid);
    LMK.put(matRoofLt,   ext([ring], 14.5, 14.9), fid);
    /* Podium green landscaped sky-terrace on east shoulder overlooking Jl. Abdul Muis */
    LMK.put(matLawn,     box(o, uM + uS * 0.24, vM, 14.92, uS * 0.28, 0.22, vS * 0.72), fid);
    /* 2) Sculptural Stepped-Back Mid Tower (14.8..29.6 m, receding cleanly west of podium!) */
    const uMid = uM - uS * 0.06;
    LMK.put(matCyanGls,  box(o, uMid, vM, 14.8, uS * 0.78, 14.8, vS * 0.86), fid);
    for (let y = 14.8; y < 29.6; y += 3.5) LMK.put(matCream, box(o, uMid, vM, y, uS * 0.80, 1.02, vS * 0.88), fid);
    for (let dv = -vS * 0.36; dv <= vS * 0.36; dv += 5.4) {
      LMK.put(matCream, box(o, uMid + uS * 0.40, vM + dv, 14.8, 0.75, 14.8, 0.72), fid);
      LMK.put(matCream, box(o, uMid - uS * 0.40, vM + dv, 14.8, 0.75, 14.8, 0.72), fid);
    }
    LMK.put(matRoofLt,   box(o, uMid, vM, 29.4, uS * 0.78, 0.38, vS * 0.86), fid);
    /* 3) Upper Receding Crown Tier (29.6..42.0 m) + cantilevered travertine cornice + light-grey chiller deck! */
    const uTop = uM - uS * 0.14;
    LMK.put(matCyanGls,  box(o, uTop, vM, 29.6, uS * 0.56, 12.4, vS * 0.74), fid);
    for (let y = 29.6; y < 41.5; y += 3.5) LMK.put(matCream, box(o, uTop, vM, y, uS * 0.58, 1.05, vS * 0.76), fid);
    LMK.put(matCream,    box(o, uTop, vM, 41.4, uS * 0.62, 1.15, vS * 0.80), fid);
    LMK.put(matRoofLt,   box(o, uTop, vM, 42.4, uS * 0.56, 0.25, vS * 0.74), fid);
    /* Screened louvered rooftop HVAC chillers & twin circular cooling drums (ZERO black cube!) */
    for (const dv of [-3.2, 3.2]) {
      LMK.put(matWhite, cyl(...o.P(uTop - 2.0, vM + dv), 42.6, 2.4, 1.8, 1.9, 12), fid);
      LMK.put(matRoofDk, cyl(...o.P(uTop - 2.0, vM + dv), 45.0, 0.25, 1.35, 1.35, 12), fid);
    }
    LMK.put(matCream,    box(o, uTop + 4.5, vM, 42.6, 5.2, 2.2, 6.8), fid);
    const eE = pickFacingEdge(ring, cx, cz, 1, 0, 10);
    if (eE) {
      put3DText(LMK, goldM, 'WISMA BSG', eE.mx + eE.ox * 0.92, 14.35, eE.mz + eE.oz * 0.92, eE.ox, eE.oz, 1.25, 0.24, fid, 0.12, 0.10);
      /* Grand east glass-and-steel porte-cochere drop-off + paved granite arrival plaza + striped bays + totem sign! */
      const fC = frame(eE.mx + eE.ox * 5.0, eE.mz + eE.oz * 5.0, Math.atan2(-eE.ox, eE.oz));
      LMK.put(monasPlazaMat, box(fC, 0, 1.8, -0.15, Math.min(34.0, eE.l * 0.85), 0.295, 14.5), fid);
      LMK.put(matCream,      box(fC, 0, -1.8, 4.45, 16.5, 0.56, 6.8), fid);
      LMK.put(matCyanGls,    box(fC, 0, -1.8, 4.98, 15.2, 0.14, 5.8), fid);
      LMK.put(lbGlow,        box(fC, 0, -1.8, 4.35, 13.8, 0.08, 4.6), fid);
      for (const du of [-6.8, 0, 6.8]) LMK.put(matCream, cyl(...fC.P(du, 1.1), 0.14, 4.35, 0.26, 0.22, 8), fid);
      LMK.put(matAndesite, box(fC, -11.5, 7.6, -0.14, 4.4, 2.55, 0.82), fid);
      const [tx, tz] = fC.P(-11.5, 8.05);
      put3DText(LMK, goldM, 'WISMA BSG', tx, 1.45, tz, eE.ox, eE.oz, 0.42, 0.08, fid);
      for (let ci = 0; ci < 4; ci++) {
        LMK.put(matWhite, box(fC, -6.7 + ci * 4.4, 5.2, 0.15, 0.12, 0.02, 4.8), fid);
        const [vx, vz] = fC.P(-4.5 + ci * 4.4, 5.2);
        if (!ctx.roadNear?.(vx, vz, -1, 2.2) && !ctx.inBld?.(vx, vz, 1.6)) {
          const fv = frame(vx, vz, fC.a + Math.PI * 0.5);
          LMK.put(ci % 2 === 0 ? matCarBlk : matCarSlv, box(fv, 0, 0, 0.20, 4.4, 0.66, 1.82), fid);
          LMK.put(matDarkGls, box(fv, -0.14, 0, 0.84, 2.35, 0.50, 1.62), fid);
        }
      }
      for (let du = -14; du <= 14; du += 5.6) {
        if (Math.abs(du) < 4.0) continue;
        LMK.put(matCream, box(fC, du, 7.8, -0.14, 0.54, 2.45, 0.54), fid);
        LMK.put(matIron,  box(fC, du + 2.8, 7.8, 0.50, 5.0, 1.65, 0.08), fid);
      }
      LMK.put(matCream,  box(fC, 12.2, 7.4, -0.14, 2.8, 2.75, 2.6), fid);
      LMK.put(matRoofDk, box(fC, 12.2, 7.4, 2.60, 3.2, 0.34, 3.0), fid);
    }
  });
  buildCivicModern('w492941896', 35.0, matWhite, matDarkGls, { bay: 3.6, accentMat: matRoofDk, solar: true, label: 'DITJEN RENHAN', labelDir: [0, -1], labelMat: goldM, labelSize: 1.15 });
  /* Graha Motor City & BCA KCP Abdul Muis (w121716573, Jl. Abdul Muis No. 24–26 — 1:1 gmaps3d_sw_look_ne.png!):
     Matte cool-grey Galvalume standing-seam gabled hall + ridge ribs + blue BCA KCP corner sign + striped customer parking! */
  addDet('w121716573', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 10.6;
    const gRing = (insetRing && insetRing(ring, 0.48)) || scaleR(ring, 0.975);
    const matGalvalume = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.78, metalness: 0.10 }), 'mcGalv', { scale: 0.40, wetK: 0.22 });
    LMK.put(matAndesite, ext([scaleR(ring, 1.005)], -0.18, 0.85), fid);
    LMK.put(matBlueGls,  ext([gRing], 0.85, H - 1.8), fid);
    LMK.put(matWhite,    ext([ring], 4.8, 5.75), fid);
    LMK.put(matWhite,    ext([scaleR(ring, 1.008)], H - 1.8, H), fid);
    LMK.put(matRed,      ext([scaleR(ring, 1.014)], H - 1.05, H - 0.55), fid);
    LMK.put(matNavy,     ext([scaleR(ring, 1.014)], H - 0.55, H - 0.12), fid);
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.4; s += 5.5) {
        LMK.put(matWhite, box(e.fr, s, -0.22 * outS, 0.85, 0.52, H - 2.4, 0.44), fid);
      }
    }
    /* Matte Galvalume standing-seam hipped steel hall roof + central ridge vent monitor (gmaps3d_sw_look_ne.png!) */
    LMK.put(matGalvalume, polyLimasan(ring, H - 0.05, 3.0, 0.42, 3.8, 4), fid);
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matWhite, box(o, uM, vM, H + 2.85, Math.max(12, (o.u1 - o.u0) * 0.58), 0.55, 2.2), fid);
    const eE = pickFacingEdge(ring, cx, cz, 1, 0, 12);
    if (eE) {
      put3DText(LMK, matWhite, 'GRAHA MOTOR CITY', eE.mx + eE.ox * 0.85, H - 0.85, eE.mz + eE.oz * 0.85, eE.ox, eE.oz, 0.92, 0.18, fid, 0.12, 0.08);
      /* Blue BCA KCP Abdul Muis corner bank fascia & pylon at NE corner (verified gmaps3d_sw_look_ne.png!) */
      const fM = frame(eE.mx + eE.ox * 2.4, eE.mz + eE.oz * 2.4, Math.atan2(-eE.ox, eE.oz));
      LMK.put(matNavy,     box(fM, -16.0, -1.6, 5.1, 8.8, 1.35, 0.35), fid);
      const [bx, bz] = fM.P(-16.0, -1.35);
      put3DText(LMK, matWhite, 'BCA', bx, 5.5, bz, eE.ox, eE.oz, 0.72, 0.14, fid);
      LMK.put(matPadLight, box(fM, 0, 2.2, -0.15, Math.min(44.0, eE.l * 0.84), 0.295, 9.6), fid);
      LMK.put(matRoofDk,   box(fM, 0, -0.8, 4.65, 20.0, 0.45, 4.2), fid);
      LMK.put(matRed,      box(fM, 0,  1.35, 4.65, 20.0, 0.36, 0.18), fid);
      for (const du of [-8.5, -2.8, 2.8, 8.5]) LMK.put(matWhite, cyl(...fM.P(du, 1.1), 0.14, 4.55, 0.18, 0.16, 6), fid);
      for (let ci = 0; ci < 5; ci++) {
        LMK.put(matWhite, box(fM, -14.8 + ci * 6.0, 4.4, 0.15, 0.12, 0.02, 4.6), fid);
        const [vx, vz] = fM.P(-12.0 + ci * 6.0, 4.4);
        if (!ctx.roadNear?.(vx, vz, -1, 2.4) && !ctx.inBld?.(vx, vz, 1.6)) {
          const fv = frame(vx, vz, fM.a + Math.PI * 0.5);
          LMK.put(ci % 3 === 0 ? matCarRed : ci % 3 === 1 ? matCarSlv : matCarBlk, box(fv, 0, 0, 0.20, 4.35, 0.65, 1.80), fid);
          LMK.put(matDarkGls, box(fv, -0.14, 0, 0.83, 2.30, 0.48, 1.60), fid);
        }
      }
      LMK.put(matWhite, box(fM, 17.5, 4.6, -0.14, 2.6, 2.65, 2.4), fid);
      LMK.put(matRed,   box(fM, 17.5, 4.6, 2.50, 3.0, 0.30, 2.8), fid);
    }
  });
  buildCivicModern('w655904973', 12.0, matWhite, matDarkGls, { bay: 3.8, accentMat: matNavy });
  /* Masjid Rihlatul Jannah (w1544856686 — 1:1 sat_indosat_sapta_polkam.png!):
     Clean contemporary light-cream flat-parapet rectangular mosque pavilion between Indosat & Sapta Pesona
     with recessed arched glazing, shaded entrance verandah, clerestory roof lantern & framing palms (NO fake green dome!) */
  addDet('w1544856686', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 6.8;
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matAndesite, ext([scaleR(ring, 1.012)], -0.15, 0.75), fid);
    LMK.put(matDarkGls,  ext([scaleR(ring, 0.965)], 0.75, H - 1.1), fid);
    LMK.put(matWhite,    ext([scaleR(ring, 1.005)], 0.75, 1.65), fid);
    LMK.put(matWhite,    ext([scaleR(ring, 1.008)], H - 1.35, H + 0.12), fid);
    for (const e of edges(ring, 5)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      const nC = Math.max(3, Math.round(e.l / 3.8));
      for (let k = 0; k <= nC; k++) LMK.put(matWhite, box(e.fr, (k / nC) * e.l, -0.22 * outS, 0.75, 0.44, H - 1.85, 0.44), fid);
    }
    const rIn = (insetRing && insetRing(ring, 1.1)) || scaleR(ring, 0.88);
    LMK.put(monasMarble, ext([rIn], H - 0.15, H + 0.18), fid);
    LMK.put(matWhite,    ext([scaleR(ring, 1.012), rIn.slice().reverse()], H, H + 0.92), fid);
    LMK.put(matWhite,    box(o, uM, vM, H + 0.18, 9.5, 1.35, 6.2), fid);
    LMK.put(matDarkGls,  box(o, uM, vM, H + 0.55, 9.6, 0.65, 6.3), fid);
    LMK.put(goldM,       cyl(cx, cz, H + 1.55, 1.8, 0.12, 0.04, 6), fid);
  });

  /* ============================================================================
     7) TRANSFORM GIANT EMPTY BARE PARKING LOTS & FORECOURTS INTO LIVING CAMPUSES
     ============================================================================ */
  const carPalette = [matCarBlk, matCarSlv, matWhite, matCarBlu];

  /* 7A) PETOJO SELATAN / GRHA PPI / AROEM RESTO / KAMPUNG KECIL PARKING CAMPUS & URBAN SITE
         Reconstructs exact real-world compound (verified Google Maps Sat z20 & Apr 2025 Street View):
         - True 3D weathered warm-grey masonry dividing wall replacing paper-thin white OSM BAR #36
         - Exact polygon-conforming concrete parking decks (w1434974438 north bus/service lot & w1434974439 south commercial lot)
         - Programmatic clearance checks vs ALL OSM buildings, service roads (w1369613254–56, w636805040, w674374063) & major streets
         - Grha PPI north interlocking conblock plaza, east green lawn + 3D GRHA PPI sign, south dark-asphalt shaded inner lot
         - Kampung Kecil SW dining pavilions, Ayo Charge EV charging canopy, Aroem Resto patio canopy, 14 Jl. Abdul Muis boom gate,
           Kantor Seksi Dinas Kebersihan green-orange gate portal, & south Jl. Tanah Abang I galvanized mesh perimeter fence! */
  {
    const petojoCarPal = [matCarBlk, matCarSlv, matWhite, matCarGrey, matCarBlu, matCarRed];
    const pushShrub = (x, y, z, yaw, sx, sy, sz, r, g, b) => {
      if (typeof window !== 'undefined' && window.__EXTRA_SHRUBS) {
        window.__EXTRA_SHRUBS.push([x, y, z, yaw, sx, sy, sz, r, g, b]);
      }
    };
    const pushTree = (x, z, sp = 11, s1 = 0.88, s2 = 0.96, tier = 2) => {
      if (ctx.state?.EXTRA_TREES) ctx.state.EXTRA_TREES.push([x, z, sp, s1, s2, tier]);
    };

    /* Exact local OSM collision tables inside Petojo Selatan superblock [-880..-630, -1440..-1170] */
    const pBldgs = [];
    const pMajRoads = [];
    const pAllRoads = [];
    let arrivalWidth = 3.5; // conservative if street metadata was released
    if (REC?.b && pts2) {
      for (const b of REC.b) {
        if (!b?.r?.[0]) continue;
        const rg = pts2(b.r[0]);
        let hit = false;
        for (let i = 0; i < rg.length; i++) {
          const [px, pz] = rg[i];
          if (px >= -880 && px <= -630 && pz >= -1440 && pz <= -1170) { hit = true; break; }
        }
        if (hit) pBldgs.push(rg);
      }
    }
    if (REC?.r && pts2) {
      for (const r of REC.r) {
        if (!r?.p) continue;
        const pts = pts2(r.p);
        let hit = false;
        for (let i = 0; i < pts.length; i++) {
          const [px, pz] = pts[i];
          if (px >= -880 && px <= -630 && pz >= -1440 && pz <= -1170) { hit = true; break; }
        }
        if (!hit) continue;
        const hw = (r.w || 4) * 0.5;
        if (r.id === 'w1369613256') arrivalWidth = 2 * hw;
        pAllRoads.push([pts, hw]);
        if (r.c !== 'service' && r.c !== 'footway') pMajRoads.push([pts, hw]);
      }
    }

    const segDist = (px, pz, ax, az, bx, bz) => {
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      if (l2 < 1e-8) return Math.hypot(px - ax, pz - az);
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
      return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
    };
    const pip = (x, z, ring) => {
      let inside = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
        if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi)) inside = !inside;
      }
      return inside;
    };
    const distToPolylines = (x, z, list) => {
      let md = 1e9;
      for (let i = 0; i < list.length; i++) {
        const [pts, hw] = list[i];
        for (let k = 0; k < pts.length - 1; k++) {
          const d = segDist(x, z, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]) - hw;
          if (d < md) md = d;
        }
      }
      return md;
    };
    const distToBldgs = (x, z) => {
      let md = 1e9;
      for (let i = 0; i < pBldgs.length; i++) {
        const rg = pBldgs[i];
        if (pip(x, z, rg)) return -1;
        for (let k = 0; k < rg.length; k++) {
          const a = rg[k], b = rg[(k + 1) % rg.length];
          const d = segDist(x, z, a[0], a[1], b[0], b[1]);
          if (d < md) md = d;
        }
      }
      return md;
    };
    const wallRuns = [
      [[-830.5, -1283.9], [-780.5, -1273.5], [-740.5, -1265.5]],
      [[-730.0, -1263.4], [-684.5, -1254.5], [-666.0, -1252.0]],
    ];
    const distToWall = (x, z) => {
      let md = 1e9;
      for (const run of wallRuns) {
        for (let k = 0; k < run.length - 1; k++) {
          const d = segDist(x, z, run[k][0], run[k][1], run[k + 1][0], run[k + 1][1]);
          if (d < md) md = d;
        }
      }
      return md;
    };
    const mkPoly = (pts) => (orient ? orient([pts])[0] : pts);
    const putPad = (mat, pts, y0, y1) => {
      LMK.put(mat, ext([mkPoly(pts)], y0, y1), -1);
    };

    /* 1) SEAMLESS GROUND & COURTYARD HARDSCAPES (eradicating ALL muddy bare dirt & exposed GROUND_FRAG[8] stripes!) */
    const lot1Poly = [
      [-831.0, -1284.0], [-780.5, -1273.5], [-740.5, -1265.5], [-684.5, -1254.5],
      [-657.0, -1252.0], [-658.5, -1274.0], [-733.5, -1296.0], [-768.0, -1302.5],
      [-761.0, -1336.0], [-820.0, -1347.5], [-834.5, -1289.0],
    ];
    const lot2Poly = [
      [-825.0, -1282.8], [-780.5, -1273.5], [-740.5, -1265.5], [-684.5, -1254.5],
      [-655.5, -1251.5], [-657.5, -1211.0], [-666.5, -1188.5], [-699.5, -1198.5],
      [-755.0, -1216.0], [-800.0, -1230.5], [-831.0, -1240.5],
    ];
    const grhaSouthPoly = [
      [-762.5, -1338.5], [-686.0, -1348.5], [-671.5, -1342.0],
      [-669.5, -1298.0], [-733.5, -1296.0], [-768.0, -1302.5],
    ];
    const grhaNorthPoly = [
      [-831.5, -1410.5], [-691.0, -1418.0], [-679.0, -1348.0], [-820.0, -1347.5],
    ];
    const grhaEastLawnPoly = [
      [-689.5, -1385.5], [-679.5, -1384.5], [-672.5, -1348.0], [-684.5, -1348.5],
    ];
    const westYardPoly = [
      [-851.5, -1248.5], [-839.0, -1243.5], [-826.5, -1282.0], [-844.5, -1284.5],
    ];
    const westServicePoly = [
      [-851.0, -1308.0], [-831.0, -1303.5], [-834.5, -1288.0], [-844.5, -1284.5],
    ];

    /* Outer compound plazas strictly below street sidewalk (0.222m) & above GROUND_FRAG[8] (0.052m) */
    putPad(matConblock, grhaNorthPoly,    -0.15, 0.175);
    putPad(matAsph,     grhaSouthPoly,    -0.15, 0.185);
    putPad(matLawn,     grhaEastLawnPoly, -0.15, 0.195);
    putPad(matConcLot,  westServicePoly,  -0.15, 0.175);
    putPad(matCurb,     westYardPoly,     -0.15, 0.225);
    putPad(matLawn, [
      [-849.5, -1250.2], [-840.2, -1245.8], [-828.6, -1280.4], [-843.2, -1282.6],
    ], -0.10, 0.260);
    /* Both main concrete parking decks (y = 0.215m: cleanly above 0.052m pa & cleanly below 0.302m service lanes!) */
    putPad(matConcLot, lot1Poly, -0.15, 0.215);
    putPad(matConcLot, lot2Poly, -0.15, 0.215);

    /* Distinct pale concrete maintenance pad tucked cleanly inside Lot 1 central loop (verified Sat z20 & Photo Sphere) */
    const lotYaw = 0.197; // Exact angle of BAR #36 & compound grid (+11.3 deg ESE, NOT -0.22!)
    const fPad1 = frame(-783.5, -1291.5, lotYaw);
    LMK.put(matPadLight, box(fPad1, 0, 0, 0.216, 24.5, 0.014, 8.8), -1);
    for (const ju of [-8.0, 0, 8.0]) {
      LMK.put(matAsph, box(fPad1, ju, 0, 0.225, 0.08, 0.010, 8.8), -1);
    }

    /* Linear dark-steel trench drain grates & weathered concrete expansion joints across both lots */
    const putTrenchDrain = (cx, cz, yaw, len) => {
      const fd = frame(cx, cz, yaw);
      LMK.put(matAndesite, box(fd, 0, 0, 0.216, len, 0.016, 0.56), -1);
      LMK.put(matIron,     box(fd, 0, 0, 0.220, len - 0.1, 0.018, 0.34), -1);
    };
    putTrenchDrain(-784.0, -1296.5, lotYaw, 34.0);
    putTrenchDrain(-732.0, -1236.0, lotYaw, 42.0);
    putTrenchDrain(-736.0, -1220.0, lotYaw, 36.0);
    /* Crisp concrete expansion-joint grid breaking up bare concrete sheen in Lot 1 & Lot 2 */
    const fGrid1 = frame(-792.0, -1312.0, lotYaw);
    for (let ju = -28; ju <= 28; ju += 9.5) {
      const [jx, jz] = fGrid1.P(ju, 0);
      if (pip(jx, jz, lot1Poly)) LMK.put(matAsph, box(fGrid1, ju, 0, 0.217, 0.08, 0.008, 42.0), -1);
    }
    const fGrid2 = frame(-734.0, -1236.0, lotYaw);
    for (let ju = -45; ju <= 45; ju += 11.0) {
      const [jx, jz] = fGrid2.P(ju, 0);
      if (pip(jx, jz, lot2Poly)) LMK.put(matAsph, box(fGrid2, ju, 0, 0.217, 0.08, 0.008, 38.0), -1);
    }

    /* 2) TRUE 3D ARCHITECTURAL DIVIDING WALL REPLACING PAPER-THIN WHITE OSM BAR #36
          Weathered warm-grey precast masonry panels, dark andesite plinth & coping cap, pilasters @ 4.5m,
          lush low hedge border, & clean 10.7m mid-east passage opening between Lot 1 and Lot 2! */
    for (const run of wallRuns) {
      for (let i = 0; i < run.length - 1; i++) {
        const [ax, az] = run[i], [bx, bz] = run[i + 1];
        const segL = Math.hypot(bx - ax, bz - az);
        const segAng = Math.atan2(bz - az, bx - ax);
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        const fw = frame(mx, mz, segAng);
        LMK.put(matAndesite, box(fw, 0, 0, -0.15, segL, 0.48, 0.34), -1);
        LMK.put(matWallGrey, box(fw, 0, 0,  0.33, segL, 1.32, 0.24), -1);
        LMK.put(matAndesite, box(fw, 0, 0,  1.65, segL + 0.08, 0.14, 0.34), -1);
        const nP = Math.max(2, Math.round(segL / 4.5));
        for (let p = 0; p <= nP; p++) {
          const u = -segL * 0.5 + (segL * p) / nP;
          LMK.put(matCurb,     box(fw, u, 0, -0.15, 0.42, 1.98, 0.42), -1);
          LMK.put(matAndesite, box(fw, u, 0,  1.83, 0.48, 0.10, 0.48), -1);
          if (p < nP) {
            const [hx, hz] = fw.P(u + (segL / nP) * 0.5, 0.52);
            if (distToPolylines(hx, hz, pAllRoads) > 1.8) {
              pushShrub(hx, 0.22, hz, segAng, 2.6, 0.62, 0.55, 0.18, 0.42, 0.15);
            }
          }
        }
      }
    }

    /* 3) LOT 1 — NORTH BUS & SERVICE PARKING YARD (strictly NORTH of BAR #36, aligned to +0.197 rad!) */
    const spotFree = (x, z, poly, roadPad = 3.1, bldPad = 2.4, wallPad = 2.8) =>
      pip(x, z, poly) &&
      distToPolylines(x, z, pAllRoads) >= roadPad &&
      distToBldgs(x, z) >= bldPad &&
      distToWall(x, z) >= wallPad;

    /* Charter buses / minibuses parked neatly in east & west columns of Lot 1 (verified Sat z20) */
    const fBus = frame(-775.5, -1319.5, lotYaw);
    let busIdx = 0;
    for (let dv = -11.5; dv <= 10.5; dv += 5.0) {
      const [bx, bz] = fBus.P(0, dv);
      if (spotFree(bx, bz, lot1Poly, 2.8, 2.2, 3.0)) {
        const bMat = (busIdx % 3 === 1) ? matWhite : matBusCream;
        LMK.put(matWhite, box(fBus, 0, dv - 2.4, 0.222, 10.8, 0.018, 0.14), -1);
        putVehicle(bx, bz, lotYaw, bMat, 0.215, true);
        busIdx++;
      }
    }
    /* West edge service bays & curbed green landscape strip along Kantor Kebersihan / PT Provis back edge */
    const fLot1W = frame(-822.5, -1312.0, lotYaw + Math.PI * 0.5);
    let l1w = 0;
    for (let du = -20.0; du <= 18.0; du += 3.8) {
      const [wx1, wz1] = fLot1W.P(du, 0);
      if (spotFree(wx1, wz1, lot1Poly, 2.8, 2.4, 3.0)) {
        LMK.put(matWhite,    box(fLot1W, du - 1.85, 0, 0.222, 0.13, 0.018, 4.9), -1);
        LMK.put(matAndesite, box(fLot1W, du, -2.05, 0.215, 1.80, 0.11, 0.20), -1);
        if ((l1w % 3) !== 1) {
          putVehicle(wx1, wz1, lotYaw, (l1w === 2 || l1w === 6) ? matBusCream : petojoCarPal[l1w % petojoCarPal.length], 0.215, l1w === 6);
        }
        l1w++;
      }
    }
    /* Service cars/vans along north-west edge of Lot 1 */
    const fLot1N = frame(-798.5, -1332.0, lotYaw);
    let l1c = 0;
    for (let du = -18.0; du <= 15.0; du += 3.4) {
      const [cx1, cz1] = fLot1N.P(du, 0);
      if (spotFree(cx1, cz1, lot1Poly, 2.8, 2.4, 3.0)) {
        LMK.put(matWhite,    box(fLot1N, du - 1.65, 0, 0.222, 0.13, 0.018, 4.9), -1);
        LMK.put(matAndesite, box(fLot1N, du, -2.05, 0.215, 1.85, 0.12, 0.22), -1);
        if ((l1c % 4) !== 2) {
          putVehicle(cx1, cz1, lotYaw + Math.PI * 0.5, petojoCarPal[l1c % petojoCarPal.length], 0.215, false);
        }
        l1c++;
      }
    }
    /* Lush border planter strip & shade trees framing Lot 1 NW edge near Masjid Al Mubaarok */
    for (const [tx, tz, sp] of [[-816.0, -1342.0, 11], [-802.0, -1340.5, 13], [-786.0, -1338.5, 11], [-828.0, -1296.0, 13]]) {
      if (distToBldgs(tx, tz) >= 2.2 && distToPolylines(tx, tz, pAllRoads) >= 2.6) {
        pushTree(tx, tz, sp, 0.84, 0.92, 2);
        pushShrub(tx, 0.22, tz, lotYaw, 3.2, 0.65, 1.4, 0.18, 0.44, 0.15);
      }
    }
    /* Green corrugated service canopy & white utility kiosk tucked cleanly south of w493617120 / w493617112 */
    const fSrv = frame(-752.0, -1301.5, lotYaw);
    LMK.put(matCurb,     box(fSrv, 0, 0, -0.15, 15.5, 0.42, 4.4), -1);
    LMK.put(matCanopyDk, box(fSrv, 0, 0,  3.15, 16.0, 0.22, 4.8), -1);
    for (const du of [-6.8, -2.2, 2.2, 6.8]) {
      for (const dv of [-1.8, 1.8]) {
        LMK.put(matIron, cyl(...fSrv.P(du, dv), 0.22, 2.95, 0.09, 0.08, 6), -1);
      }
    }
    /* Aroem Resto outdoor dark tensile patio canopy & café deck south of w493617074 (verified Apr 2025 Street View) */
    const fAroem = frame(-706.0, -1274.5, lotYaw);
    LMK.put(matCurb,     box(fAroem, 0, 0, -0.15, 18.0, 0.44, 5.2), -1);
    LMK.put(matCanopyDk, box(fAroem, 0, 0,  3.10, 18.6, 0.18, 5.6), -1);
    LMK.put(lbGlow,      box(fAroem, 0, 0,  2.98, 16.2, 0.06, 3.8), -1);
    for (const du of [-7.8, -2.6, 2.6, 7.8]) {
      for (const dv of [-2.1, 2.1]) {
        LMK.put(matIron, cyl(...fAroem.P(du, dv), 0.24, 2.88, 0.08, 0.07, 6), -1);
      }
      LMK.put(woodLM, box(fAroem, du * 0.72, 0, 0.29, 1.35, 0.76, 1.35), -1);
    }

    /* 14 Jl. Abdul Muis Automated Entry Gate (curbed island + blue-white ticket kiosk + boom barrier + curved canopy) */
    const fGate = frame(-668.5, -1264.2, lotYaw);
    LMK.put(matCurb,     box(fGate, 0, 0, -0.15, 4.8, 0.50, 2.2), -1);
    LMK.put(matWhite,    box(fGate, 0, 0,  0.35, 2.4, 2.35, 1.7), -1);
    LMK.put(matCarBlu,   box(fGate, 0, 0,  2.15, 2.48, 0.55, 1.78), -1);
    LMK.put(matDarkGls,  box(fGate, 0, 0.87, 1.15, 1.8, 0.95, 0.08), -1);
    /* Dark curved canopy spanning cleanly across entry lane south of booth */
    LMK.put(matCanopyDk, box(fGate, 0, 2.4, 3.55, 4.6, 0.22, 6.2), -1);
    LMK.put(lbGlow,      box(fGate, 0, 2.4, 3.44, 3.8, 0.06, 5.0), -1);
    for (const du of [-1.8, 1.8]) {
      LMK.put(matIron, cyl(...fGate.P(du, -0.4), 0.30, 3.25, 0.09, 0.08, 6), -1);
      LMK.put(matIron, cyl(...fGate.P(du,  5.0), 0.18, 3.38, 0.09, 0.08, 6), -1);
    }
    /* Automated ticket dispenser + striped red-white boom barrier arm across entry lane */
    LMK.put(matCarBlu, box(fGate, 1.5, 0.75, 0.35, 0.42, 1.15, 0.42), -1);
    LMK.put(matRed,    box(fGate, 1.5, 2.45, 1.05, 0.08, 0.10, 3.2), -1);
    LMK.put(matWhite,  box(fGate, 1.5, 2.45, 1.06, 0.09, 0.11, 1.4), -1);
    /* Orange Jakarta traffic cones flanking gate apron */
    for (const [du, dv] of [[3.2, 0.6], [3.2, 4.6], [-3.2, 0.6]]) {
      LMK.put(matOrange, cyl(...fGate.P(du, dv), 0.21, 0.62, 0.18, 0.04, 6), -1);
    }

    /* 4) LOT 2 — SOUTH COMMERCIAL PARKING CAMPUS (strictly SOUTH of BAR #36, aligned to +0.197 rad!)
          Structured bay blocks placed cleanly BETWEEN real OSM service lanes w1369613254/55/56 -> ZERO overlap! */
    const fLot2 = frame(-734.0, -1236.0, lotYaw);
    let l2c = 0;
    const bayRows = [-18.5, -6.5, 5.8, 18.0];
    for (const dv of bayRows) {
      for (let du = -54.0; du <= 54.0; du += 3.1) {
        const [px, pz] = fLot2.P(du, dv);
        /* Keep generous 3.2m clearance from EVERY service lane, 2.8m from wall, 3.6m from major roads! */
        if (!pip(px, pz, lot2Poly)) continue;
        if (distToPolylines(px, pz, pAllRoads) < 3.0) continue;
        if (distToPolylines(px, pz, pMajRoads) < 5.2) continue;
        if (distToBldgs(px, pz) < 2.4 || distToWall(px, pz) < 2.8) continue;
        /* Keep Kampung Kecil SW garden niche, Ayo Charge EV pad & Kopi Nako SE café clear of regular bays */
        if (Math.hypot(px + 804.0, pz + 1252.0) < 19.5) continue;
        if (Math.hypot(px + 725.0, pz + 1214.0) < 8.8) continue;
        if (Math.hypot(px + 675.0, pz + 1207.0) < 10.5) continue;
        LMK.put(matWhite,    box(fLot2, du - 1.50, dv, 0.220, 0.12, 0.020, 4.85), -1);
        LMK.put(matAndesite, box(fLot2, du, dv - 2.05, 0.215, 1.72, 0.11, 0.20), -1);
        LMK.put(matYellow,   box(fLot2, du, dv - 2.05, 0.326, 0.52, 0.015, 0.18), -1);
        const hSeed = ((l2c * 2654435761) >>> 0) % 11;
        if (hSeed < 7) {
          const faceFlip = (dv === -6.5 || dv === 18.0) ? Math.PI : 0;
          putVehicle(px, pz, lotYaw + Math.PI * 0.5 + faceFlip, petojoCarPal[(l2c + hSeed) % petojoCarPal.length], 0.215, false);
        }
        l2c++;
      }
    }

    /* Curbed landscaped planter islands & twin LED parking floodlights strictly in road-clear medians of Lot 2 */
    const islandSpots = [
      [-732.0, -1246.0], [-724.0, -1229.0], [-682.0, -1228.0], [-772.0, -1245.0],
    ];
    for (const [ix, iz] of islandSpots) {
      if (distToPolylines(ix, iz, pAllRoads) < 3.6 || distToWall(ix, iz) < 3.5) continue;
      const fi = frame(ix, iz, lotYaw);
      LMK.put(matCurb, box(fi, 0, 0, -0.10, 9.2, 0.46, 2.2), -1);
      LMK.put(matLawn, box(fi, 0, 0,  0.04, 8.2, 0.36, 1.5), -1);
      putStreetLamp(ix, iz, lotYaw, true, 7.6);
      pushTree(...fi.P(-3.0, 0), 11, 0.82, 0.90, 2);
      pushTree(...fi.P( 3.0, 0), 13, 0.80, 0.88, 2);
      const [isx, isz] = fi.P(0, 0);
      pushShrub(isx, 0.36, isz, lotYaw, 4.4, 0.58, 1.1, 0.20, 0.46, 0.16);
    }
    /* Additional high-mast parking lamps along Lot 1 safe perimeter */
    for (const [lx, lz, la] of [[-812, -1318, lotYaw], [-786, -1336, lotYaw], [-768, -1282, lotYaw], [-718, -1269, lotYaw]]) {
      if (distToPolylines(lx, lz, pAllRoads) >= 2.6 && distToBldgs(lx, lz) >= 2.4) {
        putStreetLamp(lx, lz, la, false, 7.8);
      }
    }

    // Shared parcel frontage opposite the museum, with the commercial lot as its single owner.
    prasastiSurroundings(ctx, {
      paving: matConblock, stone: matCurb, timber: woodLM, thatch: matThatch,
      fascia: matBronze, clay: matMaroonRf, tin: matAlu, dark: matCanopyDk,
      light: lbGlow, ground: matLawn,
    }, pushTree, pushShrub, arrivalWidth);

    /* Ayo Charge EV Charging Station Canopy tucked cleanly 5m INSIDE the south fence (ZERO fence overlap!) */
    {
      const fev = frame(-725.5, -1214.0, 0.31); // Parallel to Jl. Tanah Abang I south curb, cleanly inside fence!
      LMK.put(matEvGreen, box(fev, -1.6, 0, 0.218, 2.6, 0.018, 5.0), -1);
      LMK.put(matEvGreen, box(fev,  1.6, 0, 0.218, 2.6, 0.018, 5.0), -1);
      LMK.put(matWhite,   box(fev,  0.0, 0, 0.222, 0.14, 0.018, 5.0), -1);
      LMK.put(matCurb,    box(fev,  0.0, -2.75, -0.10, 7.0, 0.48, 1.10), -1);
      LMK.put(matWhite,   box(fev,  0.0, -0.35, 3.45, 7.6, 0.26, 5.2), -1);
      LMK.put(matCarBlu,  box(fev,  0.0,  2.26, 3.40, 7.65, 0.36, 0.14), -1);
      LMK.put(lbGlow,     box(fev,  0.0, -0.35, 3.36, 6.2, 0.06, 3.6), -1);
      for (const du of [-2.8, 2.8]) {
        LMK.put(matIron, cyl(...fev.P(du, -2.75), 0.32, 3.15, 0.13, 0.11, 8), -1);
      }
      for (const du of [-1.6, 1.6]) {
        LMK.put(matWhite,  box(fev, du, -2.75, 0.38, 0.56, 1.68, 0.38), -1);
        LMK.put(matCarBlu, box(fev, du, -2.55, 1.25, 0.42, 0.52, 0.06), -1);
        LMK.put(lbGlow,    box(fev, du, -2.53, 1.78, 0.34, 0.12, 0.05), -1);
      }
      putVehicle(...fev.P(-1.6, 0.2), 0.31 + Math.PI * 0.5, matWhite, 0.215, false);
    }

    /* Kopi Nako & Point Coffee Modern SE Commercial Café Pavilion + Shaded Terrace (verified Sat z19.5) */
    {
      const fKn = frame(-675.5, -1207.0, 0.14);
      LMK.put(matCurb,    box(fKn, 0, 0, -0.10, 14.5, 0.44, 10.5), -1);
      LMK.put(matWhite,   box(fKn, 0, -1.6, 0.34, 11.2, 3.8, 5.8), -1);
      LMK.put(matBlueGls, box(fKn, 0,  1.28, 0.65, 9.6, 2.8, 0.14), -1);
      LMK.put(matIron,    box(fKn, 0, -1.6, 4.14, 11.8, 0.26, 6.4), -1);
      LMK.put(matWhite,   box(fKn, 0, -1.6, 4.40, 11.0, 0.65, 4.6), -1);
      /* Outdoor café deck pergola & warm overhead lighting */
      LMK.put(matCanopyDk, box(fKn, 0, 2.8, 3.25, 11.4, 0.18, 3.6), -1);
      LMK.put(lbGlow,      box(fKn, 0, 2.8, 3.16, 9.6, 0.06, 2.4), -1);
      for (const du of [-4.6, 0, 4.6]) {
        LMK.put(matIron, cyl(...fKn.P(du, 4.2), 0.30, 2.96, 0.08, 0.07, 6), -1);
        LMK.put(woodLM,  box(fKn, du * 0.72, 2.8, 0.34, 1.3, 0.74, 1.3), -1);
      }
      pushTree(-664.5, -1201.0, 11, 0.84, 0.92, 2);
      pushTree(-682.5, -1198.5, 13, 0.82, 0.90, 2);
    }

    /* South Perimeter Curb, Hedge Border & Galvanized Welded-Mesh Fence along Jl. Tanah Abang I (verified Apr 2025 SV) */
    {
      const [sx0, sz0] = [-831.0, -1240.5], [sx1, sz1] = [-666.5, -1188.5];
      const sLen = Math.hypot(sx1 - sx0, sz1 - sz0), sAng = Math.atan2(sz1 - sz0, sx1 - sx0);
      const fs = frame((sx0 + sx1) * 0.5, (sz0 + sz1) * 0.5, sAng);
      LMK.put(matCurb, box(fs, 0, 0, -0.15, sLen, 0.48, 0.36), -1);
      LMK.put(matLawn, box(fs, 0, -0.85, -0.10, sLen - 2.0, 0.40, 1.35), -1);
      /* Galvanized welded-mesh fence posts + crisp horizontal rails */
      LMK.put(matAlu, box(fs, 0, 0, 0.62, sLen, 0.05, 0.05), -1);
      LMK.put(matAlu, box(fs, 0, 0, 1.24, sLen, 0.05, 0.05), -1);
      LMK.put(matAlu, box(fs, 0, 0, 1.82, sLen, 0.06, 0.06), -1);
      for (let u = -sLen * 0.5; u <= sLen * 0.5; u += 3.2) {
        LMK.put(matAlu, cyl(...fs.P(u, 0), 0.28, 1.60, 0.045, 0.045, 6), -1);
      }
      for (let u = -sLen * 0.46; u <= sLen * 0.46; u += 13.5) {
        const [tx, tz] = fs.P(u, -0.85);
        if (distToPolylines(tx, tz, pAllRoads) >= 3.2) {
          pushTree(tx, tz, (Math.round(u) % 2 === 0) ? 11 : 2, 0.84, 0.92, 2);
        }
        const [ssx, ssz] = fs.P(u + 4.5, -0.85);
        pushShrub(ssx, 0.28, ssz, sAng, 5.2, 0.68, 1.0, 0.18, 0.44, 0.15);
      }
    }

    /* 5) GRHA PPI SURROUNDING COURTYARDS, EAST 3D SIGNAGE, NORTH FENCE & WEST KANTOR KEBERSIHAN GATE */
    /* Freestanding crisp white 3D "GRHA PPI" letters on dark granite plinth across east front lawn (verified Apr 2025 SV) */
    const fSign = frame(-679.2, -1361.5, 0.13);
    LMK.put(matAndesite, box(fSign, 0, 0, 0.14, 0.65, 0.34, 11.4), -1);
    put3DText(LMK, matWhite, 'GRHA PPI', -679.1, 0.48, -1361.5, 0.99, 0.13, 1.48, 0.26, -1, 0.14, 0.10);
    for (let sz = -1382; sz <= -1350; sz += 8.0) {
      pushShrub(-676.0, 0.20, sz, 0.13, 1.1, 0.52, 5.2, 0.22, 0.48, 0.18);
    }
    /* Manicured tropical shrubs & shade trees inside the West Corner triangular lawn (eliminates bare flat green slab!) */
    for (const [sx, sz, sLen] of [[-843.5, -1255.0, 6.0], [-839.5, -1268.0, 6.5], [-835.5, -1277.0, 5.0]]) {
      pushShrub(sx, 0.26, sz, 0.30, 1.9, 0.72, sLen, 0.20, 0.48, 0.16);
    }
    pushTree(-842.0, -1256.0, 4, 0.84, 0.92, 2);
    pushTree(-837.5, -1273.5, 11, 0.86, 0.94, 2);

    /* Grha PPI South Inner Asphalt Courtyard — neat visitor stalls + lush east shade-tree grove (verified Sat z20) */
    const fGrhaS = frame(-728.0, -1322.0, -0.13);
    let gsc = 0;
    for (let du = -26.0; du <= 14.0; du += 3.2) {
      for (const dv of [-10.0, 8.0]) {
        const [px, pz] = fGrhaS.P(du, dv);
        if (pip(px, pz, grhaSouthPoly) && distToPolylines(px, pz, pAllRoads) >= 2.8 && distToBldgs(px, pz) >= 2.4) {
          LMK.put(matWhite, box(fGrhaS, du - 1.5, dv, 0.192, 0.12, 0.018, 4.7), -1);
          if ((gsc % 3) !== 1) {
            putVehicle(px, pz, -0.13 + Math.PI * 0.5, petojoCarPal[gsc % petojoCarPal.length], 0.185, false);
          }
          gsc++;
        }
      }
    }
    /* Lush tropical shade trees between Grha PPI, United Can Co. & Aroem Resto (verified Sat z20) */
    for (const [tx, tz, sp] of [
      [-712.0, -1324.0, 11], [-704.0, -1312.0, 11], [-718.0, -1310.0, 13],
      [-726.0, -1306.0, 11], [-740.0, -1325.0, 13], [-752.0, -1326.0, 11],
      [-760.0, -1382.0, 11], [-716.0, -1396.0, 11], [-686.0, -1404.0, 13],
      [-841.0, -1264.0, 11], [-838.0, -1253.0, 13],
    ]) {
      if (distToBldgs(tx, tz) >= 2.6 && distToPolylines(tx, tz, pMajRoads) >= 3.2) {
        pushTree(tx, tz, sp, 0.88, 0.96, 2);
      }
    }

    /* North Jl. Tanah Abang I Grha PPI / DKPP Decorative White Masonry Pier + Vertical Metal Fence (verified Apr 2025 SV) */
    {
      const [nx0, nz0] = [-828.0, -1410.5], [nx1, nz1] = [-692.0, -1417.5];
      const nLen = Math.hypot(nx1 - nx0, nz1 - nz0), nAng = Math.atan2(nz1 - nz0, nx1 - nx0);
      const fn = frame((nx0 + nx1) * 0.5, (nz0 + nz1) * 0.5, nAng);
      LMK.put(matWhite, box(fn, 0, 0, -0.15, nLen, 0.82, 0.34), -1);
      LMK.put(matAlu,   box(fn, 0, 0,  1.25, nLen, 0.06, 0.06), -1);
      LMK.put(matAlu,   box(fn, 0, 0,  1.95, nLen, 0.06, 0.06), -1);
      for (let u = -nLen * 0.5; u <= nLen * 0.5; u += 4.8) {
        if (Math.abs(u + 18) < 4.5 || Math.abs(u - 36) < 4.5) continue; // Driveway gate gaps
        LMK.put(matWhite, box(fn, u, 0, -0.15, 0.56, 2.25, 0.56), -1);
        LMK.put(matCurb,  box(fn, u, 0,  2.10, 0.68, 0.12, 0.68), -1);
      }
    }

    /* Kantor Seksi Dinas Kebersihan Kecamatan Gambir Green-and-Orange Gate Portal on West Jl. Tanah Abang I (verified Aug 2024 SV) */
    {
      const fKb = frame(-857.2, -1282.5, Math.atan2(-46.5, 16.0));
      for (const du of [-2.8, 2.8]) {
        LMK.put(matAndesite, box(fKb, du, 0, -0.15, 0.92, 1.35, 0.92), -1);
        LMK.put(matGreen,    box(fKb, du, 0,  1.20, 0.86, 2.25, 0.86), -1);
        LMK.put(matOrange,   box(fKb, du, 0,  1.15, 0.96, 0.14, 0.96), -1);
        LMK.put(matOrange,   box(fKb, du, 0,  3.45, 0.96, 0.14, 0.96), -1);
      }
      LMK.put(matGreen,  box(fKb, 0, 0, 3.25, 6.6, 0.62, 0.72), -1);
      LMK.put(matOrange, box(fKb, 0, 0, 3.87, 6.8, 0.12, 0.80), -1);
    }

    /* PT Provis Garuda Services White Masonry Low Wall + Black Iron Fence along West Jl. Tanah Abang I (verified Aug 2024 SV) */
    {
      const [px0, pz0] = [-846.5, -1356.0], [px1, pz1] = [-854.0, -1314.0];
      const pLen = Math.hypot(px1 - px0, pz1 - pz0), pAng = Math.atan2(pz1 - pz0, px1 - px0);
      const fp = frame((px0 + px1) * 0.5, (pz0 + pz1) * 0.5, pAng);
      LMK.put(matWhite, box(fp, 0, 0, -0.15, pLen, 1.25, 0.28), -1);
      LMK.put(matIron,  box(fp, 0, 0,  1.10, pLen, 0.85, 0.06), -1);
    }
  }

  // Ground already owns w1160588289. A rectangular overlay used to cover
  // both the station's northern end and its mapped service roads.
  {
    const plot=REC.a.find(r=>r.id==='w1160588289');
    const obstacles=[];
    for (const r of REC.b) {
      const p=r.r?.[0], q=ctx.Qd;
      if (!p || p[0]*q<235 || p[0]*q>395 || p[1]*q< -890 || p[1]*q> -560) continue;
      const ring=pts2(p);
      obstacles.push([...ring,ring[0]]);
    }
    const bays=gambirBays(plot && pts2(plot.r[0]),ctx.roadIntel,obstacles);
    for (const [i,{x,z,bus,half,depth}] of bays.entries()) {
      LMK.put(matWhite,box(frame(x,z,0),0,-depth,.105,2*half,.025,.09),-1);
      const f=frame(x,z,0);
      LMK.put(matWhite,box(f,0,depth,.105,2*half,.025,.09),-1);
      LMK.put(matCurb,box(f,-half+.3,0,.092,.19,.16,bus?1.9:1.48),-1);
      if (i%5===2) continue;
      putVehicle(x,z,0,bus?matBusCream:carPalette[i%carPalette.length],.12,bus);
      if(bus) for(const side of [-1,1]) {
        LMK.put(matNavy,box(f,0,side*1.23,.59,10.45,.48,.052),-1);
        LMK.put(matYellow,box(f,0,side*1.23,1.10,10.45,.12,.052),-1);
      }
    }
    gambirPublicRealm(ctx,{
      white:matWhite,cream:matCream,ink:matIron,navy:matNavy,glass:matDarkGls,
      green:matEmerald,lime:archSolidPBR(new THREE.MeshStandardMaterial({
        color:0x99ae3c,roughness:.51,metalness:.06}),'gambirLime',{scale:.38,wetK:.20}),
      alu:matAlu,amber:matYellow,orange:matOrange,pave:matConblock,
      stone:matCurb,lawn:matLawn,tile:matTerra,light:lbGlow,
    });
  }

  /* 7B2) PERTAMINA HQ CAMPUS COURTYARD & VISITOR PARKING (x = 408..490, z = -1206..-1128)
          Replaces the bare light-grey tarmac desert between Pertamina West Annex (w328302014) and Pertamina HQ Tower (w314516557)! */
  {
    LMK.put(matAsph, new THREE.BoxGeometry(74.0, 0.30, 68.0).translate(446.0, -0.03, -1168.0), -1);
    for (const iz of [-1188, -1152]) {
      LMK.put(monasMarble, new THREE.BoxGeometry(62.0, 0.36, 3.0).translate(446.0, 0.04, iz), -1);
      LMK.put(matLawn,     new THREE.BoxGeometry(60.0, 0.40, 2.0).translate(446.0, 0.06, iz), -1);
      for (const tx of [424, 446, 468]) {
        if (ctx.state.EXTRA_TREES) ctx.state.EXTRA_TREES.push([tx, iz, 3, 0.84, 0.96, 2]);
      }
      putStreetLamp(430, iz, 0, true, 7.6);
      putStreetLamp(462, iz, 0, true, 7.6);
    }
    let pi = 0;
    for (const rz of [-1196, -1172, -1140]) {
      for (let px = 418; px <= 474; px += 5.6) {
        LMK.put(matWhite, new THREE.BoxGeometry(0.14, 0.04, 4.8).translate(px - 2.7, 0.15, rz), -1);
        if ((pi % 4) !== 2) putVehicle(px, rz, Math.PI * 0.5, carPalette[pi % carPalette.length], 0.15, false);
        pi++;
      }
    }
  }

  /* 7C) GEDUNG SAPTA PESONA / KEMENPAREKRAF EAST PARKING & MERDEKA BARAT FORECOURT (1:1 sat_indosat_sapta_polkam.png + sv_sapta_tower_real.png!)
         Eliminates bare slabs & road leaks: exact parcel-contained parking bays (z=-524..-458), red-terracotta Jakarta sidewalk,
         black-white kanstin, curved polycarbonate shaded pedestrian walkway canopy, red security/event tent, white concrete flower pots,
         tricolor Jakarta recycling bins, 6 colorful Karangan Bunga boards, & lush slim-trunk trees! */
  {
    LMK.put(matAsph, new THREE.BoxGeometry(46.0, 0.28, 72.0).translate(-584.0, -0.02, -490.0), -1);
    for (const iz of [-512, -488, -464]) {
      LMK.put(monasMarble, new THREE.BoxGeometry(38.0, 0.34, 2.8).translate(-584.0, 0.04, iz), -1);
      LMK.put(matLawn,     new THREE.BoxGeometry(36.2, 0.38, 1.9).translate(-584.0, 0.06, iz), -1);
      for (const tx of [-596, -584, -572]) {
        if (ctx.state.EXTRA_TREES && !ctx.roadNear?.(tx, iz, -1, 1.3) && !ctx.inBld?.(tx, iz, 1.4)) {
          ctx.state.EXTRA_TREES.push([tx, iz, 'palem', 0.90, 0, 2]);
        }
      }
    }
    let bi = 0;
    for (const rz of [-520, -500, -476]) {
      for (let bx = -602; bx <= -566; bx += 5.4) {
        if (ctx.roadNear?.(bx, rz, -1, 2.9) || ctx.inBld?.(bx, rz, 1.6)) continue;
        LMK.put(matWhite, new THREE.BoxGeometry(0.14, 0.04, 4.8).translate(bx - 2.6, 0.14, rz), -1);
        if ((bi % 5) !== 2) {
          putVehicle(bx, rz, Math.PI * 0.5, carPalette[bi % carPalette.length], 0.14, false);
        }
        bi++;
      }
    }
    /* Stone-pillar perimeter fence & guard booth separating Sapta Pesona lot from Jl. Medan Merdeka Barat */
    for (let fz = -526; fz <= -454; fz += 7.2) {
      if (Math.abs(fz + 492) < 8) continue;
      LMK.put(matWhite, new THREE.BoxGeometry(0.56, 2.35, 0.56).translate(-560.2, 1.05, fz), -1);
      LMK.put(matIron,  new THREE.BoxGeometry(0.08, 1.60, 6.5).translate(-560.2, 1.35, fz + 3.6), -1);
    }
    LMK.put(matWhite,  new THREE.BoxGeometry(3.2, 2.7, 3.2).translate(-562.4, 1.48, -499.5), -1);
    LMK.put(matRoofDk, new THREE.BoxGeometry(4.0, 0.28, 4.0).translate(-562.4, 2.94, -499.5), -1);
    /* Red-terracotta Jakarta sidewalk + curved dark-tinted polycarbonate shaded walkway canopy + red security tent (sv_sapta_tower_real.png!) */
    LMK.put(matTerra,  new THREE.BoxGeometry(4.4, 0.26, 78.0).translate(-557.2, -0.02, -490.0), -1);
    for (let kz = -528; kz <= -452; kz += 2.2) {
      LMK.put(((Math.round(kz / 2.2)) & 1) === 0 ? matWhite : matIron, new THREE.BoxGeometry(0.26, 0.22, 1.08).translate(-554.9, 0.06, kz), -1);
    }
    /* Shaded polycarbonate walkway canopy facing Merdeka Barat (sv_sapta_tower_real.png!) */
    LMK.put(matRoofDk, new THREE.BoxGeometry(2.8, 0.14, 15.5).translate(-557.4, 2.85, -514.0), -1);
    for (const czP of [-521.0, -514.0, -507.0]) {
      LMK.put(matAlu, cyl(-558.4, czP, -0.10, 2.95, 0.08, 0.07, 6), -1);
      LMK.put(matAlu, cyl(-556.4, czP, -0.10, 2.95, 0.08, 0.07, 6), -1);
    }
    /* Red pyramidal security/event canopy tent beside Sapta Pesona gate (sv_sapta_tower_real.png left!) */
    LMK.put(matRed, new THREE.ConeGeometry(3.3, 1.05, 4).rotateY(Math.PI * 0.25).translate(-558.2, 2.98, -498.5), -1);
    for (const [dxT, dzT] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) {
      LMK.put(matAlu, cyl(-558.2 + dxT, -498.5 + dzT, -0.10, 2.55, 0.05, 0.05, 6), -1);
    }
    /* 6 Colorful Jakarta Karangan Bunga (congratulatory flower boards) lined up along Sapta Pesona fence! */
    const kbCols = [matNavy, matRed, matGreen, matCarBlu];
    for (let ki = 0; ki < 6; ki++) {
      const kzB = -482.0 + ki * 3.8;
      const fk = frame(-559.2, kzB, Math.PI * 0.5);
      for (const du of [-0.68, 0.68]) LMK.put(matIron, box(fk, du, -0.16, -0.10, 0.07, 1.85, 0.07), -1);
      LMK.put(kbCols[ki % kbCols.length], box(fk, 0, -0.04, 0.68, 2.0, 1.24, 0.10), -1);
      LMK.put(matYellow, box(fk, 0, -0.02, 1.88, 2.08, 0.16, 0.14), -1);
      LMK.put(matWhite,  box(fk, 0,  0.03, 1.48, 1.42, 0.14, 0.04), -1);
      LMK.put(matWhite,  box(fk, 0,  0.03, 1.18, 1.18, 0.11, 0.04), -1);
      LMK.put((ki % 2 === 0) ? matRed : matYellow, box(fk, -0.82, 0.04, 1.84, 0.42, 0.34, 0.16), -1);
      LMK.put((ki % 2 === 0) ? matYellow : matRed, box(fk,  0.82, 0.04, 1.84, 0.42, 0.34, 0.16), -1);
    }
    /* White concrete flower pots + tricolor Jakarta recycling bins along the red sidewalk */
    for (const pz of [-524, -504, -486, -460]) {
      LMK.put(matWhite, cyl(-556.0, pz, -0.08, 0.76, 0.42, 0.54, 10), -1);
      LMK.put(matLawn,  new THREE.SphereGeometry(0.58, 8, 6).scale(1.1, 0.85, 1.1).translate(-556.0, 1.02, pz), -1);
    }
    for (const [bo, bm] of [[-0.55, matRed], [0, matYellow], [0.55, matGreen]]) {
      LMK.put(bm, box(frame(-556.6, -509.5 + bo, 0), 0, 0, 0.12, 0.42, 0.84, 0.42), -1);
    }
    for (const lz of [-518, -496, -472]) {
      putStreetLamp(-584.0, lz, Math.PI * 0.5, true, 7.6);
    }
  }

  /* ============================================================================
     8) ALL 4 MEDAN MERDEKA CORNER JUNCTION STREETSCAPES
        Traffic signal gantries, zebra pedestrian crosswalks, Jakarta civic street
        signposts, fire hydrants, PLN utility boxes, bollards & roundabout coping!
     ============================================================================ */
  const putSignalGantry = (wx, wz, yaw, armLen = 5.4) => {
    /* Sync directly with authoritative GPU-instanced APILL system (zero static permanently-lit decorative signals!) */
    if (ctx.apillRegistry && ctx.apillRegistry.attachLandmarkApill(wx, wz, yaw, { armLen })) {
      return;
    }
    const fg = frame(wx, wz, yaw);
    LMK.put(matRoofDk, cyl(wx, wz, -0.14, 0.65, 0.26, 0.20, 6), -1);
    LMK.put(matAlu,    cyl(wx, wz, 0.50, 5.85, 0.13, 0.10, 6), -1);
    LMK.put(matAlu,    box(fg, armLen * 0.5, 0, 6.05, armLen, 0.14, 0.14), -1);
    LMK.put(matIron,   box(fg, armLen * 0.82, 0, 5.45, 0.44, 1.18, 0.34), -1);
    LMK.put(matGreen,  box(fg, armLen * 0.42, 0.12, 5.75, 2.15, 0.52, 0.08), -1);
    LMK.put(matWhite,  box(fg, armLen * 0.42, 0.17, 5.75, 1.92, 0.14, 0.04), -1);
  };

  const putZebraCross = (wx, wz, yaw, roadW = 14.0, stripeLen = 3.4) => {
    const fz = frame(wx, wz, yaw);
    for (let u = -roadW * 0.46; u <= roadW * 0.46; u += 1.25) {
      LMK.put(matWhite, box(fz, u, 0, 0.135, 0.58, 0.025, stripeLen), -1);
    }
    LMK.put(matWhite, box(fz, 0, -stripeLen * 0.5 - 1.15, 0.135, roadW * 0.96, 0.025, 0.42), -1);
  };

  const putSidewalkKit = (wx, wz, yaw) => {
    const fk = frame(wx, wz, yaw);
    /* Grey PLN utility cabinet + red/yellow Jakarta fire hydrant + 3 stainless bollards */
    LMK.put(matAndesite, box(fk, 0, 0, -0.10, 1.45, 0.32, 0.95), -1);
    LMK.put(matAlu,      box(fk, 0, 0,  0.22, 1.18, 1.52, 0.72), -1);
    LMK.put(matRoofDk,   box(fk, 0, 0,  1.74, 1.28, 0.12, 0.82), -1);
    LMK.put(matRed,      cyl(...fk.P(2.4, 0), 0.12, 0.88, 0.15, 0.14, 7), -1);
    LMK.put(matYellow,   cyl(...fk.P(2.4, 0), 0.96, 0.14, 0.17, 0.12, 7), -1);
    for (const du of [-2.4, -1.2, 3.8]) {
      const [bx, bz] = fk.P(du, 0.6);
      LMK.put(spireM, cyl(bx, bz, 0.10, 0.86, 0.09, 0.08, 6), -1);
      LMK.put(lbGlow, cyl(bx, bz, 0.80, 0.12, 0.095, 0.095, 6), -1);
    }
  };

  /* 8A) PATUNG KUDA ARJUNA WIJAYA ROUNDABOUT ENHANCEMENT (exact pond w256807121: center (-515, -330)) */
  {
    const px = -515.0, pz = -330.0;
    LMK.put(monasMarble, new THREE.TorusGeometry(23.5, 0.65, 8, 40).rotateX(Math.PI * 0.5).translate(px, 0.44, pz), -1);
    LMK.put(matRed,      new THREE.TorusGeometry(24.6, 0.24, 6, 40).rotateX(Math.PI * 0.5).translate(px, 0.26, pz), -1);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const lx = px + Math.cos(a) * 21.8, lz = pz + Math.sin(a) * 21.8;
      LMK.put(lbGlow, cyl(lx, lz, 0.42, 0.45, 0.24, 0.18, 6), -1);
      if (k % 3 === 0) {
        putStreetLamp(px + Math.cos(a) * 26.8, pz + Math.sin(a) * 26.8, a + Math.PI, false, 7.6);
      }
    }
    putSignalGantry(-540.0, -372.0, 0, 5.2);
    putSignalGantry(-482.0, -366.0, Math.PI, 5.2);
    putSignalGantry(-470.0, -310.0, Math.PI * 0.5, 5.2);
    putZebraCross(-515.0, -372.0, 0, 18.0, 3.6);
    putZebraCross(-468.0, -334.0, Math.PI * 0.5, 16.0, 3.6);
    putSidewalkKit(-474.0, -370.0, 0);
  }

  /* 8B) HARMONI / MAJAPAHIT / MERDEKA UTARA–BARAT JUNCTION (-512, -1356) */
  {
    putSignalGantry(-544.0, -1332.0, 0, 5.4);
    putSignalGantry(-482.0, -1382.0, Math.PI, 5.4);
    putSignalGantry(-484.0, -1332.0, Math.PI * 0.5, 5.2);
    putZebraCross(-512.0, -1324.0, 0, 18.0, 3.6);
    putZebraCross(-476.0, -1356.0, Math.PI * 0.5, 18.0, 3.6);
    putSidewalkKit(-480.0, -1324.0, 0);
  }

  /* 8C) ISTIQLAL / PERWIRA / MERDEKA UTARA–TIMUR JUNCTION (228, -1345) */
  {
    putSignalGantry(196.0, -1366.0, 0, 5.2);
    putSignalGantry(244.0, -1320.0, Math.PI, 5.2);
    putZebraCross(222.0, -1345.0, Math.PI * 0.5, 16.0, 3.4);
    putSidewalkKit(202.0, -1374.0, 0);
  }

  /* 8D) MERDEKA SELATAN – TIMUR / GAMBIR SOUTH / TUGU TANI APPROACH (386, -408 & 472, -376) */
  {
    putSignalGantry(362.0, -378.0, 0, 5.4);
    putSignalGantry(418.0, -432.0, Math.PI, 5.4);
    putZebraCross(386.0, -380.0, Math.PI * 0.5, 16.0, 3.5);
    putZebraCross(432.0, -455.0, 0.25, 15.0, 3.5);
    putSidewalkKit(356.0, -366.0, 0);
  }
}
