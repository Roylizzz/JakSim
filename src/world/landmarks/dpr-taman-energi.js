import * as THREE from 'three';

// Park w121243536. ANTARA (5 Oct 2022) and detik (27 Sep 2022) show
// separate solar banks, not a solid building or a bare white pergola.
// See docs/research/dpr-gelora-senayan-gate1.md for the visual sources.
export const TAMAN_ENERGI = Object.freeze({ x: -2815, z: 2663, radius: 34 });
const DEG = Math.PI / 180;
const AXIS = 137 * DEG; // towards the fan of steps facing the lawn

export function buildTamanEnergi(ctx, fid, m) {
  const { x, z } = TAMAN_ENERGI;
  const { frame, box, cyl, ext } = ctx.LK;
  const put = (mat, geo, role) => ctx.LMK.put(mat, geo, fid, { role, owner: 'dpr_taman_energi' });
  const pt = (r, a, cx = x, cz = z) => [cx + r * Math.cos(a), cz + r * Math.sin(a)];
  const sector = (mat, r0, r1, a, b, y0, y1, cx = x, cz = z) => {
    const n = Math.ceil((b - a) / (5 * DEG)), outer = [], inner = [];
    for (let k = 0; k <= n; k++) {
      const t = a + (b - a) * k / n;
      outer.push(pt(r1, t, cx, cz));
      inner.push(pt(r0, t, cx, cz));
    }
    put(mat, ext([[...outer, ...inner.reverse()]], y0, y1), 'ground');
  };

  // Medallion, paired swept walks and the raised stage. The continuous annular
  // paths replace overlapping tangent boxes (visible shimmering at a low angle).
  put(m.lawn, cyl(x, z, -0.14, 0.57, 17.2, 17.2, 72), 'ground');
  put(m.ivory, cyl(x, z, 0.39, 0.095, 3.2, 3.2, 40), 'ground');
  put(m.paver, cyl(x, z, 0.48, 0.025, 2.91, 2.91, 40), 'ground');
  for (const s of [-1, 1]) {
    const a = AXIS + s * Math.PI / 2;
    const [cx, cz] = pt(18.50, a);
    sector(m.paver, 13.26, 14.86, a + Math.PI - 1.09, a + Math.PI + 1.09, 0.37, 0.49, cx, cz);
  }
  const wedge = (mat, r, R, angle, y0, y1) => sector(mat, r, R, AXIS - angle * DEG, AXIS + angle * DEG, y0, y1);
  wedge(m.paver, 11.6, 28.4, 33, -0.14, 0.46);
  for (let k = 0; k < 4; k++) {
    const r = 13.1 + k * 0.54;
    wedge(m.ivory, r, r + 0.54, 29, 0.44, 0.61 + k * 0.15);
  }
  wedge(m.rock, 15.26, 21.2, 29, 0.43, 1.06);
  wedge(m.paver, 15.34, 21.12, 28.7, 1.055, 1.09);
  // Graduated stone benches in the fan, with a straight central stair aisle.
  for (let i = 0; i < 4; i++) {
    const r = 21.20 + i * 1.14, h = 1.06 + i * 0.34;
    for (const s of [-1, 1]) {
      const mid = AXIS + s * 17 * DEG;
      sector(m.ivory, r, r + 1.14, mid - 12 * DEG, mid + 12 * DEG, 0.44, h + 0.34);
    }
    wedge(m.paver, r, r + 0.57, 5, 0.44, h + 0.17);
    wedge(m.paver, r + 0.57, r + 1.14, 5, 0.44, h + 0.34);
  }
  wedge(m.paver, 25.76, 28.4, 29, 0.44, 2.43);

  // Arrays are many narrow flat tables on two levels. Build the folded steel
  // cassettes and recessed blue cell fields as two batches, not mesh-per-cell.
  const frameTris = [], panelTris = [];
  const quad = (buf, a, b, c, d) => buf.push(...a, ...b, ...c, ...a, ...c, ...d);
  function bank(r0, r1, start, end, low, rise, posts, rows) {
    const a = start * DEG, b = end * DEG;
    const bays = Math.round((b - a) * (r0 + r1) / 4.25);
    const slope = rise / (r1 - r0);
    const height = r => low + (r - r0) * slope;
    const p = (r, t, offset = 0) => [x + r * Math.cos(t), height(r) + offset, z + r * Math.sin(t)];
    // Posts land on an actual paved surface (including at the raised rear arc).
    sector(m.paver, r0 - 0.35, r1 + 0.35, a, b, -0.12, 0.47);
    for (let i = 0; i <= posts; i++) {
      const t = a + (b - a) * (i + 0.14) / (posts + 0.28);
      for (const r of [r0 + 0.72, r1 - 0.72]) {
        const [px, pz] = pt(r, t);
        put(m.ivory, cyl(px, pz, 0.45, height(r) - 0.61, 0.135, 0.11, 7), 'structure');
      }
      const [px, pz] = pt((r0 + r1) / 2, t);
      const strut = new THREE.BoxGeometry(Math.hypot(r1 - r0 - 0.36, rise), 0.16, 0.15);
      strut.rotateZ(Math.atan(slope)).rotateY(-t).translate(px, low + rise / 2 - 0.235, pz);
      put(m.ivory, strut, 'structure');
    }
    for (let i = 0; i < bays; i++) {
      const t0 = a + (b - a) * i / bays, t1 = a + (b - a) * (i + 1) / bays;
      const v = [p(r0, t0), p(r0, t1), p(r1, t1), p(r1, t0)];
      const u = v.map(([px, py, pz]) => [px, py - 0.18, pz]);
      quad(frameTris, u[3], u[2], u[1], u[0]);
      for (const j of [0, 2, ...(i === 0 ? [3] : []), ...(i === bays - 1 ? [1] : [])]) {
        const k = (j + 1) % 4;
        quad(frameTris, v[j], u[j], u[k], v[k]);
      }
      // The cells and metal grid partition the cassette top. There is no
      // nearly coincident full sheet underneath each cell's visible face.
      const mix = (a, b, t) => a.map((n, j) => n + (b[j] - n) * t);
      const top = (s, t) => mix(mix(v[0], v[1], t), mix(v[3], v[2], t), s);
      const cap = (buf, s, S, t, T) =>
        quad(buf, top(s, t), top(s, T), top(S, T), top(S, t));
      const inset = 0.048 / (r1 - r0), seam = (0.045 / r0) / (t1 - t0);
      cap(frameTris, 0, 1, 0, seam);
      cap(frameTris, 0, 1, 1 - seam, 1);
      let tail = 0;
      for (let j = 0; j < rows; j++) {
        const lo = j / rows + inset, hi = (j + 1) / rows - inset;
        cap(frameTris, tail, lo, seam, 1 - seam);
        cap(panelTris, lo, hi, seam, 1 - seam);
        tail = hi;
      }
      cap(frameTris, tail, 1, seam, 1 - seam);
    }
  }
  // Interrupted shoulders leave the stage and aisle uncovered. The outer
  // banks tilt back, so the two rings do not merge into a single blue disc.
  bank(17.35, 23.95, 174, 460, 3.68, 0.60, 18, 4);
  bank(25.55, 32.35, 192, 442, 4.88, -0.86, 19, 4);
  bank(29.1, 33.4, 108, 166, 5.22, -0.44, 5, 3);
  for (const [tris, material] of [[frameTris, m.rim], [panelTris, m.pv]]) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
    geo.computeVertexNormals();
    put(material, geo, 'roof');
  }

  const shrubs = [];
  for (const side of [-1, 1]) {
    const mid = AXIS + side * 34 * DEG;
    sector(m.soil, 14.5, 23.9, mid - 2.25 * DEG, mid + 2.25 * DEG, 0.41, 0.525);
    for (let i = 0; i < 12; i++) {
      const [sx, sz] = pt(15 + i * 0.76, mid);
      shrubs.push([sx, 0.51, sz, i * 1.72, 0.62, 0.48, 0.56, 0.46, 0.12, 0.10, 'shrubPucuk']);
    }
  }
  if (ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('dpr_taman_energi', shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
}
