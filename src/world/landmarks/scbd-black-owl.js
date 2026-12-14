import * as THREE from 'three';
import { PLINTH_EMBED_Y as ground, strutBetween } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// Both rings face the same road bend but have separate entrances. Local +u is
// north along each elevation, +v is out toward the road. See research note.
function parcel(ctx, { fid, ring }, m) {
  const { edges, frame, box, ext } = ctx.LK;
  const faces = edges(ring).map(e => ({
    f: frame(...e.fr.P(e.l / 2, 0), e.fr.a + Math.PI), length: e.l,
  }));
  const front = faces.reduce((a,b) => a.f.v[0] > b.f.v[0] ? a : b);
  const put = (mat,g) => ctx.LMK.put(mat,g,fid);
  const block = (mat,f,...dims) => put(mat,box(f,...dims));
  const slab = (mat,outline,base,top) => put(mat,ext([outline],base,top));
  const f = front.f;
  const part = (mat,...dims) => block(mat,f,...dims);
  const sign = (text,mat,u,v,y,h,d,track=.1) => {
    const [x,z] = f.P(u,v);
    return put3DText(ctx.LMK,mat,text,x,y,z,...f.v,h,d,fid,track,.055);
  };
  const shrubs = [];
  function bed(u,v,w) {
    part(m.stone,u,v,ground,w,.64,1.08);
    part(m.soil,u,v,.48,w-.21,.05,.86);
    const count = Math.floor(w/.92);
    for (let i=0;i<count;i++) {
      const [x,z] = f.P(u+w*((i+.5)/count-.5),v);
      shrubs.push([x,.53,z,f.a+i*.61,.87,.64+.12*(i%2),.78,.19,.43,.18,'shrubPucuk']);
    }
  }
  return {faces,front,f,put,block,slab,part,sign,bed,shrubs};
}

// Sculpted relief: the operator's round B / O seal has a turned head, swept
// wing and tapered tail. No use of the unrelated pentagonal bitmap.
function owlRelief(p,m,u,y) {
  const {put,sign,f} = p;
  const [x,z] = f.P(u,0);
  const relief = (mat,shape,v,depth) => put(mat,new THREE.ExtrudeGeometry(shape,{
    depth,bevelEnabled:false,curveSegments:3,
  }).translate(0,0,v).rotateY(f.ry).translate(x,y,z));
  const ring = (mat,r,t,v,d) => {
    const shape = new THREE.Shape();
    shape.absarc(0,0,r,0,Math.PI*2,false);
    if(t<r) {
      const hole = new THREE.Path();
      hole.absarc(0,0,r-t,0,Math.PI*2,true);
      shape.holes.push(hole);
    }
    // More segments for the two broad curves than for the fine feather cuts.
    put(mat,new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,curveSegments:16})
      .translate(0,0,v).rotateY(f.ry).translate(x,y,z));
  };
  ring(m.black,2.69,2.69,.21,.27);
  ring(m.letter,2.58,.14,.46,.15);
  ring(m.white,2.27,2.27,.47,.09);
  ring(m.black,2.14,.11,.55,.075);
  const owl = new THREE.Shape();
  owl.moveTo(-.69,.43);
  owl.bezierCurveTo(-1.11,1.79,.24,2.05,.72,.84);
  owl.bezierCurveTo(1.24,.05,.52,-.85,.75,-2.22);
  owl.lineTo(.23,-1.45);
  owl.bezierCurveTo(-.64,-.86,-1.03,-.29,-.69,.43);
  relief(m.black,owl,.54,.16);
  const carve = points => relief(m.white,new THREE.Shape(points.map(([a,b])=>new THREE.Vector2(a,b))),.68,.05);
  carve([[-.72,.98],[-.51,1.29],[-.16,1.17],[.28,1.37],[.39,1.03],[-.14,.58]]);
  for(const dx of [-.42,.09]) {
    const eye=new THREE.Shape();
    eye.absarc(dx,1.02,.105,0,Math.PI*2,false);
    relief(m.black,eye,.71,.075);
  }
  carve([[-.7,-.07],[.45,.77],[.62,.64],[-.58,-.29]]);
  carve([[-.46,-.49],[.64,.31],[.55,.03],[-.28,-.64]]);
  carve([[-.09,-.82],[.52,-.43],[.49,-.63],[.06,-.95]]);
  for(const s of [-1,1]) sign(s<0?'B':'O',m.black,u+s*1.44,.56,y-.28,.58,.09);
}

export function buildBlackOwl(ctx,host,m,props) {
  const {ring,fid} = host;
  const {safeInset,hollowParapet,safeRoofBox,frame,cyl} = ctx.LK;
  const p = parcel(ctx,host,m);
  const {put,part,block,slab,faces,front,f,sign,bed,shrubs} = p;
  // This bar's rear edge sits just half a metre off a one-way service road.
  // Keep the plinth inside the footprint and return the screens inward.
  const base=.28, roof=14.65, door=front.length*.065;
  slab(m.stone,ring,ground,base);
  slab(m.glass,safeInset(ring,.84),base,4.98);
  slab(m.charcoal,safeInset(ring,.58),4.96,13.82);
  slab(m.black,ring,13.80,roof);
  put(m.black,hollowParapet(ring,roof,15.78,0,.39));
  put(m.charcoal,hollowParapet(ring,15.78,15.93,.055,.51));
  for(const side of faces) {
    const {f:wall,length:w} = side;
    const count = Math.round(w/(side===front?1.18:1.86));
    // No full-wall emissive sheet. Window reflections read between the fins.
    block(m.black,wall,0,-.38,4.67,w-.36,.4,.93);
    for(let i=0;i<count;i++) {
      const u=w*((i+.5)/count-.5);
      if(side===front && Math.abs(u-door)<5.4) continue;
      const depth = i%4===0 ? 1.15 : .97;
      block(m.black,wall,u,-.32,base,.27,13.54,depth);
      if(side===front && i%4===0) block(m.silver,wall,u,.26,.55,.07,4.04,.055);
    }
  }
  // The old canopy went through the mosque. Move into the open splay of
  // the bend; both the door and the approach stay north of that pinch.
  const c=door, aw=10.6;
  part(m.black,c,-.13,4.82,aw,9.09,.94);
  for(let i=-4;i<=4;i++) part(m.charcoal,c+i*1.12,.345,5.15,.074,8.55,.064);
  owlRelief(p,m,c,9.78);
  const name=c+14.78;
  for(const y of [7.43,8.57]) part(m.black,name,.29,y,15.5,.125,.28);
  sign(m.name,m.gold,name,.43,7.08,1.93,.21,.11);

  const shade=[[-5.4,-.61],[5.4,-.61],[5.4,4.96],[4.3,6.01],[-4.3,6.01],[-5.4,4.96]].map(([u,v])=>f.P(c+u,v));
  slab(m.black,shade,4.26,4.94);
  slab(m.white,safeInset(shade,.24),4.12,4.26);
  part(m.letter,c,2.73,4.08,4.64,.05,5.92);
  part(m.stone,c,3.11,ground,11.2,base-ground,6.22);
  // A graded walk rather than an isolated floating doorstep.
  const walk=[f.P3(c-2.65,6.22,base), f.P3(c+2.65,6.22,base), f.P3(c+2.65,10.82,.075), f.P3(c-2.65,10.82,.075)];
  put(m.stone,ctx.LK.tris(ctx.LK.quad(...walk)));
  for(const s of [-1,1]) {
    put(m.black,cyl(...f.P(c+s*4.2,5.16),base,3.98,.125,.125,9));
    part(m.black,c+s*2.24,-.41,base,.26,4.07,1.01);
    part(m.silver,c+s*.16,-.735,1.1,.062,.93,.23);
    part(m.black,c+s*1.1,-.76,3.65,2.2,.42,.19);
    // Venue gallery: alternating terracotta baffles either side of a
    // white-lit walk. Group the courses rather than emitting every brick.
    for(let j=0;j<5;j++) part(m.black,c+s*3.26,j*1.08+.24,base,.12,3.91,.115);
    for(let j=0;j<10;j++) part(m.brick,c+s*3.26,2.32+(j%2)*.16,.49+j*.36,.48,.175,4.78);
    part(m.light,c+s*2.98,2.43,.285,.096,.052,4.87);
    for(const v of [.43,2.35,4.3]) part(m.black,c+s*2.67,v,base,.075,1.04,.075);
    part(m.black,c+s*2.67,2.37,1.28,.095,.08,3.96);
    bed(c+s*7.85,1.59,4.42);
  }
  bed(-18.4,1.68,7.25);
  bed(23.98,1.56,7.9);
  submitScbdPlanting(ctx,'scbd-owl-arrival',shrubs);

  // Preserve the existing rooftop plant, with a roof-wide seam pattern.
  // No evidence for the former cyan skylight above the LED hall.
  const rb = safeRoofBox(ring,{ margin:1.8,maxW:44,maxD:56 });
  if (!rb || rb.pw<12 || rb.pd<10) return;
  const rf=frame(rb.cx,rb.cz,rb.ang);
  const w=Math.min(rb.pw*.69,17), d=Math.min(8.4,rb.pd*.36), dv=rb.pd*.21;
  for(let u=-rb.pw*.47;u<=rb.pw*.47;u+=2.65) {
    const seam = (a,b) => block(m.charcoal,rf,u,(a+b)/2,roof,.12,.105,b-a);
    if(Math.abs(u)<w/2+.4) {
      seam(-rb.pd/2,dv-d/2-.18);
      seam(dv+d/2+.18,rb.pd/2);
    } else seam(-rb.pd/2,rb.pd/2);
  }
  props.putRoofMepYard(...rf.P(0,dv),rb.ang,roof,w,d,{screenMat:m.black,screenH:1.9,fid});
}

export function buildNurulIslam(ctx,host,m) {
  const {ring,cx,cz} = host;
  const {cyl,polyLimasan,safeInset} = ctx.LK;
  const {put,slab,part,block,faces,front,f,sign,bed,shrubs} = parcel(ctx,host,m);
  // Keep the existing tajug silhouette; do not push the northeast eave
  // 1.2 m across the tapering service lane. The entry faces the market end.
  const wall=safeInset(ring,.38), base=.3;
  slab(m.stone,ring,ground,base);
  slab(m.glass,safeInset(ring,1.02),base,6.25);
  slab(m.travertine,wall,6.24,7.4);
  const u=-front.length*.26;
  for(const side of faces) {
    const n=Math.round(side.length/3.53);
    for(let i=0;i<n;i++) {
      const a=side.length*((i+.5)/n-.5);
      if(side===front&&Math.abs(a-u)<2.1) continue;
      block(m.travertine,side.f,a,-.49,base,.52,5.96,1.1);
    }
    block(m.travertine,side.f,0,-.59,4.14,side.length-.96,.36,.85);
  }
  put(m.tile,polyLimasan(ring,7.4,4.4,.16,5.2,4));
  const upper=safeInset(ring,6.06);
  slab(m.travertine,upper,11.79,12.6);
  put(m.tile,polyLimasan(upper,12.6,3.8,.46,5.3,4));
  put(m.gold,cyl(cx,cz,16.37,2.32,.24,.04,8));
  const [mx,mz]=f.P(10.45,-3.35);
  put(m.travertine,cyl(mx,mz,ground,18.2,1.22,.94,8));
  put(m.white,cyl(mx,mz,14.5,.65,1.55,1.48,8));
  put(m.silver,new THREE.SphereGeometry(1.06,14,8,0,Math.PI*2,0,Math.PI*.55).scale(1,1.15,1).translate(mx,18.1,mz));
  put(m.gold,cyl(mx,mz,19.3,1.8,.10,.03,6));
  // Covered public approach + suspended pale sign, rather than a detached
  // ceremonial gate and an entire forecourt on top of Pasar Tulodong Atas.
  part(m.stone,u,1.97,ground,5.56,base-ground,3.94);
  part(m.stone,u,4.27,ground,5.56,.31,.66);
  part(m.silver,u,1.9,3.79,5.36,.17,5.04);
  for(const s of [-1,1]) {
    part(m.green,u+s*2.43,2.05,3.52,.17,.28,4.68);
    for(const v of [.18,3.91]) {
      part(m.green,u+s*2.43,v,base,.17,3.28,.17);
      put(m.green,strutBetween(f.P3(u+s*2.43,v,2.85),f.P3(u+s*1.82,v,3.62),.085,.085));
    }
    part(m.green,u+s*.16,3.94,3.25,.05,.55,.055);
    part(m.green,u+s*1.18,-.47,base,.15,3.89,1.2);
  }
  part(m.white,u,3.94,2.5,4.5,.84,.14);
  sign(m.label,m.green,u,4.01,2.74,.277,.065,.07);
  bed(u+5.24,1.12,3.27);
  submitScbdPlanting(ctx,'scbd-nurul-pasar',shrubs);
}
