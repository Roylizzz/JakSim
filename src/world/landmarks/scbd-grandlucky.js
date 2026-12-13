import { pointInRing, tubeBetween } from '../arch/tectonic-kernel.js';

// Lot 12 address: https://promo.grandlucky.co.id/store-location
// Covered drive, fascia, paired glass doors, rails and cap logo:
// https://ameblo.jp/mina-minazoh/entry-12809507047.html
// https://d1uzk9o9cg136f.cloudfront.net/f/16783489/rc/2026/04/08/6742ed020bcee8d79ab48414906d77d4aa7e3fb6_xlarge.jpg
// w457851944 and w513331542 constrain the shopper approach. Exact door,
// loading-bay positions and apron grades are inferred, not surveyed.
export function grandLuckyPlan(LK, source) {
  const inner = LK.safeInset(source, 1.05);
  // The aisle w697099034 cuts the OSM SW tip. Trim only the visual
  // corners near it and the w457853049 bend; never rewrite road data.
  const ring = source.map(([x,z],i) => {
    if (Math.hypot(x+2438,z-4840)<.6) return [-2436,4837];
    if (Math.hypot(x+2450.5,z-4831)<.6) return [-2449.8,4830.3];
    if ((x>-2373 && z>4765) || Math.hypot(x+2416.5,z-4844.5)<.6) return inner[i];
    return [x,z];
  });
  // Pin to the actual sections, not the sign of a normal relative
  // to the centroid of this strongly concave supermarket.
  const walls = LK.edges(ring, 12).map(({a,b,l,t}) => {
    const x=(a[0]+b[0])/2, z=(a[1]+b[1])/2;
    const inside=pointInRing(x-.35*t[1], z+.35*t[0], ring);
    return { ...LK.frame(x,z,Math.atan2(t[1],t[0])+(inside?Math.PI:0)), length:l };
  });
  const at = (x,z) => walls.find(f=>Math.hypot(f.cx-x,f.cz-z)<2);
  return { ring, front:at(-2442.5,4816.25), rear:at(-2402.5,4734.75), street:at(-2394,4814) };
}

export function buildGrandLuckyApproach(ctx, plan, fid, m, sign) {
  const { box, cyl, tris } = ctx.LK;
  const { front:f, rear, street } = plan;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const { metal, trim, glass, silver, light, base, red }=m;
  if(street) sign(street,0,.065,7.62,.96);
  if(rear) {
    // The service side is no longer a second public entrance with
    // lettering and a column down its centre.
    const back=(mat,u,v,y,w,h,d)=>put(mat,box(rear,u,v,y,w,h,d));
    back(trim,0,.14,.065,21.3,5.96,1.02);
    back(metal,0,1.09,4.82,14.1,.32,2.25);
    for(const x of [-3.25,3.25]){
      back(metal,x,.7,.13,4.73,4.47,.19);
      back(silver,x,.8,.22,4.26,3.99,.11);
      for(let k=1;k<8;k++)back(metal,x,.862,.27+k*.48,4.25,.065,.064);
      for(const s of [-1,1])back(base,x+s*2.38,.93,-.12,.35,1.03,.59);
    }
  }
  if(!f)return;
  const band=(mat,u,v,y,w,h,d)=>put(mat,box(f,u,v,y,w,h,d));
  const bar=(mat,a,b,r)=>put(mat,tubeBetween(f.P3(...a),f.P3(...b),r,6));
  // Deep charcoal portal and two bays of sliding glass set behind
  // the jambs. No centre column or tall plinth across the way in.
  band(metal,0,.42,.15,14.12,4.46,.46);
  band(glass,0,.69,.23,12.9,3.79,.15);
  for(const u of [-6.65,-4.4,-1.73,1.73,4.4,6.65])
    band(metal,u,.8,.21,Math.abs(u)>6?.72:.125,3.89,.27);
  band(silver,0,.82,3.28,13.35,.14,.14);
  for(const s of [-1,1]){
    band(silver,s*1.54,.903,.225,.088,3.02,.09);
    band(glass,s*.805,.864,.23,1.44,3,.1);
    band(silver,s*.072,.944,.23,.083,3,.084);
    band(trim,s*2.98,.955,1.28,5.9,.075,.04);
  }
  // Low paving over the existing court and a real sloping lip for carts.
  band(base,0,1.76,-.15,14.98,.54,3.54);
  const a=f.P3(-7.49,3.52,.39), b=f.P3(7.49,3.52,.39);
  const c=f.P3(7.49,3.95,.27), d=f.P3(-7.49,3.95,.27);
  put(base,tris([a,b,c,a,c,d]));
  // Broad drive-through canopy seen from the SW. The last pair of
  // columns stand beyond w513331542 and north of its cross-aisle.
  band(metal,-.79,6.58,4.37,14.03,.58,13.53);
  for (const y of [4.31,4.91]) band(silver,-.79,6.58,y,14.27,.14,13.79);
  for (const u of [-6.37,3.15]) {
    band(base,u,12.44,-.12,.78,1.33,.79);
    band(silver,u,12.44,1.19,.46,3.18,.47);
    band(metal,u,12.44,4.19,.83,.14,.84);
  }
  for(const u of [-4.88,0,3.44]) for(const v of [3.05,8.87])
    band(light,u,v,4.267,.52,.08,.29);
  band(metal,0,.81,3.34,11.45,1.12,.5);
  sign(f,0,1.08,3.58,.52);
  for(const s of [-1,1]){
    band(metal,s*6.98,3.02,.248,.29,4.15,.34);
    band(silver,s*6.98,3.02,.25,.37,.64,.39);
    bar(metal,[s*6.98,3.02,3.02],[s*6.98,1.8,4.11],.092);
    // Trolley corrals on the two margins, not in the centreline.
    for(const v of [1.54,2.81]){
      for(const u of [3.05,6.27])bar(silver,[s*u,v,.24],[s*u,v,1.12],.057);
      bar(silver,[s*3.05,v,1.13],[s*6.27,v,1.13],.057);
    }
    bar(silver,[s*6.27,1.54,1.13],[s*6.27,2.81,1.13],.057);
    for(let j=0;j<3;j++){
      const u=s*(3.66+j*.58);
      band(silver,u,2.17,.57,.55,.09,.79);
      for(const q of [-1,1]){
        bar(silver,[u+s*.22,2.17+.38*q,.58],[u-s*.22,2.17+.38*q,1.02],.04);
        bar(silver,[u-s*.22,2.17+.38*q,.26],[u-s*.22,2.17+.38*q,1.02],.04);
      }
      bar(red,[u-s*.22,1.77,1.03],[u-s*.22,2.57,1.03],.055);
    }
    put(metal,cyl(...f.P(2.23*s,3.06),.24,.73,.13,.116,10));
    put(silver,cyl(...f.P(2.23*s,3.06),.91,.10,.133,.133,10));
  }
}

// Visual context and uncertainty: docs/research/scbd-west-midblock.md.
// Angled short translucent seams and low vent housings follow the roof
// patches visible overhead. Do not force a rectangular lid over the SW notch.
export function buildGrandLuckyRoof(ctx,ring,fid,m) {
  const {frame,box,cyl}=ctx.LK;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const f=frame(-2403.5,4775,-.937);
  for(let i=-4;i<=4;i++) for(let j=-4;j<=4;j++) {
    const u=i*9+(j%2)*1.65,v=j*7.15;
    if (![-2.43,2.43].every(x=>[-1.85,1.85].every(z=>pointInRing(...f.P(u+x,v+z),ring)))) continue;
    put(m.roof,box(f,u,v,10.09,3.34,.135,.74));
    put(m.silver,box(f,u,v,10.21,3.07,.10,.55));
  }
  // Back service bands (north-west and west); small modules only.
  for (const [x,z,a,n] of [[-2401,4738,-.59,3],[-2427,4759,-.59,2],[-2433,4799,-1.42,3]]) {
    const r=frame(x,z,a);
    for (let i=0;i<n;i++) {
      const u=(i-(n-1)/2)*2.18;
      if (![-1.2,1.2].every(du=>[-.95,.95].every(v=>pointInRing(...r.P(u+du,v),ring)))) continue;
      put(m.roof,box(r,u,0,10.07,2.06,.26,1.73));
      put(m.silver,box(r,u,0,10.31,1.88,.74,1.5));
      put(m.metal,cyl(...r.P(u,0),11.03,.10,.52,.52,8));
    }
  }
}

// 2022 Street View: free-standing brand in a planted strip facing the
// divided road. Open ticket machines are distinct from the cashier cabin.
// Both stay to the side of, never on, the two OSM service links.
export function buildGrandLuckyGate(ctx,fid,m,sign) {
  const {box,frame,ext}=ctx.LK;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const island=(f,w,d,top)=>{
    const u=w/2,v=d/2;
    const pts=[[-u+.32,-v],[u-.32,-v],[u,-v+.32],[u,v-.32],[u-.32,v],[-u+.32,v],[-u,v-.32],[-u,-v+.32]];
    put(m.base,ext([pts.map(p=>f.P(...p))],-.2,top));
  };
  const F=frame(-2417.1,4856.1,-1.289);
  island(F,8.65,1.62,.405);
  put(m.soil,box(F,0,0,.39,8.15,.06,1.28));
  for (const u of [-3.52,-.86,1.95,3.4]) put(m.blue,box(F,u,-.16,.445,.135,1.96,.15));
  for (const y of [1.48,2.07]) put(m.blue,box(F,0,-.10,y,7.62,.115,.16));
  sign(F,0,0.04,1.51,.63,true);
  const shrubs=[];
  for(let i=-5;i<=5;i++){
    const [x,z]=F.P(i*.71,.24);
    shrubs.push([x,.45,z,F.ry,.81,.52,.59,.18,.39,.15,'shrubPucuk']);
  }
  if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('lot12-sign',shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);

  for(const cabin of [false,true]) {
    const f=cabin ? frame(-2421,4849.35,.24) : frame(-2421,4863,.35);
    const slab=(mat,...args)=>put(mat,box(f,...args));
    island(f,3.44,1.33,.424);
    if(cabin) {
      slab(m.trim,-.42,0,.415,1.82,.91,1.22);
      slab(m.glass,-.42,0,1.31,1.71,1.09,1.15);
      for(const u of [-1.24,.4])for(const v of [-.55,.55])slab(m.metal,u,v,1.29,.09,1.17,.09);
      slab(m.amber,-.42,-.61,1.16,1.78,.17,.09);
      slab(m.metal,-.42,0,2.39,2.22,.15,1.74);
    } else {
      slab(m.metal,-.96,0,.42,.15,2.51,.17);
      slab(m.silver,-.54,0,2.92,2.22,.083,1.56);
      slab(m.blue,-.6,.34,.42,.56,.86,.5);
      slab(m.amber,-.6,.34,1.25,.59,.56,.48);
      slab(m.metal,-.6,.609,1.45,.35,.19,.07);
    }
    // Raised barrier, so a moving vehicle cannot phase through it.
    const s=cabin ? -1:1;
    slab(m.amber,1,s*.29,.42,.46,1.01,.47);
    slab(m.trim,1,s*.52,1.03,.125,2.87,.09);
    for(let i=0;i<4;i++)slab(m.red,1,s*.52,1.37+.69*i,.135,.245,.11);
  }
}

// The neighbour on Jl. Tulodong Atas 3 is PLN GIS Danayasa, not mall
// spillover. Use the visible painted facade and folded long roof only.
export function buildDanayasa(ctx,{ring,fid},m,letters) {
  const {box,frame,ext,tris,quad}=ctx.LK;
  const f=frame(-2472.5,4783.75,Math.atan2(9,48));
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const slab=(mat,...args)=>put(mat,box(f,...args));
  put(m.base,ext([ring],-.32,.65));
  put(m.brick,ext([ring],.64,8.34));
  for(const s of [-1,1]) {
    for(const u of [-19.9,-12,-4,4,12,19.9]) {
      slab(m.blue,u,s*7.905,.67,7.35,7.26,.28);
      slab(m.trim,u,s*8.06,3.65,7.43,.18,.11);
      for(const dx of [-1.56,1.56]){
        slab(m.metal,u+dx,s*8.09,5.06,1.34,1.92,.14);
        slab(m.blue,u+dx,s*8.23,6.96,1.54,.11,.54);
      }
    }
    const a=f.P3(-24.68,0,9.88),b=f.P3(24.68,0,9.88);
    const c=f.P3(24.68,s*8.25,8.29),d=f.P3(-24.68,s*8.25,8.29);
    put(m.roof,tris(quad(a,b,c,d),true));
    put(m.brick,tris([f.P3(s*24.39,-8,8.27),f.P3(s*24.39,8,8.27),f.P3(s*24.39,0,9.88)],true));
    slab(m.silver,0,s*8.23,8.14,49.43,.2,.22);
  }
  slab(m.silver,0,0,9.81,49.38,.16,.39);
  put(m.trim,tris(quad(f.P3(-24.33,-4.65,9.065),f.P3(24.33,-4.65,9.065),
    f.P3(24.33,-8.22,8.38),f.P3(-24.33,-8.22,8.38)),true));
  slab(m.base,17.65,-9.14,-.14,7.46,.5,2.62);
  slab(m.glass,17.65,-8.13,.37,4.91,2.56,.24);
  for(const u of [14.42,20.88]) slab(m.blue,u,-10.09,.32,.15,3.48,.15);
  slab(m.silver,17.65,-9.25,3.77,7.43,.17,2.96);
  slab(m.blue,17.65,-10.1,2.8,6.56,1,.27);
  letters(f,17.65,-10.26,3.10,-1,'GIS DANAYASA',.397,.091,m.white,fid,{track:.065,embed:.04});
}
