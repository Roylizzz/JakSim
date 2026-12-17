import { PARTS as SATRIO_MALL_PARTS } from './satrio-malls-plan.js';
import { PARTS as RASUNA_PARTS } from './rasuna-epicentrum-plan.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attachCpuDropOnUpload, quantizeMobileGeometry } from '../tile-stream-manager.js';
import { SPATIAL_REGIONS } from '../../core/world-streamer.js';

/* Stage 0 Hero Core: builds Tugu Monas 132m (obelisk, crown, 24K flame, cawan, stairs, Silang Monas, 4 reflecting pools),
   Istiqlal Minaret 96.66m + Dome Mastaka, and Bundaran HI Plaza so Monas & core icons are 100% visible on Frame 1! */
export function initMonasHeroCore(ctx) {
  if (ctx.state._monasHeroDone) return;
  ctx.state._monasHeroDone = true;
  const {
    ARCH, BID, FT, GB, ISQ, KAT_LATTICE, LATTICE, LK, LMK, LMSKIP, ORN, PICK, REC, addFeat, areaR, buildingMat, centroid, domeM, flatPoly, goldM, groundMat, katLatticeM, lampLM, latticeD, latticeM, marble, monasFlameM, monasMarble, monasPlazaMat, orient, parseHex, pts2, scene, setMeta, spireM, squareLathe, stallLM, stoneLM, tileM, waterMat, winIsq, woodLM
  } = ctx;
  const Bp = new GB(), extra = [];
  const monasId = ctx.state.MONAS ? ctx.state.MONAS.id : -1;
  let monasPodiumId = monasId, monasPlazaId = monasId;
  if (ctx.state.MONAS) { // pisahkan fondasi podium, pelataran 257 m, dan tugu agar destruksi tidak mencabut satu set
    const [mcx, mcz] = ctx.state.MONAS.c;
    monasPodiumId = addFeat('b', {
      id: 'monas_podium', n: 'Podium & Museum Monumen Nasional', t: 'museum', plaza: true,
      _rings: ctx.state.MONAS.rings, h: 12, mh: 0, m: 'concrete',
    }, ctx.state.MONAS.c, 12);
    FT[monasPodiumId].hTxt = '6,5 m';
    const plRing = [[mcx - 128.5, mcz - 128.5], [mcx + 128.5, mcz - 128.5], [mcx + 128.5, mcz + 128.5], [mcx - 128.5, mcz + 128.5]];
    monasPlazaId = addFeat('b', {
      id: 'monas_pelataran', n: 'Pelataran Monumen Nasional', t: 'plaza', plaza: true,
      _rings: [plRing], h: 0.3, mh: 0, m: 'concrete',
    }, ctx.state.MONAS.c, 0.3);
    FT[monasPlazaId].hTxt = '0,2 m';
    ctx.state.MONAS.podiumId = monasPodiumId;
    ctx.state.MONAS.plazaId = monasPlazaId;
    // pelataran dasar granit Monas (y = 0,258 m, bersih 1.1 cm di atas strip marmer 0,247 m!)
    const pm = new THREE.Mesh(flatPoly(ctx.state.MONAS.rings, 0.258, monasPodiumId), monasPlazaMat); pm.receiveShadow = true; scene.add(pm); PICK.push(pm);
    Bp.meta = [monasPodiumId, 0, -1, 0]; Bp.walls(ctx.state.MONAS.rings[0], 0, 0.258, [3, 4, 0, 0.258], 3);
  }
  const CAWAN = [];
  const idSeed = id => {
    const s = String(id ?? '');
    let n = parseInt(s.slice(1), 10);
    if (!Number.isFinite(n)) {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      n = h;
    }
    return ((Math.abs(n) % 997) / 997) * 50 + 1;
  };
  for (const p of REC.p) {
    const isMonasP = !!(ctx.state.MONAS && p.pid === ctx.state.MONAS.r.id);
    if (!isMonasP && !p.minaret) continue;
    if (LMSKIP.has(p.id)) continue;
    LMSKIP.add(p.id);
    if (isMonasP && (p.id === 'w1158893328' || p.id === 'w1158893330' || p.rs === 'skillion')) continue;
    const rings = orient(p.r.map(pts2)), c = centroid(rings[0]);
    if (isMonasP && p.mh >= 6.5 && p.h <= 24.5 && Math.abs(areaR(rings[0])) > 400) { CAWAN.push([p.mh, p.h, Math.sqrt(Math.abs(areaR(rings[0]))) / 2, rings[0]]); continue; }
    const fid = isMonasP && p.h <= 6.6
      ? monasPodiumId
      : (p.pid && BID.has(p.pid) ? BID.get(p.pid) : addFeat('b', Object.assign({ t: 'building_part' }, p, { hs: p.hs }), c, p.h + 4));
    const parent = FT[fid].rec, mon = isMonasP || !!parent.mon, seed = idSeed(p.id);
    const A = Math.abs(areaR(rings[0])), w = Math.sqrt(A), st = p.stO ?? (mon ? 4 : parent.st ?? (p.h > 45 ? 2 : 0));
    Bp.meta = [fid, mon ? 0 : p.hs, parseHex(p.c), p.mh];
    if (FT[fid].top < p.h + 6) FT[fid].top = p.h + 6;
    if (mon && p.id === 'w1174760263') { // lidah api kemerdekaan 24K
      const V2 = (a, b) => new THREE.Vector2(a, b), V3 = (a, b, c) => new THREE.Vector3(a, b, c), fParts = [];
      const hF = p.h - p.mh - 3.2, rG = w / 2 * 0.78;
      fParts.push(new THREE.LatheGeometry([V2(0.01, 0), V2(rG * 0.56, 0), V2(rG * 0.68, 0.75), V2(rG * 0.96, 2.2), V2(rG * 1.06, 3.05), V2(rG * 0.88, 3.2), V2(0.01, 2.7)], 24).translate(c[0], p.mh, c[1]));
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2;
        const pet = new THREE.ConeGeometry(rG * 0.28, 2.5, 5).scale(1, 1, 0.38).rotateX(0.32).rotateY(a).translate(c[0] + Math.sin(a) * rG * 0.88, p.mh + 2.25, c[1] + Math.cos(a) * rG * 0.88);
        fParts.push(pet); }
      const prof = []; for (let i = 0; i <= 28; i++) { const t = i / 28; prof.push(V2(w / 2 * 0.88 * Math.sin(Math.PI * Math.pow(t, 0.58)) * (1 - t * 0.45) + 0.06, t * hF)); }
      const fl = new THREE.LatheGeometry(prof, 32), fp = fl.attributes.position;
      for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i), a = Math.atan2(z, x), t = y / hF;
        const k = 1 + (0.34 * Math.sin(a * 5 + y * 0.75) + 0.14 * Math.cos(a * 3 - y * 0.45)) * Math.sin(t * Math.PI);
        fp.setXYZ(i, x * k + Math.sin(t * 4.5) * 0.25 * t, y, z * k + Math.cos(t * 4.5) * 0.22 * t); }
      fl.computeVertexNormals(); fParts.push(fl.translate(c[0], p.mh + 3.0, c[1]));
      for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + 0.3, r0 = w * 0.28, ht = hF * (0.58 + (k % 2) * 0.2);
        const crv = new THREE.CatmullRomCurve3([V3(c[0] + Math.cos(a) * r0, p.mh + 3.0, c[1] + Math.sin(a) * r0), V3(c[0] + Math.cos(a + 0.45) * r0 * 1.18, p.mh + 3.0 + ht * 0.48, c[1] + Math.sin(a + 0.45) * r0 * 1.18), V3(c[0] + Math.cos(a + 0.9) * r0 * 0.38, p.mh + 3.0 + ht, c[1] + Math.sin(a + 0.9) * r0 * 0.38)]);
        const tg = new THREE.TubeGeometry(crv, 10, w * 0.11, 7), tp = tg.attributes.position;
        for (let i = 0; i < tp.count; i++) { const py = tp.getY(i), s = Math.max(0.15, 1 - (py - (p.mh + 3)) / ht * 0.85); const cx0 = c[0] + (tp.getX(i) - c[0]) * (0.75 + 0.25 * s), cz0 = c[1] + (tp.getZ(i) - c[1]) * (0.75 + 0.25 * s); tp.setX(i, cx0); tp.setZ(i, cz0); }
        tg.computeVertexNormals(); fParts.push(tg); }
      const m = new THREE.Mesh(mergeGeometries(fParts.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.computeVertexNormals(); return setMeta(g, fid); })), monasFlameM);
      m.castShadow = m.receiveShadow = true; scene.add(m); PICK.push(m); ctx.state.MONAS.flame = m; continue;
    }
    if (mon && p.id === 'w1158713753') { /* mahkota puncak Monas */
      const ang = Math.atan2(rings[0][1][1] - rings[0][0][1], rings[0][1][0] - rings[0][0][0]) + Math.PI / 4;
      const r0 = w / 2 * 0.54, r1 = 5.38, prof = []; for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push([p.mh + t * (p.h - p.mh), r0 + (r1 - r0) * Math.pow(t, 1.8)]); }
      prof.push([p.h, 0.001]);
      LMK.put(monasMarble, squareLathe(c[0], c[1], prof, ang), fid);
      LMK.put(winIsq, new THREE.BoxGeometry(r0 * 2.04, 1.65, r0 * 2.04).rotateY(-ang + Math.PI / 4).translate(c[0], p.mh - 0.95, c[1]), fid);
      for (let k = 0; k < 4; k++) { const a0 = ang + k * Math.PI / 2, rot = -a0 + Math.PI / 4;
        for (const f of [-0.6, -0.2, 0.2, 0.6]) {
          const pts = [new THREE.Vector3(f * r0, p.mh, r0 + 0.06), new THREE.Vector3(f * (r0 + r1) * 0.5, (p.mh + p.h) * 0.5, (r0 + r1) * 0.5 + 0.08), new THREE.Vector3(f * r1, p.h - 0.15, r1 + 0.05)];
          LMK.put(stoneLM, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.14, 5).rotateY(rot).translate(c[0], 0, c[1]), fid);
        }
        const rail = new THREE.BoxGeometry(r1 * 1.94, 0.14, 0.14).translate(0, p.h + 1.18, r1 - 0.18).rotateY(rot).translate(c[0], 0, c[1]);
        const midR = new THREE.BoxGeometry(r1 * 1.94, 0.08, 0.08).translate(0, p.h + 0.62, r1 - 0.18).rotateY(rot).translate(c[0], 0, c[1]);
        LMK.put(spireM, rail, fid); LMK.put(spireM, midR, fid);
        for (let j = -3; j <= 3; j++) { const post = new THREE.BoxGeometry(0.12, 1.22, 0.12).translate(j * r1 * 0.28, p.h + 0.61, r1 - 0.18).rotateY(rot).translate(c[0], 0, c[1]); LMK.put(spireM, post, fid); }
        for (const tb of [-1.8, 1.8]) {
          LMK.put(goldM, new THREE.CylinderGeometry(0.08, 0.12, 1.25, 6).translate(tb, p.h + 0.62, r1 - 0.55).rotateY(rot).translate(c[0], 0, c[1]), fid);
          LMK.put(spireM, new THREE.CylinderGeometry(0.09, 0.11, 0.65, 6).rotateX(Math.PI / 2).translate(tb, p.h + 1.28, r1 - 0.45).rotateY(rot).translate(c[0], 0, c[1]), fid);
        }
      }
      continue;
    }
    if (mon && p.id === 'w1158742900') { /* obelisk utama Monas (23->108 m) */
      const ang = Math.atan2(rings[0][1][1] - rings[0][0][1], rings[0][1][0] - rings[0][0][0]) + Math.PI / 4, rB = w / 2, rT = rB * 0.54;
      const prof = [];
      for (let si = 0; si <= 12; si++) { const t = si / 12; prof.push([p.mh + t * (p.h - p.mh), rB + (rT - rB) * t]); }
      prof.push([p.h, 0.001]);
      LMK.put(monasMarble, squareLathe(c[0], c[1], prof, ang), fid);
      /* Subtle horizontal marble course reveal bands every ~11 m up the 85 m tapered shaft */
      for (let bi = 1; bi <= 7; bi++) {
        const t = bi / 8;
        const yy = p.mh + t * (p.h - p.mh);
        const rr = (rB + (rT - rB) * t) + 0.04;
        LMK.put(stoneLM, new THREE.BoxGeometry(rr * 2.02, 0.22, rr * 2.02).rotateY(-ang + Math.PI / 4).translate(c[0], yy, c[1]), fid);
      }
      for (let k = 0; k < 4; k++) { const rot = -ang - k * Math.PI / 2 + Math.PI / 4;
        LMK.put(stoneLM, new THREE.BoxGeometry(rB * 2.12, 1.05, 0.68).translate(0, 25.35, rB + 0.08).rotateY(rot).translate(c[0], 0, c[1]), fid);
        LMK.put(monasMarble, new THREE.BoxGeometry(4.5, 4.9, 0.52).translate(0, 27.35, rB + 0.05).rotateY(rot).translate(c[0], 0, c[1]), fid);
        LMK.put(spireM, new THREE.BoxGeometry(3.4, 4.2, 0.38).translate(0, 27.1, rB + 0.14).rotateY(rot).translate(c[0], 0, c[1]), fid);
        LMK.put(goldM, new THREE.BoxGeometry(2.6, 3.5, 0.40).translate(0, 26.85, rB + 0.18).rotateY(rot).translate(c[0], 0, c[1]), fid);
        LMK.put(monasMarble, new THREE.BoxGeometry(4.8, 0.62, 0.78).translate(0, 29.65, rB + 0.22).rotateY(rot).translate(c[0], 0, c[1]), fid);
        LMK.put(goldM, new THREE.BoxGeometry(1.4, 0.55, 0.35).translate(0, 30.25, rB + 0.20).rotateY(rot).translate(c[0], 0, c[1]), fid);
      }
      continue;
    }
    if (p.minaret) { // Minaret Istiqlal 96,66 m
      const V2 = (a, b) => new THREE.Vector2(a, b);
      extra.push(setMeta(new THREE.LatheGeometry([V2(0.01, -0.5), V2(3.8, -0.5), V2(3.8, 1.2), V2(3.15, 2.4), V2(2.72, 4.0), V2(2.62, 4.6)], 28).translate(c[0], 0, c[1]).toNonIndexed(), fid));
      extra.push(setMeta(new THREE.CylinderGeometry(2.12, 2.62, 66.66, 32).translate(c[0], 33.33, c[1]).toNonIndexed(), fid));
      extra.push(setMeta(new THREE.LatheGeometry([V2(2.10, 0), V2(2.55, 0.6), V2(3.65, 1.35), V2(3.72, 2.25), V2(3.35, 2.25), V2(3.35, 1.55), V2(2.12, 1.55)], 32).translate(c[0], 64.8, c[1]).toNonIndexed(), fid));
      LMK.put(domeM, new THREE.TorusGeometry(3.62, 0.11, 6, 32).rotateX(Math.PI / 2).translate(c[0], 67.3, c[1]), fid);
      KAT_LATTICE.push(setMeta(new THREE.CylinderGeometry(0.10, 2.25, p.h - 66.66, 12, 8, true).translate(c[0], 66.66 + (p.h - 66.66) / 2, c[1]).toNonIndexed(), fid));
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2;
        LMK.put(domeM, new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(c[0] + Math.cos(a) * 2.25, 66.66, c[1] + Math.sin(a) * 2.25), new THREE.Vector3(c[0] + Math.cos(a) * 0.12, p.h, c[1] + Math.sin(a) * 0.12)), 2, 0.08, 5), fid); }
      LMK.put(domeM, new THREE.SphereGeometry(0.45, 10, 8).translate(c[0], p.h + 0.35, c[1]), fid);
      FT[fid].note = (FT[fid].note || '') + ' Minaret Istiqlal 96,66 m: batang marmer putih ramping 66,66 m, balkon melingkar kantilever tunggal, & pinakel kerawang baja tahan karat 30 m.'; continue;
    }
    let pH = p.h;
    if (mon && (p.id === 'w1159018071' || p.id === 'w1159018073' || p.id === 'w1159018076' || p.id === 'w1159018079') && rings.length === 1) {
      const shM = ctx.insetRing?.(rings[0], 0.04) || ARCH.inset(rings[0], c, A, 0.04);
      if (shM) rings[0] = shM;
      pH += 0.025;
    }
    Bp.prism(rings, p.mh, pH, st, seed, p.fl);
  }
  if (CAWAN.length) { // ===== MONAS CAWAN + PELATARAN BAWAH + 4 TANGGA MONUMENTAL + SILANG MONAS & TAMAN MONAS =====
    CAWAN.sort((a, b) => a[0] - b[0]); const r0 = CAWAN[CAWAN.length - 1][3], ang = Math.atan2(r0[1][1] - r0[0][1], r0[1][0] - r0[0][0]) + Math.PI / 4;
    const [cx, cz] = centroid(r0), ctrl = [[6.01, CAWAN[0][2] * 0.97]]; CAWAN.forEach(([mh, h, hw]) => ctrl.push([h, hw]));
    const prof = []; for (let i = 0; i < ctrl.length - 1; i++) { const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
      for (let k = 0; k < 5; k++) { const t = k / 5, t2 = t * t, t3 = t2 * t, cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        const y = cr(p0[0], p1[0], p2[0], p3[0]), w = cr(p0[1], p1[1], p2[1], p3[1]); if (!prof.length || y > prof[prof.length - 1][0] + 0.05) prof.push([y, Math.max(w, prof.length ? prof[prof.length - 1][1] : 0)]); } }
    prof.push(ctrl[ctrl.length - 1]);
    const top = prof[prof.length - 1][0], hwTop = prof[prof.length - 1][1] + 0.45;
    if (ctx.state.MONAS?.r && !Object.isFrozen(ctx.state.MONAS.r)) {
      ctx.state.MONAS.r.sliceY = [Math.round((top + 1.0) * 10) / 10, 66, 107];
    }
    prof.push([top + 0.01, hwTop], [top + 0.95, hwTop]);
    LMK.put(monasMarble, squareLathe(cx, cz, prof, ang), ctx.state.MONAS.id);
    const cawDeck = new THREE.PlaneGeometry(hwTop * 2, hwTop * 2).rotateX(-Math.PI / 2).rotateY(-ang + Math.PI / 4).translate(cx, top + 0.96, cz);
    LMK.put(monasPlazaMat, cawDeck, ctx.state.MONAS.id);
    const baseHw = ctrl[0][1] + 0.25;
    for (let k = 0; k < 4; k++) {
      const a0 = ang + k * Math.PI / 2, rot = -a0 + Math.PI / 4;
      for (const frac of [-0.74, -0.37, 0, 0.37, 0.74]) {
        const rPts = prof.slice(0, -1).map(([yy, hw]) => {
          const lx = frac * hw, lz = hw + 0.34;
          return new THREE.Vector3(cx + lx * Math.cos(rot) + lz * Math.sin(rot), yy, cz - lx * Math.sin(rot) + lz * Math.cos(rot));
        });
        LMK.put(stoneLM, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rPts), 12, 0.28, 6), ctx.state.MONAS.id);
      }
      LMK.put(spireM, new THREE.BoxGeometry(hwTop * 2.02, 0.42, 0.35).translate(0, top + 0.15, hwTop - 0.12).rotateY(rot).translate(cx, 0, cz), ctx.state.MONAS.id);
      const cEdgeFr = LK.frame(cx + Math.sin(rot) * (hwTop - 0.3), cz + Math.cos(rot) * (hwTop - 0.3), -rot);
      ORN.balustrade(cEdgeFr, -hwTop + 0.6, hwTop - 0.6, 0, top + 0.96, 1.15, ctx.state.MONAS.id, monasMarble, true);
      LMK.put(monasMarble, new THREE.BoxGeometry(baseHw * 1.65, 3.8, 0.45).translate(0, 8.1, baseHw + 0.2).rotateY(rot).translate(cx, 0, cz), ctx.state.MONAS.id);
      LMK.putC(stallLM, new THREE.BoxGeometry(baseHw * 1.48, 2.85, 0.54).translate(0, 8.1, baseHw + 0.26).rotateY(rot).translate(cx, 0, cz), ctx.state.MONAS.id, 0x6b5034);
      for (const pf of [-0.72, -0.24, 0.24, 0.72]) LMK.put(monasMarble, new THREE.BoxGeometry(0.55, 4.1, 0.68).translate(pf * baseHw, 8.15, baseHw + 0.3).rotateY(rot).translate(cx, 0, cz), ctx.state.MONAS.id);
      for (const lf of [-0.52, 0.52]) {
        const lx = lf * hwTop, lz = hwTop - 0.75, wx = cx + lx * Math.cos(rot) + lz * Math.sin(rot), wz = cz - lx * Math.sin(rot) + lz * Math.cos(rot);
        LMK.put(spireM, LK.cyl(wx, wz, top + 0.96, 2.5, 0.14, 0.08, 6), ctx.state.MONAS.id);
        LMK.put(lampLM, new THREE.SphereGeometry(0.36, 8, 6).translate(wx, top + 3.55, wz), ctx.state.MONAS.id);
      }
      /* Architectural floodlight uplight projector banks on Pelataran Cawan deck aiming up the 115m marble shaft */
      for (const uf of [-0.56, 0.0, 0.56]) {
        const ux = uf * (baseHw * 0.78), uz = baseHw * 0.78 + 2.8;
        const wx = cx + ux * Math.cos(rot) + uz * Math.sin(rot), wz = cz - ux * Math.sin(rot) + uz * Math.cos(rot);
        LMK.put(spireM, LK.cyl(wx, wz, top + 0.96, 0.55, 0.34, 0.28, 6), ctx.state.MONAS.id);
        LMK.put(lampLM, new THREE.BoxGeometry(1.15, 0.24, 0.48).rotateY(rot).translate(wx, top + 1.56, wz), ctx.state.MONAS.id);
      }
    }
    const T0 = 6.01, TW_H = 31.2;
    LMK.put(monasPlazaMat, new THREE.PlaneGeometry(TW_H * 2, TW_H * 2).rotateX(-Math.PI / 2).translate(cx, T0 + 0.04, cz), monasPodiumId);
    const monasLamp = (lx, lz, y0, H = 4.6, twin = true, ownerId = monasPodiumId) => {
      LMK.put(spireM, LK.cyl(lx, lz, y0, 0.55, 0.3, 0.22, 8), ownerId);
      LMK.put(spireM, LK.cyl(lx, lz, y0 + 0.55, H - 0.55, 0.11, 0.075, 6), ownerId);
      if (twin) {
        LMK.put(spireM, new THREE.BoxGeometry(1.1, 0.09, 0.09).translate(lx, y0 + H - 0.15, lz), ownerId);
        for (const sd of [-0.52, 0.52]) {
          LMK.put(lampLM, new THREE.SphereGeometry(0.24, 8, 6).translate(lx + sd, y0 + H + 0.08, lz), ownerId);
          LMK.put(spireM, new THREE.ConeGeometry(0.28, 0.18, 8).translate(lx + sd, y0 + H + 0.32, lz), ownerId);
        }
      } else {
        LMK.put(lampLM, new THREE.SphereGeometry(0.3, 8, 6).translate(lx, y0 + H + 0.14, lz), ownerId);
        LMK.put(goldM, new THREE.ConeGeometry(0.34, 0.22, 8).translate(lx, y0 + H + 0.42, lz), ownerId);
      }
    };
    const monasBench = (bx, bz, y0, ry, ownerId = monasPodiumId) => {
      LMK.put(woodLM, new THREE.BoxGeometry(2.4, 0.1, 0.65).rotateY(ry).translate(bx, y0 + 0.52, bz), ownerId);
      LMK.put(woodLM, new THREE.BoxGeometry(2.4, 0.42, 0.09).rotateY(ry).translate(bx - Math.sin(ry) * 0.28, y0 + 0.82, bz - Math.cos(ry) * 0.28), ownerId);
      for (const sd of [-0.9, 0.9]) LMK.put(stoneLM, new THREE.BoxGeometry(0.18, 0.5, 0.6).translate(sd, 0.25, 0).rotateY(ry).translate(bx, y0, bz), ownerId);
      if (ctx.WORLD_ANCHORS) {
        const cr = Math.cos(ry), sr = Math.sin(ry), pYaw = ry - Math.PI / 2;
        for (const lx of [-0.72, 0.0, 0.72]) {
          ctx.WORLD_ANCHORS.seats.push({ x: bx + cr * lx + sr * 0.06, y: y0, z: bz - sr * lx + cr * 0.06, yaw: pYaw, kind: 'monas', occ: -1 });
        }
      }
    };
    for (let k = 0; k < 4; k++) {
      const aCard = k * Math.PI / 2, cf = LK.frame(cx, cz, aCard);
      const stairW = 24.0, nSt = 14, uStart = 31.2, uEnd = 42.4, duSt = (uEnd - uStart) / nSt;
      for (let i = 0; i < nSt; i++) {
        const h = T0 - i * ((T0 - 0.22) / nSt);
        LMK.put(i % 2 === 0 ? monasMarble : stoneLM, LK.box(cf, uStart + (i + 0.5) * duSt, 0, 0.22, duSt + 0.08, h - 0.22, stairW), monasPodiumId);
      }
      /* Center & quarter-width stainless staircase handrail dividers (sloped cleanly along stair pitch!) + warm landing nosing strips */
      for (const hrV of [-6.0, 0.0, 6.0]) {
        for (let i = 0; i < 4; i++) {
          const tH = (i + 0.5) / 4;
          const hy = T0 - tH * (T0 - 0.32);
          LMK.put(spireM, LK.box(cf, uStart + tH * (uEnd - uStart), hrV, hy, 0.12, 0.96, 0.12), monasPodiumId);
        }
        const pTop = cf.P3(uStart, hrV, T0 + 0.96), pBot = cf.P3(uEnd, hrV, 1.24);
        LMK.put(spireM, new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...pTop), new THREE.Vector3(...pBot)), 2, 0.065, 5), monasPodiumId);
      }
      LMK.put(lampLM, LK.box(cf, uEnd + 0.12, 0, 0.26, 0.24, 0.08, stairW - 1.2), monasPodiumId);
      for (const sd of [-1, 1]) {
        const dvC = sd * (stairW / 2 + 0.75);
        for (let i = 0; i < 4; i++) { const h = T0 + 0.75 - i * 1.45; LMK.put(monasMarble, LK.box(cf, uStart + 1.4 + i * 2.8, dvC, 0.22, 2.85, h - 0.22, 1.4), monasPodiumId); LMK.put(stoneLM, LK.box(cf, uStart + 1.4 + i * 2.8, dvC, h, 2.95, 0.14, 1.56), monasPodiumId); }
        monasLamp(...cf.P(uEnd + 0.2, dvC), 1.9, 2.6, false);
        monasLamp(...cf.P(uStart + 0.6, dvC), T0 + 0.75, 2.8, false);
        /* Podium wall historical diorama relief articulation flanking each grand staircase */
        LMK.put(monasMarble, LK.box(cf, uStart + 0.15, sd * 21.0, 0.22, 0.45, T0 - 0.22, 14.5), monasPodiumId);
        LMK.putC(stallLM, LK.box(cf, uStart + 0.34, sd * 21.0, 1.25, 0.24, 3.6, 12.2), monasPodiumId, 0x7b6548);
        LMK.put(stoneLM, LK.box(cf, uStart + 0.28, sd * 21.0, 0.22, 0.58, 0.88, 14.8), monasPodiumId);
        LMK.putC(stallLM, LK.tris([
          ...LK.quad(cf.P3(uStart, sd * (stairW / 2 + 1.45), T0 - 0.05), cf.P3(uStart, sd * 27.5, T0 - 0.05), cf.P3(uEnd + 0.6, sd * 27.5, 0.25), cf.P3(uEnd + 0.6, sd * (stairW / 2 + 1.45), 0.25))
        ]), monasPodiumId, 0x3f6e33);
        const bf = LK.frame(...cf.P(uStart, 0), aCard + Math.PI / 2);
        ORN.balustrade(bf, sd > 0 ? stairW / 2 + 1.5 : -27.5, sd > 0 ? 27.5 : -(stairW / 2 + 1.5), 0, T0, 1.05, monasPodiumId, monasMarble, false);
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const qx = cx + sx * 35.5, qz = cz + sz * 35.5;
      LMK.put(monasPlazaMat, new THREE.PlaneGeometry(18.6, 18.6).rotateX(-Math.PI / 2).translate(qx, T0 + 0.54, qz), monasPodiumId);
      /* Refined architectural stepped marble planter basin + sculpted corner floral parterre + seating curb */
      LMK.put(stoneLM,     new THREE.BoxGeometry(12.2, 0.28, 12.2).translate(qx, T0 + 0.68, qz), monasPodiumId);
      LMK.put(monasMarble, new THREE.BoxGeometry(10.8, 0.52, 10.8).translate(qx, T0 + 0.92, qz), monasPodiumId);
      LMK.putC(stallLM,    new THREE.BoxGeometry(9.6, 0.34, 9.6).translate(qx, T0 + 1.08, qz), monasPodiumId, 0x3b6e30);
      LMK.put(monasMarble, new THREE.BoxGeometry(5.6, 0.28, 5.6).rotateY(Math.PI * 0.25).translate(qx, T0 + 1.24, qz), monasPodiumId);
      LMK.putC(stallLM,    new THREE.BoxGeometry(4.4, 0.32, 4.4).rotateY(Math.PI * 0.25).translate(qx, T0 + 1.32, qz), monasPodiumId, (sx * sz > 0) ? 0xb53c32 : 0xc9922c);
      LMK.put(goldM,       new THREE.CylinderGeometry(0.45, 0.62, 0.95, 12).translate(qx, T0 + 1.82, qz), monasPodiumId);
      monasLamp(qx + sx * 7.6, qz + sz * 7.6, T0 + 0.52, 4.4, true);
      monasBench(qx - sx * 7.2, qz, T0 + 0.52, sx > 0 ? Math.PI / 2 : -Math.PI / 2);
      monasBench(qx, qz - sz * 7.2, T0 + 0.52, sz > 0 ? 0 : Math.PI);
    }
    /* Pelataran tugu and the central lawn block, read from Esri z18 imagery (docs/research/monas-medan-merdeka-gate1.md):
       granite pelataran half 74 m; on each axis two terracotta paths 15 m wide centred 32 m off the axis, running from the
       pelataran edge to the block edge at 128.5 m, a row of small planter boxes down each path's centre, and a 4 m border
       path round the block (built in monas-merdeka-corridors.js). The imagery shows lawn squares and grid paving where
       older builds put corner pools, axis pylons and flower beds; those are gone. */
    const PL_H = 74, BLOCK_H = 128.5, PATH_OFF = 32, PATH_W = 15, YP = 0.22;
    const mkSlab = (x0, z0, w, d, y = YP) => {
      const r = [[x0 - w / 2, z0 - d / 2], [x0 + w / 2, z0 - d / 2], [x0 + w / 2, z0 + d / 2], [x0 - w / 2, z0 + d / 2]];
      const g = flatPoly([r], y, monasPlazaId); g.deleteAttribute('uv'); LMK.put(monasPlazaMat, g, monasPlazaId);
      LMK.put(stoneLM, new THREE.BoxGeometry(w + 0.6, y, d + 0.6).translate(x0, y / 2 - 0.04, z0), monasPlazaId);
    };
    mkSlab(cx, cz, PL_H * 2, PL_H * 2, YP);
    /* the imagery shows the pelataran as dark grey tiles on a ~9 m light joint grid with eight small lawns at (±24, ±60) and
       (±60, ±24); the lawn size (15 m) is measured off the z18 tiles, so ±1 m */
    { const id = monasPlazaId, Y = YP + 0.012, G = 9.25, LAWN = [];
      for (const a of [-1, 1]) for (const b of [-1, 1]) LAWN.push([a * 24, b * 60], [a * 60, b * 24]);
      LMK.putC(stallLM, new THREE.PlaneGeometry(PL_H * 2 - 1.2, PL_H * 2 - 1.2).rotateX(-Math.PI / 2).translate(cx, Y, cz), id, 0x5c5b57);
      for (let o = -PL_H + G; o < PL_H - 1; o += G) {
        LMK.put(monasMarble, new THREE.BoxGeometry(0.3, 0.03, PL_H * 2 - 1.4).translate(cx + o, Y, cz), id);
        LMK.put(monasMarble, new THREE.BoxGeometry(PL_H * 2 - 1.4, 0.03, 0.3).translate(cx, Y, cz + o), id);
      }
      for (const [dx, dz] of LAWN) {
        LMK.put(monasMarble, new THREE.BoxGeometry(15.6, 0.16, 15.6).translate(cx + dx, YP + 0.07, cz + dz), id);
        LMK.putC(stallLM, new THREE.BoxGeometry(15.0, 0.17, 15.0).translate(cx + dx, YP + 0.075, cz + dz), id, 0x4f7a34);
      }
    }
    ctx.state.MONAS.pools = [];
    for (let k = 0; k < 4; k++) {
      const aCard = k * Math.PI / 2, cf = LK.frame(cx, cz, aCard);
      const u0 = PL_H + 0.3, len = BLOCK_H - 2 - u0, um = u0 + len / 2;
      for (const sd of [-1, 1]) {
        LMK.putC(stallLM, LK.box(cf, um, sd * PATH_OFF, 0.02, len, 0.15, PATH_W), monasPlazaId, 0x7a6d64);
        for (let du = u0 + 7.5; du < BLOCK_H - 5; du += 15) {
          const [qx, qz] = cf.P(du, sd * PATH_OFF);
          for (const [r0, r1] of [[5.0, 5.7], [2.4, 2.9]]) LMK.putC(stallLM, new THREE.RingGeometry(r0, r1, 36).rotateX(-Math.PI / 2).translate(qx, 0.176, qz), monasPlazaId, 0x8a3b2c);
        }
        for (const ev of [-PATH_W / 2, PATH_W / 2]) LMK.put(stoneLM, LK.box(cf, um, sd * PATH_OFF + ev, 0.02, len, 0.2, 0.22), monasPlazaId);
        for (let du = u0 + 15; du < BLOCK_H - 4; du += 15) {
          LMK.put(stoneLM, LK.box(cf, du, sd * PATH_OFF, 0.17, 1.5, 0.42, 1.5), monasPlazaId);
          LMK.putC(stallLM, LK.box(cf, du, sd * PATH_OFF, 0.55, 1.2, 0.5, 1.2), monasPlazaId, 0x2f5a27);
        }
        for (const dL of [84, 104, 124]) monasLamp(...cf.P(dL, sd * (PATH_OFF + PATH_W / 2 - 0.9)), 0.17, 5.0, true, -1);
        monasBench(...cf.P(94, sd * (PATH_OFF - PATH_W / 2 + 1.0)), 0.17, -aCard + (sd > 0 ? Math.PI : 0), -1);
        monasBench(...cf.P(114, sd * (PATH_OFF - PATH_W / 2 + 1.0)), 0.17, -aCard + (sd > 0 ? Math.PI : 0), -1);
      }
    }
    /* gold urns on stone pedestals at the pelataran edge either side of each stair (street level Mar 2020; count and
       spacing PROPOSED from the one urn in frame) */
    { const V2u = (a, b) => new THREE.Vector2(a, b);
      const urn = new THREE.LatheGeometry([V2u(0.01, 0), V2u(0.55, 0), V2u(0.42, 0.18), V2u(0.62, 0.55), V2u(0.86, 0.95), V2u(0.7, 1.3), V2u(0.48, 1.48), V2u(0.62, 1.62), V2u(0.01, 1.62)], 20);
      for (let k = 0; k < 4; k++) { const cf = LK.frame(cx, cz, k * Math.PI / 2);
        for (const sd of [-1, 1]) { const [ux, uz] = cf.P(PL_H - 1.6, sd * 17.5);
          LMK.put(stoneLM, new THREE.BoxGeometry(1.5, 1.05, 1.5).translate(ux, YP + 0.52, uz), -1);
          LMK.put(goldM, urn.clone().translate(ux, YP + 1.05, uz), -1); } }
      urn.dispose(); }
    /* Paviliun Pintu Masuk Terowongan Monas Utara (lx = cx + 3.2, lz = cz - 85.0):
       upgraded from plain white box to architectural civic entry pavilion with granite plinth,
       recessed bronze-glazed ticket vestibule, cantilevered marble roof + dark roof membrane, & approach rails */
    { const lx = cx + 3.2, lz = cz - 85.0;
      const pavRing = [[lx - 8.4, lz - 5.6], [lx + 8.4, lz - 5.6], [lx + 8.4, lz + 5.6], [lx - 8.4, lz + 5.6]];
      const id = addFeat('b', {
        id: 'monas_north_pavilion', n: 'Paviliun Pintu Masuk Terowongan Monas Utara', t: 'civic',
        _rings: [pavRing], h: 5.1, mh: 0, m: 'concrete', bespoke: true,
      }, [lx, lz], 6);
      ctx.state.MONAS.northPavilionId = id;
      LMK.put(stoneLM,     new THREE.BoxGeometry(16.8, 0.32, 11.2).translate(lx, YP + 0.14, lz), id);
      LMK.put(monasMarble, new THREE.BoxGeometry(14.0, 3.55, 8.4).translate(lx, YP + 2.02, lz), id);
      /* Recessed dark-bronze glazed entrance vestibule & ticket windows on north and south faces */
      LMK.put(winIsq,      new THREE.BoxGeometry(9.6, 2.45, 8.56).translate(lx, YP + 1.55, lz), id);
      for (const mxP of [-5.8, -2.0, 2.0, 5.8]) {
        LMK.put(monasMarble, new THREE.BoxGeometry(0.65, 3.55, 8.72).translate(lx + mxP, YP + 2.02, lz), id);
      }
      /* Stepped cantilevered white marble canopy + recessed dark waterproof roof cap (zero blinding white cube!) */
      LMK.put(stoneLM,     new THREE.BoxGeometry(16.2, 0.14, 10.4).translate(lx, YP + 3.74, lz), id);
      LMK.put(monasMarble, new THREE.BoxGeometry(16.8, 0.48, 11.0).translate(lx, YP + 4.02, lz), id);
      LMK.putC(stallLM,    new THREE.BoxGeometry(15.2, 0.14, 9.4).translate(lx, YP + 4.28, lz), id, 0x4b4e52);
      LMK.put(spireM,      new THREE.BoxGeometry(3.8, 0.65, 2.4).translate(lx - 3.6, YP + 4.62, lz), id);
      /* Warm entrance soffit lighting & low stainless queue barrier rails */
      LMK.put(lampLM,      new THREE.BoxGeometry(10.8, 0.08, 0.32).translate(lx, YP + 3.64, lz - 4.75), id);
      LMK.put(lampLM,      new THREE.BoxGeometry(10.8, 0.08, 0.32).translate(lx, YP + 3.64, lz + 4.75), id);
      for (const sx of [-4.6, 4.6]) {
        LMK.put(spireM, new THREE.BoxGeometry(0.10, 0.95, 3.6).translate(lx + sx, YP + 0.72, lz - 6.8), id);
      }
    }
  }
  if (Bp._cnt > 0) { const m = new THREE.Mesh(Bp.build(), buildingMat()); m.castShadow = m.receiveShadow = true; scene.add(m); PICK.push(m); }
  if (extra.length) { const g = mergeGeometries(extra.map(g => { for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); g.computeVertexNormals(); return g; })); quantizeMobileGeometry(g, { dropMeta: true }); attachCpuDropOnUpload(g, false); const mm2 = new THREE.Mesh(g, marble); mm2.castShadow = mm2.receiveShadow = true; scene.add(mm2); PICK.push(mm2); }
  if (LATTICE.length) { const lg = mergeGeometries(LATTICE.map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); return g; })); quantizeMobileGeometry(lg, { dropMeta: true }); attachCpuDropOnUpload(lg, false); const lm = new THREE.Mesh(lg, latticeM);
    lm.customDepthMaterial = latticeD; lm.castShadow = true; lm.receiveShadow = true; scene.add(lm); PICK.push(lm); LATTICE.length = 0; }
  if (KAT_LATTICE.length) { const kg = mergeGeometries(KAT_LATTICE.map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); return g; })); quantizeMobileGeometry(kg, { dropMeta: true }); attachCpuDropOnUpload(kg, false); const km = new THREE.Mesh(kg, katLatticeM);
    km.customDepthMaterial = latticeD; km.castShadow = true; km.receiveShadow = true; scene.add(km); PICK.push(km); KAT_LATTICE.length = 0; }
  if (ctx.state.ISTIQLAL) { const [ix, iz] = ctx.state.ISTIQLAL.c, top = ISQ.ringTop + 22.5 * 0.82, g = [], V2 = (a, b) => new THREE.Vector2(a, b);
    { const rg = [], H1 = ISQ.ringTop;
      rg.push(new THREE.LatheGeometry([V2(23.8, -0.4), V2(23.8, 0.55), V2(23.1, 1.05), V2(22.55, 1.35)], 48).translate(ix, H1 - 0.35, iz));
      LMK.put(domeM, new THREE.TorusGeometry(22.65, 0.24, 6, 48).rotateX(Math.PI / 2).translate(ix, H1 + 0.15, iz), ctx.state.ISTIQLAL.id);
      const rm = new THREE.Mesh(mergeGeometries(rg.map(q => { q.deleteAttribute('uv'); return setMeta(q.index ? q.toNonIndexed() : q, ctx.state.ISTIQLAL.id); })), marble); rm.castShadow = rm.receiveShadow = true; scene.add(rm); PICK.push(rm); }
    g.push(new THREE.LatheGeometry([V2(0.01, 0), V2(1.45, 0), V2(1.5, 0.7), V2(0.95, 1.4), V2(1.15, 2.2), V2(0.65, 3.0), V2(0.42, 3.4), V2(0.24, 11.2), V2(0.45, 11.6), V2(0.18, 12.2)], 16).translate(ix, top - 0.1, iz));
    g.push(ORN.crescent(2.85, 0.42).translate(ix, top + 14.3, iz));
    g.push(ORN.star5(1.1, 0.46, 0.34).translate(ix + 1.15, top + 14.7, iz));
    const pm = new THREE.Mesh(mergeGeometries(g.map(q => { q = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); q.computeVertexNormals(); return setMeta(q, ctx.state.ISTIQLAL.id); })), domeM); pm.castShadow = pm.receiveShadow = true; scene.add(pm); PICK.push(pm);
    const F = FT[ctx.state.ISTIQLAL.id]; F.top = top + 20; F.hTxt = '±56 m (+ mastaka 17 m)'; F.hSrc = 'Masjid Istiqlal (Silaban + Revitalisasi 2020): sirip travertine vertikal rapat, kubah keramik putih Ø45 m duduk rapat di dek atap, Plaza Al-Fattah terakota, minaret 96,66 m, & Terowongan Silaturahmi.';
    FT[ctx.state.ISTIQLAL.id].note = 'Footprint dan courtyard dari relation OSM, massa dari building:part. Kubah 45 m mengikuti sumber publik dan diletakkan di titik terdalam footprint (polylabel). Minaret dari building:part OSM.' + (FT[ctx.state.ISTIQLAL.id].note || ''); FT[ctx.state.ISTIQLAL.id].hSrc = '5 lantai (sumber publik) × 3,5 m';
  }
  if (ctx.state.MONAS) { const F = FT[ctx.state.MONAS.id]; F.top = 140; F.hTxt = '132 m'; F.hSrc = '35 building:part OSM';
    F.note = 'Bentuk dari 35 building:part OSM: cawan bertingkat 24 → 45,5 m (6,6–24 m), obelisk 23–108 m yang menirus dari 13 m, mahkota yang melebar ke pelataran puncak 11 × 11 m di 115 m, lidah api bulat sampai 132 m. Tirus obelisk (54%) dan kurva mahkota adalah interpretasi bentuk.';
  }
  /* Bundaran HI Plaza + Kolam Air Mancur + Taman Bunga */
  ctx.state.HI = null;
  if (ctx.state.HIREC) {
    const rings = orient(ctx.state.HIREC.r.map(pts2)), outer = rings[0], inner = rings[1], c = centroid(outer), id = addFeat('hi', ctx.state.HIREC, c, 12);
    const [hx, hz] = c;
    const pm = groundMat(5); pm.userData.uni.uPlazaC.value.set(hx, hz);
    const plaza = new THREE.Mesh(flatPoly(rings, 0.62, id), pm); plaza.receiveShadow = true; scene.add(plaza); PICK.push(plaza);
    const lip = new GB(); lip.meta = [id, 0, -1, 0]; lip.walls(outer, 0, 0.62, [3, 3, 0, 0.62], 3); scene.add(Object.assign(new THREE.Mesh(lip.build(), buildingMat()), { castShadow: true, receiveShadow: true }));
    if (inner) { const w = new THREE.Mesh(flatPoly([inner.slice().reverse()], 0.48, id), waterMat); w.receiveShadow = true; scene.add(w); }
    const Rout = outer.reduce((m, p) => Math.max(m, Math.hypot(p[0] - hx, p[1] - hz)), 0);
    const Rinn = inner ? inner.reduce((s, p) => s + Math.hypot(p[0] - hx, p[1] - hz), 0) / inner.length : Rout * 0.72;
    ctx.state.HI = { c, R: Rout, Rinn };
    LMK.put(monasMarble, new THREE.TorusGeometry(Rinn + 0.35, 0.36, 8, 64).rotateX(Math.PI / 2).translate(hx, 0.70, hz), id);
    LMK.put(stoneLM,     new THREE.TorusGeometry(Rout - 0.35, 0.28, 8, 72).rotateX(Math.PI / 2).translate(hx, 0.66, hz), id);
    /* Cincin Mozaik Batik / Parang Kelopak Batu Terang 1:1 Foto Bundaran HI (menghapus kotak-kotak warna lama yang norak!) */
    const Rmid = (Rinn + Rout) * 0.5, ringW = Math.max(2.6, Rout - Rinn);
    LMK.put(monasMarble, new THREE.TorusGeometry(Rmid, 0.14, 6, 72).rotateX(Math.PI / 2).scale(1, 0.22, 1).translate(hx, 0.64, hz), id);
    const nPetal = 24;
    for (let k = 0; k < nPetal; k++) {
      const a0 = (k / nPetal) * Math.PI * 2;
      const a1 = ((k + 1) / nPetal) * Math.PI * 2;
      const aMid = (a0 + a1) * 0.5;
      /* Dua rusuk lengkung kelopak batik saling silang membentuk ornamen geometris pelataran bundar */
      for (let s = 0; s < 5; s++) {
        const t0 = s / 5, t1 = (s + 1) / 5;
        const aa0 = a0 + (a1 - a0) * t0, aa1 = a0 + (a1 - a0) * t1;
        const r0 = Rinn + 0.55 + Math.sin(t0 * Math.PI) * (ringW - 1.25);
        const r1 = Rinn + 0.55 + Math.sin(t1 * Math.PI) * (ringW - 1.25);
        const x0 = hx + Math.cos(aa0) * r0, z0 = hz + Math.sin(aa0) * r0;
        const x1 = hx + Math.cos(aa1) * r1, z1 = hz + Math.sin(aa1) * r1;
        const segL = Math.hypot(x1 - x0, z1 - z0);
        const angS = -Math.atan2(z1 - z0, x1 - x0);
        LMK.put(stoneLM, new THREE.BoxGeometry(segL + 0.14, 0.08, 0.42).rotateY(angS).translate((x0 + x1) * 0.5, 0.65, (z0 + z1) * 0.5), id);
      }
      /* Rusuk radial & lampu bollard modern ramping di tepi luar promenade */
      const ca = Math.cos(aMid), sa = Math.sin(aMid);
      const lx = hx + ca * (Rout - 0.95), lz = hz + sa * (Rout - 0.95);
      LMK.put(spireM, LK.cyl(lx, lz, 0.62, 0.95, 0.10, 0.11, 6), id);
      LMK.put(lampLM, new THREE.CylinderGeometry(0.105, 0.105, 0.18, 6).translate(lx, 1.48, lz), id);
      if (k % 3 === 0) {
        const px = hx + Math.cos(a0) * (Rout - 1.45), pz = hz + Math.sin(a0) * (Rout - 1.45);
        LMK.put(spireM, LK.cyl(px, pz, 0.62, 3.8, 0.075, 0.05, 6), id);
        LMK.put(lampLM, new THREE.SphereGeometry(0.20, 8, 6).translate(px, 4.55, pz), id);
      }
    }
    /* Cincin Nosel Air Mancur Konsentris (Cincin dalam rapat di sekitar Monumen + cincin luar lebar 1:1 Foto Bundaran HI!) */
    for (const [rg, nNoz] of [[9.2, 32], [22.0, 28], [32.0, 44]]) {
      LMK.put(spireM, new THREE.TorusGeometry(rg, 0.12, 6, 56).rotateX(Math.PI / 2).translate(hx, 0.46, hz), id);
      for (let k = 0; k < nNoz; k++) {
        const a = (k / nNoz) * Math.PI * 2, nx = hx + Math.cos(a) * rg, nz = hz + Math.sin(a) * rg;
        LMK.put(goldM, LK.cyl(nx, nz, 0.46, 0.48, 0.08, 0.04, 6), id);
        if (k % 2 === 0) LMK.put(lampLM, new THREE.CylinderGeometry(0.18, 0.22, 0.14, 8).translate(nx + Math.cos(a) * 0.35, 0.52, nz + Math.sin(a) * 0.35), id);
      }
    }
    FT[id].note = 'Bundaran HI (relation OSM 4633700): kolam refleksi air mancur Ø100 m dengan 3 cincin manifold nosel, pelataran mozaik kelopak Batik/parang batu terang, dan lampu bollard promenade.';
  }
}

export async function initMonasHIPlazas(ctx) {
  initMonasHeroCore(ctx);
  const {
    ARCH, BID, FT, GB, KAT_LATTICE, LATTICE, LMSKIP, MODB, PICK, REC, addFeat, areaR, buildModules, buildingMat, centroid, inRing, katLatticeM, latticeD, latticeM, orient, parseHex, pts2, scene
  } = ctx;
  const DRAWN_B = new Set(REC.b.filter(r => !r.hp && !r.mon && !r._skipOverlap).map(r => r.id));
  const DRAWN_BG = new Map();
  for (const r of REC.b) {
    if (r.hp || r.mon || r._skipOverlap || r.lm?.kind === 'own') continue;
    const rg = r._ring || orient(r.r.map(pts2))[0], c = r._c || centroid(rg), k = Math.floor(c[0] / 96) + ',' + Math.floor(c[1] / 96);
    let a = DRAWN_BG.get(k); if (!a) { a = []; DRAWN_BG.set(k, a); } a.push({ r, rg, c });
  }
  const idSeed = id => {
    const s = String(id ?? '');
    let n = parseInt(s.slice(1), 10);
    if (!Number.isFinite(n)) {
      let h = 2166136261 >>> 0;
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      n = h;
    }
    return ((Math.abs(n) % 997) / 997) * 50 + 1;
  };
  const MALL_PARTS = new Set([...Object.values(SATRIO_MALL_PARTS), ...Object.values(RASUNA_PARTS)]);
  const processedParts = new Set();
  const initialParts = [], deferredParts = [];
  const insideRegion = (bbox, x, z) => x >= bbox[0] && x <= bbox[2] && z >= bbox[1] && z <= bbox[3];
  for (const p of REC.p) {
    const rg = p.r?.[0] ? orient(p.r.map(pts2))[0] : null;
    const c = rg ? centroid(rg) : null;
    const hits = c ? SPATIAL_REGIONS.filter(region => insideRegion(region.bbox, c[0], c[1])).map(region => region.id) : [];
    const explicitlyConsumedAtBoot = DRAWN_B.has(p.id) || LMSKIP.has(p.id) || MALL_PARTS.has(p.id) || p.lm?.kind === 'own';
    if (hits.length && !explicitlyConsumedAtBoot) {
      p._deferredRegionIds = hits;
      deferredParts.push(p);
    } else initialParts.push(p);
  }

  const streamAudit = {
    initialCandidates: initialParts.length,
    deferredCandidates: deferredParts.length,
    overlapDeferred: deferredParts.filter(p => p._deferredRegionIds.length > 1).length,
    emittedInitial: 0,
    emittedDeferred: 0,
    emittedIds: [],
    emittedParentOwnedIds: [],
    skippedExplicitIds: [],
    implicitlySkipped: [],
    skippedByExplicitConsumption: 0,
    pendingIds: deferredParts.map(p => p.id),
  };
  globalThis.__genericPartStreaming = streamAudit;

  const emitGenericParts = async parts => {
    const sharedPartMat = ctx.state._genericPartBuildingMat || (ctx.state._genericPartBuildingMat = buildingMat());
    const Bp = new GB(), MODB_P = [];
    let emitted = 0, skippedExplicit = 0;
    const emittedIds = [], emittedParentOwned = [], skippedExplicitIds = [], implicitlySkipped = [];
    let _mp0 = performance.now();
    for (let pi = 0; pi < parts.length; pi++) {
      if ((pi & 127) === 0 && performance.now() - _mp0 > 10) { await ctx.tick0?.(); _mp0 = performance.now(); }
      const p = parts[pi];
      if (processedParts.has(p.id)) continue;
      processedParts.add(p.id);
      if (DRAWN_B.has(p.id) || LMSKIP.has(p.id) || MALL_PARTS.has(p.id) || p.lm?.kind === 'own') { skippedExplicit++; skippedExplicitIds.push(p.id); continue; }
      const rings = orient(p.r.map(pts2)), c = centroid(rings[0]);
      const fid = p.pid && BID.has(p.pid) ? BID.get(p.pid) : addFeat('b', Object.assign({ t: 'building_part' }, p, { hs: p.hs }), c, p.h + 4);
      const parent = FT[fid].rec, seed = idSeed(p.id);
      const A = Math.abs(areaR(rings[0])), w = Math.sqrt(A), st = p.stO ?? (parent.st ?? (p.h > 45 ? 2 : 0));
      Bp.meta = [fid, p.hs, parseHex(p.c), p.mh];
      if (FT[fid].top < p.h + 6) FT[fid].top = p.h + 6;
      if (p.rs === 'pyramidal') {
        emitted++;
        emittedIds.push(p.id);
        if (p._bespokeParentOwned) emittedParentOwned.push(p.id);
        if (p.h - p.mh > 3 * w) { Bp.frustum(rings[0], p.mh, p.h, 0.54, [seed, st, 0, p.h], p.fl); continue; }
        const rh = Math.min(p.h - p.mh, w * 0.35); if (p.h - rh > p.mh + 0.2) Bp.prism(rings, p.mh, p.h - rh, st, seed, p.fl); Bp.meta[1] = 2; Bp.pyramid(rings[0], p.h - rh, rh, seed, st === 6 ? 6 : 4, p.fl); continue;
      }
      const stP = parent.n === 'The Plaza' ? 2 : st; if (stP !== st) Bp.meta[2] = -1;
      let pH = p.h;
      if (!(ctx.state.ISTIQLAL && p.pid === ctx.state.ISTIQLAL.r.id) && rings.length === 1 && A > 6) {
        const shP = ctx.insetRing?.(rings[0], 0.045) || ARCH.inset(rings[0], c, A, 0.045);
        if (shP) rings[0] = shP;
        if (pH - p.mh > 1.0) pH += ((seed * 17.3) % 1) * 0.04;
      }
      Bp.prism(rings, p.mh, pH, stP, seed, p.fl);
      emitted++;
      emittedIds.push(p.id);
      if (p._bespokeParentOwned) emittedParentOwned.push(p.id);
      if (pH - p.mh > 12 && rings.length === 1 && A > 60) MODB_P.push({ isPart: true, r: Object.assign({}, p, { st: stP, rf: 0, fl: p.fl || 3.5, n: parent.n, h: pH }), ring: rings[0], c, seed, mh: p.mh, fac: [[rings[0], p.mh, pH]], top: rings[0], typ: pH >= 40 ? 'kantor' : 'komersial', A, major: pH >= 40 });
    }
    if (MODB_P.length) MODB.push(...MODB_P);
    if (Bp._cnt > 0) { const m = new THREE.Mesh(Bp.build(), sharedPartMat); m.castShadow = m.receiveShadow = true; scene.add(m); PICK.push(m); }
    return { emitted, skippedExplicit, emittedIds, emittedParentOwned, skippedExplicitIds, implicitlySkipped, partModules: MODB_P };
  };

  const initial = await emitGenericParts(initialParts);
  streamAudit.emittedInitial = initial.emitted;
  streamAudit.emittedIds.push(...initial.emittedIds);
  streamAudit.emittedParentOwnedIds.push(...initial.emittedParentOwned);
  streamAudit.skippedExplicitIds.push(...initial.skippedExplicitIds);
  streamAudit.implicitlySkipped.push(...initial.implicitlySkipped);
  streamAudit.skippedByExplicitConsumption += initial.skippedExplicit;
  await buildModules(MODB);

  const residentRegions = new Set();
  ctx.flushDeferredBuildingParts = async regionId => {
    if (regionId) residentRegions.add(regionId);
    const eligible = deferredParts.filter(p => !processedParts.has(p.id) && p._deferredRegionIds.every(id => residentRegions.has(id)));
    if (!eligible.length) {
      streamAudit.pendingIds = deferredParts.filter(p => !processedParts.has(p.id)).map(p => p.id);
      return 0;
    }
    const out = await emitGenericParts(eligible);
    streamAudit.emittedDeferred += out.emitted;
    streamAudit.emittedIds.push(...out.emittedIds);
    streamAudit.emittedParentOwnedIds.push(...out.emittedParentOwned);
    streamAudit.skippedExplicitIds.push(...out.skippedExplicitIds);
    streamAudit.implicitlySkipped.push(...out.implicitlySkipped);
    streamAudit.skippedByExplicitConsumption += out.skippedExplicit;
    streamAudit.pendingIds = deferredParts.filter(p => !processedParts.has(p.id)).map(p => p.id);
    if (out.partModules.length && ctx.placeStreamer) ctx.placeStreamer.indexBuildings(out.partModules);
    return out.emitted;
  };
  ctx.failDeferredBuildingPartRegion = regionOrBundleId => {
    if (!regionOrBundleId) return;
    const matches = SPATIAL_REGIONS.filter(region => region.id === regionOrBundleId || region.bundle === regionOrBundleId);
    if (matches.length) for (const region of matches) residentRegions.add(region.id);
    else residentRegions.add(regionOrBundleId);
    queueMicrotask(() => ctx.flushDeferredBuildingParts?.());
  };

  if (LATTICE.length) { const lg = mergeGeometries(LATTICE.map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); return g; })); quantizeMobileGeometry(lg, { dropMeta: true }); attachCpuDropOnUpload(lg, false); const lm = new THREE.Mesh(lg, latticeM);
    lm.customDepthMaterial = latticeD; lm.castShadow = true; lm.receiveShadow = true; scene.add(lm); PICK.push(lm); LATTICE.length = 0; }
  if (KAT_LATTICE.length) { const kg = mergeGeometries(KAT_LATTICE.map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); return g; })); quantizeMobileGeometry(kg, { dropMeta: true }); attachCpuDropOnUpload(kg, false); const km = new THREE.Mesh(kg, katLatticeM);
    km.customDepthMaterial = latticeD; km.castShadow = true; km.receiveShadow = true; scene.add(km); PICK.push(km); KAT_LATTICE.length = 0; }
}
