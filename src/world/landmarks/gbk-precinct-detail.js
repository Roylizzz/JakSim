import * as THREE from 'three';
import { addFountainBasin, markBasinWater } from '../../disaster/fountain-basins.js';
import {
  PLINTH_EMBED_Y,
  dominantWallAngle,
  safeRoofBox,
} from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';
import { GBK_SOUTH_PLAZA, isLegacyGbkStatueFountain } from './gbk-south-plaza-plan.js';
import { addGbkSouthWalks } from './gbk-south-walks.js';
import { addGbkPromenade, gbkPlazaPlanting } from './gbk-south-promenade.js';
import { addGbkSouthPlaza } from './gbk-south-plaza.js';
import {
  GBK_BRAND_MONOLITHS,
  GBK_GATES,
  GBK_WAYFINDING_TOTEMS,
  isOutsideSugbkSibling,
} from './gbk-precinct-plan.js';
import {
  smoothAndResamplePolyline,
  buildCurvedStripGeo,
} from './gbk-road-corridor-engine.js';

/**
 * FULL GELORA BUNG KARNO (GBK) PRECINCT — 22 BESPOKE LANDMARKS, 12 PERIMETER GATES,
 * PLAZAS, REAL OSM SPORTS FIELDS, PARKIR TIMUR & CONTEXTUAL WAYFINDING
 * ---------------------------------------------------------------------------------
 * Grounded in 2024–2026 visual references (`docs/research/gbk-precinct-gate1.md`):
 *   - Plaza Tenggara Hero Ensemble: On Your Right & Eatitude (`w755282387`, stale OSM
 *     `toilets` reconstructed 1:1 from day/dusk/satellite photos with cantilevered beveled
 *     off-white roof + true open-air central skylight void, white structural grid frame,
 *     continuous perimeter bench + warm under-bench LED strip, deeply recessed black
 *     steel-framed glass & warm-lit cafe interior), Locker Plaza Tenggara (`w755282386`,
 *     3-bay ribbed polycarbonate/steel runner hub), & Asian Games 2018 Cauldron Fountain.
 *   - Plaza Timur, Stadion Akuatik West & Parkir Timur: 4 unowned pavilions (`w403720931`,
 *     `w403722793` Mushola, `w755282385`, `w1314070488` Shelter), formal granite/terracotta
 *     Plaza Timur ceremonial axis with 10 circular tree courts, & real structured Parkir Timur
 *     inside `w403720910` / `w403720911`.
 *   - Plaza Utara, Lapangan Panahan, Lapangan ABC, Basket A-D, Lapangan Hoki & Pintu 10:
 *     7 unowned pavilions (`w754516399` 64.7 m Archery gallery, `w403720957` PaxelBox C060,
 *     `w403720943` PaxelBox C061, `w554816259` Hockey Clubhouse, `w1487319442` Musholla Utara,
 *     `w1475004334` Pintu 10 Canopy + curved red monument wall, `w403720933` Pintu 10 Security),
 *     plus real OSM Lapangan Panahan archery range, Lapangan Sepak Bola A, & 4 Basketball courts.
 *   - Plaza Barat: Food Court GBK / Kantin Bude Koni / PaxelBox C63 (`w403720944`),
 *     dark-steel louvered Outdoor Dining Pergola (`w754512459`), & 3 Outdoor Tennis courts.
 *   - Plaza Selatan & Masjid Al-Bina: Twin hipped-roof pavilions (`w403720951`, `w403720934`),
 *     Octagonal Dome Pavilion / Tengah Senja Kopi (`w755282390`), & relocated Toko Kopi Tuku.
 *   - Hutan Kota Adjacent & Sudirman Perimeter: Langit Senayan twin steel-and-glass pavilions
 *     (`w754513775`, `w493628799`), Kios Loker Padu (`w493628797`), & Gardu PLN SN 94 (`w496025649`).
 *   - All 12 GBK Perimeter Gates (`Pintu 1`–`Pintu 12`), 14 bilingual red/silver wayfinding
 *     totems, 3 sculptural 3D `GBK` monoliths, & perimeter steel picket fencing.
 *
 * Strictly clear of sibling-owned SUGBK (`r9474954` in `sugbk-plan.js` / `senayan-gbk-dpr.js`).
 * Zero `Math.random()`; zero new literal `patch()` keys; every `own: true` paired 1:1 with `addDet`.
 */

export const GBK_PRECINCT_CURATION = {
  // Cluster A: Plaza Tenggara Hero Ensemble (2)
  w755282387:  { n: 'On Your Right & Eatitude (Plaza Tenggara GBK)', h: 5.2, st: 2, t: 'cafe', own: true, note: 'Hub kafe gaya hidup pasca-olahraga modern tropis (menggantikan tag lama toilets): rangka grid beton putih berbangku perimeter berlampu LED hangat, fasad kaca bingkai baja hitam reses, & atap kantilever miring putih dengan skylight tengah terbuka.' },
  w755282386:  { n: 'Locker Plaza Tenggara GBK', h: 4.5, st: 2, t: 'commercial', own: true, note: 'Paviliun smart locker (PopBox/PaxelBox), ruang bilas & toilet pelari beratap 3-bay polikarbonat bergelombang & rangka baja gelap di tenggara On Your Right.' },
  // Cluster B: Plaza Timur, Stadion Akuatik West & Parkir Timur (4)
  w403720931:  { n: 'Paviliun Plaza Timur & Kridaloka Selatan', h: 5.4, st: 2, t: 'commercial', own: true, note: 'Paviliun layanan pelari & kuliner barat Stadion Akuatik berfasad beton krem-abu terang, kisi kayu jati, kaca reses & parapet dak datar ber-HVAC tersaring.' },
  w403722793:  { n: 'Mushola Taman Kridaloka & Akuatik GBK', h: 5.2, st: 2, t: 'mosque', own: true, note: 'Mushola modern tropis GBK berteras wudhu granit, dinding roster beton putih berlubang, pintu kayu jati reses & atap datar berlantera clerestory.' },
  w755282385:  { n: 'Paviliun Kridaloka Utara GBK', h: 5.0, st: 2, t: 'commercial', own: true, note: 'Paviliun modular utara Taman Kridaloka berfasad beton terang, kisi kayu vertikal, sudut kaca reses & parapet atap datar.' },
  w1314070488: { n: 'Selasar Pejalan Kaki Parkir Timur & Akuatik', h: 3.6, st: 2, t: 'shelter', own: true, note: 'Shelter selasar kantilever baja arang & polikarbonat tembus cahaya berlampu linier hangat di sisi timur Stadion Akuatik.' },
  // Cluster C: Plaza Utara, Lapangan Panahan, Lapangan ABC, Hoki & Pintu 10 (7)
  w754516399:  { n: 'Tribun & Galeri Selatan Lapangan Panahan GBK', h: 5.6, st: 2, t: 'sports_centre', own: true, note: 'Paviliun memanjang 64,7 m pembatas Lapangan Panahan & Plaza Utara berkolonade 12-bay, kaca gelap reses, atap standing-seam kantilever & huruf 3D LAPANGAN PANAHAN GBK.' },
  w403720957:  { n: 'Paviliun PaxelBox C060 & Ruang Ganti Lapangan A-B', h: 5.2, st: 2, t: 'sports_centre', own: true, note: 'Paviliun ruang ganti & loker pintar PaxelBox C060 berkolonade ganda di antara Lapangan Sepak Bola A dan B GBK.' },
  w403720943:  { n: 'Paviliun PaxelBox C061 & Ruang Ganti Lapangan B-C', h: 5.2, st: 2, t: 'sports_centre', own: true, note: 'Paviliun kembar ruang ganti & loker pintar PaxelBox C061 berkolonade ganda di antara Lapangan Sepak Bola B dan C GBK.' },
  w554816259:  { n: 'Clubhouse & Manajemen Lapangan Hoki GBK', h: 5.8, st: 2, t: 'sports_centre', own: true, note: 'Gedung clubhouse & kontrol FIH Lapangan Hoki GBK berfasad krem-abu hangat, kaca observasi reses menghadap karpet biru & huruf 3D LAPANGAN HOKI GBK.' },
  w1487319442: { n: 'Musholla GBK Utara & Paviliun Gateball', h: 5.2, st: 2, t: 'mosque', own: true, note: 'Paviliun persegi beratap datar krem dengan dinding roster beton putih & lantera tengah di sisi barat Lapangan Hoki GBK.' },
  w1475004334: { n: 'Kanopi & Gerbang Utama Pintu 10 GBK', h: 5.4, st: 2, t: 'roof', own: true, note: 'Kanopi gerbang utara Pintu 10 GBK (Jl. Gerbang Pemuda) berlapis baja arang-putih kantilever, pos tiket, portal kendaraan & dinding monumen merah lengkung berhuruf 3D PINTU 10.' },
  w403720933:  { n: 'Pos Keamanan & Layanan Pintu 10 GBK', h: 4.8, st: 2, t: 'office', own: true, note: 'Gedung pos keamanan & layanan pengunjung beratap datar abu-putih di sisi barat Kanopi Pintu 10 GBK.' },
  // Cluster D: Plaza Barat (2)
  w403720944:  { n: 'Food Court GBK, Kantin Bude Koni & PaxelBox C63', h: 5.6, st: 2, t: 'commercial', own: true, note: 'Paviliun kuliner & smart locker Plaza Barat di timur Tennis Indoor dengan deretan gerai reses, atap dua zona berunit HVAC utara & huruf 3D FOOD COURT GBK.' },
  w754512459:  { n: 'Pergola Makan Outdoor Plaza Barat GBK', h: 4.2, st: 2, t: 'commercial', own: true, note: 'Kanopi pergola baja arang berkisi peneduh di atas pelataran granit makan terbuka dengan meja kayu & lampu hangat di Plaza Barat.' },
  // Cluster E: Plaza Selatan & Masjid Al-Bina Precinct (3)
  w403720951:  { n: 'Paviliun Kembar Plaza Selatan GBK (Barat)', h: 5.2, st: 2, t: 'commercial', own: true, note: 'Paviliun barat pengapit poros pejalan kaki Plaza Selatan menuju Masjid Al-Bina beratap limasan gelap, kanopi putih kantilever & kaca reses.' },
  w403720934:  { n: 'Paviliun Kembar Plaza Selatan GBK (Timur)', h: 5.0, st: 2, t: 'commercial', own: true, note: 'Paviliun timur pengapit poros pejalan kaki Plaza Selatan menuju Masjid Al-Bina beratap limasan gelap & kanopi putih kantilever.' },
  w755282390:  { n: 'Paviliun Kubah Plaza Selatan (Tengah Senja Kopi)', h: 5.8, st: 2, t: 'cafe', own: true, note: 'Paviliun taman segi delapan di utara Masjid Al-Bina berkubah tengah arang gelap, sayap kanopi datar putih memancar & teras kafe granit.' },
  // Cluster F: Hutan Kota Adjacent & Sudirman Perimeter (4)
  w754513775:  { n: 'Langit Senayan (Paviliun Timur, Hutan Kota GBK)', h: 4.8, st: 2, t: 'restaurant', own: true, note: 'Paviliun kuliner modern struktur baja arang & kaca penuh berdek kayu jati-andesit, atap gelap kantilever berlampu hangat & huruf 3D LANGIT SENAYAN.' },
  w493628799:  { n: 'Langit Senayan (Paviliun Barat, Hutan Kota GBK)', h: 4.6, st: 2, t: 'restaurant', own: true, note: 'Paviliun kembar barat Langit Senayan berstruktur baja arang, kaca reses & teras santap outdoor menghadap padang rumput Hutan Kota.' },
  w493628797:  { n: 'Kios Loker Padu & Layanan Hutan Kota GBK', h: 3.8, st: 2, t: 'commercial', own: true, note: 'Kios modular layanan & loker pintar Loker Padu berkanopi datar abu terang-arang di koridor utara Hutan Kota GBK.' },
  w496025649:  { n: 'Gardu Listrik PLN SN 94 (Pintu 7 GBK)', h: 4.4, st: 1, t: 'industrial', own: true, note: 'Gardu distribusi PLN SN 94 berfasad beton arsitektural, kisi ventilasi baja gelap, lis keselamatan kuning & parapet dak tertutup dekat Pintu 7.' },
};

function rectFromRing(ring, frameFn) {
  let ang = dominantWallAngle(ring);
  let cx = 0, cz = 0;
  for (let i = 0; i < ring.length; i++) { cx += ring[i][0]; cz += ring[i][1]; }
  cx /= ring.length; cz /= ring.length;
  const project = (a) => {
    const ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let i = 0; i < ring.length; i++) {
      const dx = ring[i][0] - cx, dz = ring[i][1] - cz;
      const u = dx * ux + dz * uz, v = dx * vx + dz * vz;
      if (u < u0) u0 = u; if (u > u1) u1 = u;
      if (v < v0) v0 = v; if (v > v1) v1 = v;
    }
    return { ux, uz, vx, vz, u0, u1, v0, v1, L: u1 - u0, W: v1 - v0 };
  };
  let p = project(ang);
  if (p.W > p.L) {
    ang += Math.PI * 0.5;
    p = project(ang);
  }
  const midU = (p.u0 + p.u1) * 0.5, midV = (p.v0 + p.v1) * 0.5;
  const ox = cx + p.ux * midU + p.vx * midV;
  const oz = cz + p.uz * midU + p.vz * midV;
  const fr = frameFn(ox, oz, ang);
  return { fr, ang, cx: ox, cz: oz, L: p.L, W: p.W, hL: p.L * 0.5, hW: p.W * 0.5 };
}

function pointInPoly(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if (((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-9) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

export function initGbkPrecinctDetail(ctx) {
  const { frame, hip, safeInset, hollowParapet } = ctx.LK;
  const {
    LMK, REC, addDet, addFeat, archGlassPBR, archSolidPBR, box, cyl, edges, ext, orient, pts2,
    matAndesite, matTerra, matWhiteClean, spireM, stoneLM, woodLM,
  } = ctx;
  const DET = LMK;
  const EXTRA_TREES = (ctx.state ||= {}).EXTRA_TREES ||= [];
  const EXTRA_SHRUBS = typeof window !== 'undefined' ? (window.__EXTRA_SHRUBS ||= []) : [];

  // Register curated GBK outdoor aprons as sterile so generic scatter never drops junk inside them
  ctx.CUSTOM_STERILE_RECTS = ctx.CUSTOM_STERILE_RECTS || [];
  ctx.CUSTOM_STERILE_RECTS.push(
    [-2624, -2542, 3972, 4072], // Plaza Tenggara On Your Right, Locker & Cauldron
    [-2568, -2362, 3844, 3894], // Plaza Timur ceremonial granite axis
    [-2892, -2776, 3384, 3524], // Lapangan Panahan archery range & gallery
    [-2732, -2622, 3318, 3386], // Lapangan Basket A-D & Pintu 10 plaza
    [-2958, -2904, 3936, 4042], // Plaza Barat Food Court, Pergola & Tennis courts
    [-2358, -2324, 4276, 4308], // Langit Senayan Hutan Kota terraces
  );

  // Build local fast road-clearance list for GBK superblock
  const gbkRoadSegs = [];
  if (REC && Array.isArray(REC.r) && typeof pts2 === 'function') {
    const vehClasses = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'service', 'residential']);
    for (let i = 0; i < REC.r.length; i++) {
      const r = REC.r[i];
      if (!r || !r.p || !vehClasses.has(r.c)) continue;
      const pts = pts2(r.p);
      let inBox = false;
      for (let k = 0; k < pts.length; k++) {
        if (pts[k][0] > -3260 && pts[k][0] < -2040 && pts[k][1] > 3240 && pts[k][1] < 4480) { inBox = true; break; }
      }
      if (!inBox) continue;
      const hw = (r.w || 4.0) * 0.5;
      for (let k = 0; k + 1 < pts.length; k++) {
        gbkRoadSegs.push([pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], hw]);
      }
    }
  }
  const hitsPublicRoad = (x, z, pad = 1.0) => {
    for (let i = 0; i < gbkRoadSegs.length; i++) {
      const s = gbkRoadSegs[i];
      const ax = s[0], az = s[1], dx = s[2] - ax, dz = s[3] - az;
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      const ex = ax + dx * t - x, ez = az + dz * t - z;
      const lim = s[4] + pad;
      if (ex * ex + ez * ez < lim * lim) return true;
    }
    return false;
  };
  const safePoint = (x, z, pad = 2.0) => isOutsideSugbkSibling(x, z, pad);

  /* Shared PBR Materials (ZERO new literal patch() shader keys!) */
  const matOffWhite   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf0ede4, roughness: 0.44, metalness: 0.04 }), 'gbkOWht', { scale: 0.34, wetK: 0.18 });
  const matPureWhite  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.38, metalness: 0.04 }), 'gbkWht',  { scale: 0.32, wetK: 0.16 });
  const matCream      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe4dccb, roughness: 0.52, metalness: 0.03 }), 'gbkCrm',  { scale: 0.38, wetK: 0.22 });
  const matWarmTan    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd1c2a9, roughness: 0.56, metalness: 0.04 }), 'gbkTan',  { scale: 0.40, wetK: 0.22 });
  const matGraniteLt  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9cac6, roughness: 0.66, metalness: 0.04 }), 'gbkGrL',  { scale: 0.44, wetK: 0.24 });
  const matGraniteDk  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.70, metalness: 0.05 }), 'gbkGrD',  { scale: 0.46, wetK: 0.26 });
  const matTerraStone = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb67255, roughness: 0.72, metalness: 0.03 }), 'gbkTrS',  { scale: 0.44, wetK: 0.26 });
  const matCharcoal   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.42, metalness: 0.46 }), 'gbkChr',  { scale: 0.36, wetK: 0.18 });
  const matDarkSlate  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x333942, roughness: 0.56, metalness: 0.28 }), 'gbkSlt',  { scale: 0.40, wetK: 0.22 });
  const matSteelSilv  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbcc4ce, roughness: 0.32, metalness: 0.58 }), 'gbkSlv',  { scale: 0.34, wetK: 0.15 });
  const matTeak       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7c5334, roughness: 0.62, metalness: 0.05 }), 'gbkTek',  { scale: 0.36, wetK: 0.24 });
  const matGbkRed     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd1262c, roughness: 0.36, metalness: 0.16 }), 'gbkRed',  { scale: 0.34, wetK: 0.16 });
  const matPaxelPurp  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b2f7a, roughness: 0.40, metalness: 0.18 }), 'gbkPxl',  { scale: 0.36, wetK: 0.16 });
  const matSafetyYel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe3b62b, roughness: 0.44, metalness: 0.12 }), 'gbkYel',  { scale: 0.36, wetK: 0.18 });
  const matCourtStone = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x857f7c, roughness: 0.85 }), 'gbkSouthStone', { scale: 0.5, wetK: 0.21 });
  const matPatina     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x534942, roughness: 0.43, metalness: 0.49 }), 'gbkSouthPatina', { scale: 0.36, wetK: 0.15 });
  const matPlazaBrick = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x956e60, roughness: 0.87 }), 'gbkSouthClay', { scale: 0.52, wetK: 0.20 });
  const matBronze     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7a593d, roughness: 0.36, metalness: 0.56 }), 'gbkBrz',  { scale: 0.36, wetK: 0.16 });
  const matPolyCarb   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd7dfe6, roughness: 0.26, metalness: 0.18 }), 'gbkPol',  { scale: 0.32, wetK: 0.14 });
  const matCourtBlue  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1d5b96, roughness: 0.72, metalness: 0.02 }), 'gbkCtB',  { scale: 0.42, wetK: 0.24 });
  const matCourtGrn   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x266c49, roughness: 0.74, metalness: 0.02 }), 'gbkCtG',  { scale: 0.42, wetK: 0.24 });
  const matTurfA      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.86, metalness: 0.01 }), 'gbkTfA',  { scale: 0.38, wetK: 0.24 });
  const matTurfB      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f682f, roughness: 0.86, metalness: 0.01 }), 'gbkTfB',  { scale: 0.38, wetK: 0.24 });
  const matHedge      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x225827, roughness: 0.84, metalness: 0.01 }), 'gbkHdg',  { scale: 0.48, wetK: 0.24 });
  const matWater      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x218aa8, roughness: 0.12, metalness: 0.14 }), 'gbkWat',  { scale: 0.28, wetK: 0.10 });
  const matInteriorWm = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xf7e6c4, emissive: new THREE.Color(0xf6b963), emissiveIntensity: 0.52, roughness: 0.55, metalness: 0.02,
  }), 'gbkInW', { scale: 0.34, wetK: 0.10 });
  const matWarmLed    = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xfff1cc, emissive: new THREE.Color(0xffc35e), emissiveIntensity: 1.25, roughness: 0.24, metalness: 0.06,
  }), 'gbkWLd', { scale: 0.30, wetK: 0.08 });
  const matCoolLed    = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xf2f7ff, emissive: new THREE.Color(0xddeaff), emissiveIntensity: 1.15, roughness: 0.24, metalness: 0.08,
  }), 'gbkCLd', { scale: 0.30, wetK: 0.08 });
  const matCafeGlass  = archGlassPBR(new THREE.MeshStandardMaterial({
    color: 0x324652, emissive: new THREE.Color(0x52391c), emissiveIntensity: 0.28, roughness: 0.12, metalness: 0.32,
  }), 'gbkCGl', { tint: 0.22 });
  const matDarkGlass  = archGlassPBR(new THREE.MeshStandardMaterial({
    color: 0x243440, roughness: 0.10, metalness: 0.44,
  }), 'gbkDGl', { tint: 0.18 });
  const matCarA       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.28, metalness: 0.56 }), 'gbkCrA', { scale: 0.32, wetK: 0.12 });
  const matCarB       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2c9d2, roughness: 0.30, metalness: 0.58 }), 'gbkCrB', { scale: 0.32, wetK: 0.12 });
  const matCarC       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xedeff2, roughness: 0.32, metalness: 0.34 }), 'gbkCrC', { scale: 0.32, wetK: 0.12 });
  const matBus        = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x28568f, roughness: 0.34, metalness: 0.28 }), 'gbkBus', { scale: 0.34, wetK: 0.14 });

  /* ---------- Reusable Tectonic Micro-Helpers ---------- */
  const hipRect = (fr, du, dv, wU, wV, ye, yr) => hip(fr, du - wU * 0.5, du + wU * 0.5, dv - wV * 0.5, dv + wV * 0.5, ye, yr);

  const putBench = (fr, du, dv, y0, len = 2.0, alongV = false, fid = -1) => {
    const lu = alongV ? 0.54 : len, lv = alongV ? len : 0.54;
    DET.put(matTeak, box(fr, du, dv, y0 + 0.38, lu, 0.08, lv), fid);
    for (const s of [-0.36, 0.36]) {
      const ox = alongV ? 0 : s * len, oz = alongV ? s * len : 0;
      DET.put(matCharcoal, box(fr, du + ox, dv + oz, y0, alongV ? 0.44 : 0.09, 0.38, alongV ? 0.09 : 0.44), fid);
    }
  };

  const putBistroSet = (fr, du, dv, y0, fid = -1) => {
    const [tx, tz] = fr.P(du, dv);
    DET.put(matCharcoal, cyl(tx, tz, y0, 0.72, 0.05, 0.05, 6), fid);
    DET.put(matCharcoal, cyl(tx, tz, y0 + 0.72, 0.06, 0.46, 0.46, 10), fid);
    for (const [su, sv] of [[-0.65, 0], [0.65, 0]]) {
      const [sx, sz] = fr.P(du + su, dv + sv);
      DET.put(matCharcoal, cyl(sx, sz, y0, 0.44, 0.04, 0.04, 5), fid);
      DET.put(matTeak,     cyl(sx, sz, y0 + 0.44, 0.06, 0.21, 0.21, 8), fid);
    }
  };

  const putParkLamp = (x, z, h = 4.6, fid = -1) => {
    if (!safePoint(x, z, 2.5) || hitsPublicRoad(x, z, 0.9)) return;
    DET.put(matCharcoal, cyl(x, z, PLINTH_EMBED_Y, h - PLINTH_EMBED_Y, 0.075, 0.055, 6), fid);
    DET.put(matCharcoal, cyl(x, z, h - 0.14, 0.18, 0.26, 0.16, 8), fid);
    DET.put(matWarmLed,  cyl(x, z, h - 0.22, 0.10, 0.22, 0.22, 8), fid);
  };

  const putBikeRack = (fr, du, dv, y0, count = 5, fid = -1) => {
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) * 0.5) * 0.78;
      DET.put(matSteelSilv, box(fr, du + off, dv - 0.34, y0, 0.06, 0.76, 0.06), fid);
      DET.put(matSteelSilv, box(fr, du + off, dv + 0.34, y0, 0.06, 0.76, 0.06), fid);
      DET.put(matSteelSilv, box(fr, du + off, dv, y0 + 0.72, 0.06, 0.06, 0.74), fid);
    }
  };

  const putHvacUnit = (fr, du, dv, y0, w = 2.0, d = 1.3, h = 0.95, fid = -1) => {
    DET.put(matSteelSilv, box(fr, du, dv, y0, w, h, d), fid);
    DET.put(matCharcoal,  box(fr, du, dv, y0 + h - 0.02, w * 0.72, 0.08, d * 0.72), fid);
    DET.put(matDarkSlate, box(fr, du, dv, y0 + 0.12, w + 0.04, h * 0.55, d * 0.55), fid);
  };

  const putCappedParapet = (fr, L, W, yDeck, hPar, matWall, matCap, fid) => {
    const t = 0.42;
    LMK.put(matDarkSlate, box(fr, 0, 0, yDeck - 0.12, Math.max(0.5, L - t * 1.4), 0.16, Math.max(0.5, W - t * 1.4)), fid);
    for (const sd of [-1, 1]) {
      LMK.put(matWall, box(fr, 0, sd * (W * 0.5 - t * 0.5), yDeck, L, hPar, t), fid);
      LMK.put(matWall, box(fr, sd * (L * 0.5 - t * 0.5), 0, yDeck, t, hPar, Math.max(0.4, W - t * 2)), fid);
      LMK.put(matCap,  box(fr, 0, sd * (W * 0.5 - t * 0.5), yDeck + hPar, L + 0.12, 0.12, t + 0.12), fid);
      LMK.put(matCap,  box(fr, sd * (L * 0.5 - t * 0.5), 0, yDeck + hPar, t + 0.12, 0.12, Math.max(0.4, W - t * 1.7)), fid);
    }
  };

  const putFloodMast = (x, z, h = 18.0, yaw = 0, fid = -1) => {
    if (!safePoint(x, z, 3.0) || hitsPublicRoad(x, z, 1.0)) return;
    LMK.put(matDarkSlate, cyl(x, z, PLINTH_EMBED_Y, h - PLINTH_EMBED_Y, 0.24, 0.13, 8), fid);
    const fm = frame(x, z, yaw);
    LMK.put(matCharcoal, box(fm, 0.22, 0, h - 0.6, 0.55, 1.05, 2.4), fid);
    LMK.put(matCoolLed,  box(fm, 0.48, 0, h - 0.5, 0.14, 0.78, 2.1), fid);
  };

  const putSafeTree = (x, z, sp = 11, sc = 0.85) => {
    if (!safePoint(x, z, 3.5) || hitsPublicRoad(x, z, 2.2)) return;
    EXTRA_TREES.push([x, z, sp, sc, 1.0, 2]);
  };

  const putShrub = (x, z, sc = 0.85, y0 = 0.20) => {
    if (!safePoint(x, z, 2.0)) return;
    EXTRA_SHRUBS.push([x, y0, z, ((x * 0.31 + z * 0.17) % 6.28), sc, sc * 0.75, sc, 0.16, 0.48, 0.18]);
  };

  const findArea = (id) => (REC && Array.isArray(REC.a)) ? REC.a.find((a) => a && a.id === id) : null;

  /* ============================================================================
     CLUSTER A — PLAZA TENGGARA HERO ENSEMBLE (w755282387 & w755282386)
     ============================================================================ */

  /* 1) ON YOUR RIGHT & EATITUDE (w755282387 — 1:1 to Alex's 3 Day/Dusk/Satellite Photos!) */
  addDet('w755282387', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    // Dark charcoal concrete plinth + crisp raised white plinth trim band
    LMK.put(matCharcoal, box(fr, 0, 0, PLINTH_EMBED_Y, L + 0.55, 0.44 - PLINTH_EMBED_Y, W + 0.55), fid);
    // Hollow 4-side white plinth edge band (zero coplanar z-fight with plinth top!)
    for (const sd of [-1, 1]) {
      LMK.put(matOffWhite, box(fr, 0, sd * (hW + 0.18), 0.36, L + 0.72, 0.22, 0.34), fid);
      LMK.put(matOffWhite, box(fr, sd * (hL + 0.18), 0, 0.36, 0.34, 0.22, W + 0.04), fid);
    }
    // Recessed 3-step dark charcoal corner entry stairs (NW & SW corners meeting the lawn)
    for (const su of [-1, 1]) {
      for (let st = 0; st < 3; st++) {
        const rise = 0.14 * (st + 1);
        LMK.put(matCharcoal, box(fr, su * (hL - 2.4), -(hW + 0.85 - st * 0.28), PLINTH_EMBED_Y, 4.4, rise - PLINTH_EMBED_Y, 0.34), fid);
      }
    }

    // Minimalist White Concrete Structural Perimeter Grid Frame (all 4 facades!)
    const pierV = hW - 0.18, pierU = hL - 0.18;
    const nLong = Math.max(8, Math.round(L / 3.35));
    const wideBays = new Set([Math.floor(nLong * 0.33), Math.floor(nLong * 0.67), nLong - 1]);
    for (const sd of [-1, 1]) {
      // Rhythmic slender white columns + wide architectural shear piers
      for (let i = 0; i <= nLong; i++) {
        const du = -pierU + (i / nLong) * (pierU * 2);
        const pw = wideBays.has(i) ? 1.38 : 0.42;
        LMK.put(matPureWhite, box(fr, du, sd * pierV, 0.44, pw, 3.08, 0.42), fid);
      }
      // Upper horizontal white concrete transom beam (y = 2.74..2.98 m)
      LMK.put(matPureWhite, box(fr, 0, sd * pierV, 2.74, L - 0.10, 0.24, 0.38), fid);
      // Continuous cantilevered white concrete built-in perimeter bench ledge (y = 0.66..0.80 m)
      LMK.put(matPureWhite, box(fr, 0, sd * (pierV - 0.14), 0.66, L - 0.30, 0.14, 0.64), fid);
      // Short recessed vertical knee brackets under the cantilevered bench
      const nBrk = Math.max(10, Math.round(L / 2.2));
      for (let b = 0; b <= nBrk; b++) {
        const bu = -(hL - 0.8) + (b / nBrk) * (L - 1.6);
        DET.put(matOffWhite, box(fr, bu, sd * (pierV - 0.22), 0.44, 0.16, 0.22, 0.42), fid);
      }
      // SIGNATURE DUSK/NIGHT WARM RECESSED LINEAR UNDER-BENCH LED STRIP (Image 3!)
      DET.put(matWarmLed, box(fr, 0, sd * (pierV + 0.08), 0.56, L - 0.60, 0.09, 0.14), fid);
    }
    // Short ends (NW & SE structural frame piers + transom + bench)
    const nShort = Math.max(4, Math.round(W / 3.4));
    for (const su of [-1, 1]) {
      for (let i = 1; i < nShort; i++) {
        const dv = -pierV + (i / nShort) * (pierV * 2);
        LMK.put(matPureWhite, box(fr, su * pierU, dv, 0.44, 0.42, 3.08, 0.42), fid);
      }
      LMK.put(matPureWhite, box(fr, su * pierU, 0, 2.74, 0.38, 0.24, W - 0.60), fid);
      if (su < 0) {
        // NW entry end gets recessed bench & warm LED flanking central glass doorway
        for (const sv of [-1, 1]) {
          LMK.put(matPureWhite, box(fr, su * (pierU - 0.14), sv * (hW * 0.56), 0.66, 0.60, 0.14, W * 0.32), fid);
          DET.put(matWarmLed,   box(fr, su * (pierU + 0.04), sv * (hW * 0.56), 0.58, 0.12, 0.07, W * 0.28), fid);
        }
      }
    }

    // Deeply Recessed Matte-Black Steel-Framed Floor-to-Ceiling Glass Storefront (recess = 0.80 m!)
    const glL = L - 1.60, glW = W - 1.60;
    const gL2 = glL * 0.5, gW2 = glW * 0.5;
    // Recessed glass perimeter shell (hollow 4 glass walls around warm café interior)
    for (const sd of [-1, 1]) {
      LMK.put(matCafeGlass, box(fr, 0, sd * gW2, 0.44, glL, 3.04, 0.14), fid);
      LMK.put(matCharcoal,  box(fr, 0, sd * gW2, 0.44, glL + 0.12, 0.12, 0.22), fid);
      LMK.put(matCharcoal,  box(fr, 0, sd * gW2, 3.38, glL + 0.12, 0.14, 0.22), fid);
      const nMul = Math.max(12, Math.round(glL / 1.85));
      for (let m = 0; m <= nMul; m++) {
        const mu = -gL2 + (m / nMul) * glL;
        DET.put(matCharcoal, box(fr, mu, sd * gW2, 0.44, 0.10, 3.06, 0.20), fid);
      }
    }
    for (const su of [-1, 1]) {
      LMK.put(matCafeGlass, box(fr, su * gL2, 0, 0.44, 0.14, 3.04, glW), fid);
      LMK.put(matCharcoal,  box(fr, su * gL2, 0, 3.38, 0.22, 0.14, glW + 0.12), fid);
      const nMulS = Math.max(5, Math.round(glW / 2.1));
      for (let m = 0; m <= nMulS; m++) {
        const mv = -gW2 + (m / nMulS) * glW;
        DET.put(matCharcoal, box(fr, su * gL2, mv, 0.44, 0.20, 3.06, 0.10), fid);
      }
    }

    // Visible Warm-Lit Cafe Interior (two glowing interior dining wings split around central open skylight!)
    const skyL = Math.min(12.6, L * 0.31), skyW = Math.min(3.5, W * 0.24);
    for (const su of [-1, 1]) {
      const wingCenterU = su * (skyL * 0.5 + (gL2 - skyL * 0.5) * 0.52);
      const wingLen = Math.max(4.0, gL2 - skyL * 0.5 - 1.6);
      // Warm glowing interior backwall core + brushed stainless L-bar counter + communal timber tables
      LMK.put(matInteriorWm, box(fr, wingCenterU, 0, 0.44, wingLen * 0.62, 2.95, W * 0.34), fid);
      DET.put(matSteelSilv,  box(fr, wingCenterU, -W * 0.22, 0.44, wingLen * 0.56, 1.02, 0.78), fid);
      DET.put(matWarmLed,    box(fr, wingCenterU, -W * 0.26, 0.48, wingLen * 0.52, 0.08, 0.08), fid);
      // Warm interior ceiling pendant light rails
      for (const sv of [-1, 1]) {
        DET.put(matWarmLed, box(fr, wingCenterU, sv * (gW2 - 1.15), 3.22, wingLen * 0.85, 0.09, 0.16), fid);
        DET.put(matTeak,    box(fr, wingCenterU, sv * (gW2 - 1.25), 1.12, wingLen * 0.72, 0.08, 0.88), fid);
      }
    }

    // Central Open-Air Skylight Courtyard Planter Bed (visible directly from aerial/plan views!)
    LMK.put(matOffWhite, box(fr, 0, 0, 0.44, skyL - 0.6, 0.46, skyW - 0.5), fid);
    LMK.put(matHedge,    box(fr, 0, 0, 0.84, skyL - 1.1, 0.24, skyW - 1.0), fid);
    for (const duP of [-skyL * 0.30, 0, skyL * 0.30]) {
      const [px, pz] = fr.P(duP, 0);
      putShrub(px, pz, 0.78, 0.92);
    }

    // DRAMATIC CANTILEVERED BEVELED OFF-WHITE FASCIA ROOF WITH TRUE OPEN-AIR CENTRAL SKYLIGHT VOID!
    // Empirically detect which end faces Locker Plaza Tenggara (-2566.8, 4010.8) so that end trims cleanly to +0.30 m!
    const dotL = (-2566.8 - fr.cx) * fr.u[0] + (4010.8 - fr.cz) * fr.u[1];
    const roofU0 = dotL > 0 ? -(hL + 1.50) : -(hL + 0.30);
    const roofU1 = dotL > 0 ?  (hL + 0.30) :  (hL + 1.50);
    const nwSign = dotL > 0 ? -1 : 1;
    const dotS = (-2757.3 - fr.cx) * fr.v[0] + (3865.5 - fr.cz) * fr.v[1];
    const sSign = dotS >= 0 ? 1 : -1;
    const roofL = roofU1 - roofU0, roofW = W + 2.80;
    const roofMidU = (roofU0 + roofU1) * 0.5;
    const rW2 = roofW * 0.5;
    const sL2 = skyL * 0.5, sW2 = skyW * 0.5;
    const sideWingW = rW2 - sW2;
    // Seamless single extruded ring-with-hole in exact CCW outer / CW hole (x, -z) order wrapped with orient()
    const putHollowRoofLayer = (mat, y0, h, inset = 0) => {
      const uA = roofU0 + inset, uB = roofU1 - inset;
      const vA = -(rW2 - inset), vB = (rW2 - inset);
      const outerPoly = [fr.P(uA, vB), fr.P(uB, vB), fr.P(uB, vA), fr.P(uA, vA)];
      const holePoly  = [fr.P(-sL2, -sW2), fr.P(sL2, -sW2), fr.P(sL2, sW2), fr.P(-sL2, sW2)];
      LMK.put(mat, ext(orient([outerPoly, holePoly]), y0, y0 + h), fid);
    };
    // Dark charcoal ribbed overhanging soffit (y = 3.48..3.66 m)
    putHollowRoofLayer(matCharcoal, 3.48, 0.18, 0.0);
    // Crisp transverse dark soffit ribs under cantilevered eaves
    const nRibs = Math.max(12, Math.round(roofL / 3.1));
    for (let r = 0; r <= nRibs; r++) {
      const ru = roofU0 + 0.4 + (r / nRibs) * (roofL - 0.8);
      if (Math.abs(ru) < sL2) {
        for (const sd of [-1, 1]) {
          DET.put(matDarkSlate, box(fr, ru, sd * (sW2 + sideWingW * 0.5), 3.44, 0.14, 0.08, sideWingW - 0.2), fid);
        }
      } else {
        DET.put(matDarkSlate, box(fr, ru, 0, 3.44, 0.14, 0.08, roofW - 0.2), fid);
      }
    }
    // 5-tier inward-tapering beveled off-white architectural fascia (origami roofline in Image 2 & 3!)
    const bevelSteps = 5;
    for (let k = 0; k < bevelSteps; k++) {
      const y0 = 3.66 + k * 0.20;
      const ins = k * 0.16;
      putHollowRoofLayer(k === bevelSteps - 1 ? matPureWhite : matOffWhite, y0, 0.21, ins);
    }
    // Crisp raised white skylight well curb + dark interior reveal + warm skylight cove glow
    for (const sd of [-1, 1]) {
      LMK.put(matPureWhite, box(fr, 0, sd * (sW2 + 0.16), 4.66, skyL + 0.64, 0.22, 0.32), fid);
      LMK.put(matCharcoal,  box(fr, 0, sd * (sW2 + 0.05), 3.56, skyL + 0.08, 1.12, 0.10), fid);
      DET.put(matWarmLed,   box(fr, 0, sd * (sW2 + 0.02), 3.52, skyL - 0.30, 0.08, 0.10), fid);
    }
    for (const su of [-1, 1]) {
      LMK.put(matPureWhite, box(fr, su * (sL2 + 0.16), 0, 4.66, 0.32, 0.22, skyW + 0.04), fid);
      LMK.put(matCharcoal,  box(fr, su * (sL2 + 0.05), 0, 3.56, 0.10, 1.12, skyW + 0.08), fid);
    }
    // Matte-black bistro terrace tables under SUGBK-facing overhang
    for (const duT of [-13.5, -9.0, -4.5, 4.5, 9.0, 13.5]) {
      putBistroSet(fr, duT, sSign * (hW + 0.65), 0.06, fid);
    }
    // 3D Architectural Signage: ON YOUR RIGHT facing Jl. Lkr. Gelora / SUGBK & free NW short end!
    {
      const [sx1, sz1] = fr.P(roofMidU, sSign * (rW2 - 0.26));
      put3DText(LMK, matCharcoal, 'ON YOUR RIGHT', sx1, 3.92, sz1, sSign * fr.v[0], sSign * fr.v[1], 0.58, 0.14, fid, 0.10, 0.04);
      const nwU = nwSign < 0 ? (roofU0 + 0.26) : (roofU1 - 0.26);
      const [sx2, sz2] = fr.P(nwU, 0);
      put3DText(LMK, matCharcoal, 'ON YOUR RIGHT', sx2, 3.92, sz2, nwSign * fr.u[0], nwSign * fr.u[1], 0.50, 0.14, fid, 0.10, 0.04);
    }
  });

  /* 2) LOCKER PLAZA TENGGARA GBK (w755282386 — 3-Bay Ribbed Translucent Runner Hub, 1:1 Image 1!) */
  addDet('w755282386', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    // Grounded concrete runner plinth terrace
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 0.4, 0.34 - PLINTH_EMBED_Y, W + 0.4), fid);
    LMK.put(matCharcoal,  box(fr, 0, 0, 0.32, L + 0.5, 0.06, W + 0.5), fid);
    // Dark charcoal steel columns framing the 3 longitudinal roof bays
    const colUs = [-hL + 0.5, -hL * 0.33, hL * 0.33, hL - 0.5];
    const colVs = [-hW + 0.5, 0, hW - 0.5];
    for (const cu of colUs) for (const cv of colVs) {
      LMK.put(matCharcoal, box(fr, cu, cv, 0.34, 0.26, 3.65, 0.26), fid);
    }
    // Recessed central shower/restroom timber-slat & charcoal core (recess >= 2.2 m under canopy!)
    const coreL = L * 0.58, coreW = W * 0.46;
    LMK.put(matDarkSlate, box(fr, 0, 0, 0.34, coreL, 3.25, coreW), fid);
    for (const sd of [-1, 1]) {
      // Vertical warm teak ventilation slats on shower core
      const nSlats = Math.max(8, Math.round(coreL / 0.85));
      for (let s = 0; s < nSlats; s++) {
        const su = -coreL * 0.46 + (s / Math.max(1, nSlats - 1)) * (coreL * 0.92);
        DET.put(matTeak, box(fr, su, sd * (coreW * 0.5 + 0.08), 0.55, 0.14, 2.85, 0.12), fid);
      }
      // Smart-Locker Cubby Banks (PopBox red/white on one side, PaxelBox purple/white on opposite side!)
      const lkrMat = sd > 0 ? matGbkRed : matPaxelPurp;
      DET.put(lkrMat,       box(fr, -coreL * 0.18, sd * (coreW * 0.5 + 0.38), 0.34, 4.6, 2.15, 0.58), fid);
      DET.put(matPureWhite, box(fr, -coreL * 0.18, sd * (coreW * 0.5 + 0.68), 0.52, 4.3, 1.75, 0.06), fid);
      DET.put(matWarmLed,   box(fr, -coreL * 0.18, sd * (coreW * 0.5 + 0.44), 2.55, 4.4, 0.08, 0.16), fid);
    }
    // 3-Bay Ribbed Translucent Polycarbonate & Standing-Seam Steel Roof (1:1 Satellite Image 1!)
    const bayW = (W + 1.2) / 3;
    for (let b = 0; b < 3; b++) {
      const bv = -(W + 1.2) * 0.5 + (b + 0.5) * bayW;
      LMK.put(matPolyCarb, box(fr, 0, bv, 3.96, L + 1.4, 0.14, bayW - 0.24), fid);
      LMK.put(matCharcoal, box(fr, 0, bv - bayW * 0.5 + 0.10, 3.88, L + 1.5, 0.26, 0.20), fid);
      // Transverse ribbed purlin lines visible from aerial view
      const nPurl = Math.max(8, Math.round(L / 1.8));
      for (let p = 0; p <= nPurl; p++) {
        const pu = -(hL + 0.6) + (p / nPurl) * (L + 1.2);
        DET.put(matDarkSlate, box(fr, pu, bv, 4.08, 0.10, 0.09, bayW - 0.28), fid);
      }
    }
    LMK.put(matCharcoal, box(fr, 0, (W + 1.2) * 0.5 - 0.10, 3.88, L + 1.5, 0.26, 0.20), fid);
    // Warm overhead runner canopy lighting + stainless bike racks + stretching benches
    for (const cv of [-hW * 0.68, hW * 0.68]) {
      DET.put(matWarmLed, box(fr, 0, cv, 3.84, L - 2.0, 0.08, 0.16), fid);
    }
    putBikeRack(fr, hL - 2.4, hW - 1.2, 0.34, 6, fid);
    putBench(fr, -hL + 2.8, hW - 1.2, 0.34, 2.6, false, fid);
    putBench(fr,  hL - 2.8, -hW + 1.2, 0.34, 2.6, false, fid);
    // 3D Fascia Sign
    const [sx, sz] = fr.P(0, hW + 0.62);
    put3DText(LMK, matPureWhite, 'LOCKER PLAZA TENGGARA', sx, 3.94, sz, fr.v[0], fr.v[1], 0.34, 0.10, fid, 0.08, 0.04);
  });

  /* ============================================================================
     CLUSTER B — PLAZA TIMUR, STADION AKUATIK WEST & PARKIR TIMUR (4 BUILDINGS)
     ============================================================================ */

  /* 3) Paviliun Plaza Timur & Kridaloka Selatan (w403720931) */
  addDet('w403720931', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.4, 0.38 - PLINTH_EMBED_Y, W + 1.4), fid);
    // Recessed glazed shell + teak louver bays (recess >= 0.65 m)
    LMK.put(matCream,     box(fr, 0, 0, 0.38, L - 1.4, 4.2, W - 1.4), fid);
    LMK.put(matDarkGlass, box(fr, 0, 0, 0.95, L - 1.22, 2.65, W - 1.22), fid);
    // Perimeter architectural concrete colonnade piers + teak louver accents
    for (const sd of [-1, 1]) {
      const nB = Math.max(5, Math.round(L / 3.8));
      for (let i = 0; i <= nB; i++) {
        const du = -(hL - 0.35) + (i / nB) * (L - 0.7);
        LMK.put(matOffWhite, box(fr, du, sd * (hW - 0.30), 0.38, 0.48, 4.22, 0.48), fid);
      }
      for (let s = -2; s <= 2; s++) {
        DET.put(matTeak, box(fr, s * 1.1, sd * (hW - 0.42), 0.55, 0.16, 3.6, 0.18), fid);
      }
      DET.put(matWarmLed, box(fr, 0, sd * (hW + 0.12), 4.44, L - 1.2, 0.09, 0.16), fid);
    }
    // Cantilevered flat slab roof + hollow capped parapet + screened rooftop HVAC
    LMK.put(matOffWhite, box(fr, 0, 0, 4.52, L + 1.8, 0.24, W + 1.8), fid);
    putCappedParapet(fr, L + 0.2, W + 0.2, 4.74, 0.68, matCream, matOffWhite, fid);
    putHvacUnit(fr, -2.5, 0, 4.78, 2.8, 1.8, 1.0, fid);
    putHvacUnit(fr,  2.5, 0, 4.78, 2.4, 1.6, 0.9, fid);
    for (const du of [-5.5, 0, 5.5]) putBench(fr, du, hW + 0.45, 0.38, 2.2, false, fid);
  });

  /* 4) Mushola Taman Kridaloka & Akuatik GBK (w403722793 — VERIFIED POI!) */
  addDet('w403722793', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    // Elevated granite wudhu & entry veranda plinth
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.6, 0.42 - PLINTH_EMBED_Y, W + 1.6), fid);
    // Recessed prayer hall core with teak doors + dark tinted glazing
    LMK.put(matOffWhite,  box(fr, 0, 0, 0.42, L - 2.0, 3.9, W - 1.8), fid);
    LMK.put(matCafeGlass, box(fr, 0, 0, 1.0,  L - 1.82, 2.4, W - 1.62), fid);
    LMK.put(matTeak,      box(fr, 0, -(hW - 0.85), 0.42, 3.2, 2.6, 0.24), fid);
    // Crisp perforated white concrete roster screen bays & verandah piers
    const nB = Math.max(6, Math.round(L / 3.4));
    for (const sd of [-1, 1]) {
      for (let i = 0; i <= nB; i++) {
        const du = -(hL - 0.3) + (i / nB) * (L - 0.6);
        LMK.put(matPureWhite, box(fr, du, sd * (hW - 0.25), 0.42, 0.38, 3.92, 0.38), fid);
      }
      // Horizontal roster louver strips flanking the prayer hall
      for (let r = 0; r < 5; r++) {
        DET.put(matPureWhite, box(fr, 0, sd * (hW - 0.35), 1.05 + r * 0.48, L - 3.6, 0.14, 0.16), fid);
      }
      DET.put(matWarmLed, box(fr, 0, sd * (hW + 0.15), 4.24, L - 1.5, 0.08, 0.14), fid);
    }
    // Overhanging flat off-white roof + clerestory lantern skylight with warm glow
    LMK.put(matPureWhite, box(fr, 0, 0, 4.30, L + 2.2, 0.28, W + 2.2), fid);
    putCappedParapet(fr, L + 0.4, W + 0.4, 4.56, 0.48, matOffWhite, matPureWhite, fid);
    LMK.put(matInteriorWm, box(fr, 0, 0, 4.62, L * 0.38, 0.72, W * 0.36), fid);
    LMK.put(matCharcoal,   box(fr, 0, 0, 5.34, L * 0.44, 0.16, W * 0.42), fid);
    const [sx, sz] = fr.P(0, hW + 1.12);
    put3DText(LMK, matBronze, 'MUSHOLA', sx, 4.34, sz, fr.v[0], fr.v[1], 0.42, 0.10, fid, 0.10, 0.04);
  });

  /* 5) Paviliun Kridaloka Utara GBK (w755282385) */
  addDet('w755282385', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.0, 0.36 - PLINTH_EMBED_Y, W + 1.0), fid);
    LMK.put(matCream,     box(fr, 0, 0, 0.36, L - 1.2, 3.9, W - 1.2), fid);
    LMK.put(matDarkGlass, box(fr, 0, 0, 0.92, L - 1.04, 2.35, W - 1.04), fid);
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      LMK.put(matOffWhite, box(fr, su * (hL - 0.3), sv * (hW - 0.3), 0.36, 0.46, 3.92, 0.46), fid);
    }
    for (let k = -3; k <= 3; k++) {
      DET.put(matTeak, box(fr, k * 1.15, hW - 0.35, 0.55, 0.16, 3.4, 0.18), fid);
    }
    LMK.put(matOffWhite, box(fr, 0, 0, 4.24, L + 1.4, 0.24, W + 1.4), fid);
    putCappedParapet(fr, L + 0.1, W + 0.1, 4.46, 0.55, matCream, matOffWhite, fid);
    putHvacUnit(fr, 0, 0, 4.50, 2.2, 1.5, 0.85, fid);
    putBench(fr, 0, -(hW + 0.32), 0.36, 2.8, false, fid);
  });

  /* 6) Selasar / Shelter Parkir Timur & Akuatik (w1314070488) */
  addDet('w1314070488', ({ fid, ring }) => {
    const { fr, L, W, hL } = rectFromRing(ring, frame);
    const spanW = Math.max(2.6, W);
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 0.8, 0.22 - PLINTH_EMBED_Y, spanW + 0.8), fid);
    const nPosts = Math.max(4, Math.round(L / 3.4));
    for (let i = 0; i <= nPosts; i++) {
      const du = -(hL - 0.4) + (i / nPosts) * (L - 0.8);
      LMK.put(matCharcoal, box(fr, du, -spanW * 0.28, 0.22, 0.18, 3.15, 0.18), fid);
      LMK.put(matCharcoal, box(fr, du, 0, 3.30, 0.16, 0.16, spanW + 0.6), fid);
    }
    LMK.put(matPolyCarb, box(fr, 0, 0, 3.44, L + 1.0, 0.12, spanW + 0.8), fid);
    LMK.put(matCharcoal, box(fr, 0, spanW * 0.42, 3.38, L + 1.1, 0.20, 0.14), fid);
    DET.put(matWarmLed,  box(fr, 0, 0, 3.28, L - 1.0, 0.07, 0.14), fid);
    for (const du of [-L * 0.28, L * 0.28]) putBench(fr, du, -0.35, 0.22, 2.4, false, fid);
  });

  /* ============================================================================
     CLUSTER C — PLAZA UTARA, LAPANGAN PANAHAN, ABC, HOKI & PINTU 10 (7 BUILDINGS)
     ============================================================================ */

  /* 7) Tribun & Galeri Selatan Lapangan Panahan / Plaza Utara GBK (w754516399 — 64.7 m!) */
  addDet('w754516399', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.6, 0.46 - PLINTH_EMBED_Y, W + 2.4), fid);
    // North-facing tiered archery viewer terrace steps
    for (let s = 0; s < 3; s++) {
      LMK.put(matGraniteDk, box(fr, 0, -(hW + 0.45 + s * 0.55), 0.10, L - 2.0, 0.36 - s * 0.10, 0.56), fid);
    }
    // Recessed dark-framed gallery & ticketing core (recess >= 0.72 m)
    LMK.put(matOffWhite,  box(fr, 0, 0.2, 0.46, L - 2.0, 4.15, W - 1.8), fid);
    LMK.put(matDarkGlass, box(fr, 0, 0.2, 1.05, L - 1.82, 2.65, W - 1.62), fid);
    // 12-bay rhythmic exposed white & charcoal structural colonnade
    const nBays = 12;
    for (let i = 0; i <= nBays; i++) {
      const du = -(hL - 0.5) + (i / nBays) * (L - 1.0);
      for (const sd of [-1, 1]) {
        LMK.put(matPureWhite, box(fr, du, sd * (hW - 0.25), 0.46, 0.44, 4.28, 0.44), fid);
      }
      DET.put(matCharcoal, box(fr, du, 0, 4.66, 0.24, 0.22, W + 2.4), fid);
    }
    // Standing-seam light-grey cantilevered canopy roof + raised ribs
    LMK.put(matSteelSilv, box(fr, 0, 0, 4.84, L + 2.6, 0.24, W + 3.0), fid);
    LMK.put(matCharcoal,  box(fr, 0, 0, 5.06, L + 2.7, 0.14, W + 3.1), fid);
    for (let r = 0; r <= 24; r++) {
      const ru = -(hL + 1.1) + (r / 24) * (L + 2.2);
      DET.put(matPureWhite, box(fr, ru, 0, 5.18, 0.10, 0.08, W + 2.8), fid);
    }
    for (const sd of [-1, 1]) {
      DET.put(matWarmLed, box(fr, 0, sd * (hW + 0.55), 4.76, L - 2.0, 0.09, 0.18), fid);
    }
    // 3D Signage facing Plaza Utara South
    const [sx, sz] = fr.P(0, hW + 1.56);
    put3DText(LMK, matPureWhite, 'LAPANGAN PANAHAN GBK', sx, 4.86, sz, fr.v[0], fr.v[1], 0.56, 0.14, fid, 0.10, 0.04);
  });

  /* 8 & 9) Twin Symmetrical PaxelBox C060 & C061 / Lapangan ABC Changing Pavilions (w403720957 & w403720943) */
  for (const [abcId, paxelCode] of [['w403720957', 'PAXELBOX C060'], ['w403720943', 'PAXELBOX C061']]) {
    addDet(abcId, ({ fid, ring }) => {
      const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
      LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.2, 0.36 - PLINTH_EMBED_Y, W + 1.4), fid);
      // Recessed locker/changing core + double-sided covered colonnade veranda
      LMK.put(matCream,     box(fr, 0, 0, 0.36, L - 1.6, 3.85, Math.max(3.2, W - 2.0)), fid);
      LMK.put(matDarkGlass, box(fr, 0, 0, 1.05, L - 1.42, 2.25, Math.max(3.38, W - 1.82)), fid);
      const nB = Math.max(8, Math.round(L / 4.2));
      for (const sd of [-1, 1]) {
        for (let i = 0; i <= nB; i++) {
          const du = -(hL - 0.35) + (i / nB) * (L - 0.7);
          LMK.put(matOffWhite, box(fr, du, sd * (hW - 0.24), 0.36, 0.36, 3.92, 0.36), fid);
        }
        // Vertical warm teak louver bands + PaxelBox smart-locker alcove
        for (let s = -4; s <= 4; s++) {
          DET.put(matTeak, box(fr, s * 1.4, sd * (hW - 0.85), 0.55, 0.14, 3.2, 0.16), fid);
        }
        DET.put(matWarmLed, box(fr, 0, sd * (hW + 0.15), 4.18, L - 1.6, 0.08, 0.14), fid);
      }
      // PaxelBox purple/white smart-locker terminal bay facing pitch
      DET.put(matPaxelPurp, box(fr, L * 0.25, hW - 0.72, 0.36, 4.2, 2.1, 0.56), fid);
      DET.put(matPureWhite, box(fr, L * 0.25, hW - 0.42, 0.52, 3.9, 1.72, 0.06), fid);
      // Flat overhanging roof + capped parapet + rooftop HVAC
      LMK.put(matOffWhite, box(fr, 0, 0, 4.24, L + 1.8, 0.24, W + 2.0), fid);
      putCappedParapet(fr, L + 0.2, W + 0.2, 4.46, 0.58, matCream, matOffWhite, fid);
      putHvacUnit(fr, -L * 0.22, 0, 4.50, 2.2, 1.4, 0.85, fid);
      putHvacUnit(fr,  L * 0.22, 0, 4.50, 2.2, 1.4, 0.85, fid);
      const [sx, sz] = fr.P(0, hW + 1.02);
      put3DText(LMK, matCharcoal, paxelCode, sx, 4.26, sz, fr.v[0], fr.v[1], 0.36, 0.10, fid, 0.08, 0.04);
    });
  }

  /* 10) Clubhouse & Manajemen Lapangan Hoki GBK (w554816259) */
  addDet('w554816259', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.4, 0.42 - PLINTH_EMBED_Y, W + 1.4), fid);
    // Light-tan / warm-grey FIH hockey clubhouse with recessed observation glass facing blue pitch
    LMK.put(matWarmTan,   box(fr, 0, 0, 0.42, L - 1.2, 4.6, W - 1.2), fid);
    LMK.put(matDarkGlass, box(fr, 0, 0, 1.15, L - 1.02, 2.85, W - 1.02), fid);
    for (const sd of [-1, 1]) {
      for (let i = 0; i <= 5; i++) {
        const du = -(hL - 0.35) + (i / 5) * (L - 0.7);
        LMK.put(matOffWhite, box(fr, du, sd * (hW - 0.28), 0.42, 0.44, 4.65, 0.44), fid);
      }
      DET.put(matWarmLed, box(fr, 0, sd * (hW + 0.14), 4.94, L - 1.4, 0.08, 0.16), fid);
    }
    LMK.put(matOffWhite, box(fr, 0, 0, 5.00, L + 1.6, 0.26, W + 1.6), fid);
    putCappedParapet(fr, L + 0.2, W + 0.2, 5.24, 0.62, matWarmTan, matOffWhite, fid);
    putHvacUnit(fr, 0, 0, 5.28, 2.8, 1.8, 0.95, fid);
    const [sx, sz] = fr.P(0, hW + 0.84);
    put3DText(LMK, matCharcoal, 'LAPANGAN HOKI GBK', sx, 5.04, sz, fr.v[0], fr.v[1], 0.44, 0.12, fid, 0.08, 0.04);
  });

  /* 11) Musholla GBK Utara & Paviliun Gateball (w1487319442) */
  addDet('w1487319442', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.2, 0.38 - PLINTH_EMBED_Y, W + 1.2), fid);
    LMK.put(matCream,     box(fr, 0, 0, 0.38, L - 1.6, 3.9, W - 1.6), fid);
    LMK.put(matCafeGlass, box(fr, 0, 0, 1.0,  L - 1.42, 2.35, W - 1.42), fid);
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      LMK.put(matPureWhite, box(fr, su * (hL - 0.3), sv * (hW - 0.3), 0.38, 0.46, 3.94, 0.46), fid);
    }
    for (const sd of [-1, 1]) {
      for (let r = 0; r < 5; r++) {
        DET.put(matPureWhite, box(fr, 0, sd * (hW - 0.35), 1.0 + r * 0.48, L - 3.2, 0.14, 0.16), fid);
        DET.put(matPureWhite, box(fr, sd * (hL - 0.35), 0, 1.0 + r * 0.48, 0.16, 0.14, W - 3.2), fid);
      }
    }
    LMK.put(matPureWhite,  box(fr, 0, 0, 4.28, L + 1.8, 0.26, W + 1.8), fid);
    putCappedParapet(fr, L + 0.2, W + 0.2, 4.52, 0.48, matCream, matPureWhite, fid);
    LMK.put(matInteriorWm, box(fr, 0, 0, 4.58, L * 0.36, 0.72, W * 0.36), fid);
    LMK.put(matCharcoal,   box(fr, 0, 0, 5.30, L * 0.44, 0.16, W * 0.44), fid);
  });

  /* 12) Kanopi & Gerbang Utama Pintu 10 GBK (w1475004334 — Curved Red Monument Wall + Canopy!) */
  addDet('w1475004334', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    // Granite gate plaza apron
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 2.4, 0.24 - PLINTH_EMBED_Y, W + 2.0), fid);
    // 6 sculpted dark-charcoal steel portal piers supporting the wide cantilevered gate canopy
    for (const su of [-hL + 1.2, 0, hL - 1.2]) {
      for (const sv of [-hW * 0.46, hW * 0.46]) {
        LMK.put(matCharcoal, box(fr, su, sv, 0.24, 0.56, 4.55, 0.56), fid);
      }
    }
    // Central recessed silver/dark-grey security & ticket booths + pedestrian turnstile island
    LMK.put(matDarkSlate, box(fr, 0, 0, 0.24, 3.8, 2.75, 5.2), fid);
    LMK.put(matCafeGlass, box(fr, 0, 0, 1.15, 3.92, 1.35, 4.0), fid);
    LMK.put(matSteelSilv, box(fr, 0, 0, 2.98, 4.4, 0.22, 5.8), fid);
    // Vehicle boom barriers on both entry & exit lanes
    for (const su of [-1, 1]) {
      DET.put(matGbkRed,    box(fr, su * 2.2, 0, 0.24, 0.38, 1.05, 0.38), fid);
      DET.put(matPureWhite, box(fr, su * 4.2, 0, 0.96, 3.8, 0.10, 0.10), fid);
      DET.put(matGbkRed,    box(fr, su * 4.2, 0, 0.96, 1.4, 0.12, 0.12), fid);
    }
    // Tapered dark-charcoal & crisp white cantilevered steel roof canopy (y = 4.75..5.45 m)
    LMK.put(matCharcoal,  box(fr, 0, 0, 4.72, L + 2.0, 0.28, W + 1.8), fid);
    LMK.put(matPureWhite, box(fr, 0, 0, 4.98, L + 2.4, 0.38, W + 2.2), fid);
    LMK.put(matGbkRed,    box(fr, 0, -(hW + 1.12), 5.00, L + 2.4, 0.34, 0.14), fid);
    DET.put(matWarmLed,   box(fr, 0, 0, 4.68, L - 1.0, 0.09, W * 0.65), fid);
    // ICONIC CURVED VIBRANT-RED ENTRANCE MONUMENT WALL along Jl. Gerbang Pemuda (VERIFIED!)
    const segs = 5;
    for (let k = 0; k < segs; k++) {
      const t = (k / (segs - 1)) - 0.5;
      const du = t * 14.5;
      const dv = -(hW + 2.35) + t * t * 2.6;
      const fm = frame(...fr.P(du, dv), fr.a + t * 0.32);
      LMK.put(matGraniteDk, box(fm, 0, 0, PLINTH_EMBED_Y, 3.2, 0.55 - PLINTH_EMBED_Y, 0.86), fid);
      LMK.put(matGbkRed,    box(fm, 0, 0, 0.52, 3.15, 2.35, 0.52), fid);
      LMK.put(matPureWhite, box(fm, 0, 0, 2.86, 3.22, 0.14, 0.58), fid);
    }
    // Bold White 3D Raised Lettering on Pintu 10 Red Monument & Canopy Fascia
    const [mx, mz] = fr.P(0, -(hW + 2.65));
    put3DText(LMK, matPureWhite, 'PINTU 10', mx, 1.55, mz, -fr.v[0], -fr.v[1], 0.72, 0.14, fid, 0.10, 0.04);
    put3DText(LMK, matPureWhite, 'GELORA BUNG KARNO', mx, 0.88, mz, -fr.v[0], -fr.v[1], 0.36, 0.10, fid, 0.08, 0.04);
  });

  /* 13) Pos Keamanan & Layanan Pintu 10 GBK (w403720933) */
  addDet('w403720933', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.0, 0.36 - PLINTH_EMBED_Y, W + 1.0), fid);
    LMK.put(matDarkSlate, box(fr, 0, 0, 0.36, L - 1.0, 3.65, W - 1.0), fid);
    LMK.put(matCafeGlass, box(fr, 0, 0, 1.05, L - 0.82, 2.15, W - 0.82), fid);
    for (const su of [-1, 1]) for (const sv of [-1, 1]) {
      LMK.put(matPureWhite, box(fr, su * (hL - 0.25), sv * (hW - 0.25), 0.36, 0.42, 3.68, 0.42), fid);
    }
    LMK.put(matPureWhite, box(fr, 0, 0, 4.00, L + 1.6, 0.28, W + 1.6), fid);
    LMK.put(matGbkRed,    box(fr, 0, -(hW + 0.82), 4.02, L + 1.6, 0.24, 0.10), fid);
    putCappedParapet(fr, L, W, 4.26, 0.45, matDarkSlate, matPureWhite, fid);
    DET.put(matWarmLed, box(fr, 0, -(hW + 0.20), 3.94, L - 1.0, 0.08, 0.14), fid);
  });

  /* ============================================================================
     CLUSTER D — PLAZA BARAT: FOOD COURT GBK & OUTDOOR PERGOLA (2 BUILDINGS)
     ============================================================================ */

  /* 14) Food Court GBK, Kantin Bude Koni & PaxelBox C63 (w403720944 — 41.7 m!) */
  addDet('w403720944', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.4, 0.38 - PLINTH_EMBED_Y, W + 1.4), fid);
    // Recessed food stall counter wall + warm glowing menu headers (recess >= 0.65 m)
    LMK.put(matCream,     box(fr, 0, 0, 0.38, L - 1.4, 4.15, W - 1.4), fid);
    LMK.put(matCafeGlass, box(fr, 0, 0, 1.05, L - 1.22, 2.35, W - 1.22), fid);
    const nStalls = 8;
    for (let i = 0; i <= nStalls; i++) {
      const du = -(hL - 0.35) + (i / nStalls) * (L - 0.7);
      for (const sd of [-1, 1]) {
        LMK.put(matCharcoal, box(fr, du, sd * (hW - 0.25), 0.38, 0.34, 4.20, 0.34), fid);
      }
      if (i < nStalls) {
        const mu = du + (L - 0.7) / (nStalls * 2);
        DET.put(matWarmLed,   box(fr, mu, hW - 0.58, 3.25, 3.2, 0.28, 0.14), fid);
        DET.put(matSteelSilv, box(fr, mu, hW - 0.52, 0.38, 3.4, 0.98, 0.54), fid);
      }
    }
    // PaxelBox C63 smart-locker bay at north end
    DET.put(matPaxelPurp, box(fr, -hL + 2.8, hW - 0.35, 0.38, 3.8, 2.1, 0.54), fid);
    DET.put(matPureWhite, box(fr, -hL + 2.8, hW - 0.06, 0.52, 3.5, 1.72, 0.06), fid);
    // Two-zone flat roof matching 20z satellite: North half (du < 0) with aligned HVAC/exhaust units, South half clean deck
    LMK.put(matOffWhite, box(fr, 0, 0, 4.52, L + 1.6, 0.26, W + 1.6), fid);
    putCappedParapet(fr, L + 0.2, W + 0.2, 4.76, 0.68, matCream, matOffWhite, fid);
    for (let k = 0; k < 5; k++) {
      putHvacUnit(fr, -hL + 3.8 + k * 3.8, 0, 4.80, 2.1, 1.6, 0.92, fid);
    }
    // 3D Signage facing Plaza Barat
    const [sx, sz] = fr.P(0, hW + 0.84);
    put3DText(LMK, matCharcoal, 'FOOD COURT GBK', sx, 4.56, sz, fr.v[0], fr.v[1], 0.52, 0.12, fid, 0.10, 0.04);
  });

  /* 15) Pergola Makan Outdoor Plaza Barat GBK (w754512459 — Dark Charcoal Louvered Pergola!) */
  addDet('w754512459', ({ fid, ring }) => {
    const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
    // Light granite outdoor dining patio deck
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.6, 0.28 - PLINTH_EMBED_Y, W + 1.8), fid);
    // Slim dark-charcoal steel portal frames + overhead slatted shade louvers
    const nBays = Math.max(8, Math.round(L / 4.0));
    for (let i = 0; i <= nBays; i++) {
      const du = -(hL - 0.35) + (i / nBays) * (L - 0.7);
      for (const sd of [-1, 1]) {
        LMK.put(matCharcoal, box(fr, du, sd * (hW - 0.25), 0.28, 0.22, 3.65, 0.22), fid);
      }
      LMK.put(matCharcoal, box(fr, du, 0, 3.82, 0.18, 0.22, W + 0.6), fid);
    }
    // Longitudinal dark perimeter fascia rails + dense louvered trellis slats
    for (const sd of [-1, 1]) {
      LMK.put(matCharcoal, box(fr, 0, sd * (hW + 0.18), 3.80, L + 1.0, 0.28, 0.18), fid);
      DET.put(matWarmLed,  box(fr, 0, sd * (hW - 0.65), 3.74, L - 1.2, 0.07, 0.10), fid);
    }
    const nSlats = Math.max(18, Math.round(L / 1.15));
    for (let s = 0; s <= nSlats; s++) {
      const su = -hL + (s / nSlats) * L;
      DET.put(matDarkSlate, box(fr, su, 0, 3.96, 0.14, 0.12, W + 0.2), fid);
    }
    // Timber communal dining tables & benches + edge planters
    const nTbl = Math.max(6, Math.round(L / 5.2));
    for (let t = 0; t < nTbl; t++) {
      const tu = -(hL - 2.6) + (t / Math.max(1, nTbl - 1)) * (L - 5.2);
      DET.put(matTeak, box(fr, tu, 0, 1.00, 2.4, 0.08, 1.05), fid);
      DET.put(matCharcoal, box(fr, tu - 0.9, 0, 0.28, 0.09, 0.72, 0.88), fid);
      DET.put(matCharcoal, box(fr, tu + 0.9, 0, 0.28, 0.09, 0.72, 0.88), fid);
      putBench(fr, tu, -0.95, 0.28, 2.2, false, fid);
      putBench(fr, tu,  0.95, 0.28, 2.2, false, fid);
    }
  });

  /* ============================================================================
     CLUSTER E — PLAZA SELATAN & MASJID AL-BINA PRECINCT (3 BUILDINGS)
     ============================================================================ */

  /* 16 & 17) Twin Plaza Selatan Pavilions (w403720951 West & w403720934 East) */
  for (const psId of ['w403720951', 'w403720934']) {
    addDet(psId, ({ fid, ring }) => {
      const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
      LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.2, 0.36 - PLINTH_EMBED_Y, W + 1.2), fid);
      // Recessed glazed body + crisp white structural piers
      LMK.put(matOffWhite,  box(fr, 0, 0, 0.36, L - 1.1, 3.35, W - 1.1), fid);
      LMK.put(matCafeGlass, box(fr, 0, 0, 0.95, L - 0.92, 2.15, W - 0.92), fid);
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        LMK.put(matPureWhite, box(fr, su * (hL - 0.24), sv * (hW - 0.24), 0.36, 0.42, 3.42, 0.42), fid);
      }
      // Crisp white cantilevered entrance awning + warm soffit light
      LMK.put(matPureWhite, box(fr, 0, 0, 3.55, L + 1.8, 0.22, W + 1.8), fid);
      DET.put(matWarmLed,   box(fr, 0, 0, 3.48, L + 0.6, 0.08, W + 0.6), fid);
      // Closed dark-charcoal hipped pitched roof (VERIFIED 20z satellite!)
      LMK.put(matCharcoal, box(fr, 0, 0, 3.74, L + 0.8, 0.14, W + 0.8), fid);
      LMK.put(matDarkSlate, hipRect(fr, 0, 0, L + 0.7, W + 0.7, 3.84, 5.25), fid);
    });
  }

  /* 18) Paviliun Kubah Plaza Selatan / Tengah Senja Kopi (w755282390 — Octagonal Dome Pavilion!) */
  addDet('w755282390', ({ fid, ring }) => {
    const { fr, cx, cz, L, W } = rectFromRing(ring, frame);
    const R = Math.min(L, W) * 0.56;
    // Paved granite courtyard apron
    LMK.put(matGraniteLt, cyl(cx, cz, PLINTH_EMBED_Y, 0.38 - PLINTH_EMBED_Y, R + 3.2, R + 3.2, 8), fid);
    // Octagonal recessed glass cafe core + 8 white structural perimeter piers
    LMK.put(matCafeGlass, cyl(cx, cz, 0.38, 3.35, R * 0.76, R * 0.76, 8), fid);
    LMK.put(matInteriorWm, cyl(cx, cz, 0.42, 3.10, R * 0.56, R * 0.56, 8), fid);
    for (let k = 0; k < 8; k++) {
      const a = fr.a + (k / 8) * Math.PI * 2;
      const px = cx + Math.cos(a) * (R * 0.96), pz = cz + Math.sin(a) * (R * 0.96);
      LMK.put(matPureWhite, cyl(px, pz, 0.38, 3.45, 0.22, 0.22, 6), fid);
    }
    // Radiating crisp white cantilevered wing canopies (4 orthogonal wings)
    for (let k = 0; k < 4; k++) {
      const fw = frame(cx, cz, fr.a + k * Math.PI * 0.5);
      LMK.put(matPureWhite, box(fw, R * 0.95, 0, 3.74, R * 1.15, 0.22, 3.6), fid);
      DET.put(matWarmLed,   box(fw, R * 0.95, 0, 3.68, R * 0.85, 0.07, 2.8), fid);
    }
    // Central dark-charcoal dome / cupola + lantern finial (VERIFIED 20z satellite!)
    LMK.put(matCharcoal, cyl(cx, cz, 3.88, 0.55, R * 0.88, R * 0.82, 8), fid);
    const gDome = new THREE.SphereGeometry(R * 0.78, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52);
    gDome.translate(cx, 4.35, cz);
    LMK.put(matDarkSlate, gDome, fid);
    LMK.put(matBronze, cyl(cx, cz, 4.35 + R * 0.74, 0.65, 0.14, 0.05, 8), fid);
    // Tengah Senja outdoor bistro tables around granite courtyard
    for (let k = 0; k < 6; k++) {
      const a = fr.a + (k / 6) * Math.PI * 2 + 0.3;
      putBistroSet(frame(cx, cz, a), R + 1.45, 0, 0.38, fid);
    }
  });

  /* ============================================================================
     CLUSTER F — HUTAN KOTA ADJACENT PAVILIONS & SUDIRMAN PERIMETER (4 BUILDINGS)
     ============================================================================ */

  /* 19 & 20) Langit Senayan Twin Steel-and-Glass Pavilions (w754513775 East & w493628799 West) */
  for (const [lsId, showSign] of [['w754513775', true], ['w493628799', false]]) {
    addDet(lsId, ({ fid, ring }) => {
      const { fr, L, W, hL, hW } = rectFromRing(ring, frame);
      // Elevated dark-teak & andesite viewing deck overlooking Hutan Kota lawn
      LMK.put(matGraniteDk, box(fr, 0, 0, PLINTH_EMBED_Y, L + 2.8, 0.42 - PLINTH_EMBED_Y, W + 3.2), fid);
      LMK.put(matTeak,      box(fr, 0, 0, 0.40, L + 2.4, 0.10, W + 2.8), fid);
      // Contemporary dark-charcoal structural steel H-frame + full-height clear glass dining room
      LMK.put(matCafeGlass,  box(fr, 0, 0, 0.50, L - 0.9, 3.45, W - 0.9), fid);
      LMK.put(matInteriorWm, box(fr, 0, 0, 0.55, L - 2.6, 3.15, W - 2.4), fid);
      const nB = Math.max(3, Math.round(L / 3.4));
      for (const sd of [-1, 1]) {
        for (let i = 0; i <= nB; i++) {
          const du = -(hL - 0.2) + (i / nB) * (L - 0.4);
          LMK.put(matCharcoal, box(fr, du, sd * (hW - 0.2), 0.50, 0.22, 3.55, 0.22), fid);
        }
        // Slim deck balustrade rail along terrace edge
        DET.put(matCharcoal, box(fr, 0, sd * (hW + 1.32), 1.38, L + 2.2, 0.08, 0.08), fid);
        for (let p = -2; p <= 2; p++) {
          DET.put(matCharcoal, box(fr, p * (L * 0.24), sd * (hW + 1.32), 0.50, 0.07, 0.90, 0.07), fid);
        }
        // Warm amber under-eave / string lighting
        DET.put(matWarmLed, box(fr, 0, sd * (hW + 0.55), 3.92, L + 0.6, 0.09, 0.14), fid);
      }
      // Wide overhanging flat dark-slate architectural roof
      LMK.put(matCharcoal,  box(fr, 0, 0, 4.00, L + 2.4, 0.28, W + 2.4), fid);
      LMK.put(matDarkSlate, box(fr, 0, 0, 4.26, L + 1.8, 0.20, W + 1.8), fid);
      // Outdoor deck bistro sets
      for (const du of [-L * 0.26, L * 0.26]) putBistroSet(fr, du, hW + 0.72, 0.50, fid);
      if (showSign) {
        const [sx, sz] = fr.P(0, hW + 1.24);
        put3DText(LMK, matPureWhite, 'LANGIT SENAYAN', sx, 4.04, sz, fr.v[0], fr.v[1], 0.36, 0.10, fid, 0.08, 0.04);
      }
    });
  }

  /* 21) Kios Loker Padu & Layanan Hutan Kota GBK (w493628797) */
  addDet('w493628797', ({ fid, ring }) => {
    const { fr, L, W, hW } = rectFromRing(ring, frame);
    LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, L + 1.2, 0.26 - PLINTH_EMBED_Y, W + 1.2), fid);
    LMK.put(matOffWhite,  box(fr, 0, 0, 0.26, L - 0.6, 2.95, W - 0.6), fid);
    LMK.put(matCafeGlass, box(fr, 0, 0, 0.95, L - 0.44, 1.55, W - 0.44), fid);
    DET.put(matGbkRed,    box(fr, 0, hW - 0.12, 0.36, Math.max(1.8, L - 1.4), 1.85, 0.32), fid);
    LMK.put(matCharcoal,  box(fr, 0, 0, 3.22, L + 1.4, 0.26, W + 1.4), fid);
    DET.put(matWarmLed,   box(fr, 0, hW + 0.22, 3.16, L + 0.4, 0.07, 0.12), fid);
  });

  /* 22) Gardu Listrik PLN SN 94 (w496025649 — Clean Architectural Utility Substation) */
  addDet('w496025649', ({ fid, ring }) => {
    const { fr, L, W, hW } = rectFromRing(ring, frame);
    LMK.put(matGraniteDk, box(fr, 0, 0, PLINTH_EMBED_Y, L + 0.6, 0.42 - PLINTH_EMBED_Y, W + 0.6), fid);
    LMK.put(matGraniteLt, box(fr, 0, 0, 0.42, L - 0.3, 3.55, W - 0.3), fid);
    // Yellow safety band + recessed dark-steel transformer louver doors + rain hood
    LMK.put(matSafetyYel, box(fr, 0, 0, 0.62, L - 0.20, 0.22, W - 0.20), fid);
    for (const sd of [-1, 1]) {
      DET.put(matCharcoal, box(fr, 0, sd * (hW - 0.10), 0.92, L * 0.56, 2.25, 0.16), fid);
      for (let lv = 0; lv < 5; lv++) {
        DET.put(matSteelSilv, box(fr, 0, sd * (hW - 0.01), 1.15 + lv * 0.38, L * 0.48, 0.09, 0.08), fid);
      }
      LMK.put(matDarkSlate, box(fr, 0, sd * (hW + 0.25), 3.30, L * 0.66, 0.16, 0.68), fid);
    }
    putCappedParapet(fr, L, W, 3.94, 0.48, matGraniteLt, matDarkSlate, fid);
  });

  /* ============================================================================
     PRECINCT ENVIRONMENT, PLAZAS, SPORTS FIELDS, PARKIR TIMUR & ALL 12 GATES
     ============================================================================ */
  const fidEnv = addFeat('m', { id: 'gbk_precinct_env', n: 'Kawasan Gelora Bung Karno (Plasa, Gerbang Pintu 1-12 & Fasilitas Olahraga)', t: 'park', h: 12 }, [-2582, 4015], 32);

  /* A) ASIAN GAMES 2018 CAULDRON & CIRCULAR REFLECTING FOUNTAIN (Plaza Tenggara, -2562, 4056) */
  {
    const cx = -2562.0, cz = 4056.0;
    if (safePoint(cx, cz, 12.0)) {
      // Tiered granite circular plaza + reflecting pool basin (strictly monotonic Y -> zero z-fighting!)
      LMK.put(matGraniteLt, cyl(cx, cz, PLINTH_EMBED_Y, 0.22 - PLINTH_EMBED_Y, 9.6, 9.6, 28), fidEnv);
      LMK.put(matGraniteDk, cyl(cx, cz, 0.20, 0.32, 7.4, 7.2, 28), fidEnv);
      LMK.put(matWater,     cyl(cx, cz, 0.26, 0.18, 6.75, 6.75, 28), fidEnv);
      // Central sculptural pedestal + multi-ring Asian Games Cauldron (charcoal + vibrant red flame crown)
      LMK.put(matCharcoal,  cyl(cx, cz, 0.38, 3.6, 2.2, 1.35, 16), fidEnv);
      LMK.put(matGbkRed,    cyl(cx, cz, 3.95, 2.8, 1.45, 2.55, 16), fidEnv);
      LMK.put(matCharcoal,  cyl(cx, cz, 6.72, 0.65, 2.65, 2.35, 16), fidEnv);
      LMK.put(matWarmLed,   cyl(cx, cz, 7.22, 0.45, 1.95, 1.45, 14), fidEnv);
      // Curved granite seating blocks & 4 modern black park lamps around the Cauldron court
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.25;
        const fx = cx + Math.cos(a) * 10.6, fz = cz + Math.sin(a) * 10.6;
        putBench(frame(fx, fz, a + Math.PI * 0.5), 0, 0, 0.08, 2.8, false, fidEnv);
        if (k % 2 === 0) putParkLamp(cx + Math.cos(a + 0.35) * 11.4, cz + Math.sin(a + 0.35) * 11.4, 4.8, fidEnv);
      }
    }
    // Plaza Tenggara manicured perimeter park lamps & runner benches along On Your Right / Locker
    for (const [lx, lz] of [
      [-2618, 3976], [-2606, 4028], [-2574, 4034], [-2545, 4002],
      [-2538, 3972], [-2556, 3966], [-2586, 3966], [-2536, 4046],
    ]) {
      putParkLamp(lx, lz, 4.5, fidEnv);
    }
    for (const [tx, tz, sp] of [
      [-2542, 3982, 11], [-2534, 4018, 13], [-2582, 4066, 11],
      [-2606, 4044, 3],  [-2538, 4074, 11], [-2552, 4082, 13],
    ]) {
      putSafeTree(tx, tz, sp, 0.88);
    }
  }

  /* B) PLAZA TIMUR CEREMONIAL AXIS (x = -2565..-2365, z = 3868 — 10 Circular Tree Planter Courts!) */
  {
    const zAxis = 3868.0;
    // Formal E-W alternating light-grey & charcoal granite bands flanked by warm terracotta aprons
    const segs = 10, xStart = -2562.0, xEnd = -2368.0, stepX = (xEnd - xStart) / segs;
    const fAx = frame((xStart + xEnd) * 0.5, zAxis, 0);
    // Warm terracotta outer border aprons (y = 0.04..0.11 m)
    for (const sd of [-1, 1]) {
      LMK.put(matTerraStone, box(fAx, 0, sd * 14.5, 0.04, xEnd - xStart, 0.07, 5.2), fidEnv);
    }
    // Alternating granite paving bands (y = 0.08..0.15 m -> strictly above terracotta!)
    for (let i = 0; i < segs; i++) {
      const mx = xStart + (i + 0.5) * stepX;
      LMK.put(i % 2 === 0 ? matGraniteLt : matGraniteDk, box(frame(mx, zAxis, 0), 0, 0, 0.08, stepX - 0.12, 0.07, 23.6), fidEnv);
    }
    // Twin symmetrical shallow granite reflecting pools cleanly flanking the central Jalan Plaza Timur footpath!
    const poolX = -2524.0;
    for (const sd of [-1, 1]) {
      const pz = zAxis + sd * 5.1;
      LMK.put(matGraniteDk, box(frame(poolX, pz, 0), 0, 0, 0.15, 22.0, 0.26, 3.6), fidEnv);
      LMK.put(matWater,     box(frame(poolX, pz, 0), 0, 0, 0.25, 20.6, 0.13, 2.4), fidEnv);
    }
    // 2 symmetrical rows of 5 circular tree/grass planter courts (10 total — VERIFIED satellite!)
    for (let i = 0; i < 5; i++) {
      const px = -2542.0 + i * 34.0;
      for (const sd of [-1, 1]) {
        const pz = zAxis + sd * 10.2;
        LMK.put(matGraniteLt, cyl(px, pz, 0.14, 0.32, 3.25, 3.25, 16), fidEnv);
        LMK.put(matTurfA,     cyl(px, pz, 0.22, 0.22, 2.75, 2.75, 16), fidEnv);
        putSafeTree(px, pz, i % 2 === 0 ? 11 : 13, 0.82);
        putParkLamp(px + 14.0, zAxis + sd * 11.4, 4.8, fidEnv);
      }
    }
    // 2 modular Rombong F&B kiosks on Plaza Timur South edge (VERIFIED Rombong 7 & 8!)
    for (const rx of [-2468.0, -2446.0]) {
      const rz = 3896.5;
      if (!hitsPublicRoad(rx, rz, 2.5)) {
        const fR = frame(rx, rz, 0);
        LMK.put(matGraniteLt, box(fR, 0, 0, PLINTH_EMBED_Y, 6.4, 0.24 - PLINTH_EMBED_Y, 4.2), fidEnv);
        LMK.put(matCharcoal,  box(fR, 0, 0, 0.24, 5.2, 2.75, 3.0), fidEnv);
        LMK.put(matTeak,      box(fR, 0, -1.52, 0.28, 4.4, 1.05, 0.24), fidEnv);
        LMK.put(matWarmLed,   box(fR, 0, -1.55, 2.48, 4.2, 0.14, 0.14), fidEnv);
        LMK.put(matGbkRed,    box(fR, 0, 0, 3.00, 6.2, 0.24, 4.0), fidEnv);
      }
    }
  }

  /* C) REAL PARKIR TIMUR SENAYAN (w403720910 North & w403720911 South — Replacing Broken Akuatik Overlap!) */
  {
    const parkAreas = [
      { id: 'w403720910', cols: 5, rows: 11, spU: 16.5, spV: 17.5 },
      { id: 'w403720911', cols: 5, rows: 9,  spU: 16.5, spV: 17.5 },
    ];
    // Exclusion rects around Semanggi Quadrant's Solar Pavilions (w754964547/48) & Food Court (w1564878580)
    const avoidP = (x, z) => (
      (x > -2265 && x < -2135 && z > 3560 && z < 3630) ||
      (x > -2265 && x < -2135 && z > 3820 && z < 3910) ||
      (x > -2160 && x < -2085 && z > 3530 && z < 3640)
    );
    for (const pa of parkAreas) {
      const rec = findArea(pa.id);
      if (!rec || !rec.r) continue;
      const rg = orient([pts2(rec.r[0])])[0];
      const { fr, L, W } = rectFromRing(rg, frame);
      const useCols = Math.max(3, Math.min(pa.cols, Math.floor((L - 16) / pa.spU)));
      const useRows = Math.max(4, Math.min(pa.rows, Math.floor((W - 18) / pa.spV)));
      for (let r = 0; r < useRows; r++) {
        const dv = (r - (useRows - 1) * 0.5) * pa.spV;
        for (let c = 0; c < useCols; c++) {
          const du = (c - (useCols - 1) * 0.5) * pa.spU;
          const [ix, iz] = fr.P(du, dv);
          if (!pointInPoly(ix, iz, rg) || avoidP(ix, iz) || hitsPublicRoad(ix, iz, 3.2)) continue;
          // Landscaped median island segment
          LMK.put(matGraniteLt, box(fr, du, dv, 0.04, pa.spU - 2.4, 0.20, 1.7), fidEnv);
          if ((r + c) % 2 === 0) putSafeTree(ix, iz, 11, 0.82);
          if (c % 2 === 1 && r % 2 === 0) putFloodMast(ix, iz, 11.5, fr.a, fidEnv);
          // Parked cars cleanly aligned along bay edge (strictly inside polygon & off roads!)
          for (let k = -1; k <= 1; k++) {
            if (((r * 5 + c * 3 + k + 9) % 4) === 0) continue;
            const [cxP, czP] = fr.P(du + k * 3.1, dv + 4.2);
            if (!pointInPoly(cxP, czP, rg) || avoidP(cxP, czP) || hitsPublicRoad(cxP, czP, 2.2)) continue;
            const cMat = (r + c + k) % 3 === 0 ? matCarA : ((r + c + k) % 3 === 1 ? matCarB : matCarC);
            DET.put(cMat, box(fr, du + k * 3.1, dv + 4.2, 0.14, 1.82, 1.38, 4.20), fidEnv);
            DET.put(matDarkGlass, box(fr, du + k * 3.1, dv + 4.2, 0.96, 1.56, 0.48, 2.15), fidEnv);
          }
        }
      }
      // Parking security/payment booth at west entrance of each Parkir Timur zone
      const [bx, bz] = fr.P(-L * 0.42, 0);
      if (pointInPoly(bx, bz, rg) && !hitsPublicRoad(bx, bz, 2.0)) {
        const fb = frame(bx, bz, fr.a);
        LMK.put(matDarkSlate, box(fb, 0, 0, PLINTH_EMBED_Y, 3.2, 2.6 - PLINTH_EMBED_Y, 2.4), fidEnv);
        LMK.put(matCafeGlass, box(fb, 0, 0, 1.05, 3.3, 1.1, 1.8), fidEnv);
        LMK.put(matGbkRed,    box(fb, 0, 0, 2.58, 3.8, 0.22, 3.0), fidEnv);
      }
    }
  }

  /* D) REAL OSM NORTH SPORTS FIELDS: LAPANGAN PANAHAN, LAPANGAN SEPAK BOLA A & 4 BASKETBALL COURTS */
  // D1) Lapangan Panahan Archery Range (w29026803)
  {
    const rec = findArea('w29026803');
    if (rec && rec.r) {
      const rg = orient([pts2(rec.r[0])])[0];
      const { fr, L, W } = rectFromRing(rg, frame);
      const pL = Math.min(94, L - 6), pW = Math.min(82, W - 10);
      LMK.put(matTurfA, box(fr, 0, 0, 0.14, pL, 0.06, pW), fidEnv);
      // Alternating mown archery lawn stripes
      for (let s = 0; s < 8; s += 2) {
        LMK.put(matTurfB, box(fr, -pL * 0.5 + (s + 0.5) * (pL / 8), 0, 0.18, pL / 8, 0.04, pW - 0.5), fidEnv);
      }
      // Distance lines (30 m, 50 m, 70 m) & shooting line
      for (const dvL of [-pW * 0.32, -pW * 0.08, pW * 0.14, pW * 0.36]) {
        LMK.put(matPureWhite, box(fr, 0, dvL, 0.23, pL - 4.0, 0.03, 0.24), fidEnv);
      }
      // 12 Colorful Archery Target Butts (timber A-frames + white/blue/red/yellow bullseye faces) at north berm
      const nTgt = 12;
      for (let t = 0; t < nTgt; t++) {
        const du = -pL * 0.42 + (t / (nTgt - 1)) * (pL * 0.84);
        const dv = -pW * 0.40;
        DET.put(matTeak,      box(fr, du, dv - 0.35, 0.22, 0.95, 1.45, 0.45), fidEnv);
        DET.put(matPureWhite, box(fr, du, dv, 0.72, 1.22, 1.22, 0.18), fidEnv);
        DET.put(matCourtBlue, box(fr, du, dv + 0.07, 0.86, 0.92, 0.92, 0.06), fidEnv);
        DET.put(matGbkRed,    box(fr, du, dv + 0.10, 1.00, 0.62, 0.62, 0.05), fidEnv);
        DET.put(matSafetyYel, box(fr, du, dv + 0.13, 1.14, 0.32, 0.32, 0.04), fidEnv);
      }
      // Covered white-steel Archers' Shooting Line Canopy along south end
      const shV = pW * 0.42;
      LMK.put(matGraniteLt, box(fr, 0, shV, 0.20, pL * 0.86, 0.14, 4.2), fidEnv);
      for (let p = 0; p <= 8; p++) {
        const pu = -pL * 0.41 + (p / 8) * (pL * 0.82);
        LMK.put(matCharcoal, box(fr, pu, shV + 1.4, 0.32, 0.16, 3.1, 0.16), fidEnv);
      }
      LMK.put(matPureWhite, box(fr, 0, shV + 0.2, 3.38, pL * 0.88, 0.16, 4.6), fidEnv);
      // 4 Floodlight masts outside archery field
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        putFloodMast(...fr.P(su * (pL * 0.5 + 3.0), sv * (pW * 0.5 + 2.5)), 20.0, fr.a, fidEnv);
      }
    }
  }

  // D2) Lapangan Sepak Bola A (w403720906 — Completing GBK Lapangan ABC!)
  {
    const rec = findArea('w403720906');
    if (rec && rec.r) {
      const rg = orient([pts2(rec.r[0])])[0];
      const { fr, cx, cz, L, W } = rectFromRing(rg, frame);
      const pL = Math.min(100, L - 5), pW = Math.min(65, W - 5);
      LMK.put(matTurfA, box(fr, 0, 0, 0.16, pL + 3.0, 0.06, pW + 3.0), fidEnv);
      for (let s = 0; s < 9; s += 2) {
        LMK.put(matTurfB, box(fr, -pL * 0.5 + (s + 0.5) * (pL / 9), 0, 0.20, pL / 9, 0.04, pW), fidEnv);
      }
      LMK.put(matPureWhite, box(fr, 0, 0, 0.245, 0.32, 0.03, pW), fidEnv);
      LMK.put(matPureWhite, new THREE.TorusGeometry(8.5, 0.18, 6, 24).rotateX(Math.PI * 0.5).translate(cx, 0.26, cz), fidEnv);
      for (const sd of [-1, 1]) {
        LMK.put(matPureWhite, box(fr, sd * (pL * 0.5), 0, 0.245, 0.32, 0.03, pW), fidEnv);
        LMK.put(matPureWhite, box(fr, 0, sd * (pW * 0.5), 0.245, pL, 0.03, 0.32), fidEnv);
        LMK.put(matPureWhite, box(fr, sd * (pL * 0.5 - 14.0), 0, 0.245, 0.28, 0.03, 33.0), fidEnv);
        // 3D White Soccer Goals
        const gU = sd * (pL * 0.5);
        for (const sv of [-3.65, 3.65]) {
          const [gx, gz] = fr.P(gU, sv);
          LMK.put(matPureWhite, cyl(gx, gz, 0.24, 2.44, 0.07, 0.07, 6), fidEnv);
        }
        LMK.put(matPureWhite, box(fr, gU, 0, 2.66, 0.14, 0.14, 7.42), fidEnv);
        putFloodMast(...fr.P(sd * (pL * 0.42),  pW * 0.5 + 3.2), 21.0, fr.a, fidEnv);
        putFloodMast(...fr.P(sd * (pL * 0.42), -pW * 0.5 - 3.2), 21.0, fr.a + Math.PI, fidEnv);
      }
    }
  }

  // D3) 4 Real OSM Outdoor Basketball Courts (Lapangan Basket A, B, C, D: w403720900..w755282361)
  for (const bId of ['w403720900', 'w403720901', 'w403720902', 'w755282361']) {
    const rec = findArea(bId);
    if (!rec || !rec.r) continue;
    const rg = orient([pts2(rec.r[0])])[0];
    const { fr, cx, cz, L, W } = rectFromRing(rg, frame);
    const cL = Math.min(28.0, L - 4.0), cW = Math.min(15.0, W - 4.0);
    // Terracotta outer court apron + vibrant GBK blue playing floor (strictly separated Y!)
    LMK.put(matTerraStone, box(fr, 0, 0, 0.12, L - 0.6, 0.06, W - 0.6), fidEnv);
    LMK.put(matCourtBlue,  box(fr, 0, 0, 0.18, cL, 0.05, cW), fidEnv);
    // Crisp white court boundary, center line, center circle & key lanes
    LMK.put(matPureWhite, box(fr, 0, 0, 0.235, 0.18, 0.03, cW), fidEnv);
    LMK.put(matPureWhite, new THREE.TorusGeometry(1.85, 0.10, 6, 18).rotateX(Math.PI * 0.5).translate(cx, 0.245, cz), fidEnv);
    for (const sd of [-1, 1]) {
      LMK.put(matPureWhite, box(fr, sd * (cL * 0.5), 0, 0.235, 0.18, 0.03, cW), fidEnv);
      LMK.put(matPureWhite, box(fr, 0, sd * (cW * 0.5), 0.235, cL, 0.03, 0.18), fidEnv);
      LMK.put(matTerraStone, box(fr, sd * (cL * 0.5 - 2.9), 0, 0.21, 5.8, 0.03, 4.9), fidEnv);
      // 3D Cantilevered Basketball Hoop Stand + Clear Glass Backboard + Orange Rim
      const [px, pz] = fr.P(sd * (cL * 0.5 + 1.15), 0);
      DET.put(matCharcoal,  cyl(px, pz, 0.18, 3.35, 0.10, 0.09, 6), fidEnv);
      DET.put(matCharcoal,  box(fr, sd * (cL * 0.5 + 0.45), 0, 3.25, 1.45, 0.12, 0.12), fidEnv);
      DET.put(matPolyCarb,  box(fr, sd * (cL * 0.5 - 0.18), 0, 2.92, 0.08, 1.05, 1.80), fidEnv);
      DET.put(matGbkRed,    box(fr, sd * (cL * 0.5 - 0.52), 0, 3.04, 0.52, 0.07, 0.52), fidEnv);
      putParkLamp(...fr.P(sd * (cL * 0.5 + 1.4), cW * 0.5 + 1.6), 7.5, fidEnv);
    }
    putBench(fr, 0, cW * 0.5 + 1.6, 0.18, 3.8, false, fidEnv);
  }

  // D4) Real OSM External Outdoor Tennis Courts (Plaza Barat w1487319432 & w1487319433; Center Court r20307851 owned cleanly by gbk-venues-detail.js!)
  for (const tId of ['w1487319432', 'w1487319433']) {
    const rec = findArea(tId);
    if (!rec || !rec.r) continue;
    const rg = orient([pts2(rec.r[0])])[0];
    const { fr, L, W } = rectFromRing(rg, frame);
    const cL = Math.min(23.8, L - 1.5), cW = Math.min(11.0, W - 1.2);
    LMK.put(matCourtGrn,  box(fr, 0, 0, 0.12, L - 0.4, 0.06, W - 0.4), fidEnv);
    LMK.put(matCourtBlue, box(fr, 0, 0, 0.18, cL, 0.05, cW), fidEnv);
    for (const sd of [-1, 1]) {
      LMK.put(matPureWhite, box(fr, sd * (cL * 0.5), 0, 0.235, 0.14, 0.03, cW), fidEnv);
      LMK.put(matPureWhite, box(fr, 0, sd * (cW * 0.5), 0.235, cL, 0.03, 0.14), fidEnv);
    }
    // 3D Center Net & Posts
    for (const sv of [-1, 1]) {
      const [nx, nz] = fr.P(0, sv * (cW * 0.5 + 0.55));
      DET.put(matCharcoal, cyl(nx, nz, 0.20, 1.07, 0.05, 0.05, 6), fidEnv);
    }
    DET.put(matPureWhite, box(fr, 0, 0, 1.18, 0.06, 0.08, cW + 1.1), fidEnv);
    DET.put(matDarkSlate, box(fr, 0, 0, 0.26, 0.04, 0.92, cW + 0.9), fidEnv);
  }

  // D5) Lapangan Latihan Sepak Bola GBK (`w1561538022` — East of Stadion Madya, replacing raw empty green patch!)
  {
    const rec = findArea('w1561538022');
    if (rec && rec.r) {
      const rg = orient([pts2(rec.r[0])])[0];
      const { fr, cx, cz, L, W } = rectFromRing(rg, frame);
      const pL = Math.min(98.0, L - 6.0), pW = Math.min(58.0, W - 5.0);
      // Clean granite verge framing the pitch + striped FIFA Zoysia turf
      LMK.put(matGraniteLt, box(fr, 0, 0, 0.08, pL + 6.5, 0.07, pW + 6.5), fidEnv);
      LMK.put(matTurfA,     box(fr, 0, 0, 0.15, pL + 2.4, 0.06, pW + 2.4), fidEnv);
      for (let s = 0; s < 9; s += 2) {
        LMK.put(matTurfB, box(fr, -pL * 0.5 + (s + 0.5) * (pL / 9), 0, 0.21, pL / 9, 0.035, pW), fidEnv);
      }
      LMK.put(matPureWhite, box(fr, 0, 0, 0.25, 0.28, 0.03, pW), fidEnv);
      LMK.put(matPureWhite, new THREE.TorusGeometry(8.2, 0.16, 6, 24).rotateX(Math.PI * 0.5).translate(cx, 0.265, cz), fidEnv);
      for (const sd of [-1, 1]) {
        LMK.put(matPureWhite, box(fr, sd * (pL * 0.5), 0, 0.25, 0.28, 0.03, pW), fidEnv);
        LMK.put(matPureWhite, box(fr, 0, sd * (pW * 0.5), 0.25, pL, 0.03, 0.28), fidEnv);
        LMK.put(matPureWhite, box(fr, sd * (pL * 0.5 - 14.0), 0, 0.25, 0.24, 0.03, 32.0), fidEnv);
        const gU = sd * (pL * 0.5);
        for (const sv of [-3.6, 3.6]) {
          const [gx, gz] = fr.P(gU, sv);
          LMK.put(matPureWhite, cyl(gx, gz, 0.24, 2.44, 0.065, 0.065, 6), fidEnv);
        }
        LMK.put(matPureWhite, box(fr, gU, 0, 2.66, 0.13, 0.13, 7.35), fidEnv);
        // Covered player bench shelter on west touchline
        LMK.put(matCharcoal,  box(fr, sd * 14.0, -(pW * 0.5 + 2.2), 0.16, 6.2, 2.05, 1.6), fidEnv);
        LMK.put(matPureWhite, box(fr, sd * 14.0, -(pW * 0.5 + 2.1), 2.20, 6.5, 0.14, 1.9), fidEnv);
        putFloodMast(...fr.P(sd * (pL * 0.44),  pW * 0.5 + 3.2), 19.0, fr.a, fidEnv);
        putFloodMast(...fr.P(sd * (pL * 0.44), -pW * 0.5 - 3.2), 19.0, fr.a + Math.PI, fidEnv);
      }
    }
  }

  // D6) AUTHENTIC PLAZA BARAT GBK (`x = -3055..-2920, z = 3855..3905` — Radiating Circular Patterned Plaza + Royal Palms!)
  {
    const pbX = -2988.0, pbZ = 3876.0;
    if (safePoint(pbX, pbZ, 26.0)) {
      // Wide clean granite plaza base eliminating muddy grey void between Tennis Indoor, Tennis Outdoor & SUGBK West!
      LMK.put(matGraniteLt, box(frame(-2985.0, 3874.0, 0), 0, 0, 0.04, 118.0, 0.08, 44.0), fidEnv);
      // Signature radiating concentric circular terracotta/charcoal/light-grey stone medallion (VERIFIED!)
      LMK.put(matTerraStone, cyl(pbX, pbZ, 0.11, 0.06, 18.5, 18.5, 32), fidEnv);
      LMK.put(matGraniteDk,  cyl(pbX, pbZ, 0.15, 0.05, 14.2, 14.2, 32), fidEnv);
      LMK.put(matGraniteLt,  cyl(pbX, pbZ, 0.19, 0.05, 9.6,  9.6,  32), fidEnv);
      LMK.put(matTerraStone, cyl(pbX, pbZ, 0.23, 0.05, 4.4,  4.4,  24), fidEnv);
      // Curved granite planter arcs + royal palm avenues flanking Plaza Barat axis!
      for (const sd of [-1, 1]) {
        for (let k = -3; k <= 3; k++) {
          const px = pbX + k * 14.5, pz = pbZ + sd * 17.5;
          if (!safePoint(px, pz, 5.0) || hitsPublicRoad(px, pz, 2.0)) continue;
          LMK.put(matGraniteLt, cyl(px, pz, 0.12, 0.36, 2.35, 2.35, 14), fidEnv);
          LMK.put(matTurfA,     cyl(px, pz, 0.24, 0.22, 1.95, 1.95, 14), fidEnv);
          putSafeTree(px, pz, 8, 0.92);
          putShrub(px + 0.9, pz, 0.65, 0.42);
        }
        // Curved concrete runner benches & tall dark-grey flared Plaza floodlight masts
        for (const bx of [-3032.0, -3008.0, -2966.0, -2942.0]) {
          if (safePoint(bx, pbZ + sd * 13.5, 4.0) && !hitsPublicRoad(bx, pbZ + sd * 13.5, 1.6)) {
            putBench(frame(bx, pbZ + sd * 13.5, 0), 0, 0, 0.12, 3.0, false, fidEnv);
            putParkLamp(bx + 4.5, pbZ + sd * 14.2, 5.4, fidEnv);
          }
        }
      }
      // 4 Tall Dark-Grey Flared Plaza Barat Floodlight Masts
      for (const [fx, fz] of [[-3038, 3862], [-3038, 3890], [-2942, 3862], [-2942, 3890]]) {
        putFloodMast(fx, fz, 13.5, 0, fidEnv);
      }
      // Clean Plaza Barat South Granite Promenade linking Tennis Indoor SE, Food Court (w403720944), Pergola (w754512459) & Outdoor Courts (eliminates dark muddy shadow gap!)
      const pbSouthPads = [
        [-2945.0, 3964.0, 28.0, 34.0, 0],
        [-2936.0, 3998.0, 34.0, 32.0, 0],
        [-2928.0, 4026.0, 44.0, 26.0, 0],
      ];
      for (const [px, pz, pw, pd, pa] of pbSouthPads) {
        if (safePoint(px, pz, 14.0)) {
          LMK.put(matGraniteLt, box(frame(px, pz, pa), 0, 0, 0.04, pw, 0.08, pd), fidEnv);
        }
      }
      for (const [bx, bz] of [[-2958, 3976], [-2956, 3996], [-2914, 3982], [-2918, 4004], [-2948, 4018]]) {
        if (safePoint(bx, bz, 4.0) && !hitsPublicRoad(bx, bz, 1.8)) {
          LMK.put(matGraniteLt, cyl(bx, bz, 0.08, 0.34, 1.65, 1.65, 12), fidEnv);
          LMK.put(matHedge,     cyl(bx, bz, 0.36, 0.38, 1.35, 1.20, 12), fidEnv);
          putParkLamp(bx + 2.2, bz, 4.2, fidEnv);
        }
      }
    }
  }

  // D7) Baseball West & Akuatik East only (the native parking pass owns both south lots) + BATTING CENTER (w403720888) + SOUTH HELIPAD (w496025715)
  {
    for (const lotId of ['w754512458', 'w403720836']) {
      const rec = findArea(lotId);
      if (!rec || !rec.r) continue;
      const rg = orient([pts2(rec.r[0])])[0];
      const { fr, L, W } = rectFromRing(rg, frame);
      const spU = 15.0, spV = 16.5;
      const cols = Math.max(2, Math.min(5, Math.floor((L - 10) / spU)));
      const rows = Math.max(2, Math.min(5, Math.floor((W - 10) / spV)));
      for (let r = 0; r < rows; r++) {
        const dv = (r - (rows - 1) * 0.5) * spV;
        for (let c = 0; c < cols; c++) {
          const du = (c - (cols - 1) * 0.5) * spU;
          const [ix, iz] = fr.P(du, dv);
          if (!pointInPoly(ix, iz, rg) || hitsPublicRoad(ix, iz, 2.8) || !safePoint(ix, iz, 4.0)) continue;
          // Curved-end concrete parking island (rounded cylinder caps at both ends!)
          LMK.put(matGraniteLt, box(fr, du, dv, 0.04, spU - 3.6, 0.20, 1.6), fidEnv);
          for (const cap of [-1, 1]) {
            const [cxE, czE] = fr.P(du + cap * ((spU - 3.6) * 0.5), dv);
            LMK.put(matGraniteLt, cyl(cxE, czE, 0.04, 0.20, 0.80, 0.80, 10), fidEnv);
          }
          if ((r + c) % 2 === 0) putSafeTree(ix, iz, 11, 0.80);
          if (c % 2 === 0) putParkLamp(ix + 1.2, iz, 7.2, fidEnv);
          for (let k = -1; k <= 1; k++) {
            if (((r * 3 + c * 5 + k + 7) % 3) === 0) continue;
            const [pxC, pzC] = fr.P(du + k * 3.0, dv + 4.1);
            if (!pointInPoly(pxC, pzC, rg) || hitsPublicRoad(pxC, pzC, 2.2)) continue;
            const cMat = (r + c + k) % 3 === 0 ? matCarA : ((r + c + k) % 3 === 1 ? matCarB : matCarC);
            DET.put(cMat, box(fr, du + k * 3.0, dv + 4.1, 0.14, 1.80, 1.38, 4.15), fidEnv);
            DET.put(matDarkGlass, box(fr, du + k * 3.0, dv + 4.1, 0.95, 1.54, 0.46, 2.10), fidEnv);
          }
        }
      }
    }
    // GBK Batting Center (`w403720888`, -2568.5, 4382.8 — Grounded steel portal frame strictly inside polygon & clear of Softball road!)
    const batRec = findArea('w403720888');
    if (batRec && batRec.r) {
      const rg = orient([pts2(batRec.r[0])])[0];
      const inRg = safeInset(rg, 2.6) || rg;
      const { fr, L, W } = rectFromRing(inRg, frame);
      const bL = Math.max(12.0, Math.min(20.0, L - 3.5));
      const bW = Math.max(10.0, Math.min(16.0, W - 3.5));
      // Strict road clearance guard so ZERO roof or cage geometry overhangs the road north of Softball!
      let batClear = true;
      for (const su of [-0.5, 0, 0.5]) for (const sv of [-0.5, 0, 0.5]) {
        const [tx, tz] = fr.P(su * bL, sv * bW);
        if (hitsPublicRoad(tx, tz, 2.2) || !safePoint(tx, tz, 4.0)) { batClear = false; break; }
      }
      if (batClear) {
        LMK.put(matGraniteLt, box(fr, 0, 0, PLINTH_EMBED_Y, bL + 1.4, 0.22 - PLINTH_EMBED_Y, bW + 1.4), fidEnv);
        LMK.put(matTurfB,     box(fr, 0, 0, 0.18, bL, 0.08, bW), fidEnv);
        // Grounded steel batting-cage portal frames embedded to PLINTH_EMBED_Y
        for (let ln = -2; ln <= 2; ln++) {
          const dv = ln * (bW * 0.22);
          for (const pu of [-bL * 0.48, -bL * 0.16, bL * 0.16, bL * 0.48]) {
            const [px, pz] = fr.P(pu, dv);
            LMK.put(matCharcoal, cyl(px, pz, PLINTH_EMBED_Y, 3.85 - PLINTH_EMBED_Y, 0.11, 0.10, 6), fidEnv);
          }
          DET.put(matCharcoal, box(fr, 0, dv, 3.82, bL - 0.4, 0.12, 0.12), fidEnv);
        }
        // Properly column-supported hitting-bay shelter strictly over the rear hitting stalls!
        const shU = -bL * 0.34;
        LMK.put(matCharcoal, box(fr, shU - 1.8, 0, 0.22, 0.32, 3.65, bW), fidEnv);
        for (const sv of [-bW * 0.48, -bW * 0.16, bW * 0.16, bW * 0.48]) {
          const [cxS, czS] = fr.P(shU + 1.8, sv);
          LMK.put(matCharcoal, box(frame(cxS, czS, fr.a), 0, 0, PLINTH_EMBED_Y, 0.24, 3.85 - PLINTH_EMBED_Y, 0.24), fidEnv);
        }
        LMK.put(matDarkSlate, box(fr, shU, 0, 3.85, 4.2, 0.22, bW + 0.4), fidEnv);
        DET.put(matWarmLed,   box(fr, shU + 0.4, 0, 3.74, 0.16, 0.08, bW - 1.2), fidEnv);
      }
    }
    // GBK South Helipad / Multi-Purpose Concrete Apron (`w496025715`, -2800.5, 4344.0)
    const helRec = findArea('w496025715');
    if (helRec && helRec.r) {
      const rg = orient([pts2(helRec.r[0])])[0];
      const { fr, cx, cz } = rectFromRing(rg, frame);
      LMK.put(matGraniteDk, cyl(cx, cz, 0.08, 0.14, 18.0, 18.0, 24), fidEnv);
      LMK.put(matSafetyYel, new THREE.TorusGeometry(13.5, 0.35, 6, 32).rotateX(Math.PI * 0.5).translate(cx, 0.23, cz), fidEnv);
      // Crisp White 'H' Helipad Marking
      LMK.put(matPureWhite, box(fr, -3.2, 0, 0.23, 1.15, 0.04, 10.5), fidEnv);
      LMK.put(matPureWhite, box(fr,  3.2, 0, 0.23, 1.15, 0.04, 10.5), fidEnv);
      LMK.put(matPureWhite, box(fr,  0.0, 0, 0.23, 6.4,  0.04, 1.25), fidEnv);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const [bx, bz] = [cx + Math.cos(a) * 16.5, cz + Math.sin(a) * 16.5];
        DET.put(matWarmLed, cyl(bx, bz, 0.22, 0.38, 0.20, 0.16, 8), fidEnv);
      }
    }
  }

  /* E) RELOCATED TOKO KOPI TUKU - GBK SENAYAN (GBK City Park near Pintu 5: -2765, 4215 — Road-Cleared!) */
  {
    const tx = -2765.0, tz = 4215.0;
    if (safePoint(tx, tz, 8.0) && !hitsPublicRoad(tx, tz, 4.0)) {
      const fT = frame(tx, tz, -0.42);
      LMK.put(matGraniteLt, box(fT, 0, 0, PLINTH_EMBED_Y, 13.5, 0.28 - PLINTH_EMBED_Y, 9.6), fidEnv);
      LMK.put(matTeak,      box(fT, 0, 0, 0.26, 12.8, 0.08, 8.8), fidEnv);
      // Articulated warm cream & teak modern coffee kiosk
      LMK.put(matCream,     box(fT, -1.6, 0, 0.34, 7.6, 3.45, 5.4), fidEnv);
      LMK.put(matCafeGlass, box(fT,  2.15, 0, 0.95, 0.18, 2.25, 4.4), fidEnv);
      LMK.put(matInteriorWm, box(fT, -0.6, 0, 0.42, 4.8, 2.95, 4.2), fidEnv);
      LMK.put(matTeak,      box(fT, -1.2, 0, 3.78, 10.6, 0.28, 7.6), fidEnv);
      LMK.put(matCharcoal,  box(fT, -1.2, 0, 4.04, 10.8, 0.14, 7.8), fidEnv);
      DET.put(matWarmLed,   box(fT,  3.5, 0, 3.72, 0.14, 0.08, 6.8), fidEnv);
      for (const dv of [-2.4, 0, 2.4]) putBench(fT, 4.4, dv, 0.34, 1.9, true, fidEnv);
      const [sx, sz] = fT.P(4.25, 0);
      put3DText(LMK, matPureWhite, 'TOKO KOPI TUKU', sx, 3.82, sz, fT.u[0], fT.u[1], 0.36, 0.10, fidEnv, 0.08, 0.04);
    }
  }

  /* F) ALL 12 GBK PERIMETER ENTRANCE GATES (Pintu 1–Pintu 12 — Road-Cleared!) */
  const putGbkBladePylon = (x, z, yaw, numStr, fid) => {
    const fp = frame(x, z, yaw);
    // Tapered vibrant-red & brushed-white angled vertical wedge blade monolith (VERIFIED Pintu 5 & 7!)
    LMK.put(matGraniteDk, box(fp, 0, 0, PLINTH_EMBED_Y, 1.35, 0.44 - PLINTH_EMBED_Y, 2.65), fid);
    LMK.put(matPureWhite, box(fp, 0, -0.32, 0.44, 0.62, 5.75, 1.68), fid);
    LMK.put(matGbkRed,    box(fp, 0,  0.58, 0.44, 0.68, 5.95, 0.92), fid);
    LMK.put(matGbkRed,    box(fp, 0,  0.12, 5.25, 0.72, 1.15, 2.15), fid);
    DET.put(matWarmLed,   box(fp, 0.36, 0, 0.48, 0.08, 0.10, 2.2), fid);
    const [tx, tz] = fp.P(0.40, 0.12);
    put3DText(LMK, matPureWhite, 'GBK', tx, 5.56, tz, fp.u[0], fp.u[1], 0.44, 0.10, fid, 0.08, 0.04);
    put3DText(LMK, matGbkRed, numStr, tx, 2.85, tz, fp.u[0], fp.u[1], 0.64, 0.12, fid, 0.08, 0.04);
  };

  for (const g of GBK_GATES) {
    if (g.num === 5) {
      addGbkSouthWalks({ctx,findArea,pointInPoly,paint:matOffWhite,trim:matTerraStone,
        frame, emit:(mat,geo)=>LMK.put(mat,geo,fidEnv), box,cyl,ext,orient,
        walk:matGraniteLt,edge:matGraniteDk,steel:matCharcoal,putBench,putParkLamp,
        putSafeTree,putShrub,putGbkBladePylon,hitsPublicRoad,fid:fidEnv});
      continue;
    }
    if (!safePoint(g.cx, g.cz, 5.0)) continue;
    const fg = frame(g.cx, g.cz, g.yaw);
    if (g.kind === 'monument_canopy') {
      // Pintu 10 already built in full detail via w1475004334 & w403720933; add flanking blade pylon on east side!
      const [px, pz] = fg.P(-2.0, -14.5);
      if (!hitsPublicRoad(px, pz, 1.2)) putGbkBladePylon(px, pz, g.yaw + Math.PI, 'PINTU 10', fidEnv);
      continue;
    }
    if (g.kind === 'granite_towers') {
      // PINTU 6 (Plaza Sudirman GBK — Monumental Twin Stepped Granite Gate Towers + White Conical Tents!)
      LMK.put(matGraniteLt, box(fg, 0, 0, PLINTH_EMBED_Y, 18.0, 0.24 - PLINTH_EMBED_Y, 26.0), fidEnv);
      for (const sd of [-1, 1]) {
        const [tx, tz] = fg.P(0, sd * 9.2);
        if (hitsPublicRoad(tx, tz, 1.0)) continue;
        const ft = frame(tx, tz, g.yaw);
        // Stepped granite tower monolith (h = 7.8 m) with bronze relief band & crown
        LMK.put(matGraniteDk, box(ft, 0, 0, PLINTH_EMBED_Y, 4.4, 0.85 - PLINTH_EMBED_Y, 4.4), fidEnv);
        LMK.put(matGraniteLt, box(ft, 0, 0, 0.85, 3.8, 5.65, 3.8), fidEnv);
        LMK.put(matBronze,    box(ft, 0, 0, 3.45, 3.92, 1.45, 3.92), fidEnv);
        LMK.put(matGraniteDk, box(ft, 0, 0, 6.50, 4.2, 0.55, 4.2), fidEnv);
        LMK.put(matPureWhite, box(ft, 0, 0, 7.05, 3.2, 0.75, 3.2), fidEnv);
        DET.put(matWarmLed,   box(ft, 0, 0, 6.42, 4.0, 0.08, 4.0), fidEnv);
        // White conical tensile security tent flanking entry plaza
        const [cxT, czT] = fg.P(5.8, sd * 6.4);
        if (!hitsPublicRoad(cxT, czT, 1.0)) {
          for (const cu of [-1.6, 1.6]) for (const cv of [-1.6, 1.6]) {
            const [pxC, pzC] = frame(cxT, czT, g.yaw).P(cu, cv);
            DET.put(matSteelSilv, cyl(pxC, pzC, 0.22, 2.75, 0.06, 0.06, 6), fidEnv);
          }
          const gCone = new THREE.ConeGeometry(2.85, 1.65, 4);
          gCone.rotateY(Math.PI * 0.25 + fg.ry);
          gCone.translate(cxT, 3.78, czT);
          LMK.put(matPureWhite, gCone, fidEnv);
        }
      }
      const [sx6, sz6] = fg.P(-2.05, -9.2);
      put3DText(LMK, matGbkRed, 'PINTU 6', sx6, 5.2, sz6, -fg.u[0], -fg.u[1], 0.58, 0.12, fidEnv, 0.08, 0.04);
      continue;
    }

    // Standard, Major & Classic Portal Gates: place blade pylon + security booth strictly off drive lanes!
    let placedPylon = false;
    for (const sideV of [7.5, -7.5, 10.5, -10.5]) {
      const [px, pz] = fg.P(0, sideV);
      if (!hitsPublicRoad(px, pz, 1.4) && safePoint(px, pz, 4.0)) {
        putGbkBladePylon(px, pz, g.yaw + Math.PI, g.label, fidEnv);
        placedPylon = true;
        break;
      }
    }
    for (const sideV of [-7.8, 7.8, -11.2, 11.2]) {
      const [bx, bz] = fg.P(3.2, sideV);
      if (!hitsPublicRoad(bx, bz, 1.5) && safePoint(bx, bz, 4.0)) {
        const fb = frame(bx, bz, g.yaw);
        LMK.put(matGraniteLt, box(fb, 0, 0, PLINTH_EMBED_Y, 4.4, 0.24 - PLINTH_EMBED_Y, 3.4), fidEnv);
        LMK.put(matDarkSlate, box(fb, 0, 0, 0.24, 3.4, 2.75, 2.4), fidEnv);
        LMK.put(matCafeGlass, box(fb, 0, 0, 1.05, 3.52, 1.15, 1.85), fidEnv);
        LMK.put(matPureWhite, box(fb, 0, 0, 2.98, 4.2, 0.24, 3.2), fidEnv);
        LMK.put(matGbkRed,    box(fb, -2.12, 0, 3.00, 0.12, 0.20, 3.2), fidEnv);
        DET.put(matWarmLed,   box(fb, 0, 0, 2.92, 3.8, 0.07, 2.8), fidEnv);
        break;
      }
    }
    if (g.kind === 'portal_classic' && placedPylon) {
      // Pintu 1: Classic overhead steel portal arch spanning the entrance cleanly above vehicle clearance (clearH = 6.2 m)
      const [lX, lZ] = fg.P(0, -8.8);
      const [rX, rZ] = fg.P(0,  8.8);
      if (!hitsPublicRoad(lX, lZ, 0.8) && !hitsPublicRoad(rX, rZ, 0.8)) {
        LMK.put(matCharcoal,  box(fg, 0, -8.8, PLINTH_EMBED_Y, 0.72, 6.8 - PLINTH_EMBED_Y, 0.72), fidEnv);
        LMK.put(matCharcoal,  box(fg, 0,  8.8, PLINTH_EMBED_Y, 0.72, 6.8 - PLINTH_EMBED_Y, 0.72), fidEnv);
        LMK.put(matPureWhite, box(fg, 0, 0, 6.35, 1.15, 0.95, 18.4), fidEnv);
        LMK.put(matGbkRed,    box(fg, -0.60, 0, 6.45, 0.10, 0.75, 16.0), fidEnv);
      }
    }
    if (g.kind === 'blade_major') {
      // Pintu 5 & Pintu 7: granite entry wing wall & pedestrian security turnstile bay
      for (const sd of [-1, 1]) {
        const [wx, wz] = fg.P(-2.0, sd * 12.2);
        if (!hitsPublicRoad(wx, wz, 1.4) && safePoint(wx, wz, 4.0)) {
          const fw = frame(wx, wz, g.yaw);
          LMK.put(matGraniteLt, box(fw, 0, 0, PLINTH_EMBED_Y, 0.52, 1.85 - PLINTH_EMBED_Y, 6.2), fidEnv);
          LMK.put(matSteelSilv, box(fw, 0, 0, 1.85, 0.22, 0.85, 6.0), fidEnv);
        }
      }
    }
  }

  /* G) 14 BILINGUAL GBK WAYFINDING MAP TOTEMS + 3 SCULPTURAL 3D GBK BRAND MONOLITHS */
  for (const t of GBK_WAYFINDING_TOTEMS) {
    if (!safePoint(t.x, t.z, 3.0) || hitsPublicRoad(t.x, t.z, 1.2)) continue;
    const ft = frame(t.x, t.z, t.yaw);
    DET.put(matGraniteDk, box(ft, 0, 0, PLINTH_EMBED_Y, 0.62, 0.26 - PLINTH_EMBED_Y, 1.12), fidEnv);
    DET.put(matSteelSilv, box(ft, 0, 0, 0.26, 0.24, 3.15, 0.88), fidEnv);
    DET.put(matGbkRed,    box(ft, 0, 0, 2.75, 0.28, 0.68, 0.92), fidEnv);
    DET.put(matCharcoal,  box(ft, 0, 0, 1.25, 0.27, 1.35, 0.78), fidEnv);
    DET.put(matWarmLed,   box(ft, 0, 0, 3.38, 0.28, 0.08, 0.86), fidEnv);
  }
  for (const m of GBK_BRAND_MONOLITHS) {
    if (!safePoint(m.x, m.z, 4.0) || hitsPublicRoad(m.x, m.z, 2.0)) continue;
    const fm = frame(m.x, m.z, m.yaw);
    LMK.put(matGraniteDk, box(fm, 0, 0, PLINTH_EMBED_Y, 1.15, 0.42 - PLINTH_EMBED_Y, 4.8), fidEnv);
    LMK.put(matGbkRed,    box(fm, 0, 0, 0.42, 0.56, 1.85, 4.2), fidEnv);
    const [tx, tz] = fm.P(0.32, 0);
    put3DText(LMK, matPureWhite, 'GBK', tx, 0.82, tz, fm.u[0], fm.u[1], 0.92, 0.16, fidEnv, 0.12, 0.04);
  }

  /* H) COMPLETE 100x RECONSTRUCTION OF TAMAN KOTA GELORA BUNG KARNO (`w403720826`, 80,000 m²),
        ITS 3 SMOOTH CIRCULAR PLAZAS, TREMBESI REFLECTING POND & BOARDWALK, CHAIKIN-SMOOTHED
        PARK FOOTPATHS, `w403720887` GREEN BELT & 145+ ORGANIC URBAN FOREST GROVES!
        (Note: All GBK perimeter fences, curved corners, sidewalks, bike lanes & Halte Bus shelters
         are now generated along true curved OSM polylines in `gbk-road-corridor-engine.js`!) */
  {
    const tamanPolyRec = findArea('w403720826');
    const tamanPoly = (tamanPolyRec && tamanPolyRec.r) ? orient([pts2(tamanPolyRec.r[0])])[0] : null;
    const greenBeltRec = findArea('w403720887');
    const greenBeltPoly = (greenBeltRec && greenBeltRec.r) ? orient([pts2(greenBeltRec.r[0])])[0] : null;

    // 1) South Circular Fountain Plaza (`w1054148528`, -2630.5, 4304.5, D = 31 m — replaces ugly 8-sided dirt circle!)
    {
      const cxP = -2630.5, czP = 4304.5;
      if (safePoint(cxP, czP, 18.0)) {
        // Smooth 36-segment concentric stone medallion + raised stepped amphitheater curb + central reflecting fountain!
        LMK.put(matGraniteLt,  cyl(cxP, czP, PLINTH_EMBED_Y, 0.20 - PLINTH_EMBED_Y, 17.6, 17.6, 36), fidEnv);
        LMK.put(matGraniteDk,  cyl(cxP, czP, 0.16, 0.07, 14.8, 14.8, 36), fidEnv);
        LMK.put(matTerraStone, cyl(cxP, czP, 0.20, 0.06, 11.4, 11.4, 36), fidEnv);
        LMK.put(matGraniteLt,  cyl(cxP, czP, 0.24, 0.06, 7.6,  7.6,  32), fidEnv);
        // Central sculptural circular reflecting fountain basin + tiered water pedestal + warm rim LED!
        LMK.put(matGraniteDk,  cyl(cxP, czP, 0.28, 0.56, 4.9,  4.9,  32), fidEnv);
        if (ctx.flatPoly && ctx.waterMat) {
          const rings = [Array.from({ length: 32 }, (_, i) => {
            const a = -i * Math.PI * 2 / 32;
            return [cxP + Math.cos(a) * 4.35, czP + Math.sin(a) * 4.35];
          })];
          const y = 0.86, basin = addFountainBasin(ctx, rings, y, { id: 'w1054148528' });
          const water = new THREE.Mesh(markBasinWater(ctx.flatPoly(rings, y, fidEnv, 3), basin), ctx.waterMat);
          water.receiveShadow = true;
          water.matrixAutoUpdate = false;
          water.updateMatrix();
          ctx.scene.add(water);
          ctx.WATER_MESHES?.push(water);
        } else LMK.put(matWater, cyl(cxP, czP, 0.72, 0.14, 4.35, 4.35, 32), fidEnv);
        LMK.put(matGraniteLt,  cyl(cxP, czP, 0.76, 1.35, 1.35, 0.95, 20), fidEnv);
        LMK.put(matBronze,     cyl(cxP, czP, 2.08, 0.28, 1.55, 1.15, 20), fidEnv);
        DET.put(matWarmLed,    new THREE.TorusGeometry(4.65, 0.08, 6, 32).rotateX(Math.PI * 0.5).translate(cxP, 0.85, czP), fidEnv);

        // 4 Radial Teak-and-Steel Curved Shade Pergolas + Integrated Circular Timber Amphitheater Benches + 8 Warm Bollards!
        for (let q = 0; q < 4; q++) {
          const baseA = q * Math.PI * 0.5 + Math.PI * 0.25;
          const fQ = frame(cxP + Math.cos(baseA) * 12.2, czP + Math.sin(baseA) * 12.2, baseA + Math.PI * 0.5);
          for (const su of [-2.8, 2.8]) for (const sv of [-1.4, 1.4]) {
            const [px, pz] = fQ.P(su, sv);
            LMK.put(matCharcoal, cyl(px, pz, 0.20, 3.25, 0.09, 0.08, 6), fidEnv);
          }
          LMK.put(matCharcoal, box(fQ, 0, -1.4, 3.38, 6.2, 0.14, 0.14), fidEnv);
          LMK.put(matCharcoal, box(fQ, 0,  1.4, 3.38, 6.2, 0.14, 0.14), fidEnv);
          for (let sl = -5; sl <= 5; sl++) {
            DET.put(matTeak, box(fQ, sl * 0.54, 0, 3.50, 0.12, 0.12, 3.3), fidEnv);
          }
          DET.put(matWarmLed, box(fQ, 0, 0, 3.32, 5.2, 0.07, 0.14), fidEnv);
          putBench(fQ, 0, 0, 0.24, 4.0, false, fidEnv);
        }
        for (let b = 0; b < 8; b++) {
          const a = (b / 8) * Math.PI * 2;
          const bx = cxP + Math.cos(a) * 16.4, bz = czP + Math.sin(a) * 16.4;
          DET.put(matCharcoal, cyl(bx, bz, 0.18, 0.95, 0.10, 0.09, 8), fidEnv);
          DET.put(matWarmLed,  cyl(bx, bz, 0.92, 0.14, 0.105, 0.105, 8), fidEnv);
          if (b % 2 === 0) putParkLamp(cxP + Math.cos(a + 0.15) * 18.8, czP + Math.sin(a + 0.15) * 18.8, 5.0, fidEnv);
        }
      }
    }

    // 2) North Circular Runner Pavilion Plaza (`w1054148530`, -2674.8, 4176.5, D = 30 m)
    {
      const cxN = -2674.8, czN = 4176.5;
      if (safePoint(cxN, czN, 17.0)) {
        LMK.put(matGraniteLt,  cyl(cxN, czN, PLINTH_EMBED_Y, 0.18 - PLINTH_EMBED_Y, 16.6, 16.6, 36), fidEnv);
        LMK.put(matGraniteDk,  cyl(cxN, czN, 0.16, 0.06, 13.0, 13.0, 36), fidEnv);
        LMK.put(matTeak,       cyl(cxN, czN, 0.20, 0.06, 8.8,  8.8,  32), fidEnv);
        LMK.put(matGraniteLt,  cyl(cxN, czN, 0.24, 0.42, 3.2,  3.2,  24), fidEnv);
        LMK.put(matHedge,      cyl(cxN, czN, 0.60, 0.46, 2.5,  2.2,  20), fidEnv);
        putSafeTree(cxN, czN, 13, 0.92); // Central golden Tabebuya specimen tree!
        // 4 Sculptural Conical White Tensile Shade Canopies + Runner Benches + Warm Lamps
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5 + 0.35;
          const sx = cxN + Math.cos(a) * 11.2, sz = czN + Math.sin(a) * 11.2;
          LMK.put(matCharcoal, cyl(sx, sz, 0.18, 3.45, 0.11, 0.09, 8), fidEnv);
          const gSail = new THREE.ConeGeometry(3.4, 1.35, 8);
          gSail.translate(sx, 3.95, sz);
          LMK.put(matPureWhite, gSail, fidEnv);
          DET.put(matWarmLed, cyl(sx, sz, 3.25, 0.12, 0.35, 0.35, 8), fidEnv);
          putBench(frame(cxN + Math.cos(a) * 6.8, czN + Math.sin(a) * 6.8, a + Math.PI * 0.5), 0, 0, 0.24, 3.2, false, fidEnv);
          putParkLamp(cxN + Math.cos(a + Math.PI * 0.25) * 15.6, czN + Math.sin(a + Math.PI * 0.25) * 15.6, 4.8, fidEnv);
        }
      }
    }

    const plazaPlants=gbkPlazaPlanting(ctx);
    // 3) Plaza Selatan: dry ceremonial paving and the bronze Bung Karno
    // monument. The former pool and transverse wooden deck never belonged here.
    {
      const { x, z, statueHeight } = GBK_SOUTH_PLAZA;
      if (safePoint(x, z, 26)) {
        const fidMonument = addFeat('m', {
          id: 'gbk_plaza_selatan_bung_karno',
          n: 'Patung Bung Karno · Plaza Selatan GBK', t: 'monument', h: statueHeight,
          note: 'Patung perunggu karya Edhi Sunarso, setinggi 4,4 m tanpa alas. Geometri interpretatif dari foto PPKGBK, bukan hasil pemindaian.',
        }, [x, z], 12);
        addGbkSouthPlaza({
          place:(mat,geo,fid)=>LMK.put(mat,geo,fid), fid:fidMonument,
          materials:{ gray:matCourtStone, rim:matGraniteLt, clay:matPlazaBrick, basalt:matCharcoal,
            bronze:matPatina, soil:matHedge, joint:matGraniteDk, gold:matWarmTan, slate:matDarkSlate },
          putShrub:plazaPlants.put, baseY:PLINTH_EMBED_Y,
        });
      }
    }

    // 4) Chaikin-Smoothed Continuous Curved Granite Park Footpaths across ALL Taman Kota GBK OSM Footways!
    const parkFootIds = new Set([
      'w1054148526', 'w1054148527', 'w1054148529', 'w1054148531',
      'w1054159839', 'w1054159840', 'w1054159841', ...Object.keys(GBK_SOUTH_PLAZA.approaches),
    ]);
    const footSamplesForClearance = [];
    if (REC && Array.isArray(REC.r)) {
      for (let i = 0; i < REC.r.length; i++) {
        const r = REC.r[i];
        if (!r || !r.p || !parkFootIds.has(r.id)) continue;
        const width = GBK_SOUTH_PLAZA.approaches[r.id] ?? 1.65;
        const sm = smoothAndResamplePolyline(pts2(r.p), 2.4);
        if (sm.length < 2) continue;
        for (let k = 0; k < sm.length; k++) footSamplesForClearance.push([sm[k].x, sm[k].z]);
        if (GBK_SOUTH_PLAZA.approaches[r.id]) {
          addGbkPromenade({id:r.id,samples:sm,frame,box,cyl,baseY:PLINTH_EMBED_Y,
            emit:(mat,geo)=>DET.put(mat,geo,fidEnv),safePoint,hitsPublicRoad,putSafeTree,putPlant:plazaPlants.put,
            materials:{pale:matGraniteLt,stone:matCourtStone,basalt:matCharcoal,steel:matSteelSilv,lens:matWarmLed}});
          continue;
        }
        // Filter samples strictly outside SUGBK sibling ellipse & vehicular roads
        let run = [];
        const flushRun = () => {
          if (run.length < 2) { run = []; return; }
          const gPath = buildCurvedStripGeo(run, -width, width, 0.04, 0.17);
          if (gPath) LMK.put(matGraniteLt, gPath, fidEnv);
          const gCurbL = buildCurvedStripGeo(run, -width - 0.2, -width, 0.04, 0.21);
          const gCurbR = buildCurvedStripGeo(run, width, width + 0.2, 0.04, 0.21);
          if (gCurbL) LMK.put(matGraniteDk, gCurbL, fidEnv);
          if (gCurbR) LMK.put(matGraniteDk, gCurbR, fidEnv);
          for (let k = 2; k < run.length - 1; k += 8) {
            const p = run[k];
            const ang = Math.atan2(p.tz, p.tx);
            const propSetback = width + .90;
            const lx = p.x + p.nx * propSetback, lz = p.z + p.nz * propSetback;
            if (!hitsPublicRoad(lx,lz,.45) && !isLegacyGbkStatueFountain(lx,lz)) putParkLamp(lx,lz,4.5,fidEnv);
            if (k % 16 === 2) {
              const bx = p.x - p.nx * propSetback, bz = p.z - p.nz * propSetback;
              if (safePoint(bx, bz, 4.0) && !hitsPublicRoad(bx, bz, 1.8)) {
                putBench(frame(bx, bz, ang), 0, 0, 0.14, 2.2, false, fidEnv);
              }
            }
          }
          run = [];
        };
        for (let k = 0; k < sm.length; k++) {
          const p = sm[k];
          if (safePoint(p.x, p.z, 5.0) && !hitsPublicRoad(p.x, p.z, Math.max(1.5, width - .15))) run.push(p);
          else flushRun();
        }
        flushRun();
      }
    }

    plazaPlants.flush();

    const nearParkFeature = (x, z) => {
      // Keep the 3 circular plazas & Toko Kopi Tuku clear of interior trees
      if (Math.hypot(x + 2630.5, z - 4304.5) < 19.5) return true;
      if (Math.hypot(x + 2674.8, z - 4176.5) < 18.5) return true;
      if (Math.hypot(x - GBK_SOUTH_PLAZA.x, z - GBK_SOUTH_PLAZA.z) < GBK_SOUTH_PLAZA.radius+2.0) return true;
      if (Math.hypot(x + 2765.0, z - 4215.0) < 12.0) return true;
      // Preserve two sunlit open picnic meadow clearings inside Taman Kota GBK so it reads like a real manicured park!
      if (Math.hypot(x + 2610.0, z - 4230.0) < 18.0) return true;
      if (Math.hypot(x + 2700.0, z - 4248.0) < 16.0) return true;
      for (let i = 0; i < footSamplesForClearance.length; i++) {
        const dx = x - footSamplesForClearance[i][0], dz = z - footSamplesForClearance[i][1];
        if (dx * dx + dz * dz < 4.4 * 4.4) return true;
      }
      return false;
    };

    // Wooden picnic decks framing the sunlit open meadows inside Taman Kota GBK!
    for (const [dxP, dzP, aP] of [[-2616, 4212, 0.4], [-2692, 4236, -0.3], [-2565, 4266, 0.6]]) {
      if (safePoint(dxP, dzP, 8.0) && !hitsPublicRoad(dxP, dzP, 2.5)) {
        const fd = frame(dxP, dzP, aP);
        LMK.put(matTeak, box(fd, 0, 0, 0.08, 7.6, 0.16, 5.2), fidEnv);
        putBench(fd, -2.0, -1.5, 0.24, 2.2, false, fidEnv);
        putBench(fd,  2.0,  1.5, 0.24, 2.2, false, fidEnv);
        putParkLamp(dxP + 4.4, dzP - 2.6, 4.4, fidEnv);
      }
    }

    // 5) Organic Multi-Strata Urban Forest Groves across ALL of Taman Kota GBK (`w403720826`) & Green Belt (`w403720887`)!
    const parkSp = [11, 13, 3, 11, 8, 11, 13];
    const hashDet = (a, b) => {
      const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    let tkIdx = 0;
    for (let gx = -2736; gx <= -2488; gx += 13.5) {
      for (let gz = 4062; gz <= 4392; gz += 13.5) {
        const jx = (hashDet(gx, gz) - 0.5) * 6.8;
        const jz = (hashDet(gz, gx) - 0.5) * 6.8;
        const tx = gx + jx, tz = gz + jz;
        const inTaman = tamanPoly ? pointInPoly(tx, tz, tamanPoly) : false;
        const inBelt = greenBeltPoly ? pointInPoly(tx, tz, greenBeltPoly) : (tx > -2640 && tx < -2530 && tz > 4320 && tz < 4390);
        if (!inTaman && !inBelt) continue;
        if (!safePoint(tx, tz, 6.0) || hitsPublicRoad(tx, tz, 3.6) || nearParkFeature(tx, tz)) continue;
        // Organic grove density (~78% fill) creating natural tree clusters around open lawn pockets
        if (hashDet(tx * 0.37, tz * 0.53) < 0.22) continue;
        const sp = parkSp[(tkIdx++) % parkSp.length];
        const sc = 0.84 + hashDet(tx * 0.19, tz * 0.29) * 0.22;
        putSafeTree(tx, tz, sp, sc);
        putShrub(tx + 1.9, tz + 1.3, 0.92, 0.14);
        if (tkIdx % 2 === 0) putShrub(tx - 1.7, tz - 1.5, 0.82, 0.14);
      }
    }
    // w403720887 already owns its exact tapered forest polygon in ground.js.
    // A rotated rectangular overlay here crossed the public access road.
  }

  /* J) TAMAN MASJID AL-BINA & GBK SW PROMENADE: CONTINUOUS CURVED WALKWAY, CENTRAL PERGOLA COURT,
        LUSH GREEN TURF/PLANTING BEDS & 36+ LAYERED TROPICAL TREES ELIMINATING THE FORMER BALD PATCH! */
  {
    // 1) Rich landscaped green lawn beds covering the former pale bare ground between Baseball SE & Masjid Al-Bina NW!
    const lawnBeds = [
      [-2958.0, 4148.0, 46.0, 34.0, -0.34],
      [-2912.0, 4164.0, 52.0, 42.0, -0.34],
      [-2874.0, 4132.0, 44.0, 38.0, -0.22],
      [-2934.0, 4118.0, 42.0, 28.0, -0.30],
    ];
    for (const [lx, lz, lw, ld, la] of lawnBeds) {
      if (safePoint(lx, lz, 14.0) && !hitsPublicRoad(lx, lz, 2.0)) {
        LMK.put(matTurfA, box(frame(lx, lz, la), 0, 0, 0.04, lw, 0.07, ld), fidEnv);
      }
    }

    // 2) Continuous curved granite promenade connecting Baseball SE -> Central Pergola Court -> Masjid Al-Bina NW + Plaza Selatan!
    const walkPaths = [
      [[-2976, 4128], [-2952, 4142], [-2922, 4156], [-2890, 4164], [-2858, 4168]],
      [[-2922, 4156], [-2902, 4130], [-2884, 4108], [-2864, 4092]],
      [[-2922, 4156], [-2938, 4182], [-2954, 4196]],
    ];
    for (const pts of walkPaths) {
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
        const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
        if (!safePoint(mx, mz, 4.0) || hitsPublicRoad(mx, mz, 2.0)) continue;
        const len = Math.hypot(x1 - x0, z1 - z0);
        const ang = Math.atan2(z1 - z0, x1 - x0);
        const fw = frame(mx, mz, ang);
        LMK.put(matGraniteLt, box(fw, 0, 0, 0.09, len + 2.2, 0.09, 3.8), fidEnv);
        LMK.put(matGraniteDk, box(fw, 0, -2.02, 0.09, len + 2.0, 0.14, 0.24), fidEnv);
        LMK.put(matGraniteDk, box(fw, 0,  2.02, 0.09, len + 2.0, 0.14, 0.24), fidEnv);
        // Low manicured hedge borders, benches & warm park lamps along promenade
        LMK.put(matHedge, box(fw, 0, -2.75, 0.10, Math.max(4.0, len - 6.0), 0.52, 0.92), fidEnv);
        putBench(fw, 0, 2.65, 0.14, 2.4, false, fidEnv);
        const [lpX, lpZ] = fw.P(len * 0.22, -3.2);
        putParkLamp(lpX, lpZ, 4.6, fidEnv);
      }
    }

    // 3) Central Circular Landscaped Rest Court & Shaded Timber-and-Steel Park Pergola (`-2922, 4156`)
    const pxP = -2922.0, pzP = 4156.0;
    if (safePoint(pxP, pzP, 10.0) && !hitsPublicRoad(pxP, pzP, 2.5)) {
      const fPg = frame(pxP, pzP, -0.34);
      LMK.put(matGraniteLt,  cyl(pxP, pzP, 0.08, 0.14, 9.2, 9.2, 24), fidEnv);
      LMK.put(matTerraStone, cyl(pxP, pzP, 0.20, 0.04, 6.4, 6.4, 24), fidEnv);
      LMK.put(matGraniteDk,  cyl(pxP, pzP, 0.23, 0.04, 2.8, 2.8, 16), fidEnv);
      // Articulated steel & teak-slat shade pergola arching over the court!
      for (const su of [-4.2, 4.2]) for (const sv of [-2.4, 2.4]) {
        const [cxP, czP] = fPg.P(su, sv);
        LMK.put(matCharcoal, cyl(cxP, czP, 0.22, 3.45, 0.11, 0.10, 8), fidEnv);
      }
      LMK.put(matCharcoal, box(fPg, 0, -2.4, 3.60, 9.2, 0.18, 0.18), fidEnv);
      LMK.put(matCharcoal, box(fPg, 0,  2.4, 3.60, 9.2, 0.18, 0.18), fidEnv);
      for (let s = -7; s <= 7; s++) {
        DET.put(matTeak, box(fPg, s * 0.60, 0, 3.74, 0.14, 0.14, 5.4), fidEnv);
      }
      DET.put(matWarmLed, box(fPg, 0, 0, 3.55, 7.6, 0.08, 0.18), fidEnv);
      for (const sv of [-1.8, 1.8]) putBench(fPg, 0, sv, 0.24, 3.2, false, fidEnv);
    }

    // 4) Lush Layered 36-Tree Tropical Park Grove + Dense Ornamental Shrub Beds across the Entire SW & West GBK!
    const swTrees = [
      // Dense layered grove framing Taman Masjid Al-Bina & Baseball SE lawn
      [-2978, 4148, 11, 0.94], [-2964, 4166, 13, 0.92], [-2948, 4160, 8,  0.94],
      [-2938, 4134, 11, 0.92], [-2914, 4136, 13, 0.90], [-2904, 4172, 11, 0.94],
      [-2884, 4152, 8,  0.94], [-2874, 4180, 13, 0.92], [-2894, 4192, 3,  0.92],
      [-2926, 4186, 11, 0.92], [-2952, 4184, 13, 0.90], [-2972, 4186, 11, 0.90],
      [-2958, 4118, 11, 0.90], [-2932, 4108, 13, 0.88], [-2898, 4122, 11, 0.92],
      [-2884, 4102, 8,  0.92], [-2862, 4120, 11, 0.92], [-2846, 4138, 13, 0.90],
      [-2832, 4118, 11, 0.90], [-2812, 4135, 13, 0.90], [-2864, 4205, 3,  0.90],
      [-2902, 4208, 11, 0.92], [-2936, 4204, 13, 0.90], [-2768, 4148, 11, 0.90],
      [-2742, 4165, 13, 0.88], [-2715, 4120, 11, 0.90], [-2688, 4145, 8,  0.92],
      // West Stadion Madya / Tennis Outdoor lush green buffer trees
      [-3168, 3812, 11, 0.90], [-3152, 3842, 13, 0.86], [-3142, 3882, 8, 0.90],
      [-3032, 3826, 11, 0.88], [-3002, 3822, 13, 0.86], [-2965, 3824, 11, 0.88],
      [-2978, 3992, 8,  0.90], [-2968, 4022, 11, 0.88], [-2910, 4052, 13, 0.88],
    ];
    for (const [tx, tz, sp, sc] of swTrees) {
      putSafeTree(tx, tz, sp, sc);
      putShrub(tx + 1.8, tz + 1.2, 0.95, 0.16);
      putShrub(tx - 1.6, tz - 1.4, 0.85, 0.16);
      putShrub(tx + 0.6, tz - 1.9, 0.80, 0.16);
    }
  }
}
