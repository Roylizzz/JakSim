import * as THREE from 'three';
import { put3DText } from './text-3d.js';

// Operator photography, MRT CP201 reporting, and World Imagery/OSM alignment.
// Control points and which finishes are approximated: docs/research/sari-pacific-thamrin10.md.
export const HOTEL_TOP = 72;
export const PODIUM_TOP = 17.5;
export const PARK_WAY = 'w657131796';
export const HOTEL_APPROACHES = [[-463.5,177], [-463.5,132.5], [-464.5,276.5]];
export const HOTEL_LOBBY_WALK = [[-450.8,213],[-438.7,212.9],[-438.15,215.6]];
export const EXTERIOR_WORKS = [[-458.80,137.68],[-449.1,120.65],[-430.4,117.5],[-429,169.8],
  [-457.24,171.4],[-458.1,165.0]];
const IN_WORKS_STALE = new Set(['ov_a5c25ed49e','ov_81c4b15fe5','ov_e28aa6cc89','ov_3b1714f2d8']);
export function sariPacificStaleFootprint(b) { return IN_WORKS_STALE.has(b.id); }

function kit(ctx,m,fid=-1) {
  const {frame,box,ext,cyl}=ctx.LK;
  const world=frame(0,0,0);
  const put=(mat,geo,role='structure')=>ctx.LMK.put(mat,geo,fid,{owner:'sari_pacific_26',role});
  const b=(mat,x,z,y,w,d,h,role)=>put(mat,box(world,x,z,y,w,h,d),role);
  const d=(mat,x,z,y,h,r1,r2=r1,seg=10,role)=>put(mat,cyl(x,z,y,h,r1,r2,seg),role);
  const area=(mat,ring,start,end,role='ground')=>put(mat,ext([ring],start,end),role);
  const rows=[];
  function verge(x,z,y,w,len,base=.43,soil=.07) {
    b(m.stone,x,z,y,w,len,base);
    b(m.leaf,x,z,y+base,w-.14,len-.16,soil,'ground');
    const along=w>len,L=Math.max(w,len),n=Math.max(1,Math.floor((L-.4)/.87));
    for (let i=0;i<n;i++){
      const p=((i+.5)/n-.5)*(L-.33);
      rows.push([x+(along?p:0),y+base+soil,z+(along?0:p),i*.47,
        .69+(i%3)*.15,.56+(i%4)*.11,.85,.16+(i%2)*.05,.45,.17,'shrubPucuk']);
    }
  }
  const tree=(x,z,y,sp='ketapang_tier',sc=1)=>(ctx.state.EXTRA_TREES ||= []).push([x,z,sp,sc,.86,2,y]);
  const flush=(key)=>{
    if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs(key,rows);
    else (globalThis.window||globalThis).__EXTRA_SHRUBS?.push(...rows);
  };
  function line(mat,a,c,y,w,h,role) {
    const dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
    if(L>.02)put(mat,box(frame((a[0]+c[0])/2,(a[1]+c[1])/2,Math.atan2(dz,dx)),0,0,y,L,h,w),role);
  }
  return {frame,box,ext,cyl,put,b,d,area,verge,tree,flush,line};
}

// Canonical splits the western pier line into shorter collinear edges. Use the
// two long keyed ends so the room cadence stays identical in both atlases.
const HOTEL_FACES=[
  {a:[-422.5,180],b:[-419.5,274.5],cols:22,out:1},
  {a:[-401,183],b:[-399.5,273.5],cols:20,out:-1},
];
function balconyShell(start,end,depth,height,roof=false) {
  const points=[];
  const n=6,W=(end-start)/2,M=(start+end)/2;
  for(let i=0;i<=n;i++) {
    const a=Math.PI*i/n;
    points.push(new THREE.Vector2(M+Math.cos(a)*W,-Math.sin(a)*depth));
  }
  if(!roof)for(let i=n;i>=0;i--){
    const a=Math.PI*i/n;
    points.push(new THREE.Vector2(M+Math.cos(a)*(W-.15),-Math.sin(a)*(depth-.15)));
  }
  return new THREE.ExtrudeGeometry(new THREE.Shape(points),{depth:height,steps:1,bevelEnabled:false,curveSegments:1})
    .rotateX(-Math.PI/2);
}

export function buildSariTower(ctx,{ring,fid},m) {
  const {frame,box,ext,put,b}=kit(ctx,m,fid);
  const LOW=14.65,SOFFIT=60.92,TOP=63, tiers=13,dy=(SOFFIT-LOW)/tiers;
  const core=ctx.LK.safeInset(ring,.62)||ring;
  put(m.stone,ext([core],LOW,TOP-.13));
  const topRing=ctx.LK.offR(ring,.37)||ring;
  put(m.cream,ext([topRing],60.92,62.59));
  put(m.roof,ext([ctx.LK.safeInset(topRing,.23)||ring],62.59,TOP));
  // Structure: 13 visibly repeated tiers on the street façade. The building
  // includes podium and roof functions; don't add five more window bands.
  for(const face of HOTEL_FACES){
    const {a,b:[bx,bz],cols,out}=face;
    const len=Math.hypot(bx-a[0],bz-a[1]),pitch=(len-3.7)/cols;
    const ang=Math.atan2(bz-a[1],bx-a[0]),f=frame(...a,ang);
    const piece=(mat,u,v,y,w,h,d,role)=>put(mat,box(f,u,v,y,w,h,d),role);
    for(let j=0;j<=cols;j++){
      const u=1.85+j*pitch;
      piece(m.stone,u,-.02*out,LOW,Math.min(1.11,pitch*.26),SOFFIT-LOW,.84);
      piece(m.cream,u,.20*out,60.08,1.62,.84,1.08);
    }
    for(let j=0;j<cols;j++){
      const u=1.85+(j+.5)*pitch,roomW=pitch*.65;
      for(let row=0;row<tiers;row++){
        const y=LOW+row*dy+.38;
        if (out<0 && (j===13||j===14))continue; // eastern inset service core
        piece(m.dark,u,-.25*out,y-.02,roomW+.18,2.52,.22);
        piece(m.glass,u,-.11*out,y+.18,roomW,2.21,.20,'glazing');
        piece(m.dark,u,.011*out,y+.18,.082,2.21,.068);
        const shell=balconyShell(-roomW*.57,roomW*.57,1.13,.79)
          .rotateY(out===-1?Math.PI:0).translate(u,y+.41,out*.048)
          .rotateY(f.ry).translate(f.cx,0,f.cz);
        put(m.cream,shell,'rail');
        const floor=balconyShell(-roomW*.58,roomW*.58,1.13,.25,true)
          .rotateY(out===-1?Math.PI:0).translate(u,y+.21,out*.048)
          .rotateY(f.ry).translate(f.cx,0,f.cz);
        put(m.cream,floor);
      }
    }
  }
  for(const z of [181.1,272.7])for(let i=0;i<5;i++){
    const x=-419.2+i*3.21;
    for(let row=0;row<tiers;row++){
      const y=LOW+row*dy+.5;
      b(m.glass,x,z,y,1.58,.48,1.8,'glazing');
    }
  }
  // Thin vermilion pitched panels (not three nested red boxes), open service
  // roof between them, and the offset shaft visible in the hotel day photo.
  const f=frame(-410.3,226.8,Math.atan2(94.5,3.0));
  const roof=(u0,u1,v0,v1,y0,y1)=>{
    const pts=[f.P(u0,v0),f.P(u1,v0),f.P(u1,v1),f.P(u0,v1)];
    const [a,b,c,d]=pts;
    const vertex=(p,y)=>[p[0],y,p[1]];
    const a0=vertex(a,y0),b0=vertex(b,y0),c0=vertex(c,y1),d0=vertex(d,y1);
    put(m.red,ctx.LK.tris([a0,b0,c0,a0,c0,d0]),'roof');
  };
  put(m.stone,box(f,0,0,63,49.6,2.12,13.7));
  put(m.roof,box(f,0,0,65.12,44.2,.13,10.3),'roof');
  roof(-25.7,25.7,7.76,4.93,65.00,68.72);
  roof(-25.7,25.7,-7.76,-4.93,65.00,68.72);
  put(m.red,box(f,0,5.02,68.57,51.8,.24,.25),'roof');
  put(m.red,box(f,0,-5.02,68.57,51.8,.24,.25),'roof');
  for(const end of [-1,1]){
    put(m.stone,box(f,end*23.4,0,65,1.12,2.6,9.9));
    put(m.red,box(f,end*23.4,0,67.52,1.48,.19,12.5),'roof');
  }
  put(m.stone,box(f,20.9,-.63,63,12.2,8.69,8.4));
  put(m.roof,box(f,20.9,-.63,71.69,12.29,.31,8.49),'roof');
  for(const u of [-17.1,-13.4,9.8])put(m.metal,box(f,u,-1,65.25,2.79,1.22,2.18),'roof');
  if(ctx.FT?.[fid])Object.assign(ctx.FT[fid],{top:HOTEL_TOP,hTxt:'±72 m hasta el núcleo de cubierta · 18 plantas',
    hSrc:'Atap merah, balkon melengkung dan inti atap mengikuti foto Marriott; elevasi absolut diperkirakan dari OSM.'});
}

export function buildSariPodium(ctx,{ring,fid},m) {
  const {b,d,area,verge,tree,flush}=kit(ctx,m,fid);
  // Rear pool court on the eastern wing. A stepped U volume leaves this
  // terrace open to the sky; solid podium geometry must not bridge the pool.
  area(m.dark,ring,-.19,5.63);
  const wing=[[-397,176.8],[-368.5,176.5],[-367.6,182.4],[-398.7,183]];
  area(m.cream,wing,5.63,9.31);
  const south=[[-422.3,209],[-368,209],[-367,239.5],[-363.5,239.5],[-363.5,251.5],
    [-367,251.5],[-366.5,258.5],[-391,259],[-390.5,273.5],[-419.5,274.5]];
  area(m.dark,south,5.63,13.22);
  area(m.roof,south,13.22,13.39);
  b(m.stone,-407.25,194.94,5.63,20.57,30.08,9.04);
  b(m.roof,-407.25,194.94,14.67,20.60,30.10,.13,'roof');
  // From the official façade: black masonry at lower left, taller glazed
  // lobby in the centre, brick-textured panels on the lower southern bay.
  for(let j=0;j<16;j++){
    const z=183.1+j*5.52,x=-422.45+(z-180)*.032;
    const glazed=j>=5&&j<=11;
    b(glazed?m.glass:j>11?m.brick:m.dark,x-.24,z,2.45,.37,5.04,glazed?11.56:9.36,glazed?'glazing':'structure');
    b(m.stone,x-.53,z-2.46,1.85,.69,.41,11.7);
    if(glazed)for(const y of [5.32,8.64,11.76])b(m.bronze,x-.52,z,y,.12,5.08,.075);
    if(j>11)b(m.cream,x-.4,z,11.9,.49,5.24,2.76);
  }
  // Courtyard basin closed during the refurbishment. Keep its physical
  // coping, not a working rooftop leisure deck with imaginary loungers.
  const px=-380.47,pz=193.35;
  b(m.paver,px,pz,5.63,20.6,28.7,.17,'ground');
  b(m.dark,px,pz,5.80,10.8,19.7,.20,'ground');
  b(m.cover,px,pz,6,10.0,18.9,.047,'ground');
  for(const x of [px-5.25,px+5.25])b(m.cream,x,pz,5.97,.31,19.73,.12);
  for(const z of [pz-9.7,pz+9.7])b(m.cream,px,z,5.97,10.35,.32,.12);
  for(const [x,z,L] of [[-371.75,193.2,24.4],[-388.6,195,21.4]])verge(x,z,5.80,1.18,L,.48);
  for(const z of [184.4,193.7,202.8])tree(-371.75,z,6.35,'palem',.73);
  b(m.paver,-377.4,218.5,13.39,16.9,11.62,.11,'ground');
  for(const x of [-385.1,-370])verge(x,219.7,13.50,1.11,8.4,.48);
  verge(-377.4,223.54,13.50,15.6,1.10,.48);
  for(const x of [-381.88,-377.38,-372.9]){
    d(m.cream,x,218.16,13.50,.075,.64);
    for(const dz of [-1,1])b(m.bronze,x,218.16+dz*.94,13.50,1.19,.6,.62);
  }
  // Southern service roof is not an accessible or branded venue.
  b(m.stone,-376.7,241.8,13.39,12.8,16.2,3.1);
  b(m.roof,-376.7,241.8,16.49,12.95,16.31,.18,'roof');
  for(const z of [241.5,245.5,249.5]){
    b(m.metal,-382.48,z,13.39,3.45,2.6,1.65,'roof');
    b(m.dark,-382.48,z,14.99,3.14,2.18,.088,'roof');
  }
  b(m.roof,-398.9,254.2,13.39,8.4,10.3,.09,'roof');
  flush('sari-pacific-decks');
  if(ctx.FT?.[fid])ctx.FT[fid].top=PODIUM_TOP;
}

export function buildSariCanopy(ctx,{ring,fid},m){
  const {frame,box,put,b,d,area,verge,flush}=kit(ctx,m,fid);
  const skin=ctx.LK.safeInset(ring,.33)||ring;
  area(m.cream,ring,5.75,6.74,'roof');
  area(m.roof,skin,6.74,6.82,'roof');
  area(m.bronze,skin,5.68,5.749,'roof');
  const e0=[-436.5,213],e1=[-436,246],ang=Math.atan2(33,.50),f=frame(...e0,ang);
  const piece=(mat,u,v,y,w,h,d,role)=>put(mat,box(f,u,v,y,w,h,d),role);
  const capitals=[[-.04,.57],[1.44,.52],[3.47,.48],[4.52,.64],[5.14,1.0],[5.51,1.45]];
  for(const u of [4.6,12.55,20.5,28.45]){
    const [x,z]=f.P(u,-2.14);
    const cols=new THREE.LatheGeometry(capitals.map(([h,r])=>new THREE.Vector2(r,h)),16);
    const pos=cols.getAttribute('position');
    for(let i=0;i<pos.count;i++){
      const r=Math.atan2(pos.getX(i),pos.getZ(i));
      const sc=1-.11*Math.abs(Math.sin(3*r));
      pos.setX(i,pos.getX(i)*sc);pos.setZ(i,pos.getZ(i)*sc);
    }
    cols.computeVertexNormals();put(m.cream,cols.translate(x,.22,z));
    d(m.stone,x,z,.17,.18,.63,.61,12);
    for(const v of [-7.25,-4.64])
      piece(m.light,u,v,5.672,.176,.023,.19,'light');
  }
  const [x,z]=f.P(16.5,.095);
  put3DText(ctx.LMK,m.gold,'SARI PACIFIC',x,6.12,z,-1,.015,.62,.134,fid,.19,.09);
  put3DText(ctx.LMK,m.gold,'AUTOGRAPH COLLECTION',x,5.83,z,-1,.015,.233,.08,fid,.17,.065);
  // Continuous slot at the hotel wall. No landscaping in the car lane under
  // the canopy; potted elements belong on the two raised arrival flanks.
  for(const x of [-422.6,-421.9])for(const z of [221.1,224.5,227.9,231.3,234.7,238.1])
    b(m.bronze,x,z,.41,.081,.082,4.80);
  for(const z of [214.8,244.2])verge(-438.7,z,.27,2.89,2.71,.43);
  flush('sari-pacific-porte');
  if(ctx.FT?.[fid])ctx.FT[fid].top=6.82;
}

export function buildSariGround(ctx,m) {
  const {b,d,area,verge,tree,flush,line,put}=kit(ctx,m);
  // Published footprint of the front paved lot, with south exit open and a
  // curved green buffer against the arterial. It is NOT a roundabout island.
  const fore=ctx.REC.a?.find(r=>r.id==='w458635057');
  const apron=fore?ctx.pts2(fore.r[0]):[[-458.5,285],[-428,284.5],[-428.5,246],[-436,246],[-436.5,213],[-429,212.5],[-429.5,183.5],[-460.5,184]];
  area(m.paver,apron,-.18,.19);
  for(const [z,l] of [[194.7,17.4],[213.6,13.0],[232.4,16.2],[251,15.8],[267.7,11.6]]){
    const x=-459.12+(z-195)*.035;
    verge(x,z,.19,1.44,l,.26);
    tree(x,z,.52,z===213.6?'palem':'ketapang_tier',.83);
  }
  // Parking is south of the arrival choke point. No parked car grid on the
  // measured service lanes. Use the vehicle system, not prop box cars.
  for(let i=0;i<=9;i++)b(m.cream,-449.4,220.1+2.68*i,.201,4.12,.11,.022,'marking');
  for(let i=0;i<4;i++)b(m.cream,-444.95,188.3+i*3.11,.201,4.26,.09,.023,'marking');
  for(const z of [190.48,196.7,226.8,234.75,242.8])m.park?.(z<200?-445:-449.4,z,Math.PI,.224);
  for (const z of [219.6,249.4,258.8]){
    verge(-438.95,z,.197,1.38,z===249.4?5.70:6.7,.37);
  }
  for(let j=1;j<HOTEL_LOBBY_WALK.length;j++){
    line(m.granite,HOTEL_LOBBY_WALK[j-1],HOTEL_LOBBY_WALK[j],.24,1.8,.085,'walk');
  }
  // The old frontage drew an autonomous fountain in the valet loop. The
  // photograph shows a dark, planted terrace edge beneath the canopy.
  verge(-439.7,229.2,.23,1.44,13.2,.70);
  d(m.dark,-439.73,228.9,.26,.29,1.10,.98,16);
  for (const z of [212.04,217.48,242.38,245.91])d(m.stone,-437.74,z,.258,.82,.10,.085,8);

  // Thamrin 10: the western half was excavated at the CP201 Entrance 4
  // site. Keep a working-set geometry, not an open station or the old
  // parasol plaza across its hoarding. Inside, the pavilion and sheltered
  // stalls are traced to the retained roofs east of the site, without brands.
  area(m.fill,EXTERIOR_WORKS,-.141,.231);
  const X=EXTERIOR_WORKS;
  for(let j=0;j<X.length;j++){
    const a=X[j],c=X[(j+1)%X.length],dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
    const n=Math.max(1,Math.ceil(L/3.0));
    for(let i=0;i<n;i++){
      if(j===3&&i>=2&&i<=4)continue;
      const p=i/n,q=(i+1)/n;
      const first=[a[0]+dx*p,a[1]+dz*p],last=[a[0]+dx*q,a[1]+dz*q];
      line(i%5===0?m.blue:m.metal,first,last,.32,.08,1.91,'hoarding');
      line(m.dark,first,last,.23,.28,.13,'hoarding');
      d(m.dark,first[0],first[1],.23,2.14,.072,.072,6,'hoarding');
    }
  }
  // A compact rectangular portal/service structure within the footprint.
  // Architectural envelope is deliberately sober where finish is unknown.
  b(m.stone,-451.7,146.5,.231,14.1,30.5,.45);
  b(m.fill,-451.7,138.9,.68,12.6,10.1,2.41);
  b(m.metal,-451.7,138.9,3.09,13.16,10.27,.15,'roof');
  b(m.stone,-451.7,151.0,.68,12.6,12.0,3.68);
  b(m.roof,-451.7,151.0,4.36,13.01,12.28,.21,'roof');
  b(m.dark,-451.7,144.92,.71,8.44,.06,2.73);
  b(m.metal,-451.7,144.866,.72,8.5,.052,2.01);
  for(let i=0;i<6;i++)b(m.metal,-455.7+i*1.60,144.832,.81,.064,.044,1.90);
  for(const x of [-455.9,-447.6]){
    b(m.dark,x,151.25,4.57,1.82,7.18,.64,'roof');
    for(let i=0;i<=6;i++)b(m.metal,x,148.63+i*.87,5.21,1.53,.072,.094,'roof');
  }
  for(let i=0;i<10;i++)b(m.stone,-451.7,161.41-i*.43,.231,6.02,.43,(i+1)*.075);
  b(m.roof,-451.7,160.5,3.00,7.1,8.93,.18,'roof');
  for(const x of [-455.07,-448.34])for(const z of [157.42,163.72])
    d(m.dark,x,z,.245,2.77,.075,.075,8);
  for(const z of [133.7,138.8])b(m.brick,-438.3,z,.236,3.78,4.65,.68);
  b(m.blue,-459.05,128.3,.65,.083,4.02,1.41,'sign');
  put3DText(ctx.LMK,m.cream,'MRT JAKARTA',-459.115,1.54,128.3,-1,0,.29,.062,-1,.13,.048);
  put3DText(ctx.LMK,m.cream,'THAMRIN',-459.116,1.1,128.3,-1,0,.26,.062,-1,.11,.048);

  const retained=[[-428.75,121.24],[-412.42,111.53],[-396.41,116.6],[-373,128],
    [-356.43,167.13],[-410.1,171.59],[-427.42,169.51]];
  area(m.paver,retained,-.125,.181);
  line(m.granite,[-428.7,121.7],[-401.2,120.3],.19,2.15,.061,'walk');
  line(m.granite,[-422,162],[-397,143.4],.19,2.52,.061,'walk');
  line(m.granite,[-397,143.4],[-374,158],.19,2.52,.061,'walk');
  for(const [x,z,w,l] of [[-423.8,126.25,4.4,5.2],[-417,139.2,7,6.4],[-402,153.8,7.3,6.86],
    [-389.4,133,7.2,6.7],[-390.9,150,4.1,5.2],[-377,146.3,3.6,7.9],
    [-411.2,161.49,4.0,5.7],[-374.31,161.47,3.48,5.3]]){
    verge(x,z,.184,w,l,.27);
    tree(x,z,.524,'ketapang_tier',w>6?1.03:.75);
  }
  for(const [x,z] of [[-413.76,131.3],[-407.4,155.8],[-391.3,142.5],[-383.8,159.72]]){
    b(m.wood,x,z,.253,2.23,.53,.109,'bench');
    for(const dx of [-.89,.89])b(m.stone,x+dx,z,.182,.24,.5,.086,'bench');
  }
  for(const [x,z] of [[-423.65,146.5],[-399,134.55],[-380,151.3]]){
    d(m.dark,x,z,.246,3.79,.072,.052);
    b(m.light,x,z,4.036,.44,.42,.12,'light');
  }

  // Beyond the CP201 plot: a shaded belt toward Jl. H. Agus Salim.
  // The eastern wedge outside the park is also tree-covered in imagery.
  // Keep the existing Sabang shops, low shelters and service lane clear.
  for(const [x,z,w,l] of [
    [-444.6,110.3,3.75,3.4],[-428,107.1,4.2,4.2],[-392.1,99.1,4.4,4.05],
    [-380.6,97.8,5.11,5.7],[-366.73,89.85,5.52,6.23],[-352.4,91.4,6.25,6.4],
    [-343,100.44,6.4,7.1],[-326.2,107.84,5.96,5.2],[-341,115.21,6.45,7.35],
    [-349.2,126.1,5.88,6.65],[-328.63,128.25,6.71,6.91],[-309,131,6.2,5.86],
    [-296.3,126.6,6.1,6.6],[-301.1,145.1,5.78,5.5],[-322.61,142.08,5.67,5.92],
    [-342.87,139.2,5.63,5.78],[-337.2,154.7,6.9,7.65],[-314.25,154.31,6.21,5.97],
    [-292.1,156.3,6.25,6.44],[-354.2,106.95,5.68,6.4]
  ]){
    b(m.leaf,x,z,-.15,w,l,.39,'soil');
    tree(x,z,.24,w>6?'trembesi':'ketapang_tier',w>6?1.05:.94);
  }
  // Two short paths from the Thamrin–Sabang footway. Deliberately no
  // vehicle link from the bank through the former food court.
  for(const [a,c] of [
    [[-364.1,80.2],[-361.85,104.52]],[[-361.85,104.52],[-346.3,117.5]],
    [[-346.3,117.5],[-337.4,130.7]],[[-337.4,130.7],[-327.4,150.8]],
    [[-327.4,150.8],[-318.04,160.44]],[[-318.04,160.44],[-282.8,161.7]],
    [[-314.5,124.6],[-311.2,140.3]],[[-311.2,140.3],[-318.04,160.44]]
  ])line(m.paver,a,c,.163,1.74,.074,'gardenPath');

  // Connect the public walk along Thamrin to the preserved Mandiri alley and
  // each estate entrance without running a raised kerb across drive lanes.
  // All crossings are at parcel throats, not new crossings of the arterial.
  for(const path of [
    [[-462.25,95.66],[-461.02,129.10]],
    [[-460.47,136.55],[-459.45,165.14]],
    [[-459.45,165.14],[-459.00,174.04]],
    [[-456.34,180.24],[-456.45,211.1]],
    [[-456.45,214.26],[-456.66,272.72]],
  ]){
    line(m.granite,...path,.118,1.65,.108,'walk');
    const [a,c]=path;
    line(m.tactile,[a[0]+.42,a[1]],[c[0]+.42,c[1]],.237,.245,.024,'tactile');
  }
  for (const [x,z] of HOTEL_APPROACHES) {
    for(let i=0;i<5;i++)b(m.cream,x+2.5+i*.69,z,.437,.31,3.89,.017,'marking');
    for(const s of [-1,1])b(m.tactile,x+3.99,z+s*2.6,.252,1.92,.54,.025,'tactile');
  }
  flush('sari-pacific-public');
}
