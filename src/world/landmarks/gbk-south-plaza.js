
import * as THREE from 'three';
import { put3DText } from './text-3d.js';
import { GBK_SOUTH_PLAZA as P, gbkSouthPlazaSectors } from './gbk-south-plaza-plan.js';

const TAU=2*Math.PI;
const point=(a,r,h)=>[P.x+r*Math.cos(a),P.deckY+h,P.z+r*Math.sin(a)];

// A single non-indexed surface per material. Adjacent paving courses use exactly
// the same vertices, including their joints; no offset strips or grazing cracks.
function stonework(emit) {
  const surfaces=new Map();
  function face(mat,a,b,c,d) {
    if (!surfaces.has(mat)) surfaces.set(mat,[]);
    const buf=surfaces.get(mat);
    buf.push(...a,...b,...c);
    if (d) buf.push(...a,...c,...d);
  }
  function strip(mat,r0,y0,r1,y1,a,b,n) {
    let inner=point(a,r0,y0), outer=point(a,r1,y1);
    for (let i=1;i<=n;i++) {
      const t=a+(b-a)*i/n, next=point(t,r0,y0), far=point(t,r1,y1);
      face(mat,inner,next,far,outer);
      inner=next; outer=far;
    }
  }
  function flush() {
    for (const [mat,pos] of surfaces) {
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      const uv=[];
      for(let i=0;i<pos.length;i+=3)uv.push(pos[i]*.18,pos[i+2]*.18);
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      g.computeVertexNormals();
      emit(mat,g);
    }
  }
  return {face,strip,flush};
}

export function addGbkSouthPlaza({ place, materials, putShrub, fid, baseY }) {
  const { gray, rim, clay, basalt, bronze, soil, joint=gray, gold=bronze, slate=basalt }=materials;
  const emit=(m,g)=>place(m,g,fid);
  const {face,strip,flush}=stonework(emit);
  const carrier=new THREE.CylinderGeometry(P.radius,P.radius,P.deckY-.016-baseY,96,1,false,Math.PI/2-P.facing);
  emit(rim,carrier.translate(P.x,(P.deckY-.016+baseY)/2,P.z));
  const ring=(m,r0,y0,r1,y1)=>strip(m,r0,y0,r1,y1,P.facing,P.facing+TAU,96);
  // Faded stone in narrow staggered radial courses. The outside edge covers the
  // existing 2 m-wide polygonal road ribbon rather than leaving it protruding.
  const courses=[6.22,8.42,10.68,12.94,15.2,17.46,19.72,21.98,24.24];
  for(const [index,[a,b,warm]] of gbkSouthPlazaSectors().entries()){
    for(let j=1;j<courses.length;j++){
      const r=courses[j], start=courses[j-1];
      // Reserve the long grey cross for the through axis; no signage on the ground.
      const tint=warm && j!==1 && j!==8 && (index+j)%4!==0;
      strip(tint?clay:gray,start,0,r-.069,0,a,b,6);
      strip(joint,r-.069,0,r,0,a,b,6);
    }
  }
  ring(gray,24.24,0,26.16,0);
  ring(joint,26.16,0,26.32,0);
  ring(rim,26.32,0,P.radius,0);
  ring(rim,P.radius,0,P.radius,-.016);
  ring(rim,6.03,.135,6.22,0);
  ring(rim,5.88,.135,6.03,.135);
  ring(rim,5.88,0,5.88,.135);

  // Five sloping garden banks with recessed steps between them. Each opening
  // lines up with a fold on the base. Soil is a real sloping support under the
  // native shrub/grass instances, not a replacement mesh for their foliage.
  const sector=TAU/5;
  for(let i=0;i<5;i++){
    const mid=P.facing+i*sector, a=mid-sector/2, b=mid+sector/2;
    const left=a+.156, right=b-.156;
    strip(soil,2.05,.845,3.83,.845,left,right,14);
    strip(soil,3.83,.845,5.89,.13,left,right,14);
    for(const t of [left,right]){
      const v=[point(t,2.05,.0),point(t,2.05,.845),point(t,3.83,.845),point(t,5.89,.13),point(t,5.89,0)];
      if(t===right)v.reverse();
      face(slate,v[0],v[1],v[2]);face(slate,v[0],v[2],v[3],v[4]);
    }
    for(const [r0,r1,h] of [[2.10,3.83,.56],[3.83,4.98,.30],[4.98,5.89,.135]]){
      strip(slate,r0,h,r1,h,b-.156,b+.156,4);
      strip(slate,r1,h,r1,r1===3.83 ? .30 : r1===4.98 ? .135 : 0,b-.156,b+.156,4);
    }
    for(const [r,n,sc,kind] of [[3.36,5,.85,'shrubGrass'],[4.22,6,.74,'shrub'],[5.08,7,.75,'shrub']]){
      const h=.845-.715*Math.max(0,r-3.83)/2.06;
      for(let j=0;j<n;j++){
        const t=left+(right-left)*(j+.5)/n;
        const [x,y,z]=point(t,r,h-.06);
        putShrub(x,z,sc,y,kind,t);
      }
    }
  }

  // Photographed rough stone plinth and folded polished inscription stone.
  // A front gable, two splayed side faces and a rear valley, with a flat
  // inner landing under the figure. All slopes share the same crease line.
  const apothem=1.57, corner=apothem/Math.cos(sector/2);
  const foot=P.deckY+3.68;
  for(let i=0;i<5;i++){
    const m=P.facing+i*sector,a=m-sector/2,b=m+sector/2;
    const v=(t,h)=>point(t,corner,h);
    const apex=point(m,apothem,3.68);
    face(slate,point(a,2.78,-.05),point(a,2.78,1.56),point(b,2.78,1.56),point(b,2.78,-.05));
    face(slate,point(a,2.78,1.56),v(a,1.56),v(b,1.56),point(b,2.78,1.56));
    face(basalt,v(a,1.56),v(a,3.24),v(b,3.24),v(b,1.56));
    face(basalt,v(a,3.24),apex,v(b,3.24));
    const insideA=point(a,.66,3.68),insideB=point(b,.66,3.68);
    face(basalt,insideA,apex,v(a,3.24));
    face(basalt,insideA,insideB,apex);
    face(basalt,insideB,v(b,3.24),apex);
    face(basalt,point(m,0,3.68),insideB,insideA);
  }
  flush();
  const nx=Math.cos(P.facing), nz=Math.sin(P.facing);
  const title=(name,h,size)=>put3DText({put:place},gold,name,P.x+apothem*nx,P.deckY+h,P.z+apothem*nz,nx,nz,size,.014,fid,.10,.012);
  title('Ir. SOEKARNO',2.90,.115);
  title('PRESIDEN PERTAMA INDONESIA',2.69,.064);

  const rot=Math.PI/2-P.facing;
  const sculpt=(m,g)=>emit(m,g.rotateY(rot).translate(P.x,0,P.z));
  const block=(m,x,y,z,w,h,d)=>sculpt(m,new THREE.BoxGeometry(w,h,d).translate(x,y+h/2,z));

  const pipe=(profile,r)=>sculpt(bronze,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(profile.map(([x,y,z])=>new THREE.Vector3(x,foot+y,z))),10,r,8));
  const ell=(x,y,z,a,b,c)=>sculpt(bronze,new THREE.SphereGeometry(1,12,8).scale(a,b,c).translate(x,foot+y,z));
  const loft=(section,sz)=>{
    const g=new THREE.LatheGeometry(section.map(([r,y])=>new THREE.Vector2(r,y)),16);
    // THREE emits a repeated axis vertex at each collapsed profile end. Keep
    // the good half of each cap cell and discard the zero-area half.
    const p=g.attributes.position, src=g.index.array, keep=[];
    const same=(a,b)=>p.getX(a)===p.getX(b)&&p.getY(a)===p.getY(b)&&p.getZ(a)===p.getZ(b);
    for(let i=0;i<src.length;i+=3){
      const a=src[i],b=src[i+1],c=src[i+2];
      if(!same(a,b)&&!same(a,c)&&!same(b,c))keep.push(a,b,c);
    }
    g.setIndex(keep);
    sculpt(bronze,g.scale(1,1,sz).translate(0,foot,0));
  };
  for(const s of [-1,1]){
    const dx=s*.24;
    pipe([[dx,1.94,0],[dx*1.18,1.05,.025*s],[dx*1.30,.23,.05*s]],.157);
    ell(dx*1.30,.131,.13+.065*s,.19,.135,.33);
  }
  loft([[0,1.62],[.43,1.62],[.47,1.77],[.41,2.16],[.46,2.61],[.55,3.15],[.55,3.26],[.30,3.40],[.20,3.46],[0,3.48]],.57);
  // Neck, jaw and nose; peci extends the measured figure to 4.4 m.
  ell(0,3.44,.0,.165,.22,.155);
  ell(.02,3.80,.025,.248,.345,.221);
  ell(.025,3.78,.235,.079,.105,.083);
  const cap=new THREE.CylinderGeometry(.239,.256,.38,18).scale(1,1,.87).translate(.015,foot+4.21,.021);
  sculpt(bronze,cap);
  pipe([[-.46,3.22,-.02],[-.63,2.86,.01],[-.66,2.33,.08],[-.62,1.98,.16]],.140);
  ell(-.62,1.85,.16,.124,.191,.123);
  pipe([[.46,3.20,0],[.67,2.77,.08],[.68,2.48,.28],[.32,2.78,.38]],.145);
  ell(.31,2.78,.38,.148,.122,.108);
  pipe([[.59,2.74,.30],[.64,2.52,.36],[.66,2.08,.28],[.66,1.52,.18]],.115);
  // Safari collar folds, epaulettes, belt and buckle in the same bronze cast.
  for (const s of [-1,1]){
    pipe([[.16*s,3.44,.11],[s*.25,3.31,.21],[s*.125,3.25,.265]],.046);
    block(bronze,.356*s,foot+3.30,.015,.286,.053,.201);
  }
  sculpt(bronze,new THREE.CylinderGeometry(.452,.454,.125,18).scale(1,1,.60).translate(0,foot+2.59,0));
  block(bronze,0,foot+2.51,.28,.157,.154,.04);
  ell(.63,2.13,.24,.265,.53,.23);
  ell(.77,1.74,.19,.19,.37,.17);
  for(const h of [2.18,2.90])for(const side of [-1,1]){
    block(bronze,side*.225,foot+h,.25,.235,.20,.050);
  }
}

