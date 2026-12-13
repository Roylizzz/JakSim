import * as THREE from 'three';
import { PLINTH_EMBED_Y, strutBetween } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';
import { axisSlots } from './scbd-pcp-arrival.js';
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
      for(const s of [-1,1]) b(gold,f,u+.18*s,1.12,y+.87,.073,.91,.093);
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
      put(gold,hollowParapet(ring,7.48,8.95,0,.49));
      put(warm,hollowParapet(ring,8.89,9,0,.38));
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
    put(clear,ext([ring],5.65,6.21));
    put(gold,hollowParapet(ring,5.34,6.45,0,.48));
    put(wood,ext([safeInset(ring,.19)],5.48,5.70));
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
      const a=p(-1.91,3.81,.36),c=p(1.91,3.81,.36),d=p(1.91,7.65,.116),e=p(-1.91,7.65,.116);
      const sides=[];
      for(const s of [-1,1]){
        const x=s*1.91,lo=p(x,7.65,.116),hi=p(x,3.81,.36),toe=p(x,7.65,.02),heel=p(x,3.81,.02);
        sides.push(hi,lo,toe,hi,toe,heel);
        bar(metal,f,[u+x,3.74,1.27],[u+x,7.50,1.04],.067);
        for(const v of [3.79,7.38]) b(metal,f,u+x,v,v<4?.31:.10,.091,.98,.091);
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
    b(shadow,f,0,4.94,4.31,9.7,.83,.28);
    label(f,0,5.10,4.43,'SOUTH LOBBY',.54,white);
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

  function roofEast({fid}) {
    const {b,put}=parts(fid);
    // The short court is w1505237984, not a blue slab over the dome path.
    // Raise this court above the adjacent decorative scallops, keeping a
    // continuous foundation back down to the roof plate.
    const playing=DECK+.54;
    const c=frame(-1917.75,4540,0);
    b(field,c,0,0,DECK-.035,15.5,.76,14);
    b(court,c,0,0,playing+.15,13.72,.091,12.39);
    for(const s of [-1,1]) {
      b(white,c,0,s*5.82,playing+.23,12.82,.053,.12);
      b(white,c,s*6.39,0,playing+.23,.12,.053,11.69);
      b(shadow,c,s*7.53,0,playing+3.07,.10,.105,13.68);
      for(const z of [-6.79,-2.25,2.25,6.79])
        b(shadow,c,s*7.53,z,playing+.16,.115,2.98,.115);
    }
    b(white,c,0,0,playing+.23,.11,.053,11.53);
    // Plant sits inside the tapered north-east wing. The former outer
    // chiller bank extended over open air beyond the diagonal facade.
    for(let k=0;k<3;k++){
      const f=frame(-1926.64+k*7.29,4506+k*1.15,0);
      const len=27-k*2.1;
      b(roof,f,0,0,DECK-.04,6.5,.41,len+1);
      b(shadow,f,0,0,DECK+.29,5.46,2.31,len);
      for(let i=-2;i<=2;i++){
        const [x,z]=f.P(0,i*(len-4.1)/4);
        put(metal,cyl(x,z,DECK+2.55,.48,1.95,1.78,10));
        put(shadow,cyl(x,z,DECK+2.98,.23,1.40,1.40,10));
      }
    }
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
  return {lobby,south,residences,roofEast,pool,site};
}

// Paired sinusoidal breaks form the elliptical ribbon emblem seen on the
// building. These are freestanding bronze-depth navy solids rather than
// three bars or a square corporate mark copied from a generic logo atlas.
export function putPacificMedallion(LMK,mat,edge,fid) {
  const strip=(a,b)=>{
    const path=[];
    for(let j=0;j<=24;j++){
      const x=j/12-1, radius=2.61*Math.sqrt(Math.max(0,1-x*x));
      const y=(.42*Math.sin(Math.PI*x)-.07*x)*Math.sqrt(Math.max(0,1-x*x));
      path.push([2.18*x,Math.max(-radius,Math.min(radius,y+a*radius))]);
    }
    for(let j=23;j>0;j--){
      const x=j/12-1, radius=2.61*Math.sqrt(1-x*x);
      const y=(.42*Math.sin(Math.PI*x)-.07*x)*Math.sqrt(1-x*x);
      path.push([2.18*x,Math.max(-radius,Math.min(radius,y+b*radius))]);
    }
    const shape=new THREE.Shape(path.map(([u,v])=>new THREE.Vector2(u,v)));
    const g=new THREE.ExtrudeGeometry(shape,{depth:.4,bevelEnabled:false});
    LMK.put(mat,edge.toWorldGeo(g,0,26.62,-.09),fid);
  };
  strip(-1.3,-.45); strip(-.31,.23); strip(.39,1.3);
}
