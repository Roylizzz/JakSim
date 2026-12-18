import * as THREE from 'three';
import { wingRoof } from './wing-roof.js';
import { put3DText } from './text-3d.js';

export function initIstanaMA(ctx) {
  const {
    BID, FT, LK, LMK, LMSKIP, ORN, REC, areaR, centroid, goldM, hoverable, lampLM, monasMarble, monasPlazaMat, orient, patch, pts2, rep, roofLM, spireM, stallLM, stoneLM, tileM, waterMat, winIstana, winKat, woodLM
  } = ctx;
  const { frame, obbOf, box, cyl, ext, tris, quad, rect, gable, hip, edges, dedupe } = LK;
  /* ===== ISTANA MERDEKA (1873–1879, J.B. Drossaers) + SELURUH KOMPLEKS ISTANA KEPRESIDENAN JAKARTA:
     1) Istana Merdeka: Palladian / Indies Empire putih, kolong ventilasi granit, fasad 2 lapis berpilaster & kornis dentil,
        6 kolom Korintia berkanelur + pediment Garuda Pancasila 24K + tangga marmer 8 undakan berkarpet merah kenegaraan + lampu klasik,
        veranda belakang (Veranda Talks) menghadap Halaman Tengah, atap perisai bertingkat bermonitor & dormer + balustrade ber-urn.
     2) Masjid Baiturrahim (R.M. Soedarsono, 1961): serambi lengkung putih, atap limasan terakota, tambur oktagonal, kubah toska beriga 16 + mastaka emas & menara.
     3) Wisma Negara (R.M. Soedarsono, 1962): modern tropis 6 lantai dengan pelat peneduh horizontal, brise-soleil & pergola atap.
     4) Istana Negara (1796): Indies Empire putih penuh, 14 saka Korintia ke Jl. Veteran + serambi selatan ke Halaman Tengah.
     5) Seluruh Paviliun / Kantor Presiden / Posko Paspampres / Gedung Setneg Sayap Timur: kolonial neoklasik putih beratap terakota.
     6) Pelataran Upacara 17 Agustus, Pelataran Tiang Bendera oktagonal, 2 air mancur kolonial + parterre depan, & bundaran air mancur Halaman Tengah. ===== */
  const ist = REC.b.find(r => r.n === 'Istana Merdeka');
  if (ist) { const fid = BID.get(ist.id), ring = orient(ist.r.map(pts2))[0], fr = obbOf(ring);
    const toUV = ([x, z]) => [(x - fr.cx) * fr.u[0] + (z - fr.cz) * fr.u[1], (x - fr.cx) * fr.v[0] + (z - fr.cz) * fr.v[1]];
    const uv = ring.map(toUV), front = Math.sign(fr.u[1]) || 1;
    const UVs = uv.map(([du, dv]) => [du * front, dv * front]), maxU = Math.max(...UVs.map(p => p[0])), minU = Math.min(...UVs.map(p => p[0]));
    const fu = frame(fr.cx, fr.cz, front > 0 ? fr.a : fr.a + Math.PI); // fu: +u = selatan (muka Monas)
    const porchU0 = maxU - 8.8, wallU = porchU0 + 0.6;
    const body = dedupe(UVs.map(([du, dv]) => fu.P(Math.min(du, wallU), dv)));
    const PL0 = 2.0, EAVE = 13.0;
    /* podium granit bertingkat + kisi kolong Palladian */
    LMK.put(stoneLM, ext([ring], 0, PL0), fid);
    LMK.put(monasMarble, ext([body], PL0, EAVE), fid);
    for (const e of edges(body, 2.5)) {
      const n = Math.max(1, Math.floor((e.l - 1.4) / 3.6)), sp = e.l / n, ef = e.fr;
      for (let i = 0; i < n; i++) { const s = (i + 0.5) * sp;
        /* lantai utama: pintu/jendela krepyak tinggi ber-bovenlicht + kisi kolong granit */
        ORN.krepyakWin(ef, s, -0.07, PL0 + 1.35, 1.55, 5.1, fid, winIstana, monasMarble);
        LMK.put(spireM, box(ef, s, -0.08, 0.52, 1.05, 0.72, 0.14), fid); // kisi kolong bawah podium
        if (i) {
          LMK.put(monasMarble, box(ef, s - sp / 2, -0.18, PL0, 0.68, EAVE - PL0 - 0.85, 0.36), fid); // pilaster berkanelur
          LMK.put(monasMarble, box(ef, s - sp / 2, -0.24, EAVE - 1.45, 0.88, 0.58, 0.46), fid); // kapital pilaster
          LMK.put(stoneLM, box(ef, s - sp / 2, -0.22, PL0, 0.78, 0.55, 0.42), fid); // umpak pilaster
        }
      }
      /* horizontal belt-course tengah, arkitraf kornis, dentil & lis atap menjorok, serta langkan baluster */
      LMK.put(monasMarble, box(ef, e.l / 2, -0.18, PL0 + 6.95, e.l + 0.45, 0.24, 0.32), fid);
      LMK.put(monasMarble, box(ef, e.l / 2, -0.28, EAVE - 0.96, e.l + 0.75, 0.46, 0.56), fid);
      LMK.put(monasMarble, box(ef, e.l / 2, -0.44, EAVE - 0.5, e.l + 1.15, 0.5, 0.88), fid);
      LMK.put(stoneLM, box(ef, e.l / 2, -0.22, PL0 - 0.06, e.l + 0.55, 0.34, 0.46), fid);
      LMK.put(stoneLM, box(ef, e.l / 2, -0.26, 0.18, e.l + 0.65, 0.36, 0.5), fid);
      ORN.balustrade(ef, 0.3, e.l - 0.3, 0.18, EAVE, 1.12, fid, monasMarble, e.l > 5.5);
    }
    /* atap perisai kolonial cokelat-terakota hangat (verified gmaps_sat_istana.png!) terselip rapi di balik balustrade putih + 5 tiang bendera Merah-Putih puncak */
    { const u0 = minU + 12.5, u1 = wallU - 1.2, hwR = 16.5;
      LMK.putC(stallLM, hip(fu, u0, u1, -hwR, hwR, EAVE + 0.15, EAVE + 3.05), fid, 0x7c4637);
      const mu0 = (u0 + u1) * 0.5 - 7.5, mu1 = (u0 + u1) * 0.5 + 7.5;
      LMK.put(monasMarble, box(fu, (mu0 + mu1) / 2, 0, EAVE + 2.35, mu1 - mu0, 1.35, 5.4), fid);
      LMK.putC(stallLM, hip(fu, mu0 - 0.6, mu1 + 0.6, -3.1, 3.1, EAVE + 3.68, EAVE + 4.65), fid, 0x743f31);
      /* 5 tiang bendera Merah-Putih kenegaraan di mahkota parapet depan Istana Merdeka (sv_merdeka_istana.png!) */
      for (const dv of [-7.2, -3.6, 0, 3.6, 7.2]) {
        const [fx, fz] = fu.P(wallU - 0.4, dv);
        LMK.put(spireM, cyl(fx, fz, EAVE + 0.9, 3.4, 0.045, 0.03, 6), fid);
        LMK.putC(stallLM, box(fu, wallU - 0.4, dv + 0.45, EAVE + 3.55, 0.06, 0.42, 0.85), fid, 0xcc1d24);
        LMK.putC(stallLM, box(fu, wallU - 0.4, dv + 0.45, EAVE + 3.13, 0.06, 0.42, 0.85), fid, 0xf2f2ef);
      }
    }
    /* serambi depan Palladian (selatan, menghadap Monas): 6 kolom Korintia agung, pediment Garuda 24K, tangga marmer 8 undakan berkarpet merah kenegaraan */
    { const vs = UVs.filter(p => p[0] > maxU - 3.5).map(p => p[1]), v0 = Math.min(...vs), v1 = Math.max(...vs), vc = (v0 + v1) / 2, W = v1 - v0, u1 = maxU;
      const colH = EAVE - 1.65 - PL0, cu = u1 - 0.95;
      /* lantai marmer teras serambi & karpet merah kenegaraan */
      LMK.put(monasPlazaMat, box(fu, (wallU + u1) / 2, vc, PL0 - 0.04, u1 - wallU + 0.4, 0.12, W + 0.4), fid);
      LMK.putC(stallLM, box(fu, (wallU + u1) / 2 + 0.3, vc, PL0 + 0.04, u1 - wallU + 0.6, 0.05, 4.4), fid, 0x9e1820);
      for (let k = 0; k < 6; k++) { const dv = v0 + 1.15 + (W - 2.3) * k / 5, [x, z] = fu.P(cu, dv);
        ORN.col(x, z, PL0, colH, 0.55, 'corinthian', fid, monasMarble, fu.ry); }
      /* kolom tepi samping serambi (kedalaman serambi terbuka) */
      for (const sd of [-1, 1]) for (const du of [wallU + (cu - wallU) * 0.5]) { const [x, z] = fu.P(du, vc + sd * (W / 2 - 1.15)); ORN.col(x, z, PL0, colH, 0.5, 'corinthian', fid, monasMarble, fu.ry); }
      ORN.pediment(fu, wallU, u1 + 0.25, vc, PL0 + colH, W + 0.4, fid, { entH: 1.55, pH: W * 0.155, garuda: true, roofMat: roofLM });
      /* pintu agung istana + jendela lengkung fanlight + bingkai berkolom + 2 jendela pendamping */
      LMK.put(woodLM, box(fu, wallU + 0.05, vc, PL0, 0.16, 5.6, 3.2), fid);
      LMK.put(winIstana, box(fu, wallU + 0.07, vc, PL0 + 5.6, 0.14, 1.45, 3.2), fid);
      LMK.put(monasMarble, box(fu, wallU + 0.18, vc, PL0 + 7.05, 0.38, 0.34, 3.9), fid);
      for (const sd of [-1, 1]) { const [px, pz] = fu.P(wallU + 0.22, vc + sd * 2.15); ORN.col(px, pz, PL0, 7.05, 0.24, 'ionic', fid, monasMarble, fu.ry); }
      /* tangga marmer seremonial 8 undakan + karpet merah turun ke pelataran + pipi tangga marmer ber-urn & lampu dua-bola */
      const stW = W - 3.6;
      for (let k = 0; k < 8; k++) {
        const yStep = PL0 - k * (PL0 / 8), uStep = u1 + 0.28 + k * 0.52;
        LMK.put(k % 2 === 0 ? monasMarble : stoneLM, box(fu, uStep, vc, 0, 0.54, yStep, stW), fid);
        LMK.putC(stallLM, box(fu, uStep + 0.02, vc, yStep - 0.02, 0.56, 0.06, 4.4), fid, 0xa81b24);
      }
      for (const sd of [-1, 1]) {
        const sv = vc + sd * (stW / 2 + 0.55);
        LMK.put(monasMarble, box(fu, u1 + 2.35, sv, 0, 4.7, PL0 + 0.45, 0.85), fid);
        ORN.urn(...fu.P(u1 + 0.65, sv), PL0 + 0.45, 0.58, fid, monasMarble);
        const [lx, lz] = fu.P(u1 + 4.2, sv);
        LMK.put(spireM, cyl(lx, lz, PL0 + 0.45, 1.9, 0.13, 0.075, 8), fid);
        LMK.put(spireM, box(fu, u1 + 4.2, sv, PL0 + 2.15, 0.09, 0.09, 1.05), fid);
        for (const ds of [-0.46, 0.46]) { const [gx, gz] = fu.P(u1 + 4.2, sv + ds);
          LMK.put(lampLM, new THREE.SphereGeometry(0.24, 10, 8).translate(gx, PL0 + 2.36, gz), fid);
          LMK.put(goldM, new THREE.ConeGeometry(0.27, 0.2, 8).translate(gx, PL0 + 2.6, gz), fid); }
      }
    }
    /* veranda belakang Istana Merdeka (Veranda Talks, menghadap utara ke Halaman Tengah & Istana Negara): 6 kolom + tangga marmer + teras */
    { const bu = minU, bw = 20, bDp = 5.6, colH = EAVE - 2.0 - PL0;
      const bf = frame(...fu.P(bu, 0), fu.a + Math.PI); // +u mengarah ke utara (keluar menuju Halaman Tengah)
      LMK.put(stoneLM, box(bf, bDp / 2, 0, 0, bDp, PL0, bw + 1.2), fid);
      LMK.put(monasPlazaMat, box(bf, bDp / 2, 0, PL0 - 0.04, bDp - 0.2, 0.12, bw + 0.6), fid);
      for (let k = 0; k < 6; k++) { const dv = -bw / 2 + 1.2 + (bw - 2.4) * k / 5; const [x, z] = bf.P(bDp - 0.75, dv);
        ORN.col(x, z, PL0, colH, 0.44, 'ionic', fid, monasMarble, bf.ry); }
      LMK.put(monasMarble, box(bf, bDp / 2, 0, PL0 + colH, bDp + 0.4, 1.25, bw + 1.4), fid);
      const bfEdge = frame(...bf.P(bDp - 0.2, 0), bf.a + Math.PI / 2);
      ORN.balustrade(bfEdge, -bw / 2, bw / 2, 0, PL0 + colH + 1.25, 1.05, fid, monasMarble, true);
      for (let k = 0; k < 6; k++) LMK.put(monasMarble, box(bf, bDp + 0.3 + k * 0.5, 0, 0, 0.52, PL0 - k * (PL0 / 6), 9.2), fid);
      for (const sd of [-1, 1]) { LMK.put(monasMarble, box(bf, bDp + 1.6, sd * 5.0, 0, 3.2, PL0 + 0.3, 0.65), fid); ORN.urn(...bf.P(bDp + 2.8, sd * 5.0), PL0 + 0.3, 0.5, fid, monasMarble); }
    }
    ist.h = EAVE; ist.hs = 2; Object.assign(FT[fid], { top: EAVE + 9, hTxt: '±18 m (cumbre del frontón y lucernario)', hSrc: 'Indies Empire / Palladian 1873–1879: 6 kolom Korintia, Garuda 24K, karpet merah seremonial, veranda belakang, monitor atap' });
    FT[fid].note = 'Istana Merdeka (Drossaers, 1873–1879), menghadap selatan ke Monas. 6 kolom Korintia berkanelur, Garuda Pancasila 24K, tangga marmer berkarpet merah kenegaraan, Veranda Belakang, atap perisai bermonitor & dormer, serta Pelataran Upacara 17 Agustus.';

    /* ===== PELATARAN UPACARA 17 AGUSTUS, TIANG BENDERA, AIR MANCUR KOLONIAL & HALAMAN TENGAH KOMPLEKS ISTANA ===== */
    { const mx = fr.cx, flagX = mx, flagZ = -1419;
      const plazaRect = (x0, x1, z0, z1, y = 0.16) => {
        const w = x1 - x0, d = z1 - z0, cxP = (x0 + x1) * 0.5, czP = (z0 + z1) * 0.5;
        LMK.put(monasPlazaMat, new THREE.BoxGeometry(w, y + 0.18, d).translate(cxP, (y - 0.18) * 0.5, czP), fid);
      };
      const curbBox = (x, z, w, d, h = 0.26, y = 0.14) => LMK.put(monasMarble, new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), fid);
      const palLamp = (lx, lz, y0 = 0.14) => {
        LMK.put(spireM, cyl(lx, lz, y0, 0.55, 0.24, 0.18, 8), fid);
        LMK.put(spireM, cyl(lx, lz, y0 + 0.55, 3.45, 0.09, 0.065, 6), fid);
        LMK.put(spireM, new THREE.BoxGeometry(0.95, 0.08, 0.08).translate(lx, y0 + 3.88, lz), fid);
        for (const sd of [-0.42, 0.42]) {
          LMK.put(lampLM, new THREE.SphereGeometry(0.21, 8, 6).translate(lx + sd, y0 + 4.08, lz), fid);
          LMK.put(goldM, new THREE.ConeGeometry(0.24, 0.16, 8).translate(lx + sd, y0 + 4.3, lz), fid);
        }
      };
      const palBench = (bx, bz, ry) => {
        LMK.put(woodLM, new THREE.BoxGeometry(2.1, 0.09, 0.58).rotateY(ry).translate(bx, 0.58, bz), fid);
        LMK.put(woodLM, new THREE.BoxGeometry(2.1, 0.36, 0.08).rotateY(ry).translate(bx - Math.sin(ry) * 0.24, 0.86, bz - Math.cos(ry) * 0.24), fid);
        for (const sd of [-0.78, 0.78]) LMK.put(monasMarble, new THREE.BoxGeometry(0.16, 0.44, 0.54).translate(sd, 0.36, 0).rotateY(ry).translate(bx, 0, bz), fid);
        if (ctx.WORLD_ANCHORS?.seats) ctx.WORLD_ANCHORS.seats.push({ x: bx, y: 0.22, z: bz, yaw: ry, kind: 'bench', occ: -1 });
      };
      const palFountain = (fx, fz, R = 4.2) => {
        LMK.put(stoneLM, new THREE.CylinderGeometry(R + 0.45, R + 0.58, 0.42, 24).translate(fx, 0.34, fz), fid);
        LMK.put(monasMarble, new THREE.TorusGeometry(R + 0.16, 0.24, 8, 28).rotateX(Math.PI / 2).translate(fx, 0.68, fz), fid);
        LMK.put(waterMat, new THREE.CircleGeometry(R + 0.04, 24).rotateX(-Math.PI / 2).translate(fx, 0.66, fz), fid);
        LMK.put(monasMarble, cyl(fx, fz, 0.45, 1.35, 0.55, 0.32, 12), fid);
        LMK.put(monasMarble, new THREE.CylinderGeometry(1.45, 0.55, 0.32, 16).translate(fx, 1.76, fz), fid);
        LMK.put(monasMarble, cyl(fx, fz, 1.82, 0.85, 0.28, 0.16, 10), fid);
        LMK.put(monasMarble, new THREE.CylinderGeometry(0.72, 0.25, 0.22, 14).translate(fx, 2.66, fz), fid);
        LMK.put(monasMarble, cyl(fx, fz, 2.72, 1.3, 0.08, 0.02, 8), fid); // pancuran air tengah
      };
      /* 1. Teras depan Istana Merdeka + promenade sumbu upacara lurus ke Gerbang Utama (bersambung tanpa tumpang tindih koplanar!) */
      plazaRect(-400, -333, -1456, -1441, 0.145);
      plazaRect(flagX - 4.8, flagX + 4.8, -1441, -1382.5, 0.145);
      /* 2. Pelataran Oktagonal Tiang Bendera 17 Agustus (18×18 m) + mimbar 3 undakan marmer + tiang 18 m */
      LMK.put(monasPlazaMat, new THREE.CylinderGeometry(10.5, 10.8, 0.16, 8).rotateY(Math.PI / 8).translate(flagX, 0.16, flagZ), fid);
      LMK.put(monasMarble, new THREE.CylinderGeometry(3.8, 4.1, 0.26, 8).rotateY(Math.PI / 8).translate(flagX, 0.34, flagZ), fid);
      LMK.put(monasMarble, new THREE.CylinderGeometry(2.6, 2.85, 0.28, 8).rotateY(Math.PI / 8).translate(flagX, 0.6, flagZ), fid);
      LMK.put(monasMarble, new THREE.CylinderGeometry(1.45, 1.65, 0.38, 8).rotateY(Math.PI / 8).translate(flagX, 0.92, flagZ), fid);
      LMK.put(goldM, new THREE.CylinderGeometry(1.52, 1.52, 0.08, 8).rotateY(Math.PI / 8).translate(flagX, 1.12, flagZ), fid);
      LMK.put(monasMarble, cyl(flagX, flagZ, 1.1, 16.8, 0.14, 0.075, 12), fid);
      LMK.put(goldM, new THREE.SphereGeometry(0.28, 12, 8).translate(flagX, 18.08, flagZ), fid);
      /* 3. Dua air mancur kolonial + parterre boxwood + bunga merah-emas mengapit halaman upacara depan */
      for (const sd of [-1, 1]) {
        const fx = flagX + sd * 19.5, fz = -1414;
        palFountain(fx, fz, 3.9);
        /* cincin pagar tanaman boxwood & bedengan bunga tropis */
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, hx = fx + Math.cos(a) * 6.4, hz = fz + Math.sin(a) * 6.4;
          LMK.putC(stallLM, new THREE.BoxGeometry(3.6, 0.68, 1.15).rotateY(-a + Math.PI / 2).translate(hx, 0.42, hz), fid, 0x2f5f28);
          LMK.putC(stallLM, new THREE.BoxGeometry(2.6, 0.44, 0.72).rotateY(-a + Math.PI / 2).translate(fx + Math.cos(a) * 5.2, 0.3, fz + Math.sin(a) * 5.2), fid, k % 2 ? 0xc83a32 : 0xdfa628); }
        /* deret lampu taman kolonial mengapit promenade sumbu upacara */
        for (const lz of [-1436, -1425, -1410, -1396]) palLamp(flagX + sd * 5.5, lz, 0.14);
        palBench(flagX + sd * 6.4, -1419, sd > 0 ? -Math.PI / 2 : Math.PI / 2);
      }
      /* kerb marmer rendah sepanjang promenade depan */
      for (const sd of [-1, 1]) { curbBox(flagX + sd * 4.85, -1434, 0.28, 14, 0.22); curbBox(flagX + sd * 4.85, -1396, 0.28, 22, 0.22); }
      /* 4. Pelataran Marmer Masjid Baiturrahim */
      plazaRect(-462, -416, -1500, -1451, 0.145);
      /* 5. Halaman Tengah (Central Courtyard antara Istana Merdeka & Istana Negara): jalur silang granit + bundaran air mancur agung */
      const htx = -376, htz = -1586;
      plazaRect(htx - 3.2, htx + 3.2, -1649, -1527, 0.145);
      plazaRect(-404, htx - 3.2, htz - 2.8, htz + 2.8, 0.145);
      plazaRect(htx + 3.2, -349, htz - 2.8, htz + 2.8, 0.145);
      LMK.put(monasPlazaMat, new THREE.CylinderGeometry(11.2, 11.5, 0.16, 28).translate(htx, 0.15, htz), fid);
      palFountain(htx, htz, 4.9);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4;
        palLamp(htx + Math.cos(a) * 9.8, htz + Math.sin(a) * 9.8, 0.15);
        palBench(htx + Math.cos(a) * 7.8, htz + Math.sin(a) * 7.8, -a + Math.PI / 2);
        LMK.putC(stallLM, new THREE.BoxGeometry(5.5, 0.72, 1.25).rotateY(-a + Math.PI / 2).translate(htx + Math.cos(a) * 13.5, 0.44, htz + Math.sin(a) * 13.5), fid, 0x31642a);
      }
      /* 6. Pelataran Depan Istana Negara & Inner Palace Courtyards (sub-road paved stone/tarmac hardscape yTop = 0.145 -> eliminates bare green grass between palace buildings!) */
      if (ctx.CUSTOM_STERILE_RECTS) ctx.CUSTOM_STERILE_RECTS.push([-675, -205, -1795, -1372]); // Ring-1 underground utilities & zero stray street-furniture poles/PKL!
      plazaRect(-445, -255, -1772, -1734, 0.145); // Istana Negara & Bina Graha Grand North Forecourt
      plazaRect(-455, -268, -1734, -1645, 0.145); // Inner Palace Service & Biro Pers Courtyard

      /* 7. EXACT SEGMENTED JL. MEDAN MERDEKA UTARA PERIMETER FENCE + 4 AUTHENTIC PALACE GATES + PASPAMPRES GUARDHOUSES (ZERO driveway blockage!) */
      const fzS = -1389.0;
      LMK.putC(stallLM, new THREE.BoxGeometry(274.0, 0.30, 2.8).translate(-354.0, 0.03, -1385.8), fid, 0x9b4f42); // red-brick Merdeka Utara sidewalk
      const putFenceRun = (xA, xB) => {
        const L = xB - xA;
        if (L < 3.0) return;
        const xc = (xA + xB) * 0.5;
        const nB = Math.max(1, Math.round(L / 4.8)), bL = L / nB;
        LMK.put(monasMarble, new THREE.BoxGeometry(L, 0.54, 0.36).translate(xc, 0.15, fzS), fid);
        LMK.put(spireM,      new THREE.BoxGeometry(L, 1.78, 0.08).translate(xc, 1.31, fzS), fid);
        LMK.put(goldM,       new THREE.BoxGeometry(L, 0.10, 0.10).translate(xc, 2.24, fzS), fid);
        for (let k = 0; k <= nB; k++) {
          const px = xA + k * bL;
          LMK.put(monasMarble, new THREE.BoxGeometry(0.56, 2.55, 0.56).translate(px, 1.15, fzS), fid);
          LMK.put(monasMarble, new THREE.BoxGeometry(0.68, 0.18, 0.68).translate(px, 2.50, fzS), fid);
        }
      };
      const putPalaceGate = (gx, halfW, withGuard = true, isMain = false) => {
        for (const sd of [-1, 1]) {
          const px = gx + sd * halfW;
          /* Monumental fluted marble gate pier + 4-globe classical lantern */
          LMK.put(monasMarble, new THREE.BoxGeometry(0.92, 3.45, 0.92).translate(px, 1.60, fzS), fid);
          LMK.put(monasMarble, new THREE.BoxGeometry(1.10, 0.24, 1.10).translate(px, 3.40, fzS), fid);
          LMK.put(spireM, cyl(px, fzS, 3.52, 2.1, 0.075, 0.055, 8), fid);
          for (let li = 0; li < 4; li++) {
            const la = li * Math.PI * 0.5;
            LMK.put(lampLM, new THREE.SphereGeometry(0.18, 8, 6).translate(px + Math.cos(la) * 0.38, 5.55, fzS + Math.sin(la) * 0.38), fid);
          }
          /* Open wrought-iron gate leaf swung inward cleanly along driveway side (zero road blockage!) */
          LMK.put(spireM, new THREE.BoxGeometry(0.10, 2.25, Math.min(3.8, halfW * 0.72)).translate(px - sd * 0.35, 1.25, fzS - Math.min(2.1, halfW * 0.38)), fid);
          LMK.put(goldM,  new THREE.BoxGeometry(0.12, 0.14, Math.min(3.8, halfW * 0.72)).translate(px - sd * 0.35, 2.42, fzS - Math.min(2.1, halfW * 0.38)), fid);
        }
        if (withGuard) {
          /* Paspampres maroon-roofed security guardhouse tucked cleanly beside gate pier (off-road!) */
          const ghX = gx + (isMain ? halfW + 3.4 : -halfW - 3.2), ghZ = fzS - 2.6;
          LMK.put(stoneLM,     new THREE.BoxGeometry(3.5, 0.38, 3.3).translate(ghX, 0.08, ghZ), fid);
          LMK.put(monasMarble, new THREE.BoxGeometry(3.1, 2.85, 2.9).translate(ghX, 1.65, ghZ), fid);
          LMK.put(winIstana,   new THREE.BoxGeometry(3.18, 1.05, 1.8).translate(ghX, 2.05, ghZ), fid);
          LMK.put(winIstana,   new THREE.BoxGeometry(1.9, 1.05, 2.98).translate(ghX, 2.05, ghZ), fid);
          LMK.putC(stallLM,    hip(frame(ghX, ghZ, 0), -2.05, 2.05, -1.95, 1.95, 3.05, 4.30), fid, 0x7a2b25);
        }
      };
      /* Exact road-clear fence segments matching real OSM driveway openings:
         SW entrance (-469), West Gate w201190478 (-396.5), Main Ceremonial Gate (-367.8), East Gate w201190478 (-322.0), East Protocol Gate w201190474 (-286.0)! */
      putFenceRun(-490.0, -475.5);
      putFenceRun(-462.5, -403.5);
      putPalaceGate(-396.5, 6.2, true, false);
      putFenceRun(-389.5, -376.8);
      putPalaceGate(flagX, 8.6, true, true);
      putFenceRun(-358.8, -329.0);
      putPalaceGate(-322.0, 6.2, true, false);
      putFenceRun(-315.0, -293.0);
      putPalaceGate(-286.0, 6.0, false, false);
      putFenceRun(-279.0, -218.0);

      /* 8. COMPLEMENTARY ARCHITECTURAL PARCEL ELEMENTS ACROSS ISTANA MERDEKA & HALAMAN TENGAH (ZERO road-blocking tents!):
         - Formal Marble Monument Plaque "ISTANA MERDEKA" flanking central ceremonial gate
         - Symmetrical Front Lawn Parterres, Floral Borders, Classic Twin-Globe Lamps, Benches & VIP State Sedan Bays
         - Open Manicured Halaman Tengah Courtyard Gardens (replaces the road-blocking white tent!) */
      { /* Marble-and-gold monument sign facing Jl. Medan Merdeka Utara */
        const mX = flagX - 13.5, mZ = fzS - 3.2;
        LMK.put(stoneLM,     new THREE.BoxGeometry(6.8, 0.42, 1.25).translate(mX, 0.14, mZ), fid);
        LMK.put(monasMarble, new THREE.BoxGeometry(6.2, 1.85, 0.58).translate(mX, 1.25, mZ), fid);
        LMK.put(goldM,       new THREE.BoxGeometry(6.35, 0.14, 0.66).translate(mX, 2.20, mZ), fid);
        put3DText(LMK, goldM, 'ISTANA MERDEKA', mX, 1.15, mZ + 0.34, 0, 1, 0.42, 0.07, fid);
      }
      /* Symmetrical manicured parterre hedges, floral borders, twin-globe lamps & benches across Front Lawn & Halaman Tengah */
      for (const sd of [-1, 1]) {
        const px0 = flagX + sd * 34.0;
        /* Front lawn framed garden bed + low marble curb + flowering red/gold beds + benches */
        LMK.put(monasMarble, new THREE.BoxGeometry(16.0, 0.24, 0.28).translate(px0, 0.16, -1403.0), fid);
        LMK.put(monasMarble, new THREE.BoxGeometry(16.0, 0.24, 0.28).translate(px0, 0.16, -1430.0), fid);
        LMK.putC(stallLM,    new THREE.BoxGeometry(14.5, 0.52, 0.95).translate(px0, 0.34, -1404.2), fid, 0x2e6228);
        LMK.putC(stallLM,    new THREE.BoxGeometry(12.0, 0.36, 0.65).translate(px0, 0.26, -1405.4), fid, 0xc83830);
        palLamp(px0 - 7.5, -1403.0, 0.14);
        palLamp(px0 + 7.5, -1403.0, 0.14);
        palBench(px0, -1431.5, 0);
        /* Halaman Tengah symmetrical courtyard parterres (100% clear of loop road w201190478!) */
        const hx = htx + sd * 14.5;
        LMK.put(monasMarble, new THREE.BoxGeometry(10.5, 0.24, 22.0).translate(hx, 0.12, htz), fid);
        LMK.putC(stallLM,    new THREE.BoxGeometry(9.6, 0.14, 21.0).translate(hx, 0.22, htz), fid, 0x356b2e);
        LMK.putC(stallLM,    new THREE.BoxGeometry(7.6, 0.48, 0.90).translate(hx, 0.38, htz - 8.2), fid, 0x2a5a24);
        LMK.putC(stallLM,    new THREE.BoxGeometry(7.6, 0.48, 0.90).translate(hx, 0.38, htz + 8.2), fid, 0x2a5a24);
        LMK.putC(stallLM,    new THREE.BoxGeometry(5.5, 0.34, 0.65).translate(hx, 0.32, htz), fid, sd > 0 ? 0xd8a224 : 0xc6362e);
        palLamp(hx, htz - 11.8, 0.14);
        palLamp(hx, htz + 11.8, 0.14);
        palBench(hx - sd * 6.2, htz, sd > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
      }
      /* Paved Granite VIP Protocol Drop-Off Apron (East of Istana Merdeka, yTop = 0.145 m + marble curb -> sedans sit strictly on stone paving, NEVER on grass!) */
      { LMK.put(monasPlazaMat, new THREE.BoxGeometry(10.5, 0.295, 19.5).translate(-322.0, -0.002, -1486.0), fid);
        LMK.put(monasMarble,   new THREE.BoxGeometry(10.9, 0.34, 0.30).translate(-322.0, 0.02, -1495.8), fid);
        LMK.put(monasMarble,   new THREE.BoxGeometry(10.9, 0.34, 0.30).translate(-322.0, 0.02, -1476.2), fid);
        for (const vz of [-1491.0, -1486.0, -1481.0]) {
          const fc = frame(-322.0, vz, 0.06);
          LMK.putC(stallLM,  box(fc, 0, 0, 0.20, 4.8, 0.68, 1.90), fid, 0x16191f);
          LMK.put(winIstana, box(fc, -0.15, 0, 0.86, 2.55, 0.52, 1.68), fid);
          LMK.putC(stallLM,  box(fc, -0.15, 0, 1.36, 2.20, 0.10, 1.60), fid, 0x16191f);
        }
      }
      /* Masjid Baiturrahim Courtyard Wudhu Pavilion Canopy & Benches (west edge of marble plaza) */
      { const fw = frame(-458.0, -1476.0, 0);
        LMK.put(monasMarble, box(fw, 0, 0, 3.15, 3.6, 0.28, 11.0), fid);
        for (const dv of [-4.6, 0, 4.6]) {
          LMK.put(monasMarble, cyl(-458.0 - 1.4, -1476.0 + dv, 0.15, 3.05, 0.14, 0.12, 8), fid);
          LMK.put(monasMarble, cyl(-458.0 + 1.4, -1476.0 + dv, 0.15, 3.05, 0.14, 0.12, 8), fid);
        }
        palBench(-454.5, -1456.0, 0);
        palBench(-432.0, -1454.0, 0);
      }
      /* HUTAN TAMAN KERATON ISTANA MERDEKA & HALAMAN TENGAH (85+ pohon rimbun berlapis termasuk Beringin Agung barat Istana Merdeka & East Palace Grove!) */
      if (ctx.state?.EXTRA_TREES) {
        const istanaTrees = [
          /* Iconic Giant Banyan (Beringin Agung) & grove west of Istana Merdeka / Masjid Baiturrahim (sv_merdeka_istana.png!) */
          [-410, -1420, 'beringin', 1.32], [-424, -1434, 'trembesi', 1.18], [-404, -1442, 'angsana', 1.10],
          [-462, -1432, 'trembesi', 1.16], [-478, -1462, 'angsana', 1.12],  [-498, -1458, 'mahoni', 1.08],
          [-470, -1488, 'ketapang_tier', 1.06], [-482, -1494, 'tabebuya', 0.96], [-468, -1398, 'palem', 0.98],
          [-442, -1398, 'palem', 0.96],    [-424, -1398, 'ketapang_tier', 1.04],
          [-454, -1414, 'angsana', 1.14],  [-436, -1418, 'trembesi', 1.18], [-474, -1424, 'mahoni', 1.10],
          /* East front & side lawn framing Istana Merdeka & East Wings (keeping central flagpole axis wide open!) */
          [-326, -1438, 'trembesi', 1.18], [-314, -1422, 'beringin', 1.24], [-308, -1458, 'angsana', 1.12],
          [-328, -1468, 'ketapang_tier', 1.05], [-304, -1476, 'mahoni', 1.12], [-298, -1496, 'tabebuya', 0.98],
          [-336, -1398, 'palem', 0.98],    [-306, -1398, 'angsana', 1.10],  [-290, -1402, 'ketapang_tier', 1.06],
          [-274, -1462, 'trembesi', 1.16], [-264, -1486, 'angsana', 1.10],  [-292, -1518, 'mahoni', 1.08],
          [-312, -1506, 'trembesi', 1.16], [-324, -1518, 'angsana', 1.12],  [-306, -1534, 'ketapang_tier', 1.08],
          [-296, -1556, 'beringin', 1.22], [-312, -1566, 'mahoni', 1.10],   [-284, -1528, 'palem', 0.98],
          [-286, -1442, 'angsana', 1.14],  [-268, -1434, 'trembesi', 1.16], [-256, -1450, 'ketapang_tier', 1.08],
          /* Lush Halaman Tengah (Central Palace Garden between Istana Merdeka & Istana Negara) */
          [-418, -1556, 'angsana', 1.10],  [-422, -1586, 'trembesi', 1.16], [-416, -1616, 'mahoni', 1.08],
          [-394, -1546, 'palem', 0.96],    [-392, -1566, 'tabebuya', 0.94], [-392, -1606, 'ketapang_tier', 1.04],
          [-388, -1626, 'angsana', 1.08],  [-364, -1544, 'palem', 0.96],    [-344, -1548, 'ketapang_tier', 1.04],
          [-340, -1568, 'tabebuya_yel', 0.94], [-338, -1612, 'angsana', 1.08], [-344, -1632, 'mahoni', 1.06],
          [-358, -1636, 'palem', 0.95],    [-374, -1636, 'palem', 0.95],    [-334, -1526, 'trembesi', 1.14],
          /* West side along Jl. Veteran IV / Wisma Negara / Biro PI */
          [-474, -1536, 'angsana', 1.10],  [-472, -1568, 'ketapang_tier', 1.06], [-470, -1600, 'mahoni', 1.08],
          [-466, -1632, 'glodokan', 0.96], [-432, -1532, 'palem', 0.94],    [-432, -1602, 'tabebuya', 0.92],
          /* East side around Bina Graha & Wantimpres & BPIP */
          [-296, -1640, 'angsana', 1.10],  [-274, -1652, 'trembesi', 1.14], [-256, -1664, 'ketapang_tier', 1.04],
          [-286, -1544, 'mahoni', 1.08],   [-288, -1576, 'angsana', 1.10],  [-290, -1606, 'tabebuya', 0.94],
        ];
        for (const [tx, tz, sp, sc] of istanaTrees) {
          if (ctx.roadNear?.(tx, tz, -1, 1.8) || ctx.inBld?.(tx, tz, 1.8)) continue;
          ctx.state.EXTRA_TREES.push([tx, tz, sp, sc, 0, 2]);
        }
      }
    }
  }

  /* ===== MASJID BAITURRAHIM (Kompleks Istana, R.M. Soedarsono 1961 — VERIFIED gmaps_sat_istana.png!):
     Serambi lengkung putih, atap limasan putih-abu terang, tambur oktagonal putih, kubah putih-perak beriga 16 + mastaka emas & menara! ===== */
  const bait = REC.b.find(r => r.n === 'Masjid Baiturrahim');
  if (bait) {
    const fid = BID.get(bait.id), ring = orient(bait.r.map(pts2))[0], o = obbOf(ring), [cx, cz] = centroid(ring);
    const domeTealM = patch(new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.36, metalness: 0.22 }), 'baitDome', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
        { vec4 dp = texture2D(uWallPBR, vec2(vWPos.x + vWPos.z, vWPos.y) * 0.55); diffuseColor.rgb *= (0.92 + 0.14 * dp.b) * (1.0 - 0.16 * wetAt(vWPos.xz)); }`);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.96, 0.86) * uNight * 0.22;'); });
    const PL = 1.0, EAVE = 6.2;
    /* podium batu putih & dinding ruang shalat + pilaster & jendela lengkung islami */
    LMK.put(stoneLM, ext([ring], 0, PL), fid);
    LMK.put(monasMarble, ext([ring], PL, EAVE), fid);
    for (const e of edges(ring, 3.0)) {
      const n = Math.max(1, Math.floor((e.l - 1.2) / 3.4)), sp = e.l / n, ef = e.fr;
      for (let i = 0; i < n; i++) { const s = (i + 0.5) * sp;
        ORN.gothicArch(ef, s, -0.08, PL + 0.9, 1.5, 2.7, fid, { glass: winKat, wall: monasMarble });
        if (i) LMK.put(monasMarble, box(ef, s - sp / 2, -0.18, PL, 0.52, EAVE - PL, 0.34), fid);
      }
      LMK.put(monasMarble, box(ef, e.l / 2, -0.35, EAVE - 0.45, e.l + 0.9, 0.45, 0.72), fid); // lis teritis putih
    }
    /* atap limasan putih-abu terang (bukan oranye terang! sesuai gmaps_sat_istana.png) mengikuti 9 sisi poligon asli Masjid Baiturrahim */
    { const offR = (rg, d) => rg.map((p, i) => {
        const a = rg[(i - 1 + rg.length) % rg.length], b = rg[(i + 1) % rg.length];
        const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
        const n1 = [(p[1] - a[1]) / l1, -(p[0] - a[0]) / l1], n2 = [(b[1] - p[1]) / l2, -(b[0] - p[0]) / l2];
        const bx = n1[0] + n2[0], bz = n1[1] + n2[1], bl = Math.hypot(bx, bz) || 1, cs = Math.max(0.45, (bx * n1[0] + bz * n1[1]) / bl);
        return [p[0] + bx / bl * (d / cs), p[1] + bz / bl * (d / cs)];
      });
      const outerR = offR(ring, 0.55), peak = [cx, EAVE + 3.4, cz], pts = [];
      for (let k = 0; k < outerR.length; k++) { const a = outerR[k], b = outerR[(k + 1) % outerR.length]; pts.push([a[0], EAVE - 0.05, a[1]], [b[0], EAVE - 0.05, b[1]], peak); }
      LMK.put(stoneLM, tris(pts), fid);
      LMK.put(monasMarble, ext([outerR], EAVE - 0.25, EAVE), fid);
    }
    /* tambur oktagonal putih + jendela clerestory melingkar + sabuk kaligrafi emas */
    const dY = EAVE + 3.1, dR = 8.4;
    LMK.put(monasMarble, new THREE.CylinderGeometry(dR, dR + 0.35, 3.2, 8).rotateY(Math.PI / 8).translate(cx, dY + 1.6, cz), fid);
    LMK.put(goldM, new THREE.CylinderGeometry(dR + 0.24, dR + 0.24, 0.38, 8).rotateY(Math.PI / 8).translate(cx, dY + 3.15, cz), fid);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, ef = frame(cx + Math.cos(a) * dR * 0.94, cz + Math.sin(a) * dR * 0.94, a + Math.PI / 2);
      for (const ds of [-1.5, 0, 1.5]) LMK.put(winKat, box(ef, ds, -0.12, dY + 0.7, 0.85, 1.85, 0.16), fid); }
    /* kubah utama hijau-toska beriga 16 + puncak mastaka bulan-bintang 24K */
    const kY = dY + 3.2, kR = 7.9;
    LMK.put(domeTealM, new THREE.SphereGeometry(kR, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.54).scale(1, 0.92, 1).translate(cx, kY, cz), fid);
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, pts = [];
      for (let i = 0; i <= 8; i++) { const ph = (i / 8) * Math.PI * 0.5; pts.push(new THREE.Vector3(cx + Math.cos(a) * Math.sin(ph) * (kR + 0.08), kY + Math.cos(ph) * kR * 0.92, cz + Math.sin(a) * Math.sin(ph) * (kR + 0.08))); }
      LMK.put(monasMarble, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.1, 5), fid); }
    const mTop = kY + kR * 0.92;
    LMK.put(goldM, cyl(cx, cz, mTop - 0.1, 2.8, 0.14, 0.06, 8), fid);
    LMK.put(goldM, new THREE.SphereGeometry(0.45, 10, 8).translate(cx, mTop + 0.85, cz), fid);
    LMK.put(goldM, ORN.crescent(0.85, 0.18).translate(cx, mTop + 2.65, cz), fid);
    /* menara oktagonal putih ramping berdiri bebas di sudut tenggara pelataran marmer masjid (100% di luar atap & bebas dari paviliun belakang!) */
    const [mnx, mnz] = [-421.5, -1457.5];
    LMK.put(monasMarble, new THREE.CylinderGeometry(1.75, 2.0, 2.2, 8).translate(mnx, 1.1, mnz), fid);
    LMK.put(monasMarble, new THREE.CylinderGeometry(1.25, 1.5, 15.5, 8).translate(mnx, 9.95, mnz), fid);
    for (const by of [11.8, 17.6]) { LMK.put(monasMarble, new THREE.CylinderGeometry(1.95, 1.55, 0.9, 8).translate(mnx, by, mnz), fid); LMK.put(goldM, new THREE.CylinderGeometry(2.02, 2.02, 0.16, 8).translate(mnx, by + 0.45, mnz), fid); }
    LMK.put(winKat, new THREE.CylinderGeometry(1.0, 1.0, 2.2, 8).translate(mnx, 19.1, mnz), fid);
    LMK.put(domeTealM, new THREE.SphereGeometry(1.38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1, 1.15, 1).translate(mnx, 20.1, mnz), fid);
    LMK.put(goldM, cyl(mnx, mnz, 21.6, 1.8, 0.07, 0.03, 6), fid);
    FT[fid].top = 24;
  }

  /* ===== WISMA NEGARA (1962, R.M. Soedarsono): modern tropis 6 lantai dengan pelat peneduh horizontal, brise-soleil, kanopi porte-cochere & pergola atap ===== */
  const wis = REC.b.find(r => r.n === 'Wisma Negara');
  if (wis) {
    const fid = BID.get(wis.id), ring = orient(wis.r.map(pts2))[0], o = obbOf(ring), H = 21.5;
    LMK.put(stoneLM, ext([ring], 0, 1.2), fid);
    LMK.put(monasMarble, ext([ring], 1.2, H), fid);
    for (const e of edges(ring, 3.0)) {
      const ef = e.fr, nBay = Math.max(2, Math.floor(e.l / 3.2)), sp = e.l / nBay;
      /* 6 lapis pelat peneduh horizontal (cantilevered tropical sun-breaker slabs) & jendela kaca penuh */
      for (let fl = 0; fl < 6; fl++) { const fy = 1.4 + fl * 3.35;
        LMK.put(monasMarble, box(ef, e.l / 2, -0.52, fy, e.l + 1.1, 0.34, 1.05), fid);
        if (fl < 5) LMK.put(winIstana, box(ef, e.l / 2, -0.08, fy + 0.4, e.l - 1.2, 2.55, 0.18), fid);
      }
      /* sirip vertikal brise-soleil khas arsitektur modern tropis Soekarno */
      for (let i = 0; i <= nBay; i++) LMK.put(monasMarble, box(ef, i * sp, -0.42, 1.2, 0.3, H - 1.2, 0.85), fid);
      LMK.put(monasMarble, box(ef, e.l / 2, -0.8, H - 0.45, e.l + 1.8, 0.55, 1.6), fid); // kanopi atap menjorok
    }
    /* pergola atap, ruang mesin & panel surya rapi (verified gmaps_sat_istana.png!) */
    LMK.put(stoneLM, box(o, 0, 0, H, o.L * 0.55, 2.2, o.W * 0.45), fid);
    LMK.put(monasMarble, box(o, 0, 0, H + 2.2, o.L * 0.62, 0.34, o.W * 0.54), fid);
    for (const du of [-o.L * 0.34, o.L * 0.34]) {
      LMK.putC(stallLM, box(o, du, 0, H + 0.16, Math.max(3.6, o.L * 0.22), 0.16, Math.max(4.5, o.W * 0.52)), fid, 0x1a2e4a);
    }
    /* kanopi porte-cochere di sisi timur menghadap halaman istana */
    LMK.put(monasMarble, box(o, o.L / 2 + 2.8, 0, 4.2, 5.6, 0.4, 9.5), fid);
    for (const sd of [-3.8, 3.8]) { const [px, pz] = o.P(o.L / 2 + 4.8, sd); LMK.put(monasMarble, cyl(px, pz, 0, 4.2, 0.28, 0.25, 10), fid); }
    FT[fid].top = H + 3.5;
  }

  /* ===== ISTANA NEGARA (1796, menghadap utara ke Jl. Veteran — VERIFIED sv_veteran_istana_negara.png Apr 2025!):
     Fasad Indies Empire 2-tingkat sentral datar (4 jendela atas berpilaster + Garuda Pancasila 24K + balustrade putih),
     diapit 2 sayap portiko samping berpedimen segitiga, atap genteng merah-marun tua, 2 pagar beringin kotak terpangkas,
     gerbang besi tempa hitam-emas melengkung + 2 pos jaga Paspampres berjendela bundar (porthole) & lampu 4-bola! ===== */
  const isn = REC.b.find(r => r.n === 'Istana Negara');
  if (isn) {
    const fid = BID.get(isn.id), ring = orient(isn.r.map(pts2))[0], o = obbOf(ring), PL0 = 1.4, EAVE = 10.6;
    LMK.put(stoneLM, ext([ring], 0, PL0), fid);
    LMK.put(monasMarble, ext([ring], PL0, EAVE), fid);
    for (const e of edges(ring, 3.0)) {
      const n = Math.max(1, Math.floor((e.l - 1.4) / 4.2)), sp = e.l / n, ef = e.fr;
      const isLongColonnade = e.l >= 14.0;
      for (let i = 0; i < n; i++) { const s = (i + 0.5) * sp;
        ORN.krepyakWin(ef, s, -0.07, PL0 + 1.1, 1.55, 4.15, fid, winIstana, monasMarble);
        ORN.krepyakWin(ef, s, -0.07, PL0 + 5.75, 1.45, 2.55, fid, winIstana, monasMarble);
        if (i) {
          if (isLongColonnade) {
            /* Free-standing fluted Corinthian engaged colonnade piers with projecting base & capital (zero flat generic grid!) */
            const [cxP, czP] = ef.P(s - sp / 2, -0.45);
            ORN.col(cxP, czP, PL0, EAVE - PL0 - 0.85, 0.28, 'corinthian', fid, monasMarble, ef.ry);
          } else {
            LMK.put(monasMarble, box(ef, s - sp / 2, -0.18, PL0, 0.58, EAVE - PL0 - 0.65, 0.34), fid);
          }
        }
      }
      LMK.put(stoneLM,     box(ef, e.l / 2, -0.22, PL0 - 0.05, e.l + 0.55, 0.34, 0.48), fid);
      LMK.put(monasMarble, box(ef, e.l / 2, -0.22, PL0 + 5.35, e.l + 0.45, 0.26, 0.36), fid);
      LMK.put(monasMarble, box(ef, e.l / 2, -0.32, EAVE - 0.80, e.l + 0.75, 0.44, 0.58), fid);
      LMK.put(monasMarble, box(ef, e.l / 2, -0.52, EAVE - 0.38, e.l + 1.15, 0.42, 0.92), fid);
      ORN.balustrade(ef, 0.3, e.l - 0.3, 0.16, EAVE, 0.98, fid, monasMarble, e.l > 6);
    }
    /* Fifth-Facade Istana Negara (1:1 sat_istana_negara_zoom.png — ZERO giant flat beige concrete slab!):
       1) Outer maroon-terracotta perimeter hip eaves following exact 24-vertex footprint
       2) North State Banquet Hall: 3 parallel N-S standing-seam metal pitched ridges (warm dark charcoal-brown #5c534c) with raised standing-seam ribs & ridge monitors
       3) South Hall / Biro Pers & Media: Two-tiered deep maroon-terracotta hipped roof (#7b332a) with raised central hipped lantern monitor & flanking pitched wings! */
    { const offR = (rg, d) => rg.map((p, i) => {
        const a = rg[(i - 1 + rg.length) % rg.length], b = rg[(i + 1) % rg.length];
        const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
        const n1 = [(p[1] - a[1]) / l1, -(p[0] - a[0]) / l1], n2 = [(b[1] - p[1]) / l2, -(b[0] - p[0]) / l2];
        const bx = n1[0] + n2[0], bz = n1[1] + n2[1], bl = Math.hypot(bx, bz) || 1, cs = Math.max(0.48, (bx * n1[0] + bz * n1[1]) / bl);
        return [p[0] + bx / bl * (d / cs), p[1] + bz / bl * (d / cs)];
      });
      const oR = offR(ring, 0.45), iR = offR(ring, -4.4), pts = [];
      for (let k = 0; k < oR.length; k++) { const k2 = (k + 1) % oR.length;
        pts.push(...quad([oR[k][0], EAVE + 0.15, oR[k][1]], [oR[k2][0], EAVE + 0.15, oR[k2][1]], [iR[k2][0], EAVE + 2.85, iR[k2][1]], [iR[k][0], EAVE + 2.85, iR[k][1]])); }
      LMK.putC(stallLM, tris(pts), fid, 0x7a332a);
      /* Dark sunken roof valley deck (never blinding beige!) */
      LMK.putC(stallLM, ext([iR], EAVE + 2.35, EAVE + 2.82), fid, 0x463d38);
      /* Canonical N-S frame aligned 1:1 to Istana Negara's real 63.9 m north facade axis (ang = -0.1098 rad, u = ENE, v = SSE)! */
      const fIN = frame(-388.3, -1702.7, -0.1098);
      /* A) North Grand Banquet Hall (u: -17..+15.5, v: -34..+8): 3 parallel N-S standing-seam metal pitched ridges (strictly inside parapet!) */
      for (const du of [-10.6, -0.5, 9.6]) {
        LMK.putC(stallLM, hip(fIN, du - 4.9, du + 4.9, -31.5, 7.5, EAVE + 2.75, EAVE + 5.55), fid, 0x5d544c);
        LMK.putC(stallLM, box(fIN, du, -12.0, EAVE + 5.52, 0.40, 0.28, 34.0), fid, 0x453e38);
        for (let dv = -28; dv <= 4; dv += 3.8) {
          LMK.putC(stallLM, box(fIN, du, dv, EAVE + 4.20, 9.2, 0.14, 0.14), fid, 0x4e463f);
        }
      }
      /* North Entrance Bar East & West maroon wings (u: -29..-16 & +15..+31, v: -36..-27) */
      LMK.putC(stallLM, hip(fIN, -28.5, -15.5, -35.5, -27.5, EAVE + 2.70, EAVE + 4.45), fid, 0x7e342b);
      LMK.putC(stallLM, hip(fIN,  14.8,  31.2, -35.5, -27.5, EAVE + 2.70, EAVE + 4.45), fid, 0x7e342b);
      /* East & West Side Pavilion Wings strictly seated inside their real OSM wings (East: u=+27..+43, v=-4..+19; West: u=-41..-27, v=-9..+15) */
      LMK.putC(stallLM, hip(fIN,  27.2,  42.8, -4.0,  18.8, EAVE + 2.70, EAVE + 4.85), fid, 0x7e342b);
      LMK.putC(stallLM, hip(fIN, -40.8, -26.8, -8.8,  14.8, EAVE + 2.70, EAVE + 4.85), fid, 0x7e342b);
      /* B) South State Wing / Biro Pers & Media (strictly inside u: -18.5..+14.5, v: +8..+50): Two-tiered maroon-terracotta hipped roof + raised lantern monitor! */
      LMK.putC(stallLM, hip(fIN, -17.8, 13.8, 8.2, 49.5, EAVE + 2.75, EAVE + 5.85), fid, 0x7e342b);
      LMK.put(monasMarble, box(fIN, -2.0, 28.5, EAVE + 5.05, 13.2, 1.30, 19.5), fid);
      LMK.putC(stallLM, hip(fIN, -9.2, 5.2, 18.2, 38.8, EAVE + 6.30, EAVE + 7.95), fid, 0x762f26);
      LMK.put(goldM, box(fIN, -2.0, 28.5, EAVE + 7.96, 0.28, 0.22, 12.5), fid);
      /* C) TRUE CURVED JL. VETERAN PERIMETER FENCE + RED-BRICK SIDEWALK (strictly +9.0 m SOUTH/INSIDE of real OSM w631753737 + w749683977 -> 0.00 m road overlap!) */
      const vetCurve = [
        [-662, -1754.5], [-615, -1753.5], [-571, -1755.5], [-504, -1761.0],
        [-476, -1764.2], [-398, -1773.6], [-378, -1775.8], [-312, -1781.0], [-245, -1784.0],
      ];
      for (let i = 0; i < vetCurve.length - 1; i++) {
        /* Clean vehicle gate openings at Jl. Veteran IV (seg 3: -504..-476) & Istana Negara main gate (seg 5: -398..-378) */
        const [x0, z0] = vetCurve[i], [x1, z1] = vetCurve[i + 1];
        const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
        const fSeg = frame((x0 + x1) * 0.5, (z0 + z1) * 0.5, Math.atan2(dz, dx));
        /* Red-brick Jl. Veteran sidewalk along north (-v) exterior of fence */
        LMK.putC(stallLM, box(fSeg, 0, -1.75, -0.14, L + 0.4, 0.32, 2.7), fid, 0x9b4f42);
        if (i === 3 || i === 5) continue;
        const nB = Math.max(1, Math.round(L / 5.0)), bL = L / nB;
        LMK.put(monasMarble, box(fSeg, 0, 0, -0.12, L, 0.52, 0.36), fid);
        LMK.put(spireM,      box(fSeg, 0, 0, 0.36, L, 1.82, 0.08), fid);
        LMK.put(goldM,       box(fSeg, 0, 0, 2.18, L, 0.12, 0.10), fid);
        for (let k = 0; k <= nB; k++) {
          const u = -L * 0.5 + k * bL;
          LMK.put(monasMarble, box(fSeg, u, 0, -0.12, 0.62, 2.65, 0.62), fid);
          LMK.put(monasMarble, box(fSeg, u, 0, 2.52, 0.74, 0.18, 0.74), fid);
        }
      }
      /* VIP Presidential Minibus & Dark Sedan Row neatly parked on east forecourt between Istana Negara & Bina Graha (sat_istana_negara_zoom.png!) */
      for (let bi = 0; bi < 6; bi++) {
        const fb = frame(-344.0 + bi * 4.4, -1754.5 - bi * 0.48, -1.15);
        LMK.putC(stallLM,   box(fb, 0, 0, 0.24, 5.4, 1.45, 2.05), fid, bi < 4 ? 0xebeae4 : 0x1a1e24);
        LMK.put(winIstana,  box(fb, 0.15, 0, 1.15, 4.6, 0.65, 2.08), fid);
        LMK.putC(stallLM,   box(fb, 0, 0, 1.80, 5.2, 0.24, 1.98), fid, bi < 4 ? 0xf2f1ec : 0x1a1e24);
      }
    }
    /* Serambi utara ikonik Jl. Veteran (sv_veteran_istana_negara.png Apr 2025!):
       1) Pavilion tengah 2 lantai datar (4 jendela berpilaster + Garuda 24K di atas serambi 6 kolom)
       2) 2 sayap portiko samping 1 lantai berpedimen segitiga
       3) 2 semak beringin kotak terpangkas rapi + tiang bendera + gerbang besi tempa hitam-emas + 2 pos jaga Paspampres berjendela bundar! */
    { let best = -1, bs = -1e9;
      for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 14) continue; const nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, sc = (-nz) * Math.sqrt(l); if (sc > bs) { bs = sc; best = i; } }
      if (best >= 0) { const a = ring[best], b = ring[(best + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [t[1], -t[0]];
        const W = Math.min(l * 0.86, 46), Dp = 5.6, pf = frame((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(n[1], n[0])), colH = 6.2;
        LMK.put(stoneLM, box(pf, Dp / 2, 0, 0, Dp + 0.5, PL0, W + 1.6), fid);
        for (let k = 0; k < 5; k++) LMK.put(monasMarble, box(pf, Dp + 0.3 + k * 0.45, 0, 0, 0.48, PL0 - k * (PL0 / 5), W * 0.48), fid);
        /* 12 kolom Korintia sepanjang serambi utara */
        for (let k = 0; k < 12; k++) {
          const dv = -W / 2 + 1.4 + (W - 2.8) * k / 11;
          const [qx, qz] = pf.P(Dp - 0.72, dv);
          ORN.col(qx, qz, PL0, colH, 0.34, 'corinthian', fid, monasMarble, pf.ry);
        }
        /* Entablature horizontal penuh + Paviliun 2-lantai sentral datar dengan 4 jendela & lambang Garuda 24K! */
        LMK.put(monasMarble, box(pf, Dp / 2, 0, PL0 + colH, Dp + 0.3, 1.05, W + 0.8), fid);
        const midW = Math.min(20.5, W * 0.46);
        LMK.put(monasMarble, box(pf, Dp * 0.48, 0, PL0 + colH + 1.0, Dp * 0.92, 4.45, midW), fid);
        LMK.put(monasMarble, box(pf, Dp * 0.52, 0, PL0 + colH + 5.42, Dp + 0.35, 0.55, midW + 0.85), fid);
        for (const dv of [-6.8, -2.6, 2.6, 6.8]) {
          LMK.put(winIstana,   box(pf, Dp * 0.96, dv, PL0 + colH + 1.65, 0.16, 2.75, 1.45), fid);
          LMK.put(monasMarble, box(pf, Dp * 0.98, dv - 1.25, PL0 + colH + 1.15, 0.28, 4.15, 0.44), fid);
        }
        /* Garuda Pancasila emas 24K tepat di poros tengah atas serambi! */
        LMK.put(goldM, box(pf, Dp + 0.14, 0, PL0 + colH + 2.55, 0.22, 1.55, 1.45), fid);
        /* 2 sayap portiko samping kiri-kanan berpedimen segitiga rendah (persis sv_veteran_istana_negara.png!) */
        for (const sd of [-1, 1]) {
          ORN.pediment(pf, 0.2, Dp + 0.15, sd * (W * 0.35), PL0 + colH + 0.1, W * 0.26, fid, { entH: 0.72, pH: 1.95, roofMat: roofLM });
        }
        /* 2 semak beringin kotak terpangkas rapi + tiang bendera di pelataran depan Istana Negara */
        for (const sd of [-1, 1]) {
          LMK.putC(stallLM, box(pf, Dp + 7.2, sd * 8.2, 0.14, 5.2, 4.6, 7.6), fid, 0x2c5c24);
          LMK.put(monasMarble, box(pf, Dp + 7.2, sd * 8.2, 0.12, 5.8, 0.32, 8.2), fid);
        }
        const [flX, flZ] = pf.P(Dp + 8.5, 0);
        LMK.put(monasMarble, cyl(flX, flZ, 0.14, 0.65, 0.95, 0.80, 8), fid);
        LMK.put(spireM,      cyl(flX, flZ, 0.75, 13.5, 0.08, 0.045, 8), fid);
        /* Gerbang Utama Besi Tempa Hitam-Emas Melengkung + 2 Pilar Putih Lampu 4-Bola + 2 Pos Jaga Paspampres berjendela bundar di Jl. Veteran! */
        const gU = Dp + 18.5;
        LMK.put(spireM, box(pf, gU, 0, 0.15, 0.14, 2.85, 12.6), fid);
        LMK.put(goldM,  box(pf, gU, 0, 2.95, 0.18, 0.22, 12.4), fid);
        for (const sd of [-1, 1]) {
          const [px, pz] = pf.P(gU, sd * 6.8);
          LMK.put(monasMarble, box(pf, gU, sd * 6.8, -0.12, 0.95, 3.65, 0.95), fid);
          LMK.put(spireM, cyl(px, pz, 3.52, 2.25, 0.08, 0.06, 8), fid);
          for (let li = 0; li < 4; li++) {
            const la = li * Math.PI * 0.5;
            LMK.put(lampLM, new THREE.SphereGeometry(0.19, 8, 6).translate(px + Math.cos(la) * 0.42, 5.65, pz + Math.sin(la) * 0.42), fid);
          }
          /* Pos Jaga Paspampres beratap limasan merah marun + jendela bundar porthole! */
          const ghV = sd * 10.2;
          LMK.put(monasMarble, box(pf, gU - 0.4, ghV, -0.10, 3.2, 2.95, 3.4), fid);
          LMK.putC(stallLM,    hip(pf, gU - 2.3, gU + 1.5, ghV - 2.0, ghV + 2.0, 2.88, 4.15), fid, 0x7a2b25);
          LMK.put(goldM,       box(pf, gU + 1.24, ghV, 1.55, 0.08, 0.72, 0.72), fid);
        }
      }
    }
    FT[fid].top = EAVE + 6;
  }

  /* ===== PAVILIUN & GEDUNG PENDUKUNG KOMPLEKS ISTANA (Termasuk Bina Graha Helipad w493602888, Wantimpres w493602904 & Paviliun Modern Kemensetneg!):
     Seluruhnya akurat terhadap sat_istana_negara_zoom.png + sat_setneg_west_zoom.png + sv_istana_east_helipad.png! ===== */
  const SETNEG_MODERN_PAV_IDS = new Set([
    'w1047010629', 'w1452665155', 'w1047010631', 'w1047010630', 'w1047010632',
    'w366423076', 'w493600748', 'w493626372', 'w1452665139', 'w493602887',
  ]);
  for (const r of REC.b) {
    if (!r.lm?.istWing) continue;
    /* Skip duplicate overlapping OSM trace w1452665155 (overlaps w1047010629 right inside Pintu Majapahit!) */
    if (r.id === 'w1452665155') continue;
    const fid = BID.get(r.id), ring = orient(r.r.map(pts2))[0], o = obbOf(ring);
    /* 1) Bina Graha & Gedung Helipad Kepresidenan RI (w493602888 — VERIFIED sv_istana_east_helipad.png Apr 2025 + sat_istana_negara_zoom.png!):
          Modernis putih ber-kisi horizontal gelap menerus + Garuda 24K menghadap Jl. Veteran + dek Helipad hijau berlingkar putih-merah & huruf "H"! */
    if (r.id === 'w493602888') {
      const H = 11.4;
      LMK.put(stoneLM,     ext([ring], -0.15, 1.35), fid);
      LMK.put(monasMarble, ext([ring], 1.35, H), fid);
      for (const e of edges(ring, 5)) {
        const ef = e.fr;
        /* Modernist continuous recessed dark louver window bands (sv_istana_east_helipad.png!) */
        LMK.put(winIstana,   box(ef, e.l * 0.5, -0.06, 2.2, e.l - 2.4, 2.45, 0.16), fid);
        LMK.put(winIstana,   box(ef, e.l * 0.5, -0.06, 6.2, e.l - 2.4, 2.85, 0.16), fid);
        LMK.put(monasMarble, box(ef, e.l * 0.5, -0.35, 5.15, e.l + 0.65, 0.72, 0.72), fid); // cantilevered mid-slab
        LMK.put(monasMarble, box(ef, e.l * 0.5, -0.45, H - 0.85, e.l + 0.85, 0.92, 0.92), fid); // strong crown fascia
        ORN.balustrade(ef, 0.3, e.l - 0.3, 0.14, H, 0.85, fid, monasMarble, false);
        /* Gilded Garuda Pancasila 24K centered on north Jl. Veteran elevation (sv_istana_east_helipad.png!) */
        if (e.l > 24 && e.n[1] < -0.5) {
          LMK.put(goldM, box(ef, e.l * 0.5, -0.22, 7.2, 1.65, 1.75, 0.24), fid);
        }
      }
      /* Dek Helipad Hijau Kepresidenan + lingkaran putih-merah + huruf H + safety net rim */
      const [hcx, hcz] = centroid(ring);
      const padS = Math.min(o.L, o.W) * 0.80;
      LMK.putC(stallLM, box(o, (o.u0 + o.u1) * 0.5, (o.v0 + o.v1) * 0.5, H + 0.02, padS, 0.20, padS), fid, 0x3a6c3b);
      LMK.put(monasMarble, new THREE.RingGeometry(padS * 0.32, padS * 0.37, 32).rotateX(-Math.PI / 2).translate(hcx, H + 0.25, hcz), fid);
      LMK.putC(stallLM,    new THREE.RingGeometry(padS * 0.26, padS * 0.31, 32).rotateX(-Math.PI / 2).translate(hcx, H + 0.25, hcz), fid, 0xc83a2b);
      const hs = padS * 0.14;
      LMK.putC(stallLM, box(o, (o.u0 + o.u1) * 0.5 - hs * 0.72, (o.v0 + o.v1) * 0.5, H + 0.23, hs * 0.28, 0.05, hs * 1.6), fid, 0xd85a3a);
      LMK.putC(stallLM, box(o, (o.u0 + o.u1) * 0.5 + hs * 0.72, (o.v0 + o.v1) * 0.5, H + 0.23, hs * 0.28, 0.05, hs * 1.6), fid, 0xd85a3a);
      LMK.putC(stallLM, box(o, (o.u0 + o.u1) * 0.5, (o.v0 + o.v1) * 0.5, H + 0.23, hs * 1.5, 0.05, hs * 0.28), fid, 0xd85a3a);
      FT[fid].top = H + 1.5;
      continue;
    }
    /* 2) Gedung Dewan Pertimbangan Presiden (Wantimpres w493602904) & Paviliun Modern Kemensetneg (ZERO random village sheds!) */
    if (r.id === 'w493602904' || SETNEG_MODERN_PAV_IDS.has(r.id)) {
      const H = r.id === 'w493602904' ? 12.2 : Math.max(4.4, Math.min(r.h || 6.5, 9.5));
      LMK.put(stoneLM,     ext([ring], -0.15, 0.85), fid);
      LMK.put(monasMarble, ext([ring], 0.85, H), fid);
      for (const e of edges(ring, 3.2)) {
        const ef = e.fr, n = Math.max(1, Math.floor((e.l - 1.0) / 3.6)), sp = e.l / n;
        for (let i = 0; i < n; i++) {
          LMK.put(winIstana, box(ef, (i + 0.5) * sp, -0.07, 1.55, Math.min(1.8, sp * 0.55), Math.min(2.4, H - 2.3), 0.14), fid);
          if (H >= 8.5) LMK.put(winIstana, box(ef, (i + 0.5) * sp, -0.07, 5.4, Math.min(1.8, sp * 0.55), 2.5, 0.14), fid);
        }
        LMK.put(monasMarble, box(ef, e.l * 0.5, -0.26, H - 0.52, e.l + 0.55, 0.56, 0.56), fid);
        ORN.balustrade(ef, 0.25, e.l - 0.25, 0.12, H, 0.68, fid, monasMarble, false);
      }
      /* Crisp dark waterproof flat roof deck + solar/MEP unit (zero bright beige cap!) */
      LMK.putC(stallLM, ext([ring], H - 0.28, H + 0.06), fid, 0x3c4148);
      if (o.L > 12 && o.W > 9) {
        const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
        LMK.putC(stallLM, box(o, uM, vM, H + 0.08, o.L * 0.48, 0.18, o.W * 0.44), fid, 0x1b304e);
      }
      FT[fid].top = H + 1.2;
      continue;
    }
    const hRaw = r.h || 10.5, PL0 = 1.0, EAVE = Math.max(6.8, Math.min(hRaw, 16.5)), nFl = Math.max(1, Math.min(3, Math.round((EAVE - PL0) / 4.2)));
    LMK.put(stoneLM, ext([ring], 0, PL0), fid);
    LMK.put(monasMarble, ext([ring], PL0, EAVE), fid);
    for (const e of edges(ring, 2.8)) {
      const n = Math.max(1, Math.floor((e.l - 1.2) / 3.9)), sp = e.l / n, ef = e.fr, flH = (EAVE - PL0 - 0.9) / nFl;
      for (let i = 0; i < n; i++) { const s = (i + 0.5) * sp;
        for (let fl = 0; fl < nFl; fl++) ORN.krepyakWin(ef, s, -0.07, PL0 + fl * flH + 0.75, 1.32, Math.min(2.75, flH * 0.62), fid, winIstana, monasMarble);
        if (i) LMK.put(monasMarble, box(ef, s - sp / 2, -0.15, PL0, 0.48, EAVE - PL0 - 0.65, 0.28), fid);
      }
      if (nFl >= 2) for (let fl = 1; fl < nFl; fl++) LMK.put(monasMarble, box(ef, e.l / 2, -0.14, PL0 + fl * flH, e.l + 0.35, 0.2, 0.26), fid);
      LMK.put(monasMarble, box(ef, e.l / 2, -0.32, EAVE - 0.48, e.l + 0.85, 0.48, 0.66), fid);
      ORN.balustrade(ef, 0.3, e.l - 0.3, 0.16, EAVE, 0.85, fid, monasMarble, false);
    }
    const A0 = Math.abs(areaR(ring)), rectLike = ring.length <= 5 && A0 / Math.max(1, o.L * o.W) > 0.8;
    const rise = Math.min(4.4, Math.max(2.4, Math.min(o.L, o.W) * 0.18));
    if (rectLike) {
      LMK.putC(stallLM, hip(o, o.u0 - 0.3, o.u1 + 0.3, o.v0 - 0.3, o.v1 + 0.3, EAVE + 0.1, EAVE + rise), fid, 0x763229);
    } else {
      // A rectangular ridge cap used to bridge open air between concave wings.
      LMK.putC(stallLM, wingRoof([ring], EAVE, rise), fid, 0x763229);
    }
    FT[fid].top = EAVE + rise + 1;
  }

  /* ===== MENARA MAHKAMAH AGUNG RI (w122152278, 15 lantai di utara gedung utama): neoklasik modern berpilaster marmer putih, kaca perunggu & mahkota klasik ===== */
  const matw = REC.b.find(r => r.lm?.maTower);
  if (matw) {
    const fid = BID.get(matw.id), ring = orient(matw.r.map(pts2))[0], o = obbOf(ring), H = 52;
    LMK.put(stoneLM, ext([ring], 0, 6.2), fid);
    LMK.put(monasMarble, ext([ring], 6.2, H), fid);
    for (const e of edges(ring, 3.0)) {
      const ef = e.fr, nBay = Math.max(3, Math.floor(e.l / 3.4)), sp = e.l / nBay;
      /* curtain wall kaca gelap perunggu di balik barisan pilaster vertikal marmer putih penuh */
      LMK.put(winIstana, box(ef, e.l / 2, -0.11, 6.5, e.l - 1.4, H - 9.2, 0.14), fid);
      for (let i = 0; i <= nBay; i++) LMK.put(monasMarble, box(ef, i * sp, -0.34, 6.2, 0.48, H - 6.2, 0.68), fid);
      for (let fy = 6.2; fy <= H - 2; fy += 3.6) LMK.put(monasMarble, box(ef, e.l / 2, -0.26, fy, e.l + 0.5, 0.36, 0.52), fid);
      /* mahkota kornis bertingkat khas menara neoklasik modern */
      LMK.put(monasMarble, box(ef, e.l / 2, -0.62, H - 1.8, e.l + 1.4, 1.1, 1.25), fid);
      LMK.put(goldM, box(ef, e.l / 2, -0.66, H - 0.65, e.l + 1.45, 0.2, 1.3), fid);
    }
    LMK.put(stoneLM, box(o, 0, 0, H, o.L * 0.66, 3.4, o.W * 0.58), fid);
    LMK.put(monasMarble, box(o, 0, 0, H + 3.4, o.L * 0.72, 0.45, o.W * 0.64), fid);
    FT[fid].top = H + 4.5;
  }

  /* ===== MASJID AL MAHKAMAH (w493608133, sisi barat kompleks Mahkamah Agung): serambi lengkung putih, limasan terakota, kubah toska beriga & menara ===== */
  const mal = REC.b.find(r => r.n === 'Masjid Al Mahkamah');
  if (mal) {
    const fid = BID.get(mal.id), ring = orient(mal.r.map(pts2))[0], o = obbOf(ring), [cx, cz] = centroid(ring);
    const domeMaM = patch(new THREE.MeshStandardMaterial({ color: 0x267465, roughness: 0.34, metalness: 0.28 }), 'maDome', hoverable);
    const PL = 0.9, EAVE = 7.4;
    LMK.put(stoneLM, ext([ring], 0, PL), fid);
    LMK.put(monasMarble, ext([ring], PL, EAVE), fid);
    for (const e of edges(ring, 3.0)) {
      const n = Math.max(2, Math.floor((e.l - 1.2) / 3.6)), sp = e.l / n, ef = e.fr;
      for (let i = 0; i < n; i++) { const s = (i + 0.5) * sp; ORN.gothicArch(ef, s, -0.08, PL + 0.9, 1.45, 3.2, fid, { glass: winKat, wall: monasMarble }); }
      LMK.put(monasMarble, box(ef, e.l / 2, -0.32, EAVE - 0.42, e.l + 0.85, 0.42, 0.66), fid);
    }
    LMK.put(tileM, hip(o, o.u0 - 0.35, o.u1 + 0.35, o.v0 - 0.35, o.v1 + 0.35, EAVE + 0.05, EAVE + 3.6), fid);
    const dY = EAVE + 2.4, dR = 5.4;
    LMK.put(monasMarble, new THREE.CylinderGeometry(dR, dR + 0.25, 2.4, 8).rotateY(Math.PI / 8).translate(cx, dY + 1.2, cz), fid);
    LMK.put(goldM, new THREE.CylinderGeometry(dR + 0.18, dR + 0.18, 0.28, 8).rotateY(Math.PI / 8).translate(cx, dY + 2.38, cz), fid);
    LMK.put(domeMaM, new THREE.SphereGeometry(5.1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54).scale(1, 0.92, 1).translate(cx, dY + 2.4, cz), fid);
    LMK.put(goldM, cyl(cx, cz, dY + 7.0, 2.1, 0.11, 0.05, 8), fid);
    LMK.put(goldM, ORN.crescent(0.65, 0.14).translate(cx, dY + 9.0, cz), fid);
    FT[fid].top = dY + 10;
  }

  Object.assign(ctx, {
    box, cyl, dedupe, edges, ext, gable, hip, obbOf, quad, rect, tris
  });
}
