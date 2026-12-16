import { parkVehicle } from '../../sim/parked-cars.js';
import * as THREE from 'three';
import { civicKit } from './civic-kit.js';
import { roofGear } from './roof-gear.js';
import { flowerKit } from './street-lots.js';
import { tubeBetween } from '../arch/tectonic-kernel.js';
import { buildPusenlis, buildTubunOffice } from './pusenlis-ks-tubun.js';
import { put3DText } from './text-3d.js';
import { mkOfficialLogoMat, mountLogoOnFrame } from './official-logos.js';
import { TEXTILE_ID, BATIK_GALLERY_ID, buildTextileMuseum, buildBatikGallery } from './museum-tekstil.js';
import { initTanahAbangCore } from './tanah-abang-core.js';
import { initTanahAbangDistrict } from './tanah-abang-district.js';
import { buildRusunKSTubun, initRusunKSTubunParcel, buildTubunTaxBlock, buildTubunSchool } from './ks-tubun-neighbors.js';

export function initTanahAbangSlipi(ctx) {
  const { frame, hip, tris, quad, offR, safeInset, hollowParapet, polyLimasan, dominantWallAngle } = ctx.LK;
  const { REC, pts2 } = ctx;
  const {
    LMK, OCC, WORLD_ANCHORS, addDet, archGlassPBR, archSolidPBR, box, cyl, edges, ext, goldM, lbGlow, matAndesite, matAplGlass, matBpGrn, matBrassPBR, matCoolGrey, matCourtBlue, matCourtGreen, matCyanGlass, matDarkCharc, matLeafD, matLeafL, matMaroon, matPullmanTeal, matSohoBladeGlass, matTerra, matWhiteClean, mkArchSign, placeSignOnEdge, putArchSign, scene, spbuBlu, spbuRed, spbuYel, spireM, stoneLM, tileM, w1Bronze, w1Champ, w1Green, w1PO, w1Pool, w1SkyGlass, woodLM
  } = ctx;

  /* ---- Material PBR foto-referensi khusus koridor Tanah Abang – Petamburan – Bhayangkara – RS Pelni – Pejompongan – Slipi ---- */
  const matTaCream      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe8ddc6, roughness: 0.56, metalness: 0.04 }), 'taCream',      { scale: 0.36, wetK: 0.22 });
  const matTaLime       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6ea832, roughness: 0.52, metalness: 0.06 }), 'taLime',       { scale: 0.44, wetK: 0.22 });
  const matTaOrange     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe66c1f, roughness: 0.44, metalness: 0.06 }), 'taOrange',     { scale: 0.46, wetK: 0.20 });
  const matTaDarkBronze = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b3129, roughness: 0.42, metalness: 0.34 }), 'taBronze',     { scale: 0.42, wetK: 0.18 });
  const matRusunCoral   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdf827c, roughness: 0.58, metalness: 0.03 }), 'rusunCoral',   { scale: 0.40, wetK: 0.22 });
  const matRusunMint    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x74bca2, roughness: 0.58, metalness: 0.03 }), 'rusunMint',    { scale: 0.40, wetK: 0.22 });
  const matRusunYel     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe5be4e, roughness: 0.56, metalness: 0.03 }), 'rusunYel',     { scale: 0.40, wetK: 0.22 });
  const matRusunBlue    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x79b4e0, roughness: 0.58, metalness: 0.03 }), 'rusunBlue',    { scale: 0.40, wetK: 0.22 });
  const matRoofBlue     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3f6fa3, roughness: 0.42, metalness: 0.46 }), 'taRoofBlue',   { scale: 0.44, wetK: 0.18 });

  const matVerandaBlu   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x617a8c, roughness: 0.54, metalness: 0.24 }), 'verandaBlu',   { scale: 0.48, wetK: 0.22 });
  const matShutterTeal  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e5c5a, roughness: 0.60, metalness: 0.06 }), 'shutterTeal',  { scale: 0.48, wetK: 0.24 });
  const matBlackMarble  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1a1c21, roughness: 0.18, metalness: 0.22 }), 'blackMarble',  { scale: 0.30, wetK: 0.12, floodK: 1.05 });
  const matPolriNavy    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x172b4d, roughness: 0.46, metalness: 0.14 }), 'polriNavy',    { scale: 0.42, wetK: 0.20 });
  const matAluSilver    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcbd1d8, roughness: 0.30, metalness: 0.62 }), 'aluSilver',    { scale: 0.40, wetK: 0.16 });
  const matHarkitTeal   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x127a72, roughness: 0.07, metalness: 0.14, ...w1PO }), 'harkitTeal', { floorH: 3.8, bayW: 2.2, envBoost: 1.75, nightLit: 1.05 });
  const matPeninPeach   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdfb99c, roughness: 0.50, metalness: 0.06 }), 'peninPeach',   { scale: 0.36, wetK: 0.22 });
  const matW77DarkG     = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x153545, roughness: 0.07, metalness: 0.16, ...w1PO }), 'w77DarkG',   { floorH: 3.8, bayW: 2.3, envBoost: 1.80, nightLit: 1.15 });
  const matW77Turq      = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1d8aa3, roughness: 0.06, metalness: 0.14, ...w1PO }), 'w77Turq',    { floorH: 3.8, bayW: 2.2, envBoost: 1.85, nightLit: 1.10 });
  const matCemLawn      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.88, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2 }), 'cemLawn', { scale: 0.60, wetK: 0.24 });
  const matParadeTurf   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x337039, roughness: 0.84, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2 }), 'paradeTurf', { scale: 0.55, wetK: 0.22 });
  const matWaterBasin   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x1896a8, roughness: 0.06, metalness: 0.12 }), 'waterBasin', { floorH: 10.0, bayW: 10.0, envBoost: 1.55, nightLit: 0.12 });

  const waSeats = WORLD_ANCHORS ? WORLD_ANCHORS.seats : null;
  const pushOccRect = (cx, cz, hw, hd) => {
    OCC.push([[cx - hw, cz - hd], [cx + hw, cz - hd], [cx + hw, cz + hd], [cx - hw, cz + hd]]);
  };
  const fitFont = (c, text, maxW, maxPx, minPx = 20) => {
    let sz = maxPx;
    while (sz > minPx) {
      c.font = `bold ${sz}px sans-serif`;
      if (c.measureText(text).width <= maxW) break;
      sz -= 2;
    }
    return sz;
  };
  const makeLabelSign = (key, title, sub, bg, fg, accent = null, wPx = 1024, hPx = 224) =>
    mkArchSign(wPx, hPx, key, (c, w, h) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      if (accent) { c.fillStyle = accent; c.fillRect(0, h - 22, w, 22); }
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      fitFont(c, title, w - 64, sub ? 66 : 82, 24);
      c.fillText(title, w * 0.5, sub ? h * 0.40 : h * 0.52);
      if (sub) {
        fitFont(c, sub, w - 72, 34, 18);
        c.globalAlpha = 0.88;
        c.fillText(sub, w * 0.5, h * 0.74);
        c.globalAlpha = 1;
      }
    }, 'vec3(1.0, 0.97, 0.90)', 1.35);

  const longestEdges = (ring, minL = 12) => edges(ring, minL).sort((a, b) => b.l - a.l);

  /* ============================================================================
     1. PASAR TANAH ABANG SUPER-COMPLEX (BLOK A, BLOK B, BLOK C, BLOK F, PGMTA,
        MASJID AL-MA'MUR, SKYBRIDGES, UNDERPASS TANAH ABANG & DISTRICT CONTEXT)
     ============================================================================ */
  initTanahAbangCore(ctx, {
    matTaCream, matTaOrange, matTaDarkBronze, matRusunCoral, matBlackMarble,
    matAluSilver, matHarkitTeal, matPeninPeach, matCemLawn, matWaterBasin,
    makeLabelSign, longestEdges, pushOccRect,
  });
  initTanahAbangDistrict(ctx, {
    matTaCream, matTaLime, matTaOrange, matTaDarkBronze, matRusunCoral,
    matRusunMint, matRusunBlue, matBlackMarble, matAluSilver,
    matHarkitTeal, matPeninPeach, matCemLawn, matWaterBasin, matCourtBlue,
    matCourtGreen, makeLabelSign, longestEdges,
  });

  /* Pasar Tanah Abang Blok G (w155110267, 19 m — 1:1 foto pasar_ta_blok_g.jpg: pilar oranye, spandrel biru kobalt, pita kuning, pagar perimeter hijau + fifth-facade articulated roof deck!) */
  addDet('w155110267', ({ r, fid, ring, scaleR, cx, cz, o }) => {
    const H = r.h;
    LMK.put(matAndesite, ext([scaleR(ring, 1.008)], 0, 1.2), fid);
    LMK.put(matTaCream,  ext([scaleR(ring, 0.988)], 1.2, H - 0.6), fid);
    /* Pita lantai kuning cerah bawah + spandrel biru kobalt atas + atap berparapet, skylight ber-mullion, rusuk atap & MEP tersaring! */
    LMK.put(spbuYel,     ext([scaleR(ring, 1.010)], 4.8, 6.2), fid);
    LMK.put(spbuYel,     ext([scaleR(ring, 1.010)], 9.6, 11.0), fid);
    LMK.put(spbuBlu,     ext([scaleR(ring, 1.014)], 14.4, H - 0.5), fid);
    LMK.put(matCoolGrey, ext([scaleR(ring, 0.996)], H - 0.5, H + 0.35), fid);
    LMK.put(matAndesite, ext([scaleR(ring, 0.960)], H + 0.35, H + 0.62), fid);
    LMK.put(matDarkCharc, ext([scaleR(ring, 0.48)], H + 0.35, H + 1.05), fid);
    LMK.put(w1SkyGlass,  ext([scaleR(ring, 0.44)], H + 1.05, H + 2.15), fid);
    LMK.put(matDarkCharc, ext([scaleR(ring, 0.28)], H + 2.15, H + 2.75), fid);
    LMK.put(matAluSilver, ext([scaleR(ring, 0.24)], H + 2.75, H + 3.05), fid);
    /* Fifth-facade standing-seam roof deck ribs, skylight mullion ribs, and twin screened rooftop HVAC chiller yards */
    const fRoofG = frame(cx, cz, o.a);
    const gLen = Math.max(24, (o.u1 - o.u0) * 0.72), gWid = Math.max(16, (o.v1 - o.v0) * 0.68);
    for (let ru = -gLen * 0.46; ru <= gLen * 0.46; ru += 5.2) {
      LMK.put(matCoolGrey, box(fRoofG, ru, 0, H + 0.62, 0.24, 0.24, gWid), fid);
    }
    for (const sgn of [-1, 1]) {
      LMK.put(matDarkCharc, box(fRoofG, sgn * gLen * 0.34, 0, H + 0.62, 11.5, 1.85, 8.6), fid);
      LMK.put(matAluSilver, box(fRoofG, sgn * gLen * 0.34, -2.1, H + 0.75, 8.8, 1.45, 2.8), fid);
      LMK.put(matAluSilver, box(fRoofG, sgn * gLen * 0.34,  2.1, H + 0.75, 8.8, 1.45, 2.8), fid);
    }
    /* Deretan pilar vertikal oranye-jeruk menonjol + pagar atap hijau HANYA di tepi perimeter khas Blok G */
    const es = longestEdges(ring, 14);
    for (const e of es.slice(0, 4)) {
      LMK.put(matBpGrn, box(e.fr, e.l * 0.5, -0.25, H + 0.35, e.l + 0.6, 0.78, 0.42), fid);
      for (let s = 3.5; s < e.l - 2.5; s += 6.2) {
        LMK.put(matTaOrange, box(e.fr, s, -0.52, 1.2, 0.92, H - 1.2, 0.84), fid);
        LMK.put(w1SkyGlass,  box(e.fr, s + 3.1, -0.18, 6.5, 4.4, 2.8, 0.25), fid);
        LMK.put(w1SkyGlass,  box(e.fr, s + 3.1, -0.18, 11.3, 4.4, 2.8, 0.25), fid);
      }
    }
    if (es[0]) {
      const gSign = makeLabelSign('blokGSign', 'PASAR TANAH ABANG · BLOK G', 'PERUMDA PASAR JAYA', '#184e9e', '#ffffff', '#e66c1f');
      for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 1.8, 22, 3.0, gSign, 1.2);
    }
  });

  /* Kota Bambu Selatan: cross-lane landmarks have independent atlas ownership. */
  const tubunColor = (hex, key, roughness=.58)=>archSolidPBR(new THREE.MeshStandardMaterial({color:hex,roughness,metalness:.025}),key,{scale:.41,wetK:.23});
  const tubun = {
    body:tubunColor(0xa7adb0,'tubunConcrete'), deck:tubunColor(0xb9b6aa,'tubunDeck',.81),
    plinth:tubunColor(0x515757,'tubunPlinth'), trim:matWhiteClean, metal:matAluSilver,
    panel:tubunColor(0x858d8d,'tubunPanel'), mint:matRusunMint, coral:matRusunCoral, orange:matTaOrange,
    dark:matDarkCharc, glass:w1SkyGlass, blueRoof:matRoofBlue, paver:stoneLM, roofTerra:matTerra,
    courtRed:tubunColor(0x9b4a4b,'tubunCourtRed',.89), courtBlue:matCourtBlue, courtEdge:matCoolGrey,
  };
  addDet('w505444563', b=>{
    buildRusunKSTubun(ctx,b,tubun);
    initRusunKSTubunParcel(ctx,b.ring);
  });
  addDet('w121706041', b=>buildTubunTaxBlock(ctx,b,{...tubun,body:matTaCream}));
  addDet('w505471949', b=>buildTubunTaxBlock(ctx,b,tubun,true));
  addDet('w495395064', b=>buildTubunSchool(ctx,b,{...tubun,body:matTaCream}));

  // 3. Museum Tekstil heritage villa, grounds and detached east Batik gallery.
  const museumMats = {
    white:matWhiteClean, lime:matTaCream, grey:matVerandaBlu, stone:matAndesite,
    tile:matTerra, dark:matDarkCharc, teal:matShutterTeal, lawn:matCemLawn,
  };
  addDet(TEXTILE_ID, site=>buildTextileMuseum(ctx,site,museumMats));
  addDet(BATIK_GALLERY_ID, site=>buildBatikGallery(ctx,site,museumMats));

  /* ============================================================================
     4. TPU PETAMBURAN & MAUSOLEUM O.G. KHOUW (x = -2625..-2475, z = 1600..1876)
        1:1 foto mausoleum_og_khouw.jpg: rotunda marmer hitam Italia oktagonal, 8 pasang kolom Korintia,
        pintu kisi kuningan emas, kubah Art Deco bertingkat, patung malaikat marmer putih, & petak makam rindang!
     ============================================================================ */
  {
    /* TPU Petamburan is NOT a lawn park (Google Maps Satellite 2026, sat_tpu_pam_overview / sat_pam_ipa_zoom):
       one continuous burial ground from the Sudin Pertamanan office (z≈1595) down to the stream at z≈1985,
       bounded by Jl. KS Tubun (NW), Jl. Petamburan VI kampung (W), Jl. Taman Petamburan kampung (E).
       Bare packed soil between thousands of tightly packed tiled graves under a closed canopy of old shade trees,
       cut by the OSM service aisles (w766002588 / w766002591 / w1487703586 / w766002607 ...). */
    const TPU_POLY = [[-2645, 1600], [-2612, 1597], [-2475, 1598], [-2472, 1984], [-2640, 1984], [-2646, 1700]];
    const inTpu = (x, z) => ptInPolyTpu(TPU_POLY, x, z);
    function ptInPolyTpu(poly, px, pz) {
      let ins = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
        if (((zi > pz) !== (zj > pz)) && (px < (xj - xi) * (pz - zi) / ((zj - zi) || 1e-9) + xi)) ins = !ins;
      }
      return ins;
    }
    const tpuHash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
    const matCemSoil = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7a6a52, roughness: 0.94, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2 }), 'tpuSoil', { scale: 0.62, wetK: 0.30 });
    LMK.put(matCemSoil, ext([TPU_POLY], 0.02, 0.09), -1);

    /* 1) Closed canopy of old cemetery shade trees in irregular clumps (the dark masses on the satellite), real Stage-1 trees */
    const tpuTreeSp = ['trembesi', 'mahoni', 'beringin', 'ketapang', 'mahoni', 'flamboyan', 'trembesi', 'ketapang'];
    const tpuTrees = [];
    for (let gz = 1606; gz <= 1978; gz += 7.5) {
      for (let gx = -2640; gx <= -2476; gx += 7.5) {
        const jx = gx + (tpuHash(gx, gz) - 0.5) * 5.2, jz = gz + (tpuHash(gz, gx) - 0.5) * 5.2;
        if (!inTpu(jx, jz)) continue;
        /* clumpy distribution: dense groves with clearings, matching the satellite's dark tree masses */
        const clump = 0.5 + 0.5 * Math.sin(jx * 0.045 + 1.3) * Math.cos(jz * 0.038 - 0.6);
        if (tpuHash(jx * 1.7, jz * 0.9) > clump * 0.95) continue;
        if (Math.hypot(jx + 2521, jz - 1692) < 17) continue;
        if (ctx.roadNear?.(jx, jz, -1, 1.1) || ctx.inBld?.(jx, jz, 2.0)) continue;
        tpuTrees.push([jx, jz]);
        (ctx.state.EXTRA_TREES ||= []).push([jx, jz, tpuTreeSp[(tpuTrees.length * 7) % tpuTreeSp.length], 0.86 + tpuHash(jz, jx) * 0.28, 0.5, 2]);
      }
    }

    /* 2) Thousands of tightly packed graves (instanced: 3 draw calls total), aisles & trunks kept clear.
          Jakarta TPU grave grammar: low tiled/plastered slab (white, cream, sea-green, sky-blue, pink, grey ceramic) +
          upright nisan at the head, with occasional wide Tionghoa bong mounds (heritage Chinese section near the mausoleum). */
    const slabItems = [], nisanItems = [], bongItems = [];
    const tileCols = [[0.93, 0.92, 0.88], [0.86, 0.83, 0.74], [0.55, 0.74, 0.66], [0.62, 0.76, 0.86], [0.86, 0.68, 0.70], [0.62, 0.62, 0.62], [0.90, 0.90, 0.90], [0.48, 0.46, 0.44]];
    for (let gz = 1604; gz <= 1980; gz += 2.9) {
      for (let gx = -2642; gx <= -2474; gx += 1.75) {
        const ox = gx + (tpuHash(gx, gz) - 0.5) * 0.35, oz = gz + (tpuHash(gz, gx) - 0.5) * 0.45;
        if (!inTpu(ox, oz)) continue;
        if (tpuHash(ox * 3.1, oz * 1.3) > 0.82) continue;
        if (Math.hypot(ox + 2521, oz - 1692) < 16.5) continue;
        if (ctx.roadNear?.(ox, oz, -1, 0.55) || ctx.inBld?.(ox, oz, 0.6)) continue;
        let nearTrunk = false;
        for (let t = 0; t < tpuTrees.length; t++) { if (Math.abs(tpuTrees[t][0] - ox) < 1.3 && Math.abs(tpuTrees[t][1] - oz) < 1.3) { nearTrunk = true; break; } }
        if (nearTrunk) continue;
        const yaw = (tpuHash(ox, oz * 2.0) - 0.5) * 0.06;
        const isBong = (ox > -2560 && ox < -2480 && oz > 1660 && oz < 1760) && tpuHash(oz, ox * 2.3) > 0.72;
        if (isBong) {
          bongItems.push([ox, 0.06, oz, yaw, 2.1, 0.75, 2.5, 0.58, 0.57, 0.55]);
          continue;
        }
        const c = tileCols[Math.floor(tpuHash(ox * 0.7, oz * 3.3) * tileCols.length)];
        slabItems.push([ox, 0.06, oz, yaw, 0.95, 0.30 + tpuHash(oz, ox) * 0.22, 2.05, c[0], c[1], c[2]]);
        nisanItems.push([ox, 0.06, oz - 0.82, yaw, 0.55, 0.55 + tpuHash(ox, oz) * 0.35, 0.12, c[0] * 0.92, c[1] * 0.92, c[2] * 0.92]);
      }
    }
    const matGraveTile = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.02 }), 'tpuTile', { scale: 0.30, wetK: 0.28 });
    const gSlab = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const gBong = new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, false, 0, Math.PI).rotateZ(Math.PI * 0.5).rotateY(Math.PI * 0.5).translate(0, 0, 0);
    const spawnTpuInst = (geom, items) => {
      if (!items.length) return;
      geom.computeBoundingSphere();
      const im = new THREE.InstancedMesh(geom, matGraveTile, items.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c3 = new THREE.Color();
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        p.set(it[0], it[1], it[2]); q.setFromAxisAngle(up, it[3]); s.set(it[4], it[5], it[6]);
        im.setMatrixAt(i, m4.compose(p, q, s));
        im.setColorAt(i, c3.setRGB(it[7], it[8], it[9]));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = true;
      im.matrixAutoUpdate = false; im.updateMatrix(); im.computeBoundingSphere();
      if (ctx.MODS) {
        const bs = im.boundingSphere;
        im.visible = false;
        im.userData = { minZ: 0.60, c: [bs.center.x, bs.center.z], cell: Math.max(840, bs.radius * 1.8), unit: 'tpuPetamburan', cast: false, castZ: 0.95 };
        ctx.MODS.push(im);
      }
      scene.add(im);
    };
    spawnTpuInst(gSlab, slabItems);
    spawnTpuInst(gSlab.clone(), nisanItems);
    spawnTpuInst(gBong, bongItems);

    /* 3) Perimeter: cream plastered boundary wall on the kampung sides (sv_tpu_east_taman_petamburan.png),
          white low wall + black iron railing + dark stone piers along Jl. KS Tubun (sv_tpu_gate_kstubun.png). */
    const matWallCream = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe4dccb, roughness: 0.82, metalness: 0.0 }), 'tpuWall', { scale: 0.44, wetK: 0.30 });
    const runWall = (a, b, kind) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      const f = frame(a[0], a[1], Math.atan2(dz, dx));
      const n = Math.max(1, Math.round(L / 4.0));
      for (let k = 0; k < n; k++) {
        const u0 = (k / n) * L, u1 = ((k + 1) / n) * L, um = (u0 + u1) * 0.5;
        const [mx0, mz0] = f.P(um, 0);
        if (ctx.roadNear?.(mx0, mz0, -1, 0.3)) continue;
        if (kind === 'kampung') {
          LMK.put(matWallCream, box(f, um, 0, -0.15, u1 - u0 + 0.02, 2.35, 0.22), -1);
        } else {
          LMK.put(matWhiteClean, box(f, um, 0, -0.15, u1 - u0 + 0.02, 0.85, 0.30), -1);
          LMK.put(matDarkCharc,  box(f, um, 0, 0.70, u1 - u0 - 0.4, 1.20, 0.05), -1);
          LMK.put(matDarkCharc,  box(f, u0, 0, -0.15, 0.48, 1.95, 0.48), -1);
          LMK.put(matWhiteClean, box(f, u0, 0, 1.80, 0.56, 0.12, 0.56), -1);
        }
      }
    };
    runWall([-2475, 1600], [-2472, 1982], 'kampung');
    runWall([-2472, 1983], [-2640, 1983], 'kampung');
    runWall([-2641, 1983], [-2646, 1705], 'kampung');
    runWall([-2662, 1640], [-2645, 1601], 'street');
    runWall([-2645, 1600], [-2600, 1597], 'street');

    /* 4) West gate off Jl. KS Tubun on the OSM aisle w766002581 (z≈1658): gapura with 3D lettering, pos jaga,
          flower vendors (kios bunga tabur & air mawar) that line every Jakarta TPU entrance, & parked motorbikes. */
    {
      const gx = -2668, gz = 1659.5, ga = Math.atan2(1660 - 1657, -2587 + 2683);
      const fg = frame(gx, gz, ga);
      for (const sd of [-1, 1]) {
        LMK.put(matAndesite,   box(fg, 0, sd * 3.6, -0.15, 1.1, 4.6, 1.1), -1);
        LMK.put(matWhiteClean, box(fg, 0, sd * 3.6,  4.45, 1.3, 0.30, 1.3), -1);
      }
      LMK.put(matWhiteClean,  box(fg, 0, 0, 4.20, 0.9, 1.05, 8.4), -1);
      LMK.put(matShutterTeal, box(fg, -0.47, 0, 4.30, 0.06, 0.85, 7.9), -1);
      const [tgx, tgz] = fg.P(-0.56, 0);
      put3DText(LMK, matWhiteClean, 'TPU PETAMBURAN', tgx, 4.38, tgz, -Math.cos(ga), -Math.sin(ga), 0.52, 0.10, -1, 0.10, 0.06);
      /* pos jaga */
      const fp = frame(...fg.P(6.5, -6.0), ga);
      LMK.put(matWallCream, box(fp, 0, 0, -0.15, 3.0, 2.6, 2.6), -1);
      LMK.put(matTerra, hip(fp, -1.9, 1.9, -1.7, 1.7, 2.45, 3.45), -1);
      /* flower vendor stalls between the gate and the KS Tubun kerb */
      const awn = [spbuRed, spbuBlu, matTaOrange, matShutterTeal];
      for (let k = 0; k < 5; k++) {
        const [kx, kz] = fg.P(-4.0 - (k % 2) * 3.4, (k < 2 ? -1 : 1) * (6.0 + Math.floor(k / 2) * 3.2));
        if (ctx.roadNear?.(kx, kz, -1, 0.7) || ctx.inBld?.(kx, kz, 0.8)) continue;
        const fk = frame(kx, kz, ga);
        LMK.put(woodLM,       box(fk, 0, 0, -0.10, 2.0, 0.85, 1.4), -1);
        LMK.put(spbuYel,      box(fk, 0, 0,  0.75, 1.8, 0.16, 1.2), -1);
        LMK.put(spbuRed,      box(fk, -0.4, 0, 0.91, 0.5, 0.14, 0.9), -1);
        for (const [px, pz] of [[-0.9, -0.6], [0.9, -0.6], [-0.9, 0.6], [0.9, 0.6]]) LMK.put(matAluSilver, cyl(...fk.P(px, pz), -0.1, 2.35, 0.03, 0.03, 4), -1);
        LMK.put(awn[k % 4], box(fk, 0, 0, 2.25, 2.4, 0.08, 1.8), -1);
      }
      for (let k = 0; k < 6; k++) {
        const [mxm, mzm] = fg.P(3.5 + k * 1.0, 5.6);
        if (ctx.roadNear?.(mxm, mzm, -1, 0.5) || ctx.inBld?.(mxm, mzm, 0.6)) continue;
        const fm = frame(mxm, mzm, ga + Math.PI * 0.5);
        LMK.put(k % 2 ? matDarkCharc : spbuRed, box(fm, 0, 0, 0.25, 1.8, 0.55, 0.32), -1);
      }
    }

    /* MAUSOLEUM O.G. KHOUW (1932, karya G. Racina — Marmer Hitam Italia Art Deco, cx=-2521, cz=1692!) */
    const mx = -2521, mz = 1692;
    /* Plint granit hitam 3 undakan oktagonal */
    LMK.put(matBlackMarble, cyl(mx, mz, 0.05, 0.55, 11.4, 11.8, 8), -1);
    LMK.put(matBlackMarble, cyl(mx, mz, 0.60, 0.55, 10.2, 10.6, 8), -1);
    LMK.put(matBlackMarble, cyl(mx, mz, 1.15, 0.65,  9.0,  9.4, 8), -1);
    /* Pelataran lantai marmer terang di dalam rotunda + patung malaikat marmer putih di pusat */
    LMK.put(matWhiteClean, cyl(mx, mz, 1.80, 0.16, 7.6, 7.6, 8), -1);
    LMK.put(matBlackMarble, cyl(mx, mz, 1.96, 1.4, 1.25, 1.45, 8), -1); // pedestal patung
    LMK.put(matWhiteClean, cyl(mx, mz, 3.36, 2.3, 0.42, 0.58, 10), -1); // tubuh malaikat putih
    LMK.put(matWhiteClean, new THREE.SphereGeometry(0.36, 10, 8).translate(mx, 5.95, mz), -1);
    for (const sd of [-1, 1]) LMK.put(matWhiteClean, box(frame(mx + sd * 0.68, mz - 0.2, sd * 0.35), 0, 0, 4.1, 0.95, 1.65, 0.14), -1); // sayap malaikat
    /* 8 pasang kolom Korintia marmer hitam + pagar kisi kuningan emas Art Deco */
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      for (const da of [-0.075, 0.075]) {
        const px = mx + Math.cos(a + da) * 7.8, pz = mz + Math.sin(a + da) * 7.8;
        LMK.put(matBlackMarble, cyl(px, pz, 1.8, 6.4, 0.32, 0.36, 10), -1);
        LMK.put(matBrassPBR,    cyl(px, pz, 7.85, 0.38, 0.44, 0.34, 10), -1);
      }
      if (k !== 0) {
        const am = a + Math.PI / 8;
        const gx = mx + Math.cos(am) * 7.75, gz = mz + Math.sin(am) * 7.75;
        LMK.put(matBrassPBR, box(frame(gx, gz, -am + Math.PI * 0.5), 0, 0, 1.85, 3.4, 2.6, 0.14), -1);
      }
    }
    /* Entablatur, tambur oktagonal, kubah bertingkat marmer hitam, & puncak spire emas */
    LMK.put(matBlackMarble, cyl(mx, mz, 8.2, 1.45, 8.6, 8.8, 8), -1);
    LMK.put(matBrassPBR,    cyl(mx, mz, 9.65, 0.32, 8.9, 8.9, 8), -1);
    LMK.put(matBlackMarble, cyl(mx, mz, 9.95, 1.65, 6.8, 7.6, 8), -1);
    LMK.put(matBlackMarble, new THREE.SphereGeometry(6.4, 8, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.65, 1).translate(mx, 11.4, mz), -1);
    LMK.put(matBrassPBR,    cyl(mx, mz, 15.2, 2.2, 0.14, 0.35, 8), -1);
    LMK.put(goldM,          new THREE.SphereGeometry(0.32, 10, 8).translate(mx, 17.4, mz), -1);
    /* Jalan setapak seremonial batu granit menuju jalan servis utara (z=1658..1679, bebas memotong jalan!) */
    LMK.put(stoneLM, box(frame(mx, 1669, 0), 0, 0, 0.08, 4.2, 0.10, 22), -1);
    /* Paved terrazzo apron + low black iron railing ring around the mausoleum (heritage site fencing) */
    LMK.put(stoneLM, cyl(mx, mz, 0.04, 0.10, 14.6, 14.6, 24), -1);
    for (let k = 0; k < 24; k++) {
      const a0 = (k / 24) * Math.PI * 2, a1 = ((k + 1) / 24) * Math.PI * 2;
      if (k === 18 || k === 17) continue; // opening toward the north aisle path
      const p0 = [mx + Math.cos(a0) * 14.2, mz + Math.sin(a0) * 14.2], p1 = [mx + Math.cos(a1) * 14.2, mz + Math.sin(a1) * 14.2];
      const fr = frame(p0[0], p0[1], Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
      const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      LMK.put(matDarkCharc, box(fr, L * 0.5, 0, 0.95, L, 0.06, 0.05), -1);
      LMK.put(matDarkCharc, box(fr, 0, 0, 0.10, 0.12, 1.0, 0.12), -1);
      LMK.put(goldM,        box(fr, 0, 0, 1.10, 0.16, 0.10, 0.16), -1);
    }
    pushOccRect(mx, mz, 12.2, 12.2);
  }

  /* Kantor Suku Dinas Pertamanan & Pemakaman (w315571713, cemetery admin at the TPU north edge, satellite + Street View May 2025):
     6-storey municipal office, cream walls with dark ribbon glazing, DKI green fascia, flat roof with water tanks. */
  addDet('w315571713', ({ r, fid, ring, o, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], -0.15, 1.2), fid);
    LMK.put(matW77DarkG,   ext([safeInset(ring, 0.45) || scaleR(ring, 0.95)], 1.2, H - 0.8), fid);
    for (let y = 1.2; y < H - 0.8; y += 3.5) LMK.put(matTaCream, ext([ring], y, y + 1.55), fid);
    for (const e of edges(ring, 6)) {
      const emx = (e.a[0] + e.b[0]) * 0.5, emz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((emx - cx) * e.n[0] + (emz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 1.8; s < e.l - 1.2; s += 4.2) LMK.put(matTaCream, box(e.fr, s, -0.22 * outS, 1.2, 0.55, H - 2.0, 0.44), fid);
    }
    LMK.put(matShutterTeal, ext([scaleR(ring, 1.016)], H - 1.2, H - 0.2), fid);
    LMK.put(matTaCream,     hollowParapet(ring, H - 0.2, H + 1.0, 0.14, 0.9), fid);
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matCoolGrey,    ext([safeInset(ring, 1.1) || scaleR(ring, 0.92)], H - 0.3, H + 0.12), fid);
    for (const du of [-4, 0, 4]) LMK.put(spbuBlu, cyl(...o.P(uM + du, vM), H + 0.12, 1.6, 0.75, 0.75, 10), fid);
    const eS = longestEdges(ring, 10)[0];
    if (eS) {
      const ex = (eS.a[0] + eS.b[0]) * 0.5, ez = (eS.a[1] + eS.b[1]) * 0.5;
      let nx = eS.n[0], nz = eS.n[1];
      if ((ex - cx) * nx + (ez - cz) * nz < 0) { nx = -nx; nz = -nz; }
      put3DText(LMK, matShutterTeal, 'DINAS PERTAMANAN', ex + nx * 0.4, H - 0.05, ez + nz * 0.4, nx, nz, 0.85, 0.16, fid, 0.10, 0.06);
    }
  });

  /* Pelayanan Mobil Jenazah (w496829720): open garage bay with the green DKI hearse vans next to the TPU west gate */
  addDet('w496829720', ({ fid, ring, scaleR, cx, cz, o }) => {
    LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.4), fid);
    LMK.put(matTaCream,   ext([ring], 0.4, 3.6), fid);
    LMK.put(matTerra,     polyLimasan(scaleR(ring, 1.06), 3.55, 1.8, 0.35, 2.2, 3), fid);
    /* two DKI hearse vans parked on the apron outside the garage, only where the apron is free */
    for (const dv of [-3.0, 3.0]) {
      const [vx, vz] = o.P(o.u0 - 4.0, (o.v0 + o.v1) * 0.5 + dv);
      if (ctx.roadNear?.(vx, vz, -1, 1.2) || ctx.inBld?.(vx, vz, 1.0)) continue;
      const fv = frame(vx, vz, o.a);
      LMK.put(matRusunMint, box(fv, 0, 0, 0.15, 4.8, 1.6, 1.85), fid);
      LMK.put(matW77DarkG,  box(fv, 1.4, 0, 1.15, 1.6, 0.55, 1.75), fid);
    }
    void cx; void cz;
  });

  /* ============================================================================
     5. KOMPLEKS BHAYANGKARA · POLRI, SAT BRIMOB, DIT SABHARA K-9 & LAPANGAN APEL
     ============================================================================ */
  const buildPolriHall = (id, title, sub, roofMat = matTerra) => {
    addDet(id, ({ r, fid, ring, scaleR, cx, cz }) => {
      const H = r.h;
      LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], 0, 1.4), fid);
      LMK.put(matWhiteClean, ext([scaleR(ring, 0.990)], 1.4, H - 2.2), fid);
      LMK.put(matPolriNavy,  ext([scaleR(ring, 1.016)], H - 2.4, H - 0.8), fid);
      LMK.put(goldM,         ext([scaleR(ring, 1.020)], H - 0.8, H - 0.4), fid);
      LMK.put(roofMat,       ext([scaleR(ring, 0.96)], H - 0.4, H + 1.8), fid);
      /* Pita jendela kaca gelap + pilaster putih vertikal agar fasad gedung Polri tajam bertingkat */
      for (let y = 4.2; y < H - 3.2; y += 3.8) LMK.put(matW77DarkG, ext([scaleR(ring, 1.004)], y, y + 1.85), fid);
      const es = longestEdges(ring, 10);
      for (const e of es.slice(0, 4)) {
        for (let s = 2.8; s < e.l - 2.0; s += 5.2) LMK.put(matWhiteClean, box(e.fr, s, -0.36, 1.4, 0.62, H - 3.6, 0.56), fid);
      }
      if (es[0]) {
        const e0 = es[0];
        LMK.put(matPolriNavy, box(e0.fr, e0.l * 0.5, -2.6, 4.0, Math.min(12, e0.l * 0.45), 0.75, 4.8), fid);
        LMK.put(goldM,        box(e0.fr, e0.l * 0.5, -4.9, 4.5, Math.min(12, e0.l * 0.45), 0.24, 0.25), fid);
        const sMat = makeLabelSign('polri_' + id, title, sub, '#172b4d', '#ffffff', '#d8b454');
        for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 1.5, Math.min(18, eg.l * 0.58), 2.6, sMat, 1.15);
      }
    });
  };
  buildPolriHall('w497089940', 'KOMPLEKS BHAYANGKARA', 'KEPOLISIAN NEGARA RI · PETAMBURAN');
  buildPolriHall('w497090175', 'DIT SABHARA · UNIT K-9', 'POLDA METRO JAYA PETAMBURAN');
  buildPolriHall('w497090440', 'SAT BRIMOB POLDA METRO', 'ASRAMA BHAYANGKARA PETAMBURAN', matMaroon);

  /* Lapangan Apel Kompleks Bhayangkara & Sat Brimob (-2609, 1281 — 100% bebas jalan & bangunan!) + Tribun VIP Upacara + Tiang Bendera */
  {
    const lx = -2609, lz = 1281;
    LMK.put(matTerra,      box(frame(lx, lz, 0), 0, 0, 0.03, 66, 0.10, 46), -1); // lintasan lari/apel
    LMK.put(matParadeTurf, box(frame(lx, lz, 0), 0, 0, 0.07, 56, 0.10, 34), -1); // lapangan rumput apel
    /* Garis putih lapangan apel + area latihan K-9 */
    LMK.put(matWhiteClean, box(frame(lx, lz, 0), 0, 0, 0.13, 0.45, 0.05, 32), -1);
    /* Tribun Upacara Bhayangkara di sisi selatan lapangan (-2609, 1301) */
    const tx = -2609, tz = 1301;
    LMK.put(matWhiteClean, box(frame(tx, tz, 0), 0, 0, 0.08, 24, 1.25, 5.6), -1);
    LMK.put(matPolriNavy,  box(frame(tx, tz, 0), 0, 0, 4.4, 25.2, 0.56, 6.4), -1);
    LMK.put(goldM,         box(frame(tx, tz, 0), 0, 0, 4.96, 25.2, 0.22, 6.4), -1);
    for (let dx = -10.5; dx <= 10.5; dx += 5.25) LMK.put(matWhiteClean, cyl(tx + dx, tz - 2.3, 1.25, 3.2, 0.18, 0.18, 8), -1);
    pushOccRect(tx, tz, 12.8, 3.6);
    if (waSeats) {
      for (let dx = -9; dx <= 9; dx += 2.6) waSeats.push({ x: tx + dx, y: 1.32, z: tz - 0.5, yaw: -Math.PI * 0.5, kind: 'amphi', occ: -1 });
    }
    /* Tiang Bendera Merah-Putih di pusat utara lapangan */
    LMK.put(stoneLM, cyl(lx, lz - 19.0, 0.05, 0.85, 1.5, 1.8, 8), -1);
    LMK.put(spireM,  cyl(lx, lz - 19.0, 0.90, 14.0, 0.10, 0.04, 6), -1);
    LMK.put(spbuRed, box(frame(lx + 1.25, lz - 19.0, 0), 0, 0, 13.7, 2.4, 0.72, 0.08), -1);
    LMK.put(matWhiteClean, box(frame(lx + 1.25, lz - 19.0, 0), 0, 0, 12.98, 2.4, 0.72, 0.08), -1);
  }

  /* Gereja Katolik Kristus Salvator Slipi (w504724988, 14 m) */
  addDet('w504724988', ({ fid, o, cx, cz }) => {
    const f = frame(cx, cz, o.a);
    const L = Math.max(16, o.u1 - o.u0), W = Math.max(14, o.v1 - o.v0);
    LMK.put(matWhiteClean, box(f, 0, 0, 0, L * 0.92, 9.2, W * 0.88), fid);
    const gRoof = new THREE.CylinderGeometry(0.4, Math.max(L, W) * 0.66, 6.2, 4).rotateY(Math.PI * 0.25 + f.ry);
    gRoof.scale(L / Math.max(L, W), 1, W / Math.max(L, W)).translate(cx, 12.2, cz);
    LMK.put(matTerra, gRoof, fid);
    /* Menara lonceng & salib putih */
    const [tx, tz] = f.P(L * 0.36, -W * 0.32);
    LMK.put(matWhiteClean, box(frame(tx, tz, f.a), 0, 0, 0, 3.6, 17.5, 3.6), fid);
    LMK.put(goldM, box(frame(tx, tz, f.a), 0, 0, 17.5, 0.36, 4.8, 0.36), fid);
    LMK.put(goldM, box(frame(tx, tz, f.a), 0, 0, 20.6, 2.4, 0.36, 0.36), fid);
  });

  /* ============================================================================
     6. RS PELNI PETAMBURAN (w487378284 MERIAL TOWER + w487378282 HERITAGE 1918 + WINGS)
        1:1 foto rs_pelni_merial.jpg: menara putih 9 lantai dengan kisi egg-crate aluminium penuh & core lift putih "IHC RUMAH SAKIT PELNI"
     ============================================================================ */
  addDet('w487378284', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h; // 36 m
    LMK.put(matAndesite,   ext([scaleR(ring, 1.006)], 0, 1.6), fid);
    LMK.put(matCyanGlass,  ext([scaleR(ring, 0.975)], 1.6, H - 1.4), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.018)], H - 1.6, H + 1.4), fid);
    LMK.put(matAluSilver,  ext([scaleR(ring, 0.56)], H + 1.2, H + 4.0), fid);
    /* Full-width brushed aluminum egg-crate brise-soleil screen grid + white side elevator core */
    const es = longestEdges(ring, 14);
    for (const e of es.slice(0, 4)) {
      /* Pelat horizontal egg-crate tiap 3.8 m */
      for (let y = 5.2; y < H - 1.8; y += 3.8) LMK.put(matAluSilver, box(e.fr, e.l * 0.5, -0.58, y, e.l + 0.4, 0.32, 0.95), fid);
      /* Sirip vertikal egg-crate tiap 2.6 m */
      for (let s = 2.0; s < e.l - 1.5; s += 2.6) LMK.put(matAluSilver, box(e.fr, s, -0.56, 5.0, 0.24, H - 6.6, 0.92), fid);
    }
    if (es[0]) {
      const e0 = es[0];
      /* Menara core lift putih menonjol di sisi kanan + kanopi masuk kaca-aluminium kantilever */
      LMK.put(matWhiteClean, box(e0.fr, e0.l * 0.84, -1.1, 0, 9.2, H + 2.6, 3.2), fid);
      LMK.put(matAluSilver,  box(e0.fr, e0.l * 0.44, -3.6, 4.6, 18.0, 0.48, 6.4), fid);
      LMK.put(w1SkyGlass,    box(e0.fr, e0.l * 0.44, -3.6, 5.05, 16.8, 0.18, 5.6), fid);
      const pelniSign = makeLabelSign('rsPelniSign', 'RUMAH SAKIT PELNI', 'IHC · MERIAL TOWER', '#ffffff', '#12647a', '#26a36b');
      for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 0.3, Math.min(22, eg.l * 0.48), 3.2, pelniSign, 1.3);
    }
  });

  /* RS Pelni Paviliun Heritage 1918 (KPM Ziekenhuis: w487378282) */
  addDet('w487378282', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = r.h; // 12 m
    LMK.put(stoneLM,       ext([scaleR(ring, 1.012)], 0, 1.0), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 0.992)], 1.0, H - 2.2), fid);
    LMK.put(matTerra,      ext([scaleR(ring, 1.032)], H - 2.2, H + 0.8), fid);
    const L = Math.max(20, o.u1 - o.u0), W = Math.max(10, o.v1 - o.v0);
    const gHip = new THREE.CylinderGeometry(Math.min(L, W) * 0.12, Math.max(L, W) * 0.56, 3.4, 4).rotateY(Math.PI * 0.25 + o.a);
    gHip.scale(L / Math.max(L, W), 1, W / Math.max(L, W)).translate(cx, H + 2.1, cz);
    LMK.put(matTerra, gHip, fid);
    const es = longestEdges(ring, 16);
    for (const e of es.slice(0, 2)) {
      for (let s = 3; s < e.l - 2; s += 4.2) {
        LMK.put(matShutterTeal, box(e.fr, s, -0.22, 2.2, 1.4, 3.2, 0.24), fid);
        LMK.put(matWhiteClean,  box(e.fr, s + 2.1, -0.45, 1.0, 0.42, H - 3.2, 0.52), fid);
      }
    }
  });

  /* RS Pelni Gedung Rawat Inap (w487378302) & Ruang Teratai (w582182388) */
  for (const hid of ['w487378302', 'w582182388']) {
    addDet(hid, ({ r, fid, ring, scaleR }) => {
      const H = r.h, glassCore = safeInset(ring, 0.48) || scaleR(ring, 0.94);
      LMK.put(w1SkyGlass,    ext([glassCore], 1.6, H - 1.4), fid);
      LMK.put(matWhiteClean, ext([ring], 0, 3.6), fid);
      for (let y = 5.15; y < H - 1.8; y += 3.6) LMK.put(matWhiteClean, ext([ring], y, Math.min(H - 1.4, y + 2.05)), fid);
      LMK.put(matHarkitTeal, ext([scaleR(ring, 1.012)], H - 1.8, H - 0.6), fid);
      LMK.put(matWhiteClean, ext([scaleR(ring, 1.016)], H - 0.6, H + 0.8), fid);
    });
  }

  /* ============================================================================
     7. PAM JAYA PEJOMPONGAN IPA I & II (w492962114 + BAK PENGENDAP & CLARIFIER)
     ============================================================================ */
  addDet('w492962114', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(matWhiteClean, ext([scaleR(ring, 0.994)], 0, H - 1.2), fid);
    LMK.put(spbuBlu,       ext([scaleR(ring, 1.016)], H - 2.4, H - 0.6), fid);
    LMK.put(matAluSilver,  ext([scaleR(ring, 1.020)], H - 0.6, H + 0.8), fid);
    const es = longestEdges(ring, 12);
    if (es[0]) {
      const pSign = makeLabelSign('pamJayaSign', 'PAM JAYA', 'KANTOR LOGISTIK & PROCUREMENT', '#124e8c', '#ffffff', '#22b3c2');
      placeSignOnEdge(es[0], cx, cz, H - 1.4, Math.min(20, es[0].l * 0.65), 2.8, pSign, 1.15);
    }
  });

  /* Helper clarifier bundar & bak pengendap air bersih PAM Jaya (air toska terang JELAS di atas lantai beton, tertanam -0.15 m!) */
  const buildClarifier = (cx, cz, rad) => {
    /* Dasar beton bawah tertanam (-0.15..1.72) + permukaan air toska cerah PROUD di atas (y=1.76..2.18!) + 20 segmen dinding bibir luar (y=1.72..2.44) + kolom tengah + jembatan scraper */
    LMK.put(stoneLM,       cyl(cx, cz, -0.15, 1.87, rad + 0.85, rad + 0.95, 28), -1);
    LMK.put(w1Pool,        cyl(cx, cz, 1.76, 0.42, rad - 0.15, rad - 0.15, 28), -1);
    const nSeg = 20;
    for (let k = 0; k < nSeg; k++) {
      const a = (k / nSeg) * Math.PI * 2;
      const sx = cx + Math.cos(a) * (rad + 0.35), sz = cz + Math.sin(a) * (rad + 0.35);
      const segL = (2 * Math.PI * (rad + 0.35)) / nSeg + 0.22;
      LMK.put(matWhiteClean, box(frame(sx, sz, -a + Math.PI * 0.5), 0, 0, 1.72, segL, 0.72, 0.78), -1);
    }
    LMK.put(matWhiteClean, cyl(cx, cz, 1.76, 0.92, 2.1, 2.3, 14), -1);
    /* Jembatan pengeruk baja radial (scraper bridge) melayang di atas air toska */
    LMK.put(matAluSilver,  box(frame(cx, cz, 0.35), 0, 0, 2.44, rad * 2 + 1.4, 0.36, 1.35), -1);
    LMK.put(spbuBlu,       box(frame(cx, cz, 0.35), 0, 0, 2.82, rad * 2 + 1.2, 0.52, 0.14), -1);
    pushOccRect(cx, cz, rad + 1.6, rad + 1.6);
  };
  const buildBasin = (cx, cz, w, d) => {
    /* Dasar beton bawah tertanam (-0.15..1.22) + permukaan air toska cerah PROUD di atas (y=1.22..1.72!) + 4 dinding bibir luar (y=1.18..2.02) + 3 baffle beton melintang */
    LMK.put(stoneLM, box(frame(cx, cz, 0), 0, 0, -0.15, w + 1.4, 1.37, d + 1.4), -1);
    LMK.put(w1Pool,  box(frame(cx, cz, 0), 0, 0, 1.22, w - 0.1, 0.50, d - 0.1), -1);
    for (const sd of [-1, 1]) {
      LMK.put(matWhiteClean, box(frame(cx, cz + sd * (d * 0.5 + 0.32), 0), 0, 0, 1.18, w + 1.4, 0.84, 0.72), -1);
      LMK.put(matWhiteClean, box(frame(cx + sd * (w * 0.5 + 0.32), cz, 0), 0, 0, 1.18, 0.72, 0.84, d + 1.4), -1);
    }
    for (let u = -w * 0.30; u <= w * 0.30; u += w * 0.30) {
      LMK.put(stoneLM, box(frame(cx + u, cz, 0), 0, 0, 1.56, 0.52, 0.42, d - 0.2), -1);
    }
    pushOccRect(cx, cz, w * 0.5 + 1.4, d * 0.5 + 1.4);
  };
  /* No treatment basins at either site: Google Maps Satellite 2026 shows the plot south of the TPU (z≈1896..1968) is
     still burial ground (handled by the TPU block above), and the Jl. Penjernihan I plot is PAM Jaya's logistics &
     procurement yard (warehouse w492962114, parked service trucks, pipe stock) between the road and the Ciliwung/BKB bank.
     The IPA clarifiers are elsewhere and are not modelled until verified. buildClarifier/buildBasin stay available. */
  void buildClarifier; void buildBasin;
  {
    /* PAM Jaya logistics yard (x≈-1625..-1550, z≈1880..1930, on service road w974606528) */
    LMK.put(matCoolGrey, box(frame(-1590, 1906, 0), 0, 0, 0.02, 64, 0.10, 44), -1);
    for (let k = 0; k < 6; k++) {
      const tx = -1612 + k * 6.2, tz = 1890;
      if (ctx.roadNear?.(tx, tz, -1, 1.2) || ctx.inBld?.(tx, tz, 1.4)) continue;
      const ft = frame(tx, tz, Math.PI * 0.5);
      LMK.put(matWhiteClean, box(ft, 0.6, 0, 0.35, 4.2, 2.0, 2.1), -1);
      LMK.put(spbuBlu,       box(ft, -2.3, 0, 0.35, 1.8, 2.1, 2.1), -1);
      LMK.put(matW77DarkG,   box(ft, -2.9, 0, 1.4, 0.4, 0.8, 1.9), -1);
    }
    /* stacked blue HDPE / steel pipe stock on timber sleepers */
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 4 - row; k++) {
        const pz = 1918 + k * 0.9 + row * 0.45;
        LMK.put(spbuBlu, tubeBetween([-1600, 0.45 + row * 0.78, pz], [-1576, 0.45 + row * 0.78, pz], 0.38, 10), -1);
      }
    }
    for (const sx of [-1598, -1588, -1578]) LMK.put(woodLM, box(frame(sx, 1919.5, 0), 0, 0, 0.05, 0.3, 0.12, 4.2), -1);
    put3DText(LMK, spbuBlu, 'PAM JAYA', -1590, 0.12, 1935.5, 0, 1, 0.9, 0.18, -1, 0.10, 0.06);
  }

  /* ============================================================================
     8. THREE DIAMOND HOSPITALS SLIPI & S. PARMAN SUPER-PARCEL ECOSYSTEM
        1:1 Google Maps Satellite 2026 + Jan 2026 / Apr 2025 Street View!
        - RSAB Harapan Kita (w122159980 sweeping double-wave roof + pitched rear wings + 36-car front parking plaza & teal fence!)
        - Pusat Jantung Nasional Harapan Kita (w496038145 teal-white complex + w496038103 Paviliun Sukaman 4-diamond glass atrium + Litbang!)
        - RS Kanker Dharmais (w495395052 warm terracotta-brick tropical modernist tiered-hip complex + w1331301711 Tower C 76m terracotta-orange & white 18F + Masjid Baitussalam + Heaven!)
        - Jl. Kota Bambu Selatan warung strip + Panin Life + BRI S. Parman (solar PV) + Kimia Farma + Wisma Slipi (helipad + Smartfolks Coffee) + S. Parman lush tree corridor!
     ============================================================================ */
  const matDharmBrick = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa84c36, roughness: 0.72, metalness: 0.04 }), 'dharmBrk', { scale: 0.42, wetK: 0.24 });
  const matDharmClay  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7e3726, roughness: 0.76, metalness: 0.04 }), 'dharmCly', { scale: 0.42, wetK: 0.24 });
  const matTowerCRed  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc2482c, roughness: 0.46, metalness: 0.14 }), 'dharTcr',  { scale: 0.36, wetK: 0.18 });
  const matRsabWallGn = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x166d5c, roughness: 0.56, metalness: 0.06 }), 'rsabWgn',  { scale: 0.40, wetK: 0.22 });
  const matHospAsph   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x353940, roughness: 0.84, metalness: 0.04 }), 'hospAsp',  { scale: 0.46, wetK: 0.30 });
  const matCarWhtS    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.26, metalness: 0.32 }), 'slCarW',   { scale: 0.30, wetK: 0.14 });
  const matCarBlkS    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.22, metalness: 0.50 }), 'slCarB',   { scale: 0.30, wetK: 0.14 });
  const matCarSlvS    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb4bcc6, roughness: 0.26, metalness: 0.54 }), 'slCarS',   { scale: 0.30, wetK: 0.14 });
  const matCarRedS    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb82424, roughness: 0.28, metalness: 0.38 }), 'slCarR',   { scale: 0.30, wetK: 0.14 });

  const pickEdgeDir = (ring, cx, cz, dirX, dirZ, minL = 10) => {
    let best = null, bestS = -1e9;
    for (const e of edges(ring, minL)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      let nx = e.n[0], nz = e.n[1];
      if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
      const sc = (nx * dirX + nz * dirZ) * 3.0 + Math.min(e.l, 50) * 0.02;
      if (sc > bestS) { bestS = sc; best = { ...e, ox: nx, oz: nz, mx, mz }; }
    }
    return best;
  };
  const putSlipiCar = (wx, wz, yaw, mat, y0 = 0.15, isAmb = false, fid = -1) => {
    if (ctx.roadNear?.(wx, wz, -1, 1.4) || ctx.inBld?.(wx, wz, 1.2)) return;
    const fc = frame(wx, wz, yaw);
    LMK.put(isAmb ? matWhiteClean : mat, box(fc, 0, 0, y0, isAmb ? 5.1 : 4.3, isAmb ? 1.15 : 0.65, 1.85), fid);
    LMK.put(matW77DarkG, box(fc, isAmb ? 0.6 : -0.15, 0, y0 + (isAmb ? 1.15 : 0.64), isAmb ? 2.1 : 2.25, 0.52, 1.62), fid);
    if (isAmb) {
      LMK.put(spbuRed, box(fc, 0, 0, y0 + 0.55, 5.16, 0.22, 1.88), fid);
      LMK.put(spbuBlu, box(fc, 1.1, 0, y0 + 1.68, 0.35, 0.18, 0.95), fid);
    }
  };
  const ptInRing = (ring, px, pz) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
      if (((zi > pz) !== (zj > pz)) && (px < (xj - xi) * (pz - zi) / ((zj - zi) || 1e-9) + xi)) inside = !inside;
    }
    return inside;
  };
  const boxInsideRing = (ring, fr, du, dv, w, d) => {
    if (!ring || ring.length < 3) return false;
    const hw = w * 0.5, hd = d * 0.5;
    for (const [lu, lv] of [[du, dv], [du - hw, dv - hd], [du + hw, dv - hd], [du + hw, dv + hd], [du - hw, dv + hd]]) {
      const [px, pz] = fr.P(lu, lv);
      if (!ptInRing(ring, px, pz)) return false;
    }
    return true;
  };
  const mount3DSignOnEdge = (e, yText, text, matText, hChar = 1.25, depth = 0.24, fid = -1, outOff = 0.42) => {
    if (!e) return;
    put3DText(LMK, matText, text, e.mx + e.ox * outOff, yText, e.mz + e.oz * outOff, e.ox, e.oz, hChar, depth, fid, 0.14, 0.08);
  };
  const mountOfficialOnEdge = (e, yMid, wSign, hSign, logoMat, backMat, fid = -1, outOff = 0.36, uShift = 0) => {
    if (!e || !logoMat) return;
    const tx = -e.oz, tz = e.ox;
    const fx = e.mx + e.ox * outOff + tx * uShift;
    const fz = e.mz + e.oz * outOff + tz * uShift;
    const yaw = Math.atan2(e.ox, e.oz);
    mountLogoOnFrame(ctx, frame(fx, fz, 0), 0, 0, yMid, wSign, hSign, yaw, logoMat, { mat: backMat, depth: 0.48, fid, label: 'Slipi_Logo' });
  };
  const pushSlipiTree = (tx, tz, sp, sc = 0.92, yBase = 0.08) => {
    if (!ctx.state?.EXTRA_TREES) return;
    if (yBase <= 1.0 && (ctx.roadNear?.(tx, tz, -1, 0.85) || ctx.inBld?.(tx, tz, 1.75))) return;
    /* protMode = 4 (curated curbside/campus tree) ensures trunk-safe boulevard & hospital garden trees render 100% cleanly! */
    ctx.state.EXTRA_TREES.push([tx, tz, sp, sc, 0.72, yBase > 1.0 ? 3 : 4, yBase]);
  };
  const pushSlipiShrub = (sx, sz, yaw, sxS, syS, szS, rC, gC, bC) => {
    if (ctx.roadNear?.(sx, sz, -1, 0.72) || ctx.inBld?.(sx, sz, 0.85)) return;
    window.__EXTRA_SHRUBS?.push([sx, 0.18, sz, yaw, sxS, syS, szS, rC, gC, bC]);
  };

  /* Shared official logos (100% authentic public/logos/*.png, zero generic canvas boxes!) */
  const logoKemenkes = mkOfficialLogoMat(ctx, 'kemenkes',    { mode: 'badge-text', title: 'KEMENKES RI', bg: '#f6f6f2', fg: '#0e6b5e', accent: '#1a9e8f', badgeFrac: 0.34, wPx: 1024, hPx: 256 });
  const logoPanin    = mkOfficialLogoMat(ctx, 'panin',       { mode: 'fascia', bg: '#f6f7f9', accent: '#0f4c81', wPx: 1024, hPx: 280 });
  const logoBri      = mkOfficialLogoMat(ctx, 'bri',         { mode: 'fascia', bg: '#00529c', accent: '#f37021', wPx: 1024, hPx: 280 });
  const logoKimiaF   = mkOfficialLogoMat(ctx, 'kimia-farma', { mode: 'fascia', bg: '#f6f7f9', accent: '#f37021', wPx: 1024, hPx: 280 });
  const logoBcaSlipi = mkOfficialLogoMat(ctx, 'bca',         { mode: 'fascia', bg: '#0e4595', accent: '#e6b832', wPx: 1024, hPx: 280 });
  const logoCgvSlipi = mkOfficialLogoMat(ctx, 'cgv',         { mode: 'fascia', bg: '#16181c', accent: '#e51937', wPx: 1024, hPx: 280 });

  /* 8A) RSAB HARAPAN KITA — GEDUNG UTAMA (w122159980 — 1:1 sat_rsab_rsjpd_detail.png & sv_rsab_harapan_kita_front.png Jan 2026!):
         Warm cream limestone facade with paired vertical dark windows, recessed ground outpatient lobby,
         SLEEK CONTINUOUS VAULTED SILVER-METAL & TEAL-GLASS ROOF (ZERO stepped floating Lego boxes!),
         polygon-contained fifth facade, TRUE 3D `RSAB HARAPAN KITA` channel letters + official Kemenkes logo,
         + MASSIVE 34-CAR FRONT PARKING PLAZA w/ blue parking booths, kanstin islands, & teal perimeter fence! */
  addDet('w122159980', ({ r, fid, ring, o, scaleR, cx, cz }) => {
    const H = 19.2;
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    const safeRoof = safeInset(ring, 2.2) || scaleR(ring, 0.90);
    LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], -0.18, 0.95), fid);
    /* Ground-floor recessed dark-glass outpatient lobby & entrance awning */
    LMK.put(matW77DarkG,  ext([safeInset(ring, 0.85) || scaleR(ring, 0.95)], 0.95, 4.4), fid);
    LMK.put(matAluSilver, ext([scaleR(ring, 1.018)], 4.2, 4.75), fid);
    /* Warm cream-beige limestone upper facade body (y = 4.6..19.0 m) */
    LMK.put(matW77DarkG,  ext([safeInset(ring, 0.55) || scaleR(ring, 0.96)], 4.6, H - 0.4), fid);
    for (let y = 4.6; y < H - 0.5; y += 3.55) {
      LMK.put(matTaCream, ext([ring], y, Math.min(H, y + 1.55)), fid);
    }
    /* Signature PAIRED VERTICAL DARK WINDOWS between crisp cream piers on all 4 facades (sv_rsab_harapan_kita_front.png!) */
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.5; s += 5.4) {
        LMK.put(matTaCream, box(e.fr, s,       -0.22 * outS, 4.6, 1.65, H - 4.8, 0.48), fid);
        LMK.put(matTaCream, box(e.fr, s + 2.7, -0.22 * outS, 4.6, 0.65, H - 4.8, 0.44), fid);
      }
    }
    /* SLEEK CONTINUOUS POLYGON-EXACT VAULTED METAL & TEAL-GLASS ROOF (1:1 sat_rsab_rsjpd_detail.png — ZERO floating boxes!) */
    LMK.put(matTaCream,    hollowParapet(ring, H - 0.25, H + 1.25, 0.16, 1.05), fid);
    LMK.put(matHarkitTeal, ext([safeInset(ring, 1.1) || scaleR(ring, 0.94)], H - 0.15, H + 1.10), fid);
    const v1 = safeInset(ring, 2.2), v2 = safeInset(ring, 5.2), v3 = safeInset(ring, 9.0);
    if (v1) LMK.put(matAluSilver, ext([v1], H + 1.05, H + 2.15), fid);
    if (v2) LMK.put(matCoolGrey,  ext([v2], H + 2.12, H + 3.05), fid);
    if (v3) LMK.put(matAluSilver, ext([v3], H + 3.00, H + 3.70), fid);
    /* Polygon-validated MEP penthouse & skylight strictly inside the upper vault ridge */
    if (boxInsideRing(safeRoof, o, uM, vM, 11.0, 8.5)) {
      LMK.put(matDarkCharc, box(o, uM, vM, H + 3.65, 11.0, 2.1, 8.5), fid);
      LMK.put(matAluSilver, box(o, uM, vM, H + 5.75, 11.4, 0.22, 8.9), fid);
    }
    /* West Frontage Outpatient Porte-Cochere + TRUE 3D `RSAB HARAPAN KITA` Channel Letters + Official Kemenkes Logo! */
    const eWest = pickEdgeDir(ring, cx, cz, -1, 0, 12) || longestEdges(ring, 12)[0];
    if (eWest) {
      const fPorch = frame(eWest.mx + eWest.ox * 4.0, eWest.mz + eWest.oz * 4.0, Math.atan2(eWest.oz, eWest.ox));
      LMK.put(matTaCream,    box(fPorch, 0, 0, 4.45, 7.8, 0.58, 19.0), fid);
      LMK.put(matHarkitTeal, box(fPorch, 3.85, 0, 4.55, 0.18, 0.38, 18.6), fid);
      for (const dv of [-8.0, 8.0]) LMK.put(matTaCream, cyl(...fPorch.P(3.0, dv), -0.14, 4.62, 0.28, 0.26, 8), fid);
      /* True 3D extruded channel letters + official Kemenkes Bakti Husada emblem flush on the cream parapet! */
      mount3DSignOnEdge(eWest, H + 0.15, 'RSAB HARAPAN KITA', matRsabWallGn, 1.45, 0.28, fid, 0.42);
      mountOfficialOnEdge(eWest, H + 2.35, 10.5, 2.6, logoKemenkes, matTaCream, fid, 0.38, 0);
      mount3DSignOnEdge(eWest, 4.82, 'IGD', spbuRed, 0.95, 0.18, fid, 7.95);
    }

    /* RSAB HARAPAN KITA MASSIVE FRONT PARKING PLAZA & TEAL PERIMETER PARCEL (x=-3332..-3294, z=66..178, sv_rsab_harapan_kita_front.png!) */
    {
      LMK.put(matHospAsph, box(frame(-3313.0, 122.0, 0.03), 0, 0, -0.14, 38.0, 0.28, 110.0), fid);
      /* 3 East-West wheel-stop planter islands w/ black-white kanstin, red Ixora shrubs & compact shade trees */
      for (const iz of [84, 118, 152]) {
        LMK.put(matAndesite, box(frame(-3313.0, iz, 0.03), 0, 0, 0.04, 30.0, 0.22, 1.4), fid);
        for (let kx = -3327; kx <= -3299; kx += 2.2) {
          LMK.put(((Math.round(kx / 2.2)) & 1) === 0 ? matWhiteClean : matDarkCharc, box(frame(kx, iz, 0.03), 0, 0, 0.16, 1.05, 0.14, 1.46), fid);
        }
        for (const sx of [-3322, -3312, -3302]) {
          pushSlipiShrub(sx, iz, 0.03, 1.65, 0.82, 1.35, 0.72, 0.26, 0.22);
        }
        pushSlipiTree(-3318, iz, 'tabebuya', 0.82);
      }
      /* 34 Parked cars/SUVs + 2 medical ambulances in crisp yellow-striped hospital parking bays (placed inside private plaza!) */
      const carP = [matCarWhtS, matCarBlkS, matCarSlvS, matCarWhtS, matCarRedS, matCarBlkS];
      let ci = 0;
      for (const rz of [75, 93, 109, 127, 143, 161]) {
        for (let px = -3326; px <= -3298; px += 4.2) {
          LMK.put(spbuYel, box(frame(px - 2.0, rz, 0.03), 0, 0, 0.145, 0.12, 0.02, 4.6), fid);
          if ((ci % 5) !== 3 && !ctx.inBld?.(px, rz, 1.4)) {
            parkVehicle(ctx, px, rz, -Math.PI / 2, 0.15, ci === 1 || ci === 14 ? 'ambulance' : 'car');
          }
          ci++;
        }
      }
      /* 2 Blue curved-roof automated parking entry/exit toll booths (pos parkir + boom gates, sv_rsab_harapan_kita_front.png left!) */
      for (const pz of [72, 168]) {
        const fp = frame(-3330.0, pz, 0);
        LMK.put(spbuBlu,       box(fp, 0, 0, -0.10, 1.8, 2.35, 2.4), fid);
        LMK.put(matWhiteClean, box(fp, 0, 0,  2.30, 3.2, 0.24, 4.4), fid);
        LMK.put(spbuBlu,       box(fp, 0, 0,  2.54, 3.4, 0.22, 4.6), fid);
        LMK.put(spbuRed,       box(fp, 0, 2.4, 1.05, 0.12, 0.12, 3.6), fid);
      }
      /* Iconic TEAL-GREEN RSAB Harapan Kita perimeter wall + green piers + white wave-wire fence & trimmed hedges along S. Parman! */
      for (let fz = 66; fz <= 176; fz += 5.5) {
        if (Math.abs(fz - 72) < 4.5 || Math.abs(fz - 168) < 4.5) continue;
        LMK.put(matRsabWallGn, box(frame(-3333.5, fz, 0), 0, 0, -0.14, 0.52, 1.85, 0.52), fid);
        LMK.put(matRsabWallGn, box(frame(-3333.5, fz + 2.75, 0), 0, 0, -0.14, 0.28, 0.92, 5.1), fid);
        LMK.put(matAluSilver,  box(frame(-3333.5, fz + 2.75, 0), 0, 0,  0.80, 0.08, 0.90, 4.9), fid);
        pushSlipiShrub(-3335.2, fz + 2.75, 0, 1.15, 0.72, 2.4, 0.20, 0.48, 0.18);
      }
      /* Merah Putih Flagpole in front of RSAB main drop-off */
      LMK.put(matAluSilver,  cyl(-3292.0, 128.0, -0.12, 11.5, 0.09, 0.05, 8), fid);
      LMK.put(spbuRed,       box(frame(-3292.0, 128.0, 0), 1.2, 0, 10.6, 2.4, 0.78, 0.06), fid);
      LMK.put(matWhiteClean, box(frame(-3292.0, 128.0, 0), 1.2, 0,  9.82, 2.4, 0.78, 0.06), fid);
    }
  });

  /* RSAB Harapan Kita Rear & North Pitched-Roof Hospital Wings (w496038037, w496038028, w496038029, w496038036, w496038045 — sat_harapan_dharmais_zoom.png!) */
  for (const rwId of ['w496038037', 'w496038028', 'w496038029', 'w496038036', 'w496038045']) {
    addDet(rwId, ({ r, fid, ring, scaleR, cx, cz }) => {
      const H = Math.max(11.5, Math.min(16, r.h));
      LMK.put(matAndesite, ext([scaleR(ring, 1.006)], -0.15, 1.2), fid);
      LMK.put(matW77DarkG, ext([safeInset(ring, 0.45) || scaleR(ring, 0.95)], 1.2, H - 0.6), fid);
      for (let y = 1.2; y < H - 0.6; y += 3.5) LMK.put(matTaCream, ext([ring], y, y + 1.55), fid);
      for (const e of edges(ring, 8)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.0; s < e.l - 1.5; s += 4.6) LMK.put(matTaCream, box(e.fr, s, -0.20 * outS, 1.2, 0.56, H - 1.8, 0.44), fid);
      }
      LMK.put(matTaCream,  ext([scaleR(ring, 1.015)], H - 0.7, H + 0.15), fid);
      LMK.put(matDharmClay, polyLimasan(scaleR(ring, 1.04), H + 0.12, 3.8, 0.45, 3.4, 4), fid);
    });
  }

  /* 8B) PUSAT JANTUNG NASIONAL HARAPAN KITA — RSJPD (w496038145 Main Teal-White Block + w496038108 + w496038099 + w496038103 Paviliun Sukaman!)
         1:1 sv_rsjpd_harapan_kita_front.png (Apr 2025) & sat_harapan_dharmais_zoom.png! */
  for (const [jId, jH, isMain] of [['w496038145', 28.0, true], ['w496038108', 28.0, false], ['w496038099', 24.0, false]]) {
    addDet(jId, ({ r, fid, ring, o, scaleR, cx, cz }) => {
      const H = jH;
      const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
      LMK.put(matAndesite,   ext([scaleR(ring, 1.006)], -0.18, 1.8), fid);
      LMK.put(matW77DarkG,   ext([safeInset(ring, 0.50) || scaleR(ring, 0.95)], 1.8, H - 1.2), fid);
      /* Iconic vibrant TURQUOISE-TEAL & PURE WHITE horizontal medical bands (sv_rsjpd_harapan_kita_front.png left!) */
      for (let y = 1.8, fl = 0; y < H - 1.2; y += 3.6, fl++) {
        LMK.put((fl >= 4) ? matHarkitTeal : matWhiteClean, ext([scaleR(ring, 1.004)], y, y + 1.65), fid);
      }
      for (const e of edges(ring, 10)) {
        const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
        const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
        for (let s = 2.4; s < e.l - 1.8; s += 5.2) {
          LMK.put(matWhiteClean, box(e.fr, s, -0.24 * outS, 1.8, 0.62, H - 3.0, 0.48), fid);
        }
      }
      /* Polygon-contained fifth facade: hollow white-and-teal parapet, recessed deck, screened chillers w/ cooling drums,
         aluminum skylight conservatory, solar PV rows, & rooftop healing garden w/ REAL 3D rooftop trees (ZERO floating boxes!) */
      const safeR = safeInset(ring, 2.2) || scaleR(ring, 0.90);
      LMK.put(matCoolGrey,   ext([safeInset(ring, 1.3) || scaleR(ring, 0.93)], H - 0.35, H + 0.14), fid);
      LMK.put(matHarkitTeal, hollowParapet(ring, H - 0.30, H + 1.35, 0.16, 0.95), fid);
      if (boxInsideRing(safeR, o, uM - 10, vM, 11.5, 8.5)) {
        LMK.put(matDarkCharc, box(o, uM - 10, vM, H + 0.14, 11.5, 2.2, 8.5), fid);
        LMK.put(matAluSilver, box(o, uM - 10, vM, H + 2.34, 11.9, 0.22, 8.9), fid);
        for (const dvC of [-2.4, 2.4]) LMK.put(matWhiteClean, cyl(...o.P(uM - 10, vM + dvC), H + 2.56, 1.35, 1.35, 1.4, 10), fid);
      }
      if (boxInsideRing(safeR, o, uM + 6, vM, 13.0, 8.0)) {
        LMK.put(w1SkyGlass,   box(o, uM + 6, vM, H + 0.16, 13.0, 1.25, 8.0), fid);
        LMK.put(matAluSilver, box(o, uM + 6, vM, H + 1.40, 13.4, 0.16, 8.4), fid);
      }
      if (isMain) {
        for (const dvG of [-14, 14]) {
          if (boxInsideRing(safeR, o, uM + 18, vM + dvG, 12.5, 6.2)) {
            LMK.put(matWhiteClean, box(o, uM + 18, vM + dvG, H + 0.14, 12.5, 0.72, 6.2), fid);
            LMK.put(matLeafD,      box(o, uM + 18, vM + dvG, H + 0.84, 11.3, 0.58, 5.0), fid);
            const [rtx, rtz] = o.P(uM + 18, vM + dvG);
            pushSlipiTree(rtx, rtz, 'tabebuya', 0.56, H + 0.85);
          }
          if (boxInsideRing(safeR, o, uM - 22, vM + dvG, 12.0, 3.6)) {
            LMK.put(matPolriNavy,  box(o, uM - 22, vM + dvG, H + 0.42, 12.0, 0.14, 3.6), fid);
            LMK.put(matAluSilver,  box(o, uM - 22, vM + dvG, H + 0.16, 11.6, 0.26, 0.22), fid);
          }
        }
        const eW = pickEdgeDir(ring, cx, cz, -1, 0, 14) || longestEdges(ring, 12)[0];
        if (eW) {
          /* Emergency IGD Kardiovaskular ambulance porte-cochere + TRUE 3D `RSJPD HARAPAN KITA` & `IGD` channel letters + official Kemenkes logo! */
          const fp = frame(eW.mx + eW.ox * 4.2, eW.mz + eW.oz * 4.2, Math.atan2(eW.oz, eW.ox));
          LMK.put(matWhiteClean, box(fp, 0, 0, 4.65, 8.2, 0.62, 18.5), fid);
          LMK.put(spbuRed,       box(fp, 4.05, 0, 4.82, 0.18, 0.38, 18.1), fid);
          for (const dv of [-7.5, 7.5]) LMK.put(matWhiteClean, cyl(...fp.P(3.0, dv), -0.14, 4.78, 0.28, 0.26, 8), fid);
          mount3DSignOnEdge(eW, H + 0.15, 'RSJPD HARAPAN KITA', matWhiteClean, 1.45, 0.28, fid, 0.45);
          mount3DSignOnEdge(eW, 5.28, 'IGD JANTUNG', spbuRed, 0.90, 0.18, fid, 8.25);
          mountOfficialOnEdge(eW, H - 2.6, 9.8, 2.4, logoKemenkes, matHarkitTeal, fid, 0.38, 0);
        }
      }
    });
  }

  /* Poliklinik Eksekutif Paviliun Sukaman (w496038103 — 1:1 sat_harapan_dharmais_zoom.png right!):
     Crisp modern white pavilion crowned with its ICONIC 4-CELL GEOMETRIC DIAMOND GLASS-PYRAMID SKYLIGHT ATRIUM
     + MAXX Coffee & Dandang Gula outdoor courtyard patio w/ parasols & tropical palms! */
  addDet('w496038103', ({ r, fid, ring, o, scaleR, cx, cz }) => {
    const H = 17.5;
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.006)], -0.18, 1.4), fid);
    LMK.put(matW77DarkG,   ext([safeInset(ring, 0.50) || scaleR(ring, 0.95)], 1.4, H - 0.8), fid);
    for (let y = 1.4; y < H - 0.8; y += 3.6) LMK.put(matWhiteClean, ext([ring], y, y + 1.55), fid);
    LMK.put(matCoolGrey,   ext([safeInset(ring, 1.2) || scaleR(ring, 0.92)], H - 0.30, H + 0.14), fid);
    LMK.put(matWhiteClean, hollowParapet(ring, H - 0.25, H + 1.10, 0.16, 0.95), fid);
    /* Signature 4-diamond geometric glass skylight atrium roof (exact sat_harapan_dharmais_zoom.png!) */
    for (const du of [-12.0, -4.0, 4.0, 12.0]) {
      const [px, pz] = o.P(uM + du, vM);
      LMK.put(matWhiteClean, box(o, uM + du, vM, H + 0.14, 7.6, 0.65, 11.5), fid);
      LMK.put(w1SkyGlass,    new THREE.ConeGeometry(4.6, 2.8, 4).rotateY(-o.a).translate(px, H + 2.15, pz), fid);
    }
    /* Outdoor MAXX Coffee / hospital cafe terrace w/ parasols & seating north of Paviliun Sukaman */
    for (const dxC of [-8.0, 0.0, 8.0]) {
      const cxC = cx + dxC, czC = cz - 17.5;
      if (!ctx.roadNear?.(cxC, czC, -1, 1.2) && !ctx.inBld?.(cxC, czC, 1.0)) {
        LMK.put(matAluSilver,  cyl(cxC, czC, -0.05, 2.45, 0.05, 0.05, 6), fid);
        LMK.put(matTaOrange,   new THREE.ConeGeometry(1.55, 0.55, 8).translate(cxC, 2.55, czC), fid);
        LMK.put(matWhiteClean, cyl(cxC, czC, 0.72, 0.08, 0.55, 0.55, 8), fid);
      }
    }
  });

  /* 8C) RS KANKER DHARMAIS — GEDUNG UTAMA & PUSAT KANKER NASIONAL (w495395052, 28 m — 1:1 sv_dharmais_front.png & sat_slipi_harapan_overview.png!):
         AUTHENTIC WARM TERRACOTTA-BRICK & CREAM TROPICAL MODERNIST HOSPITAL:
         - Deep cantilevered horizontal concrete sun-shading eaves on EVERY floor framing exposed brick columns & dark bronze glazing
         - Tiered Indonesian TERRACOTTA CLAY HIPPED ROOFS (`polyLimasan`) cascading to a colonnaded ground outpatient gallery
         - Raised natural-stone retaining garden terrace w/ manicured hedges, globe garden lamps, & conblock parking court! */
  addDet('w495395052', ({ r, fid, ring, o, scaleR, cx, cz }) => {
    const H = 26.5;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], -0.18, 1.6), fid);
    /* Shaded ground-floor colonnaded outpatient verandah & warm tiled eave (sv_dharmais_front.png!) */
    LMK.put(matW77DarkG,  ext([safeInset(ring, 1.15) || scaleR(ring, 0.94)], 1.6, 5.2), fid);
    LMK.put(matDharmClay, ext([scaleR(ring, 1.028)], 5.0, 5.85), fid);
    /* Main warm terracotta-brick & recessed dark-bronze upper hospital massing (y = 5.6..25.5 m) */
    LMK.put(matW77DarkG,  ext([safeInset(ring, 0.65) || scaleR(ring, 0.95)], 5.6, H - 0.8), fid);
    /* Deep cantilevered cream-concrete sun-shading floor slab eaves on every single floor (1:1 sv_dharmais_front.png!) */
    for (let y = 5.8; y < H - 0.5; y += 3.35) {
      LMK.put(matDharmBrick, ext([scaleR(ring, 0.996)], y, y + 1.45), fid);
      LMK.put(matTaCream,    ext([scaleR(ring, 1.024)], y + 1.42, y + 1.92), fid);
    }
    /* Exposed terracotta-red brick vertical bay piers + crisp white stepped accent bay (sv_dharmais_front.png center!) */
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.0; s < e.l - 1.5; s += 5.0) {
        LMK.put(matDharmBrick, box(e.fr, s, -0.22 * outS, 5.6, 0.78, H - 6.2, 0.54), fid);
        LMK.put(matTaCream,    box(e.fr, s, -0.58 * outS, 1.4, 0.52, 3.8, 0.52), fid); // ground verandah Tuscan columns
      }
    }
    /* Authentic Indonesian tiered TERRACOTTA CLAY HIPPED ROOFS crowning the main Dharmais complex (1:1 sat_dharmais_toto_bca_slipijaya.png!):
       ZERO floating OBB boxes off the roof slope — polygon-inset crisp white rooftop penthouse seated 100% solidly inside ridge! */
    LMK.put(matTaCream,   ext([scaleR(ring, 1.022)], H - 0.9, H + 0.15), fid);
    LMK.put(matDharmClay, polyLimasan(scaleR(ring, 1.035), H + 0.12, 5.2, 0.52, 4.4, 5), fid);
    const dhRidge = safeInset(ring, 12.0);
    if (dhRidge && dhRidge.length >= 3) {
      LMK.put(matTaCream,   ext([dhRidge], H + 4.4, H + 6.4), fid);
      LMK.put(matDharmClay, polyLimasan(dhRidge, H + 6.35, 2.4, 0.35, 3.2, 3), fid);
    }

    /* Main entrance drop-off porte-cochere + TRUE 3D `RS KANKER DHARMAIS` channel letters + official Kemenkes logo! */
    const eW = pickEdgeDir(ring, cx, cz, -1, 0, 18) || longestEdges(ring, 16)[0];
    if (eW) {
      const fp = frame(eW.mx + eW.ox * 5.0, eW.mz + eW.oz * 5.0, Math.atan2(eW.oz, eW.ox));
      LMK.put(matDharmClay,  hip(fp, -4.6, 4.6, -10.5, 10.5, 4.85, 7.25), fid);
      LMK.put(matTaCream,    box(fp, 0, 0, 4.45, 8.8, 0.48, 20.4), fid);
      for (const dv of [-8.8, -3.0, 3.0, 8.8]) LMK.put(matTaCream, cyl(...fp.P(3.6, dv), -0.14, 4.62, 0.30, 0.28, 8), fid);
      mount3DSignOnEdge(eW, H - 0.65, 'RS KANKER DHARMAIS', matTaCream, 1.45, 0.28, fid, 0.55);
      mountOfficialOnEdge(eW, 6.2, 9.6, 2.4, logoKemenkes, matDharmClay, fid, 9.5, 0);
    }
    /* Raised stone garden terrace & interlocking conblock parking bays west/south of Dharmais (sv_dharmais_front.png!) */
    {
      LMK.put(stoneLM,     box(frame(-3324.0, 368.0, 0.03), 0, 0, -0.14, 28.0, 0.28, 76.0), fid);
      LMK.put(matAndesite, box(frame(-3312.0, 368.0, 0.03), 0, 0,  0.14,  4.8, 0.72, 62.0), fid);
      LMK.put(matLeafD,    box(frame(-3312.0, 368.0, 0.03), 0, 0,  0.84,  3.8, 0.56, 60.0), fid);
      for (let dz = 338; dz <= 398; dz += 12.0) {
        LMK.put(matAluSilver, cyl(-3314.2, dz, 0.14, 2.8, 0.06, 0.05, 6), fid);
        LMK.put(lbGlow,       new THREE.SphereGeometry(0.24, 8, 6).translate(-3314.2, 3.05, dz), fid);
        pushSlipiTree(-3312.0, dz + 5.0, 'palem', 0.90);
      }
      const dCars = [matCarBlkS, matCarWhtS, matCarSlvS, matCarWhtS, matCarRedS];
      let di = 0;
      for (let pz = 336; pz <= 398; pz += 5.2) {
        LMK.put(spbuYel, box(frame(-3328.0, pz - 2.4, 0.03), 0, 0, 0.145, 4.8, 0.02, 0.12), fid);
        if ((di % 4) !== 2) putSlipiCar(-3328.0, pz, 0, dCars[di % dCars.length], 0.15, di === 2, fid);
        di++;
      }
    }
  });

  /* 8D) TOWER C RS KANKER DHARMAIS — PUSAT KANKER WANITA & ANAK (w1331301711, 76 m, 18F — 1:1 sv_rsjpd_harapan_kita_front.png & sat_harapan_dharmais_zoom.png!):
         ZERO FAKE YELLOW HELIPAD CIRCLE!
         Bold TERRACOTTA-ORANGE / RUST-RED vertical ACP facade framing recessed dark-glass ribbon windows w/ slanted louvers,
         contrasted against PURE WHITE lateral shear walls, double-height open entrance colonnade, & organized hollow-parapet MEP roof! */
  addDet('w1331301711', ({ r, fid, ring, o, scaleR, cx, cz }) => {
    const H = 76.0;
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.006)], -0.18, 1.4), fid);
    /* Double-height recessed ground-floor open lobby & ambulance drop-off colonnade (sv_rsjpd_harapan_kita_front.png right!) */
    LMK.put(matW77DarkG,   ext([safeInset(ring, 1.4) || scaleR(ring, 0.92)], 1.4, 7.6), fid);
    LMK.put(matTowerCRed,  ext([ring], 7.4, 8.6), fid);
    /* Main 18-story shaft: bold TERRACOTTA-ORANGE vertical ACP piers over recessed dark-blue glass ribbons (sv_rsjpd_harapan_kita_front.png!) */
    LMK.put(matW77DarkG,   ext([safeInset(ring, 0.55) || scaleR(ring, 0.96)], 8.6, H - 1.6), fid);
    for (let y = 8.6; y < H - 1.6; y += 3.8) {
      LMK.put(matTowerCRed, ext([scaleR(ring, 1.004)], y, y + 1.55), fid);
    }
    const es = longestEdges(ring, 10);
    for (let ei = 0; ei < Math.min(4, es.length); ei++) {
      const e = es[ei];
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      /* East/West shear ends feature crisp PURE WHITE vertical architectural walls (sv_rsjpd_harapan_kita_front.png right edge!) */
      const isWhiteWing = Math.abs(e.n[0]) > 0.65;
      if (isWhiteWing) {
        LMK.put(matWhiteClean, box(e.fr, e.l * 0.20, -0.28 * outS, 1.4, e.l * 0.36, H - 1.4, 0.65), fid);
      }
      for (let s = 2.4; s < e.l - 1.8; s += 3.8) {
        LMK.put(matTowerCRed, box(e.fr, s, -0.32 * outS, 8.6, 0.58, H - 10.0, 0.62), fid);
      }
      /* Double-height lobby colonnade pillars */
      for (let s = 3.0; s < e.l - 2.0; s += 7.5) {
        LMK.put(matTowerCRed, box(e.fr, s, -0.25 * outS, -0.14, 1.15, 7.8, 1.15), fid);
      }
    }
    /* Authentic organized polygon-contained fifth-facade rooftop (sat_harapan_dharmais_zoom.png — ZERO floating boxes!) */
    const tcSafe = safeInset(ring, 2.2) || scaleR(ring, 0.88);
    LMK.put(matCoolGrey,   ext([safeInset(ring, 1.4) || scaleR(ring, 0.92)], H - 0.5, H + 0.15), fid);
    LMK.put(matWhiteClean, hollowParapet(ring, H - 0.6, H + 2.2, 0.18, 1.10), fid);
    LMK.put(matTowerCRed,  hollowParapet(ring, H + 2.2, H + 2.85, 0.18, 1.15), fid);
    if (boxInsideRing(tcSafe, o, uM - 4.5, vM, 10.0, 11.5)) {
      LMK.put(matDarkCharc, box(o, uM - 4.5, vM, H + 0.15, 10.0, 2.8, 11.5), fid);
      LMK.put(matAluSilver, box(o, uM - 4.5, vM, H + 2.95, 10.4, 0.24, 11.9), fid);
    }
    if (boxInsideRing(tcSafe, o, uM + 7.5, vM, 6.8, 9.0)) {
      LMK.put(matWhiteClean, box(o, uM + 7.5, vM, H + 0.15, 6.8, 3.4, 9.0), fid);
    }
    const eW = pickEdgeDir(ring, cx, cz, -1, 0, 14) || es[0];
    if (eW) {
      const fCan = frame(eW.mx + eW.ox * 4.2, eW.mz + eW.oz * 4.2, Math.atan2(eW.oz, eW.ox));
      LMK.put(matWhiteClean, box(fCan, 0, 0, 5.4, 8.2, 0.45, 16.0), fid);
      LMK.put(w1SkyGlass,    box(fCan, 0, 0, 5.84, 7.2, 0.08, 14.8), fid);
      /* TRUE 3D extruded channel letters `RS DHARMAIS` + official Kemenkes logo on Tower C crown! */
      mount3DSignOnEdge(eW, H + 0.45, 'RS DHARMAIS', matWhiteClean, 1.55, 0.30, fid, 0.55);
      mountOfficialOnEdge(eW, 6.9, 8.4, 2.1, logoKemenkes, matWhiteClean, fid, 8.3, 0);
    }
  });

  /* 8E) MASJID JAMI' BAITUSSALAM (w495395319 — 1:1 sv_dharmais_front.png background!) & RUMAH DUKA HEAVEN (w495395058) */
  addDet('w495395319', ({ fid, ring, o, scaleR, cx, cz }) => {
    const H = 6.2;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.01)], -0.15, 0.8), fid);
    LMK.put(matW77DarkG,  ext([safeInset(ring, 0.45) || scaleR(ring, 0.94)], 0.8, H - 0.5), fid);
    LMK.put(matTaCream,   ext([ring], 0.8, 2.0), fid);
    LMK.put(matTaCream,   ext([ring], H - 1.1, H + 0.1), fid);
    /* 2-tier Indonesian pyramidal tajug terracotta mosque roof + slender white conical minaret spire! */
    LMK.put(matDharmClay, polyLimasan(scaleR(ring, 1.06), H + 0.08, 3.6, 0.50, 3.0, 4), fid);
    LMK.put(matDharmClay, polyLimasan(scaleR(ring, 0.56), H + 3.6,  3.2, 0.40, 2.2, 3), fid);
    LMK.put(goldM,        cyl(cx, cz, H + 6.7, 1.8, 0.16, 0.04, 8), fid);
    const [mx, mz] = o.P(o.u0 + 2.4, o.v0 + 2.4);
    LMK.put(matTaCream,   cyl(mx, mz, -0.12, 16.5, 1.15, 0.92, 10), fid);
    LMK.put(matTaCream,   new THREE.ConeGeometry(1.12, 4.6, 10).translate(mx, 18.6, mz), fid);
    LMK.put(goldM,        cyl(mx, mz, 20.8, 1.4, 0.08, 0.03, 6), fid);
  });
  addDet('w495395058', ({ fid, ring, scaleR, cx, cz }) => {
    const H = 9.2;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.01)], -0.15, 1.2), fid);
    LMK.put(matW77DarkG,   ext([safeInset(ring, 0.45) || scaleR(ring, 0.95)], 1.2, H - 0.8), fid);
    for (let y = 1.2; y < H - 0.8; y += 3.6) LMK.put(matWhiteClean, ext([ring], y, y + 1.6), fid);
    LMK.put(matDarkCharc,  polyLimasan(scaleR(ring, 1.04), H, 3.2, 0.45, 3.2, 4), fid);
  });

  /* 8F) PANIN LIFE CENTER (w122159891 — sv_rsab_harapan_kita_front.png left!),
         BANK BRI S. PARMAN (w494099379 — 3 solar PV rows, sat_harapan_dharmais_zoom.png!),
         KIMIA FARMA S. PARMAN (w494099242), & KOMPLEK BI KAV. 15-16 (w120911812)! */
  addDet('w122159891', ({ fid, ring, o, scaleR, cx, cz }) => {
    const H = 34.0;
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], -0.18, 2.2), fid);
    LMK.put(matW77Turq,   ext([safeInset(ring, 0.55) || scaleR(ring, 0.96)], 2.2, H - 1.2), fid);
    for (let y = 2.2; y < H - 1.2; y += 3.9) LMK.put(matAluSilver, ext([scaleR(ring, 1.004)], y, y + 1.35), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.4; s < e.l - 1.8; s += 4.8) LMK.put(matAluSilver, box(e.fr, s, -0.24 * outS, 2.2, 0.68, H - 3.2, 0.52), fid);
    }
    LMK.put(matCoolGrey,  ext([safeInset(ring, 1.2) || scaleR(ring, 0.92)], H - 0.3, H + 0.14), fid);
    LMK.put(matAluSilver, hollowParapet(ring, H - 0.3, H + 1.25, 0.16, 0.95), fid);
    const plSafe = safeInset(ring, 2.2) || scaleR(ring, 0.88);
    if (boxInsideRing(plSafe, o, uM, vM, 11.0, 8.5)) LMK.put(matDarkCharc, box(o, uM, vM, H + 0.14, 11.0, 2.8, 8.5), fid);
    const eW = pickEdgeDir(ring, cx, cz, -1, 0, 12) || longestEdges(ring, 12)[0];
    if (eW) {
      mountOfficialOnEdge(eW, H - 0.2, 11.5, 3.0, logoPanin, matAluSilver, fid, 0.38, 0);
      mount3DSignOnEdge(eW, H + 1.35, 'PANIN LIFE', matWhiteClean, 1.25, 0.24, fid, 0.42);
    }
  });

  /* Branded Commercial Parcel: BANK BRI Kantor Cabang Jakarta S. Parman (w494099379 — official BRI logo + 3D letters + 3 rooftop solar PV rows!) */
  addDet('w494099379', ({ fid, ring, o, scaleR, cx, cz }) => {
    const H = 11.2;
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    const briSafe = safeInset(ring, 2.0) || scaleR(ring, 0.88);
    LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], -0.15, 0.8), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.50) || scaleR(ring, 0.94)], 0.8, H - 1.6), fid);
    LMK.put(matWhiteClean, ext([ring], 0.8, 1.6), fid);
    LMK.put(matWhiteClean, ext([ring], 4.6, 5.8), fid);
    LMK.put(spbuBlu,       ext([scaleR(ring, 1.016)], H - 2.0, H - 0.35), fid);
    LMK.put(matTaOrange,   ext([scaleR(ring, 1.018)], H - 0.35, H + 0.10), fid);
    LMK.put(matCoolGrey,   ext([safeInset(ring, 1.1) || scaleR(ring, 0.90)], H - 0.2, H + 0.14), fid);
    LMK.put(matWhiteClean, hollowParapet(ring, H - 0.1, H + 0.95, 0.14, 0.80), fid);
    /* Exact 3 polygon-verified rows of rooftop solar PV panels (sat_harapan_dharmais_zoom.png!) */
    for (const dv of [-5.2, 0, 5.2]) {
      if (boxInsideRing(briSafe, o, uM, vM + dv, 15.5, 2.8)) {
        LMK.put(matPolriNavy, box(o, uM, vM + dv, H + 0.42, 15.5, 0.14, 2.8), fid);
        LMK.put(matAluSilver, box(o, uM, vM + dv, H + 0.16, 15.2, 0.26, 0.18), fid);
      }
    }
    const eE = pickEdgeDir(ring, cx, cz, 1, 0, 10) || longestEdges(ring, 10)[0];
    if (eE) {
      const fCan = frame(eE.mx + eE.ox * 3.0, eE.mz + eE.oz * 3.0, Math.atan2(eE.oz, eE.ox));
      LMK.put(spbuBlu,       box(fCan, 0, 0, 4.15, 5.8, 0.42, 12.0), fid);
      LMK.put(matTaOrange,   box(fCan, 2.9, 0, 4.22, 0.14, 0.24, 12.0), fid);
      const [tx, tz] = fCan.P(7.5, -7.2);
      if (!ctx.roadNear?.(tx, tz, -1, 1.0)) {
        LMK.put(spbuBlu,     box(frame(tx, tz, 0), 0, 0, -0.10, 0.55, 6.4, 1.65), fid);
        LMK.put(matTaOrange, box(frame(tx, tz, 0), 0, 0,  4.8,  0.60, 0.45, 1.70), fid);
      }
      mountOfficialOnEdge(eE, H - 1.05, 8.6, 2.2, logoBri, spbuBlu, fid, 0.36, 0);
      mount3DSignOnEdge(eE, H + 0.18, 'BANK BRI', matWhiteClean, 1.05, 0.22, fid, 0.40);
    }
  });

  /* Branded Commercial Parcel: KIMIA FARMA Apotek & Klinik S. Parman (w494099242 — official Kimia Farma logo + 3D letters!) */
  addDet('w494099242', ({ fid, ring, o, scaleR, cx, cz }) => {
    const H = 7.6;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], -0.15, 0.6), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.48) || scaleR(ring, 0.94)], 0.6, H - 1.4), fid);
    LMK.put(matWhiteClean, ext([ring], 0.6, 1.3), fid);
    LMK.put(spbuBlu,       ext([scaleR(ring, 1.016)], H - 1.7, H - 0.55), fid);
    LMK.put(matTaOrange,   ext([scaleR(ring, 1.018)], H - 0.55, H + 0.08), fid);
    LMK.put(matCoolGrey,   ext([safeInset(ring, 1.0) || scaleR(ring, 0.90)], H - 0.15, H + 0.14), fid);
    LMK.put(matWhiteClean, hollowParapet(ring, H - 0.1, H + 0.85, 0.14, 0.75), fid);
    const eE = pickEdgeDir(ring, cx, cz, 1, 0, 10) || longestEdges(ring, 10)[0];
    if (eE) {
      mountOfficialOnEdge(eE, H - 0.95, 8.2, 2.0, logoKimiaF, matWhiteClean, fid, 0.36, 0);
      mount3DSignOnEdge(eE, H + 0.12, 'KIMIA FARMA', matTaOrange, 0.90, 0.20, fid, 0.40);
    }
  });

  /* Komplek Bank Indonesia Kav. 15-16 (w120911812 — terracotta-hipped row + REAL black-iron & cream-pier fence w/ dense bamboo hedge, sv_plaza_slipi_jaya.png!) */
  addDet('w120911812', ({ fid, ring, scaleR, cx, cz }) => {
    const H = 9.5;
    LMK.put(matAndesite, ext([scaleR(ring, 1.008)], -0.15, 0.9), fid);
    LMK.put(matW77DarkG, ext([safeInset(ring, 0.45) || scaleR(ring, 0.95)], 0.9, H - 0.6), fid);
    for (let y = 0.9; y < H - 0.6; y += 3.8) LMK.put(matTaCream, ext([ring], y, y + 1.75), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.4; s < e.l - 1.8; s += 5.4) LMK.put(matTaCream, box(e.fr, s, -0.22 * outS, 0.9, 0.56, H - 1.4, 0.46), fid);
    }
    LMK.put(matTaCream,  ext([scaleR(ring, 1.018)], H - 0.6, H + 0.14), fid);
    LMK.put(matTerra,    polyLimasan(scaleR(ring, 1.045), H + 0.12, 3.8, 0.45, 3.2, 4), fid);
    /* Iconic Komplek BI Kav. 15-16 perimeter cream-pier & black wrought-iron fence + dense bamboo hedge along S. Parman west (sv_plaza_slipi_jaya.png!) */
    for (let fz = 438; fz <= 544; fz += 5.2) {
      if (ctx.roadNear?.(-3414.5, fz, -1, 0.8)) continue;
      LMK.put(matTaCream,   box(frame(-3414.5, fz, 0), 0, 0, -0.12, 0.46, 2.25, 0.46), fid);
      LMK.put(matTaCream,   box(frame(-3414.5, fz + 2.6, 0), 0, 0, -0.12, 0.24, 0.88, 4.8), fid);
      LMK.put(matDarkCharc, box(frame(-3414.5, fz + 2.6, 0), 0, 0,  0.76, 0.08, 1.25, 4.7), fid);
      pushSlipiShrub(-3416.2, fz + 2.6, 0, 1.6, 2.2, 2.6, 0.18, 0.46, 0.16);
    }
  });

  /* 8G) FULL JL. LETJEN S. PARMAN STREETSCAPE, CONTEXTUAL ENVIRONMENT, WISMA 81 VOLTRON EV + REAR LOT,
         JL. KOTA BAMBU SELATAN WARUNG CORRIDOR, & 180+ LUSH SLIM-TRUNK TREES + 160+ SHRUBS! */
  {
    /* 1) Authentic roadside Jakarta hospital-side culinary warung stalls along south wall of RSJPD (z ≈ 247, x = -3330..-3180) */
    const awningMats = [spbuBlu, matTaOrange, spbuRed, matRsabWallGn];
    let wi = 0;
    for (let wx = -3322; wx <= -3196; wx += 7.5) {
      const wz = 247.5;
      if (ctx.roadNear?.(wx, wz, -1, 1.2) || ctx.inBld?.(wx, wz, 1.1)) continue;
      const fw = frame(wx, wz, 0);
      LMK.put(woodLM,             box(fw, 0, 0, -0.08, 4.4, 2.25, 2.2), -1);
      LMK.put(awningMats[wi % 4], box(fw, 0, 0.45, 2.22, 4.8, 0.12, 3.0), -1);
      LMK.put(matAluSilver,       box(fw, 0, 1.15, 0.85, 3.8, 0.08, 0.72), -1);
      wi++;
    }
    /* 2) Wisma 81 TOTO / Dharmais Rear Parking Lot & Voltron EV Canopy (exact sat_dharmais_toto_bca_slipijaya.png!) */
    {
      LMK.put(matHospAsph, box(frame(-3214.0, 520.0, 0.02), 0, 0, -0.14, 54.0, 0.28, 36.0), -1);
      const carP2 = [matCarWhtS, matCarBlkS, matCarSlvS, matCarRedS];
      let p2 = 0;
      for (const rz of [508, 520, 532]) {
        for (let px = -3236; px <= -3192; px += 4.6) {
          if (ctx.inBld?.(px, rz, 1.6)) continue;
          LMK.put(matWhiteClean, box(frame(px - 2.2, rz, 0), 0, 0, 0.145, 0.12, 0.02, 4.6), -1);
          if ((p2 % 4) !== 2) putSlipiCar(px, rz, Math.PI * 0.5, carP2[p2 % carP2.length], 0.15, false, -1);
          p2++;
        }
      }
      /* Voltron EV green canopy right in front of Wisma 81 TOTO */
      if (!ctx.roadNear?.(-3336.0, 520.0, -1, 1.0) && !ctx.inBld?.(-3336.0, 520.0, 1.0)) {
        const fev = frame(-3336.0, 520.0, 0);
        LMK.put(matBpGrn,      box(fev, 0, 0, 3.45, 5.2, 0.36, 11.0), -1);
        LMK.put(matWhiteClean, box(fev, 0, 0, 3.35, 4.8, 0.12, 10.6), -1);
        for (const dv of [-3.6, 3.6]) LMK.put(matDarkCharc, cyl(...fev.P(0, dv), -0.12, 3.55, 0.16, 0.15, 8), -1);
      }
    }
    /* 3) COMPLETE JL. LETJEN S. PARMAN STREETSCAPE (PJU streetlamps, kanstin curbs, benches, bollards, tricolor bins, PLN boxes & hydrants!)
          + 180+ LUSH SLIM-TRUNK TREES (`protMode=4`!) & 160+ FLOWERING SHRUBS along BOTH sides & Tol embankments (z = 12..750)! */
    const spPool = ['ketapang_tier', 'tabebuya', 'palem', 'glodokan', 'tabebuya_yel', 'ketapang_tier'];
    let ti = 0;
    for (let tz = 14; tz <= 748; tz += 10.5) {
      /* East frontage of Jl. Letjen S. Parman (Panin Life -> RSAB -> RSJPD -> Dharmais -> Wisma 81 -> Bukopin -> BCA -> Peninsula) */
      pushSlipiTree(-3342.0, tz,       spPool[ti % spPool.length], 0.96);
      pushSlipiTree(-3336.0, tz + 5.2, spPool[(ti + 2) % spPool.length], 0.92);
      pushSlipiShrub(-3339.0, tz + 2.6, 0.03, 1.75, 0.72, 2.5, (ti % 3 === 0) ? 0.68 : 0.22, (ti % 3 === 0) ? 0.36 : 0.52, (ti % 3 === 0) ? 0.34 : 0.18);
      /* West frontage of Jl. Letjen S. Parman (BRI -> Kimia Farma -> Wisma Slipi -> Komplek BI -> Slipi Jaya -> Pasar Slipi) */
      pushSlipiTree(-3414.0, tz + 3.0, spPool[(ti + 1) % spPool.length], 0.96);
      pushSlipiTree(-3422.0, tz + 8.0, spPool[(ti + 3) % spPool.length], 0.92);
      pushSlipiShrub(-3418.0, tz + 1.5, 0.03, 1.75, 0.70, 2.4, (ti % 3 === 1) ? 0.76 : 0.22, (ti % 3 === 1) ? 0.62 : 0.50, 0.18);
      /* PJU streetlamps, stainless bollards, & tricolor Jakarta bins every ~21 m on both sidewalks */
      if (ti % 2 === 0) {
        for (const [lx, armDir] of [[-3344.5, -1], [-3411.5, 1]]) {
          if (!ctx.roadNear?.(lx, tz, -1, 0.55) && !ctx.inBld?.(lx, tz, 0.9)) {
            LMK.put(matAluSilver, cyl(lx, tz, -0.10, 7.2, 0.10, 0.06, 6), -1);
            LMK.put(matAluSilver, box(frame(lx + armDir * 0.85, tz, 0), 0, 0, 7.05, 1.75, 0.10, 0.10), -1);
            LMK.put(lbGlow,       box(frame(lx + armDir * 1.55, tz, 0), 0, 0, 6.95, 0.62, 0.12, 0.28), -1);
          }
        }
      }
      if (ti % 5 === 0) {
        /* Sidewalk bench + tricolor recycling bins + yellow PLN box (sv_toto_bca_wisma_asia.png!) */
        for (const sxB of [-3337.5, -3415.5]) {
          if (!ctx.roadNear?.(sxB, tz + 4.0, -1, 0.65) && !ctx.inBld?.(sxB, tz + 4.0, 1.0)) {
            LMK.put(woodLM,       box(frame(sxB, tz + 4.0, 0), 0, 0, 0.44, 0.56, 0.08, 1.85), -1);
            LMK.put(matDarkCharc, box(frame(sxB, tz + 3.2, 0), 0, 0, 0.06, 0.52, 0.38, 0.12), -1);
            LMK.put(matDarkCharc, box(frame(sxB, tz + 4.8, 0), 0, 0, 0.06, 0.52, 0.38, 0.12), -1);
            LMK.put(spbuYel,      box(frame(sxB, tz + 6.4, 0), 0, 0, 0.10, 0.62, 0.92, 0.48), -1);
            LMK.put(spbuRed,      cyl(sxB, tz + 7.5, 0.10, 0.82, 0.13, 0.12, 6), -1);
          }
        }
      }
      ti++;
    }
    /* 4) Dense Campus Courtyard Park & Pocket Groves (RSAB east park lawn, RSAB–RSJPD walkway, Dharmais south garden, Kota Bambu edge, Wisma 81–BCA!) */
    const campusTrees = [
      /* RSAB East Courtyard Park (fills the bare green field x = -3215..-3105, z = 105..175!) */
      [-3212, 114, 'ketapang_tier', 0.98], [-3196, 116, 'tabebuya', 0.94],      [-3180, 114, 'palem', 0.98],
      [-3164, 118, 'ketapang_tier', 0.96], [-3148, 116, 'tabebuya_yel', 0.94],  [-3132, 118, 'glodokan', 0.96],
      [-3210, 134, 'tabebuya_yel', 0.94],  [-3194, 136, 'ketapang_tier', 0.98], [-3178, 134, 'glodokan', 0.96],
      [-3160, 136, 'palem', 0.98],         [-3144, 138, 'ketapang_tier', 0.96], [-3126, 136, 'tabebuya', 0.94],
      [-3212, 154, 'palem', 0.98],         [-3196, 156, 'tabebuya', 0.94],      [-3180, 156, 'ketapang_tier', 0.98],
      [-3162, 158, 'tabebuya_yel', 0.94],  [-3144, 158, 'palem', 0.98],         [-3126, 156, 'ketapang_tier', 0.96],
      [-3110, 132, 'ketapang_tier', 0.96], [-3110, 150, 'palem', 0.98],
      /* RSJPD & Jl. Kota Bambu Selatan */
      [-3255, 222, 'tabebuya', 0.94],      [-3225, 232, 'ketapang_tier', 0.96], [-3138, 250, 'glodokan', 0.98],
      [-3158, 252, 'glodokan', 0.98],      [-3112, 248, 'ketapang_tier', 0.96], [-3080, 160, 'palem', 0.98],
      [-3052, 166, 'tabebuya_yel', 0.92],  [-3030, 174, 'ketapang_tier', 0.96],
      /* RS Kanker Dharmais South & East Gardens */
      [-3285, 444, 'ketapang_tier', 0.96], [-3268, 444, 'tabebuya', 0.94],      [-3248, 444, 'palem', 0.98],
      [-3228, 444, 'ketapang_tier', 0.96], [-3210, 444, 'tabebuya_yel', 0.94],  [-3188, 444, 'glodokan', 0.96],
      [-3174, 396, 'glodokan', 0.96],      [-3174, 360, 'ketapang_tier', 0.96], [-3174, 322, 'palem', 0.96],
      /* Wisma 81 TOTO, Bank Bukopin, Menara BCA Wisma Asia, Plaza Slipi Jaya & Wisma Slipi */
      [-3260, 492, 'ketapang_tier', 0.96], [-3240, 492, 'tabebuya', 0.94],      [-3200, 492, 'palem', 0.98],
      [-3180, 520, 'ketapang_tier', 0.96], [-3180, 550, 'tabebuya_yel', 0.94],  [-3255, 552, 'glodokan', 0.96],
      [-3255, 590, 'palem', 0.98],         [-3255, 640, 'ketapang_tier', 0.96], [-3255, 680, 'tabebuya', 0.94],
      [-3440, 390, 'ketapang_tier', 0.96], [-3440, 420, 'tabebuya', 0.94],      [-3460, 550, 'palem', 0.98],
      [-3460, 580, 'ketapang_tier', 0.96], [-3460, 650, 'tabebuya_yel', 0.94],  [-3460, 680, 'glodokan', 0.96],
    ];
    for (let ci = 0; ci < campusTrees.length; ci++) {
      const [tx, tz, sp, sc] = campusTrees[ci];
      pushSlipiTree(tx, tz, sp, sc);
      if (ci % 2 === 0) pushSlipiShrub(tx + 2.4, tz + 2.0, ci * 0.5, 1.65, 0.72, 1.65, (ci % 4 === 0) ? 0.68 : 0.22, (ci % 4 === 0) ? 0.36 : 0.52, (ci % 4 === 0) ? 0.34 : 0.18);
    }
    /* Shaded courtyard garden walkway & gazebo inside RSAB East Park (-3165, 136) */
    LMK.put(stoneLM,       box(frame(-3165, 136, 0), 0, 0, 0.04, 72.0, 0.14, 3.2), -1);
    LMK.put(matDharmClay,  new THREE.ConeGeometry(3.8, 1.45, 6).translate(-3165, 3.45, 136), -1);
    for (let gk = 0; gk < 6; gk++) {
      const ga = (gk / 6) * Math.PI * 2;
      LMK.put(woodLM, cyl(-3165 + Math.cos(ga) * 3.0, 136 + Math.sin(ga) * 3.0, 0.08, 2.75, 0.11, 0.10, 6), -1);
    }
  }

  /* ============================================================================
     9. SLIPI SKYLINE CORRIDOR (MENARA PENINSULA 84m, WISMA 77 T1 & T2, WISMA 76,
        MENARA BCA WISMA ASIA, PLAZA SLIPI JAYA, WISMA SLIPI, CITICON, BARITO PACIFIC II, KIMAYA SLIPI)
     ============================================================================ */
  /* Hotel Menara Peninsula (w1050185304, 84 m — 1:1 foto menara_peninsula_ext.jpg!) */
  addDet('w1050185304', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h; // 84 m (koreksi dari OSM 14 m!)
    /* Podium granit terakota (0..12 m) + menara persik-krem 24 lantai + tulang kaca biru-toska tengah + mahkota kaca panorama melebar 4 lantai! */
    LMK.put(matTerra,       ext([safeInset(scaleR(ring, 1.014), 0.50)], 0, 12.0), fid);
    LMK.put(w1SkyGlass,     ext([scaleR(ring, 1.014)], 2.2, 10.2), fid);
    const tRing = scaleR(ring, 0.80);
    LMK.put(matPeninPeach,  ext([safeInset(tRing, 0.50)], 12.0, H - 14.0), fid);
    for (let y = 15.2; y < H - 14.5; y += 3.3) LMK.put(matW77DarkG, ext([scaleR(tRing, 1.006)], y, y + 1.45), fid);
    /* Tulang vertikal kaca biru-toska reflektif di pusat fasad utama */
    const es = longestEdges(tRing, 14);
    for (const e of es.slice(0, 2)) {
      LMK.put(matPullmanTeal, box(e.fr, e.l * 0.5, -0.65, 12.0, Math.min(11.5, e.l * 0.24), H - 25.0, 1.4), fid);
    }
    /* Mahkota kaca panorama 4 lantai melebar (y=70..84 m) + penthouse mekanikal + lis hangat malam */
    LMK.put(matPeninPeach,  ext([scaleR(tRing, 1.06)], H - 14.2, H - 12.6), fid);
    LMK.put(matPullmanTeal, ext([scaleR(tRing, 1.08)], H - 12.6, H - 1.8), fid);
    LMK.put(matPeninPeach,  ext([scaleR(tRing, 1.10)], H - 1.8, H + 0.8), fid);
    LMK.put(lbGlow,         ext([scaleR(tRing, 1.11)], H + 0.8, H + 1.2), fid);
    LMK.put(matAndesite,    ext([scaleR(tRing, 0.62)], H + 0.8, H + 4.8), fid);
    LMK.put(spireM,         cyl(cx, cz, H + 4.8, 9.0, 0.22, 0.08, 6), fid);
    const eWPen = pickEdgeDir(tRing, cx, cz, -1, 0, 12) || es[0];
    if (eWPen) mount3DSignOnEdge(eWPen, H - 1.2, 'MENARA PENINSULA', goldM, 1.55, 0.30, fid, 1.85);
  });

  /* Wisma 77 Tower 1 (w121240655, 68 m — 1:1 foto wisma_77.webp: sirip perak-putih horizontal & kaca biru-hijau gelap + kanopi segitiga + huruf 3D WISMA 77!) */
  addDet('w121240655', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h; // 68 m
    LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], -0.15, 2.6), fid);
    LMK.put(matW77DarkG,  ext([scaleR(ring, 0.986)], 2.6, H - 1.6), fid);
    for (let y = 6.2; y < H - 2.0; y += 3.8) LMK.put(matAluSilver, ext([scaleR(ring, 1.018)], y, y + 0.95), fid);
    LMK.put(matAluSilver, ext([scaleR(ring, 1.024)], H - 1.8, H + 1.4), fid);
    LMK.put(matAndesite,  ext([scaleR(ring, 0.60)], H + 1.2, H + 4.2), fid);
    const eW = pickEdgeDir(ring, cx, cz, -1, 0, 12) || longestEdges(ring, 12)[0];
    if (eW) {
      const fCan = frame(eW.mx + eW.ox * 3.4, eW.mz + eW.oz * 3.4, Math.atan2(eW.oz, eW.ox));
      LMK.put(matAluSilver, box(fCan, 0, 0, 5.2, 6.2, 0.55, 14.0), fid);
      LMK.put(w1SkyGlass,   box(fCan, 0, 0, 5.7, 5.4, 0.22, 12.6), fid);
      mount3DSignOnEdge(eW, H - 0.6, 'WISMA 77', matWhiteClean, 1.45, 0.28, fid, 0.55);
    }
  });

  /* Wisma 77 Tower 2 (w501109540, 84 m — rangka struktural putih membungkus tirai kaca biru-toska cerah + huruf 3D WISMA 77!) */
  addDet('w501109540', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h; // 84 m
    LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], -0.15, 3.0), fid);
    LMK.put(matW77Turq,    ext([scaleR(ring, 0.982)], 3.0, H - 1.8), fid);
    for (let y = 7.2; y < H - 2.2; y += 4.2) LMK.put(matWhiteClean, ext([scaleR(ring, 1.014)], y, y + 0.72), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.022)], H - 2.2, H + 1.6), fid);
    LMK.put(matDarkCharc,  ext([scaleR(ring, 0.58)], H + 1.4, H + 5.0), fid);
    const es = longestEdges(ring, 12);
    for (const e of es.slice(0, 4)) {
      for (const s of [1.2, e.l - 1.2]) LMK.put(matWhiteClean, box(e.fr, s, -0.45, 2.8, 1.85, H - 3.6, 1.1), fid);
    }
    const eW = pickEdgeDir(ring, cx, cz, -1, 0, 12) || es[0];
    if (eW) mount3DSignOnEdge(eW, H - 0.6, 'WISMA 77', matWhiteClean, 1.45, 0.28, fid, 0.55);
  });

  /* Wisma 76 (w121240654, 76 m — menara kaca sian-biru bertulang vertikal putih bertingkat) */
  addDet('w121240654', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.006)], 0, 2.8), fid);
    LMK.put(matAplGlass,   ext([scaleR(ring, 0.988)], 2.8, H - 1.6), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.016)], H - 1.6, H + 1.2), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 0.56)], H + 1.0, H + 5.2), fid);
    const es = longestEdges(ring, 14);
    for (const e of es.slice(0, 2)) {
      LMK.put(matWhiteClean, box(e.fr, e.l * 0.5, -0.68, 2.8, 5.2, H + 2.0, 1.4), fid);
    }
    if (es[0]) {
      const w76Sign = makeLabelSign('wisma76Sign', 'WISMA 76', 'SLIPI · JAKARTA', '#11446b', '#ffffff', '#63c5da');
      placeSignOnEdge(es[0], cx, cz, H - 0.4, Math.min(20, es[0].l * 0.48), 3.2, w76Sign, 1.3);
    }
  });

  /* Menara BCA · Wisma Asia (w495395115, 68 m — official BCA logo + 3D `WISMA ASIA` channel letters + hollow parapet roof!) */
  addDet('w495395115', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], -0.15, 2.8), fid);
    LMK.put(w1SkyGlass,   ext([safeInset(ring, 0.45) || scaleR(ring, 0.96)], 2.8, H - 2.6), fid);
    for (let y = 7.0; y < H - 3.0; y += 4.2) LMK.put(matAluSilver, ext([scaleR(ring, 1.012)], y, y + 0.55), fid);
    LMK.put(spbuBlu,      ext([scaleR(ring, 1.020)], H - 2.8, H + 0.6), fid);
    LMK.put(matCoolGrey,  ext([safeInset(ring, 1.2) || scaleR(ring, 0.92)], H - 0.2, H + 0.15), fid);
    LMK.put(spbuBlu,      hollowParapet(ring, H + 0.5, H + 1.5, 0.16, 0.95), fid);
    LMK.put(matAluSilver, ext([safeInset(ring, 6.0) || scaleR(ring, 0.60)], H + 0.15, H + 3.6), fid);
    const eW = pickEdgeDir(ring, cx, cz, -1, 0, 14) || longestEdges(ring, 14)[0];
    if (eW) {
      mountOfficialOnEdge(eW, H - 0.9, 13.5, 3.4, logoBcaSlipi, spbuBlu, fid, 0.45, 0);
      mount3DSignOnEdge(eW, H + 1.55, 'WISMA ASIA', matWhiteClean, 1.35, 0.28, fid, 0.48);
    }
  });

  /* Plaza Slipi Jaya (w120911811, 22 m — 3D `PLAZA SLIPI JAYA` + official CGV Cinemas logo, sat_dharmais_toto_bca_slipijaya.png!) */
  addDet('w120911811', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], -0.15, 1.6), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.48) || scaleR(ring, 0.94)], 3.4, 12.8), fid);
    LMK.put(matWhiteClean, ext([ring], 1.6, 3.8), fid);
    LMK.put(matWhiteClean, ext([ring], 12.5, H - 2.4), fid);
    LMK.put(spbuBlu,       ext([scaleR(ring, 1.018)], H - 2.8, H - 0.6), fid);
    LMK.put(matCoolGrey,   ext([safeInset(ring, 1.2) || scaleR(ring, 0.92)], H - 0.3, H + 0.14), fid);
    LMK.put(matAluSilver,  hollowParapet(ring, H - 0.6, H + 1.05, 0.16, 0.95), fid);
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 9.5) || scaleR(ring, 0.46)], H + 0.14, H + 2.8), fid);
    const eE = pickEdgeDir(ring, cx, cz, 1, 0, 14) || longestEdges(ring, 14)[0];
    if (eE) {
      mount3DSignOnEdge(eE, H - 2.0, 'PLAZA SLIPI JAYA', matWhiteClean, 1.45, 0.28, fid, 0.48);
      mountOfficialOnEdge(eE, 16.5, 9.2, 2.4, logoCgvSlipi, matDarkCharc, fid, 0.36, -12.0);
    }
  });

  /* Wisma Slipi (w121243102, 58 m — 1:1 sat_harapan_dharmais_zoom.png: polygon-contained GREEN ROOFTOP HELIPAD 'H' + 3D `WISMA SLIPI` + Smartfolks Coffee patio!) */
  addDet('w121243102', ({ r, fid, ring, o, scaleR, cx, cz }) => {
    const H = r.h;
    const uM = (o.u0 + o.u1) * 0.5, vM = (o.v0 + o.v1) * 0.5;
    const wsSafe = safeInset(ring, 2.0) || scaleR(ring, 0.88);
    LMK.put(matAndesite, ext([scaleR(ring, 1.008)], -0.15, 2.4), fid);
    LMK.put(matW77DarkG, ext([safeInset(ring, 0.48) || scaleR(ring, 0.95)], 2.4, H - 1.4), fid);
    for (let y = 2.4; y < H - 1.4; y += 3.6) LMK.put(w1Champ, ext([ring], y, y + 1.65), fid);
    for (const e of edges(ring, 10)) {
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const outS = ((mx - cx) * e.n[0] + (mz - cz) * e.n[1] >= 0) ? 1 : -1;
      for (let s = 2.4; s < e.l - 1.8; s += 5.0) LMK.put(w1Champ, box(e.fr, s, -0.22 * outS, 2.4, 0.58, H - 3.6, 0.46), fid);
    }
    LMK.put(matCoolGrey,   ext([safeInset(ring, 1.2) || scaleR(ring, 0.92)], H - 0.35, H + 0.14), fid);
    LMK.put(w1Champ,       hollowParapet(ring, H - 0.30, H + 1.25, 0.16, 0.95), fid);
    if (boxInsideRing(wsSafe, o, uM, vM - 4.0, 13.5, 13.5)) {
      LMK.put(matCemLawn,    box(o, uM, vM - 4.0, H + 0.16, 13.5, 0.16, 13.5), fid);
      const [hx, hz] = o.P(uM, vM - 4.0);
      LMK.put(matWhiteClean, new THREE.RingGeometry(4.0, 4.6, 24).rotateX(-Math.PI / 2).translate(hx, H + 0.36, hz), fid);
      LMK.put(matWhiteClean, box(o, uM - 1.3, vM - 4.0, H + 0.34, 0.68, 0.06, 4.2), fid);
      LMK.put(matWhiteClean, box(o, uM + 1.3, vM - 4.0, H + 0.34, 0.68, 0.06, 4.2), fid);
      LMK.put(matWhiteClean, box(o, uM,       vM - 4.0, H + 0.34, 3.0,  0.06, 0.68), fid);
    }
    if (boxInsideRing(wsSafe, o, uM, vM + 14.0, 10.5, 7.5)) {
      LMK.put(matDarkCharc,  box(o, uM, vM + 14.0, H + 0.16, 10.5, 2.8, 7.5), fid);
      LMK.put(spireM,        cyl(...o.P(uM, vM + 14.0), H + 3.0, 10.0, 0.22, 0.07, 6), fid);
    }
    const eE = pickEdgeDir(ring, cx, cz, 1, 0, 16);
    if (eE) {
      const fPat = frame(eE.mx + eE.ox * 4.5, eE.mz + eE.oz * 4.5, Math.atan2(eE.oz, eE.ox));
      LMK.put(woodLM, box(fPat, 0, 0, 0.12, 6.4, 0.14, 16.0), fid);
      for (const dv of [-5.2, 0, 5.2]) {
        const [px, pz] = fPat.P(0, dv);
        if (!ctx.roadNear?.(px, pz, -1, 1.0)) {
          LMK.put(matAluSilver,  cyl(px, pz, 0.24, 2.4, 0.05, 0.05, 6), fid);
          LMK.put(matTaCream,    new THREE.ConeGeometry(1.5, 0.5, 8).translate(px, 2.72, pz), fid);
          LMK.put(matDarkCharc,  cyl(px, pz, 0.85, 0.08, 0.55, 0.55, 8), fid);
        }
      }
      mount3DSignOnEdge(eE, H + 0.05, 'WISMA SLIPI', matDarkCharc, 1.45, 0.28, fid, 0.48);
    }
  });

  addDet('w122160048', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], 0, 3.0), fid);
    LMK.put(matW77DarkG,  ext([scaleR(ring, 0.986)], 3.0, H - 2.0), fid);
    for (let y = 7.0; y < H - 2.4; y += 4.0) LMK.put(matAluSilver, ext([scaleR(ring, 1.016)], y, y + 0.65), fid);
    LMK.put(matAluSilver, ext([scaleR(ring, 1.022)], H - 2.0, H + 1.4), fid);
    LMK.put(matDarkCharc, ext([scaleR(ring, 0.56)], H + 1.2, H + 4.8), fid);
    const es = longestEdges(ring, 14);
    if (es[0]) {
      const cSign = makeLabelSign('citiconSign', 'CITICON', 'SLIPI · JAKARTA BARAT', '#182c40', '#ffffff', '#52b8d8');
      placeSignOnEdge(es[0], cx, cz, H - 0.3, Math.min(18, es[0].l * 0.48), 3.2, cSign, 1.25);
    }
  });

  /* Wisma Barito Pacific II (w1331313604, 108 m — menara hijau modern ber-sky-terrace & kisi aluminium!) */
  addDet('w1331313604', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h; // 108 m
    LMK.put(matAndesite,       ext([scaleR(ring, 1.008)], 0, 4.2), fid);
    LMK.put(matSohoBladeGlass, ext([scaleR(ring, 0.984)], 4.2, H - 3.0), fid);
    for (let y = 8.4; y < H - 3.5; y += 4.2) LMK.put(matAluSilver, ext([scaleR(ring, 1.012)], y, y + 0.48), fid);
    /* 3 sky-terrace taman hijau bertingkat ikonik Barito Pacific II */
    for (const ty of [28, 56, 84]) {
      LMK.put(matWhiteClean, ext([scaleR(ring, 1.028)], ty, ty + 0.95), fid);
      LMK.put(matLeafL,      ext([scaleR(ring, 1.018)], ty + 0.95, ty + 3.2), fid);
      LMK.put(matLeafD,      ext([scaleR(ring, 1.024)], ty + 1.6, ty + 2.8), fid);
    }
    LMK.put(matAluSilver, ext([scaleR(ring, 1.022)], H - 3.0, H + 1.6), fid);
    LMK.put(matDarkCharc, ext([scaleR(ring, 0.62)], H + 1.4, H + 5.8), fid);
    LMK.put(lbGlow,       ext([scaleR(ring, 1.026)], H + 1.4, H + 1.9), fid);
    const es = longestEdges(ring, 16);
    if (es[0]) {
      const bpSign = makeLabelSign('baritoSign', 'BARITO PACIFIC II', 'SLIPI GREEN TOWER', '#123d3b', '#ffffff', '#63c27a');
      placeSignOnEdge(es[0], cx, cz, H - 0.8, Math.min(24, es[0].l * 0.50), 3.6, bpSign, 1.3);
    }
  });

  /* Kimaya Slipi Jakarta by Harris (w120908550, 60 m — putih-abu hangat + pita jingga Harris + kolam podium!) */
  addDet('w120908550', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h; // 60 m
    LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], 0, 10.5), fid);
    LMK.put(w1Pool,        ext([scaleR(ring, 0.88)], 10.5, 11.1), fid); // kolam podium hotel
    const tRing = scaleR(ring, 0.78);
    LMK.put(matWhiteClean, ext([tRing], 10.5, H - 1.8), fid);
    for (let y = 14.0; y < H - 2.2; y += 3.4) LMK.put(w1SkyGlass, ext([scaleR(tRing, 1.006)], y, y + 1.45), fid);
    LMK.put(matTaOrange,   ext([scaleR(tRing, 1.024)], H - 2.2, H + 0.6), fid);
    LMK.put(matWhiteClean, ext([scaleR(tRing, 0.55)], H + 0.6, H + 3.4), fid);
    const es = longestEdges(tRing, 12);
    for (const e of es.slice(0, 2)) {
      LMK.put(matTaOrange, box(e.fr, e.l * 0.18, -0.52, 10.5, 2.2, H - 11.0, 0.72), fid);
    }
    if (es[0]) {
      const kSign = makeLabelSign('kimayaSign', 'KIMAYA SLIPI', 'BY HARRIS', '#e66c1f', '#ffffff', '#1e2630');
      placeSignOnEdge(es[0], cx, cz, H - 0.6, Math.min(20, es[0].l * 0.56), 3.2, kSign, 1.35);
    }
  });

  /* ============================================================================
     10. REVISIT NOTABLE LANDMARKS JATIPULO – KOTA BAMBU – SLIPI – KEMANGGISAN – PETAMBURAN – PEJOMPONGAN
         (1:1 FOTO REFERENSI: WISMA 81 TOTO, KAPAL API COSMAS GOZALI, DINAS TEKNIS JATIBARU,
          POLRES METRO JAKBAR, PLN PUSENLIS, UPDL PLN, DINAS PERTAMANAN DKI, TWIN PLAZA,
          PASAR SLIPI/PINTU AIR/LONTAR, RUSUN PETAMBURAN + LAPANGAN, STIA LAN, BETHEL, REGINA PACIS)
     ============================================================================ */
  const matPlnCyan  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x0099cc, roughness: 0.36, metalness: 0.16 }), 'plnCyan',  { scale: 0.44, wetK: 0.18 });
  const matRawConc  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa6a39b, roughness: 0.72, metalness: 0.04 }), 'rawConc',  { scale: 0.38, wetK: 0.26 });
  const matBniTeal  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x006b76, roughness: 0.42, metalness: 0.14 }), 'bniTeal',  { scale: 0.42, wetK: 0.20 });

  /* A) WISMA 81 / TOTO TOWER SLIPI (w505191630, 92 m — 1:1 foto wisma81_toto.webp, PT Airmas Asri, GREENSHIP Platinum!)
        Dua bilah kaca biru-tua reflektif terpisah core perak + podium sirip aluminium bergelombang tema tetesan air + logo TOTO! */
  addDet('w505191630', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = r.h; // 92 m
    const f = frame(cx, cz, o.a);
    const L = Math.max(28, o.u1 - o.u0), W = Math.max(24, o.v1 - o.v0);
    /* Lobi bawah ganda kaca hangat + kanopi putih kantilever */
    LMK.put(matAndesite,   ext([scaleR(ring, 1.006)], 0, 1.6), fid);
    LMK.put(w1Champ,       ext([scaleR(ring, 0.94)], 1.6, 8.2), fid);
    LMK.put(w1SkyGlass,    ext([scaleR(ring, 0.96)], 1.8, 7.6), fid);
    /* Core perak tengah & dua bilah menara kaca biru-tua Low-E vertikal tinggi (y=8.2..92 m) */
    LMK.put(matAluSilver,  box(f, 0, 0, 8.2, L * 0.24, H - 9.8, W * 0.78), fid);
    for (const sd of [-1, 1]) {
      const slW = L * 0.34, slD = W * 0.86, offU = sd * (L * 0.26);
      LMK.put(matW77DarkG,  box(f, offU, 0, 8.2, slW, H - 8.2, slD), fid);
      LMK.put(matAluSilver, box(f, offU, 0, H - 0.8, slW + 0.5, 1.4, slD + 0.5), fid);
      /* Mullion vertikal ramping kaca curtain wall */
      for (let dv = -slD * 0.44; dv <= slD * 0.44; dv += 3.2) {
        LMK.put(matAluSilver, box(f, offU + sd * (slW * 0.5 + 0.14), dv, 8.6, 0.22, H - 9.4, 0.18), fid);
      }
    }
    /* Podium sirip aluminium bergelombang "water-drop wave" menonjol (y=8.2..27 m) di sisi depan + kanopi putih! */
    const es = longestEdges(ring, 18);
    if (es[0]) {
      const e0 = es[0], pW = Math.min(34, e0.l * 0.54);
      LMK.put(matWhiteClean, box(e0.fr, e0.l * 0.5, -4.6, 7.8, pW + 3.0, 0.52, 6.2), fid); // kanopi masuk putih
      LMK.put(matDarkCharc,  box(e0.fr, e0.l * 0.5, -1.8, 8.4, pW, 18.8, 4.4), fid);
      /* 26 sirip vertikal aluminium dengan profil gelombang sinusoidal khas foto Wisma 81 TOTO! */
      const nFin = 26;
      for (let k = 0; k < nFin; k++) {
        const u = e0.l * 0.5 - pW * 0.48 + (k / (nFin - 1)) * (pW * 0.96);
        const wave = Math.sin((k / (nFin - 1)) * Math.PI * 2.0) * 0.85;
        LMK.put(matAluSilver, box(e0.fr, u, -4.2 - wave * 0.45, 8.4, 0.28, 19.0, 1.15 + Math.abs(wave) * 0.5), fid);
      }
      const eWToto = pickEdgeDir(ring, cx, cz, -1, 0, 14) || e0;
      mount3DSignOnEdge(eWToto, 26.8, 'TOTO', matWhiteClean, 1.85, 0.32, fid, 4.5);
      mount3DSignOnEdge(eWToto, H - 0.2, 'TOTO WISMA 81', matWhiteClean, 1.55, 0.30, fid, 0.65);
    }
    LMK.put(matDarkCharc, box(f, 0, 0, H, L * 0.46, 3.6, W * 0.48), fid);
  });

  /* B) KAPAL API GROUP GLOBAL HQ (w493636125 Gedung B 28m & w493636133 Gedung A 22m — 1:1 foto kapal_api.jpg, Atelier Cosmas Gozali!)
        Beton ekspos panel geometris miring "biji kopi merekah" + kisi kayu jati horizontal + kanopi kaca toska + pohon atap! */
  const KIT = civicKit(ctx), { bed } = flowerKit(ctx), EXTRA_TREES = (ctx.state.EXTRA_TREES ||= []), gearShade = KIT.solid(0x8c8f8c, 'lbLouver', 0.7), gearSteel = KIT.solid(0xaab2b8, 'reSteel', 0.4, 0.45);
  const buildKapalApi = (id, isGedungB) => {
    addDet(id, ({ r, fid, ring, scaleR, cx, cz }) => {
      const H = r.h;
      LMK.put(matAndesite,  ext([scaleR(ring, 1.006)], 0, 1.6), fid);
      LMK.put(matRawConc,   ext([scaleR(ring, 0.986)], 1.6, H - 1.2), fid);
      LMK.put(matRawConc,   ext([scaleR(ring, 1.012)], H - 1.2, H + 0.6), fid);
      /* Kanopi kaca biru-toska kantilever & pohon rimbun di atap persis foto Atelier Cosmas Gozali! */
      /* Roof terrace: timber deck, pergola, planted troughs and real trees, plant at the back */
      {
        const roof = safeInset(ring, 1.2) || scaleR(ring, 0.9), f0 = frame(cx, cz, dominantWallAngle(ring)), put = (m, g) => LMK.put(m, g, fid);
        put(KIT.deck, ext([roof], H + 0.6, H + 0.75)); put(matRawConc, hollowParapet(ring, H + 0.5, H + 1.5, 0, 0.35)); put(woodLM, box(f0, 0, -3.4, H + 0.75, 10, 0.14, 5.6));
        for (const u of [-4.4, 4.4]) for (const v of [-5.6, -1.2]) put(woodLM, box(f0, u, v, H + 0.85, 0.2, 2.6, 0.2)); for (let u = -4.6; u <= 4.7; u += 0.6) put(woodLM, box(f0, u, -3.4, H + 3.45, 0.12, 0.2, 5.2));
        for (const u of [-3.4, 0, 3.4]) bed(f0, u, 0.6, H + 0.75, 2.6, 0.9, u > 0 ? 1 : 2);
        for (const [u, v, sp] of [[-6.6, -5, 'tabebuya_yel'], [6.6, -5, 'semak_tropis'], [-6.6, 0.4, 'semak_tropis'], [6.6, 0.4, 'tabebuya']]) { const [x, z] = f0.P(u, v); put(KIT.brick, box(f0, u, v, H + 0.7, 1.5, 0.75, 1.5)); EXTRA_TREES.push([x, z, sp, 0.34, 0, 2, H + 1.4]); }
        for (const u of [-5, 0, 5]) { put(KIT.white, box(f0, u, 5.2, H + 0.75, 2.2, 1.3, 1.5)); put(matDarkCharc, cyl(...f0.P(u, 5.2), H + 2.05, 0.1, 0.55, 0.55, 12)); }
      }
      /* Panel beton ekspos menonjol miring (biji kopi merekah) + kisi kayu jati horizontal */
      const es = longestEdges(ring, 14);
      for (const e of es.slice(0, 4)) {
        for (let y = 3.2; y < H - 3.0; y += 4.6) {
          for (let s = 3.5; s < e.l - 3.5; s += 6.2) {
            const tilt = ((Math.round(s + y) % 2 === 0) ? 1 : -1) * 0.18;
            const gPan = new THREE.BoxGeometry(4.8, 3.6, 1.15).rotateX(tilt).rotateY(e.fr.ry);
            const [px, pz] = e.fr.P(s, -0.52);
            gPan.translate(px, y + 1.8, pz);
            LMK.put(matRawConc, gPan, fid);
          }
        }
        /* Kisi bilah kayu jati horizontal di sayap kanan fasad */
        for (let y = 3.0; y < H - 1.8; y += 1.05) {
          LMK.put(woodLM, box(e.fr, e.l * 0.82, -0.48, y, e.l * 0.24, 0.24, 0.55), fid);
        }
      }
      if (isGedungB && es[0]) {
        const kaSign = makeLabelSign('kapalApiSign', 'KAPAL API GROUP', 'PT SANTOS JAYA ABADI · JATIBARU', '#2c1e16', '#f7e3b5', '#c83424');
        for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 0.6, Math.min(20, eg.l * 0.62), 2.8, kaSign, 1.35);
      }
    });
  };
  buildKapalApi('w493636125', true);
  buildKapalApi('w493636133', false);

  /* C) KOMPLEKS DINAS TEKNIS JATIBARU: DCKTRP DKI (w492512037, 62m), GEDUNG PARKIR (w492512013, 36m),
        DINAS PERUMAHAN DKI (w492512057, 34m), & MASJID AL-AMANAH (w492512041) */
  addDet('w492512037', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], 0, 2.4), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 0.990)], 2.4, H - 1.6), fid);
    for (let y = 6.0; y < H - 2.4; y += 3.8) {
      LMK.put(matW77DarkG,  ext([scaleR(ring, 0.998)], y, y + 1.8), fid);
      LMK.put(matAluSilver, ext([scaleR(ring, 1.016)], y + 1.8, y + 2.25), fid);
    }
    LMK.put(spbuBlu,       ext([scaleR(ring, 1.020)], H - 2.0, H - 0.5), fid);
    LMK.put(KIT.deck, ext([ring], H - 0.5, H + 0.1), fid); LMK.put(matWhiteClean, hollowParapet(ring, H - 0.5, H + 1.3, 0.3, 0.6), fid);
    { const f0 = frame(cx, cz, dominantWallAngle(ring)), put = (m, g) => LMK.put(m, g, fid); put(matCoolGrey, box(f0, 0, 0, H, 15, 4.2, 10)); put(KIT.deck, box(f0, 0, 0, H + 4.2, 15.6, 0.25, 10.6)); for (const u of [-5, 0, 5]) put(matDarkCharc, box(f0, u, 5.05, H + 0.8, 2.6, 2.6, 0.1)); put(matAluSilver, cyl(cx, cz, H + 4.4, 9, 0.12, 0.05, 6)); roofGear(ctx, KIT, put, ring, H + 0.1, f0.a, { step: 12, shade: gearShade, steel: gearSteel, skip: (u, v) => Math.abs(u) < 12 && Math.abs(v) < 9 }); }
    const es = longestEdges(ring, 16);
    if (es[0]) {
      const dtSign = makeLabelSign('dinasTeknisSign', 'DINAS CIPTA KARYA DKI', 'TATA RUANG & PERTANAHAN · JATIBARU', '#123e7a', '#ffffff', '#e6b832');
      for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 0.9, Math.min(24, eg.l * 0.48), 3.2, dtSign, 1.35);
    }
  });
  addDet('w492512013', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(matAndesite, ext([scaleR(ring, 1.006)], 0, 1.6), fid);
    LMK.put(matCoolGrey, ext([scaleR(ring, 0.992)], 1.6, H - 0.8), fid);
    for (let y = 4.6; y < H - 1.2; y += 3.4) LMK.put(matDarkCharc, ext([scaleR(ring, 0.998)], y, y + 1.35), fid);
    /* Open top deck: kerbed slab, marked bays with cars, stair heads and plant */
    const f0 = frame(cx, cz, dominantWallAngle(ring)), put = (m, g) => LMK.put(m, g, fid), safe = safeInset(ring, 4);
    const inside = (x, z) => { let c = false; for (let i = 0, j = safe.length - 1; i < safe.length; j = i++) if ((safe[i][1] > z) !== (safe[j][1] > z) && x < (safe[j][0] - safe[i][0]) * (z - safe[i][1]) / (safe[j][1] - safe[i][1]) + safe[i][0]) c = !c; return c; };
    put(KIT.deck, ext([ring], H - 0.8, H)); put(matCoolGrey, hollowParapet(ring, H - 0.8, H + 1.1, 0.15, 0.4));
    put(matCoolGrey, box(f0, 0, 0, H, 13, 3.6, 8)); put(KIT.deck, box(f0, 0, 0, H + 3.6, 13.6, 0.25, 8.6)); for (const u of [-4, 0, 4]) { put(matDarkCharc, box(f0, u, 4.05, H + 0.6, 2, 2.2, 0.1)); put(gearSteel, cyl(...f0.P(u, 0), H + 3.85, 1.6, 0.9, 0.9, 12)); }
    let k = 0; for (const v of [-19, -12, 12, 19]) for (let u = -24; u <= 24; u += 2.7, k++) { const [x, z] = f0.P(u, v); if (!safe || !inside(x, z) || !inside(...f0.P(u, v - 2.6)) || !inside(...f0.P(u, v + 2.6))) continue; put(KIT.white, box(f0, u - 1.35, v, H, 0.1, 0.05, 4.8)); if (k * 7 % 5 < 2) KIT.car(x, z, f0.ry + Math.PI / 2, H + 0.02, k); }
  });
  addDet('w492512057', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h, glassCore = safeInset(ring, 0.48) || scaleR(ring, 0.94);
    LMK.put(w1SkyGlass,    ext([glassCore], 1.8, H - 1.4), fid);
    LMK.put(matWhiteClean, ext([ring], 0, 4.2), fid);
    for (let y = 5.8; y < H - 1.6; y += 3.6) LMK.put(matWhiteClean, ext([ring], y, Math.min(H - 1.2, y + 2.0)), fid);
    LMK.put(matPolriNavy,  ext([scaleR(ring, 1.018)], H - 1.8, H - 0.4), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.020)], H - 0.4, H + 0.9), fid);
    const es = longestEdges(ring, 16);
    if (es[0]) {
      const dpSign = makeLabelSign('dinasPerumSign', 'DINAS PERUMAHAN DKI', 'PEMPROV DKI JAKARTA', '#18427a', '#ffffff', '#f0b832');
      placeSignOnEdge(es[0], cx, cz, H - 0.8, Math.min(20, es[0].l * 0.45), 2.8, dpSign, 1.25);
    }
  });
  addDet('w492512041', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(matWhiteClean, ext([scaleR(ring, 0.994)], 0, H - 0.5), fid);
    LMK.put(matHarkitTeal, ext([scaleR(ring, 1.016)], H - 1.0, H + 0.4), fid);
    /* Kubah hijau zamrud beriga + menara ramping Masjid Al-Amanah */
    LMK.put(matWhiteClean, cyl(cx, cz, H + 0.3, 2.2, 8.8, 9.2, 16), fid);
    LMK.put(matBpGrn,      new THREE.SphereGeometry(8.6, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.82, 1).translate(cx, H + 2.4, cz), fid);
    LMK.put(goldM,         cyl(cx, cz, H + 9.2, 2.8, 0.14, 0.06, 6), fid);
    LMK.put(matWhiteClean, cyl(cx + 16, cz - 14, 0, 22.0, 1.6, 2.0, 10), fid);
    LMK.put(matBpGrn,      new THREE.SphereGeometry(1.8, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(cx + 16, 22.0, cz - 14), fid);
  });

  /* D) POLRES METRO JAKARTA BARAT (w497089957, 38 m — 1:1 foto polres_jakbar.jpg!)
        Sayap depan Satreskrim 4 lantai krem-putih berplint abu-biru + kanopi putih lengkung + papan kuning SATUAN RESERSE KRIMINAL
        + menara utama Mako 10 lantai perak-biru di belakangnya bertuliskan POLRES METRO JAKARTA BARAT! */
  addDet('w497089957', ({ r, fid, ring, o, cx, cz, scaleR }) => {
    const H = r.h; // 38 m
    const f = frame(cx, cz, o.a);
    const L = Math.max(30, o.u1 - o.u0), W = Math.max(24, o.v1 - o.v0);
    /* Sayap depan Satreskrim 4 lantai (0..15 m) persis foto JPNN: dasar abu-biru + badan krem-putih + jendela gelap */
    LMK.put(matVerandaBlu, ext([scaleR(ring, 1.006)], 0, 4.8), fid);
    LMK.put(matTaCream,    ext([scaleR(ring, 0.992)], 4.8, 15.2), fid);
    for (const y of [6.4, 10.6]) LMK.put(matW77DarkG, ext([scaleR(ring, 1.002)], y, y + 2.1), fid);
    LMK.put(matWhiteClean, ext([scaleR(ring, 1.014)], 15.0, 16.0), fid);
    /* Menara utama Mako 10 lantai (15..38 m) bergaris perak-putih & pita kaca biru cerah */
    const tRing = scaleR(ring, 0.64);
    LMK.put(matAluSilver,  ext([tRing], 15.0, H - 1.2), fid);
    for (let y = 18.0; y < H - 2.0; y += 3.6) LMK.put(matPlnCyan, ext([scaleR(tRing, 1.008)], y, y + 1.6), fid);
    LMK.put(matPolriNavy,  ext([scaleR(tRing, 1.018)], H - 1.8, H + 0.8), fid);
    const es = longestEdges(ring, 16);
    if (es[0]) {
      const e0 = es[0];
      /* Kanopi carport lengkung putih + papan kuning SATUAN RESERSE KRIMINAL POLRES METRO JAKARTA BARAT */
      LMK.put(matWhiteClean, box(e0.fr, e0.l * 0.5, -4.4, 3.6, 18.0, 0.36, 6.2), fid);
      const resSign = makeLabelSign('polresResSign', 'SATUAN RESERSE KRIMINAL', 'POLRES METRO JAKARTA BARAT', '#f2c21a', '#162030', '#162030');
      placeSignOnEdge(e0, cx, cz, 5.4, Math.min(24, e0.l * 0.52), 2.3, resSign, 1.15);
      const makoSign = makeLabelSign('polresMakoSign', 'POLRES METRO JAKARTA BARAT', 'POLDA METRO JAYA', '#283647', '#ffffff', '#f2c21a');
      for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 0.5, Math.min(22, eg.l * 0.42), 3.0, makoSign, 1.35);
    }
    void f; void L; void W;
  });

  /* E) UPDL JAKARTA PLN CORPORATE UNIVERSITY (w121239712, 24 m) */
  const buildPlnCampus = (id, title, sub) => {
    addDet(id, ({ r, fid, ring, scaleR, cx, cz }) => {
      const H = r.h;
      LMK.put(matAndesite,   ext([scaleR(ring, 1.008)], 0, 1.8), fid);
      LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.48) || scaleR(ring, 0.94)], 2.2, H - 1.8), fid);
      LMK.put(matWhiteClean, ext([ring], 1.8, 5.2), fid);
      for (let y = 7.05; y < H - 1.8; y += 3.8) LMK.put(matWhiteClean, ext([ring], y, Math.min(H - 1.4, y + 1.95)), fid);
      /* Pita mahkota khas PLN: biru sian listrik + kuning petir */
      LMK.put(matPlnCyan,    ext([scaleR(ring, 1.018)], H - 2.2, H - 0.6), fid);
      LMK.put(spbuYel,       ext([scaleR(ring, 1.022)], H - 0.6, H - 0.1), fid);
      LMK.put(matWhiteClean, ext([scaleR(ring, 1.022)], H - 0.1, H + 0.8), fid);
      /* Rooftop coworking garden & pergola hijau (khusus PLN Pusenlis / UPDL) */
      LMK.put(matLeafL,      ext([scaleR(ring, 0.52)], H + 0.7, H + 1.6), fid);
      LMK.put(matAluSilver,  ext([scaleR(ring, 0.30)], H + 1.5, H + 4.0), fid);
      const es = longestEdges(ring, 16);
      if (es[0]) {
        const pSign = makeLabelSign('pln_' + id, title, sub, '#0088b8', '#ffffff', '#f4c425');
        for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 1.1, Math.min(24, eg.l * 0.48), 3.0, pSign, 1.3);
      }
    });
  };
  // Public exterior and grounds only. One FID across all roof sections.
  addDet('w122152161', site=>buildPusenlis(ctx,site,{
    body:matTaCream, trim:matAluSilver, blue:matRoofBlue,
    stone:matAndesite, dark:matDarkCharc, roof:matVerandaBlu,
    glass:matW77DarkG, pave:stoneLM,
  }));
  addDet('w495395305', site=>buildTubunOffice(ctx,site,{
    body:matTaCream, trim:matAluSilver, stone:matAndesite,
    roof:matVerandaBlu, glass:matW77DarkG,
  }));
  buildPlnCampus('w121239712', 'UPDL JAKARTA · PLN', 'PLN CORPORATE UNIVERSITY · SLIPI');

  /* F) DINAS PERTAMANAN & HUTAN KOTA PROVINSI DKI JAKARTA (w155112811, 18 m — biofilik rimbun!) */
  addDet('w155112811', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.48) || scaleR(ring, 0.94)], 1.6, H - 1.6), fid);
    LMK.put(matWhiteClean, ext([ring], 0, 4.2), fid);
    for (let y = 4.2; y < H - 2.4; y += 4.2) {
      LMK.put(matWhiteClean, ext([ring], y + 1.9, Math.min(H - 1.2, y + 4.2)), fid);
      LMK.put(matLeafL,      ext([scaleR(ring, 1.022)], y - 0.4, y + 0.5), fid); // teras tanaman hijau tiap lantai
    }
    LMK.put(matTerra, ext([scaleR(ring, 1.024)], H - 1.2, H + 1.4), fid);
    const es = longestEdges(ring, 14);
    if (es[0]) {
      const thSign = makeLabelSign('dinasTamanSign', 'DINAS PERTAMANAN & HUTAN KOTA', 'PROVINSI DKI JAKARTA · KS TUBUN', '#1f6e3c', '#ffffff', '#e6c24a');
      for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 1.6, Math.min(24, eg.l * 0.62), 2.8, thSign, 1.3);
    }
  });

  /* G) HOTEL TWIN PLAZA TOMANG (w122160058, 88 m) & JAKARTA INTERNATIONAL TOWER (w1331293709, 84 m) */
  addDet('w122160058', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], 0, 3.5), fid);
    LMK.put(w1Champ,      ext([scaleR(ring, 0.992)], 3.5, H - 2.4), fid);
    for (let y = 7.5; y < H - 3.0; y += 3.6) LMK.put(matW77DarkG, ext([scaleR(ring, 0.999)], y, y + 1.65), fid);
    LMK.put(matTaCream,   ext([scaleR(ring, 1.032)], H - 2.6, H + 1.0), fid);
    LMK.put(matTerra,     ext([scaleR(ring, 0.72)], H + 1.0, H + 5.2), fid);
    const es = longestEdges(ring, 12);
    if (es[0]) {
      const tpSign = makeLabelSign('twinPlazaSign', 'TWIN PLAZA HOTEL', 'TOMANG · JAKARTA', '#6e3426', '#f7e5be', '#d8b454');
      for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 0.8, Math.min(20, eg.l * 0.75), 3.2, tpSign, 1.35);
    }
  });
  addDet('w1331293709', ({ r, fid, ring, scaleR, cx, cz }) => {
    const H = r.h;
    LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], 0, 3.2), fid);
    LMK.put(matAplGlass,  ext([scaleR(ring, 0.986)], 3.2, H - 1.8), fid);
    for (let y = 7.4; y < H - 2.2; y += 4.0) LMK.put(matAluSilver, ext([scaleR(ring, 1.014)], y, y + 0.58), fid);
    LMK.put(matAluSilver, ext([scaleR(ring, 1.022)], H - 1.8, H + 1.6), fid);
    LMK.put(matDarkCharc, ext([scaleR(ring, 0.56)], H + 1.5, H + 5.0), fid);
    const es = longestEdges(ring, 14);
    if (es[0]) {
      const jiSign = makeLabelSign('jitSign', 'JAKARTA INTL TOWER', 'SLIPI · S. PARMAN', '#133859', '#ffffff', '#63c5da');
      for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 0.3, Math.min(22, eg.l * 0.56), 3.4, jiSign, 1.3);
    }
  });

  /* H) PASAR SLIPI (w120910680), PASAR PINTU AIR (w315562271), & PASAR LONTAR KEBON MELATI (w155110132)
        Upgraded from plain stacked boxes into genuine architectural Perumda Pasar Jaya market halls:
        recessed retail ground arcade, rhythmic structural pilasters, upper ventilation louvers, standing-seam roof ribs,
        ventilated clerestory monitor with structural trusses, screened MEP yard, & grounded cantilevered entrance portico! */
  const buildPasarJaya = (id, title, accentMat) => {
    addDet(id, ({ r, fid, ring, scaleR, cx, cz, o }) => {
      const H = Math.max(9.5, r.h);
      const yArcade = 4.2;
      const bDepth = Math.max(8, Math.min(o.u1 - o.u0, o.v1 - o.v0));
      const ribLen = Math.max(6, bDepth - 4.0);
      /* Grounded plinth + recessed dark retail arcade base + upper articulated plaster body */
      LMK.put(matAndesite,  ext([scaleR(ring, 1.008)], -0.15, 0.65), fid);
      LMK.put(matDarkCharc, ext([safeInset(scaleR(ring, 0.974), 0.50)], 0.65, yArcade), fid);
      LMK.put(w1SkyGlass,   ext([scaleR(ring, 0.974)], 0.95, yArcade - 0.55), fid);
      LMK.put(matTaCream,   ext([scaleR(ring, 0.992)], yArcade, H - 1.5), fid);
      /* Accent corporate spandrel fascia + stepped aluminum cornice + perimeter parapet wall */
      LMK.put(accentMat,    ext([scaleR(ring, 1.016)], H - 2.1, H - 0.55), fid);
      LMK.put(matCoolGrey,  ext([scaleR(ring, 1.014)], H - 0.55, H + 0.25), fid);
      LMK.put(matAndesite,  ext([scaleR(ring, 0.985)], H + 0.25, H + 0.85), fid);
      LMK.put(matCoolGrey,  ext([scaleR(ring, 0.945)], H + 0.25, H + 0.52), fid);
      /* Clerestory roof monitor with standing-seam roof cap + continuous glazing + screened MEP unit */
      LMK.put(matDarkCharc, ext([scaleR(ring, 0.58)], H + 0.50, H + 1.05), fid);
      LMK.put(w1SkyGlass,   ext([scaleR(ring, 0.59)], H + 1.05, H + 2.15), fid);
      LMK.put(matAluSilver, ext([scaleR(ring, 0.62)], H + 2.15, H + 2.65), fid);
      LMK.put(matDarkCharc, ext([scaleR(ring, 0.56)], H + 2.65, H + 2.95), fid);
      const es = longestEdges(ring, 12);
      for (let ei = 0; ei < Math.min(4, es.length); ei++) {
        const e = es[ei];
        /* Structural bay pilasters from grounded plinth to cornice + recessed upper louver windows */
        const nBays = Math.max(3, Math.round(e.l / 5.8));
        const bw = e.l / nBays;
        for (let bi = 0; bi <= nBays; bi++) {
          const u = bi * bw;
          LMK.put(matTaCream, box(e.fr, u, -0.34, 0.0, 0.62, H - 0.3, 0.72), fid);
          LMK.put(accentMat,  box(e.fr, u, -0.42, 0.65, 0.68, yArcade - 0.65, 0.16), fid);
          if (bi < nBays) {
            const um = u + bw * 0.5;
            LMK.put(matDarkCharc, box(e.fr, um, -0.14, yArcade + 1.15, bw - 1.1, Math.max(1.4, H - yArcade - 3.6), 0.26), fid);
            LMK.put(matCoolGrey,  box(e.fr, um, -0.26, yArcade + 1.65, bw - 1.3, 0.18, 0.28), fid);
            LMK.put(matCoolGrey,  box(e.fr, um, -0.26, yArcade + 2.45, bw - 1.3, 0.18, 0.28), fid);
            /* Roof transverse standing-seam ribs spanning cleanly inside upper roof slab */
            if (ei === 0) {
              LMK.put(matCoolGrey, box(e.fr, um, ribLen * 0.5 + 1.5, H + 0.54, 0.22, 0.22, ribLen), fid);
            }
          }
        }
        /* Continuous perimeter parapet coping cap + cantilevered front market entrance portico canopy */
        LMK.put(matDarkCharc, box(e.fr, e.l * 0.5, -0.10, H + 0.82, e.l + 0.4, 0.18, 0.42), fid);
        if (ei === 0) {
          const cW = Math.min(18.0, e.l * 0.36);
          LMK.put(matDarkCharc, box(e.fr, e.l * 0.5, -2.1, yArcade + 0.05, cW, 0.38, 3.8), fid);
          LMK.put(accentMat,    box(e.fr, e.l * 0.5, -3.95, yArcade + 0.15, cW + 0.2, 0.54, 0.22), fid);
          for (const du of [-cW * 0.44, 0, cW * 0.44]) {
            const [px, pz] = e.fr.P(e.l * 0.5 + du, -3.55);
            LMK.put(matAndesite, cyl(px, pz, -0.15, 0.65, 0.26, 0.28, 8), fid);
            LMK.put(matCoolGrey, cyl(px, pz,  0.50, yArcade - 0.42, 0.15, 0.16, 8), fid);
          }
        }
      }
      if (es[0]) {
        const psSign = makeLabelSign('pj_' + id, title, 'PERUMDA PASAR JAYA', '#184b85', '#ffffff', '#e66c1f');
        for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 1.25, Math.min(20, eg.l * 0.46), 2.4, psSign, 1.25);
      }
    });
  };
  buildPasarJaya('w120910680', 'PASAR SLIPI', matTaOrange);
  buildPasarJaya('w315562271', 'PASAR PINTU AIR', matHarkitTeal);
  buildPasarJaya('w155110132', 'PASAR LONTAR KEBON MELATI', spbuBlu);

  /* I) RUMAH SUSUN PETAMBURAN (6 blok: w500037697..702 + Lapangan Olahraga w496830040) & RUSUN BENDUNGAN HILIR II (w155115834) */
  const RUSUN_ACC = [matRusunCoral, matRusunMint, matRusunYel, matPlnCyan, matTaOrange, matRusunCoral];
  ['w500037697', 'w500037698', 'w500037699', 'w500037700', 'w500037701', 'w500037702', 'w155115834'].forEach((rid, idx) => {
    addDet(rid, ({ r, fid, ring, scaleR }) => {
      const H = r.h;
      LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.48) || scaleR(ring, 0.94)], 1.4, H - 1.2), fid);
      LMK.put(matWhiteClean, ext([ring], 0, 3.6), fid);
      for (let y = 3.6; y < H - 1.8; y += 3.3) {
        LMK.put(matWhiteClean, ext([ring], y + 1.4, Math.min(H - 0.8, y + 3.3)), fid);
        LMK.put(matCoolGrey,   ext([scaleR(ring, 1.012)], y - 0.35, y), fid);
      }
      LMK.put(RUSUN_ACC[idx % RUSUN_ACC.length], ext([scaleR(ring, 1.018)], H - 1.4, H - 0.2), fid);
      LMK.put(rid === 'w155115834' ? matCoolGrey : matTerra, ext([scaleR(ring, 0.97)], H - 0.2, H + 1.8), fid);
    });
  });
  /* Lapangan Olahraga Rumah Susun Petamburan (w496830040): lapangan basket/futsal komunitas nyata warna biru-hijau! */
  addDet('w496830040', ({ fid, o, cx, cz }) => {
    const f = frame(cx, cz, o.a);
    const L = Math.max(20, o.u1 - o.u0 - 1.5), W = Math.max(16, o.v1 - o.v0 - 1.5);
    LMK.put(matCourtGreen, box(f, 0, 0, 0.04, L, 0.12, W), fid);
    LMK.put(matCourtBlue,  box(f, 0, 0, 0.12, L - 3.2, 0.08, W - 3.2), fid);
    LMK.put(matWhiteClean, box(f, 0, 0, 0.18, 0.32, 0.04, W - 3.4), fid);
    for (const sx of [-L * 0.45, L * 0.45]) for (const sz of [-W * 0.45, W * 0.45]) {
      const [px, pz] = f.P(sx, sz);
      LMK.put(spireM, cyl(px, pz, 0.1, 7.2, 0.10, 0.06, 6), fid);
      LMK.put(lbGlow, box(frame(px, pz, f.a), 0, 0, 7.2, 0.6, 0.28, 0.4), fid);
    }
  });

  /* J) KAMPUS STIA LAN / GRAHA WISESA / BALAI BAHASA PEJOMPONGAN + BETHEL PETAMBURAN + SALTEK + RS PATRIA IKKT + PUSDIKLAT BNI + REGINA PACIS */
  const buildCivicTerra = (id, title, sub, bandMat, roofMat = matTerra) => {
    addDet(id, ({ r, fid, ring, scaleR, cx, cz }) => {
      const H = r.h;
      LMK.put(matAndesite,   ext([scaleR(ring, 1.006)], 0, 1.4), fid);
      LMK.put(w1SkyGlass,    ext([safeInset(ring, 0.48) || scaleR(ring, 0.94)], 2.0, H - 1.8), fid);
      LMK.put(matWhiteClean, ext([ring], 1.4, 4.4), fid);
      for (let y = 6.2; y < H - 1.8; y += 3.8) LMK.put(matWhiteClean, ext([ring], y, Math.min(H - 1.6, y + 2.0)), fid);
      LMK.put(bandMat,       ext([scaleR(ring, 1.018)], H - 2.0, H - 0.5), fid);
      LMK.put(roofMat,       ext([scaleR(ring, 0.96)], H - 0.5, H + 2.2), fid);
      const es = longestEdges(ring, 14);
      if (title && es[0]) {
        const cSign = makeLabelSign('civ_' + id, title, sub, '#19355c', '#ffffff', '#e5be49');
        for (const eg of es.slice(0, 2)) placeSignOnEdge(eg, cx, cz, H - 1.1, Math.min(22, eg.l * 0.52), 2.8, cSign, 1.25);
      }
    });
  };
  buildCivicTerra('w122152099', 'POLITEKNIK STIA LAN', 'LEMBAGA ADMINISTRASI NEGARA RI', matPolriNavy);
  buildCivicTerra('w155112815', 'GRAHA WISESA · LAN RI', 'PEJOMPONGAN · JAKARTA PUSAT', matPolriNavy);
  buildCivicTerra('w496829943', null, null, matVerandaBlu);
  buildCivicTerra('w496829676', 'GBI PETAMBURAN', 'GEREJA BETHEL INDONESIA', matMaroon);
  buildCivicTerra('w496829688', 'STT BETHEL INDONESIA', 'PETAMBURAN · JAKARTA', matPolriNavy);
  buildCivicTerra('w156918903', 'PT SALTEK · KOTA BAMBU', 'KOMPLEKS NIAGA SLIPI I', spbuBlu, matAluSilver);
  buildCivicTerra('w156919180', 'RS PATRIA IKKT', 'RUMAH SAKIT · SLIPI', matHarkitTeal, matCoolGrey);
  buildCivicTerra('w122159982', 'PUSDIKLAT BNI', 'BNI CORPORATE UNIVERSITY', matBniTeal, matTaOrange);
  buildCivicTerra('w487352808', 'SMP & SMA REGINA PACIS', 'JAKARTA BARAT', matPolriNavy);

  /* J) POS DAMKAR KOTA BAMBU SELATAN (w495395080), Street View Apr 2025: 2 lantai, 3 bay truk terbuka menghadap timur
        dengan kolom merah, limasan terakota, tandon hitam di menara baja merah (posisi tandon: perkiraan). */
  addDet('w495395080', ({ r, fid, ring }) => {
    const H = r.h, yF = 3.9, bayD = 9.0;
    const eF = edges(ring, 6).reduce((b, e) => (e.n[0] > b.n[0] ? e : b)), fr = eF.fr, l = eF.l;
    const depth = Math.max(...ring.map(p => (p[0] - fr.cx) * fr.v[0] + (p[1] - fr.cz) * fr.v[1]));
    LMK.put(matWhiteClean, ext([ring], yF, H), fid);
    LMK.put(matWhiteClean, box(fr, l / 2, bayD + (depth - bayD) / 2, -0.15, l - 0.6, yF + 0.15, depth - bayD - 0.3), fid);
    for (const u of [0.45, l - 0.45]) LMK.put(matWhiteClean, box(fr, u, 0.6 + (bayD - 0.6) / 2, -0.15, 0.3, yF + 0.15, bayD - 0.6), fid);
    for (let k = 0; k <= 3; k++) LMK.put(spbuRed, box(fr, 0.45 + k * (l - 0.9) / 3, 0.35, -0.15, 0.5, yF + 0.15, 0.5), fid);
    LMK.put(stoneLM, box(fr, l / 2, -5.5, 0.03, l, 0.08, 11.0), fid);
    const fD = frame(fr.cx, fr.cz, fr.a + Math.PI / 2);
    LMK.put(matTerra, hip(fD, -0.5, depth + 0.5, -l - 0.5, 0.5, H, H + 2.7), fid);
    const uT = eF.b[1] > eF.a[1] ? l - 1.3 : 1.3, [tx, tz] = fr.P(uT, -2.4);
    for (const dx of [-0.8, 0.8]) for (const dz of [-0.8, 0.8]) LMK.put(spbuRed, cyl(tx + dx, tz + dz, -0.15, 7.15, 0.08, 0.08, 6), fid);
    LMK.put(spbuRed, box(frame(tx, tz, 0), 0, 0, 6.85, 2.0, 0.15, 2.0), fid);
    LMK.put(matDarkCharc, cyl(tx, tz, 7.0, 2.2, 1.0, 1.0, 14), fid);
  });

  /* K) HALL FUTSAL (w495395308), Street View Apr 2025: hall terbuka rangka baja beratap metal, dinding bawah rendah,
        kisi metal di bawah teritis. Bentuk atap mengikuti footprint; kelengkungan aslinya belum terukur. */
  addDet('w495395308', ({ r, fid, ring }) => {
    const yE = r.h - 3.0;
    LMK.put(matCourtGreen, ext([safeInset(ring, 0.6)], 0.02, 0.10), fid);
    LMK.put(matDarkCharc,  hollowParapet(ring, -0.15, 1.1, 0, 0.25), fid);
    LMK.put(matAluSilver,  hollowParapet(ring, yE - 1.6, yE, 0, 0.12), fid);
    for (const e of edges(ring, 4)) {
      const n = Math.max(1, Math.round(e.l / 6));
      for (let k = 0; k <= n; k++) LMK.put(matDarkCharc, box(e.fr, k * e.l / n, 0.14, -0.15, 0.26, yE + 0.15, 0.26), fid);
    }
    LMK.put(matAluSilver, polyLimasan(ring, yE, 3.0, 0.45, 9, 4), fid);
  });

  /* L) SUTT 150 kV tepi Kanal Banjir Barat (OSM w966209556): menara rangka baja di node n4871519473, n4871519092,
        n4884963685 (Street View Mei 2025). Tinggi 40 m dan lebar kaki 4 m adalah perkiraan; jalur berlanjut di luar tiga menara ini. */
  const SUTT_TOWERS = [[-1940.7, 257.7], [-1907.7, 555.2], [-2008.2, 828.7]];
  {
    const HT = 40, ARMS = [[0.70, 5.6], [0.80, 4.8], [0.90, 4.0]], V3 = p => new THREE.Vector3(p[0], p[1], p[2]);
    const hwAt = y => (y < HT * 0.62 ? 2.0 - 1.4 * y / (HT * 0.62) : 0.6);
    const heads = SUTT_TOWERS.map(([x, z], i) => {
      const p = SUTT_TOWERS[Math.max(0, i - 1)], n = SUTT_TOWERS[Math.min(SUTT_TOWERS.length - 1, i + 1)];
      const ft = frame(x, z, Math.atan2(n[1] - p[1], n[0] - p[0])); // +u = arah jalur, lengan silang sepanjang v
      const c = (y, su, sv) => V3(ft.P3(su * hwAt(y), sv * hwAt(y), y));
      const lv = [0, 0.14, 0.28, 0.40, 0.51, 0.62, 0.70, 0.80, 0.90, 0.97].map(k => k * HT);
      for (const [su, sv] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
        LMK.put(matCoolGrey, box(ft, su * 2.0, sv * 2.0, -0.15, 0.8, 0.6, 0.8), -1);
        for (let k = 0; k + 1 < lv.length; k++) {
          LMK.put(matAluSilver, tubeBetween(c(lv[k], su, sv), c(lv[k + 1], su, sv), 0.09, 4), -1);
          LMK.put(matAluSilver, tubeBetween(c(lv[k + 1], su, sv), c(lv[k + 1], -sv, su), 0.05, 4), -1);
          LMK.put(matAluSilver, tubeBetween(c(lv[k], su, sv), c(lv[k + 1], -sv, su), 0.05, 4), -1);
        }
        LMK.put(matAluSilver, tubeBetween(c(lv.at(-1), su, sv), V3(ft.P3(0, 0, HT)), 0.07, 4), -1);
      }
      const tips = [];
      for (const [k, len] of ARMS) for (const sg of [-1, 1]) {
        const y = k * HT, tip = V3(ft.P3(0, sg * len, y));
        for (const su of [-1, 1]) LMK.put(matAluSilver, tubeBetween(c(y, su, sg), tip, 0.06, 4), -1);
        LMK.put(matAluSilver, tubeBetween(V3(ft.P3(0, sg * hwAt(y), y + 2.2)), tip, 0.05, 4), -1);
        const hang = V3(ft.P3(0, sg * len, y - 1.6));
        LMK.put(matDarkCharc, tubeBetween(tip, hang, 0.07, 5), -1);
        tips.push([hang, 6.0]);
      }
      tips.push([V3(ft.P3(0, 0, HT)), 3.5]);
      return tips;
    });
    for (let i = 0; i + 1 < heads.length; i++) heads[i].forEach(([A, sag], w) => {
      const B = heads[i + 1][w][0], N = 12;
      const at = t => new THREE.Vector3().lerpVectors(A, B, t).setY(A.y + (B.y - A.y) * t - sag * 4 * t * (1 - t));
      for (let k = 0; k < N; k++) LMK.put(matDarkCharc, tubeBetween(at(k / N), at((k + 1) / N), 0.045, 4), -1);
    });
  }

  /* Daftarkan zona steril properti jalan (tenda PKL / mobil parkir liar) & zona bebas pohon acak agar Lapangan Apel, PAM Jaya, TPU Petamburan, Lapangan Rusun, & Museum Tekstil 100% bersih! */
  ctx.CUSTOM_STERILE_RECTS = (ctx.CUSTOM_STERILE_RECTS || []).concat([
    [-2648, -2468, 1595, 1986], // TPU Petamburan & Mausoleum O.G. Khouw (whole burial ground)
    [-1626, -1550, 1878, 1934], // PAM Jaya logistics yard (Jl. Penjernihan I)
    [-2648, -2568, 1252, 1310], // Lapangan Apel Sat Brimob & Kompleks Bhayangkara
    [-2006, -1956,  505,  560], // Halaman Taman Pewarna Alam Museum Tekstil
    [-2172, -2136, 1620, 1656], // Lapangan Olahraga Rusun Petamburan

  ]);
  ctx.CUSTOM_NO_TREE_RECTS = (ctx.CUSTOM_NO_TREE_RECTS || []).concat([
    [-2648, -2568, 1252, 1310], // Lapangan Apel Sat Brimob & Kompleks Bhayangkara (0 pohon di tengah lapangan upacara!)
    [-1626, -1550, 1878, 1934], // PAM Jaya logistics yard (trucks & pipe stock)
    [-2538, -2504, 1675, 1709], // Mausoleum O.G. Khouw
    [-1895, -1815, -145,   70], // Kanopi peron Stasiun Tanah Abang Baru
    [-2172, -2136, 1620, 1656], // Lapangan Olahraga Rusun Petamburan

    ...SUTT_TOWERS.map(([x, z]) => [x - 3.4, x + 3.4, z - 3.4, z + 3.4]), // Kaki menara SUTT 150 kV
  ]);

  /* Hindari peringatan unused */
  void w1Bronze; void w1Green; void tileM; void scene; void matWaterBasin;
}
