import * as THREE from 'three';
import { planGbkSoftball } from './gbk-softball-field-plan.js';

const grade = .21;
const mix = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

// A single upward-facing playing surface per pitch. Avoid stacked thin
// casters and their repeat shadows on the playing surface.
export function gbkPlayingSurface(site, rays) {
  const pos=[], colors=[];
  const soil=new THREE.Color(0xd98454), grass=new THREE.Color(0x53833b);
  const write=([x,z], clay)=>{
    const c=clay?soil:grass;
    const wear=Math.sin(x*.27+z*.07)*.07 + Math.sin(z*.58-x*.3)*.05 + Math.sin(x*1.5+z)*.04;
    const d=Math.hypot(x-site.mound[0],z-site.mound[1]);
    const k=clay ? 1+wear*.6-.23*Math.exp(-d*d*.22)-.18*(d/site.radius)**5 : 1+wear;
    pos.push(x,grade,z);
    colors.push(Math.round(c.r*k*255),Math.round(c.g*k*255),Math.round(c.b*k*255));
  };
  const tri=(a,b,c,clay)=>{
    const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    if(Math.abs(area)<1e-7)return; // one side of a trapezoid collapsed at the mesh
    write(a,clay);write(area<0?b:c,clay);write(area<0?c:b,clay);
  };
  for(let j=0;j<rays.length;j++){
    const a=rays[j],b=rays[(j+1)%rays.length];
    const bands=(u,v,w,x,stops,clay)=>{
      let aa=u,bb=v;
      for(const t of stops){
        const cc=mix(u,w,t), dd=mix(v,x,t);
        tri(aa,bb,cc,clay);tri(bb,dd,cc,clay);
        aa=cc;bb=dd;
      }
    };
    bands(site.mound,site.mound,a.clay,b.clay,[.11,.57,.88,1],true);
    bands(a.clay,b.clay,a.outer,b.outer,[.18,.40,.62,.82,1],false);
  }
  // The field edge returns vertically into the ground; there is no second
  // horizontal underside to cast a shadow a few centimetres below the grass.
  const base=([x,z],y)=>{pos.push(x,y,z);colors.push(19,27,12);};
  for(let i=0;i<rays.length;i++){
    let a=rays[i].outer,b=rays[(i+1)%rays.length].outer;
    const [mx,mz]=site.mound;
    if((a[0]-mx)*(b[1]-mz)<(b[0]-mx)*(a[1]-mz))[a,b]=[b,a];
    base(a,grade);base(b,grade);base(a,.01);
    base(b,grade);base(b,.01);base(a,.01);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Uint8BufferAttribute(colors,3,true));
  g.computeVertexNormals();
  return g;
}

// Each run has its own top rail. Shared uprights take the taller of the two
// adjacent runs, and the gates cut the full screen, including its top rail.
export function emitGbkSoftballField(ctx,site,ring,materials) {
  const plan=planGbkSoftball(site,ring);
  if(!plan)return;
  const {LMK,box,cyl,LK:{frame}}=ctx;
  const {turf,mesh,steel,chalk}=materials;
  const put=(mat,g)=>LMK.put(mat,g,-1);
  const {yaw,lines,bases,fence,rays}=plan;
  LMK.put(turf,gbkPlayingSurface(site,rays),-1,{role:'ground',keepMacro:true});
  for(const [bx,bz] of bases){
    put(chalk,box(frame(bx,bz,yaw+Math.PI/4),0,0,grade,.39,.08,.39));
  }
  for(const [a,len] of lines)if(len>site.bases+.6){
    const f=frame(...site.home,a);
    // Don't double up at the bases. A slightly wider chalk stroke reads at
    // diorama zoom without leaving an artificial ring around the pitches.
    for(const [s,e] of [[.198,site.bases-.198],[site.bases+.198,len]]){
      put(chalk,box(f,(e+s)/2,0,grade,e-s,.025,.165));
    }
  }
  put(chalk,box(frame(...site.mound,yaw),0,0,grade,.15,.045,.61));
  for(let i=0;i<fence.length;i++){
    const {a,b,h,gateStart,gateEnd}=fence[i], prev=fence[(i+fence.length-1)%fence.length];
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const f=frame((a[0]+b[0])/2,(a[1]+b[1])/2,angle);
    const post=(p,height)=>put(steel,cyl(...p,.04,height,.078,.066,5));
    post(a,gateStart?h:Math.max(h,prev.h));
    if(gateEnd)post(b,h);
    put(mesh,new THREE.PlaneGeometry(l,h-grade).rotateY(-angle).translate(f.cx,(h+grade)*.5,f.cz));
    put(steel,box(f,0,0,h-.055,l,.068,.068));
    if(h>5)put(steel,box(f,0,0,2.35,l,.066,.066));
  }
}
