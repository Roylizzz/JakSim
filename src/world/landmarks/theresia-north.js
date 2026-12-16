import * as THREE from 'three';
import { fromLandmarkFrame, PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { parkVehicle } from '../../sim/parked-cars.js';

// North of Jl Sunda. As-built frame, split parking strips and EAST setbacks:
// docs/research/jalan-sunda.md. +u east from the NW corner, +v toward Sunda.
function kit(ctx, {ring, fid}) {
  const [a,b] = [...ring].sort((p,q) => p[1]-q[1]).slice(0,2).sort((p,q) => p[0]-q[0]);
  const f = ctx.LK.frame(...a,Math.atan2(b[1]-a[1],b[0]-a[0]));
  const edge = fromLandmarkFrame(f.cx,f.cz,f.a);
  const emit = (mat,g,role) => ctx.LMK.put(mat,g,fid,{owner:'sarinah-deck',role});
  const box = (mat,u,v,y,w,d,h,role='structure') => emit(mat,ctx.LK.box(f,u,v,y,w,h,d),role);
  return { f,edge,box,emit };
}

export function buildSarinahCanopy(ctx, b, m) {
  const {f,box,emit} = kit(ctx,b);
  // w1514023984 is a separate picked roof. A cantilever back to the frame,
  // NOT a four-metre solid across the paired mapped service lanes.
  emit(m.glass,ctx.LK.ext([b.ring],3.98,4.07),'glazing');
  for(let i=0;i<=19;i++){
    const u=.1+i*38.8/19, d=5.5-u*.5/39;
    box(m.steel,u,(d-.76)/2,3.8,.16,d+.76,.18,'beam');
    box(m.trim,u,d/2,4.07,.08,d,.08,'mullion');
    if(i%3===0) box(m.steel,u,-.34,3.38,.19,.86,.42,'bracket');
  }
  box(m.steel,19.5,-.09,3.82,39,.17,.39,'fascia');
  for(const amt of [.5,1]) {
    const fr=ctx.LK.frame(...f.P(19.5,amt*5.25-.08), f.a+Math.atan2(-.5*amt,39));
    emit(m.steel,ctx.LK.box(fr,0,0,4.07,39,.13,.11),'mullion');
  }
}

// Structural landings are continuous with both ends of each ramp. A given
// opening has no horizontal deck above or below it: the next ramp is 3.34 m up.
const WEST=[6.5,12.8], EAST=[55.2,61.5], RUN0=5.15, RUN1=15.85;
const FIRST=.14, STEP=1.67, SPLIT=10.5, MAX=9;
// Half landings 1,3,5,7,9 are north. Their opposite landings on the south
// sit half a storey below. The last north bay is roof, not another ramp.
const limit=[79.8,79.8,79.8,79.8,79.8,76,76,72,72,68];

export function buildSarinahDeck(ctx,b,m) {
  const { f, edge, box, emit } = kit(ctx,b), shrubs=[];
  const height=i=>FIRST+i*STEP;
  function ramp(slot, y, upSouth) {
    const [l,r]=slot, d=RUN1-RUN0;
    function slope(mat,u,w,h,offset,role) {
      const g=new THREE.BoxGeometry(w,h,d), p=g.attributes.position;
      for(let i=0;i<p.count;i++){
        const t=.5+(upSouth ? 1 : -1)*p.getZ(i)/d;
        p.setY(i,p.getY(i)+t*STEP);
      }
      g.computeVertexNormals();
      emit(mat,edge.toWorldGeo(g,u,y+offset+h/2,SPLIT),role);
    }
    const mid=(l+r)/2, lane=(r-l-.105)/2;
    for(const u of [l+lane/2,r-lane/2])slope(m.paving,u,lane,.22,-.22,'ramp');
    for(const u of [l+.12,r-.12]) slope(m.steel,u,.19,.75,0,'guard');
    slope(m.yellow,mid,.105,.22,-.22,'centre-line');
  }
  function bed(u,v,y,w,d,tree=false) {
    box(m.steel,u,v,y,w,d,.44,'planter');
    box(m.soil,u,v,y+.44,w-.15,d-.15,.055,'soil');
    const n=Math.floor(d/.75);
    for(let i=0;i<n;i++){
      const dv=d*((i+.5)/n-.5);
      if(tree&&Math.abs(dv)<.64) continue;
      const [x,z]=f.P(u,v+dv);
      shrubs.push([x,y+.495,z,i*.46,.79,.56+.065*(i%3),.86,.21,.41,.14,'shrubPucuk']);
    }
    if(tree) (ctx.state.EXTRA_TREES||=[]).push([...f.P(u,v),'ketapang_tier',.7,.86,2,y+.495]);
  }
  function rail(u,v,y,w,d){
    box(m.steel,u,v,y,w,d,.42,'guard');
    box(m.trim,u,v,y+.42,w*.99,d*.99,.55,'guard');
    box(m.steel,u,v,y+.97,w,d,.11,'coping');
  }
  // Lower service lanes remain at grade: w458631484 traverses the southwest
  // notch, w1466932286/7, w1466932828 and w1493169242 feed it from Sunda.
  // No additional surface over the through road, no columns across the mouths.
  // Eastward continuation off the end of mapped w458631484, terminating
  // squarely at the first inclined slab. It does not add a through-road.
  box(m.paving,48.1,18.05,PLINTH_EMBED_Y,30.2,4.4,.14-PLINTH_EMBED_Y,'landing');
  for(let i=0;i<=MAX;i++){
    const y=height(i), south=i%2===0, end=limit[i], start=south?5.63:.15;
    if(i<MAX) ramp(south?EAST:WEST,y,!south);
    if(!i) continue;
    const v0=south?SPLIT:.13, v1=south?20.85:SPLIT;
    const side=south?v1-.19:v0+.19;
    // Keep both sides of a slot open, including the corresponding opening
    // in the upper half. The east end is the part that steps, not a flat cap.
    const corners=[[start,v0],[end,v0],[end,v1],[start,v1]];
    for(const [l,r] of (south?[EAST,WEST]:i===MAX?[EAST]:[WEST,EAST])) {
      const cut=south?[[l,v0],[l,RUN1],[r,RUN1],[r,v0]]:[[r,v1],[r,RUN0],[l,RUN0],[l,v1]];
      corners.splice(south?1:3,0,...cut);
    }
    emit(m.paving,ctx.LK.ext([corners.map(([u,v])=>f.P(u,v))],y-.22,y),'deck');
    const span=end-start;
    box(m.steel,start+span/2,south?20.50:.48,y-.46,span-.15,south ? .62:.48,.32,'beam');
    rail(start+span/2,side,y,span-.28,.19);
    if(i>=4) bed(end-.89,(v0+v1)/2,y,.92,v1-v0-1.11);
    rail(end-.17,(v0+v1)/2,y,.18,v1-v0-.5);
    if(south) rail(start+.18,(v0+v1)/2,y,.17,v1-v0-.5);
    if(i===MAX) rail(9.65,SPLIT-.18,y,6.5,.16);
    box(m.steel,34,SPLIT+(south ? .20:-.20),y,41.6,.12,1.08,'divider');
    // The scarlet parking spine and yellow boundaries belong on opposite
    // half-levels. The pale outer strip remains the actual circulation lane.
    const z=south?13.13:7.87;
    box(m.red,34,z,y,40.8,4.59,.035,'stall-bed');
    box(m.yellow,34,south?15.71:5.29,y,40.8,.41,.034,'line');
    if(i>=MAX-1) {
      for(let j=0;j<=15;j++)box(m.yellow,13.6+j*2.72,z,y+.035,.09,4.59,.031,'bay');
    }
    // parkVehicle de-duplicates in XZ: keep the lower stalls off the IDs
    // occupied on the open top, even when their elevations differ.
    const occupied=i===MAX ? [1,6,8,13] : i===MAX-1 ? [0,3,10,12] : [[2,1,3,2,5,5,9][i-1]];
    // Leave the longest shared model's nose clear of the steel divider.
    const dir=south?1:-1;
    for(const k of occupied)parkVehicle(ctx,...f.P(14.96+k*2.72,z+dir*.35),f.ry+dir*Math.PI/2,y+.035);
  }

  // A white headhouse caps the setback on the opposite, north half of
  // the east turn, leaving the pair of sloping lane mouths unobstructed.
  box(m.steel,64.44,7.18,height(MAX),4.31,5.2,2.08,'headhouse');
  box(m.trim,64.44,7.18,height(MAX)+2.08,4.49,5.35,.16,'roof');
  box(m.dark,64.2,4.55,height(MAX),1.62,.11,1.88,'door');
  // West stair tower spans the uncut north margin. It does not seal the
  // service driveway on the south. Uprights are carried to each retreat.
  box(m.steel,3.1,7.25,PLINTH_EMBED_Y,5.45,14.12,16.81,'core');
  box(m.trim,3.1,7.25,16.66,5.45,14.07,.095,'roof');
  for(let i=0;i<5;i++)box(m.steel,1.04+i*1.02,14.31,.1,.26,.31,16.46,'fin');
  for(const [u,cap] of [[6.2,9],[13.18,9],[23.58,9],[36.2,9],[45.4,9],[54.8,9],[62,9],[67,9],[71,8],[75,6],[79,4]]){
    for(const v of [.48,10.5,20.51]){
      const last=v===SPLIT ? cap : cap - Number((v>SPLIT)===(cap%2===1));
      const top=height(last);
      box(m.steel,u,v,PLINTH_EMBED_Y,.32,.30,top-.22-PLINTH_EMBED_Y,'column');
    }
  }
  // Slender paired vertical screens stand proud of open galleries, without
  // blanking out the steelwork as the former monolithic extrusion did.
  for(let i=0;i<=14;i++){
    const u=6.22+i*4.37;
    for(const dx of [0,.52])box(m.steel,u+dx,20.88,height(2)-.43,.21,.2,11.54,'screen');
  }
  // Mapped corner is set back from Jl H Agus Salim. Keep the footway and
  // the stem of the Y junction clear. Shrubs use the shared vegetation stream.
  registerParcelExclusion(ctx,...f.P(84.6,10.6),4.64,9.35,f.a,'sarinah-east');
  box(m.paving,84.6,10.6,PLINTH_EMBED_Y,9.15,18.52,.31,'apron');
  for(const v of [6.3,15])bed(85.16,v,.16,3.62,7.85,true);
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('sarinah-east',shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
}
