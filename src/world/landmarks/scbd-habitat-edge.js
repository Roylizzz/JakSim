import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

/*
 * Lot 6, opposite Pacific Place South Lobby. https://habitat.id/find-us/
 * and https://booking.habitat.id/ establish the park and QR admission.
 * Ring w1244186471, service loop w1244186484 and its approach w1244186485
 * are in both OSM atlases. The entry axis follows our existing model; the
 * portal, hall sections, screens, species and seat positions are inferred.
 * No new crossing of Eastway or invented tenant on the Overture strip.
 */
export function buildHabitatArrival(ctx,fid,M,label) {
  const {frame,box,ext,safeInset,quad,tris}=ctx.LK;
  const {timber,paving,iron,stone,glass,cream,brass,light,roof,soil}=M;
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  const b=(m,f,...d)=>put(m,box(f,...d));
  const gate=frame(-1959,4685.65,0);
  const hall=frame(-1959,4693.9,0);
  const world=frame(0,0,0);

  // Split the former solid glass wall into two wings under one seven-bay
  // canopy. Nothing occupies the central aisle beyond the ticket readers.
  b(paving,hall,0,0,PLINTH_EMBED_Y,45.6,.47,13);

  for(const side of [-1,1]){
    b(timber,hall,12.4*side,0,.32,19.55,.08,11.95);
    b(glass,hall,12.1*side,0,.4,17.55,3.86,9.35);
    b(iron,hall,12.1*side,0,4.24,17.90,.16,9.7);
    for(const face of [-1,1]){
      for(let i=0;i<7;i++)b(iron,hall,side*(3.34+2.92*i),face*4.69,.4,.10,3.87,.15);
      b(light,hall,side*12.1,face*5.16,4.35,17.7,.08,.16);
    }
  }
  for(let i=-3;i<=4;i++)for(const side of [-1,1])
    b(iron,hall,(i-.5)*6.2,side*5.55,.4,.19,4.03,.24);
  b(iron,hall,0,0,4.43,44.6,.2,12.2);
  for(let i=-3;i<=3;i++){
    const u=i*6.2;
    b(timber,hall,u,0,4.63,5.96,.16,11.95);
    b(roof,hall,u,0,4.79,5.56,.45,10.7);
    b(brass,hall,u,0,5.24,3.82,.18,6.4);
    b(glass,hall,u,0,5.42,3.4,.22,5.9);
  }
  // Recessed gate sits INSIDE the ring road. Public circulation is on the
  // outside. Keep the middle 2.7m clear and tie posts down to the landing.
  for(const s of [-1,1]){
    b(iron,gate,s*5.6,0,PLINTH_EMBED_Y,.36,4.11,.53);
    b(timber,gate,s*5.6,-.30,.25,.28,3.67,.12);
    b(iron,gate,s*1.50,.24,.24,.24,1.24,.38);
    b(brass,gate,s*1.50,.24,1.48,.27,.08,.41);
    b(glass,gate,s*1.50,.038,1.14,.20,.26,.04);
    for(let i=0;i<9;i++)b(timber,gate,s*(2.55+i*.33),0,.24,.13,1.06,.17);
    b(iron,gate,s*3.88,0,1.30,3,.10,.21);
  }
  b(timber,gate,0,0,3.94,12.6,.84,1.72);
  b(iron,gate,0,0,4.78,12.9,.13,1.87);
  b(light,gate,0,-.74,3.87,11.1,.07,.11);
  label(gate,0,-.875,4.04,-1,'HABITAT PARK',.64,.105,M.letter,fid,{track:.14});

  const land=ctx.pacificRoadEdges?.habitat;
  if(!land)return; // do not fabricate an asphalt/sidewalk seam on remapped ways
  const Y=.30, north=4671.15, south=4674.25;
  const walk=x=>[[x,Y,north],[x,Y,south]];
  const entry=(z,y)=>[[-1956.75,y,z],[-1961.25,y,z]];
  // Emit adjoining courses, not stacked decals. Meet both edges of the
  // actual asphalt at lane elevation. There is no footway over the drive.
  const batches=new Map(), skirt=[];
  function panel([a,b],[d,c],left=true,right=true){
    const low=([x,,z])=>[x,.04,z];
    const mix=(p,q,t)=>p.map((n,i)=>n+(q[i]-n)*t);
    for(const [lo,hi,mat] of [[0,.052,stone],[.052,.948,paving],[.948,1,stone]]){
      if(!batches.has(mat))batches.set(mat,[]);
      batches.get(mat).push(...quad(mix(a,b,lo),mix(a,b,hi),mix(d,c,hi),mix(d,c,lo)));
    }
    if(left)skirt.push(...quad(a,d,low(d),low(a)));
    if(right)skirt.push(...quad(b,c,low(c),low(b)));
  }
  panel(walk(-2029),walk(-1961.25));
  panel(walk(-1961.25),walk(-1956.75),true,false);
  panel(walk(-1956.75),walk(-1942));
  panel(walk(-1942),land.walk[0]);
  panel(land.walk[1],walk(-1925));
  panel(walk(-1925),walk(-1893));
  panel(entry(south,Y),land.entry[0]);
  panel(land.entry[1],entry(4687.4,.32));
  for(const [m,pts] of batches)put(m,tris(pts));
  put(stone,tris(skirt,true));

  // Street-side gardens return towards each drive, leaving a gap at the
  // canopy and the two visitor approaches. Timber seat lips face the walk.
  const rows=[];
  for(const [x0,x1,z1,trees] of [
    [-2027,-1992,4676.75,[]],[-1972.5,-1963.4,4677.6,[]],
    [-1954.6,-1946.5,4677.9,[]],[-1928,-1895,4679.55,[-1918,-1906]],
  ]){
    const z0=4674.54;
    const ring=[[x0+.8,z0],[x1-.8,z0],[x1,z0+.8],[x1-.94,z1],
      [x0+1.6,z1],[x0,z0+.82]];
    put(cream,ext([ring],PLINTH_EMBED_Y,.626));
    put(soil,ext([safeInset(ring,.22)],.62,.667));
    const width=x1-x0, mx=(x0+x1)/2;
    for(const offset of width>15?[-7,7]:[0]){
      for(let k=0;k<3;k++) b(timber,world,mx+offset,z0-.14+k*.14,.626,3.8,.086,.117);
    }
    for(let n=0;n<(trees.length?3:1);n++) {
      for(let j=0;j<Math.floor(width-3.5);j++){
        const x=x0+2+j+.26*n, z=z0+1.18+1.23*n+.125*Math.sin(j*1.7);
        if(trees.some(u=>Math.hypot(x-u,z-4677.55)<1.05))continue;
        const bloom=(j+2*n)%9<2;
        rows.push([x,.667,z,ctx.hj(x,z)*6.28,.80,bloom?.48:.72,.8,
          ...(bloom?[.49,.23,.19,'shrubBloom']:n===2?[.17,.44,.19,'shrubPalm']:[.15,.32,.11,'shrubPucuk'])]);
      }
    }
    for(const x of trees) {
      const z=4677.55, records=ctx.state.EXTRA_TREES ||= [];
      if(!records.some(t=>t && Math.hypot(t[0]-x,t[1]-z)<5))
        records.push([x,z,'palem',.71/computeTreeInstanceScale(0,ctx.hj(x,z),1),1.1,2,.667]);
    }
  }
  // Smaller courtyard herbaceous pockets use the same global instances,
  // not rectangular hedge solids or low-poly balls on the promenade.
  for(const [x,z,w] of [[-2008,4701.12,12],[-1922,4700.36,10],[-1959,4734.45,14],
    [-1915,4712.7,11],[-2013,4713,12],[-1912,4732,14]]) {
    b(stone,world,x,z,.14,w,.20,1.45);
    b(soil,world,x,z,.34,w-.32,.048,1.15);
    for(let i=0;i<w-1;i++) {
      const px=x-w/2+1+i;
      rows.push([px,.388,z,ctx.hj(px,z)*6.28,.84,.61,.82,
        ...(i%5<2?[.56,.27,.25,'shrubBloom']:[.15,.33,.13,'shrubPucuk'])]);
    }
  }
  submitScbdPlanting(ctx,'scbd-habitat-edge',rows);
}

// The Overture envelope intersects the loop by up to 1.64m. Keep its front
// and side limits but trim the rear to >0.5m outside the swept road edge.
// No reliable tenant/height data: a low open shelter, no branded shop.
export function buildHabitatShelter(ctx,{fid,ring},M) {
  const {frame,box,ext}=ctx.LK;
  const f=frame(-1981.75,4676.45,0);
  const clipped=ring.map(([x,z])=>[x,Math.min(z,4678.05+.034*(x+1989.5))]);
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  put(M.stone,ext([clipped],PLINTH_EMBED_Y,.30));
  put(M.iron,ext([clipped],3.29,3.53));
  put(M.timber,ext([clipped],3.12,3.29));
  for(const u of [-7,-2.4,2.4,7])for(const v of [-1,1])
    put(M.iron,box(f,u,v,.30,.14,2.82,.20));
  for(let k=-6;k<=6;k++)put(M.roof,box(f,k*1.13,0,3.53,.075,.07,2.72));
  for(const u of [-4.7,4.7]) {
    put(M.stone,box(f,u,.5,.30,3.7,.36,.65));
    put(M.timber,box(f,u,.46,.66,3.87,.10,.71));
  }
}


// The old bridge ran through the circular pavilion and used horizontal,
// overlapping boxes at different levels. Share each successive deck section
// with the next; both landings meet the .30 courtyard at pedestrian grade.
export function buildHabitatSkywalk(ctx,fid,M) {
  const {quad,tris,cyl,ext,safeInset}=ctx.LK;
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  // A single open coping. The old solid stone discs hid the water faces.
  const trace=[];
  const arc=(x,z,r,a,b,count)=>{
    for(let k=0;k<=count;k++){
      const angle=a+(b-a)*k/count;
      trace.push([x+r*Math.cos(angle),z+r*Math.sin(angle)]);
    }
  };
  arc(-1969,4722,11,1,5.91,21);
  arc(-1957,4725.5,7.15,-2.13,2.48,14);
  const inner=safeInset(trace,.56);
  put(M.cream,ext([trace,inner],.24,.60));
  put(M.water,ext([inner],.26,.535));
  const boards=[],steel=[];
  const rows=[];
  for(let k=0;k<=20;k++){
    const t=k/20, x=-1986+54*t, y=.30+1.35*Math.sin(Math.PI*t)**2;
    const z=4710.38+12*Math.sin(Math.PI*t)**2*(1.35-.9*t);
    const section=(v,h)=>[x,y+h,z+v];
    const prev=rows.at(-1);
    if(prev){
      const span=(buf,u,h,v,j)=>buf.push(...quad(prev(u,h),prev(v,j),section(v,j),section(u,h)));
      span(boards,-1.23,0,1.23,0);
      span(steel,-1.23,-.20,1.23,-.20);
      for(const s of [-1,1]){
        const u=1.18*s;
        span(steel,1.23*s,0,1.23*s,-.20);
        for(const h of [.56,1.03]){
          span(steel,u,h,u,h+.07);
          span(steel,u-.04,h+.07,u+.04,h+.07);
        }
      }
    }
    for(const s of [-1,1]){
      put(M.iron,cyl(x,z+s*1.18,y-.02,1.12,.051,.051,6));
      if(k%3===0 && y>.72)put(M.iron,cyl(x,z+s*.96,.24,y-.42,.14,.12,7));
    }
    rows.push(section);
  }
  put(M.timber,tris(boards));
  put(M.iron,tris(steel,true));
}
