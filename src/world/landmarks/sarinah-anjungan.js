import * as THREE from 'three';
import { tubeBetween } from '../arch/tectonic-kernel.js';
import { registerWorldSeat } from '../../sim/citywide-world-intelligence.js';

import { SARINAH_SCRIPT } from './sarinah-script-shape.js';

// West Anjungan, inside the Sarinah parcel between Thamrin and podium.
export const SARINAH_ANJUNGAN = Object.freeze({ stairTop: 2.88, west: -469.1, east: -451.2, north: 405.8, south: 449.2 });
export function sarinahSignature(x,y,z,width,depth) {
  const polygons = SARINAH_SCRIPT.filter(([shell])=>shell).map(([,p])=>new THREE.Shape(p.map(([u,v])=>new THREE.Vector2(u*width,v*width))));
  const outer = polygons[0];
  for(const [shell,contour] of SARINAH_SCRIPT) if(!shell) outer.holes.push(new THREE.Path(contour.map(([u,v])=>new THREE.Vector2(u*width,v*width))));
  const mesh = new THREE.ExtrudeGeometry(polygons,{ depth, steps:1, bevelEnabled:false, curveSegments:1 });
  mesh.rotateY(-Math.PI/2).translate(x,y,z);
  return mesh;
}

export function buildSarinahAnjungan(ctx,fid,m) {
  const { frame, box }=ctx.LK;
  const put=(mat,g,role)=>ctx.LMK.put(mat,g,fid,{owner:'sarinah_anjungan',role});
  const {stairTop,west,east,north,south}=SARINAH_ANJUNGAN;
  const place=(mat,x,z,y,dx,dz,h,role='ground')=>put(mat,box(frame(x,z,0),0,0,y,dx,h,dz),role);
  const z=427.5;
  // A clear landing and six seating terraces. Three pedestrian aisles
  // subdivide the two outer bays and bypass the higher seat risers.
  const x0=west+3.1, going=(east-x0)/6;
  place(m.paver,(west+x0)/2,z,-.16,x0-west,south-north,.25);
  for(let i=0;i<6;i++){
    const x=x0+(i+.5)*going, h=.09+((i+1)/6)*stairTop;
    for(const [az,w] of [[z-11.0,13.0],[z+10.9,12.8]]) {
      place(m.stone,x,az,-.13,going,w,h+.060);
      place(m.wood,x-.17,az,h-.07,going-.34,w-.54,.07);
      place(m.wood,x-going/2-.022,az,h-.38,.044,w-.54,.31);
      place(m.rail,x-going/2-.018,az,h-.41,.039,w-.54,.03);
      // Register terraced Anjungan Sarinah wooden seating facing West (-X) toward Jl. M.H. Thamrin
      for (const dz of [-3.8, 0.0, 3.8]) {
        registerWorldSeat(ctx, {
          x: x - 0.17, y: h, z: az + dz,
          yaw: Math.PI, kind: 'amphi', venueOsmId: 'w97550317', elevated: h > 1.25,
        });
      }
    }
    for(const j of [0,1,2]){
      const xx=x-going/2+(j+.5)*going/3;
      const yy=.09+i*stairTop/6+(j+1)*stairTop/18;
      for(const [az,w] of [[z-19.7,4.05],[z,8.0],[z+19.7,4.05]])place(m.paver,xx,az,-.13,going/3,w,yy+.13);
    }
  }
  for(const az of [z-21.25,z+21.25]){
    for(let i=0;i<4;i++){
      const x=x0+(east-x0-.15)*i/3, y=.83+stairTop*i/3;
      put(m.rail,tubeBetween([x,y-.85,az],[x,y,az],.042,6),'structure');
      if(i<3)put(m.rail,tubeBetween([x,y,az],[x+(east-x0-.15)/3,y+stairTop/3,az],.057,7),'structure');
    }
  }
  const shrubs=[],trees=ctx.state?.EXTRA_TREES;
  for(const [i,az] of [[2,418.3],[3,436.8],[4,416.5]]){
    const x=x0+(i+.5)*going, y=.09+(i+1)*stairTop/6;
    place(m.stone,x,az,y,1.65,3.5,.45,'structure');
    place(m.soil,x,az,y+.45,1.46,3.22,.06);
    if(trees && x < -456)trees.push([x,az,'tabebuya',.34,.65,2,y+.51]);
    for(let k=-2;k<=2;k++)shrubs.push([x,y+.51,az+k*.61,k*1.13,.69,.47,.65,.13,.37,.14,'shrubPucuk']);
  }
  // Blade signage sits on slim rear mounting legs, not a plaque.
  put(m.red,sarinahSignature(-462.3,1.28,435.7,6.45,.16),'signage');
  for(const s of [-1,1])place(m.rail,-462.27,435.7+s*1.65,.09+stairTop/3,.105,.085,.46,'structure');
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('sarinah-anjungan',shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
}
