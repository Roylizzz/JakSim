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
  band(base,0,1.76,-.15,14.98,.405,3.54);
  const a=f.P3(-7.49,3.52,.255), b=f.P3(7.49,3.52,.255);
  const c=f.P3(7.49,3.95,.138), d=f.P3(-7.49,3.95,.138);
  put(base,tris([a,b,c,a,c,d]));
  band(metal,0,1.94,4.09,15.63,.41,4.08);
  band(silver,0,1.93,4.49,15.76,.12,4.18);
  band(metal,0,3.83,4.29,15.42,1.91,.31);
  for(let j=-5;j<=5;j++)band(silver,j*1.38,2.01,3.96,.105,.16,3.78);
  for(const u of [-4.88,-2.08,0,2.08,4.88])
    band(light,u,2.55,3.934,.67,.1,.36);
  sign(f,0,3.99,4.55,.72);
  for(const s of [-1,1]){
    band(metal,s*6.98,3.02,.248,.29,3.88,.34);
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
