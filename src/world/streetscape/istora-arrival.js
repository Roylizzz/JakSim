import * as THREE from 'three';
import { measure3DText, put3DText } from '../landmarks/text-3d.js';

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

// The photographed white mark is the symbol only, not the full-width MRT
// Jakarta wordmark. Trace the twin loops of public/logos/mrt-jakarta.png
// in a 400 x 240 face, Y up; a single white relief shares the rib batch.
function operatorMark() {
  const a=new THREE.Shape();
  a.moveTo(0,8).lineTo(54,190);
  a.bezierCurveTo(72,252,194,252,175,189);
  a.lineTo(135,49).bezierCurveTo(131,35,151,35,156,49);
  a.lineTo(198,190).bezierCurveTo(216,252,337,252,319,189);
  a.lineTo(292,93).lineTo(242,93).lineTo(272,192);
  a.bezierCurveTo(276,206,255,206,251,192);
  a.lineTo(209,47).bezierCurveTo(191,-13,67,-13,86,47);
  a.lineTo(127,192).bezierCurveTo(131,206,110,206,106,192);
  a.lineTo(50,8).closePath();
  const b=new THREE.Shape();
  b.moveTo(353,232).lineTo(400,232).lineTo(346,48);
  b.bezierCurveTo(328,-13,206,-13,225,48);
  b.lineTo(234,80).lineTo(284,80).lineTo(275,49);
  b.bezierCurveTo(271,35,292,35,296,49);
  b.lineTo(353,232).closePath();
  return new THREE.ExtrudeGeometry([a,b],{depth:.033,bevelEnabled:false,curveSegments:5})
    .translate(-200,-120,0).scale(.00091,.00091,1);
}

// Local +V is the viewer's RIGHT when arriving via the walking spur.
// Keep the entire assembly behind U=0, above the headroom envelope.
// Photo order: entrance key / line badge + name / operator. The badge
// uses the route map's M over 09, not an extra portal numbered 109.
function stairHeader(ctx,p,f,fid,M,h,station) {
  const {LMK,box}=ctx, y=h-.64, span=p.hw-.31;
  const block=(mat,...dims)=>LMK.put(mat,box(f,...dims),fid);
  const relief=(mat,g,v,u)=>{
    const [x,z]=p.at(u,v);
    LMK.put(mat,g.rotateY(f.ry-Math.PI/2).translate(x,y,z),fid);
  };
  const text=(mat,str,u,v,dY,size)=>{
    const [x,z]=p.at(u,v);
    put3DText(LMK,mat,str,x,y+dY,z,-p.tx,-p.tz,size,.024,fid,.065,.012);
  };
  // Recessed face below the canopy. Integral steel end
  // shoes meet the eave; the small shutter bars sit behind the sign.
  block(M.metal,.30,0,y-.21,.19,.42,2*span);
  for(const side of [-1,1]){
    block(M.silver,.32,side*(span-.055),y+.19,.14,.34,.105);
    block(M.metal,.43,side*(span-.04),y-.43,.09,.47,.08);
  }
  for(let i=0;i<3;i++) block(M.silver,.43,0,y-.26-i*.069,.045,.024,2*span-.09);

  const key=span-.30;
  const tile=new THREE.Shape();
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    tile.absarc((i===0||i===3) ? .087 : -.087,i<2 ? .087 : -.087,.047,a,a+Math.PI/2);
  }
  tile.closePath();
  relief(M.warm,new THREE.ExtrudeGeometry(tile,{depth:.037,bevelEnabled:false,curveSegments:2}),-key,.214);
  text(M.metal,p.ref,.177,-key,-.077,.154);
  // Longer station names shrink to the span between key and operator mark.
  const name=station.name, fit=2*(key-.36);
  const size=Math.min(.171,.171*fit/measure3DText(name,.171,.065));
  const badge=-(measure3DText(name,size,.065)+.054)/2;
  relief(M.red,new THREE.CylinderGeometry(.135,.135,.037,16).rotateX(Math.PI/2),badge,.1955);
  text(M.silver,'M',.177,badge,.012,.077);
  text(M.silver,station.code,.177,badge,-.082,.078);
  text(M.silver,name,.205,.162,-.08,size);
  relief(M.silver,operatorMark(),key,.214);
}

// The straight public stair headers lean over recessed glass, as in
// the IDX-side photograph. Only the leading edge rakes back; the top,
// existing footprint and OSM threshold stay fixed. Lifts remain plumb.
function rakeFront(g,p,h) {
  const a=g.attributes.position;
  for(let i=0;i<a.count;i++){
    const x=a.getX(i), z=a.getZ(i);
    if((x-p.x)*p.tx+(z-p.z)*p.tz>.18) continue;
    const du=.75*(h-.34-a.getY(i))/(h-.56);
    a.setXYZ(i,x+p.tx*du,a.getY(i),z+p.tz*du);
  }
  g.computeVertexNormals();
  return g;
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

export const ISTORA_STATION={name:'Istora Mandiri',code:'09',arrival:true};

export function placeIstora(ctx,plan,M) {
  placeMrtPortals(ctx,plan.active,M,ISTORA_STATION);
}

// Shared MRT Jakarta stair head and lift kiosk. `portals` carry a mapped
// threshold (x,z), unit heading (tx,tz), depth, half-width, ref and node.
export function placeMrtPortals(ctx,portals,M,station) {
  const {LMK,LK,addFeat,box}=ctx;
  for(const p of portals){
    const f=LK.frame(p.x,p.z,p.angle);
    const {depth:d,hw:w,lift,ref}=p;
    const lift2=lift && ref.length===2;
    const label='MRT '+station.name+' · '+(lift?(lift2?'Lift '+ref[0]+'–'+ref[1]:'Lift'):'Pintu '+ref);
    const h=lift?3.64:3.92;
    const fid=addFeat('m',{id:p.node,n:label,t:'train_station',h},p.at(d/2,0),h);
    const put=(m,g)=>LMK.put(m,g,fid);
    const block=(m,...dims)=>put(m,box(f,...dims));
    const silver=M.silver, dark=M.metal;
    const sidePanel=(m,...dims)=>{
      const g=box(f,...dims);
      put(m,lift ? g : rakeFront(g,p,h));
    };
    block(M.stone,d/2,0,-.13,d,.39,w*2-.12);
    put(dark,foldedCap(f,.06,d-.12,w-.05,h-.05,.12));
    const count=lift?2:5;
    for(let i=0;i<=count;i++){
      const u=(d-.12)*i/count;
      put(silver,foldedCap(f,u,.12,w,h,.16));
      for(const side of [-1,1]) {
        (i===0 ? sidePanel : block)(silver,u+.06,side*(w-.21),.22,.12,h-.56,.17);
      }
    }
    for(const side of [-1,1]) {
      // Low stone parapet, recessed glazing and exposed steel reveals.
      const edge=side*(w-.23);
      block(M.stone,d/2,edge,.23,d-.22,.62,.29);
      sidePanel(M.glass,d/2,edge,.85,d-.22,h-1.42,.085);
      block(dark,d/2,edge,.84,d-.16,.065,.24);
      sidePanel(silver,d/2,edge,h-.74,d-.24,.07,.21);
    }
    block(dark,d-.16,0,.24,.15,h-.49,w*2-.56);
    // Silver return grille over the service end, away from the street.
    for(let i=0;i<9;i++) block(silver,d-.072,0,1.14+i*.212,.13,.069,w*2-.65);
    if (lift) {
      block(M.blue,.13,0,h-1.11,.18,.68,2*w-.53);
      const [lx,lz]=p.at(.034,0);
      put3DText(LMK,silver,'LIFT',lx,h-.97,lz,-p.tx,-p.tz,.38,.048,fid,.12,.018);
      // Split, level doors. No raised steps across either accessible spur.
      for(const side of [-1,1]) {
        block(silver,.16,side*.439,.26,.13,h-1.37,.85);
        block(M.glass,.085,side*.439,1.04,.024,1.03,.55);
      }
      block(dark,.16,0,.26,.11,h-1.37,.044);
      block(M.warm,.08,.974,1.19,.07,.23,.09);
      continue;
    }
    stairHeader(ctx,p,f,fid,M,h,station);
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
    if (station.arrival && ref==='A') arrivalEdge(ctx,p,f,fid,M);
  }
}
