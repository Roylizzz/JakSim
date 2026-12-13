import * as THREE from 'three';
import { mkCutoutWordmarkMat, mkOfficialLogoMat, mountLogoFlushOnRing, mountLogoOnFrame } from './official-logos.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { mk3DChannelMat, put3DText, put3DTextOnRing } from './text-3d.js';
import { buildLouveredMepYard, buildBmuAndRoofSafety } from './tectonic-grammar.js';

/**
 * Semanggi 360° Quadrant Architectural & Environmental Overhaul (`own: true` — 1:1 Google Maps Satellite!):
 *  - NW Quadrant: The Sultan Hotel & Residence Jakarta (Towers 1-2, Lagoon/Main/Garden Wings, Golden Ballroom
 *    with unmistakable Javanese royal tiered terracotta Joglo/Limasan clay-tile roofs + lagoon pool & tennis courts)
 *    + Plaza Parkir Timur Senayan North & South Solar-Roof Exhibition Pavilions!
 *  - SW Quadrant: Polda Metro Jaya HQ (Gedung Promoter 70 m with official Polda Metro Jaya emblem + helipad,
 *    Gedung Utama & Ditreskrimsus with Indonesian Limasan roofs, Stadion/Athletic Field Polda Metro Jaya
 *    400 m red track + soccer pitch + grandstand + floodlights) + JPO Polda Metro Jaya (24 brushed-silver
 *    sculptural steel rings + RGB architectural soffit lighting spanning Jl. Jend. Sudirman!).
 *  - NE Quadrant: Unika Atma Jaya Semanggi (Gedung Karol Wojtyla, I.J. Kasimo, Gedung Y, Gedung Utama, K2, G,
 *    Djajaseputra in cohesive warm terracotta-orange & cream academic architecture) + RS Jakarta (Jakarta Hospital)
 *    + MRCCC Siloam Hospitals Semanggi + Plaza Central + Asia Tower + Telkom Semanggi.
 *  - SE Quadrant: Aryaduta Suites Semanggi (3 curved champagne-cream hotel towers), Mangkuluhur ARTOTEL / Crowne Plaza,
 *    The Tower (211 m), The Newton 2 (147 m), Menara Mulia (twin chamfered towers), Menara Mandiri 1 & 2 (124 m).
 *  - CENTER: Semanggi Park 4-petal pedestrian footpath loops, circular gathering plazas, benches & warm park lamps
 *    nested cleanly beneath the new REAL physical wind-animated 16-species trees in trees-wind-bakes.js!
 */

export const SEMANGGI_QUADRANT_CURATION = {
  /* NW: The Sultan Hotel & Residence Jakarta + Golden Ballroom + Parkir Timur Solar Pavilions */
  w122160062:  { n: 'The Sultan Residence Tower 1', h: 100, st: 1, t: 'apartments', own: true, note: 'Menara residensial ikonik karya Edward Killingsworth (1987, 30 lantai, ±100 m): panel keramik pracetak putih, rongga langit ganda, drum lift lengkung bergaris, & balkon sudut bertingkat.' },
  w122152220:  { n: 'The Sultan Residence Tower 2', h: 100, st: 1, t: 'apartments', own: true, note: 'Menara kembar karya Edward Killingsworth (1989, 30 lantai, ±100 m) berotasi 90° menghadap kolam renang residensial & Taman Laguna Sultan.' },
  w122152165:  { n: 'The Sultan Hotel (Lagoon Tower)', h: 64, st: 1, t: 'hotel', own: true, note: 'Lagoon Tower 16 lantai (1993) berfasad kisi beton waffle putih-krem, pergola atap beton terbuka, & helipad H di sayap barat laut.' },
  w122159962:  { n: 'The Sultan Hotel (Main Wing)', h: 68, st: 1, t: 'hotel', own: true, note: 'Main Tower 17 lantai (1976) The Sultan Hotel Jakarta bersirip beton putih vertikal, mahkota logo Sultan emas, & deret 4 cooling tower atap.' },
  w228319224:  { n: 'The Sultan Hotel (Garden Wing)', h: 68, st: 1, t: 'hotel', own: true, note: 'Garden Tower 17 lantai (1985) The Sultan Hotel Jakarta berfasad sirip putih, penthouse lantai 17 berkolam atap, & helipad H.' },
  r9131415:    { n: 'The Sultan Residence Podium & Swimming Pool', h: 6.5, st: 1, t: 'apartments', own: true, note: 'Podium penghubung The Sultan Residence dengan kolam renang lap di halaman tengah, paviliun kebugaran kaca, & gazebo terakota Jawa.' },
  w493629180:  { n: 'Lagoon Ballroom & NW Wing — The Sultan Hotel', h: 14, st: 1, t: 'hotel', own: true, note: 'Sayap Lagoon Ballroom & paviliun barat laut beratap limasan genteng terakota di sisi Lagoon Tower.' },
  w495584302:  { n: 'Golden Ballroom & Main Lobby — The Sultan Hotel', h: 20, st: 1, t: 'hotel', own: true, note: 'Kompleks lobi utama & Golden Ballroom The Sultan Hotel berpodium atap hijau zamrud & atap limasan terakota Jawa megah.' },
  w656485955:  { n: 'The Sultan Hotel North Pavilion', h: 11.5, st: 1, t: 'hotel', own: true, note: 'Sayap utilitas & paviliun utara beratap putih modernis di kompleks The Sultan Hotel Jakarta.' },
  w228319223:  { n: 'The Sultan Hotel Banquet Hall (Kudus Hall)', h: 14.5, st: 1, t: 'hotel', own: true, note: 'Balai pertemuan Kudus Hall & galeri taman beratap limasan genteng terakota panjang menghadap kolam laguna.' },
  w495574381:  { n: 'The Sultan Executive Club South Podium', h: 5.5, st: 1, t: 'apartments', own: true, note: 'Podium penghubung selatan & area klub penghuni di sisi selatan The Sultan Residence.' },
  w849281960:  { n: 'The Sultan Executive Club Pavilion', h: 11, st: 1, t: 'apartments', own: true, note: 'Paviliun ikonik eks-Hilton Executive Club (1975) beratap lipat piramidal abu-abu gelap.' },
  w656485956:  { n: 'The Sultan Lagoon Garden Function Hall', h: 7, st: 1, t: 'hotel', own: true, note: 'Balai serbaguna Lagoon Garden beratap datar hijau zamrud menghadap kolam koi tropis.' },
  w656485958:  { n: 'The Sultan Residence North Gate Annex', h: 5.5, st: 1, t: 'apartments', own: true, note: 'Paviliun akses & layanan penghuni utara di kaki The Sultan Residence Tower 2.' },
  w495584296:  { n: 'The Sultan North Entrance Pavilion', h: 6.5, st: 1, t: 'hotel', own: true, note: 'Paviliun gerbang utara The Sultan Hotel di sisi Jl. Gatot Subroto.' },
  w1564878580: { n: 'GBK Food Court & East Plaza Pavilion', h: 10.5, st: 2, t: 'commercial', own: true, note: 'Paviliun kuliner modern di sisi timur Plaza Parkir Timur Senayan.' },
  w754964547:  { n: 'Plaza Parkir Timur (Paviliun Solar Utara)', h: 14, st: 2, t: 'parking', own: true, note: 'Paviliun parkir & pameran beratap panel surya biru di utara Plaza Parkir Timur Senayan.' },
  w754964548:  { n: 'Plaza Parkir Timur (Paviliun Solar Selatan)', h: 14, st: 2, t: 'parking', own: true, note: 'Paviliun parkir & pameran beratap panel surya biru di selatan Plaza Parkir Timur Senayan.' },

  /* SW: Polda Metro Jaya + Ditreskrimsus + Ditreskrimum + Ditlantas + Samsat */
  w122159976:  { n: 'Gedung Promoter Polda Metro Jaya', h: 72, st: 1, t: 'government', own: true, note: 'Markas Promoter 23 lantai Polda Metro Jaya: podium granit hitam bertingkat 2 berkanopi kaca, monumen rumput GEDUNG PROMOTER putih-merah, menara batu travertin berjendela persegi gelap & helipad.' },
  r9119538:    { n: 'Markas Komando & Kompleks Utama Polda Metro Jaya', h: 18, st: 1, t: 'government', own: true, note: 'Kompleks kuadrangel halaman tengah terbuka (courtyard) Mapolda Metro Jaya.' },
  w517849046:  { n: 'Gedung Ditreskrimsus & SPKT Polda Metro Jaya', h: 12.5, st: 1, t: 'government', own: true, note: 'Gedung Ditreskrimsus & SPKT Polda Metro Jaya (1:1 foto polda_ditreskrimsus.jpg): portiko kisi hitam, vertical garden hijau rimbun, fasad ACP perak, papan DIREKTORAT RESERSE KRIMINAL KHUSUS & air mancur batu andesit 5 tingkat.' },
  w481969931:  { n: 'Gedung Ditreskrimum Polda Metro Jaya', h: 12, st: 1, t: 'government', own: true, note: 'Sayap Direktorat Reserse Kriminal Umum Polda Metro Jaya beratap limasan gelap.' },
  w481932418:  { n: 'Pos Polisi & Gerbang Timur Semanggi', h: 5.5, st: 1, t: 'government', own: true, note: 'Pos penjagaan dan gerbang akses timur Polda Metro Jaya menghadap Simpang Semanggi.' },
  w520234589:  { n: 'Gedung Ditlantas Polda Metro Jaya', h: 19, st: 1, t: 'government', own: true, note: 'Gedung Direktorat Lalu Lintas Polda Metro Jaya bertingkat di sisi selatan kompleks.' },
  w520234591:  { n: 'Gedung Subdit & Pelayanan Polda Metro Jaya', h: 8.5, st: 1, t: 'government', own: true, note: 'Gedung pelayanan administrasi dan Subdit Polda Metro Jaya.' },
  w28715334:   { n: 'Gedung Utama Polda Metro Jaya', h: 22, st: 1, t: 'government', own: true, note: 'Gedung Utama granit gelap bertuliskan KEPOLISIAN DAERAH METROPOLITAN JAKARTA RAYA lengkap gerbang kembar Candi Bentar.' },
  w28715336:   { n: 'Gedung Ditresnarkoba Polda Metro Jaya', h: 16, st: 1, t: 'government', own: true, note: 'Sayap operasional Polda Metro Jaya beratap limasan genteng terakota.' },
  w28715337:   { n: 'Gedung Samsat & Pelayanan Polda Metro Jaya', h: 16, st: 1, t: 'government', own: true, note: 'Gedung pelayanan publik & Samsat Jakarta Selatan beratap terang di kompleks Polda Metro Jaya.' },
  w481969930:  { n: 'Gedung Logistik & Auditorium Polda Metro Jaya', h: 14, st: 1, t: 'government', own: true, note: 'Gedung penunjang di selatan Lapangan Presisi Polda Metro Jaya.' },

  /* NE: Unika Atma Jaya Semanggi (12 Gedung Lengkap!) + RS Jakarta + MRCCC Siloam + Plaza Central */
  w491265995:  { n: 'Gedung Karol Wojtyla (Unika Atma Jaya)', h: 65, st: 1, t: 'university', own: true, note: 'Menara utama Kampus Semanggi Unika Atma Jaya (1:1 foto atma_karol.jpg): beton pracetak putih dengan balkon berjenjang piramidal, jendela persegi, aksen sudut terakota-oranye, papan biru tua & atap limasan coklat-terakota.' },
  w491265993:  { n: 'Gedung I.J. Kasimo (Unika Atma Jaya)', h: 53, st: 1, t: 'university', own: true, note: 'Menara akademik Unika Atma Jaya (1:1 foto atma_campus.jpg): pita beton krem, kaca biru-navy gelap, topi-topi peneduh miring & atap limasan genteng merah-terakota.' },
  w484635873:  { n: 'Gedung Y (Unika Atma Jaya)', h: 52.5, st: 1, t: 'university', own: true, note: 'Gedung kuliah & auditorium Unika Atma Jaya berkanopi peneduh miring & atap limasan genteng merah-terakota.' },
  w484635852:  { n: 'Gedung Utama Unika Atma Jaya', h: 45.5, st: 1, t: 'university', own: true, note: 'Gedung rektorat & kampus pusat Unika Atma Jaya Jl. Jenderal Sudirman beratap limasan terakota.' },
  w484635870:  { n: 'Gedung K2 (Unika Atma Jaya)', h: 18, st: 1, t: 'university', own: true, note: 'Sayap fakultas K2 Kampus Semanggi Unika Atma Jaya beratap genteng terakota.' },
  w491265994:  { n: 'Gedung K1 (Unika Atma Jaya)', h: 12, st: 1, t: 'university', own: true, note: 'Gedung K1 Kampus Semanggi Unika Atma Jaya.' },
  w1393438357: { n: 'Gedung Leo Sukoto (Unika Atma Jaya)', h: 12, st: 1, t: 'university', own: true, note: 'Gedung Leo Sukoto Kampus Semanggi Unika Atma Jaya.' },
  w484635872:  { n: 'Gedung Paul Cho (Unika Atma Jaya)', h: 12, st: 1, t: 'university', own: true, note: 'Gedung Paul Cho Kampus Semanggi Unika Atma Jaya.' },
  w484635874:  { n: 'Gedung G (Unika Atma Jaya)', h: 16, st: 1, t: 'university', own: true, note: 'Gedung G Kampus Semanggi Unika Atma Jaya berkoridor teduh.' },
  w484635877:  { n: 'Gedung Djajaseputra (Unika Atma Jaya)', h: 14, st: 1, t: 'university', own: true, note: 'Sayap akademik & kapel kampus Unika Atma Jaya Semanggi.' },
  w484635865:  { n: 'Gedung J (Unika Atma Jaya)', h: 10, st: 1, t: 'university', own: true, note: 'Gedung J Kampus Semanggi Unika Atma Jaya.' },
  w1393438359: { n: 'Balai Olahraga UKI Atma Jaya', h: 12.5, st: 1, t: 'sports_hall', own: true, note: 'Balai Olahraga beratap lengkung kampus Unika Atma Jaya Semanggi.' },

  /* 5 Halte TransJakarta Revitalisasi Koridor Semanggi – Benhil – Polda (1:1 foto halte_semanggi.jpg!) */
  w1302415718: { n: 'Halte TransJakarta Semanggi (Arah Barat)', h: 6.5, st: 2, t: 'public', own: true, note: 'Halte BRT TransJakarta Semanggi arah Barat hasil revitalisasi: peron beton gelap, pintu PSD putih, kolom baja ramping, kanopi kantilever gelap berplafon putih & papan panah biru TransJakarta.' },
  w1302415719: { n: 'Halte TransJakarta Semanggi (Arah Timur)', h: 6.5, st: 2, t: 'public', own: true, note: 'Halte BRT TransJakarta Semanggi arah Timur hasil revitalisasi.' },
  w1302415715: { n: 'Gerbang Tiket Halte Semanggi', h: 6.5, st: 2, t: 'public', own: true, note: 'Paviliun gerbang tap-in & akses jembatan penyeberangan Halte TransJakarta Semanggi.' },
  w1214084113: { n: 'Halte TransJakarta Bendungan Hilir', h: 6.5, st: 2, t: 'public', own: true, note: 'Halte BRT TransJakarta Bendungan Hilir (Koridor 1 Jl. Sudirman) hasil revitalisasi.' },
  w1214084114: { n: 'Halte TransJakarta Polda Metro Jaya', h: 6.5, st: 2, t: 'public', own: true, note: 'Halte BRT TransJakarta Polda Metro Jaya terhubung langsung JPO Cincin Baja Sudirman.' },

  /* Koridor Jl. Garnisun Dalam (SE Semanggi) */
  w122152185:  { n: 'Yamaha Musik Indonesia', h: 18, st: 1, t: 'commercial', own: true, note: 'Gedung showroom & pusat Yamaha Musik Indonesia di Jl. Gatot Subroto / Garnisun Dalam.' },
  w120840844:  { n: 'Gedung Otorita Asahan', h: 15, st: 1, t: 'government', own: true, note: 'Gedung perkantoran lembaga Otorita Asahan di koridor Jl. Garnisun Dalam.' },
  w120840862:  { n: 'Kedutaan Besar Republik Uzbekistan', h: 11, st: 1, t: 'government', own: true, note: 'Kompleks Kedutaan Besar Uzbekistan bergaya vila diplomatik putih-toska di koridor Jl. Garnisun.' },
  w124163125:  { n: 'Rumah Sakit Jakarta (Jakarta Hospital)', h: 16, st: 1, t: 'hospital', own: true, note: 'Rumah Sakit Jakarta 4 lantai Jl. Jend. Sudirman Kav. 49 / Jl. Garnisun: fasad putih klinis, pita spandrel abu-abu, sirip kaca teal cekung, aksen kuning-amber vertikal, rotunda lengkung bertajuk kata timbul, kanopi porte-cochere & taman pulau oval depan.' },
  w485074669:  { n: 'MRCCC Siloam Hospitals Semanggi', h: 120, st: 2, t: 'hospital', own: true, note: 'Menara rumah sakit kanker & spesialis 29 lantai berfasad kaca biru-putih lengkung di Semanggi.' },
  w120834545:  { n: 'Plaza Sentral Sudirman', h: 80, st: 2, t: 'office', own: true, note: 'Plaza Sentral Jl. Jend. Sudirman Kav. 47 (80 m, VERIFIED SV Apr 2025): menara kaca tirai biru-aqua reflektif bergrid perak rapat, dinding inti samping putih penuh dengan papan LED vertikal besar, kanopi 3D PLAZA SENTRAL & rooftop MEP/BMU.' },
  w120834555:  { n: 'Plaza Sentral Annex · Kembang Goela', h: 16, st: 1, t: 'commercial', own: true, note: 'Kompleks paviliun bergaya kolonial beratap limasan terakota Kembang Goela & gedung penunjang Plaza Sentral di tengah rimbun taman tropis (VERIFIED Sat 2026).' },
  w122152135:  { n: 'Gedung Telkom Semanggi', h: 18, st: 1, t: 'office', own: true, note: 'Sentral telekomunikasi & perkantoran Telkom di koridor Garnisun Semanggi.' },

  /* SE & SCBD Edge: Aryaduta Suites Semanggi, Crowne Plaza / ARTOTEL, The Tower, Menara Mulia, Menara Mandiri 1-2 */
  w1188471214: { n: 'Aryaduta Suites Semanggi (North Tower)', h: 160, st: 2, t: 'hotel', own: true, note: 'Menara 57 lantai Aryaduta Suites Semanggi berlangkan lengkung sampanye-krem.' },
  w1188471215: { n: 'Aryaduta Suites Semanggi (South Tower)', h: 140, st: 2, t: 'hotel', own: true, note: 'Menara kembar selatan Aryaduta Suites Semanggi menghadap Jl. Garnisun.' },
  w1188471216: { n: 'Aryaduta Suites Semanggi (East Wing)', h: 88, st: 2, t: 'hotel', own: true, note: 'Sayap hotel Aryaduta Semanggi berfasad batu krem & kaca perunggu.' },
  w1188471210: { n: 'Mangkuluhur ARTOTEL Suites (eks Crowne Plaza)', h: 64, st: 1, t: 'hotel', own: true, note: 'Hotel bintang 5 karya Wong & Ouyang (1995): menara travertin krem-gading 19 lantai bergrid jendela persegi gelap cekung, pilaster sudut tegak & podium kolonnade modernis.' },
  w1188471211: { n: 'Podium Ballroom & Lobby Mangkuluhur ARTOTEL Suites', h: 13, st: 1, t: 'hotel', own: true, note: 'Podium ballroom, kolam renang & gerbang kedatangan batu krem-gading Mangkuluhur ARTOTEL Suites.' },
  w120840857:  { n: 'The Tower (Gatot Subroto)', h: 211, st: 2, t: 'office', own: true, note: 'Menara perkantoran 50 lantai (211 m) berkaca biru-perak berpotongan modern di Jl. Gatot Subroto.' },
  w484672660:  { n: 'The Newton 2 (Ciputra World 2)', h: 147, st: 2, t: 'apartments', own: true, note: 'Menara apartemen modern 40 lantai berbingkai putih-kaca di koridor Karet Semanggi.' },
  w482128635:  { n: 'Menara Mulia (Gatot Subroto)', h: 116, st: 2, t: 'office', own: true, note: 'Menara perkantoran kembar berfasad kaca perak-biru & granit di Jl. Gatot Subroto.' },
  w113880139:  { n: 'Menara Mandiri 1 (Bapindo Plaza)', h: 124, st: 2, t: 'office', own: true, note: 'Menara kembar Bank Mandiri berkaca biru-navy & mahkota emas di Jl. Jend. Sudirman.' },
  w656621434:  { n: 'Menara Mandiri 2 (Bapindo Plaza)', h: 124, st: 2, t: 'office', own: true, note: 'Menara kembar selatan Menara Mandiri berfasad granit perak & kaca biru gelap.' },
  /* Perimeter Semanggi commercial & institutional annexes (preventing generic placeholder extrusions bordering the interchange!) */
  w481949841:  { n: 'Gedung Penunjang Wisma GKBI Barat', h: 40, st: 2, t: 'office', own: true, note: 'Sayap perkantoran bertingkat di sisi barat Wisma GKBI menghadap Simpang Semanggi.' },
  w481949843:  { n: 'Gedung Perkantoran Semanggi Utara B', h: 28, st: 2, t: 'office', own: true, note: 'Gedung perkantoran modernis sisi utara Tol Dalam Kota Semanggi.' },
  w481949844:  { n: 'Paviliun Layanan Semanggi Utara', h: 15, st: 2, t: 'office', own: true, note: 'Bangunan layanan komersial di koridor barat laut Semanggi.' },
  w228320887:  { n: 'Gedung Pelayanan & Logistik Semanggi Selatan', h: 11.5, st: 1, t: 'government', own: true, note: 'Bangunan pelayanan dan fasilitas operasional sisi timur Polda Metro Jaya menghadap Tol Semanggi.' },
  w495584037:  { n: 'Paviliun Akses Utara Semanggi', h: 8, st: 1, t: 'commercial', own: true, note: 'Paviliun layanan dan parkir di tepi barat laut Jl. Gatot Subroto Semanggi.' },
};

export function initSemanggiQuadrant(ctx) {
  const { frame, safeInset, hollowParapet, polyLimasan, hip, edges, tris, safeRoofBox } = ctx.LK;
  const {
    LMK, LMK_DETAIL, LMSKIP, addDet, addFeat, archGlassPBR, archSolidPBR, areaR, box, cyl, ext,
    hoverable, matAndesite, matCyanGlass, matTerra, matWhiteClean, orient,
    patch, pts2, rep, scene, spireM, stoneLM, w1Bronze, w1Champ, w1PO, woodLM,
  } = ctx;
  LMSKIP?.add('w482128634'); // Menara Mulia tower volume is rebuilt as the twin-shaft bespoke assembly on parent w482128635

  /* Exact edge-aligned orthogonal frame (length²-weighted mod-90° angle — ZERO PCA skew on squares or L-shapes!) */
  const rectFrameOf = (ring, prefDir = null) => {
    let sx = 0, sy = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 1.5) continue;
      const ang = Math.atan2(dz, dx);
      sx += Math.cos(4 * ang) * l * l;
      sy += Math.sin(4 * ang) * l * l;
    }
    let a0 = Math.atan2(sy, sx) * 0.25;
    if (prefDir) {
      let bestA = a0, bestDot = -1e9;
      const pl = Math.hypot(prefDir[0], prefDir[1]) || 1;
      const px = prefDir[0] / pl, pz = prefDir[1] / pl;
      for (let k = 0; k < 4; k++) {
        const ak = a0 + k * Math.PI * 0.5;
        const d = Math.cos(ak) * px + Math.sin(ak) * pz;
        if (d > bestDot) { bestDot = d; bestA = ak; }
      }
      a0 = bestA;
    }
    const ux = Math.cos(a0), uz = Math.sin(a0), vx = -uz, vz = ux;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of ring) {
      const u = x * ux + z * uz, v = x * vx + z * vz;
      if (u < u0) u0 = u; if (u > u1) u1 = u;
      if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    const uc = (u0 + u1) * 0.5, vc = (v0 + v1) * 0.5;
    const cx = uc * ux + vc * vx, cz = uc * uz + vc * vz;
    const fr = frame(cx, cz, a0);
    return Object.assign(fr, {
      u0: -(u1 - u0) * 0.5, u1: (u1 - u0) * 0.5,
      v0: -(v1 - v0) * 0.5, v1: (v1 - v0) * 0.5,
      L: u1 - u0, W: v1 - v0, hL: (u1 - u0) * 0.5, hW: (v1 - v0) * 0.5,
    });
  };

  const scaleR = (rg, k) => {
    let sx = 0, sz = 0; for (const p of rg) { sx += p[0]; sz += p[1]; }
    sx /= rg.length; sz /= rg.length;
    return rg.map(p => [sx + (p[0] - sx) * k, sz + (p[1] - sz) * k]);
  };
  const putCleanRoof = (ring, H, matPar, matRf, fid, parTop = 1.15, wallT = 1.45, outOff = 0.0) => {
    const ry = H - 0.55;
    LMK.put(matPar, hollowParapet(ring, H - 1.6, H + parTop, outOff, wallT), fid);
    LMK.put(matRf,  ext([safeInset(ring, Math.max(0.35, wallT - 0.12 - outOff))], H - 1.5, ry), fid);
    return ry;
  };

  /* ---------- Distinct Semanggi 360° Materials ---------- */
  const matSulCream    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6dac4, roughness: 0.48, metalness: 0.06 }), 'sulCrm',  { scale: 0.30, wetK: 0.20, floodK: 0.90 });
  const matSulLagCream = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xeae0ce, roughness: 0.44, metalness: 0.05 }), 'sulLagC', { scale: 0.28, wetK: 0.18, floodK: 0.92 });
  const matSulWhite    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.38, metalness: 0.04 }), 'sulWht',  { scale: 0.26, wetK: 0.18, floodK: 0.94 });
  const matSulRoof     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc25830, roughness: 0.54, metalness: 0.04 }), 'sulRf',   { scale: 0.34, wetK: 0.22 });
  const matSulRoofConc = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x676b70, roughness: 0.72, metalness: 0.08 }), 'sulRfC',  { scale: 0.40, wetK: 0.22 });
  const matSulTealRoof = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c926c, roughness: 0.56, metalness: 0.06 }), 'sulTeal', { scale: 0.36, wetK: 0.20 });
  const matSulSlateRf  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b5157, roughness: 0.62, metalness: 0.10 }), 'sulSlt',  { scale: 0.38, wetK: 0.22 });
  const matSulHeliGrn  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2d7454, roughness: 0.66, metalness: 0.05 }), 'sulHGrn', { scale: 0.40, wetK: 0.20 });
  const matSulHeliBlu  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b868c, roughness: 0.64, metalness: 0.06 }), 'sulHBlu', { scale: 0.40, wetK: 0.20 });
  const matSulClayRed  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8e3c2e, roughness: 0.78, metalness: 0.02 }), 'sulClay', { scale: 0.46, wetK: 0.20 });
  const matSulCourtGrn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2b6e44, roughness: 0.74, metalness: 0.03 }), 'sulCGrn', { scale: 0.46, wetK: 0.18 });
  const matSulKoiPond  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1b4c3e, roughness: 0.12, metalness: 0.18 }), 'sulKoi',  { scale: 0.30, wetK: 0.10 });
  const matSulBronzeG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2c2824, roughness: 0.07, metalness: 0.22, ...w1PO }), 'sulBrG', { floorH: 3.35, bayW: 2.0, envBoost: 1.85, nightLit: 1.32 });

  /* Custom Nyquist-AA glazed white ceramic precast facade shader for The Sultan Residence Towers 1 & 2:
     Authentic Edward Killingsworth lower-vs-upper facade transition:
     - Lower half (y < 46 m): cleaner broad white ceramic wall planes + sleek narrow paired horizontal slit openings
     - Upper half (y >= 46 m): crisp paired vertical columns of rectangular dark apartment windows
     Exact tangent-projected coordinates work identically on 45°/135° walls with zero corner stretching + warm night glow! */
  const matSulWinWall = new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.38, metalness: 0.05 });
  matSulWinWall.userData.hasArchPBR = true;
  matSulWinWall.polygonOffset = true; matSulWinWall.polygonOffsetFactor = 0; matSulWinWall.polygonOffsetUnits = -2.0;
  patch(matSulWinWall, 'sulResPrecastV2', sh => {
    hoverable(sh);
    sh.vertexShader = rep(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vSwWN;');
    sh.vertexShader = rep(sh.vertexShader, '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      { vec3 _swN = mat3(modelMatrix) * objectNormal;
        vSwWN = dot(_swN, _swN) > 1e-8 ? normalize(_swN) : vec3(0.0, 1.0, 0.0); }`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nvarying vec3 vSwWN;');
    sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
      vec3 _swWN = dot(vSwWN, vSwWN) > 1e-8 ? normalize(vSwWN) : vec3(0.0, 1.0, 0.0);
      float _swWall = 1.0 - smoothstep(0.28, 0.55, abs(_swWN.y));
      vec2 _swTn = vec2(-_swWN.z, _swWN.x);
      float _swTl = length(_swTn);
      _swTn = _swTl > 1e-4 ? _swTn / _swTl : vec2(1.0, 0.0);
      float _swU = dot(vWPos.xz, _swTn);
      float _swY = vWPos.y - 5.2;
      /* Paired structural bay rhythm (4.4m paired module -> 2 crisp windows flanked by solid white piers!) */
      float _swIsUp = smoothstep(44.5, 47.5, vWPos.y);
      float _swBayW = mix(4.60, 3.55, _swIsUp);
      float _swCellU = _swU / _swBayW;
      float _swCellY = _swY / 3.25;
      float _swFu = fract(_swCellU), _swFy = fract(_swCellY);
      float _swFwu = max(fwidth(_swCellU), 0.008), _swFwy = max(fwidth(_swCellY), 0.008);
      float _swFade = 1.0 - smoothstep(0.32, 0.85, max(_swFwu, _swFwy));
      float _swZone = step(0.0, _swY) * step(vWPos.y, 96.4) * _swWall;
      /* Lower floors: sleek narrow ribbon slits (0.34..0.54 in Y); Upper floors: bold punched apartment windows (0.24..0.72 in Y) */
      float _swY0 = mix(0.36, 0.24, _swIsUp);
      float _swY1 = mix(0.58, 0.72, _swIsUp);
      float _swU0 = mix(0.28, 0.22, _swIsUp);
      float _swU1 = mix(0.72, 0.78, _swIsUp);
      float _swInU = smoothstep(_swU0 - _swFwu, _swU0 + _swFwu, _swFu) * (1.0 - smoothstep(_swU1 - _swFwu, _swU1 + _swFwu, _swFu));
      float _swInY = smoothstep(_swY0 - _swFwy, _swY0 + _swFwy, _swFy) * (1.0 - smoothstep(_swY1 - _swFwy, _swY1 + _swFwy, _swFy));
      float _swWin = _swInU * _swInY * _swZone * _swFade;
      /* Subtle horizontal ceramic precast panel seams */
      vec2 _swTile = vec2(_swU / 1.80, vWPos.y / 1.625);
      vec2 _swTf = abs(fract(_swTile) - 0.5), _swTw = fwidth(_swTile) + 1e-4;
      float _swJoint = max(smoothstep(0.47 - _swTw.x * 1.2, 0.5, _swTf.x), smoothstep(0.47 - _swTw.y * 1.2, 0.5, _swTf.y)) * (1.0 - smoothstep(0.22, 0.52, max(_swTw.x, _swTw.y))) * _swWall;
      vec4 _swP = texture2D(uWallPBR, vec2(_swU, vWPos.y) * 0.28);
      float _swWet = wetAt(vWPos.xz);
      float _swSeed = hash12(vec2(floor(_swCellU), floor(_swCellY) + floor(abs(_swWN.x) * 3.0) * 19.0));
      vec3 _swCeramic = diffuseColor.rgb * (0.95 + 0.07 * _swP.b) * (1.0 - 0.06 * _swJoint) * (1.0 - 0.16 * _swWet);
      vec3 _swGlass = mix(vec3(0.07, 0.08, 0.10), vec3(0.16, 0.18, 0.20), 0.35 + 0.65 * _swFy);
      diffuseColor.rgb = mix(_swCeramic, _swGlass, _swWin);`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(mix(0.40, 0.22, _swWet * 0.7), 0.09, _swWin);`);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float _swLit = step(0.48, _swSeed) * (0.45 + 0.55 * hash12(vec2(floor(_swCellU) + 7.1, floor(_swCellY) * 1.7)));
        vec3 _swWarm = mix(vec3(1.15, 0.84, 0.44), vec3(0.95, 0.88, 0.72), fract(_swSeed * 7.3));
        totalEmissiveRadiance += _swWarm * _swWin * _swLit * uNight * 1.28;
        totalEmissiveRadiance += uNight * 0.88 * (1.0 - _swWin) * floodLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vWPos, diffuseColor.rgb); }`);
  });
  const matPoldaWht   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xeeece6, roughness: 0.44, metalness: 0.06 }), 'pldWht', { scale: 0.28, wetK: 0.20, floodK: 0.88 });
  const matPoldaRoof  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6c3d2c, roughness: 0.62, metalness: 0.06 }), 'pldRf',  { scale: 0.38, wetK: 0.22 });
  const matPoldaBlueG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1c3d5c, roughness: 0.06, metalness: 0.20, ...w1PO }), 'pldBlG', { floorH: 3.8, bayW: 2.0, envBoost: 1.95, nightLit: 1.28 });
  const matAtmaOrg    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc6622e, roughness: 0.50, metalness: 0.08 }), 'atmOrg', { scale: 0.34, wetK: 0.18 });
  const matHospWht    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.38, metalness: 0.08 }), 'hspWht', { scale: 0.28, wetK: 0.16, floodK: 0.92 });
  const matHospGrey   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb4bcc5, roughness: 0.44, metalness: 0.08 }), 'hspGry', { scale: 0.30, wetK: 0.18, floodK: 0.88 });
  const matHospAmber  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xefa61d, roughness: 0.32, metalness: 0.12 }), 'hspAmb', { scale: 0.30, wetK: 0.14 });
  const matHospStone  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.64, metalness: 0.02 }), 'hspStn', { scale: 0.36, wetK: 0.18, floodK: 0.86 });
  const matHospKerb   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9dfe5, roughness: 0.66, metalness: 0.04 }), 'hspKrb', { scale: 0.38, wetK: 0.20 });
  const matHospTurf   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x316d3a, roughness: 0.86, metalness: 0.01 }), 'hspTrf', { scale: 0.46, wetK: 0.14 });
  const matHospBluG   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x266c8c, roughness: 0.06, metalness: 0.18, ...w1PO }), 'hspBlG', { floorH: 3.8, bayW: 2.0, envBoost: 2.00, nightLit: 1.36 });
  const matHospRed    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd2262a, roughness: 0.36, metalness: 0.18 }), 'hspRed', { scale: 0.38, wetK: 0.14 });
  const matSolarPv    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x193152, roughness: 0.24, metalness: 0.54 }), 'ptPv',   { scale: 0.42, wetK: 0.16 });
  const matSilver     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcdd4dc, roughness: 0.28, metalness: 0.72 }), 'semSlv', { scale: 0.32, wetK: 0.14 });
  const matDark       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.44, metalness: 0.50 }), 'semDk',  { scale: 0.36, wetK: 0.20 });
  const matRoofDk     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3c4149, roughness: 0.74, metalness: 0.14 }), 'semRfD', { scale: 0.42, wetK: 0.22 });
  const matTrackRed   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa63f2e, roughness: 0.78, metalness: 0.02 }), 'pldTrk', { scale: 0.48, wetK: 0.20 });
  const matTurfGrn    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2b7e34, roughness: 0.86, metalness: 0.0 }),  'pldTrf', { scale: 0.50, wetK: 0.18 });
  const matCourtBlu   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x24628e, roughness: 0.72, metalness: 0.04 }), 'sulCB',  { scale: 0.46, wetK: 0.18 });
  const matPoolLag    = patch(new THREE.MeshStandardMaterial({ color: 0x1ca2c4, roughness: 0.07, metalness: 0.16 }), 'sulPl', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.08, 0.48, 0.72) * (0.05 + uNight * 0.65);');
  });
  const matJpoRgb = patch(new THREE.MeshStandardMaterial({ color: 0xfff0f6, roughness: 0.18, emissive: 0x7ec4ff, emissiveIntensity: 0.10 }), 'jpoPldL', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float _jPh = fract((vWPos.x - vWPos.z) * 0.025 - uTime * 0.10);
        vec3 _jCol = mix(vec3(1.45, 0.62, 0.34), vec3(0.45, 0.92, 1.55), 0.5 + 0.5 * sin(_jPh * 6.2831));
        totalEmissiveRadiance += _jCol * (0.05 + 1.65 * uNight); }`);
  });
  const matWarmLed = patch(new THREE.MeshStandardMaterial({ color: 0xffe4a8, roughness: 0.20, emissive: 0xffb848, emissiveIntensity: 0.08 }), 'semWrm', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.45, 0.98, 0.40) * (0.04 + 1.45 * uNight);');
  });

  /* ---------- Official Bundled Logos via official-logos.js ---------- */
  const logoSultan   = mkOfficialLogoMat(ctx, 'sultan-hotel', { mode: 'fascia', bg: '#221810', accent: '#dab252', wPx: 512, hPx: 160, padX: 0.06, padY: 0.10 });
  const logoPolda    = mkOfficialLogoMat(ctx, 'polda-metro',  { mode: 'badge-text', bg: '#141920', fg: '#f8f3dc', title: 'POLDA METRO JAYA', sub: 'GEDUNG PROMOTER · PRESISI', accent: '#e4bc40', badgeFrac: 0.24, wPx: 512, hPx: 150 });
  const logoAtma     = mkOfficialLogoMat(ctx, 'atma-jaya',    { mode: 'fascia', bg: '#1e1612', accent: '#ee9848', wPx: 512, hPx: 160, padX: 0.06, padY: 0.10 });
  const logoRsj      = mkOfficialLogoMat(ctx, 'rs-jakarta',   { mode: 'fascia', bg: '#f6f8fa', accent: '#d2262a', wPx: 512, hPx: 160, padX: 0.06, padY: 0.10 });
  const logoRsjCrown = mkCutoutWordmarkMat(ctx, '     RUMAH SAKIT JAKARTA', {
    color: '#1b222a', stroke: '#eef2f6', strokeWidth: 3, weight: '800', tracking: 0.07,
    wPx: 1024, hPx: 128, maxFrac: 0.92, dayGlow: 0.04, nightGain: 0.90, emblemKey: 'rsjCross26',
    drawEmblem: (c, w, h) => {
      const cx = w * 0.085, cy = h * 0.50, r = h * 0.32;
      c.save();
      c.fillStyle = '#0e7490';
      c.beginPath(); c.roundRect(cx - r * 0.96, cy - r * 0.30, r * 1.92, r * 0.60, r * 0.24); c.fill();
      c.beginPath(); c.roundRect(cx - r * 0.30, cy - r * 0.96, r * 0.60, r * 1.92, r * 0.24); c.fill();
      c.fillStyle = '#38bdf8';
      c.beginPath(); c.arc(cx, cy, r * 0.28, 0, Math.PI * 2); c.fill();
      c.restore();
    },
  });
  const logoRsjDental = mkCutoutWordmarkMat(ctx, 'JAKARTA DENTAL CLINIC', {
    color: '#1e252d', stroke: '#eef2f6', strokeWidth: 2, weight: '700', tracking: 0.08,
    wPx: 768, hPx: 96, maxFrac: 0.90, dayGlow: 0.03, nightGain: 0.72,
  });
  const logoRsjGate = mkCutoutWordmarkMat(ctx, 'RS JAKARTA', {
    color: '#262b30', stroke: '#dfd5c3', strokeWidth: 3, weight: '800', tracking: 0.10,
    wPx: 512, hPx: 112, maxFrac: 0.88, dayGlow: 0.04, nightGain: 0.88,
  });
  const logoSiloam   = mkOfficialLogoMat(ctx, 'siloam',       { mode: 'fascia', bg: '#f4f8fc', accent: '#1876bc', wPx: 512, hPx: 160, padX: 0.06, padY: 0.10 });
  const logoAryaduta = mkOfficialLogoMat(ctx, 'aryaduta',     { mode: 'fascia', bg: '#1a1612', accent: '#d6b268', wPx: 512, hPx: 160, padX: 0.06, padY: 0.10 });
  const logoMandiri  = mkOfficialLogoMat(ctx, 'mandiri',      { mode: 'fascia', bg: '#0c2c58', accent: '#f2b824', invertDarkToWhite: true, wPx: 512, hPx: 150, padX: 0.08, padY: 0.12 });

  const hollowRim = (ring, y0, y1, oSc = 0.96, iSc = 0.88) => hollowParapet(ring, y0, y1, 0.0, Math.max(1.1, (oSc - iSc) * 18));

  /* =========================================================================
     1) NW QUADRANT: THE SULTAN HOTEL & RESIDENCE JAKARTA (1:1 PHOTO & SATELLITE VERIFIED!)
        - The Sultan Residence Tower 1 & 2 (Edward Killingsworth 1987/1989):
          Twin 90°-rotated H-split white precast ceramic towers, deep open canyons,
          double open-air sky-voids, recessed semicircular stacked elevator-lobby decks,
          bowed curved horizontal-ribbed elevator drums, stepped corner balconies,
          terracotta ground entrance canopies, & 0.00° edge-aligned rooftop penthouses!
        - Residence Courtyard Podium & Pool (r9131415): true hole-extruded podium deck,
          28 m lap pool inside exact OSM courtyard hole, glass fitness hall & Joglo gazebo!
        - Lagoon Tower (w122152165): white concrete waffle exoskeleton, full L-wing rooftop
          pergola trellis, green/yellow H helipad on NW wing, elbow mechanical penthouse,
          & emerald-canopy porte-cochère!
        - Garden Tower (w228319224) & Main Tower (w122159962): crisp white vertical-finned
          17F slabs, Garden penthouse/pool/helipad, Main 4 cooling towers & Sultan Crown logo!
        - Golden Ballroom (w495584302), Kudus Hall (w228319223), Lagoon Ballroom (w493629180),
          Lagoon Garden (w656485956), Executive Club (w849281960), & 1:1 satellite pool/courts!
     ========================================================================= */

  /* Helper: clean edge-aligned rooftop helipad (supports emerald-yellow Lagoon pad or teal-white Garden pad!) */
  const putHelipad = (fr, du, dv, yTop, padSize, fid, padMat = matSulHeliGrn, ringMat = w1Champ) => {
    const hs = padSize * 0.5;
    LMK.put(matSulWhite, box(fr, du, dv, yTop, padSize + 0.9, 0.14, padSize + 0.9), fid);
    LMK.put(padMat,      box(fr, du, dv, yTop + 0.14, padSize, 0.10, padSize), fid);
    const [hx, hz] = fr.P(du, dv);
    LMK.put(ringMat, new THREE.TorusGeometry(hs * 0.66, 0.24, 6, 28).rotateX(Math.PI * 0.5).translate(hx, yTop + 0.28, hz), fid);
    /* Crisp white 'H' touchdown bars */
    const hLen = hs * 0.68, hGap = hs * 0.26, barT = 0.52;
    LMK.put(matSulWhite, box(fr, du - hGap, dv, yTop + 0.24, barT, 0.08, hLen), fid);
    LMK.put(matSulWhite, box(fr, du + hGap, dv, yTop + 0.24, barT, 0.08, hLen), fid);
    LMK.put(matSulWhite, box(fr, du, dv, yTop + 0.24, hGap * 2.0 + barT, 0.08, barT), fid);
  };

  /* Helper: smooth curved bowed slab extruded in tower local (u, v) frame (for Sultan Residence curved elevator drums) */
  const putBowedDrum = (fr, su, uBack, uEdge, uApex, halfV, y0, y1, mat, fid) => {
    const pts = [];
    const nSeg = 8;
    pts.push(fr.P(su * uBack, -halfV));
    for (let i = 0; i <= nSeg; i++) {
      const t = (i / nSeg) * 2 - 1; // -1..+1
      const v = t * halfV;
      const bow = Math.cos(t * Math.PI * 0.5);
      const u = uEdge + (uApex - uEdge) * bow;
      pts.push(fr.P(su * u, v));
    }
    pts.push(fr.P(su * uBack, halfV));
    if (areaR(pts) < 0) pts.reverse();
    LMK.put(mat, ext([pts], y0, y1), fid);
  };

  /* 1A) THE SULTAN RESIDENCE TOWER 1 (w122160062) & TOWER 2 (w122152220) — 1:1 Edward Killingsworth Architecture */
  for (const [id, H, prefDrumDir] of [
    ['w122160062', 98.0, [1, -1]], // Tower 1 (South): Curved Drums face NE (+u) & SW (-u); Open Canyons face SE (+v) & NW (-v)
    ['w122152220', 98.0, [1,  1]], // Tower 2 (North): Rotated 90° -> Curved Drums face SE (+u) & NW (-u); Open Canyons face SW (+v) & NE (-v)
  ]) {
    addDet(id, ({ fid, ring }) => {
      const rf = rectFrameOf(ring, prefDrumDir);
      const A = rf.hL - 0.30; // ~21.0–21.7 m half-span along Drum axis (u)
      const B = rf.hW - 0.30; // ~21.6–21.9 m half-span along Canyon axis (v)
      const uIn = 4.15;       // half-width of deep open canyon slot along ±v (8.3 m clear open canyon!)
      const vIn = 5.35;       // half-width of central drum & sky-void bay along ±u (10.7 m wide bay!)

      /* Central Recessed Structural Elevator Core Spine (slender white ceramic spine deep inside the open canyon!) */
      LMK.put(matSulWhite, box(rf, 0, 0, -0.25, 9.6, H + 0.8, 13.8), fid);

      /* Four Full-Height Corner Residential Piers */
      for (const su of [-1, 1]) {
        for (const sv of [-1, 1]) {
          const uPier0 = uIn, uPier1 = A;
          const vPier0 = vIn, vPier1 = B;

          /* Ground lobby plinth, recessed bronze glazing & perimeter transfer girder (y: -0.25 -> 5.0 m) */
          LMK.put(matSulBronzeG, box(rf, su * (uPier0 + uPier1) * 0.5, sv * (vPier0 + vPier1) * 0.5, -0.20, (uPier1 - uPier0) - 1.5, 4.6, (vPier1 - vPier0) - 1.5), fid);
          LMK.put(matSulWhite,   box(rf, su * (uPier0 + uPier1) * 0.5, sv * (vPier0 + vPier1) * 0.5, 4.2, (uPier1 - uPier0), 1.0, (vPier1 - vPier0)), fid);
          for (const cu of [uPier0 + 0.55, (uPier0 + uPier1) * 0.5, uPier1 - 0.55]) {
            for (const cv of [vPier0 + 0.55, vPier1 - 0.55]) {
              LMK.put(matSulWhite, box(rf, su * cu, sv * cv, -0.25, 0.90, 4.65, 0.90), fid);
            }
          }

          /* Main White Precast Ceramic Wing with Authentic Lower-vs-Upper Window Rhythm (y: 5.0 -> H) */
          const mU0 = uPier0, mU1 = uPier1;
          const mV0 = vPier0 + 1.50, mV1 = vPier1 - 2.45;
          LMK.put(matSulWinWall, box(rf, su * (mU0 + mU1) * 0.5, sv * (mV0 + mV1) * 0.5, 5.0, mU1 - mU0, H - 5.0, mV1 - mV0), fid);

          /* Inner Sky-Void Framing Return + Full-Height Recessed Dark-Bronze Vertical Glass Slit (verified ext4_tiket.jpg!) */
          LMK.put(matSulWhite,   box(rf, su * (uPier0 + uPier1 - 1.40) * 0.5, sv * (vPier0 + 0.80), 5.0, (uPier1 - uPier0) - 1.40, H - 5.0, 1.60), fid);
          LMK.put(matSulBronzeG, box(rf, su * (uPier1 - 0.95), sv * (vPier0 + 0.80), 5.0, 0.90, H - 5.8, 1.46), fid);

          /* Outer Canyon-Facing Flank Cheek (y: 5.0 -> H) + Full-Height Recessed Dark Vertical Glass Reveal */
          const flU0 = uPier0, flU1 = uPier1 - 3.55;
          LMK.put(matSulWinWall, box(rf, su * (flU0 + flU1) * 0.5, sv * (vPier1 - 1.25), 5.0, flU1 - flU0, H - 5.0, 2.50), fid);
          LMK.put(matSulBronzeG, box(rf, su * (uPier1 - 2.95), sv * (vPier1 - 1.55), 5.0, 1.28, H - 5.8, 1.85), fid);

          /* Outer Corner Stepped Balcony Stack (recessed dark glass corner core + real 3D solid corner balconies with mid-tower setback!) */
          LMK.put(matSulBronzeG, box(rf, su * (uPier1 - 1.60), sv * (vPier1 - 1.60), 5.0, 1.95, H - 6.0, 1.95), fid);
          for (let yB = 5.4; yB <= H - 3.2; yB += 3.25) {
            const isUpper = yB > 46.5;
            const balS = isUpper ? 2.10 : 2.40;
            const offU = uPier1 - balS * 0.5 - (isUpper ? 0.22 : 0.0);
            const offV = vPier1 - balS * 0.5 - (isUpper ? 0.22 : 0.0);
            LMK.put(matSulWhite, box(rf, su * offU, sv * offV, yB, balS, 1.22, balS), fid);
          }

          /* Pier Rooftop Weathered Concrete Deck & Crisp Edge-Aligned White Perimeter Parapet (ZERO red hat!) */
          const rU0 = uPier0, rU1 = uPier1, rV0 = vPier0, rV1 = vPier1 - 0.30;
          const rLU = rU1 - rU0, rLV = rV1 - rV0, rCU = su * (rU0 + rU1) * 0.5, rCV = sv * (rV0 + rV1) * 0.5;
          const ptW = 1.05;
          LMK.put(matSulRoofConc, box(rf, rCU, rCV, H - 0.6, rLU - 1.6, 0.95, rLV - 1.6), fid);
          LMK.put(matSulWhite,    box(rf, su * (rU1 - ptW * 0.5), rCV, H - 0.4, ptW, 2.15, rLV), fid);
          LMK.put(matSulWhite,    box(rf, su * (rU0 + ptW * 0.5), rCV, H - 0.4, ptW, 2.15, rLV), fid);
          LMK.put(matSulWhite,    box(rf, rCU, sv * (rV1 - ptW * 0.5), H - 0.4, rLU, 2.15, ptW), fid);
          LMK.put(matSulWhite,    box(rf, rCU, sv * (rV0 + ptW * 0.5), H - 0.4, rLU, 2.15, ptW), fid);
        }

        /* Broad Low-Slope Terracotta Clay-Tile Ground Canopy tucked cleanly across the ±u Lower Sky-Void base (ref_res_west.jpg!) */
        {
          const uTop = su * (A - 8.2), uEave = su * (A + 0.55);
          const yTop = 6.35, yEave = 4.35, hv = vIn + 0.50;
          const a = rf.P3(uTop, -hv, yTop), b = rf.P3(uTop, hv, yTop);
          const c = rf.P3(uEave, hv, yEave), d = rf.P3(uEave, -hv, yEave);
          LMK.put(matSulRoof,  tris([a, b, c, a, c, d]), fid);
          LMK.put(matSulWhite, box(rf, su * (A - 4.0), 0, -0.20, 8.2, 4.40, hv * 2 - 0.3), fid);
          LMK.put(matSulWhite, box(rf, su * (A + 0.30), 0, 4.05, 0.55, 0.48, hv * 2 + 0.2), fid);
        }

        /* PROMINENT RECESSED SEMICIRCULAR STACKED OPEN-AIR ELEVATOR-LOBBY DRUM inside BOTH Lower & Upper Sky-Voids!
           Positioned prominently at u = A - 5.2 (~16.2 m) with dy = 1.58 m (> 1.50 m so LMK NEVER culls at ANY zoom! Verified ext4_tiket.jpg!) */
        {
          const [ex, ez] = rf.P(su * (A - 5.2), 0);
          /* Bright white curved elevator core wall behind the open-air balcony rings */
          LMK.put(matSulWhite,   box(rf, su * (A - 8.6), 0, 5.0, 2.8, H - 5.0, 7.6), fid);
          LMK.put(matSulBronzeG, cyl(ex, ez, 6.2, H - 8.5, 2.95, 2.95, 16), fid);
          /* Lower Sky-Void (y: 7.5 -> 31.5 m) stacked semicircular white concrete lobby decks */
          for (let yL = 7.8; yL <= 30.8; yL += 3.25) {
            LMK.put(matSulWhite, cyl(ex, ez, yL, 1.58, 3.85, 3.85, 16), fid);
          }
          /* Upper Sky-Void (y: 66.2 -> 78.6 m, authentic 4-story height!) stacked semicircular white concrete lobby decks */
          for (let yL = 66.6; yL <= 78.0; yL += 3.25) {
            LMK.put(matSulWhite, cyl(ex, ez, yL, 1.58, 3.85, 3.85, 16), fid);
          }
        }

        /* ICONIC MID-RISE BOWED CURVED RIBBED ELEVATOR DRUM (y: 32.2 -> 65.5 m, tucked crisp & proud-framed by flanking white piers — matches ref_res_east.jpg!) */
        {
          const hvDrum = vIn + 0.65;
          putBowedDrum(rf, su, A - 7.5, A - 1.10, A + 0.35, hvDrum, 32.0, 33.6, matSulWhite, fid);
          putBowedDrum(rf, su, A - 7.3, A - 1.65, A - 0.25, hvDrum - 0.15, 33.4, 65.3, matSulBronzeG, fid);
          for (let yR = 33.4; yR <= 64.2; yR += 3.25) {
            putBowedDrum(rf, su, A - 2.4, A - 0.95, A + 0.45, hvDrum, yR, yR + 1.58, matSulWhite, fid);
          }
          putBowedDrum(rf, su, A - 7.5, A - 1.30, A + 0.10, hvDrum - 0.25, 65.25, 66.0, matSulRoofConc, fid);
        }

        /* ICONIC TOP CROWN BOWED CURVED RIBBED BRIDGE (y: 79.4 -> 99.6 m, beefy 6-story crown matching ref_res_east & ref_res_west!) */
        {
          const hvDrum = vIn + 0.65;
          putBowedDrum(rf, su, A - 7.5, A - 1.10, A + 0.35, hvDrum, 79.2, 80.85, matSulWhite, fid);
          putBowedDrum(rf, su, A - 7.3, A - 1.65, A - 0.25, hvDrum - 0.15, 80.7, 98.2, matSulBronzeG, fid);
          for (let yR = 80.8; yR <= 96.4; yR += 3.25) {
            putBowedDrum(rf, su, A - 2.4, A - 0.95, A + 0.45, hvDrum, yR, yR + 1.58, matSulWhite, fid);
          }
          putBowedDrum(rf, su, A - 7.5, A - 1.05, A + 0.40, hvDrum, 97.6, 99.6, matSulWhite, fid);
          putBowedDrum(rf, su, A - 7.2, A - 1.85, A - 0.55, hvDrum - 0.85, 98.4, 99.75, matSulRoofConc, fid);
        }
      }

      /* Broad Low-Slope Terracotta Clay-Tile Canopies filling the bottom of BOTH ±v Open Canyons (verified ref_res_west.jpg!) */
      for (const sv of [-1, 1]) {
        const vTop = sv * 6.8, vEave = sv * (B - 0.2), hu = uIn + 0.45;
        const a = rf.P3(-hu, vTop, 6.25), b = rf.P3(hu, vTop, 6.25);
        const c = rf.P3(hu, vEave, 4.35), d = rf.P3(-hu, vEave, 4.35);
        LMK.put(matSulRoof,  tris([a, b, c, a, c, d]), fid);
        LMK.put(matSulWhite, box(rf, 0, sv * (6.8 + B - 0.4) * 0.5, -0.20, hu * 2 - 0.3, 4.38, (B - 7.2)), fid);
      }

      /* Asymmetric Realistic Edge-Aligned Rooftop Mechanical & Elevator Machine Room Penthouse (0.00° aligned to rf!) */
      LMK.put(matSulRoofConc, box(rf, 0, 0, H - 0.2, 11.4, 1.0, 14.8), fid);
      LMK.put(matSulWhite,    box(rf, -1.2, 0.8, H + 0.7, 9.6, 6.2, 12.8), fid);
      LMK.put(matDark,        box(rf, -1.2, 0.8, H + 4.3, 9.78, 1.30, 11.6), fid);
      LMK.put(matDark,        box(rf, -1.2, 0.8, H + 4.3, 8.4, 1.30, 12.98), fid);
      LMK.put(matSulWhite,    box(rf, -1.2, 0.8, H + 6.9, 9.8, 0.55, 13.0), fid);
      LMK.put(matSulRoofConc, box(rf, -1.2, 0.8, H + 6.95, 8.4, 0.58, 11.6), fid);
      /* Asymmetric secondary stair headhouse & compact rooftop chiller decks (matching ref_res_west.jpg!) */
      LMK.put(matSulWhite,    box(rf, 6.2, -2.5, H + 0.7, 5.2, 3.6, 7.2), fid);
      LMK.put(matSulRoofConc, box(rf, 6.2, -2.5, H + 4.25, 4.4, 0.22, 6.4), fid);
      LMK.put(matSilver,      box(rf, -6.4, -4.2, H + 0.8, 3.2, 2.2, 4.4), fid);
      const [mx1, mz1] = rf.P(-3.0, -3.5), [mx2, mz2] = rf.P(2.4, 5.2);
      LMK.put(spireM, cyl(mx1, mz1, H + 7.2, 7.2, 0.14, 0.04, 6), fid);
      LMK.put(spireM, cyl(mx2, mz2, H + 7.2, 5.4, 0.12, 0.04, 6), fid);
    });
  }

  /* 1B) THE SULTAN RESIDENCE COURTYARD PODIUM, 28m LAP SWIMMING POOL, WEST DRIVEWAY & JOGLO GAZEBO (r9131415)
         1:1 verified ref_res_east.jpg & ref_res_west.jpg:
         - East half: sleek low garden pool deck (y = 2.6 m, NO high V-parapet walls blocking the pool!)
         - Center: gleaming 28 m turquoise lap pool, lounge umbrellas, glass fitness hall & terracotta Joglo gazebo
         - West half: open ground-level circular drop-off driveway & landscaped white-curbed U-island (NO dark tunnel bridge!) */
  addDet('r9131415', ({ fid }) => {
    const px = -2035.0, pz = 3991.5, fp = frame(px, pz, 0);
    /* East Elevated Pool Garden Terrace Deck (y: -0.20 -> 2.65 m — sleek, low, unobstructed!) */
    LMK.put(matSulWhite,   box(fp, 1.5, 1.0, -0.20, 21.5, 2.85, 58.0), fid);
    LMK.put(stoneLM,       box(fp, 0.0, 0.0,  2.55, 16.5, 0.22, 35.0), fid); // sun-deck travertine surround
    LMK.put(matPoolLag,    box(fp, 0.0, 0.0,  2.66, 9.2,  0.16, 26.8), fid); // crystal turquoise mosaic lap pool
    LMK.put(matSulWhite,   box(fp, 0.0, -9.4, 2.72, 8.8,  0.12, 4.4),  fid); // shallow sun-shelf ledge
    /* Low crisp architectural coping & lush east garden planter strip overlooking tennis courts */
    LMK.put(matSulWhite,   box(fp, 11.8, 1.0, 2.65, 0.70, 0.55, 58.0), fid);
    LMK.put(matTurfGrn,    box(fp, 9.5,  1.0, 2.65, 3.4,  0.32, 54.0), fid);
    /* Poolside white lounge umbrellas along east deck (verified ext4_tiket.jpg!) */
    for (let dz = -10.0; dz <= 10.0; dz += 5.0) {
      LMK.put(woodLM,      box(fp, 5.6, dz, 2.78, 1.6, 0.32, 0.80), fid);
      LMK.put(matSulWhite, cyl(px + 5.6, pz + dz, 4.55, 0.52, 1.25, 0.08, 8), fid);
      LMK.put(matDark,     cyl(px + 5.6, pz + dz, 2.78, 1.80, 0.06, 0.05, 6), fid);
    }
    /* Sleek low Glass Poolside Fitness Cabana at north end of pool (proportioned to ext4_tiket.jpg & ref_res_east.jpg!) */
    LMK.put(matSulBronzeG, box(fp, 0.0, -17.5, 2.65, 9.2, 2.5, 5.2), fid);
    LMK.put(matSulWhite,   box(fp, 0.0, -17.5, 5.10, 9.8, 0.42, 5.8), fid);
    /* Iconic Square Javanese Terracotta Joglo/Limasan Poolside Gazebo at SE podium corner next to Tower 1 (verified ref_res_east.jpg!) */
    const gzFr = frame(-2031.2, 4017.2, 0.02);
    LMK.put(matSulWhite,   box(gzFr, 0, 0, 2.65, 8.4, 3.0, 8.4), fid);
    LMK.put(matSulRoof,    hip(gzFr, -4.8, 4.8, -4.8, 4.8, 5.65, 9.0), fid);

    /* West Ground-Level Arrival Driveway Roundabout & White-Curbed U-Island (verified ref_res_west.jpg!) */
    const dwFr = frame(-2052.5, 3994.0, 0.0);
    LMK.put(matAndesite,   box(dwFr, 0, 0, 0.04, 22.0, 0.12, 34.0), fid);
    LMK.put(matSulWhite,   box(dwFr, -2.5, 0, 0.16, 10.5, 0.45, 13.5), fid);
    LMK.put(matTurfGrn,    box(dwFr, -2.5, 0, 0.55, 9.2,  0.22, 12.2), fid);
  });

  /* 1C) THE SULTAN HOTEL — LAGOON TOWER (w122152165, 16 floors, H = 64 m)
         1:1 verified: warm cream-white concrete waffle exoskeleton, bold protruding rooftop pergola beams,
         green/yellow H helipad on NW wing, elbow mechanical penthouse, & sweeping West arrival ramp + emerald porte-cochère! */
  addDet('w122152165', ({ fid, ring }) => {
    const H = 64.0;
    const rf = rectFrameOf(ring, [1, -1]); // domAngle = -44.45°, center = (-2062.34, 3829.58)

    /* Ground lobby & podium colonnade (y: -0.15 -> 6.4 m) */
    LMK.put(matSulBronzeG,  ext([safeInset(ring, 1.45)], -0.15, 6.4), fid);
    LMK.put(matSulLagCream, ext([safeInset(ring, 0.10)], 5.6, 6.8), fid);
    /* Recessed warm-bronze glass curtain core (y: 6.4 -> H - 1.0) */
    LMK.put(matSulBronzeG,  ext([safeInset(ring, 1.40)], 6.4, H - 1.0), fid);
    /* 16 Warm-Cream Projecting Horizontal Concrete Balcony Ledges (Edward Killingsworth waffle grid — verified ext2_hhwt.jpg!) */
    for (let y = 9.8; y <= H - 2.2; y += 3.55) {
      LMK.put(matSulLagCream, ext([safeInset(ring, 0.14)], y, y + 0.90), fid);
    }
    /* Deep Projecting Vertical Warm-Cream Structural Waffle Fins along all long outer & courtyard facades */
    for (const e of edges(ring, 10.0)) {
      const nBays = Math.max(3, Math.round(e.l / 3.45));
      for (let i = 0; i <= nBays; i++) {
        const s = 0.6 + (e.l - 1.2) * (i / nBays);
        LMK.put(matSulLagCream, box(e.fr, s, -0.58, 0.0, 0.58, H + 0.6, 1.52), fid);
      }
    }
    /* Crisp White Perimeter Roof Parapet & Weathered Concrete Roof Deck (ZERO red hat!) */
    const ry = putCleanRoof(ring, H, matSulWhite, matSulRoofConc, fid, 1.45, 1.35, 0.0);

    /* SIGNATURE WHITE CONCRETE ROOFTOP PERGOLA / TRELLIS GRID with BOLD PROTRUDING BEAM TAILS (+1.15 m) & CLEAN OPEN CUTOUT AROUND THE NW HELIPAD! */
    const pY = H + 1.35;
    /* Outer NW wing longitudinal perimeter beams (continuous) */
    for (const du of [14.8, 34.3]) {
      LMK.put(matSulWhite, box(rf, du, -7.0, pY, 0.58, 0.66, 53.4), fid);
    }
    /* Interior NW wing longitudinal beams STOP cleanly outside the helipad square (dv: -26.5..-10.5 -> ZERO beams crossing helipad!) */
    for (const du of [21.3, 27.8]) {
      LMK.put(matSulWhite, box(rf, du, -30.1, pY, 0.58, 0.66, 7.2), fid);   // North of helipad (-33.7 .. -26.5)
      LMK.put(matSulWhite, box(rf, du,   4.6, pY, 0.58, 0.66, 30.2), fid);  // South of helipad (-10.5 .. +19.7)
    }
    for (const dv of [-33.0, -29.5, -26.5, -10.5, -5.0, 0.5, 6.0, 11.5, 17.5]) {
      LMK.put(matSulWhite, box(rf, 24.55, dv, pY + 0.10, 23.4, 0.58, 0.58), fid);
    }
    for (const dv of [11.4, 17.8, 24.2, 33.1]) {
      LMK.put(matSulWhite, box(rf, -5.7, dv, pY, 59.0, 0.66, 0.58), fid);
    }
    for (let du = -34.2; du <= 15.5; du += 5.5) {
      LMK.put(matSulWhite, box(rf, du, 22.25, pY + 0.10, 0.58, 0.58, 25.4), fid);
    }

    /* AUTHENTIC GREEN/YELLOW 'H' HELIPAD ON NW WING ROOF (100% open cutout, ZERO crossing bars!) */
    putHelipad(rf, 24.55, -18.5, ry + 0.04, 14.8, fid, matSulHeliGrn, w1Champ);

    /* Distinct White Elevator / Mechanical Penthouse cleanly tucked inside the inner L-elbow (taller & crisp, matching ref_lagoon.jpg!) */
    LMK.put(matSulWhite,    box(rf, 23.8, 15.0, ry, 10.8, 6.2, 8.6), fid);
    LMK.put(matSulRoofConc, box(rf, 23.8, 15.0, ry + 6.18, 9.6, 0.22, 7.4), fid);

    /* SWEEPING WEST ARRIVAL DRIVEWAY RAMP + EMERALD-GREEN HIPPED PORTE-COCHÈRE (1:1 verified ref_lagoon.jpg & ext2_hhwt.jpg!) */
    const pcFr = frame(-2062.0, 3826.5, 0.0);
    /* Wide paved approach ramp + flanked white retaining parapets + landscaped forecourt */
    LMK.put(matAndesite,    box(pcFr, -8.5, 0, 0.06, 42.0, 0.22, 13.5), fid);
    LMK.put(matSulWhite,    box(pcFr, -8.5, -7.0, 0.04, 42.0, 0.72, 0.75), fid);
    LMK.put(matSulWhite,    box(pcFr, -8.5,  7.0, 0.04, 42.0, 0.72, 0.75), fid);
    LMK.put(matTurfGrn,     box(pcFr, -14.0, -11.5, 0.04, 24.0, 0.14, 8.0), fid);
    LMK.put(matTurfGrn,     box(pcFr, -14.0,  11.5, 0.04, 24.0, 0.14, 8.0), fid);
    /* Porte-cochère beam canopy + emerald hipped roof + official Sultan fascia */
    LMK.put(matSulLagCream, box(pcFr, 4.5, 0, 5.2, 24.0, 1.05, 11.2), fid);
    for (const cxP of [-6.0, 2.0, 10.0]) {
      for (const czP of [-4.6, 4.6]) LMK.put(matSulLagCream, box(pcFr, cxP, czP, -0.15, 0.85, 5.4, 0.85), fid);
    }
    LMK.put(matSulTealRoof, hip(pcFr, 7.5, 16.5, -5.0, 5.0, 6.2, 8.8), fid);
    mountLogoOnFrame(ctx, pcFr, -7.8, 0, 5.75, 5.6, 1.4, -Math.PI * 0.5, logoSultan, {
      backing: { mat: matDark, depth: 0.25, fid }, label: 'The Sultan Lagoon Entrance',
    });
  });

  /* 1D) THE SULTAN HOTEL — GARDEN TOWER (w228319224, 17F, H = 68 m) & MAIN TOWER (w122159962, 17F, H = 66.5 m)
         1:1 verified ref_lagoon.jpg & crop_ext1_hotel.jpg: crisp bright white vertical-finned modernist slabs,
         Garden penthouse/pool + centered green H helipad, Main 4 cylindrical cooling towers & proud rooftop Sultan Crown Logo! */
  for (const [id, H, isMain] of [['w228319224', 68.0, false], ['w122159962', 66.5, true]]) {
    addDet(id, ({ fid, cx, cz, ring }) => {
      const rf = rectFrameOf(ring, [1, 0]); // East-West aligned (0.00°!)
      LMK.put(matSulBronzeG, ext([safeInset(ring, 1.30)], -0.15, H - 1.2), fid);
      LMK.put(matSulWhite,   ext([safeInset(ring, 0.12)], 5.4, 6.8), fid);
      for (let y = 10.2; y <= H - 2.4; y += 3.65) {
        LMK.put(matSulWhite, ext([safeInset(ring, 0.62)], y, y + 0.72), fid);
      }
      for (const e of edges(ring, 14.0)) {
        const nFins = Math.max(4, Math.round(e.l / 3.35));
        for (let i = 0; i <= nFins; i++) {
          const s = 0.5 + (e.l - 1.0) * (i / nFins);
          LMK.put(matSulWhite, box(e.fr, s, -0.52, 0.0, 0.68, H + 0.5, 1.35), fid);
        }
      }
      const ry = putCleanRoof(ring, H, matSulWhite, matSulRoofConc, fid, 1.50, 1.35, 0.0);

      if (!isMain) {
        /* GARDEN TOWER (L = 54 m, W = 22 m): 17th-floor Penthouse Pavilion + Pool + Clear Centered Green H Helipad! */
        LMK.put(matSulWhite,    box(rf, -14.5, -1.5, ry, 16.5, 3.6, 11.5), fid);
        LMK.put(matSulBronzeG,  box(rf, -14.5,  4.2, ry + 0.4, 13.5, 2.5, 0.6), fid);
        LMK.put(matSulRoofConc, box(rf, -14.5, -1.5, ry + 3.55, 15.0, 0.20, 10.0), fid);
        LMK.put(matPoolLag,     box(rf, -2.5,   3.5, ry + 0.08, 7.2, 0.25, 4.4), fid);
        /* Clear Teal-Blue & White H Helipad unobstructed on east-center deck (verified ref_lagoon.jpg!) */
        putHelipad(rf, 12.0, 2.5, ry + 0.04, 12.2, fid, matSulHeliBlu, matSulWhite);
      } else {
        /* MAIN TOWER (L = 70 m, W = 18 m): Open mechanical roof with 4 Iconic White Cylindrical Cooling Towers (NO pergola cross-grid!) */
        LMK.put(matSulWhite,    box(rf, -19.5, 0.5, ry, 17.0, 3.2, 10.2), fid);
        LMK.put(matSulRoofConc, box(rf, -19.5, 0.5, ry + 3.18, 15.4, 0.20, 8.8), fid);
        for (const du of [4.5, 12.0, 19.5, 27.0]) {
          const [tx, tz] = rf.P(du, -0.4);
          LMK.put(matSulWhite, cyl(tx, tz, ry, 3.4, 2.65, 2.30, 16), fid);
          LMK.put(matDark,     cyl(tx, tz, ry + 3.35, 0.22, 1.80, 1.80, 14), fid);
        }
        /* Compact rooftop chiller boxes & perimeter mechanical screen rail */
        LMK.put(matSilver, box(rf, -5.5, 0.0, ry, 6.2, 2.2, 6.8), fid);
        /* Official Gold Sultan Crown Logo mounted PROUD on top of crown parapet (ABOVE vertical fins — 100% unobstructed!) */
        mountLogoFlushOnRing(ctx, ring, cx, cz, 0, 1, H + 2.0, 16, 3.6, logoSultan, {
          off: 0.65, backing: { mat: matDark, depth: 0.42, fid, rooftop: { roofY: H + 1.1, postMat: matDark, fid } }, label: 'The Sultan Main Tower S',
        });
        mountLogoFlushOnRing(ctx, ring, cx, cz, 0, -1, H + 2.0, 16, 3.6, logoSultan, {
          off: 0.65, backing: { mat: matDark, depth: 0.42, fid, rooftop: { roofY: H + 1.1, postMat: matDark, fid } }, label: 'The Sultan Main Tower N',
        });
      }
    });
  }

  /* 1E) GOLDEN BALLROOM & MAIN LOBBY COMPLEX (w495584302 — TRUE emerald-green flat podium + grand terracotta Ballroom hipped roof!) */
  addDet('w495584302', ({ fid, ring }) => {
    const H = 9.2;
    LMK.put(matSulLagCream, ext([safeInset(ring, 0.15)], -0.15, 2.2), fid);
    LMK.put(matSulBronzeG,  ext([safeInset(ring, 0.90)], 2.2, H - 1.5), fid);
    /* Crisp colonnade pilasters along outer ballroom podium edges */
    for (const e of edges(ring, 12.0)) {
      const nP = Math.max(2, Math.floor(e.l / 6.0));
      for (let i = 1; i < nP; i++) {
        LMK.put(matSulWhite, box(e.fr, e.l * (i / nP), -0.45, 0.0, 0.72, H - 0.5, 0.90), fid);
      }
    }
    /* FIX: NO blank cream slab above H-0.55! Now the authentic emerald-green flat podium roof shines clearly 1:1 with overlay_z18.png! */
    putCleanRoof(ring, H, matSulWhite, matSulTealRoof, fid, 0.95, 1.15, 0.0);
    /* Grand Rectangular Golden Ballroom Hall & Terracotta Hip Roof (-1935, 3762, 34 m x 60 m — 1:1 satellite!) */
    const gbFr = frame(-1935.0, 3762.0, 0.0);
    LMK.put(matSulLagCream, box(gbFr, 0, 0, H - 0.6, 33.5, 5.7, 58.0), fid);
    LMK.put(matSulBronzeG,  box(gbFr, 0, 0, H + 0.6, 33.8, 3.0, 52.0), fid); // ballroom clerestory windows
    LMK.put(matSulWhite,    box(gbFr, 0, 0, H + 4.4, 34.4, 0.75, 59.0), fid); // crisp white eave cornice
    LMK.put(matSulRoof,     hip(gbFr, -18.0, 18.0, -30.4, 30.4, H + 5.1, H + 11.4), fid);
    /* Secondary Javanese terracotta hipped lobby pavilions on East & South-West edges (1:1 satellite!) */
    const e1Fr = frame(-1908.0, 3754.0, 0.0);
    LMK.put(matSulLagCream, box(e1Fr, 0, 0, H - 0.5, 14.5, 1.6, 36.5), fid);
    LMK.put(matSulRoof,     hip(e1Fr, -8.0, 8.0, -19.8, 19.8, H + 1.0, H + 5.0), fid);
    const swFr = frame(-1963.5, 3798.0, 0.0);
    LMK.put(matSulLagCream, box(swFr, 0, 0, H - 0.5, 15.5, 1.6, 19.5), fid);
    LMK.put(matSulRoof,     hip(swFr, -8.6, 8.6, -10.8, 10.8, H + 1.0, H + 4.8), fid);
  });

  /* 1F) KUDUS HALL & SOUTH GARDEN BANQUET WING (w228319223 — long North-South terracotta hipped roof beside Hotel Lagoon Pool!) */
  addDet('w228319223', ({ fid, ring }) => {
    const H = 9.2;
    LMK.put(matSulLagCream, ext([safeInset(ring, 0.15)], -0.15, 2.2), fid);
    LMK.put(matSulBronzeG,  ext([safeInset(ring, 0.85)], 2.2, H - 1.4), fid);
    putCleanRoof(ring, H, matSulLagCream, matSulRoofConc, fid, 0.55, 0.90, 0.0);
    const khFr = frame(-1927.0, 3867.5, Math.PI * 0.5);
    LMK.put(matSulWhite, box(khFr, 0, 0, H - 0.1, 57.2, 0.55, 23.6), fid);
    LMK.put(matSulRoof,  hip(khFr, -29.2, 29.2, -12.6, 12.6, H + 0.4, H + 5.5), fid);
  });

  /* 1G) LAGOON BALLROOM & NW WING (w493629180 — dark-slate flat podium + colonnade + crisp NW terracotta Limasan hall roof!) */
  addDet('w493629180', ({ fid, ring }) => {
    const H = 9.0;
    LMK.put(matSulLagCream, ext([safeInset(ring, 0.15)], -0.15, 2.2), fid);
    LMK.put(matSulBronzeG,  ext([safeInset(ring, 0.85)], 2.2, H - 1.3), fid);
    for (const e of edges(ring, 12.0)) {
      const nP = Math.max(2, Math.floor(e.l / 5.5));
      for (let i = 1; i < nP; i++) LMK.put(matSulWhite, box(e.fr, e.l * (i / nP), -0.45, 0.0, 0.65, H - 0.5, 0.85), fid);
    }
    putCleanRoof(ring, H, matSulLagCream, matRoofDk, fid, 0.70, 1.05, 0.0);
    const lbFr = frame(-2065.2, 3751.0, 0.0);
    LMK.put(matSulWhite, box(lbFr, 0, 0, H - 0.1, 27.2, 0.55, 36.2), fid);
    LMK.put(matSulRoof,  hip(lbFr, -14.2, 14.2, -18.8, 18.8, H + 0.4, H + 5.0), fid);
  });

  /* 1H) LAGOON GARDEN FUNCTION HALL (w656485956 — real OSM emerald-teal low pavilion beside koi pond!) */
  addDet('w656485956', ({ fid, ring }) => {
    const H = 5.6;
    LMK.put(matSulWhite,   ext([safeInset(ring, 0.15)], -0.15, 1.5), fid);
    LMK.put(matSulBronzeG, ext([safeInset(ring, 0.75)], 1.5, H - 0.8), fid);
    putCleanRoof(ring, H, matSulWhite, matSulTealRoof, fid, 0.42, 0.80, 0.0);
  });

  /* 1I) NORTH PAVILION (w656485955 — dark charcoal flat mechanical roof with crisp white fascia matching ref_lagoon.jpg!) & NORTH ENTRANCE PAVILION (w495584296) */
  addDet('w656485955', ({ fid, ring }) => {
    const H = 9.6;
    LMK.put(matSulWhite,   ext([safeInset(ring, 0.15)], -0.15, 2.0), fid);
    LMK.put(matSulBronzeG, ext([safeInset(ring, 0.85)], 2.0, H - 1.2), fid);
    for (const e of edges(ring, 14.0)) {
      const nP = Math.max(3, Math.floor(e.l / 5.5));
      for (let i = 1; i < nP; i++) LMK.put(matSulWhite, box(e.fr, e.l * (i / nP), -0.45, 0.0, 0.65, H - 0.4, 0.85), fid);
    }
    putCleanRoof(ring, H, matSulWhite, matRoofDk, fid, 0.75, 1.10, 0.0);
  });
  addDet('w495584296', ({ fid, ring }) => {
    const H = 6.4;
    LMK.put(matSulWhite,   ext([safeInset(ring, 0.15)], -0.15, 1.8), fid);
    LMK.put(matSulBronzeG, ext([safeInset(ring, 0.80)], 1.8, H - 1.1), fid);
    putCleanRoof(ring, H, matSulWhite, matSulRoofConc, fid, 0.70, 1.00, 0.0);
  });

  /* 1J) RESIDENCE NORTH GATE ANNEX (w656485958 — discreet low pavilion tucked at NE foot of Tower 2) */
  addDet('w656485958', ({ fid, ring, o }) => {
    const H = 4.6;
    LMK.put(matSulWhite,   ext([safeInset(ring, 0.25)], -0.15, 1.6), fid);
    LMK.put(matSulBronzeG, ext([safeInset(ring, 0.80)], 1.6, H - 0.8), fid);
    LMK.put(matSulRoof,    polyLimasan(safeInset(ring, 0.25), H - 0.75, 2.0, 0.20, Math.min(4.2, Math.min(o.L, o.W) * 0.22), 3), fid);
  });

  /* 1K) SOUTH EXECUTIVE CLUB PODIUM (w495574381) & SCULPTURAL TRIANGULAR ROOF PAVILION (w849281960, 1975!) */
  addDet('w495574381', ({ fid, ring }) => {
    const H = 5.4;
    LMK.put(matSulWhite,   ext([safeInset(ring, 0.15)], -0.15, 1.6), fid);
    LMK.put(matSulBronzeG, ext([safeInset(ring, 0.75)], 1.6, H - 0.9), fid);
    putCleanRoof(ring, H, matSulWhite, matRoofDk, fid, 0.65, 0.95, 0.0);
  });
  addDet('w849281960', ({ fid, ring }) => {
    /* Iconic 45°-rotated Hilton Executive Club Pavilion (dark slate folded sculptural pyramidal roof — verified ext1_trip.jpg bottom-left!) */
    const H = 6.2;
    const rf = rectFrameOf(ring, [1, 1]);
    LMK.put(matSulWhite,   ext([safeInset(ring, 0.25)], -0.15, 1.8), fid);
    LMK.put(matSulBronzeG, ext([safeInset(ring, 1.15)], 1.8, H - 0.6), fid);
    LMK.put(matSulWhite,   ext([safeInset(ring, 0.10)], H - 0.6, H + 0.25), fid);
    LMK.put(matSulSlateRf, hip(rf, -rf.hL - 0.4, rf.hL + 0.4, -rf.hW - 0.4, rf.hW + 0.4, H + 0.2, H + 5.6), fid);
  });

  /* GBK FOOD COURT & EAST PLAZA PAVILION (w1564878580 — crisp modern timber-glass-silver pavilion beside Parkir Timur!) */
  addDet('w1564878580', ({ fid, ring }) => {
    const H = 10.2;
    LMK.put(matPoldaWht,   ext([safeInset(ring, 0.15)], -0.15, 2.2), fid);
    LMK.put(matSulBronzeG, ext([safeInset(ring, 0.85)], 2.2, H - 1.4), fid);
    LMK.put(woodLM,        ext([safeInset(ring, 0.35)], H - 1.6, H - 0.7), fid);
    putCleanRoof(ring, H, matSilver, matRoofDk, fid, 0.85, 1.15, 0.0);
  });

  /* 1L) THE SULTAN HOTEL LAGOON SWIMMING POOL, KOI POND & RESORT COURT ENHANCEMENTS
         NOTE: All 7 real tennis courts (w458621999..w458622004, w656485959) are ALREADY native OSM fenced pitch polygons!
         ZERO duplicate overlapping courts — we add ONLY the missing Hotel Lagoon Pool & Koi Pond cleanly clear of all OSM courts! */
  {
    const fidLag = addFeat('m', { id: 'sultan_lagoon_resort', n: 'Kolam Laguna & Kolam Koi The Sultan Hotel', t: 'hotel', h: 2 }, [-1978, 3878], 14);
    /* Hotel Main Lagoon Swimming Pool (-1978, 3878 — directly west of Kudus Hall & south of Garden Tower!) */
    const fPool = frame(-1978, 3878, -0.35);
    LMK.put(stoneLM,       box(fPool, 0, 0, 0.02, 29.0, 0.20, 15.5), fidLag);
    LMK.put(matPoolLag,    box(fPool, 0, 0, 0.18, 24.0, 0.12, 11.2), fidLag);
    LMK.put(woodLM,        box(fPool, 0, 0, 0.28, 3.6, 0.16, 12.0), fidLag); // tropical wooden footbridge across pool
    /* Lagoon Koi Pond & Garden Deck (-2036, 3882 — between Lagoon Tower & Residence Tower 2!) */
    const fKoi = frame(-2036, 3882, 0.0);
    LMK.put(stoneLM,       box(fKoi, 0, 0, 0.02, 26.0, 0.16, 20.0), fidLag);
    LMK.put(matSulKoiPond, box(fKoi, 0, 0, 0.14, 22.0, 0.10, 16.5), fidLag);
  }

  /* PLAZA PARKIR TIMUR SENAYAN NORTH & SOUTH SOLAR PAVILIONS (w754964547, w754964548 — centered accurately on OBB midpoint (uMid, vMid)!) */
  for (const id of ['w754964547', 'w754964548']) {
    addDet(id, ({ fid, ring, f, o }) => {
      const H = 11.8;
      LMK.put(matPoldaWht, ext([safeInset(ring, 0.15)], -0.15, 2.4), fid);
      LMK.put(matDark,     ext([safeInset(ring, 1.10)], 2.4, H - 1.4), fid);
      for (let y = 5.4; y <= H - 2.0; y += 3.0) LMK.put(matSilver, ext([safeInset(ring, 0.35)], y, y + 0.55), fid);
      const ry = putCleanRoof(ring, H, matSilver, matRoofDk, fid, 0.85, 1.35, 0.0);
      /* Deretan panel surya biru-gelap tepat terpusat di (uMid, vMid) OBB atap (ZERO off-center overhang!) */
      const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
      const spanU = Math.max(30, o.L - 12), spanV = Math.max(18, o.W - 10);
      const nCols = Math.max(4, Math.floor(spanU / 11.2)), stepU = spanU / nCols;
      const bankW = (spanV - 4.0) * 0.44;
      for (let c = 0; c < nCols; c++) {
        const du = uM - spanU * 0.5 + (c + 0.5) * stepU;
        for (const sd of [-1, 1]) {
          const dv = vM + sd * (bankW * 0.5 + 1.4);
          LMK.put(matSilver,  box(f, du, dv, ry, stepU - 2.0, 0.28, bankW), fid);
          LMK.put(matSolarPv, box(f, du, dv, ry + 0.28, stepU - 2.4, 0.22, bankW - 0.5), fid);
        }
      }
      /* Jalan inspeksi perak tengah antar baris panel surya */
      LMK.put(matSilver, box(f, uM, vM, ry, spanU, 0.14, 1.8), fid);
    });
  }

  /* =========================================================================
     2) SW QUADRANT: POLDA METRO JAYA (1:1 PHOTO & SATELLITE VERIFIED!)
        - Gedung Promoter (w122159976, 72 m — polda_promoter_1.jpg!):
          Dark polished black-granite 2-story angular podium, cable-stayed glass canopy,
          yellow GEDUNG PROMOTER parapet + red foreground monument sign, warm travertine
          23F tower with modular punched dark square windows + dark vertical glass center shaft!
        - Markas Komando & Ditreskrimsus (r9119538 — TRUE COURTYARD HOLE `r.r[1]`!):
          Hollow quadrangle preserving its massive 138x101m open central courtyard plaza!
        - Gedung Utama (w28715334 — polda_wm_3.jpg!): dark charcoal-granite monolith
          with glowing KEPOLISIAN DAERAH METROPOLITAN JAKARTA RAYA header + twin illuminated
          Candi Bentar entrance gate monoliths facing Jl. Jend. Sudirman!
     ========================================================================= */
  {
    /* Nyquist-AA Travertine Modular Punched-Window Shader shared for Gedung Promoter & ARTOTEL Suites! */
    const mkPunchedStoneMat = (hexCol, _key, bayW, flH, yStart, yStop) => {
      const m = new THREE.MeshStandardMaterial({ color: hexCol, roughness: 0.44, metalness: 0.05 });
      m.userData.hasArchPBR = true;
      m.userData.uni = { uPsP: { value: new THREE.Vector4(bayW, flH, yStart, yStop) } };
      m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -2.0;
      patch(m, 'punchedStone_shared', sh => {
        hoverable(sh);
        sh.vertexShader = rep(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vPsWN;');
        sh.vertexShader = rep(sh.vertexShader, '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          { vec3 _pN = mat3(modelMatrix) * objectNormal;
            vPsWN = dot(_pN, _pN) > 1e-8 ? normalize(_pN) : vec3(0.0, 1.0, 0.0); }`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nuniform vec4 uPsP;\nvarying vec3 vPsWN;');
        sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
          vec3 _pWN = dot(vPsWN, vPsWN) > 1e-8 ? normalize(vPsWN) : vec3(0.0, 1.0, 0.0);
          float _pWall = 1.0 - smoothstep(0.28, 0.55, abs(_pWN.y));
          vec2 _pTn = vec2(-_pWN.z, _pWN.x); float _pTl = length(_pTn);
          _pTn = _pTl > 1e-4 ? _pTn / _pTl : vec2(1.0, 0.0);
          float _pU = dot(vWPos.xz, _pTn);
          float _pY = vWPos.y - uPsP.z;
          float _pCU = _pU / uPsP.x, _pCY = _pY / uPsP.y;
          float _pFu = fract(_pCU), _pFy = fract(_pCY);
          float _pFwu = max(fwidth(_pCU), 0.008), _pFwy = max(fwidth(_pCY), 0.008);
          float _pFade = 1.0 - smoothstep(0.32, 0.85, max(_pFwu, _pFwy));
          float _pZone = step(0.0, _pY) * step(vWPos.y, uPsP.w) * _pWall;
          float _pInU = smoothstep(0.22 - _pFwu, 0.22 + _pFwu, _pFu) * (1.0 - smoothstep(0.78 - _pFwu, 0.78 + _pFwu, _pFu));
          float _pInY = smoothstep(0.24 - _pFwy, 0.24 + _pFwy, _pFy) * (1.0 - smoothstep(0.74 - _pFwy, 0.74 + _pFwy, _pFy));
          float _pWin = _pInU * _pInY * _pZone * _pFade;
          vec4 _pP = texture2D(uWallPBR, vec2(_pU, vWPos.y) * 0.26);
          float _pWet = wetAt(vWPos.xz);
          float _pSeed = hash12(vec2(floor(_pCU), floor(_pCY) + floor(abs(_pWN.x) * 3.0) * 17.0));
          vec3 _pStone = diffuseColor.rgb * (0.94 + 0.08 * _pP.b) * (1.0 - 0.16 * _pWet);
          vec3 _pGlass = mix(vec3(0.06, 0.08, 0.11), vec3(0.15, 0.19, 0.24), 0.35 + 0.65 * _pFy);
          diffuseColor.rgb = mix(_pStone, _pGlass, _pWin);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(mix(0.46, 0.24, _pWet * 0.7), 0.08, _pWin);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float _pLit = step(0.46, _pSeed) * (0.45 + 0.55 * hash12(vec2(floor(_pCU) + 5.3, floor(_pCY) * 1.9)));
            vec3 _pWarm = mix(vec3(1.12, 0.86, 0.48), vec3(0.92, 0.90, 0.78), fract(_pSeed * 6.7));
            totalEmissiveRadiance += _pWarm * _pWin * _pLit * uNight * 1.25;
            totalEmissiveRadiance += uNight * 0.75 * (1.0 - _pWin) * floodLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vWPos, diffuseColor.rgb); }`);
      });
      return m;
    };

    const matPoldaBlackGr  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x24282f, roughness: 0.32, metalness: 0.26 }), 'pldBlkG', { scale: 0.30, wetK: 0.14, floodK: 0.78 });
    const matPoldaTravGrid = mkPunchedStoneMat(0xdcd4c6, 'pldTrvG', 3.45, 3.45, 11.2, 69.5);
    const matArtotelGrid   = mkPunchedStoneMat(0xebe4d6, 'artTrvG', 3.10, 3.15, 13.8, 60.5);
    const matArtotelStone  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xebe4d6, roughness: 0.42, metalness: 0.05 }), 'artStn', { scale: 0.28, wetK: 0.18, floodK: 0.92 });
    const matPoldaRedSign  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc22222, roughness: 0.36, metalness: 0.16 }), 'pldRdS', { scale: 0.36, wetK: 0.14 });
    const matPoldaLgtRoof  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbac0c6, roughness: 0.62, metalness: 0.18 }), 'pldLgR', { scale: 0.38, wetK: 0.20 });
    const matAtmaWhiteGrid = mkPunchedStoneMat(0xf2f0ea, 'atmWhtG', 2.85, 3.25, 10.5, 58.5);
    const matAtmaRoofRed   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb84028, roughness: 0.54, metalness: 0.04 }), 'atmRfR', { scale: 0.34, wetK: 0.22 });
    const matTjBlue        = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0c59a8, roughness: 0.28, metalness: 0.32 }), 'tjBlu',  { scale: 0.32, wetK: 0.14 });
    const matPatrolBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x163d78, roughness: 0.26, metalness: 0.42 }), 'polBlu', { scale: 0.34, wetK: 0.12 });
    const matYamahaPurp    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x482274, roughness: 0.34, metalness: 0.24 }), 'ymhPrp', { scale: 0.34, wetK: 0.16 });

    const signPromoterPar = mkOfficialLogoMat(ctx, null, {
      bg: '#1e2228', wPx: 512, hPx: 112, dayGlow: 0.10, nightGain: 1.65,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#e8c43a'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 54px "Helvetica Neue", Arial, sans-serif';
        c.fillText('GEDUNG PROMOTER', W * 0.5, H * 0.54);
      },
    });
    const signPromoterLawn = mkOfficialLogoMat(ctx, null, {
      bg: '#1a1e24', wPx: 512, hPx: 112, dayGlow: 0.12, nightGain: 1.70,
      extraDraw: (c, W, H) => {
        c.textAlign = 'right'; c.textBaseline = 'middle';
        c.font = '800 44px "Helvetica Neue", Arial, sans-serif';
        c.fillStyle = '#f6f8fa'; c.fillText('GEDUNG ', W * 0.46, H * 0.54);
        c.textAlign = 'left';
        c.fillStyle = '#e02424'; c.fillText('PROMOTER', W * 0.46, H * 0.54);
      },
    });
    const signDitreskrimsus = mkOfficialLogoMat(ctx, null, {
      bg: '#1e2126', wPx: 640, hPx: 140, dayGlow: 0.12, nightGain: 1.75,
      extraDraw: (c, W, H) => {
        /* Gold-and-Red Reserse Shield Emblem + Bold Red 3D Header (1:1 polda_ditreskrimsus.jpg!) */
        c.fillStyle = '#b81d24';
        c.beginPath(); c.arc(54, H * 0.5, 34, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#e4bc38'; c.lineWidth = 6; c.stroke();
        c.fillStyle = '#e62429'; c.textAlign = 'left'; c.textBaseline = 'middle';
        c.font = '800 32px "Helvetica Neue", Arial, sans-serif';
        c.fillText('DIREKTORAT RESERSE', 106, H * 0.36);
        c.font = '900 36px "Helvetica Neue", Arial, sans-serif';
        c.fillText('KRIMINAL KHUSUS', 106, H * 0.72);
      },
    });
    const signAtmaKarol = mkOfficialLogoMat(ctx, null, {
      bg: '#f2f0ea', wPx: 768, hPx: 144, dayGlow: 0.08, nightGain: 1.55,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#14386e'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '700 32px "Helvetica Neue", Arial, sans-serif';
        c.fillText('UNIVERSITAS KATOLIK INDONESIA', W * 0.5, H * 0.34);
        c.font = '900 54px "Helvetica Neue", Arial, sans-serif';
        c.fillStyle = '#c65422';
        c.fillText('ATMA JAYA', W * 0.5, H * 0.74);
      },
    });
    const signYamaha = mkOfficialLogoMat(ctx, null, {
      bg: '#482274', wPx: 512, hPx: 128, dayGlow: 0.12, nightGain: 1.70,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 58px "Helvetica Neue", Arial, sans-serif';
        c.fillText('YAMAHA MUSIC', W * 0.5, H * 0.52);
      },
    });
    const mkTjHalteSign = (label) => mkOfficialLogoMat(ctx, null, {
      bg: '#0c59a8', wPx: 512, hPx: 112, dayGlow: 0.14, nightGain: 1.85,
      extraDraw: (c, W, H) => {
        /* TransJakarta chevron arrow badge + clean cutout white station name (halte_semanggi.jpg!) */
        c.fillStyle = '#ffffff';
        c.beginPath(); c.moveTo(22, H * 0.24); c.lineTo(54, H * 0.5); c.lineTo(22, H * 0.76); c.lineTo(40, H * 0.76); c.lineTo(72, H * 0.5); c.lineTo(40, H * 0.24); c.closePath(); c.fill();
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.font = '800 42px "Helvetica Neue", Arial, sans-serif';
        c.fillText(label, 92, H * 0.54);
      },
    });
    const signTjSemanggi = mkTjHalteSign('SEMANGGI');
    const signTjBenhil   = mkTjHalteSign('BENDUNGAN HILIR');
    const signTjPolda    = mkTjHalteSign('POLDA METRO JAYA');

    /* Helper: neatly parked Polri Patrol SUV inside Polda Metro Jaya compound yards (NEVER on roads!) */
    const putPolriSuv = (fr, du, dv, fid) => {
      LMK.put(matDark,       box(fr, du, dv, 0.05, 4.3, 0.52, 1.85), fid);
      LMK.put(matPoldaWht,   box(fr, du, dv, 0.52, 4.4, 0.72, 1.88), fid);
      LMK.put(matPatrolBlue, box(fr, du, dv, 0.74, 4.44, 0.22, 1.92), fid);
      LMK.put(matPoldaBlueG, box(fr, du - 0.18, dv, 1.24, 2.35, 0.58, 1.66), fid);
      LMK.put(matPatrolBlue, box(fr, du - 0.15, dv, 1.82, 0.42, 0.16, 1.15), fid); // blue police lightbar!
    };
    const signPoldaUtama = mkOfficialLogoMat(ctx, null, {
      bg: '#242830', wPx: 640, hPx: 140, dayGlow: 0.10, nightGain: 1.75,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#f6f8fa'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '700 32px "Helvetica Neue", Arial, sans-serif';
        c.fillText('KEPOLISIAN DAERAH METROPOLITAN', W * 0.5, H * 0.36);
        c.font = '800 38px "Helvetica Neue", Arial, sans-serif';
        c.fillText('JAKARTA RAYA', W * 0.5, H * 0.72);
      },
    });
    const signArtotel = mkOfficialLogoMat(ctx, null, {
      bg: '#ebe4d6', wPx: 512, hPx: 128, dayGlow: 0.06, nightGain: 1.40,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#24201c'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 54px "Helvetica Neue", Arial, sans-serif';
        c.fillText('ARTOTEL SUITES', W * 0.5, H * 0.42);
        c.font = '600 28px "Helvetica Neue", Arial, sans-serif';
        c.fillStyle = '#5c5248';
        c.fillText('MANGKULUHUR · JAKARTA', W * 0.5, H * 0.78);
      },
    });

    /* A) GEDUNG PROMOTER POLDA METRO JAYA (w122159976 — 72 m, 1:1 polda_promoter_1.jpg & semanggi_overlay_z18.png!) */
    addDet('w122159976', ({ fid, cx, cz, ring }) => {
      const H = 72;
      const rf = rectFrameOf(ring, [1, -1]);
      /* 2-Story Angular Polished Black-Granite Podium (y=-0.15..10.8 m, exact polda_promoter_1.jpg!) */
      LMK.put(matPoldaBlackGr, ext([safeInset(ring, 0.12)], -0.15, 10.8), fid);
      LMK.put(matPoldaBlueG,   ext([safeInset(ring, 0.65)], 1.2, 7.6), fid);
      LMK.put(matPoldaBlackGr, ext([safeInset(ring, 0.05)], 7.6, 11.2), fid);
      /* Warm Travertine 23-Story T-Shaped Tower with Modular Punched Dark Square Windows (y=10.8..70.5 m) */
      LMK.put(matPoldaTravGrid, ext([safeInset(ring, 1.35)], 10.8, H - 1.5), fid);
      /* Wide Dark Vertical Central Glass Elevator Shaft Spine strictly inside NW wing (polda_promoter_1.jpg!) */
      const fSpine = frame(-1715.2, 4227.5, -0.614);
      LMK.put(matPoldaBlueG, box(fSpine, 0, 0, 10.8, 12.2, H - 12.2, 16.0), fid);
      /* Crisp Stepped Travertine Crown Parapet & Dark Rooftop + Full Helipad H Marking + Screened MEP Penthouse */
      LMK.put(matPoldaWht, hollowRim(ring, H - 2.4, H + 1.8, 0.96, 0.88), fid);
      LMK.put(matRoofDk,   ext([safeInset(ring, 2.2)], H - 1.5, H + 0.5), fid);
      LMK.put(matDark,     cyl(cx, cz, H + 0.52, 0.30, 11.2, 11.4, 28), fid);
      LMK.put(matSilver,   new THREE.TorusGeometry(11.3, 0.16, 6, 28).rotateX(Math.PI * 0.5).translate(cx, H + 0.86, cz), fid);
      LMK.put(w1Champ,     new THREE.TorusGeometry(8.2, 0.28, 6, 28).rotateX(Math.PI * 0.5).translate(cx, H + 0.88, cz), fid);
      /* Bold H Helipad marking + rooftop mechanical chiller screen & aviation mast */
      const fHeliP = frame(cx, cz, rf.a);
      LMK.put(matPoldaWht, box(fHeliP, -2.4, 0, H + 0.84, 0.85, 0.10, 6.8), fid);
      LMK.put(matPoldaWht, box(fHeliP, +2.4, 0, H + 0.84, 0.85, 0.10, 6.8), fid);
      LMK.put(matPoldaWht, box(fHeliP,  0.0, 0, H + 0.84, 4.80, 0.10, 0.90), fid);
      LMK.put(matPoldaWht, box(fSpine, 0, 0, H + 0.52, 10.6, 2.8, 9.2), fid);
      LMK.put(matDark,     box(fSpine, 0, 0, H + 1.50, 10.75, 1.15, 7.8), fid);
      LMK.put(matSilver,   box(fSpine, 0, 0, H + 3.30, 10.9, 0.28, 9.5), fid);
      LMK.put(spireM,      cyl(cx + 9.5, cz - 7.0, H + 1.8, 7.5, 0.10, 0.04, 6), fid);
      /* Cantilevered Glass & Steel Cable-Stayed Front Porte-Cochère Canopy + White/Red GEDUNG PROMOTER Lawn Monument! */
      const fCan = frame(-1723.9, 4214.4, -0.614);
      LMK.put(matSilver,       box(fCan, 0, 0, 5.4, 15.5, 0.42, 7.8), fid);
      LMK.put(matCyanGlass,    box(fCan, 0, 0, 5.6, 14.5, 0.20, 7.0), fid);
      LMK.put(matPoldaBlackGr, box(fCan, 0, -6.4, -0.10, 14.2, 1.45, 1.8), fid);
      mountLogoOnFrame(ctx, fCan, 0, -7.35, 1.85, 11.4, 2.2, Math.PI, signPromoterLawn, { mat: matPoldaBlackGr, depth: 0.26, fid });
      /* Ceremonial Flagpole + Parked Polri Patrol Fleet in Promoter Forecourt (polda_promoter.jpg!) */
      const [fxP, fzP] = fCan.P(-9.5, -5.8);
      LMK.put(matSilver,       cyl(fxP, fzP, -0.10, 11.5, 0.10, 0.06, 6), fid);
      LMK.put(matPoldaRedSign, box(frame(fxP, fzP, -0.614), 1.05, 0, 10.6, 2.1, 0.68, 0.08), fid);
      LMK.put(matPoldaWht,     box(frame(fxP, fzP, -0.614), 1.05, 0, 9.92, 2.1, 0.68, 0.08), fid);
      putPolriSuv(fCan, 9.8, -4.5, fid);
      putPolriSuv(fCan, 12.6, -4.5, fid);
      mountLogoFlushOnRing(ctx, safeInset(ring, 0.10), cx, cz, 0, -1, 9.2, 16, 3.2, signPromoterPar, {
        backing: { mat: matPoldaBlackGr, depth: 0.35, fid }, label: 'Gedung Promoter Podium',
      });
      mountLogoFlushOnRing(ctx, safeInset(ring, 1.40), cx, cz, 0, -1, H - 1.0, 22, 5.2, logoPolda, {
        backing: { mat: matDark, depth: 0.42, fid }, label: 'Polda Metro Jaya Promoter',
      });
    });

    /* A2) GEDUNG DITRESKRIMSUS & SPKT POLDA METRO JAYA (w517849046 — 1:1 polda_ditreskrimsus.jpg!)
           Black horizontal-slat metallic portico canopy, lush vertical green living walls, silver-grey ACP parapet,
           protruding charcoal monument fascia with gold-red Reserse shield & red DIREKTORAT RESERSE KRIMINAL KHUSUS
           lettering, fronted by a 5-tier black volcanic-stone circular water fountain, black-white curbs & patrol SUVs! */
    addDet('w517849046', ({ fid, ring }) => {
      const H = 12.5;
      const rf = rectFrameOf(ring, [1, -1]); // +u along Sudirman NE, -v faces NW toward Jl. Sudirman entrance!
      const L = Math.max(28, rf.L - 0.8), W = Math.max(25, rf.W - 0.8);
      LMK.put(matPoldaBlackGr, ext([safeInset(ring, 0.15)], -0.15, 2.8), fid);
      LMK.put(matPoldaBlueG,   ext([safeInset(ring, 0.72)], 2.8, H - 2.0), fid);
      for (let y = 3.8; y <= H - 2.4; y += 3.6) LMK.put(matSilver, ext([safeInset(ring, 0.25)], y, y + 0.88), fid);
      LMK.put(matSilver,       ext([safeInset(ring, 0.10)], H - 2.0, H + 0.55), fid);
      LMK.put(matRoofDk,       ext([safeInset(ring, 1.45)], H - 1.0, H + 0.10), fid);
      /* Protruding Charcoal-Black Monument Portico + Black Horizontal-Slat Canopy + Lush Vertical Living Walls! */
      LMK.put(matPoldaBlackGr, box(rf, 0, -(W * 0.5 + 1.4), -0.15, 16.5, 9.6, 3.8), fid);
      LMK.put(matDark,         box(rf, 0, -(W * 0.5 + 4.4), 4.4, 15.8, 0.52, 5.2), fid); // horizontal-slat portico canopy
      for (const sd of [-1, 1]) {
        LMK.put(matTurfGrn,    box(rf, sd * 10.6, -(W * 0.5 + 0.35), 1.8, 4.6, 7.2, 0.75), fid); // lush vertical green living wall!
        LMK.put(matPoldaWht,   box(rf, sd * 11.2, -(W * 0.5 + 7.2), -0.10, 2.4, 2.8, 0.28), fid); // Commander Wish info board!
        LMK.put(matPoldaRedSign, box(rf, sd * 11.2, -(W * 0.5 + 7.2), 2.55, 2.4, 0.45, 0.30), fid);
      }
      mountLogoOnFrame(ctx, rf, 0, -(W * 0.5 + 3.35), 7.6, 14.5, 2.8, Math.PI, signDitreskrimsus, { mat: matPoldaBlackGr, depth: 0.24, fid });
      /* Iconic 5-Tier Black Volcanic-Stone Circular Water Fountain right in the Ditreskrimsus arrival roundabout! */
      const [ftX, ftZ] = rf.P(0, -(W * 0.5 + 9.2));
      LMK.put(stoneLM,         box(rf, 0, -(W * 0.5 + 8.5), -0.10, 29.0, 0.20, 17.5), fid); // paved granite arrival court!
      LMK.put(matPoldaBlackGr, cyl(ftX, ftZ, -0.02, 0.58, 4.3, 4.5, 20), fid);
      LMK.put(matPoolLag,      cyl(ftX, ftZ, 0.54, 0.14, 3.8, 3.8, 20), fid);
      for (let t = 0; t < 5; t++) {
        const rT = 2.6 - t * 0.42;
        LMK.put(matPoldaBlackGr, cyl(ftX, ftZ, 0.60 + t * 0.52, 0.48, rT, rT + 0.12, 16), fid);
      }
      putPolriSuv(rf, -9.2, -(W * 0.5 + 6.5), fid);
      putPolriSuv(rf, +9.2, -(W * 0.5 + 6.5), fid);
    });

    /* A3) REMAINING POLDA COMPOUND WINGS (Ditreskrimum w481969931, East Gate w481932418, Ditlantas w520234589 & Subdit w520234591) */
    for (const [id, H, roofMat] of [
      ['w481969931', 12.0, matRoofDk],
      ['w520234589', 19.0, matPoldaRoof],
      ['w520234591',  8.5, matPoldaLgtRoof],
    ]) {
      addDet(id, ({ fid, ring, o }) => {
        LMK.put(matPoldaWht,   ext([safeInset(ring, 0.14)], -0.15, 2.8), fid);
        LMK.put(matPoldaBlueG, ext([safeInset(ring, 0.70)], 2.8, H - 1.4), fid);
        for (let y = 3.8; y <= H - 1.8; y += 3.6) LMK.put(matPoldaWht, ext([safeInset(ring, 0.24)], y, y + 0.90), fid);
        LMK.put(matPoldaWht,   ext([safeInset(ring, 0.10)], H - 1.4, H + 0.35), fid);
        LMK.put(roofMat,       polyLimasan(ring, H + 0.30, Math.min(3.4, H * 0.24), 0.35, Math.min(5.5, Math.min(o.L, o.W) * 0.22), 4), fid);
      });
    }
    addDet('w481932418', ({ fid, ring }) => {
      /* Pos Polisi & Gerbang Timur Semanggi (5.5 m modern steel-canopy police checkpoint) */
      const rf = rectFrameOf(ring, [1, -1]);
      LMK.put(matPoldaBlackGr, ext([safeInset(ring, 0.12)], -0.15, 1.3), fid);
      LMK.put(matCyanGlass,    ext([safeInset(ring, 0.35)], 1.3, 4.1), fid);
      LMK.put(matPatrolBlue,   ext([safeInset(ring, 0.08)], 4.0, 4.85), fid);
      LMK.put(matSilver,       box(rf, 0, 0, 4.85, rf.L + 2.4, 0.45, rf.W + 2.2), fid);
    });

    /* B) MARKAS KOMANDO & DITRESKRIMSUS POLDA METRO JAYA (r9119538 — PRESERVES TRUE 138x101m INNER COURTYARD HOLE!) */
    addDet('r9119538', ({ r, fid, ring }) => {
      const H = 18.0;
      const ringsRaw = r?.r ? orient(r.r.map(pts2)) : [ring];
      const hasHole = ringsRaw.length >= 2 && ringsRaw[1].length >= 3;
      const holeRing = hasHole ? ringsRaw[1] : null;
      const ringsForExt = hasHole ? [ringsRaw[0], holeRing] : [safeInset(ring, 0.15)];
      /* True Hollow Quadrangle Extrusion — Leaves massive 138x101m interior ceremonial courtyard wide open! */
      LMK.put(matPoldaWht,   ext(ringsForExt, -0.15, 3.6), fid);
      LMK.put(matPoldaBlueG, ext(ringsForExt, 3.6, H - 1.6), fid);
      for (let y = 4.6; y <= H - 2.2; y += 3.8) {
        LMK.put(matPoldaWht, ext(ringsForExt, y, y + 1.10), fid);
      }
      LMK.put(matPoldaWht,  ext(ringsForExt, H - 1.6, H + 0.55), fid);
      /* Clean Hollow Perimeter Pitched Roof Skirt around the quadrangle wings (ZERO giant solid pyramid filling courtyard!) */
      LMK.put(matPoldaRoof, ext(ringsForExt, H + 0.50, H + 2.35), fid);
      LMK.put(matPoldaWht,  hollowParapet(ringsRaw[0], H + 0.20, H + 2.65, 0.0, 1.35), fid);
      if (holeRing) {
        /* Paved Ceremonial Inner Courtyard Plaza inside the exact OSM hole! */
        const holeCCW = areaR(holeRing) < 0 ? [...holeRing].reverse() : holeRing;
        LMK.put(stoneLM,     ext([holeCCW], -0.08, 0.14), fid);
        LMK.put(matPoldaWht, hollowParapet(holeCCW, H + 0.20, H + 2.55, 0.0, 1.15), fid);
      }
    });

    /* C) GEDUNG UTAMA POLDA METRO JAYA (w28715334 — 22 m, 1:1 polda_wm_3.jpg + Twin Illuminated Candi Bentar Gate!) */
    addDet('w28715334', ({ fid, cx, cz, ring, o }) => {
      const H = 22.0;
      LMK.put(matPoldaBlackGr, ext([safeInset(ring, 0.12)], -0.15, H - 0.8), fid);
      LMK.put(matPoldaBlueG,   ext([safeInset(ring, 0.55)], 3.8, H - 3.6), fid);
      for (let y = 4.5; y <= H - 4.0; y += 4.2) LMK.put(matPoldaBlackGr, ext([safeInset(ring, 0.18)], y, y + 1.05), fid);
      LMK.put(matPoldaBlackGr, ext([safeInset(ring, 0.08)], H - 3.8, H + 0.45), fid);
      /* Bright silver/light-grey pitched hip roof matching semanggi_overlay_z18.png bottom-left! */
      LMK.put(matPoldaLgtRoof, polyLimasan(ring, H + 0.40, 4.2, 0.40, Math.min(7.0, Math.min(o.L, o.W) * 0.22), 4), fid);
      mountLogoFlushOnRing(ctx, safeInset(ring, 0.10), cx, cz, -0.6, -0.8, H - 1.4, 24, 4.6, signPoldaUtama, {
        backing: { mat: matPoldaBlackGr, depth: 0.36, fid }, label: 'Polda Metro Jaya Utama',
      });
      /* Iconic Twin Stepped Candi Bentar Entrance Gate Monoliths on Jl. Jend. Sudirman front (polda_wm_3.jpg!) */
      const fGate = frame(-1868.0, 4214.0, -0.614);
      for (const sd of [-1, 1]) {
        LMK.put(matPoldaBlackGr, box(fGate, sd * 6.8, 0, -0.15, 3.2, 3.0, 2.2), fid);
        LMK.put(matPoldaBlackGr, box(fGate, sd * 6.5, 0, 2.85,  2.4, 2.4, 1.8), fid);
        LMK.put(matPoldaBlackGr, box(fGate, sd * 6.2, 0, 5.25,  1.6, 2.0, 1.4), fid);
        LMK.put(matWarmLed,      box(fGate, sd * 6.5, 0, 2.95,  2.55, 0.22, 1.92), fid);
        LMK.put(matWarmLed,      box(fGate, sd * 6.2, 0, 5.35,  1.75, 0.22, 1.52), fid);
      }
      /* Continuous High-Security Spear-Picket Perimeter Fence along Polda's Jl. Sudirman setback edge (strictly inside lot!) */
      const fFence = frame(-1760.0, 4196.0, -0.625);
      for (let du = -88; du <= 76; du += 6.0) {
        if (Math.abs(du - (-8)) < 14 || Math.abs(du + 108) < 12) continue; // clear gate driveways!
        LMK.put(matPoldaBlackGr, box(fFence, du, 0, -0.10, 5.8, 0.85, 0.36), fid);
        LMK.put(matDark,         box(fFence, du, 0, 0.75,  5.6, 1.75, 0.10), fid);
        LMK.put(matPoldaBlackGr, box(fFence, du + 2.9, 0, -0.10, 0.42, 2.75, 0.42), fid);
      }
      /* VERIFIED OSM n12942503588: Pura Jagattrayi Balinese Hindu Shrine inside Southern Polda Metro Jaya Grounds (-1724, 4398) */
      const fPura = frame(-1724.0, 4398.2, -0.60);
      LMK.put(matSulClayRed, box(fPura, 0, 0, -0.08, 12.0, 0.35, 11.0), fid);
      LMK.put(matSulCream,   box(fPura, 0, 0, 0.25, 4.4, 2.4, 4.4), fid);
      for (let t = 0; t < 3; t++) {
        const s = 5.4 - t * 1.35;
        LMK.put(matRoofDk, box(fPura, 0, 0, 2.6 + t * 1.25, s, 0.95, s), fid);
      }
      for (const sd of [-1, 1]) {
        LMK.put(matSulClayRed, box(fPura, sd * 2.1, -5.0, 0.20, 1.3, 3.6, 1.1), fid); // Candi Bentar split gate!
      }
    });

    /* D) DITRESNARKOBA (w28715336 — Terracotta Limasan Roof!), SAMSAT (w28715337 — Bright Silver Roof!), LOGISTIK (w481969930) */
    for (const [id, H, roofMat] of [
      ['w28715336', 16, matPoldaRoof],
      ['w28715337', 16, matPoldaLgtRoof],
      ['w481969930', 14, matRoofDk],
    ]) {
      addDet(id, ({ fid, ring, o }) => {
        LMK.put(matPoldaWht,   ext([safeInset(ring, 0.15)], -0.15, 3.2), fid);
        LMK.put(matPoldaBlueG, ext([safeInset(ring, 0.90)], 3.2, H - 1.4), fid);
        for (let y = 4.2; y <= H - 2.0; y += 3.8) LMK.put(matPoldaWht, ext([safeInset(ring, 0.28)], y, y + 0.95), fid);
        LMK.put(matPoldaWht,   ext([safeInset(ring, 0.12)], H - 1.4, H + 0.35), fid);
        LMK.put(roofMat,       polyLimasan(ring, H + 0.30, 3.8, 0.40, Math.min(7.0, Math.min(o.L, o.W) * 0.22), 4), fid);
      });
    }

    /* E) MANGKULUHUR ARTOTEL SUITES (w1188471210 — 64 m) & PODIUM (w1188471211 — 13 m)
          1:1 Photo Verified RIGHT SIDE OF mangkuluhur_t1.webp & sarbini_2.jpg (Wong & Ouyang 1995):
          Crisp warm-ivory travertine slab with modular punched square dark windows, vertical corner piers,
          tall colonnaded cream ground podium, & proud central crown attic with ARTOTEL SUITES signage! */
    addDet('w1188471210', ({ fid, ring }) => {
      const H = 62.5;
      const rf = rectFrameOf(ring, [1, 1]); // +u = long axis SE, -v = SW, +v = NE
      const L = Math.max(48, rf.L - 0.8), W = Math.max(16, rf.W - 0.8);
      /* Tall Double-Height Colonnaded Cream Stone Base Podium (y=-0.15..13.5 m, mangkuluhur_t1.webp right!) */
      LMK.put(matSulBronzeG,  box(rf, 0, 0, -0.15, L - 2.6, 11.2, W - 2.4), fid);
      LMK.put(matArtotelStone, box(rf, 0, 0, 10.8, L + 0.4, 3.0, W + 0.4), fid);
      for (let du = -L * 0.46; du <= L * 0.46 + 0.1; du += L * 0.153) {
        for (const sv of [-1, 1]) {
          LMK.put(matArtotelStone, box(rf, du, sv * (W * 0.5 - 0.65), -0.15, 1.35, 11.2, 1.35), fid);
        }
      }
      /* Main 19-Story Warm-Ivory Travertine Modular Punched-Square-Window Slab (y=13.5..62.5 m!) */
      LMK.put(matArtotelGrid,  box(rf, 0, 0, 13.5, L, H - 13.5, W), fid);
      /* Solid Travertine Corner & End Buttress Piers (exact right-edge detail of mangkuluhur_t1.webp!) */
      for (const su of [-1, 1]) {
        LMK.put(matArtotelStone, box(rf, su * (L * 0.5 - 2.4), 0, 13.5, 5.2, H - 12.2, W + 0.45), fid);
      }
      /* Crisp Flat Cream Parapet Coping + Proud Central Attic Crown with ARTOTEL SUITES Signage (ZERO red terracotta rim!) */
      LMK.put(matArtotelStone, box(rf, 0, 0, H - 1.2, L + 0.7, 2.4, W + 0.7), fid);
      LMK.put(matRoofDk,       box(rf, 0, 0, H + 0.2, L - 3.6, 0.9, W - 3.6), fid);
      LMK.put(matArtotelStone, box(rf, 0, 0, H + 0.8, L * 0.44, 3.4, W * 0.72), fid);
      LMK.put(matRoofDk,       box(rf, 0, 0, H + 4.1, L * 0.40, 0.4, W * 0.66), fid);
      /* ARTOTEL SUITES signage facing BOTH main long sides (+v & -v) */
      mountLogoOnFrame(ctx, rf, 0, -(W * 0.5 + 0.42), H - 0.1, 15.5, 3.4, Math.PI, signArtotel, { mat: matArtotelStone, depth: 0.24, fid });
      mountLogoOnFrame(ctx, rf, 0, +(W * 0.5 + 0.42), H - 0.1, 15.5, 3.4, 0,       signArtotel, { mat: matArtotelStone, depth: 0.24, fid });
    });

    addDet('w1188471211', ({ fid, ring }) => {
      const H = 12.8;
      LMK.put(matArtotelStone, ext([safeInset(ring, 0.15)], -0.15, 3.6), fid);
      LMK.put(matSulBronzeG,   ext([safeInset(ring, 0.75)], 3.6, H - 2.4), fid);
      LMK.put(matArtotelStone, ext([safeInset(ring, 0.10)], H - 2.4, H + 0.4), fid);
      putCleanRoof(ring, H, matArtotelStone, matRoofDk, fid, 0.95, 1.25, 0.0);
    });

  /* STADION / ATHLETIC FIELD POLDA METRO JAYA (w119742067, (-1754.9, 4321.0) — 1:1 GMap satellite!) */
  {
    const px = -1754.9, pz = 4321.0, ang = -0.62;
    const fS = frame(px, pz, ang);
    const fidSt = addFeat('m', { id: 'polda_athletic_field', n: 'Lapangan Presisi & Lintasan Atletik Polda Metro Jaya', t: 'stadium', h: 12 }, [px, pz], 14);
    LMK.put(stoneLM,       new THREE.CylinderGeometry(1, 1, 0.20, 40).scale(49, 1, 36).rotateY(-ang).translate(px, 0.10, pz), fidSt);
    LMK.put(matTrackRed,   new THREE.CylinderGeometry(1, 1, 0.22, 40).scale(45, 1, 32).rotateY(-ang).translate(px, 0.24, pz), fidSt);
    LMK.put(matTurfGrn,    new THREE.CylinderGeometry(1, 1, 0.24, 36).scale(35, 1, 22).rotateY(-ang).translate(px, 0.36, pz), fidSt);
    LMK.put(matWhiteClean, box(fS, 0, 0, 0.50, 56, 0.04, 0.35), fidSt);
    LMK.put(matWhiteClean, box(fS, 0, 0, 0.50, 0.35, 0.04, 34), fidSt);
    /* Tribun VIP beratap putih di sisi barat + 4 tiang lampu sorot */
    LMK.put(matPoldaWht,   box(fS, 0, -35.5, 0.15, 42, 6.2, 8.5), fidSt);
    LMK.put(matSilver,     box(fS, 0, -34.0, 7.6, 45, 0.45, 11.5), fidSt);
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const [lx, lz] = fS.P(su * 44, sv * 30);
      LMK.put(matDark,    cyl(lx, lz, -0.10, 14.5, 0.24, 0.14, 6), fidSt);
      LMK.put(matWarmLed, box(frame(lx, lz, ang), 0, 0, 14.2, 1.8, 0.65, 0.5), fidSt);
    }
  }

  /* JPO POLDA METRO JAYA (w592542439: (-1984, 4170) -> (-1940, 4211) — verified jpo_polda.jpg!)
     24 brushed-silver sculpted steel portal rings glowing RGB/warm inside spanning Jl. Jend. Sudirman! */
  {
    const ax = -1984, az = 4170, bx = -1940, bz = 4211;
    const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
    const span = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
    const frJ = frame(mx, mz, ang);
    const fidJ = addFeat('m', { id: 'jpo_polda_metro_rings', n: 'JPO Cincin Baja Polda Metro Jaya', t: 'bridge', h: 11 }, [mx, mz], 12);
    const yD = 6.2;
    LMK.put(matDark,   box(frJ, 0, 0, yD - 0.50, span + 6, 0.50, 4.8), fidJ);
    LMK.put(woodLM,    box(frJ, 0, 0, yD, span + 5, 0.14, 4.2), fidJ);
    /* 22 Cincin portal baja perak bersambung (persis foto jpo_polda.jpg!) + pencahayaan RGB malam */
    const nR = 22;
    for (let i = 0; i <= nR; i++) {
      const t = i / nR, u = (t - 0.5) * span;
      const [rx, rz] = frJ.P(u, 0);
      const rRing = 2.75 + 0.55 * Math.sin(t * Math.PI * 3.0);
      const gRing = new THREE.TorusGeometry(rRing, 0.20, 8, 20, Math.PI * 1.15);
      gRing.rotateZ(-0.08);
      gRing.rotateY(frJ.ry + Math.PI * 0.5);
      gRing.scale(1, 1.12, 1);
      gRing.translate(rx, yD + 1.1, rz);
      LMK.put(matSilver, (gRing.index ? gRing.toNonIndexed() : gRing), fidJ);
    }
    for (const sd of [-1, 1]) {
      LMK.put(matJpoRgb, box(frJ, 0, sd * 2.2, yD + 3.45, span, 0.22, 0.16), fidJ);
      const uE = sd * (span * 0.5 + 3.0);
      LMK.put(matAndesite, box(frJ, uE, 0, -0.15, 4.8, 0.65, 4.8), fidJ);
      LMK.put(matCyanGlass, box(frJ, uE, 0, 0.50, 4.2, yD + 3.6, 4.2), fidJ);
      LMK.put(matSilver,   box(frJ, uE, 0, yD + 4.1, 4.8, 0.55, 4.8), fidJ);
    }
  }

  /* =========================================================================
     3) NE QUADRANT: UNIKA ATMA JAYA (12 BUILDINGS, 1:1 atma_karol.jpg & atma_campus.jpg!)
        + 5 REVITALIZED TRANSJAKARTA BRT SHELTERS (1:1 halte_semanggi.jpg!)
        + JL. GARNISUN DALAM STRIP + RS JAKARTA + MRCCC SILOAM + PLAZA CENTRAL
     ========================================================================= */
  /* A) GEDUNG KAROL WOJTYLA (w491265995 — 65 m, 1:1 atma_karol.jpg!):
        Pure white precast concrete tower with stepped pyramidal recessed balcony tiers,
        punched square windows, terracotta-orange corner vertical accent blocks & slender tie-rods,
        navy UNIVERSITAS KATOLIK INDONESIA ATMA JAYA fascia, dark neck & terracotta-brown hip roof,
        plus concrete-block plinth + dark spear-picket perimeter fence along Jl. Sudirman! */
  addDet('w491265995', ({ fid, ring, o }) => {
    const H = 65.0;
    const rf = rectFrameOf(ring, [1, -1]); // +u NE along Sudirman, -v faces NW directly onto Jl. Sudirman!
    const L = Math.max(26, rf.L - 0.8), W = Math.max(28, rf.W - 0.8);
    /* Ground Colonnaded Academic Lobby (y=-0.15..10.2 m) */
    LMK.put(matSulWhite,   ext([safeInset(ring, 0.14)], -0.15, 10.2), fid);
    LMK.put(matPoldaBlueG, ext([safeInset(ring, 0.80)], 1.2, 8.6), fid);
    /* Stepped Pyramidal Recessed Balcony Tiers across Mid-Floors (y=10.2..33.5 m, atma_karol.jpg!) */
    for (let k = 0; k < 5; k++) {
      const yb = 10.2 + k * 4.6;
      const inStep = k * 0.42;
      LMK.put(matSulWhite,   box(rf, 0, 0, yb, L - inStep * 2, 1.35, W - inStep * 2), fid);
      LMK.put(matPoldaBlueG, box(rf, 0, 0, yb + 1.35, L - inStep * 2 - 1.6, 3.25, W - inStep * 2 - 1.6), fid);
    }
    /* Upper Pure-White Precast Concrete Shaft with Modular Punched Square Windows (y=33.2..59.5 m) */
    LMK.put(matAtmaWhiteGrid, box(rf, 0, 0, 33.2, L - 2.2, 26.3, W - 2.2), fid);
    /* Signature Terracotta-Orange Corner Vertical Accent Blocks & Slender Vertical Tie-Rods! */
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      LMK.put(matAtmaOrg, box(rf, su * (L * 0.5 - 1.3), sv * (W * 0.5 - 1.3), 10.2, 2.4, 49.5, 2.4), fid);
      LMK.put(matAtmaOrg, box(rf, su * (L * 0.30), sv * (W * 0.5 - 0.85), 14.0, 0.38, 45.0, 0.42), fid);
    }
    /* Crisp White Upper Fascia + Dark Recessed Mechanical Neck + Terracotta-Brown Pyramidal Hip Roof! */
    LMK.put(matSulWhite,  box(rf, 0, 0, 59.0, L - 1.6, 3.2, W - 1.6), fid);
    LMK.put(matDark,      box(rf, 0, 0, 62.2, L - 4.4, 2.4, W - 4.4), fid);
    LMK.put(matPoldaRoof, polyLimasan(safeInset(ring, 0.6), H - 0.5, 5.2, 0.45, Math.min(5.2, Math.min(o.L, o.W) * 0.22), 4), fid);
    mountLogoOnFrame(ctx, rf, 0, -(W * 0.5 - 0.72), 60.6, 22.0, 3.2, Math.PI, signAtmaKarol, { mat: matSulWhite, depth: 0.22, fid });
    /* Authentic Street-Edge Grey Concrete-Block Plinth + Dark Spear-Picket Campus Fence along Jl. Sudirman (atma_karol.jpg!) */
    for (let du = -18; du <= 24; du += 5.2) {
      if (Math.abs(du - 10) < 4.5) continue; // campus main entrance gate gap!
      LMK.put(matSilver, box(rf, du, -(W * 0.5 + 3.4), -0.10, 5.0, 0.82, 0.34), fid);
      LMK.put(matDark,   box(rf, du, -(W * 0.5 + 3.4), 0.72,  4.8, 1.55, 0.08), fid);
      LMK.put(matSilver, box(rf, du + 2.5, -(W * 0.5 + 3.4), -0.10, 0.38, 2.45, 0.38), fid);
    }
  });

  /* B) GEDUNG I.J. KASIMO (w491265993 — 53 m) & GEDUNG Y (w484635873 — 52.5 m, 1:1 atma_campus.jpg!):
        Cream floor bands + deep navy-blue ribbon glass + projecting slanted peach/beige sunshade canopies
        ('topi-topi miring') + bright crimson-terracotta overhanging hipped roofs! */
  for (const [id, H] of [['w491265993', 53.0], ['w484635873', 52.5], ['w484635852', 45.5]]) {
    addDet(id, ({ fid, ring, o }) => {
      LMK.put(matSulCream,   ext([safeInset(ring, 0.14)], -0.15, 6.2), fid);
      LMK.put(matPoldaBlueG, ext([safeInset(ring, 0.95)], 6.2, H - 2.0), fid);
      for (let y = 7.4; y <= H - 2.6; y += 3.6) {
        LMK.put(matSulCream, ext([safeInset(ring, 0.28)], y, y + 1.05), fid);
        /* Projecting slanted peach-beige sunshade canopy ('topi-topi miring', atma_campus.jpg!) */
        LMK.put(matSulLagCream, ext([safeInset(ring, 0.02)], y + 0.82, y + 1.18), fid);
      }
      LMK.put(matSulCream,    ext([safeInset(ring, 0.10)], H - 2.2, H + 0.25), fid);
      LMK.put(matAtmaRoofRed, polyLimasan(ring, H + 0.20, 4.6, 0.55, Math.min(6.4, Math.min(o.L, o.W) * 0.22), 4), fid);
    });
  }

  /* C) REMAINING 8 UNIKA ATMA JAYA CAMPUS WINGS (100% of Campus Curated!) */
  for (const [id, H, isSport] of [
    ['w484635870', 18.0, false], ['w491265994', 12.0, false], ['w1393438357', 12.0, false],
    ['w484635872', 12.0, false], ['w484635874', 16.0, false], ['w484635877', 14.0, false],
    ['w484635865', 10.0, false], ['w1393438359', 12.5, true],
  ]) {
    addDet(id, ({ fid, ring, o }) => {
      LMK.put(matSulCream,   ext([safeInset(ring, 0.14)], -0.15, 3.2), fid);
      LMK.put(matPoldaBlueG, ext([safeInset(ring, 0.72)], 3.2, H - 1.5), fid);
      for (let y = 4.2; y <= H - 1.8; y += 3.4) LMK.put(matSulCream, ext([safeInset(ring, 0.24)], y, y + 0.92), fid);
      LMK.put(matSulCream,   ext([safeInset(ring, 0.10)], H - 1.5, H + 0.25), fid);
      LMK.put(isSport ? matPoldaLgtRoof : matAtmaRoofRed,
        polyLimasan(ring, H + 0.20, isSport ? 2.6 : 3.4, 0.45, Math.min(5.2, Math.min(o.L, o.W) * 0.22), 4), fid);
    });
  }

  /* D) 5 REVITALIZED TRANSJAKARTA BRT SHELTERS (1:1 halte_semanggi.jpg!):
        Dark charcoal plinth + white half-height PSD doors + slender dark steel columns +
        wide cantilevered corrugated dark-charcoal roof with white soffit + cobalt-blue chevron signage! */
  for (const [id, signMat] of [
    ['w1302415718', signTjSemanggi],
    ['w1302415719', signTjSemanggi],
    ['w1302415715', signTjSemanggi],
    ['w1214084113', signTjBenhil],
    ['w1214084114', signTjPolda],
  ]) {
    addDet(id, ({ fid, ring }) => {
      const rfRaw = rectFrameOf(ring);
      // CRITICAL SIGN FIX: frame() takes angle `a` (NOT Three.js `ry = -a`!) — previously rotated Halte Semanggi 90° across Tol Dalam Kota!
      const swap = rfRaw.W > rfRaw.L;
      const rf = swap ? frame(rfRaw.cx, rfRaw.cz, rfRaw.a + Math.PI * 0.5) : rfRaw;
      const L = Math.max(10.0, swap ? rfRaw.W : rfRaw.L);
      const W = Math.max(3.4,  swap ? rfRaw.L : rfRaw.W);
      /* 1) Dark charcoal elevated bus-level concrete platform plinth (y=-0.10..1.15 m) + safety edge */
      LMK.put(matPoldaBlackGr, box(rf, 0, 0, -0.10, L, 1.25, W), fid);
      LMK.put(matSulWhite,     box(rf, 0, 0, 1.08, L + 0.14, 0.12, W + 0.14), fid);
      /* 2) White Half-Height Platform Screen Doors (PSD) + Tinted Glass Viewing Panels (y=1.18..2.65 m) */
      LMK.put(matSulWhite,  box(rf, 0, +(W * 0.5 - 0.18), 1.18, L - 1.2, 1.42, 0.20), fid);
      LMK.put(matSulWhite,  box(rf, 0, -(W * 0.5 - 0.18), 1.18, L - 1.2, 1.42, 0.20), fid);
      LMK.put(matCyanGlass, box(rf, 0, +(W * 0.5 - 0.18), 2.55, L - 2.4, 0.85, 0.12), fid);
      LMK.put(matCyanGlass, box(rf, 0, -(W * 0.5 - 0.18), 2.55, L - 2.4, 0.85, 0.12), fid);
      /* 3) Sleek Dark-Charcoal Cylindrical Steel Columns every ~6.5 m */
      const nCol = Math.max(2, Math.round(L / 6.5));
      for (let i = 0; i <= nCol; i++) {
        const u = (i / nCol - 0.5) * (L - 1.8);
        for (const sv of [-1, 1]) {
          const [cxC, czC] = rf.P(u, sv * (W * 0.5 - 0.35));
          LMK.put(matDark, cyl(cxC, czC, 1.15, 4.45, 0.14, 0.14, 8), fid);
        }
      }
      /* 4) Wide Cantilevered Architectural Titanium-Silver Standing-Seam Roof Deck + Dark-Charcoal Trim Fascia + Solar PV + HVAC + Crisp White Soffit + Warm Linear LED! */
      LMK.put(matSulWhite, box(rf, 0, 0, 5.45, L + 2.4, 0.16, W + 2.2), fid);
      LMK.put(matDark,     box(rf, 0, 0, 5.58, L + 3.1, 0.44, W + 2.7), fid);
      LMK.put(matSilver,   box(rf, 0, 0, 5.96, L + 2.7, 0.24, W + 2.3), fid);
      LMK.put(matWarmLed,  box(rf, 0, 0, 5.36, L * 0.88, 0.10, 0.46), fid);
      for (let ur = -L * 0.44; ur <= L * 0.44; ur += 3.2) {
        LMK.put(matDark, box(rf, ur, 0, 6.20, 0.10, 0.08, W + 2.2), fid);
      }
      if (L >= 18) {
        LMK.put(matSolarPv, box(rf, -L * 0.14, 0, 6.22, L * 0.44, 0.14, W * 0.68), fid);
        LMK.put(matSilver,  box(rf,  L * 0.30, 0, 6.20, 2.2, 0.78, 1.5), fid);
        LMK.put(matTjBlue,  box(rf,  0, +(W * 0.5 + 1.32), 5.76, L + 2.8, 0.16, 0.08), fid);
        LMK.put(matTjBlue,  box(rf,  0, -(W * 0.5 + 1.32), 5.76, L + 2.8, 0.16, 0.08), fid);
      }
      /* 5) Iconic TransJakarta Cobalt-Blue Chevron End Signage Blade & Side Fascia */
      LMK.put(matTjBlue,   box(rf, L * 0.5 + 1.2, 0, 4.75, 0.35, 1.35, W + 1.4), fid);
      const signW = Math.min(11.5, Math.max(5.5, L * 0.34));
      mountLogoOnFrame(ctx, rf, 0, +(W * 0.5 + 1.34), 5.88, signW, 1.25, 0,       signMat, { mat: matTjBlue, depth: 0.14, fid });
      mountLogoOnFrame(ctx, rf, 0, -(W * 0.5 + 1.34), 5.88, signW, 1.25, Math.PI, signMat, { mat: matTjBlue, depth: 0.14, fid });
    });
  }

  /* E) JL. GARNISUN DALAM STRIP (Yamaha Musik Indonesia w122152185, Otorita Asahan w120840844, Kedubes Uzbekistan w120840862) */
  addDet('w122152185', ({ fid, ring }) => {
    const H = 18.0;
    const rf = rectFrameOf(ring, [1, -1]);
    LMK.put(matYamahaPurp, ext([safeInset(ring, 0.14)], -0.15, 4.6), fid);
    LMK.put(matCyanGlass,  ext([safeInset(ring, 0.38)], 0.6, 4.2), fid);
    LMK.put(matPoldaBlueG, ext([safeInset(ring, 0.65)], 4.6, H - 2.0), fid);
    for (let y = 5.4; y <= H - 2.4; y += 3.6) LMK.put(matSilver, ext([safeInset(ring, 0.18)], y, y + 0.82), fid);
    LMK.put(matYamahaPurp, ext([safeInset(ring, 0.10)], H - 2.4, H + 0.55), fid);
    LMK.put(matRoofDk,     ext([safeInset(ring, 1.3)],  H - 1.0, H + 0.15), fid);
    mountLogoOnFrame(ctx, rf, 0, -(rf.hW + 0.18), H - 0.9, Math.min(16, rf.L * 0.72), 2.8, Math.PI, signYamaha, { mat: matYamahaPurp, depth: 0.20, fid });
  });
  addDet('w120840844', ({ fid, ring, o }) => {
    const H = 15.0;
    LMK.put(matSulWhite,   ext([safeInset(ring, 0.14)], -0.15, 3.0), fid);
    LMK.put(matPoldaBlueG, ext([safeInset(ring, 0.70)], 3.0, H - 1.4), fid);
    for (let y = 4.0; y <= H - 1.8; y += 3.5) LMK.put(matSulWhite, ext([safeInset(ring, 0.22)], y, y + 0.95), fid);
    LMK.put(matSulSlateRf, polyLimasan(ring, H + 0.10, 3.2, 0.35, Math.min(5.2, Math.min(o.L, o.W) * 0.22), 4), fid);
  });
  addDet('w120840862', ({ fid, ring, o }) => {
    /* Kedutaan Besar Uzbekistan: crisp white diplomatic villa + turquoise accent band + hipped terracotta roof */
    const H = 11.0;
    LMK.put(matSulWhite,    ext([safeInset(ring, 0.14)], -0.15, H - 0.6), fid);
    LMK.put(matPoldaBlueG,  ext([safeInset(ring, 0.55)], 2.2, H - 2.2), fid);
    LMK.put(matSulTealRoof, ext([safeInset(ring, 0.08)], H - 1.4, H - 0.65), fid);
    LMK.put(matSulRoof,     polyLimasan(ring, H - 0.2, 3.0, 0.40, Math.min(4.8, Math.min(o.L, o.W) * 0.24), 4), fid);
  });
  }

  /* RUMAH SAKIT JAKARTA (w124163125 — 4 stories, ~16 m main wing + 18.2 m curved east rotunda, NO helipad!) */
  addDet('w124163125', ({ fid, ring }) => {
    const H_MAIN = 15.8;
    const H_ROT = 18.2;

    /* Helper: 2D point-in-polygon to verify true outward edge normals on concave/complex footprints */
    const pip = (poly, x, z) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, zi] = poly[i], [xj, zj] = poly[j];
        if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-9) + xi)) inside = !inside;
      }
      return inside;
    };
    const mountCurvedSign = (cx, cz, yC, R, h, th0, thLen, mat, label) => {
      const g = new THREE.CylinderGeometry(R, R, h, 32, 1, true, th0, thLen);
      g.translate(cx, yC, cz);
      const mesh = new THREE.Mesh(g, mat);
      mesh.receiveShadow = true;
      mesh.renderOrder = 3;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.userData.staticFreeze = true;
      const midA = th0 + thLen * 0.5;
      mesh.userData.__logoAudit = {
        kind: 'curved', label,
        pos: [cx + Math.sin(midA) * R, yC, cz + Math.cos(midA) * R],
        normal: [Math.sin(midA), 0, Math.cos(midA)],
        w: R * thLen, h, hasBacking: true, hasPosts: false,
      };
      scene.add(mesh);
      if (LMK_DETAIL) {
        mesh.visible = false;
        LMK_DETAIL.push({ m: mesh, mat, cx, cz, minZ: 0.55, castZ: 99, rangka: false });
      }
      return mesh;
    };

    /* Derive curved east rotunda center & radius strictly from OSM ring vertices 1..10 (NEVER hardcoded coords!) */
    const hasRot = ring.length >= 16;
    const vW = hasRot ? ring[1]  : ring[0];
    const vN = hasRot ? ring[4]  : ring[0];
    const vE = hasRot ? ring[7]  : ring[1 % ring.length];
    const vS = hasRot ? ring[10] : ring[2 % ring.length];
    const rotCx = hasRot ? (vW[0] + vE[0]) * 0.5 : (ring[0][0] + 15);
    const rotCz = hasRot ? (vN[1] + vS[1]) * 0.5 : (ring[0][1] + 5);
    const rotR  = hasRot ? Math.max(8.0, (Math.hypot(vE[0] - rotCx, vE[1] - rotCz) + Math.hypot(vN[0] - rotCx, vN[1] - rotCz)) * 0.5 + 0.15) : 15.2;

    /* 1) Clean interlocking main wing polygon built solely from ring vertices (joint edge tucked strictly inside rotunda) */
    const midJoint = hasRot
      ? [(vW[0] + vS[0]) * 0.5 - 5.5, (vW[1] + vS[1]) * 0.5]
      : null;
    const mainRing = hasRot
      ? [ring[0], ring[1], midJoint, ...ring.slice(10)]
      : ring;

    /* Contour-hugging low plinth skirt (-0.15..0.12 m, NO ugly square slab boxes sticking over driveways!) */
    LMK.put(matHospGrey, ext([safeInset(mainRing, -0.35) || mainRing], -0.15, 0.12), fid);
    /* Deeply recessed glazing (>= 0.80 m behind outer spandrels), & continuous horizontal white/grey floor bands */
    LMK.put(matHospGrey, ext([safeInset(mainRing, 0.08) || mainRing], 0.10, 0.55), fid);
    LMK.put(matHospBluG, ext([safeInset(mainRing, 0.92) || mainRing], 0.45, H_MAIN - 0.85), fid);
    LMK.put(matHospWht,  ext([safeInset(mainRing, 0.14) || mainRing], 0.48, 1.08), fid);
    for (const ySlab of [3.65, 7.35, 11.05]) {
      LMK.put(matHospWht,  ext([safeInset(mainRing, 0.12) || mainRing], ySlab, ySlab + 1.08), fid);
      LMK.put(matHospGrey, ext([safeInset(mainRing, 0.06) || mainRing], ySlab + 0.82, ySlab + 1.08), fid);
    }
    /* Watertight hollow perimeter parapet + sunken dark weathered concrete roof deck (coping uses hollowParapet, NEVER solid ext cap!) */
    LMK.put(matHospWht,  hollowParapet(mainRing, H_MAIN - 1.15, H_MAIN + 0.36, 0.0, 1.35), fid);
    LMK.put(matHospGrey, hollowParapet(mainRing, H_MAIN + 0.24, H_MAIN + 0.44, -0.04, 1.26), fid);
    LMK.put(matRoofDk,   ext([safeInset(mainRing, 1.30) || mainRing], H_MAIN - 1.10, H_MAIN - 0.52), fid);

    /* Tectonic piers between slabs + signature warm yellow-amber vertical accent mullions along exposed walls */
    const nMain = mainRing.length;
    for (let i = 0; i < nMain; i++) {
      const a = mainRing[i], b = mainRing[(i + 1) % nMain];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 6.0) continue;
      const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
      if (hasRot && Math.hypot(mx - rotCx, mz - rotCz) < rotR - 1.2) continue;
      const tx = dx / len, tz = dz / len;
      let nx = -tz, nz = tx;
      if (pip(mainRing, mx + nx * 0.45, mz + nz * 0.45)) { nx = -nx; nz = -nz; }
      const ef = frame(mx, mz, Math.atan2(tz, tx));
      const [pu, pv] = ef.P(0, 1);
      const vOut = ((pu - mx) * nx + (pv - mz) * nz) >= 0 ? 1 : -1;
      const nBays = Math.max(3, Math.floor(len / 4.8));
      for (let k = 0; k <= nBays; k++) {
        const u = (k / nBays - 0.5) * (len - 2.2);
        const [px, pz] = ef.P(u, vOut * (-0.36));
        if (hasRot && Math.hypot(px - rotCx, pz - rotCz) < rotR - 0.4) continue;
        LMK.put(matHospWht, box(ef, u, vOut * (-0.36), 0.48, 0.78, H_MAIN - 0.55, 0.68), fid);
        const isNorth = i === 0;
        const isAmber = (k > 0 && k < nBays) && (isNorth ? (k % 2 === 1) : (k % 3 === 1));
        if (isAmber) {
          for (const yL of [4.73, 8.43, 12.13]) {
            LMK.put(matHospAmber, box(ef, u + 0.72, vOut * (-0.42), yL, 0.64, 2.62, 0.56), fid);
          }
        }
      }
      /* North Main Entrance Porte-Cochere Canopy along Edge 0 (chamfered/rounded entrance island curb, strictly well clear of w1044645508!) */
      if (i === 0) {
        const cLen = Math.min(20.0, len * 0.52), cOut = 6.2;
        const cuOff = -2.0; // centered on main flat wing away from rotunda tangent
        // Projecting flat canopy: crisp white soffit + cantilevered charcoal roof top + grey fascia trim
        LMK.put(matHospWht,  box(ef, cuOff, vOut * (cOut * 0.5), 3.75, cLen, 0.38, cOut), fid);
        LMK.put(matRoofDk,   box(ef, cuOff, vOut * (cOut * 0.5), 4.10, cLen - 0.36, 0.16, cOut - 0.36), fid);
        LMK.put(matHospGrey, box(ef, cuOff, vOut * (cOut - 0.18), 3.70, cLen + 0.24, 0.46, 0.36), fid);
        // Compact lobby threshold strip tucked flush against the door bay (ONLY 2.0 m out, NOT a giant slab crossing the driveway)
        LMK.put(matHospWht,  box(ef, cuOff, vOut * 0.95, -0.15, cLen * 0.72, 0.30, 1.90), fid);
        // Twin pairs of grounded square columns on small chamfered/cylindrical stone pads (-0.15 m grounded)
        for (const cu of [cuOff - 7.8, cuOff - 2.6, cuOff + 2.6, cuOff + 7.8]) {
          const [cxCol, czCol] = ef.P(cu, vOut * 4.6);
          LMK.put(matHospGrey, cyl(cxCol, czCol, -0.15, 0.30, 0.46, 0.48, 8), fid);
          LMK.put(matHospWht,  box(ef, cu, vOut * 4.6, -0.15, 0.58, 3.96, 0.58), fid);
        }
      }
    }

    /* 2) Stepped Curved East Rotunda Wing (radius derived from OSM, stepped crown 18.2 m, ZERO sign-pier overlap!) */
    if (hasRot) {
      const mkRingArc = (r, seg = 32) => {
        const pts = [];
        for (let i = 0; i < seg; i++) {
          const a = (i / seg) * Math.PI * 2;
          pts.push([rotCx + Math.cos(a) * r, rotCz + Math.sin(a) * r]);
        }
        return pts;
      };
      const rotOut = mkRingArc(rotR, 32);
      const rotTrim = mkRingArc(rotR + 0.08, 32);
      // Contour-hugging curved base skirt + grounded plinth
      LMK.put(matHospGrey, cyl(rotCx, rotCz, -0.15, 0.28, rotR + 0.35, rotR + 0.35, 32), fid);
      LMK.put(matHospGrey, cyl(rotCx, rotCz, -0.15, 0.65, rotR + 0.08, rotR + 0.08, 32), fid);
      // Recessed teal-blue glazing core (recessed 0.95 m inside outer ring, zero z-fighting)
      LMK.put(matHospBluG, cyl(rotCx, rotCz, 0.35, H_MAIN - 0.85, rotR - 0.95, rotR - 0.95, 32), fid);
      // Uninterrupted horizontal curved floor spandrels (recessed vertical mullions stop cleanly at slab faces!)
      LMK.put(matHospWht,  ext([rotOut], 0.45, 1.08), fid);
      for (const ySlab of [3.65, 7.35, 11.05]) {
        LMK.put(matHospWht,  ext([rotOut], ySlab, ySlab + 1.08), fid);
        LMK.put(matHospGrey, ext([rotTrim], ySlab + 0.82, ySlab + 1.08), fid);
      }
      // Tall white stepped upper curved parapet crown (y = 14.65..18.20 m) + sunken dark concrete roof deck
      LMK.put(matHospWht,  hollowParapet(rotOut, H_MAIN - 1.15, H_ROT, 0.0, 1.35), fid);
      LMK.put(matHospGrey, hollowParapet(rotOut, H_ROT - 0.24, H_ROT + 0.08, 0.06, 0.42), fid);
      LMK.put(matRoofDk,   cyl(rotCx, rotCz, H_MAIN - 0.20, 1.10, rotR - 1.30, rotR - 1.30, 28), fid);

      // Vertical mullions stay strictly BELOW crown (y: 0.45..14.65) and RECESSED inside spandrel radius (rotR - 0.16)
      // so signage on L2 spandrel and Upper Crown NEVER collides with pilasters!
      // Single bold East architectural grey pier sits cleanly at aDeg = -2° (theta = 1.60 rad), OUTSIDE sign span [1.90..2.98 rad]!
      for (let aDeg = -162; aDeg <= 82; aDeg += 20) {
        const a = (aDeg * Math.PI) / 180;
        const isEastPier = Math.abs(aDeg - (-2)) <= 10;
        if (isEastPier) {
          const rPier = rotR - 0.28;
          const pf = frame(rotCx + Math.cos(a) * rPier, rotCz + Math.sin(a) * rPier, a);
          LMK.put(matHospGrey, box(pf, 0, 0, -0.15, 0.96, H_ROT + 0.20, 1.45), fid);
        } else {
          const rMul = rotR - 0.42; // outer face = rotR - 0.08 (strictly behind spandrels & signage!)
          const pf = frame(rotCx + Math.cos(a) * rMul, rotCz + Math.sin(a) * rMul, a);
          for (const [y0, yH] of [[1.08, 2.57], [4.73, 2.62], [8.43, 2.62], [12.13, 2.52]]) {
            LMK.put(matHospWht, box(pf, 0, 0, y0, 0.62, yH, 0.68), fid);
          }
          if (aDeg === -122 || aDeg === -82 || aDeg === -42 || aDeg === 38) {
            for (const [y0, yH] of [[4.73, 2.62], [8.43, 2.62], [12.13, 2.52]]) {
              LMK.put(matHospAmber, box(pf, -0.02, 0.48, y0, 0.50, yH, 0.54), fid);
            }
          }
        }
      }
      // Curved flush wordmarks strictly between piers (theta = 1.90..2.98 rad = aDeg -81°..-19°, cleanly clear of East pier at -2°!)
      mountCurvedSign(rotCx, rotCz, 16.55, rotR + 0.14, 1.85, 1.90, 1.08, logoRsjCrown, 'RUMAH SAKIT JAKARTA');
      mountCurvedSign(rotCx, rotCz, 4.18,  rotR + 0.14, 0.72, 1.98, 0.82, logoRsjDental, 'JAKARTA DENTAL CLINIC');
    }

    /* 3) Authentic Fifth Facade (Rooftop Mechanical Penthouse + Chillers + Telecom Masts — STRICT safeRoofBox, ZERO helipad!) */
    const sb = safeRoofBox(mainRing, { margin: 2.5 });
    const ryRoof = H_MAIN - 0.52;
    if (sb && sb.pw > 2 && sb.pd > 2) {
      const mFr = frame(sb.cx, sb.cz, sb.ang);
      const pL = Math.min(13.5, Math.max(5.5, sb.pw * 0.48));
      const pW = Math.min(8.2,  Math.max(4.2, sb.pd * 0.46));
      const pu = Math.max(-(sb.pw * 0.5 - pL * 0.5), Math.min(sb.pw * 0.5 - pL * 0.5, -1.5));
      const pv = Math.max(-(sb.pd * 0.5 - pW * 0.5), Math.min(sb.pd * 0.5 - pW * 0.5, +1.2));
      LMK.put(matHospWht,  box(mFr, pu, pv, ryRoof - 0.20, pL, 2.65, pW), fid);
      LMK.put(matDark,     box(mFr, pu, pv, ryRoof + 0.75, pL + 0.10, 1.30, pW * 0.72), fid);
      LMK.put(matHospGrey, box(mFr, pu, pv, ryRoof + 2.45, pL + 0.50, 0.34, pW + 0.50), fid);
      for (const cv of [-1.8, +1.8]) {
        const cu = Math.min(sb.pw * 0.5 - 2.0, pu + pL * 0.5 + 3.2);
        const [hx, hz] = mFr.P(cu, cv);
        if (Math.hypot(hx - rotCx, hz - rotCz) > rotR + 1.2) {
          LMK.put(matSilver, box(mFr, cu, cv, ryRoof - 0.05, 2.4, 1.25, 1.8), fid);
          LMK.put(matDark,   cyl(hx, hz, ryRoof + 1.18, 0.26, 0.58, 0.58, 12), fid);
        }
      }
      for (const mu of [-pL * 0.34, +pL * 0.34]) {
        const [mx, mz] = mFr.P(pu + mu, pv + pW * 0.32);
        LMK.put(matDark,   cyl(mx, mz, ryRoof + 2.75, 0.55, 0.22, 0.26, 8), fid);
        LMK.put(matSilver, cyl(mx, mz, ryRoof + 3.30, 5.40, 0.06, 0.12, 8), fid);
      }
    }
    for (const [vx, vz] of [[rotCx + 3.4, rotCz - 2.8], [rotCx - 2.6, rotCz + 3.2]]) {
      LMK.put(matHospWht, cyl(vx, vz, H_MAIN + 0.84, 1.05, 1.15, 1.15, 16), fid);
      LMK.put(matSilver,  cyl(vx, vz, H_MAIN + 1.89, 0.26, 0.86, 1.08, 16), fid);
    }

    /* 4) Oval Landscaped Forecourt Island strictly inside OSM driveway loop w456939880 (~16 m N of North facade) */
    {
      const ix = rotCx - 16.05, iz = rotCz - 24.0; // -1228.8, 3826.0 -> centered strictly inside w456939880 loop!
      const kerbG = new THREE.CylinderGeometry(3.75, 3.92, 0.26, 24).scale(1.12, 1, 0.90).translate(ix, 0.05, iz);
      const turfG = new THREE.CylinderGeometry(3.25, 3.58, 0.24, 24).scale(1.12, 1, 0.90).translate(ix, 0.20, iz);
      LMK.put(matHospKerb, kerbG, fid);
      LMK.put(matHospTurf, turfG, fid);
      registerParcelExclusion(ctx, ix, iz, 4.4, 3.6, 0, 'rsj_forecourt_island');
      const shrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);
      for (const [sx, sz, sSc] of [[-2.0, -0.4, 1.1], [2.0, 0.4, 1.1], [-0.4, -1.7, 1.0], [0.4, 1.7, 1.0], [-1.3, 1.3, 0.95], [1.3, -1.3, 0.95]]) {
        shrubs.push([ix + sx, 0.30, iz + sz, (sx + sz) * 0.9, 0.86 * sSc, 0.65 * sSc, 0.86 * sSc, 0.18, 0.52, 0.20, 'shrub']);
      }
      const exTrees = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
      exTrees.push([ix - 0.8, iz + 0.3, 'palem', 0.68, 0.45, 2, 0.24]);
      exTrees.push([ix + 1.0, iz - 0.4, 'palem', 0.58, 0.45, 2, 0.24]);
    }

    /* 5) Jl. Garnisun Corner Entrance Monument Wall (RS JAKARTA), Pylon Totem & Guardhouse
          Placed strictly inside triangular corner lawn (~10.1 m west of Jl. Garnisun centerline, zero road overlap!) */
    {
      const gx = rotCx - 2.75, gz = rotCz - 34.5; // -1215.5, 3815.5
      const gFr = frame(gx, gz, Math.PI + 0.65); // +u along curb, +v strictly NE toward Jl. Garnisun approach
      registerParcelExclusion(ctx, gx, gz, 4.8, 3.2, Math.PI + 0.65, 'rsj_gate_monument');
      // Beige stone monument wall + dark coping + crisp 'RS JAKARTA' wordmark
      LMK.put(matHospGrey,  box(gFr, -0.5, 0, -0.15, 5.2, 0.32, 0.82), fid);
      LMK.put(matHospStone, box(gFr, -0.5, 0,  0.17, 4.9, 1.85, 0.62), fid);
      LMK.put(matDark,      box(gFr, -0.5, 0,  2.02, 5.05, 0.14, 0.68), fid);
      mountLogoOnFrame(ctx, gFr, -0.5, +0.34, 1.20, 3.85, 0.82, 0, logoRsjGate, { mat: matHospStone, depth: 0.14, fid });
      // Signature warm-amber + IGD-red vertical hospital totem beside monument wall
      LMK.put(matDark,      box(gFr, 2.85, 0.18, -0.15, 1.15, 0.38, 0.52), fid);
      LMK.put(matHospAmber, box(gFr, 2.85, 0.18,  0.23, 1.05, 3.65, 0.42), fid);
      LMK.put(matHospRed,   box(gFr, 2.85, 0.18,  2.95, 1.08, 0.88, 0.44), fid);
      LMK.put(matHospWht,   box(gFr, 2.85, 0.18,  3.83, 1.05, 0.62, 0.42), fid);
      // Compact security pos satpam tucked cleanly behind monument
      LMK.put(matHospWht,   box(gFr, -1.0, -1.75, -0.12, 2.4, 2.65, 2.0), fid);
      LMK.put(matDark,      box(gFr, -1.0, -1.75,  2.53, 2.8, 0.24, 2.4), fid);
    }
  });

  addDet('w485074669', ({ fid, cx, cz, ring }) => {
    const H = 120;
    LMK.put(matHospWht,  ext([scaleR(ring, 0.98)], -0.15, 16.0), fid);
    LMK.put(matHospBluG, ext([scaleR(ring, 0.93)], 16.0, H - 5.0), fid);
    for (let y = 20.0; y <= H - 7.0; y += 6.4) LMK.put(matHospWht, ext([scaleR(ring, 0.955)], y, y + 1.05), fid);
    LMK.put(matHospWht, hollowRim(ring, H - 5.2, H + 2.4, 0.96, 0.87), fid);
    LMK.put(matRoofDk,  ext([scaleR(ring, 0.87)], H - 1.5, H + 0.6), fid);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.96), cx, cz, -1, 0, H - 1.8, 18, 4.6, logoSiloam, {
      backing: { mat: matHospWht, depth: 0.42, fid }, label: 'Siloam Hospitals MRCCC',
    });
  });

  /* =========================================================================
     PLAZA SENTRAL SUDIRMAN (w120834545 — 80 m, 1:1 VERIFIED SV Apr 2025!)
     Aqua-teal reflective curtain-wall glass slab + crisp silver mullion grid +
     iconic solid white SW end service wall with dark framed vertical digital LED billboard +
     silver porte-cochere with 3D PLAZA SENTRAL lettering + full rooftop MEP/BMU!
     ========================================================================= */
  {
    const matPsAquaG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x3b7d8e, roughness: 0.05, metalness: 0.24, ...w1PO }), 'psAqG', { floorH: 3.7, bayW: 1.85, envBoost: 2.18, nightLit: 1.38 });
    const matPsLedSc = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x162436, roughness: 0.08, metalness: 0.16, ...w1PO }), 'psLedG', { floorH: 14.0, bayW: 12.0, envBoost: 1.65, nightLit: 1.85 });
    const matPs3dBlu = mk3DChannelMat(patch, rep, 'ps3dB', 0x124c94, 'vec3(0.36, 0.78, 1.55)', { dayGlow: 0.18, nightGlow: 1.75 });
    const matPs3dWht = mk3DChannelMat(patch, rep, 'ps3dW', 0xf4f7fa, 'vec3(1.25, 1.30, 1.38)', { dayGlow: 0.16, nightGlow: 1.75 });

    addDet('w120834545', ({ fid, cx, cz, ring }) => {
      const H = 80.0;
      const rf = rectFrameOf(ring, [1, -1]); // +u = NE along Jl. Sudirman, -v = NW facing Jl. Sudirman!
      const outerR = safeInset(ring, 0.12) || ring;
      const glassR = safeInset(ring, 0.36) || scaleR(ring, 0.96);

      /* 1) Grounded Granite Base + Recessed Glazed Lobby + Sleek Silver Porte-Cochere facing Jl. Sudirman */
      LMK.put(matAndesite, ext([ring], -0.15, 1.4), fid);
      LMK.put(matPsAquaG,  ext([glassR], 1.4, H - 2.6), fid);
      LMK.put(matSilver,   ext([outerR], 7.4, 8.6), fid);
      /* Crisp tight horizontal silver spandrels + vertical curtain-wall mullions along all real edges */
      for (let y = 11.4; y <= H - 3.6; y += 3.7) {
        LMK.put(matSilver, ext([outerR], y, y + 0.38), fid);
      }
      for (const e of edges(outerR, 4.0)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outV = ((mx - cx) * e.fr.v[0] + (mz - cz) * e.fr.v[1] >= 0) ? 1 : -1;
        const nM = Math.max(2, Math.floor(e.l / 4.2));
        for (let k = 1; k < nM; k++) {
          LMK.put(matSilver, box(e.fr, (k / nM) * e.l, outV * 0.08, 8.2, 0.26, H - 10.6, 0.34), fid);
        }
      }

      /* 2) Iconic Solid White-Silver SW Service End-Wall Core + Giant Framed Vertical Digital LED Billboard (SV Apr 2025!) */
      const swU = -rf.hL + 3.2;
      LMK.put(matPoldaWht, box(rf, swU, 0, -0.15, 6.8, H + 1.15, rf.W * 0.84), fid);
      LMK.put(matDark,     box(rf, swU - 3.65, 0, 14.0, 0.72, 34.0, Math.min(20.0, rf.W * 0.58)), fid);
      LMK.put(matPsLedSc,  box(rf, swU - 4.04, 0, 15.0, 0.24, 32.0, Math.min(18.6, rf.W * 0.54)), fid);

      /* 3) Silver Entrance Canopy & 3D PLAZA SENTRAL Signage facing Jl. Sudirman (-v) */
      LMK.put(matSilver, box(rf, 4.0, -(rf.hW + 3.4), 4.8, 18.0, 0.65, 7.2), fid);
      for (const du of [-3.5, 11.5]) LMK.put(matSilver, cyl(...rf.P(du, -(rf.hW + 6.4)), -0.15, 5.0, 0.32, 0.28, 8), fid);
      const [pxS, pzS] = rf.P(4.0, -(rf.hW + 7.12));
      put3DText(LMK, matPs3dBlu, 'PLAZA SENTRAL', pxS, 5.55, pzS, -rf.v[0], -rf.v[1], 0.92, 0.20, fid, 0.14, 0.10);
      const [cxS, czS] = rf.P(4.0, -(rf.hW + 0.16));
      put3DText(LMK, matPs3dWht, 'PLAZA SENTRAL', cxS, H - 3.0, czS, -rf.v[0], -rf.v[1], 1.75, 0.34, fid, 0.12, 0.12);

      /* 4) Fifth-Facade Rooftop: Capped Parapet, Dark Roof Deck, Screened Chiller Yard, Elevator Penthouse & BMU Rail! */
      const ry = putCleanRoof(ring, H, matPoldaWht, matRoofDk, fid, 1.35, 1.45, 0.0);
      const rb = safeRoofBox(safeInset(ring, 1.6) || scaleR(ring, 0.86), { margin: 1.4, maxW: 24.0, maxD: 16.0 });
      if (rb && rb.pw >= 7.0 && rb.pd >= 5.0) {
        const rFr = frame(rb.cx, rb.cz, rb.ang);
        buildLouveredMepYard(LMK, ctx.LK, rFr, { u: -rb.pw * 0.10, v: 0, w: rb.pw * 0.68, d: rb.pd * 0.72, h: 3.1, yRoof: ry },
          { pad: matRoofDk, screen: matSilver, dark: matDark, pipe: matPoldaWht }, fid);
        LMK.put(matPoldaWht, box(rFr, rb.pw * 0.30, 0, ry, Math.min(7.5, rb.pw * 0.24), 3.6, Math.min(9.0, rb.pd * 0.62)), fid);
      }
      buildBmuAndRoofSafety(LMK, ctx.LK, ring, ry, { inset: 2.1, withCrane: true, withBeacons: true, beaconH: 2.6 },
        { steel: matSilver, dark: matDark }, fid);
    });

    /* PLAZA SENTRAL ANNEX · KEMBANG GOELA COLONIAL TERRACOTTA PAVILION (w120834555 — VERIFIED Sat 2026!) */
    addDet('w120834555', ({ fid, cx, cz, ring, o }) => {
      const H = 13.5;
      const rf = rectFrameOf(ring, [1, -1]);
      LMK.put(matAndesite,   ext([ring], -0.15, 1.2), fid);
      LMK.put(matSulCream,   ext([safeInset(ring, 0.18) || ring], 1.2, H - 0.6), fid);
      LMK.put(matSulBronzeG, ext([safeInset(ring, 0.72) || scaleR(ring, 0.94)], 2.2, H - 1.6), fid);
      for (let y = 5.0; y <= H - 2.0; y += 3.8) {
        LMK.put(matSulCream, ext([safeInset(ring, 0.12) || ring], y, y + 0.85), fid);
      }
      for (const e of edges(ring, 6.0)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outV = ((mx - cx) * e.fr.v[0] + (mz - cz) * e.fr.v[1] >= 0) ? 1 : -1;
        const nP = Math.max(3, Math.floor(e.l / 5.4));
        for (let k = 0; k <= nP; k++) {
          LMK.put(matSulCream, box(e.fr, (k / nP) * e.l, outV * 0.08, 1.2, 0.66, H - 1.8, 0.72), fid);
        }
      }
      /* Signature Hipped Terracotta Clay-Tile Roof + Clerestory Lantern matching 2026 Satellite! */
      LMK.put(matSulCream,  ext([ring], H - 0.8, H + 0.35), fid);
      LMK.put(matPoldaRoof, polyLimasan(ring, H + 0.30, 5.2, 0.45, Math.min(7.5, Math.min(o.L, o.W) * 0.24), 4), fid);
      LMK.put(matSulCream,  box(rf, 0, 0, H + 4.4, Math.min(18.0, rf.L * 0.42), 1.6, Math.min(10.0, rf.W * 0.30)), fid);
      LMK.put(matPoldaRoof, box(rf, 0, 0, H + 6.0, Math.min(19.2, rf.L * 0.45), 0.45, Math.min(11.2, rf.W * 0.34)), fid);
    });
  }

  addDet('w122152135', ({ fid, ring }) => {
    const H = 18.0;
    LMK.put(matAndesite,   ext([ring], -0.15, 1.2), fid);
    LMK.put(matSulCream,   ext([safeInset(ring, 0.16) || ring], 1.2, H - 1.4), fid);
    LMK.put(matSulBronzeG, ext([safeInset(ring, 0.65) || scaleR(ring, 0.94)], 2.2, H - 2.0), fid);
    for (let y = 5.0; y <= H - 2.4; y += 3.8) LMK.put(matSulCream, ext([safeInset(ring, 0.12) || ring], y, y + 0.85), fid);
    const ry = putCleanRoof(ring, H, matSulCream, matRoofDk, fid, 1.05, 1.25, 0.0);
    const sb = safeRoofBox(safeInset(ring, 1.5) || scaleR(ring, 0.86), { margin: 1.5 });
    if (sb && sb.pw >= 5.0 && sb.pd >= 4.0) {
      const rFr = frame(sb.cx, sb.cz, sb.ang);
      buildLouveredMepYard(LMK, ctx.LK, rFr, { u: 0, v: 0, w: sb.pw * 0.65, d: sb.pd * 0.60, h: 2.2, yRoof: ry },
        { pad: matRoofDk, screen: matSilver, dark: matDark, pipe: matPoldaWht }, fid);
    }
  });

  /* =========================================================================
     4) SE QUADRANT & SCBD EDGE: ARYADUTA SUITES SEMANGGI, CROWNE PLAZA / ARTOTEL,
        THE TOWER (211 m), THE NEWTON 2 (147 m), MENARA MULIA, MENARA MANDIRI 1-2
     ========================================================================= */
  for (const [id, H, hasLogo] of [['w1188471214', 160, true], ['w1188471215', 140, false], ['w1188471216', 88, false]]) {
    addDet(id, ({ fid, cx, cz, ring }) => {
      LMK.put(matSulCream,   ext([scaleR(ring, 0.98)], -0.15, 16.0), fid);
      LMK.put(matSulBronzeG, ext([scaleR(ring, 0.90)], 16.0, H - 5.0), fid);
      for (let y = 19.5; y <= H - 6.0; y += 5.0) LMK.put(matSulCream, ext([scaleR(ring, 0.952)], y, y + 1.15), fid);
      LMK.put(w1Champ,   hollowRim(ring, H - 5.2, H + 2.6, 0.96, 0.86), fid);
      LMK.put(matRoofDk, ext([scaleR(ring, 0.86)], H - 1.5, H + 0.6), fid);
      if (hasLogo) {
        mountLogoFlushOnRing(ctx, scaleR(ring, 0.96), cx, cz, -1, 0, H - 1.6, 18, 4.4, logoAryaduta, {
          backing: { mat: matDark, depth: 0.42, fid }, label: 'Aryaduta Suites Semanggi',
        });
      }
    });
  }

  /* w1188471210 & w1188471211 (Mangkuluhur ARTOTEL Suites & Podium) built above in photo-verified block */

  addDet('w120840857', ({ fid, ring }) => {
    /* THE TOWER (211 m) */
    const H = 211;
    LMK.put(matDark,       ext([scaleR(ring, 0.98)], -0.15, 18.0), fid);
    LMK.put(matPoldaBlueG, ext([scaleR(ring, 0.92)], 18.0, H - 6.0), fid);
    for (let y = 26.0; y <= H - 8.0; y += 8.6) LMK.put(matSilver, ext([scaleR(ring, 0.935)], y, y + 0.50), fid);
    LMK.put(matSilver, hollowRim(ring, H - 6.2, H + 2.4, 0.94, 0.86), fid);
    LMK.put(matRoofDk, ext([scaleR(ring, 0.86)], H - 1.5, H + 0.6), fid);
  });

  addDet('w484672660', ({ fid, ring }) => {
    /* THE NEWTON 2 (147 m) */
    const H = 147;
    LMK.put(matPoldaWht,   ext([scaleR(ring, 0.98)], -0.15, 14.0), fid);
    LMK.put(matPoldaBlueG, ext([scaleR(ring, 0.90)], 14.0, H - 4.0), fid);
    for (let y = 18.0; y <= H - 5.0; y += 5.4) LMK.put(matPoldaWht, ext([scaleR(ring, 0.95)], y, y + 1.05), fid);
    LMK.put(matPoldaWht, hollowRim(ring, H - 4.2, H + 2.0, 0.96, 0.86), fid);
    LMK.put(matRoofDk,   ext([scaleR(ring, 0.86)], H - 1.5, H + 0.6), fid);
  });

  addDet('w482128635', ({ fid, ring, f, o }) => {
    /* MENARA MULIA (116 m twin towers over Gatot Subroto podium) */
    LMK.put(matSulCream, ext([scaleR(ring, 0.98)], -0.15, 16.0), fid);
    const L = Math.max(48, o.L * 0.78), W = Math.max(36, o.W * 0.44);
    for (const du of [-L * 0.25, +L * 0.25]) {
      LMK.put(matHospBluG, box(f, du, 0, 16.0, L * 0.40, 98.0, W), fid);
      for (let y = 24.0; y <= 110.0; y += 9.2) LMK.put(matSilver, box(f, du, 0, y, L * 0.41, 0.55, W + 0.6), fid);
      LMK.put(matSilver, box(f, du, 0, 114.0, L * 0.42, 3.2, W + 0.8), fid);
    }
  });

  const matMan3DBlue = mk3DChannelMat(patch, rep, 'man3DB', 0x08387c, 'vec3(0.42, 0.88, 1.55)', { dayGlow: 0.18, nightGlow: 1.55 });
  const matMan3DGold = mk3DChannelMat(patch, rep, 'man3DG', 0xf4bc24, 'vec3(1.58, 1.20, 0.32)', { dayGlow: 0.22, nightGlow: 1.65 });
  for (const [id, isNorth] of [['w113880139', true], ['w656621434', false]]) {
    /* MENARA MANDIRI 1 & 2 (124 m — iconic navy-glass & champagne-crown twin towers with open recessed podium glazing & full roofscape MEP/BMU!) */
    addDet(id, ({ fid, cx, cz, ring }) => {
      const H = 124;
      const mqProps = createJakartaUrbanProps(ctx);
      const rfM = rectFrameOf(ring);
      /* Open recessed lobby colonnade podium (eliminates solid buried-glass silver block!) */
      LMK.put(matAndesite,   ext([ring], -0.15, 1.35), fid);
      LMK.put(matPoldaBlueG, ext([safeInset(ring, 0.65)], 1.35, 16.0), fid);
      LMK.put(matSilver,     ext([scaleR(ring, 0.98)], 14.6, 16.4), fid);
      for (const e of edges(ring, 8)) {
        const nP = Math.max(3, Math.floor(e.l / 6.2));
        for (let k = 0; k <= nP; k++) LMK.put(matSilver, box(e.fr, (k / nP) * e.l, -0.22, 1.35, 0.72, 13.6, 0.78), fid);
      }
      LMK.put(matPoldaBlueG, ext([scaleR(ring, 0.92)], 16.0, H - 5.0), fid);
      for (let y = 22.0; y <= H - 7.0; y += 8.0) LMK.put(matSilver, ext([scaleR(ring, 0.938)], y, y + 0.65), fid);
      LMK.put(w1Champ,   hollowRim(ring, H - 5.2, H + 2.2, 0.95, 0.86), fid);
      LMK.put(matRoofDk, ext([scaleR(ring, 0.86)], H - 1.5, H + 0.6), fid);
      /* Full rooftop screened chiller yard + BMU maintenance track (eliminates bare empty dark-grey roof slabs!) */
      const rbM = safeRoofBox(scaleR(ring, 0.84), { margin: 1.4, maxW: 24.0, maxD: 16.0 });
      if (rbM && rbM.pw >= 8 && rbM.pd >= 6) {
        mqProps.putRoofMepYard(rbM.cx, rbM.cz, rbM.ang, H + 0.64, rbM.pw * 0.86, rbM.pd * 0.84, { screenMat: w1Champ, screenH: 2.8, fid });
        mqProps.putRoofMaintenanceWalkway(rbM.cx, rbM.cz, rbM.ang, H + 0.62, rbM.pw + 3.4, rbM.pd + 3.2, { withBmuArm: true, fid });
      }
      LMK.put(spireM, cyl(cx + Math.cos(rfM.a) * 6.0, cz + Math.sin(rfM.a) * 6.0, H + 2.4, 8.5, 0.14, 0.04, 6), fid);
      /* Bold TRUE 3D extruded "mandiri" crown lettering + golden wave ribbon mounted flush on full-scale outer crown ring (all 4 faces, BOTH towers!) */
      for (const [dx, dz] of [[-0.54, -0.84], [0.54, 0.84], [-0.84, 0.54], [0.84, -0.54]]) {
        const mM = put3DTextOnRing(LMK, edges, matMan3DBlue, 'mandiri', ring, cx, cz, dx, dz, H - 4.3, 4.1, 0.68, fid, {
          wallOff: 0.18, embed: 0.22, track: 0.10,
        });
        if (mM) {
          const angW = Math.atan2(-mM.ox, mM.oz);
          const fRib = frame(mM.wx + mM.ox * 0.02, mM.wz + mM.oz * 0.02, angW);
          LMK.put(matHospWht,   box(fRib, 0, 0, H - 4.90, mM.wOut + 2.6, 6.2, 0.50), fid);
          LMK.put(matMan3DGold, box(fRib, 0, 0, H + 0.25, mM.wOut + 1.8, 0.86, 0.72), fid);
        }
      }
      if (isNorth) {
        mountLogoFlushOnRing(ctx, scaleR(ring, 0.985), cx, cz, -0.54, -0.84, 15.2, 14.0, 3.2, logoMandiri, {
          backing: { mat: matDark, depth: 0.36, fid }, label: 'Menara Mandiri SCBD North',
        });
      }
    });
  }

  /* =========================================================================
     4B) PERIMETER SEMANGGI CURATED BUILDINGS (ZERO GENERIC PLACEHOLDER BOXES!)
     ========================================================================= */
  for (const [id, H, isGov] of [
    ['w481949841', 40.0, false], ['w481949843', 28.0, false], ['w481949844', 15.0, false],
    ['w228320887', 11.5, true],  ['w495584037', 8.0, false],
  ]) {
    addDet(id, ({ fid, ring, o }) => {
      const mWall = isGov ? matPoldaWht : matSulCream;
      const mGlass = isGov ? matPoldaBlueG : matSulBronzeG;
      LMK.put(matAndesite, ext([safeInset(ring, 0.06) || ring], -0.15, 1.4), fid);
      LMK.put(mGlass,      ext([safeInset(ring, 0.72) || ring], 1.2, H - 1.4), fid);
      for (let y = 3.8; y <= H - 2.0; y += 3.8) {
        LMK.put(mWall, ext([safeInset(ring, 0.16) || ring], y, y + 0.92), fid);
      }
      for (const e of edges(ring, 6.0)) {
        const nP = Math.max(2, Math.floor(e.l / 5.4));
        for (let k = 0; k <= nP; k++) LMK.put(mWall, box(e.fr, (k / nP) * e.l, -0.22, 1.2, 0.62, H - 2.4, 0.68), fid);
      }
      if (isGov) {
        LMK.put(matPoldaWht,  ext([safeInset(ring, 0.10) || ring], H - 1.6, H + 0.3), fid);
        LMK.put(matPoldaRoof, polyLimasan(ring, H + 0.25, 3.2, 0.35, Math.min(5.4, Math.min(o.L, o.W) * 0.22), 4), fid);
      } else {
        const ry = putCleanRoof(ring, H, mWall, matRoofDk, fid, 1.05, 1.25, 0.0);
        const sb = safeRoofBox(ring, { margin: 2.0 });
        if (sb && sb.pw >= 4.0 && sb.pd >= 3.5) {
          const rFr = frame(sb.cx, sb.cz, sb.ang);
          LMK.put(matSilver, box(rFr, 0, 0, ry, Math.min(8.5, sb.pw * 0.56), 1.9, Math.min(5.5, sb.pd * 0.52)), fid);
          LMK.put(matDark,   box(rFr, 0, 0, ry + 1.9, Math.min(7.8, sb.pw * 0.50), 0.18, Math.min(4.8, sb.pd * 0.46)), fid);
        }
      }
    });
  }

  /* =========================================================================
     5) TAMAN SEMANGGI 4-QUADRANT WSUD LANDSCAPE ARCHITECTURE & SULTAN PARKING LOTS
        Verified 1:1 Google Maps Satellite (step_241), Street View (step_292, step_334_shot_1) & Aerial Drone (step_113_shot_3):
        - Sculpted emerald cloverleaf lawns + red interlocking-brick perimeter & circular paths
        - Raised red-curbed Canna/Hymenocallis & golden groundcover ornamental beds
        - WSUD stone-coped retention ponds, curved teak benches, warm bollard lamps & night perimeter uplights
        - Fully detailed Sultan Hotel Parking Lots (w458624454 & w458624519) with crisp stalls, islands, cars & gatehouse!
     ========================================================================= */
  {
    const fidSP = addFeat('m', { id: 'semanggi_park_plazas', n: 'Taman Semanggi · Lanskap WSUD & Jalur Pejalan Kaki', t: 'park', h: 4 }, [-1665, 3960], 14);
    const matSemBrickP = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa24136, roughness: 0.78, metalness: 0.02 }), 'semPBrk', { scale: 0.44, wetK: 0.20 });
    const matSemLawn   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.88, metalness: 0.01 }), 'semPLwn', { scale: 0.48, wetK: 0.14 });
    const matSemPond   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e5c52, roughness: 0.14, metalness: 0.18 }), 'semPPnd', { scale: 0.30, wetK: 0.08 });
    const matSemAsph   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.84, metalness: 0.04 }), 'semPAsph', { scale: 0.46, wetK: 0.22 });
    const matCarPaintA = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.30, metalness: 0.48 }), 'semCarA',  { scale: 0.30, wetK: 0.14 });
    const matCarPaintB = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2a313b, roughness: 0.28, metalness: 0.52 }), 'semCarB',  { scale: 0.30, wetK: 0.14 });
    const matCarPaintC = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8b2824, roughness: 0.32, metalness: 0.46 }), 'semCarC',  { scale: 0.30, wetK: 0.14 });
    const shrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);
    const exTrees = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);

    /* Full-petal sub-grade emerald turf under-carpet for North & South petals (y=0.005..0.065 m, strictly 0.20..0.45 m BELOW all roads & curbs!)
       Eliminates raw bare grey ground blotches where OSM omitted t=fo forest polygons inside the N & S cloverleaf loops! */
    for (const [cxG, czG, rG] of [[-1651.0, 3866.5, 45.5], [-1690.3, 4044.3, 45.5]]) {
      LMK.put(matSemLawn, cyl(cxG, czG, 0.005, 0.06, rG, rG + 1.0, 36), fidSP);
    }

    /* Exact mathematically verified 100% road-clear WSUD pockets inside all 4 Semanggi cloverleaf petals (4.7..6.7 m margin from EVERY ramp & inner S-curve bypass!)
       Base turf kept at y=0.02..0.14 m (strictly below 0.51 m asphalt!) -> ZERO road clipping, ZERO bare grey blotches! */
    const petals = [
      { cx: -1769.0, cz: 3965.0, r: 15.2, name: 'W' }, // West petal south pocket (maxClear=20.6m from w592542456)
      { cx: -1633.0, cz: 3864.0, r: 16.5, name: 'N' }, // North petal east pocket (maxClear=23.2m from w28138314)
      { cx: -1585.0, cz: 3949.0, r: 14.8, name: 'E' }, // East petal north pocket (maxClear=19.7m from w551564890)
      { cx: -1708.0, cz: 4051.0, r: 15.2, name: 'S' }, // South petal west pocket (maxClear=20.4m from w11669062)
    ];
    for (let pi = 0; pi < petals.length; pi++) {
      const { cx: px, cz: pz, r } = petals[pi];
      /* Sculpted emerald lawn terrace strictly inside road-clear pocket + red interlocking-brick circular walkway & central stone WSUD bioswale pond */
      LMK.put(matSemLawn,   cyl(px, pz, 0.02, 0.12, r, r + 1.2, 28), fidSP);
      LMK.put(matSemBrickP, new THREE.TorusGeometry(r * 0.68, 1.10, 6, 32).scale(1, 1, 0.10).rotateX(Math.PI * 0.5).translate(px, 0.15, pz), fidSP);
      /* Central WSUD stone-coped retention pond / reflective water garden */
      LMK.put(stoneLM,      cyl(px, pz, 0.14, 0.22, 6.2, 6.6, 24), fidSP);
      LMK.put(matSemPond,   cyl(px, pz, 0.24, 0.14, 5.5, 5.5, 24), fidSP);
      LMK.put(stoneLM,      cyl(px, pz, 0.28, 0.34, 1.75, 1.95, 16), fidSP);
      LMK.put(matWarmLed,   new THREE.TorusGeometry(1.70, 0.14, 6, 16).rotateX(Math.PI * 0.5).translate(px, 0.64, pz), fidSP);
      /* Radial red-curbed Canna/Hymenocallis & golden groundcover planting beds + benches + warm bollard & perimeter uplights (step_334_shot_1!) */
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + pi * 0.35;
        const rx = px + Math.cos(a) * (r * 0.54), rz = pz + Math.sin(a) * (r * 0.54);
        const frP = frame(rx, rz, a + Math.PI * 0.5);
        if (k % 2 === 0) {
          LMK.put(matSemBrickP, box(frP, 0, 0, 0.15, 3.4, 0.28, 1.65), fidSP);
          shrubs.push([rx, 0.42, rz, a, 1.65, 0.80, 1.15, 0.22, 0.54, 0.20, 'shrub']);
          shrubs.push([rx + Math.cos(a) * 0.45, 0.38, rz + Math.sin(a) * 0.45, a + 0.6, 1.05, 0.50, 0.88, 0.72, 0.68, 0.18, 'shrub']);
        } else {
          LMK.put(woodLM,       box(frP, 0, 0, 0.20, 2.2, 0.44, 0.64), fidSP);
          LMK.put(matDark,      box(frP, 0, -0.24, 0.48, 2.1, 0.32, 0.08), fidSP);
        }
        /* Warm pathway bollard lamps & outer petal perimeter night uplights (step_117_shot_3!) */
        const lx = px + Math.cos(a + 0.39) * (r * 0.78), lz = pz + Math.sin(a + 0.39) * (r * 0.78);
        LMK.put(matDark,    cyl(lx, lz, 0.14, 3.3, 0.08, 0.06, 6), fidSP);
        LMK.put(matWarmLed, new THREE.SphereGeometry(0.22, 8, 6).translate(lx, 3.52, lz), fidSP);
        const ux = px + Math.cos(a) * (r * 0.94), uz = pz + Math.sin(a) * (r * 0.94);
        LMK.put(matWarmLed, cyl(ux, uz, 0.15, 0.14, 0.34, 0.34, 8), fidSP);
      }
      /* Slender royal palms strictly inside the safe inner ring (12+ m away from ALL elevated ramps & cloverleaf decks!) */
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + pi * 0.5 + 0.4;
        const tx = px + Math.cos(a) * (r * 0.50), tz = pz + Math.sin(a) * (r * 0.50);
        if (!window.__elevDeckAt?.(tx, tz, 6.0)) {
          exTrees.push([tx, tz, 'palem', 0.88 + (k % 2) * 0.12, 0.40, 2, 0.28]);
        }
      }
    }

    /* Secondary road-clear floral bioswale garden pockets on the opposite side of each S-curve bypass (3.4..3.9 m road clearance!) */
    const secPockets = [
      { cx: -1767.0, cz: 3920.0, r: 10.6 }, // W north pocket (maxClear=14.8m)
      { cx: -1705.0, cz: 3820.0, r: 10.8 }, // N west pocket  (maxClear=15.0m)
      { cx: -1577.0, cz: 3998.0, r: 11.2 }, // E south pocket (maxClear=15.7m)
      { cx: -1640.0, cz: 4095.0, r: 10.2 }, // S east pocket  (maxClear=14.2m)
    ];
    for (let si = 0; si < secPockets.length; si++) {
      const { cx: sx, cz: sz, r } = secPockets[si];
      LMK.put(matSemLawn,   cyl(sx, sz, 0.02, 0.11, r, r + 0.9, 22), fidSP);
      LMK.put(matSemBrickP, new THREE.TorusGeometry(r * 0.58, 0.82, 6, 24).scale(1, 1, 0.10).rotateX(Math.PI * 0.5).translate(sx, 0.14, sz), fidSP);
      LMK.put(stoneLM,      cyl(sx, sz, 0.13, 0.24, 2.8, 3.0, 16), fidSP);
      shrubs.push([sx, 0.36, sz, si * 0.7, 2.6, 1.05, 2.4, 0.22, 0.56, 0.22, 'shrub']);
      shrubs.push([sx + 0.5, 0.52, sz - 0.4, si * 0.9, 1.35, 0.58, 1.25, 0.86, 0.26, 0.36, 'shrub']); // Bougainvillea magenta-coral accent
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + si * 0.4;
        const bx = sx + Math.cos(a) * (r * 0.74), bz = sz + Math.sin(a) * (r * 0.74);
        LMK.put(matDark,    cyl(bx, bz, 0.12, 2.4, 0.07, 0.05, 6), fidSP);
        LMK.put(matWarmLed, new THREE.SphereGeometry(0.18, 8, 6).translate(bx, 2.58, bz), fidSP);
        const fx = sx + Math.cos(a + 0.78) * (r * 0.48), fz = sz + Math.sin(a + 0.78) * (r * 0.48);
        shrubs.push([fx, 0.24, fz, a, 1.6, 0.62, 1.2, 0.82, 0.62, 0.18, 'shrub']);
      }
    }

    /* Detailed Sultan Hotel Resort Parking Lots (full 5/5 OSM polygon coverage for w458624454 & w458624519 — ZERO bare grey triangles!) */
    const putParkedLot = (cx, cz, ang, L, W, nCols) => {
      const fP = frame(cx, cz, ang);
      registerParcelExclusion(ctx, cx, cz, L * 0.54, W * 0.54, ang, 'sultan_park');
      LMK.put(matSemAsph,  box(fP, 0, 0, -0.04, L, 0.20, W), fidSP);
      /* White perimeter kanstin curb + landscaped palm & shrub header island */
      LMK.put(matSulWhite, box(fP, 0, -(W * 0.5 - 0.25), 0.14, L, 0.22, 0.46), fidSP);
      LMK.put(matSulWhite, box(fP, 0, +(W * 0.5 - 0.25), 0.14, L, 0.22, 0.46), fidSP);
      LMK.put(matSemLawn,  box(fP, 0, 0, 0.16, L - 5.0, 0.20, 2.2), fidSP);
      /* Security pos satpam & striped barrier arm at lot entry */
      LMK.put(matSulWhite, box(fP, -L * 0.44, -W * 0.36, 0.14, 2.4, 2.55, 2.0), fidSP);
      LMK.put(matSulRoof,  box(fP, -L * 0.44, -W * 0.36, 2.68, 2.9, 0.32, 2.5), fidSP);
      const carMats = [matCarPaintA, matCarPaintB, matCarPaintC];
      const stepU = (L - 7.0) / Math.max(2, nCols);
      for (let i = 0; i < nCols; i++) {
        const u = -L * 0.5 + 3.8 + (i + 0.5) * stepU;
        for (const sv of [-1, 1]) {
          const vBay = sv * (W * 0.29);
          /* Crisp painted stall dividers & wheel stops */
          LMK.put(matSulWhite, box(fP, u - stepU * 0.5, vBay, 0.165, 0.14, 0.02, 4.4), fidSP);
          LMK.put(matAndesite, box(fP, u, sv * (W * 0.29 - sv * 1.8), 0.16, 1.80, 0.16, 0.20), fidSP);
          /* Deterministic realistic occupancy (~72%) with sculpted two-tier car bodies */
          if ((i * 7 + (sv > 0 ? 3 : 1)) % 11 !== 0) {
            const cm = carMats[(i + (sv > 0 ? 1 : 0)) % carMats.length];
            LMK.put(cm,          box(fP, u, vBay, 0.24, 1.78, 0.72, 4.05), fidSP);
            LMK.put(matDark,     box(fP, u, vBay - sv * 0.15, 0.94, 1.48, 0.54, 2.10), fidSP);
          }
        }
        if (i % 3 === 1) {
          const [ix, iz] = fP.P(u, 0);
          shrubs.push([ix, 0.36, iz, ang, 1.9, 0.72, 1.25, 0.22, 0.52, 0.20, 'shrub']);
          if (i % 6 === 1 && !window.__elevDeckAt?.(ix, iz, 5.0)) {
            exTrees.push([ix, iz, 'palem', 0.78, 0.40, 2, 0.26]);
          }
        }
      }
    };
    /* Verified 5/5 contained Sultan Hotel parking bays inside w458624454 (twin N-S bays) & w458624519 (3 stepped SW diagonal bays) */
    putParkedLot(-1874.0, 3922.0,  1.57, 34.0, 15.5, 10);
    putParkedLot(-1858.0, 3920.0,  1.57, 30.0, 14.5, 9);
    putParkedLot(-1888.0, 4018.0, -1.05, 34.0, 14.0, 10);
    putParkedLot(-1908.0, 4050.0, -0.89, 54.0, 18.5, 16);
    putParkedLot(-1944.0, 4096.0, -0.80, 34.0, 14.5, 10);
  }
}
