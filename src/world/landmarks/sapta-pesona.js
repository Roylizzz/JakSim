import * as THREE from 'three';
import { offR, safeInset, tubeBetween } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { parkVehicle } from '../../sim/parked-cars.js';

// Public elevations of the SW Monas skyline. Dimensions inferred within the
// OSM outlines, not surveyed. Photo comparisons: docs/research/sapta-pesona.md.
function oct(x,z,w,d,c) {
  const a=w/2,b=d/2;
  return [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]].map(([u,v])=>[x+u,z+v]);
}
// Small world-space envelopes; no retained render buffers or per-frame
// rebuilds. Both pointer hits and the HUD consume this one optional profile.
function setProfile(ctx,fid,parts) {
  const f=ctx.FT?.[fid];
  if(f)f.pickPrisms=parts.map(([ring,bottom,top])=>({rings:[ring],bottom,top}));
}
function kit(ctx, fid) {
  const { box, cyl, ext, frame, hollowParapet, edges } = ctx.LK;
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  const slab=(m,p,y,t)=>put(m,ext([p],y,t));
  const block=(m,x,z,y,w,h,d,a=0)=>put(m,box(frame(x,z,a),0,0,y,w,h,d));
  const rail=(m,a,b,r=.12)=>put(m,tubeBetween(a,b,r,5));
  const rim=(m,p,y,t,th=.34)=>put(m,hollowParapet(p,y,t,0,th));
  const post=(m,x,z,y,h,r)=>put(m,cyl(x,z,y,h,r,r,8));
  // Closed chamfered metal taper; keep the soffit, not a floating flat cap.
  function taper(m,p,y,t,k) {
    const g=ext([p],y,t), v=g.attributes.position;
    const x=p.reduce((s,a)=>s+a[0],0)/p.length,z=p.reduce((s,a)=>s+a[1],0)/p.length;
    for(let i=0;i<v.count;i++) if(v.getY(i)>(y+t)*.5) {
      v.setX(i,x+(v.getX(i)-x)*k);v.setZ(i,z+(v.getZ(i)-z)*k);
    }
    g.computeVertexNormals();put(m,g);
  }
  function bays(m,p,y,t,w,width=.34,depth=.65) {
    for(const e of edges(p,3.3)){
      const count=Math.max(1,Math.round(e.l/w));
      for(let i=0;i<count;i++)put(m,box(e.fr,(i+.5)*e.l/count,.17,y,width,t-y,depth));
    }
  }
  return {put,slab,block,post,rail,rim,taper,bays};
}

// The gable-like 'steps' are in the six-storey shoulders, not on the tower.
export function saptaExterior(ctx,{fid,baseRing:p},m) {
  // Both parcel snapshots still name the former ministry. This is an alias,
  // not a second tenant. A future, genuinely different place should still show.
  if(ctx.FT?.[fid])ctx.FT[fid].placeNameAlias='Gedung Sapta Pesona · Kemenparekraf RI';
  const {slab,block,rim,rail,taper,post,bays}=kit(ctx,fid);
  const {white,silver,dark,stone,slate,teal,sky}=m;
  const inset=safeInset(p,.51)||offR(p,-.38);
  slab(stone,p,-.2,.48);
  slab(teal,inset,.48,10.94);
  for(const h of [4,7.65,10.82])slab(white,p,h,h+1.05);
  slab(slate,offR(p,-.1),11.87,11.98);
  rim(white,p,11.75,12.47,.25);
  bays(silver,p,.43,4.08,4.3,.42,.91);

  const x=-654.2,z=-482.7;
  const body=oct(x,z,31.2,38.2,9.15);
  // East-facing seam and slim white side teeth seen from the Monas circle.
  slab(teal,body,11.93,88.8);
  for (const e of ctx.LK.edges(body,4)) {
    const n=Math.round(e.l/1.65);
    for(let j=0;j<n;j++)ctx.LMK.put(silver,ctx.LK.box(e.fr,j*e.l/n,0,12,.078,66.25,.13),fid);
  }
  for(let j=0;j<18;j++){
    const y=14.85+j*3.64;
    slab(dark,offR(body,.066),y,y+.115);
    if(j>=2&&j<16)block(white,x+15.72,z,y,1.06,1.23,4.12);
    for(const sign of [-1,1]){
      for(const side of [-1,1])block(white,x+side*3.54,z+sign*19.17,y,.96*4,1.06,.76);
      block(white,x,z+sign*19.25,y+.9,2.18,2.57,.61);
    }
  }
  // Stepped ivory frame around the recessed centre bay. Slit windows remain
  // dark between the solid courses and under the cantilevering metal visor.
  for (const [i,y] of [70.35,73.99,77.63].entries()) {
    const w=1.62+i*1.23;
    for (const s of [-1,1]) block(white,x+15.96,z+s*(2.52+w*.5),y,1.12,3.65,w);
    block(white,x+16.03,z,y,1.05,.8,5.13);
  }
  const band=offR(body,.85);
  for(const y of [78.25,81.95,85.65])slab(white,band,y,y+2.38);
  bays(white,band,78.3,88,3.15,1.08,1.38);
  block(dark,x+16.46,z,78.8,.64,4.45,4.82);
  block(white,x+16.53,z,83.25,.89,4.76,6.35);
  slab(teal,offR(body,.14),88,90.16);
  taper(white,offR(body,1.28),90.1,95.05,.91);
  const roof=offR(body,-.4);
  slab(slate,roof,95,95.18);
  rim(white,roof,95,96,.68);
  block(silver,x-5,z+6.6,95.14,7.4,.82,4.15);
  for(const s of [-1,1])block(dark,x+s*9.7,z-3,95.13,1.35,.42,10.4);
  block(white,x+16.48,z-3.1,88.03,.69,2.12,13.94);
  put3DText(ctx.LMK,dark,'GD. SAPTA PESONA',x+16.82,88.57,z-3.1,1,0,.91,.16,fid,.1,.046);
  for(const s of [-1,1]) {
    post(silver,x+s*.45,z,95.14,13,.095);
    for(let i=0;i<7;i++)rail(silver,[x+s*.45,95.2+i*1.8,z],[x-s*.45,97+i*1.8,z],.057);
  }
  post(silver,x,z,107.65,4,.072);

  const parts=[[p,0,12.4],[body,12.4,78.25],[band,78.25,96]];
  // Paired angled wings recede separately, preserving the V towards the street.
  for(const s of [-1,1]) {
    const wx=s<0?-636.8:-639.8, wz=z+s*29.4;
    for(let k=0;k<3;k++){
      const y=11.93+3.65*k,w=25.4-2.47*k;
      const t=oct(wx-k*.9,wz-s*k*.98,w,20.8-2.6*k,5.24);
      parts.push([t,y,y+3.99]);
      slab(teal,offR(t,-.56),y,y+2.07);
      // Solid inner cheek distinguishes the broad stair from a stacked turret.
      const a=Math.PI/4;
      const v=wz-s*k*.98-s*(10.4-1.3*k);
      block(white,wx-k*.9,v+s*.36,y-.06,w-10.42,3.59,.96);
      for(const end of [-1,1]){
        const sign=end*s;
        block(white,wx-k*.9+end*(w*.5-2.83),v+s*2.91,y-.08,7.34,3.57,1.16,sign*a);
      }
      slab(white,t,y+2.06,y+3.52);
      slab(slate,offR(t,-.16),y+3.52,y+3.65);
      rim(white,t,y+3.4,y+3.99,.27);
      for(const j of [-1,1])block(white,wx-k*.9+w*.5-.45,wz-s*k*.98+j*3,y,1.08,2.17,1.17);
    }
    const c=oct(wx-3,wz-s*3,10.8,8.8,2.6);
    slab(silver,c,22.83,23.44);rim(white,c,23.4,24.21);
  }
  // Shallow faceted aqua roof over the south shoulder, not a cone balancing
  // on an oversized square. Edge ribs land on the perimeter curb.
  const f=ctx.LK.frame(-658.4,-445.6,.035);
  const light=[[0,-14.8],[14.4,0],[5.2,13.3],[-6.6,13.3],[-15.1,1.7]].map(v=>f.P(...v));
  slab(white,light,11.91,12.82);taper(sky,light,12.8,16.6,.27);
  const center=light.reduce(([x,z],p)=>[x+p[0]/5,z+p[1]/5],[0,0]);
  for(const [a,b] of light) rail(silver,[a,12.83,b],[a*.27+center[0]*.73,16.64,b*.27+center[1]*.73]);
  const porch=oct(-632.1,-482.4,13,17.8,4.7);
  taper(white,porch,5.45,7.15,.86);
  setProfile(ctx,fid,[...parts,[light,12.4,16.6],[porch,5.45,7.24]]);
  slab(slate,offR(porch,-1.35),7.14,7.24);
  for(const sign of [-1,1])post(silver,-635.5,-482.4+sign*5.4,-.12,5.69,.39);
}

// Silver frame, recessed black curtain wall, wide flared top gallery.
// The public-facing octagon has its own silhouette and overlaps only its neck.
export function indosatExterior(ctx,{fid,baseRing:p},m) {
  const {slab,block,rim,rail,taper,post,bays,put}=kit(ctx,fid);
  const {white,silver,dark,stone,slate,smoke}=m;
  p=p.filter(([u])=>u<-615);
  slab(stone,p,-.25,.53);
  slab(smoke,offR(p,-.57),.53,12.25);
  for(const y of [3.6,7.43,11.82])slab(white,p,y,y+1.34);
  bays(white,p,.45,12,4.7,.42,.96);
  slab(slate,offR(p,-.2),13.15,13.35);rim(white,p,13.1,14.14);
  // Western block is lower than the tower, higher than the connector.
  const back=[[-745,-396.8],[-738.2,-403.4],[-698.2,-403.2],[-700.8,-374],[-721.6,-374.6]];
  slab(white,back,13.26,21.25);
  for(const y of [15.9,19.25])slab(smoke,offR(back,.09),y,y+1.15);
  slab(slate,offR(back,-.15),21.22,21.39);rim(white,back,21.18,22.14);
  for(let i=0;i<4;i++)block(silver,-707.3,-397.35+i*5.2,21.37,9.56,1.27,3.92);

  const x=-679,z=-384.45, shaft=oct(x,z,31.6,31,4.56);
  taper(white,offR(shaft,1.42),13.18,16.83,.88);
  slab(smoke,offR(shaft,-.44),16.8,92.8);
  for(const e of ctx.LK.edges(shaft,11)) {
    for(let i=1;i<9;i++)put(dark,ctx.LK.box(e.fr,e.l*i/9,.39,17,.095,75.72,.16));
  }
  for(let j=0;j<20;j++){
    const y=19.46+j*3.63;
    slab(dark,offR(shaft,-.36),y,y+.18);
  }
  // A pair of pale posts flanks each dark wraparound corner.
  for (const e of ctx.LK.edges(shaft,11))for(const u of [.54,e.l-.54]){
    put(white,ctx.LK.box(e.fr,u,.02,13.25,1.68,90.56,1.52));
    put(silver,ctx.LK.box(e.fr,u,-.63,17.1,.26,74.84,.29));
  }
  const head=offR(shaft,2.48);
  taper(silver,shaft,92.28,95.4,1.15);
  slab(smoke,offR(head,-.44),95.36,102.7);
  bays(silver,head,95.28,102.76,3.32,.18,1.24);
  for(const e of ctx.LK.edges(head,10))for(const u of [.55,e.l-.55]) {
    put(white,ctx.LK.box(e.fr,u,.14,95.39,1.38,8.13,1.62));
    rail(white,e.fr.P3(u,2.63,92.3),e.fr.P3(u,0,95.74),.68);
  }
  slab(white,head,102.63,103.56);slab(slate,offR(head,-.4),103.55,103.7);rim(white,head,103.46,104.41,.54);
  // Outer drum is open lattice, not a solid rooftop box or a decorative dome.
  const n=20,R=11.8;
  const at=(i,y)=>[x+R*Math.cos(i*2*Math.PI/n),y,z+R*Math.sin(i*2*Math.PI/n)];
  for(let i=0;i<n;i++){
    rail(silver,at(i,103.64),at(i,114.8),.15);
    for(const h of [103.82,109.16,114.63])rail(silver,at(i,h),at(i+1,h),.135);
    for(const h of [103.82,109.16])rail(silver,at(i,h),at(i+1,h+5.45),.113);
  }
  block(white,x,z,103.66,15.4,5.86,15.4);block(m.grass,x,z,109.51,14.4,.18,14.4);
  post(silver,x+5,z-4,109.64,13.9,.18);

  const front=oct(-631.89,-383.98,32,32.1,8.63);
  slab(smoke,offR(front,-.63),.02,15.33);
  slab(white,front,3.07,4.96);
  taper(silver,front,12.16,14.73,1.138);
  const upper=offR(front,2.23);
  slab(smoke,offR(upper,-.39),14.72,19.44);
  for(const e of ctx.LK.edges(front)) {
    const c=e.fr.P3(0,0,12.3),d=e.fr.P3(0,-2.17,14.73);
    put(white,ctx.LK.box(e.fr,0,.27,.03,.98,12.44,1.96));
    rail(white,c,d,.54);
  }
  for(const [a,b] of upper)post(white,a,b,14.54,5.12,.55);
  taper(white,upper,19.41,21.1,.76);
  slab(white,oct(-631.9,-384,13.6,13.6,3.94),21.05,22.3);
  const awning=oct(-609.65,-383.56,14.4,19.85,4.65);
  taper(white,awning,4.58,7.09,.80);
  slab(slate,offR(awning,-2),7.08,7.22);
  for(const s of [-1,1])post(silver,-605.4,-383.56+5.43*s,-.14,4.8,.32);
  block(white,-603.04,-383.56,4.78,1.26,1.94,10.48);
  put3DText(ctx.LMK,dark,'indosat',-602.4,5.08,-383.56,1,0,1.49,.16,fid,.057,.06,{mixedCase:true});
  const cage=Array.from({length:n},(_,i)=>{const [a,,b]=at(i,0);return [a,b];});
  setProfile(ctx,fid,[[p,0,14.14],[back,14,22.14],[shaft,14.14,92.28],
    [head,92.28,104.41],[cage,104.41,114.8],[front,0,14.73],[upper,14.73,21.1],[awning,4.58,7.22]]);
  put(m.red,new THREE.SphereGeometry(.53,9,6).scale(.28,1,1).translate(-602.37,6.22,-387.65));
}

export function merdekaExterior(ctx,{fid,baseRing:p},m) {
  const {slab,block,rim,post,bays,put}=kit(ctx,fid);
  const {champagne,silver,slate,blue,stone}=m;
  const {frame,cyl,edges}=ctx.LK;
  const x=-738.65,z=-478.1;
  function lens(w,d){
    const points=[];
    for(const s of [1,-1])for(let j=0;j<14;j++) {
      const v=(j/7)-1;
      points.push([x+s*w*(1-v*v),z+s*d*v]);
    }
    return points;
  }
  slab(stone,p,-.21,.61);
  slab(blue,offR(p,-.43),.61,15.4);
  for(const y of [4.68,9.57,14.64])slab(champagne,p,y,y+.94);
  bays(champagne,p,.56,15.4,3.55,.64,1.16);
  slab(slate,offR(p,-.08),15.56,15.72);rim(champagne,p,15.55,16.68);
  // The southern street block rises above the covered vehicle court.
  const street=oct(-738.9,-447.5,45.2,26,5.2);
  slab(blue,offR(street,-.64),15.66,32.18);
  bays(champagne,street,15.62,32.24,3.7,.84,1.39);
  slab(champagne,street,32.13,33.11);
  slab(slate,offR(street,-.39),33.07,33.27);rim(champagne,street,33.1,34.38);
  block(silver,-744.1,-443,33.24,22.52,1.48,8.7);
  for(let j=0;j<4;j++)block(slate,-733.4-j*5.4,-443,34.69,3.95,.28,5.48);
  // Full-height concave bay returns. The two side fins stop below the
  // bowed metal visor, leaving a glazed clerestory all the way around.
  const body=lens(14.06,26.66);
  const parts=[[p,0,16.68],[street,16.68,34.38],[body,0,130.59]];
  slab(blue,body,.52,130.03);
  for(const s of [-1,1]) {
    const ret=oct(x,z+s*13.22,29.61,15.64,3.65);
    parts.push([ret,0,125.82]);
    slab(blue,offR(ret,-.6),.5,124.08);
    bays(champagne,ret,15.63,124.15,3.55,.76,1.29);
    slab(champagne,ret,124.06,124.85);
    slab(slate,offR(ret,-.32),124.82,125.06);rim(champagne,ret,124.8,125.82);
  }
  for(const e of edges(body)) {
    post(silver,e.a[0],e.a[1],15.55,117.98,.156);
  }
  const top=lens(15.06,28.94);
  setProfile(ctx,fid,[...parts,[top,130.59,135]]);
  slab(champagne,body,129.99,130.59);
  bays(silver,body,130.54,133.46,3.48,.26,.71);
  slab(champagne,top,133.39,134.14);
  slab(slate,offR(top,-.52),134.12,134.27);rim(champagne,top,134.1,135,.56);
  block(stone,x,z-3,134.26,11.41,.66,14.26);
  for(const s of [-1,1])block(silver,x,z+s*15,134.25,7.1,.48,3.56);
  // Dark circular public water feature, set back from the mapped street.
  block(stone,-710.6,-479.3,-.19,31.4,.32,37.15);
  block(champagne,-716.3,-479,7.03,21,.93,23.05);
  for(let i=-4;i<=4;i++)block(silver,-716.3,-479+i*2.52,6.86,20.73,.2,.27);
  for(const s of [-1,1])post(champagne,-710,-479+s*10,.09,6.95,.46);
  const fx=-700.56,fz=-479.33;
  put(slate,cyl(fx,fz,.08,.59,4.12,4.12,28));
  put(m.pool,cyl(fx,fz,.65,.062,3.59,3.59,28));
  put(slate,cyl(fx,fz,.62,.48,1.74,1.74,18));
  put(m.pool,cyl(fx,fz,1.09,.08,1.45,1.45,18));
}

// The roof over the street-facing wings reads as separate folds.
// All coordinates pass through the common local frame in X, Y, Z order.
export function foldedRoof(ctx,{fid},m) {
  const {put,rail}=kit(ctx,fid);
  const f=ctx.LK.frame(-631.3,-355.03,.345);
  for(const [u,w] of [[-14,9],[-4.6,9.8],[5.1,9.6],[14,8.2]]) {
    for(const s of [-1,1]) {
      const [x,z]=f.P(u+s*w/4,0);
      const g=new THREE.BoxGeometry(w*.533,.39,17.14).rotateZ(s*.39).rotateY(f.ry).translate(x,9.32+w*.099,z);
      put(m.white,g);
    }
    rail(m.silver,f.P3(u,-8.62,9.6),f.P3(u,8.62,9.6),.15);
  }
}

// Exterior-only visual treatment of the low roofs and the offices behind.
// The long narrow leg of the L is not a support for a full-width rooftop box.
export function northExterior(ctx,{fid,r,baseRing:p},m) {
  const {slab,block,bays,rim,post,put}=kit(ctx,fid);
  const {white,silver,glass,stone,slate,dark}=m;
  const {frame,hip,box}=ctx.LK;
  if(r.id==='w492953272'||r.id==='w497570494') {
    const main=r.id==='w492953272', h=main?6.18:5.25;
    slab(stone,p,-.17,.7);
    slab(glass,offR(p,-.4),.69,h);
    slab(white,p,.67,1.81);
    bays(white,p,1.75,h,3.74,1.27,1.18);
    slab(white,offR(p,.18),h-.55,h+.13);
    // Rectilinear hipped roofs intersect below their ridges. Insetting
    // the old re-entrant contour collapsed its eaves into vertical walls.
    const roof=(x,z,w,d,a,rise)=>{
      const f=frame(x,z,a);
      put(white,box(f,0,0,h-.24,w,.36,d));
      put(slate,hip(f,-w/2,w/2,-d/2,d/2,h+.11,h+rise));
    };
    if(!main){roof(-618.71,-533.62,30.34,12.8,.023,3.23);return;}
    roof(-625.08,-567.8,45.58,34.54,1.591,6.1);
    roof(-636.1,-586.3,36.74,9.64,.022,2.6);
    roof(-644.32,-558.76,27.49,14.35,1.592,3.63);
    roof(-606.81,-563.47,24.46,8.12,1.6,2.22);
    block(stone,-605.66,-563.57,-.11,5.58,.78,23.63,.03);
    for(let j=-3;j<=3;j++)post(white,-603.84,-563.47+j*3.36,.62,5.53,.35);
    return;
  }
  if(r.id==='w28932388') {
    // Recessed charcoal window bay, not a protruding blue glass wall.
    slab(stone,p,-.27,1.4);
    slab(glass,offR(p,-.54),1.37,66.47);
    for(let i=0;i<18;i++)slab(white,p,1.38+i*3.59,2.85+i*3.59);
    bays(white,p,1.38,66.57,3.8,.89,1.22);
    slab(white,p,65.35,66.66);
    slab(stone,offR(p,-.22),66.64,66.78);rim(white,p,66.48,68,.52);
    const east=frame(-695.1,-554.9,1.611);
    put(glass,box(east,0,-.49,16.1,23.62,48.39,.72));
    for(const i of [-3,-2,-1,0,1,2,3])put(silver,box(east,i*3.19,-.86,16.4,.19,47.92,.17));
    for(const s of [-1,1])put(white,box(east,12.49*s,-.47,16,1.69,49.71,1.33));
    put(white,box(east,0,-.88,64.04,25.26,2.34,1.46));
    for(let j=-6;j<=6;j++){
      const h=3*Math.sqrt(1-(j/6.6)**2);
      put(white,box(east,j*1.2,-1.17,64.15-h,1.2,h+.11,1.23));
    }
    block(silver,-716.6,-556.5,66.77,25.4,.5,8.99,.036);
    block(dark,-716.6,-556.5,67.25,23,.15,6.68,.036);
    return;
  }
  const h=24.5;
  slab(stone,p,-.21,1.13);
  slab(glass,offR(p,-.56),1.11,h-1.17);
  for(let j=0;j<6;j++)slab(white,p,1.1+j*3.6,2.43+j*3.6);
  bays(white,p,1.08,h-1.2,4.45,.48,1.17);
  slab(white,offR(p,.33),h-1.85,h-.75);slab(stone,p,h-.78,h-.66);
  rim(white,p,h-.87,h,.37);
  block(silver,-675.14,-567.8,23.83,9.76,.56,33.52,.024);
  for(let i=-3;i<=3;i++)block(stone,-674.4,-567.8+i*4.63,24.36,7.52,.27,3.5,.024);
}

export function frontage(ctx,m) {
  // Infill is confined to already paved islands, never under the road
  // network. Test the actual bay including corners against both road atlases.
  const {block,slab,post,put}=kit(ctx,-1);
  const {white,stone,slate,grass}=m;
  const rows=[], trees=[], beds=[];
  const clear=(x,z,w,d,pad=.24)=>!ctx.roadIntel?.findGroundRoadAtFootprint(x,z,1,0,w*.5,d*.5,pad,true);
  const reserve=(x,z,w,d)=>registerParcelExclusion(ctx,x,z,w/2,d/2,0,'sapta-frontage');
  const shrub=(x,z,i=0)=>{
    const buf=globalThis.window && (window.__EXTRA_SHRUBS ||= []);
    buf?.push([x,.36,z,.49*i,.78,.67,.84,i%3?.23:.59,.47,.16,'shrubPucuk']);
  };
  function bed(x,z,w,d) {
    if(!clear(x,z,w,d)||ctx.inBld?.(x,z,.77))return;
    block(stone,x,z,-.09,w,.42,d);
    block(grass,x,z,.32,w-.27,.1,d-.27);
    const n=Math.floor(Math.max(w,d)/.95);
    for(let i=0;i<n;i++){const l=(i-(n-1)/2)*.94;shrub(x+(w>d?l:0),z+(w>d?0:l),i);}
    beds.push({x,z,w,d});
  }
  const tree=(x,z,sp,scale=.85)=>{
    if(!clear(x,z,2.87,2.87,.63)||ctx.inBld?.(x,z,2.85))return;
    if(ctx.roadIntel?.minGroundEdgeClearance(x,z,{maxDist:20})<2.6)return;
    if(ctx.state)(ctx.state.EXTRA_TREES ||= []).push([x,z,sp,scale,1.14,2]);
    trees.push([x,z,sp,scale]);
  };
  reserve(-592,-488,73,78);
  reserve(-580,-380,44,65);
  // Parking bays alternate with green islands. Source roads furnish the
  // real aisle gaps, including the short connector at the western end.
  // Tarmac only beneath mapped bays. Two low covered edge strips read as
  // canopies in aerial imagery, not full-height Overture buildings.
  for(const [cx,cz,w,d,angle] of [[-591.36,-521.8,29.22,5.81,.029],[-590.34,-354.24,19.07,8.04,.017]]){
    const f=ctx.LK.frame(cx,cz,angle);
    const height=3.36;
    if(!clear(cx,cz,w+.1,d+.8))continue;
    block(m.silver,cx,cz,height,w,.34,d,angle);
    for(let i=0;i<=6;i++){
      const [a,b]=f.P((i-3)*w/7,0);
      block(cz<-500?white:grass,a,b,height+.33,w/7-.08,.11,d-.29,angle);
    }
    for(const side of [-1,1])for(let j=-1;j<=1;j++){
      const [a,b]=f.P(j*(w/2-.7),side*(d/2-.52));
      post(m.silver,a,b,-.14,height+.17,.127);
    }
  }
  for(const [idx,z] of [-510,-498,-486,-473,-460.34].entries()){
    let n=0;
    const bx=-601;
    for(let j=0;j<11;j++) {
      const x=bx+j*2.81;
      if(!clear(x,z,2.79,5.64,.32)||ctx.inBld?.(x,z,2.51))continue;
      block(slate,x,z,-.17,2.809,.286,5.55);
      block(white,x-1.335,z,.113,.088,.023,5.22);
      if(j===10)block(white,x+1.335,z,.113,.088,.023,5.22);
      block(white,x,z+(idx%2?2.61:-2.61),.113,2.79,.023,.092);
      if((j*13+idx*7)%9<6)parkVehicle(ctx,x,z,idx%2?Math.PI/2:-Math.PI/2,.124);
      n++;
      rows.push({x,z});
    }
    if(n) bed(-562.6,z,3.25,5.8);
  }
  // Garden strips on each side of the foreground walk. Nothing covers
  // the original OSM loop. Keep planted edges away from the actual aisles.
  for (const z of [-510,-498,-489,-472.5,-460]) {
    tree(-562.34,z,'ketapang_tier');
    tree(-552.76,z,'palem');
  }
  for (const z of [-515,-488,-476,-461])tree(-618.8,z,'palem',.82);
  for (const z of [-471,-489,-501,-511])tree(-572.66,z,'glodokan',.83);
  for(const [a,b] of [[-536,-498],[-491,-425],[-417,-393],[-385,-350]]) {
    const l=b-a,z=(a+b)/2;
    // Existing pavement and bicycle lane turn with Merdeka Barat. Add only
    // a continuous pale tactile line on the land side, ending at each cut.
    const x=-555.01-(z+534)*.033;
    block(m.pave,x,z,-.09,3.26,.235,l,.033);
    block(m.sand,x-.47,z,.143,.34,.038,l-.09,.033);
    for(let j=2;j<l-1.1;j+=5.72){
      const u=x+.033*(l/2-j);
      if(clear(u-2.63,a+j,1.55,3.95))bed(u-2.63,a+j,1.5,3.93);
    }
  }
  for(const z of [-442,-431,-403,-397,-379,-368,-359,-351])tree(-564,z,'ketapang_tier');
  // Public triangular landscaping in the two shoulder recesses.
  for(const s of [-1,1]) {
    const tri=[[-628.85,-482+s*8.6],[-621.1,-482+s*15.2],[-621.24,-482+s*7.06]];
    slab(stone,tri,-.18,.33);slab(grass,offR(tri,-.42),.323,.47);
    for(let i=0;i<5;i++)shrub(-622.14-i*.89,-482+s*(10.8-i*.47),i);
    bed(-587,-384.14+s*3.44,11.21,1.54);
  }
  // Planted Indosat forecourt with the short curb islands seen in the
  // public elevation. Keep the walkway off the drop-off traffic surface.
  block(stone,-586.92,-383.89,-.09,19.61,.26,4.28);
  block(grass,-586.92,-383.89,.16,18.9,.075,2.18);
  put(slate,ctx.LK.cyl(-589.51,-383.83,.18,.42,2.03,2.03,16));
  put(m.pool,ctx.LK.cyl(-589.51,-383.83,.58,.08,1.74,1.74,16));
  for(const z of [-364,-346])bed(-589.1,z,15.11,1.44);
  for(const z of [-349,-359,-364.4])tree(-601.25,z,'palem');
  for(const x of [-598,-592,-586,-580])tree(x,-400.19,'ketapang_tier',.93);
  for(const x of [-653,-647,-641])tree(x,-412.06,'palem',.82);
  for(const z of [-491,-461,-450])tree(-688.02,z,'glodokan',.83);
  for(const x of [-648,-631,-620,-610,-590,-577])tree(x,-334.7,'ketapang_tier');
  for(const z of [-580,-566,-550])tree(-585.45,z,'ketapang_tier');
  for(const z of [-578,-549])bed(-595,z,7.6,2.54);
  for(const x of [-588,-573,-563])tree(x,-529.9,'ketapang_tier');
  for(const x of [-587,-581,-575])tree(x,-448.5,'palem');
  return {rows,beds,trees};
}
