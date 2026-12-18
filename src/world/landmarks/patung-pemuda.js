import * as THREE from 'three';
import { civicKit } from './civic-kit.js';
import { flowerKit } from './street-lots.js';

/* Patung Pemuda Membangun.
   VERIFIED (Google Street View May and June 2025, Google satellite): low pedestal and tall figure, lunging north-north-east with both arms straight up under a
   fire dish, cloth trailing behind, ribbed pale skirt under a dark block, statue on the south-west side of the pool, purple hedges around it.
   INFERRED: every dimension, scaled from the published 25 m total height. */
export const PEMUDA = { pool: [-3103.5, 5046], statue: [-3110.6, 5055], poolR: 16.85, baseR: 4.95, heading: 25, plinthTop: 6.6, top: 25 };

/* Tube of elliptical rings. Sections are [u, y, v, half width across, half depth]; the ring plane follows the path. */
export function sweep(sections, seg = 12, sub = 4) {
  const N = sections.length, curve = new THREE.CatmullRomCurve3(sections.map(s => new THREE.Vector3(s[0], s[1], s[2])), false, 'centripetal'), M = (N - 1) * sub, rings = [];
  for (let i = 0; i <= M; i++) {
    const t = i / M, k = Math.min(N - 2, Math.floor(t * (N - 1))), q = t * (N - 1) - k, e = q * q * (3 - 2 * q), T = curve.getTangent(t), c = curve.getPoint(t);
    const side = new THREE.Vector3(1, 0, 0).addScaledVector(T, -T.x).normalize(), dep = new THREE.Vector3().crossVectors(side, T).normalize();
    const a = sections[k][3] + (sections[k + 1][3] - sections[k][3]) * e, b = sections[k][4] + (sections[k + 1][4] - sections[k][4]) * e, ring = [];
    for (let j = 0; j < seg; j++) { const w = j / seg * Math.PI * 2; ring.push(c.clone().addScaledVector(side, Math.cos(w) * a).addScaledVector(dep, Math.sin(w) * b)); }
    ring.c = c; rings.push(ring);
  }
  const p = [], tri = (a, b, c) => p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < M; i++) for (let j = 0; j < seg; j++) { const n = (j + 1) % seg, A = rings[i][j], B = rings[i][n], C = rings[i + 1][n], D = rings[i + 1][j]; tri(A, C, B); tri(A, D, C); }
  for (let j = 0; j < seg; j++) { const n = (j + 1) % seg; tri(rings[0].c, rings[0][j], rings[0][n]); tri(rings[M].c, rings[M][n], rings[M][j]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  /* Outward faces whichever way the path runs */
  let vol = 0; for (let i = 0; i < p.length; i += 9) vol += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) + p[i + 1] * (p[i + 5] * p[i + 6] - p[i + 3] * p[i + 8]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  if (vol < 0) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const s = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = s; } g.computeVertexNormals(); }
  return g;
}

/* Figure in its own frame: u across the body, v towards the front, y from the ground */
export const FIGURE = [
  [[-0.85, 6.75, 2.3, 0.42, 0.3], [-0.85, 6.95, 1.5, 0.46, 0.4], [-0.82, 7.5, 1.35, 0.38, 0.42], [-0.8, 9, 1.65, 0.56, 0.62], [-0.76, 10.3, 2.1, 0.58, 0.6], [-0.68, 11.6, 1.2, 0.78, 0.84], [-0.5, 12.8, 0.35, 0.85, 0.9]],
  [[0.95, 6.75, -1.9, 0.42, 0.3], [0.95, 6.95, -2.6, 0.46, 0.42], [0.92, 7.6, -2.6, 0.36, 0.4], [0.86, 8.9, -2, 0.52, 0.6], [0.8, 10, -1.35, 0.52, 0.54], [0.7, 11.3, -0.6, 0.76, 0.82], [0.5, 12.8, 0.2, 0.85, 0.9]],
  [[0, 12, 0.2, 1, 0.8], [0, 12.9, 0.35, 1.2, 0.95], [0, 14.1, 0.7, 0.98, 0.72], [0, 15.6, 0.75, 1.3, 0.92], [0, 16.8, 0.4, 1.62, 1.0], [0, 17.7, 0, 1.4, 0.72], [0, 18.5, -0.05, 0.5, 0.48]],
  ...[-1, 1].map(s => [[s * 1.3, 16.9, 0.15, 0.6, 0.62], [s * 1.5, 18, 0.1, 0.5, 0.52], [s * 1.46, 19.3, 0.2, 0.4, 0.42], [s * 1.18, 20.5, 0.35, 0.36, 0.36], [s * 0.85, 21.6, 0.45, 0.26, 0.26]]),
  [[0.5, 13.1, -0.5, 0.75, 0.2], [0.8, 12.7, -1.5, 0.7, 0.14], [0.9, 11.9, -2.5, 0.62, 0.12], [0.85, 11.7, -3.4, 0.5, 0.1], [0.9, 11.2, -4.2, 0.3, 0.08]],
];

export function buildPatungPemuda(ctx, fid, { dark, pale, foam }) {
  const { LMK, box, cyl } = ctx, { frame } = ctx.LK, { hedgePurple, hedge } = materials(ctx), { bed } = flowerKit(ctx);
  const [sx, sz] = PEMUDA.statue, [bx, bz] = PEMUDA.pool, h = PEMUDA.heading * Math.PI / 180, put = (m, g) => LMK.put(m, g, fid);
  const place = g => g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(-Math.cos(h), 0, -Math.sin(h)), new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(h), 0, -Math.cos(h)))).translate(sx, 0, sz);

  put(dark, cyl(sx, sz, 0.1, 0.95, 4.5, 4.5, 28)); put(pale, cyl(sx, sz, 1.05, 1.25, 4.05, 4.05, 28));
  put(pale, cyl(sx, sz, 2.3, 1.5, PEMUDA.baseR - 0.35, 4.1, 32)); put(pale, cyl(sx, sz, 3.8, 0.2, 4.3, 4.3, 32));
  for (let k = 0; k < 36; k++) {
    const a = k / 36 * Math.PI * 2, f = frame(sx + Math.cos(a) * 4.1, sz + Math.sin(a) * 4.1, a);
    put(pale, box(f, 0, 0, 1, 0.3, 1.3, 0.22)); put(pale, box(f, 0.4, 0, 2.15, 0.62, 1.25, 0.34)); put(pale, box(f, 0.18, 0, 3.4, 0.5, 0.45, 0.28));
  }
  put(dark, cyl(sx, sz, 4, 0.4, 3.95, 3.95, 8)); put(dark, cyl(sx, sz, 4.4, 1.75, 3.6, 3.6, 8)); put(dark, cyl(sx, sz, 6.15, 0.3, 3.75, 3.75, 8));
  put(dark, new THREE.IcosahedronGeometry(1, 1).scale(2.5, 0.6, 3.1).rotateY(0.5).translate(sx, 6.45, sz));

  for (const s of FIGURE) put(dark, place(sweep(s)));
  put(dark, place(new THREE.SphereGeometry(0.7, 14, 12).scale(0.86, 1.15, 1).rotateX(-0.45).translate(0, 19.05, 0.15)));
  put(dark, place(new THREE.ConeGeometry(0.16, 0.4, 5).rotateX(1.1).translate(0, 19.15, 0.82)));
  for (const s of [-1, 1]) {
    put(dark, place(new THREE.SphereGeometry(0.62, 10, 8).scale(1.1, 0.72, 0.55).translate(s * 0.72, 16.85, 1.2)));
    put(dark, place(new THREE.BoxGeometry(0.5, 0.22, 0.7).rotateX(-0.2).translate(s * 0.85, 21.7, 0.45)));
  }
  put(dark, place(new THREE.TorusGeometry(1.2, 0.26, 7, 20).scale(1, 0.86, 1).rotateX(Math.PI / 2 - 0.15).translate(0, 12.85, 0.35)));
  put(dark, place(new THREE.CylinderGeometry(1.95, 1.05, 0.5, 26).translate(0, 21.95, 0.45))); put(dark, place(new THREE.TorusGeometry(1.95, 0.15, 7, 26).rotateX(Math.PI / 2).translate(0, 22.2, 0.45)));
  for (let k = 0; k < 13; k++) {
    const a = k * 2.4, r = k === 0 ? 0 : 0.55 + (k % 3) * 0.38, tall = k === 0 ? 2.9 : 1.4 + (k * 7 % 5) * 0.27, x = Math.cos(a) * r, z = 0.45 + Math.sin(a) * r;
    put(dark, place(sweep([[x, 22, z, 0.3, 0.3], [x + Math.cos(a) * 0.22, 22 + tall * 0.4, z + 0.1, 0.34, 0.26], [x - Math.sin(a) * 0.22, 22 + tall * 0.75, z - 0.1, 0.19, 0.16], [x + Math.cos(a) * 0.16, 22 + tall, z, 0.02, 0.02]], 7, 3)));
  }

  /* Ring of arching jets in the pool, then the hedges around it */
  for (let k = 0; k < 22; k++) {
    const a = k / 22 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), x = bx + 1 + ca * 10.5, z = bz - 1 + sa * 10.5; if (Math.hypot(x - sx, z - sz) < PEMUDA.baseR + 1.6) continue;
    const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(x - ca * t * 5, 0.95 + 4 * t * (1 - t) * 3.2, z - sa * t * 5)); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.07, 4); put(foam, g.index ? g.toNonIndexed() : g); put(foam, cyl(x - ca * 5, z - sa * 5, 0.99, 0.04, 0.55, 0.55, 10)); put(dark, cyl(x, z, 0.7, 0.4, 0.12, 0.1, 6));
  }
  for (let k = 0; k < 48; k++) {
    const a = k / 48 * Math.PI * 2, f = frame(bx + Math.cos(a) * 18.5, bz + Math.sin(a) * 18.5, a + Math.PI / 2);
    LMK.put(k % 6 < 4 ? hedgePurple : hedge, box(f, 0, 0, 0.3, 2.5, 0.85 + (k % 3) * 0.08, 1.1), fid);
  }
  for (const [x, z, a, l] of [[-3092.5, 5021.5, -0.45, 11], [-3089, 5027.5, 0.15, 7], [-3099, 5025.8, -0.45, 8]]) { const f = frame(x, z, a); bed(f, 0, 0, 0.72, l, 2, Math.abs(Math.round(x)), false); }
}

const materials = ctx => { const K = civicKit(ctx); return { hedge: K.hedge, hedgePurple: K.solid(0x4d2438, 'pmPurple', 0.9) }; };
