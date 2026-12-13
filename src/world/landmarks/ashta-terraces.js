// District 8: the upper storey retreats to leave genuine occupied floor.
// The two L2 galleries sit outside its glazing. One continuous, guarded
// promenade links the north garden with the 25hours Level L (8) vestibule.
// Plan dimensions are modelled, not a surveyed claim about public access.
import { ASHTA_BASES } from './ashta-podium-plan.js';

export function buildAshtaWalk(ctx, fid, f, helpers) {
  const {box,tris,quad} = ctx.LK;
  const {trav,bronze,glass,deck,dark,wood,steel,light,rail,railV,tree,lawn,cafe,pergola}=helpers;
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  const B=(m,...args)=>put(m,box(f,...args));
  const run=(m,u,w,v0,v1,y,h)=>B(m,u,(v0+v1)/2,y,w,h,v1-v0);
  // North entrance apron: the mapped narrow west drive caps the landing.
  // Two clear lanes bypass the fountain. No column on the portal axis.
  run(trav,0,23.6,-30,-14.98,-.15,.48);
  run(trav,-18.47,13.34,-23.60,-18.64,-.15,.47);
  for (const s of [-1,1]) run(bronze,s*10.92,.16,-29.90,-16,.329,.024);
  // Ease the 80 mm difference between paving and plinth over 2.2 m.
  // Only the middle crosses the low plinth; the flanks return to the apron.
  const a=f.P3(-5,-17.2,.33), b=f.P3(5,-17.2,.33);
  const c=f.P3(5,-15,.41), d=f.P3(-5,-15,.41);
  put(trav,tris([...quad(a,b,c,d),a,d,f.P3(-5,-15,.33),b,f.P3(5,-15,.33),c],true));
  // Shared base and lower arcade; ends close the former ~6 m air gaps.
  const arc=ASHTA_BASES.syn_ashta_conn;
  run(dark,0,arc.width,arc.v0,arc.v1,-.15,.56);
  run(glass,0,20.24,13.25,63.05,.36,12.35);
  for(const [y,u0,u1] of [[6.4,15.21,63.06],[12.6,15.21,63.06],[18.80,15.1,63.06]]) {
    run(trav,0,24.4,u0,u1,y,.82);
    run(wood,0,24.1,u0,u1,y-.13,.14);
  }
  run(glass,0,14.30,13.28,63.06,13.40,5.42);
  for(const s of [-1,1]) {
    // Opening, mullions and a sill lead to the table side of each bay.
    for (const z of [24.3,38.7,52.9]) {
      for(const dz of [-1.63,0,1.63])
        B(bronze,s*7.28,z+dz,13.42,.26,3.53,.12);
      B(steel,s*7.28,z,16.93,.35,.18,3.56);
      B(wood,s*7.75,z,13.41,1.18,.05,3.46);
      cafe(f,s*10.24,z+3.45,13.42,{rUmb:1.12});
    }
    for(let z=18;z<62;z+=4.8) {
      B(trav,s*10.35,z,.4,.58,12.25,.22);
      B(bronze,s*7.38,z,13.43,.48,5.28,.16);
    }
    railV(f,s*11.94,15.48,62.63,13.42);
    for(const z of [15.48,62.63]) rail(f,s<0?-11.94:7.15,s<0?-7.15:11.94,z,13.42);
  }
  // North roof top = 20.16. An embedded 5.3% finish meets the hotel
  // terrace at 20.50, with no crossing parapet or unguarded slab edge.
  // Split the end face at the landing, so its seam shares identical
  // quantised vertices with the ramp (a box-to-mesh T-joint leaks pixels).
  const strip=(u0,u1)=>{
    const a=f.P3(u0,13.80,20.16),b=f.P3(u1,13.80,20.16);
    const c=f.P3(u1,56.65,20.16),d=f.P3(u0,56.65,20.16);
    const low=p=>[p[0],19.57,p[2]];
    const skin=quad(a,b,c,d);
    if(u0===-11.39) skin.push(...quad(a,d,low(d),low(a)));
    if(u1===11.39) skin.push(...quad(c,b,low(b),low(c)));
    if(Math.abs(u0+u1)>0) skin.push(...quad(d,c,low(c),low(d)));
    put(deck,tris(skin,true));
  };
  strip(-11.39,-3.79); strip(-3.79,3.79); strip(3.79,11.39);
  for(const s of [-1,1]) {
    railV(f,s*11.2,13.62,56.65,20.16);
    rail(f,s<0?-11.20:3.65,s<0?-3.65:11.20,56.57,20.16);
  }
  const slope=(m,u0,u1,base,height)=>{
    const p=(u,v,off)=>f.P3(u,v,base+off+(v-56.65)*.34/6.48);
    const a=p(u0,56.65,0), b=p(u1,56.65,0), c=p(u1,63.13,0), d=p(u0,63.13,0);
    const A=p(u0,56.65,height), B=p(u1,56.65,height), C=p(u1,63.13,height), D=p(u0,63.13,height);
    put(m,tris([...quad(A,B,C,D),...quad(a,A,D,d),...quad(b,c,C,B),...quad(a,b,B,A),...quad(d,D,C,c)],true));
  };
  slope(deck,-3.79,3.79,19.60,.56);
  for (const s of [-1,1]) {
    slope(glass,s*3.65-.045,s*3.65+.045,20.16,1.13);
    slope(steel,s*3.65-.075,s*3.65+.075,21.29,.09);
  }
  // A readable glazed threshold into the actual tower, not a billboard
  // on a freestanding slab. Upper entrance is inset from the top rail.
  run(glass,0,7.23,64.34,65.66,20.49,3.61);
  run(bronze,0,7.74,63.69,65.68,24.06,.25);
  for(const u of [-3.48,-1.60,0,1.60,3.48]) B(steel,u,64.23,20.50,.135,3.54,.32);
  B(light,0,63.87,23.97,6.58,.10,.12);
  // Alternate planted pockets, rather than sealing the walk with lawn.
  lawn(f,-6.12,24.65,20.16,3.63,6.69,{rot:.35});
  lawn(f,6.29,47.80,20.16,3.37,6.00,{rot:-.27});
  tree(f,7.58,24.25,20.16,{rOuter:1.37,hSeat:.51,sp:'ketapang_tier',sc:.49});
  tree(f,-7.58,51.50,20.16,{rOuter:1.37,hSeat:.51,sp:'palem',sc:.57});
  pergola(f,-6.52,39.91,20.16,6.60,7.41,2.95);
}

// East return of w498714775. The pool and cabanas belong one level ABOVE
// hotel reception; the larger pool beyond is a different residential parcel.
// https://25hours-hotels.com/wp-content/uploads/sites/39/2026/04/25h_theoddbird_media-kit_EN_240426.pdf
// https://www.google.com/maps/@-6.229415,106.807037,129m/data=!3m1!1e3
// https://www.ahstatic.com/photos/c1i1_sw_00_p_2048x1536.jpg
export function buildOddbirdReturn(ctx, fid, helpers) {
  const { frame,box,hollowParapet,rect } = ctx.LK;
  const { trav,bronze,glass,deck,dark,wood,light,steel,water,green,rail,railV,bed }=helpers;
  const f=frame(-2305.5,5052,.20);
  const B=(m,...args)=>ctx.LMK.put(m,box(f,...args),fid);
  const y=24.14;
  // Keep the eastern boundary short of both Infinity and the other pool.
  B(glass,36.38,15.91,-.15,8.14,y-.59,21.68);
  for (const h of [0,6.58,12.08,17.52,y-1.02])
    B(bronze,36.86,15.91,h,9.05,.49,22.68);
  for (let i=-6;i<=6;i++) B(trav,40.93,15.9+i*1.79,.14,.92,y-.93,.18);
  B(deck,36.10,15.91,y-.56,10.79,.56,22.64);
  // Glazed door from the hotel and a clear aisle beside the water.
  B(glass,31.14,14.05,y,1.58,3.18,4.76);
  B(steel,31.49,14.05,y+3.15,2.36,.18,5.28);
  for(const v of [11.78,14.05,16.32]) B(bronze,31.98,v,y,.17,3.15,.095);
  const pool=rect(f,34.56,41.12,16.62,25.38);
  ctx.LMK.put(trav,hollowParapet(pool,y-.01,y+.19,0,.26),fid);
  B(water,37.84,21,y+.03,6.04,.13,8.24);
  railV(f,41.28,4.8,27.01,y);
  for(const v of [4.81,27.01]) rail(f,30.97,41.29,v,y);
  bed(f,31.56,40.90,5.62,y,1.04,.55);
  for(const v of [8.12,11.43]) {
    // Two green-framed fabric shelters with inset white cushions.
    for(const u of [36.10,39.37]) for(const dz of [-1.42,1.42])
      B(green,u,v+dz,y,.11,2.68,.10);
    for(const dz of [-1.42,1.42]) B(green,37.74,v+dz,y+2.61,3.56,.15,.15);
    for(let i=0;i<7;i++) B(i%2?green:trav,37.74,v+(i-3)*.405,y+2.68,3.41,.12,.401);
    B(wood,37.28,v,y,2.52,.30,2.31);
    B(light,37.28,v,y+.29,2.39,.14,2.21);
    B(wood,36.29,v,y+.41,.35,.43,2.21);
  }
}
