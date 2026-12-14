import * as THREE from 'three';
import { GBK_SOFTBALL_FIELDS } from './gbk-softball-field-plan.js';
import { emitGbkSoftballField } from './gbk-softball-fields.js';
import { DPR_SW_GROUNDS, inPoly, rectFrameOf } from './dpr-precinct-plan.js';
import { put3DText, put3DTextOnRing, put3DCorkScrewMark } from './text-3d.js';
import { PLINTH_EMBED_Y, tubeBetween } from '../arch/tectonic-kernel.js';

/* ============================================================================
   JAKARTA SELATAN ICONIC VENUES, SPORTS COMPLEXES, GOLF & CIVIC LANDSCAPES
   100% zero-overlap complementary module covering landmarks & open-air venues
   verified directly from Alex's 4 satellite maps (SCBD, Senayan, GBK, DPR/TVRI):
   1) Jakarta Convention Center (JCC Plenary Turquoise Dome + Hall B + Plaza)
   2) Senayan National Golf Club & Cork&Screw Country Club (Fairways, Bunkers, Lake, Pool)
   3) GrandLucky Superstore SCBD, SCBD Fairgrounds & Élysée Lifestyle Pavilions
   4) Direktorat Jenderal Pajak Pusat (KPDJP / Kemenkeu) & DJP Park
   5) Apartemen Plaza Senayan Trio, ARTOTEL Gelora Senayan, GBK Arena & PPK GBK
   6) GBK Baseball/Softball Diamonds, Olympic Blue Hockey Fields, FIFA Fields & TUKU GBK
   7) DPR/MPR SW Triple-X Parterre Garden, TVRI Production Studios & Lapangan Tembak
   ============================================================================ */
export function initJakselIconicVenues(ctx) {
  if (ctx._jakselIconicVenuesDone) return;
  ctx._jakselIconicVenuesDone = true;
  const { frame, hollowParapet, polyLimasan, safeInset } = ctx.LK;
  const {
    LMK, REC, WORLD_ANCHORS, archGlassPBR, archSolidPBR, box, cyl, edges, ext,
    inRing, lbGlow, matAndesite, matWhiteClean, mkArchSign, obbOf, orient, patch, pts2,
    putArchSign, rep, spbuBlu, spbuYel, stoneLM, w1Bronze, w1Champ, w1PO, w1Pool,
    w1SkyGlass, woodLM
  } = ctx;
  const TREES = ctx.state && ctx.state.TREEDATA ? ctx.state.TREEDATA : null;
  const pushTree = (x, z, sp) => { if (TREES) TREES.push(Math.round(x * 2), Math.round(z * 2), sp, 0); };

  if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
  const waSeats = WORLD_ANCHORS ? WORLD_ANCHORS.seats : null;

  /* ---- Material PBR Khusus Jakarta Selatan Venues (harmonized with JakSim lighting/wet/cel!) ---- */
  const matJccDome    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x267988, roughness: 0.36, metalness: 0.28 }), 'jccDomeTeal', { scale: 0.36, wetK: 0.24 });
  const matJccMetal   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbfc6cc, roughness: 0.34, metalness: 0.46 }), 'jccMetalRoof', { scale: 0.40, wetK: 0.20 });
  const matGolfRough  = patch(new THREE.MeshStandardMaterial({ color: 0x255c2b, roughness: 0.91, metalness: 0.01 }), 'golfRoughBase');
  const matGolfUnder  = patch(new THREE.MeshStandardMaterial({ color: 0x1b4621, roughness: 0.93, metalness: 0.01, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 1 }), 'golfUnderBase');
  const matGolfFair   = patch(new THREE.MeshStandardMaterial({ color: 0x3b8a3f, roughness: 0.86, metalness: 0.01 }), 'golfFairway');
  const matGolfFairB  = patch(new THREE.MeshStandardMaterial({ color: 0x479c47, roughness: 0.84, metalness: 0.01 }), 'golfFairwayB');
  const matGolfGreen  = patch(new THREE.MeshStandardMaterial({ color: 0x54b550, roughness: 0.80, metalness: 0.01 }), 'golfPutting');
  const matGolfSand   = patch(new THREE.MeshStandardMaterial({ color: 0xe8ddc2, roughness: 0.90, metalness: 0.01 }), 'golfBunker');
  const matGolfWater  = patch(new THREE.MeshStandardMaterial({ color: 0x0b5264, roughness: 0.16, metalness: 0.08 }), 'golfPond');
  const matCartPath   = patch(new THREE.MeshStandardMaterial({ color: 0xcbc6ba, roughness: 0.78, metalness: 0.02 }), 'golfCartPath');
  const matRangeTeal  = patch(new THREE.MeshStandardMaterial({ color: 0x2b7e86, roughness: 0.80, metalness: 0.04 }), 'golfRangeTeal');
  const matRangeNet   = patch(new THREE.MeshStandardMaterial({ color: 0x1c3d44, roughness: 0.65, metalness: 0.12, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }), 'golfRangeNet');
  const matGolfPerimNet = patch(new THREE.MeshStandardMaterial({ color: 0x172924, roughness: 0.72, metalness: 0.15, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }), 'golfPerimNet');
  const matBusGlass   = patch(new THREE.MeshStandardMaterial({ color: 0x2c4e64, roughness: 0.14, metalness: 0.22, transparent: true, opacity: 0.68, depthWrite: false, side: THREE.DoubleSide }), 'senBusGlass');
  const matCarObsid   = patch(new THREE.MeshStandardMaterial({ color: 0x191d24, roughness: 0.24, metalness: 0.58 }), 'senCarObs');
  const matCarPearl   = patch(new THREE.MeshStandardMaterial({ color: 0xe8eaec, roughness: 0.26, metalness: 0.42 }), 'senCarPrl');
  const matCarNavy    = patch(new THREE.MeshStandardMaterial({ color: 0x1a2d4c, roughness: 0.24, metalness: 0.56 }), 'senCarNvy');
  const matCarSilv    = patch(new THREE.MeshStandardMaterial({ color: 0xaeb6bf, roughness: 0.24, metalness: 0.56 }), 'senCarSlv');
  const matBinGrn     = patch(new THREE.MeshStandardMaterial({ color: 0x24783c, roughness: 0.48, metalness: 0.14 }), 'senBinGrn');
  const matBinYel     = patch(new THREE.MeshStandardMaterial({ color: 0xd99b22, roughness: 0.48, metalness: 0.14 }), 'senBinYel');
  const matClayCourt  = patch(new THREE.MeshStandardMaterial({ color: 0xb2513a, roughness: 0.82, metalness: 0.02 }), 'psClayCourt');
  const matFenceMesh  = patch(new THREE.MeshStandardMaterial({ color: 0x204032, roughness: 0.65, metalness: 0.22, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }), 'psCourtFence');
  const matTeakClub   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7b5230, roughness: 0.62, metalness: 0.04 }), 'corkTeak', { scale: 0.44, wetK: 0.22 });
  /* Verified Cork & Screw / The MAJ / Senayan Avenue zero-patch PBR materials (0 new patch() keys!) */
  const matRusticBrick = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x44352e, roughness: 0.84, metalness: 0.03 }), 'corkBrick', { scale: 0.48, wetK: 0.24 });
  const matCharcRoof   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x282c32, roughness: 0.54, metalness: 0.16 }), 'majCharcRoof', { scale: 0.42, wetK: 0.22 });
  const matBrassGold   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9a24c, roughness: 0.28, metalness: 0.72 }), 'corkBrass', { scale: 0.36, wetK: 0.14 });
  const matSukabumiPool = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x147a6c, roughness: 0.12, metalness: 0.16 }), 'corkSukabumi', { scale: 0.30, wetK: 0.08 });
  const matVelvetRed   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9e1c28, roughness: 0.76, metalness: 0.02 }), 'corkVelvet', { scale: 0.36, wetK: 0.16 });
  const matAmberSky    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9c5a2c, roughness: 0.14, metalness: 0.12, transparent: true, opacity: 0.46, depthWrite: false, side: THREE.DoubleSide }), 'corkAmberSky', { scale: 0.36, wetK: 0.10 });
  const matForestCol   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1f5236, roughness: 0.52, metalness: 0.12 }), 'rngForestGrn', { scale: 0.40, wetK: 0.18 });
  const matCreamCush   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf0e9da, roughness: 0.82, metalness: 0.01 }), 'corkCreamCush', { scale: 0.38, wetK: 0.18 });
  const matHerringPave = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9a8c82, roughness: 0.76, metalness: 0.03 }), 'senHerringPave', { scale: 0.44, wetK: 0.26 });
  const matBambooWall  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3e6b2e, roughness: 0.74, metalness: 0.02 }), 'corkBamboo', { scale: 0.42, wetK: 0.20 });
  const matLilyPad     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x286b32, roughness: 0.72, metalness: 0.02 }), 'golfLilyPad', { scale: 0.36, wetK: 0.14 });
  const matLotusPink   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd6748e, roughness: 0.66, metalness: 0.01 }), 'golfLotusPnk', { scale: 0.34, wetK: 0.12 });
  const matBaliRoof    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b2f28, roughness: 0.72, metalness: 0.08 }), 'baliShingle', { scale: 0.42, wetK: 0.24 });
  const matClubGlow    = patch(new THREE.MeshStandardMaterial({ color: 0x262420, roughness: 0.12, metalness: 0.22, emissive: 0xffc978, emissiveIntensity: 0.02 }), 'clubWarmG', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.25, 0.86, 0.44) * (0.015 + 1.35 * smoothstep(0.08, 0.65, uNight));`);
  });
  const matGlNavy     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x163462, roughness: 0.42, metalness: 0.18 }), 'glNavy', { scale: 0.40, wetK: 0.18 });
  const matDjpCobalt  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x174880, roughness: 0.06, metalness: 0.18, ...w1PO }), 'djpCobaltG', { floorH: 3.9, bayW: 2.2, envBoost: 1.92, nightLit: 1.18 });
  const matDjpStone   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6e1d7, roughness: 0.48, metalness: 0.05 }), 'djpStone', { scale: 0.36, wetK: 0.20 });
  const matArtTerra   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa4543a, roughness: 0.52, metalness: 0.06 }), 'artTerra', { scale: 0.40, wetK: 0.22 });
  const matArtCharc   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x262a31, roughness: 0.40, metalness: 0.24 }), 'artCharc', { scale: 0.42, wetK: 0.18 });
  const matClayField  = patch(new THREE.MeshStandardMaterial({ color: 0xb8764a, roughness: 0.88, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 0 }), 'gbkClay');
  const matHockeyBlue = patch(new THREE.MeshStandardMaterial({ color: 0x1b5fa8, roughness: 0.72, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 1 }), 'gbkHockeyBlu');
  const matPitchGrnA  = patch(new THREE.MeshStandardMaterial({ color: 0x2f7e38, roughness: 0.84, metalness: 0.01, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 1 }), 'gbkPitchA');
  const matPitchGrnB  = patch(new THREE.MeshStandardMaterial({ color: 0x3b8f42, roughness: 0.84, metalness: 0.01, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 0 }), 'gbkPitchB');
  const matFlagRed    = patch(new THREE.MeshStandardMaterial({ color: 0xd92b27, roughness: 0.46, metalness: 0.06 }), 'gbkFlagRed');
  const matParterreSt = patch(new THREE.MeshStandardMaterial({ color: 0xdcd6c8, roughness: 0.68, metalness: 0.04 }), 'dprPartSt');
  const matTvriSlate  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3d4854, roughness: 0.44, metalness: 0.22 }), 'tvriSlate', { scale: 0.40, wetK: 0.18 });
  const matFloodLed   = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, emissive: 0xfff4dc, emissiveIntensity: 0.08 }), 'gbkFloodLed', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.0, 0.94, 0.82) * (0.08 + 3.2 * smoothstep(0.04, 0.58, uNight));`);
  });

  const hj = ctx.hj || ((x, z) => { const q = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return q - Math.floor(q); });
  const findRec = id => REC.b.find(x => x.id === id) || REC.a.find(x => x.id === id);
  const scaleRing = (ring, k) => {
    let cx = 0, cz = 0; for (const p of ring) { cx += p[0]; cz += p[1]; }
    cx /= ring.length; cz /= ring.length;
    return ring.map(([x, z]) => [cx + (x - cx) * k, cz + (z - cz) * k]);
  };
  const makeSign = (key, title, sub, bg, fg, accent, wPx = 1024, hPx = 224) => {
    const m = mkArchSign(wPx, hPx, key, (c, w, h) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      if (accent) { c.fillStyle = accent; c.fillRect(0, h - 18, w, 18); }
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `800 ${sub ? 58 : 78}px "Helvetica Neue", Arial, sans-serif`;
      c.fillText(title, w * 0.5, sub ? h * 0.40 : h * 0.52);
      if (sub) {
        c.font = '700 30px "Helvetica Neue", Arial, sans-serif';
        c.globalAlpha = 0.90;
        c.fillText(sub, w * 0.5, h * 0.74);
        c.globalAlpha = 1;
      }
    }, 'vec3(1.0, 0.97, 0.90)', 1.55);
    m.side = THREE.FrontSide;
    return m;
  };
  const putSeatBench = (fr, du, dv, y0, len = 2.2, faceDir = 1) => {
    const [bx, bz] = fr.P(du, dv);
    LMK.put(matAndesite, box(fr, du, dv, y0, len, 0.42, 0.54), -1);
    LMK.put(woodLM,      box(fr, du, dv, y0 + 0.42, len + 0.08, 0.08, 0.58), -1);
    if (waSeats) waSeats.push({ x: bx, z: bz, dir: fr.a + (faceDir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5), y: y0 + 0.48 });
  };
  const putFloodMast = (x, z, h = 24, yaw = 0) => {
    const fM = frame(x, z, yaw);
    LMK.put(matAndesite, cyl(x, z, 0.0, 1.4, 0.65, 0.55, 8), -1);
    LMK.put(matJccMetal, cyl(x, z, 1.4, h - 1.4, 0.42, 0.22, 8), -1);
    LMK.put(matArtCharc, box(fM, 0, 0.35, h - 1.2, 4.8, 2.2, 0.55), -1);
    LMK.put(matFloodLed, box(fM, 0, 0.68, h - 1.0, 4.4, 1.75, 0.14), -1);
  };

  let venuesBuilt = 0;

  /* ==========================================================================
     1) JAKARTA CONVENTION CENTER — JCC (w153303496 Plenary Dome + w1371873078 Hall B)
        Soejoedi's iconic ribbed turquoise Plenary Hall dome + Exhibition Hall B + Grand Portico!
     ========================================================================== */
  {
    const rJcc = findRec('w153303496');
    const rHallB = findRec('w1371873078');
    /* Plenary Hall Turquoise Ribbed Dome (posisi ikonik timur laut JCC menghadap Semanggi/Gatot Subroto, persis citra satelit!) */
    const dx = -2166.0, dz = 3352.0;
    const fDom = frame(dx, dz, 0.18);
    LMK.put(matDjpStone,  cyl(dx, dz, 0.0, 9.6, 33.5, 32.5, 32), -1);
    LMK.put(w1SkyGlass,   cyl(dx, dz, 2.2, 5.4, 33.8, 33.6, 32), -1);
    LMK.put(matWhiteClean, cyl(dx, dz, 9.4, 1.4, 34.8, 34.4, 32), -1);
    /* Kubah utama toska-biru JCC + 24 rusuk meridian putih tegas + lentera puncak bercahaya malam! */
    const gDome = new THREE.SphereGeometry(31.5, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.46);
    gDome.scale(1.0, 0.54, 1.0);
    gDome.translate(dx, 10.2, dz);
    LMK.put(matJccDome, gDome, -1);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const frR = frame(dx + Math.cos(a) * 16.2, dz + Math.sin(a) * 16.2, a);
      const gRib = new THREE.BoxGeometry(26.5, 0.55, 0.42);
      gRib.rotateZ(-0.42); gRib.rotateY(frR.ry);
      const [rx, rz] = frR.P(0, 0);
      gRib.translate(rx, 18.2, rz);
      LMK.put(matWhiteClean, gRib, -1);
    }
    LMK.put(matWhiteClean, cyl(dx, dz, 26.2, 2.2, 6.2, 5.4, 18), -1);
    LMK.put(lbGlow,        cyl(dx, dz, 26.8, 1.0, 6.35, 6.35, 18), -1);
    LMK.put(matJccDome,    cyl(dx, dz, 28.4, 1.1, 5.8, 1.2, 18), -1);

    /* Hall B & Exhibition Hall A JCC (w1371873078 + sayap selatan w153303496): atap bergerigi metalik + portiko upacara putih! */
    if (rHallB && rHallB.r) {
      const rgB = orient([pts2(rHallB.r[0])])[0];
      const obB = obbOf(rgB);
      const fB = frame(obB.cx, obB.cz, obB.a);
      LMK.put(matDjpStone,  ext([scaleRing(rgB, 1.022)], 0.0, 16.8), -1);
      LMK.put(w1SkyGlass,   ext([scaleRing(rgB, 1.028)], 2.2, 8.8), -1);
      LMK.put(matWhiteClean, ext([scaleRing(rgB, 1.035)], 15.8, 17.6), -1);
      /* 7 rusuk atap ruang pameran Exhibition Hall B */
      for (let u = -obB.L * 0.42; u <= obB.L * 0.42; u += obB.L / 6.5) {
        LMK.put(matJccMetal, box(fB, u, 0, 17.6, 4.2, 1.65, obB.W * 0.92), -1);
      }
      /* Portiko drop-off utama JCC menghadap Jl. Gerbang Pemuda / Selatan + TRUE 3D `JAKARTA CONVENTION CENTER` */
      LMK.put(matWhiteClean, box(fB, obB.L * 0.5 + 4.5, 0, 6.4, 10.5, 0.85, 42.0), -1);
      for (const dv of [-17, -6, 6, 17]) LMK.put(matDjpStone, cyl(...fB.P(obB.L * 0.5 + 8.5, dv), 0.15, 6.3, 0.55, 0.50, 10), -1);
      const fJccSign = frame(...fB.P(obB.L * 0.5 + 9.65, 0), fB.a + Math.PI * 0.5);
      LMK.put(matArtCharc, box(fJccSign, 0, 0, 7.15, 26.0, 2.35, 0.48), -1);
      const [jcX, jcZ] = fJccSign.P(0, 0.30);
      put3DText(LMK, matWhiteClean, 'JAKARTA CONVENTION CENTER', jcX, 7.75, jcZ, fJccSign.v[0], fJccSign.v[1], 1.02, 0.22, -1, 0.12, 0.10);
    }
    if (rJcc) {
      /* Plaza air mancur & taman depan JCC */
      LMK.put(stoneLM,     cyl(dx - 38, dz + 52, 0.15, 0.22, 14.5, 14.5, 24), -1);
      LMK.put(matGolfWater, cyl(dx - 38, dz + 52, 0.32, 0.18, 10.5, 10.5, 24), -1);
      for (const a of [0, 1.2, 2.4, 3.6, 4.8]) {
        window.__EXTRA_SHRUBS.push([dx - 38 + Math.cos(a) * 16, 0.22, dz + 52 + Math.sin(a) * 16, a, 1.45, 0.95, 1.35, 0.20, 0.54, 0.22]);
      }
    }
    void fDom;
    venuesBuilt++;
  }

  /* ==========================================================================
     2) SENAYAN NATIONAL GOLF CLUB & CORK&SCREW COUNTRY CLUB (1:1 IMAGE #2 OVERHAUL!)
        - ALL 16 OSM golf fairways (North to South z=3671..4863!) with bright inner mown strips,
          sculpted putting greens + red flagsticks & 20+ creamy-white scalloped sand bunkers!
        - Iconic 182 m x 46 m Teal-Netted Driving Range south of Clubhouse (2-tier covered bays,
          yardage target rings, 18.5 m white steel stanchions & translucent netting!)
        - Authentic Telaga Senayan lakes & golf ponds (100% clear of Driving Range!)
        - Winding light-concrete golf cart paths (from real OSM polylines w403736638/639 + south loop!)
        - 400+ collision-free wind-swaying multi-species tropical trees framing every single fairway,
          Jl. Asia Afrika (z=3890..4940), GBK park triangle, Fairmont & Plaza Senayan!
     ========================================================================== */
  {
    /* Stage-1 Protected Tree Pusher (ctx.state.EXTRA_TREES, protMode = 2 -> 100% rendered via flushStage1Trees!) */
    ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
    const pushProtTree = (x, z, sp, sc = 1.0, rPad = 0.85) => {
      ctx.state.EXTRA_TREES.push([x, z, sp, sc, rPad, 2]);
    };
    const roadIntel = ctx.roadIntel || null;
    const roadClr = (x, z) => (roadIntel && typeof roadIntel.minGroundEdgeClearance === 'function'
      ? roadIntel.minGroundEdgeClearance(x, z) : 99);
    const rawGroundY = typeof ctx.getGroundY === 'function'
      ? ctx.getGroundY
      : (ctx.terrain && typeof ctx.terrain.getGroundY === 'function' ? ctx.terrain.getGroundY : () => 0);
    const dryGroundY = (x, z) => Math.max(0, rawGroundY(x, z));
    /* Terrain-hugging subdivided surface drape: eliminates muddy grey park-mound bleed across 1.3 km of
       Senayan Golf while strictly omitting triangles over carved hydro channels (Kali Grogol & OSM lakes)! */
    const drapePoly = (rings, yOff = 0.115, maxEdge = 13.0, skipTriFn = null) => {
      const sh = new THREE.Shape(rings[0].map(p => new THREE.Vector2(p[0], -p[1])));
      for (let hi = 1; hi < rings.length; hi++) {
        sh.holes.push(new THREE.Path(rings[hi].map(p => new THREE.Vector2(p[0], -p[1]))));
      }
      const g = new THREE.ShapeGeometry(sh);
      g.rotateX(-Math.PI / 2);
      g.deleteAttribute('uv');
      const pa0 = g.attributes.position.array;
      const verts = [];
      for (let i = 0; i < pa0.length; i += 3) verts.push([pa0[i], 0, pa0[i + 2]]);
      let tris = g.index ? Array.from(g.index.array) : Array.from({ length: verts.length }, (_, i) => i);
      g.dispose();
      const maxE2 = maxEdge * maxEdge;
      for (let pass = 0; pass < 6; pass++) {
        let worst = 0;
        for (let t = 0; t < tris.length; t += 3) {
          const a = verts[tris[t]], b = verts[tris[t + 1]], c = verts[tris[t + 2]];
          const d0 = (b[0] - a[0]) ** 2 + (b[2] - a[2]) ** 2;
          const d1 = (c[0] - b[0]) ** 2 + (c[2] - b[2]) ** 2;
          const d2 = (a[0] - c[0]) ** 2 + (a[2] - c[2]) ** 2;
          if (d0 > worst) worst = d0;
          if (d1 > worst) worst = d1;
          if (d2 > worst) worst = d2;
        }
        if (worst <= maxE2 || (tris.length / 3) * 4 > 26000) break;
        const mids = new Map();
        const mid = (ia, ib) => {
          const k = ia < ib ? `${ia}_${ib}` : `${ib}_${ia}`;
          let m = mids.get(k);
          if (m !== undefined) return m;
          const va = verts[ia], vb = verts[ib];
          m = verts.length;
          verts.push([(va[0] + vb[0]) * 0.5, 0, (va[2] + vb[2]) * 0.5]);
          mids.set(k, m);
          return m;
        };
        const next = [];
        for (let t = 0; t < tris.length; t += 3) {
          const i0 = tris[t], i1 = tris[t + 1], i2 = tris[t + 2];
          const m01 = mid(i0, i1), m12 = mid(i1, i2), m20 = mid(i2, i0);
          next.push(i0, m01, m20, m01, i1, m12, m20, m12, i2, m01, m12, m20);
        }
        tris = next;
      }
      /* One terrain sample per vertex: shared vertices were sampled up to seven times by the water skip. */
      const gy = new Float64Array(verts.length);
      for (let i = 0; i < verts.length; i++) gy[i] = rawGroundY(verts[i][0], verts[i][2]);
      if (skipTriFn) {
        const kept = [];
        for (let t = 0; t < tris.length; t += 3) {
          const a = verts[tris[t]], b = verts[tris[t + 1]], c = verts[tris[t + 2]];
          const cx = (a[0] + b[0] + c[0]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
          if (skipTriFn(cx, cz, a, b, c, gy[tris[t]], gy[tris[t + 1]], gy[tris[t + 2]])) continue;
          kept.push(tris[t], tris[t + 1], tris[t + 2]);
        }
        tris = kept;
      }
      const posArr = new Float32Array(verts.length * 3);
      for (let i = 0; i < verts.length; i++) {
        const vx = verts[i][0], vz = verts[i][2];
        const wy = gy[i];
        const yAdj = wy < -0.15 ? -0.22 : (wy < -0.02 ? yOff * Math.max(0, 1 + (wy + 0.02) / 0.13) : yOff);
        posArr[i * 3] = vx;
        posArr[i * 3 + 1] = wy + yAdj;
        posArr[i * 3 + 2] = vz;
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      out.setIndex(tris);
      out.computeVertexNormals();
      return out;
    };
    const drapeDisk = (cx, cz, rx, rz, ang, yOff = 0.175, segs = 20) => {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const ring = [];
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const lx = Math.cos(a) * rx, lz = Math.sin(a) * rz;
        ring.push([cx + lx * ca - lz * sa, cz + lx * sa + lz * ca]);
      }
      return drapePoly(orient([ring]), yOff, Math.max(6.0, Math.min(rx, rz) * 0.9));
    };
    /* Authentic 8-sector alternating Charcoal & Warm-Cream octagonal resort parasol (shared across Cork&Screw + ACTA!) */
    const putResortParasol = (ux, uz, yDeck, rCanopy = 1.48, poleH = 2.68, fidTarget = -1, darkMat = matArtCharc) => {
      LMK.put(matTeakClub,  cyl(ux, uz, yDeck, poleH, 0.045, 0.04, 6), fidTarget);
      LMK.put(matBrassGold, cyl(ux, uz, yDeck + poleH + 0.42, 0.14, 0.05, 0.02, 6), fidTarget);
      LMK.put(lbGlow,       new THREE.SphereGeometry(0.11, 6, 6).translate(ux, yDeck + poleH - 0.12, uz), fidTarget);
      const yApex = yDeck + poleH + 0.42;
      const yRim  = yDeck + poleH - 0.06;
      for (let s = 0; s < 8; s++) {
        const a0 = (s / 8) * Math.PI * 2;
        const a1 = ((s + 1) / 8) * Math.PI * 2;
        const x0 = ux + Math.cos(a0) * rCanopy, z0 = uz + Math.sin(a0) * rCanopy;
        const x1 = ux + Math.cos(a1) * rCanopy, z1 = uz + Math.sin(a1) * rCanopy;
        const gW = new THREE.BufferGeometry();
        const pos = new Float32Array([
          ux, yApex, uz,  x1, yRim, z1,  x0, yRim, z0,
          ux, yApex - 0.04, uz,  x0, yRim - 0.04, z0,  x1, yRim - 0.04, z1,
        ]);
        gW.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        gW.computeVertexNormals();
        LMK.put(s % 2 === 0 ? darkMat : matCreamCush, gW, fidTarget);
      }
    };
    const putResortXTable = (tx, tz, yaw, yBase, fidTarget = -1) => {
      const ft = frame(tx, tz, yaw);
      LMK.put(matTeakClub, box(ft, 0, 0, yBase + 0.72, 2.20, 0.08, 0.88), fidTarget);
      for (const sx of [-0.78, 0.78]) {
        const a0 = ft.P(sx, -0.46), a1 = ft.P(sx, 0.46);
        LMK.put(matTeakClub, tubeBetween([a0[0], yBase, a0[1]], [a1[0], yBase + 0.72, a1[1]], 0.055, 5), fidTarget);
        LMK.put(matTeakClub, tubeBetween([a1[0], yBase, a1[1]], [a0[0], yBase + 0.72, a0[1]], 0.055, 5), fidTarget);
      }
      for (const bv of [-0.74, 0.74]) {
        LMK.put(matTeakClub, box(ft, 0, bv, yBase + 0.36, 2.10, 0.07, 0.34), fidTarget);
        for (const bx of [-0.74, 0.74]) LMK.put(matTeakClub, box(ft, bx, bv, yBase, 0.10, 0.36, 0.30), fidTarget);
        for (let ci = -2; ci <= 2; ci++) {
          LMK.put(Math.abs(ci) % 2 === 0 ? matArtCharc : matCreamCush, box(ft, ci * 0.38, bv, yBase + 0.43, 0.35, 0.06, 0.30), fidTarget);
        }
      }
    };
    /* Exact OSM West curb curve of Jl. Asia Afrika (aligned 1:1 to w694471767/651895319/641472076/651906949/652541011!) */
    const asiaAfrikaWestX = (z) => {
      if (z >= 4792) return -3258.5;
      if (z >= 4549) return -3253.5;
      if (z >= 4408) return -3252.5 - ((4549 - z) / 141) * 2.0;
      if (z >= 4342) return -3254.5 - ((4408 - z) / 66) * 5.0;
      if (z >= 4252) return -3259.5 - ((4342 - z) / 90) * 3.0;
      if (z >= 4140) return -3262.5 - ((4252 - z) / 112) * 4.0;
      if (z >= 4028) return -3266.5 - ((4140 - z) / 112) * 3.5;
      if (z >= 3997) return -3270.0 + ((4028 - z) / 31) * 2.0;
      if (z >= 3876) return -3268.0 + ((3997 - z) / 121) * 1.5;
      return -3265.0 + Math.max(0, (3876 - z) / 220) * 2.0;
    };
    const asiaAfrikaEastX = (z) => {
      if (z >= 4770) return -3220.0;
      if (z >= 4548) return -3220.5;
      if (z >= 4421) return -3220.5 - ((4548 - z) / 127) * 1.5;
      if (z >= 4318) return -3222.0 - ((4421 - z) / 103) * 5.5;
      if (z >= 4169) return -3227.5 - ((4318 - z) / 149) * 4.5;
      if (z >= 3982) return -3232.0 + ((4169 - z) / 187) * 1.0;
      return -3229.0;
    };
    const bushPalette = [
      [0.14, 0.44, 0.16], [0.18, 0.50, 0.18], [0.22, 0.54, 0.19],
      [0.12, 0.39, 0.15], [0.24, 0.52, 0.17], [0.16, 0.47, 0.18],
    ];
    const putBush = (x, z, sx, sy, sz, idx = 0, y = 0.22, flower = false) => {
      const col = flower ? (idx % 2 === 0 ? [0.68, 0.16, 0.42] : [0.78, 0.24, 0.28]) : bushPalette[Math.abs(idx) % bushPalette.length];
      const gy = dryGroundY(x, z);
      window.__EXTRA_SHRUBS.push([x, gy + y, z, (x * 0.37 + z * 0.23 + idx * 0.9) % 6.28, sx, sy, sz, col[0], col[1], col[2]]);
    };
    const putParkCar = (x, z, yaw, matBody, y0 = 0.16) => {
      const fc = frame(x, z, yaw);
      LMK.put(matBody,     box(fc, 0, 0, y0 + 0.26, 4.45, 0.62, 1.84), -1);
      LMK.put(matBody,     box(fc, -0.22, 0, y0 + 0.84, 2.38, 0.54, 1.58), -1);
      LMK.put(w1SkyGlass,  box(fc, -0.22, 0, y0 + 0.86, 2.16, 0.42, 1.62), -1);
      LMK.put(matArtCharc, box(fc, 0, 0, y0 + 0.08, 4.10, 0.26, 1.72), -1);
    };
    const putGolfCart = (x, z, yaw, y0 = 0.22) => {
      const fg = frame(x, z, yaw);
      LMK.put(matWhiteClean, box(fg, 0, 0, y0 + 0.18, 2.35, 0.42, 1.18), -1);
      LMK.put(matArtCharc,   box(fg, -0.20, 0, y0 + 0.60, 0.95, 0.32, 1.04), -1);
      LMK.put(matWhiteClean, box(fg, -0.10, 0, y0 + 1.62, 1.85, 0.09, 1.14), -1);
      for (const [du, dv] of [[-0.85, -0.50], [-0.85, 0.50], [0.55, -0.50], [0.55, 0.50]]) {
        LMK.put(matArtCharc, cyl(...fg.P(du, dv), y0 + 0.56, 1.08, 0.03, 0.03, 5), -1);
      }
      LMK.put(matFlagRed,    cyl(...fg.P(-0.98, -0.22), y0 + 0.55, 0.72, 0.14, 0.12, 6), -1);
      LMK.put(matCarNavy,    cyl(...fg.P(-0.98,  0.22), y0 + 0.55, 0.72, 0.14, 0.12, 6), -1);
    };
    const putBusShelter = (x, z, yaw, signKey, label) => {
      const fb = frame(x, z, yaw);
      /* Granite platform + yellow tactile edge strip + charcoal frame + cantilevered glass canopy + glowing ad lightbox */
      LMK.put(matAndesite,   box(fb, 0, 0, 0.12, 10.6, 0.24, 3.4), -1);
      LMK.put(matBinYel,     box(fb, 0, 1.48, 0.35, 10.2, 0.04, 0.28), -1);
      LMK.put(matArtCharc,   box(fb, 0, -1.15, 0.36, 9.2, 0.18, 0.18), -1);
      LMK.put(matBusGlass,   box(fb, -1.0, -1.15, 0.52, 6.4, 2.35, 0.09), -1);
      for (const du of [-4.4, -1.4, 1.6, 4.4]) {
        LMK.put(matArtCharc, box(fb, du, -1.15, 0.36, 0.16, 2.92, 0.16), -1);
        LMK.put(matArtCharc, box(fb, du,  0.15, 3.12, 0.14, 0.14, 2.85), -1);
      }
      LMK.put(matArtCharc,   box(fb, 0, 0.10, 3.22, 10.2, 0.16, 3.05), -1);
      LMK.put(matBusGlass,   box(fb, 0, 0.10, 3.36, 9.8, 0.07, 2.75), -1);
      LMK.put(lbGlow,        box(fb, 0, 0.10, 3.10, 8.6, 0.08, 0.26), -1);
      /* Illuminated route/ad citylight totem on end panel */
      LMK.put(matArtCharc,   box(fb, 3.4, -0.35, 0.36, 0.24, 2.65, 1.55), -1);
      LMK.put(lbGlow,        box(fb, 3.4, -0.35, 0.65, 0.28, 2.05, 1.25), -1);
      /* Stainless waiting bench + dual waste sorting bin */
      putSeatBench(fb, -1.2, -0.55, 0.36, 4.4, 1);
      LMK.put(matBinGrn,     box(fb, -4.8, -0.55, 0.36, 0.42, 0.86, 0.42), -1);
      LMK.put(matBinYel,     box(fb, -4.8,  0.02, 0.36, 0.42, 0.86, 0.42), -1);
      const matBusSgn = makeSign(signKey, 'BUS STOP · TRANSJAKARTA', label, '#0f365c', '#ffffff', '#f0a818', 1024, 180);
      putArchSign(matBusSgn, 6.2, 0.72, fb, -0.4, 1.54, 3.38, 0);
    };
    const putWayfindingTotem = (x, z, yaw = 0) => {
      const ft = frame(x, z, yaw);
      LMK.put(matAndesite, box(ft, 0, 0, 0.14, 1.05, 0.24, 0.52), -1);
      LMK.put(matArtCharc, box(ft, 0, 0, 0.38, 0.84, 2.65, 0.26), -1);
      LMK.put(lbGlow,      box(ft, 0, 0, 0.95, 0.68, 1.65, 0.30), -1);
      LMK.put(w1Bronze,    box(ft, 0, 0, 2.98, 0.88, 0.10, 0.30), -1);
    };
    const putSortBins = (x, z, yaw = 0, y0 = 0.20) => {
      const fbn = frame(x, z, yaw);
      LMK.put(matArtCharc, box(fbn, 0, 0, y0, 1.08, 0.08, 0.52), -1);
      LMK.put(matBinGrn,   box(fbn, -0.26, 0, y0 + 0.08, 0.44, 0.84, 0.42), -1);
      LMK.put(matBinYel,   box(fbn,  0.26, 0, y0 + 0.08, 0.44, 0.84, 0.42), -1);
      LMK.put(matArtCharc, box(fbn, 0, 0, y0 + 0.92, 1.02, 0.08, 0.46), -1);
    };

    const golfIds = [
      'w403736651', 'w403736652', 'w403736653', 'w504950093',
      'w475898693', 'w475898694', 'w475898695', 'w475898696',
      'w475898698', 'w475898701', 'w475898705', 'w475898708',
      'w475898712', 'w475898715', 'w475898719', 'w475898722',
    ];

    /* ========================================================================
       2.0) CONTINUOUS LUSH MULTI-TONE TERRAIN-DRAPED GOLF COURSE, ACTA PARK & FAIRMONT BASE!
            Drapes cleanly over undulating diorama park relief (`drapePoly`) while strictly skipping
            carved hydro triangles (Kali Grogol & OSM lakes w403736630/631/634/635) -> ZERO water chords!
       ======================================================================== */
    const pointInPoly = (px, pz, poly) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
        if (((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi)) inside = !inside;
      }
      return inside;
    };
    const distToSegSq = (px, pz, ax, az, bx, bz) => {
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
      const qx = ax + t * dx - px, qz = az + t * dz - pz;
      return qx * qx + qz * qz;
    };
    const distToPolyline = (px, pz, pts) => {
      let best = 1e12;
      for (let i = 0; i < pts.length - 1; i++) {
        const d2 = distToSegSq(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
        if (d2 < best) best = d2;
      }
      return Math.sqrt(best);
    };
    const grogolPts = [
      [-3512.5, 4912], [-3499, 4884.5], [-3491.5, 4862], [-3478.5, 4838], [-3460.5, 4802.5],
      [-3444.5, 4711], [-3444, 4655], [-3448.5, 4627.5], [-3452.5, 4574.5], [-3461, 4529],
      [-3468, 4477], [-3480, 4426], [-3477.5, 4391], [-3401.5, 3968.5], [-3393, 3933.5],
      [-3387, 3893], [-3379.5, 3844.5], [-3367.5, 3800],
    ];
    const waterPolys = [];
    for (const wid of ['w403736634', 'w403736631', 'w403736630', 'w403736635']) {
      const rw = findRec(wid);
      if (rw && rw.r) waterPolys.push(orient([pts2(rw.r[0])])[0]);
    }
    const skipWaterTri = (cx, cz, a, b, c, ya, yb, yc) => {
      if (rawGroundY(cx, cz) < -0.05) return true;
      if (distToPolyline(cx, cz, grogolPts) < 6.8) return true;
      for (const wp of waterPolys) {
        if (pointInPoly(cx, cz, wp)) return true;
      }
      if (ya < -0.25 && yb < -0.25) return true;
      if (yb < -0.25 && yc < -0.25) return true;
      if (yc < -0.25 && ya < -0.25) return true;
      return false;
    };
    {
      /* Split the 1 km golf base into 3 crisp latitude tiles so every tile subdivides to <= 12 m triangles
         with ZERO coarse chord triangles stretching across Kali Grogol or carved lakes! */
      const golfBaseTiles = [
        // North half (z = 3888..4265)
        [[-3544, 3889], [-3267, 3888], [-3269, 3997], [-3271, 4028], [-3267, 4140], [-3263, 4265], [-3608, 4265], [-3586, 4145], [-3560, 3973]],
        // Central belt (z = 4262..4555)
        [[-3608, 4262], [-3263, 4262], [-3260, 4342], [-3255, 4408], [-3253, 4555], [-3590, 4555], [-3586, 4473], [-3587, 4400], [-3612, 4365]],
        // South golf & Driving Range surround (z = 4552..4894)
        [[-3590, 4552], [-3253, 4552], [-3253, 4703], [-3326, 4703], [-3326, 4743], [-3454, 4743], [-3466, 4862], [-3515, 4894], [-3608, 4892], [-3610, 4840], [-3605, 4750], [-3596, 4645]],
      ];
      for (const tile of golfBaseTiles) {
        LMK.put(matGolfRough, drapePoly([orient([tile])[0]], 0.115, 13.0, skipWaterTri), -1);
      }

      /* Deeper shaded emerald forest-floor strips beneath central inter-fairway wooded spines (skipping carved water!) */
      for (const spine of [
        [[-3475, 3920], [-3440, 3920], [-3468, 4330], [-3505, 4330]],
        [[-3372, 3930], [-3338, 3930], [-3360, 4465], [-3396, 4465]],
        [[-3292, 3915], [-3266, 3915], [-3258, 4510], [-3288, 4510]],
        [[-3568, 4410], [-3530, 4410], [-3555, 4865], [-3590, 4865]],
      ]) {
        LMK.put(matGolfUnder, drapePoly([orient([spine])[0]], 0.128, 13.0, skipWaterTri), -1);
      }

      /* North ACTA Brasserie & Patal Senayan Creekside Parkland Base (strictly skipping w403736631 & w403736630 water!) */
      const actaParkEastRing = orient([[
        [-3362, 3622], [-3264, 3622], [-3264, 3850], [-3274, 3860], [-3360, 3864], [-3360, 3802], [-3364, 3748],
      ]])[0];
      LMK.put(matGolfRough, drapePoly([actaParkEastRing], 0.125, 11.0, skipWaterTri), -1);
      const actaParkWestRing = orient([[
        [-3466, 3626], [-3396, 3626], [-3392, 3740], [-3402, 3800], [-3452, 3700],
      ]])[0];
      LMK.put(matGolfRough, drapePoly([actaParkWestRing], 0.125, 11.0, skipWaterTri), -1);

      /* GBK Madya East Parkland Base (East of Jl. Asia Afrika z = 3645..3952) */
      const gbkMadyaParkRing = orient([[
        [-3224, 3645], [-3142, 3645], [-3142, 3952], [-3226, 3952],
      ]])[0];
      LMK.put(matGolfRough, drapePoly([gbkMadyaParkRing], 0.125, 16.0), -1);
      for (let gx = -3216, gi = 0; gx <= -3152; gx += 16, gi++) {
        for (let gz = 3662; gz <= 3938; gz += 18) {
          /* Strictly skip GBK Madya running track + west grandstand roof footprint (x > -3194, z = 3685..3935 -> ZERO roof trees!) */
          if (gx > -3194 && gz > 3685 && gz < 3935) continue;
          const jx = ((gx * 7 + gz * 11) % 7) - 3;
          const jz = ((gx * 13 + gz * 5) % 7) - 3;
          pushProtTree(gx + jx, gz + jz, [0, 6, 11, 1, 3][(gi + Math.round(gz)) % 5], 1.12, 0.75);
          putBush(gx + jx + 2.5, gz + jz - 2.0, 2.8, 1.85, 2.7, gi + Math.round(gz), 0.22);
        }
      }
      /* Massive roadside bush wall along East side of Jl. Asia Afrika framing GBK Madya (z = 3650..3945) */
      for (let gz = 3652, k = 0; gz <= 3946; gz += 5.5, k++) {
        if (Math.abs(gz - 3862) < 16) continue; // intersection opposite Jl. Patal Senayan
        putBush(-3223.5, gz, 3.0 + (k % 3) * 0.6, 1.95 + (k % 2) * 0.6, 3.3 + (k % 3) * 0.5, k, 0.22, k % 11 === 0);
        if (k % 3 === 0) pushProtTree(-3222.0, gz, k % 2 === 0 ? 6 : 11, 1.14, 0.75);
      }

      /* Fairmont / GBK Madya Triangle Parkland Base (East of Jl. Asia Afrika z = 3948..4132) */
      const fairmontTriRing = orient([[
        [-3228, 3955], [-3150, 3955], [-3150, 4092], [-3175, 4128], [-3224, 4128],
      ]])[0];
      LMK.put(matGolfRough, drapePoly([fairmontTriRing], 0.125, 16.0), -1);
    }
    const fairwayPolys = [];

    const isInsideDrvRange = (x, z) => x > -3434 && x < -3358 && z > 4544 && z < 4752;
    const isInsideClubOrCork = (x, z) =>
      (x > -3406 && x < -3254 && z > 4484 && z < 4572) ||
      (x > -3322 && x < -3254 && z > 4612 && z < 4702);
    /* Register bespoke Cork & Screw, MAJ, Driving Range, ACTA, Bridges & Gate precincts so Stage-0 OSM trees & generic props stay clear */
    ctx.CUSTOM_STERILE_RECTS ||= [];
    ctx.CUSTOM_NO_TREE_RECTS ||= [];
    for (const rect of [
      [-3318, -3254, 4612, 4700],
      [-3406, -3254, 4484, 4572],
      [-3432, -3358, 4544, 4752],
      [-3368, -3344, 4674, 4718],
      [-3356, -3310, 3656, 3696],
      [-3526, -3424, 4290, 4458],
    ]) {
      ctx.CUSTOM_STERILE_RECTS.push({ minX: rect[0], maxX: rect[1], minZ: rect[2], maxZ: rect[3] });
      ctx.CUSTOM_NO_TREE_RECTS.push(rect);
    }

    for (const gid of golfIds) {
      const gr = findRec(gid);
      if (!gr || !gr.r) continue;
      const rg = orient([pts2(gr.r[0])])[0];
      fairwayPolys.push(rg);
      LMK.put(matGolfFair, drapePoly([rg], 0.145, 13.0, skipWaterTri), -1);
      /* Jalur rumput dalam sedikit lebih cerah (two-tone fairway striping) aman untuk poligon cekung */
      const innerR = safeInset(rg, 4.2);
      if (innerR && innerR.length >= 4 && gid !== 'w475898696') {
        LMK.put(matGolfFairB, drapePoly([innerR], 0.160, 13.0, skipWaterTri), -1);
      }
      /* Putting green, bunker pasir putih, & bendera merah otomatis di 1-2 titik dalam fairway (draped to terrain!) */
      if (gid === 'w475898696') continue;
      const obG = obbOf(rg);
      const fG = frame(obG.cx, obG.cz, obG.a);
      const candU = obG.L > 180 ? [-obG.L * 0.26, obG.L * 0.26] : [0];
      for (const du of candU) {
        const [gx, gz] = fG.P(du, 0);
        if (!pointInPoly(gx, gz, rg) || isInsideDrvRange(gx, gz) || isInsideClubOrCork(gx, gz)) continue;
        if (distToPolyline(gx, gz, grogolPts) < 12.0) continue;
        const rx = Math.min(13.0, Math.max(7.5, obG.W * 0.24));
        const rz = Math.min(10.0, Math.max(6.5, obG.W * 0.20));
        LMK.put(matGolfGreen, drapeDisk(gx, gz, rx, rz, fG.a, 0.178, 20), -1);
        const yPin = dryGroundY(gx, gz) + 0.18;
        LMK.put(matWhiteClean, cyl(gx, gz, yPin, 3.5, 0.05, 0.04, 6), -1);
        LMK.put(matFlagRed,    box(frame(gx + 0.45, gz, 0.2), 0, 0, yPin + 2.94, 0.98, 0.54, 0.05), -1);
        /* 1-2 Bunker pasir krem-putih mengapit putting green & fairway dogleg */
        for (const [bu, bv, sc] of [[rx * 0.95, rz * 0.45, 1.0], [-rx * 0.85, -rz * 0.55, 0.78]]) {
          const [bx, bz] = fG.P(du + bu, bv);
          if (!pointInPoly(bx, bz, rg) || distToPolyline(bx, bz, grogolPts) < 9.5) continue;
          LMK.put(matGolfSand, drapeDisk(bx, bz, rx * 0.48 * sc, rz * 0.34 * sc, fG.a + 0.45, 0.186, 16), -1);
        }
      }
      /* Elevated Tee Box with championship blue/white/red tee markers & wooden yardage post at one end of long fairways */
      if (obG.L > 140) {
        const [txB, tzB] = fG.P(-obG.L * 0.42, 0);
        if (pointInPoly(txB, tzB, rg) && !isInsideDrvRange(txB, tzB) && !isInsideClubOrCork(txB, tzB) && distToPolyline(txB, tzB, grogolPts) >= 12.0) {
          const yTb = dryGroundY(txB, tzB) + 0.15;
          const fTb = frame(txB, tzB, fG.a);
          LMK.put(matGolfGreen,  box(fTb, 0, 0, yTb, 7.2, 0.20, 4.4), -1);
          LMK.put(matWhiteClean, cyl(...fTb.P(-1.8, -1.2), yTb + 0.20, 0.22, 0.12, 0.12, 8), -1);
          LMK.put(matWhiteClean, cyl(...fTb.P(-1.8,  1.2), yTb + 0.20, 0.22, 0.12, 0.12, 8), -1);
          LMK.put(matFlagRed,    cyl(...fTb.P( 1.8, -1.2), yTb + 0.20, 0.22, 0.12, 0.12, 8), -1);
          LMK.put(matFlagRed,    cyl(...fTb.P( 1.8,  1.2), yTb + 0.20, 0.22, 0.12, 0.12, 8), -1);
          LMK.put(matTeakClub,   cyl(...fTb.P(-3.8,  2.2), yTb, 1.05, 0.08, 0.08, 6), -1);
        }
      }
    }

    /* Verified tan/white sand bunkers along doglegs + 5 verified bunkers guarding North Pond #1 green (z21 Satellite step_186_shot_1!) */
    const extraBunkers = [
      [-3538, 4050, 7.2, 4.2, 0.3], [-3480, 4085, 6.8, 3.8, -0.2], [-3402, 4020, 7.0, 4.0, 0.1],
      [-3355, 4190, 6.5, 3.8, 0.4], [-3322, 4305, 6.8, 3.6, -0.1], [-3278, 4395, 6.2, 3.5, 0.2],
      [-3535, 4560, 7.5, 4.2, -0.3], [-3510, 4715, 7.2, 4.0, 0.25], [-3475, 4790, 6.6, 3.8, -0.2],
      /* 5 Verified Bunkers + Putting Green East of North Pond #1 (`w403736630`, step_186_shot_1!) */
      [-3334, 3632, 5.2, 3.0, 0.35], [-3326, 3642, 4.8, 2.8, -0.25],
      [-3314, 3634, 4.6, 2.6, 0.15], [-3318, 3649, 4.4, 2.5, 0.40],
      [-3304, 3645, 3.2, 2.4, 0.0],
    ];
    for (const [bx, bz, rx, rz, ang] of extraBunkers) {
      LMK.put(matGolfSand, drapeDisk(bx, bz, rx, rz, ang, 0.186, 16), -1);
    }
    /* North Pond #1 Putting Green guarded by those 5 bunkers (`-3318, 3639`) */
    LMK.put(matGolfGreen, drapeDisk(-3318.0, 3639.0, 9.5, 7.2, 0.15, 0.178, 20), -1);
    {
      const yNp = dryGroundY(-3318.0, 3639.0) + 0.18;
      LMK.put(matWhiteClean, cyl(-3318.0, 3639.0, yNp, 3.4, 0.05, 0.04, 6), -1);
      LMK.put(matFlagRed,    box(frame(-3317.55, 3639.0, 0.2), 0, 0, yNp + 2.85, 0.94, 0.52, 0.05), -1);
    }

    /* DANAU & KOLAM ALAMI SENAYAN GOLF / TELAGA SENAYAN (draped cleanly to terrain + verified circular mid-course pond `-3367, 4310`!) */
    const pondSpots = [
      [-3514, 3972, 18, 34,  0.22], /* Kolam Utara-Barat */
      [-3448, 4135, 14, 44,  0.06], /* Danau Tengah memanjang utara ATM LINK */
      [-3367, 4310,  9.5, 10.5, 0.0], /* Verified Small Circular Mid-Course Pond (`final_step_191.png` top-right!) */
      [-3524, 4375, 24, 42, -0.20], /* Pemancingan Telaga Senayan utama */
      [-3504, 4298, 14, 20,  0.12], /* Teluk utara Telaga Senayan */
      [-3542, 4688, 18, 36, -0.30], /* Kolam Fairway Barat-Daya dekat Simprug Golf 1 */
      [-3516, 4830, 13, 22, -0.22], /* Kolam Selatan dekat Simprug */
      [-3340, 4650, 14, 26,  0.06], /* Kolam Teratai Resor Country Club persis barat Cork&Screw & utara Midaz */
    ];
    for (const [px, pz, rx, rz, ang] of pondSpots) {
      /* Natural stone/earth bank rim + deeper reflective tropical golf lake draped cleanly to terrain + riparian shrubs */
      LMK.put(matGolfUnder, drapeDisk(px, pz, rx + 1.5, rz + 1.5, ang, 0.145, 24), -1);
      LMK.put(matGolfWater, drapeDisk(px, pz, rx, rz, ang, 0.165, 24), -1);
      const nSh = 16;
      for (let k = 0; k < nSh; k++) {
        const a = (k / nSh) * Math.PI * 2 + ang * 0.5;
        const sx = px + Math.cos(a) * (rx + 1.8), sz = pz + Math.sin(a) * (rz + 1.8);
        if (sx > -3322 || isInsideDrvRange(sx, sz)) continue;
        putBush(sx, sz, 1.85 + (k % 3) * 0.45, 1.15 + (k % 2) * 0.45, 1.75 + (k % 3) * 0.35, k, 0.20, k % 7 === 0);
      }
    }
    /* Water-lily & lotus pad clusters + natural basalt bank boulders on Cork & Screw / Midaz lakeside pond (-3340, 4650) */
    {
      const yLk = dryGroundY(-3340.0, 4650.0);
      for (let li = 0; li < 26; li++) {
        const la = li * 2.39996;
        const lr = 0.22 + (hj(li * 3.1, 4650) * 0.64);
        const lx = -3340.0 + Math.cos(la) * 12.2 * lr;
        const lz =  4650.0 + Math.sin(la) * 23.0 * lr;
        const padR = 0.46 + (li % 4) * 0.14;
        const yPad = dryGroundY(lx, lz) + 0.185;
        LMK.put(matLilyPad, cyl(lx, lz, yPad, 0.04, padR, padR, 9), -1);
        if (li % 3 === 0) LMK.put(matLilyPad, cyl(lx + padR * 0.95, lz - padR * 0.55, yPad - 0.002, 0.04, padR * 0.72, padR * 0.72, 8), -1);
        if (li % 5 === 1) LMK.put(matLotusPink, cyl(lx + 0.08, lz + 0.06, yPad + 0.04, 0.14, 0.18, 0.06, 7), -1);
      }
      for (let bi = 0; bi < 12; bi++) {
        const ba = (bi / 12) * Math.PI * 2 + 0.18;
        const bx = -3340.0 + Math.cos(ba) * 14.4, bz = 4650.0 + Math.sin(ba) * 26.2;
        if (bx > -3323) continue;
        LMK.put(matAndesite, new THREE.DodecahedronGeometry(0.55 + (bi % 3) * 0.22, 0).scale(1.35, 0.62, 1.05).translate(bx, dryGroundY(bx, bz) + 0.28, bz), -1);
      }
      void yLk;
    }
    /* OSM North Lakes (w403736631 & w403736630): preserve ground.js carved reflective animated water in diorama/dem mode!
       Add ONLY shoreline basalt riprap boulders & riparian greenery strictly OUTSIDE the water ring (zero in-water deck!). */
    for (const nWid of ['w403736631', 'w403736630']) {
      const rw = findRec(nWid);
      if (rw && rw.r) {
        const rgW = orient([pts2(rw.r[0])])[0];
        if (!ctx.terrain || ctx.terrain.mode === 'flat') {
          LMK.put(matGolfUnder, ext([scaleRing(rgW, 1.06)], 0.130, 0.168), -1);
          LMK.put(matGolfWater, ext([rgW], 0.155, 0.184), -1);
        }
        const shoreRing = scaleRing(rgW, 1.09);
        for (let k = 0; k < shoreRing.length; k += Math.max(1, Math.floor(shoreRing.length / 14))) {
          const [bx, bz] = shoreRing[k];
          if (pointInPoly(bx, bz, rgW) || roadClr(bx, bz) < 1.2) continue;
          putBush(bx, bz, 2.0, 1.25, 1.9, k, 0.22);
          if (k % 2 === 0) {
            LMK.put(matAndesite, new THREE.DodecahedronGeometry(0.48 + (k % 3) * 0.16, 0).scale(1.3, 0.58, 1.0).translate(bx, dryGroundY(bx, bz) + 0.24, bz), -1);
          }
        }
      }
    }

    /* ========================================================================
       2.5) SENAYAN GOLF DRIVING RANGE IKONIK (182 m x 46 m, BERJARING HIJAU-TOSKA!)
            Elevated cleanly onto a level engineered terrace above max terrain relief (`drBaseY`)
            so ZERO grey terrain triangles ever slice through the teal turf!
       ======================================================================== */
    {
      const drX = -3398.0, drZ = 4651.0, drAng = 0.075;
      const drW = 44.0, drL = 178.0;
      const fDr = frame(drX, drZ, drAng);
      let drMaxGY = 0;
      for (let su = -drW * 0.55; su <= drW * 0.55; su += 4) {
        for (let sv = -drL * 0.58; sv <= drL * 0.55; sv += 6) {
          const [sx, sz] = fDr.P(su, sv);
          const gy = dryGroundY(sx, sz);
          if (gy > drMaxGY) drMaxGY = gy;
        }
      }
      const drY = Math.max(0.52, drMaxGY + 0.28);
      const drOff = drY - 0.36;
      /* Engineered concrete retaining terrace & teal synthetic Driving Range turf (ZERO terrain bleed!) */
      LMK.put(matAndesite,  box(fDr, 0, 0, PLINTH_EMBED_Y, drW + 3.6, drY - PLINTH_EMBED_Y + 0.04, drL + 3.6), -1);
      LMK.put(matCartPath,  box(fDr, 0, 0, drY - 0.04, drW + 3.2, 0.09, drL + 3.2), -1);
      LMK.put(matRangeTeal, box(fDr, 0, 0, drY, drW, 0.10, drL), -1);
      /* 3 Ring target jarak (50 m, 100 m, 150 m) + garis yardage putih */
      for (const dz of [-48, 0, 48]) {
        const [tx, tz] = fDr.P(0, dz);
        LMK.put(matGolfGreen,  cyl(tx, tz, drY + 0.09, 0.06, 8.2, 8.2, 20), -1);
        LMK.put(matWhiteClean, new THREE.TorusGeometry(8.3, 0.22, 6, 20).rotateX(Math.PI * 0.5).translate(tx, drY + 0.14, tz), -1);
        LMK.put(matWhiteClean, cyl(tx, tz, drY + 0.14, 3.2, 0.05, 0.04, 6), -1);
        LMK.put(matFlagRed,    box(frame(tx + 0.45, tz, drAng), 0, 0, drY + 2.82, 0.92, 0.52, 0.05), -1);
        LMK.put(matWhiteClean, box(fDr, 0, dz - 24, drY + 0.10, drW - 2.0, 0.03, 0.24), -1);
      }
      /* Paviliun Tee-Bay 2 Lantai: kolom baja hijau-hutan + VIP bay kisi kayu gelap + atap limasan terakota! */
      const pvV = -drL * 0.5 - 3.8;
      LMK.put(matAndesite,  box(fDr, 0, pvV, PLINTH_EMBED_Y, drW + 2.4, 0.78 + drOff, 12.2), -1);
      LMK.put(matDjpStone,  box(fDr, 0, pvV - 4.4, 0.60 + drOff, drW + 1.2, 7.4, 3.2), -1);
      LMK.put(matTeakClub,  box(fDr, 0, pvV, 4.05 + drOff, drW + 1.8, 0.36, 11.2), -1);
      LMK.put(matForestCol, box(fDr, 0, pvV + 5.2, 4.38 + drOff, drW + 1.6, 0.92, 0.16), -1); /* 2F tee guardrail */
      LMK.put(matArtCharc,  box(fDr, 0, pvV, 7.75 + drOff, drW + 3.4, 0.44, 13.0), -1);
      /* Warm terracotta hipped roof over 2F Driving Range pavilion (strict CCW winding in (x, z)!) */
      const drRoofCorners = [
        fDr.P(-(drW * 0.5 + 2.0), pvV + 6.8),
        fDr.P( (drW * 0.5 + 2.0), pvV + 6.8),
        fDr.P( (drW * 0.5 + 2.0), pvV - 6.8),
        fDr.P(-(drW * 0.5 + 2.0), pvV - 6.8),
      ];
      LMK.put(matArtTerra,  polyLimasan(orient([drRoofCorners])[0], 8.15 + drOff, 2.85, 0.34, 3.6, 4), -1);
      LMK.put(lbGlow,       box(fDr, 0, pvV + 4.9, 7.52 + drOff, drW - 1.8, 0.18, 0.22), -1);
      LMK.put(lbGlow,       box(fDr, 0, pvV + 4.9, 3.88 + drOff, drW - 1.8, 0.16, 0.20), -1);
      /* Forest-green perimeter columns + 10 hitting-bay turf mats & dividers on both floors + dark timber VIP slats */
      for (let du = -drW * 0.46; du <= drW * 0.46 + 0.1; du += 4.5) {
        const [px, pz] = fDr.P(du, pvV + 5.1);
        LMK.put(matForestCol, cyl(px, pz, 0.60 + drOff, 7.25, 0.20, 0.18, 8), -1);
        LMK.put(matForestCol, box(fDr, du, pvV + 2.4, 0.62 + drOff, 0.10, 1.05, 3.6), -1);
        LMK.put(matForestCol, box(fDr, du, pvV + 2.4, 4.40 + drOff, 0.10, 1.05, 3.6), -1);
        if (du < drW * 0.42) {
          LMK.put(matGolfGreen, box(fDr, du + 2.25, pvV + 3.2, 0.62 + drOff, 1.65, 0.08, 1.65), -1);
          LMK.put(matGolfGreen, box(fDr, du + 2.25, pvV + 3.2, 4.40 + drOff, 1.65, 0.08, 1.65), -1);
        }
      }
      for (let vs = -18; vs <= -4; vs += 0.9) {
        LMK.put(matTeakClub, box(fDr, vs, pvV - 2.6, 0.62 + drOff, 0.14, 7.1, 0.26), -1);
      }

      /* MIDAZ SENAYAN GOLF LAKESIDE PAVILION (-3356, 4695, clr=Infinity! Verifikasi satelit step_125_shot_1)
         Dark-slate & rustic brick plinth + recessed warm-lit glass dining lounge + vertical teak brise-soleil
         + double-tier dark-charcoal roof + lakeside timber deck overlooking water-lily pond! */
      const fMidaz = frame(-3356.0, 4695.0, 0.18);
      LMK.put(matRusticBrick, box(fMidaz, 0, 0, PLINTH_EMBED_Y, 17.6, 0.98, 30.8), -1);
      LMK.put(woodLM,         box(fMidaz, 0, 0, 0.80, 17.0, 0.14, 30.0), -1);
      LMK.put(matClubGlow,    box(fMidaz, 0, 0.8, 0.92, 13.4, 4.35, 25.4), -1);
      LMK.put(matRusticBrick, box(fMidaz, 4.6, 2.2, 0.92, 4.2, 4.45, 22.8), -1);
      for (let mv = -12.0; mv <= 12.0; mv += 2.4) {
        LMK.put(matArtCharc, box(fMidaz, -6.75, mv, 0.92, 0.18, 4.35, 0.18), -1);
        LMK.put(matTeakClub, box(fMidaz, -7.8,  mv, 0.92, 0.14, 4.35, 0.34), -1);
      }
      LMK.put(matTeakClub,    box(fMidaz, 0, 0.2, 5.20, 18.2, 0.22, 31.6), -1);
      LMK.put(matCharcRoof,   box(fMidaz, 0, 0.2, 5.40, 18.8, 0.42, 32.2), -1);
      LMK.put(matCharcRoof,   box(fMidaz, 0.6, 0.4, 5.82, 13.2, 0.92, 23.6), -1); /* upper monitor clerestory */
      LMK.put(lbGlow,         box(fMidaz, -7.6, 0.2, 5.05, 0.18, 0.16, 29.0), -1);
      LMK.put(lbGlow,         box(fMidaz,  0.0, -14.8, 5.05, 16.0, 0.16, 0.18), -1);
      /* Lakeside timber viewing & dining terrace extending north toward the water-lily pond */
      LMK.put(matAndesite,    box(fMidaz, 0, -17.6, PLINTH_EMBED_Y, 16.2, 0.72, 6.2), -1);
      LMK.put(woodLM,         box(fMidaz, 0, -17.6, 0.56, 15.6, 0.16, 5.8), -1);
      LMK.put(matArtCharc,    box(fMidaz, 0, -20.3, 0.72, 15.4, 0.86, 0.10), -1);
      for (const mu of [-5.2, 0.0, 5.2]) {
        const [mx, mz] = fMidaz.P(mu, -17.6);
        LMK.put(matTeakClub, cyl(mx, mz, 0.72, 0.74, 0.65, 0.62, 8), -1);
        LMK.put(matArtCharc, cyl(mx, mz, 0.72, 2.35, 0.04, 0.04, 6), -1);
        LMK.put(matCreamCush, cyl(mx, mz, 2.95, 0.42, 1.38, 0.14, 8), -1);
        LMK.put(lbGlow, new THREE.SphereGeometry(0.12, 6, 6).translate(mx, 2.86, mz), -1);
      }

      /* 26 Tiang Baja Hijau-Tua Tinggi (18.5 m) & Jaring Pengaman Transparan Mengelilingi Driving Range! */
      const netH = 18.5;
      for (const sd of [-1, 1]) {
        for (let dz = -drL * 0.48; dz <= drL * 0.49; dz += drL / 8) {
          const [px, pz] = fDr.P(sd * (drW * 0.5 + 0.6), dz);
          LMK.put(matForestCol, cyl(px, pz, 0.18, netH, 0.24, 0.14, 6), -1);
          if (Math.abs(dz) < drL * 0.42 && Math.round(dz) % 2 === 0) {
            LMK.put(matFloodLed, box(frame(px, pz, drAng + (sd > 0 ? Math.PI : 0)), 0, 0, netH - 1.2, 0.45, 0.95, 2.4), -1);
          }
        }
        LMK.put(matRangeNet,  box(fDr, sd * (drW * 0.5 + 0.6), 0, 0.4, 0.14, netH - 0.6, drL), -1);
        LMK.put(matForestCol, box(fDr, sd * (drW * 0.5 + 0.6), 0, netH, 0.22, 0.22, drL), -1);
      }
      for (let du = -drW * 0.45; du <= drW * 0.46; du += drW / 4) {
        const [px, pz] = fDr.P(du, drL * 0.5 + 0.6);
        LMK.put(matForestCol, cyl(px, pz, 0.18, netH, 0.24, 0.14, 6), -1);
      }
      LMK.put(matRangeNet,  box(fDr, 0, drL * 0.5 + 0.6, 0.4, drW + 1.2, netH - 0.6, 0.14), -1);
      LMK.put(matForestCol, box(fDr, 0, drL * 0.5 + 0.6, netH, drW + 1.2, 0.22, 0.22), -1);
    }

    /* ========================================================================
       2.6) JALUR KERETA GOLF BETON TERANG MELIUK (Terrain-Draped Concrete Cart Paths!)
            + 2 VERIFIED KALI GROGOL BRIDGES + 2 SQUARE DARK-ROOFED RAIN SHELTERS
            + SW GOLF MAINTENANCE BUILDING + NIGHT-GOLF FLOODLIGHT MASTS (`final_step_191.png`!)
       ======================================================================== */
    const cartPolylines = [];
    const buildCartRibbon = (pts, width = 2.6, yOff = 0.195) => {
      if (!pts || pts.length < 2) return;
      cartPolylines.push(pts);
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
        if (len < 0.8 || len > 180) continue;
        const nSub = Math.max(1, Math.ceil(len / 12.0));
        const ang = Math.atan2(dz, dx);
        for (let s = 0; s < nSub; s++) {
          const t0 = s / nSub, t1 = (s + 1) / nSub, tm = (t0 + t1) * 0.5;
          const mx = ax + dx * tm, mz = az + dz * tm;
          if (isInsideDrvRange(mx, mz)) continue;
          const wy = dryGroundY(mx, mz);
          const segL = (len / nSub) + 0.85;
          LMK.put(matCartPath, box(frame(mx, mz, ang), 0, 0, wy + yOff, segL, 0.07, width), -1);
        }
      }
    };
    const roadRecs = REC.r || [];
    for (const cid of ['w403736638', 'w403736639', 'w403736637', 'w403736644', 'w1078087925', 'w403736633']) {
      const rr = roadRecs.find(x => x.id === cid);
      if (rr && rr.p) buildCartRibbon(pts2(rr.p), cid.startsWith('w403736638') || cid.startsWith('w403736639') ? 2.7 : 2.3, 0.195);
    }
    /* Jalur cart path selatan dari Clubhouse menyeberang Kali Grogol menuju fairway Simprug (persis Image #2 bawah-kiri!) */
    buildCartRibbon([
      [-3370, 4548], [-3402, 4552], [-3436, 4595], [-3465, 4632],
      [-3492, 4668], [-3518, 4712], [-3545, 4760], [-3565, 4815],
      [-3578, 4865], [-3555, 4885], [-3515, 4865], [-3480, 4820],
      [-3465, 4755], [-3458, 4680], [-3456, 4620],
    ], 2.5, 0.195);

    /* 2 Verified Mid-Course Golf Cart Bridges spanning carved Kali Grogol (`final_step_191.png`!) */
    const putKaliGolfBridge = (ax, az, bx, bz, brW = 3.6) => {
      const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
      const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5, ang = Math.atan2(dz, dx);
      const fBr = frame(mx, mz, ang);
      const yDeck = Math.max(dryGroundY(ax, az), dryGroundY(bx, bz)) + 0.42;
      /* Deep river-bank concrete abutments grounded below carved riverbed (`-1.85 m`) */
      LMK.put(matAndesite, box(fBr, -len * 0.46, 0, -1.85, 2.2, yDeck + 1.90, brW + 0.6), -1);
      LMK.put(matAndesite, box(fBr,  len * 0.46, 0, -1.85, 2.2, yDeck + 1.90, brW + 0.6), -1);
      /* Crisp structural concrete deck + dark steel-and-timber side parapets + warm bridge dusk bollards */
      LMK.put(matCartPath, box(fBr, 0, 0, yDeck - 0.24, len + 1.2, 0.30, brW), -1);
      for (const sd of [-1, 1]) {
        const dv = sd * (brW * 0.5 - 0.14);
        LMK.put(matArtCharc, box(fBr, 0, dv, yDeck + 0.04, len + 0.8, 0.24, 0.24), -1);
        LMK.put(matTeakClub, box(fBr, 0, dv, yDeck + 0.88, len + 0.8, 0.10, 0.14), -1);
        LMK.put(matArtCharc, box(fBr, 0, dv, yDeck + 0.56, len + 0.8, 0.06, 0.08), -1);
        for (let u = -len * 0.46; u <= len * 0.47; u += 2.6) {
          LMK.put(matArtCharc, box(fBr, u, dv, yDeck + 0.24, 0.10, 0.68, 0.10), -1);
        }
        const [lx, lz] = fBr.P(0, dv);
        LMK.put(lbGlow, cyl(lx, lz, yDeck + 0.98, 0.14, 0.08, 0.08, 6), -1);
      }
    };
    putKaliGolfBridge(-3468.0, 4299.0, -3443.0, 4299.0, 3.4); /* Bridge 1: North Straight Cart Bridge */
    putKaliGolfBridge(-3487.5, 4424.8, -3470.5, 4425.6, 3.8); /* Bridge 2: Exact OSM w557537640 Kali Grogol Crossing! */

    /* 2 Verified Square Dark-Roofed Golf Rain Shelters / Halfway Houses (`step_186_shot_2` & `final_step_191.png`!) */
    const putGolfRainShelter = (sx, sz, yaw = 0) => {
      const y0 = dryGroundY(sx, sz);
      const fSh = frame(sx, sz, yaw);
      LMK.put(matAndesite, box(fSh, 0, 0, y0 - 0.15, 5.2, 0.46, 5.2), -1);
      LMK.put(stoneLM,     box(fSh, 0, 0, y0 + 0.30, 4.8, 0.08, 4.8), -1);
      for (const [du, dv] of [[-1.95, -1.95], [1.95, -1.95], [-1.95, 1.95], [1.95, 1.95]]) {
        LMK.put(matTeakClub, cyl(...fSh.P(du, dv), y0 + 0.36, 2.75, 0.11, 0.10, 8), -1);
      }
      LMK.put(matArtCharc,  box(fSh, 0, 0, y0 + 3.06, 5.4, 0.18, 5.4), -1);
      const roofRing = [fSh.P(-2.85, 2.85), fSh.P(2.85, 2.85), fSh.P(2.85, -2.85), fSh.P(-2.85, -2.85)];
      LMK.put(matCharcRoof, polyLimasan(orient([roofRing])[0], y0 + 3.22, 1.45, 0.18, 0.35, 4), -1);
      LMK.put(lbGlow,       new THREE.SphereGeometry(0.18, 8, 8).translate(sx, y0 + 2.94, sz), -1);
      putSeatBench(fSh, 0, -1.45, y0 + 0.38, 2.8, 1);
      putSeatBench(fSh, 0,  1.45, y0 + 0.38, 2.8, -1);
    };
    putGolfRainShelter(-3289.5, 3835.0, 0.12);  /* NE Rain Shelter near Jl. Patal Senayan x Jl. Asia Afrika */
    putGolfRainShelter(-3433.0, 4432.0, -0.18); /* South-Central Halfway House near Kali Grogol curved bridge */

    /* Verified SW White-Roofed Golf Maintenance & Turf Equipment Shed (`-3511, 4443`, `final_step_191.png` bottom-left!) */
    {
      const mx = -3511.0, mz = 4443.0, yM = dryGroundY(mx, mz);
      const fMnt = frame(mx, mz, -0.14);
      LMK.put(matAndesite,   box(fMnt, 0, 0, yM - 0.15, 11.2, 0.45, 25.4), -1);
      LMK.put(matDjpStone,   box(fMnt, 0, 0, yM + 0.28, 10.0, 3.95, 24.0), -1);
      LMK.put(matWhiteClean, box(fMnt, 0, 0, yM + 4.20, 10.8, 0.36, 25.0), -1);
      LMK.put(matArtCharc,   box(fMnt, 5.02, 0, yM + 0.40, 0.14, 2.90, 18.0), -1);
      for (let g = 0; g < 3; g++) putGolfCart(mx + 7.2, mz - 5.0 + g * 4.5, 0.12, yM + 0.20);
    }

    /* Authentic Senayan Night-Golf Tall Floodlight Masts lining central fairways (`step_176`!) */
    for (const [fx, fz, fyaw] of [
      [-3342, 4405, 0.4], [-3425, 4265, -0.3], [-3315, 4125, 0.5],
      [-3472, 4165, -0.5], [-3385, 3985, 0.2], [-3505, 4610, -0.4],
    ]) {
      if (roadClr(fx, fz) >= 2.5) putFloodMast(fx, fz, 19.5, fyaw);
    }
    /* Live OSM access drives (w675242232/233, w557537661, w1109613971) serve Senayan Avenue Gate -> Roundabout -> Parking directly. */

    /* ========================================================================
       2A) CORK&SCREW COUNTRY CLUB (w493602953, own:true! Architect: ANDRAMATIN)
           1:1 verified real-world multi-view reconstruction (`step_71`, `step_78`, `step_140`, `step_150`):
           - Low-slung single-story tropical-modernist L-pavilion (~5.6 m) on rustic dark brick plinth
           - Deep ultra-thin cantilevered dark-charcoal roof with warm hardwood soffits, slender round
             matte-black columns, recessed floor-to-ceiling bronze glass, & screened rooftop MEP bay
           - East arrival coffered square-grid timber skylight drop-off vestibule (`-3261.2, 4688.0`),
             monolithic white reception desk, brass stanchions + crimson ropes, TRUE 3D gold horse-rider
             `CORK&SCЯEW / COUNTRY CLUB` crest on brick wall, & freestanding black/white garden sign
           - Inner L-courtyard emerald lawn + dramatic freestanding matte-black steel rectangular portal
             frame + cantilevered dining box with continuous warm under-deck linear LED edge lighting
           - Road-free NW island (`-3299.5, 4662.5`, clr >= 3.1..11.4 m) emerald Sukabumi stone lap pool,
             weathered teak sun deck, vertical slatted timber end screen, 6 chunky teak double daybeds,
             & 6 authentic black-and-cream radially striped 8-sector octagonal parasols + X-frame picnic tables
           - East Valet & Guest Parking Court (`x:-3280.5..-3265, z:4625..4654`) with herringbone pavers,
             bay markings, wheel stops, parked luxury cars, valet podium, & shaded palm islands!
       ======================================================================== */
    const rCork = findRec('w493602953');
    if (rCork && rCork.r) {
      const rgC = orient([pts2(rCork.r[0])])[0];
      const fidCork = ctx.B_FID?.get('w493602953') ?? -1;

      /* Helper: authentic 8-sector alternating Charcoal & Warm-Cream octagonal parasol (`step_71_shot_1/3`) */
      const putStripedParasol = (ux, uz, yDeck, rCanopy = 1.48, poleH = 2.68) => {
        LMK.put(matTeakClub,  cyl(ux, uz, yDeck, poleH, 0.045, 0.04, 6), fidCork);
        LMK.put(matBrassGold, cyl(ux, uz, yDeck + poleH + 0.42, 0.14, 0.05, 0.02, 6), fidCork);
        LMK.put(lbGlow,       new THREE.SphereGeometry(0.11, 6, 6).translate(ux, yDeck + poleH - 0.12, uz), fidCork);
        const yApex = yDeck + poleH + 0.42;
        const yRim  = yDeck + poleH - 0.06;
        for (let s = 0; s < 8; s++) {
          const a0 = (s / 8) * Math.PI * 2;
          const a1 = ((s + 1) / 8) * Math.PI * 2;
          const x0 = ux + Math.cos(a0) * rCanopy, z0 = uz + Math.sin(a0) * rCanopy;
          const x1 = ux + Math.cos(a1) * rCanopy, z1 = uz + Math.sin(a1) * rCanopy;
          const gW = new THREE.BufferGeometry();
          /* Upper face (CCW from above) + underside face (for grazing street/courtyard views) */
          const pos = new Float32Array([
            ux, yApex, uz,  x1, yRim, z1,  x0, yRim, z0,
            ux, yApex - 0.04, uz,  x0, yRim - 0.04, z0,  x1, yRim - 0.04, z1,
          ]);
          gW.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          gW.computeVertexNormals();
          LMK.put(s % 2 === 0 ? matArtCharc : matCreamCush, gW, fidCork);
        }
      };

      /* Helper: natural teak X-frame garden picnic table with black/cream striped bench cushions (`step_71_shot_2`) */
      const putXPicnicTable = (tx, tz, yaw, yBase) => {
        const ft = frame(tx, tz, yaw);
        LMK.put(matTeakClub, box(ft, 0, 0, yBase + 0.72, 2.20, 0.08, 0.88), fidCork);
        for (const sx of [-0.78, 0.78]) {
          const a0 = ft.P(sx, -0.46), a1 = ft.P(sx, 0.46);
          LMK.put(matTeakClub, tubeBetween([a0[0], yBase, a0[1]], [a1[0], yBase + 0.72, a1[1]], 0.055, 5), fidCork);
          LMK.put(matTeakClub, tubeBetween([a1[0], yBase, a1[1]], [a0[0], yBase + 0.72, a0[1]], 0.055, 5), fidCork);
        }
        for (const bv of [-0.74, 0.74]) {
          LMK.put(matTeakClub, box(ft, 0, bv, yBase + 0.36, 2.10, 0.07, 0.34), fidCork);
          for (const bx of [-0.74, 0.74]) LMK.put(matTeakClub, box(ft, bx, bv, yBase, 0.10, 0.36, 0.30), fidCork);
          for (let ci = -2; ci <= 2; ci++) {
            LMK.put(Math.abs(ci) % 2 === 0 ? matArtCharc : matCreamCush, box(ft, ci * 0.38, bv, yBase + 0.43, 0.35, 0.06, 0.30), fidCork);
          }
        }
      };

      /* 1) Single-Story Andramatin L-Shaped Pavilion Shell (`y = -0.15..5.65 m`) */
      LMK.put(matRusticBrick, ext([rgC], PLINTH_EMBED_Y, 0.82), fidCork);
      LMK.put(woodLM,         ext([scaleRing(rgC, 1.028)], 0.58, 0.84), fidCork);
      LMK.put(matClubGlow,    ext([safeInset(rgC, 0.55)], 0.82, 4.58), fidCork);
      /* Rustic dark-brick architectural core & wine-cellar walls along East/SE service spine */
      LMK.put(matRusticBrick, box(frame(-3273.5, 4688.5, 0), 0, 0, 0.82, 9.2, 3.82, 13.5), fidCork);
      LMK.put(matRusticBrick, box(frame(-3273.5, 4672.5, 0), 0, 0, 0.82, 7.6, 3.82, 10.2), fidCork);
      /* Slender round matte-black steel perimeter columns + recessed bronze/black window mullions */
      for (const e of edges(rgC, 4)) {
        const nCol = Math.max(3, Math.floor(e.l / 3.8));
        for (let k = 0; k <= nCol; k++) {
          const u = (k / nCol) * e.l;
          const [cx, cz] = e.fr.P(u, -0.35);
          LMK.put(matArtCharc, cyl(cx, cz, 0.82, 3.76, 0.13, 0.12, 8), fidCork);
          if (k < nCol) {
            const [mx, mz] = e.fr.P(u + (e.l / nCol) * 0.5, 0.42);
            LMK.put(matArtCharc, box(frame(mx, mz, e.fr.a), 0, 0, 0.82, 0.08, 3.74, 0.14), fidCork);
          }
        }
      }
      /* Deep cantilevered ultra-thin modernist roof: warm hardwood plank soffit + cove glow + crisp black fascia + low shallow pitch */
      LMK.put(matTeakClub,  ext([scaleRing(rgC, 1.095)], 4.54, 4.74), fidCork);
      LMK.put(lbGlow,       ext([scaleRing(rgC, 1.055)], 4.44, 4.55), fidCork);
      LMK.put(matArtCharc,  ext([scaleRing(rgC, 1.108)], 4.72, 4.96), fidCork);
      LMK.put(matCharcRoof, polyLimasan(scaleRing(rgC, 1.098), 4.94, 0.72, 0.22, 1.8, 4), fidCork);
      /* Standing-seam architectural roof ribs + warm linear skylight clerestory over main East dining wing */
      for (let rz = 4664.5; rz <= 4696.0; rz += 2.6) {
        LMK.put(matArtCharc, box(frame(-3273.2, rz, 0), 0, 0, 5.58, 16.4, 0.14, 0.12), fidCork);
      }
      for (let rx = -3309.5; rx <= -3282.5; rx += 2.6) {
        LMK.put(matArtCharc, box(frame(rx, 4690.5, 0), 0, 0, 5.58, 0.12, 0.14, 15.2), fidCork);
      }
      LMK.put(matArtCharc, box(frame(-3273.5, 4674.0, 0), 0, 0, 5.62, 3.6, 0.42, 11.4), fidCork);
      LMK.put(matAmberSky, box(frame(-3273.5, 4674.0, 0), 0, 0, 5.98, 3.2, 0.08, 10.8), fidCork);
      LMK.put(lbGlow,      box(frame(-3273.5, 4674.0, 0), 0, 0, 5.76, 2.8, 0.12, 10.2), fidCork);
      /* Proud screened rooftop MEP / kitchen exhaust enclosure & service access hatch (over SE kitchen core `-3273.5, 4688.5`) */
      const fMepC = frame(-3273.5, 4688.5, 0);
      LMK.put(matArtCharc,  box(fMepC, 0, 0, 5.50, 6.4, 1.12, 8.8), fidCork);
      LMK.put(matCharcRoof, box(fMepC, 0, 0, 6.56, 6.6, 0.10, 9.0), fidCork);
      for (let dz = -3.6; dz <= 3.6; dz += 1.0) {
        LMK.put(matTeakClub, box(fMepC,  3.25, dz, 5.66, 0.10, 0.84, 0.56), fidCork);
        LMK.put(matTeakClub, box(fMepC, -3.25, dz, 5.66, 0.10, 0.84, 0.56), fidCork);
      }
      LMK.put(matArtCharc, cyl(-3275.0, 4686.5, 5.85, 1.15, 0.44, 0.36, 8), fidCork);
      LMK.put(matArtCharc, cyl(-3272.2, 4690.5, 5.85, 1.15, 0.44, 0.36, 8), fidCork);
      LMK.put(matArtCharc, box(frame(-3288.0, 4690.5, 0), 0, 0, 5.58, 2.2, 0.52, 2.2), fidCork); /* roof maintenance hatch */

      /* 2) ICONIC EAST COFFERED SQUARE-GRID TIMBER SKYLIGHT DROP-OFF VESTIBULE (`-3261.2, 4688.0`, clr=12.51 m!)
            Verified 1:1 `step_140_shot_4` & `step_78_shot_3/4` — hollow perimeter fascia exposes the 6x4 teak coffers & amber skylight! */
      const fVest = frame(-3261.2, 4688.0, 0);
      LMK.put(matAndesite,    box(fVest,  0.0, 0, PLINTH_EMBED_Y, 7.2, 0.56, 12.2), fidCork);
      LMK.put(woodLM,         box(fVest, -0.2, 0, 0.40, 6.4, 0.16, 11.4), fidCork);
      /* Rustic stacked-brick reception feature wall + 4-sided hollow matte-black & brick fascia frame (OPEN skylight center!) */
      LMK.put(matRusticBrick, box(fVest, -3.15, 0, 0.54, 0.65, 4.08, 10.6), fidCork);
      LMK.put(matRusticBrick, box(fVest,  3.15, 0, 4.02, 0.55, 0.62, 11.8), fidCork);
      LMK.put(matRusticBrick, box(fVest, -3.15, 0, 4.02, 0.55, 0.62, 11.8), fidCork);
      LMK.put(matRusticBrick, box(fVest,  0.0, -5.62, 4.02, 6.85, 0.62, 0.56), fidCork);
      LMK.put(matRusticBrick, box(fVest,  0.0,  5.62, 4.02, 6.85, 0.62, 0.56), fidCork);
      LMK.put(matArtCharc,    box(fVest,  3.28, 0, 4.62, 0.34, 0.16, 12.0), fidCork);
      LMK.put(matArtCharc,    box(fVest, -3.28, 0, 4.62, 0.34, 0.16, 12.0), fidCork);
      LMK.put(matArtCharc,    box(fVest,  0.0, -5.74, 4.62, 6.95, 0.16, 0.36), fidCork);
      LMK.put(matArtCharc,    box(fVest,  0.0,  5.74, 4.62, 6.95, 0.16, 0.36), fidCork);
      /* 6 x 4 Sculpted 3D Coffered Teak Skylight Grid beneath translucent warm amber-tinted glass skylight! */
      for (let gx = -2.7; gx <= 2.71; gx += 1.35) {
        LMK.put(matTeakClub, box(fVest, gx, 0, 4.02, 0.18, 0.54, 10.7), fidCork);
      }
      for (let gz = -5.1; gz <= 5.11; gz += 1.70) {
        LMK.put(matTeakClub, box(fVest, 0, gz, 4.02, 5.7, 0.54, 0.18), fidCork);
      }
      LMK.put(matAmberSky, box(fVest, 0, 0, 4.54, 5.7, 0.06, 10.7), fidCork);
      LMK.put(lbGlow,      box(fVest, -2.55, 0, 3.92, 0.18, 0.14, 9.8), fidCork);
      LMK.put(lbGlow,      box(fVest,  2.55, 0, 3.92, 0.18, 0.14, 9.8), fidCork);
      /* Slender matte-black outer steel columns supporting coffered drop-off */
      for (const cz of [-5.2, -1.7, 1.7, 5.2]) {
        LMK.put(matArtCharc, cyl(-3258.2, 4688.0 + cz, 0.40, 4.10, 0.13, 0.12, 8), fidCork);
      }
      /* Monolithic white stone reception counter + brass stanchions w/ crimson velvet ropes (`step_78_shot_4`) */
      LMK.put(matWhiteClean, box(fVest, -1.25, 0, 0.56, 0.82, 1.06, 2.85), fidCork);
      LMK.put(lbGlow,        box(fVest, -0.82, 0, 0.62, 0.10, 0.14, 2.55), fidCork);
      for (const rz of [-3.4, 3.4]) {
        const pA = [-3259.2, 1.40, 4688.0 + rz - 1.1];
        const pB = [-3259.2, 1.40, 4688.0 + rz + 1.1];
        LMK.put(matBrassGold, cyl(pA[0], pA[2], 0.56, 0.96, 0.04, 0.03, 6), fidCork);
        LMK.put(matBrassGold, cyl(pB[0], pB[2], 0.56, 0.96, 0.04, 0.03, 6), fidCork);
        LMK.put(matVelvetRed, tubeBetween(pA, pB, 0.032, 6), fidCork);
      }
      /* TRUE 3D Metallic Gold `CORK&SCЯEW / COUNTRY CLUB` Polo Horse-Rider Crest on Reception Brick Wall (`step_78_shot_3`) */
      put3DCorkScrewMark(LMK, matBrassGold, null, null, -3263.95, 1.72, 4688.0, 1, 0, 0.42, 0.07, fidCork, { embed: 0.12 });
      /* Freestanding Matte-Black Framed White Garden Monument Sign (`step_78_shot_2`, `-3257.8, 4681.2`, unobstructed!) */
      LMK.put(matAndesite, box(frame(-3257.8, 4681.2, 0), 0, 0, PLINTH_EMBED_Y, 1.0, 0.45, 3.8), fidCork);
      put3DCorkScrewMark(LMK, matArtCharc, matWhiteClean, matArtCharc, -3257.75, 0.48, 4681.2, 1, 0, 0.36, 0.06, fidCork, { embed: 0.10 });
      LMK.put(lbGlow, box(frame(-3257.05, 4681.2, 0), 0, 0, 0.28, 0.16, 0.14, 2.8), fidCork);
      /* Sculpted basalt entrance boulders flanking reception steps */
      for (const [bx, bz, r] of [[-3257.6, 4683.4, 0.52], [-3257.4, 4684.6, 0.40], [-3258.0, 4694.2, 0.58]]) {
        LMK.put(matAndesite, new THREE.DodecahedronGeometry(r, 0).scale(1.3, 0.68, 1.05).translate(bx, 0.34, bz), fidCork);
      }

      /* 3) INNER L-COURTYARD EMERALD LAWN + CANTILEVERED GLASS DINING BOX + DRAMATIC BLACK STEEL PORTAL FRAME (`step_150_shot_1/2`) */
      LMK.put(matGolfGreen, box(frame(-3296.5, 4681.5, 0), 0, 0, 0.14, 27.0, 0.10, 4.4), fidCork);
      /* Cantilevered teak veranda terrace w/ continuous warm linear under-deck LED edge glow floating over grass */
      LMK.put(matRusticBrick, box(frame(-3297.5, 4682.9, 0), 0, 0, PLINTH_EMBED_Y, 24.5, 0.72, 2.2), fidCork);
      LMK.put(woodLM,         box(frame(-3297.5, 4682.2, 0), 0, 0, 0.58, 25.4, 0.24, 3.4), fidCork);
      LMK.put(lbGlow,         box(frame(-3297.5, 4680.6, 0), 0, 0, 0.40, 24.8, 0.14, 0.18), fidCork);
      /* Cantilevered glass dining box projecting cleanly over the north courtyard edge of SW wing */
      LMK.put(matClubGlow,    box(frame(-3298.5, 4682.6, 0), 0, 0, 0.82, 13.5, 3.72, 2.6), fidCork);
      LMK.put(matArtCharc,    box(frame(-3298.5, 4682.5, 0), 0, 0, 4.54, 14.6, 0.34, 3.2), fidCork);
      /* Iconic Freestanding Matte-Black Steel Rectangular Portal Frame (`x=-3307.5..-3290.0, z=4681.4`, clr >= 1.5 m!) */
      LMK.put(matArtCharc, box(frame(-3307.5, 4681.4, 0), 0, 0, PLINTH_EMBED_Y, 0.42, 5.20, 0.42), fidCork);
      LMK.put(matArtCharc, box(frame(-3290.0, 4681.4, 0), 0, 0, PLINTH_EMBED_Y, 0.42, 5.20, 0.42), fidCork);
      LMK.put(matArtCharc, box(frame(-3298.75, 4681.4, 0), 0, 0, 4.68, 17.95, 0.42, 0.44), fidCork);
      LMK.put(lbGlow,      box(frame(-3298.75, 4681.4, 0), 0, 0, 4.58, 17.0, 0.10, 0.16), fidCork);

      /* 4) ROAD-FREE NW ISLAND EMERALD SUKABUMI LAP POOL, TEAK SUN DECK, 6 DOUBLE DAYBEDS & 6 STRIPED PARASOLS!
            Located strictly inside the verified 22 x 18 m road-free pocket (`x:-3310..-3289, z:4653..4671`, clr=3.1..11.4 m!) */
      const fPool = frame(-3299.5, 4662.5, 0);
      LMK.put(matAndesite,    box(fPool, 0, 0, PLINTH_EMBED_Y, 20.8, 0.44, 17.4), fidCork);
      LMK.put(woodLM,         box(fPool, 0, 0, 0.28, 20.0, 0.28, 16.6), fidCork);
      LMK.put(lbGlow,         box(fPool, 0, 0, 0.20, 20.2, 0.08, 16.8), fidCork); /* warm edge glow beneath teak deck */
      /* Emerald Sukabumi stone rectangular lap pool (16.6 x 5.0 m) + pale limestone coping rim + submerged steps */
      LMK.put(matDjpStone,    box(fPool, -0.6, 3.0, 0.52, 17.6, 0.14, 6.0), fidCork);
      LMK.put(matSukabumiPool,box(fPool, -0.6, 3.0, 0.56, 16.5, 0.12, 4.9), fidCork);
      LMK.put(w1Pool,         box(fPool, -0.6, 3.0, 0.64, 16.3, 0.05, 4.7), fidCork);
      LMK.put(matDjpStone,    box(fPool,  6.8, 3.0, 0.56, 1.2, 0.10, 2.2), fidCork); /* submerged shallow entry step */
      /* Vertical dark timber slatted privacy wall closing East end of pool deck (`step_71_shot_4`) + warm night uplight */
      LMK.put(matArtCharc, box(fPool, 9.5, 0, 0.56, 0.14, 0.16, 15.2), fidCork);
      LMK.put(matArtCharc, box(fPool, 9.5, 0, 3.12, 0.14, 0.16, 15.2), fidCork);
      LMK.put(lbGlow,      box(fPool, 9.25, 0, 0.60, 0.10, 0.12, 14.4), fidCork);
      for (let sz = -7.2; sz <= 7.21; sz += 0.60) {
        LMK.put(matTeakClub, box(fPool, 9.5, sz, 0.66, 0.10, 2.48, 0.22), fidCork);
      }
      /* 6 Chunky Low Teak Double Daybeds w/ Cream Cushions & Throw Pillows + 6 Black/Cream Radially Striped Parasols! */
      for (let di = 0; di < 6; di++) {
        const dx = -3307.6 + di * 3.0;
        const dz = 4658.4;
        const fd = frame(dx, dz, 0);
        LMK.put(matTeakClub,  box(fd, 0, 0, 0.56, 2.05, 0.26, 2.15), fidCork);
        LMK.put(matCreamCush, box(fd, -0.48, 0.05, 0.82, 0.92, 0.18, 1.92), fidCork);
        LMK.put(matCreamCush, box(fd,  0.48, 0.05, 0.82, 0.92, 0.18, 1.92), fidCork);
        LMK.put(matArtCharc,  box(fd, -0.48, -0.72, 0.98, 0.52, 0.22, 0.28), fidCork); /* contrast throw pillow */
        LMK.put(matCreamCush, box(fd,  0.48, -0.72, 0.98, 0.52, 0.22, 0.28), fidCork);
        LMK.put(matTeakClub,  box(fd,  1.28, -0.30, 0.56, 0.42, 0.42, 0.42), fidCork); /* teak side table */
        putStripedParasol(dx + 0.15, dz - 0.55, 0.56, 1.42, 2.62);
      }
      /* Poolside dark vertical timber-slatted Pool Bar / Cabana Box (verified Union Group gallery `step_168`!) */
      LMK.put(matArtCharc,  box(fPool, 8.6, -4.6, 0.56, 2.35, 2.85, 4.65), fidCork);
      LMK.put(matTeakClub,  box(fPool, 7.38, -4.6, 0.56, 0.14, 1.05, 3.85), fidCork);
      LMK.put(lbGlow,       box(fPool, 7.42, -4.6, 2.48, 0.16, 0.14, 3.60), fidCork);
      for (let cs = -6.6; cs <= -2.6; cs += 0.45) {
        LMK.put(matTeakClub, box(fPool, 9.78, cs, 0.56, 0.10, 2.75, 0.18), fidCork);
      }
      /* Poolside outdoor timber shower + towel valet cabinet + 3 X-frame picnic tables on north lawn strip + 3 on south edge */
      LMK.put(matTeakClub, box(fPool, 8.6, 5.4, 0.56, 0.65, 2.25, 0.65), fidCork);
      LMK.put(matBrassGold, cyl(-3291.2, 4667.9, 2.55, 0.18, 0.04, 0.16, 8), fidCork);
      for (let pi = 0; pi < 3; pi++) {
        putXPicnicTable(-3306.0 + pi * 5.6, 4654.4, 0, 0.56);
        putXPicnicTable(-3303.0 + pi * 5.8, 4698.6, 0, 0.22); /* strictly z < 4700.0 -> clears THE_SPACE_PLAZA! */
      }
      /* Populated Manicured Cork & Screw North Lawn Garden (`x=-3301..-3287, z=4640..4651`, inside w776648954/w675389809 triangle!)
         Stepping-stone garden path, 3 lawn teak dining clusters w/ dark-green/cream striped umbrellas, basalt boulders & palms! */
      for (const [lx, lz, yawL] of [[-3291.5, 4648.6, 0.12], [-3296.5, 4649.0, -0.08], [-3289.2, 4642.5, 0.24]]) {
        if (roadClr(lx, lz) < 0.70) continue;
        const yL = dryGroundY(lx, lz) + 0.16;
        LMK.put(stoneLM, cyl(lx, lz, yL, 0.06, 1.85, 1.85, 12), fidCork);
        LMK.put(matTeakClub, cyl(lx, lz, yL + 0.06, 0.72, 0.62, 0.58, 8), fidCork);
        putResortParasol(lx, lz, yL + 0.06, 1.38, 2.55, fidCork, matForestCol);
        for (const aCh of [0, 1.57, 3.14, 4.71]) {
          const cxL = lx + Math.cos(aCh + yawL) * 1.15, czL = lz + Math.sin(aCh + yawL) * 1.15;
          LMK.put(matTeakClub, box(frame(cxL, czL, aCh + yawL), 0, 0, yL + 0.06, 0.46, 0.44, 0.46), fidCork);
          LMK.put(matCreamCush, box(frame(cxL, czL, aCh + yawL), 0, 0, yL + 0.50, 0.42, 0.08, 0.42), fidCork);
        }
      }
      for (const [sx, sz] of [[-3293.0, 4652.0], [-3292.0, 4650.5], [-3290.6, 4646.2], [-3289.8, 4644.4]]) {
        if (roadClr(sx, sz) >= 0.65) LMK.put(stoneLM, box(frame(sx, sz, 0.25), 0, 0, dryGroundY(sx, sz) + 0.16, 1.15, 0.08, 0.72), fidCork);
      }
      for (const [bx, bz] of [[-3287.2, 4649.5], [-3294.2, 4643.5], [-3299.2, 4647.2]]) {
        if (roadClr(bx, bz) >= 0.70) {
          LMK.put(matAndesite, new THREE.DodecahedronGeometry(0.45, 0).scale(1.3, 0.62, 1.0).translate(bx, dryGroundY(bx, bz) + 0.26, bz), fidCork);
          putBush(bx + 0.5, bz + 0.4, 1.55, 0.95, 1.55, Math.round(bz), 0.22);
        }
      }
      /* Verified Practice Putting Green + Scalloped Sand Bunker North of Cork & Screw (`-3306, 4620`, `step_191_shot_1`!) */
      if (roadClr(-3306.0, 4620.0) >= 3.5) {
        LMK.put(matGolfFairB, drapeDisk(-3306.0, 4620.0, 10.5, 8.2, 0.10, 0.155, 20), fidCork);
        LMK.put(matGolfGreen, drapeDisk(-3306.0, 4620.0,  8.8, 6.8, 0.10, 0.172, 20), fidCork);
        LMK.put(matGolfSand,  drapeDisk(-3315.5, 4622.5,  3.8, 2.6, 0.35, 0.180, 14), fidCork);
        const yPg = dryGroundY(-3306.0, 4620.0) + 0.18;
        for (const [fx, fz] of [[-3309.0, 4618.5], [-3303.0, 4621.5]]) {
          LMK.put(matWhiteClean, cyl(fx, fz, yPg, 2.4, 0.035, 0.03, 6), fidCork);
          LMK.put(matFlagRed,    box(frame(fx + 0.34, fz, 0.15), 0, 0, yPg + 2.02, 0.66, 0.36, 0.04), fidCork);
        }
      }

      /* 5) CORK & SCREW EAST VALET & GUEST PARKING COURT (`x:-3280.5..-3265.0, z:4625.0..4654.0`, clr=6.5..8.75 m!) */
      const fValet = frame(-3272.8, 4639.5, 0);
      LMK.put(matHerringPave, box(fValet, 0, 0, 0.125, 16.0, 0.06, 29.0), fidCork);
      LMK.put(matAndesite,    box(fValet, -7.8, 0, 0.16, 0.36, 0.22, 28.8), fidCork);
      LMK.put(matAndesite,    box(fValet,  7.8, 0, 0.16, 0.36, 0.22, 28.8), fidCork);
      const valetCarMats = [matCarObsid, matCarPearl, matCarSilv, matCarNavy, matCarObsid, matCarPearl];
      for (let vi = 0; vi < 8; vi++) {
        const vz = 4628.0 + vi * 3.3;
        LMK.put(matWhiteClean, box(frame(-3276.2, vz - 1.55, 0), 0, 0, 0.185, 5.2, 0.02, 0.10), fidCork);
        LMK.put(matAndesite,   box(frame(-3278.6, vz, 0), 0, 0, 0.185, 0.22, 0.14, 1.85), fidCork);
        if (vi !== 2 && vi !== 6) {
          putParkCar(-3276.0, vz, (vi % 2 === 0 ? 0.02 : -0.02), valetCarMats[vi % valetCarMats.length], 0.185);
        }
      }
      /* East side valet podium + waiting bench + shaded palm islands (`-3266.8, 4650.5`, clr > 3.0 m!) */
      const fPod = frame(-3266.8, 4650.5, 0);
      LMK.put(matAndesite,  box(fPod, 0, 0, 0.16, 2.8, 0.18, 4.6), fidCork);
      LMK.put(matTeakClub,  box(fPod, 0, -0.5, 0.34, 1.05, 1.12, 1.45), fidCork);
      LMK.put(matArtCharc,  box(fPod, 0, -0.5, 2.95, 2.4, 0.16, 3.2), fidCork);
      LMK.put(lbGlow,       box(fPod, 0, -0.5, 2.84, 1.8, 0.10, 2.6), fidCork);
      for (const [du, dv] of [[-1.0, -1.8], [1.0, -1.8], [-1.0, 0.8], [1.0, 0.8]]) {
        LMK.put(matArtCharc, cyl(...fPod.P(du, dv), 0.34, 2.62, 0.06, 0.06, 6), fidCork);
      }
      putSeatBench(fPod, 0, 1.55, 0.34, 1.9, 1);
      for (const iz of [4631.0, 4642.5]) {
        LMK.put(matAndesite, box(frame(-3267.5, iz, 0), 0, 0, 0.18, 3.4, 0.28, 3.4), fidCork);
        pushProtTree(-3267.5, iz, iz < 4636 ? 3 : 11, 0.96, 0.72);
        putBush(-3267.5, iz + 1.1, 1.6, 0.95, 1.5, Math.round(iz), 0.34);
      }
      for (let bz = 4626; bz <= 4652; bz += 6.5) {
        LMK.put(matArtCharc, cyl(-3265.2, bz, 0.18, 0.82, 0.07, 0.06, 6), fidCork);
        LMK.put(lbGlow,      cyl(-3265.2, bz, 0.96, 0.12, 0.08, 0.08, 6), fidCork);
      }
      /* Curated resort palms & frangipani clusters strictly outside roads & pool deck */
      for (const [tx, tz, sp] of [
        [-3260.0, 4663.5, 3], [-3260.0, 4697.0, 3], [-3286.5, 4651.5, 11],
        [-3312.5, 4651.0, 3], [-3315.5, 4696.0, 11], [-3284.0, 4699.0, 3],
      ]) pushProtTree(tx, tz, sp, 1.02, 0.68);
      for (const [sx, sz] of [
        [-3260.5, 4678.0], [-3260.5, 4695.5], [-3289.0, 4653.5], [-3309.5, 4653.5], [-3312.0, 4688.0],
      ]) putBush(sx, sz, 1.95, 1.25, 1.85, Math.round(sz), 0.22, Math.round(sz) % 3 === 0);
    }

    /* 2A-EXT) "The Space (Mall Senayan City)" North Event Plaza (`x:-3326..-3260, z:4706..4756`) is now owned
       and reconstructed accurately from `SAT-SC-03` by `senayan-city-zone.js` (purged fabricated valet parking lot!). */

    /* ========================================================================
       2B) THE MAJ SENAYAN · SENAYAN NATIONAL GOLF CLUBHOUSE (w228318358, own:true!)
           + REAL OSM ROUNDABOUT BLACK-STONE TIERED FOUNTAIN (-3348.5, 4538.5)
           + POPULATED 3-ISLAND HERRINGBONE PARKING LOT (between real OSM aisles)
           + `SENAYAN AVENUE by Ottolima` TWIN-WING CURVED MAIN GATE (-3261.5, 4555.2)!
           1:1 verified from `step_90_shot_1/2/3` & May 2025 SV `step_129_shot_1`!
       ======================================================================== */
    const rMaj = findRec('w228318358');
    if (rMaj && rMaj.r) {
      const rgM = orient([pts2(rMaj.r[0])])[0];
      const fidMaj = ctx.B_FID?.get('w228318358') ?? -1;

      /* 1) White Stucco 2-Story Colonial-Tropical Clubhouse + Segmental-Arched Colonnade + Charcoal GAF Shingle Wings */
      LMK.put(matAndesite,   ext([rgM], PLINTH_EMBED_Y, 1.15), fidMaj);
      LMK.put(matWhiteClean, ext([safeInset(rgM, 0.25)], 1.15, 9.65), fidMaj);
      LMK.put(matClubGlow,   ext([safeInset(rgM, 0.62)], 1.65, 8.75), fidMaj);
      /* Classical white horizontal belt cornice (between 1F & 2F) + upper crown molding */
      LMK.put(matWhiteClean, ext([scaleRing(rgM, 1.022)], 5.10, 5.58), fidMaj);
      LMK.put(matWhiteClean, ext([scaleRing(rgM, 1.045)], 9.25, 9.90), fidMaj);
      /* Dark charcoal-black GAF architectural shingle hipped wings (`0x282c32`, strict CCW ring!) */
      LMK.put(matCharcRoof,  polyLimasan(scaleRing(rgM, 1.068), 9.85, 3.95, 0.36, 4.4, 4), fidMaj);
      /* Rhythmic white colonial pilasters & segmental-arched colonnade spandrel bays */
      for (const e of edges(rgM, 7)) {
        const nBay = Math.max(3, Math.floor(e.l / 4.2));
        const step = e.l / nBay;
        for (let k = 0; k <= nBay; k++) {
          const u = k * step;
          LMK.put(matWhiteClean, box(e.fr, u, -0.26, 1.15, 0.44, 8.55, 0.56), fidMaj);
          if (k < nBay) {
            /* Upper & lower segmental arch header spandrel + dark window mullion cross */
            LMK.put(matWhiteClean, box(e.fr, u + step * 0.5, -0.22, 4.55, step - 0.32, 0.62, 0.42), fidMaj);
            LMK.put(matWhiteClean, box(e.fr, u + step * 0.5, -0.22, 8.65, step - 0.32, 0.62, 0.42), fidMaj);
            LMK.put(matArtCharc,   box(e.fr, u + step * 0.5,  0.34, 1.65, 0.10, 7.10, 0.14), fidMaj);
          }
        }
      }

      /* 2) Proud Central White Octagonal Clerestory Rotunda Tower (`-3368.5, 4517.5`, `step_90_shot_1/2/3`) */
      const rxO = -3368.5, rzO = 4517.5;
      const gOctBase = new THREE.CylinderGeometry(7.5, 7.7, 5.2, 8).rotateY(Math.PI / 8).translate(rxO, 11.0 + 2.6, rzO);
      LMK.put(matWhiteClean, gOctBase, fidMaj);
      const gOctCorn = new THREE.CylinderGeometry(8.0, 7.7, 0.58, 8).rotateY(Math.PI / 8).translate(rxO, 16.05 + 0.29, rzO);
      LMK.put(matWhiteClean, gOctCorn, fidMaj);
      /* 8 Clerestory windows + white corner pilasters on octagonal drum */
      for (let oi = 0; oi < 8; oi++) {
        const oa = (oi / 8) * Math.PI * 2;
        const wx = rxO + Math.cos(oa) * 7.05, wz = rzO + Math.sin(oa) * 7.05;
        LMK.put(matClubGlow, box(frame(wx, wz, oa + Math.PI * 0.5), 0, 0, 12.6, 3.1, 2.75, 0.35), fidMaj);
        const pa = oa + Math.PI / 8;
        LMK.put(matWhiteClean, box(frame(rxO + Math.cos(pa) * 7.45, rzO + Math.sin(pa) * 7.45, pa), 0, 0, 11.4, 0.46, 4.75, 0.46), fidMaj);
      }
      /* Dark charcoal-black octagonal shingled pyramid crown + white lantern finial */
      const gOctRoof = new THREE.CylinderGeometry(0.45, 8.45, 4.55, 8).rotateY(Math.PI / 8).translate(rxO, 16.58 + 2.275, rzO);
      LMK.put(matCharcRoof,  gOctRoof, fidMaj);
      LMK.put(matWhiteClean, cyl(rxO, rzO, 21.05, 0.85, 0.55, 0.42, 8), fidMaj);
      LMK.put(matBrassGold,  cyl(rxO, rzO, 21.85, 1.35, 0.10, 0.02, 6), fidMaj);

      /* 3) Projecting Radial Steel-Truss & Clear-Glass Porte-Cochere facing Real Roundabout (`x:-3361.5..-3354.5, z:4538.5`) */
      const fPC = frame(-3358.2, 4538.5, 0);
      /* Grounded white classical columns tucked on sidewalk edge (`x=-3359.5`, clr > +2.0 m from `w675242261`!) */
      for (const pz of [-4.6, 4.6]) {
        LMK.put(matWhiteClean, cyl(-3359.5, 4538.5 + pz, PLINTH_EMBED_Y, 5.25, 0.36, 0.32, 10), fidMaj);
        LMK.put(matAndesite,   cyl(-3359.5, 4538.5 + pz, PLINTH_EMBED_Y, 0.65, 0.52, 0.44, 10), fidMaj);
      }
      /* Overhead radial steel-truss skylight canopy cantilevering cleanly over arrival drop-off lane */
      LMK.put(matArtCharc, box(fPC, 0.4, 0, 5.05, 7.6, 0.28, 12.6), fidMaj);
      LMK.put(matBusGlass, box(fPC, 0.4, 0, 5.32, 7.2, 0.08, 12.0), fidMaj);
      LMK.put(lbGlow,      box(fPC, 0.2, 0, 4.94, 6.2, 0.12, 10.6), fidMaj);
      for (let ri = -5; ri <= 5; ri += 2) {
        LMK.put(matArtCharc, tubeBetween([-3361.4, 5.85, 4538.5], [-3354.6, 5.20, 4538.5 + ri * 1.15], 0.065, 6), fidMaj);
      }
      /* TRUE 3D `SENAYAN NATIONAL GOLF CLUB` & `THE MAJ SENAYAN` Channel Letters (proud of colonnade, ZERO flat makeSign!) */
      LMK.put(matArtCharc, box(frame(-3361.0, 4538.5, 0), 0, 0, 5.75, 0.48, 1.35, 13.8), fidMaj);
      put3DText(LMK, matBrassGold, 'SENAYAN NATIONAL GOLF CLUB', -3360.72, 6.18, 4538.5, 1, 0, 0.42, 0.08, fidMaj, 0.10, 0.10);
      LMK.put(matArtCharc, box(frame(-3352.0, 4528.88, 0), 0, 0, 5.65, 10.6, 1.18, 0.44), fidMaj);
      put3DText(LMK, matBrassGold, 'THE MAJ SENAYAN', -3352.0, 5.96, 4529.14, 0, 1, 0.48, 0.09, fidMaj, 0.12, 0.10);

      /* Manicured Clubhouse East Practice Putting Green & Garden Courtyard (`-3330, 4512`, eliminates bare grass gap!) */
      const gPut = new THREE.CylinderGeometry(1, 1, 0.14, 24).scale(9.2, 1, 12.0).translate(-3329.5, 0.17, 4512.0);
      LMK.put(matGolfGreen, gPut, fidMaj);
      const gPutApr = new THREE.CylinderGeometry(1, 1, 0.10, 24).scale(10.6, 1, 13.4).translate(-3329.5, 0.15, 4512.0);
      LMK.put(matGolfFairB, gPutApr, fidMaj);
      for (const [fx, fz] of [[-3332.5, 4506.0], [-3326.5, 4512.5], [-3331.5, 4518.5]]) {
        LMK.put(matWhiteClean, cyl(fx, fz, 0.24, 2.35, 0.035, 0.03, 6), fidMaj);
        LMK.put(matFlagRed,    box(frame(fx + 0.34, fz, 0.15), 0, 0, 2.15, 0.68, 0.38, 0.04), fidMaj);
      }
      LMK.put(matHerringPave, box(frame(-3337.5, 4512.0, 0), 0, 0, 0.14, 2.4, 0.08, 22.0), fidMaj);
      putSeatBench(frame(-3337.8, 4506.0, Math.PI * 0.5), 0, 0, 0.22, 2.2, 1);
      putSeatBench(frame(-3337.8, 4518.0, Math.PI * 0.5), 0, 0, 0.22, 2.2, 1);
      for (const [bx, bz] of [[-3322.0, 4501.0], [-3326.0, 4498.5], [-3333.5, 4498.5], [-3321.5, 4523.5], [-3327.0, 4525.5]]) {
        putBush(bx, bz, 2.1, 1.15, 2.0, Math.round(bz), 0.22, Math.round(bx) % 2 === 0);
      }

      /* Course-Facing 2-Story West Fairway Timber Veranda + Upper Covered Balcony & Dark Fabric Shade Awning (`step_176`!) */
      const fVerM = frame(-3400.6, 4534.5, 0);
      LMK.put(matAndesite,   box(fVerM, 0, 0, PLINTH_EMBED_Y, 6.4, 0.56, 30.0), fidMaj);
      LMK.put(woodLM,        box(fVerM, 0, 0, 0.40, 6.0, 0.16, 29.4), fidMaj);
      LMK.put(matWhiteClean, box(fVerM, -2.85, 0, 0.56, 0.16, 0.92, 29.2), fidMaj);
      /* Upper 2F balcony slab, timber railing, dark-charcoal terrace awning & golfer dining tables */
      LMK.put(woodLM,        box(fVerM, 0.4, 0, 5.15, 5.2, 0.22, 29.2), fidMaj);
      LMK.put(matTeakClub,   box(fVerM, -2.10, 0, 5.38, 0.14, 0.96, 29.0), fidMaj);
      LMK.put(matArtCharc,   box(fVerM, -0.35, 0, 8.95, 5.8, 0.20, 29.4), fidMaj);
      for (let vz = -12.0; vz <= 12.1; vz += 4.8) {
        LMK.put(matWhiteClean, cyl(...fVerM.P(-2.1, vz), 0.56, 8.45, 0.18, 0.16, 8), fidMaj);
        LMK.put(matTeakClub,   cyl(...fVerM.P(-0.2, vz), 0.56, 0.74, 0.58, 0.55, 8), fidMaj);
      }

      /* 4) REAL OSM ROUNDABOUT CIRCULAR BLACK-STONE TIERED WATER FOUNTAIN + TALL INDONESIAN FLAGPOLE (`-3348.5, 4538.5`, `step_182_shot_1`!) */
      const rbx = -3348.5, rbz = 4538.5;
      LMK.put(matAndesite,  cyl(rbx, rbz, PLINTH_EMBED_Y, 0.56, 5.45, 5.25, 24), fidMaj);
      LMK.put(matGolfGreen, cyl(rbx, rbz, 0.40, 0.14, 4.95, 4.95, 24), fidMaj);
      LMK.put(matArtCharc,  cyl(rbx, rbz, 0.50, 0.62, 3.25, 3.15, 24), fidMaj);
      LMK.put(w1Pool,       cyl(rbx, rbz, 1.04, 0.12, 2.88, 2.88, 24), fidMaj);
      LMK.put(matArtCharc,  cyl(rbx, rbz, 1.08, 0.72, 1.75, 1.55, 20), fidMaj);
      LMK.put(w1Pool,       cyl(rbx, rbz, 1.72, 0.10, 1.48, 1.48, 20), fidMaj);
      LMK.put(matArtCharc,  cyl(rbx, rbz, 1.78, 0.78, 0.68, 0.48, 16), fidMaj);
      LMK.put(matWhiteClean,cyl(rbx, rbz, 2.52, 1.15, 0.24, 0.08, 10), fidMaj); /* sculpted foaming water jet */
      /* Tall Arrival Flagpole with Merah-Putih flag flanking the drop-off island (`step_182_shot_1`) */
      LMK.put(matWhiteClean, cyl(rbx + 4.35, rbz - 2.6, 0.42, 11.2, 0.10, 0.05, 8), fidMaj);
      LMK.put(matBrassGold,  new THREE.SphereGeometry(0.14, 8, 8).translate(rbx + 4.35, 11.66, rbz - 2.6), fidMaj);
      LMK.put(matFlagRed,    box(frame(rbx + 5.25, rbz - 2.6, 0.08), 0, 0, 10.65, 1.85, 0.56, 0.04), fidMaj);
      LMK.put(matWhiteClean, box(frame(rbx + 5.25, rbz - 2.6, 0.08), 0, 0, 10.10, 1.85, 0.56, 0.04), fidMaj);
      for (let fi = 0; fi < 10; fi++) {
        const fa = (fi / 10) * Math.PI * 2;
        putBush(rbx + Math.cos(fa) * 4.15, rbz + Math.sin(fa) * 4.15, 1.15, 0.68, 1.15, fi, 0.48, fi % 2 === 0);
        if (fi % 2 === 0) LMK.put(lbGlow, cyl(rbx + Math.cos(fa) * 3.45, rbz + Math.sin(fa) * 3.45, 0.54, 0.22, 0.09, 0.09, 6), fidMaj);
      }

      /* 5) POPULATED 3-ISLAND HERRINGBONE PARKING LOT (strictly between live OSM aisles w1034802500/499 & w557537660!) */
      const majCarMats = [matCarObsid, matCarPearl, matCarNavy, matCarSilv, matCarObsid, matCarPearl, matCarSilv];
      const parkingIslands = [
        { cx: -3306.5, w: 9.4, z0: 4508.5, z1: 4536.5 },
        { cx: -3289.8, w: 9.2, z0: 4508.5, z1: 4536.5 },
        { cx: -3273.8, w: 7.6, z0: 4507.5, z1: 4535.5 },
      ];
      let pCarIdx = 0;
      for (const isl of parkingIslands) {
        const lenZ = isl.z1 - isl.z0;
        const czI = (isl.z0 + isl.z1) * 0.5;
        LMK.put(matHerringPave, box(frame(isl.cx, czI, 0), 0, 0, 0.125, isl.w, 0.06, lenZ), fidMaj);
        /* Shaded central planter bump-outs with compact trees & warm lamp bollards */
        for (const tz of [isl.z0 + 3.2, isl.z1 - 3.2]) {
          LMK.put(matAndesite, box(frame(isl.cx, tz, 0), 0, 0, 0.18, 2.4, 0.26, 2.4), fidMaj);
          pushProtTree(isl.cx, tz, pCarIdx % 2 === 0 ? 11 : 3, 0.94, 0.72);
          putBush(isl.cx, tz, 1.55, 0.85, 1.55, Math.round(tz), 0.34);
          pCarIdx++;
        }
        /* Painted stalls, wheel stops, & parked luxury sedans/SUVs */
        for (let pz = isl.z0 + 7.2; pz <= isl.z1 - 6.6; pz += 3.3) {
          LMK.put(matWhiteClean, box(frame(isl.cx, pz - 1.55, 0), 0, 0, 0.185, isl.w - 0.8, 0.02, 0.10), fidMaj);
          LMK.put(matAndesite,   box(frame(isl.cx, pz, 0), 0, 0, 0.185, 0.24, 0.14, 1.85), fidMaj);
          if (pCarIdx % 3 !== 2) {
            putParkCar(isl.cx - 2.1, pz,  0.03, majCarMats[pCarIdx % majCarMats.length], 0.185);
          }
          if (isl.w > 8.5 && pCarIdx % 4 !== 1) {
            putParkCar(isl.cx + 2.1, pz, Math.PI - 0.03, majCarMats[(pCarIdx + 2) % majCarMats.length], 0.185);
          }
          pCarIdx++;
        }
      }

      /* 6) 1:1 MAY 2025 `SENAYAN AVENUE by Ottolima` TWIN-WING CURVED MAIN GATE (`-3261.5, 4555.2`, clr=+4.01 m!)
            Verified from May 2025 Street View (`step_129_shot_1`): reddish-grey herringbone entry apron,
            centered matte-black granite monolith w/ TRUE 3D gold `SENAYAN AVENUE` channel letters,
            twin gracefully curved white canopy entrance wings spanning outbound (z=4549.5) & inbound (z=4561.0)
            boom-gate lanes, flanked by white classical masonry piers & black wrought-iron railings! */
      const gx = -3261.5, gz = 4555.2;
      LMK.put(matHerringPave, box(frame(gx, gz, 0), 0, 0, 0.115, 11.5, 0.04, 24.0), fidMaj);
      /* Centered Matte-Black Granite Monument Wall + Gold 3D `SENAYAN AVENUE` + `BY OTTOLIMA` (`clr=+4.01 m`) */
      LMK.put(matAndesite,  box(frame(gx, gz, 0), 0, 0, PLINTH_EMBED_Y, 2.8, 0.56, 5.4), fidMaj);
      LMK.put(matArtCharc,  box(frame(gx, gz, 0), 0, 0, 0.40, 1.95, 3.45, 4.65), fidMaj);
      LMK.put(matBrassGold, box(frame(gx + 0.96, gz, 0), 0, 0, 0.55, 0.08, 3.15, 0.10), fidMaj);
      LMK.put(matBrassGold, box(frame(gx + 0.96, gz - 2.1, 0), 0, 0, 0.55, 0.08, 3.15, 0.10), fidMaj);
      LMK.put(matBrassGold, box(frame(gx + 0.96, gz + 2.1, 0), 0, 0, 0.55, 0.08, 3.15, 0.10), fidMaj);
      LMK.put(lbGlow,       box(frame(gx + 1.15, gz, 0), 0, 0, 0.44, 0.16, 0.14, 4.2), fidMaj);
      LMK.put(lbGlow,       box(frame(gx + 1.02, gz, 0), 0, 0, 3.68, 0.16, 0.12, 4.2), fidMaj);
      put3DText(LMK, matBrassGold, 'SENAYAN', -3260.48, 2.38, gz, 1, 0, 0.48, 0.08, fidMaj, 0.12, 0.10);
      put3DText(LMK, matBrassGold, 'AVENUE',  -3260.48, 1.72, gz, 1, 0, 0.48, 0.08, fidMaj, 0.12, 0.10);
      put3DText(LMK, matCreamCush, 'BY OTTOLIMA', -3260.48, 1.18, gz, 1, 0, 0.22, 0.05, fidMaj, 0.14, 0.08);
      /* Guard Kiosk & Dual Automated Boom Barriers mounted strictly inside center median island */
      LMK.put(matArtCharc,   box(frame(gx - 3.6, gz, 0), 0, 0, 0.16, 2.6, 2.85, 2.2), fidMaj);
      LMK.put(matBusGlass,   box(frame(gx - 3.6, gz, 0), 0, 0, 1.15, 2.68, 1.25, 2.26), fidMaj);
      LMK.put(matWhiteClean, box(frame(gx - 3.6, gz, 0), 0, 0, 2.98, 3.1, 0.18, 2.6), fidMaj);
      for (const sd of [-1, 1]) {
        const bz = gz + sd * 1.45;
        LMK.put(matArtCharc, box(frame(gx - 1.9, bz, 0), 0, 0, 0.18, 0.45, 1.15, 0.45), fidMaj);
        LMK.put(matBinYel,   box(frame(gx - 1.9, bz + sd * 2.1, 0), 0, 0, 1.05, 0.10, 0.12, 3.85), fidMaj);
      }
      /* North (`-3261.5, 4545.2`, clr=2.49 m) & South (`-3261.5, 4565.2`, clr=2.39 m) Classical White Masonry Gate Piers */
      for (const pz of [4545.2, 4565.2]) {
        LMK.put(matAndesite,   box(frame(gx, pz, 0), 0, 0, PLINTH_EMBED_Y, 2.6, 0.56, 2.2), fidMaj);
        LMK.put(matWhiteClean, box(frame(gx, pz, 0), 0, 0, 0.40, 2.1, 4.35, 1.75), fidMaj);
        LMK.put(matWhiteClean, box(frame(gx, pz, 0), 0, 0, 4.70, 2.45, 0.34, 2.1), fidMaj);
        /* Flanking white low classical perimeter wall + matte-black wrought-iron vertical fence balusters */
        const dir = pz < gz ? -1 : 1;
        LMK.put(matWhiteClean, box(frame(gx, pz + dir * 2.8, 0), 0, 0, PLINTH_EMBED_Y, 0.55, 1.05, 4.4), fidMaj);
        LMK.put(matArtCharc,   box(frame(gx, pz + dir * 2.8, 0), 0, 0, 2.15, 0.12, 0.10, 4.3), fidMaj);
        for (let bi = 0; bi < 7; bi++) {
          LMK.put(matArtCharc, box(frame(gx, pz + dir * (1.1 + bi * 0.55), 0), 0, 0, 0.90, 0.08, 1.28, 0.08), fidMaj);
        }
      }
      /* Twin Gracefully Curved White Canopy Entrance Wings arching over both boom-gate lanes! */
      for (const sd of [-1, 1]) {
        const zInner = gz + sd * 1.8;
        const zOuter = sd < 0 ? 4545.2 : 4565.2;
        const nSeg = 6;
        for (let s = 0; s < nSeg; s++) {
          const t0 = s / nSeg, t1 = (s + 1) / nSeg, tm = (t0 + t1) * 0.5;
          const za = zInner + (zOuter - zInner) * t0;
          const zb = zInner + (zOuter - zInner) * t1;
          const zm = (za + zb) * 0.5;
          const ya = 4.35 + Math.sin(t0 * Math.PI) * 1.45;
          const yb = 4.35 + Math.sin(t1 * Math.PI) * 1.45;
          const ym = (ya + yb) * 0.5;
          const segLen = Math.hypot(zb - za, yb - ya);
          const pitch = Math.atan2(yb - ya, (zb - za) * sd);
          const gWing = new THREE.BoxGeometry(5.6, 0.24, segLen + 0.18).rotateX(-pitch * sd).translate(gx, ym, zm);
          LMK.put(matCreamCush, gWing, fidMaj);
          const gTrim = new THREE.BoxGeometry(5.72, 0.09, segLen + 0.16).rotateX(-pitch * sd).translate(gx, ym - 0.15, zm);
          LMK.put(matArtCharc, gTrim, fidMaj);
          LMK.put(matArtCharc, tubeBetween([gx - 2.3, ya - 0.12, za], [gx - 2.3, yb - 0.12, zb], 0.09, 6), fidMaj);
          LMK.put(matArtCharc, tubeBetween([gx + 2.3, ya - 0.12, za], [gx + 2.3, yb - 0.12, zb], 0.09, 6), fidMaj);
          LMK.put(lbGlow, new THREE.BoxGeometry(4.2, 0.09, segLen * 0.90).rotateX(-pitch * sd).translate(gx, ym - 0.21, zm), fidMaj);
          void tm;
        }
      }

      /* 6 Staged Golf Carts cleanly beside Clubhouse South staging apron (clear of w675242234!) + curated palms */
      for (let g = 0; g < 6; g++) {
        putGolfCart(-3366.0 - (g % 3) * 3.1, 4552.5 + Math.floor(g / 3) * 3.4, 0.08, 0.22);
      }
      for (const [tx, tz, sp] of [
        [-3334, 4496, 3], [-3352, 4484, 11], [-3386, 4484, 3],
        [-3388, 4554, 3], [-3408, 4504, 3],  [-3408, 4538, 3],
        [-3259.5, 4541.5, 3], [-3259.5, 4569.5, 3],
      ]) pushProtTree(tx, tz, sp, 1.06, 0.70);
      for (let dx = -3334; dx <= -3268; dx += 11) {
        LMK.put(matArtCharc, cyl(dx, 4546.8, 0.18, 0.90, 0.08, 0.07, 6), fidMaj);
        LMK.put(lbGlow,      cyl(dx, 4546.8, 1.04, 0.14, 0.09, 0.09, 6), fidMaj);
      }
    }

    /* ========================================================================
       2B-EXT) ACTA BRASSERIE (w1516167271, own:true! x: -3350..-3328.5, z: 3661..3679)
               & PATAL SENAYAN CREEKSIDE GARDEN (persis bagian atas citra satelit Alex!)
               Contemporary tropical teak-charcoal-glass dining pavilion + outdoor
               parasol garden terrace + lakeside wooden deck + lush riparian forest!
       ======================================================================== */
    {
      const rActa = findRec('w1516167271');
      if (rActa && rActa.r) {
        const rgA = orient([pts2(rActa.r[0])])[0];
        LMK.put(matDjpStone, ext([rgA], -0.15, 1.05), -1);
        LMK.put(matClubGlow, ext([safeInset(rgA, 0.35)], 1.05, 6.2), -1);
        LMK.put(matArtCharc, ext([scaleRing(rgA, 1.04)], 6.0, 6.75), -1);
        LMK.put(matBaliRoof, polyLimasan(scaleRing(rgA, 1.12), 6.70, 2.75, 0.35, 3.2, 4), -1);
        LMK.put(lbGlow,      ext([scaleRing(rgA, 1.01)], 5.75, 5.95), -1);
        for (const e of edges(rgA, 5)) {
          const nC = Math.max(3, Math.floor(e.l / 3.2));
          for (let k = 0; k <= nC; k++) LMK.put(matTeakClub, box(e.fr, (k / nC) * e.l, -0.22, 1.0, 0.20, 5.1, 0.34), -1);
        }
        const matActaSign = makeSign('actaBrassSign', 'ACTA BRASSERIE', 'SENAYAN PARK · ALL-DAY TROPICAL DINING', '#1d2420', '#f6f0e2', '#c8a050', 1024, 210);
        putArchSign(matActaSign, 11.5, 1.9, frame(-3327.6, 3670.0, 0), 0, 0, 6.3, Math.PI * 0.5);
        putArchSign(matActaSign, 11.5, 1.9, frame(-3339.2, 3680.2, 0), 0, 0, 6.3, 0);
      }
      /* Connected ACTA Brasserie Outdoor Garden Dining Terrace (`-3324.5, 3674.0`, abutting ACTA's East/South glass gable!)
         Verified `step_174_shot_1` & `step_186_shot_1`: herringbone stone paving, timber pergola w/ globe pendants,
         8-sector dark-charcoal & cream striped parasols, teak X-frame tables & framed stone planters!
         (PURGED bogus floating wooden dock `fDkN` & submerged waste bins that were colliding inside pond `w403736631`!) */
      const yActaT = dryGroundY(-3324.5, 3674.0);
      const fTerr = frame(-3324.5, 3674.0, -0.06);
      LMK.put(matAndesite,    box(fTerr, 0, 0, yActaT - 0.15, 13.6, 0.52, 16.4), -1);
      LMK.put(matHerringPave, box(fTerr, 0, 0, yActaT + 0.34, 12.8, 0.10, 15.6), -1);
      /* Timber-beamed open pergola bay hugging ACTA's east facade + glowing warm globe pendants */
      for (const [pu, pv] of [[-5.6, -6.4], [-1.2, -6.4], [-5.6, 0.0], [-1.2, 0.0], [-5.6, 6.4], [-1.2, 6.4]]) {
        LMK.put(matTeakClub, cyl(...fTerr.P(pu, pv), yActaT + 0.44, 3.35, 0.11, 0.10, 6), -1);
      }
      LMK.put(matArtCharc, box(fTerr, -3.4, 0, yActaT + 3.74, 4.8, 0.18, 13.6), -1);
      for (let rv = -6.0; rv <= 6.1; rv += 1.5) {
        LMK.put(matTeakClub, box(fTerr, -3.4, rv, yActaT + 3.64, 4.4, 0.14, 0.12), -1);
        if (Math.abs(rv) <= 4.5 && Math.round(rv) % 3 === 0) {
          const [gx, gz] = fTerr.P(-3.4, rv);
          LMK.put(lbGlow, new THREE.SphereGeometry(0.14, 6, 6).translate(gx, yActaT + 3.15, gz), -1);
        }
      }
      /* 4 Authentic 8-Sector Charcoal-and-Cream Striped Octagonal Parasols + Teak X-Frame Tables */
      for (const [pu, pv] of [[2.8, -4.6], [2.8, 0.2], [2.8, 5.0], [-3.4, -3.2], [-3.4, 3.2]]) {
        const [ux, uz] = fTerr.P(pu, pv);
        putResortXTable(ux, uz, -0.06, yActaT + 0.44, -1);
        if (pu > 0) putResortParasol(ux, uz, yActaT + 0.44, 1.45, 2.62, -1, matArtCharc);
      }
      /* Framed stone planter borders + warm landscape bollards outlining ACTA terrace */
      LMK.put(matAndesite, box(fTerr, 6.2, 0, yActaT + 0.32, 0.65, 0.56, 15.2), -1);
      for (let pv = -5.5; pv <= 5.6; pv += 3.6) {
        const [bx, bz] = fTerr.P(6.2, pv);
        putBush(bx, bz, 1.25, 0.78, 1.85, Math.round(bz), 0.54, Math.round(pv) % 2 === 0);
      }
      /* Riparian & Forest Canopy surrounding ACTA Brasserie, w403736629 Forest & Kali Grogol North Bank (strictly clear of w403736631/630 water!) */
      const actaTrees = [
        [-3362, 3656, 0], [-3375, 3672, 6], [-3360, 3688, 1], [-3344, 3698, 11],
        [-3312, 3656, 3], [-3298, 3656, 6], [-3284, 3662, 11], [-3278, 3684, 3],
        [-3378, 3714, 0], [-3366, 3740, 6], [-3356, 3770, 1], [-3352, 3798, 11],
        [-3358, 3826, 6], [-3342, 3846, 3], [-3312, 3844, 11], [-3280, 3822, 6],
        [-3276, 3798, 3], [-3274, 3754, 11], [-3276, 3712, 3],
      ];
      for (let i = 0; i < actaTrees.length; i++) {
        const [tx, tz, sp] = actaTrees[i];
        if (waterPolys.some(wp => pointInPoly(tx, tz, wp))) continue;
        pushProtTree(tx, tz, sp, 1.06 + (i % 3) * 0.12, 0.70);
        putBush(tx + 2.4, tz - 1.8, 2.4 + (i % 3) * 0.5, 1.6 + (i % 2) * 0.4, 2.3 + (i % 3) * 0.4, i, 0.22, i % 6 === 0);
      }
    }

    /* ========================================================================
       2C) KORIDOR BOULEVARD MEWAH JL. ASIA AFRIKA (z=3640..4975), MASSIVE
           ROADSIDE BUSH WALL (SENAYAN CITY -> CORK&SCREW -> SENAYAN GOLF ->
           JL. PATAL SENAYAN) + PUBLIC STREETSCAPE & BUS STOP SHELTERS!
       ======================================================================== */
    {

      /* A) Plaza Senayan east buffer & Senayan City sidewalks (`z >= 4506`) are owned exclusively by `senayan-asia-afrika-corridor.js` (zero duplicate medians/sidewalks!). */
      /* Continuous granite sidewalk segments curving along Jl. Asia Afrika North (z = 3888..4600, both West & East!) */
      for (let zs = 3895; zs < 4600; zs += 22) {
        const zMid = zs + 11;
        const wx0 = asiaAfrikaWestX(zs), wx1 = asiaAfrikaWestX(zs + 22);
        const ex0 = asiaAfrikaEastX(zs), ex1 = asiaAfrikaEastX(zs + 22);
        const angW = Math.atan2(wx1 - wx0, 22), angE = Math.atan2(ex1 - ex0, 22);
        LMK.put(stoneLM, box(frame((wx0 + wx1) * 0.5 + 1.4, zMid, -angW), 0, 0, 0.08, 3.8, 0.14, 23.2), -1);
        if (Math.abs(zMid - 4253) > 20 && Math.abs(zMid - 4148) > 24) {
          LMK.put(stoneLM, box(frame((ex0 + ex1) * 0.5 - 1.0, zMid, -angE), 0, 0, 0.08, 3.8, 0.14, 23.2), -1);
        }
      }

      /* B1) MASSIVE 3-TIER ROADSIDE TROPICAL BUSH WALL — RIGHT BESIDE SENAYAN CITY (z=4756..4932) ->
             CORK&SCREW (z=4658..4742) -> FULL SENAYAN GOLF PERIMETER (z=3888..4658) -> ACTA NORTH (z=3640..3852)!
             Skips ONLY verified vehicle driveway mouths! */
      let bwIdx = 0;
      for (let z = 3642; z <= 4932; z += 4.6) {
        /* Skip exact road crossings & vehicle entrances:
           - Jl. Patal Senayan intersection (3852..3887)
           - The MAJ / Senayan Golf main entrance (4532..4566)
           - Cork&Screw entry (4668..4690) & valet/north road entry (4734..4755)
           - Senayan City main drop-off mouth (4808..4851) */
        const skipEntrance =
          (z >= 3852 && z <= 3887) ||
          (z >= 4538 && z <= 4570) ||
          (z >= 4668 && z <= 4695) ||
          (z >= 4700 && z <= 4755) ||
          (z >= 4756 && z <= 4932); // Senayan City east forecourt owned by senayan-gbk-dpr.js + senayan-asia-afrika-corridor.js
        if (skipEntrance) { bwIdx++; continue; }

        const bxEdge = asiaAfrikaWestX(z);
        const hVar = ((bwIdx * 17) % 7) / 6; // deterministic 0..1 organic variation
        const isSenayanCity = z >= 4756;
        const isGolfPerim   = z >= 3888 && z < 4614;

        if (isSenayanCity) {
          /* BESIDE SENAYAN CITY: Lush raised granite planter curb + MASSIVE 2-tier dense roadside bush wall
             sitting 100% clear of service lanes w1232203871 (-3255), w1503119101 (-3270.5) & w1043601093 (-3265.5)
             so ZERO bushes get culled by roadNear() — PLUS towering foundation bushes hugging Senayan City's East terrace! */
          if (z < 4808) {
            /* North wing beside Panin Tower & Senayan City NE (clear pocket x = -3261.8..-3265.4 + foundation x = -3277..-3281) */
            if (bwIdx % 2 === 0) LMK.put(matAndesite, box(frame(-3263.5, z, 0), 0, 0, 0.14, 4.6, 0.44, 9.2), -1);
            putBush(-3262.0, z,        3.3 + hVar * 1.0, 2.2 + hVar * 0.8, 3.8 + hVar * 0.9, bwIdx,     0.48, bwIdx % 8 === 0);
            putBush(-3265.2, z + 2.2,  3.8 + hVar * 1.1, 2.7 + hVar * 0.9, 4.2 + hVar * 1.0, bwIdx + 3, 0.44);
            putBush(-3278.5, z + 1.0,  3.6 + hVar * 1.0, 2.4 + hVar * 0.8, 4.0 + hVar * 0.9, bwIdx + 5, 0.28, bwIdx % 10 === 0);
          } else {
            /* South wing beside Senayan City SE & SCTV Tower (clear pocket x = -3258.5..-3261.4 + foundation x = -3274..-3279, skip fountain!) */
            if (bwIdx % 2 === 0) LMK.put(matAndesite, box(frame(-3259.8, z, 0), 0, 0, 0.14, 3.6, 0.44, 9.2), -1);
            putBush(-3258.8, z,        3.2 + hVar * 0.9, 2.1 + hVar * 0.8, 3.8 + hVar * 0.9, bwIdx,     0.48, bwIdx % 9 === 0);
            putBush(-3261.2, z + 2.2,  3.6 + hVar * 1.0, 2.6 + hVar * 0.9, 4.2 + hVar * 1.0, bwIdx + 2, 0.44);
            if (z < 4904) {
              putBush(-3276.0, z + 1.5, 3.5 + hVar * 1.0, 2.3 + hVar * 0.8, 3.9 + hVar * 0.9, bwIdx + 4, 0.28);
            }
          }
        } else if (isGolfPerim) {
          /* ALONG SENAYAN GOLF CLUB EAST BORDER (Jl. Asia Afrika, z=3888..4614 — 1:1 VERIFIED Apr 2026 & May 2025 SV!):
             - z >= 4520 (Main Entrance Stretch): Classical white plastered piers w/ cornice caps & ball finials +
               low white plinth + dark charcoal iron picket panels backed by pucuk merah hedges!
             - z = 4150..4520 (Mid-South opposite Fairmont): ~2.4 m weathered precast concrete panel-and-post wall
               backed by dense green bamboo + tall 16 m dark-green steel golf netting poles & tensioned safety net!
             - z = 3888..4150 (Mid-North): ~2.5 m white/weathered precast concrete panel-and-post wall + bamboo screen! */
          const wxWall = bxEdge - 1.5;
          const yW = dryGroundY(wxWall, z);
          if (roadClr(wxWall, z) >= 0.70) {
            if (z >= 4520) {
              /* Classical White Masonry Piers + Dark Iron Picket Fence (`step_25_shot_1` Apr 2026 SV!) */
              LMK.put(matWhiteClean, box(frame(wxWall, z, 0), 0, 0, yW - 0.15, 0.34, 0.95, 4.68), -1);
              LMK.put(matArtCharc,   box(frame(wxWall, z, 0), 0, 0, yW + 2.18, 0.08, 0.08, 4.62), -1);
              LMK.put(matArtCharc,   box(frame(wxWall, z, 0), 0, 0, yW + 0.98, 0.08, 0.08, 4.62), -1);
              for (let pi = -1.8; pi <= 1.81; pi += 0.60) {
                LMK.put(matArtCharc, box(frame(wxWall, z + pi, 0), 0, 0, yW + 0.80, 0.06, 1.48, 0.06), -1);
              }
              if (bwIdx % 2 === 0) {
                LMK.put(matWhiteClean, box(frame(wxWall, z - 2.3, 0), 0, 0, yW - 0.15, 0.56, 2.55, 0.56), -1);
                LMK.put(matWhiteClean, box(frame(wxWall, z - 2.3, 0), 0, 0, yW + 2.38, 0.68, 0.16, 0.68), -1);
                LMK.put(matWhiteClean, new THREE.SphereGeometry(0.18, 8, 8).translate(wxWall, yW + 2.68, z - 2.3), -1);
              }
            } else {
              /* Weathered Precast Concrete Panel-and-Post Perimeter Wall (~2.45 m tall, May 2025 SV!) */
              LMK.put(matAndesite, box(frame(wxWall, z, 0), 0, 0, yW - 0.15, 0.36, 0.65, 4.70), -1);
              LMK.put(matDjpStone, box(frame(wxWall, z, 0), 0, 0, yW + 0.48, 0.24, 1.98, 4.64), -1);
              LMK.put(matAndesite, box(frame(wxWall, z, 0), 0, 0, yW + 2.44, 0.34, 0.14, 4.70), -1);
              LMK.put(matAndesite, box(frame(wxWall, z - 2.3, 0), 0, 0, yW - 0.15, 0.40, 2.72, 0.38), -1);
            }
          }
          /* Lush green bamboo culm screen & multi-tier tropical hedge behind the wall */
          for (let ci = -1.6; ci <= 1.61; ci += 1.05) {
            LMK.put(matBambooWall, cyl(wxWall - 1.15, z + ci, yW + 0.10, 3.8 + hVar * 0.9, 0.065, 0.045, 5), -1);
          }
          putBush(wxWall - 1.9, z,       2.8 + hVar * 0.7, 1.95 + hVar * 0.55, 3.6 + hVar * 0.7, bwIdx,     0.22, bwIdx % 11 === 0);
          putBush(wxWall - 4.4, z + 2.1, 3.8 + hVar * 0.9, 2.75 + hVar * 0.85, 4.4 + hVar * 0.9, bwIdx + 2, 0.22);
          /* Tall 16 m Dark-Green Steel Golf Safety Netting Poles + Horizontal Cables + Mesh (z=4150..4610, VERIFIED `step_157_shot_1`!) */
          if (bwIdx % 4 === 0 && z >= 4150 && z <= 4610 && roadClr(wxWall - 2.2, z) >= 1.2) {
            const netX = wxWall - 2.2;
            const yNet = dryGroundY(netX, z);
            LMK.put(matForestCol,    cyl(netX, z, yNet - 0.15, 16.4, 0.16, 0.10, 6), -1);
            LMK.put(matGolfPerimNet, box(frame(netX, z + 9.2, 0), 0, 0, yNet + 2.4, 0.10, 13.8, 18.4), -1);
            LMK.put(matArtCharc,     box(frame(netX, z + 9.2, 0), 0, 0, yNet + 16.2, 0.12, 0.12, 18.4), -1);
            LMK.put(matArtCharc,     box(frame(netX, z + 9.2, 0), 0, 0, yNet + 9.4,  0.08, 0.08, 18.4), -1);
          }
        } else if (z >= 4614 && z < 4700) {
          /* Cork & Screw Jl. Asia Afrika West Bamboo Screen Wall + Tall Golf Safety Netting (1:1 verified May 2025 SV):
             low compound masonry plinth + dark-green metal sidewalk guardrail + dense 3.8 m green bamboo culms! */
          const wxCork = bxEdge - 1.65;
          const yCk = dryGroundY(wxCork, z);
          if (roadClr(wxCork, z) >= 0.75) {
            LMK.put(matAndesite,  box(frame(wxCork, z, 0), 0, 0, yCk - 0.15, 0.34, 0.82, 4.55), -1);
            LMK.put(matForestCol, box(frame(wxCork, z, 0), 0, 0, yCk + 1.34, 0.08, 0.10, 4.55), -1);
            for (let ci = -1.6; ci <= 1.61; ci += 0.8) {
              LMK.put(matForestCol,  box(frame(wxCork, z + ci, 0), 0, 0, yCk + 0.66, 0.06, 0.72, 0.06), -1);
              LMK.put(matBambooWall, cyl(wxCork - 0.95 - (Math.abs(ci) * 0.12), z + ci, yCk + 0.18, 3.6 + hVar * 0.75, 0.065, 0.045, 5), -1);
              LMK.put(matBambooWall, cyl(wxCork - 1.35, z + ci + 0.32, yCk + 0.18, 3.2 + hVar * 0.65, 0.055, 0.040, 5), -1);
            }
            putBush(wxCork - 1.8, z, 2.0 + hVar * 0.4, 2.2 + hVar * 0.5, 3.0 + hVar * 0.5, bwIdx, 0.22);
          }
        } else {
          /* ACTA / North Pond Jl. Asia Afrika Perimeter Wall (z=3642..3852, 1:1 VERIFIED May 2025 SV!):
             ~2.5 m weathered precast concrete panel-and-post wall backed densely by tall green bamboo! */
          const wxAct = bxEdge - 1.6;
          const yAc = dryGroundY(wxAct, z);
          if (roadClr(wxAct, z) >= 0.75) {
            LMK.put(matAndesite, box(frame(wxAct, z, 0), 0, 0, yAc - 0.15, 0.36, 0.62, 4.70), -1);
            LMK.put(matDjpStone, box(frame(wxAct, z, 0), 0, 0, yAc + 0.45, 0.24, 1.98, 4.64), -1);
            LMK.put(matAndesite, box(frame(wxAct, z, 0), 0, 0, yAc + 2.42, 0.34, 0.14, 4.70), -1);
            LMK.put(matAndesite, box(frame(wxAct, z - 2.3, 0), 0, 0, yAc - 0.15, 0.40, 2.68, 0.38), -1);
          }
          for (let ci = -1.6; ci <= 1.61; ci += 1.1) {
            LMK.put(matBambooWall, cyl(wxAct - 1.05, z + ci, yAc + 0.10, 3.8 + hVar * 0.8, 0.065, 0.045, 5), -1);
          }
          putBush(wxAct - 2.1, z,       2.8 + hVar * 0.7, 1.85 + hVar * 0.60, 3.4 + hVar * 0.8, bwIdx,     0.22, bwIdx % 8 === 0);
          putBush(wxAct - 4.5, z + 2.0, 3.4 + hVar * 0.9, 2.45 + hVar * 0.75, 3.8 + hVar * 0.9, bwIdx + 4, 0.22);
        }
        bwIdx++;
      }

      /* B2) COMPLETE REAL-WORLD PERIMETER WALLS & SAFETY NETTING ON NORTH, INTERNAL PATAL SENAYAN, WEST & SW BORDERS!
             Helper walks exact OSM road-aligned segments with strict roadClr >= 0.75 clearance & terrain draping! */
      const buildGolfPerimWall = (polyPts, opts = {}) => {
        const { wallH = 2.55, withNet = false, netSide = 1, bambooSide = 1, bushSide = 1, skipPred = null } = opts;
        let segIdx = 0;
        for (let i = 0; i < polyPts.length - 1; i++) {
          const [ax, az] = polyPts[i], [bx, bz] = polyPts[i + 1];
          const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
          if (len < 1.0) continue;
          const ang = Math.atan2(dz, dx);
          const nx = -dz / len, nz = dx / len; // unit left normal (course interior normal when sign matches)
          const step = 4.8;
          const nSteps = Math.max(1, Math.round(len / step));
          const ds = len / nSteps;
          for (let s = 0; s < nSteps; s++) {
            const tm = (s + 0.5) / nSteps;
            const wx = ax + dx * tm, wz = az + dz * tm;
            if (skipPred && skipPred(wx, wz)) { segIdx++; continue; }
            if (roadClr(wx, wz) < 0.75) { segIdx++; continue; }
            const y0 = dryGroundY(wx, wz);
            const fW = frame(wx, wz, ang);
            /* Grounded concrete plinth + weathered precast concrete panels + masonry pilaster + cap */
            LMK.put(matAndesite, box(fW, 0, 0, y0 - 0.15, ds + 0.12, 0.62, 0.36), -1);
            LMK.put(matDjpStone, box(fW, 0, 0, y0 + 0.45, ds + 0.06, wallH - 0.55, 0.24), -1);
            LMK.put(matAndesite, box(fW, 0, 0, y0 + wallH - 0.12, ds + 0.14, 0.14, 0.36), -1);
            LMK.put(matAndesite, box(fW, -ds * 0.5, 0, y0 - 0.15, 0.40, wallH + 0.24, 0.42), -1);
            /* Overhanging green bamboo screen + dense tropical shrub backing on course interior */
            const hVar = ((segIdx * 13) % 5) / 4;
            const bmX = wx + nx * bambooSide * 1.15, bmZ = wz + nz * bambooSide * 1.15;
            LMK.put(matBambooWall, cyl(bmX, bmZ, y0 + 0.10, wallH + 1.45 + hVar * 0.85, 0.065, 0.045, 5), -1);
            if (segIdx % 2 === 0) {
              const bsX = wx + nx * bushSide * 2.2, bsZ = wz + nz * bushSide * 2.2;
              putBush(bsX, bsZ, 3.0 + hVar * 0.8, 2.0 + hVar * 0.6, 2.8 + hVar * 0.7, segIdx, 0.22, segIdx % 12 === 0);
            }
            /* Tall 16 m dark-green steel golf safety netting poles + tensioned mesh where verified (Jl. Patal Senayan I!) */
            if (withNet && segIdx % 4 === 0) {
              const netX = wx + nx * netSide * 1.85, netZ = wz + nz * netSide * 1.85;
              const yNet = dryGroundY(netX, netZ);
              LMK.put(matForestCol,    cyl(netX, netZ, yNet - 0.15, 16.2, 0.15, 0.10, 6), -1);
              const nSpan = ds * 4.05;
              const fNet = frame(netX + (dx / len) * ds * 1.5, netZ + (dz / len) * ds * 1.5, ang);
              LMK.put(matGolfPerimNet, box(fNet, 0, 0, yNet + 2.4, nSpan, 13.6, 0.10), -1);
              LMK.put(matArtCharc,     box(fNet, 0, 0, yNet + 16.0, nSpan, 0.12, 0.12), -1);
              LMK.put(matArtCharc,     box(fNet, 0, 0, yNet + 9.2,  nSpan, 0.08, 0.08), -1);
            }
            segIdx++;
          }
        }
      };

      /* B2-1) INTERNAL CROSSING: JL. PATAL SENAYAN SOUTH SIDE (~3.6 m two-tier concrete block wall, May 2025 SV `step_104_shot_1`!) */
      buildGolfPerimWall([
        [-3546.0, 3887.8], [-3397.5, 3879.5], [-3375.5, 3879.2], [-3274.0, 3874.2],
      ], { wallH: 3.55, withNet: false, bambooSide: 1, bushSide: 1, skipPred: (x) => x > -3400 && x < -3372 });
      /* North side of Jl. Patal Senayan bordering ACTA park (east of Kali Grogol) */
      buildGolfPerimWall([
        [-3372.0, 3865.2], [-3272.0, 3856.0],
      ], { wallH: 2.35, withNet: false, bambooSide: -1, bushSide: -1 });
      /* North Border along GBK Arena / Hotel Mulia service road (`z=3627`, May 2025 SV `step_78_shot_1`!) */
      buildGolfPerimWall([
        [-3458.0, 3628.0], [-3398.0, 3628.0], [-3360.0, 3626.0], [-3266.0, 3626.0],
      ], { wallH: 2.45, withNet: false, bambooSide: 1, bushSide: 1, skipPred: (x) => x > -3397 && x < -3362 });
      /* B2-2) WEST BORDER: JL. PATAL SENAYAN I (w28789360, offset +4.2 m East of centerline) —
               ~2.6 m ivy-draped concrete wall + TALL 16 m DARK-GREEN GOLF SAFETY NETTING (1:1 Nov 2024 SV `step_122_shot_1`!) */
      buildGolfPerimWall([
        [-3546.8, 3888.5], [-3562.8, 3973.0], [-3588.8, 4144.5], [-3591.3, 4158.5],
        [-3609.3, 4260.0], [-3611.5, 4298.5], [-3615.5, 4363.0],
      ], { wallH: 2.65, withNet: true, netSide: -1, bambooSide: -1, bushSide: -1 });
      /* B2-3) SOUTH-WEST BORDER: JL. SIMPRUG GOLF I (w498437811 + w498437809, offset +4.8 m East of centerline) —
               ~2.6 m concrete/masonry wall heavily overgrown with palms & shrubs (1:1 Mar 2022 SV, no tall netting!) */
      buildGolfPerimWall([
        [-3590.2, 4402.0], [-3589.7, 4473.0], [-3599.2, 4645.0],
        [-3609.0, 4749.5], [-3615.5, 4840.0], [-3619.2, 4888.0],
      ], { wallH: 2.65, withNet: false, bambooSide: -1, bushSide: -1 });

      for (let x = -3546, k = 0; x <= -3274; x += 5.4, k++) {
        if (x > -3400 && x < -3370) continue; // Kali Grogol bridge span
        const tP = (x + 3550) / 278;
        const zSouth = 3889.0 - tP * 7.5; // south edge hugging Senayan Golf North fence
        const zNorth = 3864.5 - tP * 8.5; // north edge hugging ACTA park (east of kampung x > -3400)
        const hV = ((k * 13) % 5) / 4;
        putBush(x, zSouth + 5.2, 4.2 + hV * 1.1, 2.8 + hV * 0.9, 3.8 + hV * 1.0, k + 3, 0.20);
        if (k % 3 === 0) pushProtTree(x, zSouth + 4.4, k % 2 === 0 ? 6 : 11, 1.12, 0.75);
        if (x > -3370) {
          putBush(x, zNorth - 2.6, 3.1 + hV * 0.9, 2.0 + hV * 0.7, 2.9 + hV * 0.8, k + 2, 0.22);
          if (k % 3 === 1) pushProtTree(x, zNorth - 5.2, 3, 1.08, 0.75);
        }
      }
      /* Kali Grogol stone bridge parapets on Jl. Patal Senayan (-3396..-3374) */
      for (const zb of [3866.8, 3878.2]) {
        LMK.put(matAndesite, box(frame(-3385.0, zb, 0), 0, 0, 0.16, 22.0, 1.05, 0.45), -1);
        LMK.put(matWhiteClean, box(frame(-3385.0, zb, 0), 0, 0, 1.20, 22.2, 0.14, 0.56), -1);
      }

      /* B3) JL. ASIA AFRIKA EAST SIDE LUSH HEDGE BORDER (z = 3905..4950, GBK Madya -> Fairmont -> Plaza Senayan -> STC!) */
      for (let z = 3905, k = 0; z <= 4948; z += 5.5, k++) {
        const skipE =
          (z > 4118 && z < 4174) || // Jl. Pintu Satu Senayan
          (z > 4226 && z < 4282) || // Fairmont main porte-cochere
          (z > 4458 && z < 4504) || // Plaza Senayan North entry
          (z > 4590 && z < 4646) || // Plaza Senayan Main entry
          (z > 4716 && z < 4736) || // Sentral Senayan III entry
          (z > 4868 && z < 4898);   // STC Senayan entry
        if (skipE) continue;
        const ex = asiaAfrikaEastX(z) + 1.8;
        putBush(ex, z, 2.3 + (k % 3) * 0.45, 1.35 + (k % 2) * 0.45, 2.6 + (k % 3) * 0.4, k, 0.22, k % 12 === 0);
      }

      /* B4) 2 MODERN JAKARTA GLASS-AND-STEEL BUS STOP SHELTERS (Senayan City shelter owned by senayan-asia-afrika-corridor.js!) */
      putBusShelter(-3219.8, 4688.0, -Math.PI * 0.5, 'busPlazaS',  'PLAZA SENAYAN · SENTRAL SENAYAN');
      putBusShelter(-3260.2, 4385.0,  Math.PI * 0.5, 'busSenGolf', 'SENAYAN GOLF · FAIRMONT');
      /* Illuminated Jakarta City Wayfinding Totems + Dual Sorting Bins at Key Pedestrian Crossings */
      for (const [tx, tz, yaw] of [
        [-3256.8, 4663.0, Math.PI * 0.5],
        [-3256.5, 4526.0, Math.PI * 0.5], [-3264.5, 4240.0, Math.PI * 0.5],
        [-3267.5, 3896.0, Math.PI * 0.25], [-3220.4, 4784.0, -Math.PI * 0.5],
      ]) {
        putWayfindingTotem(tx, tz, yaw);
        putSortBins(tx, tz + 2.8, yaw, 0.20);
      }
      /* Patal Senayan x Jl. Asia Afrika Corner Pocket Plaza Landmark Wall (-3272, 3896) */
      LMK.put(stoneLM,     box(frame(-3271.5, 3896.5, -0.35), 0, 0, 0.14, 9.5, 0.22, 6.5), -1);
      LMK.put(matAndesite, box(frame(-3273.5, 3898.0, -0.35), 0, 0, 0.34, 6.8, 1.85, 0.95), -1);
      const matPatalSgn = makeSign('patalCornerSign', 'SENAYAN · ASIA AFRIKA', 'SENAYAN GOLF & GBK PRECINCT', '#182b24', '#f7f1e0', '#d4a644', 1024, 196);
      putArchSign(matPatalSgn, 6.2, 1.15, frame(-3273.0, 3897.2, -0.35), 0, 0, 1.32, 0);
      putSeatBench(frame(-3269.5, 3895.0, -0.35), 0, 0, 0.34, 2.4, 1);

      /* Central Jl. Asia Afrika median (`z=4500..4975`), crosswalks, Jl. Simprug Golf II median, and
         Senayan City West/North/South side streets are now owned exclusively by `senayan-asia-afrika-corridor.js`
         and `senayan-city-zone.js` (purged duplicate overlapping medians, z-fighting slabs & wide beringin/trembesi!). */
      const blvdSpecies = [3, 11, 3, 11];
      let bi = 0;
      for (let z = 4508; z <= 4700; z += 16) {
        const sp = blvdSpecies[bi % blvdSpecies.length];
        const skipW = (z >= 4538 && z <= 4570) || (z >= 4585 && z <= 4612) || (z > 4668 && z < 4694);
        if (!skipW) {
          const wx = -3256.5;
          pushProtTree(wx, z, sp, sp === 3 ? 1.04 : 0.92, 0.85);
          LMK.put(matAndesite, box(frame(wx, z, 0), 0, 0, 0.18, 2.2, 0.30, 2.2), -1);
          LMK.put(matArtCharc, cyl(wx + 2.1, z - 4.5, 0.18, 0.95, 0.10, 0.09, 6), -1);
          LMK.put(lbGlow,      cyl(wx + 2.1, z - 4.5, 1.08, 0.15, 0.11, 0.11, 6), -1);
          if (bi % 2 === 0 && z >= 4580) putSeatBench(frame(wx + 1.0, z + 4.5, Math.PI * 0.5), 0, 0, 0.22, 2.2, 1);
          if (bi % 4 === 1 && z >= 4600) putSortBins(wx + 1.2, z - 2.0, Math.PI * 0.5, 0.22);
        }
        bi++;
      }

      /* ======================================================================
         2D) HUKUM KANOPI HIJAU REGIONAL SENAYAN (420+ POHON FISIK ANTI-TABRAKAN!)
             Persis citra satelit Image #2:
             1. Dinding pohon tropis rimbun memisahkan SEMUA 16 fairway Senayan Golf Club
             2. Barisan pohon ganda di KEDUA SISI Jl. Asia Afrika bagian utara (z=3895..4620)
             3. Hutan taman segitiga utara Fairmont / barat Baseball Stadium (w403720843/869)
             4. Rimbunan tropis membingkai Plaza Senayan, Terra Charge, Parkir Selatan,
                Sentral Senayan I/II/III & Apartemen Plaza Senayan!
         ====================================================================== */
      const golfSpecies = [0, 1, 6, 11, 3, 0, 6, 1, 11, 3];
      let gTreeCount = 0;
      const inAnyPond = (x, z) => {
        for (const [px, pz, rx, rz] of pondSpots) {
          const dx = (x - px) / (rx + 5.5), dz = (z - pz) / (rz + 5.5);
          if (dx * dx + dz * dz < 1.0) return true;
        }
        for (const wp of waterPolys) {
          if (pointInPoly(x, z, wp)) return true;
        }
        return false;
      };
      const nearAnyCart = (x, z) => {
        for (const cp of cartPolylines) {
          if (distToPolyline(x, z, cp) < 4.8) return true;
        }
        return false;
      };
      /* 1) Dinding pohon lebat pemisah antar-fairway Senayan Golf Club (Stage-1 protMode=2 -> 100% RENDERED!) */
      for (let gx = -3596; gx <= -3272; gx += 11.5) {
        for (let gz = 3896; gz <= 4878; gz += 11.5) {
          /* Hash deterministik agar organik & tidak berbaris kaku seperti grid */
          const h1 = Math.sin(gx * 12.9898 + gz * 78.233) * 43758.5453;
          const h2 = Math.sin(gx * 39.3467 + gz * 11.135) * 24634.6345;
          const f1 = h1 - Math.floor(h1), f2 = h2 - Math.floor(h2);
          const tx = gx + (f1 - 0.5) * 7.8;
          const tz = gz + (f2 - 0.5) * 7.8;
          /* Filter batas luar Senayan Golf (100% aman dari Jl. Patal Senayan / Simprug / Senayan City / Cork&Screw / Jl. Asia Afrika!) */
          if (tx > asiaAfrikaWestX(tz) - 4.5) continue;
          if (tz > 4740 && tx > -3456) continue;
          if (tz > 4700 && tx > -3328) continue;
          if (tz > 4380 && tx < -3584) continue;
          if (tz <= 4380 && tx < -3544 && tz < 3945) continue;
          if (isInsideDrvRange(tx, tz) || isInsideClubOrCork(tx, tz)) continue;
          if (tx > -3372 && tx < -3344 && tz > 4674 && tz < 4724) continue; /* Range House */
          if (distToPolyline(tx, tz, grogolPts) < 10.5) continue;
          if (inAnyPond(tx, tz) || nearAnyCart(tx, tz)) continue;
          let onFairway = false;
          for (const fp of fairwayPolys) {
            if (pointInPoly(tx, tz, fp)) { onFairway = true; break; }
          }
          if (onFairway) continue;
          const sp = golfSpecies[(gTreeCount + Math.floor(f1 * 7)) % golfSpecies.length];
          const sc = 1.04 + f2 * 0.32;
          pushProtTree(tx, tz, sp, sc, 0.70);
          if (gTreeCount % 2 === 0) {
            putBush(tx + (f1 - 0.5) * 4.2, tz + (f2 - 0.5) * 4.2, 2.5 + f1 * 1.4, 1.55 + f2 * 0.95, 2.4 + f2 * 1.3, gTreeCount, 0.20);
          }
          gTreeCount++;
        }
      }
      /* 2) Jalur kanopi Jl. Asia Afrika Utara (z=3895..4615, mengikuti kurva ruas jalan OSM asli — protMode=2 + lampu bulevar!) */
      for (let z = 3900; z <= 4612; z += 15) {
        const westX = asiaAfrikaWestX(z);
        const eastX = asiaAfrikaEastX(z);
        const spA = golfSpecies[Math.floor(z / 15) % golfSpecies.length];
        /* Sisi Barat (tepi dinding semak Senayan Golf) */
        if (Math.abs(z - 4549) > 18) {
          pushProtTree(westX - 3.6, z, spA, 1.08 + (z % 3) * 0.08, 0.75);
          LMK.put(matArtCharc, cyl(westX + 2.0, z - 4.0, 0.18, 0.92, 0.09, 0.08, 6), -1);
          LMK.put(lbGlow,      cyl(westX + 2.0, z - 4.0, 1.05, 0.14, 0.10, 0.10, 6), -1);
          if (Math.floor(z / 15) % 4 === 0 && Math.abs(z - 4385) > 12) {
            putSeatBench(frame(westX + 0.6, z + 3.5, Math.PI * 0.5), 0, 0, 0.22, 2.2, 1);
          }
        }
        /* Sisi Timur (tepi GBK / Fairmont / Sentral Senayan — skip mulut porte-cochère Fairmont & Pintu Satu!) */
        if (Math.abs(z - 4253) > 26 && Math.abs(z - 4148) > 28 && Math.abs(z - 4480) > 20) {
          pushProtTree(eastX + 1.8, z + 5, spA === 3 ? 11 : spA, 1.06, 0.75);
        }
        /* Median Palem Raja & Lampu Bulevar Lengan Ganda di tengah Jl. Asia Afrika Utara */
        const medMidX = (westX + eastX) * 0.5;
        if (z >= 3915 && z <= 4610 && Math.floor(z / 15) % 2 === 0 && Math.abs(z - 4148) > 24 && Math.abs(z - 4549) > 18) {
          pushProtTree(medMidX, z, 3, 1.12, 0.65);
        }
        if (z >= 3920 && z <= 4600 && Math.floor(z / 15) % 3 === 1 && Math.abs(z - 4148) > 24) {
          const fLm = frame(medMidX, z, 0);
          LMK.put(matArtCharc, cyl(medMidX, z, 0.18, 8.8, 0.14, 0.10, 8), -1);
          LMK.put(matArtCharc, box(fLm, 0, 0, 8.95, 3.6, 0.14, 0.14), -1);
          LMK.put(lbGlow,      box(fLm, -1.65, 0, 8.84, 0.72, 0.12, 0.36), -1);
          LMK.put(lbGlow,      box(fLm,  1.65, 0, 8.84, 0.72, 0.12, 0.36), -1);
        }
      }
      /* 3) Hutan taman segitiga utara Fairmont & barat Stadion Baseball (w403720843 + w403720869, protMode=2 + bush understory!) */
      for (let tx = -3220; tx <= -3156; tx += 12) {
        for (let tz = 3964; tz <= 4122; tz += 12) {
          if (tx > -3172 && tz > 4090) continue; /* hindari Jl. Pintu Satu Senayan */
          const jitter = ((tx * 7 + tz * 13) % 5) - 2;
          pushProtTree(tx + jitter, tz - jitter * 0.8, golfSpecies[Math.abs(tx + tz) % 6], 1.10, 0.70);
          if ((Math.abs(tx + tz) % 3) === 0) {
            putBush(tx + jitter + 2.2, tz - jitter * 0.8 + 1.8, 2.6, 1.65, 2.5, Math.abs(tx + tz), 0.22);
          }
        }
      }
      /* 4) Rimbunan hijau mengelilingi Fairmont, Plaza Senayan, Terra Charge, Parkir Selatan & Sentral Senayan I/II/III
            (Zero road-clipping coordinates, and strictly commercial-safe species sp=3/4/11 along narrow setbacks!) */
      const senayanGroves = [
        /* Sekitar Fairmont & Jl. Pintu Satu */
        [-3210, 4170, 3], [-3185, 4168, 3], [-3150, 4166, 11], [-3115, 4172, 4],
        [-3214, 4215, 3], [-3214, 4290, 3], [-3185, 4340, 11], [-3145, 4342, 3], [-3110, 4340, 3],
        /* Sekitar Sentral Senayan I/II & Timur Laut Terra Charge */
        [-3055, 4468, 3], [-3042, 4482, 3],
        [-3006, 4532, 11], [-3014, 4545, 11], [-3195, 4460, 3], [-3195, 4496, 11],
        /* Sekitar Parkir Selatan & Sentral Senayan III */
        [-3076, 4792, 3], [-3052, 4794, 4], [-3024, 4784, 3],
        [-3014, 4756, 11], [-3016, 4736, 4], [-3112, 4828, 3], [-3096, 4836, 3],
        [-3198, 4786, 3], [-3198, 4818, 3],
        /* Koridor Apartemen Plaza Senayan & Jl. Jakarta */
        [-3028, 4424, 3], [-3002, 4466, 3], [-2986, 4488, 11], [-2962, 4376, 4],
        [-2914, 4474, 3], [-2990, 4364, 11], [-3062, 4416, 3],
      ];
      for (let i = 0; i < senayanGroves.length; i++) {
        const [tx, tz, sp] = senayanGroves[i];
        pushProtTree(tx, tz, sp, 1.06, 0.70);
        putBush(tx + 1.6, tz + 1.6, 2.2, 1.35, 2.1, i, 0.22);
      }

      /* 5) GERBANG PENGECUALIAN POHON FINAL & STERILISASI KLUTER UNTUK trees-wind-bakes.js + street-furniture.js!
            Menghapus 100% pohon bawaan OSM/pekarangan yang nyasar ke dalam:
            - Driving Range Senayan (OBB miring 46 x 186 m!)
            - Semua 15 koridor rumput terbuka Golf Fairway (pohon hanya di dinding rough antar-fairway!)
            - Plaza Silang-X & Air Mancur Barat Laut Plaza Senayan (-3184..-3130, 4464..4505)
            - Lapangan Baseball GBK (w679209748) & Stadion Tenis Outdoor (r20307851)
            - Bundaran Senayan kolam & pulau taman tetes air (w119773144 + w367667398)
            - Terowongan & Kanopi Transisi MRT Sisingamangaraja (w1299042491, 326 m!)
            - Halte TransJakarta Bundaran Senayan (w1214084121) & Plaza Panin Bank / ATR-BPN! */
      const openFairways = fairwayPolys.filter((_, idx) => golfIds[idx] !== 'w475898696');
      const rBaseF = findRec('w679209748');
      const basePoly = (rBaseF && rBaseF.r) ? orient([pts2(rBaseF.r[0])])[0] : null;
      const drCos = Math.cos(0.075), drSin = Math.sin(0.075);
      const mrtTransSpine = [
        [-3158.3, 5139.8], [-3176.8, 5179.3], [-3185.8, 5204.0],
        [-3195.3, 5234.3], [-3203.8, 5269.5], [-3209.5, 5301.5],
        [-3214.3, 5337.8], [-3216.3, 5379.5], [-3216.5, 5463.0],
      ];
      /* Sterilisasi trotoar protokol Bundaran Senayan, Panin Bank Center, ATR/BPN & KemenPANRB dari motor/gerobak parkir acak! */
      (ctx.CUSTOM_STERILE_RECTS ||= []).push([-3190, -2940, 4885, 5140]);

      /* Penghijauan kurasi rapi mengelilingi trotoar luar Bundaran Senayan, Panin Bank, ATR/BPN, KemenPANRB & Jl. Sisingamangaraja! */
      const bundaranTrees = [
        /* Bingkai luar Bundaran Senayan & Jl. Jend. Sudirman (100% di trotoar terluar, bebas aspal & kanopi!) */
        [-3150, 5004, 3], [-3138, 4988, 11], [-3120, 4976, 3], [-3082, 4968, 3], [-3062, 4976, 11],
        [-3048, 4994, 3], [-3042, 5018, 11], [-3044, 5048, 6], [-3052, 5078, 11], [-3074, 5096, 3],
        [-3106, 5100, 11], [-3138, 5094, 3],
        /* Barisan palem & pohon rindang Panin Bank Center & Ratu Plaza (depan & samping) */
        [-3136, 4946, 3], [-3120, 4946, 3], [-3076, 4946, 3], [-3060, 4944, 3],
        [-3152, 4922, 11], [-3150, 4898, 6], [-3042, 4908, 11], [-3028, 4882, 6],
        /* Bingkai taman halaman depan Kementerian ATR/BPN (Jl. Sisingamangaraja No. 2) */
        [-3182, 5024, 3], [-3174, 5038, 3], [-3154, 5032, 11], [-3150, 5090, 3],
        [-3174, 5096, 3], [-3184, 5112, 11], [-3214, 5034, 6], [-3224, 5120, 1],
        /* Sudut timur KemenPANRB & Jl. Pattimura */
        [-3018, 4996, 11], [-3000, 4972, 6], [-2976, 4962, 11], [-2956, 5018, 6],
        [-2992, 5046, 11], [-3022, 5052, 3],
        /* Trotoar kiri-kanan Jl. Sisingamangaraja mengapit kanopi transisi MRT (20+ m dari sumbu kanopi -> NOL overlap!) */
        [-3136, 5152, 11], [-3152, 5192, 6], [-3164, 5232, 11], [-3176, 5274, 6], [-3186, 5318, 11], [-3192, 5368, 6],
        [-3188, 5148, 11], [-3204, 5186, 6], [-3216, 5228, 11], [-3226, 5272, 6], [-3236, 5318, 11], [-3242, 5368, 6],
      ];
      for (let i = 0; i < bundaranTrees.length; i++) {
        const [tx, tz, sp] = bundaranTrees[i];
        pushProtTree(tx, tz, sp, 1.02, 0.70);
        putBush(tx + 1.4, tz - 1.2, 1.85, 1.10, 1.80, i, 0.22);
      }

      ctx.state.SENAYAN_NO_TREE_FN = (x, z) => {
        /* Fast bbox reject untuk 97% peta Jakarta! */
        if (x < -3620 || x > -2915 || z < 3670 || z > 5478) return false;
        /* A) Bundaran Senayan kolam air mancur (w119773144) & pulau tetes air (w367667398) -> NOL pohon di air! */
        if (Math.hypot(x + 3103.5, z - 5046.0) < 22.5) return true;
        if (x > -3128 && x < -3077 && z > 5007 && z < 5070) return true;
        /* B) Kanopi & Terowongan Transisi MRT Sisingamangaraja (w1299042491) */
        if (z > 5120 && z < 5476 && x > -3240 && x < -3140 && distToPolyline(x, z, mrtTransSpine) < 11.5) return true;
        /* C) Halte TransJakarta Bundaran Senayan (w1214084121), MRT Senayan Portals & Plaza ATR/BPN / Panin Bank */
        if (x > -2996 && x < -2916 && z > 4872 && z < 4940 && Math.sqrt(distToSegSq(x, z, -2986, 4927, -2927, 4885)) < 12.5) return true;
        if (Math.hypot(x + 3044, z - 4950.5) < 10.5 || Math.hypot(x + 2976, z - 4944) < 10.5) return true;
        if (Math.hypot(x + 3162.5, z - 5062.0) < 15.5) return true;
        if (x > -3144 && x < -3048 && z > 4892 && z < 4943) return true;
        /* D) Driving Range OBB + Tilted 2F Tee-Bay Pavilion + Range House (clears 100% of roof!) */
        const dx = x - (-3398.0), dz = z - 4651.0;
        const lu = dx * drCos + dz * drSin, lv = -dx * drSin + dz * drCos;
        if (Math.abs(lu) < 28.5 && lv > -112.0 && lv < 98.0) return true;
        if (isInsideDrvRange(x, z)) return true;
        if (x > -3372 && x < -3344 && z > 4674 && z < 4724) return true; /* Midaz Range House */
        /* E) Plaza Silang-X & Air Mancur Terakota Barat Laut Plaza Senayan */
        if (x > -3184 && x < -3130 && z > 4464 && z < 4505) return true;
        /* F) Stadion Tenis Outdoor GBK (r20307851), Lapangan Baseball (w679209748), GBK Hockey A/B, Indonesia Arena Plaza, Kemenpora Court & Manggala Plaza */
        if (x > -3135 && x < -3060 && z > 3907 && z < 3982) return true;
        if (basePoly && x > -3098 && x < -2960 && z > 3998 && z < 4142 && pointInPoly(x, z, basePoly)) return true;
        if (x > -2555 && x < -2390 && z > 3254 && z < 3380) return true; // GBK Hockey A & B + central grandstand
        if (x > -3072 && x < -2902 && z > 3380 && z < 3518) return true; // Indonesia Arena pale-grey granite plaza
        if (x > -3225 && x < -3158 && z > 3228 && z < 3282) return true; // Kemenpora fenced green sport court
        if (x > -3072 && x < -3018 && z > 2454 && z < 2518) return true; // Manggala Wanabakti Plaza Ir. Soedjono Soerjo
        /* G) Koridor rumput terbuka 15 Fairway Golf Senayan, cart paths, ponds, rain shelters & Kali Grogol bridges */
        if (x < -3252 && z > 3620 && z < 4875) {
          if (inAnyPond(x, z) || nearAnyCart(x, z)) return true;
          if (Math.hypot(x + 3289.5, z - 3835.0) < 6.5 || Math.hypot(x + 3433.0, z - 4432.0) < 6.5) return true;
          if (x > -3522 && x < -3496 && z > 4428 && z < 4458) return true; /* SW maintenance shed */
          for (const fp of openFairways) {
            if (pointInPoly(x, z, fp)) return true;
          }
        }
        return false;
      };
    }
    venuesBuilt++;
  }

  /* ==========================================================================
     3) GRANDLUCKY SUPERSTORE SCBD (w122159954), SCBD FAIRGROUNDS (w123422055) & ÉLYSÉE (w498717449)
        -> Upgraded to full `own: true` photo-verified architecture & official logos inside
           `scbd-district-env.js` (skipped here to guarantee zero overlap/z-fighting!).
     ========================================================================== */
  venuesBuilt++;

  /* ==========================================================================
     4) DIREKTORAT JENDERAL PAJAK PUSAT / KEMENKEU (w122152308, w122152175, w498717447) & DJP PARK (w481974410)
     ========================================================================== */
  {
    const rDjp = findRec('w122152308');
    if (rDjp && rDjp.r) {
      const rg = orient([pts2(rDjp.r[0])])[0], ob = obbOf(rg), f = frame(ob.cx, ob.cz, ob.a);
      const H = rDjp.h || 94.5;
      /* Gedung Utama KPDJP (94.5 m): fasad batu travertine putih monumental + kaca biru kobalt + mahkota emas Kemenkeu! */
      LMK.put(matDjpStone,  ext([scaleRing(rg, 1.022)], 0.0, 12.0), -1);
      LMK.put(matDjpCobalt, ext([scaleRing(rg, 1.018)], 12.0, H - 3.0), -1);
      for (let y = 16.0; y < H - 4.0; y += 7.8) LMK.put(matDjpStone, ext([scaleRing(rg, 1.028)], y, y + 0.85), -1);
      for (const e of edges(rg, 12)) {
        const nP = Math.max(4, Math.floor(e.l / 6.5));
        for (let k = 0; k <= nP; k++) LMK.put(matDjpStone, box(e.fr, (k / nP) * e.l, -0.58, 12.0, 0.85, H - 14.0, 0.92), -1);
      }
      LMK.put(matDjpStone,  ext([scaleRing(rg, 1.036)], H - 3.2, H + 2.2), -1);
      LMK.put(w1Bronze,     ext([scaleRing(rg, 1.040)], H + 2.2, H + 3.0), -1);
      LMK.put(matDjpStone,  ext([scaleRing(rg, 1.030)], H + 2.4, H + 3.25), -1);
      LMK.put(matArtCharc,  ext([scaleRing(rg, 0.72)],  H + 3.2, H + 7.2), -1);
      const matDjpSign = makeSign('djpKemenkeuSign', 'DIREKTORAT JENDERAL PAJAK', 'KEMENTERIAN KEUANGAN REPUBLIK INDONESIA', '#14386e', '#ffffff', '#eab308');
      putArchSign(matDjpSign, 26.0, 3.6, f, 0,  ob.W * 0.5 + 1.45, H - 0.4, 0);
      putArchSign(matDjpSign, 26.0, 3.6, f, 0, -ob.W * 0.5 - 1.45, H - 0.4, Math.PI);
    }
    /* Sayap kantor DJP (w122152175) & menara sisi utara (w498717447) + DJP Park (w481974410) */
    for (const [id, defH] of [['w122152175', 21], ['w498717447', 105]]) {
      const r2 = findRec(id); if (!r2 || !r2.r) continue;
      const rg = orient([pts2(r2.r[0])])[0], H = r2.h || defH;
      LMK.put(matDjpStone,  ext([scaleRing(rg, 1.020)], 0.0, 8.0), -1);
      LMK.put(matDjpCobalt, ext([scaleRing(rg, 1.018)], 8.0, H - 2.0), -1);
      LMK.put(matDjpStone,  ext([scaleRing(rg, 1.032)], H - 2.2, H + 1.8), -1);
    }
    const rPark = findRec('w481974410');
    if (rPark && rPark.r) {
      const rgP = orient([pts2(rPark.r[0])])[0], obP = obbOf(rgP), fP = frame(obP.cx, obP.cz, obP.a);
      /* Plaza bundar & jalur taman di jantung DJP Park (bebas tabrakan gedung!) */
      const [px, pz] = [-1305.0, 4705.0];
      LMK.put(stoneLM,      cyl(px, pz, 0.16, 0.18, 16.5, 16.5, 24), -1);
      LMK.put(matGolfWater, cyl(px, pz, 0.30, 0.16, 8.5, 8.5, 24), -1);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const bx = px + Math.cos(a) * 13.5, bz = pz + Math.sin(a) * 13.5;
        putSeatBench(frame(bx, bz, a + Math.PI * 0.5), 0, 0, 0.34, 2.2, 1);
        window.__EXTRA_SHRUBS.push([px + Math.cos(a + 0.5) * 17.5, 0.20, pz + Math.sin(a + 0.5) * 17.5, a, 1.5, 0.95, 1.35, 0.20, 0.56, 0.22]);
      }
      void fP;
    }
    venuesBuilt++;
  }

  /* ==========================================================================
     5) APARTEMEN PLAZA SENAYAN QUARTET (TOWERS A, B, C, D — VERIFIED `SAT-SEN-01/03`!),
        CLUBHOUSE BALI TERRACE (`w1066747087`), ROOFTOP RED CLAY TENNIS COURTS (`w1066747086`),
        SENAYAN PARKING DECKS (`w228318463`, `w1066747084`, `w436509168`) & PPK GBK OFFICES!
        (Note: ARTOTEL `w119772921`, PPK GBK `w119772934`, GBK Arena `w155110240` are now
         cleanly `own: true` in `senayan-precinct-detail.js` & `dpr-senayan-palmerah-blocks.js`!)
     ========================================================================== */
  {
    const extraTreesJ = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
    /* Quartet Menara Apartemen Plaza Senayan (Towers A-D — Kajima white/cream cruciform precast, recessed loggias, white stepped parapets!) */
    for (const [id, defH, lbl] of [
      ['w119773146', 91.5, 'TOWER A'],
      ['w228318462', 104.0, 'TOWER B'],
      ['w228318461', 92.8, 'TOWER C'],
      ['w228318464', 70.4, 'TOWER D'],
    ]) {
      const rT = findRec(id); if (!rT || !rT.r) continue;
      const rg = orient([pts2(rT.r[0])])[0], H = rT.h || defH;
      const obT = obbOf(rg), fT = frame(obT.cx, obT.cz, obT.a);
      const inG = safeInset(rg, 0.58) || scaleRing(rg, 0.96);
      // Warm cream/limestone double-height lobby podium + deeply recessed residential glass core
      LMK.put(matAndesite,  ext([rg], -0.15, 1.2), -1);
      LMK.put(matDjpStone,  ext([rg], 1.2, 8.8), -1);
      LMK.put(w1SkyGlass,   ext([inG], 1.6, H - 1.6), -1);
      // Crisp individual white/cream Kajima precast floor balcony slabs + corner pilasters (ZERO muddy brown/orange caps!)
      for (let y = 9.2; y < H - 1.8; y += 3.45) {
        LMK.put(matDjpStone, ext([rg], y, y + 0.78), -1);
      }
      for (const e of edges(rg, 4.5)) {
        const nP = Math.max(2, Math.floor(e.l / 5.4));
        for (let k = 0; k <= nP; k++) {
          LMK.put(matDjpStone, box(e.fr, (k / nP) * e.l, -0.22, 1.2, (k === 0 || k === nP) ? 0.85 : 0.46, H - 2.6, 0.68), -1);
        }
      }
      // Satellite-verified stepped light-grey/white hollow parapet crown + recessed dark mechanical deck + screened penthouse (`SAT-SEN-03`)
      LMK.put(matWhiteClean, hollowParapet(rg, H - 1.2, H + 1.5, 0.0, 1.20), -1);
      LMK.put(matArtCharc,   ext([safeInset(rg, 1.10) || scaleRing(rg, 0.90)], H - 0.6, H + 0.35), -1);
      LMK.put(matDjpStone,   ext([safeInset(rg, 4.2) || scaleRing(rg, 0.64)], H + 0.35, H + 4.3), -1);
      LMK.put(matArtCharc,   ext([safeInset(rg, 5.0) || scaleRing(rg, 0.54)], H + 4.25, H + 4.75), -1);
      // Residential glass porte-cochere drop-off at ground base
      LMK.put(matDjpStone,   box(fT, 0, -obT.W * 0.52, 4.6, 11.5, 0.52, 5.2), -1);
      LMK.put(w1SkyGlass,    box(fT, 0, -obT.W * 0.52, 5.12, 10.2, 0.14, 4.2), -1);
      LMK.put(lbGlow,        box(fT, 0, -obT.W * 0.52, 4.48, 9.6, 0.10, 3.8), -1);
      void lbl;
    }

    /* Lush Elevated Resort Pool Courtyard & Cabanas between Plaza Senayan Apartments Towers A-D (`-3012, 4445`, `SAT-SEN-01`) */
    {
      const fApPool = frame(-3012, 4445, 0.15);
      LMK.put(matParterreSt, box(fApPool, 0, 0, -0.10, 38.0, 0.42, 26.0), -1);
      LMK.put(woodLM,        box(fApPool, 0, 0,  0.30, 31.0, 0.16, 19.5), -1);
      LMK.put(matWhiteClean, box(fApPool, -2.5, 0, 0.42, 23.0, 0.18, 12.2), -1);
      LMK.put(w1Pool,        box(fApPool, -2.5, 0, 0.52, 21.2, 0.14, 10.4), -1);
      // Circular kids' pool + twin teak cabanas + white resort umbrellas + perimeter tropical palms!
      LMK.put(matWhiteClean, cyl(...fApPool.P(12.2, 0), 0.42, 0.18, 3.8, 3.8, 18), -1);
      LMK.put(w1Pool,        cyl(...fApPool.P(12.2, 0), 0.52, 0.14, 3.2, 3.2, 18), -1);
      for (const du of [-8.0, 2.0]) {
        LMK.put(woodLM,        box(fApPool, du, -8.4, 0.46, 5.2, 0.16, 3.4), -1);
        LMK.put(matWhiteClean, box(fApPool, du, -8.4, 3.05, 5.5, 0.20, 3.6), -1);
        for (const cu of [-2.3, 2.3]) for (const cv of [-1.5, 1.5]) LMK.put(woodLM, box(fApPool, du + cu, -8.4 + cv, 0.55, 0.16, 2.5, 0.16), -1);
      }
      for (let ui = -9.0; ui <= 6.0; ui += 5.0) {
        const [ux, uz] = fApPool.P(ui, 7.6);
        LMK.put(w1Bronze,      cyl(ux, uz, 0.44, 2.3, 0.05, 0.04, 6), -1);
        LMK.put(matWhiteClean, cyl(ux, uz, 2.50, 0.40, 1.55, 0.14, 8), -1);
      }
      for (const [pu, pv] of [[-17.5, -10.5], [-17.5, 10.5], [17.5, -10.5], [17.5, 10.5], [0, 11.2]]) {
        const [px, pz] = fApPool.P(pu, pv);
        extraTreesJ.push([px, pz, 3, 0.92, 0.45, 2, 0.14]);
      }
      // Arrival granite monument with TRUE 3D `PLAZA SENAYAN APARTMENTS` facing Jl. Tinju
      const fApMon = frame(-2996.0, 4494.0, 0.55);
      LMK.put(matAndesite, box(fApMon, 0, 0, -0.15, 8.8, 0.52, 1.4), -1);
      LMK.put(matDjpStone, box(fApMon, 0, 0,  0.35, 8.2, 2.25, 0.72), -1);
      const [mx, mz] = fApMon.P(0, 0.42);
      put3DText(LMK, w1Bronze, 'PLAZA SENAYAN', mx, 1.55, mz, -Math.sin(0.55), Math.cos(0.55), 0.46, 0.12, -1, 0.14, 0.08);
      put3DText(LMK, w1Bronze, 'APARTMENTS',    mx, 0.90, mz, -Math.sin(0.55), Math.cos(0.55), 0.42, 0.12, -1, 0.14, 0.08);
    }

    /* PODIUM PARKIR & 2 LAPANGAN TENIS HARD-COURT HIJAU-TERAKOTA ATAP (w1066747086 — VERIFIED SATELLITE & SV!)
       100% TRUE 6-VERTEX CONCAVE OSM POLYGON EXTRUSION (eliminates legacy PCA obbOf +8.16 m overhang!) */
    const rClayPod = findRec('w1066747086');
    if (rClayPod && rClayPod.r) {
      const rgC = orient([pts2(rClayPod.r[0])])[0], H = 11.5;
      // 1) Exact 6-vertex OSM polygon parking core, floor spandrels, perimeter piers & roof parapet
      LMK.put(matArtCharc,   ext([safeInset(rgC, 0.55) || rgC], -0.15, H - 0.3), -1);
      for (let y = 0.0; y <= H - 1.2; y += 3.4) {
        LMK.put(matDjpStone, ext([rgC], y, y + 1.25), -1);
      }
      LMK.put(matDjpStone,   hollowParapet(rgC, H - 0.4, H + 1.05, 0.0, 0.78), -1);
      LMK.put(matParterreSt, ext([safeInset(rgC, 0.72) || rgC], H - 0.3, H + 0.14), -1);
      for (const e of edges(rgC, 6)) {
        const nP = Math.max(2, Math.floor(e.l / 6.8));
        for (let k = 0; k <= nP; k++) {
          LMK.put(matDjpStone, box(e.fr, (k / nP) * e.l, -0.18, -0.15, 0.56, H + 0.95, 0.62), -1);
        }
      }
      // 2) 2 Authentic NW-SE Rooftop Hard-Surface Tennis Courts (bright green court + terracotta out-of-bounds surround)
      //    anchored strictly along longest NE edge e[4] ((-2950, 4394.5) -> (-2910, 4449.5)) inside BOTH L-wings!
      const eLong = edges(rgC, 40).sort((a, b) => b.l - a.l)[0];
      if (eLong) {
        const fDeck = frame((eLong.a[0] + eLong.b[0]) * 0.5, (eLong.a[1] + eLong.b[1]) * 0.5, Math.atan2(eLong.b[1] - eLong.a[1], eLong.b[0] - eLong.a[0]));
        // Note: eLong runs NW->SE; inward normal into L-podium is +v (SW)
        const courtSpecs = [
          { du: -16.5, dv: 11.8, pL: 28.0, pW: 15.8, cL: 23.8, cW: 11.0 },
          { du:  17.5, dv:  8.4, pL: 26.8, pW: 13.4, cL: 23.0, cW: 10.6 },
        ];
        for (const cs of courtSpecs) {
          LMK.put(matClayCourt,  box(fDeck, cs.du, cs.dv, H + 0.14, cs.pL, 0.14, cs.pW), -1);
          LMK.put(matGolfFair,   box(fDeck, cs.du, cs.dv, H + 0.28, cs.cL, 0.04, cs.cW), -1);
          LMK.put(matWhiteClean, box(fDeck, cs.du, cs.dv - cs.cW * 0.5, H + 0.33, cs.cL, 0.03, 0.18), -1);
          LMK.put(matWhiteClean, box(fDeck, cs.du, cs.dv + cs.cW * 0.5, H + 0.33, cs.cL, 0.03, 0.18), -1);
          LMK.put(matWhiteClean, box(fDeck, cs.du - cs.cL * 0.5, cs.dv, H + 0.33, 0.18, 0.03, cs.cW), -1);
          LMK.put(matWhiteClean, box(fDeck, cs.du + cs.cL * 0.5, cs.dv, H + 0.33, 0.18, 0.03, cs.cW), -1);
          LMK.put(matWhiteClean, box(fDeck, cs.du, cs.dv, H + 0.33, 0.14, 0.96, cs.cW + 0.8), -1);
          for (const sd of [-1, 1]) {
            LMK.put(matFenceMesh, box(fDeck, cs.du, cs.dv + sd * (cs.pW * 0.49), H + 0.30, cs.pL * 0.96, 2.9, 0.12), -1);
          }
          // Corner floodlight poles
          for (const sU of [-1, 1]) {
            const [lx, lz] = fDeck.P(cs.du + sU * (cs.pL * 0.46), cs.dv - cs.pW * 0.46);
            LMK.put(matArtCharc, cyl(lx, lz, H + 0.28, 6.2, 0.12, 0.09, 6), -1);
            LMK.put(matFloodLed, box(frame(lx, lz, fDeck.a), 0, 0, H + 6.42, 0.95, 0.36, 0.24), -1);
          }
        }
      }
    }

    /* Paviliun Klub Apartemen Plaza Senayan / Bali Terrace (`w1066747087`, `SAT-SEN-01`: warm terracotta-brown pyramidal hip pavilion!) */
    const rClubAp = findRec('w1066747087');
    if (rClubAp && rClubAp.r) {
      const rgA = orient([pts2(rClubAp.r[0])])[0];
      const H = 9.5;
      LMK.put(matAndesite, ext([rgA], -0.15, 1.0), -1);
      LMK.put(w1SkyGlass,  ext([safeInset(rgA, 0.65) || rgA], 1.0, H - 1.0), -1);
      LMK.put(matDjpStone, ext([rgA], 1.0, 1.8), -1);
      LMK.put(matDjpStone, ext([rgA], 5.0, 5.8), -1);
      LMK.put(matDjpStone, ext([rgA], H - 1.2, H + 0.1), -1);
      for (const e of edges(rgA, 8)) {
        const nC = Math.max(3, Math.floor(e.l / 5.2));
        for (let k = 0; k <= nC; k++) LMK.put(matDjpStone, box(e.fr, (k / nC) * e.l, -0.25, 1.0, 0.58, H - 1.2, 0.68), -1);
      }
      // Satellite-verified warm brown-terracotta pyramidal hipped resort roof (ZERO neon green flat box!)
      LMK.put(matTeakClub, polyLimasan(rgA, H + 0.05, 4.6, 0.22, 3.8, 4), -1);
    }

    /* GEDUNG PARKIR BERTINGKAT SENAYAN (`w228318463` Dual Sports Courts, `w1066747084` Fairmont East Parking + Musholla Skylight, `w436509168`) */
    for (const [pid, defH] of [['w228318463', 16.0], ['w1066747084', 16.0], ['w436509168', 11.5]]) {
      const rP = findRec(pid); if (!rP || !rP.r) continue;
      const rgP = orient([pts2(rP.r[0])])[0], obP = obbOf(rgP), fP = frame(obP.cx, obP.cz, obP.a);
      const H = rP.h || defH;
      LMK.put(matArtCharc, ext([safeInset(rgP, 0.45)], -0.15, H - 0.5), -1);
      for (let y = 0.0; y <= H - 1.5; y += 3.5) {
        LMK.put(matDjpStone, ext([rgP], y, y + 1.35), -1);
      }
      for (const e of edges(rgP, 10)) {
        const nP = Math.max(3, Math.floor(e.l / 7.5));
        for (let k = 0; k <= nP; k++) LMK.put(matDjpStone, box(e.fr, (k / nP) * e.l, -0.20, -0.15, 0.58, H + 0.4, 0.62), -1);
      }
      if (pid === 'w228318463') {
        /* 2 LAPANGAN OLAHRAGA (BASKET + TENIS MERAH-HIJAU ATAP, `SAT-SEN-03` step_272_shot_2!) */
        LMK.put(matParterreSt, ext([safeInset(rgP, 0.60)], H - 0.5, H + 0.14), -1);
        const courtL = 32.0, courtW = 16.5;
        for (const dv of [-10.5, 10.5]) {
          LMK.put(matClayCourt,  box(fP, 0, dv, H + 0.14, courtL + 10.0, 0.18, courtW + 2.8), -1);
          LMK.put(matGolfFair,   box(fP, 0, dv, H + 0.28, 24.4, 0.05, 11.6), -1);
          LMK.put(matWhiteClean, box(fP, 0, dv - 5.5, H + 0.34, 24.0, 0.03, 0.22), -1);
          LMK.put(matWhiteClean, box(fP, 0, dv + 5.5, H + 0.34, 24.0, 0.03, 0.22), -1);
          LMK.put(matWhiteClean, box(fP, -12.0, dv, H + 0.34, 0.22, 0.03, 11.2), -1);
          LMK.put(matWhiteClean, box(fP,  12.0, dv, H + 0.34, 0.22, 0.03, 11.2), -1);
          LMK.put(matWhiteClean, box(fP, 0, dv, H + 0.34, 0.16, 1.05, 12.6), -1);
        }
        for (const sd of [-1, 1]) {
          LMK.put(matFenceMesh, box(fP, 0, sd * 21.8, H + 0.30, 44.0, 3.4, 0.14), -1);
          LMK.put(matFenceMesh, box(fP, sd * 22.0, 0, H + 0.30, 0.14, 3.4, 43.6), -1);
          for (const du of [-20.5, 20.5]) {
            const [lx, lz] = fP.P(du, sd * 21.5);
            LMK.put(matWhiteClean, cyl(lx, lz, H + 0.3, 8.2, 0.16, 0.12, 6), -1);
            LMK.put(matFloodLed,   box(frame(lx, lz, obP.a), 0, 0, H + 8.3, 1.6, 0.55, 0.28), -1);
          }
        }
      } else if (pid === 'w1066747084') {
        /* Gedung Parkir Timur Fairmont (`SAT-SEN-03`): bright central white skylight (`Musholla lantai 3`) + dense open rooftop parking with articulated parked cars! */
        LMK.put(matDjpStone,   hollowParapet(rgP, H - 0.5, H + 1.15, 0.0, 0.85), -1);
        LMK.put(matParterreSt, ext([safeInset(rgP, 0.78) || rgP], H - 0.6, H + 0.14), -1);
        // Central white skylight / Musholla roof court dividing North & South open parking decks (`step_272_shot_2`!)
        LMK.put(matWhiteClean, box(fP, 0, 0, H + 0.14, 18.5, 2.05, 19.5), -1);
        LMK.put(w1SkyGlass,    box(fP, 0, 0, H + 2.18, 14.0, 0.34, 15.0), -1);
        const rgPIn = safeInset(rgP, 3.2) || rgP;
        const roofCarMats = [matArtCharc, matWhiteClean, matJccMetal, matTvriSlate, matDjpStone];
        let rci = 0;
        for (const signU of [-1, 1]) {
          for (let du = 12.5; du <= obP.L * 0.44; du += 3.15) {
            const u = signU * du;
            for (const sv of [-1, 1]) {
              const v = sv * (obP.W * 0.27);
              const [cpx, cpz] = fP.P(u + 1.45, v);
              if (!inPoly(cpx, cpz, rgPIn)) continue;
              LMK.put(matWhiteClean, box(fP, u, v, H + 0.16, 0.14, 0.04, 4.6), -1);
              rci++;
              if ((rci % 10) < 7) {
                const cm = roofCarMats[rci % roofCarMats.length];
                LMK.put(cm,          box(fP, u + 1.45, v, H + 0.26, 1.82, 0.74, 4.25), -1);
                LMK.put(w1SkyGlass,  box(fP, u + 1.45, v, H + 0.96, 1.56, 0.52, 2.35), -1);
                LMK.put(cm,          box(fP, u + 1.45, v, H + 1.46, 1.48, 0.10, 2.05), -1);
              }
            }
          }
        }
        // Rooftop parking lamps & yellow lane striping along center drive aisle
        LMK.put(matWhiteClean, box(fP, -obP.L * 0.28, 0, H + 0.16, obP.L * 0.34, 0.04, 0.24), -1);
        LMK.put(matWhiteClean, box(fP,  obP.L * 0.28, 0, H + 0.16, obP.L * 0.34, 0.04, 0.24), -1);
        for (let u = -obP.L * 0.40; u <= obP.L * 0.40; u += 16.0) {
          if (Math.abs(u) < 11.0) continue;
          const [lx, lz] = fP.P(u, 0);
          LMK.put(matArtCharc, cyl(lx, lz, H + 0.14, 5.4, 0.10, 0.07, 6), -1);
          LMK.put(lbGlow,      box(frame(lx, lz, obP.a), 0, 0, H + 5.5, 0.65, 0.16, 0.65), -1);
        }
      } else {
        LMK.put(matDjpStone,  hollowParapet(rgP, H - 0.5, H + 1.05, 0.0, 0.78), -1);
        LMK.put(matTvriSlate, ext([safeInset(rgP, 0.72) || rgP], H - 0.6, H + 0.12), -1);
        LMK.put(matDjpStone,  box(fP, obP.L * 0.32, 0, H + 0.12, 7.2, 3.2, 7.2), -1);
        const roofCarMats2 = [matWhiteClean, matArtCharc, matJccMetal, matDjpStone];
        let rci2 = 0;
        for (let u = -obP.L * 0.38; u <= obP.L * 0.20; u += 3.25) {
          for (const sv of [-1, 1]) {
            const v = sv * (obP.W * 0.27);
            LMK.put(matWhiteClean, box(fP, u, v, H + 0.14, 0.14, 0.04, 4.4), -1);
            rci2++;
            if ((rci2 % 10) < 7) {
              const cm = roofCarMats2[rci2 % roofCarMats2.length];
              LMK.put(cm,         box(fP, u + 1.45, v, H + 0.24, 1.80, 0.74, 4.15), -1);
              LMK.put(w1SkyGlass, box(fP, u + 1.45, v, H + 0.94, 1.54, 0.50, 2.25), -1);
            }
          }
        }
      }
    }

    /* GEDUNG PERKANTORAN KORIDOR JL. PINTU SATU SENAYAN (`w119772913` PPK GBK White/Blue Office Wing + 3D RED `GBK` crown, `w228318511`!) */
    for (const [oid, defH, isGbkOffice] of [['w119772913', 42.0, true], ['w228318511', 38.5, false]]) {
      const rO = findRec(oid); if (!rO || !rO.r) continue;
      const rgO = orient([pts2(rO.r[0])])[0], obO = obbOf(rgO), fO = frame(obO.cx, obO.cz, obO.a);
      const H = rO.h || defH;
      LMK.put(matWhiteClean, ext([rgO], -0.15, 6.5), -1);
      LMK.put(w1SkyGlass,    ext([safeInset(rgO, 0.52) || rgO], 6.5, H - 1.6), -1);
      for (let y = 9.8; y <= H - 2.6; y += 3.5) {
        LMK.put(matWhiteClean, ext([rgO], y, y + 1.05), -1);
      }
      for (const e of edges(rgO, 10)) {
        const nP = Math.max(3, Math.floor(e.l / 5.5));
        for (let k = 0; k <= nP; k++) LMK.put(matWhiteClean, box(e.fr, (k / nP) * e.l, -0.22, 1.0, 0.48, H - 2.2, 0.65), -1);
      }
      // Hollow parapet + recessed dark roof membrane + screened MEP chiller plant + solar collector rows (ZERO blank white slab!)
      LMK.put(matWhiteClean, hollowParapet(rgO, H - 1.2, H + 1.55, 0.0, 1.25), -1);
      LMK.put(matArtCharc,   ext([safeInset(rgO, 1.15) || rgO], H - 0.8, H + 0.15), -1);
      LMK.put(matJccMetal,   box(fO, -obO.L * 0.16, 0, H + 0.15, obO.L * 0.34, 2.85, obO.W * 0.44), -1);
      LMK.put(matArtCharc,   box(fO, -obO.L * 0.16, 0, H + 3.00, obO.L * 0.30, 0.24, obO.W * 0.38), -1);
      for (let su = obO.L * 0.08; su <= obO.L * 0.34; su += 4.2) {
        LMK.put(w1SkyGlass,  box(fO, su, 0, H + 0.45, 2.8, 0.32, obO.W * 0.52), -1);
      }
      if (isGbkOffice) {
        // TRUE 3D RED `GBK` crown fascia lettering cleanly centered on West & East upper crowns (`SV-SEN-08`, step_277_shot_3!)
        put3DTextOnRing(LMK, edges, matArtTerra, 'GBK', rgO, obO.cx, obO.cz, -0.85, -0.5, H - 0.9, 2.8, 0.48, -1, {
          track: 0.18, embed: 0.20, carrierMat: matWhiteClean,
        });
        put3DTextOnRing(LMK, edges, matArtTerra, 'GBK', rgO, obO.cx, obO.cz,  0.85,  0.5, H - 0.9, 2.8, 0.48, -1, {
          track: 0.18, embed: 0.20, carrierMat: matWhiteClean,
        });
      }
    }
    venuesBuilt++;
  }

  /* ==========================================================================
     6) GBK SPECIALIZED SPORTS FIELDS (BASEBALL/SOFTBALL DIAMONDS, OLYMPIC BLUE HOCKEY,
        FIFA PRACTICE PITCHES) + TOKO KOPI TUKU GBK SENAYAN!
     ========================================================================== */
  {
    /* A) 2 Lapangan Hoki Sintetis Biru Olimpiade (Lapangan Hoki A w403720905 & Hoki B w554816257) — sangat ikonik di Image 3! */
    for (const hid of ['w403720905', 'w554816257']) {
      const rH = findRec(hid); if (!rH || !rH.r) continue;
      const rg = orient([pts2(rH.r[0])])[0], ob = obbOf(rg), f = frame(ob.cx, ob.cz, ob.a);
      const pL = Math.min(92, ob.L - 6), pW = Math.min(55, ob.W - 5);
      LMK.put(matGolfFair,   box(f, 0, 0, 0.12, pL + 7.0, 0.08, pW + 7.0), -1);
      LMK.put(matHockeyBlue, box(f, 0, 0, 0.20, pL, 0.06, pW), -1);
      /* Garis lapangan hoki putih + 2 gawang + 4 menara lampu sorot LED (strictly separated Y -> zero flicker!) */
      LMK.put(matWhiteClean, box(f, 0, 0, 0.265, 0.35, 0.03, pW - 1.0), -1);
      for (const sd of [-1, 1]) {
        LMK.put(matWhiteClean, box(f, sd * (pL * 0.5 - 0.4), 0, 0.265, 0.35, 0.03, pW - 1.0), -1);
        LMK.put(matWhiteClean, box(f, sd * (pL * 0.25), 0, 0.265, 0.28, 0.03, pW - 1.0), -1);
        LMK.put(matWhiteClean, box(f, 0, sd * (pW * 0.5 - 0.4), 0.265, pL - 1.0, 0.03, 0.35), -1);
        LMK.put(matWhiteClean, box(f, sd * (pL * 0.5 - 1.2), 0, 0.265, 1.4, 2.2, 4.2), -1);
        putFloodMast(...f.P(sd * (pL * 0.5 + 3.8),  pW * 0.5 + 3.2), 20, ob.a);
        putFloodMast(...f.P(sd * (pL * 0.5 + 3.8), -pW * 0.5 - 3.2), 20, ob.a + Math.PI);
      }
    }

    /* B) 3 Lapangan Sepak Bola & Rugby FIFA Bergaris Rumput (Lapangan B w403720907, C w403720908, Rugby w502605659) */
    for (const fid2 of ['w403720907', 'w403720908', 'w502605659']) {
      const rF = findRec(fid2); if (!rF || !rF.r) continue;
      const rg = orient([pts2(rF.r[0])])[0], ob = obbOf(rg), f = frame(ob.cx, ob.cz, ob.a);
      const pL = Math.min(104, ob.L - 6), pW = Math.min(68, ob.W - 6);
      LMK.put(matPitchGrnA, box(f, 0, 0, 0.16, pL + 4, 0.06, pW + 4), -1);
      /* Pola rumput potong bergaris FIFA (striped turf!) */
      const nSt = 9, stW = pL / nSt;
      for (let s = 0; s < nSt; s += 2) {
        LMK.put(matPitchGrnB, box(f, -pL * 0.5 + (s + 0.5) * stW, 0, 0.20, stW, 0.04, pW), -1);
      }
      /* Garis tengah, lingkaran tengah, kotak penalti, & gawang putih + lampu sorot! */
      LMK.put(matWhiteClean, box(f, 0, 0, 0.24, 0.35, 0.03, pW), -1);
      LMK.put(matWhiteClean, new THREE.TorusGeometry(8.8, 0.20, 6, 24).rotateX(Math.PI * 0.5).translate(ob.cx, 0.25, ob.cz), -1);
      for (const sd of [-1, 1]) {
        LMK.put(matWhiteClean, box(f, sd * (pL * 0.5), 0, 0.24, 0.35, 0.03, pW), -1);
        LMK.put(matWhiteClean, box(f, 0, sd * (pW * 0.5), 0.24, pL, 0.03, 0.35), -1);
        LMK.put(matWhiteClean, box(f, sd * (pL * 0.5 - 14.5), 0, 0.24, 0.30, 0.03, 34.0), -1);
        LMK.put(matWhiteClean, box(f, sd * (pL * 0.5 + 1.0), 0, 0.24, 1.8, 2.5, 7.4), -1);
      }
      putFloodMast(...f.P(-pL * 0.42,  pW * 0.5 + 3.5), 22, ob.a);
      putFloodMast(...f.P( pL * 0.42, -pW * 0.5 - 3.5), 22, ob.a + Math.PI);
    }

    /* C) 4 Lapangan Baseball & Softball GBK (w679209748 utama akurat poligon 19-titik + Baseball A/B + Softball C!) */
    {
      /* Stadion Baseball Utama GBK (w679209748 — persis poligon sektor 19-titik Image #2! Tribun utama w679209750 di senayan-gbk-dpr.js!) */
      const rMain = findRec('w679209748');
      if (rMain && rMain.r) {
        const rgM = orient([pts2(rMain.r[0])])[0];
        /* Warning track tanah liat terakota mengelilingi seluruh sektor lapangan + outfield rumput hijau subur */
        LMK.put(matClayField, ext([rgM], 0.14, 0.21), -1);
        const outR = safeInset(rgM, 4.6);
        if (outR && outR.length >= 4) LMK.put(matPitchGrnB, ext([outR], 0.19, 0.25), -1);
        /* Infield skin kipas tanah liat terakota berpusat di Home Plate (-3075, 4096), menghadap ENE (-0.36 rad)! */
        const hx = -3075.0, hz = 4096.0, bAng = -0.36;
        const fBs = frame(hx, hz, bAng);
        const [ix, iz] = fBs.P(28.0, 0);
        const gInfFan = new THREE.CylinderGeometry(34.0, 34.0, 0.08, 28, 1, false, -Math.PI * 0.30, Math.PI * 0.60);
        gInfFan.rotateY(-bAng + Math.PI * 0.5);
        gInfFan.translate(hx, 0.26, hz);
        LMK.put(matClayField, gInfFan, -1);
        /* Berlian rumput dalam infield + gundukan pitcher + 4 base putih + 2 garis foul panjang ke pagar outfield! */
        const gDia = new THREE.BoxGeometry(25.0, 0.06, 25.0);
        gDia.rotateY(fBs.ry + Math.PI * 0.25);
        gDia.translate(ix, 0.295, iz);
        LMK.put(matPitchGrnA, gDia, -1);
        LMK.put(matClayField,  cyl(ix, iz, 0.31, 0.14, 2.8, 2.2, 12), -1);
        /* 4 Base putih (Home, 1B, 2B, 3B) */
        for (const [bu, bv] of [[2, 0], [27, 25], [52, 0], [27, -25]]) {
          LMK.put(matWhiteClean, box(fBs, bu, bv, 0.33, 1.35, 0.06, 1.35), -1);
        }
        /* 2 Garis foul putih (Left-Field line menuju -3048,4006 & Right-Field line menuju -2998,4135) */
        for (const [ex, ez] of [[-3052, 4005], [-2996, 4135]]) {
          const dx = ex - hx, dz = ez - hz, len = Math.hypot(dx, dz);
          LMK.put(matWhiteClean, box(frame((hx + ex) * 0.5, (hz + ez) * 0.5, Math.atan2(dz, dx)), 0, 0, 0.31, len, 0.04, 0.32), -1);
        }
        /* Menara lampu sorot sisi outfield (sisi tribun sudah dibangun di w679209750!) */
        putFloodMast(-2966, 4046, 26, 2.4);
        putFloodMast(-2976, 4118, 26, -2.5);
      }
    }
    // Three pitches, one field finish; the existing plain matte LMK batch
    // keeps vertex-tinted grass and clay in one material (no texture/patch).
    const turf = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.89,metalness:0});
    for (const [bid,site] of Object.entries(GBK_SOFTBALL_FIELDS)) {
      const pitch=findRec(bid);
      if(pitch?.r)emitGbkSoftballField(ctx,site,orient([pts2(pitch.r[0])])[0],{
        turf,mesh:matGolfPerimNet,steel:matArtCharc,chalk:matWhiteClean,
      });
    }

    /* D) TOKO KOPI TUKU - GBK SENAYAN is now built at its verified GBK City Park / Pintu 5 location in `gbk-precinct-detail.js` (removed misplaced box on Plaza Tenggara lawn!). */
    venuesBuilt++;
  }

  /* ==========================================================================
     7) DPR/MPR SW TRIPLE-X GEOMETRIC PARTERRE GARDEN (X | X | X),
        TVRI BROADCAST PRODUCTION COMPLEX (w228377017), & LAPANGAN TEMBAK SENAYAN (w155110246)
     ========================================================================== */
  {
    /* A) DPR SW grounds, traced from Esri z19 and Google satellite (2026-12-08) on the OSM areas in DPR_SW_GROUNDS.
          Lapangan DPR is a plain mown lawn (no markings, goals or masts visible in either imagery) ringed by a brick
          walk and one row of columnar trees; the parterre is two 46 x 28 m beds of crossing gravel paths (X, lozenge
          with a topiary, X) split by a shrub band; the west garden is a lawn grid with a small round plaza and the
          Taman Bundaran island. Species are INFERRED from crown size and shadow, not from a survey. */
    {
      const ringOf = id => { const r = findRec(id); return r && r.r ? orient([pts2(r.r[0])])[0] : null; };
      const EXT = (ctx.state.EXTRA_TREES ||= []);
      const tree = (x, z, sp, sc = 0.9) => EXT.push([x, z, sp, sc, 1.0, 2]);
      const shrub = (x, z, sc, y0 = 0.2, g = 0.42) => window.__EXTRA_SHRUBS.push([x, y0, z, (x * 0.7 + z) * 0.13, sc, sc * 0.82, sc, 0.15, g, 0.16]);
      const edgeStrip = (rg, inset, w, y0, h, mat) => {
        const inner = safeInset(rg, inset);
        for (let i = 0; i < inner.length; i++) {
          const [ax, az] = inner[i], [bx, bz] = inner[(i + 1) % inner.length], L = Math.hypot(bx - ax, bz - az);
          if (L < 0.5) continue;
          LMK.put(mat, box(frame((ax + bx) / 2, (az + bz) / 2, Math.atan2(bz - az, bx - ax)), 0, 0, y0, L + w, h, w), -1);
        }
        return inner;
      };
      const along = (pts, step, fn) => {
        for (let i = 0; i < pts.length; i++) {
          const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], L = Math.hypot(bx - ax, bz - az);
          const n = Math.max(1, Math.round(L / step));
          for (let k = 0; k < n; k++) fn(ax + (bx - ax) * (k + 0.5) / n, az + (bz - az) * (k + 0.5) / n);
        }
      };

      /* 1) Lapangan Sepak Bola DPR RI (w119919344 — VERIFIED max-zoom Google Satellite step_179/181 + user audit!):
            - Outer green perimeter planting verge with columnar shade trees strictly OUTSIDE the terracotta jogging track
            - Crisp terracotta-red perimeter jogging track framed by white curbs (zero trees on the track!)
            - Striped manicured FIFA green football pitch strictly INSIDE with full white markings (touchlines, halfway line,
              center circle, 18-yd penalty boxes, 6-yd goal boxes, penalty spots, corner flags)
            - TWO 3D WHITE SOCCER GOALS (`gawang`) placed strictly INSIDE the green pitch on the NW/SE goal lines (never outside!) */
      const fR = ringOf(DPR_SW_GROUNDS.field);
      let fieldF = null;
      if (fR) {
        fieldF = rectFrameOf(fR);
        const fFld = frame(fieldF.cx, fieldF.cz, fieldF.a);
        /* Outer perimeter grass planting belt (y = -0.04..0.15) with shade trees cleanly OUTSIDE the running track */
        LMK.put(matGolfRough, ext([fR], -0.04, 0.15), -1);
        along(safeInset(fR, 1.25), 11.0, (x, z) => tree(x, z, 2, 0.82));
        /* Crisp terracotta-red paved jogging track (inset 2.6..5.6 m, y = 0.15..0.22) + inner/outer white curbs */
        edgeStrip(fR, 2.6, 0.38, 0.16, 0.09, matWhiteClean);
        edgeStrip(fR, 4.1, 3.0,  0.15, 0.07, matArtTerra);
        edgeStrip(fR, 5.6, 0.38, 0.16, 0.09, matWhiteClean);
        /* Manicured FIFA grass pitch strictly inside track (y = 0.16..0.23) + alternating mown stripes (y = 0.23..0.25) */
        LMK.put(matPitchGrnA, ext([safeInset(fR, 5.9)], 0.16, 0.23), -1);
        const pL = Math.min(90, Math.max(58, fieldF.L - 22.0));
        const pW = Math.min(56, Math.max(38, fieldF.W - 22.0));
        const nSt = 9, stW = pL / nSt;
        for (let s = 0; s < nSt; s += 2) {
          LMK.put(matPitchGrnB, box(fFld, -pL * 0.5 + (s + 0.5) * stW, 0, 0.23, stW, 0.022, pW + 2.4), -1);
        }
        /* Crisp white FIFA pitch markings (y = 0.255..0.28 -> strictly above turf, zero Z-fighting!) */
        LMK.put(matWhiteClean, box(fFld, 0, 0, 0.255, 0.30, 0.025, pW), -1); // halfway line
        LMK.put(matWhiteClean, new THREE.TorusGeometry(8.2, 0.16, 6, 28).rotateX(Math.PI * 0.5).translate(fieldF.cx, 0.27, fieldF.cz), -1);
        LMK.put(matWhiteClean, cyl(fieldF.cx, fieldF.cz, 0.255, 0.028, 0.48, 0.48, 12), -1); // kickoff spot
        for (const sd of [-1, 1]) {
          LMK.put(matWhiteClean, box(fFld, sd * (pL * 0.5), 0, 0.255, 0.30, 0.025, pW + 0.30), -1); // goal lines
          LMK.put(matWhiteClean, box(fFld, 0, sd * (pW * 0.5), 0.255, pL + 0.30, 0.025, 0.30), -1); // touchlines
          /* 18-yard penalty area (14.5 x 34 m) + 6-yard goal area (5.2 x 16 m) + penalty spot */
          LMK.put(matWhiteClean, box(fFld, sd * (pL * 0.5 - 14.5), 0, 0.255, 0.26, 0.025, 34.0), -1);
          LMK.put(matWhiteClean, box(fFld, sd * (pL * 0.5 - 5.2),  0, 0.255, 0.24, 0.025, 16.0), -1);
          for (const sv of [-1, 1]) {
            LMK.put(matWhiteClean, box(fFld, sd * (pL * 0.5 - 7.25), sv * 17.0, 0.255, 14.5, 0.025, 0.26), -1);
            LMK.put(matWhiteClean, box(fFld, sd * (pL * 0.5 - 2.6),  sv * 8.0,  0.255, 5.2,  0.025, 0.24), -1);
            /* Corner flag posts */
            const [cfx, cfz] = fFld.P(sd * (pL * 0.5), sv * (pW * 0.5));
            LMK.put(matWhiteClean, cyl(cfx, cfz, 0.24, 1.45, 0.04, 0.035, 6), -1);
            LMK.put(matArtTerra,   box(fFld, sd * (pL * 0.5 - 0.22), sv * (pW * 0.5 - 0.16), 1.32, 0.42, 0.30, 0.04), -1);
          }
          const [psx, psz] = fFld.P(sd * (pL * 0.5 - 10.2), 0);
          LMK.put(matWhiteClean, cyl(psx, psz, 0.255, 0.028, 0.38, 0.38, 10), -1);
          /* 3D WHITE FIFA SOCCER GOAL (`GAWANG`) STRICTLY INSIDE THE GREEN PITCH ON THE GOAL LINE! */
          const gU = sd * (pL * 0.5), gBack = sd * (pL * 0.5 + 2.05), gW = 7.32, gH = 2.44;
          for (const sv of [-1, 1]) {
            const [px0, pz0] = fFld.P(gU, sv * gW * 0.5);
            const [px1, pz1] = fFld.P(gBack, sv * gW * 0.5);
            LMK.put(matWhiteClean, cyl(px0, pz0, 0.24, gH, 0.075, 0.075, 8), -1); // front goalpost
            LMK.put(matWhiteClean, cyl(px1, pz1, 0.24, gH * 0.72, 0.055, 0.055, 6), -1); // rear net stanchion
            LMK.put(matWhiteClean, box(fFld, (gU + gBack) * 0.5, sv * gW * 0.5, 0.24, 2.15, 0.08, 0.08), -1); // ground frame
            LMK.put(matWhiteClean, box(fFld, (gU + gBack) * 0.5, sv * gW * 0.5, 0.24 + gH - 0.18, 2.15, 0.08, 0.08), -1); // top side bar
          }
          LMK.put(matWhiteClean, box(fFld, gU, 0, 0.24 + gH - 0.08, 0.15, 0.15, gW + 0.15), -1); // crossbar
          LMK.put(matWhiteClean, box(fFld, gBack, 0, 0.24, 0.09, 0.09, gW + 0.10), -1); // rear ground bar
          LMK.put(matWhiteClean, box(fFld, gBack, 0, 0.24 + gH * 0.72, 0.08, 0.08, gW + 0.10), -1); // rear top bar
          /* Clean net lattice ribs inside goal frame */
          for (let gv = -gW * 0.45; gv <= gW * 0.45; gv += 0.92) {
            LMK.put(matWhiteClean, box(fFld, gBack, gv, 0.26, 0.03, gH * 0.72, 0.03), -1);
            LMK.put(matWhiteClean, box(fFld, (gU + gBack) * 0.5, gv, 0.24 + gH * 0.85, 2.05, 0.03, 0.03), -1);
          }
        }
        /* Two covered player dugout shelters cleanly on north grass run-off strip inside track */
        for (const su of [-12.5, 12.5]) {
          LMK.put(matArtCharc, box(fFld, su, -(pW * 0.5 + 2.4), 0.22, 6.2, 0.14, 1.8), -1);
          LMK.put(matWhiteClean, box(fFld, su, -(pW * 0.5 + 2.5), 2.15, 6.4, 0.14, 2.0), -1);
          LMK.put(matArtCharc, box(fFld, su, -(pW * 0.5 + 3.2), 0.34, 6.0, 1.85, 0.12), -1);
          putSeatBench(fFld, su, -(pW * 0.5 + 2.55), 0.36, 5.2, 1);
        }
      }

      /* 2) Parterre beds (w367725574 & w367725572 — VERIFIED 1:1 Google Satellite step_179/181 + ZERO Z-FIGHTING!):
            - Hollow 4-wall white concrete perimeter frame (NO coplanar full slab under the turf!)
            - Strictly monotonic elevation stack: base turf (top 0.20) -> stone paths (staggered 0.20..0.27 vs 0.212..0.282)
              -> crimson floral borders (0.20..0.46 vs 0.212..0.472) -> clipped boxwood hedges (0.20..0.64 vs 0.212..0.652)
            - ZERO primitive IcosahedronGeometry rubber beach balls! Replaced by sculpted architectural tiered stone planters
              + crisp layered boxwood bases + real volumetric EXTRA_TREES & window.__EXTRA_SHRUBS! */
      const beds = DPR_SW_GROUNDS.parterres.map(ringOf).filter(Boolean).map(rectFrameOf);
      const putSquarePlanterShrub = (wx, wz, y0, wBox, hBox, shrubSc, yaw = 0) => {
        const fp = frame(wx, wz, yaw);
        LMK.put(matWhiteClean, box(fp, 0, 0, y0, wBox, hBox, wBox), -1);
        LMK.put(matWhiteClean, box(fp, 0, 0, y0 + hBox, wBox + 0.18, 0.12, wBox + 0.18), -1);
        LMK.put(matGolfRough,  box(fp, 0, 0, y0 + hBox + 0.04, wBox - 0.22, 0.14, wBox - 0.22), -1);
        shrub(wx, wz, shrubSc, y0 + hBox + 0.16, 0.44);
      };
      for (const P of beds) {
        const fr = frame(P.cx, P.cz, P.a), hL = P.L / 2, hW = P.W / 2;
        /* Base emerald turf slab strictly below stone paths (y = -0.05..0.20) */
        LMK.put(matGolfFair, box(fr, 0, 0, -0.05, P.L + 0.1, 0.25, P.W + 0.1), -1);
        /* Hollow 4-wall white concrete perimeter curb border (y = -0.10..0.34 -> zero coplanar face with turf!) */
        for (const sd of [-1, 1]) {
          LMK.put(matWhiteClean, box(fr, 0, sd * (hW + 0.08), -0.10, P.L + 0.75, 0.44, 0.56), -1);
          LMK.put(matWhiteClean, box(fr, sd * (hL + 0.08), 0, -0.10, 0.56, 0.44, P.W - 0.20), -1);
          LMK.put(matGolfRough,  box(fr, 0, sd * (hW - 0.80), 0.20, P.L - 1.4, 0.46, 0.85), -1);
          LMK.put(matGolfRough,  box(fr, sd * (hL - 0.80), 0, 0.20, 0.85, 0.46, P.W - 2.6), -1);
        }
        /* Crisp staggered white stone diamond + chevron formal walkways & crimson/boxwood floral ribbons (ZERO crossing Z-fighting!) */
        const c = 15.2, f = 5.8, h = 7.4, k = h / (c - f), vEnd = -(hL - 1.4 - c) * k;
        const path = sv => [[-(hL - 1.4), sv * vEnd], [-c, 0], [-f, sv * h], [f, sv * h], [c, 0], [hL - 1.4, sv * vEnd]];
        for (const sv of [-1, 1]) {
          const yOff = sv > 0 ? 0.014 : 0.0; // 14 mm deliberate separation at every X crossing!
          const pp = path(sv);
          for (let i = 0; i + 1 < pp.length; i++) {
            const [u0, v0] = pp[i], [u1, v1] = pp[i + 1], L = Math.hypot(u1 - u0, v1 - v0), ang = Math.atan2(v1 - v0, u1 - u0);
            const [mx, mz] = fr.P((u0 + u1) / 2, (v0 + v1) / 2);
            const fs = frame(mx, mz, P.a + ang);
            LMK.put(matWhiteClean, box(fs, 0, 0, 0.20 + yOff, L + 0.9, 0.07, 1.55), -1);
            for (const e of [-1.25, 1.25]) {
              LMK.put(matArtTerra,  box(fs, 0, e, 0.20 + yOff, L + 0.3, 0.26, 0.72), -1);
              LMK.put(matGolfRough, box(fs, 0, e * 1.48, 0.20 + yOff, L + 0.15, 0.44, 0.42), -1);
            }
          }
        }
        /* Central lozenge crimson-terracotta floral bed + tiered white circular stone planter + volumetric ornamental tree */
        LMK.put(matArtTerra,   box(fr, 0, 0, 0.21, 10.8, 0.17, 10.8), -1);
        const [tx, tz] = fr.P(0, 0);
        LMK.put(matWhiteClean, cyl(tx, tz, 0.34, 0.40, 3.45, 3.60, 24), -1);
        LMK.put(matGolfRough,  cyl(tx, tz, 0.68, 0.16, 2.95, 2.85, 20), -1);
        LMK.put(matPitchGrnA,  cyl(tx, tz, 0.82, 0.44, 2.25, 1.95, 16), -1); // crisp clipped circular boxwood tier
        tree(tx, tz, 11, 0.56); // single crisp volumetric tiered Ketapang Kencana ornamental centerpiece (zero ball clipping!)
        /* 4 symmetrical corner classical white square stone planters with real volumetric tropical shrubs */
        for (const su of [-1, 1]) for (const sv of [-1, 1]) {
          const [lx, lz] = fr.P(su * (hL - 4.8), sv * (hW - 4.8));
          putSquarePlanterShrub(lx, lz, 0.20, 1.45, 0.52, 1.35, P.a);
        }
      }
      if (beds.length === 2) {
        const [A, B] = beds, mx = (A.cx + B.cx) / 2, mz = (A.cz + B.cz) / 2;
        const gap = Math.hypot(B.cx - A.cx, B.cz - A.cz) - (A.L + B.L) / 2;
        const fb = frame(mx, mz, A.a);
        /* Wide grey-stone axial promenade (strictly stepped Y = 0.14..0.28) lined by 8 classical pedestal planters + lamps */
        const pW = Math.max(6.4, gap + 1.2);
        LMK.put(stoneLM,       box(fb, 0, 0, 0.14, pW, 0.14, A.W + 2.4), -1);
        LMK.put(matWhiteClean, box(fb, -pW * 0.5 + 0.25, 0, 0.18, 0.50, 0.18, A.W + 2.2), -1);
        LMK.put(matWhiteClean, box(fb,  pW * 0.5 - 0.25, 0, 0.18, 0.50, 0.18, A.W + 2.2), -1);
        for (let i = 0; i < 4; i++) {
          const v = -A.W * 0.5 + 3.2 + i * ((A.W - 6.4) / 3);
          for (const sd of [-1, 1]) {
            const [tx, tz] = fb.P(sd * (pW * 0.5 + 1.25), v);
            putSquarePlanterShrub(tx, tz, 0.20, 1.18, 0.64, 1.25, A.a);
            const [lx, lz] = fb.P(sd * (pW * 0.5 - 0.55), v);
            LMK.put(matArtCharc, cyl(lx, lz, 0.28, 3.1, 0.08, 0.06, 6), -1);
            LMK.put(matFloodLed, new THREE.SphereGeometry(0.22, 8, 6).translate(lx, 3.46, lz), -1);
          }
        }
      }

      /* 3) West garden: lawn grid parallel to the field, 2.4 m brick paths 18 m apart, a 12 m gravel plaza at the grid
            centre, trees along the paths, and the Taman Bundaran island (white band, lawn ring, segmented white ring,
            raised planter) inside the OSM ring road. */
      const gR = ringOf(DPR_SW_GROUNDS.garden);
      const { c: [rbx, rbz], island } = DPR_SW_GROUNDS.roundabout;
      if (gR && fieldF) {
        const ga = fieldF.a, ca = Math.cos(ga), sa = Math.sin(ga);
        const gIn = safeInset(gR, 2.0);
        const inG = (x, z) => inPoly(x, z, gIn) && Math.hypot(x - rbx, z - rbz) > island + 9.0;
        let gx = 0, gz = 0; for (const [x, z] of gR) { gx += x; gz += z; } gx /= gR.length; gz /= gR.length;
        const plaza = [gx + ca * 6 - sa * 4, gz + sa * 6 + ca * 4];
        for (const axis of [0, 1]) {
          for (let off = -72; off <= 72; off += 18) {
            let run = null;
            const flush = () => {
              if (run && run.n > 3) {
                const [x0, z0] = run.a, [x1, z1] = run.b, L = Math.hypot(x1 - x0, z1 - z0);
                LMK.put(matArtTerra, box(frame((x0 + x1) / 2, (z0 + z1) / 2, ga + axis * Math.PI / 2), 0, 0, 0.12, L + 2.4, 0.07, 2.4), -1);
                for (let s = 4.5; s < L - 2; s += 9) {
                  const t = s / L, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
                  const nx = axis ? ca : -sa, nz = axis ? sa : ca, e = ((s / 9) | 0) % 2 ? 2.6 : -2.6;
                  const q = hj(x * 0.37, z * 0.41);
                  tree(x + nx * e, z + nz * e, q < 0.35 ? 0 : q < 0.6 ? 7 : q < 0.85 ? 11 : 8, 0.82);
                }
              }
              run = null;
            };
            for (let t = -90; t <= 90; t += 1) {
              const lu = axis ? off : t, lv = axis ? t : off;
              const x = plaza[0] + ca * lu - sa * lv, z = plaza[1] + sa * lu + ca * lv;
              if (inG(x, z) && Math.hypot(x - plaza[0], z - plaza[1]) > 6.5) {
                if (!run) run = { a: [x, z], b: [x, z], n: 0 };
                run.b = [x, z]; run.n++;
              } else flush();
            }
            flush();
          }
        }
        LMK.put(matCartPath, cyl(plaza[0], plaza[1], 0.12, 0.08, 6.2, 6.2, 24), -1);
        LMK.put(stoneLM, cyl(plaza[0], plaza[1], 0.12, 0.38, 1.6, 1.7, 12), -1);
        shrub(plaza[0], plaza[1], 1.5, 0.5, 0.46);
        for (let k = 0; k < 4; k++) {
          const a = ga + Math.PI / 4 + k * Math.PI / 2;
          putSeatBench(frame(plaza[0] + Math.cos(a) * 4.6, plaza[1] + Math.sin(a) * 4.6, a + Math.PI / 2), 0, 0, 0.2, 2.2, 1);
        }
      }
      LMK.put(matWhiteClean, cyl(rbx, rbz, 0.08, 0.24, island, island, 40), -1);
      LMK.put(matParterreSt, cyl(rbx, rbz, 0.32, 0.04, island - 0.35, island - 0.35, 40), -1);
      LMK.put(matGolfFair,   cyl(rbx, rbz, 0.36, 0.04, island - 2.4, island - 2.4, 40), -1);
      for (let k = 0; k < 8; k++) {
        const seg = new THREE.RingGeometry(island - 7.2, island - 5.0, 6, 1, k * Math.PI / 4 + 0.06, Math.PI / 4 - 0.12);
        LMK.put(matWhiteClean, seg.rotateX(-Math.PI / 2).translate(rbx, 0.425, rbz), -1);
      }
      LMK.put(stoneLM, cyl(rbx, rbz, 0.40, 0.48, 4.2, 4.3, 24), -1);
      shrub(rbx, rbz, 4.4, 0.86, 0.34);
    }

    /* B) GEDUNG PUSAT PRODUKSI SIARAN TVRI (w228377017): kini dikurasi penuh `own:true` tanpa overlap di senayan-gbk-dpr.js! */

    /* C) LAPANGAN TEMBAK SENAYAN · PERBAKIN (w155110246 — VERIFIED Satellite step_99 + May 2025 Street View!):
          Strict inset lawn + parallel covered dark-green/metal firing-range lanes, baffled earthen target backstop berm,
          paved shooter apron, & 3 silver ceremonial flagpoles on the Jl. Gelora verge! */
    const rTmb = findRec('w155110246');
    if (rTmb && rTmb.r) {
      const rg = orient([pts2(rTmb.r[0])])[0];
      const innerTmb = safeInset(rg, 2.4);
      LMK.put(matPitchGrnA, ext([innerTmb], 0.11, 0.16), -1);
      /* Continuous baffled earthen & timber bullet-trap berm + 6 crisp 25m/50m numbered target stations inside w155110246 */
      const fRng = frame(-3374, 3238, 0.02);
      LMK.put(matGolfRough, box(fRng, 0, -4.5, 0.14, 72.0, 2.8, 3.8), -1);
      LMK.put(matTeakClub,  box(fRng, 0, -2.5, 0.16, 68.0, 2.6, 0.75), -1);
      LMK.put(matArtCharc,  box(fRng, 0, -1.6, 2.75, 68.5, 0.22, 3.2), -1);
      for (let du = -30; du <= 30; du += 10) {
        LMK.put(matWhiteClean, box(fRng, du, -0.4, 0.20, 2.4, 1.85, 0.18), -1);
        LMK.put(matArtCharc,   box(fRng, du, -0.25, 0.88, 0.65, 0.65, 0.08), -1);
      }
      /* Concrete firing-line range shelter apron north of paviliun w496025648 + 3 silver flagpoles facing Jl. Gelora */
      LMK.put(stoneLM, box(frame(-3378, 3254, 0.02), 0, 0, 0.14, 74.0, 0.12, 6.2), -1);
      for (const [fx, fz] of [[-3344, 3214], [-3341, 3219], [-3338, 3224]]) {
        LMK.put(matWhiteClean, cyl(fx, fz, 0.12, 9.6, 0.09, 0.05, 8), -1);
      }
    }

    /* D) LAPANGAN TENNIS MPR SENAYAN (w119772914, x:-3286..-3244, z:3251..3292 — VERIFIED Satellite step_99!):
          Fixed PCA 45-deg X-clipping bug! Uses dominant-edge rectFrameOf(rgT) aligned cleanly to OSM fence boundary,
          rendering 2 authentic TERRACOTTA-RED clay/hard courts on dark-green surround, white markings, taut nets,
          umpire chairs, perimeter dark chain-link fence with corner posts, 4 corner floodlights, & player benches! */
    const rTenM = findRec('w119772914');
    if (rTenM && rTenM.r) {
      const rgT = orient([pts2(rTenM.r[0])])[0];
      const rfT = rectFrameOf(rgT);
      const fTm = frame(rfT.cx, rfT.cz, rfT.a);
      const cL = Math.min(35.0, rfT.L - 2.2), cW = Math.min(34.0, rfT.W - 2.2);
      /* Dark-green tournament run-off apron strictly matching OSM polygon */
      LMK.put(matGolfRough, ext([safeInset(rgT, 0.45)], 0.11, 0.17), -1);
      /* 2 side-by-side authentic terracotta-red courts (23.77 x 10.97 m) oriented cleanly along the fence long axis */
      for (const dv of [-7.6, 7.6]) {
        LMK.put(matArtTerra,   box(fTm, 0, dv, 0.18, 23.8, 0.05, 11.0), -1);
        /* Crisp white doubles baselines, sidelines, service lines & center service line */
        for (const sd of [-1, 1]) {
          LMK.put(matWhiteClean, box(fTm, sd * 11.8, dv, 0.235, 0.14, 0.025, 10.9), -1);
          LMK.put(matWhiteClean, box(fTm, 0, dv + sd * 5.4, 0.235, 23.6, 0.025, 0.14), -1);
          LMK.put(matWhiteClean, box(fTm, 0, dv + sd * 4.05, 0.235, 23.6, 0.025, 0.10), -1);
          LMK.put(matWhiteClean, box(fTm, sd * 6.4, dv, 0.235, 0.10, 0.025, 8.1), -1);
        }
        LMK.put(matWhiteClean, box(fTm, 0, dv, 0.235, 12.8, 0.025, 0.10), -1);
        /* Net posts + dark mesh net body + crisp white top net tape */
        LMK.put(matArtCharc,   box(fTm, 0, dv, 0.24, 0.06, 0.88, 12.2), -1);
        LMK.put(matWhiteClean, box(fTm, 0, dv, 1.08, 0.10, 0.10, 12.4), -1);
        for (const sd of [-1, 1]) {
          const [npx, npz] = fTm.P(0, dv + sd * 6.2);
          LMK.put(matArtCharc, cyl(npx, npz, 0.20, 1.15, 0.08, 0.07, 6), -1);
        }
        /* Umpire chair beside net */
        LMK.put(matWhiteClean, box(fTm, 0, dv + (dv < 0 ? -7.2 : 7.2), 0.20, 0.9, 1.85, 0.9), -1);
      }
      /* Perimeter dark steel chain-link fence frame & posts tracing exact OSM ring */
      const fIn = safeInset(rgT, 0.55);
      for (let i = 0; i < fIn.length; i++) {
        const [ax, az] = fIn[i], [bx, bz] = fIn[(i + 1) % fIn.length];
        const segL = Math.hypot(bx - ax, bz - az);
        if (segL < 1.0) continue;
        const frE = frame((ax + bx) * 0.5, (az + bz) * 0.5, Math.atan2(bz - az, bx - ax));
        LMK.put(matArtCharc, box(frE, 0, 0, 0.16, segL, 0.28, 0.18), -1); // low concrete curb
        LMK.put(matArtCharc, box(frE, 0, 0, 3.65, segL, 0.07, 0.07), -1); // top rail
        LMK.put(matArtCharc, box(frE, 0, 0, 1.95, segL, 0.05, 0.05), -1); // mid rail
        const nP = Math.max(3, Math.round(segL / 4.2));
        for (let k = 0; k <= nP; k++) {
          const t = k / nP;
          LMK.put(matArtCharc, cyl(ax + (bx - ax) * t, az + (bz - az) * t, 0.16, 3.65, 0.07, 0.06, 6), -1);
        }
      }
      /* 4 tall slender corner floodlight masts + shaded player benches */
      for (const du of [-cL * 0.48, cL * 0.48]) {
        for (const dv of [-cW * 0.48, cW * 0.48]) {
          const [lx, lz] = fTm.P(du, dv);
          LMK.put(matArtCharc, cyl(lx, lz, 0.16, 10.2, 0.14, 0.10, 6), -1);
          LMK.put(matFloodLed, box(frame(lx, lz, rfT.a), 0, 0, 10.1, 1.35, 0.42, 0.36), -1);
        }
      }
      putSeatBench(fTm, -6.0, -cW * 0.44, 0.18, 3.2, 1);
      putSeatBench(fTm,  6.0, -cW * 0.44, 0.18, 3.2, 1);
      putSeatBench(fTm, -6.0,  cW * 0.44, 0.18, 3.2, -1);
      putSeatBench(fTm,  6.0,  cW * 0.44, 0.18, 3.2, -1);
    }
    venuesBuilt++;
  }

  window.__jakselVenuesAudit = { venuesBuilt };
}
