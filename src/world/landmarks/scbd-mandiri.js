import * as THREE from 'three';
import { computeWallAlignedOBB, PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { put3DText } from './text-3d.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// Sudirman Kav. 54–55, NOT Plaza Mandiri on Gatot Subroto.
// https://www.dutaanggadarealty.com/index.php/home/showproject/8
// https://setiapgedung.id/2020/10/menara-mandiri.html
// Sources and limits of the reconstruction: docs/research/scbd-mandiri.md.
// u toward IDX; +v away from Sudirman. Use the actual wall basis on each
// separate host: canonical rings can start on another vertex or run backwards.
function axes(ctx,ring) {
  const b=computeWallAlignedOBB(ring);
  return ctx.LK.frame(b.boxCx,b.boxCz,b.a);
}

// Three crests, one continuous relief. Local +z faces the viewer and the
// return embeds in the glass, not in a floating opaque brand board.
function wave(f,scale,x,y,v) {
  const path=new THREE.Shape();
  path.moveTo(-.47,.11);
  for(let i=0;i<3;i++){
    const a=i*.96-.47;
    path.bezierCurveTo(a+.46,.44,a+.56,.44,a+.96,.11);
  }
  path.lineTo(2.21,-.06);
  for(let i=2;i>=0;i--){
    const a=i*.96-.67;
    path.bezierCurveTo(a+.56,.25,a+.46,.25,a,-.06);
  }
  path.closePath();
  return new THREE.ExtrudeGeometry(path,{depth:.12,bevelEnabled:false,curveSegments:5})
    .scale(scale,scale,scale).rotateY(f.ry).translate(...f.P3(x,v-.035,y));
}

function wordmark(ctx,m,f,fid,y,v,h,secondary=false) {
  const [x,z]=f.P(0,v);
  put3DText(ctx.LMK,m.white,'mandiri',x,y,z,...f.v,h,h*.117,fid,.046,.08);
  ctx.LMK.put(m.gold,wave(f,h,0,y+h*1.14,v),fid);
  if(secondary)put3DText(ctx.LMK,m.white,'sekuritas',x,y-h*.67,z,...f.v,h*.58,h*.08,fid,.052,.07);
}

export function mandiriTower(ctx,{fid,ring},m,second) {
  const {frame,box,ext,safeInset,hollowParapet}=ctx.LK;
  const f=axes(ctx,ring),put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const at=(mat,...args)=>put(mat,box(f,...args));
  const lobby=11.4,shoulder=110.2; // 3-storey lobby + 26 courses at 3.8 m
  const half=20.64, bay=10.65;
  put(m.stone,ext([safeInset(ring,.12)],PLINTH_EMBED_Y,.26));
  put(m.glass,ext([safeInset(ring,1.72)],.26,lobby));
  // Each wing has stone spandrels and smoky glass. The central glazed
  // curtain sits behind the wings, with a much finer silver ladder.
  at(m.glass,0,0,lobby,39.4,shoulder-lobby,39.4);
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const x=sx*(half+bay)/2,z=sz*(half+bay)/2;
    const w=half-bay;
    at(m.smoke,x,z,lobby,w-.96,shoulder-lobby-.3,w-.96);
    at(m.granite,sx*(half-.48),sz*(half-.48),.26,.88,shoulder-.29,.88);
    for(let i=0;i<=26;i++){
      const y=lobby+3.8*i;
      at(m.granite,x,z,y-.89,w,1.11,w);
    }
  }
  for(let side=0;side<4;side++){
    const face=frame(f.cx,f.cz,f.a+Math.PI/2*side);
    const B=(mat,...args)=>put(mat,box(face,...args));
    for(const u of [-15.8,-10.58,-5.35,5.35,10.58,15.8]){
      B(m.granite,u,19.72,.26,.63,lobby-.26,1.45);
    }
    for(const y of [3.87,7.66,11.26])B(m.granite,0,19.65,y,39.84,.35,1.3);
    for(const s of [-1,1]){
      B(m.metal,s*10.32,19.96,lobby,.68,shoulder-lobby,.93);
      B(m.metal,s*14.81,20.19,lobby,.19,shoulder-lobby,.17);
    }
    const signed=side===1 || side===2 || (second&&side===3);
    for(let i=-3;i<=3;i++){
      B(m.metal,i*2.57,19.85,lobby,.19,(signed?90.5:98.66),.48);
    }
    for(let k=0;k<=(signed?23:25);k++) {
      B(m.metal,0,19.91,lobby+3.8*k,20.6,.31,.59);
    }
    if(signed){
      const subsidiary=second&&side===1;
      wordmark(ctx,m,face,fid,subsidiary?105.02:103.58,19.71,3.39,subsidiary);
    }
  }
  // Four octagonal glazed setbacks occupy the last 13.8 m, not an
  // equipment cage on top of a 124 m glass box. Shallow luminous eaves
  // use the shared channel material for the blue night-light outline.
  const octagon=r=>Array.from({length:8},(_,i)=>{
    const a=(i+.5)*Math.PI/4, t=r/Math.cos(Math.PI/8);
    return f.P(t*Math.cos(a),t*Math.sin(a));
  });
  for(let i=0;i<4;i++){
    const y=shoulder+i*3.45,r=19.36-i*2.02;
    const plate=octagon(r);
    put(m.glass,ext([plate],y-.035,y+3.10));
    put(m.metal,ext([octagon(r+.33)],y+2.87,y+3.45));
    put(m.light,ext([octagon(r+.37)],y+3.03,y+3.20));
    for(const e of ctx.LK.edges(plate,5)){
      for(const t of [.25,.50,.75])put(m.metal,box(e.fr,e.l*t,-.025,y,.13,2.92,.18));
    }
  }
  const top=octagon(13.05);
  put(m.roof,ext([top],123.98,124.13));
  put(m.metal,hollowParapet(top,124.06,124.67,0,.27));
  // Screened core, low within crown; equipment placement is not surveyed.
  at(m.stone,0,0,124.12,10.8,.49,7.8);
  for(const v of [-1.65,1.65])at(m.roof,0,v,124.60,9.5,.17,2.7);
  for(let i=-3;i<=3;i++)at(m.metal,i*1.41,0,124.72,.19,.16,6.9);
}

// w656621435: the protruding short bay of the lobby is the datable
// threshold in both atlases. Use its centre as the compound origin.
function arrivalFrame(ctx,ring) {
  const f=axes(ctx,ring);
  const e=ctx.LK.edges(ring,10).find(e=>{
    const [x,z]=e.fr.P(e.l/2,0);
    return e.l<18 && (x-f.cx)*f.v[0]+(z-f.cz)*f.v[1]<-9.8;
  });
  if(!e)return null;
  return ctx.LK.frame(...e.fr.P(e.l/2,0),f.a);
}

export function mandiriLobby(ctx,{fid,ring},m) {
  const {frame,box,ext,safeInset,hollowParapet,cyl}=ctx.LK;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const f=arrivalFrame(ctx,ring);
  if(!f)return;
  const B=(mat,...args)=>put(mat,box(f,...args));
  const beds=[];
  // The receiving hall behind the portico is a double-height light box,
  // not a solid foundation filling the turning circle.
  // The fillet of w1057559122 clips the east corner of the raw footprint.
  // Chamfer just that vertex at the drive (do not move the road or atlas).
  const returnWall=ring.flatMap(([x,z],i)=>{
    const u=(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1],v=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
    if(u<20||v>10)return [[x,z]];
    return [-1,1].map(s=>{
      const [a,b]=ring[(i+s+ring.length)%ring.length];
      return [x+(a-x)*.43,z+(b-z)*.43];
    });
  });
  const core=safeInset(returnWall,.66);
  put(m.stone,ext([core],PLINTH_EMBED_Y,.24));
  put(m.glass,ext([core],.24,11.18));
  for(const y of [4.26,8.08,11.11])put(m.metal,ext([safeInset(returnWall,.34)],y,y+.26));
  for(const e of ctx.LK.edges(core,4)){
    const n=Math.ceil(e.l/3.2);
    for(let i=0;i<n;i++)put(m.metal,box(e.fr,i*e.l/n,0,.24,.17,10.97,.23));
  }
  put(m.roof,ext([safeInset(returnWall,.26)],11.34,11.59));
  put(m.metal,hollowParapet(returnWall,11.27,12,-.24,.36));
  // The glass is set back on BOTH sides of each common wall. Bridge
  // those reveals at the gallery to avoid a daylight slit at the joins.
  for(const [u,v] of [[1.5,21.78],[-41.8,7.53]]){
    B(m.stone,u,v,PLINTH_EMBED_Y,14.54,.39,5.76);
    B(m.glass,u,v,.22,14.28,10.7,5.8);
    B(m.metal,u,v,10.91,14.62,.32,5.86);
  }
  // w1451577768 under the two clear-span canopies; w776395913 around
  // the rear planted island. Avoid the arms and kerb of both mapped loops.
  const porch=(u,v,a,w,d)=>{
    const face=frame(...f.P(u,v),f.a+a);
    const P=(mat,...args)=>put(mat,box(face,...args));
    const lip=5.46;
    P(m.stone,0,d/2-1,lip,w,.34,d+2.6);
    P(m.metal,0,d/2-1,lip+.32,w+.17,.27,d+2.77);
    P(m.light,0,d+.38,lip+.14,w,.13,.12);
    P(m.glass,0,-1.12,.21,6.32,4.04,2.67);
    for(const s of [-1,1]){
      P(m.stone,s*(w/2-.53),-.42,PLINTH_EMBED_Y,.69,lip+.18,1.32);
      P(m.metal,s*2.86,.22,.17,.22,4.05,.24);
      P(m.metal,s*1.2,.22,.17,.14,3.55,.23);
      P(m.metal,s*.14,.34,1.02,.068,1.2,.11);
      for(let k=0;k<3;k++)P(m.metal,s*(w/2-.56),.72+k*.94,5.27+k*.06,.25,.26-k*.06,1.17);
    }
    P(m.metal,0,.22,3.67,5.82,.16,.23);
    for(let k=-2;k<=2;k++)P(m.roof,k*w/5,d/2,lip+.57,.12,.13,d+.25);
  };
  porch(0,0,Math.PI,13.7,7.25);
  porch(-20.54,-13.52,-Math.PI/2,14.88,9.1);
  porch(-19.7,43.25,Math.PI/2,12.76,7.4);
  // Facing the approach from w458016259 the planted end of the forecourt
  // remains on the parcel side; no fabricated street lane or painted zebra.
  function bed(u,v,w,d,trees=[]) {
    registerParcelExclusion(ctx,...f.P(u,v),w/2,d/2,f.a,'mandiri-garden');
    B(m.stone,u,v,PLINTH_EMBED_Y,w,.72,d);
    B(m.soil,u,v,.54,w-.37,.12,d-.37);
    const n=Math.max(1,Math.floor(Math.max(w,d)/1.17));
    for(let i=0;i<n;i++) {
      const along=((i+.5)/n-.5)*(Math.max(w,d)-.32);
      const [x,z]=f.P(u+(w>d?along:0),v+(w>d?0:along));
      beds.push([x,.64,z,i*.97,.61,.55+.08*(i%3),.57,.18,.38,.13,'shrubPucuk']);
    }
    for(const [du,dv] of trees)(ctx.state.EXTRA_TREES ||= []).push([...f.P(u+du,v+dv),'palem',.79,.5,3,.65]);
  }
  // Granite approaches and cross-joints with a continuous path through
  // each landing. The two taller groups flank, not obscure, the entrances.
  B(m.paving,-29.75,43.24,PLINTH_EMBED_Y,20.2,.40,13.6);
  registerParcelExclusion(ctx,...f.P(-29.75,43.24),10.1,6.8,f.a,'mandiri-rear');
  for(let i=0;i<6;i++)B(m.stone,-22-i*3.23,43.24,.23,.12,.044,13.5);
  for(const v of [36.89,49.6])for(const u of [-28,-32.7,-37.4]){
    put(m.stone,cyl(...f.P(u,v),.24,.77,.12,.14,8));
    put(m.metal,cyl(...f.P(u,v),.95,.13,.125,.125,8));
  }
  bed(-51.14,45.74,6.8,5.8,[[0,0]]);
  bed(-24.1,54.37,4.4,2.51,[[0,0]]);
  bed(-18.42,-28.01,2.56,6.15);
  bed(-16.25,-35.48,4.8,1.72);
  bed(-42,-35.6,28.57,1.83);
  bed(4.77,-27.91,5.48,2.76,[[-.5,0]]);
  // The open end of the main turn is a landscaped plaza, not a road.
  B(m.paving,1.2,-15.57,PLINTH_EMBED_Y,16.5,.36,14.2);
  registerParcelExclusion(ctx,...f.P(1.2,-15.57),8.25,7.1,f.a,'mandiri-court');
  const c=f.P(.5,-15.59);
  put(m.stone,cyl(...c,.2,.26,5.32,5.42,36));
  put(m.paving,cyl(...c,.45,.06,4.93,4.93,36));
  // Sunken circular garden's perimeter pergola, interpreted as a curved
  // shade with an open pedestrian entry (no claimed below-grade use).
  const arc=[];
  for(let i=0;i<=24;i++){
    const a=.26+i*.225, co=Math.cos(a),si=Math.sin(a);
    arc.push([co,si]);
    if(i%4===0)put(m.metal,cyl(...f.P(.5+4.28*co,-15.59+4.28*si),.49,2.97,.105,.13,8));
  }
  const rim=r=>arc.map(([x,z])=>f.P(.5+r*x,-15.59+r*z));
  put(m.stone,ext([[...rim(5.03),...rim(3.52).reverse()]],3.39,3.67));
  for(let i=0;i<arc.length;i+=2){
    const [co,si]=arc[i];
    put(m.metal,box(frame(...f.P(.5+4.28*co,-15.59+4.28*si),f.a+Math.atan2(si,co)),0,0,3.66,1.58,.13,.15));
  }
  submitScbdPlanting(ctx,'mandiri-courts',beds);
}

// w656621436 shares end vertices with both hosts. w697079723 is a live
// vehicular through lane: the link starts overhead and has no ground core.
export function mandiriLink(ctx,{fid,ring},m){
  const f=axes(ctx,ring),{box,ext,safeInset}=ctx.LK;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  put(m.stone,ext([ring],5.54,6.1));
  put(m.glass,ext([safeInset(ring,.34)],6.1,9.49));
  put(m.metal,ext([ring],9.42,9.81));
  put(m.roof,ext([safeInset(ring,.23)],9.78,9.97));
  for(const s of [-1,1]){
    for(let i=-3;i<=3;i++)put(m.metal,box(f,s*3.28,i*2.87,6,.34,3.54,.19));
    // Span into the recessed hosts at either end; no isolated stubs.
    put(m.stone,box(f,0,s*9.97,5.60,6.96,.43,4.2));
    put(m.glass,box(f,0,s*9.97,6.03,6.24,3.43,4.2));
    put(m.metal,box(f,0,s*9.97,9.46,6.93,.29,4.2));
  }
}

// w114060789, garage and meeting hall. Horizontal openings, not office
// glazing, with the rear hall kept separate from the low shared lobby.
export function mandiriHall(ctx,{fid,ring},m) {
  const {ext,safeInset,hollowParapet,box}=ctx.LK;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid),f=axes(ctx,ring);
  const B=(mat,...args)=>put(mat,box(f,...args));
  put(m.stone,ext([ring],PLINTH_EMBED_Y,.28));
  put(m.dark,ext([safeInset(ring,2.36)],.28,24.2));
  const slab=safeInset(ring,.12);
  for(let i=1;i<=8;i++)put(m.paving,ext([slab],i*3.03-1.04,i*3.03+.05));
  for(const e of ctx.LK.edges(ring,6)) {
    const n=Math.ceil(e.l/7.65);
    for(let i=0;i<n;i++)put(m.paving,box(e.fr,(i+.5)*e.l/n,.51,.25,.7,24,1.1));
    for(let i=0;i<8;i++)put(m.metal,box(e.fr,e.l/2,.18,i*3.03+1.24,e.l-.11,.16,.26));
  }
  // A shallow hip seated on the hall, with the shoulder terraces kept
  // free of plant rooms intersecting the roof planes.
  put(m.roof,ext([safeInset(ring,.24)],24.25,24.50));
  put(m.metal,hollowParapet(ring,24.25,25.1,-.14,.45));
  B(m.glass,0,0,24.46,74.1,2.76,58.18);
  B(m.paving,0,0,26.84,75.2,.58,59.25);
  put(m.roof,ctx.LK.hip(f,-37.5,37.5,-29.5,29.5,27.4,31.5));
  for(const u of [-36,36])for(let i=-3;i<=3;i++)B(m.metal,Math.sign(u)*37.08,i*7.95,24.47,.25,2.56,.32);
}

// L-shaped Sudirman media enclosure. One continuous UV surface around
// the radius, backed by a solid pier; the Livin' image is static artwork.
// The lettering above the offices is independent actual extruded geometry.
export function mandiriScreen(ctx,{fid,ring},m) {
  const {ext,box,safeInset}=ctx.LK, f=axes(ctx,ring);
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  put(m.stone,ext([safeInset(ring,.35)],PLINTH_EMBED_Y,.34));
  put(m.paving,box(f,.56,-.64,.28,8.48,3.46,5.56));
  const path=[[5.56,4.3]];
  for(let i=0;i<=10;i++){
    const a=i*Math.PI/20;
    path.push([4.01+1.55*Math.cos(a),-2.92-1.55*Math.sin(a)]);
  }
  path.push([-5.56,-4.47]);
  const outline=path.concat([[-5.56,4.3]]);
  const inward=s=>outline.map(([x,z])=>f.P(x*s,z*s));
  put(m.dark,ext([inward(.986)],3.51,11.82));
  for(const y of [3.35,11.77])put(m.stone,ext([inward(1.014)],y,y+.23));
  const lengths=[0];
  for(let i=1;i<path.length;i++)lengths.push(lengths.at(-1)+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
  const verts=[],uv=[];
  for(let i=1;i<path.length;i++)for(const [j,k] of [[i-1,0],[i,0],[i,1],[i-1,0],[i,1],[i-1,1]]){
    verts.push(...f.P3(...path[j],3.58+8.19*k));uv.push(lengths[j]/lengths.at(-1),k);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  const art=ctx.mkArchSign(480,208,'mandiri-sudirman-wrap',(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#1353b8');sky.addColorStop(1,'#079ce8');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    c.fillStyle='#0a305f';c.fillRect(0,0,w,22);
    c.fillStyle='#ffb224';c.fillRect(0,22,w,5);
    c.fillStyle='#fafafa';c.textAlign='center';c.font='bold 12px sans-serif';
    c.fillText('GEDUNG MENARA MANDIRI',343,16);
    for(const x of [98,343]){
      c.font='italic bold 68px cursive';c.fillText("livin’",x,125,173);
      c.font='bold 19px sans-serif';c.fillText('by mandiri',x+8,156);
    }
  },'vec3(.84,.92,1.)',.69,0);
  put(art,g);
}
