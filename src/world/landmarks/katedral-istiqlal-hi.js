import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mk3DChannelMat, put3DText } from './text-3d.js';
import { createGroundGrammar } from './ground-grammar.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { buildHyattArrival } from './grand-hyatt-arrival.js';
import { buildHyattTower, hyattWingFrames } from './grand-hyatt-jakarta.js';
import { buildClubOlympus, olympusPoolHoles } from './club-olympus-deck.js';
import { buildPlazaNeRoof } from './plaza-ne-roof.js';
import { put3DPlazaIndonesiaLogo, put3DSerifCaps, measureSerifCaps } from './plaza-indonesia-mark.js';
import {
  createArchPoolWaterMat,
  buildSpaceframeSkylight,
  buildLouveredMepYard,
  buildBmuAndRoofSafety,
  buildRecessedOrganicPool,
  buildResortPoolDeckFurniture,
  buildFencedTennisCourt,
  buildBalineseResortPavilion,
  buildOpenPergolaCrown,
} from './tectonic-grammar.js';

export function initKatedralIstiqlalHI(ctx) {
  const {
    frame, hollowParapet, hip, offR, safeInset, recessedBayGrid, tectonicCanopy,
    profiledParapet, tectonicVideotronHousing,
  } = ctx.LK;
  const {
    BID, FT, ISQ, KAT_LATTICE, LATTICE, LENGGANG, LMK, LMSKIP, OCC, ORN, REC, ROADS, WATER_MESHES,
    archGlassPBR, archSolidPBR, areaR, box, centroid, cyl, domeW, edges, ext, flatPoly, gable, goldM, hj,
    hoverable, inRing, lampLM, marble, obbOf, orient, patch, pts2, quad, rect, renderer, rep,
    scene, setMeta, spireM, stallLM, stoneLM, tileM, tris, w1PO, waterMat, winIsq, woodLM,
  } = ctx;
  const addSterileOBB = (cx, cz, hx, hz, ang, tag) => registerParcelExclusion(ctx, cx, cz, hx, hz, ang, tag);
  const ccw = pts => (areaR(pts) < 0 ? pts.slice().reverse() : pts);
  /* Fillet Bezier kuadratik halus untuk membulatkan sudut tajam pelataran & pulau simpang (anti-primitif patah-patah!) */
  const roundedPoly = (pts, rad = 2.0, steps = 5) => {
    const out = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p = pts[i], p2 = pts[(i + 1) % n];
      const d0x = p0[0] - p[0], d0z = p0[1] - p[1], l0 = Math.hypot(d0x, d0z) || 1;
      const d1x = p2[0] - p[0], d1z = p2[1] - p[1], l1 = Math.hypot(d1x, d1z) || 1;
      const t = Math.min(rad, l0 * 0.36, l1 * 0.36);
      const ax = p[0] + (d0x / l0) * t, az = p[1] + (d0z / l0) * t;
      const bx = p[0] + (d1x / l1) * t, bz = p[1] + (d1z / l1) * t;
      for (let k = 0; k <= steps; k++) {
        const s = k / steps, u = 1 - s;
        out.push([u * u * ax + 2 * u * s * p[0] + s * s * bx, u * u * az + 2 * u * s * p[1] + s * s * bz]);
      }
    }
    return ccw(out);
  };
  /* Pagar besi tempa kontinu mengikuti polyline lurus & lengkung mulus (sambungan rapi, zero patah/maju-mundur!) */
  const emitFencePolyline = (pts, targetFid, pierMat) => {
    let accLen = 0, nextPier = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i], p1 = pts[i + 1], segL = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (segL < 0.25) continue;
      const f = frame((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
      LMK.put(isqGranite, box(f, 0, 0, -0.14, segL + 0.26, 0.72, 0.40), targetFid);
      LMK.put(isqFenceDk, box(f, 0, 0,  2.18, segL + 0.14, 0.10, 0.12), targetFid);
      LMK.put(isqFenceDk, box(f, 0, 0,  0.64, segL + 0.14, 0.08, 0.10), targetFid);
      const nPick = Math.max(1, Math.floor(segL / 0.95));
      for (let r = 1; r <= nPick; r++) {
        const u = ((r - 0.5) / nPick - 0.5) * segL;
        LMK.put(isqFenceDk, box(f, u, 0, 0.60, 0.07, 1.62, 0.07), targetFid);
      }
      if (i === 0) {
        LMK.put(pierMat, box(f, -segL * 0.5, 0, -0.14, 0.56, 2.58, 0.56), targetFid);
        nextPier = 5.4;
      }
      while (nextPier < accLen + segL - 1.6) {
        const u = (nextPier - accLen) - segL * 0.5;
        LMK.put(pierMat, box(f, u, 0, -0.14, 0.52, 2.52, 0.52), targetFid);
        nextPier += 5.4;
      }
      accLen += segL;
      if (i === pts.length - 2) LMK.put(pierMat, box(f, segL * 0.5, 0, -0.14, 0.56, 2.58, 0.56), targetFid);
    }
  };
  const isqBrickWalk = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa45443, roughness: 0.78, metalness: 0.02 }), 'isqBrkW', { scale: 0.44, wetK: 0.24 });
  const isqParkPave  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6c727a, roughness: 0.74, metalness: 0.05 }), 'isqPkPv', { scale: 0.46, wetK: 0.26 });
  const isqTurf      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2f6a38, roughness: 0.88, metalness: 0.01 }), 'isqTurf', { scale: 0.50, wetK: 0.16 });
  const isqFenceDk   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.34, metalness: 0.74 }), 'isqFncD', { scale: 0.30, wetK: 0.14 });
  const isqYellowBay = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xdca420, roughness: 0.56, metalness: 0.06 }), 'isqYelB', { scale: 0.36, wetK: 0.16 });
  const isqPoolRimBl = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2692c8, roughness: 0.34, metalness: 0.08 }), 'isqPlBl', { scale: 0.34, wetK: 0.24 });
  const isqRailBrz   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c3c28, roughness: 0.44, metalness: 0.32 }), 'isqRlBz', { scale: 0.34, wetK: 0.18 });
  const isqOchreCan  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd89f38, roughness: 0.44, metalness: 0.22 }), 'isqOchC', { scale: 0.36, wetK: 0.18 });
  const isqTealPost  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2d8a86, roughness: 0.40, metalness: 0.36 }), 'isqTlPs', { scale: 0.34, wetK: 0.16 });
  const isqVine      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2a6130, roughness: 0.82, metalness: 0.02 }), 'isqVine', { scale: 0.42, wetK: 0.18 });
  const isqTunGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x234c62, roughness: 0.07, metalness: 0.16, ...w1PO }), 'isqTnG', { floorH: 3.4, bayW: 2.1, envBoost: 1.95, nightLit: 1.35 });
  const katPinkPave  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb08478, roughness: 0.76, metalness: 0.03 }), 'katPnPv', { scale: 0.44, wetK: 0.22 });
  const katHexPave   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x9fa3a8, roughness: 0.76, metalness: 0.03 }), 'katHxPv', { scale: 0.42, wetK: 0.22 });
  const isqGranite   = patch(new THREE.MeshStandardMaterial({ color: 0x545960, roughness: 0.62, metalness: 0.08 }), 'isqGrn', hoverable);
  const gg = createGroundGrammar(ctx);
  const sharedPoolWater = createArchPoolWaterMat(ctx, { color: 0x1692b8, opacity: 0.90 });
const kat = REC.b.find(r => r.n === 'Katedral Jakarta');
  if (kat) { const fid = BID.get(kat.id), ring = orient(kat.r.map(pts2))[0], o = obbOf(ring);
    const katStone = patch(new THREE.MeshStandardMaterial({ color: 0xc2a270, roughness: 0.70, metalness: 0.03 }), 'katStone', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
        vec2 kUv = vec2(vWPos.x + vWPos.z, vWPos.y);
        vec4 kp = texture2D(uWallPBR, kUv * 0.38);
        vec2 g = vec2((vWPos.x + vWPos.z) / 1.15 + 0.5 * floor(vWPos.y / 0.58), vWPos.y / 0.58); vec2 f = abs(fract(g) - 0.5); vec2 w = fwidth(g) + 1e-4;
        float ln = smoothstep(0.46 - w.y * 1.4, 0.5, f.y) + smoothstep(0.46 - w.x * 1.4, 0.5, f.x) * 0.65;
        diffuseColor.rgb *= (1.0 - 0.16 * clamp(ln, 0.0, 1.0) * (1.0 - smoothstep(0.25, 0.6, max(w.x, w.y)))) * (0.90 + 0.15 * kp.b) * (0.94 + 0.10 * vnoise(vWPos.xz * 0.22 + vWPos.y * 0.15)) * (1.0 - 0.22 * wetAt(vWPos.xz));`);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * vec3(1.12, 0.86, 0.50) * floodLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vWPos, diffuseColor.rgb) * 1.05;'); });
    /* Atap tembaga teroksidasi patina HIJAU VERDIGRIS berusuk berdiri (standing seam) 100% sesuai foto Katedral Jakarta! */
    const katSlate = patch(new THREE.MeshStandardMaterial({ color: 0x5c9b80, roughness: 0.42, metalness: 0.28 }), 'katCopper', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
        float rS = (vWPos.x * 0.72 + vWPos.z * 0.69) / 0.75; float wS = fwidth(rS) + 1e-4;
        float ribS = smoothstep(0.45 - wS, 0.5, abs(fract(rS) - 0.5)) * (1.0 - smoothstep(0.3, 0.6, wS));
        float pat = vnoise(vWPos.xz * 0.18 + vWPos.y * 0.12);
        diffuseColor.rgb = mix(diffuseColor.rgb * 0.86, diffuseColor.rgb * 1.14, pat) * (1.0 - 0.18 * ribS) * (1.0 - 0.18 * wetAt(vWPos.xz));`);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * vec3(0.35, 0.68, 0.55) * 0.22;'); });
    /* Besi tempa kerawang PUTIH GADING untuk 3 puncak menara ikonik Katedral Jakarta */
    const katSpireW = patch(new THREE.MeshStandardMaterial({ color: 0xf2efe7, roughness: 0.34, metalness: 0.32 }), 'katSpireW', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * vec3(1.18, 0.98, 0.74) * 0.52;'); });
    const katPlaza = patch(new THREE.MeshStandardMaterial({ color: 0x867b6c, roughness: 0.76, metalness: 0.04 }), 'katPlaza', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
        vec2 pUv = vWPos.xz * 0.45, pFw = max(fwidth(pUv), vec2(1e-4)), pF = abs(fract(pUv) - 0.5);
        float pFade = 1.0 - smoothstep(0.14, 0.36, max(pFw.x, pFw.y));
        float pv = mix(0.88, (1.0 - smoothstep(0.47 - pFw.x, 0.47 + pFw.x, pF.x)) * (1.0 - smoothstep(0.47 - pFw.y, 0.47 + pFw.y, pF.y)), pFade);
        diffuseColor.rgb *= (0.90 + 0.12 * pv) * (1.0 - 0.24 * wetAt(vWPos.xz));`); });
    const katGrotto = patch(new THREE.MeshStandardMaterial({ color: 0x524c44, roughness: 0.90, metalness: 0.02 }), 'katGrot', hoverable);
    const katWhiteTrim = patch(new THREE.MeshStandardMaterial({ color: 0xebe7de, roughness: 0.48, metalness: 0.04 }), 'katWTrim', hoverable);
    const katRedFlag = patch(new THREE.MeshStandardMaterial({ color: 0xb82420, roughness: 0.58, metalness: 0.04 }), 'katRFlag', hoverable);
    const UV = ring.map(([x, z]) => [(x - o.cx) * o.u[0] + (z - o.cz) * o.u[1], (x - o.cx) * o.v[0] + (z - o.cz) * o.v[1]]);
    const westIsMin = o.P(-1, 0)[0] < o.P(1, 0)[0], fr = westIsMin ? o : frame(o.cx, o.cz, o.a + Math.PI), F = westIsMin ? 1 : -1, U2 = UV.map(([u, v]) => [u * F, v * F]);
    const uMin = Math.min(...U2.map(p => p[0])), uMax = Math.max(...U2.map(p => p[0])), wide = U2.filter(p => Math.abs(p[1]) > 15).map(p => p[0]);
    const tr0 = wide.length ? Math.min(...wide) : uMin + 36, tr1 = wide.length ? Math.max(...wide) : tr0 + 14, hwA = 12, hwN = 6.2, hwT = Math.max(...U2.map(p => Math.abs(p[1]))) - 0.3;
    const narrow = U2.filter(p => p[0] > tr1 + 1).map(p => Math.abs(p[1])), hwC = narrow.length ? Math.max(...narrow) : 6.5;
    const TW = 7.4, tu = uMin + TW / 2, tv = hwA - TW / 2, nave0 = uMin + 0.6;
    const AE = 10.6, NE = 17.5, NR = 26.8;
    /* fondasi tertanam ke tanah (y = -0.5) + badan basilika salib batu sandstone madu-oker + atap tembaga verdigris + dormer segitiga gotik! */
    LMK.put(katPlaza, ext([rect(fr, nave0 - 0.7, uMax + 0.7, -hwA - 0.7, hwA + 0.7)], -0.5, 0.80), fid);
    LMK.put(katStone, ext([rect(fr, nave0, tr0 + 0.01, -hwA + 0.05, hwA - 0.05)], 0.75, AE), fid);
    LMK.put(katStone, ext([rect(fr, nave0, tr0 + 0.01, -hwN, hwN)], AE, NE), fid);
    LMK.put(katStone, ext([rect(fr, tr0, tr1, -hwT, hwT)], 0.75, NE), fid);
    LMK.put(katStone, ext([rect(fr, tr1 - 0.01, uMax, -hwC, hwC)], 0.75, NE - 1.8), fid);
    /* kornis sabuk batu horizontal & atap miring tembaga verdigris lorong samping */
    for (const s of [-1, 1]) {
      LMK.put(katStone, box(fr, (nave0 + tr0) / 2, s * (hwA + 0.16), AE - 0.35, tr0 - nave0, 0.58, 0.48), fid);
      LMK.put(katStone, box(fr, (nave0 + tr0) / 2, s * (hwN + 0.16), NE - 0.35, tr0 - nave0, 0.58, 0.48), fid);
      LMK.put(katSlate, tris(quad(fr.P3(nave0 + TW - 0.6, s * (hwA + 0.65), AE - 0.35), fr.P3(tr0, s * (hwA + 0.65), AE - 0.35), fr.P3(tr0, s * hwN, AE + 3.45), fr.P3(nave0 + TW - 0.6, s * hwN, AE + 3.45))), fid);
    }
    { const g = gable(fr, nave0, tr0, hwN, NE, NR); LMK.put(katSlate, g.roof, fid); LMK.put(katStone, g.ends, fid); }
    { const ft = frame(...fr.P((tr0 + tr1) / 2, 0), fr.a + Math.PI / 2), g = gable(ft, -hwT, hwT, (tr1 - tr0) / 2, NE, NR); LMK.put(katSlate, g.roof, fid); LMK.put(katStone, g.ends, fid); }
    { const g = gable(fr, tr1, uMax, hwC, NE - 1.8, NR - 2.6); LMK.put(katSlate, g.roof, fid); LMK.put(katStone, g.ends, fid); }
    /* Deret 4 dormer segitiga atap tembaga verdigris per sisi nave (persis foto udara Katedral Jakarta!) */
    for (const s of [-1, 1]) {
      const nDorm = 4;
      for (let i = 0; i < nDorm; i++) {
        const du = nave0 + TW + 2.2 + (tr0 - nave0 - TW - 4.4) * (i + 0.5) / nDorm;
        const fd = frame(...fr.P(du, s * (hwN * 0.55)), fr.a + Math.PI / 2);
        const dg = gable(fd, -hwN * 0.52, hwN * 0.52, 2.25, NE + 0.2, NE + 5.8, 0.25);
        LMK.put(katSlate, dg.roof, fid); LMK.put(katStone, dg.ends, fid);
      }
      /* Kapel samping poligonal beratap kubah tembaga verdigris di sudut pertemuan nave–transept */
      const [cxC, czC] = fr.P(tr0 - 1.5, s * (hwA + 1.8));
      LMK.put(katStone, cyl(cxC, czC, -0.3, 8.2, 2.55, 2.45, 8), fid);
      LMK.put(katSlate, new THREE.ConeGeometry(2.75, 4.4, 8).translate(cxC, 10.1, czC), fid);
      LMK.put(katSpireW, cyl(cxC, czC, 12.2, 1.35, 0.08, 0.04, 6), fid);
    }
    /* Gothic white-iron ridge cresting di sepanjang bubungan atap tembaga verdigris */
    LMK.put(katSpireW, box(fr, (nave0 + tr0) / 2, 0, NR + 0.05, tr0 - nave0 - 1.2, 0.72, 0.16), fid);
    for (let du = nave0 + 2.5; du < tr0 - 1.5; du += 3.2) LMK.put(katSpireW, new THREE.ConeGeometry(0.14, 0.65, 4).translate(...fr.P3(du, 0, NR + 1.02)), fid);
    LMK.put(katSpireW, box(fr, (tr0 + tr1) / 2, 0, NR + 0.05, 0.16, 0.72, hwT * 2 - 1.6), fid);
    LMK.put(katSpireW, box(fr, (tr1 + uMax) / 2, 0, NR - 2.55, uMax - tr1 - 1.0, 0.62, 0.16), fid);
    /* salib putih-emas puncak gable di fasad barat, transept utara/selatan, & panti imam */
    const gableCross = (du, dv, y0, s = 1) => { const [gx, gz] = fr.P(du, dv);
      LMK.put(katSpireW, cyl(gx, gz, y0, 2.6 * s, 0.10 * s, 0.06 * s, 6), fid);
      LMK.put(katSpireW, new THREE.BoxGeometry(1.3 * s, 0.16 * s, 0.16 * s).rotateY(fr.ry).translate(gx, y0 + 1.8 * s, gz), fid); };
    gableCross(nave0, 0, NR, 1.15); gableCross(uMax, 0, NR - 2.6, 0.95);
    for (const s of [-1, 1]) gableCross((tr0 + tr1) / 2, s * hwT, NR, 1.0);
    /* penopang bertingkat sandstone + pinakel + jendela lancet ogive tinggi ber-kaca patri gelap */
    for (const s of [-1, 1]) { const nB = Math.max(4, Math.round((tr0 - nave0 - TW) / 4.8));
      for (let i = 0; i <= nB; i++) { const du = nave0 + TW + (tr0 - nave0 - TW) * i / nB;
        LMK.put(katStone, box(fr, du, s * (hwA + 0.68), -0.3, 1.12, AE - 0.6, 1.45), fid);
        LMK.put(katStone, box(fr, du, s * (hwA + 0.40), AE - 0.9, 0.84, 2.6, 0.84), fid);
        LMK.put(katStone, new THREE.ConeGeometry(0.48, 3.2, 4).rotateY(Math.PI / 4 + fr.ry).translate(...fr.P3(du, s * (hwA + 0.40), AE + 3.25)), fid);
        LMK.put(katSpireW, new THREE.ConeGeometry(0.13, 0.95, 4).translate(...fr.P3(du, s * (hwA + 0.40), AE + 5.15)), fid);
        if (i < nB) { const dm = du + (tr0 - nave0 - TW) / nB / 2;
          ORN.gothicArch(fr, dm, s * (hwA + 0.08), 2.2, 1.85, 6.2, fid);
          ORN.gothicArch(fr, dm, s * (hwN + 0.08), AE + 3.4, 1.32, 2.75, fid); } } }
    for (const s of [-1, 1]) { const ft = frame(...fr.P(tr0, s * hwT), fr.a);
      for (const k of [0.28, 0.72]) ORN.gothicArch(ft, (tr1 - tr0) * k, s * 0.08, 2.6, 1.9, 7.8, fid);
      for (const k of [0.02, 0.98]) {
        LMK.put(katStone, box(ft, (tr1 - tr0) * k, s * 0.45, -0.3, 1.15, NE + 1.2, 1.15), fid);
        LMK.put(katStone, new THREE.ConeGeometry(0.56, 3.8, 4).rotateY(Math.PI / 4 + fr.ry).translate(...ft.P3((tr1 - tr0) * k, s * 0.45, NE + 3.2)), fid);
      }
      ORN.roseWindow(fr, (tr0 + tr1) / 2, s * (hwT + 0.10), NE + 2.2, 1.9, fid, 'v'); }
    for (const s of [-1, 1]) for (const k of [0.25, 0.5, 0.75]) ORN.gothicArch(fr, tr1 + (uMax - tr1) * k, s * (hwC + 0.08), 2.6, 1.6, 7.4, fid);
    /* Fasad barat ikonik: portal gotik runcing dengan archivolt berukir, tangga apron putih melebar, Rosa Mistica 12 jari, blind arcading, Plaza Katedral, tiang bendera Merah-Putih, & Gua Maria! */
    { const fw = nave0 - 0.08, ff = frame(...fr.P(fw, 0), fr.a);
      ORN.gothicArch(ff, -0.08, 0, 0.8, 4.4, 7.6, fid, { axis: 'u', depth: 0.65 });
      for (const s of [-1, 1]) {
        LMK.put(katStone, box(ff, -0.48, s * 3.25, -0.2, 0.96, 11.2, 0.92), fid);
        LMK.put(katStone, new THREE.ConeGeometry(0.45, 3.0, 4).rotateY(Math.PI / 4 + fr.ry).translate(...ff.P3(-0.48, s * 3.25, 12.5)), fid);
      }
      /* patung Bunda Maria di atas puncak portal + wimperg runcing + jendela mawar Rosa Mistica */
      const [mx, mz] = ff.P(-0.42, 0), V2 = (a, b) => new THREE.Vector2(a, b);
      LMK.put(marble, new THREE.LatheGeometry([V2(0.01, 0), V2(0.32, 0), V2(0.26, 0.9), V2(0.22, 1.4), V2(0.11, 1.75), V2(0.15, 1.96), V2(0.01, 2.08)], 12).translate(mx, 8.6, mz), fid);
      LMK.put(katStone, tris([ff.P3(-0.22, -3.7, 7.4), ff.P3(-0.22, 3.7, 7.4), ff.P3(-0.22, 0, 10.6)]), fid);
      ORN.roseWindow(ff, -0.14, 0, 14.0, 3.05, fid, 'u');
      /* Tangga apron putih bersih + Plaza Katedral motif pink-terakota/abu & Plaza Maria heksagonal menuju Grha Pemuda (terbatas ketat di dalam pekarangan Katedral, BEBAS simpang jalan!) */
      LMK.put(katWhiteTrim, box(fr, uMin - 2.6, 0, 0.04, 4.8, 0.72, 10.8), fid);
      for (let st = 0; st < 4; st++) LMK.put(katWhiteTrim, box(fr, uMin - 5.1 - st * 0.45, 0, 0.04, 0.48, 0.66 - st * 0.14, 10.8 + st * 0.5), fid);
      LMK.put(katPlaza,    box(fr, uMin - 6.8, 0, 0.02, 11.2, 0.11, hwA * 1.65), fid);
      LMK.put(katPinkPave, box(fr, uMin - 6.2, 0, 0.08, 8.6,  0.08, hwA * 1.40), fid);
      for (const sd of [-1, 1]) LMK.put(katWhiteTrim, box(fr, uMin - 6.2, sd * hwA * 0.72, 0.09, 8.8, 0.10, 0.36), fid);
      /* Plaza Maria berbatu abu heksagonal BERSUDUT LENGKUNG HALUS (roundedPoly -> zero sudut lancip/patah-patah!) menghubungkan Gua Maria (583.5, -1625.5), Bundaran Drop-off (w894759062), & Pastoran */
      LMK.put(katHexPave, ext([roundedPoly(ccw([[575,-1630],[591,-1628],[603,-1606],[599,-1596],[576,-1603]]), 4.0, 6)], -0.08, 0.13), fid);
      LMK.put(katHexPave, ext([roundedPoly(ccw([[624,-1640],[639,-1631],[643,-1615],[628,-1614]]), 2.8, 5)], -0.08, 0.12), fid);
      addSterileOBB(592, -1610, 18, 16, -0.45, 'katedral_plaza_maria');
      /* SATU garis pagar besi tempa Katedral SEJAJAR presisi dgn sumbu Jl. Katedral (eastOff = 12.2 m, sejajar Terowongan Silaturahmi!)
         + bukaan gerbang bersih di w1502281788 & w1099371923 + tikungan LENGKUNG 6-segmen R=4.0 m di sudut SW & Pos Satpam rapi di dalamnya! */
      { const OxK = 571, OzK = -1570.5, dKx = 581.5 - 518, dKz = -1548 - (-1685), LK = Math.hypot(dKx, dKz);
        const uKx = dKx / LK, uKz = dKz / LK, eKx = uKz, eKz = -uKx;
        const katUV = (u, e) => [OxK + u * uKx + e * eKx, OzK + u * uKz + e * eKz];
        const segKatN = [katUV(-49.0, 12.2), katUV(-42.8, 12.2)];
        const segKatM = [katUV(-20.8, 12.2), katUV(-9.8, 12.2)];
        const segKatS = [katUV(-2.0, 12.2), katUV(11.5, 12.2)];
        for (let k = 1; k <= 6; k++) {
          const th = (k / 6) * (Math.PI * 0.5);
          segKatS.push(katUV(11.5 + Math.sin(th) * 4.0, 16.2 - Math.cos(th) * 4.0));
        }
        segKatS.push(katUV(15.5, 20.8));
        emitFencePolyline(segKatN, fid, katWhiteTrim);
        emitFencePolyline(segKatM, fid, katWhiteTrim);
        emitFencePolyline(segKatS, fid, katWhiteTrim);
        /* Pelataran batu dalam gerbang Katedral ketat di DALAM pagar lengkung SW (roundedPoly halus, top 0.13 m sejajar plaza, nol meluber ke jalan!) */
        const innerApron = roundedPoly(ccw([katUV(-2.0, 12.6), katUV(14.8, 12.6), katUV(15.2, 23.5), [609.0, -1571.0], [598.5, -1591.5]]), 3.4, 6);
        LMK.put(katHexPave, ext([innerApron], -0.08, 0.13), fid);
        const [gxS, gzS] = katUV(11.0, 17.5);
        const fSecK = frame(gxS, gzS, Math.atan2(uKz, uKx));
        LMK.put(isqParkPave, box(fSecK, 0, 0, 0.12, 2.3, 2.45, 2.1), fid);
        LMK.put(isqTunGlass, box(fSecK, 0, 0, 1.28, 2.38, 0.85, 2.18), fid);
        LMK.put(katWhiteTrim, box(fSecK, 0, 0, 2.58, 2.9, 0.22, 2.7), fid);
        addSterileOBB(gxS, gzS, 2.2, 2.2, Math.atan2(uKz, uKx), 'katedral_gate_guard');
      }
      /* Tiang bendera Merah-Putih di sisi kiri pelataran depan Katedral (sesuai foto udara 3!) */
      { const [fxF, fzF] = fr.P(uMin - 11.2, -8.5);
        LMK.put(katWhiteTrim, cyl(fxF, fzF, 0.04, 0.8, 0.55, 0.42, 8), fid);
        LMK.put(katSpireW, cyl(fxF, fzF, 0.8, 12.5, 0.09, 0.045, 8), fid);
        LMK.put(katRedFlag, box(frame(fxF, fzF, fr.a + 0.4), 1.05, 0, 12.2, 2.0, 0.62, 0.07), fid);
        LMK.put(katWhiteTrim, box(frame(fxF, fzF, fr.a + 0.4), 1.05, 0, 11.58, 2.0, 0.62, 0.07), fid);
      }
      for (const s of [-1, 1]) {
        for (const du of [uMin - 5.4, uMin - 9.8]) {
          const [lx, lz] = fr.P(du, s * 5.8);
          LMK.put(spireM, cyl(lx, lz, 0.14, 3.8, 0.09, 0.055, 6), fid);
          LMK.put(lampLM, new THREE.SphereGeometry(0.28, 8, 6).translate(lx, 4.08, lz), fid);
        }
      }
      /* GUA MARIA (Lourdes Grotto) di taman terbuka depan-kiri Katedral (583.5, -1625.5 -> +9.7 m BEBAS Pastoran & Santa Ursula, +5.7 m BEBAS jalan!) */
      { const gx = 583.5, gz = -1625.5;
        const gf = frame(gx, gz, 1.326); // menghadap tenggara ke bundaran pelataran & Plaza Maria!
        addSterileOBB(gx, gz, 5.0, 4.4, 1.326, 'katedral_gua_maria');
        LMK.put(katHexPave, cyl(gx, gz, -0.05, 0.18, 5.4, 5.6, 20), fid);
        LMK.put(isqGranite, cyl(gx, gz,  0.12, 0.12, 5.2, 5.3, 20), fid);
        // 3 lapis batu karang vulkanik bertingkat membentuk relung gua terbuka di tengah
        LMK.put(katGrotto, box(gf, -1.1,  0.0, 0.18, 2.4, 3.8, 4.4), fid);
        LMK.put(katGrotto, box(gf, -0.4, -1.5, 0.18, 2.6, 3.1, 1.8), fid);
        LMK.put(katGrotto, box(gf, -0.4, +1.5, 0.18, 2.6, 3.1, 1.8), fid);
        LMK.put(katGrotto, box(gf, -0.6,  0.0, 3.85, 2.8, 1.35, 3.8), fid);
        LMK.put(katGrotto, box(gf, -0.9,  0.0, 5.10, 1.8, 0.85, 2.2), fid);
        // Lapisan sulur hijau alami menggantung di bibir atas gua
        LMK.put(isqVine, box(gf, 0.15,  0.0, 3.45, 0.55, 0.65, 3.9), fid);
        LMK.put(isqVine, box(gf, -0.3, -1.4, 2.80, 0.70, 0.85, 1.1), fid);
        LMK.put(isqVine, box(gf, -0.3, +1.4, 2.80, 0.70, 0.85, 1.1), fid);
        // Altar batu + patung Bunda Maria diterangi lembut di dalam relung gua
        LMK.put(katWhiteTrim, box(gf, 0.65, 0, 0.22, 1.15, 0.95, 1.65), fid);
        LMK.put(marble, cyl(gx + gf.u[0] * 0.55, gz + gf.u[1] * 0.55, 1.18, 1.85, 0.26, 0.14, 10), fid);
        LMK.put(lampLM, new THREE.SphereGeometry(0.32, 8, 6).translate(gx + gf.u[0] * 0.55, 3.25, gz + gf.u[1] * 0.55), fid);
        // Rak lilin & bangku doa batu di depan Gua Maria
        LMK.put(isqFenceDk, box(gf, 2.8, 0, 0.20, 0.55, 0.88, 2.2), fid);
        for (const kz of [-0.7, 0, 0.7]) LMK.put(lampLM, cyl(gx + gf.u[0] * 2.8 + gf.v[0] * kz, gz + gf.u[1] * 2.8 + gf.v[1] * kz, 1.08, 0.18, 0.08, 0.08, 6), fid);
        for (const bv of [-1.8, 1.8]) LMK.put(stoneLM, box(gf, 4.1, bv, 0.20, 0.52, 0.44, 1.5), fid);
      }
      /* Pulau Simpang Segitiga BERLENGKUNG HALUS Jl. Katedral / Jl. Lapangan Banteng Barat (601, -1553 -> >=2.0 m bebas footway w1537433192 & service w1502282701!) */
      { const islPoly = roundedPoly(ccw([[597.5,-1551.2],[607.5,-1549.5],[605.0,-1557.5],[595.0,-1554.0]]), 1.4, 4);
        LMK.put(katWhiteTrim, ext([islPoly], -0.10, 0.24), fid);
        LMK.put(isqTurf,      ext([safeInset(islPoly, 0.38) || islPoly], 0.18, 0.30), fid);
        // Garis kanstin hitam-putih tepi lengkung pulau simpang
        for (let k = 0; k < islPoly.length; k++) {
          const p0 = islPoly[k], p1 = islPoly[(k + 1) % islPoly.length], dl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
          if (dl < 0.25) continue;
          const kf = frame((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
          if (k % 2 === 0) LMK.put(isqFenceDk, box(kf, 0, 0, 0.18, dl + 0.06, 0.12, 0.28), fid);
        }
        // Pos pantau keramik abu-abu + atap datar kanopi di puncak selatan pulau (600.8, -1553.0)
        const pfPos = frame(600.8, -1553.0, -0.45);
        LMK.put(isqParkPave, box(pfPos, 0, 0, 0.24, 2.3, 2.65, 2.2), fid);
        LMK.put(isqTunGlass, box(pfPos, 0, 0, 1.35, 2.38, 0.95, 2.28), fid);
        LMK.put(katWhiteTrim, box(pfPos, 0, 0, 2.85, 3.0, 0.24, 2.9), fid);
        addSterileOBB(601.0, -1553.2, 6.8, 4.8, -0.45, 'katedral_junction_island');
        (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []).push([604.2, -1551.5, 3, 0.62, 0.45, 2, 0.26]);
      }
      /* Pelataran belakang Katedral & Pastoran Timur (w504920530 [647.5..662.5,-1485.5..-1471] + taman halaman antara Katedral & Santa Ursula) */
      { const pPast = REC.b.find(b => b.id === 'w504920530');
        if (pPast && pPast.r?.[0]) {
          const pr = orient(pPast.r.map(pts2))[0], po = obbOf(pr), pfid = BID.get(pPast.id) ?? fid;
          const EH = 7.35, RH = 10.4;
          LMK.put(katWhiteTrim, ext([offR(pr, 0.16)], -0.35, EH), pfid);
          LMK.put(tileM, ((po.u1 - po.u0) >= (po.v1 - po.v0))
            ? hip(po, po.u0 - 0.55, po.u1 + 0.55, po.v0 - 0.55, po.v1 + 0.55, EH - 0.05, RH)
            : hip(frame(po.cx, po.cz, po.a + Math.PI * 0.5), po.v0 - 0.55, po.v1 + 0.55, -po.u1 - 0.55, -po.u0 + 0.55, EH - 0.05, RH), pfid);
          for (const e of edges(pr, 4)) {
            const nw = Math.max(2, Math.floor(e.l / 3.4));
            for (let wi = 1; wi < nw; wi++) LMK.put(woodLM, box(e.fr, e.l * wi / nw, -0.22, 1.8, 1.25, 2.8, 0.16), pfid);
          }
        }
        // Halaman hijau & jalan setapak antara apse Katedral (662, -1600) & sayap Santa Ursula Selatan (612, -1635)
        LMK.put(katHexPave, ext([ccw([[650,-1625],[674,-1615],[682,-1592],[660,-1578]])], -0.06, 0.11), fid);
      }
      window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || [];
      for (const [bx, bz, sc] of [[579,-1624,1.25],[589,-1629,1.2],[604,-1602,1.15],[634,-1628,1.2],[662,-1618,1.25],[598,-1552.5,0.85],[603,-1554.5,0.85]]) {
        window.__EXTRA_SHRUBS.push([bx, 0.12, bz, bx * 0.7, sc, sc * 0.85, sc, 0.22, 0.52, 0.18]);
      }
    }
    /* MENARA KEMBAR 60 m (Benteng Daud & Menara Gading) + ANGELUS DEI 45 m:
       Badan batu sandstone madu-oker bertingkat + 4 menara pinakel sudut + jam analog putih + JARUM BESI TEMPA KERAWANG PUTIH GADING BERCAHAYA! */
    const tower = (du, dv, w, y0, sh, H, hasClock = false) => { const [x, z] = fr.P(du, dv);
      LMK.put(katStone, box(fr, du, dv, y0 < 1 ? -0.5 : y0, w, sh - (y0 < 1 ? -0.5 : y0), w), fid);
      if (y0 < 1) for (const cy of [9.5, 17.5, 25.5]) LMK.put(katStone, box(fr, du, dv, cy, w + 0.68, 0.56, w + 0.68), fid);
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const pu = du + a * (w / 2 - 0.15), pv = dv + b * (w / 2 - 0.15);
        LMK.put(katStone, box(fr, pu, pv, y0 < 1 ? -0.5 : y0, 1.28, sh - (y0 < 1 ? -0.5 : y0) + 1.8, 1.28), fid);
        LMK.put(katStone, new THREE.ConeGeometry(0.62, 5.8, 6).translate(...fr.P3(pu, pv, sh + 4.7)), fid);
        LMK.put(katSpireW, cyl(...fr.P(pu, pv), sh + 7.5, 1.45, 0.07, 0.03, 5), fid);
      }
      for (const [eu, ev] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const fu2 = frame(...fr.P(du + eu * (w / 2 + 0.07), dv + ev * (w / 2 + 0.07)), fr.a + (eu ? Math.PI / 2 : 0));
        ORN.gothicArch(fu2, 0, 0, sh - 7.4, w * 0.40, 4.2, fid); if (y0 < 1) ORN.gothicArch(fu2, 0, 0, sh - 15.6, w * 0.28, 3.8, fid); }
      if (hasClock) {
        /* Jam analog putih di sisi barat & sisi selatan Menara Gading (persis foto udara 3!) */
        for (const [eu, ev, rotAdd] of [[-1, 0, 0], [0, 1, Math.PI / 2]]) {
          const [cx2, cz2] = fr.P(du + eu * (w / 2 + 0.16), dv + ev * (w / 2 + 0.16)), cy2 = sh - 1.8;
          LMK.put(katWhiteTrim, new THREE.CylinderGeometry(1.18, 1.18, 0.18, 20).rotateZ(Math.PI / 2).rotateY(fr.ry + rotAdd).translate(cx2, cy2, cz2), fid);
          LMK.put(goldM, new THREE.TorusGeometry(1.22, 0.10, 6, 20).rotateY(Math.PI / 2 + fr.ry + rotAdd).translate(cx2, cy2, cz2), fid);
        }
      }
      LMK.put(katStone, box(fr, du, dv, sh, w + 0.78, 0.92, w + 0.78), fid);
      /* Mahkota kerawang gotik PUTIH di pangkal puncak menara + 8 rusuk besi tempa putih + 4 cincin horisontal + KAT_LATTICE putih berongga + salib puncak! */
      const spY0 = sh + 0.85, spH = H - spY0;
      KAT_LATTICE.push(setMeta(new THREE.CylinderGeometry(0.14, w * 0.43, spH, 8, 8, true).rotateY(Math.PI / 8 + fr.ry).translate(x, spY0 + spH / 2, z).toNonIndexed(), fid));
      for (let k = 0; k < 8; k++) {
        const a = Math.PI / 8 + fr.ry + k * Math.PI / 4, rB = w * 0.43;
        LMK.put(katSpireW, new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(x + Math.cos(a) * rB, spY0, z + Math.sin(a) * rB), new THREE.Vector3(x + Math.cos(a) * 0.14, H, z + Math.sin(a) * 0.14)), 2, 0.11, 4), fid);
        /* pinakel kerawang putih kecil mengelilingi mahkota pangkal spire */
        LMK.put(katSpireW, new THREE.ConeGeometry(0.24, 3.2, 4).translate(x + Math.cos(a) * (rB * 1.05), spY0 + 1.6, z + Math.sin(a) * (rB * 1.05)), fid);
      }
      for (const f of [0.22, 0.44, 0.66, 0.84]) {
        const rf = w * 0.43 * (1 - f) + 0.14 * f;
        LMK.put(katSpireW, new THREE.TorusGeometry(rf, 0.12, 5, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8 + fr.ry).translate(x, spY0 + spH * f, z), fid);
      }
      LMK.put(katSpireW, cyl(x, z, spY0, spH * 0.94, w * 0.12, 0.05, 6), fid);
      LMK.put(katSpireW, cyl(x, z, H - 0.2, 3.2, 0.09, 0.05, 6), fid);
      LMK.put(katSpireW, box(fr, du, dv, H + 1.65, 0.16, 0.16, 1.55), fid);
    };
    for (const s of [-1, 1]) tower(tu, s * tv, TW, 0.5, 27.5, 60, s * fr.v[1] > 0);
    LMK.put(katStone, ext([rect(fr, uMin, uMin + TW, -tv + TW / 2 - 0.01, tv - TW / 2 + 0.01)], NE, NE + 1.8), fid);
    tower((tr0 + tr1) / 2, 0, 3.6, NR - 2.6, NR + 2.8, 46, false); // Menara tengah Angelus Dei putih
    kat.h = NE; kat.hs = 3; Object.assign(FT[fid], { top: 66, hTxt: '60 m (Benteng Daud & Menara Gading), 46 m (Angelus Dei)', hSrc: 'Neo-Gotik 1901: batu sandstone madu-oker, atap tembaga patina hijau verdigris ber-dormer, 3 puncak besi tempa kerawang putih gading, Rosa Mistica, Plaza Katedral & Gua Maria.' });
    FT[fid].note = 'Neo-gotik 1901 (Dijkmans). Batu sandstone madu-oker, atap tembaga hijau verdigris ber-dormer segitiga, 3 menara kerawang besi putih 60 m & 46 m, Rosa Mistica, Plaza Katedral, tiang Merah-Putih, & Gua Maria.';
  }

  /* ===== MASJID ISTIQLAL (Silaban, 1961–1978 + Revitalisasi 2020 — REDESAIN 4-PILAR 100% AKURAT FOTO UDARA):
     Gedung induk travertine krem-putih berkolom sirip vertikal rapat tiap 2,6 m, 4 menara tangga sudut terbuka 6 lapis,
     dek podium atap putih bertingkat tempat Kubah Ø45 m putih mulus duduk rapat, Bangunan Pendahuluan berkisi kotak + tambur arkade kubah kecil,
     Pelataran Plaza Al-Fattah berlantai terakota hangat berkolonade putih 2 lapis, Portiko Gerbang Al-Fattah,
     Tanggul Kali Ciliwung + Jembatan Pejalan Kaki + Plaza Al-Fattah Timur + Terowongan Silaturahmi akurat OSM ===== */
  const isq = REC.b.find(r => r.id === 'r9627236'), hall = REC.p.find(p => p.id === ISQ.hall);
  if (isq && hall) { const fid = BID.get(isq.id), hring = orient(hall.r.map(pts2))[0], H = ISQ.hallH, FL = [0, 5.2, 10.4, 15.6, 20.8, 26];
    const isqMarble = patch(new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.42, metalness: 0.04 }), 'isqMar', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
        vec4 mp = texture2D(uWallPBR, vec2((vWPos.x + vWPos.z) * 0.25, vWPos.y * 0.35));
        diffuseColor.rgb *= (0.93 + 0.12 * mp.b) * (1.0 - 0.18 * wetAt(vWPos.xz));`);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * vec3(1.16, 0.90, 0.54) * floodLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vWPos, diffuseColor.rgb) * 1.10;'); });
    const isqRecess = patch(new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.72, metalness: 0.08 }), 'isqRec', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * vec3(1.10, 0.82, 0.42) * 0.42;'); });
    const isqTerra = patch(new THREE.MeshStandardMaterial({ color: 0xba785c, roughness: 0.76, metalness: 0.02 }), 'isqTer', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
        vec2 tUv = vWPos.xz * 0.28, tFw = max(fwidth(tUv), vec2(1e-4)), tF = abs(fract(tUv) - 0.5);
        float tFade = 1.0 - smoothstep(0.14, 0.36, max(tFw.x, tFw.y));
        float gT = mix(0.92, (1.0 - smoothstep(0.48 - tFw.x, 0.48 + tFw.x, tF.x)) * (1.0 - smoothstep(0.48 - tFw.y, 0.48 + tFw.y, tF.y)), tFade);
        diffuseColor.rgb *= (0.91 + 0.11 * gT) * (0.94 + 0.10 * vnoise(vWPos.xz * 0.12)) * (1.0 - 0.22 * wetAt(vWPos.xz));`); });
    const isqSteel = patch(new THREE.MeshStandardMaterial({ color: 0xbac2ca, roughness: 0.24, metalness: 0.76 }), 'isqStl', hoverable);
    const isqWater = patch(new THREE.MeshStandardMaterial({ color: 0x1689a4, roughness: 0.08, metalness: 0.16 }), 'isqWat', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.12, 0.64, 0.86) * (uNight * 0.85);'); });
    const isqGlass = patch(new THREE.MeshStandardMaterial({ color: 0x26485e, roughness: 0.08, metalness: 0.18 }), 'isqGls', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * vec3(1.15, 0.90, 0.56) * 0.65;'); });
    const isqGlow = patch(new THREE.MeshStandardMaterial({ color: 0xffeec8, roughness: 0.18, emissive: 0xffc864, emissiveIntensity: 0.0 }), 'isqGlw', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.35, 0.98, 0.50) * (1.35 * uNight);'); });
    hall.mh = 0; hall.c = '#44403b'; hall.stO = 4; LMSKIP.add('w850564209'); LMSKIP.add('w850564210');
    /* 1) Dinding fasad Gedung Induk & Bangunan Pendahuluan: deret sirip kolom marmer vertikal rapat tiap 2,6 m (persis foto udara 1 & 2!) */
    let isqEdgeI = 0;
    for (const e of edges(hring, 3.2)) { const D = 2.4, ef = e.fr, yJit = (isqEdgeI++ % 2) * 0.008;
      const mx = (e.a[0] + e.b[0]) * 0.5, mz = (e.a[1] + e.b[1]) * 0.5;
      const isAnnex = (mx > 418 && mz > -1525); // Bangunan Pendahuluan sisi tenggara: kisi grid kotak putih
      const stepC = isAnnex ? 3.2 : 2.65;
      const nc = Math.max(2, Math.round(e.l / stepC));
      /* backing bayangan gelap di balik deret sirip marmer agar kedalaman fluted vertikal muncul tajam! */
      LMK.put(isqRecess, box(ef, e.l / 2, -0.35, -0.4, e.l + 0.1, H + 0.4, 0.55), fid);
      for (let i = 0; i <= nc; i++) {
        const s = e.l * i / nc;
        const isCorner = (i === 0 || i === nc);
        LMK.put(isqMarble, box(ef, s, -D * 0.72, -0.5, isCorner ? 1.45 : 0.76, H + 0.9, isCorner ? 2.4 : 2.1), fid);
      }
      if (isAnnex) {
        for (const y of FL.slice(1)) LMK.put(isqMarble, box(ef, e.l / 2, -D * 0.82, y - 0.42 + yJit, e.l + 2.2, 0.72, 1.8), fid);
      } else {
        /* 2 sabuk lantai halus tersembunyi di belakang sirip utama agar nuansa garis vertikal tetap dominan seperti foto asli */
        for (const y of [10.4, 20.8]) LMK.put(isqMarble, box(ef, e.l / 2, -D * 0.35, y - 0.35 + yJit, e.l + 0.8, 0.55, 0.95), fid);
      }
      /* Lis overstek atap putih lebar & bersih menjorok keluar + parapet tepi atap + deret lampu sorot atap */
      LMK.put(isqMarble, box(ef, e.l / 2, -D * 0.85, H - 0.5 + yJit, e.l + 2 * D + 1.2, 1.95, D + 2.4), fid);
      LMK.put(isqMarble, box(ef, e.l / 2, -D * 1.15, H + 1.42 + yJit, e.l + 2 * D + 1.0, 0.65, 0.52), fid);
      if (e.l > 22) {
        const nSt = Math.max(3, Math.floor(e.l / 12));
        for (let k = 1; k < nSt; k++) {
          const [sx, sz] = ef.P(e.l * k / nSt, -D * 0.6);
          LMK.put(isqSteel, cyl(sx, sz, H + 1.45, 2.2, 0.08, 0.05, 5), fid);
          LMK.put(isqGlow, new THREE.BoxGeometry(0.45, 0.22, 0.28).translate(sx, H + 3.65, sz), fid);
        }
      }
    }
    /* 2) Dek podium atap persegi bertingkat (w850564209) + 4 menara tangga sudut bergaleri horizontal 6 lapis (persis foto 2!) */
    const roofPlinth = REC.p.find(p => p.id === 'w850564209');
    if (roofPlinth) {
      const pr = orient(roofPlinth.r.map(pts2))[0];
      LMK.put(isqMarble, ext([pr], H + 0.2, ISQ.ringTop), fid);
      for (const e of edges(pr, 4)) {
        LMK.put(isqMarble, box(e.fr, e.l / 2, -0.35, ISQ.ringTop - 0.1, e.l + 1.6, 0.95, 0.72), fid);
      }
      /* 4 menara tangga sudut terbuka dengan 6 pelat lantai putih horizontal di setiap sudut gedung induk */
      const po = obbOf(pr);
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const cu = su * (po.L * 0.5 + 4.8), cv = sv * (po.W * 0.5 + 4.8);
        const [tx, tz] = po.P(cu, cv);
        if (!inRing(tx, tz, hring)) continue;
        LMK.put(isqRecess, box(po, cu, cv, 0, 7.6, H, 7.6), fid);
        for (let fl = 0; fl <= 6; fl++) LMK.put(isqMarble, box(po, cu, cv, fl * (H / 6), 8.4, 0.68, 8.4), fid);
        for (const a of [-1, 1]) for (const b of [-1, 1]) LMK.put(isqMarble, box(po, cu + a * 3.8, cv + b * 3.8, -0.4, 0.95, H + 0.8, 0.95), fid);
      }
    }
    /* 3) Portiko Pintu Masuk Utara-Timur (Gerbang Al-Fattah / VIP, persis foto 1 & 2!) */
    { const poH = obbOf(hring);
      const pEdge = edges(hring, 20).sort((a, b) => (a.a[1] + a.b[1]) - (b.a[1] + b.b[1]))[0];
      if (pEdge) {
        const ef = pEdge.fr, sMid = pEdge.l * 0.42;
        LMK.put(isqMarble, box(ef, sMid, -8.8, -0.4, 30.0, 1.15, 16.5), fid); // podium & tangga gerbang
        LMK.put(isqMarble, box(ef, sMid, -8.8, 8.2, 31.6, 1.55, 18.0), fid); // kanopi overstek putih datar
        LMK.put(isqMarble, box(ef, sMid, -8.8, 9.75, 29.8, 0.85, 16.2), fid); // parapet atap portiko
        LMK.put(isqGlass, box(ef, sMid, -4.6, 0.75, 22.0, 7.4, 6.2), fid); // lobi pintu kaca berbingkai
        for (let k = -3; k <= 3; k++) {
          LMK.put(isqMarble, box(ef, sMid + k * 4.4, -15.6, 0.75, 0.95, 7.5, 0.95), fid);
          LMK.put(isqMarble, box(ef, sMid + k * 4.4, -11.2, 0.75, 0.85, 7.5, 0.85), fid);
        }
      }
    }
    /* 4) Teras Raksasa + PLAZA AL-FATTAH INNER COURTYARD BERLANTAI TERAKOTA HANGAT + KOLONADE PUTIH 2 LAPIS! */
    { const R3 = orient(isq.r.map(pts2)), TOP = 3.6, outer = R3[0], holes = R3.slice(1);
      const inTer = (x, z) => inRing(x, z, outer) && !holes.some(h => inRing(x, z, h)) && !inRing(x, z, hring);
      LMK.put(isqMarble, ext([outer, ...holes], -0.5, TOP), fid);
      for (const r of R3) for (const e of edges(r, 4)) { const m = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
        const sv = inTer(m[0] - e.n[0] * 3, m[1] - e.n[1] * 3) ? 1 : inTer(m[0] + e.n[0] * 3, m[1] + e.n[1] * 3) ? -1 : 0; if (!sv) continue;
        const nc = Math.max(2, Math.round(e.l / 4.2)), ef = e.fr;
        LMK.put(isqRecess, box(ef, e.l / 2, sv * 2.4, TOP, e.l, 7.2, 0.5), fid);
        for (let i = 0; i <= nc; i++) {
          LMK.put(isqMarble, box(ef, e.l * i / nc, sv * 1.1, TOP, 0.78, 7.2, 0.92), fid);
        }
        LMK.put(isqMarble, box(ef, e.l / 2, sv * 1.3, TOP + 3.4, e.l + 0.6, 0.55, 1.4), fid); // lantai tingkat 2 kolonade
        LMK.put(isqMarble, box(ef, e.l / 2, sv * 4.6, TOP + 7.2, e.l + 1.4, 0.98, 9.8), fid); // atap selasar putih
        LMK.put(isqMarble, box(ef, e.l / 2, sv * 0.2, TOP + 8.18, e.l + 1.2, 0.45, 0.42), fid);
      }
      /* Pelataran dalam (Plaza Al-Fattah): lantai batu TERAKOTA berpola grid travertine + kanal air refleksi + planter tepi + SULUR RAMBAT HIJAU arkade (Mosque_Wall_and_Spooky_Steeples.jpg!) */
      for (const hl of holes) {
        const hlCCW = hl.slice().reverse();
        const oH = obbOf(hlCCW);
        if (oH.L < 16 || oH.W < 12) continue;
        LMK.put(isqTerra, ext([hlCCW], 0.06, 0.40), fid);
        const fC = frame(oH.cx, oH.cz, oH.a);
        const insideHole = (x, z) => inRing(x, z, hlCCW) && !inRing(x, z, hring);
        addSterileOBB(oH.cx, oH.cz, oH.L * 0.48, oH.W * 0.48, oH.a, 'istiqlal_courtyard');
        // Grid travertine inlaid rata di atas terakota (memecah hamparan coklat polos!)
        for (let du = -oH.L * 0.42; du <= oH.L * 0.42; du += 12.0) {
          const [gx, gz] = fC.P(du, 0);
          if (insideHole(gx, gz)) LMK.put(isqMarble, box(fC, du, 0, 0.36, 0.46, 0.08, oH.W * 0.84), fid);
        }
        for (let dv = -oH.W * 0.38; dv <= oH.W * 0.38; dv += 12.0) {
          const [gx, gz] = fC.P(0, dv);
          if (insideHole(gx, gz)) LMK.put(isqMarble, box(fC, 0, dv, 0.36, oH.L * 0.84, 0.08, 0.46), fid);
        }
        // Kolam kanal refleksi air memanjang di tengah masing-masing courtyard
        const [rxC, rzC] = fC.P(0, 0);
        if (insideHole(rxC, rzC)) {
          LMK.put(isqGranite, box(fC, 0, 0, 0.38, Math.min(28, oH.L * 0.44), 0.24, Math.min(8.2, oH.W * 0.20)), fid);
          LMK.put(isqWater,   box(fC, 0, 0, 0.56, Math.min(26.4, oH.L * 0.41), 0.08, Math.min(6.6, oH.W * 0.16)), fid);
        }
        for (const su of [-oH.L * 0.36, 0, oH.L * 0.36]) for (const sv of [-oH.W * 0.32, oH.W * 0.32]) {
          const [lx, lz] = fC.P(su, sv);
          if (!insideHole(lx, lz)) continue;
          LMK.put(isqGranite, cyl(lx, lz, 0.38, 0.55, 0.32, 0.22, 8), fid);
          LMK.put(isqSteel, cyl(lx, lz, 0.90, 4.4, 0.09, 0.06, 6), fid);
          LMK.put(isqGlow, new THREE.OctahedronGeometry(0.38, 0).translate(lx, 5.45, lz), fid);
        }
        // Planter tepi bersemak rapi sepanjang lantai kolonade dalam (zero blocky green voxel cubes in upper arcade!)
        for (const sv of [-oH.W * 0.40, oH.W * 0.40]) {
          for (let du = -oH.L * 0.32; du <= oH.L * 0.32; du += 14.0) {
            const [px, pz] = fC.P(du, sv);
            if (!insideHole(px, pz)) continue;
            LMK.put(isqGranite, box(fC, du, sv, 0.38, 4.2, 0.42, 1.8), fid);
            (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []).push([px, 0.78, pz, (du + sv) * 0.4, 1.35, 0.85, 1.15, 0.20, 0.54, 0.18, 'shrubPucuk']);
          }
        }
      }
      /* PODIUM PLINTH KAKI MENARA ISTIQLAL 96,66 m (w850564208 di 433.5, -1358 -> R=5.4 m ketat di dalam teras kolonade 7.16 m, NOL sabit air mencuat!) */
      { const mn = REC.p.find(p => p.id === 'w850564208');
        const [mxM, mzM] = mn ? centroid(pts2(mn.r[0])) : [433.5, -1358.0];
        LMK.put(isqGranite, cyl(mxM, mzM, -0.15, 0.55, 5.4, 5.6, 20), fid);
        LMK.put(isqMarble,  cyl(mxM, mzM,  0.38, 0.36, 4.8, 5.0, 20), fid);
        addSterileOBB(mxM, mzM, 6.2, 6.2, 0, 'istiqlal_minaret_plaza');
      }
      /* 5) REVITALISASI TEPI KALI CILIWUNG:
         Tanggul utama sudah dibangun bersih oleh roads.js (nol tembok ganda/parit kembar!);
         hanya pasang coping batu rendah rapi mengelilingi pulau tengah Kali Ciliwung (r11660747 hole) yang tidak memiliki turap roads.js! */
      { const r11 = REC.a.find(a => a.id === 'r11660747');
        if (r11 && r11.r && r11.r[1]) {
          const islRing = roundedPoly(ccw(pts2(r11.r[1])), 1.8, 4);
          LMK.put(isqGranite, ext([islRing], -1.45, 0.18), fid);
          LMK.put(isqTurf,    ext([safeInset(islRing, 0.55) || islRing], 0.14, 0.24), fid);
        }
      }

      /* Tangga Amfiteater Tepi Sungai Ciliwung AKURAT & tertanam dalam (-1.65 m) ke lereng tepi sungai (bebas air, bebas footpath, bebas semua jembatan!) */
      for (const [ax, az, tx, tz, aLen, sideSign] of [
        [489.2, -1494.8, 10.5,  19.5, 15.0, +1], // tepi barat [484,-1504.5]->[494.5,-1485] selatan Jembatan Al-Fattah (4.5 m bebas w168977865!)
        [480.8, -1340.2, 29.5, -40.5, 22.0, +1], // tepi timur [466,-1320]->[495.5,-1360.5] Taman Wijaya Kusuma (25.7 m bebas jalan!)
      ]) {
        const aRot = Math.atan2(tz, tx);
        const fAmp = frame(ax, az, aRot);
        for (let st = 0; st < 4; st++) {
          const dv = sideSign * (0.95 + st * 1.10);
          const yt = 0.16 + st * 0.22;
          const baseY = st === 0 ? -1.65 : (yt - 0.55);
          LMK.put(isqGranite, box(fAmp, 0, dv, baseY, aLen, (yt + 0.03) - baseY, 1.18), fid);
          LMK.put(isqMarble,  box(fAmp, 0, dv, yt + 0.03, aLen, 0.08, 1.08), fid);
        }
      }

      /* 7 JEMBATAN PENYEBERANGAN LENGKUNG HALUS (10-segmen camber sin^1.35) 1:1 SIMPUL OSM:
         Ujung p0 & p1 mendarat RATA persis di y = 0.27 m menyambung ke footpath 0.262 m (NOL tebing mengambang!),
         puncak tengah 1.0..1.15 m melengkung rapi di atas sungai + abutment tertanam ke dasar kanal -1.65 m! */
      for (const [brId, bW, isMain] of [
        ['w168977869', 6.2, true],   // Jembatan Utama Al-Fattah
        ['w508138526', 4.4, false],  // Jembatan Utara Parkir
        ['w168977868', 4.8, false],  // Jembatan Taman Wijaya Kusuma
        ['w850564219', 3.8, false],  // Jembatan Barat Pulau Ciliwung
        ['w850564220', 3.8, false],  // Jembatan Timur Pulau Ciliwung
        ['w1581450592', 4.4, false], // Jembatan Utara Ciliwung
        ['w1581450593', 3.6, false], // Jembatan Pejalan Kanal Barat (sejajar jembatan kuning w168977866)
      ]) {
        const rBr = REC.r.find(r => r.id === brId);
        if (!rBr || !rBr.p) continue;
        const rPts = pts2(rBr.p), p0 = rPts[0], p1 = rPts[rPts.length - 1];
        const dx = p1[0] - p0[0], dz = p1[1] - p0[1], bSpan = Math.hypot(dx, dz);
        if (bSpan < 4) continue;
        const bang = Math.atan2(dz, dx), peak = isMain ? 0.88 : 0.72, N = 10;
        const archY = t => 0.27 + peak * Math.pow(Math.max(0, Math.sin(Math.PI * t)), 1.35);
        const putArchSeg = (mat, mx, mz, yc, segL, h, w, pitch, latOff = 0) => {
          const g = new THREE.BoxGeometry(segL, h, w);
          g.rotateZ(pitch);
          if (latOff) g.translate(0, 0, latOff);
          g.rotateY(-bang);
          g.translate(mx, yc, mz);
          LMK.put(mat, g, fid);
        };
        for (let k = 0; k < N; k++) {
          const t0 = k / N, t1 = (k + 1) / N, tm = (t0 + t1) * 0.5;
          const y0 = archY(t0), y1 = archY(t1), ym = (y0 + y1) * 0.5;
          const dy = y1 - y0, ds = bSpan / N, seg3D = Math.hypot(ds, dy), pitch = Math.atan2(dy, ds);
          const mx = p0[0] + dx * tm, mz = p0[1] + dz * tm;
          putArchSeg(isqMarble,  mx, mz, ym - 0.18, seg3D + 0.16, 0.36, bW, pitch);
          putArchSeg(isqGranite, mx, mz, ym + 0.02, seg3D + 0.12, 0.06, bW - 0.88, pitch);
          for (const sd of [-1, 1]) {
            const lat = sd * (bW * 0.5 - 0.16);
            putArchSeg(isqMarble,  mx, mz, ym + 0.44, seg3D + 0.14, 0.88, 0.26, pitch, lat);
            putArchSeg(isqFenceDk, mx, mz, ym + 0.91, seg3D + 0.14, 0.10, 0.14, pitch, lat);
            if (isMain) putArchSeg(isqGlow, mx, mz, ym - 0.06, seg3D + 0.06, 0.12, 0.10, pitch, sd * (bW * 0.5 + 0.02));
          }
        }
        // Abutment beton tertanam penuh ke lereng bantaran di kedua ujung (t=0.06 & t=0.94) -> nol celah mengambang!
        const fBrEnd = frame((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, bang);
        for (const su of [-1, 1]) LMK.put(isqGranite, box(fBrEnd, su * (bSpan * 0.44), 0, -1.65, 2.8, 1.94, bW + 0.3), fid);
        addSterileOBB((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, bSpan * 0.5, bW * 0.5 + 0.9, bang, 'ciliwung_bridge');
      }

      /* PLAZA PARKIR TIMUR & PLAZA AL-FATTAH TIMUR TERPADU (bersudut lengkung halus roundedPoly!) */
      {
        const eastPlazaPoly = roundedPoly(ccw([
          [456.5,-1668.0],[463.5,-1636.0],[489.5,-1541.0],[514.5,-1497.0],[534.5,-1482.0],
          [548.5,-1466.0],[560.5,-1447.0],[574.5,-1452.0],[592.0,-1484.0],[570.5,-1535.0],
          [557.5,-1564.0],[538.0,-1610.0],[518.5,-1655.0],[507.5,-1673.0],
        ]), 3.5, 4);
        // Plaza dasar di y = -0.15..0.14 m (< jalur service 0.302 m agar lajur kendaraan OSM tetap mulus di atas batu!)
        LMK.put(isqParkPave, ext([eastPlazaPoly], -0.15, 0.14), fid);
        addSterileOBB(530, -1565, 36, 68, -0.45, 'istiqlal_east_parking_plaza');
        // Pulau tanaman & stopper kuning parkir SEJAJAR (+1.095 rad) persis di antara jalur parkir timur w1498908881/882!
        for (const [ix, iz, ilen, iang] of [[492.7,-1632.4,24,+1.095],[507.6,-1604.2,22,+1.095],[521.8,-1611.6,20,+1.095]]) {
          const fIs = frame(ix, iz, iang);
          LMK.put(isqMarble, box(fIs, 0, 0, 0.10, ilen, 0.24, 1.85), fid);
          LMK.put(isqTurf,   box(fIs, 0, 0, 0.24, ilen - 0.5, 0.14, 1.35), fid);
          for (let ku = -ilen * 0.40; ku <= ilen * 0.40; ku += 3.2) {
            for (const sv of [-1.25, 1.25]) LMK.put(isqYellowBay, box(fIs, ku, sv, 0.14, 1.85, 0.14, 0.24), fid);
          }
          (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []).push([ix, 0.32, iz, iang, 1.4, 0.85, 1.15, 0.20, 0.52, 0.18, 'shrubPucuk']);
          (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []).push([ix + 0.4, iz - 0.5, 11, 0.72, 0.50, 2, 0.26]);
        }
        /* Bundaran pelataran podium batu Plaza Al-Fattah Timur (528.8, -1497.8, R_outer=6.4 m -> +3.2 m BEBAS tanggul Ciliwung, bebas tiang PJU & pohon, top 0.30 m > footway 0.262 m!) */
        const [px, pz] = [528.8, -1497.8];
        LMK.put(isqGranite, cyl(px, pz, 0.04, 0.18, 6.4, 6.5, 32), fid);
        LMK.put(isqMarble,  cyl(px, pz, 0.18, 0.12, 5.9, 6.0, 32), fid);
        LMK.put(isqGranite, cyl(px, pz, 0.26, 0.10, 2.05, 2.05, 24), fid);
        LMK.put(isqMarble,  new THREE.TorusGeometry(2.20, 0.22, 6, 24).rotateX(Math.PI / 2).translate(px, 0.39, pz), fid);
        for (let kb = 0; kb < 6; kb++) {
          const ab = (kb / 6) * Math.PI * 2 + 0.25;
          const fb = frame(px + Math.cos(ab) * 4.35, pz + Math.sin(ab) * 4.35, ab + Math.PI * 0.5);
          LMK.put(isqMarble, box(fb, 0, 0, 0.30, 1.75, 0.42, 0.56), fid);
        }
        window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || [];
        window.__EXTRA_SHRUBS.push([px, 0.36, pz, 1.2, 1.45, 1.15, 1.45, 0.20, 0.52, 0.16, 'shrubPalm']);
        for (let ks = 0; ks < 6; ks++) {
          const as = (ks / 6) * Math.PI * 2;
          const kKind = ks % 2 === 0 ? 'shrubBloom' : 'shrubPucuk';
          const kCol = ks % 2 === 0 ? [0.76, 0.24, 0.46] : [0.52, 0.24, 0.18];
          window.__EXTRA_SHRUBS.push([px + Math.cos(as) * 1.12, 0.36, pz + Math.sin(as) * 1.12, as, 1.05, 0.78, 1.05, kCol[0], kCol[1], kCol[2], kKind]);
        }
        (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []).push([px, pz, 3, 0.48, 0.40, 2, 0.36]);
        for (const [bx, bz, sc, bKind] of [
          [505,-1476,1.3,'shrubBloom'],[516,-1466,1.4,'shrubPucuk'],[532,-1452,1.3,'shrubGrass'],
          [511,-1525,1.25,'shrubPalm'],[503,-1542,1.3,'shrubBloom'],[496,-1558,1.25,'shrubPucuk'],
          [486,-1578,1.3,'shrubGrass'],[478,-1598,1.25,'shrubPalm'],
        ]) {
          window.__EXTRA_SHRUBS.push([bx, 0.14, bz, bx * 0.31, sc, sc * 0.9, sc, 0.22, 0.52, 0.17, bKind]);
        }
      }

      /* TAMAN WIJAYA KUSUMA: memakai kontur rumput alami DEM ground.js secara utuh (NOL pelat rumput datar melayang di atas ukiran sungai!) + skylight ventilasi & lampu LED taman */
      {
        // Skylight kaca & kisi louvre ventilasi Taman Wijaya Kusuma (step_121.png, aman +53 m dari jalan!)
        const fSky = frame(480.0, -1392.0, -0.52);
        LMK.put(isqGranite, box(fSky, 0, 0, -0.10, 14.5, 0.55, 8.8), fid);
        LMK.put(isqFenceDk, box(fSky, 0, 0,  0.42, 13.6, 0.62, 7.6), fid);
        LMK.put(isqTunGlass,box(fSky, 0, 0,  1.02, 12.8, 0.22, 6.8), fid);
        for (let lu = -5.4; lu <= 5.4; lu += 1.8) LMK.put(isqMarble, box(fSky, lu, 0, 1.18, 0.24, 0.18, 7.2), fid);
        addSterileOBB(480, -1392, 9.0, 6.0, -0.52, 'taman_wijaya_skylight');
        // Kursi taman batu & lampu taman LED modern sepanjang jalur Taman Wijaya Kusuma
        for (const [lx, lz, aL] of [[466,-1342,0.5],[484,-1370,0.5],[512,-1412,0.5],[532,-1354,-0.5],[562,-1386,-0.5],[586,-1410,-0.5]]) {
          LMK.put(isqSteel, cyl(lx, lz, 0.12, 4.2, 0.10, 0.07, 6), fid);
          LMK.put(isqGlow,  box(frame(lx, lz, aL), 0.35, 0, 4.30, 0.85, 0.12, 0.34), fid);
          (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []).push([lx - 1.2, 0.14, lz + 0.8, lx * 0.3, 1.25, 0.80, 1.25, 0.20, 0.54, 0.18]);
        }
        // Jaket arsitektural rapi untuk bangunan pendukung di Taman & Plaza Al-Fattah (menutup bersih puncak atap Stage 1 rf=1 tanpa z-fighting!)
        for (const pId of ['w1502926932', 'w1502926941', 'w1502926942', 'w504920507', 'w1481727471', 'w1481727472']) {
          const bRec = REC.b.find(b => b.id === pId);
          if (!bRec || !bRec.r?.[0]) continue;
          const bRing = orient(bRec.r.map(pts2))[0], bo = obbOf(bRing), bfid = BID.get(pId) ?? fid;
          const isHipRf = bRec.rf === 1;
          const bH = (bRec.h || 4.2) + (isHipRf ? 0.35 : 0.65);
          LMK.put(isqGranite,  ext([offR(bRing, 0.18)], -0.25, 0.65), bfid);
          LMK.put(isqTunGlass, ext([offR(bRing, 0.14)], 0.62, bH - 0.35), bfid);
          LMK.put(isqMarble,   ext([offR(bRing, 0.42)], bH - 0.35, bH + 0.12), bfid);
          if (isHipRf) {
            LMK.put(isqFenceDk, ((bo.u1 - bo.u0) >= (bo.v1 - bo.v0))
              ? hip(bo, bo.u0 - 0.52, bo.u1 + 0.52, bo.v0 - 0.52, bo.v1 + 0.52, bH + 0.05, bH + 2.25)
              : hip(frame(bo.cx, bo.cz, bo.a + Math.PI * 0.5), bo.v0 - 0.52, bo.v1 + 0.52, -bo.u1 - 0.52, -bo.u0 + 0.52, bH + 0.05, bH + 2.25), bfid);
          }
          for (const e of edges(bRing, 3)) {
            LMK.put(isqFenceDk, box(e.fr, e.l * 0.5, 0.20, 0.62, 0.22, bH - 0.9, 0.22), bfid);
          }
        }
      }

      /* ISTIQLAL CIVIC PARKLAND, MULTI-STRATA TROPICAL FLORA & CONTEXTUAL URBAN ENVIRONMENT:
         All coordinates mathematically verified against OSM rails, roads, footpaths, water, & buildings! */
      {
        const extraTrees = (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []);
        const extraShrubs = (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []);

        const putParkNode = (cx, cz, outerR, nBench = 4, tag = 'istiqlal_park_node') => {
          LMK.put(isqGranite, cyl(cx, cz, -0.15, 0.24, outerR, outerR + 0.12, 28), fid);
          LMK.put(isqMarble,  cyl(cx, cz,  0.07, 0.09, outerR - 0.35, outerR - 0.28, 28), fid);
          const ringR = Math.min(1.65, outerR * 0.38);
          LMK.put(isqGranite, cyl(cx, cz, 0.14, 0.26, ringR, ringR + 0.08, 20), fid);
          LMK.put(isqMarble,  new THREE.TorusGeometry(ringR, 0.14, 6, 20).rotateX(Math.PI / 2).translate(cx, 0.42, cz), fid);
          for (let kb = 0; kb < nBench; kb++) {
            const ab = (kb / nBench) * Math.PI * 2 + 0.38;
            const bx = cx + Math.cos(ab) * (outerR - 1.15), bz = cz + Math.sin(ab) * (outerR - 1.15);
            const fb = frame(bx, bz, ab + Math.PI * 0.5);
            LMK.put(isqGranite, box(fb, -0.58, 0, 0.14, 0.24, 0.36, 0.48), fid);
            LMK.put(isqGranite, box(fb,  0.58, 0, 0.14, 0.24, 0.36, 0.48), fid);
            LMK.put(isqMarble,  box(fb,  0,    0, 0.48, 1.65, 0.12, 0.54), fid);
          }
          extraShrubs.push([cx, 0.36, cz, cx * 0.2, 1.35, 1.10, 1.35, 0.20, 0.50, 0.16, 'shrubPalm']);
          for (let ks = 0; ks < 4; ks++) {
            const as = (ks / 4) * Math.PI * 2 + 0.4;
            const isGold = ks % 2 === 0;
            extraShrubs.push([
              cx + Math.cos(as) * (ringR * 0.55), 0.34, cz + Math.sin(as) * (ringR * 0.55), as,
              0.92, 0.72, 0.92, isGold ? 0.86 : 0.78, isGold ? 0.62 : 0.22, isGold ? 0.16 : 0.44, 'shrubBloom',
            ]);
          }
          addSterileOBB(cx, cz, outerR + 0.8, outerR + 0.8, 0, tag);
        };

        const putGatePier = (gx, gz, yaw) => {
          const gf = frame(gx, gz, yaw);
          LMK.put(isqGranite, box(gf, 0, 0, -0.15, 1.45, 0.75, 1.45), fid);
          LMK.put(isqMarble,  box(gf, 0, 0,  0.58, 1.16, 2.95, 1.16), fid);
          LMK.put(isqGranite, box(gf, 0, 0,  3.52, 1.38, 0.24, 1.38), fid);
          LMK.put(goldM,      box(gf, 0, 0,  3.76, 1.02, 0.12, 1.02), fid);
          LMK.put(isqGlow,    box(gf, 0, 0,  3.88, 0.46, 0.32, 0.46), fid);
        };

        const putPlanterBed = (px, pz, yaw, len, wid, tag) => {
          const pf = frame(px, pz, yaw);
          LMK.put(isqGranite, box(pf, 0, 0, -0.15, len, 0.52, wid), fid);
          LMK.put(isqMarble,  box(pf, 0, 0,  0.35, len + 0.12, 0.10, wid + 0.12), fid);
          LMK.put(isqTurf,    box(pf, 0, 0,  0.34, len - 0.42, 0.12, wid - 0.42), fid);
          const nS = Math.max(2, Math.floor(len / 2.2));
          for (let k = 0; k < nS; k++) {
            const u = ((k + 0.5) / nS - 0.5) * (len - 0.9);
            const [sx, sz] = pf.P(u, 0);
            const kind = k % 3 === 0 ? 'shrubBloom' : k % 3 === 1 ? 'shrubPucuk' : 'shrubGrass';
            const col = k % 3 === 0 ? [0.82, 0.26, 0.46] : k % 3 === 1 ? [0.54, 0.22, 0.18] : [0.22, 0.54, 0.20];
            extraShrubs.push([sx, 0.42, sz, yaw + k * 0.7, 1.15, 0.82, 1.05, col[0], col[1], col[2], kind]);
          }
          for (const sd of [-1, 1]) {
            const [bx, bz] = pf.P(sd * (len * 0.5 + 0.95), 0);
            LMK.put(isqSteel, cyl(bx, bz, -0.10, 0.92, 0.085, 0.085, 8), fid);
            LMK.put(isqGlow,  cyl(bx, bz,  0.74, 0.08, 0.090, 0.090, 8), fid);
          }
          addSterileOBB(px, pz, len * 0.5 + 1.4, wid * 0.5 + 0.8, yaw, tag);
        };

        // 1) North Istiqlal Garden Resting Plaza (406, -1655) & Gerbang Utara / Pos Ar-Razzaq
        putParkNode(406.0, -1655.0, 4.5, 4, 'istiqlal_north_garden_plaza');
        putGatePier(380.5, -1696.5, -0.22);
        putGatePier(393.0, -1699.0, -0.22);
        {
          // Sleek modern granite & glass security booth (Pos Satpam Gerbang Utara)
          const fG = frame(396.5, -1699.5, -0.22);
          LMK.put(isqGranite,  box(fG, 0, 0, -0.15, 3.2, 0.32, 2.6), fid);
          LMK.put(isqMarble,   box(fG, 0, 0,  0.16, 2.7, 1.05, 2.1), fid);
          LMK.put(isqTunGlass, box(fG, 0, 0,  1.20, 2.62, 1.25, 2.02), fid);
          LMK.put(isqMarble,   box(fG, 0, 0,  2.45, 3.45, 0.24, 2.85), fid);
          LMK.put(isqFenceDk,  box(fG, 0, 0,  2.69, 3.50, 0.08, 2.90), fid);
          addSterileOBB(396.5, -1699.5, 2.4, 2.2, -0.22, 'istiqlal_north_guard_booth');
        }
        // Landscaped granite planter islands + steel bollards along Jl. Ir. H. Juanda verge
        putPlanterBed(360.0, -1692.0, -0.18, 9.2, 2.1, 'juanda_verge_planter_w');
        putPlanterBed(406.0, -1703.0, -0.18, 10.4, 2.1, 'juanda_verge_planter_e');

        // 2) SW Istiqlal Garden Resting Plaza (382, -1361) & West Gate Piers
        putParkNode(382.0, -1361.0, 3.6, 4, 'istiqlal_sw_garden_plaza');
        putGatePier(315.5, -1434.0, 0.72);
        putGatePier(322.5, -1425.0, 0.72);

        // 3) Taman Wijaya Kusuma Open Slatted Pavilion (514, -1332) & SE Ciliwung Bank Resting Node (528, -1272.5)
        {
          const fPav = frame(514.0, -1332.0, -0.52);
          LMK.put(isqGranite, box(fPav, 0, 0, -0.15, 5.8, 0.32, 4.4), fid);
          LMK.put(isqMarble,  box(fPav, 0, 0,  0.16, 5.2, 0.08, 3.8), fid);
          for (const su of [-2.2, 2.2]) for (const sv of [-1.55, 1.55]) {
            const [cxP, czP] = fPav.P(su, sv);
            LMK.put(isqFenceDk, cyl(cxP, czP, 0.16, 3.05, 0.11, 0.10, 8), fid);
          }
          LMK.put(isqMarble,  box(fPav, 0, 0, 3.18, 5.6, 0.22, 4.2), fid);
          for (let lu = -2.2; lu <= 2.2; lu += 0.55) LMK.put(isqFenceDk, box(fPav, lu, 0, 3.08, 0.10, 0.12, 3.8), fid);
          LMK.put(isqGlow,    box(fPav, 0, 0, 3.04, 3.4, 0.08, 0.28), fid);
          for (const sv of [-1.15, 1.15]) LMK.put(isqMarble, box(fPav, 0, sv, 0.24, 3.2, 0.44, 0.56), fid);
          addSterileOBB(514.0, -1332.0, 3.6, 2.9, -0.52, 'taman_wk_pavilion');
        }
        putPlanterBed(528.0, -1272.5, -0.32, 7.6, 1.85, 'ciliwung_se_bank_planter');

        // 4) 13 Verified Architectural LED Park Lamps across North Lawn, SW Park, Taman WK & SE Ciliwung Bank
        for (const [lx, lz, aL] of [
          [372,-1688,0.2],[414,-1662,-0.5],[412,-1640,-0.5],[386,-1644,0.4],
          [330,-1410,0.6],[340,-1390,0.6],[372,-1364,-0.3],[390,-1360,-0.3],
          [498,-1330,0.5],[512,-1320,0.5],[526,-1334,-0.5],[524,-1274,-0.3],[536,-1273,-0.3],
        ]) {
          LMK.put(isqGranite, cyl(lx, lz, -0.12, 0.34, 0.20, 0.16, 8), fid);
          LMK.put(isqSteel,   cyl(lx, lz,  0.20, 4.15, 0.09, 0.06, 6), fid);
          LMK.put(isqGlow,    box(frame(lx, lz, aL), 0.34, 0, 4.32, 0.78, 0.11, 0.30), fid);
        }

        // 5) 39 Verified Multi-Strata Tropical Jakarta Trees (Palem Raja 3, Tabebuya Pink 4, Bungur 5, Ketapang Kencana 11, Bambu 12, Tabebuya Kuning 13, Semak Tropis 15)
        const curatedTrees = [
          // North Istiqlal Lawn (r22181320 + w1582428315)
          [345,-1648,11,0.92],[348,-1664,4,0.94],[350,-1680,13,0.92],[364,-1666,5,0.92],[368,-1684,3,0.98],
          [376,-1672,11,0.90],[384,-1636,3,0.98],[388,-1654,13,0.94],[408,-1634,11,0.94],[410,-1674,5,0.92],
          [398,-1676,4,0.92],[408,-1690,11,0.90],[420,-1690,13,0.90],[402,-1624,15,0.88],[374,-1628,15,0.88],
          [342,-1632,15,0.88],[386,-1686,3,0.96],
          // West & SW Istiqlal Setback (strictly clear of KRL viaduct >= 14m!)
          [324,-1424,11,0.90],[334,-1404,4,0.92],[332,-1386,13,0.90],[344,-1380,3,0.96],
          [366,-1368,11,0.90],[380,-1368,4,0.90],[392,-1354,13,0.90],[396,-1364,3,0.95],[360,-1374,5,0.88],
          // Taman Wijaya Kusuma & SE Ciliwung Bank (w1581450591 & w1581450596)
          [482,-1326,12,0.90],[492,-1334,11,0.94],[496,-1318,4,0.92],[506,-1324,13,0.92],[518,-1338,3,0.98],
          [526,-1342,5,0.92],[534,-1348,11,0.92],[524,-1356,4,0.90],[518,-1374,13,0.90],
          [518,-1274,12,0.88],[528,-1274,4,0.88],[540,-1271,13,0.86],[534,-1275,15,0.82],
        ];
        const shrubKinds = ['shrubBloom', 'shrubPucuk', 'shrubGrass', 'shrubPalm', 'shrub'];
        for (let ti = 0; ti < curatedTrees.length; ti++) {
          const [tx, tz, sp, sc] = curatedTrees[ti];
          extraTrees.push([tx, tz, sp, sc, 0.9, 2, 0.08]);
          // Layered understory ornamental shrub cluster around specimen trees
          const ang = (ti * 2.39996) % (Math.PI * 2);
          const dist = 1.65 + (ti % 3) * 0.45;
          const sKind = shrubKinds[ti % shrubKinds.length];
          const sCol = sKind === 'shrubBloom'
            ? ((ti & 1) ? [0.80, 0.22, 0.45] : [0.90, 0.66, 0.16])
            : sKind === 'shrubPucuk' ? [0.52, 0.22, 0.18]
            : [0.18 + (ti % 4) * 0.03, 0.46 + (ti % 3) * 0.04, 0.16];
          extraShrubs.push([tx + Math.cos(ang) * dist, 0.14, tz + Math.sin(ang) * dist, ang, 1.25, 0.85, 1.18, sCol[0], sCol[1], sCol[2], sKind]);
        }

        /* =========================================================================
           AIR MANCUR MASJID ISTIQLAL & TAMAN KOLAM REFLEKSI (w692558957 — 1:1 VERIFIED
           Google Maps Satellite z19/z20, May 2025 Jl. Perwira/Al Ikhlas SV & Photos):
           - Exact OSM circular fountain center (337.2, -1297.7), R = 20.0 m (Ø 40 m)
           - Iconic Friedrich Silaban cantilevered flared white chalice / mushroom bowl
           - Continuous filleted granite + white-tiled lake embankment on all 17 edges
           - Jl. Al Ikhlas terracotta brick promenade + brown horizontal waterfront guardrail
           - Jl. Perwira black wrought-iron perimeter fence, ochre shelters & SE access ramp
           - Jl. Inspeksi Jl. Kereta west fence, curved stone lakeshore walkway & tropical grove
           - Sleek white/concrete architectural bridges on w168977980 & w168977866
           ========================================================================= */
        {
          const FX = 337.2, FZ = -1297.7;
          const pondY = (ctx.terrain && ctx.terrain.mode === 'flat') ? 0.18 : 0.06;
          const bedY  = -1.55;
          const ringBot = bedY;
          const ringTop = pondY + 0.86;
          const innerWatY = pondY + 0.44;
          const V2 = (r, y) => new THREE.Vector2(r, y);

          /* 1) Floating Ø 40 m Modernist Circular Fountain Ring (R_out = 20.0 m, R_in = 18.55 m, 48-seg smooth lathe!) */
          const outerRingProf = [
            V2(18.55, ringBot),
            V2(20.15, ringBot),
            V2(20.15, pondY + 0.10),
            V2(20.00, pondY + 0.14),
            V2(20.00, ringTop - 0.12),
            V2(20.18, ringTop - 0.08),
            V2(20.18, ringTop),
            V2(18.55, ringTop),
            V2(18.55, ringBot),
          ];
          LMK.put(isqMarble, new THREE.LatheGeometry(outerRingProf, 48).translate(FX, 0, FZ), fid);
          // Cerulean-blue Istiqlal coping cap rim & inner lip (CCW outward-wound closed lathe profile!)
          const blueCapProf = [
            V2(18.50, ringTop - 0.14),
            V2(18.72, ringTop - 0.14),
            V2(18.72, ringTop - 0.02),
            V2(20.22, ringTop - 0.02),
            V2(20.22, ringTop + 0.06),
            V2(18.50, ringTop + 0.06),
            V2(18.50, ringTop - 0.14),
          ];
          LMK.put(isqPoolRimBl, new THREE.LatheGeometry(blueCapProf, 48).translate(FX, 0, FZ), fid);
          // 48 subtle vertical architectural concrete ribs & warm dusk LED accent rim beneath outer overhang
          for (let kr = 0; kr < 48; kr++) {
            const ar = (kr / 48) * Math.PI * 2;
            const fr = frame(FX + Math.cos(ar) * 20.06, FZ + Math.sin(ar) * 20.06, ar);
            LMK.put(isqGranite, box(fr, 0, 0, pondY + 0.02, 0.14, 0.74, 0.22), fid);
          }
          LMK.put(isqGlow, new THREE.TorusGeometry(20.12, 0.08, 6, 48).rotateX(Math.PI * 0.5).translate(FX, ringTop - 0.11, FZ), fid);
          // True opaque optical animated fountain water inside the Ø 40 m ring (wType=3: concentric ripples, Fresnel sky reflection, zero neon plastic clipping over jets!)
          if (flatPoly && waterMat) {
            const innerRingPts = Array.from({ length: 48 }, (_, i) => {
              const a = -(i / 48) * Math.PI * 2;
              return [FX + Math.cos(a) * 18.54, FZ + Math.sin(a) * 18.54];
            });
            const fWaterMesh = new THREE.Mesh(flatPoly([innerRingPts], innerWatY, fid, 3, 0), waterMat);
            fWaterMesh.receiveShadow = true;
            fWaterMesh.matrixAutoUpdate = false;
            fWaterMesh.updateMatrix();
            scene.add(fWaterMesh);
            if (WATER_MESHES) WATER_MESHES.push(fWaterMesh);
          } else {
            LMK.put(sharedPoolWater, new THREE.CylinderGeometry(18.52, 18.52, 0.14, 48).translate(FX, innerWatY - 0.06, FZ), fid);
          }

          /* 2) Concentric Stainless Nozzle Manifolds + Physical Jet Nozzles + Warm Underwater Uplights (1:1 synced to JET_SPEC!) */
          for (const [mRad, nNoz] of [[17.6, 36], [11.5, 24]]) {
            LMK.put(isqSteel, new THREE.TorusGeometry(mRad, 0.085, 6, 48).rotateX(Math.PI * 0.5).translate(FX, innerWatY + 0.08, FZ), fid);
            for (let kn = 0; kn < nNoz; kn++) {
              const an = (kn / nNoz) * Math.PI * 2;
              const nx = FX + Math.cos(an) * mRad, nz = FZ + Math.sin(an) * mRad;
              LMK.put(isqSteel, cyl(nx, nz, innerWatY + 0.05, 0.34, 0.055, 0.095, 6), fid);
              if (kn % 3 === 0) {
                LMK.put(isqGlow, cyl(FX + Math.cos(an) * (mRad - 0.45), FZ + Math.sin(an) * (mRad - 0.45), innerWatY + 0.02, 0.14, 0.16, 0.18, 6), fid);
              }
            }
          }

          /* 3) Iconic Friedrich Silaban Central Flared Chalice / Mushroom Fountain Monument (36-seg sculpted Lathe!) */
          const chProf = [
            V2(0.01, bedY),
            V2(4.60, bedY),
            V2(4.40, innerWatY - 0.10),
            V2(3.35, innerWatY + 0.16),
            V2(2.35, innerWatY + 0.28),
            V2(1.48, innerWatY + 0.56),
            V2(1.42, innerWatY + 1.12),
            V2(1.88, innerWatY + 1.56),
            V2(3.65, innerWatY + 2.02),
            V2(5.45, innerWatY + 2.34),
            V2(5.72, innerWatY + 2.48),
            V2(5.72, innerWatY + 2.66),
            V2(5.32, innerWatY + 2.66),
            V2(4.95, innerWatY + 2.38),
            V2(2.60, innerWatY + 2.18),
            V2(0.92, innerWatY + 2.14),
            V2(0.01, innerWatY + 2.14),
          ];
          LMK.put(isqMarble, new THREE.LatheGeometry(chProf, 36).translate(FX, 0, FZ), fid);
          // 12 radial architectural underside structural ribs flaring up the chalice stem
          for (let kb = 0; kb < 12; kb++) {
            const ab = (kb / 12) * Math.PI * 2;
            const fb = frame(FX + Math.cos(ab) * 2.55, FZ + Math.sin(ab) * 2.55, ab);
            LMK.put(isqGranite, box(fb, -0.55, 0, innerWatY + 0.30, 0.65, 1.48, 0.18), fid);
            LMK.put(isqMarble,  box(fb,  0.55, 0, innerWatY + 1.66, 2.35, 0.38, 0.16), fid);
          }
          // True optical animated water disc inside the Silaban chalice + warm architectural night uplighting around stem, under-flare, & chalice rim!
          if (flatPoly && waterMat) {
            const bowlPts = Array.from({ length: 32 }, (_, i) => {
              const a = -(i / 32) * Math.PI * 2;
              return [FX + Math.cos(a) * 5.26, FZ + Math.sin(a) * 5.26];
            });
            const bWaterMesh = new THREE.Mesh(flatPoly([bowlPts], innerWatY + 2.48, fid, 3, 0), waterMat);
            bWaterMesh.receiveShadow = true;
            bWaterMesh.matrixAutoUpdate = false;
            bWaterMesh.updateMatrix();
            scene.add(bWaterMesh);
            if (WATER_MESHES) WATER_MESHES.push(bWaterMesh);
          } else {
            LMK.put(sharedPoolWater, new THREE.CylinderGeometry(5.26, 5.26, 0.10, 36).translate(FX, innerWatY + 2.46, FZ), fid);
          }
          LMK.put(isqGlow, new THREE.TorusGeometry(4.75, 0.11, 6, 36).rotateX(Math.PI * 0.5).translate(FX, innerWatY + 2.26, FZ), fid);
          LMK.put(isqGlow, new THREE.TorusGeometry(5.60, 0.08, 6, 36).rotateX(Math.PI * 0.5).translate(FX, innerWatY + 2.60, FZ), fid);
          LMK.put(isqGlow, new THREE.TorusGeometry(1.75, 0.10, 6, 24).rotateX(Math.PI * 0.5).translate(FX, innerWatY + 0.42, FZ), fid);
          LMK.put(isqSteel, cyl(FX, FZ, innerWatY + 2.18, 1.45, 0.16, 0.34, 12), fid);
          LMK.put(goldM,    cyl(FX, FZ, innerWatY + 3.58, 0.24, 0.11, 0.17, 10), fid);
          for (let kc = 0; kc < 8; kc++) {
            const ac = (kc / 8) * Math.PI * 2;
            LMK.put(isqSteel, cyl(FX + Math.cos(ac) * 1.35, FZ + Math.sin(ac) * 1.35, innerWatY + 2.28, 0.55, 0.055, 0.085, 6), fid);
          }
          // Register concentric ballistic animated water jets: tall dramatic 14 m central Silaban geyser (hBoost=3.8) + mid & outer 360-deg arching curtains!
          (ctx.state.ISTIQLAL_FOUNTAINS = ctx.state.ISTIQLAL_FOUNTAINS || []).push(
            [FX, FZ, 1.45, 340, innerWatY + 2.66, 3.8],
            [FX, FZ, 11.5, 520, innerWatY + 0.18, 1.15],
            [FX, FZ, 17.6, 720, innerWatY + 0.18, 1.18],
          );

          /* 4) Continuous Lake Embankment Coping matching exact OSM w692558957 curve (tucks 20 cm over water edge on all 17 sides -> zero dry gap or corner bleed!) */
          const wLake = REC.a.find(a => a.id === 'w692558957');
          if (wLake && wLake.r?.[0]) {
            const rawLake = orient(wLake.r.map(pts2))[0];
            const lakeOut = offR(rawLake, 0.58);
            const lakeIn  = safeInset(rawLake, 0.22) || rawLake;
            LMK.put(isqGranite, ext([lakeOut, lakeIn.slice().reverse()], -1.62, 0.12), fid);
            const capOut = offR(rawLake, 0.48);
            const capIn  = safeInset(rawLake, 0.14) || rawLake;
            LMK.put(isqMarble, ext([capOut, capIn.slice().reverse()], 0.10, 0.30), fid);
            // Continuous planted stone separator berm along NE river boundary ([394.5,-1316]->[390.5,-1317.5]->[383,-1328]->[347,-1348])
            const neBermPts = [[394.5, -1316.0], [390.5, -1317.5], [383.0, -1328.0], [347.0, -1348.0]];
            for (let bi = 0; bi < neBermPts.length - 1; bi++) {
              const p0 = neBermPts[bi], p1 = neBermPts[bi + 1], bL = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
              const fb = frame((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
              LMK.put(isqGranite, box(fb, 0, -0.85, -1.68, bL + 0.8, 1.88, 2.35), fid);
              LMK.put(isqTurf,    box(fb, 0, -0.95,  0.14, bL + 0.4, 0.18, 1.65), fid);
              const nSh = Math.max(2, Math.floor(bL / 4.2));
              for (let ks = 0; ks < nSh; ks++) {
                const [sx, sz] = fb.P(((ks + 0.5) / nSh - 0.5) * (bL - 1.5), -1.0);
                extraShrubs.push([sx, 0.28, sz, fb.a + ks * 0.6, 1.05, 0.72, 1.05, ks % 2 === 0 ? 0.22 : 0.74, ks % 2 === 0 ? 0.54 : 0.26, ks % 2 === 0 ? 0.18 : 0.36, ks % 2 === 0 ? 'shrubPucuk' : 'shrubBloom']);
              }
            }
          }

          /* 5) East Shore Jl. Al Ikhlas Terracotta Brick Promenade + Brown Square-Tube Guardrail + SE Access Ramp (strictly clear of red Koridor 2 busway!) */
          const eastPromPoly = roundedPoly(ccw([
            [389.5, -1279.0], [398.5, -1278.5], [397.8, -1289.0], [399.8, -1305.0],
            [401.2, -1316.0], [394.5, -1316.0], [391.5, -1290.5],
          ]), 1.4, 3);
          LMK.put(isqBrickWalk, ext([eastPromPoly], -0.15, 0.25), fid);
          // SE corner red-paved arrival plaza & accessible white-railed ramp cleanly NORTH of Koridor 2 busway w721901548 (z <= -1271.5!)
          const sePlazaPoly = roundedPoly(ccw([
            [386.8, -1274.5], [395.0, -1272.2], [398.5, -1274.8], [398.5, -1279.2], [389.5, -1279.2],
          ]), 1.0, 3);
          LMK.put(isqBrickWalk, ext([sePlazaPoly], -0.15, 0.25), fid);
          {
            const fRamp = frame(392.4, -1275.4, -0.32);
            LMK.put(isqGranite, box(fRamp, 0, 0, -0.10, 6.8, 0.42, 2.1), fid);
            LMK.put(isqMarble,  box(fRamp, 0, 0,  0.30, 6.6, 0.08, 1.85), fid);
            for (const sv of [-0.92, 0.92]) {
              LMK.put(isqMarble, box(fRamp, 0, sv, 1.05, 6.7, 0.08, 0.08), fid);
              LMK.put(isqMarble, box(fRamp, 0, sv, 0.72, 6.7, 0.06, 0.06), fid);
              for (let ru = -3.1; ru <= 3.11; ru += 1.55) {
                LMK.put(isqTealPost, box(fRamp, ru, sv, 0.32, 0.09, 0.80, 0.09), fid);
              }
            }
            // Black-and-yellow striped safety bollards at SE corner (clear of red busway!)
            for (const [bx, bz] of [[394.6, -1272.8], [396.2, -1273.6], [397.8, -1274.6], [398.8, -1276.2]]) {
              LMK.put(isqFenceDk,   cyl(bx, bz, -0.05, 0.96, 0.08, 0.08, 8), fid);
              LMK.put(isqYellowBay, cyl(bx, bz,  0.66, 0.14, 0.086, 0.086, 8), fid);
            }
          }
          // Black-and-white kanstin curb along Jl. Al Ikhlas west edge & brown horizontal waterfront guardrail along lake east coping
          const emitKanstin = (pts) => {
            for (let i = 0; i < pts.length - 1; i++) {
              const p0 = pts[i], p1 = pts[i + 1], segL = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
              const fk = frame((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
              const nB = Math.max(1, Math.round(segL / 1.15));
              const bl = segL / nB;
              for (let k = 0; k < nB; k++) {
                const u = ((k + 0.5) / nB - 0.5) * segL;
                LMK.put((k & 1) === 0 ? isqMarble : isqFenceDk, box(fk, u, 0, -0.08, bl - 0.02, 0.36, 0.34), fid);
              }
            }
          };
          emitKanstin([[398.5, -1278.5], [397.8, -1289.0], [399.5, -1304.5], [400.2, -1316.0]]);
          const emitWaterRail = (pts, yBase = 0.24) => {
            for (let i = 0; i < pts.length - 1; i++) {
              const p0 = pts[i], p1 = pts[i + 1], segL = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
              if (segL < 0.4) continue;
              const fr = frame((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
              LMK.put(isqRailBrz, box(fr, 0, 0, yBase + 0.86, segL + 0.08, 0.09, 0.10), fid);
              LMK.put(isqRailBrz, box(fr, 0, 0, yBase + 0.46, segL + 0.06, 0.07, 0.08), fid);
              const nP = Math.max(1, Math.round(segL / 2.4));
              for (let k = 0; k <= nP; k++) {
                const u = (k / nP - 0.5) * segL;
                LMK.put(isqRailBrz, box(fr, u, 0, yBase, 0.10, 0.94, 0.10), fid);
              }
            }
          };
          emitWaterRail([[389.9, -1280.0], [391.9, -1290.5], [394.9, -1315.8]], 0.26);
          // 4 granite-marble lakeside benches + 4 modern park lamps along east terracotta promenade
          for (const [bx, bz, ang] of [
            [394.6, -1284.5, 1.42], [395.3, -1293.5, 1.45], [396.4, -1302.5, 1.45], [397.4, -1311.5, 1.45],
          ]) {
            const fb = frame(bx, bz, ang);
            LMK.put(isqGranite, box(fb, -0.68, 0, 0.22, 0.24, 0.40, 0.52), fid);
            LMK.put(isqGranite, box(fb,  0.68, 0, 0.22, 0.24, 0.40, 0.52), fid);
            LMK.put(isqMarble,  box(fb,  0,    0, 0.60, 1.85, 0.12, 0.58), fid);
            LMK.put(isqGranite, cyl(bx + 1.6, bz + 2.4, 0.16, 0.36, 0.20, 0.16, 8), fid);
            LMK.put(isqSteel,   cyl(bx + 1.6, bz + 2.4, 0.50, 4.15, 0.09, 0.06, 6), fid);
            LMK.put(isqGlow,    box(frame(bx + 1.6, bz + 2.4, Math.PI), 0.36, 0, 4.65, 0.78, 0.11, 0.30), fid);
          }

          /* 6) South Jl. Perwira Perimeter Fence + Ochre Sidewalk Pedestrian Shelters + West Jl. Inspeksi Fence (May 2025 SV!) */
          emitFencePolyline([[284.5, -1224.0], [301.0, -1231.0], [356.0, -1257.0]], fid, isqGranite);
          emitFencePolyline([[366.0, -1268.0], [387.0, -1276.0]], fid, isqGranite);
          emitFencePolyline([
            [284.5, -1224.0], [275.5, -1243.0], [273.0, -1257.0], [272.5, -1271.0],
            [273.2, -1286.5], [279.5, -1306.5], [292.5, -1328.0], [303.5, -1344.5],
          ], fid, isqMarble);
          // Two warm ochre-roofed covered pedestrian sidewalk shelters along Jl. Perwira north sidewalk (step_20_shot_1.png!)
          const perwYaw = Math.atan2(-29.0, 60.5);
          for (const [sx, sz] of [[319.5, -1233.6], [341.5, -1244.1]]) {
            const fs = frame(sx, sz, perwYaw);
            LMK.put(isqParkPave, box(fs, 0, 0, -0.10, 13.4, 0.32, 2.8), fid);
            LMK.put(isqOchreCan, box(fs, 0, 0,  2.72, 13.2, 0.22, 2.60), fid);
            for (const sv of [-1.26, 1.26]) LMK.put(isqFenceDk, box(fs, 0, sv, 2.82, 13.3, 0.10, 0.10), fid);
            LMK.put(isqGlow,     box(fs, 0, 0,  2.66, 11.4, 0.06, 0.32), fid);
            for (const su of [-5.8, -1.9, 1.9, 5.8]) {
              for (const sv of [-0.95, 0.95]) {
                const [px, pz] = fs.P(su, sv);
                LMK.put(isqOchreCan, cyl(px, pz, 0.20, 2.55, 0.075, 0.075, 6), fid);
              }
            }
            LMK.put(isqGranite, box(fs, 0, -0.78, 0.22, 8.6, 0.44, 0.48), fid);
            addSterileOBB(sx, sz, 7.2, 2.0, perwYaw, 'perwira_ped_shelter');
          }
          // Low flowering hedge bed lining Jl. Perwira sidewalk curb
          for (let ku = 0; ku < 10; ku++) {
            const t = (ku + 0.5) / 10;
            const hx = 301.5 + (354.5 - 301.5) * t;
            const hz = -1225.2 + (-1250.5 - (-1225.2)) * t;
            extraShrubs.push([hx, 0.16, hz, perwYaw, 1.25, 0.65, 0.95, ku % 2 === 0 ? 0.24 : 0.72, ku % 2 === 0 ? 0.52 : 0.30, 0.18, ku % 2 === 0 ? 'shrubPucuk' : 'shrubBloom']);
          }

          /* 7) Curved Stone Lakeside Footpath + Warm Garden Bollards along West & North Shoreline */
          const walkPts = [
            [305.0, -1246.5], [291.5, -1254.8], [284.5, -1264.2], [281.8, -1274.0],
            [281.8, -1286.5], [286.0, -1304.2], [294.2, -1315.2], [304.8, -1324.2],
            [324.0, -1335.2], [334.8, -1340.5], [346.2, -1350.5],
          ];
          for (let wi = 0; wi < walkPts.length - 1; wi++) {
            const p0 = walkPts[wi], p1 = walkPts[wi + 1], wL = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
            const fw = frame((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]));
            LMK.put(isqGranite,  box(fw, 0, 0, -0.12, wL + 0.8, 0.26, 2.35), fid);
            LMK.put(isqParkPave, box(fw, 0, 0,  0.12, wL + 0.5, 0.06, 1.95), fid);
            LMK.put(isqSteel, cyl(p0[0], p0[1], -0.05, 0.94, 0.085, 0.085, 8), fid);
            LMK.put(isqGlow,  cyl(p0[0], p0[1],  0.76, 0.10, 0.092, 0.092, 8), fid);
            if (wi % 2 === 1) {
              const lx = (p0[0] + p1[0]) * 0.5, lz = (p0[1] + p1[1]) * 0.5;
              LMK.put(isqGranite, cyl(lx, lz, -0.08, 0.36, 0.20, 0.16, 8), fid);
              LMK.put(isqSteel,   cyl(lx, lz,  0.26, 4.10, 0.09, 0.06, 6), fid);
              LMK.put(isqGlow,    box(frame(lx, lz, Math.atan2(FZ - lz, FX - lx)), 0.34, 0, 4.38, 0.78, 0.11, 0.30), fid);
            }
          }

          /* 8) Architectural Istiqlal Canal Bridges on w168977980 (Jl. Inspeksi Kereta) & w168977866 (Jl. Al Ikhlas, step_24_shot_1.png!) */
          for (const brId of ['w168977980', 'w168977866']) {
            const rBr = REC.r.find(r => r.id === brId);
            if (!rBr || !rBr.p) continue;
            const rPts = pts2(rBr.p), p0 = rPts[0], p1 = rPts[rPts.length - 1];
            const dx = p1[0] - p0[0], dz = p1[1] - p0[1], bSpan = Math.hypot(dx, dz);
            if (bSpan < 6) continue;
            const bAng = Math.atan2(dz, dx);
            const fBr = frame((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, bAng);
            const hw = (rBr.w || 3.2) * 0.5;
            const deckY = 0.55;
            // Side fascia beams + crisp marble pedestrian curbs + 3-rail modern steel guardrails (zero asphalt occlusion!)
            for (const sd of [-1, 1]) {
              const vCurb = sd * (hw + 0.52);
              const vRail = sd * (hw + 0.90);
              LMK.put(isqMarble,  box(fBr, 0, vCurb, -0.05, bSpan - 0.8, 0.72, 0.96), fid);
              LMK.put(isqGranite, box(fBr, 0, sd * (hw + 0.98), -0.25, bSpan - 1.2, 0.55, 0.24), fid);
              for (const ry of [deckY + 0.34, deckY + 0.64, deckY + 0.94]) {
                LMK.put(isqSteel, box(fBr, 0, vRail, ry, bSpan - 1.0, 0.07, 0.07), fid);
              }
              const nPost = Math.max(4, Math.round(bSpan / 2.6));
              for (let kp = 0; kp <= nPost; kp++) {
                const pu = (kp / nPost - 0.5) * (bSpan - 1.4);
                const isEnd = kp === 0 || kp === nPost;
                LMK.put(isqMarble, box(fBr, pu, vRail, isEnd ? -0.15 : deckY + 0.06, isEnd ? 0.52 : 0.12, isEnd ? 1.72 : 0.98, isEnd ? 0.52 : 0.12), fid);
                if (isEnd) LMK.put(isqGlow, box(fBr, pu, vRail, 1.56, 0.34, 0.14, 0.34), fid);
              }
            }
            // Deeply grounded granite canal abutments at both river banks (-1.75..0.50 m -> zero floating ramp edges!)
            for (const su of [-1, 1]) {
              LMK.put(isqGranite, box(fBr, su * (bSpan * 0.44), 0, -1.75, 3.2, 2.24, (hw + 1.15) * 2), fid);
            }
            addSterileOBB((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, bSpan * 0.5 + 1.0, hw + 1.8, bAng, 'istiqlal_canal_bridge_' + brId);
          }

          /* 9) Prune Stray Procedural Stage-0 Trees strictly inside the Lake, East Promenade, & Bridges + Plant 24 Verified Berm Trees! */
          (ctx.CUSTOM_NO_TREE_RECTS = ctx.CUSTOM_NO_TREE_RECTS || []).push(
            [284.0, 395.5, -1349.0, -1247.0], // Entire Kolam Air Mancur Masjid Istiqlal water basin & coping
            [388.5, 402.0, -1318.0, -1267.0], // Jl. Al Ikhlas terracotta brick promenade & SE ramp plaza
            [302.0, 316.5, -1384.0, -1354.0], // Jl. Inspeksi Kereta canal bridge w168977980
            [399.5, 411.0, -1341.0, -1302.0], // Jl. Al Ikhlas canal bridge w168977866
          );
          const lakeBermTrees = [
            // South berm (behind Jl. Perwira fence, strictly clear of Halte Istiqlal & lake coping)
            [292.0, -1242.0, 11, 0.92], [301.5, -1238.5, 4, 0.90], [312.5, -1239.0, 13, 0.92],
            [324.0, -1244.0, 11, 0.94], [335.0, -1249.5, 3, 0.96], [346.5, -1255.0, 5, 0.92],
            [357.5, -1261.0, 11, 0.90],
            // West berm (between Jl. Inspeksi fence & lake west curve)
            [280.0, -1252.0, 11, 0.92], [278.5, -1264.5, 3, 0.96], [278.0, -1277.0, 13, 0.92],
            [279.0, -1291.5, 11, 0.94], [283.5, -1306.0, 4, 0.90], [291.5, -1318.5, 5, 0.92],
            [301.0, -1329.0, 11, 0.92], [311.5, -1337.0, 3, 0.95], [322.5, -1344.5, 13, 0.90],
            // North-West berm (between lake NW edge & Kali Ciliwung western channel)
            [306.5, -1342.0, 11, 0.90], [318.5, -1349.0, 4, 0.90], [333.5, -1348.5, 11, 0.88],
            [296.5, -1331.0, 15, 0.85], [328.0, -1341.0, 15, 0.84],
            // South-West corner lush palm & shade grove
            [284.5, -1238.5, 3, 0.95], [295.0, -1230.5, 11, 0.92], [308.5, -1232.0, 3, 0.94],
          ];
          for (let li = 0; li < lakeBermTrees.length; li++) {
            const [tx, tz, sp, sc] = lakeBermTrees[li];
            extraTrees.push([tx, tz, sp, sc, 0.9, 2, 0.08]);
            const ang = (li * 2.39996) % (Math.PI * 2);
            const dist = 1.55 + (li % 3) * 0.35;
            const sKind = shrubKinds[li % shrubKinds.length];
            const sCol = sKind === 'shrubBloom'
              ? ((li & 1) ? [0.80, 0.24, 0.44] : [0.90, 0.66, 0.16])
              : sKind === 'shrubPucuk' ? [0.54, 0.22, 0.18]
              : [0.18 + (li % 4) * 0.03, 0.48 + (li % 3) * 0.04, 0.16];
            extraShrubs.push([tx + Math.cos(ang) * dist, 0.14, tz + Math.sin(ang) * dist, ang, 1.18, 0.82, 1.14, sCol[0], sCol[1], sCol[2], sKind]);
          }
          addSterileOBB(FX, FZ, 56.0, 50.0, 0, 'istiqlal_air_mancur_lake');
        }
      }

      /* Kanopi Revitalisasi Plaza Al-Fattah Timur (w1502926933 — 26 simpul organik bermuka pergola louver + jalur paving terpadu) */
      { const kPl = REC.b.find(r => r.id === 'w1502926933');
        if (kPl) { const kfid = BID.get(kPl.id) ?? fid, kring = orient(kPl.r.map(pts2))[0], ko = obbOf(kring);
          LMK.put(isqGranite, ext([offR(kring, 0.6)], -0.2, 0.24), kfid);
          LMK.put(isqMarble,  ext([kring], 3.85, 4.38), kfid);
          LMK.put(isqFenceDk, hollowParapet(kring, 4.28, 4.54, 0.08, 0.34), kfid);
          for (const e of edges(kring, 5)) {
            const nC = Math.max(2, Math.round(e.l / 7.0));
            for (let i = 0; i <= nC; i++) LMK.put(isqSteel, cyl(...e.fr.P(e.l * i / nC, 0.4), 0.24, 3.65, 0.17, 0.17, 8), kfid);
          }
          LMK.put(isqGlow, box(ko, 0, 0, 3.74, ko.L * 0.72, 0.12, ko.W * 0.16), kfid);
        }
      }

      /* TEROWONGAN SILATURAHMI 1:1 STREET VIEW MEI 2025 (final_step_447.png) + TROTOAR BATA & PAGAR BESI TEMPA JL. KATEDRAL!
         w958457869 sisi Istiqlal [532.5, -1609.0] <-> w958457867 sisi Katedral [568.2, -1604.5]:
         Orientasi tepat sejajar sumbu Jl. Katedral (ang = atan2(19, 9.5) = +1.107 rad), panjang 19.6 m x 5.4 m! */
      {
        const tAng = Math.atan2(19, 9.5); // +1.107 rad sejajar persis Jl. Katedral
        for (const [tx, tz, roadSideSign, tag] of [
          [532.5, -1609.0, -1, 'tunnel_istiqlal'],
          [568.2, -1604.5, +1, 'tunnel_katedral'],
        ]) {
          const fS = frame(tx, tz, tAng);
          const T_LEN = 19.6, T_W = 5.2;
          addSterileOBB(tx, tz, T_LEN * 0.58, T_W + 3.2, tAng, tag);
          // 1) Plinth batu abu-abu 0.95 m + terowongan turun interior
          LMK.put(isqGranite, box(fS, 0, 0, -0.20, T_LEN, 1.15, T_W), fid);
          LMK.put(isqRecess,  box(fS, 0, 0,  0.10, T_LEN - 2.4, 0.90, T_W - 1.4), fid);
          // 2) Dinding kaca transparan penuh 10 bay berkolom baja gelap tipis & pelat atap tipis kantilever (final_step_447.png!)
          LMK.put(isqTunGlass, box(fS, 0, 0, 0.95, T_LEN - 0.5, 3.20, T_W - 0.45), fid);
          LMK.put(isqMarble,   box(fS, 0, 0, 4.15, T_LEN + 0.9, 0.34, T_W + 0.9), fid);
          LMK.put(isqFenceDk,  box(fS, 0, 0, 4.44, T_LEN + 0.95, 0.10, T_W + 0.95), fid);
          LMK.put(isqGlow,     box(fS, 0, 0, 4.02, T_LEN - 1.4, 0.10, 2.2), fid);
          for (let kb = 0; kb <= 10; kb++) {
            const bu = (kb / 10 - 0.5) * (T_LEN - 0.6);
            for (const sv of [-1, 1]) LMK.put(isqFenceDk, box(fS, bu, sv * (T_W * 0.5 - 0.14), 0.95, 0.22, 3.22, 0.24), fid);
          }
          // 3) Trotoar bata merah-terakota bermuka kanstin hitam-putih (top 0.26 m) + bed semak ganda di muka Jl. Katedral
          LMK.put(isqBrickWalk, box(fS, 0, roadSideSign * (T_W * 0.5 + 2.3), -0.05, T_LEN + 10.0, 0.31, 4.4), fid);
          for (let ku = -14; ku <= 14; ku += 2.6) {
            const curbV = roadSideSign * (T_W * 0.5 + 4.55);
            LMK.put((Math.round(ku) & 1) ? isqFenceDk : isqMarble, box(fS, ku, curbV, -0.05, 1.3, 0.32, 0.34), fid);
            const [sxB, szB] = fS.P(ku, roadSideSign * (T_W * 0.5 + 0.55));
            const [sxC, szC] = fS.P(ku, roadSideSign * (T_W * 0.5 + 3.90));
            (window.__EXTRA_SHRUBS = window.__EXTRA_SHRUBS || []).push(
              [sxB, 0.26, szB, tAng, 1.15, 0.68, 0.92, 0.22, 0.54, 0.18],
              [sxC, 0.26, szC, tAng, 1.15, 0.64, 0.85, 0.22, 0.54, 0.18]
            );
          }
        }
        /* Pagar besi tempa sisi Masjid Istiqlal menyambung rapi dari kedua ujung Terowongan Silaturahmi (sisi Katedral dibangun 1 garis mulus + sudut lengkung di blok Katedral!) */
        const fIsqRef = frame(532.5, -1609.0, tAng);
        emitFencePolyline([fIsqRef.P(-32.0, -3.2), fIsqRef.P(-10.5, -3.2)], fid, isqMarble);
        emitFencePolyline([fIsqRef.P(+10.5, -3.2), fIsqRef.P(+24.5, -3.2)], fid, isqMarble);
        /* Parkir Bus Wisata khusus seberang Katedral (555, -1650 -> clear +4.9 m jalan, batu berkanstin rata & terhubung jalur pejalan ke Plaza Maria!) */
        { const fBus = frame(555.0, -1650.0, tAng);
          LMK.put(isqParkPave, box(fBus, 0, 0, -0.06, 28.0, 0.18, 12.5), fid);
          LMK.put(isqMarble,   box(fBus, 0, -6.35, -0.04, 28.6, 0.18, 0.40), fid);
          LMK.put(isqMarble,   box(fBus, 0, +6.35, -0.04, 28.6, 0.18, 0.40), fid);
          LMK.put(katHexPave,  ext([ccw([[558,-1642],[574,-1630],[596,-1614],[588,-1608],[564,-1624]])], -0.08, 0.11), fid);
          for (const bu of [-9.5, -3.2, 3.2, 9.5]) LMK.put(isqYellowBay, box(fBus, bu, 4.6, 0.12, 2.4, 0.10, 0.24), fid);
          (ctx.state.EXTRA_TREES = ctx.state.EXTRA_TREES || []).push([542.0, -1655.0, 11, 0.72, 0.50, 2, 0.24]);
        }
      }
    }
    /* 6) KUBAH KECIL BANGUNAN PENDAHULUAN (w850564207): tambur arkade putih berjendela gelap + kubah putih mulus + mastaka bulan sabit (persis foto 1 & 2!) */
    { const sd = REC.p.find(p => p.id === 'w850564207'); if (sd) { LMSKIP.add(sd.id); const [x, z] = centroid(pts2(sd.r[0])), R = Math.max(4.8, Math.sqrt(Math.abs(areaR(pts2(sd.r[0]))) / Math.PI));
      const dBase = H - 2.0, dH = 9.2;
      /* Tambur kotak-oktagonal putih dengan celah jendela arkade gelap khas Bangunan Pendahuluan */
      LMK.put(isqRecess, box(frame(x, z, -0.4), 0, 0, dBase, R * 1.85, dH, R * 1.85), fid);
      const frS = frame(x, z, -0.4);
      for (const su of [-1, 1]) for (const sv of [-1, 1]) LMK.put(isqMarble, box(frS, su * R * 0.92, sv * R * 0.92, dBase, 1.15, dH + 0.5, 1.15), fid);
      for (const sd2 of [-1, 1]) for (const k of [-0.38, 0.38]) {
        LMK.put(isqMarble, box(frS, k * R * 1.85, sd2 * R * 0.92, dBase, 0.65, dH, 0.72), fid);
        LMK.put(isqMarble, box(frS, sd2 * R * 0.92, k * R * 1.85, dBase, 0.72, dH, 0.65), fid);
      }
      LMK.put(isqMarble, box(frS, 0, 0, dBase + dH * 0.45, R * 2.05, 0.65, R * 2.05), fid);
      LMK.put(isqMarble, box(frS, 0, 0, dBase + dH, R * 2.15, 0.95, R * 2.15), fid);
      LMK.put(isqMarble, cyl(x, z, dBase + dH + 0.85, 1.25, R * 0.96, R * 0.96, 28), fid);
      LMK.put(domeW, new THREE.SphereGeometry(R * 1.04, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.56).translate(x, dBase + dH + 1.85, z), fid);
      const topS = dBase + dH + 1.85 + R * 1.04;
      LMK.put(isqSteel, cyl(x, z, topS - 0.1, 3.2, 0.11, 0.05, 8), fid);
      LMK.put(isqSteel, ORN.crescent(0.85, 0.14).translate(x, topS + 3.4, z), fid);
      LMK.put(isqSteel, ORN.star5(0.32, 0.14, 0.12).translate(x + 0.35, topS + 3.55, z), fid); } }
  }
  /* ===== LENGGANG JAKARTA MONAS / PARKIR IRTI (w1160194171, w1160194172, w1160194174):
     Redesain penuh paviliun kuliner & cenderamata terbuka mengikuti poligon OSM: lantai plaza batu, tiang H baja di atas umpak beton + siku penopang,
     atap baja rangka truss + plafon bilah kayu hangat, atap monitor clerestory berventilasi silang + turbin ventilasi, kios modular berwarna khas Jakarta,
     meja-bangku makan kayu komunal, lampu gantung hangat, & bak tanaman keliling ===== */
  if (LENGGANG.length) {
    const STALL_PAL = [0xc95b3c, 0xd89b38, 0x2f7a73, 0x54784b, 0xb8463e, 0x3b6088, 0xc77e3e];
    const V2 = (a, b) => new THREE.Vector2(a, b);
    const ventGeo = new THREE.LatheGeometry([V2(0.01, 0), V2(0.24, 0), V2(0.22, 0.22), V2(0.38, 0.38), V2(0.36, 0.62), V2(0.22, 0.78), V2(0.01, 0.82)], 10);
    for (const lg of LENGGANG) {
      const { rings, id: fid, seed } = lg, ring = rings[0], o = obbOf(ring);
      const uv = ring.map(([x, z]) => [(x - o.cx) * o.u[0] + (z - o.cz) * o.u[1], (x - o.cx) * o.v[0] + (z - o.cz) * o.v[1]]);
      const u0 = Math.min(...uv.map(p => p[0])), u1 = Math.max(...uv.map(p => p[0])), v0 = Math.min(...uv.map(p => p[1])), v1 = Math.max(...uv.map(p => p[1]));
      const EAVE = 4.45, DECK = 4.78;
      /* 1) pelat plaza batu paving + lis tepi + atap utama berlapis (plafon kayu hangat + dek arsitektural terang) */
      LMK.put(stoneLM, ext([ring], 0, 0.18), fid);
      LMK.put(woodLM, ext([ring], EAVE - 0.08, EAVE + 0.04), fid);
      LMK.put(stoneLM, ext([ring], EAVE + 0.04, DECK), fid);
      /* 2) kolom baja ber-umpak beton + siku penyangga (knee brace) + balok lis keliling + papan aksen Betawi & bak tanaman tepi */
      for (const e of edges(ring, 2.2)) {
        const ef = e.fr, nCol = Math.max(1, Math.round(e.l / 5.2));
        LMK.put(spireM, box(ef, e.l / 2, 0.12, EAVE - 0.12, e.l + 0.25, 0.62, 0.32), fid); // balok lis baja tepi atap
        LMK.put(marble, box(ef, e.l / 2, 0.02, DECK - 0.14, e.l + 0.34, 0.2, 0.42), fid); // lis putih arsitektural tepi atas
        LMK.put(woodLM, box(ef, e.l / 2, 0.36, EAVE - 0.2, e.l, 0.16, 0.28), fid); // list kayu bawah lis
        for (let i = 0; i <= nCol; i++) {
          const s = e.l * i / nCol, [px, pz] = ef.P(s, 0.42);
          LMK.put(stoneLM, box(ef, s, 0.42, 0.18, 0.58, 0.68, 0.58), fid); // umpak beton
          LMK.put(spireM, box(ef, s, 0.42, 0.86, 0.24, EAVE - 0.94, 0.24), fid); // kolom baja H
          if (i < nCol) {
            const sm = s + (e.l / nCol) * 0.5;
            for (const sd of [-1, 1]) {
              const pA = ef.P3(s + (sd > 0 ? 0.1 : e.l / nCol - 0.1), 0.42, EAVE - 0.95);
              const pB = ef.P3(s + (sd > 0 ? 0.95 : e.l / nCol - 0.95), 0.42, EAVE - 0.16);
              LMK.put(spireM, new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...pA), new THREE.Vector3(...pB)), 2, 0.065, 5), fid);
            }
            if (e.l / nCol > 3.4) {
              LMK.put(stoneLM, box(ef, sm, 0.55, 0.18, e.l / nCol - 1.5, 0.52, 0.65), fid);
              LMK.putC(stallLM, box(ef, sm, 0.55, 0.68, e.l / nCol - 1.75, 0.36, 0.48), fid, 0x456e3e); // tanaman perdu
              /* lampu gantung hangat di kolonnade luar agar terasa hidup siang & malam */
              const [lx, lz] = ef.P(sm, 0.65);
              LMK.put(lampLM, new THREE.SphereGeometry(0.15, 7, 5).translate(lx, EAVE - 0.72, lz), fid);
            }
          }
        }
      }
      /* 3) grid struktural interior: atap monitor galeri terakota MENERUS sepanjang sayap (bukan kotak-kotak terpisah), rangka truss baja, kios modular berwarna & meja makan komunal */
      const stepU = 6.2, stepV = 6.6;
      const insideAll = (cu, cv, hu, hv) => [[-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv], [0, 0]].every(([du, dv]) => inRing(...o.P(cu + du, cv + dv), ring));
      let bayIdx = 0;
      for (let u = u0 + 3.1; u < u1 - 2.0; u += stepU) {
        let rowIdx = 0;
        for (let v = v0 + 3.3; v < v1 - 2.0; v += stepV) {
          rowIdx++; bayIdx++;
          if (!insideAll(u, v, 2.3, 2.3)) continue;
          const [bx, bz] = o.P(u, v);
          /* balok truss baja melintang & lampu gantung hangat di bawah plafon */
          LMK.put(spireM, box(o, u, v, EAVE - 0.48, stepU - 0.2, 0.16, 0.16), fid);
          LMK.put(spireM, box(o, u, v, EAVE - 0.48, 0.16, 0.16, stepV - 0.2), fid);
          LMK.put(spireM, cyl(bx, bz, EAVE - 1.15, 0.95, 0.025, 0.025, 5), fid);
          LMK.put(goldM, new THREE.ConeGeometry(0.32, 0.24, 8).translate(bx, EAVE - 1.12, bz), fid);
          LMK.put(lampLM, new THREE.SphereGeometry(0.15, 8, 6).translate(bx, EAVE - 1.24, bz), fid);
          /* atap monitor pelana terakota MENERUS antar-bay (ml = stepU + 0.12 agar bubungan menyatu panjang rapi) */
          const hasPrev = insideAll(u - stepU, v, 2.3, 2.3), hasNext = insideAll(u + stepU, v, 2.3, 2.3);
          const mw = 4.9, ml = stepU + (hasPrev || hasNext ? 0.12 : -0.4), yC0 = DECK, yC1 = DECK + 0.78, yTop = DECK + 2.05;
          for (const su of [-1, 1]) for (const sv of [-1, 1]) LMK.put(spireM, box(o, u + su * (ml / 2 - 0.15), v + sv * (mw / 2 - 0.15), yC0, 0.16, yC1 - yC0, 0.16), fid);
          LMK.put(winIsq, box(o, u, v, yC0 + 0.08, ml - 0.25, yC1 - yC0 - 0.14, mw - 0.32), fid); // pita clerestory menyala hangat
          const mf = frame(bx, bz, o.a);
          const mg = gable(mf, -ml / 2, ml / 2, mw / 2, yC1, yTop, hasPrev && hasNext ? 0.02 : 0.35);
          LMK.put(tileM, mg.roof, fid); // atap pelana terakota hangat seragam tepat di atas clerestory bay ini
          if (!hasPrev || !hasNext) LMK.put(woodLM, mg.ends, fid);
          LMK.put(marble, box(o, u, v, yTop - 0.01, ml + 0.25, 0.16, 0.22), fid); // nok bubungan terang
          if (bayIdx % 2 === 0) LMK.put(spireM, ventGeo.clone().translate(bx, yTop + 0.08, bz), fid); // turbin ventilasi atap
          /* baris bergantian: kios kuliner & suvenir modular berwarna vs koridor meja-bangku makan kayu komunal */
          if ((rowIdx + Math.floor(seed)) % 2 === 0) {
            for (const sd of [-1, 1]) {
              const kv = v + sd * 1.25, kCol = STALL_PAL[(bayIdx * 3 + (sd > 0 ? 1 : 0)) % STALL_PAL.length];
              LMK.putC(stallLM, box(o, u, kv - sd * 0.8, 0.18, 4.2, 2.75, 0.22), fid, kCol);
              for (const su of [-1, 1]) LMK.putC(stallLM, box(o, u + su * 2.0, kv, 0.18, 0.2, 2.75, 1.7), fid, kCol);
              LMK.put(marble, box(o, u, kv + sd * 0.72, 0.18, 4.0, 0.98, 0.56), fid);
              LMK.put(woodLM, box(o, u, kv + sd * 0.76, 1.16, 4.15, 0.08, 0.68), fid);
              LMK.putC(stallLM, box(o, u, kv + sd * 0.88, 2.38, 4.3, 0.56, 0.32), fid, kCol);
              LMK.put(lampLM, box(o, u, kv + sd * 0.92, 2.52, 3.1, 0.26, 0.08), fid);
              LMK.put(tileM, box(o, u, kv + sd * 1.08, 2.92, 4.4, 0.12, 0.72), fid);
            }
          } else {
            for (const su of [-1.35, 1.35]) {
              LMK.put(woodLM, box(o, u + su, v, 0.88, 1.8, 0.1, 1.0), fid);
              for (const lx of [-0.68, 0.68]) LMK.put(spireM, box(o, u + su + lx, v, 0.18, 0.1, 0.7, 0.82), fid);
              for (const sv of [-0.82, 0.82]) LMK.put(woodLM, box(o, u + su, v + sv, 0.52, 1.75, 0.08, 0.36), fid);
            }
          }
        }
      }
      FT[fid].note = 'Lenggang Jakarta Monas (IRTI): paviliun kuliner & cenderamata dengan rangka baja truss, atap monitor clerestory berventilasi silang, kios modular berwarna, & area makan komunal.';
    }
  }
  /* ===== MENARA BCA (RTKL, 2008): 230 m, 56 lantai, kaca curtain wall (grand-indonesia.com, Wikipedia). Badan dari generator menara
     (podium → badan → mahkota diinset), di sini ditambah mahkota kisi baja 7 m dan papan nama "BCA" geometri ekstrusi di dua muka terlebar.
     Huruf: bentuk blok sederhana (bukan aset logo resmi), biru BCA, menyala putih-biru saat malam ===== */
  const bca = REC.b.find(r => r.n === 'Menara BCA');
  if (bca && bca.topRing && bca.lm?.kind !== 'own') { const fid = BID.get(bca.id), top = bca.topRing, H = bca.h;
    const logoM = patch(new THREE.MeshStandardMaterial({ color: 0x0b5cb8, roughness: 0.35, metalness: 0.2 }), 'bcaLogo', sh => { hoverable(sh);
      sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * vec3(0.35, 0.7, 2.2);'); });
    const sl = (pts, holes = []) => { const f = p => new THREE.Vector2(p[0] + p[1] * 0.16, p[1]); const sh = new THREE.Shape(pts.map(f)); holes.forEach(h => sh.holes.push(new THREE.Path(h.map(f)))); return sh; };
    const GLY = [sl([[0, 0], [0.62, 0], [0.8, 0.12], [0.8, 0.4], [0.68, 0.5], [0.78, 0.6], [0.78, 0.88], [0.62, 1], [0, 1]], [[[0.18, 0.14], [0.58, 0.14], [0.62, 0.2], [0.62, 0.37], [0.58, 0.42], [0.18, 0.42]], [[0.18, 0.58], [0.56, 0.58], [0.6, 0.63], [0.6, 0.8], [0.56, 0.86], [0.18, 0.86]]]),
      sl([[0.8, 0.22], [0.6, 0], [0.2, 0], [0, 0.2], [0, 0.8], [0.2, 1], [0.6, 1], [0.8, 0.78], [0.62, 0.78], [0.54, 0.84], [0.26, 0.84], [0.18, 0.76], [0.18, 0.24], [0.26, 0.16], [0.54, 0.16], [0.62, 0.22]]),
      sl([[0, 0], [0.19, 0], [0.26, 0.27], [0.56, 0.27], [0.62, 0], [0.82, 0], [0.52, 1], [0.32, 1]], [[[0.3, 0.42], [0.52, 0.42], [0.41, 0.8]]])];
    const word = mergeGeometries(GLY.map((g, i) => { const e = new THREE.ExtrudeGeometry(g, { depth: 0.06, bevelEnabled: false, curveSegments: 1 }).translate(i * 1.02 - 1.45, 0, 0); e.deleteAttribute('uv'); return (e.index ? e.toNonIndexed() : e); }));
    const E = edges(top, 6).sort((a, b) => b.l - a.l), used = [];
    for (const e of E) { if (used.some(u => u.n[0] * e.n[0] + u.n[1] * e.n[1] > 0.5)) continue; used.push(e); if (used.length > 3) break;
      const S = Math.min(7.5, e.l / 3.6), X = new THREE.Vector3(-e.t[0], 0, -e.t[1]), Z = new THREE.Vector3(e.n[0], 0, e.n[1]), [x, z] = e.fr.P(e.l / 2, -0.35);
      const g = word.clone().scale(S, S, S).applyMatrix4(new THREE.Matrix4().makeBasis(X, new THREE.Vector3(0, 1, 0), Z)).translate(x, H - S - 3.2, z); LMK.put(logoM, g, fid); }
    for (const e of edges(top, 2)) { const [x0, z0] = e.fr.P(0, -0.15), [x1, z1] = e.fr.P(e.l, -0.15); // mahkota kisi 7 m di atas parapet
      LATTICE.push(setMeta(tris(quad([x0, H + 0.9, z0], [x1, H + 0.9, z1], [x1, H + 7.5, z1], [x0, H + 7.5, z0])), fid)); LMK.put(spireM, box(e.fr, e.l / 2, -0.15, H + 7.5, e.l + 0.3, 0.45, 0.45), fid); }
    Object.assign(FT[fid], { top: H + 12, hTxt: '230 m (56 lantai)', hSrc: 'grand-indonesia.com / Wikipedia: 230 m, 56 lantai; mahkota & papan nama: interpretasi' }); }

  /* ===== GRAND INDONESIA SHOPPING TOWN (RTKL Associates, 2007):
     Kompleks ritel mewah terpadu paling ikonik di jantung Bundaran HI — terdiri atas:
     1) East Mall (w120691243): podium ritel mewah 8 lantai (35 m) + crown 40 m berlapis batu travertine sampanye, etalase double-height bercahaya,
        kanopi porte-cochere melengkung di muka Thamrin/Sudirman & utara (Jl. H.M. Saleh Ishak), kubah skylight atrium timur & rooftop deck.
     2) West Mall (w120691365): podium ritel 8 lantai (36 m) + blok parkir bertingkat & CGV 5 lantai mundur (36→56 m) berkisi louver aluminium,
        rotunda kaca melingkar ikonik di sudut barat-laut (Main Lobby West Mall) bermahkota halo LED, skylight Fountain Atrium & drop-off plaza.
     3) Skybridge 5 Lantai (w168526553): jembatan ritel tertutup melayang (y = 11,5→34,5 m) melintasi Jl. Teluk Betung yang menghubungkan
        West Mall & East Mall, berdinding kaca panoramik penuh + rangka baja diagonal + plafon ber-cove LED + skylight memanjang. ===== */
  {
    const giParent = REC.b.find(r => r.id === 'w974882100');
    const giEast = REC.p.find(p => p.id === 'w120691243');
    const giWest = REC.p.find(p => p.id === 'w120691365');
    const giSky = REC.p.find(p => p.id === 'w168526553');
    if (giEast && giWest && giSky) {
      const fid = giParent ? BID.get(giParent.id) : -1;
      LMSKIP.add('w120691243'); LMSKIP.add('w120691365'); LMSKIP.add('w168526553');
      const _poS = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -1 };
      const _poM = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 };
      const _poG = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2 };
      const _poL = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 };
      const giTrav = patch(new THREE.MeshStandardMaterial({ color: 0xe2d8c5, roughness: 0.48, metalness: 0.08, ..._poS }), 'giTrav', sh => { hoverable(sh);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
          { vec4 wp = texture2D(uWallPBR, vec2(vWPos.x + vWPos.z, vWPos.y) * 0.25);
            float bC = vWPos.y / 4.35, bFw = max(fwidth(bC), 1e-4);
            float band = mix(0.92, smoothstep(0.0, 0.06 + bFw, abs(fract(bC) - 0.5)), 1.0 - smoothstep(0.14, 0.36, bFw));
            diffuseColor.rgb *= (0.91 + 0.14 * wp.b) * (0.92 + 0.08 * band) * (1.0 - 0.20 * wetAt(vWPos.xz)); }`); });
      const giChamp = patch(new THREE.MeshStandardMaterial({ color: 0xcab692, roughness: 0.34, metalness: 0.56, ..._poM }), 'giChamp', hoverable);
      const giDark = patch(new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.42, metalness: 0.48, ..._poM }), 'giDark', hoverable);
      const giLouver = patch(new THREE.MeshStandardMaterial({ color: 0x8d887e, roughness: 0.52, metalness: 0.35, ..._poM }), 'giLouver', sh => { hoverable(sh);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
          { float lvC = vWPos.y * 1.45, lvFw = max(fwidth(lvC), 1e-4);
            float lv = mix(0.50, smoothstep(0.18 - lvFw, 0.35 + lvFw, abs(fract(lvC) - 0.5)), 1.0 - smoothstep(0.12, 0.32, lvFw));
            diffuseColor.rgb *= (0.68 + 0.32 * lv); }`); });
      const giGlass = patch(new THREE.MeshStandardMaterial({ color: 0x203548, roughness: 0.09, metalness: 0.10, ..._poG }), 'giGlass', sh => { hoverable(sh);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
          vec2 _giUv = vec2((vWPos.x + vWPos.z) * 0.34, vWPos.y * 0.28);
          vec2 _giFw = max(fwidth(_giUv), vec2(1e-4)), _giF = abs(fract(_giUv) - 0.5);
          float _giFade = 1.0 - smoothstep(0.08, 0.26, max(_giFw.x, _giFw.y));
          float _giMull = mix(0.14, max(smoothstep(0.45 - _giFw.x * 0.75, 0.45 + _giFw.x * 0.75, _giF.x), smoothstep(0.43 - _giFw.y * 0.75, 0.43 + _giFw.y * 0.75, _giF.y)), _giFade);
          diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.46, 0.44, 0.39)), _giMull * 0.45);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.34), (1.0 - smoothstep(0.38, 1.15, uZoom)) * 0.72);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { vec2 cell = floor(_giUv);
            float hh = uHour < 12.0 ? uHour + 24.0 : uHour;
            float rH1 = hash12(cell + 17.3), rH2 = hash12(cell * 1.9 + 5.1), flH = hash11(cell.y * 4.7 + 3.1);
            float tOn = 17.55 + flH * 0.55 + rH2 * 0.25;
            float tOff = mix(21.4 + flH * 2.2 + rH1 * 0.6, 29.65, step(0.86, rH1));
            float stag = smoothstep(tOn, tOn + 0.08, hh) * (1.0 - smoothstep(tOff, tOff + 0.12, hh));
            float duskE = max(uNight, smoothstep(17.15, 17.90, hh) * (1.0 - smoothstep(29.65, 30.05, hh)));
            float lit = mix(0.42, step(0.48, rH1), _giFade) * stag * duskE;
            float lv = mix(0.82, 0.62 + 0.38 * rH2, _giFade);
            totalEmissiveRadiance += (1.0 - _giMull) * mix(vec3(0.015, 0.020, 0.030) * uNight, vec3(0.76, 0.58, 0.34) * lv, lit); }`); });
      const giShop = patch(new THREE.MeshStandardMaterial({ color: 0x324352, roughness: 0.09, metalness: 0.10, ..._poG }), 'giShop', sh => { hoverable(sh);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
          float _gsU = (vWPos.x + vWPos.z) * 0.22, _gsFw = max(fwidth(_gsU), 1e-4);
          float _gsFade = 1.0 - smoothstep(0.10, 0.30, _gsFw);
          float _gsMull = mix(0.10, smoothstep(0.46 - _gsFw * 0.75, 0.46 + _gsFw * 0.75, abs(fract(_gsU) - 0.5)), _gsFade);
          diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.52, 0.48, 0.41)), _gsMull * 0.40);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.34), (1.0 - smoothstep(0.38, 1.15, uZoom)) * 0.72);`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float bay = floor(_gsU), rH = hash11(bay * 7.1 + 3.2);
            float hh = uHour < 12.0 ? uHour + 24.0 : uHour;
            float tOn = 17.15 + rH * 0.45, tOff = mix(22.0 + rH * 1.0, 29.85, step(0.84, rH));
            float stag = smoothstep(tOn, tOn + 0.08, hh) * (1.0 - smoothstep(tOff, tOff + 0.10, hh));
            float duskE = max(uNight, smoothstep(17.10, 17.85, hh) * (1.0 - smoothstep(29.65, 30.05, hh)));
            float lit = mix(0.76, 0.55 + 0.45 * rH, _gsFade) * stag * duskE;
            totalEmissiveRadiance += (1.0 - _gsMull) * vec3(0.86, 0.68, 0.42) * lit; }`); });
      const giSkyG = patch(new THREE.MeshStandardMaterial({ color: 0x4f7490, roughness: 0.08, metalness: 0.10, transparent: true, opacity: 0.84, depthWrite: false }), 'giSkyG', sh => { hoverable(sh);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.62, 0.5, 0.32) * uNight * 0.65;'); });
      /* Unlit by day: a champagne metal strip, so cove lines stop reading as yellow neon in daylight. */
      const giGlow = patch(new THREE.MeshStandardMaterial({ color: 0xc9b48e, roughness: 0.35, metalness: 0.4, ..._poL }), 'giGlow', sh => { hoverable(sh);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.15, 0.88, 0.45) * 1.15 * uNight;'); });
      const giRoof = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6b6c6a, roughness: 0.84, metalness: 0.04, ..._poS }), 'giRoof', { scale: 0.44, wetK: 0.26 });
      const giPool = sharedPoolWater;

      const rEast = orient(giEast.r.map(pts2))[0];
      const rWest = orient(giWest.r.map(pts2))[0];
      const rSky = orient(giSky.r.map(pts2))[0];
      const nearbyB = ['w120691276', 'w492250605', 'w1340527906', 'w1509577460'].map(id0 => REC.b.find(b => b.id === id0)).filter(Boolean).map(b => orient(b.r.map(pts2))[0]);
      const giAll = [rEast, rWest, rSky, ...nearbyB];
      const isOuterEdge = (ring, a, b, skipSelf) => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 3.5) return null;
        const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
        let nx = tz, nz = -tx;
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        if (inRing(mx + nx * 0.4, mz + nz * 0.4, ring)) { nx = -nx; nz = -nz; }
        for (const or of giAll) {
          if (or === skipSelf) continue;
          if (inRing(mx + nx * 3.5, mz + nz * 3.5, or) || inRing(mx + nx * 10, mz + nz * 10, or)) return null;
        }
        return { a, b, l, mx, mz, tx, tz, nx, nz, fr: frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0])) };
      };
      const insetPoly = (ring, d) => {
        const n = ring.length;
        return ring.map((p, i) => {
          const a = ring[(i - 1 + n) % n], b = ring[(i + 1) % n];
          const l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
          const n1 = [(p[1] - a[1]) / l1, -(p[0] - a[0]) / l1], n2 = [(b[1] - p[1]) / l2, -(b[0] - p[0]) / l2];
          let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
          const k = d / Math.max(0.55, mx * n1[0] + mz * n1[1]);
          return [p[0] - mx * k, p[1] - mz * k];
        });
      };
      /* helper artikulasi fasad ritel mewah Grand Indonesia pada tepi luar yang bebas halangan */
      const articulateMallEdge = (e, yTop, flH, isUpperPark = false) => {
        const signN = ((e.fr.v[0] * e.nx + e.fr.v[1] * e.nz) >= 0) ? 1 : -1;
        /* etalase kaca double-height lantai dasar + lis sampanye + brow canopy */
        if (!isUpperPark && e.l >= 7) {
          LMK.put(giShop, box(e.fr, e.l / 2, signN * 0.22, 0.35, e.l - 1.2, 6.8, 0.24), fid);
          LMK.put(giChamp, box(e.fr, e.l / 2, signN * 0.42, 7.2, e.l - 0.4, 0.45, 0.65), fid);
          LMK.put(giGlow, box(e.fr, e.l / 2, signN * 0.55, 7.12, e.l - 0.8, 0.14, 0.22), fid);
          /* pilaster vertikal batu travertine & kolom pembagi etalase tiap 6,5 m */
          const step = Math.max(5.5, e.l / Math.max(2, Math.round(e.l / 6.8)));
          for (let u = 0.6; u <= e.l - 0.4; u += step) {
            LMK.put(giTrav, box(e.fr, u, signN * 0.32, 0, 0.85, yTop, 0.52), fid);
            LMK.put(giChamp, box(e.fr, u, signN * 0.52, 7.4, 0.18, yTop - 8.2, 0.16), fid);
          }
          /* pita jendela ritel kaca berbingkai sampanye + spandrel horisontal per lantai (Lt. 3..7) */
          for (let y = 8.4; y < yTop - 2.6; y += flH) {
            LMK.put(giGlass, box(e.fr, e.l / 2, signN * 0.18, y, e.l - 0.9, flH * 0.56, 0.2), fid);
            LMK.put(giChamp, box(e.fr, e.l / 2, signN * 0.34, y + flH * 0.58, e.l - 0.3, 0.36, 0.46), fid);
          }
          /* lis mahkota atap & cove LED hangat */
          LMK.put(giChamp, box(e.fr, e.l / 2, signN * 0.52, yTop - 0.55, e.l + 0.3, 0.72, 0.88), fid);
          LMK.put(giGlow, box(e.fr, e.l / 2, signN * 0.72, yTop - 0.68, e.l - 0.4, 0.18, 0.24), fid);
        }
      };

      /* ===== 1) GRAND INDONESIA EAST MALL (w120691243) ===== */
      const EH = 35.2;
      LMK.put(giTrav, ext([rEast], 0, EH), fid);
      profiledParapet(LMK, rEast, EH, { parH: 1.35, wallT: 0.95, capOut: 0.22, deckMat: giRoof, wallMat: giDark, capMat: giChamp, fid });
      for (let i = 0; i < rEast.length; i++) {
        const a = rEast[i], b = rEast[(i + 1) % rEast.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1.5) continue;
        const oe = isOuterEdge(rEast, a, b, rEast);
        if (oe) articulateMallEdge(oe, EH, 4.35, false);
      }
      /* East Mall roof south of the hotel wing: the satellite (2026-12-08) shows rows of photovoltaic panels on a flat
         roof around x -632..-590, z 1358..1398, not a raised crown or dome. Rows are kept inside the East Mall ring;
         nothing is placed over the Hotel Indonesia footprint, which this ring wraps but does not include. */
      {
        const fPV = frame(-611, 1378, 0.0);
        for (let r = -18; r <= 18; r += 3.4) for (let u = -19; u <= 19; u += 6.4) {
          const [px, pz] = fPV.P(u, r);
          if (!inRing(px, pz, rEast) || !inRing(...fPV.P(u - 3.2, r - 1.4), rEast) || !inRing(...fPV.P(u + 3.2, r + 1.4), rEast)) continue;
          LMK.put(giDark,  box(fPV, u, r, EH + 0.30, 6.0, 0.18, 2.3), fid);
          LMK.put(giGlass, box(fPV, u, r, EH + 0.48, 5.8, 0.08, 2.1), fid);
          for (const su of [-2.4, 2.4]) LMK.put(giDark, box(fPV, u + su, r, EH - 0.06, 0.12, 0.38, 1.8), fid);
        }
      }
      /* Porte-Cochere Drop-Off Mewah East Mall:
         (a) Pintu Utama Utara menghadap Jl. H.M. Saleh Ishak / Kebon Kacang (-630, 1217.5)
         (b) Pintu Utama Timur menghadap Jl. M.H. Thamrin / Bundaran HI (-527, 1424) */
      const addPorteCochere = (cx, cz, nx, nz, w, d, y = 7.4) => {
        const ang = Math.atan2(nx, -nz); // u sejajar dinding, v ke arah luar (nx, nz)
        const fp = frame(cx, cz, ang);
        const sn = (fp.v[0] * nx + fp.v[1] * nz) >= 0 ? 1 : -1;
        /* kanopi melayang bergaya modern mewah (rangka baja gelap + kaca bening + bingkai sampanye + lampu cove bawah) */
        LMK.put(giChamp, box(fp, 0, sn * (d / 2), y, w, 0.52, d), fid);
        LMK.put(giSkyG, box(fp, 0, sn * (d / 2), y + 0.35, w - 1.2, 0.14, d - 1.2), fid);
        LMK.put(giGlow, box(fp, 0, sn * (d / 2), y - 0.08, w - 1.6, 0.12, d - 1.6), fid);
        LMK.put(giDark, box(fp, 0, sn * (d - 0.15), y + 0.1, w + 0.4, 0.72, 0.32), fid);
        for (const sx of [-w * 0.42, 0, w * 0.42]) {
          const [px, pz] = fp.P(sx, sn * (d - 1.0));
          LMK.put(giChamp, cyl(px, pz, 0.18, y - 0.1, 0.38, 0.32, 12), fid);
          LMK.put(giDark, cyl(px, pz, 0.0, 0.55, 0.58, 0.52, 12), fid);
        }
        /* lantai apron granit drop-off + planter box di kedua sisi */
        LMK.put(stoneLM, box(fp, 0, sn * (d / 2 + 0.5), 0.04, w + 4.5, 0.16, d + 1.8), fid);
        for (const sx of [-w * 0.56, w * 0.56]) {
          LMK.put(stoneLM, box(fp, sx, sn * (d * 0.65), 0.18, 2.8, 0.62, 1.5), fid);
          LMK.put(giDark, box(fp, sx, sn * (d * 0.65), 0.78, 2.5, 0.12, 1.2), fid);
        }
      };
      addPorteCochere(-630.0, 1217.5, 0.17, -0.99, 18.0, 5.4, 7.6); // East Mall North Entrance
      // The continuous east drop-off is owned by w1376348439 (menara-bca.js).
      addPorteCochere(-686.0, 1334.0, -0.88, 0.47, 20.0, 5.2, 7.6); // East Mall Teluk Betung Lobby

      /* ===== 2) GRAND INDONESIA WEST MALL (w120691365) ===== */
      const WH = 36.2, WPARK = 55.5;
      LMK.put(giTrav, ext([rWest], 0, WH), fid);
      LMK.put(giRoof, ext([rWest], WH, WH + 0.35), fid);
      for (let i = 0; i < rWest.length; i++) {
        const a = rWest[i], b = rWest[(i + 1) % rWest.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1.5) continue;
        const frW = frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]));
        LMK.put(giDark, box(frW, l / 2, 0, WH + 0.2, l + 0.2, 1.4, 0.55), fid);
        const oe = isOuterEdge(rWest, a, b, rWest);
        if (oe) articulateMallEdge(oe, WH, 4.4, false);
      }
      /* West Mall Iconic Circular Main Lobby Rotunda (koordinat asli kurva OSM: pusat -913, 1223, radius 15.6 m!) */
      { const rx = -913.0, rz = 1223.2, R = 15.6;
        LMK.put(giGlass, cyl(rx, rz, 0.4, WH + 2.2, R + 0.25, R + 0.25, 28), fid);
        for (let y = 7.6; y <= WH + 2.4; y += 4.45) {
          LMK.put(giChamp, new THREE.TorusGeometry(R + 0.42, 0.28, 6, 32).rotateX(Math.PI / 2).translate(rx, y, rz), fid);
        }
        /* sirip kaca vertikal + mahkota halo LED atap rotunda */
        for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2;
          LMK.put(giChamp, cyl(rx + Math.cos(a) * (R + 0.35), rz + Math.sin(a) * (R + 0.35), 0.4, WH + 2.2, 0.14, 0.14, 6), fid); }
        LMK.put(giDark, cyl(rx, rz, WH + 2.4, 1.1, R + 1.3, R + 1.1, 28), fid);
        LMK.put(giGlow, new THREE.TorusGeometry(R + 1.15, 0.22, 6, 32).rotateX(Math.PI / 2).translate(rx, WH + 2.75, rz), fid);
        LMK.put(giSkyG, new THREE.SphereGeometry(R - 1.2, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1, 0.42, 1).translate(rx, WH + 3.2, rz), fid);
        /* kanopi melingkar Main Lobby West Mall menghadap utara (Jl. H.M. Saleh Ishak / Kebon Kacang) */
        addPorteCochere(-913.0, 1208.5, 0.0, -1.0, 22.0, 5.8, 7.6);
      }
      /* West Mall Drop-Off Utara Tengah (Jl. Kebon Kacang) */
      addPorteCochere(-855.0, 1225.0, 0.0, -1.0, 20.0, 5.2, 7.6);
      /* West Mall Upper Multi-Level Parking & CGV Block (lantai 9–13, y = 36,2 → 55,5 m, mundur rapi di atas podium West Mall) */
      { const fWP = frame(-872, 1284, 0.0);
        LMK.put(giLouver, box(fWP, 0, 0, WH, 118, WPARK - WH, 76), fid);
        LMK.put(giTrav, box(fWP, 0, 0, WH, 118.6, 1.6, 76.6), fid);
        LMK.put(giChamp, box(fWP, 0, 0, WPARK - 0.5, 119.4, 1.0, 77.4), fid);
        /* parapet keliling berlubang 4 sisi (bukan blok pejal yg menutup dek atap & kolam renang!) */
        for (const sv of [-38.1, 38.1]) LMK.put(giDark, box(fWP, 0, sv, WPARK + 0.45, 119.0, 1.15, 0.75), fid);
        for (const su of [-59.1, 59.1]) LMK.put(giDark, box(fWP, su, 0, WPARK + 0.45, 0.75, 1.15, 77.0), fid);
        LMK.put(giRoof, box(fWP, 0, 0, WPARK + 0.2, 117.5, 0.35, 75.5), fid);
        /* kolom vertikal aksen setiap 12 m mengelilingi menara parkir */
        for (let u = -54; u <= 54; u += 12) for (const sv of [-38.2, 38.2]) LMK.put(giTrav, box(fWP, u, sv, WH, 1.2, WPARK - WH + 0.5, 0.8), fid);
        for (let v = -32; v <= 32; v += 12) for (const su of [-59.2, 59.2]) LMK.put(giTrav, box(fWP, su, v, WH, 0.8, WPARK - WH + 0.5, 1.2), fid);
        /* Skylight Fountain Atrium (spaceframe ribs + curb!) + Rooftop Solar Panel Array (1:1 Satellite!) + Recessed Pool Terrace & Louvered Chiller Yard */
        buildSpaceframeSkylight(LMK, ctx.LK, {
          kind: 'barrel', cx: -846, cz: 1284, yRoof: WPARK + 0.40, ang: 0,
          len: 34, span: 18.0, rise: 3.6, curbH: 0.72, nRibs: 8,
        }, { curb: giTrav, frame: giChamp, glass: giSkyG, glow: giGlow }, fid);
        /* Deretan Panel Surya Fotovoltaik Biru-Gelap ikonik di atap parkir West Mall (tampak jelas di citra satelit!) */
        for (let r = -30; r <= 30; r += 5.4) {
          if (Math.abs(r) < 11) continue;
          LMK.put(giDark,  box(fWP, 24, r, WPARK + 0.56, 46, 0.22, 3.6), fid);
          LMK.put(giGlass, box(fWP, 24, r, WPARK + 0.76, 45.2, 0.14, 3.3), fid);
        }
        for (let r = -30; r <= -16; r += 5.4) {
          LMK.put(giDark,  box(fWP, -26, r, WPARK + 0.56, 44, 0.22, 3.6), fid);
          LMK.put(giGlass, box(fWP, -26, r, WPARK + 0.76, 43.2, 0.14, 3.3), fid);
        }
        /* Recessed rooftop pool basin + animated pool water + timber sun deck + louvered cooling tower yard */
        LMK.put(gg.matPedGranite, box(fWP, -26, -4, WPARK + 0.42, 30.5, 0.40, 17.0), fid);
        LMK.put(giTrav,  box(fWP, -26, -12.1, WPARK + 0.72, 26.2, 0.36, 0.90), fid);
        LMK.put(giTrav,  box(fWP, -26,   4.1, WPARK + 0.72, 26.2, 0.36, 0.90), fid);
        LMK.put(giTrav,  box(fWP, -38.6, -4,  WPARK + 0.72, 0.90, 0.36, 15.4), fid);
        LMK.put(giTrav,  box(fWP, -13.4, -4,  WPARK + 0.72, 0.90, 0.36, 15.4), fid);
        LMK.put(giPool,  box(fWP, -26, -4, WPARK + 0.84, 24.4, 0.16, 15.2), fid);
        buildLouveredMepYard(LMK, ctx.LK, fWP, {
          u: -26, v: 20, yRoof: WPARK + 0.42, w: 34, d: 16, h: 4.4, nFans: 4, withDucts: true,
        }, { pad: gg.matConcreteSlab, screen: giLouver, dark: giDark, pipe: giChamp }, fid);
      }

      /* ===== 3) GRAND INDONESIA 5-STORY ICONIC SKYBRIDGE (w168526553, melintasi Jl. Teluk Betung) ===== */
      const SBY0 = 11.5, SBY1 = 34.2;
      /* badan utama Skybridge dari ring OSM asli, melayang bersih di y = 11,5..34,2 m di atas Jl. Teluk Betung! */
      LMK.put(giDark, ext([rSky], SBY0 - 0.9, SBY0), fid); // balok transfer perut jembatan gelap
      LMK.put(giTrav, ext([rSky], SBY0, SBY1), fid);
      LMK.put(giRoof, ext([rSky], SBY1, SBY1 + 0.35), fid);
      /* pita lampu LED hangat di bawah perut Skybridge menerangi Jl. Teluk Betung di bawahnya */
      { const frSB = frame(-752.5, 1277.5, Math.atan2(-20, 76)); // sumbu u sepanjang bentang jembatan (barat→timur)
        for (const sv of [-14, 0, 14]) LMK.put(giGlow, box(frSB, 0, sv, SBY0 - 1.02, 72, 0.16, 0.75), fid);
        /* skylight kaca spaceframe berusuk baja di punggung atap Skybridge */
        buildSpaceframeSkylight(LMK, ctx.LK, {
          kind: 'barrel', cx: -752.5, cz: 1277.5, yRoof: SBY1 + 0.30, ang: frSB.a,
          len: 60, span: 11.2, rise: 2.4, curbH: 0.58, nRibs: 11,
        }, { curb: giTrav, frame: giChamp, glass: giSkyG, glow: giGlow }, fid);
        /* pilar transfer baja di tepi barat & timur jembatan (bebas aspal Jl. Teluk Betung di x ≈ -764..-736) */
        for (const su of [-35, 35]) for (const sv of [-14, 0, 14]) {
          const [px, pz] = frSB.P(su, sv);
          if (Math.abs(px + 750) > 18) {
            LMK.put(giDark, cyl(px, pz, 0, SBY0 - 0.6, 0.85, 0.72, 12), fid);
            LMK.put(giChamp, cyl(px, pz, 0, 1.4, 1.05, 0.92, 12), fid);
          }
        }
      }
      /* dinding kaca panoramik 5 lantai + rangka baja diagonal + spandrel sampanye di sisi UTARA & SELATAN Skybridge! */
      for (let i = 0; i < rSky.length; i++) {
        const a = rSky[i], b = rSky[(i + 1) % rSky.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 4) continue;
        const oe = isOuterEdge(rSky, a, b, rSky);
        if (!oe) continue;
        const signN = ((oe.fr.v[0] * oe.nx + oe.fr.v[1] * oe.nz) >= 0) ? 1 : -1;
        /* dinding tirai kaca 5 tingkat penuh sepanjang Skybridge */
        LMK.put(giGlass, box(oe.fr, l / 2, signN * 0.25, SBY0 + 0.4, l - 0.2, SBY1 - SBY0 - 1.2, 0.26), fid);
        /* spandrel sampanye 5 lantai + fascia LED atas & bawah */
        for (let lv = 0; lv <= 5; lv++) {
          const yy = SBY0 + lv * ((SBY1 - SBY0 - 0.6) / 5);
          LMK.put(giChamp, box(oe.fr, l / 2, signN * 0.44, yy, l + 0.15, 0.58, 0.58), fid);
        }
        LMK.put(giGlow, box(oe.fr, l / 2, signN * 0.64, SBY0 + 0.15, l - 0.4, 0.22, 0.22), fid);
        LMK.put(giGlow, box(oe.fr, l / 2, signN * 0.64, SBY1 - 0.55, l - 0.4, 0.24, 0.24), fid);
        /* kolom mullion vertikal rapat di kaca Skybridge */
        for (let u = 1.2; u < l - 0.8; u += 3.8) {
          LMK.put(giDark, box(oe.fr, u, signN * 0.42, SBY0 + 0.3, 0.22, SBY1 - SBY0 - 0.8, 0.36), fid);
        }
        /* parapet atap Skybridge */
        LMK.put(giDark, box(oe.fr, l / 2, signN * 0.1, SBY1 + 0.2, l + 0.2, 1.35, 0.55), fid);
      }

      /* Sudut Ikonik East Mall NE menghadap Bundaran HI (1:1 Foto Menara BCA & GI):
         layar kisi geometris gelap sisi kiri + portal bingkai batu travertine bersudut sisi kanan! */
      { const fGiCor = frame(-531.5, 1403.5, Math.atan2(0.996, -0.087));
        LMK.put(giDark, box(fGiCor, 14.5, -0.65, 8.2, 20.0, 25.5, 1.35), fid);
        for (let k = -7; k <= 7; k += 2.6) {
          LMK.put(giChamp, box(fGiCor, 14.5 + k, -1.35, 8.6, 0.24, 24.8, 0.32), fid);
        }
        LMK.put(giTrav, box(fGiCor, -14.0, -0.75, 0.4, 14.5, 33.8, 1.65), fid);
      }
      /* Huruf Timbul 3D Emas `GRAND INDONESIA` menempel PRESISI di dinding aktual OSM (NOL melayang!):
         - Edge 46 East Mall Thamrin (-527.0, 1424.3, n = [0.996, 0.087])
         - Edge 22 East Mall Utara (-630.0, 1217.5, n = [0.171, -0.985])
         - Skybridge Utara (-754.0, 1255.0, n = [-0.228, -0.974]) */
      const gi3dGold = mk3DChannelMat(patch, rep, 't3dGold', 0xe8c474, 'vec3(1.18, 0.90, 0.42)', 0.16, 1.38);
      put3DText(LMK, gi3dGold, 'GRAND INDONESIA', -527.0, 29.0, 1424.3, 0.996, 0.087, 2.15, 0.44, fid, 0.18, 0.36);
      put3DText(LMK, gi3dGold, 'GRAND INDONESIA', -630.0, 29.0, 1217.5, 0.171, -0.985, 1.95, 0.42, fid, 0.18, 0.36);
      put3DText(LMK, gi3dGold, 'GRAND INDONESIA', -754.0, 31.2, 1255.0, -0.228, -0.974, 2.05, 0.42, fid, 0.18, 0.36);

      /* simpan titik dinding LUAR terverifikasi untuk Videotron Eksterior Grand Indonesia (100% flush pada tepi OSM luar, termasuk sudut L-wrap Bundaran HI!) */
      window.__GI_VTRONS = [
        /* 1a) East Mall — Layar Sudut Vertikal L-Wrap sisi Timur (Jl. Thamrin / Bundaran HI, Edge 46!) */
        { cx: -526.2, cz: 1413.5, tx: -0.087, tz: 0.996, w: 12.5, h: 17.5, y0: 10.5, sd: 7.9, fid, nm: 'GI-East-Corner-E' },
        /* 1b) East Mall — Layar Sudut Vertikal L-Wrap sisi Utara menghadap Bundaran HI (Edge 42!) */
        { cx: -545.5, cz: 1391.0, tx: 1.0, tz: 0.0, w: 10.5, h: 17.5, y0: 10.5, sd: 7.9, fid, nm: 'GI-East-Corner-N' },
        /* 2) East Mall — Fasad Luar Utara menghadap Jl. H.M. Saleh Ishak / Kebon Kacang! */
        { cx: -630.0, cz: 1217.5, tx: 0.985, tz: 0.171, w: 17, h: 9.2, y0: 14.5, sd: 3.1, fid, nm: 'GI-East-North' },
        /* 3) Skybridge — Pita LED Eksterior Sisi Utara menghadap Jl. Teluk Betung / Kebon Kacang! */
        { cx: -754.0, cz: 1255.0, tx: 0.974, tz: -0.228, w: 26, h: 5.0, y0: 25.0, sd: 5.4, fid, nm: 'GI-Skybridge-N' },
        /* 4) Skybridge — Pita LED Eksterior Sisi Selatan menghadap Jl. Teluk Betung Selatan! */
        { cx: -758.0, cz: 1299.0, tx: -0.96, tz: 0.28, w: 24, h: 4.8, y0: 25.0, sd: 2.3, fid, nm: 'GI-Skybridge-S' },
        /* 5) West Mall — Fasad Luar Utara menghadap Jl. Kebon Kacang / H.M. Saleh Ishak! */
        { cx: -855.5, cz: 1225.2, tx: 1.0, tz: -0.02, w: 18, h: 9.0, y0: 15.0, sd: 9.3, fid, nm: 'GI-West-North' },
      ];
      if (fid >= 0) Object.assign(FT[fid], { top: WPARK + 6, hTxt: '56 m (West Mall 13 lt) · 40 m (East Mall 8 lt) · Skybridge 5 lt', hSrc: 'Grand Indonesia Shopping Town (RTKL 2007): West Mall + rotunda lobi + panel surya atap, East Mall + layar sudut L-wrap, Skybridge 5 lantai, & huruf timbul 3D.', note: 'Aset arsitektural penuh Grand Indonesia (East Mall, West Mall, & Skybridge 5 lt) + huruf timbul 3D GRAND INDONESIA.' });
    }
  }

  /* ============================================================================
     PLAZA INDONESIA SUPERBLOCK — 7-TIER ARCHITECTURAL SPATIAL RECONSTRUCTION
     ============================================================================
     Spatial Registration Sources (VERIFIED via Esri z18/z19 Satellite + 2025 Photos):
       - Bundaran HI 2025 Night & Day elevations (`Facade Plaza Indonesia Night Time 2025.jpg`,
         `Grand Hyatt Plaza Indonesia - panoramio.jpg`, `The Plaza ^ the Keraton - Dusk.jpg`)
       - Overhead z19 Satellite (`z18_pi_full`, `sat_hi_forecourt`, `z19_olympus_far_west`,
         `z19_keraton_tennis`, `z19_the_plaza_north`, `z19_saleh_ishak_south`, `z18_hi_gi`)
       - OSM Footprints: w538319726 (Plaza Indonesia), w538319724 (Grand Hyatt),
         w483368939 (The Plaza), w120691324 (Keraton at The Plaza)

     Unified 7-Tier Complex Hierarchy (Single-Owner Parcel Spatial Graph):
       Tier 1: Road-snapped curved Bundaran HI / Thamrin / Saleh Ishak / Kebon Kacang public realm
               + CUSTOM_STERILE_RECTS lock (zero blind 78x66 slabs, zero culvert/prop collisions)
       Tier 2: Forecourt & entrance sequence (curved double hedge, dark-granite reflecting pond,
               Saleh Ishak valet bays, elevated HI forecourt, Thamrin slip bay, Kebon Kacang parking ramp)
       Tier 3: Commercial podium (w538319726, y=0..27.5m) with recessed vitrines, fluted travertine
               8-column Grand Hyatt drum, projecting PLAZA INDONESIA architrave, City Vision The Ribbon
               + 2025 twin shoulder LED billboards, South tripartite DIOR/Loggia/The Dancers elevation
       Tier 4: Elevated terraces & recreation (Level 5 pitched conservatory skylight + terraced lawn
               behind drum; Level 5 Club Olympus sculpted recessed organic lagoon pool + animated water
               shader + palm island + arched timber bridge + 3 Balinese terracotta hipped pavilions +
               sun loungers/parasols/pergolas + 2 regulation fenced tennis courts w/ floodlights +
               white triangular shade pavilion + 65+ multi-species wind trees)
       Tier 5: Podium-integrated towers anchored continuously from y=0 through podium slabs
       Tier 6: Functional rooftops (spaceframe mall atrium skylights, louvered cooling-tower chiller
               yards, Grand Hyatt octagonal skylight dome & curved barrel vaults in mint roof wells,
               BMU tracks + crane, service bulkheads & aviation beacons)
       Tier 7: Distinct photo-accurate crowns (Grand Hyatt 3-tier stepped HOK V-wing; The Plaza
               silver-framed crown screen & ThePlaza 3D sign; Keraton slender bronze-gold tower +
               west shoulder wing + iconic cantilevered open steel pergola/trellis crown + KERATON)
     ============================================================================ */
  {
    const piRec = REC.b.find(r => r.id === 'w538319726');
    const ghRec = REC.b.find(r => r.id === 'w538319724');
    const tpRec = REC.p.find(p => p.id === 'w483368939') || REC.b.find(r => r.id === 'w483368939');
    const krRec = REC.p.find(p => p.id === 'w120691324') || REC.b.find(r => r.id === 'w120691324');
    if (piRec) {
      const piFid = BID.get(piRec.id) ?? -1;
      const ghFid = ghRec ? (BID.get(ghRec.id) ?? piFid) : piFid;
      const tpFid = BID.get('w483368939') ?? piFid;
      const krFid = BID.get('w120691324') ?? piFid;
      LMSKIP.add('w538319724'); LMSKIP.add('w483368939'); LMSKIP.add('w120691324');
      LMSKIP.add('w1376546467'); // Guard roof canopy handled cleanly inside complex site sequence!

      /* Register single-owner sterile parcel locks so street-furniture.js never drops random props inside PI/GH/GI forecourts! */
      ctx.CUSTOM_STERILE_RECTS = ctx.CUSTOM_STERILE_RECTS || [];
      ctx.CUSTOM_STERILE_RECTS.push(
        [-732, -515, 984, 1198],  // Full Plaza Indonesia + Grand Hyatt + The Plaza + Keraton + Bundaran HI Forecourt
        [-918, -522, 1212, 1445], // Grand Indonesia West/East/Skybridge forecourt perimeter
      );

      // Exclude unsited vegetation from the slope, pond and clear tactile
      // route. Deliberate planters have their own soil Y above these surfaces.
      (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(
        [-537, -518.2, 1119, 1158.3], [-602.5, -561, 1174, 1190.2],
        [-561, -539, 1175, 1192.4], [-540, -522, 1158, 1175],
      );

      /* ---- Shared World-Space PBR Material Palette (ZERO flat plastic materials, ZERO new shader bloat!) ---- */
      const _piS = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -1 };
      const _piM = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 };
      const _piG = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2 };
      const _piL = { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 };

      const piLimestone   = patch(new THREE.MeshStandardMaterial({ color: 0xe9e0ca, roughness: 0.46, metalness: 0.04, ..._piS }), 'piLime', sh => { hoverable(sh);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
          { vec4 wp = texture2D(uWallPBR, vec2(vWPos.x + vWPos.z, vWPos.y) * 0.24);
            float fC = vWPos.y / 4.05, fFw = max(fwidth(fC), 1e-4);
            float fl = mix(0.94, smoothstep(0.0, 0.045 + fFw, abs(fract(fC) - 0.5)), 1.0 - smoothstep(0.14, 0.36, fFw));
            float ghRose = step(23.5, vWPos.y) * (1.0 - smoothstep(0.0, 0.065 + fFw, abs(fract(fC) - 0.5))) * (1.0 - smoothstep(0.16, 0.38, fFw));
            diffuseColor.rgb *= (0.93 + 0.11 * wp.b) * (0.94 + 0.06 * fl) * (1.0 - 0.16 * wetAt(vWPos.xz));
            diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.62, 0.42, 0.38)), ghRose * 0.34); }`);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uNight * vec3(0.46, 0.28, 0.12) * (1.0 - smoothstep(20.0, 122.0, vWPos.y)) * smoothstep(10.0, 26.0, vWPos.y) + uNight * vec3(0.08, 0.058, 0.036) * (1.0 - smoothstep(0.0, 42.0, vWPos.y));'); });
      const piTravLight   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xeee8da, roughness: 0.40, metalness: 0.05 }), 'piTravL',  { scale: 0.34, wetK: 0.18 });
      const piEspresso    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x5c4234, roughness: 0.34, metalness: 0.16 }), 'piDrumG',  { scale: 0.36, wetK: 0.22 }); // Verified 2025 photo: warm dark-brown espresso bronze accent cladding
      /* VERIFIED May 2025 Street View (57 Jl. M.H. Thamrin): Keraton shaft is light warm champagne-limestone, not charcoal black! */
      const piKeratonBrz  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb8b1a3, roughness: 0.42, metalness: 0.14 }), 'piKerBrz', { scale: 0.34, wetK: 0.18 });
      const piChamp       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xd4be94, roughness: 0.30, metalness: 0.58 }), 'piChamp',  { scale: 0.34, wetK: 0.14 });
      const piSilver      = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc6ced6, roughness: 0.26, metalness: 0.68 }), 'piSilv',   { scale: 0.34, wetK: 0.14 });
      const piDark        = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.42, metalness: 0.48 }), 'piDark',   { scale: 0.38, wetK: 0.18 });
      const piBronzePat   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x24201c, roughness: 0.34, metalness: 0.66 }), 'piBrzPat', { scale: 0.36, wetK: 0.16 });
      const piTeak        = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x916842, roughness: 0.64, metalness: 0.04 }), 'piTeak',   { scale: 0.46, wetK: 0.24 });
      const piTerraTile   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xb05a38, roughness: 0.58, metalness: 0.05, side: THREE.DoubleSide }), 'piTerra', { scale: 0.38, wetK: 0.22 });
      const piRoof        = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x807e78, roughness: 0.84, metalness: 0.04 }), 'piRoof',   { scale: 0.46, wetK: 0.26 });
      const piRoofMint    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x6c8676, roughness: 0.78, metalness: 0.04 }), 'piRfMnt',  { scale: 0.42, wetK: 0.24 }); // Verified z18 satellite: Grand Hyatt waterproof mint roof deck!
      const piTrack       = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xa6533e, roughness: 0.78, metalness: 0.02 }), 'piTrack',  { scale: 0.44, wetK: 0.22 });
      const piCourtBlu    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x1e538d, roughness: 0.68, metalness: 0.03 }), 'piCrtB',   { scale: 0.46, wetK: 0.20 });
      const piCourtGrn    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x2b7546, roughness: 0.72, metalness: 0.03 }), 'piCrtG',   { scale: 0.46, wetK: 0.20 });
      const piPoolBasin   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x166482, roughness: 0.36, metalness: 0.06 }), 'piPlBsn',  { scale: 0.50, wetK: 0.16 });
      const piSolarPv     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x172b46, roughness: 0.22, metalness: 0.60 }), 'piSolPv',  { scale: 0.24, wetK: 0.18 });
      const piHelipadGrn  = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x245d46, roughness: 0.72, metalness: 0.04 }), 'piHeliG',  { scale: 0.44, wetK: 0.24 });
      const piCushion     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.74, metalness: 0.02, side: THREE.DoubleSide }), 'piCush', { scale: 0.40, wetK: 0.16 });
      const piFlagRed     = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xc81e24, roughness: 0.60, side: THREE.DoubleSide }), 'piFlagR', { scale: 0.40, wetK: 0.16 });
      const piLawn        = gg.matLawnTurf;
      const piPool        = sharedPoolWater;
      /* Club Olympus finishes, colours sampled from the satellite deck (tan paving, beige pavilion roofs, grey court apron). */
      const piGardenTerra = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7a4a3c, roughness: 0.88, metalness: 0.02 }), 'piGdnTer', { scale: 0.38, wetK: 0.3 });
      const piDeckPaver   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcbb894, roughness: 0.82, metalness: 0.02 }), 'piDkPav',  { scale: 0.42, wetK: 0.26 });
      const piPathStone   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.86, metalness: 0.02 }), 'piPathS',  { scale: 0.40, wetK: 0.30 });
      const piBeigeRoof   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0xcdb48e, roughness: 0.74, metalness: 0.03, side: THREE.DoubleSide }), 'piBgRf', { scale: 0.36, wetK: 0.22 });
      /* Own water instance (same shader program): deep sapphire-turquoise tint with muted sky reflection so noon sun never glints white, while lanes read through. */
      const piOlyWater    = createArchPoolWaterMat(ctx, { color: 0x085f85, opacity: 0.80, nightGlow: [0.09, 0.58, 0.80] });
      piOlyWater.roughness = 0.42;
      piOlyWater.metalness = 0.04;
      piOlyWater.envMapIntensity = 0.28;
      const piLaneTile    = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x173a63, roughness: 0.4, metalness: 0.04 }), 'piLane',   { scale: 0.40, wetK: 0.10 });
      const piCourtGrey   = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x7d8487, roughness: 0.74, metalness: 0.03 }), 'piCrtGy',  { scale: 0.46, wetK: 0.20 });
      const piCourtGrnApron = archSolidPBR(new THREE.MeshStandardMaterial({ color: 0x3f8a52, roughness: 0.74, metalness: 0.03 }), 'piCrtGA', { scale: 0.46, wetK: 0.20 });
      const piFenceMesh   = new THREE.MeshStandardMaterial({ color: 0x1e3828, roughness: 0.65, metalness: 0.35, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false });
      const piBeaconRed   = patch(new THREE.MeshStandardMaterial({ color: 0xff2820, roughness: 0.20, emissive: 0xff2218, emissiveIntensity: 0.45 }), 'piBcnR', sh => { hoverable(sh);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(2.2, 0.22, 0.16) * (0.35 + 1.85 * uNight);'); });

      const mkWinGrid = (col, litRgb, occ, sx, sy) => {
        const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.09, metalness: 0.12, ..._piG });
        m.userData.uni = {
          uWgP: { value: new THREE.Vector4(sx, sy, occ, 1 - occ) },
          uWgLit: { value: new THREE.Vector3(litRgb[0], litRgb[1], litRgb[2]) },
        };
        return patch(m, 'winGrid_shared', sh => { hoverable(sh);
          sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nuniform vec4 uWgP;\nuniform vec3 uWgLit;');
          sh.fragmentShader = rep(sh.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
            vec2 _wgUv = vec2((vWPos.x + vWPos.z) * uWgP.x, vWPos.y * uWgP.y);
            vec2 _wgFw = max(fwidth(_wgUv), vec2(1e-4)), _wgF = abs(fract(_wgUv) - 0.5);
            float _wgFade = 1.0 - smoothstep(0.07, 0.24, max(_wgFw.x, _wgFw.y));
            float _wgMull = mix(0.14, max(smoothstep(0.455 - _wgFw.x * 0.75, 0.455 + _wgFw.x * 0.75, _wgF.x), smoothstep(0.44 - _wgFw.y * 0.75, 0.44 + _wgFw.y * 0.75, _wgF.y)), _wgFade);
            diffuseColor.rgb = mix(diffuseColor.rgb, srgb(vec3(0.46, 0.49, 0.52)), _wgMull * 0.52);`);
          sh.fragmentShader = rep(sh.fragmentShader, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
            roughnessFactor = mix(roughnessFactor, 0.42, _wgMull);
            roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.34), (1.0 - smoothstep(0.38, 1.15, uZoom)) * 0.72);`);
          sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            { vec2 cell = floor(_wgUv);
              float hh = uHour < 12.0 ? uHour + 24.0 : uHour;
              float rH1 = hash12(cell + 11.7), rH2 = hash12(cell * 2.3 + 5.1), flH = hash11(cell.y * 5.3 + 2.7);
              float isShop = step(0.65, uWgP.z);
              float tOn = mix(17.65 + flH * 0.55 + rH2 * 0.30, 17.15 + rH2 * 0.45, isShop);
              float isKeep = step(0.86, rH1);
              float tOff = mix(mix(20.90 + flH * 2.65 + rH1 * 0.55, 22.0 + rH1 * 1.1, isShop), 29.70, isKeep);
              float stag = smoothstep(tOn, tOn + 0.08, hh) * (1.0 - smoothstep(tOff, tOff + 0.12, hh));
              float duskE = max(uNight, smoothstep(17.10, 17.85, hh) * (1.0 - smoothstep(29.65, 30.05, hh)));
              float on = mix(uWgP.z, step(uWgP.w, rH1), _wgFade) * stag * duskE;
              float lv = mix(0.78, 0.55 + 0.45 * rH2, _wgFade);
              totalEmissiveRadiance += (1.0 - _wgMull) * mix(vec3(0.014, 0.019, 0.028) * uNight, uWgLit * lv, on); }`);
        });
      };
      const piShop       = mkWinGrid(0x2d3742, [0.84, 0.66, 0.42], 0.72, 0.24, 0.16);
      const piGlass      = mkWinGrid(0x263d52, [0.70, 0.56, 0.36], 0.52, 0.32, 0.24);
      const piSkyGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x20384c, roughness: 0.05, metalness: 0.26, ...w1PO }), 'piTpG', { floorH: 4.0, bayW: 2.2, envBoost: 2.15, nightLit: 1.38 });
      const piWarmGlass  = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x435457, roughness: 0.11, metalness: 0.16, ...w1PO }), 'piGhG', { floorH: 4.05, bayW: 3.125, envBoost: 1.52, nightLit: 1.22 });
      const piKerGlass   = archGlassPBR(new THREE.MeshStandardMaterial({ color: 0x343d46, roughness: 0.06, metalness: 0.20, ...w1PO }), 'piKrG', { floorH: 3.6, bayW: 2.0, envBoost: 1.92, nightLit: 1.72, warmTint: true });
      const piSkylight   = patch(new THREE.MeshStandardMaterial({ color: 0x4c7c88, roughness: 0.08, metalness: 0.14, transparent: true, opacity: 0.82, depthWrite: false, side: THREE.DoubleSide }), 'piSkyL', sh => { hoverable(sh);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.76, 0.58, 0.36) * uNight * 0.72;'); });
      const piGlow       = patch(new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.18, emissive: 0xffd27a, emissiveIntensity: 0.06, ..._piL }), 'piGlow', sh => { hoverable(sh);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.22, 0.92, 0.46) * (0.05 + 1.35 * uNight);'); });
      const piCoolGlow   = patch(new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: 0.18, emissive: 0x8fd2ff, emissiveIntensity: 0.06, ..._piL }), 'piCoolG', sh => { hoverable(sh);
        sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(0.82, 1.12, 1.48) * (0.04 + 1.25 * uNight);'); });

      const pi3dGold    = mk3DChannelMat(patch, rep, 't3dGold',  0xe8c474, 'vec3(1.32, 1.00, 0.42)', { dayGlow: 0.22, nightGlow: 1.98, metalness: 0.56 });
      const piHyattMark = mk3DChannelMat(patch, rep, 'pi3dBrz',  0x761e2a, 'vec3(1.22, 1.08, 0.86)', { dayGlow: 0.01, nightGlow: 1.65, metalness: 0.36 });
      const pi3dWhite   = mk3DChannelMat(patch, rep, 'pi3dWht',  0xf8f9fc, 'vec3(1.42, 1.44, 1.50)', { dayGlow: 0.28, nightGlow: 2.15, metalness: 0.18 });
      /* Logo script reads rich royal teal-blue in daylight photos (Shutterstock 2613888599, Apr 2025 SV); corner band letters are brushed silver. */
      const piPlazaTeal = mk3DChannelMat(patch, rep, 'piPlzTeal', 0x0c5c96, 'vec3(0.24, 0.78, 1.28)', { dayGlow: 0.14, nightGlow: 1.68, metalness: 0.34 });
      const pi3dSilver  = mk3DChannelMat(patch, rep, 'pi3dSlv',  0xd6dadd, 'vec3(1.10, 1.12, 1.18)', { dayGlow: 0.10, nightGlow: 1.5, metalness: 0.72 });
      const pi3dDior    = mk3DChannelMat(patch, rep, 'pi3dDior', 0x26282c, 'vec3(0.85, 0.85, 0.88)', { dayGlow: 0.04, nightGlow: 0.85, metalness: 0.42 });

      if (!window.__EXTRA_SHRUBS) window.__EXTRA_SHRUBS = [];
      if (!ctx.state.EXTRA_TREES) ctx.state.EXTRA_TREES = [];

      /* ---- Shared Complex Spatial Datum Graph ---- */
      const rPIRaw = orient(piRec.r.map(pts2))[0];
      const rPI = (() => {
        const out = []; let cutIns = false;
        for (const p of rPIRaw) {
          if (p[0] > -614 && p[1] > 1097.5) {
            if (!cutIns) { out.push([-614, 1098]); cutIns = true; }
          } else out.push(p);
        }
        return out;
      })();
      const PIH = 27.5;
      const fGH = frame(-565.0, 1147.0, -Math.PI * 0.25); // Bundaran HI diagonal axis shared by drum, forecourt and conservatory!
      const piPureWhite = piTravLight; // Travertine of the fluted drum and PI nameplate
      const hyattMaterials = {
        stone: piLimestone, light: piPureWhite, jamb: piKeratonBrz, bronze: piBronzePat, dark: piDark,
        silver: piSilver, brass: piChamp, cushion: piCushion, teak: piTeak, soil: gg.matSoilMulch,
        glass: piGlass, rooms: piWarmGlass, skylight: piSkylight, shop: piShop, roof: piRoofMint,
        paving: piDeckPaver, concrete: gg.matConcreteSlab, pool: piPool, glow: piGlow, beacon: piBeaconRed,
        crown: piHyattMark, lettering: pi3dDior, red: piFlagRed, lawn: piLawn, drive: gg.matDriveAsphalt,
      };

      /* ======================================================================
         TIER 1 & TIER 2: ROAD-SNAPPED PUBLIC REALM, FORECOURT & ACCESS SEQUENCE
         ====================================================================== */
      {
        const piOpalGlobe = patch(new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.18, emissive: 0xffd890, emissiveIntensity: 0.14 }), 'piOpalG', sh => { hoverable(sh);
          sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.25, 0.98, 0.58) * (0.12 + 1.65 * smoothstep(0.04, 0.62, uNight));'); });

        const addPi3GlobeLamp = (lx, lz, yBase = 0.18) => {
          LMK.put(piDark, cyl(lx, lz, yBase - 0.10, 0.52, 0.24, 0.16, 8), piFid);
          LMK.put(piDark, cyl(lx, lz, yBase + 0.42, 3.25, 0.085, 0.065, 8), piFid);
          LMK.put(piOpalGlobe, new THREE.SphereGeometry(0.24, 10, 8).translate(lx, yBase + 3.92, lz), piFid);
          for (const sg of [-1, 1]) {
            const ox = sg * 0.48 * 0.707, oz = -sg * 0.48 * 0.707;
            LMK.put(piDark, box(frame(lx, lz, -Math.PI * 0.25), sg * 0.26, 0, yBase + 3.38, 0.52, 0.06, 0.06), piFid);
            LMK.put(piOpalGlobe, new THREE.SphereGeometry(0.22, 10, 8).translate(lx + ox, yBase + 3.68, lz + oz), piFid);
          }
        };

        /* 1A) Road-snapped curved granite Bundaran HI & Thamrin promenade apron (ZERO 78x66 overhang onto asphalt!)
           Conforms strictly inside w537312091 (Thamrin east sidewalk) & w1376891153/w974924310 (Jl. H.M. Saleh Ishak)! */
        const piForecourtRing = [
          [-615.0, 1152.0], [-533.0, 1094.0], [-523.5, 991.5], [-520.2, 991.5],
          [-519.2, 1058.0], [-519.2, 1157.5],
          // Smooth Bundaran HI roundabout outer curve hugging sidewalk inside road curb!
          [-522.2, 1166.5], [-529.0, 1176.0], [-537.8, 1185.2], [-547.2, 1193.5],
          [-560.5, 1195.5], [-585.5, 1190.8], [-616.0, 1185.8],
        ];
        LMK.put(gg.matPedGranite, ext([piForecourtRing], -0.15, 0.24), piFid);
        // Clean beveled granite curb trim along the curved Bundaran HI outer perimeter
        for (let i = 5; i < piForecourtRing.length - 1; i++) {
          const a = piForecourtRing[i], b = piForecourtRing[i + 1];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const fC = frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]));
          LMK.put(gg.matGraniteCurb, box(fC, l * 0.5, 0, -0.05, l + 0.14, 0.34, 0.42), piFid);
        }

        /* 1B) The public path wraps around the landscaping, not through the drive.
           Align the tactile trace and dark border with the same polyline as the kerb. */
        for (let i=4;i<piForecourtRing.length-1;i++) {
          const [x,z]=piForecourtRing[i], [xx,zz]=piForecourtRing[i+1];
          const f=frame(x,z,Math.atan2(zz-z,xx-x)), len=Math.hypot(xx-x,zz-z);
          const spans=i === 4 ? [[5.5,60.4],[68,len]] : i === 11 ? [[0,18.8],[22.4,len]] : [[0,len]];
          for (const [start,end] of spans) {
            for (const [mat,v,w] of [[piPathStone,0.81,0.59],[piChamp,1.47,0.34]]) {
              LMK.put(mat,box(f,(start+end)/2,v,0.238,end-start,0.154,w),piFid);
            }
            for (let u=start+0.94;u<end-0.6;u+=2.15) {
              LMK.put(piTravLight,box(f,u,0.81,0.389,0.56,0.032,0.5),piFid);
            }
          }
        }

        /* 1C) HI garden crescent. The outer retaining wall, two levels of
           hedging and inner terrace use the same arc, behind the walkway. */
        const arc = (u,d) => fGH.P(u,36.45-0.0081*u*u + d);
        const bed = (a,b) => {
          const front=[], rear=[];
          for (let u=-21;u<=17;u+=2) { front.push(arc(u,b)); rear.push(arc(u,a)); }
          return [...rear,...front.reverse()];
        };
        LMK.put(gg.matGraniteCurb,ext([bed(-2.24,1.36)],0.23,0.77),piFid);
        LMK.put(piLawn,ext([bed(-2.05,1.17)],0.77,1.05),piFid);
        LMK.put(gg.matSoilMulch,ext([bed(-1.99,-0.22)],1.05,1.94),piFid);
        for (let u=-20.6;u<=16.8;u+=0.88) {
          for (const [d,y,h,r,g] of [[0.57,1.01,1.81,0.11,0.34],[-1.00,1.9,2.35,0.28,0.49]]) {
            const [x,z]=arc(u,d);
            window.__EXTRA_SHRUBS.push([x,y,z,u*0.7,2.18,h,1.95,r,g+0.05*Math.sin(u),0.12]);
          }
        }
        for (const [u,v,scale] of [[-24,23,1.21],[-18.4,26.4,1.31],[-13.2,30.2,1.16],[12,31.1,1.19],[16.1,30.35,1.06]]) {
          const [x,z]=fGH.P(u,v);
          LMK.put(gg.matGraniteCurb,cyl(x,z,0.24,0.72,1.32,1.32,12),piFid);
          LMK.put(gg.matSoilMulch,cyl(x,z,0.96,0.1,1.19,1.19,12),piFid);
          ctx.state.EXTRA_TREES.push([x,z,3,scale,u,3,1.035]);
        }

        /* 1D) Sunken Dark-Granite Architectural Reflecting Pond + Pedestrian Security Pavilion (SW corner, 1:1 z18_hi_gi.jpg!) */
        {
          const fPond = frame(-584.5, 1183.5, 0.074);
          LMK.put(gg.matGraniteCurb, box(fPond, 0, 0, 0.14, 28.5, 0.32, 8.6), piFid);
          LMK.put(piPoolBasin,       box(fPond, 0, 0, 0.28, 26.8, 0.18, 7.2), piFid);
          LMK.put(piPool,            box(fPond, 0, 0, 0.46, 26.6, 0.12, 7.0), piFid);
          // Stepped pedestrian entry terrace & modern security guard pavilion between pond and Bundaran HI curve
          const fGateHI = frame(-565.0, 1188.0, -0.14);
          LMK.put(gg.matPedGranite, box(fGateHI, 0, 0, 0.14, 8.2, 0.24, 9.5), piFid);
          LMK.put(piTravLight,      box(fGateHI, 0, 1.4, 0.34, 4.2, 2.7, 2.6), piFid);
          LMK.put(piShop,           box(fGateHI, 0, 1.4, 1.25, 4.32, 1.15, 2.72), piFid);
          LMK.put(piChamp,          box(fGateHI, 0, 1.4, 3.04, 5.4, 0.28, 3.6), piFid);
        }

        /* 1E) Follow w203858742 → w1506349642. The previous reversed
           bearing and 86 m strip bridged over the mapped south access roads. */
        {
          const fSouth=frame(-687.5,1162,Math.atan2(8,58.5));
          LMK.put(gg.matPedGranite,box(fSouth,29.5,-1.91,0.02,59,0.24,0.67),piFid);
          // Leave gaps to both transverse drives and w1506349638 footway.
          for (const [a,b] of [[0,20],[22,38],[39.5,44],[49.6,50.8]]) {
            LMK.put(gg.matGraniteCurb,box(fSouth,(a+b)/2,3.3,0.08,b-a,0.55,2.4),piFid);
            LMK.put(gg.matSoilMulch,box(fSouth,(a+b)/2,3.3,0.63,b-a-0.16,0.08,2.05),piFid);
            for (let u=a+0.58;u<b;u+=1.34) {
              const [x,z]=fSouth.P(u,3.3);
              window.__EXTRA_SHRUBS.push([x,0.67,z,u*0.5,1.56,1.16,1.45,0.16,0.46,0.17]);
            }
          }
          for (const u of [17.7,27.3,34.1,39.5]) {
            const [x,z]=fSouth.P(u,-1.95);
            gg.emitBollard(x,z,0.26,piFid,false);
          }
        }

        /* 1F) East Jl. M.H. Thamrin Main Mall & The Plaza Office Drop-Off Slip Bay (1:1 z19_the_plaza_north & sat_pi_center!) */
        {
          const fEast = frame(-521.8, 1048.0, Math.PI * 0.5); // +u = South (+Z), +v = West (-X toward building)
          gg.emitCurbAndDrains(fEast, -54, 102, -2.0, 0.04, {
            style: 'granite', fid: piFid, cuts: [[-20, 16], [24, 38], [69, 79]],
          });
          // Drop-off vehicular slip lane directly under Plaza Indonesia East Lobby & The Plaza porte-cochere
          LMK.put(gg.matDriveAsphalt, box(fEast, -2.0, 0.72, 0.13, 34.0, 0.16, 4.46), piFid);
          LMK.put(gg.matPavingBlock,  box(fEast, -2.0, 4.22, 0.14, 34.0, 0.19, 2.52), piFid);
          // Framed landscaped planter islands framing the East Thamrin entrance promenade
          gg.emitFramedPlanter(fEast, -34.0, 2.1, 0.2, 16.0, 2.8, { fid: piFid, fill: 'lawn', flowers: true });
          gg.emitFramedPlanter(fEast,  55.0, 2.1, 0.2, 16.0, 2.8, { fid: piFid, fill: 'lawn', flowers: true });
          for (let bu = -16; bu <= 12; bu += 3.5) {
            const [bx, bz] = fEast.P(bu, 4.2);
            gg.emitBollard(bx, bz, 0.24, piFid, false);
          }
        }

        /* 1G) West Jl. Kebon Kacang Raya Basement/Podium Parking Access Ramp & Security Gantry (1:1 z19_olympus_far_west!) */
        {
          const fWest = frame(-717.5, 1122.0, Math.PI * 0.5);
          LMK.put(gg.matDriveAsphalt, box(fWest, 0, 0, 0.04, 48.0, 0.14, 7.6), piFid);
          // Concrete ramp wing walls + overhead height-clearance gantry + parking booth
          LMK.put(gg.matConcreteSlab, box(fWest, -12, -3.9, 0.08, 22.0, 1.25, 0.55), piFid);
          LMK.put(gg.matConcreteSlab, box(fWest, -12,  3.9, 0.08, 22.0, 1.25, 0.55), piFid);
          LMK.put(piDark,  box(fWest, 12, -3.5, 0.14, 0.35, 3.8, 0.35), piFid);
          LMK.put(piDark,  box(fWest, 12,  3.5, 0.14, 0.35, 3.8, 0.35), piFid);
          LMK.put(piChamp, box(fWest, 12,  0.0, 3.55, 0.45, 0.65, 7.5), piFid);
          LMK.put(piTravLight, box(fWest, 18, 0.0, 0.16, 3.8, 2.5, 1.8), piFid);
          LMK.put(piShop,      box(fWest, 18, 0.0, 1.08, 3.9, 1.0, 1.9), piFid);
        }

        // Classic 3-globe Victorian-modern lampposts around Bundaran HI forecourt & Thamrin promenade
        for (const [lx, lz] of [[-521.6,1002],[-522.8,1068],[-522.6,1093],[-521.88,1128],[-524.7,1162.9],[-548.7,1190.9],[-574.6,1189.3],[-658.1,1172.9],[-683,1168]]) {
          addPi3GlobeLamp(lx, lz, 0.22);
        }
      }

      /* ======================================================================
         TIER 3: COMMERCIAL PODIUM (w538319726, y = 0..27.5 m) + BUNDARAN HI DRUM
         ====================================================================== */
      const oPoolHoles = olympusPoolHoles(rPI, offR);
      LMK.put(piLimestone, ext([rPI], -0.20, PIH - 1.7), piFid);
      LMK.put(piLimestone, ext([rPI, ...oPoolHoles], PIH - 1.7, PIH), piFid);
      LMK.put(piRoof, ext([safeInset(rPI, 0.4275), ...oPoolHoles], PIH - 0.25, PIH + 0.06), piFid);
      profiledParapet(LMK, rPI, PIH, { parH: 1.35, wallT: 0.95, capOut: 0.24, wallMat: piLimestone, capMat: piTravLight, fid: piFid });

      const vtronsPI = [];
      for (let i = 0; i < rPI.length; i++) {
        const a = rPI[i], b = rPI[(i + 1) % rPI.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 4.5) continue;
        const tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
        let nx = tz, nz = -tx;
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        if (inRing(mx + nx * 0.4, mz + nz * 0.4, rPI)) { nx = -nx; nz = -nz; }
        const frP = frame(a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]));
        const outDir = (frP.v[0] * nx + frP.v[1] * nz) >= 0 ? 1 : -1;

        // Skip internal/cutout edges facing Grand Hyatt core
        if (mx > -616 && mz > 1096 && mz < 1166) continue;

        // Edge 8: South Jl. H.M. Saleh Ishak Tripartite Luxury Elevation (DIOR + 2-story planted loggia + tie-rod canopy + Plaza INDONESIA + The Dancers!)
        if (Math.hypot(mx + 655.8, mz - 1164.3) < 4.0) {
          LMK.put(piLimestone, box(frP, 11.0, outDir * 0.22, -0.15, 22.0, PIH + 0.95, 0.55), piFid);
          const [plX, plZ] = frP.P(11.0, outDir * 0.54);
          put3DPlazaIndonesiaLogo(LMK, piPlazaTeal, pi3dGold, plX, 17.6, plZ, nx, nz,
            Math.min(1.3, 16.5 / measureSerifCaps('INDONESIA', 1, 0.22)), 0.3, piFid, 0.24);

          // "The Dancers" dark-bronze stylized sculpture on stepped granite & boxwood retaining plinth
          LMK.put(gg.matGraniteCurb, box(frP, 10.5, outDir * 2.4, -0.10, 14.8, 1.45, 4.0), piFid);
          LMK.put(piLawn,            box(frP, 10.5, outDir * 2.4, 1.34, 13.8, 0.40, 3.1), piFid);
          for (let d = 0; d < 5; d++) {
            const du = 5.5 + d * 2.45;
            const [dx, dz] = frP.P(du, outDir * 1.9);
            LMK.put(piBronzePat, cyl(dx, dz, 1.72, 4.6 + (d % 2) * 0.5, 0.24, 0.12, 8), piFid);
            LMK.put(piBronzePat, new THREE.SphereGeometry(0.28, 8, 6).translate(dx, 6.58 + (d % 2) * 0.5, dz), piFid);
            if (d < 4) LMK.put(piBronzePat, box(frP, du + 1.22, outDir * 1.9, 3.8, 2.3, 1.85, 0.14), piFid);
          }

          // Center 2-Story Recessed Loggia Gallery + Planted Balconies + Steel Tie-Rod Glass Entrance Canopy
          recessedBayGrid(LMK, frP, {
            u0: 22.5, u1: 49.5, y0: 8.6, y1: 19.6, vFace: outDir * 1.45, outDir,
            cols: 6, floors: 2, pierW: 0.76, spandrelH: 0.88, recessD: 1.15, sillD: 0.24,
            wallMat: piTravLight, glassMat: piShop, sillMat: piChamp, fid: piFid,
          });
          for (const ly of [9.4, 14.6]) {
            for (let pu = 24.5; pu <= 47.5; pu += 2.8) {
              const [sx, sz] = frP.P(pu, outDir * 0.95);
              window.__EXTRA_SHRUBS.push([sx, ly, sz, pu * 0.3, 1.15, 0.72, 0.95, 0.16, 0.48, 0.18]);
            }
          }
          LMK.put(piShop, box(frP, 36.0, outDir * 0.14, 0.2, 26.5, 5.8, 0.32), piFid);
          tectonicCanopy(LMK, frP, {
            uMid: 36.0, vWall: outDir * 0.30, outDir, yCanopy: 5.8, width: 23.5, depth: 5.2, thick: 0.46,
            support: 'tie-rods', yAnchor: 9.8, nSupports: 4, wallEmbed: 0.42,
            fasciaMat: piChamp, soffitMat: piDark, glassMat: piSkylight, steelMat: piSilver, glowMat: piGlow, fid: piFid,
          });

          // Left DIOR Luxury Maison Pavilion + VERIFIED Apr 2025 Street View bronze ground surround & warm limestone upper return
          LMK.put(piTravLight, box(frP, 57.0, outDir * 0.38, -0.15, 14.0, PIH - 1.35, 0.82), piFid);
          LMK.put(piEspresso,  box(frP, 67.5, outDir * 0.36, -0.15, 7.6, 8.2, 0.74), piFid);
          LMK.put(piTravLight, box(frP, 67.5, outDir * 0.34,  8.05, 7.6, PIH - 9.4, 0.68), piFid);
          LMK.put(piChamp,     box(frP, 67.5, outDir * 0.74,  8.00, 7.8, 0.28, 0.26), piFid);
          LMK.put(piChamp,     box(frP, 57.0, outDir * 0.82,  5.80, 14.2, 0.28, 0.24), piFid);
          LMK.put(piShop,      box(frP, 57.0, outDir * 0.84,  0.30, 11.2, 5.4, 0.32), piFid);
          LMK.put(piShop,      box(frP, 67.5, outDir * 0.81,  0.30, 5.6, 5.2, 0.28), piFid);
          const [drX, drZ] = frP.P(57.0, outDir * 0.80);
          put3DText(LMK, pi3dDior, 'DIOR', drX, 15.2, drZ, nx, nz, 1.48, 0.24, piFid, 0.18, 0.20);
          continue;
        }

        // Edge 29: East Jl. M.H. Thamrin Main Lobby Entrance (tie-rod porte-cochere + `PLAZA INDONESIA`)
        if (Math.hypot(mx + 528.8, mz - 1046.3) < 4.0) {
          LMK.put(piShop, box(frP, l * 0.5, outDir * 0.14, 0.2, l - 2.0, 6.4, 0.32), piFid);
          recessedBayGrid(LMK, frP, {
            u0: 1.5, u1: l - 1.5, y0: 8.6, y1: 19.6, vFace: outDir * 0.94, outDir,
            cols: 5, floors: 2, pierW: 0.68, spandrelH: 0.88, recessD: 0.85, sillD: 0.16,
            wallMat: piLimestone, glassMat: piGlass, sillMat: piChamp, fid: piFid,
          });
          LMK.put(piLimestone, box(frP, l * 0.5, outDir * 0.32, 19.8, l - 0.6, 6.2, 0.55), piFid);
          tectonicCanopy(LMK, frP, {
            uMid: l * 0.5, vWall: outDir * 0.28, outDir, yCanopy: 6.4, width: 19.5, depth: 5.4, thick: 0.48,
            support: 'tie-rods', yAnchor: 10.6, nSupports: 4, wallEmbed: 0.40,
            fasciaMat: piChamp, soffitMat: piDark, glassMat: piSkylight, steelMat: piSilver, glowMat: piGlow, fid: piFid,
          });
          const [e29X, e29Z] = frP.P(l * 0.5, outDir * 0.58);
          put3DSerifCaps(LMK, pi3dSilver, 'PLAZA INDONESIA', e29X, 22.0, e29Z, nx, nz, Math.min(1.68, (l - 2) / measureSerifCaps('PLAZA INDONESIA', 1, 0.16)), 0.32, piFid, 0.16, 0.26);
          continue;
        }

        // North & Mid Thamrin City Vision Flush Videotron Facades
        if (Math.hypot(mx + 537.0, mz - 1012.5) < 4.5) {
          recessedBayGrid(LMK, frP, {
            u0: 1.2, u1: l - 1.2, y0: 7.8, y1: PIH - 1.2, vFace: outDir * 0.58, outDir,
            cols: 6, floors: 4, pierW: 0.62, spandrelH: 0.82, recessD: 0.52,
            wallMat: piLimestone, glassMat: piGlass, sillMat: piChamp, fid: piFid,
          });
          LMK.put(piShop, box(frP, l * 0.5, outDir * 0.11, 0.2, l - 1.8, 7.2, 0.26), piFid);
          const vt = tectonicVideotronHousing(LMK, frP, {
            uMid: l * 0.5, vWall: outDir * 0.28, outDir, y0: 12.2, w: 17.5, h: 9.2,
            embed: 0.35, protrude: 0.55, chassisMat: piDark, browMat: piChamp, fid: piFid,
          });
          vtronsPI.push({ ...vt, off: 0.58, sd: 1.8, fid: piFid, nm: 'PI-North-Screen' });
          continue;
        }
        if (Math.hypot(mx + 525.0, mz - 1076.5) < 4.5) {
          recessedBayGrid(LMK, frP, {
            u0: 1.2, u1: l - 1.2, y0: 7.8, y1: PIH - 1.2, vFace: outDir * 0.58, outDir,
            cols: 5, floors: 4, pierW: 0.62, spandrelH: 0.82, recessD: 0.52,
            wallMat: piLimestone, glassMat: piGlass, sillMat: piChamp, fid: piFid,
          });
          LMK.put(piShop, box(frP, l * 0.5, outDir * 0.11, 0.2, l - 1.8, 7.2, 0.26), piFid);
          const vt = tectonicVideotronHousing(LMK, frP, {
            uMid: l * 0.5, vWall: outDir * 0.28, outDir, y0: 17.6, w: 17.0, h: 5.0,
            embed: 0.35, protrude: 0.55, chassisMat: piDark, browMat: piChamp, fid: piFid,
          });
          vtronsPI.push({ ...vt, off: 0.58, sd: 4.7, fid: piFid, nm: 'PI-Thamrin-Mid' });
          continue;
        }

        // Standard Plaza Indonesia perimeter edges: articulated architectural travertine pilasters, bronze stringcourses & recessed bays
        if (l >= 7.5) {
          const isWestWall = mx < -695;
          LMK.put(gg.matGraniteCurb, box(frP, l * 0.5, outDir * 0.22, -0.15, l + 0.12, 1.25, 0.48), piFid);
          LMK.put(piShop, box(frP, l * 0.5, outDir * 0.10, 0.4, l - 1.4, 6.8, 0.24), piFid);
          recessedBayGrid(LMK, frP, {
            u0: 0.8, u1: l - 0.8, y0: 7.6, y1: PIH - 1.2, vFace: outDir * 0.68, outDir,
            cols: Math.max(2, Math.round(l / 5.2)), floors: 4, pierW: 0.72, spandrelH: 0.92, recessD: 0.62, sillD: 0.16,
            wallMat: isWestWall ? piTravLight : piLimestone, glassMat: isWestWall ? piDark : piGlass, sillMat: piChamp, fid: piFid,
          });
          /* Horizontal architectural champagne stringcourses & projecting upper stone cornice band */
          for (const cy of [7.35, 16.8, PIH - 1.05]) {
            LMK.put(piChamp, box(frP, l * 0.5, outDir * 0.44, cy, l + 0.16, 0.26, 0.34), piFid);
          }
          /* Ground-level retail arcade piers & subtle warm fascia soffit wash */
          const nPiers = Math.max(2, Math.round(l / 6.5));
          for (let pk = 0; pk <= nPiers; pk++) {
            const pu = 0.6 + (pk / nPiers) * (l - 1.2);
            LMK.put(piTravLight, box(frP, pu, outDir * 0.34, 1.05, 0.78, 6.35, 0.56), piFid);
          }
          if (isWestWall && l >= 20) {
            /* Louvered podium car-park ventilation & dark-bronze corner trim along Jl. Kebon Kacang 30 */
            LMK.put(piEspresso, box(frP, l * 0.5, outDir * 0.36, 7.2, l - 0.6, 0.42, 0.48), piFid);
            LMK.put(piSilver, box(frP, l * 0.5, outDir * 0.38, PIH - 0.45, l + 0.1, 0.22, 0.36), piFid);
          }
        }
      }

      /* 4A) Grand Hyatt lobby, Plaza Indonesia corner and landscaped garden roof */
      buildHyattArrival(ctx, hyattMaterials, fGH, ghFid, piFid, vtronsPI);

      /* 4B) Level 5 Club Olympus Resort Sanctuary, Tennis Courts & Mall Atrium Skylights (y = 27.5 m, 1:1 z18/z19 satellite!) */
      {
        /* (1) North-east roof: satellite-traced terracotta wave garden, roof light and bulkheads (plaza-ne-roof-plan.js),
           replacing a dome and two barrel lights that the imagery does not show here. */
        buildPlazaNeRoof(ctx, {
          paver: piGardenTerra, kerb: gg.matGraniteCurb, band: piTravLight, soil: gg.matSoilMulch, lawn: piLawn,
          dark: piDark, steel: piSilver, wood: piTeak, glow: piGlow, skylight: piSkylight, wall: piLimestone,
        }, piFid);
        // Real louvered mall MEP cooling-tower chiller yard (4 fan cells + ducts + catwalk, ZERO plain black box!)
        buildLouveredMepYard(LMK, ctx.LK, frame(-576, 1006, 0), {
          u: 0, v: 0, yRoof: PIH, w: 26.0, d: 13.5, h: 3.6, nFans: 4, withDucts: true,
        }, { pad: gg.matConcreteSlab, screen: piSilver, dark: piDark, pipe: piTravLight }, piFid);
        // Green roof garden strip flanking North chiller yard (trimmed >= 2.0 m inside slanted east parapet!)
        gg.emitFramedPlanter(frame(-551.0, 1004.5, 0), 0, 0, PIH, 13.0, 7.6, { fid: piFid, fill: 'lawn', wallH: 0.48, flowers: true });

        /* (2) Club Olympus deck: satellite-registered plan in club-olympus-plan.js (evidence labels there). */
        buildClubOlympus(ctx, {
          paver: piDeckPaver, coping: piTravLight, basin: piPoolBasin, water: piOlyWater, lane: piLaneTile, steel: piSilver,
          curb: piTravLight, soil: gg.matSoilMulch, path: piPathStone, dark: piDark, glow: piGlow, cool: piCoolGlow,
          wood: piTeak, glass: piWarmGlass, terra: piTerraTile, beige: piBeigeRoof, ridge: piChamp, roofDark: piDark,
          cushion: piCushion, courtBlue: piCourtBlu, courtApron: piCourtGrey, courtGreen: piCourtGrn, courtGreenApron: piCourtGrnApron,
          line: piTravLight, mesh: piFenceMesh,
        }, piFid);

        /* (3) COMPLETE FIFTH-FACADE PODIUM ROOF ARCHITECTURE (ELIMINATING EVERY BARE FLAT GREY SLAB ON w538319726!)
               Grounded 1:1 in 2026 z20 Google Maps Satellite (step_10_shot_1, step_18_shot_1, step_23_shot_1).
               Every single zone mathematically verified >= 1.1 m inside rPI parapet with ZERO cross-zone overlaps! */
        {
          /* Zone A — Twin Solar Photovoltaic Roof Deck + Western Chiller Gallery (x: -617..-567, z: 1022.7..1042.3)
             Strictly south of Zone D Keraton Pool Terrace (z <= 1020.6) and north of NE Wave Garden (z >= 1045.0)! */
          const fSol = frame(-592.0, 1032.5, 0);
          LMK.put(gg.matConcreteSlab, box(fSol, 0, 0, PIH + 0.04, 50.0, 0.20, 19.6), piFid);
          LMK.put(piTravLight, hollowParapet(ctx.LK.rect(fSol, -25.0, 25.0, -9.8, 9.8), PIH + 0.06, PIH + 0.54, 0, 0.34), piFid);
          // Galvanized service catwalks & central inspection spine
          LMK.put(piSilver, box(fSol, 6.4, 0, PIH + 0.24, 34.5, 0.08, 1.5), piFid);
          for (const sz of [-8.8, 8.8]) LMK.put(piSilver, box(fSol, 6.4, sz, PIH + 0.24, 34.5, 0.08, 0.95), piFid);
          // Two wide banks of tilted dark-navy glass Solar PV modules with aluminum purlin racks
          for (const bankZ of [-4.4, 4.4]) {
            LMK.put(piDark, box(fSol, 6.4, bankZ, PIH + 0.24, 33.6, 0.24, 6.6), piFid);
            for (let row = -2.4; row <= 2.4; row += 1.6) {
              for (let col = -14.8; col <= 14.8; col += 3.7) {
                LMK.put(piSilver,  box(fSol, 6.4 + col, bankZ + row, PIH + 0.44, 3.45, 0.14, 1.28), piFid);
                LMK.put(piSolarPv, box(fSol, 6.4 + col, bankZ + row, PIH + 0.58, 3.30, 0.08, 1.14), piFid);
              }
            }
          }
          // Western chiller gallery directly flanking the solar banks (x: -616.1..-605.9, z: 1023.7..1041.3)
          buildLouveredMepYard(LMK, ctx.LK, frame(-611.0, 1032.5, Math.PI * 0.5), {
            u: 0, v: 0, yRoof: PIH + 0.24, w: 17.6, d: 10.2, h: 3.0, nFans: 3, withDucts: true,
          }, { pad: gg.matConcreteSlab, screen: piSilver, dark: piDark, pipe: piTravLight }, piFid);

          /* Zone B — East Service Roof Membrane Deck, Screened AHU Cluster & Diagonal-Aligned East Sedum Border */
          const fEastSvc = frame(-554.0, 1028.5, 0);
          LMK.put(gg.matConcreteSlab, box(fEastSvc, 0, 0, PIH + 0.04, 20.0, 0.14, 25.0), piFid);
          for (let du = -8.0; du <= 8.0; du += 4.0) LMK.put(piDark, box(fEastSvc, du, 0, PIH + 0.18, 0.14, 0.04, 24.4), piFid);
          for (let dv = -9.6; dv <= 9.6; dv += 4.8) LMK.put(piDark, box(fEastSvc, 0, dv, PIH + 0.18, 19.4, 0.04, 0.14), piFid);
          buildLouveredMepYard(LMK, ctx.LK, frame(-554.0, 1027.0, 0), {
            u: 0, v: 0, yRoof: PIH + 0.18, w: 14.0, d: 10.2, h: 2.6, nFans: 2, withDucts: true,
          }, { pad: gg.matConcreteSlab, screen: piSilver, dark: piDark, pipe: piTravLight }, piFid);
          // East perimeter sedum planter ribbon aligned parallel to slanted east wall (-542,995 -> -532,1030), >= 1.5 m inside parapet & clear of EastSvc!
          gg.emitFramedPlanter(frame(-539.0, 1026.5, Math.atan2(35, 10)), 0, 0, PIH + 0.16, 20.0, 2.8, { fid: piFid, fill: 'lawn', wallH: 0.42, flowers: true });
          LMK.put(piSilver, box(frame(-554.0, 1040.2, 0), 0, 0, PIH + 0.18, 18.5, 0.08, 1.4), piFid);

          /* Zone C — South-of-Keraton Screened Chilled-Water Duct & Maintenance Corridor (x: -676..-622, z: 1031.7..1039.3) */
          const fKrCor = frame(-649.0, 1035.5, 0);
          LMK.put(gg.matConcreteSlab, box(fKrCor, 0, 0, PIH + 0.04, 54.0, 0.16, 7.6), piFid);
          LMK.put(piSilver, box(fKrCor, 0, -2.4, PIH + 0.20, 52.0, 0.08, 1.4), piFid);
          for (const du of [-17.5, 0.0, 17.5]) {
            buildLouveredMepYard(LMK, ctx.LK, frame(-649.0 + du, 1036.0, 0), {
              u: 0, v: 0, yRoof: PIH + 0.20, w: 14.2, d: 4.8, h: 2.15, nFans: 2, withDucts: false,
            }, { pad: gg.matConcreteSlab, screen: piSilver, dark: piDark, pipe: piTravLight }, piFid);
          }

          /* Zone D — VERIFIED z20 Satellite (step_18_shot_1): Keraton East Level-5 Outdoor Infinity Lap Pool & Landscaped Terrace!
             Strictly bounded to x: -618.6..-591.4, z: 993.8..1020.6 (zero overlap with Zone A Solar PV Deck!) */
          {
            const fKrDeck = frame(-605.0, 1007.2, 0);
            LMK.put(piDeckPaver, box(fKrDeck, 0, 0, PIH + 0.04, 27.2, 0.14, 26.8), krFid);
            LMK.put(piTravLight, hollowParapet(ctx.LK.rect(fKrDeck, -13.6, 13.6, -13.4, 13.4), PIH + 0.06, PIH + 0.44, 0, 0.30), krFid);
            // Glass perimeter balustrade on north & east edges
            LMK.put(piSkylight, box(fKrDeck, 0, -13.4, PIH + 0.44, 26.8, 0.96, 0.06), krFid);
            LMK.put(piSilver,   box(fKrDeck, 0, -13.4, PIH + 1.40, 27.0, 0.07, 0.11), krFid);
            LMK.put(piSkylight, box(fKrDeck, 13.6, 0, PIH + 0.44, 0.06, 0.96, 26.4), krFid);
            LMK.put(piSilver,   box(fKrDeck, 13.6, 0, PIH + 1.40, 0.11, 0.07, 26.6), krFid);
            // Recessed Keraton rectangular lap pool (8.2 m x 18.0 m) with beveled coping, mosaic floor, turquoise water & night cove glow!
            const fKP = frame(-610.0, 1005.5, 0);
            LMK.put(piTravLight, hollowParapet(ctx.LK.rect(fKP, -4.6, 4.6, -9.6, 9.6), PIH + 0.14, PIH + 0.42, 0, 0.62), krFid);
            LMK.put(piPoolBasin, box(fKP, 0, 0, PIH + 0.16, 8.1, 0.08, 17.9), krFid);
            LMK.put(piCoolGlow,  hollowParapet(ctx.LK.rect(fKP, -3.95, 3.95, -8.9, 8.9), PIH + 0.24, PIH + 0.34, 0, 0.12), krFid);
            LMK.put(piOlyWater,  box(fKP, 0, 0, PIH + 0.34, 8.05, 0.06, 17.85), krFid);
            // Sun loungers & ribbed parasols along east poolside deck
            for (const lz of [999.0, 1005.5, 1012.0]) {
              const fKL = frame(-599.2, lz, Math.PI * 0.5);
              LMK.put(piTeak, box(fKL, 0, -0.35, PIH + 0.18, 3.2, 0.05, 2.6), krFid);
              buildResortPoolDeckFurniture(LMK, ctx.LK, fKL, { kind: 'loungerPair', yDeck: PIH + 0.23 },
                { wood: piTeak, cushion: piCushion, canopy: piCushion, stone: piTravLight, dark: piDark }, krFid);
            }
            // Sculpted south lawn parterre & warm resort lanterns + compact palms (strictly inside z <= 1018.8!)
            gg.emitFramedPlanter(frame(-605.0, 1017.8, 0), 0, 0, PIH + 0.16, 22.8, 3.4, { fid: krFid, fill: 'lawn', wallH: 0.42, flowers: true });
            for (const [lx, lz] of [[-594.5, 996.5], [-594.5, 1003.5], [-594.5, 1010.5], [-594.5, 1016.5], [-615.5, 996.5], [-615.5, 1014.5]]) {
              LMK.put(piDark, cyl(lx, lz, PIH + 0.18, 0.68, 0.09, 0.10, 8), krFid);
              LMK.put(piGlow, cyl(lx, lz, PIH + 0.86, 0.22, 0.12, 0.12, 8), krFid);
            }
            for (const [px, pz] of [[-612.5, 1017.8], [-605.0, 1017.8], [-597.5, 1017.8]]) {
              ctx.state.EXTRA_TREES.push([px, pz, 3, 0.50, 0.2, 3, PIH + 0.58]);
            }
          }

          /* Zone E — VERIFIED z20 Satellite (step_10_shot_1): NW Rooftop Car-Park Skylight Deck aligned PARALLEL to NW slanted wall
             (-714,1008 -> -723.5,1071), stopping strictly west & north of the recessed NW lightwell notch (ZERO floating bridge!) */
          {
            // (E1) Western Rooftop Car-Park Deck & Central Pitched Louvered Skylight Spine
            const nwAng = Math.atan2(63, -9.5) - Math.PI * 0.5;
            const fPark = frame(-711.6, 1039.5, nwAng);
            LMK.put(gg.matDriveAsphalt, box(fPark, 0, 0, PIH + 0.04, 10.6, 0.14, 51.0), piFid);
            LMK.put(piTravLight, hollowParapet(ctx.LK.rect(fPark, -5.3, 5.3, -25.5, 25.5), PIH + 0.06, PIH + 0.90, 0, 0.34), piFid);
            buildSpaceframeSkylight(LMK, ctx.LK, {
              kind: 'pitched', cx: -711.6, cz: 1039.5, yRoof: PIH + 0.18, ang: nwAng + Math.PI * 0.5,
              len: 39.5, span: 5.4, rise: 1.10, curbH: 0.52, nRibs: 11,
            }, { curb: piTravLight, frame: piSilver, glass: piSkylight, glow: piGlow }, piFid);
            // North ramp stair/elevator bulkhead inside NW corner parapet
            LMK.put(piLimestone, box(fPark, 0, -22.5, PIH + 0.18, 7.6, 3.0, 4.4), piFid);
            LMK.put(piChamp,     box(fPark, 0, -22.5, PIH + 3.18, 8.0, 0.22, 4.8), piFid);

            // (E2) NW 6-Fan Circular Cooling-Tower Enclosure (x: -696.8..-678.2, z: 1013..1038)
            buildLouveredMepYard(LMK, ctx.LK, frame(-687.5, 1019.0, 0), {
              u: 0, v: 0, yRoof: PIH + 0.10, w: 18.5, d: 11.5, h: 3.4, nFans: 3, withDucts: true,
            }, { pad: gg.matConcreteSlab, screen: piSilver, dark: piDark, pipe: piTravLight }, piFid);
            buildLouveredMepYard(LMK, ctx.LK, frame(-687.5, 1032.5, 0), {
              u: 0, v: 0, yRoof: PIH + 0.10, w: 18.5, d: 11.5, h: 3.4, nFans: 3, withDucts: true,
            }, { pad: gg.matConcreteSlab, screen: piSilver, dark: piDark, pipe: piTravLight }, piFid);

            // (E3) West-of-W1 Green Court Service Deck strictly NORTH of lightwell notch (z: 1041.4..1049.6)
            const fWConn = frame(-692.2, 1045.5, 0);
            LMK.put(piDeckPaver, box(fWConn, 0, 0, PIH + 0.04, 9.2, 0.12, 8.2), piFid);
            gg.emitFramedPlanter(fWConn, 0, 0, PIH + 0.16, 6.2, 4.6, { fid: piFid, fill: 'lawn', wallH: 0.40, flowers: true });
          }

          /* Zone F — VERIFIED z20 Satellite (step_23_shot_1): Plaza Indonesia Main Atrium Dark-Glass Skylight & Promenade Connector */
          {
            const fCen = frame(-602.0, 1083.0, 0);
            LMK.put(piDeckPaver, box(fCen, 0, 0, PIH + 0.04, 34.0, 0.14, 26.0), piFid);
            buildSpaceframeSkylight(LMK, ctx.LK, {
              kind: 'pitched', cx: -598.5, cz: 1083.0, yRoof: PIH + 0.18, ang: 0,
              len: 21.5, span: 15.2, rise: 2.05, curbH: 0.85, nRibs: 8,
            }, { curb: piTravLight, frame: piDark, glass: piSkylight, glow: piGlow }, piFid);
            buildBalineseResortPavilion(LMK, ctx.LK, frame(-614.2, 1083.0, 0), PIH + 0.18,
              { w: 7.4, d: 11.2, wallH: 3.2, roofH: 2.3, eaveOver: 0.85 },
              { plinth: piTravLight, wood: piTeak, glass: piWarmGlass, tile: piTerraTile, ridge: piChamp }, piFid);
            for (const pz of [1072.0, 1094.0]) {
              for (let px = -616.0; px <= -588.0; px += 5.6) {
                LMK.put(piTravLight, box(frame(px, pz, 0), 0, 0, PIH + 0.18, 2.2, 0.48, 1.35), piFid);
                window.__EXTRA_SHRUBS.push([px, PIH + 0.66, pz, px * 0.4, 1.15, 0.72, 0.92, 0.16, 0.48, 0.18]);
                LMK.put(piDark, cyl(px + 2.6, pz, PIH + 0.18, 0.68, 0.09, 0.10, 8), piFid);
                LMK.put(piGlow, cyl(px + 2.6, pz, PIH + 0.86, 0.22, 0.12, 0.12, 8), piFid);
              }
            }
          }

          /* Zone G — Outer Rim Articulated Podium Aprons (all strictly inside parapet, zero lightwell bridge!) */
          {
            // North perimeter maintenance deck & planter strip (x: -684..-622, z: 992.5..998.5)
            const fNRim = frame(-653.0, 995.5, 0);
            LMK.put(gg.matConcreteSlab, box(fNRim, 0, 0, PIH + 0.04, 62.0, 0.12, 6.0), piFid);
            gg.emitFramedPlanter(fNRim, 0, -1.2, PIH + 0.16, 56.0, 2.2, { fid: piFid, fill: 'lawn', wallH: 0.40, flowers: true });
            // East apron south of NE_ROOFLIGHT & east of NE_BULKHEADS / north of The Plaza (x: -547..-529, z: 1056.1..1059.5)
            const fERim = frame(-538.0, 1057.8, 0);
            LMK.put(piDeckPaver, box(fERim, 0, 0, PIH + 0.04, 18.0, 0.12, 3.4), piFid);
            gg.emitFramedPlanter(fERim, 2.0, 0, PIH + 0.16, 10.0, 1.8, { fid: piFid, fill: 'lawn', wallH: 0.38, flowers: true });
            // West outer Club Olympus warm parapet bollards strictly inside OLY_DECK (z: 1086..1150, zero lightwell overhang!)
            for (let wz = 1086.0; wz <= 1150.0; wz += 8.0) {
              LMK.put(piDark, cyl(-707.2, wz, PIH + 0.12, 0.65, 0.09, 0.10, 8), piFid);
              LMK.put(piGlow, cyl(-707.2, wz, PIH + 0.77, 0.20, 0.11, 0.11, 8), piFid);
            }
            // Tennis-to-NE-Wave-Garden landscaped stone promenade corridor (x: -620..-610.4, z: 1043.3..1067.7)
            const fMidWalk = frame(-615.2, 1055.5, 0);
            LMK.put(piDeckPaver, box(fMidWalk, 0, 0, PIH + 0.04, 9.6, 0.14, 24.5), piFid);
            for (let wz = 1045.5; wz <= 1065.5; wz += 5.0) {
              LMK.put(piTravLight, box(frame(-615.2, wz, 0), 0, 0, PIH + 0.18, 2.8, 0.44, 1.4), piFid);
              window.__EXTRA_SHRUBS.push([-615.2, PIH + 0.62, wz, wz * 0.4, 1.18, 0.78, 0.96, 0.16, 0.48, 0.18]);
              LMK.put(piDark, cyl(-612.2, wz + 2.2, PIH + 0.18, 0.66, 0.09, 0.10, 8), piFid);
              LMK.put(piGlow, cyl(-612.2, wz + 2.2, PIH + 0.84, 0.22, 0.12, 0.12, 8), piFid);
            }
            // NE far-corner service gravel & maintenance apron strictly clear of slanted east parapet (x: -563..-544, z: 1009..1015)
            LMK.put(gg.matConcreteSlab, box(frame(-553.5, 1012.0, 0), 0, 0, PIH + 0.04, 19.0, 0.12, 6.0), piFid);
          }
        }
      }

      /* ======================================================================
         TIER 5, 6 & 7: PODIUM-INTEGRATED TOWERS + FUNCTIONAL ROOFTOPS + CROWNS
         ====================================================================== */

      /* 5A) Grand Hyatt guest wings, stepped terraces and atrium */
      const [fBaseL, fBaseR] = hyattWingFrames(frame);
      buildHyattTower(ctx, hyattMaterials, ghFid, fBaseL, fBaseR);

      /* 5B) THE PLAZA OFFICE TOWER (w483368939: 46 lantai, 208 m — 1:1 `keraton_1.jpg`, `grand_hyatt_1.jpg`, & `z19_the_plaza_north.jpg`!) */
      if (tpRec) {
        const fTP = frame(-554.0, 1078.5, 0.0);
        const TPW = 48.0, TPD = 31.0, TPM = 196.0, TPT = 208.0;
        // Continuous structural tower core anchored from y = 0 through podium!
        LMK.put(piSkyGlass, box(fTP, 0, 0, 0.0, TPW - 0.6, TPM, TPD - 0.6), tpFid);
        // Prominent silver-aluminum curtain-wall square grid (bold vertical fins + horizontal floor spandrels visible in grand_hyatt_1 & keraton_1!)
        for (const sv of [-1, 1]) {
          for (let u = -22.5; u <= 22.5; u += 3.0) {
            const isMajor = (Math.abs(Math.round(u)) % 6 === 0);
            LMK.put(piSilver, box(fTP, u, sv * (TPD * 0.5 + 0.10), PIH, isMajor ? 0.42 : 0.22, TPT - PIH, isMajor ? 0.58 : 0.38), tpFid);
          }
          for (let y = PIH + 4.0; y <= TPM; y += 4.0) {
            LMK.put(piSilver, box(fTP, 0, sv * (TPD * 0.5 + 0.06), y, TPW + 0.25, 0.32, 0.36), tpFid);
          }
        }
        for (const su of [-1, 1]) {
          for (let v = -13.5; v <= 13.5; v += 3.0) {
            const isMajor = (Math.abs(Math.round(v)) % 6 === 0);
            LMK.put(piSilver, box(fTP, su * (TPW * 0.5 + 0.10), v, PIH, isMajor ? 0.58 : 0.38, TPT - PIH, isMajor ? 0.42 : 0.22), tpFid);
          }
          for (let y = PIH + 4.0; y <= TPM; y += 4.0) {
            LMK.put(piSilver, box(fTP, su * (TPW * 0.5 + 0.06), 0, y, 0.36, 0.32, TPD + 0.25), tpFid);
          }
        }
        // Recessed mechanical transfer louver bands (y = 82, 138, 192 m)
        for (const my of [82, 138, 192]) {
          LMK.put(piDark, box(fTP, 0, 0, my, TPW + 0.35, 3.4, TPD + 0.35), tpFid);
          for (let ly = my + 0.5; ly < my + 3.1; ly += 0.65) {
            LMK.put(piSilver, box(fTP, 0, 0, ly, TPW + 0.55, 0.14, TPD + 0.55), tpFid);
          }
        }
        // Tier 6 & 7: Tall Silver-Framed Crown Parapet Screen (196..208 m) enclosing recessed functional rooftop MEP & BMU!
        const tpCrownRing = [
          fTP.P(-TPW * 0.5, -TPD * 0.5), fTP.P(TPW * 0.5, -TPD * 0.5),
          fTP.P( TPW * 0.5,  TPD * 0.5), fTP.P(-TPW * 0.5,  TPD * 0.5),
        ];
        LMK.put(piRoof,     box(fTP, 0, 0, TPM, TPW - 0.8, 0.45, TPD - 0.8), tpFid);
        LMK.put(piSkyGlass, hollowParapet(tpCrownRing, TPM, TPT, 0.0, 0.85), tpFid);
        LMK.put(piSilver,   hollowParapet(tpCrownRing, TPT - 0.65, TPT + 0.55, 0.22, 1.15), tpFid);
        // Twin louvered cooling-tower chiller yards + elevator overrun bulkhead + BMU track & jib crane + aviation beacons!
        buildLouveredMepYard(LMK, ctx.LK, fTP, { u: -10.5, v: 0, yRoof: TPM + 0.45, w: 18.0, d: 18.5, h: 6.2, nFans: 3, withDucts: true }, { pad: gg.matConcreteSlab, screen: piSilver, dark: piDark, pipe: piTravLight }, tpFid);
        buildLouveredMepYard(LMK, ctx.LK, fTP, { u:  11.0, v: 0, yRoof: TPM + 0.45, w: 15.0, d: 16.5, h: 5.4, nFans: 2, withDucts: true }, { pad: gg.matConcreteSlab, screen: piSilver, dark: piDark, pipe: piTravLight }, tpFid);
        buildBmuAndRoofSafety(LMK, ctx.LK, tpCrownRing, TPM + 0.45, { inset: 2.2, withCrane: true, withBeacons: true, beaconH: 14.5 }, { steel: piSilver, dark: piDark, beacon: piBeaconRed }, tpFid);

        /* VERIFIED 2026 z20 Satellite (step_18_shot_2): Elevated Green-and-White Circular Rooftop Helipad ("H") atop The Plaza crown! */
        {
          const hU = 11.2, hY = TPT + 0.55;
          // 4 structural columns anchored strictly OUTSIDE the east chiller yard (u: 3.4 / 19.0, v: ±8.6)
          for (const su of [-7.8, 7.8]) for (const sv of [-8.6, 8.6]) {
            LMK.put(piSilver, cyl(...fTP.P(hU + su, sv), TPM + 0.45, hY - TPM - 0.45, 0.36, 0.40, 8), tpFid);
          }
          LMK.put(piDark,       box(fTP, hU, 0, hY - 0.38, 17.8, 0.42, 17.8), tpFid);
          LMK.put(piHelipadGrn, box(fTP, hU, 0, hY, 16.6, 0.24, 16.6), tpFid);
          // Safety netting apron frame around all 4 edges
          for (const sv of [-8.8, 8.8]) LMK.put(piSilver, box(fTP, hU, sv, hY - 0.08, 18.4, 0.12, 0.95), tpFid);
          for (const su of [-8.8, 8.8]) LMK.put(piSilver, box(fTP, hU + su, 0, hY - 0.08, 0.95, 0.12, 18.4), tpFid);
          // Crisp white circular landing ring (16 segments) + bold white H + night green perimeter lights
          const rHeli = 6.2;
          for (let s = 0; s < 16; s++) {
            const a0 = (s / 16) * Math.PI * 2, a1 = ((s + 1) / 16) * Math.PI * 2, am = (a0 + a1) * 0.5;
            const segL = 2 * rHeli * Math.sin(Math.PI / 16) + 0.14;
            const [px, pz] = fTP.P(hU + Math.cos(am) * rHeli, Math.sin(am) * rHeli);
            LMK.put(piTravLight, box(frame(px, pz, am + Math.PI * 0.5), 0, 0, hY + 0.24, segL, 0.06, 0.52), tpFid);
          }
          // Bold white H marking in center
          LMK.put(piTravLight, box(fTP, hU - 1.85, 0, hY + 0.25, 0.72, 0.06, 5.4), tpFid);
          LMK.put(piTravLight, box(fTP, hU + 1.85, 0, hY + 0.25, 0.72, 0.06, 5.4), tpFid);
          LMK.put(piTravLight, box(fTP, hU,        0, hY + 0.25, 3.80, 0.06, 0.72), tpFid);
          // Corner perimeter night beacon lamps
          for (const su of [-7.6, 7.6]) for (const sv of [-7.6, 7.6]) {
            LMK.put(piCoolGlow, cyl(...fTP.P(hU + su, sv), hY + 0.24, 0.34, 0.20, 0.20, 8), tpFid);
          }
        }

        // Crisp white illuminated 3D `ThePlaza` signage top-left of North & East crown (1:1 keraton_1.jpg!)
        const [tpNx, tpNz] = fTP.P(-10.5, -TPD * 0.5 - 0.35);
        put3DText(LMK, pi3dWhite, 'ThePlaza', tpNx, TPT - 4.2, tpNz, 0, -1, 3.15, 0.46, tpFid, 0.10, 0.30);
        const [tpEx, tpEz] = fTP.P(TPW * 0.5 + 0.35, -4.5);
        put3DText(LMK, pi3dWhite, 'ThePlaza', tpEx, TPT - 4.2, tpEz, 1, 0, 2.85, 0.44, tpFid, 0.10, 0.30);

        // Ground-Level Integrated 2-Story Honed Travertine Louis Vuitton Flagship Pavilion on Jl. M.H. Thamrin (`grand_hyatt_1.jpg` & `plaza_indonesia_1.jpg` 1:1!)
        LMK.put(piTravLight, box(fTP, TPW * 0.5 + 2.4, 2.0, -0.15, 5.6, 15.2, 17.6), piFid);
        LMK.put(piDark,      box(fTP, TPW * 0.5 + 4.95, 2.0, 0.4, 0.55, 10.2, 15.4), piFid);
        LMK.put(piShop,      box(fTP, TPW * 0.5 + 5.05, 2.0, 0.6, 0.25, 9.6, 14.8), piFid);
        for (let dv = -6.0; dv <= 6.0; dv += 3.0) {
          LMK.put(piChamp, box(fTP, TPW * 0.5 + 5.16, 2.0 + dv, 0.5, 0.24, 10.0, 0.30), piFid);
        }
        // Clean honed travertine upper sign fascia band (y = 10.5..15.0 m, zero mullion clutter behind letters!)
        LMK.put(piTravLight, box(fTP, TPW * 0.5 + 5.06, 2.0, 10.55, 0.62, 4.45, 17.6), piFid);
        LMK.put(piGlow,      box(fTP, TPW * 0.5 + 5.36, 2.0, 14.85, 0.28, 0.22, 17.2), piFid);
        // Signature square black LV monogram badge on left bay + cleanly spaced 3D brass LOUIS VUITTON on right bay (zero overlap!)
        LMK.put(piDark, box(fTP, TPW * 0.5 + 5.32, -5.2, 11.4, 0.24, 2.5, 2.5), piFid);
        const [lvBdgX, lvBdgZ] = fTP.P(TPW * 0.5 + 5.48, -5.2);
        put3DText(LMK, pi3dWhite, 'LV', lvBdgX, 12.65, lvBdgZ, 1, 0, 1.35, 0.18, piFid, 0.08, 0.12);
        const [lvX, lvZ] = fTP.P(TPW * 0.5 + 5.44, 3.6);
        put3DText(LMK, pi3dGold, 'LOUIS VUITTON', lvX, 12.55, lvZ, 1, 0, 0.84, 0.22, piFid, 0.12, 0.20);

        if (tpFid >= 0) Object.assign(FT[tpFid], { top: TPT + 10, hTxt: '208 m (46 lantai)', hSrc: 'The Plaza Office Tower: menara kaca biru-baja bergrid aluminium perak 46 lantai, mahkota layar mekanikal + chiller yard + BMU, 3D ThePlaza, & flagship Louis Vuitton Jl. M.H. Thamrin.', note: 'Rekonstruksi penuh 7-tier The Plaza Office Tower + Louis Vuitton Flagship.' });
      }

      /* 5C) KERATON AT THE PLAZA (w120691324: 48 lantai, 226 m — 1:1 `keraton_1.jpg`, `grand_hyatt_1.jpg`, & `z19_keraton_tennis.jpg`!)
             Slender dark bronze-stone tower (38 x 30 m) + stepped west lower shoulder wing (148 m) + signature illuminated
             warm-gold L-corner horizontal ribs every 5 floors + ICONIC cantilevered open steel pergola/trellis crown! */
      if (krRec) {
        const fKR = frame(-640.0, 1015.0, 0.0); // Registered cleanly inside NE half of w120691324 so SW half hosts 2 tennis courts!
        const KRW = 38.0, KRD = 30.0, KRM = 216.0, KRT = 226.0;
        // (1) Main slender residential/hotel tower shaft anchored continuously from y = 0 through podium
        LMK.put(piKerGlass, box(fKR, 0, 0, 0.0, KRW - 1.2, KRM, KRD - 1.2), krFid);
        // Strong articulated vertical bronze-stone piers & recessed floor spandrel bands (`keraton_1.jpg` & `grand_hyatt_1.jpg`!)
        for (const sv of [-1, 1]) {
          for (let u = -18.5; u <= 18.5; u += 4.625) {
            const isCorner = Math.abs(u) > 16.0;
            LMK.put(piKeratonBrz, box(fKR, u, sv * (KRD * 0.5 - 0.15), PIH, isCorner ? 2.4 : 1.15, KRM - PIH + 1.0, 1.25), krFid);
          }
          for (let y = PIH + 3.6; y <= KRM; y += 3.6) {
            LMK.put(piKeratonBrz, box(fKR, 0, sv * (KRD * 0.5 - 0.25), y, KRW + 0.1, 0.68, 0.85), krFid);
          }
        }
        for (const su of [-1, 1]) {
          for (let v = -14.5; v <= 14.5; v += 4.833) {
            const isCorner = Math.abs(v) > 12.0;
            LMK.put(piKeratonBrz, box(fKR, su * (KRW * 0.5 - 0.15), v, PIH, 1.25, KRM - PIH + 1.0, isCorner ? 2.4 : 1.15), krFid);
          }
          for (let y = PIH + 3.6; y <= KRM; y += 3.6) {
            LMK.put(piKeratonBrz, box(fKR, su * (KRW * 0.5 - 0.25), 0, y, 0.85, 0.68, KRD + 0.1), krFid);
          }
        }
        // Signature warm-gold illuminated horizontal L-corner accent ribs wrapping every 5 floors (`keraton_1.jpg` 1:1!)
        for (let y = PIH + 18.0; y < KRM - 8.0; y += 18.0) {
          for (const su of [-1, 1]) for (const sv of [-1, 1]) {
            LMK.put(piGlow, box(fKR, su * (KRW * 0.5 - 4.2), sv * (KRD * 0.5 + 0.42), y, 9.2, 0.34, 0.34), krFid);
            LMK.put(piGlow, box(fKR, su * (KRW * 0.5 + 0.42), sv * (KRD * 0.5 - 3.6), y, 0.34, 0.34, 8.0), krFid);
          }
        }

        // (2) Stepped West Lower Shoulder Wing (y = 0..148 m, verified in `keraton_1.jpg` right & `z19_keraton_tennis.jpg`!)
        const fKRW = frame(-666.5, 1016.0, 0.0);
        const SHW = 16.0, SHD = 23.0, SHH = 148.0;
        LMK.put(piKerGlass, box(fKRW, 0, 0, 0.0, SHW - 1.0, SHH, SHD - 1.0), krFid);
        for (const sv of [-1, 1]) {
          for (let u = -7.2; u <= 7.2; u += 4.8) LMK.put(piKeratonBrz, box(fKRW, u, sv * (SHD * 0.5 - 0.1), PIH, 1.1, SHH - PIH + 0.6, 1.0), krFid);
          for (let y = PIH + 3.6; y <= SHH; y += 3.6) LMK.put(piKeratonBrz, box(fKRW, 0, sv * (SHD * 0.5 - 0.2), y, SHW, 0.65, 0.75), krFid);
        }
        for (let v = -10.5; v <= 10.5; v += 5.25) LMK.put(piKeratonBrz, box(fKRW, -SHW * 0.5 + 0.1, v, PIH, 1.0, SHH - PIH + 0.6, 1.1), krFid);
        const shRing = [fKRW.P(-SHW * 0.5, -SHD * 0.5), fKRW.P(SHW * 0.5, -SHD * 0.5), fKRW.P(SHW * 0.5, SHD * 0.5), fKRW.P(-SHW * 0.5, SHD * 0.5)];
        LMK.put(piRoof,       box(fKRW, 0, 0, SHH, SHW - 0.6, 0.35, SHD - 0.6), krFid);
        LMK.put(piKeratonBrz, hollowParapet(shRing, SHH, SHH + 1.5, 0.15, 0.75), krFid);
        buildLouveredMepYard(LMK, ctx.LK, fKRW, { u: 0, v: 0, yRoof: SHH + 0.30, w: 10.5, d: 14.0, h: 3.0, nFans: 2, withDucts: false }, { pad: gg.matConcreteSlab, screen: piChamp, dark: piDark, pipe: piSilver }, krFid);

        // (3) Tier 6 & 7: Recessed Louvered MEP Attic + ICONIC Cantilevered Open Steel Pergola / Trellis Crown (`keraton_1.jpg` & `z19_keraton_tennis.jpg` 1:1!)
        const krRing = [fKR.P(-KRW * 0.5, -KRD * 0.5), fKR.P(KRW * 0.5, -KRD * 0.5), fKR.P(KRW * 0.5, KRD * 0.5), fKR.P(-KRW * 0.5, KRD * 0.5)];
        LMK.put(piKeratonBrz, hollowParapet(krRing, KRM, KRM + 2.2, 0.25, 1.05), krFid);
        LMK.put(piRoof,       box(fKR, 0, 0, KRM, KRW - 1.2, 0.40, KRD - 1.2), krFid);
        // Recessed mechanical core tucked beneath open pergola trellis
        buildLouveredMepYard(LMK, ctx.LK, fKR, { u: 0, v: 0, yRoof: KRM + 0.35, w: 22.0, d: 16.0, h: 4.8, nFans: 3, withDucts: true }, { pad: gg.matConcreteSlab, screen: piKeratonBrz, dark: piDark, pipe: piSilver }, krFid);
        // Signature white/champagne cantilevered twin-bay open steel pergola crown hovering cleanly on perimeter columns!
        buildOpenPergolaCrown(LMK, ctx.LK, fKR, {
          u: 0, v: 0, yDeck: KRM + 1.8, w: KRW - 2.2, d: KRD - 2.2,
          colH: 6.8, overhang: 3.1, bays: 2, louverStep: 1.55,
        }, { frame: piTravLight, fin: piChamp, glow: piGlow }, krFid);
        // Aviation warning beacons on crown corners
        for (const su of [-1, 1]) for (const sv of [-1, 1]) {
          const [bx, bz] = fKR.P(su * (KRW * 0.5 + 1.4), sv * (KRD * 0.5 + 1.4));
          LMK.put(piSilver, cyl(bx, bz, KRT + 1.4, 2.8, 0.055, 0.08, 6), krFid);
          LMK.put(piBeaconRed, new THREE.SphereGeometry(0.20, 8, 6).translate(bx, KRT + 4.30, bz), krFid);
        }
        // Centered glowing gold 3D serif `KERATON` signage right beneath crown trellis on North, East & South faces (`keraton_1.jpg` & `grand_hyatt_1.jpg`!)
        const [krNx, krNz] = fKR.P(0, -KRD * 0.5 - 0.28);
        put3DText(LMK, pi3dGold, 'KERATON', krNx, KRM - 3.6, krNz, 0, -1, 2.75, 0.46, krFid, 0.16, 0.34);
        const [krSx, krSz] = fKR.P(0,  KRD * 0.5 + 0.28);
        put3DText(LMK, pi3dGold, 'KERATON', krSx, KRM - 3.6, krSz, 0,  1, 2.75, 0.46, krFid, 0.16, 0.34);
        const [krEx, krEz] = fKR.P( KRW * 0.5 + 0.28, 0);
        put3DText(LMK, pi3dGold, 'KERATON', krEx, KRM - 3.6, krEz, 1,  0, 2.75, 0.46, krFid, 0.16, 0.34);

        if (krFid >= 0) Object.assign(FT[krFid], { top: KRT + 10, hTxt: '226 m (48 lantai)', hSrc: 'Keraton at The Plaza: menara residensial & hotel mewah ramping 48 lantai berbatu perunggu-hangat, sayap bahu barat 148 m, pita lampu sudut emas, & mahkota pergola kisi kantilever ikonik + 3D KERATON.', note: 'Rekonstruksi penuh 7-tier Keraton at The Plaza.' });
      }

      /* ---- Framing Perimeter Royal Palms & Ketapang Trees (strictly road & building clearance validated!) ---- */
      {
        const locOcc = [], locRd = [];
        if (Array.isArray(OCC)) {
          for (let i = 0; i < OCC.length; i++) {
            const rg = OCC[i]; if (!rg || rg.length < 3) continue;
            let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
            for (let k = 0; k < rg.length; k++) { const p = rg[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
            if (x1 >= -740 && x0 <= -500 && z1 >= 970 && z0 <= 1220) locOcc.push([rg, x0, x1, z0, z1]);
          }
        }
        if (Array.isArray(ROADS)) {
          for (let i = 0; i < ROADS.length; i++) {
            const rd = ROADS[i]; const pts = rd?.pl?.p || rd?.pts;
            if (!pts || pts.length < 2) continue;
            let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
            for (let k = 0; k < pts.length; k++) { const p = pts[k]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
            if (x1 >= -740 && x0 <= -500 && z1 >= 970 && z0 <= 1220) locRd.push([pts, (rd.r?.w || 6) * 0.5, x0, x1, z0, z1]);
          }
        }
        const dS2 = (px, pz, ax, az, bx, bz) => {
          const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
          let t = ((px - ax) * dx + (pz - az) * dz) / l2;
          if (t < 0) t = 0; else if (t > 1) t = 1;
          const ex = ax + dx * t - px, ez = az + dz * t - pz;
          return ex * ex + ez * ez;
        };
        const okPiTree = (x, z, bPad = 1.4, rPad = 1.7) => {
          if (Math.hypot(x + 492, z - 1256) < 74) return false;
          const b2 = bPad * bPad;
          for (let i = 0; i < locOcc.length; i++) {
            const b = locOcc[i];
            if (x < b[1] - bPad || x > b[2] + bPad || z < b[3] - bPad || z > b[4] + bPad) continue;
            if (inRing(x, z, b[0])) return false;
            for (let k = 0; k < b[0].length; k++) {
              const p1 = b[0][k], p2 = b[0][(k + 1) % b[0].length];
              if (dS2(x, z, p1[0], p1[1], p2[0], p2[1]) < b2) return false;
            }
          }
          for (let i = 0; i < locRd.length; i++) {
            const rd = locRd[i], hw = rd[1] + rPad;
            if (x < rd[2] - hw || x > rd[3] + hw || z < rd[4] - hw || z > rd[5] + hw) continue;
            const hw2 = hw * hw, pts = rd[0];
            for (let k = 0; k < pts.length - 1; k++) {
              if (dS2(x, z, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]) < hw2) return false;
            }
          }
          return true;
        };
        const piFramingTrees = [
          // The SE and arrival deck palms live on their own planter datums.
          [-524.3,1009,3,1.04],[-524,1019,3,1],[-524,1099,3,1.06],[-524,1107,3,1.03],
          // South Saleh Ishak landscaped border & West Kebon Kacang screening grove
          [-622.0, 1184.0, 3, 1.02], [-648.0, 1182.0, 7, 0.95], [-674.0, 1179.0, 11, 0.96], [-696.0, 1175.0, 3, 1.04],
          [-721.5, 1138.0, 11, 0.98], [-722.0, 1118.0, 7, 1.00], [-721.0, 1096.0, 11, 0.96],
        ];
        for (const [tx, tz, sp, scT] of piFramingTrees) {
          if (okPiTree(tx, tz, 1.2, 1.5)) {
            ctx.state.EXTRA_TREES.push([tx, tz, sp, scT, 1.5, 2]);
            window.__EXTRA_SHRUBS.push([tx + 0.9, 0.24, tz - 0.7, tx * 0.2, 1.32, 0.85, 1.25, 0.15, 0.48, 0.18]);
          }
        }
      }

      window.__PI_VTRONS = vtronsPI;
      if (piFid >= 0) Object.assign(FT[piFid], { top: PIH + 10, hTxt: '27.5 m (Mal 6 lt) · Grand Hyatt 125 m · The Plaza 208 m · Keraton 226 m', hSrc: 'Kompleks Plaza Indonesia (Rekonstruksi dari peta dan foto 2025, dimensi perkiraan): pelataran Bundaran HI melengkung, kolam refleksi, valet Saleh Ishak, Club Olympus (kolam laguna organik, 3 paviliun Bali, 2 lapangan tenis berpagar), & 3 menara terintegrasi.', note: 'Rekonstruksi 7-tier penuh Kompleks Plaza Indonesia, Grand Hyatt Jakarta, The Plaza Office Tower, & Keraton at The Plaza.' });
    }
  }

  /* Koridor Timur Bundaran HI (Wisma Nusantara, Pullman, Mandarin Oriental, Kempinski, Thamrin Nine)
     kini dibangun penuh 1:1 foto 2024-2025 + logo resmi di `src/world/landmarks/thamrin-nine-hi.js`! */
}
