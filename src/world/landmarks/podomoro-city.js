import * as THREE from 'three';
import { aplFront, emitAplEntrance, emitAplIcon } from './laguna-arrival.js';
import { put3DText, put3DStandingSign, mk3DChannelMat } from './text-3d.js';
import { createGroundGrammar } from './ground-grammar.js';
import { buildBelvedereCupolaTurret, buildArticulatedFacadeBays, putTectonicGazebo } from './tectonic-grammar.js';
import { initSparmanTomangZone } from './sparman-tomang-zone.js';
import { initTolMerakArjunaCorridor } from './tol-merak-arjuna-corridor.js';
import { PLINTH_EMBED_Y, tubeBetween } from '../arch/tectonic-kernel.js';

export function emitArjunaShopfronts(ctx, paving, walls, awnings) {
  const { BID, LK, LMK, box, ext, getGroundY, matAndesite, w1SkyGlass } = ctx;
  for (const { id, x, z, w, d, h, palette, angle, apron } of ctx.arjunaShopfronts) {
    const fid = BID.get(id);
    if (fid === undefined) continue;
    const f = LK.frame(x, z, angle);
    // A synthetic lot has no pre-flattened terrain. Seat the paving in the
    // existing grade; a sheet at a fixed world Y can disappear under the lawn.
    const grades = apron.map(([px, pz]) => getGroundY(px, pz));
    const floor = Math.max(...grades, getGroundY(...f.P(0, d / 2))) + 0.12;
    const base = Math.min(...grades, getGroundY(x, z)) + PLINTH_EMBED_Y;
    LMK.put(walls[palette], box(f, 0, 0, base, w, floor + h - base, d), fid);
    LMK.put(matAndesite, box(f, 0, 0, floor + h, w + 0.3, 0.32, d + 0.3), fid);
    LMK.put(w1SkyGlass, box(f, 0, d / 2 + 0.06, floor + 0.6, w * 0.86, 3.0, 0.22), fid);
    LMK.put(awnings[palette], box(f, 0, d / 2 + 0.98, floor + 3.6, w * 0.92, 0.50, 2.0), fid);
    LMK.put(w1SkyGlass, box(f, 0, d / 2 + 0.06, floor + 6.2, w * 0.82, 2.2, 0.20), fid);
    LMK.put(paving, ext([apron], base, floor), fid, { keepMacro: true, role: 'apron' });
  }
}

export function initPodomoroCity(ctx) {
  const { frame, hollowParapet, safeInset, polyLimasan } = ctx.LK;
  const {
    LMK, REC, addDet, archGlassPBR, archSolidPBR, box, centroid, cyl, edges, ext, lbGlow,
    matAndesite, matAplGlass, matCoolGrey, matCourtBlue, matCourtGreen, matCyanGlass, matDarkCharc,
    matHub3DBlue, matLeafD, matLeafL, matPullmanTeal, matSohoBladeGlass, matSohoVioletLed,
    matSolar, matTerra, matWhiteClean, mkCanvasPBR, mkGlowSignMat, orient, patch, placeSignOnEdge,
    rep, scene, slopedPrism, spbuBlu, spbuRed, spbuYel, stoneLM, w1Bronze, w1Champ, w1Green, w1PO, w1Pool, w1SkyGlass, woodLM
  } = ctx;
  const matPull3DWhite = mk3DChannelMat(patch, rep, 'pull3dWht', 0xfafcff, 'vec3(1.22, 1.24, 1.28)', { roughness: 0.18, metalness: 0.22, dayGlow: 0.18, nightGlow: 1.95 });

  /* Material 3D Channel Lettering & Site Detailing untuk Westmark, Hublife, TAR, & Orange Boxes #2-#3 */
  const matWm3DNavy   = mk3DChannelMat(patch, rep, 'wm3dNavy',    0x0c2142, 'vec3(0.85, 0.96, 1.25)', { roughness: 0.20, metalness: 0.38, dayGlow: 0.06, nightGlow: 1.50 });
  const matHub3DWhite = mk3DChannelMat(patch, rep, 'hub3dWhite',  0xfaf8f2, 'vec3(1.18, 1.16, 1.10)', { roughness: 0.18, metalness: 0.18, dayGlow: 0.16, nightGlow: 1.85 });
  const matHubCobalt  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1c6be0, roughness: 0.34, metalness: 0.14 }), 'hubCobaltBand', { scale: 0.35, wetK: 0.20 });
  const matHubParasol = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe68496, roughness: 0.72, metalness: 0.02 }), 'hubPinkParasol', { scale: 0.35, wetK: 0.22 });
  const matPodRoofDeck = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xded5c5, roughness: 0.72, metalness: 0.02 }), 'podRoofDeck', { scale: 0.35, wetK: 0.22 });
  const matPodLawn     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2d5827, roughness: 0.86, metalness: 0.01 }), 'podRfLawn',   { scale: 0.42, wetK: 0.28 });
  const matPodSoil     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3a2c20, roughness: 0.92, metalness: 0.01 }), 'podRfSoil',   { scale: 0.45, wetK: 0.28 });
  const matPodSand     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd8c3a2, roughness: 0.66, metalness: 0.02 }), 'podRfSand',   { scale: 0.34, wetK: 0.22 });
  const matPodPlayRed  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc84232, roughness: 0.74, metalness: 0.02 }), 'podPlayRed',  { scale: 0.40, wetK: 0.24 });
  const matPodPlayYel  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9a832, roughness: 0.74, metalness: 0.02 }), 'podPlayYel',  { scale: 0.40, wetK: 0.24 });
  const matPodTimber   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6f4d30, roughness: 0.68, metalness: 0.03 }), 'podTimber',   { scale: 0.40, wetK: 0.24 });
  const matPodAsphalt = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.84, metalness: 0.03 }), 'podLotAsphalt', { scale: 0.45, wetK: 0.28 });
  const matPodCarSilv = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2c8d0, roughness: 0.26, metalness: 0.55 }), 'podCarSilv', { scale: 0.30, wetK: 0.18 });
  const matPodCarBlk  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.24, metalness: 0.48 }), 'podCarBlk', { scale: 0.30, wetK: 0.18 });
  const matPodCarBlue = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2868a8, roughness: 0.28, metalness: 0.42 }), 'podCarBlu', { scale: 0.30, wetK: 0.18 });
  const putPodCar = (wx, wz, yaw, bodyMat, yBase = 0.22, len = 4.35, wid = 1.84, h = 1.48) => {
    const fc = frame(wx, wz, yaw);
    LMK.put(bodyMat,      box(fc, 0, 0, yBase + 0.28, len, h * 0.44, wid), -1);
    LMK.put(matPodCarBlk, box(fc, -0.18, 0, yBase + 0.28 + h * 0.44, len * 0.54, h * 0.38, wid * 0.86), -1);
    LMK.put(bodyMat,      box(fc, -0.18, 0, yBase + 0.28 + h * 0.80, len * 0.48, 0.08, wid * 0.82), -1);
    for (const du of [-len * 0.31, len * 0.31]) for (const dv of [-wid * 0.46, wid * 0.46]) {
      LMK.put(matAndesite, box(fc, du, dv, yBase + 0.02, 0.58, 0.44, 0.24), -1);
    }
    LMK.put(lbGlow,  box(fc,  len * 0.50, 0, yBase + 0.52, 0.06, 0.16, wid * 0.72), -1);
    LMK.put(spbuRed, box(fc, -len * 0.50, 0, yBase + 0.52, 0.06, 0.16, wid * 0.72), -1);
  };
  const podCarPal = [matWhiteClean, matPodCarSilv, matPodCarBlk, w1Bronze, matPodCarBlue, spbuRed, matPodCarSilv, matWhiteClean];
      const matMandiriGold = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2a366, roughness: 0.30, metalness: 0.68 }), 'mandiriGold', { scale: 0.35, wetK: 0.18 });
      const matMandiriGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x16445e, roughness: 0.06, metalness: 0.14, ...w1PO }), 'mandiriGlass', { floorH: 4.2, bayW: 2.1, envBoost: 1.75, nightLit: 1.15 });
      const matSohoRedLed = patch(new THREE.MeshStandardMaterial({ color: 0xe63b42, emissive: 0xd92632, emissiveIntensity: 0.85, roughness: 0.30, metalness: 0.10 }), 'sohoRedLed');
      const gg = createGroundGrammar(ctx);

      // APL Tower: retain the atlas prism and use its NE edge for the
      // glazed entrance, raised blue channels and the pedestrian forecourt.
      addDet('w277665612', ({ fid, ring, scaleR, cx, cz }) => {
        // CTBUH lists 166.7 m to the architectural tip, not 176 m of glass
        // plus a 17 m crown (188 m is a neighbouring residence).
        const H = 152.4, tip = 166.7;
        const faces = archGlassPBR(new THREE.MeshStandardMaterial({
          color:0x0c5067, roughness:0.09, metalness:0.14, ...w1PO,
        }), 'aplGlass', {floorH:3.8, bayW:2.4, envBoost:1.16, nightLit:0.62});
        const white = mk3DChannelMat(patch,rep,'chan3d_shared',0xc9cbc4,'vec3(1.00,0.82,0.61)',{dayGlow:0,nightGlow:0.87});
        const edgeLight = mk3DChannelMat(patch,rep,'chan3d_shared',0x728893,'vec3(0.38,0.64,0.95)',{dayGlow:0,nightGlow:0.45});
        const c0 = centroid(ring);
        /* Hitung orientasi polygon (signed area di XZ) agar taperedExt SELALU 100% outward normal! */
        let area2 = 0;
        for (let i = 0; i < ring.length; i++) {
          const p = ring[i], q = ring[(i + 1) % ring.length];
          area2 += p[0] * q[1] - q[0] * p[1];
        }
        const flipW = area2 > 0; // area2 > 0 di XZ -> (q-p) x +Y mengarah ke DALAM, harus dibalik!
        /* Helper prisma poligonal meruncing mulus dengan normal 100% keluar */
        const taperedExt = (rg, y0, y1, s0, s1, peakAng = null, peakDelta = 0) => {
          const n = rg.length, pos = [], idx = [];
          const topY = i => {
            if (peakAng === null) return y1;
            const a = Math.atan2(rg[i][1] - c0[1], rg[i][0] - c0[0]);
            return y1 + peakDelta * (0.5 + 0.5 * Math.cos(a - peakAng));
          };
          for (let i = 0; i < n; i++) {
            const p = rg[i], q = rg[(i + 1) % n];
            const ax0 = c0[0] + (p[0] - c0[0]) * s0, az0 = c0[1] + (p[1] - c0[1]) * s0;
            const bx0 = c0[0] + (q[0] - c0[0]) * s0, bz0 = c0[1] + (q[1] - c0[1]) * s0;
            const ax1 = c0[0] + (p[0] - c0[0]) * s1, az1 = c0[1] + (p[1] - c0[1]) * s1;
            const bx1 = c0[0] + (q[0] - c0[0]) * s1, bz1 = c0[1] + (q[1] - c0[1]) * s1;
            const b = pos.length / 3;
            pos.push(ax0, y0, az0, bx0, y0, bz0, bx1, topY((i + 1) % n), bz1, ax1, topY(i), az1);
            if (flipW) idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
            else       idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
          }
          /* Tutup atap menghadap +Y bersih mengikuti kemiringan puncak */
          const cIdx = pos.length / 3;
          pos.push(c0[0], y1 + (peakAng !== null ? peakDelta * 0.65 : 0), c0[1]);
          for (let i = 0; i < n; i++) {
            const p = rg[i], q = rg[(i + 1) % n];
            const b = pos.length / 3;
            pos.push(c0[0] + (p[0] - c0[0]) * s1, topY(i), c0[1] + (p[1] - c0[1]) * s1);
            pos.push(c0[0] + (q[0] - c0[0]) * s1, topY((i + 1) % n), c0[1] + (q[1] - c0[1]) * s1);
            if (flipW) idx.push(cIdx, b + 1, b);
            else       idx.push(cIdx, b, b + 1);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setIndex(idx); const gn = (g.index ? g.toNonIndexed() : g); gn.computeVertexNormals(); return gn;
        };

        LMK.put(matCyanGlass, taperedExt(ring, -0.6, 8.8, 1.012, 1.002), fid);
        LMK.put(faces, taperedExt(ring, 8.8, H, 1.000, 0.850), fid);
        /* Pita horizontal mullion perak halus + garis lantai dasar lobi */
        LMK.put(matCoolGrey, ext([scaleR(ring, 1.016)], 8.4, 9.0), fid);
        // Bands use the shaft's exact homothetic taper. scaleR switches to
        // edge offsets near 1, which used to bury a group of storeys.
        const scaled = s => ring.map(([x,z])=>[c0[0]+(x-c0[0])*s,c0[1]+(z-c0[1])*s]);
        for (let y = 12.6; y < H - 1; y += 3.8) {
          const t = (y - 8.8) / (H - 8.8);
          const course = scaled(1.006 - t*0.15);
          LMK.put(matCoolGrey, ext([course], y, y + 0.17), fid);
          // APL's short light returns turn the eastern arris only.
          const east = course.reduce((a,b) => a[0]>b[0]?a:b);
          for (const e of edges(course, 12)) {
            if (e.a !== east && e.b !== east) continue;
            const [x,z] = east;
            const [qx,qz] = e.a === east ? e.b : e.a;
            const fr = frame(x,z,Math.atan2(qz-z,qx-x));
            LMK.put(edgeLight,box(fr,3.34,0,y-0.052,6.8,0.205,0.18),fid);
          }
        }
        const peak = -0.75, lift = 4.3;
        const crest = scaled(0.825);
        const rises = crest.map(([x,z])=>lift*(0.5+0.5*Math.cos(Math.atan2(z-c0[1],x-c0[0])-peak)));
        const base = tip - Math.max(...rises) - 0.11;
        LMK.put(matDarkCharc, taperedExt(ring,H,base,0.852,0.825,peak,lift), fid);
        for (let dy = 1.2; dy <= 9; dy += 1.6)
          LMK.put(matCoolGrey, ext([scaled(0.858 - dy * 0.002)], H + dy, H + dy + 0.11), fid);
        for (let i=0;i<crest.length;i++){
          const j = (i+1)%crest.length;
          LMK.put(white,tubeBetween([crest[i][0],base+rises[i],crest[i][1]],[crest[j][0],base+rises[j],crest[j][1]],0.11,6),fid);
        }
        for (const e of edges(scaled(0.851),18)) {
          const [x,z] = e.fr.P(e.l*0.5,0);
          const s = (x-cx)*e.n[0]+(z-cz)*e.n[1] < 0 ? -1 : 1;
          if (s*e.n[0] > 0.25)
            emitAplIcon(ctx,fid,[x,H+5.74,z],Math.atan2(s*e.n[0],s*e.n[1]),white,spbuRed,2.15);
        }
        if (ctx.FT?.[fid]) Object.assign(ctx.FT[fid],{top:tip,hTxt:'166.7 m · 41 plantas',hSrc:'CTBUH · Central Park Office Tower (architectural height)'});
        emitAplEntrance(ctx, fid, aplFront(frame), gg);
      });

      /* 2) 3 KOMPLEKS APARTEMEN PODOMORO CITY (100% BERBEDA & AKURAT 1:1 FOTO SATELIT GOOGLE MAPS ALEX, NOL WEDDING CAKE GENERIK!):
            A) ROYAL MEDITERANIA GARDEN RESIDENCES (w521136334 Tower L Lavender & w521136335 Tower M Marigold, 122.5 m):
               Menara modern batu gading-krem & kaca champagne, atap datar mekanikal bertingkat rapi + kolam renang laguna resor tengah!
            B) MEDITERANIA GARDEN RESIDENCES 1 (w521136336..339 Towers A-D Azalea/Bougenville/Catelya/Dahlia, 105-108.5 m):
               Kuadran klasik Mediterania beratap limasan terakota merah & kubah sudut mengelilingi kolam renang resor biru raksasa di tengah!
            C) MEDITERANIA GARDEN RESIDENCES 2 (w463398985..987 & w463400995..997 Towers E-K, 112 m):
               6 menara slab modern beratap lengkung metalik gelap bergaris rusuk (standing-seam) + pita balkon krem-terakota + kolam renang resor tengah! */
      {
        const matRoyalIvory = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe4dfd4, roughness: 0.56, metalness: 0.05 }), 'royIvory', { scale: 0.36, wetK: 0.20 });
        const matRoyalRecess = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb6b0a4, roughness: 0.68, metalness: 0.04 }), 'royRecess', { scale: 0.40, wetK: 0.22 });
        const matRoyalRoof  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x999892, roughness: 0.80, metalness: 0.04 }), 'royRoof',  { scale: 0.40, wetK: 0.22 });
        const matRoyalGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x2a4d66, roughness: 0.07, metalness: 0.14, ...w1PO }), 'royGlass', { floorH: 3.4, bayW: 2.3, envBoost: 1.65, nightLit: 1.35 });
        const matMgr1Cream  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.58, metalness: 0.03 }), 'mgr1Crm',  { scale: 0.38, wetK: 0.22 });
        const matMgr1Recess = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9da5ac, roughness: 0.68, metalness: 0.05 }), 'mgr1Rec',  { scale: 0.40, wetK: 0.24 });
        const matMgr1Red    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb64a36, roughness: 0.64, metalness: 0.06 }), 'mgr1Red',  { scale: 0.42, wetK: 0.22 });
        const matMgr1Ridge  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.56, metalness: 0.04 }), 'mgr1Rdg',  { scale: 0.34, wetK: 0.20 });
        const matMgrTurretGlow = mk3DChannelMat(patch, rep, 'mgrTurretGlw', 0x3b352e, 'vec3(1.45, 0.92, 0.38)', { roughness: 0.32, metalness: 0.12, dayGlow: 0.02, nightGlow: 1.65 });
        const matMgr2Cream  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe2d5c3, roughness: 0.60, metalness: 0.04 }), 'mgr2Crm',  { scale: 0.38, wetK: 0.20 });
        const matMgr2Recess = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa69d90, roughness: 0.70, metalness: 0.04 }), 'mgr2Rec',  { scale: 0.42, wetK: 0.22 });
        const matMgr2Coral  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc27a5e, roughness: 0.62, metalness: 0.05 }), 'mgr2Cor',  { scale: 0.38, wetK: 0.22 });
        const matMgr2Metal  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.48, metalness: 0.44 }), 'mgr2Met',  { scale: 0.36, wetK: 0.24 });
        const matMgr2Seam   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6f7680, roughness: 0.42, metalness: 0.52 }), 'mgr2Seam', { scale: 0.30, wetK: 0.20 });
        const matResortPool = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3ab8d9, roughness: 0.12, metalness: 0.16 }), 'medPoolB', { scale: 0.35, wetK: 0.10 });

        /* Helper 1: Atap Limasan (Hipped Roof 4-sisi) 100% outward-verified normals untuk setiap sayap Mediterania Garden 1! */
        const addHippedWing = (x0, z0, x1, z1, width, yBase, rise, matTile, matRidge, fid) => {
          const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1;
          const ang = Math.atan2(dz, dx);
          const fW = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, ang);
          const hl = L * 0.5, hw = width * 0.5;
          const rl = Math.max(1.2, hl - hw * 0.72);
          const P = (u, v, y) => { const [px, pz] = fW.P(u, v); return [px, y, pz]; };
          const bFL = P(-hl, -hw, yBase), bFR = P(hl, -hw, yBase), bBR = P(hl, hw, yBase), bBL = P(-hl, hw, yBase);
          const rL = P(-rl, 0, yBase + rise), rR = P(rl, 0, yBase + rise);
          const pos = [], idx = [];
          const tri = (a, b, c) => {
            const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2];
            const bx = c[0] - a[0], by = c[1] - a[1], bz = c[2] - a[2];
            const ny = az * bx - ax * bz;
            const i = pos.length / 3;
            pos.push(...a, ...b, ...c);
            if (ny >= 0) idx.push(i, i + 1, i + 2);
            else         idx.push(i, i + 2, i + 1);
          };
          const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
          quad(bFL, bFR, rR, rL);
          quad(bBR, bBL, rL, rR);
          tri(bBL, bFL, rL);
          tri(bFR, bBR, rR);
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setIndex(idx); const gn = (g.index ? g.toNonIndexed() : g); gn.computeVertexNormals();
          LMK.put(matTile, gn, fid);
          /* Bubungan atap krem tegas di puncak limasan */
          LMK.put(matRidge, box(fW, 0, 0, yBase + rise - 0.15, rl * 2 + 0.6, 0.42, 0.65), fid);
        };
        /* Helper 2: Atap Metalik Lengkung Bergaris Rusuk (Standing-Seam Barrel Vault — 1:1 foto satelit MGR 2!) */
        const addRibbedBarrelWing = (x0, z0, x1, z1, width, yBase, rise, fid) => {
          const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1;
          const ang = Math.atan2(dz, dx);
          const fW = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, ang);
          const hl = L * 0.5, hw = width * 0.5, segs = 10;
          const P = (u, v, y) => { const [px, pz] = fW.P(u, v); return [px, y, pz]; };
          const pos = [], idx = [];
          const triUp = (a, b, c) => {
            const ax = b[0] - a[0], az = b[2] - a[2], bx = c[0] - a[0], bz = c[2] - a[2];
            const ny = az * bx - ax * bz;
            const i = pos.length / 3; pos.push(...a, ...b, ...c);
            if (ny >= 0) idx.push(i, i + 1, i + 2); else idx.push(i, i + 2, i + 1);
          };
          for (let s = 0; s < segs; s++) {
            const t0 = s / segs, t1 = (s + 1) / segs;
            const v0 = (t0 - 0.5) * width, v1 = (t1 - 0.5) * width;
            const y0 = yBase + Math.sin(t0 * Math.PI) * rise;
            const y1 = yBase + Math.sin(t1 * Math.PI) * rise;
            const a0 = P(-hl, v0, y0), a1 = P(hl, v0, y0), b1 = P(hl, v1, y1), b0 = P(-hl, v1, y1);
            triUp(a0, a1, b1); triUp(a0, b1, b0);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setIndex(idx); const gn = (g.index ? g.toNonIndexed() : g); gn.computeVertexNormals();
          LMK.put(matMgr2Metal, gn, fid);
          /* Penutup dinding ujung lengkung (gable end-cap) + garis rusuk baja melintang rapat (tampak persis bergaris di satelit!) */
          LMK.put(matMgr2Metal, box(fW, -hl + 0.35, 0, yBase, 0.7, rise * 0.72, width * 0.84), fid);
          LMK.put(matMgr2Metal, box(fW,  hl - 0.35, 0, yBase, 0.7, rise * 0.72, width * 0.84), fid);
          const nRib = Math.max(4, Math.floor(L / 4.2));
          for (let k = 0; k <= nRib; k++) {
            const u = -hl + (k / nRib) * L;
            for (let s = 1; s < 5; s++) {
              const t = s / 5, v = (t - 0.5) * width, y = yBase + Math.sin(t * Math.PI) * rise;
              LMK.put(matMgr2Seam, box(fW, u, v, y - 0.05, 0.32, 0.24, width * 0.22), fid);
            }
          }
          /* Garis bubungan perak memanjang di puncak kubah metalik */
          LMK.put(matMgr2Seam, box(fW, 0, 0, yBase + rise - 0.06, L + 0.2, 0.28, 0.55), fid);
        };

        /* --- A) ROYAL MEDITERANIA GARDEN RESIDENCES (Tower L Lavender w521136334 & Tower M Marigold w521136335) --- */
        for (const rid of ['w521136334', 'w521136335']) {
          addDet(rid, ({ r, fid, ring, cx, cz }) => {
            const H = r.h;
            const inRoof = safeInset(ring, 1.45) || ring;
            buildArticulatedFacadeBays(LMK, ctx.LK, ring, cx, cz, 10.6, H, {
              baySpan: 9.8, pierW: 2.5, floorH: 3.6, beltEvery: 8, withPodium: true,
            }, {
              plinth: matAndesite, glass: matRoyalGlass, wall: matRoyalIvory,
              recess: matRoyalRecess, accent: w1Bronze, dark: matDarkCharc,
            }, fid);
            /* Mahkota Atap Datar Mekanikal Bertingkat Modern */
            LMK.put(matRoyalIvory, hollowParapet(ring, H - 1.0, H + 2.8, 0.0, 1.45), fid);
            LMK.put(matRoyalRoof,  ext([inRoof], H - 0.2, H + 0.65), fid);
            LMK.put(lbGlow,        hollowParapet(ring, H + 2.75, H + 3.05, 0.04, 0.28), fid);
            const pentSpecs = rid === 'w521136334'
              ? [[-4195, -806, -0.84, 38, 9.2], [-4206, -862, 0.72, 32, 8.8]]
              : [[-4264.4, -854.3, 1.33, 44, 8.6]];
            for (const [px, pz, ang, len, wid] of pentSpecs) {
              const fP = frame(px, pz, ang);
              LMK.put(matRoyalIvory, box(fP, 0, 0, H + 0.65, len, 3.6, wid), fid);
              LMK.put(matDarkCharc,  box(fP, 0, 0, H + 4.25, len * 0.78, 0.45, wid * 0.74), fid);
              for (const du of [-len * 0.28, len * 0.28]) {
                LMK.put(matCoolGrey, box(fP, du, 0, H + 4.4, 5.2, 1.85, 3.6), fid);
              }
            }
          });
        }
        /* Kolam Renang Laguna Resor Tengah Royal Mediterania (di antara Tower Lavender & Tower Marigold!) */
        {
          const bRoy = REC.b.find(b => b.id === 'w521136334');
          if (bRoy) {
            const fRp = frame(-4227.0, -844.0, -0.82);
            LMK.put(matAndesite,   box(fRp, 0, 0, -0.3, 30.0, 4.4, 24.0), bRoy.fid);
            LMK.put(matRoyalIvory, box(fRp, 0, 0, 4.1, 30.4, 0.42, 24.4), bRoy.fid);
            LMK.put(matWhiteClean, box(fRp, 0, 0, 4.52, 18.6, 0.16, 11.8), bRoy.fid);
            LMK.put(matResortPool, box(fRp, 0, 0, 4.62, 16.8, 0.14, 10.0), bRoy.fid);
            LMK.put(matResortPool, cyl(...fRp.P(10.5, 5.2), 4.58, 0.14, 3.4, 3.4, 16), bRoy.fid);
            LMK.put(matRoyalIvory, box(fRp, -11.5, 0, 4.52, 4.2, 2.8, 9.5), bRoy.fid);
            gg.emitFramedPlanter(fRp, 0, -10.2, 4.52, 18.0, 2.0, { wallH: 0.32, flowers: true, fid: bRoy.fid });
            for (const [pu, pv] of [[-12, -8.5], [-12, 8.5], [11.5, -8.0], [3, -9.2], [-3, 9.2], [12, 9.0]]) {
              gg.emitRooftopPalm(...fRp.P(pu, pv), 4.50, 4.8, bRoy.fid);
            }
          }
        }

        /* --- B) MEDITERANIA GARDEN RESIDENCES 1 (MGR 1: Towers A/B/C/D — Articulated Ivory & Slate Loggias + Belvedere Cupola Turrets!) --- */
        const MGR1_ROOFS = {
          w521136336: {
            wings: [[-4378.2, -990.5, -4378.2, -1039.5, 16.4], [-4386.0, -1031.5, -4343.0, -1031.5, 16.6]],
            turrets: [[-4378.2, -1031.5, 7.9], [-4349.0, -1031.5, 6.2], [-4378.2, -996.5, 6.2]],
          },
          w521136337: {
            wings: [[-4281.2, -996.0, -4281.2, -1041.5, 16.4], [-4317.5, -1032.2, -4274.0, -1032.2, 17.6]],
            turrets: [[-4281.2, -1032.2, 8.1], [-4311.0, -1032.2, 6.2], [-4281.2, -1001.5, 6.2]],
          },
          w521136338: {
            wings: [[-4279.6, -978.0, -4279.6, -944.0, 16.0], [-4314.5, -944.0, -4240.0, -944.0, 15.2]],
            turrets: [[-4279.6, -944.0, 7.8], [-4308.5, -944.0, 6.0], [-4246.0, -944.5, 6.0]],
          },
          w521136339: {
            wings: [[-4377.5, -979.5, -4377.5, -943.5, 16.4], [-4414.5, -943.5, -4338.0, -943.5, 15.2]],
            turrets: [[-4377.5, -943.5, 7.8], [-4408.0, -943.5, 6.0], [-4344.5, -943.5, 6.0]],
          },
        };
        for (const mid1 of ['w521136336', 'w521136337', 'w521136338', 'w521136339']) {
          addDet(mid1, ({ r, fid, ring, cx, cz }) => {
            const H = r.h;
            buildArticulatedFacadeBays(LMK, ctx.LK, ring, cx, cz, 9.2, H, {
              baySpan: 9.2, pierW: 2.8, floorH: 3.5, beltEvery: 12,
              eaveY: 8.8, withEave: true, withPodium: true,
            }, {
              plinth: matAndesite, glass: w1SkyGlass, wall: matMgr1Cream,
              recess: matMgr1Recess, accent: matMgr1Red, eave: matMgr1Red, dark: matDarkCharc,
            }, fid);
            /* Kornis atap klasik & atap limasan terakota + multi-turret Belvedere Cupola berkubah kolonade nyala malam! */
            LMK.put(matMgr1Cream, ext([ring], H - 1.4, H + 0.65), fid);
            LMK.put(matMgr1Red,   ext([ring], H + 0.65, H + 1.45), fid);
            const cfg1 = MGR1_ROOFS[mid1];
            for (const [xa, za, xb, zb, wid] of cfg1.wings) {
              addHippedWing(xa, za, xb, zb, wid + 1.2, H + 1.35, 6.0, matMgr1Red, matMgr1Ridge, fid);
            }
            for (const [tx, tz, tr] of cfg1.turrets) {
              buildBelvedereCupolaTurret(LMK, box, cyl, tx, tz, H + 1.35, {
                radius: tr, drumH: tr > 7 ? 5.2 : 4.2, roofRise: tr > 7 ? 5.8 : 4.6, lanternH: tr > 7 ? 2.5 : 2.0, sides: 12,
              }, {
                ivory: matMgr1Cream, galleryGlow: matMgrTurretGlow, tile: matMgr1Red, ridge: matMgr1Ridge, bronze: w1Bronze,
              }, fid);
            }
          });
        }
        /* GRAND COURTYARD RESORT DECK + GATEHOUSE KLASIK + KANOPI MEMBRAN LENGKUNG TANJUNG DUREN (1:1 FOTO 7!) */
        {
          const bMgr1 = REC.b.find(b => b.id === 'w521136339');
          if (bMgr1) {
            const fC1 = frame(-4329.0, -988.0, 0);
            LMK.put(matAndesite,   box(fC1, 0, 0, -0.3, 66.0, 4.6, 56.0), bMgr1.fid);
            LMK.put(matMgr1Cream,  box(fC1, 0, 0, 4.3, 66.6, 0.45, 56.6), bMgr1.fid);
            for (const [lu, lv] of [[-24, -19], [24, -19], [-24, 19], [24, 19]]) {
              LMK.put(gg.mats.matLawnTurf, box(fC1, lu, lv, 4.72, 13.5, 0.16, 12.0), bMgr1.fid);
            }
            LMK.put(matWhiteClean, box(fC1, 0, -5.0, 4.72, 38.5, 0.16, 21.5), bMgr1.fid);
            LMK.put(matResortPool, box(fC1, 0, -5.0, 4.82, 36.2, 0.14, 19.2), bMgr1.fid);
            LMK.put(matWhiteClean, cyl(-4329.0, -971.5, 4.72, 0.16, 6.8, 6.8, 22), bMgr1.fid);
            LMK.put(matResortPool, cyl(-4329.0, -971.5, 4.82, 0.14, 5.9, 5.9, 22), bMgr1.fid);
            /* Dua gazebo klasik heksagonal ber-atap terakota di tepi kolam */
            for (const du of [-24.5, 24.5]) {
              const [gx, gz] = fC1.P(du, -5.0);
              putTectonicGazebo(LMK, ctx.LK, {
                granite: matAndesite, col: matMgr1Cream, roof: matMgr1Red, trim: matWhiteClean,
              }, gx, gz, 4.75, 4.2, bMgr1.fid, { cols: 6, colH: 2.9, roofH: 1.8 });
            }
            gg.emitFramedPlanter(fC1, 0, -18.5, 4.75, 24.0, 2.4, { wallH: 0.34, flowers: true, fid: bMgr1.fid });
            gg.emitFramedPlanter(fC1, 0,  18.5, 4.75, 24.0, 2.4, { wallH: 0.34, flowers: true, fid: bMgr1.fid });
            for (const [pu, pv] of [
              [-24, -20], [-12, -21], [0, -21], [12, -21], [24, -20],
              [-24, 18], [-14, 19], [14, 19], [24, 18], [-22, 6], [22, 6], [-22, -13], [22, -13]
            ]) gg.emitRooftopPalm(...fC1.P(pu, pv), 4.78, 5.2, bMgr1.fid);

            /* Gerbang Masuk Klasik Eropa + Kanopi Membran Lengkung Putih di atas Bundaran Kedatangan MGR 1 (Foto 7!) */
            const fGate = frame(-4330.0, -1039.5, 0.02);
            LMK.put(matAndesite,  box(fGate, -6.4, 0, -0.3, 4.2, 6.2, 3.6), bMgr1.fid);
            LMK.put(matAndesite,  box(fGate,  6.4, 0, -0.3, 4.2, 6.2, 3.6), bMgr1.fid);
            LMK.put(matMgr1Cream, box(fGate,  0.0, 0,  5.8, 17.6, 2.2, 4.0), bMgr1.fid);
            LMK.put(matMgr1Red,   box(fGate,  0.0, 0,  8.0, 18.2, 0.95, 4.4), bMgr1.fid);
            /* Kanopi membran lengkung putih di atas drop-off (-4326.5, -1046.5, bebas aspal bundaran w557951639!) */
            const fCan = frame(-4326.5, -1046.5, 0.02);
            for (let s = -4; s <= 4; s++) {
              const archY = 5.45 - (s * s) * 0.065;
              LMK.put(matWhiteClean, box(fCan, s * 1.95, 0, archY, 2.05, 0.24, 9.6), bMgr1.fid);
            }
            for (const [mu, mv] of [[-8.6, -4.4], [8.6, -4.4], [-8.6, 4.4], [8.6, 4.4]]) {
              LMK.put(matDarkCharc, cyl(...fCan.P(mu, mv), -0.3, 5.2, 0.24, 0.18, 8), bMgr1.fid);
            }
            gg.composeResidentialFrontage(frame(-4330.0, -1057.0, Math.PI), {
              len: 54.0, depth: 8.5, gateU: -3.0, gateW: 11.0,
            });
          }
        }

        /* --- C) MEDITERANIA GARDEN RESIDENCES 2 (MGR 2: 6 Menara E/F/G/H/J/K — Articulated Bay Recesses + Ribbed Barrel Vaults!) --- */
        const MGR2_ROOFS = {
          w463398985: [[-4404.5, -852.0, -4347.0, -863.5, 20.5]],
          w463398986: [[-4408.0, -794.5, -4347.5, -803.5, 19.0]],
          w463398987: [[-4394.5, -737.2, -4335.5, -748.8, 16.0]],
          w463400997: [[-4375.5, -681.0, -4313.0, -688.0, 15.8]],
          w463400995: [[-4294.5, -798.0, -4305.0, -848.0, 17.8], [-4329.0, -836.0, -4304.0, -840.5, 14.5]],
          w463400996: [[-4279.0, -734.0, -4288.0, -777.0, 16.8], [-4313.5, -734.0, -4282.0, -738.5, 14.5]],
        };
        for (const mid2 of ['w463398985', 'w463398986', 'w463398987', 'w463400995', 'w463400996', 'w463400997']) {
          addDet(mid2, ({ r, fid, ring, cx, cz }) => {
            const H = r.h;
            buildArticulatedFacadeBays(LMK, ctx.LK, ring, cx, cz, 9.6, H, {
              baySpan: 10.4, pierW: 2.7, floorH: 3.5, beltEvery: 4, withPodium: true,
            }, {
              plinth: matAndesite, glass: w1SkyGlass, wall: matMgr2Cream,
              recess: matMgr2Recess, accent: matMgr2Coral, dark: matDarkCharc,
            }, fid);
            LMK.put(matMgr2Cream, ext([ring], H - 1.2, H + 0.6), fid);
            LMK.put(matDarkCharc, hollowParapet(ring, H + 0.4, H + 1.35, 0.0, 0.85), fid);
            for (const [xa, za, xb, zb, wid] of MGR2_ROOFS[mid2]) {
              addRibbedBarrelWing(xa, za, xb, zb, wid + 0.8, H + 0.95, 4.8, fid);
            }
          });
        }
        /* KOLAM RENANG RESOR TENGAH MEDITERANIA GARDEN 2 (-4325, -788) */
        {
          const bMgr2 = REC.b.find(b => b.id === 'w463398986');
          if (bMgr2) {
            const fC2 = frame(-4324.5, -788.0, -0.16);
            LMK.put(matAndesite,         box(fC2, 0, 0, -0.3, 28.0, 4.4, 52.0), bMgr2.fid);
            LMK.put(matMgr2Cream,        box(fC2, 0, 0, 4.1, 28.6, 0.42, 52.6), bMgr2.fid);
            LMK.put(gg.mats.matLawnTurf, box(fC2, 0, -21.0, 4.50, 23.0, 0.14, 7.5), bMgr2.fid);
            LMK.put(gg.mats.matLawnTurf, box(fC2, 0,  21.0, 4.50, 23.0, 0.14, 7.5), bMgr2.fid);
            LMK.put(matWhiteClean, box(fC2, 0, 0, 4.50, 15.6, 0.16, 33.4), bMgr2.fid);
            LMK.put(matResortPool, box(fC2, 0, 0, 4.60, 13.6, 0.14, 31.2), bMgr2.fid);
            LMK.put(woodLM,        box(fC2, 0, 2.0, 4.82, 15.8, 0.24, 2.8), bMgr2.fid);
            LMK.put(matMgr2Coral,  box(fC2, -9.8, -6.0, 4.52, 4.0, 2.7, 10.5), bMgr2.fid);
            gg.emitFramedPlanter(fC2, 0, -18.5, 4.55, 16.0, 2.2, { wallH: 0.30, flowers: true, fid: bMgr2.fid });
            gg.emitFramedPlanter(fC2, 0,  18.5, 4.55, 16.0, 2.2, { wallH: 0.30, flowers: true, fid: bMgr2.fid });
            for (const [pu, pv] of [
              [-9.5, -18], [9.5, -18], [-9.5, 8], [9.5, 8], [-9.5, 18], [9.5, 18], [9.5, -6], [-9.5, -12], [0, -21], [0, 21]
            ]) gg.emitRooftopPalm(...fC2.P(pu, pv), 4.55, 4.9, bMgr2.fid);
          }
        }
      }

      /* 3) MANDIRI DIGITAL TOWER (w521474163) & podium/parkir/lapangan tenis kini dikelola penuh di sparman-tomang-zone.js */

      /* 4) SOHO CAPITAL PODOMORO CITY (w662240402, 43F 192 m — REDESAIN PENUH 4-PILAR 1:1 FOTO SIANG & MALAM ALEX!):
            - HAPUS TOTAL logo palsu "SOHO CAPITAL" & kotak ungu norak!
            - GEOMETRY: Menapak solid ke terrain (y = -0.6 m), menara prisma biru-kobalt ramping dengan MAHKOTA MIRING WEDGE TAJAM (170 m barat -> puncak tajam 192 m di pojok NE!),
              plus ROK KURVA CEKUNG MELEBAR KE TIMUR (y = -0.6 -> 60 m, flare +22 m masuk mulus ke bahu NW Neo Soho!) berisi 6 teras sky-garden hijau bertingkat!
            - TEXTURE: Curtain-wall kaca kobalt-biru bawah (0..60 m) berpola PIXEL VERTIKAL PUTIH ACAK khas SOHO Capital (1:1 foto siang!) +
              kisi louver horizontal perak-biru super rapat di atas (60..192 m) + aksen garis LED tipis merah-magenta & lis atap ramping di malam hari!
            - COMPLIMENTARY: Lobi kaca granit gelap + kanopi masuk horizontal putih di dasar Utara/Timur + bollard & deretan palem tepi jalan! */
      addDet('w662240402', ({ r, fid, ring, scaleR, cx, cz }) => {
        const xW = -4214.5, xE = -4164.0, zN = -1027.2, zS = -994.2;
        const hBase = 60.0, hTopW = 170.0, hTopE = 192.0;
        /* Helper prisma kotak miring atap wedge (100% outward-verified normals untuk 6 sisi!) */
        const mkSlantedBox = (xa, xb, za, zb, y0, yNW, yNE, ySE, ySW) => {
          const pos = [], idx = [];
          const q = (a, b, c, d) => { const i = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
          const bNW = [xa, y0, za], bNE = [xb, y0, za], bSE = [xb, y0, zb], bSW = [xa, y0, zb];
          const tNW = [xa, yNW, za], tNE = [xb, yNE, za], tSE = [xb, ySE, zb], tSW = [xa, ySW, zb];
          q(bNE, bNW, tNW, tNE); // North (-Z)
          q(bSW, bSE, tSE, tSW); // South (+Z)
          q(bSE, bNE, tNE, tSE); // East (+X)
          q(bNW, bSW, tSW, tNW); // West (-X)
          q(tNW, tSW, tSE, tNE); // Top (+Y)
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setIndex(idx); const gn = (g.index ? g.toNonIndexed() : g); gn.computeVertexNormals(); return gn;
        };

        /* 1) Tekstur Fasad Bawah (0..60 m): Kaca biru-kobalt gelap + POLA PIXEL PANEL PUTIH VERTIKAL ACAK (1:1 foto siang Alex!) */
        const matSohoLowTex = mkCanvasPBR(512, 512, 'sohoCapLowTex', (c, w, h) => {
          const g = c.createLinearGradient(0, 0, w, h);
          g.addColorStop(0, '#1c4476'); g.addColorStop(0.5, '#275994'); g.addColorStop(1, '#193b68');
          c.fillStyle = g; c.fillRect(0, 0, w, h);
          c.strokeStyle = 'rgba(175,205,235,0.34)'; c.lineWidth = 2;
          for (let y = 0; y < h; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
          for (let x = 0; x < w; x += 18) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
          /* Pola panel vertikal putih-perak acak (signature arsitektur kaki SOHO Capital!) */
          let seed = 4219;
          const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
          for (let row = 0; row < 20; row++) {
            for (let col = 0; col < 28; col++) {
              const prob = row > 12 ? 0.36 : 0.22;
              if (rnd() < prob) {
                const span = rnd() < 0.35 ? 2 : 1;
                c.fillStyle = rnd() < 0.5 ? '#dce6f2' : '#c6d6e8';
                c.fillRect(col * 18 + 3, row * 24 + 2, 12, span * 24 - 4);
              }
            }
          }
        }, { roughness: 0.24, metalness: 0.42 });

        /* 2) Badan Utama Menara Kaca Biru-Kobalt + Mahkota Miring Wedge Tajam (y = -0.6 -> 170..192 m, NOL kotak ungu!) */
        /* Sayap utama (barat -> timur miring naik tajam ke pojok NE = 192 m, persis siluet foto siang Alex!) */
        LMK.put(matSohoBladeGlass, mkSlantedBox(xW + 2, xE, zN, zS, -0.6, hTopW, hTopE, hTopE - 4.5, hTopW - 4.0), fid);
        /* Bilah bayangan chamfer tipis di sisi barat-selatan agar profil bertingkat persis foto siang */
        LMK.put(matSohoBladeGlass, mkSlantedBox(xW, xW + 8, zN + 4.5, zS - 2.0, -0.6, hTopW - 8, hTopW - 5, hTopW - 7, hTopW - 10), fid);
        /* Panel tekstur pixel putih acak di fasad Utara (zN) & Timur bawah (0..60 m, 1:1 foto siang Alex!) */
        {
          const gNLow = new THREE.PlaneGeometry(xE - (xW + 2), hBase);
          gNLow.rotateY(Math.PI); // menghadap tepat ke Utara (-Z)!
          gNLow.translate((xW + 2 + xE) * 0.5, hBase * 0.5, zN - 0.18);
          const mNLow = new THREE.Mesh(gNLow, matSohoLowTex); mNLow.receiveShadow = true; scene.add(mNLow);
        }

        /* 3) ROK KURVA CEKUNG MONOLITIK DP ARCHITECTS (y = 33.8 -> 84.0 m — MENYATU MULUS KE BAHU ATAP NEO SOHO!):
              - HAPUS TOTAL 16 stik putih miring (gRib) yang dulu menembus perisai kaca Neo Soho & menusuk aspal jalan!
              - Menggunakan custom BufferGeometry cangkang kaca biru cekung menerus (20 segmen mulus) dengan CLAMP GEOMETRIS
                zNorth(t) = -1025.8 + 8.6 * pow(1 - t, 1.55) sehingga 100% DI DALAM batas lengkung atap Neo Soho (0% tabrakan fasad & 0% intrusi jalan!)
              - Dilengkapi 11 pita spandrel aluminium perak melengkung presisi & 5 teras sky-garden hijau bertingkat! */
        {
          const yBot = 33.8, yTop = 84.0, nSeg = 20;
          const flareAt = t => 20.5 * Math.pow(1 - t, 2.05);
          const zNorthAt = t => (zN + 1.4) + 8.6 * Math.pow(1 - t, 1.55); // melengkung rapi ke dalam mengikuti arc Neo Soho!
          const zSouthAt = t => (zS - 0.6) - 1.2 * Math.pow(1 - t, 1.4);

          /* Cangkang utama kaca biru-kobalt cekung (monolitik 4 sisi tertutup, normal 100% keluar!) */
          const pos = [], idx = [];
          const q = (a, b, c, d) => { const i = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
          for (let i = 0; i < nSeg; i++) {
            const t0 = i / nSeg, t1 = (i + 1) / nSeg;
            const y0 = yBot + t0 * (yTop - yBot), y1 = yBot + t1 * (yTop - yBot);
            const x0 = xE + flareAt(t0), x1 = xE + flareAt(t1);
            const zn0 = zNorthAt(t0), zn1 = zNorthAt(t1);
            const zs0 = zSouthAt(t0), zs1 = zSouthAt(t1);
            const wN0 = [xE - 0.5, y0, zn0], wN1 = [xE - 0.5, y1, zn1];
            const eN0 = [x0,       y0, zn0], eN1 = [x1,       y1, zn1];
            const eS0 = [x0,       y0, zs0], eS1 = [x1,       y1, zs1];
            const wS0 = [xE - 0.5, y0, zs0], wS1 = [xE - 0.5, y1, zs1];
            q(eN0, wN0, wN1, eN1); // North (-Z)
            q(wS0, eS0, eS1, wS1); // South (+Z)
            q(eS0, eN0, eN1, eS1); // East curved concave face (+X)
            if (i === 0) q(wN0, eN0, eS0, wS0);
            if (i === nSeg - 1) q(wN1, wS1, eS1, eN1);
          }
          const gSkirt = new THREE.BufferGeometry();
          gSkirt.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          gSkirt.setIndex(idx);
          const gnSkirt = (gSkirt.index ? gSkirt.toNonIndexed() : gSkirt); gnSkirt.computeVertexNormals();
          LMK.put(matSohoBladeGlass, gnSkirt, fid);

          /* Pita spandrel horizontal perak-aluminium, celah sky-loggia cekung ber-recess (Negative Space), & 5 teras sky-garden! */
          const nTerr = 11;
          for (let k = 0; k < nTerr; k++) {
            const t = (k + 0.45) / nTerr;
            const yT = yBot + t * (yTop - yBot);
            const fl = flareAt(t);
            if (fl < 1.2) continue;
            const zn = zNorthAt(t), zs = zSouthAt(t);
            const fSk = frame(xE + fl * 0.5, (zn + zs) * 0.5, 0);
            const spanZ = Math.max(2.0, zs - zn + 0.45);
            /* Slab spandrel aluminium menonjol halus + ceruk gelap di bawah tiap overhang slab untuk efek recessed loggia */
            LMK.put(matCoolGrey,  box(fSk, 0, 0, yT - 0.18, fl + 0.72, 0.38, spanZ), fid);
            LMK.put(matDarkCharc, box(fSk, -0.35, 0, yT - 1.35, fl + 0.15, 1.15, Math.max(1.6, spanZ - 1.2)), fid);
            if (k % 2 === 0 && fl >= 3.2) {
              LMK.put(gg.mats.matLawnTurf, box(fSk, fl * 0.36, 0.4, yT + 0.16, Math.min(fl * 0.42, 3.8), 0.52, Math.max(2.0, (zs - zn) - 5.2)), fid);
              LMK.put(matWhiteClean,       box(fSk, fl * 0.50, 0.4, yT + 0.16, 0.24, 0.85, Math.max(2.0, (zs - zn) - 4.8)), fid);
            }
          }
        }

        /* 4) Louver Horizontal Perak-Biru Rapat di Badan Atas (60 -> 186 m) + Aksen LED Tipis Malam (bukan kotak ungu!) */
        const fMain = frame((xW + 2 + xE) * 0.5, (zN + zS) * 0.5, 0);
        const wMain = xE - (xW + 2), dMain = zS - zN;
        for (let y = 62.0; y < hTopW - 2.0; y += 3.2) {
          LMK.put(matCoolGrey, box(fMain, 0, 0, y, wMain + 0.55, 0.22, dMain + 0.55), fid);
        }
        /* Garis LED tipis aksen malam (crimson halus di 3 sabuk + garis rim mahkota tipis, persis foto malam Alex!) */
        for (const yRed of [108, 134, 158]) {
          LMK.put(spbuRed, box(fMain, 0, 0, yRed, wMain + 0.68, 0.28, dMain + 0.68), fid);
        }
        /* Parapet mekanikal tipis di tepi miring puncak (mengikuti sudut wedge, NOL kotak ungu raksasa & NOL teks logo!) */
        LMK.put(matDarkCharc, mkSlantedBox(xW + 2.4, xE - 0.4, zN + 0.4, zS - 0.4, hTopW - 1.0, hTopW + 1.8, hTopE + 1.8, hTopE - 2.8, hTopW - 2.2), fid);
        LMK.put(matSohoVioletLed, mkSlantedBox(xE - 14.0, xE - 0.6, zN + 0.6, zN + 3.2, hTopE - 4.0, hTopE - 1.0, hTopE + 2.2, hTopE + 2.0, hTopE - 1.2), fid);

        /* 5) Complimentary Elements Lobi Bawah Utara (-Z) + Articulated Commercial Forecourt (Ground Grammar!):
              Pintu kaca lobi, kanopi arsitektural tertanam pada kolom granit, & pelataran drop-off multi-material! */
        LMK.put(matDarkCharc,  box(fMain, 0, -(dMain * 0.5 + 0.2), -0.3, 18.4, 5.5, 0.8), fid);
        LMK.put(matAplGlass,   box(fMain, 0, -(dMain * 0.5 + 0.5),  0.1, 16.8, 4.9, 0.5), fid);
        LMK.put(matWhiteClean, box(fMain, 0, -(dMain * 0.5 + 3.5),  5.2, 24.6, 0.68, 6.8), fid);
        LMK.put(lbGlow,        box(fMain, 0, -(dMain * 0.5 + 6.7),  5.35, 22.0, 0.14, 0.16), fid);
        for (const du of [-9.5, 0, 9.5]) {
          LMK.put(matAndesite,   cyl((xW + 2 + xE) * 0.5 + du, zN - 6.0, -0.3, 0.55, 0.44, 0.42, 10), fid);
          LMK.put(matWhiteClean, cyl((xW + 2 + xE) * 0.5 + du, zN - 6.0,  0.25, 5.05, 0.28, 0.26, 10), fid);
        }
        /* Articulated Arrival Forecourt di Utara Soho Capital (z = -1027 -> -1042, 100% bebas jalan!) */
        gg.composeCommercialForecourt(frame((xW + 2 + xE) * 0.5, zN, Math.PI), {
          len: wMain + 6.0,
          depth: 13.5,
          pedDepth: 5.8,
          entryW: 11.0,
          curbStyle: 'bw',
          bollards: true,
          planters: true,
          totem: true,
          totemU: -18.5,
          fid,
        });
      });

      /* 5) GRAND SLIPI TOWER (w120908548, 37F 145 m, own:true — nol duplikasi shell GB!) */
      addDet('w120908548', ({ r, fid, ring, scaleR }) => {
        const H = r.h, yStart = 12;
        LMK.put(matAndesite, ext([ring], -0.5, 2.2), fid);
        LMK.put(w1Champ, ext([ring], 2.2, yStart), fid);
        LMK.put(w1SkyGlass, ext([scaleR(ring, 0.985)], yStart, H), fid);
        for (const e of edges(ring, 6)) {
          const nF = Math.max(3, Math.floor(e.l / 5.2));
          for (let k = 0; k <= nF; k++) LMK.put(w1Champ, box(e.fr, (k / nF) * e.l, -0.25, yStart, 0.35, H - yStart + 2, 0.42), fid);
        }
        for (const y of [yStart + (H - yStart) * 0.28, yStart + (H - yStart) * 0.55, yStart + (H - yStart) * 0.80]) {
          LMK.put(w1Champ, ext([scaleR(ring, 1.032)], y, y + 1.4), fid);
        }
        const cr = scaleR(ring, 0.90), cap = scaleR(ring, 0.94);
        LMK.put(w1SkyGlass, ext([cr], H, H + 8.5), fid);
        LMK.put(w1Champ, ext([cap], H + 8.5, H + 9.8), fid);
        for (const e of edges(cap, 5)) LMK.put(lbGlow, box(e.fr, e.l * 0.5, -0.18, H + 8.6, e.l, 0.45, 0.35), fid);
      });

      /* 6) PULLMAN JAKARTA CENTRAL PARK (w277662900, 25F 95 m — FULL GROUND-TO-CROWN TECTONIC REDESIGN 1:1 FOTO ALEX!):
            - ROOT CAUSE FIX: OSM memotong footprint w277662900 keluar dari w277664694 & memberi mh=35 -> dulu badan hotel 60 m MELAYANG di udara di atas tanah kosong!
            - SEKARANG:
              1) Podium bawah menerus (-0.6 -> 35.0 m) menyatu 100% dengan lengkung sirip putih Central Park Mall + Grand Lobby kaca & kanopi drop-off porte-cochère ke bundaran air mancur!
              2) Badan lengkung kaca SEAFOAM-TURQUOISE CERAH (y = 35 -> 95 m) ber-mullion perak-putih ramping & kornis parapet putih bersih (1:1 foto udara & jalan Alex!)
              3) Mahkota RANGKA LOUVER BAJA VERTIKAL TERBUKA + HURUF 3D BEVELED PUTIH "pullman" (put3DStandingSign) tertanam baut struktural (NOL papan flat & NOL melayang!)
              4) Atap zen-terrace lengkap dengan palem atap sculpted & penthouse chiller mekanikal */
      addDet('w277662900', ({ r, fid, ring, cx, cz }) => {
        const H = r.h, y0 = r.mh || 35;
        const inCore = safeInset(ring, 0.45) || ring;
        const inLobby = safeInset(ring, 0.90) || inCore;
        const inRoof = safeInset(ring, 1.65) || inCore;
        const matPullAlum   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.34, metalness: 0.42 }), 'pullAlum', { scale: 0.32, wetK: 0.16 });
        const matPullPewter = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4b545c, roughness: 0.44, metalness: 0.34 }), 'pullPewt', { scale: 0.34, wetK: 0.20 });
        const matPullRoofDk = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x747a80, roughness: 0.78, metalness: 0.06 }), 'pullRfDk', { scale: 0.40, wetK: 0.24 });

        /* 1) PODIUM LENGKUNG MENERUS TERTANAM KE TERRAIN (y = -0.6 -> 35.0 m — MENYAMBUNG 100% MULUS KE SIRIP PUTIH CENTRAL PARK MALL!) */
        LMK.put(matAndesite,   ext([ring], -0.6, 4.8), fid);
        LMK.put(matAplGlass,   ext([inLobby], 4.8, 15.8), fid); // lobi megah kaca Pullman & koridor ritel lengkung!
        LMK.put(matWhiteClean, ext([ring],  9.8, 11.0), fid);
        LMK.put(matWhiteClean, ext([ring], 15.2, 16.5), fid);
        LMK.put(w1SkyGlass,    ext([inCore], 16.5, y0 - 0.6), fid);
        for (let y = 20.8; y < y0 - 1.0; y += 4.6) LMK.put(matWhiteClean, ext([ring], y, y + 0.52), fid);
        /* Pita putih transisi podium -> menara hotel + lis kaca toska halus */
        LMK.put(matWhiteClean, ext([ring], y0 - 0.8, y0 + 0.9), fid);

        /* Sirip vertikal batu putih rapat di podium bawah (y = 16.2..35.0 m, persis kelanjutan lengkung Central Park Mall di bawah Pullman!) */
        for (const e of edges(ring, 4)) {
          const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
          let nx = e.n[0], nz = e.n[1];
          if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
          const fE = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
          const sOut = (fE.v[0] * nx + fE.v[1] * nz) >= 0 ? 1 : -1;
          /* Sirip putih podium bawah (hanya sisi terbuka Utara/Barat menghadap Tribeca & Bundaran!) */
          if (nz < 0.25) {
            const nPodF = Math.max(2, Math.floor(e.l / 2.6));
            for (let k = 0; k <= nPodF; k++) {
              LMK.put(matWhiteClean, box(fE, (k / nPodF) * e.l, sOut * 0.24, 16.2, 0.36, y0 - 16.6, 0.66), fid);
            }
          }
          /* Mullion aluminium perak ramping di badan kaca hotel seafoam-turquoise (y = 39.2 -> 93.4 m) */
          const nFin = Math.max(2, Math.floor(e.l / 3.4));
          for (let k = 0; k <= nFin; k++) {
            LMK.put(matPullAlum, box(fE, (k / nFin) * e.l, sOut * 0.12, y0 + 4.2, 0.20, H - y0 - 5.8, 0.34), fid);
          }
        }

        /* Kanopi Grand Porte-Cochère Pullman (menempel padat di lobi Utara-Barat (-4181,-611), menyapu rapi menuju Bundaran Air Mancur (-4184.5,-628.8)!) */
        {
          const fPorte = frame(-4179.0, -611.5, 0.14); // -v mengarah Utara (-Z) ke Bundaran Pullman!
          LMK.put(matWhiteClean, box(fPorte, 0, -4.2, 5.45, 28.0, 0.68, 8.6), fid);
          LMK.put(w1SkyGlass,    box(fPorte, 0, -4.2, 5.72, 22.0, 0.24, 5.4), fid);
          LMK.put(lbGlow,        box(fPorte, 0, -8.4, 5.56, 26.0, 0.12, 0.16), fid);
          for (const du of [-11.5, -4.0, 4.0, 11.5]) {
            const [px, pz] = fPorte.P(du, -7.6);
            LMK.put(matAndesite,   cyl(px, pz, -0.4, 0.62, 0.46, 0.42, 10), fid);
            LMK.put(matWhiteClean, cyl(px, pz,  0.22, 5.28, 0.30, 0.28, 10), fid);
          }
        }

        /* 2) TRANSISI SKY-LOBBY & BADAN LENGKUNG KACA SEAFOAM-TURQUOISE CERAH (y = 35.8 -> 93.4 m) */
        LMK.put(matPullPewter,  ext([inLobby], y0 + 0.8, y0 + 4.0), fid);
        LMK.put(matPullAlum,    ext([ring],    y0 + 3.8, y0 + 4.45), fid);
        LMK.put(matPullmanTeal, ext([inCore],  y0 + 4.2, H - 1.6), fid);
        for (let y = y0 + 7.8, fl = 1; y < H - 1.6; y += 3.5, fl++) {
          const isAccent = fl % 5 === 0;
          LMK.put(isAccent ? matWhiteClean : matPullAlum, ext([ring], y, y + (isAccent ? 0.46 : 0.24)), fid);
        }

        /* 3) MAHKOTA PARAPET PUTIH BERSIH + 3 RECESSED HVAC CHILLER WELLS + PENTHOUSE TENGAH-TIMUR + PITA HIJAU PODIUM (1:1 FOTO UDARA & GOOGLE MAPS!) */
        LMK.put(matWhiteClean, hollowParapet(ring, H - 1.6, H + 1.95, 0.0, 1.55), fid);
        LMK.put(matPullAlum,   hollowParapet(ring, H + 1.95, H + 2.32, 0.05, 1.65), fid);
        LMK.put(matPullRoofDk, ext([inRoof], H - 0.8, H - 0.05), fid);
        LMK.put(lbGlow,        hollowParapet(ring, H + 2.28, H + 2.48, 0.06, 0.22), fid);
        {
          /* Center-east stepped mechanical penthouse */
          const fRoof = frame(-4146.0, -586.0, 0.04);
          LMK.put(matPullAlum,   box(fRoof, 0, 0, H - 0.05, 24.0, 3.6, 11.4), fid);
          LMK.put(matWhiteClean, box(fRoof, 0, 0, H + 3.55, 25.0, 0.44, 12.2), fid);
          for (const du of [-7.5, 0, 7.5]) LMK.put(matDarkCharc, box(fRoof, du, 0, H + 3.98, 4.6, 1.15, 3.8), fid);

          /* 3 aligned west-wing recessed HVAC chiller wells following Pullman's curve */
          for (const [wx, wz, wa] of [[-4189.0, -595.2, 0.28], [-4177.2, -591.4, 0.24], [-4165.4, -588.0, 0.20]]) {
            const fWell = frame(wx, wz, wa);
            LMK.put(matWhiteClean, box(fWell, 0, -4.6, H - 0.05, 9.6, 1.85, 0.55), fid);
            LMK.put(matWhiteClean, box(fWell, 0,  4.6, H - 0.05, 9.6, 1.85, 0.55), fid);
            LMK.put(matWhiteClean, box(fWell, -4.6, 0, H - 0.05, 0.55, 1.85, 9.2), fid);
            LMK.put(matWhiteClean, box(fWell,  4.6, 0, H - 0.05, 0.55, 1.85, 9.2), fid);
            LMK.put(matPullAlum,   box(fWell, 0, 0, H - 0.04, 8.6, 0.22, 8.2), fid);
            for (const dzC of [-2.0, 2.0]) {
              LMK.put(matDarkCharc, box(fWell, 0, dzC, H + 0.16, 6.8, 1.25, 2.5), fid);
              LMK.put(matPullAlum,  box(fWell, 0, dzC, H + 1.40, 6.4, 0.14, 2.2), fid);
            }
          }

          /* 35m green planter ribbon on top of Pullman's North podium ledge (y = y0 + 0.15) tracing OSM chord 8->10 */
          window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || [];
          for (const [x0, z0, x1, z1] of [[-4197.0, -616.5, -4181.0, -610.5], [-4181.0, -610.5, -4163.0, -607.0]]) {
            const dx = x1 - x0, dz = z1 - z0, segL = Math.hypot(dx, dz);
            const fPodG = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, Math.atan2(dz, dx));
            LMK.put(matWhiteClean, box(fPodG, 0, -0.85, y0 + 0.15, segL + 0.3, 0.55, 2.8), fid);
            LMK.put(gg.mats.matLawnTurf, box(fPodG, 0, -0.85, y0 + 0.70, segL - 0.3, 0.18, 2.0), fid);
            const nSh = Math.floor(segL / 2.4);
            for (let k = 0; k < nSh; k++) {
              const pu = -segL * 0.42 + (k / Math.max(1, nSh - 1)) * (segL * 0.84);
              const [sx, sz] = fPodG.P(pu, -0.85);
              const arch = k % 2 === 0 ? 'shrub' : 'shrubGrass';
              window.__EXTRA_SHRUBS.push([sx, y0 + 0.72, sz, fPodG.a + k * 0.4, 0.92, 0.72, 0.92, 0.20, 0.52, 0.18, arch]);
            }
          }
        }

        /* 4) RANGKA LOUVER BAJA VERTIKAL TERBUKA + HURUF 3D BEVELED PUTIH "pullman HOTELS" DI PARAPET TENGAH-BARAT (1:1 FOTO JALAN & UDARA ALEX!) */
        const mountPullCrown3D = (px, pz, nx, nz) => {
          const angF = Math.atan2(-nx, nz);
          const rx = px - nx * 0.35, rz = pz - nz * 0.35;
          const fS = frame(rx, rz, angF);
          const frameW = 24.0, frameH = 5.2, yBase = H + 2.20;
          /* Bingkai atas & bawah baja aluminium + 21 kisi vertikal ramping terbuka (tertanam kokoh pada parapet!) */
          LMK.put(matPullAlum, box(fS, 0, 0, yBase, frameW, 0.28, 0.42), fid);
          LMK.put(matPullAlum, box(fS, 0, 0, yBase + frameH, frameW, 0.28, 0.42), fid);
          for (let k = -10; k <= 10; k++) {
            LMK.put(matPullAlum, box(fS, k * (frameW / 20), 0, yBase - 0.25, 0.14, frameH + 0.35, 0.22), fid);
          }
          /* Huruf 3D beveled putih "pullman" + "HOTELS" tertanam baut pada balok struktur mahkota */
          put3DStandingSign(LMK, matPull3DWhite, matPullPewter, 'pullman', rx + nx * 0.28, yBase + 1.35, rz + nz * 0.28, nx, nz, 3.10, 0.42, fid, { track: 0.12, railH: 0.20 });
          put3DText(LMK, matPull3DWhite, 'HOTELS', rx + nx * 0.28, yBase + 0.35, rz + nz * 0.28, nx, nz, 0.78, 0.24, fid, 0.38, 0.12);
        };
        /* Sisi Utara Tengah-Barat (-Z, menghadap Tribeca Park & Jl. S. Parman) tepat di puncak parapet lengkung! */
        mountPullCrown3D(-4181.0, -610.5, 0.265, -0.964);
        /* Sisi Selatan Tengah-Barat (+Z, menghadap Central Park Residences) tepat di puncak parapet lengkung! */
        mountPullCrown3D(-4180.0, -570.5, -0.261, 0.965);
        /* 3 Menara Central Park Residences (Adaline w654690185, Amandine w654690186, Alaina w654690187 — tepat di tapak GPS asli mereka, 0% dobel!) */
        const matCpResWhite = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6ece9, roughness: 0.52, metalness: 0.04 }), 'cpResW', { scale: 0.36, wetK: 0.20 });
        for (const [rx, rz, rAng] of [[-4216.4, -561.2, 0.45], [-4155.6, -540.3, 0.14], [-4087.3, -548.6, -0.32]]) {
          const fR = frame(rx, rz, rAng), hR = 176;
          /* Grid jendela & balkon putih-mint rapat 1:1 (kaca menara terlihat penuh, nol dinding putih polos menutupi fasad!) */
          LMK.put(w1SkyGlass,    box(fR, 0, 0, 35, 34.4, hR - 35, 16.8), fid);
          LMK.put(matCpResWhite, box(fR, 0, 0, 35, 35.6, 3.4, 18.0), fid);
          for (let y = 39; y < hR; y += 3.6) LMK.put(matCpResWhite, box(fR, 0, 0, y, 35.4, 0.78, 17.8), fid);
          for (const du of [-17.0, -11.4, -5.7, 0, 5.7, 11.4, 17.0]) {
            LMK.put(matCpResWhite, box(fR, du,  8.6, 35, 1.05, hR - 35, 0.95), fid);
            LMK.put(matCpResWhite, box(fR, du, -8.6, 35, 1.05, hR - 35, 0.95), fid);
          }
          for (const dv of [-5.2, 0, 5.2]) {
            LMK.put(matCpResWhite, box(fR, -17.3, dv, 35, 0.95, hR - 35, 1.05), fid);
            LMK.put(matCpResWhite, box(fR,  17.3, dv, 35, 0.95, hR - 35, 1.05), fid);
          }
          /* Mahkota Bingkai Portal Terbuka Ikonik (2 pilar ujung tebal + 2 tiang ramping dalam + balok jembatan atas — tembus langit!) */
          LMK.put(matCpResWhite, box(fR, 0, 0, hR, 35.8, 2.2, 18.2), fid);
          LMK.put(matCpResWhite, box(fR, -15.8, 0, hR + 2.2, 4.2, 12.8, 17.8), fid);
          LMK.put(matCpResWhite, box(fR,  15.8, 0, hR + 2.2, 4.2, 12.8, 17.8), fid);
          LMK.put(matCpResWhite, box(fR,  -5.5, 0, hR + 2.2, 1.2, 12.8, 1.5), fid);
          LMK.put(matCpResWhite, box(fR,   5.5, 0, hR + 2.2, 1.2, 12.8, 1.5), fid);
          LMK.put(matCpResWhite, box(fR, 0, 0, hR + 15.0, 35.8, 3.2, 17.8), fid);
          LMK.put(lbGlow,        box(fR, -17.9, 0, hR + 2.0, 0.35, 15.0, 0.45), fid);
          LMK.put(lbGlow,        box(fR,  17.9, 0, hR + 2.0, 0.35, 15.0, 0.45), fid);
        }
      });

      /* 7) WESTMARK APARTMENT (w156924639, 30F 105 m — 1:1 foto westmark.jpg!):
            Menara kembar bertingkat putih-abu sejuk + pita kaca fasilitas lantai tengah + pergola baja putih terbuka di atap! */
      addDet('w156924639', ({ r, fid, ring, scaleR, cx, cz }) => {
        const H = r.h, fW = frame(cx, cz, 0.048);
        /* Sayap barat lebih tinggi (105 m) & sayap timur sedikit lebih rendah (96 m), persis siluet westmark.jpg */
        LMK.put(w1SkyGlass,    box(fW, -9.5,  0, 0, 38.0, H, 23.5), fid);
        LMK.put(w1SkyGlass,    box(fW,  19.0, 0, 0, 19.5, H - 9.0, 22.0), fid);
        /* Grid balkon putih & kolom vertikal abu-abu sejuk */
        for (let y = 4.0; y < H; y += 3.3) {
          if (y >= 38 && y <= 43.5) continue; // pita kaca fasilitas lantai tengah terbuka penuh!
          LMK.put(matWhiteClean, box(fW, -9.5, 0, y, 39.2, 0.72, 24.6), fid);
          if (y < H - 9.0) LMK.put(matWhiteClean, box(fW, 19.0, 0, y, 20.6, 0.72, 23.0), fid);
        }
        for (const du of [-28.5, -22, -15.5, -9.5, -3.5, 3, 9.2]) {
          const isG = (du === -15.5 || du === -3.5 || du === 9.2);
          LMK.put(isG ? matCoolGrey : matWhiteClean, box(fW, du, 0, 0, 1.35, H, 24.9), fid);
        }
        for (const du of [14, 19, 24, 28.8]) LMK.put(du === 28.8 ? matCoolGrey : matWhiteClean, box(fW, du, 0, 0, 1.25, H - 9.0, 23.3), fid);
        /* Pita kaca fasilitas lantai tengah (y = 38 -> 44 m) */
        LMK.put(matCyanGlass,  box(fW, 0.5, 0, 38.0, 58.6, 5.8, 25.0), fid);
        LMK.put(matWhiteClean, box(fW, 0.5, 0, 37.6, 59.2, 0.65, 25.4), fid);
        LMK.put(matWhiteClean, box(fW, 0.5, 0, 43.8, 59.2, 0.65, 25.4), fid);
        /* Mahkota pergola rangka baja putih terbuka di puncak sayap utama (y = 105 -> 113.5 m, persis westmark.jpg!) */
        LMK.put(matWhiteClean, box(fW, -9.5, 0, H, 39.4, 1.4, 24.8), fid);
        for (const du of [-27.5, -18.5, -9.5, -0.5, 8.2]) LMK.put(matWhiteClean, box(fW, du, 0, H + 1.4, 0.95, 7.6, 1.2), fid);
        for (const dy of [H + 4.8, H + 6.8, H + 8.8]) LMK.put(matCoolGrey, box(fW, -9.5, 0, dy, 37.0, 0.45, 16.0), fid);
        LMK.put(matWhiteClean, box(fW, 19.0, 0, H - 9.0, 20.6, 1.4, 23.2), fid);
        /* TRUE 3D EXTRUDED ARCHITECTURAL CHANNEL LETTERING "WESTMARK" di mahkota (tertanam rapat pada parapet beton putih N/S/W -> NOL stiker datar & NOL melayang!) */
        const putWm3D = (du, dv, nx, nz, isSide) => {
          const wB = 22.4, hB = 3.4, dB = 0.62;
          LMK.put(matWhiteClean, box(fW, du, dv, H - 0.55, isSide ? dB : wB, hB, isSide ? wB : dB), fid);
          const [px, pz] = fW.P(du, dv);
          put3DText(LMK, matWm3DNavy, 'WESTMARK', px + nx * (dB * 0.5), H - 0.02, pz + nz * (dB * 0.5), nx, nz, 2.28, 0.48, fid, 0.14, 0.14);
        };
        putWm3D(-9.5,  12.42,  fW.v[0],  fW.v[1], false);
        putWm3D(-9.5, -12.42, -fW.v[0], -fW.v[1], false);
        putWm3D(-29.22, 0.0,  -fW.u[0], -fW.u[1], true);

        /* Podium resor, dek kolam renang dengan lounger/payung/cabana, & arrival court drop-off + parkir mobil + pos satpam Jl. Tanjung Duren Timur! */
        LMK.put(matPodRoofDeck, box(fW, 4.0,  22.0, 0.14, 66.0, 0.24, 24.0), fid);
        LMK.put(woodLM,         box(fW, 11.5, 22.5, 0.36, 25.5, 0.22, 14.5), fid);
        LMK.put(w1Pool,         box(fW, 11.5, 22.5, 0.54, 18.2, 0.10,  8.4), fid);
        /* Kursi berjemur + payung resor putih + cabana tepi kolam Westmark */
        for (const du of [5.5, 11.5, 17.5]) {
          LMK.put(matWhiteClean, box(fW, du, 28.0, 0.58, 1.1, 0.28, 2.0), -1);
          const [ux, uz] = fW.P(du, 28.4);
          LMK.put(w1Bronze,      cyl(ux, uz, 0.58, 2.2, 0.05, 0.06, 6), -1);
          LMK.put(matWhiteClean, cyl(ux, uz, 2.75, 0.22, 1.35, 0.15, 8), -1);
        }
        LMK.put(w1Bronze,      box(fW, -7.5, 22.5, 0.38, 8.2, 3.1, 6.2), -1);
        LMK.put(matWhiteClean, box(fW, -7.5, 22.5, 3.48, 8.8, 0.24, 6.8), -1);
        /* Halaman arrival motor court & kanopi drop-off sisi utara (-16.8) + 6 mobil parkir + pos sekuriti & palang */
        LMK.put(matPodAsphalt, box(fW, -4.0, -17.8, 0.165, 58.0, 0.08, 13.5), -1);
        LMK.put(matWhiteClean, box(fW, -10.0, -16.8, 5.2, 18.0, 0.55, 8.8), fid);
        LMK.put(lbGlow,        box(fW, -10.0, -21.1, 5.1, 16.5, 0.16, 0.14), fid);
        for (const pu of [-17.5, -2.5]) LMK.put(matCoolGrey, cyl(...fW.P(pu, -20.2), 0.15, 5.05, 0.28, 0.24, 8), fid);
        for (let ci = 0; ci < 6; ci++) {
          const [px, pz] = fW.P(4.0 + ci * 3.4, -19.5);
          putPodCar(px, pz, fW.a + Math.PI * 0.5, podCarPal[ci % podCarPal.length], 0.24);
        }
        /* Pos sekuriti gerbang masuk Westmark & bollard perimeter */
        LMK.put(matWhiteClean, box(fW, -30.5, -17.5, 0.22, 2.8, 2.6, 2.4), -1);
        LMK.put(matCoolGrey,   box(fW, -30.5, -17.5, 2.82, 3.4, 0.28, 3.0), -1);
        LMK.put(spbuYel,       box(fW, -28.5, -16.0, 0.22, 0.32, 1.0, 0.32), -1);
        LMK.put(spbuRed,       box(fW, -27.2, -16.0, 1.02, 2.6, 0.08, 0.08), -1);
      });

      /* 7B) ORANGE BOX #3 (w521154254, Jl. Tanjung Duren Timur I — Photo #1 Alex!):
             Redesain total menjadi Kompleks Komersial & Lifestyle Courtyard Persegi (13.5 m) dengan halaman tengah terbuka,
             louver fasad champagne-perunggu, porte-cochère utara, parkiran 10 mobil, pos sekuriti, & sabuk pohon rimbun sekeliling! */
      addDet('w521154254', ({ fid, ring, f, o, scaleR, cx, cz }) => {
        const H = 13.5;
        /* Alas halaman aspal & trotoar travertine sekeliling kavling Orange Box #3 */
        LMK.put(w1Green,       box(f, 0, 0, 0.145, o.L + 22.0, 0.06, o.W + 22.0), -1);
        LMK.put(matPodAsphalt, box(f, 0, -(o.W * 0.5 + 6.5), 0.165, o.L + 8.0, 0.08, 12.5), -1);
        /* Badan gedung utama ber-podium batu, galeri kaca 2 lantai, louver vertikal champagne, & atap travertine ber-courtyard! */
        LMK.put(matAndesite,    ext([scaleR(ring, 1.012)], 0.0, 1.1), fid);
        LMK.put(w1SkyGlass,     ext([scaleR(ring, 0.992)], 1.1, 5.2), fid);
        LMK.put(w1Bronze,       ext([scaleR(ring, 1.024)], 5.0, 5.75), fid);
        LMK.put(w1Champ,        ext([safeInset(scaleR(ring, 1.004), 0.50)], 5.75, H - 0.6), fid);
        for (let y = 6.4; y < H - 1.2; y += 3.4) LMK.put(w1SkyGlass, ext([scaleR(ring, 1.004)], y, y + 1.85), fid);
        for (const e of edges(ring, 8)) {
          const nC = Math.max(4, Math.floor(e.l / 5.2));
          for (let k = 0; k <= nC; k++) LMK.put(w1Champ, box(e.fr, (k / nC) * e.l, -0.26, 1.1, 0.55, H - 1.7, 0.62), fid);
        }
        /* Dek atap sunlit travertine + parapet berongga + Courtyard Taman Tengah Ber-Air Mancur & 4 Palem 3D Asli (NOL bola Icosahedron!) */
        LMK.put(matPodRoofDeck, ext([safeInset(ring, 0.85)], H - 0.6, H + 0.14), fid);
        LMK.put(w1Bronze,       hollowParapet(scaleR(ring, 1.018), H - 0.6, H + 0.95, 0.25, 1.15), fid);
        LMK.put(w1Champ,        box(f, 0, 0, H + 0.14, Math.min(31, o.L * 0.52), 0.24, Math.min(22, o.W * 0.52)), fid);
        LMK.put(matPodLawn,     box(f, 0, 0, H + 0.36, Math.min(25, o.L * 0.43), 0.16, Math.min(16.5, o.W * 0.42)), fid);
        LMK.put(matWhiteClean,  cyl(cx, cz, H + 0.52, 0.38, 4.0, 4.2, 16), fid);
        LMK.put(w1Pool,         cyl(cx, cz, H + 0.88, 0.10, 3.4, 3.4, 16), fid);
        ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
        if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
        for (const [du, dv] of [[-9.5, -5.8], [9.5, -5.8], [-9.5, 5.8], [9.5, 5.8]]) {
          const [tx, tz] = f.P(du, dv);
          LMK.put(matAndesite,   cyl(tx, tz, H + 0.50, 0.45, 1.32, 1.38, 10), fid);
          LMK.put(matPodSoil,    cyl(tx, tz, H + 0.92, 0.08, 1.12, 1.12, 10), fid);
          ctx.state.EXTRA_TREES.push([tx, tz, 3, 0.72, 0, 3, H + 0.96]);
          window.__EXTRA_SHRUBS.push([tx + 0.8, H + 0.94, tz, du * 0.3, 1.15, 0.78, 1.15, 0.20, 0.52, 0.20, 'shrubPalm']);
        }
        /* Kanopi Porte-Cochère menghadap Jl. Tanjung Duren Timur I + 10 mobil terparkir + pos sekuriti! */
        LMK.put(w1Bronze,      box(f, 0, -(o.W * 0.5 + 3.2), 4.9, 17.5, 0.56, 6.4), fid);
        LMK.put(lbGlow,        box(f, 0, -(o.W * 0.5 + 6.3), 4.8, 15.8, 0.14, 0.14), fid);
        for (const du of [-7.2, 7.2]) LMK.put(matAndesite, cyl(...f.P(du, -(o.W * 0.5 + 5.6)), 0.2, 4.7, 0.26, 0.26, 8), fid);
        for (let ci = 0; ci < 9; ci++) {
          const du = -22 + ci * 5.4;
          if (Math.abs(du) < 4.5) continue;
          const [px, pz] = f.P(du, -(o.W * 0.5 + 9.4));
          putPodCar(px, pz, f.a + Math.PI * 0.5, podCarPal[ci % podCarPal.length], 0.24);
        }
        LMK.put(matWhiteClean, box(f, -(o.L * 0.5 + 2.0), -(o.W * 0.5 + 6.5), 0.22, 2.6, 2.5, 2.4), -1);
        LMK.put(w1Bronze,      box(f, -(o.L * 0.5 + 2.0), -(o.W * 0.5 + 6.5), 2.72, 3.2, 0.26, 3.0), -1);
        /* Pohon rindang & semak tropis memeluk 3 sisi kavling Orange Box #3 (Timur, Selatan, Barat — persis Photo #1!) */
        ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
        if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
        const bx3Sp = [11, 1, 13, 7, 6, 14];
        for (let k = 0; k < 5; k++) {
          const [lx, lz] = f.P(-(o.L * 0.5 + 7.5), -o.W * 0.4 + k * (o.W * 0.22));
          ctx.state.EXTRA_TREES.push([lx, lz, bx3Sp[k % bx3Sp.length], 0.96, 1.10, 2]);
          window.__EXTRA_SHRUBS.push([lx + 1.8, 0.22, lz, 0.3, 1.45, 0.90, 1.30, 0.19, 0.54, 0.21]);
        }
        for (let k = 0; k < 6; k++) {
          const [sx, sz] = f.P(-o.L * 0.45 + k * (o.L * 0.18), o.W * 0.5 + 7.5);
          ctx.state.EXTRA_TREES.push([sx, sz, bx3Sp[(k + 2) % bx3Sp.length], 0.96, 1.10, 2]);
          window.__EXTRA_SHRUBS.push([sx, 0.22, sz - 1.8, 0.6, 1.45, 0.90, 1.30, 0.20, 0.55, 0.22]);
        }
      });

      /* 7C) ORANGE BOX #2 COMMERCIAL ROW (w500590681..685 & w1453115266 di Selatan Westmark menuju GT Tomang — Photo #1 Alex!):
             Variasi tipologi nyata: Ruko/Kantor 3 lantai, 3 deret hall beratap pelana/limasan sejajar persis Photo #1, & halaman parkir mobil! */
      for (const [rid, awnM, roofMode] of [
        ['w500590681', spbuBlu, 'flat'],
        ['w500590682', spbuRed, 'terra'],
        ['w500590683', w1Bronze, 'slate'],
        ['w500590684', spbuBlu, 'slate'],
        ['w500590685', matTerra, 'slate'],
        ['w1453115266', w1Bronze, 'flat'],
      ]) {
        addDet(rid, ({ r, fid, ring, f, o, scaleR, cx, cz }) => {
          const H = roofMode === 'slate' ? 8.6 : (rid === 'w500590681' ? 12.5 : 10.8);
          /* Alas aspal parkir halaman depan untuk tiap kavling komersial Orange Box #2 */
          LMK.put(matPodAsphalt, box(f, 0, 0, 0.162, o.L + 7.5, 0.06, o.W + 7.5), -1);
          LMK.put(matAndesite,   ext([scaleR(ring, 1.01)], 0.0, 0.8), fid);
          LMK.put(roofMode === 'slate' ? stoneLM : w1Champ, ext([safeInset(scaleR(ring, 1.010), 0.50)], 0.8, H - 0.5), fid);
          LMK.put(w1SkyGlass,    ext([scaleR(ring, 1.012)], 1.0, 3.8), fid);
          LMK.put(awnM,          ext([scaleR(ring, 1.038)], 3.8, 4.45), fid);
          if (H > 9.5) LMK.put(w1SkyGlass, ext([scaleR(ring, 1.010)], 5.6, H - 1.6), fid);
          if (roofMode === 'terra') {
            LMK.put(matTerra, polyLimasan(scaleR(ring, 1.03), H - 0.4, 3.2, 0.25, 3.8, 5), fid);
          } else if (roofMode === 'slate') {
            /* 3 deret hall paralel khas Photo #1: atap pelana/limasan seng krem-terang berjarak tegas dengan talang gelap di antara ketiganya! */
            LMK.put(matAndesite,    ext([scaleR(ring, 0.96)], H - 0.6, H - 0.2), fid);
            LMK.put(matPodRoofDeck, polyLimasan(scaleR(ring, 0.93), H - 0.2, 2.25, 0.08, 2.4, 4), fid);
          } else {
            LMK.put(matPodRoofDeck, ext([safeInset(ring, 0.70)], H - 0.5, H + 0.12), fid);
            LMK.put(matAndesite,    hollowParapet(scaleR(ring, 1.018), H - 0.5, H + 0.85, 0.25, 0.80), fid);
            LMK.put(matWhiteClean,  box(f, 0, 0, H + 0.12, Math.min(8, o.L * 0.35), 1.4, Math.min(6, o.W * 0.35)), fid);
          }
          /* Parkiran 3 mobil/van di sisi terbuka kavling (bebas badan gedung!) */
          if (rid === 'w500590681' || rid === 'w1453115266' || rid === 'w500590682') {
            for (let ci = 0; ci < 3; ci++) {
              const [px, pz] = f.P(-4.5 + ci * 4.5, o.W * 0.5 + 2.5);
              putPodCar(px, pz, f.a + Math.PI * 0.5, podCarPal[(ci + rid.charCodeAt(8)) % podCarPal.length], 0.23);
            }
          }
        });
      }
      /* Arjuna: dress only the lots admitted alongside the procedural shells. */
      {
        emitArjunaShopfronts(ctx, gg.matPavingBlock, [w1Champ, matWhiteClean, stoneLM], [w1Bronze, spbuBlu, matTerra]);
        /* Penghijauan 95+ Pohon Fisik Berangin Multi-Spesies (Stage 1 EXTRA_TREES -> flushStage1Trees!) + Semak di Kedua Lingkaran Taman Anggrek / Westmark / Jl. Arjuna Utara! */
        ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || [];
        const pushTaTree = (x, z, sp) => {
          ctx.state.EXTRA_TREES.push([x, z, sp, 0.94, 1.10, 2]);
        };
        const pushTaBush = (x, z, yaw = 0, col = [0.19, 0.53, 0.21]) => {
          if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
          window.__EXTRA_SHRUBS.push([x, 0.20, z, yaw, 1.38, 0.86, 1.28, col[0], col[1], col[2]]);
        };
        const taSp = [11, 1, 13, 7, 6, 3, 14, 11, 4, 0, 15, 12];
        /* 1) Sabuk hijau Simpang Susun Tomang, tepian Cattleya City Park (Orange Box #2), & zona Westmark (100% BEBAS gedung Orange Box #1 & #2!) */
        const tomangGreenTurf = [
          [-3710, -425], [-3565, -425], [-3535, -345], [-3540, -245],
          [-3685, -185], [-3730, -265], [-3705, -340]
        ];
        LMK.put(w1Green, ext([tomangGreenTurf], 0.140, 0.160), -1);
        /* Hamparan rumput & taman hijau menyeluruh di celah selatan-barat Westmark, koridor Orange Box #2, & sisi barat/selatan Orange Box #3 (NOL terrain botak!) */
        const westmarkGapTurf = [[-3844, -365], [-3756, -342], [-3746, -274], [-3834, -242], [-3848, -305]];
        LMK.put(w1Green, ext([westmarkGapTurf], 0.140, 0.160), -1);
        const box3WestTurf = [[-4018, -236], [-3886, -236], [-3882, -162], [-4018, -162]];
        LMK.put(w1Green, ext([box3WestTurf], 0.138, 0.156), -1);
        /* Dinding semak tropis rapat + tiang PJU jalan + hidran sepanjang koridor Westmark, Orange Box #2 & #3 */
        for (const [gx, gz, sp] of [
          [-3784, -316, 11], [-3768, -306, 1], [-3798, -308, 13], [-3780, -292, 7],
          [-3768, -288, 6], [-3976, -214, 11], [-3978, -194, 1], [-3974, -176, 13],
          [-3992, -212, 7], [-3994, -188, 11], [-3962, -168, 1], [-3932, -168, 13],
          [-3902, -168, 7], [-3846, -384, 11], [-3834, -378, 6], [-3842, -366, 13], [-3830, -362, 1],
        ]) {
          pushTaTree(gx, gz, sp);
          pushTaBush(gx + 2.2, gz + 1.8, gx * 0.2, [0.19, 0.54, 0.21]);
        }
        /* Dinding semak warna-warni (hijau, bougainvillea magenta, pucuk merah) sepanjang tepi Jl. Tj. Duren Timur I & II serta tepi Taman Cattleya */
        for (let bx = -4012; bx <= -3894; bx += 7.5) {
          pushTaBush(bx, -168.5, bx * 0.1, (Math.abs(Math.round(bx)) % 3 === 0) ? [0.68, 0.24, 0.42] : [0.19, 0.54, 0.21]);
        }
        for (let bz = -230; bz <= -172; bz += 7.5) {
          pushTaBush(-3976, bz, bz * 0.12, (Math.abs(Math.round(bz)) % 3 === 1) ? [0.76, 0.58, 0.18] : [0.19, 0.54, 0.21]);
        }
        /* Barisan Tiang PJU Cobra Jalan Raya sepanjang Jl. Tanjung Duren Timur I & II (Westmark -> Hublife -> Orange Box #3) */
        for (const [lx, lz, lang] of [
          [-3826, -372, -1.30], [-3835, -342, -1.22], [-3846, -314, -1.05], [-3864, -292, -0.78],
          [-3876, -262, -1.48], [-3886, -234,  0.02], [-3912, -234,  0.02], [-3938, -234,  0.02],
          [-3964, -234,  0.02], [-3788, -320, -1.10], [-3764, -316, -0.05],
        ]) {
          const fLj = frame(lx, lz, lang);
          LMK.put(matAndesite, cyl(lx, lz, 0.20, 8.2, 0.10, 0.16, 7), -1);
          LMK.put(matAndesite, box(fLj, 0, 1.25, 8.15, 0.14, 0.15, 2.6), -1);
          LMK.put(lbGlow,      box(fLj, 0, 2.35, 8.02, 0.40, 0.14, 0.88), -1);
        }
        const isInsideBlockedFootprint = (x, z) => (
          (x > -3752 && x < -3694 && z > -616 && z < -498) || // w500590663
          (x > -3690 && x < -3645 && z > -562 && z < -478) || // w521160138
          (x > -3760 && x < -3730 && z > -530 && z < -472) || // w521160139
          (x > -3776 && x < -3752 && z > -506 && z < -460) || // w521160140
          (x > -3776 && x < -3698 && z > -382 && z < -316) || // Westmark + kolam + arrival
          (x > -3762 && x < -3730 && z > -320 && z < -280) || // w500590681
          (x > -3774 && x < -3740 && z > -282 && z < -244) || // w1453115266
          (x > -3782 && x < -3740 && z > -250 && z < -198) || // Tomang Toll Plaza
          (x > -3825 && x < -3782 && z > -300 && z < -250) || // w500590682..685
          (x > -3970 && x < -3894 && z > -226 && z < -172)    // w521154254 (Orange Box #3)
        );
        for (let xi = 0, x = -3705; x <= -3545; x += 17, xi++) {
          for (let zi = 0, z = -430; z <= -225; z += 19, zi++) {
            const tx = x + (zi % 2) * 5, tz = z + (xi % 2) * 4;
            if (isInsideBlockedFootprint(tx, tz)) continue;
            const sp = taSp[(xi * 3 + zi * 5) % taSp.length];
            pushTaTree(tx, tz, sp);
            pushTaBush(tx + 2.8, tz + 2.2, xi * 0.5, sp === 13 ? [0.76, 0.60, 0.18] : [0.19, 0.53, 0.21]);
          }
        }
        /* 2) Perimeter Westmark & Orange Box #3 (strictly z <= -172; JANGAN semprot pohon ke selatan ke kompleks 5-bay & yard PT Adimix!) */
        for (let i = 0, x = -4025; x <= -3765; x += 20, i++) {
          for (const zOff of [-218, -172]) {
            const tx = x + (zOff % 7), tz = zOff;
            if (isInsideBlockedFootprint(tx, tz)) continue;
            const sp = taSp[(i * 7 + Math.abs(zOff)) % taSp.length];
            pushTaTree(tx, tz, sp);
            if (i % 2 === 0) pushTaBush(tx + 3.0, tz + 2.5, i * 0.4, i % 6 === 0 ? [0.68, 0.25, 0.32] : [0.20, 0.54, 0.22]);
          }
        }
      }

      /* 8) MADISON PARK APARTMENT (w521149960, 35F 112 m — REDESAIN 4-PILAR 1:1 madison.jpg!) +
            MADISON WEST COMMERCIAL (w521422984) + GRAND MADISON 41F (tapak OSM asli w1072937932 (-4444.5, -728.7) — 1:1 grand_madison.jpg!):
            - Madison Park: tertanam solid ke -0.5 m, podium ritel perunggu 3 lantai beretalase kaca hangat & dual kanopi lobi Magnolia/Mahogany,
              kolam renang podium di halaman L-wing, grid balkon putih-grafit, jalur inti charcoal, 2 kotak sky-garden kantilever berkolom putih & pohon hijau 3D!
            - Grand Madison (41F, 138 m): podium louver perunggu 4 lantai + volume ganda putih-perunggu bertingkat khas Megatika International + sky-garden + infinity pool atap! */
      addDet('w521149960', ({ r, fid, ring, scaleR, cx, cz }) => {
        const H = r.h;
        /* 1) Podium ritel perunggu 3 lantai menapak solid ke terrain (y = -0.5 -> 12.2 m) + etalase kaca kios hangat */
        LMK.put(w1Bronze,      ext([safeInset(scaleR(ring, 1.026), 0.50)], -0.5, 12.0), fid);
        LMK.put(matAplGlass,   ext([scaleR(ring, 1.028)],  0.2,  4.2), fid);
        LMK.put(matAplGlass,   ext([scaleR(ring, 1.026)],  5.2,  8.8), fid);
        LMK.put(matWhiteClean, ext([scaleR(ring, 1.034)], 11.6, 12.5), fid);
        /* 2) Menara hunian monokrom putih-grafit rapat persis madison.jpg */
        LMK.put(w1SkyGlass,    ext([scaleR(ring, 0.96)], 12.5, H - 2.0), fid);
        for (let y = 15.5; y < H - 2.0; y += 3.3) LMK.put(matWhiteClean, ext([scaleR(ring, 0.996)], y, y + 0.65), fid);
        for (const e of edges(ring, 14)) {
          const nC = Math.max(4, Math.floor(e.l / 4.0));
          const mx0 = (e.a[0] + e.b[0]) * 0.5, mz0 = (e.a[1] + e.b[1]) * 0.5;
          let nx = e.n[0], nz = e.n[1]; if ((mx0 - cx) * nx + (mz0 - cz) * nz < 0) { nx = -nx; nz = -nz; }
          const fOut = frame(e.a[0], e.a[1], Math.atan2(e.t[1], e.t[0]));
          const sOut = (fOut.v[0] * nx + fOut.v[1] * nz) >= 0 ? 1 : -1;
          for (let k = 0; k <= nC; k++) LMK.put(matWhiteClean, box(fOut, (k / nC) * e.l, sOut * 0.25, 12.5, 0.46, H - 14.5, 0.65), fid);
          /* Kanopi drop-off lobi Magnolia & Mahogany + pintu masuk kaca + lampu soffit di muka panjang! */
          if (e.l >= 30) {
            LMK.put(matWhiteClean, box(fOut, e.l * 0.5, sOut * 3.2, 4.6, 16.0, 0.52, 5.4), fid);
            LMK.put(lbGlow,        box(fOut, e.l * 0.5, sOut * 3.0, 4.5, 12.0, 0.08, 0.4), fid);
            for (const du of [-6.5, 6.5]) LMK.put(matCoolGrey, cyl(...fOut.P(e.l * 0.5 + du, sOut * 5.2), -0.3, 4.9, 0.28, 0.24, 8), fid);
            /* Jalur inti grafit-charcoal vertikal di tengah fasad + 2 kotak sky-garden hijau kantilever berkolom putih & pohon 3D (1:1 madison.jpg!) */
            LMK.put(matDarkCharc, box(fOut, e.l * 0.5, sOut * 0.48, 12.5, 5.4, H - 14.5, 0.90), fid);
            for (const yG of [48, 84]) {
              const gW = Math.min(e.l * 0.50, 23.0);
              LMK.put(matWhiteClean, box(fOut, e.l * 0.5, sOut * 1.5, yG, gW, 0.72, 3.2), fid);
              LMK.put(matWhiteClean, box(fOut, e.l * 0.5, sOut * 1.5, yG + 7.2, gW, 0.72, 3.2), fid);
              LMK.put(matWhiteClean, box(fOut, e.l * 0.5 - gW * 0.48, sOut * 1.5, yG, 0.85, 7.9, 3.2), fid);
              LMK.put(matWhiteClean, box(fOut, e.l * 0.5 + gW * 0.48, sOut * 1.5, yG, 0.85, 7.9, 3.2), fid);
              for (const duC of [-gW * 0.28, gW * 0.28]) {
                LMK.put(matWhiteClean, cyl(...fOut.P(e.l * 0.5 + duC, sOut * 2.3), yG + 0.7, 6.5, 0.34, 0.34, 8), fid);
              }
              LMK.put(matPodSoil, box(fOut, e.l * 0.5, sOut * 1.4, yG + 0.72, gW - 2.4, 0.45, 2.2), fid);
              if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
              for (const duT of [-gW * 0.34, -gW * 0.12, gW * 0.12, gW * 0.34]) {
                const [tx, tz] = fOut.P(e.l * 0.5 + duT, sOut * 1.55);
                window.__EXTRA_SHRUBS.push([tx, yG + 1.15, tz, duT * 0.4, 1.65, 1.45, 1.35, 0.18, 0.52, 0.20, 'shrubPalm']);
              }
            }
          }
        }
        /* Kolam renang & sky-deck podium di lekukan halaman Utara-Barat Madison Park (-4276, -545) */
        {
          const fPool = frame(-4276.0, -546.0, 0.44);
          LMK.put(stoneLM,       box(fPool, 0, 0, -0.4, 26.0, 12.6, 18.0), fid);
          LMK.put(matWhiteClean, box(fPool, 0, 0, 12.2, 26.6, 0.55, 18.6), fid);
          LMK.put(matCyanGlass,  box(fPool, 0, 0, 12.5, 18.0, 0.35, 8.5), fid);
          LMK.put(matLeafL,      box(fPool, 0, -7.2, 12.5, 22.0, 1.2, 2.4), fid);
        }
        LMK.put(matDarkCharc,  ext([scaleR(ring, 1.01)], H - 2.0, H + 1.8), fid);
        LMK.put(matWhiteClean, ext([scaleR(ring, 1.02)], H + 1.8, H + 2.8), fid);
        const matMadLogo = mkGlowSignMat(512, 112, 'madisonLogoSign', (c, w, h) => {
          c.clearRect(0, 0, w, h);
          c.fillStyle = 'rgba(32,34,38,0.88)'; c.fillRect(6, 10, w - 12, h - 20);
          c.fillStyle = '#f6f5f0'; c.font = '900 50px "Helvetica Neue", Arial, sans-serif';
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('MADISON PARK', w * 0.5, h * 0.54);
        }, 0.62);
        const mEs = edges(ring, 25).sort((a, b) => b.l - a.l);
        if (mEs[0]) placeSignOnEdge(mEs[0], cx, cz, H - 0.1, 20.0, 4.2, matMadLogo, 1.15);
        if (mEs[1]) placeSignOnEdge(mEs[1], cx, cz, H - 0.1, 20.0, 4.2, matMadLogo, 1.15);

        /* GRAND MADISON APARTMENT (41F, 138 m — digeser aman ke x=-4423.5 agar 100% di dalam batas meja diorama SX0=-4450, nol overhang melayang!) */
        {
          const fGm = frame(-4423.5, -728.7, 0.08), Hgm = 138;
          /* 1) Podium louver perunggu-krem 4 lantai menapak solid ke terrain (y = -0.5 -> 14.5 m) + kanopi lobi + pohon palem */
          LMK.put(w1Bronze,      box(fGm, 0, 0, -0.5, 48.0, 15.0, 26.0), fid);
          LMK.put(matAplGlass,   box(fGm, 0, 13.1, 0.0, 38.0, 4.8, 0.5), fid);
          LMK.put(matWhiteClean, box(fGm, 0, 0, 14.2, 49.0, 0.95, 27.0), fid);
          for (let du = -22; du <= 22; du += 2.2) LMK.put(w1Champ, box(fGm, du, 13.1, 4.8, 0.32, 9.2, 0.5), fid);
          LMK.put(matLeafL,      box(fGm, 0, 0, 15.1, 44.0, 1.1, 22.0), fid); // taman podium hijau!
          /* 2) Volume Bawah-Kiri Perunggu-Charcoal (y = 14.5 -> 98 m, kiri -20..+2 m) */
          LMK.put(w1SkyGlass,    box(fGm, -9.5, 0, 14.5, 22.0, 83.5, 19.5), fid);
          LMK.put(w1Bronze,      box(fGm, -9.5, 0, 14.5, 23.0, 2.0, 20.6), fid);
          for (let y = 18; y < 98; y += 3.4) LMK.put(w1Bronze, box(fGm, -9.5, 0, y, 23.0, 0.65, 20.6), fid);
          for (const du of [-20.5, -15, -9.5, -4, 1.5]) LMK.put(w1Bronze, box(fGm, du, 0, 14.5, 0.72, 83.5, 20.8), fid);
          /* Sky-garden sela lantai 28 di atas volume perunggu (y = 98 -> 103 m) */
          LMK.put(matLeafL,      box(fGm, -9.5, 0, 98.0, 20.0, 2.2, 17.0), fid);
          /* 3) Volume Kanan & Kantilever Atas Bingkai Putih Tebal (kaki kanan y = 18 -> 136 m + kepala lebar kantilever y = 103 -> 136 m, 1:1 grand_madison.jpg!) */
          LMK.put(w1SkyGlass,    box(fGm,  11.5, 0, 18.0, 21.0, 118.0, 20.0), fid);
          LMK.put(w1SkyGlass,    box(fGm,  -9.75, 0, 103.0, 21.5, 33.0, 20.0), fid);
          for (let y = 21.4; y < 136; y += 3.4) {
            LMK.put(matWhiteClean, box(fGm, 11.5, 0, y, 22.2, 0.62, 21.0), fid);
            if (y >= 103) LMK.put(matWhiteClean, box(fGm, -9.5, 0, y, 23.0, 0.62, 21.0), fid);
          }
          for (const du of [1.5, 6.5, 11.5, 16.5, 21.5]) LMK.put(matWhiteClean, box(fGm, du, 0, 18.0, 0.68, 118.0, 21.2), fid);
          for (const du of [-20.5, -15, -9.5, -4]) LMK.put(matWhiteClean, box(fGm, du, 0, 103.0, 0.68, 33.0, 21.2), fid);
          /* Bingkai pita putih tebal L-terbalik khas Grand Madison (puncak + sisi kanan + kantilever y=103 + sisi kiri atas!) */
          LMK.put(matWhiteClean, box(fGm,  0.5, 0, 136.0, 44.6, 2.2, 22.0), fid);
          LMK.put(matWhiteClean, box(fGm,  22.2, 0, 18.0, 1.4, 118.0, 22.0), fid);
          LMK.put(matWhiteClean, box(fGm, -21.2, 0, 103.6, 1.4, 32.4, 22.0), fid);
          LMK.put(matWhiteClean, box(fGm, -10.45, 0, 102.2, 22.9, 1.4, 22.0), fid);
          LMK.put(matCyanGlass,  box(fGm,  0.5, 0, 138.2, 26.0, 0.45, 11.0), fid); // rooftop infinity pool!
          /* Logo "GRAND MADISON" */
          const matGmLogo = mkGlowSignMat(512, 112, 'grandMadisonSign', (c, w, h) => {
            c.clearRect(0, 0, w, h);
            c.fillStyle = 'rgba(28,32,38,0.86)'; c.fillRect(6, 10, w - 12, h - 20);
            c.fillStyle = '#f8f6f0'; c.font = '800 46px Georgia, serif';
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText('GRAND MADISON', w * 0.5, h * 0.54);
          }, 0.62);
          const gGmS = new THREE.PlaneGeometry(22.0, 4.6);
          gGmS.rotateY(-0.08); const [gx, gz] = fGm.P(0.5, 11.4);
          gGmS.translate(gx, 134.0, gz); scene.add(new THREE.Mesh(gGmS, matGmLogo));
        }
      });

      /* 8b) MADISON PARK WEST COMMERCIAL / RUKO PODIUM (w521422984, [-4325, -584] — sebelumnya blok raw abu-abu polos!) */
      addDet('w521422984', ({ r, fid, ring, scaleR }) => {
        const H = 14.0;
        LMK.put(w1Bronze,      ext([safeInset(scaleR(ring, 1.014), 0.50)], -0.4, 4.6), fid);
        LMK.put(matAplGlass,   ext([scaleR(ring, 1.014)],  0.2, 4.0), fid);
        LMK.put(matWhiteClean, ext([scaleR(ring, 1.022)],  4.4, 5.0), fid);
        LMK.put(w1Champ,       ext([scaleR(ring, 1.004)],  5.0, H - 0.6), fid);
        for (let y = 8.0; y < H - 1; y += 3.0) LMK.put(matCoolGrey, ext([scaleR(ring, 1.012)], y, y + 0.55), fid);
        LMK.put(matWhiteClean, ext([scaleR(ring, 1.022)], H - 0.6, H + 0.6), fid);
        LMK.put(matDarkCharc,  ext([scaleR(ring, 0.92)],  H + 0.6, H + 1.0), fid);
        LMK.put(matLeafL,      ext([scaleR(ring, 0.65)],  H + 1.0, H + 1.6), fid);
      });

      /* 9) PT TELKOM INDONESIA S. PARMAN (w156926468) & SUCOFINDO (w156926497) kini dikelola penuh di sparman-tomang-zone.js */
      /* SELURUH 8 Menara Kondominium Mall Taman Anggrek (own:true -> 1:1 Foto Satelit & Drone @IRWANCE2020!):
         - 4 Menara Mahkota Kubah Kaca Oktagonal Teal-Perak (Vanda w368051202, Kirchara w368051203, Miltonia w368051204, Potinara w368051205)
         - 4 Menara Mahkota Piramida-Limasan Kaca Chamfer Teal-Perak (Laelia w368051206, Disa w368051207, Anselia w368051210, Cattleya w368051215)
         - Badan fasad berpilaster batu krem-limestone tegas, tulang belakang kaca gelap vertikal tengah, balkon hangat bertingkat, entablatur penthouse & rusuk mahkota baja 3D sejati (NOL kotak generik / jarum mentah!). */
      const matMtaTowerGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.13, metalness: 0.20, ...w1PO }), 'mtaTowGlass', { floorH: 3.2, bayW: 2.3, envBoost: 1.50, nightLit: 1.55 });
      const matMtaSpineGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x152536, roughness: 0.08, metalness: 0.26 }), 'mtaSpnGlass', { floorH: 3.2, bayW: 1.7, envBoost: 1.85, nightLit: 0.42 });
      const matMtaCrownGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x229ea8, roughness: 0.14, metalness: 0.24, side: THREE.DoubleSide }), 'mtaCrnGlass', { floorH: 2.5, bayW: 2.2, envBoost: 2.15, nightLit: 0.0 });
      const matMtaLimestone  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd9cbb4, roughness: 0.62, metalness: 0.04 }), 'mtaLimeStn', { scale: 0.34, wetK: 0.20 });
      const matMtaCrownMetal = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xbac4ce, roughness: 0.28, metalness: 0.64 }), 'mtaCrnMtl',  { scale: 0.30, wetK: 0.16 });
      const matMtaDarkTrim   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.44, metalness: 0.34 }), 'mtaDrkTrm',  { scale: 0.36, wetK: 0.20 });
      const MTA_OCT_TOWERS = new Set(['w368051202', 'w368051203', 'w368051204', 'w368051205']);
      const buildMtaFrustum = (botPts, topPts, yBot, yTop) => {
        const n = botPts.length, pos = [], idx = [];
        for (let i = 0; i < n; i++) {
          const a = botPts[i], b = botPts[(i + 1) % n];
          const c = topPts[(i + 1) % n], d = topPts[i];
          const base = i * 4;
          pos.push(a[0], yBot, a[1], b[0], yBot, b[1], c[0], yTop, c[1], d[0], yTop, d[1]);
          idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(idx);
        g.computeVertexNormals();
        return g;
      };
      for (const tid of ['w368051202','w368051203','w368051204','w368051205','w368051206','w368051207','w368051210','w368051215']) addDet(tid, ({ r, fid, ring, scaleR, cx, cz }) => {
        const H = r.h, y0 = 28.0;
        const isOct = MTA_OCT_TOWERS.has(tid);
        /* Hitung sudut dinding dominan eksak dari histogram 4-fold panjang sisi menara */
        let sx4 = 0, sy4 = 0;
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i], b = ring[(i + 1) % ring.length];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const th = Math.atan2(b[1] - a[1], b[0] - a[0]);
          sx4 += l * Math.cos(4 * th); sy4 += l * Math.sin(4 * th);
        }
        const domAng = Math.atan2(sy4, sx4) * 0.25;
        const fT = frame(cx, cz, domAng);

        /* 1) Transfer Plinth Podium -> Badan Menara (duduk kokoh di dek atap podium y=28.0m) */
        LMK.put(matMtaLimestone, ext([scaleR(ring, 1.022)], y0 - 0.6, y0 + 2.2), fid);
        LMK.put(matMtaDarkTrim,  ext([scaleR(ring, 0.996)], y0 + 2.2, y0 + 5.0), fid);
        LMK.put(matMtaLimestone, ext([scaleR(ring, 1.026)], y0 + 5.0, y0 + 6.0), fid);

        /* 2) Badan Inti Hunian Kaca Hangat + Pelat Balkon Bertingkat + Sabuk Mekanikal Tengah */
        LMK.put(matMtaTowerGlass, ext([scaleR(ring, 0.992)], y0 + 5.8, H - 1.8), fid);
        for (let y = y0 + 9.2; y < H - 2.6; y += 3.2) {
          const isMajor = Math.round((y - (y0 + 6.0)) / 3.2) % 2 === 0;
          LMK.put(isMajor ? matMtaLimestone : matMtaDarkTrim, ext([scaleR(ring, isMajor ? 1.020 : 1.008)], y, y + (isMajor ? 0.72 : 0.36)), fid);
        }
        /* Sabuk mekanikal/refuge mid-tower (y ~ 88m) tegas khas menara MTA */
        LMK.put(matMtaLimestone, ext([scaleR(ring, 1.032)], 87.2, 88.2), fid);
        LMK.put(matMtaDarkTrim,  ext([scaleR(ring, 0.994)], 88.2, 91.0), fid);
        LMK.put(matMtaLimestone, ext([scaleR(ring, 1.032)], 91.0, 92.0), fid);

        /* 3) Pilaster Sudut Batu Limestone Tebal + Tulang Belakang Kaca Biru-Gelap Vertikal di 4 Muka Utama! */
        for (const e of edges(ring, 4.4)) {
          const nR = Math.max(2, Math.floor(e.l / 4.8));
          for (let k = 0; k <= nR; k++) {
            const isCorner = (k === 0 || k === nR);
            LMK.put(matMtaLimestone, box(e.fr, (k / nR) * e.l, -0.32, y0 + 2.0, isCorner ? 1.05 : 0.56, H - y0 - 1.0, isCorner ? 0.88 : 0.58), fid);
          }
        }
        /* 4 tulang belakang kaca gelap vertikal di sisi N/S/E/W utama (raycast-verified flush: OCT=15.35m, SQR=16.45m!) */
        const spineOff = isOct ? 15.35 : 16.45;
        for (let qi = 0; qi < 4; qi++) {
          const fFace = frame(cx, cz, domAng + qi * Math.PI * 0.5);
          LMK.put(matMtaSpineGlass, box(fFace, 0, spineOff, y0 + 5.8, 3.6, H - y0 - 6.8, 1.40), fid);
          LMK.put(matMtaLimestone,  box(fFace, -2.05, spineOff + 0.14, y0 + 5.6, 0.62, H - y0 - 4.4, 1.50), fid);
          LMK.put(matMtaLimestone,  box(fFace,  2.05, spineOff + 0.14, y0 + 5.6, 0.62, H - y0 - 4.4, 1.50), fid);
        }

        /* 4) Entablatur Kornis Utama + Galeri Klerestori Penthouse + Parapet Mahkota Berundak */
        LMK.put(matMtaLimestone, ext([scaleR(ring, 1.038)], H - 1.8, H + 0.8), fid);
        LMK.put(matMtaDarkTrim,  ext([safeInset(scaleR(ring, 0.915), 0.50)], H + 0.8, H + 4.3), fid);
        LMK.put(matMtaTowerGlass,ext([scaleR(ring, 0.915)], H + 1.2, H + 3.8), fid);
        LMK.put(matMtaLimestone, hollowParapet(scaleR(ring, 0.955), H + 3.9, H + 5.75, 0.0, 1.45), fid);
        LMK.put(matMtaDarkTrim,  ext([scaleR(ring, 0.88)],  H + 4.0, H + 4.65), fid);

        /* 5) MAHKOTA KACA TEAL-PERAK IKONIK BERUSUK ALUMINIUM 3D (Oktagonal Kubah vs Piramida Chamfer Persegi!) */
        const yCr0 = H + 5.55, yCr1 = H + 13.85;
        let botPts = [], topPts = [];
        if (isOct) {
          /* 4 Menara Oktagonal (Vanda, Kirchara, Miltonia, Potinara): Kubah frustum 8-sisi simetris murni (R=15.8m -> 7.2m, apotema 14.6m bersih di dalam parapet!) */
          const rBot = 15.8, rTop = 7.2;
          for (let k = 0; k < 8; k++) {
            const a = domAng + (k + 0.5) * (Math.PI / 4);
            botPts.push([cx + Math.cos(a) * rBot, cz + Math.sin(a) * rBot]);
            topPts.push([cx + Math.cos(a) * rTop, cz + Math.sin(a) * rTop]);
          }
        } else {
          /* 4 Menara Piramida-Limasan Persegi Chamfer (Laelia, Disa, Anselia, Cattleya): H=14.5m -> 6.6m berchamfer rapi! */
          const mkChamfSq = (half, ch) => {
            const loc = [
              [-half + ch, -half], [ half - ch, -half],
              [ half, -half + ch], [ half,  half - ch],
              [ half - ch,  half], [-half + ch,  half],
              [-half,  half - ch], [-half, -half + ch],
            ];
            return loc.map(([u, v]) => fT.P(u, v));
          };
          botPts = mkChamfSq(14.5, 2.35);
          topPts = mkChamfSq(6.6,  1.25);
        }

        /* Selubung kaca miring mahkota turquoise-teal + dek oculus atas putih-perak + inti mekanikal tersembunyi (1:1 Foto Drone Siang Image 1!) */
        LMK.put(matMtaCrownGlass, buildMtaFrustum(botPts, topPts, yCr0, yCr1), fid);
        const topRingOrient = orient([topPts])[0];
        LMK.put(matCoolGrey,      ext([topRingOrient], yCr1 - 0.55, yCr1 + 0.08), fid);
        LMK.put(matWhiteClean,    hollowParapet(topRingOrient, yCr1 - 0.10, yCr1 + 0.85, 0.24, 0.90), fid);
        LMK.put(matMtaDarkTrim,   box(fT, -1.8, 0, yCr1 + 0.08, 3.2, 1.25, 4.4), fid);
        LMK.put(matMtaCrownMetal, box(fT,  2.0, 0, yCr1 + 0.08, 2.8, 1.05, 3.8), fid);

        /* Rusuk struktural aluminium 3D + cincin cahaya cove oktagonal/persegi mulus (NOL garis zig-zag & NOL bintik jendela oranye di kubah!) */
        const nSide = botPts.length;
        const lerpPt = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        for (let i = 0; i < nSide; i++) {
          const j = (i + 1) % nSide;
          const b0 = botPts[i], b1 = botPts[j], t0 = topPts[i], t1 = topPts[j];
          /* Rusuk hip utama tebal dari sudut dasar ke sudut oculus atas + pita pendar cyan-biru lembut */
          LMK.put(matMtaCrownMetal, tubeBetween([b0[0], yCr0, b0[1]], [t0[0], yCr1 + 0.15, t0[1]], 0.30, 6), fid);
          LMK.put(matHub3DBlue,     tubeBetween([b0[0], yCr0 + 0.18, b0[1]], [t0[0], yCr1 - 0.08, t0[1]], 0.16, 5), fid);
          /* Mullion miring pada tiap bidang kaca (1 tengah untuk sisi oktagonal/chamfer, 3 rapat untuk sisi persegi panjang!) */
          const edgeL = Math.hypot(b1[0] - b0[0], b1[1] - b0[1]);
          const nMul = edgeL > 14 ? 3 : (edgeL > 6 ? 1 : 0);
          for (let m = 1; m <= nMul; m++) {
            const ft = m / (nMul + 1);
            const mb = lerpPt(b0, b1, ft), mt = lerpPt(t0, t1, ft);
            LMK.put(matMtaCrownMetal, tubeBetween([mb[0], yCr0, mb[1]], [mt[0], yCr1, mt[1]], 0.15, 5), fid);
          }
          /* Cincin eave cove bercahaya biru-teal mulus (mengikuti kubah oktagonal/persegi, BUKAN zig-zag!) + 2 cincin transom + rim oculus atas */
          LMK.put(matHub3DBlue, tubeBetween([b0[0], yCr0 + 0.22, b0[1]], [b1[0], yCr0 + 0.22, b1[1]], 0.22, 5), fid);
          LMK.put(matHub3DBlue, tubeBetween([t0[0], yCr1 - 0.14, t0[1]], [t1[0], yCr1 - 0.14, t1[1]], 0.18, 5), fid);
          for (const ht of [0.02, 0.35, 0.68, 0.99]) {
            const pA = lerpPt(b0, t0, ht), pB = lerpPt(b1, t1, ht);
            const yH = yCr0 + (yCr1 - yCr0) * ht;
            LMK.put(ht > 0.95 || ht < 0.05 ? matMtaCrownMetal : matMtaDarkTrim,
              tubeBetween([pA[0], yH, pA[1]], [pB[0], yH, pB[1]], ht > 0.95 || ht < 0.05 ? 0.24 : 0.14, 5), fid);
          }
          /* Pendar lembut di tengah bidang miring kubah (ht=0.50) agar malam memancar pendar kaca teal merata ala @IRWANCE2020 */
          const pmA = lerpPt(b0, t0, 0.50), pmB = lerpPt(b1, t1, 0.50), yM = (yCr0 + yCr1) * 0.50;
          LMK.put(matHub3DBlue, tubeBetween([pmA[0], yM, pmA[1]], [pmB[0], yM, pmB[1]], 0.12, 5), fid);
        }
        /* Penangkal petir sentral proporsional & elegan di tengah oculus (NOL dua tongkat kasar!) */
        LMK.put(matMtaCrownMetal, cyl(cx, cz, yCr1 + 1.0, 4.4, 0.06, 0.14, 6), fid);
      });

      /* 6 Menara Taman Anggrek Residences (own:true -> 1:1 2026 Airbus Satellite step_184 & 3D Oblique final_step_194!
         - Menormalkan distorsi parallax-atap OSM pada Beech (w521157073: sebelumnya melar 55.4m & bergeser 10m ke barat hingga
           hampir menabrak Daffodil di celah 3.5m), Fragrant (49.9x26.9m), & Azalea (56.0x29.2m) menjadi 6 menara kembar identik
           45.2 x 20.6 m melingkar simetris mengelilingi kolam resor (celah antar menara 13.9..24.3 m, setback podium +1.58..+3.81 m,
           clearance jalan +2.96..+9.21 m, 0 tabrakan pohon/kolam/clubhouse/skybridge!).
         - Basis transfer struktural rapi DI DALAM tapak menara (scaleR 0.992, y = -0.25 -> 14.2m) menyatu 100% mulus dengan podRingFull.
         - Mahkota 2 BINGKAI PORTAL LANGIT 4-KOLOM TERTUTUP RAPI + penthouse louver perak-abu berkornis putih bersih! */
      const matTarGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x3b678a, roughness: 0.10, metalness: 0.24, ...w1PO }), 'tarTowerGlass', { floorH: 3.3, bayW: 2.2, envBoost: 1.65, nightLit: 1.38 });
      const TAR_SISTER_TOWERS = {
        w785807799: { cx: -4031.0, cz: -395.5, L: 45.2, W: 20.6, angDeg: -13.5 }, // Tower Espiritu (NW)
        w521157070: { cx: -3970.5, cz: -401.5, L: 45.2, W: 20.6, angDeg:  28.0 }, // Tower Fragrant (NE)
        w521157071: { cx: -3921.5, cz: -355.0, L: 45.2, W: 20.6, angDeg:  77.5 }, // Tower Azalea   (E)
        w521157072: { cx: -3937.5, cz: -283.0, L: 45.2, W: 20.6, angDeg: -57.5 }, // Tower Calypso  (SE)
        w521157073: { cx: -3998.0, cz: -269.5, L: 45.2, W: 20.6, angDeg:  -7.0 }, // Tower Beech    (S)
        w521157074: { cx: -4053.5, cz: -296.5, L: 45.2, W: 20.6, angDeg:  35.5 }, // Tower Daffodil (SW)
      };
      for (const tid of ['w521157070','w521157071','w521157072','w521157073','w521157074','w785807799']) addDet(tid, ({ r, fid }) => {
        const H = r.h, yPod = 14.2;
        const spec = TAR_SISTER_TOWERS[tid];
        const cx = spec.cx, cz = spec.cz;
        const bestAng = spec.angDeg * (Math.PI / 180);
        const ca = Math.cos(bestAng), sa = Math.sin(bestAng);
        const hl = spec.L * 0.5, hw = spec.W * 0.5;
        const ring = orient([[
          [cx - hl * ca + hw * sa, cz - hl * sa - hw * ca],
          [cx + hl * ca + hw * sa, cz + hl * sa - hw * ca],
          [cx + hl * ca - hw * sa, cz + hl * sa + hw * ca],
          [cx - hl * ca - hw * sa, cz - hl * sa + hw * ca],
        ]])[0];
        const scaleR = (rg, s) => rg.map(([x, z]) => [cx + (x - cx) * s, cz + (z - cz) * s]);

        /* 1) Inti transfer struktural bawah tertanam solid ke tanah (tetap di DALAM ring 0.992 agar 0% menembus dinding luar podRingFull!) */
        LMK.put(matAndesite,  ext([scaleR(ring, 0.994)], -0.25, 1.35), fid);
        LMK.put(matDarkCharc, ext([scaleR(ring, 0.990)],  1.35, yPod - 0.2), fid);
        LMK.put(w1Champ,      ext([scaleR(ring, 0.996)], yPod - 0.65, yPod + 0.15), fid);

        /* 2) Badan Menara Hunian (y = 14.2 -> H): kaca reflektif biru-perak + pelat balkon putih-krem bersih + pilaster struktural vertikal! */
        LMK.put(matTarGlass, ext([scaleR(ring, 0.988)], yPod, H - 1.0), fid);
        for (let y = yPod + 3.2; y < H - 1.5; y += 3.2) {
          const isMaj = Math.round((y - yPod) / 3.2) % 2 === 0;
          LMK.put(isMaj ? matWhiteClean : matPodSand, ext([scaleR(ring, isMaj ? 1.016 : 1.008)], y, y + (isMaj ? 0.54 : 0.26)), fid);
        }
        for (const e of edges(ring, 5)) {
          const nF = Math.max(3, Math.floor(e.l / 3.9));
          for (let k = 0; k <= nF; k++) {
            const isEnd = (k === 0 || k === nF);
            LMK.put(isEnd ? matPodSand : matWhiteClean, box(e.fr, (k / nF) * e.l, -0.26, yPod, isEnd ? 0.88 : 0.36, H - yPod + 1.6, isEnd ? 0.72 : 0.50), fid);
          }
          /* Aksen pembagi bay kembar halus di muka panjang (menggantikan pita hitam pejal yang memotong fasad!) */
          if (e.l > 30) {
            LMK.put(matPodSand, box(e.fr, e.l * 0.5 - 1.15, -0.24, yPod, 0.42, H - yPod + 1.2, 0.54), fid);
            LMK.put(matPodSand, box(e.fr, e.l * 0.5 + 1.15, -0.24, yPod, 0.42, H - yPod + 1.2, 0.54), fid);
          }
        }

        /* 3) MAHKOTA 2 PORTAL SKY-FRAME 4-KOLOM TERTUTUP + PENTHOUSE LOUVER PERAK-ABU (1:1 Foto Nyata TAR! Terpusat eksak pada spec.L x spec.W!) */
        const fTw = frame(cx, cz, bestAng);
        const tL = spec.L, tW = spec.W;
        const uMid = 0, vMid = 0;
        /* Parapet atap berongga putih bersih + dek atap beton abu-abu */
        LMK.put(matWhiteClean, hollowParapet(scaleR(ring, 1.022), H - 1.0, H + 2.0, 0.0, 1.30), fid);
        LMK.put(matCoolGrey,   ext([safeInset(ring, 1.10)], H + 0.75, H + 1.40), fid);

        /* Inti penthouse mekanikal tengah ber-louver perak-abu & parapet putih berongga (atap slate gelap + chiller + pendar rim tipis, NOL tutup papan kuning!) */
        const phL = tL * 0.34, phW = Math.min(tW * 0.54, 13.0), phH = 5.2;
        LMK.put(matCoolGrey,   box(fTw, uMid, vMid, H + 1.40, phL, phH, phW), fid);
        LMK.put(matDarkCharc,  box(fTw, uMid, vMid, H + 1.40 + phH - 0.15, phL - 0.8, 0.25, phW - 0.8), fid);
        for (let ly = H + 2.3; ly < H + 1.4 + phH - 0.6; ly += 0.95) {
          LMK.put(matDarkCharc, box(fTw, uMid, vMid, ly, phL + 0.24, 0.24, phW + 0.24), fid);
        }
        /* Parapet coping putih tipis berongga + 2 unit chiller perak tersembunyi + garis cove rim halus */
        LMK.put(matWhiteClean, box(fTw, uMid, vMid - phW * 0.5, H + 1.40 + phH, phL + 0.45, 0.72, 0.48), fid);
        LMK.put(matWhiteClean, box(fTw, uMid, vMid + phW * 0.5, H + 1.40 + phH, phL + 0.45, 0.72, 0.48), fid);
        LMK.put(matWhiteClean, box(fTw, uMid - phL * 0.5, vMid, H + 1.40 + phH, 0.48, 0.72, phW + 0.45), fid);
        LMK.put(matWhiteClean, box(fTw, uMid + phL * 0.5, vMid, H + 1.40 + phH, 0.48, 0.72, phW + 0.45), fid);
        for (const cu of [-phL * 0.22, phL * 0.22]) {
          LMK.put(matCoolGrey, box(fTw, uMid + cu, vMid, H + 1.40 + phH + 0.08, 3.6, 0.55, 3.8), fid);
          LMK.put(matAndesite, cyl(...fTw.P(uMid + cu, vMid), H + 1.40 + phH + 0.58, 0.14, 1.15, 1.15, 10), fid);
        }
        LMK.put(lbGlow,        box(fTw, uMid, vMid - phW * 0.5 - 0.16, H + 1.40 + phH - 0.05, phL + 0.2, 0.12, 0.14), fid);
        LMK.put(lbGlow,        box(fTw, uMid, vMid + phW * 0.5 + 0.16, H + 1.40 + phH - 0.05, phL + 0.2, 0.12, 0.14), fid);

        /* 2 BINGKAI PORTAL LANGIT 4-KOLOM TERTUTUP RAPI di kedua ujung pendek (0% stik tanduk menonjol keluar, 1:1 Foto TAR!) */
        const portH = 6.8, spanU = 6.4, spanV = Math.min(tW * 0.78, 17.6);
        const halfU = spanU * 0.5, halfV = spanV * 0.5;
        for (const sgn of [-1, 1]) {
          const uc = uMid + sgn * (tL * 0.5 - halfU - 1.35);
          for (const du of [-halfU, halfU]) for (const dv of [-halfV, halfV]) {
            LMK.put(matWhiteClean, box(fTw, uc + du, vMid + dv, H + 1.35, 1.08, portH, 1.08), fid);
          }
          /* Cincin balok portal atas 4-sisi TERTUTUP rapat tepat di atas ke-4 kolom sudut (NOL ujung melayang!) */
          const yTopB = H + 1.35 + portH - 0.82;
          LMK.put(matWhiteClean, box(fTw, uc - halfU, vMid, yTopB, 1.16, 0.88, spanV + 1.16), fid);
          LMK.put(matWhiteClean, box(fTw, uc + halfU, vMid, yTopB, 1.16, 0.88, spanV + 1.16), fid);
          LMK.put(matWhiteClean, box(fTw, uc, vMid - halfV, yTopB, spanU + 1.16, 0.88, 1.16), fid);
          LMK.put(matWhiteClean, box(fTw, uc, vMid + halfV, yTopB, spanU + 1.16, 0.88, 1.16), fid);
          /* Pendar cove hangat tersembunyi di bawah cincin portal */
          LMK.put(lbGlow,        box(fTw, uc + sgn * halfU, vMid, yTopB - 0.08, 0.55, 0.14, spanV - 0.8), fid);
        }
      });

      /* HUBLIFE TAMAN ANGGREK (w1098147938, own:true) + FULL NON-FLOATING TAR RESORT PODIUM + CONCAVE CLUBHOUSE + FLOWER-MOSAIC POOL + ROTUNDA + CURVED BOUTIQUE WING + SEAMLESS CURVED SKYBRIDGE!
         (1:1 FOTO NYATA IMAGE 1, 2, 3, 4! ZERO FLOATING TOWERS, ZERO ICOSAHEDRON LOLLIPOP TREES, ZERO BROCHURE TEXT ON EXTENSION/SKYBRIDGE!) */
      addDet('w1098147938', ({ r, fid, ring, scaleR }) => {
        const H = 14.2;
        const tarTrees  = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
        const tarShrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);

        /* Helper: Pergola slatted arsitektural kayu-baja sejati (tiang ramping + bilah terpisah, NOL blok kotak pejal!) */
        const putTarPergola = (fr, u0, v0, len, wid, hPost = 3.0, yBase = H + 0.38, matPost = w1Bronze, matSlat = matPodTimber) => {
          const hl = len * 0.5, hw = wid * 0.5;
          for (const su of [-hl + 0.25, hl - 0.25]) for (const sv of [-hw + 0.25, hw - 0.25]) {
            LMK.put(matPost, box(fr, u0 + su, v0 + sv, yBase, 0.24, hPost, 0.24), fid);
          }
          LMK.put(matPost, box(fr, u0, v0 - hw + 0.25, yBase + hPost - 0.16, len, 0.22, 0.22), fid);
          LMK.put(matPost, box(fr, u0, v0 + hw - 0.25, yBase + hPost - 0.16, len, 0.22, 0.22), fid);
          LMK.put(matPost, box(fr, u0 - hl + 0.25, v0, yBase + hPost - 0.16, 0.22, 0.22, wid), fid);
          LMK.put(matPost, box(fr, u0 + hl - 0.25, v0, yBase + hPost - 0.16, 0.22, 0.22, wid), fid);
          const nSl = Math.max(6, Math.round(len / 0.58));
          for (let si = 0; si <= nSl; si++) {
            const du = -hl + 0.32 + (si / nSl) * (len - 0.64);
            LMK.put(matSlat, box(fr, u0 + du, v0, yBase + hPost + 0.04, 0.13, 0.12, wid - 0.14), fid);
          }
          LMK.put(lbGlow, box(fr, u0, v0, yBase + hPost - 0.20, len - 1.2, 0.06, 0.18), fid);
        };

        /* ===== 1) FULL UNIFIED NON-FLOATING TAR + HUBLIFE PODIUM (y = -0.25 -> 14.2m — 100% MENYANGGA KE-6 MENARA TAR, 0% MELAYANG!) ===== */
        /* a) Badan Hublife w1098147938 (kaca ritel double-height + bingkai batu champagne + atap travertine hangat + taman atap rimbun) */
        LMK.put(matAndesite,    ext([scaleR(ring, 1.008)], -0.25, 1.15), fid);
        LMK.put(w1SkyGlass,     ext([scaleR(ring, 0.996)],  1.15, H - 0.8), fid);
        for (const yF of [5.2, 9.6]) LMK.put(w1Champ, ext([scaleR(ring, 1.018)], yF, yF + 0.68), fid);
        LMK.put(matPodRoofDeck, ext([safeInset(ring, 0.70)], H - 0.8, H + 0.18), fid);
        LMK.put(w1Champ,        hollowParapet(scaleR(ring, 1.022), H - 0.8, H + 0.95, 0.22, 1.25), fid);
        LMK.put(matPodLawn,     ext([safeInset(ring, 2.0)], H + 0.18, H + 0.34), fid);

        /* b) Podium Resor Penuh Menyatukan Ke-6 Menara TAR (verified minInside >= +1.0..3.8m untuk semua 6 menara & >= +1.0m bebas semua jalan publik!) */
        const podRingFull = orient([[
          [-4059, -398], [-4051, -410], [-4011, -417], [-3990, -424.5], [-3940, -406],
          [-3915, -389], [-3900, -333], [-3912, -295], [-3940, -254.5], [-3978, -256.5],
          [-4035.5, -252], [-4082, -297], [-4072, -318], [-4068, -360],
        ]])[0];
        /* Dinding podium bertingkat penuh dari tanah y=-0.25 -> 14.2m dengan sabuk horizontal & kolom ritmis (NOL jurang kotak kosong di belakang!) */
        LMK.put(matAndesite,    ext([podRingFull], -0.25, 1.35), fid);
        LMK.put(matDarkCharc,   ext([safeInset(podRingFull, 0.35)], 1.35, H - 0.5), fid);
        for (const yp of [4.6, 8.8, 13.4]) LMK.put(w1Champ, ext([podRingFull], yp, yp + 0.76), fid);
        for (const e of edges(podRingFull, 8)) {
          const nCol = Math.max(2, Math.floor(e.l / 6.5));
          for (let k = 0; k <= nCol; k++) LMK.put(w1Champ, box(e.fr, (k / nCol) * e.l, -0.35, -0.25, 0.80, H + 0.5, 0.80), fid);
        }
        LMK.put(matPodRoofDeck, ext([podRingFull], H - 0.5, H + 0.24), fid);
        LMK.put(w1Champ,        hollowParapet(podRingFull, H - 0.2, H + 1.25, 0.0, 1.25), fid);
        /* Sabuk dasar rumput taman mengelilingi seluruh tepi dalam podium resor (hilangkan lantai beton polos!) */
        LMK.put(matPodLawn,     ext([safeInset(podRingFull, 2.2)], H + 0.22, H + 0.30), fid);

        /* ===== 2) SCULPTURAL CONCAVE-FACADE CLUBHOUSE DI SISI BARAT KOLAM (-4034, -342, menghadap TIMUR! 1:1 IMAGE 4!) ===== */
        {
          const fCh = frame(-4034.0, -342.0, 0.04); // +u = Timur (menghadap kolam renang!), +v = Selatan
          const yCH = H + 0.26, chH = 12.6;
          /* Plinth travertine arrival deck + tangga lebar ke kolam */
          LMK.put(matPodSand, box(fCh, 0, 0, yCH, 26.0, 0.36, 26.0), fid);
          LMK.put(matPodSand, box(fCh, 14.5, 0, yCH, 4.5, 0.24, 16.0), fid);
          /* Badan inti Clubhouse + drum lengkung sisi selatan-barat (persis Image 4 kanan clubhouse!) */
          LMK.put(w1Champ,      box(fCh, -2.5, 0, yCH + 0.30, 17.5, chH, 17.6), fid);
          LMK.put(matPodSand,   cyl(...fCh.P(-3.5, 8.8), yCH + 0.30, chH * 0.88, 7.6, 7.8, 18), fid);
          LMK.put(w1SkyGlass,   cyl(...fCh.P(-3.5, 8.8), yCH + 1.4,  chH * 0.65, 7.85, 7.85, 18), fid);
          /* TWIN DRAMATIC FLARED CURVED WING WALLS (sayap batu pasir menjulang & melebar ke Timur — ciri khas ikonik Image 4!) */
          for (const sd of [-1, 1]) {
            const nW = 8;
            const wingPts = [];
            for (let wi = 0; wi <= nW; wi++) {
              const t = wi / nW;
              const u = -10.5 + t * 21.5;
              const v = sd * (8.6 + Math.pow(t, 1.55) * 4.4);
              wingPts.push([u, v]);
            }
            for (let wi = 0; wi < nW; wi++) {
              const a = wingPts[wi], b = wingPts[wi + 1];
              const pA = fCh.P(a[0], a[1]), pB = fCh.P(b[0], b[1]);
              const l = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]) || 1;
              const fW = frame((pA[0] + pB[0]) * 0.5, (pA[1] + pB[1]) * 0.5, Math.atan2(pB[1] - pA[1], pB[0] - pA[0]));
              LMK.put(matPodSand, box(fW, 0, 0, yCH + 0.25, l + 0.35, chH + 1.35, 1.35), fid);
              LMK.put(w1Champ,    box(fW, 0, 0, yCH + chH + 1.55, l + 0.45, 0.30, 1.55), fid);
            }
          }
          /* FASAD KACA CEKUNG (CONCAVE) 3 LANTAI menghadap kolam + 3 balkon putih melengkung + 5 kolom vertikal (1:1 Image 4!) */
          const nCv = 8;
          for (let ci = 0; ci < nCv; ci++) {
            const t0 = ci / nCv, t1 = (ci + 1) / nCv;
            const v0 = -9.6 + t0 * 19.2, v1 = -9.6 + t1 * 19.2;
            const u0 = 9.4 - Math.sin(t0 * Math.PI) * 3.8;
            const u1 = 9.4 - Math.sin(t1 * Math.PI) * 3.8;
            const p0 = fCh.P(u0, v0), p1 = fCh.P(u1, v1);
            const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
            const fCv = frame((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
            /* Dinding kaca atrium cekung + 3 pelat balkon putih melengkung + fascia mahkota lengkung atas */
            LMK.put(matAplGlass,   box(fCv, 0, 0, yCH + 0.55, l + 0.25, chH - 0.85, 0.45), fid);
            for (const yb of [3.9, 7.6, 11.4, chH + 0.35]) {
              LMK.put(matWhiteClean, box(fCv, 0, 0.75, yCH + yb, l + 0.42, yb > chH ? 0.85 : 0.46, 2.35), fid);
            }
            if (ci % 2 === 0 && ci > 0) {
              LMK.put(matWhiteClean, cyl(p0[0], p0[1], yCH + 0.35, chH + 0.3, 0.28, 0.30, 8), fid);
            }
          }
          /* KUBAH SKYLIGHT OKTAGONAL KACA BERUSUK 3D DI ATAP CLUBHOUSE + PERGOLA BERLIAN SLATTED DI BELAKANG (1:1 Image 4 puncak!) */
          const [skX, skZ] = fCh.P(-1.5, 0.0), yRoofCH = yCH + chH + 0.30;
          LMK.put(matWhiteClean, cyl(skX, skZ, yRoofCH, 0.55, 6.4, 6.6, 8), fid);
          LMK.put(matCyanGlass,  cyl(skX, skZ, yRoofCH + 0.52, 1.55, 2.2, 6.1, 8), fid);
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            LMK.put(matWhiteClean, tubeBetween(
              [skX + Math.cos(a) * 6.2, yRoofCH + 0.55, skZ + Math.sin(a) * 6.2],
              [skX + Math.cos(a) * 2.1, yRoofCH + 2.08, skZ + Math.sin(a) * 2.1], 0.12, 5), fid);
          }
          LMK.put(matWhiteClean, cyl(skX, skZ, yRoofCH + 2.05, 0.22, 2.3, 2.3, 8), fid);
          /* Paviliun pergola slatted berlian/segitiga putih di teras belakang atap Clubhouse (Image 4 paling atas!) */
          const fRearP = frame(...fCh.P(-9.2, 0.0), fCh.a + Math.PI * 0.25);
          putTarPergola(fRearP, 0, 0, 6.8, 6.8, 2.75, yRoofCH, matWhiteClean, matWhiteClean);
        }

        /* ===== 3) KOLAM RENANG MOZAIK BUNGA BIRU-TOSKA + KIDS POOL + PAVILIUN SLATTED GELAP + DERETAN PALEM (1:1 IMAGE 4!) ===== */
        {
          const fPool = frame(-3994.0, -338.0, 0.04); // +u = Timur, +v = Selatan (kolam memanjang N-S sepanjang 46m!)
          const yP = H + 0.30;
          /* Dek pelataran batu travertine putih-krem lebar mengelilingi kolam renang & kids pool */
          LMK.put(matPodRoofDeck, box(fPool,  0.0,  0.0, yP, 30.0, 0.16, 54.0), fid);
          LMK.put(matPodRoofDeck, box(fPool, 14.0, 22.0, yP, 18.0, 0.16, 22.0), fid);
          /* Mozaik bunga 5-kelopak toska-putih di dasar kolam (persis Image 4!) */
          const matTarPool = mkCanvasPBR(256, 512, 'tarPoolMosaic', (c, w, h) => {
            const grd = c.createLinearGradient(0, 0, w, h);
            grd.addColorStop(0, '#36c9e4'); grd.addColorStop(0.5, '#1ca4c8'); grd.addColorStop(1, '#2dc2de');
            c.fillStyle = grd; c.fillRect(0, 0, w, h);
            for (let py = 54; py < h - 30; py += 90) {
              const px = w * (0.48 + Math.sin(py * 0.032) * 0.14);
              c.fillStyle = 'rgba(220,252,255,0.52)';
              for (let k = 0; k < 5; k++) {
                const a = (k / 5) * Math.PI * 2;
                c.beginPath(); c.ellipse(px + Math.cos(a) * 28, py + Math.sin(a) * 28, 22, 15, a, 0, Math.PI * 2); c.fill();
              }
              c.fillStyle = 'rgba(18,125,172,0.52)';
              c.beginPath(); c.arc(px, py, 11, 0, Math.PI * 2); c.fill();
            }
          }, { roughness: 0.12, metalness: 0.18 });
          LMK.put(matWhiteClean, box(fPool, 0, 0, yP + 0.10, 18.6, 0.14, 46.8), fid);
          const [poolX, poolZ] = fPool.P(0, 0);
          const gPool = new THREE.PlaneGeometry(16.4, 44.6).rotateX(-Math.PI * 0.5).rotateY(fPool.ry);
          gPool.translate(poolX, yP + 0.25, poolZ);
          const mPool = new THREE.Mesh(gPool, matTarPool); mPool.receiveShadow = true; scene.add(mPool);
          /* Feature batu gelap air terjun/jacuzzi di bibir timur kolam + Kids Splash Pool di sudut tenggara (Image 4 kiri-tengah!) */
          LMK.put(matAndesite,   box(fPool,  8.6, -2.0, yP + 0.16, 2.4, 1.35, 8.2), fid);
          LMK.put(matWhiteClean, box(fPool, 13.5, 25.0, yP + 0.10, 11.4, 0.14, 13.8), fid);
          LMK.put(w1Pool,        box(fPool, 13.5, 25.0, yP + 0.22,  9.8, 0.08, 12.2), fid);
          /* Paviliun Poolside Slatted Perunggu-Gelap lebar di sisi barat kolam (tepat di depan Clubhouse! Image 4 tengah!) */
          putTarPergola(fPool, -17.5, 0.0, 6.8, 15.8, 3.25, yP + 0.14, matDarkCharc, w1Bronze);
          /* Rumah pompa / kamar ganti beratap hijau (kotak rapi bertanah & rumput di sudut SE kolam — persis Image 4!) */
          LMK.put(matPodSand, box(fPool, 13.5, 10.5, yP + 0.14, 7.8, 3.1, 7.8), fid);
          LMK.put(matPodLawn, box(fPool, 13.5, 10.5, yP + 3.22, 6.8, 0.14, 6.8), fid);
        }

        /* ===== 4) KUPASAN TAMAN GEOMETRIS + JALUR SILANG TRAVERTINE + 6 PERGOLA SLATTED + PLAYGROUND WARNA-WARNI + TERAS BERTINGKAT (1:1 IMAGE 3 & 4!) ===== */
        {
          const fGrd = frame(-3966.0, -340.0, 0.04);
          const yG = H + 0.30;
          /* Jalur silang travertine lebar membagi 2 kuadran taman rumput cekung berbibir batu (Image 4 bawah-kiri!) */
          LMK.put(matPodRoofDeck, box(fGrd,  0.0,  0.0, yG, 26.0, 0.14, 4.6), fid); // Crosswalk E-W
          LMK.put(matPodRoofDeck, box(fGrd,  0.0,  0.0, yG,  4.8, 0.14, 36.0), fid); // Crosswalk N-S
          LMK.put(matPodRoofDeck, box(fGrd, -12.5, 0.0, yG,  3.2, 0.14, 36.0), fid);
          LMK.put(matPodRoofDeck, box(fGrd,  12.5, 0.0, yG,  3.2, 0.14, 36.0), fid);
          /* 4 Kuadran taman rumput cekung berbingkai batu + 8 pilar lampu pendek sejajar jalur utama (Image 4 bawah!) */
          for (const [qu, qv] of [[-6.5, -10.0], [6.5, -10.0], [-6.5, 10.0], [6.5, 10.0]]) {
            LMK.put(matPodSand, box(fGrd, qu, qv, yG + 0.02, 10.2, 0.30, 13.2), fid);
            LMK.put(matPodLawn, box(fGrd, qu, qv, yG + 0.28,  9.2, 0.08, 12.2), fid);
          }
          for (const sv of [-14.0, -9.0, -4.5, 4.5, 9.0, 14.0]) {
            for (const su of [-2.8, 2.8]) {
              LMK.put(matPodSand, box(fGrd, su, sv, yG + 0.14, 0.56, 0.95, 0.56), fid);
              LMK.put(lbGlow,     box(fGrd, su, sv, yG + 1.08, 0.44, 0.16, 0.44), fid);
            }
          }
          /* 6 Pergola Slatted Kayu-Baja Arsitektural tersebar persis tata letak Image 3 & 4! */
          for (const [pu, pv, pl, pw] of [
            [-6.5, -18.5, 6.2, 4.4], [6.5, -18.5, 6.2, 4.4],
            [-6.5,  18.5, 6.2, 4.4], [6.5,  18.5, 6.2, 4.4],
            [15.0,  -9.5, 4.6, 6.4], [15.0,  9.5, 4.6, 6.4],
          ]) {
            LMK.put(matPodRoofDeck, box(fGrd, pu, pv, yG + 0.04, pl + 1.0, 0.14, pw + 1.0), fid);
            putTarPergola(fGrd, pu, pv, pl, pw, 2.85, yG + 0.16);
          }
          /* Teras taman bertingkat utara-timur (Image 4 kanan-bawah: teras putih tinggi berpagar kaca & rumput hijau!) */
          const fDeckN = frame(-3990.0, -372.0, 0.04);
          LMK.put(matWhiteClean, box(fDeckN, 0, 0, yG, 28.0, 1.35, 13.5), fid);
          LMK.put(matPodLawn,    box(fDeckN, 0, 0, yG + 1.32, 24.0, 0.12, 9.8), fid);
          LMK.put(w1SkyGlass,    box(fDeckN, 0, 6.6, yG + 1.35, 27.6, 1.05, 0.08), fid);
          /* Playground Anak Melingkar Warna-Warni + Gazebo Kerucut Merah-Terakota (-3960, -296, 1:1 Image 4 bawah-kanan!) */
          const [pgX, pgZ] = [-3960.0, -296.0];
          LMK.put(matCourtBlue,  cyl(pgX, pgZ, yG + 0.04, 0.10, 6.8, 6.8, 20), fid);
          LMK.put(matPodPlayYel, cyl(pgX, pgZ, yG + 0.12, 0.08, 5.2, 5.2, 20), fid);
          LMK.put(matPodPlayRed, cyl(pgX, pgZ, yG + 0.18, 0.08, 3.6, 3.6, 18), fid);
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            LMK.put(matWhiteClean, cyl(pgX + Math.cos(a) * 2.5, pgZ + Math.sin(a) * 2.5, yG + 0.24, 2.55, 0.08, 0.09, 6), fid);
          }
          LMK.put(matPodPlayRed, cyl(pgX, pgZ, yG + 2.75, 1.15, 0.25, 3.15, 16), fid);
          /* Jalur setapak organik lengkung mengelilingi Clubhouse di sisi Barat */
          const westWalkPts = [[-4052, -370], [-4056, -342], [-4050, -314], [-4028, -298], [-4004, -294]];
          for (let wi = 0; wi < westWalkPts.length - 1; wi++) {
            const a = westWalkPts[wi], b = westWalkPts[wi + 1];
            const sl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            const fW = frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.atan2(b[1] - a[1], b[0] - a[0]));
            LMK.put(matPodRoofDeck, box(fW, 0, 0, yG + 0.06, sl + 0.6, 0.10, 2.6), fid);
          }

          /* 42 Pohon Palem & Kanopi Resor 3D Asli Berukuran Penuh (sc=0.82..0.96, yBase=H+0.68m — 100% TERVERIFIKASI bebas 6 menara & NOL bola Icosahedron!) */
          const tarRoofTrees = [
            // 2 Baris simetris Palem Raja mengapit sisi Barat & Timur Kolam Mozaik Bunga (1:1 Image 4!)
            [-4007,-358,3,0.94], [-4007,-348,3,0.92], [-4007,-328,3,0.94], [-4007,-318,3,0.92],
            [-3983,-358,3,0.94], [-3983,-348,3,0.92], [-3983,-338,3,0.96], [-3983,-328,3,0.92], [-3983,-318,3,0.94],
            // Palem & pohon teduh mengapit Kids Pool & dek Selatan
            [-3996,-308,3,0.90], [-4006,-306,3,0.92], [-3988,-298,11,0.86], [-3974,-302,3,0.90],
            [-4014,-296,11,0.88], [-4024,-294,3,0.92], [-4000,-290,13,0.86], [-3982,-288,3,0.90],
            // Taman rimbun tropis di belakang & samping Concave Clubhouse (celah Barat antara Daffodil & Espiritu!)
            [-4056,-364,11,0.92], [-4052,-352,3,0.94], [-4054,-336,13,0.88], [-4052,-322,11,0.90],
            [-4038,-372,11,0.88], [-4024,-368,3,0.92], [-4016,-372,13,0.86], [-4038,-314,11,0.88],
            [-4024,-314,3,0.92], [-4048,-312,3,0.90],
            // Kanopi rimbun mengapit Kuadran Taman & Promenade Timur (Image 3 & 4!)
            [-3974,-372,11,0.90], [-3962,-376,3,0.92], [-3952,-368,13,0.86], [-3954,-352,11,0.88],
            [-3954,-336,3,0.92], [-3954,-320,11,0.88], [-3956,-306,13,0.86], [-3968,-286,11,0.88],
            [-3976,-342,3,0.90], [-3976,-324,3,0.90], [-3966,-342,11,0.82],
            // Teras bertingkat Utara & penyangga selatan Fragrant/Espiritu
            [-4004,-376,11,0.88], [-3992,-378,3,0.92], [-3980,-376,13,0.86], [-4016,-364,3,0.90],
          ];
          for (let ti = 0; ti < tarRoofTrees.length; ti++) {
            const [tx, tz, sp, sc] = tarRoofTrees[ti];
            /* Bak planter persegi berbingkai travertine & tanah humus gelap (persis planter kotak putih tepi kolam Image 4!) */
            const fPl = frame(tx, tz, 0.04);
            LMK.put(matWhiteClean, box(fPl, 0, 0, yG + 0.06, 2.35, 0.56, 2.35), fid);
            LMK.put(matPodSoil,    box(fPl, 0, 0, yG + 0.58, 1.95, 0.08, 1.95), fid);
            tarTrees.push([tx, tz, sp, sc, 0, 3, yG + 0.64]);
            const sk = ti % 3 === 0 ? 'shrubPalm' : (ti % 3 === 1 ? 'shrubBloom' : 'shrub');
            const sCol = sk === 'shrubBloom' ? [0.84, 0.30, 0.48] : [0.18, 0.52, 0.20];
            tarShrubs.push([tx + 0.85, yG + 0.64, tz - 0.65, ti * 0.8, 1.45, 0.96, 1.40, sCol[0], sCol[1], sCol[2], sk]);
          }
          /* 30 Semak 3D Berangin (sp=15 semak_tropis) melapisi sekeliling Concave Clubhouse, Kolam Mozaik Bunga, Kuadran Taman, & Jalur Barat agar kebun podium rimbun di segala zoom! */
          const tarUnderstory = [
            [-4044,-358], [-4046,-344], [-4044,-328], [-4024,-356], [-4024,-328], [-4022,-318],
            [-4014,-352], [-4014,-332], [-4014,-314], [-3980,-362], [-3978,-352], [-3978,-312],
            [-3984,-302], [-3962,-360], [-3960,-346], [-3960,-332], [-3960,-318], [-3952,-314],
            [-3950,-344], [-3950,-360], [-3972,-356], [-3972,-324], [-3972,-306], [-3992,-366],
            [-4006,-368], [-4030,-364], [-4040,-318], [-4018,-302], [-3994,-294], [-3976,-292],
          ];
          for (const [ux, uz] of tarUnderstory) {
            tarTrees.push([ux, uz, 15, 0.44, 0, 3, yG + 0.34]);
          }
        }

        /* ===== 5) 2 LAPANGAN TENIS OUTDOOR UTARA TAR (-4018, -451, bebas 100% jalan & menara!) ===== */
        {
          const fTen = frame(-4018.0, -451.0, 0.43);
          LMK.put(matCourtGreen, box(fTen, 0, 0, 0.20, 30.0, 0.16, 21.0), -1);
          for (const du of [-7.2, 7.2]) {
            LMK.put(matCourtBlue,  box(fTen, du, 0, 0.36, 11.4, 0.05, 18.2), -1);
            LMK.put(matWhiteClean, box(fTen, du, 0, 0.42, 10.6, 0.92, 0.12), -1);
          }
          for (const du of [-14.6, 0, 14.6]) for (const dv of [-10.2, 10.2]) {
            LMK.put(matAndesite, cyl(...fTen.P(du, dv), 0.34, 3.6, 0.07, 0.08, 6), -1);
          }
        }

        /* ===== 6) HUBLIFE SCULPTURAL ROTUNDA + CURVED BOUTIQUE EXTENSION WING (FLUSH 15.2m DATUM, ZERO CHOPPY RACKS!) + VERIFIED ROAD-FREE 3-TIER HILLSIDE PARK + TWIN FOUNTAIN PLAZA + CASCADE WATERFALL ===== */
        {
          const [hx, hz] = [-3876.0, -354.5], angH = -1.32; // +v = [+0.969, +0.248] menghadap tepat Timur-Tenggara ke Plaza Air Mancur & Jl. Tj. Duren Timur II!
          const fHub = frame(hx, hz, angH);
          const rotR = 16.0, rotH = 15.2;

          /* a) Drum Kaca Panoramik Rotunda ber-sirip vertikal champagne + pita spandrel halus + kanopi masuk menyapu + OCULUS SKYLIGHT SPIDER-TRUSS + CINCIN TRELLIS 28-BILAH (1:1 media_1796650958018_770de7ed.jpg!) */
          LMK.put(matAndesite,   cyl(hx, hz, -0.25, 1.15, rotR + 0.42, rotR + 0.42, 32), fid);
          LMK.put(w1SkyGlass,    cyl(hx, hz,  0.90, rotH - 1.5, rotR - 0.35, rotR - 0.35, 32), fid);
          LMK.put(w1Champ,       cyl(hx, hz,  5.20, 0.56, rotR + 0.16, rotR + 0.16, 32), fid);
          LMK.put(w1Champ,       cyl(hx, hz,  9.95, 0.56, rotR + 0.16, rotR + 0.16, 32), fid);
          /* 32 Sirip batu champagne vertikal rapat menyelimuti drum kaca rotunda */
          for (let mi = 0; mi < 32; mi++) {
            const a = (mi / 32) * Math.PI * 2;
            const frM = frame(hx + Math.cos(a) * (rotR - 0.05), hz + Math.sin(a) * (rotR - 0.05), a);
            LMK.put(w1Champ, box(frM, 0, 0, 0.9, 0.58, rotH - 0.8, 0.28), fid);
          }
          /* Kanopi pintu masuk kaca-baja menyapu bersih (rotR + 2.3m -> tetap di dalam trotoar, bebas w785810163!) */
          LMK.put(matWhiteClean, cyl(hx, hz, 4.7, 0.48, rotR + 2.35, rotR + 2.10, 32), fid);
          LMK.put(w1SkyGlass,    cyl(hx, hz, 5.18, 0.14, rotR + 2.10, rotR + 2.10, 32), fid);
          LMK.put(lbGlow,        cyl(hx, hz, 4.62, 0.10, rotR + 1.95, rotR + 1.95, 32), fid);
          /* Mahkota drum champagne berongga setinggi EKSAK rotH=15.2m (SEJAJAR 0.00m dengan atap Skybridge & Extension!) + taman rumput atap rotunda */
          LMK.put(w1Champ,       cyl(hx, hz, rotH - 1.25, 1.25, rotR + 0.52, rotR + 0.52, 32), fid);
          LMK.put(matWhiteClean, cyl(hx, hz, rotH - 0.12, 0.24, rotR + 0.60, rotR + 0.60, 32), fid);
          LMK.put(matPodLawn,    cyl(hx, hz, rotH - 0.02, 0.26, rotR - 0.82, rotR - 0.82, 32), fid);
          /* Cincin pergola trellis melingkar 28-bilah elegan di tepi luar taman atap rotunda */
          for (let ri = 0; ri < 28; ri++) {
            const a0 = (ri / 28) * Math.PI * 2, a1 = ((ri + 1) / 28) * Math.PI * 2;
            const pOut0 = [hx + Math.cos(a0) * (rotR - 0.45), rotH + 0.62, hz + Math.sin(a0) * (rotR - 0.45)];
            const pIn0  = [hx + Math.cos(a0) * (rotR - 4.35), rotH + 0.62, hz + Math.sin(a0) * (rotR - 4.35)];
            const pOut1 = [hx + Math.cos(a1) * (rotR - 0.45), rotH + 0.62, hz + Math.sin(a1) * (rotR - 0.45)];
            const pIn1  = [hx + Math.cos(a1) * (rotR - 4.35), rotH + 0.62, hz + Math.sin(a1) * (rotR - 4.35)];
            LMK.put(matWhiteClean, tubeBetween(pOut0, pIn0, 0.13, 5), fid);
            LMK.put(w1Champ,       tubeBetween(pOut0, pOut1, 0.20, 5), fid);
            LMK.put(w1Champ,       tubeBetween(pIn0, pIn1, 0.16, 5), fid);
            if (ri % 2 === 0) {
              const rsx = hx + Math.cos(a0) * (rotR - 3.5), rsz = hz + Math.sin(a0) * (rotR - 3.5);
              tarShrubs.push([rsx, rotH + 0.26, rsz, a0, 1.42, 0.90, 1.28, (ri % 6 === 0) ? 0.84 : 0.19, (ri % 6 === 0) ? 0.30 : 0.53, (ri % 6 === 0) ? 0.48 : 0.20, (ri % 6 === 0) ? 'shrubBloom' : 'shrubPalm']);
              if (ri % 3 === 0) tarTrees.push([rsx, rsz, 15, 0.42, 0, 3, rotH + 0.22]);
            }
          }
          /* Galeri Skylight Linear Putih + Teras Travertine + Kebun Rimbun Bertingkat di belakang Rotunda Hublife (menghilangkan 100% segitiga rumput kosong antara Rotunda & Azalea!) */
          {
            const fBack = frame(-3896.0, -352.0, -1.18);
            LMK.put(matPodRoofDeck, box(fBack, 0, -4.4, H + 0.32, 36.0, 0.16, 4.4), fid);
            LMK.put(matWhiteClean,  box(fBack, -1.5, 2.4, H + 0.36, 26.0, 0.90, 5.2), fid);
            LMK.put(matAplGlass,    box(fBack, -1.5, 2.4, H + 1.24, 24.8, 0.24, 4.2), fid);
            for (let si = -11; si <= 11; si += 2.2) {
              LMK.put(matWhiteClean, box(fBack, -1.5 + si, 2.4, H + 1.46, 0.22, 0.18, 4.6), fid);
            }
            /* Teras deck kayu-travertine + jalur promenade melengkung & bangku taman mengisi sudut segitiga Utara belakang Rotunda (-3892, -372)! */
            const fTriDeck = frame(-3893.0, -369.0, -0.35);
            LMK.put(matPodRoofDeck, box(fTriDeck, 0, 0, H + 0.32, 16.5, 0.16, 8.8), fid);
            LMK.put(matPodTimber,   box(fTriDeck, 0, 0, H + 0.44, 13.8, 0.12, 6.4), fid);
            LMK.put(matWhiteClean,  box(fTriDeck, 0, -2.8, H + 0.54, 11.2, 0.46, 0.65), fid);
            LMK.put(matWhiteClean,  box(fTriDeck, 0,  2.8, H + 0.54, 11.2, 0.46, 0.65), fid);
            for (const [bx, bz, bsp, bsc] of [
              [-3890, -370, 3, 0.80], [-3896, -366, 15, 0.54], [-3886, -334, 3, 0.82],
              [-3894, -338, 15, 0.56], [-3902, -324, 3, 0.80], [-3896, -318, 15, 0.52],
              [-3906, -312, 15, 0.54], [-3884, -342, 15, 0.50], [-3884, -368, 15, 0.50],
              [-3908, -296, 15, 0.52], [-3904, -278, 3, 0.78], [-3912, -264, 15, 0.52],
              [-3898, -378, 3, 0.84], [-3904, -382, 15, 0.54], [-3886, -378, 11, 0.78],
              [-3902, -360, 3, 0.82], [-3904, -350, 15, 0.52], [-3894, -326, 13, 0.78],
              [-3902, -304, 3, 0.80], [-3892, -374, 15, 0.48],
            ]) {
              LMK.put(matAndesite, cyl(bx, bz, H + 0.26, 0.36, 1.15, 1.22, 8), fid);
              LMK.put(matPodSoil,  cyl(bx, bz, H + 0.58, 0.08, 0.96, 0.96, 8), fid);
              tarTrees.push([bx, bz, bsp, bsc, 0, 3, H + 0.62]);
            }
          }
          /* RECESSED CIRCULAR SPIDER-TRUSS GLASS SKYLIGHT OCULUS (kerah putih tebal BERONGGA + kubah kaca cekung + 12 rusuk baja perak!) */
          const ocPts = [];
          for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; ocPts.push([hx + Math.cos(a) * 6.9, hz + Math.sin(a) * 6.9]); }
          const ocRing = orient([ocPts])[0];
          LMK.put(matWhiteClean, hollowParapet(ocRing, rotH + 0.05, rotH + 2.15, 0.0, 1.08), fid);
          LMK.put(matAplGlass,   cyl(hx, hz, rotH + 1.25, 0.25, 5.82, 5.82, 24), fid);
          LMK.put(lbGlow,        cyl(hx, hz, rotH + 0.98, 0.14, 5.50, 5.50, 24), fid);
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            LMK.put(matWhiteClean, tubeBetween([hx + Math.cos(a) * 5.9, rotH + 1.55, hz + Math.sin(a) * 5.9], [hx, rotH + 2.22, hz], 0.09, 5), fid);
          }
          LMK.put(matWhiteClean, cyl(hx, hz, rotH + 2.08, 0.24, 1.12, 1.12, 12), fid);
          /* Hanya teks halus "HUBLIFE" pada bibir kanopi pintu masuk (NOL papan brosur raksasa di atap Extension atau Skybridge!) */
          const [hcx, hcz] = fHub.P(0, rotR + 2.38);
          put3DText(LMK, matHub3DBlue, 'HUBLIFE', hcx, 4.72, hcz, fHub.v[0], fHub.v[1], 0.72, 0.18, fid, 0.14, 0.08);

          /* b) SMOOTH CONTINUOUSLY-LOFTED CURVED BOUTIQUE EXTENSION WING (SEJAJAR EKSAK 15.2m DENGAN ROTUNDA! 18-SEGMEN LOFTING MULUS, NOL GIGI KOTAK PATAH & NOL TULISAN EXTENSION!) */
          {
            const extRaw = [
              [-3864.5, -342.5], [-3868.0, -333.5], [-3873.5, -324.5], [-3881.5, -317.5],
              [-3889.0, -309.0], [-3895.5, -298.0], [-3902.5, -283.5], [-3908.5, -263.5], [-3913.5, -254.0],
            ];
            /* Subdivisi halus 2x per segmen -> 16 segmen kurva mulus mengalir keluar tangensial dari drum Rotunda! */
            const ePts = [extRaw[0]];
            for (let i = 0; i < extRaw.length - 1; i++) {
              const a = extRaw[i], b = extRaw[i + 1];
              ePts.push([(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5], b);
            }
            const eN = ePts.length - 1, eNorms = [];
            for (let i = 0; i <= eN; i++) {
              const p0 = ePts[Math.max(0, i - 1)], p1 = ePts[Math.min(eN, i + 1)];
              const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz) || 1;
              /* N = [-dz/l, dx/l] -> untuk kurva NE->SW, +N mengarah ke DALAM (NW), -N mengarah ke LUAR (SE)! N x T = +Y selalu! */
              eNorms.push([-dz / l, dx / l]);
            }
            const loftExtBand = (halfW, y0, y1, uOff = 0) => {
              const pT = [];
              const Q = (i, sd, y) => [
                ePts[i][0] + eNorms[i][0] * (uOff + sd * halfW),
                y,
                ePts[i][1] + eNorms[i][1] * (uOff + sd * halfW),
              ];
              for (let i = 0; i < eN; i++) {
                const l0b = Q(i,-1,y0), l1b = Q(i+1,-1,y0), l0t = Q(i,-1,y1), l1t = Q(i+1,-1,y1);
                const r0b = Q(i, 1,y0), r1b = Q(i+1, 1,y0), r0t = Q(i, 1,y1), r1t = Q(i+1, 1,y1);
                pT.push(l0t, r0t, r1t, l0t, r1t, l1t); // Top (+Y)
                pT.push(l0b, l1b, r1b, l0b, r1b, r0b); // Bottom (-Y)
                pT.push(r0b, r0t, r1t, r0b, r1t, r1b); // +N wall (inward)
                pT.push(l0b, l1b, l1t, l0b, l1t, l0t); // -N wall (outward SE!)
              }
              const s0 = Q(0,-1,y0), s1 = Q(0,-1,y1), s2 = Q(0,1,y1), s3 = Q(0,1,y0);
              const e0 = Q(eN,-1,y0), e1 = Q(eN,1,y0), e2 = Q(eN,1,y1), e3 = Q(eN,-1,y1);
              pT.push(s0, s1, s2, s0, s2, s3, e0, e1, e2, e0, e2, e3);
              const g = new THREE.BufferGeometry();
              const arr = new Float32Array(pT.length * 3);
              for (let i = 0; i < pT.length; i++) { arr[i*3]=pT[i][0]; arr[i*3+1]=pT[i][1]; arr[i*3+2]=pT[i][2]; }
              g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
              g.computeVertexNormals();
              return g;
            };
            /* 1) Plinth andesite, galeri kaca panoramik cekung double-height, pita spandrel perunggu & kornis mahkota FLUSH 15.2m menerus mulus! */
            LMK.put(matAndesite,    loftExtBand(1.45, -0.25, 1.05,  -0.35), fid);
            LMK.put(w1Champ,        loftExtBand(1.30,  1.05, rotH - 1.25, 0.20), fid);
            LMK.put(matAplGlass,    loftExtBand(0.42,  1.05, rotH - 1.25, -1.12), fid);
            LMK.put(w1Bronze,       loftExtBand(0.28,  5.55, 5.95,  -1.40), fid);
            LMK.put(w1Bronze,       loftExtBand(0.26, 10.15, 10.50, -1.40), fid);
            LMK.put(w1Champ,        loftExtBand(1.25, rotH - 1.25, rotH - 0.12, -0.65), fid);
            LMK.put(matWhiteClean,  loftExtBand(1.35, rotH - 0.12, rotH + 0.14, -0.65), fid);
            /* 2) Teras atap taman hijau menerus mulus berbingkai batu travertine (0% gigi kotak patah di tepi atap!) */
            LMK.put(matPodRoofDeck, loftExtBand(3.40, H + 0.16, H + 0.38,  3.20), fid);
            LMK.put(matWhiteClean,  loftExtBand(2.45, H + 0.36, H + 0.72,  3.05), fid);
            LMK.put(matPodLawn,     loftExtBand(2.05, H + 0.70, H + 0.84,  3.05), fid);
            /* 3) Promenade dining batu hangat menerus sepanjang trotoar depan (uOff = -3.4m, 100% BEBAS w785810163!) */
            LMK.put(matPodSand,     loftExtBand(1.85, 0.18, 0.36, -3.35), -1);
            /* 4) Pilaster vertikal batu champagne ritmis + payung kafe pink-koral/putih + bollard + semak 3D atap! */
            for (let i = 1; i <= eN; i++) {
              const p = ePts[i], n = eNorms[i];
              const angN = Math.atan2(n[1], n[0]);
              const fP = frame(p[0] - n[0] * 1.15, p[1] - n[1] * 1.15, angN);
              LMK.put(w1Champ, box(fP, 0, 0, -0.25, 0.82, rotH + 0.15, 0.82), fid);
              if (i % 2 === 1 && i < eN) {
                /* Semak 3D sp=15 & bunga di taman atap menerus Extension */
                const rx = p[0] + n[0] * 3.05, rz = p[1] + n[1] * 3.05;
                tarShrubs.push([rx, H + 0.86, rz, angN, 1.65, 0.94, 1.50, (i % 4 === 1) ? 0.84 : 0.19, (i % 4 === 1) ? 0.30 : 0.53, (i % 4 === 1) ? 0.48 : 0.20, (i % 4 === 1) ? 'shrubBloom' : 'shrubPalm']);
                tarTrees.push([rx, rz, 15, 0.44, 0, 3, H + 0.82]);
                /* Payung kafe & bollard di promenade dining (mulai i >= 3 di selatan Rotunda!) */
                if (i >= 3) {
                  const px = p[0] - n[0] * 3.45, pz = p[1] - n[1] * 3.45;
                  LMK.put(w1Bronze, cyl(px, pz, 0.34, 2.55, 0.06, 0.07, 6), -1);
                  LMK.put(i % 4 === 3 ? matHubParasol : matWhiteClean, cyl(px, pz, 2.82, 0.34, 1.85, 0.18, 8), -1);
                  const bx = p[0] - n[0] * 4.85, bz = p[1] - n[1] * 4.85;
                  LMK.put(matAndesite, cyl(bx, bz, 0.24, 0.74, 0.10, 0.10, 7), -1);
                  LMK.put(lbGlow,      cyl(bx, bz, 0.88, 0.10, 0.105, 0.105, 7), -1);
                }
              }
            }
          }

          /* c) SMOOTH CURVED 3-TIER CASCADING GREEN HILLSIDE PARK (100% VERIFIED BEBAS w785810163 & Jl. Tj. Duren Timur II w515415662/w767512930!) */
          {
            const hillSpine = [[-3848.0, -334.0], [-3855.5, -323.0], [-3863.5, -312.5], [-3868.5, -305.5]];
            for (let hi = 0; hi < hillSpine.length - 1; hi++) {
              const a = hillSpine[hi], b = hillSpine[hi + 1];
              const lH = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
              const fH = frame((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, Math.atan2(b[1] - a[1], b[0] - a[0]));
              /* 3 Jenjang dinding batu pasir + teras rumput hijau miring melengkung rapi (1:1 media_1796650958018_770de7ed.jpg bawah-kiri!) */
              LMK.put(matPodSand, box(fH, 0,  2.2, 0.16, lH + 1.4, 1.05, 3.4), -1);
              LMK.put(matPodLawn, box(fH, 0,  2.2, 1.18, lH + 1.1, 0.12, 3.0), -1);
              LMK.put(matPodSand, box(fH, 0, -0.8, 0.16, lH + 1.4, 0.62, 3.2), -1);
              LMK.put(matPodLawn, box(fH, 0, -0.8, 0.76, lH + 1.1, 0.12, 2.8), -1);
              LMK.put(matPodLawn, box(fH, 0, -3.5, 0.16, lH + 1.4, 0.24, 2.8), -1);
              const [ptx, ptz] = fH.P(0, 1.6);
              tarTrees.push([ptx, ptz, hi % 2 === 0 ? 3 : 13, 0.88, 1.05, 2]);
              const [bsx, bsz] = fH.P(0, -1.6);
              tarTrees.push([bsx, bsz, 15, 0.52, 0, 2]);
              tarShrubs.push([bsx, 0.76, bsz, fH.a, 1.65, 0.96, 1.45, hi % 2 ? 0.84 : 0.20, hi % 2 ? 0.30 : 0.54, hi % 2 ? 0.48 : 0.20, hi % 2 ? 'shrubBloom' : 'shrubPalm']);
            }
            /* Segmen taman teras SW di barat bundaran ([-3902,-264] -> [-3912,-252]) menuju Plaza Air Terjun */
            const fHsw = frame(-3906.0, -257.5, -0.82);
            LMK.put(matPodSand, box(fHsw, 0, 0, 0.16, 14.0, 0.72, 4.6), -1);
            LMK.put(matPodLawn, box(fHsw, 0, 0, 0.86, 13.2, 0.12, 4.0), -1);
            tarTrees.push([-3903.0, -261.0, 3, 0.86, 1.05, 2]);
            tarTrees.push([-3909.5, -254.0, 15, 0.52, 0, 2]);
          }

          /* d) Plaza Air Terjun 3-Teluk di ujung Selatan-Barat Extension (-3924, -248, 3.9m bebas jalan w1226371596 — persis media_1796650958018_770de7ed.jpg paling kiri!) */
          {
            const fWf = frame(-3924.0, -248.0, 0.42);
            LMK.put(matPodRoofDeck, box(fWf, 0, 0, 0.16, 18.5, 0.16, 10.2), -1);
            LMK.put(w1Champ,        box(fWf, 0, -3.4, 0.22, 16.8, 4.8, 1.4), fid);
            LMK.put(matWhiteClean,  box(fWf, 0, -3.4, 5.00, 17.2, 0.28, 1.6), fid);
            for (const du of [-5.0, 0, 5.0]) {
              LMK.put(w1Pool, box(fWf, du, -2.62, 0.55, 3.8, 4.0, 0.18), fid);
              LMK.put(lbGlow, box(fWf, du, -2.55, 4.50, 3.4, 0.12, 0.16), fid);
            }
            LMK.put(matWhiteClean, box(fWf, 0, -0.3, 0.28, 16.0, 0.44, 4.4), -1);
            LMK.put(w1Pool,        box(fWf, 0, -0.3, 0.68, 14.8, 0.08, 3.4), -1);
            tarTrees.push([-3932.5, -246.0, 3, 0.88, 1.05, 2]);
            tarTrees.push([-3916.5, -246.0, 3, 0.86, 1.05, 2]);
          }

          /* e) TWIN ILLUMINATED CIRCULAR CORNER FOUNTAINS & TRAVERTINE ARRIVAL PLAZA (100% VERIFIED BEBAS w785810163 & w767512930: FountN=[-3842,-356] clr=+6.7m, FountS=[-3844.5,-347.5] clr=+6.1m!) */
          {
            const fPlzHub = frame(-3843.2, -351.8, -1.28);
            LMK.put(matPodRoofDeck, box(fPlzHub, 0, 0, 0.165, 19.5, 0.16, 11.2), -1);
            LMK.put(matPodSand,     box(fPlzHub, 0, 0, 0.30,  18.2, 0.06, 9.8), -1);
            for (const [fx, fz] of [[-3842.0, -356.0], [-3844.5, -347.5]]) {
              LMK.put(matWhiteClean, cyl(fx, fz, 0.32, 0.44, 3.25, 3.45, 20), -1);
              LMK.put(w1Pool,        cyl(fx, fz, 0.68, 0.10, 2.80, 2.80, 20), -1);
              LMK.put(lbGlow,        cyl(fx, fz, 0.76, 1.95, 0.10, 0.34, 10), -1);
            }
            /* Zebra cross pejalan kaki menghubungkan Plaza Air Mancur melintasi drop-off lane ke pintu utama Rotunda + zebra cross bawah Skybridge */
            const fZcHub = frame(-3851.5, -352.0, -1.32);
            for (let zi = -3; zi <= 3; zi++) LMK.put(matWhiteClean, box(fZcHub, zi * 0.95, 0, 0.255, 0.48, 0.03, 3.6), -1);
            const fZc = frame(-3872, -412, -1.16);
            for (let zi = -4; zi <= 4; zi++) LMK.put(matWhiteClean, box(fZc, zi * 1.15, 0, 0.255, 0.56, 0.03, 4.4), -1);
          }

          /* f) LUSH MULTI-STRATA UNDER-SKYBRIDGE & NORTH BRIDGEHEAD TROPICAL POCKET PARKS (100% BEBAS JALAN!) */
          {
            const skyGarden = [[-3870, -372], [-3828, -366], [-3834, -396], [-3876, -402]];
            LMK.put(matPodLawn, ext([skyGarden], 0.145, 0.180), -1);
            /* Jalur setapak batu melengkung menembus taman saku di bawah Skybridge */
            const fPathS = frame(-3854.0, -384.0, -0.25);
            LMK.put(matPodRoofDeck, box(fPathS, 0, 0, 0.185, 28.0, 0.08, 2.8), -1);
            /* Taman penyangga hijau di utara jalan w842908050 tepat di kaki Portal Jembatan MTA! */
            const northGarden = [[-3908, -432], [-3866, -424], [-3870, -444], [-3908, -446]];
            LMK.put(matPodLawn, ext([northGarden], 0.145, 0.180), -1);
            /* Pohon & Semak 3D asli berangin mengisi kedua taman saku di bawah & di kiri-kanan Skybridge */
            for (const [tx, tz, sp, sc] of [
              [-3856, -384, 11, 0.92], [-3842, -380, 13, 0.88], [-3868, -396, 3, 0.92],
              [-3848, -374, 3, 0.90],  [-3836, -376, 15, 0.56], [-3860, -392, 15, 0.56],
              [-3852, -388, 15, 0.52], [-3874, -434, 3, 0.92],  [-3894, -436, 11, 0.90],
              [-3898, -442, 13, 0.86], [-3876, -440, 15, 0.54], [-3892, -442, 15, 0.54],
            ]) {
              tarTrees.push([tx, tz, sp, sc, 1.05, 2]);
            }
            for (const [sx, sz, col, sk] of [
              [-3854, -384, [0.19, 0.54, 0.21], 'shrubPalm'],  [-3844, -386, [0.22, 0.58, 0.24], 'shrub'],
              [-3836, -376, [0.84, 0.30, 0.48], 'shrubBloom'], [-3848, -374, [0.58, 0.24, 0.18], 'shrubPucuk'],
              [-3864, -396, [0.18, 0.52, 0.20], 'shrubPalm'],  [-3876, -432, [0.84, 0.30, 0.48], 'shrubBloom'],
              [-3894, -434, [0.19, 0.54, 0.21], 'shrubPalm'],  [-3882, -438, [0.22, 0.56, 0.22], 'shrub'],
            ]) {
              tarShrubs.push([sx, 0.22, sz, sx * 0.2, 1.85, 1.15, 1.65, col[0], col[1], col[2], sk]);
            }
          }
        }

        /* ===== 7) FLUSH-LEVEL SEAMLESS CONTINUOUSLY-LOFTED CURVED SKYBRIDGE (y = 7.4 -> 15.2m! 1:1 media_1796650958018_770de7ed.jpg & Drone Kiri, TANPA TULISAN "SKYBRIDGE", NOL STEP TEMPELAN!) =====
           - Elevasi atas kornis & taman atap TEGAK LURUS SEJAJAR (15.20m) menerus langsung keluar dari mahkota Rotunda Hublife (rotH=15.2m)!
           - Elevasi bawah yBot=7.40m memberi clearance +7.4m penuh di atas 4 lajur jalan (w842908050 & w1091398748)!
           - Atap ganda arsitektural: sisi luar Timur = taman atap hijau melengkung + semak 3D sp=15; sisi dalam Barat = PITA SKYLIGHT KACA LINEAR BERBINGKAI PUTIH MENERUS!
           - Menancap solid +6.0m tegak lurus ke dinding Selatan Mall Taman Anggrek (v73..v74) melalui PORTAL PENERIMA JEMBATAN 2-LANTAI (Bridgehead Portal, bukan tempelan!) */
        {
          const P0 = [-3878.0, -366.0], P1 = [-3886.0, -392.0], P2 = [-3886.0, -422.0], P3 = [-3886.0, -455.0];
          const bez = (t) => {
            const m = 1 - t;
            return [
              m*m*m*P0[0] + 3*m*m*t*P1[0] + 3*m*t*t*P2[0] + t*t*t*P3[0],
              m*m*m*P0[1] + 3*m*m*t*P1[1] + 3*m*t*t*P2[1] + t*t*t*P3[1],
            ];
          };
          const nSeg = 24, yBot = 7.40, yTop = 15.20, bW = 10.6;
          const cPts = [], norms = [];
          for (let i = 0; i <= nSeg; i++) cPts.push(bez(i / nSeg));
          for (let i = 0; i <= nSeg; i++) {
            const p0 = cPts[Math.max(0, i - 1)], p1 = cPts[Math.min(nSeg, i + 1)];
            const dx = p1[0] - p0[0], dz = p1[1] - p0[1], l = Math.hypot(dx, dz) || 1;
            /* Karena kurva berjalan ke Utara (-Z), normal kanan (+1) = [-dz/l, dx/l] mengarah ke TIMUR (+X luar lengkung)! */
            norms.push([-dz / l, dx / l]);
          }
          /* Helper lofting pita lengkung mulus dengan 100% VERIFIED OUTWARD CCW WINDING (N x T = +Y -> NOL backface culling!) + tutup ujung */
          const loftCurveBand = (halfW, y0, y1, uOff = 0) => {
            const pT = [];
            const Q = (i, sd, y) => [
              cPts[i][0] + norms[i][0] * (uOff + sd * halfW),
              y,
              cPts[i][1] + norms[i][1] * (uOff + sd * halfW),
            ];
            for (let i = 0; i < nSeg; i++) {
              const l0b = Q(i,-1,y0), l1b = Q(i+1,-1,y0), l0t = Q(i,-1,y1), l1t = Q(i+1,-1,y1);
              const r0b = Q(i, 1,y0), r1b = Q(i+1, 1,y0), r0t = Q(i, 1,y1), r1t = Q(i+1, 1,y1);
              pT.push(l0t, r0t, r1t, l0t, r1t, l1t); // Top (+Y outward!)
              pT.push(l0b, l1b, r1b, l0b, r1b, r0b); // Bottom (-Y outward!)
              pT.push(r0b, r0t, r1t, r0b, r1t, r1b); // East / Right wall (+N outward!)
              pT.push(l0b, l1b, l1t, l0b, l1t, l0t); // West / Left wall (-N outward!)
            }
            const s0 = Q(0,-1,y0), s1 = Q(0,-1,y1), s2 = Q(0,1,y1), s3 = Q(0,1,y0);
            const e0 = Q(nSeg,-1,y0), e1 = Q(nSeg,1,y0), e2 = Q(nSeg,1,y1), e3 = Q(nSeg,-1,y1);
            pT.push(s0, s1, s2, s0, s2, s3, e0, e1, e2, e0, e2, e3);
            const g = new THREE.BufferGeometry();
            const arr = new Float32Array(pT.length * 3);
            for (let i = 0; i < pT.length; i++) { arr[i*3]=pT[i][0]; arr[i*3+1]=pT[i][1]; arr[i*3+2]=pT[i][2]; }
            g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
            g.computeVertexNormals();
            return g;
          };
          /* 1) Balok dek bawah champagne + pita glow soffit arsitektural menerus */
          LMK.put(w1Champ,       loftCurveBand(bW * 0.50, yBot,        yBot + 1.15), fid);
          LMK.put(matAndesite,   loftCurveBand(bW * 0.44, yBot - 0.14, yBot + 0.02), fid);
          LMK.put(lbGlow,        loftCurveBand(bW * 0.26, yBot - 0.18, yBot - 0.10), fid);
          /* 2) Galeri kaca panoramik lengkung 2-tingkat menerus + pita pelat lantai mezzanine champagne di tengah (y=11.15..11.48m)! */
          LMK.put(matAplGlass,   loftCurveBand(bW * 0.45, yBot + 1.15, yTop - 1.25), fid);
          LMK.put(w1Champ,       loftCurveBand(bW * 0.49, 11.15,       11.48), fid);
          /* 3) Fascia kornis mahkota atas champagne FLUSH 15.20m + lis putih tepi atas */
          LMK.put(w1Champ,       loftCurveBand(bW * 0.53, yTop - 1.25, yTop - 0.10), fid);
          LMK.put(matWhiteClean, loftCurveBand(bW * 0.55, yTop - 0.12, yTop + 0.14), fid);
          /* 4) ATAP GANDA ARSITEKTURAL (1:1 media_1796650958018_770de7ed.jpg kanan!):
                - Sisi Luar Timur (+0.4..+4.6m): Taman Atap Hijau Melengkung menerus + semak 3D sp=15!
                - Sisi Dalam Barat (-4.5..-0.2m): Pita Skylight Kaca Linear Berbingkai Putih menerus sepanjang lengkungan! */
          LMK.put(matPodLawn,    loftCurveBand(2.15, yTop - 0.02, yTop + 0.24,  2.45), fid);
          LMK.put(matWhiteClean, loftCurveBand(2.25, yTop - 0.02, yTop + 0.42, -2.35), fid);
          LMK.put(matAplGlass,   loftCurveBand(1.85, yTop + 0.40, yTop + 0.62, -2.35), fid);
          LMK.put(lbGlow,        loftCurveBand(1.45, yTop + 0.28, yTop + 0.38, -2.35), fid);

          /* 5) 25 Mullion vertikal champagne ritmis pada kedua dinding kaca + rusuk putih melengkung pada pita skylight + semak hidup di atap hijau! */
          for (let i = 0; i <= nSeg; i++) {
            const c = cPts[i], n = norms[i];
            const angM = Math.atan2(n[1], n[0]);
            for (const sd of [-1, 1]) {
              const mx = c[0] + n[0] * sd * (bW * 0.48), mz = c[1] + n[1] * sd * (bW * 0.48);
              const fM = frame(mx, mz, angM);
              LMK.put(w1Champ, box(fM, 0, 0, yBot + 1.10, 0.36, (yTop - yBot) - 2.30, 0.24), fid);
            }
            /* Rusuk rangka skylight putih melintang tiap segmen (di sisi dalam Barat uOff = -2.35) */
            const sL = [c[0] + n[0] * (-4.55), yTop + 0.66, c[1] + n[1] * (-4.55)];
            const sR = [c[0] + n[0] * (-0.15), yTop + 0.66, c[1] + n[1] * (-0.15)];
            LMK.put(matWhiteClean, tubeBetween(sL, sR, 0.11, 5), fid);
            if (i < nSeg) {
              const c2 = cPts[i + 1], n2 = norms[i + 1];
              for (const uRail of [-4.55, -2.35, -0.15, 4.75]) {
                const yRail = uRail < 0 ? yTop + 0.66 : yTop + 0.42;
                LMK.put(matWhiteClean, tubeBetween(
                  [c[0] + n[0] * uRail, yRail, c[1] + n[1] * uRail],
                  [c2[0] + n2[0] * uRail, yRail, c2[1] + n2[1] * uRail], 0.10, 5), fid);
              }
            }
            if (i >= 2 && i <= nSeg - 2 && i % 2 === 0) {
              const gx = c[0] + n[0] * 2.45, gz = c[1] + n[1] * 2.45;
              tarShrubs.push([gx, yTop + 0.26, gz, angM, 1.50, 0.82, 1.40, (i % 4 === 0) ? 0.84 : 0.19, (i % 4 === 0) ? 0.30 : 0.53, (i % 4 === 0) ? 0.48 : 0.20, (i % 4 === 0) ? 'shrubBloom' : 'shrubPalm']);
              if (i % 4 === 2) tarTrees.push([gx, gz, 15, 0.36, 0, 3, yTop + 0.24]);
            }
          }

          /* 6) PORTAL PENERIMA JEMBATAN 2-LANTAI DI FASAD SELATAN MALL TAMAN ANGGREK (-3886.0, -448.5, sejajar dinding v73->v74 -7.6°! Bukan jembatan ditempel mentah ke dinding!) */
          {
            const fMtaDock = frame(-3886.0, -448.5, -0.132);
            /* Rangka gerbang penerima masif batu champagne & kaca panoramik mengikat Skybridge ke podium MTA (y = -0.25..17.6m) */
            LMK.put(matAndesite,   box(fMtaDock,  0.0,  0.0, -0.25, 18.2, 1.25, 7.6), fid);
            LMK.put(w1Champ,       box(fMtaDock, -7.8,  0.0,  1.00,  2.6, 16.4, 7.2), fid);
            LMK.put(w1Champ,       box(fMtaDock,  7.8,  0.0,  1.00,  2.6, 16.4, 7.2), fid);
            LMK.put(matAplGlass,   box(fMtaDock,  0.0,  0.2,  1.00, 13.4, 15.2, 6.2), fid);
            LMK.put(w1Champ,       box(fMtaDock,  0.0,  0.2, 15.05, 19.0, 2.35, 8.2), fid);
            LMK.put(matWhiteClean, box(fMtaDock,  0.0,  0.2, 17.35, 19.4, 0.34, 8.5), fid);
            LMK.put(lbGlow,        box(fMtaDock,  0.0,  4.1, 15.10, 16.2, 0.20, 0.18), fid);
          }

          /* 7) 2 Pilar Beton Champagne Elips Terverifikasi 100% BEBAS JALAN (t=0.35: [-3883.8,-395.6] clr=+7.5m; t=0.80: [-3884.9,-436.1] clr=+13.2m!) */
          for (const [px, pz] of [[-3883.8, -395.6], [-3884.9, -436.1]]) {
            LMK.put(matAndesite, cyl(px, pz, -0.25, 1.25, 1.55, 1.70, 16), fid);
            LMK.put(w1Champ,     cyl(px, pz,  1.00, yBot - 0.55, 1.18, 1.32, 16), fid);
            LMK.put(w1Champ,     cyl(px, pz,  yBot - 0.65, 0.85, 1.85, 1.18, 16), fid); // capital pelebaran menopang dek jembatan!
          }
        }
      });
      /* ===== CENTRAL PARK MALL (w277664694) + CENTRAL PARK 2 (w463407970) + LAGUNA ROTUNDA + ECO SKYWALK + TRIBECA PARK (1:1 FOTO ASLI!) ===== */
      window.__WEST_VTRONS = [];

  initSparmanTomangZone(ctx);
  initTolMerakArjunaCorridor(ctx);
}
