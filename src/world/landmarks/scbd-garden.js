import { placeWestwayBed } from '../vegetation/scbd-westway-refuge.js';
import { senopatiForecourt } from '../streetscape/senopati-verges.js';
import { scbdPlantingMask } from '../vegetation/scbd-planting-mask.js';
import { placeScbdPublicVerges } from './scbd-public-verges.js';
import { placeScbdGardens } from './scbd-mapped-gardens.js';
import { clearance } from './grogol-campus-plan.js';
import { placeParkVerge } from './scbd-lot8-planting.js';
import { civicKit } from './civic-kit.js';
import { createJakartaUrbanProps } from './jakarta-urban-props.js';
import { mkOfficialLogoMat, mountLogoOnFrame } from './official-logos.js';
import { flowerKit } from './street-lots.js';
import { mk3DChannelMat } from './text-3d.js';
import * as SP from './scbd-garden-plan.js';

export function initScbdGarden(ctx) {
  const { LMK, REC, addDet, box, cyl, ext, lampLM, patch, pts2, rep, stoneLM } = ctx;
  const { frame, hollowParapet, safeInset, edges } = ctx.LK;
  const K = civicKit(ctx), { brick, cream, deck, glass, hedge, iron, outFrame, outward, solid, text, turf, white } = K, { bed, pot } = flowerKit(ctx), props = createJakartaUrbanProps(ctx);
  const matAndesite = solid(0x474b51, 'sgAndesite', 0.7), black = solid(0x1f2123, 'sgBlack', 0.5), terracotta = solid(0xa4543a, 'sgTerra', 0.75);
  const warm = mk3DChannelMat(patch, rep, 'sgWarm', 0xf4efe2, 'vec3(1.35, 1.1, 0.7)'), site = (m, g) => LMK.put(m, g, -1);
  const rings = new Map(REC.b.map(b => [b.id, pts2(b.r[0])]));
  const roads = REC.r.map(r => ({ w: r.w || 3, c: r.c, l: pts2(r.p) })), lots = REC.a.filter(a => /^(pa|pi|pv|wa)$/.test(a.t)).map(a => pts2(a.r[0]));
  const blds = [...rings.values()].filter(l => l.length > 2);
  const spatial = clearance(roads,blds,{ ...SP.ZONE, z:[4180,SP.ZONE.z[1]] });
  const nativeBeds = scbdPlantingMask(ctx);
  const plan = SP.planGarden(roads,blds,lots,id=>rings.get(id),spatial);
  // Northern Gunawarman forecourts. Generic 5m-offset troughs and
  // automatic palms used to sit across the vehicle thresholds.
  const elsewhere = ([x,z]) => !nativeBeds.owns(x,z) && !senopatiForecourt(x,z)
    && !(z>5245 && z<5490 && Math.abs(x+Math.max(2206.5,2210.5-.028*(z-5265)))<13);

  for (const [x, z, a, i] of plan.beds.filter(elsewhere)) {
    const f = frame(x, z, a); bed(f, 0, 0, 0.22, 4.2, 1.1, i);
    if (i % 3 === 0) props.putBenchAndBins(...f.P(3.6, 0), a, 0.22);
    if (i % 4 === 1) { site(stoneLM, cyl(...f.P(-3, 0), -0.1, 0.75, 0.55, 0.65, 12)); site(hedge, cyl(...f.P(-3, 0), 0.6, 0.8, 0.5, 0.2, 10)); }
  }
  for (const [x, z, a, i] of plan.parterres.filter(elsewhere)) {
    const f = frame(x, z, a);
    site(stoneLM, cyl(x, z, -0.15, 0.5, 2.6, 2.6, 20)); site(turf, cyl(x, z, 0.3, 0.14, 2.45, 2.45, 20));
    for (const [u, v, q] of [[0, 0, 0], [0, 1.2, 0], [0, -1.2, 0]]) bed(f, u, v, 0.42, q === 0 && v === 0 ? 3.8 : 2.8, 0.7, i + 1 + Math.round(v), false);
    if (i % 3 === 0) site(hedge, cyl(x, z, 0.4, 1.5, 0.45, 0.12, 8));
  }
  for (const [x, z, nx, nz, id] of plan.monuments) {
    const f = outFrame(x, z, nx, nz);
    site(matAndesite, box(f, 0, 0, -0.15, 4.4, 0.5, 1.5)); site(black, box(f, 0, 0, 0.35, 3.4, 2.3, 0.5)); site(lampLM, box(f, 0, 0.3, 0.36, 3.2, 0.06, 0.06));
    mountLogoOnFrame(ctx, f, 0, 0.27, 1.5, 3, 1.9, 0, mkOfficialLogoMat(ctx, id, { mode: 'fascia', bg: '#f3f1ea', wPx: 384, hPx: 240 }), { label: id });
    bed(f, 0, 1.5, 0.22, 4.4, 1, Math.abs(Math.round(x)));
  }
  (ctx.state.EXTRA_TREES ||= []).push(...plan.trees.filter(elsewhere).map(([x, z, sp, sc]) => [x, z, sp, sc, 0.9, 2]));

  placeParkVerge(ctx,plan.park);
  placeScbdGardens(ctx,nativeBeds,spatial,lots,rings.has('w1244186471'));
  placeScbdPublicVerges(ctx,nativeBeds,spatial,lots);
  placeWestwayBed(ctx);

  /* SOL Collective Space */
  addDet('w498714763', ({ fid, ring }) => {
    const H = 8.4, put = (m, g) => LMK.put(m, g, fid);
    put(matAndesite, ext([ring], -0.15, 0.4)); put(glass, ext([safeInset(ring, 0.7)], 0.4, H - 0.3)); put(cream, ext([ring], 3.9, 5)); put(cream, ext([ring], H - 0.9, H)); put(deck, ext([safeInset(ring, 0.3)], H - 0.1, H + 0.06)); put(white, hollowParapet(ring, H - 0.1, H + 0.9, 0.05, 0.35));
    for (const e of edges(ring, 4)) {
      const f = outward(e, ring), n = Math.max(2, Math.round(e.l / 3.4));
      for (let i = 0; i <= n; i++) put(brick, box(f, -e.l / 2 + i * e.l / n, -0.2, 0.2, 0.55, H - 0.6, 0.7));
      for (let i = 0; i < n; i++) put(terracotta, box(f, -e.l / 2 + (i + 0.5) * e.l / n, 0.5, 3.2, e.l / n - 0.8, 0.1, 1.2));
      if (e.l > 9) { const name = f.v[1] > 0.5 ? 'SUBFORM' : f.v[1] < -0.5 ? 'EMILIA BAR ITALIANO' : 'SOL'; put(black, box(f, 0, 0.12, 4.05, e.l * 0.92, 1, 0.24)); text(warm, name, f, 0, 0.24, 4.25, Math.min(0.66, e.l * 0.8 / name.length), fid, 0.14); text(warm, 'SOL COLLECTIVE SPACE', f, 0, 0.05, H - 0.72, Math.min(0.5, e.l * 0.8 / 20), fid, 0.1); for (const s of [-1, 0, 1]) pot(...f.P(s * e.l * 0.36, 1.3), 0.24, 3 + s); }
    }
  });
}
