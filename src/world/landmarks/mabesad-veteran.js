import * as THREE from 'three';
import { civicKit } from './civic-kit.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { noTree } from './banteng-precinct.js';
import { roofGear } from './roof-gear.js';
import { flowerKit } from './street-lots.js';
import { shopRow } from './shop-row.js';
import * as MP from './mabesad-plan.js';
import { veteranCanal } from './veteran-i-canal.js';
import { veteranRear, veteranRetail, sriwijaya, veteranMaterials } from './veteran-i.js';

export function initMabesadVeteran(ctx) {
  const { BID, LMK, LK, ORN, REC, addDet, box, cyl, edges, ext, goldM, lampLM, orient, patch, pts2, rep, spireM, stoneLM } = ctx, { frame, hollowParapet, offR, polyLimasan, safeInset } = LK;
  const K = civicKit(ctx), { asph, car, colonial, cream, deck, glass, hedge, iron, outFrame, outward, pave, porch, solid, teal, text, turf, white } = K;
  const props = createJakartaUrbanProps(ctx), { bed, pot } = flowerKit(ctx);
  const slate = solid(0x34373b, 'maSlate', 0.72), terra = solid(0x8c4a35, 'juTile', 0.82), track = solid(0x9c4636, 'lbClay', 0.9), gA = solid(0x3f7a30, 'reGrassA', 0.92), gB = solid(0x4b8a38, 'reGrassB', 0.92), line = solid(0xe9eae4, 'reLine', 0.7), dark = solid(0x2a2725, 'maDark', 0.4, 0.2), shade = solid(0x8c8f8c, 'lbLouver', 0.7), steel = solid(0xaab2b8, 'reSteel', 0.4, 0.45), brick = solid(0x93493a, 'maBrick', 0.85), gold = solid(0xc9a145, 'juBrass', 0.4, 0.5), red = solid(0xb32227, 'maRed', 0.6), membrane = solid(0xd9d6cb, 'maTent', 0.65), granite = solid(0x4b4d4f, 'maGranite', 0.75), shutter = solid(0x6f7274, 'maShutter', 0.55, 0.3);
  const site = (m, g) => LMK.put(m, g, -1), area = id => { const a = REC.a.find(q => q.id === id); return a && pts2(a.r[0]); };
  const roads = REC.r.map(r => ({ w: r.w || 3, c: r.c, n: r.n, l: pts2(r.p) })), blds = REC.b.map(b => pts2(b.r[0])).filter(l => l.length > 2), lots = REC.a.filter(a => /^(pa|pi|pv|wa)$/.test(a.t)).map(a => pts2(a.r[0]));
  const oval = orient([area('w493611538')])[0], P = MP.planMabesad(roads, blds, lots, oval);
  const { paint, t } = shopRow(ctx, P.K, [1, 0]), { tGold } = t;
  (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(...noTree([MP.grow(oval, 10), MP.COURT, MP.PARADE, MP.NORTH_LOT]));

  /* Parade field: apron, six-lane track, striped turf */
  site(asph, ext([offR(oval, 8)], -0.15, 0.17)); for (const W of [MP.PARADE, MP.NORTH_LOT]) site(asph, ext([orient([W])[0]], -0.15, 0.175)); site(pave, ext([orient([MP.COURT])[0]], -0.15, 0.19));
  site(stoneLM, ext([offR(oval, 0.4)], -0.15, 0.24)); site(track, ext([oval], -0.1, 0.34)); for (let k = 1; k < 6; k++) site(line, hollowParapet(safeInset(oval, k * 1.2), 0.3, 0.46, 0, 0.14));
  { const inner = safeInset(oval, 7.4), d = [0.069, -0.9976], U = inner.map(p => p[0] * d[0] + p[1] * d[1]), lo = Math.min(...U), hi = Math.max(...U), n = 18; site(line, ext([offR(inner, 0.16)], 0.1, 0.46)); for (let k = 0; k < n; k++) { const W = MP.band(inner, d, lo + (hi - lo) * k / n, lo + (hi - lo) * (k + 1) / n); if (W.length > 2) site(k & 1 ? gA : gB, ext([orient([W])[0]], 0.1, 0.58)); } }
  for (const [x, z] of [[154, -1478.6], [150, -1634]]) { site(stoneLM, cyl(x, z, -0.1, 0.9, 1.5, 1.7, 8)); site(spireM, cyl(x, z, 0.8, 15, 0.11, 0.06, 8)); const f = frame(x, z, 0); site(red, box(f, 1.4, 0, 14.4, 2.6, 0.8, 0.05)); site(white, box(f, 1.4, 0, 13.6, 2.6, 0.8, 0.05)); }
  { const f = frame(114.6 + 8, -1556, Math.atan2(-100, 12)); if (P.K.road(122.6, -1556) > 3) { site(white, box(f, 0, 0, 0, 14, 1, 4)); site(membrane, box(f, 0, 0, 4.4, 15, 0.25, 5)); for (const u of [-6.6, 6.6]) for (const v of [-1.7, 1.7]) site(steel, cyl(...f.P(u, v), 0.9, 3.6, 0.1, 0.1, 6)); } }
  for (const [x, z] of [[118, -1520], [118, -1592], [178.5, -1526], [182.5, -1596]]) { if (P.K.road(x, z) < 1.2 || P.K.bld(x, z) < 1.2) continue; site(steel, cyl(x, z, -0.1, 15, 0.22, 0.12, 8)); const a = Math.atan2(148 - x, -1556 - z), f = frame(x, z, -a); site(iron, box(f, 0, 0, 14.4, 4.4, 0.16, 0.3)); for (let u = -1.8; u <= 1.8; u += 1.2) { site(iron, box(f, u, 0, 14.6, 0.9, 0.7, 0.5)); for (const v of [-0.27, 0.27]) site(lampLM, box(f, u, v, 14.65, 0.75, 0.55, 0.06)); } }
  for (let i = 0; i < oval.length; i += Math.max(1, Math.round(oval.length / 14))) { const q = MP.grow(oval, 5)[i]; if (P.K.road(...q) > 1.2 && P.K.bld(...q) > 1.5) props.putHeritageLamp(...q, 0.17, 0); }
  const park = (a, b, n, yaw) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (P.K.bld(x, z) < 2.9 || P.K.road(x, z) < 1.6) continue; const f = frame(x, z, yaw); for (const u of [-1.35, 1.35]) site(line, box(f, 0, u, 0.15, 4.8, 0.05, 0.1)); if ((i * 7) % 5) car(x, z, yaw, 0.2, i); } };
  park([142, -1633], [186, -1633], 15, Math.PI / 2); park([142, -1643], [178, -1643], 12, Math.PI / 2); park([181, -1530], [189, -1600], 22, 0.1);

  /* Long command slab beside the field: white floor bands over recessed glazing, flat plant roof */
  addDet('w493611539', ({ fid, ring }) => {
    const put = (m, g) => LMK.put(m, g, fid), H = 30, gf = 4.6, fh = 3.6, yaw = Math.atan2(-106, 14);
    put(granite, ext([ring], -0.15, 0.6)); put(glass, ext([safeInset(ring, 2)], 0.6, gf)); put(glass, ext([safeInset(ring, 1.1)], gf, H - 0.6));
    for (let y = gf - 0.5; y < H - 1.5; y += fh) { put(white, ext([ring], y, y + 1.55)); put(white, ext([offR(ring, 0.35)], y + 1.55, y + 1.7)); }
    put(white, ext([offR(ring, 0.3)], H - 1.6, H)); put(deck, ext([safeInset(ring, 0.4)], H - 0.1, H + 0.08)); put(white, hollowParapet(ring, H - 0.1, H + 1.2, 0, 0.4));
    for (const e of edges(ring, 2)) { const f = outward(e, ring), n = Math.max(1, Math.round(e.l / 3.2)); for (let i = 0; i <= n; i++) { put(white, box(f, -e.l / 2 + i * e.l / n, -0.45, 0, i % 3 ? 0.28 : 0.6, H - 1, 0.7)); if (e.l > 40 && i < n) { put(shade, box(f, -e.l / 2 + (i + 0.5) * e.l / n, -0.3, gf + 1.6 + (i % 7) * fh, 1.1, 0.7, 0.5)); if (i % 2) put(hedge, box(f, -e.l / 2 + (i + 0.5) * e.l / n, 1.1, 0.1, 2.2, 0.8, 0.8)); } } }
    roofGear(ctx, K, put, ring, H + 0.08, yaw, { step: 12, shade, steel, skip: (u, v) => Math.abs(u) < 9 && Math.abs(v) < 8 });
    const G = frame(202, -1550, yaw); put(white, box(G, 0, 0, H, 15, 4.4, 10)); put(shade, box(G, 0, 0, H + 1.2, 15.3, 1.8, 10.3)); put(deck, box(G, 0, 0, H + 4.4, 15.8, 0.25, 10.8)); put(spireM, cyl(...G.P(0, 0), H + 4.6, 11, 0.2, 0.06, 8));
    const w = edges(ring, 40).map(e => outward(e, ring)).sort((a, b) => a.v[0] - b.v[0])[0];
    if (w) { text(tGold, 'MARKAS BESAR TNI ANGKATAN DARAT', w, 0, 0.45, H - 1.35, 1.35, fid, 0.2, 0.14); put(white, box(w, 0, 3, gf - 0.2, 14, 0.7, 6)); for (const u of [-6, 6]) put(white, box(w, u, 5.4, -0.1, 0.9, gf, 0.9));
      for (const [u] of MP.CANOPIES) { const uu = u + (u < 0 ? -6 : 6), [x, z] = w.P(uu, 5); put(membrane, new THREE.ConeGeometry(5.2, 3.2, 4, 1).rotateY(Math.PI / 4 + w.ry).translate(x, 5.9, z)); put(steel, cyl(x, z, -0.1, 8, 0.14, 0.08, 8)); for (const a of [-1, 1]) for (const b of [-1, 1]) put(steel, cyl(...w.P(uu + a * 3.5, 5 + b * 3.5), -0.1, 4.5, 0.08, 0.08, 6)); } }
  });

  const lantern = (put, ring, y) => { const W = safeInset(ring, 11), h = 2; if (!W || W.length < 4) return; put(white, ext([W], y - 1, y + h)); put(glass, ext([offR(W, 0.08)], y + 0.5, y + h - 0.5)); for (const e of edges(W, 2)) { const f = outward(e, W), n = Math.max(1, Math.round(e.l / 3)); for (let i = 0; i <= n; i++) put(white, box(f, -e.l / 2 + i * e.l / n, 0.1, y - 0.5, 0.4, h + 0.4, 0.3)); } put(slate, polyLimasan(W, y + h, 2.6, 0.8, 8, 5)); };
  /* South range: dark glass tower at the west end, white colonial range under a dark hip roof */
  addDet('w292266501', ({ fid }) => {
    const put = (m, g) => LMK.put(m, g, fid), S = [[126.5, -1415], [195.5, -1407.5]], N = [[130.5, -1451.5], [199.5, -1444]], pt = (t, s) => [0, 1].map(k => (S[0][k] + (S[1][k] - S[0][k]) * t) * (1 - s) + (N[0][k] + (N[1][k] - N[0][k]) * t) * s);
    const rect = (a, b, c = 0, d = 1) => orient([[pt(a, c), pt(b, c), pt(b, d), pt(a, d)]])[0], T = rect(0, 0.28, 0.12, 0.8), M = rect(0.35, 1), link = rect(0.27, 0.36, 0.25, 0.7), fr = (t, s) => { const [x, z] = pt(t, s), [a, b] = [pt(0, s), pt(1, s)]; return outFrame(x, z, -(b[1] - a[1]), b[0] - a[0]); };
    put(glass, ext([link], -0.1, 7)); put(white, ext([offR(link, 0.2)], 7, 7.7));
    const TH = 42; put(granite, ext([offR(T, 0.5)], -0.15, 1)); put(glass, ext([safeInset(T, 0.5)], 1, TH)); for (let y = 5; y < TH; y += 3.7) put(dark, ext([T], y, y + 0.9));
    for (const e of edges(T, 3)) { const f = outward(e, T), n = Math.max(2, Math.round(e.l / 4)); for (let i = 0; i <= n; i++) put(dark, box(f, -e.l / 2 + i * e.l / n, -0.05, 0, i % n ? 0.5 : 1.3, TH + 0.4, 0.8)); put(gold, box(f, 0, 0.2, TH - 0.6, e.l, 0.5, 0.5)); put(gold, box(f, 0, 0.2, 5, e.l, 0.3, 0.4)); }
    put(deck, ext([safeInset(T, 0.3)], TH, TH + 0.1)); put(dark, hollowParapet(T, TH, TH + 1.2, 0, 0.4));
    { const A = fr(0.14, 0.12); for (const u of [-4.6, 4.6]) { put(dark, new THREE.CylinderGeometry(4, 4, 18, 20, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).rotateY(A.ry).translate(A.P(u, -11)[0], TH + 0.6, A.P(u, -11)[1])); put(gold, new THREE.TorusGeometry(4, 0.22, 6, 20, Math.PI).rotateY(A.ry).translate(A.P(u, -1.9)[0], TH + 0.6, A.P(u, -1.9)[1])); } put(white, box(A, 0, 3, 5, 12, 0.6, 6)); for (const u of [-5, 5]) put(dark, box(A, u, 5.2, -0.1, 0.8, 5.2, 0.8)); }
    const xs = M.map(p => p[0]), zs = M.map(p => p[1]), o = Object.assign(frame((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2, Math.atan2(7.5, 69)), { L: 45, W: 36.7 });
    colonial({ fid, ring: M, o }, { H: 12.8, rise: 6, tile: slate }); lantern(put, M, 18.8);
    const F = fr(0.675, 0); porch(F, { w: 16, d: 5, h: 7, rise: 2.6, cols: 6, back: 4, tile: slate, fid }); put(brick, box(F, 0, 0.35, 9.8, 7, 4.2, 0.4)); ORN.garuda(F, 0, 0.75, 11.6, 0.9, fid);
    const L0 = fr(0.675, -0.38); site(stoneLM, box(L0, 0, 0, -0.15, 9, 1.4, 1.2)); text(tGold, 'MABES TNI AD', L0, 0, 0.62, 0.45, 0.62, -1, 0.1);
  });
  addDet('w28756545', b => lantern(colonial(b, { H: 13, rise: 6, tile: slate }), orient([b.ring])[0], 19));
  addDet('w157489869', b => colonial(b, { H: 7.6, rise: 3.4, tile: terra }));
  addDet('w1582448702', b => colonial(b, { H: 6.4, rise: 1.7, tile: slate }));

  /* North block: green glass face with the army crest looking down the field */
  addDet('w153748551', ({ fid, ring }) => {
    const put = (m, g) => LMK.put(m, g, fid), H = 36; put(granite, ext([ring], -0.15, 1)); put(glass, ext([safeInset(ring, 0.7)], 1, H - 1)); for (let y = 4.4; y < H - 2; y += 3.6) put(white, ext([ring], y, y + 1.4)); put(white, ext([offR(ring, 0.25)], H - 1.8, H)); put(deck, ext([safeInset(ring, 0.4)], H - 0.1, H + 0.08)); put(white, hollowParapet(ring, H, H + 1.2, 0, 0.4));
    for (const e of edges(ring, 4)) { const f = outward(e, ring), n = Math.round(e.l / 3.4), S = f.v[1] > 0.8; for (let i = 0; i <= n; i++) put(white, box(f, -e.l / 2 + i * e.l / n, -0.05, 0, i % n ? 0.4 : 1.4, H - 0.4, 0.7));
      if (S) { put(teal, box(f, 0, 0.35, 5, e.l - 3, H - 6.4, 0.5)); for (let u = -e.l / 2 + 2.4; u < e.l / 2 - 2; u += 2) put(paint.green, box(f, u, 0.62, 5, 0.16, H - 6.4, 0.16)); put(gold, new THREE.CylinderGeometry(4.6, 4.6, 0.4, 28).rotateX(Math.PI / 2).rotateY(f.ry).translate(...[f.P(0, 0.85)].flatMap(p => [p[0], 24, p[1]]))); put(paint.green, new THREE.CylinderGeometry(4, 4, 0.5, 28).rotateX(Math.PI / 2).rotateY(f.ry).translate(...[f.P(0, 0.9)].flatMap(p => [p[0], 24, p[1]]))); ORN.garuda(f, 0, 1.3, 23.6, 1.8, fid); text(tGold, 'KARTIKA EKA PAKSI', f, 0, 0.75, 16.4, 1, fid); put(white, box(f, 0, 2.6, 4, 12, 0.6, 5)); for (const u of [-5, 5]) put(white, box(f, u, 4.6, 0, 0.8, 4, 0.8)); }
      else for (let i = 0; i < n; i += 2) put(shade, box(f, -e.l / 2 + (i + 0.5) * e.l / n, 0.2, 6.2 + (i % 5) * 3.6, 1, 0.7, 0.45)); }
    roofGear(ctx, K, put, ring, H + 0.08, 0.1, { step: 9, shade, steel });
  });
  /* the ministry slabs to the west keep their shells and gain roofs and bases */
  for (const [id, H] of [['w153748556', 28], ['w121706058', 56]]) {
    const b = REC.b.find(r => r.id === id) || REC.p.find(r => r.id === id); if (!b) continue; const ring = orient(b.r.map(pts2))[0], fid = BID.get(id) ?? -1, put = (m, g) => LMK.put(m, g, fid);
    roofGear(ctx, K, put, ring, H + 0.1, 0.1, { step: 10, shade, steel }); for (const e of edges(ring, 8)) { const f = outward(e, ring), n = Math.max(1, Math.round(e.l / 5)); put(white, ext([ring], 4, 4.5)); for (let i = 0; i < n; i++) if (i !== n >> 1 && P.K.road(...f.P(-e.l / 2 + (i + 0.5) * e.l / n, 1.3)) > 0.8) put(hedge, box(f, -e.l / 2 + (i + 0.5) * e.l / n, 1.2, 0.1, e.l / n - 1.4, 0.8, 0.9)); put(stoneLM, box(f, 0, 0.3, -0.1, e.l, 0.9, 0.5)); }
  }

  /* East-facing street fronts, registered once per OSM owner. */
  const materials = veteranMaterials(ctx, paint, t, terra, slate);
  veteranCanal(ctx,materials);
  const front = b => veteranRetail(ctx,b,b.r.id,materials);
  addDet('w493611541', front);
  addDet('w493611559', front);
  addDet('w493611549', front);
  addDet('w493611550', front);
  addDet('w492891278', front);
  addDet('w493611560', b => { const put = colonial(b, { H: 4.4, rise: 2.6, tile: terra, wall: paint.grey }), e = edges(b.ring, 8).map(q => ({ l: q.l, f: outward(q, b.ring) })).sort((p, q) => q.l * q.f.v[0] - p.l * p.f.v[0])[0]; put(paint.grey, box(e.f, 0, 0.2, 0, e.l, 3.4, 0.4)); ['turq', 'green', 'yellow', 'blue'].forEach((c, i) => { for (let k = 0; k < 4; k++) put(paint[c], new THREE.CylinderGeometry(0.3 + k * 0.12, 0.3 + k * 0.12, 0.04, 6).rotateX(Math.PI / 2).rotateY(e.f.ry).translate(...[e.f.P(-8 + i * 5 + k * 0.5, 0.43 + k * 0.01)].flatMap(p => [p[0], 1.1 + (k * 7 + i) % 3 * 0.5, p[1]]))); }); });
  const annex = b => veteranRear(ctx,b,materials);
  addDet('w493611540', annex);
  addDet('w493611542', annex);
  addDet('w493611543', annex);
  addDet('w493611545', annex);
  addDet('w493611546', annex);
  addDet('w493611547', annex);
  addDet('w493611551', annex);
  addDet('w493611552', annex);
  addDet('w493611553', annex);
  addDet('w493611555', annex);
  addDet('w493611556', annex);
  addDet('w493611557', annex);
  addDet('w493611558', annex);
  addDet('w493611563', annex);
  const hotel = b => sriwijaya(ctx,b,b.r.id,materials);
  addDet('w493611561', hotel);
  addDet('w493611562', hotel);
  addDet('w493611564', hotel);

  /* Compound fence: granite plinth, spear rails, white pillars with a black plaque and gold finial, bunting, gate piers at every driveway */
  P.fences.forEach((run, k) => {
    const sg = k ? -1 : 1; run.forEach((p, i) => {
      const q = run[i + 1], f = frame(p.x, p.z, p.a), open = !p.ok, edge = p.ok && ((run[i - 1] && !run[i - 1].ok) || (q && !q.ok)), big = edge ? 1.5 : 1.15, h = edge ? 3.7 : 2.9;
      if (open) return;
      site(white, box(f, 0, 0, -0.15, big, h, big)); site(white, box(f, 0, 0, h - 0.15, big + 0.3, 0.22, big + 0.3)); for (const s of [-1, 1]) { site(dark, box(f, 0, s * big / 2, h - 1.1, big * 0.55, 0.55, 0.06)); site(dark, box(f, 0, s * big / 2, 0.5, big * 0.55, 1, 0.06)); site(gold, box(f, 0, s * (big / 2 + 0.02), 0.8, 0.28, 0.34, 0.08)); }
      site(gold, new THREE.OctahedronGeometry(0.42, 0).scale(1, 0.8, 1).translate(p.x, h + 0.42, p.z)); site(lampLM, new THREE.SphereGeometry(0.17, 8, 6).translate(p.x, h + 0.85, p.z));
      if (edge) { const other = run[i - 1] && !run[i - 1].ok ? -1 : 1; site(dark, box(f, other * 2.4, sg * -0.5, 0.3, 3.4, 0.7, 0.1)); for (const y of [1.6, 2.5]) site(iron, box(f, other * 2.4, sg * -0.5, y, 3.4, 0.09, 0.1)); site(gold, cyl(...f.P(other * 2.4, sg * -0.5), 1.75, 0.6, 0.02, 0.02, 4)); for (let u = 0.9; u < 4; u += 0.35) site(iron, box(f, other * u, sg * -0.5, 0.3, 0.05, 2.3, 0.05)); }
      if (!q || !q.ok) return;
      const L = Math.hypot(q.x - p.x, q.z - p.z), g = frame((p.x + q.x) / 2, (p.z + q.z) / 2, Math.atan2(q.z - p.z, q.x - p.x)); site(granite, box(g, 0, 0, -0.15, L, 0.85, 0.45)); for (const y of [0.85, 2.05]) site(iron, box(g, 0, 0, y, L, 0.08, 0.07)); for (let u = -L / 2 + 0.75; u < L / 2 - 0.6; u += 0.24) site(iron, box(g, u, 0, 0.7, 0.04, 1.75, 0.04)); site(gold, box(g, 0, 0, 2.45, L - 1.2, 0.04, 0.05));
      for (const [y, m, hh] of [[1.55, red, 0.35], [1.2, white, 0.35]]) site(m, box(g, 0, sg * 0.3, y, L - 1.5, hh, 0.04));
      for (let s = 0; s < 2; s++) { const u = -L / 4 + s * L / 2, [x, z] = g.P(u, sg * 2.6); if (P.K.road(x, z) > 2.2) site(brick, box(g, u, sg * 2.6, -0.15, L / 2 + 0.1, 0.4, 4.2)); }
      if (i % 4 === 2) { const [x, z] = g.P(0, sg * 3); if (P.K.road(x, z) > 1) pot(x, z, 0.25, i); }
    });
  });
  for (const [x, z, a, i] of P.beds) bed(frame(x, z, a), 0, 0, 0.18, 3.4, 1.2, i);
  for (const [x, z, a] of P.lamps) props.putHeritageLamp(x, z, 0.1, a);
  for (const [u, v] of [[-26, 0], [-12, 0], [12, 0], [26, 0]]) { const f = frame(160 + u, -1396.5 + u * -0.02, 0); if (P.K.road(160 + u, -1396.5) > 3) { site(stoneLM, box(f, 0, v, -0.15, 9, 0.5, 4)); site(turf, box(f, 0, v, 0.2, 8.5, 0.25, 3.5)); bed(f, 0, 1.2, 0.35, 7.6, 0.8, u & 7, false); P.trees.push([160 + u, -1396.5, 'palem', 0.8]); } }

  /* Streets and lawns */
  for (const [x, z, a] of P.streets.hedges) { const f = frame(x, z, a); site(stoneLM, box(f, 0, 0, -0.15, 4.8, 0.42, 1.2)); for (let k = 0; k < 3; k++) site(hedge, box(f, (k - 1) * 1.5, 0, 0.25, 1.48, 0.55 + (k & 1) * 0.12, 0.95)); }
  for (const [x, z, a, i] of P.streets.beds) bed(frame(x, z, a), 0, 0, 0.2, 4.2, 1.1, i);
  for (const [x, z, a, i] of P.streets.parterres) { const f = frame(x, z, a); bed(f, 0, 0, 0.15, 3.4, 1.4, i); site(hedge, box(f, 0, 1.2, 0.1, 3.6, 0.6, 0.5)); if (i % 4 === 1) props.putBenchAndBins(...f.P(0, -2), a, 0.1); }
  (ctx.state.EXTRA_TREES ||= []).push(...[...P.streets.trees, ...P.trees].map(([x, z, sp, sc]) => [x, z, sp, sc, 0.9, 2]));
}
