import * as THREE from 'three';
import { put3DText } from './text-3d.js';
import { GARAGE_PORTALS } from '../streetscape/cakrawala-access.js';
import { parkVehicle } from '../../sim/parked-cars.js';

// Al-Hikmah and the Djakarta Theater garage share a narrow alley, not a hotel
// forecourt. Placement evidence vs. simulation: docs/research/cakrawala-garage.md.
const BASE=.269, FIRST=3.59, PITCH=2.85;
export const COVER=FIRST+9*PITCH;
export const WELL=[-347,-330.4,278.4,286.4];

function kit(ctx,fid,m) {
  const {box,frame,cyl,ext}=ctx.LK,f=frame(0,0,0),rows=[];
  const put=(mat,g,role='structure')=>ctx.LMK.put(mat,g,fid,{owner:'cakrawala',role});
  function b(mat,x,z,y,w,d,h,role){put(mat,box(f,x,z,y,w,h,d),role);}
  function line(mat,a,c,y,w,h,role){
    const dx=c[0]-a[0],dz=c[1]-a[1],F=frame((a[0]+c[0])/2,(a[1]+c[1])/2,Math.atan2(dz,dx));
    put(mat,box(F,0,0,y,Math.hypot(dx,dz),h,w),role);
  }
  const area=(mat,poly,top)=>put(mat,ext([poly],-.15,top),'paving');
  function bed(x,z,y,w,d,tree=false){
    b(m.granite,x,z,y,w,d,.34,'planter');
    b(m.leaf,x,z,y+.34,w-.12,d-.12,.06,'planting');
    const L=Math.max(w,d),n=Math.ceil(L/.81);
    for(let i=0;i<n;i++){
      const along=(L-.42)*((i+.5)/n-.5);
      rows.push([x+(w>d?along:0),y+.40,z+(w>d?0:along),i*.43,.61,
        .56+.11*(i%3),.64,.14,.38+(i%3)*.034,.14,'shrubPucuk']);
    }
    if(tree)(ctx.state.EXTRA_TREES||=[]).push([x,z,'ketapang_tier',.68,.83,2,y+.4]);
  }
  function flush(key){
    if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs(key,rows);
    else (globalThis.window||globalThis).__EXTRA_SHRUBS?.push(...rows);
  }
  return {put,b,line,area,bed,flush,frame,box,cyl,ext};
}

export function buildCakrawalaGarage(ctx,{fid,ring},m){
  const {put,b,line,ext}=kit(ctx,fid,m);
  const [west,east]=GARAGE_PORTALS;
  // Both extracts use the same 47 × 27 outline; canonical adds portal vertices.
  const W=west[0]+.08,E=east[0]-.08,N=Math.min(...ring.map(p=>p[1]))+.08;
  // The theatre's northern wall and coping project into the party wall.
  const S=Math.max(...ring.map(p=>p[1]))-.38;
  const rect=(a,c,z,v)=>[[a,z],[a,v],[c,v],[c,z]];
  const outer=rect(W,E,N,S);
  const A=-363.5,B=-336.5,L=B-A,C=(A+B)/2,left=279.7,right=286.3;
  const slot=rect(A,B,left,right).reverse();
  // A real opening through *every* intermediate slab. Shear, rather than
  // rotate, so the two ends of each ramp meet horizontal landings exactly.
  const ramp=(mat,z,w,y,rise,h,role)=>{
    const g=new THREE.BoxGeometry(L,h,w);
    const pos=g.getAttribute('position');
    for(let i=0;i<pos.count;i++)pos.setY(i,pos.getY(i)+(pos.getX(i)/L+.5)*rise);
    g.computeVertexNormals();
    put(mat,g.translate(C,y+h*.5,z),role);
  };
  for(let i=0;i<10;i++){
    const y=i===0?BASE:FIRST+(i-1)*PITCH;
    put(m.stone,ext(i?[outer,slot]:[outer],i?y-.22:-.15,y),'deck');
    if(i<9){
      const rise=i===0?FIRST-BASE:PITCH;
      ramp(m.fill,283,6.6,y-.20,rise,.20,'ramp');
      for(const z of [left+.1,right-.1])ramp(m.granite,z,.20,y,rise,.57,'rail');
      ramp(m.tactile,283,.095,y,rise,.026,'mark');
    }
    if(i>0){
      // Keep the southern through aisle clear of the split-level turns.
      for(const z of [N+.15,S-.15]){
        b(m.granite,C,z,y-.19,E-W,.32,.96,'rail');
        b(m.cream,C,z,y+.77,E-W,.34,.12,'coping');
        b(m.metal,C,z,y+1.13,E-W,.07,.072,'rail');
      }
      for(const x of [W+.15,E-.15]){
        b(m.granite,x,(N+S)/2,y-.19,.32,S-N-.34,.96,'rail');
        b(m.cream,x,(N+S)/2,y+.77,.34,S-N-.34,.12,'coping');
        b(m.metal,x,(N+S)/2,y+1.13,.09,S-N-.34,.072,'rail');
      }
    }
    // Keep open returns at both ends. Do not register duplicate XY anchors:
    // the engine de-duplicates parked vehicles in plan, not by floor.
    for(let j=0;j<=11;j++)b(m.cream,-364.85+j*2.7,271.67,y,.086,4.92,.022,'mark');
    const stall=[2,8,4,10,0,7,5,1,9,3][i];
    parkVehicle(ctx,-363.5+stall*2.7,271.63,-Math.PI/2,y);
    for(const x of [-359,-351,-343]){
      b(m.metal,x,276.6,(i===9?COVER:i?y+PITCH:FIRST)-.38,1.72,.19,.15);
      b(m.light,x,276.6,(i===9?COVER:i?y+PITCH:FIRST)-.41,1.47,.13,.04,'light');
    }
  }
  for(const x of [W+.39,-364.85,-356.75,-348.65,-340.55,-335.15,E-.39])
    for(const z of [N+.39,S-.39])b(m.cream,x,z,-.15,.59,.62,COVER+.15,'pier');
  for(const x of [W+.38,E-.38])for(const z of [275.95,282,286.5])
    b(m.cream,x,z,-.15,.56,.54,COVER+.15,'pier');
  for(const x of [A+.24,B-.24])for(const z of [left-.25,right+.25])
    b(m.fill,x,z,-.15,.46,.46,COVER+.15,'pier');

  // Tie the eastern ramp piers to the edge of the lightwell; no pier
  // should terminate in empty space or intrude into the turning height.
  b(m.fill,B-.24,282.8,COVER-.43,.52,9.58,.33,'beam');

  // Closed end core on the NW edge, with ventilation slots towards the alley.
  b(m.granite,-370.33,271.55,-.15,5.8,5.65,COVER+.15);
  for(let i=0;i<10;i++){
    const y=i?FIRST+(i-1)*PITCH:BASE;
    b(m.dark,-370.4,268.69,y+1.14,3.76,.14,.87);
    b(m.metal,-370.4,268.58,y+1.55,3.84,.12,.09);
    b(m.dark,-370.45,274.4,y,2.0,.08,2.23);
  }
  // Service entrances are voids, not signs on an unbroken plinth. Two
  // opposing arrows represent game circulation, not verified traffic orders.
  for(const [x,z] of GARAGE_PORTALS){
    const dir=x===west[0]?-1:1;
    const portal=x+dir*.12;
    b(m.dark,portal,z,2.98,.63,7.56,.74,'portal');
    b(m.blue,portal+dir*.33,z,3.03,.08,7.18,.57,'sign');
    put3DText(ctx.LMK,m.cream,'P',portal+dir*.38,3.085,z,dir,0,.45,.071,fid,.14,.045);
    // Two-sided blade readable along the narrow alley, above the footway.
    const postZ=z-3.52, bladeX=x+dir*1.37;
    for(const y of [4.39,5.57])b(m.dark,x+dir*.74,postZ,y,2.55,.11,.13,'sign');
    b(m.blue,bladeX,postZ,4.46,1.25,.18,1.15,'sign');
    for(const normal of [-1,1])
      put3DText(ctx.LMK,m.cream,'P',bladeX,4.63,postZ+normal*.09,0,normal,.78,.087,fid,.14,.04);
    for(const s of [-1,1]){
      const jamb=z+s*3.52;
      b(m.stone,x-dir*.17,jamb,-.15,.63,.45,3.13,'portal');
      for(let i=0;i<4;i++)b(m.tactile,x+dir*.17,jamb,.46+i*.40,.08,.41,.17,'sign');
      b(m.light,x+dir*.39,z+1.52*s,2.93,.16,1.59,.083,'light');
      const a=[x-dir*5,z+s*1.21],c=[a[0]-s*1.97,a[1]];
      line(m.cream,a,c,.338,.13,.024,'mark');
      for(const k of [-1,1])line(m.cream,c,[c[0]+s*.71,c[1]+k*.4],.338,.13,.024,'mark');
    }
  }
  // Light, continuous sheet roof. Eastern rectangular recess is visible on
  // both aerials. Do not infer a public roof deck from exposed lower levels.
  const [a,c,z,v]=WELL;
  put(m.granite,ext([outer,rect(...WELL).reverse()],COVER-.25,COVER),'cover');
  for(const [bounds,flip] of [[outer,1],[rect(...WELL),-1]]){
    for(let k=0;k<4;k++)line(m.cream,bounds[k],bounds[(k+1)%4],COVER-.08,.21,flip>0?.45:.35,'coping');
  }
  for(let x=W+1.04;x<E-.5;x+=1.45){
    const segments=x>a-.25&&x<c+.25?[[N+.12,z-.13],[v+.13,S-.12]]:[[N+.12,S-.12]];
    for(const [lo,hi] of segments)b(m.metal,x,(lo+hi)/2,COVER,.095,hi-lo,.064,'seam');
  }
  for(const x of [W+.28,E-.28])for(const j of [N+1.18,S-1.21]){
    b(m.metal,x,j,COVER,.32,.55,.056,'drain');
  }
  if(ctx.FT?.[fid])Object.assign(ctx.FT[fid],{top:COVER+.37,hTxt:'±30 m · 10 plantas',
    hSrc:'Menara Cakrawala, belakang Djakarta Theater. Atap tertutup; tinggi, ramp dan sirkulasi internal estimasi.'});
  buildApproach(ctx,fid,m);
}

function buildApproach(ctx,fid,m){
  const {b,line,area,bed,flush,cyl,put}=kit(ctx,fid,m);
  // The real road ribbons own the carriageway. All forecourt fill is below
  // their lowest surface; leave both portals and the hotel driveway clear.
  area(m.paver,[[-452.6,279.5],[-421.5,278.6],[-419.4,274.72],[-390.34,274],
    [-390.4,259.1],[-365,259],[-365,268.47],[-373.5,268.47],[-373.5,295.5],
    [-357.3,295.5],[-357.3,306.14],[-413.1,306.65],[-413.18,298.5],[-452.6,297.2]],.217);
  b(m.fill,-406.5,282.49,-.15,23.81,9.41,.4,'paving');
  for(let i=0;i<=8;i++)b(m.cream,-417.3+2.7*i,280.57,.25,.09,5.05,.024,'mark');
  for(const i of [1,3,4,7])parkVehicle(ctx,-415.95+2.7*i,280.53,-Math.PI/2,.25);
  line(m.granite,[-451.7,285.4],[-420.7,285.63],.213,1.53,.098,'walk');
  line(m.granite,[-396.1,285.74],[-373.5,285.92],.213,1.52,.098,'walk');
  for(const [x,z,w,d,tree] of [
    [-446,282.75,7.69,1.48,true],[-430.25,282.64,8.37,1.48,true],
    [-385.3,281.75,1.59,5.41,false],[-378.35,275.62,1.58,6.75,true],
    [-404,298.44,15.6,2.32,true],[-385.79,298.44,10.48,2.25,true],
    [-368.4,301.26,10.35,1.71,false],
  ])bed(x,z,.217,w,d,tree);
  for(const x of [-438.3,-398.3,-382.8]){
    put(m.dark,cyl(x,295.54,.217,4.32,.087,.066,8),'lamp');
    b(m.dark,x,295.25,4.51,.29,.83,.12,'lamp');
    b(m.light,x,295.05,4.47,.23,.43,.045,'light');
  }
  // The unmarked asphalt through Gang Masjid narrows to a pedestrian path
  // at the east portal. Thin channel covers run along the two service edges.
  const at=(z,offset)=>[-323+(z-291.5)/73+offset,z];
  for(const side of [-1,1]){
    const off=side*2.67;
    line(m.fill,at(295.6,off),at(355,off),-.12,.43,.452,'drain');
    line(m.granite,at(295.6,off+side*.156),at(355,off+side*.156),.33,.11,.11,'drain');
    for(let i=0;i<19;i++){
      const [x,z]=at(296.4+i*3.17,off);
      b(m.dark,x,z,.332,.196,.41,.028,'drain');
      for(const d of [-.12,0,.12])b(m.metal,x,z+d,.36,.211,.044,.025,'drain');
    }
  }
  for(const [x,z,w,d] of [[-318.13,300.85,.80,1.88],[-317.83,313.9,.74,2.51],
    [-318,322,.78,2.73],[-318.43,279.2,.88,2.7]]) {
    b(m.paver,x,z,-.15,w+.57,d+.44,.382,'paving');
    bed(x,z,.232,w,d);
  }
  // Low shaded verge against Sabang's back doors, not a white parking lot.
  area(m.paver,[[-322.8,288.5],[-324.69,242.7],[-319.64,242.5],[-319.1,279],[-318.6,288.5]],.139);
  for(const z of [246.8,255.3,267.85,281.9])bed(-320.47,z,.139,1.06,4.55,z===255.3||z===281.9);
  flush('cakrawala-approach');
}

// 2021 street view along Gang Masjid: pale render, dark strip vents, service
// doors. Stop the marquee's timber screen before this rear elevation.
export function buildCinemaBack(ctx,fid,m){
  const {put,frame,box}=kit(ctx,fid,m);
  const f=frame(-326.5,295.5,Math.atan2(60,.5));
  const band=(mat,u,v,y,len,h,d)=>put(mat,box(f,u,v,y,len,h,d),'theatre');
  band(m.cream,30,.22,-.15,59.9,19.81,.87);
  band(m.granite,30,-.247,-.15,59.9,1.12,.115);
  band(m.granite,30,-.263,18.64,59.9,.46,.118);
  for(let i=0;i<11;i++){
    const u=2.8+5.4*i;
    band(m.granite,u-2.5,-.224,.95,.28,17.72,.18);
    if(i===3||i===7){
      band(m.fill,u,-.27,.28,3.31,3.26,.172);
      for(let j=0;j<7;j++)band(m.metal,u,-.38,1+j*.31,3.1,.056,.069);
      band(m.dark,u,-.5,3.58,3.9,.18,.76);
    }else{
      band(m.dark,u,-.27,1.58,3.32,.95,.14);
      for(let j=0;j<3;j++)band(m.fill,u,-.36,1.78+.27*j,3.32,.085,.072);
    }
    band(m.fill,u,-.27,14.78,2.84,.54,.14);
  }
}

export function buildHikmah(ctx,{fid,ring},m){
  const {put,b,area,line,bed,flush,frame,box,ext}=kit(ctx,fid,m);
  // The two maps use different start indices. Align the entrance porch
  // with the short edge closest to the mapped public path.
  const f=frame(-329,239.5,Math.atan2(20,-7));
  const part=(mat,u,v,y,w,d,h,role)=>put(mat,box(f,u,v,y,w,h,d),role);
  put(m.granite,ext([ring],-.15,.68),'plinth');
  put(m.cream,ext([ctx.LK.safeInset(ring,.91)||ring],.68,6.79));
  put(m.granite,ext([ring],6.76,7.1),'fascia');
  put(m.brick,ctx.LK.polyLimasan(ring,7.08,4.27,.28,9.8,4),'hip');
  part(m.wood,10.59,13.02,11.31,.42,6.58,.2,'ridge');
  for(let i=0;i<7;i++){
    const u=1.32+i*3.07;
    part(m.glass,u,.908,.68,2.63,.157,5.26,'glazing');
    part(m.granite,u,.78,3.68,2.72,.17,.15);
    part(m.cream,u-1.42,.24,.68,.32,.42,6.08,'pier');
    for(const off of [-.54,.54])part(m.wood,u+off,.806,.68,.066,.065,4.83);
  }
  for(const v of [3.25,6.47,9.69,12.91,16.13,19.35,22.57]){
    part(m.dark,.94,v,1.11,.14,2.34,4.41);
    part(m.cream,.37,v-1.5,.68,.42,.29,6.08,'pier');
    part(m.wood,.77,v,3.4,.28,2.43,.135);
  }
  for(let i=0;i<3;i++)part(m.granite,9.25,-.345-.60*i,-.15,7.18,.62,.83-.167*i,'step');
  part(m.dark,9.25,-.72,3.95,8.07,2.31,.25,'porch');
  for(const u of [5.92,12.58])part(m.cream,u,-1.37,.31,.21,.24,3.64,'pier');
  // This low, roofed annex replaces the procedural second miniature mosque
  // over the southern gapfill. Its footprint remains separate from the hall.
  b(m.cream,-353.02,262.62,-.15,21.31,6.92,3.83,'annex');
  b(m.granite,-353.02,262.62,3.68,21.74,7.16,.24,'annex');
  const annex=[[-363.89,259.04],[-363.89,266.2],[-342.15,266.2],[-342.15,259.04]];
  put(m.brick,ctx.LK.polyLimasan(annex,3.91,1.32,.06,3.16,3),'hip');
  for(let i=0;i<5;i++)b(m.fill,-361.33+i*4.13,259.116,1.09,2.81,.11,1.76);
  // Connect porch to w1433472331 without occupying the service road.
  area(m.paver,[[-328.8,238.5],[-325.9,238.5],[-323.74,286],[-326.45,286],[-326.5,268.48],
    [-364.34,268.44],[-364.34,253.17],[-359.4,251.69],[-335.89,259.48]],.146);
  line(m.granite,[-325.09,249.7],[-330.45,248.82],.139,2.72,.186,'walk');
  for(const [x,z,w,d] of [[-327.71,255.39,1.55,4.9],[-333.88,264.26,6.84,1.52],
    [-339.66,263.52,1.24,5.36]]){
    bed(x,z,.146,w,d,x===-333.88);
  }
  for(const z of [262.37,270.65,280.55]){
    const x=-325.5+(z-238.5)*2.5/53-1.28;
    b(m.dark,x,z,.146,.12,.12,2.28,'lamp');
    b(m.light,x,z,2.424,.34,.34,.22,'light');
    b(m.dark,x,z,2.644,.44,.44,.056,'lamp');
  }
  if(ctx.FT?.[fid])Object.assign(ctx.FT[fid],{top:11.51,hTxt:'±11,5 m',hSrc:'Masjid Al-Hikmah, atap limasan; perkiraan elevasi.'});
  flush('hikmah-path');
}
