import { BufferGeometry, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Shape, Vector2 } from 'three';

// See docs/research/bundaran-hi-halte.md. The mapped outline is the *union* of
// the floors. In particular the round southern end is not a boarding platform.
export const HI_HALTE = 'w1226072557';
export const HI_XW = 1057;
const landing = .606, platform = 1.4, deck = 6.56;
const mid = z => -497.45 + (z - 1034) * .019;
const side = (z, s) => s < 0 ? -500.46 + (z - 1034.5) * .013 : -494.57 + (z - 1034) * .02596;
const width = z => Math.min(6.78, 3.6 + (z - 1020) * .23);
const bowX = -495, bowZ = 1172.4, radius = 4.56;
const pearl = [.89,.89,.85], steel = [.65,.68,.69], ivory = [.94,.94,.91], glass = [.39,.56,.59],
  smoke = [.23,.30,.34], iron = [.19,.21,.24], oak = [.59,.39,.27], tread = [.68,.48,.33],
  amber = [.94,.72,.19], light = [.99,.93,.78], stone = [.53,.55,.53], earth = [.30,.38,.23];
const frame = (x, y, z, yaw=0) => new Matrix4().makeRotationY(yaw).setPosition(x,y,z);
const outline = (rows, inset=0) => [
  ...rows.map(([z,x,w])=>[x-w+inset,z]),
  ...rows.map(([z,x,w])=>[x+w-inset,z]).reverse()
];
const at = z => [z, (side(z,-1)+side(z,1))/2, (side(z,1)-side(z,-1))/2];
const terrace = [[1020,-497.75,3.6],[1025,-497.62,4.75],[1034,mid(1034),6.78],
  [1149.5,mid(1149.5),6.78],[1152,-495.23,6.27],[1154,-495.2,5.25],[1157,-495.15,3.29],
  [1159,-495.12,2.56],[1161,-495.1,2.14],[1168.35,bowX,2.1]];
const angle = Math.asin(2.1 / radius);
const bow = Array.from({length:31},(_,i)=>{
  const a = Math.PI - angle - (Math.PI-angle)*2*i/30;
  return [bowX+radius*Math.sin(a),bowZ+radius*Math.cos(a)];
});
const perimeter = outline(terrace);
perimeter.splice(terrace.length,0,...bow.slice(1,-1).reverse());
const portals = [1020,1045,1069,1098,1128,1156];
const bays = [1076,1084,1091,1105,1113,1121,1135,1142,1149];

export function buildHiHalte(ctx, { HG, GG, SG, box, putC, addSignQuad, addSignBoard,
  addTurnstileAndKiosk, atlas, uvSign, halteEvents, hi }) {
  const A = ctx.WORLD_ANCHORS;
  function plate(path,y0,y1,color,holes=[]) {
    const shape = ring=>new Shape(ring.map(([x,z])=>new Vector2(x,-z)));
    const base = shape(path);
    base.holes.push(...holes.map(shape));
    const g = new ExtrudeGeometry(base,{depth:y1-y0,bevelEnabled:false});
    putC(g.rotateX(-Math.PI/2).translate(0,y0,0),color);
  }
  // One segment frame for beams, sloping handrails, belting and glazing.
  function run([x,z],[u,v],lo,h,d,col,arr=HG,hi=lo) {
    const len=Math.hypot(u-x,v-z);
    const F=frame((u+x)/2,(lo+hi)/2,(v+z)/2,Math.atan2(z-v,u-x));
    box(arr,Math.hypot(len,hi-lo),h,d,0,0,0,F,col,Math.atan2(hi-lo,len));
  }
  function rail(path,y,wrap=false) {
    for(let i=0;i<path.length;i++) {
      const a=path[i], b=path[(i+1)%path.length];
      if(!wrap && i===path.length-1) break;
      const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2.2));
      run(a,b,y+.56,1.09,.066,glass,GG);
      run(a,b,y+1.145,.085,.085,steel);
      for(let k=0;k<n;k++) box(HG,.065,1.13,.065,a[0]+(b[0]-a[0])*k/n,y+.56,a[1]+(b[1]-a[1])*k/n,null,steel);
    }
  }
  // Keep the crossing at grade and the MRT C throat open. Only the actual
  // boarding area is raised. Neither end gets the generic pair of ramps.
  plate(outline([[1019.5,-497.75,1.25],at(1034.5),at(1059)]),-.15,landing,stone);
  const lower = [at(1069),at(1150),[1156,-495.2,2.64]];
  plate(outline(lower),-.15,platform,steel);
  const rampX = mid(1064), slope=Math.atan2(platform-landing,10);
  const ramp = frame(rampX,landing,1059,-Math.PI/2);
  const wedge=new Shape([new Vector2(0,-.15-landing),new Vector2(10,-.15-landing),
    new Vector2(10,platform-landing-.12),new Vector2(0,-.12)]);
  putC(new ExtrudeGeometry(wedge,{depth:5.31,bevelEnabled:false}).translate(0,0,-2.655).applyMatrix4(ramp),stone);
  box(HG,Math.hypot(10,platform-landing),.16,5.32,5,(platform-landing)/2-.08,0,ramp,pearl,slope);
  for(const s of [-1,1]) {
    const x=rampX+s*2.59;
    run([x,1059],[x,1069],landing+.94,.08,.08,steel,HG,platform+.94);
    for(let j=0;j<=5;j++) box(HG,.072,.94,.072,x,landing+.47+(platform-landing)*j/5,1059+j*2,null,steel);
    rail([[side(1034.5,s)-s*.12,1034.5],[side(1054.65,s)-s*.12,1054.65]],landing);
    rail([[side(1059.25,s)-s*.12,1059.25],[side(1068.9,s)-s*.12,1068.9]],landing);
    box(HG,.38,.03,3.17,side(HI_XW,s)-s*.27,landing+.016,HI_XW,null,amber);
  }
  run([rampX,1059],[rampX,1069],landing+.015,.03,.28,amber,HG,platform+.015);
  // A real opening for the north stair flight. The landing leads south onto
  // the outer gallery; no ceiling slab through stairs or fake second MRT.
  const stairX=-497.42;
  const well=outline([[1039,stairX,1.42],[1052,stairX,1.42]]);
  plate(perimeter,5.98,deck-.13,steel,[well]);
  plate(perimeter,deck-.13,deck,tread,[well]);
  rail(perimeter,deck,true);
  const pitch=13/36, rise=(deck-landing)/36;
  for(let i=0;i<36;i++) box(HG,2.68,rise+.14,pitch,stairX,landing+(i+.5)*rise-.07,1052-(i+.5)*pitch,null,pearl);
  for(const s of [-1,1]) {
    const x=stairX+s*1.36;
    run([x,1052],[x,1039],landing+.44,.87,.12,smoke,GG,deck+.44);
    run([x,1052],[x,1039],landing+.96,.13,.15,iron,HG,deck+.96);
    rail([[x,1039],[x,1052]],deck);
  }
  rail([[stairX-1.36,1052],[stairX+1.36,1052]],deck);
  // Tapered structural pier rather than the OSM upper-level disk on earth.
  putC(new CylinderGeometry(.82,.61,5.44,16).translate(bowX,2.57,bowZ),pearl);
  putC(new CylinderGeometry(2.65,.82,.69,24).translate(bowX,5.635,bowZ),steel);
  // Two tiers: a kerb-height median and the raised concrete bed under
  // the overhanging tip, with roots on actual soil and a free pier collar.
  const garden=[[1156,-495.2,2.1],[1167,-495.04,2.32],[1172,bowX,3.55],
    [1175,bowX,3.77],[1177,bowX,3.81],[1179,bowX,3.25],[1180,bowX,1.78]];
  const bed=garden.map(([z,x,w])=>[z===1156?1156.35:z===1180?1179.72:z,x,w-.15]);
  plate(outline(garden),-.15,.74,stone);
  plate(outline(bed),.74,1.17,pearl);
  plate(outline(bed,.17),1.17,1.25,earth);
  const shrubs=[];
  for(let k=0;k<18;k++) for(const s of [-1,1]) {
    const z=1156.8+k*1.12;
    const x=mid(z)+s*(z>1170 && z<1175?2.13:1.31);
    shrubs.push([x,1.25,z,0,1.01,.92+.13*(k%3),1.15,.21,.42+.045*(k%3),.14,'shrubPucuk']);
  }
  for(const s of [-1,1]){
    shrubs.push([bowX+2.27*s,1.25,1177.56,0,1.47,1.74,1.43,.18,.51,.21,'shrubPalm']);
    for(let i=0;i<3;i++) shrubs.push([bowX+s*(.43+i*.81),1.25,1178.71,0,.88,.75,.86,.28,.51,.15,'shrubPucuk']);
  }
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('bundaran-hi-skydeck',shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);

  // Lower gates, queueing strips and platform screen openings all use the
  // same mapped island edges. No doors on the skydeck column or access.
  const name='Bundaran HI ASTRA', gateZ=1070.48;
  const access = {x:-519,z:1057.5,waypoints:[[-515,.54,1057.33],[-504,.61,1057],
    [rampX,landing,1057],[rampX,landing,1059],[rampX,platform,1069]]};
  const deckId=A ? A.halteDecks.push({kind:'poly',id:HI_HALTE,name,ring:outline(lower,.36),y:platform,access})-1 : -1;
  addTurnstileAndKiosk(HG,SG,box,frame(mid(gateZ),platform,gateZ),0,0,4,
    {...atlas,UV_PIS:uvSign},deckId,hi,halteEvents,5.98-platform);
  for(const s of [-1,1]) {
    run([side(1069,s)-s*.26,1069],[side(1150,s)-s*.26,1150],platform+.02,.04,.37,amber);
    let prev=1069;
    for(const z of bays) {
      const x=side(z,s)-s*.11;
      rail([[side(prev,s)-s*.11,prev],[side(z-1.33,s)-s*.11,z-1.33]],platform);
      const F=frame(x,platform,z,s*Math.PI/2);
      for(const a of [-1,1]) {
        box(HG,.13,2.66,.15,a*1.31,1.33,0,F,iron);
        box(GG,1.16,2.18,.06,a*.601,1.15,0,F,glass);
        box(HG,.06,.85,1.16,a*1.35,.46,-.74,F,steel);
      }
      box(HG,2.71,.42,.19,0,2.48,0,F,iron);
      addSignQuad(SG,2.5,.31,0,2.48,.12,F,atlas.UV_PSD_HDR);
      addSignQuad(SG,2.26,.53,0,.05,-.69,F,atlas.UV_GAPMAT,0,-Math.PI/2);
      halteEvents.doors.push({x:x-s*1.12,y:platform,z,outX:s,outZ:0,deckId,halteIdx:hi});
      prev=z+1.33;
    }
    rail([[side(prev,s)-s*.11,prev],[-495.2+s*2.51,1156]],platform);
  }
  rail([[-497.71,1156],[-492.69,1156]],platform);
  for(const z of [1080,1097,1110,1126]){
    const x=mid(z);
    box(HG,.65,.1,2.6,x,platform+.45,z,null,steel);
    for(const j of [-1,1]) box(HG,.56,.41,.12,x,platform+.205,z+j*.97,null,iron);
    for(const j of [-.82,0,.82]) A?.seats.push({x,y:platform,z:z+j,yaw:Math.PI,kind:'halte',occ:-1});
  }

  // Perforated cladding follows the arch cutouts and flares away from
  // the bus lane above its headroom. Reuse the halte atlas and batches.
  const [u0,v0,u1,v1]=atlas.UV_DIAMOND;
  const vertices=[],uv=[];
  function facet(a,b,c,d,flip,ta,tb,va,vb){
    const corners=[a,b,c,d], coords=[[ta,va],[tb,va],[tb,vb],[ta,vb]];
    for(const j of flip?[0,2,1,0,3,2]:[0,1,2,0,2,3]){
      vertices.push(...corners[j]);
      uv.push(u0+(u1-u0)*coords[j][0],v0+(v1-v0)*coords[j][1]);
    }
  }
  for(const s of [-1,1]) {
    for(let k=1;k<portals.length;k++){
      const start=portals[k-1],end=portals[k];
      function profile(t) {
        const z=start+(end-start)*t, opening=Math.max(0,1-(2*t-1)**2);
        const base=k<3?landing:platform;
        const y=base+(4.9-base)*opening;
        const x=side(z,s)-s*.29, edge=mid(z)+s*(width(z)-.11);
        return [[x,y,z],[x,4.96,z],[x+(edge-x)*.22,5.47,z],[edge,5.98,z]];
      }
      let a=profile(0);
      for(let j=1;j<=24;j++){
        const b=profile(j/24);
        const ta=(j-1)%6/6;
        for(let v=0;v<3;v++) facet(a[v],b[v],b[v+1],a[v+1],s>0,ta,ta+1/6,[0,.55,.72][v],[.55,.72,1][v]);
        a=b;
      }
    }
    for(const z of portals){
      const base=z<=1069?-.15:platform;
      box(HG,.36,4.96-base,1.03,side(z,s)-s*.49,(base+4.96)/2,z,null,steel);
    }
    for(let j=0;j<18;j++){
      const z=1037+j*6.57;
      const x=side(z,s)-s*.29, rim=mid(z)+s*(width(z)-.11);
      putC(new CylinderGeometry(.145,.145,.067,8).translate(x+(rim-x)*.61,5.707,z),light);
    }
  }
  const arches=new BufferGeometry();
  arches.setAttribute('position',new Float32BufferAttribute(vertices,3));
  arches.setAttribute('uv',new Float32BufferAttribute(uv,2));
  arches.computeVertexNormals();
  SG.push(arches);

  // From the north the white canopy winds left, right, left around three
  // lower zinc-roofed rooms. The gap is a continuous walk, not a solid box.
  const roof=10.23;
  const pods=[[1026,1055,-1],[1061,1103,1],[1109,1137,-1]];
  const cover=[[1022,-495.9,1.9]];
  const path=[];
  for(const [start,end,s] of pods){
    const samples=[];
    for(let i=0;i<=16;i++){
      const t=i/16,z=start+t*(end-start);
      const outer=mid(z)+s*(width(z)-.55);
      // Leave the stair well and its upper return clear of the west pod.
      const inner=start===1026 ? mid(z)-2.1-.6*Math.cos(2*Math.PI*t) :
        mid(z)+s*(2.24-4.19*Math.sin(Math.PI*t));
      samples.push([z,(inner+outer)/2,Math.abs(inner-outer)/2]);
      const x=start===1026 ? mid(z)+2.59 : inner-s*1.82;
      cover.push([z,x,1.76]);
      if(i%2===0){
        path.push([x,deck,z]);
        for(const offset of [-1.49,1.49]) if(start!==1026 || offset>0 || z<1037 || z>1052) putC(new CylinderGeometry(.092,.105,roof-deck,8).translate(x+offset,(deck+roof)/2,z),pearl);
      }
    }
    plate(outline(samples),roof-.56,roof-.34,steel);
    for(let i=1;i<samples.length;i++){
      const [az,ax,aw]=samples[i-1],[bz,bx,bw]=samples[i];
      for(const edge of [-s,s]) {
        const a=[ax+edge*(aw-.16),az],b=[bx+edge*(bw-.16),bz];
        run(a,b,deck+1.50,3,.16,i%2===0&&edge===s?oak:smoke);
        run(a,b,deck+2.95,.14,.25,steel);
        run(a,b,deck+.17,.34,.20,steel);
      }
      run([bx-bw+.04,bz],[bx+bw-.04,bz],roof-.31,.062,.077,pearl);
    }
    for(const [z,x,w] of [samples[0],samples.at(-1)]) box(HG,2*w-.3,3.11,.15,x,deck+1.55,z,null,smoke);
  }
  cover.push([1139,-495,3.06],[1142,-495.13,4.12],[1145.5,-495.2,4.45],
    [1148.5,-495.25,4.33],[1151.5,-495.23,3.91],[1153.5,-495.18,3.31],
    [1155,-495.15,2.24],[1155.84,-495.15,1.1],[1156,-495.15,.37]);
  plate(outline(cover),roof,roof+.17,ivory);
  for(let i=1;i<cover.length;i++) {
    const [z,x,w]=cover[i],[a,u,d]=cover[i-1];
    for(const s of [-1,1]) run([u+s*d,a],[x+s*w,z],roof-.045,.13,.15,steel);
    run([x-w,z],[x+w,z],roof-.08,.15,.115,pearl);
    if(i%3===0) run([x-w+.17,z],[x+w-.17,z],roof-.17,.047,.086,light);
    if(z>1137 && z<=1155 && i%2===0) for(const s of [-1,1]) putC(new CylinderGeometry(.087,.098,roof-deck,8).translate(x+s*(w-.34),(deck+roof)/2,z),pearl);
  }
  // Side-mounted signs belong on the glass, above the decorative vault,
  // with no board obscuring views through the round lookout balustrade.
  for(const s of [-1,1]) {
    const z=s>0?1044:1143;
    for (const dz of [-4,4]) box(HG,.38,.93,.12,mid(z+dz)+s*6.78,deck+.48,z+dz,null,iron);
    const f=frame(mid(z)+s*6.90,deck+.66,z,s*Math.PI/2+.019);
    addSignBoard(HG,SG,box,10.6,1.17,.22,0,0,0,f,uvSign,iron,false);
  }
  const skyAccess={x:-475,z:1057,waypoints:[[-481,.54,1057],[-490,.61,1057],[stairX,landing,1057],
    [stairX,landing,1052],[stairX,deck,1038.75],[stairX,deck,1037.72],[-494.83,deck,1037.72],...path.filter(p=>p[2]>=1039),[mid(1149),deck,1149],[bowX,deck,1168.5]]};
  const skyId=A ? A.halteDecks.push({kind:'poly',name:'Skydeck · '+name,id:HI_HALTE+':skydeck',
    ring:perimeter,y:deck,access:skyAccess})-1 : -1;
  const [lookX,lookZ]=ctx.state.HI?.c||ctx.toXZ(106.823,-6.19498);
  for(let k=0;k<16;k++){
    const t=(k-1)*Math.PI*1.09/14-.545*Math.PI;
    const r=k%3===0?2.34:3.58;
    halteEvents.skydeck.push({x:k?bowX+Math.sin(t)*r:bowX,y:deck,z:k?bowZ+Math.cos(t)*r:bowZ,lookX,lookZ,deckId:skyId});
  }
  return 2;
}
