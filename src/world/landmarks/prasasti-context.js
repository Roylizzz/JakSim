import { civicKit } from './civic-kit.js';
import { POLY } from './prasasti-plan.js';

// OSM w1109106082 / w1485520244 (both compiled road profiles), 2026-12-13.
// Inferred verge materials, drain slots and species. Do not turn either rear
// boundary into a public entrance. The south/east plaza belongs to the museum.
export function initPrasastiContext(ctx) {
  const { frame, ext, box } = ctx.LK;
  const { turf, deck, soil, iron } = civicKit(ctx);
  const put = (m,g) => ctx.LMK.put(m,g,-1);
  function edge(i) {
    const [x,z] = POLY[i], [x1,z1] = POLY[i+1];
    return frame(x,z,Math.atan2(z1-z,x1-x));
  }
  const west = edge(1), north = edge(4);
  const bed = (f,m,y,ring) => put(m,ext([ring.map(([u,d]) => f.P(u,-d))],-0.03,y));
  const shrubs = [];
  function tuft(f,u,d,y,s,k) {
    const [x,z] = f.P(u,-d);
    shrubs.push([x,y,z,f.a+0.22*Math.sin(u),s,s*0.71,s*0.76,0.18,0.46,0.17,k]);
  }

  // Enclek XIII converges on the wall. Trace the streetward lip separately
  // from the masonry line and keep its end returns clear of alley mouths.
  bed(west,turf,0.19,[[1.4,0.17],[1.4,7.9],[4,10.6],[38.2,8],[41.6,5.4],[41.6,0.17]]);
  const a = west.P(4,-10.6), b = west.P(38.2,-8);
  const lip = frame(...a,Math.atan2(b[1]-a[1],b[0]-a[0]));
  const len = Math.hypot(b[0]-a[0],b[1]-a[1]);
  put(deck,box(lip,len/2,0,0.02,len,0.22,0.25));
  for (const u of [6.2,25.3]) {
    put(iron,box(lip,u,-0.31,0.035,1.04,0.095,0.36));
    for (let i=-3;i<=3;i++) put(deck,box(lip,u+i*0.14,-0.31,0.13,0.055,0.028,0.35));
  }
  const trees = ctx.state.EXTRA_TREES ||= [];
  for (const [u,d,k,s] of [[7,5.9,'mahoni',0.74],[19.8,3.6,'ketapang_tier',0.7],[34,5,'angsana',0.68]]) {
    const [x,z] = west.P(u,-d);
    if (!trees.some(([tx,tz]) => Math.hypot(tx-x,tz-z)<4)) trees.push([x,z,k,s,1.1,2,0.19]);
  }
  for (const [u,d] of [[4,3],[11,7.2],[24,2],[28,6],[37,3.6]]) {
    tuft(west,u,d,0.19,0.89,'shrubPucuk');
    tuft(west,u+1.12,d+0.32,0.19,0.64,'shrubGrass');
    tuft(west,u+1.84,d-0.25,0.19,0.49,'shrubGrass');
  }

  // Only a wall toe fits beside the KONI service lane. Leave breaks for
  // drainage and keep all tree crowns and trunks off this narrow edge.
  for (const [u,v] of [[12,30],[38,56],[62,75]]) {
    bed(north,soil,0.185,[[u,0.18],[u+0.65,0.86],[v-0.6,0.86],[v,0.18]]);
    for (let i=u+1;i<v-1;i+=3.7) {
      tuft(north,i,0.55,0.185,0.45,'shrubGrass');
      tuft(north,i+0.62,0.52,0.185,0.34,'shrubGrass');
    }
  }
  if (ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('prasasti-context',shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
}
