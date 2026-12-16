import * as THREE from 'three';
import { ACSET_FASCIA, STIE_FASCIA } from './harmoni-sign-outlines.js';

// Local fixture geometry, no camera-facing plane, shader change, new logo
// texture request, or additional emissive/bloom pass.
const PROFILE={
  acset:{art:ACSET_FASCIA,paint:[['navy',.048,.045],['gold',.063,.042]]},
  campus:{art:STIE_FASCIA,paint:[['border',.047,.033],['gold',.056,.034],['pale',.060,.032],['green',.069,.040]]},
};
export function mountedHarmoniSign(LMK,kind,mats,{x,z,y,nx,nz,width,fid}){
  const {art,paint}=PROFILE[kind];
  const s=width/art.w, mag=Math.hypot(nx,nz)||1, X=nx/mag,Z=nz/mag;
  const built=[];
  const path=ring=>ring.map(([x,y])=>new THREE.Vector2(x*s-width*.5,y*s));
  for(const [key,face,inset] of paint)for(const part of art.parts[key]){
    const shape=new THREE.Shape(path(part[0]));
    shape.holes=part.slice(1).map(r=>new THREE.Path(path(r)));
    const g=new THREE.ExtrudeGeometry(shape,{depth:face+inset,steps:1,curveSegments:1,bevelEnabled:false});
    const pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i),v=pos.getY(i),d=pos.getZ(i)-inset;
      pos.setXYZ(i,x+Z*u+X*d,y+v,z-X*u+Z*d);
    }
    g.computeVertexNormals();
    g.userData.keepMacro=true;
    LMK.put(mats[key],g,fid,{role:kind+'-installed-mark-'+key});
    built.push(key);
  }
  return {w:width,h:art.h*s,pieces:built};
}
