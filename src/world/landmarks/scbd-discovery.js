import { PLINTH_EMBED_Y, strutBetween } from '../arch/tectonic-kernel.js';

// See docs/research/scbd-discovery.md. The podium's long, tapered west
// wing carries the pool, not the centroid of the tower/podium union.
export function discoveryPlan(LK, ring) {
  const ground = ring.map(([x,z])=>{
    // Keep the upper slab where mapped. Undercut the back of the lobby
    // over w1057559123 rather than extruding the roof through the lane.
    if (Math.hypot(x+2185,z-4628)<.7) return [x,z+2.5];
    if (Math.hypot(x+2101.5,z-4614.5)<.7) return [x,z+3.15];
    if (Math.hypot(x+2077,z-4603)<.7) return [x,z+.8];
    return [x,z];
  });
  return {
    ground, deck: LK.frame(-2151,4634.55,-.105),
    east: LK.frame(-2071.5,4624,-Math.PI/2),
    south: LK.frame(-2167,4646.25,Math.atan2(-4.5,16)),
    corner: LK.frame(-2074.25,4635,Math.atan2(-10,5.5)),
  };
}

export function buildDiscoveryPodium(ctx, {ring,fid}, m, sign, lobbyArt) {
  const { box, ext, safeInset, edges, hollowParapet, cyl } = ctx.LK;
  const { ground, east, south, corner, deck } = discoveryPlan(ctx.LK,ring);
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const on=f=>(mat,...args)=>put(mat,box(f,...args));
  const { stone, silver, shade, glass, dark, wood, water, linen, warm, name }=m;
  const shrubs=[];
  const hedge=(f,u,v,y,count)=>{
    const w=count*.75;
    on(f)(stone,u,v,y-.11,w,.49,1.03);
    on(f)(dark,u,v,y+.345,w-.18,.07,.86);
    for(let i=0;i<count;i++){
      const [x,z]=f.P(u+.75*(i-(count-1)*.5),v);
      shrubs.push([x,y+.39,z,f.ry,.82,.56+.07*(i%3),.67,.17,.39,.14,'shrubPucuk']);
    }
  };
  put(dark,ext([ground],PLINTH_EMBED_Y,.27));
  put(glass,ext([safeInset(ground,.52)],.21,4.97));
  put(shade,ext([ring],4.9,5.42));
  put(glass,ext([safeInset(ring,.63)],5.32,14.32));
  for(const y of [8.34,11.32,14.24]) put(shade,ext([ring],y,y+.44));
  for(const {l,fr} of edges(ring,4)){
    const count=Math.max(1,Math.round(l/3.4));
    for(let j=0;j<count;j++)on(fr)(silver,(j+.5)*l/count,.34,5.38,.145,8.91,.67);
  }
  // Entry porch and lamped soffit face Pacific Place. A separate small
  // awning on the south sits over the street-level restaurant.
  const portal=(f,hotel)=>{
    const b=on(f);
    const span=hotel?11.8:14.5, reach=hotel?7.8:2.85;
    const h=hotel?4.16:3.50, center=hotel?1.18:0;
    b(stone,0,.91,.04,span,.26,2.12);
    b(shade,0,.39,.23,span,.13,.96);
    b(glass,0,-.06,.30,span-.12,h-.26,.27);
    const pitch=(span-.32)/6;
    for(const k of [-3,-2,-1,2,3])
      b(dark,k*pitch,.13,.27,.17,h-.2,.55);
    b(silver,center,.17,3,4.3,.125,.35);
    for(const s of [-1,1]){
      b(silver,center+s*1.72,.16,.3,.095,2.76,.21);
      b(silver,center+s*.18,.168,1.20,.05,.83,.105);
    }
    b(shade,0,reach*.5-.08,h,span+.58,.59,reach+.36);
    b(wood,0,reach*.5,h-.09,span-.1,.12,reach-.43);
    b(silver,0,reach+.14,h+.56,span+.6,.11,.17);
    for(const s of [-1,1]) {
      b(warm,0,reach*.5+s*reach*.32,h-.105,span-.53,.04,.065);
      if(hotel) b(dark,s*5.36,1.53,.28,.38,h-.22,.58);
    }
    if (hotel) {
      b(dark,-3.62,.32,.35,3.97,3.78,.31);
      lobbyArt(f,-3.62,.525,2.23,3.57);
    }
    sign(f,0,reach+.12,h+.065,1,hotel?'DISCOVERY SCBD':'LE BURGER',.42,.13,name,fid,{track:.115,embed:.09});
  };
  portal(east,true);
  portal(south,false);
  hedge(corner,0,.86,.21,12);

  const D=14.99;
  put(stone,ext([safeInset(ring,.17)],14.60,D));
  put(shade,hollowParapet(ring,D-.08,D+.71,.065,.38));
  put(silver,hollowParapet(ring,D+.66,D+.82,.12,.49));
  const b=on(deck);
  b(wood,0,0,D-.035,46,.15,13.26);
  b(dark,.3,0,D+.095,40,.20,1.96);
  // Paired long, narrow lanes; dry timber runway between, unlike the
  // former equal-size rectangles on opposite sides of the podium OBB.
  for (const [u,v,w,d] of [[0,-2.59,33,3.10],[-1.45,2.41,28,2.73]]) {
    b(stone,u,v,D+.06,w+.55,.183,d+.31);
    b(water,u,v,D+.2,w,.071,d);
  }
  for(const u of [-11,-5,1,7]){
    for (const x of [u-1,u+1]){
      b(dark,x,5.24,D+.10,.88,.215,1.95);
      b(linen,x,5.05,D+.27,.84,.142,1.51);
      put(linen,strutBetween(deck.P3(x,5.74,D+.34),deck.P3(x,6.17,D+.76),.84,.13));
    }
    const [x,z]=deck.P(u,5.62);
    put(silver,cyl(x,z,D+.11,2.35,.049,.049,7));
    put(linen,cyl(x,z,D+2.32,.43,1.39,.16,8));
  }
  for (const u of [-14,-4,6,16]) hedge(deck,u,-5.59,D+.12,10);
  if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('discovery-scbd',shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
}

export function buildDiscoveryTower(ctx, {ring,fid}, m) {
  const { ext, edges, safeInset, hollowParapet }=ctx.LK;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  // Nominal envelope retained. Narrow projectors and offset aluminium
  // sticks over recessed glass, not a brown diagonal diagrid.
  const base=15.12, cap=113.7, pitch=(cap-base)/23;
  put(m.glass,ext([safeInset(ring,.78)],base-.24,cap+.08));
  for(let i=0;i<=23;i++) {
    const y=base+i*pitch;
    put(m.shade,ext([i===0?safeInset(ring,.14):ring],y,y+.34));
  }
  const rods=edges(ring,3);
  for(const {fr,l} of rods){
    const count=Math.max(2,Math.round(l/1.84));
    for(let i=0;i<count;i++){
      const u=(i+.5)*l/count;
      const offset=k=>((k*7+i*5)%9-4)*.108;
      // Join the ends on slab lines. Offset the joints panel by panel
      // so the skew never grows into structural X-braces.
      const at=k=>fr.P3(u+offset(k),.12,base+.12+Math.min(23,k*6)*pitch);
      for(let k=0;k<4;k++) put(m.silver,strutBetween(at(k),at(k+1),.175,.21));
    }
  }
  const attic=safeInset(ring,1.25);
  put(m.shade,ext([attic],cap+.23,118.95));
  put(m.silver,hollowParapet(attic,118.86,120,.09,.42));
  put(m.roof,ext([safeInset(attic,.26)],118.87,119.12));
}
