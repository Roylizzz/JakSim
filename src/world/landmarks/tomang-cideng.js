import { parkVehicle } from '../../sim/parked-cars.js';
import * as THREE from 'three';
import { initSuryopranotoCorridor } from './suryopranoto-corridor.js';
import { FOOT_RAIL, planKaliRail, groupRuns } from './kali-bridge-rail-plan.js';
import { initHarmoniBlock } from './harmoni-block.js';
import { createDinkesCampus } from './dinkes-campus.js';
import { createPaspampresCampus } from './paspampres-campus.js';
import { createPuraWiraSatyaBhuana } from './pura-wira-satya-bhuana.js';
import { GATE, PYLON_Z, roadX } from './dinkes-site-plan.js';

export function initTomangCideng(ctx) {
  const { frame, polyLimasan, hip, hollowParapet } = ctx.LK;
  const {
    FLY_DECKS, KALI_PARAPETS, LMK, PL, REC, ROADS, TOMANG_PARAPETS, TOMANG_UP_DATA,
    addDet, addTexturedPanel, archGlassPBR, archSolidPBR, box, cyl, edges, ext, fillAttr, getB, groundMat, hoverable, lbGlow,
    matAndesite, matBpGrn, matBrassPBR, matCyanGlass, matLeafD, matLeafL, matMaroon, matPadel, matSolar, matTerra, matWhiteClean,
    mkArchSign, mkCanvasPBR, patch, pts2, putArchSign, renderer, rep, scene, setMeta, slopedPrism, spbuBlu, spbuRed, spbuYel,
    stoneLM, toXZ, w1Champ, w1Green, w1PO, w1SkyGlass
  } = ctx;
      const matMint = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7cb5a3, roughness: 0.58, metalness: 0.04 }), 'matMint', { scale: 0.36, wetK: 0.22 });
      const matYelDKI = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdcb432, roughness: 0.56, metalness: 0.05 }), 'matYelDKI', { scale: 0.42, wetK: 0.24, floodK: 0.55 });
      const matOliveTNI = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4a2b, roughness: 0.68, metalness: 0.12 }), 'matOliveTNI', { scale: 0.50, wetK: 0.24, floodK: 0.55 });
      const matDarkMil = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1f2226, roughness: 0.34, metalness: 0.36 }), 'matDarkMil', { scale: 0.52, wetK: 0.18, floodK: 0.50 });
      const matTJBlu = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1f85d8, roughness: 0.32, metalness: 0.28 }), 'matTJBlu', { scale: 0.48, wetK: 0.18, floodK: 0.85 });
      const matPoliceBlu = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x123e7a, roughness: 0.38, metalness: 0.16 }), 'matPoliceBlu', { scale: 0.45, wetK: 0.20, floodK: 0.85 });
      const matOrangeBar = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe66a1c, roughness: 0.44, metalness: 0.06 }), 'matOrangeBar', { scale: 0.52, wetK: 0.22, floodK: 0.75 });

      /* Grid spasial 2D segmen jalan (O(1) lookup, menggantikan scan O(N*M) ~1.3s pada KALI_PARAPETS & pagar Kali Cideng) */
      const _ROAD_CS = 32, _ROAD_GRID = new Map();
      for (const rd of ROADS) {
        const p = rd.pl.p, hw6 = (rd.r.w || 6) * 0.5, hw5 = (rd.r.w || 5) * 0.5, rid = rd.r.id;
        const isFoot = /^(footway|pedestrian|path|steps|cycleway)$/.test(rd.r.c || '');
        const pad = hw6 + 4.0;
        for (let j = 0; j < p.length - 1; j++) {
          const ax = p[j][0], az = p[j][1], bx = p[j + 1][0], bz = p[j + 1][1];
          const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
          const seg = [ax, az, dx, dz, l2, hw5, hw6, rid, isFoot];
          const gx0 = Math.floor((Math.min(ax, bx) - pad) / _ROAD_CS), gx1 = Math.floor((Math.max(ax, bx) + pad) / _ROAD_CS);
          const gz0 = Math.floor((Math.min(az, bz) - pad) / _ROAD_CS), gz1 = Math.floor((Math.max(az, bz) + pad) / _ROAD_CS);
          for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
            const k = gx + ',' + gz;
            let arr = _ROAD_GRID.get(k); if (!arr) { arr = []; _ROAD_GRID.set(k, arr); }
            arr.push(seg);
          }
        }
      }
      /* JEMBATAN KALI DKI (Kali Cideng, Kali Krukut, Kali Ciliwung): DKI concrete parapet on road bridges, steel handrail on footbridges,
         dropped only on the stretches where another deck or street sits right outside the edge. */
      /* A point on another road's carriageway (or another bridge deck) means that side is shared, so no guard there. */
      const onOtherRoad = (mx, mz, selfRid) => {
        const cell = _ROAD_GRID.get(Math.floor(mx / _ROAD_CS) + ',' + Math.floor(mz / _ROAD_CS));
        if (!cell) return false;
        for (let i = 0; i < cell.length; i++) {
          const s = cell[i];
          if (s[7] === selfRid) continue;
          const lim = s[5] + 0.3;
          const u = Math.max(0, Math.min(1, ((mx - s[0]) * s[2] + (mz - s[1]) * s[3]) / s[4]));
          const ex = s[0] + s[2] * u - mx, ez = s[1] + s[3] * u - mz;
          if (ex * ex + ez * ez < lim * lim) return true;
        }
        return false;
      };
      const matRailGrn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2c4a3a, roughness: 0.42, metalness: 0.45 }), 'matKaliRailGrn', { scale: 0.48, wetK: 0.22, floodK: 0.6 });
      const RAIL_STATS = { roadSegs: 0, footSegs: 0, footRuns: 0, cut: 0 };
      for (const kp of KALI_PARAPETS) {
        const segs = planKaliRail(kp, onOtherRoad);
        RAIL_STATS.cut += Math.max(0, kp.pts.length - 1 - segs.length);
        if (kp.foot) {
          RAIL_STATS.footSegs += segs.length;
          for (const run of groupRuns(segs)) {
            RAIL_STATS.footRuns++;
            for (const { a, b, ya, yb, len } of run) {
              const gBeam = slopedPrism(a, b, ya - FOOT_RAIL.beamDrop, ya + 0.06, yb - FOOT_RAIL.beamDrop, yb + 0.06, 0.16);
              if (gBeam) LMK.put(matWhiteClean, gBeam, kp.id);
              const gTop = slopedPrism(a, b, ya + FOOT_RAIL.h - 0.06, ya + FOOT_RAIL.h, yb + FOOT_RAIL.h - 0.06, yb + FOOT_RAIL.h, 0.07);
              if (gTop) LMK.put(matRailGrn, gTop, kp.id);
              for (const ry of FOOT_RAIL.rails) {
                const g = slopedPrism(a, b, ya + ry, ya + ry + 0.04, yb + ry, yb + ry + 0.04, 0.04);
                if (g) LMK.put(matRailGrn, g, kp.id);
              }
              const fr = frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]));
              const nP = Math.max(1, Math.round(len / FOOT_RAIL.postStep));
              for (let k = 0; k < nP; k++) {
                const t = k / nP;
                LMK.put(matRailGrn, box(fr, t * len, 0, ya + (yb - ya) * t, 0.06, FOOT_RAIL.h, 0.06), kp.id);
              }
            }
            const s0 = run[0], s1 = run[run.length - 1];
            for (const [p, y, q] of [[s0.a, s0.ya, s0.b], [s1.b, s1.yb, s1.a]]) {
              const fr = frame(p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]));
              LMK.put(matWhiteClean, box(fr, 0, 0, Math.max(0.1, y - 0.3), 0.32, FOOT_RAIL.pierH + 0.3, 0.32), kp.id);
            }
          }
          continue;
        }
        RAIL_STATS.roadSegs += segs.length;
        for (const { a, b, ya, yb, len } of segs) {
          if (len < 1.2) continue;
          const dx = b[0] - a[0], dz = b[1] - a[1];
          const gBot = slopedPrism(a, b, Math.max(0.1, ya - 0.35), ya + 0.20, Math.max(0.1, yb - 0.35), yb + 0.20, 0.32);
          const gTop = slopedPrism(a, b, ya + 0.88, ya + 1.04, yb + 0.88, yb + 1.04, 0.26);
          if (gBot) LMK.put(matAndesite, gBot, kp.id);
          if (gTop) LMK.put(matYelDKI, gTop, kp.id);
          const ang = Math.atan2(dz, dx), fr = frame(a[0], a[1], ang);
          const nBay = Math.max(1, Math.round(len / 2.2));
          for (let k = 0; k <= nBay; k++) {
            const u = (k / nBay) * len, yy = ya + (yb - ya) * (k / nBay);
            const isEnd = k === 0 || k === nBay || k % 4 === 0;
            LMK.put(isEnd ? matAndesite : matYelDKI, box(fr, u, 0, yy, isEnd ? 0.55 : 0.16, isEnd ? 1.18 : 0.96, isEnd ? 0.42 : 0.22), kp.id);
            if (k < nBay) {
              const uMid = ((k + 0.5) / nBay) * len, yMid = ya + (yb - ya) * ((k + 0.5) / nBay);
              LMK.put(matYelDKI, box(fr, uMid, 0, yMid + 0.22, (len / nBay) * 0.72, 0.14, 0.18), kp.id);
              LMK.put(matYelDKI, box(fr, uMid, 0, yMid + 0.50, (len / nBay) * 0.48, 0.16, 0.18), kp.id);
              LMK.put(k % 2 === 0 ? matYelDKI : matAndesite, box(fr, uMid, 0.24, yMid - 0.02, (len / nBay) * 0.92, 0.18, 0.22), kp.id);
            }
          }
        }
      }
      if (typeof window !== 'undefined') window.__kaliRails = RAIL_STATS;
      /* JEMBATAN CEMBUNG JL. TOMANG RAYA (sesuai foto Street View):
         Parapet rendah miring mulus putih + strip merah-putih/abu HANYA di bentang terangkat (tanpa dinding penutup di ramp Taman Rawa Kepa!) + billboard ikonik di puncak */
      for (const tp of TOMANG_PARAPETS) {
        const gPar = slopedPrism(tp.a, tp.b, tp.ya - 0.05, tp.ya + 0.82, tp.yb - 0.05, tp.yb + 0.82, 0.26);
        const stripeMat = tp.idx % 3 === 1 ? spbuRed : (tp.idx % 5 === 0 ? matAndesite : matWhiteClean);
        if (gPar) LMK.put(stripeMat, gPar, tp.id);
        const gCap = slopedPrism(tp.a, tp.b, tp.ya + 0.82, tp.ya + 0.92, tp.yb + 0.82, tp.yb + 0.92, 0.30);
        if (gCap) LMK.put(matWhiteClean, gCap, tp.id);
      }
      /* Billboard besar ikonik di sudut daratan kering timur laut kanal (100% di luar jembatan & kanal, berumpak beton y=0, serong ~39° menghadap arus Jl. Tomang Raya!) */
      { const bx = -2433.0, bz = -1146.5, fBB = frame(bx, bz, 0.06);
        LMK.put(matAndesite, cyl(bx, bz, 0, 0.55, 1.15, 1.35, 8), -1);      // umpak beton solid di tanah kering y = 0
        LMK.put(matAndesite, cyl(bx, bz, 0.55, 13.6, 0.44, 0.54, 8), -1);   // tiang monopole baja-beton
        LMK.put(matAndesite, box(fBB, 0, -0.45, 11.4, 13.6, 0.42, 0.45), -1); // rangka balok pengaku belakang
        LMK.put(matWhiteClean, box(fBB, 0, 0, 11.2, 14.0, 6.2, 0.65), -1);
        LMK.put(lbGlow, box(fBB, 0, 0.38, 11.6, 13.2, 5.4, 0.12), -1);
      }

      /* =========================================================================
         UNDERPASS TOMANG & ELEMEN LENGKAP SIMPANG SUSUN TOMANG (1:1 STREET VIEW!)
         - Trench U-trough turun y = 0.56 -> -4.2 m + dinding penahan beton + bougainvillea merah/pink
         - Portal baja kuning-hitam ikonik "JALAN TOL / MOTOR DILARANG MASUK" + rambu larangan motor
         - Rambu "KECUALI BUSWAY" di tepi jalur TransJakarta pink/merah + water barrier oranye
         - Mulut terowongan beton timur & barat berlampu LED natrium hangat di bawah S. Parman
         - 9 pilar trapesium "Jakarta" kuning & terakota di bawah flyover, taman sudut timur laut
           berpagar beton motif + pucuk merah + pohon rindang + payung pos, jalur sepeda hijau,
           zebra cross tegas, & pulau bundar tengah berkanstin kuning-hitam!
         ========================================================================= */
      {
        const matUpWall = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2beb5, roughness: 0.80, metalness: 0.03 }), 'upWall', { scale: 0.38, wetK: 0.28, floodK: 0.65 });
        const matUpCap  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8d4cb, roughness: 0.72, metalness: 0.04 }), 'upCap',  { scale: 0.42, wetK: 0.24, floodK: 0.72 });
        const matUpBlk  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.60, metalness: 0.16 }), 'upBlk',  { scale: 0.50, wetK: 0.20, floodK: 0.40 });
        const matUpYel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xedb818, roughness: 0.42, metalness: 0.10 }), 'upYel',  { scale: 0.44, wetK: 0.18, floodK: 0.85 });
        const matTunIn  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x26282b, roughness: 0.90, metalness: 0.04 }), 'tunIn',  { scale: 0.30, wetK: 0.15, floodK: 0.18 });
        const matTunLed = patch(new THREE.MeshStandardMaterial({ color: 0xfff3d4, roughness: 0.22, emissive: 0xffc66e, emissiveIntensity: 0.25 }), 'tunLed', sh => {
          sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(2.5, 1.82, 0.95) * (0.55 + 1.85 * uNight);');
        });
        const matBoug1  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9265a, roughness: 0.78, metalness: 0.02 }), 'boug1',  { scale: 0.72, wetK: 0.18, floodK: 0.55 });
        const matBoug2  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xed5882, roughness: 0.78, metalness: 0.02 }), 'boug2',  { scale: 0.72, wetK: 0.18, floodK: 0.55 });
        const matPucuk  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2482c, roughness: 0.76, metalness: 0.02 }), 'pucuk',  { scale: 0.70, wetK: 0.18, floodK: 0.45 });
        const matPierY  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe2a81e, roughness: 0.54, metalness: 0.05 }), 'pierYel', { scale: 0.36, wetK: 0.22, floodK: 0.88 });
        const matPierR  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa62626, roughness: 0.56, metalness: 0.05 }), 'pierRed', { scale: 0.36, wetK: 0.22, floodK: 0.82 });
        const matPadGry = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x86847c, roughness: 0.86, metalness: 0.02 }), 'padGry',  { scale: 0.48, wetK: 0.26, floodK: 0.55 });
        const matBikeG  = patch(new THREE.MeshStandardMaterial({ color: 0x2b8a54, roughness: 0.74, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8 }), 'bikeGrn', hoverable);
        const matStripe = patch(new THREE.MeshStandardMaterial({ color: 0xf4c425, roughness: 0.58, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -10 }), 'upStripe', hoverable);
        const matZebraW = patch(new THREE.MeshStandardMaterial({ color: 0xebeae4, roughness: 0.68, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -10 }), 'upZebra', hoverable);

        /* 1) Tekstur Rambu "JALAN TOL / MOTOR DILARANG MASUK", "No Motorcycle", "KECUALI BUSWAY", Mural "Jakarta", & Pagar Beton Motif */
        const matSignTol = mkCanvasPBR(512, 224, 'signTolUp', (c, w, h) => {
          c.fillStyle = '#1551a6'; c.fillRect(0, 0, w, h * 0.52);
          c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h * 0.52 - 10);
          c.fillStyle = '#ffffff'; c.font = '700 66px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('JALAN TOL', w / 2, h * 0.27);
          c.fillStyle = '#f6f6f2'; c.fillRect(0, h * 0.54, w, h * 0.46);
          c.strokeStyle = '#c92222'; c.lineWidth = 8; c.strokeRect(6, h * 0.54 + 4, w - 12, h * 0.46 - 10);
          c.fillStyle = '#c92222'; c.font = '700 38px sans-serif';
          c.fillText('MOTOR DILARANG MASUK', w / 2, h * 0.77);
        });
        const matNoMoto = mkCanvasPBR(256, 256, 'signNoMoto', (c, w, h) => {
          c.clearRect(0, 0, w, h);
          c.beginPath(); c.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
          c.lineWidth = 24; c.strokeStyle = '#d22222'; c.stroke();
          /* Siluet motor sederhana di tengah */
          c.fillStyle = '#1d1f22';
          c.beginPath(); c.arc(w * 0.34, h * 0.62, 22, 0, Math.PI * 2); c.arc(w * 0.66, h * 0.62, 22, 0, Math.PI * 2); c.fill();
          c.fillRect(w * 0.36, h * 0.46, w * 0.28, 18); c.fillRect(w * 0.48, h * 0.32, 22, 20);
          c.strokeStyle = '#d22222'; c.lineWidth = 20;
          c.beginPath(); c.moveTo(w * 0.22, h * 0.22); c.lineTo(w * 0.78, h * 0.78); c.stroke();
        }, { alphaTest: 0.5, double: true });
        const matNoEnter = mkCanvasPBR(256, 256, 'signNoEnt', (c, w, h) => {
          c.clearRect(0, 0, w, h);
          c.beginPath(); c.arc(w / 2, h / 2, w * 0.47, 0, Math.PI * 2); c.fillStyle = '#d22222'; c.fill();
          c.lineWidth = 10; c.strokeStyle = '#ffffff'; c.stroke();
          c.fillStyle = '#ffffff'; c.fillRect(w * 0.18, h * 0.42, w * 0.64, h * 0.16);
        }, { alphaTest: 0.5, double: true });
        const matBusSign = mkCanvasPBR(320, 180, 'signBusway', (c, w, h) => {
          c.fillStyle = '#f6f6f2'; c.fillRect(0, 0, w, h);
          c.strokeStyle = '#1b1d20'; c.lineWidth = 12; c.strokeRect(8, 8, w - 16, h - 16);
          c.fillStyle = '#181a1c'; c.font = '700 48px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('KECUALI', w / 2, h * 0.36); c.fillText('BUSWAY', w / 2, h * 0.70);
        });
        const mkPierBrandMat = (bgHex, accHex, key) => mkCanvasPBR(512, 256, key, (c, w, h) => {
          c.fillStyle = bgHex; c.fillRect(0, 0, w, h);
          /* Aksen siluet kota Jakarta & pita bawah */
          c.fillStyle = accHex; c.fillRect(0, h * 0.78, w, h * 0.22);
          c.fillStyle = 'rgba(255,255,255,0.16)';
          for (let i = 0; i < 12; i++) { const bh = 28 + ((i * 37) % 58); c.fillRect(24 + i * 40, h * 0.78 - bh, 26, bh); }
          c.fillStyle = 'rgba(255,255,255,0.92)'; c.font = '700 74px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('Jakarta', w * 0.56, h * 0.50);
          c.font = '600 24px sans-serif'; c.fillStyle = 'rgba(255,255,255,0.75)';
          c.fillText('KOTA KOLABORASI', w * 0.56, h * 0.70);
        }, { roughness: 0.58, metalness: 0.04 });
        const matPierBrandY = mkPierBrandMat('#e2a81e', '#c68d12', 'pierBrandY');
        const matPierBrandR = mkPierBrandMat('#a62626', '#7e1a1a', 'pierBrandR');
        const matMotifWall = mkCanvasPBR(512, 128, 'tomangMotif', (c, w, h) => {
          c.fillStyle = '#d4d3ce'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#bdbcb6'; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14);
          for (let x = 0; x < w; x += 64) {
            c.fillStyle = '#484b4f'; c.fillRect(x + 8, 22, 48, h - 44);
            c.fillStyle = '#d6d5d0'; c.fillRect(x + 16, 30, 32, h - 60);
            c.fillStyle = '#484b4f'; c.beginPath(); c.arc(x + 32, h / 2, 10, 0, Math.PI * 2); c.fill();
          }
        }, { roughness: 0.80, metalness: 0.03, repeat: [5, 1] });

        /* Helper semak bougainvillea rimbun berlapis organik (bebas pola bintik seragam!) */
        const addBougCluster = (x, y, z, seed) => {
          const hA = Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;
          const hB = Math.abs(Math.sin(seed * 78.233 + 1.7) * 24634.6345) % 1;
          const hC = Math.abs(Math.sin(seed * 37.719 + 4.3) * 19283.4123) % 1;
          const ox = (hA - 0.5) * 0.42, oz = (hB - 0.5) * 0.42;
          const rL = 0.46 + hC * 0.26;
          const gLeaf = new THREE.IcosahedronGeometry(rL, 0);
          gLeaf.scale(1.15 + hA * 0.35, 0.72 + hB * 0.32, 1.05 + hC * 0.30);
          gLeaf.rotateY(hA * 6.28);
          gLeaf.translate(x + ox, y + 0.30 + hB * 0.14, z + oz);
          LMK.put(hC > 0.55 ? matLeafL : matLeafD, gLeaf, -1);
          /* 2 gugus kelopak bunga acak meriah bertumpuk (merah-magenta / pink koral / terakota hangat) */
          for (let b = 0; b < 2; b++) {
            const hb = Math.abs(Math.sin((seed + b * 3.1) * 45.164) * 31987.21) % 1;
            const rF = 0.28 + hb * 0.22;
            const gFlw = new THREE.IcosahedronGeometry(rF, 0);
            gFlw.scale(1.1 + hb * 0.3, 0.68 + hA * 0.28, 1.05 + hB * 0.25);
            gFlw.rotateY(hb * 6.28);
            gFlw.translate(x + ox + (hb - 0.5) * 0.46, y + 0.50 + hb * 0.28, z + oz + ((b ? hA : hC) - 0.5) * 0.46);
            LMK.put(hb < 0.44 ? matBoug1 : hb < 0.80 ? matBoug2 : matPucuk, gFlw, -1);
          }
        };

        /* Helper bangun satu U-Trough Underpass lengkap (dinding penahan miring, kanstin kuning-hitam, marka kuning, bougainvillea) */
        const buildUnderpassTrough = (upEntry, sStart, sEnd, isEast) => {
          if (!upEntry) return;
          const pl = upEntry.pl, yfn = upEntry.yfn, y0 = upEntry.y0, hw = upEntry.r.w * 0.5;
          const Lside = pl.offset(hw + 0.32), Rside = pl.offset(-(hw + 0.32));
          /* Marka garis tengah kuning + garis tepi kuning ganda mengikuti persis lereng aspal! */
          const mkStripe = (off, sw, dashed) => {
            const spl = off ? pl.offset(off) : pl;
            for (let i = 0; i < spl.p.length - 1; i++) {
              const s0 = pl.c[i], s1 = pl.c[i + 1];
              if (s1 < sStart - 8 || s0 > sEnd + 2) continue;
              if (dashed && i % 2 === 1) continue;
              const g = slopedPrism(spl.p[i], spl.p[i + 1], yfn(s0) + 0.025, yfn(s0) + 0.045, yfn(s1) + 0.025, yfn(s1) + 0.045, sw);
              if (g) LMK.put(matStripe, g, -1);
            }
          };
          mkStripe(0, 0.16, false);
          mkStripe(hw - 0.30, 0.10, false); mkStripe(hw - 0.50, 0.10, false);
          mkStripe(-(hw - 0.30), 0.10, false); mkStripe(-(hw - 0.50), 0.10, false);

          /* Dinding penahan beton miring kiri & kanan + panel motif geometris luar + kanstin kuning-hitam + planter bougainvillea */
          for (const side of [Lside, Rside]) {
            const isOuterNorth = (side === Lside);
            for (let i = 0; i < side.p.length - 1; i++) {
              const s0 = pl.c[i], s1 = pl.c[i + 1];
              if (s1 < sStart || s0 > sEnd) continue;
              const ya = yfn(s0), yb2 = yfn(s1);
              const rampRiseA = isEast ? THREE.MathUtils.smoothstep(s0, sStart, sStart + 14) : (1 - THREE.MathUtils.smoothstep(s0, sEnd - 12, sEnd));
              const rampRiseB = isEast ? THREE.MathUtils.smoothstep(s1, sStart, sStart + 14) : (1 - THREE.MathUtils.smoothstep(s1, sEnd - 12, sEnd));
              const topA = y0 + 0.28 + 0.74 * rampRiseA, topB = y0 + 0.28 + 0.74 * rampRiseB;
              const gW = slopedPrism(side.p[i], side.p[i + 1], ya - 0.42, topA, yb2 - 0.42, topB, 0.52);
              if (gW) LMK.put(matUpWall, gW, -1);
              const gCap = slopedPrism(side.p[i], side.p[i + 1], topA, topA + 0.12, topB, topB + 0.12, 0.62);
              if (gCap) LMK.put(matUpCap, gCap, -1);
              /* Kanstin pengaman kuning-hitam di dasar dalam dinding */
              const a = side.p[i], b = side.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], segL = Math.hypot(dx, dz);
              if (segL > 0.3) {
                const frK = frame(a[0], a[1], Math.atan2(dz, dx));
                const nK = Math.max(1, Math.round(segL / 1.4));
                for (let k = 0; k < nK; k++) {
                  const u0 = (k + 0.5) / nK, yk = ya + (yb2 - ya) * u0;
                  LMK.put((i * 3 + k) % 2 === 0 ? matUpYel : matUpBlk, box(frK, u0 * segL, 0, yk - 0.04, segL / nK - 0.04, 0.28, 0.62), -1);
                }
                /* Panel motif beton geometris di sisi luar dinding penahan East U-trough (persis foto Street View #4!) */
                if (isEast && s0 >= sStart + 6 && s1 <= sEnd - 2) {
                  const midTop = (topA + topB) * 0.5;
                  const wallH = Math.max(0.32, midTop - (y0 + 0.04));
                  addTexturedPanel(matMotifWall, segL, wallH, 0.08, frK, segL * 0.5, isOuterNorth ? -0.28 : 0.28, y0 + 0.04);
                }
              }
              /* Deretan pagar perdu bougainvillea kontinu rimbun di atas dinding penahan beton (inti daun rapat + gugus bunga tumpang-tindih organik!) */
              if ((isEast && s0 >= sStart + 10 && s1 <= sEnd - 1.5) || (!isEast && s0 >= sStart + 1.5 && s1 <= sEnd - 10)) {
                const gHedgeCore = slopedPrism(side.p[i], side.p[i + 1], topA + 0.08, topA + 0.54, topB + 0.08, topB + 0.54, 0.62);
                if (gHedgeCore) LMK.put(matLeafD, gHedgeCore, -1);
                const nB = Math.max(2, Math.round(segL / 0.78));
                for (let k = 0; k < nB; k++) {
                  const f = (k + 0.35 + ((i * 7 + k * 13) % 5) * 0.08) / nB;
                  addBougCluster(a[0] + dx * f, topA + (topB - topA) * f + 0.06, a[1] + dz * f, i * 19 + k * 11 + (side === Lside ? 3 : 97));
                }
              }
            }
          }
          /* Elemen Jalan Tol / Underpass Pendekatan Timur (bahu merah bata, kanstin kuning-hitam, PJU ganda tinggi, kotak trafo, rambu jalur sepeda - Foto #4!) */
          if (isEast) {
            for (let sP = sStart + 12; sP < sEnd - 6; sP += 24) {
              const [px, pz, ptx, ptz] = pl.at(sP);
              const fLamp = frame(px, pz, Math.atan2(ptz, ptx));
              const [lx, lz] = fLamp.P(0, -(hw + 0.32));
              LMK.put(matPadGry, cyl(lx, lz, y0 + 0.85, 7.6, 0.09, 0.14, 8), -1);
              LMK.put(matPadGry, box(fLamp, 0, -(hw + 0.32) + 1.0, y0 + 8.38, 0.12, 0.10, 2.1), -1);
              LMK.put(matPadGry, box(fLamp, 0, -(hw + 0.32) - 1.0, y0 + 8.38, 0.12, 0.10, 2.1), -1);
              LMK.put(lbGlow,    box(fLamp, 0, -(hw + 0.32) + 1.9, y0 + 8.28, 0.32, 0.08, 0.56), -1);
              LMK.put(lbGlow,    box(fLamp, 0, -(hw + 0.32) - 1.9, y0 + 8.28, 0.32, 0.08, 0.56), -1);
            }
            /* Bahu jalan bata terakota di sisi luar utara dinding penahan + kotak trafo PLN/dishub */
            const redSh = pl.offset(-(hw + 1.25));
            for (let i = 0; i < redSh.p.length - 1; i++) {
              const s0 = pl.c[i], s1 = pl.c[i + 1];
              if (s1 < sStart + 6 || s0 > sEnd - 2) continue;
              const gRed = slopedPrism(redSh.p[i], redSh.p[i + 1], y0 + 0.005, y0 + 0.018, y0 + 0.005, y0 + 0.018, 1.15);
              if (gRed) LMK.put(matTerra, gRed, -1);
            }
            const [txU, tzU, utx, utz] = pl.at(26);
            const fBoxU = frame(txU, tzU, Math.atan2(utz, utx));
            LMK.put(matPadGry, box(fBoxU, 0, -(hw + 0.35), y0 + 0.95, 1.15, 1.35, 0.72), -1);
            LMK.put(matUpBlk,  box(fBoxU, 0, -(hw + 0.72), y0 + 1.25, 0.75, 0.65, 0.06), -1);
          }
        };

        /* Helper bangun Portal Terowongan Beton + 18 m Lorong Gelap Berlampu Natrium Hangat */
        const buildTunnelPortal = (x, z, tx, tz, yFloor, wClear) => {
          const fr = frame(x, z, Math.atan2(tz, tx));
          const hw = wClear * 0.5, wallT = 0.68, roofY = -0.18, capTop = 0.32, thLen = 19.0;
          /* Bingkai depan portal beton + pelat tutup rata jalan + strip peringatan kuning-hitam */
          LMK.put(matUpCap, box(fr, 0.6, 0, roofY, 1.6, capTop - roofY, wClear + wallT * 2 + 0.4), -1);
          for (const sd of [-1, 1]) {
            LMK.put(matUpCap, box(fr, 0.6, sd * (hw + wallT * 0.5), yFloor - 0.3, 1.6, capTop - (yFloor - 0.3), wallT), -1);
          }
          for (let k = -5; k <= 5; k++) {
            LMK.put(Math.abs(k) % 2 === 0 ? matUpYel : matUpBlk, box(fr, -0.18, k * 0.58, roofY + 0.02, 0.14, 0.36, 0.56), -1);
          }
          /* Lorong terowongan beton gelap 19 m masuk ke kolong S. Parman + strip lampu LED plafon hangat */
          LMK.put(matTunIn, box(fr, thLen * 0.5, 0, roofY - 0.25, thLen, 0.45, wClear + wallT * 2), -1);
          LMK.put(matTunIn, box(fr, thLen * 0.5, 0, yFloor - 0.35, thLen, 0.32, wClear + wallT * 2), -1);
          for (const sd of [-1, 1]) {
            LMK.put(matTunIn, box(fr, thLen * 0.5, sd * (hw + wallT * 0.5), yFloor - 0.2, thLen, roofY - yFloor + 0.25, wallT), -1);
          }
          for (let d = 2.4; d < thLen - 1.5; d += 3.2) {
            LMK.put(matTunLed, box(fr, d, 0, roofY - 0.34, 1.9, 0.12, 0.36), -1);
          }
        };

        /* Bangun East U-Trough, West U-Trough, East/West Tunnel Portals, Overhead Gantry "JALAN TOL", & Rambu Busway */
        if (TOMANG_UP_DATA.east) {
          const E = TOMANG_UP_DATA.east;
          buildUnderpassTrough(E, 8.5, E.pl.L, true);
          /* East Box Tunnel Portal tepat di ujung barat w762108343 masuk bawah S. Parman */
          const [epx, epz, etx, etz] = E.pl.at(E.pl.L);
          buildTunnelPortal(epx, epz, etx, etz, -4.2, 6.1);

          /* ICONIC YELLOW-BLACK OVERHEAD STEEL PORTAL GANTRY di mulut timur (s = 9.5 m, persis foto Street View!) */
          const [gx, gz, gtx, gtz] = E.pl.at(9.5), yG = E.yfn(9.5);
          const fG = frame(gx, gz, Math.atan2(gtz, gtx));
          const spanH = 3.55, beamY = 4.65;
          /* Pedestal beton kuning trapesium + kanstin kuning-hitam di pangkal kedua kaki gantry */
          for (const sd of [-1, 1]) {
            LMK.put(matUpYel, box(fG, 0, sd * spanH, yG - 0.06, 1.35, 0.45, 1.05), -1);
            LMK.put(matUpYel, box(fG, 0, sd * spanH, yG + 0.39, 0.96, 0.38, 0.78), -1);
            /* Tiang baja I-beam vertikal belang kuning-hitam */
            for (let k = 0; k < 7; k++) {
              LMK.put(k % 2 === 0 ? matUpBlk : matUpYel, box(fG, 0, sd * spanH, yG + 0.77 + k * 0.56, 0.34, 0.56, 0.34), -1);
            }
            /* Rambu bundar "Dilarang Masuk Motor" di muka kedua tiang vertikal */
            addTexturedPanel(matNoMoto, 0.08, 0.86, 0.86, fG, -0.24, sd * spanH, yG + 2.35);
          }
          /* Balok portal baja horizontal belang kuning-hitam melintang di atas 2 lajur underpass */
          const nBar = 12, barStep = (spanH * 2 + 0.42) / nBar;
          for (let k = 0; k < nBar; k++) {
            const dv = -(spanH + 0.21) + (k + 0.5) * barStep;
            LMK.put(k % 2 === 0 ? matUpYel : matUpBlk, box(fG, 0, dv, yG + beamY, 0.36, 0.44, barStep), -1);
          }
          /* Papan rambu utama "JALAN TOL / MOTOR DILARANG MASUK" persis di tengah atas portal! */
          addTexturedPanel(matSignTol, 0.14, 1.32, 3.25, fG, -0.02, 0, yG + beamY + 0.44);

          /* Rambu "DILARANG MASUK / KECUALI BUSWAY" di sisi utara (kanan foto) tepi jalur TransJakarta pink/merah */
          const [bx, bz, btx, btz] = E.pl.at(5.5);
          const fBus = frame(bx, bz, Math.atan2(btz, btx));
          const [spx, spz] = fBus.P(0, -4.15);
          LMK.put(matAndesite, cyl(spx, spz, E.y0 - 0.05, 3.45, 0.07, 0.07, 8), -1);
          addTexturedPanel(matNoEnter, 0.07, 0.86, 0.86, fBus, -0.06, -4.15, E.y0 + 2.65);
          addTexturedPanel(matBusSign, 0.07, 0.58, 0.96, fBus, -0.06, -4.15, E.y0 + 1.98);

          /* Barisan water barrier oranye di ujung gore pemisah lajur kiri Jl. Tomang Raya & mulut underpass */
          for (let d = -2.0; d <= 9.5; d += 1.95) {
            LMK.put(matOrangeBar, box(fBus, d, 3.95, E.y0, 1.48, 0.86, 0.46), -1);
            LMK.put(matUpYel, box(fBus, d, 3.95, E.y0 + 0.66, 0.62, 0.14, 0.50), -1);
          }
        }
        if (TOMANG_UP_DATA.west) {
          const W = TOMANG_UP_DATA.west;
          buildUnderpassTrough(W, 0, 62, false);
          /* West Box Tunnel Portal di ujung timur w164123498 keluar dari bawah S. Parman */
          const [wpx, wpz, wtx, wtz] = W.pl.at(0);
          buildTunnelPortal(wpx, wpz, -wtx, -wtz, -4.2, 5.8);
        }

        /* 2) 9 PILAR TRAPESIUM BERMURAL "Jakarta" (KUNING & TERAKOTA) DI BAWAH FLYOVER SIMPANG SUSUN TOMANG! */
        const flyById = new Map(FLY_DECKS.map(f => [f.id, f]));
        const BRANDED_PIERS = [
          /* Sisi Utara/Timur (kuning emas "Jakarta", persis foto media_1796122274828_7cff65f6.jpg!) */
          { id: 'w320149214', x: -3487.0, z: -499.5, yellow: true },
          { id: 'w320149214', x: -3506.3, z: -528.8, yellow: true },
          { id: 'w320149211', x: -3500.0, z: -495.8, yellow: true },
          { id: 'w320149211', x: -3518.0, z: -525.5, yellow: true },
          { id: 'w560008527', x: -3517.5, z: -492.0, yellow: true },
          { id: 'w560008527', x: -3542.3, z: -528.3, yellow: true },
          /* Sisi Selatan/Barat (terakota merah "Jakarta", persis foto Street View Apr 2025!) */
          { id: 'w320149214', x: -3454.9, z: -436.9, yellow: false },
          { id: 'w320149211', x: -3468.0, z: -434.3, yellow: false },
          { id: 'w560008527', x: -3478.8, z: -420.5, yellow: false },
          { id: 'w560008527', x: -3470.0, z: -399.5, yellow: false },
        ];
        const pushLoftedFlaredPier = (mat, fr, y0p, y1p, w0, d0, w1, d1) => {
          const ch = 0.22;
          const ring8 = (y, w, d) => {
            const hw = w * 0.5, hd = d * 0.5, cw = hw * (1 - ch), cd = hd * (1 - ch);
            const pts = [
              [-hd, cw], [-cd, hw], [cd, hw], [hd, cw],
              [hd, -cw], [cd, -hw], [-cd, -hw], [-hd, -cw],
            ];
            return pts.map(([u, v]) => { const [wx, wz] = fr.P(u, v); return [wx, y, wz]; });
          };
          const bot = ring8(y0p, w0, d0), top = ring8(y1p, w1, d1);
          const pos = [], n = 8;
          for (let k = 0; k < n; k++) {
            const kn = (k + 1) % n;
            pos.push(...bot[k], ...bot[kn], ...top[kn], ...bot[k], ...top[kn], ...top[k]);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.computeVertexNormals();
          LMK.put(mat, g, -1);
        };
        for (const bp of BRANDED_PIERS) {
          const f = flyById.get(bp.id); if (!f) continue;
          let bestS = 0, bestD = 1e9;
          for (let s = 0; s <= f.pl.L; s += 3) {
            const [px, pz] = f.pl.at(s), d = Math.hypot(px - bp.x, pz - bp.z);
            if (d < bestD) { bestD = d; bestS = s; }
          }
          const [, , tx, tz] = f.pl.at(bestS);
          const ySoffit = Math.max(4.1, f.yfn(bestS) - 1.75);
          const frP = frame(bp.x, bp.z, Math.atan2(tz, tx));
          /* Pondasi umpak beton tertanam (y = -0.20..0.46) + kanstin hitam-putih rapat */
          LMK.put(matAndesite, box(frP, 0, 0, -0.20, 2.75, 0.66, 4.35), -1);
          for (let k = -2; k <= 2; k++) {
            LMK.put(Math.abs(k) % 2 === 0 ? matWhiteClean : matUpBlk, box(frP, 1.44, k * 0.82, 0.14, 0.16, 0.30, 0.78), -1);
            LMK.put(Math.abs(k) % 2 === 0 ? matWhiteClean : matUpBlk, box(frP, -1.44, k * 0.82, 0.14, 0.16, 0.30, 0.78), -1);
          }
          /* Badan pilar trapesium LOFT KONTINU (mulus dari 3.2x1.65 m melebar ke 5.2x2.25 m -> NOL anak tangga!) */
          const pMat = bp.yellow ? matPierY : matPierR;
          const bMat = bp.yellow ? matPierBrandY : matPierBrandR;
          pushLoftedFlaredPier(pMat, frP, 0.45, ySoffit - 0.42, 3.20, 1.65, 5.20, 2.25);
          /* Panel grafis mural "Jakarta" miring sejajar kemiringan pilar pada kedua sisi lebar */
          const panelH = Math.min(2.35, ySoffit - 1.15);
          addTexturedPanel(bMat, 0.08, panelH, 3.45, frP, 1.00, 0, 0.82);
          addTexturedPanel(bMat, 0.08, panelH, 3.45, frP, -1.00, 0, 0.82, Math.PI);
          /* Kepala bantalan beton miring (haunched abutment cap) menopang rapat box-girder */
          LMK.put(matUpWall, box(frP, 0, 0, ySoffit - 0.44, 2.65, 0.68, 5.85), -1);
          for (const dv of [-2.15, 2.15]) {
            const [bx, bz] = frP.P(0, dv);
            const gBush = new THREE.IcosahedronGeometry(0.88, 0); gBush.scale(1.25, 0.68, 1.08); gBush.translate(bx, 0.82, bz);
            LMK.put(matLeafD, gBush, -1);
          }
        }
        /* Planter hijau tipis menerus HANYA di bibir luar parapet jembatan barat & timur (bukan bintik bulat pink-hijau di semua sisi!) */
        for (const [fid, sd] of [['w320149214', 1], ['w560008527', -1]]) {
          const f = flyById.get(fid); if (!f) continue;
          const hw = (f.w || 10) * 0.5 + 0.14;
          for (let s = 4; s < f.pl.L - 8; s += 5.5) {
            const [px, pz, tx, tz] = f.pl.at(s);
            if (pz < -506 || pz > -426) continue;
            const yt = f.yfn(s);
            if (yt < 4.2) continue;
            const nx = -tz, nz = tx;
            const fPl = frame(px + nx * hw * sd, pz + nz * hw * sd, Math.atan2(tz, tx));
            LMK.put(matLeafD, box(fPl, 0, 0, yt + 0.82, 5.2, 0.34, 0.42), -1);
          }
        }

        /* 3) TAMAN SUDUT TIMUR LAUT SIMPANG TOMANG (PAGAR BETON MOTIF + PUCUK MERAH + 5 POHON RINDANG + PAYUNG POS + LAMPU + RAMBU TRUSS!) */
        {
          const neWallPts = [[-3466, -522], [-3453, -514], [-3436, -509], [-3432, -525], [-3456, -531]];
          for (let i = 0; i < neWallPts.length; i++) {
            const a = neWallPts[i], b = neWallPts[(i + 1) % neWallPts.length];
            const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
            const frW = frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.atan2(dz, dx));
            /* Kanstin kuning-hitam di depan pagar beton motif */
            const nK = Math.max(2, Math.round(l / 1.5));
            for (let k = 0; k < nK; k++) {
              const u = -l * 0.5 + (k + 0.5) * (l / nK);
              LMK.put(k % 2 === 0 ? matUpYel : matUpBlk, box(frW, u, 0.36, 0.16, l / nK - 0.04, 0.24, 0.26), -1);
            }
            /* Pagar beton motif abu-putih berpola kotak/intan khas DKI (foto 2!) */
            addTexturedPanel(matMotifWall, l, 0.96, 0.32, frW, 0, 0, 0.20);
            LMK.put(matUpCap, box(frW, 0, 0, 1.16, l + 0.1, 0.12, 0.40), -1);
            /* Barisan semak pucuk merah & bougainvillea rimbun tepat di balik pagar motif (inti perdu rapat + tajuk acak!) */
            if (i < 3) {
              const gBaseH = slopedPrism([frW.P(-l * 0.48, -0.78)[0], frW.P(-l * 0.48, -0.78)[1]], [frW.P(l * 0.48, -0.78)[0], frW.P(l * 0.48, -0.78)[1]], 0.25, 1.32, 0.25, 1.32, 1.15);
              if (gBaseH) LMK.put(matLeafD, gBaseH, -1);
              const nH = Math.max(3, Math.round(l / 1.15));
              for (let k = 0; k < nH; k++) {
                const u = -l * 0.46 + ((k + 0.5) / nH) * (l * 0.92);
                const [hx, hz] = frW.P(u, -0.78 + Math.sin(k * 2.3) * 0.22);
                const hh = 0.58 + ((k * 17 + i * 7) % 5) * 0.08;
                const gh = new THREE.IcosahedronGeometry(hh, 0); gh.scale(1.2, 0.78, 1.1); gh.translate(hx, 1.28, hz);
                LMK.put(k % 2 === 0 ? matLeafL : matLeafD, gh, -1);
                const gt = new THREE.IcosahedronGeometry(hh * 0.76, 0); gt.scale(1.15, 0.52, 1.05); gt.translate(hx + Math.cos(k * 3.1) * 0.18, 1.66, hz + Math.sin(k * 2.7) * 0.18);
                LMK.put(k % 3 === 0 ? matBoug2 : matPucuk, gt, -1);
              }
            }
          }
          /* (5 pohon peneduh tropis taman sudut NE disuntikkan ke sistem TREES organik JakSim agar 100% menyatu dengan tajuk & angin diorama!) */
          /* Pulau sudut segitiga (wedge island) di ujung barat (-3458, -498): PAYUNG POS OKTAGONAL, bangku, pot bougainvillea, & lampu PJU ganda! */
          const [ux, uz] = [-3458.0, -498.0], fU = frame(ux, uz, -0.45);
          LMK.put(matPadGry, cyl(ux, uz, 0.16, 0.22, 3.15, 3.30, 12), -1);
          LMK.put(matAndesite, cyl(ux, uz, 0.14, 0.12, 3.38, 3.46, 12), -1);
          /* Payung shelter oktagonal belang kuning-biru-putih khas pos sudut Simpang Tomang (foto 2!) */
          LMK.put(matAndesite, cyl(ux, uz, 0.38, 2.75, 0.06, 0.08, 8), -1);
          const umbMats = [matUpYel, matWhiteClean, spbuBlu, matWhiteClean];
          for (let k = 0; k < 8; k++) {
            const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2, rU = 1.75;
            const gSeg = new THREE.BufferGeometry();
            gSeg.setAttribute('position', new THREE.Float32BufferAttribute([
              ux, 3.22, uz,
              ux + Math.cos(a0) * rU, 2.66, uz + Math.sin(a0) * rU,
              ux + Math.cos(a1) * rU, 2.66, uz + Math.sin(a1) * rU,
            ], 3));
            gSeg.computeVertexNormals();
            LMK.put(umbMats[k % 4], gSeg, -1);
          }
          /* Bangku beton & pot bougainvillea beralur di depan payung */
          LMK.put(matUpWall, box(fU, 0.4, 1.4, 0.38, 1.85, 0.48, 0.55), -1);
          LMK.put(matUpWall, cyl(ux + 2.3, uz + 0.6, 0.38, 0.72, 0.42, 0.54, 10), -1);
          addBougCluster(ux + 2.3, 1.05, uz + 0.6, 17);
          /* Tiang lampu PJU putih lengan ganda melengkung + gantry rangka baja rambu (foto 2!) */
          for (const [lx, lz, angL] of [[-3454, -509, -0.45], [-3441, -504, -0.45]]) {
            const fL = frame(lx, lz, angL);
            LMK.put(matWhiteClean, cyl(lx, lz, 0.2, 9.6, 0.11, 0.16, 8), -1);
            LMK.put(matWhiteClean, box(fL, 0, 1.1, 9.55, 0.16, 0.14, 2.3), -1);
            LMK.put(matWhiteClean, box(fL, 0, -1.1, 9.55, 0.16, 0.14, 2.3), -1);
            LMK.put(lbGlow, box(fL, 0, 2.05, 9.42, 0.36, 0.12, 0.65), -1);
            LMK.put(lbGlow, box(fL, 0, -2.05, 9.42, 0.36, 0.12, 0.65), -1);
          }
          /* Gantry rambu lalu lintas baja galvanis di tepi NE corner */
          const fGan = frame(-3448, -507, -0.44);
          LMK.put(matAndesite, cyl(-3448, -507, 0.2, 6.8, 0.16, 0.20, 8), -1);
          LMK.put(matAndesite, box(fGan, 0, 3.6, 6.2, 0.22, 0.62, 7.2), -1);
          LMK.put(spbuBlu, box(fGan, 0.14, 4.4, 5.95, 0.08, 1.35, 3.4), -1);
        }

        /* 4) PLAZA ASPAL TERBUKA SEAMLESS KOLONG SIMPANG SUSUN TOMANG + KOTAK YELLOW BOX JUNCTION BARAT (1:1 FOTO SATELIT!) + BUNDARAN CHEVRON! */
        {
          /* Hamparan aspal persimpangan memakai SHADER ASPAL JALAN ASLI groundMat(2) (cls=0, noZeb=1, polygonOffsetUnits:-11) -> warna, butir, hujan, & lampu malam 100% MENYATU SEAMLESS dengan aspal sekitar (nol tambalan abu-abu!) */
          const matPlazaAsph = groundMat(2, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -6 });
          const plazaPts = [
            [-3552, -482], [-3516, -496], [-3444, -492],
            [-3442, -438], [-3486, -418], [-3526, -414], [-3550, -452],
          ];
          const shpP = new THREE.Shape(plazaPts.map(([x, z]) => new THREE.Vector2(x, -z)));
          const gPlaza = new THREE.ShapeGeometry(shpP);
          gPlaza.rotateX(-Math.PI * 0.5);
          gPlaza.translate(0, 0.576, 0);
          fillAttr(gPlaza, 'aUvW', 2, [50, 0.5]);
          fillAttr(gPlaza, 'aRoad', 3, [20, 1, 8]);
          fillAttr(gPlaza, 'aRoad2', 2, [100, 0]);
          setMeta(gPlaza, -1);
          const mPlaza = new THREE.Mesh(gPlaza, matPlazaAsph);
          mPlaza.receiveShadow = true; scene.add(mPlaza);

          /* KOTAK PERSIMPANGAN YELLOW BOX JUNCTION (KOTAK + SILANG X KUNING) di sisi barat flyover S. Parman (persis foto satelit Google Maps!) */
          {
            const fYB = frame(-3522.0, -451.0, 1.04);
            const bw = 36.0, bd = 32.0, yYB = 0.588, lw = 0.42;
            LMK.put(matUpYel, box(fYB, 0,  bd * 0.5, yYB, bw, 0.018, lw), -1);
            LMK.put(matUpYel, box(fYB, 0, -bd * 0.5, yYB, bw, 0.018, lw), -1);
            LMK.put(matUpYel, box(fYB,  bw * 0.5, 0, yYB, lw, 0.018, bd - lw), -1);
            LMK.put(matUpYel, box(fYB, -bw * 0.5, 0, yYB, lw, 0.018, bd - lw), -1);
            /* Garis silang diagonal X kuning di dalam kotak (terpisah 4mm -> nol coplanar X overlap!) */
            const diagL = Math.hypot(bw - lw * 2, bd - lw * 2), diagA = Math.atan2(bd, bw);
            LMK.put(matUpYel, box(frame(-3522.0, -451.0, 1.04 + diagA), 0, 0, yYB + 0.004, diagL, 0.014, 0.34), -1);
            LMK.put(matUpYel, box(frame(-3522.0, -451.0, 1.04 - diagA), 0, 0, yYB + 0.008, diagL, 0.014, 0.34), -1);
          }

          /* Garis marka kuning tipis pengarah arus di mulut timur kolong (persis foto Street View Apr 2025, tanpa pembatas fisik!) */
          const fGuide = frame(-3455.0, -465.0, -0.46);
          LMK.put(matUpYel, box(fGuide, 4.5, 4.8, 0.584, 14.0, 0.015, 0.18), -1);
          LMK.put(matUpYel, box(fGuide, 4.5, -5.2, 0.584, 14.0, 0.015, 0.18), -1);
          /* Zebra cross HANYA di mulut luar timur Jl. Tomang Raya (di luar hamparan terbuka kolong jembatan!) */
          const putZebra = (cx, cz, ang, width, bars = 8) => {
            const fZ = frame(cx, cz, ang);
            for (let k = 0; k < bars; k++) {
              const dv = ((k + 0.5) / bars - 0.5) * width;
              LMK.put(matZebraW, box(fZ, 0, dv, 0.586, 3.0, 0.02, (width / bars) * 0.54), -1);
            }
          };
          putZebra(-3440.5, -482.5, -0.46, 9.2, 9);
          putZebra(-3443.5, -464.5, -0.46, 9.4, 9);

          /* BUNDARAN CHEVRON KUNING-HITAM IKONIK KOLONG SIMPANG SUSUN TOMANG (-3477.5, -456.5, tepat di tengah bawah flyover!):
             Apron beton bundar (r=5.2m, h=0.16m) + dinding silinder chevron diagonal kuning-hitam (r=4.3m, h=0.92m)
             + bagian dalam cekung gelap + 3 rambu chevron vertikal kuning-hitam menghadap arus datang! */
          {
            const [cxI, czI] = [-3477.5, -456.5], yBase = 0.585;
            /* 1) Tekstur kanvas PBR chevron diagonal kuning-hitam (dinding bundaran) & rambu chevron vertikal */
            const matChevWall = mkCanvasPBR(256, 128, 'tomangChevWall', (c, w, h) => {
              c.fillStyle = '#e8b314'; c.fillRect(0, 0, w, h);
              c.fillStyle = '#181a1d';
              c.beginPath();
              c.moveTo(0, 0); c.lineTo(w * 0.50, 0); c.lineTo(w * 0.82, h * 0.50); c.lineTo(w * 0.50, h);
              c.lineTo(0, h); c.lineTo(w * 0.32, h * 0.50); c.closePath(); c.fill();
              /* Pelapukan tipis realistis di dasar dinding */
              const grd = c.createLinearGradient(0, h * 0.78, 0, h);
              grd.addColorStop(0, 'rgba(30,28,24,0)'); grd.addColorStop(1, 'rgba(30,28,24,0.34)');
              c.fillStyle = grd; c.fillRect(0, h * 0.78, w, h * 0.22);
            }, { repeat: [14, 1], roughness: 0.62, metalness: 0.04 });
            const matChevSign = mkCanvasPBR(160, 224, 'tomangChevSign', (c, w, h) => {
              c.fillStyle = '#f0be18'; c.fillRect(0, 0, w, h);
              c.strokeStyle = '#181a1d'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
              c.fillStyle = '#181a1d';
              c.beginPath();
              c.moveTo(w * 0.22, h * 0.14); c.lineTo(w * 0.54, h * 0.14); c.lineTo(w * 0.84, h * 0.50);
              c.lineTo(w * 0.54, h * 0.86); c.lineTo(w * 0.22, h * 0.86); c.lineTo(w * 0.52, h * 0.50);
              c.closePath(); c.fill();
            }, { roughness: 0.42, metalness: 0.08 });

            /* 2) Apron beton bundar bawah kompak (r = 2.65m -> 100% bebas lajur traffic!) */
            LMK.put(matPadGry, cyl(cxI, czI, yBase, 0.16, 2.55, 2.65, 28), -1);
            /* 3) Dinding silinder chevron kuning-hitam (r = 2.25m, h = 0.78m) */
            const gChevOuter = new THREE.CylinderGeometry(2.22, 2.26, 0.78, 32, 1, true);
            gChevOuter.translate(cxI, yBase + 0.16 + 0.39, czI);
            const mChevOuter = new THREE.Mesh(gChevOuter, matChevWall);
            mChevOuter.castShadow = true; mChevOuter.receiveShadow = true; scene.add(mChevOuter);
            /* Dinding dalam cekung gelap */
            const gChevInner = new THREE.CylinderGeometry(1.92, 1.92, 0.78, 28, 1, true);
            const ciIdx = gChevInner.index.array;
            for (let i = 0; i < ciIdx.length; i += 3) { const tmp = ciIdx[i + 1]; ciIdx[i + 1] = ciIdx[i + 2]; ciIdx[i + 2] = tmp; }
            gChevInner.index.needsUpdate = true;
            gChevInner.computeVertexNormals();
            gChevInner.translate(cxI, yBase + 0.16 + 0.39, czI);
            const mChevInner = new THREE.Mesh(gChevInner, matTunIn);
            mChevInner.receiveShadow = true; scene.add(mChevInner);
            LMK.put(matTunIn, cyl(cxI, czI, yBase + 0.16, 0.22, 1.92, 1.92, 24), -1);
            const gRim = new THREE.RingGeometry(1.90, 2.24, 32);
            gRim.rotateX(-Math.PI * 0.5); gRim.translate(cxI, yBase + 0.16 + 0.782, czI);
            const mRim = new THREE.Mesh(gRim, matUpBlk); mRim.receiveShadow = true; scene.add(mRim);

            /* 4) 3 rambu peringatan chevron vertikal kuning-hitam di bibir bundaran menghadap arus datang */
            for (const angS of [-0.46, -0.46 + (Math.PI * 2) / 3, -0.46 + (Math.PI * 4) / 3]) {
              const sx = cxI + Math.cos(angS) * 2.08, sz = czI + Math.sin(angS) * 2.08;
              const fS = frame(sx, sz, angS);
              LMK.put(matUpBlk, cyl(sx, sz, yBase + 0.16, 1.65, 0.045, 0.05, 8), -1);
              addTexturedPanel(matChevSign, 0.07, 0.84, 0.58, fS, 0.02, 0, yBase + 1.02);
            }
          }

          /* 5) PULAU PLANTER SEGITIGA BERTINGKAT PUTIH (Wedge Islands, Foto #3 & #5) + JALUR SEPEDA HIJAU (Foto #4 & #5)! */
          const putWedgePlanter = (wx, wz, yaw, len = 6.2, wid = 3.2) => {
            const fw = frame(wx, wz, yaw);
            LMK.put(matPadGry,     box(fw, 0, 0, 0.58, len, 0.14, wid), -1);
            LMK.put(matWhiteClean, box(fw, -0.3, 0, 0.72, len * 0.82, 0.42, wid * 0.76), -1);
            LMK.put(matUpCap,      box(fw, -0.3, 0, 1.14, len * 0.86, 0.08, wid * 0.80), -1);
            for (let k = -2; k <= 2; k++) {
              LMK.put(k % 2 === 0 ? matWhiteClean : matUpBlk, box(fw, k * (len * 0.18),  wid * 0.46, 0.62, len * 0.16, 0.18, 0.22), -1);
              LMK.put(k % 2 === 0 ? matUpBlk : matWhiteClean, box(fw, k * (len * 0.18), -wid * 0.46, 0.62, len * 0.16, 0.18, 0.22), -1);
            }
            for (let k = -1; k <= 1; k++) {
              const [sx, sz] = fw.P(k * 1.4, 0);
              addBougCluster(sx, 1.15, sz, Math.round(wx + wz) + k * 7);
            }
          };
          putWedgePlanter(-3448.5, -497.5, -0.46, 5.4, 2.8);
          putWedgePlanter(-3471.0, -408.5, 1.08, 5.8, 3.0);

          /* Jalur Sepeda Hijau Kontinu sepanjang tepi utara Jl. Tomang Raya (menghadap Simpang Tomang, Foto #4 & #5!) */
          for (const ridBike of ['w688103037', 'w560008540', 'w1239767490']) {
            const rdB = ROADS.find(x => x.r.id === ridBike);
            if (!rdB || !rdB.pl) continue;
            const bOff = rdB.pl.offset(-(rdB.r.w * 0.5 - 0.85));
            for (let i = 0; i < bOff.p.length - 1; i++) {
              const gBk = slopedPrism(bOff.p[i], bOff.p[i + 1], rdB.y0 + 0.008, rdB.y0 + 0.022, rdB.y0 + 0.008, rdB.y0 + 0.022, 1.35);
              if (gBk) LMK.put(matBikeG, gBk, -1);
            }
          }

          /* PULAU PLANTER BARAT & RAMBU TOL HIJAU "↑ Kebon Jeruk / Tangerang / Karawaci / Merak — LEWAT JALAN TOL"
             (tepi selatan dekat Pos Polisi Turjawali, 100% di luar kotak Yellow Box Junction & aspal terbuka kolong!) */
          {
            const [wxI, wzI] = [-3504.0, -416.5], fW = frame(wxI, wzI, -0.46), yW = 0.585;
            /* Dasar pulau + dinding planter bermotif kuning-hitam & kanstin belang */
            LMK.put(matPadGry, box(fW, 0, 0, yW, 6.4, 0.14, 5.0), -1);
            for (let k = 0; k < 10; k++) {
              const u = -2.7 + k * 0.60;
              LMK.put(k % 2 === 0 ? matUpYel : matUpBlk, box(fW, u, 2.38, yW + 0.02, 0.56, 0.20, 0.24), -1);
              LMK.put(k % 2 === 0 ? matUpBlk : matUpYel, box(fW, u, -2.38, yW + 0.02, 0.56, 0.20, 0.24), -1);
            }
            for (let k = 0; k < 8; k++) {
              const v = -2.0 + k * 0.57;
              LMK.put(k % 2 === 0 ? matUpYel : matUpBlk, box(fW, 3.08, v, yW + 0.02, 0.24, 0.20, 0.52), -1);
              LMK.put(k % 2 === 0 ? matUpBlk : matUpYel, box(fW, -3.08, v, yW + 0.02, 0.24, 0.20, 0.52), -1);
            }
            /* Bak planter dinding kuning-hitam rendah (h = 0.68m) + aksen bingkai gelap */
            LMK.put(matUpYel, box(fW, -0.2, 0, yW + 0.14, 5.2, 0.66, 3.8), -1);
            LMK.put(matUpBlk, box(fW, -0.2, 0, yW + 0.78, 5.32, 0.08, 3.92), -1);
            LMK.put(matUpBlk, box(fW, 2.42, 0, yW + 0.44, 0.06, 0.34, 3.2), -1);
            /* Rimbunan bougainvillea merah-pink di dalam bak planter */
            for (const [du, dv, sd] of [[-1.9, -1.0, 51], [-1.8, 0.9, 52], [-0.4, -1.1, 53], [-0.3, 1.0, 54], [0.9, -0.9, 55], [0.9, 0.9, 56], [1.6, 0.0, 57]]) {
              const [bx, bz] = fW.P(du, dv);
              addBougCluster(bx, yW + 0.82, bz, sd);
            }
            /* Dua pot guci putih klasik di muka timur pulau (mengapit papan rambu tol hijau!) */
            for (const dv of [-1.45, 1.45]) {
              const [px, pz] = fW.P(2.45, dv);
              LMK.put(matWhiteClean, cyl(px, pz, yW + 0.14, 0.34, 0.24, 0.32, 12), -1);
              LMK.put(matWhiteClean, cyl(px, pz, yW + 0.48, 0.48, 0.46, 0.26, 12), -1);
              LMK.put(matWhiteClean, cyl(px, pz, yW + 0.96, 0.08, 0.50, 0.48, 12), -1);
              addBougCluster(px, yW + 1.02, pz, dv < 0 ? 61 : 62);
            }
            /* Papan rambu jalan tol hijau "↑ Kebon Jeruk / Tangerang / Karawaci / Merak — LEWAT JALAN TOL" */
            const matTollGrn = mkCanvasPBR(512, 320, 'tomangTollGrn', (c, w, h) => {
              c.fillStyle = '#0f6b3a'; c.fillRect(0, 0, w, h);
              c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.strokeRect(10, 10, w - 20, h - 20);
              /* Panah putih ke atas di sisi kiri */
              c.fillStyle = '#ffffff';
              c.beginPath(); c.moveTo(64, 48); c.lineTo(96, 94); c.lineTo(76, 94); c.lineTo(76, 150); c.lineTo(52, 150); c.lineTo(52, 94); c.lineTo(32, 94); c.closePath(); c.fill();
              c.font = '700 44px sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
              c.fillText('Kebon Jeruk', 120, 72);
              c.fillText('Tangerang', 120, 128);
              c.fillText('Karawaci', 120, 184);
              c.fillText('Merak', 120, 236);
              c.fillStyle = '#e8f5ec'; c.font = '700 26px sans-serif'; c.textAlign = 'center';
              c.fillText('LEWAT JALAN TOL', w * 0.56, 282);
            }, { roughness: 0.40, metalness: 0.08 });
            for (const dv of [-1.25, 1.25]) {
              const [gx, gz] = fW.P(0.6, dv);
              LMK.put(matAndesite, cyl(gx, gz, yW + 0.14, 4.1, 0.085, 0.095, 8), -1);
            }
            addTexturedPanel(matTollGrn, 0.10, 2.35, 3.85, fW, 0.65, 0, yW + 1.85);
          }

          /* Jalur sepeda hijau khas DKI (#2b8a54, lebar 1.45 m) di sepanjang Jl. Tomang Raya melintasi Simpang Tomang (foto 3!) */
          const BIKE_ROAD_IDS = new Set(['w758411203', 'w1220487711', 'w560008523', 'w1220487712', 'w1239767488']);
          for (const rd of ROADS) {
            if (!BIKE_ROAD_IDS.has(rd.r.id)) continue;
            const side = rd.pl.offset(rd.r.w * 0.5 - 1.1);
            for (let i = 0; i < side.p.length - 1; i++) {
              const gB = slopedPrism(side.p[i], side.p[i + 1], rd.y0 + 0.012, rd.y0 + 0.032, rd.y0 + 0.012, rd.y0 + 0.032, 1.45);
              if (gB) LMK.put(matBikeG, gB, -1);
            }
          }
        }
      }

      /* Kantor Kelurahan Petojo Selatan (Jl. Petojo Melintang No. 19): gedung Pemprov DKI 4 lantai modern putih-andesit terbuka tanpa pagar (NOL goldM!) */
      addDet('w484269173', ({ r, fid, ring, scaleR }) => {
        const H = r.h;
        LMK.put(matAndesite, ext([scaleR(ring, 1.02)], 0, 1.4), fid);
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.012)], 3.2, H - 0.8), fid);
        for (let y = 3.4; y < H; y += 3.5) LMK.put(matWhiteClean, ext([scaleR(ring, 1.028)], y, y + 0.62), fid);
        LMK.put(matWhiteClean, ext([scaleR(ring, 1.04)], H - 0.4, H + 0.85), fid);
        LMK.put(matAndesite, ext([scaleR(ring, 1.044)], H + 0.85, H + 1.15), fid);
        const es = edges(ring, 5).sort((a, b) => b.l - a.l);
        if (es[0]) {
          LMK.put(matWhiteClean, box(es[0].fr, es[0].l * 0.5, -1.8, 3.6, Math.min(es[0].l * 0.55, 11), 0.42, 3.4), fid);
          LMK.put(matAndesite, box(es[0].fr, es[0].l * 0.5 - 3.6, -3.2, 0, 0.45, 3.6, 0.45), fid);
          LMK.put(matAndesite, box(es[0].fr, es[0].l * 0.5 + 3.6, -3.2, 0, 0.45, 3.6, 0.45), fid);
        }
      });
      /* PT Realta Chakradarma (Jl. Petojo Melintang No. 25A): gedung kantor IT 4–5 lantai berfasad krem-beige rapi + jendela kaca gelap + kanopi drop-off */
      addDet('w501940769', ({ r, fid, ring, scaleR }) => {
        const H = r.h;
        LMK.put(matAndesite, ext([scaleR(ring, 1.018)], 0, 3.2), fid);
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.01)], 3.2, H - 0.4), fid);
        for (let y = 3.2; y < H; y += 3.2) LMK.put(stoneLM, ext([scaleR(ring, 1.026)], y, y + 0.82), fid);
        for (const e of edges(ring, 4)) {
          const nF = Math.max(2, Math.floor(e.l / 3.8));
          for (let k = 0; k <= nF; k++) LMK.put(stoneLM, box(e.fr, (k / nF) * e.l, -0.30, 3.2, 0.38, H - 3.2, 0.36), fid);
        }
        LMK.put(stoneLM, ext([scaleR(ring, 1.036)], H - 0.3, H + 0.85), fid);
        LMK.put(matAndesite, ext([scaleR(ring, 0.56)], H + 0.85, H + 2.3), fid);
        const es = edges(ring, 5).sort((a, b) => b.l - a.l);
        if (es[0]) LMK.put(w1Champ, box(es[0].fr, es[0].l * 0.5, -1.8, 3.5, Math.min(es[0].l * 0.52, 11), 0.36, 3.4), fid);
      });
      /* Mako Paspampres: buildings, yards, fences and planting live in paspampres-campus.js */
      createPaspampresCampus(ctx).build();
      const matGalvPasp = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xaab0b6, roughness: 0.76, metalness: 0.10 }), 'paspGalv', { scale: 0.42, wetK: 0.22 });
      /* Pura Agung Wira Satya Bhuana: built in pura-wira-satya-bhuana.js */
      /* the compiled world can drop this footprint, so fall back to the OSM ring */
      const pura = createPuraWiraSatyaBhuana(ctx).main;
      if (ctx.getB('w1567013670')) addDet('w1567013670', pura);
      else {
        const ring = [[-1293.5, -1160], [-1293.5, -1154], [-1307, -1153], [-1307.5, -1159]];
        pura({ fid: -1, ring, scaleR: (rg, k) => rg.map(([x, z]) => [-1300.4 + (x + 1300.4) * k, -1156.5 + (z + 1156.5) * k]) });
      }
      /* RS THT Bedah Prof. Nizar (Jl. Kesehatan) & Grha Infracomm (Jl. Tanah Abang II) */
      addDet('w496643326', ({ r, fid, ring, scaleR }) => {
        const H = r.h;
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.012)], 3.2, H - 0.5), fid);
        for (let y = 3.5; y < H; y += 3.5) LMK.put(matWhiteClean, ext([scaleR(ring, 1.028)], y, y + 0.65), fid);
        LMK.put(matWhiteClean, ext([scaleR(ring, 1.04)], H - 0.3, H + 0.8), fid);
        const es = edges(ring, 5).sort((a, b) => b.l - a.l);
        if (es[0]) LMK.put(w1SkyGlass, box(es[0].fr, es[0].l * 0.5, -1.8, 3.4, Math.min(es[0].l * 0.45, 10), 0.35, 3.2), fid);
      });
      addDet('w494110659', ({ r, fid, ring, scaleR }) => {
        const H = r.h;
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.012)], 4, H - 0.5), fid);
        for (let y = 4; y < H; y += 3.8) LMK.put(w1Champ, ext([scaleR(ring, 1.025)], y, y + 0.45), fid);
        LMK.put(w1Champ, ext([scaleR(ring, 1.035)], H - 0.4, H + 1.0), fid);
      });
      /* BCA KCU Suryopranoto (Jl. Suryopranoto No. 40, tepat di pintu keluar Jl. Petojo Melintang):
         Arsitektur HQ Bank BCA yang recognizable: podium lobi andesit/granit, curtain-wall kaca biru-gelap berbingkai aluminium,
         pita mahkota biru korporat BCA + signage malam, & kanopi drop-off lebar menghadap Jl. Suryopranoto! */
      addDet('w496864437', ({ r, fid, ring, scaleR }) => {
        const H = r.h;
        LMK.put(matAndesite, ext([scaleR(ring, 1.032)], 0, 4.8), fid);
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.015)], 4.8, H - 1.2), fid);
        for (let y = 4.8; y < H - 0.8; y += 3.4) LMK.put(w1Champ, ext([scaleR(ring, 1.028)], y, y + 0.46), fid);
        for (const e of edges(ring, 5)) {
          const nF = Math.max(3, Math.floor(e.l / 4.2));
          for (let k = 0; k <= nF; k++) LMK.put(w1Champ, box(e.fr, (k / nF) * e.l, -0.32, 4.6, 0.34, H - 4.6, 0.42), fid);
        }
        const rB = scaleR(ring, 1.048);
        LMK.put(spbuBlu, ext([rB], H - 1.4, H + 1.4), fid);
        LMK.put(matWhiteClean, ext([scaleR(ring, 1.054)], H + 1.4, H + 1.8), fid);
        LMK.put(w1Champ, ext([scaleR(ring, 0.62)], H + 1.8, H + 3.6), fid);
        for (const e of edges(rB, 8)) LMK.put(lbGlow, box(e.fr, e.l * 0.5, -0.22, H, e.l * 0.76, 0.72, 0.36), fid);
        const es = edges(ring, 6).sort((a, b) => b.l - a.l);
        if (es[0]) {
          LMK.put(spbuBlu, box(es[0].fr, es[0].l * 0.5, -2.6, 4.6, Math.min(es[0].l * 0.55, 16), 0.65, 5.2), fid);
          LMK.put(matAndesite, box(es[0].fr, es[0].l * 0.5 - 5.2, -4.6, 0, 0.65, 4.6, 0.65), fid);
          LMK.put(matAndesite, box(es[0].fr, es[0].l * 0.5 + 5.2, -4.6, 0, 0.65, 4.6, 0.65), fid);
        }
      });
      /* Kompleks Dinas Kesehatan DKI (gedung, halaman, gedung Pusat Krisis, masjid): dinkes-campus.js.
         The callback also carries the Jl. Kesehatan streetscape and tree tunnel below. */
      const dinkes = createDinkesCampus(ctx);
      addDet('w494063850', dinkes.masjid);
      addDet('w494063985', (args) => {
        dinkes.main(args);
        /* COMPLETE JL. KESEHATAN · PURA AGUNG · MAKO PASPAMPRES · DINAS KESEHATAN DKI STREETSCAPE & LUSH TREE TUNNEL!
           1:1 sv_dinkes_dki_front.png (Apr 2025) & sat_paspampres_kesehatan.png: patterned sidewalks, black-white kanstin curbs,
           yellow tactile strips, PJU lamps, bollards, & 115+ compact slim-trunk trees (ZERO wide-root beringin/trembesi!) */
        const kesPts = [
          [-1369.0, -1312.0], [-1352.0, -1248.0], [-1330.0, -1166.5],
          [-1323.0, -1137.0], [-1309.0, -1083.0], [-1306.0, -1069.5],
          [-1303.0, -1035.5], [-1303.0, -995.0],  [-1304.0, -906.0],
        ];
        const compSp = ['ketapang_tier', 'tabebuya', 'glodokan', 'palem', 'tabebuya_yel', 'ketapang_tier'];
        const pushKesTree = (tx, tz, sp, sc = 0.94) => {
          if (!ctx.state?.EXTRA_TREES) return;
          if (ctx.roadNear?.(tx, tz, -1, 1.35) || ctx.inBld?.(tx, tz, 1.45)) return;
          if (tx < roadX(tz) && tz > GATE.z0 - 3 && tz < PYLON_Z + 13) return; /* Dinkes gate mouth and pylon stay open */
          ctx.state.EXTRA_TREES.push([tx, tz, sp, sc, 0, 2]);
        };
        const pushKesShrub = (sx, sz, yaw, sxS, syS, szS, rC, gC, bC) => {
          if (ctx.roadNear?.(sx, sz, -1, 0.85) || ctx.inBld?.(sx, sz, 0.95)) return;
          window.__EXTRA_SHRUBS?.push([sx, 0.18, sz, yaw, sxS, syS, szS, rC, gC, bC]);
        };
        let kIdx = 0;
        for (let i = 0; i < kesPts.length - 1; i++) {
          const [x0, z0] = kesPts[i], [x1, z1] = kesPts[i + 1];
          const segL = Math.hypot(x1 - x0, z1 - z0);
          if (segL < 8) continue;
          const yaw = Math.atan2(z1 - z0, x1 - x0);
          const fk = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, yaw);
          /* Both sidewalks + yellow tactile guiding strips + black-white kanstin curbs (sv_dinkes_dki_front.png!) */
          for (const sd of [-1, 1]) {
            LMK.put(stoneLM,  box(fk, 0, sd * 5.2, -0.14, segL, 0.28, 3.2), -1);
            LMK.put(spbuYel,  box(fk, 0, sd * 5.0,  0.145, segL, 0.02, 0.30), -1);
            for (let u = -segL * 0.46; u <= segL * 0.46; u += 2.4) {
              const km = ((Math.round(u / 2.4)) & 1) === 0 ? matWhiteClean : matDarkMil;
              LMK.put(km, box(fk, u, sd * 3.55, 0.04, 1.18, 0.22, 0.28), -1);
            }
          }
          /* Continuous lush tree tunnel + ornamental shrubs + PJU streetlamps & bollards on BOTH sides of Jl. Kesehatan! */
          for (let u = -segL * 0.45; u <= segL * 0.45; u += 9.5) {
            for (const sd of [-1, 1]) {
              const [tx, tz] = fk.P(u, sd * 6.4);
              pushKesTree(tx, tz, compSp[(kIdx + (sd > 0 ? 2 : 0)) % compSp.length], 0.96);
              const [sx, sz] = fk.P(u + 3.2, sd * 5.6);
              pushKesShrub(sx, sz, yaw, 1.45, 0.68, 1.65, (kIdx % 3 === 0) ? 0.64 : 0.22, (kIdx % 3 === 0) ? 0.40 : 0.52, (kIdx % 3 === 0) ? 0.36 : 0.18);
            }
            if (kIdx % 2 === 0) {
              const [lx, lz] = fk.P(u, -4.4);
              if (!ctx.roadNear?.(lx, lz, -1, 0.6)) {
                LMK.put(matGalvPasp, cyl(lx, lz, -0.10, 6.8, 0.09, 0.06, 6), -1);
                LMK.put(lbGlow,      box(frame(lx, lz, yaw), 0, 0.85, 6.65, 0.32, 0.12, 0.65), -1);
              }
            }
            kIdx++;
          }
        }
        /* Lush compact trees along Jl. Petojo Melintang, Jl. Persatuan Guru, Jl. Tanah Abang II & inside Mako Paspampres + Dinkes DKI yards! */
        const surroundTrees = [
          /* Jl. Petojo Melintang */
          [-1308, -1180, 'ketapang_tier', 0.94], [-1284, -1184, 'tabebuya', 0.90], [-1260, -1190, 'glodokan', 0.92],
          [-1236, -1196, 'palem', 0.94],         [-1210, -1212, 'ketapang_tier', 0.92],
          /* Jl. Persatuan Guru & West Campus/Hospital pockets */
          [-1348, -1140, 'ketapang_tier', 0.94], [-1372, -1134, 'tabebuya_yel', 0.90], [-1398, -1128, 'glodokan', 0.92],
          [-1424, -1122, 'ketapang_tier', 0.94], [-1452, -1116, 'palem', 0.94],        [-1480, -1110, 'tabebuya', 0.90],
          [-1400, -1236, 'tabebuya', 0.90],
          /* Jl. Tanah Abang II boulevard trees (x = -1480..-1160, z ≈ -898..-912) */
          [-1470, -914, 'ketapang_tier', 0.94],  [-1435, -912, 'tabebuya', 0.90],       [-1395, -910, 'glodokan', 0.92],
          [-1355, -908, 'ketapang_tier', 0.94],  [-1278, -898, 'palem', 0.94],          [-1244, -896, 'ketapang_tier', 0.94],
          [-1206, -894, 'tabebuya_yel', 0.90],   [-1170, -892, 'ketapang_tier', 0.94],
        ];
        for (let si = 0; si < surroundTrees.length; si++) {
          const [tx, tz, sp, sc] = surroundTrees[si];
          pushKesTree(tx, tz, sp, sc);
          if (si % 2 === 0) pushKesShrub(tx + 2.5, tz + 2.0, si * 0.5, 1.55, 0.68, 1.45, 0.22, 0.52, 0.18);
        }
      });
      /* Grha GLS Suryopranoto (1.423 m², 6 lantai) */
      addDet('w497049980', ({ r, fid, ring, scaleR }) => {
        const H = r.h;
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.012)], 4, H - 0.5), fid);
        for (let y = 4; y < H; y += 3.8) LMK.put(stoneLM, ext([scaleR(ring, 1.026)], y, y + 0.55), fid);
        LMK.put(w1Champ, ext([scaleR(ring, 1.038)], H - 0.4, H + 1.1), fid);
      });
      /* Pembatas jalur busway ditangani 1 pintu secara junction-aware di loop street props (otomatis putus di perempatan, pertigaan, lampu merah, zebra cross, & halte!) */
      /* SIMPANG HARMONI: Pos Polisi Harmoni (daratan sudut solid!), Pos Polisi Tomang, Halte TransJakarta Harmoni Temporer (2024–2026), Menara BTN (+ Antena!), Istana Harmoni, Plaza Harmoni, Postspaarbank! */
      { /* 1) Pos Polisi Lalu Lintas 3D (Simpang Harmoni & Simpang Tomang): dinding kaca + atap limasan biru Polantas + rotator biru-merah + water barrier oranye! */
        const putPosPol = (x, z, ang) => {
          const fP = frame(x, z, ang);
          LMK.put(matAndesite, box(fP, 0, 0, 0.18, 6.2, 0.45, 5.2), -1);
          LMK.put(matWhiteClean, box(fP, 0, 0, 0.63, 5.4, 0.95, 4.4), -1);
          LMK.put(w1SkyGlass, box(fP, 0, 0, 1.58, 5.2, 1.85, 4.2), -1);
          LMK.put(matPoliceBlu, box(fP, 0, 0, 3.43, 6.4, 0.55, 5.4), -1);
          LMK.put(matWhiteClean, box(fP, 0, 0, 3.98, 5.0, 0.52, 4.0), -1);
          LMK.put(matPoliceBlu, box(fP, 0, 0, 4.50, 3.2, 0.55, 2.4), -1);
          /* lampu strobo biru-merah di puncak + papan "POS POLISI" + water barrier oranye-putih di depan */
          LMK.put(matTJBlu, box(fP, -0.55, 0, 5.05, 0.55, 0.32, 0.38), -1);
          LMK.put(spbuRed, box(fP, 0.55, 0, 5.05, 0.55, 0.32, 0.38), -1);
          LMK.put(lbGlow, box(fP, 0, 2.75, 3.55, 4.2, 0.38, 0.18), -1);
          for (const bx of [-3.6, -1.6, 1.6, 3.6]) LMK.put(bx < 0 ? matOrangeBar : matWhiteClean, box(fP, bx, 3.4, 0.2, 1.5, 0.85, 0.52), -1);
        };
        /* Pos Polisi Simpang Harmoni (verifikasi Google Street View Apr 2025): berdiri di ujung selatan pulau median antara Jl. Gajah Mada & Jl. Contra Flow (-746.5, -1814), BUKAN di trotoar sudut barat Harmoni Plaza! */
        {
          const fPolH = frame(-746.5, -1814.0, -0.22);
          /* Plinth beton + bangunan utama royal-blue + aneks gelap sisi barat laut (persis Street View Apr 2025!) */
          LMK.put(matAndesite,   box(fPolH,  0.0,  0.0, -0.15, 7.4, 0.50, 5.2), -1);
          LMK.put(matPoliceBlu,  box(fPolH,  0.8,  0.0,  0.35, 4.4, 3.35, 3.8), -1);
          LMK.put(w1SkyGlass,    box(fPolH,  0.8,  1.88, 1.45, 3.2, 1.35, 0.16), -1);
          LMK.put(matWhiteClean, box(fPolH,  0.8,  0.0,  3.70, 4.8, 0.28, 4.2), -1);
          LMK.put(matDarkMil,    box(fPolH, -2.1, -0.2,  0.35, 3.1, 3.05, 3.4), -1);
          LMK.put(stoneLM,       box(fPolH, -2.1, -0.2,  3.40, 3.2, 0.20, 3.5), -1);
          const matPolHarmSign = mkArchSign(512, 128, 'polHarmoniSign', (c, w, h) => {
            c.fillStyle = '#0d3b7d'; c.fillRect(0, 0, w, h);
            c.fillStyle = '#f5c724'; c.font = '900 58px "Helvetica Neue", Arial, sans-serif';
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText('POLISI', w * 0.5, h * 0.44);
            c.fillStyle = '#ffffff'; c.font = '700 22px "Helvetica Neue", Arial, sans-serif';
            c.fillText('POS LALU LINTAS HARMONI', w * 0.5, h * 0.80);
          }, 'vec3(1.0, 0.96, 0.88)', 1.15);
          putArchSign(matPolHarmSign, 3.8, 0.72, fPolH, 0.8, 1.98, 3.25, 0);
          /* Menara rangka baja billboard besar di atas/belakang Pos Polisi Harmoni + tiang lampu sorot tinggi (high-mast) */
          for (const uLeg of [-3.4, 0.0, 3.4]) {
            const [lx, lz] = fPolH.P(uLeg, -2.1);
            LMK.put(matDarkMil, cyl(lx, lz, -0.15, 11.4, 0.14, 0.18, 8), -1);
          }
          LMK.put(matDarkMil, box(fPolH, 0.0, -2.1, 5.4, 7.6, 0.18, 0.36), -1);
          LMK.put(matDarkMil, box(fPolH, 0.0, -2.1, 10.6, 7.6, 0.18, 0.36), -1);
          LMK.put(matDarkMil, box(fPolH, 0.0, -1.85, 5.6, 7.8, 5.0, 0.32), -1);
          const matHarmBb = mkArchSign(768, 384, 'harmoniMedBb', (c, w, h) => {
            const g = c.createLinearGradient(0, 0, w, h);
            g.addColorStop(0, '#0c5ca8'); g.addColorStop(1, '#12a3d9');
            c.fillStyle = g; c.fillRect(0, 0, w, h);
            c.fillStyle = '#ffffff'; c.font = '900 66px "Helvetica Neue", Arial, sans-serif';
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText('JAKARTA PUSAT', w * 0.5, h * 0.40);
            c.fillStyle = '#ffe052'; c.font = '800 32px "Helvetica Neue", Arial, sans-serif';
            c.fillText('SIMPANG HARMONI · TOD MRT FASE 2', w * 0.5, h * 0.68);
          }, 'vec3(0.95, 0.98, 1.0)', 1.10);
          putArchSign(matHarmBb, 7.4, 4.4, fPolH, 0.0, -1.65, 8.1, 0);
          /* Tiang lampu sorot high-mast galvanis 15 m di tepi taman median NW */
          const [hmx, hmz] = fPolH.P(3.8, -5.8);
          LMK.put(matAndesite, cyl(hmx, hmz, -0.15, 0.75, 0.48, 0.55, 8), -1);
          LMK.put(stoneLM,     cyl(hmx, hmz,  0.60, 14.5, 0.14, 0.28, 10), -1);
          LMK.put(matDarkMil,  box(frame(hmx, hmz, -0.22), 0, 0, 14.9, 1.85, 0.38, 1.85), -1);
          LMK.put(lbGlow,      box(frame(hmx, hmz, -0.22), 0, 0, 14.72, 1.55, 0.14, 1.55), -1);
        }
        /* Pos Polisi Lalu Lintas Simpang Susun Tomang (pulau aman di sisi barat-utara kolong antara pilar w320149214 & w320149211, Foto #1 & #2!) */
        {
          const fPolT = frame(-3498.5, -509.5, -0.46);
          LMK.put(matAndesite,   box(fPolT, 0, 0, -0.15, 7.6, 0.56, 5.8), -1);
          LMK.put(matWhiteClean, box(fPolT, 0, 0,  0.41, 6.4, 0.95, 4.4), -1);
          LMK.put(w1SkyGlass,    box(fPolT, 0, 0,  1.36, 6.1, 1.65, 4.1), -1);
          LMK.put(matPoliceBlu,  box(fPolT, 0, 0,  3.01, 7.2, 0.58, 5.0), -1);
          LMK.put(matWhiteClean, box(fPolT, 0, 0,  3.59, 5.8, 0.36, 3.8), -1);
          LMK.put(matTJBlu,      box(fPolT, -0.6, 0, 4.05, 0.55, 0.30, 0.38), -1);
          LMK.put(spbuRed,       box(fPolT,  0.6, 0, 4.05, 0.55, 0.30, 0.38), -1);
          const matPolSignT = mkCanvasPBR(512, 128, 'polTomSign', (c, w, h) => {
            c.fillStyle = '#0f3670'; c.fillRect(0, 0, w, h);
            c.fillStyle = '#ffffff'; c.font = '900 44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText('POLISI', w * 0.5, h * 0.38);
            c.fillStyle = '#f2c22e'; c.font = '700 22px sans-serif';
            c.fillText('POS LALU LINTAS TOMANG', w * 0.5, h * 0.76);
          }, { emissive: 0x224488, emissiveIntensity: 0.45 });
          addTexturedPanel(matPolSignT, 0.12, 0.54, 4.2, fPolT, 0, 2.52, 3.02, Math.PI * 0.5);
          /* Dinding panel abutment putih bersih di sisi belakang pos (persis kiri Foto #1 & #2!) */
          LMK.put(matWhiteClean, box(fPolT, -6.2, -1.8, -0.15, 5.2, 3.45, 0.65), -1);
        }
        /* 2) Halte TransJakarta Harmoni Temporer (2024–2026, sesuai harmoni_top.jpg & halte_tj_0.jpg!):
              Sepasang halte presisi di bantaran tepi Kanal Ciliwung (Gajah Mada & Hayam Wuruk) — nol sentuh air & nol makan lajur mobil! */
        const angCanal = Math.atan2(-147, -33.5);
        for (const [hx, hz, hw] of [[-756.8, -1906.5, 4.6], [-775.4, -1902.2, 3.8]]) {
          const fH = frame(hx, hz, angCanal);
          LMK.put(matAndesite, box(fH, 0, 0, 0.2, 48, 0.95, hw), -1);
          LMK.put(w1SkyGlass, box(fH, 0, 0, 1.15, 42, 3.2, hw - 0.6), -1);
          LMK.put(matWhiteClean, box(fH, 0, 0, 4.35, 50, 0.65, hw + 0.7), -1);
          LMK.put(w1Champ, box(fH, 0, 0, 5.0, 48, 0.28, hw + 0.2), -1);
          for (let u = -20; u <= 20; u += 4.4) {
            LMK.put(matWhiteClean, box(fH, u, hw * 0.44, 1.15, 0.68, 3.2, 0.24), -1);
            LMK.put(matWhiteClean, box(fH, u, -hw * 0.44, 1.15, 0.68, 3.2, 0.24), -1);
          }
          /* Ramp akses landai berpagar besi hitam di ujung selatan halte menuju zebra cross Harmoni */
          LMK.put(matAndesite, box(fH, -29, 0, 0.2, 11, 0.45, hw * 0.72), -1);
          LMK.put(matDarkMil, box(fH, -29, hw * 0.35, 0.65, 11, 1.05, 0.14), -1);
          LMK.put(matDarkMil, box(fH, -29, -hw * 0.35, 0.65, 11, 1.05, 0.14), -1);
          LMK.put(matDarkMil, box(fH, -29, 0, 3.25, 10.5, 0.16, hw * 0.78), -1);
          LMK.put(spbuBlu, box(fH, 0, hw * 0.48, 3.85, 11, 0.65, 0.16), -1);
          LMK.put(lbGlow, box(fH, 0, hw * 0.50, 4.5, 40, 0.22, 0.18), -1);
        }
      }
      /* Menara Bank BTN (w501899081, 99 m — 1:1 foto duta_merlin_1.jpg!):
         Fasad batu krem + kaca biru-perak reflektif + jendela segitiga puncak + pita logo BTN biru-merah + MENARA ANTENA BAJA TINGGI (+34 m)! */
      addDet('w501899081', ({ r, fid, ring, scaleR, cx, cz }) => {
        const H = r.h;
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.01)], 10, H - 1.5), fid);
        for (let y = 12; y < H - 4; y += 5.8) LMK.put(stoneLM, ext([scaleR(ring, 1.026)], y, y + 1.35), fid);
        for (const e of edges(ring, 8)) {
          const nC = Math.max(3, Math.floor(e.l / 7.5));
          for (let k = 0; k <= nC; k++) LMK.put(stoneLM, box(e.fr, (k / nC) * e.l, -0.34, 10, 0.65, H - 10, 0.52), fid);
        }
        LMK.put(stoneLM, ext([scaleR(ring, 1.04)], H - 4.5, H + 1.8), fid);
        LMK.put(spbuBlu, ext([scaleR(ring, 1.048)], H - 1.2, H + 0.4), fid);
        LMK.put(spbuRed, ext([scaleR(ring, 1.048)], H + 0.4, H + 1.0), fid);
        /* Menara antena telekomunikasi rangka baja raksasa di atap Menara BTN (ikon langit Harmoni!) */
        LMK.put(matWhiteClean, cyl(cx - 4, cz - 2, H + 1.8, 22, 0.45, 2.2, 4), fid);
        LMK.put(spbuRed, cyl(cx - 4, cz - 2, H + 23.8, 12, 0.14, 0.48, 4), fid);
        LMK.put(lbGlow, cyl(cx - 4, cz - 2, H + 35.8, 0.9, 0.25, 0.25, 6), fid);
      });
      /* Apartemen Istana Harmoni (w121986304, 98 m — 1:1 foto duta_merlin_1.jpg!):
         Pita balkon krem-putih horizontal + jendela reflektif + mahkota oktagonal atap limasan & galeri berkisi vertikal */
      addDet('w121986304', ({ r, fid, ring, scaleR, cx, cz }) => {
        const H = r.h;
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.01)], 10, H - 2), fid);
        for (let y = 10; y < H - 2; y += 4.6) LMK.put(matWhiteClean, ext([scaleR(ring, 1.028)], y, y + 1.15), fid);
        LMK.put(matWhiteClean, ext([scaleR(ring, 1.038)], H - 2.0, H + 2.2), fid);
        LMK.put(w1SkyGlass, ext([scaleR(ring, 0.72)], H + 2.2, H + 6.4), fid); // galeri kaca puncak
        LMK.put(stoneLM, ext([scaleR(ring, 0.76)], H + 6.4, H + 8.6), fid);    // atap limasan puncak
        LMK.put(stoneLM, ext([scaleR(ring, 0.46)], H + 8.6, H + 10.6), fid);
        LMK.put(matWhiteClean, cyl(cx, cz, H + 10.6, 12, 0.12, 0.28, 6), fid);
      });
      /* Plaza Harmoni / Duta Merlin (w121986330), Wisma Sarinah (w121986306), & Ruko Gajah Mada (w121986299) */
      for (const hid of ['w121986330', 'w121986306', 'w121986299']) addDet(hid, ({ r, fid, ring, scaleR }) => {
        const H = r.h;
        LMK.put(matAndesite, ext([scaleR(ring, 1.02)], -0.15, 3.8), fid);
        LMK.put(w1SkyGlass, ext([scaleR(ring, 0.972)], 3.8, H - 0.6), fid);
        for (let y = 4.0; y < H; y += 3.8) LMK.put(stoneLM, ext([scaleR(ring, 1.018)], y, y + 0.72), fid);
        LMK.put(w1Champ, ext([scaleR(ring, 1.028)], H - 0.4, H + 1.1), fid);
      });
      /* Harmoni Plaza · Jl. Suryopranoto (w121986318, verifikasi 1:1 Google Street View Apr 2025 & Satelit!):
         Fasad menara lengkung berkaca tirai biru-hijau reflektif, bingkai kolom & trim HIJAU CERAH, kanopi masuk berkolom silinder abu-abu,
         papan LED vertikal melingkari sudut, pagar rendah pier putih-besi hitam tepi Jl. Suryopranoto, & 3 drum menara pendingin atap! */
      addDet('w121986318', ({ r, fid, ring, scaleR, cx, cz }) => {
        const H = r.h || 25.5;
        LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], -0.15, 3.8), fid);
        LMK.put(matCyanGlass,  ext([scaleR(ring, 0.962)], 3.8, H - 0.5), fid);
        for (let y = 3.8; y < H - 0.8; y += 3.6) {
          LMK.put(matMint, ext([scaleR(ring, 1.005)], y, y + 0.96), fid);
        }
        for (const e of edges(ring, 4.5)) {
          const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
          const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
          const nC = Math.max(2, Math.floor(e.l / 5.4));
          for (let k = 0; k <= nC; k++) {
            LMK.put(matMint, box(e.fr, (k / nC) * e.l, -0.26 * outS, 3.8, 0.58, H - 3.8, 0.50), fid);
          }
        }
        /* Parapet mahkota atap hijau-putih + dek atap gelap + rumah mesin tangga & 3 menara pendingin silinder khas satelit */
        LMK.put(matMint,       ext([scaleR(ring, 1.018)], H - 0.5, H + 1.15), fid);
        LMK.put(matDarkMil,    ext([scaleR(ring, 0.945)], H - 0.1, H + 0.35), fid);
        LMK.put(stoneLM,       ext([scaleR(ring, 0.42)],  H + 0.35, H + 3.4), fid);
        LMK.put(matMint,       ext([scaleR(ring, 0.44)],  H + 3.4, H + 3.75), fid);
        for (const ox of [-10.5, -3.5, 3.5]) {
          LMK.put(matWhiteClean, cyl(cx + ox, cz - 2.2, H + 0.35, 2.6, 2.35, 2.35, 14), fid);
          LMK.put(matDarkMil,    cyl(cx + ox, cz - 2.2, H + 2.95, 0.38, 1.85, 1.85, 14), fid);
        }
        /* Kanopi kantilever berlis hijau di atas kolom silinder abu-abu + papan LED sudut & HARMONI PLAZA */
        const fHp = frame(cx + 27.4, cz + 0.5, Math.PI * 0.5);
        LMK.put(matAndesite,   box(fHp, 0, -1.6, -0.15, 13.6, 0.42, 3.8), fid);
        LMK.put(matMint,       box(fHp, 0, -2.0,  4.15, 13.4, 0.58, 3.8), fid);
        LMK.put(matWhiteClean, box(fHp, 0, -2.0,  4.73, 13.5, 0.16, 3.9), fid);
        LMK.put(lbGlow,        box(fHp, 0, -2.0,  4.02, 11.4, 0.08, 2.8), fid);
        for (const uCol of [-5.2, -1.8, 1.8, 5.2]) {
          const [cxC, czC] = fHp.P(uCol, -3.2);
          LMK.put(stoneLM, cyl(cxC, czC, -0.15, 4.35, 0.24, 0.24, 10), fid);
        }
        /* Pos Satpam mungil keramik putih bersih di pelataran sudut Harmoni Plaza (sesuai Street View Apr 2025!) */
        LMK.put(matWhiteClean, box(fHp, -9.2, -2.6, -0.15, 2.6, 2.75, 2.2), fid);
        LMK.put(w1SkyGlass,    box(fHp, -9.2, -3.72, 1.05, 1.8, 1.15, 0.12), fid);
        LMK.put(matMint,       box(fHp, -9.2, -2.6,  2.60, 3.1, 0.28, 2.7), fid);
        const matHpSign = mkArchSign(768, 144, 'harmoniPlazaSign', (c, w, h) => {
          c.fillStyle = '#0e5a3d'; c.fillRect(0, 0, w, h);
          c.strokeStyle = '#d8f2e6'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16);
          c.fillStyle = '#ffffff'; c.font = '900 54px "Helvetica Neue", Arial, sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('HARMONI PLAZA', w * 0.5, h * 0.52);
        }, 'vec3(0.92, 1.0, 0.96)', 1.15);
        putArchSign(matHpSign, 9.8, 1.70, fHp, 0, -0.45, H - 1.2, Math.PI);
        /* Billboard LED vertikal bertumpuk di sudut selatan-timur Harmoni Plaza (verifikasi Street View!) */
        LMK.put(matDarkMil, box(fHp, 7.6, -0.85, 6.4, 3.8, 10.6, 0.42), fid);
        const matHpLed = mkArchSign(256, 640, 'harmoniPlazaLed', (c, w, h) => {
          const g = c.createLinearGradient(0, 0, 0, h);
          g.addColorStop(0, '#0a4d68'); g.addColorStop(0.5, '#088395'); g.addColorStop(1, '#05bfdb');
          c.fillStyle = g; c.fillRect(0, 0, w, h);
          c.fillStyle = '#ffffff'; c.font = '900 34px "Helvetica Neue", Arial, sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('HARMONI', w * 0.5, h * 0.30);
          c.fillText('PLAZA', w * 0.5, h * 0.40);
          c.fillStyle = '#ffe569'; c.font = '800 22px "Helvetica Neue", Arial, sans-serif';
          c.fillText('JAKARTA PUSAT', w * 0.5, h * 0.58);
        }, 'vec3(0.90, 0.98, 1.0)', 1.35);
        putArchSign(matHpLed, 3.4, 9.8, fHp, 7.6, -1.08, 11.7, Math.PI);
        /* Pagar rendah pier putih-abu & jeruji besi hitam + semak rimbun tepi Jl. Suryopranoto */
        for (let fx = cx - 22; fx <= cx + 16; fx += 4.5) {
          LMK.put(matWhiteClean, box(frame(fx, cz + 17.5, 0), 0, 0, -0.15, 0.42, 1.35, 0.42), fid);
          LMK.put(matDarkMil,    box(frame(fx + 2.25, cz + 17.5, 0), 0, 0, 0.35, 4.1, 0.82, 0.08), fid);
          LMK.put(matLeafD,      box(frame(fx + 2.25, cz + 16.4, 0), 0, 0, 0.0, 4.0, 0.92, 0.95), fid);
        }
      });
      /* Gedung Postspaarbank Heritage (w751814035) + Sudut SW Nitour Indo (w493626345) & Ruko Suryopranoto (w493626393):
         Verifikasi Street View Apr 2025: Nitour Indo berplaster putih 3 lantai, fasia lantai dasar pink-koral, jendela porthole bulat,
         huruf vertikal biru NITOUR, billboard atap berbingkai hitam, & atap limasan terakota mulus (polyLimasan)! */
      for (const [hid, hDef, wallMat] of [['w751814035', 9.5, matWhiteClean], ['w493626345', 11.2, matWhiteClean], ['w493626393', 11.2, stoneLM]]) {
        addDet(hid, ({ r, fid, ring, scaleR, cx, cz }) => {
          const H = r.h || hDef;
          LMK.put(matAndesite, ext([scaleR(ring, 1.008)], -0.15, 1.25), fid);
          LMK.put(w1SkyGlass,  ext([scaleR(ring, 0.964)], 1.25, H - 0.8), fid);
          for (let y = 1.25; y < H - 0.6; y += 3.3) {
            LMK.put(y < 3.6 && hid === 'w493626345' ? matOrangeBar : wallMat, ext([scaleR(ring, 1.004)], y, y + 1.05), fid);
          }
          for (const e of edges(ring, 4.0)) {
            const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
            const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
            const nC = Math.max(2, Math.floor(e.l / 4.2));
            for (let k = 0; k <= nC; k++) {
              LMK.put(matWhiteClean, box(e.fr, (k / nC) * e.l, -0.24 * outS, 1.25, 0.48, H - 1.5, 0.42), fid);
            }
          }
          LMK.put(matWhiteClean, ext([scaleR(ring, 1.022)], H - 0.7, H + 0.15), fid);
          LMK.put(matTerra, polyLimasan(ring, H + 0.15, 3.3, 0.48, 9.5, 5), fid);
          if (hid === 'w493626345') {
            /* Papan vertikal biru NITOUR + billboard LED atap berbingkai hitam menghadap Simpang Harmoni! */
            const fNit = frame(cx + 5.5, cz - 12.2, -0.45);
            LMK.put(matDarkMil, box(fNit, 0, 0, H + 2.2, 10.6, 4.8, 0.42), fid);
            const matNitBb = mkArchSign(512, 256, 'nitourRoofBb', (c, w, h) => {
              c.fillStyle = '#0e2d5c'; c.fillRect(0, 0, w, h);
              c.fillStyle = '#ffffff'; c.font = '900 68px "Helvetica Neue", Arial, sans-serif';
              c.textAlign = 'center'; c.textBaseline = 'middle';
              c.fillText('NITOUR INDO', w * 0.5, h * 0.44);
              c.fillStyle = '#6ec6ff'; c.font = '700 28px "Helvetica Neue", Arial, sans-serif';
              c.fillText('HARMONI · JL. MAJAPAHIT', w * 0.5, h * 0.76);
            }, 'vec3(0.94, 0.98, 1.0)', 1.20);
            putArchSign(matNitBb, 10.0, 4.2, fNit, 0, -0.24, H + 4.6, Math.PI);
          }
        });
      }
      /* =========================================================================
         SIMPANG HARMONI — REKONSTRUKSI 1:1 STREET VIEW APR 2025 & SATELIT:
         1) Haluan Tugu Harmoni (dek beton membulat menutup celah air, balustrad beton KUNING EMAS
            berlubang pil vertikal + coping krem, 2 pilar oktagonal kuning-putih bermahkota perunggu, semak Ixora merah!)
         2) Bantaran Utara & Selatan Kanal Ciliwung (tepat di luar tepi poligon air w28706633, NOL kotak melayang di air!):
            lereng semak hijau-merah menerus + curb beton gelap bertopi kuning tepi Jl. Ir. H. Juanda!
         3) Taman Median NW + 2 Bak Beton Pohon + Hoarding MRT Jakarta CP202 + Gantry Truss RPPJ Jl. Contra Flow!
         4) Pulau Teardrop Sudut NW Harmoni Plaza (bollard silinder strip merah-hitam + semak) & Sudut SE Setneg
            (trotoar terakota, pos jaga biru-putih, pagar pilar putih berkanopi & jeruji besi hitam berujung emas)!
         ========================================================================= */
      {
        const hitDriveHarm = (x, z, pad = 0.5) => {
          const cell = _ROAD_GRID.get(Math.floor(x / _ROAD_CS) + ',' + Math.floor(z / _ROAD_CS));
          if (!cell) return false;
          for (let i = 0; i < cell.length; i++) {
            const s = cell[i]; if (s[8]) continue;
            const lim = s[6] + pad;
            const u = Math.max(0, Math.min(1, ((x - s[0]) * s[2] + (z - s[1]) * s[3]) / s[4]));
            const ex = s[0] + s[2] * u - x, ez = s[1] + s[3] * u - z;
            if (ex * ex + ez * ez < lim * lim) return true;
          }
          return false;
        };
        /* 1) HALUAN TUGU HARMONI: dek beton membulat, balustrad kuning-emas berlubang pil, 2 pilar oktagonal bermahkota perunggu, & bunga Soka/Ixora merah! */
        const prowCx = -707.5, prowCz = -1786.5;
        LMK.put(matAndesite,   cyl(prowCx, prowCz, -0.15, 0.56, 8.6, 9.0, 20), -1);
        LMK.put(stoneLM,       cyl(prowCx, prowCz,  0.41, 0.10, 8.3, 8.5, 20), -1);
        LMK.put(matLeafD,      cyl(prowCx + 1.8, prowCz, 0.51, 0.42, 4.6, 5.2, 16), -1);
        /* Bunga Soka/Ixora merah meriah di ujung lengkung haluan Tugu Harmoni */
        for (let ai = 0; ai < 7; ai++) {
          const ang = Math.PI * 0.65 + (ai / 6) * Math.PI * 0.70;
          const fx = prowCx + Math.cos(ang) * 5.6, fz = prowCz + Math.sin(ang) * 5.6;
          LMK.put(matLeafD, cyl(fx, fz, 0.48, 0.48, 0.95, 1.15, 8), -1);
          LMK.put(spbuRed,  cyl(fx, fz, 0.92, 0.24, 0.72, 0.92, 8), -1);
        }
        /* Balustrad beton kuning-emas khas Harmoni + coping krem & bukaan pil vertikal mengelilingi busur haluan barat */
        const prowN = 14;
        for (let k = 0; k < prowN; k++) {
          const a0 = Math.PI * 0.55 + (k / prowN) * Math.PI * 0.90;
          const a1 = Math.PI * 0.55 + ((k + 1) / prowN) * Math.PI * 0.90;
          const aM = (a0 + a1) * 0.5, rad = 8.15;
          const x0 = prowCx + Math.cos(a0) * rad, z0 = prowCz + Math.sin(a0) * rad;
          const x1 = prowCx + Math.cos(a1) * rad, z1 = prowCz + Math.sin(a1) * rad;
          const segL = Math.hypot(x1 - x0, z1 - z0);
          const fBal = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, Math.atan2(z1 - z0, x1 - x0));
          /* Curb dasar belang hitam-putih + plinth krem + tiang balustrad kuning-emas + topi coping krem */
          LMK.put(k % 2 === 0 ? matDarkMil : matWhiteClean, box(fBal, 0, -0.35, 0.18, segL + 0.08, 0.30, 0.24), -1);
          LMK.put(stoneLM,   box(fBal, 0, 0, 0.48, segL + 0.06, 0.22, 0.34), -1);
          LMK.put(matYelDKI, box(fBal, -segL * 0.26, 0, 0.70, segL * 0.34, 0.62, 0.24), -1);
          LMK.put(matYelDKI, box(fBal,  segL * 0.26, 0, 0.70, segL * 0.34, 0.62, 0.24), -1);
          LMK.put(stoneLM,   box(fBal, 0, 0, 1.32, segL + 0.08, 0.16, 0.38), -1);
        }
        /* 2 Pilar Oktagonal Heritage Kuning-Putih + Mahkota Sunburst Perunggu di pangkal utara & selatan haluan Tugu Harmoni (tampak jelas di Street View!) */
        for (const [px, pz] of [[-701.8, -1795.4], [-702.2, -1778.6]]) {
          LMK.put(stoneLM,       cyl(px, pz, -0.15, 0.85, 0.78, 0.92, 8), -1);
          LMK.put(matYelDKI,     cyl(px, pz,  0.70, 2.55, 0.50, 0.68, 8), -1);
          LMK.put(matWhiteClean, cyl(px, pz,  3.25, 0.36, 0.66, 0.56, 8), -1);
          LMK.put(matBrassPBR,   cyl(px, pz,  3.61, 0.82, 0.14, 0.42, 8), -1);
          LMK.put(matBrassPBR,   cyl(px, pz,  4.43, 0.34, 0.36, 0.12, 8), -1);
        }

        /* 2) BANTARAN UTARA & SELATAN KANAL CILIWUNG (tepat di tepi luar poligon air w28706633, x = -700..-560):
              Lereng semak hijau-merah menerus + curb beton gelap bertopi kuning tepi Jl. Ir. H. Juanda! */
        const southBankPts = [[-702, -1778.4], [-675, -1776.6], [-653, -1775.8], [-618, -1775.6], [-581, -1775.8], [-540, -1779.8]];
        const northBankPts = [[-698, -1796.8], [-675, -1795.4], [-648, -1793.5], [-615, -1791.4], [-580, -1794.0], [-540, -1797.8]];
        const emitBankStrip = (pts, roadDirZ, bankW) => {
          for (let i = 0; i < pts.length - 1; i++) {
            const a = pts[i], b = pts[i + 1];
            const aShr = [a[0], a[1] + roadDirZ * 0.45], bShr = [b[0], b[1] + roadDirZ * 0.45];
            const aCurb = [a[0], a[1] + roadDirZ * bankW], bCurb = [b[0], b[1] + roadDirZ * bankW];
            /* Bantaran semak tropis hijau & aksen merah-ungu menerus (slopedPrism -> NOL celah & NOL tangga zigzag!) */
            const gLeaf = slopedPrism(aShr, bShr, 0.24, 0.92, 0.24, 0.92, bankW * 0.95);
            const gTop  = slopedPrism(aShr, bShr, 0.92, 1.12, 0.92, 1.12, bankW * 0.72);
            if (gLeaf) LMK.put(matLeafD, gLeaf, -1);
            if (gTop)  LMK.put(i % 2 === 0 ? matLeafL : matMaroon, gTop, -1);
            /* Curb beton gelap bertopi kuning khas Jl. Ir. H. Juanda di tepi badan jalan */
            const gCurb = slopedPrism(aCurb, bCurb, 0.16, 0.62, 0.16, 0.62, 0.36);
            const gYel  = slopedPrism(aCurb, bCurb, 0.62, 0.74, 0.62, 0.74, 0.38);
            if (gCurb) LMK.put(matDarkMil, gCurb, -1);
            if (gYel)  LMK.put(matYelDKI,  gYel,  -1);
          }
        };
        emitBankStrip(southBankPts, +1, 2.35);
        emitBankStrip(northBankPts, -1, 1.35);

        /* 3) TAMAN PENGHIJAUAN BELAKANG POS POLISI HARMONI (z = -1816..-1837.5, rapat ke kepala gorong-gorong kanal -1838.0, 0% masuk air!) */
        const fMedN = frame(-749.8, -1827.2, -1.35);
        LMK.put(matAndesite, box(fMedN, 0, 0, -0.15, 21.2, 0.56, 13.6), -1);
        LMK.put(matLeafD,    box(fMedN, 0, 0,  0.41, 19.8, 0.16, 12.2), -1);
        LMK.put(matLeafL,    box(fMedN, 0, 0,  0.56, 17.6, 0.08, 10.0), -1);
        /* 2 Bak tanaman beton krem persegi + pagar semak hias membingkai pohon peneduh matang di belakang Pos Polisi Harmoni */
        for (const [px, pz] of [[-749.0, -1823.5], [-751.2, -1832.2]]) {
          LMK.put(stoneLM,       box(frame(px, pz, -0.22), 0, 0, 0.52, 3.6, 0.72, 3.6), -1);
          LMK.put(matWhiteClean, box(frame(px, pz, -0.22), 0, 0, 1.24, 3.8, 0.12, 3.8), -1);
          LMK.put(matLeafL,      box(frame(px, pz, -0.22), 0, 0, 1.12, 3.0, 0.24, 3.0), -1);
        }
        const harmShrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);
        for (const [sx, sz, fl] of [[-746.2, -1821.5, 1], [-752.4, -1826.0, 0], [-747.0, -1830.5, 1], [-753.2, -1834.8, 0], [-748.8, -1835.2, 1]]) {
          harmShrubs.push([sx, sz, 0.86, Math.abs(sx + sz) % 6.28, fl]);
        }

        /* 3B) MARKA KOTAK KUNING SIMPANG HARMONI (Yellow Box Junction besar & tepat di tengah aspal Simpang Harmoni, bebas tiang APILL!) */
        {
          /* Paint, not a slab: one flat sheet a hair above the carriageways, casting no shadow, its corners clear of the Tugu Harmoni garden */
          const C = [[-722.5, -1793], [-729.5, -1752.5], [-759, -1755], [-758, -1796]], Y = 0.606, pos = [];
          const quad = (a, b, c, d) => { for (const q of [a, c, b, a, d, c]) pos.push(q[0], Y, q[1]); };
          const mid = [0, 1].map(k => C.reduce((t, q) => t + q[k], 0) / 4), inset = C.map(q => { const l = Math.hypot(q[0] - mid[0], q[1] - mid[1]), k = 1 - 0.95 / l; return [mid[0] + (q[0] - mid[0]) * k, mid[1] + (q[1] - mid[1]) * k]; });
          const strip = (p, q, w) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l * w / 2, nz = (q[0] - p[0]) / l * w / 2; quad([p[0] - nx, p[1] - nz], [q[0] - nx, q[1] - nz], [q[0] + nx, q[1] + nz], [p[0] + nx, p[1] + nz]); };
          for (let i = 0; i < 4; i++) quad(C[i], C[(i + 1) % 4], inset[(i + 1) % 4], inset[i]);
          strip(inset[0], inset[2], 0.5); strip(inset[1], inset[3], 0.5);
          const g = new THREE.BufferGeometry(), n = pos.length / 3;
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0, 1, 0]).flat(), 3));
          g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0.62, 0.36, 0.02]).flat(), 3));
          const ybj = new THREE.Mesh(g, ctx.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8 }), 'roadSkirt'));
          ybj.castShadow = false; ybj.receiveShadow = true; ybj.matrixAutoUpdate = false; ctx.scene.add(ybj);
        }

        /* 4) GANTRY TRUSS BAJA GALVANIS RPPJ DI ATAS JL. HAYAM WURUK + SLIP LANE JUANDA (w1369734225 + w469980060; ortogonal ang=-0.213, W-leg di median Pos Polisi clr=+1.15 m, E-leg di trotoar selatan w497574305 road clr=+2.11 m & bldg clr=+2.81 m!) */
        {
          const fGanH = frame(-730.0, -1824.8, -0.213);
          const halfG = 8.40;
          for (const sd of [-1, 1]) {
            const [px, pz] = fGanH.P(sd * halfG, 0);
            LMK.put(matAndesite, box(fGanH, sd * halfG, 0, -0.15, 0.86, 0.96, 0.86), -1);
            LMK.put(matYelDKI,   box(fGanH, sd * halfG, 0,  0.14, 0.90, 0.42, 0.90), -1);
            LMK.put(stoneLM,     cyl(px, pz, 0.80, 6.25, 0.19, 0.22, 10), -1);
          }
          LMK.put(stoneLM, box(fGanH, 0, 0, 5.72, halfG * 2 + 0.4, 0.18, 0.26), -1);
          LMK.put(stoneLM, box(fGanH, 0, 0, 6.92, halfG * 2 + 0.4, 0.18, 0.26), -1);
          for (let u = -halfG + 1.25; u <= halfG - 1.25; u += 1.95) {
            LMK.put(stoneLM, box(fGanH, u, 0, 5.90, 0.10, 1.02, 0.20), -1);
          }
          /* Rumah panel baja galvanis solid di tengah bentang (mencegah teks tembus bolak-balik di antara rangka truss!) */
          LMK.put(matDarkMil, box(fGanH, -2.75, 0, 5.38, 4.95, 2.08, 0.28), -1);
          LMK.put(matDarkMil, box(fGanH,  2.75, 0, 5.38, 4.95, 2.08, 0.28), -1);
          LMK.put(lbGlow,     box(fGanH,  0.0, -0.34, 7.56, 10.2, 0.08, 0.14), -1);
          LMK.put(lbGlow,     box(fGanH,  0.0,  0.34, 7.56, 10.2, 0.08, 0.14), -1);
          /* Sisi UTARA (-v, menghadap kendaraan dari Jl. Hayam Wuruk menuju Simpang Harmoni):
             Kiri pengemudi (+u = Timur) belok kiri ke Jl. Ir. H. Juanda / U-Turn Kota; Kanan/Lurus (-u = Barat) lurus ke Jl. Majapahit / Bundaran HI! */
          const matGanGrn = mkArchSign(512, 256, 'harmoniGanGrn', (c, w, h) => {
            c.fillStyle = '#0f6a3e'; c.fillRect(0, 0, w, h);
            c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.strokeRect(8, 8, w - 16, h - 16);
            c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.font = '900 30px "Helvetica Neue", Arial, sans-serif'; c.fillText('JL. IR. H. JUANDA', w * 0.5, h * 0.22);
            c.font = '800 32px "Helvetica Neue", Arial, sans-serif'; c.fillText('Arah Kota · Pasar Baru', w * 0.5, h * 0.47);
            c.font = '700 24px "Helvetica Neue", Arial, sans-serif'; c.fillStyle = '#e8f5ee'; c.fillText('Putar Balik Di U-Turn Juanda', w * 0.5, h * 0.68);
            c.fillStyle = '#ffffff'; c.font = '900 40px "Helvetica Neue", Arial, sans-serif'; c.fillText('←', w * 0.5, h * 0.87);
          }, 'vec3(0.94, 1.0, 0.96)', 1.10);
          const matGanBlu = mkArchSign(512, 256, 'harmoniGanBlu', (c, w, h) => {
            c.fillStyle = '#1246a6'; c.fillRect(0, 0, w, h);
            c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.strokeRect(8, 8, w - 16, h - 16);
            c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.font = '900 30px "Helvetica Neue", Arial, sans-serif'; c.fillText('JL. MAJAPAHIT', w * 0.5, h * 0.22);
            c.font = '800 38px "Helvetica Neue", Arial, sans-serif'; c.fillText('Bundaran HI', w * 0.5, h * 0.49);
            c.font = '700 30px "Helvetica Neue", Arial, sans-serif'; c.fillStyle = '#e6f0ff'; c.fillText('Monas · Semanggi', w * 0.5, h * 0.70);
            c.fillStyle = '#ffffff'; c.font = '900 40px "Helvetica Neue", Arial, sans-serif'; c.fillText('↓', w * 0.5, h * 0.88);
          }, 'vec3(0.92, 0.96, 1.0)', 1.15);
          /* Sisi SELATAN (+v, terbaca bersih dari arah Simpang Harmoni): Identitas Koridor Jl. Hayam Wuruk & arah simpang nyata! */
          const matGanSouthL = mkArchSign(512, 256, 'harmoniGanSouthL', (c, w, h) => {
            c.fillStyle = '#0f6a3e'; c.fillRect(0, 0, w, h);
            c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.strokeRect(8, 8, w - 16, h - 16);
            c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.font = '900 30px "Helvetica Neue", Arial, sans-serif'; c.fillText('JL. HAYAM WURUK', w * 0.5, h * 0.24);
            c.font = '800 32px "Helvetica Neue", Arial, sans-serif'; c.fillText('← Jl. Gajah Mada', w * 0.5, h * 0.54);
            c.font = '700 26px "Helvetica Neue", Arial, sans-serif'; c.fillStyle = '#e8f5ee'; c.fillText('Kota · Glodok ↑', w * 0.5, h * 0.80);
          }, 'vec3(0.94, 1.0, 0.96)', 1.10);
          const matGanSouthR = mkArchSign(512, 256, 'harmoniGanSouthR', (c, w, h) => {
            c.fillStyle = '#1246a6'; c.fillRect(0, 0, w, h);
            c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.strokeRect(8, 8, w - 16, h - 16);
            c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.font = '900 30px "Helvetica Neue", Arial, sans-serif'; c.fillText('SIMPANG HARMONI', w * 0.5, h * 0.24);
            c.font = '800 32px "Helvetica Neue", Arial, sans-serif'; c.fillText('Jl. Ir. H. Juanda →', w * 0.5, h * 0.54);
            c.font = '700 26px "Helvetica Neue", Arial, sans-serif'; c.fillStyle = '#e6f0ff'; c.fillText('Pasar Baru · Lap. Banteng', w * 0.5, h * 0.80);
          }, 'vec3(0.92, 0.96, 1.0)', 1.15);
          putArchSign(matGanGrn,    4.78, 1.96, fGanH,  2.75, -0.19, 6.42, Math.PI);
          putArchSign(matGanBlu,    4.78, 1.96, fGanH, -2.75, -0.19, 6.42, Math.PI);
          putArchSign(matGanSouthL, 4.78, 1.96, fGanH, -2.75,  0.19, 6.42, 0);
          putArchSign(matGanSouthR, 4.78, 1.96, fGanH,  2.75,  0.19, 6.42, 0);
        }

        /* 5) PEMBATAS JERSEY CHEVRON KUNING-HITAM JL. CONTRA FLOW & SUDUT SW (persis kiri bawah Street View Apr 2025!) */
        for (const [ax, az, bx, bz] of [
          [-739.5, -1810.0, -745.5, -1842.0],
          [-752.5, -1733.5, -764.5, -1724.5],
        ]) {
          const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), nB = Math.max(2, Math.floor(L / 1.8));
          const ang = Math.atan2(dz, dx);
          for (let i = 0; i < nB; i++) {
            const t = (i + 0.5) / nB, px = ax + dx * t, pz = az + dz * t;
            if (hitDriveHarm(px, pz, 0.25)) continue;
            const fJ = frame(px, pz, ang);
            LMK.put(i % 2 === 0 ? matYelDKI : matDarkMil, box(fJ, 0, 0, 0.20, 1.65, 0.78, 0.44), -1);
          }
        }

        /* 6) PULAU TEARDROP SUDUT NW HARMONI PLAZA (-774, -1772): trotoar paving rapi + bollard silinder strip merah-hitam + semak! */
        {
          const fTd = frame(-774.0, -1771.5, 0.35);
          LMK.put(matAndesite, box(fTd, 0, 0, -0.15, 7.2, 0.46, 5.6), -1);
          LMK.put(stoneLM,     box(fTd, 0, 0,  0.31, 6.8, 0.08, 5.2), -1);
          LMK.put(matLeafD,    box(fTd, -0.4, 0, 0.38, 3.8, 0.56, 2.8), -1);
          LMK.put(matLeafL,    box(fTd, -0.4, 0, 0.94, 3.4, 0.18, 2.4), -1);
          /* Bollard silinder abu-perak berstrip merah-hitam reflektif melingkari tepi pulau sudut NW */
          for (let bi = 0; bi < 8; bi++) {
            const ang = (bi / 8) * Math.PI * 2;
            const [bx, bz] = fTd.P(Math.cos(ang) * 3.1, Math.sin(ang) * 2.35);
            LMK.put(matDarkMil, cyl(bx, bz, 0.35, 0.78, 0.09, 0.09, 8), -1);
            LMK.put(spbuRed,    cyl(bx, bz, 0.88, 0.14, 0.096, 0.096, 8), -1);
          }
        }

        /* 7) SUDUT SE SOCIETEIT DE HARMONIE / SETNEG (-688..-650, -1754..-1716):
              Trotoar lengkung terakota + Pos Jaga belang biru-putih berkanopi biru + pagar pilar putih monumental & jeruji hitam berujung emas! */
        {
          const fSe = frame(-685.5, -1747.5, -0.58);
          /* Apron trotoar sudut beraksen terakota */
          LMK.put(matTerra, box(fSe, 0, 0, -0.15, 11.5, 0.44, 6.5), -1);
          /* Pos jaga sudut belang biru-putih + kanopi biru royal + water barrier oranye */
          LMK.put(matWhiteClean, box(fSe, -1.2, 0.4, 0.29, 3.2, 2.65, 2.6), -1);
          LMK.put(matPoliceBlu,  box(fSe, -1.2, 0.4, 0.29, 3.28, 0.95, 2.68), -1);
          LMK.put(w1SkyGlass,    box(fSe, -1.2, -0.92, 1.38, 2.2, 1.05, 0.12), -1);
          LMK.put(matPoliceBlu,  box(fSe, -1.2, 0.4, 2.94, 4.0, 0.36, 3.4), -1);
          for (const ub of [-4.2, -2.5, 1.8]) LMK.put(matOrangeBar, box(fSe, ub, -2.4, 0.24, 1.35, 0.76, 0.44), -1);
          /* Pagar monumental pilar putih beralur + jeruji besi hitam vertikal berujung emas di sepanjang sisi SE */
          const seFence = [[-690, -1742], [-683, -1748], [-674, -1751], [-662, -1752], [-648, -1752]];
          for (let i = 0; i < seFence.length - 1; i++) {
            const a = seFence[i], b = seFence[i + 1], segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
            const fF = frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.atan2(b[1] - a[1], b[0] - a[0]));
            LMK.put(matWhiteClean, box(fF, 0, 0, -0.15, segL, 0.85, 0.42), -1);
            LMK.put(matDarkMil,    box(fF, 0, 0,  0.70, segL - 0.6, 1.75, 0.10), -1);
            LMK.put(matBrassPBR,   box(fF, 0, 0,  2.42, segL - 0.6, 0.12, 0.14), -1);
            LMK.put(matWhiteClean, box(frame(a[0], a[1], 0), 0, 0, -0.15, 0.68, 2.85, 0.68), -1);
            LMK.put(stoneLM,       box(frame(a[0], a[1], 0), 0, 0,  2.70, 0.86, 0.22, 0.86), -1);
          }
        }
      }
      /* Klinik Indrayana (Petojo Selatan) & Badan Penghubung Sulawesi Tengah (Cideng) */
      for (const cid of ['w497064887', 'w493561770']) addDet(cid, ({ r, fid, ring, scaleR }) => {
        const H = r.h;
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.012)], 3.4, H - 0.8), fid);
        for (let y = 3.5; y < H; y += 3.6) LMK.put(matWhiteClean, ext([scaleR(ring, 1.028)], y, y + 0.65), fid);
        LMK.put(matWhiteClean, ext([scaleR(ring, 1.035)], H - 0.5, H + 0.6), fid);
      });

      /* 6) EKSPANSI BARAT (BESPOKE 2026 ARCHITECTURAL REDESIGN): RSUD TARAKAN SKY HOSPITAL + GEDUNG B + SKYBRIDGE + HELIPAD!
            Sesuai foto nyata RSUD Tarakan Jakarta Pusat (Jl. Kyai Caringin No. 7, Cideng):
            - Podium depan 3-4 lantai kaca curtain-wall biru-langit + mahkota ACP hijau mint-sage + drum kaca lengkung sudut barat
            - Papan nama resmi DKI "Rumah Sehat untuk Jakarta | + | RSUD Tarakan" terkupling malam di atas podium depan menghadap Jl. Kyai Caringin
            - Menara Sky Hospital 18 lantai (72 m): 2 pier batu/keramik putih-abu di kedua ujung + bidang tengah spandrel hijau mint-sage & kaca biru
            - Helipad medis di atap (74.2 m) lengkap huruf H, lingkaran kuning, & 4 suar merah + core lift berportal terbuka
            - Sayap IGD merah-putih + kanopi "IGD 24 JAM" + 3 ambulans RSUD Tarakan + Skybridge tertutup melintasi Jl. Siantar ke Gedung B! */
      addDet('w492535915', ({ r, fid, baseRing }) => {
        const H = r.h; // 72 m
        const angT = -0.1406; // sejajar Jl. Kyai Caringin: +u = Barat->Timur, +v = Utara->Selatan, -v = menghadap lurus ke Jl. Kyai Caringin!
        const fRS = frame(-1903.0, -1327.0, angT);
        const matSage = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x76a89c, roughness: 0.48, metalness: 0.14 }), 'rsudSage', { scale: 0.36, wetK: 0.18 });
        const matRsGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2f638a, roughness: 0.08, metalness: 0.12 }), 'rsudGlass', { floorH: 3.6, bayW: 2.2, envBoost: 1.55, nightLit: 0.96 });
        const matRsCrimson = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa21e26, roughness: 0.42, metalness: 0.10 }), 'rsudCrim', { scale: 0.42, wetK: 0.18 });
        const matRsTile = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6e7e2, roughness: 0.56, metalness: 0.04 }), 'rsudTile', { scale: 0.34, wetK: 0.22 });

        /* 1) Podium Utama & Fasad Depan Menghadap Jl. Kyai Caringin (0..18.2m, persis foto Republika 2022-2026!) */
        LMK.put(matRsTile, ext([baseRing], 0, 15.2), fid);
        /* Blok kaca curtain-wall biru depan 3 lantai (sisi barat-tengah, u: -36..+10, menghadap Utara -v) */
        LMK.put(matRsGlass, box(fRS, -13.0, -16.5, 0.4, 44.0, 14.6, 13.5), fid);
        for (let u = -34; u <= 8; u += 3.5) LMK.put(matWhiteClean, box(fRS, u, -23.35, 0.4, 0.34, 14.8, 0.36), fid);
        for (let y = 4.2; y <= 12.6; y += 4.2) LMK.put(matWhiteClean, box(fRS, -13.0, -23.35, y, 44.4, 0.36, 0.38), fid);
        /* Mahkota fascia ACP hijau mint-sage tebal di atas blok kaca depan (y = 14.8..18.2m) */
        LMK.put(matSage, box(fRS, -13.0, -16.5, 14.8, 45.2, 3.4, 14.4), fid);
        LMK.put(matWhiteClean, box(fRS, -13.0, -16.5, 18.2, 45.6, 0.45, 14.8), fid);
        /* Drum sudut kaca lengkung kanan/barat (persis pojok kanan foto RSUD Tarakan!) */
        const [txD, tzD] = fRS.P(-33.5, -18.5);
        LMK.put(matRsGlass, cyl(txD, tzD, 14.8, 8.6, 5.2, 5.2, 18), fid);
        LMK.put(matSage,    cyl(txD, tzD, 21.8, 2.0, 5.45, 5.45, 18), fid);
        LMK.put(matWhiteClean, box(fRS, -32.0, -15.0, 23.8, 9.5, 4.6, 8.5), fid);
        /* Sayap Timur / IGD bertingkat (u: +11..+41) dengan garis putih-mint & pita aksen merah marun darurat (persis kiri foto!) */
        LMK.put(matRsTile,    box(fRS, 25.5, -5.5, 0.2, 30.0, 22.0, 32.0), fid);
        LMK.put(matRsGlass,   box(fRS, 25.5, -21.6, 7.6, 26.5, 12.5, 0.32), fid);
        LMK.put(matRsCrimson, box(fRS, 25.5, -21.7, 0.4, 29.8, 6.8, 0.55), fid);
        for (let y = 9.0; y <= 19.5; y += 3.5) LMK.put(matSage, box(fRS, 25.5, -21.75, y, 30.2, 1.35, 0.48), fid);
        LMK.put(matWhiteClean, box(fRS, 25.5, -5.5, 22.0, 30.6, 0.9, 32.6), fid);

        /* Papan Nama Resmi DKI "Rumah Sehat untuk Jakarta | + | RSUD Tarakan" tepat di atas podium depan (persis foto!) */
        const matRsMainSign = mkArchSign(1024, 224, 'rsudMainSign', (c, w, h) => {
          c.fillStyle = '#eceef0'; c.fillRect(0, 0, w, h);
          /* Panel atas logo salib + DKI (biru tua + hijau teal di lengan bawah!) */
          c.strokeStyle = '#1b3d78'; c.lineWidth = 10; c.lineJoin = 'round';
          const cx0 = w * 0.44, cy0 = h * 0.44, r1 = 44, r2 = 16;
          c.beginPath();
          c.moveTo(cx0 - r2, cy0 - r1); c.lineTo(cx0 + r2, cy0 - r1); c.lineTo(cx0 + r2, cy0 - r2);
          c.lineTo(cx0 + r1, cy0 - r2); c.lineTo(cx0 + r1, cy0 + r2); c.lineTo(cx0 + r2, cy0 + r2);
          c.moveTo(cx0 - r2, cy0 + r2); c.lineTo(cx0 - r1, cy0 + r2); c.lineTo(cx0 - r1, cy0 - r2);
          c.lineTo(cx0 - r2, cy0 - r2); c.closePath(); c.stroke();
          c.strokeStyle = '#16a38a'; c.beginPath();
          c.moveTo(cx0 + r2, cy0 + r2); c.lineTo(cx0 + r2, cy0 + r1); c.lineTo(cx0 - r2, cy0 + r1); c.lineTo(cx0 - r2, cy0 + r2); c.stroke();
          /* Garis pemisah vertikal biru */
          c.fillStyle = '#1b3d78'; c.fillRect(w * 0.515, h * 0.14, 6, h * 0.72);
          /* Teks kiri "Rumah Sehat untuk Jakarta" */
          c.textAlign = 'right'; c.textBaseline = 'middle';
          c.font = '700 44px sans-serif'; c.fillText('Rumah Sehat', w * 0.37, h * 0.38);
          c.font = '700 42px sans-serif'; c.fillText('untuk Jakarta', w * 0.37, h * 0.68);
          /* Teks kanan bold "RSUD Tarakan" */
          c.textAlign = 'left'; c.font = '800 68px sans-serif';
          c.fillText('RSUD Tarakan', w * 0.54, h * 0.54);
        });
        LMK.put(matWhiteClean, box(fRS, -11.0, -23.1, 18.4, 28.6, 5.4, 0.75), fid);
        putArchSign(matRsMainSign, 28.0, 5.2, fRS, -11.0, -23.55, 21.1, Math.PI);

        /* 2) MENARA SKY HOSPITAL 18 LANTAI (y = 18..72m): 2 Pier Sudut Keramik Putih-Abu + Bidang Tengah Curtain Wall Biru & Spandrel Sage-Mint! */
        const twW = 54.0, twD = 26.0, twU = -6.0, twV = 6.0;
        LMK.put(matRsTile, box(fRS, twU, twV, 18.0, twW, H - 18.0, twD), fid);
        /* Bidang tengah kaca biru & pita horizontal sage-mint (sisi Utara & Selatan, diapit 2 pier solid 7.5m kiri-kanan!) */
        for (const sv of [-1, 1]) {
          LMK.put(matRsGlass, box(fRS, twU, twV + sv * (twD * 0.5 + 0.14), 19.2, twW - 15.0, H - 20.8, 0.24), fid);
          for (let y = 19.6; y < H - 1.5; y += 3.6) {
            LMK.put(matSage, box(fRS, twU, twV + sv * (twD * 0.5 + 0.28), y, twW - 14.6, 1.55, 0.36), fid);
          }
          for (let u = twU - 18.0; u <= twU + 18.0; u += 4.0) {
            LMK.put(matWhiteClean, box(fRS, u, twV + sv * (twD * 0.5 + 0.34), 19.0, 0.36, H - 20.0, 0.38), fid);
          }
        }
        /* Sisi Timur & Barat menara: pita jendela kaca & spandrel mint-putih */
        for (const su of [-1, 1]) {
          LMK.put(matRsGlass, box(fRS, twU + su * (twW * 0.5 + 0.14), twV, 20.0, 0.24, H - 22.0, twD - 6.0), fid);
          for (let y = 20.0; y < H - 1.5; y += 3.6) LMK.put(matSage, box(fRS, twU + su * (twW * 0.5 + 0.28), twV, y, 0.36, 1.55, twD - 5.6), fid);
        }
        /* Mahkota parapet atas + Core Lift Portal Terbuka + HELIPAD MEDIS DI ATAP (y = 74.2m)! */
        LMK.put(matWhiteClean, box(fRS, twU, twV, H, twW + 1.0, 2.2, twD + 1.0), fid);
        LMK.put(matWhiteClean, box(fRS, twU - 16.0, twV, H + 2.0, 13.5, 11.5, 11.5), fid);
        LMK.put(matRsGlass,    box(fRS, twU - 16.0, twV, H + 5.8, 13.9, 5.2, 6.2), fid);
        /* Helipad Evakuasi Medis RSUD Tarakan (kanan-tengah atap, u = +8, y = 74.2m) */
        const [hxP, hzP] = fRS.P(twU + 11.0, twV);
        LMK.put(matAndesite, cyl(hxP, hzP, H + 2.1, 2.0, 9.6, 9.2, 24), fid);
        const matHeliPad = mkArchSign(512, 512, 'rsudHeliH', (c, w, h) => {
          c.fillStyle = '#383e46'; c.fillRect(0, 0, w, h);
          c.strokeStyle = '#f5c524'; c.lineWidth = 22;
          c.beginPath(); c.arc(w * 0.5, h * 0.5, w * 0.42, 0, Math.PI * 2); c.stroke();
          c.fillStyle = '#ffffff'; c.font = '900 240px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('H', w * 0.5, h * 0.53);
        }, 'vec3(1.0, 0.96, 0.80)', 0.55);
        const gHeliDisc = new THREE.CircleGeometry(9.0, 24).rotateX(-Math.PI * 0.5).translate(hxP, H + 4.18, hzP);
        const mHeliDisc = new THREE.Mesh(gHeliDisc, matHeliPad); mHeliDisc.receiveShadow = true; scene.add(mHeliDisc);
        for (let k = 0; k < 4; k++) {
          const a = k * Math.PI * 0.5 + 0.4;
          LMK.put(spbuRed, cyl(hxP + Math.cos(a) * 9.3, hzP + Math.sin(a) * 9.3, H + 4.1, 0.7, 0.24, 0.24, 8), fid);
        }

        /* 3) Kanopi Main Lobby + Kanopi IGD 24 JAM + 3 Ambulans RSUD Tarakan (di pelataran depan, AMAN dari Jl. Kyai Caringin!) */
        /* Kanopi Main Lobby depan podium kaca */
        LMK.put(matWhiteClean, box(fRS, -10.0, -25.8, 5.2, 16.0, 0.65, 5.2), fid);
        LMK.put(matRsGlass,    box(fRS, -10.0, -25.8, 5.85, 14.5, 0.16, 4.4), fid);
        for (const du of [-16.5, -3.5]) LMK.put(matAndesite, cyl(...fRS.P(du, -27.8), 0.1, 5.2, 0.28, 0.30, 8), fid);
        /* Kanopi IGD 24 JAM merah-putih di sisi Timur depan */
        LMK.put(matWhiteClean, box(fRS, 21.0, -24.5, 5.0, 14.5, 0.72, 5.6), fid);
        LMK.put(matRsCrimson,  box(fRS, 21.0, -27.35, 5.0, 14.6, 0.88, 0.32), fid);
        const matIgdSign = mkArchSign(512, 96, 'rsudIgdSign', (c, w, h) => {
          c.fillStyle = '#a21e26'; c.fillRect(0, 0, w, h);
          c.fillStyle = '#ffffff'; c.font = '800 56px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('+  IGD  24  JAM', w * 0.5, h * 0.54);
        }, 'vec3(1.0, 0.82, 0.82)', 1.85);
        putArchSign(matIgdSign, 11.5, 1.4, fRS, 21.0, -27.58, 5.5, Math.PI);
        /* 3 Ambulans Putih-Merah-Biru RSUD Tarakan terparkir rapi di jalur IGD (dv = -29.5, dalam halaman RS, aman dari jalan!) */
        for (let aI = 0; aI < 3; aI++) {
          const au = 15.5 + aI * 4.8;
          parkVehicle(ctx, ...fRS.P(au, -29.5), fRS.ry + Math.PI / 2, 0.38, 'ambulance');
        }
        /* Pos Satpam & Pylon Totem RSUD Tarakan di pinggir gerbang masuk */
        LMK.put(matWhiteClean, box(fRS, -27.5, -27.5, 0.1, 3.6, 3.2, 2.8), fid);
        LMK.put(matSage,       box(fRS, -27.5, -27.5, 3.3, 4.2, 0.45, 3.4), fid);
        LMK.put(spbuBlu,       box(fRS, 4.0, -32.2, 0.1, 1.6, 5.2, 0.45), fid);
        LMK.put(matWhiteClean, box(fRS, 4.0, -32.48, 3.6, 1.1, 0.28, 0.10), fid);
        LMK.put(matWhiteClean, box(fRS, 4.0, -32.48, 3.2, 0.28, 1.1, 0.10), fid);
        /* 4) Rambu biru tanda RS (+) di sudut Jembatan Kali Cideng × Jl. Kyai Caringin */
        const fSgn1 = frame(-1847, -1377, 0.14), fSgn2 = frame(-1814, -1380, 0.14);
        for (const fS of [fSgn1, fSgn2]) {
          LMK.put(matAndesite, box(fS, 0, 0, 0, 0.14, 4.2, 0.14), -1);
          LMK.put(spbuBlu, box(fS, 0, 0.12, 3.4, 0.95, 1.15, 0.10), -1);
          LMK.put(spbuRed, box(fS, 0, 0.18, 3.65, 0.65, 0.20, 0.06), -1);
          LMK.put(spbuRed, box(fS, 0, 0.18, 3.45, 0.20, 0.65, 0.06), -1);
        }

        /* 5) SKYBRIDGE TERTUTUP MELINTASI JL. SIANTAR (persis foto Kompas!) -> menghubungkan Sky Hospital ke Gedung B (w492507079)! */
        const fSkyB = frame(-1886.0, -1286.0, -0.1406);
        LMK.put(matWhiteClean, box(fSkyB, 0, 0, 7.6, 6.4, 4.6, 44.0), fid);
        LMK.put(matRsGlass,    box(fSkyB, 0, 0, 8.8, 6.65, 2.35, 42.0), fid);
        LMK.put(matSage,       box(fSkyB, 0, 0, 11.4, 6.75, 0.85, 44.4), fid);
        LMK.put(matAndesite,   box(fSkyB, 0, 0, 7.1, 6.2, 0.55, 44.0), fid);
      });
      /* RSUD Tarakan Gedung B (w492507079, Rawat Jalan & Parkir Bertingkat, bespoke 20m terhubung Skybridge!) */
      addDet('w492507079', ({ r, fid, baseRing, scaleR }) => {
        const H = r.h; // 20 m
        LMK.put(matWhiteClean, ext([baseRing], 0, H), fid);
        LMK.put(w1SkyGlass,    ext([scaleR(baseRing, 1.008)], 1.2, H - 1.2), fid);
        for (let y = 3.2; y < H - 1.0; y += 3.2) {
          const bm = Math.round(y / 3.2) % 2 === 0 ? matMint : matWhiteClean;
          LMK.put(bm, ext([scaleR(baseRing, 1.028)], y, y + 1.45), fid);
        }
        LMK.put(matWhiteClean, ext([scaleR(baseRing, 1.036)], H - 0.6, H + 1.2), fid);
        LMK.put(matAndesite,   ext([scaleR(baseRing, 0.42)], H + 1.2, H + 4.4), fid);
      });
      /* COMPLEMENTARY ELEMENTS BANTARAN KALI CIDENG (depan RSUD Tarakan, Wisma Abadi, Cideng Timur & Barat):
         Pagar besi pengaman tepi kali + jalur hijau semak/pot tanaman hias di sepanjang bantaran kanal (otomatis stop di jembatan & pertigaan air!) */
      { const CIDENG_WIDS = new Set(['w497048633', 'w1486180134', 'w1486180133', 'w492269170', 'w497608690']);
        const hitRoadSimple = (x, z) => {
          const cell = _ROAD_GRID.get(Math.floor(x / _ROAD_CS) + ',' + Math.floor(z / _ROAD_CS));
          if (!cell) return false;
          for (let i = 0; i < cell.length; i++) {
            const s = cell[i], lim = s[5] + 2.8;
            const u = Math.max(0, Math.min(1, ((x - s[0]) * s[2] + (z - s[1]) * s[3]) / s[4]));
            const ex = s[0] + s[2] * u - x, ez = s[1] + s[3] * u - z;
            if (ex * ex + ez * ez < lim * lim) return true;
          }
          return false;
        };
        const cWaters = REC.w.filter(w => CIDENG_WIDS.has(w.id)).map(w => ({ id: w.id, w: w.w, p: pts2(w.p) }));
        const hitOtherCideng = (x, z, sid) => {
          for (const cw of cWaters) {
            if (cw.id === sid) continue;
            const p = cw.p, lim = (cw.w || 7.5) * 0.5 + 2.2, lim2 = lim * lim;
            for (let i = 0; i < p.length - 1; i++) {
              const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], l2 = dx * dx + dz * dz || 1;
              const u = Math.max(0, Math.min(1, ((x - p[i][0]) * dx + (z - p[i][1]) * dz) / l2));
              const ex = p[i][0] + dx * u - x, ez = p[i][1] + dz * u - z;
              if (ex * ex + ez * ez < lim2) return true;
            }
          }
          return false;
        };
        for (const cw of cWaters) {
          const pl = new PL(cw.p), hw = (cw.w || 7.5) * 0.5 + 0.45;
          for (const sd of [-1, 1]) {
            for (let s = 4; s < pl.L - 4; s += 5.0) {
              const [x, z, tx, tz] = pl.at(s);
              const rx = x + tz * sd * hw, rz = z - tx * sd * hw;
              if (hitRoadSimple(rx, rz) || hitOtherCideng(rx, rz, cw.id)) continue;
              const fR = frame(rx, rz, Math.atan2(tz, tx));
              /* Pagar pipa pengaman tepi kali + semak hijau bantaran + pot tanaman */
              LMK.put(matDarkMil, box(fR, 0, 0, 1.18, 4.8, 0.08, 0.08), -1);
              LMK.put(matDarkMil, box(fR, 0, 0, 0.86, 4.8, 0.06, 0.06), -1);
              LMK.put(matAndesite, box(fR, -2.35, 0, 0.55, 0.16, 0.72, 0.16), -1);
              const hx = x + tz * sd * (hw + 0.72), hz = z - tx * sd * (hw + 0.72);
              if (!hitRoadSimple(hx, hz) && !hitOtherCideng(hx, hz, cw.id)) {
                const fH = frame(hx, hz, Math.atan2(tz, tx));
                LMK.put(w1Green, box(fH, 0, 0, 0.22, 4.1, 0.65, 0.85), -1);
              }
            }
          }
        }
      }
      /* Wisma Abadi (w493578079, seberang Kali Cideng & RSUD Tarakan, sesuai foto Street View Alex!):
         4 lantai fasad pita horizontal putih terang super rapi + jendela kaca pita gelap menerus + kanopi masuk + aksen signage biru di atap */
      addDet('w493578079', ({ r, fid, ring, scaleR }) => {
        const H = r.h;
        LMK.put(matAndesite, ext([scaleR(ring, 1.018)], 0, 1.1), fid);
        LMK.put(w1SkyGlass, ext([scaleR(ring, 1.012)], 1.1, H - 0.6), fid);
        for (let y = 3.6; y < H; y += 3.4) LMK.put(matWhiteClean, ext([scaleR(ring, 1.032)], y, y + 1.45), fid);
        for (const e of edges(ring, 6)) {
          const nM = Math.max(4, Math.floor(e.l / 3.2));
          for (let k = 0; k <= nM; k++) LMK.put(matWhiteClean, box(e.fr, (k / nM) * e.l, -0.30, 1.1, 0.24, H - 1.1, 0.30), fid);
        }
        const rP = scaleR(ring, 1.038);
        LMK.put(matWhiteClean, ext([rP], H - 0.5, H + 1.2), fid);
        const es = edges(ring, 8).sort((a, b) => b.l - a.l), esP = edges(rP, 8).sort((a, b) => b.l - a.l);
        if (es[0]) {
          LMK.put(matWhiteClean, box(es[0].fr, es[0].l * 0.5, -2.2, 3.8, Math.min(es[0].l * 0.48, 16), 0.45, 4.2), fid);
        }
        if (esP[0]) {
          LMK.put(spbuBlu, box(esP[0].fr, esP[0].l * 0.28, -0.18, H + 0.15, Math.min(esP[0].l * 0.38, 14), 0.72, 0.28), fid);
        }
      });

      _ROAD_GRID.clear();
  /* Suryopranoto busway fences ride this task so the west Harmoni/Petojo region streams them. */
  initSuryopranotoCorridor(ctx);
  initHarmoniBlock(ctx);
}
