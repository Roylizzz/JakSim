import { PENANG_ID, penangSite, penangPalette } from './penang-sirih.js';
import { buildKacangXI } from './kebon-kacang-xi.js';
import { buildWave3Hotel } from './thamrin-seven-hotels.js';
import { buildAone } from './wahid-hasyim-hotels-26.js';
import { buildTamarin, buildHorison, buildAloft, buildOria } from './thamrin-hotel-passes.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { civicKit } from './civic-kit.js';
import { streetKit } from './grogol-campus.js';
import { midriseKit } from './midrise-kit.js';
import { mkOfficialLogoMat } from './official-logos.js';
import { shopRow } from './shop-row.js';
import { flowerKit } from './street-lots.js';
import * as SB from './sabang-plan.js';

export function initSabang(ctx) {
  const { LMK, LK, REC, addDet, box, cyl, pts2, scene, stoneLM } = ctx, { frame } = LK, { car, hedge, iron, solid } = civicKit(ctx);
  const roads = REC.r.map(r => ({ w: r.w || 3, c: r.c, n: r.n, l: pts2(r.p) })), blds = REC.b.map(b => pts2(b.r[0])).filter(l => l.length > 2), lots = REC.a.filter(a => /^(pa|pi|pv)$/.test(a.t)).map(a => pts2(a.r[0]));
  const channels = (REC.w || []).filter(r => (r.id === 'w28908008' || r.id === 'w492263529') && r.p)
    .map(r => ({ w: r.w || 7.5, l: pts2(r.p) }));
  const P = SB.planSabang(roads, blds, lots, ctx.theresiaSideAprons, channels), C = P.K, KIT = midriseKit(ctx, C), { bed, pot } = flowerKit(ctx), { moto } = streetKit(ctx), site = (m, g) => LMK.put(m, g, -1);
  const tarp = solid(0x2f6f9f, 'jbTarp', 0.7), wood = solid(0x6f4a30, 'jbWood', 0.8), red = solid(0xb32227, 'maRed', 0.6);

  const archive = {
    stone: solid(0xe8e8e4, 'thHotelChalk', .48), dark: solid(0x252a32, 'thHotelDark', .55),
    tile: solid(0x9c4d3d, 'thHotelTerra', .71), red, glass: ctx.w1SkyGlass ?? ctx.w1Green,
    roof: solid(0x50545a,'thHotelMembrane',.77), paving: stoneLM,
    blue: solid(0x203548,'thHotelArcadiaBand',.55), metal: solid(0xadb9be,'thHotelMetal',.37),
    letters: solid(0xf6f3e9,'thHotelLetters',.39), leaf: ctx.matLeafL, water: ctx.w1Pool,
    panels: [0x405b74,0x516978,0x66859c,0x32465a].map((c,i)=>solid(c,'thHotelPanel'+i,.5)),
  };
  const additional = {...archive, silver:archive.metal, deck:wood, light:archive.letters};
  for (const [id, d] of Object.entries(SB.MIDRISE)) addDet(id, b => {
    if(id===PENANG_ID)return penangSite(ctx,b,penangPalette(ctx,KIT,civicKit(ctx)));
    if(id==='w495324488')return buildTamarin(ctx,b,archive);
    if(id==='w48031280')return buildHorison(ctx,b,archive);
    if(id==='w483587466')return buildAloft(ctx,b,additional);
    if(id==='w483587470')return buildAone(ctx,b,additional);
    if (id === 'w495324477') {
      /* Oria Hotel: canonical building:parts partition the parcel into the exact 35 m 8-floor tower
         (w1416868055) and the exact 11 m 3-floor annex (w1416868056) with zero horizontal overlap.
         Model both real volumes instead of one uniform underestimated shell. */
      const tower = ctx.getB?.('w1416868055'), annex = ctx.getB?.('w1416868056');
      if (tower && annex) {
        ctx.LMSKIP?.add('w1416868055');
        ctx.LMSKIP?.add('w1416868056');
        buildOria(ctx,{...tower,fid:b.fid},{...annex,fid:b.fid},additional);
        return;
      }
    }
    KIT.midrise(b, id==='w495324477' ? {...d,roof:'plant'} : d);
    if (d.roof === 'park') for (let u = b.o.u0 + 4; u < b.o.u1 - 3; u += 2.9) for (const v of [b.o.v0 + 5, b.o.v1 - 5]) { const [x, z] = b.o.P(u, v); if (Math.round(u) % 4) car(x, z, Math.atan2(b.o.v[1], b.o.v[0]), d.H + 0.08, 0); }
  });
  addDet('w155111950', b => buildWave3Hotel(ctx,b));
  addDet('w483401797', b => buildWave3Hotel(ctx,b));
  addDet('w483401803', b => buildWave3Hotel(ctx,b));
  buildKacangXI(ctx,C);
  const rows = new Map();
  for (const [id, d] of Object.entries(SB.SHOPS)) addDet(id, b => { const k = d.face + ''; if (!rows.has(k)) rows.set(k, shopRow(ctx, C, d.face)); rows.get(k).shops(b, d.units); });
  for (const [brand, gs] of KIT.logos) { const m = new THREE.Mesh(mergeGeometries(gs), mkOfficialLogoMat(ctx, brand, { mode: 'fascia', bg: '#ffffff', wPx: 384, hPx: 160 })); m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.staticFreeze = true; m.receiveShadow = true; scene.add(m); }

  for (const [x, z, a] of P.streets.hedges) { const f = frame(x, z, a); site(stoneLM, box(f, 0, 0, -0.15, 4.8, 0.42, 1.2)); site(hedge, box(f, 0, 0, 0.25, 4.5, 0.6, 0.95)); }
  for (const [x, z, a, i] of P.streets.beds) bed(frame(x, z, a), 0, 0, 0.2, 4.2, 1.1, i);
  for (const [x, z, a, i] of P.streets.parterres) { const f = frame(x, z, a); bed(f, 0, 0, 0.15, 3.4, 1.4, i); if (i % 4 === 1) KIT.props.putBenchAndBins(...f.P(0, -2), a, 0.1); }
  // The live corridor already fitted these beds against rendered BRT,
  // station ramps and pedestrian crossings. Keep the isolated-area fallback.
  if (!ctx.thamrinMedianOwned) P.median.forEach(([x, z, d], i) => {
    const f = frame(x, z, Math.PI / 2), w = Math.min(2.2, d * 1.5); bed(f, 0, 0, 0.15, 4.4, w, i);
    if (d > 2.6) for (const v of [1.1 - d, d - 1.1]) site(hedge, box(f, 0, v, 0.05, 4.6, 0.65, 0.55));
    if (z < 330 && z > 60 && d > 2.2 && i % 2 === 0) (ctx.state.EXTRA_TREES ||= []).push([x, z + 2.7, i % 4 ? 'palem' : 'tabebuya', 0.85, 0.9, 2]);
  });
  for (const [x, z, a, i] of P.alley) {
    const f = frame(x, z, a);
    switch (i % 5) {
      case 0: pot(x, z, 0.15, i); pot(...f.P(0.8, 0), 0.15, i + 2); break;
      case 1: moto(x, z, a, 1); break;
      case 2: site(tarp, cyl(x, z, 0.1, 0.85, 0.28, 0.3, 10)); break;
      case 3: site(wood, box(f, 0, 0, 0.1, 1.5, 0.42, 0.4)); pot(...f.P(1.2, 0), 0.15, i); break;
      default: site(wood, box(f, 0, 0, 0.5, 1.3, 0.7, 0.6)); for (const u of [-0.55, 0.55]) site(iron, box(f, u, 0, 0.1, 0.06, 2, 0.06)); site(i % 2 ? tarp : red, box(f, 0, 0, 2.05, 1.7, 0.07, 1));
    }
  }
  (ctx.state.EXTRA_TREES ||= []).push(...P.streets.trees.map(([x, z, sp, sc]) => [x, z, sp, sc, 0.9, 2]));
}
