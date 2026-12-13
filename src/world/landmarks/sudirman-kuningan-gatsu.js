import * as THREE from 'three';
import { mkOfficialLogoMat, mountLogoFlushOnRing, mountLogoOnFrame } from './official-logos.js';
import { put3DText, put3DTextOnRing, mk3DChannelMat } from './text-3d.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { resolveTreeSpeciesIndex } from '../vegetation/tree-clearance.js';
import { buildLouveredMepYard, buildBmuAndRoofSafety } from './tectonic-grammar.js';
import { safeRoofBox } from '../arch/tectonic-kernel.js';
import { initMegaKuningan } from './mega-kuningan.js';

/**
 * Jakarta Selatan Landmark Module D (`own: true` Photo-Verified Skyscraper Belt):
 * Covers Sudirman South, Semanggi, Mega Kuningan, Ciputra World, Gatot Subroto & HR Rasuna Said:
 *  - Fixes 4 critical OSM height defects:
 *      Gama Tower / Westin w227727799 (22m -> 285.5m!)
 *      Patra Jasa w484639235 (11.4m -> 80m!)
 *      Oakwood Premier Cozmo w657098272 (19m -> 165m!)
 *  - Signature architectural silhouettes verified from Wikimedia photography:
 *      Balai Sarbini (1965 ribbed aluminum dome), Sampoerna Strategic Square (twin neoclassical domes),
 *      Menara Astra (lotus V-crown + rounded horizontal louvers), Jakarta Mori (KPF curved glass nose +
 *      65% white louvered wing), Sahid Sudirman, WTC 1-6, BRI I/II, Bakrie Tower (3 undulating dark navy
 *      diagrid blades!), Telkom Landmark, Capital Place / Four Seasons, Ciputra World (Raffles sail crown,
 *      DBS wave hood, Lotte Mall, Tokopedia, RDTX), Kuningan City (terracotta louver mall + AXA elliptical
 *      tower + Denpasar white towers), Trinity, World Capital, SMBC, Wisma Mulia 1-2, Centennial, Bank Mega!
 */

export const SUDIRMAN_KUNINGAN_CURATION = {
  /* Sudirman South & Semanggi */
  w119742886:  { n: 'Lippo Mall Nusantara · Balai Sarbini · Gedung Veteran RI (Nobu Bank)', h: 84, st: 2, t: 'mall', own: true, note: 'Kompleks ikonik Simpang Semanggi: Lippo Mall Nusantara (renovasi 2025 berfasad kisi batik & louver modern), kubah piring aluminium Balai Sarbini (1965), & menara kaca toska Gedung Veteran RI (Graha Purna Yudha / Nobu National Bank).' },
  w116712467:  { n: 'Sampoerna Strategic Square (North Tower)', h: 158, st: 1, t: 'office', own: true, note: 'Menara utara kembar neoklasik granit mahoni-rosewood gelap (158 m, VERIFIED SV May 2025) berkolonnade mahkota 6 celah vertikal, terhubung atrium kubah kaca neoklasik & taman air mancur Jl. Jend. Sudirman.' },
  w116712470:  { n: 'Sampoerna Strategic Square (South Tower)', h: 158, st: 1, t: 'office', own: true, note: 'Menara selatan kembar granit mahoni-rosewood gelap Sampoerna Strategic Square (158 m, VERIFIED SV May 2025) berpilaster lengkung rapat dinding, mahkota kolonnade & logo 3D SAMPOERNA.' },
  w455441406:  { n: 'Menara Astra', h: 261.5, st: 2, t: 'office', own: true, note: 'Menara 47 lantai (261,5 m) karya Nikken Sekkei berkaca navy-gelap bersirip louver horizontal melengkung & mahkota teratai.' },
  w1098419496: { n: 'Jakarta Mori Tower', h: 266, st: 2, t: 'office', own: true, note: 'Menara kaca perak-es 58 lantai (266 m, VERIFIED SV May 2025) karya KPF bertumpu tepat di atas tapak 21 titik podium w1074441132, sayap kisi perak 65%, mahkota lentera bercahaya & porte-cochere 3D JAKARTA MORI TOWER.' },
  w469597080:  { n: 'Sahid Sudirman Centre', h: 258, st: 2, t: 'office', own: true, note: 'Pencakar langit 59 lantai (258 m) berkaca perak-biru berpilaster granit lebar & mahkota rangka baja terbuka.' },
  w120827530:  { n: 'Millennium Centennial Centre', h: 254, st: 2, t: 'office', own: true, note: 'Menara perkantoran 53 lantai (254 m) berkaca biru-sampanye berbidang bevel di Jl. Jend. Sudirman.' },
  w494146333:  { n: 'Sinarmas MSIG Tower', h: 245, st: 2, t: 'office', own: true, note: 'Menara perkantoran 48 lantai (245 m) berfasad kisi logam perak-biru karya Marchetti-Gould.' },
  w228957616:  { n: 'International Financial Centre (IFC) Tower 2', h: 213, st: 2, t: 'office', own: true, note: 'Menara perkantoran LEED Platinum 48 lantai (213 m) bergrid sirip peneduh horizontal perak.' },
  w120827477:  { n: 'Indofood Tower (Sudirman Plaza)', h: 158, st: 1, t: 'office', own: true, note: 'Menara perkantoran granit krem & kaca zamrud 38 lantai di koridor Sudirman.' },
  w120827515:  { n: 'World Trade Center 1 Jakarta', h: 90, st: 1, t: 'office', own: true, note: 'Gedung WTC 1 berfasad marmer putih horizontal & jendela lengkung setengah lingkaran ikonik di lantai puncak.' },
  w116712464:  { n: 'World Trade Center 2 Jakarta', h: 160, st: 2, t: 'office', own: true, note: 'Menara kaca biru-es modern 30 lantai bagian kompleks World Trade Center Jakarta.' },
  w456738046:  { n: 'World Trade Center 3 Jakarta', h: 209, st: 2, t: 'office', own: true, note: 'Menara flagship 44 lantai (209 m) WTC Jakarta berkaca jernih & mahkota rangka diagrid.' },
  w120827472:  { n: 'World Trade Center 5 Jakarta', h: 67, st: 1, t: 'office', own: true, note: 'Gedung perkantoran putih-gelap modernis bagian kompleks WTC Sudirman.' },
  w116712471:  { n: 'World Trade Center 6 Jakarta', h: 67, st: 1, t: 'office', own: true, note: 'Gedung perkantoran putih-gelap kembar di gerbang barat WTC Sudirman.' },
  w120834549:  { n: 'Gedung BRI II', h: 143, st: 2, t: 'office', own: true, note: 'Menara kantor pusat BRI (143 m, 1:1 foto bri2_pin.jpg): podium granit coklat-mahoni 3 lantai berderet 11 jendela persegi, shaft kaca cermin biru-langit dengan 11 jendela loteng putih, & mahkota layar kisi-kisi merah lengkung.' },
  w120837226:  { n: 'Gedung BRI I', h: 95, st: 2, t: 'office', own: true, note: 'Menara BRI I hasil renovasi modern (95 m, VERIFIED SV May 2025): fasad depan kaca biru-kobalt bersirip perak menghadap Jl. Sudirman diapit sayap pracetak putih diagonal menyudut di sisi NE/SW & signage 3D BRI.' },
  w120834557:  { n: 'Gedung Parkir BRI Sudirman', h: 27, st: 1, t: 'parking', own: true, note: 'Gedung parkir bertingkat 7 lapis kompleks BRI Sudirman dengan sirip spandrel beton putih horizontal, rongga parkir terbuka & dek parkir atap aktif.' },
  w484874670:  { n: 'Gedung Olahraga BRI Sudirman', h: 15, st: 1, t: 'sports_hall', own: true, note: 'Gedung Olahraga BRI beratap lengkung membran putih di sisi utara kompleks BRI Sudirman.' },
  w120827529:  { n: 'Wisma Intiland (Wisma Dharmala Sakti)', h: 110, st: 1, t: 'office', own: true, note: 'Mahakarya brutalisme tropis Paul Rudolph (1986, VERIFIED SV & Foto): 8 kolom silinder putih, 10 tingkat kanopi peneduh miring 45° bergaya pagoda tropis berteras hijau, kaca gelap cekung rapi & inti belakang putih beratap miring dengan 3D intiland.' },
  w119773303:  { n: 'Wisma GKBI', h: 136, st: 2, t: 'office', own: true, note: 'Menara perkantoran 37 lantai (136 m, HOK) berkaca reflektif hijau-toska berjenjang sudut dengan drum kaca silinder perak-biru & logo GKBI di puncak.' },
  w491265975:  { n: 'AIA Central', h: 163, st: 2, t: 'office', own: true, note: 'Menara perkantoran kaca biru-baja 41 lantai (163 m, VERIFIED SV Apr 2025) berlekuk bayangan horizontal bertingkat, mahkota kaca-perak rapi ber-MEP tersaring & huruf timbul 3D merah AIA.' },
  w1188471209: { n: 'Mangkuluhur City Apartment Tower A (Regent Residences)', h: 224, st: 2, t: 'apartments', own: true, note: 'Menara residensial & hotel mewah 224 m berkaca biru-slate gelap berbingkai logam charcoal menjulang di belakang Mangkuluhur City.' },
  w481932419:  { n: 'Mangkuluhur City Office Tower One (KEB Hana Bank)', h: 118, st: 2, t: 'office', own: true, note: 'Menara perkantoran 33 lantai berkaca perak-biru horizontal diapit sayap logam charcoal gelap, cekungan sky-terrace terbuka & lobi berkolom KEB Hana Bank.' },
  w1188471208: { n: 'Mangkuluhur Residences by Lorin', h: 128, st: 2, t: 'apartments', own: true, note: 'Menara apartemen mewah 36 lantai berkaca toska-slate gelap dengan celah inti vertikal, balkon berpagar perak & mahkota charcoal gelap.' },

  /* Mega Kuningan, Ciputra World, Gatot Subroto & HR Rasuna Said */
  w227727799:  { n: 'Gama Tower (The Westin Jakarta)', h: 285.5, st: 2, t: 'office', own: true, note: 'Pencakar langit 64 lantai (285,5 m, FIX bug OSM 22 m!): shaft kaca biru-perak, cekungan Westin & drum kaca bundar Henshin di puncak.' },
  w121129239:  { n: 'Bakrie Tower (Rasuna Epicentrum)', h: 214, st: 2, t: 'office', own: true, note: 'Mahakarya HOK: 3 bilah menara kaca biru-tengah-malam berdiagrid yang meliuk bergelombang (twisting Z-form).' },
  w156830023:  { n: 'Menara Telkom Landmark', h: 220, st: 2, t: 'office', own: true, note: 'Menara 52 lantai (220 m) karya Woods Bagot berfasad layar aluminium putih melengkung & taman langit.' },
  w396809778:  { n: 'Capital Place & Four Seasons Hotel', h: 215, st: 2, t: 'office', own: true, note: 'Karya Cesar Pelli: gelombang sirip peneduh aluminium perak horizontal di atas podium hotel batu Four Seasons.' },
  w659613480:  { n: 'Raffles Hotel & Residences (Ciputra World 1)', h: 253.3, st: 2, t: 'hotel', own: true, note: 'Menara kaca biru-toska 52 lantai (253,3 m) bermahkota layar miring melengkung di Ciputra World 1.' },
  w512873524:  { n: 'DBS Bank Tower (Ciputra World 1)', h: 194, st: 2, t: 'office', own: true, note: 'Menara perkantoran kaca toska kembar bermahkota tudung lengkung & logo merah-perak DBS.' },
  w512873522:  { n: 'Lotte Mall (Ciputra World 1)', h: 26, st: 2, t: 'mall', own: true, note: 'Mal flagship Ciputra World 1 berfasad pita kaca lengkung & batu hangat di Jl. Prof. Dr. Satrio.' },
  w484645138:  { n: 'Tokopedia Tower (Ciputra World 2)', h: 207, st: 2, t: 'office', own: true, note: 'Menara perkantoran 51 lantai (207 m) berkaca zamrud-perak bersirip vertikal modern.' },
  w798556614:  { n: 'RDTX Place', h: 196, st: 2, t: 'office', own: true, note: 'Menara perkantoran modern 47 lantai (196 m) berkaca biru-perak berteras di Jl. Prof. Dr. Satrio.' },
  w228763259:  { n: 'Kuningan City Mall', h: 38, st: 2, t: 'mall', own: true, note: 'Mal modern berfasad kisi-kisi terakota-tembaga horizontal & atrium kaca miring di Jl. Prof. Dr. Satrio.' },
  w660496973:  { n: 'AXA Tower (Kuningan City)', h: 195, st: 2, t: 'office', own: true, note: 'Menara kaca hijau-toska berdenah elips melengkung 45 lantai bermahkota rangka lengkung.' },
  w660496974:  { n: 'Denpasar Residence (Kuningan City)', h: 218, st: 2, t: 'apartments', own: true, note: 'Menara apartemen putih tinggi 53 lantai berujung lengkung di kompleks Kuningan City.' },
  w850317449:  { n: 'Trinity Tower', h: 246, st: 2, t: 'office', own: true, note: 'Menara perkantoran 50 lantai (246 m) berkaca perak-biru berpotongan bevel tegas di Rasuna Said.' },
  w657098275:  { n: 'World Capital Tower (Mega Kuningan)', h: 244.3, st: 2, t: 'office', own: true, note: 'Menara Grade-A 51 lantai (244,3 m) berkaca biru reflektif & mahkota kaca transparan miring di Mega Kuningan.' },
  w483378449:  { n: 'Menara SMBC (BTPN Tower)', h: 223, st: 2, t: 'office', own: true, note: 'Menara perkantoran 48 lantai (223 m) bergrid sirip logam perak-zamrud di pusat Mega Kuningan.' },
  w104760635:  { n: 'JW Marriott Hotel Jakarta', h: 128, st: 1, t: 'hotel', own: true, note: 'Hotel bintang 5 30 lantai berfasad batu kapur krem-hangat & kubah kecil klasik di Mega Kuningan.' },
  w657098272:  { n: 'Oakwood Premier Cozmo', h: 165, st: 2, t: 'hotel', own: true, note: 'Menara apartemen servis mewah 45 lantai (165 m, FIX bug OSM 19 m!) berkaca biru-perak di Mega Kuningan.' },
  w125699132:  { n: 'Cyber 2 Tower', h: 156, st: 2, t: 'office', own: true, note: 'Menara perkantoran kaca biru-gelap & bingkai aluminium perak di HR Rasuna Said.' },
  w483610514:  { n: 'Sopo Del Tower A', h: 167, st: 2, t: 'office', own: true, note: 'Menara perkantoran modern berfasad batu krem & kaca gelap bertingkat di Mega Kuningan.' },
  w483602802:  { n: 'Sopo Del Tower B', h: 156, st: 2, t: 'office', own: true, note: 'Menara kembar selatan kompleks Sopo Del Mega Kuningan.' },
  w484639237:  { n: 'Wisma Mulia 1', h: 195, st: 1, t: 'office', own: true, note: 'Menara perkantoran 54 lantai (195 m) ikonik Gatot Subroto berfasad granit krem & kaca keemasan bermahkota cincin.' },
  w484661246:  { n: 'Wisma Mulia 2', h: 128, st: 1, t: 'office', own: true, note: 'Menara kembar modern Wisma Mulia berfasad granit krem-perunggu di Jl. Gatot Subroto.' },
  w123422053:  { n: 'Centennial Tower', h: 164, st: 1, t: 'office', own: true, note: 'Menara perkantoran 45 lantai berpodium batu putih klasik & shaft kaca biru-toska di Gatot Subroto.' },
  w484639235:  { n: 'Patra Jasa Office Tower', h: 80, st: 1, t: 'office', own: true, note: 'Menara perkantoran ikonik 21 lantai (80 m, FIX bug OSM 11,4 m!) bersirip beton putih horizontal di persimpangan Kuningan.' },
  w120840856:  { n: 'Menara Jamsostek (North Tower)', h: 92, st: 2, t: 'office', own: true, note: 'Menara utara BPJS Ketenagakerjaan berkaca toska gelap & bingkai perak di Gatot Subroto.' },
  w156834772:  { n: 'Menara Jamsostek (South Tower)', h: 104, st: 2, t: 'office', own: true, note: 'Menara selatan Jamsostek berkaca toska gelap & puncak piramida perak.' },
  w120840850:  { n: 'Menara Bank Mega (Transmedia)', h: 80.5, st: 2, t: 'office', own: true, note: 'Menara kantor pusat Bank Mega & Transmedia berkaca perunggu-emas melengkung di Jl. Kapten Tendean.' },
  w483611797:  { n: 'Gedung Kementerian Perindustrian RI', h: 94, st: 1, t: 'government', own: true, note: 'Menara Kementerian Perindustrian RI di Jl. Gatot Subroto (94 m, 1:1 foto kemenperin.jpg): deret sirip beton pracetak putih vertikal membingkai celah kaca perunggu gelap, inti samping putih beremblem roda gigi hijau-marun & parapet 3D KEMENTERIAN PERINDUSTRIAN.' },
  w120840864:  { n: 'Balai Kartini', h: 18, st: 1, t: 'commercial', own: true, note: 'Paviliun konvensi neoklasik-modernis putih Balai Kartini di Jl. Gatot Subroto (1:1 foto balai_kartini.jpg): pilaster beralur, kornis dentil, pedimen segitiga depan, lentera atap piramida runcing & halaman palem kipas.' },
  w484855155:  { n: 'SMESCO Indonesia (SME Tower)', h: 56, st: 2, t: 'commercial', own: true, note: 'Pusat UKM Nasional SMESCO Indonesia di Jl. Gatot Subroto (56 m, 1:1 foto smesco_tower.jpg): podium pameran berpintu pedimen kaca UKM GALLERY & menara sayap-V kupu-kupu putih memeluk atrium kaca biru-safir bermahkota SME TOWER.' },
  w122152070:  { n: 'Kantor Pusat BPJS Ketenagakerjaan', h: 52.5, st: 1, t: 'office', own: true, note: 'Gedung Kantor Pusat BPJS Ketenagakerjaan di Jl. Gatot Subroto: fasad pita abu-putih horizontal terbelah poros kaca gelap vertikal & mahkota layar lengkung bertingkat.' },
};

export function initSudirmanKuninganGatsu(ctx) {
  const { frame, safeInset, hollowParapet, edges } = ctx.LK;
  const {
    LMK, LMSKIP, REC, addDet, archGlassPBR, archSolidPBR, box, cyl, ext, orient, pts2,
    matAndesite, matCyanGlass, mkCanvasPBR, patch, rep, spireM, w1Bronze, w1Champ, w1PO,
  } = ctx;
  const D = LMK;
  if (LMSKIP) {
    /* Suppress raw OSM building:part ghost cores so bespoke sculpted shafts never double-extrude! */
    for (const id of [
      'w1068757725', 'w1068757726', 'w484649876', 'w1386166562',
      'w850317450', 'w850317451', 'w850317452', // Gama/Westin shaft + crown slices rebuilt from the parent tower frame
      'w125114664', // Oakwood Premier Cozmo tower volume rebuilt at the curated 165 m parent height
      'w1337989634', 'w119918076', // Gedung Veteran RI/Nobu + Balai Sarbini inside the Lippo Nusantara bespoke assembly
    ]) LMSKIP.add(id);
  }

  const scaleR = (rg, k) => {
    let sx = 0, sz = 0; for (const p of rg) { sx += p[0]; sz += p[1]; }
    sx /= rg.length; sz /= rg.length;
    return rg.map(p => [sx + (p[0] - sx) * k, sz + (p[1] - sz) * k]);
  };
  /* Exact length²-weighted mod-90° orthogonal frame (ZERO PCA skew on squares & rectangles!) */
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
    const fr = frame(uc * ux + vc * vx, uc * uz + vc * vz, a0);
    return Object.assign(fr, { L: u1 - u0, W: v1 - v0, hL: (u1 - u0) * 0.5, hW: (v1 - v0) * 0.5 });
  };

  /* ---------- Photo-Verified Architectural PBR Materials (Distinct per Landmark!) ---------- */
  const matSkWhite   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xefede6, roughness: 0.42, metalness: 0.08 }), 'skWht',  { scale: 0.28, wetK: 0.18, floodK: 0.88 });
  const matSkSilver  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcad2dc, roughness: 0.28, metalness: 0.66 }), 'skSlv',  { scale: 0.34, wetK: 0.14 });
  const matSkAlum    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd6dce2, roughness: 0.24, metalness: 0.78 }), 'skAlm',  { scale: 0.30, wetK: 0.12 });
  const matSkCream   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdccdb7, roughness: 0.48, metalness: 0.08 }), 'skCrm',  { scale: 0.32, wetK: 0.20 });
  const matSkPinkGr  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9b4aa, roughness: 0.48, metalness: 0.10 }), 'skPnkG', { scale: 0.32, wetK: 0.20 });
  const matSkCopper  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa45e3d, roughness: 0.48, metalness: 0.26 }), 'skCop',  { scale: 0.34, wetK: 0.18 });
  const matSkDark    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.42, metalness: 0.52 }), 'skDk',   { scale: 0.36, wetK: 0.20 });
  const matSkRoof    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.76, metalness: 0.14 }), 'skRf',   { scale: 0.42, wetK: 0.22 });
  const matSkCrimson = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc42a2a, roughness: 0.38, metalness: 0.24 }), 'skCrmR', { scale: 0.38, wetK: 0.16 });
  const matSkGreen   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x346f3a, roughness: 0.86, metalness: 0.0 }),  'skGrn',  { scale: 0.46, wetK: 0.12 });
  const matSkTerra   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8f5b48, roughness: 0.56, metalness: 0.08 }), 'skTrr',  { scale: 0.36, wetK: 0.22 });
  const matSkHeliGrn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b7a48, roughness: 0.72, metalness: 0.04 }), 'skHlG',  { scale: 0.42, wetK: 0.20 });

  /* Menara Astra real Nikken Sekkei silvery-blue / emerald-gunmetal reflective glass (SV Oct 2024 & May 2025!) */
  const matAstraGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x426478, roughness: 0.05, metalness: 0.28, ...w1PO }), 'astGls', { floorH: 4.0, bayW: 1.9, envBoost: 2.25, nightLit: 1.40 });
  const matSahidGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2a4054, roughness: 0.05, metalness: 0.26, ...w1PO }), 'shdGls', { floorH: 4.0, bayW: 1.9, envBoost: 2.15, nightLit: 1.38 });
  const matMsigGlass    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x627c90, roughness: 0.05, metalness: 0.24, ...w1PO }), 'msgGls', { floorH: 4.0, bayW: 1.9, envBoost: 2.18, nightLit: 1.34 });
  const matBronzeGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2e2a25, roughness: 0.06, metalness: 0.22, ...w1PO }), 'indBrzG',{ floorH: 3.8, bayW: 1.9, envBoost: 1.90, nightLit: 1.38, warmTint: true });
  const matAstra3DWhite = mk3DChannelMat(patch, rep, 'sk3dWh', 0xf6f8fc, 'vec3(1.30, 1.34, 1.42)', { dayGlow: 0.18, nightGlow: 1.85 });
  const matAstra3DNavy  = mk3DChannelMat(patch, rep, 'sk3dNv', 0x123e84, 'vec3(0.32, 0.70, 1.48)', { dayGlow: 0.18, nightGlow: 1.75 });
  const matAstra3DRed   = mk3DChannelMat(patch, rep, 'sk3dRd', 0xd6242a, 'vec3(1.48, 0.24, 0.20)', { dayGlow: 0.18, nightGlow: 1.85 });
  const matMoriGlass    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x6c90aa, roughness: 0.05, metalness: 0.22, ...w1PO }), 'mriGls', { floorH: 4.1, bayW: 2.0, envBoost: 2.15, nightLit: 1.32 });
  const matGamaGlass    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x385a74, roughness: 0.06, metalness: 0.24, ...w1PO }), 'gamGls', { floorH: 4.0, bayW: 2.0, envBoost: 2.05, nightLit: 1.38 });
  const matBakrieGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x132036, roughness: 0.05, metalness: 0.30, ...w1PO }), 'bkrGls', { floorH: 4.0, bayW: 1.8, envBoost: 2.10, nightLit: 1.30 });
  const matCiputraGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x226878, roughness: 0.06, metalness: 0.22, ...w1PO }), 'cipGls', { floorH: 4.0, bayW: 2.0, envBoost: 2.08, nightLit: 1.34 });
  const matAxaGlass     = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x185c5c, roughness: 0.06, metalness: 0.22, ...w1PO }), 'axaGls', { floorH: 3.9, bayW: 2.0, envBoost: 2.02, nightLit: 1.32 });
  const matGoldGlass    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x625236, roughness: 0.06, metalness: 0.30, ...w1PO }), 'gldGls', { floorH: 3.9, bayW: 2.1, envBoost: 2.00, nightLit: 1.30 });
  const matSlateGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x263c50, roughness: 0.06, metalness: 0.22, ...w1PO }), 'sltGls', { floorH: 4.0, bayW: 2.0, envBoost: 1.96, nightLit: 1.28 });

  const matRimWarm = patch(new THREE.MeshStandardMaterial({ color: 0xfff2d8, roughness: 0.22, emissive: 0xffd07a, emissiveIntensity: 0.06 }), 'skRmW', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.30, 1.05, 0.68) * (0.03 + 1.25 * uNight);');
  });
  const matRimCool = patch(new THREE.MeshStandardMaterial({ color: 0xdcf4ff, roughness: 0.20, emissive: 0x6ec6ff, emissiveIntensity: 0.06 }), 'skRmC', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.55, 1.00, 1.42) * (0.03 + 1.20 * uNight);');
  });

  /* ---------- Official Bundled Logos via official-logos.js ---------- */
  const logoAstra       = mkOfficialLogoMat(ctx, 'astra',        { mode: 'fascia', bg: '#0c1828', accent: '#3aa0e8', invertDarkToWhite: true, wPx: 512, hPx: 160, padX: 0.08, padY: 0.12 });
  const logoMori        = mkOfficialLogoMat(ctx, 'jakarta-mori', { mode: 'fascia', bg: '#111d2a', accent: '#4cb8ec', wPx: 512, hPx: 160, padX: 0.06, padY: 0.10 });
  const logoSahid       = mkOfficialLogoMat(ctx, 'sahid',        { mode: 'fascia', bg: '#101d2e', accent: '#74baee', wPx: 512, hPx: 160, padX: 0.06, padY: 0.10 });
  const logoWtc         = mkOfficialLogoMat(ctx, 'wtc-jakarta',  { mode: 'fascia', bg: '#132234', accent: '#aacce8', wPx: 512, hPx: 160, padX: 0.08, padY: 0.10 });
  const logoBri         = mkOfficialLogoMat(ctx, 'bri',          { mode: 'fascia', bg: '#f6f8fc', accent: '#00529c', wPx: 512, hPx: 160, padX: 0.08, padY: 0.12 });
  const logoSampoerna   = mkOfficialLogoMat(ctx, 'sampoerna',    { mode: 'fascia', bg: '#1a1612', accent: '#d4ae5c', wPx: 512, hPx: 160, padX: 0.06, padY: 0.10 });
  const logoAia         = mkOfficialLogoMat(ctx, 'aia',          { mode: 'fascia', bg: '#ffffff', accent: '#d31145', wPx: 512, hPx: 160, padX: 0.08, padY: 0.14 });
  const logoSinarmas    = mkOfficialLogoMat(ctx, 'sinarmas',     { mode: 'fascia', bg: '#161a20', accent: '#d92828', invertDarkToWhite: true, wPx: 512, hPx: 160, padX: 0.08, padY: 0.12 });
  const logoWestin      = mkOfficialLogoMat(ctx, 'westin',       { mode: 'fascia', bg: '#16202a', accent: '#d8e4ec', invertDarkToWhite: true, wPx: 512, hPx: 150, padX: 0.08, padY: 0.14 });
  const logoSeabank     = mkOfficialLogoMat(ctx, 'seabank',      { mode: 'fascia', bg: '#142030', accent: '#f36f21', invertDarkToWhite: true, wPx: 512, hPx: 150, padX: 0.08, padY: 0.12 });
  const logoBakrie      = mkOfficialLogoMat(ctx, 'bakrie',       { mode: 'fascia', bg: '#0f1726', accent: '#e23e2a', wPx: 512, hPx: 160, padX: 0.08, padY: 0.10 });
  const logoTelkom      = mkOfficialLogoMat(ctx, 'telkom',       { mode: 'fascia', bg: '#f8f8fa', accent: '#e21c24', wPx: 512, hPx: 160, padX: 0.08, padY: 0.12 });
  const logoFourSeasons = mkOfficialLogoMat(ctx, 'four-seasons', { mode: 'fascia', bg: '#181614', accent: '#e0c68c', wPx: 512, hPx: 160, padX: 0.06, padY: 0.10 });
  const logoRaffles     = mkOfficialLogoMat(ctx, 'raffles',      { mode: 'fascia', bg: '#141a20', accent: '#d6b66a', invertDarkToWhite: true, wPx: 512, hPx: 160, padX: 0.08, padY: 0.12 });
  const logoDbs         = mkOfficialLogoMat(ctx, 'dbs',          { mode: 'fascia', bg: '#16222c', accent: '#e01e24', invertDarkToWhite: true, wPx: 512, hPx: 160, padX: 0.08, padY: 0.12 });
  const logoTokopedia   = mkOfficialLogoMat(ctx, 'tokopedia',    { mode: 'fascia', bg: '#122218', accent: '#42b549', invertDarkToWhite: true, wPx: 512, hPx: 160, padX: 0.08, padY: 0.12 });
  const logoAxa         = mkOfficialLogoMat(ctx, 'axa',          { mode: 'fascia', bg: '#102446', accent: '#e0242a', wPx: 512, hPx: 160, padX: 0.10, padY: 0.12 });
  const logoSmbc        = mkOfficialLogoMat(ctx, 'smbc',         { mode: 'fascia', bg: '#0c3022', accent: '#80c832', invertDarkToWhite: true, wPx: 512, hPx: 160, padX: 0.08, padY: 0.12 });
  const logoJw          = mkOfficialLogoMat(ctx, 'jw-marriott',  { mode: 'fascia', bg: '#181410', accent: '#d6b062', wPx: 512, hPx: 160, padX: 0.06, padY: 0.10 });
  const logoBankMega    = mkOfficialLogoMat(ctx, 'bank-mega',    { mode: 'fascia', bg: '#1a1610', accent: '#f29f05', invertDarkToWhite: true, wPx: 512, hPx: 160, padX: 0.08, padY: 0.12 });
  const logoPlazaSem    = mkOfficialLogoMat(ctx, 'plaza-semanggi', { mode: 'fascia', bg: '#181a22', accent: '#d8b056', wPx: 512, hPx: 160, padX: 0.06, padY: 0.10 });
  const logoIndofood    = mkOfficialLogoMat(ctx, 'indofood',       { mode: 'fascia', bg: '#f8f9fc', accent: '#0f3c86', wPx: 512, hPx: 160, padX: 0.08, padY: 0.12 });
  const logoStarbucks   = mkOfficialLogoMat(ctx, 'starbucks',      { mode: 'fascia', bg: '#16382c', accent: '#00704a', wPx: 384, hPx: 160, padX: 0.12, padY: 0.10 });
  const logoBcaSk       = mkOfficialLogoMat(ctx, 'bca',            { mode: 'fascia', bg: '#ffffff', accent: '#00529c', wPx: 384, hPx: 144, padX: 0.10, padY: 0.14 });
  const logoMandiriSk   = mkOfficialLogoMat(ctx, 'mandiri',        { mode: 'fascia', bg: '#ffffff', accent: '#003d79', wPx: 384, hPx: 144, padX: 0.10, padY: 0.14 });
  const logoBniSk       = mkOfficialLogoMat(ctx, 'bni',            { mode: 'fascia', bg: '#ffffff', accent: '#006677', wPx: 384, hPx: 144, padX: 0.10, padY: 0.14 });
  const logoIndomaretSk = mkOfficialLogoMat(ctx, 'indomaret',      { mode: 'fascia', bg: '#ffffff', accent: '#0f56b8', wPx: 384, hPx: 144, padX: 0.08, padY: 0.14 });
  const logoJneSk       = mkOfficialLogoMat(ctx, 'jne',            { mode: 'fascia', bg: '#ffffff', accent: '#0f3c86', wPx: 384, hPx: 144, padX: 0.10, padY: 0.14 });

  const hollowRim = (ring, y0, y1, oSc = 0.96, iSc = 0.88) => ext([scaleR(ring, oSc), [...scaleR(ring, iSc)].reverse()], y0, y1);
  /* 4-wall hollow rectangular parapet (corner-trimmed so zero walls overlap or z-fight on rooftops!) */
  const putHollowBoxParapet = (rf, y0, h, L, W, th, mat, fid) => {
    LMK.put(mat, box(rf, 0, +(W * 0.5 - th * 0.5), y0, L, h, th), fid);
    LMK.put(mat, box(rf, 0, -(W * 0.5 - th * 0.5), y0, L, h, th), fid);
    const inW = Math.max(0.5, W - th * 2);
    LMK.put(mat, box(rf, +(L * 0.5 - th * 0.5), 0, y0, th, h, inW), fid);
    LMK.put(mat, box(rf, -(L * 0.5 - th * 0.5), 0, y0, th, h, inW), fid);
  };
  const addCleanCrown = (ring, H, pMat, rimMat, fid, crownH = 5.0, oSc = 0.95, iSc = 0.87) => {
    LMK.put(pMat, hollowRim(ring, H - 0.5, H + crownH, oSc, iSc), fid);
    LMK.put(matSkRoof, ext([scaleR(ring, iSc + 0.01)], H - 0.5, H + 0.9), fid);
    LMK.put(matSkDark, ext([scaleR(ring, 0.52)], H + 0.9, H + Math.min(3.8, crownH * 0.72)), fid);
    LMK.put(rimMat, hollowRim(ring, H + crownH - 0.42, H + crownH + 0.06, oSc + 0.006, oSc - 0.018), fid);
  };
  const addVerticalFins = (f, L, W, y0, y1, nU, nV, finMat, fid, th = 0.55, proj = 0.85) => {
    const h = y1 - y0;
    for (let i = 0; i < nU; i++) {
      const u = ((i / Math.max(1, nU - 1)) - 0.5) * L * 0.90;
      for (const sd of [-1, 1]) LMK.put(finMat, box(f, u, sd * (W * 0.5), y0, th, h, proj), fid);
    }
    for (let j = 0; j < nV; j++) {
      const v = ((j / Math.max(1, nV - 1)) - 0.5) * W * 0.90;
      for (const sd of [-1, 1]) LMK.put(finMat, box(f, sd * (L * 0.5), v, y0, proj, h, th), fid);
    }
  };

  /* =========================================================================
     1) LIPPO MALL NUSANTARA (2025) · BALAI SARBINI (1965) · GEDUNG VETERAN RI / NOBU NATIONAL BANK (w119742886)
        1:1 Photo & Satellite Verified (Lippo Mall Nusantara 2025, plazasem_2.jpg, sarbini_2.jpg, semanggi_overlay_z18.png!):
        - Balai Sarbini: exact satellite center (-1446.4, 3982.2), Ø 46 m low inverted-saucer aluminum dome +
          24 vertical concrete drum buttresses + circular soffit glow + cable-stayed west lobby porch
        - Curved Green-Planted Parking Amphitheater Crescent wrapping N/NE/E behind Balai Sarbini (leaving W/Semanggi view open!)
        - Lippo Mall Nusantara (2025 Renovation): warm-taupe geometric batik-lattice mid-band, dark metallic
          horizontal louver crown, 3-story storefront glass + corrugated metal awning, LIPPO MALL NUSANTARA,
          CINÉPOLIS, & DECATHLON signage
        - Gedung Veteran RI (Graha Purna Yudha / Nobu National Bank): exact satellite footprint (-1478.4, 4024.9),
          bright aqua-teal glass box (70 m) + bold red NOBU BANK fascia + taller stepped silver-louvered core tower (84.5 m)!
     ========================================================================= */
  {
    const matLippoTaupe = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa79f95, roughness: 0.56, metalness: 0.12 }), 'lmnTpe', { scale: 0.30, wetK: 0.20, floodK: 0.85 });
    const matLippoBatik = mkCanvasPBR(512, 256, 'lmnBatik', (c, W, H) => {
      c.fillStyle = '#9c958c'; c.fillRect(0, 0, W, H);
      /* Upper pixel-mosaic band + lower vertical diamond batik lattice (exact Lippo Mall Nusantara 2025 facade!) */
      for (let y = 0; y < H * 0.45; y += 22) {
        for (let x = 0; x < W; x += 28) {
          c.fillStyle = ((x + y) % 56 === 0) ? '#b5aea4' : ((x * 3 + y) % 84 === 0) ? '#847e76' : '#9c958c';
          c.fillRect(x, y, 26, 20);
        }
      }
      c.fillStyle = '#8b847b'; c.fillRect(0, H * 0.45, W, H * 0.55);
      c.strokeStyle = '#d4cec4'; c.lineWidth = 3.2;
      for (let x = 0; x < W; x += 24) {
        c.beginPath();
        c.moveTo(x + 12, H * 0.48); c.lineTo(x + 22, H * 0.72); c.lineTo(x + 12, H * 0.96); c.lineTo(x + 2, H * 0.72); c.closePath();
        c.stroke();
      }
    }, { roughness: 0.52, metalness: 0.16 });
    const matLippoLouver = mkCanvasPBR(256, 256, 'lmnLvr', (c, W, H) => {
      c.fillStyle = '#36393e'; c.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 14) {
        c.fillStyle = (y % 28 === 0) ? '#8c8a84' : '#6c6b67';
        c.fillRect(0, y, W, 6);
      }
      c.fillStyle = '#24272c';
      for (let x = 0; x < W; x += 48) c.fillRect(x, 0, 4, H);
    }, { roughness: 0.42, metalness: 0.48 });
    const matGvriAqua = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x4db5ae, roughness: 0.06, metalness: 0.22, ...w1PO }), 'gvriAq', { floorH: 3.6, bayW: 1.9, envBoost: 2.12, nightLit: 1.32 });
    const matGvriLouver = mkCanvasPBR(256, 256, 'gvriLvr', (c, W, H) => {
      c.fillStyle = '#d4d6d8'; c.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 9) {
        c.fillStyle = '#3c434a'; c.fillRect(0, y, W, 4);
      }
      c.fillStyle = '#e8eaec';
      c.fillRect(0, 0, 12, H); c.fillRect(W - 12, 0, 12, H);
    }, { roughness: 0.40, metalness: 0.42 });
    const matSarbiniDome = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xeaece8, roughness: 0.34, metalness: 0.46 }), 'srbDm', { scale: 0.26, wetK: 0.16, floodK: 0.92 });

    const signLippoMain = mkOfficialLogoMat(ctx, null, {
      bg: '#2c3036', wPx: 768, hPx: 192, dayGlow: 0.10, nightGain: 1.75,
      extraDraw: (c, W, H) => {
        for (let y = 8; y < H - 8; y += 14) { c.fillStyle = 'rgba(180,176,168,0.22)'; c.fillRect(0, y, W, 5); }
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 84px "Helvetica Neue", Arial, sans-serif';
        c.fillText('LIPPO MALL', W * 0.5, H * 0.42);
        c.font = '600 38px "Helvetica Neue", Arial, sans-serif';
        c.fillStyle = '#f2ede4';
        c.fillText('N  U  S  A  N  T  A  R  A', W * 0.5, H * 0.80);
      },
    });
    const signNobuBank = mkOfficialLogoMat(ctx, null, {
      bg: '#d41f2c', wPx: 512, hPx: 144, dayGlow: 0.12, nightGain: 1.65,
      extraDraw: (c, W, H) => {
        c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 4; c.strokeRect(4, 4, W - 8, H - 8);
        c.fillStyle = '#ffffff';
        c.beginPath(); c.arc(76, H * 0.5, 42, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#d41f2c';
        c.beginPath(); c.arc(76, H * 0.5, 34, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff'; c.font = '800 38px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('N', 76, H * 0.52);
        c.font = '800 58px "Helvetica Neue", Arial, sans-serif'; c.textAlign = 'left';
        c.fillText('NOBU BANK', 136, H * 0.52);
      },
    });
    const signCinepolis = mkOfficialLogoMat(ctx, null, {
      bg: '#1c3d72', wPx: 320, hPx: 128, dayGlow: 0.10, nightGain: 1.55,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '700 54px "Helvetica Neue", Arial, sans-serif';
        c.fillText('cinépolis', W * 0.5, H * 0.45);
        c.font = '600 22px "Helvetica Neue", Arial, sans-serif';
        c.fillStyle = '#d4e4ff';
        c.fillText('CINEMAS', W * 0.64, H * 0.78);
      },
    });
    const signDecathlon = mkOfficialLogoMat(ctx, null, {
      bg: '#0070ba', wPx: 384, hPx: 120, dayGlow: 0.08, nightGain: 1.50,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 50px "Helvetica Neue", Arial, sans-serif';
        c.fillText('DECATHLON', W * 0.5, H * 0.52);
      },
    });
    const signPermataAtm = mkOfficialLogoMat(ctx, null, {
      bg: '#00573d', wPx: 384, hPx: 112, dayGlow: 0.14, nightGain: 1.85,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#8cc63f'; c.fillRect(0, H - 14, W, 14);
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 40px "Helvetica Neue", Arial, sans-serif';
        c.fillText('PermataBank ATM', W * 0.5, H * 0.44);
      },
    });

    addDet('w119742886', ({ fid, ring }) => {
      /* 1A) Ground Plaza & Lower Concourse Apron following exact OSM footprint (leaves Balai Sarbini plaza open!) */
      LMK.put(matLippoTaupe, ext([safeInset(ring, 0.25)], -0.15, 3.6), fid);

      /* 1B) BALAI SARBINI (1965) — EXACT Satellite Center (-1446.4, 3982.2), Ø 46 m Low Saucer Aluminum Dome! */
      const bx = -1446.4, bz = 3982.2;
      LMK.put(matSkWhite,     cyl(bx, bz, -0.15, 13.4, 21.6, 22.6, 36), fid);
      LMK.put(matSlateGlass,  cyl(bx, bz, 3.6, 8.6, 22.2, 22.8, 36), fid);
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        LMK.put(matSkWhite, cyl(bx + Math.cos(a) * 23.0, bz + Math.sin(a) * 23.0, 0.0, 13.8, 0.56, 0.44, 6), fid);
      }
      /* Projecting circular saucer rim (dy=1.65m > 1.50m so LMK never culls!) + warm soffit ring */
      LMK.put(matSkSilver,    cyl(bx, bz, 12.8, 1.65, 24.4, 23.9, 36), fid);
      LMK.put(matRimWarm,     new THREE.TorusGeometry(24.3, 0.24, 6, 36).rotateX(Math.PI * 0.5).translate(bx, 13.1, bz), fid);
      /* Iconic low inverted-saucer white/aluminum roof dome (y=14.1 -> 22.2 m, exact sarbini_2.jpg & sarbini_3.jpg profile!) */
      const gDome = new THREE.SphereGeometry(23.8, 36, 16, 0, Math.PI * 2, 0, Math.PI * 0.44)
        .scale(1, 0.36, 1).translate(bx, 13.9, bz);
      LMK.put(matSarbiniDome, gDome, fid);
      LMK.put(matSkAlum,      cyl(bx, bz, 22.1, 0.55, 3.4, 3.0, 16), fid);
      /* West-facing cable-stayed entrance lobby canopy & twin steel masts (sarbini_3.jpg bottom-left!) */
      const fbPort = frame(bx - 21.0, bz + 8.5, 2.55);
      LMK.put(matSkAlum, box(fbPort, 0, 0, 5.2, 13.0, 0.45, 7.2), fid);
      for (const du of [-4.2, 4.2]) {
        LMK.put(matSkSilver, cyl(...fbPort.P(du, 1.8), 0.0, 9.6, 0.24, 0.18, 8), fid);
      }

      /* 1C) Curved Multi-Level Green-Planted Parking Amphitheater Crescent wrapping N/NE/E behind Balai Sarbini (sarbini_2.jpg!) */
      const nArc = 11, a0 = -1.96, a1 = 0.62; // sweeps N -> NE -> E -> SE strictly inside OSM ring, leaving W/SW Semanggi side open!
      const rIn = 26.8, rOut = 37.8;
      for (let i = 0; i < nArc; i++) {
        const ta = a0 + (i / nArc) * (a1 - a0), tb = a0 + ((i + 1) / nArc) * (a1 - a0);
        const tm = (ta + tb) * 0.5, segLen = (tb - ta) * ((rIn + rOut) * 0.5) + 0.55;
        const fx = bx + Math.cos(tm) * ((rIn + rOut) * 0.5);
        const fz = bz + Math.sin(tm) * ((rIn + rOut) * 0.5);
        const fArc = frame(fx, fz, tm + Math.PI * 0.5);
        /* Stepped terraced amphitheater parking body + dark shadow bays + planted green planter balconies (sarbini_3.jpg left!) */
        LMK.put(matSkDark,     box(fArc, 0, 0, 3.4, segLen, 19.6, rOut - rIn - 1.2), fid);
        LMK.put(matLippoTaupe, box(fArc, 0, 0, 3.4, segLen + 0.15, 2.2, rOut - rIn), fid);
        for (const yLvl of [7.8, 12.2, 16.6, 21.0]) {
          LMK.put(matLippoTaupe, box(fArc, 0, 0, yLvl, segLen + 0.2, 1.62, rOut - rIn + 0.4), fid);
          LMK.put(matSkGreen,    box(fArc, 0, -(rOut - rIn) * 0.5 - 0.18, yLvl + 1.15, segLen * 0.88, 0.72, 0.75), fid);
        }
        LMK.put(matSkRoof,  box(fArc, 0, 0, 22.6, segLen + 0.2, 1.0, rOut - rIn - 0.4), fid);
        LMK.put(matSkWhite, box(fArc, 0, +(rOut - rIn) * 0.5 + 0.15, 3.4, 0.55, 20.6, 0.65), fid);
      }

      /* 1D) LIPPO MALL NUSANTARA (2025 RENOVATION) — SE Retail Atrium Wing & SW Flagship Corner facing Simpang Semanggi! */
      const angSE = Math.atan2(4094.5 - 4008.5, -1490.5 - (-1372.5)); // aligns cleanly along SE Jl. Garnisun Dalam edge
      /* Main SE/E Mall Wing (between Balai Sarbini and Jl. Garnisun Dalam) */
      const fSE = frame(-1427.5, 4032.5, angSE);
      LMK.put(matLippoTaupe,  box(fSE, 0, 0, 0.0, 92.0, 4.2, 26.0), fid);
      LMK.put(matSlateGlass,  box(fSE, 0, 0, 4.2, 91.2, 9.6, 25.4), fid);
      LMK.put(matSkAlum,      box(fSE, 0, 0, 4.3, 94.0, 0.52, 28.4), fid); // corrugated silver street awning canopy!
      for (let du = -42; du <= 42; du += 7.0) {
        LMK.put(matLippoTaupe, box(fSE, du, 0, 4.2, 0.85, 9.8, 26.1), fid);
      }
      LMK.put(matLippoBatik,  box(fSE, 0, 0, 13.8, 92.6, 5.4, 26.4), fid);
      LMK.put(matLippoLouver, box(fSE, 0, 0, 19.2, 93.0, 5.8, 26.8), fid);
      LMK.put(matSkRoof,      box(fSE, 0, 0, 24.4, 88.0, 1.1, 23.0), fid);
      /* Iconic 2025 Lippo Mall Nusantara signage facing SE (Jl. Garnisun) & Cinépolis + Decathlon billboards! */
      mountLogoOnFrame(ctx, fSE, -12.0, -13.65, 22.2, 24.0, 5.2, Math.PI, signLippoMain, { mat: matSkDark, depth: 0.35, fid });
      mountLogoOnFrame(ctx, fSE,  16.0, -13.55, 16.8,  9.5, 3.6, Math.PI, signCinepolis, { mat: matSkDark, depth: 0.30, fid });
      mountLogoOnFrame(ctx, fSE, -30.0, -13.55, 16.8, 12.0, 3.4, Math.PI, signDecathlon, { mat: matSkDark, depth: 0.30, fid });

      /* SW Chamfered Flagship Corner Wing facing Simpang Semanggi / Jl. Gatot Subroto (exact sarbini_3.jpg hero view!) */
      const fSW = frame(-1481.5, 4059.5, angSE);
      LMK.put(matLippoTaupe,  box(fSW, 0, 0, 0.0, 44.0, 4.2, 30.0), fid);
      LMK.put(matSlateGlass,  box(fSW, 0, 0, 4.2, 43.2, 9.6, 29.2), fid);
      LMK.put(matSkAlum,      box(fSW, 0, 0, 4.3, 46.2, 0.52, 32.4), fid);
      LMK.put(matLippoBatik,  box(fSW, 0, 0, 13.8, 44.6, 5.4, 30.4), fid);
      LMK.put(matLippoLouver, box(fSW, 0, 0, 19.2, 45.0, 5.8, 30.8), fid);
      LMK.put(matSkRoof,      box(fSW, 0, 0, 24.4, 41.0, 1.1, 27.0), fid);
      /* Hero LIPPO MALL NUSANTARA illuminated crown sign facing SW/W toward Simpang Semanggi (+u) & SE (-v)! */
      mountLogoOnFrame(ctx, fSW,  22.75, 0.0, 22.2, 22.0, 5.0, Math.PI * 0.5, signLippoMain, { mat: matSkDark, depth: 0.35, fid });
      mountLogoOnFrame(ctx, fSW,  22.65, 6.5, 16.8,  9.2, 3.5, Math.PI * 0.5, signCinepolis, { mat: matSkDark, depth: 0.30, fid });
      mountLogoOnFrame(ctx, fSW,  0.0, -15.65, 22.2, 22.0, 5.0, Math.PI, signLippoMain, { mat: matSkDark, depth: 0.35, fid });
      mountLogoOnFrame(ctx, fSW,  10.0, -15.55, 10.0, 11.5, 3.2, Math.PI, signNobuBank, { mat: matSkDark, depth: 0.28, fid });

      /* 1E) GEDUNG VETERAN RI (GRAHA PURNA YUDHA / NOBU NATIONAL BANK TOWER — 1:1 plazasem_2.jpg & satellite!)
             EXACT satellite center (-1478.4, 4024.9), aligned parallel to NE/SE edges (ang=0.865 rad):
             - Bright aqua-teal curtain-wall box (31.5 m x 38.5 m, y=18..70 m) with crisp silver mullion grid
             - Bold red NOBU BANK corporate sign on NW Semanggi face & SE face
             - Taller stepped white-and-silver horizontal-louvered stair/elevator core tower (y=18..84.5 m) on NE flank! */
      const vf = frame(-1475.8, 4028.0, 0.865); // +u = SE, -u = NW (facing Simpang Semanggi!), +v = SW, -v = NE (100% strictly inside OSM ring!)
      LMK.put(matLippoTaupe, box(vf, 0, 0, 0.0, 30.8, 18.2, 36.8), fid);
      LMK.put(matGvriAqua,   box(vf, 0, 0, 18.0, 30.2, 52.0, 36.2), fid);
      /* Crisp silver structural corner & horizontal parapet coping (dy=1.65m -> permanent!) */
      LMK.put(matSkAlum,     box(vf, 0, 0, 69.2, 30.8, 1.85, 36.8), fid);
      LMK.put(matSkRoof,     box(vf, 0, 0, 70.6, 28.0, 0.85, 34.0), fid);
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        LMK.put(matSkSilver, box(vf, su * 15.15, sv * 18.15, 18.0, 0.65, 53.0, 0.65), fid);
      }
      /* Rooftop triangular steel ornament frame on SW corner (visible top-right of plazasem_2.jpg!) */
      LMK.put(matSkAlum, box(vf, -6.0, 13.5, 71.4, 0.55, 5.2, 9.2), fid);
      /* TALLER STEPPED WHITE-AND-SILVER HORIZONTAL-LOUVERED CORE TOWER on NE flank (plazasem_2.jpg top-left!) */
      LMK.put(matGvriLouver, box(vf, -5.5, -17.2, 18.0, 14.4, 59.5, 13.2), fid);
      LMK.put(matSkWhite,    box(vf, -5.5, -17.2, 76.8, 15.0, 1.65, 13.8), fid);
      LMK.put(matGvriLouver, box(vf, -5.5, -17.2, 78.4, 9.4, 6.2, 8.6), fid);
      LMK.put(matSkWhite,    box(vf, -5.5, -17.2, 84.4, 9.8, 0.75, 9.0), fid);
      LMK.put(spireM,        cyl(...vf.P(-5.5, -17.2), 85.0, 7.5, 0.16, 0.05, 6), fid);
      /* Bold Red NOBU BANK Fascia Sign on NW (-u, facing Simpang Semanggi!) & SE (+u) upper aqua-glass faces! */
      mountLogoOnFrame(ctx, vf, -15.35, 0.0, 61.5, 17.2, 4.4, -Math.PI * 0.5, signNobuBank, { mat: matSkDark, depth: 0.32, fid });
      mountLogoOnFrame(ctx, vf, +15.35, 0.0, 61.5, 17.2, 4.4, +Math.PI * 0.5, signNobuBank, { mat: matSkDark, depth: 0.32, fid });

      /* 1F) PERMATA BANK ATM PAVILION & LIPPO MALL NUSANTARA NW FORECOURT PLAZA (1:1 satellite media_1796514995773_e2b0df5e.jpg!) */
      const fAtm = frame(-1474.5, 3964.0, -0.66);
      LMK.put(matSkSilver,  box(fAtm, 0, 0, -0.10, 8.6, 0.32, 5.4), fid);
      LMK.put(matCyanGlass, box(fAtm, 0, 0, 0.22, 7.2, 3.05, 3.8), fid);
      LMK.put(matSkDark,    box(fAtm, 0, 0, 3.25, 8.2, 0.85, 4.8), fid);
      for (const sd of [-1, 1]) LMK.put(matSkSilver, box(fAtm, sd * 3.7, 0, 0.22, 0.26, 3.1, 3.9), fid);
      mountLogoOnFrame(ctx, fAtm, 0, -2.46, 3.68, 7.2, 0.92, Math.PI, signPermataAtm, { mat: matSkDark, depth: 0.16, fid });
      mountLogoOnFrame(ctx, fAtm, 0, +2.46, 3.68, 7.2, 0.92, 0,       signPermataAtm, { mat: matSkDark, depth: 0.16, fid });
    });
  }

  /* =========================================================================
     2) SAMPOERNA STRATEGIC SQUARE NORTH & SOUTH (w116712467, w116712470 — 158 m, VERIFIED SV May 2025!)
        1:1 Photo & Street View Verified:
        - Deep polished mahogany-rosewood granite (#4F3B34 / #665047) twin curved-concave towers (11-vertex OSM rings!)
        - Flush edge-anchored vertical granite piers strictly along edges(ring) (ZERO floating corner pilasters!)
        - Recessed bronze-slate horizontal window bands + curved glazed lower base meeting the cream neoclassical atrium podium
        - Authentic stepped neoclassical flat crown with 6 tall vertical colonnade window slots (NO fake turquoise tower spheres!)
        - Full fifth-facade screened MEP chiller yard, BMU rail, classical cornice, & 3D silver SAMPOERNA crown signage!
     ========================================================================= */
  {
    const matSampGranite = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x523d35, roughness: 0.42, metalness: 0.14 }), 'smpGrn', { scale: 0.30, wetK: 0.18, floodK: 0.86 });
    const matSampTrim    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x765e53, roughness: 0.44, metalness: 0.16 }), 'smpTrm', { scale: 0.30, wetK: 0.18, floodK: 0.88 });
    const matSampGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2c3c4c, roughness: 0.05, metalness: 0.28, ...w1PO }), 'smpGls', { floorH: 3.9, bayW: 1.9, envBoost: 2.08, nightLit: 1.38 });

    for (const [id, isNorth] of [['w116712467', true], ['w116712470', false]]) {
      addDet(id, ({ fid, cx, cz, ring }) => {
        const H = 158.0;
        const rf = rectFrameOf(ring, [-1, -1]);
        const outerR = safeInset(ring, 0.08) || ring;
        const glassR = safeInset(ring, 0.48) || scaleR(ring, 0.96);
        const crownOuterR = safeInset(ring, 0.22) || scaleR(ring, 0.98);
        const crownGlassR = safeInset(ring, 0.72) || scaleR(ring, 0.94);

        /* 1) Grounded Granite Base Plinth + Curved Glazed Lower Podium Drum (y = -0.15..24.0 m) */
        LMK.put(matAndesite,    ext([outerR], -0.15, 2.4), fid);
        LMK.put(matSampGlass,   ext([glassR], 2.4, 23.2), fid);
        for (let y = 5.4; y <= 22.0; y += 3.8) {
          LMK.put(matSampGranite, ext([outerR], y, y + 1.05), fid);
        }
        LMK.put(matSampTrim, ext([ring], 22.8, 24.4), fid);

        /* 2) Main Mahogany-Rosewood Granite & Recessed Bronze-Slate Glass Shaft (y = 24.4..136.0 m) */
        LMK.put(matSampGlass, ext([glassR], 24.4, 136.5), fid);
        for (let y = 27.6; y <= 135.0; y += 3.95) {
          const isBelted = Math.abs(y - 75.0) < 2.2 || Math.abs(y - 110.5) < 2.2;
          LMK.put(isBelted ? matSampTrim : matSampGranite, ext([outerR], y, y + (isBelted ? 1.55 : 1.15)), fid);
        }

        /* 3) Edge-Anchored Flush Fluted Granite Pilasters strictly along real 11-vertex walls (ZERO floating fins!) */
        for (const e of edges(outerR, 3.8)) {
          const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
          const outV = ((mx - cx) * e.fr.v[0] + (mz - cz) * e.fr.v[1] >= 0) ? 1 : -1;
          const nP = Math.max(1, Math.floor(e.l / 5.4));
          for (let k = 0; k <= nP; k++) {
            const uPos = (k / nP) * e.l;
            if (uPos < 0.8 || uPos > e.l - 0.8) continue;
            const isCornerish = k === 0 || k === nP;
            LMK.put(isCornerish ? matSampTrim : matSampGranite, box(e.fr, uPos, outV * 0.16, 24.2, 0.86, 112.4, 0.72), fid);
          }
        }

        /* 4) Authentic Stepped Neoclassical Attic Colonnade Crown (y = 136.0..158.0 m — 6 Tall Vertical Slit Bays!) */
        LMK.put(matSampTrim,    ext([ring], 135.8, 138.0), fid);
        LMK.put(matSampGlass,   ext([crownGlassR], 138.0, 152.8), fid);
        LMK.put(matSampGranite, ext([crownOuterR], 151.6, 156.2), fid);
        for (const e of edges(crownOuterR, 10.0)) {
          const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
          const outV = ((mx - cx) * e.fr.v[0] + (mz - cz) * e.fr.v[1] >= 0) ? 1 : -1;
          const nSlots = Math.max(4, Math.min(7, Math.floor(e.l / 4.2)));
          for (let k = 0; k <= nSlots; k++) {
            const uPos = (k / nSlots) * e.l;
            if (uPos < 0.9 || uPos > e.l - 0.9) continue;
            LMK.put(matSampGranite, box(e.fr, uPos, outV * 0.12, 137.8, 1.35, 14.2, 1.15), fid);
          }
        }
        /* Classical Entablature Cornice, Capped Hollow Parapet & Recessed Roof Deck (154..158.8 m) */
        LMK.put(matSampTrim, hollowParapet(ring, 155.2, H + 0.8, 0.0, 1.85), fid);
        LMK.put(matSkRoof,   ext([safeInset(ring, 1.75) || scaleR(ring, 0.88)], 154.0, 155.4), fid);
        LMK.put(matRimWarm,  hollowParapet(ring, 155.0, 155.38, 0.04, 0.42), fid);

        /* 5) Fifth-Facade Screened Mechanical Penthouse, Cooling Yard & BMU Rail (zero bare flat roof!) */
        const rb = safeRoofBox(safeInset(ring, 1.8) || scaleR(ring, 0.86), { margin: 1.4, maxW: 24.0, maxD: 18.0 });
        if (rb && rb.pw >= 8.0 && rb.pd >= 6.0) {
          const rFr = frame(rb.cx, rb.cz, rb.ang);
          buildLouveredMepYard(LMK, ctx.LK, rFr, { u: 0, v: 0, w: rb.pw * 0.82, d: rb.pd * 0.78, h: 3.6, yRoof: 155.4 },
            { pad: matSkRoof, screen: matSampTrim, dark: matSkDark, pipe: matSkSilver }, fid);
        }
        buildBmuAndRoofSafety(LMK, ctx.LK, ring, 155.4, { inset: 2.3, withCrane: true, withBeacons: true, beaconH: 3.2 },
          { steel: matSkSilver, dark: matSkDark }, fid);

        /* 6) 3D Illuminated Crown Crest & SAMPOERNA Signage facing Jl. Sudirman (-X,-Z) & Jl. Satrio (+X,+Z) */
        const crownTxt = isNorth ? 'SAMPOERNA' : 'STRATEGIC';
        for (const [dx, dz] of [[-0.78, -0.62], [0.78, 0.62]]) {
          put3DTextOnRing(LMK, edges, matAstra3DWhite, crownTxt, crownOuterR, cx, cz, dx, dz, 152.5, 2.25, 0.42, fid, {
            wallOff: 0.16, embed: 0.20, track: 0.12,
          });
        }
        /* Sculpted 3D Metallic Crown Crest Medallion centered on Sudirman-facing top attic fascia (SV May 2025!) */
        const [ex, ez] = rf.P(rf.hL * 0.56, 0);
        if (isNorth) {
          mountLogoFlushOnRing(ctx, crownOuterR, cx, cz, -0.78, -0.62, 148.2, 12.5, 3.2, logoSampoerna, {
            backing: { mat: matSkDark, depth: 0.34, fid }, label: 'Sampoerna Strategic North',
          });
        } else {
          LMK.put(matSkSilver, cyl(ex, ez, 155.4, 2.4, 0.18, 0.08, 6), fid);
          mountLogoFlushOnRing(ctx, crownOuterR, cx, cz, 0.78, 0.62, 148.2, 12.5, 3.2, logoSampoerna, {
            backing: { mat: matSkDark, depth: 0.34, fid }, label: 'Sampoerna Strategic South',
          });
        }
      });
    }
  }

  /* =========================================================================
     3) MENARA ASTRA (w455441406 — 261.5 m, Nikken Sekkei, 1:1 SV Oct 2024 & May 2025!)
        Fixes raw OSM building:part overlap (w1068757725/726 suppressed via LMSKIP!) & anchors
        sleek silvery-blue/emerald-gunmetal sculpted elliptical shaft precisely on w1068757725
        ([-681, 2591], 46x54m) above the terraced podium garden, Lexus showroom, Starbucks Reserve,
        BCA/Mandiri/BNI retail arcade, porte-cochere & Sudirman roadside LED screen!
     ========================================================================= */
  addDet('w455441406', ({ fid, cx, cz, ring }) => {
    const H = 261.5;
    const pShaftRec = REC?.p?.find(p => p.id === 'w1068757725');
    const shaftRing = pShaftRec?.r?.[0] ? orient(pShaftRec.r.map(pts2))[0] : scaleR(ring, 0.56);
    const sf = rectFrameOf(shaftRing, [1, 0]);
    const pf = rectFrameOf(ring, [1, 0]);
    const sL = Math.max(30, sf.L * 0.62), sW = Math.max(24, sf.W * 0.86);

    /* 1) Terraced Elevated Arrival Podium (0..18 m) on full w455441406 footprint */
    LMK.put(matAndesite,   ext([ring], -0.15, 2.2), fid);
    LMK.put(matSkDark,     ext([safeInset(ring, 0.68) || scaleR(ring, 0.94)], 2.2, 16.5), fid);
    LMK.put(matAstraGlass, ext([safeInset(ring, 0.18) || scaleR(ring, 0.99)], 3.2, 14.8), fid);
    LMK.put(matSkSilver,   ext([ring], 15.8, 17.8), fid);
    LMK.put(matSkWhite,    hollowRim(ring, 17.6, 19.1, 1.0, 0.96), fid);
    LMK.put(matSkRoof,     ext([safeInset(ring, 1.2) || scaleR(ring, 0.94)], 17.4, 17.95), fid);

    /* Podium Roof Sky-Garden Terrace (west timber deck, glass balustrade, pergola, benches & 3D wind-swaying rooftop palms facing Anandamaya!) */
    const skProps = ctx.stoneLM ? createJakartaUrbanProps(ctx) : null;
    const [rgx, rgz] = pf.P(-pf.hL * 0.44, 0);
    if (skProps) {
      skProps.putRoofSkyGarden(rgx, rgz, pf.a, 18.02, Math.max(12, pf.L * 0.38), Math.max(12, pf.W * 0.68), { withPergola: true, fid });
    } else {
      LMK.put(matSkGreen, box(pf, -pf.hL * 0.44, 0, 17.95, pf.L * 0.40, 0.28, pf.W * 0.72), fid);
    }
    for (const dv of [-pf.W * 0.24, 0, pf.W * 0.24]) {
      LMK.put(matSkWhite, box(pf, -pf.hL * 0.44, dv, 18.26, pf.L * 0.30, 0.56, 2.1), fid);
      LMK.put(matSkGreen, box(pf, -pf.hL * 0.44, dv, 18.80, pf.L * 0.28, 0.45, 1.6), fid);
    }
    /* Real 3D instanced rooftop tropical palms & ketapang trees on Menara Astra podium roof (yBase = 18.35 m) */
    if (ctx.state?.EXTRA_TREES) {
      const spPalem = resolveTreeSpeciesIndex('palem');
      const spKetap = resolveTreeSpeciesIndex('ketapang_tier');
      const spTabe = resolveTreeSpeciesIndex('tabebuya');
      const roofOffsets = [
        [-pf.hL * 0.60, -pf.W * 0.28, spPalem, 0.86], [-pf.hL * 0.60, 0, spKetap, 0.78], [-pf.hL * 0.60, pf.W * 0.28, spPalem, 0.86],
        [-pf.hL * 0.30, -pf.W * 0.30, spTabe, 0.76],  [-pf.hL * 0.30, pf.W * 0.30, spTabe, 0.76],
        [-pf.hL * 0.44, -pf.W * 0.14, spPalem, 0.82], [-pf.hL * 0.44, pf.W * 0.14, spPalem, 0.82],
        [-pf.hL * 0.20, -pf.W * 0.18, spKetap, 0.74], [-pf.hL * 0.20, pf.W * 0.18, spKetap, 0.74],
      ];
      for (const [ru, rv, spI, scI] of roofOffsets) {
        const [tx, tz] = pf.P(ru, rv);
        ctx.state.EXTRA_TREES.push([tx, tz, spI, scI, 0.4, 3, 18.35]);
      }
    }

    /* Sweeping Porte-Cochere Arrival Canopy + Verified Roadside Digital LED Screen facing Jl. Sudirman (+u) */
    LMK.put(matSkSilver, box(pf, pf.hL + 4.8, 0, 6.4, 10.2, 0.72, 24.0), fid);
    LMK.put(matSkDark,   box(pf, pf.hL + 4.8, 0, 5.95, 9.6, 0.45, 22.8), fid);
    for (const dv of [-9.5, 0, 9.5]) {
      LMK.put(matSkSilver, cyl(...pf.P(pf.hL + 8.6, dv), -0.15, 6.65, 0.46, 0.42, 12), fid);
    }
    /* Prominent Menara Astra Sudirman Roadside Digital LED Screen & Plaza Monument */
    LMK.put(matSkDark,    box(pf, pf.hL + 7.2, -pf.hW * 0.56, -0.15, 1.2, 8.8, 12.6), fid);
    LMK.put(matCyanGlass, box(pf, pf.hL + 7.82, -pf.hW * 0.56, 2.2, 0.22, 5.8, 11.4), fid);
    LMK.put(matRimCool,   box(pf, pf.hL + 7.85, -pf.hW * 0.56, 8.2, 0.28, 0.24, 12.2), fid);

    /* Verified Ground-Level Commercial Tenants: Starbucks Reserve, BCA, Mandiri, BNI, Indomaret & Lexus Showroom */
    mountLogoOnFrame(ctx, pf, pf.hL + 0.18, -14.0, 5.2, 5.6, 1.8, Math.PI * 0.5, logoStarbucks,   { mat: matSkDark, depth: 0.24, fid, label: 'Starbucks Reserve Menara Astra' });
    mountLogoOnFrame(ctx, pf, pf.hL + 0.18,  14.0, 5.2, 5.2, 1.6, Math.PI * 0.5, logoBcaSk,       { mat: matSkWhite, depth: 0.22, fid, label: 'BCA Menara Astra' });
    mountLogoOnFrame(ctx, pf, pf.hL + 0.18,  22.0, 5.2, 5.2, 1.6, Math.PI * 0.5, logoMandiriSk,   { mat: matSkWhite, depth: 0.22, fid, label: 'Mandiri Menara Astra' });
    mountLogoOnFrame(ctx, pf, pf.hL + 0.18, -22.0, 5.2, 5.2, 1.6, Math.PI * 0.5, logoBniSk,       { mat: matSkWhite, depth: 0.22, fid, label: 'BNI Menara Astra' });
    mountLogoOnFrame(ctx, pf, pf.hL - 12.0,  pf.hW + 0.18, 4.8, 4.8, 1.4, 0,     logoIndomaretSk, { mat: matSkWhite, depth: 0.22, fid, label: 'Indomaret Menara Astra' });

    /* 2) Sculpted Elliptical/Chamfered Nikken Sekkei Silvery-Blue Glass Shaft (y = 17.8..235 m) on exact w1068757725 footprint! */
    LMK.put(matAstraGlass, box(sf, 0, 0, 17.8, sL, H - 44.0, sW), fid);
    for (const sd of [-1, 1]) {
      LMK.put(matAstraGlass, cyl(...sf.P(sd * (sL * 0.5), 0), 17.8, H - 44.0, sW * 0.5, sW * 0.5, 20), fid);
    }
    /* Crisp horizontal metallic floor spandrels + 2 recessed dark mechanical belt-truss sky notches (y=114m, y=184m) */
    for (let y = 22.0; y <= H - 28.0; y += 4.4) {
      const isBelt = Math.abs(y - 114.0) < 3.5 || Math.abs(y - 184.0) < 3.5;
      const bandMat = isBelt ? matSkDark : matSkSilver;
      const bandH = isBelt ? 1.45 : 0.36;
      const bandOut = isBelt ? 0.22 : 0.42;
      LMK.put(bandMat, box(sf, 0, 0, y, sL + bandOut, bandH, sW + bandOut * 1.4), fid);
      for (const sd of [-1, 1]) {
        LMK.put(bandMat, cyl(...sf.P(sd * (sL * 0.5), 0), y, bandH, sW * 0.5 + bandOut * 0.7, sW * 0.5 + bandOut * 0.7, 20), fid);
      }
    }
    /* Slender vertical silver mullion ribs along broad faces */
    for (let iu = -3; iu <= 3; iu++) {
      for (const sd of [-1, 1]) {
        D.put(matSkSilver, box(sf, iu * (sL * 0.14), sd * (sW * 0.5 + 0.18), 18.0, 0.24, H - 44.0, 0.36), fid);
      }
    }

    /* 3) Sculpted Chamfered Cantilevered Glass Crown (y = 235..261.5 m) + Circular Radial Crown Rooftop Feature */
    LMK.put(matAstraGlass, box(sf, 0, 0, H - 26.5, sL + 1.6, 24.5, sW + 1.2), fid);
    for (const sd of [-1, 1]) {
      LMK.put(matAstraGlass, cyl(...sf.P(sd * (sL * 0.5 + 0.4), 0), H - 26.5, 24.5, sW * 0.5 + 0.6, sW * 0.5 + 1.4, 20), fid);
      const gFlare = new THREE.BoxGeometry(9.5, 25.0, sW + 1.6);
      gFlare.rotateZ(sd * -0.10); gFlare.rotateY(sf.ry);
      const [fx, fz] = sf.P(sd * (sL * 0.5 + 1.4), 0);
      gFlare.translate(fx, H - 13.5, fz);
      LMK.put(matAstraGlass, gFlare, fid);
    }
    LMK.put(matSkSilver, box(sf, 0, 0, H - 2.6, sL + 2.2, 0.95, sW + 1.8), fid);
    LMK.put(matSkRoof,   box(sf, 0, 0, H - 2.2, sL * 0.84, 0.95, sW * 0.80), fid);
    /* Verified circular radial-patterned steel & glass rooftop architectural ring */
    LMK.put(matSkSilver, new THREE.TorusGeometry(sW * 0.34, 0.42, 8, 28).rotateX(Math.PI * 0.5).translate(sf.cx, H - 0.8, sf.cz), fid);
    LMK.put(matRimCool,  new THREE.TorusGeometry(sW * 0.34, 0.16, 6, 28).rotateX(Math.PI * 0.5).translate(sf.cx, H - 0.35, sf.cz), fid);
    for (let rk = 0; rk < 8; rk++) {
      const ra = (rk / 8) * Math.PI;
      const frR = frame(sf.cx, sf.cz, sf.ry + ra);
      LMK.put(matSkSilver, box(frR, 0, 0, H - 1.0, sW * 0.68, 0.28, 0.24), fid);
    }
    /* Illuminated 3D ASTRA crown letters facing Jl. Sudirman (+u) & West (-u) + official Astra fascia */
    for (const sd of [1, -1]) {
      const [ax, az] = sf.P(sd * (sL * 0.5 + sW * 0.5 + 1.6), 0);
      put3DText(LMK, matAstra3DWhite, 'ASTRA', ax, H - 11.5, az, sf.u[0] * sd, sf.u[1] * sd, 4.2, 0.55, fid, 0.18, 0.12);
    }
    mountLogoFlushOnRing(ctx, shaftRing, sf.cx, sf.cz, 0, 1, H - 10.0, 20, 4.8, logoAstra, {
      backing: { mat: matSkDark, depth: 0.42, fid }, label: 'Menara Astra Crown',
    });
  });

  /* =========================================================================
     4) JAKARTA MORI TOWER (w1098419496 — 266 m, KPF, VERIFIED SV May 2025 & KPF Aerial!)
        Grounded 100% inside its exact 21-vertex OSM polygon atop podium w1074441132 & curved NE wing w1098419495:
        - ZERO floating cantilevered tube! Follows exact curved-prow 21-vertex OSM polygon
        - Crisp KPF ice-silver vertical-mullioned curtain wall + subtle horizontal balustrade bands
        - Matte-silver vertical-louvered SW architectural wing (y = 26..174 m) tucked strictly inside footprint
        - Glowing KPF Lantern Crown (y = 248..266 m) + screened rooftop MEP/BMU
        - Grand warm-bronze/stone porte-cochere facing Jl. Sudirman with 3D JAKARTA MORI TOWER channel letters!
     ========================================================================= */
  addDet('w1098419496', ({ fid, cx, cz, ring }) => {
    const H = 266.0;
    const rf = rectFrameOf(ring, [1, -1]); // +u = NE along Jl. Sudirman (74m edge), +v = SE facing Jl. Sudirman
    const outerR = safeInset(ring, 0.14) || ring;
    const glassR = safeInset(ring, 0.42) || scaleR(ring, 0.975);
    const crownR = safeInset(ring, 0.22) || scaleR(ring, 0.985);

    /* 1) Grounded Dark Charcoal Vertical-Finned Lower Base Core (y = -0.15..27.0 m, joins w1074441132 cleanly!) */
    LMK.put(matAndesite,  ext([ring], -0.15, 2.2), fid);
    LMK.put(matSkDark,    ext([outerR], 2.2, 26.8), fid);
    LMK.put(matMoriGlass, ext([safeInset(ring, 0.22) || ring], 2.6, 25.4), fid);
    LMK.put(matSkSilver,  ext([ring], 26.2, 27.6), fid);

    /* 2) Main KPF Ice-Silver Reflective Curtain Wall Shaft strictly on exact 21-vertex OSM ring (y = 27.6..248 m) */
    LMK.put(matMoriGlass, ext([glassR], 27.4, H - 18.0), fid);
    /* Crisp floor-line horizontal balustrade bands & 13th-floor / sky-zone shadow notches */
    for (let y = 32.0; y <= H - 20.0; y += 8.2) {
      const isNotch = Math.abs(y - 56.5) < 4.5 || Math.abs(y - 172.0) < 4.5;
      LMK.put(isNotch ? matSkDark : matSkSilver, ext([outerR], y, y + (isNotch ? 1.15 : 0.40)), fid);
    }
    /* Fine vertical brushed-aluminum mullions anchored strictly along real 21-vertex perimeter edges! */
    for (const e of edges(outerR, 2.2)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outV = ((mx - cx) * e.fr.v[0] + (mz - cz) * e.fr.v[1] >= 0) ? 1 : -1;
      const nM = Math.max(1, Math.floor(e.l / 4.0));
      for (let k = 0; k <= nM; k++) {
        const uPos = (k / nM) * e.l;
        if (e.l > 6.0 && (uPos < 0.6 || uPos > e.l - 0.6)) continue;
        LMK.put(matSkAlum, box(e.fr, uPos, outV * 0.10, 27.4, 0.28, H - 45.4, 0.42), fid);
      }
    }

    /* 3) Verified Matte-Silver Vertical-Louvered SW Architectural Wing (y = 27.6..174 m, strictly inside SW flank!) */
    const swW = Math.min(20.0, rf.L * 0.25);
    const swD = Math.min(28.0, rf.W * 0.68);
    const swU = -rf.hL + swW * 0.5 + 1.8;
    LMK.put(matSkWhite,  box(rf, swU, 0, 27.6, swW, 146.0, swD), fid);
    LMK.put(matSkSilver, box(rf, swU, 0, 173.4, swW + 0.5, 1.4, swD + 0.5), fid);
    for (let lv = -swD * 0.44; lv <= swD * 0.44; lv += 2.6) {
      LMK.put(matSkAlum, box(rf, swU - swW * 0.5 - 0.16, lv, 28.0, 0.36, 145.0, 0.34), fid);
    }

    /* 4) Iconic KPF Glowing Glass Lantern Crown (y = 248..266 m) + Screened MEP Yard & BMU Rail */
    LMK.put(matCyanGlass, ext([safeInset(ring, 0.48) || scaleR(ring, 0.96)], H - 18.0, H - 1.2), fid);
    LMK.put(matSkSilver,  hollowParapet(ring, H - 18.2, H - 16.4, 0.0, 1.4), fid);
    LMK.put(matSkSilver,  hollowParapet(ring, H - 2.6, H + 0.6, 0.0, 1.65), fid);
    LMK.put(matRimCool,   hollowParapet(ring, H - 0.4, H + 0.72, 0.02, 0.46), fid);
    LMK.put(matSkRoof,    ext([safeInset(ring, 1.65) || scaleR(ring, 0.88)], H - 3.0, H - 1.6), fid);
    for (const e of edges(crownR, 3.2)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outV = ((mx - cx) * e.fr.v[0] + (mz - cz) * e.fr.v[1] >= 0) ? 1 : -1;
      const nC = Math.max(1, Math.floor(e.l / 3.8));
      for (let k = 1; k < nC; k++) {
        LMK.put(matSkAlum, box(e.fr, (k / nC) * e.l, outV * 0.12, H - 17.8, 0.30, 17.6, 0.48), fid);
      }
    }
    const rbM = safeRoofBox(safeInset(ring, 1.8) || scaleR(ring, 0.86), { margin: 1.5, maxW: 26.0, maxD: 18.0 });
    if (rbM && rbM.pw >= 8.0 && rbM.pd >= 6.0) {
      const rFr = frame(rbM.cx, rbM.cz, rbM.ang);
      buildLouveredMepYard(LMK, ctx.LK, rFr, { u: 0, v: 0, w: rbM.pw * 0.82, d: rbM.pd * 0.76, h: 4.2, yRoof: H - 1.6 },
        { pad: matSkRoof, screen: matSkSilver, dark: matSkDark, pipe: matSkWhite }, fid);
    }
    buildBmuAndRoofSafety(LMK, ctx.LK, ring, H - 1.6, { inset: 2.2, withCrane: true, withBeacons: true, beaconH: 3.6 },
      { steel: matSkSilver, dark: matSkDark }, fid);

    /* 5) Verified Grand Stone & Warm-Bronze Entrance Porte-Cochere + 3D JAKARTA MORI TOWER Lettering! */
    const canV = rf.hW * 0.72 + 4.4;
    LMK.put(matSkDark,   box(rf, 4.0, canV, 6.2, 22.0, 0.95, 8.8), fid);
    LMK.put(w1Champ,     box(rf, 4.0, canV, 5.95, 21.4, 0.30, 8.2), fid);
    LMK.put(matRimWarm,  box(rf, 4.0, canV, 5.88, 19.6, 0.14, 0.34), fid);
    for (const du of [-5.2, 13.2]) {
      LMK.put(matAndesite, box(rf, du, canV + 3.4, -0.15, 1.45, 6.4, 1.45), fid);
    }
    const [txM, tzM] = rf.P(4.0, canV + 4.48);
    put3DText(LMK, matAstra3DWhite, 'JAKARTA MORI TOWER', txM, 7.25, tzM, rf.v[0], rf.v[1], 0.92, 0.22, fid, 0.14, 0.10);
    /* Sculptural Angled Dark-Granite Entry Monument Sign right on the Sudirman drop-off apron */
    LMK.put(matAndesite, box(rf, 4.0, canV + 7.2, -0.15, 11.2, 2.25, 1.35), fid);
    const [mxM, mzM] = rf.P(4.0, canV + 7.92);
    put3DText(LMK, matAstra3DWhite, 'JAKARTA MORI TOWER', mxM, 1.25, mzM, rf.v[0], rf.v[1], 0.56, 0.14, fid, 0.14, 0.08);
    mountLogoFlushOnRing(ctx, outerR, cx, cz, rf.v[0], rf.v[1], 22.8, 16.0, 3.8, logoMori, {
      backing: { mat: matSkDark, depth: 0.36, fid }, label: 'Jakarta Mori Podium',
    });
  });

  /* =========================================================================
     5) SAHID SUDIRMAN (258 m), MILLENNIUM (254 m), SINARMAS MSIG (245 m), IFC 2 (213 m),
        WTC 1-6, BRI I/II, INDOFOOD, WISMA GKBI, AIA CENTRAL & MANGKULUHUR CITY
     ========================================================================= */
  addDet('w469597080', ({ fid, cx, cz, ring }) => {
    /* SAHID SUDIRMAN CENTRE (258 m, 1:1 SV May 2025!):
       Undulating 6-story curved glass podium + dark steel-blue curtain wall (#2A4054) + silver horizontal
       spandrels & vertical fin mullions + stepped crown + green-painted 'H' rooftop helipad! */
    const H = 258;
    const rf = rectFrameOf(ring, [1, 0]);
    const L = Math.max(36, rf.L * 0.86), W = Math.max(30, rf.W * 0.86);
    /* 6-story undulating/scalloped curved glass podium base (y = -0.15..22 m) */
    LMK.put(matAndesite,   ext([ring], -0.15, 1.4), fid);
    LMK.put(matSahidGlass, ext([scaleR(ring, 0.99)], 1.4, 21.5), fid);
    for (let k = -2; k <= 2; k++) {
      LMK.put(matSahidGlass, cyl(...rf.P(rf.hL * 0.88, k * (rf.W * 0.18)), 1.4, 20.5, 4.4, 4.4, 14), fid);
      LMK.put(matSkSilver,   cyl(...rf.P(rf.hL * 0.88, k * (rf.W * 0.18)), 21.6, 0.9, 4.6, 4.6, 14), fid);
    }
    LMK.put(matSkSilver, ext([ring], 21.5, 23.0), fid);
    /* Granite porte-cochere & entrance apron */
    LMK.put(matSkSilver, box(rf, rf.hL + 4.2, 0, 5.6, 8.8, 0.65, 18.0), fid);
    for (const dv of [-7.5, 0, 7.5]) LMK.put(matSkSilver, cyl(...rf.P(rf.hL + 7.6, dv), -0.15, 5.8, 0.42, 0.38, 10), fid);
    /* Dark steel-blue reflective shaft (23..238 m) + stepped upper crown (238..258 m) */
    const shaftR = safeInset(ring, 1.6) || scaleR(ring, 0.93);
    LMK.put(matSahidGlass, ext([shaftR], 22.8, 238.0), fid);
    addVerticalFins(rf, L, W, 22.8, 238.0, 5, 5, matSkSilver, fid, 0.95, 1.05);
    for (let y = 27.0; y <= 236.0; y += 4.5) {
      LMK.put(matSkSilver, ext([safeInset(ring, 1.2) || scaleR(ring, 0.945)], y, y + 0.42), fid);
    }
    const crownR = safeInset(ring, 3.6) || scaleR(ring, 0.84);
    LMK.put(matSahidGlass, ext([crownR], 238.0, H - 3.5), fid);
    LMK.put(matSkSilver,   hollowRim(ring, H - 5.5, H + 1.8, 0.88, 0.82), fid);
    LMK.put(matSkRoof,     ext([safeInset(crownR, 0.8) || scaleR(ring, 0.80)], H - 1.2, H - 0.1), fid);
    /* Verified Green-Painted 'H' Rooftop Helipad on Sahid Sudirman Center! */
    LMK.put(matSkHeliGrn, cyl(rf.cx, rf.cz, H - 0.12, 0.24, 11.5, 11.5, 24), fid);
    LMK.put(matSkWhite,   new THREE.TorusGeometry(9.6, 0.35, 6, 24).rotateX(Math.PI * 0.5).translate(rf.cx, H + 0.14, rf.cz), fid);
    LMK.put(matSkWhite,   box(rf, -3.2, 0, H + 0.12, 1.1, 0.08, 8.2), fid);
    LMK.put(matSkWhite,   box(rf,  3.2, 0, H + 0.12, 1.1, 0.08, 8.2), fid);
    LMK.put(matSkWhite,   box(rf,  0,   0, H + 0.12, 6.4, 0.08, 1.1), fid);
    LMK.put(matRimCool,   hollowRim(ring, H + 1.5, H + 2.0, 0.89, 0.86), fid);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.88), cx, cz, 1, 0, H - 2.0, 20, 4.8, logoSahid, {
      backing: { mat: matSkDark, depth: 0.42, fid }, label: 'Sahid Sudirman',
    });
    const [sx, sz] = rf.P(rf.hL * 0.88 + 0.4, 0);
    put3DText(LMK, matAstra3DWhite, 'SAHID SUDIRMAN', sx, H - 7.5, sz, rf.u[0], rf.u[1], 2.2, 0.35, fid, 0.14, 0.10);
  });

  addDet('w120827530', ({ fid, ring }) => {
    /* MILLENNIUM CENTENNIAL CENTRE (254 m) */
    const H = 254;
    LMK.put(matSkDark,    ext([scaleR(ring, 0.98)], -0.15, 18.0), fid);
    LMK.put(matGamaGlass, ext([scaleR(ring, 0.92)], 18.0, 218.0), fid);
    LMK.put(matGamaGlass, ext([scaleR(ring, 0.84)], 218.0, H - 6.0), fid);
    for (let y = 26.0; y <= H - 10.0; y += 11.0) LMK.put(w1Champ, ext([scaleR(ring, y < 218 ? 0.932 : 0.852)], y, y + 0.55), fid);
    addCleanCrown(ring, H - 6.0, w1Champ, matRimWarm, fid, 6.8, 0.85, 0.77);
  });

  addDet('w494146333', ({ fid, cx, cz, ring }) => {
    /* SINARMAS MSIG TOWER (245 m, 1:1 SV Aug 2024 & May 2025!):
       Silver-ribbed blue-grey curtain wall (#6C8496/#C4CCD1) + deep vertical silver fins + open rectangular sky-frame crown! */
    const H = 245;
    const rf = rectFrameOf(ring, [-1, 0]);
    LMK.put(matAndesite,  ext([ring], -0.15, 1.5), fid);
    LMK.put(matSkSilver,  ext([scaleR(ring, 0.985)], 1.5, 18.0), fid);
    LMK.put(matMsigGlass, ext([safeInset(ring, 0.9) || scaleR(ring, 0.94)], 3.0, 16.5), fid);
    /* Glazed entrance porte-cochere facing Jl. Sudirman */
    LMK.put(matSkSilver, box(rf, rf.hL + 3.8, 0, 5.4, 8.2, 0.58, 15.0), fid);
    for (const dv of [-6.0, 6.0]) LMK.put(matSkSilver, cyl(...rf.P(rf.hL + 6.8, dv), -0.15, 5.6, 0.36, 0.32, 10), fid);
    /* Silver-ribbed blue-grey main shaft (18..232 m) */
    LMK.put(matMsigGlass, ext([safeInset(ring, 1.4) || scaleR(ring, 0.92)], 18.0, H - 13.0), fid);
    addVerticalFins(rf, rf.L * 0.92, rf.W * 0.92, 18.0, H - 13.0, 7, 7, matSkSilver, fid, 0.55, 0.95);
    for (let y = 24.0; y <= H - 15.0; y += 7.2) {
      LMK.put(matSkSilver, ext([safeInset(ring, 1.0) || scaleR(ring, 0.94)], y, y + 0.52), fid);
    }
    /* Signature Open Rectangular Sky-Frame Crown (y = 232..247 m) */
    LMK.put(matSkRoof, ext([safeInset(ring, 1.6) || scaleR(ring, 0.90)], H - 13.2, H - 12.2), fid);
    for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      LMK.put(matSkSilver, box(rf, su * (rf.hL * 0.86), sv * (rf.hW * 0.86), H - 13.0, 2.8, 15.0, 2.8), fid);
    }
    LMK.put(matSkSilver, hollowRim(ring, H - 1.5, H + 2.2, 0.95, 0.85), fid);
    LMK.put(matRimWarm,  hollowRim(ring, H + 2.0, H + 2.5, 0.96, 0.92), fid);
    buildLouveredMepYard(LMK, ctx.LK, rf, { u: 0, v: 0, w: rf.L * 0.50, d: rf.W * 0.48, h: 4.5, yRoof: H - 12.2 },
      { pad: matSkRoof, screen: matSkSilver, dark: matSkDark, pipe: matSkWhite }, fid);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.94), cx, cz, -1, 0, H - 0.5, 18, 4.6, logoSinarmas, {
      backing: { mat: matSkDark, depth: 0.42, fid }, label: 'Sinarmas MSIG',
    });
  });

  addDet('w228957616', ({ fid, ring }) => {
    /* IFC TOWER 2 (213 m — LEED Platinum horizontal silver louver shading grid + lobby canopy + screened MEP) */
    const H = 213;
    const rf = rectFrameOf(ring, [-1, 0]);
    LMK.put(matAndesite, ext([ring], -0.15, 1.4), fid);
    LMK.put(matSkSilver, ext([scaleR(ring, 0.985)], 1.4, 16.0), fid);
    LMK.put(matAxaGlass, ext([safeInset(ring, 0.9) || scaleR(ring, 0.94)], 2.8, 14.5), fid);
    LMK.put(matSkSilver, box(rf, rf.hL + 3.6, 0, 5.2, 7.6, 0.55, 14.0), fid);
    LMK.put(matAxaGlass, ext([safeInset(ring, 1.4) || scaleR(ring, 0.92)], 16.0, H - 5.0), fid);
    for (let y = 19.5; y <= H - 6.0; y += 3.9) {
      LMK.put(matSkSilver, ext([safeInset(ring, 0.95) || scaleR(ring, 0.945)], y, y + 0.46), fid);
    }
    addVerticalFins(rf, rf.L * 0.91, rf.W * 0.91, 16.0, H - 5.0, 5, 5, matSkAlum, fid, 0.45, 0.72);
    addCleanCrown(ring, H - 5.0, matSkSilver, matRimCool, fid, 6.0, 0.94, 0.86);
    buildLouveredMepYard(LMK, ctx.LK, rf, { u: 0, v: 0, w: rf.L * 0.48, d: rf.W * 0.44, h: 3.8, yRoof: H - 4.2 },
      { pad: matSkRoof, screen: matSkSilver, dark: matSkDark, pipe: matSkWhite }, fid);
  });

  /* WORLD TRADE CENTRE 1, 2, 3, 5 & 6 (verified wtc_jakarta.jpg!) */
  addDet('w120827515', ({ fid, cx, cz, ring }) => {
    /* WTC 1 (90 m): pure white marble horizontal ribbons + dark recessed glass + top arch crown */
    const H = 90;
    LMK.put(matSkWhite,    ext([scaleR(ring, 0.98)], -0.15, 10.0), fid);
    LMK.put(matAstraGlass, ext([scaleR(ring, 0.93)], 10.0, H - 5.0), fid);
    for (let y = 12.0; y <= H - 6.0; y += 4.5) LMK.put(matSkWhite, ext([scaleR(ring, 0.968)], y, y + 1.65), fid);
    LMK.put(matSkWhite, hollowParapet(ring, H - 5.5, H + 1.35, 0.0, 1.65), fid);
    LMK.put(matSkRoof,  ext([safeInset(ring, 1.50)], H - 1.6, H - 0.45), fid);
    mountLogoFlushOnRing(ctx, safeInset(ring, 0.15), cx, cz, -1, 0, H - 2.0, 18, 4.4, logoWtc, {
      backing: { mat: matSkDark, depth: 0.42, fid }, label: 'WTC 1 Jakarta',
    });
  });
  for (const [id, H] of [['w120827472', 67], ['w116712471', 67]]) {
    addDet(id, ({ fid, ring }) => {
      LMK.put(matSkWhite,    ext([scaleR(ring, 0.98)], -0.15, 8.0), fid);
      LMK.put(matAstraGlass, ext([scaleR(ring, 0.93)], 8.0, H - 3.5), fid);
      for (let y = 10.0; y <= H - 4.0; y += 4.5) LMK.put(matSkWhite, ext([scaleR(ring, 0.965)], y, y + 1.65), fid);
      LMK.put(matSkWhite, hollowParapet(ring, H - 3.5, H + 1.05, 0.0, 1.55), fid);
      LMK.put(matSkRoof,  ext([safeInset(ring, 1.40)], H - 1.4, H - 0.45), fid);
    });
  }
  addDet('w116712464', ({ fid, ring }) => {
    /* WTC 2 (160 m — glacier-blue glass + rectangular crown frame) */
    const H = 160;
    LMK.put(matSkSilver,  ext([scaleR(ring, 0.98)], -0.15, 14.0), fid);
    LMK.put(matMoriGlass, ext([scaleR(ring, 0.93)], 14.0, H - 5.0), fid);
    for (let y = 20.0; y <= H - 8.0; y += 8.2) LMK.put(matSkSilver, ext([scaleR(ring, 0.942)], y, y + 0.48), fid);
    addCleanCrown(ring, H - 5.0, matSkSilver, matRimCool, fid, 6.2, 0.94, 0.86);
  });
  addDet('w456738046', ({ fid, ring }) => {
    /* WTC 3 (209 m — crisp tall glacier glass + stepped crown) */
    const H = 209;
    LMK.put(matSkSilver,  ext([scaleR(ring, 0.98)], -0.15, 16.0), fid);
    LMK.put(matGamaGlass, ext([scaleR(ring, 0.92)], 16.0, H - 6.0), fid);
    for (let y = 24.0; y <= H - 10.0; y += 8.4) LMK.put(matSkSilver, ext([scaleR(ring, 0.935)], y, y + 0.52), fid);
    addCleanCrown(ring, H - 6.0, matSkSilver, matRimCool, fid, 7.0, 0.94, 0.86);
  });

  /* =========================================================================
     GEDUNG BRI II (w120834549, 143 m), GEDUNG BRI I (w120837226, 95 m),
     GEDUNG PARKIR BRI (w120834557, 27 m) & GEDUNG OLAHRAGA BRI (w484874670, 15 m)
     1:1 Photo Verified: bri2_pin.jpg, bri_gkbi_sh.jpg & bri_tower_2025.jpg!
     ========================================================================= */
  {
    const matBriMahog    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b322d, roughness: 0.28, metalness: 0.18 }), 'briMhg', { scale: 0.28, wetK: 0.16, floodK: 0.78 });
    const matBriSkyGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x3b76b0, roughness: 0.04, metalness: 0.28, ...w1PO }), 'briSkyG', { floorH: 3.9, bayW: 1.9, envBoost: 2.38, nightLit: 1.38 });
    const logoBriSq = mkOfficialLogoMat(ctx, null, {
      bg: '#00529c', wPx: 256, hPx: 256, dayGlow: 0.16, nightGain: 1.95,
      extraDraw: (c, W, H) => {
        c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.strokeRect(12, 12, W - 24, H - 24);
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 104px "Helvetica Neue", Arial, sans-serif';
        c.fillText('BRI', W * 0.5, H * 0.54);
      },
    });

    /* A) GEDUNG BRI II (w120834549 — 143 m, exact 47.3 x 47.3 m square, ZERO coplanar rooftop faces!) */
    addDet('w120834549', ({ fid, ring }) => {
      const rf = rectFrameOf(ring, [1, -1]); // +u = NE along Sudirman, +v = SE facing Jl. Sudirman!
      const L = Math.max(44, rf.L - 0.6), W = Math.max(44, rf.W - 0.6);
      /* 1) Dark Mahogany-Brown Polished Granite 3-Story Podium (y=-0.15..14.0 m, bri2_pin.jpg!) */
      LMK.put(matMoriGlass, box(rf, 0, 0, -0.15, L - 2.6, 8.0, W - 2.6), fid); // recessed pale-glass double-height colonnade
      LMK.put(matBriMahog,  box(rf, 0, 0, 7.6, L + 0.3, 6.4, W + 0.3), fid);   // upper mahogany granite podium entablature (top 14.0)
      LMK.put(matSkSilver,  box(rf, 0, 0, 14.0, L + 0.6, 0.80, W + 0.6), fid); // crisp silver-granite water table (14.0..14.8)
      // Colonnade piers around all 4 podium facades + signature 11 recessed dark square podium windows!
      for (let i = 0; i < 11; i++) {
        const u = ((i + 0.5) / 11 - 0.5) * (L - 5.2);
        const v = ((i + 0.5) / 11 - 0.5) * (W - 5.2);
        for (const sd of [-1, 1]) {
          LMK.put(matAstraGlass, box(rf, u, sd * (W * 0.5 + 0.24), 9.4, 2.15, 2.55, 0.26), fid);
          LMK.put(matAstraGlass, box(rf, sd * (L * 0.5 + 0.24), v, 9.4, 0.26, 2.55, 2.15), fid);
        }
      }
      for (let i = 0; i <= 7; i++) {
        const u = (i / 7 - 0.5) * (L - 1.6), v = (i / 7 - 0.5) * (W - 1.6);
        for (const sd of [-1, 1]) {
          LMK.put(matBriMahog, box(rf, u, sd * (W * 0.5 - 0.4), -0.15, 1.35, 7.75, 1.35), fid);
          LMK.put(matBriMahog, box(rf, sd * (L * 0.5 - 0.4), v, -0.15, 1.35, 7.75, 1.35), fid);
        }
      }
      /* 2) Soaring Seamless Reflective Sky/Cobalt-Blue Curtain-Wall Shaft (y=14.8..121.8 m — stops cleanly below attic!) */
      LMK.put(matBriSkyGlass, box(rf, 0, 0, 14.8, L - 2.0, 107.0, W - 2.0), fid);
      // Slender silver-grey granite corner piers (stop cleanly at y=126.8 into parapet base — zero top-plane fighting!)
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        LMK.put(matSkSilver, box(rf, su * (L * 0.5 - 1.15), sv * (W * 0.5 - 1.15), 14.8, 2.35, 112.0, 2.35), fid);
      }
      for (let y = 26.0; y <= 116.0; y += 15.6) {
        LMK.put(matSkSilver, box(rf, 0, 0, y, L - 1.72, 0.36, W - 1.72), fid);
      }
      /* 3) Signature Top-Floor Band of 11 White-Mullioned Square Attic Windows (y=121.8..126.8 m, bri2_pin.jpg!) */
      LMK.put(matSkWhite, box(rf, 0, 0, 121.8, L - 1.4, 5.0, W - 1.4), fid);
      for (let i = 0; i < 11; i++) {
        const u = ((i + 0.5) / 11 - 0.5) * (L - 6.0);
        const v = ((i + 0.5) / 11 - 0.5) * (W - 6.0);
        for (const sd of [-1, 1]) {
          LMK.put(matAstraGlass, box(rf, u, sd * (W * 0.5 - 0.54), 122.7, 2.2, 3.1, 0.30), fid);
          LMK.put(matAstraGlass, box(rf, sd * (L * 0.5 - 0.54), v, 122.7, 0.30, 3.1, 2.2), fid);
        }
      }
      /* 4) Main Roof Deck (126.8..127.6 m) + TRUE Hollow 4-Wall Silver Parapet (126.8..128.6 m — 1.0m clear separation!) */
      LMK.put(matSkRoof, box(rf, 0, 0, 126.8, L - 3.6, 0.80, W - 3.6), fid);
      putHollowBoxParapet(rf, 126.8, 1.80, L - 0.9, W - 0.9, 1.35, matSkSilver, fid);
      /* 5) Stepped Silver-Blue Glass Mechanical Attic (127.6..134.8 m) + Hollow Crown Parapet (134.8..136.4 m) */
      LMK.put(matMoriGlass, box(rf, 0, 0, 127.6, L * 0.80, 7.2, W * 0.80), fid);
      LMK.put(matSkRoof,    box(rf, 0, 0, 134.8, L * 0.78, 0.75, W * 0.78), fid);
      putHollowBoxParapet(rf, 134.8, 1.60, L * 0.82, W * 0.82, 1.20, matSkSilver, fid);
      /* 6) Iconic Curved Red-Louvered Rooftop Sail / Crest (plinth 135.55..136.45, ribs cleanly above 136.45..144.8!) */
      LMK.put(matSkSilver, box(rf, 0, 0, 135.55, 29.2, 0.90, 4.2), fid);
      for (let k = -5; k <= 5; k++) {
        const t = k / 5;
        const sailH = 2.4 + (1.0 - t * t) * 6.2;
        LMK.put(matSkCrimson, box(rf, k * 2.55, 0, 136.45, 1.15, sailH, W * 0.54 * (1.0 - 0.28 * Math.abs(t))), fid);
      }
      /* Screened mechanical condensers flanking the iconic red sail on BRI II roof */
      buildLouveredMepYard(LMK, ctx.LK, rf, { u: 0, v: -W * 0.24, w: 15.0, d: 6.4, h: 2.6, yRoof: 135.55 },
        { pad: matSkRoof, screen: matSkSilver, dark: matSkDark, pipe: matSkWhite }, fid);
      /* Crisp 3D BRI Channel Letters + Official BRI Logo mounted cleanly on SE (Jl. Sudirman) & NW mechanical attic faces */
      for (const sv of [1, -1]) {
        const [bx, bz] = rf.P(0, sv * (W * 0.40 + 0.36));
        put3DText(LMK, matAstra3DWhite, 'BRI', bx, 129.6, bz, rf.v[0] * sv, rf.v[1] * sv, 3.6, 0.48, fid, 0.16, 0.14);
      }
      mountLogoOnFrame(ctx, rf, -12.0, +(W * 0.40 + 0.24), 131.5, 11.0, 3.4, 0,       logoBri, { mat: matSkWhite, depth: 0.26, fid });
      mountLogoOnFrame(ctx, rf, -12.0, -(W * 0.40 + 0.24), 131.5, 11.0, 3.4, Math.PI, logoBri, { mat: matSkWhite, depth: 0.26, fid });
    });

    /* B) GEDUNG BRI I (w120837226 — 95 m, 1:1 VERIFIED SV May 2025: Cobalt-Blue Front Glass Facing Jl. Sudirman + White Tapered Side Wedges!) */
    addDet('w120837226', ({ fid, ring }) => {
      const H = 95.0;
      const rf = rectFrameOf(ring, [1, -1]); // +u = NE toward Jakarta Mori, +v = SE facing Jl. Sudirman!
      const L = Math.max(52, rf.L * 0.80), W = Math.max(36, rf.W * 0.78);
      /* 1) Ground Mahogany Granite Banking Podium + Recessed Glass Colonnade + Porte-Cochère */
      LMK.put(matBriMahog,    ext([scaleR(ring, 0.985)], -0.15, 12.2), fid);
      LMK.put(matBriSkyGlass, ext([safeInset(ring, 0.55) || scaleR(ring, 0.96)], 1.6, 10.6), fid);
      for (let i = -3; i <= 3; i++) {
        LMK.put(matBriMahog, box(rf, i * (L * 0.13), W * 0.5 + 0.35, -0.15, 1.05, 12.2, 0.95), fid);
      }
      LMK.put(matSkSilver, box(rf, 0, W * 0.5 + 4.0, 5.4, 24.0, 0.65, 7.8), fid);
      for (const du of [-9.5, 9.5]) LMK.put(matSkSilver, cyl(...rf.P(du, W * 0.5 + 7.2), -0.15, 5.6, 0.38, 0.34, 10), fid);

      /* 2) Vibrant Sky-Cobalt Reflective Glass Main Tower facing Jl. Sudirman (+v) with Crisp Silver Mullions & Spandrels */
      LMK.put(matBriSkyGlass, box(rf, 0, 0, 12.2, L, H - 14.2, W), fid);
      for (let y = 16.0; y <= H - 4.0; y += 3.9) {
        LMK.put(matSkSilver, box(rf, 0, 0, y, L + 0.32, 0.34, W + 0.42), fid);
      }
      for (let i = -5; i <= 5; i++) {
        for (const sv of [-1, 1]) {
          LMK.put(matSkWhite, box(rf, i * (L * 0.088), sv * (W * 0.5 + 0.16), 12.2, 0.36, H - 14.4, 0.38), fid);
        }
      }

      /* 3) Authentic Tapered Diagonal White Precast Marble Side Wedge Walls on NE (+u) & SW (-u) Narrow Flanks (SV May 2025!) */
      const mkSideWedge = (su) => {
        const sh = new THREE.Shape();
        sh.moveTo(-W * 0.52, 12.0);
        sh.lineTo(+W * 0.52, 12.0);
        sh.lineTo(+W * 0.32, H + 0.8);
        sh.lineTo(-W * 0.46, H + 0.8);
        sh.closePath();
        const g = new THREE.ExtrudeGeometry(sh, { depth: 1.45, bevelEnabled: false });
        g.rotateY(Math.PI * 0.5);
        g.translate(su > 0 ? L * 0.5 + 0.18 : -(L * 0.5 + 1.63), 0, 0);
        g.rotateY(rf.ry);
        g.translate(rf.cx, 0, rf.cz);
        return g.index ? g.toNonIndexed() : g;
      };
      LMK.put(matSkWhite, mkSideWedge(+1), fid);
      LMK.put(matSkWhite, mkSideWedge(-1), fid);
      /* Subtle horizontal precast reveal joints on both white side wedges */
      for (let y = 20.0; y <= H - 6.0; y += 9.5) {
        for (const su of [-1, 1]) {
          LMK.put(matSkSilver, box(rf, su * (L * 0.5 + 1.66), 0, y, 0.14, 0.22, W * 0.82), fid);
        }
      }

      /* 4) Stepped Crown Parapet + Screened Rooftop Mechanical Yard + BMU Rail (zero bare roof!) */
      LMK.put(matSkRoof, box(rf, 0, 0, H - 2.2, L - 2.8, 1.00, W - 2.8), fid);
      putHollowBoxParapet(rf, H - 2.2, 3.0, L + 0.4, W + 0.4, 1.45, matSkWhite, fid);
      LMK.put(matRimCool, box(rf, 0, +(W * 0.5 + 0.22), H + 0.72, L + 0.2, 0.22, 0.28), fid);
      buildLouveredMepYard(LMK, ctx.LK, rf, { u: 0, v: 0, w: L * 0.56, d: W * 0.50, h: 3.4, yRoof: H - 1.2 },
        { pad: matSkRoof, screen: matSkSilver, dark: matSkDark, pipe: matSkWhite }, fid);
      const briRoofRing = [
        rf.P(-L * 0.5, -W * 0.5), rf.P(L * 0.5, -W * 0.5),
        rf.P(L * 0.5, W * 0.5), rf.P(-L * 0.5, W * 0.5),
      ];
      buildBmuAndRoofSafety(LMK, ctx.LK, briRoofRing, H - 1.2, { inset: 2.0, withCrane: true, withBeacons: true, beaconH: 2.8 },
        { steel: matSkSilver, dark: matSkDark }, fid);

      /* 5) Bold 3D Illuminated BRI Channel Letters & Official Blue Square BRI Emblem on Jl. Sudirman Front (+v) & Side */
      for (const sv of [1, -1]) {
        const [txB, tzB] = rf.P(0, sv * (W * 0.5 + 0.34));
        put3DText(LMK, matAstra3DWhite, 'BRI', txB, H - 7.8, tzB, rf.v[0] * sv, rf.v[1] * sv, 4.2, 0.52, fid, 0.16, 0.14);
      }
      mountLogoOnFrame(ctx, rf, +(L * 0.5 + 1.72), 0, H - 9.2, 7.6, 7.6, Math.PI * 0.5, logoBriSq, { mat: matSkWhite, depth: 0.24, fid });
      mountLogoOnFrame(ctx, rf, 0, +(W * 0.5 + 4.1), 5.8, 9.6, 2.8, 0, logoBri, { mat: matSkWhite, depth: 0.22, fid });
    });

    /* C) GEDUNG PARKIR BRI SUDIRMAN (w120834557 — 27 m, 7-Level White Precast Multi-Story Parking Deck + Active Top Car Deck!) */
    addDet('w120834557', ({ fid, ring }) => {
      const H = 27.0;
      const rf = rectFrameOf(ring, [1, -1]);
      LMK.put(matSkDark,  ext([safeInset(ring, 0.95)], -0.15, H - 0.6), fid);
      LMK.put(matSkWhite, ext([safeInset(ring, 0.15)], -0.15, 2.2), fid);
      for (let y = 3.2; y <= H - 1.0; y += 3.5) {
        LMK.put(matSkWhite, ext([safeInset(ring, 0.12)], y, y + 1.48), fid);
      }
      for (const su of [-1, 1]) {
        LMK.put(matSkWhite, box(rf, su * (rf.hL - 4.8), rf.hW - 3.6, -0.15, 7.6, H + 3.4, 6.2), fid);
        LMK.put(matSkRoof,  box(rf, su * (rf.hL - 4.8), rf.hW - 3.6, H + 3.2, 6.8, 0.28, 5.4), fid);
      }
      /* Active Open-Air Top Parking Deck: parapet coping, ramp hood, painted stall rows, concrete islands, light poles & parked cars! */
      LMK.put(matSkWhite, hollowParapet(ring, H - 0.8, H + 1.25, 0.0, 0.95), fid);
      LMK.put(matSkRoof,  ext([safeInset(ring, 0.95)], H - 1.1, H - 0.15), fid);
      LMK.put(matSkSilver, box(rf, 0, -rf.hW * 0.36, H - 0.15, 14.0, 2.8, 6.8), fid); // rooftop helical ramp hood
      const deckU = Math.max(24, rf.L - 18), deckV = Math.max(24, rf.W - 18);
      for (const rv of [-deckV * 0.26, 0, deckV * 0.26]) {
        LMK.put(matSkWhite, box(rf, 0, rv, H - 0.14, deckU * 0.78, 0.10, 0.9), fid);
        for (let u = -deckU * 0.34; u <= deckU * 0.34; u += 4.6) {
          LMK.put(matSkWhite, box(rf, u, rv + 2.4, H - 0.14, 0.16, 0.05, 4.2), fid);
          const hash = Math.abs(Math.sin(u * 1.37 + rv * 0.73));
          if (hash > 0.36) {
            const cMat = hash > 0.78 ? matSkWhite : hash > 0.56 ? matSkSilver : matSkDark;
            LMK.put(cMat, box(rf, u + 2.2, rv + 2.5, H - 0.10, 1.85, 1.32, 4.1), fid);
          }
        }
        for (const lu of [-deckU * 0.28, deckU * 0.28]) {
          LMK.put(matSkSilver, cyl(...rf.P(lu, rv), H - 0.10, 5.2, 0.10, 0.14, 6), fid);
          LMK.put(matRimWarm,  box(rf, lu, rv, H + 4.95, 1.6, 0.16, 0.32), fid);
        }
      }
    });

    /* D) GEDUNG OLAHRAGA BRI SUDIRMAN (w484874670 — 15 m, White Breathable Tensile-Membrane Sports Hall!) */
    addDet('w484874670', ({ fid, ring }) => {
      const rf = rectFrameOf(ring, [1, -1]);
      const L = Math.max(20, rf.L - 0.4), W = Math.max(10, rf.W - 0.4);
      LMK.put(matSkSilver, ext([safeInset(ring, 0.12)], -0.15, 4.6), fid);
      LMK.put(matSkWhite,  box(rf, 0, 0, 4.6, L - 0.4, 5.2, W - 0.4), fid);
      // Barrel-vault arched white tensile membrane roof spanning sports hall
      const gArch = new THREE.CylinderGeometry(W * 0.52, W * 0.52, L, 18, 1, false, 0, Math.PI);
      gArch.rotateZ(Math.PI * 0.5);
      gArch.scale(1, 0.68, 1);
      gArch.rotateY(rf.ry);
      gArch.translate(rf.cx, 9.6, rf.cz);
      LMK.put(matSkWhite, gArch.index ? gArch.toNonIndexed() : gArch, fid);
      for (let du = -L * 0.42; du <= L * 0.42 + 0.1; du += L * 0.21) {
        LMK.put(matSkSilver, box(rf, du, 0, 0.0, 0.48, 10.0, W + 0.5), fid);
      }
    });
  }

  /* =========================================================================
     WISMA INTILAND / WISMA DHARMALA SAKTI (w120827529 — 110 m, Paul Rudolph 1986)
     1:1 Photo Verified intiland_ext.jpg:
     Pure-white stacked cantilevered diagonal-pitched tropical sun-visor roofs on
     bold cylindrical white columns, deep recessed dark-bronze glass, trailing green
     terrace planters, tall solid white rear service core with diagonal gable peak,
     folded white sloped atrium podium, & crisp 'intiland' wordmark!
     ========================================================================= */
  {
    const signIntiland = mkOfficialLogoMat(ctx, null, {
      bg: '#efede6', wPx: 512, hPx: 140, dayGlow: 0.06, nightGain: 1.50,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#0e4c8a'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 84px "Helvetica Neue", Arial, sans-serif';
        c.fillText('intiland', W * 0.5, H * 0.52);
      },
    });
    addDet('w120827529', ({ fid, ring }) => {
      const rf = rectFrameOf(ring, [1, 0]);
      const L = Math.max(44, rf.L - 1.2), W = Math.max(42, rf.W - 1.2);
      const R0 = Math.min(L, W) * 0.5;
      /* 1) Folded White Sloped Tropical Atrium Base + Lush Garden Terrace (y = -0.15..16.5 m, joins podium w498979312!) */
      LMK.put(matSkWhite,     ext([safeInset(ring, 0.15) || ring], -0.15, 4.6), fid);
      LMK.put(matBronzeGlass, ext([safeInset(ring, 1.9)  || scaleR(ring, 0.92)], 4.6, 14.2), fid);
      LMK.put(matSkWhite,     ext([safeInset(ring, 0.35) || ring], 13.4, 15.8), fid);
      LMK.put(matSkGreen,     ext([safeInset(ring, 2.1)  || scaleR(ring, 0.90)], 15.4, 16.6), fid);

      /* 2) Tapered Deep-Recessed Dark-Bronze Glass Core (strictly smaller than every pagoda visor — ZERO protruding blue cube!) */
      LMK.put(matBronzeGlass, box(rf, 0, 0, 15.6, L * 0.58, 52.0, W * 0.58), fid); // y = 15.6..67.6 m
      LMK.put(matBronzeGlass, box(rf, 0, 0, 67.6, L * 0.50, 13.0, W * 0.50), fid); // y = 67.6..80.6 m
      LMK.put(matBronzeGlass, box(rf, 0, 0, 80.6, L * 0.42, 11.4, W * 0.42), fid); // y = 80.6..92.0 m (ends cleanly BELOW top roof!)

      /* 3) 8 Bold Cylindrical White Exterior Structural Columns (Paul Rudolph 1986, intiland_ext.jpg!) */
      for (const [cu, cv] of [
        [-L * 0.34, -W * 0.34], [0, -W * 0.38], [L * 0.34, -W * 0.34],
        [-L * 0.38, 0],                         [L * 0.38, 0],
        [-L * 0.34, +W * 0.34], [0, +W * 0.38], [L * 0.34, +W * 0.34],
      ]) {
        const [px, pz] = rf.P(cu, cv);
        LMK.put(matSkWhite, cyl(px, pz, -0.15, 92.2, 1.48, 1.48, 12), fid);
      }

      /* 4) 10 Tightly Stacked 45° Sloped White Concrete Pagoda Sun-Visor Eaves + Trailing Green Tropical Terraces! */
      const visorLevels = [18.5, 26.5, 34.5, 42.5, 50.5, 58.5, 66.5, 74.5, 82.5, 90.5];
      for (let i = 0; i < visorLevels.length; i++) {
        const yv = visorLevels[i];
        const shrink = i >= 6 ? (i - 5) * 3.0 : 0;
        const vL = L * 0.90 - shrink, vW = W * 0.90 - shrink;
        const vR = Math.min(vL, vW) * 0.66;
        /* Crisp horizontal overhanging eave soffit + 45° sloped pyramidal white pagoda roof visor! */
        LMK.put(matSkWhite, box(rf, 0, 0, yv, vL, 0.85, vW), fid);
        const gSlope = new THREE.CylinderGeometry(vR * 0.78, vR * 0.99, 2.85, 4);
        gSlope.rotateY(rf.ry + Math.PI * 0.25);
        gSlope.translate(rf.cx, yv + 0.85 + 1.425, rf.cz);
        LMK.put(matSkWhite, gSlope.index ? gSlope.toNonIndexed() : gSlope, fid);
        /* Recessed dark shadow neck directly beneath next overhanging eave */
        LMK.put(matSkDark, box(rf, 0, 0, yv - 0.55, vL - 3.6, 0.55, vW - 3.6), fid);
        /* Lush trailing tropical planter troughs perched along cantilevered pagoda terrace edges */
        if (i % 2 === 0 && i < 8) {
          LMK.put(matSkGreen, box(rf, 0, +(vW * 0.44), yv + 0.88, vL * 0.68, 1.05, 1.55), fid);
          LMK.put(matSkGreen, box(rf, +(vL * 0.44), 0, yv + 0.88, 1.55, 1.05, vW * 0.68), fid);
          LMK.put(matSkGreen, box(rf, -(vL * 0.44), 0, yv + 0.88, 1.55, 1.05, vW * 0.68), fid);
        }
      }
      /* Clean Top Pagoda Roof Cap + Screened MEP Unit (y = 94.2..97.5 m) */
      LMK.put(matSkRoof, box(rf, 0, 0, 93.8, R0 * 0.86, 0.85, R0 * 0.86), fid);
      buildLouveredMepYard(LMK, ctx.LK, rf, { u: 2.0, v: 2.0, w: 12.0, d: 10.0, h: 2.6, yRoof: 94.65 },
        { pad: matSkRoof, screen: matSkWhite, dark: matSkDark, pipe: matSkSilver }, fid);

      /* 5) Tall Solid White Rear Service Core Tower with Paul Rudolph's Diagonal Gable Peak (y = 14..112 m!) */
      const coreU = -L * 0.18, coreV = -W * 0.18;
      LMK.put(matSkWhite, box(rf, coreU, coreV, 14.0, 17.5, 86.0, 15.5), fid);
      const shPk = new THREE.Shape();
      shPk.moveTo(-8.75, 0); shPk.lineTo(8.75, 0); shPk.lineTo(8.75, 12.0); shPk.lineTo(-8.75, 2.0); shPk.closePath();
      const gPk = new THREE.ExtrudeGeometry(shPk, { depth: 15.5, bevelEnabled: false });
      gPk.translate(coreU, 99.8, coreV - 7.75);
      gPk.rotateY(rf.ry);
      gPk.translate(rf.cx, 0, rf.cz);
      LMK.put(matSkWhite, gPk.index ? gPk.toNonIndexed() : gPk, fid);
      /* True 3D navy 'intiland' wordmark + crisp fascia plate */
      const [ixI, izI] = rf.P(coreU, coreV + 7.92);
      put3DText(LMK, matAstra3DNavy, 'intiland', ixI, 94.8, izI, rf.v[0], rf.v[1], 2.2, 0.36, fid, 0.10, 0.12);
      mountLogoOnFrame(ctx, rf, coreU, coreV - 7.92, 95.0, 13.8, 3.6, Math.PI, signIntiland, { mat: matSkWhite, depth: 0.22, fid });
    });
  }

  /* INDOFOOD TOWER (w120827477 — 158.1 m, 1:1 SV May 2025!):
     Rises cleanly above Sudirman Plaza terraced terracotta/cream podium (y = 14.0..158.1 m) with
     warm cream-stone & terracotta-brown vertical pilasters, deeply recessed dark-bronze glazing,
     stepped mechanical crown, BMU & MEP yard, official Indofood crown sign, & Marriott/Bank Mega/JNE podium signage! */
  addDet('w120827477', ({ fid, cx, cz, ring }) => {
    const H = 158.1;
    const rf = rectFrameOf(ring, [-1, 0]);
    const innerG = safeInset(ring, 0.95) || scaleR(ring, 0.93);
    /* Warm terracotta-brown & cream-stone articulated base transition (0..14.5 m aligns with Sudirman Plaza podium) */
    LMK.put(matSkTerra,    ext([ring], -0.15, 4.5), fid);
    LMK.put(matSkCream,    ext([safeInset(ring, 0.22) || scaleR(ring, 0.99)], 4.5, 14.5), fid);
    LMK.put(matBronzeGlass, ext([innerG], 14.2, H - 10.0), fid);
    /* Deep cream-stone corner piers & terracotta vertical bay pilasters + rhythmic horizontal stone spandrels */
    addVerticalFins(rf, rf.L * 0.97, rf.W * 0.97, 14.2, H - 8.5, 6, 6, matSkCream, fid, 1.35, 1.05);
    for (const [su, sv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      LMK.put(matSkTerra, box(rf, su * (rf.hL - 1.6), sv * (rf.hW - 1.6), 14.2, 3.6, H - 22.0, 3.6), fid);
    }
    for (let y = 18.0; y <= H - 12.0; y += 3.95) {
      LMK.put(matSkCream, ext([safeInset(ring, 0.35) || scaleR(ring, 0.975)], y, y + 0.85), fid);
    }
    /* Stepped stone crown (148..158.1 m) + louvered rooftop MEP + BMU rail */
    LMK.put(matSkCream, ext([safeInset(ring, 0.30) || scaleR(ring, 0.98)], H - 10.5, H - 2.2), fid);
    LMK.put(matSkTerra, hollowRim(ring, H - 2.4, H + 1.2, 0.98, 0.90), fid);
    LMK.put(matSkRoof,  ext([safeInset(ring, 1.4) || scaleR(ring, 0.89)], H - 2.2, H - 1.2), fid);
    LMK.put(matRimWarm, hollowRim(ring, H + 0.9, H + 1.35, 0.985, 0.95), fid);
    buildLouveredMepYard(LMK, ctx.LK, rf, { u: 0, v: 0, w: rf.L * 0.52, d: rf.W * 0.48, h: 4.2, yRoof: H - 1.2 },
      { pad: matSkRoof, screen: matSkCream, dark: matSkDark, pipe: matSkWhite }, fid);
    buildBmuAndRoofSafety(LMK, ctx.LK, ring, H - 1.0, { inset: 2.2, withCrane: true, withBeacons: true, beaconH: 3.4 }, { steel: matSkSilver, dark: matSkDark }, fid);
    /* Verified Official Indofood Crown Logo + 3D INDOFOOD TOWER + MARRIOTT & BANK MEGA / JNE Signage! */
    mountLogoFlushOnRing(ctx, safeInset(ring, 0.15) || ring, cx, cz, -1, 0, H - 6.2, 22, 6.2, logoIndofood, {
      backing: { mat: matSkWhite, depth: 0.40, fid }, label: 'Indofood Tower Crown',
    });
    const [ix, iz] = rf.P(rf.hL + 0.25, 0);
    put3DText(LMK, matAstra3DNavy, 'INDOFOOD TOWER', ix, H - 3.6, iz, rf.u[0], rf.u[1], 1.75, 0.30, fid, 0.12, 0.08);
    const [mx, mz] = rf.P(rf.hL + 0.25, -rf.hW * 0.36);
    put3DText(LMK, matAstra3DRed, 'MARRIOTT', mx, 24.5, mz, rf.u[0], rf.u[1], 1.55, 0.26, fid, 0.14, 0.08);
    mountLogoOnFrame(ctx, rf, rf.hL + 0.25,  rf.hW * 0.32, 11.5, 6.4, 2.0, Math.PI * 0.5, logoBankMega, { mat: matSkDark, depth: 0.24, fid, label: 'Bank Mega Sudirman Plaza' });
    mountLogoOnFrame(ctx, rf, rf.hL + 0.25, -rf.hW * 0.34, 5.2,  4.4, 1.4, Math.PI * 0.5, logoJneSk,    { mat: matSkWhite, depth: 0.22, fid, label: 'Agen JNE Sudirman Plaza' });
  });
  /* =========================================================================
     WISMA GKBI (w119773303 — 1:1 Photo Verified wisma_gkbi.jpg & sarbini_2.jpg!)
     Vibrant emerald-teal reflective stepped-corner glass curtain wall, pale seafoam
     horizontal spandrel accents, stepped upper setbacks + roof gardens, central
     cylindrical silver-blue glass crown drum with triangular green GKBI emblem,
     & protruding curved vertical glass front spine flanked by silver wing-fins!
     ========================================================================= */
  {
    const matGkbiTealG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2f8e86, roughness: 0.05, metalness: 0.24, ...w1PO }), 'gkbiTlG', { floorH: 3.6, bayW: 1.9, envBoost: 2.18, nightLit: 1.36 });
    const matGkbiFoam  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x76bdb5, roughness: 0.34, metalness: 0.26 }), 'gkbiFm', { scale: 0.30, wetK: 0.14 });
    const signGkbi = mkOfficialLogoMat(ctx, null, {
      bg: '#6d8ea6', wPx: 256, hPx: 140, dayGlow: 0.08, nightGain: 1.45,
      extraDraw: (c, W, H) => {
        c.strokeStyle = '#0c5e4e'; c.fillStyle = '#147a66'; c.lineWidth = 10;
        /* Iconic geometric triangular 'M / GKBI' emblem visible at top of cylindrical drum in wisma_gkbi.jpg! */
        c.beginPath();
        c.moveTo(W * 0.20, H * 0.78); c.lineTo(W * 0.42, H * 0.22); c.lineTo(W * 0.56, H * 0.62);
        c.lineTo(W * 0.68, H * 0.24); c.lineTo(W * 0.82, H * 0.78);
        c.stroke();
      },
    });
    addDet('w119773303', ({ fid, cx, cz, ring }) => {
      const rf = rectFrameOf(ring, [1, -1]); // +u = NE, +v = SE (facing Jl. Sudirman & Simpang Semanggi!)
      /* Dark granite base lobby podium + porte-cochère */
      LMK.put(matSkDark,    ext([scaleR(ring, 0.99)], -0.15, 11.5), fid);
      LMK.put(matGkbiTealG, ext([scaleR(ring, 0.995)], 2.4, 9.8), fid);
      LMK.put(matSkAlum,    ext([scaleR(ring, 1.00)], 10.6, 12.2), fid);
      /* Main stepped-corner emerald-teal glass shaft (follows exact 26-vertex stepped OSM polygon!) */
      LMK.put(matGkbiTealG, ext([scaleR(ring, 0.96)], 12.0, 108.0), fid);
      for (let y = 16.5; y <= 104.0; y += 5.4) {
        LMK.put(matGkbiFoam, ext([scaleR(ring, 0.972)], y, y + 0.52), fid);
      }
      /* Stepped upper crown terraces (y=108..122 m) + subtle roof garden green rims (wisma_gkbi.jpg top!) */
      LMK.put(matGkbiTealG, ext([scaleR(ring, 0.89)], 108.0, 117.0), fid);
      LMK.put(matSkGreen,   ext([scaleR(ring, 0.94)], 107.6, 109.2), fid);
      LMK.put(matGkbiTealG, ext([scaleR(ring, 0.82)], 117.0, 123.5), fid);
      LMK.put(matSkGreen,   ext([scaleR(ring, 0.87)], 116.6, 118.2), fid);
      LMK.put(matSkRoof,    ext([scaleR(ring, 0.80)], 122.4, 123.8), fid);
      /* Iconic Protruding Vertical Cylindrical Silver-Blue Spine facing SE (+v) + 8 cantilevered side fin-brackets! */
      const [sx, sz] = rf.P(0, rf.hW * 0.84);
      LMK.put(matMoriGlass, cyl(sx, sz, 12.0, 114.0, 5.2, 5.2, 20), fid);
      for (let yF = 92.0; yF <= 122.0; yF += 4.2) {
        for (const su of [-1, 1]) {
          LMK.put(matSkSilver, box(rf, su * 6.2, rf.hW * 0.84, yF, 3.8, 0.45, 2.4), fid);
        }
      }
      /* ICONIC CENTRAL CYLINDRICAL SILVER-BLUE GLASS DRUM CROWN (y=122..136.5 m, exact wisma_gkbi.jpg!) */
      LMK.put(matMoriGlass, cyl(cx, cz, 122.5, 14.0, 16.4, 16.4, 32), fid);
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        LMK.put(matSkDark, cyl(cx + Math.cos(a) * 16.55, cz + Math.sin(a) * 16.55, 122.5, 14.1, 0.18, 0.18, 6), fid);
      }
      LMK.put(matSkDark,   cyl(cx, cz, 136.0, 1.55, 16.8, 16.6, 32), fid);
      LMK.put(matSkRoof,   cyl(cx, cz, 135.8, 0.85, 15.6, 15.6, 28), fid);
      LMK.put(matSkSilver, new THREE.SphereGeometry(8.2, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.45).scale(1, 0.42, 1).translate(cx, 136.5, cz), fid);
      LMK.put(matRimCool,  new THREE.TorusGeometry(16.7, 0.24, 6, 32).rotateX(Math.PI * 0.5).translate(cx, 137.3, cz), fid);
      /* Iconic Green GKBI Emblem facing SE (+v) toward Simpang Semanggi on the cylindrical drum! */
      mountLogoOnFrame(ctx, rf, 0, 16.85, 131.0, 7.6, 4.4, 0, signGkbi, { mat: matSkDark, depth: 0.25, fid });
    });
  }

  /* =========================================================================
     AIA CENTRAL (w491265975 — 163 m, 41F, 1:1 VERIFIED SV Apr 2025 & Aerials!)
     Kills the ugly bright-red parapet rim + black lump; builds real steel-blue/midnight-teal
     sculpted curtain-wall monolith with asymmetric dark horizontal shadow reveal notches,
     crisp vertical silver fins, sleek dark-silver glass crown, screened MEP + BMU, & bold 3D red AIA!
     ========================================================================= */
  addDet('w491265975', ({ fid, cx, cz, ring }) => {
    const H = 163.0;
    const rf = rectFrameOf(ring, [-1, -1]); // +u = NW facing Jl. Sudirman, +v = SW/NE broad flanks
    const L = Math.max(46, rf.L - 1.2), W = Math.max(32, rf.W - 1.2);

    /* 1) Grounded Granite & Recessed Glass Double-Height Podium + Sleek Silver Porte-Cochere (y = -0.15..14.5 m) */
    LMK.put(matAndesite,  ext([ring], -0.15, 1.5), fid);
    LMK.put(matSkDark,    ext([safeInset(ring, 0.62) || ring], 1.5, 14.5), fid);
    LMK.put(matSahidGlass, ext([safeInset(ring, 0.12) || ring], 2.4, 13.0), fid);
    LMK.put(matSkSilver,  box(rf, rf.hL + 3.8, 0, 5.4, 8.2, 0.62, 16.5), fid);
    for (const dv of [-6.8, 6.8]) LMK.put(matSkSilver, cyl(...rf.P(rf.hL + 6.8, dv), -0.15, 5.6, 0.36, 0.32, 10), fid);

    /* 2) Deep Steel-Blue/Midnight-Teal Reflective Glass Tower Shaft (y = 14.5..156 m) with Asymmetric Horizontal Shadow Notches! */
    LMK.put(matSahidGlass, box(rf, 0, 0, 14.5, L - 1.4, H - 19.5, W - 1.4), fid);
    for (let y = 18.4; y <= H - 8.0; y += 4.0) {
      LMK.put(matSkSilver, box(rf, 0, 0, y, L - 1.0, 0.32, W - 1.0), fid);
    }
    /* Iconic AIA Central staggered asymmetric horizontal dark shadow-slit notches across the broad facades (SV Apr 2025!) */
    for (const [yn, offU, lenFrac] of [[44.0, -0.16, 0.64], [82.0, 0.14, 0.68], [120.0, -0.12, 0.62]]) {
      LMK.put(matSkDark,   box(rf, offU * L, 0, yn, L * lenFrac, 2.35, W - 0.3), fid);
      LMK.put(matSkSilver, box(rf, offU * L, 0, yn + 2.35, L * lenFrac + 0.4, 0.34, W + 0.1), fid);
    }
    /* Crisp vertical metallic fin ribs anchored flush along shaft perimeter */
    addVerticalFins(rf, L - 0.9, W - 0.9, 14.5, H - 5.2, 9, 7, matSkAlum, fid, 0.34, 0.46);

    /* 3) Sleek Stepped Glass & Dark-Silver Parapet Crown (ZERO ugly red bathtub rim!) + Screened MEP Yard & BMU Rail */
    LMK.put(matSahidGlass, box(rf, 0, 0, H - 5.2, L - 1.4, 4.4, W - 1.4), fid);
    putHollowBoxParapet(rf, H - 5.2, 6.2, L - 0.6, W - 0.6, 1.55, matSkDark, fid);
    putHollowBoxParapet(rf, H + 0.85, 0.55, L - 0.4, W - 0.4, 1.65, matSkSilver, fid);
    LMK.put(matSkRoof, box(rf, 0, 0, H - 2.4, L - 3.6, 1.15, W - 3.6), fid);
    buildLouveredMepYard(LMK, ctx.LK, rf, { u: 0, v: 0, w: L * 0.56, d: W * 0.50, h: 3.4, yRoof: H - 1.25 },
      { pad: matSkRoof, screen: matSkSilver, dark: matSkDark, pipe: matSkWhite }, fid);
    buildBmuAndRoofSafety(LMK, ctx.LK, ring, H - 1.25, { inset: 2.2, withCrane: true, withBeacons: true, beaconH: 3.4 },
      { steel: matSkSilver, dark: matSkDark }, fid);

    /* 4) Bold 3D Glowing Crimson-Red AIA Channel Letters at Upper Corner (1:1 SV Apr 2025!) + Official Podium Logo */
    for (const [su, sv, nx, nz] of [
      [1,  0, rf.u[0],  rf.u[1]],
      [-1, 0, -rf.u[0], -rf.u[1]],
    ]) {
      const [ax, az] = rf.P(su * (L * 0.5 - 0.25), -W * 0.22 * su);
      put3DText(LMK, matAstra3DRed, 'AIA', ax, H - 9.4, az, nx, nz, 4.8, 0.58, fid, 0.14, 0.16);
    }
    for (const sv of [1, -1]) {
      const [ax, az] = rf.P(-L * 0.24 * sv, sv * (W * 0.5 - 0.25));
      put3DText(LMK, matAstra3DRed, 'AIA', ax, H - 9.4, az, rf.v[0] * sv, rf.v[1] * sv, 4.8, 0.58, fid, 0.14, 0.16);
    }
    mountLogoOnFrame(ctx, rf, rf.hL + 4.0, 0, 5.8, 7.6, 2.2, Math.PI * 0.5, logoAia, {
      mat: matSkWhite, depth: 0.24, fid, label: 'AIA Central Entrance',
    });
  });

  /* =========================================================================
     MANGKULUHUR CITY SUPERBLOCK (1:1 Photo Verified mangkuluhur_t1.webp, mangkuluhur_lorin.png, sarbini_2.jpg!)
     - Office Tower One / KEB Hana Bank (w481932419, 118 m): gunmetal vertical-ribbed side cores,
       blue-silver horizontal glass front, signature open sky-terrace notch at y=78..88 m, & pillared granite lobby!
     - Mangkuluhur Residences by Lorin (w1188471208, 128 m): deep teal-slate glass residential tower,
       central vertical slit, stacked silver-rail balconies, lower-right sky-balcony cut, & tall charcoal crown!
     - Mangkuluhur City Apartment Tower A / Regent (w1188471209, 224 m): sleek dark charcoal-slate & deep teal
       supertall monolith with mid-tower refuge band & stepped mechanical crown!
     ========================================================================= */
  {
    const matMkcGun  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.44, metalness: 0.56 }), 'mkcGun',  { scale: 0.34, wetK: 0.18, floodK: 0.80 });
    const matMkcBluG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x52748e, roughness: 0.05, metalness: 0.26, ...w1PO }), 'mkcBluG', { floorH: 3.6, bayW: 1.9, envBoost: 2.15, nightLit: 1.38 });
    const matMkcResG = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1c3d4c, roughness: 0.06, metalness: 0.24, ...w1PO }), 'mkcResG', { floorH: 3.4, bayW: 1.8, envBoost: 2.02, nightLit: 1.34 });
    const signHana = mkOfficialLogoMat(ctx, null, {
      bg: '#232830', wPx: 512, hPx: 120, dayGlow: 0.08, nightGain: 1.55,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#009178';
        c.beginPath(); c.arc(72, H * 0.5, 30, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#ffffff'; c.font = '700 44px "Helvetica Neue", Arial, sans-serif';
        c.textAlign = 'left'; c.textBaseline = 'middle';
        c.fillText('KEB Hana Bank', 120, H * 0.52);
      },
    });

    /* A) Mangkuluhur City Office Tower One (w481932419 — 118 m, exact mangkuluhur_t1.webp!) */
    addDet('w481932419', ({ fid, ring }) => {
      const rf = rectFrameOf(ring, [1, -1]); // +u = SW->NE (~59 m), -v = NW (facing Simpang Semanggi / Jl. Gatot Subroto!)
      const L = Math.max(46, rf.L - 1.2), W = Math.max(28, rf.W - 1.2), H = 118.0;
      const coreL = L * 0.24, midL = L - coreL * 2.0;

      /* Tall Double-Height Pillared Granite & Recessed Glass Lobby (y=0..11.5 m, mangkuluhur_t1.webp!) */
      LMK.put(matMkcBluG, box(rf, 0, 0, -0.15, L - 4.2, 11.2, W - 4.2), fid);
      LMK.put(matMkcGun,  box(rf, 0, 0, 10.6, L + 0.4, 1.65, W + 0.4), fid);
      for (let du = -L * 0.46; du <= L * 0.46 + 0.1; du += L * 0.23) {
        for (const sv of [-1, 1]) {
          LMK.put(matSkSilver, box(rf, du, sv * (W * 0.5 - 0.8), -0.15, 1.35, 11.0, 1.35), fid);
        }
      }
      /* KEB Hana Bank Lobby Fascia facing NW (-v) toward Simpang Semanggi */
      mountLogoOnFrame(ctx, rf, 0, -(W * 0.5 - 1.5), 7.8, 16.5, 3.6, Math.PI, signHana, { mat: matMkcGun, depth: 0.28, fid });

      /* Flanking Dark Gunmetal Vertical-Ribbed Side Cores (left & right wings full height to 118 m!) */
      for (const su of [-1, 1]) {
        const cu = su * (midL * 0.5 + coreL * 0.5);
        LMK.put(matMkcGun, box(rf, cu, 0, 11.5, coreL, H - 11.5, W), fid);
        /* Vertical fluted ribs along outer flanks (mangkuluhur_t1.webp right/left vertical stripes!) */
        for (let dv = -W * 0.44; dv <= W * 0.44; dv += 3.2) {
          LMK.put(matSkDark, box(rf, su * (L * 0.5 + 0.18), dv, 12.0, 0.45, H - 12.5, 0.72), fid);
        }
        for (let du = -coreL * 0.42; du <= coreL * 0.42; du += 2.8) {
          for (const sv of [-1, 1]) {
            LMK.put(matSkDark, box(rf, cu + du, sv * (W * 0.5 + 0.18), 12.0, 0.52, H - 12.5, 0.42), fid);
          }
        }
      }

      /* Central Blue-Silver Horizontal-Banded Reflective Glass Shaft with SIGNATURE OPEN SKY-TERRACE NOTCH (y=78..88 m)! */
      LMK.put(matMkcBluG, box(rf, 0, 0, 11.5, midL + 0.8, 67.0, W - 0.6), fid); // Lower shaft: 11.5 -> 78.5 m
      for (let y = 15.2; y <= 76.0; y += 3.8) {
        LMK.put(matMkcGun, box(rf, 0, 0, y, midL + 1.0, 0.42, W + 0.2), fid);
      }
      /* Projecting Cantilever Sky-Terrace Slab & Deep Open-Air Recessed Void with Columns (y=78.5 -> 88.0 m!) */
      LMK.put(matSkSilver, box(rf, 0, -0.8, 78.2, midL + 1.6, 1.58, W + 1.4), fid);
      LMK.put(matMkcBluG,  box(rf, 0, +2.6, 79.5, midL - 0.4, 8.8,  W - 8.2), fid); // deep recessed core glass!
      for (const cu of [-midL * 0.34, 0, midL * 0.34]) {
        LMK.put(matSkSilver, box(rf, cu, -(W * 0.5 - 1.6), 79.5, 1.15, 8.8, 1.15), fid);
      }
      /* Upper Glass Crown Shaft above Sky-Terrace (y=88.0 -> 118.0 m) */
      LMK.put(matMkcBluG, box(rf, 0, 0, 88.0, midL + 0.8, H - 88.0, W - 0.6), fid);
      for (let y = 91.6; y <= 115.0; y += 3.8) {
        LMK.put(matMkcGun, box(rf, 0, 0, y, midL + 1.0, 0.42, W + 0.2), fid);
      }
      LMK.put(matMkcGun,  box(rf, 0, 0, H - 1.6, L + 0.6, 2.8, W + 0.6), fid);
      LMK.put(matSkRoof,  box(rf, 0, 0, H - 0.2, L - 4.0, 1.2, W - 4.0), fid);
      LMK.put(matRimCool, box(rf, 0, 0, H + 1.05, L + 0.7, 0.28, W + 0.7), fid);
      /* Photo-verified Mangkuluhur City Office Tower One rooftop (aerial drone step_113_shot_3!):
         Signature circular raised helipad deck + crisp H marking + dark recessed MEP chiller yard + perimeter crown frame! */
      const [hCx, hCz] = rf.P(0, 0);
      const rHeli = Math.min(11.6, Math.min(L, W) * 0.36);
      LMK.put(matMkcGun,   cyl(hCx, hCz, H + 1.0, 0.95, rHeli + 1.2, rHeli + 1.2, 28), fid);
      LMK.put(matSkDark,   cyl(hCx, hCz, H + 1.92, 0.22, rHeli + 0.35, rHeli + 0.35, 28), fid);
      LMK.put(matSkSilver, new THREE.TorusGeometry(rHeli - 0.85, 0.28, 6, 28).rotateX(Math.PI * 0.5).translate(hCx, H + 2.18, hCz), fid);
      LMK.put(matSkWhite,  box(rf, -2.6, 0, H + 2.14, 0.88, 0.14, 7.6), fid);
      LMK.put(matSkWhite,  box(rf, +2.6, 0, H + 2.14, 0.88, 0.14, 7.6), fid);
      LMK.put(matSkWhite,  box(rf,  0.0, 0, H + 2.14, 5.20, 0.14, 0.96), fid);
      for (const su of [-1, 1]) {
        LMK.put(matMkcGun,   box(rf, su * (L * 0.35), 0, H + 1.0, L * 0.18, 2.2, W * 0.62), fid);
        LMK.put(matSkSilver, box(rf, su * (L * 0.35), 0, H + 3.2, L * 0.16, 0.24, W * 0.58), fid);
      }
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const [bx, bz] = rf.P(su * (L * 0.46), sv * (W * 0.44));
        LMK.put(matSkSilver, cyl(bx, bz, H + 1.15, 2.2, 0.08, 0.05, 6), fid);
        LMK.put(matRimWarm,  new THREE.SphereGeometry(0.24, 8, 6).translate(bx, H + 3.45, bz), fid);
      }
      /* Glowing perimeter helipad guidance lights around circular Mangkuluhur City H pad */
      for (let k = 0; k < 12; k++) {
        const aH = (k / 12) * Math.PI * 2;
        LMK.put(matRimCool, new THREE.SphereGeometry(0.18, 6, 5).translate(hCx + Math.cos(aH) * (rHeli + 0.12), H + 2.24, hCz + Math.sin(aH) * (rHeli + 0.12)), fid);
      }
    });

    /* B) Mangkuluhur Residences by Lorin (w1188471208 — 128 m, exact mangkuluhur_lorin.png!) */
    addDet('w1188471208', ({ fid, ring }) => {
      const rf = rectFrameOf(ring, [1, -1]);
      const L = Math.max(30, rf.L - 1.0), W = Math.max(24, rf.W - 1.0), H = 128.0;
      LMK.put(matMkcGun,  ext([scaleR(ring, 0.98)], -0.15, 10.5), fid);
      LMK.put(matMkcResG, box(rf, 0, 0, 10.5, L, H - 22.0, W), fid);
      /* Central vertical dark shadow slit dividing the twin residential glazed halves (mangkuluhur_lorin.png!) */
      for (const sv of [-1, 1]) {
        LMK.put(matSkDark, box(rf, 0, sv * (W * 0.5 + 0.12), 10.5, 2.8, H - 22.0, 0.55), fid);
      }
      /* Stacked horizontal pale-silver balcony guardrails along left & right facade bands */
      for (let y = 14.0; y <= H - 14.0; y += 3.6) {
        for (const su of [-1, 1]) {
          LMK.put(matSkSilver, box(rf, su * (L * 0.28), 0, y, L * 0.34, 0.46, W + 0.75), fid);
        }
      }
      /* Projecting thin dark cornice ledge + signature tall inset charcoal-slate mechanical crown (y=116.5..128 m!) */
      LMK.put(matMkcGun,  box(rf, 0, 0, H - 12.2, L + 1.6, 1.60, W + 1.6), fid);
      LMK.put(matMkcGun,  box(rf, 0, 0, H - 10.6, L - 2.4, 10.6, W - 2.4), fid);
      LMK.put(matSkRoof,  box(rf, 0, 0, H - 0.6,  L - 5.0, 1.0,  W - 5.0), fid);
      LMK.put(matRimWarm, box(rf, 0, 0, H - 0.1,  L - 2.3, 0.28, W - 2.3), fid);
    });

    /* C) Mangkuluhur City Apartment Tower A / Regent Residences (w1188471209 — 224 m supertall, sarbini_2.jpg!) */
    addDet('w1188471209', ({ fid, ring }) => {
      const rf = rectFrameOf(ring, [1, -1]);
      const L = Math.max(32, rf.L - 1.2), W = Math.max(24, rf.W - 1.2), H = 224.0;
      LMK.put(matMkcGun,  ext([scaleR(ring, 0.98)], -0.15, 16.0), fid);
      LMK.put(matMkcResG, box(rf, 0, 0, 16.0, L, H - 30.0, W), fid);
      /* Vertical charcoal corner fins & mid-height sky-refuge terrace band (y=118..124 m) */
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        LMK.put(matMkcGun, box(rf, su * (L * 0.5 + 0.15), sv * (W * 0.5 + 0.15), 16.0, 1.25, H - 24.0, 1.25), fid);
      }
      for (let y = 24.0; y <= H - 18.0; y += 7.2) {
        LMK.put(matMkcGun, box(rf, 0, 0, y, L + 0.65, 0.58, W + 0.65), fid);
      }
      LMK.put(matSkDark,   box(rf, 0, 0, 118.0, L - 1.8, 6.2, W - 1.8), fid);
      LMK.put(matSkSilver, box(rf, 0, 0, 117.4, L + 1.0, 1.56, W + 1.0), fid);
      LMK.put(matSkSilver, box(rf, 0, 0, 123.6, L + 1.0, 1.56, W + 1.0), fid);
      /* Stepped dark-charcoal mechanical penthouse crown (208 -> 224 m) + subtle warm sky-beacon rim */
      LMK.put(matMkcGun,  box(rf, 0, 0, H - 16.0, L + 0.8, 11.5, W + 0.8), fid);
      LMK.put(matSkDark,  box(rf, 0, 0, H - 4.8,  L - 5.2, 5.2,  W - 5.2), fid);
      LMK.put(matSkRoof,  box(rf, 0, 0, H - 0.2,  L - 7.0, 0.8,  W - 7.0), fid);
      LMK.put(matRimWarm, box(rf, 0, 0, H - 4.6,  L + 0.9, 0.34, W + 0.9), fid);
    });
  }

  /* =========================================================================
     6) GAMA TOWER / THE WESTIN JAKARTA (w227727799 — FIX OSM 22 m -> 285.5 m!)
        Persis foto gama_tower_real.jpg: twin-mass blue-silver horizontal striped shaft,
        recessed upper WESTIN + SeaBank sky-frame notch, & cylindrical Henshin glass drum crown!
     ========================================================================= */
  addDet('w227727799', ({ fid, cx, cz, ring, f, o }) => {
    const H = 266.0, L = Math.max(44, o.L * 0.68), W = Math.max(30, o.W * 0.56);
    /* Podium granit mewah & kanopi drop-off The Westin */
    LMK.put(matSkCream,   ext([safeInset(scaleR(ring, 0.985), 0.50)], -0.15, 16.0), fid);
    LMK.put(matGamaGlass, ext([scaleR(ring, 0.985)], 3.0, 12.8), fid);
    LMK.put(matCyanGlass, new THREE.SphereGeometry(7.2, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(cx, 15.8, cz), fid);
    /* Shaft utama kembar berjenjang (sayap kiri sedikit lebih pendek & bergaris putih-perak rapat; sayap kanan gelap-biru!) */
    LMK.put(matGamaGlass,  box(f, -L * 0.22, 0, 16.0, L * 0.46, H - 22.0, W * 0.92), fid);
    LMK.put(matSlateGlass, box(f, +L * 0.20, 0, 16.0, L * 0.48, H - 16.0, W * 0.98), fid);
    for (let y = 20.0; y <= H - 8.0; y += 4.3) {
      LMK.put(matSkSilver, box(f, -L * 0.22, 0, y, L * 0.47, 0.62, W * 0.93), fid);
    }
    /* Cekungan sky-frame WESTIN & SeaBank di ~75% tinggi (y=192..204 m, persis gama_tower_real.jpg!) */
    LMK.put(matSkWhite, box(f, +L * 0.20, 0, 192.0, L * 0.50, 1.4, W * 1.01), fid);
    LMK.put(matSkWhite, box(f, +L * 0.20, 0, 203.0, L * 0.50, 1.4, W * 1.01), fid);
    /* DRUM KACA SILINDER HENSHIN IKONIK DI PUNCAK (y=264..283 m + tiang pemancar ke 296 m!) */
    LMK.put(matSkSilver,  cyl(cx, cz, H - 1.0, 2.4, 15.8, 15.8, 32), fid);
    LMK.put(matMoriGlass, cyl(cx, cz, H + 1.4, 16.5, 14.8, 14.8, 32), fid);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      LMK.put(matSkSilver, cyl(cx + Math.cos(a) * 15.0, cz + Math.sin(a) * 15.0, H + 1.4, 16.6, 0.22, 0.22, 6), fid);
    }
    LMK.put(matSkSilver, cyl(cx, cz, H + 17.8, 2.2, 15.6, 15.2, 32), fid);
    LMK.put(matRimWarm,  new THREE.TorusGeometry(15.6, 0.30, 6, 32).rotateX(Math.PI * 0.5).translate(cx, H + 18.8, cz), fid);
    LMK.put(matSkRoof,   box(f, 0, 0, H + 19.6, 18.0, 3.8, 14.0), fid);
    LMK.put(spireM,      cyl(cx, cz, H + 23.0, 16.0, 0.32, 0.08, 8), fid);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.72), cx, cz, -1, 0, 198.0, 22, 5.2, logoWestin, {
      backing: { mat: matSkDark, depth: 0.45, fid }, label: 'The Westin Gama Tower',
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.72), cx, cz, 1, 0, 184.0, 20, 4.6, logoSeabank, {
      backing: { mat: matSkDark, depth: 0.45, fid }, label: 'SeaBank Gama Tower',
    });
  });

  /* =========================================================================
     8) MENARA TELKOM LANDMARK (220 m) & CAPITAL PLACE / FOUR SEASONS (215 m)
     ========================================================================= */
  addDet('w156830023', ({ fid, cx, cz, ring, f, o }) => {
    /* TELKOM LANDMARK TOWER (220 m — Woods Bagot white laser-cut curved sail facade + cyan core!) */
    const H = 220, L = Math.max(36, o.L * 0.84), W = Math.max(30, o.W * 0.82);
    LMK.put(matSkWhite,    ext([scaleR(ring, 0.98)], -0.15, 22.0), fid);
    LMK.put(matCiputraGlass, ext([scaleR(ring, 0.90)], 22.0, H - 6.0), fid);
    /* Fasad layar aluminium putih melengkung berteras taman langit */
    for (let y = 26.0; y <= H - 8.0; y += 7.2) {
      const k = 0.945 + 0.025 * Math.sin((y / H) * Math.PI);
      LMK.put(matSkWhite, ext([scaleR(ring, k)], y, y + 1.35), fid);
    }
    LMK.put(matSkGreen, ext([scaleR(ring, 0.95)], 78.0, 79.4), fid);
    LMK.put(matSkGreen, ext([scaleR(ring, 0.95)], 148.0, 149.4), fid);
    addCleanCrown(ring, H - 6.0, matSkWhite, matRimCool, fid, 7.5, 0.94, 0.85);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.94), cx, cz, 0, -1, H - 2.0, 20, 5.2, logoTelkom, {
      backing: { mat: matSkWhite, depth: 0.45, fid }, label: 'Telkom Landmark',
    });
  });

  addDet('w396809778', ({ fid, cx, cz, ring }) => {
    /* CAPITAL PLACE & FOUR SEASONS (215 m — Cesar Pelli undulating anodized aluminum sunshade waves!) */
    const H = 215;
    LMK.put(matSkCream,   ext([scaleR(ring, 0.99)], -0.15, 24.0), fid);
    LMK.put(matMoriGlass, ext([scaleR(ring, 0.90)], 24.0, H - 6.0), fid);
    /* Gelombang sirip peneduh aluminium perak Cesar Pelli */
    for (let y = 26.0; y <= H - 8.0; y += 4.6) {
      const waveSc = 0.918 + 0.024 * Math.sin(y * 0.14);
      LMK.put(matSkAlum, ext([scaleR(ring, waveSc)], y, y + 0.65), fid);
    }
    addCleanCrown(ring, H - 6.0, matSkAlum, matRimWarm, fid, 6.4, 0.93, 0.85);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.99), cx, cz, 0, -1, 18.0, 22, 5.2, logoFourSeasons, {
      backing: { mat: matSkDark, depth: 0.45, fid }, label: 'Four Seasons Capital Place',
    });
  });

  /* =========================================================================
     9) CIPUTRA WORLD 1 & 2 (verified ciputra_world.jpg!):
        RAFFLES (253.3 m sail crown!), DBS BANK TOWER (194 m wave hood!), LOTTE MALL, TOKOPEDIA, RDTX
     ========================================================================= */
  addDet('w659613480', ({ fid, cx, cz, ring, f, o }) => {
    const H = 240, L = Math.max(38, o.L * 0.80), W = Math.max(30, o.W * 0.72);
    LMK.put(matSkCream,      ext([scaleR(ring, 0.98)], -0.15, 24.0), fid);
    LMK.put(matCiputraGlass, ext([scaleR(ring, 0.91)], 24.0, H), fid);
    for (let y = 32.0; y <= H - 8.0; y += 11.0) LMK.put(matSkSilver, ext([scaleR(ring, 0.922)], y, y + 0.50), fid);
    /* Mahkota sirip layar miring melengkung Raffles (y=240..258 m, persis ciputra_world.jpg kiri!) */
    const gSail = new THREE.BoxGeometry(L * 0.90, 18.0, W * 0.74);
    gSail.rotateZ(0.28); gSail.rotateY(f.ry); gSail.translate(cx, H + 6.8, cz);
    LMK.put(matCiputraGlass, gSail, fid);
    LMK.put(matSkSilver, hollowRim(ring, H - 1.5, H + 2.8, 0.92, 0.84), fid);
    LMK.put(matRimWarm,  hollowRim(ring, H + 2.4, H + 2.9, 0.925, 0.905), fid);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.92), cx, cz, 0, -1, H - 8.0, 20, 5.0, logoRaffles, {
      backing: { mat: matSkDark, depth: 0.42, fid }, label: 'Raffles Ciputra World',
    });
  });

  addDet('w512873524', ({ fid, cx, cz, ring, f, o }) => {
    /* DBS BANK TOWER (194 m, verified ciputra_world.jpg kanan!): teal glass + sweeping curved wave hood crown + DBS logo! */
    const H = 186, L = Math.max(38, o.L * 0.88), W = Math.max(24, o.W * 0.84);
    LMK.put(matSkSilver,     ext([scaleR(ring, 0.98)], -0.15, 20.0), fid);
    LMK.put(matCiputraGlass, ext([scaleR(ring, 0.93)], 20.0, H), fid);
    for (let y = 26.0; y <= H - 6.0; y += 9.0) LMK.put(matSkSilver, ext([scaleR(ring, 0.942)], y, y + 0.46), fid);
    /* Tudung mahkota melengkung khas DBS Bank Tower */
    const gHood = new THREE.CylinderGeometry(W * 0.56, W * 0.56, L * 0.92, 16, 1, false, 0, Math.PI);
    gHood.rotateZ(Math.PI * 0.5); gHood.rotateY(f.ry); gHood.scale(1, 0.55, 1); gHood.translate(cx, H + 1.5, cz);
    LMK.put(matCiputraGlass, (gHood.index ? gHood.toNonIndexed() : gHood), fid);
    LMK.put(matSkSilver, box(f, 0, 0, H + 1.0, L * 0.95, 1.4, W * 0.96), fid);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.94), cx, cz, 0, -1, H - 6.0, 20, 5.4, logoDbs, {
      backing: { mat: matSkDark, depth: 0.45, fid }, label: 'DBS Bank Tower',
    });
  });

  addDet('w484645138', ({ fid, cx, cz, ring }) => {
    /* TOKOPEDIA TOWER (207 m) */
    const H = 207;
    LMK.put(matSkDark,  ext([scaleR(ring, 0.98)], -0.15, 18.0), fid);
    LMK.put(matAxaGlass, ext([scaleR(ring, 0.92)], 18.0, H - 5.0), fid);
    for (let y = 26.0; y <= H - 8.0; y += 9.5) LMK.put(matSkSilver, ext([scaleR(ring, 0.935)], y, y + 0.50), fid);
    addCleanCrown(ring, H - 5.0, matSkSilver, matRimCool, fid, 6.0, 0.94, 0.86);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.94), cx, cz, 0, -1, H - 1.5, 20, 4.8, logoTokopedia, {
      backing: { mat: matSkDark, depth: 0.42, fid }, label: 'Tokopedia Tower',
    });
  });

  addDet('w798556614', ({ fid, ring }) => {
    /* RDTX PLACE (196 m) */
    const H = 196;
    LMK.put(matSkSilver,  ext([scaleR(ring, 0.98)], -0.15, 18.0), fid);
    LMK.put(matMoriGlass, ext([scaleR(ring, 0.92)], 18.0, 146.0), fid);
    LMK.put(matMoriGlass, ext([scaleR(ring, 0.85)], 146.0, H - 5.0), fid);
    LMK.put(matSkGreen,   ext([scaleR(ring, 0.925)], 145.6, 146.5), fid);
    addCleanCrown(ring, H - 5.0, matSkSilver, matRimCool, fid, 5.6, 0.86, 0.78);
  });

  /* =========================================================================
     10) KUNINGAN CITY MALL, AXA TOWER (195 m), DENPASAR RESIDENCE (218 m) — verified kuningan_city.jpg!
     ========================================================================= */
  addDet('w660496973', ({ fid, cx, cz, ring, f, o }) => {
    /* AXA TOWER (195 m): elliptical emerald-teal glass tower + open silver crown ring + dark mechanical roof! */
    const H = 195, rx = Math.max(16, o.L * 0.46), rz = Math.max(13, o.W * 0.46);
    LMK.put(matAxaGlass, new THREE.CylinderGeometry(1, 1, H - 5.0, 28, 1, true).scale(rx, 1, rz).rotateY(f.ry).translate(cx, (H - 5.0) * 0.5, cz), fid);
    for (let y = 24.0; y <= H - 8.0; y += 8.2) {
      LMK.put(matSkSilver, new THREE.CylinderGeometry(1.015, 1.015, 0.48, 28, 1, true).scale(rx, 1, rz).rotateY(f.ry).translate(cx, y, cz), fid);
    }
    /* Open-ended parapet ring + dark recessed mechanical roof deck (ZERO blinding flat white oval!) */
    LMK.put(matSkSilver, new THREE.CylinderGeometry(1.01, 1.01, 5.5, 28, 1, true).scale(rx, 1, rz).rotateY(f.ry).translate(cx, H - 2.2, cz), fid);
    LMK.put(matSkRoof,   new THREE.CylinderGeometry(0.98, 0.98, 1.4, 28).scale(rx, 1, rz).rotateY(f.ry).translate(cx, H - 4.4, cz), fid);
    LMK.put(matSkDark,   new THREE.CylinderGeometry(0.54, 0.54, 3.2, 20).scale(rx, 1, rz).rotateY(f.ry).translate(cx, H - 2.2, cz), fid);
    LMK.put(matRimCool,  new THREE.TorusGeometry(1, 0.015, 6, 32).scale(rx * 1.02, rz * 1.02, 1).rotateX(Math.PI * 0.5).rotateY(f.ry).translate(cx, H + 0.5, cz), fid);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.94), cx, cz, 0, -1, H - 2.0, 18, 4.6, logoAxa, {
      backing: { mat: matSkDark, depth: 0.42, fid }, label: 'AXA Tower Kuningan',
    });
  });

  addDet('w660496974', ({ fid, ring }) => {
    /* DENPASAR RESIDENCE (218 m — pure white residential tower with horizontal balcony stripes!) */
    const H = 218;
    LMK.put(matSkWhite,    ext([scaleR(ring, 0.98)], -0.15, 24.0), fid);
    LMK.put(matSlateGlass, ext([scaleR(ring, 0.90)], 24.0, H - 5.0), fid);
    for (let y = 27.0; y <= H - 6.0; y += 5.2) LMK.put(matSkWhite, ext([scaleR(ring, 0.955)], y, y + 1.25), fid);
    addCleanCrown(ring, H - 5.0, matSkWhite, matRimWarm, fid, 6.2, 0.96, 0.86);
  });

  /* =========================================================================
     11) MEGA KUNINGAN & GATOT SUBROTO SKYSCRAPER CLUSTER:
         TRINITY (246 m), WORLD CAPITAL (244.3 m), SMBC (223 m), RITZ-CARLTON MK (FIX 138 m!),
         JW MARRIOTT (128 m), OAKWOOD (FIX 165 m!), CYBER 2 (156 m), SOPO DEL A/B,
         WISMA MULIA 1/2, CENTENNIAL (164 m), PATRA JASA (FIX 80 m!), JAMSOSTEK N/S, BANK MEGA
     ========================================================================= */
  addDet('w657098275', ({ fid, ring }) => {
    const H = 244.3;
    LMK.put(matSkSilver,  ext([scaleR(ring, 0.98)], -0.15, 18.0), fid);
    LMK.put(matGamaGlass, ext([scaleR(ring, 0.92)], 18.0, H - 6.0), fid);
    for (let y = 26.0; y <= H - 8.0; y += 9.0) LMK.put(matSkSilver, ext([scaleR(ring, 0.935)], y, y + 0.48), fid);
    addCleanCrown(ring, H - 6.0, matSkAlum, matRimCool, fid, 7.2, 0.94, 0.86);
  });

  addDet('w483378449', ({ fid, cx, cz, ring }) => {
    const H = 223;
    LMK.put(matSkDark,  ext([scaleR(ring, 0.98)], -0.15, 16.0), fid);
    LMK.put(matAxaGlass, ext([scaleR(ring, 0.92)], 16.0, H - 5.0), fid);
    for (let y = 24.0; y <= H - 8.0; y += 8.0) LMK.put(matSkSilver, ext([scaleR(ring, 0.938)], y, y + 0.52), fid);
    addCleanCrown(ring, H - 5.0, matSkSilver, matRimWarm, fid, 6.2, 0.94, 0.86);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.94), cx, cz, 0, -1, H - 1.5, 18, 4.6, logoSmbc, {
      backing: { mat: matSkDark, depth: 0.42, fid }, label: 'Menara SMBC',
    });
  });

  addDet('w104760635', ({ fid, cx, cz, ring }) => {
    /* JW MARRIOTT JAKARTA (128 m) */
    const H = 128;
    LMK.put(matSkCream,   ext([scaleR(ring, 0.98)], -0.15, 18.0), fid);
    LMK.put(matGoldGlass, ext([scaleR(ring, 0.90)], 18.0, H - 6.0), fid);
    for (let y = 24.0; y <= H - 8.0; y += 7.0) LMK.put(matSkCream, ext([scaleR(ring, 0.925)], y, y + 1.15), fid);
    addCleanCrown(ring, H - 6.0, matSkCream, matRimWarm, fid, 6.2, 0.92, 0.84);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.92), cx, cz, 0, -1, H - 2.5, 18, 4.6, logoJw, {
      backing: { mat: matSkDark, depth: 0.42, fid }, label: 'JW Marriott Jakarta',
    });
  });

  addDet('w657098272', ({ fid, ring }) => {
    /* OAKWOOD PREMIER COZMO (FIX 19 m -> 165 m!) */
    const H = 165;
    LMK.put(matSkSilver,  ext([scaleR(ring, 0.98)], -0.15, 20.0), fid);
    LMK.put(matMoriGlass, ext([scaleR(ring, 0.84)], 20.0, H - 5.0), fid);
    for (let y = 26.0; y <= H - 8.0; y += 6.6) LMK.put(matSkWhite, ext([scaleR(ring, 0.865)], y, y + 1.05), fid);
    addCleanCrown(ring, H - 5.0, matSkWhite, matRimWarm, fid, 5.8, 0.87, 0.78);
  });

  for (const [id, H, gMat, sMat] of [
    ['w125699132', 156, matSlateGlass, matSkSilver],
    ['w483610514', 167, matSlateGlass, matSkCream],
    ['w483602802', 156, matSlateGlass, matSkCream],
    ['w123422053', 164, matCiputraGlass, matSkWhite],
    ['w120840856', 92,  matAxaGlass, matSkSilver],
    ['w156834772', 104, matAxaGlass, matSkSilver],
  ]) {
    addDet(id, ({ fid, ring }) => {
      LMK.put(sMat, ext([scaleR(ring, 0.98)], -0.15, 14.0), fid);
      LMK.put(gMat, ext([scaleR(ring, 0.92)], 14.0, H - 5.0), fid);
      for (let y = 20.0; y <= H - 8.0; y += 8.4) LMK.put(sMat, ext([scaleR(ring, 0.94)], y, y + 0.72), fid);
      addCleanCrown(ring, H - 5.0, sMat, matRimCool, fid, 5.4, 0.94, 0.86);
    });
  }

  /* WISMA MULIA 1 (195 m) & 2 (128 m) — iconic warm cream granite & golden-bronze glass + circular crown ring! */
  for (const [id, H] of [['w484639237', 195], ['w484661246', 128]]) {
    addDet(id, ({ fid, cx, cz, ring }) => {
      LMK.put(matSkCream,   ext([scaleR(ring, 0.98)], -0.15, 18.0), fid);
      LMK.put(matGoldGlass, ext([scaleR(ring, 0.92)], 18.0, H - 8.0), fid);
      for (let y = 24.0; y <= H - 10.0; y += 7.4) LMK.put(matSkCream, ext([scaleR(ring, 0.945)], y, y + 1.15), fid);
      addCleanCrown(ring, H - 8.0, w1Champ, matRimWarm, fid, 8.2, 0.94, 0.85);
      LMK.put(w1Champ, cyl(cx, cz, H + 0.2, 5.2, 13.5, 14.5, 24), fid);
    });
  }

  /* PATRA JASA OFFICE TOWER (w484639235 — FIX OSM 11.4 m -> 80 m iconic white-ribbed modernist tower!) */
  addDet('w484639235', ({ fid, ring }) => {
    const H = 80;
    LMK.put(matSkWhite,    ext([scaleR(ring, 0.96)], -0.15, 14.0), fid);
    LMK.put(matAstraGlass, ext([scaleR(ring, 0.64)], 14.0, H - 4.0), fid);
    for (let y = 17.5; y <= H - 5.0; y += 4.0) LMK.put(matSkWhite, ext([scaleR(ring, 0.68)], y, y + 0.95), fid);
    addCleanCrown(ring, H - 4.0, matSkWhite, matRimWarm, fid, 4.4, 0.68, 0.60);
  });

  /* MENARA BANK MEGA TENDEAN (w120840850 — 80.5 m warm champagne-gold & dark bronze corporate HQ!) */
  addDet('w120840850', ({ fid, cx, cz, ring }) => {
    const H = 80.5;
    LMK.put(w1Bronze,     ext([scaleR(ring, 0.98)], -0.15, 12.0), fid);
    LMK.put(matGoldGlass, ext([scaleR(ring, 0.93)], 12.0, H - 4.0), fid);
    for (let y = 18.0; y <= H - 6.0; y += 6.2) LMK.put(w1Champ, ext([scaleR(ring, 0.95)], y, y + 0.72), fid);
    addCleanCrown(ring, H - 4.0, w1Champ, matRimWarm, fid, 4.8, 0.95, 0.86);
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.95), cx, cz, 0, -1, H - 1.5, 18, 4.6, logoBankMega, {
      backing: { mat: matSkDark, depth: 0.42, fid }, label: 'Menara Bank Mega',
    });
  });

  /* =========================================================================
     GATOT SUBROTO EAST PHOTO-VERIFIED CIVIC & INSTITUTIONAL CORRIDOR:
     1) KEMENTERIAN PERINDUSTRIAN RI (w483611797 — 94 m, 1:1 kemenperin.jpg)
     2) BALAI KARTINI (w120840864 — 18 m, 1:1 balai_kartini.jpg)
     3) SMESCO INDONESIA / SME TOWER (w484855155 — 56 m, 1:1 smesco_tower.jpg)
     4) KANTOR PUSAT BPJS KETENAGAKERJAAN (w122152070 — 52.5 m, halte_semanggi.jpg bg)
     ========================================================================= */
  {
    const matSmescoBlue = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x16559a, roughness: 0.30, metalness: 0.32 }), 'smsBlu', { scale: 0.32, wetK: 0.14 });
    const signKemenperin = mkOfficialLogoMat(ctx, null, {
      bg: '#efede6', wPx: 768, hPx: 144, dayGlow: 0.08, nightGain: 1.55,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#1d2430'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 44px "Helvetica Neue", Arial, sans-serif';
        c.fillText('KEMENTERIAN PERINDUSTRIAN', W * 0.5, H * 0.52);
      },
    });
    const signKemenGear = mkOfficialLogoMat(ctx, null, {
      bg: '#efede6', wPx: 256, hPx: 256, dayGlow: 0.08, nightGain: 1.55,
      extraDraw: (c, W, H) => {
        c.strokeStyle = '#186e3c'; c.lineWidth = 22;
        c.beginPath(); c.arc(W * 0.5, H * 0.5, 76, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#9a1d28';
        c.beginPath(); c.arc(W * 0.5, H * 0.5, 42, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#f2c430';
        c.beginPath(); c.arc(W * 0.5, H * 0.5, 18, 0, Math.PI * 2); c.fill();
      },
    });
    const signBalaiKartini = mkOfficialLogoMat(ctx, null, {
      bg: '#1c2b44', wPx: 512, hPx: 120, dayGlow: 0.10, nightGain: 1.65,
      extraDraw: (c, W, H) => {
        c.strokeStyle = '#d4b468'; c.lineWidth = 5; c.strokeRect(8, 8, W - 16, H - 16);
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 54px Georgia, serif';
        c.fillText('BALAI KARTINI', W * 0.5, H * 0.54);
      },
    });
    const signSmesco = mkOfficialLogoMat(ctx, null, {
      bg: '#16559a', wPx: 512, hPx: 136, dayGlow: 0.12, nightGain: 1.75,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#f2b824'; c.fillRect(0, H - 14, W, 14);
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '900 66px "Helvetica Neue", Arial, sans-serif';
        c.fillText('SME TOWER', W * 0.5, H * 0.45);
      },
    });
    const signUkmGallery = mkOfficialLogoMat(ctx, null, {
      bg: '#1c2430', wPx: 512, hPx: 120, dayGlow: 0.12, nightGain: 1.65,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#f2c438'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 52px "Helvetica Neue", Arial, sans-serif';
        c.fillText('SMESCO · UKM GALLERY', W * 0.5, H * 0.52);
      },
    });
    const signBpjsTk = mkOfficialLogoMat(ctx, null, {
      bg: '#0c5288', wPx: 640, hPx: 128, dayGlow: 0.12, nightGain: 1.65,
      extraDraw: (c, W, H) => {
        c.fillStyle = '#38a448'; c.fillRect(0, 0, W, 16);
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 44px "Helvetica Neue", Arial, sans-serif';
        c.fillText('BPJS KETENAGAKERJAAN', W * 0.5, H * 0.58);
      },
    });

    /* 1) GEDUNG KEMENTERIAN PERINDUSTRIAN RI (w483611797 — 94 m, 1:1 kemenperin.jpg!) */
    addDet('w483611797', ({ fid, ring }) => {
      const H = 94.0;
      const rf = rectFrameOf(ring, [1, 1]); // +u along Gatot Subroto SE, -v faces NE onto Jl. Gatot Subroto!
      const L = Math.max(48, rf.L - 0.8), W = Math.max(40, rf.W - 0.8);
      /* Dark granite & recessed glass ceremonial ministry lobby base (y=-0.15..10.0 m) */
      LMK.put(matSkDark,     box(rf, 0, 0, -0.15, L - 0.6, 10.0, W - 0.6), fid);
      LMK.put(matAstraGlass, box(rf, 0, 0, 1.4, L - 1.2, 7.2, W - 1.2), fid);
      LMK.put(matSkWhite,    box(rf, 0, -(W * 0.5 + 3.0), 4.8, 22.0, 0.55, 7.2), fid); // entrance portico canopy
      /* Deep recessed dark-bronze glass tower core (y=10.0..88.5 m) */
      LMK.put(matAstraGlass, box(rf, 0, 0, 10.0, L - 2.4, H - 15.5, W - 2.4), fid);
      /* Bold Pure-White Square-Tiled Precast Vertical Fins & Horizontal Spandrels (1:1 kemenperin.jpg!) */
      addVerticalFins(rf, L - 0.4, W - 0.4, 10.0, H - 5.5, 13, 10, matSkWhite, fid, 0.85, 1.45);
      for (let y = 14.0; y <= H - 7.0; y += 3.9) {
        LMK.put(matSkWhite, box(rf, 0, 0, y, L - 1.5, 0.92, W - 1.5), fid);
      }
      /* Tall Solid White Side Service Core bearing the Green-Maroon Industrial Gear Emblem */
      LMK.put(matSkWhite, box(rf, -L * 0.44, 0, 10.0, 8.8, H - 9.0, W * 0.72), fid);
      /* Crisp 3D KEMENTERIAN PERINDUSTRIAN Hollow Parapet Crown (y=88.5..94.6 m, recessed roof 91.8..93.0 m!) */
      putHollowBoxParapet(rf, H - 5.8, 6.4, L + 0.4, W + 0.4, 1.85, matSkWhite, fid);
      LMK.put(matSkRoof, box(rf, 0, 0, H - 2.2, L - 3.6, 1.2, W - 3.6), fid);
      mountLogoOnFrame(ctx, rf, 0, -(W * 0.5 + 0.35), H - 2.6, 36.0, 4.6, Math.PI, signKemenperin, { mat: matSkWhite, depth: 0.24, fid });
      mountLogoOnFrame(ctx, rf, 0, +(W * 0.5 + 0.35), H - 2.6, 36.0, 4.6, 0,       signKemenperin, { mat: matSkWhite, depth: 0.24, fid });
      mountLogoOnFrame(ctx, rf, -L * 0.5 - 0.35, 0, H - 16.0, 9.6, 9.6, -Math.PI * 0.5, signKemenGear, { mat: matSkWhite, depth: 0.22, fid });
    });

    /* 2) BALAI KARTINI (w120840864 — 18 m, 1:1 balai_kartini.jpg: Classical-Modernist White Convention Pavilion!) */
    addDet('w120840864', ({ fid, ring }) => {
      const H = 15.6;
      const rf = rectFrameOf(ring, [1, 1]);
      const L = Math.max(70, rf.L - 1.2), W = Math.max(66, rf.W - 1.2);
      /* Crisp White Classical Base Plinth + Recessed Fluted-Louver Window Bays */
      LMK.put(matSkWhite,    ext([safeInset(ring, 0.15)], -0.15, 3.2), fid);
      LMK.put(matAstraGlass, ext([safeInset(ring, 1.35)], 3.2, H - 2.0), fid);
      /* White Classical Fluted Pilasters + Dentil Cornice Frieze (balai_kartini.jpg!) */
      addVerticalFins(rf, L - 0.8, W - 0.8, 3.0, H - 1.8, 15, 13, matSkWhite, fid, 1.15, 1.35);
      LMK.put(matSkWhite,    hollowParapet(ring, H - 2.0, H + 0.65, 0.0, 1.85), fid);
      LMK.put(matRimWarm,    hollowParapet(ring, H - 2.28, H - 2.0, 0.02, 0.55), fid); // subtle classical warm uplighting band
      LMK.put(matSkRoof,     ext([safeInset(ring, 1.80)], H - 1.4, H - 0.55), fid);
      /* Pointed Pyramid Glass/White Roof Lantern over Main Ballroom + Classical Front Triangular Pediment! */
      const gPyr = new THREE.ConeGeometry(Math.min(L, W) * 0.34, 6.8, 4);
      gPyr.rotateY(rf.ry + Math.PI * 0.25);
      gPyr.translate(rf.cx, H + 3.6, rf.cz);
      LMK.put(matSkWhite, gPyr.index ? gPyr.toNonIndexed() : gPyr, fid);
      // Central front triangular pediment & porte-cochère facing NE onto Jl. Gatot Subroto (-v)
      const shPed = new THREE.Shape();
      shPed.moveTo(-16.0, 0); shPed.lineTo(16.0, 0); shPed.lineTo(0, 5.4); shPed.closePath();
      const gPed = new THREE.ExtrudeGeometry(shPed, { depth: 3.4, bevelEnabled: false });
      gPed.translate(0, H - 0.4, -(W * 0.5 + 1.2));
      gPed.rotateY(rf.ry);
      gPed.translate(rf.cx, 0, rf.cz);
      LMK.put(matSkWhite, gPed.index ? gPed.toNonIndexed() : gPed, fid);
      LMK.put(matSkSilver, box(rf, 0, -(W * 0.5 + 4.4), 5.2, 24.0, 0.55, 8.8), fid);
      mountLogoOnFrame(ctx, rf, 0, -(W * 0.5 + 1.35), H - 1.2, 18.0, 3.2, Math.PI, signBalaiKartini, { mat: matSkDark, depth: 0.24, fid });
    });

    /* 3) SMESCO INDONESIA / SME TOWER (w484855155 — 56 m, 1:1 smesco_tower.jpg: V-Wing Butterfly Tower + UKM Gallery Podium!) */
    addDet('w484855155', ({ fid, ring }) => {
      const H = 56.0;
      const rf = rectFrameOf(ring, [1, 0]);
      /* Broad 3-Story White & Sapphire Exhibition Podium following exact 61-vertex OSM polygon */
      LMK.put(matSkWhite,    ext([safeInset(ring, 0.20)], -0.15, 4.0), fid);
      LMK.put(matGamaGlass,  ext([safeInset(ring, 1.0)],  4.0, 12.0), fid);
      LMK.put(matSkWhite,    hollowParapet(ring, 11.6, 13.8, 0.0, 1.70), fid);
      LMK.put(matSmescoBlue, hollowParapet(ring, 13.8, 14.7, 0.0, 1.65), fid);
      LMK.put(matSkRoof,     ext([safeInset(ring, 1.65)], 12.6, 13.5), fid);
      /* Gold-Trimmed Pitched Glass Pediment 'UKM GALLERY' Entrance Podium facing North toward Jl. Gatot Subroto */
      LMK.put(matMoriGlass, box(rf, -14.0, -(rf.hW * 0.62), 0.0, 32.0, 12.6, 14.0), fid);
      LMK.put(w1Champ,      box(rf, -14.0, -(rf.hW * 0.62), 12.4, 34.0, 0.85, 15.2), fid);
      mountLogoOnFrame(ctx, rf, -14.0, -(rf.hW * 0.62 + 7.7), 10.6, 22.0, 3.4, Math.PI, signUkmGallery, { mat: matSkDark, depth: 0.26, fid });
      /* Iconic V-Wing / Butterfly SME Tower (y=14..56 m) opening onto Jl. Gatot Subroto around Sapphire Glass Atrium! */
      const fCent = frame(rf.cx - 12.0, rf.cz + 6.0, rf.ry);
      LMK.put(matGamaGlass, box(fCent, 0, 0, 14.0, 26.0, H - 15.5, 22.0), fid); // recessed sapphire central atrium
      for (const sd of [-1, 1]) {
        // Sweeping angled V-wings with crisp white horizontal tiled facade + sapphire-blue vertical corner fins!
        const [wx, wz] = fCent.P(sd * 19.5, -2.5);
        const fWing = frame(wx, wz, rf.ry + sd * 0.34);
        LMK.put(matSkWhite,    box(fWing, 0, 0, 14.0, 22.0, H - 14.0, 14.5), fid);
        LMK.put(matGamaGlass,  box(fWing, 0, 0, 17.5, 20.6, H - 21.0, 15.0), fid);
        for (let y = 20.5; y <= H - 4.5; y += 3.8) {
          LMK.put(matSkWhite, box(fWing, 0, 0, y, 22.4, 1.35, 15.2), fid);
        }
        LMK.put(matSmescoBlue, box(fWing, sd * 10.8, -7.2, 14.0, 1.4, H - 12.0, 1.6), fid);
      }
      /* Overhanging Horizontal-Slat White SME TOWER Crown Frame (smesco_tower.jpg top!) */
      LMK.put(matSkWhite,    box(fCent, 0, -4.5, H - 3.6, 62.0, 3.8, 22.0), fid);
      LMK.put(matSmescoBlue, box(fCent, 0, -4.5, H + 0.1, 63.0, 0.9, 23.0), fid);
      mountLogoOnFrame(ctx, fCent, 0, -15.7, H - 1.8, 24.0, 4.4, Math.PI, signSmesco, { mat: matSkDark, depth: 0.30, fid });
    });

    /* 4) KANTOR PUSAT BPJS KETENAGAKERJAAN (w122152070 — 52.5 m, halte_semanggi.jpg background!) */
    addDet('w122152070', ({ fid, ring }) => {
      const H = 52.5;
      const rf = rectFrameOf(ring, [1, 1]);
      const L = Math.max(30, rf.L - 0.8), W = Math.max(30, rf.W - 0.8);
      /* Light-Grey / White Horizontal Striped Ministry-Corporate Shaft split by Recessed Dark Central Glass Spine */
      LMK.put(matSkDark,     ext([safeInset(ring, 0.15)], -0.15, 6.2), fid);
      LMK.put(matSlateGlass, box(rf, 0, 0, 6.2, L - 1.2, H - 10.2, W - 1.2), fid);
      for (let y = 7.4; y <= H - 4.5; y += 3.8) {
        LMK.put(matSkSilver, box(rf, 0, 0, y, L, 1.45, W), fid);
      }
      // Deep recessed dark vertical center glass shaft splitting the facade (visible right behind Halte Semanggi!)
      LMK.put(matAstraGlass, box(rf, 0, 0, 6.2, 7.2, H - 8.0, W + 0.55), fid);
      LMK.put(matSkWhite,    box(rf, 0, 0, H - 4.0, L + 0.5, 4.2, W + 0.5), fid);
      /* Stepped Curved Silver-White Sail Crown (y=52.5..56.5 m) */
      LMK.put(matSkSilver,   box(rf, 0, 0, H + 0.2, L * 0.72, 2.2, W * 0.58), fid);
      LMK.put(matSkWhite,    box(rf, 0, 0, H + 2.4, L * 0.44, 2.0, W * 0.40), fid);
      mountLogoOnFrame(ctx, rf, 0, -(W * 0.5 + 0.38), H - 1.9, 22.0, 3.6, Math.PI, signBpjsTk, { mat: matSkDark, depth: 0.22, fid });
    });
  }
  /* Mega Kuningan towers and ring verges ride this task so the south_semanggi_scbd region streams them. */
  initMegaKuningan(ctx);
}
