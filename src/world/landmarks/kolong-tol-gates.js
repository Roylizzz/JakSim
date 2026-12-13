import * as THREE from 'three';

/* ============================================================================
   KOLONG TOL 3D SPATIAL ARCHITECTURE + 10 ROAD-TANGENT-LOCKED JASA MARGA GATES
   - Mengunci 10 Gerbang Tol Dalam Kota tepat pada sumbu & tangen ruas jalan OSM
     (plus registrasi hero GT Tomang = 11 gerbang aktif terhubung pengereman e-Toll!)
   - Membangun arsitektur ruang kolong tol 3D: plinth chevron pengaman pilar,
     cincin identitas pilar, lampu LED soffit bawah dek (siang/senja/malam),
     rambu batas tinggi (4.2 M), serta Taman Kolong Tol (kanstin, pot beton,
     semak botani wind-animated, bollard, & bangku komuter) tanpa menembus dek!
   ============================================================================ */
export function initKolongTolAndGates(ctx, shared) {
  const { frame } = ctx.LK;
  const {
    FLY_DECKS, LMK, PIERS, RAILPL, REC, ROADS, WORLD_ANCHORS, box, cyl, lbGlow,
    matAndesite, matLeafD, matLeafL, matWhiteClean, patch, pts2, rep, scene, woodLM
  } = ctx;
  const {
    matJmBlue, matJmYellow, matGtSilver, matGtSteel, matGtCurb, matGtApron,
    matGtGlass, matGtRed, matGtGreen, matGtRedLed, matGtHazard,
    mkGtSignMat, putWorldSign, drawJmWave
  } = shared;

  if (!ctx.CUSTOM_NO_TREE_RECTS) ctx.CUSTOM_NO_TREE_RECTS = [];
  if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
  if (WORLD_ANCHORS && !WORLD_ANCHORS.tollGates) WORLD_ANCHORS.tollGates = [];
  const tollGates = WORLD_ANCHORS ? WORLD_ANCHORS.tollGates : [];
  const waSeats = WORLD_ANCHORS ? WORLD_ANCHORS.seats : null;
  const kolongGreenSpots = [];

  /* Daftarkan hero Gerbang Tol Tomang (w500593024 pada ruas w828989547) agar trafik mengerem e-Toll juga di sini! */
  {
    const rdTomang = ROADS.find(x => x.r.id === 'w828989547');
    if (rdTomang && rdTomang.pl) {
      const sT = rdTomang.pl.L * 0.50;
      const [tx, tz] = rdTomang.pl.at(sT);
      tollGates.push({ rdId: 'w828989547', s: sT, x: tx, z: tz, y: rdTomang.y0 || 0.55, name: 'GERBANG TOL TOMANG' });
    }
  }

  /* Helper indeks spasial cepat (jalan permukaan, rel KA/KRL, air, gedung) agar 0 prop/taman/kios kolong tol menabrak aspal, rel, kali, atau bangunan! */
  const CELL = 32;
  const gndGrid = new Map();
  const railGrid = new Map();
  const watGrid = new Map();
  const bldGrid = new Map();
  const addSeg = (grid, a, b, hw) => {
    const x0 = Math.floor((Math.min(a[0], b[0]) - hw) / CELL), x1 = Math.floor((Math.max(a[0], b[0]) + hw) / CELL);
    const z0 = Math.floor((Math.min(a[1], b[1]) - hw) / CELL), z1 = Math.floor((Math.max(a[1], b[1]) + hw) / CELL);
    const seg = [a[0], a[1], b[0], b[1], hw];
    for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) {
      const k = gx + ',' + gz; let arr = grid.get(k); if (!arr) { arr = []; grid.set(k, arr); } arr.push(seg);
    }
  };
  for (const rd of ROADS) {
    if (rd.r.y && rd.r.bk === 'fly') continue;
    if (rd.r.bk === 'jpo') continue;
    const cls = rd.r.c || '';
    if (/^(footway|path|steps|cycleway)$/.test(cls)) continue;
    const hw = (rd.r.w || 6) * 0.5, p = rd.pl.p;
    for (let i = 0; i < p.length - 1; i++) addSeg(gndGrid, p[i], p[i + 1], hw);
  }
  for (const rl of (RAILPL || [])) {
    if ((rl.y || 0) > 1.2 || (rl.y || 0) < -0.5 || rl.isTunnel || !rl.pl?.p) continue;
    const p = rl.pl.p;
    for (let i = 0; i < p.length - 1; i++) addSeg(railGrid, p[i], p[i + 1], 4.2);
  }
  for (const wr of REC.w) {
    const p = pts2(wr.p), hw = (wr.w || 8) * 0.5;
    for (let i = 0; i < p.length - 1; i++) addSeg(watGrid, p[i], p[i + 1], hw);
  }
  for (const br of REC.b) {
    if (!br.r || !br.r[0]) continue;
    const p = pts2(br.r[0]);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < p.length; i++) {
      if (p[i][0] < x0) x0 = p[i][0]; if (p[i][0] > x1) x1 = p[i][0];
      if (p[i][1] < z0) z0 = p[i][1]; if (p[i][1] > z1) z1 = p[i][1];
    }
    const boxB = [x0, z0, x1, z1];
    for (let gx = Math.floor((x0 - 2) / CELL); gx <= Math.floor((x1 + 2) / CELL); gx++)
      for (let gz = Math.floor((z0 - 2) / CELL); gz <= Math.floor((z1 + 2) / CELL); gz++) {
        const k = gx + ',' + gz; let arr = bldGrid.get(k); if (!arr) { arr = []; bldGrid.set(k, arr); } arr.push(boxB);
      }
  }
  const hitSegGrid = (grid, x, z, pad = 0) => {
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
    for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
      const arr = grid.get((gx + ox) + ',' + (gz + oz));
      if (!arr) continue;
      for (let i = 0; i < arr.length; i++) {
        const s = arr[i], lim = s[4] + pad;
        if (x < Math.min(s[0], s[2]) - lim || x > Math.max(s[0], s[2]) + lim || z < Math.min(s[1], s[3]) - lim || z > Math.max(s[1], s[3]) + lim) continue;
        const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2));
        if (Math.hypot(s[0] + dx * u - x, s[1] + dz * u - z) < lim) return true;
      }
    }
    return false;
  };
  const hitBldBox = (x, z, pad = 1.2) => {
    const arr = bldGrid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL));
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      const b = arr[i];
      if (x >= b[0] - pad && x <= b[2] + pad && z >= b[1] - pad && z <= b[3] + pad) return true;
    }
    return false;
  };
  const isClearSpot = (x, z, roadPad = 2.0, watPad = 2.5, bldPad = 1.6, railPad = 5.5) =>
    !hitSegGrid(gndGrid, x, z, roadPad) && !hitSegGrid(railGrid, x, z, railPad) && !hitSegGrid(watGrid, x, z, watPad) && !hitBldBox(x, z, bldPad);

  /* ==========================================================================
     1. 10 GERBANG TOL DALAM KOTA JASA MARGA (100% TERKUNCI TANGEN RUAS OSM!)
        Lajur 2-bay (r.w=8.0, ln=2): lajur di u = ±2.0 m, pulau di u = -4.0, 0.0, +4.0 m
        Lajur 3-bay (r.w=11.4, ln=3): lajur di u = -3.8, 0, +3.8 m, pulau di u = -5.7, -1.9, +1.9, +5.7 m
     ========================================================================== */
  const GATE_SPECS = [
    { id: 'w480613378', frac: 0.68, bays: 2, name: 'GERBANG TOL TANJUNG DUREN', key: 'gtTanjungDuren' },
    { id: 'w685779893', frac: 0.45, bays: 2, name: 'GERBANG TOL SLIPI 2',       key: 'gtSlipi2' },
    { id: 'w685779280', frac: 0.55, bays: 3, name: 'GERBANG TOL SLIPI 1',       key: 'gtSlipi1' },
    { id: 'w28208457',  frac: 0.50, bays: 2, name: 'GERBANG TOL PEJOMPONGAN',   key: 'gtPejompongan' },
    { id: 'w685784080', frac: 0.50, bays: 2, name: 'GERBANG TOL SENAYAN',       key: 'gtSenayan' },
    { id: 'w685776277', frac: 0.48, bays: 3, name: 'GERBANG TOL SEMANGGI 1',    key: 'gtSemanggi1' },
    { id: 'w28197273',  frac: 0.58, bays: 2, name: 'GERBANG TOL SEMANGGI 2',    key: 'gtSemanggi2' },
    { id: 'w685774244', frac: 0.50, bays: 3, name: 'GERBANG TOL KUNINGAN 1',    key: 'gtKuningan1' },
    { id: 'w688616771', frac: 0.50, bays: 3, name: 'GERBANG TOL KUNINGAN 2',    key: 'gtKuningan2' },
    { id: 'w756763154', frac: 0.50, bays: 3, name: 'GERBANG TOL TEBET',         key: 'gtTebet' },
  ];

  const matSoffitGlow = patch(new THREE.MeshStandardMaterial({
    color: 0xfef5e4, roughness: 0.25, metalness: 0.05, emissive: 0xffe4b0, emissiveIntensity: 0.05
  }), 'kolongSoffitLed', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(1.0, 0.84, 0.56) * (0.06 + 2.65 * smoothstep(0.04, 0.62, uNight));`);
  });
  const matKanstinW = patch(new THREE.MeshStandardMaterial({ color: 0xe6e4de, roughness: 0.72, metalness: 0.04 }), 'kolKanstW');
  const matKanstinB = patch(new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.78, metalness: 0.06 }), 'kolKanstB');

  const builtGates = [];
  for (const sp of GATE_SPECS) {
    const rd = ROADS.find(x => x.r.id === sp.id);
    if (!rd || !rd.pl || rd.pl.L < 16) continue;
    const sPos = rd.pl.L * sp.frac;
    const [gx, gz, tx, tz] = rd.pl.at(sPos);
    const yBase = typeof rd.yfn === 'function' ? rd.yfn(sPos) : (rd.y0 || 0.55);
    /* Sumbu +u = [tz, -tx] (melintang jalan), sumbu +v = [tx, tz] (arah laju kendaraan!).
       Karena Indonesia LHT/RHD, sisi kanan pengemudi berada di -u! */
    const nx = tz, nz = -tx;
    const gAng = Math.atan2(nz, nx);
    const fG = frame(gx, gz, gAng);

    const is3 = sp.bays === 3;
    const islands = is3 ? [-5.7, -1.9, 1.9, 5.7] : [-4.0, 0.0, 4.0];
    const lanes   = is3 ? [-3.8, 0.0, 3.8]       : [-2.0, 2.0];
    const spanW   = is3 ? 13.8 : 10.4;
    const canD    = 8.6;
    const yApron  = yBase + 0.014;

    /* Registrasi pengereman e-Toll ke WORLD_ANCHORS + zona bebas pohon di sekitar kanopi */
    tollGates.push({ rdId: sp.id, s: sPos, x: gx, z: gz, y: yBase, name: sp.name });
    ctx.CUSTOM_NO_TREE_RECTS.push([gx - spanW * 0.65 - 2.5, gx + spanW * 0.65 + 2.5, gz - spanW * 0.65 - 2.5, gz + spanW * 0.65 + 2.5]);
    builtGates.push({ name: sp.name, x: +gx.toFixed(1), z: +gz.toFixed(1), bays: sp.bays });

    /* 1) Pelat perkerasan beton rigid gardu tol & garis henti e-Toll kuning tiap lajur */
    LMK.put(matGtApron, box(fG, 0, 0, yBase, spanW - 1.5, 0.016, 12.6), -1);
    for (const uL of lanes) {
      LMK.put(matJmYellow, box(fG, uL, -1.65, yApron + 0.004, 2.1, 0.014, 0.28), -1);
      LMK.put(matWhiteClean, box(fG, uL, -5.2, yApron + 0.004, 0.30, 0.012, 1.8), -1);
      LMK.put(matWhiteClean, box(fG, uL,  5.2, yApron + 0.004, 0.30, 0.012, 1.8), -1);
    }

    /* 2) Kanopi Jasa Marga 2-tingkat: plafon perak + fascia putih + biru kerajaan + mahkota emas + atap standing-seam */
    LMK.put(matGtSilver,   box(fG, 0, 0, yBase + 5.10, spanW, 0.24, canD), -1);
    LMK.put(matWhiteClean, box(fG, 0, 0, yBase + 5.34, spanW + 0.16, 0.72, canD + 0.18), -1);
    LMK.put(matJmBlue,     box(fG, 0, 0, yBase + 6.06, spanW + 0.42, 0.78, canD + 0.42), -1);
    LMK.put(matJmYellow,   box(fG, 0, 0, yBase + 6.84, spanW + 0.52, 0.28, canD + 0.52), -1);
    LMK.put(matGtSteel,    box(fG, 0, 0, yBase + 7.12, spanW + 0.30, 0.18, canD + 0.30), -1);
    for (let ur = -spanW * 0.44; ur <= spanW * 0.44 + 0.05; ur += 2.0) {
      LMK.put(matGtSilver, box(fG, ur, 0, yBase + 7.30, 0.12, 0.12, canD), -1);
    }
    /* Lampu LED bawah kanopi menerangi seluruh lajur e-Toll saat senja & malam! */
    for (const uL of lanes) {
      LMK.put(lbGlow, box(fG, uL, -1.8, yBase + 5.02, 1.45, 0.08, 0.38), -1);
      LMK.put(lbGlow, box(fG, uL,  1.8, yBase + 5.02, 1.45, 0.08, 0.38), -1);
      /* Indikator panah LED hijau buka di sisi datang (-v) & keluar (+v) */
      LMK.put(matGtGreen, box(fG, uL, -(canD * 0.5 + 0.22), yBase + 5.42, 0.56, 0.42, 0.12), -1);
      LMK.put(matGtGreen, box(fG, uL,  (canD * 0.5 + 0.22), yBase + 5.42, 0.56, 0.42, 0.12), -1);
    }

    /* 3) Papan Identitas Resmi Jasa Marga FrontSide-only di sisi datang (-tx,-tz) & keluar (+tx,+tz) */
    const matSignG = mkGtSignMat(1024, 144, sp.key, (c, w, h) => {
      c.fillStyle = '#163b7a'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#efb218'; c.fillRect(0, h - 14, w, 14);
      drawJmWave(c, 72, h * 0.48, 1.15);
      c.fillStyle = '#ffffff'; c.font = '900 46px "Helvetica Neue", Arial, sans-serif';
      c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText(sp.name, 130, h * 0.46);
      c.fillStyle = '#f4cb58'; c.font = '700 20px "Helvetica Neue", Arial, sans-serif';
      c.fillText('PT JASA MARGA (PERSERO) TBK  ·  GTO NON-TUNAI E-TOLL', 132, h * 0.78);
    }, 0.54);
    const signW = Math.min(spanW - 1.1, 11.8);
    const [sxIn, szIn]   = fG.P(0, -(canD * 0.5 + 0.32));
    const [sxOut, szOut] = fG.P(0,  (canD * 0.5 + 0.32));
    putWorldSign(matSignG, signW, 1.16, 0.18, sxIn,  szIn,  yBase + 6.08, -tx, -tz, -1);
    putWorldSign(matSignG, signW, 1.16, 0.18, sxOut, szOut, yBase + 6.08,  tx,  tz, -1);

    /* 4) Pulau beton chevron + bollard pengaman + kolom baja + Gardu GTO kaca + kios e-Toll + palang terbuka */
    for (let ii = 0; ii < islands.length; ii++) {
      const uI = islands[ii];
      LMK.put(matGtCurb,   box(fG, uI,  0.0,  yApron, 0.96, 0.36, 9.4), -1);
      LMK.put(matGtHazard, box(fG, uI, -5.25, yApron, 0.84, 0.54, 1.20), -1); // moncong datang (-v)
      LMK.put(matGtHazard, box(fG, uI,  5.15, yApron, 0.82, 0.44, 1.05), -1); // ekor keluar (+v)
      for (const vc of [-2.85, 2.85]) {
        LMK.put(matGtSilver, box(fG, uI, vc, yApron + 0.36, 0.36, 4.74, 0.36), -1);
        LMK.put(matGtHazard, box(fG, uI, vc, yApron + 0.36, 0.44, 0.86, 0.44), -1);
      }
      const [bx, bz] = fG.P(uI, -6.05);
      LMK.put(matJmYellow, cyl(bx, bz, yApron, 0.92, 0.095, 0.095, 10), -1);
      LMK.put(matGtSteel,  cyl(bx, bz, yApron + 0.60, 0.15, 0.10, 0.10, 10), -1);

      /* Gardu GTO pada sisi kanan pengemudi (pulau 0..bays-1 untuk setiap lajur di kanan pulau) */
      if (ii < islands.length - 1) {
        LMK.put(matWhiteClean, box(fG, uI, 0.1, yApron + 0.36, 0.90, 0.92, 2.95), -1);
        LMK.put(matJmBlue,     box(fG, uI, 0.1, yApron + 1.12, 0.94, 0.20, 3.00), -1);
        LMK.put(matGtGlass,    box(fG, uI, 0.1, yApron + 1.32, 0.86, 1.24, 2.72), -1);
        LMK.put(matGtSteel,    box(fG, uI, 0.1, yApron + 2.56, 0.98, 0.26, 3.12), -1);
        /* Mesin tap e-Toll menghadap +u (jendela pengemudi di lajur uI + lw/2!) */
        LMK.put(matJmBlue,     box(fG, uI + 0.46, -2.05, yApron + 0.36, 0.24, 1.44, 0.40), -1);
        LMK.put(matJmYellow,   box(fG, uI + 0.46, -2.05, yApron + 1.80, 0.26, 0.20, 0.42), -1);
        LMK.put(matGtGreen,    box(fG, uI + 0.59, -2.05, yApron + 1.05, 0.04, 0.22, 0.22), -1);
        /* Motor & palang pintu GTO terbuka 76° di sisi keluar (+v = +2.15 m) */
        LMK.put(matJmYellow,   box(fG, uI + 0.42,  2.15, yApron + 0.36, 0.30, 0.96, 0.30), -1);
        LMK.put(matJmBlue,     box(fG, uI + 0.42,  2.15, yApron + 1.16, 0.32, 0.16, 0.32), -1);
        const arm = new THREE.BoxGeometry(2.45, 0.09, 0.07);
        arm.translate(1.22, 0, 0);
        arm.rotateZ(1.33);
        arm.rotateY(fG.ry);
        const [apx, apz] = fG.P(uI + 0.46, 2.15);
        arm.translate(apx, yApron + 1.08, apz);
        LMK.put(matGtRed, arm, -1);
      }
    }

    /* 5) Elemen lingkungan pelengkap sisi gerbang: pos operasional Jasa Marga + planter beton & semak (HANYA di sisi luar bebas jalan!) */
    for (const sdSide of [-1, 1]) {
      const uOff = sdSide * (spanW * 0.5 + 3.2);
      const [kx, kz] = fG.P(uOff, 0);
      if (isClearSpot(kx, kz, 2.4, 2.8, 2.0)) {
        LMK.put(matGtApron,    box(fG, uOff, 0, yBase - 0.10, 4.6, 0.22, 6.4), -1);
        LMK.put(matWhiteClean, box(fG, uOff, 0, yBase + 0.12, 3.4, 2.75, 4.2), -1);
        LMK.put(matJmBlue,     box(fG, uOff, 0, yBase + 2.55, 3.55, 0.36, 4.35), -1);
        LMK.put(matJmYellow,   box(fG, uOff, 0, yBase + 2.91, 3.60, 0.14, 4.40), -1);
        LMK.put(matGtGlass,    box(fG, uOff - sdSide * 1.72, 0, yBase + 1.15, 0.06, 1.10, 2.4), -1);
        /* Pot planter beton & semak pengisi sudut gerbang tol */
        for (const vP of [-4.2, 4.2]) {
          const [px, pz] = fG.P(uOff, vP);
          if (isClearSpot(px, pz, 1.5, 2.0, 1.2)) {
            LMK.put(matAndesite, box(fG, uOff, vP, yBase - 0.05, 2.4, 0.52, 1.6), -1);
            window.__EXTRA_SHRUBS.push([px, yBase + 0.45, pz, gAng, 1.35, 0.95, 1.15, 0.24, 0.52, 0.22]);
          }
        }
        break;
      }
    }
  }

  /* ==========================================================================
     2. ARSITEKTUR RUANG 3D KOLONG TOL (PIER CHEVRON PLINTH, SOFFIT LED,
        RAMBU BATAS TINGGI 4.2 M, & TAMAN KOLONG TOL DI SELURUH KORIDOR TOL!)
     ========================================================================== */
  /* A) Upgrade seluruh pilar tol/flyover dengan plinth pengaman chevron + sabuk identitas pilar! */
  const matPierBand = patch(new THREE.MeshStandardMaterial({ color: 0x1d3f7a, roughness: 0.44, metalness: 0.18 }), 'kolPierBand');
  let pierUpgrades = 0;
  for (let i = 0; i < PIERS.length; i++) {
    const [px, pz, ang, h, hw] = PIERS[i];
    if (h < 4.2 || h > 24) continue;
    /* Lewati pilar di atas air kali, koridor rel KRL, atau mepet aspal jalan (extra defense-in-depth!) */
  if (hitSegGrid(watGrid, px, pz, 1.2) || hitSegGrid(railGrid, px, pz, 1.8) || hitSegGrid(gndGrid, px, pz, 1.45) || hitBldBox(px, pz, 1.0)) continue;
    const fP = frame(px, pz, -ang);
    const pw = Math.max(1.25, Math.min(2.2, hw * 0.36));
    /* Plinth pelindung tabrakan + pita chevron kuning-hitam dasar pilar */
    LMK.put(matGtCurb,   box(fP, 0, 0, 0.14, pw + 0.34, 0.46, pw + 0.34), -1);
    LMK.put(matGtHazard, box(fP, 0, 0, 0.60, pw + 0.22, 0.62, pw + 0.22), -1);
    /* Sabuk identitas arsitektural biru-emas + lampu dinding pilar untuk malam hari */
    if (h >= 5.2) {
      LMK.put(matPierBand, box(fP, 0, 0, h * 0.58, pw + 0.22, 0.46, pw + 0.22), -1);
      LMK.put(matJmYellow, box(fP, 0, 0, h * 0.58 + 0.46, pw + 0.24, 0.14, pw + 0.24), -1);
      if ((i & 1) === 0) {
        LMK.put(matSoffitGlow, box(fP, 0, (pw * 0.5 + 0.14), h * 0.46, 0.58, 0.14, 0.16), -1);
        LMK.put(matSoffitGlow, box(fP, 0, -(pw * 0.5 + 0.14), h * 0.46, 0.58, 0.14, 0.16), -1);
      }
    }
    pierUpgrades++;
  }

  /* B) Lampu LED Soffit Bawah Dek + Rambu Batas Tinggi 4.2 M + Taman Kolong Tol di ruang bawah flyover/tol! */
  const matClearSign = mkGtSignMat(512, 160, 'kolongClearance42', (c, w, h) => {
    /* Pita chevron kuning-hitam + kotak putih BATAS TINGGI 4.2 M khas kolong tol Jakarta */
    c.fillStyle = '#eab308'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#181a1f';
    for (let x = -h; x < w + h; x += 48) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 22, 0); c.lineTo(x - 18, h); c.lineTo(x - 40, h); c.closePath(); c.fill();
    }
    c.fillStyle = '#ffffff'; c.fillRect(92, 16, w - 184, h - 32);
    c.strokeStyle = '#c81e1e'; c.lineWidth = 10; c.strokeRect(98, 22, w - 196, h - 44);
    c.fillStyle = '#14171c'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 28px "Helvetica Neue", Arial, sans-serif';
    c.fillText('BATAS TINGGI', w * 0.5, h * 0.36);
    c.fillStyle = '#c81e1e'; c.font = '900 54px "Helvetica Neue", Arial, sans-serif';
    c.fillText('4.2 M', w * 0.5, h * 0.69);
  }, 0.32);

  const usedKolongCells = new Set();
  const usedSignCells = new Set();
  let nSoffitLamps = 0, nClearSigns = 0, nTamanKolong = 0;

  for (let fi = 0; fi < FLY_DECKS.length; fi++) {
    const fd = FLY_DECKS[fi];
    if (!fd || !fd.pl || fd.pl.L < 22) continue;
    const rdObj = ROADS.find(x => x.r.id === fd.id);
    if (rdObj && rdObj.r.bk === 'tol_merak') continue; // Tol Jakarta–Merak adalah tanggul beton solid, bukan flyover berkolong!
    const cls = rdObj ? (rdObj.r.c || '') : '';
    const isTolOrMajor = /^(motorway|trunk|primary|busway)/.test(cls);
    if (!isTolOrMajor) continue;

    /* 1) Lampu LED soffit bawah box-girder (tiap 24 m pada dek tinggi >= 5.2 m) + Taman Kolong & Pulau Ramp Flyover (y >= 2.8 m!) */
    for (let s = 14; s < fd.pl.L - 10; s += 20) {
      const yDeck = fd.yfn ? fd.yfn(s) : 6.5;
      if (yDeck < 2.8 || yDeck > 18.5) continue;
      const [dx, dz, tx, tz] = fd.pl.at(s);
      if (yDeck >= 5.2) {
        const ySof = yDeck - 1.24;
        const fS = frame(dx, dz, Math.atan2(tz, tx));
        LMK.put(matGtSteel,    box(fS, 0, 0, ySof - 0.06, 1.85, 0.08, 0.52), -1);
        LMK.put(matSoffitGlow, box(fS, 0, 0, ySof - 0.11, 1.62, 0.06, 0.34), -1);
        nSoffitLamps++;
      }

      /* 2) Rambu Batas Tinggi 4.2 M saat dek layang melintasi jalan raya bawah (dedup 42 m, NOL di atas rel KRL & NOL terjepit celah jembatan kembar!) */
      if (yDeck >= 5.5 && yDeck <= 12.2 && hitSegGrid(gndGrid, dx, dz, 0.5) && !hitSegGrid(railGrid, dx, dz, 3.5)) {
        const sk = Math.floor(dx / 42) + ',' + Math.floor(dz / 42);
        if (!usedSignCells.has(sk)) {
          usedSignCells.add(sk);
          const nx = tz, nz = -tx;
          const offSide = fd.hw + 0.36;
          const hitsSiblingDeck = (px, pz) => {
            for (let fj = 0; fj < FLY_DECKS.length; fj++) {
              if (fj === fi) continue;
              const o = FLY_DECKS[fj];
              if (!o || !o.pl?.p || o.pl.p.length < 2) continue;
              const pad = (o.hw || 4.5) + 2.4;
              const p = o.pl.p;
              for (let k = 0; k < p.length - 1; k++) {
                const ax = p[k][0], az = p[k][1], bx = p[k + 1][0], bz = p[k + 1][1];
                if (px < Math.min(ax, bx) - pad || px > Math.max(ax, bx) + pad || pz < Math.min(az, bz) - pad || pz > Math.max(az, bz) + pad) continue;
                const ddx = bx - ax, ddz = bz - az, l2 = ddx * ddx + ddz * ddz || 1;
                const u = Math.max(0, Math.min(1, ((px - ax) * ddx + (pz - az) * ddz) / l2));
                if (Math.hypot(ax + ddx * u - px, az + ddz * u - pz) < pad) {
                  const yO = o.yfn ? o.yfn(o.pl.c[k] + (o.pl.c[k + 1] - o.pl.c[k]) * u) : 6.5;
                  if (Math.abs(yO - yDeck) < 3.4) return true;
                }
              }
            }
            return false;
          };
          for (const sg of [1, -1]) {
            const chkX = dx + sg * nx * (fd.hw + 1.4), chkZ = dz + sg * nz * (fd.hw + 1.4);
            if (hitsSiblingDeck(chkX, chkZ)) continue;
            putWorldSign(matClearSign, 4.6, 1.12, 0.14, dx + sg * nx * offSide, dz + sg * nz * offSide, yDeck - 0.62, sg * nx, sg * nz, -1);
            nClearSigns++;
          }
        }
      }

      /* 3) Taman Kolong Tol / Flyover 3D — strictly confined to motorway/trunk viaducts and NEVER on rail tracks or narrow urban primary flyover ramps! */
      const isHighwayViaduct = /^(motorway|trunk)/.test(cls);
      if (!isHighwayViaduct) continue;
      const latCandidates = [0, 6.2, -6.2];
      const nxK = tz, nzK = -tx;
      for (const latOff of latCandidates) {
        if (latOff === 0 && yDeck < 5.0) continue;
        if (latOff !== 0 && yDeck < 4.2) continue;
        const kx = dx + nxK * latOff, kz = dz + nzK * latOff;
        if (!isClearSpot(kx, kz, 2.4, 3.0, 2.0, 6.5)) continue;
        if (!isClearSpot(kx + tx * 6.0, kz + tz * 6.0, 1.8, 2.4, 1.6, 6.5) || !isClearSpot(kx - tx * 6.0, kz - tz * 6.0, 1.8, 2.4, 1.6, 6.5)) continue;
        const tk = Math.floor(kx / 20) + ',' + Math.floor(kz / 20);
        if (usedKolongCells.has(tk)) continue;
        usedKolongCells.add(tk);
        const angT = Math.atan2(tz, tx);
        const fT = frame(kx, kz, angT);
        const padL = latOff === 0 ? 12.8 : 11.4, padW = Math.min(4.4, Math.max(2.5, fd.hw * 0.68));
        /* Pelat trotoar andesit median + kanstin hitam-putih Jakarta di kedua tepi */
        LMK.put(matAndesite, box(fT, 0, 0, 0.18, padL, 0.14, padW), -1);
        for (let ku = -padL * 0.44; ku <= padL * 0.44; ku += 1.6) {
          const kMat = (Math.round(ku) & 1) ? matKanstinW : matKanstinB;
          LMK.put(kMat, box(fT, ku,  padW * 0.5 - 0.10, 0.24, 1.52, 0.18, 0.20), -1);
          LMK.put(kMat, box(fT, ku, -padW * 0.5 + 0.10, 0.24, 1.52, 0.18, 0.20), -1);
        }
        /* Pot planter beton bertingkat + semak botani hidup wind-animated (ZERO primitive IcosahedronGeometry flower balls!) */
        LMK.put(matGtCurb, box(fT, 0, 0, 0.30, padL - 3.6, 0.46, padW - 0.85), -1);
        for (const uSh of [-3.2, 0, 3.2]) {
          const [sx, sz] = fT.P(uSh, 0);
          const isBloom = ((nTamanKolong + Math.round(uSh)) & 1) === 1;
          window.__EXTRA_SHRUBS.push([
            sx, 0.74, sz, angT + uSh * 0.2, 1.38, 1.02, 1.24,
            isBloom ? 0.82 : 0.18, isBloom ? 0.24 : 0.50, isBloom ? 0.46 : 0.20,
            isBloom ? 'shrubBloom' : 'shrub'
          ]);
        }
        /* Bollard pengaman kuning-hitam di kedua ujung pulau taman kolong */
        for (const uEnd of [-padL * 0.5 - 0.55, padL * 0.5 + 0.55]) {
          const [bx, bz] = fT.P(uEnd, 0);
          LMK.put(matJmYellow, cyl(bx, bz, 0.20, 0.82, 0.09, 0.09, 8), -1);
          LMK.put(matGtSteel,  cyl(bx, bz, 0.72, 0.14, 0.095, 0.095, 8), -1);
        }
        if (yDeck >= 5.2 && isClearSpot(kx, kz, 4.8, 3.5, 2.5, 6.5)) {
          const [bx1, bz1] = fT.P(-padL * 0.38, padW * 0.26);
          LMK.put(matGtSteel, box(fT, -padL * 0.38, padW * 0.26, 0.32, 1.85, 0.40, 0.48), -1);
          LMK.put(woodLM,     box(fT, -padL * 0.38, padW * 0.26, 0.72, 1.92, 0.08, 0.52), -1);
          if (waSeats) waSeats.push({ x: bx1, z: bz1, dir: angT + Math.PI * 0.5, y: 0.76 });
          kolongGreenSpots.push([kx, kz]);
        }
        nTamanKolong++;
      }
    }
  }

  ctx.KOLONG_GREEN_SPOTS = kolongGreenSpots;
  window.__kolongAudit = {
    gatesTotal: tollGates.length,
    gatesBuilt: builtGates,
    pierUpgrades,
    nSoffitLamps,
    nClearSigns,
    nTamanKolong
  };
}
