import { Matrix4 } from 'three';
import {
  SARINAH_CROSS as cross, SARINAH_JPO, SARINAH_MOUTH as mouth, SARINAH_YAW as angle,
  sarinahLanding, sarinahPoint as point, sarinahSpanEnd, sarinahPlanters,
} from './sarinah-jpo.js';

// w816222063 meets the south zebra at z=387.5. Start AFTER the zebra
// envelope and end at the centre of the platform's sloping north face.
export const SARINAH_HALTE = 'w1226072558';
export const RAMP_START = [-492.15,389.7];
export const RAMP_END = [-495.17,438.75];
const [x,z] = RAMP_START, dx=RAMP_END[0]-x, dz=RAMP_END[1]-z;
const length=Math.hypot(dx,dz), yaw=Math.atan2(-dz,dx);
const ash=[.54,.56,.55], pale=[.84,.83,.79], yellow=[.96,.73,.25], iron=[.36,.39,.4],
  white=[.94,.93,.89], black=[.13,.15,.19], blue=[.08,.38,.74];

function at(x,z,yaw) {
  return new Matrix4().makeRotationY(yaw).setPosition(x,0,z);
}

export function buildSarinahApproach(ctx, {box,HG,SG,addSignQuad,uvSign,atlas,top}) {
  const F=at(x,z,yaw);
  const piece=(u,v,y,w,d,h,color,slope=0)=>box(HG,w,h,d,u,y,v,F,color,slope);
  const ground=.62, slope=Math.atan2(top-ground,length), rise=(top-ground)/length;
  const y=u=>ground+u*rise;
  const line=(u,v,up,w,d,h,color)=>piece(u,v,y(u)+up,w/Math.cos(slope),d,h,color,slope);
  const mid=length/2;
  // Flush landing between the north rail ends and the pelican at z=387.5.
  // Below zebra paint, above the generic turf between the bus lanes.
  piece(-1.11,0,.285,2.22,4.15,.67,ash);
  piece(-1.10,-.46,.636,2.16,.31,.03,yellow);
  // Tapered approach. The portal, handrails and edging use the SAME slope.
  line(mid,0,-.55,length,4.22,.89,ash);
  line(mid,0,-.052,length,4.16,.106,pale);
  line(mid,-.46,.018,length-.06,.31,.027,yellow);
  for(const u of [1.07,mid,length-1.91]) line(u,.093,.04,.44,1.39,.023,yellow);
  for(let u=2.1;u<length;u+=2.1) {
    for(const sign of [-1,1]) line(u,sign*.97+sign*.1,.01,.047,1.44,.017,ash);
  }
  const plants=[];
  for(const s of [-1,1]){
    line(mid,s*1.965,.10,length,.21,.19,iron);
    for(const h of [.34,1.01]) line(mid,s*1.965,h,length,.085,.073,iron);
    for(let i=0;i<=44;i++){
      const u=.12+(length-.24)*i/44;
      piece(u,s*1.965,y(u)+.55,.057,.065,.92,iron);
    }
    // Green edges are OUTSIDE the rail, never pots down the centre of the walk.
    for(const u of [10.8,16.8,30.2,36.2,42.2]) {
      line(u,s*2.244,.16,5.85,.34,.89,ash);
      line(u,s*2.244,.63,5.85,.34,.05,iron);
      for(let j=-3;j<=3;j++) {
        const a=u+j*.789;
        plants.push([x+(a*dx-s*2.244*dz)/length,y(a)+.656,z+(a*dz+s*2.244*dx)/length,
          yaw,.84,.57+(j%2)*.09,.43,.18,.37,.12,'shrubPucuk']);
      }
    }
    for(let j=0;j<21;j++){
      const w=length/21;
      line((j+.5)*w,s*2.113,-.11,w,.035,.2,j%2?yellow:black);
    }
  }
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('sarinah-ramp',plants);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...plants);
  // Silver double-headed standard beside the walk (not on its tactile line).
  const u=24.8,v=-2.18;
  piece(u,v,y(u)+4.55,.18,.19,9.44,iron);
  piece(u,v,y(u)+.12,.4,.39,.79,ash);
  const lamp=at(x+(u*dx-v*dz)/length,z+(u*dz+v*dx)/length,yaw-Math.PI*.5);
  for(const side of [-1,1]){
    for(const y0 of [9.12,9.36]) box(HG,3.49,.065,.09,side*1.69,y(u)+y0+.35,0,lamp,iron,side*.20);
    box(HG,1.07,.23,.33,side*3.08,y(u)+9.88,0,lamp,ash,side*.2);
    box(HG,.94,.042,.27,side*3.08,y(u)+9.75,0,lamp,white,side*.2);
  }
  // The black nameboard sits under the low north lintel, not atop the roof.
  for (const s of [-1,1]) {
    piece(length-.31,s*1.88,top+1.55,.51,.35,3.13,white);
    piece(length-.59,s*1.88,top+1.31,.11,.27,2.63,blue);
  }
  piece(length-.31,0,top+2.72,.51,3.45,.69,black);
  addSignQuad(SG,3.37,.58,length-.59,top+2.72,0,F,uvSign,-Math.PI/2);
  // Stop bars before the southern pelican crossing. The main carriageway
  // runs NORTH on the west side; the bus lanes have separate paint levels.
  const road=at(-507.56,391.24,-.0392);
  box(HG,15.4,.031,.40,0,.527,0,road,white);
  for(const [x,z,ang] of [[-498.45,409,-.04775],[-488.38,423,Math.PI-.05352]]) {
    const fr=at(x,z,ang);
    addSignQuad(SG,6.12,2.28,0,.652,0,fr,atlas.UV_BUSWAY,Math.PI/2,-Math.PI/2);
  }
  box(HG,3.12,.032,.4,0,.631,0,at(-497.59,391.64,-.04775),white);
}

// See docs/research/mh-thamrin-halte.md. Local x points to Sarinah, +z to HI.
// The long uphill roof at the north end follows the two real flights; only
// the high southern hall cantilevers over either busway.
export function buildSarinahHalte(ctx, kit) {
  const {HG,GG,SG,box,addSignQuad,addTurnstileAndKiosk,atlas,uvSign,halteEvents,hi}=kit;
  const A=ctx.WORLD_ANCHORS;
  const bridge=ctx.ROADS?.find(rd=>rd.r.id===SARINAH_JPO);
  const yBridge=bridge?.yfn?.(0) ?? ctx.JPOSEG?.find(seg=>seg[6])?.[2] ?? 5.84;
  const deck=yBridge-.015, top=1.4, half=2.76, end=96.1;
  const ivory=[.88,.87,.82], zinc=[.63,.65,.64], silver=[.74,.77,.76],
    teak=[.61,.35,.23], rust=[.48,.25,.15], smoke=[.27,.39,.44],
    steel=[.19,.23,.25], light=[.97,.93,.81];
  const F=at(...point(0,0),angle);
  const part=(x,z,y,w,d,h,c,arr=HG)=>box(arr,w,h,d,x,y,z,F,c);
  function run(x,a,b,ya,yb,w,h,c,arr=HG) {
    const frame=at(...point(x,(a+b)/2),angle-Math.PI/2);
    box(arr,Math.hypot(b-a,yb-ya),h,w,0,(ya+yb)/2,0,frame,c,Math.atan2(yb-ya,b-a));
  }
  const floor=(w,a,b,y,h,c)=>part(0,(a+b)/2,y-h/2,w*2,b-a,h,c);
  const wp=(x,z,y)=>{const [wx,wz]=point(x,z);return [wx,y,wz]};
  const ring=(w,a,b)=>[point(-w,a),point(w,a),point(w,b),point(-w,b)];
  const sideSign=(s,x,z,y,w,h,uv)=>{
    part(s*x,z,y,.145,w,h,black);
    addSignQuad(SG,w-.09,h-.065,s*(x+.099),y,z,F,uv,s*Math.PI/2);
  };
  buildSarinahApproach(ctx,{...kit,top});
  const hang=sarinahPlanters(yBridge);
  if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('sarinah-jpo',hang);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...hang);
  floor(half,0,end,top,1.34,ash);
  for(const s of [-1,1]) {
    part(s*(half-.025),end/2,top-.24,.10,end,.27,steel);
    part(s*2.62,12.9,top+.93,.08,25.8,.075,iron);
    part(s*2.62,12.9,top+.51,.055,25.8,.76,smoke,GG);
  }
  // The platform widens from the central ramp. Black edging continues on
  // the sides, leaving the entire north entrance clear.
  for(const s of [-1,1])part(s*2.42,.14,top+.48,.52,.14,.92,iron);
  // Pelican → open median approach → step-free west aisle beside the stair
  // → turnstiles. Do not send a passenger diagonally through a moving bus.
  const gate=23.4;
  const access={x:-466,z:388.5,waypoints:[[-478,.555,388],[-486.5,.62,388],[-492,.62,387.5],
    [RAMP_START[0],.62,RAMP_START[1]],[RAMP_END[0],top,RAMP_END[1]],
    wp(-1.85,3.8,top),wp(-1.85,19,top),wp(-.88,gate,top)]};
  const id=A ? A.halteDecks.push({kind:'poly',id:SARINAH_HALTE,name:'M.H. Thamrin',
    y:top,ring:ring(half-.1,.05,end-.1),access})-1 : -1;
  const turn=F.clone().setPosition(...wp(0,gate,top));
  addTurnstileAndKiosk(HG,SG,box,turn,0,0,3,{...atlas,UV_PIS:uvSign},id,hi,halteEvents,deck-.37-top);
  // Join the offset tactile guide to the accessible aisle and stair warning.
  part(.22,1.51,top+.014,.28,3.02,.028,yellow);
  part(-.78,3.16,top+.018,1.79,.28,.036,yellow);
  part(.22,4.07,top+.014,.28,1.54,.028,yellow);
  part(.63,5.04,top+.022,3.39,.4,.044,yellow);
  part(-1.85,11.3,top+.013,.27,16.6,.026,yellow);
  for(const z of [3.2,19.1])part(-1.83,z,top+.035,.72,.37,.032,yellow);

  // Double-height north gallery, escalator on the east, stairs on the west.
  // No generic floor slab through the flight or glass wall at the entry.
  const foot=5.35, head=18.1, steps=27;
  const rise=(deck-top)/steps, pitch=(head-foot)/steps;
  for(let k=0;k<steps;k++)for(const s of [-1,1]){
    const x=s===1?1.53:-.24;
    part(x,foot+(k+.5)*pitch,top+(k+.5)*rise-.065,1.57,pitch,.13+rise,s===1?steel:zinc);
  }
  run(.65,foot,head,top-.16,deck-.16,3.55,.28,ash);
  for(const x of [-1.09,.63,2.38]) {
    run(x,foot,head,top+.49,deck+.49,.13,.91,smoke,GG);
    run(x,foot,head,top+.96,deck+.96,.15,.11,steel);
    run(x,foot,head,top+.11,deck+.11,.16,.22,iron);
  }
  floor(mouth,head,35.3,deck,.375,zinc);
  floor(4.98,35.3,end,deck,.375,zinc);
  part(-1.72,head+.05,deck+.56,1.88,.13,1.14,smoke,GG);
  part(-1.72,head+.05,deck+1.12,1.91,.15,.075,steel);
  for(const s of [-1,1]){
    for(let i=0;i<=5;i++){
      const z=foot+(head-foot)*i/5, upper=top+3.12+(deck-top-.2)*i/5;
      part(2.58*s,z,(top+upper)/2,.25,.33,upper-top,ivory);
    }
    part(s*2.58,.14,top+1.55,.26,.28,3.1,ivory);
    run(s*2.58,foot,head,top+2.91,deck+2.71,.25,.14,ivory);
    part(2.58*s,(head+25.9)/2,(deck+top-.375)/2,.13,25.9-head,deck-top-.375,smoke,GG);
    part(2.58*s,9.3,top+1.99,.08,17.4,1.83,smoke,GG);
    part(s*2.58,21.6,(top+deck-.375)/2,.28,.33,deck-.375-top,ivory);
    run(s*2.43,foot,head,top+2.83,deck+2.63,.094,.089,light);
    sideSign(s,2.84,23.3,deck-.66,8.42,1.07,uvSign);
  }

  // Open upper transfer. Each span lands on the exact same floor; the
  // east stair route is available to the existing pedestrian controller.
  const east=sarinahLanding(true,yBridge), [bx,bz]=sarinahSpanEnd(true);
  const upper={x:east.foot[0],z:east.foot[1],waypoints:[
    [east.foot[0],.24,east.foot[1]],[east.start[0],yBridge,east.start[1]],
    [east.x,yBridge,east.z],[bx,yBridge,bz],wp(mouth,cross,deck),wp(0,cross,deck),wp(0,26,deck)]};
  const upstairs=A ? A.halteDecks.push({kind:'poly',id:SARINAH_HALTE+':hall',
    name:'M.H. Thamrin · Level 2',ring:ring(mouth-.12,head+.03,end-.1),y:deck,access:upper})-1 : -1;
  for (const z of [26,24,28,32.3])for(const s of [1,-1]) {
    const [x,wz]=point(s*1.79,z),[lookX,lookZ]=point(s*38,z);
    halteEvents.skydeck.push({x,y:deck,z:wz,lookX,lookZ,deckId:upstairs});
  }
  part(0,cross,deck+.014,mouth*2,.27,.028,yellow);
  part(0,(head+cross)/2,deck+.014,.28,cross-head-.28,.028,yellow);
  for(const s of [-1,1]) {
    for(const [a,b] of [[head,cross-1.72],[cross+1.72,35.3]]){
      for(const up of [.35,.69,1.04])part(2.91*s,(a+b)/2,deck+up,.066,b-a,.063,steel);
      for(const z of [a,(a+b)/2,b])part(s*2.91,z,deck+.54,.079,.086,1.08,iron);
    }
    for(const z of [head+.12,22.8,27.87,32.51,35.05])part(s*2.77,z,deck+1.46,.24,.27,2.92,ivory);
  }

  // Lower boarding bays are south of the fare line. No doors into the
  // glazed stairwell. Apertures and boarding targets share the same pitch.
  const bays=9, start=26.1, step=(end-start)/bays;
  for(const s of [-1,1]) {
    const x=s*2.60;
    part(s*2.29,(start+end)/2,top+.017,.32,end-start,.034,yellow);
    for(let k=0;k<=bays;k++){
      const z=start+k*step, h=deck-top-.375;
      part(x,z,(deck+top-.375)/2,.28,.35,h,ivory);
      if(k===bays)break;
      const center=z+step/2;
      for(const a of [-1,1]) {
        const len=(step-3.3)/2;
        part(x,center+a*(1.47+len/2),top+1.13,.08,len,2.26,smoke,GG);
        part(x,center+a*(1.47+len/2),top+.96,.1,len,.08,steel);
        part(x,center+a*1.37,top+1.39,.16,.14,2.78,ivory);
        part(x,center+a*.68,top+1.14,.049,1.24,2.27,smoke,GG);
      }
      part(x,center,top+2.57,.22,2.86,.51,steel);
      part(x,center,deck-.545,.27,step-.35,.34,ivory);
      if(k===3||k===7)sideSign(s,2.80,center,deck-.89,5.6,.71,uvSign);
      addSignQuad(SG,2.41,.49,s*1.93,top+.05,center,F,atlas.UV_GAPMAT,s*Math.PI/2,-Math.PI/2);
      const [wx,wz]=point(s*1.65,center);
      halteEvents.doors.push({x:wx,y:top,z:wz,outX:s*Math.cos(angle),outZ:-s*Math.sin(angle),deckId:id,halteIdx:hi});
    }
  }
  for(const z of [42,57.6,73.1,88.7]) {
    part(0,z,top+.45,.61,2.73,.1,silver);
    for(const t of [-1,1])part(0,z+t,top+.2,.54,.11,.4,steel);
    for(const d of [-.83,0,.83]) {
      const [x,wz]=point(0,z+d);
      A?.seats.push({x,y:top,z:wz,yaw:angle,kind:'halte',occ:-1});
    }
  }
  part(0,end-.12,top+.59,5.3,.13,1.16,smoke,GG);
  part(0,end-.12,top+1.17,5.45,.18,.08,steel);

  // Warm terracotta screens and full-height glazing stop short of the
  // upper junction. Retain the long open balcony at the south end.
  for(const s of [-1,1]) {
    for(let j=0;j<15;j++) {
      const z=37.3+4*j;
      part(s*4.82,z-1.89,deck+1.45,.19,.22,2.91,ivory);
      part(s*2.62,z-1.89,deck+1.45,.22,.25,2.91,ivory);
      part(s*2.62,z-1.89,deck-.46,4.51,.26,.19,ivory);
      if(j<13){
        part(s*4.76,z,deck+1.43,.09,3.78,2.86,smoke,GG);
        part(s*4.82,z+.58,deck+1.43,.09,.085,2.86,zinc);
        if(j!==0&&j!==6) {
          part(s*4.88,z-.93,deck+1.43,.13,1.71,2.86,teak);
          for(const dz of [-.73,-.29,.13,.58])part(s*4.96,z-.93+dz,deck+1.43,.08,.065,2.86,rust);
        }
      }else{
        for(const h of [.33,.68,1.05])part(s*4.82,z,deck+h,.07,3.78,.069,steel);
      }
      if(j%2===0)part(s*2.04,z,deck+2.79,.49,.42,.05,light);
    }
    part(s*4.82,end-.12,deck+1.45,.18,.2,2.90,ivory);
    part(s*4.89,65.7,deck-.19,.18,60.8,.38,ivory);
    part(s*4.44,65.7,deck-.41,.12,60.8,.13,iron);
    part(s*4.67,65.7,deck-.401,.084,60.8,.052,light);
    part(s*4.06,35.4,deck+.54,1.74,.1,1.08,smoke,GG);
  }
  for(const h of [.33,.68,1.05])part(0,end-.12,deck+h,9.57,.09,.06,steel);
  // Interior lift and service counters beside, not across, the transfer.
  part(.92,36.63,deck+1.44,1.93,2.36,2.88,smoke,GG);
  for(const s of [-1,1])part(.92+s*.97,35.46,deck+1.44,.12,.14,2.88,steel);
  for(const z of [45.2,55.4,70.1,82.8]) {
    part(.37,z,deck+1.34,2.52,7.17,2.68,teak);
    part(-1.13,z,deck+.53,.51,6.83,1.06,steel);
    part(-.95,z,deck+2.24,.23,6.91,.35,ivory);
  }

  // Folded long-section roof and standing seams. Panels are
  // pitched pieces, not steps or a generic solar array over a flat slab.
  const peak=deck+3.23, low=top+3.39;
  for(const [a,b,ya,yb,w] of [[-.47,foot,low,low,2.79],[foot,head,low,peak,2.79],
    [head,35.3,peak,peak,3.15],[35.3,end+.48,peak,peak,5.32]]) {
    run(0,a,b,ya-.245,yb-.245,w*2,.4,ivory);
    run(0,a,b,ya-.002,yb-.002,w*2-.2,.1,zinc);
    for(const s of [-1,1]){
      run(s*(w-.06),a,b,ya+.042,yb+.042,.13,.21,ivory);
      run(s*(w-.29),a,b,ya-.469,yb-.469,.08,.072,steel);
    }
    for(let j=-4;j<=4;j++)run((w-.43)*j/4,a,b,ya+.084,yb+.084,.077,.074,silver);
  }
  floor(2.06,38.3,93.1,peak+.38,.31,iron);
  floor(2.28,38.1,93.3,peak+.52,.14,silver);
  for(const s of [-1,1])run(s*1.9,38.3,93.1,peak+.57,peak+.57,.1,.1,ivory);
  for(let j=0;j<16;j++)part(0,39.4+j*3.48,peak+.555,4.2,.091,.07,zinc);
  // Raised service screen over the south hall, not solar panels.
  part(-.16,65.1,peak+1.04,2.11,2.36,1.04,iron);
  for(const s of [-1,1]) {
    part(-.16+s*1.1,65.1,peak+1.03,.10,2.41,1.02,zinc);
    for(let j=0;j<5;j++)part(-.16,65.1+s*1.23,peak+.67+j*.184,2.23,.092,.078,silver);
  }
  part(-.16,65.1,peak+1.6,2.51,2.69,.13,ivory);
  return 7;
}
