import * as THREE from 'three';
import { civicKit } from './civic-kit.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { flowerKit } from './street-lots.js';
import { measure3DText, mk3DChannelMat } from './text-3d.js';

/* Mid-rise Jakarta street buildings: each style has its own facade system, ground floor, crown and roof life.
   `C` is the clearance lookup ({road, bld}); a spec row is { H, fl, style, face, wall, roof, sign, logo, blade }. */
export function midriseKit(ctx, C) {
  const { LMK, box, cyl, edges, ext, lampLM, matAndesite, patch, rep } = ctx, { frame, hollowParapet, offR, polyLimasan, safeInset } = ctx.LK;
  const K = civicKit(ctx), { car, cream, deck, glass, hedge, iron, outward, pave, solid, teal, text, turf, upright, white } = K, { pot } = flowerKit(ctx), props = createJakartaUrbanProps(ctx);
  const site = (m, g) => LMK.put(m, g, -1), steel = solid(0xaab2b8, 'reSteel', 0.4, 0.45), shade = solid(0x8c8f8c, 'lbLouver', 0.7), line = solid(0xe9eae4, 'reLine', 0.7), dark = solid(0x2a2725, 'maDark', 0.4, 0.2), wood = solid(0x6f4a30, 'jbWood', 0.8), pool = solid(0x2f86a0, 'mrPool', 0.15);
  const M = { white, cream, dark, wood, grey: solid(0x8d8f8e, 'maGrey', 0.75), sand: solid(0xb79f7c, 'mrSand', 0.7), clay: solid(0xa0623f, 'mrClay', 0.78), brick: K.brick, sage: solid(0x8f9a8c, 'jcSage', 0.75), slate: solid(0x4d555c, 'mrSlate', 0.6, 0.1), blue: solid(0x2b5f95, 'mrBlue', 0.5, 0.1), red: solid(0xb32227, 'maRed', 0.6), green: solid(0x3f6f62, 'jcGreen', 0.6), orange: solid(0xc46a2b, 'mrOrange', 0.6), pink: solid(0xb58a80, 'mrRose', 0.75) };
  const tile = { terra: solid(0x8c4a35, 'juTile', 0.82), brown: solid(0x6b4a3a, 'mrTileB', 0.85), slate: solid(0x34373b, 'maSlate', 0.72), maroon: K.maroon };
  const tWhite = mk3DChannelMat(patch, rep, 'juWhite', 0xf4f4f0, 'vec3(1.2, 1.2, 1.15)'), tGold = mk3DChannelMat(patch, rep, 'juGold', 0xd2a132, 'vec3(1.3, 0.95, 0.4)'), tRed = mk3DChannelMat(patch, rep, 'mrRedT', 0xc2272d, 'vec3(1.3, 0.25, 0.2)');
  const felts = [solid(0x55585a, 'mrFeltA', 0.9), solid(0x6a5f55, 'mrFeltB', 0.9), solid(0x4d5a52, 'mrFeltC', 0.9), solid(0x7c5a4a, 'mrFeltD', 0.9)];
  const logos = new Map();
  const logo = (f, u, v, y, w, h, brand) => { const [x, z] = f.P(u, v); (logos.get(brand) || logos.set(brand, []).get(brand)).push(new THREE.PlaneGeometry(w, h).rotateY(f.ry).translate(x, y, z)); };
  const sides = (ring, min = 2.5) => edges(ring, min).map(e => ({ l: e.l, f: outward(e, ring) }));
  const front = (ring, face) => sides(ring, 4).sort((p, q) => q.l * (q.f.v[0] * face[0] + q.f.v[1] * face[1]) - p.l * (p.f.v[0] * face[0] + p.f.v[1] * face[1]))[0];

  /* Paved forecourt from the facade to the footway: bays, cars and pots, wherever the ground is really free */
  const forecourt = (ring, face) => {
    const e = front(ring, face); if (!e) return; const { f, l } = e; let d = 0;
    for (let v = 1; v < 20; v += 0.6) { if ([-0.42, -0.2, 0, 0.2, 0.42].some(t => { const p = f.P(t * l, v); return C.road(...p) < 2.6 || C.bld(...p) < Math.min(v - 0.5, 2.2); })) break; d = v; }
    if (d < 1.4) return; site(pave, box(f, 0, d / 2, -0.15, l, 0.33, d));
    const n = Math.floor((l - 3) / 2.9);
    if (d > 6.4) for (let i = 0; i < n; i++) { if (i === n >> 1) continue; const u = (i - (n - 1) / 2) * 2.9, [x, z] = f.P(u, d - 2.7); for (const s of [-1.45, 1.45]) site(line, box(f, u + s, d - 2.7, 0.15, 0.1, 0.06, 4.8)); if ((i * 5 + Math.round(l)) % 3) car(x, z, f.ry + Math.PI / 2, 0.18, i); }
    for (let u = -l / 2 + 1; u < l / 2; u += 4.6) if (Math.abs(u) > 3) pot(...f.P(u, d > 6.4 ? 0.9 : d - 0.6), 0.18, Math.round(u) & 3);
  };

  const crown = (b, o, put, wall) => {
    const { ring } = b, { H } = o, kind = o.roof || 'plant', yaw = Math.atan2(b.o.u[1], b.o.u[0]), S = Math.min(b.o.L, b.o.W);
    if (tile[kind]) { put(wall, ext([offR(ring, 0.7)], H - 0.1, H + 0.3)); put(tile[kind], polyLimasan(ring, H + 0.3, Math.min(5, S * 0.22), 0.9, Math.min(9, (S / 2 - 1) * 0.85), 4)); return; }
    put(felts[Math.abs(Math.round(b.cx * 3 + b.cz)) % 4], ext([safeInset(ring, 0.3)], H - 0.1, H + 0.06)); put(wall, hollowParapet(ring, H - 0.1, H + 1.1, 0.05, 0.4));
    if (kind === 'deck' && S > 11) {
      const g = safeInset(ring, 1.4), [x, z] = [b.cx, b.cz], G = frame(x, z, yaw), w = S * 0.5, d = S * 0.26;
      put(wood, ext([g], H + 0.06, H + 0.16));
      put(white, box(G, 0, 0, H + 0.16, w + 1, 0.3, d + 1)); put(pool, box(G, 0, 0, H + 0.3, w, 0.2, d));
      for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) { put(white, box(G, i * w / 5, s * (d / 2 + 1.5), H + 0.16, 0.7, 0.35, 1.7)); }
      for (const e of sides(g, 4)) for (let u = -e.l / 2 + 1.2; u < e.l / 2 - 0.8; u += 2.4) put(hedge, box(e.f, u, -0.6, H + 0.1, 2, 0.9, 0.7));
      return;
    }
    plant(b, put, ring, H, yaw, S, wall);
  };
  /* Utility roof: gutter, service paths, drains, plant on pads, pipes, dishes, a stair hut and tanks */
  const plant = (b, put, ring, H, yaw, S, wall) => {
    const r = safeInset(ring, 1), G = frame(b.cx, b.cz, yaw), ok = (u, v, m = 0.8) => [[-m, -m], [m, -m], [m, m], [-m, m]].every(([a, c]) => C0(r, ...G.P(u + a, v + c))), R = Math.max(b.o.L, b.o.W) / 2, seed = Math.abs(Math.round(b.cx + b.cz * 5));
    for (const e of sides(r, 3)) { put(shade, box(e.f, 0, -0.25, H + 0.06, e.l, 0.1, 0.4)); for (let u = -e.l / 2 + 2; u < e.l / 2 - 1; u += 6) put(iron, box(e.f, u, -0.2, H + 0.06, 0.4, 0.16, 0.4)); }
    for (let u = -R; u < R; u += 2) if (ok(u, 0)) put(M.grey, box(G, u, 0, H + 0.07, 1.96, 0.06, 1.1));
    let hut = false, n = seed;
    for (let u = -R + 1.5; u < R; u += 4.6) for (const v of [-S * 0.3, S * 0.3, -S * 0.12]) {
      if (!ok(u, v, 2.1) || Math.abs(v) < 1.7) continue; const k = n++ % 7;
      if (!hut && S > 7) { hut = true; put(wall, box(G, u, v, H, 3.6, 2.8, 3)); put(M.slate, box(G, u, v, H + 2.8, 4, 0.18, 3.4)); put(iron, box(G, u, v + 1.52, H, 1, 2, 0.06)); put(iron, cyl(...G.P(u + 1.4, v), H + 2.9, 3.4, 0.06, 0.03, 6)); continue; }
      if (k === 0) for (const s of [-0.95, 0.95]) { put(M.grey, box(G, u + s, v, H, 1.6, 0.25, 1.6)); put(M.orange, cyl(...G.P(u + s, v), H + 0.25, 1.7, 0.72, 0.72, 12)); }
      else if (k === 1 || k === 4) for (let i = -1; i <= 1; i++) for (const j of [-0.8, 0.8]) { put(shade, box(G, u + i * 1.25, v + j, H + 0.16, 1, 0.85, 0.6)); put(dark, box(G, u + i * 1.25, v + j + 0.31, H + 0.26, 0.6, 0.6, 0.04)); }
      else if (k === 2) { put(steel, box(G, u, v, H + 0.25, 3.8, 1.5, 2.4)); for (const a of [-1, 1]) put(iron, cyl(...G.P(u + a, v), H + 1.75, 0.14, 0.75, 0.75, 12)); for (const a of [-1.7, 1.7]) put(dark, box(G, u + a, v, H, 0.2, 0.3, 2.2)); }
      else if (k === 3) { for (const j of [-1.2, 0, 1.2]) { const [x, z] = G.P(u, v + j); put(M.blue, new THREE.BoxGeometry(3.6, 0.07, 1).rotateX(0.22).rotateY(G.ry).translate(x, H + 0.5, z)); } }
      else if (k === 5) { put(white, box(G, u, v, H + 0.1, 0.12, 2.2, 0.12)); for (const a of [-1.5, 1.5]) put(iron, box(G, u + a, v, H, 0.08, 2.2, 0.08)); for (let i = 0; i < 4; i++) put([white, M.red, M.blue, M.pink][i], box(G, u - 1.1 + i * 0.75, v, H + 1.2, 0.55, 0.8, 0.04)); put(iron, box(G, u, v, H + 2, 3, 0.05, 0.05)); }
      else { put(steel, cyl(...G.P(u, v), H + 0.1, 1.4, 0.06, 0.06, 6)); const [x, z] = G.P(u, v); put(white, new THREE.ConeGeometry(0.9, 0.4, 14).rotateX(-0.9).translate(x, H + 1.6, z)); }
    }
    for (let v = -S / 2 + 1; v < S / 2; v += 1.5) if (ok(R * 0.35, v, 0.3)) put(M.red, box(G, R * 0.35, v, H + 0.16, 0.16, 0.14, 1.5));
  };
  const C0 = (W, x, z) => { let c = false; for (let i = 0, j = W.length - 1; i < W.length; j = i++) if ((W[i][1] > z) !== (W[j][1] > z) && x < (W[j][0] - W[i][0]) * (z - W[i][1]) / (W[j][1] - W[i][1]) + W[i][0]) c = !c; return c; };

  /* One facade bay system per style; `k` floors start at gf */
  const skins = {
    ribbon: (put, e, q) => { const { f, l } = e; for (let k = 0; k < q.fl - 1; k++) put(q.wall, box(f, 0, -0.2, q.gf + k * q.fh - 0.1, l + 0.04, q.fh * 0.46, 0.5)); const n = Math.max(2, Math.round(l / 8)); for (let i = 0; i <= n; i++) put(i % n ? q.trim : q.wall, box(f, -l / 2 + i * l / n, -0.15, 0, i % n ? 0.45 : 1.2, q.H, 0.8)); },
    grid: (put, e, q) => { const { f, l } = e, n = Math.max(1, Math.round(l / 3.3)); for (let i = 0; i <= n; i++) put(q.wall, box(f, -l / 2 + i * l / n, -0.1, 0, 0.65, q.H, 1)); for (let k = 0; k < q.fl; k++) { const y = q.gf + k * q.fh; if (y < q.H) put(q.wall, box(f, 0, -0.1, y - 0.35, l, 0.7, 0.95)); } for (let k = 1; k < q.fl - 1; k++) for (let i = k % 2; i < n; i += 3) put(q.accent, box(f, -l / 2 + (i + 0.5) * l / n, -0.35, q.gf + (k - 1) * q.fh + 0.3, l / n - 0.6, 1, 0.12)); },
    hotel: (put, e, q) => { const { f, l } = e, n = Math.max(1, Math.round(l / 3.6)), w = l / n; for (let k = 0; k < q.fl - 1; k++) { const y = q.gf + k * q.fh; put(q.trim, box(f, 0, -0.05, y - 0.15, l + 0.05, 0.3, 0.8)); for (let i = 0; i < n; i++) { const u = -l / 2 + (i + 0.5) * w, s = (k + i) % 2 ? 1 : -1; put(q.wall, box(f, u + s * w * 0.27, -0.2, y + 0.1, w * 0.46, q.fh - 0.25, 0.55)); put(q.wall, box(f, u - s * w * 0.23, -0.25, y + 0.1, w * 0.54, 0.85, 0.45)); if (q.side && k % 2) put(shade, box(f, u - s * w * 0.2, 0.25, y + 0.15, 0.9, 0.6, 0.4)); } } for (const s of [-1, 1]) put(q.accent, box(f, s * (l / 2 - 0.5), -0.1, 0, 1, q.H, 0.9)); },
    curtain: (put, e, q) => { const { f, l } = e; for (let k = 0; k < q.fl; k++) put(q.trim, box(f, 0, -0.4, q.gf + k * q.fh - 0.15, l, 0.3, 0.5)); for (let u = -l / 2 + 0.4; u < l / 2; u += 1.65) put(q.wall, box(f, u, 0, q.gf - 0.4, 0.16, q.H - q.gf + 1.6, 0.65)); for (const s of [-1, 1]) put(q.wall, box(f, s * (l / 2 - 0.4), -0.2, 0, 0.8, q.H + 1.1, 0.8)); },
    balcony: (put, e, q) => { const { f, l } = e, n = Math.max(1, Math.round(l / 4)), w = l / n; for (let k = 0; k < q.fl - 1; k++) { const y = q.gf + k * q.fh; put(q.wall, box(f, 0, 0.25, y - 0.2, l, 0.25, 1.3)); put(k % 2 ? q.accent : q.wall, box(f, 0, 0.85, y, l - 0.1, 0.5, 0.12)); put(iron, box(f, 0, 0.85, y + 1, l - 0.1, 0.06, 0.06)); for (let i = 0; i < n; i++) if ((i + k) % 3 === 0) put(hedge, box(f, -l / 2 + (i + 0.5) * w, 0.6, y + 0.05, 1.1, 0.7, 0.4)); } for (let i = 0; i <= n; i++) put(q.wall, box(f, -l / 2 + i * w, 0.1, 0, 0.3, q.H, 1.2)); },
    deck: (put, e, q) => { const { f, l } = e, n = Math.max(2, Math.round(l / 7)); for (let k = 0; k < q.fl; k++) put(q.wall, box(f, 0, -0.1, q.gf + (k - 1) * q.fh + (k ? 0 : 0), l, 1.05, 0.2)); for (let i = 0; i <= n; i++) put(q.wall, box(f, -l / 2 + i * l / n, -0.5, 0, 0.7, q.H, 0.7)); for (let u = -l / 2 + 1; u < l / 2; u += 0.8) put(shade, box(f, u, 0.05, q.gf + 1.1, 0.08, q.H - q.gf - 1, 0.18)); },
  };

  const midrise = (b, o) => {
    const { fid, ring } = b, put = (m, g) => LMK.put(m, g, fid), H = o.H, fl = Math.max(2, o.fl), gf = Math.min(4.6, H / fl + 0.9), q = { H, fl, gf, fh: (H - gf) / (fl - 1), wall: M[o.wall] || white, trim: M[o.trim] || white, accent: M[o.accent] || M[o.wall] || white }, style = o.style || 'ribbon';
    const g = o.glass === 'teal' ? teal : glass;
    put(turf, ext([offR(ring, 1.2)], -0.15, 0.2)); put(matAndesite, ext([ring], -0.15, 0.5));
    if (style === 'deck') { for (let k = 0; k < fl; k++) put(deck, ext([safeInset(ring, 0.4)], k * q.fh, k * q.fh + 0.3)); put(dark, ext([safeInset(ring, 4)], 0.3, H - 0.4)); }
    else { put(g, ext([safeInset(ring, 1)], 0.5, gf)); put(g, ext([safeInset(ring, 0.55)], gf - 0.4, H - 0.3)); }
    put(q.wall, ext([ring], gf - 0.9, gf + 0.1)); put(q.wall, ext([ring], H - 1, H));
    const fe = front(ring, o.face);
    for (const e of sides(ring)) {
      const t = e.f.v[0] * fe.f.v[0] + e.f.v[1] * fe.f.v[1], n = Math.max(1, Math.round(e.l / 4.4));
      (skins[style] || skins.ribbon)(put, e, { ...q, side: t < 0.5 });
      for (let i = 0; i <= n; i++) put(q.wall, box(e.f, -e.l / 2 + i * e.l / n, -0.35, 0.4, 0.6, gf - 0.6, 0.7));
      if (t < -0.5) for (let i = 0; i < n; i += 2) { put(shade, box(e.f, -e.l / 2 + (i + 0.5) * e.l / n, 0.1, 0.5, 2.2, 2.4, 0.15)); put(steel, box(e.f, -e.l / 2 + (i + 0.5) * e.l / n, 0.4, 3, 1, 0.7, 0.6)); }
      if (e.l > 9 && t < 0.9) for (let i = 0; i < n; i++) put(hedge, box(e.f, -e.l / 2 + (i + 0.5) * e.l / n, 0.75, 0.1, e.l / n - 1.2, 0.75, 0.7));
    }
    crown(b, o, put, q.wall);
    /* Entrance: canopy on posts, lit soffit, doors and planters */
    const { f, l } = fe, cw = Math.min(10, l * 0.45);
    if (!o.noEntrance) {
      put(q.trim, box(f, 0, 1.7, gf - 0.9, cw, 0.45, 3.4)); put(lampLM, box(f, 0, 1.7, gf - 1, cw - 1, 0.1, 2.4)); for (const s of [-1, 1]) { put(q.accent, box(f, s * (cw / 2 - 0.4), 3, -0.1, 0.4, gf - 0.8, 0.4)); pot(...f.P(s * (cw / 2 + 0.6), 1), 0.15, s + 1); }
      put(g, box(f, 0, -0.5, 0.5, 3.2, 2.6, 0.1)); put(iron, box(f, 0, -0.44, 0.5, 0.08, 2.6, 0.08));
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const u = s * (cw / 2 + 2.2 + i * 3.4); if (Math.abs(u) < l / 2 - 1.4) put(M[['red', 'green', 'blue', 'orange'][(Math.round(l) + i) % 4]], box(f, u, 0.7, gf - 1.5, 2.6, 0.12, 1.3)); }
    }
    /* Name on the fascia or crown, and a lit blade at the corner */
    if (o.logo) { const h = Math.min(2.4, l * 0.14), w = h * 2.5, y = H - h * 0.9 - 0.3; put(white, box(f, 0, 0.35, y - h / 2 - 0.1, w + 0.4, h + 0.2, 0.3)); logo(f, 0, 0.53, y, w, h, o.logo); logo(f, 0, 3.45, gf - 0.65, 2, 0.8, o.logo); }
    if (o.sign) { const h = Math.min(H > 20 ? 1.5 : 1.0, l * 0.72 / measure3DText(o.sign, 1, 0.1)), w = measure3DText(o.sign, h, 0.1); const y = o.logo ? gf + 0.4 : H - 0.3; put(M[o.signBg] || dark, box(f, 0, 0.35, y - 0.35, w + 1.2, h + 0.7, 0.3)); text(o.t === 'gold' ? tGold : o.t === 'red' ? tRed : tWhite, o.sign, f, 0, 0.52, y, h, fid, 0.12, 0.1); }
    if (o.blade) { const s = l / 2 - 0.5; put(M[o.blade] || M.blue, box(f, s, 0.9, gf + 1, 0.35, Math.min(9, H - gf - 2), 1.4)); put(lampLM, box(f, s, 0.9, gf + 0.9, 0.4, 0.1, 1.5)); }
    if (!o.noForecourt) forecourt(ring, o.face);
  };

  /* Walk-up flats: gallery floors, stair towers, laundry and a brown gable */
  const rusun = (b, o) => {
    const { fid, ring } = b, put = (m, g) => LMK.put(m, g, fid), flip = b.o.W > b.o.L, u = flip ? b.o.v : b.o.u, L = Math.max(b.o.L, b.o.W), W = Math.min(b.o.L, b.o.W), G = frame(...b.o.P((b.o.u0 + b.o.u1) / 2, (b.o.v0 + b.o.v1) / 2), Math.atan2(u[1], u[0])), H = o.H, fl = o.fl, fh = H / fl, rise = W * 0.3;
    put(matAndesite, ext([ring], -0.15, 0.3)); put(M.cream, box(G, 0, 0, 0.2, L - 0.4, H - 0.2, W - 2.2));
    for (let k = 0; k <= fl; k++) put(M.grey, box(G, 0, 0, k * fh + (k ? -0.15 : 0), L, 0.22, W));
    for (const s of [-1, 1]) for (let k = 0; k < fl; k++) {
      put(M.cream, box(G, 0, s * (W / 2 - 0.1), k * fh, L, k ? 1 : 0.7, 0.16)); const n = Math.round(L / 3.6);
      for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * L / n, h = (i * 7 + k * 5 + (s > 0 ? 3 : 0) + o.i * 11) % 13; put(glass, box(G, x + 0.6, s * (W / 2 - 1.1), k * fh + 1, 1.2, 1.2, 0.1)); put(wood, box(G, x - 0.8, s * (W / 2 - 1.1), k * fh + 0.2, 0.85, 2, 0.1)); if (h < 6 && k) put([M.red, M.blue, white, M.orange, M.green, M.pink][h], box(G, x, s * (W / 2 + 0.05), k * fh + 0.45, 1.2, 0.85, 0.05)); else if (h === 7) put(shade, box(G, x, s * (W / 2 + 0.2), k * fh + 1.6, 0.8, 0.55, 0.35)); }
    }
    for (const x of [-L / 2 + 0.15, -L / 6, L / 6, L / 2 - 0.15]) for (const s of [-1, 1]) put(M.cream, box(G, x, s * (W / 2 - 0.3), 0, 0.3, H, 0.6));
    const sl = Math.hypot(W / 2 + 0.6, rise), th = Math.atan2(rise, W / 2 + 0.6), [cx, cz] = G.P(0, 0);
    for (const s of [-1, 1]) { put(tile.brown, new THREE.BoxGeometry(L + 1, 0.2, sl).rotateX(s * th).translate(0, H + rise / 2, s * (W / 2 + 0.6) / 2).rotateY(G.ry).translate(cx, 0, cz)); const e = front(ring, [G.u[0] * s, G.u[1] * s]); if (e) put(M.cream, upright(e.f, [[-W / 2, H], [W / 2, H], [0, H + rise - 0.1]], 0.2, -0.3)); }
    for (const t of [-0.3, 0.3]) put(M.orange, cyl(...G.P(t * L, 0), H + rise - 0.3, 1.3, 0.5, 0.5, 10));
  };
  return { M, plant: (b, H) => plant(b, (m, g) => LMK.put(m, g, b.fid), b.ring, H, Math.atan2(b.o.u[1], b.o.u[0]), Math.min(b.o.L, b.o.W), white), crown, forecourt, front, logos, midrise, props, rusun, sides, tile };
}
