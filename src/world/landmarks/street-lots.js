import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STREET_LOTS } from '../../data/street-lots.js';
import { civicKit } from './civic-kit.js';
import { streetKit } from './grogol-campus.js';
import { mkOfficialLogoMat } from './official-logos.js';
import { mk3DChannelMat } from './text-3d.js';
import { createMinimarketKit } from './minimarket-kit.js';

export const lotSeed = id => { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 9973; };
/* Store footprint inside its lot, in lot coordinates (v grows towards the street) */
export function lotLayout(l) {
  const deep = l.d >= 12, sd = deep ? Math.min(13, Math.max(6.5, l.d * 0.52)) : l.d - 0.3, sw = Math.max(4, l.kind === 'warteg' ? Math.min(10, l.w - 0.8) : l.w > 18 ? Math.min(20, l.w * 0.72) : l.w - 0.8);
  const back = -l.d / 2 + 0.2, su = l.w - sw > 3 ? -(l.w - sw) / 2 + 0.4 : 0;
  return { sw, sd, su, sv: back + sd / 2, front: back + sd, edge: l.d / 2, yard: l.d / 2 - back - sd };
}

/* Flower bed in a stone trough, shared by the street lots and the SCBD planting */
export function flowerKit(ctx) {
  const { LMK, box, stoneLM } = ctx, K = civicKit(ctx), petals = [0xd9477f, 0xe8b32e, 0xd8582c, 0xe9e2da, 0x8a4fb0, 0xc22f3c].map((c, i) => K.solid(c, 'slPetal' + i, 0.75));
  const leaf = K.solid(0x3d7a2f, 'slLeaf', 0.9);
  const bed = (fr, u, v, y, l, w, seed = 0, trough = true) => {
    if (trough) { LMK.put(stoneLM, box(fr, u, v, y - 0.35, l, 0.75, w), -1); LMK.put(K.soil, box(fr, u, v, y + 0.1, l - 0.16, 0.32, w - 0.16), -1); } else LMK.put(K.soil, box(fr, u, v, y - 0.3, l, 0.36, w), -1);
    const y0 = y + (trough ? 0.42 : 0.06), n = Math.max(2, Math.round(l / 0.62)), rows = Math.max(1, Math.round(w / 0.65));
    for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) {
      const h = Math.abs(Math.sin(seed * 7.1 + i * 12.99 + j * 78.2) * 43758.5) % 1, [x, z] = fr.P(u - l / 2 + (i + 0.5) * l / n + (h - 0.5) * 0.2, v - w / 2 + (j + 0.5) * w / rows);
      const m = petals[(seed + Math.floor(i / 4) + j) % 6], r = 0.17 + h * 0.1;
      LMK.put(leaf, new THREE.OctahedronGeometry(r + 0.08, 0).scale(1, 0.8, 1).translate(x, y0 + 0.1, z), -1);
      LMK.put(m, new THREE.OctahedronGeometry(r, 0).translate(x, y0 + 0.28 + h * 0.12, z), -1);
    }
  };
  const pot = (x, z, y, i) => { LMK.put(K.brick, ctx.cyl(x, z, y, 0.5, 0.24, 0.34, 8), -1); LMK.put(leaf, new THREE.IcosahedronGeometry(0.42, 0).translate(x, y + 0.75, z), -1); LMK.put(petals[i % 6], new THREE.OctahedronGeometry(0.24, 0).translate(x, y + 1.1, z), -1); };
  return { bed, pot, leaf, petals };
}

/* Minangkabau saddle roof: the ridge sweeps up to a horn at each end */
export function gonjong(fr, u0, u1, v0, v1, y, rise, horn) {
  const N = 14, tri = [], P = (u, v, h) => { const [x, z] = fr.P(u, v); return [x, h, z]; }, vm = (v0 + v1) / 2;
  const row = i => { const t = i / N * 2 - 1, u = (u0 + u1) / 2 + t * (u1 - u0) / 2 * (1 + 0.06 * t * t), up = t * t; return [P(u, v0, y + up * horn * 0.16), P(u, vm, y + rise + Math.pow(Math.abs(t), 2.6) * horn), P(u, v1, y + up * horn * 0.16)]; };
  const quad = (a, b, c, d) => tri.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < N; i++) {
    const a = row(i), b = row(i + 1);
    quad(a[0], a[1], b[1], b[0]); quad(a[1], a[2], b[2], b[1]);
    quad(a[0], b[0], b[1], a[1]); quad(a[1], b[1], b[2], a[2]);
  }
  for (const i of [0, N]) { const a = row(i); tri.push(...a[0], ...a[1], ...a[2], ...a[0], ...a[2], ...a[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); g.computeVertexNormals(); return g;
}

export function initStreetLots(ctx) {
  const { LMK, box, cyl, lampLM, patch, rep, scene, stoneLM } = ctx;
  const K = civicKit(ctx), { asph, brick, car, cream, deck, glass, hedge, iron, outFrame, pave, solid, text, white } = K, { moto } = streetKit(ctx), { bed, pot } = flowerKit(ctx);
  const red = solid(0xc8222b, 'slRed', 0.45), blue = solid(0x0d5bb0, 'slBlue', 0.45), yellow = solid(0xf0b90f, 'slYellow', 0.5), black = solid(0x202225, 'slBlack', 0.55), timber = solid(0x8d5f38, 'slTimber', 0.7), green = solid(0x1f6b45, 'slGreen', 0.6), orange = solid(0xe06a1c, 'slOrange', 0.5);
  const tin = solid(0x8b9196, 'slTin', 0.5, 0.35), maroonRoof = solid(0x6a2a22, 'slGonjong', 0.7), gold = solid(0xd6a52e, 'slGold', 0.4, 0.4), tile = solid(0xb7d0c4, 'slTile', 0.35), kerbW = solid(0xe2e0d8, 'slKerbW', 0.7), concrete = solid(0xa9a7a0, 'slConcrete', 0.85);
  const ch = (key, hex, glow) => mk3DChannelMat(patch, rep, key, hex, glow);
  const tWhite = ch('slW', 0xf4f2ec), tGold = ch('slG', 0xf0c23c, 'vec3(1.3, 0.95, 0.35)'), tGreen = ch('slGr', 0x0f5a38, 'vec3(0.2, 0.7, 0.4)'), tOrange = ch('slO', 0xf07a1c, 'vec3(1.4, 0.7, 0.2)'), tRed = ch('slR', 0xd42a2a, 'vec3(1.4, 0.3, 0.25)');
  const bg = { 'kopi-kenangan': '#ffffff', 'janji-jiwa': '#ffffff' };
  const planes = new Map();
  /* Logo faces are gathered per brand and merged into one mesh each */
  const face = (brand, fr, u, v, y, w, h, yaw = 0) => {
    const [x, z] = fr.P(u, v), g = new THREE.PlaneGeometry(w, h).rotateY(yaw + fr.ry).translate(x, y, z);
    const k = brand + (w / h > 2.4 ? '|wide' : '|'); (planes.get(k) || planes.set(k, []).get(k)).push(g);
  };

  /* Lit roadside pole sign with the brand on both faces */
  const pole = (fr, u, v, brand, name, body, letters) => {
    for (const s of [-0.5, 0.5]) LMK.put(tin, box(fr, u + s, v, -0.15, 0.22, 5.5, 0.22), -1);
    LMK.put(body, box(fr, u, v, 5.2, 2.7, 2.3, 0.5), -1); LMK.put(lampLM, box(fr, u, v, 5.05, 2.4, 0.1, 0.36), -1); LMK.put(stoneLM, box(fr, u, v, -0.15, 1.9, 0.6, 0.7), -1);
    if (brand) { face(brand, fr, u, v + 0.28, 6.4, 2.4, 1.6); face(brand, fr, u, v - 0.28, 6.4, 2.4, 1.6, Math.PI); }
    else { text(letters, name, fr, u, v + 0.25, 6.05, 0.4, -1, 0.1); text(letters, name, backOf(fr, u, v), 0, 0.25, 6.05, 0.4, -1, 0.1); }
  };
  const backOf = (fr, u, v) => outFrame(...fr.P(u, v), -fr.v[0], -fr.v[1]);

  /* Flat-roofed shop: solid sides and back, recessed glazed front */
  const shop = (fr, L, H, wall, fid, trim = tin) => {
    const { sw, sd, su, sv, front } = L, put = (m, g) => LMK.put(m, g, fid);
    put(stoneLM, box(fr, su, sv, -0.15, sw, 0.47, sd)); put(wall, box(fr, su, front - sd + 0.15, 0.3, sw, H - 0.3, 0.3));
    for (const s of [-1, 1]) put(wall, box(fr, su + s * (sw / 2 - 0.15), sv, 0.3, 0.3, H - 0.3, sd));
    put(glass, box(fr, su, sv, 0.32, sw - 0.6, H - 1, sd - 1.3)); put(deck, box(fr, su, sv, H - 0.35, sw - 0.5, 0.35, sd - 0.5));
    put(wall, box(fr, su, front - 0.15, H - 1, sw, 1, 0.3));
    const n = Math.max(3, Math.round(sw / 2));
    for (let i = 0; i <= n; i++) put(trim, box(fr, su - sw / 2 + 0.3 + i * (sw - 0.6) / n, front - 0.6, 0.3, 0.1, H - 1.2, 0.14));
    put(trim, box(fr, su, front - 0.58, 2.5, sw - 0.6, 0.1, 0.14));
    for (const [u, v, l, w] of [[su, front - 0.1, sw, 0.2], [su, front - sd + 0.1, sw, 0.2], [su - sw / 2 + 0.1, sv, 0.2, sd], [su + sw / 2 - 0.1, sv, 0.2, sd]]) put(wall, box(fr, u, v, H, l, 0.55, w));
    for (let i = 0; i < Math.min(3, Math.floor(sw / 4)); i++) { const u = su - sw * 0.3 + i * 2.1; put(cream, box(fr, u, sv - sd * 0.22, H, 1.3, 0.85, 0.7)); put(iron, cyl(...fr.P(u, sv - sd * 0.22), H + 0.85, 0.05, 0.3, 0.3, 10)); }
    const tank = fr.P(su + sw / 2 - 1.5, sv - sd / 2 + 1.6); if (sw > 7) { put(tin, box(fr, su + sw / 2 - 1.5, sv - sd / 2 + 1.6, H, 1.3, 0.7, 1.3)); put(orange, cyl(...tank, H + 0.7, 1.35, 0.6, 0.6, 12)); }
    return put;
  };
  const umbrella = (fr, u, v, m) => {
    const [x, z] = fr.P(u, v); LMK.put(iron, cyl(x, z, 0.2, 2.3, 0.04, 0.04, 6), -1); LMK.put(m, new THREE.ConeGeometry(1.35, 0.5, 8).translate(x, 2.65, z), -1); LMK.put(timber, cyl(x, z, 0.85, 0.06, 0.5, 0.5, 12), -1);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.6; LMK.put(black, box(fr, u + Math.cos(a) * 0.95, v + Math.sin(a) * 0.95, 0.2, 0.4, 0.45, 0.4), -1); }
  };
  const stringLights = (fr, u0, u1, v, y) => { LMK.put(iron, box(fr, (u0 + u1) / 2, v, y, u1 - u0, 0.025, 0.025), -1); for (let u = u0 + 0.4; u < u1; u += 0.8) { const [x, z] = fr.P(u, v); LMK.put(lampLM, new THREE.OctahedronGeometry(0.09, 0).translate(x, y - 0.12, z), -1); } };

  /* Paved yard, kerbed driveway, bays, vehicles and planting */
  const yard = (l, fr, L, seed, { cars = 2, bikes = 4, kerb = true } = {}) => {
    const { edge, front, yard: yd } = L, put = (m, g) => LMK.put(m, g, -1), dw = Math.min(5, l.w * 0.4);
    put(pave, box(fr, 0, 0, -0.15, l.w, 0.36, l.d));
    if (yd < 3) { for (const s of [-1, 1]) pot(...fr.P(L.su + s * (L.sw / 2 - 0.5), front + 0.5), 0.21, seed); return; }
    put(asph, box(fr, 0, (front + edge) / 2 + 0.2, -0.15, l.w - 1.4, 0.38, yd - 1.6));
    const bays = Math.floor((l.w - 3) / 2.6);
    for (let i = 0; i <= bays; i++) put(kerbW, box(fr, -l.w / 2 + 1.5 + i * 2.6, front + 1.2 + Math.min(4.4, yd - 1.8) / 2, 0.05, 0.1, 0.205, Math.min(4.4, yd - 1.8)));
    const motoDepth = bikes && yd > 3.4 ? 3.6 : 0;
    if (yd >= 7 + motoDepth) for (let i = 0, parked = 0; i < bays && parked < cars; i++) {
      const u = -l.w / 2 + 2.8 + ((i + seed) % bays) * 2.6;
      if (Math.abs(u - L.su) < 2.6 || Math.abs(u - l.w * 0.14) < dw / 2 + 1.3) continue;
      car(...fr.P(u, front + 3.8), Math.atan2(fr.v[1], fr.v[0]), 0.23, seed + i);
      parked++;
    }
    if (yd > 8) for (const s of [-1, 1]) bed(fr, s * (l.w / 2 - 0.65), front + yd * 0.55, 0.22, 0.8, yd * 0.45, seed + 2, false);
    const mu = Math.min(L.su + L.sw / 2 - bikes * 0.85, l.w / 2 - bikes * 0.85 - 0.4); if (yd > 3.4 && bikes) moto(...fr.P(mu, front + (yd > 6.2 ? yd - 2.2 : 1.9)), fr.a, bikes);
    if (kerb) for (let u = -l.w / 2 + 0.5; u < l.w / 2; u += 1) if (Math.abs(u - l.w * 0.14) > dw / 2 + 0.4) put(Math.round(u) % 2 ? kerbW : black, box(fr, u, edge - 0.15, -0.15, 0.96, 0.6, 0.25));
    const bl = l.w * 0.64 - dw / 2 - 0.6; if (bl > 1.4) bed(fr, -l.w / 2 + 0.3 + bl / 2, edge - 0.85, 0.22, bl, 0.9, seed);
    for (const s of [-1, 1]) { put(white, box(fr, s * (l.w / 2 - 0.1), -0.1, -0.15, 0.18, 1.5, l.d - 1)); }
  };

  const minimarket = createMinimarketKit(ctx, K, { shop, yard, umbrella, stringLights, tin });
  const build = {
    mini(l, fr, L, seed, fid) { minimarket(l, fr, L, seed, fid); },
    cafe(l, fr, L, seed, fid) {
      const { su, sw, front, sv, sd } = L, kind = { 'kopi-kenangan': 2, 'janji-jiwa': 0, fore: 1, tomoro: 0 }[l.brand] ?? seed % 4;
      const wall = [black, white, brick, concrete][kind], H = kind === 2 ? 5.4 : 4.8, put = shop(fr, L, H, wall, fid, kind === 1 ? timber : black);
      if (kind === 1) { /* glazed gable hall */
        put(timber, K.upright(fr, [[su - sw / 2 - 0.4, H], [su, H + sw * 0.24], [su + sw / 2 + 0.4, H], [su + sw / 2, H - 0.25], [su, H + sw * 0.24 - 0.4], [su - sw / 2, H - 0.25]], sd + 1.2, front - sd));
        put(glass, K.upright(fr, [[su - sw / 2 + 0.5, H], [su, H + sw * 0.24 - 0.5], [su + sw / 2 - 0.5, H]], 0.1, front - 0.2));
      } else if (kind === 2) { /* brick arches */
        for (let i = 0; i < 3; i++) { const u = su + (i - 1) * sw / 3.2, [x, z] = fr.P(u, front + 0.02); put(black, new THREE.TorusGeometry(Math.min(1.3, sw / 8), 0.12, 5, 14, Math.PI).rotateY(fr.ry).translate(x, 2.6, z)); }
      } else for (let u = su - sw / 2 + 0.25; u < su + sw / 2; u += 0.42) put(timber, box(fr, u, front + 0.08, H - 1.5, 0.16, 2, 0.12));
      const aw = { fore: green, tomoro: orange }[l.brand] || (seed % 2 ? black : timber); put(aw, box(fr, su, front + 0.8, 2.95, sw * 0.9, 0.14, 1.7)); put(lampLM, box(fr, su, front + 0.8, 2.9, sw * 0.7, 0.05, 0.3));
      const y = H - 0.85;
      if (bg[l.brand]) { put(black, box(fr, su, front + 0.15, y - 0.2, 3.2, 1.6, 0.34)); face(l.brand, fr, su, front + 0.34, y + 0.6, 2.1, 1.4); }
      else { const [t, m] = { fore: ['fore coffee', tGreen], tomoro: ['TOMORO COFFEE', tOrange] }[l.brand] || [['KEDAI KOPI', 'RUANG SEDUH', 'KOPI TEMAN', 'TERAS KOPI'][seed % 4], tWhite]; const h = Math.min(0.62, sw / t.length * 0.95); put(l.brand === 'fore' ? white : black, box(fr, su, front + 0.1, y - 0.15, sw * 0.94, 1.1, 0.26)); text(m, t, fr, su, front + 0.22, y + 0.1, h, fid, 0.12); }
      yard(l, fr, L, seed, { cars: 1, bikes: 4 });
      if (L.yard > 4) { put(timber, box(fr, su, front + 1.6, -0.1, sw * 0.94, 0.42, 3)); for (let i = 0; i < Math.floor(sw / 4); i++) umbrella(fr, su - sw / 2 + 2 + i * 3.6, front + 1.9, [cream, black, orange, white][(seed + i) % 4]); stringLights(fr, su - sw / 2, su + sw / 2, front + 3.1, 3.2); for (const s of [-1, 1]) { put(iron, cyl(...fr.P(su + s * sw / 2, front + 3.1), 0.2, 3.1, 0.05, 0.05, 6)); bed(fr, su + s * (sw / 2 + 0.1), front + 1.6, 0.4, 0.8, 2.6, seed + 1); } }
      if (L.yard >= 3) pole(fr, l.w / 2 - 1.8, L.edge - 1, bg[l.brand] ? l.brand : '', { fore: 'FORE', tomoro: 'TOMORO' }[l.brand] || 'KOPI', l.brand === 'fore' ? white : black, { fore: tGreen, tomoro: tOrange }[l.brand] || tWhite);
    },
    padang(l, fr, L, seed, fid) {
      const { su, sw, front, sv, sd } = L, H = 4.4, put = shop(fr, L, H, seed % 2 ? cream : white, fid, maroonRoof);
      put(maroonRoof, box(fr, su, sv, H, sw + 0.8, 0.4, sd + 0.8)); put(maroonRoof, gonjong(fr, su - sw / 2 - 0.3, su + sw / 2 + 0.3, front - sd, front + 0.8, H + 0.4, 2.2, 3));
      for (const s of [-1, 1]) { const [x, z] = fr.P(su + s * (sw / 2 + 0.3) * 1.06, front - sd / 2 + 0.4); put(gold, new THREE.ConeGeometry(0.14, 1.1, 8).translate(x, H + 6.1, z)); put(red, box(fr, su + s * (sw / 2 - 0.2), front + 0.35, 0.2, 0.4, H - 0.2, 0.4)); }
      for (let i = 0; i < 8; i++) put([red, gold, black][i % 3], box(fr, su - sw / 2 + (i + 0.5) * sw / 8, front + 0.06, H - 1.05, sw / 8, 0.28, 0.12));
      const bw = Math.min(3.4, sw * 0.4), bu = su - sw / 2 + bw / 2 + 0.5; put(white, box(fr, bu, front + 0.1, 0.3, bw, 0.7, 0.9)); put(glass, box(fr, bu, front + 0.1, 1, bw, 1.6, 0.9));
      for (let j = 0; j < 4; j++) for (let i = 0; i < Math.floor(bw / 0.42); i++) put([white, red, gold, orange][(i + j) % 4], cyl(...fr.P(bu - bw / 2 + 0.3 + i * 0.42, front + 0.58), 1.05 + j * 0.38, 0.1, 0.17, 0.11, 8));
      const name = /sederhana/i.test(l.n) ? 'SEDERHANA' : /surya/i.test(l.n) ? 'SURYA' : 'MASAKAN PADANG', h = Math.min(0.75, sw / name.length * 0.95);
      put(red, box(fr, su, front + 1.3, H - 1, sw * 0.96, 1.7, 0.3)); put(gold, box(fr, su, front + 1.32, H - 1.12, sw * 0.96, 0.12, 0.34)); for (const s of [-1, 1]) put(iron, box(fr, su + s * sw * 0.4, front + 0.6, H - 0.3, 0.12, 0.12, 1.3)); text(tGold, 'RUMAH MAKAN', fr, su, front + 1.44, H + 0.25, 0.3, fid, 0.1); text(tWhite, name, fr, su, front + 1.44, H - 0.8, h, fid, 0.14);
      yard(l, fr, L, seed, { cars: 3, bikes: 3 }); if (L.yard >= 3) pole(fr, l.w / 2 - 1.8, L.edge - 1, '', 'PADANG', red, tWhite);
    },
    warteg(l, fr, L, seed, fid) {
      const { su, sw, front, sv, sd } = L, H = 3.5, [a, b] = [[green, yellow], [blue, white], [red, yellow]][seed % 3], put = (m, g) => LMK.put(m, g, fid);
      put(concrete, box(fr, su, sv, -0.15, sw, 0.45, sd)); put(a, box(fr, su, front - sd + 0.1, 0.3, sw, H - 0.3, 0.2)); for (const s of [-1, 1]) { put(tile, box(fr, su + s * (sw / 2 - 0.1), sv, 0.3, 0.2, 1.3, sd)); put(a, box(fr, su + s * (sw / 2 - 0.1), sv, 1.6, 0.2, H - 1.6, sd)); }
      put(tin, K.upright(fr, [[su - sw / 2 - 0.4, H], [su + sw / 2 + 0.4, H + 0.9], [su + sw / 2 + 0.4, H + 1], [su - sw / 2 - 0.4, H + 0.12]], sd, front - sd - 0.2)); for (let u = -sw / 2; u < sw / 2; u += 0.5) put(tin, box(fr, su + u, sv, H + 0.14 + (u + sw / 2) / sw * 0.9, 0.08, 0.06, sd - 0.4));
      put(a, box(fr, su, front, H - 0.75, sw, 2, 0.16)); for (const y of [H - 0.95, H + 1.2]) put(b, box(fr, su, front + 0.02, y, sw, 0.2, 0.2)); text(tWhite, 'WARTEG BAHARI', fr, su, front + 0.1, H, Math.min(0.62, sw / 13), fid, 0.1);
      const cw = sw * 0.62, cu = su - sw * 0.15; put(tile, box(fr, cu, front - 0.9, 0.3, cw, 0.85, 0.8)); put(glass, box(fr, cu, front - 1.05, 1.15, cw, 1.15, 0.5)); for (let j = 0; j < 2; j++) for (let i = 0; i < Math.floor(cw / 0.5); i++) put([orange, green, brick, yellow, cream][(i * 2 + j) % 5], cyl(...fr.P(cu - cw / 2 + 0.3 + i * 0.5, front - 0.75), 1.2 + j * 0.5, 0.1, 0.19, 0.14, 8));
      put(timber, box(fr, cu, front + 0.1, 0.62, cw, 0.09, 0.4)); for (const s of [-1, 1]) put(timber, box(fr, cu + s * cw * 0.42, front + 0.1, 0.2, 0.1, 0.45, 0.34)); for (let i = 0; i < 6; i++) put(i % 2 ? a : b, box(fr, su - sw / 2 + 0.4 + i * cw / 6, front + 0.08, H - 1.75, cw / 6, 0.8, 0.04));
      put(a, box(fr, su, front + 1, 2.55, sw + 0.3, 0.08, 2)); for (const s of [-1, 1]) put(iron, cyl(...fr.P(su + s * sw / 2, front + 1.9), 0.1, 2.5, 0.04, 0.04, 6)); put(lampLM, box(fr, su, front - 0.4, H - 1, sw * 0.5, 0.06, 0.12));
      for (let i = 0; i < 3; i++) put(i < 2 ? green : blue, cyl(...fr.P(su + sw / 2 - 0.5 - i * 0.45, front + 0.3), 0.2, 0.55, 0.19, 0.19, 8));
      yard(l, fr, L, seed, { cars: 0, bikes: 4, kerb: false });
    },
  };

  let built = 0;
  for (const l of STREET_LOTS) {
    if (!ctx.streetLotOwners?.has(l.id)) continue;
    const b = ctx.getB?.(l.id); if (ctx.getB && !b) continue;
    const fr = outFrame(l.x, l.z, l.nx, l.nz), L = lotLayout(l), seed = lotSeed(l.id);
    build[l.kind](l, fr, L, seed, b?.fid ?? -1);
    built++;
    const X = [-1, 1].flatMap(s => [-1, 1].map(t => fr.P(s * l.w / 2, t * l.d / 2)));
    (ctx.CUSTOM_STERILE_RECTS ||= []).push([Math.min(...X.map(p => p[0])), Math.max(...X.map(p => p[0])), Math.min(...X.map(p => p[1])), Math.max(...X.map(p => p[1]))]);
  }
  for (const [k, gs] of planes) {
    const [brand, wide] = k.split('|'), mat = mkOfficialLogoMat(ctx, brand, { mode: 'fascia', bg: bg[brand], wPx: wide ? 512 : 384, hPx: wide ? 160 : 256 }), m = new THREE.Mesh(mergeGeometries(gs), mat);
    m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.staticFreeze = true; m.userData.noSplit = true; m.receiveShadow = true; scene.add(m);
  }
  window.__streetLots = { count: built, real: built, candidates: STREET_LOTS.length };
}
