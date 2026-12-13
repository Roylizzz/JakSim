import { tubeBetween } from '../arch/tectonic-kernel.js';
import { civicKit } from './civic-kit.js';

// Google Street View 23 Jl. Petojo Enclek XIII, Aug 2024, heading 100/196:
// east: rendered masonry and capped piers, iron above, low open drain;
// through road: asphalt with no centerline, one short traffic-calming hump;
// west: plot thresholds come right up to the street, not a continuous sidewalk.
// Only model the photographed wall run; put no fence across access or gang mouths.
export const ENCLEK_IV = 'w28934603';
export const ENCLEK_XIII = 'w1109106082';
export const FRONTAGE = Object.freeze({ sample: [-1066.8, -1189.7], range: [-7, 7], hump: 4.9 });
export function enclekRoadSample(pl, x, z) {
  let best = { d: Infinity, s: 0 };
  for (let i=1; i<pl.p.length; i++) {
    const a=pl.p[i-1], b=pl.p[i], dx=b[0]-a[0], dz=b[1]-a[1], l=Math.hypot(dx,dz);
    if (!l) continue;
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(l*l)));
    const d=Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
    if (d < best.d) best={d,s:pl.c[i-1]+t*l};
  }
  return best;
}

export function initEnclekCivicEdge(ctx) {
  const { ROADS, roadIntel, LK, LMK, REC, Qd, pts2 }=ctx;
  const rd=ROADS?.find(r=>r.r.id===ENCLEK_XIII && !r.r.y);
  if (!rd || !roadIntel) return;
  const {pl,r,y0}=rd, p=enclekRoadSample(pl,...FRONTAGE.sample);
  if (p.d>5 || p.s<8 || p.s>pl.L-8) return;
  const { white, cream, iron, deck, solid }=civicKit(ctx);
  const yellow=solid(0xae914b,'enclek-hump-yellow',0.89);
  const asphalt=solid(0x505050,'enclek-hump-asphalt',0.9);
  const keep={excludeIds:new Set([r.id]),driveOnly:false,maxDist:6};
  const half=r.w/2;
  const near=REC.b.flatMap(b=>{
    const raw=b.r?.[0];
    if(!raw?.length || Math.hypot(raw[0]*Qd-FRONTAGE.sample[0],raw[1]*Qd-FRONTAGE.sample[1])>110) return [];
    return [pts2(raw)];
  });
  function free(x,z) {
    if(roadIntel.minGroundEdgeClearance(x,z,keep)<1.4) return false;
    return !near.some(ring=>{
      let inside=false;
      for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const a=ring[i],b=ring[j];
        if((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
      }
      return inside;
    });
  }
  const frame=(s)=>{
    const [x,z,dx,dz]=pl.at(s);
    return { f:LK.frame(x,z,Math.atan2(dz,dx)), east:dz>0?-1:1 };
  };
  const put=(m,g)=>LMK.put(m,g,-1);
  let previous=false;
  for(let a=FRONTAGE.range[0]; a<=FRONTAGE.range[1]-2.8; a+=2.8){
    const {f,east}=frame(p.s+a+1.4);
    const wall=east*(half+1.22), drain=east*(half+0.71);
    if(![-1.42,0,1.42].every(u=>[wall,drain].every(v=>free(...f.P(u,v))))){previous=false;continue;}
    put(iron,LK.box(f,0,drain,y0-0.02,2.77,0.022,0.53));
    for(const side of [-1,1]) put(deck,LK.box(f,0,drain+side*0.28,y0-0.03,2.77,0.13,0.13));
    put(cream,LK.box(f,0,wall,y0-0.08,2.8,0.86,0.29));
    put(white,LK.box(f,0,wall,y0+0.76,2.79,0.09,0.39));
    for(const y of [y0+0.91,y0+1.49]) put(iron,LK.box(f,0,wall,y,2.76,0.044,0.065));
    for(let u=-1.19;u<1.3;u+=0.24) put(iron,LK.box(f,u,wall,y0+0.82,0.035,0.75,0.043));
    for(const u of previous?[1.4]:[-1.4,1.4]){
      put(white,LK.box(f,u,wall,y0-0.07,0.29,1.77,0.34));
      put(cream,LK.box(f,u,wall,y0+1.70,0.4,0.092,0.45));
    }
    previous=true;
  }
  // Raised trapezoidal profile, painted yellow on alternate segments. Do not
  // overwrite OSM traffic topology or split the road mesh.
  const {f}=frame(p.s+FRONTAGE.hump), vEdge=half-0.18, n=Math.max(4,Math.round(vEdge*2/0.45));
  if([-vEdge,0,vEdge].every(v=>free(...f.P(0,v)))) for(let i=0;i<n;i++){
    const v0=-vEdge+2*vEdge*i/n, v1=-vEdge+2*vEdge*(i+1)/n;
    const rows=[[-0.28,0.014],[-0.095,0.077],[0.095,0.077],[0.28,0.014]];
    const pts=[];
    for(let j=1;j<rows.length;j++){
      const [a,h0]=rows[j-1],[b,h1]=rows[j];
      pts.push(...LK.quad(f.P3(a,v0,y0+h0),f.P3(a,v1,y0+h0),f.P3(b,v1,y0+h1),f.P3(b,v0,y0+h1)));
    }
    put(i%2?yellow:asphalt,LK.tris(pts));
  }
}

// April 2025 Street View w28934603, westbound from the XIII fork to
// Masjid Suluh Islam. No centre stripe or side pavement is invented.
export function initEnclekIVEdgePaint(ctx) {
  const {ROADS,LK,LMK,roadIntel}=ctx;
  const rd=ROADS?.find(r=>r.r.id===ENCLEK_IV && !r.r.y);
  if(!rd || !roadIntel) return;
  const {r,pl,y0}=rd;
  const s0=enclekRoadSample(pl,-1118,-1169).s;
  const s1=enclekRoadSample(pl,-1071.8,-1177.3).s;
  const a=Math.min(s0,s1)+1.6, b=Math.max(s0,s1)-1.8;
  const others={excludeIds:new Set([r.id]),driveOnly:false,maxDist:4};
  const pts=[];
  for(let s=a;s+0.75<=b;s+=0.75){
    const P=(t,v)=>{
      const [x,z,dx,dz]=pl.at(t); return [x-dz*v,y0+0.015,z+dx*v];
    };
    for(const side of [-1,1]){
      const outer=side*(r.w/2-0.13), inner=outer-side*0.074;
      const q=[P(s,outer),P(s+0.75,outer),P(s+0.75,inner),P(s,inner)];
      if(q.some(([x,,z])=>roadIntel.minGroundEdgeClearance(x,z,others)<0.9)) continue;
      pts.push(...LK.quad(...q));
    }
  }
  const kit=civicKit(ctx);
  if(pts.length) LMK.put(kit.cream,LK.tris(pts),-1);
  // Blue mandatory straight sign seen on the south lip near the XIII fork.
  // This is a visible street fixture, not an inferred change to vehicle routing.
  const at=enclekRoadSample(pl,-1076.6,-1179);
  const [x,z,dx,dz]=pl.at(at.s), signSide=dx>0?1:-1;
  const offset=signSide*(r.w/2+0.33), sx=x-dz*offset, sz=z+dx*offset;
  if(roadIntel.minGroundEdgeClearance(sx,sz,others)<0.95) return;
  const sf=kit.outFrame(sx,sz,dx>0?dx:-dx,dx>0?dz:-dz);
  LMK.put(kit.iron,tubeBetween([sx,y0-0.08,sz],[sx,y0+2.38,sz],0.032,6),-1);
  const outline=Array.from({length:18},(_,i)=>{
    const a=i*Math.PI/9; return [Math.cos(a)*0.245,y0+2.40+Math.sin(a)*0.245];
  });
  LMK.put(kit.solid(0x134081,'enclek-sign-blue',0.57),kit.upright(sf,outline,0.028,0.024),-1);
  const arrow=[[-.044,-.134],[.044,-.134],[.044,.025],[.11,.025],[0,.149],[-.11,.025],[-.044,.025]].map(([u,v])=>[u,y0+2.4+v]);
  LMK.put(kit.white,kit.upright(sf,arrow,0.01,0.055),-1);
}
