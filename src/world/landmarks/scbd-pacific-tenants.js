import * as THREE from 'three';
import { put3DText } from './text-3d.js';

// West pylon only. SCBD IMG_4413 (24 Sep 2026) shows stacked CGV / CINEMAS
// above a separate square-ended white H&M carrier. Silhouettes simplified
// from the project's public/logos/hm.png and cgv.png, in their pixel space.
// No image, browser font or extra material is needed at runtime.
export function putPacificTenants(LMK,edge,fid,signs,red,white,trim) {
  const hm=signs['hm.sign'],cgv=signs['cgv.sign'];
  const place=(m,g,y,d)=>LMK.put(m,edge.toWorldGeo(g,0,y,d),fid);
  const letter=(shape,y,d,depth)=>place(red,new THREE.ExtrudeGeometry(shape,
    {depth,bevelEnabled:false,curveSegments:4}),y,d);
  if(hm?.text==='H&M') {
    const centre=hm.y+1.1;
    place(trim,new THREE.BoxGeometry(5.79,3.99,.19),centre,.055);
    place(white,new THREE.BoxGeometry(5.60,3.80,.20),centre,.21);
    const path=points=>points.map(([x,y])=>new THREE.Vector2((x-256)*.00845,(169-y)*.00845));
    const h=new THREE.Shape(path([[4,312],[42,208],[29,202],[14,188],[1,180],[2,170],[8,166],[64,151],
      [120,12],[130,3],[138,4],[139,14],[90,145],[150,133],[199,16],[204,11],[238,0],[246,1],
      [246,12],[202,125],[225,123],[234,130],[233,139],[201,172],[181,180],[127,333],[121,338],
      [114,336],[92,314],[91,303],[127,192],[66,205],[25,317],[16,325],[8,324]]));
    const m=new THREE.Shape(path([[243,310],[280,185],[334,23],[342,16],[376,3],[387,5],[387,24],
      [366,227],[409,121],[459,19],[468,11],[502,0],[511,2],[511,15],[446,332],[441,338],
      [434,337],[410,316],[407,309],[447,89],[356,304],[350,309],[344,307],[323,282],[319,269],
      [319,223],[330,101],[264,313],[257,323],[249,324],[243,319]]));
    const amp=new THREE.Shape(path([[198,229],[194,208],[200,196],[210,191],[223,194],[231,205],[228,218],
      [215,235],[219,247],[230,242],[236,246],[235,255],[226,268],[230,282],[227,289],[220,288],
      [215,281],[203,288],[187,287],[178,277],[177,260],[184,245]]));
    amp.holes.push(new THREE.Path(path([[209,219],[217,208],[211,205],[207,209]])),
      new THREE.Path(path([[197,264],[210,259],[205,247],[198,256]])));
    letter([h,amp,m],centre,.287,.216);
  }
  if(cgv?.text==='CGV') {
    // The C/G bowls and V arm touch in the real wordmark. One outline
    // avoids intersecting extrusions where the three strokes meet.
    const shape=new THREE.Shape();
    shape.moveTo(50,26);
    for(const p of [[20,26,0,50,0,79],[0,124,55,151,90,115],[116,143,165,132,176,95],
      [192,123],[197,133,209,133,215,123],[254,48],[261,32,238,20,229,36],[203,86],
      [178,36],[170,21,146,32,153,49],[162,66],[133,66],[118,66,118,92,133,92],
      [147,92],[131,113,99,95,106,72],[108,62,116,58,123,56],[140,51,135,25,117,28],
      [91,33,74,55,78,86],[64,113,28,105,28,78],[28,66,37,57,51,56],[71,55,70,25,50,26]]) {
      if(p.length===2)shape.lineTo(...p);
      else shape.bezierCurveTo(...p);
    }
    const s=.020,parts=[shape];
    for(let i=0;i<6;i++) {
      const petal=new THREE.Shape();
      petal.absellipse(276+13*Math.cos(i*Math.PI/3),21+13*Math.sin(i*Math.PI/3),7.2,4.4,0,Math.PI*2,false,i*Math.PI/3);
      parts.push(petal);
    }
    const body=new THREE.ExtrudeGeometry(parts,{depth:.23,curveSegments:5,bevelEnabled:false});
    // Rotate about X (not a reflection) so the raster's downward y becomes
    // upward world y and the rear lands 3 cm into the stone.
    body.translate(-148,-131,0).scale(s,s,1).rotateX(Math.PI);
    place(red,body,cgv.y,.195);
    const [x,z]=edge.P(0,.012);
    put3DText(LMK,red,'CINEMAS',x,cgv.y-1.16,z,edge.nx,edge.nz,.81,.16,fid,.105,.05);
  }
}
