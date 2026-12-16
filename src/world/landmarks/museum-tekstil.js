import * as THREE from 'three';
import { computeWallAlignedOBB, pointInRing } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { put3DText } from './text-3d.js';

// Public exteriors: Defri Ngo, 19 Apr 2026 (Parboaboa); land-use/adjacency:
// Museum operator and 2021 archive diagram (UNIKOM, fig. 2.31). The detached
// east gallery ring is a map/aerial/photo match, not an official footprint.
export const TEXTILE_ID = 'w121706048';
export const BATIK_GALLERY_ID = 'w495332761';
export const TEXTILE_DRIVE = 'w557190458';

export function textileFrame(LK, ring) {
  const o=computeWallAlignedOBB(ring);
  let a=o.a;
  if(Math.abs(Math.sin(a))<.7) a+=Math.PI/2;
  if(Math.sin(a)<0) a+=Math.PI;
  return LK.frame(o.boxCx,o.boxCz,a); // +u south (public front), +v west
}

function kit(ctx,fid,f,m) {
  const {LK,LMK}=ctx, {ext,cyl,box,hip}=LK;
  const put=(mat,g)=>LMK.put(mat,g,fid,{keepMacro:true});
  const part=(mat,u,v,y,l,h,w)=>put(mat,box(f,u,v,y,l,h,w));
  const cap=(u0,u1,v0,v1,y0,y1)=>put(m.tile,hip(f,u0,u1,v0,v1,y0,y1));
  const polygon=(mat,P,y0,y1)=>put(mat,ext([P.map(([u,v])=>f.P(u,v))],y0,y1));
  function relief(shape,mat,u,v,y,depth=0.12,side=0) {
    const n=side ? f.v.map(a=>a*side) : f.u;
    const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(n[1],0,-n[0]),
      new THREE.Vector3(0,1,0),new THREE.Vector3(n[0],0,n[1]));
    const [x,z]=f.P(u,v);
    put(mat,new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:6}).applyMatrix4(basis).translate(x,y,z));
  }
  function arch(u,v,y,w,h,side=0){
    const shape=(aw,ah)=>{
      const sh=new THREE.Shape(), r=aw/2;
      sh.moveTo(-r,0);sh.lineTo(r,0);sh.lineTo(r,ah-r);
      sh.quadraticCurveTo(r,ah,.0,ah); sh.quadraticCurveTo(-r,ah,-r,ah-r);sh.closePath();
      return sh;
    };
    relief(shape(w,h),m.lime,u,v,y,.096,side);
    relief(shape(w-.24,h-.22),m.dark,u+(side?0:.10),v+(side?.10*side:0),y+.11,.03,side);
    if(!side) for(const d of [-.22,.22])part(m.teal,u+.145,v+d*w,y+.19,.046,h-.37,.042);
    else for(const d of [-.22,.22])part(m.teal,u+d*w,v+.145*side,y+.19,.042,h-.37,.046);
    for(const d of [.29,.52,.72]) {
      if(!side)part(m.teal,u+.146,v,y+h*d,.042,.047,w-.3);
      else part(m.teal,u,v+.146*side,y+h*d,w-.30,.047,.042);
    }
  }
  function sign(text,u,v,y,h){
    const [x,z]=f.P(u,v);
    put3DText(LMK,m.dark,text,x,y,z,...f.u,h,.079,fid,.07,.032);
  }
  const col=(u,v,y,capY,r)=>{
    put(m.lime,cyl(...f.P(u,v),y,.36,r*1.34,r*1.14,10));
    put(m.white,cyl(...f.P(u,v),y+.36,capY-y-.62,r,r*.84,12));
    part(m.lime,u,v,capY-.26,r*2.52,.26,r*2.52);
  };
  return {put,part,cap,polygon,relief,arch,sign,col};
}

export function buildTextileMuseum(ctx,{fid,ring},m) {
  const f=textileFrame(ctx.LK,ring), k=kit(ctx,fid,f,m);
  const {put,part,cap,relief,arch,sign,col}=k, {ext,safeInset}=ctx.LK;
  const facade=19.0, base=.85;
  put(m.stone,ext([safeInset(ring,.22)],-.09,.28));
  // Body behind a usable porch, not a solid block painted to look open.
  part(m.white,-2.35,-.22,.28,42.6,4.99,20.2);
  for(const s of [-1,1]){
    part(m.white,18.57,s*9.82,.28,9.66,5.92,5.93);
    part(m.lime,18.60,s*9.82,5.82,9.88,.38,6.12);
    part(m.white,18.61,s*9.82,6.22,9.96,.19,6.16);
    cap(13.60,23.7,s>0?6.81:-12.88,s>0?12.88:-6.81,6.41,7.5);
    arch(23.405,s*9.78,1.30,2.78,3.45);
    for(const u of [-16,-9,-2,5,12]) arch(u,-.22+s*10.101,1.42,2.42,3.10,s);
    for(const dv of [s*7.15,s*12.50]) {
      put(m.white,ctx.LK.cyl(...f.P(23.44,dv),6.42,.46,.20,.14,8));
      put(m.white,ctx.LK.cyl(...f.P(23.44,dv),6.86,.25,.14,.025,8));
    }
  }
  part(m.lime,-2.35,-.22,5.24,42.62,.31,20.42);
  cap(-23.78,19.06,-10.75,10.37,5.53,9.62);
  // Lower crossing roof volume and modest rear monitor legible from above.
  cap(10.63,18.89,-10.72,10.36,5.90,7.98);
  part(m.lime,-17.3,-.25,8.83,5.3,.51,2.84);
  cap(-20.05,-14.55,-1.74,1.24,9.34,9.98);

  // Marble stair, tall doors set behind a broad shaded veranda.
  part(m.white,21.1,0,.06,4.56,.79,19.04);
  for(let i=0;i<5;i++)part(m.lime,23.4+(4-i)*.38,0,.06,.40,(i+1)*.158,16.4);
  for(const v of [-5.63,0,5.63]) {
    part(m.dark,facade+.046,v,base,.079,2.97,v?2.54:3.26);
    for(const d of [-.91,.91])part(m.teal,facade+.12,v+d,base,.059,2.97,.145);
    for(const h of [1.71,2.75,3.36])part(m.teal,facade+.123,v,h,.048,.07,v?2.2:2.78);
  }
  for(const v of [-6.12,-2.06,2.06,6.12]) {
    col(23.05,v,base,4.45,.198);
    // Outer bracket silhouette follows the original thin cast iron trim.
    const b=new THREE.Shape().moveTo(0,0).lineTo(.56,0).quadraticCurveTo(.20,-.08,0,-.65).closePath();
    relief(b,m.lime,23.00,v-.18,4.26,.105);
  }
  const {tris,quad}=ctx.LK;
  put(m.grey,tris(quad(f.P3(18.82,-8.25,4.92),f.P3(23.95,-8.25,4.52),
    f.P3(23.95,8.25,4.52),f.P3(18.82,8.25,4.92)),true));
  part(m.lime,23.91,0,4.31,.24,.24,16.57);
  // Scalloped fringe, shadowed under the thin veranda, not a flat texture.
  const fret=new THREE.Shape();
  fret.moveTo(-8.26,.22);fret.lineTo(8.26,.22);
  for(let i=0;i<55;i++){const s=8.26-i*(16.52/55);fret.lineTo(s-.15,0);fret.lineTo(s-.30,.16);}
  fret.closePath();
  relief(fret,m.lime,24.02,0,4.13,.052);
  // Central stone name panel and little pediment are in front of roof face.
  const pd=new THREE.Shape().moveTo(-4.95,0).lineTo(4.95,0).lineTo(4.95,.15).lineTo(0,1.03).lineTo(-4.95,.15).closePath();
  relief(pd,m.white,19.10,0,5.54,.29);
  sign('MUSEUM TEKSTIL',19.42,0,5.69,.64);
  exteriorGarden(ctx,fid,f,m,k);
  if(ctx.FT?.[fid]) Object.assign(ctx.FT[fid],{top:9.98,hTxt:'±10 m · 1 lantai',hSrc:'Serambi, atap, pilar dan taman depan direkonstruksi dari dokumentasi eksterior April 2026; dimensi detail diperkirakan.'});
}

function exteriorGarden(ctx,fid,f,m,k) {
  const raw=ctx.REC.r.find(q=>q.id===TEXTILE_DRIVE);
  if(!raw) return;
  const loop=ctx.orient([ctx.pts2(raw.p)])[0];
  const inn=ctx.LK.safeInset(loop,raw.w/2+.90);
  if(!inn || inn.length<3) return;
  const {put,part}=k;
  put(m.lawn,ctx.LK.ext([inn],.01,.12));
  // Slightly raised stone garden paths interleave two halves; remain inside
  // the vehicle loop and do not discard either OSM street connection.
  const inIsland=(u,v,w=0,d=0)=>[-1,1].every(s=>[-1,1].every(t=>pointInRing(...f.P(u+s*w/2,v+t*d/2),inn)));
  for(let u=30.2;u<65;u+=1.17) {
    if(inIsland(u,0,1.17,1.55)) {
      part(m.stone,u,0,.12,1.15,.057,1.55);
      for(const s of [-1,1])part(m.lime,u,1.575*.5*s,.12,1.15,.11,.09);
    }
  }
  for(const u of [36.1,49.2,58.6])for(let v=-16;v<=16;v+=.94) {
    if(Math.abs(v)<1.2 || !inIsland(u,v,1.34,.94))continue;
    part(m.stone,u,v,.12,1.34,.056,.926);
  }

  const garden=[[-5.7,42.9], [5.6,43.3], [-5.8,54.4], [5.9,53.8]];
  const shrubs=[];
  for(const [v,u] of garden) {
    if(!inIsland(u,v,3.2,3.2))continue;
    const pt=f.P(u,v);
    const x=pt[0],z=pt[1],r=1.63;
    put(m.stone,ctx.LK.cyl(x,z,.10,.205,r,r,16));
    put(m.lawn,ctx.LK.cyl(x,z,.285,.051,r-.11,r-.15,16));
    for (let i=0;i<7;i++){
      const a=i/7*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a);
      shrubs.push([x+dx*.89,.331,z+dz*.89,a,.78,.53,.72,.26,.44,.10,i%2?'shrubGrass':'shrubPucuk']);
    }
  }
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('textile-forecourt',shrubs);
  else((globalThis.window??globalThis).__EXTRA_SHRUBS??=[]).push(...shrubs);

  // Planter and signage set away from the central path. The visitor
  // forecourt is not the location of the rear workshop pendopo.
  if(inIsland(32.6,3.2,1.65,.99)) {
    part(m.stone,32.6,3.2,.12,1.62,.85,.91);
    part(m.dark,33.43,3.2,.61,.06,.37,.72);
  }
  for(const [u,v,sp,scale] of [[43.25,7.4,'palem',.82],[51.3,-7.1,'palem',.81],[62,6.4,'ketapang_tier',.71]]) {
    if(!inIsland(u,v,1.5,1.5))continue;
    (ctx.state.EXTRA_TREES??=[]).push([...f.P(u,v),sp,scale,.75,2,.13]);
  }
  const [x,z]=f.P(43.8,0);
  registerParcelExclusion(ctx,x,z,14.2,14.4,f.a,'textile-museum public arrival');
}

export function buildBatikGallery(ctx,{fid,ring},m) {
  const f=textileFrame(ctx.LK,ring), {part,put,relief,sign,arch,col}=kit(ctx,fid,f,m);
  const {box,ext,safeInset}=ctx.LK;
  const hatch=(u,v,w)=>{part(m.teal,u,v,.94,.061,2.46,w);for(const d of [-.30,0,.30])part(m.dark,u+.042,v+w*d,1.05,.042,2.23,.042);};
  put(m.stone,ext([safeInset(ring,.18)],-.06,.55));
  part(m.lime,-2.89,0,.55,15.00,3.21,7.94);
  const dr=5.14;
  part(m.lime,7.16,-.96,.55,4.85,3.27,6.0);
  part(m.lime,7.6,2.17,.55,5.42,3.22,1.60);
  // Long terracotta gable with tiny projecting local hip above corner bay.
  const {tris,quad}=ctx.LK;
  const in3=(u,v,y)=>f.P3(u,v,y);
  for(const s of [-1,1])put(m.tile,tris(quad(in3(-10.56,s*4.16,3.88),
    in3(10.07,s*4.16,3.88),in3(10.07,0,6.68),in3(-10.56,0,6.68)),true));
  const gable=new THREE.Shape().moveTo(-4.15,0).lineTo(4.15,0).lineTo(0,2.79).closePath();
  relief(gable,m.lime,10.04,0,3.88,.073);
  for(let v=-3.6;v<=3.6;v+=.43)part(m.white,10.11,v,6.62-Math.abs(v)*.67-.37,.11,.37,.055);
  put(m.tile,ctx.LK.hip(f,7.33,10.38,-3.80,-.57,3.36,4.30));
  hatch(9.60,-2.14,1.97);
  hatch(dr,1.15,1.1);
  hatch(dr,3.12,.9);
  part(m.dark,dr,.41,.55,.062,2.60,1.58);
  part(m.lime,8.22,1.72,.55,3.99,.135,4.05);
  for(const v of [0.02,3.55])col(9.74,v,.685,3.49,.11);
  put(m.white,box(f,8.13,1.75,3.50,4.02,.14,4.11));
  for(let j=0;j<4;j++)part(m.white,10.1+j*.19,1.73,.06,.192,.52-j*.12,2.54);
  for(const v of [.52,2.95])for(let j=0;j<8;j++){
    const a=j/7;
    part(m.white,9.02+1.86*a,v,.7-.45*a,.13,.57,.13);
  }
  for(const s of [-1,1])for(const u of [-8,-4.9,-1.7,1.45,4.42])arch(u,s*4.0,1.06,1.21,1.99,s);
  part(m.white,9.68,-2.45,.71,.075,.41,2.26);
  sign('GALERI BATIK',9.75,-2.45,.792,.248);
  if(ctx.FT?.[fid])Object.assign(ctx.FT[fid],{top:6.68,hTxt:'±7 m · 1 lantai',hSrc:'Atap pelana terakota dan bay depan berkrepyak dari foto April 2026; pencocokan tapak dari citra dan denah kawasan.'});
}
