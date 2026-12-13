import { istoraApproach } from './istora-arrival-plan.js';
import { placeIstora } from './istora-arrival.js';
import * as THREE from 'three';
import { mkOfficialLogoMat, mountLogoOnFrame } from '../landmarks/official-logos.js';
import { put3DText, mk3DChannelMat } from '../landmarks/text-3d.js';
import { solveStationTrackEnvelope } from '../arch/rail-station-frame.js';

/**
 * Jakarta Selatan Complimentary Transit, Streetscape & Active Open-Zone Detailing (Wave F):
 *  1. 4 Elevated LRT Jabodebek Stations (`own: true`): Dukuh Atas BSI, Setiabudi, Rasuna Said, Kuningan
 *     with grounded support piers, glazed concourses, curved corrugated steel roof shells, sidewalk glass
 *     escalator towers & flush LRT JABODEBEK signage.
 *  2. Underground MRT Jakarta Phase 1 Curbside Glass Entrance Pavilions along Jl. Sudirman
 *     (Senayan Mastercard, Istora Mandiri, Bendungan Hilir, Setiabudi Astra).
 *  3. Iconic JPO Phinisi Karet Sudirman (`w1107464222`, (-838,3206)->(-870,3257)):
 *     sweeping orange-terracotta curved ship-rib arches, observation balcony, glass elevators & warm uplighting.
 *  4. Jl. Jenderal Sudirman Revitalized Green Protected Bike Lane & Pedestrian Promenade Planters.
 *  5. Active Populated Jaksel Open Zones (ZERO dead grey slabs!):
 *     - GBK Outdoor Sports Courts (blue-green tennis/basketball/futsal courts, bleachers & floodlight masts)
 *     - Parkir Timur Senayan & DPR Parking (structured islands, high-mast lamps, ticket booths & parked bays)
 *     - Taman Bendera Pusaka (Ayodya/Langsat), Taman Kridaloka & Taman Mataram (ponds, teak bridges & gazebos)
 *     - SCBD Park & Senopati / Gunawarman Lifestyle Plazas (café parasols, teak seating decks & pergolas)
 *     - Polda Metro Jaya & University Campuses (Atma Jaya, Al-Azhar, PTIK) ceremonial flagpoles & entry gates.
 */

export const JAKSEL_LRT_STATIONS_CURATION = {
  w1068919545: { n: 'Stasiun LRT Dukuh Atas BSI', h: 20, st: 5, t: 'train_station', own: true, note: 'Stasiun terminus layang LRT Jabodebek terintegrasi KRL, MRT, KA Bandara & TransJakarta di Dukuh Atas.' },
  w1238740849: { n: 'Stasiun LRT Setiabudi', h: 20, st: 5, t: 'train_station', own: true, note: 'Stasiun layang LRT Jabodebek koridor HR Rasuna Said berkanopi baja lengkung modern.' },
  w1239624793: { n: 'Stasiun LRT Rasuna Said', h: 20, st: 5, t: 'train_station', own: true, note: 'Stasiun layang LRT Jabodebek di depan Gama Tower & Rasuna Epicentrum.' },
  w1240891731: { n: 'Stasiun LRT Kuningan', h: 20, st: 5, t: 'train_station', own: true, note: 'Stasiun layang LRT Jabodebek terintegrasi Halte Kuningan & Mega Kuningan.' },
  w625878921:  { n: 'Stasiun BNI City (Sudirman Baru)', h: 12, st: 5, t: 'train_station', own: true, note: 'Stasiun modern KA Bandara Soekarno-Hatta (ARS) & KRL Commuter Line dengan atap lengkung putih dan jembatan concourse kaca.' },
  w605550229:  { n: 'Stasiun KRL Sudirman', h: 10, st: 5, t: 'train_station', own: true, note: 'Stasiun KRL Commuter Line TOD Dukuh Atas terhubung langsung ke Terowongan Kendal, MRT Dukuh Atas BNI & LRT Jabodebek.' },
  w605535396:  { n: 'Stasiun KRL Karet', h: 9.5, st: 5, t: 'train_station', own: true, note: 'Stasiun KRL Commuter Line Lingkar Cikarang (Tanah Abang – Karet – BNI City – Sudirman): bangunan tiket utara, 2 peron sisi terbuka bebas rel, kanopi merah-putih KAI Commuter, & jembatan penyeberangan atas.' },
};

export function initJakselEnvDetails(ctx) {
  const { frame } = ctx.LK;
  const istora = istoraApproach(ctx.roadIntel);
  const {
    LMK, ROADS, addDet, addFeat, archGlassPBR, archSolidPBR, box, cyl, ext,
    matAndesite, matCyanGlass, matTerra, matWhiteClean, patch, rep,
    spireM, stoneLM, w1Champ, w1PO, woodLM,
  } = ctx;

  const scaleR = (rg, k) => {
    let sx = 0, sz = 0; for (const p of rg) { sx += p[0]; sz += p[1]; }
    sx /= rg.length; sz /= rg.length;
    return rg.map(p => [sx + (p[0] - sx) * k, sz + (p[1] - sz) * k]);
  };

  /* ---------- Materials for Jaksel Transit, JPO Phinisi, Sports Courts & Streetscape ---------- */
  const matLrtWhite   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xeef0f3, roughness: 0.36, metalness: 0.24, side: THREE.DoubleSide }), 'lrtWht', { scale: 0.30, wetK: 0.16 });
  const matLrtBronze  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb6936e, roughness: 0.34, metalness: 0.42, side: THREE.DoubleSide }), 'lrtBrz', { scale: 0.30, wetK: 0.16 });
  const matFenceGrn   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e4d34, roughness: 0.48, metalness: 0.34 }), 'krlFnc', { scale: 0.38, wetK: 0.18 });
  const mat3dSudRed   = mk3DChannelMat(patch, rep, 'krl3dR', 0xd64828, 'vec3(1.45, 0.42, 0.22)', { dayGlow: 0.16, nightGlow: 1.75 });
  const matLrtDark    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.44, metalness: 0.56 }), 'lrtDk',  { scale: 0.36, wetK: 0.18 });
  const matLrtRed     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd0262a, roughness: 0.36, metalness: 0.22 }), 'lrtRd',  { scale: 0.36, wetK: 0.16 });
  const matLrtGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x265268, roughness: 0.06, metalness: 0.18, ...w1PO }), 'lrtGls', { floorH: 3.6, bayW: 2.2, envBoost: 1.90, nightLit: 1.45 });
  const matPhinisiOrg = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc85826, roughness: 0.42, metalness: 0.34 }), 'phnOrg', { scale: 0.34, wetK: 0.18, floodK: 1.15 });
  const matPhinisiTeak= archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8e5c38, roughness: 0.62, metalness: 0.06 }), 'phnTk',  { scale: 0.40, wetK: 0.20 });
  const matBikeGreen  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e8a52, roughness: 0.72, metalness: 0.04 }), 'sudBkG', { scale: 0.44, wetK: 0.20 });
  const matCourtBlue  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x226496, roughness: 0.72, metalness: 0.04 }), 'gbkCB',  { scale: 0.46, wetK: 0.18 });
  const matCourtGreen = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c7a48, roughness: 0.76, metalness: 0.02 }), 'gbkCG',  { scale: 0.46, wetK: 0.18 });
  const matJogRed     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa64834, roughness: 0.78, metalness: 0.02 }), 'jogRd',  { scale: 0.48, wetK: 0.20 });
  const matWaterPond  = patch(new THREE.MeshStandardMaterial({ color: 0x1c849c, roughness: 0.08, metalness: 0.18 }), 'jsPond', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.06, 0.34, 0.48) * (0.04 + uNight * 0.55);');
  });
  const matWarmLed = patch(new THREE.MeshStandardMaterial({ color: 0xffdf9c, roughness: 0.20, emissive: 0xffb84d, emissiveIntensity: 0.08 }), 'jsEnvW', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.55, 1.05, 0.44) * (0.04 + 1.55 * uNight);');
  });
  const matMrtBlue = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0b4c8c, roughness: 0.34, metalness: 0.30 }), 'mrtBlu', { scale: 0.36, wetK: 0.16 });
  const matUmbrellaCrm = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf0e8d8, roughness: 0.68, metalness: 0.02 }), 'umbCrm', { scale: 0.48, wetK: 0.14 });
  const matUmbrellaTer = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb84a32, roughness: 0.68, metalness: 0.02 }), 'umbTer', { scale: 0.48, wetK: 0.14 });
  const matParkCarA = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.32, metalness: 0.42 }), 'pCarA', { scale: 0.40, wetK: 0.14 });
  const matParkCarB = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x262b34, roughness: 0.32, metalness: 0.44 }), 'pCarB', { scale: 0.40, wetK: 0.14 });
  const matParkBus  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x165aa8, roughness: 0.36, metalness: 0.28 }), 'pBus',  { scale: 0.40, wetK: 0.16 });

  const logoLrt = mkOfficialLogoMat(ctx, 'lrt-jabodebek', { mode: 'fascia', bg: '#f6f8fa', accent: '#d0262a', wPx: 512, hPx: 160, padX: 0.08, padY: 0.12 });
  const logoMrt = mkOfficialLogoMat(ctx, 'mrt-jakarta',   { mode: 'fascia', bg: '#0c3668', accent: '#20b478', invertDarkToWhite: true, wPx: 512, hPx: 150, padX: 0.08, padY: 0.12 });

  /* Helper: fast Jaksel drive-road proximity check so zero pavilions/props ever touch asphalt! */
  const jsRoads = (ROADS || []).filter(rd => {
    const p0 = rd.pl?.p?.[0];
    return p0 && p0[1] >= 2250 && !rd.r?.y && !/^(footway|steps|pedestrian|cycleway|path)$/.test(rd.r?.c || '');
  });
  const hitsDriveRoad = (x, z, pad = 1.2) => {
    for (const rd of jsRoads) {
      const pts = rd.pl.p, hw = (rd.r.w || 6) * 0.5 + pad;
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        const ex = ax + dx * u - x, ez = az + dz * u - z;
        if (ex * ex + ez * ez < hw * hw) return true;
      }
    }
    return false;
  };

  /* =========================================================================
     1) 4 ELEVATED LRT JABODEBEK STATIONS (OPEN-BAY REALISTIC ARCHITECTURE:
        Concourse tiket menggantung di bawah rel y=6.0..9.1 m, ruang jalur rel terbuka penuh
        di y=10.5..15.8 m diapit peron sisi kiri-kanan + PSD kaca, atap cangkang lengkung di 16.4 m!)
        Stasiun Dukuh Atas BSI, Setiabudi, Rasuna Said, Kuningan
     ========================================================================= */
  for (const [id, lbl] of [
    ['w1068919545', 'LRT Dukuh Atas BSI'],
    ['w1238740849', 'LRT Setiabudi'],
    ['w1239624793', 'LRT Rasuna Said'],
    ['w1240891731', 'LRT Kuningan'],
  ]) {
    addDet(id, ({ fid, cx, cz, ring, f, o }) => {
      const L = Math.min(132, Math.max(96, o.L * 0.92));
      const env = solveStationTrackEnvelope(ctx.RAILPL, { cx, cz, L, W: 32, yMin: 8.5, yMax: 15.0, trackClearHalf: 1.70 });
      const sf = env ? frame(env.cx, env.cz, env.ang) : f;
      const scx = env ? env.cx : cx, scz = env ? env.cz : cz;
      const trackClearHalf = env ? Math.max(4.4, env.outerClearHalf + 0.20) : 5.4;
      const platW = 3.8;
      const W = Math.max(22, (trackClearHalf + platW + 0.8) * 2);
      const platV = trackClearHalf + platW * 0.5;
      /* Pilar portal beton luar menapak penuh ke tanah (y=-0.15..16.2 m, bebas total dari lajur tengah & jalan arteri!) */
      for (let u = -L * 0.44; u <= L * 0.44; u += 18) {
        for (const sd of [-1, 1]) {
          const [px, pz] = sf.P(u, sd * (W * 0.47));
          if (!hitsDriveRoad(px, pz, 0.65)) {
            LMK.put(matAndesite, box(sf, u, sd * (W * 0.47), -0.15, 1.5, 16.4, 1.5), fid);
          }
        }
        /* Balok melintang bawah concourse (y=5.6 m) & balok dukungan dek peron (y=9.2 m, DI BAWAH soffit viaduk!) */
        LMK.put(matLrtDark, box(sf, u, 0, 5.5, 1.2, 0.85, W + 0.6), fid);
        LMK.put(matLrtDark, box(sf, u, 0, 8.95, 1.4, 0.85, W + 0.8), fid);
      }
      /* Ruang concourse / tiket menggantung DI BAWAH rel (y=6.2..9.0 m -> 100% di bawah U-girder LRT!) */
      LMK.put(matLrtDark,  box(sf, 0, 0, 6.2, L * 0.58, 0.45, W * 0.86), fid);
      LMK.put(matLrtGlass, box(sf, 0, 0, 6.65, L * 0.56, 2.30, W * 0.82), fid);
      /* Peron sisi kiri & kanan + pintu pengaman PSD kaca + dinding fasad samping (y=10.5..16.2 m, TERBUKA PENUH di jalur rel tengah!) */
      for (const sd of [-1, 1]) {
        LMK.put(matLrtDark,  box(sf, 0, sd * platV, 10.25, L, 0.95, platW), fid);
        LMK.put(matLrtWhite, box(sf, 0, sd * platV, 11.20, L - 2, 0.22, platW - 0.3), fid);
        /* Pagar PSD kaca bening tepi rel & dinding kisi fasad luar (ketat di luar trackClearHalf!) */
        LMK.put(matLrtGlass, box(sf, 0, sd * (trackClearHalf + 0.22), 11.42, L - 6, 1.65, 0.14), fid);
        LMK.put(matLrtGlass, box(sf, 0, sd * (W * 0.48), 11.42, L - 4, 4.75, 0.36), fid);
        LMK.put(matLrtRed,   box(sf, 0, sd * (W * 0.50 + 0.15), 11.15, L + 0.2, 0.48, 0.34), fid);
        LMK.put(matWarmLed,  box(sf, 0, sd * platV, 15.95, L - 8, 0.18, 0.95), fid);
      }
      /* Atap cangkang baja lengkung: Dukuh Atas BNI berbalut metal perunggu-champagne berusuk (VERIFIED SAT z18.0!), lainnya perak-putih! */
      const isDukuhAtas = id === 'w1068919545';
      const gShell = new THREE.CylinderGeometry(W * 0.62, W * 0.62, L + 4, 18, 1, false, 0, Math.PI);
      gShell.rotateZ(Math.PI * 0.5);
      gShell.rotateY(sf.ry);
      gShell.scale(1, 0.34, 1);
      gShell.translate(scx, 16.5, scz);
      LMK.put(isDukuhAtas ? matLrtBronze : matLrtWhite, (gShell.index ? gShell.toNonIndexed() : gShell), fid);
      if (isDukuhAtas) {
        /* 100% OPEN-BAY PORTAL FRAMES di ujung barat & timur Stasiun LRT Dukuh Atas BNI (lintel >= 16.1 m, tiang di luar trackClearHalf -> NOL kereta tabrak dinding!) */
        for (const [uEnd, dP] of [[-L * 0.49, 5.2], [+L * 0.49, 4.2]]) {
          LMK.put(matLrtWhite, box(sf, uEnd, 0, 16.15, dP, 1.45, W + 2.4), fid);
          LMK.put(matLrtWhite, box(sf, uEnd, 0, 8.60, dP, 0.85, W + 2.2), fid);
          for (const sd of [-1, 1]) {
            LMK.put(matLrtWhite, box(sf, uEnd, sd * platV, 9.45, dP, 6.80, platW + 0.9), fid);
          }
        }
      }
      for (let u = -L * 0.45; u <= L * 0.45; u += 11) {
        LMK.put(matLrtDark, box(sf, u, 0, 16.35, 0.50, 0.44, W + 2.2), fid);
      }
      /* Menara eskalator & lift akses kaca di kedua sisi stasiun (menapak tanah y=-0.15!) */
      for (const sd of [-1, 1]) {
        const [ex, ez] = sf.P(sd * (L * 0.26), W * 0.5 + 3.4);
        if (!hitsDriveRoad(ex, ez, 0.8)) {
          LMK.put(matLrtGlass, box(sf, sd * (L * 0.26), W * 0.5 + 3.4, -0.15, 6.2, 13.8, 5.2), fid);
          LMK.put(matLrtWhite, box(sf, sd * (L * 0.26), W * 0.5 + 3.4, 13.6, 6.8, 0.75, 5.8), fid);
        }
      }
      /* Papan logo resmi LRT JABODEBEK menempel rapat pada fascia sisi luar */
      mountLogoOnFrame(ctx, sf, 0, +(W * 0.5 + 0.42), 14.3, 18, 3.8, 0, logoLrt, { mat: matLrtDark, depth: 0.45, fid, label: `${lbl} Front` });
      mountLogoOnFrame(ctx, sf, 0, -(W * 0.5 + 0.42), 14.3, 18, 3.8, Math.PI, logoLrt, { mat: matLrtDark, depth: 0.45, fid, label: `${lbl} Back` });
    });
  }

  /* =========================================================================
     1B) STASIUN BNI CITY / SUDIRMAN BARU (w625878921 — KA BANDARA ARS & KRL)
         + STASIUN KRL SUDIRMAN (w605550229) & PORTAL TEROWONGAN KENDAL
         100% open-bay bebas lintasan rel KRL & KA Bandara di y=0..6.2 m!
     ========================================================================= */
  const drawKaiEmblem = (c, w, h, monoWhite = false) => {
    const paths = [
      ['m 23.054,28.747 h 6.61 l -1.516,-2.492 z m 3.858,-4.52 -6.87,-11.29 L 33.36,0 H 22.84 A 3.16,3.16 0 0 0 20.632,0.898 L 11.302,10.016 12.35,0 H 2.848 L 0.01,27.033 c -0.047,0.438 0.095,0.876 0.4,1.203 0.305,0.327 0.715,0.514 1.156,0.514 H 9.33 l 0.646,-6.07 2.865,-2.777 5.04,7.968 a 1.88,1.88 0 0 0 1.59,0.875 h 3.582 l 1.807,-3.603 z', '#2d2a70'],
      ['m 32.64,28.747 12.87,-7.824 1.638,6.644 c 0.17,0.695 0.794,1.183 1.51,1.183 h 8.33 L 53.268,16.2 67.438,7.58 67.498,7 23.065,28.742 Z M 51.936,11.703 48.462,0 H 40.277 A 4.52,4.52 0 0 0 36.239,2.492 L 24.54,25.774 67.584,6.137 67.651,5.477 Z M 38.1,17.18 40.97,11.107 41.727,9.429 c 0.09,-0.2 0.298,-0.32 0.516,-0.3 0.218,0.02 0.4,0.175 0.454,0.387 l 1.312,5.323 z', '#ed6b23'],
      ['M 62.384,0 A 4.52,4.52 0 0 0 57.892,4.048 L 57.312,9.574 67.654,5.478 68.218,0 Z m -7.082,28.747 h 9.95 l 2.18,-21.164 -10.588,6.443 z', '#2d2a70'],
    ];
    const bw = w * 0.20, pad = w * 0.025, s = Math.min((bw - pad) / 69, (h * 0.62) / 30);
    const ox = pad + (bw - pad - 69 * s) * 0.5, oy = (h * 0.92 - 30 * s) * 0.5;
    for (const [d, col] of paths) {
      c.save(); c.translate(ox, oy); c.scale(s, s);
      c.fillStyle = monoWhite ? (col === '#ed6b23' ? '#ff8b3d' : '#ffffff') : col;
      c.fill(new Path2D(d)); c.restore();
    }
  };
  const logoBniCity = mkOfficialLogoMat(ctx, null, { mode: 'badge-text', bg: '#133163', fg: '#ffffff', title: 'STASIUN BNI CITY', sub: 'KA BANDARA SOEKARNO-HATTA · KRL', accent: '#ed6b23', badgeFrac: 0.22, wPx: 512, hPx: 140, extraDraw: (c, w, h) => drawKaiEmblem(c, w, h, true) });
  const logoSudirman = mkOfficialLogoMat(ctx, null, { mode: 'badge-text', bg: '#c81d25', fg: '#ffffff', title: 'STASIUN SUDIRMAN', sub: 'KAI COMMUTER · TOD DUKUH ATAS', accent: '#ed6b23', badgeFrac: 0.22, wPx: 512, hPx: 140, extraDraw: (c, w, h) => drawKaiEmblem(c, w, h, true) });

  addDet('w625878921', ({ fid, cx, cz, f, o }) => {
    /* Stasiun BNI City: rail-aligned 220 m platform canopies + concourse hall DI ATAS rel (y=6.8..11.6 m, ZERO track clipping!) */
    const L = Math.min(230, Math.max(150, o.L * 0.46));
    const env = solveStationTrackEnvelope(ctx.RAILPL, { cx, cz, L, W: 28, yMin: -1, yMax: 4, trackClearHalf: 1.72 });
    const sf = env ? frame(env.cx, env.cz, env.ang) : f;
    const trackClearHalf = env ? Math.max(4.0, env.outerClearHalf + 0.15) : 5.6;
    const platW = 4.4, platV = trackClearHalf + platW * 0.5;
    /* Peron sisi kiri & kanan + kanopi putih tinggi 6.45 m (terbuka penuh untuk 2 jalur KRL & KA Bandara!) */
    for (const sd of [-1, 1]) {
      LMK.put(matAndesite, box(sf, 0, sd * platV, -0.10, L, 1.05, platW), fid);
      LMK.put(matLrtWhite, box(sf, 0, sd * (platV + 0.6), 6.45, L + 4, 0.36, platW + 2.6), fid);
      LMK.put(matWarmLed,  box(sf, 0, sd * platV, 6.22, L - 10, 0.16, 0.85), fid);
      for (let u = -L * 0.45; u <= L * 0.45; u += 16) {
        LMK.put(matLrtDark, box(sf, u, sd * (platV + 0.8), 0.90, 0.42, 5.55, 0.42), fid);
      }
    }
    /* Bangunan Hall Utama & Concourse melintang DI ATAS rel (y=6.8..11.6 m, ruang bebas > 6.5 m untuk KRL + pantograf!) */
    const hallL = 54, hallW = (trackClearHalf + platW + 4.5) * 2;
    LMK.put(matLrtDark,  box(sf, 0, 0, 6.65, hallL, 0.65, hallW), fid);
    LMK.put(matLrtGlass, box(sf, 0, 0, 7.30, hallL - 2, 3.85, hallW - 1.2), fid);
    LMK.put(matLrtWhite, box(sf, 0, 0, 11.15, hallL + 5, 0.72, hallW + 3.0), fid);
    LMK.put(matMrtBlue,  box(sf, 0, 0, 10.72, hallL + 1, 0.42, hallW + 0.6), fid);
    /* Pilar penyangga hall utama di sisi luar peron */
    for (const sd of [-1, 1]) {
      for (const u of [-22, 0, 22]) LMK.put(matAndesite, box(sf, u, sd * (hallW * 0.44), -0.15, 1.4, 7.0, 1.4), fid);
    }
    /* North arrival drop-off plaza, cantilevered steel-glass canopy & rail-flanking dark-green security fencing (100% clear of tracks!) */
    const northSd = sf.v[1] < 0 ? 1 : -1;
    const dropV = platV + platW * 0.5 + 4.8;
    LMK.put(matAndesite, box(sf, 0, northSd * dropV, -0.15, 76, 0.34, 6.2), fid);
    LMK.put(matLrtWhite, box(sf, 0, northSd * (dropV - 0.6), 4.65, 42, 0.30, 5.4), fid);
    LMK.put(matLrtGlass, box(sf, 0, northSd * (dropV - 0.6), 4.85, 40, 0.14, 4.4), fid);
    for (const u of [-18, -6, 6, 18]) {
      LMK.put(matLrtDark, box(sf, u, northSd * (dropV - 2.4), -0.15, 0.38, 4.90, 0.38), fid);
    }
    for (let u = -34; u <= 34; u += 8.5) {
      LMK.put(matLrtDark, box(sf, u, northSd * (dropV + 2.6), -0.15, 0.24, 1.05, 0.24), fid);
      LMK.put(matWarmLed, box(sf, u, northSd * (dropV + 2.6), 0.88, 0.28, 0.16, 0.28), fid);
    }
    /* Continuous dark-green protective rail right-of-way fencing flanking BNI City east & west throats (strictly outside trackClearHalf + 1.8 m!) */
    const fenceV = trackClearHalf + platW + 1.4;
    for (const sd of [-1, 1]) {
      for (const [u0, u1] of [[-L * 0.5 - 70, -L * 0.5 - 2], [L * 0.5 + 2, L * 0.5 + 95]]) {
        const fL = u1 - u0, fMid = (u0 + u1) * 0.5;
        LMK.put(matAndesite, box(sf, fMid, sd * fenceV, -0.15, fL, 0.52, 0.36), fid);
        LMK.put(matFenceGrn, box(sf, fMid, sd * fenceV, 1.45, fL, 0.08, 0.08), fid);
        LMK.put(matFenceGrn, box(sf, fMid, sd * fenceV, 0.85, fL, 0.07, 0.07), fid);
        for (let u = u0; u <= u1; u += 4.5) {
          LMK.put(matFenceGrn, box(sf, u, sd * fenceV, 0.30, 0.10, 1.35, 0.10), fid);
        }
      }
    }
    mountLogoOnFrame(ctx, sf, 0, +(hallW * 0.5 + 0.35), 9.4, 22, 4.2, 0, logoBniCity, { mat: matMrtBlue, depth: 0.4, fid, label: 'BNI City South' });
    mountLogoOnFrame(ctx, sf, 0, -(hallW * 0.5 + 0.35), 9.4, 22, 4.2, Math.PI, logoBniCity, { mat: matMrtBlue, depth: 0.4, fid, label: 'BNI City North' });
  });

  addDet('w605550229', ({ fid, cx, cz, f, o }) => {
    /* Stasiun KRL Sudirman: rail-aligned side platforms (ZERO track clipping!) + KAI Commuter red-white canopy + 3D signage! */
    const L = Math.min(185, Math.max(135, o.L * 0.85));
    const env = solveStationTrackEnvelope(ctx.RAILPL, { cx, cz, L, W: 28, yMin: -1, yMax: 4, trackClearHalf: 1.72 });
    const sf = env ? frame(env.cx, env.cz, env.ang) : f;
    const trackClearHalf = env ? Math.max(3.8, env.outerClearHalf + 0.15) : 5.4;
    const platW = 4.2, platV = trackClearHalf + platW * 0.5;
    /* Keep north-side Jl. Kendal wall strictly on -Z (north) side regardless of track tangent sign */
    const northSd = sf.v[1] < 0 ? 1 : -1;
    const southSd = -northSd;
    for (const sd of [-1, 1]) {
      LMK.put(matAndesite, box(sf, 0, sd * platV, -0.10, L, 1.02, platW), fid);
      LMK.put(matLrtWhite, box(sf, 0, sd * (platV + 0.4), 6.35, L + 2, 0.32, platW + 2.2), fid);
      LMK.put(matLrtRed,   box(sf, 0, sd * (platV + platW * 0.5 + 1.2), 6.18, L + 2, 0.34, 0.24), fid);
      LMK.put(matWarmLed,  box(sf, 0, sd * platV, 6.12, L - 8, 0.14, 0.72), fid);
      for (let u = -L * 0.44; u <= L * 0.44; u += 15) {
        LMK.put(matLrtDark, box(sf, u, sd * (platV + 0.7), 0.90, 0.36, 5.45, 0.36), fid);
      }
    }
    /* Gerbang masuk selatan & papan nama STASIUN SUDIRMAN */
    LMK.put(matLrtGlass, box(sf, 0, southSd * (platV + 3.6), -0.10, 32, 5.2, 5.4), fid);
    LMK.put(matLrtWhite, box(sf, 0, southSd * (platV + 3.6), 5.10, 35, 0.55, 6.8), fid);
    mountLogoOnFrame(ctx, sf, 0, southSd * (platV + 6.5), 4.6, 17, 3.4, southSd > 0 ? 0 : Math.PI, logoSudirman, { mat: matLrtRed, depth: 0.36, fid, label: 'Stasiun Sudirman Sign' });
    /* North Jl. Kendal silver-white entrance wall, dark-green fence & 3D red-orange STASIUN SUDIRMAN letters */
    LMK.put(matLrtWhite, box(sf, -12, northSd * (platV + 3.4), -0.10, 34, 4.8, 3.6), fid);
    LMK.put(matLrtWhite, box(sf, -12, northSd * (platV + 3.4), 4.70, 36, 0.72, 4.4), fid);
    const [sx3, sz3] = sf.P(-12, northSd * (platV + 5.72));
    put3DText(LMK, mat3dSudRed, 'STASIUN SUDIRMAN', sx3, 5.42, sz3, sf.v[0] * northSd, sf.v[1] * northSd, 1.15, 0.24, fid, 0.12, 0.08);
    LMK.put(matFenceGrn, box(sf, 0, northSd * (platV + 5.4), 2.10, L * 0.84, 0.10, 0.08), fid);
    LMK.put(matFenceGrn, box(sf, 0, northSd * (platV + 5.4), 0.75, L * 0.84, 0.08, 0.08), fid);
    for (let u = -L * 0.42; u <= L * 0.42; u += 4.5) {
      LMK.put(matFenceGrn, box(sf, u, northSd * (platV + 5.4), -0.10, 0.12, 2.35, 0.12), fid);
    }
    /* Portal Terowongan Kendal bercahaya hangat di tepi barat Stasiun Sudirman menuju kolong Jembatan Sudirman! */
    const kFr = frame(-472, 2067, 0.18);
    LMK.put(matLrtDark, box(kFr, 0, 0, 3.6, 5.5, 0.55, 8.6), fid);
    LMK.put(matWarmLed, box(kFr, 0, 0, 3.35, 4.8, 0.18, 7.4), fid);
    for (const sd of [-1, 1]) LMK.put(matAndesite, box(kFr, 0, sd * 4.0, -0.10, 5.2, 3.8, 0.65), fid);
  });

  /* 1C) STASIUN KRL KARET (w605535396 — OPEN-BAY RAIL-ALIGNED COMMUTER STATION!)
         Replaces generic office block with authentic north ticket hall, twin side platforms
         hugging the real Cikarang Loop tracks, KAI Commuter canopy & overhead pedestrian bridge! */
  addDet('w605535396', ({ fid, cx, cz, f, o }) => {
    const L = 128;
    const env = solveStationTrackEnvelope(ctx.RAILPL, { cx, cz, L, W: 32, yMin: -1, yMax: 4, trackClearHalf: 1.72 });
    const sf = env ? frame(env.cx, env.cz, env.ang) : f;
    const trackClearHalf = env ? Math.max(3.6, env.outerClearHalf + 0.15) : 4.2;
    const platW = 3.4, platV = trackClearHalf + platW * 0.5;
    const northSd = sf.v[1] < 0 ? 1 : -1;
    for (const sd of [-1, 1]) {
      LMK.put(matAndesite, box(sf, 0, sd * platV, -0.10, L, 1.02, platW), fid);
      LMK.put(matLrtWhite, box(sf, 0, sd * (platV + 0.35), 6.30, L + 2, 0.30, platW + 1.8), fid);
      LMK.put(matLrtRed,   box(sf, 0, sd * (platV + platW * 0.5 + 0.95), 6.14, L + 2, 0.32, 0.22), fid);
      LMK.put(matWarmLed,  box(sf, 0, sd * platV, 6.08, L - 8, 0.12, 0.65), fid);
      for (let u = -L * 0.44; u <= L * 0.44; u += 14) {
        LMK.put(matLrtDark, box(sf, u, sd * (platV + 0.6), 0.90, 0.32, 5.40, 0.32), fid);
      }
    }
    /* North ticket hall & gate concourse sitting strictly north of tracks (on w605535396 footprint!) */
    LMK.put(matLrtWhite, box(sf, 0, northSd * (platV + 4.4), -0.15, 58, 5.4, 5.6), fid);
    LMK.put(matLrtGlass, box(sf, 0, northSd * (platV + 7.1), 0.80, 44, 3.6, 0.35), fid);
    LMK.put(matLrtRed,   box(sf, 0, northSd * (platV + 4.4), 5.25, 60, 0.55, 6.2), fid);
    /* Elevated pedestrian footbridge crossing cleanly ABOVE both tracks (y = 6.65..9.5 m -> > 6.3 m clearance!) */
    const brW = (trackClearHalf + platW + 1.5) * 2;
    LMK.put(matLrtDark,  box(sf, 0, 0, 6.60, 6.4, 0.42, brW), fid);
    LMK.put(matLrtGlass, box(sf, 0, 0, 7.02, 5.8, 2.30, brW - 0.8), fid);
    LMK.put(matLrtWhite, box(sf, 0, 0, 9.32, 7.2, 0.36, brW + 1.0), fid);
    const [kx3, kz3] = sf.P(0, northSd * (platV + 7.55));
    put3DText(LMK, mat3dSudRed, 'STASIUN KARET', kx3, 5.85, kz3, sf.v[0] * northSd, sf.v[1] * northSd, 1.05, 0.22, fid, 0.12, 0.08);
  });

  /* =========================================================================
     2) ICONIC JPO PHINISI KARET SUDIRMAN (w1107464222: (-838, 3206) -> (-870, 3257))
        Lengkungan rusuk kapal Phinisi oranye-terakota menyilang Jl. Jend. Sudirman,
        dek kayu jati melengkung, anjungan pandang bundar, & 2 menara lift kaca!
     ========================================================================= */
  {
    const ax = -838, az = 3206, bx = -870, bz = 3257;
    const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
    const dx = bx - ax, dz = bz - az, span = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
    const frP = frame(mx, mz, ang);
    const fidP = addFeat('m', { id: 'jaksel_jpo_phinisi_karet', n: 'JPO Phinisi Karet Sudirman', t: 'bridge', h: 12 }, [mx, mz], 14);
    const yDeck = 6.2;
    /* Dek jembatan kayu jati & balok baja penopang + anjungan pandang bundar tengah */
    LMK.put(matLrtDark,    box(frP, 0, 0, yDeck - 0.55, span + 6, 0.55, 5.4), fidP);
    LMK.put(matPhinisiTeak, box(frP, 0, 0, yDeck, span + 5, 0.16, 4.8), fidP);
    LMK.put(matPhinisiTeak, cyl(mx, mz, yDeck - 0.12, 0.32, 6.2, 6.2, 24), fidP);
    LMK.put(matPhinisiOrg,  new THREE.TorusGeometry(6.3, 0.24, 6, 28).rotateX(Math.PI * 0.5).translate(mx, yDeck + 1.05, mz), fidP);
    /* 18 RUSUK BAJA LENGKUNG KAPAL PHINISI ORANYE-TERAKOTA MENGGELOMBANG DI ATAS DEK! */
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, u = (t - 0.5) * span;
      const archR = 3.2 + 2.6 * Math.sin(t * Math.PI);
      const tilt = (t - 0.5) * 0.42;
      const [rx, rz] = frP.P(u, 0);
      const gRib = new THREE.TorusGeometry(archR, 0.24, 8, 22, Math.PI);
      gRib.rotateY(frP.ry + Math.PI * 0.5);
      gRib.rotateX(tilt);
      gRib.scale(1, 1.18, 1);
      gRib.translate(rx, yDeck + 0.1, rz);
      LMK.put(matPhinisiOrg, (gRib.index ? gRib.toNonIndexed() : gRib), fidP);
    }
    /* Pita cahaya hangat malam menyusuri rusuk Phinisi & tepi dek */
    for (const sd of [-1, 1]) {
      LMK.put(matWarmLed, box(frP, 0, sd * 2.55, yDeck + 0.15, span + 2, 0.18, 0.14), fidP);
      /* Menara lift & tangga akses kaca di kedua ujung trotoar (menapak penuh y=-0.15!) */
      const uEnd = sd * (span * 0.5 + 3.2);
      LMK.put(matAndesite,  box(frP, uEnd, 0, -0.15, 5.2, 0.75, 5.2), fidP);
      LMK.put(matLrtGlass,  box(frP, uEnd, 0, 0.60, 4.4, yDeck + 3.8, 4.4), fidP);
      LMK.put(matPhinisiOrg, box(frP, uEnd, 0, yDeck + 4.4, 5.0, 0.65, 5.0), fidP);
      LMK.put(matPhinisiOrg, box(frP, uEnd - sd * 2.2, 0, -0.15, 0.85, yDeck + 0.1, 4.8), fidP);
    }
  }

  /* =========================================================================
     3) UNDERGROUND MRT JAKARTA PHASE 1 CURBSIDE GLASS ENTRANCE PAVILIONS (Jl. Sudirman)
     ========================================================================= */
  {
    const fidM = addFeat('m', { id: 'jaksel_mrt_pavilions', n: 'Paviliun Pintu Masuk MRT Jakarta (Sudirman)', t: 'train_station', h: 5 }, [-1800, 4050], 10);
    placeIstora(ctx,istora,{
      stone:matAndesite, silver:matLrtWhite, metal:matLrtDark, glass:matLrtGlass,
      blue:matMrtBlue, warm:matWarmLed, logo:logoMrt,
    });
    const mrtStops = [
      /* [x, z, yawRad, label] — positioned on wide Sudirman sidewalks, auto-validated vs drive roads! */
      [-2916, 4878, 0.68, 'MRT Senayan Mastercard'],
      [-1368, 3678, 0.64, 'MRT Bendungan Hilir'],
      /* MRT Setiabudi Astra dual-side entrances are built in sudirman-mid-corridor.js */
    ];
    for (const [x0, z0, yaw, lbl] of mrtStops) {
      let px = x0, pz = z0;
      if (hitsDriveRoad(px, pz, 1.4)) {
        const nx = -Math.sin(yaw), nz = Math.cos(yaw);
        for (const d of [5, -5, 9, -9, 13, -13]) {
          if (!hitsDriveRoad(x0 + nx * d, z0 + nz * d, 1.4)) { px = x0 + nx * d; pz = z0 + nz * d; break; }
        }
      }
      if (hitsDriveRoad(px, pz, 1.0)) continue;
      const frM = frame(px, pz, yaw);
      /* Dinding batu granit pelindung tangga turun + kolom baja + kanopi kaca-perak miring khas MRT Jakarta! */
      LMK.put(matAndesite, box(frM, 0, 0, -0.15, 11.4, 1.25, 4.2), fidM);
      LMK.put(matLrtGlass, box(frM, 0, 0, 1.10, 10.6, 2.35, 3.6), fidM);
      for (const du of [-5.0, 0, 5.0]) for (const dv of [-1.75, 1.75]) {
        LMK.put(matLrtDark, box(frM, du, dv, -0.15, 0.24, 3.85, 0.24), fidM);
      }
      const gCan = new THREE.BoxGeometry(12.8, 0.34, 5.2);
      gCan.rotateX(-0.08); gCan.rotateY(frM.ry); gCan.translate(px, 3.85, pz);
      LMK.put(matLrtWhite, gCan, fidM);
      LMK.put(matMrtBlue,  box(frM, 0, 0, 3.55, 12.2, 0.26, 4.8), fidM);
      LMK.put(matWarmLed,  box(frM, 0, 0, 3.42, 10.4, 0.14, 2.6), fidM);
      /* Totem identitas MRT biru-hijau di samping pintu masuk */
      LMK.put(matMrtBlue, box(frM, 7.0, 0, -0.15, 0.95, 4.2, 0.35), fidM);
      mountLogoOnFrame(ctx, frM, 0, 2.48, 3.72, 4.8, 1.15, 0, logoMrt, { mat: matMrtBlue, depth: 0.24, fid: fidM, label: lbl });
    }
  }

  /* =========================================================================
     4) JL. JENDERAL SUDIRMAN PROTECTED GREEN BIKE LANE & GRANITE PROMENADE PLANTERS
     ========================================================================= */
  {
    const fidS = addFeat('m', { id: 'jaksel_sudirman_bikelane', n: 'Jalur Sepeda & Promenade Jl. Jend. Sudirman', t: 'streetscape', h: 1 }, [-1800, 4050], 10);
    const bkP = [], bkN = [];
    for (const rd of ROADS) {
      const r = rd.r;
      if (r.y || r.underpass || !/Sudirman/i.test(r.n || '') || !/primary|trunk/.test(r.c || '')) continue;
      const pMid = rd.pl.at(rd.pl.L * 0.5);
      if (pMid[1] < 2400 || pMid[1] > 5080) continue;
      const pl = rd.pl, nv = pl.normals(), hw = (r.w || 10) * 0.5;
      for (const sd of [1]) {
        const iO = hw + 0.55, oO = hw + 2.15;
        for (let i = 0; i < pl.p.length - 1; i++) {
          const a = pl.p[i], b = pl.p[i + 1], nA = nv[i], nB = nv[i + 1];
          const p0 = [a[0] + nA[0] * iO * sd, 0.215, a[1] + nA[1] * iO * sd];
          const p1 = [b[0] + nB[0] * iO * sd, 0.215, b[1] + nB[1] * iO * sd];
          const p2 = [b[0] + nB[0] * oO * sd, 0.215, b[1] + nB[1] * oO * sd];
          const p3 = [a[0] + nA[0] * oO * sd, 0.215, a[1] + nA[1] * oO * sd];
          for (const q of [p0, p2, p1, p0, p3, p2]) { bkP.push(q[0], q[1], q[2]); bkN.push(0, 1, 0); }
        }
        /* Pot beton miring promenade & bollard lampu pedestrian tiap 22 m di tepi jalur sepeda */
        for (let s = 12; s < pl.L - 10; s += 22) {
          const [x, z, tx, tz] = pl.at(s), px = x + tz * sd * (hw + 2.85), pz = z - tx * sd * (hw + 2.85);
          if (hitsDriveRoad(px, pz, 0.4) || istora.reserved(px,pz,2.4)) continue;
          const frB = frame(px, pz, Math.atan2(tz, tx));
          LMK.put(matWhiteClean, box(frB, 0, 0, 0.14, 1.8, 0.58, 0.72), fidS);
          LMK.put(matCourtGreen, box(frB, 0, 0, 0.68, 1.5, 0.36, 0.56), fidS);
          LMK.put(matLrtDark,    cyl(px + tx * 2.2, pz + tz * 2.2, 0.14, 1.15, 0.09, 0.09, 6), fidS);
          LMK.put(matWarmLed,    cyl(px + tx * 2.2, pz + tz * 2.2, 1.16, 0.16, 0.10, 0.10, 6), fidS);
        }
      }
    }
    if (bkP.length) {
      const gBk = new THREE.BufferGeometry();
      gBk.setAttribute('position', new THREE.Float32BufferAttribute(bkP, 3));
      gBk.setAttribute('normal', new THREE.Float32BufferAttribute(bkN, 3));
      LMK.put(matBikeGreen, gBk, fidS);
    }
  }

  /* =========================================================================
     5) ACTIVE POPULATED JAKSEL OPEN ZONES (ZERO DEAD GREY SLABS!):
        - GBK Outdoor Sports Courts (Tennis / Basketball / Futsal + Floodlights)
        - Taman Bendera Pusaka (Ayodya/Langsat), Taman Kridaloka & Taman Mataram (Ponds, Bridges, Gazebos)
        - SCBD Park & Senopati / Gunawarman Outdoor Café Parasols & Pergolas
        - Parkir Timur Senayan & DPR Parking Structured Bays, Light Masts & Parked Vehicles
     ========================================================================= */
  {
    const fidE = addFeat('m', { id: 'jaksel_parks_sports_plazas', n: 'Taman Kota, Lapangan Olahraga GBK & Plasa Jakarta Selatan', t: 'park', h: 8 }, [-2600, 4800], 18);

    /* 5A) GBK OUTDOOR SPORTS COURTS: Real OSM Lapangan Basket A-D, Lapangan Panahan,
           Lapangan Sepak Bola A & Outdoor Tennis Courts are now owned accurately by
           `gbk-precinct-detail.js` (removed 4 invented rotated courts on Kridaloka/Plaza Timur!). */

    /* 5B) TAMAN BENDERA PUSAKA (AYODYA/LANGSAT), TAMAN KRIDALOKA & TAMAN MATARAM:
           Kolam teratai bundar, jembatan kayu jati, lintasan joging merah bata, & gazebo taman! */
    const parks = [
      { cx: -3826, cz: 6670, rPond: 24, ang: 0.12, hasPond: true },  // Taman Bendera Pusaka Selatan (Ayodya-Langsat)
      { cx: -3895, cz: 6320, rPond: 15, ang: 0.05, hasPond: true },  // Taman Bendera Pusaka Utara
      { cx: -2897, cz: 5433, rPond: 11, ang: 0.08, hasPond: false }, // Taman Mataram Kebayoran Baru
      { cx: -3112, cz: 5718, rPond: 12, ang: 0.04, hasPond: false }, // Halaman Kampus Al-Azhar
    ];
    for (const pk of parks) {
      const frK = frame(pk.cx, pk.cz, pk.ang);
      if (pk.hasPond) {
        /* Kolam taman + tepian batu andesit + lintasan joging melingkar + jembatan kayu jati */
        LMK.put(matJogRed,    cyl(pk.cx, pk.cz, 0.03, 0.10, pk.rPond + 5.8, pk.rPond + 5.8, 32), fidE);
        LMK.put(matAndesite,  cyl(pk.cx, pk.cz, 0.08, 0.32, pk.rPond + 1.2, pk.rPond + 1.0, 32), fidE);
        LMK.put(matWaterPond, cyl(pk.cx, pk.cz, 0.24, 0.16, pk.rPond, pk.rPond, 32), fidE);
        LMK.put(woodLM,       box(frK, 0, 0, 0.55, pk.rPond * 2 + 4, 0.22, 3.2), fidE);
        for (const sd of [-1, 1]) LMK.put(woodLM, box(frK, 0, sd * 1.5, 0.78, pk.rPond * 2 + 4, 0.85, 0.14), fidE);
      } else {
        /* Plaza joging oval + amfiteater batu rendah */
        LMK.put(matJogRed,   cyl(pk.cx, pk.cz, 0.04, 0.10, pk.rPond + 4.5, pk.rPond + 4.5, 28), fidE);
        LMK.put(stoneLM,     cyl(pk.cx, pk.cz, 0.12, 0.16, pk.rPond, pk.rPond, 28), fidE);
      }
      /* 2 Gazebo taman beratap limasan terakota & lampu taman hangat */
      for (const sd of [-1, 1]) {
        const [gx, gz] = frK.P(sd * (pk.rPond + 9.5), 0);
        if (hitsDriveRoad(gx, gz, 1.5)) continue;
        const frGz = frame(gx, gz, pk.ang);
        LMK.put(woodLM, box(frGz, 0, 0, 0.0, 5.2, 0.35, 5.2), fidE);
        for (const cu of [-2.1, 2.1]) for (const cv of [-2.1, 2.1]) LMK.put(woodLM, box(frGz, cu, cv, 0.35, 0.24, 2.9, 0.24), fidE);
        LMK.put(matTerra, new THREE.ConeGeometry(4.2, 1.85, 4).rotateY(Math.PI * 0.25 + pk.ang).translate(gx, 4.15, gz), fidE);
        LMK.put(matWarmLed, new THREE.SphereGeometry(0.24, 8, 6).translate(gx, 2.95, gz), fidE);
      }
    }

    /* 5C) SCBD PARK, SENOPATI & GUNAWARMAN LIFESTYLE OUTDOOR CAFÉ PARASOLS & PERGOLAS */
    const lifestyleSpots = [
      [-2210, 4835, 0.22], // SCBD Park
      [-2160, 5140, 0.14], // Jl. Senopati café terrace
      [-2360, 5360, 0.10], // Jl. Gunawarman / Suryo pocket plaza
      [-1490, 4120, 0.35], // Semanggi / Atma Jaya pedestrian plaza
    ];
    for (const [lx, lz, lAng] of lifestyleSpots) {
      if (hitsDriveRoad(lx, lz, 2.5)) continue;
      const frL = frame(lx, lz, lAng);
      LMK.put(woodLM, box(frL, 0, 0, 0.04, 18, 0.22, 11), fidE);
      /* 6 Payung kafe outdoor krem & terakota + pergola kayu berlampu string hangat */
      for (let k = 0; k < 6; k++) {
        const du = ((k % 3) - 1) * 5.2, dv = (Math.floor(k / 3) - 0.5) * 4.8;
        const [ux, uz] = frL.P(du, dv);
        LMK.put(matLrtDark, cyl(ux, uz, 0.22, 2.65, 0.06, 0.06, 6), fidE);
        LMK.put(k % 2 === 0 ? matUmbrellaCrm : matUmbrellaTer, new THREE.ConeGeometry(1.75, 0.65, 8).translate(ux, 2.95, uz), fidE);
        LMK.put(woodLM, cyl(ux, uz, 0.22, 0.78, 0.55, 0.55, 8), fidE);
      }
      LMK.put(matWarmLed, box(frL, 0, 0, 3.6, 16.5, 0.10, 0.10), fidE);
      for (const sd of [-1, 1]) LMK.put(matLrtDark, box(frL, sd * 8.4, 0, 0.0, 0.20, 3.7, 0.20), fidE);
    }

    /* 5D) PARKIR TIMUR SENAYAN is now built strictly inside OSM w403720910 & w403720911 by
           `gbk-precinct-detail.js` (removed misplaced grid at -2410, 3745 that overlapped Stadion Akuatik!). */

    /* 5E) TIANG BENDERA UPACARA & PLASA KAMPUS / POLDA METRO JAYA */
    const flagPlazas = [
      [-1995, 4050], // Polda Metro Jaya
      [-1495, 4290], // Unika Atma Jaya
      [-3112, 5718], // Universitas Al-Azhar Indonesia
    ];
    for (const [fx, fz] of flagPlazas) {
      if (hitsDriveRoad(fx, fz, 2.0)) continue;
      LMK.put(stoneLM, cyl(fx, fz, 0.04, 0.35, 5.2, 5.8, 16), fidE);
      LMK.put(spireM,  cyl(fx, fz, 0.35, 17.5, 0.14, 0.05, 8), fidE);
      LMK.put(matLrtRed, box(frame(fx + 1.5, fz, 0), 0, 0, 15.8, 2.8, 0.9, 0.08), fidE);
      LMK.put(matWhiteClean, box(frame(fx + 1.5, fz, 0), 0, 0, 14.9, 2.8, 0.9, 0.08), fidE);
    }
  }
}
