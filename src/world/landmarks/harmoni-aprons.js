import { civicKit } from './civic-kit.js';
import { parkVehicle } from '../../sim/parked-cars.js';

// North frontage between service ways w676197054 / w676164045 and w497546914.
// https://www.google.com/maps/@-6.16916,106.8188,185m/data=!3m1!1e3
// https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=-6.16950,106.81860&heading=357
// Satellite: west paved parking / lawn pocket, east shade over hardstanding.
// Apr 2025 street: dark pickets, piers, red-tip hedge and white entry booth.
// Inferred bay counts, dimensions, species. No claims on either shop row.
export function initHarmoniAprons(ctx) {
  const roads = ctx.REC.r || [];
  if (!['w676197054','w676164045','w497546914'].every(id=>roads.some(r=>r.id===id))) return;
  const { frame, ext, box } = ctx.LK;
  const { deck, pave, white, iron, soil, turf, glass, asph, cream } = civicKit(ctx);
  const put = (m,g) => ctx.LMK.put(m,g,-1);
  const slab = (f,m,y0,y1,w) => put(m,ext([w.map(p=>f.P(...p))],y0,y1));
  const beam = (f,m,u,v,y,l,h,d) => put(m,box(f,u,v,y,l,h,d));
  const west = frame(-1022.5,-1566.5,Math.atan2(-15.5,45.5));
  const east = frame(-958,-1578,Math.atan2(-37.5,51));
  const y = 0.326;
  const trees = ctx.state.EXTRA_TREES ||= [], shrubs = [];
  function tree(f,u,v,sp,s,h) {
    const [x,z] = f.P(u,v);
    if (!trees.some(([a,b])=>Math.hypot(x-a,z-b)<3.5)) trees.push([x,z,sp,s,1.1,2,h]);
  }
  function hedge(f,u,v,s) {
    const [x,z] = f.P(u,v);
    shrubs.push([x,y+0.08,z,f.a,1.03,1.46*s,0.86,0.23,0.42,0.125,'shrubPucuk']);
  }

  // Taper to the 2 m sidewalk reserve. Open the ends to the service drives;
  // leave a continuous aisle and an unobstructed east return by the booth.
  slab(west,pave,0.045,y,[[-2,3],[0,1.85],[42.2,1.85],[46,4.8],[46,18.1],[44.5,19.95],
    [26,18.87],[-5.8,16.88],[-6.7,15.5],[-4.5,7]]);
  slab(east,deck,0.045,y,[[4,5],[8,1.94],[21,2.45],[25,2.55],[53,2.05],[56,3.7],
    [55,10.95],[36,14.98],[13.8,14.23],[9.6,12.6]]);
  function stalls(v,start,n,filled,sign) {
    const d=2.68;
    for (let i=0;i<=n;i++) {
      const u=start+i*d;
      beam(west,white,u,v,y,0.085,0.024,4.88);
      if (i===n) continue;
      beam(west,deck,u+d/2,v+sign*2.36,y,1.56,0.135,0.18);
      if (filled.includes(i)) parkVehicle(ctx,...west.P(u+d/2,v-sign*0.16),-west.a-sign*Math.PI/2,y);
    }
  }
  stalls(4.62,3,13,[0,1,3,5,6,8,9,10,12],-1);
  stalls(13.8,10.4,10,[0,2,3,5,7,8],1);
  slab(west,turf,y,y+0.087,[[-4,14.7],[-2.8,12.6],[6.1,12.6],[8.5,14.4],[8.5,15.98],[-4,15.42]]);
  tree(west,2.5,14.35,'ketapang_tier',0.85,y+0.087);

  // Piers and open steel bays face the boulevard, not the service grid.
  function fence(f,u0,v0,u1,v1) {
    const a=f.P(u0,v0), b=f.P(u1,v1);
    const line=frame(...a,Math.atan2(b[1]-a[1],b[0]-a[0]));
    const l=Math.hypot(u1-u0,v1-v0), n=Math.round(l/4.8);
    beam(line,soil,l/2,-0.65,y,l,0.08,0.93);
    beam(line,deck,l/2,0,y,l,0.27,0.22);
    for (const h of [0.4,1.26]) beam(line,iron,l/2,0,y+h,l,0.072,0.06);
    for (let i=0;i<=n;i++) {
      const u=i*l/n;
      beam(line,cream,u,0,y,0.34,1.44,0.34);
      beam(line,deck,u,0,y+1.44,0.45,0.095,0.45);
      if (i<n) for(let j=1;j<12;j++) beam(line,iron,u+j*l/n/12,0,y+0.29,0.041,1.1,0.045);
    }
    for(let d=0.52;d<l-0.28;d+=0.95) hedge(line,d,-0.65,1+0.08*Math.sin(d*1.2));
  }
  fence(west,-4.7,16.66,38.1,19.19);
  fence(east,13.9,13.76,35.4,14.48);
  fence(east,36.4,14.45,54,10.77);

  // Guard's glazing faces the vehicle throat on the east. Narrow plinth,
  // corner posts, recessed glazing and projecting visor share one rotation.
  const booth=frame(...west.P(40.3,16.8),west.a+0.055);
  beam(booth,deck,0,0,y,2.9,0.14,3.16);
  beam(booth,white,0,0,y+0.14,2.36,0.94,2.42);
  beam(booth,glass,0,0,y+1.08,2.23,1.37,2.29);
  for(const u of [-1.08,1.08]) for(const v of [-1.11,1.11])
    beam(booth,white,u,v,y+1.08,0.19,1.37,0.19);
  beam(booth,iron,0,0,y+2.45,2.46,0.09,2.53);
  beam(booth,white,0.17,0,y+2.54,3.53,0.22,3.21);
  beam(booth,asph,0.17,0,y+2.76,3.29,0.055,2.97);

  // Isolated paved-side wells leave walking space on the service edge.
  for(const [u,v,k,s] of [[12,9,'mahoni',0.94],[18,11.1,'angsana',1.03],
    [24.6,8.4,'ketapang_tier',1.12],[31.5,11.4,'mahoni',0.94],
    [37.8,8.6,'angsana',1.02],[45.4,9.45,'ketapang_tier',1.03],[51.6,7.1,'mahoni',0.92]]) {
    const pit=frame(...east.P(u,v),east.a);
    slab(pit,soil,y,y+0.06,[[-1,-0.6],[-0.65,-1],[0.7,-1],[1,-0.55],[1,0.64],[0.6,1],[-0.72,1],[-1,0.57]]);
    tree(east,u,v,k,s,y+0.06);
  }
  if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('harmoni-aprons',shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
}
