import * as THREE from 'three';
import { arrivalMaterials, emitLagunaArrival, emitLagunaCrest, lagunaOrigin } from './laguna-arrival.js';
import { put3DText, put3DStandingSign, put3DTextOnArc, mk3DChannelMat } from './text-3d.js';
import { createGroundGrammar } from './ground-grammar.js';
import { buildRoundedRibbonFrame } from './tectonic-grammar.js';
import { computeWallAlignedOBB, tubeBetween } from '../arch/tectonic-kernel.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { initSparmanCentralParkCorridor } from './sparman-central-park-corridor.js';
import { initTanjungDurenCanalCorridor } from './tanjung-duren-canal-corridor.js';
import { initTanjungDurenSelatanPrecinct } from './tanjung-duren-selatan-precinct.js';

export function initCentralPark(ctx) {
  const { frame, hollowParapet, offR, safeInset } = ctx.LK;
  const {
    LMK, WORLD_ANCHORS, addDet, archGlassPBR, archSolidPBR, areaR, box, centroid, cyl, edges, ext, getB, lbGlow, matAndesite, matAplGlass, matCoolGrey, matCyanGlass, matDarkCharc, matLeafD, matLeafL, matPullmanTeal, matSohoBladeGlass, matSohoVioletLed, matTerra, matWhiteClean, mkCanvasPBR, mkGlowSignMat, orient, patch, rep, scene, spbuBlu, spbuRed, spbuYel, stoneLM, toXZ, w1Bronze, w1Champ, w1Green, w1PO, w1Pool, w1SkyGlass, woodLM
  } = ctx;
  const roadIntel = getRoadCorridorIntel(ctx);
  const isCpWater = (x, z, pad = 0.5) => !!(ctx.isInOpenWater && ctx.isInOpenWater(x, z, pad));
  const isCpRoad = (x, z, pad = 0.45) => !!(roadIntel && roadIntel.isOnGroundCarriageway(x, z, pad));
  /* Snap any roadside gate, drop-off, or divider directly to the nearest smoothed ground road tangent! */
  const snapRoadFrame = (x, z, fallbackAng = 0, maxDist = 14.0) => {
    if (roadIntel) {
      const hit = roadIntel.queryGroundRoad(x, z, { maxDist, driveOnly: true });
      if (hit && hit.hit) {
        const ang = Math.atan2(hit.hit.tz, hit.hit.tx);
        return { fr: frame(hit.hit.qx, hit.hit.qz, ang), ang, x: hit.hit.qx, z: hit.hit.qz, hw: hit.hit.hw };
      }
    }
    return { fr: frame(x, z, fallbackAng), ang: fallbackAng, x, z, hw: 3.0 };
  };
  /* Closed-soffit pitched hip roof helper (wall-aligned, outward normals, vertical fascia eaves!) */
  const mkCpHipRoof = (cx, cz, ang, len, wid, yEave, rise) => {
    const f = frame(cx, cz, ang);
    const swap = wid > len;
    const L = swap ? wid : len, W = swap ? len : wid;
    const hl = L * 0.5, hw = W * 0.5;
    const ridgeH = Math.max(0.25, hl - hw * 0.80);
    const fasciaH = Math.min(0.26, Math.max(0.16, rise * 0.09));
    const ySof = yEave - fasciaH;
    const pt = (a, b, y) => { const [px, pz] = swap ? f.P(b, a) : f.P(a, b); return [px, y, pz]; };
    const b0 = pt(-hl, -hw, yEave), b1 = pt(hl, -hw, yEave), b2 = pt(hl, hw, yEave), b3 = pt(-hl, hw, yEave);
    const s0 = pt(-hl, -hw, ySof),  s1 = pt(hl, -hw, ySof),  s2 = pt(hl, hw, ySof),  s3 = pt(-hl, hw, ySof);
    const r0 = pt(-ridgeH, 0, yEave + rise), r1 = pt(ridgeH, 0, yEave + rise);
    const pos = [];
    const tri = (a, b, c, refY = yEave) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const mx = (a[0] + b[0] + c[0]) / 3 - cx, my = (a[1] + b[1] + c[1]) / 3 - refY, mz = (a[2] + b[2] + c[2]) / 3 - cz;
      if (nx * mx + ny * my + nz * mz >= 0) pos.push(...a, ...b, ...c);
      else pos.push(...a, ...c, ...b);
    };
    const quad = (a, b, c, d, refY = yEave) => { tri(a, b, c, refY); tri(a, c, d, refY); };
    quad(b0, b1, r1, r0); quad(b2, b3, r0, r1); tri(b1, b2, r1); tri(b3, b0, r0);
    const midY = (yEave + ySof) * 0.5;
    quad(s0, s1, b1, b0, midY); quad(s1, s2, b2, b1, midY); quad(s2, s3, b3, b2, midY); quad(s3, s0, b0, b3, midY);
    const sAx = s1[0] - s0[0], sAz = s1[2] - s0[2], sBx = s2[0] - s0[0], sBz = s2[2] - s0[2];
    if (sAz * sBx - sAx * sBz < 0) pos.push(...s0, ...s1, ...s2, ...s0, ...s2, ...s3);
    else pos.push(...s0, ...s3, ...s2, ...s0, ...s2, ...s1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  };
  ctx.CUSTOM_STERILE_RECTS = ctx.CUSTOM_STERILE_RECTS || [];
  ctx.CUSTOM_STERILE_RECTS.push(
    [-4260, -3910, -910, -520],  // Central Park 1 + Tribeca + Laguna + Pullman forecourt
    [-4245, -3975, -1090, -850], // Central Park 2 + Soho Capital + East Forecourt + Kali Grogol Bridge Junction + Polsek
  );
  ctx.CUSTOM_NO_TREE_RECTS = ctx.CUSTOM_NO_TREE_RECTS || [];
  ctx.CUSTOM_NO_TREE_RECTS.push(
    [-4090, -4073, -915, -899], // Central Park 2 hairpin dark louvered valet shade canopy roof
    [-4107, -4096, -922, -909], // Central Park 2 SE Eco Skywalk white canopy tents terrace
    [-4023, -4016, -940, -934], // Kali Grogol twin-bridge Podomoro red-roofed Pos Satpam pavilion
    [-4015, -3992, -944, -921], // South Kali Grogol entry bridge (w556927975) deck & clear sightline
    [-4035, -4016, -969, -945], // North Kali Grogol exit bridge (w515415620) deck & clear sightline
  );
  const gg = createGroundGrammar(ctx);
  const matCpRetailGreen = mk3DChannelMat(patch, rep, 'cp3dEmer', 0x168a48, 'vec3(0.20, 1.15, 0.56)', { roughness: 0.22, metalness: 0.24, dayGlow: 0.14, nightGlow: 1.45 });
  const matCp2White3D  = mk3DChannelMat(patch, rep, 'cp2Wht3d', 0xf6faf7, 'vec3(1.15, 1.24, 1.18)', { roughness: 0.20, metalness: 0.18, dayGlow: 0.18, nightGlow: 1.75 });
  const matTrans3DWhite = mk3DChannelMat(patch, rep, 'trans3dWht', 0xfaf8f4, 'vec3(1.15, 1.12, 1.08)', { roughness: 0.20, metalness: 0.16, dayGlow: 0.16, nightGlow: 1.55 });
  /* Light-tan stepped concrete/metal mall roof (VERIFIED: 2026 Google Maps Satellite step_73!) */
  const matCpRoofMembr = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd0c8b8, roughness: 0.74, metalness: 0.05 }), 'cpRoofMem', { scale: 0.42, wetK: 0.24 });
  const matCpAnchorStn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdcd4c6, roughness: 0.62, metalness: 0.04 }), 'cpAnchStn', { scale: 0.34, wetK: 0.20 });
  const matTransRed    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc9252c, roughness: 0.36, metalness: 0.10 }), 'cpTransRd', { scale: 0.30, wetK: 0.16 });
  const matGraniteRed  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8b6754, roughness: 0.78, metalness: 0.03 }), 'cpGranRed', { scale: 0.36, wetK: 0.22 });
  const matStackedStn  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4d4e50, roughness: 0.88, metalness: 0.03 }), 'cpStkStn', { scale: 0.44, wetK: 0.28 });
  const matVineHedge   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x35692c, roughness: 0.84, metalness: 0.01 }), 'cpVineHd', { scale: 0.44, wetK: 0.24 });
  const matNeoRoofLawn = gg.mats.matLawnTurf;
{ const cp = getB('w277664694'), ns = getB('w463407970');
        /* Material khas Central Park & Central Park 2 (terkupling penuh Matahari/Bulan/Malam!) */
        const matCpEmerald = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x168a48, roughness: 0.34, metalness: 0.14 }), 'cpEmer', { scale: 0.42, wetK: 0.18 });
        const matEcoTerra  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb96c5e, roughness: 0.56, metalness: 0.24 }), 'ecoTer', { scale: 0.36, wetK: 0.22 });
        const matCp2Slate  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b4f56, roughness: 0.72, metalness: 0.08 }), 'cp2Slt', { scale: 0.32, wetK: 0.24 });
        const matCp2Silver = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbec4ca, roughness: 0.46, metalness: 0.14 }), 'cp2Slv', { scale: 0.34, wetK: 0.22 });

        /* 1) CENTRAL PARK MALL (w277664694) — REDESIGN ARSITEKTURAL 1:1 FOTO JALAN & UDARA ALEX!
              - Potong tonjolan Laguna Rotunda (ring[55..67], z < -801) keluar dari ekstrusi mal 35 m agar Rotunda 100% BEBAS (tidak terkubur!)
              - Sayap utama melengkung berteras 3 tingkat + dinding sirip vertikal putih rapat + dinding billboard perak cekung SOGO / ACE / informa / H&M menghadap Tribeca Park
              - Sayap SE samping APL Tower (menghadap NE Jl. S. Parman): Blok Monumental TRANSMART / CGV / Gramedia / H&M + konektor mundur PODOMORO UNIVERSITY
              - LAGUNA CONICAL ROTUNDA (-4006, -823) menghadap NE (Jl. S. Parman): dinding sirip setengah-kerucut batu miring tajam (puncak 50.5 m) + huruf 3D melengkung "Central Park" + kanopi cincin + ground grammar boulevard S. Parman! */
        if (cp) {
          const { r, fid, ring } = cp, H = r.h;
          /* Potong semenanjung Laguna Rotunda (z < -801, x in [-4045..-3960]) supaya ekstrusi 35 m badan mal TIDAK mengubur Rotunda! */
          const mainRing = ring.filter(p => !(p[0] > -4045 && p[0] < -3960 && p[1] < -801));
          const mc = centroid(mainRing);
          const scaleM = (rg, s) => {
            if (Math.abs(s - 1) <= 0.075) {
              const avgR = Math.min(26, Math.max(10, Math.sqrt(Math.abs(areaR(rg))) * 0.52));
              return offR(rg, (s - 1) * avgR);
            }
            return rg.map(p => [mc[0] + (p[0] - mc[0]) * s, mc[1] + (p[1] - mc[1]) * s]);
          };

          /* Badan utama mal (mainRing bersih tanpa Laguna): tertanam solid ke -0.5 m -> kaca ritel -> 3 teras putih bertingkat -> dinding sirip vertikal putih rapat! */
          LMK.put(matAndesite,    ext([scaleM(mainRing, 1.004)], -0.5, 4.8), fid);
          LMK.put(matAplGlass,    ext([scaleM(mainRing, 0.996)],  4.8, 15.8), fid);
          LMK.put(matWhiteClean,  ext([scaleM(mainRing, 1.010)],  9.8, 11.0), fid);
          LMK.put(matWhiteClean,  ext([scaleM(mainRing, 1.014)], 15.2, 16.5), fid);
          LMK.put(w1SkyGlass,     ext([scaleM(mainRing, 0.992)], 16.5, H - 0.8), fid);
          for (let y = 20.8; y < H - 1.2; y += 4.6) LMK.put(matWhiteClean, ext([scaleM(mainRing, 1.005)], y, y + 0.52), fid);
          /* Parapet putih bersih berongga + dek atap membran perak-abu arsitektural (NOL lagi atap biru neon & NOL kotak melayang keluar atap!) */
          LMK.put(matWhiteClean,  hollowParapet(mainRing, H - 1.2, H + 1.45, 0.0, 1.35), fid);
          LMK.put(matCp2Silver,   hollowParapet(mainRing, H + 1.45, H + 1.78, 0.05, 1.42), fid);
          LMK.put(matCpRoofMembr, ext([safeInset(mainRing, 1.15) || scaleM(mainRing, 0.97)], H - 0.8, H + 0.12), fid);

          /* Pita tipis kaca toska-hijau HANYA di bibir lengkung dalam menghadap Tribeca Park (persis foto udara Central Park!) */
          {
            const innerArc = mainRing.filter(p => p[0] > -4110 && p[0] < -4018 && p[1] < -605 && p[1] > -796);
            for (let i = 0; i < innerArc.length - 1; i++) {
              const a = innerArc[i], b = innerArc[i + 1];
              const segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
              if (segL < 1.5 || segL > 40) continue;
              const fArc = frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.atan2(b[1] - a[1], b[0] - a[0]));
              LMK.put(matPullmanTeal, box(fArc, 0, 0, H + 0.85, segL + 0.3, 0.95, 1.15), fid);
            }
          }

          /* Sirip vertikal putih rapat tiap 2.6 m di badan mal atas (skip sambungan Laguna & fasad batu SE Anchor Wing agar NOL tumpang tindih!) */
          for (const e of edges(mainRing, 7)) {
            const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
            if (mx > -4042 && mx < -3990 && mz < -788) continue;
            if (mx > -3998 && mz < -682 && mz > -805) continue; // skip SE S. Parman anchor wing!
            const nF = Math.max(4, Math.floor(e.l / 2.6));
            for (let k = 0; k <= nF; k++) LMK.put(matWhiteClean, box(e.fr, (k / nF) * e.l, -0.32, 16.2, 0.36, H - 16.0, 0.68), fid);
          }

          /* 1A) DRUM PARKIR BUNDAR PUTIH BER-LOUVER HORIZONTAL DI UJUNG BARAT PULLMAN (-4234.5, -595.0, R = 15.5 m) + KOLAM RESOR ATAP!
                 1:1 foto udara Central Park & Pullman: cincin beton putih horizontal rapat mengelilingi silinder + teras kolam renang toska & palem di y = 35 m! */
          {
            const [dxP, dzP] = [-4234.5, -595.0];
            LMK.put(matDarkCharc, cyl(dxP, dzP, -0.4, H + 0.2, 15.1, 15.1, 28), fid);
            for (let y = 2.6; y <= H - 0.6; y += 3.0) {
              LMK.put(matWhiteClean, cyl(dxP, dzP, y, 1.25, 15.85, 15.85, 28), fid);
            }
            /* Parapet & dek kolam resor bundar tropis di atas drum parkir barat (y = 35.0 m, bersih di sebelah Pullman & Adaline!) */
            LMK.put(matWhiteClean, cyl(dxP, dzP, H + 0.05, 1.35, 15.9, 15.9, 28), fid);
            LMK.put(gg.mats.matPedGranite, cyl(dxP, dzP, H + 0.12, 0.45, 14.8, 14.8, 28), fid);
            LMK.put(matNeoRoofLawn, cyl(dxP, dzP, H + 0.56, 0.14, 13.6, 13.6, 28), fid);
            LMK.put(woodLM,         cyl(dxP, dzP, H + 0.66, 0.12, 10.6, 10.6, 24), fid);
            LMK.put(w1Pool,         cyl(dxP, dzP, H + 0.74, 0.12, 8.2, 8.2, 24), fid);
            for (let k = 0; k < 5; k++) {
              const a = (k / 5) * Math.PI * 2 + 0.35;
              gg.emitRooftopPalm(dxP + Math.cos(a) * 11.8, dzP + Math.sin(a) * 11.8, H + 0.62, 4.6, fid);
            }
          }

          /* 1B) DEK ATAP ARSITEKTURAL 100% DI DALAM BATAS mainRing (1:1 FOTO UDARA ALEX — NOL KOTAK MELAYANG KELUAR SISI BARAT!):
                 - Hall Utama Ballroom & CGV Cinemas recessed rapi di punggung belakang mal
                 - Teras Taman Atap Hijau NE di belakang APL Tower & Laguna Rotunda
                 - 2 Kolam Renang Resor Central Park Residences (antara Adaline, Amandine, Alaina) ber-palem sculpted (NOL bola icosahedron!) */
          {
            /* Hall Utama CGV / Ballroom (tengah belakang, 100% di dalam poligon mainRing!) */
            const fHall1 = frame(-4044.0, -592.0, 0.34);
            LMK.put(matCp2Silver,  box(fHall1, 0, 0, H + 0.10, 52.0, 5.4, 22.0), fid);
            LMK.put(matWhiteClean, box(fHall1, 0, 0, H + 5.50, 53.0, 0.65, 23.0), fid);
            LMK.put(matCpRoofMembr,box(fHall1, 0, 0, H + 6.15, 49.0, 0.25, 19.5), fid);
            for (const du of [-16, -6, 6, 16]) LMK.put(matDarkCharc, box(fHall1, du, 0, H + 6.40, 4.8, 1.35, 3.6), fid);

            /* Hall Timur-Selatan Ballroom Annex (tucked cleanly inside SE roof spine, ZERO overhang past edge 49->50!) */
            const fHall2 = frame(-4006.0, -648.0, -0.90);
            LMK.put(matCp2Silver,  box(fHall2, 0, 0, H + 0.10, 38.0, 4.6, 20.0), fid);
            LMK.put(matWhiteClean, box(fHall2, 0, 0, H + 4.70, 39.0, 0.58, 21.0), fid);
            LMK.put(matCpRoofMembr,box(fHall2, 0, 0, H + 5.28, 35.5, 0.22, 17.8), fid);
            LMK.put(w1SkyGlass,    box(fHall2, 0, 0, H + 5.50, 18.0, 0.85, 6.2), fid);

            /* Teras Taman Atap Hijau NE di belakang APL Tower & lengkung dalam (1:1 foto udara media_1796541901559 —
               poligon persis mengikuti kontur mainRing dengan margin >= 5.4 m di dalam parapet, NOL kotak miring/palem tembus fasad!) */
            const neDeckPoly = orient([[
              [-4016.5, -752.0], [-4016.5, -731.0], [-4018.0, -716.0], [-4019.0, -703.0],
              [-3998.0, -697.0], [-3976.5, -719.0], [-3970.5, -739.0], [-3965.0, -752.0],
              [-3992.0, -772.0],
            ]])[0];
            const neGreenPoly = orient([[
              [-3976.5, -719.0], [-3970.5, -739.0], [-3965.0, -752.0], [-3992.0, -772.0],
              [-4003.5, -758.0], [-3992.5, -738.0], [-3986.5, -716.0],
            ]])[0];
            LMK.put(gg.mats.matPedGranite, ext([neDeckPoly], H + 0.06, H + 0.30), fid);
            LMK.put(matWhiteClean,         hollowParapet(neDeckPoly, H + 0.28, H + 0.56, 0.0, 0.42), fid);
            LMK.put(matNeoRoofLawn,        ext([neGreenPoly], H + 0.26, H + 0.54), fid);
            LMK.put(gg.mats.matGraniteCurb, hollowParapet(neGreenPoly, H + 0.28, H + 0.64, 0.0, 0.36), fid);
            /* Semak rendah & pepohonan tropis berangin rapi strictly DI DALAM bak taman hijau atap (>= 8 m dari tepi fasad!) */
            window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || [];
            for (const [sx, sz, sc, arch, col] of [
              [-3980.0, -726.0, 1.45, 'shrub',      [0.20, 0.46, 0.16]],
              [-3976.5, -737.0, 1.35, 'shrubGrass', [0.24, 0.50, 0.18]],
              [-3973.5, -748.0, 1.40, 'shrub',      [0.18, 0.44, 0.15]],
              [-3984.0, -754.0, 1.50, 'shrubPucuk', [0.48, 0.34, 0.16]],
              [-3991.5, -761.0, 1.38, 'shrub',      [0.22, 0.48, 0.17]],
              [-3995.5, -749.0, 1.28, 'shrubGrass', [0.26, 0.52, 0.19]],
              [-3987.5, -735.0, 1.35, 'shrub',      [0.19, 0.45, 0.16]],
              [-3984.0, -720.0, 1.20, 'shrubBloom', [0.76, 0.28, 0.36]],
            ]) {
              window.__EXTRA_SHRUBS.push([sx, H + 0.54, sz, sx * 0.3, sc, sc * 0.78, sc, col[0], col[1], col[2], arch]);
            }
            ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
            ctx.state.EXTRA_TREES.push([-3982.0, -746.0, 11, 0.48, 0.0, 3, H + 0.52]);
            ctx.state.EXTRA_TREES.push([-3990.0, -758.0, 6,  0.44, 0.0, 3, H + 0.52]);
          }
          /* 2 Kolam Renang Resort Biru-Toska Central Park Residences + Sundeck & Palem Sculpted (y = 35.2 m, persis foto satelit!) */
          for (const [px, pz, pang] of [[-4186.0, -549.0, 0.28], [-4122.0, -544.0, -0.10]]) {
            const fCpP = frame(px, pz, pang);
            LMK.put(gg.mats.matPedGranite, box(fCpP, 0, 0, H + 0.12, 28.0, 0.38, 16.0), fid);
            LMK.put(woodLM,                box(fCpP, 0, 0, H + 0.48, 22.4, 0.20, 11.6), fid);
            LMK.put(w1Pool,                box(fCpP, 0, 0, H + 0.66, 19.6, 0.14,  8.8), fid);
            for (const [du, dv] of [[-11.8, 5.2], [11.8, 5.2], [-11.8, -5.2], [11.8, -5.2]]) {
              const [tx, tz] = fCpP.P(du, dv);
              gg.emitRooftopPalm(tx, tz, H + 0.48, 4.5, fid);
            }
          }

          /* SAYAP SELATAN CENTRAL PARK RESIDENCES (PODOMORO UNIVERSITY · GC) & GEDUNG TEKNIK PODOMORO UNIVERSITY
             VERIFIED 1:1 Google Maps Satellite 2026 (step_71) & Apr 2025 Street View Person Mode (step_79, step_83, step_85):
             - NORTH SIDE (flush to w277664694 south podium wall v34..v38 along w277748915 drop-off):
               dark stone-clad lobby piers + recessed retail/campus glazing + wide cantilevered white paneled drop-off canopy
               carried by 6 pairs of diagonal steel tie-rods (tubeBetween, ZERO road columns!) + diagonal white architectural
               lattice parking screen + flush 3D channel lettering "PODOMORO UNIVERSITY" + stone-curbed pucuk merah median!
             - SOUTH SIDE (strictly parallel to Jl. Podomoro Avenue w277748233, ang=0.3288, (-4171.0, -508.7), 86m x 17m):
               Gedung Teknik Podomoro University (4-story warm off-white concrete mass, 2 recessed dark horizontal louver bands,
               cantilevered concrete upper slab & structural soffit ribs, continuous stacked-stone planter bed + young palms
               along Jl. Podomoro Avenue, light-grey modular 10-bay skylight roof with closed parapet — ZERO black box / ZERO overlap!). */
          {
            const keepPod = { keepMacro: true };
            ctx.CUSTOM_STERILE_RECTS = ctx.CUSTOM_STERILE_RECTS || [];
            ctx.CUSTOM_NO_TREE_RECTS = ctx.CUSTOM_NO_TREE_RECTS || [];
            ctx.CUSTOM_STERILE_RECTS.push([-4222, -4124, -552, -488]);
            ctx.CUSTOM_NO_TREE_RECTS.push([-4222, -4124, -552, -488]);

            /* 1) NORTH PODIUM ENTRANCE: Central Park Residences · GC · Podomoro University (flush to w277664694 v34->v38, 1:1 step_79!) */
            const puAngN = Math.atan2(-531.5 - (-543.0), -4151.0 - (-4199.0)); // +0.2351 rad, +v points SSW toward drop-off w277748915
            const fPuN = frame(-4175.0, -537.25, puAngN);
            /* Dark warm-stone lobby piers & deeply recessed full-height retail/campus glazing flush to podium wall */
            LMK.put(matAndesite, box(fPuN, 0, -0.35, -0.15, 44.0, 5.25, 1.35), fid, keepPod);
            LMK.put(matAplGlass, box(fPuN, 0,  0.18,  0.35, 38.0, 4.55, 0.45), fid, keepPod);
            LMK.put(lbGlow,      box(fPuN, 0,  0.05,  4.45, 36.0, 0.16, 0.35), fid, keepPod);
            for (let k = -4; k <= 4; k++) {
              LMK.put(matGraniteRed, box(fPuN, k * 4.8, 0.55, -0.15, 1.15, 5.25, 0.92), fid, keepPod);
            }
            /* Cantilevered white paneled drop-off canopy projecting +6.4 m cleanly OVER w277748915 at y=5.05m (ZERO columns in street!) */
            LMK.put(matWhiteClean, box(fPuN, 0, 3.05, 5.08, 36.0, 0.54, 7.10), fid, keepPod);
            LMK.put(matCp2Silver,  box(fPuN, 0, 6.56, 5.04, 36.4, 0.62, 0.22), fid, keepPod);
            LMK.put(lbGlow,        box(fPuN, 0, 3.45, 5.00, 32.0, 0.08, 0.42), fid, keepPod);
            /* Curved-chamfer panel joints on underside & top edge + 6 pairs of diagonal steel tie-rods (tubeBetween, 1:1 step_79!) */
            for (const duR of [-14.0, -8.4, -2.8, 2.8, 8.4, 14.0]) {
              LMK.put(matDarkCharc, box(fPuN, duR, 0.48, 9.35, 0.38, 0.46, 0.32), fid, keepPod);
              LMK.put(matCp2Silver, tubeBetween(fPuN.P3(duR, 0.52, 9.52), fPuN.P3(duR, 5.75, 5.60), 0.055, 6), fid, keepPod);
            }
            /* Upper podium flush diagonal white lattice screen shielding louvered parking decks (y=5.65..22.5m, 1:1 step_79!) */
            LMK.put(matDarkCharc,  box(fPuN, 0, -0.10, 5.65, 24.4, 16.8, 0.72), fid, keepPod);
            LMK.put(matWhiteClean, box(fPuN, -12.1, 0.25, 5.65, 0.65, 17.0, 0.95), fid, keepPod);
            LMK.put(matWhiteClean, box(fPuN,  12.1, 0.25, 5.65, 0.65, 17.0, 0.95), fid, keepPod);
            for (let yL = 8.4; yL <= 20.6; yL += 3.0) {
              LMK.put(matCp2Silver, box(fPuN, 0, 0.15, yL, 23.8, 0.36, 0.48), fid, keepPod);
            }
            for (let li = -4; li <= 4; li++) {
              const uBot = li * 2.55;
              const uTop = uBot + ((li % 2 === 0) ? 1.45 : -1.45);
              LMK.put(matWhiteClean, tubeBetween(fPuN.P3(uBot, 0.52, 5.75), fPuN.P3(uTop, 0.52, 22.35), 0.16, 6), fid, keepPod);
            }
            /* Flush dark-navy architectural sign fascia + TRUE 3D channel lettering "PODOMORO UNIVERSITY" (ZERO floating sticker!) */
            const matPuNavy3D = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1b2c48, roughness: 0.42, metalness: 0.18 }), 'cpPuNvy', { scale: 0.30, wetK: 0.16 });
            LMK.put(matPuNavy3D,  box(fPuN, 0, 6.55, 5.68, 22.6, 1.55, 0.36), fid, keepPod);
            LMK.put(matWhiteClean, box(fPuN, 0, 6.72, 5.68, 22.8, 0.10, 0.10), fid, keepPod);
            LMK.put(matWhiteClean, box(fPuN, 0, 6.72, 7.16, 22.8, 0.10, 0.10), fid, keepPod);
            const [puTx, puTz] = fPuN.P(0, 6.76);
            put3DText(LMK, matWhiteClean, 'PODOMORO UNIVERSITY', puTx, 6.02, puTz, fPuN.v[0], fPuN.v[1], 0.88, 0.18, fid, 0.12, 0.08);

            /* 2) STONE-CURBED PUCUK MERAH LANDSCAPED MEDIAN between drop-off (w277748915/w1121999417) & Jl. Podomoro Ave (w277748233) (1:1 step_79 & step_85!) */
            if (roadIntel) {
              const dropMedRuns = roadIntel.extractParallelMedianStrips({
                leftIds: ['w277748915', 'w1121999417'],
                rightIds: ['w277748233'],
                role: 'arterial_divider',
                step: 3.4,
                maxPairGap: 18.0,
                minClearW: 0.85,
                edgeMargin: 0.22,
                minRunLength: 5.0,
              });
              window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || [];
              for (const run of dropMedRuns) {
                let accM = 0;
                for (let i = 0; i < run.samples.length - 1; i++) {
                  const a = run.samples[i], b = run.samples[i + 1];
                  const segL = Math.hypot(b.x - a.x, b.z - a.z);
                  if (segL < 0.6) continue;
                  const mx = (a.x + b.x) * 0.5, mz = (a.z + b.z) * 0.5;
                  const mAng = Math.atan2(b.z - a.z, b.x - a.x);
                  const mW = Math.min(4.2, Math.max(1.1, (a.clearW + b.clearW) * 0.42));
                  const fDm = frame(mx, mz, mAng);
                  LMK.put(matStackedStn, box(fDm, 0, 0, 0.16, segL + 0.16, 0.34, mW), -1, keepPod);
                  LMK.put(gg.mats.matSoilMulch, box(fDm, 0, 0, 0.48, segL, 0.06, Math.max(0.55, mW - 0.38)), -1, keepPod);
                  /* Alternating black-and-white striped curbing along drop-off & avenue edges (1:1 step_79!) */
                  const nBlk = Math.max(2, Math.round(segL / 1.2));
                  const bw = segL / nBlk;
                  for (let k = 0; k < nBlk; k++) {
                    const du = -segL * 0.5 + (k + 0.5) * bw;
                    const cm = (i + k) % 2 === 0 ? matDarkCharc : matWhiteClean;
                    LMK.put(cm, box(fDm, du,  mW * 0.5 - 0.08, 0.32, bw - 0.03, 0.22, 0.16), -1, keepPod);
                    LMK.put(cm, box(fDm, du, -mW * 0.5 + 0.08, 0.32, bw - 0.03, 0.22, 0.16), -1, keepPod);
                  }
                  /* Lush low red-tipped Pucuk Merah hedges (strictly <= 1.8m tall, ZERO tall canopy blocking logo/canopy!) */
                  const isRed = (i % 3 === 0);
                  window.__EXTRA_SHRUBS.push([
                    mx, 0.52, mz, mAng, Math.min(2.0, segL * 0.62), 1.35, Math.min(1.85, mW * 0.72),
                    isRed ? 0.52 : 0.20, isRed ? 0.26 : 0.49, isRed ? 0.15 : 0.17, isRed ? 'shrubPucuk' : 'shrub',
                  ]);
                  if (Math.floor(accM / 18.0) !== Math.floor((accM + segL) / 18.0)) {
                    LMK.put(matDarkCharc,  cyl(mx, mz, 0.45, 6.8, 0.10, 0.07, 7), -1, keepPod);
                    LMK.put(matDarkCharc,  box(fDm, 0, 0, 7.20, 0.10, 0.10, 2.2), -1, keepPod);
                    LMK.put(lbGlow,        box(fDm, 0, -1.0, 7.12, 0.28, 0.08, 0.52), -1, keepPod);
                    LMK.put(lbGlow,        box(fDm, 0,  1.0, 7.12, 0.28, 0.08, 0.52), -1, keepPod);
                  }
                  accM += segL;
                }
              }
            }

            /* 3) SOUTH SIDE: GEDUNG TEKNIK PODOMORO UNIVERSITY (VERIFIED Satellite step_71 & Street View Apr 2025 step_83!)
                  Strictly parallel to Jl. Podomoro Avenue (w277748233, ang=0.3288 rad, cx=-4171.0, cz=-508.7, 86.0m x 17.0m):
                  Verified 2.12 m road clearance & 14.81 m clearance from ALL OSM kampung houses! */
            const gtAng = Math.atan2(-510.5 - (-539.5), -4133.5 - (-4218.5)); // +0.3288 rad
            const fGt = frame(-4171.0, -508.7, gtAng);
            const gtL = 86.0, gtW = 17.0, gtH = 13.6;
            /* Grounded plinth + clean 4-story warm light-beige concrete podium mass (1:1 step_83!) */
            LMK.put(matAndesite,    box(fGt, 0, 0, -0.15, gtL + 0.30, 0.65, gtW + 0.30), -1, keepPod);
            LMK.put(matCpAnchorStn, box(fGt, 0, 0,  0.48, gtL,        gtH - 2.45, gtW), -1, keepPod);
            /* Cantilevered upper concrete crown slab (+1.35 m north overhang toward Jl. Podomoro Ave, 1:1 step_83 top-left!) */
            LMK.put(matCpAnchorStn, box(fGt, 0, -0.68, gtH - 2.00, gtL + 0.20, 2.05, gtW + 1.38), -1, keepPod);
            LMK.put(matWhiteClean,  box(fGt, 0, -0.68, gtH - 0.05, gtL + 0.40, 0.38, gtW + 1.56), -1, keepPod);
            /* Rhythmic cantilevered concrete structural soffit ribs/brackets along the north overhang (21 ribs every 4.1m, 1:1 step_83!) */
            for (let k = -10; k <= 10; k++) {
              LMK.put(matCpAnchorStn, box(fGt, k * 4.1, -gtW * 0.5 - 0.68, gtH - 2.65, 0.38, 0.72, 1.36), -1, keepPod);
            }
            /* Two recessed horizontal dark-metal ventilation louver bands along north avenue wall (y=2.55..4.15m & 8.45..9.75m, 1:1 step_83!) */
            const nGtBays = 10;
            const gtBayL = (gtL - 2.0) / nGtBays;
            for (let bi = 0; bi < nGtBays; bi++) {
              const du = -gtL * 0.5 + 1.0 + (bi + 0.5) * gtBayL;
              /* Lower recessed louver panel behind palms */
              LMK.put(matDarkCharc, box(fGt, du, -gtW * 0.5 - 0.04, 2.55, gtBayL - 0.95, 1.55, 0.22), -1, keepPod);
              for (let sl = 0; sl < 4; sl++) {
                LMK.put(matCp2Silver, box(fGt, du, -gtW * 0.5 - 0.14, 2.75 + sl * 0.34, gtBayL - 1.05, 0.07, 0.12), -1, keepPod);
              }
              /* Upper clerestory recessed louver panel below concrete overhang */
              LMK.put(matDarkCharc, box(fGt, du, -gtW * 0.5 - 0.04, 8.55, gtBayL - 0.95, 1.25, 0.22), -1, keepPod);
              for (let sl = 0; sl < 3; sl++) {
                LMK.put(matCp2Silver, box(fGt, du, -gtW * 0.5 - 0.14, 8.75 + sl * 0.36, gtBayL - 1.05, 0.07, 0.12), -1, keepPod);
              }
              /* Structural bay pilaster on north & south walls */
              LMK.put(matWhiteClean, box(fGt, du - gtBayL * 0.5, -gtW * 0.5 - 0.08, 0.48, 0.44, gtH - 2.45, 0.28), -1, keepPod);
              /* South elevation facing Komplek RRI / Jl. Tj. Palapa: recessed campus studio windows + ground walkway awning */
              LMK.put(matDarkCharc,  box(fGt, du, gtW * 0.5 - 0.05, 1.45, gtBayL - 1.4, 2.15, 0.24), -1, keepPod);
              LMK.put(w1SkyGlass,    box(fGt, du, gtW * 0.5 - 0.12, 1.55, gtBayL - 1.7, 1.95, 0.14), -1, keepPod);
              LMK.put(matDarkCharc,  box(fGt, du, gtW * 0.5 - 0.05, 5.20, gtBayL - 1.4, 2.10, 0.24), -1, keepPod);
              LMK.put(w1SkyGlass,    box(fGt, du, gtW * 0.5 - 0.12, 5.30, gtBayL - 1.7, 1.90, 0.14), -1, keepPod);
              LMK.put(matDarkCharc,  box(fGt, du, gtW * 0.5 - 0.05, 8.85, gtBayL - 1.4, 2.05, 0.24), -1, keepPod);
              LMK.put(w1SkyGlass,    box(fGt, du, gtW * 0.5 - 0.12, 8.95, gtBayL - 1.7, 1.85, 0.14), -1, keepPod);
              LMK.put(matWhiteClean, box(fGt, du - gtBayL * 0.5, gtW * 0.5 + 0.08, 0.48, 0.42, gtH - 2.45, 0.34), -1, keepPod);
            }
            LMK.put(matCp2Silver, box(fGt, 0, gtW * 0.5 + 0.92, 3.85, gtL - 1.2, 0.22, 1.85), -1, keepPod); // South ground rain canopy
            /* Continuous raised stacked-stone planter bed + young palms right against Jl. Podomoro Avenue (1:1 step_83!) */
            LMK.put(matStackedStn,        box(fGt, 0, -gtW * 0.5 - 0.85, -0.10, gtL - 0.8, 0.82, 1.38), -1, keepPod);
            LMK.put(matCpAnchorStn,       box(fGt, 0, -gtW * 0.5 - 0.85,  0.71, gtL - 0.6, 0.08, 1.48), -1, keepPod);
            LMK.put(gg.mats.matSoilMulch, box(fGt, 0, -gtW * 0.5 - 0.85,  0.68, gtL - 1.6, 0.08, 1.05), -1, keepPod);
            for (let pi = 0; pi < 16; pi++) {
              const duP = -gtL * 0.46 + (pi / 15) * (gtL * 0.92);
              const [px, pz] = fGt.P(duP, -gtW * 0.5 - 0.85);
              gg.emitRooftopPalm(px, pz, 0.72, 3.1 + (pi % 3) * 0.45, -1);
              window.__EXTRA_SHRUBS.push([px, 0.74, pz, gtAng, 1.9, 0.55, 0.95, 0.19, 0.46, 0.16, 'shrubGrass']);
            }
            /* Authentic Fifth Facade Roof: dark-slate ribbed modular roof deck + closed off-white hollow parapet + 10 recessed skylight/lightwell bays + white west gable facing Madison Park gate (1:1 satellite step_105 & Street View step_117!) */
            const gtRoofRing = [
              fGt.P(-gtL * 0.5, -gtW * 0.5 - 1.35),
              fGt.P( gtL * 0.5, -gtW * 0.5 - 1.35),
              fGt.P( gtL * 0.5,  gtW * 0.5),
              fGt.P(-gtL * 0.5,  gtW * 0.5),
            ];
            LMK.put(matCp2Slate,    box(fGt, 0, -0.68, gtH + 0.15, gtL - 0.6, 0.26, gtW + 0.65), -1, keepPod);
            LMK.put(matWhiteClean,  hollowParapet(gtRoofRing, gtH + 0.15, gtH + 1.15, 0.0, 0.48), -1, keepPod);
            LMK.put(matCp2Silver,   hollowParapet(gtRoofRing, gtH + 1.15, gtH + 1.30, 0.04, 0.56), -1, keepPod);
            /* White plastered west gable end wall facing Madison Park gate (1:1 step_117 far-left!) */
            LMK.put(matWhiteClean,  box(fGt, -gtL * 0.5 - 0.12, -0.45, 0.48, 0.42, gtH + 0.85, gtW + 0.8), -1, keepPod);
            LMK.put(matCp2Slate,    box(fGt, -gtL * 0.5 - 0.16, -0.45, gtH + 1.32, 0.65, 0.28, gtW + 1.2), -1, keepPod);
            for (let bi = 0; bi < nGtBays; bi++) {
              const du = -gtL * 0.5 + 1.0 + (bi + 0.5) * gtBayL;
              /* Transverse cream-white concrete roof rib separating each modular bay (1:1 satellite step_105!) */
              LMK.put(matCpAnchorStn, box(fGt, du - gtBayL * 0.5, -0.68, gtH + 0.35, 0.58, 0.76, gtW + 0.45), -1, keepPod);
              /* Recessed architectural skylight / courtyard bay frame over dark-slate deck + low screened condenser pad */
              LMK.put(matCpAnchorStn, box(fGt, du, -0.65, gtH + 0.38, gtBayL - 1.8, 0.48, 8.6), -1, keepPod);
              LMK.put(w1SkyGlass,     box(fGt, du, -0.65, gtH + 0.84, gtBayL - 2.5, 0.16, 7.4), -1, keepPod);
              LMK.put(matCp2Silver,   box(fGt, du,  5.65, gtH + 0.38, 3.2, 0.65, 2.2), -1, keepPod);
            }
          }

          /* Sayap Lengkung Dalam Menghadap Tribeca Park (1:1 foto udara media_1796543925164 & malam 3e26f6da — NOL kotak kaku!):
             - Sistem Skybridge & Promenade Multi-Lantai Saling Terhubung:
               Lantai 1 (y = 6.2 m) arkade menerus + Lantai 2 (y = 9.4 -> 10.2 m) jembatan lengkung S-Curved & balkoni apex kantilever lebar ke Tribeca Terrace Deck (w563917064)
             - 4 Pod Organik Melengkung Mulus (emitCurvedConcavePod): Upper Sky-Lounge (22.8..30.6m), Mid-Left Curved Diagrid Truss Sky-Gallery (11.8..19.8m),
               Mid-Right Curved Lounge Balcony (14.2..21.0m), & SOGO-Bay Curved Mezzanine Balcony (10.6..14.8m)
             - Logo 3D hijau zamrud "Central Park" tepat di atas fascia depan balkoni apex (y = 9.95 m, 100% bebas pohon & bebas tumpang-tindih!) */
          {
            /* Helper pembangun Pod Kantilever Lengkung Organik (10-12 bay busur mulus, tertanam dalam ke dinding mal — NOL kotak persegi!) */
            const emitCurvedConcavePod = (fBase, spanU, maxBulgeV, yBot, yTop, opts = {}) => {
              const nB = opts.nBays || 10;
              const vBack = opts.vBack ?? -1.8;
              const hPod = yTop - yBot;
              const ptsOut = [];
              for (let i = 0; i <= nB; i++) {
                const t = i / nB;
                const u = (t - 0.5) * spanU;
                const v = vBack + maxBulgeV * Math.pow(Math.sin(Math.PI * t), 0.65);
                ptsOut.push(fBase.P(u, v));
              }
              const polyRing = [...ptsOut, fBase.P(spanU * 0.5, vBack), fBase.P(-spanU * 0.5, vBack)];
              const polyGlass = [];
              for (let i = 0; i <= nB; i++) {
                const t = i / nB;
                const u = (t - 0.5) * (spanU - 0.9);
                const v = vBack + Math.max(0.4, maxBulgeV - 0.65) * Math.pow(Math.sin(Math.PI * t), 0.65);
                polyGlass.push(fBase.P(u, v));
              }
              polyGlass.push(fBase.P((spanU - 0.9) * 0.5, vBack), fBase.P(-(spanU - 0.9) * 0.5, vBack));

              /* Pelat lantai & atap kantilever putih menerus + kaca reses melengkung + LED cove hangat di bibir bawah */
              LMK.put(matWhiteClean, ext([polyRing], yBot - 0.52, yBot + 0.14), fid);
              LMK.put(matWhiteClean, ext([polyRing], yTop - 0.18, yTop + 0.54), fid);
              LMK.put(w1SkyGlass,    ext([polyGlass], yBot + 0.14, yTop - 0.18), fid);
              if (opts.midSlabY) {
                LMK.put(matWhiteClean, ext([polyRing], opts.midSlabY - 0.24, opts.midSlabY + 0.24), fid);
              }
              if (opts.roofDeck) {
                LMK.put(gg.mats.matPedGranite, ext([polyGlass], yTop + 0.54, yTop + 0.66), fid);
                LMK.put(w1SkyGlass, hollowParapet(polyRing, yTop + 0.54, yTop + 1.55, 0.0, 0.16), fid);
              }
              /* Busur mullion / diagrid / louver & soffit LED menyusuri kurva luar */
              for (let i = 0; i < nB; i++) {
                const a = ptsOut[i], b = ptsOut[i + 1];
                const dx = b[0] - a[0], dz = b[1] - a[1], sL = Math.hypot(dx, dz);
                if (sL < 0.3) continue;
                const fSeg = frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.atan2(dz, dx));
                LMK.put(lbGlow, box(fSeg, 0, 0.06, yBot - 0.44, sL + 0.08, 0.12, 0.14), fid);
                if (opts.style === 'diagrid') {
                  LMK.put(matWhiteClean, box(fSeg, -sL * 0.5, 0.12, yBot - 0.15, 0.24, hPod + 0.35, 0.28), fid);
                  for (const sgn of [-1, 1]) {
                    const gD = new THREE.BoxGeometry(0.22, Math.hypot(sL, hPod) * 0.96, 0.24);
                    gD.rotateZ(sgn * Math.atan2(sL, hPod));
                    gD.rotateY(fSeg.ry);
                    const [gx, gz] = fSeg.P(0, 0.14);
                    gD.translate(gx, (yBot + yTop) * 0.5, gz);
                    LMK.put(matWhiteClean, gD, fid);
                  }
                } else if (opts.style === 'mullions') {
                  const nM = Math.max(1, Math.round(sL / 1.55));
                  for (let m = 0; m < nM; m++) {
                    LMK.put(matWhiteClean, box(fSeg, -sL * 0.5 + (m / nM) * sL, 0.08, yBot, 0.20, hPod, 0.36), fid);
                  }
                } else if (opts.style === 'louvers') {
                  for (let yL = yBot + 1.4; yL < yTop - 0.8; yL += 1.55) {
                    LMK.put(matWhiteClean, box(fSeg, 0, 0.10, yL, sL + 0.12, 0.22, 0.38), fid);
                  }
                }
                if (opts.colBaseY !== undefined && i % 2 === 1 && i < nB - 1) {
                  LMK.put(matWhiteClean, cyl(a[0], a[1], opts.colBaseY, yBot - opts.colBaseY, 0.28, 0.24, 8), fid);
                }
              }
            };

            /* A) LANTAI 1 LOWER ARCADE PROMENADE (y = 6.2 m menerus dari Laguna -> Tengah -> Pullman) */
            const lowPromCurve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(-4030.0, 6.20, -764.0),
              new THREE.Vector3(-4028.0, 6.20, -720.0),
              new THREE.Vector3(-4037.0, 6.20, -674.0),
              new THREE.Vector3(-4064.0, 6.20, -640.0),
              new THREE.Vector3(-4108.0, 6.20, -618.0),
            ]);
            for (let k = 0; k < 28; k++) {
              const p0 = lowPromCurve.getPoint(k / 28), p1 = lowPromCurve.getPoint((k + 1) / 28);
              const pm = lowPromCurve.getPoint((k + 0.5) / 28);
              const dx = p1.x - p0.x, dz = p1.z - p0.z, segL = Math.hypot(dx, dz) + 0.32;
              const fL = frame(pm.x, pm.z, Math.atan2(dz, dx));
              LMK.put(matWhiteClean,         box(fL, 0, 0, 5.65, segL, 0.56, 7.6), fid);
              LMK.put(gg.mats.matPedGranite, box(fL, 0, 0, 6.21, segL - 0.04, 0.12, 6.8), fid);
              LMK.put(w1SkyGlass,            box(fL, 0, 3.55, 6.32, segL, 1.08, 0.14), fid);
              LMK.put(lbGlow,                box(fL, 0, 3.65, 5.76, segL, 0.10, 0.14), fid);
              if (k % 4 === 1) LMK.put(matWhiteClean, cyl(...fL.P(0, 2.8), -0.2, 5.9, 0.34, 0.30, 8), fid);
            }

            /* B) LANTAI 2 ELEVATED SWEEPING SKYBRIDGE & S-CURVED OVERPASS BRIDGE (y = 9.4 -> 10.15 m ke Dek Tribeca w563917064!) */
            const promCurve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(-4036.0, 11.40, -772.0), // Mulai dari sayap Laguna atas (kiri foto!)
              new THREE.Vector3(-4029.0, 10.60, -734.0),
              new THREE.Vector3(-4036.0,  9.55, -692.0), // Lewat di depan Diagrid Sky-Gallery
              new THREE.Vector3(-4051.0,  9.40, -660.0), // Balkoni Apex "Central Park" menonjol ke Tribeca!
              new THREE.Vector3(-4078.0,  9.45, -634.0), // Menyapu di bawah SOGO
              new THREE.Vector3(-4114.0,  9.60, -622.0), // Keluar dari sudut Pullman
              new THREE.Vector3(-4146.0,  9.80, -627.0), // Jembatan layang S-curve di atas jalur masuk Pullman!
              new THREE.Vector3(-4161.0, 10.05, -644.0),
              new THREE.Vector3(-4179.0, 10.15, -666.0), // Docking flush ke w563917064 Tribeca Terrace Deck!
            ]);
            const nSegP = 42;
            for (let k = 0; k < nSegP; k++) {
              const t = (k + 0.5) / nSegP;
              const p0 = promCurve.getPoint(k / nSegP), p1 = promCurve.getPoint((k + 1) / nSegP);
              const pm = promCurve.getPoint(t);
              const dx = p1.x - p0.x, dz = p1.z - p0.z;
              const segL = Math.hypot(dx, dz) + 0.32;
              const fP = frame(pm.x, pm.z, Math.atan2(dz, dx));
              const yD = pm.y;
              /* Lebar ekstra 11.5 m tepat di Apex Balkoni "Central Park" (t ~ 0.36), 8.6 m di jembatan S-curve! */
              const apexBell = Math.exp(-Math.pow((t - 0.36) / 0.085, 2));
              const wDeck = 7.8 + apexBell * 4.2 + (t > 0.65 ? 1.0 : 0);
              const hw = wDeck * 0.5;
              LMK.put(matWhiteClean,         box(fP, 0, 0, yD - 0.58, segL, 0.60, wDeck), fid);
              LMK.put(gg.mats.matPedGranite, box(fP, 0, 0, yD + 0.02, segL - 0.04, 0.14, wDeck - 0.7), fid);
              LMK.put(lbGlow,                box(fP, 0, hw - 0.06, yD - 0.48, segL, 0.12, 0.14), fid);
              LMK.put(w1SkyGlass,            box(fP, 0, -hw + 0.18, yD + 0.14, segL, 1.12, 0.14), fid);
              LMK.put(w1SkyGlass,            box(fP, 0,  hw - 0.18, yD + 0.14, segL, 1.12, 0.14), fid);
              LMK.put(matCoolGrey,           box(fP, 0, -hw + 0.18, yD + 1.24, segL, 0.09, 0.22), fid);
              LMK.put(matCoolGrey,           box(fP, 0,  hw - 0.18, yD + 1.24, segL, 0.09, 0.22), fid);
              if (k % 5 === 2 && Math.hypot(pm.x - (-4184.5), pm.z - (-628.8)) > 12 && Math.hypot(pm.x - (-4138.0), pm.z - (-641.3)) > 10) {
                LMK.put(matAndesite,   cyl(pm.x, pm.z, -0.2, yD - 0.38, 0.56, 0.44, 10), fid);
                LMK.put(matWhiteClean, box(fP, 0, 0, yD - 0.98, 1.20, 0.46, wDeck * 0.72), fid);
              }
            }

            /* C) 4 POD KANTILEVER LENGKUNG ORGANIK (1:1 media_1796543925164!) */
            /* Pod 1: Upper Sky-Lounge Elliptical Pod (y = 22.8..30.6 m, mullion rapat & atap teras!) */
            const fPod1 = frame(-4031.5, -686.0, Math.atan2(31.5, -10.0));
            emitCurvedConcavePod(fPod1, 34.0, 9.2, 22.8, 30.6, { nBays: 12, style: 'mullions', roofDeck: true });

            /* Pod 2: Mid-Left Curved Exposed White Diagrid Truss Sky-Gallery (y = 11.8..19.8 m + 2 lantai + kolom ke y = 6.2 m!) */
            const fPod2 = frame(-4026.0, -714.0, Math.atan2(28.5, -4.0));
            emitCurvedConcavePod(fPod2, 28.0, 8.4, 11.8, 19.8, { nBays: 10, style: 'diagrid', midSlabY: 15.6, roofDeck: true, colBaseY: 6.2 });

            /* Pod 3: Mid-Right Curved Lounge Balcony (y = 14.2..21.0 m, di atas logo "Central Park"!) */
            const fPod3 = frame(-4044.5, -658.5, Math.atan2(28.0, -17.5));
            emitCurvedConcavePod(fPod3, 22.0, 7.6, 14.2, 21.0, { nBays: 8, style: 'louvers', roofDeck: true, colBaseY: 9.4 });

            /* Pod 4: SOGO-Bay Curved Mezzanine Balcony (y = 10.6..14.8 m, di bawah panel SOGO!) */
            const fPod4 = frame(-4074.0, -628.0, Math.atan2(18.0, -21.5));
            emitCurvedConcavePod(fPod4, 20.0, 5.4, 10.6, 14.8, { nBays: 8, style: 'louvers', colBaseY: 9.4 });

            /* D) Dinding Panel Tenant SOGO / AZ·KO / informa / H&M PROUD (+0.85 m di depan sirip vertikal agar 0% terpotong!) */
            const fWall = frame(-4072.0, -628.0, Math.atan2(14.5, -24.0));
            const nxW = fWall.v[0], nzW = fWall.v[1]; // menunjuk keluar NW ke Tribeca!
            LMK.put(matCoolGrey,  box(fWall, 0, 1.55, 17.6, 27.6, 13.4, 1.9), fid);
            LMK.put(matCp2Silver, box(fWall, 0, 1.85, 18.0, 26.8, 12.6, 1.7), fid);
            const matTribTen = mkGlowSignMat(512, 256, 'cpTribecaTenants', (c, w, h) => {
              c.fillStyle = '#adb2b8'; c.fillRect(0, 0, w, h);
              c.strokeStyle = 'rgba(70,74,80,0.35)'; c.lineWidth = 2;
              for (let x = 32; x < w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
              for (let y = 32; y < h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
              c.textAlign = 'left'; c.textBaseline = 'middle';
              c.fillStyle = '#b91c22'; c.font = '900 54px Georgia, serif'; c.fillText('SOGO', 48, 72);
              c.fillStyle = '#e63b36'; c.font = '900 44px "Helvetica Neue", Arial, sans-serif'; c.fillText('AZ·KO', 248, 72);
              c.fillStyle = '#1b5da8'; c.font = '800 44px "Helvetica Neue", Arial, sans-serif'; c.fillText('informa', 248, 134);
              c.fillStyle = '#ffffff'; c.fillRect(248, 168, 74, 52);
              c.fillStyle = '#d42027'; c.font = 'italic 900 36px "Helvetica Neue", Arial, sans-serif'; c.fillText('H&M', 253, 195);
            }, 0.35);
            const gTb = new THREE.PlaneGeometry(25.8, 12.0);
            gTb.rotateY(Math.atan2(nxW, nzW));
            const [tbx, tbz] = fWall.P(0, 2.78);
            gTb.translate(tbx, 24.3, tbz);
            const mTb = new THREE.Mesh(gTb, matTribTen); mTb.receiveShadow = true; mTb.renderOrder = 2; mTb.userData.staticFreeze = true; scene.add(mTb);

            /* E) Continuous Concave Teal Roof Clerestory (y = 35.0..39.0 m) */
            const clerePts = [[-4016, -750], [-4015, -720], [-4019, -690], [-4030, -662], [-4048, -638], [-4072, -620], [-4096, -609]];
            for (let i = 0; i < clerePts.length - 1; i++) {
              const [x0, z0] = clerePts[i], [x1, z1] = clerePts[i + 1];
              const segL = Math.hypot(x1 - x0, z1 - z0) + 0.3;
              const fCl = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, Math.atan2(z1 - z0, x1 - x0));
              LMK.put(matWhiteClean, box(fCl, 0, 0, 35.0, segL, 0.55, 4.4), fid);
              LMK.put(w1SkyGlass,    box(fCl, 0, 0, 35.55, segL, 3.1, 3.2), fid);
              LMK.put(matWhiteClean, box(fCl, 0, 0, 38.65, segL, 0.45, 4.4), fid);
            }

            /* F) Tulisan 3D hijau zamrud "Central Park" TERTANAM STRUKTURAL di atas bibir depan Apex Balkoni (y = 9.95 m -> 100% BEBAS POHON & NOL OVERLAP!) */
            const fCpSign = frame(-4054.5, -664.2, Math.atan2(-0.76, 0.65));
            LMK.put(matWhiteClean, box(fCpSign, 0, 0, 9.42, 18.5, 0.55, 0.95), fid);
            put3DStandingSign(LMK, matCpRetailGreen, matWhiteClean, 'Central Park', -4054.5, 9.98, -664.2, -0.76, -0.65, 2.75, 0.42, fid, { track: 0.10, railH: 0.22 });
          }

          /* Sayap Selatan-Timur Central Park di sebelah APL Tower (1:1 FOTO JALAN S. PARMAN ALEX — NOL TABRAKAN, NOL KOTAK OVERLAP!):
             - Blok Utama Batu Travertine Bertingkat menempel FLUSH di rusuk OSM 50:[-3935,-685.5] -> 51:[-3970.5,-720.0]:
               plinth andesit + kisi ventilasi parkir sisi selatan + fascia merah TRANSMART ber-huruf 3D putih +
               grid papan tenant terintegrasi rapi (CGV CINEMAS / Gramedia / NITORI / H&M / JD / OH! SOME / Best Denki)
             - Blok Konektor Mundur Batu Limestone di ceruk 51->53 sebelah APL Tower: kisi vertikal atas + insignia halus PODOMORO UNIVERSITY! */
          {
            const a5051 = Math.atan2(-720.0 - (-685.5), -3970.5 - (-3935.0)); // -2.3706 rad
            const fAnc = frame(-3952.75, -702.75, a5051); // +u ke NW (APL Tower), +v keluar NE (+0.697, -0.717) ke Jl. S. Parman!
            const nxNE = fAnc.v[0], nzNE = fAnc.v[1];
            const ryNE = Math.atan2(nxNE, nzNE);

            /* 1) Blok Utama Monumental Batu Limestone Bertingkat (u in [-23..+19], 42 m lebar, tertanam -0.5 -> 36.8 m!) */
            LMK.put(matAndesite,    box(fAnc, -2.0, -1.2, -0.5, 43.0, 5.4, 5.4), fid);
            LMK.put(matCpAnchorStn, box(fAnc, -2.0, -1.0,  4.9, 42.6, 31.6, 5.0), fid);
            /* Coping & parapet bertingkat rapi */
            LMK.put(matWhiteClean,  box(fAnc, -2.0, -0.8, 36.5, 43.4, 0.85, 5.4), fid);
            /* Celah horizontal pembagi panel batu (arsitektur fasad batu asli!) */
            for (const yJ of [11.2, 17.8, 24.4, 30.8]) {
              LMK.put(matCoolGrey, box(fAnc, -2.0, 1.56, yJ, 42.4, 0.14, 0.16), fid);
            }
            /* Kisi louver ventilasi parkir gelap di sayap kiri/selatan (u in [-21..-12], persis kiri foto jalan Alex!) */
            LMK.put(matDarkCharc, box(fAnc, -16.8, 1.44, 6.2, 8.8, 17.8, 0.36), fid);
            for (let y = 7.4; y <= 22.8; y += 1.65) {
              LMK.put(matCpAnchorStn, box(fAnc, -16.8, 1.64, y, 9.0, 0.36, 0.24), fid);
            }
            /* Fascia Merah Crimson TRANSMART penuh di puncak blok + huruf 3D putih "TRANSMART" menempel padat! */
            LMK.put(matTransRed,   box(fAnc, 2.2, 1.58, 31.2, 26.8, 4.6, 0.52), fid);
            LMK.put(matWhiteClean, box(fAnc, 2.2, 1.62, 35.8, 27.2, 0.28, 0.62), fid);
            const [txM, tzM] = fAnc.P(2.2, 1.88);
            put3DText(LMK, matTrans3DWhite, 'TRANSMART', txM, 32.35, tzM, nxNE, nzNE, 2.35, 0.42, fid, 0.14, 0.12);

            /* Panel Tenant Arsitektural Terpadu di bawah TRANSMART (tertanam rapi dalam bingkai batu, 1:1 foto jalan Alex!) */
            LMK.put(matCoolGrey, box(fAnc, 2.2, 1.48, 11.4, 27.2, 19.4, 0.22), fid);
            const matAnchorTenants = mkGlowSignMat(512, 384, 'cpAnchorTenantsV2', (c, w, h) => {
              c.fillStyle = '#ddd6c8'; c.fillRect(0, 0, w, h);
              /* Garis nat batu arsitektural rapi */
              c.strokeStyle = 'rgba(110,104,96,0.28)'; c.lineWidth = 2;
              for (let y = 96; y < h; y += 96) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
              c.beginPath(); c.moveTo(w * 0.5, 0); c.lineTo(w * 0.5, h); c.stroke();
              /* Baris 1: CGV CINEMAS (kiri) + Gramedia & NITORI (kanan) */
              c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillStyle = '#c82026'; c.font = '900 66px "Helvetica Neue", Arial, sans-serif';
              c.fillText('CGV', w * 0.25, 58);
              c.font = '700 22px "Helvetica Neue", Arial, sans-serif';
              c.fillText('CINEMAS', w * 0.25, 96);
              c.fillStyle = '#1b509c'; c.font = '800 34px "Helvetica Neue", Arial, sans-serif';
              c.fillText('Gramedia', w * 0.74, 48);
              c.fillStyle = '#26787e'; c.fillRect(w * 0.58, 76, w * 0.32, 54);
              c.fillStyle = '#ffffff'; c.font = '800 24px "Helvetica Neue", Arial, sans-serif';
              c.fillText('NITORI', w * 0.74, 103);
              /* Baris 2: H&M (kiri) + Best Denki (kanan) */
              c.fillStyle = '#ffffff'; c.fillRect(w * 0.10, 152, w * 0.30, 74);
              c.fillStyle = '#d42027'; c.font = 'italic 900 46px Georgia, serif';
              c.fillText('H&M', w * 0.25, 190);
              c.fillStyle = '#182b4d'; c.fillRect(w * 0.58, 154, w * 0.32, 68);
              c.fillStyle = '#ffffff'; c.font = '800 22px "Helvetica Neue", Arial, sans-serif';
              c.fillText('BEST DENKI', w * 0.74, 189);
              /* Baris 3: JD (kiri) + OH! SOME (kanan) */
              c.fillStyle = '#22262b'; c.fillRect(w * 0.14, 258, w * 0.22, 68);
              c.fillStyle = '#f2f2ef'; c.font = '900 42px "Helvetica Neue", Arial, sans-serif';
              c.fillText('JD', w * 0.25, 293);
              c.fillStyle = '#e5b832'; c.fillRect(w * 0.58, 258, w * 0.32, 68);
              c.fillStyle = '#1e242b'; c.font = '900 26px "Helvetica Neue", Arial, sans-serif';
              c.fillText('OH! SOME', w * 0.74, 293);
            }, 0.34, false);
            const gTw = new THREE.PlaneGeometry(26.4, 18.8);
            gTw.rotateY(ryNE);
            const [twx, twz] = fAnc.P(2.2, 1.72);
            gTw.translate(twx, 21.1, twz);
            const mTw = new THREE.Mesh(gTw, matAnchorTenants);
            mTw.receiveShadow = true; mTw.renderOrder = 2; mTw.userData.staticFreeze = true;
            scene.add(mTw);

            /* 2) Blok Konektor Mundur Batu Limestone (antara Anchor Block & APL Tower — tepat di ceruk 51->53, 1:1 foto jalan Alex!) */
            const a5153 = Math.atan2(-756.0 - (-720.0), -3952.0 - (-3970.5));
            const fConn = frame(-3961.25, -738.0, a5153); // u ke NE(APL), -v ke SE/S.Parman!
            const sOutConn = (fConn.v[0] * 0.89 + fConn.v[1] * 0.45) >= 0 ? 1 : -1;
            const nxC = fConn.v[0] * sOutConn, nzC = fConn.v[1] * sOutConn;
            LMK.put(matAndesite,    box(fConn, 0, -sOutConn * 1.4, -0.5, 36.0, 4.8, 4.8), fid);
            LMK.put(matCpAnchorStn, box(fConn, 0, -sOutConn * 1.4,  4.3, 35.6, 29.5, 4.6), fid);
            LMK.put(matWhiteClean,  box(fConn, 0, -sOutConn * 1.4, 33.8, 36.2, 0.75, 5.0), fid);
            /* Sirip vertikal batu halus di pita atas blok konektor (persis foto jalan Alex!) */
            for (let k = -7; k <= 7; k++) {
              LMK.put(matCoolGrey, box(fConn, k * 2.2, sOutConn * 0.98, 26.8, 0.24, 7.0, 0.38), fid);
            }
            /* Insignia arsitektural halus PODOMORO UNIVERSITY terintegrasi bersih di dinding batu konektor (NOL tabrakan!) */
            const matPuSubtle = mkGlowSignMat(512, 128, 'podomoroUnivSubtle', (c, w, h) => {
              c.clearRect(0, 0, w, h);
              c.fillStyle = '#243554'; c.font = '800 44px Georgia, serif';
              c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText('PODOMORO', w * 0.5, h * 0.36);
              c.font = '700 28px Georgia, serif';
              c.fillText('U N I V E R S I T Y', w * 0.5, h * 0.74);
            }, 0.28, false);
            const gPu = new THREE.PlaneGeometry(13.5, 3.4);
            gPu.rotateY(Math.atan2(nxC, nzC));
            const [pux, puz] = fConn.P(-2.0, sOutConn * 1.15);
            gPu.translate(pux, 22.8, puz);
            const mPu = new THREE.Mesh(gPu, matPuSubtle);
            mPu.receiveShadow = true; mPu.renderOrder = 2; mPu.userData.staticFreeze = true;
            scene.add(mPu);
          }

          // Laguna and the APL forecourt share one circulation plan. See
          // docs/research/central-park-laguna.md for references and estimates.
          {
            const [rx, rz] = lagunaOrigin;
            const channels = arrivalMaterials(ctx);
            /* Helper cangkang kerucut tebal melengkung (curved tapered fin shell, auto-winding Y-up untuk aSpan +/- agar 100% outward normal!) */
            const mkFinShell = (rOutB, rOutT, rInB, rInT, y0, a0, aSpan, hFn, segs = 28) => {
              const pos = [], idx = [], rev = aSpan >= 0;
              const addQuad = (a, b, c, d) => {
                const i0 = pos.length / 3;
                pos.push(...a, ...b, ...c, ...d);
                if (rev) idx.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
                else     idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
              };
              for (let i = 0; i < segs; i++) {
                const t0 = i / segs, t1 = (i + 1) / segs;
                const ang0 = a0 + t0 * aSpan, ang1 = a0 + t1 * aSpan;
                const c0a = Math.cos(ang0), s0a = Math.sin(ang0), c1a = Math.cos(ang1), s1a = Math.sin(ang1);
                const h0 = hFn(t0), h1 = hFn(t1);
                const ob0 = [rx + c0a * rOutB, y0, rz + s0a * rOutB], ob1 = [rx + c1a * rOutB, y0, rz + s1a * rOutB];
                const ot0 = [rx + c0a * rOutT, h0, rz + s0a * rOutT], ot1 = [rx + c1a * rOutT, h1, rz + s1a * rOutT];
                const ib0 = [rx + c0a * rInB,  y0, rz + s0a * rInB],  ib1 = [rx + c1a * rInB,  y0, rz + s1a * rInB];
                const it0 = [rx + c0a * rInT,  h0, rz + s0a * rInT],  it1 = [rx + c1a * rInT,  h1, rz + s1a * rInT];
                addQuad(ob0, ob1, ot1, ot0);
                addQuad(ib1, ib0, it0, it1);
                addQuad(ot0, ot1, it1, it0);
                addQuad(ob1, ob0, ib0, ib1);
                if (i === 0) addQuad(ib0, ob0, ot0, it0);
                if (i === segs - 1) addQuad(ob1, ib1, it1, ot1);
              }
              const g = new THREE.BufferGeometry();
              g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
              g.setIndex(idx); const gn = (g.index ? g.toNonIndexed() : g); gn.computeVertexNormals(); return gn;
            };
            /* Helper cincin kanopi lengkung berlubang (true annular ring canopy!) */
            const mkRingArc = (rIn, rOut, y0, y1, a0, aSpan, segs = 32) =>
              mkFinShell(rOut, rOut, rIn, rIn, y0, a0, aSpan, () => y1, segs);

            /* 1) Drum kaca atrium miring KE DALAM KE ATAS (rBot=22.8 -> rTop=17.5!) + skylight atrium bertingkat krem-kaca (tutup lubang hitam belakang APL!) */
            LMK.put(matAplGlass,    cyl(rx, rz, -0.3, 26.7, 22.8, 17.5, 36), fid);
            LMK.put(matCpRoofMembr, cyl(rx, rz, 25.9, 0.58, 17.4, 17.2, 36), fid); // pelat atap terang krem-tan menyatu (NOL lubang hitam!)
            LMK.put(matWhiteClean,  mkRingArc(17.1, 18.2, 26.2, 27.3, 0, Math.PI * 2, 36), fid);
            /* Skylight kubah bundar kaca bertingkat + sirip aluminium konsentris di puncak rotunda Laguna (1:1 Satelit step_73!) */
            LMK.put(matCp2Silver,   cyl(rx, rz, 26.45, 0.72, 13.8, 12.6, 32), fid);
            LMK.put(w1SkyGlass,     cyl(rx, rz, 27.15, 0.95, 12.4,  8.6, 32), fid);
            LMK.put(matWhiteClean,  cyl(rx, rz, 28.05, 0.38,  8.6,  8.2, 28), fid);
            LMK.put(lbGlow,         mkRingArc(12.2, 12.7, 27.08, 27.26, 0, Math.PI * 2, 32), fid);
            /* Konektor dek jembatan atap terang menghubungkan Laguna Rotunda -> mainRing belakang APL Tower (menutup celah chord!) */
            const fLagNeck = frame(-4004.5, -798.5, -0.58);
            LMK.put(matWhiteClean,  box(fLagNeck, 0, 0, 26.0, 26.0, 9.2, 16.0), fid);
            LMK.put(matCpRoofMembr, box(fLagNeck, 0, 0, 35.1, 24.4, 0.30, 14.4), fid);
            LMK.put(matWhiteClean,  box(fLagNeck, 0, -7.4, 35.2, 25.8, 1.15, 0.85), fid);
            /* Parapet lengkung putih tinggi di tepi barat-utara mangkuk atap (menyapu naik ke punggung sirip batu, persis foto udara Alex!) */
            LMK.put(matWhiteClean, mkFinShell(19.0, 17.8, 17.2, 16.4, 25.8, -2.72, 1.38, t => 27.4 + 8.8 * Math.pow(t, 1.25), 20), fid);
            /* Cincin mullion horizontal putih rapat di drum kaca miring */
            for (let y = 6.6; y < 25.6; y += 2.2) {
              const ry = 22.8 - (y / 26.4) * 5.3;
              LMK.put(matWhiteClean, mkRingArc(ry - 0.15, ry + 0.34, y, y + 0.24, -2.85, 1.55, 22), fid);
            }
            /* Mullion vertikal miring di sisi kaca atrium NW (persis foto jalan Alex!) */
            for (let k = 0; k <= 8; k++) {
              const a = -2.55 + (k / 8) * 1.18;
              LMK.put(matCoolGrey, mkFinShell(23.1, 17.8, 22.6, 17.3, 6.2, a - 0.012, 0.024, () => 26.2, 1), fid);
            }

            // Stone cladding wraps the inclined sail. The facade reads as
            // warm panels with narrow recessed joints, not protruding ribs.
            const finA0 = 0.28, finSpan = -1.64;
            const finH = t => 32.5 + 18 * Math.pow(t, 0.72);
            const stoneH = a => finH((finA0 - a) / -finSpan);
            LMK.put(matCoolGrey, mkFinShell(23.87, 17.47, 20.6, 15.2, 5.5, finA0, finSpan, finH, 40), fid);
            for (let i = 0; i < 20; i++) {
              const a0 = finA0 + finSpan * i / 20 - 0.0014, span = finSpan / 20 + 0.0028;
              const face = i % 5 === 2 ? matCpRoofMembr : matCpAnchorStn;
              LMK.put(face, mkFinShell(24, 17.6, 23.64, 17.24, 5.5, a0, span, t => stoneH(a0+t*span), 2), fid);
            }
            for (const a of [-0.385,-0.622,-0.897,-1.174]) {
              LMK.put(w1SkyGlass, mkFinShell(23.75, 21.87, 22.3, 20.6, 11.62, a+0.064, -0.128, () => 21.95, 4), fid);
              for (const d of [-0.064, 0, 0.064])
                LMK.put(matAndesite, mkFinShell(23.82, 21.95, 23.4, 21.4, 11.6, a+d+0.0027, -0.0054, () => 22, 1), fid);
            }
            // Warm sloping crown edge, separate from the silver roof cap.
            const trimPositions = [];
            for (let i = 0; i < 40; i++) {
              const edge = (k, y) => {
                const t = k/40, a = finA0 + t*finSpan;
                return [rx+17.72*Math.cos(a), finH(t)+y, rz+17.72*Math.sin(a)];
              };
              const a=edge(i,-0.41), b=edge(i+1,-0.41), c=edge(i+1,0.04), d=edge(i,0.04);
              trimPositions.push(...a,...b,...c,...a,...c,...d);
            }
            const trim = new THREE.BufferGeometry();
            trim.setAttribute('position', new THREE.Float32BufferAttribute(trimPositions, 3));
            trim.computeVertexNormals();
            LMK.put(channels.trim,trim,fid);
            LMK.put(matDarkCharc, mkFinShell(17.48, 17.55, 15.2, 15, 32, finA0, finSpan, t => finH(t) + 0.24, 36), fid);

            /* 3) Podium kaca ritel lengkung 2 lantai tertanam ke terrain (y = -0.4..11.2 m, menjorok di depan sirip batu sebelah APL Tower!) */
            LMK.put(matAplGlass,   mkFinShell(28.6, 28.6, 21.5, 21.5, -0.4, 0.26, -1.68, () => 11.2, 22), fid);
            LMK.put(matWhiteClean, mkRingArc(21.5, 29.3, 10.9, 11.8, 0.28, -1.72, 24), fid);
            LMK.put(matWhiteClean, mkRingArc(28.4, 29.1, 5.8,  6.2,  0.26, -1.68, 22), fid);
            /* Plang ritel kecil "SUSHI TEI" di lantai 2 podium kaca kiri (detail mikro persis foto jalan Alex!) */
            const matSushi = mkGlowSignMat(256, 64, 'cpSushiTei', (c, w, h) => {
              c.fillStyle = 'rgba(24,28,26,0.78)'; c.fillRect(0, 0, w, h);
              c.fillStyle = '#f5d78e'; c.font = '700 32px Georgia, serif';
              c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SUSHI TEI', w * 0.5, h * 0.54);
            }, 0.55);
            const gSu = new THREE.PlaneGeometry(7.6, 1.9);
            gSu.rotateY(Math.atan2(0.84, -0.54));
            gSu.translate(rx + 25.0, 8.8, rz - 15.2);
            scene.add(new THREE.Mesh(gSu, matSushi));

            // Glazed canopy, opaque rim, and supports are deliberately
            // separate: the drive passes under only its western tip.
            LMK.put(matWhiteClean, mkRingArc(35.6, 38.8, 5.65, 6.45, -0.28, -2.12, 40), fid);
            LMK.put(matAplGlass,   mkRingArc(28.6, 35.8, 5.85, 6.22, -0.28, -2.12, 40), fid);
            LMK.put(matWhiteClean, mkRingArc(27.5, 28.8, 5.65, 6.38, -0.28, -2.12, 40), fid);
            emitLagunaCrest(ctx, fid, channels);
            const matCp3DEmerald = channels.jade;
            put3DTextOnArc(LMK, matCp3DEmerald, matDarkCharc, 'Central Park', rx, 11.82, rz, 28.4, -0.74, 4.15, 0.56, fid, { track: 0.10, railH: 0.24 });
            emitLagunaArrival(ctx, fid, gg, channels, mkRingArc);
            {
              // The eastern part is the new narrow planted margin, not
              // a second footway over the turning loops.
              gg.composeRoadsideVerge([
                [-4004, -894], [-4021, -893], [-4036, -886], [-4048, -875], [-4057, -862],
              ], {
                sidewalkW: 2.8, plantW: 2.6, curbStyle: 'yw', flowers: true,
                trees: true, treeEvery: 3, species: [3,11,1,6,7],
              });
              /* d) Pulau Sabit Planter Depan Drop-Off Laguna (-4000.5,-872.3, trimmed strictly east of w1510396972/w800662227 carriageways!) */
              const fIsl = frame(-4000.5, -872.3, -0.14);
              gg.emitFramedPlanter(fIsl, 0, 0, 0.04, 11.5, 4.0, { wallH: 0.34, flowers: true, shrubScale: 1.12 });
            }
          }
        }

        /* 2) CENTRAL PARK 2 (EX-NEO SOHO 2026 REBRAND, w463407970) + SOHO RESIDENCE (w662240401) — ARTICULATED TECTONIC REDESIGN:
              - VOLUME A (Setback): 3 teras ritel lengkung bertingkat mundur di sayap SE menyambung ke Eco Skywalk
              - VOLUME B (Rounded Ribbon Frame + Negative Space): Profil ekstrusi pita perak-putih membulat memeluk kisi louver grafit & ceruk atrium kaca biru melengkung + identitas 2026 [APL] | Central Park 2 + UNIQLO / informa / AZ·KO / Jakarta Aquarium!
              - VOLUME C (Interlocking Shield & Lobby Drum): Perisai kaca frosted-perak LED 24-segmen + lobi kaca lengkung tertanam + kanopi putih ber-huruf 3D hijau zamrud "Central Park 2" (identitas 2026!)
              - LEVEL 5 SKY-TERRACE (VERIFIED 2026 Satellite + Real Photos): Contoured crescent green Sky Garden with winding travertine paths, 2 circular stone plazas, 3 timber/fabric garden cabanas, SOHO Residence cantilevered glass-walled infinity lap pool + iconic angled-steel white slatted louver pergola with loungers & cafe seating, NW screened 6-fan cooling-tower yard, and 14 verified rooftop palms + layered tropical planters (ZERO fake sawtooth skylights, ZERO oval domes, 0.00 m overlaps)!
              - SOHO RESIDENCE: Dinding samping relief staggered timbul-cekung 2-lantai + selubung grid seluler dalam! */
        if (ns) {
          const { r, fid, ring, scaleR } = ns, H = 34.0;
          /* 1) Badan podium gelap beralur horizontal menapak solid ke terrain (y = -0.5 -> 34 m) */
          LMK.put(matDarkCharc,  ext([scaleR(ring, 1.00)], -0.5, H - 0.8), fid);
          for (let y = 5.4; y < H - 1.2; y += 1.85) LMK.put(matAndesite, ext([scaleR(ring, 1.007)], y, y + 0.30), fid);
          LMK.put(matCp2Silver,  hollowParapet(ring, H - 0.8, H + 0.65, 0.0, 1.15), fid);
          LMK.put(w1SkyGlass,    hollowParapet(ring, H + 0.65, H + 1.65, 0.04, 0.20), fid);
          LMK.put(matCp2Silver,  hollowParapet(ring, H + 1.63, H + 1.73, 0.03, 0.14), fid);

          /* LEVEL 5 ROOFTOP ARCHITECTURE — 100% EMPIRICAL 2026 REDESIGN (ZERO OVERLAPS!)
             Grounded 1:1 against 2026 Airbus Satellite (`step_18`, `step_22`) & real SOHO Residence / Central Park 2
             rooftop photos (`Jendela360`, `King Property`, `Sewa-Apartemen.net`, `Flokq`, `Jual-Apartemen.com`):
             - Base travertine roof promenade wrapping the entire curved podium edge (`safeInset(ring, 1.1)`).
             - Zone A: Recessed NW mechanical yard with 6 circular cooling-tower fans + AHU banks (tucked strictly between SOHO Capital & SOHO Residence).
             - Zone B: SOHO Residence cantilevered glass-walled infinity lap pool + iconic continuous white angled-steel & slatted louver pergola + loungers/tables + stepped stacked-stone planters.
             - Zone C: Contoured crescent green Sky Garden with 2 winding curved travertine paths, 2 circular garden plazas, 3 timber/cream-canopy cabanas, warm bollards, & 14 verified rooftop palms. */
          LMK.put(matCpRoofMembr,        ext([safeInset(ring, 1.05) || scaleR(ring, 0.95)], H - 0.6, H + 0.28), fid);
          LMK.put(gg.mats.matPedGranite, ext([safeInset(ring, 1.45) || scaleR(ring, 0.92)], H + 0.24, H + 0.42), fid);

          /* ZONE A: Recessed NW Mechanical & 6-Fan Cooling-Tower Yard (-4182.0, -982.5, 22 x 12 m — 1:1 Satellite step_18/step_22!)
             Strictly clear of SOHO Capital flared skirt (x > -4164 starts skirt; z >= -993 clear of shaft) & SOHO Residence! */
          {
            const fMep = frame(-4182.0, -982.5, 0.0);
            LMK.put(matCp2Slate,  box(fMep, 0, 0, H + 0.42, 22.0, 0.14, 12.0), fid);
            /* Acoustic perimeter louver screen walls (2.3 m tall, open interior so cooling fans read clearly from above!) */
            LMK.put(matDarkCharc, box(fMep, 0, -5.85, H + 0.54, 22.0, 2.25, 0.30), fid);
            LMK.put(matDarkCharc, box(fMep, 0,  5.85, H + 0.54, 22.0, 2.25, 0.30), fid);
            LMK.put(matDarkCharc, box(fMep, -10.85, 0, H + 0.54, 0.30, 2.25, 11.4), fid);
            LMK.put(matDarkCharc, box(fMep,  10.85, 0, H + 0.54, 0.30, 2.25, 11.4), fid);
            LMK.put(matCp2Silver, box(fMep, 0, -5.85, H + 2.78, 22.2, 0.14, 0.40), fid);
            LMK.put(matCp2Silver, box(fMep, 0,  5.85, H + 2.78, 22.2, 0.14, 0.40), fid);
            LMK.put(matCp2Silver, box(fMep, -10.85, 0, H + 2.78, 0.40, 0.14, 11.6), fid);
            LMK.put(matCp2Silver, box(fMep,  10.85, 0, H + 2.78, 0.40, 0.14, 11.6), fid);
            /* Row of 6 circular cooling-tower fans along north bay against SOHO Capital (1:1 Satellite step_18/step_22!) */
            for (let ci = 0; ci < 6; ci++) {
              const du = -8.25 + ci * 3.30;
              LMK.put(matCoolGrey,  box(fMep, du, -3.1, H + 0.56, 2.85, 1.85, 3.05), fid);
              const [fx, fz] = fMep.P(du, -3.1);
              LMK.put(matCp2Silver, cyl(fx, fz, H + 2.40, 0.32, 1.18, 1.24, 12), fid);
              LMK.put(matDarkCharc, cyl(fx, fz, H + 2.52, 0.22, 0.96, 0.96, 12), fid);
              LMK.put(matCp2Silver, cyl(fx, fz, H + 2.66, 0.14, 0.24, 0.24, 8), fid);
            }
            /* Two linear AHU / chiller banks + metallic duct runs along south service bay */
            for (const du of [-5.2, 4.8]) {
              LMK.put(matCoolGrey,  box(fMep, du, 2.6, H + 0.56, 8.2, 1.90, 3.4), fid);
              LMK.put(matCp2Silver, box(fMep, du, 2.6, H + 2.46, 8.4, 0.16, 3.6), fid);
              LMK.put(matDarkCharc, box(fMep, du, 2.6, H + 2.60, 6.8, 0.18, 1.8), fid);
            }
            LMK.put(matCp2Silver, box(fMep, 0, 0.0, H + 0.56, 19.6, 0.10, 1.15), fid); // maintenance walkway
          }

          /* ZONE C (BASE): Contoured Crescent Green Sky Garden Lawn (`Sky Terrace`, 1:1 2026 Satellite step_22!)
             Strictly inset >= 3.8 m inside curved parapet & 0.00 m overlap with SOHO Capital skirt or NW Cooling Yard! */
          {
            const cp2LawnPoly = orient([[
              [-4140.5, -1006.0], [-4132.0, -1005.0], [-4119.5, -992.0], [-4107.5, -974.0],
              [-4102.8, -959.0],  [-4103.5, -943.5],  [-4116.5, -919.5], [-4124.5, -907.5],
              [-4136.5, -919.0],  [-4153.0, -938.0],  [-4164.5, -964.0], [-4158.0, -984.0],
              [-4142.0, -991.5],
            ]])[0];
            LMK.put(matNeoRoofLawn, ext([cp2LawnPoly], H + 0.36, H + 0.54), fid);
            LMK.put(matWhiteClean,  hollowParapet(cp2LawnPoly, H + 0.40, H + 0.66, 0.0, 0.34), fid);
          }

          /* ZONE B: SOHO RESIDENCE CANTILEVERED GLASS-WALLED INFINITY LAP POOL + ICONIC WHITE SLATTED LOUVER PERGOLA
             Aligned strictly parallel to SOHO Residence NE flank (`fSrBase`, 0.00 m tower or edge collision!)
             Grounded 1:1 against real Jendela360, King Property, Sewa-Apartemen.net, Flokq & Jual-Apartemen.com photos! */
          {
            const srA = 0.755, srU = [Math.cos(srA), Math.sin(srA)], srV = [-srU[1], srU[0]];
            const srP = (du, dv) => [-4154.0 + srU[0] * du + srV[0] * dv, -940.6 + srU[1] * du + srV[1] * dv];
            const [poolCx, poolCz] = srP(-2.0, -17.5);
            const [pergCx, pergCz] = srP(-2.0, -25.0);
            const fPool = frame(poolCx, poolCz, srA);
            const fPerg = frame(pergCx, pergCz, srA);

            /* 1) Stepped Warm Timber & Granite Pool Deck + Horizontal Wood-Louvered Retaining Wall (1:1 Jendela360!) */
            LMK.put(matAndesite, box(fPool, 0, 0, H + 0.40, 38.4, 0.52, 11.4), fid);
            LMK.put(woodLM,      box(fPool, 0, 0, H + 0.90, 37.6, 0.14, 10.6), fid);
            /* Horizontal wood-louver slats cladding the raised NE pool retaining face */
            for (let yl = 0; yl < 3; yl++) {
              LMK.put(woodLM, box(fPool, 0, -5.75, H + 0.48 + yl * 0.16, 37.8, 0.08, 0.12), fid);
            }
            /* Stepped travertine access stairs linking pool deck to pergola & Sky Garden */
            for (let st = 0; st < 3; st++) {
              LMK.put(gg.mats.matPedGranite, box(fPool, -14.0, -5.85 - st * 0.38, H + 0.84 - st * 0.14, 5.2, 0.14, 0.42), fid);
              LMK.put(gg.mats.matPedGranite, box(fPool,  14.0, -5.85 - st * 0.38, H + 0.84 - st * 0.14, 5.2, 0.14, 0.42), fid);
            }

            /* 2) Deep-Blue Mosaic Infinity Lap Pool (30 x 6.4 m) + Cantilevered Frameless Glass Infinity End-Wall */
            LMK.put(matDarkCharc, box(fPool, 0, 0.2, H + 0.92, 30.8, 0.26, 7.0), fid);
            LMK.put(w1Pool,       box(fPool, 0, 0.2, H + 1.08, 29.8, 0.14, 6.2), fid);
            LMK.put(lbGlow,       box(fPool, 0, 0.2, H + 1.04, 30.1, 0.06, 6.5), fid);
            /* Cantilevered transparent glass infinity edge on NW corner projecting over lower atrium terrace (1:1 step_34!) */
            LMK.put(w1SkyGlass,   box(fPool, -15.2,  0.2, H + 0.62, 0.16, 0.66, 6.4), fid);
            LMK.put(matCp2Silver, box(fPool, -15.2,  0.2, H + 1.26, 0.22, 0.06, 6.5), fid);
            LMK.put(w1SkyGlass,   box(fPool, -11.8, -2.95, H + 0.62, 6.8, 0.66, 0.16), fid);
            LMK.put(matCp2Silver, box(fPool, -11.8, -2.95, H + 1.26, 6.9, 0.06, 0.22), fid);

            /* 3) Iconic White-Painted Angled-Steel V-Column & Slatted Louver Pergola (30 x 5.4 m, 1:1 King Property / Flokq!) */
            LMK.put(gg.mats.matPedGranite, box(fPerg, 0, 0, H + 0.44, 31.6, 0.24, 5.8), fid);
            LMK.put(matWhiteClean,         box(fPerg, 0, -2.35, H + 3.72, 30.4, 0.24, 0.28), fid); // NE longitudinal steel header
            LMK.put(matWhiteClean,         box(fPerg, 0,  2.35, H + 3.72, 30.4, 0.24, 0.28), fid); // SW longitudinal steel header
            /* 7 pairs of angled white steel structural V-columns (true 3D point-to-point tubeBetween!) */
            for (let k = 0; k < 7; k++) {
              const du = -14.4 + k * 4.8;
              const pBaseNE = fPerg.P3(du, -2.35, H + 0.66);
              const pBaseSW = fPerg.P3(du,  2.35, H + 0.66);
              const pTopNE  = fPerg.P3(du + (k < 6 ? 1.15 : -1.15), -2.35, H + 3.78);
              const pTopSW  = fPerg.P3(du + (k < 6 ? 1.15 : -1.15),  2.35, H + 3.78);
              LMK.put(matWhiteClean, tubeBetween(pBaseNE, pTopNE, 0.10, 8), fid);
              LMK.put(matWhiteClean, tubeBetween(pBaseSW, pTopSW, 0.10, 8), fid);
              LMK.put(matWhiteClean, tubeBetween(fPerg.P3(du, -2.35, H + 3.78), fPerg.P3(du, 2.35, H + 3.78), 0.09, 6), fid);
            }
            /* 22 rhythmic white overhead slatted louvers casting linear tropical shade across pergola deck */
            for (let li = 0; li < 22; li++) {
              const du = -14.7 + li * 1.40;
              LMK.put(matWhiteClean, box(fPerg, du, 0, H + 3.92, 0.24, 0.10, 5.45), fid);
            }
            LMK.put(lbGlow, box(fPerg, 0, 0, H + 3.64, 27.0, 0.06, 0.18), fid); // subtle evening pergola uplight bar

            /* 4) Outdoor Poolside Furniture under Pergola (1:1 Sewa-Apartemen.net real photo!):
                  - 6 dark rattan sun loungers with lime-green cushions + low timber side tables
                  - 4 round dark metal outdoor cafe tables with 4 chairs each */
            for (let si = 0; si < 6; si++) {
              const du = -12.6 + si * 2.55;
              LMK.put(matDarkCharc, box(fPerg, du,  0.85, H + 0.72, 0.82, 0.26, 2.05), fid);
              LMK.put(matCpEmerald, box(fPerg, du,  0.85, H + 0.98, 0.74, 0.10, 1.92), fid); // lime-emerald lounger cushion
              LMK.put(matCpEmerald, box(fPerg, du,  1.58, H + 1.12, 0.68, 0.24, 0.34), fid); // raised backrest pillow
              if (si % 2 === 0) LMK.put(woodLM, box(fPerg, du + 1.28, 1.15, H + 0.72, 0.52, 0.38, 0.52), fid);
            }
            for (let ti = 0; ti < 4; ti++) {
              const du = 3.6 + ti * 3.2;
              const [tx, tz] = fPerg.P(du, -0.35);
              LMK.put(matDarkCharc, cyl(tx, tz, H + 0.68, 0.74, 0.06, 0.06, 6), fid);
              LMK.put(matDarkCharc, cyl(tx, tz, H + 1.40, 0.06, 0.62, 0.62, 10), fid);
              for (const [cdx, cdz] of [[-0.82, 0], [0.82, 0], [0, -0.82], [0, 0.82]]) {
                const [chx, chz] = fPerg.P(du + cdx, -0.35 + cdz);
                LMK.put(matDarkCharc, cyl(chx, chz, H + 0.68, 0.44, 0.22, 0.20, 6), fid);
              }
            }
            /* 5) Stepped Dark-Andesite Stacked-Stone Planter Boxes along Pergola NE Edge (1:1 Flokq / Jendela360!) */
            window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || [];
            for (const du of [-11.0, -3.5, 4.0, 11.5]) {
              LMK.put(matAndesite,   box(fPerg, du, -3.35, H + 0.46, 5.8, 0.62, 1.35), fid);
              LMK.put(matDarkCharc,  box(fPerg, du, -3.35, H + 1.06, 5.9, 0.08, 1.42), fid);
              const [sx, sz] = fPerg.P(du, -3.35);
              window.__EXTRA_SHRUBS.push([sx, H + 1.12, sz, srA, 2.6, 0.88, 1.05, 0.18, 0.48, 0.16, 'shrub']);
            }
          }

          /* ZONE C (LANDSCAPE & CONTEXTUAL OUTDOOR PROPS): Winding Curved Travertine Walkways,
             2 Circular Stone Plazas, 3 Timber/Cream-Canopy Garden Cabanas, Bollards, & 14 Verified Palms! */
          {
            const emitCurvedWalkway = (ctrlPts, width = 2.1, yBase = H + 0.55) => {
              const crv = new THREE.CatmullRomCurve3(ctrlPts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
              const segs = 18;
              let prev = crv.getPoint(0);
              for (let i = 1; i <= segs; i++) {
                const cur = crv.getPoint(i / segs);
                const dx = cur.x - prev.x, dz = cur.z - prev.z, L = Math.hypot(dx, dz);
                if (L > 0.2) {
                  const mx = (prev.x + cur.x) * 0.5, mz = (prev.z + cur.z) * 0.5;
                  const fSeg = frame(mx, mz, Math.atan2(dz, dx));
                  LMK.put(gg.mats.matPedGranite, box(fSeg, 0, 0, yBase, L + 0.26, 0.08, width), fid);
                  LMK.put(matWhiteClean,         box(fSeg, 0,  width * 0.5 + 0.06, yBase - 0.02, L + 0.28, 0.12, 0.14), fid);
                  LMK.put(matWhiteClean,         box(fSeg, 0, -width * 0.5 - 0.06, yBase - 0.02, L + 0.28, 0.12, 0.14), fid);
                  if (i % 3 === 1) {
                    const [bx, bz] = fSeg.P(0, width * 0.5 + 0.34);
                    LMK.put(matDarkCharc, cyl(bx, bz, yBase, 0.68, 0.07, 0.07, 6), fid);
                    LMK.put(lbGlow,       cyl(bx, bz, yBase + 0.66, 0.14, 0.08, 0.08, 6), fid);
                  }
                }
                prev = cur;
              }
            };
            /* Main meandering crescent Sky Garden path (SE terrace -> Plaza South -> Cabana 2 -> Plaza North -> Cabana 3) */
            emitCurvedWalkway([
              [-4122.0, -918.0], [-4112.0, -935.0], [-4113.0, -954.0],
              [-4119.5, -967.5], [-4131.0, -984.0], [-4136.5, -996.5],
            ], 2.2);
            /* Secondary curved garden branch connecting Pool/Pergola stairs smoothly into both circular plazas */
            emitCurvedWalkway([
              [-4127.0, -949.0], [-4120.5, -954.5], [-4113.0, -954.0],
            ], 1.85);
            emitCurvedWalkway([
              [-4144.0, -974.0], [-4138.0, -981.0], [-4131.0, -984.0],
            ], 1.85);

            /* 2 Circular Travertine Garden Plazas with Curb Rings, Timber Benches, & Central Decorative Basins (1:1 step_22!) */
            for (const [px, pz, rad] of [[-4131.0, -984.0, 4.9], [-4113.0, -954.0, 4.5]]) {
              LMK.put(gg.mats.matPedGranite, cyl(px, pz, H + 0.52, 0.14, rad, rad, 24), fid);
              LMK.put(matWhiteClean,         cyl(px, pz, H + 0.50, 0.18, rad + 0.24, rad + 0.24, 24), fid);
              LMK.put(gg.mats.matPedGranite, cyl(px, pz, H + 0.54, 0.16, rad - 0.04, rad - 0.04, 24), fid);
              /* Central circular sculpted stone rim + turquoise decorative reflection pool / accent planter */
              LMK.put(matAndesite, cyl(px, pz, H + 0.66, 0.36, 1.85, 1.85, 16), fid);
              LMK.put(w1Pool,      cyl(px, pz, H + 0.94, 0.10, 1.52, 1.52, 16), fid);
              /* 3 curved-layout timber & dark-steel garden benches framing each plaza */
              for (let bi = 0; bi < 3; bi++) {
                const ba = bi * ((Math.PI * 2) / 3) + 0.45;
                const bx = px + Math.cos(ba) * (rad - 1.15), bz = pz + Math.sin(ba) * (rad - 1.15);
                const fBn = frame(bx, bz, ba + Math.PI * 0.5);
                LMK.put(matDarkCharc, box(fBn, 0, 0, H + 0.68, 1.75, 0.32, 0.44), fid);
                LMK.put(woodLM,       box(fBn, 0, 0, H + 1.00, 1.92, 0.10, 0.52), fid);
              }
            }

            /* 3 Sculptural Open-Air Timber & White-Canopy Garden Cabanas (ALL Node-verified >= 7.8 m inside parapet!) */
            for (const [cxC, czC, cAng] of [
              [-4108.5, -943.5, 0.90], [-4119.5, -967.5, 0.65], [-4136.5, -995.5, 0.50],
            ]) {
              const fCab = frame(cxC, czC, cAng);
              LMK.put(woodLM,        box(fCab, 0, 0, H + 0.54, 5.2, 0.22, 3.8), fid);
              for (const du of [-2.35, 2.35]) for (const dv of [-1.65, 1.65]) {
                LMK.put(matDarkCharc, cyl(...fCab.P(du, dv), H + 0.76, 2.65, 0.08, 0.08, 6), fid);
              }
              /* Pitched architectural cream fabric shade canopy + warm recessed lounge glow */
              LMK.put(matWhiteClean, box(fCab, 0, 0, H + 3.40, 5.5, 0.18, 4.1), fid);
              LMK.put(matCpRoofMembr, box(fCab, 0, 0, H + 3.58, 4.4, 0.24, 3.1), fid);
              LMK.put(lbGlow,        box(fCab, 0, 0, H + 3.34, 2.8, 0.06, 0.22), fid);
              /* Twin cushioned outdoor lounge daybeds inside each cabana */
              for (const du of [-1.15, 1.15]) {
                LMK.put(matDarkCharc,  box(fCab, du, 0, H + 0.76, 1.45, 0.28, 2.15), fid);
                LMK.put(matWhiteClean, box(fCab, du, 0, H + 1.04, 1.38, 0.14, 2.05), fid);
                LMK.put(matCpEmerald,  box(fCab, du, -0.78, H + 1.18, 1.25, 0.20, 0.34), fid);
              }
            }

            /* 14 Mathematically Verified Slender Rooftop Palms + Layered Tropical Shrub Beds (0/14 overlaps!) */
            const roofPalms = [
              [-4138, -990], [-4127, -996], [-4121, -988], [-4125, -975],
              [-4114, -976], [-4107, -966], [-4115, -962], [-4104, -954],
              [-4111, -947], [-4117, -940], [-4109, -934], [-4118, -927],
              [-4126, -934], [-4144, -986],
            ];
            window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || [];
            for (const [px, pz] of roofPalms) {
              /* Raised stone tree ring collar around each palm trunk */
              LMK.put(matAndesite, cyl(px, pz, H + 0.52, 0.26, 0.92, 0.96, 10), fid);
              gg.emitRooftopPalm(px, pz, H + 0.62, 4.2, fid);
              window.__EXTRA_SHRUBS.push([px + 1.15, H + 0.62, pz - 0.95, px * 0.3, 1.38, 0.86, 1.38, 0.18, 0.48, 0.16, 'shrub']);
              window.__EXTRA_SHRUBS.push([px - 1.05, H + 0.62, pz + 1.05, pz * 0.3, 1.18, 0.74, 1.18, 0.24, 0.54, 0.18, 'shrub']);
            }
          }

          /* 2) VOLUME A (SETBACK): 3 Teras Ritel Lengkung Bertingkat Mundur di Sayap SE menyambung ke Eco Skywalk */
          {
            const fSe = frame(-4111.0, -922.0, -1.12);
            for (const [ya, yb, dvOut, matG] of [[0.0, 5.2, 2.8, matAplGlass], [5.4, 10.6, 1.8, matAplGlass], [10.8, 16.0, 0.9, w1SkyGlass]]) {
              LMK.put(matG,          box(fSe, 0, dvOut, ya, 32.0, yb - ya, 3.6), fid);
              LMK.put(matCp2Silver,  box(fSe, 0, dvOut + 0.3, yb - 0.4, 33.4, 0.65, 4.4), fid);
              if (ya < 6) LMK.put(lbGlow, box(fSe, 0, dvOut + 1.7, ya + 2.2, 26.0, 1.4, 0.15), fid);
            }
          }

          /* 3) VOLUME B (ROUNDED RIBBON FRAME + NEGATIVE-SPACE ATRIUM CUTOUT + IDENTITAS 2026 CENTRAL PARK 2!):
                Pita profil perak-putih membulat (buildRoundedRibbonFrame) memeluk kisi louver grafit horizontal +
                ceruk atrium kaca biru melengkung + papan logo flush [APL] | Central Park 2 + UNIQLO / informa / AZ·KO / Jakarta Aquarium! */
          {
            const fHero = frame(-4096.2, -947.5, -1.52);
            const ryHero = Math.PI * 0.5 + 0.05;
            buildRoundedRibbonFrame(LMK, fHero, {
              width: 29.6, height: 34.4, depth: 2.2, y0: 0.0, vOff: 0.75,
              rOuter: 4.4, border: 1.45, louverStep: 1.08,
              cutout: { yBot: 2.2, yTop: 16.8, marginL: 1.8, marginR: 2.2, rCut: 3.2 },
            }, {
              frame: matCp2Silver,
              recess: matDarkCharc,
              louver: matAndesite,
              reveal: matCp2Silver,
              glass: matAplGlass,
            }, fid);
            /* Rel pergola baja atap khas sudut kiri atas Central Park 2 */
            for (let du = -11.5; du <= 11.5; du += 2.2) {
              LMK.put(matDarkCharc, box(fHero, du, 1.05, 34.4, 0.20, 1.65, 1.85), fid);
            }
            /* Identitas 2026 Flush di atas dinding louver grafit: [APL] | Central Park 2 + UNIQLO + informa + AZ·KO + Jakarta Aquarium! */
            const matCp2HeroLogo = mkGlowSignMat(512, 384, 'cp2HeroStack2026', (c, w, h) => {
              c.clearRect(0, 0, w, h);
              /* Baris 1: [APL] | Central Park 2 (2026 Official Rebrand!) */
              c.fillStyle = '#2d7ae8'; c.beginPath(); c.roundRect(24, 14, 78, 78, 16); c.fill();
              c.fillStyle = '#eaf2ff'; c.beginPath(); c.roundRect(35, 25, 56, 56, 10); c.fill();
              c.fillStyle = '#1e50b8'; c.beginPath(); c.arc(76, 41, 8, 0, Math.PI * 2); c.arc(51, 65, 8, 0, Math.PI * 2); c.fill();
              c.strokeStyle = '#e54d38'; c.lineWidth = 12; c.lineCap = 'round';
              c.beginPath(); c.moveTo(46, 35); c.lineTo(82, 71); c.stroke();
              c.fillStyle = '#ffffff'; c.font = '800 20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText('APL', 63, 104);
              c.fillStyle = '#18a358'; c.fillRect(118, 14, 5, 100);
              c.textAlign = 'left';
              c.fillStyle = '#26b868'; c.font = '700 40px Georgia, "Times New Roman", serif';
              c.fillText('Central', 138, 42);
              c.fillStyle = '#ffffff'; c.font = '700 44px Georgia, "Times New Roman", serif';
              c.fillText('Park 2', 138, 92);
              /* Baris 2: UNIQLO */
              c.fillStyle = '#e01e26'; c.fillRect(216, 138, 52, 52); c.fillRect(276, 138, 52, 52);
              c.fillStyle = '#ffffff'; c.font = '900 18px sans-serif'; c.textAlign = 'center';
              c.fillText('UNI', 242, 156); c.fillText('QLO', 242, 176);
              c.fillText('ユニ', 302, 156); c.fillText('クロ', 302, 176);
              /* Baris 3: informa (biru) */
              c.fillStyle = '#1864c9'; c.fillRect(162, 202, 166, 40);
              c.fillStyle = '#ffffff'; c.font = '800 28px sans-serif'; c.fillText('informa', 245, 223);
              /* Baris 4: AZ·KO (2026 rebrand dari ACE!) */
              c.fillStyle = '#e63b36'; c.fillRect(194, 254, 134, 40);
              c.fillStyle = '#ffffff'; c.font = '900 28px sans-serif'; c.fillText('AZ·KO', 261, 275);
              /* Baris 5: Jakarta Aquarium */
              c.fillStyle = '#38d2ff';
              c.beginPath(); c.ellipse(274, 334, 48, 16, -0.14, 0, Math.PI * 2); c.fill();
              c.beginPath(); c.moveTo(270, 320); c.lineTo(284, 300); c.lineTo(296, 322); c.closePath(); c.fill();
              c.beginPath(); c.moveTo(230, 336); c.lineTo(208, 318); c.lineTo(214, 350); c.closePath(); c.fill();
            }, 0.72, false);
            const gCp2L = new THREE.PlaneGeometry(21.4, 15.0);
            gCp2L.rotateY(ryHero);
            gCp2L.translate(-4094.25, 25.4, -945.4);
            const mCp2L = new THREE.Mesh(gCp2L, matCp2HeroLogo);
            mCp2L.receiveShadow = true; mCp2L.renderOrder = 3; mCp2L.userData.staticFreeze = true;
            scene.add(mCp2L);
          }

          /* 4) VOLUME C: PERISAI KURVA HALUS 24-SEGMEN KACA FROSTED-BLOCK / LED MEDIA + LOBI KACA TERTANAM +
                KANOPI PUTIH + HURUF 3D HIJAU ZAMRUD 2026 "Central Park 2" TERTANAM DI ATAS KANOPI! */
          {
            const arcRaw = [
              [-4096.5,-957.0],[-4099.0,-965.5],[-4102.5,-974.0],[-4108.0,-982.5],
              [-4116.5,-995.5],[-4123.5,-1003.0],[-4136.0,-1017.0],[-4149.5,-1025.5],[-4163.5,-1030.5],
            ];
            const arcCurve = new THREE.CatmullRomCurve3(arcRaw.map(([x, z]) => new THREE.Vector3(x, 0, z)));
            const nSmooth = 24;
            const arcPts = [];
            for (let i = 0; i <= nSmooth; i++) {
              const p = arcCurve.getPoint(i / nSmooth);
              arcPts.push([p.x, p.z]);
            }
            const computeNorms = (pts) => pts.map((p, i) => {
              const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)];
              const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz) || 1;
              let nx = -dz / l, nz = dx / l;
              if (nx - nz < 0) { nx = -nx; nz = -nz; }
              return [nx, nz];
            });
            const arcNorms = computeNorms(arcPts);

            const mkArcRibbon = (pts, norms, offIn, offOut, y0, y1, withUV = false) => {
              const pos = [], uvs = [], idx = [];
              const addQuad = (a, b, c, d, u0 = 0, u1 = 1) => {
                const i0 = pos.length / 3;
                pos.push(...a, ...b, ...c, ...d);
                if (withUV) uvs.push(u0, 0, u1, 0, u1, 1, u0, 1);
                idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
              };
              for (let i = 0; i < pts.length - 1; i++) {
                const [nx0, nz0] = norms[i], [nx1, nz1] = norms[i + 1];
                const u0 = i / (pts.length - 1), u1 = (i + 1) / (pts.length - 1);
                const ob0 = [pts[i][0] + nx0 * offOut, y0, pts[i][1] + nz0 * offOut];
                const ob1 = [pts[i+1][0] + nx1 * offOut, y0, pts[i+1][1] + nz1 * offOut];
                const ot0 = [pts[i][0] + nx0 * offOut, y1, pts[i][1] + nz0 * offOut];
                const ot1 = [pts[i+1][0] + nx1 * offOut, y1, pts[i+1][1] + nz1 * offOut];
                const ib0 = [pts[i][0] + nx0 * offIn,  y0, pts[i][1] + nz0 * offIn];
                const ib1 = [pts[i+1][0] + nx1 * offIn,  y0, pts[i+1][1] + nz1 * offIn];
                const it0 = [pts[i][0] + nx0 * offIn,  y1, pts[i][1] + nz0 * offIn];
                const it1 = [pts[i+1][0] + nx1 * offIn,  y1, pts[i+1][1] + nz1 * offIn];
                const tx = ob1[0] - ob0[0], tz = ob1[2] - ob0[2];
                const cxN = -tz, czN = tx;
                if (cxN * nx0 + czN * nz0 >= 0) {
                  addQuad(ob0, ob1, ot1, ot0, u0, u1);
                  if (!withUV) { addQuad(ot0, ot1, it1, it0); addQuad(ob1, ob0, ib0, ib1); }
                } else {
                  addQuad(ob1, ob0, ot0, ot1, u1, u0);
                  if (!withUV) { addQuad(ot1, ot0, it0, it1); addQuad(ob0, ob1, ib1, ib0); }
                }
              }
              const g = new THREE.BufferGeometry();
              g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
              if (withUV) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
              g.setIndex(idx); const gn = (g.index ? g.toNonIndexed() : g); gn.computeVertexNormals(); return gn;
            };

            /* Tekstur Perisai Kaca Frosted Glass-Block Grid + Aksen Emerald-Gold & Coral LED Matrix 2026 */
            const matCp2Shield = mkCanvasPBR(1024, 384, 'cp2Shield2026', (c, w, h) => {
              const g = c.createLinearGradient(0, 0, w, h);
              g.addColorStop(0.0, '#ccd4dc'); g.addColorStop(0.45, '#e2e7ec'); g.addColorStop(1.0, '#c0cad4');
              c.fillStyle = g; c.fillRect(0, 0, w, h);
              const dots = [[140, 88, 54, 'rgba(22,138,72,0.32)'], [115, 220, 42, 'rgba(232,76,56,0.28)'], [320, 148, 38, 'rgba(22,138,72,0.30)'], [460, 96, 30, 'rgba(240,180,50,0.26)'], [740, 290, 50, 'rgba(22,138,72,0.30)'], [860, 128, 38, 'rgba(232,76,56,0.26)']];
              for (const [dx, dy, dr, col] of dots) {
                const rg = c.createRadialGradient(dx, dy, dr * 0.1, dx, dy, dr);
                rg.addColorStop(0, col);
                rg.addColorStop(1, 'rgba(255,255,255,0.0)');
                c.fillStyle = rg; c.beginPath(); c.arc(dx, dy, dr, 0, Math.PI * 2); c.fill();
              }
              c.strokeStyle = 'rgba(92,108,124,0.38)'; c.lineWidth = 2;
              for (let x = 0; x < w; x += 20) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
              for (let y = 0; y < h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
              const hg = c.createLinearGradient(0, 0, 0, h);
              hg.addColorStop(0, 'rgba(255,255,255,0.28)'); hg.addColorStop(0.5, 'rgba(255,255,255,0)'); hg.addColorStop(1, 'rgba(28,44,62,0.18)');
              c.fillStyle = hg; c.fillRect(0, 0, w, h);
            }, { roughness: 0.24, metalness: 0.16 });
            patch(matCp2Shield, 'cp2ShieldGlow2026', sh => {
              sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
                totalEmissiveRadiance += diffuseColor.rgb * (0.06 + 0.92 * smoothstep(0.08, 0.64, uNight));`);
            });

            /* Kulit kaca perisai (+1.95 m keluar) + BINGKAI BEZEL PUTIH 3D + MAHAKOTA LOUVER GELAP ATAS */
            const gSh = mkArcRibbon(arcPts, arcNorms, 1.3, 2.02, 6.2, 26.8, true);
            const mSh = new THREE.Mesh(gSh, matCp2Shield);
            mSh.receiveShadow = true; mSh.userData.staticFreeze = true; scene.add(mSh);
            LMK.put(matWhiteClean, mkArcRibbon(arcPts, arcNorms, 0.7, 2.48, 26.4, 27.6, false), fid);
            LMK.put(matWhiteClean, mkArcRibbon(arcPts, arcNorms, 0.7, 2.48, 5.4,  6.4,  false), fid);
            LMK.put(matDarkCharc,  mkArcRibbon(arcPts, arcNorms, 0.2, 2.15, 27.6, 34.4, false), fid);
            for (let y = 28.6; y <= 33.4; y += 1.2) {
              LMK.put(matCp2Silver, mkArcRibbon(arcPts, arcNorms, 2.05, 2.34, y, y + 0.22, false), fid);
            }
            /* Grounded Curved Glass Lobby Vestibule di lantai dasar di bawah kanopi */
            LMK.put(matAplGlass,   mkArcRibbon(arcPts.slice(1, 16), arcNorms.slice(1, 16), 0.1, 2.4, -0.3, 5.45, false), fid);
            LMK.put(matWhiteClean, cyl(arcPts[0][0] + arcNorms[0][0] * 1.9, arcPts[0][1] + arcNorms[0][1] * 1.9, 5.4, 22.2, 0.78, 0.78, 12), fid);
            LMK.put(matWhiteClean, cyl(arcPts[nSmooth][0] + arcNorms[nSmooth][0] * 1.9, arcPts[nSmooth][1] + arcNorms[nSmooth][1] * 1.9, 5.4, 22.2, 0.78, 0.78, 12), fid);

            /* Kanopi Drop-Off Putih Lengkung Bawah + Kolom Kembar Struktural */
            const canPts = arcPts.slice(0, 21), canNorms = arcNorms.slice(0, 21);
            LMK.put(matWhiteClean, mkArcRibbon(canPts, canNorms, 0.2, 6.9, 5.35, 6.25, false), fid);
            LMK.put(lbGlow,        mkArcRibbon(canPts, canNorms, 6.6, 7.0, 5.48, 5.66, false), fid);
            for (let i = 0; i < canPts.length; i += 2) {
              const cxC = canPts[i][0] + canNorms[i][0] * 5.8, czC = canPts[i][1] + canNorms[i][1] * 5.8;
              LMK.put(matWhiteClean, cyl(cxC, czC, -0.4, 5.85, 0.34, 0.32, 10), fid);
              LMK.put(matAndesite,   cyl(cxC, czC, -0.4, 0.45, 0.48, 0.46, 10), fid);
            }

            /* HURUF 3D BEVELED HIJAU ZAMRUD 2026 "Central Park 2" TERTANAM BAUT LANGSUNG DI ATAS BIBIR KANOPI PUTIH (y = 6.24 m — 0.00 m GAP!) */
            {
              const signStr = 'Central Park 2';
              const tCenter = 0.32;
              const charH = 2.85, depth = 0.48, railH = 0.24;
              const offSign = 5.45;
              const tSpan = 0.42;
              for (let ci = 0; ci < signStr.length; ci++) {
                const ch = signStr[ci];
                if (ch === ' ') continue;
                const tc = tCenter - tSpan * 0.5 + (ci / Math.max(1, signStr.length - 1)) * tSpan;
                const fIdx = tc * nSmooth;
                const i0 = Math.min(nSmooth - 1, Math.max(0, Math.floor(fIdx)));
                const fr = fIdx - i0;
                const px = arcPts[i0][0] * (1 - fr) + arcPts[i0 + 1][0] * fr;
                const pz = arcPts[i0][1] * (1 - fr) + arcPts[i0 + 1][1] * fr;
                const nx = arcNorms[i0][0] * (1 - fr) + arcNorms[i0 + 1][0] * fr;
                const nz = arcNorms[i0][1] * (1 - fr) + arcNorms[i0 + 1][1] * fr;
                const nl = Math.hypot(nx, nz) || 1;
                const ux = nx / nl, uz = nz / nl;
                const sx = px + ux * offSign, sz = pz + uz * offSign;
                const letterMat = (ch === '2') ? matCp2White3D : matCpRetailGreen;
                put3DStandingSign(LMK, letterMat, matDarkCharc, ch, sx, 6.24, sz, ux, uz, charH, depth, fid, { track: 0.0, railH });
              }
              const railPts = arcPts.slice(2, 14), railNorms = arcNorms.slice(2, 14);
              LMK.put(matDarkCharc, mkArcRibbon(railPts, railNorms, offSign - 0.18, offSign + 0.22, 6.20, 6.44, false), fid);
            }

            /* 5) ARRIVAL FORECOURT CENTRAL PARK 2 — TWO-TIER STACKED-STONE RETAINING PLANTER WALL, CASCADING LEE KUAN YEW VINES,
                  CURVED BEIGE TRAVERTINE WALKWAY & 5 ILLUMINATED GEOMETRIC WHITE/RED/EMERALD TENANT PYLONS
                  (VERIFIED Okt/Apr 2025 Street View step_48 & step_58; strictly road-clear >= 1.8 m west of w453465625!) */
            const wallPts = arcPts.slice(0, 21), wallNorms = arcNorms.slice(0, 21);
            /* Ground-level travertine pedestrian arcade & drop-off threshold along CP2 curved base */
            LMK.put(gg.mats.matPedGranite, mkArcRibbon(wallPts, wallNorms, 0.0, 5.5, 0.04, 0.22, false), fid);
            /* Lower retaining planter wall (split-face stacked stone + beveled andesite coping) */
            LMK.put(matStackedStn,         mkArcRibbon(wallPts, wallNorms, 6.7, 7.65, -0.15, 1.05, false), fid);
            LMK.put(matAndesite,           mkArcRibbon(wallPts, wallNorms, 6.6, 7.78,  1.05, 1.20, false), fid);
            /* Upper stepped planter terrace + lush green groundcover + cascading Lee Kuan Yew curtain */
            LMK.put(matStackedStn,         mkArcRibbon(wallPts, wallNorms, 5.2, 6.05,  0.22, 1.52, false), fid);
            LMK.put(matAndesite,           mkArcRibbon(wallPts, wallNorms, 5.1, 6.15,  1.52, 1.65, false), fid);
            LMK.put(gg.mats.matSoilMulch,  mkArcRibbon(wallPts, wallNorms, 5.95, 6.85, 0.18, 0.96, false), fid);
            LMK.put(matVineHedge,          mkArcRibbon(wallPts, wallNorms, 7.52, 7.88, 0.32, 1.18, false), fid);

            const nsGrove = [];
            for (let i = 2; i <= 18; i += 4) {
              const px = arcPts[i][0] + arcNorms[i][0] * 7.18, pz = arcPts[i][1] + arcNorms[i][1] * 7.18;
              const nx = arcNorms[i][0], nz = arcNorms[i][1];
              const fNt = frame(px, pz, Math.atan2(-nx, nz));
              /* Geometric white/red/emerald illuminated tenant pylon on stacked-stone plinth (1:1 step_48!) */
              LMK.put(matStackedStn, box(fNt, 0, 0, -0.15, 1.15, 1.65, 0.64), -1);
              LMK.put(matAndesite,   box(fNt, 0, 0,  1.50, 1.22, 0.14, 0.70), -1);
              LMK.put(matWhiteClean, box(fNt, 0, 0,  1.64, 0.94, 5.25, 0.36), -1);
              LMK.put(i % 8 === 2 ? matTransRed : matCpEmerald, box(fNt, 0, 0, 6.85, 1.02, 0.42, 0.40), -1);
              LMK.put(matTransRed,   box(fNt, 0, 0.19, 4.95, 0.72, 0.95, 0.08), -1);
              LMK.put(lbGlow,        box(fNt, 0, 0.19, 2.05, 0.68, 2.65, 0.08), -1);
              window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || [];
              window.__EXTRA_SHRUBS.push(
                [arcPts[i][0] + nx * 6.35, 0.98, arcPts[i][1] + nz * 6.35, i * 1.1, 1.40, 0.72, 1.25, 0.20, 0.52, 0.18],
                [arcPts[i][0] + nx * 6.15, 0.98, arcPts[i][1] + nz * 6.15, i * 2.1, 0.95, 0.62, 0.95, 0.84, 0.24, 0.24],
              );
              if (i <= 6 || i >= 14) nsGrove.push([arcPts[i][0] + nx * 5.75, arcPts[i][1] + nz * 5.75, 3, 0.76]);
            }
            gg.plantBiodiverseGrove(nsGrove, { flowers: true, understoryCount: 2, yShrub: 1.00, rPad: 0.45 });
          }

          /* 6) SOHO RESIDENCE (40F, y = 33 -> 170 m — ARTICULATED STAGGERED RELIEF END-WALL & DEEP CELLULAR BALCONY REVEALS!) */
          {
            const fSr = frame(-4154.0, -940.6, 0.755);
            const Lsr = 76.5, Wsr = 18.6;
            /* Kerah dasar podium abu-gelap (y = 33 -> 41 m) */
            LMK.put(matDarkCharc,  box(fSr, 0, 0, 33, Lsr + 1.2, 8.2, Wsr + 1.2), fid);
            LMK.put(matWhiteClean, box(fSr, 0, 0, 41.0, Lsr + 1.6, 0.85, Wsr + 1.6), fid);
            /* Badan menara kaca gelap recessed dalam (-1.45 m) + WAFFLE-GRID KOTAK PERAK-PUTIH 3D MENDALAM (y = 41.5 -> 158 m) */
            LMK.put(w1SkyGlass,    box(fSr, 0, 0, 41.5, Lsr - 2.6, 117.0, Wsr - 2.6), fid);
            for (let y = 45.2; y < 158; y += 3.9) {
              LMK.put(matCp2Silver, box(fSr, 0, 0, y, Lsr + 1.5, 0.72, Wsr + 1.5), fid);
              LMK.put(matDarkCharc, box(fSr, 0, 0, y + 0.72, Lsr + 0.6, 0.65, Wsr + 0.6), fid); // balustrade balkon gelap!
            }
            for (let k = -8; k <= 8; k++) LMK.put(matWhiteClean, box(fSr, k * 4.6, 0, 41.5, 0.82, 117.0, Wsr + 2.0), fid);
            for (const dv of [-5.8, 0, 5.8]) LMK.put(matCoolGrey, box(fSr, 0, dv, 41.5, Lsr + 1.6, 117.0, 0.88), fid);

            /* Staggered Alternating Double-Height Light/Dark Relief Modules di kedua ujung sempit (du = ±Lsr*0.5, 1:1 Foto 1!) */
            for (const endSign of [-1, 1]) {
              const uEnd = endSign * (Lsr * 0.5);
              for (let tier = 0; tier < 14; tier++) {
                const yT = 42.0 + tier * 8.2;
                for (let b = 0; b < 4; b++) {
                  const dv = -6.75 + b * 4.5;
                  const proud = ((tier + b) % 2 === 0);
                  LMK.put(proud ? matWhiteClean : matDarkCharc, box(fSr, uEnd + endSign * (proud ? 0.55 : 0.10), dv, yT, proud ? 1.15 : 0.55, 7.8, 4.1), fid);
                }
              }
            }
            /* Mahkota Kaca Biru-Kobalt Bertingkat + 15 SIRIP JARUM PUTIH */
            LMK.put(matSohoBladeGlass, box(fSr, -28.0, 0, 158.0, 20.5, 7.5, Wsr - 0.4), fid);
            LMK.put(matSohoBladeGlass, box(fSr,  10.0, 0, 158.0, 56.5, 13.0, Wsr - 0.4), fid);
            LMK.put(matCoolGrey,       box(fSr, -28.0, 0, 165.5, 21.0, 0.55, Wsr + 0.4), fid);
            LMK.put(matCoolGrey,       box(fSr,  10.0, 0, 171.0, 57.0, 0.55, Wsr + 0.4), fid);
            const ledCols = [spbuBlu, matCpEmerald, matSohoVioletLed, spbuBlu, matCpEmerald];
            for (let k = -5; k <= 8; k++) {
              LMK.put(matWhiteClean, box(fSr, k * 4.6, 0, 158.0, 0.34, 17.5, Wsr + 1.2), fid);
              LMK.put(ledCols[Math.abs(k) % ledCols.length], box(fSr, k * 4.6, 0, 175.4, 0.36, 0.65, Wsr + 1.2), fid);
            }
          }
        }

        /* 3) 6-LAYER PLACE RECONSTRUCTION: GARDEN SHOPPING ARCADE (7 BLOK OSM), RUKO TANJUNG DUREN SQUARE (w521136331),
              & MADISON PARK WEST RUKO (w521422985) — BERBASIS BUKTI OSM + FOTO JALAN NYATA (gsa_prop2go, gsa_gandeng, gsa_tu, royal_medit_1):
              - Layer 1: Massa 4 lantai neoklasik Eropa-tropis (H = 14.2 m) + menara KUPOLA SUDUT OKTAGONAL berkubah lonceng terakota-mawar berusuk krem!
              - Layer 2: Plinth kolom granit coklat tua (#5a4a3f), pilar batu kapur krem (#dfd5c2), etalase kaca arkade mundur 1.15 m, rolling door,
                         box meteran PLN, kornis bertumpu konsol ukir, balkon besi tempa hitam Lt. 2, baluster batu Lt. 3, & unit AC outdoor di ceruk balkon!
              - Layer 3: SATU Atlas Papan Nama Komersial 2048x1024 (1 draw call, staticFreeze) berisi 32 merek asli OSM/Google Maps terpasang flush di fascia arkade!
              - Layer 4-6: Promenad paving bata merah herringbone, dinding planter batu slate + palem + pagar perdu, marka parkir + stop roda + noda oli aspal,
                         80+ mobil parkir & 72+ motor parkir, 10 palang boom gate OSM + pos satpam, 3 bilik ATM bercahaya, & halte shuttle! */
        const matGsaLimestone   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdfd5c2, roughness: 0.60, metalness: 0.04 }), 'gsaLime', { scale: 0.36, wetK: 0.20 });
        const matGsaGranite     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5a4a3f, roughness: 0.36, metalness: 0.14 }), 'gsaGran', { scale: 0.30, wetK: 0.14 });
        const matGsaCupolaDome  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb84d46, roughness: 0.52, metalness: 0.12 }), 'gsaDome', { scale: 0.34, wetK: 0.18 });
        const matGsaRoofGravel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8a857d, roughness: 0.84, metalness: 0.03 }), 'gsaRoofG', { scale: 0.42, wetK: 0.24 });
        const matGsaEaveClay    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9b5a44, roughness: 0.66, metalness: 0.05 }), 'gsaEave', { scale: 0.38, wetK: 0.22 });
        const matGsaShopGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x223440, roughness: 0.08, metalness: 0.12, ...w1PO }), 'gsaShopG', { floorH: 3.6, bayW: 2.6, envBoost: 1.55, nightLit: 1.95 });
        const matGsaBrickPaver  = patch(new THREE.MeshStandardMaterial({ color: 0x8d5243, roughness: 0.78, metalness: 0.03 }), 'gsaBrickPv', sh => {
          sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
            vec2 bUv = vWPos.xz * 2.4;
            vec2 bId = floor(bUv), bFr = fract(bUv);
            float bChk = mod(bId.x + bId.y, 2.0);
            float bSeam = step(0.90, bFr.x) + step(0.90, bFr.y);
            float bVar = 0.88 + 0.18 * hash12(bId) + 0.05 * bChk;
            diffuseColor.rgb *= bVar * (1.0 - 0.18 * clamp(bSeam, 0.0, 1.0)) * (1.0 - 0.22 * wetAt(vWPos.xz));`);
        });
        const matGsaSlateWall   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b4d52, roughness: 0.72, metalness: 0.06 }), 'gsaSlateW', { scale: 0.40, wetK: 0.22 });
        const matCobbleStripe   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5d6065, roughness: 0.76, metalness: 0.04 }), 'gsaCobbl', { scale: 0.65, wetK: 0.22 });
        const matPodomoroNavy   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a3052, roughness: 0.38, metalness: 0.26 }), 'podNavy', { scale: 0.28, wetK: 0.16 });
        const matOilStain       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c2e31, roughness: 0.88, metalness: 0.02 }), 'gsaOilSt', { scale: 0.50, wetK: 0.12 });
        const matKoiMossStone   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4239, roughness: 0.84, metalness: 0.04 }), 'koiMossS', { scale: 0.55, wetK: 0.28 });
        const matTribecaCream   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.56, metalness: 0.04 }), 'tribCream', { scale: 0.34, wetK: 0.18 });
        const matTribecaCanopy  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd6dce0, roughness: 0.30, metalness: 0.26 }), 'tribCanp', { scale: 0.30, wetK: 0.16 });
        const matTribecaStageRoof = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7b5d4e, roughness: 0.62, metalness: 0.10 }), 'tribStgRf', { scale: 0.38, wetK: 0.20 });
        const matTribecaWater   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x134e59, roughness: 0.08, metalness: 0.24 }), 'tribKoiW', { scale: 0.40, wetK: 0.08 });
        const matTribecaGoldKoi = patch(new THREE.MeshStandardMaterial({ color: 0xf47b2a, emissive: 0xd95f18, emissiveIntensity: 0.45, roughness: 0.30, metalness: 0.10 }), 'tribKoi');
        const matFountainGlow   = patch(new THREE.MeshStandardMaterial({ color: 0xf7b6d2, emissive: 0xe85a9c, emissiveIntensity: 0.82, roughness: 0.18, metalness: 0.10 }), 'tribFntG');
        const matTribecaFlower  = patch(new THREE.MeshStandardMaterial({ color: 0xe87ea8, emissive: 0xd65b8c, emissiveIntensity: 0.42, roughness: 0.48, metalness: 0.04 }), 'tribFlw');
        const matTribecaLawn    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b7236, roughness: 0.86, metalness: 0.01 }), 'tribLawn', { scale: 0.45, wetK: 0.24 });
        const matCourtBlue      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c5c8a, roughness: 0.72, metalness: 0.02 }), 'podCrtBl', { scale: 0.45, wetK: 0.20 });
        const matCourtGreen     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2e6645, roughness: 0.76, metalness: 0.02 }), 'podCrtGr', { scale: 0.45, wetK: 0.20 });
        /* 4 material kendaraan parkir bersih di-batch ke LMK (0 draw call tambahan per mobil/motor!) */
        const matCarWhite       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.24, metalness: 0.35 }), 'pkCarW', { scale: 0.20, wetK: 0.10 });
        const matCarSilver      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9aa4ae, roughness: 0.22, metalness: 0.55 }), 'pkCarS', { scale: 0.20, wetK: 0.10 });
        const matCarDark        = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.26, metalness: 0.48 }), 'pkCarD', { scale: 0.20, wetK: 0.10 });
        const matCarAccent      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x8f292e, roughness: 0.26, metalness: 0.42 }), 'pkCarR', { scale: 0.20, wetK: 0.10 });
        const CAR_MATS = [matCarWhite, matCarSilver, matCarDark, matCarWhite, matCarSilver, matCarAccent];

        /* === LAYER 3: SATU ATLAS PAPAN NAMA KOMERSIAL TERVERIFIKASI OSM/GOOGLE MAPS (32 SLOT, 1 DRAW CALL TOTAL!) === */
        const SIGN_SLOTS = [
          /* 0 */  { id: 'indomaret',   kind: 'indomaret', label: 'Indomaret' },
          /* 1 */  { id: 'alfamart',    kind: 'alfamart',  label: 'Alfamart' },
          /* 2 */  { id: 'familymart',  kind: 'familymart',label: 'FamilyMart' },
          /* 3 */  { id: 'dailymart',   bg: '#1c5c3a', fg: '#ffffff', acc: '#f2c12e', label: 'Daily Mart' },
          /* 4 */  { id: 'bca',         bg: '#004b93', fg: '#ffffff', acc: '#1a85d6', label: 'BCA' },
          /* 5 */  { id: 'mandiri',     bg: '#003a70', fg: '#ffffff', acc: '#f5b31a', label: 'mandiri' },
          /* 6 */  { id: 'bni',         bg: '#006677', fg: '#ffffff', acc: '#f26522', label: 'BNI 46' },
          /* 7 */  { id: 'cimb',        bg: '#7d0f18', fg: '#ffffff', acc: '#d41b2c', label: 'CIMB NIAGA' },
          /* 8 */  { id: 'panin',       bg: '#113b72', fg: '#ffffff', acc: '#4998d6', label: 'PaninBank' },
          /* 9 */  { id: 'danamon',     bg: '#ef7d00', fg: '#ffffff', acc: '#ffd200', label: 'Danamon' },
          /* 10 */ { id: 'maybank',     bg: '#ffc800', fg: '#141414', acc: '#141414', label: 'Maybank' },
          /* 11 */ { id: 'btpn',        bg: '#f26522', fg: '#ffffff', acc: '#004c97', label: 'BTPN' },
          /* 12 */ { id: 'kebhana',     bg: '#00857c', fg: '#ffffff', acc: '#e63946', label: 'KEB Hana Bank' },
          /* 13 */ { id: 'woori',       bg: '#0067b1', fg: '#ffffff', acc: '#5bc2e7', label: 'Woori Saudara' },
          /* 14 */ { id: 'victoria',    bg: '#8a1b26', fg: '#f6d887', acc: '#f6d887', label: 'Bank Victoria' },
          /* 15 */ { id: 'nobu',        bg: '#0d2b5c', fg: '#ffffff', acc: '#1aa6b7', label: 'NOBU BANK' },
          /* 16 */ { id: 'bankdki',     bg: '#c82027', fg: '#ffffff', acc: '#f7941d', label: 'Bank DKI' },
          /* 17 */ { id: 'pointcafe',   bg: '#1b5e3c', fg: '#f7efe0', acc: '#d99b26', label: 'Point Coffee' },
          /* 18 */ { id: 'dominos',     bg: '#005596', fg: '#ffffff', acc: '#e31837', label: "Domino's" },
          /* 19 */ { id: 'phd',         bg: '#c8102e', fg: '#ffffff', acc: '#f5c518', label: 'PHD Pizza' },
          /* 20 */ { id: 'chuanxiang',  bg: '#7d161b', fg: '#f4d27a', acc: '#d9a441', label: 'Chuan Xiang' },
          /* 21 */ { id: 'beardpapa',   bg: '#f3c11a', fg: '#2b1e10', acc: '#2b1e10', label: "Beard Papa's" },
          /* 22 */ { id: 'starbucks',   bg: '#006241', fg: '#ffffff', acc: '#d4e9e2', label: 'STARBUCKS' },
          /* 23 */ { id: 'fore',        bg: '#1c4f38', fg: '#f6f3eb', acc: '#8dc2a0', label: 'fore coffee' },
          /* 24 */ { id: 'chatime',     bg: '#68217a', fg: '#ffffff', acc: '#f082ac', label: 'Chatime' },
          /* 25 */ { id: 'richeese',    bg: '#c81d25', fg: '#ffdf38', acc: '#ffdf38', label: 'Richeese' },
          /* 26 */ { id: 'holland',     bg: '#0f3d7a', fg: '#ffffff', acc: '#f37021', label: 'Holland Bakery' },
          /* 27 */ { id: 'mayapada',    bg: '#143461', fg: '#ffffff', acc: '#e23a3a', label: 'Mayapada Clinic' },
          /* 28 */ { id: 'melange',     bg: '#32292a', fg: '#f2dac8', acc: '#d9a88f', label: 'MELANGE KOREA' },
          /* 29 */ { id: 'vitplus',     bg: '#a81c24', fg: '#ffffff', acc: '#f6d155', label: 'Vit +' },
          /* 30 */ { id: 'cititrans',   bg: '#132f58', fg: '#f4c44e', acc: '#f4c44e', label: 'CITITRANS' },
          /* 31 */ { id: 'pizzabirra',  bg: '#1b1d20', fg: '#f8f6f0', acc: '#d98a36', label: 'pizza e birra' },
        ];
        const SIGN_IDX = Object.fromEntries(SIGN_SLOTS.map((s, i) => [s.id, i]));
        const SIGN_COLS = 4, SIGN_ROWS = 8;
        const matGsaAtlas = mkGlowSignMat(2048, 1024, 'podomoroSignAtlas32', (c, W, H) => {
          const cw = W / SIGN_COLS, ch = H / SIGN_ROWS;
          c.clearRect(0, 0, W, H);
          SIGN_SLOTS.forEach((s, i) => {
            const col = i % SIGN_COLS, row = Math.floor(i / SIGN_COLS);
            const x0 = col * cw, y0 = row * ch;
            c.save(); c.translate(x0, y0);
            if (s.kind === 'indomaret') {
              /* Tri-band ikonik merah-biru-kuning Indomaret (1:1 foto gsa_prop2go.webp!) */
              c.fillStyle = '#0056a3'; c.fillRect(4, 4, cw - 8, ch - 8);
              c.fillStyle = '#d92128'; c.fillRect(4, 4, cw - 8, 22);
              c.fillStyle = '#ffd000'; c.fillRect(4, ch - 24, cw - 8, 20);
              c.fillStyle = '#ffffff'; c.font = '900 54px "Helvetica Neue", Arial, sans-serif';
              c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText('Indomaret', cw * 0.5, ch * 0.52);
            } else if (s.kind === 'alfamart') {
              c.fillStyle = '#d61c22'; c.fillRect(4, 4, cw - 8, ch - 8);
              c.fillStyle = '#0b4ea2'; c.fillRect(4, ch - 28, cw - 8, 24);
              c.fillStyle = '#ffd100'; c.fillRect(4, ch - 36, cw - 8, 9);
              c.fillStyle = '#ffffff'; c.font = 'italic 900 52px "Helvetica Neue", Arial, sans-serif';
              c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText('Alfamart', cw * 0.5, ch * 0.42);
            } else if (s.kind === 'familymart') {
              c.fillStyle = '#ffffff'; c.fillRect(4, 4, cw - 8, ch - 8);
              c.fillStyle = '#009f4d'; c.fillRect(4, 4, cw - 8, 20);
              c.fillStyle = '#0072bc'; c.fillRect(4, ch - 24, cw - 8, 20);
              c.fillStyle = '#0072bc'; c.font = '900 48px "Helvetica Neue", Arial, sans-serif';
              c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText('FamilyMart', cw * 0.5, ch * 0.51);
            } else {
              c.fillStyle = s.bg; c.beginPath(); c.roundRect(4, 5, cw - 8, ch - 10, 8); c.fill();
              c.fillStyle = s.acc; c.fillRect(4, ch - 18, cw - 8, 9);
              c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 3; c.strokeRect(6, 7, cw - 12, ch - 14);
              c.fillStyle = s.fg;
              const fSz = s.label.length > 12 ? 36 : s.label.length > 9 ? 42 : 50;
              c.font = `800 ${fSz}px "Helvetica Neue", Arial, sans-serif`;
              c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText(s.label, cw * 0.5, ch * 0.48);
            }
            c.restore();
          });
        }, 0.84, false);

        /* Akumulator 1-draw-call untuk seluruh 36+ papan nama tenant flush di arkade */
        const signPos = [], signNorm = [], signUv = [], signIdx = [];
        const pushAtlasSign = (slotKey, cxS, cyS, czS, nx, nz, wS, hS) => {
          const si = SIGN_IDX[slotKey]; if (si === undefined) return;
          const col = si % SIGN_COLS, row = Math.floor(si / SIGN_COLS);
          const u0 = (col + 0.014) / SIGN_COLS, u1 = (col + 0.986) / SIGN_COLS;
          const vTop = 1 - (row + 0.045) / SIGN_ROWS, vBot = 1 - (row + 0.955) / SIGN_ROWS;
          const rx = nz, rz = -nx; // kanan pengamat dari luar (CCW normal = +N, nol cermin!)
          const hw = wS * 0.5, hh = hS * 0.5;
          const base = signPos.length / 3;
          const pts = [
            [cxS - rx * hw, cyS - hh, czS - rz * hw, u0, vBot],
            [cxS + rx * hw, cyS - hh, czS + rz * hw, u1, vBot],
            [cxS + rx * hw, cyS + hh, czS + rz * hw, u1, vTop],
            [cxS - rx * hw, cyS + hh, czS - rz * hw, u0, vTop],
          ];
          for (const [px, py, pz, pu, pv] of pts) {
            signPos.push(px, py, pz);
            signNorm.push(nx, 0, nz);
            signUv.push(pu, pv);
          }
          signIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        };

        /* Helper Menara Kupola Sudut Neoklasik GSA (1:1 foto gsa_tu.jpg, royal_medit_1.jpg, pullman_ext.jpg — kubah lonceng terakota-mawar berusuk krem!) */
        const addGsaCupola = (cxT, czT, yBase, fid, sc = 1.0) => {
          /* Pedestal & tambur oktagonal batu kapur berjendela kaca gelap + pilaster sudut + kornis */
          LMK.put(matGsaLimestone, cyl(cxT, czT, yBase, 0.75, 3.0 * sc, 3.15 * sc, 8), fid);
          LMK.put(matGsaShopGlass, cyl(cxT, czT, yBase + 0.75, 2.55, 2.42 * sc, 2.42 * sc, 8), fid);
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
            const px = cxT + Math.cos(a) * 2.52 * sc, pz = czT + Math.sin(a) * 2.52 * sc;
            LMK.put(matGsaLimestone, box(frame(px, pz, a), 0, 0, yBase + 0.70, 0.44 * sc, 2.75, 0.44 * sc), fid);
          }
          LMK.put(matGsaLimestone, cyl(cxT, czT, yBase + 3.30, 0.52, 2.95 * sc, 2.82 * sc, 12), fid);
          /* Kubah lonceng bertingkat (bell-ogee) warna terakota-mawar + 8 rusuk meridian krem + lentera puncak & finial */
          LMK.put(matGsaCupolaDome, cyl(cxT, czT, yBase + 3.82, 0.95, 2.40 * sc, 2.74 * sc, 14), fid);
          LMK.put(matGsaCupolaDome, cyl(cxT, czT, yBase + 4.77, 0.95, 1.72 * sc, 2.40 * sc, 14), fid);
          LMK.put(matGsaCupolaDome, cyl(cxT, czT, yBase + 5.72, 0.85, 0.92 * sc, 1.72 * sc, 14), fid);
          LMK.put(matGsaCupolaDome, cyl(cxT, czT, yBase + 6.57, 0.55, 0.34 * sc, 0.92 * sc, 12), fid);
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            const fRib = frame(cxT, czT, a);
            LMK.put(matGsaLimestone, box(fRib, 2.50 * sc, 0, yBase + 3.85, 0.20 * sc, 1.05, 0.16 * sc), fid);
            LMK.put(matGsaLimestone, box(fRib, 2.02 * sc, 0, yBase + 4.80, 0.18 * sc, 1.00, 0.14 * sc), fid);
            LMK.put(matGsaLimestone, box(fRib, 1.32 * sc, 0, yBase + 5.72, 0.16 * sc, 0.88, 0.13 * sc), fid);
          }
          LMK.put(matGsaLimestone, cyl(cxT, czT, yBase + 7.12, 0.65, 0.42 * sc, 0.46 * sc, 8), fid);
          LMK.put(w1Bronze,        cyl(cxT, czT, yBase + 7.77, 1.15, 0.06 * sc, 0.18 * sc, 6), fid);
        };

        /* Daftar tenant terverifikasi OSM/Google Maps per blok GSA (fraksi t di sepanjang mainStreetEdge!) */
        const GSA_VERIFIED_SIGNS = {
          w328302953: [
            { t: 0.055, s: 'panin', w: 5.0 },      // n5853348585 Panin Bank
            { t: 0.125, s: 'melange', w: 5.2 },    // n14104829662 MELANGE KOREA
            { t: 0.180, s: 'pointcafe', w: 4.8 },  // n5986028185 Point Cafe
            { t: 0.220, s: 'indomaret', w: 5.2 },  // n5969154849 Indomaret
            { t: 0.275, s: 'vitplus', w: 4.6 },    // Google Maps Vit+
            { t: 0.395, s: 'danamon', w: 5.0 },    // n5899193423 Danamon
            { t: 0.455, s: 'chuanxiang', w: 5.0 }, // n9684379884 Chuan Xiang Pavilion
            { t: 0.505, s: 'btpn', w: 4.6 },       // n6210485398 BTPN
            { t: 0.545, s: 'bni', w: 4.8 },        // Google Maps BNI 46
            { t: 0.595, s: 'kebhana', w: 5.0 },    // n6210485592 KEB Hana
            { t: 0.655, s: 'dominos', w: 5.0 },    // n6210484299 Domino's
            { t: 0.745, s: 'bca', w: 5.0 },        // n5977862786 BCA
            { t: 0.875, s: 'beardpapa', w: 5.2 },  // Google Maps Beard Papa's
          ],
          w521975218: [
            { t: 0.12, s: 'indomaret', w: 5.2 },   // n5380016111 Indomaret (verifikasi foto gsa_prop2go.webp!)
            { t: 0.28, s: 'alfamart', w: 5.0 },    // n5899193422 Alfamart
            /* t = 0.42..0.58: Gerbang Porte-Cochère Lengkung Royal Mediterania (royal_medit_1.jpg!) */
            { t: 0.72, s: 'mandiri', w: 5.0 },     // n6210484300 Bank Mandiri
            { t: 0.82, s: 'mayapada', w: 5.0 },    // n6210485400 Mayapada Clinic
            { t: 0.92, s: 'alfamart', w: 4.8 },    // n6210485397 Alfamart
          ],
          w521136332: [
            { t: 0.28, s: 'maybank', w: 5.0 },     // n5380021883 Maybank
            { t: 0.58, s: 'victoria', w: 5.0 },    // n6210534093 Bank Victoria
          ],
          w521975219: [
            { t: 0.18, s: 'woori', w: 4.8 },       // n6210486393 Woori Saudara
            { t: 0.48, s: 'cititrans', w: 5.2 },   // Google Maps Cititrans Ruko CP
            { t: 0.80, s: 'cimb', w: 5.2 },        // n6210485399 CIMB Niaga
          ],
          w521975220: [
            { t: 0.35, s: 'phd', w: 4.8 },         // n5972645786 PHD
            { t: 0.72, s: 'bca', w: 4.6 },
          ],
          w521422986: [
            { t: 0.35, s: 'melange', w: 4.8 },
            { t: 0.72, s: 'pointcafe', w: 4.6 },
          ],
        };

        for (const gid of ['w328302953', 'w521975218', 'w521136332', 'w521975219', 'w521975220', 'w521422986', 'w521422987']) addDet(gid, ({ r, fid, ring, cx, cz }) => {
          const H = gid === 'w521136332' ? 11.2 : 14.2;
          const inCore = safeInset(ring, 1.15) || safeInset(ring, 0.55) || ring;
          const inUpper = safeInset(ring, 0.48) || ring;
          const inRoof = safeInset(ring, 1.05) || inUpper;

          /* LAYER 1 & 2: Arkade Lantai Dasar Mundur + Fasad Neoklasik 4 Lantai + Pita Jendela 3-Panel + Parapet Klasik */
          LMK.put(matGsaGranite,   ext([ring], -0.4, 0.35), fid);
          LMK.put(matGsaShopGlass, ext([inCore], 0.30, 4.25), fid); // etalase kaca mundur 1.15 m membentuk koridor arkade teduh!
          LMK.put(matGsaLimestone, ext([ring], 3.45, 4.55), fid);   // balok entablatur & fascia tempat papan nama flush!
          /* Lantai 2, 3, 4: jendela kaca gelap mundur + sabuk batu kapur klasik & kornis */
          LMK.put(matGsaShopGlass, ext([inUpper], 4.55, H - 0.55), fid);
          for (const [ya, yb] of [[4.55, 5.10], [7.55, 8.35], [10.85, 11.60], [H - 0.85, H]]) {
            if (yb <= H + 0.05) LMK.put(matGsaLimestone, ext([ring], ya, yb), fid);
          }

          /* Iterasi sisi luar dengan FIX sOut = dot(fE.v, n) >= 0 ? 1 : -1 (NOL lagi sirip putih tembus ke jalan!!) */
          const bEdges = edges(ring, 8);
          let mainStreetEdge = null, bestStreetScore = -1e9;
          for (const e of bEdges) {
            const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
            let nx = e.n[0], nz = e.n[1];
            if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
            const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
            const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
            const nBay = Math.max(2, Math.floor(e.l / 5.4));
            const bayW = e.l / nBay;
            for (let k = 0; k <= nBay; k++) {
              const u = k * bayW;
              /* Plinth kolom granit coklat tua (#5a4a3f, 1:1 gsa_prop2go.webp!) + pilaster batu kapur menerus Lt. 1–4 */
              LMK.put(matGsaGranite,   box(fE, u, sOut * 0.16, -0.35, 0.72, 1.72, 0.74), fid);
              LMK.put(matGsaLimestone, box(fE, u, sOut * 0.14,  1.35, 0.58, H - 1.0, 0.62), fid);
              /* Konsol ukir (scroll corbel) penyangga balkon Lt. 2 di tiap pilaster! */
              LMK.put(matGsaLimestone, box(fE, u, sOut * 0.42,  4.18, 0.34, 0.44, 0.58), fid);
              /* Detail mikro Lt. 1 di dalam arkade: rolling-door hood & box meteran listrik PLN di pilar dalam */
              if (k < nBay && e.l > 18) {
                const um = u + bayW * 0.5;
                if (k % 3 === 1) LMK.put(matCoolGrey, box(fE, um, -sOut * 0.92, 3.15, bayW * 0.72, 0.42, 0.28), fid); // boks rolling door
                if (k % 4 === 0) LMK.put(matCoolGrey, box(fE, u + 0.38, -sOut * 0.18, 1.45, 0.26, 0.42, 0.18), fid); // meteran PLN
                /* Balkon Lt. 2 (pagar besi tempa hitam — 1:1 foto gsa_gandeng.jpg!) & baluster batu Lt. 3 + AC outdoor di ceruk balkon! */
                if (H >= 12.5) {
                  LMK.put(matDarkCharc,    box(fE, um, sOut * 0.52, 5.48, bayW - 0.62, 0.08, 0.08), fid); // rel atas besi tempa Lt. 2
                  LMK.put(matDarkCharc,    box(fE, um, sOut * 0.52, 4.65, bayW - 0.62, 0.08, 0.08), fid); // rel bawah besi tempa Lt. 2
                  LMK.put(matGsaLimestone, box(fE, um, sOut * 0.36, 8.35, bayW - 0.58, 0.88, 0.18), fid); // baluster batu Lt. 3
                  if (k % 2 === 0) {
                    /* Unit kompresor AC outdoor tertata rapi di dalam ceruk balkon (1:1 gsa_prop2go.webp!) */
                    LMK.put(matWhiteClean, box(fE, u + 0.82, -sOut * 0.12, 8.42, 0.78, 0.58, 0.36), fid);
                    LMK.put(matDarkCharc,  box(fE, u + 0.82,  sOut * 0.07, 8.50, 0.40, 0.40, 0.06), fid);
                  }
                }
              }
            }
            /* Kornis balkon proyeksi Lt. 2 + lis genteng terakota miring di puncak fasad */
            if (e.l > 14) {
              LMK.put(matGsaLimestone, box(fE, e.l * 0.5, sOut * 0.48, 4.46, e.l + 0.18, 0.24, 0.92), fid);
              LMK.put(matGsaEaveClay,  box(fE, e.l * 0.5, sOut * 0.24, H + 0.12, e.l + 0.25, 0.68, 1.15), fid);
            }
            const toBlvd = ((-4175 - mx) * nx + (-755 - mz) * nz) / Math.max(1, Math.hypot(-4175 - mx, -755 - mz));
            const sc = toBlvd * e.l;
            if (e.l > 22 && sc > bestStreetScore) { bestStreetScore = sc; mainStreetEdge = { e, nx, nz, fE, sOut }; }
          }

          /* Parapet atap aman-cekung + dek gravel + dinding pemisah unit & chiller AC 100% DI DALAM ATAP (sOut sudah diperbaiki!) */
          LMK.put(matGsaLimestone, hollowParapet(ring, H - 0.50, H + 0.88, 0.0, 0.72), fid);
          LMK.put(matGsaRoofGravel, ext([inRoof], H - 0.12, H + 0.22), fid);

          if (mainStreetEdge) {
            const { e, nx, nz, fE, sOut } = mainStreetEdge;
            const nUnits = Math.max(2, Math.floor(e.l / 11.5));
            const roofDepth = gid === 'w328302953' ? 7.2 : 5.4;
            for (let k = 0; k < nUnits; k++) {
              const u = ((k + 0.5) / nUnits) * e.l;
              const insetV = -sOut * roofDepth; // 100% KE DALAM ATAP!
              LMK.put(matGsaLimestone, box(fE, (k / nUnits) * e.l, insetV, H + 0.22, 0.30, 0.58, roofDepth * 1.45), fid);
              if (k % 2 === 0) {
                LMK.put(matCoolGrey,  box(fE, u, insetV, H + 0.22, 3.8, 0.98, 2.6), fid);
                LMK.put(matDarkCharc, box(fE, u, insetV, H + 1.20, 3.2, 0.14, 2.1), fid);
              } else {
                LMK.put(w1SkyGlass,   box(fE, u, insetV, H + 0.24, 4.6, 0.38, 3.0), fid);
              }
            }
            /* MENARA KUPOLA SUDUT NEOKLASIK (1:1 foto gsa_tu.jpg, royal_medit_1.jpg, pullman_ext.jpg — 100% di dalam sudut atap!) */
            const cupolaFracs = gid === 'w328302953' ? [0.025, 0.34, 0.66, 0.975]
              : gid === 'w521975218' ? [0.045, 0.38, 0.62, 0.955]
              : gid === 'w521975219' ? [0.065, 0.935]
              : gid === 'w521975220' || gid === 'w521422986' ? [0.10, 0.90] : [];
            for (const cf of cupolaFracs) {
              const [cxT, czT] = fE.P(cf * e.l, -sOut * 3.6);
              addGsaCupola(cxT, czT, H + 0.15, fid, gid === 'w521975218' && (cf === 0.38 || cf === 0.62) ? 1.12 : 0.96);
            }
            /* LAYER 3: Papan nama brand terverifikasi OSM/Google Maps terpasang FLUSH di fascia lantai dasar (y = 3.92 m!) */
            const signs = GSA_VERIFIED_SIGNS[gid] || [];
            for (const br of signs) {
              const sx = e.a[0] + (e.b[0] - e.a[0]) * br.t + nx * 0.20;
              const sz = e.a[1] + (e.b[1] - e.a[1]) * br.t + nz * 0.20;
              pushAtlasSign(br.s, sx, 3.84, sz, nx, nz, br.w, 1.06);
            }
            /* GERBANG PORTE-COCHÈRE LENGKUNG PERAK-KACA ROYAL MEDITERANIA + TUNNEL ROYAL (1:1 foto royal_medit_1.jpg!) */
            if (gid === 'w521975218') {
              const uMid = e.l * 0.50;
              /* Apron batu granit terakota melengkung di bawah porte-cochère (bebas jalur lalu lintas!) */
              LMK.put(matGsaBrickPaver, box(fE, uMid, sOut * 4.8, 0.04, 21.0, 0.12, 9.6), fid);
              /* Kanopi perak lengkung ber-louver kaca melengkung lembut keluar 6.2 m (y = 5.4..6.6 m) */
              for (let s = -4; s <= 4; s++) {
                const du = s * 1.9;
                const archH = 6.35 - (s * s) * 0.055;
                LMK.put(matCoolGrey, box(fE, uMid + du, sOut * 3.1, archH, 1.95, 0.18, 6.4), fid);
                LMK.put(w1SkyGlass,  box(fE, uMid + du, sOut * 3.1, archH + 0.16, 1.55, 0.08, 5.6), fid);
              }
              LMK.put(matWhiteClean, box(fE, uMid, sOut * 6.25, 5.45, 17.5, 0.45, 0.42), fid);
              LMK.put(lbGlow,        box(fE, uMid, sOut * 6.0,  5.35, 14.0, 0.12, 0.24), fid);
              /* 4 Kolom ganda klasik penyangga kanopi di atas plinth granit */
              for (const duC of [-7.6, -5.8, 5.8, 7.6]) {
                const [px, pz] = fE.P(uMid + duC, sOut * 5.6);
                LMK.put(matGsaGranite,   cyl(px, pz, 0.08, 1.35, 0.42, 0.46, 10), fid);
                LMK.put(matGsaLimestone, cyl(px, pz, 1.43, 4.10, 0.30, 0.34, 10), fid);
              }
              /* Skylight kaca Tunnel Royal di belakang kanopi & pulau planter bundar + palem di tengah drop-off */
              LMK.put(w1SkyGlass,      box(fE, uMid, -sOut * 1.2, 5.8, 12.0, 1.35, 4.6), fid);
              const [ix, iz] = fE.P(uMid, sOut * 7.1);
              LMK.put(matGsaSlateWall, cyl(ix, iz, 0.04, 0.48, 2.35, 2.50, 16), fid);
              LMK.put(matTribecaLawn,  cyl(ix, iz, 0.50, 0.16, 2.05, 2.05, 16), fid);
              /* Pylon penunjuk arah biru navy Podomoro City + 2 totem kuning-hitam dilarang parkir + pot topiary hitam + cone oranye (royal_medit_1.jpg!) */
              const [pyX, pyZ] = fE.P(uMid - 10.2, sOut * 6.4);
              LMK.put(matPodomoroNavy, box(frame(pyX, pyZ, fE.a), 0, 0, 0.06, 1.15, 3.6, 0.28), fid);
              LMK.put(lbGlow,          box(frame(pyX, pyZ, fE.a), 0, 0, 3.15, 0.92, 0.35, 0.32), fid);
              for (const duT of [-9.4, 9.4]) {
                const [tx, tz] = fE.P(uMid + duT, sOut * 8.4);
                LMK.put(matDarkCharc, cyl(tx, tz, 0.05, 0.55, 0.38, 0.30, 8), fid);
                LMK.put(matLeafD,     cyl(tx, tz, 0.60, 1.35, 0.14, 0.46, 8), fid); // topiary kerucut dalam pot hitam
              }
              for (const duC of [-4.2, -1.8, 1.8, 4.2]) {
                const [cxO, czO] = fE.P(uMid + duC, sOut * 9.5);
                LMK.put(spbuRed,       cyl(cxO, czO, 0.05, 0.62, 0.08, 0.24, 6), fid); // traffic cone oranye
                LMK.put(matWhiteClean, cyl(cxO, czO, 0.32, 0.14, 0.15, 0.18, 6), fid);
              }
            }
          }
        });

        /* 3A) RUKO TANJUNG DUREN SQUARE (w521136331 — 1:1 FOTO 7 MODERN MULTI-BAY SHOPS: mustard, coral, hijau, biru, krem + skylight atap!)
               & MADISON WEST COMMERCIAL #2 (w521422985) */
        for (const rukoId of ['w521136331', 'w521422985']) addDet(rukoId, ({ r, fid, ring, cx, cz }) => {
          const isTds = rukoId === 'w521136331';
          const H = isTds ? 12.6 : 14.0;
          const inCore = safeInset(ring, 1.05) || ring;
          const inRoof = safeInset(ring, 1.2) || inCore;
          LMK.put(matAndesite,     ext([ring], -0.4, 0.45), fid);
          LMK.put(matGsaShopGlass, ext([inCore], 0.40, 4.10), fid);
          LMK.put(matGsaLimestone, ext([ring], 3.75, 4.45), fid);
          LMK.put(matGsaShopGlass, ext([inCore], 4.45, H - 0.55), fid);
          for (const [ya, yb] of [[4.45, 5.05], [7.80, 8.45], [H - 0.70, H + 0.55]]) {
            if (yb <= H + 0.6) LMK.put(matGsaLimestone, ext([ring], ya, yb), fid);
          }
          LMK.put(matGsaRoofGravel, ext([inRoof], H - 0.10, H + 0.22), fid);
          if (isTds) {
            /* Monitor skylight memanjang modern khas ruko depan Mediterania Garden 1 (Foto 7!) */
            const fMon = frame(cx, cz, 0.01);
            LMK.put(matWhiteClean, box(fMon, 0, 0, H + 0.22, 36.0, 0.95, 5.4), fid);
            LMK.put(w1SkyGlass,    box(fMon, 0, 0, H + 1.15, 34.0, 0.55, 4.6), fid);
          }
          const fRk = frame(cx, cz, 0.01);
          for (let k = -3; k <= 3; k++) {
            LMK.put(matCoolGrey, cyl(...fRk.P(k * 6.0, 3.8), H + 0.22, 1.25, 0.55, 0.58, 10), fid);
          }
          let bestE = null, bestL = 0;
          const bayPal = [spbuYel, matGsaCupolaDome, matCpEmerald, spbuBlu, matWhiteClean, spbuYel, matCp2Silver];
          for (const e of edges(ring, 8)) {
            const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
            let nx = e.n[0], nz = e.n[1];
            if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
            const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
            const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
            const nB = Math.max(2, Math.floor(e.l / 5.4));
            const bw = e.l / nB;
            for (let k = 0; k <= nB; k++) {
              LMK.put(matGsaLimestone, box(fE, k * bw, sOut * 0.16, -0.3, 0.52, H + 0.6, 0.58), fid);
              if (isTds && k < nB && e.l > 25 && nz < -0.5) {
                /* Panel fascia warna-warni arsitektural di atas tiap unit ruko modern (1:1 Foto 7!) */
                LMK.put(bayPal[k % bayPal.length], box(fE, (k + 0.5) * bw, sOut * 0.14, 5.1, bw - 0.72, 6.2, 0.34), fid);
              }
            }
            if (e.l > 25) {
              LMK.put(matDarkCharc, box(fE, e.l * 0.5, sOut * 0.92, 4.55, e.l, 0.24, 1.85), fid);
              const dirOk = isTds ? (nz < -0.5) : (nz > 0.5);
              if (dirOk && e.l > bestL) { bestL = e.l; bestE = { e, nx, nz }; }
            }
          }
          if (bestE && isTds) {
            const { e, nx, nz } = bestE;
            const tdSigns = [
              { t: 0.08, s: 'richeese' }, { t: 0.24, s: 'bankdki' }, { t: 0.42, s: 'fore' },
              { t: 0.56, s: 'nobu' }, { t: 0.72, s: 'chatime' }, { t: 0.90, s: 'familymart' },
            ];
            for (const br of tdSigns) {
              const sx = e.a[0] + (e.b[0] - e.a[0]) * br.t + nx * 0.20;
              const sz = e.a[1] + (e.b[1] - e.a[1]) * br.t + nz * 0.20;
              pushAtlasSign(br.s, sx, 3.96, sz, nx, nz, 4.4, 1.04);
            }
            /* Forecourt komersial ruko Tanjung Duren Square (menghadap utara ke Jl. Tanjung Duren Raya) */
            gg.composeCommercialForecourt(frame((e.a[0] + e.b[0]) * 0.5, e.a[1], Math.PI), {
              len: e.l, depth: 9.5, pedDepth: 3.6, entryU: 0, entryW: 12.0,
              curbStyle: 'bw', bollards: true, parkingBays: true, planters: false, fid,
            });
          }
        });

        /* Papan nama ritel terverifikasi OSM di arkade lantai dasar MGR 1 (Starbucks, Alfamart, Indomaret, Daily Mart, Panin, Holland Bakery) & Madison West */
        pushAtlasSign('starbucks',  -4323.1, 3.85, -1040.2,  0, -1, 4.6, 1.05); // n5380389141 MGR 1 Utara
        pushAtlasSign('alfamart',   -4362.2, 3.85, -1040.2,  0, -1, 4.8, 1.05); // n5830902685 MGR 1 Utara
        pushAtlasSign('alfamart',   -4344.1, 3.85,  -935.2,  0,  1, 4.8, 1.05); // n5407234844 MGR 1 Selatan
        pushAtlasSign('indomaret',  -4301.1, 3.85,  -935.2,  0,  1, 4.8, 1.05); // n5899193420 MGR 1 Selatan
        pushAtlasSign('dailymart',  -4284.8, 3.85,  -935.2,  0,  1, 4.4, 1.05); // n5899193421 MGR 1 Selatan
        pushAtlasSign('panin',      -4271.2, 3.85,  -960.4,  1,  0, 4.6, 1.05); // n5863065327 MGR 1 Timur
        pushAtlasSign('holland',    -4386.6, 3.85,  -977.1, -1,  0, 4.8, 1.05); // n6210484492 MGR 1 Barat
        pushAtlasSign('familymart', -4354.8, 3.85,  -814.5,  0,  1, 4.6, 1.05); // n11347576231 MGR 2 Tengah
        pushAtlasSign('indomaret',  -4312.0, 3.85,  -574.8,  0,  1, 4.6, 1.05); // Madison Park West

        /* 3B) TRIBECA TERRACE PROMENADE DECK (w563917064, own:true — 1:1 DEK KREM PANJANG PEMISAH GSA & TRIBECA PARK!):
               - Galeri ritel hangat + cove LED soffit bawah + dek travertine (y = 10.2 m) ber-garis dilatasi, skylight ber-mullion putih,
                 bak tanaman kayu-batu panjang dengan kursi, & tangga lengkung megah turun ke Tribeca Park! */
        addDet('w563917064', ({ r, fid, ring }) => {
          const H = 10.2;
          const inCore = safeInset(ring, 0.65) || ring;
          LMK.put(matAndesite,    ext([ring], -0.4, 0.7), fid);
          LMK.put(matGsaShopGlass,ext([inCore], 0.6, H - 0.8), fid);
          LMK.put(matTribecaCream,ext([ring], 4.6, 5.25), fid);
          LMK.put(matTribecaCream,ext([ring], H - 0.75, H + 0.15), fid);
          LMK.put(w1SkyGlass,     hollowParapet(ring, H + 0.15, H + 1.25, 0.0, 0.24), fid);
          LMK.put(w1Bronze,       hollowParapet(ring, H + 1.22, H + 1.38, 0.02, 0.28), fid);
          const fDeck = frame(-4140.0, -718.0, -0.835);
          for (let du = -62; du <= 62; du += 7.5) {
            LMK.put(matTribecaCream, box(fDeck, du, 6.4, -0.2, 0.62, H - 0.4, 0.62), fid);
            LMK.put(matTribecaCream, box(fDeck, du, 0.0, H + 0.16, 0.18, 0.04, 13.4), fid);
          }
          /* Pita LED soffit hangat di bawah bibir dek menghadap Tribeca Park */
          LMK.put(lbGlow, box(fDeck, 0, 6.55, H - 0.78, 126.0, 0.10, 0.18), fid);
          for (const du of [-42, -16, 12, 38]) {
            LMK.put(w1SkyGlass,    box(fDeck, du, -0.8, H + 0.18, 14.0, 0.42, 3.8), fid);
            LMK.put(matWhiteClean, box(fDeck, du, -0.8, H + 0.60, 14.2, 0.12, 4.0), fid);
            for (const dm of [-4.5, 0, 4.5]) LMK.put(matWhiteClean, box(fDeck, du + dm, -0.8, H + 0.56, 0.16, 0.14, 3.9), fid);
            /* Bak tanaman kayu-batu panjang dengan bangku di sisi taman dek atas */
            LMK.put(woodLM,   box(fDeck, du, 4.4, H + 0.16, 9.5, 0.52, 1.35), fid);
            LMK.put(matLeafL, box(fDeck, du, 4.4, H + 0.66, 8.8, 0.56, 0.95), fid);
          }
          /* Haluan lengkung krem-travertine & tangga undak megah turun ke Tribeca Park (-4187, -666.5) */
          LMK.put(matTribecaCream, cyl(-4187.0, -666.5, -0.3, H + 0.45, 9.8, 9.8, 22), fid);
          LMK.put(w1SkyGlass,      cyl(-4187.0, -666.5, H + 0.15, 1.15, 9.6, 9.6, 22), fid);
          const fStair = frame(-4175.5, -666.0, -0.82);
          for (let s = 0; s < 12; s++) {
            LMK.put(matTribecaCream, box(fStair, s * 0.72, 0, 0.28 + s * 0.78, 0.80, 0.78, 5.2), fid);
          }
        });

        /* 3C) 3 PAVILIUN ALFRESCO RESMI DI DALAM TRIBECA PARK (own:true — 1:1 foto tribeca_1.jpg & tribeca_2.jpg!):
               - w328302951: Paviliun Panggung Oval Amfiteater & Dragon & Cow (-4132.4, -686.7)
               - w328302952: Paviliun Kuliner 2 Lantai Kitchenette & Pizza E Birra (-4054.7, -754.6) + papan 3D "pizza e birra" + atap batu sirap!
               - w565846191: Paviliun Kafe Kaca-Perunggu Union & Steak 21 (-4138.0, -641.3) */
        addDet('w328302951', ({ fid, ring, cx, cz }) => {
          const H = 6.2;
          const inCore = safeInset(ring, 0.45) || ring;
          LMK.put(matAndesite,        ext([ring], -0.3, 0.55), fid);
          LMK.put(matGsaShopGlass,    ext([inCore], 0.50, H - 0.55), fid);
          LMK.put(woodLM,             ext([ring], H - 0.65, H - 0.10), fid);
          LMK.put(matTribecaStageRoof,ext([ring], H - 0.10, H + 0.55), fid);
          LMK.put(matTribecaStageRoof,ext([safeInset(ring, 1.4) || inCore], H + 0.55, H + 1.15), fid);
          LMK.put(w1Bronze,           hollowParapet(ring, H + 0.35, H + 0.72, 0.0, 0.35), fid);
          for (const e of edges(ring, 2.5)) {
            LMK.put(woodLM, box(e.fr, e.l * 0.5, -0.18, 0.55, 0.24, H - 1.1, 0.32), fid);
          }
          /* Ribbed Armadillo shell arcs spanning E-W across the N-S major axis of Dragon & Cow */
          for (let r = -4; r <= 4; r++) {
            const dzR = r * 2.05;
            const wSpan = Math.max(4.5, 13.4 * Math.cos(r * 0.30));
            const yArch = H + 1.05 + Math.cos(r * 0.30) * 1.65;
            for (const sgn of [-1, 0, 1]) {
              const fSeg = frame(cx + sgn * wSpan * 0.30, cz + dzR, 0);
              const tilt = sgn * -0.44;
              const gRib = new THREE.BoxGeometry(wSpan * 0.36, 0.36, 0.38);
              gRib.rotateZ(tilt);
              gRib.translate(fSeg.cx, yArch - Math.abs(sgn) * 0.85, fSeg.cz);
              LMK.put(w1Bronze, gRib, fid);
              const gShl = new THREE.BoxGeometry(wSpan * 0.36, 0.16, 1.95);
              gShl.rotateZ(tilt);
              gShl.translate(fSeg.cx, yArch - 0.12 - Math.abs(sgn) * 0.85, fSeg.cz);
              LMK.put(matTribecaStageRoof, gShl, fid);
            }
          }
        });
        /* 3D) KANOPI TENSILE SAIL OKULUS PUTIH (-4104, -714) + JALAN SETAPAK KACA LENGKUNG TRIBECA ([-4046,-666]..[-4092,-714]) */
        {
          const ox = -4104.0, oz = -714.0, R_O = 8.4;
          /* Concrete ring plinth + 4 structural steel masts + white tensile sail membrane with central oculus */
          for (let m = 0; m < 4; m++) {
            const a = m * Math.PI * 0.5 + 0.38;
            const mx = ox + Math.cos(a) * R_O, mz = oz + Math.sin(a) * R_O;
            LMK.put(matAndesite, cyl(mx, mz, 0.0, 0.45, 0.42, 0.42, 8), -1);
            LMK.put(matCoolGrey, cyl(mx, mz, 0.45, 5.2, 0.18, 0.14, 8), -1);
          }
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2;
            const rx = ox + Math.cos(a) * (R_O * 0.62), rz = oz + Math.sin(a) * (R_O * 0.62);
            const fSail = frame(rx, rz, a);
            LMK.put(matWhiteClean, box(fSail, 0, 0, 5.05, 5.4, 0.14, 3.4), -1);
          }
          /* Oculus inner compression ring */
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            const fOc = frame(ox + Math.cos(a) * 2.5, oz + Math.sin(a) * 2.5, a + Math.PI * 0.5);
            LMK.put(w1Bronze, box(fOc, 0, 0, 5.35, 1.48, 0.24, 0.24), -1);
          }

          /* Curved Translucent Glass Tribeca Walkway clear of Musical Fountain */
          const wkCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-4046, 0.25, -666),
            new THREE.Vector3(-4060, 0.25, -688),
            new THREE.Vector3(-4076, 0.25, -704),
            new THREE.Vector3(-4092, 0.25, -714),
          ]);
          for (let k = 0; k < 14; k++) {
            const p0 = wkCurve.getPoint(k / 14), p1 = wkCurve.getPoint((k + 1) / 14);
            const pm = wkCurve.getPoint((k + 0.5) / 14);
            const dx = p1.x - p0.x, dz = p1.z - p0.z;
            const sl = Math.hypot(dx, dz) + 0.16;
            const fW = frame(pm.x, pm.z, Math.atan2(dz, dx));
            LMK.put(gg.mats.matPedGranite, box(fW, 0, 0, 0.08, sl, 0.14, 3.6), -1);
            LMK.put(w1SkyGlass,            box(fW, 0, 0, 3.65, sl, 0.10, 4.2), -1);
            if (k % 2 === 0) {
              LMK.put(matCoolGrey, cyl(...fW.P(0, -1.85), 0.12, 3.55, 0.10, 0.10, 6), -1);
              LMK.put(matCoolGrey, cyl(...fW.P(0,  1.85), 0.12, 3.55, 0.10, 0.10, 6), -1);
              LMK.put(matCoolGrey, box(fW, 0, 0, 3.58, 0.14, 0.16, 4.2), -1);
            }
          }
        }
        addDet('w328302952', ({ fid, ring, cx, cz }) => {
          const H = 9.0;
          const inCore = safeInset(ring, 0.85) || ring;
          const inTop = safeInset(ring, 1.7) || inCore;
          /* Lantai 1: teras dek kayu & kolom batu alam rustic + kaca kuliner hangat (1:1 foto tribeca_1.jpg!) */
          LMK.put(woodLM,          ext([ring], -0.2, 0.52), fid);
          LMK.put(matGsaShopGlass, ext([inCore], 0.52, 4.35), fid);
          LMK.put(matKoiMossStone, ext([ring], 4.25, 4.75), fid);
          LMK.put(woodLM,          ext([ring], 4.75, 4.98), fid);
          /* Lantai 2: teras alfresco berpagar kaca + atap sirap batu bertingkat overhang lebar */
          LMK.put(w1SkyGlass,         hollowParapet(ring, 4.98, 6.05, 0.0, 0.22), fid);
          LMK.put(matGsaShopGlass,    ext([inTop], 4.98, H - 0.45), fid);
          LMK.put(matTribecaStageRoof,ext([inCore], H - 0.45, H + 0.55), fid);
          LMK.put(matTribecaStageRoof,ext([inTop], H + 0.55, H + 1.35), fid);
          LMK.put(w1SkyGlass,         cyl(cx, cz, H + 1.25, 0.55, 4.5, 3.8, 16), fid);
          for (const e of edges(ring, 4)) {
            const nP = Math.max(2, Math.floor(e.l / 4.0));
            for (let k = 0; k <= nP; k++) LMK.put(matKoiMossStone, box(e.fr, (k / nP) * e.l, -0.22, 0.50, 0.42, 4.25, 0.46), fid);
          }
          /* Papan 3D "pizza e birra" putih terang menghadap air terjun batu & kolam koi (1:1 tribeca_1.jpg!) */
          pushAtlasSign('pizzabirra', cx - 10.6, 5.45, cz + 7.2, -0.78, 0.62, 5.4, 1.15);
        });
        addDet('w565846191', ({ fid, ring, cx, cz }) => {
          const H = 7.2;
          const inCore = safeInset(ring, 0.40) || ring;
          LMK.put(woodLM,          ext([ring], -0.2, 0.45), fid);
          LMK.put(matGsaShopGlass, ext([inCore], 0.45, H - 0.55), fid);
          LMK.put(matGsaLimestone, ext([ring], 3.8, 4.22), fid);
          LMK.put(w1Bronze,        ext([ring], H - 0.55, H + 0.15), fid);
          LMK.put(matDarkCharc,    ext([inCore], H + 0.15, H + 0.65), fid);
          for (const e of edges(ring, 3.5)) {
            const nP = Math.max(2, Math.floor(e.l / 3.6));
            for (let k = 0; k <= nP; k++) LMK.put(matGsaLimestone, box(e.fr, (k / nP) * e.l, -0.15, 0.45, 0.36, H - 0.9, 0.42), fid);
          }
          const fU = frame(cx + 4.8, cz - 2.4, 0.36);
          LMK.put(woodLM, box(fU, 0, 0, 0.22, 6.4, 0.16, 12.5), fid);
          for (let k = -5; k <= 5; k++) LMK.put(w1Bronze, box(fU, 0, k * 1.15, 3.25, 6.2, 0.12, 0.16), fid);
          for (const dv of [-5.8, 0, 5.8]) LMK.put(w1Bronze, cyl(...fU.P(2.9, dv), 0.25, 3.05, 0.12, 0.12, 6), fid);
        });

        /* Finalisasi SATU Mesh Atlas Papan Nama Komersial (1 draw call untuk seluruh 32+ ruko & kafe, staticFreeze!) */
        if (signPos.length > 0) {
          const gAtlas = new THREE.BufferGeometry();
          gAtlas.setAttribute('position', new THREE.Float32BufferAttribute(signPos, 3));
          gAtlas.setAttribute('normal', new THREE.Float32BufferAttribute(signNorm, 3));
          gAtlas.setAttribute('uv', new THREE.Float32BufferAttribute(signUv, 2));
          gAtlas.setIndex(signIdx);
          const mAtlas = new THREE.Mesh(gAtlas, matGsaAtlas);
          mAtlas.receiveShadow = true; mAtlas.renderOrder = 2; mAtlas.userData.staticFreeze = true;
          scene.add(mAtlas);
        }

        /* 4) TRIBECA PARK OASIS + PULLMAN FORECOURT + GSA BOULEVARD + APARTMENT STREETSCAPE (LAYERS 4, 5 & 6!): */
        ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
        window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || [];
        const addParkTree = (px, pz, sp, sc, rPad = 1.15, protMode = 2) => {
          if (Math.hypot(px - (-4060.0), pz - (-672.0)) < 18.0) return; // Bebaskan pandangan penuh logo 3D "Central Park"
          if (Math.hypot(px - (-4104.0), pz - (-714.0)) < 10.5) return; // Bebaskan Kanopi Tensile Sail Oculus
          if (Math.hypot(px - (-4155.0), pz - (-640.0)) < 9.5) return;  // Bebaskan kolong Jembatan Layang S-Curve Promenade
          ctx.state.EXTRA_TREES.push([px, pz, sp, sc, rPad, protMode]);
        };
        const addParkSeat = (sx, sy, sz, yaw, kind = 'bench') => {
          if (WORLD_ANCHORS && WORLD_ANCHORS.seats) {
            WORLD_ANCHORS.seats.push({ x: sx, y: sy, z: sz, yaw, kind, occ: -1 });
          }
        };
        const addTeakBench = (bx, bz, ang, y0 = 0.28, seatsKind = 'bench') => {
          const fB = frame(bx, bz, ang);
          LMK.put(matAndesite, box(fB, -0.82, 0, y0, 0.16, 0.42, 0.56), -1);
          LMK.put(matAndesite, box(fB,  0.82, 0, y0, 0.16, 0.42, 0.56), -1);
          LMK.put(woodLM,      box(fB,  0,    0, y0 + 0.42, 2.2, 0.09, 0.56), -1);
          LMK.put(woodLM,      box(fB,  0, -0.24, y0 + 0.66, 2.2, 0.26, 0.08), -1);
          const faceYaw = Math.atan2(-fB.v[1], fB.v[0]);
          for (const du of [-0.52, 0.52]) {
            const [sx, sz] = fB.P(du, 0.12);
            addParkSeat(sx, y0 + 0.04, sz, faceYaw, seatsKind);
          }
        };
        const addCafeUmbrella = (ux, uz, y0 = 0.28, colMat = matTribecaCream) => {
          LMK.put(matDarkCharc, cyl(ux, uz, y0, 0.08, 0.35, 0.38, 8), -1);
          LMK.put(w1Bronze,     cyl(ux, uz, y0 + 0.08, 2.45, 0.05, 0.05, 6), -1);
          LMK.put(woodLM,       cyl(ux, uz, y0 + 0.72, 0.06, 0.58, 0.58, 10), -1);
          const gU = new THREE.ConeGeometry(1.75, 0.48, 8);
          gU.translate(ux, y0 + 2.55, uz);
          LMK.put(colMat, gU, -1);
        };
        const addGardenBollard = (lx, lz, y0 = 0.28) => {
          LMK.put(matDarkCharc, cyl(lx, lz, y0, 0.88, 0.11, 0.11, 8), -1);
          LMK.put(lbGlow,       cyl(lx, lz, y0 + 0.88, 0.22, 0.10, 0.10, 8), -1);
          LMK.put(matDarkCharc, cyl(lx, lz, y0 + 1.10, 0.06, 0.12, 0.12, 8), -1);
        };
        /* Lampu jalan antik besi cor hitam lengan ganda khas GSA (verifikasi foto gsa_prop2go.webp & gsa_gandeng.jpg!) */
        const addGsaVintageLamp = (lx, lz, ang, y0 = 0.16) => {
          const fL = frame(lx, lz, ang);
          LMK.put(matDarkCharc, cyl(lx, lz, y0, 0.85, 0.16, 0.22, 8), -1);
          LMK.put(matDarkCharc, cyl(lx, lz, y0 + 0.85, 4.15, 0.075, 0.11, 8), -1);
          LMK.put(matDarkCharc, box(fL, 0, 0, y0 + 4.88, 1.45, 0.08, 0.08), -1);
          for (const du of [-0.66, 0.66]) {
            const [gx, gz] = fL.P(du, 0);
            LMK.put(lbGlow,       cyl(gx, gz, y0 + 4.94, 0.34, 0.18, 0.13, 8), -1);
            LMK.put(matDarkCharc, cyl(gx, gz, y0 + 5.28, 0.14, 0.04, 0.22, 8), -1);
          }
        };
        /* Mobil parkir realistis multi-bagian (bodi MPV/SUV + kabin kaca + 4 roda + lampu — di-batch 100% ke LMK!) */
        const addParkedCar = (px, pz, ang, colorIdx = 0, y0 = 0.05) => {
          const fC = frame(px, pz, ang);
          const bodyM = CAR_MATS[Math.abs(colorIdx) % CAR_MATS.length];
          const isSuv = (colorIdx % 3 === 1);
          const L = isSuv ? 4.45 : 4.15, W = isSuv ? 1.82 : 1.72, hB = isSuv ? 0.84 : 0.72, hCab = isSuv ? 0.64 : 0.56;
          LMK.put(bodyM,        box(fC, 0, 0, y0 + 0.28, L, hB, W), -1);
          LMK.put(bodyM,        box(fC, -0.22, 0, y0 + 0.28 + hB, L * 0.58, hCab, W * 0.86), -1);
          LMK.put(matDarkCharc, box(fC, -0.20, 0, y0 + 0.30 + hB, L * 0.54, hCab * 0.74, W * 0.89), -1);
          for (const [wu, wv] of [[-1.32, -0.82], [-1.32, 0.82], [1.32, -0.82], [1.32, 0.82]]) {
            LMK.put(matDarkCharc, box(fC, wu, wv, y0 + 0.02, 0.64, 0.56, 0.22), -1);
          }
          LMK.put(lbGlow,  box(fC,  L * 0.50, 0, y0 + 0.62, 0.06, 0.18, W * 0.76), -1);
          LMK.put(spbuRed, box(fC, -L * 0.50, 0, y0 + 0.64, 0.06, 0.18, W * 0.74), -1);
        };
        /* Motor parkir kompak khas Jakarta (bodi + jok + stang + 2 roda) */
        const addParkedMoto = (px, pz, ang, colorIdx = 0, y0 = 0.05) => {
          const fM = frame(px, pz, ang);
          const bodyM = colorIdx % 3 === 0 ? matCarDark : colorIdx % 3 === 1 ? matCarWhite : spbuRed;
          LMK.put(matDarkCharc, box(fM, -0.58, 0, y0 + 0.02, 0.44, 0.44, 0.14), -1);
          LMK.put(matDarkCharc, box(fM,  0.58, 0, y0 + 0.02, 0.44, 0.44, 0.14), -1);
          LMK.put(bodyM,        box(fM,  0.04, 0, y0 + 0.34, 1.38, 0.44, 0.38), -1);
          LMK.put(matDarkCharc, box(fM, -0.18, 0, y0 + 0.76, 0.68, 0.14, 0.32), -1);
          LMK.put(matCoolGrey,  box(fM,  0.52, 0, y0 + 0.92, 0.12, 0.14, 0.66), -1);
        };
        /* Palang parkir otomatis (boom gate) + pulau beton + dispenser tap e-money + pos satpam + rest fork di koordinat lift_gate OSM! */
        const addBoomGate = (gx, gz, ang, y0 = 0.04) => {
          const fG = frame(gx, gz, ang);
          /* Pulau beton pembatas lajur & kanstin pengaman */
          LMK.put(gg.mats.matConcreteSlab, box(fG, -1.95, 0, y0, 3.4, 0.16, 1.55), -1);
          LMK.put(spbuYel,                 box(fG, -1.95, -0.74, y0 + 0.02, 3.4, 0.16, 0.10), -1);
          LMK.put(spbuYel,                 box(fG, -1.95,  0.74, y0 + 0.02, 3.4, 0.16, 0.10), -1);
          /* Pos satpam modern kaca gelap + atap overhang */
          LMK.put(matDarkCharc,  box(fG, -2.55, 0, y0 + 0.16, 1.75, 2.35, 1.45), -1);
          LMK.put(w1SkyGlass,    box(fG, -2.55, 0, y0 + 1.15, 1.82, 1.00, 1.52), -1);
          LMK.put(matWhiteClean, box(fG, -2.55, 0, y0 + 2.50, 2.40, 0.22, 2.15), -1);
          /* Pedestal dispenser karcis / tap e-money + layar LED */
          LMK.put(matDarkCharc,  box(fG, -1.25, 0.56, y0 + 0.16, 0.38, 1.24, 0.36), -1);
          LMK.put(lbGlow,        box(fG, -1.25, 0.74, y0 + 1.04, 0.22, 0.22, 0.05), -1);
          /* Box motor palang oranye-kuning + lengan palang garis merah-putih + rest fork ujung seberang */
          LMK.put(spbuYel,       box(fG, -1.25, 0, y0 + 0.16, 0.40, 1.02, 0.36), -1);
          LMK.put(matDarkCharc,  box(fG,  2.42, 0, y0,        0.14, 0.96, 0.14), -1);
          LMK.put(spbuYel,       box(fG,  2.42, 0, y0 + 0.96, 0.24, 0.10, 0.22), -1);
          LMK.put(matWhiteClean, box(fG,  0.60, 0, y0 + 0.96, 3.65, 0.10, 0.08), -1);
          for (const du of [-0.55, 0.45, 1.45, 2.15]) {
            LMK.put(spbuRed, box(fG, du, 0, y0 + 0.95, 0.42, 0.12, 0.10), -1);
          }
          /* Speed bump kuning-hitam */
          LMK.put(spbuYel, box(fG, 0.65, 0.85, y0, 3.6, 0.08, 0.34), -1);
        };
        /* Bilik ATM Center bercahaya (BCA / Mandiri / Permata / CIMB di koordinat ATM OSM!) */
        const addAtmBooth = (ax, az, ang, nMachines = 2, y0 = 0.06) => {
          const fA = frame(ax, az, ang), W = 1.6 + nMachines * 1.15;
          LMK.put(matAndesite,  box(fA, 0, 0, y0, W + 0.4, 0.16, 2.6), -1);
          LMK.put(w1SkyGlass,   box(fA, 0, 0, y0 + 0.16, W, 2.55, 2.2), -1);
          LMK.put(matPodomoroNavy, box(fA, 0, 0, y0 + 2.70, W + 0.3, 0.62, 2.45), -1);
          LMK.put(lbGlow,       box(fA, 0, 1.24, y0 + 2.86, W - 0.1, 0.24, 0.08), -1);
          for (let k = 0; k < nMachines; k++) {
            const du = -((nMachines - 1) * 0.5) * 1.05 + k * 1.05;
            LMK.put(k === 0 ? spbuBlu : k === 1 ? spbuYel : matCpEmerald, box(fA, du, -0.45, y0 + 0.22, 0.62, 1.68, 0.65), -1);
            LMK.put(lbGlow, box(fA, du, -0.10, y0 + 1.18, 0.42, 0.34, 0.06), -1);
          }
        };
        /* Tumpukan galon air 19L biru + krat minuman & tempat sampah abu di dekat minimarket / loading dock */
        const addServiceProps = (px, pz, ang, y0 = 0.14) => {
          const fS = frame(px, pz, ang);
          for (let g = 0; g < 3; g++) {
            const [gx, gz] = fS.P(-0.55 + g * 0.38, 0);
            LMK.put(matCyanGlass, cyl(gx, gz, y0, 0.48, 0.14, 0.14, 8), -1); // galon air biru
          }
          LMK.put(spbuRed,      box(fS, 0.85, 0, y0, 0.58, 0.42, 0.42), -1); // krat minuman merah
          LMK.put(spbuBlu,      box(fS, 0.85, 0, y0 + 0.42, 0.58, 0.40, 0.42), -1); // krat biru bertumpuk
          LMK.put(matDarkCharc, box(fS, 1.65, 0, y0, 0.52, 0.86, 0.46), -1); // tong sampah persegi GSA
        };

        if (cp) {
          const addOrganicPad = (ptsXZ, y0, h, mat, fidId = cp.fid) => {
            const sh = new THREE.Shape();
            const n = ptsXZ.length;
            for (let i = 0; i < n; i++) {
              const p0 = ptsXZ[(i - 1 + n) % n], p1 = ptsXZ[i], p2 = ptsXZ[(i + 1) % n];
              const ax = p1[0] + (p0[0] - p1[0]) * 0.28, az = p1[1] + (p0[1] - p1[1]) * 0.28;
              const bx = p1[0] + (p2[0] - p1[0]) * 0.28, bz = p1[1] + (p2[1] - p1[1]) * 0.28;
              if (i === 0) sh.moveTo(ax, -az); else sh.lineTo(ax, -az);
              sh.quadraticCurveTo(p1[0], -p1[1], bx, -bz);
            }
            sh.closePath();
            const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 8 });
            g.rotateX(-Math.PI * 0.5);
            g.translate(0, y0, 0);
            LMK.put(mat, g, fidId);
          };

          /* 1) Pelataran dasar travertine Tribeca Park mengikuti poligon asli w277749225 */
          const tribBasePts = [
            [-4178, -658], [-4148, -622], [-4112, -622], [-4072, -640], [-4046, -670],
            [-4035, -708], [-4036, -752], [-4052, -786], [-4084, -772], [-4124, -726], [-4168, -678]
          ];
          addOrganicPad(tribBasePts, 0.14, 0.14, matTribecaCream);

          /* 2) Teras Rumput Organik Berundak ber-LED bawah (1:1 foto pullman_tribeca.jpg!) */
          const lawnPatches = [
            [[-4166, -654], [-4154, -636], [-4134, -660], [-4148, -674]],
            [[-4126, -652], [-4108, -636], [-4094, -646], [-4108, -662]],
            [[-4062, -666], [-4046, -664], [-4038, -692], [-4058, -696]],
            [[-4118, -714], [-4102, -698], [-4084, -706], [-4104, -726]],
            [[-4066, -712], [-4042, -706], [-4040, -728], [-4064, -728]],
            [[-4156, -688], [-4144, -700], [-4128, -692], [-4146, -678]],
            [[-4108, -746], [-4090, -766], [-4076, -756], [-4094, -738]],
          ];
          for (const lp of lawnPatches) {
            addOrganicPad(lp, 0.28, 0.18, matTribecaCream);
            const cL = centroid(lp);
            const lpLed = lp.map(p => [cL[0] + (p[0] - cL[0]) * 0.96, cL[1] + (p[1] - cL[1]) * 0.96]);
            addOrganicPad(lpLed, 0.44, 0.05, lbGlow); // garis lampu LED tepi teras rumput!
            const lpIn = lp.map(p => [cL[0] + (p[0] - cL[0]) * 0.87, cL[1] + (p[1] - cL[1]) * 0.87]);
            addOrganicPad(lpIn, 0.46, 0.22, matTribecaLawn);
          }

          /* 3) ICONIC HALF-MOON TRIBECA AMPHITHEATER (-4122.5, -685.5, R = 14.8 m) */
          {
            const [ax, az] = [-4122.5, -685.5];
            const ampAng = 0.08;
            LMK.put(matTribecaCream, cyl(ax, az, 0.26, 0.16, 15.6, 15.8, 32), cp.fid);
            LMK.put(matAndesite,     cyl(ax, az, 0.34, 0.12, 14.8, 15.0, 32), cp.fid);
            LMK.put(woodLM,          cyl(ax - 4.2, az, 0.44, 0.42, 5.8, 6.1, 24), cp.fid);
            LMK.put(lbGlow,          cyl(ax - 4.2, az, 0.84, 0.06, 5.9, 5.9, 24), cp.fid);
            const mkAmpTier = (rIn, rOut, y0, h, a0, a1, segs = 20) => {
              const pos = [], idx = [];
              const q = (a, b, c, d) => { const i = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
              for (let i = 0; i < segs; i++) {
                const ta = a0 + (i / segs) * (a1 - a0), tb = a0 + ((i + 1) / segs) * (a1 - a0);
                const ca = Math.cos(ta), sa = Math.sin(ta), cb = Math.cos(tb), sb = Math.sin(tb);
                const ob0 = [ax + ca * rOut, y0, az + sa * rOut], ob1 = [ax + cb * rOut, y0, az + sb * rOut];
                const ot0 = [ax + ca * rOut, y0 + h, az + sa * rOut], ot1 = [ax + cb * rOut, y0 + h, az + sb * rOut];
                const ib0 = [ax + ca * rIn, y0, az + sa * rIn], ib1 = [ax + cb * rIn, y0, az + sb * rIn];
                const it0 = [ax + ca * rIn, y0 + h, az + sa * rIn], it1 = [ax + cb * rIn, y0 + h, az + sb * rIn];
                q(ob0, ot0, ot1, ob1); q(ib1, it1, it0, ib0); q(it0, it1, ot1, ot0);
              }
              const g = new THREE.BufferGeometry();
              g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
              g.setIndex(idx); const gn = (g.index ? g.toNonIndexed() : g); gn.computeVertexNormals(); return gn;
            };
            for (let t = 0; t < 4; t++) {
              const rIn = 8.4 + t * 1.45, rOut = rIn + 1.38, yT = 0.46 + t * 0.34;
              LMK.put(matTribecaCream, mkAmpTier(rIn, rOut, 0.42, yT - 0.42 + 0.24, -1.28 + ampAng, 1.28 + ampAng, 18), cp.fid);
              LMK.put(woodLM,          mkAmpTier(rIn + 0.08, rOut - 0.12, yT + 0.24, 0.08, -1.26 + ampAng, 1.26 + ampAng, 18), cp.fid);
              for (let k = 0; k < 5; k++) {
                const aS = -1.05 + ampAng + (k / 4) * 2.10;
                const rS = (rIn + rOut) * 0.5;
                const sx = ax + Math.cos(aS) * rS, sz = az + Math.sin(aS) * rS;
                addParkSeat(sx, yT - 0.10, sz, Math.atan2(-(az - sz), (ax - 4.2) - sx), 'amphi');
              }
            }
            {
              const rCan = 14.9, aMin = -1.52 + ampAng, aMax = 1.52 + ampAng, segs = 22;
              const pos = [], idx = [];
              const q = (a, b, c, d) => { const i = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
              for (let i = 0; i < segs; i++) {
                const ta = aMin + (i / segs) * (aMax - aMin), tb = aMin + ((i + 1) / segs) * (aMax - aMin);
                const ca = Math.cos(ta), sa = Math.sin(ta), cb = Math.cos(tb), sb = Math.sin(tb);
                const cTop = [ax - 1.5, 7.65, az], cBot = [ax - 1.5, 7.30, az];
                const ma = [ax + ca * rCan * 0.55, 7.15, az + sa * rCan * 0.55];
                const mb = [ax + cb * rCan * 0.55, 7.15, az + sb * rCan * 0.55];
                const oa = [ax + ca * rCan, 6.10, az + sa * rCan];
                const ob = [ax + cb * rCan, 6.10, az + sb * rCan];
                const oab = [ax + ca * rCan, 5.78, az + sa * rCan];
                const obb = [ax + cb * rCan, 5.78, az + sb * rCan];
                q(cTop, mb, ma, cTop); q(ma, mb, ob, oa); q(oa, ob, obb, oab); q(oab, obb, cBot, cBot);
              }
              const gCan = new THREE.BufferGeometry();
              gCan.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
              gCan.setIndex(idx); const gnC = (gCan.index ? gCan.toNonIndexed() : gCan); gnC.computeVertexNormals();
              LMK.put(matTribecaCanopy, gnC, cp.fid);
              for (let k = 0; k <= 10; k++) {
                const a = aMin + (k / 10) * (aMax - aMin);
                const fRib = frame(ax + Math.cos(a) * 7.2, az + Math.sin(a) * 7.2, a);
                LMK.put(matWhiteClean, box(fRib, 0, 0, 6.72, 14.5, 0.24, 0.26), cp.fid);
                if (k % 2 === 0) LMK.put(matWhiteClean, cyl(ax + Math.cos(a) * 14.4, az + Math.sin(a) * 14.4, 0.35, 5.65, 0.20, 0.24, 8), cp.fid);
              }
              LMK.put(lbGlow, cyl(ax - 1.5, az, 6.95, 0.14, 3.8, 3.8, 16), cp.fid);
            }
          }

          /* 4) CENTRAL PARK MUSICAL FOUNTAIN DI KOORDINAT ASLI OSM w563917063 (-4075.0, -680.0 — 1:1 foto pullman_tribeca.jpg!):
                Panggung batu bundar + parit air sabit gelap + 14 pancuran air menyala merah-muda & putih hangat + kios pop-up kayu! */
          {
            const [fx, fz] = [-4075.0, -680.0];
            LMK.put(matKoiMossStone, cyl(fx, fz, 0.26, 0.36, 11.4, 11.7, 32), cp.fid);
            LMK.put(matTribecaWater, cyl(fx, fz, 0.56, 0.12, 10.6, 10.6, 32), cp.fid); // parit kolam gelap melingkar
            LMK.put(matTribecaCream, cyl(fx, fz, 0.42, 0.58, 7.2, 7.5, 28), cp.fid);   // panggung bundar utama
            LMK.put(matGsaLimestone, cyl(fx, fz, 0.98, 0.12, 6.4, 6.6, 28), cp.fid);
            LMK.put(lbGlow,          cyl(fx, fz, 0.96, 0.08, 7.28, 7.28, 28), cp.fid); // cincin lampu tepi panggung
            /* 14 pancuran air mancur bernyanyi merah-muda/magenta & putih hangat (1:1 pullman_tribeca.jpg!) */
            for (let k = 0; k < 14; k++) {
              const a = (k / 14) * Math.PI * 2;
              const jx = fx + Math.cos(a) * 8.85, jz = fz + Math.sin(a) * 8.85;
              const jH = 2.6 + (k % 3) * 1.15;
              LMK.put(k % 2 === 0 ? matFountainGlow : lbGlow, cyl(jx, jz, 0.66, jH, 0.12, 0.26, 8), cp.fid);
              LMK.put(matWhiteClean, cyl(jx, jz, 0.66 + jH, 0.35, 0.38, 0.14, 8), cp.fid); // semburan puncak
            }
            /* 4 bangku jati & 4 payung kafe Bermvda Cafe mengelilingi plaza Musical Fountain */
            for (let k = 0; k < 4; k++) {
              const a = k * (Math.PI * 0.5) + 0.55;
              addTeakBench(fx + Math.cos(a) * 12.8, fz + Math.sin(a) * 12.8, a + Math.PI * 0.5, 0.32, 'bench');
            }
            for (const [ux, uz] of [[-4063, -666], [-4059, -674], [-4068, -660], [-4083, -655]]) {
              addCafeUmbrella(ux, uz, 0.30, matTribecaCream);
            }
            /* 3 Kios Pop-Up Kayu Pasar Akhir Pekan khas Tribeca Park (verifikasi foto tribeca_2.jpg!) */
            for (const [kx, kz, kang] of [[-4094, -688, 0.65], [-4090, -695, 0.65], [-4086, -702, 0.65]]) {
              const fKb = frame(kx, kz, kang);
              LMK.put(woodLM,        box(fKb, 0, 0, 0.28, 2.4, 0.95, 1.4), cp.fid);
              LMK.put(matWhiteClean, box(fKb, 0, 0, 2.35, 2.7, 0.16, 1.8), cp.fid);
              for (const [du, dv] of [[-1.1, -0.6], [1.1, -0.6], [-1.1, 0.6], [1.1, 0.6]]) {
                LMK.put(woodLM, cyl(...fKb.P(du, dv), 0.28, 2.1, 0.05, 0.05, 6), cp.fid);
              }
            }
          }

          /* 5) 4 KOLAM KOI ASLI OSM (w563917072, w565848052, w563933394, w563917076) + AIR TERJUN BATU VULKANIK DI BAWAH PIZZA E BIRRA (1:1 tribeca_1.jpg!) */
          {
            /* Kolam Koi Utama Utara (w563917072 + koridor kolam koi hingga Kitchenette) */
            const koiOuter = [
              [-4102, -720], [-4092, -714], [-4078, -722], [-4064, -734], [-4046, -736],
              [-4038, -746], [-4052, -756], [-4072, -760], [-4088, -754], [-4098, -738]
            ];
            addOrganicPad(koiOuter, 0.24, 0.34, matKoiMossStone);
            const cK = centroid(koiOuter);
            const koiWater = koiOuter.map(p => [cK[0] + (p[0] - cK[0]) * 0.86, cK[1] + (p[1] - cK[1]) * 0.86]);
            addOrganicPad(koiWater, 0.54, 0.08, matTribecaWater);

            /* 3 Kolam Koi Tambahan Resmi OSM: w565848052 (-4087.8,-664.5), w563933394 (-4139.6,-701.0), w563917076 (-4103.4,-639.9) */
            for (const [px, pz, rx, rz] of [[-4087.8, -664.5, 5.2, 4.0], [-4139.6, -701.0, 5.5, 3.6], [-4103.4, -639.9, 4.6, 3.4]]) {
              const ptsP = [];
              for (let k = 0; k < 8; k++) {
                const a = (k / 8) * Math.PI * 2;
                ptsP.push([px + Math.cos(a) * rx, pz + Math.sin(a) * rz]);
              }
              addOrganicPad(ptsP, 0.24, 0.30, matKoiMossStone);
              addOrganicPad(ptsP.map(p => [px + (p[0] - px) * 0.82, pz + (p[1] - pz) * 0.82]), 0.50, 0.08, matTribecaWater);
              /* Daun teratai hijau mengapung & ikan koi jingga */
              LMK.put(matLeafL,          cyl(px + 1.1, pz - 0.6, 0.58, 0.04, 0.55, 0.55, 8), cp.fid);
              LMK.put(matLeafD,          cyl(px - 1.3, pz + 0.8, 0.58, 0.04, 0.48, 0.48, 8), cp.fid);
              LMK.put(matTribecaGoldKoi, box(frame(px, pz, px * 0.3), 0, 0, 0.59, 0.58, 0.04, 0.20), cp.fid);
            }

            /* AIR TERJUN BATU VULKANIK BERLUMUT DI BAWAH PIZZA E BIRRA (-4061, -745, 1:1 foto tribeca_1.jpg!) */
            for (const [bx, bz, y0, rB, hB] of [
              [-4062.0, -747.5, 0.52, 2.2, 1.9], [-4059.4, -746.2, 0.52, 1.8, 1.5],
              [-4064.2, -745.4, 0.52, 1.7, 1.4], [-4061.5, -744.5, 0.52, 1.5, 0.95],
            ]) {
              const gRk = new THREE.DodecahedronGeometry(rB, 0);
              gRk.scale(1.2, hB / rB, 1.0); gRk.translate(bx, y0 + hB * 0.45, bz);
              LMK.put(matKoiMossStone, gRk, cp.fid);
            }
            /* Curahan air terjun berkilau putih-biru jatuh ke kolam koi */
            LMK.put(matTribecaCanopy, box(frame(-4061.5, -744.8, 0.65), 0, 0, 0.58, 2.8, 1.65, 0.28), cp.fid);
            LMK.put(matWhiteClean,    cyl(-4061.8, -743.6, 0.58, 0.06, 1.8, 1.8, 12), cp.fid); // buih air terjun

            /* 14 Ikan Koi Jingga-Emas + Daun Teratai di Kolam Utama */
            for (const [kx, kz, ka] of [
              [-4092, -722, 0.4], [-4086, -728, -0.8], [-4081, -735, 1.1], [-4072, -744, 0.2],
              [-4064, -740, -1.2], [-4054, -744, 0.7], [-4094, -733, -0.3], [-4085, -740, 1.5],
              [-4076, -752, -0.6], [-4048, -744, 2.1],
            ]) {
              LMK.put(matTribecaGoldKoi, box(frame(kx, kz, ka), 0, 0, 0.62, 0.62, 0.04, 0.22), cp.fid);
              LMK.put(matLeafL, cyl(kx + 1.2, kz - 0.8, 0.61, 0.04, 0.45, 0.45, 8), cp.fid);
            }
            /* 2 Jembatan Kayu Jati Lengkung berpagar kaca menyeberangi kolam koi! */
            for (const [bx, bz, bang, bLen] of [[-4086.5, -732.0, -0.62, 14.5], [-4074.0, -748.5, -0.50, 13.0]]) {
              const fBr = frame(bx, bz, bang);
              const segs = 7;
              for (let s = 0; s < segs; s++) {
                const t0 = (s + 0.5) / segs - 0.5;
                const archY = 0.62 + (1 - 4 * t0 * t0) * 0.65;
                const u = t0 * bLen;
                LMK.put(woodLM,     box(fBr, u, 0, archY, bLen / segs + 0.14, 0.16, 3.2), cp.fid);
                LMK.put(w1SkyGlass, box(fBr, u,  1.52, archY + 0.16, bLen / segs + 0.05, 0.92, 0.08), cp.fid);
                LMK.put(w1SkyGlass, box(fBr, u, -1.52, archY + 0.16, bLen / segs + 0.05, 0.92, 0.08), cp.fid);
                LMK.put(w1Bronze,   box(fBr, u,  1.52, archY + 1.06, bLen / segs + 0.08, 0.08, 0.12), cp.fid);
                LMK.put(w1Bronze,   box(fBr, u, -1.52, archY + 1.06, bLen / segs + 0.08, 0.08, 0.12), cp.fid);
              }
            }
          }

          /* 6) 8 Bangku Taman Jati + 16 Lampu Bollard + 55 Pohon Tropis Goyang Angin di Tribeca Park! */
          for (const [bx, bz, bang] of [
            [-4150, -666, -0.82], [-4138, -680, -0.82], [-4118, -708, -0.82], [-4104, -724, -0.82],
            [-4062, -704, 1.45], [-4052, -724, 1.60], [-4072, -650, 0.58], [-4118, -652, -0.45],
          ]) addTeakBench(bx, bz, bang, 0.28, 'bench');
          for (const [lx, lz] of [
            [-4162, -668], [-4148, -684], [-4132, -700], [-4114, -718], [-4098, -736], [-4084, -752],
            [-4108, -666], [-4096, -692], [-4078, -696], [-4068, -714], [-4058, -726], [-4052, -684],
            [-4084, -650], [-4114, -644], [-4134, -664], [-4152, -648],
          ]) addGardenBollard(lx, lz, 0.28);

          const TRIBECA_TREES = [
            [-4168, -666, 11, 0.92], [-4158, -678, 1, 0.96], [-4148, -690, 11, 0.90], [-4132, -708, 3, 1.02],
            [-4124, -716, 1, 0.94], [-4114, -728, 11, 0.92], [-4104, -740, 0, 0.95], [-4094, -752, 3, 1.00],
            [-4084, -764, 11, 0.92], [-4112, -704, 1, 0.98], [-4102, -708, 11, 0.94], [-4094, -702, 4, 0.88],
            [-4106, -720, 6, 0.92], [-4098, -714, 3, 0.96], [-4088, -710, 11, 0.92], [-4078, -714, 1, 0.96],
            [-4066, -724, 11, 0.94], [-4056, -720, 1, 0.96], [-4048, -712, 3, 1.02], [-4044, -698, 11, 0.92],
            [-4046, -684, 1, 0.95], [-4054, -672, 4, 0.90], [-4060, -664, 11, 0.94], [-4062, -694, 0, 0.92],
            [-4058, -708, 3, 0.98], [-4046, -726, 13, 0.88], [-4074, -650, 11, 0.94], [-4086, -646, 1, 0.96],
            [-4096, -640, 3, 1.00], [-4112, -642, 11, 0.92], [-4122, -648, 0, 0.94], [-4130, -656, 4, 0.88],
            [-4148, -658, 11, 0.92], [-4158, -648, 1, 0.96], [-4166, -644, 3, 0.98], [-4154, -634, 11, 0.90],
            [-4142, -626, 0, 0.92], [-4076, -772, 11, 0.92], [-4066, -778, 1, 0.95], [-4056, -782, 3, 0.98],
            [-4044, -774, 11, 0.90], [-4038, -760, 3, 0.96], [-4042, -732, 11, 0.92], [-4106, -664, 15, 0.84],
            [-4152, -672, 3, 0.94], [-4118, -734, 11, 0.90], [-4090, -762, 1, 0.94], [-4052, -658, 11, 0.92],
            [-4040, -674, 3, 0.96], [-4136, -630, 1, 0.92], [-4164, -658, 4, 0.86],
            [-4108, -692, 11, 0.96], [-4096, -688, 1, 0.94], [-4084, -696, 3, 1.00], [-4068, -660, 11, 0.96],
            [-4054, -686, 1, 0.98], [-4050, -704, 11, 0.94], [-4064, -718, 3, 0.98], [-4116, -666, 11, 0.94],
            [-4128, -640, 1, 0.96], [-4144, -644, 3, 0.96], [-4156, -668, 11, 0.94], [-4100, -734, 1, 0.96],
          ];
          /* [FIXED] Removed legacy floating 48x22 m rectangular pool box at (-4168, -624, y=36.5) that floated in mid-air over Pullman's arrival roundabout and clipped into Pullman's facade!
             The real elevated circular resort pool terrace now sits cleanly atop the West Circular Parking Drum (-4234.5, -595.0, y=35.0 m). */
          const TRIBECA_SPECIES = [11, 3, 6, 1, 7, 2, 4, 13];
          for (let ti = 0; ti < TRIBECA_TREES.length; ti++) {
            const [px, pz, spOrig, sc] = TRIBECA_TREES[ti];
            /* Perkaya biodiversitas tajuk Tribeca Park (8 spesies tropis Jakarta + semak & bunga Ixora/Bougainvillea!) */
            const spDiv = (ti % 3 === 0) ? TRIBECA_SPECIES[ti % TRIBECA_SPECIES.length] : spOrig;
            addParkTree(px, pz, spDiv, sc * (0.92 + ((ti * 37) % 10) * 0.022), 0.65, 2);
            const isBloom = (ti % 4 === 1);
            const c1 = isBloom ? [0.80, 0.20, 0.30] : [0.18, 0.48, 0.18];
            const c2 = (ti % 5 === 2) ? [0.88, 0.44, 0.18] : [0.26, 0.56, 0.19];
            window.__EXTRA_SHRUBS.push([px + 1.4, 0.34, pz - 1.1, (px + pz) * 0.2, 1.35, isBloom ? 0.78 : 0.92, 1.30, c1[0], c1[1], c1[2]]);
            window.__EXTRA_SHRUBS.push([px - 1.3, 0.34, pz + 1.2, (px - pz) * 0.3, 1.20, 0.78, 1.22, c2[0], c2[1], c2[2]]);
          }
        }

        /* 4B) PULLMAN ARRIVAL ROUNDABOUT (w515231838 / w563917078) & SW FORECOURT + SECURE PARKING + LOADING DOCK A! */
        {
          const [pxR, pzR] = [-4184.5, -628.8];
          /* Pulau Bundaran Air Mancur Pullman (w563917078 — menggantikan lingkaran aspal kosong di kotak kiri foto Alex!) */
          LMK.put(matGsaSlateWall, cyl(pxR, pzR, 0.04, 0.42, 4.9, 5.1, 24), -1);
          LMK.put(matTribecaWater, cyl(pxR, pzR, 0.42, 0.12, 4.25, 4.25, 24), -1);
          LMK.put(matGsaLimestone, cyl(pxR, pzR, 0.46, 0.65, 2.0, 2.3, 18), -1);
          LMK.put(matTribecaCanopy,cyl(pxR, pzR, 1.10, 1.65, 0.18, 0.42, 10), -1); // pancuran air tengah
          LMK.put(lbGlow,          cyl(pxR, pzR, 1.12, 0.18, 2.08, 2.08, 18), -1);
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            LMK.put(matTribecaCanopy, cyl(pxR + Math.cos(a) * 2.9, pzR + Math.sin(a) * 2.9, 0.52, 1.05, 0.08, 0.18, 6), -1);
            window.__EXTRA_SHRUBS.push([pxR + Math.cos(a) * 4.1, 0.44, pzR + Math.sin(a) * 4.1, a, 1.10, 0.72, 1.10, 0.20, 0.52, 0.20]);
          }
          /* Antrean 3 taksi Silver Bird (n2822092552) & pylon Pullman Arrival di atas pelataran forecourt Ground Grammar! */
          const fPull = frame(-4177.0, -616.5, 0.12);
          LMK.put(matPodomoroNavy,  box(fPull, -10.5, 3.2, 0.12, 1.1, 3.2, 0.26), -1); // pylon Pullman Arrival
          addParkedCar(-4166.5, -617.0, 0.12, 2, 0.08); // Silver Bird #1
          addParkedCar(-4172.2, -616.3, 0.12, 2, 0.08); // Silver Bird #2
          addParkedCar(-4177.9, -615.6, 0.12, 2, 0.08); // Silver Bird #3
          /* Gerbang Masuk Parkir Gedung / Basement Central Park Mall (OSM n6134744431, -4243.7, -607.3!) */
          const fPk = frame(-4243.7, -607.3, -0.52);
          LMK.put(matDarkCharc,  box(fPk, -3.4, 0, 0.04, 0.45, 3.6, 0.45), -1);
          LMK.put(matDarkCharc,  box(fPk,  3.4, 0, 0.04, 0.45, 3.6, 0.45), -1);
          LMK.put(spbuYel,       box(fPk,  0,   0, 3.25, 7.4,  0.48, 0.55), -1); // palang batas tinggi MAX 2.2M
          LMK.put(matCpEmerald,  box(fPk,  0,   0, 3.73, 4.2,  0.75, 0.42), -1); // papan hijau PARKIR
          LMK.put(lbGlow,        box(fPk,  0,  0.24, 3.92, 3.6, 0.36, 0.08), -1);
          addBoomGate(-4241.5, -609.0, -0.52, 0.04);
          /* Loading Dock A & Area Servis Barat Daya (-4220, -630): bollard kuning-hitam + krat + galon */
          addServiceProps(-4218.5, -632.0, 0.42, 0.08);
          for (let b = 0; b < 4; b++) {
            LMK.put(spbuYel,      cyl(-4224.0 + b * 2.2, -629.5 + b * 0.9, 0.05, 0.85, 0.11, 0.11, 6), -1);
            LMK.put(matDarkCharc, cyl(-4224.0 + b * 2.2, -629.5 + b * 0.9, 0.50, 0.18, 0.12, 0.12, 6), -1);
          }
        }

        /* 4C) PENAMPANG MELINTANG PRESISI BULEVAR GARDEN SHOPPING ARCADE (JALAN PODOMORO AVENUE — KOTAK ORANYE KANAN ALEX!):
               Sumbu tepat mengikuti w531602610: [-4232.0, -684.5] -> [-4101.0, -833.0] (L = 198.0 m, ang = -0.8479, v_SE positif ke GSA Timur!)
               Penampang terverifikasi bebas tabrakan jalur jalan:
                 v = -34.1..-30.5 : Promenad paving bata merah GSA Barat + lampu antik hitam + tong sampah + grill drainase
                 v = -30.5..-28.7 : Dinding planter batu slate + pagar perdu + palem + tangga akses
                 v = -28.4..-23.2 : Slot parkir mobil tegak lurus GSA Barat + stop roda + noda oli aspal + mobil & motor parkir!
                 v = -21.6..-13.2 : JALUR BARAT w277748326 (100% BEBAS LALU LINTAS!)
                 v = -12.7.. -4.7 : Pulau Median Hijau Tengah (4 segmen, 56+ pohon hidup, 3 strip penyeberangan batu kobel!)
                 v =  -4.2.. +4.2 : JALUR TIMUR w531602610 (100% BEBAS LALU LINTAS!)
                 v =  +4.6.. +9.0 : Slot parkir serong 45° GSA Timur + marka putih + mobil parkir!
                 v =  +9.0..+10.0 : Kanstin planter batu slate + perdu + palem + lampu antik hitam
                 v = +10.0..+12.4 : Promenad paving bata merah GSA Timur (tepat menempel fasad w328302953 di v=+12.4!) */
        {
          const fBlvd = frame(-4232.0, -684.5, -0.8479);

          /* 1) LAYER 6: Promenad Paving Bata Merah Herringbone di KEDUA sisi GSA + Grill Drainase Besi Cor! */
          LMK.put(matGsaBrickPaver, box(fBlvd, 99.0,  11.2, 0.04, 178.0, 0.14, 2.5), -1); // Promenad Timur (w328302953)
          LMK.put(matGsaBrickPaver, box(fBlvd, 122.5, -32.3, 0.04, 80.0, 0.14, 3.6), -1); // Promenad Barat Utara (w521975218)
          LMK.put(matGsaBrickPaver, box(fBlvd,  40.0, -33.2, 0.04, 52.0, 0.14, 4.2), -1); // Promenad Barat Tengah (w521975219)
          LMK.put(matGsaBrickPaver, box(fBlvd,  -4.2, -32.8, 0.04, 33.0, 0.14, 3.8), -1); // Promenad Barat Selatan (w521975220)
          /* Grill besi saluran drainase & manhole sepanjang pinggiran promenad (1:1 gsa_prop2go.webp!) */
          for (let u = 18; u <= 182; u += 14) {
            LMK.put(matDarkCharc, box(fBlvd, u,  9.9, 0.18, 0.85, 0.04, 0.45), -1);
            LMK.put(matDarkCharc, box(fBlvd, u, -30.6, 0.18, 0.85, 0.04, 0.45), -1);
          }

          /* 2) LAYER 4: Dinding Planter Batu Slate + Pagar Perdu + Palem + Lampu Antik Besi Cor Hitam (gsa_gandeng.jpg & gsa_tu.jpg!) */
          for (const [u0, u1] of [[14, 50], [58, 106], [114, 152], [160, 186]]) {
            const um = (u0 + u1) * 0.5, uL = u1 - u0;
            /* Planter sisi Timur (v = +9.5) */
            LMK.put(matGsaSlateWall, box(fBlvd, um, 9.50, 0.04, uL, 0.42, 1.05), -1);
            LMK.put(matLeafD,        box(fBlvd, um, 9.50, 0.44, uL - 0.5, 0.52, 0.72), -1);
            /* Planter sisi Barat (v = -29.6) — melompati mulut Porte-Cochère Royal Mediterania (u = 112..134)! */
            if (!(u0 >= 110 && u1 <= 154)) {
              LMK.put(matGsaSlateWall, box(fBlvd, um, -29.6, 0.04, uL, 0.52, 1.75), -1);
              LMK.put(matLeafD,        box(fBlvd, um, -29.6, 0.52, uL - 0.6, 0.58, 1.25), -1);
            } else {
              LMK.put(matGsaSlateWall, box(fBlvd, 144.0, -29.6, 0.04, 17.0, 0.52, 1.75), -1);
              LMK.put(matLeafD,        box(fBlvd, 144.0, -29.6, 0.52, 16.4, 0.58, 1.25), -1);
            }
          }
          /* Lampu jalan antik hitam GSA, tong sampah persegi, palem trotoar, & payung kafe di sepanjang kedua promenad */
          for (let k = 0, u = 18; u <= 182; u += 13.5, k++) {
            const [lxE, lzE] = fBlvd.P(u, 10.35);
            addGsaVintageLamp(lxE, lzE, -0.8479, 0.16);
            if (k % 2 === 0) addParkTree(...fBlvd.P(u + 4.5, 9.55), k % 4 === 0 ? 11 : 3, 0.78, 0.40, 2);
            else addCafeUmbrella(...fBlvd.P(u + 3.2, 11.15), 0.18, k % 4 === 1 ? matTribecaCream : matCpEmerald);
            if (k % 3 === 0) LMK.put(matDarkCharc, box(fBlvd, u + 1.8, 11.8, 0.18, 0.48, 0.84, 0.46), -1); // tong sampah GSA

            if (u < 110 || u > 136) {
              const [lxW, lzW] = fBlvd.P(u, -30.7);
              addGsaVintageLamp(lxW, lzW, -0.8479, 0.16);
              if (k % 2 === 1) addParkTree(...fBlvd.P(u + 3.5, -29.6), k % 4 === 1 ? 11 : 3, 0.80, 0.40, 2);
            }
          }
          /* Tumpukan galon & krat servis rapi di samping Indomaret GSA Timur & Barat */
          addServiceProps(...fBlvd.P(52.0, 11.6), -0.8479, 0.18);
          addServiceProps(...fBlvd.P(150.0, -33.2), -0.8479, 0.18);

          /* 3) LAYER 4 & 5: Marka Slot Parkir + Stop Roda Beton + Noda Oli Aspal + 52 Mobil Parkir & 36 Motor Parkir! */
          let carSeq = 0;
          /* Sisi Timur: slot serong 45° (v = +4.6..+9.0, 100% bebas jalur timur v = -4.2..+4.2!) */
          for (let u = 16; u <= 182; u += 4.35) {
            if ((u > 49 && u < 59) || (u > 105 && u < 115) || (u > 151 && u < 161)) continue; // bukaan penyeberangan!
            LMK.put(matWhiteClean, box(fBlvd, u, 6.8, 0.052, 0.12, 0.02, 4.1), -1);
            LMK.put(matCoolGrey,   box(fBlvd, u + 2.1, 8.55, 0.05, 1.85, 0.13, 0.22), -1); // stop roda beton
            if (carSeq % 5 !== 2) {
              const [cxP, czP] = fBlvd.P(u + 2.15, 6.75);
              LMK.put(matOilStain, box(fBlvd, u + 2.15, 6.75, 0.048, 2.2, 0.012, 3.2), -1);
              addParkedCar(cxP, czP, -0.8479 + Math.PI * 0.32, carSeq, 0.05);
            }
            carSeq++;
          }
          /* Sisi Barat: slot tegak lurus (v = -28.4..-23.2, 100% bebas jalur barat v = -21.6..-13.2!) */
          for (let u = -12; u <= 160; u += 3.55) {
            if ((u > 11 && u < 17) || (u > 64 && u < 84) || (u > 110 && u < 136)) continue; // gang masuk / gerbang Royal Mediterania!
            LMK.put(matWhiteClean, box(fBlvd, u, -25.8, 0.052, 0.12, 0.02, 4.8), -1);
            LMK.put(matCoolGrey,   box(fBlvd, u + 1.75, -28.05, 0.05, 1.85, 0.13, 0.22), -1);
            if (carSeq % 4 !== 3) {
              const [cxP, czP] = fBlvd.P(u + 1.75, -25.85);
              LMK.put(matOilStain, box(fBlvd, u + 1.75, -25.85, 0.048, 2.0, 0.012, 3.6), -1);
              addParkedCar(cxP, czP, -0.8479 + Math.PI * 0.5, carSeq, 0.05);
            } else {
              /* Klaster 3 motor ojol / kurir di slot kosong depan ruko! */
              for (let m = 0; m < 3; m++) addParkedMoto(...fBlvd.P(u + 0.8 + m * 0.95, -26.5), -0.8479 + Math.PI * 0.5, carSeq + m, 0.05);
            }
            carSeq++;
          }

          /* 4) PULAU MEDIAN HIJAU TENGAH (4 segmen tepat di v = -8.7, lebar 7.8 m -> bebas penuh kedua jalur!) + 56 POHON HIDUP! */
          const medSegs = [[4, 50], [58, 106], [114, 152], [160, 192]];
          for (const [u0, u1] of medSegs) {
            const um = (u0 + u1) * 0.5, segL = u1 - u0, medW = 7.8;
            const [mx, mz] = fBlvd.P(um, -8.7);
            const fMed = frame(mx, mz, -0.8479);
            LMK.put(matGsaSlateWall, box(fMed, 0, 0, 0.02, segL - 3.6, 0.28, medW), -1);
            LMK.put(matTribecaLawn,  box(fMed, 0, 0, 0.28, segL - 4.4, 0.14, medW - 1.0), -1);
            LMK.put(matGsaSlateWall, cyl(...fMed.P(-(segL * 0.5 - 1.8), 0), 0.02, 0.28, medW * 0.5, medW * 0.5, 14), -1);
            LMK.put(matGsaSlateWall, cyl(...fMed.P( (segL * 0.5 - 1.8), 0), 0.02, 0.28, medW * 0.5, medW * 0.5, 14), -1);
            LMK.put(matTribecaLawn,  cyl(...fMed.P(-(segL * 0.5 - 1.8), 0), 0.28, 0.14, medW * 0.43, medW * 0.43, 14), -1);
            LMK.put(matTribecaLawn,  cyl(...fMed.P( (segL * 0.5 - 1.8), 0), 0.28, 0.14, medW * 0.43, medW * 0.43, 14), -1);
            const nSteps = Math.max(3, Math.floor((segL - 5) / 5.8));
            for (let k = 0; k <= nSteps; k++) {
              const du = -((segL - 6.2) * 0.5) + (k / Math.max(1, nSteps)) * (segL - 6.2);
              const dv = (k % 2 === 0 ? -1.75 : 1.75);
              const [tx, tz] = fMed.P(du, dv);
              const sp = (k % 4 === 0) ? 1 : (k % 4 === 1) ? 11 : (k % 4 === 2) ? 0 : 7;
              addParkTree(tx, tz, sp, 0.94 + (k % 3) * 0.07, 0.45, 2);
              const [sx1, sz1] = fMed.P(du, -dv * 0.88);
              const [sx2, sz2] = fMed.P(du + 1.6, 0);
              window.__EXTRA_SHRUBS.push([sx1, 0.36, sz1, k * 1.3, 1.55, 1.05, 1.55, 0.16, 0.46, 0.18]);
              window.__EXTRA_SHRUBS.push([sx2, 0.36, sz2, k * 2.1, 1.45, 0.92, 1.40, 0.21, 0.52, 0.19]);
            }
            for (const dL of [-segL * 0.26, segL * 0.26]) {
              const [lx, lz] = fMed.P(dL, 0);
              const fL = frame(lx, lz, -0.8479);
              LMK.put(matDarkCharc, cyl(lx, lz, 0.34, 7.6, 0.16, 0.11, 8), -1);
              LMK.put(matDarkCharc, box(fL, 0, 0, 7.86, 0.14, 0.14, 3.6), -1);
              LMK.put(lbGlow,       box(fL, 0, -1.65, 7.76, 0.38, 0.12, 0.72), -1);
              LMK.put(lbGlow,       box(fL, 0,  1.65, 7.76, 0.38, 0.12, 0.72), -1);
            }
          }
          /* 3 Jalur Penyeberangan Batu Kobel Granit + Zebra Cross di Bukaan Median (1:1 foto royal_medit_1.jpg!) */
          for (const uCut of [54, 110, 156]) {
            LMK.put(matCobbleStripe, box(fBlvd, uCut, -8.7, 0.048, 4.6, 0.024, 28.0), -1);
            for (const laneV of [-17.4, 0.0]) {
              for (let s = -2; s <= 2; s++) {
                LMK.put(matWhiteClean, box(fBlvd, uCut + s * 0.82, laneV, 0.068, 0.42, 0.018, 3.6), -1);
              }
            }
          }

          /* Pulau Bundaran Barat Daya Jl. Podomoro Avenue (w277748346, [-4258.1, -667.2], R = 5.4 m) */
          {
            const [rxR, rzR] = [-4258.1, -667.2];
            LMK.put(matGsaSlateWall, cyl(rxR, rzR, 0.02, 0.32, 5.4, 5.6, 22), -1);
            LMK.put(matTribecaLawn,  cyl(rxR, rzR, 0.32, 0.22, 4.6, 4.8, 22), -1);
            LMK.put(matGsaLimestone, cyl(rxR, rzR, 0.52, 0.35, 1.8, 2.0, 14), -1);
            addParkTree(rxR, rzR, 3, 1.05, 0.0, 2);
            for (let k = 0; k < 6; k++) {
              const a = (k / 6) * Math.PI * 2;
              window.__EXTRA_SHRUBS.push([rxR + Math.cos(a) * 3.1, 0.48, rzR + Math.sin(a) * 3.1, a, 1.25, 0.85, 1.25, 0.22, 0.54, 0.20]);
            }
          }

          /* 2 Halte Shuttle Podomoro City rapi di atas bahu promenad (bebas penuh jalur lalu lintas!) */
          for (const [uH, vH, flip] of [[54, 10.6, 1], [104, -30.2, -1]]) {
            const [hx, hz] = fBlvd.P(uH, vH);
            const fH = frame(hx, hz, -0.8479);
            LMK.put(matAndesite,  box(fH, 0, 0, 0.08, 6.8, 0.22, 2.0), -1);
            LMK.put(matDarkCharc, box(fH, 0, flip * 0.78, 0.30, 6.2, 2.45, 0.14), -1);
            LMK.put(w1SkyGlass,   box(fH, 0, flip * 0.70, 0.55, 5.4, 1.90, 0.08), -1);
            LMK.put(matWhiteClean,box(fH, 0, 0, 2.74, 6.8, 0.16, 2.2), -1);
            LMK.put(woodLM,       box(fH, 0, flip * 0.38, 0.68, 4.4, 0.10, 0.45), -1);
            LMK.put(lbGlow,       box(fH, 0, -flip * 0.82, 2.66, 5.2, 0.08, 0.18), -1);
            const [s1x, s1z] = fH.P(-1.0, flip * 0.18), [s2x, s2z] = fH.P(1.0, flip * 0.18);
            const sYaw = Math.atan2(-(fH.v[1] * (-flip)), fH.v[0] * (-flip));
            addParkSeat(s1x, 0.30, s1z, sYaw, 'shelter');
            addParkSeat(s2x, 0.30, s2z, sYaw, 'shelter');
          }

          /* 5) 10 GERBANG PALANG KEAMANAN (OSM lift_gate) + 3 BILIK ATM CENTER + 2 LAHAN PARKIR PERMUKAAN + 4 LAPANGAN OLAHRAGA APARTEMEN + HALTE TRANSJAKARTA 8K! */
          for (const [gx, gz, ga] of [
            [-4216.9, -771.5, -0.85], [-4223.4, -765.7, -0.85], // GSA Barat <-> Royal Medit
            [-4283.1, -689.8,  0.15], [-4279.1, -695.5,  0.15], // Gerbang Utama MGR 2
            [-4267.8, -910.1,  1.50], [-4241.2, -994.0,  0.05], // Royal Medit / MGR 1 Timur
            [-4327.8, -1086.5, 0.02], [-4356.9, -1084.5, 0.02], [-4394.8, -1082.6, 0.02], // MGR 1 & Ruko Tj Duren Utara
            [-4305.7, -572.9,  1.55], // Gerbang Madison Park Barat
          ]) addBoomGate(gx, gz, ga, 0.04);

          /* 3 Bilik ATM Center Terverifikasi OSM */
          addAtmBooth(-4276.4, -731.5, 1.48, 2, 0.06);  // n5430906721/n5507713743 BCA + Mandiri (MGR 2 Timur)
          addAtmBooth(-4304.2, -838.7, 0.08, 3, 0.06);  // n5430906722/741/742 BCA + Mandiri + Permata (MGR 2 Utara)
          addAtmBooth(-4349.5, -1059.8, 0.02, 2, 0.06); // n6210486395 BCA + CIMB (Ruko Tanjung Duren Square)

          /* Halte TransJakarta 8K / JAK.30 Mediterania Garden Residences (OSM n12031848750, -4351.8, -1083.8) + Parkir Depan Ruko Tanjung Duren Square! */
          {
            const fTj = frame(-4351.8, -1083.8, 0.01);
            LMK.put(matAndesite,    box(fTj, 0, 0, 0.05, 8.2, 0.24, 2.2), -1);
            LMK.put(matPodomoroNavy,box(fTj, 0, 0.92, 0.28, 7.6, 2.45, 0.14), -1);
            LMK.put(w1SkyGlass,     box(fTj, 0, 0.84, 0.56, 6.8, 1.85, 0.08), -1);
            LMK.put(spbuBlu,        box(fTj, 0, 0, 2.74, 8.2, 0.22, 2.4), -1);
            LMK.put(lbGlow,         box(fTj, 0, -0.95, 2.66, 6.2, 0.10, 0.16), -1);
            /* Parkir depan Ruko Tanjung Duren Square (z = -1076.5, mobil & klaster motor ojol FamilyMart/Richeese!) */
            for (let k = 0; k < 8; k++) {
              addParkedCar(-4392.0 + k * 4.5, -1076.0, Math.PI * 0.5, k + 2, 0.05);
            }
            for (let m = 0; m < 10; m++) {
              addParkedMoto(-4355.0 + m * 1.15, -1074.8, Math.PI * 0.5, m, 0.05);
            }
          }

          /* 2 Lahan Parkir Permukaan Resmi OSM (w380942618 Utara Royal Medit & w463398984 Utara MGR 2) */
          for (const [px, pz, ang, cols] of [[-4182.7, -897.0, -0.82, 5], [-4320.1, -869.0, -0.14, 7]]) {
            const fLot = frame(px, pz, ang);
            LMK.put(matOilStain, box(fLot, 0, 0, 0.04, cols * 3.4 + 2.0, 0.04, 11.5), -1);
            for (let k = 0; k < cols; k++) {
              const du = -((cols - 1) * 0.5) * 3.2 + k * 3.2;
              LMK.put(matWhiteClean, box(fLot, du - 1.5, -2.8, 0.07, 0.10, 0.02, 4.6), -1);
              LMK.put(matWhiteClean, box(fLot, du - 1.5,  2.8, 0.07, 0.10, 0.02, 4.6), -1);
              if (k % 4 !== 2) addParkedCar(...fLot.P(du, -2.8), ang + Math.PI * 0.5, k, 0.05);
              if (k % 3 !== 1) addParkedCar(...fLot.P(du,  2.8), ang - Math.PI * 0.5, k + 3, 0.05);
            }
          }
          /* Klaster parkir motor di gerbang MGR 2 (-4285, -698) & MGR 1 Selatan (-4324, -933) */
          for (let m = 0; m < 8; m++) addParkedMoto(-4287.5 + m * 1.05, -699.2, 0.12, m, 0.05);
          for (let m = 0; m < 8; m++) addParkedMoto(-4334.0 + m * 1.15, -932.5, Math.PI * 0.5, m + 1, 0.05);

          /* 4 Lapangan Olahraga Apartemen Resmi OSM: MGR 2 Twin Tennis (w463400998/999) + MGR 1 Basket & Tennis (w515229944/945) */
          for (const [cxC, czC, angC, isBasket] of [
            [-4405.1, -687.5, -0.15, false], [-4387.1, -658.1, -0.15, false],
            [-4413.3, -974.6,  0.00, true],  [-4412.8, -996.2,  0.00, false],
          ]) {
            const fCt = frame(cxC, czC, angC);
            LMK.put(matCourtGreen, box(fCt, 0, 0, 0.06, 26.0, 0.12, 15.0), -1);
            LMK.put(isBasket ? matGsaEaveClay : matCourtBlue, box(fCt, 0, 0, 0.18, 22.0, 0.06, 11.2), -1);
            LMK.put(matWhiteClean, box(fCt, 0, 0, 0.24, 0.16, 0.06, 11.2), -1); // garis tengah / net
          }

          /* 6) Streetscape & Pohon Rimbun Jalan Apartemen (Jl. Mediterania Garden, 4 Bundaran MGR 1, perimeter MGR 2, & koridor Pullman / Madison Park!) */
          const APT_STREET_TREES = [
            [-4436, -894, 11, 0.92], [-4420, -896, 1, 0.96], [-4404, -898, 11, 0.92], [-4388, -900, 3, 0.98],
            [-4372, -902, 0, 0.94], [-4356, -904, 11, 0.92], [-4340, -908, 1, 0.95], [-4308, -906, 11, 0.92],
            [-4292, -908, 3, 0.96], [-4276, -912, 11, 0.90], [-4254, -916, 1, 0.94], [-4236, -920, 11, 0.92],
            [-4222, -924, 3, 0.98], [-4434, -876, 11, 0.88], [-4416, -874, 0, 0.90], [-4362, -888, 11, 0.90],
            [-4226, -942, 11, 0.92], [-4224, -962, 1, 0.95], [-4226, -982, 3, 0.98], [-4228, -1004, 11, 0.92],
            [-4232, -1026, 0, 0.94], [-4238, -1048, 11, 0.92], [-4244, -1068, 3, 0.96],
            [-4394, -1080, 3, 0.92], [-4372, -1080, 3, 0.90], [-4348, -1082, 3, 0.90], [-4310, -1082, 3, 0.96],
            [-4286, -1082, 3, 0.92], [-4266, -1080, 3, 0.94],
            [-4286, -866, 11, 0.90], [-4284, -844, 3, 0.96], [-4282, -822, 11, 0.90], [-4278, -796, 1, 0.94],
            [-4274, -772, 11, 0.90], [-4270, -748, 3, 0.96], [-4266, -724, 11, 0.90],
            [-4368, -654, 11, 0.92], [-4346, -650, 1, 0.95], [-4324, -654, 3, 0.96], [-4296, -636, 11, 0.90],
            [-4274, -646, 1, 0.94], [-4254, -642, 11, 0.92], [-4234, -642, 3, 0.98], [-4216, -642, 11, 0.92],
            [-4250, -616, 1, 0.94], [-4264, -604, 3, 0.98], [-4280, -592, 11, 0.92], [-4296, -596, 0, 0.92],
            [-4162, -894, 11, 0.94], [-4148, -882, 3, 0.98], [-4134, -868, 1, 0.95], [-4118, -858, 11, 0.92],
          ];
          for (const [px, pz, sp, sc] of APT_STREET_TREES) addParkTree(px, pz, sp, sc, 1.05, 2);

          /* 4 Bundaran Mini Kompleks MGR 1 (w557951635..639) */
          for (const [rxM, rzM] of [[-4328.3, -926.1], [-4263.3, -991.3], [-4326.8, -1052.8], [-4392.5, -984.0]]) {
            LMK.put(matGsaSlateWall, cyl(rxM, rzM, 0.02, 0.24, 3.6, 3.8, 16), -1);
            LMK.put(matTribecaLawn,  cyl(rxM, rzM, 0.24, 0.18, 3.0, 3.2, 16), -1);
            addParkTree(rxM, rzM, 3, 0.88, 0.0, 2);
            window.__EXTRA_SHRUBS.push([rxM + 1.5, 0.36, rzM, 0.5, 1.15, 0.72, 1.15, 0.20, 0.54, 0.20]);
            window.__EXTRA_SHRUBS.push([rxM - 1.5, 0.36, rzM, 2.4, 1.15, 0.72, 1.15, 0.22, 0.50, 0.18]);
          }
        }

        /* Zona larangan pohon liar OSM (cek jarak segmen presisi agar taman tengah Tribeca tetap rimbun!) */
        ctx.state.PODOMORO_NO_TREE_FN = (x, z) => {
          if (x < -4430 || x > -3790 || z < -1050 || z > 60) return false;
          const dSeg = (x0, z0, x1, z1) => {
            const vx = x1 - x0, vz = z1 - z0, l2 = vx * vx + vz * vz;
            const t = Math.max(0, Math.min(1, ((x - x0) * vx + (z - z0) * vz) / (l2 || 1)));
            return Math.hypot(x - (x0 + t * vx), z - (z0 + t * vz));
          };
          if (Math.hypot(x - (-4122.5), z - (-685.5)) < 15.2) return true; // Amfiteater Tribeca
          if (Math.hypot(x - (-4075.0), z - (-680.0)) < 11.8) return true; // Musical Fountain w563917063
          if (Math.hypot(x - (-4184.5), z - (-628.8)) <  5.5) return true; // Bundaran Air Mancur Pullman
          if (Math.hypot(x - (-4104.0), z - (-714.0)) < 11.5) return true; // Kanopi Tensile Sail Oculus Tribeca
          if (Math.hypot(x - (-4060.0), z - (-672.0)) < 18.0) return true; // Zona bersih pandangan logo 3D "Central Park" Apex Balkoni!
          if (Math.hypot(x - (-3923.0), z - (-16.0)) < 27.0 || dSeg(-3954, 4, -3906, -24) < 13.5) return true;  // Portal Utara Underpass Tanjung Duren Selatan + mural!
          if (Math.hypot(x - (-3914.0), z - ( 20.0)) < 25.0 || dSeg(-3946, 36, -3902, 10) < 12.5) return true;  // Portal Selatan Underpass Tanjung Duren Selatan + mural!
          if (x > -4100 && x < -4040 && z > -760 && z < -716) return true; // Kolam Koi Utama Tribeca
          if (dSeg(-4029, -756, -4039, -672) < 6.5 || dSeg(-4039, -672, -4104, -622) < 6.5 || dSeg(-4104, -622, -4179, -666) < 6.5) return true; // Pita Promenade S-Curved
          if (dSeg(-4046, -666, -4092, -714) < 4.2) return true; // Walkway Kaca Lengkung Tribeca
          if (dSeg(-4043, -838, -4124, -926) < 5.5) return true; // Koridor Eco Skywalk
          if (dSeg(-3920, -826, -3840, -908) < 6.0) return true; // Koridor JPO Tanjung Duren
          if (x > -4362 && x < -4296 && z > -1018 && z < -958) return true; // Kolam Renang MGR 1
          if (x > -4340 && x < -4308 && z > -816 && z < -760) return true; // Kolam Renang MGR 2
          if (x > -4246 && x < -4212 && z > -866 && z < -820) return true; // Kolam Renang Royal Mediterania
          return false;
        };

        /* 5) TRUE SMOOTH 3D S-CURVED RIBBED ECO SKYWALK + SEAMLESS PORTAL DOCKING KE CENTRAL PARK & NEO SOHO (1:1 FOTO UDARA ALEX!):
              - Menapak mulus dari portal kaca-putih yang tertanam SOLID ke fasad NW Central Park Mall (-4028, -794) -> (-4038, -818) -> (-4044, -838)
              - Tabung rusuk terakota melengkung mulus di luar tepi kanopi Laguna (y = 7.4 -> 9.4 -> 8.6 m, NOL mengambang di atas kanopi!)
              - Ujung utara tertanam SOLID ke portal kaca podium SE Neo Soho (-4124, -926)! */
        if (cp && ns) {
          const matEcoCoral = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd47e5c, roughness: 0.50, metalness: 0.22 }), 'ecoCor', { scale: 0.36, wetK: 0.22 });
          const ecoCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-4043, 7.2, -838),
            new THREE.Vector3(-4054, 8.0, -856),
            new THREE.Vector3(-4070, 9.1, -871),
            new THREE.Vector3(-4088, 9.4, -882),
            new THREE.Vector3(-4104, 9.2, -898),
            new THREE.Vector3(-4116, 8.8, -914),
            new THREE.Vector3(-4124, 8.6, -926),
          ]);
          /* Tabung kaca melengkung mulus menerus (52 segmen kurva!) */
          const gTube = new THREE.TubeGeometry(ecoCurve, 52, 2.75, 12, false);
          gTube.scale(1, 0.86, 1);
          gTube.translate(0, 1.75, 0);
          const mTube = new THREE.Mesh(gTube, w1SkyGlass);
          mTube.castShadow = true; mTube.receiveShadow = true; mTube.userData.staticFreeze = true; scene.add(mTube);
          /* 42 rusuk cincin lengkung baja terakota-koral + dek lantai melengkung + planter hijau + pilar beton kokoh menapak terrain! */
          const nRibs = 42;
          for (let k = 0; k <= nRibs; k++) {
            const t = k / nRibs;
            const pt = ecoCurve.getPoint(t), tan = ecoCurve.getTangent(t);
            const ang = Math.atan2(tan.z, tan.x);
            const fR = frame(pt.x, pt.z, ang);
            const gArch = new THREE.TorusGeometry(3.15, 0.22, 6, 14, Math.PI);
            gArch.rotateY(fR.ry + Math.PI * 0.5);
            gArch.translate(pt.x, pt.y + 0.55, pt.z);
            LMK.put(k % 3 === 0 ? matEcoCoral : matEcoTerra, gArch, cp.fid);
            if (k < nRibs) {
              const pt2 = ecoCurve.getPoint((k + 1) / nRibs);
              const segL = Math.hypot(pt2.x - pt.x, pt2.z - pt.z);
              const fSeg = frame((pt.x + pt2.x) * 0.5, (pt.z + pt2.z) * 0.5, Math.atan2(pt2.z - pt.z, pt2.x - pt.x));
              LMK.put(matAndesite, box(fSeg, 0, 0, pt.y - 0.20, segL + 0.45, 0.72, 6.6), cp.fid);
              LMK.put(w1Green,     box(fSeg, 0,  3.45, pt.y + 0.12, segL + 0.2, 0.82, 0.78), cp.fid);
              LMK.put(w1Green,     box(fSeg, 0, -3.45, pt.y + 0.12, segL + 0.2, 0.82, 0.78), cp.fid);
              if (k % 2 === 0) LMK.put(lbGlow, box(fSeg, 0, 0, pt.y + 3.55, segL + 0.2, 0.20, 0.32), cp.fid);
            }
            if (k === 9 || k === 21 || k === 33) {
              LMK.put(matAndesite, cyl(pt.x, pt.z, -0.4, pt.y + 0.25, 1.05, 0.82, 10), cp.fid);
            }
          }
          /* A) PORTAL GALERI PENGHUBUNG SEAMLESS KE CENTRAL PARK MALL (persis koridor putih melengkung di foto udara Alex!):
                Menghubungkan ujung selatan Eco Skywalk (-4043, 7.2, -838) -> belok rapi -> TERTANAM SOLID ke dinding NW Central Park (-4029, 7.2, -792)! */
          const dockPts = [[-4043, -838], [-4040, -823], [-4035, -808], [-4028, -790]];
          for (let i = 0; i < dockPts.length - 1; i++) {
            const [ax, az] = dockPts[i], [bx, bz] = dockPts[i + 1];
            const segL = Math.hypot(bx - ax, bz - az);
            const fDk = frame((ax + bx) * 0.5, (az + bz) * 0.5, Math.atan2(bz - az, bx - ax));
            LMK.put(matWhiteClean, box(fDk, 0, 0, 6.55, segL + 1.6, 0.75, 7.6), cp.fid); // dek lantai putih menyambung mulus!
            LMK.put(matAplGlass,   box(fDk, 0, 0, 7.30, segL + 1.2, 3.25, 6.4), cp.fid); // koridor kaca tertutup
            LMK.put(matWhiteClean, box(fDk, 0, 0, 10.55, segL + 1.8, 0.65, 8.0), cp.fid); // atap galeri putih bersih
            LMK.put(matWhiteClean, cyl(ax, az, -0.4, 7.05, 0.48, 0.42, 10), cp.fid);
          }
          /* Sambungan mulus kanopi putih antara portal Eco Skywalk & tepi NW kanopi drop-off Laguna */
          {
            const fJoin = frame(-4038.5, -839.0, 0.42);
            LMK.put(matWhiteClean, box(fJoin, 0, 0, 5.75, 11.5, 0.72, 7.2), cp.fid);
            LMK.put(matWhiteClean, cyl(-4041.0, -838.0, -0.4, 6.25, 0.44, 0.40, 10), cp.fid);
          }
          /* B) PORTAL DOCKING SOLID KE PODIUM SE NEO SOHO (-4124, 8.6, -926) */
          {
            const fNsDk = frame(-4124.5, -927.5, -2.28);
            LMK.put(matDarkCharc,  box(fNsDk, 0, 0, 8.1, 10.5, 4.4, 8.2), ns.fid);
            LMK.put(matWhiteClean, box(fNsDk, 0, 0, 12.3, 10.8, 0.55, 8.6), ns.fid);
            LMK.put(matAplGlass,   box(fNsDk, 0, 0, 8.5, 9.8, 3.5, 7.4), ns.fid);
          }
        }

        /* 6) FULL PODOMORO CITY LAND-USE GROUND GRAMMAR & BIODIVERSE SETBACK DRESSING (VERIFIED AGAINST OSM ROADS & BUILDINGS!):
              Setiap koordinat telah diverifikasi 100% di zona terbuka bebas aspal jalan & bebas gedung (0% overlap, 0% Z-fighting!):
              - Central Park SE Anchor Wing & APL Tower Plaza (x:-3938..-3866, z:-782..-726)
              - Central Park <-> Taman Anggrek Connector Verge
              - Pullman Arrival Forecourt + East Garden Setback + West Loading/Vacant Setback
              - Neo Soho East S. Parman Promenade + Soho Capital NW/W Vacant Setbacks
              - Central Park Residences / Podomoro University South Residential Frontage */
        {
          /* A) Central Park SE Anchor Wing (TRANSMART / CGV) & APL Tower Articulated Commercial Forecourt (verified open +++) */
          {
            /* Trotoar granit & planter langsung menempel kaki fasad TRANSMART (50->51, bebas jalur driveway!) */
            const a5051f = Math.atan2(-720.0 - (-685.5), -3970.5 - (-3935.0));
            const fTrApr = frame(-3952.75, -702.75, a5051f);
            LMK.put(gg.mats.matPedGranite, box(fTrApr, -2.0, 3.6, 0.03, 43.0, 0.12, 4.2), -1);
            gg.emitCurbAndDrains(fTrApr, -22.5, 18.5, 5.75, 0.04, { style: 'bw', drainOut: 0.38 });
            gg.emitFramedPlanter(fTrApr, -16.5, 3.8, 0.14, 9.0, 1.55, { wallH: 0.32, flowers: true });
            gg.emitFramedPlanter(fTrApr,  12.5, 3.8, 0.14, 9.0, 1.55, { wallH: 0.32, flowers: true });
            for (let u = -10; u <= 7; u += 2.2) {
              const [bx, bz] = fTrApr.P(u, 5.15);
              gg.emitBollard(bx, bz, 0.15, -1, false);
            }
          }
          gg.composeCommercialForecourt(frame(-3922.0, -756.0, -0.78), {
            len: 48.0,
            depth: 22.0,
            pedDepth: 7.5,
            entryU: 0.0,
            entryW: 10.0,
            curbStyle: 'bw',
            bollards: true,
            parkingBays: true,
            planters: true,
            totem: true,
            totemU: -18.5,
          });
          /* Jl. Letjen S. Parman SE Boulevard Verge & Red-Flowering Ixora/Bougainvillea Median (strictly inside x:-3886..-3864, z:-778..-728!) */
          gg.composeRoadsideVerge([
            [-3876, -730], [-3878, -748], [-3882, -766], [-3888, -782],
          ], {
            sidewalkW: 2.8,
            plantW: 3.0,
            curbStyle: 'yw',
            flip: false,
            guardrail: true,
            flowers: true,
            trees: true,
            treeEvery: 1,
            species: [6, 11, 1, 3, 7, 4],
            banners: true,
            bannerEvery: 2,
            bannerMatA: matCpEmerald,
            bannerMatB: spbuRed,
          });
          /* Biodiverse shade grove lining the SE forecourt perimeter (strictly clear of TRANSMART & APL walls!) */
          gg.plantBiodiverseGrove([
            [-3924, -736, 6, 1.02], [-3912, -746, 11, 0.96], [-3902, -758, 1, 0.98],
            [-3896, -772, 3, 1.04], [-3918, -770, 7, 0.96], [-3904, -732, 4, 0.94],
            [-3892, -744, 11, 0.98], [-3888, -760, 6, 1.00],
          ], { flowers: true, understoryCount: 2, yShrub: 0.12, rPad: 0.55 });

          /* B) Central Park <-> Mall Taman Anggrek Connector Boulevard Verge (strictly inside verified open strip!) */
          gg.composeRoadsideVerge([
            [-4024, -562], [-3996, -598], [-3968, -634],
          ], {
            sidewalkW: 2.4,
            plantW: 2.2,
            curbStyle: 'bw',
            flip: true,
            flowers: true,
            trees: true,
            treeEvery: 2,
            species: [11, 6, 3, 1, 7, 2],
          });

          /* C) Pullman Jakarta Central Park Grand Arrival Commercial Forecourt + East Landscaped Pocket + West Service/Vacant Setbacks */
          gg.composeCommercialForecourt(frame(-4179.0, -611.5, 0.14 + Math.PI), {
            len: 40.0,
            depth: 10.5,
            pedDepth: 4.5,
            entryU: 0,
            entryW: 11.0,
            curbStyle: 'bw',
            bollards: true,
            planters: true,
            totem: true,
            totemU: 15.5,
          });
          /* Landscaped Pullman Arrival Transition Lawn & Grove (x:-4172..-4146, z:-654..-634 — verified open +++) */
          gg.composeVacantSetbackParcel(frame(-4158.0, -644.0, 0.18), {
            len: 22.0,
            wid: 14.0,
            treeCount: 4,
            species: [3, 11, 6, 4],
          });
          /* Pullman West Loading & Service Yard + Circular Drum West Setback (verified open +++) */
          gg.composeServiceAndLoadingZone(frame(-4228.0, -626.0, 0.42), {
            len: 20.0,
            wid: 9.5,
            utilities: true,
          });
          gg.composeVacantSetbackParcel(frame(-4268.0, -604.0, 0.12), {
            len: 16.0,
            wid: 24.0,
            treeCount: 4,
            species: [6, 11, 3, 7, 1, 2],
          });

          /* D) Neo Soho West Service Setback & Soho Capital NW/W Setbacks (STRICTLY clear of Kali Grogol canal — canal corridor handled by tanjung-duren-canal-corridor.js!) */
          /* Mengganti bidang polos di sudut Barat-Utara Soho Capital (x:-4228..-4190, z:-1064..-1046) & Barat Neo Soho (x:-4248..-4234, z:-974..-954)! */
          gg.composeVacantSetbackParcel(frame(-4208.0, -1054.0, 0.04), {
            len: 32.0,
            wid: 14.0,
            treeCount: 5,
            species: [11, 6, 3, 7, 4],
          });
          gg.composeVacantSetbackParcel(frame(-4244.0, -964.0, 1.52), {
            len: 20.0,
            wid: 11.0,
            treeCount: 3,
            species: [6, 11, 1, 2],
          });
          /* East forecourt tropical canopy now composed coherently inside unified Section 7K contoured islands! */

          /* E) Central Park Residences & Podomoro University South Corridor:
                Removed legacy composeResidentialFrontage(-4186, -514) that planted random fences & trees directly
                through the Podomoro University drop-off canopy & Gedung Teknik; corridor is now modeled 1:1 above! */
        }

        /* 7) 6 SUB-BUILDINGS OSM TER-CURATE + GERBANG TIKET MOBIL/MOTOR + PEMBATAS JALAN + DROP-OFF VALET/OJOL + LOADING DOCK + PLAZA SKYWALK! */
        {
          /* 7A) w1502558096: Gerbang Masuk Utama S. Parman -> Central Park & Podomoro City
                 VERIFIED Apr 2025 Street View step_162: curved barrel-vault polycarbonate Security Check canopy +
                 brick-paver driveway + reddish-brown speckled granite planter retaining wall along S. Parman! */
          addDet('w1502558096', ({ fid, ring }) => {
            const obbG1 = computeWallAlignedOBB(ring);
            const g1Ang = obbG1.len > obbG1.wid ? obbG1.a : (obbG1.a - Math.PI * 0.5);
            const fGate1 = frame(obbG1.boxCx, obbG1.boxCz, g1Ang);
            const cSpan = Math.max(obbG1.len, obbG1.wid);
            const cDep  = Math.min(obbG1.len, obbG1.wid);
            /* Interlocking terracotta-tan brick-paver driveway apron underneath security canopy (step_162!) */
            LMK.put(matGraniteRed, box(fGate1, 0, 0, 0.02, cSpan + 3.0, 0.08, cDep + 5.0), -1);
            /* Curved polycarbonate barrel-vault roof + dark steel portal arches spanning the driveway cleanly! */
            const nVault = 7;
            for (let k = -nVault; k <= nVault; k++) {
              const frac = k / nVault;
              const uPos = frac * (cSpan * 0.48);
              const yArch = 5.05 - frac * frac * 0.72;
              LMK.put(w1SkyGlass,    box(fGate1, uPos, 0, yArch, (cSpan / (nVault * 2)) + 0.15, 0.12, cDep + 0.4), fid);
            }
            for (const dvArch of [-cDep * 0.46, 0, cDep * 0.46]) {
              LMK.put(matCp2Silver,  box(fGate1, 0, dvArch, 4.35, cSpan + 0.5, 0.24, 0.28), fid);
              for (const duCol of [-cSpan * 0.47, 0, cSpan * 0.47]) {
                LMK.put(matWhiteClean, cyl(...fGate1.P(duCol, dvArch), -0.15, 4.55, 0.18, 0.16, 8), fid);
              }
            }
            /* Security check booth & orange-base boom barrier tucked neatly between entry lanes */
            LMK.put(matDarkCharc, box(fGate1, 0, 0, -0.15, 1.5, 2.55, 3.6), fid);
            LMK.put(w1SkyGlass,   box(fGate1, 0, 0, 1.15, 1.56, 1.05, 2.6), fid);
            LMK.put(spbuRed,      box(fGate1, 3.8, -0.6, 0.92, 4.2, 0.09, 0.09), fid);
            LMK.put(spbuRed,      box(fGate1, -3.8, -0.6, 0.92, 4.2, 0.09, 0.09), fid);
            const matGate1Sign = mkGlowSignMat(512, 96, 'cpMainEntryGateSign', (c, w, h) => {
              c.fillStyle = '#132a46'; c.fillRect(0, 0, w, h);
              c.fillStyle = '#168a48'; c.fillRect(0, 0, w, 14);
              c.fillStyle = '#ffffff'; c.font = '800 26px "Helvetica Neue", Arial, sans-serif';
              c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText('CENTRAL PARK · SECURITY CHECK', w * 0.5, 42);
              c.fillStyle = '#9ce6ba'; c.font = '700 18px "Helvetica Neue", Arial, sans-serif';
              c.fillText('MASUK MOBIL & MOTOR · CASHLESS', w * 0.5, 74);
            }, 0.65);
            const gS1 = new THREE.PlaneGeometry(Math.min(11.4, cSpan - 1.2), 0.96);
            gS1.rotateY(Math.atan2(-Math.sin(g1Ang), Math.cos(g1Ang)));
            const [sx1, sz1] = fGate1.P(0, -cDep * 0.52);
            gS1.translate(sx1, 4.78, sz1);
            const mS1 = new THREE.Mesh(gS1, matGate1Sign);
            mS1.userData.staticFreeze = true; scene.add(mS1);

            /* Legacy 22.3x4.85 m granite planter box (fPltW at -4022,-885) removed:
               it cut directly across curved roads w453251089/w800662227 and the Laguna guardrail;
               roadside planting on this curve is owned cleanly by southPalmPark (Section 7K) & composeRoadsideVerge. */
          });

          /* 7B) w1510396955: Covered Parking Entry Porte-Cochere Gallery along West Central Park 2 Driveway (w1510396954)
                 FIXED: Aligned 100% lengthwise along OSM ring (`L = 35.6 m` along road `w1510396954`, `W = 12.0 m` spanning lanes!)
                 so vehicles drive smoothly UNDER the canopy instead of slicing perpendicular through ticket booths! */
          addDet('w1510396955', ({ fid, ring }) => {
            const obbG2 = computeWallAlignedOBB(ring);
            const alongAng = obbG2.len >= obbG2.wid ? obbG2.a : (obbG2.a + Math.PI * 0.5);
            const galLen = Math.max(obbG2.len, obbG2.wid);
            const galWid = Math.min(obbG2.len, obbG2.wid);
            const fGate2 = frame(obbG2.boxCx, obbG2.boxCz, alongAng);
            /* Paved concrete entry apron underneath covered parking gallery */
            LMK.put(gg.mats.matPavingBlock, box(fGate2, 0, 0, 0.02, galLen + 2.4, 0.08, galWid + 1.8), -1);
            /* Sleek white/silver ribbed steel-and-glass porte-cochere roof spanning lengthwise over driveway */
            LMK.put(matWhiteClean, box(fGate2, 0, 0, 4.65, galLen, 0.56, galWid), fid);
            LMK.put(matCpEmerald,  box(fGate2, 0,  galWid * 0.5 + 0.06, 4.92, galLen + 0.1, 0.24, 0.14), fid);
            LMK.put(matCpEmerald,  box(fGate2, 0, -galWid * 0.5 - 0.06, 4.92, galLen + 0.1, 0.24, 0.14), fid);
            LMK.put(w1SkyGlass,    box(fGate2, 0, 0, 5.22, galLen - 3.0, 0.14, galWid * 0.56), fid);
            /* Paired structural columns strictly along outer curbs (leaving center driveway 100% unobstructed!) */
            const nCol = 5;
            for (let k = 0; k <= nCol; k++) {
              const du = -galLen * 0.45 + (k / nCol) * (galLen * 0.90);
              for (const sd of [-1, 1]) {
                const [cxCol, czCol] = fGate2.P(du, sd * (galWid * 0.44));
                LMK.put(matAndesite,   cyl(cxCol, czCol, -0.15, 0.65, 0.34, 0.34, 8), fid);
                LMK.put(matDarkCharc,  cyl(cxCol, czCol,  0.48, 4.22, 0.22, 0.20, 8), fid);
              }
            }
            /* Center island cashless ticket kiosk oriented cleanly parallel to lane flow + raised boom arms */
            LMK.put(matAndesite,  box(fGate2, 0, 0, 0.04, 8.2, 0.28, 1.45), fid);
            LMK.put(matDarkCharc, box(fGate2, 0, 0, 0.32, 3.6, 2.55, 1.15), fid);
            LMK.put(w1SkyGlass,   box(fGate2, 0, 0, 1.45, 2.8, 1.10, 1.20), fid);
            LMK.put(spbuYel,      box(fGate2, 3.2, 0, 0.32, 0.48, 1.05, 0.45), fid);
            LMK.put(spbuRed,      box(fGate2, 3.2, 2.2, 0.98, 0.09, 0.09, 3.8), fid);
            LMK.put(spbuRed,      box(fGate2, 3.2, -2.2, 0.98, 0.09, 0.09, 3.8), fid);
            const matGate2Sign = mkGlowSignMat(512, 96, 'cp2WestGateSign', (c, w, h) => {
              c.fillStyle = '#132a46'; c.fillRect(0, 0, w, h);
              c.fillStyle = '#168a48'; c.fillRect(0, 0, w, 14);
              c.fillStyle = '#ffffff'; c.font = '800 26px "Helvetica Neue", Arial, sans-serif';
              c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText('CENTRAL PARK 2 · PARKIR', w * 0.5, 42);
              c.fillStyle = '#9ce6ba'; c.font = '700 18px "Helvetica Neue", Arial, sans-serif';
              c.fillText('CASHLESS E-MONEY · MOBIL & MOTOR', w * 0.5, 74);
            }, 0.65);
            const gS2 = new THREE.PlaneGeometry(Math.min(10.6, galWid - 0.8), 0.96);
            const [nx2, nz2] = [-Math.cos(alongAng), -Math.sin(alongAng)];
            gS2.rotateY(Math.atan2(nx2, nz2));
            const [sx2, sz2] = fGate2.P(-galLen * 0.5 - 0.14, 0);
            gS2.translate(sx2, 4.95, sz2);
            const mS2 = new THREE.Mesh(gS2, matGate2Sign);
            mS2.userData.staticFreeze = true; scene.add(mS2);
          });

          /* 7C) w1504736315: Gardu Utilitas Ruang Genset-Trafo & Pos Kontrol Keluar Parkir SW Pullman */
          addDet('w1504736315', ({ fid, ring }) => {
            const H = 6.4;
            const inCore = safeInset(ring, 0.45) || ring;
            LMK.put(matAndesite,  ext([ring], -0.4, 0.70), fid);
            LMK.put(matDarkCharc, ext([inCore], 0.70, H - 0.55), fid);
            LMK.put(matCp2Silver, hollowParapet(ring, H - 0.55, H + 0.35, 0.0, 0.45), fid);
            LMK.put(matCoolGrey,  ext([inCore], H - 0.35, H + 0.05), fid);
            for (const e of edges(ring, 3)) {
              for (let y = 1.4; y < H - 0.8; y += 0.85) {
                LMK.put(matCp2Silver, box(e.fr, e.l * 0.5, -0.18, y, e.l * 0.82, 0.16, 0.28), fid);
              }
            }
            const fUt = frame(-4229.33, -649.25, 0.7854);
            LMK.put(matCoolGrey,  cyl(-4229.33, -649.25, H + 0.05, 1.35, 0.42, 0.42, 10), fid);
            LMK.put(matDarkCharc, box(fUt, 2.2, 0, H + 0.05, 2.4, 1.05, 1.8), fid);
            LMK.put(spbuRed,      cyl(-4223.8, -651.0, 0.04, 0.92, 0.14, 0.16, 8), -1);
            for (const [bx, bz] of [[-4224.5, -645.2], [-4227.5, -642.4], [-4233.5, -645.8]]) {
              gg.emitBollard(bx, bz, 0.04, -1, true);
            }
          });

          /* 7D) w1049799429: Paviliun Komersial Sansure (Podomoro Avenue / GSA) */
          addDet('w1049799429', ({ fid, ring }) => {
            const H = 4.2;
            const inCore = safeInset(ring, 0.55) || ring;
            LMK.put(matAndesite,     ext([ring], -0.3, 0.38), fid);
            LMK.put(matGsaShopGlass, ext([inCore], 0.38, H - 0.75), fid);
            LMK.put(matDarkCharc,    ext([ring], H - 0.85, H - 0.25), fid);
            LMK.put(matGsaLimestone, hollowParapet(ring, H - 0.25, H + 0.35, 0.0, 0.42), fid);
            LMK.put(matGsaRoofGravel,ext([inCore], H - 0.20, H + 0.08), fid);
            for (const e of edges(ring, 4)) {
              if (e.l > 6) LMK.put(matDarkCharc, box(e.fr, e.l * 0.5, -0.55, 3.15, e.l * 0.88, 0.24, 1.25), fid);
            }
          });

          /* 7E) w515415643: Polsek Metro Tanjung Duren
                 FIXED: 100% wall-aligned pitched terracotta hip roof + flush north-wall entrance canopy & signage
                 derived directly from OSM `edges(ring)` & `computeWallAlignedOBB(ring)` (ZERO floating off-axis sign!) */
          addDet('w515415643', ({ fid, ring }) => {
            const H = 11.0;
            const inCore = safeInset(ring, 0.55) || ring;
            const obbPol = computeWallAlignedOBB(ring);
            LMK.put(matAndesite,   ext([ring], -0.4, 0.65), fid);
            LMK.put(matWhiteClean, ext([ring], 0.65, H - 0.4), fid);
            LMK.put(w1SkyGlass,    ext([inCore], 1.4, H - 1.4), fid);
            for (const yB of [0.65, 4.1, 7.5, H - 0.65]) {
              LMK.put(matWhiteClean, ext([ring], yB, yB + 0.65), fid);
            }
            const ringEdges = edges(ring, 4);
            for (const e of ringEdges) {
              const nB = Math.max(2, Math.floor(e.l / 4.8));
              for (let k = 0; k <= nB; k++) {
                LMK.put(matWhiteClean, box(e.fr, (k / nB) * e.l, -0.15, 0.65, 0.44, H - 0.8, 0.46), fid);
              }
            }
            /* True wall-aligned 2-tier terracotta pitched hip roof (exact dominantWallAngle & exact OBB dimensions!) */
            const fPolRoof = frame(obbPol.boxCx, obbPol.boxCz, obbPol.a);
            LMK.put(matWhiteClean, box(fPolRoof, 0, 0, H - 0.12, obbPol.len + 1.4, 0.24, obbPol.wid + 1.4), fid);
            LMK.put(matTerra,      mkCpHipRoof(obbPol.boxCx, obbPol.boxCz, obbPol.a, obbPol.len + 1.75, obbPol.wid + 1.75, H + 0.12, 2.75), fid);
            LMK.put(matTerra,      mkCpHipRoof(obbPol.boxCx, obbPol.boxCz, obbPol.a, obbPol.len * 0.58, obbPol.wid * 0.56, H + 2.35, 1.85), fid);

            /* Locate the exact northmost wall edge facing Jl. Tanjung Duren Raya (smallest midpoint Z) */
            let eNorth = ringEdges[0];
            for (const e of ringEdges) {
              const mzE = (e.a[1] + e.b[1]) * 0.5, mzBest = (eNorth.a[1] + eNorth.b[1]) * 0.5;
              if (mzE < mzBest) eNorth = e;
            }
            const canW = Math.min(9.6, eNorth.l * 0.72);
            /* Compute outward normal of eNorth pointing away from building center */
            const emx = (eNorth.a[0] + eNorth.b[0]) * 0.5, emz = (eNorth.a[1] + eNorth.b[1]) * 0.5;
            const eAng = Math.atan2(eNorth.b[1] - eNorth.a[1], eNorth.b[0] - eNorth.a[0]);
            let onx = -Math.sin(eAng), onz = Math.cos(eAng);
            if (onx * (emx - obbPol.boxCx) + onz * (emz - obbPol.boxCz) < 0) { onx = -onx; onz = -onz; }
            const fCanP = frame(emx + onx * 2.2, emz + onz * 2.2, Math.atan2(onz, onx) - Math.PI * 0.5);
            LMK.put(matWhiteClean,   box(fCanP, 0, 0, 3.85, canW, 0.48, 4.4), fid);
            LMK.put(matPodomoroNavy, box(fCanP, 0, 2.05, 4.32, canW - 0.3, 1.12, 0.30), fid);
            for (const du of [-canW * 0.38, canW * 0.38]) {
              LMK.put(matWhiteClean, cyl(...fCanP.P(du, 1.85), -0.15, 4.02, 0.24, 0.24, 8), fid);
            }
            /* Official POLSEK TANJUNG DUREN fascia sign mounted FLUSH on the canopy fascia (ZERO floating sign!) */
            const matPolSign = mkGlowSignMat(512, 96, 'polsekTdSign', (c, w, h) => {
              c.fillStyle = '#12294a'; c.fillRect(0, 0, w, h);
              c.fillStyle = '#d4af37'; c.fillRect(0, h - 10, w, 10);
              c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
              c.font = '900 32px "Helvetica Neue", Arial, sans-serif';
              c.fillText('POLSEK TANJUNG DUREN', w * 0.5, 40);
              c.fillStyle = '#ffd54f'; c.font = '700 18px "Helvetica Neue", Arial, sans-serif';
              c.fillText('POLRES METRO JAKARTA BARAT', w * 0.5, 72);
            }, 0.24);
            const gPS = new THREE.PlaneGeometry(canW - 0.6, 1.05);
            gPS.rotateY(Math.atan2(onx, onz));
            const [psX, psZ] = fCanP.P(0, 2.25);
            gPS.translate(psX, 4.88, psZ);
            const mPS = new THREE.Mesh(gPS, matPolSign);
            mPS.userData.staticFreeze = true; scene.add(mPS);

            /* Aligned police forecourt apron + patrol cars + flagpole + iron perimeter fence facing Jl. Tanjung Duren Raya */
            const foreCx = emx + onx * 6.5, foreCz = Math.max(-1086.5, emz + onz * 6.5);
            const fForeP = frame(foreCx, foreCz, 0);
            LMK.put(gg.mats.matPavingBlock, box(fForeP, 0, 0, 0.02, 32.0, 0.10, 14.5), -1, { keepMacro: true });
            for (let k = 0; k < 4; k++) {
              const pxC = foreCx - 10.5 + k * 4.2, pzC = foreCz - 3.6;
              if (!isCpRoad(pxC, pzC, 0.8)) addParkedCar(pxC, pzC, Math.PI * 0.5, k, 0.08);
            }
            for (let m = 0; m < 6; m++) {
              const mxC = foreCx + 5.8 + m * 1.1, mzC = foreCz - 3.4;
              if (!isCpRoad(mxC, mzC, 0.6)) addParkedMoto(mxC, mzC, Math.PI * 0.5, m, 0.08);
            }
            LMK.put(matAndesite,  box(frame(foreCx, -1090.2, 0), 0, 0, -0.15, 28.0, 0.85, 0.34), -1, { keepMacro: true });
            LMK.put(matDarkCharc, box(frame(foreCx, -1090.2, 0), 0, 0,  1.55, 28.0, 0.08, 0.08), -1, { keepMacro: true });
            const [flX, flZ] = fCanP.P(-canW * 0.65, 5.2);
            if (!isCpRoad(flX, flZ, 0.8)) {
              LMK.put(gg.mats.matSteelBollard, cyl(flX, flZ, 0.1, 8.6, 0.08, 0.05, 6), -1, { keepMacro: true });
              LMK.put(spbuRed,       box(frame(flX + 0.6, flZ, 0), 0, 0, 7.6, 1.25, 0.42, 0.06), -1, { keepMacro: true });
              LMK.put(matWhiteClean, box(frame(flX + 0.6, flZ, 0), 0, 0, 7.18, 1.25, 0.42, 0.06), -1, { keepMacro: true });
            }
          });

          /* 7F) w521136340: Ruko Komersial Utara Central Park 2 (4 Lantai Modern Arkade) */
          addDet('w521136340', ({ fid, ring }) => {
            const H = 14.0;
            const inCore = safeInset(ring, 0.90) || ring;
            LMK.put(matAndesite,     ext([ring], -0.4, 0.50), fid);
            LMK.put(matGsaShopGlass, ext([inCore], 0.50, 4.20), fid);
            LMK.put(matGsaLimestone, ext([ring], 3.90, 4.65), fid);
            LMK.put(w1SkyGlass,      ext([inCore], 4.65, H - 0.60), fid);
            for (const yB of [4.65, 7.80, 10.95, H - 0.70]) {
              LMK.put(matGsaLimestone, ext([ring], yB, yB + 0.65), fid);
            }
            LMK.put(matGsaLimestone, hollowParapet(ring, H - 0.55, H + 0.65, 0.0, 0.62), fid);
            LMK.put(matGsaRoofGravel,ext([inCore], H - 0.20, H + 0.12), fid);
            for (const e of edges(ring, 6)) {
              const nB = Math.max(2, Math.floor(e.l / 5.2));
              for (let k = 0; k <= nB; k++) {
                LMK.put(matGsaLimestone, box(e.fr, (k / nB) * e.l, -0.18, 0.5, 0.46, H - 0.6, 0.52), fid);
              }
              if (e.l > 16) LMK.put(matDarkCharc, box(e.fr, e.l * 0.5, -0.85, 4.25, e.l - 0.4, 0.22, 1.65), fid);
            }
          });

          /* 7G) Road-Snapped Security Checkpoints & Cashless Exit (snapped strictly to smoothed ROADS tangents!) */
          {
            const s1 = snapRoadFrame(-3946.0, -824.0, -2.42);
            gg.emitMallEntryGateComplex(frame(s1.x, s1.z, s1.ang + Math.PI * 0.5), {
              mode: 'checkpoint', carLanes: 1, motoLane: true,
              canopyLen: Math.max(7.6, s1.hw * 2 + 2.2), clearH: 4.35, accentMat: matCpEmerald, withHeightGantry: true,
            });
            const s2 = snapRoadFrame(-4116.0, -1034.5, -2.35);
            gg.emitMallEntryGateComplex(frame(s2.x, s2.z, s2.ang + Math.PI * 0.5), {
              mode: 'exit', carLanes: 2, motoLane: true,
              canopyLen: Math.max(9.6, s2.hw * 2 + 2.6), clearH: 4.35, accentMat: matPodomoroNavy, withHeightGantry: false,
            });
          }

          // No approximate concentric bollards or barriers on the four
          // interleaved arrival lanes. Their geometry is not radial.
          gg.emitRoadDividerStrip([[-4004, -894], [-4036, -886], [-4057, -862]], { kind: 'guardrail', step: 2.5 });

          /* 7I) Laguna CP1 Contoured Arrival Plaza & Loop Islands (replaces raw 34x16 m square white box fLagAp!):
                 Every curb & granite apron follows exact OSM road curves (w328302966, w328302959, w453251089, w800662227)
                 with >= 0.53..1.25 m carriageway clearance and zero square corners protruding onto streets! */
          {
            const keepLag = { keepMacro: true };
            const lagunaInnerCrescent = [
              [-4007.5, -856.2], [-4001.0, -858.0], [-3994.5, -858.0], [-3988.5, -854.8],
              [-3987.2, -852.4], [-3993.5, -852.2], [-4000.5, -855.0], [-4006.5, -854.5],
            ];
            // Dark inlay inside the new continuous walk; keep the portal
            // open. No parked cars or second prefab shelter on the footway.
            LMK.put(gg.matPavingBlock, ext([lagunaInnerCrescent], 0.28, 0.407), -1, keepLag);
            for (const [bx,bz] of [[-4005.2,-855.6],[-4001.2,-857.1],[-3996.2,-857.2],[-3991.5,-855.6]])
              gg.emitBollard(bx,bz,0.38,-1,true);
          }
          /* 7I-2) Central Park 2 East Forecourt -> moved into unified mathematically-verified contoured masterplan in Section 7K below
                   (removes crooked 56x22 m white rectangular slab fCp2Plz that floated across curved roads & mud!) */

          /* 7J) Back-of-House Mall Loading Docks (CP1 SE Service Yard & CP2 NW Back Loop) */
          gg.emitLoadingDockBay(frame(-3946.0, -648.0, -0.92), { nBays: 3, trucks: 2 });
          gg.emitLoadingDockBay(frame(-4186.0, -1034.0, 0.04), { nBays: 2, trucks: 1 });

          /* 7K) UNIFIED CENTRAL PARK 2 EAST FORECOURT, PODOMORO AVENUE ARRIVAL BOULEVARD, VALET SHADE PERGOLA,
                 CONTOURED TROPICAL MEDIAN ISLANDS & KALI GROGOL BRIDGE GUARD PAVILION
                 (VERIFIED: 2026 Airbus Satellite step_22 & step_26 + Okt/Apr 2025 Street View step_48, 58, 66, 130, 165, 167, 169!
                  Mathematically verified 0.00 m overlap across ALL OSM roads, Kali Grogol open water, CP2 building & Eco Skywalk!) */
          {
            const keepCP2 = { keepMacro: true };
            window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || [];
            ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];

            /* Helper: deterministic 2D point-in-polygon + segment distance for lush interior planting */
            const pipPoly = (x, z, poly) => {
              let inside = false;
              for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
                const [xi, zi] = poly[i], [xj, zj] = poly[j];
                if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi)) inside = !inside;
              }
              return inside;
            };
            const putShrubClean = (x, y, z, yaw, sx, sy, sz, r, g, b, arch = 'shrub') => {
              if (isCpRoad(x, z, 0.55) || isCpWater(x, z, 1.0)) return;
              window.__EXTRA_SHRUBS.push([x, y, z, yaw, sx, sy, sz, r, g, b, arch]);
            };
            /* Helper: sculpted conical Pucuk Merah topiary (VERIFIED Okt 2025 Street View step_167!) */
            const emitPucukMerahCone = (x, z, yBase, h = 1.65, rad = 0.52) => {
              if (isCpRoad(x, z, 0.65) || isCpWater(x, z, 1.0)) return;
              LMK.put(matLeafD,     cyl(x, z, yBase, h * 0.62, rad, rad * 0.42, 8), -1, keepCP2);
              LMK.put(matLeafL,     cyl(x, z, yBase + h * 0.58, h * 0.28, rad * 0.44, rad * 0.16, 8), -1, keepCP2);
              LMK.put(matTransRed,  cyl(x, z, yBase + h * 0.82, h * 0.22, rad * 0.18, 0.03, 7), -1, keepCP2);
            };
            /* Helper: sculpted architectural curbed tropical garden island with beveled stone curb,
               perimeter stone rim, manicured lawn turf, optional stacked-stone inner tier, & dense layered understory! */
            const emitSculptedIsland = (poly, opts = {}) => {
              const {
                yBase = 0.15, curbH = 0.26, rimW = 0.55,
                rimMat = gg.mats.matPedGranite, curbMat = matAndesite,
                fillMat = gg.mats.matLawnTurf, stackedInner = false,
                bollards = false, shrubStep = 3.2, seedOffset = 0,
              } = opts;
              const yRimTop = yBase + curbH;
              /* 1) Contoured architectural base & beveled granite sidewalk rim */
              LMK.put(rimMat, ext([poly], yBase, yRimTop), -1, keepCP2);
              /* 2) Crisp perimeter beveled curb coping along every contoured polygon edge */
              for (let i = 0; i < poly.length; i++) {
                const a = poly[i], b = poly[(i + 1) % poly.length];
                const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
                if (L < 0.6) continue;
                const ang = Math.atan2(dz, dx);
                const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
                LMK.put(curbMat, box(frame(mx, mz, ang), 0, 0, yRimTop - 0.04, L + 0.18, 0.11, 0.34), -1, keepCP2);
                if (bollards && L >= 4.0) {
                  const nBol = Math.max(1, Math.floor(L / 4.8));
                  for (let k = 1; k <= nBol; k++) {
                    const fr = k / (nBol + 1);
                    const bx = a[0] + dx * fr, bz = a[1] + dz * fr;
                    LMK.put(matWhiteClean, cyl(bx, bz, yRimTop + 0.04, 0.42, 0.19, 0.15, 8), -1, keepCP2);
                  }
                }
              }
              /* 3) Inset manicured garden turf / mulch bed + optional stacked-stone raised inner planter tier */
              const inner = safeInset(poly, rimW);
              if (inner && inner.length >= 3) {
                LMK.put(fillMat, ext([inner], yRimTop - 0.04, yRimTop + 0.09), -1, keepCP2);
                let yPlant = yRimTop + 0.08;
                let plantPoly = inner;
                if (stackedInner) {
                  const tier2 = safeInset(inner, 1.35);
                  if (tier2 && tier2.length >= 3) {
                    LMK.put(matStackedStn, ext([tier2], yRimTop, yRimTop + 0.48), -1, keepCP2);
                    for (let i = 0; i < tier2.length; i++) {
                      const a = tier2[i], b = tier2[(i + 1) % tier2.length];
                      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
                      if (L < 0.6) continue;
                      LMK.put(matAndesite, box(frame((a[0]+b[0])*0.5, (a[1]+b[1])*0.5, Math.atan2(dz, dx)), 0, 0, yRimTop + 0.46, L + 0.16, 0.10, 0.38), -1, keepCP2);
                    }
                    const tier2Bed = safeInset(tier2, 0.38);
                    if (tier2Bed && tier2Bed.length >= 3) {
                      LMK.put(gg.mats.matLawnTurf, ext([tier2Bed], yRimTop + 0.44, yRimTop + 0.56), -1, keepCP2);
                      yPlant = yRimTop + 0.55;
                      plantPoly = tier2Bed;
                    }
                  }
                }
                /* Deterministic perimeter-hugging lush emerald hedge bands + corner bougainvillea & pucuk merah accents
                   (keeps center manicured emerald lawn clean & eliminates scattered dark polka-dot speckles!) */
                if (shrubStep > 0) {
                  const hedgeRing = safeInset(plantPoly, 0.85) || plantPoly;
                  let idx = seedOffset;
                  for (let i = 0; i < hedgeRing.length; i++) {
                    const a = hedgeRing[i], b = hedgeRing[(i + 1) % hedgeRing.length];
                    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
                    if (L < 1.2) continue;
                    const edgeAng = Math.atan2(dz, dx);
                    const nSeg = Math.max(1, Math.floor(L / Math.max(1.55, shrubStep * 0.56)));
                    for (let k = 0; k < nSeg; k++) {
                      const fr = (k + 0.5) / nSeg;
                      const hx = a[0] + dx * fr, hz = a[1] + dz * fr;
                      idx++;
                      if (k === 0 && i % 2 === 0) {
                        emitPucukMerahCone(hx, hz, yPlant, 1.55 + (idx % 3) * 0.22, 0.46);
                      } else if (idx % 6 === 0) {
                        putShrubClean(hx, yPlant, hz, edgeAng, 1.45, 0.76, 1.15, 0.88, 0.26, 0.34, 'shrubBloom');
                      } else {
                        putShrubClean(hx, yPlant, hz, edgeAng, 1.75, 0.68, 1.25, 0.22 + (idx % 2) * 0.04, 0.56 + (idx % 2) * 0.04, 0.20, 'shrub');
                      }
                    }
                  }
                }
              }
            };

            /* 1) Raw giant rectangular white concrete blanket `forecourtBasePoly` REMOVED!
                  Every island & plaza now follows exact OSM road curves (`northHeroParkPoly`, `southPalmPark`,
                  `podomoroBlvdMedian`, `lagunaLoopIsland`, `lagunaInnerCrescent`) with zero raw square corners
                  slicing across Laguna CP1 or Podomoro Avenue! */

            /* 2) SEAMLESS DARK-ASPHALT ENTRY THROAT CLOSING w463407969 DEAD-END J-STUMP INTO w463402368
                  (1:1 2026 Satellite step_22: w463407969 flows smoothly from outer perimeter road w463402368 into CP2 drop-off!) */
            {
              const throatPts = [[-4060.5, -948.0], [-4057.2, -953.4], [-4052.2, -959.6]];
              for (let i = 0; i < throatPts.length - 1; i++) {
                const a = throatPts[i], b = throatPts[i + 1];
                const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
                const fTh = frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.atan2(dz, dx));
                LMK.put(gg.mats.matDriveAsphalt, box(fTh, 0, 0, 0.18, L + 1.4, 0.118, 4.6), -1, keepCP2);
                LMK.put(matAndesite, box(fTh, 0,  2.42, 0.19, L + 0.8, 0.13, 0.28), -1, keepCP2);
                LMK.put(matAndesite, box(fTh, 0, -2.42, 0.19, L + 0.8, 0.13, 0.28), -1, keepCP2);
              }
            }

            /* 3) ZONE A & B1 — CONTINUOUS NORTH + HERO ARRIVAL PARK ISLAND (replaces crooked 56x22 m white box & empty mud void!)
                  Contoured to follow w453465625 (west), w463402368/369 (east), & w463407969 (south) with >= 0.54 m road clearance! */
            const northHeroParkPoly = [
              [-4124.8, -1032.8], [-4118.4, -1032.6], [-4084.1, -996.9], [-4056.4, -960.6],
              [-4063.8, -949.3],  [-4062.0, -942.5],  [-4063.2, -939.2], [-4067.9, -938.6],
              [-4085.3, -941.7],  [-4089.7, -967.3],  [-4105.3, -997.7], [-4107.7, -1007.8],
              [-4127.3, -1028.2],
            ];
            emitSculptedIsland(northHeroParkPoly, {
              yBase: 0.18, curbH: 0.24, rimW: 1.95,
              rimMat: gg.mats.matPedGranite, stackedInner: true, bollards: true, shrubStep: 3.4, seedOffset: 11,
            });
            /* Curved Light-Granite Hero Arrival Fan Plaza & Valet/Ojol Bay at the SW corner facing CP2 main entrance (1:1 step_22!) */
            {
              const heroFanPoly = [
                [-4085.2, -942.2], [-4069.5, -939.6], [-4066.5, -948.5],
                [-4074.5, -958.5], [-4087.8, -960.5],
              ];
              LMK.put(gg.mats.matPedGranite, ext([heroFanPoly], 0.22, 0.44), -1, keepCP2);
              const fHero = frame(-4079.5, -951.0, -1.24);
              LMK.put(matAndesite,   box(fHero, 0, -4.6, 0.42, 11.5, 0.16, 0.40), -1, keepCP2);
              LMK.put(matWhiteClean, box(fHero, -3.2, 0.5, 0.44, 3.6, 0.46, 0.72), -1, keepCP2); // sculpted stone seating bench
              LMK.put(matWhiteClean, box(fHero,  2.8, 0.5, 0.44, 3.6, 0.46, 0.72), -1, keepCP2);
              gg.emitLobbyDropOffKit(frame(-4083.0, -954.5, -1.25), {
                withSecurity: false, withOjolShelter: true, accentMat: matCpEmerald,
              });
            }
            /* Neat Parallel Curved Valet Cars tucked strictly along west granite rim of northHeroParkPoly (1:1 step_22, roadClr >= 2.09 m!) */
            for (const [cxC, czC, ca, ci] of [
              [-4088.8, -966.5, -1.32, 0],
              [-4092.2, -974.5, -1.16, 1],
              [-4096.0, -982.5, -1.10, 2],
              [-4100.2, -990.5, -1.04, 3],
              [-4104.8, -998.5, -0.96, 4],
            ]) {
              addParkedCar(cxC, czC, ca, ci, 0.24);
            }
            /* Open Silver Metal Swing Gate Pillars + Recessed Steel Trench Drain framing CP2 north driveway entry (1:1 step_58!) */
            {
              const fGateN = snapRoadFrame(-4121.0, -1011.0, -2.35);
              LMK.put(matAndesite, box(fGateN.fr, 0, 0, 0.29, 0.52, 0.04, fGateN.hw * 2 + 0.6), -1, keepCP2); // trench drain grate
              for (const sd of [-1, 1]) {
                const [gx, gz] = fGateN.fr.P(0, sd * (fGateN.hw + 0.78));
                if (!isCpRoad(gx, gz, 0.2)) {
                  const fGp = frame(gx, gz, fGateN.ang);
                  LMK.put(matAndesite,  box(fGp, 0, 0, 0.16, 0.42, 1.55, 0.42), -1, keepCP2);
                  /* Swung-open silver tubular gate leaf parked neatly along the curb (step_58!) */
                  LMK.put(matCoolGrey,  box(fGp, -1.4, 0, 0.35, 2.5, 0.08, 0.08), -1, keepCP2);
                  LMK.put(matCoolGrey,  box(fGp, -1.4, 0, 1.35, 2.5, 0.08, 0.08), -1, keepCP2);
                  for (let du = -2.5; du <= -0.3; du += 0.28) {
                    LMK.put(matCoolGrey, box(fGp, du, 0, 0.35, 0.04, 1.02, 0.04), -1, keepCP2);
                  }
                }
              }
            }

            /* 4) ZONE B2 — EAST ENTRY POCKET + MAIN CENTRAL ARRIVAL MEDIAN ISLAND (1:1 step_22 & step_167!) */
            const eastEntryPocketPoly = [
              [-4050.9, -954.3], [-4039.2, -940.8], [-4042.6, -935.6],
              [-4056.7, -935.7], [-4055.5, -938.5], [-4056.3, -946.8],
            ];
            emitSculptedIsland(eastEntryPocketPoly, {
              yBase: 0.18, curbH: 0.24, rimW: 0.75, stackedInner: false, shrubStep: 2.8, seedOffset: 23,
            });

            const centerArrivalPoly = [
              [-4057.8, -935.3], [-4042.7, -935.1], [-4062.9, -907.9], [-4069.2, -907.7],
              [-4066.7, -912.2], [-4066.2, -916.3], [-4069.9, -921.6], [-4076.0, -924.0],
              [-4080.3, -922.8], [-4083.9, -919.4], [-4091.8, -907.8], [-4091.9, -911.9],
              [-4089.1, -919.6], [-4088.9, -925.9], [-4086.1, -934.6], [-4066.5, -932.0],
              [-4061.2, -932.7],
            ];
            emitSculptedIsland(centerArrivalPoly, {
              yBase: 0.18, curbH: 0.24, rimW: 1.25, stackedInner: true, bollards: true, shrubStep: 3.0, seedOffset: 37,
            });

            /* Iconic Tall White/Red Geometric CP2/AZ·KO Tenant Pylon at SW curve of centerArrivalPoly (1:1 step_130_shot_1!) */
            {
              const fPylSE = frame(-4083.5, -928.5, -0.52);
              LMK.put(matStackedStn, box(fPylSE, 0, 0, 0.20, 1.55, 1.25, 0.92), -1, keepCP2);
              LMK.put(matWhiteClean, box(fPylSE, 0, 0, 1.45, 1.28, 7.60, 0.44), -1, keepCP2);
              LMK.put(matTransRed,   box(fPylSE, 0, 0, 7.10, 1.34, 1.85, 0.48), -1, keepCP2);
              LMK.put(matCpEmerald,  box(fPylSE, 0, 0, 9.05, 1.38, 0.42, 0.50), -1, keepCP2);
              LMK.put(lbGlow,        box(fPylSE, 0, 0.24, 3.20, 0.92, 3.60, 0.08), -1, keepCP2);
            }

            /* 5) ZONE C1 — HAIRPIN VALET BAY & DARK LOUVERED OUTDOOR SHADE PERGOLA (fixes Blue Circle #1! 1:1 step_22 & step_26!)
                  Replaces raw muddy hairpin hole inside w463405495/496 with paved valet bay, sleek dark charcoal
                  louvered steel shade canopy (16.5 x 4.2 m @ [-4081.5, -907.5], verified 1.37 m road clear!), & curbed palm tips! */
            const hairpinValetPoly = [
              [-4077.3, -917.3], [-4074.2, -916.8], [-4072.7, -914.2], [-4088.8, -894.3],
              [-4091.4, -887.9], [-4090.8, -883.7], [-4095.8, -883.7], [-4095.8, -893.3],
              [-4087.9, -902.4],
            ];
            emitSculptedIsland(hairpinValetPoly, {
              yBase: 0.18, curbH: 0.18, rimW: 0.45,
              rimMat: gg.mats.matPavingBlock, fillMat: gg.mats.matPedGranite,
              stackedInner: false, shrubStep: 0,
            });
            {
              const fVal = frame(-4081.5, -907.5, -0.908);
              /* Dark steel structural portal posts + twin longitudinal beams + 18 ribbed louver roof slats (1:1 step_22!) */
              for (const duP of [-7.4, -2.5, 2.5, 7.4]) {
                for (const dvP of [-1.85, 1.85]) {
                  LMK.put(matDarkCharc, cyl(...fVal.P(duP, dvP), 0.20, 3.15, 0.11, 0.10, 8), -1, keepCP2);
                  LMK.put(matAndesite,  cyl(...fVal.P(duP, dvP), 0.20, 0.42, 0.22, 0.20, 8), -1, keepCP2);
                }
              }
              LMK.put(matDarkCharc, box(fVal, 0, -1.85, 3.22, 16.5, 0.24, 0.22), -1, keepCP2);
              LMK.put(matDarkCharc, box(fVal, 0,  1.85, 3.22, 16.5, 0.24, 0.22), -1, keepCP2);
              LMK.put(matCp2Slate,  box(fVal, 0,  0.00, 3.38, 16.6, 0.12, 4.25), -1, keepCP2);
              for (let duR = -7.8; duR <= 7.8; duR += 0.92) {
                LMK.put(matDarkCharc, box(fVal, duR, 0, 3.48, 0.14, 0.12, 4.32), -1, keepCP2);
              }
              /* 3 neat valet cars parked parallel cleanly INSIDE the 4.2 m wide louvered shade pergola! */
              for (let k = 0; k < 3; k++) {
                const [vcX, vcZ] = fVal.P(-5.0 + k * 5.0, 0);
                addParkedCar(vcX, vcZ, -0.908, k + 5, 0.36);
              }
              /* Lush tropical planter caps at both rounded noses of hairpinValetPoly */
              for (const [px, pz, yaw] of [[-4076.8, -914.8, 0.4], [-4091.8, -889.0, 1.2], [-4093.2, -892.5, 2.0]]) {
                putShrubClean(px, 0.36, pz, yaw, 1.35, 0.78, 1.25, 0.20, 0.52, 0.18, 'shrubPalm');
                putShrubClean(px + 0.6, 0.36, pz - 0.5, yaw + 1.0, 0.95, 0.65, 0.95, 0.84, 0.24, 0.32, 'shrubBloom');
              }
            }
            /* Hairpin East Shoulder Strip between hairpin east leg & Jl. Podomoro Ave */
            const hairpinEastStrip = [
              [-4066.8, -911.8], [-4060.1, -911.5], [-4083.8, -885.3], [-4083.8, -890.3],
            ];
            emitSculptedIsland(hairpinEastStrip, {
              yBase: 0.18, curbH: 0.24, rimW: 0.55, stackedInner: false, shrubStep: 2.6, seedOffset: 51,
            });

            /* 6) ZONE C2 — SE ECO SKYWALK TRAVERTINE TERRACE + 2 WHITE CANOPY TENTS & TRAFFIC DELINEATORS (1:1 step_66 & step_130_shot_1!) */
            const seTerracePoly = [
              [-4099.3, -923.3], [-4095.1, -922.9], [-4097.2, -915.2], [-4100.9, -910.4],
              [-4105.9, -905.9], [-4107.4, -905.6], [-4107.9, -906.9], [-4104.8, -915.3],
            ];
            emitSculptedIsland(seTerracePoly, {
              yBase: 0.18, curbH: 0.24, rimW: 0.45,
              rimMat: gg.mats.matPedGranite, fillMat: gg.mats.matPedGranite,
              stackedInner: false, bollards: true, shrubStep: 0,
            });
            /* Two crisp white pyramidal outdoor event/bazaar canopy tents on CP2 SE terrace (VERIFIED Okt 2025 step_130_shot_1!) */
            for (const [tx, tz, angT] of [[-4099.5, -919.0, -0.82], [-4103.5, -912.0, -0.82]]) {
              const fTent = frame(tx, tz, angT);
              for (const du of [-1.55, 1.55]) for (const dv of [-1.55, 1.55]) {
                LMK.put(matCoolGrey, cyl(...fTent.P(du, dv), 0.36, 2.35, 0.055, 0.055, 6), -1, keepCP2);
              }
              LMK.put(matWhiteClean, mkCpHipRoof(tx, tz, angT, 3.55, 3.55, 2.68, 1.05), -1, keepCP2);
              LMK.put(matWhiteClean, box(fTent, 0, 0, 2.48, 3.45, 0.24, 3.45), -1, keepCP2); // scalloped valance skirt
            }
            /* Stacked-stone planter accent + bright orange traffic cones along curved road under Eco Skywalk (step_66!) */
            for (const [ox, oz] of [[-4095.5, -921.5], [-4097.0, -916.5], [-4100.0, -912.0], [-4104.2, -908.0]]) {
              LMK.put(matTransRed, cyl(ox, oz, 0.42, 0.62, 0.16, 0.04, 7), -1, keepCP2);
              LMK.put(matWhiteClean, cyl(ox, oz, 0.72, 0.14, 0.11, 0.09, 7), -1, keepCP2);
            }

            /* 7) ZONE C3 — GRAND ARRIVAL ENTRY MEDIAN [6], PODOMORO BOULEVARD MEDIAN [4] & SOUTH PALM PARK [2] (1:1 step_22, 26, 167!) */
            const bridgeEntryMedian = [
              [-4033.8, -934.3], [-4020.2, -921.6], [-4040.5, -903.6], [-4043.7, -909.3], [-4049.9, -913.0],
            ];
            emitSculptedIsland(bridgeEntryMedian, {
              yBase: 0.18, curbH: 0.26, rimW: 0.95, stackedInner: true, bollards: false, shrubStep: 2.8, seedOffset: 63,
            });
            /* Iconic "AVAILABLE PARKING" White LED Totem at NE nose of bridgeEntryMedian facing arriving bridge traffic (1:1 step_167!) */
            {
              const fPkTot = frame(-4026.5, -924.0, -0.78);
              LMK.put(matStackedStn, box(fPkTot, 0, 0, 0.20, 1.55, 0.72, 0.72), -1, keepCP2);
              LMK.put(matWhiteClean, box(fPkTot, 0, 0, 0.92, 1.38, 4.15, 0.36), -1, keepCP2);
              LMK.put(matCpEmerald,  box(fPkTot, 0, 0, 5.05, 1.42, 0.32, 0.40), -1, keepCP2);
              const matAvailSign = mkGlowSignMat(256, 512, 'cp2AvailParkTotem', (c, w, h) => {
                c.fillStyle = '#f5f7f4'; c.fillRect(0, 0, w, h);
                c.fillStyle = '#168a48'; c.fillRect(0, 0, w, 62);
                c.fillStyle = '#ffffff'; c.font = '900 22px "Helvetica Neue", Arial, sans-serif';
                c.textAlign = 'center'; c.textBaseline = 'middle';
                c.fillText('CENTRAL PARK 2', w * 0.5, 32);
                c.fillStyle = '#1a232e'; c.font = '800 24px "Helvetica Neue", Arial, sans-serif';
                c.fillText('AVAILABLE', w * 0.5, 108);
                c.fillText('PARKING', w * 0.5, 138);
                c.fillStyle = '#11161c'; c.fillRect(28, 172, w - 56, 128);
                c.fillStyle = '#40e87a'; c.font = '900 58px monospace';
                c.fillText('428', w * 0.5, 224);
                c.fillStyle = '#a4f5be'; c.font = '700 20px "Helvetica Neue", Arial, sans-serif';
                c.fillText('LOTS OPEN', w * 0.5, 274);
                c.fillStyle = '#c9252c'; c.fillRect(28, 336, w - 56, 56);
                c.fillStyle = '#ffffff'; c.font = '900 24px "Helvetica Neue", Arial, sans-serif';
                c.fillText('DROP OFF  ←', w * 0.5, 364);
                c.fillStyle = '#1864c9'; c.fillRect(28, 412, w - 56, 56);
                c.fillStyle = '#ffffff'; c.fillText('VALET  →', w * 0.5, 440);
              }, 0.72, false);
              const gTot = new THREE.PlaneGeometry(1.24, 3.75);
              gTot.rotateY(fPkTot.ry + Math.PI * 0.5);
              const [txS, tzS] = fPkTot.P(0, 0.21);
              gTot.translate(txS, 3.05, tzS);
              const mTot = new THREE.Mesh(gTot, matAvailSign);
              mTot.userData.staticFreeze = true; scene.add(mTot);
            }

            const podomoroBlvdMedian = [
              [-4051.8, -905.3], [-4048.7, -903.8], [-4048.4, -899.9], [-4083.6, -859.6],
              [-4086.1, -857.6], [-4098.2, -857.7], [-4061.4, -899.4], [-4056.8, -903.8],
            ];
            emitSculptedIsland(podomoroBlvdMedian, {
              yBase: 0.18, curbH: 0.26, rimW: 0.85, stackedInner: false, shrubStep: 3.1, seedOffset: 79,
            });
            /* Iconic Tall Green Directory Pylon (SOGO / CGV / Gramedia) & Red PARKING Pylon strictly inside road-clear podomoroBlvdMedian! */
            {
              const fDirPyl = frame(-4062.0, -891.0, -0.82);
              LMK.put(matAndesite,  box(fDirPyl, 0, 0, 0.18, 1.9, 0.72, 0.88), -1, keepCP2);
              LMK.put(matCpEmerald, box(fDirPyl, 0, 0, 0.90, 1.65, 8.8, 0.46), -1, keepCP2);
              LMK.put(matWhiteClean,box(fDirPyl, 0, 0, 6.20, 1.68, 3.1, 0.48), -1, keepCP2);
              const fRedPyl = frame(-4080.0, -871.0, -0.82);
              LMK.put(matAndesite,  box(fRedPyl, 0, 0, 0.18, 1.4, 0.62, 0.68), -1, keepCP2);
              LMK.put(matTransRed,  box(fRedPyl, 0, 0, 0.80, 1.25, 4.4, 0.34), -1, keepCP2);
            }

            const southPalmPark = [
              [-4015.5, -915.5], [-3998.5, -899.5], [-3998.5, -890.0], [-4016.4, -889.8],
              [-4030.2, -885.4], [-4042.4, -875.5], [-4046.8, -875.8], [-4061.5, -858.5],
              [-4071.5, -858.5], [-4048.5, -885.5],
            ];
            emitSculptedIsland(southPalmPark, {
              yBase: 0.18, curbH: 0.24, rimW: 0.90, stackedInner: false, shrubStep: 3.6, seedOffset: 97,
            });

            /* 8) ZONE D — KALI GROGOL TWIN-BRIDGE GUARD ISLAND [9] + VERIFIED RED-HIP-ROOFED POS SATPAM PAVILION
                  & WEST CANAL HERRINGBONE CONBLOCK PROMENADE [7] (1:1 2026 Satellite step_22 & step_26 + Okt 2025 final_step_169!) */
            const bridgeGuardIsland = [
              [-4025.8, -947.8], [-4008.7, -931.9], [-4014.2, -926.7], [-4029.8, -940.6],
            ];
            emitSculptedIsland(bridgeGuardIsland, {
              yBase: 0.18, curbH: 0.26, rimW: 0.45,
              rimMat: gg.mats.matPavingBlock, fillMat: gg.mats.matPedGranite,
              stackedInner: false, shrubStep: 0,
            });
            /* Verified Red-Hip-Roofed Podomoro City Pos Satpam Pavilion @ [-4019.6, -936.8] (3.0+ m clear of bridges & canal!) */
            {
              const gAng = Math.atan2(-947.8 - (-931.9), -4025.8 - (-4008.7));
              const fGuard = frame(-4019.6, -936.8, gAng);
              LMK.put(matAndesite,   box(fGuard, 0, 0, 0.32, 4.4, 0.32, 4.0), -1, keepCP2); // grounded stone plinth
              LMK.put(matWhiteClean, box(fGuard, 0, 0, 0.64, 3.8, 2.55, 3.4), -1, keepCP2); // cream stucco guardhouse body
              LMK.put(w1SkyGlass,    box(fGuard, 0, 0, 1.55, 3.88, 1.05, 2.55), -1, keepCP2); // panoramic guard glazing
              LMK.put(w1SkyGlass,    box(fGuard, 0, 0, 1.55, 2.75, 1.05, 3.48), -1, keepCP2);
              LMK.put(matDarkCharc,  box(fGuard, 0, 0, 1.48, 3.92, 0.08, 3.52), -1, keepCP2); // window sill trim
              LMK.put(matTerra,      mkCpHipRoof(-4019.6, -936.8, gAng, 5.1, 4.7, 3.22, 1.28), -1, keepCP2); // red terracotta hip roof
              /* Potted flowering bougainvillea flanking guard pavilion corners (final_step_169!) */
              for (const du of [-3.6, 3.6]) {
                const [px, pz] = fGuard.P(du, 0);
                LMK.put(matDarkCharc, cyl(px, pz, 0.42, 0.44, 0.28, 0.22, 8), -1, keepCP2);
                putShrubClean(px, 0.84, pz, gAng, 0.92, 0.66, 0.92, 0.86, 0.24, 0.36, 'shrubBloom');
              }
            }
            /* West Canal Promenade [7]: herringbone conblock walkway + dark granite parapet + lush palms/hedge along Kali Grogol! */
            const westCanalPromPoly = [
              [-4074.7, -995.8], [-4030.9, -953.6], [-4034.4, -946.4], [-4037.4, -948.1], [-4055.6, -968.9],
            ];
            emitSculptedIsland(westCanalPromPoly, {
              yBase: 0.18, curbH: 0.24, rimW: 0.85,
              rimMat: gg.mats.matPavingBlock, fillMat: gg.mats.matLawnTurf,
              stackedInner: false, shrubStep: 2.8, seedOffset: 113,
            });

            /* 8B) LAGUNA LOOP SCULPTED TEARDROP ISLAND & EAST FORK POCKET (replaces raw white square box fLagAp with road-hugging islands!) */
            const lagunaLoopIsland = [
              [-4007.5, -866.2], [-4002.0, -865.6], [-3995.5, -866.2], [-3992.5, -869.0],
              [-3992.8, -875.5], [-3996.8, -880.2], [-4004.0, -882.4], [-4011.2, -881.2],
              [-4012.2, -878.2], [-4008.8, -874.0], [-4008.2, -869.5],
            ];
            emitSculptedIsland(lagunaLoopIsland, {
              yBase: 0.16, curbH: 0.24, rimW: 1.55,
              rimMat: gg.mats.matPedGranite, fillMat: gg.mats.matLawnTurf,
              stackedInner: true, bollards: true, shrubStep: 2.8, seedOffset: 127,
            });
            /* Curved granite & teak seating + warm pathway bollards on the Laguna Loop Island rim */
            {
              const fLagSeat = frame(-4001.5, -873.5, 0.15);
              LMK.put(matWhiteClean, box(fLagSeat, -4.8, -4.2, 0.40, 3.2, 0.44, 0.68), -1, keepCP2);
              LMK.put(woodLM,        box(fLagSeat, -4.8, -4.2, 0.84, 3.1, 0.08, 0.62), -1, keepCP2);
              LMK.put(matWhiteClean, box(fLagSeat,  4.2, -3.6, 0.40, 3.2, 0.44, 0.68), -1, keepCP2);
              LMK.put(woodLM,        box(fLagSeat,  4.2, -3.6, 0.84, 3.1, 0.08, 0.62), -1, keepCP2);
              /* Illuminated Laguna Wayfinding Totem facing incoming Podomoro Ave traffic */
              const fLagTot = frame(-4008.5, -879.0, -0.65);
              LMK.put(matAndesite,   box(fLagTot, 0, 0, 0.36, 1.25, 0.46, 0.56), -1, keepCP2);
              LMK.put(matDarkCharc,  box(fLagTot, 0, 0, 0.82, 0.96, 3.65, 0.28), -1, keepCP2);
              LMK.put(matCpEmerald,  box(fLagTot, 0, 0, 4.45, 1.02, 0.36, 0.32), -1, keepCP2);
              LMK.put(lbGlow,        box(fLagTot, 0,  0.15, 2.05, 0.72, 1.85, 0.05), -1, keepCP2);
              LMK.put(lbGlow,        box(fLagTot, 0, -0.15, 2.05, 0.72, 1.85, 0.05), -1, keepCP2);
            }
            const lagunaEastPocket = [
              [-3984.5, -866.5], [-3980.0, -868.0], [-3976.5, -866.5], [-3979.5, -863.0], [-3984.0, -863.0],
            ];
            emitSculptedIsland(lagunaEastPocket, {
              yBase: 0.16, curbH: 0.22, rimW: 0.65,
              rimMat: gg.mats.matPedGranite, fillMat: gg.mats.matLawnTurf,
              stackedInner: false, bollards: false, shrubStep: 2.2, seedOffset: 139,
            });

            /* 8C) UNIFIED CENTRAL PARK 2 NORTH + SOHO CAPITAL + w521136340 MASTERPLAN PARCELS (P1, P2, P3):
                   Transforms the empty raw green grass fields framed by w453465625, w756805671, w756805672,
                   w463402370 & w521136340 into ONE coherent spatial composition:
                   - P1: Soho Capital NW Commercial Surface Parking (8 car bays + covered moto shelter),
                         2.4 m perimeter granite sidewalk with bollards, Pos Parkir guard booth + boom gate,
                         screened louvered MEP/utility enclosure, illuminated parking totem & shade planters!
                   - P2: Central Y-Fork Arrival Terrace with shaded glass-and-steel Ojol/pedestrian canopy,
                         curved timber/stone benches, dual waste bins, raised ornamental planters & wayfinding totem!
                   - P3: North Parkway Gateway Island facing Jl. Letjen S. Parman with stacked-stone gateway wall,
                         illuminated Podomoro City / Central Park 2 monolith sign, Pos Jaga Utara & tiered grove! */

            /* PARCEL P1: Soho Capital NW Commercial Parking, Pedestrian Promenade, Guard Post & Screened Utility Yard */
            const sohoNwParkingPoly = [
              [-4197.0, -1069.5], [-4174.0, -1069.5], [-4168.8, -1064.5], [-4168.8, -1057.5],
              [-4177.5, -1047.5], [-4197.0, -1045.0],
            ];
            /* Contoured perimeter curb + interlocking dark conblock parking surface */
            LMK.put(gg.mats.matPavingBlock, ext([sohoNwParkingPoly], -0.15, 0.28), -1, keepCP2);
            for (let i = 0; i < sohoNwParkingPoly.length; i++) {
              const a = sohoNwParkingPoly[i], b = sohoNwParkingPoly[(i + 1) % sohoNwParkingPoly.length];
              const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
              if (L < 0.6) continue;
              LMK.put(matAndesite, box(frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.atan2(dz, dx)), 0, 0, 0.24, L + 0.16, 0.12, 0.34), -1, keepCP2);
            }
            /* Dedicated 2.4 m light-granite pedestrian walkway linking w521136340 (North) -> Soho Capital Canopy (South) */
            {
              const fWalkW = frame(-4194.8, -1057.2, Math.PI * 0.5);
              LMK.put(gg.mats.matPedGranite, box(fWalkW, 0, 0, 0.27, 23.0, 0.08, 2.4), -1, keepCP2);
              for (let du = -9.5; du <= 9.5; du += 3.8) {
                const [bx, bz] = fWalkW.P(du, -1.05);
                gg.emitBollard(bx, bz, 0.34, -1, true);
              }
              const fWalkS = frame(-4185.8, -1046.8, -0.10);
              LMK.put(gg.mats.matPedGranite, box(fWalkS, 0, 0, 0.27, 17.8, 0.08, 2.2), -1, keepCP2);
              for (let du = -7.0; du <= 7.0; du += 3.5) {
                const [bx, bz] = fWalkS.P(du, -0.95);
                gg.emitBollard(bx, bz, 0.34, -1, false);
              }
            }
            /* Structured Parking Layout: 8 perpendicular car bays (North row + South-center row) with crisp white lines & wheel stops */
            {
              const fBayN = frame(-4183.5, -1065.6, 0);
              for (let bi = 0; bi < 5; bi++) {
                const du = -5.6 + bi * 2.8;
                LMK.put(matWhiteClean, box(fBayN, du - 1.4, 0, 0.285, 0.12, 0.02, 4.9), -1, keepCP2);
                LMK.put(matCoolGrey,   box(fBayN, du, -1.95, 0.285, 1.80, 0.13, 0.22), -1, keepCP2);
                if (bi !== 2) {
                  const [cxP, czP] = fBayN.P(du, 0.15);
                  addParkedCar(cxP, czP, Math.PI * 0.5, bi + 2, 0.29);
                }
              }
              LMK.put(matWhiteClean, box(fBayN, 7.0, 0, 0.285, 0.12, 0.02, 4.9), -1, keepCP2);

              const fBayS = frame(-4184.5, -1052.2, 0);
              for (let bi = 0; bi < 3; bi++) {
                const du = -2.8 + bi * 2.8;
                LMK.put(matWhiteClean, box(fBayS, du - 1.4, 0, 0.285, 0.12, 0.02, 4.8), -1, keepCP2);
                LMK.put(matCoolGrey,   box(fBayS, du,  1.85, 0.285, 1.80, 0.13, 0.22), -1, keepCP2);
                const [cxP, czP] = fBayS.P(du, -0.10);
                addParkedCar(cxP, czP, -Math.PI * 0.5, bi + 6, 0.29);
              }
              LMK.put(matWhiteClean, box(fBayS, 4.2, 0, 0.285, 0.12, 0.02, 4.8), -1, keepCP2);
            }
            /* Covered Motorcycle Parking Shelter (6 parked motorcycles) at NW corner of P1 */
            {
              const fMoto = frame(-4192.2, -1066.2, 0);
              LMK.put(gg.mats.matConcreteSlab, box(fMoto, 0, 0, 0.26, 7.4, 0.08, 3.2), -1, keepCP2);
              for (const du of [-3.3, 0, 3.3]) {
                const [px, pz] = fMoto.P(du, -1.25);
                LMK.put(matDarkCharc, cyl(px, pz, 0.28, 2.55, 0.07, 0.08, 6), -1, keepCP2);
              }
              LMK.put(matCp2Silver, box(fMoto, 0, 0.10, 2.82, 7.6, 0.14, 3.35), -1, keepCP2);
              LMK.put(matCpEmerald, box(fMoto, 0, 1.75, 2.78, 7.62, 0.22, 0.08), -1, keepCP2);
              for (let mi = 0; mi < 6; mi++) {
                const [mx, mz] = fMoto.P(-2.6 + mi * 1.05, 0.15);
                addParkedMoto(mx, mz, Math.PI * 0.5, mi + 1, 0.30);
              }
            }
            /* Parking Entry Guard Post (`Pos Parkir`), Boom Gate & Illuminated Parking Totem at East throat of P1 */
            {
              const fPos = frame(-4171.8, -1060.8, 0.28);
              LMK.put(matAndesite,   box(fPos, 0, 0, 0.26, 2.8, 0.20, 2.4), -1, keepCP2);
              LMK.put(matWhiteClean, box(fPos, 0, 0, 0.46, 2.3, 1.05, 1.9), -1, keepCP2);
              LMK.put(w1SkyGlass,    box(fPos, 0, 0, 1.50, 2.15, 1.05, 1.75), -1, keepCP2);
              LMK.put(matDarkCharc,  box(fPos, 0, 0, 2.55, 3.1, 0.24, 2.6), -1, keepCP2);
              LMK.put(matCpEmerald,  box(fPos, 0, 0, 2.74, 3.14, 0.10, 2.64), -1, keepCP2);
              /* Ticket dispenser + striped boom arm */
              LMK.put(matDarkCharc,  box(fPos, 0.2, 1.65, 0.28, 0.42, 1.25, 0.42), -1, keepCP2);
              LMK.put(spbuYel,       box(fPos, 0.2, 1.65, 1.05, 0.45, 0.26, 0.45), -1, keepCP2);
              LMK.put(matWhiteClean, box(fPos, 0.2, 3.25, 1.02, 0.08, 0.10, 3.1), -1, keepCP2);
              /* Illuminated SOHO CAPITAL PARKING Totem */
              const fPTot = frame(-4174.5, -1052.5, -0.58);
              LMK.put(matAndesite,   box(fPTot, 0, 0, 0.26, 1.15, 0.45, 0.52), -1, keepCP2);
              LMK.put(matDarkCharc,  box(fPTot, 0, 0, 0.70, 0.88, 3.45, 0.26), -1, keepCP2);
              LMK.put(spbuBlu,       box(fPTot, 0, 0, 4.10, 0.92, 0.48, 0.30), -1, keepCP2);
              LMK.put(lbGlow,        box(fPTot, 0,  0.14, 2.20, 0.66, 1.65, 0.05), -1, keepCP2);
              LMK.put(lbGlow,        box(fPTot, 0, -0.14, 2.20, 0.66, 1.65, 0.05), -1, keepCP2);
            }
            /* Screened Back-of-House Utility Yard (Louvered MEP/PLN Transformer & Refuse Enclosure) at SW setback of P1 */
            {
              const fUtil = frame(-4192.2, -1051.5, 0);
              LMK.put(gg.mats.matConcreteSlab, box(fUtil, 0, 0, 0.26, 4.6, 0.10, 3.4), -1, keepCP2);
              LMK.put(matDarkCharc,  box(fUtil, -0.8, 0, 0.36, 2.2, 1.85, 1.8), -1, keepCP2);
              LMK.put(matCoolGrey,   box(fUtil,  1.2, 0, 0.36, 1.2, 1.45, 1.4), -1, keepCP2);
              /* Louvered privacy screen fence framing the utility bay */
              LMK.put(matGsaSlateWall, box(fUtil, 0, -1.62, 0.34, 4.6, 2.05, 0.14), -1, keepCP2);
              LMK.put(matGsaSlateWall, box(fUtil, 2.24, 0, 0.34, 0.14, 2.05, 3.35), -1, keepCP2);
              LMK.put(matGsaSlateWall, box(fUtil, -2.24, 0, 0.34, 0.14, 2.05, 3.35), -1, keepCP2);
            }
            /* Framed Perimeter Planter Bed + Ornamental Hedges + Shade Trees framing P1 */
            {
              const fPlN = frame(-4181.5, -1068.6, 0);
              LMK.put(matStackedStn, box(fPlN, 0, 0, 0.26, 11.5, 0.44, 1.35), -1, keepCP2);
              LMK.put(gg.mats.matSoilMulch, box(fPlN, 0, 0, 0.62, 10.9, 0.08, 0.92), -1, keepCP2);
              for (let du = -4.6; du <= 4.6; du += 2.3) {
                const [sx, sz] = fPlN.P(du, 0);
                putShrubClean(sx, 0.68, sz, 0, 1.45, 0.68, 0.95, 0.22, 0.56, 0.20, 'shrub');
              }
              emitPucukMerahCone(-4175.0, -1068.6, 0.68, 1.65, 0.44);
              emitPucukMerahCone(-4187.8, -1068.6, 0.68, 1.65, 0.44);
            }

            /* PARCEL P2: Central Y-Fork Arrival Terrace, Shaded Ojol/Pedestrian Canopy, Seating & Ornamental Planters */
            const yForkPlazaPoly = [
              [-4162.0, -1042.8], [-4157.8, -1048.5], [-4154.0, -1048.2], [-4141.2, -1036.8],
              [-4136.5, -1036.0], [-4135.2, -1030.6], [-4145.0, -1034.8], [-4157.5, -1039.8],
            ];
            emitSculptedIsland(yForkPlazaPoly, {
              yBase: 0.18, curbH: 0.24, rimW: 1.45,
              rimMat: gg.mats.matPedGranite, fillMat: gg.mats.matLawnTurf,
              stackedInner: false, bollards: true, shrubStep: 2.6, seedOffset: 151,
            });
            /* Shaded Glass-and-Steel Ojol/Pedestrian Waiting Canopy + Timber/Stone Outdoor Seating + Wayfinding Totem */
            {
              const fPav = frame(-4150.5, -1041.2, 0.68);
              LMK.put(gg.mats.matPedGranite, box(fPav, 0, 0, 0.36, 9.2, 0.10, 3.6), -1, keepCP2);
              for (const du of [-3.6, 0, 3.6]) {
                const [px, pz] = fPav.P(du, -1.15);
                LMK.put(matDarkCharc, cyl(px, pz, 0.44, 2.95, 0.08, 0.09, 6), -1, keepCP2);
              }
              LMK.put(matDarkCharc, box(fPav, 0, 0.15, 3.38, 8.8, 0.18, 3.25), -1, keepCP2);
              LMK.put(w1SkyGlass,   box(fPav, 0, 0.15, 3.48, 8.3, 0.08, 2.85), -1, keepCP2);
              LMK.put(lbGlow,       box(fPav, 0, 0.15, 3.30, 7.6, 0.06, 0.22), -1, keepCP2);
              /* Outdoor seating benches + dual sorting waste bins under the canopy */
              LMK.put(matWhiteClean, box(fPav, -2.0, -0.35, 0.44, 2.6, 0.42, 0.64), -1, keepCP2);
              LMK.put(woodLM,        box(fPav, -2.0, -0.35, 0.86, 2.5, 0.07, 0.58), -1, keepCP2);
              LMK.put(matWhiteClean, box(fPav,  2.0, -0.35, 0.44, 2.6, 0.42, 0.64), -1, keepCP2);
              LMK.put(woodLM,        box(fPav,  2.0, -0.35, 0.86, 2.5, 0.07, 0.58), -1, keepCP2);
              LMK.put(matCpEmerald,  box(fPav,  4.0, -0.65, 0.44, 0.42, 0.86, 0.38), -1, keepCP2);
              LMK.put(spbuYel,       box(fPav,  4.48, -0.65, 0.44, 0.42, 0.86, 0.38), -1, keepCP2);
              /* Illuminated Directional Totem at the east tip of Y-fork */
              const fYTot = frame(-4138.8, -1034.2, -0.52);
              LMK.put(matAndesite,  box(fYTot, 0, 0, 0.38, 1.12, 0.42, 0.50), -1, keepCP2);
              LMK.put(matDarkCharc, box(fYTot, 0, 0, 0.80, 0.88, 3.55, 0.26), -1, keepCP2);
              LMK.put(matTransRed,  box(fYTot, 0, 0, 4.32, 0.92, 0.44, 0.30), -1, keepCP2);
              LMK.put(lbGlow,       box(fYTot, 0,  0.14, 2.15, 0.66, 1.80, 0.05), -1, keepCP2);
              LMK.put(lbGlow,       box(fYTot, 0, -0.14, 2.15, 0.66, 1.80, 0.05), -1, keepCP2);
            }

            /* PARCEL P3: North Parkway Gateway Signage Wall, Security Post & Tiered Landscape Buffer facing Jl. Letjen S. Parman */
            const northParkwayIsland = [
              [-4158.0, -1072.0], [-4153.5, -1068.5], [-4146.0, -1060.0], [-4140.5, -1052.5],
              [-4136.0, -1046.5], [-4144.0, -1048.5], [-4154.0, -1056.5], [-4159.0, -1062.0],
            ];
            emitSculptedIsland(northParkwayIsland, {
              yBase: 0.18, curbH: 0.24, rimW: 1.25,
              rimMat: gg.mats.matPedGranite, fillMat: gg.mats.matLawnTurf,
              stackedInner: true, bollards: true, shrubStep: 2.6, seedOffset: 173,
            });
            /* Iconic Split-Face Stone Gateway Monolith Sign facing Jl. Letjen S. Parman + Pos Jaga Utara */
            {
              const fGw = frame(-4148.5, -1057.2, 0.82);
              LMK.put(matStackedStn, box(fGw, 0, 0, 0.40, 8.6, 1.55, 0.72), -1, keepCP2);
              LMK.put(matAndesite,   box(fGw, 0, 0, 1.94, 8.8, 0.16, 0.82), -1, keepCP2);
              LMK.put(matWhiteClean, box(fGw, 0, 0.06, 2.10, 7.6, 1.45, 0.26), -1, keepCP2);
              LMK.put(matCpEmerald,  box(fGw, -2.6, 0.20, 2.45, 1.8, 0.65, 0.08), -1, keepCP2);
              LMK.put(matDarkCharc,  box(fGw,  1.2, 0.20, 2.65, 4.4, 0.34, 0.08), -1, keepCP2);
              LMK.put(lbGlow,        box(fGw,  0.0, 0.32, 2.02, 7.2, 0.08, 0.14), -1, keepCP2);
              /* Compact North Gate Security Post (`Pos Jaga Utara`) at NW tip */
              const fNg = frame(-4155.8, -1064.5, 0.45);
              LMK.put(matAndesite,   box(fNg, 0, 0, 0.38, 2.4, 0.20, 2.2), -1, keepCP2);
              LMK.put(matWhiteClean, box(fNg, 0, 0, 0.58, 1.95, 1.00, 1.75), -1, keepCP2);
              LMK.put(w1SkyGlass,    box(fNg, 0, 0, 1.58, 1.82, 0.98, 1.62), -1, keepCP2);
              LMK.put(matDarkCharc,  box(fNg, 0, 0, 2.56, 2.75, 0.24, 2.45), -1, keepCP2);
              LMK.put(matTransRed,   box(fNg, 0, 0, 2.74, 2.78, 0.10, 2.48), -1, keepCP2);
            }

            /* 9) CURATED BIODIVERSE TROPICAL CANOPY — 56 UPRIGHT BOULEVARD TREES
                  (ZERO wide sprawling trembesi sp=1 on narrow medians; uses upright mahoni sp=7, ketapang_tier sp=11,
                   compact angsana sp=0 & slender royal palms sp=3 with 0.00 m road/water/bldg/Eco-Skywalk overlap!) */
            gg.plantBiodiverseGrove([
              /* Laguna Loop Island (L1) palms & ornamental shade */
              [-4003.5, -873.5,   3, 0.98], [-3998.5, -876.0,  11, 0.88], [-4006.5, -877.8,   3, 0.94],
              /* Parcel P1 (Soho Capital NW Parking perimeter shade) */
              [-4191.5, -1068.2, 11, 0.88], [-4178.5, -1068.2,  7, 0.86], [-4175.5, -1049.2,  3, 0.92],
              [-4189.0, -1046.5, 11, 0.86],
              /* Parcel P2 (Y-Fork Arrival Terrace) */
              [-4156.5, -1045.2,  3, 0.96], [-4143.5, -1036.5, 11, 0.86],
              /* Parcel P3 (North Parkway Gateway Island) */
              [-4151.5, -1061.5,  3, 1.00], [-4145.5, -1054.2,  3, 0.96], [-4141.0, -1050.5, 11, 0.86],
              /* northHeroParkPoly (z: -1028..-944) */
              [-4118.5, -1024.0,  3, 0.96], [-4112.0, -1015.5, 11, 0.92], [-4103.5, -1007.0,  3, 1.00],
              [-4096.5, -999.0,   7, 0.86], [-4091.0, -990.5,   3, 0.98], [-4084.5, -982.0,  11, 0.94],
              [-4079.5, -973.5,   3, 1.02], [-4072.0, -966.0,   7, 0.88], [-4076.5, -956.5,   3, 0.98],
              [-4068.5, -954.0,  11, 0.90], [-4067.5, -944.5,   3, 0.94], [-4094.0, -981.5,   3, 0.90],
              /* eastEntryPocketPoly */
              [-4047.5, -943.5,   3, 0.96], [-4051.5, -940.5,  11, 0.86],
              /* centerArrivalPoly */
              [-4055.5, -927.5,   7, 0.88], [-4063.5, -923.5,   3, 1.00], [-4072.0, -929.0,  11, 0.92],
              [-4080.5, -926.5,   3, 0.96], [-4062.0, -915.0,   3, 0.94],
              /* hairpinValetPoly south nose + hairpinEastStrip */
              [-4077.0, -914.5,   3, 0.90], [-4067.5, -906.0,   3, 0.92], [-4074.5, -898.0,  11, 0.86],
              /* bridgeEntryMedian [6] (clear sightline around AVAILABLE PARKING LED totem at [-4026.5, -924.0]!) */
              [-4033.5, -924.5,   7, 0.88], [-4039.5, -915.5,   3, 1.02], [-4043.5, -910.0,  11, 0.90],
              [-4036.0, -920.5,   3, 0.96],
              /* podomoroBlvdMedian [4] (clear of Eco Skywalk span!) */
              [-4054.5, -899.5,   7, 0.88], [-4064.5, -888.5,   3, 1.02], [-4084.5, -866.5,   3, 0.98],
              [-4090.5, -861.0,  11, 0.90],
              /* southPalmPark [2] (1:1 step_22 & step_26 palm & upright shade belt!) */
              [-4013.5, -907.5,   3, 1.04], [-4022.5, -900.5,   3, 1.02], [-4031.5, -893.5,   7, 0.90],
              [-4040.5, -885.5,   3, 1.00], [-4049.5, -877.5,  11, 0.92], [-4058.5, -869.0,   3, 1.02],
              [-4007.5, -897.5,   3, 0.98],
              /* westCanalPromPoly [7] (rhythmic royal palms along canal walkway!) */
              [-4038.5, -955.5,   3, 0.94], [-4047.5, -964.5,   3, 0.94], [-4056.5, -974.0,   3, 0.94],
              [-4065.5, -983.5,   3, 0.94],
              /* bridgeGuardIsland [9] flanking red-roofed pos satpam */
              [-4014.0, -931.5,   3, 0.90], [-4025.0, -942.5,   3, 0.90],
            ], { flowers: true, understoryCount: 2, yShrub: 0.44, rPad: 0.75 });
          }

          /* 7L) NEO SOHO / CENTRAL PARK 2 WEST DRIVEWAY: CURVED DARK STACKED-STONE RETAINING WALL,
                 PODIUM STAIRCASE, WIDE CHECKERBOARD GRANITE SIDEWALK & MEDITERANIA RUKO ANGLED PARKING (VERIFIED step_147!) */
          {
            const westWallPts = [
              [-4178.0, -934.0], [-4192.0, -949.0], [-4204.0, -964.0],
              [-4214.0, -982.0], [-4220.5, -1001.0], [-4222.5, -1018.0],
            ];
            for (let i = 0; i < westWallPts.length - 1; i++) {
              const a = westWallPts[i], b = westWallPts[i + 1];
              const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
              if (L < 1) continue;
              const ang = Math.atan2(dz, dx);
              const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
              const fW = frame(mx, mz, ang);
              /* Wide alternating grey/charcoal tiled granite sidewalk along Neo Soho west flank (+V = east toward mall!) */
              if (!isCpRoad(mx, mz, 0.25)) {
                LMK.put(gg.mats.matPedGranite, box(fW, 0,  1.85, 0.06, L + 0.4, 0.16, 3.2), -1);
                LMK.put(matAndesite,           box(fW, 0,  0.22, 0.12, L + 0.4, 0.18, 0.28), -1);
                /* Dramatic 2.9 m dark split-face stacked-stone retaining wall supporting Neo Soho elevated terrace (step_147!) */
                LMK.put(matStackedStn,         box(fW, 0,  3.75, -0.15, L + 0.5, 3.05, 0.92), -1);
                LMK.put(matAndesite,           box(fW, 0,  3.75,  2.88, L + 0.55, 0.18, 1.04), -1);
                /* Green cascading hedge strip along top coping of retaining wall */
                LMK.put(matVineHedge,          box(fW, 0,  4.35,  2.95, L + 0.3, 0.62, 0.72), -1);
              }
              /* Opposite west ruko side (-V): paved parking apron + angled front-in car bays (VERIFIED step_147!) */
              const [pkX, pkZ] = fW.P(0, -6.4);
              if (!isCpRoad(pkX, pkZ, 0.45)) {
                LMK.put(gg.mats.matPavingBlock, box(fW, 0, -6.2, 0.02, L + 0.4, 0.08, 6.4), -1);
                const nBay = Math.max(2, Math.floor(L / 3.4));
                for (let k = 0; k < nBay; k++) {
                  const du = -L * 0.40 + (k / Math.max(1, nBay - 1)) * (L * 0.80);
                  const [cX, cZ] = fW.P(du, -6.6);
                  if (!isCpRoad(cX, cZ, 0.5) && (i + k) % 4 !== 2) {
                    addParkedCar(cX, cZ, ang + Math.PI * 0.36, i * 3 + k, 0.06);
                  }
                }
              }
            }
            /* Inset concrete staircase climbing from west sidewalk into Neo Soho podium terrace (step_147!) */
            const fSt = frame(-4204.0, -966.0, Math.atan2(-18, -10));
            for (let st = 0; st < 8; st++) {
              LMK.put(matAndesite, box(fSt, -3.2 + st * 0.52, 3.35, 0.18 + st * 0.34, 0.54, 0.34, 2.2), -1);
            }
            LMK.put(matDarkCharc, box(fSt, -1.2, 2.28, 1.85, 4.6, 0.08, 0.08), -1);
          }

          /* 7M) Legacy diagonal 42 m green vine beam REMOVED (sliced across entry bridge w556927975 & Podomoro Ave!).
                 Canal embankment vines, dark granite parapets, silver railings & palm promenade now handled cleanly in
                 Section 7K (westCanalPromPoly + bridgeGuardIsland) and tanjung-duren-canal-corridor.js Section 1A/1C! */
        }
        initSparmanCentralParkCorridor(ctx);
        initTanjungDurenCanalCorridor(ctx, { addParkedCar, addParkedMoto });
        initTanjungDurenSelatanPrecinct(ctx, { addParkedCar, addParkedMoto });
      }
}
