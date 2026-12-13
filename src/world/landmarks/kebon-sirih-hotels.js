import { buildArtotel, buildDafam, buildHongKongCafe, buildSundaBank } from './jalan-sunda.js';
import * as THREE from 'three';
import { mkOfficialLogoMat, mountLogoOnEdge, mountLogoOnFrame, mountLogoFlushOnRing, pickEdgeFacing } from './official-logos.js';
import { midriseKit } from './midrise-kit.js';
import { put3DTextOnRing, mk3DChannelMat } from './text-3d.js';

/**
 * Curated metadata & real-world heights for Wave 4: Kebon Sirih Media Hub,
 * Nasdem Tower, and Jakarta Pusat's Signature Hotel Network.
 */
export const KEBON_SIRIH_HOTELS_CURATION = {
  w155108685:  { n: 'MNC Tower (Menara Kebon Sirih)', h: 62, st: 3, t: 'office', own: true, note: 'MNC Tower (Jl. Kebon Sirih No. 17–19): fasad granit abu-hangat grid vertikal, mahkota kaca biru panoramik, & logo resmi 3D MNC + belah ketupat 4 warna.' },
  w485252668:  { n: 'Park Hyatt Jakarta · MNC Media Tower', h: 155, st: 3, t: 'hotel', own: true, note: 'Park Hyatt Jakarta / MNC Park Tower (37 lantai, 155 m, MNC Center Kebon Sirih): menara kaca perak-biru gelap kontemporer, sky-terrace hijau lantai 22, & logo resmi Park Hyatt & MNC.' },
  w483595332:  { n: 'MNC Bank Tower · Kebon Sirih', h: 77, st: 3, t: 'office', own: true, note: 'MNC Bank Tower (MNC Center Jl. Kebon Sirih): menara perkantoran kaca biru-perak terpadu dengan logo resmi MNC.' },
  w485254681:  { n: 'MNC News Center · Kebon Sirih', h: 53, st: 3, t: 'office', own: true, note: 'MNC News Center (iNews / RCTI / MNCTV broadcast hub, Jl. Kebon Sirih): gedung berita & studio siaran beratap antena satelit.' },
  w1341579921: { n: 'NasDem Tower · Gondangdia', h: 92, st: 3, t: 'office', own: true, note: 'NasDem Tower (23 lantai, 92 m, Jl. R.P. Soeroso, Gondangdia): podium ACP putih, badan kaca perak-hitam ramping, mahkota helipad melayang bergaris LED biru, & logo resmi NasDem.' },
  w127341869:  { n: 'Menara Multimedia · Telkom Kebon Sirih', h: 74, st: 3, t: 'office', own: true, note: 'Menara Multimedia Telkom Indonesia (Jl. Kebon Sirih No. 10–12): menara telekomunikasi putih berpita jendela horizontal dengan kanopi biru MENARA MULTIMEDIA.' },
  w317753794: { n: 'ARTOTEL Thamrin Jakarta', h: 32, st: 3, t: 'hotel', own: true, note: 'Jl. Sunda No. 3. Hotel karya Aboday, mural Darbotz, lobi kaca dan BART di lantai tujuh. Ornamen dan denah teras merupakan interpretasi.' },
  w122152170: { n: 'Hotel Dafam Enkadeli Thamrin', h: 24.5, st: 3, t: 'hotel', own: true, note: 'Pintu lengkung dan tiga susun balkon berkanopi merah menghadap Jalan Sunda. Tinggi mengikuti estimasi OSM.' },
  w383945591: { n: 'Hong Kong Cafe', h: 7, st: 3, t: 'restaurant', own: true, note: 'Jl. Sunda No. 5. Papan HC bundar di depan pelataran. Bentuk gerai dan atap perkiraan.' },
  w397395408: { n: 'Bank Mandiri Jakarta Jalan Sunda', h: 7, st: 3, t: 'bank', own: true, note: 'Jl. Sunda No. 1. Jejak dan fungsi sesuai peta. Fasad serta tata parkir interpretasi.' },
  w497105904:  { n: 'Millennium Hotel Sirih Jakarta', h: 58, st: 3, t: 'hotel', own: true, note: 'Millennium Hotel Sirih Jakarta (15 lantai, 58 m, Jl. H. Fachrudin No. 3): fasad granit krem-gading bertingkat klasik 1994, porte-cochère luas, kolam podium tropis, & logo resmi Millennium.' },
  /* Ascott Jakarta (w121706082) owned canonically by thamrin-cfd-showcase.js */
  w668630194:  { n: 'ibis Styles Jakarta Tanah Abang', h: 63, st: 3, t: 'hotel', own: true, note: 'ibis Styles Jakarta Tanah Abang (Jl. H. Fachrudin): fasad blok geometris modern beraksen warna hijau-kuning-koral terinspirasi pasar tekstil & logo resmi ibis Styles.' },
  w668630195:  { n: 'Midpoint Place Tanah Abang', h: 84, st: 3, t: 'office', own: true, note: 'Midpoint Place (Jl. H. Fachrudin No. 26): menara perkantoran & gaya hidup kaca perak-biru berdampingan dengan ibis Styles Tanah Abang.' },
  /* Aston Kartika Grogol (w156926457) dikelola tunggal di osm-buildings.js + grogol-trisakti-untar.js (nol duplikasi/overlap logo!) */
  w1533737142: { n: 'Fairfield by Marriott Jakarta Soekarno-Hatta / Slipi', h: 77, st: 3, t: 'hotel', own: true, note: 'Fairfield Inn Slipi (Jl. Letjen S. Parman): menara hotel modern kaca-pasir hangat bermahkota biru navy & logo resmi Fairfield by Marriott.' },
  w155112976:  { n: 'Morrissey Hotel Residences Menteng', h: 28, st: 3, t: 'hotel', own: true, note: 'Morrissey Hotel Menteng (Jl. K.H. Wahid Hasyim No. 70): hotel butik loft industrial bata merah ekspos, rangka baja hitam, & balkon Juliet.' },
  w120827522:  { n: 'All Seasons Jakarta Thamrin', h: 48, st: 3, t: 'hotel', own: true, note: 'All Seasons Thamrin (Jl. Talang Betutu, Dukuh Atas): fasad putih-modern beraksen hijau limau khas Accor, mahkota LED hijau & atap bar Skyloft.' },
  /* Holiday Inn Express Wahid Hasyim (w380531360) owned canonically by thamrin-corridor.js */
  w495324437:  { n: 'Hotel Ashley Wahid Hasyim', h: 32, st: 3, t: 'hotel', own: true, note: 'Hotel Ashley Wahid Hasyim: hotel butik modern arang-sampanye berkanopi hangat di koridor kuliner Sabang/Wahid Hasyim.' },
  w495324458:  { n: 'The Akmani Hotel Jakarta', h: 35, st: 3, t: 'hotel', own: true, note: 'The Akmani Hotel (Jl. K.H. Wahid Hasyim No. 91): hotel butik modern travertine-kayu jati hangat.' },
  w485254696:  { n: 'Paragon Wahid Hasyim / Hotel Paragon', h: 39, st: 3, t: 'hotel', own: true, note: 'Hotel Paragon Kebon Sirih / Menteng: menara hotel krem-zamrud bertingkat di koridor Menteng.' },
  w500574525:  { n: 'Amaris Hotel Slipi Jakarta', h: 42, st: 3, t: 'hotel', own: true, note: 'Amaris Hotel Slipi (Jl. Letjen S. Parman): fasad putih modern beraksen garis vertikal hijau-jingga cerah khas Santika Indonesia.' },
};

/**
 * Wave 4: Photo-Verified MNC Center Kebon Sirih, Nasdem Tower, Artotel Darbotz Mural,
 * Millennium Hotel Sirih Redesign, and Jakarta Pusat Boutique & Business Hotel Network.
 */
export function initKebonSirihHotels(ctx) {
  const { frame, hollowParapet } = ctx.LK;
  const {
    FT, LMK,
    addDet, archGlassPBR, archSolidPBR, box, cyl, edges, ext,
    goldM, hoverable, matAndesite, matDarkCharc, matLeafD, matLeafL,
    matWhiteClean, obbOf, patch, renderer, rep, spireM, stoneLM,
    w1Bronze, w1Champ, w1Green, w1PO, w1Pool, woodLM,
  } = ctx;

  /* ---- Bespoke Photo-Verified PBR Materials ---- */
  const matMncGran   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa7a5a0, roughness: 0.52, metalness: 0.08 }), 'ksMncGrn', { scale: 0.36, wetK: 0.22 });
  const matPureWhite = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4f3ee, roughness: 0.40, metalness: 0.08 }), 'ksPureW',  { scale: 0.32, wetK: 0.16 });
  const matIvory     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.46, metalness: 0.06 }), 'ksIvory',  { scale: 0.36, wetK: 0.20 });
  const matChamp     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd5c4a1, roughness: 0.36, metalness: 0.32 }), 'ksChamp',  { scale: 0.36, wetK: 0.16 });
  const matAluSilv   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc5cdd6, roughness: 0.28, metalness: 0.64 }), 'ksAluSil', { scale: 0.36, wetK: 0.14 });
  const matDarkSte   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.38, metalness: 0.48 }), 'ksDkStl',  { scale: 0.40, wetK: 0.18 });
  const matNavy      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x162d54, roughness: 0.36, metalness: 0.22 }), 'ksNavy',   { scale: 0.38, wetK: 0.18 });
  const matTelRed    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc81e24, roughness: 0.38, metalness: 0.14 }), 'ksTelRed', { scale: 0.42, wetK: 0.18 });
  const matLimeAcc   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7cb82f, roughness: 0.42, metalness: 0.08 }), 'ksLime',   { scale: 0.44, wetK: 0.18 });
  const matCoralAcc  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe45a3c, roughness: 0.44, metalness: 0.08 }), 'ksCoral',  { scale: 0.44, wetK: 0.18 });
  const matSunYel    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf2bf24, roughness: 0.42, metalness: 0.08 }), 'ksSunYel', { scale: 0.44, wetK: 0.18 });
  const matIhgBlue   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0b4c8c, roughness: 0.38, metalness: 0.16 }), 'ksIhgBlu', { scale: 0.42, wetK: 0.18 });
  const matBrickRed  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8e3f2d, roughness: 0.78, metalness: 0.02 }), 'ksBrick',  { scale: 0.56, wetK: 0.28 });

  const matMncBlueG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x155d8f, roughness: 0.05, metalness: 0.20, ...w1PO }), 'ksMncG',  { floorH: 3.7, bayW: 2.0, envBoost: 2.00, nightLit: 1.18 });
  const matHyattDkG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1a2c3e, roughness: 0.05, metalness: 0.22, ...w1PO }), 'ksPhG',   { floorH: 3.8, bayW: 2.1, envBoost: 1.98, nightLit: 1.55, warmTint: true });
  const matNasdemG   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x202c3a, roughness: 0.05, metalness: 0.26, ...w1PO }), 'ksNasG',  { floorH: 3.9, bayW: 2.0, envBoost: 2.05, nightLit: 1.15 });
  const matHotWarmG  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2b3640, roughness: 0.07, metalness: 0.14, ...w1PO }), 'ksHotG',  { floorH: 3.3, bayW: 2.0, envBoost: 1.65, nightLit: 1.78, warmTint: true });

  const matBlueLed = patch(new THREE.MeshStandardMaterial({ color: 0x4ca8ff, roughness: 0.18, emissive: 0x1e84ff, emissiveIntensity: 0.14 }), 'ksBlueLed', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.24, 0.72, 1.55) * (0.14 + 1.55 * uNight);');
  });
  const matWarmLed = patch(new THREE.MeshStandardMaterial({ color: 0xffe8b2, roughness: 0.20, emissive: 0xffc660, emissiveIntensity: 0.08 }), 'ksWarmLed', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.25, 0.92, 0.42) * (0.04 + 1.35 * uNight);');
  });
  const matLimeLed = patch(new THREE.MeshStandardMaterial({ color: 0xa4ec46, roughness: 0.20, emissive: 0x74d41c, emissiveIntensity: 0.10 }), 'ksLimeLed', sh => {
    hoverable(sh);
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.58, 1.32, 0.24) * (0.06 + 1.40 * uNight);');
  });

  const addRimLed = (mat, ring, y0, h, fid, thick = 0.40) => {
    for (const e of edges(ring, 3)) {
      LMK.put(mat, box(e.fr, e.l * 0.5, 0, y0, e.l + 0.12, h, thick), fid);
    }
  };
  const addBoxRimLed = (mat, fr, du, dv, y0, lw, h, ld, fid, thick = 0.40) => {
    for (const sv of [-ld * 0.5, ld * 0.5]) LMK.put(mat, box(fr, du, dv + sv, y0, lw + 0.12, h, thick), fid);
    for (const su of [-lw * 0.5, lw * 0.5]) LMK.put(mat, box(fr, du + su, dv, y0, thick, h, ld + 0.12), fid);
  };

  /* Bespoke 360-degree Darbotz Street-Art Mural PBR Material for Artotel Thamrin ("Monster Goes Out at Night")! */
  const matArtotelMural = (() => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
    const c = cv.getContext('2d');
    c.fillStyle = '#f2f0ec'; c.fillRect(0, 0, 512, 512);
    // Bold high-contrast black ink graffiti monster silhouettes & geometric street-art curves
    c.fillStyle = '#14151a';
    for (let i = 0; i < 18; i++) {
      const x = ((i * 97) % 480) + 16, y = ((i * 131) % 480) + 16;
      const r = 28 + (i % 5) * 18;
      c.beginPath();
      c.moveTo(x - r, y);
      c.bezierCurveTo(x - r * 0.5, y - r * 1.2, x + r * 0.8, y - r * 0.9, x + r, y + r * 0.2);
      c.bezierCurveTo(x + r * 0.6, y + r * 1.1, x - r * 0.7, y + r * 0.8, x - r, y);
      c.fill();
    }
    // Signature Darbotz violet-purple & jagged white monster teeth/eyes motifs
    c.strokeStyle = '#6c2cb8'; c.lineWidth = 10;
    for (let k = 0; k < 12; k++) {
      c.beginPath();
      c.moveTo((k * 53) % 512, 0);
      c.quadraticCurveTo(((k * 89) % 512), 256, ((k * 147) % 512), 512);
      c.stroke();
    }
    c.fillStyle = '#ffffff';
    for (let k = 0; k < 14; k++) {
      const x = ((k * 113 + 30) % 450) + 30, y = ((k * 79 + 40) % 450) + 30;
      c.beginPath(); c.arc(x, y, 10 + (k % 3) * 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#14151a'; c.beginPath(); c.arc(x + 2, y, 4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#ffffff';
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1);
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return patch(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.04 }), 'artotelDarbotz', hoverable);
  })();

  /* ============================================================================
     1) MNC CENTER KEBON SIRIH:
        - MNC Tower (w155108685, 62 m — 1:1 FOTO 2024 mnc_real_1.png!):
          Warm grey granite structural grid, recessed vertical blue-glass slots, stepped upper panoramic
          blue-glass executive crown with diagonal corner struts, topped by REAL OFFICIAL 3D `MNC` +
          4-COLOR ROTATED DIAMOND LOGO (`mnc.png`, invertNavyToWhite!) on BOTH upper crown faces!
        - Park Hyatt Jakarta / MNC Media Tower (w485252668, 155 m): sleek dark silver-blue curtain-wall tower
          with green Level-22 sky-terrace setback + REAL OFFICIAL `park-hyatt.png` & `mnc.png` logos!
        - MNC Bank Tower (w483595332, 77 m) & MNC News Center (w485254681, 53 m)!
     ============================================================================ */
  addDet('w155108685', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H_SHAFT = 50.0, H_CROWN = 57.5, H = 62.5;
    LMK.put(matAndesite, ext([scaleR(ring, 1.006)], 0, 2.2), fid);
    /* Warm-grey granite grid cladding framing deep recessed vertical blue glass bays (1:1 mnc_real_1.png!) */
    LMK.put(matMncBlueG, ext([scaleR(ring, 0.972)], 2.2, H_SHAFT), fid);
    for (let y = 2.2; y <= H_SHAFT; y += 3.6) {
      LMK.put(matMncGran, ext([scaleR(ring, 1.002)], y, y + 1.05), fid);
    }
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.6; s < e.l - 1.2; s += 3.1) {
        LMK.put(matMncGran, box(e.fr, s, -0.34 * outS, 2.2, 0.85, H_SHAFT - 2.2, 0.68), fid);
      }
    }
    /* Iconic inset upper panoramic blue-glass executive crown (50 -> 57.5 m) + cream attic collar (mnc_real_1.png!) */
    LMK.put(matMncGran,  ext([scaleR(ring, 1.015)], H_SHAFT - 0.8, H_SHAFT + 0.6), fid);
    LMK.put(matMncBlueG, ext([scaleR(ring, 0.91)], H_SHAFT + 0.6, H_CROWN), fid);
    LMK.put(matIvory,    ext([scaleR(ring, 0.94)], H_CROWN, H_CROWN + 1.6), fid);
    LMK.put(matIvory,    ext([scaleR(ring, 0.78)], H_CROWN + 1.6, H), fid);
    /* REAL OFFICIAL `MNC` + 4-COLOR ROTATED DIAMOND LOGO bolted flush onto the ACTUAL 0.78 ivory crown wall + stanchions! */
    const sMncCrown = mkOfficialLogoMat(ctx, 'mnc', {
      mode: 'cutout', invertDarkToWhite: true, invertNavyToWhite: true, double: true,
      wPx: 1024, hPx: 460, glowCol: 'vec3(1.0, 0.98, 0.96)', nightGain: 2.35, dayGlow: 0.16,
    });
    const rMncTop = scaleR(ring, 0.78);
    const placedMnc = [];
    for (const [dx, dz] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
      const eFace = pickEdgeFacing(edges, rMncTop, cx, cz, dx, dz, 6);
      if (!eFace || placedMnc.some(p => Math.hypot(p.mx - eFace.mx, p.mz - eFace.mz) < 2)) continue;
      placedMnc.push(eFace);
      mountLogoOnEdge(ctx, eFace, cx, cz, H_CROWN + 4.4, Math.min(18, eFace.l * 0.76), 6.8, sMncCrown, 0.22, {
        label: 'MNC_Tower_Crown', rooftop: { roofY: H_CROWN + 1.5, postMat: matDarkSte, fid },
      });
    }
    if (fid >= 0) Object.assign(FT[fid], { top: H + 5, hTxt: '62 m (MNC Tower Kebon Sirih)', hSrc: 'MNC Tower Kebon Sirih: granit abu-hangat grid vertikal, mahkota kaca biru, & logo resmi MNC 4 warna.' });
  });

  /* Park Hyatt Jakarta · MNC Media Tower (w485252668, 155 m — flagship luxury hotel & media skyscraper in Kebon Sirih!) */
  addDet('w485252668', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const POD = 18, SKY = 84, H = 155;
    LMK.put(matDarkSte,  ext([scaleR(ring, 1.005)], 0, POD), fid);
    LMK.put(matHyattDkG, ext([scaleR(ring, 0.992)], 3.0, SKY), fid);
    for (let y = POD; y < SKY; y += 3.9) LMK.put(matAluSilv, ext([scaleR(ring, 1.002)], y, y + 0.36), fid);
    /* Signature Level-22 Green Sky-Terrace setback separating MNC Media offices from Park Hyatt Jakarta hotel suites! */
    LMK.put(matAluSilv,  ext([scaleR(ring, 1.012)], SKY - 1.2, SKY + 0.6), fid);
    LMK.put(matLeafL,    ext([scaleR(ring, 0.975)], SKY + 0.5, SKY + 1.8), fid);
    LMK.put(matHyattDkG, ext([scaleR(ring, 0.86)], SKY, H - 5.5), fid);
    for (let y = SKY + 4; y < H - 5; y += 3.8) LMK.put(matChamp, ext([scaleR(ring, 0.872)], y, y + 0.42), fid);
    /* Warm champagne rooftop crown + glowing halo + REAL OFFICIAL Park Hyatt & MNC branding! */
    LMK.put(matDarkSte,  ext([scaleR(ring, 0.88)], H - 5.5, H), fid);
    addRimLed(matWarmLed, scaleR(ring, 0.885), H + 0.05, 0.36, fid);
    const sPh = mkOfficialLogoMat(ctx, 'park-hyatt', {
      mode: 'cutout', forceMonoColor: '#f5e2b4',
      wPx: 1024, hPx: 300, glowCol: 'vec3(1.18, 0.98, 0.62)', nightGain: 2.30, dayGlow: 0.14,
    });
    const sMncSide = mkOfficialLogoMat(ctx, 'mnc', {
      mode: 'cutout', invertDarkToWhite: true, invertNavyToWhite: true,
      wPx: 1024, hPx: 460, glowCol: 'vec3(1.0, 0.98, 0.96)', nightGain: 2.20, dayGlow: 0.14,
    });
    /* Mounted strictly flush onto the ACTUAL 0.88 upper crown ring (`sPh`) & 0.992 lower glass ring (`sMncSide`)! */
    const rPhTop = scaleR(ring, 0.88);
    const placedPh = [];
    for (const [dx, dz] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
      const eFace = pickEdgeFacing(edges, rPhTop, cx, cz, dx, dz, 10);
      if (!eFace || placedPh.some(p => Math.hypot(p.mx - eFace.mx, p.mz - eFace.mz) < 2)) continue;
      placedPh.push(eFace);
      mountLogoOnEdge(ctx, eFace, cx, cz, H - 2.8, Math.min(22, eFace.l * 0.72), 4.8, sPh, 0.22, { label: 'Park_Hyatt_Crown' });
    }
    const rPhMid = scaleR(ring, 0.992);
    const mW = mountLogoFlushOnRing(ctx, rPhMid, cx, cz, -1, 0, SKY - 5.0, 18, 6.8, sMncSide, { minL: 12, off: 0.26, label: 'Park_Hyatt_MNC_W' });
    const mS = mountLogoFlushOnRing(ctx, rPhMid, cx, cz, 0, 1, SKY - 5.0, 18, 6.8, sMncSide, { minL: 12, off: 0.26, label: 'Park_Hyatt_MNC_S' });
    if (mW && mS && Math.hypot(mW.edge.mx - mS.edge.mx, mW.edge.mz - mS.edge.mz) < 2) ctx.scene.remove(mS.mesh);
    if (fid >= 0) Object.assign(FT[fid], { top: H + 6, hTxt: '155 m (37 lantai — Park Hyatt Jakarta)', hSrc: 'Park Hyatt Jakarta & MNC Media Tower: menara kaca gelap berkilau, sky-terrace hijau Lt. 22, & logo resmi Park Hyatt.' });
  });

  /* MNC Bank Tower (w483595332, 77 m) & MNC News Center (w485254681, 53 m) */
  addDet('w483595332', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 77;
    LMK.put(matAndesite, ext([scaleR(ring, 1.005)], 0, 2.2), fid);
    LMK.put(matMncBlueG, ext([scaleR(ring, 0.992)], 2.2, H - 4), fid);
    for (let y = 6; y < H - 4; y += 3.8) LMK.put(matAluSilv, ext([scaleR(ring, 1.002)], y, y + 0.45), fid);
    LMK.put(matNavy, ext([scaleR(ring, 1.008)], H - 4.2, H + 0.4), fid);
    const sMncB = mkOfficialLogoMat(ctx, 'mnc', {
      mode: 'cutout', invertDarkToWhite: true, invertNavyToWhite: true,
      wPx: 1024, hPx: 460, glowCol: 'vec3(1.0, 0.98, 0.96)', nightGain: 2.15,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.008), cx, cz, 0, -1, H - 2.0, 17, 5.4, sMncB, {
      minL: 12, off: 0.20, label: 'MNC_Bank_N',
    });
  });
  addDet('w485254681', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 53;
    LMK.put(matAndesite, ext([scaleR(ring, 1.005)], 0, 2.2), fid);
    LMK.put(matMncBlueG, ext([scaleR(ring, 0.980)], 2.2, H - 2.4), fid);
    for (let y = 2.2; y < H - 2.4; y += 3.8) LMK.put(matAluSilv, ext([scaleR(ring, 1.002)], y, y + 1.8), fid);
    LMK.put(matAluSilv,  ext([scaleR(ring, 1.006)], H - 2.4, H), fid);
    /* Broadcast satellite uplink dishes & steel mast on MNC News Center roof */
    LMK.put(spireM, cyl(cx, cz, H, 16.0, 0.42, 0.12, 6), fid);
    for (const [dx, dz] of [[-7, -5], [7, 5]]) {
      LMK.put(matPureWhite, new THREE.SphereGeometry(2.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45).rotateX(Math.PI * 0.82).translate(cx + dx, H + 2.2, cz + dz), fid);
    }
  });

  /* ============================================================================
     2) NASDEM TOWER GONDANGDIA (w1341579921, 92 m) & MENARA MULTIMEDIA TELKOM (w127341869, 74 m)
     ============================================================================ */
  addDet('w1341579921', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const POD = 14, H = 92;
    /* Crisp white ceramic-frit & ACP podium (arkdesign-architects.com spec!) */
    LMK.put(matPureWhite, ext([scaleR(ring, 1.008)], 0, POD), fid);
    LMK.put(matNasdemG,   ext([scaleR(ring, 0.995)], 3.0, POD - 2.0), fid);
    /* Sleek silver-black reflective glass 23-story vertical tower */
    LMK.put(matNasdemG, ext([scaleR(ring, 0.94)], POD, H - 3.5), fid);
    for (let y = POD + 4; y < H - 4; y += 3.9) LMK.put(matAluSilv, ext([scaleR(ring, 0.952)], y, y + 0.30), fid);
    /* ICONIC FLOATING HELIPAD CROWN ILLUMINATED BY ROYAL-BLUE LINEAR LED AT NIGHT! */
    LMK.put(matDarkSte, ext([scaleR(ring, 0.84)], H - 3.5, H - 1.2), fid);
    LMK.put(matAluSilv, ext([scaleR(ring, 1.02)], H - 1.2, H + 0.4), fid);
    addRimLed(matBlueLed, scaleR(ring, 1.026), H - 1.25, 0.36, fid);
    addRimLed(matBlueLed, scaleR(ring, 1.026), H + 0.25, 0.36, fid);
    const sNas = mkOfficialLogoMat(ctx, 'nasdem', {
      mode: 'cutout', wPx: 512, hPx: 512,
      glowCol: 'vec3(0.42, 0.82, 1.45)', nightGain: 2.25, dayGlow: 0.14,
    });
    /* Mounted strictly flush on ACTUAL 0.94 upper glass tower ring — ZERO floating! */
    mountLogoFlushOnRing(ctx, scaleR(ring, 0.94), cx, cz, -1, 0, H - 9.5, 9.0, 9.0, sNas, {
      minL: 10, off: 0.24, label: 'NasDem_Tower',
    });
    if (fid >= 0) Object.assign(FT[fid], { top: H + 4, hTxt: '92 m (23 lantai)', hSrc: 'NasDem Tower Gondangdia: podium putih ACP, badan kaca perak-hitam, mahkota helipad LED biru, & logo resmi NasDem.' });
  });

  /* ============================================================================
     3) ARTOTEL THAMRIN (w317753794, 32 m — ABODAY + 360° DARBOTZ STREET-ART MURAL FACADE!)
     ============================================================================ */
  const sunda = {
    white: matPureWhite, stone: matMncGran, ivory: matIvory, dark: matDarkSte, metal: matAluSilv,
    glass: matHotWarmG, wood: woodLM, red: matTelRed, blue: matIhgBlue, gold: matSunYel,
    soil: matDarkCharc, paving: matAndesite, mural: matArtotelMural,
    neon: mk3DChannelMat(patch, rep, 'artotel', 0xec408b, 'vec3(1.25, 0.20, 0.61)'),
  };
  addDet('w317753794', b => buildArtotel(ctx,b,sunda));
  addDet('w122152170', b => buildDafam(ctx,b,sunda));
  addDet('w383945591', b => buildHongKongCafe(ctx,b,sunda));
  addDet('w397395408', b => buildSundaBank(ctx,b,sunda));

  /* ============================================================================
     4) MILLENNIUM HOTEL SIRIH JAKARTA (w497105904, 58 m — FULL ARCHITECTURAL REDESIGN!)
        - Grounded full-perimeter granite+glass podium (-0.15m embed, zero floating gap!)
        - Stepped warm-ivory granite 1994 hotel tower + hollow crown parapet + louvered MEP penthouse & cooling yard
        - Landscaped podium tropical pool terrace with timber deck, cabanas & palms + REAL OFFICIAL `millennium.png` LOGO!
     ============================================================================ */
  addDet('w497105904', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const POD = 11.5, H = 58.0;
    const uS = o.u1 - o.u0, vS = o.v1 - o.v0, uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matAndesite, ext([scaleR(ring, 1.008)], -0.15, 1.8), fid);
    LMK.put(matHotWarmG, ext([scaleR(ring, 0.980)], 1.6, POD - 0.6), fid);
    LMK.put(matIvory,    ext([scaleR(ring, 1.002)], 1.6, 3.2), fid);
    LMK.put(matIvory,    ext([scaleR(ring, 1.002)], 6.4, 8.0), fid);
    LMK.put(matPureWhite,ext([scaleR(ring, 1.012)], POD - 0.8, POD + 0.55), fid);
    LMK.put(matDarkSte,  ext([scaleR(ring, 0.985)], POD + 0.35, POD + 0.58), fid);
    /* Grounded perimeter podium columns so the lower arcade reads structurally solid from every camera angle */
    for (const e of edges(ring, 12)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.5; s += 5.4) {
        LMK.put(matIvory, box(e.fr, s, -0.22 * outS, -0.15, 0.72, POD + 0.3, 0.72), fid);
      }
    }
    /* Recessed stepped 15-story warm-ivory granite & bronze-glass hotel tower */
    const twU = uS * 0.78, twV = vS * 0.66, twVOff = vM - vS * 0.08;
    LMK.put(matHotWarmG, box(o, uM, twVOff, POD, twU - 0.5, H - POD - 3.0, twV - 0.5), fid);
    for (let y = POD; y < H - 3.0; y += 3.2) {
      LMK.put(matIvory, box(o, uM, twVOff, y, twU + 0.45, 1.05, twV + 0.45), fid);
    }
    for (const su of [-0.48, -0.24, 0, 0.24, 0.48]) {
      for (const sv of [-0.5, 0.5]) LMK.put(matIvory, box(o, uM + su * twU, twVOff + sv * twV, POD, 1.15, H - POD - 0.5, 0.85), fid);
    }
    /* Hollow stepped crown parapet + recessed dark roof deck + louvered MEP penthouse + cooling towers (replaces blank flat slab!) */
    LMK.put(matDarkSte, box(o, uM, twVOff, H - 3.2, twU - 0.3, 3.0, twV - 0.3), fid);
    for (const sv of [-0.5, 0.5]) LMK.put(matIvory, box(o, uM, twVOff + sv * (twV + 0.35), H - 3.4, twU + 1.1, 4.4, 0.72), fid);
    for (const su of [-0.5, 0.5]) LMK.put(matIvory, box(o, uM + su * (twU + 0.35), twVOff, H - 3.4, 0.72, 4.4, twV + 1.1), fid);
    addBoxRimLed(matWarmLed, o, uM, twVOff, H + 1.05, twU + 0.7, 0.28, twV + 0.7, fid);
    LMK.put(matIvory,    box(o, uM - twU * 0.14, twVOff, H - 0.2, twU * 0.44, 3.6, twV * 0.42), fid);
    LMK.put(matDarkSte,  box(o, uM - twU * 0.14, twVOff, H + 0.8, twU * 0.45, 1.4, twV * 0.32), fid);
    LMK.put(matChamp,    box(o, uM - twU * 0.14, twVOff, H + 3.4, twU * 0.48, 0.32, twV * 0.46), fid);
    for (let ku = 0; ku < 4; ku++) {
      const cu = uM + twU * 0.16 + ku * 3.4;
      if (cu < uM + twU * 0.42) {
        LMK.put(matAluSilv, box(o, cu, twVOff - 3.2, H - 0.2, 2.4, 2.0, 2.2), fid);
        LMK.put(matDarkSte, box(o, cu, twVOff - 3.2, H + 1.8, 1.8, 0.22, 1.8), fid);
      }
    }
    LMK.put(spireM, cyl(...o.P(uM - twU * 0.28, twVOff - twV * 0.14), H + 3.5, 7.5, 0.16, 0.08, 6), fid);
    /* Landscaped podium tropical pool terrace with timber deck, framed pool, twin cabanas & lush planters */
    LMK.put(woodLM,      box(o, uM, vM + vS * 0.34, POD + 0.5, uS * 0.56, 0.32, vS * 0.26), fid);
    LMK.put(matPureWhite,box(o, uM, vM + vS * 0.34, POD + 0.65, uS * 0.38, 0.24, vS * 0.18), fid);
    LMK.put(w1Pool,      box(o, uM, vM + vS * 0.34, POD + 0.78, uS * 0.34, 0.22, vS * 0.15), fid);
    for (const sd of [-1, 1]) {
      LMK.put(matIvory, box(o, uM + sd * uS * 0.24, vM + vS * 0.34, POD + 0.65, 3.8, 0.55, vS * 0.20), fid);
      LMK.put(matLeafD, box(o, uM + sd * uS * 0.24, vM + vS * 0.34, POD + 1.15, 3.2, 0.65, vS * 0.17), fid);
    }
    /* Grand Porte-Cochère embedded -1.0m INTO podium + grounded columns + anchored MILLENNIUM logo! */
    const eW = pickEdgeFacing(edges, ring, cx, cz, -1, 0, 14);
    if (eW) {
      const fW = frame(eW.mx + eW.ox * 2.8, eW.mz + eW.oz * 2.8, Math.atan2(-eW.ox, eW.oz));
      LMK.put(matIvory,   box(fW, 0, 0, 5.2, 20.0, 0.78, 7.6), fid);
      LMK.put(matWarmLed, box(fW, 0, 0, 4.98, 18.5, 0.16, 6.6), fid);
      for (const du of [-7.5, 0, 7.5]) LMK.put(matIvory, cyl(...fW.P(du, 3.0), -0.2, 5.45, 0.40, 0.34, 8), fid);
      const sMil = mkOfficialLogoMat(ctx, 'millennium', {
        mode: 'fascia', bg: '#f6f4ee', accent: '#9e7a34',
        wPx: 1024, hPx: 340, glowCol: 'vec3(1.12, 0.98, 0.74)', nightGain: 1.95,
      });
      mountLogoOnEdge(ctx, eW, cx, cz, 7.45, 13.0, 3.1, sMil, 6.45, {
        mat: matChamp, backOff: 5.85, fid, label: 'Millennium_Canopy',
        rooftop: { roofY: 5.95, postMat: matChamp, fid },
      });
      mountLogoOnFrame(ctx, o, uM - twU * 0.5 - 0.72, twVOff, H - 1.2, Math.min(18, twV * 0.68), 4.4, -Math.PI * 0.5, sMil, { mat: matIvory, depth: 0.65, fid, label: 'Millennium_Crown' });
    }
    if (fid >= 0) Object.assign(FT[fid], { top: H + 4, hTxt: '58 m (15 lantai)', hSrc: 'Millennium Hotel Sirih Jakarta: menara hotel granit krem bertingkat, penthouse MEP ber-parapet berongga, kolam podium, & logo resmi Millennium.' });
  });

  /* ============================================================================
     5) ASCOTT JAKARTA (w121706082, 88 m), IBIS STYLES TANAH ABANG (w668630194, 63 m),
        MIDPOINT PLACE (w668630195, 84 m), ASTON KARTIKA (w156926457, 70 m), FAIRFIELD INN (w1533737142, 77 m)
     ============================================================================ */
  /* 5A) Ascott Jakarta (w121706082) is owned canonically by thamrin-cfd-showcase.js (zero duplicate shell!) */

  /* 5B) ibis Styles Jakarta Tanah Abang (w668630194, 63 m — FULL ARCHITECTURAL REDESIGN replacing flat neon green roof slab!) */
  addDet('w668630194', ({ r, fid, ring, cx, cz, scaleR }) => {
    const POD = 10.5, H = 63.0;
    const es = edges(ring, 8);
    const mainE = es.slice().sort((a, b) => b.l - a.l)[0];
    const ang = mainE ? Math.atan2(mainE.b[1] - mainE.a[1], mainE.b[0] - mainE.a[0]) : 0;
    const fTop = frame(cx, cz, ang);
    /* Grounded granite & glazed 3-story hotel lobby podium (-0.15m embed, zero blank dark box!) */
    LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], -0.15, 1.2), fid);
    LMK.put(matHotWarmG,  ext([scaleR(ring, 0.976)], 1.1, POD - 0.8), fid);
    LMK.put(matDarkSte,   ext([scaleR(ring, 1.004)], 5.2, 6.2), fid);
    LMK.put(matPureWhite, ext([scaleR(ring, 1.012)], POD - 0.8, POD + 0.8), fid);
    /* Contemporary sleek glass-and-white hotel shaft with crisp vertical mullions & subtle Accor lime corner accents */
    LMK.put(matHotWarmG,  ext([scaleR(ring, 0.972)], POD + 0.5, H - 0.6), fid);
    LMK.put(matDarkSte,   ext([scaleR(ring, 0.962)], H - 0.8, H), fid);
    for (const e of es) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let fl = 0; fl < 15; fl++) {
        const y = POD + 0.8 + fl * 3.4;
        if (y > H - 2.0) break;
        LMK.put(matPureWhite, box(e.fr, e.l * 0.5, -0.20 * outS, y, e.l + 0.25, 0.72, 0.46), fid);
      }
      /* Crisp vertical structural mullions + subtle slim vertical Accor lime accent fins flanking facade ends */
      const step = Math.max(4.4, e.l / Math.max(4, Math.round(e.l / 5.0)));
      for (let s = 1.8; s < e.l - 1.2; s += step) {
        LMK.put(matDarkSte, box(e.fr, s, -0.26 * outS, -0.15, 0.34, H - 1.2, 0.42), fid);
      }
      if (e.l > 16) {
        LMK.put(matLimeAcc, box(e.fr, 3.4, -0.34 * outS, POD + 0.8, 0.42, H - POD - 2.4, 0.62), fid);
        LMK.put(matLimeAcc, box(e.fr, e.l - 3.4, -0.34 * outS, POD + 0.8, 0.42, H - POD - 2.4, 0.62), fid);
      }
      /* Hollow stepped crown parapet (white fascia + crisp lime accent stripe, ZERO solid green flat roof slab!) */
      LMK.put(matPureWhite, box(e.fr, e.l * 0.5, -0.15 * outS, H - 1.4, e.l + 0.4, 3.2, 0.72), fid);
      LMK.put(matLimeAcc,   box(e.fr, e.l * 0.5, -0.45 * outS, H + 0.55, e.l + 0.5, 0.78, 0.28), fid);
    }
    addRimLed(matLimeLed, scaleR(ring, 1.008), H + 1.82, 0.24, fid);
    /* Ground-level Fachrudin drop-off porte-cochère with grounded columns */
    const eEntIb = pickEdgeFacing(edges, ring, cx, cz, -1, 0, 14) || mainE;
    if (eEntIb) {
      const fCan = frame(eEntIb.mx + eEntIb.ox * 2.4, eEntIb.mz + eEntIb.oz * 2.4, Math.atan2(-eEntIb.ox, eEntIb.oz));
      LMK.put(matDarkSte, box(fCan, 0, 0, 4.95, 14.5, 0.52, 5.2), fid);
      LMK.put(matLimeAcc, box(fCan, 0, 2.55, 5.15, 14.8, 0.26, 0.32), fid);
      for (const du of [-5.8, 5.8]) LMK.put(matAluSilv, cyl(...fCan.P(du, 2.2), -0.15, 5.15, 0.24, 0.24, 8), fid);
    }
    /* Articulated Fifth-Facade Rooftop: louvered mechanical penthouse, timber lounge pergola, framed sky-pool & HVAC! */
    LMK.put(matPureWhite, box(fTop, -7.5, -2.0, H, 15.0, 3.8, 12.5), fid);
    LMK.put(matDarkSte,   box(fTop, -7.5, -2.0, H + 1.1, 15.4, 1.5, 9.2), fid);
    LMK.put(matAluSilv,   box(fTop, -7.5, -2.0, H + 3.75, 16.0, 0.30, 13.4), fid);
    LMK.put(woodLM,       box(fTop,  8.2,  1.5, H, 11.2, 0.26, 9.5), fid);
    LMK.put(matPureWhite, box(fTop,  8.2,  1.5, H + 0.16, 8.6, 0.24, 5.2), fid);
    LMK.put(w1Pool,       box(fTop,  8.2,  1.5, H + 0.28, 7.8, 0.20, 4.4), fid);
    for (const du of [3.5, 12.5]) LMK.put(matDarkSte, cyl(...fTop.P(du, -4.5), H, 2.7, 0.12, 0.12, 6), fid);
    LMK.put(woodLM,       box(fTop, 8.0, -4.5, H + 2.65, 10.2, 0.22, 2.6), fid);
    for (let ku = -14; ku <= -2; ku += 3.8) {
      LMK.put(matAluSilv, box(fTop, ku, 8.2, H, 2.4, 1.65, 2.1), fid);
      LMK.put(matDarkSte, box(fTop, ku, 8.2, H + 1.62, 1.8, 0.18, 1.6), fid);
    }
    const sIb = mkOfficialLogoMat(ctx, 'ibis-styles', {
      mode: 'cutout', wPx: 512, hPx: 512,
      glowCol: 'vec3(0.82, 1.18, 0.52)', nightGain: 2.15, dayGlow: 0.14,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.008), cx, cz, 1, 0, H - 3.8, 7.6, 7.2, sIb, {
      minL: 10, off: 0.42, backing: { mat: matDarkSte, backOff: -0.95, fid }, label: 'Ibis_Styles_TA',
    });
  });
  /* 5B2) Midpoint Place Tanah Abang (w668630195, 84 m — FULL ARCHITECTURAL REDESIGN replacing 6-line blank blue cube!) */
  addDet('w668630195', ({ r, fid, ring, cx, cz, scaleR }) => {
    const POD = 12.5, H = 84.0;
    const es = edges(ring, 8);
    const mainE = es.slice().sort((a, b) => b.l - a.l)[0];
    const ang = mainE ? Math.atan2(mainE.b[1] - mainE.a[1], mainE.b[0] - mainE.a[0]) : 0;
    const fTop = frame(cx, cz, ang);
    /* Grounded double-height granite & glass retail/lobby podium */
    LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], -0.15, 1.4), fid);
    LMK.put(matMncBlueG,  ext([scaleR(ring, 0.974)], 1.3, POD - 0.8), fid);
    LMK.put(matDarkSte,   ext([scaleR(ring, 1.004)], 6.2, 7.2), fid);
    LMK.put(matAluSilv,   ext([scaleR(ring, 1.014)], POD - 0.8, POD + 0.8), fid);
    /* Sleek 22-story silver-blue office curtain wall with crisp spandrels & dense vertical aluminum fins */
    LMK.put(matMncBlueG,  ext([scaleR(ring, 0.976)], POD + 0.6, H - 0.8), fid);
    LMK.put(matDarkSte,   ext([scaleR(ring, 0.962)], H - 1.0, H), fid);
    for (let y = POD + 3.8; y < H - 2.6; y += 3.8) {
      LMK.put(matAluSilv, ext([scaleR(ring, 0.996)], y, y + 0.52), fid);
    }
    for (const e of es) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      const step = Math.max(3.6, e.l / Math.max(5, Math.round(e.l / 4.2)));
      for (let s = 1.6; s < e.l - 1.2; s += step) {
        LMK.put(matAluSilv, box(e.fr, s, -0.28 * outS, -0.15, 0.30, H + 1.8, 0.52), fid);
      }
      /* Hollow stepped metallic-and-navy architectural crown parapet (replaces blank solid flat top!) */
      LMK.put(matNavy,    box(e.fr, e.l * 0.5, -0.16 * outS, H - 2.4, e.l + 0.5, 4.8, 0.78), fid);
      LMK.put(matAluSilv, box(e.fr, e.l * 0.5, -0.42 * outS, H + 2.0, e.l + 0.7, 0.55, 0.88), fid);
    }
    addRimLed(matBlueLed, scaleR(ring, 1.008), H + 2.55, 0.28, fid);
    /* Ground-level Fachrudin entrance porte-cochère */
    const eEntMp = pickEdgeFacing(edges, ring, cx, cz, 1, 0, 14) || mainE;
    if (eEntMp) {
      const fCan = frame(eEntMp.mx + eEntMp.ox * 2.6, eEntMp.mz + eEntMp.oz * 2.6, Math.atan2(-eEntMp.ox, eEntMp.oz));
      LMK.put(matAluSilv, box(fCan, 0, 0, 5.4, 15.5, 0.56, 5.4), fid);
      LMK.put(matBlueLed, box(fCan, 0, 2.65, 5.55, 15.6, 0.18, 0.22), fid);
      for (const du of [-6.2, 6.2]) LMK.put(matDarkSte, cyl(...fCan.P(du, 2.3), -0.15, 5.6, 0.28, 0.28, 8), fid);
    }
    /* Articulated Fifth-Facade Crown: glazed & louvered MEP penthouse, sky-deck pergola, chillers & twin masts! */
    LMK.put(matDarkSte,   box(fTop, -2.0, 0, H, 18.5, 4.4, 13.5), fid);
    LMK.put(matMncBlueG,  box(fTop, -2.0, 0, H + 1.2, 19.0, 1.8, 9.6), fid);
    LMK.put(matAluSilv,   box(fTop, -2.0, 0, H + 4.35, 19.8, 0.36, 14.6), fid);
    for (let du = -8.0; du <= 8.0; du += 2.6) LMK.put(matAluSilv, box(fTop, -2.0 + du, 0, H + 4.72, 0.24, 0.24, 13.8), fid);
    for (let ku = -9; ku <= 7; ku += 4.0) {
      LMK.put(matAluSilv, box(fTop, ku, 10.2, H, 2.6, 1.9, 2.3), fid);
      LMK.put(matDarkSte, box(fTop, ku, 10.2, H + 1.88, 2.0, 0.20, 1.8), fid);
    }
    LMK.put(spireM, cyl(...fTop.P(-10.5, -5.5), H + 4.4, 9.5, 0.18, 0.08, 6), fid);
    LMK.put(spireM, cyl(...fTop.P(  6.5, -5.5), H + 4.4, 7.2, 0.14, 0.07, 6), fid);
    const sMp = mkOfficialLogoMat(ctx, null, {
      mode: 'fascia', bg: '#162d54', accent: '#62b2ff', wPx: 768, hPx: 200,
      glowCol: 'vec3(0.76, 0.92, 1.25)', nightGain: 2.0,
      extraDraw: (c, w, h) => {
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 62px "Helvetica Neue", Arial, sans-serif';
        c.fillText('MIDPOINT PLACE', w * 0.5, h * 0.48);
      },
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.008), cx, cz, 0, 1, H + 0.1, 16.5, 3.2, sMp, {
      minL: 12, backing: { mat: matNavy, fid }, label: 'Midpoint_Place_S',
    }) || mountLogoFlushOnRing(ctx, scaleR(ring, 1.008), cx, cz, 1, 0, H + 0.1, 16.5, 3.2, sMp, {
      minL: 12, backing: { mat: matNavy, fid }, label: 'Midpoint_Place_E',
    });
  });

  /* 5C) Fairfield Inn Slipi (w1533737142, 77 m — Aston Kartika w156926457 dipindah tunggal ke grogol-trisakti-untar.js!) */
  addDet('w1533737142', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 77;
    LMK.put(matAndesite, ext([scaleR(ring, 1.005)], 0, 10), fid);
    LMK.put(matHotWarmG, ext([scaleR(ring, 0.980)], 10, H - 5.2), fid);
    for (let y = 10; y < H - 5.2; y += 3.5) LMK.put(matIvory, ext([scaleR(ring, 1.002)], y, y + 1.65), fid);
    LMK.put(matNavy,     ext([scaleR(ring, 1.012)], H - 5.2, H + 0.5), fid);
    const sFair = mkOfficialLogoMat(ctx, 'fairfield', {
      mode: 'fascia', bg: '#f6f7fa', accent: '#163868',
      wPx: 1024, hPx: 420, glowCol: 'vec3(0.95, 0.98, 1.0)', nightGain: 1.95,
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.012), cx, cz, -1, 0, H - 2.6, 17, 5.2, sFair, {
      minL: 12, backing: { mat: matNavy, fid }, label: 'Fairfield_Slipi',
    });
  });

  /* ============================================================================
     6) MENTENG, WAHID HASYIM & SLIPI BOUTIQUE / BUSINESS HOTEL NETWORK
     ============================================================================ */
  /* 6A) Morrissey Hotel Menteng (w155112976, 28 m — Industrial Red-Brick Loft & Black Steel!) */
  const roofPlant = midriseKit(ctx, null).plant;
  addDet('w155112976', b => {
    const { fid, ring, cx, cz, scaleR } = b; roofPlant(b, 28.65);
    const H = 28;
    LMK.put(matDarkSte,  ext([scaleR(ring, 1.006)], 0, 4.2), fid);
    LMK.put(matHotWarmG, ext([scaleR(ring, 0.980)], 4.2, H - 1.2), fid);
    for (let y = 4.2; y < H - 1.4; y += 3.5) {
      LMK.put(matBrickRed, ext([scaleR(ring, 1.002)], y, y + 1.65), fid);
      LMK.put(matDarkSte,  ext([scaleR(ring, 1.010)], y + 1.55, y + 1.95), fid); // black industrial Juliet balcony rails
    }
    LMK.put(matDarkSte, ext([scaleR(ring, 1.012)], H - 1.2, H + 0.6), fid);
    const sMor = mkOfficialLogoMat(ctx, null, {
      mode: 'fascia', bg: '#1c1917', accent: '#b85038', wPx: 768, hPx: 200,
      glowCol: 'vec3(1.12, 0.92, 0.72)', nightGain: 1.90,
      extraDraw: (c, w, h) => {
        c.fillStyle = '#f5efe6'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 68px Georgia, serif';
        c.fillText('MORRISSEY', w * 0.5, h * 0.48);
      },
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.010), cx, cz, 0, 1, 5.2, 11.5, 2.6, sMor, {
      minL: 10, backing: { mat: matDarkSte, fid }, label: 'Morrissey_Menteng',
    });
  });

  /* 6B) All Seasons Thamrin (w120827522, 48 m — Crisp White & Vibrant Lime-Green Accor!) */
  addDet('w120827522', ({ r, fid, ring, cx, cz, scaleR }) => {
    const H = 48;
    LMK.put(matDarkSte,   ext([scaleR(ring, 1.005)], 0, 5.0), fid);
    LMK.put(matHotWarmG,  ext([scaleR(ring, 0.980)], 5.0, H - 3.2), fid);
    for (let y = 5.0; y < H - 3.2; y += 3.3) LMK.put(matPureWhite, ext([scaleR(ring, 1.002)], y, y + 1.65), fid);
    LMK.put(matLimeAcc,   ext([scaleR(ring, 1.014)], H - 3.2, H + 0.5), fid);
    addRimLed(matLimeLed, scaleR(ring, 1.016), H + 0.45, 0.32, fid);
    // Retain the Skyloft garden and east-facing channel letters on the hotel’s own crown.
    LMK.put(matLeafL, ext([scaleR(ring, 0.84)], H + 0.5, H + 0.75), fid);
    put3DTextOnRing(LMK, edges, matWhiteClean, 'ALL SEASONS', scaleR(ring, 1.014), cx, cz, 1, 0, H - 3.0, 1.65, 0.34, fid, { minL: 12, maxFrac: 0.72 });
    const sAll = mkOfficialLogoMat(ctx, null, {
      mode: 'fascia', bg: '#5a9e22', accent: '#ffffff', wPx: 768, hPx: 224,
      glowCol: 'vec3(0.86, 1.22, 0.52)', nightGain: 2.0,
      extraDraw: (c, w, h) => {
        c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 66px "Helvetica Neue", Arial, sans-serif';
        c.fillText('all seasons', w * 0.5, h * 0.48);
      },
    });
    mountLogoFlushOnRing(ctx, scaleR(ring, 1.014), cx, cz, 0, -1, H - 1.5, 13.5, 3.2, sAll, {
      minL: 10, backing: { mat: matLimeAcc, fid }, label: 'All_Seasons_Thamrin',
    });
  });

  /* 6C) Holiday Inn Express Wahid Hasyim (w380531360) is owned canonically by thamrin-corridor.js (zero duplicate shell!) */

  /* 6D) Boutique Wahid Hasyim / Menteng / Slipi Hotels: Ashley, Akmani, Paragon, Amaris Slipi (Each Distinct Palette & Sign!) */
  for (const [id, H, bodyMat, trimMat, title, bgHex, accentHex] of [
    ['w495324437', 32, matDarkSte,   matChamp,   'ASHLEY',   '#1f2228', '#d4af5a'],
    ['w495324458', 35, matIvory,     woodLM,     'AKMANI',   '#2e231a', '#d8a65a'],
    ['w485254696', 39, matPureWhite, w1Green,    'PARAGON',  '#173c32', '#d4b464'],
    ['w500574525', 42, matPureWhite, matLimeAcc, 'Amaris',   '#2c8c3c', '#f28a1c'],
  ]) {
    addDet(id, b => {
      const { fid, ring, cx, cz, scaleR } = b; roofPlant(b, H + 0.55);
      LMK.put(matAndesite, ext([scaleR(ring, 1.005)], 0, 3.8), fid);
      LMK.put(matHotWarmG, ext([scaleR(ring, 0.980)], 3.8, H - 2.4), fid);
      for (let y = 3.8; y < H - 2.4; y += 3.35) LMK.put(bodyMat, ext([scaleR(ring, 1.002)], y, y + 1.65), fid);
      LMK.put(trimMat,     ext([scaleR(ring, 1.012)], H - 2.4, H + 0.5), fid);
      addRimLed(matWarmLed, scaleR(ring, 1.014), H + 0.45, 0.28, fid);
      const sH = mkOfficialLogoMat(ctx, null, {
        mode: 'fascia', bg: bgHex, accent: accentHex, wPx: 768, hPx: 224,
        glowCol: 'vec3(1.0, 0.96, 0.88)', nightGain: 1.90,
        extraDraw: (c, w, h) => {
          c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.font = '800 74px "Helvetica Neue", Arial, sans-serif';
          c.fillText(title, w * 0.5, h * 0.46);
        },
      });
      const rCrownH = scaleR(ring, 1.012);
      mountLogoFlushOnRing(ctx, rCrownH, cx, cz, 0, -1, H - 1.0, 12.5, 2.7, sH, {
        minL: 8, backing: { mat: trimMat, fid }, label: 'Hotel_' + title,
      }) || mountLogoFlushOnRing(ctx, rCrownH, cx, cz, -1, 0, H - 1.0, 12.5, 2.7, sH, {
        minL: 8, backing: { mat: trimMat, fid }, label: 'Hotel_' + title,
      });
    });
  }
}
