import * as THREE from 'three';
import { monasFenceSet } from './monas-park-plan.js';
import { mkOfficialLogoMat, mountLogoOnEdge, mountLogoOnFrame, mountLogoFlushOnRing } from './official-logos.js';

/**
 * 30 random unnamed OSM sheds / utility boxes / mis-tagged 3.5-14m structures
 * sitting strictly inside Taman Monas (w628537709) that previously spawned ugly
 * procedural rukos, houses, blue water tanks, and AC units inside the park!
 * Preserves Monumen Nasional (w1159084257), Stasiun Gambir, Halte BRT, & Lenggang Jakarta.
 */
export const MONAS_PARK_CLEANUP_IDS = new Set([
  'w1160314833', // 14m unnamed NW forest box
  'w201183545',  // 7m unnamed North Axis box (overlapping North Reflecting Pool)
  'w1160607646', // 7m unnamed SW corner box
  'w492902518',  // 10.5m unnamed West park box
  'w1160795933', // 10.5m unnamed West park box
  'w1174699123', // 7m unnamed SW MRT Monas site box
  'w1159366629', // 7m unnamed box colliding inside Paviliun Loket Monas Utara!
  'w1175311770', // 3.5m unnamed South park shed
  'w492910627',  // 3.5m unnamed North Axis shed
  'w1160795935', // 3.5m unnamed West forest shed
  'w1175311771', // 7m unnamed West forest shed
  'w1160482503', // 7m unnamed North Axis shed
  'w1174964064', // 7m unnamed box sitting RIGHT INSIDE South Plaza Reflecting Pool w28830076!
  'w1160795930', // 3.5m unnamed West park shed
  'w1505242100', // 3.5m unnamed West park shed
  'w1160455073', // 7m unnamed West lawn shed
  'w1175311768', // 7m unnamed SE gate shed
  'w1175311772', // 7m unnamed NW park shed
  'w1160458540', // 7m unnamed West lawn shed
  'w1160607645', // 7m unnamed SW gate shed
  'w1175311769', // 7m unnamed SE park shed
  'w1160482555', // 7m unnamed NW gate shed
  'w1160491923', // 3.5m unnamed NE park shed
  'w1160795932', // 7m unnamed West park shed
  'w1160491921', // 3.5m unnamed NE park shed
  'w1160491922', // 3.5m unnamed NE park shed
  'w1160194173', // 7m unnamed South edge shed
  'w1505360499', // 7m unnamed South edge shed
  'w1160314830', // 3.5m unnamed South edge shed
  'w1160194177', // 7m unnamed South edge shed
]);

/**
 * Curated real-world heights, classifications, and architectural descriptions
 * for the entire Medan Merdeka Ring (Bank Indonesia & OJK, Indosat, Sapta Pesona,
 * Menara Merdeka, ESDM, BSI Tower, Menara Danareksa, BUMN, National Library 126.3m,
 * Lemhannas, Balai Kota DKI Jakarta, Istana Wapres, Aryaduta, Mercure Sabang,
 * Mahkamah Konstitusi, Galeri Nasional, Pertamina Pusat, & KKP Mina Bahari).
 */
export const MONAS_RING_CURATION = {
  /* ---- SW: BANK INDONESIA & OJK SUPER-COMPLEX ---- */
  w499205077: { n: 'Bank Indonesia · Gedung Utama (Kebon Sirih)', h: 24, st: 3, t: 'bank', own: true, note: 'Gedung Utama Bank Indonesia (Jl. M.H. Thamrin No. 2, 1962): arsitektur modernis tropis ber-brise-soleil batu travertine grid dalam, jendela clerestory putih, atap perisai slate gelap monumental, & taman palem raja.' },
  r9117609:   { n: 'Kompleks Bank Indonesia & OJK · Podium & Kubah Geodesik', h: 16, st: 3, t: 'commercial', own: true, note: 'Podium penghubung & Kubah Geodesik Kaca-Putih OJK Bank Indonesia (Ø42 m) di antara Menara Sjafrudin Prawiranegara & Menara Radius Prawiro.' },
  w655649067: { n: 'Bank Indonesia · Menara Sjafrudin Prawiranegara', h: 112, st: 3, t: 'office', own: true, note: 'Menara Sjafrudin Prawiranegara (25 lantai, 112 m, Kompleks BI–OJK): fasad granit krem-abu bertingkat asimetris membungkus kaca biru langit reflektif & mahkota rangka baja miring putih bergaya atap Nusantara.' },
  w655649064: { n: 'OJK · Menara Radius Prawiro', h: 104, st: 3, t: 'office', own: true, note: 'Gedung OJK Menara Radius Prawiro (24 lantai, 104 m, Kompleks BI–OJK): menara kembar granit krem-abu & kaca biru langit bermahkota rangka baja putih berventilasi.' },
  w28715606:  { n: 'Perpustakaan Bank Indonesia & Gedung Tipikal', h: 56, st: 3, t: 'office', own: true, note: 'Gedung Tipikal & Perpustakaan Bank Indonesia (15 lantai, Kompleks BI Thamrin): fasad granit krem-abu terpadu dengan pita kaca biru reflektif.' },
  w492941902: { n: 'Bank Indonesia · Gedung C', h: 32, st: 3, t: 'office', own: true, note: 'Gedung C Kompleks Kantor Pusat Bank Indonesia (Jl. Budi Kemuliaan).' },
  w655649074: { n: 'Bank Indonesia · Gedung D', h: 32, st: 3, t: 'office', own: true, note: 'Gedung D Kompleks Kantor Pusat Bank Indonesia (sisi barat Jl. Budi Kemuliaan).' },
  w655649062: { n: 'Bank Indonesia · Gedung Arsip & Ekspedisi', h: 26, st: 3, t: 'office', own: true, note: 'Gedung Arsip & Ekspedisi Kompleks Bank Indonesia Thamrin.' },
  w497570565: { n: 'Gedung A OJK · Kompleks Bank Indonesia', h: 20, st: 3, t: 'office', own: true, note: 'Gedung A Otoritas Jasa Keuangan (OJK) di sisi barat daya kompleks Bank Indonesia.' },
  w497570484: { n: 'Masjid Baitul Ihsan · Bank Indonesia', h: 18, st: 3, t: 'mosque', own: true, note: 'Masjid Baitul Ihsan Kompleks Bank Indonesia: masjid modern Jakarta beratap piramida bertingkat patina hijau-tembaga & menara putih ramping.' },

  /* ---- SW GATEWAY: INDOSAT HQ, SAPTA PESONA & MENARA MERDEKA ---- */
  w121716527: { n: 'Kantor Pusat Indosat Ooredoo Hutchison (KPPTI)', h: 115, st: 3, t: 'office', own: true, note: 'Kantor Pusat PT Indosat Ooredoo Hutchison (25 lantai, 115 m, Jl. Medan Merdeka Barat No. 21): menara persegi bersudut miring berkaca arang gelap berbingkai 4 pilar sudut putih tegas, mahkota persegi melebar, podium putih berundak, gerbang kanopi merah + Videotron, & stasiun Voltron EV.' },
  w1466121935:{ n: 'Masjid Nurul Taqwa · Indosat', h: 11.2, st: 3, t: 'mosque', own: true, note: 'Masjid Nurul Taqwa Indosat (Jl. Medan Merdeka Barat No. 21): masjid arsitektur modern putih berfasad kerawangan geometris & atap kupu-kupu putih kantilever.' },
  w497570469: { n: 'Gardu Listrik PLN D 184 · Budi Kemuliaan', h: 4.0, st: 3, t: 'utility', own: true, note: 'Gardu distribusi listrik PLN biru-putih tepi Jl. Budi Kemuliaan di sisi selatan Indosat.' },
  w497570485: { n: 'Gardu Listrik PLN D 24 B / GH 13 · Budi Kemuliaan', h: 4.0, st: 3, t: 'utility', own: true, note: 'Gardu distribusi listrik PLN biru-putih D 24 B & GH 13 tepi Jl. Budi Kemuliaan.' },
  w497570489: { n: 'Gedung Sapta Pesona · Kemenparekraf RI', h: 96, st: 3, t: 'government_office', own: true, note: 'Gedung Sapta Pesona (Kementerian Pariwisata & Ekonomi Kreatif RI, 24 lantai, Jl. Medan Merdeka Barat No. 17): menara kaca hijau-toska bergrid aluminium, pita sudut putih mendatar, videotron vertikal, mahkota putih bertingkat GD. SAPTA PESONA, & atrium piramida kaca Balairung Soesilo Soedarman.' },
  w497570491: { n: 'Menara Merdeka', h: 135, st: 3, t: 'office', own: true, note: 'Menara Merdeka (30 lantai, 135 m, Jl. Budi Kemuliaan I No. 2, arsitek PT Airmas Asri): pencakar langit berbentuk mata/almond runcing berkaca reflektif biru-abu dengan sirip vertikal aluminium perak-sampanye & bingkai atap mahkota sampanye.' },

  /* ---- SOUTH CORRIDOR: JL. MEDAN MERDEKA SELATAN ---- */
  w492899459: { n: 'Kementerian ESDM RI · Gedung Heritage Kolonial', h: 13.5, st: 3, t: 'government_office', own: true, note: 'Gedung Heritage Kementerian Energi dan Sumber Daya Mineral RI (sudut Jl. Medan Merdeka Selatan No. 18): bangunan kolonial putih bersih beratap perisai genteng terakota.' },
  w28715623:  { n: 'Kementerian ESDM RI · Gedung Chairul Saleh', h: 46, st: 3, t: 'government_office', own: true, note: 'Gedung Chairul Saleh Kementerian ESDM RI (11 lantai): fasad kotak putih bersih berjendela vertikal teratur & lambang emas ESDM.' },
  w1466121937:{ n: 'BSI Tower · Bank Syariah Indonesia', h: 108, st: 3, t: 'office', own: true, note: 'BSI Tower (Bank Syariah Indonesia Flagship HQ, 22 lantai, 108 m, Jl. Medan Merdeka Selatan No. 17): menara hijau bersertifikat green building dengan kaca toska-zamrud, sirip vertikal sampanye 5 pilar, & skybridge kaca terhubung langsung ke Menara Danareksa.' },
  w1244102882:{ n: 'Menara Danareksa', h: 98, st: 3, t: 'office', own: true, note: 'Menara Danareksa (22 lantai, 98 m, Jl. Medan Merdeka Selatan No. 14): monolit putih bersirip lipit vertikal berundak dengan celah kaligrafi V ber-kerawangan batik & pita LED senja di 4 sisi, paviliun lobi atap gelombang tembaga melengkung, plaza air mancur, & skybridge ke BSI Tower.' },
  w1244102881:{ n: 'Menara Danareksa · Aryanusa Ballroom & Gedung Parkir', h: 28, st: 3, t: 'parking', own: true, note: 'Podium Aryanusa Ballroom & gedung parkir 7 lantai Menara Danareksa berfasad kisi putih vertikal dengan 3 celah kerawangan batik berpita LED hangat menghadap Jl. H. Agus Salim.' },
  w120691271: { n: 'Kementerian BUMN RI', h: 95.4, st: 3, t: 'government_office', own: true, note: 'Gedung Kementerian Badan Usaha Milik Negara RI (22 lantai, 95,4 m, Jl. Medan Merdeka Selatan No. 13): menara kaca biru-toska berprofil kurva lengkung (renovasi WEGE 2019), eksoskeleton heksagonal sarang lebah (honeycomb) 3D ber-LED, dua mahkota sayap parabola berkisi vertikal sejajar sumbu gedung, kanopi lobi portal silver, plaza air mancur bundar, serta monumen Garuda Pancasila & huruf 3D BU/MN.' },
  w229033908: { n: 'Telkom STO Gambir · Landmark Telekomunikasi', h: 30, st: 3, t: 'office', own: true, note: 'Gedung Telkom STO Gambir (Jl. Medan Merdeka Selatan No. 12): sentral telekomunikasi utama Jakarta Pusat berfasad beton-kaca modernis.' },
  w598383262: { n: 'Perpustakaan Nasional Republik Indonesia (Menara 24 Lantai)', h: 126.3, st: 3, t: 'public', own: true, note: 'Perpustakaan Nasional Republik Indonesia (126,3 m, 24 lantai — gedung perpustakaan tertinggi di dunia, Jl. Medan Merdeka Selatan No. 11): menara kaca perunggu-gelap berbingkai portal putih U-miter, tulisan PERPUSTAKAAN NASIONAL RI, & mahkota atap trapesium terbalik kantilever.' },
  w481723488: { n: 'Perpustakaan Nasional RI · Podium & Auditorium', h: 22, st: 3, t: 'public', own: true, note: 'Podium utama, auditorium, & galeri literasi Perpustakaan Nasional RI.' },
  w481728138: { n: 'Perpustakaan Nasional RI · Gedung Cagar Budaya', h: 13.5, st: 3, t: 'public', own: true, note: 'Gedung Cagar Budaya Perpustakaan Nasional RI (eks Koning Willem III / rumah kolonial abad ke-19): fasad putih kolonial berkolom Tuscan & atap perisai terakota di muka Jl. Medan Merdeka Selatan.' },
  w229033904: { n: 'Lemhannas RI · Gedung Pancagatra', h: 14, st: 3, t: 'government_office', own: true, note: 'Gedung Pancagatra Lembaga Ketahanan Nasional RI (Jl. Medan Merdeka Selatan No. 10): balai seremonial beratap limasan Jawa-modern terakota & serambi kolom putih.' },
  w481723481: { n: 'Lemhannas RI · Gedung Trigatra & Menara Utama', h: 52, st: 3, t: 'government_office', own: true, note: 'Menara Utama Lembaga Ketahanan Nasional Republik Indonesia (Lemhannas RI): fasad modernis krem-putih berpita jendela kaca horizontal.' },
  w500623592: { n: 'Lemhannas RI · Gedung Astagatra', h: 42, st: 3, t: 'government_office', own: true, note: 'Gedung Astagatra & Pendidikan Lemhannas RI sisi selatan.' },
  w481723475: { n: 'Balai Kota DKI Jakarta · Blok G (Menara Gubernur)', h: 96, st: 3, t: 'governor_office', own: true, note: 'Balai Kota DKI Jakarta Blok G (24 lantai, 96 m, Jl. Medan Merdeka Selatan No. 8–9): menara putih berpita jendela kaca biru-abu horizontal rapat & tulang lift vertikal berusuk.' },
  w492898070: { n: 'Balai Kota DKI Jakarta · Pendopo Heritage Gubernur', h: 13, st: 3, t: 'governor_office', own: true, note: 'Pendopo Heritage Balai Kota DKI Jakarta (1890s): fasad kolonial-Betawi putih berlisplang gigi balang, atap limasan terakota & menara kubah belvedere, kolam air mancur granit bintang hitam, & tiang Merah-Putih.' },
  w481723458: { n: 'Gedung DPRD Provinsi DKI Jakarta', h: 70, st: 3, t: 'government_office', own: true, note: 'Gedung Dewan Perwakilan Rakyat Daerah (DPRD) Provinsi DKI Jakarta (Jl. Kebon Sirih No. 18): menara legislatif modern putih-biru di belakang kompleks Balai Kota.' },
  w483595350: { n: 'Balai Kota DKI Jakarta · Blok B', h: 15, st: 3, t: 'governor_office', own: true, note: 'Blok B Kompleks Balai Kota Provinsi DKI Jakarta.' },
  w483595349: { n: 'Balai Kota DKI Jakarta · Blok C', h: 15, st: 3, t: 'governor_office', own: true, note: 'Blok C Kompleks Balai Kota Provinsi DKI Jakarta.' },
  w483595351: { n: 'Balai Kota DKI Jakarta · Blok F', h: 16, st: 3, t: 'governor_office', own: true, note: 'Blok F Kompleks Balai Kota Provinsi DKI Jakarta.' },
  w483595359: { n: 'Balai Kota DKI Jakarta · Gedung Lama DPRD', h: 14, st: 3, t: 'townhall', own: true, note: 'Gedung Paripurna & Kompleks Selatan Balai Kota / DPRD DKI Jakarta.' },
  w155110897: { n: 'Istana Wakil Presiden RI · Gedung Utama II', h: 14, st: 3, t: 'government_office', own: true, note: 'Kompleks Istana / Sekretariat Wakil Presiden RI (Jl. Medan Merdeka Selatan No. 6): arsitektur neoklasik Indies putih berkolom Tuscan & atap perisai terakota.' },
  w229033902: { n: 'Istana Wakil Presiden RI · Gedung Utama I', h: 13.5, st: 3, t: 'government_office', own: true, note: 'Gedung Utama I Istana Wakil Presiden Republik Indonesia menghadap Taman Monas Selatan.' },
  w492898074: { n: 'Istana Wakil Presiden RI · Paviliun Heritage', h: 12, st: 3, t: 'government_office', own: true, note: 'Paviliun bersejarah kolonial putih beratap terakota di sayap timur Istana Wakil Presiden RI.' },
  w483595345: { n: 'Sekretariat Wakil Presiden RI · Gedung Sayap Selatan', h: 18, st: 3, t: 'government_office', own: true, note: 'Gedung perkantoran & layanan Sekretariat Wakil Presiden RI sisi Kebon Sirih.' },
  w598386576: { n: 'Sekretariat Wakil Presiden RI · Gedung Administrasi & Parkir', h: 18, st: 3, t: 'government_office', own: true, note: 'Gedung administrasi modern ber-louver batu krem Kompleks Setwapres RI.' },
  w492898264: { n: 'Lemhannas RI · Gapura & Pos Jaga Barat', h: 5.5, st: 3, t: 'government_office', own: true, note: 'Pos jaga & gapura gerbang barat Kompleks Lemhannas RI di Jl. Medan Merdeka Selatan.' },
  w492898265: { n: 'Lemhannas RI · Gapura & Pos Jaga Timur', h: 5.5, st: 3, t: 'government_office', own: true, note: 'Pos jaga & gapura gerbang timur Kompleks Lemhannas RI di Jl. Medan Merdeka Selatan.' },
  w492898263: { n: 'Lemhannas RI · Gedung Auditorium & Sayap Timur', h: 16, st: 3, t: 'government_office', own: true, note: 'Sayap timur & ruang serbaguna Kompleks Lemhannas RI berbatasan dengan Balai Kota DKI.' },
  w598383272: { n: 'Lemhannas RI · Gedung Pendidikan & Pengkajian', h: 18, st: 3, t: 'government_office', own: true, note: 'Gedung pendidikan pimpinan nasional & pengkajian strategis Lemhannas RI.' },
  w598383273: { n: 'Lemhannas RI · Gedung Serbaguna Selatan', h: 16, st: 3, t: 'government_office', own: true, note: 'Gedung penunjang & perpustakaan internal Lemhannas RI.' },
  w598383263: { n: 'Perpustakaan Nasional RI · Gedung Layanan Selatan', h: 20, st: 3, t: 'public', own: true, note: 'Sayap layanan koleksi & sirkulasi selatan Perpustakaan Nasional RI.' },
  w492898262: { n: 'Galeri Kepresidenan & Paviliun Layanan', h: 9.5, st: 3, t: 'public', own: true, note: 'Paviliun galeri budaya di antara Telkom STO Gambir dan Perpustakaan Nasional RI.' },
  w481723485: { n: 'Gedung Dewan Pers', h: 28, st: 3, t: 'office', own: true, note: 'Gedung Dewan Pers Republik Indonesia (Jl. Kebon Sirih No. 32–34): kantor media & pers 8 lantai berfasad batu krem, sirip perunggu, & tulisan 3D DEWAN PERS.' },
  w395204214: { n: 'Plasa Telkom Group Kebon Sirih', h: 20, st: 3, t: 'office', own: true, note: 'Gedung Plasa Telkom Group sisi Jl. Kebon Sirih dengan fasad kaca modern & panel surya atap.' },
  w481723487: { n: 'Pusat Pengkajian Strategis TNI (Pusjianstra)', h: 14, st: 3, t: 'government_office', own: true, note: 'Kompleks Pusjianstra TNI Jl. Kebon Sirih beratap limasan terakota & kolom batu.' },
  w481723489: { n: 'Telkom STO Gambir · Gedung Penunjang Selatan', h: 12, st: 3, t: 'office', own: true, note: 'Gedung teknis & generator Telkom STO Gambir.' },
  w481717806: { n: 'Masjid Ar-Rayhan Kementerian BUMN', h: 14, st: 3, t: 'mosque', own: true, note: 'Masjid Ar-Rayhan di belakang Kementerian BUMN & Hotel Mercure Sabang berkubah zamrud beriga & menara putih.' },
  w481717805: { n: 'Sabang Commercial & Hospitality Annex', h: 18, st: 3, t: 'commercial', own: true, note: 'Gedung komersial modern tepi Jl. H. Agus Salim selatan Hotel Mercure Sabang.' },
  w483595343: { n: 'Kedutaan Besar Amerika Serikat (U.S. Embassy Jakarta Chancery)', h: 42, st: 3, t: 'government_office', own: true, note: 'Gedung Chancery Kedutaan Besar Amerika Serikat di Jakarta (Jl. Medan Merdeka Selatan No. 3–5): menara diplomatik modern 10 lantai ber-brise-soleil batu pasir & podium taman berkeamanan tinggi.' },
  w492898073: { n: 'U.S. Embassy Jakarta · Paviliun Gerbang Konsuler', h: 6.5, st: 3, t: 'embassy', own: true, note: 'Paviliun keamanan & gerbang konsuler Kedutaan Besar Amerika Serikat di Jl. Medan Merdeka Selatan.' },
  w492898259: { n: 'Lemhannas RI · Pos Keamanan Gerbang Timur Dalam', h: 5.0, st: 3, t: 'government_office', own: true, note: 'Pos keamanan & utilitas gerbang timur dalam Kompleks Lemhannas RI.' },
  w492898261: { n: 'Lemhannas RI · Paviliun Pos Jaga Jl. Merdeka Selatan', h: 5.2, st: 3, t: 'government_office', own: true, note: 'Paviliun pos jaga depan perbatasan Lemhannas RI dan Balai Kota DKI Jakarta.' },
  w492898260: { n: 'Balai Kota DKI Jakarta · Paviliun Gerbang Barat', h: 6.5, st: 3, t: 'governor_office', own: true, note: 'Paviliun keamanan gerbang barat Kompleks Balai Kota DKI Jakarta.' },
  w481723477: { n: 'Lemhannas RI · Gedung Penunjang Barat', h: 12.0, st: 3, t: 'government_office', own: true, note: 'Gedung penunjang barat Kompleks Lemhannas RI berbatasan dengan Perpustakaan Nasional RI.' },
  w598383264: { n: 'Perpustakaan Nasional RI · Paviliun Cagar Budaya Timur', h: 9.5, st: 3, t: 'public', own: true, note: 'Paviliun pendamping cagar budaya sisi timur halaman Perpustakaan Nasional RI.' },
  w598386571: { n: 'Balai Kota DKI Jakarta · Blok D', h: 15.5, st: 3, t: 'governor_office', own: true, note: 'Blok D Kompleks Balai Kota DKI Jakarta di belakang Menara Blok G.' },
  w598386572: { n: 'Balai Kota DKI Jakarta · Blok E', h: 15.5, st: 3, t: 'governor_office', own: true, note: 'Blok E Penghubung antara Balai Kota Blok G dan Gedung DPRD Provinsi DKI Jakarta.' },
  w483595353: { n: 'Balai Kota DKI Jakarta · Sayap Tengah Selatan', h: 12.5, st: 3, t: 'townhall', own: true, note: 'Sayap tengah selatan Kompleks Balai Kota DKI Jakarta beratap limasan terakota.' },
  w483595352: { n: 'Balai Kota DKI Jakarta · Sayap Timur Dalam', h: 12.0, st: 3, t: 'townhall', own: true, note: 'Sayap timur dalam Kompleks Balai Kota DKI Jakarta berbatasan dengan Setwapres RI.' },
  w598386574: { n: 'Sekretariat Wakil Presiden RI · Sayap Barat', h: 15.0, st: 3, t: 'government_office', own: true, note: 'Gedung perkantoran sayap barat Kompleks Sekretariat Wakil Presiden RI.' },
  w483595356: { n: 'Sekretariat Wakil Presiden RI · Gedung Penunjang Kebon Sirih', h: 12.5, st: 3, t: 'government_office', own: true, note: 'Gedung penunjang selatan Kompleks Setwapres RI menghadap Jl. Kebon Sirih.' },
  w483595355: { n: 'Sekretariat Wakil Presiden RI · Paviliun Layanan', h: 10.5, st: 3, t: 'government_office', own: true, note: 'Paviliun layanan dan logistik Kompleks Sekretariat Wakil Presiden RI.' },
  w483595346: { n: 'Sekretariat Wakil Presiden RI · Gedung Arsip Selatan', h: 9.5, st: 3, t: 'government_office', own: true, note: 'Gedung arsip & layanan sisi selatan Sekretariat Wakil Presiden RI.' },
  w483595347: { n: 'Sekretariat Wakil Presiden RI · Paviliun Timur Selatan', h: 9.5, st: 3, t: 'government_office', own: true, note: 'Paviliun sisi timur selatan Sekretariat Wakil Presiden RI.' },
  w481728136: { n: 'Lemhannas RI · Gedung Asrama & Diklat Barat', h: 13.5, st: 3, t: 'government_office', own: true, note: 'Gedung diklat sisi barat Kompleks Lemhannas RI di Jl. Kebon Sirih.' },
  w481723484: { n: 'Gedung Dewan Pers · Paviliun Pers Kebon Sirih', h: 9.5, st: 3, t: 'office', own: true, note: 'Paviliun depan & gerai informasi Gedung Dewan Pers Jl. Kebon Sirih.' },
  w481723469: { n: 'Kompleks Perkantoran Kebon Sirih Tengah', h: 15.0, st: 3, t: 'office', own: true, note: 'Gedung perkantoran modernis koridor utara Jl. Kebon Sirih.' },
  w481723471: { n: 'Paviliun Kebon Sirih Tengah', h: 9.0, st: 3, t: 'office', own: true, note: 'Bangunan layanan koridor Jl. Kebon Sirih antara Pusjianstra TNI dan Plasa Telkom.' },
  w481723483: { n: 'Kementerian BUMN · Gedung Penunjang Selatan', h: 12.5, st: 3, t: 'government_office', own: true, note: 'Gedung penunjang dan fasilitas karyawan Kementerian BUMN RI.' },
  w598383269: { n: 'Kementerian BUMN · Gedung Parkir & Layanan Barat', h: 14.0, st: 3, t: 'government_office', own: true, note: 'Gedung layanan dan parkir penghubung antara Kementerian BUMN dan Menara Danareksa.' },
  w481717804: { n: 'Sabang Commercial Pavilion', h: 12.0, st: 3, t: 'commercial', own: true, note: 'Paviliun ritel dan perkantoran sudut Jl. H. Agus Salim & Jl. Kebon Sirih.' },
  w598383277: { n: 'Menara Multimedia Telkom · Podium Utara', h: 12.0, st: 3, t: 'office', own: true, note: 'Podium utara dan lobi Menara Multimedia Telkom Jl. Kebon Sirih.' },
  w483595337: { n: 'TelkomProperty Kebon Sirih', h: 16.5, st: 3, t: 'office', own: true, note: 'Kantor TelkomProperty Jl. Kebon Sirih No. 10 berfasad kaca-granit & aksen merah Telkom.' },
  w120691293: { n: 'Grand Kebon Sirih', h: 52.5, st: 3, t: 'office', own: true, note: 'Menara perkantoran Grand Kebon Sirih (Jl. Kebon Sirih No. 35): fasad kaca biru-perak ber-sirip vertikal krem & mahkota modern.' },
  w127340266: { n: 'Telkom Indonesia · Graha Kebon Sirih Selatan', h: 14.0, st: 3, t: 'office', own: true, note: 'Gedung perkantoran Telkom Indonesia sisi selatan Jl. Kebon Sirih.' },
  w127340263: { n: 'Gedung GMP Kebon Sirih', h: 14.0, st: 3, t: 'office', own: true, note: 'Gedung GMP di seberang Gedung DPRD Provinsi DKI Jakarta.' },
  w155112974: { n: 'Stature Tower Kebon Sirih', h: 26.0, st: 3, t: 'office', own: true, note: 'Menara perkantoran modern Stature Tower di koridor Jl. Kebon Sirih.' },
  w487370084: { n: 'Bank BNI · Kantor Cabang Kebon Sirih', h: 16.0, st: 3, t: 'bank', own: true, note: 'Gedung Bank Negara Indonesia (BNI) Cabang Kebon Sirih berfasad granit krem & aksen toska-oranye BNI.' },
  w481723463: { n: 'Hanurata Graha Kebon Sirih', h: 40.0, st: 3, t: 'office', own: true, note: 'Menara Hanurata Graha (Jl. Kebon Sirih No. 67–69): gedung perkantoran modernis klasik 11 lantai.' },
  w481723462: { n: 'Wisma Penta Kebon Sirih', h: 32.0, st: 3, t: 'office', own: true, note: 'Gedung Wisma Penta di koridor bisnis Jl. Kebon Sirih.' },
  w481723465: { n: 'Gedung SUCACO (Supreme Cable Company)', h: 32.0, st: 3, t: 'office', own: true, note: 'Kantor Pusat PT Supreme Cable Manufacturing & Commerce (SUCACO) Jl. Kebon Sirih No. 71.' },
  w155108680: { n: 'CIMB Niaga · Kebon Sirih', h: 14.5, st: 3, t: 'bank', own: true, note: 'Gedung Bank CIMB Niaga Cabang Kebon Sirih beraksen merah marun khas CIMB.' },

  /* ---- HOTELS, MERDEKA BARAT & MERDEKA TIMUR ---- */
  r8386188:   { n: 'Hotel Aryaduta Menteng · Podium & Kolam Laguna', h: 13, st: 3, t: 'hotel', own: true, note: 'Podium & taman kolam renang laguna tropis Hotel Aryaduta Menteng (Jl. Prajurit KKO Usman dan Harun No. 44–48, tepat di belakang Tugu Tani).' },
  w487370403: { n: 'Hotel Aryaduta Menteng (Menara 17 Lantai)', h: 68, st: 3, t: 'hotel', own: true, note: 'Hotel Aryaduta Menteng Jakarta (17 lantai, 68 m): menara hotel putih kembar terbelah dengan jembatan langit perunggu gelap di puncak, kolom jendela teluk lengkung, lampu kamar hangat, & logo neon ARYADUTA.' },
  r8386148:   { n: 'Hotel Mercure Jakarta Sabang', h: 34, st: 3, t: 'hotel', own: true, note: 'Hotel Mercure Jakarta Sabang (Jl. H. Agus Salim No. 11): fasad kaca biru-toska reflektif berkamar hangat, modul teluk kaca bertingkat, layar batik putih berlubang, kanopi plafon berukir Mercure HOTEL, & kolam renang halaman dalam.' },
  w497570492: { n: 'Mahkamah Konstitusi Republik Indonesia', h: 68, st: 3, t: 'government_office', own: true, note: 'Gedung Mahkamah Konstitusi RI (Jl. Medan Merdeka Barat No. 6): portiko neoklasik agung ber-9 kolom Korintia (simbol 9 Hakim Konstitusi), tangga granit lebar, kubah tembaga patina hijau beriga, & menara ziggurat putih-biru bertingkat.' },
  w201183548: { n: 'Galeri Nasional Indonesia · Gedung A (Heritage 1817)', h: 12, st: 3, t: 'museum', own: true, note: 'Galeri Nasional Indonesia Gedung A (Jl. Medan Merdeka Timur No. 14, eks Carpentier Alting Stichting 1817): gedung kolonial putih murni beratap limasan-pelana terakota cerah, pelataran basalt, patung baja geometris modernis, & barisan palem raja.' },
  w201183537: { n: 'Galeri Nasional Indonesia · Gedung B & C', h: 11.5, st: 3, t: 'museum', own: true, note: 'Sayap Pameran Tetap Gedung B & C Galeri Nasional Indonesia beratap terakota.' },
  w157490014: { n: 'Galeri Nasional Indonesia · Gedung D (Pameran Kontemporer)', h: 12, st: 3, t: 'museum', own: true, note: 'Gedung D & Ruang Serbaguna Galeri Nasional Indonesia.' },
  /* KKP Gedung Mina Bahari I-IV (w157490761, w29991024, w122152078, w490024506) owned canonically by pejambon-rspad-kkp.js */
  /* ---- LAPANGAN BANTENG TIMUR: OJK SOEMITRO DJOJOHADIKUSUMO / KEMENKO PEREKONOMIAN & DJKN ---- */
  w28705674:  { n: 'Kemenko Perekonomian · Kompleks Lapangan Banteng Timur', h: 36, st: 3, t: 'government_office', own: true, note: 'Kementerian Koordinator Bidang Perekonomian RI (Jl. Lapangan Banteng Timur No. 2–4): gedung neoklasik-modern putih-granit berkolonade & lambang Garuda Pancasila.' },
  w120555910: { n: 'OJK · Gedung Soemitro Djojohadikusumo & Kemenkeu DJKN', h: 52, st: 3, t: 'government_office', own: true, note: 'Gedung Soemitro Djojohadikusumo (Kantor Pusat OJK & Kementerian Keuangan RI, Lapangan Banteng Timur): fasad krem-kaca ber-3 sabuk horizontal puncak filosofi OJK & logo resmi OJK.' },
};

export function initMonasParkAndBI(ctx) {
  const { frame, hollowParapet } = ctx.LK;
  const {
    BID, LMK, LMSKIP, OCC, ORN, REC, WORLD_ANCHORS,
    addDet, archGlassPBR, archSolidPBR, box, centroid, cyl, edges, ext, flatPoly,
    goldM, hip, insetRing, lampLM, matAndesite, matBrassPBR, matDarkCharc, matLeafD, matLeafL,
    matTerra, matWhiteClean, mkArchSign, monasMarble, monasPlazaMat, obbOf, orient,
    patch, placeSignOnEdge, pts2, putArchSign, rep, scene, spireM, stallLM, stoneLM,
    tileM, w1Bronze, w1Champ, w1Green, w1PO, w1Pool, w1SkyGlass, waterMat, woodLM,
  } = ctx;

  /* ---- Bespoke PBR Material Palette for Monas Park, Bank Indonesia/OJK & SW Gateway ---- */
  const matBiGranite  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd5d0c4, roughness: 0.56, metalness: 0.05 }), 'biGranite',  { scale: 0.34, wetK: 0.22 });
  const matBiTrav     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcbc2ae, roughness: 0.62, metalness: 0.04 }), 'biTrav',     { scale: 0.38, wetK: 0.24 });
  const matBiRoof     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.62, metalness: 0.14 }), 'biSlateRf',  { scale: 0.45, wetK: 0.28 });
  const matBiBlueGls  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x236a92, roughness: 0.06, metalness: 0.16, ...w1PO }), 'biBlueGls', { floorH: 3.8, bayW: 2.2, envBoost: 1.95, nightLit: 1.15 });
  const matBiDomeGls  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x5ea3c2, roughness: 0.08, metalness: 0.18 }), 'biDomeGls', { floorH: 5.0, bayW: 2.8, envBoost: 1.85, nightLit: 0.55 });
  const matBiMosqueGn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2b7466, roughness: 0.44, metalness: 0.26 }), 'biMosqGn',   { scale: 0.42, wetK: 0.22 });
  const matIndDarkGls = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x18202a, roughness: 0.06, metalness: 0.20, ...w1PO }), 'indDarkGls', { floorH: 3.7, bayW: 2.0, envBoost: 1.85, nightLit: 1.10 });
  const matSaptaGls   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1d4f52, roughness: 0.07, metalness: 0.16, ...w1PO }), 'saptaGls',   { floorH: 3.8, bayW: 2.1, envBoost: 1.80, nightLit: 1.12 });
  const matMerdekaGls = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x3b789b, roughness: 0.06, metalness: 0.20, ...w1PO }), 'merdekaGls', { floorH: 3.9, bayW: 2.2, envBoost: 2.05, nightLit: 1.25 });
  const matAluLight   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdce1e6, roughness: 0.30, metalness: 0.54 }), 'aluLightMR', { scale: 0.36, wetK: 0.16 });
  const matBronzeSculp= archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x453526, roughness: 0.32, metalness: 0.78 }), 'bronzeScMR', { scale: 0.40, wetK: 0.14 });
  const matRedFlag    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc21e1e, roughness: 0.54, metalness: 0.02 }), 'redFlagMR',  { scale: 0.50, wetK: 0.16 });
  const matMrtBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x004b8d, roughness: 0.34, metalness: 0.22 }), 'mrtBluMR',   { scale: 0.46, wetK: 0.18 });
  const matMrtGreen   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x199b46, roughness: 0.36, metalness: 0.16 }), 'mrtGrnMR',   { scale: 0.46, wetK: 0.18 });
  const matJetGlow    = patch(new THREE.MeshStandardMaterial({ color: 0xeaf8ff, roughness: 0.14, metalness: 0.06 }), 'mrJetGlow', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.42, 0.80, 0.98) * (0.14 + 0.92 * uNight);');
  });

  const hipBox = (fr, uMid, vMid, y0, uw, vw, rise) =>
    hip(fr, uMid - uw * 0.5, uMid + uw * 0.5, vMid - vw * 0.5, vMid + vw * 0.5, y0, y0 + rise);

  /* Polygon-exact pitched roof (follows U/L/T-shaped footprints with ZERO courtyard overhang!) */
  const polyPitchedRoof = (ring, y0, rise, steps, mat, fid) => {
    let cur = ring;
    const dh = rise / steps;
    for (let s = 0; s < steps; s++) {
      LMK.put(mat, ext([cur], y0 + s * dh, y0 + (s + 1) * dh + 0.04), fid);
      const nxt = insetRing ? insetRing(cur, 1.45) : null;
      if (!nxt) break;
      cur = nxt;
    }
  };

  const makeSign = (key, title, sub, bg, fg, accent = null, wPx = 1024, hPx = 224) =>
    mkArchSign(wPx, hPx, key, (c, w, h) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      if (accent) { c.fillStyle = accent; c.fillRect(0, h - 20, w, 20); }
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `bold ${sub ? 64 : 84}px sans-serif`;
      c.fillText(title, w * 0.5, sub ? h * 0.40 : h * 0.52, w - 48);
      if (sub) {
        c.font = 'bold 34px sans-serif';
        c.globalAlpha = 0.9;
        c.fillText(sub, w * 0.5, h * 0.74, w - 56);
        c.globalAlpha = 1;
      }
    }, 'vec3(1.0, 0.98, 0.92)', 1.45);

  const pickFacingEdge = (ring, cx, cz, dirX, dirZ, minL = 10) => {
    const es = edges(ring, minL);
    let best = null, bestS = -1e9;
    for (const e of es) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      let nx = e.n[0], nz = e.n[1];
      if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const dot = nx * dirX + nz * dirZ;
      const sc = dot * 3.0 + Math.min(e.l, 55) * 0.025;
      if (sc > bestS) { bestS = sc; best = { ...e, ox: nx, oz: nz, mx, mz }; }
    }
    return best;
  };

  const pushOccRect = (cx, cz, hw, hd) => {
    OCC.push([[cx - hw, cz - hd], [cx + hw, cz - hd], [cx + hw, cz + hd], [cx - hw, cz + hd]]);
  };

  const addFlagpole = (x, z, y0, H, fid, yaw = 0) => {
    LMK.put(matWhiteClean, cyl(x, z, y0, 0.55, 0.42, 0.30, 8), fid);
    LMK.put(matAluLight, cyl(x, z, y0 + 0.55, H - 0.55, 0.11, 0.06, 8), fid);
    LMK.put(goldM, new THREE.SphereGeometry(0.18, 8, 6).translate(x, y0 + H + 0.12, z), fid);
    const fFr = frame(x, z, yaw);
    LMK.put(matRedFlag,    box(fFr, 1.55, 0, y0 + H - 1.15, 3.0, 0.96, 0.08), fid);
    LMK.put(matWhiteClean, box(fFr, 1.55, 0, y0 + H - 2.11, 3.0, 0.96, 0.08), fid);
  };

  const addPalm = (x, z, y0, H, fid) => {
    LMK.put(stoneLM, cyl(x, z, y0, 0.55, 0.65, 0.55, 6), fid);
    LMK.put(woodLM, cyl(x, z, y0 + 0.55, H, 0.24, 0.14, 7), fid);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const f = frame(x, z, a);
      LMK.put(k % 2 === 0 ? matLeafL : matLeafD, box(f, 1.55, 0, y0 + H + 0.15, 2.8, 0.22, 0.72), fid);
    }
  };

  /* ============================================================================
     PART A: ACCURATE TAMAN MONAS LAYOUT (1:1 GOOGLE MAPS IMAGE 1 & MONAS_SELATAN)
     ============================================================================ */
  const monasId = ctx.state.MONAS?.id ?? -1;
  const waSeats = WORLD_ANCHORS ? WORLD_ANCHORS.seats : null;

  /* A1) PLAZA SELATAN MONAS (REVITALISASI MONAS SELATAN: w1160209468 & Kolam w28830076)
         Granite ceremonial framing, stepped viewing bleachers, twin lamp boulevards,
         reflecting pool coping, water jets and a single south flagpole. */
  {
    const poolCx = -43.8, poolCz = -583.8, poolHW = 23.8, poolHD = 47.6;
    const plzCx  = -46.8, plzCz  = -455.0, plzHW  = 40.0, plzHD  = 58.0;
    const yG = 0.22;
    /* Keep trees strictly off the revitalized South Plaza & Reflecting Pool */
    pushOccRect(poolCx, poolCz, poolHW + 4.5, poolHD + 3.5);
    pushOccRect(plzCx, plzCz, plzHW + 3.0, plzHD + 2.0);
    /* Crisp granite coping rim & raised clean water plane around the South Reflecting Pool (w28830076) — zero ground Z-fighting! */
    LMK.put(waterMat, new THREE.BoxGeometry(poolHW * 2 - 0.4, 0.14, poolHD * 2 - 0.4).translate(poolCx, yG + 0.12, poolCz), monasId);
    for (const sd of [-1, 1]) {
      LMK.put(monasMarble, new THREE.BoxGeometry(1.15, 0.42, poolHD * 2 + 1.8).translate(poolCx + sd * (poolHW + 0.45), yG + 0.18, poolCz), monasId);
      LMK.put(monasMarble, new THREE.BoxGeometry(poolHW * 2 + 2.2, 0.42, 1.15).translate(poolCx, yG + 0.18, poolCz + sd * (poolHD + 0.45)), monasId);
      /* Flanking linear stone seating terraces & green planter strips alongside the reflecting pool */
      LMK.put(stoneLM, new THREE.BoxGeometry(2.6, 0.46, poolHD * 1.85).translate(poolCx + sd * (poolHW + 3.6), yG + 0.20, poolCz), monasId);
      LMK.put(matLeafD, new THREE.BoxGeometry(1.8, 0.38, poolHD * 1.76).translate(poolCx + sd * (poolHW + 3.6), yG + 0.56, poolCz), monasId);
    }
    /* Ceremonial dancing water jets running down the center of the South Reflecting Pool */
    for (let z = poolCz - 38; z <= poolCz + 38; z += 9.5) {
      LMK.put(stoneLM, cyl(poolCx, z, 0.16, 0.36, 0.48, 0.34, 8), monasId);
      LMK.put(matJetGlow, cyl(poolCx, z, 0.48, 3.4, 0.18, 0.42, 7), monasId);
    }
    /* Revitalized Plaza Selatan Monas ceremonial granite apron + geometric dark andesite paving bands + flag colonnade + illuminated bollards */
    LMK.put(monasPlazaMat, new THREE.BoxGeometry(plzHW * 2 - 2, 0.42, plzHD * 2 - 6).translate(plzCx, yG - 0.10, plzCz), monasId);
    for (let gz = plzCz - 44; gz <= plzCz + 44; gz += 17.6) {
      LMK.put(matAndesite, new THREE.BoxGeometry(plzHW * 2 - 8, 0.04, 1.35).translate(plzCx, yG + 0.12, gz), monasId);
    }
    for (let gx = plzCx - 24; gx <= plzCx + 24; gx += 16.0) {
      LMK.put(matAndesite, new THREE.BoxGeometry(1.25, 0.04, plzHD * 2 - 14).translate(gx, yG + 0.12, plzCz), monasId);
    }
    /* Central ceremonial stone medallion & perimeter stepped granite planter benches */
    LMK.put(monasMarble, new THREE.CylinderGeometry(8.6, 8.8, 0.14, 24).translate(plzCx, yG + 0.14, plzCz), monasId);
    LMK.put(matAndesite, new THREE.CylinderGeometry(6.8, 6.8, 0.16, 24).translate(plzCx, yG + 0.15, plzCz), monasId);
    addFlagpole(plzCx, plzCz + plzHD - 9, yG + 0.11, 18, monasId, Math.PI * 0.5);
    for (const sd of [-1, 1]) {
      /* Raised granite edge planter & ceremonial steps along East/West edges of Plaza Selatan */
      LMK.put(stoneLM, new THREE.BoxGeometry(2.8, 0.54, plzHD * 1.88).translate(plzCx + sd * (plzHW - 1.2), yG + 0.25, plzCz), monasId);
      LMK.put(matLeafL, new THREE.BoxGeometry(1.9, 0.34, plzHD * 1.80).translate(plzCx + sd * (plzHW - 1.2), yG + 0.62, plzCz), monasId);
      for (let z = plzCz - 48; z <= plzCz + 46; z += 15.5) {
        const lx = plzCx + sd * (plzHW - 4.4);
        LMK.put(spireM, cyl(lx, z, yG, 0.55, 0.26, 0.18, 6), monasId);
        LMK.put(spireM, cyl(lx, z, yG + 0.55, 4.1, 0.09, 0.06, 6), monasId);
        LMK.put(lampLM, new THREE.SphereGeometry(0.28, 7, 6).translate(lx, yG + 4.82, z), monasId);
        LMK.put(goldM, new THREE.ConeGeometry(0.30, 0.18, 7).translate(lx, yG + 5.12, z), monasId);
        /* Low architectural illuminated bollard along inner ceremonial edge */
        LMK.put(spireM, cyl(lx - sd * 2.8, z + 7.5, yG, 0.92, 0.11, 0.10, 6), monasId);
        LMK.put(lampLM, cyl(lx - sd * 2.8, z + 7.5, yG + 0.80, 0.18, 0.115, 0.115, 6), monasId);
        /* Granite park benches along the ceremonial avenue */
        LMK.put(woodLM, new THREE.BoxGeometry(0.65, 0.46, 2.3).translate(lx - sd * 1.5, yG + 0.26, z + 5.0), monasId);
        if (waSeats) waSeats.push({ x: lx - sd * 1.5, y: yG + 0.05, z: z + 5.0, yaw: sd > 0 ? Math.PI : 0, kind: 'monas', occ: -1 });
      }
    }
  }

  /* A2) SUMBU UTARA MONAS: PATUNG PANGERAN DIPONEGORO + KOLAM REFLEKSI UTARA + DIAMOND PLAZA
         1:1 Google Maps Image 1 straight north of Monas facing Istana Merdeka! */
  {
    const nx = -36.5, yG = 0.22;
    /* North Reflecting Pool (z = -1196 .. -1124, 18 x 72 m) */
    const npCz = -1160, npHW = 9.0, npHD = 36.0;
    pushOccRect(nx, npCz, npHW + 3.5, npHD + 3.5);
    const nOut = [[nx - npHW, npCz - npHD], [nx + npHW, npCz - npHD], [nx + npHW, npCz + npHD], [nx - npHW, npCz + npHD]];
    const nIn  = [[nx - npHW + 0.9, npCz - npHD + 0.9], [nx + npHW - 0.9, npCz - npHD + 0.9], [nx + npHW - 0.9, npCz + npHD - 0.9], [nx - npHW + 0.9, npCz + npHD - 0.9]];
    LMK.put(monasMarble, ext([nOut, nIn.slice().reverse()], yG, 0.62), monasId);
    const nWater = new THREE.Mesh(flatPoly([nIn], 0.46, monasId), waterMat);
    nWater.receiveShadow = true; scene.add(nWater);
    for (let z = npCz - 26; z <= npCz + 26; z += 13) {
      LMK.put(matJetGlow, cyl(nx, z, 0.44, 2.4, 0.14, 0.32, 6), monasId);
    }
    /* Patung Pangeran Diponegoro (z = -1096, heroic bronze equestrian monument facing North to Istana!) */
    const dx = nx, dz = -1096;
    pushOccRect(dx, dz, 11.5, 11.5);
    LMK.put(monasPlazaMat, new THREE.BoxGeometry(18.5, 0.24, 18.5).translate(dx, yG + 0.08, dz), monasId);
    LMK.put(monasMarble, new THREE.BoxGeometry(12.5, 0.45, 12.5).translate(dx, yG + 0.28, dz), monasId);
    LMK.put(monasMarble, new THREE.BoxGeometry(9.2, 0.65, 9.2).translate(dx, yG + 0.76, dz), monasId);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const lx = dx + sx * 7.8, lz = dz + sz * 7.8;
      LMK.put(spireM, cyl(lx, lz, yG + 0.16, 3.8, 0.12, 0.08, 6), monasId);
      LMK.put(lampLM, new THREE.SphereGeometry(0.26, 7, 6).translate(lx, yG + 4.12, lz), monasId);
      LMK.put(goldM,  new THREE.ConeGeometry(0.28, 0.16, 7).translate(lx, yG + 4.38, lz), monasId);
      LMK.put(stoneLM,  new THREE.BoxGeometry(3.4, 0.42, 1.4).translate(dx + sx * 7.2, yG + 0.34, dz + sz * 3.8), monasId);
      LMK.put(matLeafD, new THREE.BoxGeometry(2.8, 0.36, 0.9).translate(dx + sx * 7.2, yG + 0.64, dz + sz * 3.8), monasId);
    }
    LMK.put(stoneLM,     new THREE.BoxGeometry(4.2, 3.6, 6.2).translate(dx, yG + 2.85, dz), monasId);
    LMK.put(goldM,       new THREE.BoxGeometry(4.45, 0.24, 6.45).translate(dx, yG + 4.72, dz), monasId);
    /* Rearing bronze horse + Diponegoro silhouette (pointing north toward -Z) */
    const ySt = yG + 4.85;
    LMK.put(matBronzeSculp, new THREE.BoxGeometry(1.15, 1.35, 3.0).rotateX(-0.28).translate(dx, ySt + 1.95, dz - 0.15), monasId); // horse torso rearing
    LMK.put(matBronzeSculp, new THREE.BoxGeometry(0.62, 1.45, 0.72).rotateX(0.35).translate(dx, ySt + 2.95, dz - 1.45), monasId); // horse neck & head
    for (const sx of [-0.42, 0.42]) {
      LMK.put(matBronzeSculp, cyl(dx + sx, dz + 0.85, ySt, 1.75, 0.16, 0.13, 6), monasId); // hind legs planted
      LMK.put(matBronzeSculp, new THREE.BoxGeometry(0.24, 1.35, 0.24).rotateX(-0.78).translate(dx + sx, ySt + 2.05, dz - 1.65), monasId); // rearing front legs
    }
    LMK.put(matBronzeSculp, cyl(dx, dz + 0.05, ySt + 2.55, 1.95, 0.34, 0.26, 7), monasId); // Prince Diponegoro torso & turban
    LMK.put(matBronzeSculp, new THREE.SphereGeometry(0.34, 8, 6).translate(dx, ySt + 4.72, dz + 0.05), monasId); // head + sorban
    LMK.put(matBronzeSculp, new THREE.BoxGeometry(0.95, 1.25, 0.18).rotateX(0.45).translate(dx, ySt + 3.25, dz + 0.75), monasId); // flowing cloak
    /* North Diamond Ceremonial Plaza (z = -1248, facing Jl. Medan Merdeka Utara & Istana Merdeka!) */
    const dCz = -1248;
    pushOccRect(nx, dCz, 24, 24);
    LMK.put(monasPlazaMat, new THREE.BoxGeometry(34, 0.24, 34).rotateY(Math.PI * 0.25).translate(nx, yG + 0.10, dCz), monasId);
    LMK.put(monasMarble,   new THREE.BoxGeometry(16, 0.46, 16).rotateY(Math.PI * 0.25).translate(nx, yG + 0.22, dCz), monasId);
    LMK.put(matLeafL,      new THREE.BoxGeometry(11, 0.56, 11).rotateY(Math.PI * 0.25).translate(nx, yG + 0.28, dCz), monasId);
    addFlagpole(nx - 14.5, dCz - 10, yG, 14.0, monasId, 0);
    addFlagpole(nx + 14.5, dCz - 10, yG, 14.0, monasId, 0);
  }

  /* A3) GALERI MRT JAKARTA MONAS (SW Park, -352, -552 — visible on Google Maps Image 3!)
         Modern curved glass-and-teak low-rise pavilion + MRT Jakarta blue-green totem! */
  {
    const gx = -352, gz = -552, yG = 0.20;
    pushOccRect(gx, gz, 18, 12);
    const fr = frame(gx, gz, -0.45);
    LMK.put(stoneLM,       box(fr, 0, 0, yG, 26.0, 0.42, 13.5), monasId);
    LMK.put(w1SkyGlass,    box(fr, 0, 0, yG + 0.42, 22.0, 4.4, 9.6), monasId);
    LMK.put(woodLM,        box(fr, 0, 0, yG + 4.82, 27.6, 0.36, 14.4), monasId);
    LMK.put(matBiRoof,     box(fr, 0, 0, yG + 5.18, 27.4, 0.28, 14.0), monasId);
    for (const sd of [-1, 1]) {
      LMK.put(matWhiteClean, box(fr, 0, sd * 7.15, yG + 5.10, 28.2, 0.36, 0.44), monasId);
      LMK.put(matWhiteClean, box(fr, sd * 13.9, 0, yG + 5.10, 0.44, 0.36, 14.7), monasId);
    }
    for (let u = -11; u <= 11; u += 5.5) {
      for (const v of [-5.8, 5.8]) LMK.put(matDarkCharc, cyl(...fr.P(u, v), yG + 0.42, 4.4, 0.16, 0.16, 6), monasId);
    }
    /* MRT Jakarta Blue-Green Totem outside Galeri MRT Monas */
    const [tx, tz] = fr.P(15.2, 3.8);
    LMK.put(matMrtBlue,  new THREE.BoxGeometry(0.9, 4.2, 0.35).rotateY(fr.ry).translate(tx, yG + 2.1, tz), monasId);
    LMK.put(matMrtGreen, new THREE.BoxGeometry(0.24, 4.2, 0.38).rotateY(fr.ry).translate(tx + 0.35, yG + 2.1, tz), monasId);
    const sMrt = makeSign('mrtMonasGal', 'GALERI MRT MONAS', 'MRT JAKARTA · FASE 2A', '#004b8d', '#ffffff', '#199b46');
    putArchSign(sMrt, 9.6, 1.35, fr, 0, 7.55, yG + 5.10, 0);
  }

  // Match the existing fence piers. Keep leaves folded against the fence
  // instead of inventing a guardhouse or blocking the pedestrian opening.
  const fence=monasFenceSet(ctx);
  for (const gate of fence.gaps) {
    if (!gate.n) continue;
    for (const end of [gate.a,gate.b]) {
      const [x,z]=end;
      LMK.put(goldM,cyl(x,z,3.91,.13,.079,.055,8),monasId);
      LMK.put(goldM,new THREE.SphereGeometry(.115,8,6).translate(x,4.08,z),monasId);
      const way=fence.perimeter.find(({p})=>p[0]===end || p.at(-1)===end);
      if (!way) continue;
      const next=way.p[0]===end?way.p[1]:way.p.at(-2);
      const dx=next[0]-x,dz=next[1]-z;
      const width=Math.min(Math.hypot(dx,dz)-.6,gate.w*.42,3.2);
      if (width<1) continue;
      const f=frame(x,z,Math.atan2(dz,dx));
      const offset=(f.v[0]*(-37-x)+f.v[1]*(-909-z)>0?1:-1)*.31;
      const n=Math.ceil(width/.17);
      for (let i=0;i<=n;i++) {
        const u=.46+width*i/n, top=2.22+.36*Math.sin(Math.PI*i/n);
        LMK.put(w1Green,box(f,u,offset,.24,.04,top-.24,.055),monasId);
        if (i%3===0) LMK.put(goldM,cyl(...f.P(u,offset),top,.095,.045,.014,5),monasId);
      }
      for (const y of [.28,1.94]) LMK.put(w1Green,box(f,.46+width/2,offset,y,width,.084,.085),monasId);
    }
  }
  /* Taman Rusa Monas viewing terrace & stylized bronze deer accents (SE park lawn) */
  {
    const rx = 185, rz = -530, f = frame(rx, rz, 0);
    for (let u = -22; u <= 22; u += 4.4) {
      LMK.put(woodLM, cyl(rx + u, rz - 14, 0.14, 1.35, 0.08, 0.08, 5), monasId);
      LMK.put(woodLM, cyl(rx + u, rz + 14, 0.14, 1.35, 0.08, 0.08, 5), monasId);
    }
    LMK.put(woodLM, box(f, 0, -14, 1.15, 44, 0.10, 0.10), monasId);
    LMK.put(woodLM, box(f, 0,  14, 1.15, 44, 0.10, 0.10), monasId);
    for (const [dx, dz, ry] of [[-8, -2, 0.4], [-2, 4, -0.8], [6, -3, 1.2], [11, 3, -0.2], [1, -6, 2.1]]) {
      const df = frame(rx + dx, rz + dz, ry);
      LMK.put(w1Champ, box(df, 0, 0, 0.85, 1.25, 0.58, 0.44), monasId);
      LMK.put(w1Champ, box(df, 0.58, 0, 1.35, 0.26, 0.62, 0.26), monasId);
      LMK.put(woodLM,  cyl(rx + dx - 0.35, rz + dz, 0.15, 0.72, 0.06, 0.06, 5), monasId);
      LMK.put(woodLM,  cyl(rx + dx + 0.35, rz + dz, 0.15, 0.72, 0.06, 0.06, 5), monasId);
    }
  }

  /* ============================================================================
     PART B: BANK INDONESIA & OJK SUPER-COMPLEX (1:1 BI_TWINS2, BI_UTAMA, BI_DOME)
     ============================================================================ */

  /* B1) GEDUNG UTAMA BANK INDONESIA / GEDUNG KEBON SIRIH (w499205077)
         1960s tropical modernist stone egg-crate brise-soleil + dark charcoal-slate hipped roof! */
  addDet('w499205077', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 20.5;
    LMK.put(matAndesite, ext([scaleR(ring, 1.008)], 0, 2.2), fid);
    LMK.put(matBiTrav,   ext([scaleR(ring, 0.992)], 2.2, H - 2.4), fid);
    /* White clerestory window band directly beneath the dark slate eaves (bi_dome.jpg!) */
    LMK.put(matBiBlueGls, ext([scaleR(ring, 0.978)], H - 2.4, H - 0.3), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.015)], H - 0.4, H + 0.35), fid);
    /* Polygon-exact dark charcoal-slate pitched hipped roof following the true U-shaped footprint (open courtyard!) */
    polyPitchedRoof(scaleR(ring, 1.016), H + 0.35, 6.4, 5, matBiRoof, fid);
    /* Deep square stone egg-crate brise-soleil grilles across all major elevations (bi_dome.jpg!) */
    for (const e of edges(ring, 12)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.5; s += 2.6) {
        LMK.put(matBiGranite, box(e.fr, s, -0.42 * outS, 2.6, 0.34, H - 5.2, 0.85), fid);
      }
      for (const y of [5.6, 9.2, 12.8, 16.4]) {
        LMK.put(matBiGranite, box(e.fr, e.l * 0.5, -0.38 * outS, y, e.l - 0.8, 0.36, 0.78), fid);
      }
    }
    /* 1:1 ojk_bi_0.jpg: Projecting white cantilevered front entrance canopy on 6 dark granite columns +
       white balcony railing + STANDING 3D GOLDEN "BANK INDONESIA" LETTERS & royal palms facing Thamrin (+X)! */
    const eEast = pickFacingEdge(ring, cx, cz, 1, 0, 12);
    if (eEast) {
      const cFr = frame(eEast.mx + eEast.ox * 2.6, eEast.mz + eEast.oz * 2.6, Math.atan2(-eEast.ox, eEast.oz));
      const canW = Math.min(30, eEast.l * 0.72);
      /* White cantilevered roof slab embedded -1.0m INTO wall (-1.0 -> +6.2m) + mezzanine balcony deck */
      LMK.put(matWhiteClean, box(cFr, 0, 0, 6.2, canW, 0.78, 7.2), fid);
      LMK.put(matWhiteClean, box(cFr, 0, -0.3, 2.8, canW - 1.2, 0.42, 5.8), fid);
      LMK.put(matWhiteClean, box(cFr, 0, 2.4, 3.22, canW - 1.6, 0.92, 0.16), fid);
      /* 6 monumental dark granite square columns supporting canopy (grounded y = -0.2 -> 6.3m!) */
      for (let k = 0; k < 6; k++) {
        const u = -canW * 0.44 + (k / 5) * (canW * 0.88);
        LMK.put(matAndesite, box(cFr, u, 2.6, -0.2, 0.78, 6.45, 0.78), fid);
      }
      /* STANDING GOLDEN METALLIC "BANK INDONESIA" LETTERS anchored with posts directly into canopy slab! */
      const sBIGold = mkArchSign(1024, 160, 'biUtamaGold3D', (c, w, h) => {
        c.clearRect(0, 0, w, h);
        const grad = c.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#fff2b0'); grad.addColorStop(0.5, '#e2b542'); grad.addColorStop(1, '#9c731c');
        c.fillStyle = grad; c.strokeStyle = '#6b4c10'; c.lineWidth = 4;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 84px Georgia, serif';
        c.strokeText('BANK INDONESIA', w * 0.5, h * 0.56, w - 36);
        c.fillText('BANK INDONESIA', w * 0.5, h * 0.56, w - 36);
      }, 'vec3(1.18, 0.94, 0.42)', 2.15);
      mountLogoOnEdge(ctx, eEast, cx, cz, 8.10, Math.min(25, canW * 0.86), 2.3, sBIGold, 5.95, {
        label: 'BI_Utama_Gold', rooftop: { roofY: 6.95, postMat: matWhiteClean, fid },
      });
      /* Official Bank Indonesia emblem plaque flush on upper frieze wall */
      const sBIOff = mkOfficialLogoMat(ctx, 'bank-indonesia', {
        mode: 'fascia', bg: '#f6f5f0', accent: '#123e7a',
        wPx: 1024, hPx: 260, glowCol: 'vec3(0.95, 0.98, 1.0)', nightGain: 1.50,
      });
      mountLogoFlushOnRing(ctx, scaleR(ring, 1.000), cx, cz, 1, 0, H - 1.8, 17.5, 3.2, sBIOff, {
        off: 0.42, backing: { mat: matBiGranite, fid }, label: 'BI_Utama_Logo',
      });
      for (let k = -2; k <= 2; k++) {
        const px = eEast.mx + eEast.ox * 8.2 - eEast.oz * (k * 9.5);
        const pz = eEast.mz + eEast.oz * 8.2 + eEast.ox * (k * 9.5);
        addPalm(px, pz, 0.15, 10.5, fid);
      }
    }
  });

  /* B2) PODIUM & KUBAH GEODESIK KACA RAKSASA OJK–BI (r9117609)
         The unmistakable Ø42m ribbed geodesic circular dome right between the twin towers! */
  addDet('r9117609', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 15.5;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.004)], -0.18, 2.0), fid);
    LMK.put(matBiBlueGls, ext([scaleR(ring, 0.982)], 2.0, H - 0.6), fid);
    LMK.put(matBiGranite, ext([scaleR(ring, 1.002)], 2.0, 5.4), fid);
    LMK.put(matBiGranite, ext([scaleR(ring, 1.002)], 7.8, 10.4), fid);
    LMK.put(matBiGranite, ext([scaleR(ring, 1.002)], 12.8, H - 0.4), fid);
    /* Recessed waterproof dark-slate podium deck + true hollow perimeter parapet (zero blinding white slab!) */
    LMK.put(matBiRoof, ext([scaleR(ring, 0.996)], H - 0.6, H + 0.08), fid);
    const biPodIn = (insetRing && insetRing(ring, 1.35)) || scaleR(ring, 0.94);
    LMK.put(matBiGranite, ext([scaleR(ring, 1.008), biPodIn.slice().reverse()], H - 0.4, H + 0.95), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.010), biPodIn.slice().reverse()], H + 0.90, H + 1.15), fid);

    /* ICONIC Ø42m RIBBED GEODESIC CIRCULAR GLASS-AND-WHITE OJK DOME at (-663.5, -205.5)! */
    const dCx = -663.5, dCz = -205.5, dR = 20.8, yBase = H + 0.4;
    /* Circular stepped granite drum base */
    LMK.put(matBiGranite,  cyl(dCx, dCz, yBase, 3.2, dR + 1.2, dR + 0.4, 32), fid);
    LMK.put(matWhiteClean, cyl(dCx, dCz, yBase + 3.2, 0.65, dR + 0.6, dR + 0.6, 32), fid);
    /* Reflective sky-blue dome hemisphere (flattened spherical profile) */
    const domeGeo = new THREE.SphereGeometry(dR, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.47);
    domeGeo.scale(1, 0.62, 1);
    domeGeo.translate(dCx, yBase + 3.6, dCz);
    LMK.put(matBiDomeGls, domeGeo, fid);
    /* 24 crisp white radial meridian ribs + 4 concentric latitude ring purlins (1:1 Image 3!) */
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const pts = [];
      for (let s = 0; s <= 10; s++) {
        const phi = (s / 10) * Math.PI * 0.46;
        const rr = Math.cos(phi) * (dR + 0.24);
        const yy = yBase + 3.6 + Math.sin(phi) * dR * 0.62 + 0.18;
        pts.push(new THREE.Vector3(dCx + Math.cos(a) * rr, yy, dCz + Math.sin(a) * rr));
      }
      LMK.put(matWhiteClean, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.22, 5), fid);
    }
    for (const frac of [0.18, 0.38, 0.58, 0.78]) {
      const phi = frac * Math.PI * 0.47;
      const rr = Math.cos(phi) * (dR + 0.22);
      const yy = yBase + 3.6 + Math.sin(phi) * dR * 0.62 + 0.12;
      LMK.put(matWhiteClean, new THREE.TorusGeometry(rr, 0.20, 6, 36).rotateX(Math.PI * 0.5).translate(dCx, yy, dCz), fid);
    }
    /* Sunlit crown oculus lantern atop the OJK dome */
    const yTop = yBase + 3.6 + Math.sin(Math.PI * 0.47) * dR * 0.62;
    LMK.put(matWhiteClean, cyl(dCx, dCz, yTop - 0.2, 1.4, 3.8, 3.4, 16), fid);
    LMK.put(lampLM,        cyl(dCx, dCz, yTop + 1.0, 0.45, 2.8, 2.2, 16), fid);
  });

  /* B3) TWIN TOWERS BANK INDONESIA & OJK:
         - Menara Sjafrudin Prawiranegara (w655649067, 112m): Bank Indonesia HQ tower + REAL official Bank Indonesia logo!
         - Menara Radius Prawiro (w655649064, 104m): OJK HQ tower differentiated with crimson-silver crown accent trim +
           REAL OFFICIAL OJK RED SWOOPING-ARC LOGO (`ojk.png`) on East (Thamrin) & North (Monas) + street totem! */
  const matOjkRed = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb61c24, roughness: 0.36, metalness: 0.16 }), 'ojkRedTrim', { scale: 0.42, wetK: 0.18 });
  const buildBITwinTower = (id, H, isOJK) => {
    addDet(id, ({ r, fid, ring, o, cx, cz, scaleR }) => {
      const uSpan = o.u1 - o.u0, vSpan = o.v1 - o.v0;
      const uMid = (o.u0 + o.u1) * 0.5, vMid = (o.v0 + o.v1) * 0.5;
      /* Full-height reflective sky-blue curtain-wall inner shaft */
      LMK.put(matBiBlueGls, ext([scaleR(ring, 0.975)], 14, H - 9.5), fid);
      /* 3 stepped postmodern light-granite articulated cladding tiers (bi_twins2.jpg + ojk_bi_0.jpg!) */
      LMK.put(matBiGranite, ext([scaleR(ring, 1.005)], 0, 26), fid);
      LMK.put(matBiGranite, ext([scaleR(ring, 0.996)], 26, H * 0.58), fid);
      if (isOJK) {
        /* Distinct OJK crimson-silver podium cornice & mid-tower accent collar differentiating Radius Prawiro from BI! */
        LMK.put(matOjkRed, ext([scaleR(ring, 1.012)], 25.4, 26.5), fid);
        LMK.put(matOjkRed, ext([scaleR(ring, 1.004)], H * 0.58 - 0.5, H * 0.58 + 0.5), fid);
      }
      /* Asymmetric stepped upper stone corner piers exposing wide sky-blue glass crown on upper 6 floors! */
      const hGlassTop = H - 9.5;
      for (const su of [-1, 1]) {
        const pierH = su < 0 ? H * 0.78 : H * 0.72;
        LMK.put(matBiGranite, box(o, uMid + su * (uSpan * 0.34), vMid, 24, uSpan * 0.28, pierH - 24, vSpan * 0.98), fid);
      }
      /* Rhythmic granite horizontal window grid + vertical pilasters across lower & mid facade */
      for (const e of edges(ring, 12)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let y = 18; y < H * 0.74; y += 3.85) {
          LMK.put(matBiGranite, box(e.fr, e.l * 0.5, -0.26 * outS, y, e.l + 0.2, 1.25, 0.42), fid);
        }
        for (let s = 2.4; s < e.l - 1.8; s += 3.6) {
          LMK.put(matBiGranite, box(e.fr, s, -0.32 * outS, 16, 0.56, H * 0.62 - 16, 0.52), fid);
        }
      }
      /* Upper cornice collar + iconic WHITE ALUMINUM LATTICE-TRUSS PITCHED ROOF CROWN (ojk_bi_0.jpg!) */
      LMK.put(matWhiteClean, box(o, uMid, vMid, hGlassTop, uSpan * 0.98, 1.4, vSpan * 0.96), fid);
      LMK.put(matAluLight,   hipBox(o, uMid, vMid, hGlassTop + 1.4, uSpan * 0.94, vSpan * 0.92, 5.4), fid);
      for (let du = -uSpan * 0.42; du <= uSpan * 0.42; du += 3.2) {
        LMK.put(matWhiteClean, box(o, uMid + du, vMid - vSpan * 0.46, hGlassTop + 0.6, 0.32, 3.2, 0.48), fid);
        LMK.put(matWhiteClean, box(o, uMid + du, vMid + vSpan * 0.46, hGlassTop + 0.6, 0.32, 3.2, 0.48), fid);
      }
      LMK.put(matWhiteClean, box(o, uMid, vMid, hGlassTop + 5.8, uSpan * 0.44, 3.4, vSpan * 0.36), fid);
      LMK.put(matDarkCharc,  box(o, uMid, vMid, hGlassTop + 6.4, uSpan * 0.45, 2.2, vSpan * 0.32), fid);
      for (let du = -uSpan * 0.19; du <= uSpan * 0.19; du += 2.2) {
        LMK.put(matWhiteClean, box(o, uMid + du, vMid, hGlassTop + 6.2, 0.24, 2.8, vSpan * 0.38), fid);
      }
      /* REAL OFFICIAL BRANDING: OJK red swooping-arc logo vs Bank Indonesia blue emblem on East (Thamrin) & North (Monas)! */
      const sMat = isOJK
        ? mkOfficialLogoMat(ctx, 'ojk', {
            mode: 'fascia', bg: '#f8f7f5', accent: '#b81d24', border: '#c9c4bc',
            wPx: 1024, hPx: 380, glowCol: 'vec3(1.0, 0.94, 0.94)', nightGain: 1.85,
          })
        : mkOfficialLogoMat(ctx, 'bank-indonesia', {
            mode: 'fascia', bg: '#f6f7fa', accent: '#123e7a', border: '#d4a63a',
            wPx: 1024, hPx: 300, glowCol: 'vec3(0.94, 0.98, 1.0)', nightGain: 1.70,
          });
      const signH = isOJK ? 6.0 : 4.6;
      const rCrown = scaleR(ring, 0.975);
      const rPod = scaleR(ring, 1.005);
      const mE = mountLogoFlushOnRing(ctx, rCrown, cx, cz, 1, 0, hGlassTop - 3.6, 22, signH, sMat, {
        minL: 12, backing: { mat: matWhiteClean, fid }, label: isOJK ? 'OJK_Crown_E' : 'BI_Crown_E',
      });
      const eNCheck = pickFacingEdge(rCrown, cx, cz, 0, -1, 12);
      if (eNCheck && (!mE || Math.hypot(eNCheck.mx - mE.edge.mx, eNCheck.mz - mE.edge.mz) > 2)) {
        mountLogoFlushOnRing(ctx, rCrown, cx, cz, 0, -1, hGlassTop - 3.6, 22, signH, sMat, {
          minL: 12, backing: { mat: matWhiteClean, fid }, label: isOJK ? 'OJK_Crown_N' : 'BI_Crown_N',
        });
      }
      if (isOJK) {
        const sOjkGate = mkOfficialLogoMat(ctx, 'ojk', {
          mode: 'fascia', bg: '#f8f7f5', accent: '#b81d24',
          wPx: 768, hPx: 320, glowCol: 'vec3(1.0, 0.94, 0.94)', nightGain: 1.80,
        });
        mountLogoFlushOnRing(ctx, rPod, cx, cz, 1, 0, 18.5, 17, 5.0, sOjkGate, {
          minL: 12, off: 0.62, backing: { mat: matOjkRed, fid }, label: 'OJK_Gate_E',
        });
      }
    });
  };
  buildBITwinTower('w655649067', 112, false);
  buildBITwinTower('w655649064', 104, true);

  /* B3B) LAPANGAN BANTENG TIMUR: OJK GEDUNG SOEMITRO DJOJOHADIKUSUMO (w120555910, 52m) & KEMENKO PEREKONOMIAN (w28705674, 36m)
          1:1 ojk.go.id architecture: 3 wrap-around horizontal crown bands symbolizing OJK's 3-5-9 motto + real OJK & Kemenkeu logos! */
  addDet('w120555910', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 52;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], 0, 2.6), fid);
    LMK.put(matBiBlueGls, ext([scaleR(ring, 0.980)], 2.6, H - 9.0), fid);
    for (let y = 2.6; y < H - 9.0; y += 3.8) LMK.put(matBiGranite, ext([scaleR(ring, 1.002)], y, y + 1.65), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.4; s < e.l - 1.8; s += 3.8) {
        LMK.put(matBiGranite, box(e.fr, s, -0.30 * outS, 2.6, 0.72, H - 11.5, 0.52), fid);
      }
    }
    /* Signature 3 wrap-around horizontal perimeter bands of Gedung Soemitro Djojohadikusumo (OJK HQ Lapangan Banteng!) */
    LMK.put(matBiBlueGls,  ext([scaleR(ring, 0.985)], H - 9.0, H), fid);
    for (const yBand of [H - 8.4, H - 5.2, H - 2.0]) {
      LMK.put(matWhiteClean, ext([scaleR(ring, 1.016)], yBand, yBand + 1.25), fid);
    }
    LMK.put(matAndesite, ext([ring], H - 0.3, H + 0.1), fid);
    LMK.put(matOjkRed, ctx.LK.hollowParapet(scaleR(ring, 1.018), H - 0.6, H + 0.9, 0.02, 0.6), fid);
    const sOjkLB = mkOfficialLogoMat(ctx, 'ojk', {
      mode: 'fascia', bg: '#f8f7f5', accent: '#b81d24',
      wPx: 1024, hPx: 380, glowCol: 'vec3(1.0, 0.94, 0.94)', nightGain: 1.80,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.016), cx, cz, -1, 0, H - 4.8, 19, 5.2, sOjkLB, {
      minL: 12, backing: { mat: matWhiteClean, fid }, label: 'OJK_Soemitro_W',
    });
    const sKmK = mkOfficialLogoMat(ctx, 'kemenkeu', {
      mode: 'badge-text', title: 'KEMENTERIAN KEUANGAN', sub: 'GEDUNG SOEMITRO DJOJOHADIKUSUMO',
      bg: '#f5f4ef', fg: '#123052', accent: '#d4a63a', badgeFrac: 0.22, wPx: 1024, hPx: 256,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.002), cx, cz, 0, 1, 12.5, 19, 3.4, sKmK, {
      minL: 12, off: 0.36, backing: { mat: matBiGranite, fid }, label: 'Kemenkeu_Soemitro_S',
    });
  });
  addDet('w28705674', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 36;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], 0, 2.2), fid);
    LMK.put(matBiBlueGls,  ext([scaleR(ring, 0.980)], 2.2, H - 2.2), fid);
    for (let y = 2.2; y < H - 2.2; y += 3.8) LMK.put(matWhiteClean, ext([scaleR(ring, 1.002)], y, y + 1.85), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.016)], H - 2.2, H + 0.4), fid);
    polyPitchedRoof(scaleR(ring, 1.012), H + 0.4, 4.2, 4, matBiRoof, fid);
    const sEkon = mkOfficialLogoMat(ctx, 'kemenko-ekon', {
      mode: 'badge-text', title: 'KEMENKO PEREKONOMIAN', sub: 'REPUBLIK INDONESIA',
      bg: '#f5f4ef', fg: '#152c4a', accent: '#c9a24b', badgeFrac: 0.20, wPx: 1024, hPx: 240,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.002), cx, cz, -1, 0, H - 4.0, 19, 3.4, sEkon, {
      minL: 12, backing: { mat: matWhiteClean, fid }, label: 'Kemenko_Ekon_W',
    });
  });

  /* B4) UNIFIED BI–OJK CAMPUS WINGS (Tipikal BI, Gedung C, D, Arsip, Gedung A OJK) & MASJID BAITUL IHSAN */
  const buildBICampusWing = (id, H) => {
    addDet(id, ({ r, fid, ring, o, cx, cz, scaleR }) => {
      LMK.put(matAndesite,  ext([scaleR(ring, 1.005)], 0, 2.2), fid);
      LMK.put(matBiBlueGls, ext([scaleR(ring, 0.980)], 2.2, H - 1.6), fid);
      for (let y = 2.2; y < H - 1.6; y += 3.8) {
        LMK.put(matBiGranite, ext([scaleR(ring, 1.002)], y, y + 1.85), fid);
      }
      LMK.put(matWhiteClean, ext([scaleR(ring, 1.010)], H - 1.6, H), fid);
      for (const e of edges(ring, 14)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 3.0; s < e.l - 2.0; s += 5.2) {
          LMK.put(matBiGranite, box(e.fr, s, -0.26 * outS, 2.2, 0.62, H - 3.6, 0.45), fid);
        }
      }
      /* Polygon-exact dark-slate setback parapet & mechanical crown (zero overhang on L/concave footprints!) */
      const roofIn = (insetRing && insetRing(ring, 2.2)) || scaleR(ring, 0.88);
      LMK.put(matBiRoof, ext([roofIn], H, H + 2.4), fid);
    });
  };
  buildBICampusWing('w28715606', 56);
  buildBICampusWing('w492941902', 32);
  buildBICampusWing('w655649074', 32);
  buildBICampusWing('w655649062', 26);
  buildBICampusWing('w497570565', 20);

  /* Masjid Baitul Ihsan Bank Indonesia (w497570484): tiered copper-green pyramidal roof + tall white minaret! */
  addDet('w497570484', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matBiGranite,  ext([scaleR(ring, 1.002)], 0, 2.0), fid);
    LMK.put(matBiBlueGls,  ext([scaleR(ring, 0.945)], 2.0, 9.5), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 0.965)], 2.0, 3.8), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 0.965)], 7.6, 9.5), fid);
    /* 2-tier traditional Nusantara copper-green pyramidal mosque roof + gold finial */
    const s1 = Math.min(uS, vS) * 0.88;
    LMK.put(matBiMosqueGn, hipBox(o, uM, vM, 9.5, s1, s1, 5.2), fid);
    LMK.put(matWhiteClean, box(o, uM, vM, 14.2, s1 * 0.44, 1.4, s1 * 0.44), fid);
    LMK.put(matBiMosqueGn, hipBox(o, uM, vM, 15.6, s1 * 0.50, s1 * 0.50, 4.6), fid);
    LMK.put(goldM, cyl(cx, cz, 20.0, 3.2, 0.22, 0.06, 8), fid);
    /* Slender white cylindrical minaret at NE corner */
    const [mx, mz] = o.P(o.u1 - 4.0, o.v0 + 4.0);
    LMK.put(matWhiteClean, cyl(mx, mz, 0, 32, 1.55, 1.15, 12), fid);
    LMK.put(matBiMosqueGn, cyl(mx, mz, 32, 3.8, 1.65, 0.12, 12), fid);
    LMK.put(goldM, new THREE.SphereGeometry(0.45, 8, 6).translate(mx, 36.1, mz), fid);
  });

  /* ============================================================================
     PART C: SW GATEWAY TRIO (INDOSAT HQ + SAPTA PESONA + MENARA MERDEKA)
     1:1 Google Maps Satellite 2026 + Apr 2025 Street View + SetiapGedung/Airmas Asri
     ============================================================================ */

  /* Shared architectural polygon & streetscape parcel helpers (ZERO new patch() shader keys!) */
  const matChampStone = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8cbb6, roughness: 0.50, metalness: 0.14 }), 'champStoneC', { scale: 0.36, wetK: 0.20 });
  const matRedPave    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9c564a, roughness: 0.74, metalness: 0.04 }), 'redPaveC',    { scale: 0.42, wetK: 0.26 });
  const matKbYel      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6b822, roughness: 0.52, metalness: 0.06 }), 'kbYelC',      { scale: 0.45, wetK: 0.16 });
  const matKbPink     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd94b78, roughness: 0.54, metalness: 0.04 }), 'kbPinkC',     { scale: 0.45, wetK: 0.16 });
  const matKbNavy     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a3052, roughness: 0.58, metalness: 0.06 }), 'kbNavyC',     { scale: 0.45, wetK: 0.18 });
  const matPlnBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1174b8, roughness: 0.48, metalness: 0.12 }), 'plnBluC',     { scale: 0.40, wetK: 0.20 });

  /* Exact chamfered rectangle (square/elongated with crisp flat faces & 45° chamfered corners!) */
  const chamferedRect = (cx, cz, w, d, ch, rot = 0) => {
    const hw = w * 0.5, hd = d * 0.5, c = Math.min(ch, hw * 0.85, hd * 0.85);
    const local = [
      [-hw + c, -hd], [hw - c, -hd], [hw, -hd + c], [hw, hd - c],
      [hw - c, hd], [-hw + c, hd], [-hw, hd - c], [-hw, -hd + c],
    ];
    const ca = Math.cos(rot), sa = Math.sin(rot);
    return local.map(([lx, lz]) => [cx + lx * ca - lz * sa, cz + lx * sa + lz * ca]);
  };

  /* Exact pointed marquise / vesica piscis (almond eye with SHARP North & South prows for Menara Merdeka!) */
  const almondEyeRing = (cx, cz, rx, rz, nSide = 14, rot = 0) => {
    const R = (rx * rx + rz * rz) / (2 * rx);
    const xc = R - rx;
    const tMax = Math.atan2(rz, xc);
    const pts = [];
    const ca = Math.cos(rot), sa = Math.sin(rot);
    const pushPt = (lx, lz) => pts.push([cx + lx * ca - lz * sa, cz + lx * sa + lz * ca]);
    for (let i = 0; i < nSide; i++) {
      const t = -tMax + (i / nSide) * (2 * tMax);
      pushPt(-xc + R * Math.cos(t), R * Math.sin(t));
    }
    for (let i = 0; i < nSide; i++) {
      const t = tMax - (i / nSide) * (2 * tMax);
      pushPt(xc - R * Math.cos(t), R * Math.sin(t));
    }
    return pts;
  };

  /* Iconic Jakarta Karangan Bunga (congratulatory flower board on wooden A-frame easel, strictly road-clear!) */
  const putKaranganBunga = (wx, wz, yaw, idx, fid = -1) => {
    if (ctx.roadNear?.(wx, wz, -1, 1.1) || ctx.inBld?.(wx, wz, 0.8)) return;
    const fk = frame(wx, wz, yaw);
    const bgPal = [matKbNavy, matRedFlag, matMrtGreen, matMrtBlue];
    const flPal = [matKbYel, matKbPink, matRedFlag, matWhiteClean];
    const bgM = bgPal[idx % bgPal.length];
    const flA = flPal[idx % flPal.length];
    const flB = flPal[(idx + 1) % flPal.length];
    /* Wooden A-frame bamboo/timber legs grounded to -0.10 m */
    for (const du of [-0.72, 0.72]) {
      LMK.put(woodLM, box(fk, du, -0.22, -0.10, 0.08, 1.92, 0.08), fid);
      LMK.put(woodLM, box(fk, du,  0.26, -0.10, 0.08, 1.68, 0.08), fid);
    }
    /* Main board panel + contrasting border + horizontal text bars */
    LMK.put(bgM,           box(fk, 0, -0.05, 0.70, 2.05, 1.28, 0.10), fid);
    LMK.put(matKbYel,      box(fk, 0, -0.04, 1.94, 2.12, 0.14, 0.14), fid);
    LMK.put(matKbYel,      box(fk, 0, -0.04, 0.66, 2.12, 0.14, 0.14), fid);
    LMK.put(matWhiteClean, box(fk, 0,  0.02, 1.54, 1.48, 0.14, 0.04), fid);
    LMK.put(matWhiteClean, box(fk, 0,  0.02, 1.24, 1.26, 0.11, 0.04), fid);
    LMK.put(matKbYel,      box(fk, 0,  0.02, 0.96, 1.38, 0.12, 0.04), fid);
    /* Lush 3D floral wreath clusters along top arch & bottom corners ("Jambul Bunga"!) */
    for (const [du, yF, mF] of [[-0.86, 1.88, flA], [0, 1.96, flB], [0.86, 1.88, flA], [-0.88, 0.72, flB], [0.88, 0.72, flA]]) {
      LMK.put(mF,       box(fk, du, 0.04, yF, 0.42, 0.34, 0.16), fid);
      LMK.put(matLeafD, box(fk, du, 0.02, yF - 0.12, 0.48, 0.14, 0.12), fid);
    }
  };

  /* White concrete tapered planter pot w/ rounded green shrub (signature Jl. Medan Merdeka Barat streetscape!) */
  const putWhitePot = (wx, wz, fid = -1) => {
    if (ctx.roadNear?.(wx, wz, -1, 0.9) || ctx.inBld?.(wx, wz, 0.7)) return;
    LMK.put(matWhiteClean, cyl(wx, wz, -0.08, 0.78, 0.44, 0.56, 10), fid);
    LMK.put(matLeafD,      new THREE.SphereGeometry(0.62, 10, 8).scale(1.1, 0.85, 1.1).translate(wx, 1.05, wz), fid);
  };

  /* Slim-trunk compact vegetation helper (zero wide-root trees, road & building cleared!) */
  const pushCompactTreeC = (tx, tz, sp, sc = 0.92) => {
    if (!ctx.state?.EXTRA_TREES) return;
    if (ctx.roadNear?.(tx, tz, -1, 1.35) || ctx.inBld?.(tx, tz, 1.45)) return;
    ctx.state.EXTRA_TREES.push([tx, tz, sp, sc, 0, 2]);
  };
  const pushShrubC = (sx, sz, yaw, sxS, syS, szS, rC, gC, bC) => {
    if (ctx.roadNear?.(sx, sz, -1, 0.85) || ctx.inBld?.(sx, sz, 0.85)) return;
    window.__EXTRA_SHRUBS?.push([sx, 0.18, sz, yaw, sxS, syS, szS, rC, gC, bC]);
  };

  /* C1) KANTOR PUSAT INDOSAT OOREDOO HUTCHISON (w121716527, 115m, 25F)
         1:1 sat_indosat_sapta_polkam.png + sv_indosat_merdeka_barat.png + sv_budi_kemuliaan_indosat_menara.png:
         TRUE CHAMFERED-SQUARE DARK-GLASS TOWER framed by 4 bold crisp WHITE corner piers flaring into a sharp
         chamfered-square overhanging crown (ZERO skinny round cylinder!), sculptural ribbed white cantilevered
         east podium, RED pitched-roof main gatehouse + tall Videotron, Voltron EV station, black-gold fence,
         concrete Jersey barriers, Karangan Bunga & lush tropical forecourt! */
  addDet('w121716527', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    /* 1) Sculptural multi-tiered white & dark-glass podium on exact OSM footprint */
    LMK.put(matAndesite,   ext([scaleR(ring, 1.003)], -0.18, 2.0), fid);
    LMK.put(matIndDarkGls, ext([scaleR(ring, 0.976)], 2.0, 14.2), fid);
    /* Crisp white horizontal aluminum-ribbed upper podium fascia (sv_budi_kemuliaan_indosat_menara.png!) */
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.004)], 2.0, 3.6), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.008)], 7.2, 13.8), fid);
    for (let ry = 8.0; ry <= 13.2; ry += 1.3) {
      LMK.put(matAluLight, ext([scaleR(ring, 1.012)], ry, ry + 0.18), fid);
    }
    LMK.put(matBiRoof,     ext([scaleR(ring, 0.996)], 13.8, 14.35), fid);
    const indIn = (insetRing && insetRing(ring, 1.4)) || scaleR(ring, 0.93);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.008), indIn.slice().reverse()], 13.6, 15.25), fid);
    /* West podium landscaped roof planters & screened MEP chillers */
    for (const du of [-42, -26]) {
      const fMep = frame(cx + du, cz, 0);
      LMK.put(matDarkCharc, box(fMep, 0, 0, 14.35, 9.2, 2.8, 13.0), fid);
      LMK.put(matAluLight,  box(fMep, 0, 0, 17.15, 9.6, 0.28, 13.4), fid);
    }
    for (const [px, pz] of [[cx - 56, cz - 8], [cx - 56, cz + 8], [cx + 48, cz - 10], [cx + 48, cz + 10]]) {
      LMK.put(matBiGranite, box(frame(px, pz, 0), 0, 0, 14.35, 7.6, 0.72, 4.4), fid);
      LMK.put(matLeafD,     box(frame(px, pz, 0), 0, 0, 15.05, 6.6, 0.56, 3.4), fid);
    }

    /* 2) TRUE CHAMFERED-SQUARE INDOSAT TOWER (sat_indosat_sapta_polkam.png + sv_sapta_tower_real.png!) */
    const tCx = cx + 14.0, tCz = cz - 1.5;
    const tW = 31.6, tD = 31.6, tCh = 4.6;
    /* Sculptural overhanging beveled white transition collar at podium roof (y = 14..18.5 m) */
    LMK.put(matWhiteClean, ext([chamferedRect(tCx, tCz, tW + 6.4, tD + 6.4, tCh + 1.8)], 14.2, 18.2), fid);
    /* Main recessed dark charcoal-black reflective curtain wall shaft (y = 18.0..92.0 m) */
    LMK.put(matIndDarkGls, ext([chamferedRect(tCx, tCz, tW - 1.2, tD - 1.2, tCh - 0.3)], 18.0, 92.2), fid);
    /* Crisp slim dark-charcoal mullion bands so glass reads deep jet-charcoal against the 4 blazing-white corner piers! */
    for (let y = 21.5; y < 91.0; y += 3.55) {
      LMK.put(matDarkCharc, ext([chamferedRect(tCx, tCz, tW - 1.05, tD - 1.05, tCh - 0.25)], y, y + 0.16), fid);
    }
    /* 4 ICONIC BOLD CRISP WHITE CHAMFERED CORNER PIERS (sv_budi_kemuliaan_indosat_menara.png & sv_sapta_tower_real.png!) */
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5 + Math.PI * 0.25;
      const rf = frame(tCx, tCz, a);
      const rCorner = (tW * 0.5) * Math.SQRT2 - tCh * 0.5 * Math.SQRT2;
      LMK.put(matWhiteClean, box(rf, rCorner - 0.35, 0, 14.2, 2.9, 78.2, 6.2), fid);
      /* Horizontal shadow grooves along white corner piers */
      for (let y = 21.5; y < 91.0; y += 7.1) {
        LMK.put(matAluLight, box(rf, rCorner + 1.12, 0, y, 0.22, 0.22, 6.3), fid);
      }
      /* Outward-flaring structural white corbels carrying the overhanging crown */
      LMK.put(matWhiteClean, box(rf, rCorner + 1.15, 0, 91.8, 3.6, 3.4, 6.8), fid);
    }
    /* SIGNATURE FLARING CHAMFERED-SQUARE OVERHANGING CROWN (y = 92.0..104.5 m) */
    LMK.put(matWhiteClean, ext([chamferedRect(tCx, tCz, tW + 1.8, tD + 1.8, tCh + 0.4)], 92.0, 93.4), fid);
    LMK.put(matWhiteClean, ext([chamferedRect(tCx, tCz, tW + 4.4, tD + 4.4, tCh + 1.0)], 93.4, 95.2), fid);
    LMK.put(matIndDarkGls, ext([chamferedRect(tCx, tCz, tW + 3.4, tD + 3.4, tCh + 0.8)], 95.2, 100.4), fid);
    LMK.put(matWhiteClean, ext([chamferedRect(tCx, tCz, tW + 4.8, tD + 4.8, tCh + 1.1)], 100.4, 103.6), fid);
    /* Hollow white rooftop parapet + recessed dark slate deck + stepped white equipment house (sat_indosat_sapta_polkam.png!) */
    const crOut = chamferedRect(tCx, tCz, tW + 4.8, tD + 4.8, tCh + 1.1);
    const crIn  = chamferedRect(tCx, tCz, tW + 1.8, tD + 1.8, tCh + 0.4);
    LMK.put(matBiRoof,     ext([crIn], 102.6, 103.4), fid);
    LMK.put(matWhiteClean, ext([crOut, crIn.slice().reverse()], 103.2, 104.9), fid);
    /* Stepped white rooftop telecom/MEP penthouse + cooling bays + tall slender white lattice mast (y = 103.4..122 m) */
    LMK.put(matWhiteClean, ext([chamferedRect(tCx, tCz, 18.0, 18.0, 2.4)], 103.4, 107.8), fid);
    LMK.put(matDarkCharc,  ext([chamferedRect(tCx, tCz, 18.4, 18.4, 2.4)], 105.0, 106.8), fid);
    LMK.put(matAluLight,   ext([chamferedRect(tCx, tCz, 18.6, 18.6, 2.4)], 107.8, 108.4), fid);
    LMK.put(matAluLight,   cyl(tCx, tCz, 108.4, 14.5, 0.55, 0.12, 8), fid);
    /* Official Indosat Ooredoo Hutchison logos flush on East & South crown faces + East podium! */
    const sInd = mkOfficialLogoMat(ctx, 'indosat', {
      mode: 'fascia', bg: '#f6f6f4', accent: '#ed1c24',
      wPx: 1024, hPx: 320, glowCol: 'vec3(1.0, 0.95, 0.92)', nightGain: 1.75,
    });
    const frE = frame(tCx, tCz, 0);
    mountLogoOnFrame(ctx, frE, (tW + 4.8) * 0.5 + 0.18, 0, 100.2, 16.2, 3.6, Math.PI * 0.5, sInd, { mat: matWhiteClean, depth: 2.0, fid, label: 'Indosat_Crown_E' });
    mountLogoOnFrame(ctx, frE, 0, (tD + 4.8) * 0.5 + 0.18, 100.2, 16.2, 3.6, 0, sInd, { mat: matWhiteClean, depth: 2.0, fid, label: 'Indosat_Crown_S' });
    mountLogoOnFrame(ctx, frame(-599.5, cz, 0), 0, 0, 9.8, 13.0, 3.2, Math.PI * 0.5, sInd, { mat: matWhiteClean, depth: 1.8, fid, label: 'Indosat_Podium_E' });

    /* 3) COMPLETE INDOSAT PARCEL & FORECOURT (sv_indosat_merdeka_barat.png + sat_indosat_sapta_polkam.png!):
          - Iconic RED pitched-roof main gatehouse canopy + tall freestanding LED Videotron Pylon
          - Voltron EV Charging Station (emerald green canopy + chargers + EVs)
          - Black-and-gold wrought-iron perimeter fence + stone piers + boxwood hedges + Jersey barriers
          - Karangan Bunga congratulatory boards + white concrete flower pots + lush compact palm/ketapang trees! */
    {
      /* Forecourt granite & asphalt plaza (strictly west of Jl. Medan Merdeka Barat x < -556) */
      LMK.put(stoneLM, box(frame(-584, -384, 0), 0, 0, -0.15, 36.0, 0.30, 56.0), fid);
      /* Iconic RED pitched-roof Indosat Main Gatehouse Canopy facing Jl. Medan Merdeka Barat (sv_indosat_merdeka_barat.png!) */
      const fGate = frame(-571.5, -395.5, 0);
      LMK.put(matWhiteClean, box(fGate, 0, 0, -0.14, 5.2, 2.85, 8.8), fid);
      LMK.put(matIndDarkGls, box(fGate, 2.55, 0, 1.10, 0.18, 1.35, 6.2), fid);
      LMK.put(matRedFlag,    hipBox(fGate, 0, 0, 2.85, 7.6, 12.2, 1.65), fid);
      LMK.put(matWhiteClean, box(fGate, 0, 0, 2.75, 7.2, 0.16, 11.8), fid);
      /* Giant freestanding vertical LED Videotron Pylon right behind the red gatehouse (sv_indosat_merdeka_barat.png!) */
      const fVid = frame(-576.5, -398.0, -0.12);
      LMK.put(matDarkCharc, box(fVid, 0, 0, -0.14, 1.4, 10.8, 4.6), fid);
      LMK.put(matAluLight,  box(fVid, 0, 0,  4.2,  1.65, 6.8, 5.0), fid);
      LMK.put(matJetGlow,   box(fVid, 0.84, 0, 4.5, 0.12, 6.1, 4.5), fid);
      /* Voltron EV Charging Station on SE Forecourt (exact sat_indosat_sapta_polkam.png green EV marker!) */
      const fEv = frame(-594.0, -372.0, 0);
      LMK.put(matMrtGreen,   box(fEv, 0, 0, 3.65, 7.4, 0.42, 14.5), fid);
      LMK.put(matWhiteClean, box(fEv, 0, 0, 3.55, 7.0, 0.12, 14.1), fid);
      for (const dv of [-5.2, 0, 5.2]) {
        LMK.put(matDarkCharc,  cyl(...fEv.P(0, dv), -0.12, 3.72, 0.20, 0.18, 8), fid);
        LMK.put(matWhiteClean, box(fEv, -0.8, dv, 0.14, 0.55, 1.55, 0.42), fid);
        LMK.put(matMrtGreen,   box(fEv, -0.52, dv, 0.95, 0.08, 0.55, 0.34), fid);
      }
      /* Red-terracotta Jakarta sidewalk + black-gold fence + concrete Jersey barriers along Indosat frontage */
      LMK.put(matRedPave, box(frame(-558.2, -384, 0), 0, 0, -0.14, 4.2, 0.28, 62.0), fid);
      for (let fz = -412; fz <= -356; fz += 5.6) {
        if (Math.abs(fz + 395.5) < 6.0) continue; // main gate opening
        LMK.put(matAndesite,  box(frame(-561.2, fz, 0), 0, 0, -0.14, 0.68, 2.35, 0.68), fid);
        LMK.put(matDarkCharc, box(frame(-561.2, fz + 2.8, 0), 0, 0, 0.65, 0.09, 1.55, 4.9), fid);
        LMK.put(goldM,        box(frame(-561.2, fz + 2.8, 0), 0, 0, 2.22, 0.11, 0.16, 4.9), fid);
        pushShrubC(-559.6, fz + 2.8, 0, 0.95, 0.62, 2.4, 0.22, 0.52, 0.18);
      }
      /* Concrete Jersey barriers along Jl. Medan Merdeka Barat curb (1:1 sv_indosat_merdeka_barat.png!) */
      for (let jz = -410; jz <= -362; jz += 2.6) {
        if (Math.abs(jz + 395.5) < 6.5) continue;
        LMK.put(stoneLM, box(frame(-556.0, jz, 0), 0, 0, -0.10, 0.62, 0.96, 2.15), fid);
      }
      /* 4 Colorful Karangan Bunga boards + white concrete flower pots + lush compact palms/ketapang! */
      for (let ki = 0; ki < 4; ki++) {
        putKaranganBunga(-560.2, -384.0 + ki * 3.4, Math.PI * 0.5, ki, fid);
      }
      for (const pz of [-408, -402, -388, -366, -360]) putWhitePot(-557.8, pz, fid);
      const indTrees = [
        [-564, -406, 'palem', 0.96], [-564, -370, 'palem', 0.96], [-566, -356, 'ketapang_tier', 0.94],
        [-582, -354, 'tabebuya', 0.92], [-608, -348, 'palem', 0.96], [-644, -348, 'ketapang_tier', 0.94],
        [-680, -346, 'tabebuya_yel', 0.92], [-714, -352, 'ketapang_tier', 0.94], [-740, -366, 'glodokan', 0.92],
        [-732, -412, 'ketapang_tier', 0.94], [-692, -414, 'palem', 0.94], [-632, -414, 'tabebuya', 0.90],
      ];
      for (const [tx, tz, sp, sc] of indTrees) pushCompactTreeC(tx, tz, sp, sc);
    }
  });

  /* Masjid Nurul Taqwa Indosat (w1466121935 — 1:1 sv_indosat_merdeka_barat.png!):
     Sleek contemporary WHITE mosque pavilion with perforated geometric mashrabiya upper lattice walls,
     recessed dark-glass colonnade, & angular cantilevered butterfly/folded white roof canopy (ZERO fake green dome!) */
  addDet('w1466121935', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const uW = o.u1 - o.u0, vD = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.01)], -0.15, 0.72), fid);
    LMK.put(matIndDarkGls, ext([scaleR(ring, 0.92)], 0.72, 9.2), fid);
    /* Open modern white perimeter colonnade on ground floor (y = 0.7..4.6 m) */
    for (const e of edges(ring, 5)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      const nC = Math.max(3, Math.round(e.l / 4.2));
      for (let k = 0; k <= nC; k++) {
        LMK.put(matWhiteClean, box(e.fr, (k / nC) * e.l, -0.22 * outS, 0.72, 0.52, 8.8, 0.52), fid);
      }
      /* Perforated geometric white mashrabiya / lattice upper screen ribs (y = 4.6..9.4 m) */
      for (let s = 1.4; s < e.l - 1.0; s += 1.8) {
        LMK.put(matWhiteClean, box(e.fr, s, -0.18 * outS, 4.6, 0.28, 4.8, 0.24), fid);
      }
    }
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.005)], 4.4, 5.0), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.005)], 8.8, 9.5), fid);
    /* Signature cantilevered angular white folded butterfly roof canopy (sv_indosat_merdeka_barat.png!) */
    LMK.put(matWhiteClean, new THREE.BoxGeometry(uW * 1.06, 0.55, vD * 0.56).rotateX(-0.08).rotateY(-o.a).translate(...o.P(uM, vM - vD * 0.25), 9.95), fid);
    LMK.put(matWhiteClean, new THREE.BoxGeometry(uW * 1.06, 0.55, vD * 0.56).rotateX( 0.08).rotateY(-o.a).translate(...o.P(uM, vM + vD * 0.25), 9.95), fid);
    LMK.put(goldM,         cyl(cx, cz, 10.2, 2.2, 0.14, 0.04, 8), fid);
    addPalm(cx + 12, cz + 10, 0, 7.0, fid);
    addPalm(cx - 12, cz + 10, 0, 6.8, fid);
  });

  /* Blue-and-white PLN Gardu Listrik D 184 & D 24 B / GH 13 on Jl. Budi Kemuliaan (1:1 sv_budi_kemuliaan_indosat_menara.png!) */
  for (const plnId of ['w497570469', 'w497570485']) {
    addDet(plnId, ({ fid, ring, scaleR }) => {
      LMK.put(matAndesite,   ext([scaleR(ring, 1.02)], -0.15, 0.35), fid);
      LMK.put(matWhiteClean, ext([scaleR(ring, 1.00)], 0.35, 3.15), fid);
      LMK.put(matPlnBlue,    ext([scaleR(ring, 1.02)], 3.15, 4.05), fid);
      LMK.put(matPlnBlue,    ext([scaleR(ring, 1.01)], 0.35, 1.15), fid);
    });
  }

  /* C2) GEDUNG SAPTA PESONA — KEMENPAREKRAF RI (w497570489, 96m, 24F)
         1:1 sat_indosat_sapta_polkam.png + sv_sapta_tower_real.png + sv_budi_kemuliaan_indosat_menara.png + sv_kemenko_polkam_front.png:
         TRUE elongated chamfered diamond-octagon tower clad in sea-green gridded curtain wall + sleek flush horizontal
         white corner louver bands + tall vertical dark LED videotron + multi-tiered white stepped crown w/ 3 dark slit bands +
         sculpted terraced white NE podium wing + Balairung diagonal glass pyramid skylight atrium! */
  addDet('w497570489', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 96;
    /* 1) Podium with recessed dark-teal ribbon glazing, crisp white spandrels, hollow parapet & lush terrace planters */
    LMK.put(matAndesite,   ext([scaleR(ring, 1.004)], -0.18, 2.4), fid);
    LMK.put(matSaptaGls,   ext([scaleR(ring, 0.982)], 2.4, 14.2), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.002)], 2.4, 3.6), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.002)], 6.4, 7.6), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.002)], 10.4, 11.8), fid);
    LMK.put(matBiRoof,     ext([scaleR(ring, 0.996)], 13.8, 14.42), fid);
    const sapIn = (insetRing && insetRing(ring, 1.4)) || scaleR(ring, 0.93);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.006), sapIn.slice().reverse()], 13.8, 15.35), fid);
    /* Sculpted terraced white NE podium gallery blocks descending toward Jl. Medan Merdeka Barat (sv_kemenko_polkam_front.png!) */
    const fTerr = frame(cx + 16.5, cz - 30.5, 0.02);
    LMK.put(matWhiteClean, box(fTerr, 0,    0,    14.4, 14.5, 9.8, 16.0), fid);
    LMK.put(matSaptaGls,   box(fTerr, 7.28, 0,    17.0, 0.14, 1.4, 11.5), fid);
    LMK.put(matSaptaGls,   box(fTerr, 7.28, 0,    20.8, 0.14, 1.4, 11.5), fid);
    LMK.put(matWhiteClean, box(fTerr, 8.8, -2.0,  14.4, 8.2,  5.6, 12.2), fid);
    /* Rooftop garden planters & screened mechanical penthouse on west/east podium terrace */
    for (const [dxP, dzP] of [[-18, -6], [-18, 8], [16, 16]]) {
      LMK.put(matBiGranite, box(frame(cx + dxP, cz + dzP, 0), 0, 0, 14.42, 7.6, 0.72, 4.8), fid);
      LMK.put(matLeafD,     box(frame(cx + dxP, cz + dzP, 0), 0, 0, 15.10, 6.6, 0.56, 3.8), fid);
    }
    LMK.put(matDarkCharc, box(frame(cx - 22, cz - 18, 0), 0, 0, 14.42, 10.5, 2.8, 8.2), fid);
    LMK.put(matAluLight,  box(frame(cx - 22, cz - 18, 0), 0, 0, 17.22, 10.9, 0.25, 8.6), fid);

    /* 2) South Diagonal Glass Pyramid Skylight Atrium (Balairung Soesilo Soedarman — sat_indosat_sapta_polkam.png!) */
    const pyX = cx - 6.5, pyZ = cz + 25.5;
    LMK.put(matBiGranite,  new THREE.BoxGeometry(27.0, 2.2, 27.0).rotateY(Math.PI * 0.25).translate(pyX, 15.4, pyZ), fid);
    LMK.put(matBiDomeGls,  new THREE.ConeGeometry(17.2, 10.8, 4).translate(pyX, 21.8, pyZ), fid);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5;
      const pts = [new THREE.Vector3(pyX + Math.cos(a) * 17.3, 16.4, pyZ + Math.sin(a) * 17.3), new THREE.Vector3(pyX, 27.2, pyZ)];
      LMK.put(matAluLight, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 4, 0.26, 5), fid);
    }

    /* 3) TRUE ELONGATED CHAMFERED DIAMOND-OCTAGON TOWER (sat_indosat_sapta_polkam.png + sv_sapta_tower_real.png!) */
    const tCx = cx + 4.0, tCz = cz - 13.5, tRot = -0.32;
    const sW = 31.0, sD = 40.0, sCh = 9.2;
    LMK.put(matSaptaGls, ext([chamferedRect(tCx, tCz, sW, sD, sCh, tRot)], 14.5, 81.5), fid);
    /* Crisp fine horizontal white aluminum curtain-wall spandrel grid (sv_sapta_tower_real.png!) */
    for (let y = 18.0; y < 81.0; y += 3.5) {
      LMK.put(matAluLight, ext([chamferedRect(tCx, tCz, sW + 0.36, sD + 0.36, sCh + 0.1, tRot)], y, y + 0.24), fid);
    }
    /* Sleek flush-mounted staggered horizontal white corner louver bands (NOT chunky pegs! sv_sapta_tower_real.png!) */
    const spPts = chamferedRect(tCx, tCz, sW + 0.55, sD + 0.55, sCh, tRot);
    for (const cIdx of [1, 3, 5, 7]) {
      const a = spPts[cIdx], b = spPts[(cIdx + 1) % 8];
      const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
      const eL = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ef = frame(mx, mz, Math.atan2(b[1] - a[1], b[0] - a[0]));
      for (let y = 18.4; y < 80.5; y += 3.5) {
        LMK.put(matWhiteClean, box(ef, 0, 0, y, eL * 0.72, 1.35, 0.72), fid);
      }
    }
    /* Tall vertical dark LED digital billboard mounted on east sea-green face (sv_sapta_tower_real.png!) */
    const fLed = frame(tCx + 15.6, tCz + 2.5, tRot);
    LMK.put(matDarkCharc, box(fLed, 0, 0, 48.0, 0.55, 22.0, 7.6), fid);
    LMK.put(matJetGlow,   box(fLed, 0.32, 0, 49.0, 0.08, 20.4, 6.8), fid);

    /* 4) AUTHENTIC MULTI-TIERED WHITE STEPPED CROWN (sv_budi_kemuliaan_indosat_menara.png & sat_indosat_sapta_polkam.png!) */
    LMK.put(matWhiteClean, ext([chamferedRect(tCx, tCz, sW + 1.2, sD + 1.2, sCh + 0.3, tRot)], 81.2, 84.4), fid);
    LMK.put(matSaptaGls,   ext([chamferedRect(tCx, tCz, sW + 0.4, sD + 0.4, sCh + 0.1, tRot)], 84.4, 86.2), fid);
    LMK.put(matWhiteClean, ext([chamferedRect(tCx, tCz, sW + 0.8, sD + 0.8, sCh + 0.2, tRot)], 86.2, 89.6), fid);
    LMK.put(matSaptaGls,   ext([chamferedRect(tCx, tCz, sW - 1.6, sD - 1.8, sCh - 0.5, tRot)], 89.6, 91.2), fid);
    LMK.put(matWhiteClean, ext([chamferedRect(tCx, tCz, sW - 1.0, sD - 1.2, sCh - 0.3, tRot)], 91.2, 94.4), fid);
    /* Hollow white rooftop crown parapet framing recessed dark mechanical well + cooling unit + tall slender lattice mast */
    const srOut = chamferedRect(tCx, tCz, sW - 1.0, sD - 1.2, sCh - 0.3, tRot);
    const srIn  = chamferedRect(tCx, tCz, sW - 5.2, sD - 5.8, sCh - 1.5, tRot);
    LMK.put(matBiRoof,     ext([srIn], 94.1, 94.8), fid);
    LMK.put(matWhiteClean, ext([srOut, srIn.slice().reverse()], 94.3, 96.8), fid);
    LMK.put(matDarkCharc,  box(frame(tCx + 2.0, tCz + 1.5, tRot), 0, 0, 94.8, 7.2, 2.2, 9.6), fid);
    LMK.put(matAluLight,   cyl(tCx - 2.5, tCz - 1.5, 94.8, 21.5, 0.72, 0.16, 8), fid);

    /* Official Kemenparekraf Wonderful Indonesia + GD. SAPTA PESONA branding on East & South crown faces */
    const sSapta = mkOfficialLogoMat(ctx, 'kemenparekraf', {
      mode: 'badge-text', title: 'GD. SAPTA PESONA', sub: 'KEMENPAREKRAF RI',
      bg: '#f5f6f3', fg: '#0c5c66', accent: '#149a94', badgeFrac: 0.28, wPx: 1024, hPx: 256,
    });
    const frS = frame(tCx, tCz, tRot);
    mountLogoOnFrame(ctx, frS, (sW + 0.8) * 0.5 + 0.22, 0, 86.6, 15.8, 3.2, Math.PI * 0.5, sSapta, { mat: matWhiteClean, depth: 2.2, fid, label: 'Sapta_Pesona_E' });
    mountLogoOnFrame(ctx, frS, 0, (sD + 0.8) * 0.5 + 0.22, 86.6, 15.8, 3.2, 0, sSapta, { mat: matWhiteClean, depth: 2.2, fid, label: 'Sapta_Pesona_S' });
  });

  /* C3) MENARA MERDEKA (w497570491, 135m, 30F — Architect: PT Airmas Asri)
         1:1 sat_indosat_sapta_polkam.png + sv_sapta_tower_real.png right:
         TRUE POINTED MARQUISE / ALMOND EYE (vesica piscis w/ SHARP North & South prows, NOT blunt round cylinder!),
         vertical silver-white & champagne-bronze aluminum fins over dark reflective blue-grey curtain wall,
         champagne-stone sculpted almond roof crown framing sunken MEP deck, landscaped podium roof garden,
         & full Jl. Budi Kemuliaan I drop-off parcel w/ trees, palms, fence & bollards! */
  addDet('w497570491', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = 135;
    /* 1) Multi-tier architectural podium w/ recessed glass lobby, champagne-stone bands & lush roof garden deck */
    LMK.put(matAndesite,   ext([scaleR(ring, 1.004)], -0.18, 2.4), fid);
    LMK.put(matMerdekaGls, ext([scaleR(ring, 0.976)], 2.4, 15.6), fid);
    LMK.put(matChampStone, ext([scaleR(ring, 1.003)], 2.4, 4.4), fid);
    LMK.put(matChampStone, ext([scaleR(ring, 1.003)], 8.4, 9.6), fid);
    LMK.put(matChampStone, ext([scaleR(ring, 1.006)], 13.8, 16.0), fid);
    LMK.put(matBiRoof,     ext([scaleR(ring, 0.994)], 15.4, 16.05), fid);
    const mdIn = (insetRing && insetRing(ring, 1.5)) || scaleR(ring, 0.92);
    LMK.put(matChampStone, ext([scaleR(ring, 1.008), mdIn.slice().reverse()], 15.6, 17.1), fid);
    /* Podium roof garden terraces & champagne-stone drop-off canopy facing Jl. Budi Kemuliaan I (south-west) */
    for (const [dxG, dzG] of [[-14, 24], [12, 26], [-18, -22], [14, -24]]) {
      LMK.put(matChampStone, box(frame(cx + dxG, cz + dzG, 0), 0, 0, 16.05, 9.2, 0.72, 6.4), fid);
      LMK.put(matLeafD,      box(frame(cx + dxG, cz + dzG, 0), 0, 0, 16.75, 8.2, 0.62, 5.4), fid);
    }
    const eSW = pickFacingEdge(ring, cx, cz, -0.5, 0.85, 10);
    if (eSW) {
      const fCan = frame(eSW.mx + eSW.ox * 4.2, eSW.mz + eSW.oz * 4.2, Math.atan2(eSW.oz, eSW.ox));
      LMK.put(matChampStone, box(fCan, 0, 0, 4.65, 8.6, 0.56, 15.5), fid);
      LMK.put(matMerdekaGls, box(fCan, 0, 0, 5.18, 7.6, 0.08, 14.2), fid);
      for (const dv of [-6.2, 6.2]) LMK.put(matChampStone, cyl(...fCan.P(3.2, dv), -0.14, 4.82, 0.32, 0.28, 10), fid);
    }

    /* 2) TRUE POINTED ALMOND-EYE (VESICA PISCIS) TOWER SHAFT (sat_indosat_sapta_polkam.png 1:1!) */
    const tCx = cx + 1.5, tCz = cz - 5.5, rx = 15.2, rz = 28.8, rotM = 0.04;
    const eyeShaft = almondEyeRing(tCx, tCz, rx, rz, 16, rotM);
    LMK.put(matMerdekaGls, ext([eyeShaft], 16.0, H - 3.5), fid);
    /* Crisp horizontal metallic spandrel ribbons */
    const eyeBand = almondEyeRing(tCx, tCz, rx + 0.34, rz + 0.44, 16, rotM);
    for (let y = 20.0; y < H - 4.0; y += 4.0) {
      LMK.put(matAluLight, ext([eyeBand], y, y + 0.36), fid);
    }
    /* 32 CONTINUOUS VERTICAL SILVER-WHITE & CHAMPAGNE-BRONZE ALUMINUM FINS (sv_sapta_tower_real.png right tower!) */
    for (let i = 0; i < eyeShaft.length; i++) {
      const p0 = eyeShaft[i], p1 = eyeShaft[(i + 1) % eyeShaft.length];
      const mx = (p0[0] + p1[0]) * 0.5, mz = (p0[1] + p1[1]) * 0.5;
      const nx = mx - tCx, nz = mz - tCz, nL = Math.hypot(nx, nz) || 1;
      const finMat = (i % 4 === 0) ? matChampStone : matAluLight;
      const fFin = frame(mx + (nx / nL) * 0.26, mz + (nz / nL) * 0.26, Math.atan2(nz, nx));
      LMK.put(finMat, box(fFin, 0, 0, 16.0, 0.72, H - 17.5, 0.34), fid);
    }
    /* 3) ICONIC SCULPTED CHAMPAGNE-BEIGE POINTED ALMOND ROOF CROWN (sat_indosat_sapta_polkam.png!) */
    const eyeCrownOut = almondEyeRing(tCx, tCz, rx + 1.15, rz + 1.65, 16, rotM);
    const eyeCrownIn  = almondEyeRing(tCx, tCz, rx - 2.6,  rz - 4.2,  16, rotM);
    LMK.put(matChampStone, ext([eyeCrownOut], H - 4.0, H - 1.2), fid);
    LMK.put(matBiRoof,     ext([eyeCrownIn],  H - 1.6, H - 0.8), fid);
    LMK.put(matChampStone, ext([eyeCrownOut, eyeCrownIn.slice().reverse()], H - 1.2, H + 3.4), fid);
    /* Screened mechanical penthouse & cooling towers tucked neatly inside sunken almond crown */
    LMK.put(matDarkCharc,  box(frame(tCx, tCz, rotM), 0, 0, H - 0.8, 10.5, 3.2, 16.0), fid);
    LMK.put(matAluLight,   box(frame(tCx, tCz, rotM), 0, 0, H + 2.4, 10.9, 0.24, 16.4), fid);
    const sMdk = makeSign('merdekaSign', 'MENARA MERDEKA', null, '#152b44', '#ffffff', '#c9a24b');
    const frM = frame(tCx, tCz, rotM);
    mountLogoOnFrame(ctx, frM, rx + 0.85, 0, H - 5.4, 16.5, 2.8, Math.PI * 0.5, sMdk, { mat: matChampStone, depth: 2.2, fid, label: 'Menara_Merdeka_E' });

    /* 4) Complete Menara Merdeka & Jl. Budi Kemuliaan I/II/III Surrounding Parcel Greenery & Streetscape */
    const budiTrees = [
      [-760, -450, 'palem', 0.96], [-760, -478, 'ketapang_tier', 0.94], [-758, -506, 'tabebuya', 0.92],
      [-748, -424, 'palem', 0.94], [-720, -424, 'ketapang_tier', 0.92], [-692, -424, 'tabebuya_yel', 0.90],
      [-754, -402, 'glodokan', 0.92], [-772, -396, 'ketapang_tier', 0.94], [-792, -412, 'palem', 0.94],
      [-796, -442, 'tabebuya', 0.90], [-796, -478, 'ketapang_tier', 0.94], [-768, -522, 'glodokan', 0.92],
    ];
    for (let bi = 0; bi < budiTrees.length; bi++) {
      const [tx, tz, sp, sc] = budiTrees[bi];
      pushCompactTreeC(tx, tz, sp, sc);
      if (bi % 2 === 0) pushShrubC(tx + 2.2, tz + 1.8, bi * 0.6, 1.55, 0.65, 1.45, 0.22, 0.52, 0.18);
    }
  });
}
