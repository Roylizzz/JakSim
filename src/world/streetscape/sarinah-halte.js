import { Matrix4 } from 'three';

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
  const ground=.59, slope=Math.atan2(top-ground,length), rise=(top-ground)/length;
  const y=u=>ground+u*rise;
  const line=(u,v,up,w,d,h,color)=>piece(u,v,y(u)+up,w/Math.cos(slope),d,h,color,slope);
  const mid=length/2;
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
      line(u,s*2.244,.017,5.85,.34,.51,ash);
      line(u,s*2.244,.292,5.85,.34,.05,yellow);
      for(let j=-3;j<=3;j++) {
        const a=u+j*.789;
        plants.push([x+(a*dx-s*2.244*dz)/length,y(a)+.31,z+(a*dz+s*2.244*dx)/length,
          yaw,.84,.41+(j%2)*.09,.34,.22,.43,.15,'shrubPucuk']);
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
  const u=24.8,v=2.18;
  piece(u,v,y(u)+4.55,.18,.19,9.44,iron);
  piece(u,v,y(u)+.12,.4,.39,.79,ash);
  const lamp=at(x+(u*dx-v*dz)/length,z+(u*dz+v*dx)/length,yaw-Math.PI*.5);
  for(const side of [-1,1]){
    for(const y0 of [9.12,9.36]) box(HG,3.49,.065,.09,side*1.69,y(u)+y0+.35,0,lamp,iron,side*.20);
    box(HG,1.07,.23,.33,side*3.08,y(u)+9.88,0,lamp,ash,side*.2);
    box(HG,.94,.042,.27,side*3.08,y(u)+9.75,0,lamp,white,side*.2);
  }
  // Blue and charcoal fixed wayfinding; no permanent campaign banners.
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
