import * as THREE from 'three';
import { PLINTH_EMBED_Y, strutBetween } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';
import { axisSlots } from './scbd-pcp-arrival.js';
import { pacificRoofPerimeter, buildPacificParterre } from './scbd-pacific-roof.js';
import site from './pacific-place.site.json' with { type: 'json' };

// Pacific Place Lot 3: measured host rings and circulation, inferred construction.
// Source and uncertainty ledger: docs/research/scbd-pacific-place.md.
const DECK = site.levels.deck[2];
const WEST = 'w1505405302';
const NORTH = 'w1244589746';

// Keep roof trees out of the courts, the through walk and apartment wings.
// Positions are rooted in raised pool planters, not dropped into the water.
export const PP_POOL_TREES = site.pool.islands;

// The canonical atlas keeps these independent residences as building:part.
// Do not let the generic part resolver make both towers select the mall.
export function ownPacificResidence(ctx, data) {
  const { r, cx, cz } = data;
  if (r?.k !== 'p' || r.pid !== 'w125583159' ||
      (r.id !== 'w1244589747' && r.id !== 'w1244589748') || r.lm?.kind !== 'own') return data;
  let fid = ctx.BID.get(r.id);
  if (fid == null) {
    fid = ctx.addFeat('b', r, [cx, cz], r.h + 4);
    ctx.BID.set(r.id, fid);
    if (r.hNote) ctx.FT[fid].hSrc = r.hNote;
  }
  return { ...data, fid };
}

export function pacificPlaceKit(ctx, palette) {
  const { frame, box, cyl, ext, tris, hollowParapet, safeInset } = ctx.LK;
  const { cream, metal, bronze, gold, wood, warm, clear, shadow, glass, stone,
    white, court, field, green, water, heli, roof } = palette;

  // Numeric feature IDs are batch ownership keys, not the source ID.
  function parts(fid) {
    const put = (m,g) => ctx.LMK.put(m,g,fid);
    const b = (m,f,...dims) => put(m,box(f,...dims));
    const bar = (m,f,a,c,w,d=w) => put(m,strutBetween(f.P3(...a),f.P3(...c),w,d));
    const label = (f,u,v,y,text,h,m) => {
      const [x,z] = f.P(u,v);
      put3DText(ctx.LMK,m,text,x,y,z,...f.v,h,.17,fid,.11,.1);
    };
    const door = (f,u,y) => {
      b(shadow,f,u,.39,y,5.90,3.96,.97);
      b(clear,f,u,.88,y,5.55,3.73,.12);
      for(const x of [-2.72,-1.45,0,1.45,2.72]) b(bronze,f,u+x,.99,y,.122,3.74,.18);
      for(const s of [-1,1]) b(gold,f,u+.18*s,.99,y+.87,.073,.91,.14);
      b(warm,f,u,1.04,y+3.58,5.5,.092,.15);
    };
    return {put,b,bar,label,door};
  }

  function lobby(id,{fid,ring}) {
    const {put,b,bar,label,door}=parts(fid);
    if(id===NORTH){
      // No solid 2.2 m-high plug under this canopy. The walkway from
      // w1244589749 and the covered vehicle through-lane both remain open.
      const f=frame(-1958.5,4433,Math.PI+.0204);
      put(wood,ext([safeInset(ring,.24)],6.09,6.44));
      put(clear,ext([ring],6.39,7.66));
      put(gold,hollowParapet(ring,7.66,8.95,0,.49));
      put(warm,hollowParapet(ring,8.95,9,0,.38));
      b(stone,f,0,2.29,PLINTH_EMBED_Y,39,.45,4.95);
      b(shadow,f,0,.21,.25,25,5.84,.67);
      b(cream,f,0,.70,4.22,25.2,1.77,.89);
      label(f,0,1.16,4.58,'ONE PACIFIC PLACE',.97,bronze);
      for(const s of [-1,1]){
        door(f,s*4.4,.29);
        for(const u of [10.71,16.60]){
          put(bronze,cyl(...f.P(s*u,3.52),.25,5.93,.38,.43,12));
          for(const d of [-1,1])bar(gold,f,[s*u,3.52,3.89],[s*u+1.87*d,4.68,6.14],.25);
        }
        charging(f,s*13.42,2.21,.3,fid);
      }
      for(let i=-7;i<=7;i++){
        const len=20.87-.018*(2.3*i)**2;
        b(bronze,f,2.3*i,len/2,5.95,.17,.19,len);
      }
      return;
    }

    // The two canopy rings have opposite handedness and different notches.
    // Only the wall side supports the roof: w1505405301 / w1506002546
    // pass through the outboard bays. Hangers therefore rise toward the mall.
    const west=id===WEST;
    const f=west?frame(-2010.5,4549,Math.PI/2):frame(-1900.78,4549,-Math.PI/2);
    // The photographed retail arcade is glass in a fine metal grid, not
    // an uninterrupted solid wood lid. Keep the thin glass above the frame.
    put(clear,ext([safeInset(ring,.16)],5.87,5.99));
    put(gold,hollowParapet(ring,5.34,6.45,0,.48));
    const turned=ring.map(([x,z])=>[z,x]);
    const x0=Math.min(...ring.map(p=>p[0])),x1=Math.max(...ring.map(p=>p[0]));
    for(let x=x0+1.25;x<x1-.4;x+=2.57){
      for(const [a,c] of axisSlots(turned,x)){
        if(c-a<1.1) continue;
        const g=frame(x,(a+c)/2,Math.PI/2);
        b(metal,g,0,0,5.67,c-a-.43,.16,.12);
      }
    }
    const z0=Math.min(...ring.map(p=>p[1])),z1=Math.max(...ring.map(p=>p[1]));
    for(let z=z0+1.16;z<z1-.42;z+=2.48) {
      for(const [a,c] of axisSlots(ring,z)) {
        if(c-a<1.0) continue;
        const g=frame((a+c)/2,z,0);
        b(bronze,g,0,0,5.22,c-a-.57,.31,.20);
        b(warm,g,0,0,5.205,c-a-.97,.042,.072);
      }
    }
    for(const u of [-9,0,9])
      put(bronze,cyl(...f.P(u,3.70),.27,5.23,.255,.23,10));
    // At the north end the mall steps forward twice. Seat each tie anchor
    // behind the recessed glazing instead of stopping on the outer footprint.
    const tip=west?16.73:14.37;
    const sockets=west ? [[4518,4.79],[4531,6.36]] : [[4518,6.83],[4531,6.67]];
    for(const [z,out] of [...sockets,[4540,.48],[4549,.48],[4558,.48]]){
      const u=(z-f.cz)*f.u[1];
      bar(metal,f,[u,out-.12,11.52],[u,tip,6.15],.14);
      b(gold,f,u,out-1.24,11.21,.70,.60,2.48);
      b(metal,f,u,tip,6.19,.61,.37,.57);
    }
    for(const u of [-4.34,4.34]) door(f,u,.36);
    b(shadow,f,0,.52,4.22,16.77,.94,.90);
    label(f,0,1.01,4.36,west?'WEST LOBBY':'EAST LOBBY',.55,white);

    // Continuous landing and two graded approaches, flush with the apron at
    // the low end. Side rails frame, never split, the accessible opening.
    b(stone,f,0,1.88,PLINTH_EMBED_Y,18.86,.51,4.07);
    for(const u of [-4.34,4.34]) {
      const p=(du,v,y)=>f.P3(u+du,v,y);
      const a=p(-1.91,3.81,.36),c=p(1.91,3.81,.36),d=p(1.91,7.65,.26),e=p(-1.91,7.65,.26);
      const sides=[];
      for(const s of [-1,1]){
        const x=s*1.91,lo=p(x,7.65,.26),hi=p(x,3.81,.36),toe=p(x,7.65,.02),heel=p(x,3.81,.02);
        sides.push(hi,lo,toe,hi,toe,heel);
        bar(metal,f,[u+x,3.74,1.27],[u+x,7.50,1.18],.067);
        for(const v of [3.79,7.38]) b(metal,f,u+x,v,v<4?.31:.24,.091,.98,.091);
      }
      put(cream,tris([a,c,d,a,d,e]));
      put(stone,tris(sides,true));
    }
  }

  function charging(f,u,v,y,fid) {
    const {b,bar}=parts(fid);
    b(metal,f,u,v,y,.65,1.52,.39);
    b(shadow,f,u,v+.2,y+.61,.48,.73,.096);
    b(green,f,u,v+.25,y+1.2,.42,.06,.07);
    bar(shadow,f,[u+.31,v,y+1.18],[u+.52,v+.24,y+.45],.055);
    bar(shadow,f,[u+.52,v+.24,y+.45],[u+.25,v+.22,y+.68],.055);
  }

  function south({fid}) {
    const {b,door,label}=parts(fid);
    const f=frame(-1955.4,4631,0);
    b(stone,f,0,2.72,PLINTH_EMBED_Y,41,.42,5.72);
    b(bronze,f,0,2.30,4.55,38,.47,5.33);
    b(wood,f,0,2.28,4.33,37.65,.27,5.09);
    b(warm,f,0,4.55,4.28,36.9,.089,.14);
    door(f,0,.27);
    // The portal reads as an entrance rather than one more glass bay.
    // Keep separate header, warm reveal, glazing, and the recessed support.
    b(shadow,f,0,4.94,4.31,11.8,.83,.28);
    label(f,0,5.10,4.44,'SOUTH LOBBY',.55,white);
    for (const u of [-4.45,4.45]){
      b(cream,f,u,2.30,.29,.83,4.08,4.88);
      b(bronze,f,u,4.77,.34,.61,3.76,.26);
      b(gold,f,u,4.93,3.33,.34,.045,.18);
    }
    b(warm,f,0,2.44,4.26,7.88,.045,.16);
    for(const s of [-1,1]) {
      for(const u of [3.87,10.20,17.83]) b(cream,f,s*u,4.38,.22,.44,4.18,.49);
      b(clear,f,s*10.87,.09,.26,14.3,3.87,.33);
      for(let i=0;i<=6;i++) b(bronze,f,s*(3.81+i*2.35),.26,.24,.12,3.97,.22);
    }
    // South Lobby: operator-listed bike parking and charging, kept off the
    // through path. Do not extend these stands across the outdoor dining bay.
    charging(f,16.43,2.10,.27,fid);
    for(let i=0;i<4;i++){
      const u=11.32+1.18*i;
      b(metal,f,u,2.28,1.12,.079,.079,1.26);
      for(const v of [1.69,2.87])b(metal,f,u,v,.26,.079,.88,.079);
    }
  }

  function residences(id,{fid,ring},top,helipad) {
    const {b}=parts(fid);
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    const x0=Math.min(...xs), x1=Math.max(...xs), z0=Math.min(...zs), z1=Math.max(...zs);
    const f=frame((x0+x1)/2,(z0+z1)/2,0);
    const w=x1-x0,d=z1-z0,side=id==='w1244589747'?-1:1;
    // Seven occupied retail levels below a common garden. The two apartment
    // buildings rise from this roof, not through a duplicate ground podium.
    const lip=top-6.72;
    b(glass,f,0,0,DECK-.12,w-.98,lip-DECK+.21,d-3.32);
    for(const s of [-1,1]){
      b(glass,f,s*(w/4+2.84),0,DECK-.1,w/2-6.38,lip-DECK+.16,d-.82);
      b(gold,f,s*5.85,0,DECK-.08,.61,lip-DECK+.09,d-.38);
      for(let j=1;j<=4;j++){
        const u=s*(6.04+(w/2-6.46)*j/4);
        b(metal,f,u,0,DECK-.08,.16,lip-DECK+.23,d-.52);
      }
    }
    b(cream,f,side*(w*.5-2.64),0,DECK-.04,2.24,lip-DECK+.10,d-.19);
    // 32 levels including the mall; slab, recessed curtain wall, clear
    // balustrade and top rail all share the same 25 vertical intervals.
    const step=(lip-DECK)/25;
    for(let i=0;i<25;i++){
      const y=DECK+i*step;
      b(metal,f,0,0,y,w-.28,.33,d-.11);
      for(const s of [-1,1]){
        b(clear,f,0,s*(d/2-.23),y+.28,11.18,1.10,.115);
        b(cream,f,0,s*(d/2-.23),y+1.30,11.36,.124,.19);
        b(bronze,f,0,s*(d/2-1.66),y+.20,.13,step-.14,.14);
      }
    }
    b(shadow,f,0,0,lip-.13,w-.74,5.98,d-.87);
    for(let i=0;i<5;i++) b(metal,f,0,0,lip+.17+i*1.09,w-.21,.32,d-.28);
    b(cream,f,0,0,top-1.17,w-.52,.71,d-.55);
    b(heli,f,0,0,top-.54,17.04,.17,16.37);
    helipad(f.cx,f.cz,top-.37,7.58,true,fid,0);
  }

  // A shared parapet follows only the outside of the two measured roofs.
  // Never inset each whole host: that left a slit between roof plates.
  function podium(mall,north) {
    const hosts=[mall,north].filter(Boolean);
    if(!hosts.length) return;
    const perimeter=pacificRoofPerimeter(mall?.ring,north?.ring);
    for(const [i,{fid,ring}] of hosts.entries()) {
      const {put}=parts(fid);
      put(cream,ext([ring],DECK-1.08,DECK));
      // The east return narrows to 0.5 m. Keep a real hollow lip there.
      if(!perimeter || i===0)
        put(gold,hollowParapet(perimeter||ring,DECK,DECK+1.31,0,.2));
    }
  }

  function roofEast({fid}) {
    const {b,put}=parts(fid);
    // w1505237984 is a short court, not a floating podium above the garden.
    const c=frame(-1917.75,4540,0), playing=DECK+.103;
    b(field,c,0,0,DECK,15.5,.075,14);
    b(court,c,0,0,DECK+.075,13.72,.028,12.39);
    for(const s of [-1,1]) {
      b(white,c,0,s*5.82,playing,12.90,.033,.12);
      b(white,c,s*6.39,0,playing,.12,.033,11.51);
      b(shadow,c,s*7.53,0,DECK+3.03,.12,.105,13.79);
      for(const z of [-6.79,-2.25,2.25,6.79])
        b(shadow,c,s*7.53,z,DECK+.075,.115,2.955,.115);
    }
    b(white,c,0,0,playing,.11,.033,11.51);
    // The right hand plant narrows at the diagonal facade. Three inset
    // plinths, open service aisles, slots and a low slatted screen on the
    // garden face. Dimensions and detailing inferred, not a plant schedule.
    for(let k=0;k<3;k++){
      const f=frame(-1926.64+k*7.29,4506+k*1.15,0);
      const len=26-k*2.1;
      b(roof,f,0,0,DECK,6.27,.31,len+1);
      b(shadow,f,0,0,DECK+.31,5.46,2.29,len);
      for(const side of [-1,1]){
        b(metal,f,side*2.95,0,DECK+.31,.19,.055,len-.1);
        for(const v of [-len/2+.23,len/2-.23])
          b(metal,f,side*2.82,v,DECK+.31,.16,2.35,.20);
        for(let j=0;j<4;j++)
          b(roof,f,side*2.78,0,DECK+.65+j*.49,.09,.17,len-.7);
      }
      for(let i=-2;i<=2;i++){
        const [x,z]=f.P(0,i*(len-4.1)/4);
        put(metal,cyl(x,z,DECK+2.60,.42,1.91,1.78,12));
        put(shadow,cyl(x,z,DECK+3.02,.09,1.40,1.40,12));
        put(metal,cyl(x,z,DECK+3.11,.095,.34,.31,8));
      }
    }
    const screen=frame(-1919.35,4521.16,0);
    for(const u of [-10,-5,0,5,10]) b(bronze,screen,u,0,DECK,.16,2.19,.24);
    for(let i=0;i<5;i++) b(metal,screen,0,.18,DECK+.31+i*.41,20.18,.23,.12);
  }

  function pool({fid}) {
    const {b,put,bar}=parts(fid);
    // Main pool between the two towers, with a shallower east leg past
    // the southern end of the east building. Geometry follows available
    // roof setbacks, not the center of the apartment footprint.
    const deck=site.pool.outline;
    const stoneBed=safeInset(deck,.69), wet=safeInset(deck,1.35);
    put(wood,ext([deck],DECK-.05,DECK+.26));
    put(cream,ext([stoneBed],DECK+.22,DECK+.42));
    put(water,ext([wet],DECK+.35,DECK+.49));
    const f=frame(...site.pool.origin,0);
    // A timber bridge, lower ledges and planted islands connect the two
    // basins. The palm roots are supplied once through scbd-site-kit.
    b(wood,f,12.22,15.18,DECK+.45,2.08,.19,7.37);
    for(const s of [-1,1]) {
      // Keep a 10 mm tread joint and the last landing 50 mm above the water.
      for(let i=0;i<3;i++) b(cream,f,12.22+s*(1.22+i*.35),15.02,DECK+.425,.34,.205-i*.045,1.78);
      bar(metal,f,[12.22+s*.78,12.62,DECK+1.35],[12.22+s*.78,16.98,DECK+1.35],.07);
      for(const z of [12.62,16.98]) b(metal,f,12.22+s*.78,z,DECK+.62,.075,.75,.075);
    }
    for(const [x,z] of PP_POOL_TREES){
      const p=frame(x,z,0);
      b(cream,p,0,0,DECK+.16,3.68,1.21,2.42);
      b(green,p,0,0,DECK+1.31,3.24,.095,2.08);
    }
  }
  return {lobby,south,residences,roofEast,pool,site,podium,parterre:fid=>buildPacificParterre(ctx,palette,fid)};
}

// Bentuk's mark: three separate two-tone ribbons within a rotated oval.
// Publish real solids only; the brand reference images are not scene assets.
export function putPacificMedallion(LMK,mat,edge,fid,foldMat=null) {
  const stripe=(a,b,material,depth,offset)=>{
    const path=[];
    const point=(t,k)=>{
      const x=2.18*t, r=Math.sqrt(Math.max(0,1-t*t));
      const y=(.33*Math.sin(Math.PI*t)+k*2.61)*r;
      const a=.26, c=Math.cos(a),s=Math.sin(a);
      return new THREE.Vector2(x*c-y*s,x*s+y*c);
    };
    for(let j=0;j<=20;j++)path.push(point(j/10-1,a));
    for(let j=19;j>0;j--)path.push(point(j/10-1,b));
    const shape=new THREE.Shape(path);
    const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.028,bevelSize:.021,bevelSegments:1});
    LMK.put(material,edge.toWorldGeo(g,0,26.62,offset),fid);
  };
  for(const [lower,upper] of [[-.98,-.45],[-.29,.30],[.45,.98]]) {
    stripe(lower,upper,mat,.34,-.09);
    if(foldMat) stripe(lower+.02,lower+.146,foldMat,.083,.22);
  }
}
