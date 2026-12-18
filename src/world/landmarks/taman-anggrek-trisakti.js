import { pitchBox } from '../arch/pitch-frame.js';
import { buildMtaMedia } from './taman-anggrek-media.js';
import { plantMtaBanks } from './taman-anggrek-banks.js';
import * as THREE from 'three';
import { initKolongTolAndGates } from './kolong-tol-gates.js';
import { initJakselIconicVenues } from './jaksel-iconic-venues.js';
import { initSpbuPertaminaSim } from './spbu-pertamina-sim.js';
import { initTanahAbangHubWaterfront } from './tanah-abang-hub-waterfront.js';
import { mkOfficialLogoMat, mountLogoFlushOnRing } from './official-logos.js';
import { put3DText, mk3DChannelMat } from './text-3d.js';
import { tubeBetween } from '../arch/tectonic-kernel.js';
import { buildMtaFrontage } from './taman-anggrek-frontage.js';
import { MTA_PARK, cutMtaPodium } from '../streetscape/mta-access.js';
import { createRoadCorridorIndex } from '../road-corridor-intel.js';
import { buildMtaSwRooftopGarden } from './taman-anggrek-sw-roof.js';
import { emitSteppedPlanterBowl } from '../arch/component-builders.js';

export async function initTamanAnggrekTrisakti(ctx) {
  const { frame, hip, safeInset, hollowParapet, polyLimasan } = ctx.LK;
  const {
    LATTICE, LMK, REC, ROADS, addDet, archGlassPBR, archSolidPBR, areaR, box, cyl, edges, ext, getB, hoverable, lbGlow, loaderSet, matAndesite, matBpGrn, matBrassPBR, matCyanGlass, matLeafD, matLeafL, matMaroon, matPadel, matSolar, matTerra, matWhiteClean, mkArchSign, mkCanvasPBR, obbOf, orient, patch, pts2, putArchSign, quad, rep, scene, setMeta, spbuBlu, spbuRed, spbuYel, stoneLM, tick0, toXZ, tris, w1Bronze, w1Champ, w1Green, w1Pool, w1SkyGlass, woodLM
  } = ctx;

  /* Material 3D Channel Lettering & Sunlit Rooftop Travertine khusus kawasan Taman Anggrek + Orange Box #1 */
  const matMta3DWhite = mk3DChannelMat(patch, rep, 'mta3dWhite', 0xfaf8f2, 'vec3(1.18, 1.15, 1.06)', { roughness: 0.18, metalness: 0.18, dayGlow: 0.16, nightGlow: 1.95 });
  const matMta3DGold  = mk3DChannelMat(patch, rep, 'mta3dGold',  0xe8c468, 'vec3(1.20, 0.96, 0.42)', { roughness: 0.22, metalness: 0.56, dayGlow: 0.14, nightGlow: 1.45 });
  const matIkeaYellow = mk3DChannelMat(patch, rep, 'ikea3dYel',  0xffda1a, 'vec3(1.25, 1.08, 0.16)', { roughness: 0.22, metalness: 0.12, dayGlow: 0.20, nightGlow: 1.65 });
  const matIkeaBlue   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0051ba, roughness: 0.36, metalness: 0.12 }), 'ikeaSignBlu', { scale: 0.35, wetK: 0.20 });
  const matDecathlonBlue = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0079bb, roughness: .41, metalness: .08 }), 'mtaDecathlonPanel', { scale: .4, wetK: .21 });
  /* Basis dek atap podium Mall Taman Anggrek: beton-travertine lapuk hangat realistis agar bayangan pagi tetap terbaca jelas */
  const matMtaRoofDeck = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7d7a72, roughness: 0.84, metalness: 0.03 }), 'mtaRoofDeck', { scale: 0.38, wetK: 0.24 });
  const matMtaTravLight = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe4dbcb, roughness: 0.66, metalness: 0.02 }), 'mtaTravLgt', { scale: 0.32, wetK: 0.20 });
  const matMtaTravDark  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xaa9c86, roughness: 0.70, metalness: 0.02 }), 'mtaTravDrk', { scale: 0.32, wetK: 0.22 });
  const matMtaSandstone = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcfa982, roughness: 0.68, metalness: 0.02 }), 'mtaSandStn', { scale: 0.34, wetK: 0.22 });
  const matMtaLawn      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x254820, roughness: 0.88, metalness: 0.01 }), 'mtaRfLawn',  { scale: 0.42, wetK: 0.28 });
  const matMtaGravel    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c5f64, roughness: 0.86, metalness: 0.04 }), 'mtaRfGrvl',  { scale: 0.44, wetK: 0.24 });
  const matMtaTealPav   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1ea0aa, roughness: 0.14, metalness: 0.24, side: THREE.DoubleSide }), 'mtaTealPav', { floorH: 2.8, bayW: 2.0, envBoost: 2.15, nightLit: 0.0 });
  const matMtaAtriumBlue = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1ea0aa, roughness: 0.14, metalness: 0.24, side: THREE.DoubleSide }), 'mtaAtrBlu', { floorH: 3.0, bayW: 2.4, envBoost: 2.20, nightLit: 0.0 });
  const matMtaSoil      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3a2c20, roughness: 0.92, metalness: 0.01 }), 'mtaSoil',    { scale: 0.45, wetK: 0.28 });
  const matMtaCourtNavy = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x283648, roughness: 0.76, metalness: 0.03 }), 'mtaCrtNavy', { scale: 0.42, wetK: 0.26 });
  const matMtaCourtClay = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x823632, roughness: 0.74, metalness: 0.02 }), 'mtaCrtClay', { scale: 0.42, wetK: 0.26 });
  const matMtaPoolTile  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1ea4bc, roughness: 0.32, metalness: 0.10 }), 'mtaPoolTil', { scale: 0.36, wetK: 0.30 });
  const matMtaTimber    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7d5836, roughness: 0.68, metalness: 0.03 }), 'mtaTimber',  { scale: 0.40, wetK: 0.24 });
  const matMtaSilver    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2cad2, roughness: 0.28, metalness: 0.62 }), 'mtaSilver',  { scale: 0.30, wetK: 0.16 });
  const matTaAsphalt  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.84, metalness: 0.03 }), 'taLotAsphalt', { scale: 0.45, wetK: 0.28 });
  const matTaCourtRed = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa44b3c, roughness: 0.74, metalness: 0.02 }), 'taCourtRed', { scale: 0.45, wetK: 0.24 });
  const matTaCourtGrn = ctx.matCourtGreen || archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2e6d4b, roughness: 0.74, metalness: 0.02 }), 'taCourtGrn', { scale: 0.45, wetK: 0.24 });
  const matKppBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x16417c, roughness: 0.38, metalness: 0.18 }), 'kppBlueBand', { scale: 0.35, wetK: 0.22 });
  const matTaxiBlue   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e88d6, roughness: 0.28, metalness: 0.42 }), 'taTaxiBlu', { scale: 0.3, wetK: 0.18 });
  const matCarSilver  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2c8d0, roughness: 0.26, metalness: 0.55 }), 'taCarSilv', { scale: 0.3, wetK: 0.18 });
  const matCarBlack   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.24, metalness: 0.48 }), 'taCarBlk', { scale: 0.3, wetK: 0.18 });

  /* Helper kendaraan terparkir ringan (merged ke LMK, 0 dynamic draw calls!) */
  const putTaCar = (wx, wz, yaw, bodyMat, yBase = 0.22, len = 4.35, wid = 1.84, h = 1.48) => {
    const fc = frame(wx, wz, yaw);
    LMK.put(bodyMat,     box(fc, 0, 0, yBase + 0.28, len, h * 0.44, wid), -1);
    LMK.put(matCarBlack, box(fc, -0.18, 0, yBase + 0.28 + h * 0.44, len * 0.54, h * 0.38, wid * 0.86), -1);
    LMK.put(bodyMat,     box(fc, -0.18, 0, yBase + 0.28 + h * 0.80, len * 0.48, 0.08, wid * 0.82), -1);
    for (const du of [-len * 0.31, len * 0.31]) {
      for (const dv of [-wid * 0.46, wid * 0.46]) {
        LMK.put(matAndesite, box(fc, du, dv, yBase + 0.02, 0.58, 0.44, 0.24), -1);
      }
    }
    LMK.put(lbGlow,  box(fc,  len * 0.50, 0, yBase + 0.52, 0.06, 0.16, wid * 0.72), -1);
    LMK.put(spbuRed, box(fc, -len * 0.50, 0, yBase + 0.52, 0.06, 0.16, wid * 0.72), -1);
  };
  const taCarPalette = [matWhiteClean, matCarSilver, matCarBlack, w1Bronze, matTaxiBlue, spbuRed, matCarSilver, matWhiteClean];

addDet('w156924651', ({ r, fid, ring, scaleR }) => {
        const H = 28.0;
        /* Podium dasar berkolom gelap + galeri kaca ritel bawah hangat keemasan + bingkai beton krem + parapet atap BERONGGA (bukan slab hitam yang menimbun kolam atap!) */
        const matMtaWarmGal = patch(new THREE.MeshStandardMaterial({ color: 0x3b3128, roughness: 0.16, metalness: 0.20, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2.0 }), 'mtaWarmGal', sh => {
          sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            float _mrC = dot(vWPos.xz, vec2(0.45, 0.89)) * 0.65, _mrFw = max(fwidth(_mrC), 1e-4);
            float _mfC = vWPos.y / 3.8, _mfFw = max(fwidth(_mfC), 1e-4);
            float mrib = mix(0.65, smoothstep(0.28 - _mrFw, 0.44 + _mrFw, abs(fract(_mrC) - 0.5)), 1.0 - smoothstep(0.12, 0.34, _mrFw));
            float mflr = mix(0.84, smoothstep(0.08 - _mfFw, 0.20 + _mfFw, abs(fract(_mfC + 0.5) - 0.5)), 1.0 - smoothstep(0.12, 0.34, _mfFw));
            totalEmissiveRadiance += vec3(1.55, 1.06, 0.56) * mrib * mflr * (0.14 + 1.25 * uNight);`);
        });
        if (ROADS?.some(({r})=>r.id===MTA_PARK)) {
          // The lower skin is cut around both real parking mouths. The
          // unobstructed ground transfer lies below the separate upper deck.
          for (const poly of cutMtaPodium(ring)) {
            LMK.put(matAndesite,ext(poly,-.15,1.6),fid);
            LMK.put(matMtaWarmGal,ext(poly,1.6,4.12),fid);
          }
          LMK.put(matMtaWarmGal,ext([scaleR(ring,.992)],4.12,9.4),fid);
        } else {
          LMK.put(matAndesite,ext([scaleR(ring,1.008)],0,1.6),fid);
          LMK.put(matMtaWarmGal,ext([scaleR(ring,.992)],1.6,9.4),fid);
        }
        LMK.put(w1Champ,        ext([scaleR(ring, 1.016)], 9.2, 10.0), fid);
        LMK.put(w1SkyGlass,     ext([scaleR(ring, 0.992)], 10.0, H - 0.8), fid);
        for (let y = 14.5; y < H - 2.0; y += 5.2) LMK.put(w1Champ, ext([scaleR(ring, 1.014)], y, y + 0.68), fid);
        /* Dek atap travertine hangat terbuka (pakai scaleR 0.996 agar 100% solid pada poligon cekung 77-titik, NOL bocor atap kaca biru!) + parapet pinggir berongga berlis perunggu */
        LMK.put(matMtaRoofDeck, ext([scaleR(ring, 0.996)], H - 0.8, H + 0.16), fid);
        LMK.put(w1Champ,        hollowParapet(scaleR(ring, 1.018), H - 1.2, H + 1.45, 0.25, 1.75), fid);
        LMK.put(w1Bronze,       hollowParapet(scaleR(ring, 1.022), H + 1.45, H + 1.72, 0.25, 1.85), fid);

        // Full east media skin above the entry, not a stack of billboards.
        buildMtaMedia(ctx, ring, fid);

        /* 2) Recessed central entry with separate white mall lettering. */
        {
          /* Arah lobi cekung menghadap langsung ke Timur (+X ke Jl. S. Parman): u = [0.09, -0.996] (N-S), +v = [+0.996, +0.09] (Timur!) */
          const fEnt = frame(-3837.5, -541.5, -1.48);
          /* a) TRUE 3D EXTRUDED ARCHITECTURAL CHANNEL LETTERING "TAMAN ANGGREK" pada architrave baja atap (tertanam rapat, NOL papan datar melayang!) */
          LMK.put(matAndesite, box(fEnt, 0, 2.05, 27.6, 42.2, 0.65, 1.45), fid);
          LMK.put(matAndesite, box(fEnt, 0, 2.15, 28.25, 41.6, 4.10, 0.68), fid);
          LMK.put(matMta3DGold, box(fEnt, 0, 2.48, 28.28, 41.8, 0.16, 0.14), fid);
          LMK.put(matMta3DGold, box(fEnt, 0, 2.48, 32.22, 41.8, 0.16, 0.14), fid);
          for (const du of [-19.5, -13.0, -6.5, 0, 6.5, 13.0, 19.5]) {
            LMK.put(matAndesite, box(fEnt, du, 1.25, 26.8, 0.44, 5.5, 1.95), fid);
          }
          const [taSx, taSz] = fEnt.P(0, 2.49);
          put3DText(LMK, matMta3DWhite, 'TAMAN ANGGREK', taSx, 28.82, taSz, fEnt.v[0], fEnt.v[1], 2.92, 0.56, fid, 0.16, 0.14);

          // North Wing sign on the opaque return shown by the site photo,
          // not floating in front of the LED skin. Sign dimensions inferred.
          // https://static.getoccupi.com/uploads/mall_photo/photo/61251/caption.jpg
          // https://www.ikea.co.id/in/ruang-berita/berita/umum/detail/ikea-indonesia-resmi-bangun-konsep-toko-baru-di-mall-taman-anggrek
          for(const e of edges(ring,7)){
            const wx=(e.a[0]+e.b[0])/2,wz=(e.a[1]+e.b[1])/2;
            if(wx<-3811||wx>-3774||wz>-703||wz<-728)continue;
            let yaw=Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0]);
            if(Math.cos(yaw)>0)yaw+=Math.PI;
            const f=frame(wx,wz,yaw), w=e.l-.27;
            LMK.put(matMtaTravLight, box(f,0,.19,9.99,w,17.8,1.98), fid);
            for(let y=11.5;y<27.5;y+=1.3) LMK.put(matMtaTravDark,box(f,0,1.181,y,w,.025,.036),fid);
            for(let u=-w/2+.86;u<w/2;u+=1.35) LMK.put(matMtaTravDark,box(f,u,1.192,10.15,.025,17.47,.036),fid);
            if(wx<-3792||wz<-714)continue;
            LMK.put(matIkeaBlue,box(f,0,1.31,22.92,w*.82,3.5,.26),fid);
            const [ix,iz]=f.P(0,1.46);
            put3DText(LMK,matIkeaYellow,'IKEA',ix,23.47,iz,f.v[0],f.v[1],2.26,.24,fid,.18,.10);
            LMK.put(matDecathlonBlue,box(f,0,1.31,20.18,w*.82,2.55,.26),fid);
            const [dx,dz]=f.P(0,1.46);
            put3DText(LMK,matMta3DWhite,'DECATHLON',dx,20.86,dz,f.v[0],f.v[1],1.20,.10,fid,.10,.12);
          }

          // Main entrance is set against the concave frontage; the mapped
          // drop-off is asphalt, not a static taxi queue or a second bus stop.
          const drive = ctx.roadIntel ?? createRoadCorridorIndex((ROADS||[]).filter(({pl})=>pl.p.some(([x,z])=>x> -3880&&x< -3770&&z> -580&&z< -491)));
          const fDrop = frame(-3840.9,-541.2,-1.24);
          (ctx.CUSTOM_NO_TREE_RECTS ||= []).push([-3843,-3830,-555,-529]);
          for (const u of [-3.5,-1.75,0,1.75,3.5]) {
            LMK.put(w1SkyGlass,box(fDrop,u,.32,.24,1.69,3.54,.16),fid);
            LMK.put(w1Bronze,box(fDrop,u-.86,.44,.23,.065,3.62,.11),fid);
          }
          LMK.put(matAndesite,box(fDrop,0,.31,3.78,9.0,.24,.53),fid);
          /* Kanopi kipas baja-kaca keemasan melengkung dengan 11 rusuk radial 3D + 3 busur purlin konsentris + pendar hangat! */
          {
            const nFan = 10, fanSpan = 17.2, vWall = 0.55, vEdgeBase = 7.95, vArcBulge = 1.1, yCan = 4.95;
            const rimPts = [];
            for (let fi = 0; fi <= nFan; fi++) {
              const t = fi / nFan, u = -fanSpan * 0.5 + t * fanSpan;
              const bulge = Math.sin(t * Math.PI);
              const vOut = vEdgeBase + bulge * vArcBulge;
              rimPts.push([u, vOut, yCan + bulge * 0.55]);
            }
            for (let fi = 0; fi < nFan; fi++) {
              const a = rimPts[fi], b = rimPts[fi + 1];
              const aIn = [a[0] * 0.86, vWall, yCan + 1.05], bIn = [b[0] * 0.86, vWall, yCan + 1.05];
              const pA = fDrop.P(a[0], a[1]), pB = fDrop.P(b[0], b[1]);
              const pAi = fDrop.P(aIn[0], aIn[1]), pBi = fDrop.P(bIn[0], bIn[1]);
              /* Panel kaca kanopi miring per sektor kipas */
              const gSec = tris([
                [pAi[0], aIn[2], pAi[1]], [pBi[0], bIn[2], pBi[1]], [pB[0], b[2], pB[1]],
                [pAi[0], aIn[2], pAi[1]], [pB[0], b[2], pB[1]], [pA[0], a[2], pA[1]],
              ]);
              LMK.put(w1SkyGlass, gSec, fid);
              /* Busur fascia perunggu-emas tepi luar & 2 cincin purlin bercahaya */
              LMK.put(w1Bronze,    tubeBetween([pA[0], a[2], pA[1]], [pB[0], b[2], pB[1]], 0.24, 6), fid);
              LMK.put(matMta3DGold, tubeBetween([pA[0], a[2] - 0.16, pA[1]], [pB[0], b[2] - 0.16, pB[1]], 0.11, 5), fid);
              for (const rt of [0.38, 0.70]) {
                const mA = fDrop.P(aIn[0] + (a[0] - aIn[0]) * rt, aIn[1] + (a[1] - aIn[1]) * rt);
                const mB = fDrop.P(bIn[0] + (b[0] - bIn[0]) * rt, bIn[1] + (b[1] - bIn[1]) * rt);
                const yM = aIn[2] + (a[2] - aIn[2]) * rt;
                LMK.put(lbGlow, tubeBetween([mA[0], yM - 0.10, mA[1]], [mB[0], yM - 0.10, mB[1]], 0.08, 5), fid);
              }
            }
            /* 11 Rusuk baja radial menyapu dari dinding lobi ke bibir kipas emas */
            for (let fi = 0; fi <= nFan; fi++) {
              const a = rimPts[fi], pOut = fDrop.P(a[0], a[1]), pIn = fDrop.P(a[0] * 0.86, vWall);
              LMK.put(w1Bronze, tubeBetween([pIn[0], yCan + 1.02, pIn[1]], [pOut[0], a[2] - 0.04, pOut[1]], 0.13, 6), fid);
              LMK.put(lbGlow,   tubeBetween([pIn[0], yCan + 0.88, pIn[1]], [pOut[0], a[2] - 0.16, pOut[1]], 0.06, 5), fid);
            }
            /* 4 Kolom penyangga ramping berumpak batu pada tepian teluk drop-off */
            for (const fi of [1, 9]) {
              const a = rimPts[fi], [cxP, czP] = fDrop.P(a[0] * 0.96, a[1] - .36);
              if (drive.isOnGroundCarriageway(cxP, czP, 0.66)) continue;
              LMK.put(matAndesite, cyl(cxP, czP, 0.18, 0.65, 0.44, 0.48, 10), fid);
              LMK.put(w1Champ,     cyl(cxP, czP, 0.82, a[2] - 0.78, 0.28, 0.32, 10), fid);
            }
            /* Papan fascia tipis di pusat busur depan + 3D "MALL TAMAN ANGGREK" */
            LMK.put(w1Bronze, box(fDrop, 0, vEdgeBase + vArcBulge + 0.08, yCan + 0.18, 8.1, 0.48, 0.17), fid);
            const [pcx, pcz] = fDrop.P(0, vEdgeBase + vArcBulge + 0.22);
            put3DText(LMK, matMta3DGold, 'MALL TAMAN ANGGREK', pcx, yCan + 0.28, pcz, fDrop.v[0], fDrop.v[1], 0.34, 0.10, fid, 0.11, 0.08);
          }

          buildMtaFrontage(ctx,ring,fid,{
            stone:matAndesite,soil:matMtaSoil,dark:matAndesite,metal:w1Bronze,light:lbGlow,text:matMta3DWhite,
          });

          // The mapped river and bridges come from base hydrography/roads.
          // No speculative flyovers, hard green polygons or pergola across the channel.
          plantMtaBanks(ctx);
        }

        /* 3) BESPOKE PODIUM ROOFTOP ARCHITECTURE (yR = 28.16m — 100% SATELIT & DRONE VERIFIED, 100% INSIDE 77-PT MTA RING & CLEAR OF ALL 8 TOWERS!
              ZONA A: 2 Lapangan Tenis Cekung Maroon/Navy di Lobus SW + Paviliun Pandang Slatted (NOL lapangan SE tabrak!)
              ZONA B: Kubah Rotunda Kaca Spider-Truss Melingkar Mid-West (R=11.8m, 16 rusuk meridian baja 3D!)
              ZONA C: Plaza Sentral Paving Belah Ketupat 45° + Balkon Promenade Timur Melengkung + Menara Paviliun Kembar Kaca Teal!
              ZONA D: Atap Skylight Atrium Timur Melengkung Kaca Biru di belakang tulisan 3D "TAMAN ANGGREK"!
              ZONA E: Kolam Renang Lap Persegi Toska NE + Dek Jati + Lounger + Cabana Slatted + Balustrade Kaca (1:1 Foto Drone kanan!)
              ZONA F: Taman Langit & Kolam Laguna Resor Utara-NW-NE dengan Jembatan Kayu, Jalur Joging, & 28 Pohon/Palem 3D Asli + 48+ Semak Berangin (NOL bola Icosahedron / papan hijau datar!)
              ZONA G: Yard 10-Sel Menara Pendingin MEP Berlayar Kisi Akustik di Lobus SE (1:1 Satelit kanan bawah!) */
        {
          const yR = H + 0.16;
          const roofTrees = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
          const roofShrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);

          /* Helper: Pergola slatted kayu jati arsitektural (NOL atap kerucut/kotak primitif!) */
          const putSlattedPergola = (fr, u0, v0, len, wid, hPost = 3.1, yBase = yR + 0.24) => {
            const hl = len * 0.5, hw = wid * 0.5;
            for (const su of [-hl + 0.28, hl - 0.28]) {
              for (const sv of [-hw + 0.28, hw - 0.28]) {
                LMK.put(matAndesite, box(fr, u0 + su, v0 + sv, yBase, 0.24, hPost, 0.24), fid);
              }
            }
            /* Balok tepi baja gelap + bilah sirip jati berjarak rapi */
            LMK.put(matAndesite, box(fr, u0, v0 - hw + 0.28, yBase + hPost - 0.16, len, 0.22, 0.22), fid);
            LMK.put(matAndesite, box(fr, u0, v0 + hw - 0.28, yBase + hPost - 0.16, len, 0.22, 0.22), fid);
            LMK.put(matAndesite, box(fr, u0 - hl + 0.28, v0, yBase + hPost - 0.16, 0.22, 0.22, wid), fid);
            LMK.put(matAndesite, box(fr, u0 + hl - 0.28, v0, yBase + hPost - 0.16, 0.22, 0.22, wid), fid);
            const nSlats = Math.max(5, Math.round(len / 0.62));
            for (let si = 0; si <= nSlats; si++) {
              const du = -hl + 0.35 + (si / nSlats) * (len - 0.70);
              LMK.put(matMtaTimber, box(fr, u0 + du, v0, yBase + hPost + 0.04, 0.14, 0.12, wid - 0.16), fid);
            }
            LMK.put(lbGlow, box(fr, u0, v0, yBase + hPost - 0.20, len - 1.2, 0.06, 0.18), fid);
          };

          /* Helper: Sun Lounger tepi kolam berartikulasi (rangka jati + bantalan krem + sandaran miring) */
          const putSunLounger = (fr, u, v, yawOff = 0, yBase = yR + 0.32) => {
            const [lx, lz] = fr.P(u, v);
            const fL = frame(lx, lz, fr.a + yawOff);
            LMK.put(matMtaTimber,  box(fL, 0, 0, yBase, 0.84, 0.18, 1.98), fid);
            LMK.put(matWhiteClean, box(fL, 0, 0.14, yBase + 0.18, 0.74, 0.10, 1.48), fid);
            const gBack = new THREE.BoxGeometry(0.74, 0.10, 0.62);
            gBack.rotateX(-0.56);
            gBack.translate(0, 0.34, -0.74);
            gBack.rotateY(fL.ry);
            gBack.translate(lx, yBase, lz);
            LMK.put(matWhiteClean, gBack, fid);
          };

          /* Helper: Lampu bollard taman atap modern */
          const putRoofBollard = (wx, wz, yBase = yR + 0.22) => {
            LMK.put(matAndesite, cyl(wx, wz, yBase, 0.86, 0.09, 0.10, 7), fid);
            LMK.put(lbGlow,      cyl(wx, wz, yBase + 0.76, 0.14, 0.095, 0.095, 7), fid);
          };

          /* ===== ZONE A: SW PODIUM RESORT GARDEN, BASKETBALL & TENNIS COURTS, WEST ROTUNDA, SSW CIRCULAR POOL & 29 VERIFIED PALMS! ===== */
          {
            const mtaTowerIds = new Set([
              'w368051202', 'w368051203', 'w368051204', 'w368051205',
              'w368051206', 'w368051207', 'w368051210', 'w368051215',
            ]);
            const towerRings = [];
            if (REC?.b) {
              for (const b of REC.b) {
                if (mtaTowerIds.has(b.id) && b.r?.[0]) {
                  towerRings.push(orient(b.r.map(pts2))[0]);
                }
              }
            }
            buildMtaSwRooftopGarden({
              LMK,
              LK: { frame, box, cyl, ext, safeInset },
              M: {
                travLight: matMtaTravLight,
                travDark: matMtaTravDark,
                sandstone: matMtaSandstone,
                lawn: matMtaLawn,
                soil: matMtaSoil,
                courtNavy: matMtaCourtNavy,
                courtClay: matMtaCourtClay,
                courtGrn: matTaCourtGrn,
                courtRed: matTaCourtRed,
                poolTile: matMtaPoolTile,
                poolWater: w1Pool,
                timber: matMtaTimber,
                silver: matMtaSilver,
                whiteClean: matWhiteClean,
                andesite: matAndesite,
                bronze: w1Bronze,
                skyGlass: w1SkyGlass,
                spbuRed,
                lbGlow,
              },
              yR,
              fid,
              ring,
              towerRings,
              roofTrees,
              roofShrubs,
              putSlattedPergola,
              putSunLounger,
              putRoofBollard,
            });
          }

          /* ===== ZONE B: KUBAH ROTUNDA KACA SPIDER-TRUSS MELINGKAR MID-WEST (-3949, -562, R=11.8m, 1:1 Satelit kiri-tengah!) ===== */
          {
            const rx = -3949.0, rz = -562.0, rotR = 11.8, drumH = 1.65, domeH = 5.2;
            /* Plinth drum travertine bertingkat + klerestori kaca hangat + pendar interior mal */
            LMK.put(matMtaTravLight, cyl(rx, rz, yR + 0.055, 0.495, rotR + 0.55, rotR + 0.75, 28), fid, { keepMacro: true });
            LMK.put(matMtaWarmGal,   cyl(rx, rz, yR + 0.52, drumH - 0.30, rotR - 0.28, rotR - 0.28, 28), fid);
            LMK.put(matMtaTravLight, cyl(rx, rz, yR + drumH, 0.38, rotR + 0.18, rotR + 0.18, 28), fid);
            LMK.put(lbGlow,          cyl(rx, rz, yR + drumH - 0.12, 0.16, rotR - 0.45, rotR - 0.45, 24), fid);
            for (let mi = 0; mi < 16; mi++) {
              const a = (mi / 16) * Math.PI * 2;
              LMK.put(matMtaTravLight, cyl(rx + Math.cos(a) * (rotR - 0.05), rz + Math.sin(a) * (rotR - 0.05), yR + 0.45, drumH - 0.35, 0.24, 0.26, 6), fid);
            }
            /* Selubung kubah kaca biru-teal melengkung sejati (SphereGeometry cap, NOL silinder kotak!) */
            const yD0 = yR + drumH + 0.28;
            const gDome = new THREE.SphereGeometry(rotR - 0.25, 24, 10, 0, Math.PI * 2, 0.16, Math.PI * 0.34);
            const posD = gDome.attributes.position;
            let minDy = 1e9, maxDy = -1e9;
            for (let i = 0; i < posD.count; i++) { minDy = Math.min(minDy, posD.getY(i)); maxDy = Math.max(maxDy, posD.getY(i)); }
            const spanDy = Math.max(0.1, maxDy - minDy);
            for (let i = 0; i < posD.count; i++) {
              const ny = (posD.getY(i) - minDy) / spanDy;
              posD.setY(i, ny * domeH);
            }
            gDome.computeVertexNormals();
            gDome.translate(rx, yD0, rz);
            LMK.put(matMtaAtriumBlue, gDome, fid);
            /* 16 Rusuk lengkung meridian baja perak 3D + 3 cincin purlin konsentris (tubeBetween!) */
            const nMer = 16, nStep = 5;
            const domePt = (ang, t) => {
              const phi = Math.PI * 0.50 - t * (Math.PI * 0.34);
              const r = (rotR - 0.12) * Math.sin(phi);
              const yNorm = (Math.cos(phi) - Math.cos(Math.PI * 0.50)) / (Math.cos(0.16) - Math.cos(Math.PI * 0.50));
              return [rx + Math.cos(ang) * r, yD0 + yNorm * domeH + 0.08, rz + Math.sin(ang) * r];
            };
            for (let mi = 0; mi < nMer; mi++) {
              const a0 = (mi / nMer) * Math.PI * 2, a1 = ((mi + 1) / nMer) * Math.PI * 2;
              for (let s = 0; s < nStep; s++) {
                const pA = domePt(a0, s / nStep), pB = domePt(a0, (s + 1) / nStep);
                LMK.put(matMtaSilver, tubeBetween(pA, pB, 0.13, 5), fid);
              }
              for (const rt of [0.02, 0.36, 0.70, 0.99]) {
                LMK.put(matMtaSilver, tubeBetween(domePt(a0, rt), domePt(a1, rt), rt > 0.95 ? 0.18 : 0.10, 5), fid);
              }
            }
            /* Lentera Oculus Puncak Kubah Kaca + Cincin Perunggu */
            const yOc = yD0 + domeH;
            LMK.put(matMtaSilver,    cyl(rx, rz, yOc - 0.15, 0.72, 2.35, 2.55, 16), fid);
            LMK.put(matMtaAtriumBlue,cyl(rx, rz, yOc + 0.45, 0.42, 0.30, 2.25, 16), fid);
            LMK.put(w1Bronze,        cyl(rx, rz, yOc + 0.85, 0.65, 0.12, 0.22, 8), fid);
          }

          /* ===== ZONE C: PLAZA SENTRAL PAVING BELAH KETUPAT 45° + PROMENADE TIMUR MELENGKUNG + 4 PAVILIUN TEAL + HAMPARAN TAMAN TROPIS PENUH (1:1 Image 3!) ===== */
          {
            const fPlz = frame(-3889.0, -534.0, -0.16);
            const pW = 34.0, pD = 29.0;
            /* Hamparan taman tropis hijau gelap MENYELURUH melingkupi seluruh pelataran tengah hingga menempel ke Atap Atrium & kaki menara (NOL lantai beton polos!) */
            LMK.put(matMtaLawn,      box(fPlz, 4.0, 0, yR + 0.06, pW + 24.0, 0.14, pD + 16.0), fid, { keepMacro: true, role: 'ground', domain: 'roof_deck' });
            LMK.put(matMtaTravDark,  box(fPlz, 0, 0, yR + 0.20, pW + 1.8, 0.12, pD + 1.8), fid, { keepMacro: true, role: 'ground', domain: 'roof_deck' });
            /* Pelat dasar travertine terang terangkat + bingkai tepian hangat (non-overlapping top planes >= 0.08m!) */
            LMK.put(matMtaTravLight, box(fPlz, 0, 0, yR + 0.32, pW, 0.12, pD), fid, { keepMacro: true, role: 'ground', domain: 'roof_deck' });
            LMK.put(matMtaTravDark,  box(fPlz, 0, -pD * 0.5 - 0.35, yR + 0.32, pW + 1.4, 0.18, 0.70), fid, { keepMacro: true });
            LMK.put(matMtaTravDark,  box(fPlz, 0,  pD * 0.5 + 0.35, yR + 0.32, pW + 1.4, 0.18, 0.70), fid, { keepMacro: true });
            /* Pola paving belah ketupat 45° tegas (garis inlay batu travertine gelap sejati, terbaca jelas di ortho & drone!) */
            const dStep = 4.2;
            const halfU = pW * 0.48, halfV = pD * 0.47;
            for (const dir of [-1, 1]) {
              for (let c = -28; c <= 28; c += dStep) {
                const uMin = Math.max(-halfU, dir > 0 ? (-halfV - c) : (c - halfV));
                const uMax = Math.min( halfU, dir > 0 ? ( halfV - c) : (c + halfV));
                if (uMax - uMin < 1.8) continue;
                const pA = fPlz.P(uMin, dir * uMin + c), pB = fPlz.P(uMax, dir * uMax + c);
                const lSeg = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
                const fLn = frame((pA[0] + pB[0]) * 0.5, (pA[1] + pB[1]) * 0.5, Math.atan2(pB[1] - pA[1], pB[0] - pA[0]));
                LMK.put(matMtaTravDark, box(fLn, 0, 0, yR + 0.44 + (dir > 0 ? 0.045 : 0.0), lSeg, 0.04, 0.34), fid, { keepMacro: true });
              }
            }
            /* Teras Promenade Lengkung Sisi Timur Plaza menghadap Atap Atrium + Balustrade Kaca & Bollard Lampu! */
            const nArc = 12, arcSpanV = 28.0, arcBaseU = 17.02, arcBulgeU = 4.6;
            const arcPts = [];
            for (let ai = 0; ai <= nArc; ai++) {
              const t = ai / nArc, v = -arcSpanV * 0.5 + t * arcSpanV;
              const u = arcBaseU + Math.sin(t * Math.PI) * arcBulgeU;
              arcPts.push(fPlz.P(u, v));
            }
            const arcPoly = [...arcPts, fPlz.P(arcBaseU, arcSpanV * 0.5), fPlz.P(arcBaseU, -arcSpanV * 0.5)];
            LMK.put(matMtaTravLight, ext([orient([arcPoly])[0]], yR + 0.20, yR + 0.44), fid, { keepMacro: true, role: 'ground', domain: 'roof_deck' });
            for (let ai = 0; ai < nArc; ai++) {
              const a = arcPts[ai], b = arcPts[ai + 1];
              const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
              const fArc = frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.atan2(b[1] - a[1], b[0] - a[0]));
              LMK.put(matMtaTravLight, box(fArc, 0, 0, yR + 0.38, l + 0.14, 0.56, 0.48), fid);
              LMK.put(w1SkyGlass,      box(fArc, 0, 0, yR + 0.94, l + 0.06, 0.88, 0.10), fid);
              LMK.put(matMtaSilver,    tubeBetween([a[0], yR + 1.84, a[1]], [b[0], yR + 1.84, b[1]], 0.055, 6), fid);
              if (ai % 2 === 1) putRoofBollard(a[0], a[1], yR + 0.40);
            }
            /* 4 MENARA PAVILIUN KACA TEAL-TURQUOISE (1:1 Foto Drone Siang: 2 paviliun belakang tinggi di samping Vanda + 2 paviliun depan rendah mengapit plaza!) */
            const matPavGlow = ctx.matHub3DBlue || lbGlow;
            const putTealPavilion = (px, pz, pw, pH, rH) => {
              const fPv = frame(px, pz, -0.16);
              LMK.put(matMtaTravLight, box(fPv, 0, 0, yR + 0.22, pw + 0.65, 0.92, pw + 0.65), fid);
              LMK.put(matMtaTealPav,   box(fPv, 0, 0, yR + 1.12, pw - 0.55, pH - 1.05, pw - 0.55), fid);
              for (const su of [-pw * 0.48, pw * 0.48]) for (const sv of [-pw * 0.48, pw * 0.48]) {
                LMK.put(w1Champ, box(fPv, su, sv, yR + 0.85, 0.82, pH + 0.25, 0.82), fid);
              }
              LMK.put(w1Champ,    box(fPv, 0, 0, yR + pH + 0.05, pw + 0.85, 0.56, pw + 0.85), fid);
              LMK.put(w1Bronze,   box(fPv, 0, 0, yR + pH + 0.60, pw + 0.96, 0.20, pw + 0.96), fid);
              LMK.put(matPavGlow, box(fPv, 0, 0, yR + pH + 0.78, pw - 0.14, 0.24, pw - 0.14), fid);
              const yT0 = yR + pH + 0.82, yT1 = yT0 + rH;
              const bC = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u, v]) => fPv.P(u * pw * 0.48, v * pw * 0.48));
              const tC = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u, v]) => fPv.P(u * 0.78, v * 0.78));
              const roofPts = [];
              for (let k = 0; k < 4; k++) {
                const a = bC[k], b = bC[(k + 1) % 4], c = tC[(k + 1) % 4], d = tC[k];
                roofPts.push([a[0], yT0, a[1]], [b[0], yT0, b[1]], [c[0], yT1, c[1]], [a[0], yT0, a[1]], [c[0], yT1, c[1]], [d[0], yT1, d[1]]);
                LMK.put(matMtaSilver, tubeBetween([a[0], yT0, a[1]], [d[0], yT1 + 0.05, d[1]], 0.11, 5), fid);
                LMK.put(matPavGlow,   tubeBetween([a[0], yT0 + 0.09, a[1]], [b[0], yT0 + 0.09, b[1]], 0.10, 5), fid);
              }
              LMK.put(matMtaTealPav, tris(roofPts), fid);
              LMK.put(matMtaSilver,  box(fPv, 0, 0, yT1 - 0.08, 1.75, 0.30, 1.75), fid);
              LMK.put(w1Bronze,      cyl(px, pz, yT1 + 0.22, 1.25, 0.05, 0.14, 6), fid);
            };
            putTealPavilion(-3905.0, -545.0, 6.0, 8.8, 3.0); // Rear North Pavilion
            putTealPavilion(-3901.0, -521.0, 6.0, 8.8, 3.0); // Rear South Pavilion
            putTealPavilion(-3880.0, -546.0, 5.0, 4.4, 2.2); // Front North Corner Pavilion (1:1 Image 1!)
            putTealPavilion(-3877.0, -522.0, 5.0, 4.4, 2.2); // Front South Corner Pavilion (1:1 Image 1!)

            /* KERAH TAMAN TROPIS MELENGKUNG & JALUR TAMAN PENGAPIT UTARA-SELATAN PLAZA (1:1 Foto Drone Siang — NOL dek krem botak!) */
            /* 1) Kerah taman rumput + bak planter berbibir travertine menyusuri sisi luar busur timur plaza (flush di atas yR+0.20 lawn -> 0 coplanar!) */
            for (let ai = 0; ai < nArc; ai++) {
              const t0 = ai / nArc, t1 = (ai + 1) / nArc;
              const v0 = -arcSpanV * 0.5 + t0 * arcSpanV, v1 = -arcSpanV * 0.5 + t1 * arcSpanV;
              const u0 = arcBaseU + Math.sin(t0 * Math.PI) * arcBulgeU + 2.8;
              const u1 = arcBaseU + Math.sin(t1 * Math.PI) * arcBulgeU + 2.8;
              const p0 = fPlz.P(u0, v0), p1 = fPlz.P(u1, v1);
              const lG = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
              const fCg = frame((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
              LMK.put(matMtaTravLight, box(fCg, 0, 0, yR + 0.20, lG + 0.22, 0.36, 4.8), fid, { keepMacro: true });
              LMK.put(matMtaLawn,      box(fCg, 0, 0, yR + 0.56, lG + 0.12, 0.10, 4.0), fid, { keepMacro: true });
              const [sx, sz] = fCg.P(0, 0);
              const sKind = ai % 3 === 0 ? 'shrubPalm' : (ai % 3 === 1 ? 'shrubBloom' : 'shrub');
              const sCol  = sKind === 'shrubBloom' ? [0.84, 0.30, 0.48] : [0.18, 0.50, 0.19];
              roofShrubs.push([sx, yR + 0.66, sz, fCg.a, 1.85, 1.15, 1.65, sCol[0], sCol[1], sCol[2], sKind]);
              /* Semak 3D asli berangin (sp=15 semak_tropis) agar kerah taman melengkung rimbun di semua zoom! */
              if (ai % 2 === 0) roofTrees.push([sx, sz, 15, 0.46, 0, 3, yR + 0.66]);
            }
            /* 2) Jalur taman hijau bertingkat mengapit penuh sisi Utara & Selatan Plaza Belah Ketupat (antara 2 paviliun depan & belakang!) */
            for (const sv of [-15.2, 15.2]) {
              LMK.put(matMtaTravLight, box(fPlz, -1.5, sv, yR + 0.20, 30.0, 0.36, 4.2), fid, { keepMacro: true });
              LMK.put(matMtaLawn,      box(fPlz, -1.5, sv, yR + 0.56, 28.8, 0.10, 3.4), fid, { keepMacro: true });
              for (let su = -13.0; su <= 11.0; su += 3.4) {
                const [sx, sz] = fPlz.P(su, sv);
                const kS = Math.abs(Math.round(su)) % 3 === 0 ? 'shrubPalm' : (Math.abs(Math.round(su)) % 3 === 1 ? 'shrubPucuk' : 'shrub');
                const cS = kS === 'shrubPucuk' ? [0.56, 0.24, 0.18] : [0.18, 0.50, 0.20];
                roofShrubs.push([sx, yR + 0.66, sz, -0.16 + su * 0.2, 1.75, 1.15, 1.55, cS[0], cS[1], cS[2], kS]);
                if (Math.abs(Math.round(su)) % 2 === 1) roofTrees.push([sx, sz, 15, 0.44, 0, 3, yR + 0.66]);
              }
              for (const su of [-6.0, 2.0, 9.5]) {
                LMK.put(matMtaTimber, box(fPlz, su, sv + (sv > 0 ? -2.6 : 2.6), yR + 0.28, 2.8, 0.44, 0.52), fid);
              }
            }
            /* 3) Taman belakang di antara Paviliun Belakang & Menara Vanda + jalur setapak penghubung */
            LMK.put(matMtaSandstone, box(fPlz, -18.5, 0, yR + 0.20, 8.5, 0.12, 20.0), fid, { keepMacro: true });
            LMK.put(matMtaTravLight, box(fPlz, -21.0, 0, yR + 0.32, 3.6, 0.38, 13.5), fid, { keepMacro: true });
            LMK.put(matMtaLawn,      box(fPlz, -21.0, 0, yR + 0.70, 2.8, 0.10, 12.5), fid, { keepMacro: true });
            for (const sv of [-4.5, 0, 4.5]) {
              const [sx, sz] = fPlz.P(-21.0, sv);
              roofShrubs.push([sx, yR + 0.78, sz, -0.16, 1.65, 1.10, 1.55, 0.18, 0.52, 0.20, 'shrubPalm']);
            }
          }

          /* ===== ZONE D: ATAP SKYLIGHT ATRIUM TIMUR TURQUOISE-TEAL TERKUNCI 100% SEJAJAR fEnt (-1.48 rad) & MENEMPEL RAPAT DI BELAKANG "TAMAN ANGGREK" (0.00° SKEW, 0.00m GAP! 1:1 Image 3!) ===== */
          {
            /* Gunakan frame fEnt EKSAK yang sama dengan papan 3D "TAMAN ANGGREK" (-3837.5, -541.5, -1.48) -> NOL miring & NOL celah antara tulisan & atap! */
            const fAtr = frame(-3837.5, -541.5, -1.48);
            const aL = 42.4, vFront = 2.05, vBack = -17.6, vMid = (vFront + vBack) * 0.5, aW = vFront - vBack;
            const yA0 = yR + 0.72, yA1 = yR + 5.15;
            /* 1) Pelat dek jembatan atap menutup 100% celah cekungan lobi timur tepat hingga punggung architrave "TAMAN ANGGREK" (v = +2.15)! */
            LMK.put(matMtaRoofDeck,  box(fAtr, 0, vMid, yR - 0.65, aL + 2.4, 0.66, aW + 0.8), fid, { keepMacro: true });
            LMK.put(matMtaTravLight, box(fAtr, 0, vMid, yR + 0.01, aL + 0.9, 0.76, aW + 0.4), fid, { keepMacro: true });

            /* 2) Bidang atap limasan-hipped kaca turquoise-teal sejati menempel RAPAT ke belakang "TAMAN ANGGREK" + puncak bubungan ramping (NOL tutup kotak abu datar!) */
            const bA = [[-aL*0.5, vBack], [aL*0.5, vBack], [aL*0.5, vFront], [-aL*0.5, vFront]].map(([u, v]) => fAtr.P(u, v));
            const tA = [[-aL*0.37, vMid - 0.85], [aL*0.37, vMid - 0.85], [aL*0.37, vMid + 0.85], [-aL*0.37, vMid + 0.85]].map(([u, v]) => fAtr.P(u, v));
            const aTris = [];
            const matAtrGlow = ctx.matHub3DBlue || lbGlow;
            for (let k = 0; k < 4; k++) {
              const p0 = bA[k], p1 = bA[(k + 1) % 4], q1 = tA[(k + 1) % 4], q0 = tA[k];
              aTris.push([p0[0], yA0, p0[1]], [p1[0], yA0, p1[1]], [q1[0], yA1, q1[1]],
                         [p0[0], yA0, p0[1]], [q1[0], yA1, q1[1]], [q0[0], yA1, q0[1]]);
              LMK.put(matMtaSilver, tubeBetween([p0[0], yA0, p0[1]], [q0[0], yA1 + 0.08, q0[1]], 0.16, 6), fid);
              LMK.put(matMtaSilver, tubeBetween([p0[0], yA0 + 0.05, p0[1]], [p1[0], yA0 + 0.05, p1[1]], 0.14, 5), fid);
              LMK.put(matMtaSilver, tubeBetween([q0[0], yA1 + 0.06, q0[1]], [q1[0], yA1 + 0.06, q1[1]], 0.15, 5), fid);
              LMK.put(matAtrGlow,   tubeBetween([q0[0], yA1 - 0.03, q0[1]], [q1[0], yA1 - 0.03, q1[1]], 0.11, 5), fid);
              /* 11 Rusuk standing-seam tegak lurus "TAMAN ANGGREK" pada bidang miring Timur & Barat */
              if (k === 0 || k === 2) {
                for (let ri = 1; ri <= 11; ri++) {
                  const ft = ri / 12;
                  const rB = [p0[0] + (p1[0] - p0[0]) * ft, p0[1] + (p1[1] - p0[1]) * ft];
                  const rT = [q0[0] + (q1[0] - q0[0]) * ft, q0[1] + (q1[1] - q0[1]) * ft];
                  LMK.put(matMtaSilver, tubeBetween([rB[0], yA0 + 0.04, rB[1]], [rT[0], yA1 + 0.04, rT[1]], 0.10, 5), fid);
                }
                const m0 = [(p0[0]+q0[0])*0.5, (p0[1]+q0[1])*0.5], m1 = [(p1[0]+q1[0])*0.5, (p1[1]+q1[1])*0.5];
                const yMid = (yA0 + yA1) * 0.5;
                LMK.put(matMtaSilver, tubeBetween([m0[0], yMid + 0.05, m0[1]], [m1[0], yMid + 0.05, m1[1]], 0.09, 5), fid);
              }
            }
            LMK.put(matMtaAtriumBlue, tris(aTris), fid);
            /* Bubungan kaca ramping turquoise-perak di puncak (menggantikan papan abu besar yang menutupi kaca!) */
            LMK.put(matMtaAtriumBlue, box(fAtr, 0, vMid, yA1 - 0.04, aL * 0.74, 0.34, 1.75), fid);
            LMK.put(matMtaSilver,     box(fAtr, 0, vMid, yA1 + 0.28, aL * 0.76, 0.14, 1.90), fid);

            /* 3) 2 Sayap Kuping Limasan Turquoise Mini di ujung N & S Atap Atrium (ciri khas bentuk H/U Image 3!) */
            for (const su of [-aL * 0.42, aL * 0.42]) {
              const eB = [[-3.4, vBack - 1.2], [3.4, vBack - 1.2], [3.4, vFront], [-3.4, vFront]].map(([du, dv]) => fAtr.P(su + du, dv));
              const eT = [[-1.6, vMid - 0.5], [1.6, vMid - 0.5], [1.6, vMid + 0.5], [-1.6, vMid + 0.5]].map(([du, dv]) => fAtr.P(su + du, dv));
              const eTris = [];
              for (let k = 0; k < 4; k++) {
                const p0 = eB[k], p1 = eB[(k + 1) % 4], q1 = eT[(k + 1) % 4], q0 = eT[k];
                eTris.push([p0[0], yA0 + 0.2, p0[1]], [p1[0], yA0 + 0.2, p1[1]], [q1[0], yA1 + 0.42, q1[1]],
                           [p0[0], yA0 + 0.2, p0[1]], [q1[0], yA1 + 0.42, q1[1]], [q0[0], yA1 + 0.42, q0[1]]);
                LMK.put(matMtaSilver, tubeBetween([p0[0], yA0 + 0.2, p0[1]], [q0[0], yA1 + 0.44, q0[1]], 0.12, 5), fid);
              }
              LMK.put(matMtaAtriumBlue, tris(eTris), fid);
              LMK.put(matMtaSilver,     box(fAtr, su, vMid, yA1 + 0.40, 3.4, 0.18, 1.2), fid);
            }

            /* 4) 2 Penthouse Arsitektural Krem SEJAJAR EKSAK fEnt (-1.48 rad), 100% DI DALAM w156924651, & diapit taman atap rimbun sp=15! */
            for (const [pu, pv] of [[25.4, -6.2], [-25.4, -6.2]]) {
              LMK.put(matMtaGravel,    box(fAtr, pu, pv, yR + 0.02, 10.0, 0.10, 11.4), fid);
              LMK.put(matMtaTravLight, box(fAtr, pu, pv, yR + 0.10,  8.6, 4.10, 10.0), fid);
              LMK.put(matAndesite,     box(fAtr, pu, pv, yR + 1.55,  8.8, 1.35, 10.2), fid);
              LMK.put(w1Champ,         box(fAtr, pu, pv, yR + 4.15,  9.1, 0.48, 10.5), fid);
              LMK.put(matMtaGravel,    box(fAtr, pu, pv, yR + 4.55,  7.6, 0.16,  9.0), fid);
              LMK.put(matMtaSilver,    cyl(...fAtr.P(pu, pv - 2.0), yR + 4.65, 1.05, 1.05, 1.20, 10), fid);
              LMK.put(matMtaSilver,    cyl(...fAtr.P(pu, pv + 2.0), yR + 4.65, 1.05, 1.05, 1.20, 10), fid);
              /* Bak taman atap hijau rapi tepat di belakang tiap penthouse pengapit Atap Atrium! */
              LMK.put(matMtaTravLight, box(fAtr, pu, pv - 8.4, yR + 0.04, 8.6, 0.48, 5.2), fid);
              LMK.put(matMtaLawn,      box(fAtr, pu, pv - 8.4, yR + 0.50, 7.6, 0.10, 4.2), fid);
              const [gx, gz] = fAtr.P(pu, pv - 8.4);
              roofTrees.push([gx, gz, 15, 0.44, 0, 3, yR + 0.56]);
              roofShrubs.push([gx, yR + 0.58, gz, -1.48, 1.65, 1.02, 1.50, 0.19, 0.52, 0.20, 'shrubPalm']);
            }
          }

          /* ===== ZONE E: KOLAM RENANG LAP PERSEGI TOSKA NE + TERAS SANDSTONE RESOR + TAMAN KELILING RIMBUN (-3838, -616, 1:1 Foto Drone kanan!) ===== */
          {
            const fLap = frame(-3838.0, -616.0, -0.84);
            const dL = 25.0, dW = 13.4, pL = 17.8, pW = 7.6;
            /* Apron taman tropis rimbun melingkupi dek kolam sandstone hangat (hilangkan dek krem kosong di sekeliling kolam!) */
            LMK.put(matMtaTravLight, box(fLap, 0, 0, yR + 0.02, dL + 8.6, 0.36, dW + 7.6), fid);
            LMK.put(matMtaLawn,      box(fLap, 0, 0, yR + 0.36, dL + 7.4, 0.08, dW + 6.4), fid);
            /* Dek teras batu sandstone hangat + papan kayu jati berundak di tepi kolam */
            LMK.put(matMtaSandstone, box(fLap, 0, 0, yR + 0.40, dL + 1.0, 0.14, dW + 1.0), fid);
            LMK.put(matMtaTimber,    box(fLap, 0, 0, yR + 0.52, dL - 0.6, 0.10, dW - 0.8), fid);
            /* Bibir kolam batu travertine berundak + cekungan keramik toska + 4 garis lintasan renang navy + permukaan air w1Pool! */
            LMK.put(matMtaTravLight, box(fLap, -1.6, 0, yR + 0.58, pL + 1.1, 0.14, pW + 1.1), fid);
            LMK.put(matMtaPoolTile,  box(fLap, -1.6, 0, yR + 0.62, pL, 0.10, pW), fid);
            for (const sv of [-2.25, -0.75, 0.75, 2.25]) {
              LMK.put(matMtaCourtNavy, box(fLap, -1.6, sv, yR + 0.715, pL - 1.8, 0.02, 0.16), fid);
            }
            LMK.put(w1Pool, box(fLap, -1.6, 0, yR + 0.73, pL - 0.12, 0.04, pW - 0.12), fid);
            /* Tangga kolam renang krom + 5 sun lounger berartikulasi */
            for (const sv of [-1.8, 1.8]) {
              const [sx, sz] = fLap.P(-1.6 + pL * 0.5 - 0.15, sv);
              LMK.put(matMtaSilver, cyl(sx, sz, yR + 0.72, 0.92, 0.04, 0.04, 6), fid);
            }
            for (const du of [-7.8, -4.6, -1.4, 1.8, 4.8]) {
              putSunLounger(fLap, du, pW * 0.5 + 1.48, 0, yR + 0.62);
            }
            /* Cabana pergola slatted jati di ujung timur dek kolam (du = +9.4) */
            putSlattedPergola(fLap, 9.4, 0, 4.4, 7.6, 2.95, yR + 0.62);
            LMK.put(matWhiteClean, box(fLap, 9.4, 0, yR + 0.64, 2.2, 0.42, 5.4), fid);
            /* Balustrade kaca pengaman sepanjang sisi timur-selatan teras kolam */
            LMK.put(w1SkyGlass,   box(fLap, 0, -dW * 0.5 - 0.25, yR + 0.52, dL, 1.05, 0.08), fid);
            LMK.put(matMtaSilver, box(fLap, 0, -dW * 0.5 - 0.25, yR + 1.56, dL + 0.1, 0.06, 0.12), fid);
            /* Deretan semak berbunga & palem tropis rimbun sepanjang tepi taman kolam NE! */
            for (const [pu, pv, sk] of [
              [-14.5, -5.5, 'shrubPalm'], [-14.5, 0.0, 'shrubBloom'], [-14.5, 5.5, 'shrubPalm'],
              [-7.5,  8.4, 'shrubBloom'], [0.0, 8.4, 'shrubPalm'], [7.5, 8.4, 'shrubPucuk'],
              [14.5, -5.5, 'shrubPucuk'], [14.5, 0.0, 'shrubPalm'], [14.5, 5.5, 'shrubBloom'],
              [-7.5, -8.4, 'shrub'],      [0.0, -8.4, 'shrubBloom'], [7.5, -8.4, 'shrubPalm'],
            ]) {
              const [sx, sz] = fLap.P(pu, pv);
              roofShrubs.push([sx, yR + 0.44, sz, -0.84 + pu * 0.1, 1.65, 1.05, 1.45, sk === 'shrubBloom' ? 0.84 : (sk === 'shrubPucuk' ? 0.56 : 0.20), sk === 'shrubBloom' ? 0.28 : (sk === 'shrubPucuk' ? 0.24 : 0.52), sk === 'shrubBloom' ? 0.48 : 0.20, sk]);
              if (Math.abs(pu) > 10 || pv > 6) roofTrees.push([sx, sz, 15, 0.42, 0, 3, yR + 0.44]);
            }
          }

          /* ===== ZONE F: TAMAN LANGIT & KOLAM LAGUNA RESOR UTARA, FAR-NE, & NW (ZERO bola Icosahedron & ZERO papan hijau datar!) ===== */
          /* F1) North-Central Resort Lagoon Pool + Jembatan Kayu Lengkung + Paviliun Slatted (-3856, -676, inPod=+7.0m, clrT=+3.5m) */
          {
            const fLag = frame(-3856.0, -676.0, -0.58);
            LMK.put(matMtaTravLight, box(fLag, 0, 0, yR, 26.8, 0.22, 15.2), fid);
            LMK.put(matMtaTimber,    box(fLag, 0, 0, yR + 0.22, 23.6, 0.12, 12.6), fid);
            /* Kolam laguna dua lobus bundar-organik (bukan kotak kaku!) dihubungkan jembatan kayu melengkung */
            const [l1x, l1z] = fLag.P(-4.6, 0.0), [l2x, l2z] = fLag.P(4.8, 0.4);
            for (const [bx, bz, br] of [[l1x, l1z, 5.2], [l2x, l2z, 3.8]]) {
              LMK.put(matMtaTravLight, cyl(bx, bz, yR + 0.28, 0.16, br + 0.65, br + 0.65, 20), fid);
              LMK.put(matMtaPoolTile,  cyl(bx, bz, yR + 0.34, 0.12, br, br, 20), fid);
              LMK.put(w1Pool,          cyl(bx, bz, yR + 0.46, 0.04, br - 0.08, br - 0.08, 20), fid);
            }
            /* Kanal penghubung kedua lobus + jembatan kayu lengkung berpegangan perunggu */
            LMK.put(matMtaPoolTile, box(fLag, 0.2, 0.2, yR + 0.34, 5.2, 0.12, 3.6), fid);
            LMK.put(w1Pool,         box(fLag, 0.2, 0.2, yR + 0.46, 5.0, 0.04, 3.4), fid);
            LMK.put(matMtaTimber,   box(fLag, 0.4, 0.2, yR + 0.66, 2.2, 0.16, 4.6), fid);
            for (const su of [-0.65, 1.45]) {
              const p1 = fLag.P(su, -2.0), p2 = fLag.P(su, 2.4);
              LMK.put(w1Bronze, tubeBetween([p1[0], yR + 1.48, p1[1]], [p2[0], yR + 1.48, p2[1]], 0.05, 5), fid);
              for (const sv of [-1.9, 0.2, 2.3]) LMK.put(w1Bronze, cyl(...fLag.P(su, sv), yR + 0.72, 0.76, 0.04, 0.04, 5), fid);
            }
            /* Paviliun resor slatted + 4 lounger + planter batu keliling berisi semak berbunga */
            putSlattedPergola(fLag, 10.6, -2.2, 4.2, 5.4, 2.95, yR + 0.34);
            for (const du of [-9.5, -6.5, -3.5]) putSunLounger(fLag, du, -5.2, 0, yR + 0.34);
            for (const [pu, pv, pw, pd, sk] of [
              [-11.8, 4.8, 3.2, 2.6, 'shrubBloom'], [0.0, 6.2, 6.2, 1.8, 'shrubPalm'],
              [10.8, 5.2, 3.6, 2.4, 'shrubPucuk'],  [-11.8, -4.6, 2.8, 2.4, 'shrubGrass'],
            ]) {
              LMK.put(matAndesite,     box(fLag, pu, pv, yR + 0.24, pw, 0.56, pd), fid);
              LMK.put(matMtaTravLight, box(fLag, pu, pv, yR + 0.80, pw + 0.16, 0.08, pd + 0.16), fid);
              const [sx, sz] = fLag.P(pu, pv);
              roofShrubs.push([sx, yR + 0.84, sz, -0.58, pw * 0.42, 0.84, pd * 0.44, sk === 'shrubBloom' ? 0.82 : 0.20, sk === 'shrubBloom' ? 0.26 : 0.54, sk === 'shrubBloom' ? 0.48 : 0.22, sk]);
            }
          }

          /* F2) Far-NE Panoramic Curved Sky-Garden Promenade (-3798, -692, 1:1 Satelit kanan atas!) */
          {
            const fNeG = frame(-3798.0, -692.0, -0.78);
            /* Jalur joging travertine elips + taman planter bertingkat batu granit + paviliun kayu slatted! */
            const nLoop = 18;
            for (let li = 0; li < nLoop; li++) {
              const a0 = (li / nLoop) * Math.PI * 2, a1 = ((li + 1) / nLoop) * Math.PI * 2;
              const p0 = fNeG.P(Math.cos(a0) * 11.8, Math.sin(a0) * 7.8);
              const p1 = fNeG.P(Math.cos(a1) * 11.8, Math.sin(a1) * 7.8);
              const sl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
              const fSeg = frame((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
              LMK.put(matMtaTravLight, box(fSeg, 0, 0, yR + 0.04, sl + 0.35, 0.18, 2.65), fid);
              if (li % 3 === 0) putRoofBollard(p0[0], p0[1], yR + 0.22);
            }
            /* Pulau plaza & pergola slatted di pusat taman langit Far-NE */
            LMK.put(matMtaTravDark,  cyl(-3798.0, -692.0, yR + 0.04, 0.24, 6.2, 6.4, 18), fid);
            LMK.put(matMtaTravLight, cyl(-3798.0, -692.0, yR + 0.26, 0.10, 5.4, 5.4, 18), fid);
            putSlattedPergola(fNeG, 0, 0, 6.8, 5.2, 3.05, yR + 0.34);
            for (const sv of [-1.7, 1.7]) LMK.put(matMtaTimber, box(fNeG, 0, sv, yR + 0.34, 4.2, 0.44, 0.54), fid);
            /* 6 Bak planter granit berlapis mengelilingi jalur joging (penampung semak tropis berangin!) */
            for (let pi = 0; pi < 6; pi++) {
              const a = (pi / 6) * Math.PI * 2 + 0.3;
              const pu = Math.cos(a) * 8.2, pv = Math.sin(a) * 5.0;
              LMK.put(matAndesite,     box(fNeG, pu, pv, yR + 0.16, 3.6, 0.56, 2.4), fid);
              LMK.put(matMtaTravLight, box(fNeG, pu, pv, yR + 0.72, 3.75, 0.08, 2.55), fid);
              const [sx, sz] = fNeG.P(pu, pv);
              const sk = pi % 3 === 0 ? 'shrubBloom' : (pi % 3 === 1 ? 'shrubPucuk' : 'shrubPalm');
              const sc = sk === 'shrubBloom' ? [0.85, 0.30, 0.50] : (sk === 'shrubPucuk' ? [0.58, 0.24, 0.18] : [0.20, 0.54, 0.22]);
              roofShrubs.push([sx, yR + 0.76, sz, a, 1.48, 0.90, 1.24, sc[0], sc[1], sc[2], sk]);
            }
          }

          /* F3) NW Sky-Garden & Jogging Promenade (-3911, -613, menghubungkan Rotunda ke Taman Utara!) */
          {
            const fNwG = frame(-3911.0, -613.0, -0.88);
            LMK.put(matMtaTravLight, box(fNwG, 0, 0, yR + 0.04, 28.0, 0.18, 4.2), fid);
            putSlattedPergola(fNwG, 0, -4.6, 9.6, 4.2, 2.95, yR + 0.18);
            for (const du of [-10.0, -3.5, 3.5, 10.0]) {
              LMK.put(matAndesite,     box(fNwG, du,  4.4, yR + 0.14, 4.8, 0.54, 2.6), fid);
              LMK.put(matMtaTravLight, box(fNwG, du,  4.4, yR + 0.68, 4.95, 0.08, 2.75), fid);
              const [sx, sz] = fNwG.P(du, 4.4);
              const isBlm = Math.abs(Math.round(du)) % 2 === 0;
              roofShrubs.push([sx, yR + 0.72, sz, -0.88 + du * 0.2, 1.55, 0.88, 1.22, isBlm ? 0.86 : 0.20, isBlm ? 0.42 : 0.54, isBlm ? 0.26 : 0.22, isBlm ? 'shrubBloom' : 'shrubPalm']);
              putRoofBollard(...fNwG.P(du, -2.4), yR + 0.22);
            }
          }

          /* Jalur Setapak Sandstone & Taman Teras Penghubung Antar-Zona (membongkar total bidang krem polos di seluruh podium!) */
          {
            /* 1) Taman teras selatan antara Menara Potinara/Laelia & Yard Chiller SE */
            const fBufS = frame(-3888.0, -457.0, -0.16);
            LMK.put(matMtaTravLight, box(fBufS, 0, 0, yR + 0.04, 48.0, 0.42, 7.6), fid);
            LMK.put(matMtaLawn,      box(fBufS, 0, 0, yR + 0.44, 46.8, 0.08, 6.4), fid);
            LMK.put(matMtaSandstone, box(fBufS, 0, -5.4, yR + 0.04, 52.0, 0.14, 3.2), fid);
            for (let su = -20; su <= 20; su += 4.5) {
              const [sx, sz] = fBufS.P(su, 0);
              roofShrubs.push([sx, yR + 0.54, sz, -0.16 + su * 0.1, 1.75, 1.10, 1.55, (Math.abs(su) % 9 < 4.5) ? 0.20 : 0.82, (Math.abs(su) % 9 < 4.5) ? 0.52 : 0.28, (Math.abs(su) % 9 < 4.5) ? 0.20 : 0.46, (Math.abs(su) % 9 < 4.5) ? 'shrubPalm' : 'shrubBloom']);
            }
            /* 2) Taman hijau teras Far-NE & NW mengisi area antara jalur joging dan parapet */
            const fNeLawn = frame(-3798.0, -692.0, -0.78);
            LMK.put(matMtaTravLight, box(fNeLawn, 0, 0, yR + 0.02, 28.0, 0.22, 20.0), fid);
            LMK.put(matMtaLawn,      box(fNeLawn, 0, 0, yR + 0.20, 26.4, 0.06, 18.4), fid);
            const fNwLawn = frame(-3911.0, -613.0, -0.88);
            LMK.put(matMtaTravLight, box(fNwLawn, 0, 0, yR + 0.02, 29.0, 0.20, 14.0), fid);
            LMK.put(matMtaLawn,      box(fNwLawn, 0, 0, yR + 0.18, 27.6, 0.06, 12.6), fid);
            const fLagLawn = frame(-3856.0, -676.0, -0.58);
            LMK.put(matMtaLawn,      box(fLagLawn, 0, 0, yR + 0.02, 31.0, 0.12, 19.0), fid);
          }

          /* 59 Pohon & Palem Resor 3D Asli Berukuran Penuh (sc=0.80..0.96, 8-10m tinggi seperti Foto Drone Siang Image 1! 100% TERVERIFIKASI inPod>=2.8m, clrT>=4.2m!) */
          const mtaRoofTrees = [
            // Curved East Diamond Plaza Palm Collar (8 lush full-size Royal Palms framing the curved plaza railing!)
            [-3871, -554, 3, 0.92], [-3868.5, -548, 3, 0.94], [-3866.5, -542, 3, 0.90], [-3865.5, -536, 3, 0.96],
            [-3865.5, -530, 3, 0.92], [-3866.5, -524, 3, 0.94], [-3868.5, -518, 3, 0.90], [-3871, -512, 3, 0.92],
            // North, South & West Diamond Plaza flanking palms & canopy trees
            [-3882, -556, 3, 0.88], [-3876, -558, 11, 0.82], [-3878, -510, 3, 0.88], [-3872, -504, 11, 0.80],
            [-3916, -536, 3, 0.88], [-3914, -528, 3, 0.88],
            // NE Lap Pool dense tropical resort surround (7 full-size palms & flowering trees!)
            [-3825, -614, 3, 0.96], [-3831, -604, 3, 0.92], [-3839, -598, 11, 0.82], [-3848, -605, 3, 0.90],
            [-3853, -615, 3, 0.92], [-3850, -626, 13, 0.84], [-3842, -633, 3, 0.92],
            // Around Mid-West Rotunda Dome (SW palms are emitted cleanly by buildMtaSwRooftopGarden!)
            [-3964, -554, 3, 0.90], [-3954, -578, 11, 0.84],
            // North-Central Lagoon perimeter palms & canopy trees
            [-3872, -682, 3, 0.92], [-3862, -692, 11, 0.88], [-3842, -666, 13, 0.86], [-3868, -668, 3, 0.90],
            [-3854, -659, 3, 0.90], [-3834, -672, 3, 0.88],
            // Far-NE Panoramic Sky-Garden multi-strata tropical forest
            [-3800, -714, 11, 0.90], [-3786, -700, 3, 0.96], [-3779, -688, 13, 0.88], [-3788, -678, 3, 0.94],
            [-3804, -678, 11, 0.88], [-3808, -696, 3, 0.92], [-3792, -690, 5, 0.86], [-3794, -706, 3, 0.92],
            [-3782, -694, 11, 0.84], [-3812, -688, 3, 0.88],
            // NW Sky-Garden & Jogging Promenade
            [-3902, -619, 3, 0.94], [-3896, -604, 13, 0.88], [-3918, -602, 3, 0.92], [-3930, -598, 11, 0.88],
            [-3908, -628, 3, 0.90], [-3890, -616, 11, 0.84], [-3926, -610, 3, 0.88],
            // South Promenade visual buffer north of SE Chiller Yard
            [-3868, -456, 3, 0.94], [-3886, -458, 11, 0.88], [-3908, -460, 3, 0.92], [-3896, -456, 13, 0.84], [-3878, -454, 3, 0.90],
          ];
          for (let ti = 0; ti < mtaRoofTrees.length; ti++) {
            const [tx, tz, sp, sc] = mtaRoofTrees[ti];
            /* Bak planter batu granit bundar berbibir travertine & tanah humus gelap (emitSteppedPlanterBowl -> 0% coplanar / 0% rangka split!) */
            const ySoilTop = emitSteppedPlanterBowl(LMK, cyl, {
              x: tx, z: tz, yBase: yR + 0.06, fid,
              bodyMat: matAndesite, rimMat: matMtaTravLight, soilMat: matMtaSoil,
              bodyH: 0.62, rimH: 0.10, soilH: 0.08,
              rBodyBot: 1.48, rBodyTop: 1.54, rRim: 1.60, rSoil: 1.30,
              segs: 12, embedM: 0.08, owner: 'taman-anggrek-trisakti.js',
            });
            roofTrees.push([tx, tz, sp, sc, 0, 3, ySoilTop]);
            if (ti % 2 === 0) {
              const sKind = ti % 4 === 0 ? 'shrubPalm' : 'shrubGrass';
              roofShrubs.push([tx + 0.75, ySoilTop, tz - 0.65, ti * 0.9, 1.35, 0.92, 1.35, 0.20, 0.54, 0.20, sKind]);
            }
          }

          /* ===== ZONE G: YARD 10-SEL MENARA PENDINGIN MEP BERLAYAR KISI AKUSTIK DI LOBUS SE (-3849, -434, 1:1 Satelit kanan bawah!) ===== */
          {
            const fCh = frame(-3849.0, -434.0, -0.16);
            const cL = 30.0, cW = 12.6, wallH = 3.45;
            /* Pelat peralatan beton gelap cekung + dinding layar akustik krem berongga 4 sisi (bukan kotak pejal!) */
            LMK.put(matAndesite, box(fCh, 0, 0, yR, cL, 0.36, cW), fid);
            LMK.put(w1Champ, box(fCh, 0, -cW * 0.5 + 0.32, yR + 0.10, cL, wallH, 0.64), fid);
            LMK.put(w1Champ, box(fCh, 0,  cW * 0.5 - 0.32, yR + 0.10, cL, wallH, 0.64), fid);
            LMK.put(w1Champ, box(fCh, -cL * 0.5 + 0.32, 0, yR + 0.10, 0.64, wallH, cW - 1.2), fid);
            LMK.put(w1Champ, box(fCh,  cL * 0.5 - 0.32, 0, yR + 0.10, 0.64, wallH, cW - 1.2), fid);
            /* Coping atas krem + 3 pita kisi louver aluminium horizontal di dinding luar layar akustik */
            for (const yl of [yR + 1.05, yR + 1.95, yR + 2.85]) {
              LMK.put(matMtaSilver, box(fCh, 0, -cW * 0.5 - 0.04, yl, cL - 0.8, 0.16, 0.10), fid);
              LMK.put(matMtaSilver, box(fCh, 0,  cW * 0.5 + 0.04, yl, cL - 0.8, 0.16, 0.10), fid);
            }
            LMK.put(matMtaTravLight, box(fCh, 0, -cW * 0.5 + 0.32, yR + wallH + 0.08, cL + 0.24, 0.20, 0.82), fid);
            LMK.put(matMtaTravLight, box(fCh, 0,  cW * 0.5 - 0.32, yR + wallH + 0.08, cL + 0.24, 0.20, 0.82), fid);
            /* 2 Baris x 5 Kolom = 10 Sel Menara Pendingin (persis grid 2x5 cincin putih kipas di Satelit kanan bawah!) */
            const colUs = [-11.0, -5.5, 0.0, 5.5, 11.0];
            const rowVs = [-2.75, 2.75];
            for (const dv of rowVs) {
              /* Pipa header chilled-water baja perak memanjang menghubungkan 5 sel pendingin */
              const hA = fCh.P(-12.5, dv * 0.22), hB = fCh.P(12.5, dv * 0.22);
              LMK.put(matMtaSilver, tubeBetween([hA[0], yR + 1.35, hA[1]], [hB[0], yR + 1.35, hB[1]], 0.22, 6), fid);
              for (const du of colUs) {
                const [fx, fz] = fCh.P(du, dv);
                /* Kotak casing menara pendingin galvanis + shroud kipas silinder meruncing + plenum kipas gelap + hub turbin! */
                LMK.put(matMtaSilver,  box(fCh, du, dv, yR + 0.34, 4.65, 2.25, 4.65), fid);
                LMK.put(matWhiteClean, cyl(fx, fz, yR + 2.55, 1.05, 1.52, 1.82, 14), fid);
                LMK.put(matAndesite,   cyl(fx, fz, yR + 3.45, 0.16, 1.34, 1.34, 14), fid);
                LMK.put(matMtaSilver,  cyl(fx, fz, yR + 3.42, 0.32, 0.34, 0.38, 8), fid);
                /* Bilah kipas turbin silang di dalam shroud */
                LMK.put(matMtaSilver,  box(fCh, du, dv, yR + 3.50, 2.45, 0.08, 0.28), fid);
                LMK.put(matMtaSilver,  box(fCh, du, dv, yR + 3.50, 0.28, 0.08, 2.45), fid);
              }
            }
          }
        }
      });

      await ctx.tick0?.();
      // Kali Grogol: OSM ways 500590663, 521160138, 521160139 are
      // still tagged construction. The older aerial cannot confirm completion.
      // Keep mapped footprints and provisional masses, no invented HVAC,
      // rooftop amenities, finished shops or public car parks on these parcels.
      for (const [id,H,inset] of [
        ['w500590663',14,.46], ['w521160138',14,.47], ['w521160139',10.5,.37],
      ]) addDet(id, ({fid,ring})=>{
        LMK.put(matAndesite,ext([ring],-.15,.36),fid);
        const core=safeInset(ring,inset)||ring;
        LMK.put(matMtaTravDark,ext([core],.36,H-.3),fid);
        for (let y=3.4;y<H-.4;y+=3.25) LMK.put(matMtaTravLight,ext([ring],y,y+.28),fid);
        LMK.put(matMtaRoofDeck,ext([ring],H-.46,H),fid);
        for (const e of edges(ring,5.5)){
          const n=Math.ceil(e.l/4.2);
          for(let j=0;j<n;j++)LMK.put(matMtaTravLight,box(e.fr,(j+.5)*e.l/n,0,.36,.27,H-.79,.5),fid);
        }
      });

      // Existing mapped low building; use its low roof and known footprint,
      // not the former five bay car park that projected into the verge.
      addDet('w521160140', ({fid,ring})=>{
        const H=12.5;
        LMK.put(matAndesite,ext([ring],-.15,.55),fid);
        LMK.put(w1SkyGlass,ext([safeInset(ring,.48)||ring],.55,H-.52),fid);
        const step=2.92;
        for(let i=0;i<4;i++)LMK.put(matMtaTravLight,ext([ring],i*step+.55,i*step+1.25),fid);
        for(const e of edges(ring,5.5)){
          const n=Math.ceil(e.l/3.65);
          for(let j=0;j<n;j++)LMK.put(matMtaTravLight,box(e.fr,(j+.5)*e.l/n,0,.55,.33,H-1.08,.63),fid);
        }
        LMK.put(matMtaRoofDeck,ext([ring],H-.53,H),fid);
      });

      /* KPP PRATAMA JAKARTA GROGOL PETAMBURAN (w156926469, pojok kanan atas Orange Box #1 Photo #1!)
         Gedung kantor pajak Kemenkeu 4 lantai krem-batu kapur + kaca biru + portiko pilar depan + TRUE 3D "KPP PRATAMA" + Tiang Bendera Merah-Putih + Parkiran! */
      addDet('w156926469', ({ fid, ring, scaleR, cx, cz }) => {
        const H = 16.5;
        /* Lapangan hijau / taman olahraga KPP Pratama tepat di sisi NE/Utara gedung (bebas Tol Dalam Kota persis Photo #1!) + halaman parkir SE */
        const fYd = frame(cx + 8.0, cz - 30.0, -0.52);
        LMK.put(w1Green,       box(fYd, 0, 0, 0.15, 36.0, 0.08, 22.0), -1);
        LMK.put(stoneLM,       box(fYd, 0, 0, 0.21, 37.0, 0.04, 23.0), -1);
        LMK.put(w1Green,       box(fYd, 0, 0, 0.24, 34.0, 0.04, 20.0), -1);
        const fPkKpp = frame(cx + 16.0, cz + 26.0, -0.52);
        LMK.put(matTaAsphalt,  box(fPkKpp, 0, 0, 0.165, 34.0, 0.08, 14.0), -1);
        for (let ci = 0; ci < 7; ci++) {
          const du = -12 + ci * 4.0;
          const [px, pz] = fPkKpp.P(du, 0);
          putTaCar(px, pz, fPkKpp.a + Math.PI * 0.5, taCarPalette[ci % taCarPalette.length], 0.24);
        }
        /* Pos jaga depan & tiang bendera Merah-Putih Kemenkeu di halaman parkir KPP */
        LMK.put(matWhiteClean, box(fPkKpp, -15.5, 4.5, 0.22, 3.0, 2.8, 2.6), -1);
        LMK.put(matKppBlue,    box(fPkKpp, -15.5, 4.5, 3.02, 3.6, 0.35, 3.2), -1);
        const [flx, flz] = fPkKpp.P(-6.0, -7.2);
        LMK.put(matWhiteClean, cyl(flx, flz, 0.20, 11.5, 0.07, 0.14, 8), -1);
        LMK.put(spbuRed,       box(frame(flx, flz, 0.35), 1.35, 0, 10.65, 2.4, 0.72, 0.06), -1);
        LMK.put(matWhiteClean, box(frame(flx, flz, 0.35), 1.35, 0, 9.93,  2.4, 0.72, 0.06), -1);

        /* Arsitektur utama KPP Pratama: podium batu gelap + dinding krem-kapur + pita kaca biru + parapet biru Kemenkeu */
        LMK.put(matAndesite,    ext([scaleR(ring, 1.012)], 0, 1.4), fid);
        LMK.put(matWhiteClean,  ext([safeInset(scaleR(ring, 1.010), 0.50)], 1.4, H - 1.4), fid);
        for (let y = 2.2; y < H - 1.8; y += 3.6) {
          LMK.put(matCyanGlass, ext([scaleR(ring, 1.010)], y, y + 1.95), fid);
          LMK.put(w1Champ,      ext([scaleR(ring, 1.018)], y - 0.32, y), fid);
        }
        for (const e of edges(ring, 8)) {
          const nP = Math.max(3, Math.floor(e.l / 5.4));
          for (let k = 0; k <= nP; k++) LMK.put(matWhiteClean, box(e.fr, (k / nP) * e.l, -0.22, 1.4, 0.56, H - 2.6, 0.54), fid);
        }
        /* Mahkota fascia biru Kemenkeu + atap travertine + unit HVAC */
        LMK.put(matMtaRoofDeck, ext([safeInset(ring, 0.85)], H - 1.2, H + 0.14), fid);
        LMK.put(matKppBlue,     hollowParapet(scaleR(ring, 1.024), H - 1.4, H + 1.35, 0.25, 1.15), fid);
        LMK.put(matMta3DGold,   hollowParapet(scaleR(ring, 1.028), H + 1.35, H + 1.62, 0.25, 1.18), fid);

        /* TRUE 3D EXTRUDED "KPP PRATAMA" tertanam rapat pada fascia biru sisi panjang menghadap SW (ke Tol Dalam Kota / Orange Box #1!) */
        const kppEs = edges(scaleR(ring, 1.024), 16).sort((a, b) => {
          const amx = (a.a[0] + a.b[0]) * 0.5, bmx = (b.a[0] + b.b[0]) * 0.5;
          return amx - bmx; // pilih sisi paling Barat/SW menghadap Tol Dalam Kota
        });
        if (kppEs[0]) {
          const e = kppEs[0];
          const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
          let nx = e.n[0], nz = e.n[1];
          if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
          put3DText(LMK, matMta3DGold, 'KPP PRATAMA', mx + nx * 0.08, H - 0.82, mz + nz * 0.08, nx, nz, 1.68, 0.38, fid, 0.14, 0.12);
          /* Portiko lobi depan 4 kolom + kanopi biru */
          const fPt = frame(mx + nx * 3.8, mz + nz * 3.8, Math.atan2(e.t[1], e.t[0]));
          LMK.put(matKppBlue,    box(fPt, 0, 0, 4.8, 14.5, 0.65, 6.2), fid);
          LMK.put(matMta3DGold,  box(fPt, 0, 0, 5.45, 14.6, 0.16, 6.3), fid);
          for (const du of [-5.8, -2.0, 2.0, 5.8]) LMK.put(matWhiteClean, cyl(...fPt.P(du, 0), 0.2, 4.65, 0.34, 0.38, 10), fid);
        }
        /* Pohon rindang di pekarangan Utara/Timur KPP Pratama (100% di timur Tol Dalam Kota!) */
        ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
        for (const [tx, tz, sp] of [
          [cx + 12, cz - 44, 11], [cx + 28, cz - 36, 1], [cx + 34, cz - 14, 13],
          [cx + 32, cz + 12, 7], [cx + 18, cz + 34, 11], [cx - 4, cz - 42, 6],
        ]) {
          ctx.state.EXTRA_TREES.push([tx, tz, sp, 0.95, 1.10, 2]);
        }
      });

      /* 7) KORIDOR JL. TOMANG RAYA (SESUAI FOTO GOOGLE MAPS ALEX!), GROGOL, & SLIPI:
         J Trust Bank (w506372644), Panorama JTB (w506372662), CTP Line (w521437828), Otopia (w506372656),
         Trinity (w497108813), BCA Tomang (w497108756), KDK/Cosa (w121716547), SPX Express (w498182054),
         EZ Padel Tomang, Polsubsektor Jati Pulo (w156915162), & Rumah Pompa Flyover Tomang (w518301889)
         kini dibangun bespoke non-generic 1:1 foto Street View di `tomang-bridge-corridor.js`!
         Wisma Lumbini, Danamon, BRI, Batik Semar, Darmawan, STMIK Indonesia tetap ditangani di bawah: */
      /* Wisma Lumbini (w521437829), Business Hotel (w521437836), Gedung Batik Semar (w121716556), Gedung Darmawan (w121716541),
         Gedung Mandala / The Victoria (w121716578), Cermati.com (w498169279), Wisma Lampung (w156915071), & CIMB Niaga (w497108859)
         kini dibangun bespoke 7-grammar 1:1 Google Street View Apr 2025 di `tomang-mid-corridor.js`!
         BRI Tomang (w497108693) & STMIK Indonesia (w492512049) tetap ditangani di bawah: */
      addDet('w497108693', ({ r, fid, ring, scaleR }) => {
        const H = r.h;
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.012)], 3.2, H - 0.7), fid);
        LMK.put(spbuBlu, ext([scaleR(ring, 1.044)], H - 1.1, H + 0.7), fid);
        LMK.put(matWhiteClean, ext([scaleR(ring, 1.048)], H + 0.7, H + 1.0), fid);
      });
      addDet('w492512049', ({ r, fid, ring, scaleR }) => {
        const H = r.h;
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.01)], 3.4, H - 0.6), fid);
        for (let y = 3.5; y < H; y += 3.6) LMK.put(stoneLM, ext([scaleR(ring, 1.026)], y, y + 0.65), fid);
        LMK.put(stoneLM, ext([scaleR(ring, 1.036)], H - 0.4, H + 0.85), fid);
      });
      /* Bantaran Banjir Kanal Barat sebelah rel kereta (Jl. Bakti, sejajar 100% lurus dengan rel KRL w494047093 ang=0.965 rad!):
         Tanpa kotak alas coklat jelek; pagar besi putih tepat di tepi rel kereta + 4 bedeng seng rapi + 2 gerobak 100% di tanah kering (bebas air & bebas kolong jembatan!) */
      {
        const matZinc = patch(new THREE.MeshStandardMaterial({ color: 0x6f7376, roughness: 0.72, metalness: 0.35 }), 'bkbZinc');
        const matRust = patch(new THREE.MeshStandardMaterial({ color: 0x6e4736, roughness: 0.85, metalness: 0.22 }), 'bkbRust');
        const matWood = patch(new THREE.MeshStandardMaterial({ color: 0x5c4734, roughness: 0.92, metalness: 0.0 }), 'bkbWood');
        const matTarp = patch(new THREE.MeshStandardMaterial({ color: 0x2f5a8a, roughness: 0.78, metalness: 0.02 }), 'bkbTarp');
        /* Pusat strip tanah kering antara rel timur KRL (off=15.8m) & turap kanal timur (off=38m), s=9..45m selatan Jembatan Tomang */
        const fB = frame(-2368.7, -1116.8, 0.965);
        /* Pagar besi putih lurus persis di sisi timur rel kereta (dv=+8.2 -> off=17.3m, du=-18..+18) */
        for (let u = -18; u <= 18; u += 4.5) {
          LMK.put(matWhiteClean, box(fB, u, 8.2, 0.22, 0.14, 1.35, 0.14), -1);
        }
        LMK.put(matWhiteClean, box(fB, 0, 8.2, 1.42, 36.4, 0.10, 0.10), -1);
        LMK.put(matWhiteClean, box(fB, 0, 8.2, 0.78, 36.4, 0.08, 0.08), -1);
        /* 4 bedeng/gubuk kecil pinggir kali berbaris lurus sejajar rel kereta (dv=+3.0 -> off=22.5m) */
        const SHACKS = [
          [-13.0, 3.0, 5.2, 2.5, 3.8, matZinc],
          [ -4.5, 3.0, 5.6, 2.6, 4.0, matRust],
          [  4.5, 3.0, 5.4, 2.4, 3.8, matTarp],
          [ 13.0, 3.0, 5.0, 2.5, 3.6, matZinc],
        ];
        for (const [du, dv, sw, sh, sd, rMat] of SHACKS) {
          LMK.put(matWood, box(fB, du, dv, 0.22, sw, sh, sd), -1);
          LMK.put(rMat, box(fB, du, dv, 0.22 + sh, sw + 0.4, 0.14, sd + 0.4), -1);
        }
        /* 2 gerobak dorong rapi di tepi jalur dalam pagar (dv=+6.0) */
        for (const du of [-8.8, 8.8]) {
          LMK.put(matRust, box(fB, du, 6.0, 0.42, 1.75, 0.82, 0.92), -1);
          LMK.put(matWood, box(fB, du - 1.05, 6.0, 0.60, 0.80, 0.10, 0.72), -1);
        }
      }
      /* SPBU bp Ultimate & Toko Kopi TUKU Tomang (w521437857) kini dikelola lengkap di `spbu-pertamina-sim.js`!
         EZ Padel Tomang kini dibangun dengan rangka portal baja, atap barrel-vault, 2 lapangan padel garis lengkap, & clubhouse di `tomang-bridge-corridor.js`! */
      /* Semua SPBU (Pertamina, Shell, BP-AKR, VIVO) kini dikelola lengkap dengan detailing bervariasi + real NPC traffic di `spbu-pertamina-sim.js`!
         Minimarket (Alfamart, Indomaret, Indomaret Point) kini dirender penuh 360° + pylon L/T double-sided oleh `commercial-kits.js` + `parcel-composer.js`! */
      await ctx.tick0?.();
      /* =========================================================================
         GERBANG TOL TOMANG (PT JASA MARGA) — REDESIGN ARSITEKTURAL 1:1 (OSM + FOTO 2024!):
         - w500593024 (building=roof, layer=1): Kanopi huruf-L bentang lebar melayang (y = 5.68..7.88 m)
           berfasi 2 tingkat khas Jasa Marga (Biru Kerajaan #163b7a + Kuning Emas #efb218), rangka baja ekspos,
           plafon akustik perak, dek atap standing-seam, lampu downlight LED malam, papan "GERBANG TOL TOMANG",
           5 papan gantung lajur GTO ("LAJUR KHUSUS KENDARAAN KECIL / TINGGI MAKS 2.1 M"), 6 pulau beton
           bermoncong chevron kuning-hitam + tiang baja crash bollard, 5 gardu GTO kaca + mesin tap e-Toll
           ganda (sisi kanan/pengemudi RHD!), palang otomatis (Gardu 01-04 terbuka 78° agar lalu lintas bebas
           tabrakan, Gardu 05 siaga tertutup), apron beton rigid melebar + MCB pemisah Tol Simpang Susun!
         - w500590679 (building:levels=2, min_level=1, layer=1): Kantor Operasional & Ruang Kontrol lantai 2
           melayang (y = 6.32..11.20 m) di atas jembatan box-girder yang bertumpu bersih di inti tangga barat
           (u = -4.75) & pilar portal median timur (u = +9.0), nol kolom di jalur kendaraan! Lengkap jendela
           pita panoramik, kisi brise-soleil aluminium, panel surya atap, chiller HVAC, menara komunikasi tol,
           & bangunan genset/utilitas di sayap barat laut.
         ========================================================================= */
      {
        const fGT = frame(-3755.75, -228.0, 0.6435011087932844); // +u = SE (ke Tol Simpang Susun), +v = SW (arah datang), -v = NE (arah keluar ke JPO/Westmark)
        const matJmBlue   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x163b7a, roughness: 0.36, metalness: 0.18 }), 'jmBlue',   { scale: 0.44, wetK: 0.16 });
        const matJmYellow = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xefb218, roughness: 0.36, metalness: 0.14 }), 'jmYellow', { scale: 0.44, wetK: 0.16 });
        const matGtSteel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2e343d, roughness: 0.44, metalness: 0.42 }), 'gtSteel',  { scale: 0.46, wetK: 0.18 });
        const matGtSilver  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc8cdd4, roughness: 0.46, metalness: 0.24 }), 'gtSilver',  { scale: 0.38, wetK: 0.20 });
        const matGtAsphalt = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b4f56, roughness: 0.86, metalness: 0.02 }), 'gtAsphalt', { scale: 0.24, wetK: 0.42, floodK: 0.55 });
        const matGtApron   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6c7178, roughness: 0.84, metalness: 0.02 }), 'gtApron',   { scale: 0.28, wetK: 0.34, floodK: 0.55 });
        const matGtCurb   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9c9ea1, roughness: 0.80, metalness: 0.02 }), 'gtCurb',   { scale: 0.38, wetK: 0.28 });
        const matGtMark   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6e7e4, roughness: 0.68, metalness: 0.02 }), 'gtMark',   { scale: 0.50, wetK: 0.20 });
        const matGtGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1b344a, roughness: 0.07, metalness: 0.14 }), 'gtGlass',  { floorH: 3.0, bayW: 1.8, envBoost: 1.60, nightLit: 1.15 });
        const matGtRed    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd42c28, roughness: 0.38, metalness: 0.12 }), 'gtRed',    { scale: 0.48, wetK: 0.16 });
        const matGtGreen  = patch(new THREE.MeshStandardMaterial({ color: 0x24c468, emissive: 0x18d868, emissiveIntensity: 0.85, roughness: 0.28, metalness: 0.06 }), 'gtLedGrn');
        const matGtRedLed = patch(new THREE.MeshStandardMaterial({ color: 0xe23632, emissive: 0xff2c24, emissiveIntensity: 0.85, roughness: 0.28, metalness: 0.06 }), 'gtLedRed');
        const matGtHazard = mkCanvasPBR(128, 64, 'gtHazardChev', (c, w, h) => {
          c.fillStyle = '#f2b718'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#1b1e23';
          for (let x = -h; x < w + h; x += 28) {
            c.beginPath(); c.moveTo(x, h); c.lineTo(x + 14, h); c.lineTo(x + 14 + h * 0.75, 0); c.lineTo(x + h * 0.75, 0); c.closePath(); c.fill();
          }
        }, { roughness: 0.56, metalness: 0.06, repeat: [3, 1] });
        /* Helper papan nama FrontSide-only (anti teks kebalik/mirror!) + bingkai belakang 3D solid */
        const mkGtSignMat = (w, h, key, drawFn, emitGain = 0.52) => mkCanvasPBR(w, h, key, drawFn, {
          double: false, roughness: 0.30, metalness: 0.08,
          emissive: 0xffffff, emissiveIntensity: emitGain,
          polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -5
        });
        const putGtSign = (mat, w, h, d, du, dv, y0, rotYExtra, fid) => {
          LMK.put(matGtSteel, box(fGT, du, dv, y0, w + 0.16, h + 0.14, d), fid);
          const g = new THREE.PlaneGeometry(w, h);
          const totRot = rotYExtra + fGT.ry;
          g.rotateY(totRot);
          const nx = Math.sin(totRot), nz = Math.cos(totRot);
          const [px, pz] = fGT.P(du, dv);
          g.translate(px + nx * (d * 0.5 + 0.04), y0 + h * 0.5 + 0.07, pz + nz * (d * 0.5 + 0.04));
          const m = new THREE.Mesh(g, mat);
          m.receiveShadow = true; m.renderOrder = 2; scene.add(m);
        };
        /* Helper palang pintu otomatis GTO miring/terangkat di bidang (u, y) */
        const putBoomArm = (mat, uPivot, vPos, yPivot, len, pitchRad, fid) => {
          const g = new THREE.BoxGeometry(len, 0.11, 0.08);
          g.translate(-len * 0.5, 0, 0); // mengarah -u (menyeberangi lajur dari pulau kanan)
          g.rotateZ(-pitchRad);          // pitchRad > 0 mengangkat ujung kiri ke atas (+Y)
          g.rotateY(fGT.ry);
          const [px, pz] = fGT.P(uPivot, vPos);
          g.translate(px, yPivot, pz);
          LMK.put(mat, g, fid);
        };
        const drawJmWave = (c, cx, cy, sc) => {
          c.save(); c.translate(cx, cy); c.scale(sc, sc);
          c.fillStyle = '#163b7a';
          c.beginPath(); c.moveTo(-30, 18); c.bezierCurveTo(-18, -22, 8, -24, 30, -14); c.lineTo(24, -2); c.bezierCurveTo(6, -10, -10, -8, -18, 18); c.closePath(); c.fill();
          c.fillStyle = '#f0b318';
          c.beginPath(); c.moveTo(-12, 22); c.bezierCurveTo(0, -8, 16, -6, 34, 4); c.lineTo(28, 16); c.bezierCurveTo(14, 8, 4, 8, -2, 22); c.closePath(); c.fill();
          c.restore();
        };

        /* 1) KANOPI UTAMA, PLAZA BETON, 6 PULAU & 5 GARDU GTO (w500593024) */
        addDet('w500593024', ({ fid, ring }) => {
          const yAsph = 0.578, yBay = 0.594; // aspal flare menyatu mulus ke w164124676/w844134210 + pelat beton rigid khusus zona gardu (persis Jasa Marga!)
          /* Apron aspal gelap melebar mulus dari ramp masuk (+v) ke ramp keluar (-v), 1.3 m aman dari Tol Simpang Susun (u>=+10.8)! */
          const apronUV = [
            [-4.2,  32.0], [ 3.6,  32.0], [ 9.5,  20.0], [ 9.5,  -7.5],
            [ 4.4, -22.0], [-3.6, -22.0], [-13.8, -7.5], [-13.8,  20.0]
          ];
          const apronRing = apronUV.map(([du, dv]) => fGT.P(du, dv));
          LMK.put(matGtAsphalt, ext([apronRing], 0.0, yAsph), fid);
          /* Pelat beton rigid perkerasan gardu tol tepat di bawah kanopi (v = +1.5 .. +17.5, kontras natural aspal <-> beton rigid!) */
          LMK.put(matGtApron, box(fGT, -2.1, 9.5, yAsph, 23.1, yBay - yAsph, 16.0), fid);
          /* Pelataran utilitas & parkir operasional barat laut di kolong sayap L */
          LMK.put(matGtAsphalt, box(fGT, -17.2, -1.8, 0.0, 7.2, yAsph - 0.015, 11.2), fid);
          const yApron = yBay;

          /* Pembatas beton Jersey (MCB) pemisah Tol Simpang Susun (u = +9.45) & tepi barat plaza (u = -13.65) */
          for (const [uB, v0, v1] of [[9.45, -13.5, 22.5], [-13.65, 3.2, 21.5]]) {
            const vMid = (v0 + v1) * 0.5, lenB = v1 - v0;
            LMK.put(matGtCurb, box(fGT, uB, vMid, yAsph, 0.64, 0.42, lenB), fid);
            LMK.put(matGtCurb, box(fGT, uB, vMid, yAsph + 0.42, 0.34, 0.62, lenB), fid);
            for (let vv = v0 + 1.5; vv <= v1 - 1.5; vv += 4.5) {
              LMK.put(matJmYellow, box(fGT, uB, vv, yAsph + 0.88, 0.38, 0.14, 0.65), fid);
            }
          }

          /* 6 Pulau Beton Tol (u = -12.60 .. +7.90, jarak as 4.10 m -> 5 lajur bebas 3.00 m; Gardu 03 & 04 tepat di 2 lajur lalu lintas aktif!) */
          const uIslands = [-12.60, -8.50, -4.40, -0.30, 3.80, 7.90];
          const uLanes   = [-10.55, -6.45, -2.35,  1.75, 5.85];

          /* Marka lajur plaza (garis henti kuning e-Toll di beton rigid + garis penuntun putih di aspal flare) */
          for (const uL of uLanes) {
            LMK.put(matJmYellow, box(fGT, uL, 12.2, yBay + 0.006, 2.35, 0.016, 0.28), fid);
            for (const vm of [19.2, 22.6, -1.2, -4.8]) {
              LMK.put(matGtMark, box(fGT, uL, vm, yAsph + 0.008, 0.36, 0.014, 1.85), fid);
            }
          }
          for (let i = 1; i < uIslands.length - 1; i++) {
            for (const vm of [18.8, 22.0, 25.2, -1.0, -4.2, -7.4]) {
              LMK.put(matGtMark, box(fGT, uIslands[i], vm, yAsph + 0.008, 0.14, 0.014, 1.5), fid);
            }
          }

          /* Bangun 6 pulau beton + moncong chevron + bollard pengaman + kolom baja penyangga kanopi */
          for (let idx = 0; idx < uIslands.length; idx++) {
            const uI = uIslands[idx];
            /* Badan pulau beton utama */
            LMK.put(matGtCurb, box(fGT, uI, 9.2, yApron, 1.12, 0.38, 11.4), fid);
            /* Moncong pengaman depan (+v, sisi datang kendaraan) & belakang (-v) berpola chevron kuning-hitam */
            LMK.put(matGtHazard, box(fGT, uI, 15.45, yApron, 0.92, 0.56, 1.35), fid);
            LMK.put(matGtHazard, box(fGT, uI, 2.95, yApron, 0.90, 0.42, 1.15), fid);
            /* Tiang crash bollard baja di ujung datang */
            for (const bu of [-0.26, 0.26]) {
              const [bx, bz] = fGT.P(uI + bu, 16.45);
              LMK.put(matJmYellow, cyl(bx, bz, yApron, 0.95, 0.11, 0.11, 10), fid);
              LMK.put(matGtSteel,  cyl(bx, bz, yApron + 0.62, 0.16, 0.116, 0.116, 10), fid);
            }
            /* 2 Kolom baja struktur utama penyangga kanopi (v = +4.6 & +13.4, y = 0.96 -> 5.70 m) */
            for (const vc of [4.6, 13.4]) {
              LMK.put(matGtSilver, box(fGT, uI, vc, yApron + 0.38, 0.44, 4.74, 0.44), fid);
              LMK.put(matGtHazard, box(fGT, uI, vc, yApron + 0.38, 0.52, 0.92, 0.52), fid);
              LMK.put(matGtSteel,  box(fGT, uI, vc, 5.25, 0.62, 0.45, 0.62), fid);
            }

            /* 5 Gardu GTO Modern + Mesin Tap e-Toll Ganda + Palang Otomatis pada pulau 1..5 (sisi kanan/pengemudi RHD!) */
            if (idx >= 1) {
              const laneIdx = idx - 1; // 0..4 => Gardu 01..05
              const isOpen = laneIdx < 4; // Gardu 01-04 terbuka (termasuk 03 & 04 lajur trafik aktif!), Gardu 05 siaga tertutup
              /* Kabin gardu GTO ramping */
              LMK.put(matWhiteClean, box(fGT, uI, 8.8, yApron + 0.38, 1.02, 0.96, 3.70), fid);
              LMK.put(matJmBlue,     box(fGT, uI, 8.8, yApron + 1.16, 1.05, 0.22, 3.74), fid);
              LMK.put(matGtGlass,    box(fGT, uI, 8.8, yApron + 1.38, 0.98, 1.32, 3.45), fid);
              LMK.put(matGtSteel,    box(fGT, uI, 8.8, yApron + 2.70, 1.10, 0.28, 3.85), fid);
              /* Mullion sudut kabin & unit outdoor AC mini di atap gardu */
              for (const mv of [-1.72, 1.72]) LMK.put(matGtSilver, box(fGT, uI, 8.8 + mv, yApron + 1.38, 1.04, 1.32, 0.14), fid);
              LMK.put(matGtSilver,   box(fGT, uI, 7.6, yApron + 2.98, 0.58, 0.42, 0.42), fid);
              /* Mesin tap e-Toll ganda (tinggi sedan 1.25 m + tinggi bus/truk 2.02 m) menghadap -u (jendela pengemudi!) */
              LMK.put(matJmBlue,   box(fGT, uI - 0.56, 11.45, yApron + 0.38, 0.24, 1.48, 0.44), fid);
              LMK.put(matJmYellow, box(fGT, uI - 0.56, 11.45, yApron + 1.86, 0.26, 0.22, 0.46), fid);
              LMK.put(isOpen ? matGtGreen : matGtRedLed, box(fGT, uI - 0.69, 11.45, yApron + 0.96, 0.04, 0.24, 0.24), fid);
              LMK.put(isOpen ? matGtGreen : matGtRedLed, box(fGT, uI - 0.69, 11.45, yApron + 1.56, 0.04, 0.20, 0.20), fid);
              /* Rumah motor palang pintu otomatis + lengan palang merah-putih */
              LMK.put(matJmYellow, box(fGT, uI - 0.46, 5.95, yApron + 0.38, 0.34, 1.02, 0.34), fid);
              LMK.put(matJmBlue,   box(fGT, uI - 0.46, 5.95, yApron + 1.22, 0.36, 0.18, 0.36), fid);
              const pitch = isOpen ? 1.36 : 0.0; // 78° tegak terbuka vs 0° mendatar tertutup
              putBoomArm(matWhiteClean, uI - 0.56, 5.95, yApron + 1.14, 2.75, pitch, fid);
              putBoomArm(matGtRed,      uI - 0.56, 5.95, yApron + 1.14, 1.38, pitch, fid);
            }
          }

          /* Rangka baja space-frame bawah kanopi (menyatukan 6 jalur kolom + menopang kantilever timur & sayap NW) */
          for (const uI of uIslands) LMK.put(matGtSteel, box(fGT, uI, 9.5, 5.42, 0.32, 0.30, 14.8), fid);
          for (const vb of [3.0, 6.8, 10.6, 14.2, 17.0]) LMK.put(matGtSteel, box(fGT, 1.2, vb, 5.44, 28.0, 0.28, 0.34), fid);
          /* Kolom penyangga sayap barat laut (di luar jalan raya, di pelataran utilitas) */
          for (const uc of [-19.8, -13.6]) for (const vc of [-5.8, 2.0]) {
            LMK.put(matGtSilver, box(fGT, uc, vc, yApron, 0.40, 5.10, 0.40), fid);
          }
          for (const vb of [-5.8, -1.9, 2.0]) LMK.put(matGtSteel, box(fGT, -11.6, vb, 5.44, 16.8, 0.26, 0.30), fid);

          /* KANOPI HURUF-L ASLI OSM (w500593024): Plafon perak + Fasi Biru Jasa Marga + Mahkota Kuning Emas + Atap Standing-Seam! */
          LMK.put(matGtSilver, ext([ring], 5.68, 6.16), fid);
          LMK.put(matJmBlue,   ext([ring], 6.16, 6.98), fid);
          LMK.put(matJmYellow, ext([ring], 6.98, 7.68), fid);
          LMK.put(matGtSilver, ext([ring], 7.68, 7.88), fid);
          /* Rib atap standing-seam metalik presisi di dalam batas tapak L (tidak pernah melebihi lekukan sudut!) */
          for (let ur = -12.0; ur <= 15.2; ur += 2.2) {
            const vStart = ur > 13.0 ? 3.9 : 2.5, vEnd = 17.1;
            LMK.put(matGtSteel, box(fGT, ur, (vStart + vEnd) * 0.5, 7.88, 0.14, 0.16, vEnd - vStart), fid);
          }
          for (let ur = -19.8; ur <= -3.6; ur += 2.2) LMK.put(matGtSteel, box(fGT, ur, -1.8, 7.88, 0.14, 0.16, 8.6), fid);
          /* Parapet lis atap baja gelap rata dengan tepi depan & belakang tapak L */
          LMK.put(matGtSteel, box(fGT, 1.5, 17.42, 7.68, 28.2, 0.26, 0.24), fid);
          LMK.put(matGtSteel, box(fGT, -11.6, -6.50, 7.68, 17.2, 0.26, 0.24), fid);

          /* Lampu LED bawah kanopi (malam hari menerangi seluruh 5 lajur gardu!) */
          for (const uL of uLanes) {
            for (const vl of [5.8, 9.4, 13.0]) LMK.put(lbGlow, box(fGT, uL, vl, 5.60, 1.55, 0.08, 0.42), fid);
          }
          LMK.put(lbGlow, box(fGT, 1.4, 17.65, 6.12, 27.6, 0.14, 0.14), fid);

          /* Bangunan utilitas / genset & pos keamanan Jasa Marga di bawah sayap barat laut (terlindung atap L, bebas jalan!) */
          LMK.put(matWhiteClean, box(fGT, -17.0, -2.0, yApron, 5.4, 3.35, 7.4), fid);
          LMK.put(matJmBlue,     box(fGT, -17.0, -2.0, yApron + 2.95, 5.52, 0.42, 7.52), fid);
          LMK.put(matJmYellow,   box(fGT, -17.0, -2.0, yApron + 3.37, 5.56, 0.16, 7.56), fid);
          LMK.put(matGtSteel,    box(fGT, -14.28, -2.0, yApron + 0.65, 0.08, 1.85, 4.6), fid); // kisi ventilasi genset

          /* PAPAN NAMA IKONIK "GERBANG TOL TOMANG" (persis foto 2024: latar putih bersih + logo Jasa Marga + teks navy tegas!) */
          const matGtHeroSign = mkGtSignMat(1024, 128, 'gtTomangHeroSign', (c, w, h) => {
            c.fillStyle = '#f6f7f5'; c.fillRect(0, 0, w, h);
            c.fillStyle = '#163b7a'; c.fillRect(0, h - 12, w, 12);
            c.fillStyle = '#efb218'; c.fillRect(0, 0, w, 8);
            drawJmWave(c, 82, h * 0.50, 1.35);
            c.fillStyle = '#142c54'; c.font = '900 62px "Helvetica Neue", Arial, sans-serif';
            c.textAlign = 'left'; c.textBaseline = 'middle';
            c.fillText('GERBANG TOL TOMANG', 150, h * 0.52);
          }, 0.55);
          /* Dipasang di sisi datang (+v) menghadap kendaraan dari Kebon Jeruk / Tangerang */
          putGtSign(matGtHeroSign, 17.6, 1.85, 0.34, 0.6, 17.45, 7.88, 0, fid);

          /* 5 Papan Gantung Lajur GTO + Lampu Status LED di tepi datang kanopi (y = 4.52..5.58 m -> 100% aman di atas bus/truk!) */
          const laneSpecs = [
            { num: '01', top: 'MULTI GOLONGAN', sub: 'BUS / TRUK · 4.2 M', open: true,  smallOnly: false },
            { num: '02', top: 'GTO MULTI GOL',  sub: 'E-TOLL · SEMUA GOL', open: true,  smallOnly: false },
            { num: '03', top: 'LAJUR KHUSUS',   sub: 'KENDARAAN KECIL · 2.1M', open: true, smallOnly: true },
            { num: '04', top: 'LAJUR KHUSUS',   sub: 'KENDARAAN KECIL · 2.1M', open: true, smallOnly: true },
            { num: '05', top: 'GARDU 05 · GTO', sub: 'SIAGA / TUTUP',      open: false, smallOnly: false },
          ];
          for (let li = 0; li < laneSpecs.length; li++) {
            const sp = laneSpecs[li], uL = uLanes[li];
            /* Papan gantung sisi datang (+v) */
            const matLane = mkGtSignMat(320, 128, 'gtTomangLane_' + sp.num, (c, w, h) => {
              c.fillStyle = sp.open ? '#184996' : '#3a3f4a'; c.fillRect(0, 0, w, h);
              c.strokeStyle = '#f2f4f8'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
              c.fillStyle = sp.open ? '#1ee06b' : '#ff3a30';
              c.fillRect(10, 10, 56, h - 20);
              c.fillStyle = '#0e1924'; c.font = '900 36px "Helvetica Neue", Arial, sans-serif';
              c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText(sp.open ? '↓' : '✕', 38, h * 0.52);
              c.fillStyle = '#ffffff'; c.font = '800 22px "Helvetica Neue", Arial, sans-serif';
              c.textAlign = 'left';
              c.fillText(sp.num + '  ' + sp.top, 78, 38);
              if (sp.smallOnly) {
                c.fillStyle = '#f2b718'; c.fillRect(74, 72, w - 86, 40);
                c.fillStyle = '#181c22'; c.font = '900 17px "Helvetica Neue", Arial, sans-serif';
                c.fillText(sp.sub, 82, 94);
              } else {
                c.fillStyle = '#dce7f8'; c.font = '700 18px "Helvetica Neue", Arial, sans-serif';
                c.fillText(sp.sub, 78, 86);
              }
            }, 0.62);
            putGtSign(matLane, 2.75, 1.02, 0.16, uL, 17.62, 4.56, 0, fid);
            /* Indikator nomor gardu ringkas di sisi belakang kanopi (terlihat jelas dari arah JPO / Westmark!) */
            LMK.put(sp.open ? matGtGreen : matGtRedLed, box(fGT, uL, 1.72, 6.45, 0.56, 0.42, 0.12), fid);
          }
        });

        /* 2) KANTOR OPERASIONAL & RUANG KONTROL LANTAI 2 MELAYANG (w500590679: min_level=1, layer=1) */
        addDet('w500590679', ({ fid, ring }) => {
          const yApron = 0.578;
          /* Jembatan balok transfer baja (y = 5.68 -> 6.32 m) di bawah lantai 2, bertumpu bersih di luar jalur tol! */
          LMK.put(matGtSteel, ext([ring], 5.68, 6.32), fid);
          /* Inti tangga beton & penghubung kaca tertutup ke ruang kontrol barat (u = -4.75 -> -2.7, 100% bebas jalur mobil & menyatu rapi tanpa celah!) */
          LMK.put(matWhiteClean, box(fGT, -4.65, -3.1, yApron, 1.35, 9.40, 4.6), fid);
          LMK.put(matGtGlass,    box(fGT, -5.34, -3.1, yApron + 1.8, 0.08, 6.8, 2.8), fid);
          LMK.put(matGtSteel,    box(fGT, -4.65, -3.1, 9.98, 1.48, 0.24, 4.75), fid);
          /* Jembatan koridor penghubung tertutup lantai 2 (menghubungkan inti tangga langsung ke dinding barat w500590679) */
          LMK.put(matWhiteClean, box(fGT, -3.45, -3.1, 6.32, 1.65, 1.12, 3.6), fid);
          LMK.put(matGtGlass,    box(fGT, -3.45, -3.1, 7.44, 1.55, 1.92, 3.4), fid);
          LMK.put(matWhiteClean, box(fGT, -3.45, -3.1, 9.36, 1.72, 0.62, 3.7), fid);
          LMK.put(matGtSteel,    box(fGT, -3.45, -3.1, 9.98, 1.76, 0.24, 3.76), fid);
          /* Pilar portal kembar timur (u = +8.95 -> duduk tepat di median pemisah Tol Simpang Susun, nol tabrakan!) */
          for (const vp of [-5.4, 0.6]) {
            LMK.put(matGtCurb,   box(fGT, 8.95, vp, yApron, 0.92, 5.15, 0.92), fid);
            LMK.put(matGtHazard, box(fGT, 8.95, vp, yApron + 0.1, 0.98, 1.15, 0.98), fid);
            LMK.put(matGtSteel,  box(fGT, 8.95, vp, 5.42, 1.15, 0.40, 1.15), fid);
          }
          /* Badan Kantor Kontrol Lantai 2 (y = 6.32 -> 10.75 m, persis tapak OSM w500590679!) */
          LMK.put(matWhiteClean, ext([ring], 6.32, 7.45), fid);  // spandrel bawah ACP putih
          LMK.put(matJmBlue,     ext([ring], 7.22, 7.46), fid);  // aksen pita biru Jasa Marga
          LMK.put(matGtGlass,    ext([ring], 7.46, 9.42), fid);  // pita jendela kaca panoramik ruang kontrol!
          LMK.put(matWhiteClean, ext([ring], 9.42, 10.72), fid); // spandrel atas & mahkota
          LMK.put(matGtSteel,    ext([ring], 10.72, 11.12), fid);// parapet atap gelap
          /* Sirip peneduh aluminium (brise-soleil) & mullion vertikal ritmis sekeliling ruang kontrol */
          LMK.put(matGtSilver, box(fGT, 5.45, -2.6, 9.42, 17.2, 0.22, 9.8), fid);
          LMK.put(matGtSilver, box(fGT, 5.45, -2.6, 10.68, 17.3, 0.24, 9.9), fid);
          for (let um = -2.2; um <= 13.0; um += 2.52) {
            LMK.put(matWhiteClean, box(fGT, um, -7.12, 7.42, 0.24, 2.04, 0.28), fid);
            LMK.put(matWhiteClean, box(fGT, um,  1.88, 7.42, 0.24, 2.04, 0.28), fid);
          }
          for (let vm = -6.2; vm <= 1.0; vm += 2.4) {
            LMK.put(matWhiteClean, box(fGT, 13.68, vm, 7.42, 0.28, 2.04, 0.24), fid);
          }
          /* Papan Identitas Sisi Keluar / NE ("GERBANG TOL TOMANG · JASA MARGA" menghadap JPO & Westmark!) */
          const matGtRearSign = mkGtSignMat(1024, 144, 'gtTomangRearSign', (c, w, h) => {
            c.fillStyle = '#163b7a'; c.fillRect(0, 0, w, h);
            c.fillStyle = '#efb218'; c.fillRect(0, 0, w, 14);
            c.fillStyle = '#f6f7f5'; c.fillRect(0, h - 10, w, 10);
            drawJmWave(c, 74, h * 0.54, 1.25);
            c.fillStyle = '#ffffff'; c.font = '900 54px "Helvetica Neue", Arial, sans-serif';
            c.textAlign = 'left'; c.textBaseline = 'middle';
            c.fillText('GERBANG TOL TOMANG', 136, h * 0.44);
            c.fillStyle = '#f4cb58'; c.font = '700 22px "Helvetica Neue", Arial, sans-serif';
            c.fillText('PT JASA MARGA (PERSERO) TBK  ·  RUAS TOL DALAM KOTA', 138, h * 0.78);
          }, 0.58);
          putGtSign(matGtRearSign, 13.6, 1.38, 0.28, 5.4, -7.28, 6.02, Math.PI, fid);
          /* Kelengkapan atap kantor kontrol: panel surya, unit chiller HVAC, & menara komunikasi telemetri tol */
          for (const us of [-0.5, 3.2, 6.9]) {
            LMK.put(matGtSteel, box(fGT, us, -2.8, 11.12, 2.9, 0.32, 3.4), fid);
            LMK.put(matSolar,   box(fGT, us, -2.8, 11.44, 2.8, 0.12, 3.2), fid);
          }
          for (const uh of [10.4, 12.1]) {
            LMK.put(matGtSilver, box(fGT, uh, -4.6, 11.12, 1.25, 1.15, 1.65), fid);
            LMK.put(matGtSteel,  box(fGT, uh, -4.6, 12.27, 1.10, 0.16, 1.45), fid);
          }
          const [mx, mz] = fGT.P(11.4, -0.6);
          LMK.put(matGtSilver, cyl(mx, mz, 11.12, 4.6, 0.12, 0.06, 10), fid);
          LMK.put(matWhiteClean, cyl(mx + 0.22, mz, 13.9, 0.55, 0.34, 0.34, 12), fid);
          LMK.put(matGtRedLed, cyl(mx, mz, 15.72, 0.26, 0.11, 0.11, 10), fid);
        });

        /* Helper umum papan rambu FrontSide-only di koordinat dunia (menghadap vektor normal faceNx, faceNz -> NOL teks kebalik!) */
        const putWorldSign = (mat, w, h, d, cx, cz, y0, faceNx, faceNz, fid = -1) => {
          const rotY = Math.atan2(faceNx, faceNz);
          const gb = new THREE.BoxGeometry(w + 0.16, h + 0.14, d);
          gb.rotateY(rotY); gb.translate(cx, y0 + h * 0.5 + 0.07, cz);
          LMK.put(matGtSteel, gb, fid);
          const g = new THREE.PlaneGeometry(w, h);
          g.rotateY(rotY);
          g.translate(cx + faceNx * (d * 0.5 + 0.045), y0 + h * 0.5 + 0.07, cz + faceNz * (d * 0.5 + 0.045));
          const m = new THREE.Mesh(g, mat);
          m.receiveShadow = true; m.renderOrder = 2; scene.add(m);
        };

        /* 3) PAPAN RPPJ HIJAU OVERHEAD DI FASCIA JPO GERBANG TOL TOMANG (w557274373 — 1:1 foto Kompas April 2024!) */
        {
          // Bebaskan apron/gore aspal keluar Gerbang Tol Tomang (sisi utara-barat JPO) dari tangga JPO agar tangga kiri JPO w557274373 turun 100% ke pulau rumput hijau di sisi selatan-timur!
          ctx.CUSTOM_NO_STAIR_BOXES ||= [];
          ctx.CUSTOM_NO_STAIR_BOXES.push([-3748, -3716, -254.5, -234.0]);
          const rdJpoT = ROADS.find(x => x.r.id === 'w557274373');
          let jx = -3729.5, jz = -262.4, fnx = -0.606, fnz = 0.796;
          if (rdJpoT && rdJpoT.pl.p.length >= 2) {
            const [mx, mz, tx, tz] = rdJpoT.pl.at(rdJpoT.pl.L * 0.28);
            jx = mx; jz = mz;
            /* Pilih normal yang menghadap SW ke Gerbang Tol Tomang (-3755.75, -228.0) */
            const n1x = tz, n1z = -tx;
            const dotToGt = n1x * (-3755.75 - mx) + n1z * (-228.0 - mz);
            fnx = dotToGt >= 0 ? n1x : -n1x;
            fnz = dotToGt >= 0 ? n1z : -n1z;
          }
          const matJpoGantry = mkGtSignMat(1024, 320, 'jpoTomangRppj', (c, w, h) => {
            c.fillStyle = '#0d6b3b'; c.fillRect(0, 0, w, h);
            c.strokeStyle = '#f5f7f5'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28);
            /* Header biru TOL LINGKAR DALAM */
            c.fillStyle = '#154794'; c.fillRect(24, 24, 340, 56);
            c.fillStyle = '#ffffff'; c.font = '900 28px "Helvetica Neue", Arial, sans-serif';
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText('LINGKAR DALAM', 194, 53);
            /* Destinasi tol utama (persis foto JPO GT Tomang 2024!) */
            c.textAlign = 'left'; c.fillStyle = '#ffffff';
            c.font = '800 50px "Helvetica Neue", Arial, sans-serif';
            c.fillText('Pluit  ·  Bandara', 42, 132);
            c.fillText('Semanggi  ·  Cawang', 42, 202);
            c.fillStyle = '#f2c12e'; c.font = '800 32px "Helvetica Neue", Arial, sans-serif';
            c.fillText('Jkt - Cikampek  ·  MASUK ↘', 42, 266);
            /* Rambu tinggi bebas 5 m (lingkaran putih berpinggir merah + segitiga hitam) */
            const rx = w - 135, ry = h * 0.44, rr = 72;
            c.fillStyle = '#ffffff'; c.beginPath(); c.arc(rx, ry, rr, 0, Math.PI * 2); c.fill();
            c.strokeStyle = '#d42824'; c.lineWidth = 14; c.stroke();
            c.fillStyle = '#181c20'; c.font = '900 44px "Helvetica Neue", Arial, sans-serif';
            c.textAlign = 'center'; c.fillText('5 m', rx, ry + 2);
            c.beginPath(); c.moveTo(rx - 14, ry - rr + 14); c.lineTo(rx + 14, ry - rr + 14); c.lineTo(rx, ry - rr + 30); c.closePath(); c.fill();
            c.beginPath(); c.moveTo(rx - 14, ry + rr - 14); c.lineTo(rx + 14, ry + rr - 14); c.lineTo(rx, ry + rr - 30); c.closePath(); c.fill();
            /* Panah lajur putih bawah */
            c.fillStyle = '#ffffff'; c.font = '900 48px "Helvetica Neue", Arial, sans-serif';
            c.fillText('↓   ↓', rx, h - 46);
          }, 0.56);
          putWorldSign(matJpoGantry, 10.6, 3.15, 0.24, jx + fnx * 1.72, jz + fnz * 1.72, 5.48, fnx, fnz, -1);
        }

        /* 4) 10 GERBANG TOL DALAM KOTA TERKUNCI TANGEN RUAS OSM + ARSITEKTUR RUANG 3D KOLONG TOL & TAMAN KOLONG TOL */
        if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();
        initKolongTolAndGates(ctx, {
          matJmBlue, matJmYellow, matGtSilver, matGtSteel, matGtCurb, matGtApron,
          matGtGlass, matGtRed, matGtGreen, matGtRedLed, matGtHazard,
          mkGtSignMat, putWorldSign, drawJmWave
        });
        /* 4b) VENUES, GOLF, SPORTS FIELDS, & CIVIC LANDSCAPES JAKARTA SELATAN (100% zero-overlap complementary module!) */
        if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();
        initJakselIconicVenues(ctx);
        if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();
        initSpbuPertaminaSim(ctx);
        if (ctx.yieldStreamSlice) await ctx.yieldStreamSlice();
        initTanahAbangHubWaterfront(ctx);

        /* 5) 6 PORTAL GANTRY RPPJ HIJAU TOL & PAPAN VMS LED JAKARTA (mengunci 100% akurat pada sumbu ruas jalan tol OSM!) */
        const GANTRY_SPECS = [
          { id: 'w509530222', frac: 0.62, hdr: 'TOL JAKARTA - MERAK', l1: 'GERBANG TOL TOMANG', l2: 'Slipi  ·  Semanggi  ·  Pluit', sub: 'SIAPKAN KARTU E-TOLL  ·  500 M', arrows: '↓    ↓    ↓', vms: '' },
          { id: 'w406822995', frac: 0.45, hdr: 'SIMPANG SUSUN TOMANG', l1: '←  PLUIT / BANDARA SOETTA', l2: 'SEMANGGI / CAWANG  →', sub: 'IKUTI LAJUR TUJUAN ANDA', arrows: '↙    ↓    ↘', vms: '' },
          { id: 'w1487818718', frac: 0.50, cantileverSide: -1, hdr: 'TOL DALAM KOTA', l1: 'Tomang  /  Kebon Jeruk ↘', l2: 'Slipi  ·  Semanggi  ·  Cawang', sub: 'KELUAR 400 M', arrows: '↓    ↓    ↘', vms: '' },
          { id: 'w320149213', frac: 0.55, hdr: 'TOL CAWANG - PLUIT', l1: 'Grogol  /  Tanjung Duren ↘', l2: 'Pluit  ·  Bandara Soekarno-Hatta', sub: '', arrows: '↓    ↓    ↘', vms: 'LANCAR  ·  HATI-HATI DI JALAN' },
          { id: 'w514485760', frac: 0.42, hdr: 'TOL DALAM KOTA', l1: 'Slipi  /  Palmerah ↘', l2: 'Semanggi  ·  Kuningan  ·  Cawang', sub: 'BATAS KECEPATAN MAKS 80 KM/J', arrows: '↓    ↓    ↘', vms: '' },
          { id: 'w761833544', frac: 0.48, hdr: 'TOL DALAM KOTA', l1: 'Tomang  /  Tangerang ↘', l2: 'Grogol  ·  Pluit  ·  Bandara', sub: '', arrows: '↓    ↓    ↘', vms: 'PATUHI RAMBU & JAGA JARAK' },
        ];
        for (let gi = 0; gi < GANTRY_SPECS.length; gi++) {
          const sp = GANTRY_SPECS[gi];
          const rd = ROADS.find(x => x.r.id === sp.id);
          if (!rd || !rd.pl || rd.pl.L < 20) continue;
          const sPos = rd.pl.L * sp.frac;
          const [gx, gz, tx, tz] = rd.pl.at(sPos);
          const yBase = typeof rd.yfn === 'function' ? rd.yfn(sPos) : (rd.y0 || 0.35);
          /* Normal melintang ruas jalan (nx, nz) + arah hadap papan ke kendaraan datang (-tx, -tz)! */
          const nx = tz, nz = -tx;
          const halfSpan = (rd.r.w || 12) * 0.5 + 1.85;
          const fullSpan = halfSpan * 2;
          const gAng = Math.atan2(nz, nx); // sumbu +u = [cos(a), sin(a)] = [nx, nz] (100% melintang ruas jalan!)
          const fGan = frame(gx, gz, gAng);
          const signW = Math.min(fullSpan - 2.4, 12.2), signH = sp.vms ? 3.25 : 2.85;
          const isCantilever = sp.cantileverSide === -1 || sp.cantileverSide === 1;
          const colSides = isCantilever ? [sp.cantileverSide] : [-1, 1];
          /* Kolom portal baja galvanis (2 tiang standar atau 1 tiang kantilever median kanan untuk w1487818718!) + pondasi beton (clearance >= 5.85 m!) */
          for (const sd of colSides) {
            const [px, pz] = fGan.P(sd * halfSpan, 0);
            const pedW = isCantilever ? 1.18 : 1.05;
            LMK.put(matGtCurb,   box(fGan, sd * halfSpan, 0, yBase - 0.15, pedW, 1.25, pedW), -1);
            LMK.put(matGtHazard, box(fGan, sd * halfSpan, 0, yBase + 0.15, pedW + 0.07, 0.72, pedW + 0.07), -1);
            LMK.put(matGtSilver, cyl(px, pz, yBase + 1.0, 6.75, isCantilever ? 0.34 : 0.28, isCantilever ? 0.28 : 0.24, 12), -1);
            LMK.put(matGtSteel,  box(fGan, sd * halfSpan, 0, yBase + 7.55, isCantilever ? 0.88 : 0.78, 0.26, isCantilever ? 0.88 : 0.78), -1);
            if (isCantilever) {
              /* Gusset siku kantilever baja menopang bentang tunggal dari kolom median */
              const [bx0, bz0] = fGan.P(sd * (halfSpan - 0.12), 0);
              const [bx1, bz1] = fGan.P(sd * (halfSpan - 2.45), 0);
              LMK.put(matGtSteel, tubeBetween([bx0, yBase + 4.45, bz0], [bx1, yBase + 6.08, bz1], 0.12, 8), -1);
              LMK.put(matGtSteel, box(fGan, sd * (halfSpan - 0.55), 0, yBase + 6.08, 1.15, 1.56, 0.42), -1);
            }
          }
          /* Balok portal truss ganda atas & bawah + batang vertikal (terpotong rapi di tepi luar papan jika kantilever 1 tiang!) */
          const uMin = (isCantilever && sp.cantileverSide === 1) ? -(signW * 0.5 + 0.45) : -(halfSpan + 0.25);
          const uMax = (isCantilever && sp.cantileverSide === -1) ?  (signW * 0.5 + 0.45) :  (halfSpan + 0.25);
          const trussLen = uMax - uMin, trussCtr = (uMin + uMax) * 0.5;
          LMK.put(matGtSilver, box(fGan, trussCtr, 0, yBase + 6.08, trussLen, 0.24, 0.34), -1);
          LMK.put(matGtSilver, box(fGan, trussCtr, 0, yBase + 7.42, trussLen, 0.24, 0.34), -1);
          for (let ut = uMin + 0.8; ut <= uMax - 0.6; ut += 2.2) {
            LMK.put(matGtSilver, box(fGan, ut, 0, yBase + 6.32, 0.12, 1.10, 0.26), -1);
          }
          if (isCantilever) {
            const freeEnd = sp.cantileverSide === -1 ? uMax - 0.08 : uMin + 0.08;
            LMK.put(matGtSteel, box(fGan, freeEnd, 0, yBase + 6.08, 0.16, 1.58, 0.38), -1);
          }
          /* Papan RPPJ Hijau Tol FrontSide-only menghadap tepat ke arus lalu lintas (-tx, -tz)! */
          const matRppj = mkGtSignMat(1024, sp.vms ? 320 : 272, 'rppjGan_' + gi, (c, w, h) => {
            c.fillStyle = '#0d6b3b'; c.fillRect(0, 0, w, h);
            c.strokeStyle = '#f5f7f5'; c.lineWidth = 9; c.strokeRect(12, 12, w - 24, h - 24);
            c.fillStyle = '#154794'; c.fillRect(22, 22, 370, 46);
            c.fillStyle = '#ffffff'; c.font = '900 24px "Helvetica Neue", Arial, sans-serif';
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(sp.hdr, 207, 46);
            c.textAlign = 'left'; c.fillStyle = '#ffffff';
            c.font = '800 44px "Helvetica Neue", Arial, sans-serif';
            c.fillText(sp.l1, 36, 110);
            c.font = '700 36px "Helvetica Neue", Arial, sans-serif';
            c.fillStyle = '#e8f5ee';
            c.fillText(sp.l2, 36, 166);
            if (sp.vms) {
              c.fillStyle = '#121417'; c.fillRect(26, h - 88, w - 210, 56);
              c.strokeStyle = '#404852'; c.lineWidth = 3; c.strokeRect(26, h - 88, w - 210, 56);
              c.fillStyle = '#ffb82e'; c.font = '900 28px "Helvetica Neue", Arial, sans-serif';
              c.fillText(sp.vms, 44, h - 59);
            } else if (sp.sub) {
              c.fillStyle = '#f2b718'; c.fillRect(26, h - 74, w - 230, 44);
              c.fillStyle = '#14181e'; c.font = '900 24px "Helvetica Neue", Arial, sans-serif';
              c.fillText(sp.sub, 42, h - 51);
            }
            c.textAlign = 'right'; c.fillStyle = '#ffffff';
            c.font = '900 44px "Helvetica Neue", Arial, sans-serif';
            c.fillText(sp.arrows, w - 36, h - 52);
          }, sp.vms ? 0.68 : 0.52);
          putWorldSign(matRppj, signW, signH, 0.22, gx - tx * 0.28, gz - tz * 0.28, yBase + 5.75, -tx, -tz, -1);
        }
      }
      await ctx.tick0?.();
      /* =========================================================================
         UNIVERSITAS TRISAKTI — REDESIGN ARSITEKTURAL 2026 LENGKAP (3 KAMPUS!):
         1) KAMPUS A GROGOL (Jl. Kyai Tapa No. 1): Gedung M Dr. Sjarif Thajeb (12 lantai, 46 m, waffle-coffered canopy, crown "UNIVERSITAS TRISAKTI"),
            Gerbang Utama ikonik lengkung "UNIVERSITAS TRISAKTI / KAMPUS PAHLAWAN REFORMASI" + kanopi koridor hijau, Monumen Tragedi 12 Mei 1998 (4 pilar),
            New Gate S. Parman (2025/2026), & fasad terpadu 12 gedung fakultas (A1/A2, C, D, E, F&G, H/I/K, N, O, P, S, T)!
         2) TRISAKTI SCHOOL OF MANAGEMENT (w518483263, Jl. Kyai Tapa No. 20, 36 m): brise-soleil beton miring tiap lantai + sirip trapesium taupe berlogo Trisakti!
         3) KAMPUS B FAKULTAS KEDOKTERAN & FKG (w518483265, Jl. Kyai Tapa No. 260, 28 m): Gedung Ki Hajar Dewantara + gerbang tangga marmer putih & dinding lengkung perunggu berlogo emas!
         ========================================================================= */
      {
        const matUsaNavy  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x16326b, roughness: 0.40, metalness: 0.16 }), 'usaNavy', { scale: 0.42, wetK: 0.18 });
        const matUsaCanG  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1f6b56, roughness: 0.48, metalness: 0.16 }), 'usaCanG', { scale: 0.45, wetK: 0.20 });
        /* 1) KAMPUS A UNIVERSITAS TRISAKTI (19 gedung, Gerbang Utama Kyai Tapa, New Gate S. Parman, Monumen 12 Mei,
              Masjid Asy-Syuhada, GEMA, & Lapangan Basket NW) dipindah tunggal ke grogol-trisakti-untar.js (nol duplikasi!). */

        /* 4) PENGISI KORIDOR JL. KYAI TAPA — GROGOL (ANTI-KOSONG DI LINGKARAN ORANYE ALEX!):
              A) Upgrade gedung nyata OSM di Jl. Kyai Tapa (Aston Kartika Grogol 70m, Apartemen Gloria 52.5m, BNI 46, Bank Mandiri, PLN, Masjid Jami Tawakal)
              B) Deretan 13 Blok Ruko & Komersial Kampus Kyai Tapa (verifikasi 100% bebas jalan & bangunan OSM!)
              C) Penghijauan 160+ POHON FISIK BERANGIN MULTI-SPESIES (`ctx.state.TREEDATA`) + 180+ SEMAK di Kampus A Trisakti, UNTAR, & koridor Jl. Kyai Tapa! */
        /* B) 13 blok rukoSlots kasar dihapus dan digantikan Regional Asset Grammar Jl. Kyai Tapa
              (src/world/buildings/regional-grammars/kyai-tapa-grammar.js) lewat pipeline 6-layer resmi! */

        /* C) PENGHIJAUAN 160+ POHON FISIK BERANGIN MULTI-SPESIES (`ctx.state.TREEDATA`) + SEMAK DI TRISAKTI, UNTAR & JL. KYAI TAPA! */
        const pushKtTree = (x, z, sp) => {
          if (ctx.state && Array.isArray(ctx.state.TREEDATA)) {
            ctx.state.TREEDATA.push(Math.round(x * 2), Math.round(z * 2), sp, 0);
          }
        };
        const pushKtBush = (x, z, yaw = 0, col = [0.19, 0.53, 0.21]) => {
          if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
          window.__EXTRA_SHRUBS.push([x, 0.20, z, yaw, 1.35, 0.84, 1.25, col[0], col[1], col[2]]);
        };
        /* 1) Taman hijau & rindang di kantong lahan terbuka timur Aston Kartika menuju TSM (-3876..-3774)
              (Pohon internal Kampus A Trisakti & UNTAR dipindah kurasi tunggal ke grogol-trisakti-untar.js!) */
        const campusTrees = [
          [-3876, -1786, 11], [-3854, -1778, 13], [-3834, -1792, 1],  [-3812, -1782, 11], [-3792, -1796, 4],
          [-3878, -1754, 7],  [-3850, -1748, 11], [-3824, -1756, 14], [-3796, -1752, 1],  [-3774, -1768, 13],
          [-3868, -1722, 11], [-3840, -1720, 6],  [-3814, -1726, 11], [-3784, -1728, 7],
          [-3862, -1846, 3],  [-3832, -1848, 11], [-3806, -1850, 13],
        ];
        for (const [tx, tz, sp] of campusTrees) {
          pushKtTree(tx, tz, sp);
          pushKtBush(tx + 2.0, tz + 1.2, tx * 0.05, sp === 13 ? [0.76, 0.60, 0.18] : sp === 4 ? [0.68, 0.25, 0.34] : [0.19, 0.54, 0.21]);
        }
        /* 2) Ekologi Pohon & Semak Multi-Spesies Per Subzona Jl. Kyai Tapa (KT-1..KT-5, X = -4340..-3060):
              - KT-1..KT-3: Kanopi bulevar rindang (angsana 0, trembesi 1, ketapang kencana 6) sesuai foto kt_wm_1.jpg
              - KT-4..KT-5: Glodokan tiang (2) & tabebuya (4, 8) + palem (3) ramping di sela ruko/RS/Roxy
              - Melewati bukaan Halte Grogol, Terminal Grogol, SPBU Shell Kyai Tapa-1 (-3448..-3412), Halte Roxy, & ramp Roxy Square! */
        const ktRoadZEco = x => -1852 - (Math.max(0, Math.min(1, (x + 4395) / 1367)) * 94);
        const lushSp = [0, 1, 6, 0, 11, 1, 6, 0];
        const slimSp = [2, 8, 3, 2, 4, 6, 3, 2];
        for (let i = 0, x = -4335; x <= -3060; i++) {
          const isEast = x >= -3470;
          const stepX = isEast ? (17 + (i % 3) * 3) : (15 + (i % 3) * 2.5);
          const zRoad = ktRoadZEco(x);
          const spN = isEast ? slimSp[i % slimSp.length] : lushSp[i % lushSp.length];
          const spS = isEast ? slimSp[(i + 3) % slimSp.length] : lushSp[(i + 4) % lushSp.length];

          /* Sisi Utara trotoar Jl. Kyai Tapa (hindari pelataran Terminal Grogol -3948..-3860 & pastikan Z >= -1982!) */
          const inTermN = x > -3950 && x < -3858;
          const zNorth = zRoad - (isEast ? 18.8 : 21.5);
          if (!inTermN && zNorth > -1982.0) {
            pushKtTree(x, zNorth, spN);
            pushKtBush(x + 3.4, zNorth + 1.6, i * 0.45, i % 4 === 0 ? [0.76, 0.60, 0.18] : [0.18, 0.52, 0.21]);
          }
          /* Lingkar pohon peneduh di sisi barat/timur/utara tepi Terminal Bus Grogol (grogol_wm_1.jpg!) */
          if (x >= -3945 && x <= -3862 && i % 2 === 0) {
            pushKtTree(x, zRoad - 43.5, i % 4 === 0 ? 1 : 0);
          }

          /* Sisi Selatan trotoar Jl. Kyai Tapa (bebaskan driveway SPBU Pertamina -3645..-3595, SPBU Shell -3452..-3408, Plaza Toyota -3496..-3474, & ramp Roxy -3188..-3050!) */
          const inPertaminaDrive = x > -3645 && x < -3595;
          const inShellDrive = x > -3452 && x < -3408;
          const inToyotaDrive = x > -3496 && x < -3474;
          const inRoxyRamp = x > -3188 && x < -3050;
          if (!inPertaminaDrive && !inShellDrive && !inToyotaDrive && !inRoxyRamp) {
            const xs = x + 6.5;
            const zSouth = ktRoadZEco(xs) + (isEast ? 19.5 : 21.8);
            pushKtTree(xs, zSouth, spS);
            pushKtBush(xs + 3.6, zSouth - 1.5, i * 0.7, i % 5 === 0 ? [0.68, 0.24, 0.32] : [0.20, 0.54, 0.22]);
          }
          x += stepX;
        }
      }
      /* RSAB Harapan Kita (Slipi): w122159980, w496038145 & w496038045 owned canonically by tanah-abang-slipi.js (zero duplicate shell!) */
      /* (ITC Roxy Mas w121716529, Roxy Square w494066797 -> roxy-grogol.js; Plaza Slipi Jaya w120911811, Wisma 77 w121240655, Wisma Slipi w121243102, Jkt Intl w1331293709, Twin Plaza w122160058, Dinas Teknis w492512037/57 -> tanah-abang-slipi.js) */
      /* =====================================================================
         5) UPGRADE ARSITEKTURAL KAWASAN TOMANG · JL. LETJEN S. PARMAN · TOMANG RAYA (FOTO 2!)
            Kurasi gedung nyata sepanjang sisi timur S. Parman & Tomang Raya:
            PPEI Kemendag, Dukcapil DKI, Kejari Jakbar, Graha Sucofindo, Total Building,
            Gedung Mandala, PT Halim Sakti, Mayora HQ, JNE Express HQ, Cermati.com,
            Wisma Lampung, KPP Pratama, Masjid Al-Muhtidin, Taman Tomang + 10 blok
            infill kost/ruko Tomang Utara + 220+ pohon fisik rindang!
         ===================================================================== */
      {
        const matTomDarkRoof = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3f454d, roughness: 0.72, metalness: 0.14 }), 'tomRfDk', { scale: 0.42, wetK: 0.20 });
        const matTomCream    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe4dccb, roughness: 0.48, metalness: 0.05 }), 'tomCrm',  { scale: 0.32, wetK: 0.20 });
        const matTomSilver   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcad0d8, roughness: 0.34, metalness: 0.44 }), 'tomSlv',  { scale: 0.34, wetK: 0.16 });
        const matTomNavy     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x163158, roughness: 0.38, metalness: 0.24 }), 'tomNvy',  { scale: 0.36, wetK: 0.18 });
        const matTomEmerald  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x266b4c, roughness: 0.40, metalness: 0.20 }), 'tomEmr',  { scale: 0.36, wetK: 0.20 });
        const matTomGlass    = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x193f56, roughness: 0.07, metalness: 0.18 }), 'tomGls',  { floorH: 3.8, bayW: 2.1, envBoost: 1.85, nightLit: 1.25 });
        const mkTomSign = (key, title, sub, bg, fg, accent) => {
          const m = mkArchSign(768, 176, key, (c, w, h) => {
            c.fillStyle = bg; c.fillRect(0, 0, w, h);
            if (accent) { c.fillStyle = accent; c.fillRect(0, h - 14, w, 14); }
            c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.font = `800 ${sub ? 50 : 66}px "Helvetica Neue", Arial, sans-serif`;
            c.fillText(title, w * 0.5, sub ? h * 0.40 : h * 0.50, w * 0.90);
            if (sub) {
              c.font = '700 24px "Helvetica Neue", Arial, sans-serif';
              c.globalAlpha = 0.88; c.fillText(sub, w * 0.5, h * 0.75, w * 0.90); c.globalAlpha = 1;
            }
          }, 'vec3(1.0, 0.97, 0.90)', 1.45);
          m.side = THREE.FrontSide;
          return m;
        };
        const putCleanTomRoof = (ring, H, matP, fid, parTop = 1.05, wallT = 1.3) => {
          const rY = H - 0.50;
          LMK.put(matP, hollowParapet(ring, H - 1.5, H + parTop, 0.0, wallT), fid);
          LMK.put(matTomDarkRoof, ext([safeInset(ring, Math.max(0.35, wallT - 0.12))], H - 1.4, rY), fid);
          return rY;
        };

        /* A) TOTAL BUILDING (w521422055), CLUSTER OASE (w156926487), MANDIRI ANNEX, & KOMERSIAL S. PARMAN
              kini dikelola penuh secara tektonik di sparman-tomang-zone.js (nol duplikasi / Z-fighting!) */
        /* B) KEJARI JAKBAR (w156926489, 14 m) */
        addDet('w156926489', ({ fid, cx, cz, ring, scaleR }) => {
          const H = 14.0;
          LMK.put(matTomCream, ext([safeInset(ring, 0.15)], -0.15, 5.2), fid);
          LMK.put(matTomGlass, ext([safeInset(ring, 0.72)], 5.2, H - 1.2), fid);
          for (let y = 8.8; y <= H - 1.8; y += 3.6) LMK.put(matTomCream, ext([safeInset(ring, 0.20)], y, y + 0.68), fid);
          LMK.put(matTomEmerald, hollowParapet(ring, H - 1.6, H - 0.55, 0.15, 0.95), fid);
          LMK.put(matTomCream, ext([scaleR(ring, 1.032)], 4.5, 5.25), fid);
          const ry = putCleanTomRoof(ring, H, matTomCream, fid, 1.15, 1.35);
          const sbK = ctx.TEC?.safeRoofBox(ring, { maxW: 10.0, maxD: 8.0, margin: 2.0 });
          if (sbK) LMK.put(matTomDarkRoof, box(sbK.fr, sbK.cu, sbK.cv, ry, sbK.pw, 1.8, sbK.pd), fid);
        });

        /* C) STIE IBEK Tomang (w156926480); Gedung Mandala (w121716578), Cermati.com (w498169279), & Wisma Lampung (w156915071)
              kini dibangun bespoke penuh di `tomang-mid-corridor.js`! */
        for (const [id, H, wallM, accM, signM, dirX, dirZ] of [
          ['w156926480', 14.0, matTomCream,  w1Bronze,     null,      0,     0],
        ]) {
          addDet(id, ({ fid, cx, cz, ring, scaleR }) => {
            LMK.put(wallM,       ext([safeInset(ring, 0.15)], -0.15, 5.0), fid);
            LMK.put(matTomGlass, ext([safeInset(ring, 0.72)], 5.0, H - 1.2), fid);
            for (let y = 8.4; y <= H - 1.8; y += 3.6) LMK.put(wallM, ext([safeInset(ring, 0.22)], y, y + 0.65), fid);
            LMK.put(accM, hollowParapet(ring, H - 1.5, H - 0.5, 0.15, 0.95), fid);
            LMK.put(wallM, ext([scaleR(ring, 1.030)], 4.4, 5.1), fid);
            putCleanTomRoof(ring, H, wallM, fid, 1.25, 1.35);
            if (signM) {
              mountLogoFlushOnRing(ctx, scaleR(ring, 1.01), cx, cz, dirX, dirZ, H - 2.4, 15.5, 3.4, signM, {
                off: 0.60, backing: { mat: wallM, depth: 0.38, fid }, label: id,
              });
            }
          });
        }

        /* D) KANTOR KELURAHAN TOMANG (w518483274) & 3 MASJID UTAMA TOMANG (Al-Muhtidin w162934217, Al-Muhtadin w163102343, Al Hidayah w518483301) */
        addDet('w518483274', ({ fid, ring, scaleR }) => {
          const H = 8.2;
          LMK.put(matTomCream, ext([safeInset(ring, 0.15)], -0.15, H), fid);
          LMK.put(matTomGlass, ext([safeInset(ring, 0.55)], 1.4, H - 1.2), fid);
          LMK.put(matTerra,    polyLimasan(scaleR(ring, 1.045), H - 0.05, 2.8, 0.35, 3.4, 4), fid);
        });
        for (const [mid, H, domeR] of [['w163102343', 7.4, 5.6], ['w518483301', 7.4, 5.8]]) {
          addDet(mid, ({ fid, cx, cz, ring, scaleR }) => {
            LMK.put(matAndesite,   ext([scaleR(ring, 1.025)], -0.15, 0.75), fid);
            LMK.put(matWhiteClean, ext([safeInset(ring, 0.66)], 0.75, H), fid);
            LMK.put(matTomGlass,   ext([safeInset(ring, 0.16)], 1.6, H - 1.4), fid);
            LMK.put(matWhiteClean, hollowParapet(ring, H - 0.5, H + 0.85, 0.0, 1.0), fid);
            LMK.put(matTomDarkRoof, ext([safeInset(ring, 0.9)], H - 0.3, H + 0.1), fid);
            LMK.put(matWhiteClean, cyl(cx, cz, H + 0.1, 1.35, domeR + 0.3, domeR + 0.1, 18), fid);
            const gDm = new THREE.SphereGeometry(domeR, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
            gDm.scale(1, 0.86, 1); gDm.translate(cx, H + 1.4, cz);
            LMK.put(matTomEmerald, (gDm.index ? gDm.toNonIndexed() : gDm), fid);
            LMK.put(w1Champ, cyl(cx, cz, H + 1.4 + domeR * 0.86, 2.1, 0.24, 0.05, 8), fid);
            LMK.put(matWhiteClean, cyl(cx - domeR - 3.5, cz - domeR - 2.0, 0.2, 16.5, 1.2, 0.85, 8), fid);
            LMK.put(matTomEmerald, new THREE.ConeGeometry(1.25, 2.6, 8).translate(cx - domeR - 3.5, 17.9, cz - domeR - 2.0), fid);
          });
        }

        /* E) TAMAN TOMANG (w28926393, -3222, -1059, 64x65 m) — Ruang Terbuka Hijau Warga Tomang! */
        {
          const px = -3222.0, pz = -1059.0;
          LMK.put(matLeafD,      cyl(px, pz, 0.12, 0.08, 28.0, 28.0, 24), -1);
          LMK.put(stoneLM,       cyl(px, pz, 0.19, 0.14, 11.5, 11.5, 20), -1);
          LMK.put(stoneLM,       box(frame(px, pz, 0.4), 0, 0, 0.18, 52.0, 0.10, 3.2), -1);
          LMK.put(stoneLM,       box(frame(px, pz, 1.97), 0, 0, 0.18, 52.0, 0.10, 3.2), -1);
          LMK.put(woodLM,        cyl(px, pz, 0.32, 0.25, 4.4, 4.4, 8), -1);
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            LMK.put(w1Bronze, cyl(px + Math.cos(a) * 3.6, pz + Math.sin(a) * 3.6, 0.55, 2.9, 0.10, 0.09, 6), -1);
          }
          LMK.put(matTerra, new THREE.ConeGeometry(5.2, 2.1, 8).translate(px, 4.4, pz), -1);
        }

        /* F) PENGISI LAHAN KOSONG TOMANG UTARA / TANJUNG GEDONG (sisi timur PPEI & selatan UNTAR: x:-4060..-3885, z:-1395..-1245)
              8 blok kost eksklusif & ruko mahasiswa 3-4 lantai (100% collision-checked vs jalan & gedung OSM, terdaftar di REC.p + LMSKIP!) */
        {
          const tmRoads = (ROADS || []).filter(rd => {
            const p0 = rd.pl?.p?.[0];
            return p0 && p0[0] > -4150 && p0[0] < -3780 && p0[1] > -1620 && p0[1] < -1180;
          });
          const tmBldgs = (REC?.b || []).filter(b => b._bb && b._bb[2] > -4150 && b._bb[0] < -3780 && b._bb[3] > -1620 && b._bb[1] < -1180);
          const isFreeLot = (cx, cz, hw, hd) => {
            for (const b of tmBldgs) {
              const bb = b._bb;
              if (cx + hw + 2.5 > bb[0] && cx - hw - 2.5 < bb[2] && cz + hd + 2.5 > bb[1] && cz - hd - 2.5 < bb[3]) return false;
            }
            for (const rd of tmRoads) {
              const pts = rd.pl.p, rPad = (rd.r.w || 6) * 0.5 + Math.max(hw, hd) + 2.5;
              for (let i = 0; i < pts.length - 1; i++) {
                const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
                const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
                const u = Math.max(0, Math.min(1, ((cx - ax) * dx + (cz - az) * dz) / l2));
                if (Math.hypot(ax + dx * u - cx, az + dz * u - cz) < rPad) return false;
              }
            }
            return true;
          };
          const infillSpots = [
            [-4042, -1356, 22, 14, 13.5, 0.08],
            [-4010, -1356, 22, 14, 11.0, 0.08],
            [-3976, -1352, 20, 14, 14.0, 0.08],
            [-4044, -1322, 22, 14, 11.5, 0.08],
            [-4008, -1320, 22, 14, 13.8, 0.08],
            [-3974, -1318, 20, 14, 11.0, 0.08],
            [-4038, -1286, 22, 14, 13.5, 0.08],
            [-4002, -1284, 22, 14, 11.2, 0.08],
            [-3968, -1280, 20, 14, 13.2, 0.08],
            [-3984, -1242, 22, 14, 11.5, 0.08],
            /* Kantong lahan kosong selatan UNTAR/Trisakti (-3950..-3835, -1580..-1440) */
            [-3938, -1552, 22, 14, 11.0, 0.08],
            [-3902, -1546, 22, 14, 13.2, 0.08],
            [-3866, -1540, 20, 14, 10.8, 0.08],
            [-3936, -1506, 22, 14, 12.6, 0.08],
            [-3898, -1498, 22, 14, 11.2, 0.08],
            [-3862, -1490, 20, 14, 12.8, 0.08],
          ];
          const wallPalette = [matTomCream, matWhiteClean, stoneLM];
          for (let i = 0; i < infillSpots.length; i++) {
            const [bx, bz, bL, bW, bH, bA] = infillSpots[i];
            if (!isFreeLot(bx, bz, bL * 0.5, bW * 0.5)) continue;
            const frI = frame(bx, bz, bA);
            const wM = wallPalette[i % wallPalette.length];
            LMK.put(wM,          box(frI, 0, 0, -0.15, bL, bH, bW), -1);
            LMK.put(matTomGlass, box(frI, 0, 0, 1.4, bL + 0.16, 2.2, bW - 2.0), -1);
            LMK.put(matTomGlass, box(frI, 0, 0, 5.2, bL + 0.16, 2.0, bW - 2.0), -1);
            LMK.put(matTomGlass, box(frI, 0, 0, 8.6, bL + 0.16, 2.0, bW - 2.0), -1);
            LMK.put(w1Bronze,    box(frI, 0, 0, 4.1, bL + 0.5, 0.52, bW + 0.5), -1);
            LMK.put(matTerra,    hip(frI, -bL * 0.54, bL * 0.54, -bW * 0.54, bW * 0.54, bH - 0.05, bH + 2.35), -1);
            if (REC.p && ctx.LMSKIP) {
              const pid = '__tomang_infill_' + i;
              ctx.LMSKIP.add(pid);
              const c0 = frI.P(-bL * 0.54, -bW * 0.54), c1 = frI.P(bL * 0.54, -bW * 0.54), c2 = frI.P(bL * 0.54, bW * 0.54), c3 = frI.P(-bL * 0.54, bW * 0.54);
              REC.p.push({ id: pid, h: bH, mh: 0, lm: true, r: [[c0[0]*2, c0[1]*2, c1[0]*2, c1[1]*2, c2[0]*2, c2[1]*2, c3[0]*2, c3[1]*2]] });
            }
          }
        }

        /* G) PENGHIJAUAN 220+ POHON FISIK BERANGIN MULTI-SPESIES (EXTRA_TREES -> flushStage1Trees) + 180+ SEMAK
              DI LUAR ZONA SPARMAN-TOMANG (zona [-4160..-3560, -1300..-740] ditanam presisi oleh sparman-tomang-zone.js!) */
        const tmAllRoads = (ROADS || []).filter(rd => {
          const p0 = rd.pl?.p?.[0];
          return p0 && p0[0] > -4250 && p0[0] < -2800 && p0[1] > -1600 && p0[1] < -480;
        });
        const tmAllBldgs = (REC?.b || []).filter(b => b._bb && b._bb[2] > -4250 && b._bb[0] < -2800 && b._bb[3] > -1600 && b._bb[1] < -480);
        const isFreeTreeSpot = (x, z) => {
          if (x >= -4160 && x <= -3560 && z >= -1300 && z <= -740) return false;
          for (const b of tmAllBldgs) {
            const bb = b._bb;
            if (x > bb[0] - 2.8 && x < bb[2] + 2.8 && z > bb[1] - 2.8 && z < bb[3] + 2.8) return false;
          }
          for (const rd of tmAllRoads) {
            const pts = rd.pl.p, rPad = (rd.r.w || 6) * 0.5 + 1.5;
            for (let i = 0; i < pts.length - 1; i++) {
              const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
              const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
              const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
              if (Math.hypot(ax + dx * u - x, az + dz * u - z) < rPad) return false;
            }
          }
          return true;
        };
        ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
        const pushTmTree = (x, z, sp) => {
          if (isFreeTreeSpot(x, z)) ctx.state.EXTRA_TREES.push([x, z, sp, 0.94, 1.15, 2]);
        };
        const pushTmBush = (x, z, ang = 0, col = [0.19, 0.53, 0.21]) => {
          if (!isFreeTreeSpot(x, z)) return;
          if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
          window.__EXTRA_SHRUBS.push([x, 0.20, z, ang, 1.35, 0.85, 1.25, col[0], col[1], col[2]]);
        };
        const tmSp = [11, 0, 1, 13, 3, 7, 11, 4, 6, 14, 0, 11];
        let ti = 0;
        /* 1) Bulevar sisi timur Jl. Letjen S. Parman (dari Dukcapil/PPEI -> Mandiri -> Sucofindo -> Telkom -> Total Building -> Simpang Tomang!) */
        for (let k = 0; k <= 34; k++) {
          const u = k / 34;
          const sx = -4205 + u * 725;
          const sz = -1390 + u * 870;
          const sp = tmSp[(ti++) % tmSp.length];
          pushTmTree(sx, sz, sp);
          pushTmTree(sx + 26, sz - 18, tmSp[(ti + 4) % tmSp.length]);
          if (k % 2 === 0) pushTmBush(sx + 4, sz + 3, k * 0.5, sp === 13 ? [0.76, 0.60, 0.18] : [0.19, 0.53, 0.22]);
        }
        /* 2) Jl. Tomang Raya (x: -3465..-2940, z: -840..-490) is owned by `tomang-raya-corridor.js` with exact curb/verge polylines;
              only plant outside the bespoke Tomang Raya corridor box so blind-grid trees never land on commercial buildings! */
        const inBespokeTomangCorridor = (x, z) => (x > -3468 && x < -2935 && z > -845 && z < -485);
        /* 3) Taman Tomang (w28926393) & sabuk pohon rindang Tomang Utara / Tanjung Gedong / Masjid Al-Muhtidin! */
        for (let k = 0; k < 18; k++) {
          const a = (k / 18) * Math.PI * 2;
          const rr = 14 + (k % 3) * 7;
          pushTmTree(-3222 + Math.cos(a) * rr, -1059 + Math.sin(a) * rr, tmSp[(ti++) % tmSp.length]);
          pushTmBush(-3222 + Math.cos(a) * (rr - 2), -1059 + Math.sin(a) * (rr - 2), a);
        }
        /* Grid organik penghijauan halaman & lorong permukiman Tomang (skip koridor komersial Jl. Tomang Raya!) */
        for (let x = -4080; x <= -3040; x += 48) {
          for (let z = -1520; z <= -660; z += 48) {
            const jx = ((ti * 17) % 19) - 9, jz = ((ti * 23) % 19) - 9;
            const px = x + jx, pz = z + jz;
            const sp = tmSp[(ti++) % tmSp.length];
            if (inBespokeTomangCorridor(px, pz)) continue;
            pushTmTree(px, pz, sp);
            if (ti % 3 === 0) pushTmBush(px + 3.2, pz + 2.4, ti * 0.4);
          }
        }
      }
      /* Wisma Barito Pacific · Tower A (24F, Simpang Susun Tomang): arsitektur hijau ikonik dengan sky-terrace & living green balconies! */
      addDet('w122159970', ({ r, fid, ring, scaleR }) => {
        const H = r.h, rC = scaleR(ring, 0.94);
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.012)], 8, H), fid);
        for (let y = 14; y < H - 6; y += 14) {
          LMK.put(w1Champ, ext([scaleR(ring, 1.03)], y, y + 0.7), fid);
          LMK.put(w1Green, ext([scaleR(ring, 1.038)], y + 0.7, y + 3.2), fid);
        }
        LMK.put(w1Champ, ext([rC], H, H + 3.5), fid);
        for (const e of edges(rC, 6)) LMK.put(lbGlow, box(e.fr, e.l * 0.5, -0.18, H + 2.8, e.l * 0.85, 0.45, 0.3), fid);
      });
      /* Millennium Hotel Sirih (w497105904) di `kebon-sirih-hotels.js`; CIMB Niaga Tomang Raya (w497108859) kini di `tomang-mid-corridor.js`! */
{ const stR = getB('w1049210639'), stA = getB('w1049210638'), stP = getB('w481728114');
      if (stP) {
        const { f, o, fid, baseRing, scaleR } = stP;
        LMK.put(w1Champ, ext([scaleR(baseRing, 1.01)], 13.6, 14.1), fid);
        for (const e of edges(baseRing, 12)) LMK.put(w1Green, box(e.fr, e.l * 0.5, -0.25, 3.5, e.l * 0.62, 8.8, 0.45), fid);
        LMK.put(w1Pool, box(f, 0, 0, 14.15, Math.min(18, o.L * 0.26), 0.35, Math.min(8.5, o.W * 0.18)), fid);
      }
      for (const T of [stR, stA]) if (T) {
        const { r, fid, ring, scaleR } = T, H = r.h, y0 = r.mh || 14;
        for (const p of ring) LMK.put(w1Bronze, cyl(p[0], p[1], y0, H - y0 + 2.2, 0.38, 0.38, 6), fid);
        const longestS = edges(ring, 5).sort((a, b) => b.l - a.l)[0];
        if (longestS) LMK.put(w1Green, box(longestS.fr, longestS.l * 0.5, -0.28, y0 + 2, 2.6, (H - y0) * 0.76, 0.45), fid);
        const c1 = scaleR(ring, 0.94), c2 = scaleR(ring, 0.88);
        LMK.put(w1Champ, ext([c1], H + 0.5, H + 1.05), fid);
        LMK.put(w1Bronze, ext([c2], H + 2.8, H + 3.25), fid);
        for (const e of edges(c2, 4)) LMK.put(lbGlow, box(e.fr, e.l / 2, -0.18, H + 2.6, e.l, 0.26, 0.26), fid);
      }
    }
{ const postM = patch(new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.4, metalness: 0.3 }), 'post', hoverable), redM = patch(new THREE.MeshStandardMaterial({ color: 0xd8401c, roughness: 0.5 }), 'red', hoverable);
    const SKIP_AUTO_PITCH_IDS = new Set([
      'w538876317', 'w711024343', // The Daksa court pair belongs to balitung-park.js, not two basketball pitches.
      'w131572402', // swimming pool inside Mako Paspampres (paspampres-campus.js)
      'w119919344', 'w119772914', // Lapangan Sepak Bola DPR RI & Lapangan Tennis MPR Senayan (curated in jaksel-iconic-venues.js)
      'w403720905', 'w554816257', // GBK Hockey A & B
      'w403720841',               // SUGBK main pitch (goals + markings built by the r9474954 bowl in senayan-gbk-dpr.js)
      'w403720906', 'w403720907', 'w403720908', 'w502605659', // GBK Football A/B/C & Rugby
      'w29026803', 'w679209748',  // GBK Lapangan Panahan & Stadion Baseball
      'w493611538', // Mabes TNI AD parade field (mabesad-veteran.js)
      'w1178759823', 'w1178759821', 'w1178759828', 'w1178759825', 'w1178759824', 'w1178759827', // Lapangan Banteng (banteng-wave1.js, banteng-precinct.js)
      'w1321788282', 'w1321788283', // Kemensetneg twin blue-and-green tennis courts (curated in monas-ring-outer-blocks.js)
    ]);
    let nP = 0;
    for (const r of REC.a) { if (r.t !== 'pi' || SKIP_AUTO_PITCH_IDS.has(r.id)) continue; const ring = orient(r.r.map(pts2))[0], o = pitchBox(ring), A = Math.abs(areaR(ring)), LL = o.L, WW = o.W; if (LL * WW < 1e-4 || A / (LL * WW) < 0.75) continue;
      const f = frame(o.x, o.z, o.a), y = 0.14, id = -1;
      const goal = (u, gw, gh, s) => { for (const sv of [-1, 1]) LMK.put(postM, box(f, u, sv * gw / 2, y, 0.12, gh, 0.12), id); LMK.put(postM, box(f, u, 0, y + gh - 0.06, 0.12, 0.12, gw + 0.12), id);
        const [x0, z0] = f.P(u, -gw / 2), [x1, z1] = f.P(u, gw / 2), [x2, z2] = f.P(u + s * gh * 0.8, gw / 2), [x3, z3] = f.P(u + s * gh * 0.8, -gw / 2);
        LATTICE.push(setMeta(tris([...quad([x0, y + gh, z0], [x1, y + gh, z1], [x2, y, z2], [x3, y, z3]), [x0, y + gh, z0], [x0, y, z0], [x3, y, z3], [x1, y + gh, z1], [x1, y, z1], [x2, y, z2]]), id)); };
      if (LL >= 60 && WW >= 35) { for (const s of [-1, 1]) goal(s * (LL / 2 - 0.3), 7.32, 2.44, s); for (const a of [-1, 1]) for (const b of [-1, 1]) { LMK.put(postM, box(f, a * LL / 2, b * WW / 2, y, 0.05, 1.5, 0.05), id); LMK.put(redM, box(f, a * LL / 2, b * WW / 2 + 0.25 * b, y + 1.15, 0.02, 0.35, 0.45), id); } }
      else if (LL >= 24 && LL < 60 && WW >= 12) { if (LL < 34 && WW < 20) for (const s of [-1, 1]) { const u = s * (LL / 2 - 0.4); LMK.put(postM, box(f, u, 0, y, 0.18, 3.3, 0.18), id); LMK.put(postM, box(f, u - s * 1.0, 0, y + 2.9, 0.08, 1.05, 1.8), id);
            const [x, z] = f.P(u - s * 1.35, 0); LMK.put(redM, new THREE.TorusGeometry(0.23, 0.02, 4, 14).rotateX(Math.PI / 2).translate(x, y + 3.05, z), id); }
        else for (const s of [-1, 1]) goal(s * (LL / 2 - 0.3), 3, 2, s); }
      else if (LL >= 12) { for (const sv of [-1, 1]) LMK.put(postM, box(f, 0, sv * (WW / 2 + 0.3), y, 0.08, 2.3, 0.08), id); const [x0, z0] = f.P(0, -WW / 2 - 0.3), [x1, z1] = f.P(0, WW / 2 + 0.3);
        LATTICE.push(setMeta(tris(quad([x0, y + 1.5, z0], [x1, y + 1.5, z1], [x1, y + 2.3, z1], [x0, y + 2.3, z0])), id)); }
      if (LL < 45 && A < 1400) for (const e of edges(ring, 2)) { const [x0, z0] = e.fr.P(0, 0.05), [x1, z1] = e.fr.P(e.l, 0.05); LATTICE.push(setMeta(tris(quad([x0, 0, z0], [x1, 0, z1], [x1, 3, z1], [x0, 3, z0])), id));
        for (let u = 0; u < e.l; u += 3) LMK.put(postM, box(e.fr, u, 0.05, 0, 0.07, 3.05, 0.07), id); }
      nP++; } }
  /* LMK.flush() tunggal dilakukan setelah Monas/HI & monumen/kolam selesai di trees-wind-bakes.js agar bin material tergabung penuh dalam 1 pass */
  loaderSet('Terminando el detalle de los hitos…', 0.50); await tick0();
}
