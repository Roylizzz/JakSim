import * as THREE from 'three';
import { mountLogoOnFrame } from '../landmarks/official-logos.js';
import { put3DText } from '../landmarks/text-3d.js';

// Continuous folded section: metal turns down at both eaves rather than a
// stack of cantilevered boxes. Local -V, Y, U is a right-handed basis.
// Cross-section reference and site limits: docs/research/istora-arrival.md.
function foldedCap(f,u,length,w,h,t) {
  const path=new THREE.Shape();
  const r=.34;
  path.moveTo(-w,h-.69);
  path.lineTo(-w,h-r);
  path.quadraticCurveTo(-w,h,-w+r,h);
  path.lineTo(w-r,h);
  path.quadraticCurveTo(w,h,w,h-r);
  path.lineTo(w,h-.69);
  path.lineTo(w-t,h-.69);
  path.lineTo(w-t,h-r);
  path.quadraticCurveTo(w-t,h-t,w-r,h-t);
  path.lineTo(-w+r,h-t);
  path.quadraticCurveTo(-w+t,h-t,-w+t,h-r);
  path.lineTo(-w+t,h-.69);
  path.closePath();
  const g=new THREE.ExtrudeGeometry(path,{depth:length,curveSegments:4,bevelEnabled:false});
  const [x,z]=f.P(u,0);
  return g.rotateY(f.ry+Math.PI/2).translate(x,0,z);
}

function arrivalEdge(ctx,p,f,fid,M) {
  const {LMK,box,roadIntel}=ctx;
  const opts={driveOnly:false,maxDist:12};
  const clear=(x,z,r)=>roadIntel.minGroundEdgeClearance(x,z,opts)>r && !ctx.isInOpenWater?.(x,z,r);
  const put=(m,g)=>LMK.put(m,g,fid);
  // Small bike bay on the shoulder, not on the through-cycle track.
  // Four inverted-U stands, all feet within the granite strip.
  const [x,z]=f.P(4.1,3.53);
  if (clear(x,z,2.45)) {
    put(M.stone,box(f,4.1,3.53,-.08,4.52,.34,1.97));
    for(const u of [2.45,3.55,4.65,5.75]){
      const pts=[];
      for(const [v,y] of [[-.45,.25],[-.45,.94],[-.42,1.02],[-.33,1.05],[.33,1.05],[.42,1.02],[.45,.94],[.45,.25]]) {
        const [px,pz]=f.P(u,3.53+v);
        pts.push(new THREE.Vector3(px,y,pz));
      }
      put(M.silver,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),14,.038,6,false).toNonIndexed());
    }
  }
  // Existing native palette and intake. No additional trees on the narrow
  // B-side, in front of the IDX entry or across the D/Northway sightline.
  const rows=[];
  for(const [a,b,v] of [[-10.4,-4.4,4.2],[7.4,10,4.15]]){
    for(let u=a;u<b;u+=.94){
      const [px,pz]=p.at(u,v);
      if(!clear(px,pz,2)) continue;
      const seed=ctx.hj(px,pz);
      rows.push([px,.13,pz,seed*6.28,.86,.44+seed*.14,.80,.18,.40,.13,seed>.57?'shrubGrass':'shrub']);
    }
  }
  if(rows.length) ctx.streetStreamer?.enqueueShrubs?.('istora-gbk-approach',rows);
  const trees=ctx.state.EXTRA_TREES ||= [];
  const [tx,tz]=f.P(-7.4,4.16);
  if (clear(tx,tz,2.8) && !trees.some(t=>t && (t[0]-tx)**2+(t[1]-tz)**2<6.5**2)) {
    trees.push([tx,tz,'mahoni',.73,1.15,2,.12]);
  }
}

export function placeIstora(ctx,plan,M) {
  const {LMK,LK,addFeat,box}=ctx;
  for(const p of plan.active){
    const f=LK.frame(p.x,p.z,p.angle);
    const {depth:d,hw:w,lift,ref}=p;
    const label='MRT Istora Mandiri · '+(lift?'Lift '+ref[0]+'–'+ref[1]:'Pintu '+ref);
    const h=lift?3.64:3.92;
    const fid=addFeat('m',{id:p.node,n:label,t:'train_station',h},p.at(d/2,0),h);
    const put=(m,g)=>LMK.put(m,g,fid);
    const block=(m,...dims)=>put(m,box(f,...dims));
    const silver=M.silver, dark=M.metal;
    block(M.stone,d/2,0,-.13,d,.39,w*2-.12);
    put(dark,foldedCap(f,.06,d-.12,w-.05,h-.05,.12));
    const count=lift?2:5;
    for(let i=0;i<=count;i++){
      const u=(d-.12)*i/count;
      put(silver,foldedCap(f,u,.12,w,h,.16));
      for(const side of [-1,1]) {
        block(silver,u+.06,side*(w-.21),.22,.12,h-.56,.17);
      }
    }
    for(const side of [-1,1]) {
      // Low stone parapet, recessed glazing and exposed steel reveals.
      const edge=side*(w-.23);
      block(M.stone,d/2,edge,.23,d-.22,.62,.29);
      block(M.glass,d/2,edge,.85,d-.22,h-1.42,.085);
      block(dark,d/2,edge,.84,d-.16,.065,.24);
      block(silver,d/2,edge,h-.74,d-.24,.07,.21);
    }
    block(dark,d-.16,0,.24,.15,h-.49,w*2-.56);
    // Silver return grille over the service end, away from the street.
    for(let i=0;i<9;i++) block(silver,d-.072,0,1.14+i*.212,.13,.069,w*2-.65);
    block(M.blue,.13,0,h-1.11,.18,.68,2*w-.53);
    const [lx,lz]=p.at(.034,lift?0:.88);
    put3DText(LMK,silver,lift?'LIFT':ref,lx,h-.97,lz,-p.tx,-p.tz,.38,.048,fid,.12,.018);
    if (lift) {
      // Split, level doors. No raised steps across either accessible spur.
      for(const side of [-1,1]) {
        block(silver,.16,side*.439,.26,.13,h-1.37,.85);
        block(M.glass,.085,side*.439,1.04,.024,1.03,.55);
      }
      block(dark,.16,0,.26,.11,h-1.37,.044);
      block(M.warm,.08,.974,1.19,.07,.23,.09);
      continue;
    }
    mountLogoOnFrame(ctx,f,.009,-.35,h-.77,1.57,.49,-Math.PI/2,M.logo,
      {label});
    // Daylit head of the stair only. It descends into its own dark well;
    // the continuity of the terrain and pedestrian graph is untouched.
    block(dark,d*.52,0,.26,d*.88,.032,2*w-.84);
    for(let i=0;i<5;i++){
      const rise=.19-.035*i;
      block(M.stone,.65+i*.36,0,.29,.35,rise,2*w-.92);
      block(silver,.5+i*.36,0,.29+rise,.052,.015,2*w-.94);
    }
    for(const v of [-w+.46,0,w-.46]){
      for(let i=0;i<3;i++) block(dark,.51+i*1.31,v,.28,.062,1.15-i*.23,.062);
      const [rx,rz]=f.P(1.88,v);
      const rail=new THREE.BoxGeometry(3.11,.076,.076);
      put(silver,rail.rotateZ(-.174).rotateY(f.ry).translate(rx,1.22,rz).toNonIndexed());
    }
    block(M.warm,1.88,0,h-.32,2.9,.045,.13);
    if (ref==='A') arrivalEdge(ctx,p,f,fid,M);
  }
}
