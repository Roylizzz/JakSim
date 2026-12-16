import { buildBni, initOppositePejompongan } from './pejompongan-junction.js';
import * as THREE from 'three';
import { put3DText } from './text-3d.js';
import { buildGpPlaza } from './manggala-gp.js';
import { pejomponganBpk } from './pejompongan-bpk.js';

/**
 * Curated architectural landmarks & environmental corridors surrounding Kompleks Parlemen DPR/MPR/DPD RI:
 * - BPK RI Headquarters Complex & Jl. Gatot Subroto Pejompongan Frontage (7 envelopes + planted verge)
 * - Kompas Gramedia Campus, Bentara Budaya Jakarta (Javanese Joglo), Apartemen Permata Senayan,
 *   Pasar Palmerah, & Jakarta Marriott Hotel Gelora (11 buildings + pyramidal-pier fence & terracotta walkway)
 * - DPR / Manggala Wanabakti / Stasiun Palmerah Infill (7 buildings + Plaza Ir. Soedjono Soerjo, pond & commuter bays)
 * - TVRI East Wings, GBK Arena, Tribun Lapangan Hoki GBK, Masjid Al-Manar & Senayan Park North (12 buildings + SPARK promenade)
 * - Jl. Gatot Subroto DPR Frontage (patterned brick sidewalk + Halte DPR-MPR I shelter) & corridor streetscape
 *
 * Zero new `patch()` shader keys; 100% shared `archSolidPBR`, `archGlassPBR`, `goldM`, `lampLM`, `lbGlow`, `matAndesite`, `tileM`, `woodLM`.
 * Every `own: true` entry is paired 1:1 with a traceable `addDet(...)` call below.
 */
export const DPR_SENAYAN_PALMERAH_CURATION = {
  /* ---- 1) BPK RI COMPLEX & PEJOMPONGAN GATOT SUBROTO NORTH (7) ---- */
  w626432196:  { n: 'Menara BNI Pejompongan', h: 120, lv: 31, st: 3, t: 'office', own: true, note: 'Menara kantor melengkung, podium parkir dengan lapangan dan ballroom. Tinggi model perkiraan.' },
  w500845414:  { n: 'Gedung Tower BPK RI (Badan Pemeriksa Keuangan)', h: 80, lv: 19, st: 3, t: 'government_office', own: true, note: '19 lantai di atas tanah (Laporan Tahunan BPK 2013). Kaca biru dengan layar vertikal, bilah horizontal pada sisi tenggara, papan nama dua baris. Tinggi estimasi.' },
  w500845415:  { n: 'Gedung Umar Wirahadikusumah · BPK RI', h: 44, lv: 11, st: 3, t: 'government_office', own: true, note: 'Gedung induk BPK RI. Sebelas lantai dengan sayap lebih rendah dan jendela gelap di balik kisi putih. Tinggi estimasi.' },
  w500845413:  { n: 'Gedung Arsip · BPK RI', h: 30.4, lv: 8, st: 3, t: 'government_office', own: true, note: 'Delapan lantai (Warta BPK, Mei 2012). Dak datar terang bertingkat; tinggi dan peralihan antarsayap ditaksir dari citra.' },
  w493554975:  { n: 'Menara Baru · BPK RI', h: 26.6, lv: 7, st: 3, t: 'government_office', own: true, note: 'Sayap bersudut dengan kisi tegak putih dan kaca gelap. Tujuh lantai dari peta, tinggi estimasi.' },
  w121243537:  { n: 'Masjid Baitul Hasib BPK RI', h: 19.4, lv: 2, st: 3, t: 'mosque', own: true, note: 'Dua lantai dengan tajug genteng bertingkat pada ruang utama dan serambi lebih rendah. Tinggi hingga puncak atap merupakan estimasi.' },
  w121687725:  { n: 'Gedung BNI · Gatot Subroto', h: 14, lv: 4, st: 3, t: 'commercial', own: true, note: 'Identitas bangunan dari OSM. Bentuk atap dan tinggi estimasi; status cabang belum terkonfirmasi.' },

  /* ---- 2) KOMPAS GRAMEDIA, BENTARA BUDAYA, PERMATA SENAYAN, PASAR PALMERAH & MARRIOTT GELORA (11) ---- */
  w487354382:  { n: 'Menara Kompas · Kompas Gramedia', h: 77.0, st: 3, t: 'office', own: true, note: 'Menara Kompas (Jl. Palmerah Selatan): menara kaca reflektif biru-perak ber-sirip vertikal ramping, mahkota miring terpahat, & huruf 3D MENARA KOMPAS.' },
  w155097920:  { n: 'Gedung KOMPAS Utama (Kampus Palmerah Selatan)', h: 16.0, st: 3, t: 'office', own: true, note: 'Gedung redaksi & kantor utama Kompas Gramedia (4 lantai): pita spandrel putih lebar, jendela biru navy menerus, susunan panel surya di dak gelap, & selasar genteng terakota bertiang biru.' },
  w155097921:  { n: 'Gedung KOMPAS Sayap Barat', h: 11.5, st: 3, t: 'office', own: true, note: 'Sayap barat kompleks redaksi & percetakan Kompas Gramedia ber-pita putih-biru dan parapet atap gelap rapi.' },
  w311793585:  { n: 'Bentara Budaya Jakarta (Joglo Kudus)', h: 11.5, st: 3, t: 'public', own: true, note: 'Lembaga kebudayaan Bentara Budaya Jakarta (Jl. Palmerah Selatan No. 17): pendopo Jawa beratap Joglo genteng terakota bertingkat curam, tiang kayu jati gelap, & halaman dinding batu.' },
  w311793589:  { n: 'Gedung Tribunnews · Kompas Gramedia', h: 11.5, st: 3, t: 'office', own: true, note: 'Gedung redaksi Tribunnews kawasan Kompas Gramedia Palmerah Selatan ber-fasad putih-biru modernis & dak MEP gelap.' },
  w487354381:  { n: 'Apartemen Permata Senayan', h: 84.0, st: 3, t: 'apartments', own: true, note: 'Menara hunian Apartemen Permata Senayan (24 lantai): fasad abu terang-biru ber-ritme balkon menjorok, podium teduh, & mahkota parapet rongga.' },
  w119919348:  { n: 'Pasar Palmerah (Perumda Pasar Jaya)', h: 17.5, st: 3, t: 'commercial', own: true, note: 'Gedung Pasar Palmerah 3 lantai: fasad biru muda-putih ber-kisi ventilasi pasar, atap pelana clerestory gelap bertingkat, kanopi bongkar-muat, & huruf 3D PASAR PALMERAH.' },
  w155110248:  { n: 'Perkantoran Karindra Palmerah', h: 11.5, st: 3, t: 'office', own: true, note: 'Gedung Perkantoran Karindra di koridor Palmerah Selatan ber-fasad krem-abu modernis & dak parapet gelap.' },
  w498704490:  { n: 'Gedung Kompas Gramedia Palmerah Selatan', h: 16.0, st: 3, t: 'office', own: true, note: 'Kompleks perkantoran & penerbitan Gramedia Palmerah Selatan (4 lantai) ber-grid spandrel terang, kaca gelap, & dak panel surya.' },
  w1389310797: { n: 'Jakarta Marriott Hotel Gelora · Palmerah', h: 105.0, st: 3, t: 'hotel', own: true, note: 'Menara hotel & residensial 28 lantai di Jl. Gelora V menghadap Stasiun Palmerah: fasad tirai kaca abu-perak vertikal, podium melengkung elegan, mahkota oval modern, & huruf 3D MARRIOTT GELORA.' },
  w486536691:  { n: 'Gedung Niaga Palmerah Selatan', h: 11.5, st: 3, t: 'commercial', own: true, note: 'Gedung niaga & ritel 3 lantai di koridor Palmerah Selatan ber-fasad krem-kaca tersembunyi & parapet atap gelap.' },

  /* ---- 3) DPR / MANGGALA WANABAKTI / STASIUN PALMERAH INFILL (7) ---- */
  w496025702:  { n: 'Masjid Nurul Ajam · Palmerah Timur', h: 9.0, st: 3, t: 'mosque', own: true, note: 'Masjid Nurul Ajam di sisi selatan kompleks Manggala Wanabakti–Palmerah Timur berkubah hijau zamrud, dinding putih lengkung, & menara ramping.' },
  w496025645:  { n: 'Gedung Layanan Kehutanan · Palmerah Timur', h: 9.5, st: 3, t: 'government_office', own: true, note: 'Bangunan layanan & perkantoran penunjang sisi selatan Manggala Wanabakti ber-atap limasan terakota dan kolonade krem.' },
  w493555404:  { n: 'Gedung Penunjang Barat DPR · Bharana Graha', h: 9.5, st: 3, t: 'government_office', own: true, note: 'Gedung penunjang operasional & kantin sisi barat laut Kompleks DPR/MPR RI ber-fasad krem-putih & dak atap gelap rapi.' },
  w493555400:  { n: 'Paviliun Layanan DPR Utara', h: 9.0, st: 3, t: 'government_office', own: true, note: 'Paviliun pendukung operasional sisi utara Kompleks DPR/MPR RI serasi arsitektur putih-hijau gelap Manggala & DPR.' },
  w367725592:  { n: 'Paviliun Protokol Timur-Laut DPR', h: 6.5, st: 3, t: 'government_office', own: true, note: 'Paviliun protokol 2 lantai di tepi utara Taman Bundar DPR ber-selasar putih, kaca gelap, & atap limasan teduh.' },
  w367725601:  { n: 'Pos Layanan & Utilitas Utara DPR', h: 6.5, st: 3, t: 'government_office', own: true, note: 'Paviliun layanan utilitas & pengamanan utara Kompleks DPR/MPR RI ber-dinding batu travertine & dak atap gelap.' },
  w493556846:  { n: 'Gedung Komersial Stasiun Palmerah', h: 14.0, st: 3, t: 'commercial', own: true, note: 'Gedung komersial & perkantoran 4 lantai tepat di seberang barat Stasiun KRL Palmerah ber-fasad kaca gelap, spandrel putih, & kanopi komuter.' },

  /* ---- 4) TVRI EAST WINGS, GBK ARENA, TRIBUN HOKI, MASJID AL-MANAR & SPARK NORTH (12) ---- */
  w155110240:  { n: 'GBK Arena · Gelora Bung Karno', h: 28.0, st: 3, t: 'sports_centre', own: true, note: 'Gedung GBK Arena (Jl. Asia Afrika / Gelora): arena olahraga modern ber-fasad sirip aluminium perak-putih, pita kaca gelap lebar, dak melengkung abu gelap, & huruf 3D GBK ARENA.' },
  w554816258:  { n: 'Tribun Lapangan Hoki Gelora Bung Karno', h: 11.5, st: 3, t: 'grandstand', own: true, note: 'Tribun penonton Lapangan Hoki GBK ber-kanopi baja putih kantilever miring ke arah lapangan, struktur kolom belakang rapi, & lampu sorot pertandingan.' },
  w163526311:  { n: 'Masjid Al-Manar · Senayan TVRI', h: 9.5, st: 3, t: 'mosque', own: true, note: 'Masjid Al-Manar di sisi timur Kompleks TVRI Senayan berkubah hijau zamrud bertingkat, serambi putih teduh, & puncak kubah emas.' },
  w754516400:  { n: 'Paviliun Olahraga & Kantor GBK Utara', h: 11.5, st: 3, t: 'sports_centre', own: true, note: 'Kompleks fasilitas olahraga & administrasi sisi utara Gelora Bung Karno (Jl. Gerbang Pemuda) ber-fasad putih-abu tegas & atap dak gelap.' },
  w119772911:  { n: 'Paviliun Olahraga Senayan Barat', h: 8.5, st: 3, t: 'sports_centre', own: true, note: 'Gedung fasilitas penunjang olahraga kawasan barat Gelora Bung Karno ber-kanopi teduh & dak atap gelap ber-parapet.' },
  w403720938:  { n: 'Gedung Penunjang GBK Barat', h: 11.5, st: 3, t: 'sports_centre', own: true, note: 'Gedung penunjang operasional 3 lantai di barat GBK dekat Lapangan Panahan & Tennis Indoor ber-sirip vertikal terang.' },
  w1408594483: { n: 'Gedung Penunjang Timur TVRI–SPARK', h: 11.5, st: 3, t: 'office', own: true, note: 'Gedung penunjang 3 lantai di koridor antara TVRI dan Senayan Park (Jl. Gerbang Pemuda) ber-pita kaca gelap & parapet putih.' },
  w496025661:  { n: 'Gedung Administrasi TVRI Timur', h: 11.5, st: 3, t: 'office', own: true, note: 'Gedung administrasi 3 lantai sisi timur Kompleks LPP TVRI Senayan ber-fasad krem-putih modernis & aksen biru TVRI.' },
  w496025662:  { n: 'Gedung Olahraga & Serbaguna TVRI', h: 12.0, st: 3, t: 'sports_centre', own: true, note: 'Gedung olahraga & serbaguna sisi timur Kompleks TVRI ber-atap monitor clerestory gelap & dinding beton terang.' },
  w496025663:  { n: 'Sayap Produksi Timur TVRI', h: 10.5, st: 3, t: 'studio', own: true, note: 'Sayap studio & penunjang produksi sisi timur Kompleks TVRI Senayan ber-sirip peneduh horizontal & dak MEP gelap.' },
  w496025665:  { n: 'Paviliun Layanan TVRI Utara', h: 7.5, st: 3, t: 'office', own: true, note: 'Paviliun operasional & layanan 2 lantai sisi utara Kompleks TVRI menghadap Jl. Asia Afrika / Gelora.' },
  w1475004333: { n: 'Kanopi Gerbang Senayan Park / GBK', h: 5.2, st: 3, t: 'commercial', own: true, note: 'Kanopi gerbang akses pejalan kaki & drop-off antara Senayan Park (SPARK) dan Jl. Gerbang Pemuda bertiang putih ramping & lampu plafon hangat.' },
  /* ---- 5) GRAHA JALAPUSPITA, WISMA PATI TNI AL & PAVILIUN TEPI DANAU SPARK (4) ---- */
  w493630432:  { n: 'Graha Jalapuspita · TNI AL', h: 12.5, st: 3, t: 'public', own: true, note: 'Balai pertemuan Graha Jalapuspita (Jl. Gatot Subroto / Pejompongan): gedung serbaguna ber-atap limasan pelana baja abu terang, kolonade krem, & portiko drop-off.' },
  w493630406:  { n: 'Wisma Pati TNI AL (Menara Barat)', h: 24.5, st: 3, t: 'apartments', own: true, note: 'Menara hunian kembar barat Wisma Pati TNI AL di Jl. Gatot Subroto berfasad balkon putih bersih & atap limasan piramida biru-abu.' },
  w755393901:  { n: 'Wisma Pati TNI AL (Menara Timur)', h: 24.5, st: 3, t: 'apartments', own: true, note: 'Menara hunian kembar timur Wisma Pati TNI AL di Jl. Gatot Subroto berfasad balkon putih bersih & atap limasan piramida biru-abu.' },
  w1408594482: { n: 'Paviliun Tepi Danau TVRI–SPARK', h: 8.5, st: 3, t: 'office', own: true, note: 'Paviliun operasional & kuliner tepi utara Danau Sentani (mundur rapi dari tepi air) berkaca gelap, teras kayu, & atap parapet gelap.' },
  w563222965:  { n: 'Gedung Utilitas & Chiller JCC Senayan', h: 8.5, st: 3, t: 'industrial', own: true, note: 'Gedung utilitas & rumah pendingin JCC di tepi Jl. Gatot Subroto berpanel kisi logam abu terang & menara pendingin atap tersaring.' },
};

export function initDprSenayanPalmerahBlocks(ctx) {
  const { frame, hollowParapet, polyLimasan } = ctx.LK;
  const {
    LMK, addDet, archGlassPBR, archSolidPBR, box, cyl, edges, ext,
    goldM, lbGlow, matAndesite, matLeafD, matLeafL,
    matTerra, monasMarble, tileM, w1PO, woodLM,
  } = ctx;

  /* ---- Shared PBR Materials (100% archSolidPBR / archGlassPBR -> ZERO new patch() shader keys!) ---- */
  const matWhite   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.48, metalness: 0.04 }), 'dspWht',  { scale: 0.34, wetK: 0.18 });
  const matCream   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe0d6c2, roughness: 0.52, metalness: 0.04 }), 'dspCrm',  { scale: 0.36, wetK: 0.20 });
  const matLightGr = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc5ccd4, roughness: 0.50, metalness: 0.08 }), 'dspLGr',  { scale: 0.36, wetK: 0.20 });
  const matSlate   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x454e59, roughness: 0.62, metalness: 0.14 }), 'dspSlt',  { scale: 0.42, wetK: 0.24 });
  const matRoofDk  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f353f, roughness: 0.74, metalness: 0.10 }), 'dspRfD',  { scale: 0.46, wetK: 0.26 });
  const matIron    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.46, metalness: 0.52 }), 'dspIrn',  { scale: 0.38, wetK: 0.18 });
  const matAlu     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc4ccd4, roughness: 0.34, metalness: 0.54 }), 'dspAlu',  { scale: 0.34, wetK: 0.16 });
  const matTeal    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x185c6b, roughness: 0.40, metalness: 0.22 }), 'dspTel',  { scale: 0.36, wetK: 0.18 });
  const matNavy    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x153562, roughness: 0.40, metalness: 0.22 }), 'dspNav',  { scale: 0.36, wetK: 0.18 });
  const matSkyBlue = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7eaac8, roughness: 0.52, metalness: 0.08 }), 'dspSky',  { scale: 0.38, wetK: 0.20 });
  const matEmerald = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e6b52, roughness: 0.42, metalness: 0.22 }), 'dspEmr',  { scale: 0.38, wetK: 0.20 });
  const matBniOrg  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd95f1e, roughness: 0.44, metalness: 0.10 }), 'dspOrg',  { scale: 0.38, wetK: 0.18 });
  const matHalteYl = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9b828, roughness: 0.48, metalness: 0.12 }), 'dspHYl',  { scale: 0.38, wetK: 0.18 });
  const matHalteGn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x266b3a, roughness: 0.54, metalness: 0.10 }), 'dspHGn',  { scale: 0.38, wetK: 0.20 });
  const matRedBrk  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa64e3d, roughness: 0.78, metalness: 0.03 }), 'dspRBr',  { scale: 0.44, wetK: 0.28 });
  const matPlazaTr = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb67255, roughness: 0.76, metalness: 0.04 }), 'dspPTr',  { scale: 0.44, wetK: 0.26 });
  const matSolar   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x162438, roughness: 0.66, metalness: 0.14 }), 'dspSol',  { scale: 0.40, wetK: 0.20 });
  const matAsph    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c3138, roughness: 0.84, metalness: 0.04 }), 'dspAsp',  { scale: 0.44, wetK: 0.30 });
  const matPond    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x18434a, roughness: 0.14, metalness: 0.22 }), 'dspPnd',  { scale: 0.32, wetK: 0.12 });
  const matDeckWd  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8b6240, roughness: 0.70, metalness: 0.04 }), 'dspDWd',  { scale: 0.42, wetK: 0.26 });
  const matTeak    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4d311e, roughness: 0.64, metalness: 0.06 }), 'dspTek',  { scale: 0.40, wetK: 0.22 });
  const matGranite = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.34, metalness: 0.16 }), 'dspGrn',  { scale: 0.34, wetK: 0.18 });
  const matBlueGls = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1d5888, roughness: 0.06, metalness: 0.18, ...w1PO }), 'dspBlG', { floorH: 3.7, bayW: 2.1, envBoost: 1.92, nightLit: 1.26 });
  const matTealGls = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1a5b6a, roughness: 0.06, metalness: 0.20, ...w1PO }), 'dspTlG', { floorH: 3.8, bayW: 2.2, envBoost: 1.96, nightLit: 1.24 });
  const matSilvGls = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x4a6f8f, roughness: 0.05, metalness: 0.28, ...w1PO }), 'dspSlG', { floorH: 3.7, bayW: 2.0, envBoost: 2.05, nightLit: 1.28 });
  const matDarkGls = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x182838, roughness: 0.07, metalness: 0.18, ...w1PO }), 'dspDkG', { floorH: 3.5, bayW: 2.0, envBoost: 1.78, nightLit: 1.32 });

  addDet('w493550878', data => buildGpPlaza(ctx,data,{
    stone:matAndesite, paver:matLightGr, glass:matBlueGls, smoke:matTealGls,
    dark:matDarkGls, blue:matSkyBlue, silver:matAlu, slate:matSlate, green:matEmerald,
    white:matWhite, leaf:matLeafL, water:ctx.matPadel || matPond,
  }));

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
    const mepH = opts.mepH ?? 2.2;
    LMK.put(matRoofDk, ext([ring], H - 0.52, H + 0.06), fid);
    LMK.put(wallMat,   hollowParapet(ring, H - 0.48, H + parH, 0.12, thick), fid);
    LMK.put(matRoofDk, hollowParapet(ring, H + parH - 0.10, H + parH + 0.12, 0.16, thick + 0.10), fid);
    const uSpan = o.u1 - o.u0, vSpan = o.v1 - o.v0;
    const mw = Math.min(18, Math.max(4.4, uSpan * 0.34));
    const md = Math.min(14, Math.max(4.0, vSpan * 0.32));
    const um = (o.u0 + o.u1) * 0.5, vm = (o.v0 + o.v1) * 0.5;
    if (mw >= 4.4 && md >= 4.0 && !opts.noMep) {
      LMK.put(matRoofDk, box(o, um, vm, H + 0.06, mw, mepH, md), fid);
      LMK.put(matIron,   box(o, um, vm, H + 0.06 + mepH, mw + 0.22, 0.18, md + 0.22), fid);
      if (opts.solar) {
        const sw = Math.min(11.0, Math.max(4.0, uSpan * 0.28));
        const sd = Math.min(8.5,  Math.max(3.5, vSpan * 0.32));
        LMK.put(matSolar, box(o, um - mw * 0.58, vm, H + 0.24, sw, 0.14, sd), fid);
        LMK.put(matSolar, box(o, um + mw * 0.58, vm, H + 0.24, sw, 0.14, sd), fid);
      }
    }
  };

  /* Single-level traceable builder 1: Modernist Civic/Corporate Tower or Mid-Rise */
  const buildModernBlock = (id, H, wallMat, glassMat, opts = {}) => {
    addDet(id, ({ fid, ring, o, cx, cz, scaleR }) => {
      const bay = opts.bay ?? 3.8;
      const flH = opts.flH ?? 3.6;
      const spH = opts.spH ?? 1.32;
      const pilMat = opts.pilMat ?? wallMat;
      LMK.put(matAndesite, ext([scaleR(ring, 1.006)], -0.18, 2.2), fid);
      LMK.put(glassMat,    ext([scaleR(ring, 0.978)], 2.2, H - 1.2), fid);
      for (let y = 2.2; y < H - 1.5; y += flH) {
        LMK.put(wallMat, ext([scaleR(ring, 1.003)], y, y + spH), fid);
      }
      for (const e of edges(ring, 5.5)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.6; s < e.l - 1.0; s += bay) {
          LMK.put(pilMat, box(e.fr, s, -0.26 * outS, 2.2, opts.pilW ?? 0.52, H - 3.3, opts.pilD ?? 0.52), fid);
        }
      }
      if (opts.accentMat) {
        LMK.put(opts.accentMat, ext([scaleR(ring, 1.012)], H - 2.3, H - 0.5), fid);
      }
      if (opts.crownStep) {
        LMK.put(glassMat, ext([scaleR(ring, 0.80)], H + 0.05, H + opts.crownStep), fid);
        LMK.put(wallMat,  hollowParapet(scaleR(ring, 0.80), H + opts.crownStep - 0.35, H + opts.crownStep + 0.95, 0.12, 0.95), fid);
        LMK.put(matRoofDk, ext([scaleR(ring, 0.78)], H + opts.crownStep - 0.32, H + opts.crownStep + 0.08), fid);
      }
      putMatteRoof(ring, o, H, wallMat, fid, { parH: opts.parH ?? 1.25, mepH: H > 28 ? 3.0 : 1.7, solar: !!opts.solar, noMep: !!opts.noMep || !!opts.crownStep });
      if (opts.label) {
        const [dx, dz] = opts.labelDir ?? [0, 1];
        const eFace = pickFacingEdge(ring, cx, cz, dx, dz, 9);
        if (eFace) {
          put3DText(LMK, opts.labelMat ?? goldM, opts.label, eFace.mx + eFace.ox * 0.62, H - 1.55, eFace.mz + eFace.oz * 0.62, eFace.ox, eFace.oz, opts.labelSize ?? 1.25, 0.24, fid, 0.14, 0.10);
        }
      }
      if (opts.canopyDir) {
        const [dx, dz] = opts.canopyDir;
        const eEnt = pickFacingEdge(ring, cx, cz, dx, dz, 9);
        if (eEnt) {
          const fc = frame(eEnt.mx + eEnt.ox * 3.1, eEnt.mz + eEnt.oz * 3.1, Math.atan2(-eEnt.ox, eEnt.oz));
          const cw = Math.min(16.0, eEnt.l * 0.56);
          LMK.put(wallMat,   box(fc, 0, 0, 4.35, cw, 0.52, 5.6), fid);
          LMK.put(matRoofDk, box(fc, 0, 0, 4.88, cw - 0.2, 0.14, 5.4), fid);
          LMK.put(lbGlow,    box(fc, 0, 0, 4.26, cw - 1.8, 0.08, 3.6), fid);
          for (const du of [-cw * 0.40, cw * 0.40]) {
            LMK.put(matAndesite, cyl(...fc.P(du, 2.1), -0.18, 4.55, 0.26, 0.22, 8), fid);
          }
        }
      }
    });
  };

  /* Single-level traceable builder 2: Tropical Nusantara Hipped/Limasan Pavilion */
  const buildLimasanPavilion = (id, H, wallMat, roofMat, opts = {}) => {
    addDet(id, ({ fid, ring, cx, cz, scaleR }) => {
      LMK.put(matAndesite, ext([scaleR(ring, 1.008)], -0.18, 1.2), fid);
      LMK.put(matDarkGls,  ext([scaleR(ring, 0.978)], 1.2, H - 0.95), fid);
      for (let y = 1.2; y < H - 0.95; y += 3.4) {
        LMK.put(wallMat, ext([scaleR(ring, 1.003)], y, y + 1.3), fid);
      }
      for (const e of edges(ring, 5)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.6; s < e.l - 1.0; s += 3.5) {
          LMK.put(wallMat, box(e.fr, s, -0.24 * outS, 1.2, 0.58, H - 2.0, 0.46), fid);
        }
      }
      LMK.put(wallMat, ext([scaleR(ring, 1.020)], H - 0.95, H), fid);
      LMK.put(roofMat, polyLimasan(ring, H, opts.rise ?? 3.1, 0.45, opts.inStep ?? 5.2, 5), fid);
    });
  };

  /* Single-level traceable builder 3: Mosque (Emerald Dome or Nusantara Tiered Terracotta Tajug) */
  const buildMosqueBlock = (id, H, opts = {}) => {
    addDet(id, ({ fid, ring, o, cx, cz, scaleR }) => {
      LMK.put(monasMarble, ext([scaleR(ring, 1.012)], -0.18, 1.05), fid);
      LMK.put(matWhite,    ext([scaleR(ring, 0.996)], 1.05, H - 0.6), fid);
      LMK.put(matDarkGls,  ext([scaleR(ring, 1.002)], 1.9, H - 1.7), fid);
      for (const e of edges(ring, 4)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.6; s < e.l - 1.0; s += 3.2) {
          LMK.put(matWhite, box(e.fr, s, -0.22 * outS, 1.05, 0.50, H - 1.45, 0.44), fid);
        }
      }
      if (opts.tajug) {
        /* Nusantara tiered terracotta pyramidal tajug roof (Masjid Baitul Hasib BPK RI per step_71.png) */
        LMK.put(matWhite, ext([scaleR(ring, 1.022)], H - 0.75, H), fid);
        LMK.put(tileM,    polyLimasan(ring, H, 3.2, 0.50, 5.2, 5), fid);
        const r2 = scaleR(ring, 0.56);
        LMK.put(lbGlow,   ext([scaleR(ring, 0.52)], H + 2.8, H + 4.05), fid);
        LMK.put(matWhite, ext([r2], H + 3.85, H + 4.35), fid);
        LMK.put(matTerra, polyLimasan(r2, H + 4.35, 3.4, 0.30, 3.4, 4), fid);
        LMK.put(goldM,    cyl(cx, cz, H + 7.65, 2.3, 0.18, 0.05, 8), fid);
      } else {
        LMK.put(matRoofDk, ext([scaleR(ring, 0.985)], H - 0.6, H + 0.12), fid);
        LMK.put(matWhite,  hollowParapet(ring, H - 0.5, H + 0.95, 0.12, 0.70), fid);
        const rDome = Math.min(7.0, Math.max(3.6, Math.min(o.u1 - o.u0, o.v1 - o.v0) * 0.28));
        LMK.put(matWhite,   cyl(cx, cz, H + 0.12, 1.7, rDome + 0.42, rDome + 0.24, 20), fid);
        LMK.put(matEmerald, new THREE.SphereGeometry(rDome, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 0.88, 1).translate(cx, H + 1.78, cz), fid);
        LMK.put(goldM,      cyl(cx, cz, H + 1.78 + rDome * 0.86, 2.1, 0.16, 0.05, 8), fid);
      }
    });
  };

  const putStreetLamp = (wx, wz, yaw, twin = false, hPole = 7.6) => {
    const fl = frame(wx, wz, yaw);
    LMK.put(matRoofDk, cyl(wx, wz, -0.14, 0.64, 0.24, 0.18, 6), -1);
    LMK.put(matAlu,    cyl(wx, wz, 0.48, hPole, 0.095, 0.065, 6), -1);
    if (twin) {
      LMK.put(matAlu,    box(fl, 0, 0, hPole + 0.30, 0.10, 0.12, 2.9), -1);
      for (const dv of [-1.38, 1.38]) {
        LMK.put(matRoofDk, box(fl, 0, dv, hPole + 0.24, 0.34, 0.14, 0.66), -1);
        LMK.put(lbGlow,    box(fl, 0, dv, hPole + 0.16, 0.28, 0.07, 0.54), -1);
      }
    } else {
      LMK.put(matAlu,    box(fl, 0, 0.78, hPole + 0.30, 0.09, 0.12, 1.65), -1);
      LMK.put(matRoofDk, box(fl, 0, 1.54, hPole + 0.24, 0.32, 0.14, 0.64), -1);
      LMK.put(lbGlow,    box(fl, 0, 1.54, hPole + 0.16, 0.26, 0.07, 0.52), -1);
    }
  };

  /* ============================================================================
     1) BPK RI HEADQUARTERS COMPLEX & PEJOMPONGAN GATOT SUBROTO NORTH (8)
     ============================================================================ */
  const pejompongan = {
    matWhite, matCream, matAlu, matIron, matLightGr, matSlate, matRoofDk,
    matTeal, matBniOrg, matHalteYl, matGranite, matDarkGls, matTealGls,
    matSilvGls, matCoolGrey: ctx.matCoolGrey || matLightGr, matAsph, matRedBrk, matSkyBlue, matBlueGls,
  };
  addDet('w626432196', b => buildBni(ctx, b, pejompongan));
  initOppositePejompongan(ctx, pejompongan);
  /* Gedung Tower BPK RI and adjacent hosts share a datum, not one footprint. */
  const bpk = pejomponganBpk(ctx, {
    white: matWhite, cream: matCream, silver: matLightGr, stone: matAndesite, blue: matBlueGls,
    dark: matDarkGls, teal: matTealGls, iron: matIron, slate: matSlate, tile: tileM,
    gold: ctx.matBrassPBR || goldM, deck: ctx.matCoolGrey || matLightGr,
  });
  addDet('w500845414', bpk.tower);
  addDet('w500845415', bpk.umar);
  addDet('w500845413', bpk.arsip);
  addDet('w493554975', bpk.menara);
  addDet('w493554979', bpk.garage);
  addDet('w121243537', bpk.mosque);
  addDet('w121687725', bpk.bank);

  /* ============================================================================
     2) KOMPAS GRAMEDIA, BENTARA BUDAYA, PERMATA SENAYAN, PASAR PALMERAH & MARRIOTT GELORA (11)
     ============================================================================ */
  /* Menara Kompas (w487354382, step_113.png): faceted reflective silver-blue glass + dramatic angled white-metal sculptural crown fin */
  addDet('w487354382', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 75.0;
    LMK.put(matAndesite, ext([scaleR(ring, 1.012)], -0.18, 6.2), fid);
    LMK.put(matSilvGls,  ext([scaleR(ring, 0.976)], 6.2, H - 1.0), fid);
    for (let y = 6.2; y < H - 1.4; y += 3.65) {
      LMK.put(matAlu, ext([scaleR(ring, 1.003)], y, y + 0.72), fid);
    }
    for (const e of edges(ring, 5.5)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.4; s < e.l - 1.0; s += 2.6) {
        LMK.put(matAlu, box(e.fr, s, -0.26 * outS, 6.2, 0.28, H - 6.8, 0.58), fid);
      }
    }
    LMK.put(matNavy, ext([scaleR(ring, 1.014)], H - 2.6, H - 0.5), fid);
    putMatteRoof(ring, o, H, matAlu, fid, { parH: 1.6, noMep: true });
    /* Sculpted stepped glass-and-aluminum crown fin distinguishing Menara Kompas from neighboring residential tower */
    const um = (o.u0 + o.u1) * 0.5, vm = (o.v0 + o.v1) * 0.5;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0;
    LMK.put(matSilvGls, box(o, um, vm, H + 0.08, uS * 0.72, 5.4, vS * 0.62), fid);
    LMK.put(matWhite,   box(o, um, vm - vS * 0.26, H + 0.08, uS * 0.86, 8.2, 1.4), fid);
    LMK.put(matRoofDk,  box(o, um, vm, H + 5.48, uS * 0.74, 0.22, vS * 0.64), fid);
    LMK.put(lbGlow,     box(o, um, vm - vS * 0.22, H + 7.9, uS * 0.78, 0.34, 0.48), fid);
    const eEast = pickFacingEdge(ring, cx, cz, 0.98, -0.18, 9);
    if (eEast) {
      put3DText(LMK, matWhite, 'MENARA KOMPAS', eEast.mx + eEast.ox * 0.66, H - 1.65, eEast.mz + eEast.oz * 0.66, eEast.ox, eEast.oz, 1.45, 0.26, fid, 0.14, 0.10);
    }
  });

  /* Gedung KOMPAS Utama (w155097920, 10,509 m², step_115.png): white horizontal ribbon facade + dense multi-row rooftop solar array & atrium skylight! */
  addDet('w155097920', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 16.0;
    LMK.put(matAndesite, ext([scaleR(ring, 1.006)], -0.18, 2.0), fid);
    LMK.put(matNavy,     ext([scaleR(ring, 0.978)], 2.0, H - 1.2), fid);
    for (let y = 2.0; y < H - 1.4; y += 3.65) {
      LMK.put(matWhite, ext([scaleR(ring, 1.003)], y, y + 1.52), fid);
    }
    for (const e of edges(ring, 5.5)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.8; s < e.l - 1.2; s += 4.4) {
        LMK.put(matWhite, box(e.fr, s, -0.26 * outS, 2.0, 0.48, H - 3.0, 0.42), fid);
      }
    }
    putMatteRoof(ring, o, H, matWhite, fid, { parH: 1.25, noMep: true });
    /* Fifth-facade architectural articulation: central glazed skylight spine + 2x4 photovoltaic banks + twin screened chiller yards */
    const um = (o.u0 + o.u1) * 0.5, vm = (o.v0 + o.v1) * 0.5;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0;
    LMK.put(matRoofDk,  box(o, um, vm, H + 0.08, uS * 0.16, 2.2, vS * 0.62), fid);
    LMK.put(matSilvGls, box(o, um, vm, H + 2.28, uS * 0.14, 0.65, vS * 0.58), fid);
    for (const su of [-1, 1]) {
      for (let row = -2; row <= 2; row++) {
        LMK.put(matSolar, box(o, um + su * uS * 0.25, vm + row * (vS * 0.13), H + 0.26, uS * 0.26, 0.14, vS * 0.085), fid);
      }
      LMK.put(matSlate, box(o, um + su * uS * 0.26, vm - vS * 0.36, H + 0.08, 12.0, 2.1, 7.5), fid);
    }
    const eEast = pickFacingEdge(ring, cx, cz, 1, 0, 12);
    if (eEast) {
      put3DText(LMK, matNavy, 'KOMPAS GRAMEDIA', eEast.mx + eEast.ox * 0.65, H - 1.5, eEast.mz + eEast.oz * 0.65, eEast.ox, eEast.oz, 1.35, 0.24, fid, 0.14, 0.10);
    }
  });
  buildModernBlock('w155097921', 11.5, matWhite, matBlueGls, { bay: 4.0, flH: 3.6, spH: 1.45, solar: true });

  /* Bentara Budaya Jakarta (w311793585, step_226.png): luminous multi-tier Javanese Joglo terracotta roof + sunlit cream walls & warm teak colonnade */
  addDet('w311793585', ({ fid, ring, o, cx, cz, scaleR }) => {
    LMK.put(monasMarble, ext([scaleR(ring, 1.04)], -0.16, 0.72), fid);
    LMK.put(matCream,    ext([scaleR(ring, 0.86)], 0.72, 5.5), fid);
    LMK.put(matDarkGls,  ext([scaleR(ring, 0.88)], 1.3, 4.5), fid);
    /* Warm carved timber veranda posts around the pendopo */
    for (const e of edges(ring, 4)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.2; s < e.l - 0.8; s += 3.2) {
        LMK.put(matDeckWd, box(e.fr, s, -0.45 * outS, 0.72, 0.38, 4.8, 0.38), fid);
      }
    }
    /* Bright warm terracotta lower Joglo skirt + illuminated clerestory + steep upper Joglo crown (clearly legible vs Menara Kompas!) */
    LMK.put(matDeckWd,  ext([scaleR(ring, 1.06)], 5.20, 5.62), fid);
    LMK.put(matPlazaTr, polyLimasan(scaleR(ring, 1.07), 5.62, 3.3, 0.35, 5.4, 5), fid);
    const rMid = scaleR(ring, 0.52);
    LMK.put(lbGlow,     ext([scaleR(ring, 0.46)], 8.3, 9.25), fid);
    LMK.put(matCream,   ext([rMid], 9.05, 9.45), fid);
    LMK.put(matTerra,   polyLimasan(rMid, 9.45, 4.6, 0.25, 3.6, 4), fid);
    LMK.put(goldM,      box(o, (o.u0 + o.u1) * 0.5, (o.v0 + o.v1) * 0.5, 14.0, 4.4, 0.52, 0.38), fid);
  });

  buildModernBlock('w311793589', 11.5, matWhite, matBlueGls, { bay: 3.8, accentMat: matNavy });
  /* Apartemen Permata Senayan (w487354381, 84m): warm cream/terracotta residential tower with deep balconies + rooftop sky-garden pool deck! */
  addDet('w487354381', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 82.0;
    LMK.put(matAndesite, ext([scaleR(ring, 1.012)], -0.18, 5.4), fid);
    LMK.put(matDarkGls,  ext([scaleR(ring, 0.974)], 5.4, H - 1.2), fid);
    for (let y = 5.4; y < H - 1.6; y += 3.35) {
      LMK.put(matCream, ext([scaleR(ring, 1.005)], y, y + 1.22), fid);
    }
    for (const e of edges(ring, 5.5)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.6; s < e.l - 1.0; s += 3.2) {
        LMK.put(matCream, box(e.fr, s, -0.32 * outS, 5.4, 0.56, H - 6.4, 0.72), fid);
      }
    }
    LMK.put(matPlazaTr, ext([scaleR(ring, 1.014)], H - 2.6, H - 0.6), fid);
    putMatteRoof(ring, o, H, matCream, fid, { parH: 1.45, noMep: true });
    /* Landscaped residential rooftop sky-garden terrace with pool basin, timber deck & pergola */
    const um = (o.u0 + o.u1) * 0.5, vm = (o.v0 + o.v1) * 0.5;
    LMK.put(matDeckWd, box(o, um, vm, H + 0.08, 22.0, 0.24, 16.0), fid);
    LMK.put(matPond,   box(o, um - 4.0, vm, H + 0.24, 10.5, 0.16, 6.2), fid);
    LMK.put(matLeafD,  box(o, um + 6.5, vm, H + 0.24, 5.2, 0.85, 11.5), fid);
    LMK.put(matTeak,   box(o, um + 4.5, vm, H + 3.05, 6.8, 0.22, 9.5), fid);
    LMK.put(lbGlow,    box(o, um + 4.5, vm, H + 2.94, 5.2, 0.08, 7.6), fid);
  });

  /* Pasar Palmerah (w119919348 — VERIFIED Street View step_254 & Satellite step_226!):
     3-story yellow-and-sky-blue Jakarta market hall with arched teal rooftop clerestory hall (Indo Badminton),
     east/west loading canopies & proud 3D PASAR PALMERAH signage on BOTH East (Stasiun Palmerah) & West facades! */
  addDet('w119919348', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 13.8;
    LMK.put(matAndesite, ext([scaleR(ring, 1.014)], -0.18, 1.15), fid);
    LMK.put(matDarkGls,  ext([scaleR(ring, 0.980)], 1.15, H - 0.9), fid);
    for (let y = 1.15, idx = 0; y < H - 1.0; y += 4.0, idx++) {
      LMK.put(idx % 2 === 0 ? matHalteYl : matSkyBlue, ext([scaleR(ring, 1.005)], y, y + 1.68), fid);
    }
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.5; s += 4.2) {
        LMK.put(matWhite, box(e.fr, s, -0.28 * outS, 1.15, 0.64, H - 1.8, 0.54), fid);
      }
    }
    LMK.put(matWhite,  ext([scaleR(ring, 1.020)], H - 0.9, H), fid);
    LMK.put(matRoofDk, ext([scaleR(ring, 0.985)], H - 0.2, H + 0.14), fid);
    /* Arched teal-blue rooftop Indo Badminton / clerestory hall + ribbed bays (step_226 & step_254!) */
    const um = (o.u0 + o.u1) * 0.5, vm = (o.v0 + o.v1) * 0.5;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0;
    LMK.put(matTeal,   box(o, um, vm, H + 0.15, uS * 0.72, 3.8, vS * 0.44), fid);
    LMK.put(matSlate,  box(o, um, vm, H + 3.95, uS * 0.74, 0.42, vS * 0.46), fid);
    LMK.put(lbGlow,    box(o, um, vm, H + 2.85, uS * 0.68, 0.55, vS * 0.45), fid);
    /* Proud 3D PASAR PALMERAH lettering + market entrance canopy on BOTH East (toward Stasiun Palmerah!) and West faces */
    for (const [dx, dz] of [[1, 0], [-1, 0]]) {
      const eFace = pickFacingEdge(ring, cx, cz, dx, dz, 12);
      if (eFace) {
        put3DText(LMK, goldM, 'PASAR PALMERAH', eFace.mx + eFace.ox * 0.68, H - 0.75, eFace.mz + eFace.oz * 0.68, eFace.ox, eFace.oz, 1.45, 0.26, fid, 0.14, 0.10);
        const fc = frame(eFace.mx + eFace.ox * 2.6, eFace.mz + eFace.oz * 2.6, Math.atan2(-eFace.ox, eFace.oz));
        LMK.put(matTeal,  box(fc, 0, 0, 3.85, Math.min(28, eFace.l * 0.52), 0.36, 4.4), fid);
        LMK.put(lbGlow,   box(fc, 0, 0, 3.74, Math.min(24, eFace.l * 0.46), 0.08, 2.2), fid);
      }
    }
  });

  buildModernBlock('w155110248', 11.5, matCream, matDarkGls, { bay: 3.8, accentMat: matSlate });
  buildModernBlock('w498704490', 16.0, matWhite, matBlueGls, { bay: 4.0, accentMat: matNavy, solar: true });

  /* Jakarta Marriott Hotel Gelora (w1389310797, 105m, step_84.png): sleek modern curtain-wall hotel tower with sculpted oval rooftop crown */
  addDet('w1389310797', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 101.0;
    LMK.put(matGranite, ext([scaleR(ring, 1.010)], -0.18, 8.5), fid);
    LMK.put(matDarkGls, ext([scaleR(ring, 0.990)], 1.2, 7.6), fid);
    LMK.put(matSilvGls, ext([scaleR(ring, 0.974)], 8.5, H - 1.2), fid);
    for (let y = 8.5; y < H - 1.5; y += 3.65) {
      LMK.put(matLightGr, ext([scaleR(ring, 1.002)], y, y + 0.92), fid);
    }
    for (const e of edges(ring, 6)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.6; s < e.l - 1.0; s += 2.6) {
        LMK.put(matAlu, box(e.fr, s, -0.26 * outS, 8.5, 0.30, H - 9.4, 0.54), fid);
      }
    }
    putMatteRoof(ring, o, H, matLightGr, fid, { parH: 2.2, mepH: 3.4, noMep: true });
    /* Iconic sculpted oval mechanical ring crown visible in step_84.png satellite */
    const um = (o.u0 + o.u1) * 0.5, vm = (o.v0 + o.v1) * 0.5;
    const rx = Math.max(8, (o.u1 - o.u0) * 0.38), rz = Math.max(5.5, (o.v1 - o.v0) * 0.36);
    LMK.put(matWhite,  new THREE.CylinderGeometry(rx, rx, 4.2, 24).scale(1, 1, rz / rx).rotateY(-o.ang).translate(cx, H + 2.2, cz), fid);
    LMK.put(matRoofDk, new THREE.CylinderGeometry(rx * 0.86, rx * 0.86, 4.3, 24).scale(1, 1, rz / rx).rotateY(-o.ang).translate(cx, H + 2.28, cz), fid);
    LMK.put(lbGlow,    box(o, um, vm, H + 4.35, rx * 1.45, 0.24, rz * 1.25), fid);
    const eSouth = pickFacingEdge(ring, cx, cz, 0, 1, 12);
    if (eSouth) {
      put3DText(LMK, goldM, 'MARRIOTT GELORA', eSouth.mx + eSouth.ox * 0.65, H - 1.8, eSouth.mz + eSouth.oz * 0.65, eSouth.ox, eSouth.oz, 1.55, 0.26, fid, 0.14, 0.10);
    }
  });

  buildModernBlock('w486536691', 11.5, matCream, matDarkGls, { bay: 3.8 });

  /* Kompas Gramedia Pyramidal-Pier White Fence + Terracotta Blue-Post Covered Walkway (step_115.png) */
  {
    const fk = frame(-3496, 2986, Math.PI * 0.5 + 0.04);
    for (let u = -78; u <= 78; u += 4.6) {
      LMK.put(matWhite,  box(fk, u, 0, -0.14, 0.56, 2.25, 0.56), -1);
      LMK.put(matWhite,  box(fk, u, 0, 2.11, 0.68, 0.24, 0.68), -1);
      if (u < 76) {
        LMK.put(matRedBrk, box(fk, u + 2.3, 0, -0.14, 4.1, 0.42, 0.34), -1);
        LMK.put(matWhite,  box(fk, u + 2.3, 0, 1.15, 4.1, 0.14, 0.12), -1);
        for (let du = 0.6; du < 4.1; du += 0.45) {
          LMK.put(matWhite, box(fk, u + du, 0, 0.28, 0.08, 1.72, 0.08), -1);
        }
      }
    }
    /* Iconic terracotta-tiled blue-post covered walkway linking Kompas Utama & Bentara Budaya (step_115.png) */
    const fw = frame(-3524, 2978, Math.PI * 0.5);
    LMK.put(matAndesite, box(fw, 0, 0, -0.14, 62.0, 0.32, 3.6), -1);
    LMK.put(tileM,       box(fw, 0, 0, 3.25, 62.5, 0.48, 3.8), -1);
    LMK.put(lbGlow,      box(fw, 0, 0, 3.16, 60.0, 0.08, 0.55), -1);
    for (let u = -29; u <= 29; u += 4.8) {
      for (const dv of [-1.45, 1.45]) {
        LMK.put(matNavy, cyl(...fw.P(u, dv), 0.14, 3.15, 0.10, 0.09, 6), -1);
      }
    }
  }

  /* ============================================================================
     3) DPR / MANGGALA WANABAKTI / STASIUN PALMERAH INFILL (7) + PLAZA IR. SOEDJONO SOERJO
     ============================================================================ */
  buildMosqueBlock('w496025702', 9.0);
  buildLimasanPavilion('w496025645', 9.5, matCream, tileM, { rise: 2.9 });
  buildModernBlock('w493555404', 9.5, matCream, matDarkGls, { bay: 3.4, noMep: true });
  buildModernBlock('w493555400', 9.0, matWhite, matDarkGls, { bay: 3.4, noMep: true });
  buildLimasanPavilion('w367725592', 6.5, matWhite, matSlate, { rise: 2.2 });
  buildModernBlock('w367725601', 6.5, matCream, matDarkGls, { bay: 3.2, noMep: true });
  buildModernBlock('w493556846', 14.0, matWhite, matBlueGls, { bay: 3.6, accentMat: matNavy, canopyDir: [1, 0] });

  /* Manggala Wanabakti Plaza Ir. Soedjono Soerjo & Retention Lake (trimmed cleanly off adjacent drives & tree-cleared!) */
  {
    const fp = frame(-3045, 2486, -0.06);
    LMK.put(matAndesite, box(fp, 0, 0, -0.16, 40.0, 0.38, 48.0), -1);
    LMK.put(matPlazaTr,  box(fp, 0, 0,  0.22, 36.4, 0.08, 44.4), -1);
    LMK.put(monasMarble, box(fp, 0, -20.0, 0.28, 12.0, 0.34, 3.8), -1);
    LMK.put(matAlu,      cyl(...fp.P(0, -20.0), 0.60, 13.5, 0.09, 0.055, 8), -1);
    for (const du of [-17.5, 17.5]) {
      for (let v = -18; v <= 18; v += 12) {
        putStreetLamp(...fp.P(du, v), -0.06 + (du > 0 ? Math.PI : 0), false, 6.2);
      }
    }
    /* Dark emerald retention pond + Arborea timber terrace deck beside Manggala arboretum (-3110, 2465) */
    const fl = frame(-3110, 2465, 0.22);
    LMK.put(matAndesite, box(fl, 0, 0, -0.18, 44.0, 0.38, 30.0), -1);
    LMK.put(matPond,     box(fl, 0, 0,  0.16, 40.5, 0.08, 26.5), -1);
    LMK.put(matDeckWd,   box(fl, 21.0, 4.5, 0.22, 10.6, 0.24, 15.0), -1);
    LMK.put(matTeak,     box(fl, 21.0, 4.5, 3.15, 10.2, 0.22, 14.4), -1);
    LMK.put(lbGlow,      box(fl, 21.0, 4.5, 3.04,  8.6, 0.08, 12.4), -1);
    for (const du of [16.5, 25.5]) for (const dv of [-1.8, 10.8]) {
      LMK.put(matTeak, cyl(...fl.P(du, dv), 0.40, 2.85, 0.14, 0.12, 6), -1);
    }
  }

  /* Stasiun KRL Palmerah Commuter Forecourt Shelters, Drop-Off Bays & Paved JPO SW Landing Plaza (step_240.png!) */
  {
    const fs = frame(-3364, 2658, -1.24);
    LMK.put(matAndesite, box(fs, 0, 0, -0.16, 46.0, 0.36, 9.2), -1);
    LMK.put(matWhite,    box(fs, 0, -1.8, 3.35, 36.0, 0.24, 4.2), -1);
    LMK.put(matRoofDk,   box(fs, 0, -1.8, 3.58, 35.8, 0.10, 4.0), -1);
    LMK.put(lbGlow,      box(fs, 0, -1.8, 3.26, 33.0, 0.07, 1.1), -1);
    for (let u = -16; u <= 16; u += 6.4) {
      LMK.put(matAlu, cyl(...fs.P(u, -1.8), 0.18, 3.18, 0.11, 0.09, 6), -1);
    }
    for (let u = -19; u <= 19; u += 2.6) {
      LMK.put(matIron, cyl(...fs.P(u, 3.8), 0.18, 0.85, 0.09, 0.08, 6), -1);
    }
    /* Paved pedestrian landing apron & yellow tactile strip beneath JPO Palmerah SW stairs (eliminates grass landing!) */
    const fJpo = frame(-3374, 2684, -1.24);
    LMK.put(matAndesite, box(fJpo, 0, 0, -0.14, 22.0, 0.36, 12.0), -1);
    LMK.put(matRedBrk,   box(fJpo, 0, 0,  0.22, 19.6, 0.06,  9.6), -1);
    LMK.put(matHalteYl,  box(fJpo, 0, 3.8, 0.285, 19.0, 0.025, 0.42), -1);
  }

  /* ============================================================================
     4) TVRI EAST WINGS, GBK ARENA/MULIA BALLROOM, GBK BASKET HALL, TRIBUN HOKI,
        MASJID AL-MANAR, GRAHA JALAPUSPITA & WISMA PATI TNI AL (16)
     ============================================================================ */
  /* GBK Arena / Mulia Southern Ballroom Wing (w155110240 — VERIFIED Street View step_303.png & Satellite step_287.png!):
     Sleek dark-slate & silver horizontal metallic facade + black stone 'BALLROOM ENTRANCE' gate on Jl. Asia Afrika! */
  buildModernBlock('w155110240', 26.0, matLightGr, matSilvGls, {
    bay: 3.0, flH: 4.4, spH: 1.45, pilW: 0.42, pilD: 0.72, pilMat: matAlu,
    accentMat: matSlate, solar: true,
    label: 'GBK ARENA', labelDir: [1, 0], labelMat: matWhite, labelSize: 1.55,
    canopyDir: [1, 0],
  });

  /* Tribun Lapangan Hoki GBK (w554816258 — VERIFIED Satellite step_261.png!):
     Double-sided cantilevered white stadium roof with structural steel truss ribs, glazed central press box & blue-white seating! */
  addDet('w554816258', ({ fid, ring, o }) => {
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matAndesite, ext([ring], -0.18, 1.2), fid);
    for (let st = 0; st < 5; st++) {
      const frac = 0.90 - st * 0.14;
      LMK.put(st % 2 === 0 ? matSkyBlue : matWhite, box(o, uM, vM - vS * (0.36 - st * 0.13), 1.2 + st * 1.15, uS * 0.94, 1.15, vS * frac * 0.24), fid);
    }
    LMK.put(matWhite,   box(o, uM, vM - vS * 0.40, 1.2, uS * 0.96, 8.2, 1.1), fid);
    LMK.put(matWhite,   box(o, uM, vM + vS * 0.04, 10.4, uS * 1.02, 0.55, vS * 1.16), fid);
    LMK.put(matLightGr, box(o, uM, vM + vS * 0.04, 10.95, uS * 0.98, 0.16, vS * 1.12), fid);
    /* Exposed white steel roof truss ribs + glazed central commentary/press booth along roof spine (ZERO blank grey slab!) */
    for (let s = -uS * 0.44; s <= uS * 0.44; s += 7.4) {
      LMK.put(matWhite, box(o, uM + s, vM + vS * 0.04, 11.12, 0.46, 0.58, vS * 1.16), fid);
      LMK.put(matAlu,   cyl(...o.P(uM + s, vM - vS * 0.36), 1.2, 9.3, 0.26, 0.22, 8), fid);
    }
    LMK.put(matDarkGls, box(o, uM, vM - vS * 0.10, 11.12, Math.min(18, uS * 0.24), 2.4, 4.4), fid);
    LMK.put(matWhite,   box(o, uM, vM - vS * 0.10, 13.52, Math.min(18.8, uS * 0.25), 0.32, 4.8), fid);
    LMK.put(lbGlow,     box(o, uM, vM + vS * 0.08, 10.30, uS * 0.88, 0.08, 1.8), fid);
  });

  buildMosqueBlock('w163526311', 9.5);
  buildModernBlock('w754516400', 11.5, matWhite, matBlueGls, { bay: 3.8, accentMat: matSlate, solar: true });
  /* GBK Basket Hall (w119772911 — VERIFIED Satellite step_287.png & Street View step_294.png!):
     2-story grey-column & white-spandrel arena colonnade, deep white overhang & ribbed standing-seam pitched roof monitor! */
  addDet('w119772911', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 11.5;
    LMK.put(matAndesite, ext([scaleR(ring, 1.015)], -0.18, 0.95), fid);
    LMK.put(matDarkGls,  ext([scaleR(ring, 0.94)],  0.95, H - 1.4), fid);
    LMK.put(matWhite,    ext([scaleR(ring, 1.005)], 4.8, 5.8), fid);
    LMK.put(matWhite,    ext([scaleR(ring, 1.028)], H - 1.5, H), fid);
    for (const e of edges(ring, 5.5)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.2; s += 4.6) {
        LMK.put(matLightGr, box(e.fr, s, -0.35 * outS, 0.95, 0.65, H - 2.2, 0.72), fid);
      }
    }
    LMK.put(matLightGr, polyLimasan(scaleR(ring, 1.02), H, 3.4, 0.35, 6.2, 5), fid);
    const um = (o.u0 + o.u1) * 0.5, vm = (o.v0 + o.v1) * 0.5;
    LMK.put(matSlate, box(o, um, vm, H + 3.25, (o.u1 - o.u0) * 0.58, 1.1, 4.2), fid);
    const eWest = pickFacingEdge(ring, cx, cz, -1, 0, 12);
    if (eWest) {
      put3DText(LMK, matNavy, 'GBK BASKET HALL', eWest.mx + eWest.ox * 0.85, H - 0.85, eWest.mz + eWest.oz * 0.85, eWest.ox, eWest.oz, 1.25, 0.22, fid, 0.14, 0.10);
    }
  });
  buildModernBlock('w403720938', 11.5, matWhite, matBlueGls, { bay: 3.6, accentMat: matSlate });
  buildModernBlock('w1408594483', 11.5, matWhite, matBlueGls, { bay: 3.6, accentMat: matNavy });
  buildModernBlock('w496025661', 11.5, matCream, matBlueGls, { bay: 3.6, accentMat: matNavy });
  buildModernBlock('w496025662', 12.0, matLightGr, matDarkGls, { bay: 4.2, accentMat: matNavy, solar: true });
  buildModernBlock('w496025663', 10.5, matCream, matDarkGls, { bay: 3.6, accentMat: matNavy });
  buildModernBlock('w496025665',  7.5, matWhite, matDarkGls, { bay: 3.6, noMep: true });

  /* Graha Jalapuspita (w493630432 — VERIFIED Satellite step_261.png!):
     Pale-grey standing-seam pitched gable/hip roof + sunlit cream colonnade + dark foyer glazing + white entrance portico! */
  addDet('w493630432', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 11.5;
    LMK.put(matAndesite, ext([scaleR(ring, 1.012)], -0.18, 1.05), fid);
    LMK.put(matDarkGls,  ext([scaleR(ring, 0.96)],  1.05, H - 1.1), fid);
    for (let y = 1.05; y < H - 1.2; y += 3.6) {
      LMK.put(matCream, ext([scaleR(ring, 1.004)], y, y + 1.25), fid);
    }
    for (const e of edges(ring, 5.5)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.8; s < e.l - 1.0; s += 4.2) {
        LMK.put(matWhite, box(e.fr, s, -0.32 * outS, 1.05, 0.58, H - 1.9, 0.62), fid);
      }
    }
    LMK.put(matWhite,   ext([scaleR(ring, 1.022)], H - 1.0, H), fid);
    LMK.put(matLightGr, polyLimasan(scaleR(ring, 1.025), H, 4.6, 0.35, 6.8, 5), fid);
    const eSw = pickFacingEdge(ring, cx, cz, -0.7, 0.7, 10);
    if (eSw) {
      const fc = frame(eSw.mx + eSw.ox * 3.6, eSw.mz + eSw.oz * 3.6, Math.atan2(-eSw.ox, eSw.oz));
      LMK.put(matWhite,  box(fc, 0, 0, 4.4, 16.0, 0.65, 6.2), fid);
      LMK.put(matRoofDk, box(fc, 0, 0, 5.05, 15.8, 0.14, 6.0), fid);
      put3DText(LMK, goldM, 'GRAHA JALAPUSPITA', eSw.mx + eSw.ox * 0.72, H - 0.6, eSw.mz + eSw.oz * 0.72, eSw.ox, eSw.oz, 1.05, 0.20, fid, 0.12, 0.08);
    }
    void o;
  });

  /* Wisma Pati TNI AL Twin Residential Towers (w493630406 & w755393901 — VERIFIED Satellite step_261.png & Street View step_263.png!):
     Twin crisp white balcony-ribbed 24.5 m towers crowned by authentic slate-blue pyramidal hip roofs! */
  for (const wid of ['w493630406', 'w755393901']) {
    addDet(wid, ({ fid, ring, cx, cz, scaleR }) => {
      const H = 24.5;
      LMK.put(matAndesite, ext([scaleR(ring, 1.010)], -0.18, 2.2), fid);
      LMK.put(matDarkGls,  ext([scaleR(ring, 0.968)], 2.2, H - 1.1), fid);
      for (let y = 2.2; y < H - 1.4; y += 3.25) {
        LMK.put(matWhite, ext([scaleR(ring, 1.005)], y, y + 1.12), fid);
      }
      for (const e of edges(ring, 5.0)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 1.6; s < e.l - 1.0; s += 3.4) {
          LMK.put(matWhite, box(e.fr, s, -0.30 * outS, 2.2, 0.48, H - 3.0, 0.62), fid);
        }
      }
      LMK.put(matWhite, ext([scaleR(ring, 1.022)], H - 0.95, H), fid);
      LMK.put(matSlate, polyLimasan(scaleR(ring, 1.025), H, 4.4, 0.35, 5.6, 5), fid);
    });
  }

  /* Paviliun Tepi Danau TVRI-SPARK (w1408594482): inset cleanly off Danau Sentani water edge with timber terrace & dark glazing! */
  addDet('w1408594482', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 8.2;
    const rSafe = scaleR(ring, 0.92);
    LMK.put(matDeckWd,  ext([scaleR(ring, 0.96)], -0.14, 0.65), fid);
    LMK.put(matDarkGls, ext([scaleR(rSafe, 0.95)], 0.65, H - 0.95), fid);
    LMK.put(matWhite,   ext([rSafe], 4.1, 4.75), fid);
    for (const e of edges(rSafe, 4.5)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.4; s < e.l - 0.8; s += 3.2) {
        LMK.put(matDeckWd, box(e.fr, s, -0.24 * outS, 0.65, 0.34, H - 1.5, 0.48), fid);
      }
    }
    putMatteRoof(rSafe, o, H, matWhite, fid, { parH: 0.85, noMep: true });
  });

  /* Gedung Utilitas & Chiller JCC Senayan (w563222965 — VERIFIED Satellite step_261.png & Street View step_275.png!):
     Ribbed light-grey acoustic louver facade + screened rooftop cooling tower pods facing Jl. Gatot Subroto! */
  addDet('w563222965', ({ fid, ring, o, cx, cz, scaleR }) => {
    const H = 8.4;
    LMK.put(matAndesite, ext([scaleR(ring, 1.012)], -0.18, 0.90), fid);
    LMK.put(matSlate,    ext([scaleR(ring, 0.96)],  0.90, H - 0.85), fid);
    LMK.put(matLightGr,  ext([scaleR(ring, 1.004)], H - 1.1, H), fid);
    for (const e of edges(ring, 5.0)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.4; s < e.l - 0.8; s += 2.6) {
        LMK.put(matLightGr, box(e.fr, s, -0.26 * outS, 0.90, 0.32, H - 1.8, 0.48), fid);
      }
    }
    putMatteRoof(ring, o, H, matLightGr, fid, { parH: 1.05, noMep: true });
    const um = (o.u0 + o.u1) * 0.5, vm = (o.v0 + o.v1) * 0.5;
    for (const su of [-12, -4, 4, 12]) {
      LMK.put(matAlu, cyl(...o.P(um + su, vm), H + 0.1, 2.2, 2.3, 2.1, 12), fid);
      LMK.put(matRoofDk, cyl(...o.P(um + su, vm), H + 2.3, 0.25, 1.9, 1.9, 12), fid);
    }
  });

  /* Kanopi Gerbang Senayan Park / GBK (w1475004333): airy white pedestrian arrival canopy with warm illuminated soffit */
  addDet('w1475004333', ({ fid, ring, o }) => {
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matAndesite, ext([ring], -0.16, 0.22), fid);
    LMK.put(matWhite,    ext([ring], 4.25, 4.78), fid);
    LMK.put(matRoofDk,   ext([ring], 4.78, 4.92), fid);
    LMK.put(lbGlow,      box(o, uM, vM, 4.16, Math.max(2.0, uS * 0.84), 0.08, Math.max(2.0, vS * 0.60)), fid);
    const longU = uS >= vS;
    const span = longU ? uS : vS;
    const halfW = (longU ? vS : uS) * 0.38;
    for (let s = -span * 0.42; s <= span * 0.42; s += 6.5) {
      for (const sd of [-1, 1]) {
        const [px, pz] = longU ? o.P(uM + s, vM + sd * halfW) : o.P(uM + sd * halfW, vM + s);
        LMK.put(matAlu, cyl(px, pz, 0.16, 4.15, 0.18, 0.15, 8), fid);
      }
    }
  });

  /* ============================================================================
     5) CORRIDOR STREETSCAPE: JL. GATOT SUBROTO DPR SIDEWALK + HALTE DPR-MPR I
        (aligned parallel to DPR_FRONT_LINE!) & SENAYAN PARK WATERFRONT PROMENADE
     ============================================================================ */
  {
    /* Jl. Gatot Subroto DPR Frontage: Red/Grey patterned brick sidewalk + Twin-bay Halte DPR-MPR I shelter parallel to Gatot Subroto */
    const fg = frame(-2622, 2762, 0.87);
    LMK.put(matRedBrk,   box(fg, 0, 0, -0.14, 62.0, 0.30, 3.8), -1);
    LMK.put(matHalteYl,  box(fg, 0, 1.25, 0.17, 60.0, 0.03, 0.36), -1);
    for (const du of [-11.0, 10.0]) {
      LMK.put(matSlate,    box(fg, du, -0.35, 2.75, 11.5, 0.16, 2.25), -1);
      LMK.put(lbGlow,      box(fg, du, -0.35, 2.66, 9.8,  0.07, 0.42), -1);
      LMK.put(matHalteGn,  box(fg, du, -0.75, 0.62, 8.6,  0.12, 0.58), -1);
      for (const dp of [-4.6, 0, 4.6]) {
        LMK.put(matHalteYl, cyl(...fg.P(du + dp, -0.95), 0.16, 2.58, 0.08, 0.075, 6), -1);
      }
    }
    for (let u = -72; u <= 72; u += 24) {
      putStreetLamp(...fg.P(u, 2.1), 0.87 + Math.PI * 0.5, false, 8.6);
    }

    /* Senayan Park (SPARK) Illuminated Waterfront Promenade Bollards & Seating hugging exact Telaga Senayan shoreline (-2571, 3190 -> -2519, 3073) */
    const sparkDeck = [
      [-2618, 3172], [-2596, 3156], [-2574, 3142], [-2552, 3128],
      [-2534, 3106], [-2518, 3082], [-2548, 3076], [-2578, 3092],
    ];
    for (let i = 0; i < sparkDeck.length; i++) {
      const [px, pz] = sparkDeck[i];
      LMK.put(matIron, cyl(px, pz, 0.12, 1.15, 0.12, 0.10, 6), -1);
      LMK.put(lbGlow,  cyl(px, pz, 1.15, 0.34, 0.13, 0.13, 8), -1);
      if (i % 2 === 0 && i < sparkDeck.length - 1) {
        const [nx, nz] = sparkDeck[i + 1];
        const ang = Math.atan2(nz - pz, nx - px);
        const fBench = frame((px + nx) * 0.5, (pz + nz) * 0.5, ang);
        LMK.put(matDeckWd, box(fBench, 0, -1.2, 0.16, 4.2, 0.52, 0.65), -1);
        LMK.put(matLeafD,  box(fBench, 0, -2.4, 0.16, 3.8, 0.68, 1.1), -1);
      }
    }
  }

  /* Register clean parked official/commuter vehicles across BPK RI, Kompas Gramedia & Palmerah lots */
  if (ctx.WORLD_ANCHORS && Array.isArray(ctx.WORLD_ANCHORS.parkedVehicles)) {
    const pv = ctx.WORLD_ANCHORS.parkedVehicles;
    const addParkedLot = (cx, cz, yaw, nCols, nRows, dx, dz, kind) => {
      const fl = frame(cx, cz, yaw);
      for (let r = 0; r < nRows; r++) {
        for (let c = 0; c < nCols; c++) {
          const [wx, wz] = fl.P((c - (nCols - 1) * 0.5) * dx, (r - (nRows - 1) * 0.5) * dz);
          pv.push({ x: wx, z: wz, rot: yaw, kind });
        }
      }
    };
    addParkedLot(-2662, 2468, -0.72, 5, 2, 3.1, 6.2, 'sedan');      // BPK RI courtyard parking
    addParkedLot(-3516, 2978,  1.57, 6, 1, 3.0, 5.8, 'sedan');      // Kompas Gramedia front parking (step_115.png)
    addParkedLot(-3040, 2612, -0.06, 5, 1, 3.1, 5.8, 'suv');        // Manggala Wanabakti Plaza parking
    addParkedLot(-3372, 2652, -1.24, 5, 1, 2.8, 5.2, 'sedan');      // Stasiun Palmerah commuter drop-off
  }
}
