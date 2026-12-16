import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { civicKit } from './civic-kit.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { noTree } from './banteng-precinct.js';
import { mkOfficialLogoMat } from './official-logos.js';
import { initPecenonganHalte } from './pecenongan-halte.js';
import { roofGear } from './roof-gear.js';
import { shopRow } from './shop-row.js';
import { flowerKit } from './street-lots.js';
import { measure3DText, mk3DChannelMat } from './text-3d.js';
import * as JC from './juanda-corridor-plan.js';

export function initJuandaCorridor(ctx) {
  const { LMK, LK, REC, addDet, box, cyl, edges, ext, lampLM, orient, patch, pts2, rep, scene, spireM, stoneLM } = ctx, { frame, hollowParapet, offR, polyLimasan, safeInset } = LK;
  const K = civicKit(ctx), { asph, car, civicBlock, colonial, cream, deck, glass, hedge, iron, maroon, outFrame, outward, pave, solid, text, white } = K;
  const props = createJakartaUrbanProps(ctx), { bed, pot } = flowerKit(ctx), site = (m, g) => LMK.put(m, g, -1);
  const slate = solid(0x34373b, 'maSlate', 0.72), terra = solid(0x8c4a35, 'juTile', 0.82), steel = solid(0xaab2b8, 'reSteel', 0.4, 0.45), shade = solid(0x8c8f8c, 'lbLouver', 0.7), line = solid(0xe9eae4, 'reLine', 0.7), gold = solid(0xc9a145, 'juBrass', 0.4, 0.5), navy = solid(0x274a7e, 'juNavy', 0.5, 0.15), yellow = solid(0xc9992b, 'jcCrane', 0.55), mud = solid(0x7a6650, 'jcMud', 0.95), raw = solid(0x9a9890, 'jcRaw', 0.9), hoard = solid(0x3c6f8f, 'jcHoard', 0.6, 0.2), red = solid(0xb32227, 'maRed', 0.6), green = solid(0x3f6f62, 'jcGreen', 0.6);
  initPecenonganHalte(ctx);
  const tGold = mk3DChannelMat(patch, rep, 'juGold', 0xd2a132, 'vec3(1.3, 0.95, 0.4)'), tWhite = mk3DChannelMat(patch, rep, 'juWhite', 0xf4f4f0, 'vec3(1.2, 1.2, 1.15)');
  const tiles = { maroon, slate, terra }, walls = [white, cream, solid(0x9fa5a6, 'jcGrey', 0.7), solid(0xb08d6c, 'jcClay', 0.78), solid(0x8f9a8c, 'jcSage', 0.75)];
  const roads = REC.r.map(r => ({ w: r.w || 3, c: r.c, n: r.n, l: pts2(r.p) })), blds = REC.b.map(b => b._juandaForecourtFill ? null : pts2(b.r[0])).filter(l => l?.length > 2), lots = REC.a.filter(a => /^(pa|pi|pv)$/.test(a.t)).map(a => pts2(a.r[0]));
  const water = REC.a.find(a => a.id === 'w28706633'); if (!water) return;
  const canal = orient([pts2(water.r[0])])[0], P = JC.planCorridor(roads, blds, lots, canal), C = P.K;
  (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(...noTree([JC.SITE]));

  const rows = new Map(), row = face => rows.get(face + '') || rows.set(face + '', shopRow(ctx, C, face)).get(face + '');
  const front = (ring, face) => edges(ring, 4).map(q => ({ l: q.l, f: outward(q, ring) })).sort((p, q) => q.l * (q.f.v[0] * face[0] + q.f.v[1] * face[1]) - p.l * (p.f.v[0] * face[0] + p.f.v[1] * face[1]))[0];
  /* Paved forecourt from the facade to the footway, with parking where it is deep enough */
  const lot = (b, face, build) => {
    build(); const e = front(b.ring, face), f = e.f; let d = 0;
    for (let v = 1; v < 22; v += 0.6) { if ([-0.42, -0.2, 0, 0.2, 0.42].some(t => { const p = f.P(t * e.l, v); return C.road(...p) < 2.6 || C.bld(...p) < Math.min(v - 0.5, 2.2); })) break; d = v; }
    for (const q of edges(b.ring, 5)) { const g = outward(q, b.ring); let w = 0; if (Math.abs(g.v[0] - f.v[0]) + Math.abs(g.v[1] - f.v[1]) < 0.1) continue; for (let v = 0.8; v < 5; v += 0.6) { if ([-0.45, -0.25, 0, 0.25, 0.45].some(t => { const p = g.P(t * q.l, v); return C.road(...p) < 1.6 || C.bld(...p) < Math.min(v - 0.5, 0.8); })) break; w = v; } if (w > 1) site(pave, box(g, 0, w / 2, -0.15, q.l, 0.29, w)); }
    if (d < 1.4) return; site(pave, box(f, 0, d / 2, -0.15, e.l, 0.33, d));
    const n = Math.floor((e.l - 3) / 2.9);
    if (d > 6.4) for (let i = 0; i < n; i++) { if (i === n >> 1) continue; const u = (i - (n - 1) / 2) * 2.9, [x, z] = f.P(u, d - 2.7); for (const s of [-1.45, 1.45]) site(line, box(f, u + s, d - 2.7, 0.15, 0.1, 0.06, 4.8)); if ((i * 5 + Math.round(e.l)) % 3) car(x, z, f.ry + Math.PI / 2, 0.18, i); }
    for (let u = -e.l / 2 + 1; u < e.l / 2; u += 4.6) if (Math.abs(u) > 3) pot(...f.P(u, d > 6.4 ? 0.9 : d - 0.6), 0.18, Math.round(u) & 3);
  };
  const logos = new Map();
  const logo = (f, u, v, y, w, h, brand) => { const [x, z] = f.P(u, v); (logos.get(brand) || logos.set(brand, []).get(brand)).push(new THREE.PlaneGeometry(w, h).rotateY(f.ry).translate(x, y, z)); };
  const sign = (b, face, y, o) => {
    const e = front(b.ring, face), put = (m, g) => LMK.put(m, g, b.fid);
    if (o.logo) { const h = Math.min(2.2, e.l * 0.16), w = h * 2.6; put(white, box(e.f, 0, 0.6, y - h / 2, w + 0.4, h + 0.3, 0.3)); logo(e.f, 0, 0.78, y + 0.15, w, h, o.logo); }
    else if (o.sign) { const h = Math.min(1.1, e.l * 0.8 / measure3DText(o.sign, 1, 0.1)); put(navy, box(e.f, 0, 0.5, y - 0.35, measure3DText(o.sign, h, 0.1) + 1.2, h + 0.7, 0.25)); text(tWhite, o.sign, e.f, 0, 0.66, y, h, b.fid, 0.12, 0.1); }
    return e;
  };
  const canopy = (b, f, w) => { const put = (m, g) => LMK.put(m, g, b.fid); put(white, box(f, 0, 1.9, 3.7, w, 0.5, 3.4)); put(lampLM, box(f, 0, 1.9, 3.6, w - 1, 0.1, 2.4)); for (const u of [-w / 2 + 0.5, w / 2 - 0.5]) put(white, box(f, u, 3.2, -0.1, 0.45, 3.9, 0.45)); };
  const office = (b, face, o) => {
    civicBlock(b, { H: o.H, floors: o.fl, roof: 'flat', wall: o.wall === 'cream' ? cream : walls[(Math.round(b.o.L * 3) + b.fid) % 5] }); const put = (m, g) => LMK.put(m, g, b.fid);
    const e = sign(b, face, o.H - 1.9, o), f = e.f, n = Math.max(2, Math.round(e.l / 4.4)); canopy(b, f, Math.min(9, e.l * 0.4));
    roofGear(ctx, K, put, b.ring, o.H + 0.06, f.ry, { step: 13, shade, steel, skip: (u, v) => Math.hypot(u, v) < 8 });
    for (let i = 0; i < n; i++) { const u = -e.l / 2 + (i + 0.5) * e.l / n; for (let y = 5.4, k = 0; y < o.H - 3; y += 3.5, k++) { put(white, box(f, u, 0.35, y - 1.2, e.l / n - 0.8, 0.14, 0.7)); if ((i + k) % 3 === 0) put(shade, box(f, u + 0.8, 0.4, y - 1.05, 0.9, 0.6, 0.45)); } }
  };
  const house = (b, face, o) => { colonial(b, { H: o.H, rise: 3.6, tile: tiles[o.tile] || terra }); const e = sign(b, face, Math.min(4.6, o.H - 2), o); if (e.l > 14) canopy(b, e.f, 7); };
  const showroom = (b, face) => {
    const put = (m, g) => LMK.put(m, g, b.fid), e = front(b.ring, face), f = e.f, H = 8.4; colonial(b, { H, rise: 4.4, tile: solid(0xb4a58c, 'jcTan', 0.8) });
    put(glass, box(f, 0, 0.5, 0.3, e.l - 3, 5, 0.3)); for (let u = -e.l / 2 + 2; u < e.l / 2 - 1; u += 4) put(steel, box(f, u, 0.75, 0.2, 0.2, 5.2, 0.2)); put(white, box(f, 0, 1, 5.4, e.l, 2.6, 1.8)); put(red, box(f, 0, 1.95, 5.5, e.l, 0.3, 0.1)); logo(f, -e.l * 0.2, 1.93, 6.9, 5.2, 2, 'toyota'); logo(f, e.l * 0.25, 1.93, 6.9, 4.4, 1.7, 'astra');
  };
  const mosque = (b, H, isGold) => {
    const { ring, fid } = b, put = (m, g) => LMK.put(m, g, fid), xs = ring.map(p => p[0]), zs = ring.map(p => p[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, z = (Math.min(...zs) + Math.max(...zs)) / 2, R = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) / 2, dome = isGold ? gold : white;
    put(stoneLM, ext([ring], -0.15, 0.6)); put(cream, ext([safeInset(ring, 0.5)], 0.5, H)); put(white, ext([ring], H - 0.8, H)); put(deck, ext([safeInset(ring, 0.5)], H, H + 0.08)); put(white, hollowParapet(ring, H - 0.1, H + 1, 0, 0.35));
    for (const e of edges(ring, 5)) { const f = outward(e, ring), n = Math.max(1, Math.round(e.l / 3.6)); for (let i = 0; i <= n; i++) put(white, box(f, -e.l / 2 + i * e.l / n, -0.15, 0, 0.5, H - 0.4, 0.6)); for (let i = 0; i < n; i++) { const u = -e.l / 2 + (i + 0.5) * e.l / n, [px, pz] = f.P(u, -0.4); put(green, box(f, u, -0.4, 1.4, 1.7, H - 5, 0.16)); put(green, new THREE.CylinderGeometry(0.85, 0.85, 0.16, 16).rotateX(Math.PI / 2).rotateY(f.ry).translate(px, H - 3.6, pz)); put(white, box(f, u, -0.3, 1.2, 2, 0.16, 0.3)); } }
    const r = R * 0.42, D = (px, pz, rr, y) => { put(cream, cyl(px, pz, y, rr * 0.5, rr * 1.06, rr * 1.06, 20)); put(dome, new THREE.SphereGeometry(rr, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.58).scale(1, 1.12, 1).translate(px, y + rr * 0.75, pz)); put(gold, cyl(px, pz, y + rr * 1.8, rr * 0.5, 0.09, 0.03, 6)); };
    D(x, z, r, H); for (const a of [-1, 1]) for (const c of [-1, 1]) D(x + a * R * 0.66, z + c * R * 0.66, r * 0.28, H);
    const mx = Math.max(...xs) - 1.6, mz = Math.max(...zs) - 1.6; put(white, cyl(mx, mz, -0.1, H + 12, 1.1, 0.9, 10)); put(cream, cyl(mx, mz, H + 7, 0.6, 1.7, 1.7, 10)); put(dome, new THREE.SphereGeometry(1.1, 14, 8).scale(1, 1.3, 1).translate(mx, H + 12.6, mz));
  };

  addDet('w155097985', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 14, fl: 4, wall: 'cream', sign: 'DPPK JIWASRAYA' })));
  addDet('w497574308', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 10.5, tile: 'maroon' })));
  addDet('w497574338', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 7, tile: 'maroon', sign: 'PIONEER' })));
  addDet('w497574311', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 14, fl: 4, sign: 'KPPU' })));
  addDet('w497574336', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 7, tile: 'slate' })));
  addDet('w497574309', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 10.5, fl: 3 })));
  addDet('w497575124', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 10.5, fl: 3, sign: 'PPATK' })));
  addDet('w497574340', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 17.5, fl: 5, sign: 'PPATK' })));
  addDet('w508353756', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 7 })));
  addDet('w497575130', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 7, tile: 'maroon' })));
  addDet('w497575134', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 7, tile: 'maroon', sign: 'ASURANSI JIWASRAYA' })));
  addDet('w497575132', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 10.5, tile: 'maroon' })));
  addDet('w497575135', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 7, tile: 'maroon' })));
  addDet('w492968959', b => lot(b, [-1, 0], () => house(b, [-1, 0], { H: 7, sign: 'BAYU BUANA TRAVEL' })));
  addDet('w153742388', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ n: 'BUTIK EMAS ANTAM', c: 'white', t: 'gold', roof: 'flat', h: 10.5, open: 1 }])));
  addDet('w498186177', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 10.5, tile: 'terra', sign: 'SANTA MARIA' })));
  addDet('w496626545', b => lot(b, [-1, 0], () => house(b, [-1, 0], { H: 8, tile: 'terra' })));
  addDet('w496626624', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ n: 'SARI BUNDO', c: 'white', sign: 'green', t: 'gold', roof: 'zinc', h: 8, open: 1, k: 1.4 }, { c: 'white', roof: 'zinc', h: 8 }, { c: 'cream', roof: 'zinc', h: 8, awn: 'blue' }])));
  addDet('w492968908', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ n: 'KFC', c: 'white', sign: 'red', roof: 'flat', h: 14, open: 1, awn: 'red' }])));
  addDet('w492968941', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ n: 'BTN SYARIAH', c: 'white', sign: 'blue', roof: 'flat', h: 10.5, open: 1 }])));
  addDet('w492968950', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 9, tile: 'maroon', logo: 'mandiri' })));
  addDet('w496626539', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 10.5, fl: 3, logo: 'dbs' })));
  addDet('w1395678431', b => lot(b, [0, 1], () => showroom(b, [0, 1])));
  addDet('w1395678439', b => lot(b, [1, 0], () => office(b, [1, 0], { H: 10.5, fl: 3 })));
  addDet('w497610983', b => lot(b, [-1, 0], () => row([-1, 0]).shops(b, [{ c: 'white', roof: 'flat', h: 10.5, open: 1 }])));
  addDet('w497611207', b => lot(b, [-1, 0], () => row([-1, 0]).shops(b, [{ n: 'SINAR MATAHARI', c: 'yellow', sign: 'yellow', t: 'red', h: 7.4, open: 1 }])));
  addDet('w497611028', b => lot(b, [-1, 0], () => row([-1, 0]).shops(b, [{ c: 'cream', h: 7, awn: 'red' }])));
  addDet('w497611081', b => lot(b, [-1, 0], () => row([-1, 0]).shops(b, [{ n: 'KULINER', c: 'white', sign: 'red', t: 'gold', h: 10.5, roof: 'flat', open: 1, awn: 'red' }, { n: 'PECENONGAN', c: 'cream', sign: 'red', t: 'gold', h: 9, open: 1, awn: 'yellow' }])));
  addDet('w1395678441', b => lot(b, [-1, 0], () => row([-1, 0]).shops(b, [{ c: 'grey', h: 7.2, awn: 'tile' }])));
  addDet('w497611189', b => lot(b, [-1, 0], () => row([-1, 0]).shops(b, [{ c: 'white', roof: 'flat', h: 10.5 }, { c: 'cream', h: 9, awn: 'green' }])));
  addDet('w497611015', b => lot(b, [-1, 0], () => row([-1, 0]).shops(b, [{ n: 'PROMEC', c: 'white', t: 'dark', sign: 'white', h: 7.4, open: 1 }])));
  addDet('w497611126', b => lot(b, [-1, 0], () => row([-1, 0]).shops(b, [{ c: 'yellow', roof: 'flat', h: 10.5 }, { c: 'white', h: 9, open: 1 }])));
  addDet('w1395678433', b => lot(b, [1, 0], () => row([1, 0]).shops(b, [{ n: 'DIESEL ONE', c: 'grey', sign: 'black', roof: 'flat', h: 8 }])));
  addDet('w1395678435', b => lot(b, [1, 0], () => office(b, [1, 0], { H: 14, fl: 4, logo: 'bsi' })));
  addDet('w498186168', b => lot(b, [1, 0], () => row([1, 0]).shops(b, [{ n: 'DANAMON', c: 'white', sign: 'orange', roof: 'flat', h: 10.5, open: 1 }])));
  addDet('w497611222', b => lot(b, [-1, 0], () => office(b, [-1, 0], { H: 14, fl: 4 })));
  addDet('w497611007', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 8, tile: 'maroon', sign: 'HAPPY DAY' })));
  addDet('w153748552', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 17.5, fl: 5, sign: 'KPPN JAKARTA I', wall: 'cream' })));
  addDet('w497611041', b => mosque(b, 10.5, 1));
  addDet('w497575122', b => mosque(b, 8, 0));
  addDet('w496626590', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 14, fl: 4, logo: 'mandiri' })));
  addDet('w497611228', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 8, tile: 'slate', logo: 'uob' })));
  addDet('w497610997', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ c: 'cream', h: 7, awn: 'tile', open: 1 }])));
  addDet('w497611240', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ n: 'ROYAL PERMAI', c: 'white', sign: 'blue', h: 7.4, roof: 'flat', open: 1 }])));
  addDet('w497611156', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ n: 'AJAG IJIG', c: 'green', sign: 'black', t: 'gold', h: 7, open: 1, awn: 'tile' }])));
  addDet('w497611074', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ c: 'white', h: 7.8, roof: 'flat' }])));
  addDet('w497610995', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ n: 'PIZZA HUT', c: 'white', sign: 'red', roof: 'flat', h: 10.5, open: 1, awn: 'red' }])));
  addDet('w502240940', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 14, fl: 4, sign: 'OK BANK' })));
  addDet('w502240933', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ c: 'white', roof: 'flat', h: 8, open: 1 }, { c: 'grey', roof: 'zinc', h: 7 }])));
  addDet('w502240931', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 10.5, fl: 3 })));
  addDet('w502240929', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 17, fl: 5, sign: 'ASABA' })));
  addDet('w502240926', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 10.5, fl: 3, sign: 'SAMAFITRO' })));
  addDet('w153748547', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ n: 'SOTO AMBENGAN', c: 'yellow', sign: 'green', t: 'gold', h: 8, open: 1, awn: 'yellow' }])));
  addDet('w502240906', b => lot(b, [0, 1], () => row([0, 1]).shops(b, [{ n: 'SARI MINANG', c: 'white', sign: 'green', t: 'gold', h: 9, roof: 'flat', open: 1, k: 1.3 }, { c: 'cream', h: 8, awn: 'tile' }])));
  addDet('w121706046', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 7, tile: 'terra' })));
  addDet('w493608162', b => lot(b, [0, -1], () => office(b, [0, -1], { H: 10.5, fl: 3 })));
  addDet('w493608157', b => lot(b, [0, -1], () => office(b, [0, -1], { H: 21, fl: 6, logo: 'bri' })));
  addDet('w493608158', b => lot(b, [0, -1], () => row([0, -1]).shops(b, [{ n: 'COTO MAKASSAR', c: 'cream', sign: 'red', t: 'gold', h: 8, open: 1, awn: 'red' }, { c: 'white', roof: 'flat', h: 10 }])));
  addDet('w497574305', b => lot(b, [-1, 0], () => row([-1, 0]).shops(b, [{ c: 'white', h: 13.4, roof: 'flat', awn: 'red' }, { c: 'cream', h: 12.6, roof: 'flat', awn: 'blue', open: 1 }, { c: 'grey', h: 14, roof: 'zinc', awn: 'green', n: 'RICE BOWL', sign: 'red' }, { c: 'white', h: 11.8, roof: 'dark', awn: 'tile', open: 1 }, { c: 'yellow', h: 13.4, roof: 'flat', awn: 'red' }, { c: 'cream', h: 12.6, roof: 'tile', awn: 'blue', open: 1 }, { c: 'white', h: 14, roof: 'flat', awn: 'green' }, { c: 'white', h: 11.8, roof: 'flat', awn: 'tile', open: 1 }, { c: 'cream', h: 13.4, roof: 'zinc', awn: 'red' }, { c: 'grey', h: 12.6, roof: 'dark', awn: 'blue', open: 1 }, { c: 'white', h: 14, roof: 'flat', awn: 'green' }, { c: 'yellow', h: 11.8, roof: 'tile', awn: 'tile', open: 1 }, { c: 'cream', h: 13.4, roof: 'flat', awn: 'red' }])));
  addDet('w497574347', b => lot(b, [-1, 0], () => row([-1, 0]).shops(b, [{ n: 'TOTO SUHARTO', c: 'white', sign: 'blue', roof: 'flat', h: 14 }, { c: 'cream', roof: 'flat', h: 13, open: 1 }, { c: 'grey', roof: 'flat', h: 14.6 }])));
  addDet('w497574313', b => lot(b, [-1, 0], () => office(b, [-1, 0], { H: 14, fl: 4 })));
  addDet('w497574314', b => lot(b, [0, 1], () => house(b, [0, 1], { H: 8, tile: 'slate', sign: 'BEST INN HOTEL' })));
  addDet('w155097984', b => lot(b, [0, 1], () => office(b, [0, 1], { H: 14, fl: 4 })));

  for (const [brand, gs] of logos) { const m = new THREE.Mesh(mergeGeometries(gs), mkOfficialLogoMat(ctx, brand, { mode: 'fascia', bg: '#ffffff', wPx: 384, hPx: 160 })); m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.staticFreeze = true; m.receiveShadow = true; scene.add(m); }

  /* Harmoni skyline: plant on the bare tower roofs */
  for (const [id, up] of [['w501899081', 1.9], ['w121986299', 0.2]]) { const b = REC.b.find(q => q.id === id); if (!b) continue; const ring = orient(b.r.map(pts2))[0]; roofGear(ctx, K, site, ring, b.h + up, 0.2, { step: 12, shade, steel }); }

  /* Canal banks: railing, clipped hedge, flower troughs, lamps and shade trees */
  for (const [x, z, a] of P.rails) { const f = frame(x, z, a); for (const y of [0.55, 1.1]) site(iron, box(f, 0, 0, y, 4.4, 0.06, 0.06)); for (let u = -2.2; u < 2.2; u += 0.55) site(iron, box(f, u, 0, 0.1, 0.04, 1, 0.04)); site(stoneLM, box(f, -2.2, 0, -0.1, 0.34, 1.4, 0.34)); }
  for (const [x, z, a, i] of P.hedges) { const f = frame(x, z, a); for (let k = 0; k < 3; k++) site(hedge, box(f, (k - 1) * 1.45, 0, 0, 1.42, 0.75 + ((k + i) & 1) * 0.2, 1.05)); if (i % 3 === 0) site(hedge, new THREE.IcosahedronGeometry(0.75, 0).translate(x, 1, z)); }
  for (const [x, z, a, i] of P.beds) bed(frame(x, z, a), 0, 0, 0.1, 4, 1, i);
  for (const [x, z, a] of P.lamps) props.putHeritageLamp(x, z, 0.1, a);

  /* Building site on Jl. Juanda IV: hoarding, frame under construction, tower crane */
  {
    const S = orient([JC.SITE])[0], f = frame(-599, -1884, -Math.PI / 2 + 0.02); site(mud, ext([S], -0.15, 0.16));
    for (const e of edges(S, 3)) { const g = outward(e, S), n = Math.round(e.l / 4); for (let i = 0; i < n; i++) { const u = -e.l / 2 + (i + 0.5) * e.l / n, p = g.P(u, 0); if (C.road(...p) < 0.6 || C.bld(...p) < 0.6) continue; site(i % 3 ? hoard : white, box(g, u, 0, 0, e.l / n - 0.04, 2.4, 0.08)); site(steel, box(g, u, -0.1, 0, 0.08, 2.5, 0.08)); } }
    const bays = [-32, -24, -16, -8, 0, 8, 16, 24], okAt = (u, v) => { const p = f.P(u, v); return C.bld(...p) > 1.5 && C.road(...p) > 1.5; };
    for (let k = 0; k < 4; k++) { const L = [56, 56, 48, 32][k], u0 = -32 + L / 2, y = 0.2 + k * 3.8; if (k < 4) site(raw, box(f, u0, 0, y + 3.5, L + 1, 0.32, 19)); for (const u of bays) if (u <= -32 + L) for (const v of [-8.6, -2.9, 2.9, 8.6]) if (okAt(u, v)) { site(raw, box(f, u, v, y, 0.6, 3.6, 0.6)); if (k === 3) for (const d of [-0.18, 0.18]) site(iron, cyl(...f.P(u + d, v + d), y + 3.6, 1.4, 0.03, 0.03, 4)); } }
    for (let u = -30; u < 24; u += 3) for (const v of [-9.8, 9.8]) site(steel, cyl(...f.P(u, v), 0.1, 14, 0.05, 0.05, 5)); for (let y = 2; y < 14; y += 2) for (const v of [-9.8, 9.8]) site(steel, box(f, -3, v, y, 54, 0.06, 0.06)); for (const v of [-9.9, 9.9]) site(green, box(f, -14, v, 4, 30, 7.4, 0.05));
    const [cx, cz] = JC.CRANE, g = frame(cx, cz, 1.05), H = 44; site(raw, box(g, 0, 0, -0.1, 4.6, 1.1, 4.6));
    for (const a of [-0.8, 0.8]) for (const c of [-0.8, 0.8]) site(yellow, box(g, a, c, 1, 0.2, H, 0.2)); for (let y = 2; y < H; y += 1.8) { for (const c of [-0.8, 0.8]) { site(yellow, box(g, 0, c, y, 1.7, 0.12, 0.12)); site(yellow, box(g, c, 0, y, 0.12, 0.12, 1.7)); } }
    site(white, box(g, 1.6, 0, H - 2, 1.6, 2.2, 1.6)); site(yellow, box(g, 0, 0, H + 1, 1.2, 6, 1.2));
    for (const c of [-0.6, 0.6]) { site(yellow, box(g, 14, c, H + 1, 42, 0.16, 0.16)); } site(yellow, box(g, 14, 0, H + 2.1, 42, 0.16, 0.16)); for (let u = -6; u < 35; u += 1.5) { site(yellow, box(g, u, 0, H + 1, 0.1, 1.1, 1.3)); } site(raw, box(g, -6, 0, H - 0.8, 2.6, 2.2, 1.8));
    for (const [x1, y1] of [[32, H + 2.2], [-6, H + 2.2]]) { const a = new THREE.Vector3(...[g.P(0, 0)].flatMap(p => [p[0], H + 7, p[1]])), c = new THREE.Vector3(...[g.P(x1, 0)].flatMap(p => [p[0], y1, p[1]])), l = a.distanceTo(c); site(iron, new THREE.BoxGeometry(0.1, l, 0.1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize())).translate((a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2)); }
    site(iron, box(g, 24, 0, H - 22, 0.06, 23, 0.06)); site(raw, box(g, 24, 0, H - 23, 2.4, 1, 1)); site(red, box(g, 0, 0, H + 7, 0.4, 0.4, 0.4));
    for (let i = 0; i < 4; i++) { const h = frame(-590, -1832 - (i >> 1) * 6.4, 0); site(i & 1 ? white : hoard, box(h, 0, 0, 0.16 + (i & 1) * 2.5, 6, 2.4, 2.5)); site(glass, box(h, 0, 1.27, 1.1 + (i & 1) * 2.5, 3, 0.9, 0.04)); } for (const [x, z, r] of [[-604, -1829, 2.6], [-609, -1834, 2]]) site(mud, new THREE.ConeGeometry(r, r * 0.7, 10).translate(x, 0.1 + r * 0.35, z));
  }

  /* Streets: hedges, beds, trees and benches */
  for (const [x, z, a] of P.streets.hedges) { const f = frame(x, z, a); site(stoneLM, box(f, 0, 0, -0.15, 4.8, 0.42, 1.2)); for (let k = 0; k < 3; k++) site(hedge, box(f, (k - 1) * 1.5, 0, 0.25, 1.48, 0.55 + (k & 1) * 0.12, 0.95)); }
  for (const [x, z, a, i] of P.streets.beds) bed(frame(x, z, a), 0, 0, 0.2, 4.2, 1.1, i);
  for (const [x, z, a, i] of P.streets.parterres) { const f = frame(x, z, a); bed(f, 0, 0, 0.15, 3.4, 1.4, i); if (i % 4 === 1) props.putBenchAndBins(...f.P(0, -2), a, 0.1); }
  (ctx.state.EXTRA_TREES ||= []).push(...[...P.streets.trees, ...P.trees].map(([x, z, sp, sc]) => [x, z, sp, sc, 0.9, 2]));
}
