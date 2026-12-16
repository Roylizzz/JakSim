import { rectsWithHoles } from './komdigi-site-plan.js';
import * as THREE from 'three';
import { computeWallAlignedOBB, PLINTH_EMBED_Y, pointInRing } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { put3DText } from './text-3d.js';

// Evidence, provenance and inferred dimensions: docs/research/pullman-rear-26.md.
export const ANNEX_BRIDGE = Object.freeze({ left: -379.15, right: -369.98, z: 1043, y: 5.4, width: 2.65 });
export const BANK_ATRIUM = Object.freeze({ u: -2.3, v: -1.8, radius: 11.22, deck: 45.6, h: 49 });

function kit(ctx,b,owner) {
  const { box, cyl, ext, frame, safeInset, hollowParapet } = ctx.LK;
  const o = computeWallAlignedOBB(b.ring);
  const f = frame(o.boxCx,o.boxCz,o.a);
  const put=(m,g,role)=>ctx.LMK.put(m,g,b.fid,{owner,role});
  const plate=(m,d,lo,hi,role)=>put(m,ext([safeInset(b.ring,d)],lo,hi),role);
  const block=(m,u,v,y,w,h,d,role)=>put(m,box(f,u,v,y,w,h,d),role);
  const parapet=(m,d,lo,hi,wall)=>put(m,hollowParapet(b.ring,lo,hi,-d,wall),'coping');
  const text=(m,value,u,v,y,n,h,d=0.09)=>{
    const [x,z]=f.P(u,v);
    put3DText(ctx.LMK,m,value,x,y,z,...n,h,d,b.fid,.09,.04);
  };
  return {o,f,put,plate,block,parapet,text,cyl};
}

export function buildBankIndex(ctx,b,m) {
  const s=kit(ctx,b,'bank-index'), { f,put,block,plate,parapet,text,cyl }=s;
  const { u,v,radius,deck,h }=BANK_ATRIUM;
  plate(m.stone,.93,PLINTH_EMBED_Y,.27,'threshold');
  plate(m.black,.93,.24,4.25,'ground-floor');
  // The OSM H has a continuous middle bridge and two narrow recesses.
  // Narrow graphite joints on mirror glass, not heavy silver floor bands.
  plate(m.blue,.24,4.24,45.12,'curtain-wall');
  const ring=ctx.LK.safeInset(b.ring,.12);
  for (const e of ctx.LK.edges(ring,2.2)) {
    const frame=e.fr;
    for(let y=5.1;y<44.85;y+=1.39){
      put(m.black,ctx.LK.box(frame,e.l*.5,.102,y,e.l-.02,.055,.085),'glazing-joint');
    }
    const n=Math.max(1,Math.round(e.l/1.78));
    for(let i=0;i<n;i++){
      const d=(i+.5)*e.l/n;
      put(m.black,ctx.LK.box(frame,d,.071,4.35,.047,40.72,.116),'glazing-joint');
    }
  }
  // Recess projection reads through ground level as a real sheltered lobby.
  block(m.blue,-24.2,1.72,.25,6.95,3.75,12.05,'west-lobby');
  block(m.black,-24.75,2.4,3.76,5.1,.59,26.6,'west-canopy');
  block(m.metal,-26.84,2.4,3.70,.28,.48,26.7,'canopy-fascia');
  for (const q of [-9.1,-4.4,8.65,12.7]) block(m.metal,-26.37,q,.27,.26,3.51,.32,'columns');
  for (let i=-4;i<=4;i++) block(m.metal,-26.49,2.55+i*.69,.28,.105,3.31,.118,'door-frame');
  const west=[-f.u[0],-f.u[1]];
  text(m.white,'PLAZA BANK INDEX',-27.04,2.4,4.16,west,.86,.12);
  text(m.letters,'BANK INDEX',-27.09,12.22,42.8,west,1.46,.16);
  // Aerials show a dark green circular cover, aligned with the atrium.
  // Record it as a roof skylight interpretation, not a rooftop helipad.
  plate(m.grey,.2,45.12,deck,'roof-deck');
  parapet(m.metal,.12,45.31,46.08,.36);
  for (const z of [-15.35,14.7]) {
    block(m.white,9.96,z,deck,18.22,.14,7.44,'roof-apron');
    block(m.metal,12.4,z,45.7,8.19,1.02,4.44,'plant-wall');
    block(m.grey,12.4,z,46.65,8.37,.17,4.63,'plant-roof');
  }
  const [x,z]=f.P(u,v);
  put(m.black,cyl(x,z,deck,1.73,radius+.18,radius+.03,40),'atrium-drum');
  put(m.roofGreen,cyl(x,z,47.32,1.68,radius+.03,radius-.78,40),'atrium-cover');
}

export function buildPullmanAnnex(ctx,b,m) {
  const { f,put,plate,block,parapet,text }=kit(ctx,b,'pullman-annex');
  plate(m.stone,.075,PLINTH_EMBED_Y,.21,'threshold');
  plate(m.sand,.43,.2,44.65,'annex-envelope');
  // A pale, nearly blank wall and paired punched windows, not a clone of
  // the blue banded office towers. Use a sparser service face at the rear.
  for(const side of [-1,1]){
    const end=side*28.29;
    for(const u of [-10.55,9.65])for(let i=0;i<12;i++){
      const y=2.33+i*3.44;
      block(m.dark,u,end,y,3.14,1.22,.11,'window-reveal');
      block(m.glass,u,end+side*.07,y+.11,2.88,1.03,.08,'window');
      for(const dx of [-.48,.48])block(m.metal,u+dx,end+side*.14,y+.1,.052,1.1,.09,'mullion');
    }
    for (const v of [-15.5,-4,6.8,18.4])for(let i=0;i<9;i++){
      const y=2.65+i*3.44;
      block(m.dark,side*16.78,v,y,.16,1.35,4.9,'service-reveal');
      for(let k=0;k<4;k++)
        block(m.metal,side*16.80,v,y+.05+k*.325,.17,.09,4.74,'vent-louver');
    }
  }
  // South approach canopy faces the outdoor parking. Photo confirms ANNEX BUILDING.
  block(m.glass,-7.25,28.25,.22,14.1,3.6,.14,'arrival-doors');
  block(m.sand,-7.25,30.14,4.05,16.6,.46,4.75,'arrival-canopy');
  block(m.white,-7.25,32.38,3.91,16.72,.59,.29,'arrival-fascia');
  for (const u of [-14.7,.15]) block(m.white,u,31.63,.21,.54,3.85,.47,'column');
  text(m.lettersWhite,'ANNEX BUILDING',-7.25,32.55,4.012,f.v,.49,.09);
  // A single long ribbed cover and narrow utility bay follow the imagery.
  plate(m.grey,.2,44.55,44.8,'roof-deck');
  parapet(m.sand,.12,44.7,45.52,.36);
  block(m.dark,.9,-1.3,44.71,29.3,.47,46.30,'roof-cover');
  for(let i=-14;i<=14;i++)block(m.metal,.9+i*.96,-1.3,45.16,.09,.093,45.88,'standing-seam');
  block(m.white,.9,24.4,44.79,28.4,1.01,4.36,'service-cap');
  block(m.dark,.9,24.4,45.80,27.9,.12,4.01,'service-roof');
  const {left,right,z,y,width}=ANNEX_BRIDGE;
  const cf=ctx.LK.frame((left+right)/2,z,0), span=right-left;
  const bar=(mat,x,v,by,w,h,d,role)=>put(mat,ctx.LK.box(cf,x,v,by,w,h,d),role);
  // Documented at level 2. Span, enclosure and exact location approximate.
  bar(m.stone,0,0,y-.29,span,.29,width,'link-deck');
  for (const sign of [-1,1]){
    bar(m.glass,0,sign*(width/2-.07),y,span,2.22,.14,'link-glass');
    for (let i=0;i<=5;i++)bar(m.metal,span*(i/5-.5),sign*(width/2-.045),y,.089,2.26,.11,'link-mullion');
  }
  bar(m.white,0,0,y+2.20,span,.195,width+.12,'link-roof');
}

export const REAR_PARK_SETS = Object.freeze([
  [1074.28,-1], [1092.60,1], [1106.98,-1], [1125.86,-1], [1139.45,1]
]);
export const REAR_PARK_PLANTERS=Object.freeze([1077.25,1090.91,1111.84,1127.95,1143.60]);
export function buildPullmanRearParking(ctx,b,m) {
  const { frame, box, ext, safeInset }=ctx.LK;
  const ground=.058;
  const put=(m,g,role)=>ctx.LMK.put(m,g,b.fid,{owner:'pullman-rear',role});
  const f=frame(0,0,0);
  const bar=(m,x,z,y,w,h,d,role)=>put(m,box(f,x,z,y,w,h,d),role);
  const dry=safeInset(b.ring,.23);
  put(m.paver,ext([dry],PLINTH_EMBED_Y,ground),'parking-apron');
  // The main parking aisles are already in OSM and the driving graph.
  // Never place bays, wheel-stops or bushes in the service centreline.
  const clearance=(x,z,r)=>pointInRing(x,z,dry) &&
    (ctx.roadIntel?.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:18})??99)>r;
  for (const [z,side] of REAR_PARK_SETS) {
    const dividers=new Map();
    for(let i=0;i<8;i++){
      const x=-365.14+i*2.72;
      if(!clearance(x,z,2.55) || !clearance(x-1.36,z,2.4) || !clearance(x+1.36,z,2.4)) continue;
      dividers.set(i,x-1.36);
      dividers.set(i+1,x+1.36);
      bar(m.wheelstop,x,z+side*1.89,ground,1.49,.094,.18,'wheel-stop');
      if(i%5!==2 && (i+Math.round(z))%6!==0)parkVehicle(ctx,x,z,side>0?-Math.PI/2:Math.PI/2,ground,'car');
    }
    for(const x of dividers.values())bar(m.paint,x,z,ground,.095,.017,4.82,'stall');
  }
  const rows=[], trees=[];
  for(const [i,z] of REAR_PARK_PLANTERS.entries()){
    const x=i%2?-367.08:-337.2;
    if(!clearance(x,z,1.85)) continue;
    trees.push([x,z]);
    bar(m.wheelstop,x,z,ground,2.55,.22,2.96,'bed-curb');
    bar(m.soil,x,z,ground+.22,2.26,.035,2.67,'bed-soil');
    (ctx.state.EXTRA_TREES ||= []).push([x,z,i%3?'ketapang_tier':'glodokan',.71,.85,2,ground+.255]);
    for(const dz of [-.82,.84])rows.push([x,ground+.255,z+dz,i*.31,.68,.62,.79,.19,.39,.15,'shrub']);
  }
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('pullman-rear',rows);
  else (globalThis.window || globalThis).__EXTRA_SHRUBS?.push(...rows);
  registerParcelExclusion(ctx,-351,1104.54,18.8,46.55,0,'pullman-rear');
  // This gate also runs on late landmark roots, so keep the bed centres open.
  (ctx.CUSTOM_NO_TREE_RECTS ||= []).push(...rectsWithHoles(
    [-370,-331.12,1056.8,1152.1],trees,.66));
}
