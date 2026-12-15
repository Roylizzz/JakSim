import * as THREE from 'three';
import { put3DText } from './text-3d.js';
import { kaiRelief } from '../streetscape/gambir-station.js';
import { gambirCurbApproaches, GAMBIR_NORTH_TAXI, GAMBIR_PEDESTRIAN_SPINE, GAMBIR_PJ_ID, gambirPejambonLanding } from '../streetscape/gambir-public-plan.js';

const EAST_PORTAL=[396.9,-720.55];
const STATION_EDGE_WAYS=new Set([GAMBIR_PEDESTRIAN_SPINE,'w1376567027','w901279550','w1550612077']);

export function renderGambirStreetLinks(ctx,mat){
  const {ROADS,roadIntel:intel,LMK,LK:{frame,box,cyl},state}=ctx;
  if(!intel)return null;
  const {white,cream,ink,navy,glass,green,alu,amber,orange,pave,stone,lawn,tile}=mat;
  const put=(m,g)=>LMK.put(m,g,-1);
  const b=(o,m,u,v,y,w,h,d)=>put(m,box(o,u,v,y,w,h,d));
  const text=(o,m,s,u,v,y,h)=>{
    const [x,z]=o.P(u,v);
    put3DText(LMK,m,s,x,y,z,...o.v,h,.021,-1,.04,.016);
  };
  const line=(p,q,m,w,y,h)=>{
    const dx=q[0]-p[0], dz=q[1]-p[1];
    const l=Math.hypot(dx,dz);
    if(l<.035)return;
    b(frame((p[0]+q[0])*.5,(p[1]+q[1])*.5,Math.atan2(dz,dx)),m,0,0,y,l,h,w);
  };
  const footing=(o,half,depth,pad=.09)=>intel.checkSegmentSpanClear(...o.P(0,0),...o.u,half,depth,pad) &&
    !ctx.inBld?.(...o.P(0,0),depth+.18);

  // All guide strips are laid ON the existing paved footway, not a second
  // full sidewalk slab. Split only at actual driveway/overrun footprints.
  // The higher custom station concourse retains its own distinct guide strip.
  let strip=0;
  for(const rd of ROADS){
    const {r,pl}=rd;
    if(!STATION_EDGE_WAYS.has(r.id)||r.y||r.underpass)continue;
    for(let i=1;i<pl.p.length;i++) {
      const p=pl.p[i-1],q=pl.p[i], dx=q[0]-p[0],dz=q[1]-p[1],L=Math.hypot(dx,dz);
      const n=Math.ceil(L/1.15);
      if(!n)continue;
      const at=k=>[p[0]+dx*k/n,p[1]+dz*k/n];
      let start=null;
      for(let k=0;k<n;k++){
        const A=at(k),B=at(k+1),x=(A[0]+B[0])*.5,z=(A[1]+B[1])*.5;
        const keep=z>=-1004&&z<=-545&&L>.066&&
          intel.checkSegmentSpanClear(x,z,dx/L,dz/L,L/n*.5,.144,.075);
        if(keep){if(start===null)start=k;}
        else if(start!==null){line(at(start),A,amber,.26,rd.y0+.025,.012);strip++;start=null;}
      }
      if(start!==null){line(at(start),q,amber,.26,rd.y0+.025,.012);strip++;}
    }
  }

  // KAI's photo-proven tall rounded blade by the civil entrance: slim
  // galvanized cantilever, navy face, white K/I, operator-orange A and lip.
  const port=frame(...EAST_PORTAL,Math.atan2(-.90,.44));
  const sign=frame(...port.P(-2.35,-.19),Math.atan2(-.90,.44));
  let signBuilt=false;
  if(footing(sign,.68,.25)){
    put(alu,cyl(...sign.P(.39,-.085),-.15,3.39,.053,.062,8));
    b(sign,stone,.39,-.085,-.15,.27,.36,.29);
    const sh=new THREE.Shape();
    sh.moveTo(-.60,0); sh.lineTo(.60,0); sh.lineTo(.60,1.39); sh.lineTo(-.35,1.39);
    sh.quadraticCurveTo(-.60,1.39,-.60,1.11); sh.lineTo(-.60,0);
    put(navy,new THREE.ExtrudeGeometry(sh,{depth:.055,bevelEnabled:false,curveSegments:5})
      .rotateY(sign.ry).translate(...[sign.P(0,0)[0],1.93,sign.P(0,0)[1]]));
    b(sign,orange,0,.031,1.929,1.20,.092,.066);
    b(sign,white,0,.061,2.697,1.13,.024,.012);
    const [x,z]=sign.P(.19,.060);
    kaiRelief(.57,.022,(g,c)=>put(c===0xed6b23?orange:white,g.rotateY(sign.ry).translate(x,2.91,z)));
    text(sign,white,'Stasiun',-.18,.064,2.400,.130);
    text(sign,white,'Gambir',-.18,.064,2.245,.163);
    b(sign,navy,0,.018,1.48,1.20,.36,.071);
    text(sign,amber,'PINTU TIMUR',-.105,.058,1.721,.073);
    text(sign,white,'EAST PEDESTRIAN ENTRANCE',-.124,.058,1.634,.045);
    text(sign,white,'INTERCITY TRAINS',-.058,.058,1.523,.061);
    b(sign,amber,.468,.059,1.631,.192,.17,.015);
    text(sign,navy,'A',.468,.070,1.666,.095);
    signBuilt=true;
  }
  // Two moulded cream piers at the mapped break. Preserve the entrance,
  // do not spawn another full fence on top of the OSM fence beyond it.
  let piers=0;
  for(const u of [-1.48,1.48]){
    const [x,z]=port.P(u,0), f=frame(x,z,port.a);
    if(!footing(f,.31,.31))continue;
    b(f,stone,0,0,-.15,.55,.45,.55);
    b(f,cream,0,0,.30,.48,1.49,.49);
    b(f,white,0,0,1.72,.57,.15,.55);
    b(f,cream,0,0,1.86,.63,.124,.60);
    put(cream,cyl(x,z,1.983,.32,.015,.207,6));
    // Recessed profile: trim rails frame a painted masonry panel.
    for(const v of [-.231,.231]) for(const dx of [-.154,.154]) b(f,white,dx,v,.52,.035,.96,.040);
    piers++;
  }

  const stops=gambirCurbApproaches(ROADS,intel);
  for(const s of stops){
    const o=frame(s.x,s.z,Math.atan2(s.tz,s.tx));
    const curbY=.315, signV=-.04;
    if(!footing(o,s.shelter?3.16:.75,s.shelter?1.04:.49))continue;
    if(s.shelter){
      b(o,pave,0,0,-.15,6.30,curbY+.15,1.98);
      b(o,amber,0,.72,curbY+.012,6.10,.014,.235);
      for(const du of [-2.84,2.84])put(ink,cyl(...o.P(du,-.64),-.15,2.99,.061,.068,9));
      b(o,glass,0,-.68,curbY+.31,5.5,1.65,.045);
      b(o,ink,0,-.47,curbY+.38,3.75,.112,.39);
      for(const du of [-1.5,1.5])b(o,ink,du,-.48,curbY,.09,.385,.09);
      const y=t=>2.718+.46*t*(1-t);
      for(let i=0;i<7;i++){
        const a=i/7,b=(i+1)/7,d=2.16/7;
        const [x,z]=o.P(0,-1.06+d*(i+.5));
        put(amber,new THREE.BoxGeometry(6.5,.086,Math.hypot(d,y(b)-y(a)))
          .rotateX(-Math.atan2(y(b)-y(a),d)).rotateY(o.ry).translate(x,(y(a)+y(b))/2,z));
      }
      b(o,amber,0,1.047,2.53,6.48,.31,.12);
      text(o,ink,'HALTE STASIUN GAMBIR',0,1.116,2.632,.143);
      b(o,white,0,1.101,2.571,6.2,.023,.014);
      if(ctx.WORLD_ANCHORS?.seats) for(const u of [-1.12,0,1.12]){
        const [x,z]=o.P(u,-.32);
        ctx.WORLD_ANCHORS.seats.push({x,z,y:curbY+.48,yaw:Math.atan2(s.nx,s.nz),kind:'shelter',occ:-1});
      }
    } else {
      // A bus stop point is not evidence of a BRT platform or a kiosk.
      // Use a small branded stop blade, not a repeated 6 m structure.
      put(alu,cyl(...o.P(0,signV),-.15,2.72,.058,.066,8));
      b(o,navy,0,.041,1.71,.78,.79,.15);
      b(o,white,0,.121,2.12,.61,.235,.014);
      text(o,navy,'BUS STOP',0,.132,2.182,.070);
      if(s.key==='station')text(o,white,'STASIUN GAMBIR',0,.126,1.93,.055);
      if(s.key==='opposite'){
        text(o,white,'SEBERANG',0,.126,1.981,.066);
        text(o,white,'STASIUN GAMBIR',0,.126,1.856,.053);
      }
      if(s.key==='gallery')text(o,white,'GALERI NASIONAL',0,.125,1.93,.049);
    }
  }

  const rd=ROADS.find(r=>r.r.id===GAMBIR_PJ_ID);
  const ramp=ctx.gambirPejambon ?? (rd&&gambirPejambonLanding(rd,intel));
  let ramps=0;
  if(ramp){
    const f=frame(ramp.x,ramp.z,Math.atan2(ramp.tz,ramp.tx));
    // Flush leading edge then slope back to the sidewalk. Tactile pads
    // and bollards remain outside both the car lane and adjacent bus lane.
    for(const side of [-1,1]){
      const v0=-side*ramp.edges[side<0?0:1], d=1.70;
      const [edgeX,edgeZ]=f.P(0,v0+side*.29);
      const hit=intel.queryGroundRoad(edgeX,edgeZ,{driveOnly:true,maxDist:12});
      const y=ROADS.find(r=>r.r.id===hit?.roadId)?.y0 ?? rd.y0;
      const geom=new THREE.BoxGeometry(2.96,.12,d,1,1,2);
      const p=geom.getAttribute('position');
      for(let i=0;i<p.count;i++) {
        const t=(p.getZ(i)*-side+d/2)/d;
        const [x,z]=f.P(p.getX(i),v0-side*d*.5+p.getZ(i));
        p.setXYZ(i,x,y-.048+(.338-y)*t+p.getY(i),z);
      }
      const V=f.P(0,v0-side*.77), approach=frame(...V,Math.atan2(ramp.tz,ramp.tx));
      if(!footing(approach,1.48,.68,0)) {geom.dispose();continue;}
      geom.computeVertexNormals(); put(stone,geom); ramps++;
      b(f,amber,0,v0-side*1.45,.405,2.82,.021,.268);
      for(const u of [-1.73,1.73]){
        const [x,z]=f.P(u,v0-side*1.25);
        if(!intel.checkSegmentSpanClear(x,z,...f.u,.12,.12,.13))continue;
        put(ink,cyl(x,z,-.15,.97,.071,.089,10));
        put(amber,cyl(x,z,.699,.057,.073,.073,10));
      }
    }
  }

  // The new north-side pickup applies to taxi / booked cars, not every
  // private driver. Accent the waiting edge on the existing car court.
  const t=GAMBIR_NORTH_TAXI, taxi=frame(t.x,t.z,Math.PI*.50);
  const lot=ctx.REC.a?.find(r=>r.id==='w1160588289');
  const ring=lot&&ctx.pts2(lot.r[0]);
  let taxiBuilt=false;
  if(ring&&[[-6.5,-2.6],[-6.5,2.6],[6.5,-2.6],[6.5,2.6]].every(p=>ctx.inRing(...taxi.P(...p),ring))&&footing(taxi,6.5,2.6,.18)){
    b(taxi,white,0,-2.52,.119,12.96,.018,.132);
    for(const u of [-6.35,-2.4,1.55,5.5])b(taxi,white,u,-.12,.119,.118,.018,4.76);
    const q=frame(...taxi.P(-4.25,2.21),Math.PI*.50);
    b(q,stone,1.7,.15,-.12,5.9,.45,.69);
    for(const u of [-.56,.56])put(ink,cyl(...q.P(u,0),-.15,2.5,.055,.059,8));
    b(q,navy,0,0,1.65,2.50,.71,.132);
    b(q,amber,0,.073,1.65,2.45,.064,.017);
    text(q,white,'TAXI PICK-UP',0,.075,2.095,.152);
    text(q,white,'NORTH',0,.079,1.858,.099);
    for(const u of [1.48,2.60,3.72])put(ink,cyl(...q.P(u,.16),-.15,.86,.052,.061,8));
    taxiBuilt=true;
  }
  return {strip,signBuilt,piers,stops:stops.map(s=>s.key),ramps,taxiBuilt};
}
