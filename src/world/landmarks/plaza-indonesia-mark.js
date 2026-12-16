import * as THREE from 'three';
import { PI_SOUTH_GLYPH_WIDTH, PI_SOUTH_GLYPH_HEIGHT, PI_SOUTH_CAP_HEIGHT, PI_SOUTH_OUTLINES } from './plaza-south-logo-data.js';

/*
 * Plaza Indonesia lettermarks as real 3D solids.
 * VERIFIED (street photos: Shutterstock 2613888599 canopy sign; Antaranews Ramadhan 2025 south wall; Media Indonesia /
 * Marketeers City Vision corner): teal connected script "Plaza" with a long underline swash over wide-tracked gold
 * serif "INDONESIA"; corner entrance band in silver roman serif caps "PLAZA INDONESIA".
 * INFERRED: stroke contrast and glyph proportions are drawn here as a classical roman (Trajan-like) cap set and a
 * broad-nib script; they follow the photographs, not the brand's master artwork.
 */

/* ---------- glyph outlines, cap height 1 ---------- */

const R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const ell = (cx, cy, rx, ry, a0, a1, n = 16) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + (a1 - a0) * (i / n);
  return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
});
const H = Math.PI / 2;

/* Each glyph: polys = [outer, ...holes][], ribbons = centreline sweeps, adv = advance width. */
const GLYPHS = {
  I: { adv: 0.34, polys: [[R(0.095, 0, 0.245, 1)], [R(0.01, 0, 0.33, 0.05)], [R(0.01, 0.95, 0.33, 1)]] },
  L: { adv: 0.66, polys: [[R(0.07, 0, 0.22, 1)], [R(0, 0.95, 0.3, 1)], [R(0, 0, 0.62, 0.07)], [R(0.57, 0, 0.63, 0.22)]] },
  E: { adv: 0.62, polys: [[R(0.07, 0, 0.22, 1)], [R(0, 0, 0.6, 0.07)], [R(0.07, 0.93, 0.57, 1)], [R(0.07, 0.47, 0.47, 0.53)],
    [R(0.55, 0, 0.61, 0.21)], [R(0.52, 0.79, 0.58, 1)], [R(0.43, 0.39, 0.48, 0.61)]] },
  N: { adv: 0.82, polys: [[R(0.07, 0, 0.13, 1)], [R(0.67, 0, 0.73, 1)], [[[0.07, 1], [0.23, 1], [0.73, 0], [0.59, 0]]],
    [R(0, 0.95, 0.25, 1)], [R(0, 0, 0.21, 0.05)], [R(0.59, 0.95, 0.81, 1)]] },
  A: { adv: 0.84, polys: [[[[0.05, 0], [0.11, 0], [0.43, 1], [0.37, 1]]], [[[0.37, 1], [0.51, 1], [0.79, 0], [0.63, 0]]],
    [R(0.17, 0.3, 0.68, 0.36)], [R(-0.02, 0, 0.2, 0.05)], [R(0.57, 0, 0.86, 0.05)]] },
  Z: { adv: 0.74, polys: [[R(0.07, 0.93, 0.67, 1)], [R(0.05, 0, 0.7, 0.07)], [[[0.53, 0.93], [0.69, 0.93], [0.21, 0.07], [0.05, 0.07]]],
    [R(0.07, 0.79, 0.12, 1)], [R(0.65, 0, 0.7, 0.21)]] },
  P: { adv: 0.7, polys: [[R(0.07, 0, 0.22, 1)], [R(0, 0.95, 0.22, 1)], [R(0, 0, 0.3, 0.05)],
    [[[0.16, 0.42], ...ell(0.42, 0.71, 0.25, 0.29, -H, H).slice(0), [0.16, 1]],
      [[0.22, 0.48], [0.42, 0.48], ...ell(0.42, 0.71, 0.13, 0.23, -H, H).slice(1, -1), [0.42, 0.94], [0.22, 0.94]].reverse()]] },
  D: { adv: 0.86, polys: [[R(0.07, 0, 0.22, 1)], [R(0, 0.95, 0.22, 1)], [R(0, 0, 0.22, 0.05)],
    [[[0.16, 0], ...ell(0.38, 0.5, 0.41, 0.5, -H, H), [0.16, 1]],
      [[0.22, 0.07], [0.38, 0.07], ...ell(0.38, 0.5, 0.27, 0.43, -H, H).slice(1, -1), [0.38, 0.93], [0.22, 0.93]].reverse()]] },
  O: { adv: 0.88, polys: [[ell(0.44, 0.5, 0.41, 0.515, 0, Math.PI * 2, 40).slice(0, -1),
    ell(0.445, 0.5, 0.265, 0.44, 0, Math.PI * 2, 40).slice(0, -1).reverse()]] },
  S: { adv: 0.62, polys: [[R(0.51, 0.76, 0.56, 0.95)], [R(0.06, 0.05, 0.11, 0.24)]], ribbons: [{
    pts: [...ell(0.32, 0.745, 0.21, 0.235, 0.35, Math.PI * 1.5, 10), ...ell(0.32, 0.265, 0.24, 0.235, H, -Math.PI * 0.88, 10).slice(1)],
    wMin: 0.055, wMax: 0.15, pen: 0.0,
  }] },
  ' ': { adv: 0.36, polys: [] },
};

/* ---------- geometry ---------- */

function catmull(pts, per = 8) {
  if (pts.length < 3) return pts;
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/* Swept ribbon: width follows the nib angle; built as a closed solid strip so self-crossing loops stay valid. */
function ribbonGeo(rb, toW, depth) {
  const c = catmull(rb.pts);
  const L = [], Rt = [];
  for (let i = 0; i < c.length; i++) {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const end = Math.min(i, c.length - 1 - i) / 3;
    const w = (rb.wMin + (rb.wMax - rb.wMin) * Math.abs(Math.sin(ang - rb.pen))) * Math.min(1, 0.55 + 0.45 * end);
    const nx = -dy / len, ny = dx / len;
    L.push([c[i][0] + nx * w / 2, c[i][1] + ny * w / 2]);
    Rt.push([c[i][0] - nx * w / 2, c[i][1] - ny * w / 2]);
  }
  const pos = [];
  const v = (p, z) => toW(p[0], p[1], z);
  const tri = (a, b, cc) => pos.push(...a, ...b, ...cc);
  for (let i = 0; i + 1 < c.length; i++) {
    const lf0 = v(L[i], depth), lf1 = v(L[i + 1], depth), rf0 = v(Rt[i], depth), rf1 = v(Rt[i + 1], depth);
    const lb0 = v(L[i], 0), lb1 = v(L[i + 1], 0), rb0 = v(Rt[i], 0), rb1 = v(Rt[i + 1], 0);
    tri(lf0, rf0, rf1); tri(lf0, rf1, lf1);
    tri(lb0, rb1, rb0); tri(lb0, lb1, rb1);
    tri(lb0, lf0, lf1); tri(lb0, lf1, lb1);
    tri(rb0, rf1, rf0); tri(rb0, rb1, rf1);
  }
  for (const i of [0, c.length - 1]) {
    const s = i === 0 ? 1 : -1;
    const a = v(L[i], depth), b = v(Rt[i], depth), cc = v(Rt[i], 0), d = v(L[i], 0);
    if (s > 0) { tri(a, cc, b); tri(a, d, cc); } else { tri(a, b, cc); tri(a, cc, d); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/* Sign-plane basis: reading direction r = (nz, -nx), up = +Y, out = (nx, nz). */
function planeMap(wx, y0, wz, nx, nz, scale, xOff, embed) {
  const rx = nz, rz = -nx;
  return (x, y, z) => {
    const u = (x - xOff) * scale, w = z - embed;
    return [wx + rx * u + nx * w, y0 + y * scale, wz + rz * u + nz * w];
  };
}

function polyGeo(rings, toW, depth) {
  const shape = new THREE.Shape(rings[0].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of rings.slice(1)) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 1 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [X, Y, Z] = toW(p.getX(i), p.getY(i), p.getZ(i) * depth);
    p.setXYZ(i, X, Y, Z);
  }
  g.computeVertexNormals();
  return g;
}

export function measureSerifCaps(text, charH, track = 0.12) {
  let w = 0;
  for (const ch of text) w += ((GLYPHS[ch] || GLYPHS[' ']).adv + track) * charH;
  return w - track * charH;
}

/* Roman serif caps, centred on (wx, wz), baseline y0, depth includes `embed` into the wall. */
export function put3DSerifCaps(LMK, mat, text, wx, y0, wz, nx, nz, charH, depth, fid = -1, track = 0.12, embed = 0.12) {
  const total = measureSerifCaps(text, charH, track);
  let cursor = -total / 2;
  for (const ch of text.toUpperCase()) {
    const g = GLYPHS[ch];
    if (!g) throw new Error(`plaza-indonesia-mark: no serif glyph for "${ch}"`);
    const toW = planeMap(wx, y0, wz, nx, nz, charH, -cursor / charH, embed);
    for (const rings of g.polys) LMK.put(mat, polyGeo(rings, toW, depth + embed), fid);
    for (const rb of g.ribbons || []) LMK.put(mat, ribbonGeo(rb, toW, depth + embed), fid);
    cursor += (g.adv + track) * charH;
  }
  return total;
}

/* South-lobby mark: operator's actual joined script, raised off the
 * champagne lower letters where the two forms cross. Other signs keep
 * their original Roman serif set. No texture or floating tagline. */
export function put3DPlazaIndonesiaLogo(LMK, scriptMat, capsMat, wx, yMid, wz, nx, nz, capH, depth, fid = -1, embed = 0.07) {
  const pix = capH / PI_SOUTH_CAP_HEIGHT;
  const y0 = yMid - PI_SOUTH_GLYPH_HEIGHT * pix * 0.5;
  const toW = planeMap(wx,y0,wz,nx,nz,pix,PI_SOUTH_GLYPH_WIDTH*0.5,embed);
  for (const [name,mat,lift] of [['gold',capsMat,0],['blue',scriptMat,0.016]]) {
    for (const part of PI_SOUTH_OUTLINES[name]) {
      const g=polyGeo(part.map(ring=>ring.map(([x,y])=>[x,PI_SOUTH_GLYPH_HEIGHT-y])),
        toW,depth+embed+lift);
      g.userData.keepMacro=true;
      LMK.put(mat,g,fid);
    }
  }
  return {width:PI_SOUTH_GLYPH_WIDTH*pix,height:PI_SOUTH_GLYPH_HEIGHT*pix};
}

export const PLAZA_MARK_GLYPHS = Object.freeze(Object.keys(GLYPHS));
