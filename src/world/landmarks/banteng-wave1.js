import * as THREE from 'three';

export function initBantengWave1(ctx) {
  const { frame, offR } = ctx.LK;
  const {
    BID, FT, LMK, REC, areaR, box, centroid, cyl, edges, ext, goldM, hip, hoverable, lampLM, obbOf, orient, patch, pts2, rep, spireM, stallLM, stoneLM, tileM, winIstana
  } = ctx;
const lbWhite = patch(new THREE.MeshStandardMaterial({ color: 0xddd3c0, roughness: 0.48, metalness: 0.04 }), 'lbWhite', hoverable);
    const lbConc = patch(new THREE.MeshStandardMaterial({ color: 0xb5afa3, roughness: 0.58, metalness: 0.06 }), 'lbConc', hoverable);
    const lbBasalt = patch(new THREE.MeshStandardMaterial({ color: 0x3a3e46, roughness: 0.68, metalness: 0.08 }), 'lbBasalt', hoverable);
    const lbTeak = patch(new THREE.MeshStandardMaterial({ color: 0x7a5032, roughness: 0.62, metalness: 0.04 }), 'lbTeak', hoverable);
    const lbTrack = patch(new THREE.MeshStandardMaterial({ color: 0xb54834, roughness: 0.78, metalness: 0.02 }), 'lbTrack', hoverable);
    const lbTurf = patch(new THREE.MeshStandardMaterial({ color: 0x2f6d36, roughness: 0.86, metalness: 0.0 }), 'lbTurf', hoverable);
    const lbBronze = patch(new THREE.MeshStandardMaterial({ color: 0x4b3826, roughness: 0.34, metalness: 0.78 }), 'lbBronze', hoverable);
    const lbRed = patch(new THREE.MeshStandardMaterial({ color: 0xa42a22, roughness: 0.54, metalness: 0.08 }), 'lbRed', hoverable);
    const lbPool = patch(new THREE.MeshStandardMaterial({ color: 0x168da8, roughness: 0.08, metalness: 0.16 }), 'lbPool', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.14, 0.68, 0.90) * (0.08 + uNight * 1.15);'); });
    const lbGlow = patch(new THREE.MeshStandardMaterial({ color: 0xfff0c8, roughness: 0.22, emissive: 0xffc864, emissiveIntensity: 0.08 }), 'lbGlow', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.35, 0.98, 0.48) * (0.04 + 1.38 * uNight);'); });
    const lbJet = patch(new THREE.MeshStandardMaterial({ color: 0xe6f7ff, roughness: 0.14, metalness: 0.05 }), 'lbJet', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.55, 0.88, 1.05) * (0.18 + 1.05 * uNight);'); });
    const lbLantern = patch(new THREE.MeshStandardMaterial({ color: 0xff4028, roughness: 0.25, emissive: 0xff3b1f, emissiveIntensity: 0.04 }), 'lbLant', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.85, 0.48, 0.18) * (0.25 + 1.4 * uNight);'); });

    /* 1) MONUMEN PEMBEBASAN IRIAN BARAT (w748910286, 35 m) + REVITALISASI AMFITEATER, KOLAM AIR MANCUR MENARI, DINDING KUTIPAN, & TRACK LARI LAPANGAN BANTENG */
    const ir = REC.b.find(r => r.id === 'w748910286');
    if (ir) {
      const fid = BID.get(ir.id) ?? -1, [mx, mz] = centroid(orient(ir.r.map(pts2))[0]);
      /* pelataran dasar oktagonal 3 undakan andesit-basalt gelap + travertine hangat + kolam refleksi melingkar + 4 tangga agung + 4 tiang Merah-Putih */
      LMK.put(lbBasalt, cyl(mx, mz, 0, 0.62, 19.0, 18.6, 8), fid);
      LMK.put(lbPool, cyl(mx, mz, 0.38, 0.32, 17.4, 17.4, 8), fid); // cincin kolam refleksi sekeliling kaki monumen
      LMK.put(lbBasalt, cyl(mx, mz, 0.42, 0.42, 15.4, 15.1, 8), fid);
      LMK.put(lbWhite, cyl(mx, mz, 0.78, 0.82, 13.4, 13.0, 8), fid);
      LMK.put(lbBasalt, cyl(mx, mz, 1.60, 1.05, 9.8, 9.4, 8), fid);
      /* 4 tangga seremonial kardinal (U/S/T/B) menjembatani kolam refleksi + 8 bollard lampu & 4 tiang bendera Merah-Putih */
      for (let k = 0; k < 4; k++) {
        const fa = frame(mx, mz, k * Math.PI / 2);
        LMK.put(lbWhite, box(fa, 17.2, 0, 0.35, 5.0, 0.46, 5.2), fid);
        for (const sd of [-1, 1]) LMK.put(lbBasalt, box(fa, 17.2, sd * 2.75, 0.35, 5.0, 0.76, 0.45), fid);
        for (let s = 0; s < 4; s++) LMK.put(lbWhite, box(fa, 13.8 + s * 0.72, 0, 0.42, 0.76, 1.2 - s * 0.22, 4.8), fid);
        /* tiang bendera Merah-Putih di 4 sudut diagonal pelataran */
        const angD = k * Math.PI / 2 + Math.PI / 4;
        const fxP = mx + Math.cos(angD) * 20.8, fzP = mz + Math.sin(angD) * 20.8;
        LMK.put(lbBasalt, cyl(fxP, fzP, 0.42, 0.75, 0.55, 0.42, 8), fid);
        LMK.put(spireM, cyl(fxP, fzP, 1.15, 11.2, 0.09, 0.045, 6), fid);
        LMK.put(lbRed, box(frame(fxP, fzP, 0.25), 1.05, 0, 11.35, 2.0, 0.62, 0.08), fid);
        LMK.put(lbWhite, box(frame(fxP, fzP, 0.25), 1.05, 0, 10.73, 2.0, 0.62, 0.08), fid);
      }
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8;
        LMK.put(lbGlow, new THREE.SphereGeometry(0.32, 8, 6).translate(mx + Math.cos(a) * 14.8, 1.15, mz + Math.sin(a) * 14.8), fid); }
      /* TWIN PARALLEL VERTICAL CONCRETE PORTAL PILLARS (100% akurat foto banteng_0.jpg!):
         Dua pilar beton vertikal sejajar ramping tinggi menjulang ke y = 23.4 m dengan flare tumpuan dasar halus & balok lintel puncak */
      for (const sd of [-1, 1]) {
        LMK.put(lbConc, box(frame(mx + sd * 2.25, mz, 0), 0, 0, 2.5, 1.35, 20.6, 2.25), fid);
        LMK.put(lbWhite, box(frame(mx + sd * 2.25, mz, 0), 0, 0, 2.5, 1.48, 19.8, 0.42), fid); // sirip relief vertikal tengah pilar
        /* kaki tumpuan dasar bertingkat + panel relief perunggu di sisi luar kaki monumen */
        LMK.put(lbBasalt, box(frame(mx + sd * 2.55, mz, 0), 0, 0, 2.5, 2.35, 3.6, 3.4), fid);
        LMK.put(lbBronze, box(frame(mx + sd * 2.55, mz, 0), 0, 0, 3.1, 2.48, 1.85, 2.6), fid);
      }
      /* balok penghubung & kepala pelataran puncak pilar (y = 21,4 → 23,8 m) dengan pita relief perunggu & lampu sorot patung */
      LMK.put(lbConc, box(frame(mx, mz, 0), 0, 0, 21.4, 6.2, 2.0, 2.8), fid);
      LMK.put(lbBronze, box(frame(mx, mz, 0), 0, 0, 21.8, 6.35, 1.05, 2.95), fid);
      LMK.put(lbWhite, box(frame(mx, mz, 0), 0, 0, 23.3, 6.8, 0.55, 3.4), fid);
      for (const sd of [-1, 1]) LMK.put(lbGlow, box(frame(mx + sd * 2.4, mz, 0), 0, 0, 23.82, 1.35, 0.16, 2.2), fid);
      /* PATUNG PERUNGGU HEROIK MEMUTUSKAN RANTAI (11,5 m, y = 23,8 → 35,3 m, menghadap selatan ke amfiteater!) */
      const SY = 23.8;
      LMK.put(lbBasalt, cyl(mx, mz, SY, 1.45, 1.55, 1.25, 12), fid); // umpak patung
      for (const sd of [-1, 1]) {
        /* tungkai kaki kokoh terbuka dinamis */
        const thigh = new THREE.CylinderGeometry(0.46, 0.40, 2.4, 10).rotateZ(sd * 0.22).rotateX(sd * 0.12).translate(mx + sd * 0.56, SY + 4.0, mz + sd * 0.15);
        const calf = new THREE.CylinderGeometry(0.38, 0.32, 2.4, 10).rotateZ(sd * 0.14).translate(mx + sd * 0.88, SY + 2.1, mz + sd * 0.22);
        LMK.put(lbBronze, thigh, fid); LMK.put(lbBronze, calf, fid);
      }
      /* pinggul, torso tegap berotot, bahu lebar, & kepala mendongak ke langit */
      LMK.put(lbBronze, cyl(mx, mz, SY + 4.9, 1.4, 0.92, 0.86, 12), fid);
      LMK.put(lbBronze, cyl(mx, mz, SY + 6.1, 2.6, 0.88, 1.38, 12), fid);
      LMK.put(lbBronze, new THREE.SphereGeometry(0.80, 14, 12).scale(0.92, 1.12, 1.0).translate(mx, SY + 9.45, mz + 0.18), fid);
      /* kedua lengan terentang tinggi memutus belenggu rantai + rantai emas-perunggu putus berkibar! */
      for (const sd of [-1, 1]) {
        const upArm = new THREE.CylinderGeometry(0.34, 0.42, 2.5, 10).rotateZ(-sd * 0.78).rotateX(-0.15).translate(mx + sd * 1.65, SY + 8.95, mz + 0.30);
        const loArm = new THREE.CylinderGeometry(0.28, 0.34, 2.4, 10).rotateZ(-sd * 0.42).rotateX(-0.24).translate(mx + sd * 3.05, SY + 10.45, mz + 0.62);
        LMK.put(lbBronze, upArm, fid); LMK.put(lbBronze, loArm, fid);
        LMK.put(lbBronze, new THREE.SphereGeometry(0.38, 8, 8).translate(mx + sd * 3.55, SY + 11.45, mz + 0.82), fid); // kepalan tangan
        /* rantai putus melengkung dramatis dari kedua pergelangan tangan */
        const chPts = [new THREE.Vector3(mx + sd * 3.55, SY + 11.35, mz + 0.82), new THREE.Vector3(mx + sd * 4.15, SY + 10.2, mz + 1.05), new THREE.Vector3(mx + sd * 4.45, SY + 8.6, mz + 0.95)];
        LMK.put(goldM, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chPts), 10, 0.14, 6, false), fid);
      }

      ctx.BANTENG_JET = lbJet; /* pool, amphitheatre and terrace: banteng-precinct.js */
      /* ZONA OLAHRAGA & TRACK LARI REVITALISASI LAPANGAN BANTENG (di-snap presisi milimeter ke poligon lapangan OSM w1178759823!) */
      /* squared to the mapped touchline (742.5,-1469)-(794,-1495.5); averaging the outline's corners tilted the pitch */
      { const tx = 746.4, tz = -1523.8, fTr = frame(tx, tz, Math.atan2(51.5, 26.5)), TL = 92, TW2 = 56;
        const FL = TL - 11.5, FW = TW2 - 11.5;
        /* lintasan lari karet terakota-merah + border basalt + lapangan sepak bola hijau bergaris + gawang + 4 tiang lampu sorot */
        LMK.put(lbBasalt, box(fTr, 0, 0, 0.03, TL + 1.8, 0.14, TW2 + 1.8), fid);
        LMK.put(lbTrack, box(fTr, 0, 0, 0.15, TL, 0.10, TW2), fid);
        LMK.put(lbWhite, box(fTr, 0, 0, 0.23, FL + 1.5, 0.08, FW + 1.5), fid);
        LMK.put(lbTurf, box(fTr, 0, 0, 0.28, FL, 0.08, FW), fid);
        const pL = FL - 3.6, pW = FW - 3.2;
        for (const sv of [-pW / 2, pW / 2]) LMK.put(lbWhite, box(fTr, 0, sv, 0.368, pL, 0.05, 0.28), fid);
        for (const su of [-pL / 2, 0, pL / 2]) LMK.put(lbWhite, box(fTr, su, 0, 0.368, 0.28, 0.05, pW), fid);
        LMK.put(lbWhite, new THREE.TorusGeometry(Math.min(5.2, pW * 0.18), 0.14, 4, 24).rotateX(Math.PI / 2).translate(tx, 0.388, tz), fid);
        for (const su of [-1, 1]) {
          LMK.put(lbWhite, box(fTr, su * (pL / 2 - 6.5), 0, 0.368, 0.26, 0.05, Math.min(15, pW * 0.52)), fid);
          for (const sv of [-Math.min(7.5, pW * 0.26), Math.min(7.5, pW * 0.26)]) LMK.put(lbWhite, box(fTr, su * (pL / 2 - 3.25), sv, 0.368, 6.5, 0.05, 0.26), fid);
          for (const sv of [-3.2, 3.2]) LMK.put(lbWhite, cyl(...fTr.P(su * (pL / 2 + 0.1), sv), 0.36, 2.5, 0.10, 0.10, 6), fid);
          LMK.put(lbWhite, box(fTr, su * (pL / 2 + 0.1), 0, 2.82, 0.18, 0.18, 6.6), fid);
        }
        for (const su of [-TL / 2 - 1.2, TL / 2 + 1.2]) for (const sv of [-TW2 / 2 - 1.2, TW2 / 2 + 1.2]) {
          const [sx, sz] = fTr.P(su, sv);
          LMK.put(lbBasalt, cyl(sx, sz, 0.05, 0.9, 0.45, 0.35, 8), fid);
          LMK.put(spireM, cyl(sx, sz, 0.9, 13.5, 0.22, 0.12, 8), fid);
          LMK.put(lbGlow, box(frame(sx, sz, -Math.atan2(tz - sz, tx - sx)), 0.35, 0, 14.2, 0.45, 0.95, 2.1), fid);
        }
      }
      if (fid >= 0) Object.assign(FT[fid], { top: 38, hTxt: '35 m (Monumen 1963)', hSrc: 'Monumen Pembebasan Irian Barat (Henk Ngantung / Edhi Sunarso, 1963) + Revitalisasi Amfiteater, Air Mancur Menari, Freedom Wall, & Track Lari Lapangan Banteng.' });
    }

    /* 2) GEDUNG A.A. MARAMIS / ISTANA DAENDELS (w28705656, 1809 — Paleis van Weltevreden megah menghadap barat ke Lapangan Banteng!) */
    const am = REC.b.find(r => r.id === 'w28705656');
    if (am) {
      const fid = BID.get(am.id) ?? -1, ring = orient(am.r.map(pts2))[0], o = obbOf(ring);
      const fAM = frame(o.cx, o.cz, o.a), L = o.L, W = o.W, PL = 1.8, EH = 13.8;
      /* alas granit + badan istana putih neoklasik Empire 2 lantai penuh */
      LMK.put(stoneLM, ext([ring], 0, PL), fid);
      LMK.put(lbWhite, ext([ring], PL, EH), fid);
      /* pilaster & jendela lengkung kolonial rapi di sepanjang muka barat (menghadap Lapangan Banteng) & timur */
      const westSign = fAM.v[0] < 0 ? 1 : -1;
      for (const sv of [-1, 1]) {
        for (let u = -L / 2 + 4; u <= L / 2 - 4; u += 6.2) {
          LMK.put(lbWhite, box(fAM, u, sv * (W / 2 + 0.28), PL, 0.85, EH - PL + 0.4, 0.5), fid);
          LMK.put(winIstana, box(fAM, u + 3.1, sv * (W / 2 + 0.14), PL + 1.4, 2.4, 3.6, 0.18), fid);
          LMK.put(winIstana, box(fAM, u + 3.1, sv * (W / 2 + 0.14), PL + 6.8, 2.4, 3.8, 0.18), fid);
        }
        LMK.put(lbWhite, box(fAM, 0, sv * (W / 2 + 0.5), EH - 0.5, L + 1.2, 0.95, 1.05), fid);
        LMK.put(lbWhite, box(fAM, 0, sv * (W / 2 + 0.2), EH + 0.45, L + 0.4, 1.05, 0.35), fid); // balustrade atap
      }
      /* Serambi Portico Agung 8 Kolom Korintia + Pediment Garuda Emas + Tangga Marmer menghadap Lapangan Banteng! */
      const pv = westSign * (W / 2 + 4.2);
      LMK.put(stoneLM, box(fAM, 0, westSign * (W / 2 + 3.2), 0, 34, PL, 7.2), fid);
      for (let st = 0; st < 6; st++) LMK.put(lbWhite, box(fAM, 0, westSign * (W / 2 + 6.6 + st * 0.55), 0, 22 - st * 0.4, PL * (1 - st / 6), 0.6), fid);
      for (let k = 0; k < 8; k++) {
        const u = -14 + k * 4.0, [px, pz] = fAM.P(u, pv);
        LMK.put(lbWhite, cyl(px, pz, PL, EH - PL - 0.4, 0.48, 0.4, 12), fid);
        LMK.put(goldM, cyl(px, pz, EH - 0.65, 0.35, 0.58, 0.45, 12), fid);
      }
      LMK.put(lbWhite, box(fAM, 0, westSign * (W / 2 + 2.4), EH - 0.5, 35, 1.3, 8.6), fid);
      /* pediment segitiga neoklasik + emblem emas */
      { const pSh = new THREE.Shape(); pSh.moveTo(-17.5, 0); pSh.lineTo(17.5, 0); pSh.lineTo(0, 4.4); pSh.closePath();
        const pg = new THREE.ExtrudeGeometry(pSh, { depth: 8.2, bevelEnabled: false }).translate(0, 0, -4.1).rotateY(fAM.ry);
        const [gx, gz] = fAM.P(0, westSign * (W / 2 + 2.4));
        LMK.put(lbWhite, pg.translate(gx, EH + 0.7, gz), fid);
        const [ex, ez] = fAM.P(0, westSign * (W / 2 + 6.6));
        LMK.put(goldM, new THREE.SphereGeometry(1.15, 10, 8).scale(1.4, 1.0, 0.35).rotateY(fAM.ry).translate(ex, EH + 2.2, ez), fid);
      }
      /* atap perisai terakota bertingkat megah + lampu sorot malam hangat */
      const rh = 5.4;
      LMK.put(tileM, hip(fAM, -L / 2 - 0.8, L / 2 + 0.8, -W / 2 - 0.8, W / 2 + 0.8, EH + 0.5, EH + 0.5 + rh), fid);
      LMK.put(lbGlow, box(fAM, 0, westSign * (W / 2 + 6.4), EH - 0.1, 33, 0.22, 0.26), fid);
      if (fid >= 0) Object.assign(FT[fid], { top: EH + rh + 4, hTxt: '19,5 m (Palacio colonial 1809)', hSrc: 'Gedung A.A. Maramis / Paleis van Weltevreden (Daendels, 1809): istana Empire 8 kolom Korintia menghadap Lapangan Banteng.' });
    }

    /* 3) GERBANG PASAR BARU (1820) + JEMBATAN PASAR BARU KALI CILIWUNG (VERIFIED sv_pb_gapura.png Apr 2025! tepat di tapak OSM w1233838806 & jembatan w732726445 [807,-1967]->[799,-1985]!)
       - Gapura berdiri tepat di mulut utara Jembatan Pasar Baru (800.8, -1981.0) menghadap selatan melintasi jembatan
       - Parapet Jembatan Pasar Baru melengkung putih-kuning emas + kisi roda besi emas + lampu klasik hijau mengapit TEPAT rentang jembatan kali (0.0 m intrusi aspal Jl. Pos!) */
    { const pbRec = REC.b.find(r => r.id === 'w1233838806'), fid = pbRec ? (BID.get(pbRec.id) ?? -1) : -1;
      /* Bridge vector South->North: [807,-1967] -> [799,-1985], dx=-8, dz=-18; tangent across bridge (West->East): [18,-8]/len => ang = atan2(-8, 18) = -0.418 rad */
      const gx = 800.8, gz = -1981.0, fPB = frame(gx, gz, Math.atan2(-8, 18)); // +u = ENE (lebar gapura), +v = SSE (arah selatan menuju Jembatan & Jl. Pos!)
      const cSand = 0xd6c8a8, cTeak = 0x5c3622, cTerra = 0xa84b30, cBridgeWht = 0xe8e4d8, cBridgeYel = 0xdba624, cLampGrn = 0x225a3c;
      /* 1) Dua pilar batu alam krem masif pengapit busur semicircular + pot palem kuning-hijau di pangkal! */
      for (const sd of [-1, 1]) {
        LMK.put(stoneLM,  box(fPB, sd * 4.6, 0, -0.15, 2.65, 1.35, 2.75), fid);
        LMK.putC(stallLM, box(fPB, sd * 4.6, 0, 1.18, 2.45, 6.25, 2.55), fid, cSand);
        LMK.putC(stallLM, box(fPB, sd * 3.15, 1.50, 0.10, 0.85, 0.95, 0.85), fid, cBridgeYel);
        LMK.putC(stallLM, box(fPB, sd * 3.15, 1.50, 0.35, 0.92, 0.35, 0.92), fid, cLampGrn);
      }
      /* 2) Spandrel batu alam krem + bukaan busur semicircular (tinggi bersih 5,4 m!) + relief "PASAR BARU · 1820" */
      LMK.putC(stallLM, box(fPB, 0, 0, 5.45, 11.4, 2.55, 2.40), fid, cSand);
      for (const sd of [-1, 1]) {
        LMK.putC(stallLM, box(fPB, sd * 3.20, 0, 4.45, 1.25, 1.15, 2.45), fid, cSand);
        LMK.putC(stallLM, box(fPB, sd * 2.50, 0, 5.05, 1.15, 0.58, 2.45), fid, cSand);
      }
      for (const faceS of [-1, 1]) {
        LMK.putC(stallLM, box(fPB, 0, faceS * 1.25, 6.15, 4.4, 0.72, 0.18), fid, cTeak);
        LMK.put(goldM,    box(fPB, 0, faceS * 1.33, 6.22, 3.8, 0.42, 0.10), fid);
        LMK.putC(stallLM, box(fPB, 0, faceS * 1.27, 7.02, 1.9, 0.76, 0.22), fid, cTerra);
      }
      /* 3) Konsol kayu jati ukir (dougong) + atap pendopo Tiongkok-Betawi genteng terakota melengkung bertingkat! */
      LMK.putC(stallLM, box(fPB, 0, 0, 8.00, 10.6, 1.15, 2.95), fid, cTeak);
      for (let du = -4.6; du <= 4.6; du += 1.53) {
        LMK.putC(stallLM, box(fPB, du, 0, 8.15, 0.34, 1.10, 3.65), fid, cTeak);
      }
      LMK.putC(stallLM, box(fPB, 0, 0, 9.12, 13.8, 0.55, 4.45), fid, cTerra);
      LMK.putC(stallLM, box(fPB, 0, 0, 9.65, 11.4, 0.95, 3.15), fid, cTerra);
      LMK.putC(stallLM, box(fPB, 0, 0, 10.55, 9.8, 0.35, 0.48), fid, cTeak);
      for (const sd of [-1, 1]) {
        LMK.putC(stallLM, box(fPB, sd * 6.9, 0, 9.38, 1.15, 0.42, 4.65), fid, cTerra);
      }
      /* 4) Parapet Jembatan Pasar Baru melintasi tepat bentang Kali Ciliwung (dv = +2.5..+14.5 m, berhenti bersih sebelum aspal Jl. Pos!) */
      for (const sd of [-1, 1]) {
        for (let dv = 3.8; dv <= 13.2; dv += 4.4) {
          LMK.putC(stallLM, box(fPB, sd * 5.25, dv, -0.10, 0.44, 1.32, 3.8), fid, cBridgeWht);
          LMK.putC(stallLM, box(fPB, sd * 5.25, dv, 1.22, 0.52, 0.16, 3.9), fid, cBridgeYel);
          LMK.put(goldM,    box(fPB, sd * 5.25, dv, 0.54, 0.12, 0.60, 2.4), fid);
        }
        for (const dv of [2.2, 15.0]) {
          const [lx, lz] = fPB.P(sd * 5.25, dv);
          LMK.putC(stallLM, box(fPB, sd * 5.25, dv, -0.10, 0.74, 1.80, 0.74), fid, cBridgeWht);
          LMK.putC(stallLM, box(fPB, sd * 5.25, dv, 1.70, 0.84, 0.18, 0.84), fid, cBridgeYel);
          LMK.putC(stallLM, cyl(lx, lz, 1.84, 3.4, 0.08, 0.055, 6), fid, cLampGrn);
          LMK.put(lampLM,   new THREE.SphereGeometry(0.22, 8, 6).translate(lx, 5.34, lz), fid);
        }
      }
      /* Deret lampion merah-emas lembut di atas jembatan Pasar Baru */
      for (let dv = 3.5; dv <= 13.5; dv += 4.5) {
        for (const sd of [-2.4, 0, 2.4]) {
          const [lx, lz] = fPB.P(sd, dv);
          LMK.put(lbLantern, new THREE.SphereGeometry(0.28, 8, 6).scale(1, 1.20, 1).translate(lx, 5.25, lz), fid);
          LMK.put(goldM, cyl(lx, lz, 5.55, 0.16, 0.11, 0.11, 6), fid);
        }
      }
    }

    /* 4) GEDUNG KESENIAN JAKARTA (w155112805) kini dirender penuh 4-pilar di blok Koridor Istiqlal–Katedral–Pasar Baru */

    /* =========================================================================
       WAVE 1 SEQUENTIAL ARCHITECTURAL DETAILING — MENARA & APARTEMEN JAKARTA PUSAT
       Bersumber riset arsitektur nyata: Indonesia-1 (Mercurio Design Lab),
       Luminary Tower Thamrin Nine (KPF), Fifty Seven Promenade Sky57/City57
       (Broadway Malyan), The Pakubuwono Menteng (Airmas Asri), & The Stature
       Jakarta (PDW + SHMA Landscape). Nol duplikasi footprint, nol z-fighting!
       ========================================================================= */
    /* Strict monotonic pure-units depth hierarchy (factor=0 -> 0m slope-scaled depth inversion!): decals (-6) > MODS (-4..-8) > archSolidPBR (-1) > archGlassPBR (+2) > REAL_BLDG (+4) */
    const w1PO = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -6.0 };
    /* Parameterized shared shader programs: collapses 14 archGlassPBR -> 1 & 75 archSolidPBR -> 1! */
    const archGlassPBR = (mat, _key, opts = {}) => {
      mat.userData.hasArchPBR = true;
      mat.userData.origKey = _key || mat.userData.origKey || '';
      /* Slope-free recessed glass depth offset (factor=0, units=+2.0 -> zero 1-4m zoom-out depth blowup, cleanly merges into _archGlassMergedBase!) */
      mat.polygonOffset = true; mat.polygonOffsetFactor = 0; mat.polygonOffsetUnits = 2.0;
      mat.userData.uni = Object.assign(mat.userData.uni || {}, {
        uGlassP: { value: new THREE.Vector4(opts.floorH || 3.6, opts.bayW || 2.4, opts.envBoost || 1.35, opts.nightLit ?? 0.95) },
        uGlassTint: { value: opts.warmTint ? new THREE.Vector3(1.18, 0.88, 0.42) : new THREE.Vector3(1.05, 0.84, 0.56) },
      });
      return patch(mat, 'archGlassPBR_shared', sh => {
        hoverable(sh);
        sh.vertexShader = rep(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vArchWN;');
        sh.vertexShader = rep(sh.vertexShader, '#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvArchWN = normalize(mat3(modelMatrix) * objectNormal);');
        sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nvarying vec3 vArchWN;\nuniform vec4 uGlassP;\nuniform vec3 uGlassTint;');
        sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
          vec3 _aWN = normalize(vArchWN);
          float _isRoofG = smoothstep(0.65, 0.88, abs(_aWN.y));
          vec2 _tXZ = vec2(-_aWN.z, _aWN.x); float _tLen = length(_tXZ);
          float _hCoord = dot(vWPos.xz, _tLen > 1e-4 ? _tXZ / _tLen : vec2(1.0, 0.0));
          float _flH = uGlassP.x, _bayW = uGlassP.y;
          vec2 _gUv = mix(vec2(_hCoord / _bayW, vWPos.y / _flH), vWPos.xz / 3.2, _isRoofG);
          float _fwHoriz = length(vec2(fwidth(vWPos.x), fwidth(vWPos.z)));
          float _fwVert = fwidth(vWPos.y);
          vec2 _gW = mix(vec2(_fwHoriz / _bayW, _fwVert / _flH), vec2(_fwHoriz / 3.2), _isRoofG) + 1e-4;
          vec2 _cellSzA = vec2(_bayW * 1.5, _flH);
          vec2 _rmGrid = vec2(_hCoord / _cellSzA.x, vWPos.y / _cellSzA.y);
          vec2 _rmDx = dFdx(_rmGrid), _rmDy = dFdy(_rmGrid);
          vec2 _gF = abs(fract(_gUv) - 0.5);
          /* 3-Tier Nyquist-Safe Analytical Facade Handoff (10m -> 20m -> 50m -> 100m -> 200m -> 500m):
             1) Fine mullions widen cleanly with energy conservation down to skala 100m (zero moire!)
             2) 2-floor spandrel slabs + 3-bay structural piers carry crisp rhythm across 50m..200m
             3) 5-floor macro bands preserve skyline architectural articulation all the way to 500m! */
          float _mullFade = 1.0 - smoothstep(0.11, 0.34, max(_gW.x, _gW.y));
          float _paneFade = 1.0 - smoothstep(0.06, 0.22, max(_gW.x, _gW.y));
          float _mWx = max(0.032, _gW.x * 1.15), _mWy = max(0.048, _gW.y * 1.15);
          float _mullX = smoothstep(0.5 - _mWx, 0.5, _gF.x) * min(1.0, 0.032 / _mWx);
          float _mullY = smoothstep(0.5 - _mWy, 0.5, _gF.y) * min(1.0, 0.048 / _mWy);
          float _gFrame = mix(0.11, clamp(max(_mullX, _mullY), 0.0, 1.0), _mullFade);
          vec2 _paneId = floor(_gUv);
          float _pH1 = hash12(_paneId + 7.13), _pH2 = hash12(_paneId * 1.37 + 19.4);
          float _tiltAA = 1.0 - smoothstep(0.05, 0.18, max(_gW.x, _gW.y));
          vec2 _pTilt = vec2(_pH1 - 0.5, _pH2 - 0.5) * 0.075 * (1.0 - _gFrame) * _tiltAA;
          float _macY = vWPos.y / (_flH * 2.0), _macFwY = max(_fwVert / (_flH * 2.0), 1e-4);
          float _macSlab = (1.0 - smoothstep(max(0.0, 0.13 - _macFwY * 1.1), 0.15 + _macFwY * 1.1, abs(fract(_macY) - 0.5))) * (1.0 - smoothstep(0.14, 0.36, _macFwY)) * (1.0 - _isRoofG);
          float _macX = _hCoord / (_bayW * 3.0), _macFwX = max(_fwHoriz / (_bayW * 3.0), 1e-4);
          float _macPier = (1.0 - smoothstep(max(0.0, 0.09 - _macFwX * 1.1), 0.11 + _macFwX * 1.1, abs(fract(_macX) - 0.5))) * (1.0 - smoothstep(0.14, 0.36, _macFwX)) * (1.0 - _isRoofG);
          float _supY = vWPos.y / (_flH * 5.0), _supFwY = max(_fwVert / (_flH * 5.0), 1e-4);
          float _supBand = (1.0 - smoothstep(max(0.0, 0.11 - _supFwY * 1.1), 0.14 + _supFwY * 1.1, abs(fract(_supY) - 0.5))) * (1.0 - smoothstep(0.14, 0.38, _supFwY)) * smoothstep(0.12, 0.28, _macFwY) * (1.0 - _isRoofG);
          float _farRhythm = clamp(_macSlab * 0.65 + _macPier * 0.42 + _supBand * 0.72, 0.0, 1.0) * (1.0 - _mullFade * 0.75);
          float _agWet = wetAt(vWPos.xz);
          diffuseColor.rgb *= mix(1.0, 0.90 + 0.20 * _pH1, _paneFade) * (1.0 - 0.18 * _macSlab * (1.0 - _mullFade * 0.6) - 0.16 * _supBand);
          diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.42, 0.46, 0.50)), clamp(_gFrame * 0.72 + _farRhythm * 0.34, 0.0, 0.85));`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float _nAG = (1.0 - _gFrame) * _tiltAA;
            if (_nAG > 0.005) {
              vec3 _tU = normalize(abs(_aWN.y) > 0.8 ? vec3(1.0, 0.0, 0.0) : cross(vec3(0.0, 1.0, 0.0), _aWN));
              vec3 _tV = normalize(cross(_aWN, _tU));
              vec3 _pNW = normalize(_aWN + _tU * _pTilt.x + _tV * _pTilt.y);
              normal = normalize(mix(normal, normalize((viewMatrix * vec4(_pNW, 0.0)).xyz), _nAG));
            } }`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          /* Aligned zoom-out glass PBR with buildingMat (never turns dead matte grey at 200m-500m!) */
          float _farAG = 1.0 - smoothstep(0.38, 1.20, uZoom);
          float _paneR = mix(0.055, 0.11, mix(0.5, _pH2, _mullFade));
          roughnessFactor = mix(_paneR, 0.42, _gFrame);
          roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.34), _farAG * 0.72);
          roughnessFactor = mix(roughnessFactor, 0.04, _agWet * 0.72 * (1.0 - _farAG * 0.35));`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
          metalnessFactor = mix(0.10, 0.58, _gFrame);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          #if defined( RE_IndirectSpecular )
          { float _ndvAG = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
            float _fresAG = 0.12 + 0.88 * pow(1.0 - _ndvAG, 3.0);
            float _skyVisAG = mix(0.42 + 0.58 * textureLod(uHeightTex, mapUV(vWPos), 0.0).b, 1.0, smoothstep(14.0, 56.0, vWPos.y));
            float _zoomAG = mix(0.74, 1.0, smoothstep(0.35, 1.05, uZoom));
            float _skyOccAG = mix(1.0, 0.36, clamp((uRainOn < 0.005 && uOvercast < 0.02) ? 0.0 : max(sampleWeatherLUT(vWPos.xz).a, uOvercast * 0.90), 0.0, 1.0));
            float _boostAG = (1.0 - _gFrame) * (0.44 + uGlassP.z * _fresAG) * _skyVisAG * _zoomAG * _skyOccAG * (1.0 - uCel * 0.72);
            radiance *= clamp(1.0 + _boostAG, 1.0, 2.20); }
          #endif`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
          { vec3 _V = normalize(vViewPosition), _N = normalize(normal), _Lv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
            float _ndV = clamp(dot(_N, _V), 0.0, 1.0), _1vG = 1.0 - _ndV;
            float _fresS = _1vG * _1vG * sqrt(_1vG);
            float _albL = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.04);
            float _litS = smoothstep(0.015, 0.18, dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)) / _albL) * _stylSh * _sunTrans;
            float _zoomS = smoothstep(0.42, 1.25, uZoom);
            if (_litS > 0.01) {
              vec3 _H = normalize(_V + _Lv);
              float _ndH = max(dot(_N, _H), 0.0);
              float _sunFace = smoothstep(0.02, 0.48, dot(_N, _Lv));
              vec3 _dNGx = dFdx(_N), _dNGy = dFdy(_N);
              float _svAG = clamp(dot(_dNGx, _dNGx) + dot(_dNGy, _dNGy), 0.0, 0.5);
              float _vdAG = 1.0 / (1.0 + _svAG * 8.0);
              float _exp0 = mix(18.0, 82.0, _zoomS), _effE = _exp0 / (1.0 + _exp0 * _svAG * 2.5), _spGain = (_effE + 2.0) / (_exp0 + 2.0);
              vec3 _glintC = mix(uSunCol * 1.68, uSunCol * 1.25 + uSkyHorCol * 0.14, uMoonK);
              float _sp = (pow(_ndH, _effE) * _spGain * (0.24 + 1.28 * _zoomS) + pow(_ndH, 14.0) * 0.30 * (0.56 + 0.44 * _zoomS)) * (1.0 - _gFrame);
              reflectedLight.directSpecular += _glintC * (_sp + _fresS * _sunFace * 0.52 * (0.56 + 0.44 * _zoomS) * _vdAG * (1.0 - _gFrame)) * _litS * (1.0 - uCel * 0.65);
            }
            float _ovAG = (uRainOn < 0.005 && uOvercast < 0.02) ? 0.0 : max(sampleWeatherLUT(vWPos.xz).a, uOvercast * 0.90);
            /* Ortho-accurate Sky-Ramp Glass synced 1:1 with toolkit.js _archGlassMergedBase */
            vec3 _viewDirAG = isOrthographic ? uCamBack : normalize(cameraPosition - vWPos);
            float _skyRampAG = clamp(reflect(-_viewDirAG, _aWN).y * 0.5 + 0.35, 0.0, 1.0);
            vec3 _skyTint = mix(uSkyHorCol, uSkyZenCol, _skyRampAG) * mix(1.0, 0.36, clamp(_ovAG, 0.0, 1.0)) * (1.0 - _ovAG * 0.48);
            reflectedLight.indirectSpecular += _skyTint * _fresS * (1.0 - _gFrame) * (0.12 + 0.08 * _agWet) * (0.72 + 0.28 * _zoomS) * (1.0 - uCel * 0.8); }`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (uGlassP.w > 0.01 && (uNight > 0.01 || uStormDark > 0.05 || _paneFade > 0.02)) {
            /* TRUE 3D INTERIOR PARALLAX MAPPING v2 + STAGED 24-HOUR ROOM/FLOOR SCHEDULE FOR ALL BESPOKE LANDMARKS! */
            vec3 _aWN2 = normalize(vArchWN);
            vec3 _aT = normalize(abs(_aWN2.y) > 0.85 ? vec3(1.0, 0.0, 0.0) : vec3(-_aWN2.z, 0.0, _aWN2.x));
            vec3 _aB = vec3(0.0, 1.0, 0.0);
            vec3 _aV = isOrthographic ? uCamBack : normalize(cameraPosition - vWPos);
            vec3 _aRd = -_aV;
            vec3 _aRayT = vec3(dot(_aRd, _aT), dot(_aRd, _aB), max(dot(_aRd, -_aWN2), 0.08));
            vec2 _rmId = floor(_rmGrid);
            vec2 _rmUv = fract(_rmGrid);
            float _bSeedA = hash12(floor(vWPos.xz / 34.0) * 1.37 + 9.1) * 97.0;
            float _aKind = vWPos.y < 11.5 ? 2.0 : (uGlassTint.r > 1.12 ? 1.0 : (hash12(floor(vWPos.xz / 55.0) + 3.1) > 0.62 ? 1.0 : 0.0));
            float _litA = 0.0;
            vec3 _int3D = evalInteriorV2(_aRayT, _rmUv, _rmDx, _rmDy, _cellSzA, _rmId, _bSeedA, 90.0, _aKind, uHour, uNight, 1.0 - _mullFade, _litA);
            /* Nyquist-safe macro fallback for overview zoom-out (dark floor spandrels + selective lit rooms + warm/cool offices!) */
            float _hhA = uHour < 12.0 ? uHour + 24.0 : uHour;
            float _mRowY = floor(vWPos.y / _flH);
            float _mColX = floor(_hCoord / (_bayW * 2.2));
            float _flHA = hash11(_mRowY * 5.23 + _bSeedA * 11.7);
            float _rmOcc = hash12(vec2(_mColX, _mRowY) + _bSeedA * 0.73);
            float _spandrelM = smoothstep(0.14, 0.28, fract(vWPos.y / _flH)) * (1.0 - smoothstep(0.74, 0.88, fract(vWPos.y / _flH)));
            float _bayGapM = smoothstep(0.06, 0.16, fract(_hCoord / (_bayW * 2.2))) * (1.0 - smoothstep(0.84, 0.94, fract(_hCoord / (_bayW * 2.2))));
            float _mOnA = _aKind > 1.5 ? 17.18 : (_aKind < 0.5 ? 17.68 : 17.80);
            float _mOffA = _aKind > 1.5 ? 22.4 : (_aKind < 0.5 ? 21.8 : 23.8);
            float _stGlassA = smoothstep(0.12 + hash11(_bSeedA * 4.41) * 0.34 + _flHA * 0.16, 0.34 + hash11(_bSeedA * 4.41) * 0.34 + _flHA * 0.16, uStormDark) * 0.90;
            float _mStagA = max(smoothstep(_mOnA + _flHA * 0.65, _mOnA + _flHA * 0.65 + 0.12, _hhA) * (1.0 - smoothstep(_mOffA + _flHA * 2.8, _mOffA + _flHA * 2.8 + 0.25, _hhA)), _stGlassA);
            float _mDuskA = max(max(uNight, _stGlassA), smoothstep(17.12, 17.90, _hhA) * (1.0 - smoothstep(29.70, 30.15, _hhA)));
            float _occMask = smoothstep(0.46, 0.64, _rmOcc) * (0.24 + 0.76 * smoothstep(0.30, 0.74, _flHA));
            vec3 _macTint = mix(vec3(0.76, 0.88, 1.0), uGlassTint, step(0.42, hash12(vec2(_mColX * 1.7, _mRowY * 2.3) + _bSeedA)));
            vec3 _intMac = _macTint * (0.42 + 0.68 * _rmOcc) * _occMask * _spandrelM * _bayGapM * _mStagA * _mDuskA * 0.88;
            vec3 _intFinal = mix(_intMac, _int3D, _mullFade);
            float _ndvT = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
            float _trans = mix(0.42 + 0.58 * _ndvT, 1.0, max(max(uNight, uStormDark * 0.88), _litA));
            totalEmissiveRadiance += _intFinal * (1.0 - _gFrame) * (1.0 - _isRoofG) * (clamp(uGlassP.w, 0.55, 1.05) * 0.58) * _trans;
          }`);
      });
    };
    const archSolidPBR = (mat, _key, opts = {}) => {
      mat.userData.hasArchPBR = true;
      mat.userData.origKey = _key || mat.userData.origKey || '';
      /* Preserve explicit caller polygonOffset (road markings, bike lanes, ZOSS, courts, aprons) instead of flattening to -2.0! */
      if (!mat.polygonOffset) {
        mat.polygonOffset = true; mat.polygonOffsetFactor = 0; mat.polygonOffsetUnits = -2.0;
      } else if (!mat.polygonOffsetUnits && mat.polygonOffsetFactor) {
        /* Horizontal surfaces viewed top-down have slope m≈0 -> derive non-zero units from factor so bias never collapses to 0! */
        mat.polygonOffsetUnits = mat.polygonOffsetFactor * 2.5;
      }
      mat.userData.uni = Object.assign(mat.userData.uni || {}, {
        uArchP: { value: new THREE.Vector4(opts.scale || 0.36, opts.wetK ?? 0.24, mat.roughness ?? 0.62, opts.floodK ?? 0.85) },
      });
      return patch(mat, 'archSolidPBR_shared', sh => {
        hoverable(sh);
        sh.vertexShader = rep(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vAsWN;');
        sh.vertexShader = rep(sh.vertexShader, '#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          vec3 _asObjN = objectNormal;
          #ifdef USE_INSTANCING
            _asObjN = mat3(instanceMatrix) * _asObjN;
          #endif
          vec3 _asN0 = mat3(modelMatrix) * _asObjN;
          vAsWN = dot(_asN0, _asN0) > 1e-8 ? normalize(_asN0) : vec3(0.0, 1.0, 0.0);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nvarying vec3 vAsWN;\nuniform vec4 uArchP;');
        sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
          vec3 _asWN = dot(vAsWN, vAsWN) > 1e-8 ? normalize(vAsWN) : vec3(0.0, 1.0, 0.0);
          float _asRoof = smoothstep(0.65, 0.88, abs(_asWN.y));
          /* Synced 1:1 with toolkit.js _archSolidMergedBase: _asDet-gated single uWallPBR fetch + sampleWeatherLUT! */
          float _asFw = max(fwidth(vWPos.x), max(fwidth(vWPos.y), fwidth(vWPos.z)));
          float _asDet = 1.0 - smoothstep(0.12, 0.42, _asFw);
          vec4 _asP = vec4(0.5, 0.5, 0.84, 0.5);
          float _asDrip = 0.0, _asSplash = 0.0;
          if (_asDet > 0.01) {
            vec2 _asUv = _asRoof > 0.5 ? vWPos.xz * uArchP.x : vec2(vWPos.x + vWPos.z, vWPos.y) * uArchP.x;
            _asP = texture2D(uWallPBR, _asUv);
            if (_asRoof < 0.90) {
              float _asDn = vnoise(vec2((vWPos.x + vWPos.z) * 0.42, vWPos.y * 0.08)) * 0.65 + vnoise(vec2((vWPos.x + vWPos.z) * 0.85, vWPos.y * 0.17)) * 0.35;
              _asDrip = smoothstep(0.50, 0.86, _asDn) * (1.0 - _asRoof) * _asDet;
              _asSplash = (1.0 - smoothstep(0.15, 1.75, max(vWPos.y, 0.0))) * (1.0 - _asRoof) * _asDet;
            }
          }
          float _asGrnd = mix(0.80, 1.0, 1.0 - exp(-max(vWPos.y, 0.0) / 3.4));
          float _asBev = uZoom > 0.55 ? archBevelMask(_asWN, uZoom) : 0.0;
          vec4 _asWl = (uRainOn >= 0.005 || uWet >= 0.005 || uOvercast >= 0.50) ? sampleWeatherLUT(vWPos.xz) : vec4(0.0);
          float _asWet = (uRainOn < 0.005 && uWet < 0.005 && uOvercast < 0.50) ? 0.0 : (uWeatherLUTOn > 0.5 ? _asWl.g : wetAt(vWPos.xz));
          diffuseColor.rgb *= mix(1.0, 0.88 + 0.20 * _asP.b, _asDet) * mix(_asGrnd, 1.0, _asRoof) * (1.0 - 0.09 * _asDrip - 0.08 * _asSplash) * (1.0 - uArchP.y * _asWet);
          diffuseColor.rgb *= (1.0 + 0.065 * _asBev * (1.0 - uCel));`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float _asBk = 0.038 * _asDet * smoothstep(0.75, 1.85, uZoom) * (1.0 - uCel * 0.90);
            if (_asBk > 0.002) {
              float _asBH = _asP.r * 0.56 + _asP.g * 0.44;
              vec2 _asdB = clamp(vec2(dFdx(_asBH), dFdy(_asBH)), vec2(-0.14), vec2(0.14));
              normal = bumpN(-vViewPosition, normal, _asdB * _asBk * 12.0, faceDirection);
            } }`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          float _farAS = 1.0 - smoothstep(0.35, 1.05, uZoom);
          float _asDryR = clamp(uArchP.z + (_asP.a - 0.5) * 0.24 * _asDet + _asSplash * 0.08 - _asBev * 0.12, 0.16, 0.96);
          float _asRain = uRainOn < 0.005 ? 0.0 : (uWeatherLUTOn > 0.5 ? _asWl.b * 2.0 : rainAt(vWPos.xz));
          roughnessFactor = mix(_asDryR, min(_asDryR, mix(0.28, 0.34, _asRain)), _asWet * 0.72);
          roughnessFactor = mix(roughnessFactor, max(roughnessFactor, mix(0.24, 0.36, 1.0 - metalness)), _farAS * 0.65);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <aomap_fragment>', `#include <aomap_fragment>
          { float _albL = max(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.04);
            float _litS = smoothstep(0.02, 0.20, dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)) / _albL) * _sunTrans;
            if (_litS > 0.01 && uCel < 0.99) {
              vec3 _V = normalize(vViewPosition), _N = normalize(normal), _Lv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
              float _sunFace = smoothstep(0.04, 0.55, dot(_N, _Lv));
              vec3 _H = normalize(_V + _Lv);
              float _ndH = max(dot(_N, _H), 0.0);
              float _1v = 1.0 - clamp(dot(_N, _V), 0.0, 1.0), _fresAS = _1v * _1v * _1v;
              vec3 _dNx = dFdx(_N), _dNy = dFdy(_N);
              float _svAS = clamp(dot(_dNx, _dNx) + dot(_dNy, _dNy), 0.0, 0.5);
              float _vdAS = 1.0 / (1.0 + _svAS * 8.0);
              float _zAS = smoothstep(0.42, 1.25, uZoom);
              float _rim = _fresAS * _sunFace * _litS;
              float _n2 = _ndH * _ndH, _n4 = _n2 * _n2, _ndH9 = _n4 * _n4 * _ndH;
              float _sheenAS = _ndH9 * (0.06 + 0.08 * _fresAS) * _sunFace * _litS * (0.58 + 0.42 * _zAS) * (1.0 - uMoonK * 0.65) * _vdAS;
              vec3 _keyRimC = mix(uSunCol * 1.62, uSunCol * 1.30 + uSkyHorCol * 0.14, uMoonK);
              reflectedLight.directSpecular += _keyRimC * (_sheenAS + _rim * (0.16 + 0.18 * _asWet) * (0.54 + 0.46 * _zAS) * _vdAS) * (1.0 - uCel);
            } }`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (max(uNight, uStormDark) > 0.01 && uArchP.w > 0.01) {
            totalEmissiveRadiance += max(uNight, uStormDark * 0.85) * uArchP.w * floodLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vWPos, diffuseColor.rgb);
          }`);
      });
    };
    /* Standard facade materials (no legacy w1PO -6.0 -> cleanly merge into _archSolidMergedBase at 0, -2.0!) */
    const w1Champ = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa69270, roughness: 0.42, metalness: 0.48 }), 'w1Champ', { scale: 0.42, wetK: 0.16 });
    const w1Bronze = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x735c46, roughness: 0.36, metalness: 0.54 }), 'w1Bronze', { scale: 0.42, wetK: 0.16 });
    const w1Green = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f642c, roughness: 0.80, metalness: 0.02 }), 'w1Green', { scale: 0.65, wetK: 0.18, floodK: 0.35 });
    const w1Pool = patch(new THREE.MeshStandardMaterial({ color: 0x1d8aa6, roughness: 0.08, metalness: 0.06, ...w1PO }), 'w1Pool', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
        { float _pAA = 1.0 - smoothstep(0.14, 0.40, fwidth(vWPos.x) + fwidth(vWPos.z));
          vec2 _p1 = vWPos.xz * 0.85 + vec2(uTime * 0.42, -uTime * 0.32), _p2 = vWPos.xz * 1.15 * mat2(0.8,-0.6,0.6,0.8) + vec2(-uTime * 0.35, uTime * 0.44);
          float _pc = pow(clamp((1.0 - abs(sin(_p1.x + sin(_p1.y)) * cos(_p1.y + cos(_p1.x)))) * (1.0 - abs(sin(_p2.x + cos(_p2.y)) * cos(_p2.y + sin(_p2.x)))), 0.0, 1.0), 3.2);
          diffuseColor.rgb += vec3(0.24, 0.62, 0.70) * _pc * _pAA * (1.0 - uNight * 0.55) * (1.0 - uOvercast * 0.65); }`);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined( RE_IndirectSpecular )
        { float _fP = 0.14 + 0.86 * pow(1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0), 3.0);
          radiance *= clamp(1.0 + _fP * 1.15, 1.0, 2.05); }
        #endif`);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.14, 0.76, 0.94) * (0.04 + uNight * 1.35);'); });
    const w1GoldGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0xc2933f, roughness: 0.10, metalness: 0.14, ...w1PO }), 'w1GoldGlass', { floorH: 3.8, bayW: 2.4, envBoost: 1.45, nightLit: 1.05, warmTint: true });
    const w1SkyGlass = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1f364d, roughness: 0.08, metalness: 0.10, ...w1PO }), 'w1SkyGlass', { floorH: 3.6, bayW: 2.3, envBoost: 1.55, nightLit: 1.02 });
    const getB = id => {
      /* O(1) lookup: every landmark detail used to scan all ~96k building records. First record wins, as with find();
         an id missing from the index (records appended later) falls back to the scan and is cached. */
      let byId = ctx._recBById;
      if (!byId) { byId = ctx._recBById = new Map(); for (let i = 0; i < REC.b.length; i++) if (!byId.has(REC.b[i].id)) byId.set(REC.b[i].id, REC.b[i]); }
      let r = byId.get(id);
      if (!r) { r = REC.b.find(b => b.id === id); if (r) byId.set(id, r); }
      if (!r) {
        let byPartId = ctx._recPById;
        if (!byPartId) { byPartId = ctx._recPById = new Map(); for (let i = 0; i < REC.p.length; i++) if (!byPartId.has(REC.p[i].id) && !byId.has(REC.p[i].id)) byPartId.set(REC.p[i].id, REC.p[i]); }
        r = byPartId.get(id) || REC.p.find(b => b.id === id && !byId.has(id));
        if (r) byPartId.set(id, r);
      }
      if (!r) return null;
      const baseRing = orient(r.r.map(pts2))[0];
      /* KRITIS: pakai r.topRing (badan menara inset aktual dari REC.b) & pusat OBB sejati o.P((u0+u1)/2,(v0+v1)/2) — NOL melayang! */
      const ring = (r.topRing && r.topRing.length >= 3) ? r.topRing : baseRing;
      const o = obbOf(ring), [cx, cz] = o.P((o.u0 + o.u1) / 2, (o.v0 + o.v1) / 2);
      const scaleR = (rg, k) => {
        if (Math.abs(k - 1) <= 0.075) {
          const avgR = Math.min(26, Math.max(10, Math.sqrt(Math.abs(areaR(rg))) * 0.52));
          return offR(rg, (k - 1) * avgR);
        }
        const c0 = centroid(rg);
        return rg.map(p => [c0[0] + (p[0] - c0[0]) * k, c0[1] + (p[1] - c0[1]) * k]);
      };
      let fid = BID.get(r.id);
      if (fid == null && r.pid && BID.has(r.pid)) fid = BID.get(r.pid);
      if (fid == null && typeof ctx.addFeat === 'function') {
        fid = ctx.addFeat('b', Object.assign({ t: 'building_part' }, r, { hs: r.hs }), [cx, cz], (r.h || 0) + 4);
        BID.set(r.id, fid);
        if (r.hNote) FT[fid].hSrc = r.hNote;
      }
      return { r, fid: fid ?? -1, ring, baseRing, o, cx, cz, f: frame(cx, cz, o.a), scaleR };
    };

    /* 1) INDONESIA-1 NORTH (w851599145) & SOUTH (w851599144) — now own:true bespoke in thamrin-cfd-showcase.js! */
    { const iN = getB('w851599145'), iS = getB('w851599144');
      if ((iN && iN.r.lm?.kind !== 'own') || (iS && iS.r.lm?.kind !== 'own')) {
      for (const T of [iN, iS]) if (T && T.r.lm?.kind !== 'own') {
        const { f, o, r, fid, ring, cx, cz, scaleR } = T, H = r.h;
        for (const e of edges(ring, 4)) {
          for (const u of [0.5, e.l * 0.5, e.l - 0.5]) LMK.put(w1Champ, box(e.fr, u, -0.30, 16, 0.65, H - 15, 0.55), fid);
        }
        const cw = Math.min(o.L, o.W) * 0.80, cy = H, ch = 20;
        const cRing = scaleR(ring, 0.92);
        for (const p of cRing) LMK.put(w1Champ, cyl(p[0], p[1], cy, ch, 0.65, 0.65, 6), fid);
        for (const e of edges(cRing, 2)) {
          LMK.put(w1Champ, box(e.fr, e.l / 2, 0, cy + ch - 1.1, e.l + 0.8, 1.1, 0.95), fid);
          LMK.put(lbGlow, box(e.fr, e.l / 2, -0.52, cy + ch - 0.1, e.l, 0.32, 0.32), fid);
        }
        if (T === iS) {
          const rad = Math.min(cw * 0.36, 9.8);
          LMK.put(w1GoldGlass, new THREE.SphereGeometry(rad, 20, 14).translate(cx, cy + ch * 0.50, cz), fid);
          LMK.put(spireM, new THREE.TorusGeometry(rad * 1.03, 0.28, 6, 24).rotateX(Math.PI / 2).translate(cx, cy + ch * 0.50, cz), fid);
          LMK.put(spireM, new THREE.TorusGeometry(rad * 1.03, 0.24, 6, 24).translate(cx, cy + ch * 0.50, cz), fid);
        } else {
          LMK.put(w1SkyGlass, ext([scaleR(ring, 0.84)], cy + 0.3, cy + ch - 1.4), fid);
          LMK.put(stoneLM, cyl(cx, cz, cy + ch + 0.05, 0.35, cw * 0.34, cw * 0.36, 18), fid);
          LMK.put(lbGlow, new THREE.TorusGeometry(cw * 0.30, 0.20, 6, 20).rotateX(Math.PI / 2).translate(cx, cy + ch + 0.45, cz), fid);
        }
      }
      if (iN && iS && iN.r.lm?.kind !== 'own') {
        const dx = iS.cx - iN.cx, dz = iS.cz - iN.cz, dist = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
        const fBr = frame((iN.cx + iS.cx) / 2, (iN.cz + iS.cz) / 2, ang);
        LMK.put(w1SkyGlass, box(fBr, 0, 0, 14, dist * 0.72, 11, 13.5), iN.fid);
        LMK.put(w1Champ, box(fBr, 0, 0, 25, dist * 0.74, 0.8, 14.0), iN.fid);
        LMK.put(w1SkyGlass, box(fBr, 0, 0, 66.32, dist * 0.76, 9.18, 13.0), iN.fid);
        LMK.put(w1Champ, box(fBr, 0, 0, 65.4, dist * 0.78, 0.9, 13.6), iN.fid);
        LMK.put(w1Green, box(fBr, 0, 0, 75.6, dist * 0.68, 0.85, 11.0), iN.fid);
        LMK.put(lbGlow, box(fBr, 0, 6.8, 66.2, dist * 0.72, 0.32, 0.32), iN.fid);
        LMK.put(lbGlow, box(fBr, 0, -6.8, 66.2, dist * 0.72, 0.32, 0.32), iN.fid);
      }
      }
    }

    /* 2) LUMINARY TOWER THAMRIN NINE (w851599140) — now own:true bespoke in thamrin-nine-hi.js! */
    { const lum = getB('w851599140');
      if (lum && lum.r.lm?.kind !== 'own') {
        const { r, fid, ring, scaleR } = lum, H = r.h;
        for (const e of edges(ring, 5)) {
          const nF = Math.max(2, Math.floor(e.l / 6.5));
          for (let k = 0; k <= nF; k++) {
            const u = (k / nF) * e.l;
            LMK.put(w1Bronze, box(e.fr, u, -0.28, 24, 0.45, H - 23, 0.48), fid);
          }
        }
        /* Pita setback sky-garden melingkar presisi pada poligon badan menara (lt 28, lt 45) */
        const outerBand = scaleR(ring, 1.035), greenBand = scaleR(ring, 1.022);
        for (const yh of [112, 182]) {
          LMK.put(w1Bronze, ext([outerBand], yh, yh + 1.35), fid);
          LMK.put(w1Green, ext([greenBand], yh + 1.35, yh + 2.15), fid);
          for (const e of edges(outerBand, 5)) LMK.put(lbGlow, box(e.fr, e.l / 2, -0.18, yh + 0.3, e.l, 0.28, 0.28), fid);
        }
        /* Cantilevered Illuminated Glass Observation Deck (lt 56) menempel sisi terpanjang menara */
        const longest = edges(ring, 5).sort((a, b) => b.l - a.l)[0];
        if (longest) {
          LMK.put(w1SkyGlass, box(longest.fr, longest.l * 0.5, -2.2, 236, longest.l * 0.55, 8.2, 5.2), fid);
          LMK.put(w1Champ, box(longest.fr, longest.l * 0.5, -2.2, 235.4, longest.l * 0.57, 0.7, 5.5), fid);
          LMK.put(lbGlow, box(longest.fr, longest.l * 0.5, -4.9, 235.8, longest.l * 0.54, 0.35, 0.3), fid);
        }
        /* Mahkota linier KPF bercahaya puncak tepat di atas r.topRing */
        const crownR = scaleR(ring, 0.95);
        LMK.put(w1Champ, ext([crownR], H, H + 10.5), fid);
        for (const e of edges(crownR, 4)) LMK.put(lbGlow, box(e.fr, e.l / 2, -0.22, H + 9.8, e.l, 0.42, 0.35), fid);
      }
    }

    /* 3) FIFTY SEVEN PROMENADE: SKY57 & CITY57 — now own:true bespoke in thamrin-cfd-showcase.js! */
    { const s57 = getB('w884084448'), c57 = getB('w884084449');
      for (const T of [s57, c57]) if (T && T.r.lm?.kind !== 'own') {
        const { r, fid, ring, scaleR } = T, H = r.h;
        const bandR = scaleR(ring, 1.028);
        for (let yh = 24; yh < H - 4; yh += 24) LMK.put(w1Champ, ext([bandR], yh, yh + 0.65), fid);
        const crR = scaleR(ring, 0.96);
        LMK.put(w1Champ, ext([crR], H, H + 3.8), fid);
        for (const e of edges(crR, 4)) LMK.put(lbGlow, box(e.fr, e.l / 2, -0.22, H + 3.3, e.l, 0.32, 0.28), fid);
      }
      if (s57 && c57 && s57.r.lm?.kind !== 'own') {
        const dx = c57.cx - s57.cx, dz = c57.cz - s57.cz, dist = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
        const fBr = frame((s57.cx + c57.cx) / 2, (s57.cz + c57.cz) / 2, ang);
        LMK.put(w1SkyGlass, box(fBr, 0, 0, 82, dist * 0.80, 7.2, 10.5), s57.fid);
        LMK.put(w1Champ, box(fBr, 0, 0, 81.4, dist * 0.82, 0.7, 11.2), s57.fid);
        LMK.put(w1Pool, box(fBr, 0, 0, 89.3, dist * 0.46, 0.45, 5.8), s57.fid);
        LMK.put(w1Green, box(fBr, dist * 0.30, 0, 89.3, dist * 0.13, 0.8, 8.8), s57.fid);
        LMK.put(w1Green, box(fBr, -dist * 0.30, 0, 89.3, dist * 0.13, 0.8, 8.8), s57.fid);
        LMK.put(lbGlow, box(fBr, 0, 5.5, 82.2, dist * 0.78, 0.30, 0.28), s57.fid);
        LMK.put(lbGlow, box(fBr, 0, -5.5, 82.2, dist * 0.78, 0.30, 0.28), s57.fid);
      }
    }

    /* 4) THE PAKUBUWONO MENTENG (w485997842, 130 m) — PT Airmas Asri:
       100% mengikuti poligon aktual r.topRing (ext + edges) -> Mahkota 4.000 Blok Kaca Emas menempel presisi nol overhang! */
    { const pk = getB('w485997842');
      if (pk) {
        const { r, fid, ring, scaleR } = pk, H = r.h;
        for (const e of edges(ring, 5)) {
          const nP = Math.max(2, Math.floor(e.l / 7.5));
          for (let k = 0; k <= nP; k++) LMK.put(stoneLM, box(e.fr, (k / nP) * e.l, -0.28, 16, 0.55, H - 15, 0.45), fid);
        }
        /* Mahkota Blok Kaca Emas Muliaglass presisi mengikuti bentuk atap menara + lis emas + sky pool atap */
        const gCrown = scaleR(ring, 0.90), gCap = scaleR(ring, 0.94), gPool = scaleR(ring, 0.52);
        LMK.put(w1GoldGlass, ext([gCrown], H, H + 14.5), fid);
        for (const p of gCrown) LMK.put(w1Champ, cyl(p[0], p[1], H, 15.2, 0.45, 0.45, 6), fid);
        LMK.put(goldM, ext([gCap], H + 14.5, H + 15.3), fid);
        LMK.put(w1Pool, ext([gPool], H + 15.33, H + 15.78), fid);
      }
    }

  Object.assign(ctx, {
    archGlassPBR, archSolidPBR, getB, lbGlow, w1Bronze, w1Champ, w1Green, w1PO, w1Pool, w1SkyGlass
  });
}
