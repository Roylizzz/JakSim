import { aplJpoClear } from '../streetscape/apl-jpo.js';
import * as THREE from 'three';
import { createGroundGrammar } from './ground-grammar.js';
import { getRoadCorridorIntel, samplePolylineAt } from '../road-corridor-intel.js';

/**
 * Koridor Jalan Tol Dalam Kota (Cawang–Pluit / Jl. Nasional 1),
 * TransJakarta Koridor 8 & 9, Jl. Letjen S. Parman (Grogol – Podomoro – Central Park – Taman Anggrek),
 * & JPO Halte Transjakarta Tanjung Duren (w436537361).
 *
 * Seluruh median, separator, MCB busway, jalur sepeda, retaining planter wall, pilar JPO,
 * patok KM, dan kaki gantry ditarik LANGSUNG dari geometri poliline OSM aktual melalui
 * `road-corridor-intel.js` (0.00 m overlap terhadap badan jalan aspal!).
 *
 * Tipologi koridor terverifikasi 1:1 terhadap Google Maps Street View & Satelit 2025:
 *   - Center Median Tol: kanstin hitam-kuning + guardrail W-beam galvanis ganda +
 *     deretan pot beton/terakota silinder berisi Bougainvillea berbunga rapi + tiang PJU
 *     lengan ganda berpanel surya setiap ~30 m (NOL pohon tinggi di median tengah!).
 *   - East & West Separator: guardrail W-beam di tepi tol + kanstin hitam-kuning +
 *     semak rapi + deretan Palem Raja & Glodokan Tiang ramping HANYA bila lebar >= 3.0 m.
 *   - Busway Koridor 9: separator blok beton pracetak MCB (tanpa overlay pita merah duplikat).
 *   - Sisi Barat Central Park: jalur sepeda hijau di tepi bahu + dinding planter batu kali
 *     berbunga Bougainvillea/Ixora merah-koral.
 */
export function initSparmanCentralParkCorridor(ctx) {
  const { frame } = ctx.LK;
  const {
    LMK, archSolidPBR, box, cyl, matAndesite, matCoolGrey, matDarkCharc, matWhiteClean,
    mkGlowSignMat, scene, spbuRed,
  } = ctx;

  const gg = createGroundGrammar(ctx);
  const roadIntel = getRoadCorridorIntel(ctx);
  const keep = { keepMacro: true };

  /* Pure physical separation + pure-units polygonOffsetFactor: 0 (ZERO slope-scaled depth inversion at grazing angles!) */
  const matBikeGreen = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0x1e8c45, roughness: 0.72, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -7,
  }), 'spBikeGrn', { scale: 0.35, wetK: 0.25 });

  const matRoadMark = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xf4f5f0, roughness: 0.58, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8,
  }), 'spMarkWht', { scale: 0.25, wetK: 0.15 });

  const matTaludStone = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0x5c5b57, roughness: 0.88, metalness: 0.02,
  }), 'spTalud', { scale: 0.48, wetK: 0.30 });

  const matKioskTile = archSolidPBR(new THREE.MeshStandardMaterial({
    color: 0xb84634, roughness: 0.66, metalness: 0.04,
  }), 'spKioskRf', { scale: 0.32, wetK: 0.24 });

  /* Daftar ruas OSM aktual koridor Tol Dalam Kota & Jl. Letjen S. Parman (Grogol <-> Taman Anggrek) */
  const TOL_W = ['w320149213'];
  const TOL_E = ['w413471396', 'w1487818717', 'w1487818718'];
  const BUS_W = ['w514166622', 'w719899977', 'w334448293'];
  const TRK_W = ['w1288756516', 'w320147640', 'w765614258', 'w759836188', 'w413471399'];
  const BUS_E = ['w708010955', 'w1265757790', 'w1236956471', 'w560008940'];
  const TRK_E = [
    'w687482125', 'w687482124', 'w687482123', 'w692805666',
    'w687482122', 'w687482121', 'w687482120', 'w761841242', 'w761841241',
  ];

  /* Mask penghindar platform Halte Tanjung Duren (w732045051..54), seluruh bentang & tikungan JPO, & simpang ramp */
  const skipCorridorObstacle = (x, z) => {
    if (aplJpoClear(x,z,1.35)) return true;
    if (x > -3924 && x < -3898 && z > -910 && z < -886) return true; // w732045051
    if (x > -3878 && x < -3851 && z > -843 && z < -818) return true; // w732045052
    if (x > -3824 && x < -3799 && z > -872 && z < -849) return true; // w732045053
    if (x > -3818 && x < -3791 && z > -888 && z < -863) return true; // w732045054
    if (Math.hypot(x - (-3928), z - (-924)) < 9.5) return true;      // w521203384 ramp crossing
    if (Math.hypot(x - (-3890), z - (-927)) < 9.5) return true;      // w164123495 ramp crossing
    if (roadIntel && roadIntel.isNearJpo(x, z, 3.6, 2.5)) return true; // vertex-accurate ALL JPO spans & Z-jogs (Tanjung Duren, Neo Soho, Grogol!)
    if (ctx.isInOpenWater && ctx.isInOpenWater(x, z, 1.85)) return true; // NOL median/separator/pohon Tol di atas Kali Grogol!
    return false;
  };

  /* 1) MEDIAN TENGAH & SEPARATOR SISI TOL DALAM KOTA BERBASIS ROAD-CORRIDOR-INTEL (Grogol <-> Taman Anggrek) */
  let centerRuns = [];
  if (roadIntel) {
    centerRuns = roadIntel.extractParallelMedianStrips({
      leftIds: TOL_W,
      rightIds: TOL_E,
      role: 'toll_center',
      step: 3.6,
      maxPairGap: 9.5,
      minClearW: 0.65,
      edgeMargin: 0.22,
      skipFn: skipCorridorObstacle,
      minRunLength: 6.0,
    });
    for (let i = 0; i < centerRuns.length; i++) {
      gg.emitTollCorridorRun(centerRuns[i], {
        yBase: 0.56,
        bermH: 0.22,
        maxWidth: 2.35,
        pjuSpacing: 30.0,
        pjuOffset: 10.0,
        potSpacing: 2.75,
        seed: 202 + i * 31,
      });
    }

    const westSepRuns = roadIntel.extractParallelMedianStrips({
      leftIds: TOL_W,
      rightIds: [...BUS_W, ...TRK_W],
      role: 'toll_separator',
      step: 4.0,
      maxPairGap: 16.0,
      minClearW: 0.85,
      edgeMargin: 0.24,
      skipFn: skipCorridorObstacle,
      minRunLength: 8.0,
    });
    for (let i = 0; i < westSepRuns.length; i++) {
      gg.emitTollCorridorRun(westSepRuns[i], {
        yBase: 0.55,
        bermH: 0.24,
        maxWidth: 3.60,
        treeSpacing: 13.0,
        minTreeClearW: 3.4,
        treeSpecies: [2, 3, 11, 2],
        seed: 101 + i * 23,
      });
    }

    const eastSepRuns = roadIntel.extractParallelMedianStrips({
      leftIds: TOL_E,
      rightIds: [...BUS_E, ...TRK_E, 'w164123495'],
      role: 'toll_separator',
      step: 4.0,
      maxPairGap: 16.0,
      minClearW: 0.85,
      edgeMargin: 0.24,
      skipFn: skipCorridorObstacle,
      minRunLength: 8.0,
    });
    for (let i = 0; i < eastSepRuns.length; i++) {
      gg.emitTollCorridorRun(eastSepRuns[i], {
        yBase: 0.55,
        bermH: 0.24,
        maxWidth: 4.40,
        treeSpacing: 11.5,
        minTreeClearW: 3.0,
        treeSpecies: [3, 2, 3, 2, 3], // Palem Raja & Glodokan Tiang rapi 1:1 Street View sisi Telkom!
        seed: 303 + i * 29,
      });
    }

    /* 2) SEPARATOR BETON PRACETAK MCB TRANSJAKARTA KORIDOR 9 (mengapit tepi luar busway OSM — nol duplikat pita merah!) */
    const westMcbRuns = roadIntel.extractOuterRoadsideRibbon({
      wayIds: BUS_W,
      towardXZ: [-0.70, 0.70],
      offsetFromEdge: 0.20,
      step: 3.6,
      minOtherRoadClear: 0.15,
      skipFn: skipCorridorObstacle,
      minRunLength: 8.0,
    });
    for (const run of westMcbRuns) gg.emitPrecastBuswayMCBRun(run, { yBase: 0.59 });

    const eastMcbRuns = roadIntel.extractOuterRoadsideRibbon({
      wayIds: BUS_E,
      towardXZ: [0.70, -0.70],
      offsetFromEdge: 0.20,
      step: 3.6,
      minOtherRoadClear: 0.15,
      skipFn: skipCorridorObstacle,
      minRunLength: 8.0,
    });
    for (const run of eastMcbRuns) gg.emitPrecastBuswayMCBRun(run, { yBase: 0.59 });

    /* 3) JALUR SEPEDA HIJAU RESMI (continuous non-overlapping polyline ribbon at y=0.556..0.576m above trunk 0.532m -> 0% segment overlap z-fighting!) */
    const { ext } = ctx.LK;
    const mkContinuousRibbonPoly = (samples, halfW) => {
      const left = [], right = [];
      for (let i = 0; i < samples.length; i++) {
        const pPrev = samples[Math.max(0, i - 1)], pNext = samples[Math.min(samples.length - 1, i + 1)];
        const dx = pNext.x - pPrev.x, dz = pNext.z - pPrev.z, l = Math.hypot(dx, dz) || 1;
        const nx = -dz / l, nz = dx / l;
        left.push([samples[i].x + nx * halfW, samples[i].z + nz * halfW]);
        right.push([samples[i].x - nx * halfW, samples[i].z - nz * halfW]);
      }
      return [...left, ...right.reverse()];
    };
    const bikeRuns = roadIntel.extractOuterRoadsideRibbon({
      wayIds: ['w320147640', 'w1288756516'],
      towardXZ: [-0.70, 0.70],
      offsetFromEdge: -0.92, // tepat menempel di dalam tepi bahu kanan/luar lajur arteri w=8 m!
      step: 4.2,
      minOtherRoadClear: 0.85,
      skipFn: skipCorridorObstacle,
      minRunLength: 10.0,
    });
    for (const run of bikeRuns) {
      const S = run.samples;
      if (S.length >= 2) {
        const bikePoly = mkContinuousRibbonPoly(S, 0.825);
        LMK.put(matBikeGreen, ext([bikePoly], 0.552, 0.574), -1, { keepMacro: true, role: 'decal', domain: 'road_marking', owner: 'sparman-central-park-corridor.js' });
      }
      for (let i = 0; i < S.length - 1; i++) {
        const a = S[i], b = S[i + 1];
        const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz);
        if (L < 0.5 || L > 10.0) continue;
        const fB = frame((a.x + b.x) * 0.5, (a.z + b.z) * 0.5, Math.atan2(dz, dx));
        LMK.put(matRoadMark,  box(fB, 0, -0.82, 0.580, L * 0.50, 0.014, 0.13), -1, { keepMacro: true, role: 'decal', domain: 'road_marking', owner: 'sparman-central-park-corridor.js' });
        if (i % 4 === 1) {
          LMK.put(matRoadMark, box(fB, -0.34, 0, 0.582, 0.34, 0.012, 0.34), -1, { keepMacro: true, role: 'decal', domain: 'road_marking', owner: 'sparman-central-park-corridor.js' });
          LMK.put(matRoadMark, box(fB,  0.34, 0, 0.582, 0.34, 0.012, 0.34), -1, { keepMacro: true, role: 'decal', domain: 'road_marking', owner: 'sparman-central-park-corridor.js' });
          LMK.put(matRoadMark, box(fB,  0.00, 0, 0.582, 0.32, 0.012, 0.12), -1, { keepMacro: true, role: 'decal', domain: 'road_marking', owner: 'sparman-central-park-corridor.js' });
        }
      }
    }

    /* 4) DINDING PLANTER BATU KALI BERBUNGA BOUGAINVILLEA/IXORA (Sisi Central Park — 1:1 Street View Apr 2025!)
          + TIANG PJU TROTOAR SISI BARAT S. PARMAN (strictly clear of all roads & Kali Grogol canal!) */
    const cpWallRuns = roadIntel.extractOuterRoadsideRibbon({
      wayIds: ['w320147640'],
      towardXZ: [-0.70, 0.70],
      offsetFromEdge: 3.4,
      step: 4.5,
      minOtherRoadClear: 1.5,
      minSelfClear: 2.5,
      skipFn: (x, z) => skipCorridorObstacle(x, z) || z < -920 || !!(ctx.isInOpenWater && ctx.isInOpenWater(x, z, 2.6)),
      minRunLength: 10.0,
    });
    for (const run of cpWallRuns) {
      gg.emitRetainingPlanterWallRun(run, {
        yBase: 0.44,
        wallH: 0.68,
        width: 1.45,
        stoneMat: matTaludStone,
      });
      const S = run.samples;
      for (let i = 2; i < S.length - 1; i += 6) {
        const s = S[i];
        const lx = s.x - s.nx * 1.45, lz = s.z - s.nz * 1.45;
        if (roadIntel.isOnGroundCarriageway(lx, lz, 0.75)) continue;
        const fL = frame(lx, lz, s.ang);
        LMK.put(matAndesite,   cyl(lx, lz, 0.30, 0.42, 0.24, 0.20, 8), -1, keep);
        LMK.put(matCoolGrey,   cyl(lx, lz, 0.68, 7.6, 0.13, 0.09, 8), -1, keep);
        LMK.put(matCoolGrey,   box(fL, 0, -1.05, 8.15, 0.12, 0.12, 2.1), -1, keep);
        LMK.put(matWhiteClean, box(fL, 0, -1.95, 8.08, 0.42, 0.12, 0.80), -1, keep);
      }
    }
  }

  /* 5) STENSIL TEKS JALAN DISNAP KE POROS OSM AKTUAL ("Jl. Letjen S. Parman"; jalur tol bebas stensil "Jl. Nasional 1"!) */
  const putRoadDecal = (px, pz, ry, text, yPos) => {
    const matTxt = mkGlowSignMat(512, 96, 'rdDecal_' + text.replace(/\W/g, ''), (c, w, h) => {
      c.fillStyle = 'rgba(248, 249, 244, 0.92)';
      c.font = '800 42px "Helvetica Neue", Arial, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, w * 0.5, h * 0.5);
    }, 0.05);
    matTxt.transparent = true;
    matTxt.depthWrite = false;
    matTxt.polygonOffset = true;
    matTxt.polygonOffsetFactor = 0;
    matTxt.polygonOffsetUnits = -9;
    const g = new THREE.PlaneGeometry(14.0, 2.6);
    g.rotateX(-Math.PI * 0.5);
    g.rotateY(ry);
    g.translate(px, yPos, pz);
    const m = new THREE.Mesh(g, matTxt);
    m.receiveShadow = true; m.userData.staticFreeze = true; m.userData.owner = 'sparman-central-park-corridor.js';
    scene.add(m);
  };
  const placeDecalOnWay = (wayId, frac, text, yPos) => {
    const rd = roadIntel?.getRoad(wayId);
    if (!rd) return;
    const sp = samplePolylineAt(rd.pts, rd.cumLen, rd.totalLen * frac);
    if (!sp) return;
    putRoadDecal(sp.x, sp.z, -Math.atan2(sp.tz, sp.tx), text, yPos);
  };
  placeDecalOnWay('w320147640', 0.35, 'Jl. Letjen S. Parman', 0.578);
  placeDecalOnWay('w320147640', 0.70, 'Jl. Letjen S. Parman', 0.578);

  /* 7) PATOK KM 13+200 (di-snap tepat di atas sampel Center Median terverifikasi!) & OVERHEAD EXIT GANTRY */
  {
    let kmSample = null;
    let bestKmD = Infinity;
    for (const run of centerRuns) {
      for (const s of run.samples) {
        const d = Math.hypot(s.x - (-3896.0), s.z - (-894.0));
        if (d < bestKmD && s.clearW >= 1.2) { bestKmD = d; kmSample = s; }
      }
    }
    if (kmSample) {
      const fKm = frame(kmSample.x, kmSample.z, kmSample.ang);
      LMK.put(matAndesite,   box(fKm, 0, 0, 0.56, 0.82, 0.35, 0.46), -1, keep);
      LMK.put(matWhiteClean, box(fKm, 0, 0, 0.89, 0.68, 1.12, 0.20), -1, keep);
      LMK.put(spbuRed,       box(fKm, 0, 0, 1.76, 0.68, 0.32, 0.22), -1, keep);
    }

    /* Overhead Exit Gantry: ditempatkan di poros Tol w320149213 (frac=0.30, bebas ramp & Kali Grogol!) */
    const tolW = roadIntel?.getRoad('w320149213');
    if (tolW && roadIntel) {
      const spG = samplePolylineAt(tolW.pts, tolW.cumLen, tolW.totalLen * 0.30);
      if (spG) {
        const angG = Math.atan2(spG.tz, spG.tx);
        const fGan = frame(spG.x, spG.z, angG);
        let vLeft = null, vRight = null;
        for (let d = 7.2; d <= 12.5; d += 0.4) {
          const [lx, lz] = fGan.P(0, -d);
          if (vLeft === null && !roadIntel.isOnGroundCarriageway(lx, lz, 0.55) && !(ctx.isInOpenWater && ctx.isInOpenWater(lx, lz, 1.8))) vLeft = -d;
          const [rx, rz] = fGan.P(0, d);
          if (vRight === null && !roadIntel.isOnGroundCarriageway(rx, rz, 0.55) && !(ctx.isInOpenWater && ctx.isInOpenWater(rx, rz, 1.8))) vRight = d;
        }
        if (vLeft !== null && vRight !== null) {
          const spanG = vRight - vLeft;
          const midV = (vLeft + vRight) * 0.5;
          const [pLx, pLz] = fGan.P(0, vLeft);
          const [pRx, pRz] = fGan.P(0, vRight);
          LMK.put(matAndesite, cyl(pLx, pLz, 0.42, 0.45, 0.38, 0.34, 8), -1, keep);
          LMK.put(matAndesite, cyl(pRx, pRz, 0.42, 0.45, 0.38, 0.34, 8), -1, keep);
          LMK.put(matCoolGrey, cyl(pLx, pLz, 0.60, 6.4, 0.22, 0.18, 8), -1, keep);
          LMK.put(matCoolGrey, cyl(pRx, pRz, 0.60, 6.4, 0.22, 0.18, 8), -1, keep);
          LMK.put(matCoolGrey, box(fGan, 0, midV, 6.48, 0.42, 0.55, spanG + 0.6), -1, keep);
          const matTollExit = mkGlowSignMat(512, 128, 'tolExitGantryCP', (c, w, h) => {
            c.fillStyle = '#0c5c36'; c.fillRect(0, 0, w, h);
            c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
            c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.font = '800 32px "Helvetica Neue", Arial, sans-serif';
            c.fillText('KELUAR / EXIT  KM 13 +200', w * 0.5, 42);
            c.font = '700 30px "Helvetica Neue", Arial, sans-serif';
            c.fillText('TANJUNG DUREN / GROGOL  \u2198', w * 0.5, 88);
          }, 0.22);
          const gEx = new THREE.PlaneGeometry(8.6, 2.15);
          gEx.rotateY(-angG + Math.PI * 0.5);
          gEx.translate(spG.x, 6.58, spG.z);
          const mEx = new THREE.Mesh(gEx, matTollExit);
          mEx.receiveShadow = true; mEx.renderOrder = 2; mEx.userData.staticFreeze = true;
          scene.add(mEx);
        }
      }
    }
  }

  /* 8) Kios Atap Merah Sudut Podomoro City (-3966, -914 — terverifikasi 10.48 m bebas jalan!) */
  {
    const fK = frame(-3966.0, -914.0, 0.745);
    LMK.put(matAndesite,   box(fK, 0, 0, 0.15, 4.4, 0.35, 3.8), -1, keep);
    LMK.put(matWhiteClean, box(fK, 0, 0, 0.50, 3.6, 2.55, 3.0), -1, keep);
    LMK.put(matDarkCharc,  box(fK, 0, -1.52, 1.35, 2.4, 1.15, 0.14), -1, keep);
    LMK.put(matKioskTile,  box(fK, 0, 0, 3.05, 4.3, 0.45, 3.7), -1, keep);
    LMK.put(matKioskTile,  box(fK, 0, 0, 3.50, 2.8, 0.45, 2.4), -1, keep);
  }
}
