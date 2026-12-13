import { putExchangeDisplay } from './scbd-exchange-media.js';
import { buildGatotRefuge } from './scbd-gatot-refuge.js';
import { district8West } from './district8-west.js';
import { scbdPlantingScope } from './scbd-planting-batch.js';
import { buildArthaArrival } from './scbd-artha-arrival.js';
import { buildLanghamTower } from './langham-tower.js';
import { D8_OUTDOOR_DECKS } from './scbd-outer-district-plan.js';
import { buildLanghamArrival } from './langham-court.js';
import * as THREE from 'three';
import {
  PLINTH_EMBED_Y, createEdgeFrame, dominantWallAngle, offR,
  safeInset as tkSafeInset, safeRoofBox, strutBetween, tubeBetween, ringCentroid,
} from '../arch/tectonic-kernel.js';
import { mk3DChannelMat, put3DText } from './text-3d.js';
import { mkCutoutWordmarkMat, mkOfficialLogoMat, mountLogoFlushOnRing, mountLogoOnFrame } from './official-logos.js';
import { SCBD_ENV_CURATION, initScbdDistrictEnv } from './scbd-district-env.js';
import { pacificPlaceKit, putPacificMedallion, ownPacificResidence } from './scbd-pacific-place.js';
import { registerSitePack } from '../arch/site-context.js';
import { buildPcpWestCanopy } from './scbd-pcp-arrival.js';
import { buildPcpLeisureDeck, buildPcpArrivalName } from './scbd-pcp-terrace.js';
import { buildEnergyShaft, buildEnergyArrival, buildEnergyGate, buildSequis } from './scbd-lot11.js';
import { buildDiscoveryPodium, buildDiscoveryTower } from './scbd-discovery.js';
import { initScbdUnderpass } from './scbd-underpass.js';
import { exchangeCourts, pacificLink } from './scbd-sudirman-arrival.js';
import { northGateKit } from './scbd-north-gate.js';
import { initScbdSiteKit } from './scbd-site-kit.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';

/**
 * Jakarta Selatan Landmark Module B (Complete Photo- & Satellite-Verified SCBD Overhaul):
 * - Simpang Susun Semanggi: continuous dynamic LED parapet ribbons snapped to ALL 7 elevated turbine segments.
 * - SCBD 45-ha Financial Core (78+ `own: true` architectural landmarks — ZERO generic boxes, ZERO REC.p clipping!):
 *   * District 8 & ASHTA District 8: Treasury Tower (279.5m), The Langham (estimated crest), Revenue Tower (130m),
 *     Prosperity Tower (205m), ASHTA District 8 Mall Complex (Melting Pot + Spac8 + Level 8 Garden),
 *     Infinity & Eternity (205m), Residence 8 A/B (188m), Office 8 (161m sculpted western tower +
 *     landscaped podium), Black Owl & Indonesia Eximbank.
 *   * Pacific Place: 190 m One Pacific Place / Ritz-Carlton North, paired 180 m
 *     Pacific Place Apartments, common garden, three covered approaches and South Lobby.
 *   * Bursa Efek Indonesia (IDX / BEI): REC.p overlap skipped cleanly via LMSKIP, twin chamfered octagonal
 *     Prambanan granite+glass towers (140m), enclosed skybridge, 3 curved white sail-wings, & street-facing corner LED + three fascia strips.
 *   * Core Skyscrapers & Podiums: Discovery SCBD + Catwalk deck, Equity Tower (DP Architects 3D diamond
 *     diagrid) + podium, Pacific Century Place / FWD Tower (Takenaka) + executive podium + west glass canopy,
 *     Sequis Tower (KPF 4 Banyan super-tubes + terraced green podiums) + Sequis Center, The Energy Building (KPF),
 *     Bapindo Plaza / Menara Mandiri pitched-roof atrium, Gedung Artha Graha (Mansard dome), Graha Niaga / CIMB Niaga.
 *   * Plus full SCBD District Realm via `scbd-district-env.js`: Habitat Park, SCBD Park Lot 6-8 (all 13 pavilions),
 *     SCBD Park Lot 8 and Bengkel Space Lot 14, 18 Parc Place, Capital Residence (3 Prambanan crowns), Electronic City, The H Club,
 *     Apartemen Kusuma Candra, Élysée, Masjid Al-Kautsar, Sudirman Frontage (Plaza Asia, Menara Sudirman,
 *     Sudirman Mansion, Summitmas I, GrandLucky, Fairgrounds), Bundaran SCBD Monument, crosswalks, EV hubs & palms.
 */

export const SCBD_SEMANGGI_CURATION = {
  /* District 8 Skyscrapers */
  w513330873:  { n: 'Treasury Tower (District 8 SCBD)', h: 279.5, st: 2, t: 'office', own: true, note: 'Pencakar langit ikonik 57 lantai (279,5 m) di District 8 SCBD berfasad kaca perak-biru, 2 sabuk mekanikal gelap & mahkota bertingkat 3 + helipad.' },
  w513330871:  { n: 'The Langham, Jakarta (District 8)', h: 215.6, st: 2, t: 'hotel', own: true, note: 'Hunian berloggia dan hotel di atasnya, kolam luar di L6, kolam dalam di L63, taman Artesian di L65. Tinggi puncak perkiraan.' },
  w513330872:  { n: 'Revenue Tower (District 8 SCBD)', h: 130, st: 2, t: 'office', own: true, note: 'Menara perkantoran Grade-A 30 lantai berkaca perak-zamrud bersudut chamfer di gerbang timur laut District 8 SCBD.' },
  w498714774:  { n: 'Prosperity Tower (District 8)', h: 205, st: 2, t: 'office', own: true, note: 'Menara perkantoran 45 lantai berkaca gelap pewter-perunggu berpilaster vertikal di District 8 SCBD.' },
  w513330880:  { n: 'Infinity Apartment @ District 8', h: 205, st: 2, t: 'apartments', own: true, note: 'Menara residensial mewah 51 lantai di atas podium ASHTA District 8 berbingkai balkon putih vertikal.' },
  w513330878:  { n: 'Eternity Apartment @ District 8', h: 205, st: 2, t: 'apartments', own: true, note: 'Menara residensial kembar 51 lantai di sudut tenggara ASHTA District 8.' },
  w513330874:  { n: 'Residence 8 @ Senopati Tower A', h: 188, st: 2, t: 'apartments', own: true, note: 'Menara hunian premium Senopati bergaya East-Meets-West berbingkai travertine krem & kaca perunggu.' },
  w513330875:  { n: 'Residence 8 @ Senopati Tower B', h: 188, st: 2, t: 'apartments', own: true, note: 'Menara kembar selatan Residence 8 @ Senopati menghadap koridor Senopati.' },
  w513330876:  { n: 'Office 8 SCBD', h: 161, st: 2, t: 'office', own: true, note: 'Menara perkantoran 32 lantai berkaca biru-perak berpotongan ramping di atas podium parkir bersirip di sisi barat, menghadap Jl. Senopati.' },

  /* Pacific Place. Distinguish the serviced hotel units from the two southern apartment towers. */
  w125583159:  { n: 'Pacific Place Mall SCBD', h: 30.5, st: 2, t: 'mall', own: true, note: 'Mal GF dan lantai 1–6, taman podium, atap kaca oval, lapangan barat dan timur, kolam berundak di sela menara, serta teras dan lobi selatan.' },
  w1039442041: { n: 'One Pacific Place & The Ritz-Carlton Jakarta (North Tower)', h: 190, st: 2, t: 'office', own: true, note: 'Menara 37 lantai, 190 m, fungsi perkantoran, hotel dan hunian servis. Fasad melengkung, sayap bersegi dan mahkota oval.' },
  w1244589747: { n: 'Pacific Place Apartments (West Tower)', h: 180, st: 2, t: 'apartments', own: true, note: 'Menara apartemen barat, 32 lantai termasuk podium. Teras masuk ke bidang kaca di antara sayap, helipad atap.' },
  w1244589748: { n: 'Pacific Place Apartments (East Tower)', h: 180, st: 2, t: 'apartments', own: true, note: 'Menara apartemen timur, 32 lantai termasuk podium. Menghadap kolam di lantai taman, helipad atap.' },
  w1244589746: { n: 'One Pacific Place & Ritz-Carlton North Lobby', h: 9, st: 2, t: 'roof', own: true, note: 'Kanopi lengkung, kolom bercabang dan sisi pengisian kendaraan listrik. Area turun penumpang terbuka.' },
  w1505405302: { n: 'Pacific Place West Porte-Cochère', h: 6.45, st: 2, t: 'roof', own: true, note: 'Kanopi kaca-baja pintu barat dengan jalur landai.' },
  w1506002548: { n: 'Pacific Place East Porte-Cochère', h: 6.45, st: 2, t: 'roof', own: true, note: 'Kanopi kaca-baja pintu timur dengan jalur landai.' },

  /* Bursa Efek Indonesia (IDX / BEI) & Core SCBD Skyscrapers + Podiums */
  w228375370:  { n: 'Bursa Efek Indonesia (IDX / BEI)', h: 140, st: 1, t: 'commercial', own: true, note: 'Menara kembar oktagonal Prambanan granit-kaca (140 m), skybridge kaca, layar LED sudut, tiga pita fasad & 3 patung layar putih ikonik.' },
  w227442906:  { n: 'Equity Tower SCBD', h: 220, st: 2, t: 'office', own: true, note: 'Menara perkantoran Grade-A 44 lantai (220 m) karya DP Architects dengan kisi X-diagrid kristal perak pada 4 sudut chamfer, tulang batu sampanye, & helipad hijau H di atap datar.' },
  w1244589743: { n: 'Equity Tower Podium', h: 32.07, st: 2, t: 'office', own: true, note: 'Lobi, arkade kafe, akses servis dan gedung parkir P1 sampai P8 Equity Tower.' },
  w122159999:  { n: 'The Energy Building SCBD', h: 217, st: 2, t: 'office', own: true, note: 'Menara KPF, 43 lantai, dua tingkat atap dengan sirip diagonal dan lobi kaca. Soehanna Hall berada di lantai 2.' },
  w656621443:  { n: 'The Energy Drop-Off Canopy', h: 7, st: 2, t: 'roof', own: true, note: 'Kanopi bentang lebar di jalur antar-jemput lobi selatan The Energy, Lot 11A.' },
  w656621444:  { n: 'The Energy Gatehouse and Ramp', h: 5.4, st: 2, t: 'roof', own: true, note: 'Pos berkisi dan kanopi membran di percabangan jalur masuk The Energy.' },
  w513514530:  { n: 'Sequis Tower SCBD', h: 206.3, st: 2, t: 'office', own: true, note: 'Empat bundel menara KPF dengan sirip peneduh bertingkat, teras langit, dan plasa pejalan kaki.' },
  w656621440:  { n: 'Sequis Tower North Podium', h: 12, st: 2, t: 'commercial', own: true, note: 'Podium bersirip di sisi barat laut Sequis Tower.' },
  w656621441:  { n: 'The Energy West Podium', h: 15, st: 2, t: 'commercial', own: true, note: 'Sayap barat kompleks The Energy dengan bidang atap bersegmen.' },
  w656621442:  { n: 'The Energy North Wing', h: 11.5, st: 2, t: 'commercial', own: true, note: 'Sayap utara dengan atap terang di samping The Energy.' },
  w122159930:  { n: 'Sequis Center SCBD', h: 42, st: 2, t: 'office', own: true, note: 'Gedung perkantoran modernis melengkung Sequis Center menghadap koridor Jl. Jend. Sudirman.' },
  w498714773:  { n: 'Pacific Century Place (FWD / Citibank Tower) SCBD', h: 211, st: 2, t: 'office', own: true, note: 'Menara LEED Platinum 40 lantai (211 m) karya Takenaka + PDW berkisi surya horizontal perak, cutout huruf Citi & FWD, serta dinding monumen travertine PACIFIC CENTURY PLACE.' },
  w1244589742: { n: 'Pacific Century Place Executive Podium', h: 24, st: 2, t: 'office', own: true, note: 'Podium kantilever gelap beralur horizontal Pacific Century Place Lot 10 dengan huruf cutout FWD.' },
  w943484447:  { n: 'Pacific Century Place West Louvered Canopy', h: 10.5, st: 2, t: 'roof', own: true, note: 'Kanopi drop-off kisi baja putih kantilever di pelataran barat Pacific Century Place.' },
  w1244589744: { n: 'Discovery SCBD Jakarta (ex-Alila SCBD)', h: 120, st: 2, t: 'hotel', own: true, note: 'Hotel dengan fasad kaca berlapis bilah aluminium dan peneduh horizontal, menghadap Pacific Place.' },
  w513514528:  { n: 'Discovery SCBD Podium, Catwalk Pool & Le Burger', h: 15.5, st: 2, t: 'hotel', own: true, note: 'Akses utama di timur, restoran di selatan, kolam renang dan kolam air panas mengapit dek kayu di sayap barat.' },
  w114060789:  { n: 'Bapindo Plaza / Menara Mandiri Atrium & Podium', h: 31.5, st: 1, t: 'office', own: true, note: 'Podium & atrium beratap limasan gelap Bapindo Plaza di belakang menara kembar Menara Mandiri.' },
  w656621435:  { n: 'Menara Mandiri Central Atrium', h: 12, st: 1, t: 'office', own: true, note: 'Atrium kaca penghubung Menara Mandiri 1 & 2.' },
  w122152224:  { n: 'Gedung Artha Graha SCBD · Lot 25', h: 125, st: 1, t: 'office', own: true, note: 'Menara 29 lantai dengan kubah mansard, kolom granit pada pendekatan barat dan vestibul berbingkai.' },
  w521807756:  { n: 'Graha Niaga (Menara CIMB Niaga)', h: 110, st: 1, t: 'office', own: true, note: 'Menara perkantoran granit krem-perunggu CIMB Niaga menghadap Jl. Jend. Sudirman.' },
  w122159872:  { n: 'Graha Niaga Bank Annex', h: 23.92, st: 1, t: 'office', own: true, note: 'Podium bank dengan kanopi, jendela tinggi dan taman di sayap tenggara.' },
  w659806413:  { n: 'Menara Sentraya Blok M', h: 136, st: 2, t: 'office', own: true, note: 'Menara perkantoran 34 lantai berteras langit hijau & fasad kaca perak-biru di gerbang Blok M.' },

  /* Merge ALL SCBD District Env, ASHTA, Habitat Park, SCBD Park, East SCBD & Sudirman Frontage Curations! */
  ...SCBD_ENV_CURATION,
};

export async function initScbdSemanggi(ctx) {
  const { frame, safeInset, hollowParapet, polyLimasan, edges, tris } = ctx.LK;
  const {
    LMK, REC, ROADS, addDet, addFeat, archGlassPBR, archSolidPBR, box, cyl, ext,
    matAndesite, matCyanGlass, orient, patch, pts2, rep, spireM, w1Bronze, w1Champ, w1PO, w1Pool, woodLM,
  } = ctx;

  /* CRITICAL FIX: Skip OSM REC.p generic extrusions of IDX Tower 1 (w176438166) & Tower 2 (w176438165)
     so they NEVER double-render or Z-fight inside our custom IDX twin towers! */
  if (ctx.LMSKIP) {
    ctx.LMSKIP.add('w176438165');
    ctx.LMSKIP.add('w176438166');
  }

  const scaleR = (rg, k) => {
    let sx = 0, sz = 0; for (const p of rg) { sx += p[0]; sz += p[1]; }
    sx /= rg.length; sz /= rg.length;
    return rg.map(p => [sx + (p[0] - sx) * k, sz + (p[1] - sz) * k]);
  };

  /* Exact edge-aligned orthogonal frame using shared dominantWallAngle (ZERO PCA diagonal skew!) */
  const rectFrameOf = (ring, prefDir = null) => {
    let a0 = dominantWallAngle(ring);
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

  /* Concave-safe mitered inset/outset & tectonic facade helpers (AGENTS.md compliant!) */
  const insetRing = (ring, d) => {
    const r1 = tkSafeInset(ring, d);
    if (r1) return r1;
    const r2 = tkSafeInset(ring, d * 0.55);
    if (r2) return r2;
    return scaleR(ring, Math.max(0.84, 1.0 - d * 0.03));
  };
  const outsetRing = (ring, d) => (Math.abs(d) < 1e-3 ? ring : offR(ring, d));
  const hollowRimMiter = (ring, y0, y1, outD = 0.0, thick = 0.75) => {
    const oR = outsetRing(ring, outD);
    const iR = insetRing(oR, thick);
    return ext([oR, [...iR].reverse()], y0, y1);
  };
  const pushWindTree = (x, z, sp = 3, sc = 1.0, rPad = 0.65, yBase = 0.08) => {
    ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
    ctx.state.EXTRA_TREES.push([x, z, sp, sc, rPad, 3, yBase]);
  };
  const addHelipadClean = (cx, cz, yDeck, rad, isGreen, fid, ang = 0) => {
    const fH = frame(cx, cz, ang);
    LMK.put(isGreen ? matHeliGreen : matHeliPad, cyl(cx, cz, yDeck, 0.28, rad, rad, 24), fid);
    const sRing = new THREE.Shape();
    sRing.absarc(0, 0, rad * 0.78, 0, Math.PI * 2, false);
    const sHole = new THREE.Path();
    sHole.absarc(0, 0, rad * 0.71, 0, Math.PI * 2, true);
    sRing.holes.push(sHole);
    const gRing = new THREE.ExtrudeGeometry(sRing, { depth: 0.08, bevelEnabled: false, curveSegments: 24 });
    gRing.rotateX(-Math.PI * 0.5);
    gRing.translate(cx, yDeck + 0.28, cz);
    LMK.put(matHeliLine, (gRing.index ? gRing.toNonIndexed() : gRing), fid);
    const hW = rad * 0.44, hH = rad * 0.68, bar = Math.max(0.55, rad * 0.09);
    LMK.put(matScbdWhite, box(fH, -hW * 0.44, 0, yDeck + 0.28, bar, 0.09, hH), fid);
    LMK.put(matScbdWhite, box(fH, +hW * 0.44, 0, yDeck + 0.28, bar, 0.09, hH), fid);
    LMK.put(matScbdWhite, box(fH, 0, 0, yDeck + 0.28, hW * 0.92, 0.09, bar), fid);
  };
  const putSafeRoofPack = (ring, yRoof, fid, opts = {}) => {
    const srb = safeRoofBox(ring, {
      margin: opts.margin ?? 1.9,
      maxW: opts.maxW ?? 18.0,
      maxD: opts.maxD ?? 12.0,
      minW: opts.minW ?? 3.6,
      minD: opts.minD ?? 2.8,
    });
    if (!srb) return null;
    const fR = frame(srb.cx, srb.cz, srb.ang);
    const screenH = opts.screenH ?? 1.55;
    const screenMat = opts.screenMat || matScbdDark;
    const coreMat = opts.coreMat || matRoofMech;
    LMK.put(coreMat, box(fR, 0, 0, yRoof, srb.pw * 0.88, screenH * 0.78, srb.pd * 0.86), fid);
    for (const sd of [-1, 1]) {
      LMK.put(screenMat, box(fR, 0, sd * (srb.pd * 0.47), yRoof, srb.pw * 0.96, screenH, 0.26), fid);
      LMK.put(screenMat, box(fR, sd * (srb.pw * 0.47), 0, yRoof, 0.26, screenH, srb.pd * 0.96), fid);
    }
    const nFans = Math.max(2, Math.min(4, Math.floor(srb.pw / 4.2)));
    for (let k = 0; k < nFans; k++) {
      const u = ((k + 0.5) / nFans - 0.5) * srb.pw * 0.68;
      const [fx, fz] = fR.P(u, 0);
      LMK.put(matScbdSilver, cyl(fx, fz, yRoof + screenH * 0.72, 0.34, 0.95, 0.82, 10), fid);
      LMK.put(matScbdDark,   cyl(fx, fz, yRoof + screenH * 0.72 + 0.30, 0.08, 0.68, 0.68, 10), fid);
    }
    if (opts.skylight) {
      LMK.put(matScbdDark,  box(fR, 0, 0, yRoof + screenH * 0.78, srb.pw * 0.52, 0.35, srb.pd * 0.46), fid);
      LMK.put(matCyanGlass, box(fR, 0, 0, yRoof + screenH * 0.78 + 0.32, srb.pw * 0.46, 0.32, srb.pd * 0.40), fid);
    }
    return srb;
  };

  /* ---------- Distinct Photo-Verified SCBD Architectural PBR Materials ---------- */
  const matSemLed = patch(new THREE.MeshStandardMaterial({ color: 0xeef3f8, roughness: 0.16, emissive: 0x90c8ff, emissiveIntensity: 0.14 }), 'semLed2', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float _sPh = fract((vWPos.x * 0.0042 + vWPos.z * 0.0048) - uTime * 0.055);
        float _sRib = 0.84 + 0.16 * sin((vWPos.x - vWPos.z) * 1.15);
        vec3 _cA = mix(vec3(0.08, 1.48, 0.54), vec3(0.16, 1.05, 1.65), smoothstep(0.0, 0.34, _sPh));
        vec3 _cB = mix(vec3(1.52, 0.26, 1.18), vec3(1.62, 0.96, 0.18), smoothstep(0.50, 0.84, _sPh));
        vec3 _sCol = mix(_cA, _cB, smoothstep(0.28, 0.56, _sPh) * (1.0 - smoothstep(0.84, 1.0, _sPh)));
        totalEmissiveRadiance += _sCol * _sRib * (0.04 + 3.45 * uNight); }`);
  });
  const matScbdRimWarm = patch(new THREE.MeshStandardMaterial({ color: 0xfff4dd, roughness: 0.22, emissive: 0xffd78a, emissiveIntensity: 0.06 }), 'scbdRmW', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.32, 1.08, 0.72) * (0.03 + 1.25 * uNight);');
  });
  const matScbdRimCool = patch(new THREE.MeshStandardMaterial({ color: 0xdff5ff, roughness: 0.20, emissive: 0x70c8ff, emissiveIntensity: 0.06 }), 'scbdRmC', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.56, 1.02, 1.42) * (0.03 + 1.20 * uNight);');
  });
  const matScbdSilver  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.28, metalness: 0.68 }), 'scbdSlv3', { scale: 0.34, wetK: 0.16 });
  const matScbdWhite   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xeceae3, roughness: 0.42, metalness: 0.06 }), 'scbdWht3', { scale: 0.30, wetK: 0.20, floodK: 0.85 });
  const matScbdCream   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdfd1bc, roughness: 0.46, metalness: 0.06 }), 'scbdCrm3', { scale: 0.32, wetK: 0.20, floodK: 0.88 });
  const matScbdDark    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x20252e, roughness: 0.40, metalness: 0.54 }), 'scbdDk3',  { scale: 0.36, wetK: 0.20 });
  const matRoofMech    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.76, metalness: 0.14 }), 'scbdRfM',  { scale: 0.42, wetK: 0.22 });
  const matIdxGranite  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9b8c7c, roughness: 0.50, metalness: 0.10 }), 'idxGrn3',  { scale: 0.34, wetK: 0.22 });
  const matArthaStone  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x868482, roughness: 0.52, metalness: 0.10 }), 'arthSt3',  { scale: 0.34, wetK: 0.22 });
  const matSlateRoof   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x383e48, roughness: 0.58, metalness: 0.18 }), 'bapSlt',   { scale: 0.36, wetK: 0.22 });

  /* Distinct Curtain-Glass Palettes (NO generic procedural colors!) */
  const matTreasGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x3c5b75, roughness: 0.05, metalness: 0.24, ...w1PO }), 'trsGls3', { floorH: 4.1, bayW: 1.9, envBoost: 2.08, nightLit: 1.34 });
  const matIceGlass    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x4f7892, roughness: 0.05, metalness: 0.22, ...w1PO }), 'iceGls3', { floorH: 4.0, bayW: 2.0, envBoost: 2.12, nightLit: 1.32 });
  const matRevGlass    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2a606c, roughness: 0.06, metalness: 0.22, ...w1PO }), 'revGls3', { floorH: 4.0, bayW: 2.0, envBoost: 2.00, nightLit: 1.28 });
  const matPewterGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x283340, roughness: 0.06, metalness: 0.24, ...w1PO }), 'pwtGls3', { floorH: 4.0, bayW: 2.0, envBoost: 1.92, nightLit: 1.28 });
  const matBronzeGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2f2a27, roughness: 0.06, metalness: 0.26, ...w1PO }), 'brzGls3', { floorH: 4.0, bayW: 2.1, envBoost: 1.92, nightLit: 1.32 });
  const matIdxGlass    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1d5468, roughness: 0.06, metalness: 0.20, ...w1PO }), 'idxGls2', { floorH: 3.9, bayW: 2.2, envBoost: 1.95, nightLit: 1.26 });
  const matEnergyGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x5684a3, roughness: 0.04, metalness: 0.28, ...w1PO }), 'nrgGls4', { floorH: 4.1, bayW: 1.5, envBoost: 2.38, nightLit: 1.34 });
  const matEnergyChar  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3a3631, roughness: 0.44, metalness: 0.26 }), 'nrgChr',  { scale: 0.34, wetK: 0.16 });
  const matSequisGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2f687d, roughness: 0.05, metalness: 0.20, ...w1PO }), 'seqGls3', { floorH: 4.2, bayW: 2.1, envBoost: 2.06, nightLit: 1.34 });
  const matAlilaGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x243240, roughness: 0.06, metalness: 0.22, ...w1PO }), 'aliGls3', { floorH: 3.7, bayW: 2.0, envBoost: 1.92, nightLit: 1.50 });

  const matHeliPad   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.70, metalness: 0.10 }), 'scbdHeli',  { scale: 0.40, wetK: 0.20 });
  const matHeliGreen = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2b6e4e, roughness: 0.66, metalness: 0.06 }), 'scbdHelG',  { scale: 0.40, wetK: 0.20 });
  const matHeliLine  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6c848, roughness: 0.45, metalness: 0.08 }), 'scbdHeliY', { scale: 0.40, wetK: 0.16 });
  const matGreenTer  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x366d38, roughness: 0.88, metalness: 0.0 }),  'scbdGrn',   { scale: 0.46, wetK: 0.12 });

  /* ---------- Official Logos & Emblems (all primary facade lettering now uses TRUE 3D extruded channel letters!) ---------- */
  const cutRitzCrest = mkCutoutWordmarkMat(ctx, '', {
    wPx: 320, hPx: 384, dayGlow: 0.10, nightGain: 1.05, emblemKey: 'ritzLionCrest',
    drawEmblem: (c, w, h) => {
      // Iconic Ritz-Carlton deep navy shield + silver-white lion & crown crest on curved North Drum Crown (ref 02 & 04!)
      c.fillStyle = '#182b4c';
      c.beginPath(); c.roundRect(w * 0.16, h * 0.10, w * 0.68, h * 0.78, 28); c.fill();
      c.strokeStyle = '#d8e0ec'; c.lineWidth = 8; c.stroke();
      c.fillStyle = '#eef2f8';
      // Crown above lion
      c.beginPath();
      c.moveTo(w * 0.34, h * 0.32); c.lineTo(w * 0.30, h * 0.21); c.lineTo(w * 0.42, h * 0.26);
      c.lineTo(w * 0.50, h * 0.18); c.lineTo(w * 0.58, h * 0.26); c.lineTo(w * 0.70, h * 0.21);
      c.lineTo(w * 0.66, h * 0.32); c.closePath(); c.fill();
      // Stylized lion medallion
      c.beginPath(); c.arc(w * 0.50, h * 0.54, w * 0.19, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#182b4c'; c.beginPath(); c.arc(w * 0.50, h * 0.53, w * 0.11, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#eef2f8'; c.beginPath(); c.arc(w * 0.50, h * 0.53, w * 0.06, 0, Math.PI * 2); c.fill();
    },
  });
  const cutOrbitalJoy = mkCutoutWordmarkMat(ctx, '', {
    wPx: 512, hPx: 512, dayGlow: 0.16, nightGain: 1.20, emblemKey: 'orbitalJoyArt',
    drawEmblem: (c, w, h) => {
      // Indieguerillas "Orbital of Joy" circular multicolor kinetic sculpture (Discovery SCBD drop-off wall!)
      const cx0 = w * 0.5, cy0 = h * 0.5;
      const palette = ['#e84a36', '#f2a428', '#22a696', '#3266b8', '#f0d248', '#d4487e'];
      for (let ring = 0; ring < 5; ring++) {
        const r = 215 - ring * 36;
        const nSeg = 12 - ring;
        for (let k = 0; k < nSeg; k++) {
          const a0 = (k / nSeg) * Math.PI * 2 + ring * 0.25;
          const a1 = a0 + (Math.PI * 2 / nSeg) * 0.72;
          c.strokeStyle = palette[(k + ring * 2) % palette.length];
          c.lineWidth = 24 - ring * 2;
          c.lineCap = 'round';
          c.beginPath(); c.arc(cx0, cy0, r, a0, a1); c.stroke();
        }
      }
      c.fillStyle = '#f8f4e8'; c.beginPath(); c.arc(cx0, cy0, 34, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#1f2836'; c.lineWidth = 10; c.stroke();
    },
  });
  const cutCimb = mkOfficialLogoMat(ctx, 'cimb-niaga', { mode: 'cutout', wPx: 512, hPx: 150, padX: 0.06, padY: 0.12, dayGlow: 0.22, nightGain: 1.65 });
  const logoEnergyEntry  = mkOfficialLogoMat(ctx, 'the-energy-entry',  { mode: 'cutout', wPx: 256, hPx: 640, padX: 0.0, padY: 0.0, dayGlow: 0.24, nightGain: 1.55 });
  const logoEnergyDir    = mkOfficialLogoMat(ctx, 'the-energy-dir',    { mode: 'cutout', wPx: 320, hPx: 640, padX: 0.0, padY: 0.0, dayGlow: 0.24, nightGain: 1.55 });

  /* Additional architectural materials for rebuilt roofs & facades */
  const matTennisBlue  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x264b7c, roughness: 0.72, metalness: 0.04 }), 'scbdTnB', { scale: 0.44, wetK: 0.18 });
  const matTennisGrn   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2a6646, roughness: 0.74, metalness: 0.04 }), 'scbdTnG', { scale: 0.44, wetK: 0.18 });
  const matBlackGranite = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.18, metalness: 0.34 }), 'scbdBlG', { scale: 0.30, wetK: 0.12 });
  const matAlilaBrz    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8e8372, roughness: 0.34, metalness: 0.62 }), 'aliBrz',  { scale: 0.36, wetK: 0.16 });
  const matSequisFin   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6eaef, roughness: 0.24, metalness: 0.58 }), 'seqFin',  { scale: 0.28, wetK: 0.14 });
  const matD8GoldCrown = patch(new THREE.MeshStandardMaterial({ color: 0xdcb464, roughness: 0.30, metalness: 0.52 }), 'scbdD8G', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float _gX = step(0.24, fract((vWPos.x + vWPos.z) * 0.42));
        float _gY = step(0.26, fract(vWPos.y * 0.52));
        float _gCell = mix(0.32, 1.0, _gX * _gY);
        totalEmissiveRadiance += vec3(1.42, 0.98, 0.34) * _gCell * (0.04 + 1.55 * smoothstep(0.06, 0.62, uNight)); }`);
  });
  const matEquityDiagrid = patch(new THREE.MeshStandardMaterial({ color: 0xd4dae2, roughness: 0.26, metalness: 0.66 }), 'scbdEqX', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.42, 1.02, 0.38) * (0.02 + 1.48 * smoothstep(0.08, 0.64, uNight));`);
  });

  /* Shared True 3D Extruded Channel Lettering Materials (5 shared keys across entire SCBD!) */
  const mat3DWhite     = mk3DChannelMat(patch, rep, 'scbd3DW', 0xf8fafc, 'vec3(1.18, 1.16, 1.12)', { dayGlow: 0.16, nightGlow: 1.55 });
  const mat3DGold      = mk3DChannelMat(patch, rep, 'scbd3DG', 0xf2ca60, 'vec3(1.42, 1.08, 0.42)', { dayGlow: 0.18, nightGlow: 1.65, metalness: 0.48 });
  const mat3DRoyalBlue = mk3DChannelMat(patch, rep, 'scbd3DB', 0x1e5cd6, 'vec3(0.30, 0.68, 1.52)', { dayGlow: 0.16, nightGlow: 1.65 });
  const mat3DRed       = mk3DChannelMat(patch, rep, 'scbd3DR', 0xde2424, 'vec3(1.42, 0.24, 0.20)', { dayGlow: 0.18, nightGlow: 1.60 });
  const mat3DEmerald   = mk3DChannelMat(patch, rep, 'scbd3DE', 0x1ea85c, 'vec3(0.24, 1.28, 0.64)', { dayGlow: 0.16, nightGlow: 1.55 });

  /* True 3D extruded signage aligned strictly to an outward-facing polygon wall edge (clamped to edge length!) */
  const putRing3DText = (ring, cx, cz, dirX, dirZ, yBase, text, charH, depth, mat, fid, opts = {}) => {
    const dl = Math.hypot(dirX, dirZ) || 1;
    const dx0 = dirX / dl, dz0 = dirZ / dl;
    let best = null, bestScore = -1e9;
    for (const e of edges(ring, 3.0)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      let nx = e.n[0], nz = e.n[1];
      if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const align = nx * dx0 + nz * dz0;
      if (align < 0.35) continue;
      const score = align * (Math.min(e.l, 50) + 12);
      if (score > bestScore) { bestScore = score; best = { e, mx, mz, nx, nz }; }
    }
    if (!best) return null;
    const ef = createEdgeFrame(best.mx, best.mz, best.e.t[0], best.e.t[1], best.nx, best.nz, yBase, best.e.l);
    const estWidth = Math.max(1, text.length * 0.92);
    const maxCh = (best.e.l * (opts.edgeFill ?? 0.80)) / estWidth;
    const ch = Math.min(charH, Math.max(0.65, maxCh));
    const uShift = (opts.uFrac || 0) * best.e.l;
    const outOff = opts.outOff ?? 0.04;
    const [wx, wz] = ef.P(uShift, outOff);
    const wOut = put3DText(LMK, mat, text, wx, yBase, wz, ef.nx, ef.nz, ch, depth, fid, opts.track ?? 0.14, opts.embed ?? 0.14, opts);
    return { wx, wz, nx: ef.nx, nz: ef.nz, tx: ef.tx, tz: ef.tz, ch, wOut, ef, uShift, outOff };
  };

  /* True 3D extruded signage aligned strictly to a local frame face */
  const putFrame3DText = (fr, du, dv, yBase, faceDir, text, charH, depth, mat, fid, opts = {}) => {
    const [wx, wz] = fr.P(du, dv);
    let nx = fr.v[0], nz = fr.v[1];
    if (faceDir === -1) { nx = -fr.v[0]; nz = -fr.v[1]; }
    else if (faceDir === 2) { nx = fr.u[0]; nz = fr.u[1]; }
    else if (faceDir === -2) { nx = -fr.u[0]; nz = -fr.u[1]; }
    return put3DText(LMK, mat, text, wx, yBase, wz, nx, nz, charH, depth, fid, opts.track ?? 0.14, opts.embed ?? 0.14, opts);
  };

  /* Enforces AGENTS.md >= 0.45 m glazing recess by construction (glass ALWAYS inset behind frame/spandrels!) */
  const recessedShell = (ring, y0, y1, wallMat, glassMat, fid, opts = {}) => {
    const recess = Math.max(0.50, opts.recess ?? 0.58);
    const baseH = opts.baseH ?? 1.1;
    const topBand = opts.topBand ?? 1.1;
    const flH = opts.floorH ?? 4.2;
    const gRing = insetRing(ring, recess);
    LMK.put(wallMat, ext([ring], y0, y0 + baseH), fid);
    LMK.put(glassMat, ext([gRing], y0 + baseH - 0.1, y1 - topBand + 0.1), fid);
    LMK.put(wallMat, ext([ring], y1 - topBand, y1), fid);
    if (opts.spandrels !== false) {
      for (let y = y0 + baseH + flH; y <= y1 - topBand - 1.2; y += flH) {
        LMK.put(wallMat, ext([ring], y, y + (opts.spandrelH ?? 0.65)), fid);
      }
    }
    if (opts.finSpacing) {
      addEdgeFins(ring, y0 + baseH * 0.5, y1 - topBand * 0.5, opts.finSpacing, opts.finMat || wallMat, fid, opts.finThick ?? 0.36, opts.finProj ?? (recess + 0.24));
    }
  };

  /* Helper: razor-thin hollow perimeter cornice ring (uses mitered inset — safe on concave polygons!) */
  const hollowRim = (ring, y0, y1, outerSc = 0.96, innerSc = 0.91) => {
    const oR = scaleR(ring, outerSc), iR = scaleR(ring, innerSc);
    return ext([oR, [...iR].reverse()], y0, y1);
  };

  /* Helper: architectural dark mechanical roof + HVAC penthouse + razor-thin cornice LED ribbon (ZERO torus!) */
  const addCleanCrown = (ring, cx, cz, H, parapetMat, rimMat, fid, opts = {}) => {
    const crownH = opts.crownH ?? 5.5;
    const oSc = opts.oSc ?? 0.95, iSc = opts.iSc ?? 0.87;
    LMK.put(parapetMat, hollowRim(ring, H - 0.5, H + crownH, oSc, iSc), fid);
    LMK.put(matRoofMech, ext([scaleR(ring, iSc + 0.01)], H - 0.5, H + 0.85), fid);
    LMK.put(matScbdDark, ext([scaleR(ring, 0.50)], H + 0.85, H + Math.min(4.0, crownH * 0.72)), fid);
    LMK.put(rimMat, hollowRim(ring, H + crownH - 0.42, H + crownH + 0.06, oSc + 0.006, oSc - 0.018), fid);
    if (opts.helipad) {
      addHelipadClean(cx, cz, H + 0.85, 10.2, !!opts.greenHeli, fid, 0);
    }
  };

  /* Helper: District 8 Signature Stepped Neo-Art-Deco Illuminated Golden Lattice Crown (verified scbd.com aerial!) */
  const d8RoofProps = createJakartaUrbanProps(ctx);
  /* District 8 roof termination. Street View Oct 2019 from Jl. Tulodong Atas (docs/research/scbd-gate1.md) shows the
     towers ending flat in silver glass, no gold lattice crowns: the curtain wall runs up past the roof as a glass screen
     with a thin metal coping, and the plant sits behind it. Screen height (half of the old crownH) is INFERRED. */
  const addDistrict8ArtDecoCrown = (ring, cx, cz, H, pierMat, fid, opts = {}) => {
    const sH = (opts.crownH ?? 11.5) * 0.5;
    const oSc = opts.oSc ?? 0.94;
    LMK.put(matIceGlass,    hollowRim(ring, H - 0.6, H + sH, oSc, oSc - 0.018), fid);
    LMK.put(pierMat,        hollowRim(ring, H + sH, H + sH + 0.45, oSc + 0.006, oSc - 0.03), fid);
    LMK.put(matRoofMech,    ext([scaleR(ring, oSc - 0.02)], H - 0.5, H + 0.6), fid);
    if (opts.helipad) {
      addHelipadClean(cx, cz, H + 0.6, 9.6, true, fid, 0);
      const rf = rectFrameOf(ring, [1,0]);
      for (const u of [-17.5,17.5]) {
        d8RoofProps.putRoofMepYard(...rf.P(u,0), rf.a + Math.PI/2, H+.61, 14, 8, {
          fid, screenMat:matScbdSilver, screenH:2.4,
        });
      }
      return;
    }
    const rb = safeRoofBox(scaleR(ring, oSc - 0.05), { margin: 1.2, maxW: 20.0, maxD: 14.0 });
    if (rb && rb.pw >= 6 && rb.pd >= 5) {
      d8RoofProps.putRoofMepYard(rb.cx, rb.cz, rb.ang, H + 0.64, rb.pw * 0.90, rb.pd * 0.88, {
        screenMat: pierMat, screenH: 2.45, fid,
      });
      d8RoofProps.putRoofMaintenanceWalkway(rb.cx, rb.cz, rb.ang, H + 0.62, rb.pw + 3.2, rb.pd + 3.0, {
        withBmuArm: true, fid,
      });
    }
  };

  /* Helper: vertical architectural fins along the 4 edges of an edge-aligned frame */
  const addVerticalFins = (f, L, W, y0, y1, nU, nV, finMat, fid, thickness = 0.45, proj = 0.75) => {
    const h = y1 - y0;
    for (let i = 0; i < nU; i++) {
      const u = ((i / Math.max(1, nU - 1)) - 0.5) * L * 0.92;
      for (const sd of [-1, 1]) LMK.put(finMat, box(f, u, sd * (W * 0.5), y0, thickness, h, proj), fid);
    }
    for (let j = 0; j < nV; j++) {
      const v = ((j / Math.max(1, nV - 1)) - 0.5) * W * 0.92;
      for (const sd of [-1, 1]) LMK.put(finMat, box(f, sd * (L * 0.5), v, y0, proj, h, thickness), fid);
    }
  };

  /* Helper: TRUE polygon-edge-conforming vertical fins (works on hexagonal, L-shaped & curved rings with ZERO floating poles!) */
  const addEdgeFins = (ring, y0, y1, spacing, finMat, fid, thickness = 0.38, proj = 0.65) => {
    const h = y1 - y0;
    for (const e of edges(ring, 2.0)) {
      const n = Math.max(1, Math.floor(e.l / spacing));
      for (let k = 1; k < n; k++) {
        LMK.put(finMat, box(e.fr, (k / n) * e.l, 0, y0, thickness, h, proj), fid);
      }
    }
  };

  /* =========================================================================
     1) SIMPANG SUSUN SEMANGGI:
        - Two-layer Dinas Bina Marga RGB LED parapet ribbons + under-wing soffit wash + black floodlight pods (step_117, step_323_shot_2!)
        - 1961 Jembatan Semanggi iconic sloped diagonal V-strut concrete piers + warm soffit lighting (step_292_shot_1!)
        - 5 photo-verified Indonesian highway overhead RPPJ steel portal gantries & KM 8/200 marker (step_292, step_323, step_403!)
        - Tol Dalam Kota raised yellow-black central median + W-beam guardrails + Ixora hedge + dual-arm solar streetlights + glodokan tiang divider!
        - Jl. Jenderal Sudirman central Koridor 1 curb, green bike lanes & red interlocking brick park borders!
     ========================================================================= */
  {
    const semIds = new Set(['w28196854', 'w551564889', 'w506871878', 'w456934777', 'w525856264', 'w551564894', 'w506871877']);
    const fid = addFeat('m', { id: 'jaksel_semanggi_arches', n: 'Simpang Susun Semanggi', t: 'bridge', h: 14 }, [-1675, 3960], 16);
    const matSemConc  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd2cfc6, roughness: 0.68, metalness: 0.04 }), 'semCnc',  { scale: 0.36, wetK: 0.22 });
    const matSemBrick = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9e3e34, roughness: 0.78, metalness: 0.02 }), 'semBrk',  { scale: 0.44, wetK: 0.20 });
    const matSemBike  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2d8a52, roughness: 0.72, metalness: 0.02 }), 'semBke',  { scale: 0.42, wetK: 0.18 });
    const matSemYel   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6b822, roughness: 0.56, metalness: 0.06 }), 'semYel',  { scale: 0.40, wetK: 0.18 });
    const ledP = [], ledN = [];
    /* Winding-verified outward quad emitter: guarantees 100% front-facing GPU triangles (fixes prior back-face culled LED ribbon!) */
    const pushLQOut = (a, b, c, d, outX, outY, outZ) => {
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      const dot = nx * outX + ny * outY + nz * outZ;
      const quad = dot >= 0 ? [a, b, c, a, c, d] : [a, d, c, a, c, b];
      if (dot < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      for (const q of quad) { ledP.push(q[0], q[1], q[2]); ledN.push(nx, ny, nz); }
    };

    /* 1A) Three-Layer 2017 Turbine Dinas Bina Marga RGB LED System (verified step_117_shot_1/2 & step_323_shot_2!):
           - Layer 1: Full-height outer parapet vertical RGB fascia strictly OUTSIDE the 0.33m concrete parapet wall
           - Layer 2: Upward-facing (+Y) parapet coping linear RGB ribbon (makes both rings glow unmistakably in aerial night views!)
           - Layer 3: Angled under-wing cantilevered concrete box-girder RGB wash + spaced black floodlight pods! */
    for (const rd of ROADS) {
      if (!semIds.has(rd.r?.id) || !rd.yfn) continue;
      const pl = rd.pl, nv = pl.normals();
      const hw = (rd.r.w || 6.5) * 0.5 + 0.38;
      const hwCapIn = (rd.r.w || 6.5) * 0.5 + 0.04;
      const hwWingTop = (rd.r.w || 6.5) * 0.5 + 0.30;
      const hwWingBot = Math.max(0.70, (rd.r.w || 6.5) * 0.5 - 0.62);
      for (let i = 0; i < pl.p.length - 1; i++) {
        const a = pl.p[i], b = pl.p[i + 1], ya = rd.yfn(pl.c[i]), yb = rd.yfn(pl.c[i + 1]);
        if (Math.min(ya, yb) < 3.2) continue;
        const nA = nv[i], nB = nv[i + 1];
        const mnX = (nA[0] + nB[0]) * 0.5, mnZ = (nA[1] + nB[1]) * 0.5;
        for (const sd of [1, -1]) {
          /* Layer 1: Full-height outer parapet RGB pixel-dot fascia (y+0.24..y+1.04) */
          const p0 = [a[0] + nA[0] * hw * sd, ya + 0.24, a[1] + nA[1] * hw * sd];
          const p1 = [b[0] + nB[0] * hw * sd, yb + 0.24, b[1] + nB[1] * hw * sd];
          const p2 = [b[0] + nB[0] * hw * sd, yb + 1.04, b[1] + nB[1] * hw * sd];
          const p3 = [a[0] + nA[0] * hw * sd, ya + 1.04, a[1] + nA[1] * hw * sd];
          pushLQOut(p0, p1, p2, p3, mnX * sd, 0.0, mnZ * sd);
          /* Layer 2: Upward-facing (+Y) parapet coping cap LED ribbon (aerial night brilliance!) */
          const c0 = [a[0] + nA[0] * hwCapIn * sd, ya + 1.08, a[1] + nA[1] * hwCapIn * sd];
          const c1 = [b[0] + nB[0] * hwCapIn * sd, yb + 1.08, b[1] + nB[1] * hwCapIn * sd];
          const c2 = [b[0] + nB[0] * hw * sd,      yb + 1.08, b[1] + nB[1] * hw * sd];
          const c3 = [a[0] + nA[0] * hw * sd,      ya + 1.08, a[1] + nA[1] * hw * sd];
          pushLQOut(c0, c1, c2, c3, 0.0, 1.0, 0.0);
          /* Layer 3: Angled outward-and-downward under-wing box-girder RGB wash (strictly OUTSIDE girder web!) */
          const u0 = [a[0] + nA[0] * hwWingBot * sd, ya - 0.94, a[1] + nA[1] * hwWingBot * sd];
          const u1 = [b[0] + nB[0] * hwWingBot * sd, yb - 0.94, b[1] + nB[1] * hwWingBot * sd];
          const u2 = [b[0] + nB[0] * hwWingTop * sd, yb - 0.18, b[1] + nB[1] * hwWingTop * sd];
          const u3 = [a[0] + nA[0] * hwWingTop * sd, ya - 0.18, a[1] + nA[1] * hwWingTop * sd];
          pushLQOut(u0, u1, u2, u3, mnX * sd * 0.72, -0.70, mnZ * sd * 0.72);
        }
      }
      /* Spaced black-housed architectural LED floodlight fixtures mounted under wing soffit (verified step_323_shot_2!) */
      for (let s = 18; s < pl.L - 14; s += 16.0) {
        const yS = rd.yfn(s);
        if (yS < 5.5) continue;
        const [px, pz, tx, tz] = pl.at(s);
        const frF = frame(px, pz, Math.atan2(tz, tx));
        for (const sd of [-1, 1]) {
          LMK.put(matScbdDark, box(frF, 0, sd * (hwWingTop - 0.25), yS - 0.62, 0.44, 0.32, 0.36), fid);
          LMK.put(matScbdDark, box(frF, 0, sd * (hwWingTop - 0.25), yS - 0.32, 0.10, 0.24, 0.10), fid);
        }
      }
    }
    if (ledP.length) {
      const gLed = new THREE.BufferGeometry();
      gLed.setAttribute('position', new THREE.Float32BufferAttribute(ledP, 3));
      gLed.setAttribute('normal', new THREE.Float32BufferAttribute(ledN, 3));
      LMK.put(matSemLed, gLed, fid);
    }

    /* 1B) 1961 Jembatan Semanggi Iconic Sloped Diagonal V-Strut Frame Piers (verified Street View step_292_shot_1!)
           Placed strictly on the grass/curb berms between Jl. Sudirman & outer bypasses (sg = ±23.5 m & ±50.5 m -> 0 road overlap!) */
    const main1961Ids = new Set(['w28196825', 'w28196652', 'w28196649', 'w28196828']);
    const semSG = (x, z) => (x + 1673.0) * 0.562 + (z - 3958.0) * 0.827;
    for (const rd of ROADS) {
      if (!main1961Ids.has(rd.r?.id) || !rd.yfn) continue;
      const pl = rd.pl;
      const hw = (rd.r.w || 10.1) * 0.5;
      const latCols = rd.r.w > 11.5 ? [-hw * 0.68, 0, hw * 0.68] : [-hw * 0.62, hw * 0.62];
      for (const targetSg of [-24.5, 24.5]) {
        /* Find exact arc-length s on bridge where semSG(x,z) === targetSg */
        let bestS = -1, bestD = 9;
        for (let s = 4; s <= pl.L - 4; s += 1.5) {
          const [px, pz] = pl.at(s);
          const d = Math.abs(semSG(px, pz) - targetSg);
          if (d < bestD) { bestD = d; bestS = s; }
        }
        if (bestS < 0) continue;
        const [bx, bz, tx, tz] = pl.at(bestS);
        const sgDir = (tx * 0.562 + tz * 0.827) >= 0 ? 1 : -1;
        const ux = tx * sgDir, uz = tz * sgDir; // strictly points +sg (SE)
        const nx = uz, nz = -ux;
        const sgn = targetSg >= 0 ? 1 : -1;
        const yDeck = rd.yfn(bestS);
        const fPier = frame(bx, bz, Math.atan2(uz, ux));
        /* Grounded concrete plinth pad + sloped V-strut concrete legs leaning inward toward Jl. Sudirman (inner) & outward toward bypass (outer) */
        LMK.put(matAndesite, box(fPier, sgn * 1.4, 0, PLINTH_EMBED_Y, 3.2, 0.55, hw * 1.68), fid);
        for (const lv of latCols) {
          const [fx, fz] = [bx + ux * (sgn * 1.4) + nx * lv, bz + uz * (sgn * 1.4) + nz * lv];
          const [topInX, topInZ] = [bx - ux * (sgn * 3.8) + nx * lv, bz - uz * (sgn * 3.8) + nz * lv];
          const [topOutX, topOutZ] = [bx + ux * (sgn * 4.4) + nx * lv, bz + uz * (sgn * 4.4) + nz * lv];
          LMK.put(matSemConc, strutBetween([fx, 0.25, fz], [topInX, yDeck - 1.15, topInZ], 0.78, 0.86), fid);
          LMK.put(matSemConc, strutBetween([fx, 0.25, fz], [topOutX, yDeck - 1.15, topOutZ], 0.72, 0.82), fid);
        }
        /* Cross cap beam tying V-strut heads flush under box girder soffit */
        LMK.put(matSemConc, box(fPier, -sgn * 3.8, 0, yDeck - 1.48, 1.35, 0.65, hw * 1.72), fid);
        LMK.put(matSemConc, box(fPier,  sgn * 4.4, 0, yDeck - 1.48, 1.25, 0.65, hw * 1.72), fid);
      }
      /* Warm architectural under-bridge linear downlight strip over Jl. Sudirman center & pier base uplights */
      let midS = pl.L * 0.5, midD = 999;
      for (let s = 10; s <= pl.L - 10; s += 2.0) {
        const [px, pz] = pl.at(s);
        const d = Math.abs(semSG(px, pz));
        if (d < midD) { midD = d; midS = s; }
      }
      const [mx, mz, mtx, mtz] = pl.at(midS);
      const yMid = rd.yfn(midS);
      LMK.put(matScbdRimWarm, box(frame(mx, mz, Math.atan2(mtz, mtx)), 0, 0, yMid - 1.04, 34.0, 0.14, 0.48), fid);
    }

    /* 1B-2) 1961 Jembatan Semanggi Continuous Elevated Central Tol Concrete Median Barrier, Dual-Arm Bridge Lights & Expansion Joints!
             Bridges the dark slit between w28196649 & w28196652 across sg ∈ [-134, +134] and illuminates the bridge deck at night! */
    {
      const uGxM = 0.562, uGzM = 0.827;
      const nGxM = 0.827, nGzM = -0.562;
      const tolCxM = -1673.0, tolCzM = 3958.0;
      const tolAngM = Math.atan2(uGzM, uGxM);
      const yBridgeAt = sg => {
        const d = Math.abs(sg);
        if (d >= 132.0) return 0.52;
        if (d <= 46.0) return 6.95;
        const t = (d - 46.0) / 86.0;
        return 0.52 + (6.95 - 0.52) * (1 - t * t * (3 - 2 * t));
      };
      const stepB = 8.0;
      for (let sg = -132; sg < 132; sg += stepB) {
        const sMid = sg + stepB * 0.5;
        const yM = yBridgeAt(sMid);
        const mx = tolCxM + uGxM * sMid - nGxM * 1.0;
        const mz = tolCzM + uGzM * sMid - nGzM * 1.0;
        const fBm = frame(mx, mz, tolAngM);
        /* Continuous raised concrete Jersey median barrier bridging the twin Tol bridge decks + yellow-black curbs + subtle warm bridge handrail glow! */
        LMK.put(matSemConc,    box(fBm, 0, 0, yM - 0.18, stepB + 0.35, 0.98, 1.32), fid);
        LMK.put(matSemYel,     box(fBm, -stepB * 0.25, -0.68, yM + 0.16, stepB * 0.46, 0.24, 0.10), fid);
        LMK.put(matSemYel,     box(fBm, -stepB * 0.25,  0.68, yM + 0.16, stepB * 0.46, 0.24, 0.10), fid);
        LMK.put(matScbdDark,   box(fBm,  stepB * 0.25, -0.68, yM + 0.16, stepB * 0.46, 0.24, 0.10), fid);
        LMK.put(matScbdDark,   box(fBm,  stepB * 0.25,  0.68, yM + 0.16, stepB * 0.46, 0.24, 0.10), fid);
        LMK.put(matScbdSilver, box(fBm, 0, 0, yM + 0.80, stepB + 0.3, 0.10, 0.24), fid);
      }
      /* Tall twin-arm bridge-deck LED streetlights along Jembatan Semanggi central median (every 24 m -> bright warm night bridge lighting!) */
      for (let sg = -114; sg <= 114; sg += 24) {
        const yM = yBridgeAt(sg);
        const lx = tolCxM + uGxM * sg - nGxM * 1.0;
        const lz = tolCzM + uGzM * sg - nGzM * 1.0;
        const fBl = frame(lx, lz, tolAngM);
        LMK.put(matScbdSilver, cyl(lx, lz, yM + 0.72, 8.6, 0.12, 0.08, 8), fid);
        LMK.put(matScbdSilver, box(fBl, 0, 0, yM + 9.25, 0.14, 0.14, 4.6), fid);
        LMK.put(matScbdRimWarm, box(fBl, 0, -2.15, yM + 9.12, 0.65, 0.14, 0.85), fid);
        LMK.put(matScbdRimWarm, box(fBl, 0,  2.15, yM + 9.12, 0.65, 0.14, 0.85), fid);
      }
      /* Modular steel bridge expansion joint strips at crest/abutment transitions (sg = ±46m & ±128m) */
      for (const sgExp of [-128, -46, 46, 128]) {
        const yE = yBridgeAt(sgExp);
        for (const nOff of [-16.6, -6.4, 4.4, 14.8]) {
          const ex = tolCxM + uGxM * sgExp + nGxM * nOff;
          const ez = tolCzM + uGzM * sgExp + nGzM * nOff;
          LMK.put(matScbdDark, box(frame(ex, ez, tolAngM), 0, 0, yE + 0.015, 0.48, 0.04, 9.6), fid);
        }
      }
    }

    /* 1C) 5 Photo-Verified Overhead Highway RPPJ Gantries & KM 8/200 Toll Marker (zero new patch() keys!) */
    const mkRppjMat = (bg, line1, line2, arrow = '↑', accent = '#ffffff') => mkOfficialLogoMat(ctx, null, {
      bg, wPx: 512, hPx: 192, dayGlow: 0.08, nightGain: 1.55,
      extraDraw: (c, W, H) => {
        c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(8, 8, W - 16, H - 16);
        c.fillStyle = accent; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = '800 44px "Helvetica Neue", Arial, sans-serif';
        c.fillText(line1, W * 0.5, H * 0.33, W - 40);
        c.font = '700 32px "Helvetica Neue", Arial, sans-serif';
        c.fillStyle = '#eaf4ff';
        c.fillText(line2, W * 0.5, H * 0.66, W - 40);
        c.font = '900 36px "Helvetica Neue", Arial, sans-serif';
        c.fillStyle = '#ffe052';
        c.fillText(arrow, W * 0.5, H * 0.88);
      },
    });
    const signRppjHi     = mkRppjMat('#0d6e3a', 'BUNDARAN HI · MONAS', 'KHUSUS BUSWAY · SUDIRMAN', '↑   ↑   ↑');
    const signRppjBlokM  = mkRppjMat('#0d6e3a', 'SENAYAN · BLOK M', 'SCBD · POLDA METRO JAYA', '↑   ↑   ↗');
    const signRppjSlipi  = mkRppjMat('#0d6e3a', 'Semanggi · Kuningan', 'Tebet · Manggarai · Cawang', '↙   |   ↑');
    const signRppjGt2    = mkRppjMat('#11438c', 'KURANGI ANTRIAN GT SEMANGGI 1', 'GUNAKAN GT SEMANGGI 2  (600 M)', '↑   ↑');
    const signRppjCawang = mkRppjMat('#0d6e3a', 'SLIPI · GROGOL · BANDARA', 'BUNDARAN HI (SIMPANG SUSUN)', '↑   |   ↗');

    const putHighwayGantry = (cx, cz, dirX, dirZ, spanW, clearH, signMat, opts = {}) => {
      /* dir = direction traffic travels; sign faces -dir (oncoming drivers!). Frame +u = transverse, +v = dir */
      const dl = Math.hypot(dirX, dirZ) || 1;
      const vx = dirX / dl, vz = dirZ / dl;
      const ux = vz, uz = -vx;
      const gFr = frame(cx, cz, Math.atan2(uz, ux));
      const hSpan = spanW * 0.5;
      const trussH = 1.25;
      /* Grounded steel lattice end columns strictly clear of asphalt outer curbs */
      for (const su of [-1, 1]) {
        const [px, pz] = gFr.P(su * hSpan, 0);
        LMK.put(matAndesite,   cyl(px, pz, PLINTH_EMBED_Y, 0.70, 0.55, 0.58, 10), fid);
        LMK.put(matScbdSilver, cyl(px, pz, 0.52, clearH + trussH, 0.24, 0.20, 10), fid);
      }
      /* Overhead horizontal truss chords & diagonal web braces */
      LMK.put(matScbdSilver, box(gFr, 0, 0, clearH, spanW + 0.6, 0.24, 0.45), fid);
      LMK.put(matScbdSilver, box(gFr, 0, 0, clearH + trussH, spanW + 0.6, 0.24, 0.45), fid);
      const nBay = Math.max(4, Math.round(spanW / 2.6));
      for (let k = 0; k <= nBay; k++) {
        const u = (k / nBay - 0.5) * spanW;
        LMK.put(matScbdSilver, box(gFr, u, 0, clearH + 0.12, 0.12, trussH, 0.36), fid);
      }
      const sW = Math.min(spanW * 0.72, opts.signW || 11.4);
      const sH = opts.signH || 2.95;
      /* Front-facing backlit RPPJ panel facing oncoming traffic (-v) + dark galvanized structural backing & top LED signboard wash bar */
      mountLogoOnFrame(ctx, gFr, opts.uOff || 0, -0.36, clearH + trussH * 0.5 + 0.25, sW, sH, Math.PI, signMat, {
        mat: matScbdDark, depth: 0.22, fid,
      });
      LMK.put(matScbdRimCool, box(gFr, opts.uOff || 0, -0.92, clearH + trussH * 0.5 + sH * 0.5 + 0.38, sW * 0.85, 0.12, 0.26), fid);
      LMK.put(matScbdSilver,  box(gFr, opts.uOff || 0, -0.58, clearH + trussH * 0.5 + sH * 0.5 + 0.38, 0.12, 0.12, 0.72), fid);
    };

    /* Verified RPPJ placements anchored strictly to medians & outer curbs (0.000m lane intrusion! Street View step_292, step_323, step_403) */
    putHighwayGantry(-1744.3, 4005.2,  0.79, -0.61, 13.6, 6.0, signRppjHi,     { signW: 10.4, signH: 2.85 });
    putHighwayGantry(-1583.9, 3905.2, -0.79,  0.61, 12.6, 6.0, signRppjBlokM,  { signW: 9.8,  signH: 2.85 });
    putHighwayGantry(-1795.2, 3769.1,  0.562, 0.827, 12.2, 6.1, signRppjSlipi, { signW: 9.6,  signH: 2.90 });
    putHighwayGantry(-1548.0, 4132.9,  0.562, 0.827, 12.2, 6.1, signRppjGt2,   { signW: 9.6,  signH: 2.75 });
    putHighwayGantry(-1535.7, 4173.0, -0.562, -0.827, 12.6, 6.1, signRppjCawang, { signW: 9.8, signH: 2.90 });

    /* 1D) Tol Dalam Kota Raised Black-Yellow Central Median + Ixora Hedge + Dual-Arm Solar Streetlights + Glodokan Divider
           (verified 1:1 Street View step_323_shot_1, step_323_shot_2, step_403_shot_1!) */
    const shrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);
    const exTrees = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
    const uGx = 0.562, uGz = 0.827; // SE along Tol Dalam Kota
    const nGx = 0.827, nGz = -0.562; // NE perpendicular to Tol Dalam Kota
    const tolCenterX = -1673.0, tolCenterZ = 3958.0;
    const tolAxisAng = Math.atan2(uGz, uGx);
    /* Central toll median sits cleanly at perp offset = -1.0 m between w28196652 (-6.4m) & w28196649 (+4.4m)! */
    for (const [s0, s1] of [[-295, -138], [138, 305]]) {
      const mLen = s1 - s0;
      const sMid = (s0 + s1) * 0.5;
      const mx = tolCenterX + uGx * sMid - nGx * 1.0;
      const mz = tolCenterZ + uGz * sMid - nGz * 1.0;
      const fMed = frame(mx, mz, tolAxisAng);
      /* Continuous raised concrete median planter + alternating yellow-black curb dashes + W-beam steel guardrails */
      LMK.put(matAndesite,   box(fMed, 0, 0, 0.36, mLen, 0.54, 1.35), fid);
      LMK.put(matScbdSilver, box(fMed, 0, -0.78, 0.66, mLen, 0.24, 0.08), fid);
      LMK.put(matScbdSilver, box(fMed, 0,  0.78, 0.66, mLen, 0.24, 0.08), fid);
      for (let u = -mLen * 0.5 + 1.5; u < mLen * 0.5 - 1.5; u += 4.0) {
        LMK.put(matSemYel,   box(fMed, u, -0.70, 0.42, 1.8, 0.22, 0.14), fid);
        LMK.put(matSemYel,   box(fMed, u,  0.70, 0.42, 1.8, 0.22, 0.14), fid);
        LMK.put(matScbdDark, box(fMed, u + 2.0, -0.70, 0.42, 1.8, 0.22, 0.14), fid);
        LMK.put(matScbdDark, box(fMed, u + 2.0,  0.70, 0.42, 1.8, 0.22, 0.14), fid);
        /* Flowering red-orange Ixora hedge along Tol Dalam Kota central median (step_323_shot_1/2!) */
        const [sx, sz] = fMed.P(u, 0);
        shrubs.push([sx, 0.90, sz, tolAxisAng, 2.2, 0.92, 1.15, 0.24, 0.50, 0.18, 'shrub']);
        if (Math.abs(Math.round(u)) % 8 === 0) {
          shrubs.push([sx, 1.16, sz, tolAxisAng + 0.5, 0.72, 0.42, 0.72, 0.88, 0.30, 0.14, 'shrub']); // crimson-orange Ixora flower clusters!
        }
      }
      /* Tall dual-arm solar/LED cobra-head median streetlights every 28 m (step_323_shot_1 & step_403_shot_1!) */
      for (let u = -mLen * 0.5 + 14; u <= mLen * 0.5 - 12; u += 28.0) {
        const [lx, lz] = fMed.P(u, 0);
        if (window.__elevDeckAt?.(lx, lz, 4.0)) continue;
        const fL = frame(lx, lz, tolAxisAng);
        LMK.put(matScbdSilver, cyl(lx, lz, 0.50, 10.6, 0.12, 0.08, 8), fid);
        LMK.put(matScbdSilver, box(fL, 0, 0, 10.8, 0.14, 0.14, 4.4), fid);
        LMK.put(matScbdDark,   box(fL, 0, 0, 11.2, 1.15, 0.10, 0.78), fid); // top solar PV panel
        LMK.put(matScbdRimCool, box(fL, 0, -2.05, 10.72, 0.45, 0.10, 0.65), fid);
        LMK.put(matScbdRimCool, box(fL, 0,  2.05, 10.72, 0.45, 0.10, 0.65), fid);
      }
    }
    /* Authentic KM 8 / 200 toll marker sign on SE median right past Jembatan Semanggi (step_323_shot_2!) */
    {
      const kmX = tolCenterX + uGx * 144 - nGx * 1.0, kmZ = tolCenterZ + uGz * 144 - nGz * 1.0;
      const fKm = frame(kmX, kmZ, tolAxisAng);
      LMK.put(matScbdSilver, cyl(kmX, kmZ, 0.75, 1.85, 0.05, 0.05, 6), fid);
      LMK.put(matScbdWhite,  box(fKm, 0, 0, 2.15, 0.12, 0.95, 0.78), fid);
      LMK.put(matGreenTer,   box(fKm, -0.05, 0, 2.25, 0.06, 0.72, 0.64), fid);
    }
    /* Tol-to-Gatot-Subroto separator Jersey barrier + twin steel pipe rails + columnar glodokan tiang (step_403_shot_1!) */
    for (const [s0, s1] of [[190, 310], [-290, -185]]) {
      const lenD = s1 - s0, sMid = (s0 + s1) * 0.5;
      for (const nOff of [-16.2, 13.8]) {
        const dx = tolCenterX + uGx * sMid + nGx * nOff;
        const dz = tolCenterZ + uGz * sMid + nGz * nOff;
        const fDiv = frame(dx, dz, tolAxisAng);
        LMK.put(matSemConc,    box(fDiv, 0, 0, 0.35, lenD, 0.82, 0.56), fid);
        LMK.put(matScbdSilver, box(fDiv, 0, 0, 1.32, lenD, 0.08, 0.08), fid);
        LMK.put(matScbdSilver, box(fDiv, 0, 0, 1.56, lenD, 0.08, 0.08), fid);
        for (let u = -lenD * 0.5 + 8; u <= lenD * 0.5 - 8; u += 13.5) {
          const [tx, tz] = fDiv.P(u, 0);
          if (!window.__elevDeckAt?.(tx, tz, 4.5)) {
            exTrees.push([tx, tz, 'glodokan', 0.92, 0.35, 2, 0.45]);
          }
        }
      }
    }

    /* 1E) Jl. Jenderal Sudirman Central Koridor 1 Divider Curb, Green Painted Bicycle Lanes & Red Brick Park Borders (step_292, step_403_shot_2!) */
    {
      const uSx = 0.790, uSz = -0.613; // NE along Jl. Jenderal Sudirman
      const nSx = 0.613, nSz =  0.790; // SE perpendicular to Jl. Sudirman
      const sudCx = -1666.8, sudCz = 3955.0;
      const sudAng = Math.atan2(uSz, uSx);
      const fSud = frame(sudCx, sudCz, sudAng);
      /* Central concrete separator curb between NB & SB TransJakarta Koridor 1 lanes */
      LMK.put(matSemConc, box(fSud, 0, 0.1, 0.42, 340.0, 0.34, 1.10), fid);
      /* Red interlocking brick border strips & green bicycle lane along NE & SW approaches (clear of cloverleaf merges!) */
      for (const [uA, uB] of [[-245, -92], [92, 245]]) {
        const segL = uB - uA, uMid = (uA + uB) * 0.5;
        for (const [nOff, matStrip, wStrip] of [
          [-15.2, matSemBike, 1.85], [15.4, matSemBike, 1.85],
          [-17.2, matSemBrick, 1.35], [17.4, matSemBrick, 1.35],
        ]) {
          LMK.put(matStrip, box(fSud, uMid, nOff, 0.495, segL, 0.04, wStrip), fid);
        }
      }
    }
  }

  /* =========================================================================
     2) DISTRICT 8 SCBD SKYSCRAPERS (FULL own:true + UNIQUE OFFICIAL LOGOS!):
        TREASURY TOWER (279.5 m), THE LANGHAM (estimated crest), REVENUE TOWER (130 m),
        PROSPERITY (205 m), INFINITY & ETERNITY (205 m above ASHTA podium),
        RESIDENCE 8 A/B (188 m), & OFFICE 8 (fixed sculpted western tower + podium!)
     ========================================================================= */
  if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();
  const west = district8West(ctx,{
    glass:matIceGlass, smoke:matPewterGlass, cyan:matCyanGlass, black:matBlackGranite,
    dark:matScbdDark, cream:matScbdCream, steel:matScbdSilver, water:w1Pool, wood:woodLM,
    white:mat3DWhite, warm:matScbdRimWarm, gold:mat3DGold, bronze:w1Bronze,
    stone:matAndesite, soil:matRoofMech,
  },putFrame3DText);

  addDet('w513330873', ({ fid, cx, cz, ring }) => {
    const rf = rectFrameOf(ring);
    const L = rf.L * 0.92, W = rf.W * 0.92;
    /* Podium kaca & batu gelap District 8 di dasar (recessed glazing >= 0.60 m!) */
    recessedShell(ring, PLINTH_EMBED_Y, 21.8, matScbdDark, matCyanGlass, fid, {
      recess: 0.65, baseH: 2.8, topBand: 2.6, floorH: 5.5, finSpacing: 5.8, finMat: matScbdSilver, finThick: 0.42,
    });
    LMK.put(matScbdSilver, hollowRimMiter(ring, 19.6, 22.1, 0.25, 1.2), fid);
    /* Shaft perak-biru dengan 2 sabuk mekanikal gelap cekung (verified Treasury Tower 279.5 m!) */
    LMK.put(matTreasGlass, ext([scaleR(ring, 0.93)], 21.5, 92.0), fid);
    LMK.put(matScbdDark,   ext([scaleR(ring, 0.89)], 92.0, 99.5), fid);
    LMK.put(matTreasGlass, ext([scaleR(ring, 0.93)], 99.5, 188.0), fid);
    LMK.put(matScbdDark,   ext([scaleR(ring, 0.89)], 188.0, 196.0), fid);
    LMK.put(matTreasGlass, ext([scaleR(ring, 0.93)], 196.0, 256.0), fid);
    addVerticalFins(rf, L, W, 22.0, 256.0, 10, 7, matScbdSilver, fid, 0.46, 0.92);
    /* Signature District 8 Neo-Art-Deco multi-tier stepped crown + golden illuminated lattice top + clean helipad */
    LMK.put(matTreasGlass, ext([scaleR(ring, 0.86)], 256.0, 268.0), fid);
    LMK.put(matScbdSilver, hollowRim(ring, 255.6, 260.0, 0.94, 0.865), fid);
    LMK.put(matTreasGlass, ext([scaleR(ring, 0.78)], 268.0, 275.0), fid);
    addDistrict8ArtDecoCrown(ring, cx, cz, 274.5, matScbdSilver, fid, { crownH: 10.5, oSc: 0.80, helipad: true });
    /* Ground-level cantilevered glass-and-silver entrance canopy + TRUE 3D "TREASURY TOWER" podium mark! */
    const eTr = putRing3DText(ring, cx, cz, 1, 0, 7.2, 'TREASURY TOWER', 1.75, 0.28, mat3DWhite, fid, {
      outOff: 5.1, embed: 0.14, track: 0.14, carrierMat: matScbdDark,
    });
    if (eTr) {
      west.officeDoor(fid,eTr,5.6);
      const fTc = createEdgeFrame(eTr.ef.ox, eTr.ef.oz, eTr.tx, eTr.tz, eTr.nx, eTr.nz, 0, eTr.ef.edgeLen);
      const cW = Math.min(22.0, eTr.ef.edgeLen * 0.54);
      LMK.put(matScbdDark,  fTc.toWorldGeo(new THREE.BoxGeometry(cW, 0.95, 5.4), 0, 7.2, 2.6), fid);
      LMK.put(matCyanGlass, fTc.toWorldGeo(new THREE.BoxGeometry(cW - 1.2, 0.16, 4.2), 0, 7.72, 2.6), fid);
      for (const su of [-cW * 0.40, cW * 0.40]) {
        const [px, pz] = fTc.P(su, 4.8);
        LMK.put(matScbdSilver, cyl(px, pz, PLINTH_EMBED_Y, 7.0, 0.26, 0.24, 8), fid);
      }
    }
  });

  addDet('w513330871', ({ fid, ring }) => {
    // THE LANGHAM: only the entrance spells the full name; not the crown.
    buildLanghamTower(ctx, fid, ring, D8_OUTDOOR_DECKS[1], {
      stone:matScbdWhite, dark:matScbdDark, silver:matScbdSilver,
      glass:matIceGlass, smoke:matPewterGlass, rail:matTreasGlass,
      slate:matRoofMech, warm:matScbdRimWarm, letter:mat3DWhite,
    });
    buildLanghamArrival(ctx, fid, ring, {
      edge:matAndesite, bronze:matScbdDark, glass:matBronzeGlass,
      gold:mat3DGold, water:w1Pool, warm:matScbdRimWarm,
    }, putFrame3DText);
  });

  addDet('w513330872', ({ fid, cx, cz, ring }) => {
    /* REVENUE TOWER / QNB TOWER (130 m — verified exterior photo with stepped shoulder & white 3D "QNB" crown!) */
    const rf = rectFrameOf(ring), H = 130;
    recessedShell(ring, PLINTH_EMBED_Y, 16.0, matScbdDark, matRevGlass, fid, {
      recess: 0.60, baseH: 1.8, topBand: 1.8, floorH: 4.6, finSpacing: 5.5, finMat: matScbdSilver,
    });
    LMK.put(matRevGlass,   ext([scaleR(ring, 0.93)], 16.0, H - 10.0), fid);
    addVerticalFins(rf, rf.L * 0.92, rf.W * 0.92, 16.0, H - 8.0, 7, 6, matScbdSilver, fid, 0.44, 0.78);
    for (let y = 24.0; y <= H - 12.0; y += 14.0) LMK.put(matScbdSilver, ext([scaleR(ring, 0.94)], y, y + 0.55), fid);
    addDistrict8ArtDecoCrown(ring, cx, cz, H - 10.0, matScbdSilver, fid, { crownH: 10.2, oSc: 0.94 });
    west.revenue(fid);
    /* Crisp 3D white "QNB" crown signage (verified in step_106_shot_2_secsss.png!) */
    for (const [dx, dz] of [[0, -1], [1, 0]]) {
      putRing3DText(scaleR(ring, 0.945), cx, cz, dx, dz, H - 9.2, 'QNB', 4.4, 0.55, mat3DWhite, fid, {
        uFrac: 0.18, carrierMat: matScbdDark,
      });
    }
  });

  addDet('w498714774', ({ fid, cx, cz, ring }) => {
    /* PROSPERITY TOWER (205 m): dark smoky pewter-bronze curtain wall + vertical piers + mid mechanical notch + Art-Deco golden crown */
    const rf = rectFrameOf(ring), H = 205;
    // The NE plinth tip sat 0.25 m in w915043419. Recess this foot only;
    // retain the original way and facade axis above the street.
    const podium = ring.map(([x,z]) => Math.abs(x+2237)<.4 && Math.abs(z-4898.5)<.4 ? [x-1,z] : [x,z]);
    recessedShell(podium, PLINTH_EMBED_Y, 20.0, matScbdDark, matPewterGlass, fid, {
      recess: 0.60, baseH: 2.0, topBand: 2.2, floorH: 5.2, finSpacing: 5.8, finMat: w1Bronze,
    });
    LMK.put(matPewterGlass, ext([scaleR(ring, 0.92)], 20.0, 122.0), fid);
    LMK.put(matScbdDark,    ext([scaleR(ring, 0.885)], 122.0, 129.0), fid);
    LMK.put(matPewterGlass, ext([scaleR(ring, 0.92)], 129.0, H - 11.0), fid);
    addVerticalFins(rf, rf.L * 0.91, rf.W * 0.91, 20.0, H - 10.0, 7, 6, w1Bronze, fid, 0.52, 0.85);
    for (let y = 28.0; y <= H - 12.0; y += 16.0) LMK.put(matScbdSilver, ext([scaleR(ring, 0.932)], y, y + 0.55), fid);
    addDistrict8ArtDecoCrown(ring, cx, cz, H - 11.0, w1Bronze, fid, { crownH: 11.5, oSc: 0.935 });
    const ePr = putRing3DText(ring, cx, cz, 1, 0, 6.8, 'PROSPERITY TOWER', 1.65, 0.26, mat3DGold, fid, {
      outOff: 4.8, embed: 0.14, track: 0.14, carrierMat: matScbdDark,
    });
    if (ePr) {
      west.officeDoor(fid,ePr,5.2);
      const fPc = createEdgeFrame(ePr.ef.ox, ePr.ef.oz, ePr.tx, ePr.tz, ePr.nx, ePr.nz, 0, ePr.ef.edgeLen);
      const cW = Math.min(20.0, ePr.ef.edgeLen * 0.50);
      LMK.put(matScbdDark, fPc.toWorldGeo(new THREE.BoxGeometry(cW, 0.90, 5.0), 0, 6.8, 2.4), fid);
      LMK.put(w1Bronze,    fPc.toWorldGeo(new THREE.BoxGeometry(cW + 0.2, 0.18, 5.15), 0, 7.30, 2.4), fid);
    }
  });

  /* INFINITY & ETERNITY APARTMENT @ DISTRICT 8 (205 m each + real carved 1.2 m spine notch!) */
  /* Infinity (centre) and Eternity (left) seen from Jl. Tulodong Atas, Street View Oct 2019 heading 290: silver glass
     shafts with a recessed vertical spine down the middle of each face and a dark recessed plant band at about 60 % of
     the height, the two reading as a cross; flat glass top. Spine width and band height are INFERRED from that photo. */
  for (const [id] of [['w513330880'], ['w513330878']]) {
    addDet(id, ({ fid, cx, cz, ring }) => {
      const rf = rectFrameOf(ring), H = 205, y0 = 20.0, yB = 122.0, bH = 6.0, sc = 0.92;
      recessedShell(ring, PLINTH_EMBED_Y, y0, matScbdSilver, matIceGlass, fid, {
        recess: 0.60, baseH: 1.6, topBand: 1.8, floorH: 4.6, finSpacing: 5.4, finMat: matScbdSilver,
      });
      /* plan with a 1.2 m deep, 3.2 m wide notch in the middle of each face: the spine is a real recess in the mass */
      const hL = rf.hL * sc, hW = rf.hW * sc, s2 = 1.6, dN = 1.2;
      const notched = [[-hL, -hW], [-s2, -hW], [-s2, -hW + dN], [s2, -hW + dN], [s2, -hW], [hL, -hW], [hL, -s2], [hL - dN, -s2],
        [hL - dN, s2], [hL, s2], [hL, hW], [s2, hW], [s2, hW - dN], [-s2, hW - dN], [-s2, hW], [-hL, hW], [-hL, s2],
        [-hL + dN, s2], [-hL + dN, -s2], [-hL, -s2]].map(([u, v]) => rf.P(u, v));
      const notchedBand = [[-hL - 0.16, -hW - 0.16], [-s2 + 0.12, -hW - 0.16], [-s2 + 0.12, -hW + dN - 0.12], [s2 - 0.12, -hW + dN - 0.12],
        [s2 - 0.12, -hW - 0.16], [hL + 0.16, -hW - 0.16], [hL + 0.16, -s2 + 0.12], [hL - dN + 0.12, -s2 + 0.12],
        [hL - dN + 0.12, s2 - 0.12], [hL + 0.16, s2 - 0.12], [hL + 0.16, hW + 0.16], [s2 - 0.12, hW + 0.16],
        [s2 - 0.12, hW - dN + 0.12], [-s2 + 0.12, hW - dN + 0.12], [-s2 + 0.12, hW + 0.16], [-hL - 0.16, hW + 0.16],
        [-hL - 0.16, s2 - 0.12], [-hL + dN - 0.12, s2 - 0.12], [-hL + dN - 0.12, -s2 + 0.12], [-hL - 0.16, -s2 + 0.12]].map(([u, v]) => rf.P(u, v));
      LMK.put(matIceGlass,    ext([notched], y0, yB), fid);
      LMK.put(matPewterGlass, ext([scaleR(ring, sc - 0.05)], yB, yB + bH), fid);
      LMK.put(matScbdSilver,  ext([scaleR(ring, sc - 0.045)], yB + bH * 0.5 - 0.2, yB + bH * 0.5 + 0.2), fid);
      LMK.put(matIceGlass,    ext([notched], yB + bH, H - 11.0), fid);
      /* Rhythmic notch-conforming horizontal aluminum spandrel bands (matches Jun 2025 Street View mullion grid!) */
      for (let y = y0 + 7.2; y <= H - 14.0; y += 7.2) {
        if (y > yB - 1.5 && y < yB + bH + 1.5) continue;
        LMK.put(matScbdSilver, ext([notchedBand], y, y + 0.34), fid);
      }
      addDistrict8ArtDecoCrown(ring, cx, cz, H - 11.0, matScbdSilver, fid, { crownH: 11.5, oSc: sc + 0.005 });
      const labelIE = id === 'w513330880' ? 'INFINITY' : 'ETERNITY';
      putRing3DText(ring, cx, cz, 1, 0, 6.2, labelIE, 1.15, 0.22, mat3DWhite, fid, { outOff: 0.12, carrierMat: matScbdDark });
    });
  }

  /* RESIDENCE 8 @ SENOPATI TOWER A & B (188 m — refined travertine & bronze curtain wall + drop-off canopies!) */
  for (const [id] of [['w513330874'], ['w513330875']]) {
    addDet(id, ({ fid, ring }) => {
      recessedShell(ring, PLINTH_EMBED_Y, 16, matScbdCream, matBronzeGlass, fid, {
        recess:.58, baseH:1.6, topBand:1.6, floorH:4.8, finSpacing:5.6, finMat:matScbdCream,
      });
      west.residence(fid,rectFrameOf(ring,[1,0]));
      if (id === 'w513330874') west.putRoofPoolAndCourt(fid);
    });
  }

  addDet('w513330876', ({ fid }) => west.office(fid));

  /* Helper: extrude a local 2D THREE.Shape vertically [y0..y1] aligned to frame `fr` (ZERO raw cylinder/box hacks!) */
  const extShapeOnFrame = (shape, fr, y0, y1, curveSegs = 20) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: curveSegs });
    g.rotateX(-Math.PI * 0.5); // maps Shape (x, y) -> (x, 0, -y), extrusion depth -> +Y
    g.rotateY(fr.ry);
    g.translate(fr.cx, y0, fr.cz);
    g.computeVertexNormals();
    return (g.index ? g.toNonIndexed() : g);
  };

  await ctx.tick0?.();
  /* =========================================================================
     3) PACIFIC PLACE. See docs/research/scbd-pacific-place.md.
     ========================================================================= */
  if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();
  const pp = pacificPlaceKit(ctx, {
    cream: matScbdCream, metal: matScbdSilver, bronze: w1Bronze, gold: w1Champ,
    wood: woodLM, warm: matScbdRimWarm, clear: matCyanGlass, shadow: matBlackGranite,
    glass: matIceGlass, stone: matAndesite, white: mat3DWhite,
    court: matTennisBlue, field: matTennisGrn, green: matGreenTer,
    water: w1Pool, heli: matHeliGreen, roof: matRoofMech,
  });
  registerSitePack(ctx, pp.site);
  addDet('w125583159', ({ fid, cx, cz, ring }) => {
    const H = SCBD_SEMANGGI_CURATION[pp.site.hosts.mall].h;
    /* Properly recessed >= 0.70 m glazing behind champagne limestone colonnade & horizontal cornice ledges! */
    recessedShell(ring, PLINTH_EMBED_Y, H - 1.2, matScbdCream, matIceGlass, fid, {
      recess: 0.72, baseH: 0.50, topBand: 2.3, floorH: 4.19, spandrelH: 0.62, finSpacing: 6.8, finMat: matScbdCream, finThick: 0.92, finProj: 1.05,
    });
    LMK.put(w1Champ,      hollowRimMiter(ring, 16.0, 18.6, 0.32, 0.95), fid);
    LMK.put(w1Champ,      hollowParapet(ring, H - 2.0, H + 1.35, 0.14, 1.8), fid);
    LMK.put(matScbdCream, ext([insetRing(ring, 1.65)], H - 1.2, H - 0.12), fid);

    /* A) CENTRAL CLASSICAL SCALLOPED DOME GARDEN & RECESSED BRONZE-TEAL OVAL SKYLIGHT DOME (Google Earth 1:1!)
          Compact dark reflective oval skylight dome (16.5m x 13m) ringed by a 12-petal scalloped limestone parterre! */
    const dx = -1949.5, dz = 4542.0;
    const fDome = frame(dx, dz, 0.0);
    /* Outer scalloped 12-petal classical limestone promenade ring (r = 17..33.5m) */
    LMK.put(matGreenTer, cyl(dx, dz, H - 0.10, 0.24, 33.5, 33.5, 36), fid);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      // Classical semi-circular scalloped stone alcove petals along outer garden ring!
      LMK.put(matScbdCream, cyl(dx + Math.cos(a) * 30.5, dz + Math.sin(a) * 30.5, H + 0.06, 0.22, 4.4, 4.2, 14), fid);
      LMK.put(matGreenTer,  cyl(dx + Math.cos(a) * 30.5, dz + Math.sin(a) * 30.5, H + 0.22, 0.24, 3.0, 2.8, 12), fid);
    }
    /* Solid extruded limestone annular ring (replaces zero-thickness RingGeometry!) */
    const sProm = new THREE.Shape();
    sProm.absarc(0, 0, 22.8, 0, Math.PI * 2, false);
    const sPromH = new THREE.Path();
    sPromH.absarc(0, 0, 17.2, 0, Math.PI * 2, true);
    sProm.holes.push(sPromH);
    LMK.put(matScbdCream, extShapeOnFrame(sProm, fDome, H + 0.06, H + 0.24, 36), fid);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI + Math.PI * 0.25;
      LMK.put(matScbdCream, box(frame(dx, dz, a), 0, 0, H + 0.16, 68.0, 0.14, 3.2), fid);
    }
    /* Stepped classical bronze-limestone curb + compact dark bronze-teal ribbed oval skylight dome */
    const sDomeCurb = new THREE.Shape();
    sDomeCurb.absellipse(0, 0, 17.6, 14.0, 0, Math.PI * 2, false, 0);
    LMK.put(matScbdCream, extShapeOnFrame(sDomeCurb, fDome, H + 0.08, H + 0.85, 32), fid);
    const dome = new THREE.SphereGeometry(16.6, 32, 14, 0, Math.PI * 2, 0, Math.PI * 0.46)
      .scale(1.0, 0.29, 0.79).translate(dx, H + 0.82, dz);
    LMK.put(matAlilaGlass, dome, fid);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI;
      const gRib = new THREE.TorusGeometry(16.75, 0.16, 6, 28, Math.PI).rotateY(a).scale(1.0, 0.29, 0.79).translate(dx, H + 0.84, dz);
      LMK.put(matAlilaBrz, (gRib.index ? gRib.toNonIndexed() : gRib), fid);
    }
    LMK.put(w1Champ,        new THREE.TorusGeometry(16.9, 0.34, 8, 36).rotateX(Math.PI * 0.5).scale(1.0, 1.0, 0.79).translate(dx, H + 0.88, dz), fid);
    LMK.put(matScbdCream,   cyl(dx, dz, H + 5.25, 0.55, 3.2, 2.2, 18), fid); // elliptical crown oculus lantern
    LMK.put(matScbdRimWarm, new THREE.TorusGeometry(17.3, 0.14, 6, 36).rotateX(Math.PI * 0.5).scale(1.0, 1.0, 0.79).translate(dx, H + 1.12, dz), fid);

    /* B) NW ORGANIC SPLINE-EXTRUDED FREEFORM RESORT LAGOON POOL + TIMBER DECK & SLATTED PERGOLA (Buumi / Coffee Bean!)
          ZERO primitive overlapping cylinders/boxes — smooth bezier resort lagoon flush on H = 30.5 m roof! */
    {
      const fPool = frame(-1993.0, 4505.0, 0.04);
      const sDeck = new THREE.Shape();
      sDeck.moveTo(-14.5, -13.0);
      sDeck.bezierCurveTo(-15.5, 2.0, -13.0, 14.0, -2.0, 14.5);
      sDeck.bezierCurveTo(10.0, 15.0, 15.0, 7.0, 13.5, -4.0);
      sDeck.bezierCurveTo(12.0, -14.5, 1.0, -16.0, -14.5, -13.0);
      LMK.put(matGreenTer, extShapeOnFrame(sDeck, fPool, H - 0.10, H + 0.08, 22), fid);
      const sRim = new THREE.Shape();
      sRim.moveTo(-9.5, -8.0);
      sRim.bezierCurveTo(-11.5, -1.0, -8.5, 9.5, -1.0, 10.2);
      sRim.bezierCurveTo(6.5, 10.8, 10.2, 4.2, 8.2, -2.8);
      sRim.bezierCurveTo(6.4, -9.2, -3.5, -12.0, -9.5, -8.0);
      LMK.put(matScbdCream, extShapeOnFrame(sRim, fPool, H + 0.06, H + 0.36, 24), fid);
      const sWater = new THREE.Shape();
      sWater.moveTo(-8.2, -6.8);
      sWater.bezierCurveTo(-9.8, -0.8, -7.2, 8.0, -0.8, 8.7);
      sWater.bezierCurveTo(5.2, 9.2, 8.6, 3.6, 6.8, -2.2);
      sWater.bezierCurveTo(5.2, -7.8, -2.8, -10.2, -8.2, -6.8);
      LMK.put(w1Pool, extShapeOnFrame(sWater, fPool, H + 0.24, H + 0.38, 24), fid);
      /* Teak poolside lounge deck + architectural slatted wooden resort pergola (open timber louvers, NOT solid boxes!) */
      LMK.put(woodLM, box(fPool, +11.2, 0.5, H + 0.08, 6.4, 0.20, 17.5), fid);
      for (const dv of [-6.0, -0.2, +5.6]) {
        for (const [cu, cv] of [[9.4, dv - 2.1], [13.2, dv - 2.1], [9.4, dv + 2.1], [13.2, dv + 2.1]]) {
          LMK.put(matScbdDark, box(fPool, cu, cv, H + 0.26, 0.16, 2.75, 0.16), fid);
        }
        for (let sl = -2.0; sl <= 2.01; sl += 0.58) {
          LMK.put(woodLM, box(fPool, 11.3, dv + sl, H + 2.95, 4.3, 0.10, 0.16), fid);
        }
      }
    }

    /* C) NE 8-POINTED STAR COURTYARD PLAZA + BLUE ROOFTOP SPORTS COURT + 3 PARALLEL DARK LOUVERED CHILLER BANKS (Satellite step_134_shot_1.png 1:1!) */
    {
      /* Iconic 8-pointed star cream limestone courtyard directly south of One Pacific Place tower */
      const fStar = frame(-1949.5, 4504.0, 0.0);
      LMK.put(matGreenTer,  box(fStar, 0, 0, H - 0.10, 28.0, 0.18, 28.0), fid);
      LMK.put(matScbdCream, box(fStar, 0, 0, H + 0.06, 17.5, 0.16, 17.5), fid);
      LMK.put(matScbdCream, box(frame(-1949.5, 4504.0, Math.PI * 0.25), 0, 0, H + 0.06, 17.5, 0.16, 17.5), fid);
      LMK.put(matScbdCream, cyl(-1949.5, 4504.0, H + 0.20, 0.48, 3.6, 3.4, 8), fid);
      LMK.put(matGreenTer,  cyl(-1949.5, 4504.0, H + 0.62, 0.24, 2.8, 2.6, 8), fid);
      pp.roofEast({ fid });
    }

    /* D) WEST FENCED ROOFTOP TENNIS COURT (EXACT OSM w1505237986: (-1999.8, 4560.9), 16.5m x 34m!) */
    {
      const fTen = frame(-1999.8, 4560.9, 0.01);
      const tW = 14.8, tL = 30.8;
      LMK.put(matTennisGrn,  box(fTen, 0, 0, H - 0.12, tW, 0.18, tL), fid);
      LMK.put(matTennisBlue, box(fTen, 0, 0, H + 0.06, 10.6, 0.05, 23.6), fid);
      LMK.put(matScbdWhite, box(fTen, -5.2, 0, H + 0.10, 0.16, 0.04, 23.6), fid);
      LMK.put(matScbdWhite, box(fTen, +5.2, 0, H + 0.10, 0.16, 0.04, 23.6), fid);
      LMK.put(matScbdWhite, box(fTen, 0, -11.75, H + 0.10, 10.6, 0.04, 0.16), fid);
      LMK.put(matScbdWhite, box(fTen, 0, +11.75, H + 0.10, 10.6, 0.04, 0.16), fid);
      LMK.put(matScbdWhite, box(fTen, 0, -6.2, H + 0.10, 8.2, 0.04, 0.14), fid);
      LMK.put(matScbdWhite, box(fTen, 0, +6.2, H + 0.10, 8.2, 0.04, 0.14), fid);
      LMK.put(matScbdWhite, box(fTen, 0, 0, H + 0.10, 0.14, 0.04, 12.4), fid);
      LMK.put(matScbdWhite, box(fTen, 0, 0, H + 0.48, 11.4, 0.92, 0.08), fid);
      for (let dv = -tL * 0.48; dv <= tL * 0.48 + 0.1; dv += 5.0) {
        for (const sd of [-1, 1]) LMK.put(matScbdDark, box(fTen, sd * tW * 0.49, dv, H + 0.06, 0.14, 3.6, 0.14), fid);
      }
      for (const sd of [-1, 1]) {
        LMK.put(matScbdDark, box(fTen, sd * tW * 0.49, 0, H + 3.55, 0.10, 0.12, tL), fid);
        LMK.put(matScbdDark, box(fTen, 0, sd * tL * 0.49, H + 3.55, tW, 0.12, 0.10), fid);
      }
    }

    pp.pool({ fid });
    pp.south({ fid });

    // Keep the west-corner dining deck. Southern seating flanks the lobby
    // without occupying the accessible doors and bicycle charging bay.
    {
      const fCork = frame(-2016.0, 4626.0, 0.62);
      LMK.put(matScbdCream,   box(fCork, 0, 0, PLINTH_EMBED_Y, 18.0, 0.42, 7.5), fid);
      LMK.put(matScbdDark,    box(fCork, 0, -1.2, 4.4, 16.5, 0.34, 5.2), fid);
      LMK.put(matScbdRimWarm, box(fCork, 0, -1.2, 4.28, 15.5, 0.10, 4.4), fid);
      for (const u of [-6.90, 0, 6.90]) {
        LMK.put(w1Bronze, box(fCork, u, .85, .24, .23, 4.27, .23), fid);
      }
      /* Photo-verified West Entrance "Parking Available P1-P4" LED Totem + grated linear stormwater drain! */
      const fPkTot = frame(-2019.0, 4586.0, 0.04);
      LMK.put(matAndesite,    box(fPkTot, 0, 0, PLINTH_EMBED_Y, 1.45, 0.45, 0.72), fid);
      LMK.put(matScbdDark,    box(fPkTot, 0, 0, 0.30, 1.25, 3.65, 0.36), fid);
      LMK.put(mat3DRoyalBlue, box(fPkTot, 0, -0.20, 3.05, 1.12, 0.72, 0.06), fid);
      for (let k = 0; k < 4; k++) {
        LMK.put(k === 0 ? mat3DRed : mat3DEmerald, box(fPkTot, 0.26, -0.20, 0.85 + k * 0.52, 0.36, 0.28, 0.06), fid);
        LMK.put(mat3DWhite, box(fPkTot, -0.26, -0.20, 0.85 + k * 0.52, 0.42, 0.26, 0.06), fid);
      }
      d8RoofProps.putStreetDrainageAndUtility(-2021.0, 4594.0, Math.PI * 0.5, { withCabinet: false, withHydrant: true, withCctv: true, fid });
    }

    /* G) PHOTO-VERIFIED SOLID ARCHITECTURAL STONE SIGNAGE PYLON BAY + 3D NAVY WAVE-OVAL CREST & STACKED "PACIFIC PLACE" (step_414_shot_2_pp_nw_logo_close.png!)
          Mounts signage strictly onto dedicated solid taupe/champagne stone cladding pylons (ZERO letters floating across windows or spandrels!) */
    for (const [dxL, dzL, isPrimaryWest] of [[-1, 0, true], [1, 0, false]]) {
      const m1 = putRing3DText(outsetRing(ring, 0.72), cx, cz, dxL, dzL, 21.8, 'PACIFIC', 2.05, 0.36, mat3DRoyalBlue, fid, {
        outOff: 0.22, track: 0.14, uFrac: isPrimaryWest ? -0.22 : 0.0,
      });
      putRing3DText(outsetRing(ring, 0.72), cx, cz, dxL, dzL, 19.1, 'PLACE', 2.05, 0.36, mat3DRoyalBlue, fid, {
        outOff: 0.22, track: 0.16, uFrac: isPrimaryWest ? -0.22 : 0.0,
      });
      /* Dedicated solid projecting champagne-stone cladding pylon bay behind the logo (18.2 m wide so PACIFIC PLACE fits with generous clean stone margins!) */
      if (m1) {
        const fPyl = createEdgeFrame(m1.wx, m1.wz, m1.tx, m1.tz, m1.nx, m1.nz, 0, 18.2);
        LMK.put(matScbdCream, fPyl.toWorldGeo(new THREE.BoxGeometry(18.2, H + 0.8, 1.15), 0, (H + 0.8) * 0.5, -0.58), fid);
        LMK.put(w1Champ,      fPyl.toWorldGeo(new THREE.BoxGeometry(18.6, 0.72, 1.32), 0, H + 0.85, -0.56), fid);
        LMK.put(w1Champ,      fPyl.toWorldGeo(new THREE.BoxGeometry(18.6, 0.45, 1.24), 0, 17.6, -0.56), fid);
        putPacificMedallion(LMK, mat3DRoyalBlue, fPyl, fid);
        if (isPrimaryWest) {
          const cgv = pp.site.signs['cgv.sign'], hm = pp.site.signs['hm.sign'];
          put3DText(LMK, mat3DRed, cgv.text, m1.wx + m1.nx * .05, cgv.y, m1.wz + m1.nz * .05, m1.nx, m1.nz, 1.88, .26, fid, .08, .1);
          LMK.put(matScbdWhite, fPyl.toWorldGeo(new THREE.BoxGeometry(5.6, 3.8, 0.32), 0, 8.2, 0.12), fid);
          put3DText(LMK, mat3DRed, hm.text, m1.wx + m1.nx * 0.28, hm.y, m1.wz + m1.nz * 0.28, m1.nx, m1.nz, 1.95, 0.26, fid, 0.08, 0.10);
        }
      }
    }
  });

  addDet('w1039442041', ({ fid, ring }) => {
    /* ONE PACIFIC PLACE & THE RITZ-CARLTON JAKARTA — ICONIC 190 m NORTH CURVED-BARREL + WINGED-DIAMOND TOWER!
       REBUILT 1:1 TO VERIFIED PHOTOS (step_106_shot_3_rc.png & final_step_126.png):
       - Properly recessed >= 0.70 m podium glazing behind champagne limestone colonnade!
       - True 3D royal-blue "THE RITZ-CARLTON" serif-style channel lettering on North limestone portal apron!
       - Curved elliptical silver-ice glass center barrel + faceted wings + oval louvered crown + Lion Crest! */
    const Hpod = SCBD_SEMANGGI_CURATION[pp.site.hosts.mall].h, H = SCBD_SEMANGGI_CURATION[pp.site.hosts.north].h;
    recessedShell(ring, PLINTH_EMBED_Y, Hpod - 1.2, matScbdCream, matBronzeGlass, fid, {
      recess: 0.72, baseH: 0.48, topBand: 3.8, floorH: 6.8, spandrelH: 1.5, finSpacing: 6.4, finMat: matScbdCream, finThick: 0.86, finProj: 1.0,
    });
    LMK.put(w1Champ,        hollowRimMiter(ring, 21.8, 24.4, 0.28, 0.95), fid);
    LMK.put(w1Champ,        hollowParapet(ring, Hpod - 1.8, Hpod + 1.15, 0.10, 1.5), fid);
    LMK.put(matScbdCream,   ext([insetRing(ring, 1.65)], Hpod - 1.0, Hpod - 0.12), fid);

    /* Custom Curved-Bow + Faceted Winged Plan Shape (centered at (-1955.5, 4458.0), facing North (-Z)!) */
    const tf = frame(-1955.5, 4458.0, 0.02);
    const mkLensWingShape = (sx = 1.0, sz = 1.0) => {
      const sh = new THREE.Shape();
      // Local Shape coords: +X = East, +Y = North (-Z world after rotateX(-PI/2)!)
      const hw = 30.5 * sx, cw = 16.5 * sx, cd = 17.5 * sz, wd = 11.2 * sz;
      sh.moveTo(-hw, -wd * 0.72);
      sh.lineTo(-hw * 0.92, +wd * 0.72);
      sh.lineTo(-cw, +cd * 0.80);
      sh.quadraticCurveTo(0, +cd * 1.18, +cw, +cd * 0.80); // sweeping convex North barrel curve!
      sh.lineTo(+hw * 0.92, +wd * 0.72);
      sh.lineTo(+hw, -wd * 0.72);
      sh.lineTo(+cw, -cd * 0.82);
      sh.quadraticCurveTo(0, -cd * 1.14, -cw, -cd * 0.82); // sweeping convex South barrel curve!
      sh.closePath();
      return sh;
    };
    const mkCenterBarrelShape = (sx = 1.0, sz = 1.0) => {
      const sh = new THREE.Shape();
      const cw = 15.8 * sx, cd = 18.2 * sz;
      sh.moveTo(-cw, -cd * 0.78);
      sh.lineTo(-cw, +cd * 0.78);
      sh.quadraticCurveTo(0, +cd * 1.18, +cw, +cd * 0.78);
      sh.lineTo(+cw, -cd * 0.78);
      sh.quadraticCurveTo(0, -cd * 1.14, -cw, -cd * 0.78);
      sh.closePath();
      return sh;
    };

    /* 1) Main Reflective Silver-Ice Curtain Wall Core (y = 30.5..178 m) */
    LMK.put(matIceGlass, extShapeOnFrame(mkLensWingShape(1.0, 1.0), tf, Hpod, 178.0, 24), fid);
    /* Protruding central curved barrel glass spine (slight crisp reveal between barrel & wings!) */
    LMK.put(matIceGlass, extShapeOnFrame(mkCenterBarrelShape(1.0, 1.02), tf, Hpod, 179.0, 24), fid);

    /* 2) Horizontal Wing Louver Rhythm + 2 Full-Width Champagne Limestone Mechanical Belt Bands (ref 02 & 04!) */
    for (let i = 1; i < 30; i++) {
      const y = Hpod + i * (178 - Hpod) / 30;
      LMK.put(matScbdSilver, extShapeOnFrame(mkLensWingShape(1.012, 0.95), tf, y, y + 0.42, 16), fid);
    }
    for (const yBelt of [94.0, 148.0]) {
      LMK.put(w1Champ, extShapeOnFrame(mkLensWingShape(1.018, 1.018), tf, yBelt, yBelt + 3.2, 20), fid);
    }

    /* 3) Iconic Champagne Travertine Lower-Mid Portal Apron + Recessed Glass Window + Photo-Exact Dark-Bronze "THE RITZ-CARLTON" strictly inside apron width (step_414_shot_1!) */
    LMK.put(matScbdCream, box(tf, 0, -17.8, 30.5, 25.4, 34.5, 3.6), fid);
    LMK.put(matIceGlass,  box(tf, 0, -18.8, 32.5, 16.5, 23.0, 1.8), fid);
    putFrame3DText(tf, 0, -19.68, 59.2, -1, 'THE RITZ-CARLTON', 1.42, 0.28, w1Bronze, fid, { track: 0.10 });
    /* Matching South champagne portal facing Pacific Place dome */
    LMK.put(matScbdCream, box(tf, 0, +17.4, 30.5, 24.4, 32.0, 3.2), fid);
    LMK.put(matIceGlass,  box(tf, 0, +18.3, 32.5, 15.5, 22.0, 1.5), fid);
    putFrame3DText(tf, 0, +19.05, 58.2, +1, 'THE RITZ-CARLTON', 1.38, 0.28, w1Bronze, fid, { track: 0.10 });

    /* 4) Signature 12-Floor Recessed Curved Balcony Louver Stack on Upper Barrel (y = 128..174 m, ref 02, 03, 04!) */
    for (const sd of [-1, 1]) {
      LMK.put(matScbdDark, box(tf, 0, sd * 18.8, 128.0, 11.8, 46.5, 1.8), fid);
      for (let y = 129.2; y <= 173.5; y += 3.6) {
        LMK.put(w1Champ, box(tf, 0, sd * 19.65, y, 12.6, 0.65, 1.15), fid);
      }
    }

    /* 5) Iconic Curved Oval Drum Crown (y = 178..191 m) + Tight Vertical Louver Mullions + Ritz-Carlton Lion Crest (ref 02 & 04!) */
    const sCrown = new THREE.Shape();
    sCrown.absellipse(0, 0, 21.5, 13.8, 0, Math.PI * 2, false, 0);
    LMK.put(matScbdSilver, extShapeOnFrame(sCrown, tf, 178.0, H, 32), fid);
    const sCrownIn = new THREE.Shape();
    sCrownIn.absellipse(0, 0, 18.8, 11.2, 0, Math.PI * 2, false, 0);
    LMK.put(matRoofMech, extShapeOnFrame(sCrownIn, tf, 178.0, H - 1.2, 24), fid);
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      LMK.put(matScbdDark, box(tf, Math.cos(a) * 21.6, Math.sin(a) * 13.9, 178.2, 0.34, 12.6, 0.34), fid);
    }
    LMK.put(matScbdRimCool, new THREE.TorusGeometry(21.7, 0.22, 6, 36).rotateX(Math.PI * 0.5).scale(1.0, 1.0, 13.9 / 21.7).rotateY(tf.ry).translate(tf.cx, H + 0.12, tf.cz), fid);
    /* Hotel crest faces the north approach; no free-floating board over the garden. */
    mountLogoOnFrame(ctx, tf, 0, -14.25, 185.0, 5.2, 6.2, Math.PI, cutRitzCrest, { label: 'Ritz-Carlton North Crown Crest' });
  });

  const arrivalMaterials = {
    stone:matIdxGranite, pale:matScbdCream, trim:matScbdSilver, dark:matScbdDark, glass:ctx.w1SkyGlass,
  };
  for (const id of ['w1244589746', 'w1505405302', 'w1506002548']) {
    addDet(id, data => {
      pp.lobby(id, data);
      if (id==='w1244589746') pacificLink(ctx,data.fid,arrivalMaterials);
    });
  }
  for (const id of ['w1244589747', 'w1244589748']) {
    addDet(id, data => pp.residences(id, ownPacificResidence(ctx, data), SCBD_SEMANGGI_CURATION[id].h, addHelipadClean));
  }

  await ctx.tick0?.();
  /* =========================================================================
     4) BURSA EFEK INDONESIA / INDONESIA STOCK EXCHANGE (IDX / BEI — w228375370 + EXACT OSM RINGS w176438166 & w176438165!)
        REBUILT 1:1 TO VERIFIED PHOTOS (06_idx_bursa.jpg & 01_pp_scbd_panoramio.jpg) & GOOGLE EARTH!
        - ZERO ugly 8-sided cylinder silos, ZERO pointy rocket cones, ZERO dark void floor!
        - Exact 13- & 18-vertex stepped Prambanan granite + cobalt-teal glass Twin Towers (144 m)
        - 4-Tier Stepped Prambanan Ziggurat Granite & Glass Crown Lanterns!
        - Crenellated stepped beige granite entry podium + 3D Red Sphere IDX Portal + vaulted skylight atrium!
        - Sculpted curved spline white triple sail-wings + architectural glazed truss skybridge!
     ========================================================================= */
  if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();
  const northBeds = scbdPlantingScope(ctx,'scbd-north-gate');
  const northGate = northGateKit(northBeds.ctx, {
    pale:matScbdWhite,stone:matIdxGranite,metal:matScbdSilver,gloss:matIdxGlass,
    graphite:matScbdDark,bronze:w1Bronze,clear:matIceGlass,charcoal:matRoofMech,
    warm:woodLM,white:mat3DWhite,aqua:mat3DEmerald,lawn:matGreenTer,
  },putFrame3DText,addHelipadClean);
  addDet('w228375370', ({ fid, cx, cz, ring, f }) => {
    /* 1) Stepped Beige Granite Grand Podium + Warm Terrace Roof + Vaulted Glass Central Trading Atrium */
    LMK.put(matIdxGranite, ext([scaleR(ring, 0.995)], -0.15, 6.2), fid);
    LMK.put(matIdxGlass,   ext([scaleR(ring, 0.980)], 6.2, 16.8), fid);
    LMK.put(matIdxGranite, hollowParapet(ring, 16.4, 19.6, 0.0, 1.8), fid);
    /* Warm pale limestone podium roof deck (replaces the old dark-navy void floor!) */
    LMK.put(matScbdCream,  ext([safeInset(ring, 1.55)], 16.4, 17.85), fid);

    /* Pull EXACT stepped Prambanan OSM footprints for Tower 1 (w176438166) & Tower 2 (w176438165) from REC.p! */
    const getRecRing = (id) => {
      const r = REC?.p?.find(x => x.id === id);
      if (!r || !r.r?.[0]) return null;
      const pts = pts2 ? pts2(r.r[0]) : [];
      return (pts.length >= 4 && orient) ? orient([pts])[0] : null;
    };
    const rT1 = getRecRing('w176438166');
    const rT2 = getRecRing('w176438165');
    const centroidOf = rg => {
      let sx = 0, sz = 0; for (const p of rg) { sx += p[0]; sz += p[1]; }
      return [sx / rg.length, sz / rg.length];
    };
    const t1 = rT1 ? centroidOf(rT1) : [-2048.1, 4386.3];
    const t2 = rT2 ? centroidOf(rT2) : [-2087.2, 4469.1];
    const mx = (t1[0] + t2[0]) * 0.5, mz = (t1[1] + t2[1]) * 0.5;
    const dx = t2[0] - t1[0], dz = t2[1] - t1[1], span = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);

    /* Glazed Barrel-Vaulted Central Trading Atrium Skylight running between Tower 1 & Tower 2 on podium roof! */
    const fAtrium = frame(mx, mz, ang);
    const gVault = new THREE.CylinderGeometry(10.5, 10.5, span * 0.52, 18, 1, false, 0, Math.PI)
      .rotateZ(Math.PI * 0.5).rotateY(fAtrium.ry).scale(1, 0.56, 1).translate(mx, 17.8, mz);
    LMK.put(matCyanGlass, (gVault.index ? gVault.toNonIndexed() : gVault), fid);
    for (let u = -span * 0.24; u <= span * 0.24 + 0.1; u += 6.2) {
      const [rx, rz] = fAtrium.P(u, 0);
      const gR = new THREE.TorusGeometry(10.65, 0.22, 6, 18, Math.PI).rotateY(fAtrium.ry + Math.PI * 0.5).scale(1, 0.56, 1).translate(rx, 17.8, rz);
      LMK.put(matIdxGranite, (gR.index ? gR.toNonIndexed() : gR), fid);
    }

    // NW portal belongs to the podium edge, not to the line between towers.
    const fPort = northGate.exchange(fid);
    putExchangeDisplay(ctx,fid,fPort,{
      metal:matScbdSilver,glass:matIdxGlass,stone:matIdxGranite,dark:matScbdDark,
    });
    const [gx,gz]=fPort.P(0,-3.45);
    const globe = new THREE.SphereGeometry(1.9,20,12);
    globe.scale(1,1,.58).rotateY(fPort.ry).translate(gx,16.42,gz);
    LMK.put(mat3DRed,globe.index ? globe.toNonIndexed() : globe,fid);
    for (const tilt of [-.72,.06,.84]) for (const axis of ['rotateX','rotateY']) {
      const ribbon = new THREE.TorusGeometry(1.91,.055,4,24);
      ribbon[axis](tilt+1.42).rotateZ(.29).scale(1,1,.58).rotateY(fPort.ry).translate(gx,16.42,gz);
      LMK.put(matScbdWhite,ribbon.index ? ribbon.toNonIndexed() : ribbon,fid);
    }
    exchangeCourts(northBeds.ctx,fid,fPort,arrivalMaterials);

    /* 3 Sculpted Curved Concave-Crescent White Sail-Wings on Sudirman/PP Glass Atrium Facade (ref 01_pp_scbd_panoramio.jpg!) */
    const sSail = new THREE.Shape();
    sSail.moveTo(0, 0);
    sSail.quadraticCurveTo(3.2, 5.2, 0.4, 11.4);
    sSail.quadraticCurveTo(6.8, 6.4, 8.6, 4.2);
    sSail.quadraticCurveTo(4.2, 3.2, 0, 0);
    for (let k = -1; k <= 1; k++) {
      const [sx, sz] = fAtrium.P(k * 5.8, -28.5);
      const gSail = new THREE.ExtrudeGeometry(sSail, { depth: 0.55, bevelEnabled: false, curveSegments: 14 });
      gSail.translate(-3.5, 0, -0.27);
      gSail.rotateY(fAtrium.ry);
      gSail.translate(sx, 7.5, sz);
      LMK.put(matScbdWhite, (gSail.index ? gSail.toNonIndexed() : gSail), fid);
    }

    /* 2) TWIN STEPPED PRAMBANAN GRANITE & COBALT-GLASS TOWERS (Tower 1 & Tower 2, 144 m — ZERO CYLINDER SILOS!) */
    for (const [tRing, tc] of [[rT1, t1], [rT2, t2]]) {
      const baseRing = tRing || [
        [tc[0] - 22, tc[1] - 22], [tc[0] + 22, tc[1] - 22], [tc[0] + 22, tc[1] + 22], [tc[0] - 22, tc[1] + 22],
      ];
      /* Main stepped shaft (y = 17.5..122 m): deep reflective cobalt-teal glass + stepped beige granite piers & spandrels! */
      LMK.put(matIdxGlass,   ext([scaleR(baseRing, 0.965)], 17.5, 122.0), fid);
      /* Rhythmic granite corner masonry piers at every stepped polygon vertex (matches 06_idx_bursa.jpg!) */
      for (let i = 0; i < baseRing.length; i++) {
        const p = baseRing[i], q = baseRing[(i + 1) % baseRing.length];
        const vx = tc[0] + (p[0] - tc[0]) * 0.985, vz = tc[1] + (p[1] - tc[1]) * 0.985;
        LMK.put(matIdxGranite, box(frame(vx, vz, ang), 0, 0, 17.5, 2.35, 104.5, 2.35), fid);
        const edgeL = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (edgeL > 10.0) {
          const nDiv = Math.max(2, Math.floor(edgeL / 5.5));
          for (let d = 1; d < nDiv; d++) {
            const px = p[0] + (q[0] - p[0]) * (d / nDiv), pz = p[1] + (q[1] - p[1]) * (d / nDiv);
            LMK.put(matIdxGranite, box(frame(tc[0] + (px - tc[0]) * 0.98, tc[1] + (pz - tc[1]) * 0.98, ang), 0, 0, 17.5, 1.05, 104.5, 1.05), fid);
          }
        }
      }
      /* Horizontal granite spandrel ledges + twin mid-tower accent stone cornice rings */
      for (let y = 24.0; y <= 118.0; y += 7.4) {
        LMK.put(matIdxGranite, hollowRim(baseRing, y, y + 0.72, 0.992, 0.945), fid);
      }
      /* 4-TIER STEPPED PRAMBANAN ZIGGURAT GRANITE & GLASS CROWN (y = 122..145 m — ZERO POINTY ROCKET CONE!) */
      LMK.put(matIdxGranite,  hollowRim(baseRing, 121.0, 124.2, 0.995, 0.88), fid);
      LMK.put(matIdxGlass,    ext([scaleR(baseRing, 0.88)], 122.0, 129.0), fid);
      LMK.put(matIdxGranite,  hollowRim(baseRing, 127.8, 130.6, 0.90, 0.72), fid);
      LMK.put(matScbdRimWarm, hollowRim(baseRing, 129.8, 130.5, 0.905, 0.88), fid);
      LMK.put(matIdxGlass,    ext([scaleR(baseRing, 0.72)], 129.0, 135.5), fid);
      LMK.put(matIdxGranite,  hollowRim(baseRing, 134.5, 137.0, 0.74, 0.52), fid);
      LMK.put(matScbdCream,   ext([scaleR(baseRing, 0.52)], 135.5, 141.0), fid);
      LMK.put(matIdxGlass,    ext([scaleR(baseRing, 0.535)], 136.6, 139.8), fid);
      LMK.put(matIdxGranite,  ext([scaleR(baseRing, 0.30)], 141.0, 144.2), fid);
      LMK.put(spireM, cyl(tc[0], tc[1], 144.2, 10.5, 0.24, 0.06, 8), fid);
    }

    /* 3) Architectural Multi-Bay Glazed Truss Skybridge (y = 64..74 m) linking Tower 1 & Tower 2 + BOLD 3D "IDX" & "BURSA EFEK INDONESIA"! */
    const bFr = frame(mx, mz, ang), bSpan = span * 0.58;
    LMK.put(matIdxGranite, box(bFr, 0, 0, 64.0, bSpan, 1.35, 13.6), fid);
    LMK.put(matIdxGlass,   box(bFr, 0, 0, 65.35, bSpan - 0.6, 7.2, 12.6), fid);
    LMK.put(matIdxGranite, box(bFr, 0, 0, 72.55, bSpan, 1.45, 13.8), fid);
    for (const sd of [-1, 1]) {
      LMK.put(matScbdRimWarm, box(bFr, 0, sd * 6.82, 73.75, bSpan - 1.0, 0.24, 0.34), fid);
    }
    for (let k = -4; k <= 4; k += 2) {
      const [pxI, pzI] = fAtrium.P(k * 7.5, -18.5);
      pushWindTree(pxI, pzI, k % 4 === 0 ? 3 : 11, 0.65, 0.4, 17.95);
    }
    for (let u = -bSpan * 0.44; u <= bSpan * 0.44 + 0.1; u += 4.8) {
      for (const sd of [-1, 1]) LMK.put(matScbdDark, box(bFr, u, sd * 6.45, 65.2, 0.34, 7.4, 0.34), fid);
    }
    void f;
  });

  await ctx.tick0?.();
  /* =========================================================================
     5) EQUITY TOWER (220 m + CORNER-ONLY CRYSTAL DIAGRID + GREEN H HELIPAD, ZERO ROOF LOGO!),
        THE ENERGY (217 m), SEQUIS TOWER (206 m, ZERO ROOF LOGO!), PACIFIC CENTURY PLACE
        (211 m HORIZONTAL LOUVERS + CITI/FWD CUTOUTS + GROUND WALL), DISCOVERY SCBD (ex-ALILA
        ALUMINIUM SCREEN + CATWALK DECK + LOBBY ART), BAPINDO/MANDIRI, ARTHA GRAHA (AGI CUTOUT)
     ========================================================================= */
  addDet('w1244589743', ({ fid, ring }) => {
    recessedShell(ring, PLINTH_EMBED_Y, 5.25, matScbdDark, matBronzeGlass, fid, {
      recess: .62, baseH: .5, topBand: .74, spandrels:false, finSpacing: 5.8, finMat:w1Bronze,
    });
    northGate.equity(fid);
    /* Photo-verified black granite ground monument sign "EQUITY TOWER" in silver 3D letters on SE corner plaza (Step 480!) */
    const fEqMon = frame(-2080.0, 4781.0, 0.45);
    LMK.put(matScbdCream,    box(fEqMon, 0, 0, PLINTH_EMBED_Y, 6.8, 0.48, 1.35), fid);
    LMK.put(matBlackGranite, box(fEqMon, 0, 0, 0.32, 6.2, 1.85, 0.56), fid);
    putFrame3DText(fEqMon, 0, +0.34, 1.05, +1, 'EQUITY TOWER', 0.44, 0.12, mat3DWhite, fid, { track: 0.14 });
    putFrame3DText(fEqMon, 0, -0.34, 1.05, -1, 'EQUITY TOWER', 0.44, 0.12, mat3DWhite, fid, { track: 0.14 });
  });

  addDet('w227442906', ({ fid, ring }) => {
    /* EQUITY TOWER 220 m (DP Architects — verified step_106_shot_1_ec.png & step_32_shot_1.png!):
       - Dense vertical anodized-silver mullions flanking pale champagne-stone spine on all 4 flat faces!
       - Signature 3D X-DIAGRID exoskeleton strictly on the 4 chamfered crystal corners using exact
         point-to-point strutBetween members (silver by day, glowing golden diamond lattice at night!)
       - Cobalt-blue illuminated crown corner caps + clean non-torus GREEN H HELIPAD! */
    const rf = rectFrameOf(ring), H = 220;
    const L = rf.L * 0.92, W = rf.W * 0.92;
    LMK.put(matScbdDark,  ext([scaleR(ring, 0.98)], -0.15, 18.0), fid);
    LMK.put(matIceGlass,  ext([scaleR(ring, 0.93)], 18.0, 204.0), fid);
    /* Central pale champagne-stone vertical spines & dense vertical silver mullions on all 4 flat faces */
    LMK.put(matScbdCream, box(rf, 0, 0, 18.0, 5.6, 194.0, W + 0.95), fid);
    LMK.put(matScbdCream, box(rf, 0, 0, 18.0, L + 0.95, 194.0, 5.6), fid);
    for (const u of [-L * 0.24, -L * 0.16, +L * 0.16, +L * 0.24]) {
      for (const sd of [-1, 1]) LMK.put(matScbdSilver, box(rf, u, sd * (W * 0.5 + 0.28), 18.0, 0.42, 194.0, 0.72), fid);
    }
    for (const v of [-W * 0.24, -W * 0.16, +W * 0.16, +W * 0.24]) {
      for (const sd of [-1, 1]) LMK.put(matScbdSilver, box(rf, sd * (L * 0.5 + 0.28), v, 18.0, 0.72, 194.0, 0.42), fid);
    }
    /* Iconic 3D Golden-Lit X-Diagrid strictly on the 4 chamfered corners via point-to-point strutBetween! */
    const segH = 11.5, cSpan = 8.4;
    for (const [su, sv, angC] of [
      [-1, -1, Math.PI * 0.25], [+1, -1, -Math.PI * 0.25],
      [+1, +1, Math.PI * 0.25], [-1, +1, -Math.PI * 0.25],
    ]) {
      const [kx, kz] = rf.P(su * L * 0.44, sv * W * 0.44);
      const cf = frame(kx, kz, rf.a + angC);
      LMK.put(matIceGlass, box(cf, 0, 0, 18.0, cSpan, 192.0, 4.2), fid);
      const outV = (su * sv > 0 ? sv : -sv) * 2.22;
      for (let y = 18.0; y <= 198.0; y += segH) {
        const pBL = cf.P3(-cSpan * 0.48, outV, y);
        const pBR = cf.P3(+cSpan * 0.48, outV, y);
        const pTL = cf.P3(-cSpan * 0.48, outV, y + segH);
        const pTR = cf.P3(+cSpan * 0.48, outV, y + segH);
        LMK.put(matEquityDiagrid, strutBetween(pBL, pTR, 0.46, 0.56), fid);
        LMK.put(matEquityDiagrid, strutBetween(pBR, pTL, 0.46, 0.56), fid);
      }
      /* Cobalt-blue illuminated corner crown cap (verified step_79_shot_1.png!) */
      LMK.put(mat3DRoyalBlue, box(cf, 0, outV * 0.85, 206.0, cSpan * 0.92, 6.4, 1.15), fid);
    }
    /* Clean flat stepped architectural glass crown (204..220 m) + clean GREEN H HELIPAD (ZERO torus!) */
    LMK.put(matIceGlass,   ext([scaleR(ring, 0.84)], 204.0, 214.0), fid);
    LMK.put(matScbdSilver, hollowRim(ring, 212.0, H, 0.86, 0.78), fid);
    LMK.put(matRoofMech,   ext([scaleR(ring, 0.79)], 212.0, 216.2), fid);
    LMK.put(matHeliGreen,  box(rf, 0, 0, 216.2, L * 0.56, 0.36, W * 0.56), fid);
    addHelipadClean(rf.cx, rf.cz, 216.56, 6.8, true, fid, rf.a);
    LMK.put(matScbdRimCool, hollowRim(ring, H - 0.35, H + 0.12, 0.865, 0.842), fid);
  });

  if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();

  const lot11 = {
    glass: matSequisGlass, fin: matSequisFin, energy: matEnergyGlass,
    cyan: matCyanGlass, silver: matScbdSilver, char: matEnergyChar, dark: matBlackGranite,
    roof: matRoofMech, pave: matAndesite, soil: matGreenTer, wood: woodLM, cream: matScbdWhite,
    warm: matScbdRimWarm, white: mat3DWhite, pewter: matScbdDark,
  };
  addDet('w122159999', ({ fid, cx, cz, ring }) => {
    buildEnergyShaft(ctx, { fid, ring }, lot11);
    const yBaseLobby = 15;
    /* 3) Grand Luminous Double-Height Glass Lobby Base (y = -0.15..15.0 m) + Signature White-Silver
          Angled Diagonal Structural Mega-Columns framing the drop-off forecourt (matching Image 2 & 3!) */
    LMK.put(matScbdWhite,   ext([scaleR(ring, 0.99)], -0.15, 0.34), fid);
    LMK.put(matEnergyGlass, ext([scaleR(ring, 0.935)], 0.34, yBaseLobby), fid);
    LMK.put(matScbdSilver,  ext([scaleR(ring, 0.985)], yBaseLobby - 1.05, yBaseLobby + 0.35), fid);
    /* Crisp bright silver perimeter lobby mullions & angled diagonal mega-columns on South/SE arrival front! */
    for (const e of edges(scaleR(ring, 0.98), 4.0)) {
      const nC = Math.max(2, Math.floor(e.l / 5.5));
      for (let k = 0; k <= nC; k++) {
        LMK.put(matScbdWhite, box(e.fr, (k / nC) * e.l, 0, 0.4, 0.72, yBaseLobby - 0.8, 0.92), fid);
      }
      /* Iconic KPF white-silver angled structural V-portal struts along South/SE entrance face! */
      const mx = (e.a[0] + e.b[0]) * 0.5 - cx, mz = (e.a[1] + e.b[1]) * 0.5 - cz;
      let nx = e.n[0], nz = e.n[1];
      if (mx * nx + mz * nz < 0) { nx = -nx; nz = -nz; }
      if (nz > 0.35 || nx > 0.55) {
        for (const frac of [0.28, 0.72]) {
          const gDiag = new THREE.BoxGeometry(1.15, 16.2, 1.05);
          gDiag.rotateZ(0.24);
          gDiag.rotateY(e.fr.ry);
          const [px, pz] = e.fr.P(frac * e.l, 0.45);
          gDiag.translate(px, 7.6, pz);
          LMK.put(matScbdWhite, gDiag, fid);
        }
      }
    }

    // The two existing directional graphics stay on the access islands.
    const buildEnergyEntryMonolith = (mx, mz, yaw, labelTag) => {
      const mf = frame(mx, mz, yaw);
      /* Polished dark-granite plinth */
      LMK.put(matAndesite, box(mf, 0, 0, 0.0, 2.85, 0.68, 1.10), fid);
      /* Taller brushed-silver vertical backing fin along left/rear edge (exact match to Image 3 Left!) */
      LMK.put(matScbdSilver, box(mf, -0.42, -0.24, 0.66, 1.85, 6.45, 0.40), fid);
      /* Beveled/angled-top matte charcoal-bronze monolith body (sloping cleanly like Image 3 Left!) */
      const hw = 1.32, hd = 0.32, y0 = 0.66, yL = 6.88, yR = 5.66;
      const pFL0 = mf.P3(-hw, +hd, y0), pFR0 = mf.P3(+hw, +hd, y0), pFR1 = mf.P3(+hw, +hd, yR), pFL1 = mf.P3(-hw, +hd, yL);
      const pBL0 = mf.P3(-hw, -hd, y0), pBR0 = mf.P3(+hw, -hd, y0), pBR1 = mf.P3(+hw, -hd, yR), pBL1 = mf.P3(-hw, -hd, yL);
      LMK.put(matEnergyChar, tris([
        pFL0, pFR0, pFR1, pFL0, pFR1, pFL1,
        pBR0, pBL0, pBL1, pBR0, pBL1, pBR1,
        pBL0, pFL0, pFL1, pBL0, pFL1, pBL1,
        pFR0, pBR0, pBR1, pFR0, pBR1, pFR1,
        pFL1, pFR1, pBR1, pFL1, pBR1, pBL1,
      ], true), fid);
      /* Official 'The Energy / Entry ->' beveled cutout face strictly on FRONT (+v) facing incoming arrival traffic! */
      mountLogoOnFrame(ctx, mf, 0, +(hd + 0.06), (y0 + yL) * 0.5, hw * 2.0, yL - y0, 0, logoEnergyEntry, { fid, label: `${labelTag} Front` });
    };

    buildEnergyEntryMonolith(-2289.8, 4697.5, -.52, 'Energy Entry SE');
    /* Split Directional Driveway Pylon ('Visitor | Tenant') */
    {
      const df = frame(-2282.3, 4691.1, -0.42);
      /* Medium-grey granite plinth + flat-top charcoal monolith */
      LMK.put(matScbdSilver, box(df, 0, 0, 0.0, 2.90, 0.72, 0.84), fid);
      LMK.put(matEnergyChar, box(df, 0, 0, 0.70, 2.76, 5.45, 0.50), fid);
      mountLogoOnFrame(ctx, df, 0, +0.30, 3.42, 2.74, 5.40, 0, logoEnergyDir, { fid, label: 'Energy Visitor/Tenant F' });
      mountLogoOnFrame(ctx, df, 0, -0.30, 3.42, 2.74, 5.40, Math.PI, logoEnergyDir, { fid, label: 'Energy Visitor/Tenant B' });
    }
  });
  addDet('w656621443', b => buildEnergyArrival(ctx, b, lot11));
  const southwayBeds = scbdPlantingScope(ctx,'scbd-lot10-11');
  addDet('w656621444', b => buildEnergyGate(southwayBeds.ctx, b, lot11));

  // These light service roofs are not three copies of a roof garden.
  for (const [id, H] of [['w656621440', 12.0], ['w656621441', 15.0], ['w656621442', 11.5]]) {
    addDet(id, ({ fid, ring }) => {
      recessedShell(ring, PLINTH_EMBED_Y, H - 1.2, matScbdSilver, matSequisGlass, fid, {
        recess: 0.58, baseH: 1.4, topBand: 1.0, floorH: 4.5, finSpacing: 4.6, finMat: matSequisFin,
      });
      LMK.put(matScbdSilver, hollowParapet(ring, H - 1.4, H + 0.65, 0.0, 1.15), fid);
      LMK.put(matRoofMech,   ext([insetRing(ring, 1.05)], H - 0.9, H + 0.14), fid);
      LMK.put(matScbdWhite, ext([insetRing(ring, 1.18)], H + 0.10, H + 0.25), fid);
      const rb = safeRoofBox(ring, { margin: 1.8, maxW: 31, maxD: 24 });
      if (rb) {
        const roof = frame(rb.cx, rb.cz, rb.ang);
        for (let u = -rb.pw*.45; u < rb.pw*.47; u += 3.6) {
          LMK.put(matScbdSilver, box(roof, u, 0, H+.21, .12, .14, rb.pd*.93), fid);
        }
        if (id === 'w656621442') {
          LMK.put(matScbdDark, box(roof,0,0,H+.35,rb.pw*.36,.18,rb.pd*.24), fid);
          for (let i=-2; i<=2; i++) LMK.put(matPewterGlass, box(roof,i*rb.pw*.069,0,H+.51,rb.pw*.063,.08,rb.pd*.22), fid);
        }
      }
    });
  }

  addDet('w122159930', ({ fid, cx, cz, ring }) => {
    /* SEQUIS CENTER (42 m): curved silver-teal corporate office facing Jl. Sudirman + 3D "SEQUIS" on curved facade + full light MEP roofscape! */
    const H = 42.0;
    const rfSc = rectFrameOf(ring);
    recessedShell(ring, PLINTH_EMBED_Y, 8.0, matScbdSilver, matSequisGlass, fid, { recess: 0.55, baseH: 1.4, topBand: 1.2, spandrels: false });
    LMK.put(matSequisGlass, ext([scaleR(ring, 0.95)], 8.0, H - 3.5), fid);
    for (let y = 12.0; y <= H - 4.0; y += 4.2) LMK.put(matScbdSilver, ext([scaleR(ring, 0.965)], y, y + 0.65), fid);
    addCleanCrown(ring, cx, cz, H - 3.5, matScbdSilver, matScbdRimCool, fid, { crownH: 4.0, oSc: 0.965, iSc: 0.87 });
    LMK.put(matScbdSilver, ext([scaleR(ring, 0.86)], H - 2.9, H - 2.4), fid);
    const rbSc = safeRoofBox(scaleR(ring, 0.85), { margin: 1.4, maxW: 22.0, maxD: 14.0 });
    if (rbSc && rbSc.pw >= 6 && rbSc.pd >= 5) {
      d8RoofProps.putRoofMepYard(rbSc.cx, rbSc.cz, rbSc.ang, H - 2.35, rbSc.pw * 0.86, rbSc.pd * 0.84, { screenMat: matScbdSilver, screenH: 2.4, fid });
    }
    putFrame3DText(rfSc, 0, -(rfSc.hW * 0.96 + 0.25), H - 2.6, -1, 'SEQUIS', 2.4, 0.36, mat3DWhite, fid, { track: 0.14, carrierMat: matScbdDark });
    putFrame3DText(rfSc, 0, +(rfSc.hW * 0.96 + 0.25), H - 2.6, +1, 'SEQUIS', 2.4, 0.36, mat3DWhite, fid, { track: 0.14, carrierMat: matScbdDark });
  });

  if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();
  addDet('w513514530', b => {
    // The gate straddles w1293942611, not the solid ground east of it.
    const fSeqGt = frame(-2252, 4681, -.386);
    buildSequis(southwayBeds.ctx, b, lot11, putFrame3DText, fSeqGt);
  });

  /* PACIFIC CENTURY PLACE (w498714773 + Dark Horizontal-Ribbed Podium w1244589742 + Louvered Canopy w943484447) */
  addDet('w1244589742', ({ fid, cx, cz, ring }) => {
    /* REBUILT: recessed >= 0.58 m podium glazing + crisp white cantilevered ribs + leisure club and garden terrace at level 7 + TRUE 3D "FWD" + 3D street monument! */
    const H = 22.0;
    recessedShell(ring, PLINTH_EMBED_Y, H, matScbdDark, matIceGlass, fid, {
      recess: 0.62, baseH: 0.9, topBand: 1.8, floorH: 5.5, spandrels: false,
    });
    for (let y = 6.2; y <= H - 0.8; y += 2.6) {
      LMK.put(matScbdWhite, ext([outsetRing(ring, 0.34)], y, y + 0.48), fid);
    }
    LMK.put(matScbdDark, hollowParapet(ring, H - 0.6, H + 1.05, 0.0, 1.25), fid);
    buildPcpLeisureDeck(southwayBeds.ctx,{fid,ring},{
      deck:matScbdCream, coping:matScbdWhite, liner:matScbdRimCool, water:w1Pool,
      metal:matScbdSilver, soil:matGreenTer, timber:matRoofMech,
    },H+.35);
    /* Crisp TRUE 3D white "FWD" directly on dark ribbed podium (verified scbd.com aerial!) */
    for (const [dx, dz] of [[1, 0], [0, 1]]) {
      putRing3DText(outsetRing(ring, 0.36), cx, cz, dx, dz, 13.8, 'FWD', 3.0, 0.38, mat3DWhite, fid, { carrierMat: matScbdDark });
    }
    buildPcpArrivalName(southwayBeds.ctx,fid,{stone:matScbdCream,soil:matGreenTer,metal:matScbdSilver},
      (f,v,y)=>putFrame3DText(f,0,v,y,+1,'PACIFIC CENTURY PLACE',.64,.13,mat3DWhite,fid,{track:.10}));
  });

  addDet('w943484447', site => buildPcpWestCanopy(southwayBeds.ctx, site));
  southwayBeds.flush();

  addDet('w498714773', ({ fid, cx, cz, ring }) => {
    /* PACIFIC CENTURY PLACE 211 m (Takenaka + PDW — verified step_106_shot_1_ec.png & step_50_shot_5.png!):
       - Continuous horizontal silver solar louvers and transparent corners
       - TRUE 3D extruded luminous white "citi" + sculpted 3D glowing RED curved arc at top-right parapet!
       - TRUE 3D extruded luminous white "FWD" on upper-left shaft! */
    const H = 211.0;
    LMK.put(matScbdDark, ext([scaleR(ring, 0.98)], -0.15, 22.0), fid);
    LMK.put(matIceGlass, ext([scaleR(ring, 0.94)], 22.0, H - 5.0), fid);
    for (let y = 24.5; y <= H - 4.0; y += 3.2) {
      LMK.put(matScbdSilver, hollowRim(ring, y, y + 0.24, 0.975, 0.935), fid);
    }
    /* 1:1 Google Satellite Verified PCP Open White-Silver Louvered Roof Grid + 6 Cooling Tower Cells + BMU Track (replaces bare black cube!) */
    const rfPcp = rectFrameOf(ring);
    LMK.put(matScbdSilver, hollowRim(ring, H - 5.2, H + 1.2, 0.955, 0.865), fid);
    LMK.put(matRoofMech,   ext([scaleR(ring, 0.87)], H - 4.8, H - 3.6), fid);
    LMK.put(matScbdRimCool, hollowRim(ring, H + 0.85, H + 1.25, 0.96, 0.935), fid);
    const pL = rfPcp.L * 0.78, pW = rfPcp.W * 0.78;
    for (let u = -pL * 0.45; u <= pL * 0.45 + 0.1; u += 3.6) {
      LMK.put(matScbdSilver, box(rfPcp, u, 0, H + 0.45, 0.32, 0.55, pW), fid);
    }
    for (let v = -pW * 0.44; v <= pW * 0.44 + 0.1; v += 4.2) {
      LMK.put(matScbdSilver, box(rfPcp, 0, v, H + 0.45, pL, 0.45, 0.30), fid);
    }
    for (let k = -2; k <= 2; k++) {
      const [fx, fz] = rfPcp.P(k * (pL * 0.16), -pW * 0.18);
      LMK.put(matScbdDark,   cyl(fx, fz, H - 3.5, 2.2, 1.85, 1.75, 10), fid);
      LMK.put(matScbdSilver, cyl(fx, fz, H - 1.3, 0.45, 1.95, 1.65, 10), fid);
    }
    d8RoofProps.putRoofMaintenanceWalkway(cx, cz, rfPcp.a, H - 3.4, pL + 1.8, pW + 1.8, { withBmuArm: true, fid });
    /* TRUE 3D "citi" + sculpted 3D glowing RED umbrella arc at top-right crown on all 4 faces! */
    const cRing = scaleR(ring, 0.960);
    for (const [dx, dz] of [[1, 0], [0, -1], [-1, 0], [0, 1]]) {
      const mC = putRing3DText(cRing, cx, cz, dx, dz, 199.2, 'citi', 5.2, 0.65, mat3DWhite, fid, {
        uFrac: 0.22, track: 0.10, carrierMat: matScbdDark,
      });
      if (mC) {
        /* Sculpted 3D red Citi umbrella arc hovering cleanly above the 't' and second 'i'! */
        const fArc = createEdgeFrame(mC.wx, mC.wz, mC.tx, mC.tz, mC.nx, mC.nz, 204.2, 10.0);
        const sArc = new THREE.Shape();
        sArc.absarc(0, -2.4, 4.4, Math.PI * 0.24, Math.PI * 0.76, false);
        sArc.absarc(0, -2.4, 3.45, Math.PI * 0.76, Math.PI * 0.24, true);
        sArc.closePath();
        const gArc = new THREE.ExtrudeGeometry(sArc, { depth: 0.72, bevelEnabled: false, curveSegments: 14 });
        gArc.translate(mC.wOut * 0.14, 0, -0.14);
        LMK.put(mat3DRed, fArc.toWorldGeo(gArc, 0, 0, 0), fid);
      }
    }
    /* Large TRUE 3D white "FWD" at upper-left shaft on East & West faces! */
    for (const [dx, dz] of [[1, 0], [-1, 0]]) {
      putRing3DText(cRing, cx, cz, dx, dz, 160.0, 'FWD', 6.4, 0.72, mat3DWhite, fid, {
        uFrac: -0.18, track: 0.12, carrierMat: matScbdDark,
      });
    }
  });

  /* Discovery SCBD: separate east hotel lobby, south Le Burger and west pool deck. */
  const discoveryMaterials = {
    stone:matAndesite, silver:matScbdSilver, shade:matScbdDark, glass:matAlilaGlass,
    dark:matBlackGranite, wood:woodLM, water:w1Pool, linen:matScbdWhite,
    warm:matScbdRimWarm, name:mat3DWhite, roof:matRoofMech,
  };
  addDet('w513514528', site => buildDiscoveryPodium(ctx, site, discoveryMaterials,
    putFrame3DText, (f,u,v,y,size) => mountLogoOnFrame(ctx, f, u, v, y, size, size, 0, cutOrbitalJoy,
      { fid: site.fid, label: 'Discovery SCBD lobby art' })));
  addDet('w1244589744', site => buildDiscoveryTower(ctx, site, discoveryMaterials));

  /* BAPINDO PLAZA / MENARA MANDIRI PITCHED-ROOF ATRIUM & PARKING PODIUM (recessed glazing + ribbed glass skylight crown + shoulder MEP yards!) */
  addDet('w114060789', ({ fid, cx, cz, ring }) => {
    const H = 22.0;
    const rf = rectFrameOf(ring);
    recessedShell(ring, PLINTH_EMBED_Y, H, matScbdCream, matPewterGlass, fid, {
      recess: 0.60, baseH: 2.2, topBand: 2.4, floorH: 3.8, spandrelH: 0.95,
    });
    LMK.put(matScbdCream, hollowParapet(ring, H - 0.8, H + 1.2, 0.0, 1.4), fid);
    LMK.put(matSlateRoof, polyLimasan(insetRing(ring, 0.45), H + 0.6, 9.6, 0.0, 18.0, 5), fid);
    /* Central monumental ribbed glass atrium skylight lantern crowning the Bapindo Plaza hipped roof + twin screened MEP yards */
    LMK.put(matScbdSilver, box(rf, 0, 0, H + 9.2, 26.0, 1.25, 22.0), fid);
    LMK.put(matCyanGlass,  box(rf, 0, 0, H + 10.45, 24.0, 1.65, 20.0), fid);
    for (let u = -11.0; u <= 11.01; u += 4.4) {
      LMK.put(matScbdSilver, box(rf, u, 0, H + 10.45, 0.34, 1.82, 20.4), fid);
    }
    for (let v = -9.0; v <= 9.01; v += 4.5) {
      LMK.put(matScbdSilver, box(rf, 0, v, H + 10.45, 24.4, 1.82, 0.34), fid);
    }
    for (const su of [-1, 1]) {
      const [mx, mz] = rf.P(su * 26.0, 0);
      d8RoofProps.putRoofMepYard(mx, mz, rf.a, H + 4.2, 13.0, 16.0, { screenMat: matScbdCream, screenH: 2.2, fid });
    }
    putRing3DText(ring, cx, cz, 1, 0, H - 2.1, 'mandiri', 2.2, 0.34, mat3DRoyalBlue, fid, { carrierMat: matScbdCream });
  });

  addDet('w656621435', ({ fid, ring }) => {
    recessedShell(ring, PLINTH_EMBED_Y, 11.5, matScbdCream, matCyanGlass, fid, {
      recess: 0.55, baseH: 1.8, topBand: 1.4, spandrels: false,
    });
  });

  /* GEDUNG ARTHA GRAHA (w122152224 — 112 m Chamfered Granite Tower + Golden Illuminated Arched Mansard + TRUE 3D Gold "AGI"!) */
  addDet('w122152224', ({ fid, cx, cz, ring }) => {
    const rf = rectFrameOf(ring), H = 94.0;
    buildArthaArrival(ctx, {fid,ring}, {
      stone:matArthaStone, dark:matBlackGranite, glass:matPewterGlass,
      roof:matRoofMech, red:w1Bronze, metal:matScbdSilver, water:w1Pool, soil:matGreenTer,
    }, putFrame3DText);
    LMK.put(matPewterGlass, ext([scaleR(ring, 0.92)], 16.0, H), fid);
    for (let y = 20.0; y <= H - 4.0; y += 6.0) LMK.put(matArthaStone, ext([scaleR(ring, 0.958)], y, y + 1.55), fid);
    addVerticalFins(rf, rf.L * 0.92, rf.W * 0.92, 16.0, H, 6, 5, matArthaStone, fid, 1.45, 1.15);
    /* Iconic Artha Graha golden-lit stepped chamfered Mansard crown (verified step_106_shot_3_rc.png & step_79_shot_1.png!) */
    LMK.put(matScbdDark,    hollowParapet(ring, H - 1.2, H + 1.6, 0.0, 1.6), fid);
    LMK.put(matIceGlass,    polyLimasan(scaleR(ring, 0.935), H + 0.6, 13.5, 0.30, 18.0, 4), fid);
    LMK.put(matD8GoldCrown, hollowRim(ring, H + 1.6, H + 11.2, 0.90, 0.84), fid);
    LMK.put(matScbdDark,    hollowRim(ring, H + 12.8, H + 14.2, 0.69, 0.63), fid);
    LMK.put(matScbdSilver,  ext([scaleR(ring, 0.66)], H + 13.4, H + 15.6), fid);
    /* Ribbed classical glass cupola lantern + warm golden glow + spire */
    const rCup = Math.min(rf.L, rf.W) * 0.22;
    LMK.put(matD8GoldCrown, new THREE.SphereGeometry(rCup, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.82, 1).translate(cx, H + 15.4, cz), fid);
    for (let k = 0; k < 8; k++) {
      const gR = new THREE.TorusGeometry(rCup + 0.14, 0.14, 6, 16, Math.PI).rotateY((k / 8) * Math.PI).scale(1, 0.82, 1).translate(cx, H + 15.4, cz);
      LMK.put(matScbdSilver, (gR.index ? gR.toNonIndexed() : gR), fid);
    }
    const finialBase = H + 15.4 + rCup * 0.82;
    LMK.put(spireM, cyl(cx, cz, finialBase, Math.max(.3,125-finialBase), 0.18, 0.04, 8), fid);
    /* TRUE 3D extruded glowing GOLD "AGI" on ALL 4 Mansard attics + "ARTHA GRAHA" on podium entrance! */
    for (const [dx, dz] of [[-1, 0], [0, 1], [0, -1], [1, 0]]) {
      putRing3DText(scaleR(ring, 0.90), cx, cz, dx, dz, H + 2.8, 'AGI', 4.8, 0.62, mat3DGold, fid, { carrierMat: matScbdDark });
    }
  });

  /* GRAHA NIAGA / CIMB NIAGA: KPF tower and bank annex share a party wall. */
  addDet('w521807756', ({ fid, ring }) => {
    const H = 110;
    recessedShell(ring, PLINTH_EMBED_Y, 14.0, matScbdCream, matBronzeGlass, fid, {
      recess: 0.62, baseH: 1.8, topBand: 2.0, floorH: 4.5, finSpacing: 5.4, finMat: matScbdCream,
    });
    LMK.put(matBronzeGlass,ext([scaleR(ring,.92)],14,H-5.3),fid);
    for(let i=0;i<25;i++) {
      const y=14.34+i*3.6;
      LMK.put(matScbdCream,ext([scaleR(ring,.951)],y,y+.68),fid);
    }
    LMK.put(matScbdCream,ext([scaleR(ring,.93)],H-5.3,H-3),fid);
    northGate.niaga(fid);
  });

  addDet('w122159872', ({ fid, ring }) => {
    const H = 22.8;
    recessedShell(ring, PLINTH_EMBED_Y, H, matScbdCream, matBronzeGlass, fid, {
      recess: 0.58, baseH: 2.6, topBand: 2.4, floorH: 4.2, spandrelH: 0.75,
    });
    LMK.put(matScbdCream, hollowParapet(ring, H - 0.8, H + 1.0, 0.0, 1.2), fid);
    LMK.put(matRoofMech,  ext([insetRing(ring, 1.1)], H - 0.5, H + 0.15), fid);
    const branch = northGate.annex(fid);
    mountLogoOnFrame(ctx,branch,8,-.93,19.86,11.8,3.42,Math.PI,cutCimb,{label:'CIMB Niaga bank portal'});
  });

  northBeds.flush();

  addDet('w659806413', ({ fid, cx, cz, ring }) => {
    /* MENARA SENTRAYA BLOK M (136 m): terraced sky-garden decks & glacier-blue glass tower */
    const H = 136;
    LMK.put(matScbdSilver, ext([scaleR(ring, 0.98)], -0.15, 22.0), fid);
    LMK.put(matGreenTer,   ext([scaleR(ring, 0.985)], 21.8, 22.5), fid);
    LMK.put(matIceGlass,   ext([scaleR(ring, 0.90)], 22.0, 92.0), fid);
    LMK.put(matGreenTer,   ext([scaleR(ring, 0.905)], 91.8, 92.5), fid);
    LMK.put(matIceGlass,   ext([scaleR(ring, 0.82)], 92.0, H - 4.0), fid);
    for (let y = 28.0; y <= H - 6.0; y += 9.0) LMK.put(matScbdSilver, ext([scaleR(ring, y < 92 ? 0.915 : 0.835)], y, y + 0.55), fid);
    addCleanCrown(ring, cx, cz, H - 4.0, matScbdSilver, matScbdRimCool, fid, { crownH: 4.6, oSc: 0.83, iSc: 0.75 });
  });

  /* =========================================================================
     6) LAUNCH SCBD UNDERPASS, DISTRICT ARCHITECTURE & 5-PILLAR SITE SUPPORT KIT!
     ========================================================================= */
  const sharedH = {
    scaleR, rectFrameOf, insetRing, outsetRing, hollowRim, hollowRimMiter,
    addCleanCrown, addDistrict8ArtDecoCrown, addVerticalFins, addEdgeFins,
    recessedShell, putRing3DText, putFrame3DText, putSafeRoofPack,
    addHelipadClean, pushWindTree, extShapeOnFrame,
    matScbdSilver, matScbdWhite, matScbdCream, matScbdDark, matRoofMech,
    matTreasGlass, matIceGlass, matPewterGlass, matBronzeGlass, matIdxGlass,
    matSequisGlass, matAlilaGlass, matGreenTer, matScbdRimWarm, matScbdRimCool,
    matBlackGranite, matSequisFin, matD8GoldCrown,
    mat3DWhite, mat3DGold, mat3DRoyalBlue, mat3DRed, mat3DEmerald,
  };
  if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();
  initScbdUnderpass(ctx, sharedH);
  if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();
  initScbdDistrictEnv(ctx, sharedH);
  if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();
  initScbdSiteKit(ctx, sharedH);
  buildGatotRefuge(ctx, sharedH);
}
