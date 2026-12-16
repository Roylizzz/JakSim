import * as THREE from 'three';
import { biLetters, biMonogram, hospital } from './bi-sign-contours.js';
import { build3DChannelTextGeo } from './text-3d.js';
import { BI_THAMRIN_SIGN } from './bi-sign-site.js';
export { BI_THAMRIN_SIGN } from './bi-sign-site.js';

// Real metal contours, including open counters. One batched mesh per sign.
// Neither glazing nor nameplates are self-illuminated. The sign remains
// readable as metal in daylight and responds to available light at night.
function relief(art, x, y, z, nx, nz, h, depth, embed=0.025) {
  const n=Math.hypot(nx,nz);
  const basis=new THREE.Matrix4().makeBasis(
    new THREE.Vector3(nz/n,0,-nx/n),new THREE.Vector3(0,1,0),new THREE.Vector3(nx/n,0,nz/n));
  const w=h*art.ratio;
  const vectors=ring=>ring.map(([u,v])=>new THREE.Vector2(u*w,v*h));
  const shapes=art.parts.map(([body,...holes])=>{
    const s=new THREE.Shape(vectors(body));
    for(const hole of holes)s.holes.push(new THREE.Path(vectors(hole)));
    return s;
  });
  const g=new THREE.ExtrudeGeometry(shapes,{steps:1,depth:depth+embed,bevelEnabled:false,curveSegments:1});
  return g.translate(0,0,-embed).applyMatrix4(basis).translate(x,y,z);
}

export function mountBiCanopyName(ctx, fid, cFr, outX, outZ, roofY, width, mat){
  const h=Math.min(1.33,width*.74/biLetters.ratio);
  const [x,z]=cFr.P(0,3.33);
  // Freestanding individual letters are seated into the actual white roof.
  ctx.LMK.put(mat,relief(biLetters,x,roofY-.018,z,outX,outZ,h,.135,.02),fid,{keepMacro:true});
}

export function mountBudiHospitalName(LMK,fid,mat,x,z,nx,nz){
  LMK.put(mat,relief(hospital,x,19.93,z,nx,nz,2.87,.094,.023),fid,{keepMacro:true});
}

export function biRoundel(x,y,z,nx,nz,diameter,depth) {
  const outer=new THREE.Shape(), hole=new THREE.Path();
  outer.absarc(0,0,diameter*.5,0,Math.PI*2);
  hole.absarc(0,0,diameter*.462,0,Math.PI*2,true);
  outer.holes.push(hole);
  const angle=Math.atan2(nx,nz);
  const ring=new THREE.ExtrudeGeometry(outer,{depth:depth+.026,bevelEnabled:false,curveSegments:29})
    .translate(0,0,-.026).rotateY(angle).translate(x,y,z);
  const h=diameter*.81;
  return [ring,relief(biMonogram,x,y-h/2,z,nx,nz,h,depth,.026)];
}

export function mountBiStoneWordmark(ctx, frame, fid, stone, metal) {
  const {LK,LMK}=ctx;
  const put=(m,g)=>LMK.put(m,g,fid,{keepMacro:true});
  const len=BI_THAMRIN_SIGN.width;
  put(stone,LK.box(frame,0,0,-.16,len,1.58,.54));
  const n=frame.v, [x,z]=frame.P(2.48,.276);
  for(const g of biRoundel(x,.71,z,...n,1.14,.077))put(metal,g);
  // Wordmark alongside the circular BI seal, as installed on the black stone panel.
  const [tx,tz]=frame.P(-.79,.276);
  for (const [name,y,h,depth] of [['BANK INDONESIA',.77,.357,.071],['BANK SENTRAL REPUBLIK INDONESIA',.50,.165,.055]]) {
    const t=build3DChannelTextGeo(name,tx,y,tz,...n,{charH:h,depth,embed:.034,maxWidth:5.37,track:.112});
    if(t)put(metal,t.geo);
  }
}

