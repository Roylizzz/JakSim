import * as THREE from 'three';
import { PLINTH_EMBED_Y, fromLandmarkFrame, safeRoofBox } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { put3DText } from './text-3d.js';

// South side, Jalan Sunda 1–7. See docs/research/jalan-sunda.md.
// +u east, +v into the lot; negative v is towards the street. Ring winding
// and first vertex differ across the four properties, so use the north edge.
function frontage(ctx, { ring, fid }, m) {
  const { box, cyl, frame, ext, hollowParapet } = ctx.LK;
  const [a, b] = [...ring].sort((p, q) => p[1] - q[1]).slice(0, 2).sort((p, q) => p[0] - q[0]);
  const f = frame((a[0]+b[0])/2, (a[1]+b[1])/2, Math.atan2(b[1]-a[1], b[0]-a[0]));
  const out = fromLandmarkFrame(f.cx, f.cz, f.a + Math.PI);
  const put = (mat, g) => ctx.LMK.put(mat, g, fid);
  const bar = (mat, ...args) => put(mat, box(f, ...args));
  const words = (mat, text, u, v, y, h) => {
    const [x,z] = f.P(u,v);
    put3DText(ctx.LMK, mat, text, x, y, z, out.nx, out.nz, h, .11, fid, .06, .08);
  };
  const face = (mat, shape, u, v, y, depth) =>
    put(mat, out.toWorldGeo(new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled:false, curveSegments:8}), -u, y, -v));
  // A service curb and paired louvred housings stay on the membrane. Never
  // use a center-mounted plant where the hotel has an occupied roof terrace.
  function utility(y) {
    put(m.stone, hollowParapet(ring,y,y+.58,0,.21));
    const fit = safeRoofBox(ring, {maxW:5.4,maxD:3.5,margin:1.8});
    if (!fit) return;
    const r = frame(fit.cx, fit.cz, fit.ang);
    put(m.dark, box(r,0,0,y,fit.pw,.2,fit.pd));
    for (const s of [-1,1]) {
      const x = s*fit.pw*.24;
      put(m.metal, box(r,x,0,y+.2,fit.pw*.39,.82,fit.pd*.62));
      put(m.dark,cyl(...r.P(x,0),y+1.02,.09,.52,.52,10));
    }
  }
  const shrubs = [];
  function bed(u,v,w,y=.17,tree=null) {
    bar(m.stone,u,v,y,w,.42,1.22);
    bar(m.soil,u,v,y+.42,w-.17,.07,1.05);
    if (tree) (ctx.state.EXTRA_TREES ||= []).push([...f.P(u,v),tree,.69,.85,2,y+.49]);
    for (let i=0; i<Math.floor(w/.69); i++) {
      const t=(i-(Math.floor(w/.69)-1)/2)*.69;
      if (tree && Math.abs(t)<.58) continue;
      const [x,z]=f.P(u+t,v);
      shrubs.push([x,y+.49,z,f.a,.75,.52+.07*(i%3),.76,
        ...(i%4===2 ? [.89,.42,.52,'shrubBloom'] : [.17,.43,.16,'shrubPucuk'])]);
    }
  }
  function apron(key, u, w, d) {
    registerParcelExclusion(ctx,...f.P(u,-d/2),w/2,d/2,f.a,'sunda-'+key);
    bar(m.paving,u,-d/2,PLINTH_EMBED_Y,w,.17-PLINTH_EMBED_Y,d);
    // Flush linear channel behind the street edge, with narrow divider bars.
    bar(m.dark,u,-d+.24,.17,w-.4,.044,.17);
    for(let x=u-w/2+1; x<u+w/2-.4; x+=2.25) bar(m.metal,x,-d+.24,.214,.13,.035,.2);
  }
  function bays(u, v, count, occupied) {
    for(let i=0;i<=count;i++) {
      const x=u+2.72*i;
      bar(m.white,x,v,.17,.105,.05,5);
      if(i===count) break;
      bar(m.stone,x+1.36,v+2.1,.17,1.5,.16,.16);
      if(occupied.includes(i)) parkVehicle(ctx,...f.P(x+1.36,v),f.ry+Math.PI/2,.17);
    }
  }
  function plant(key) {
    if(ctx.streetStreamer?.enqueueShrubs) ctx.streetStreamer.enqueueShrubs('sunda-'+key,shrubs);
    else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
  }
  return { f, put, bar, face, words, utility, bed, apron, bays, plant, ext, hollowParapet };
}

export function buildArtotel(ctx,b,m) {
  const { f,put,bar,words,apron,bed,plant,hollowParapet }=frontage(ctx,b,m);
  // Recessed lobby and the full-height glazed return on the left of the
  // photographed entrance. The reveal continues into the lift/stair bay.
  apron('artotel',0,18.94,4.78);
  bar(m.glass,0,27.14,PLINTH_EMBED_Y,18.4,4.95,52.25);
  bar(m.glass,6.5,4.78,4.8,5.45,11.75,1.82);
  for(const s of [-1,1])bar(m.glass,6.5+s*2.64,2.0,4.8,.21,11.75,3.74);
  for(const u of [-8.8,-5.2,-2.2,1,3.98,6.5,9.06])
    bar(m.metal,u,u<3 ? .69 : -.12,.59,.14,u<3 ? 4.21 : 15.96,u<3 ? .71 : .24);
  bar(m.dark,0,.69,3.69,18.1,.18,.64);
  // The glazing wraps a light stairwell, not a void in the mural.
  for(let i=0;i<4;i++){
    const flight=new THREE.BoxGeometry(4.76,.24,1.54);
    const pos=flight.attributes.position;
    for(let j=0;j<pos.count;j++)pos.setY(j,pos.getY(j)+pos.getX(j)*(i%2?-1:1)*2.76/4.76);
    flight.computeVertexNormals();
    put(m.ivory,flight.rotateY(f.ry).translate(...f.P3(6.5,1.2+i%2*1.7,6.19+2.76*i)));
  }
  for(let i=1;i<=4;i++)bar(m.stone,6.5+(i%2?2.33:-2.33),2.05,4.69+i*2.76,.51,.24,3.66);
  for(let i=1;i<=3;i++)bar(m.metal,6.5,.11,4.79+i*2.76,5.35,.095,.14);
  for(const u of [-6.37,-4.08]) bar(m.metal,u,.75,.59,.14,3.10,.58);
  bar(m.white,-6.55,-.88,3.75,5.42,.72,4.02);
  bar(m.dark,-6.55,-2.89,3.82,3.47,.57,.09);
  words(m.white,'BART',-6.55,-2.94,3.88,.43);
  for(let i=0;i<3;i++)bar(m.stone,-3.5,-1.58+i*.54,.17,8.6,.14*(i+1),.54);
  bar(m.stone,-3.5,.42,.17,8.6,.42,1.3);
  bed(5.12,-1.96,7.5);
  words(m.neon,'ARTOTEL',5.1,-2.57,.59,1.04);

  // A continuous front mural and one repeat per ~27 m on the long sides; avoid
  // repeating raw world-space ExtrudeGeometry UVs every half metre.
  const skin=ctx.LK.ext([b.ring],16.55,27.48);
  // Replace the rectangular front with an actual stepped recess (the two
  // faces share a UV coordinate system, not two independently tiled skins).
  const stepped=[f.P(-9.46,0),f.P(3.7,0),f.P(3.7,5.69),f.P(9.48,5.69),f.P(9.93,53.5),f.P(-8.99,53.5)];
  const low=ctx.LK.ext([stepped],4.8,16.55);
  for(const g of [skin,low]){
    const p=g.attributes.position, n=g.attributes.normal, uv=g.attributes.uv;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)-f.cx, z=p.getZ(i)-f.cz;
      uv.setXY(i,Math.abs(n.getX(i))>.5?z/26.75:(9.5-x)/19,(p.getY(i)-4.8)/22.68);
    }
    put(m.mural,g);
  }
  for(let row=0;row<6;row++){
    const y=5.54+row*3.69;
    for(const u of (row<3 ? [-6,1.6] : [-6,1.6,7.4])) {
      bar(m.dark,u,-.12,y+.14,1.29,2.16,.26);
      bar(m.glass,u,-.261,y+.23,1.05,1.91,.14);
      bar(m.stone,u,-.25,y,1.32,.14,.54);
    }
    for(const u of [-5.7,.43,6.6]) {
      bar(m.dark,u,53.55,y,1.34,2.33,.22);
      bar(m.glass,u,53.66,y+.14,1.06,2,.16);
    }
    for(const s of [-1,1]) for(let j=0;j<9;j++){
      const v=7.55+j*5.28+(row%2)*1.05, u=s*9.5+v*.5/53.5;
      bar(m.dark,u,v,y,.25,2.32,1.28);
      bar(m.glass,u+s*.14,v,y+.12,.14,2.04,1.04);
    }
  }
  // BART is on level seven. Leave the perimeter open in plan: the previous
  // block cap buried the terrace and assigned its identity to a rear alley.
  put(m.wood,ctx.LK.ext([ctx.LK.safeInset(b.ring,.19)],27.48,27.66));
  // Return the coping over the terrace edge; frame the service stair and
  // protect the clerestory with a short bank of shadow-casting slats.
  const raised=[f.P(-7.2,20.79),f.P(7.5,20.79),f.P(7.5,50.41),f.P(-7.2,50.41)];
  put(m.metal,hollowParapet(raised,31.9,32.23,0,.19));
  bar(m.stone,.15,38.5,31.9,5.72,.34,14.6);
  // Small, light service roof beside the darker rear clerestory.
  bar(m.metal,-4.8,32.4,31.9,3.31,.65,6.2);
  bar(m.ivory,-4.8,32.4,32.55,3.58,.14,6.55);
  for(const v of [27.4,30,32.6,35.2,37.8,40.4])
    bar(m.dark,5.08,v,31.9,2.6,.14,.24);
  bar(m.glass,.15,38.5,32.24,5.27,.16,14.18);
  for(let j=-4;j<=4;j++) bar(m.metal,.15,38.5+j*1.56,32.4,5.62,.12,.18);
  for(const side of [-1,1]) {
    bar(m.glass,side*7.11+.15,35.7,28.23,.16,2.49,23.42);
    for(let i=0;i<6;i++)bar(m.dark,side*7.28+.15,24.24+4.53*i,27.66,.59,3.92,.19);
  }
  put(m.dark,hollowParapet(b.ring,27.48,28.6,0,.19));
  bar(m.stone,.15,36,27.66,14.2,3.92,28);
  bar(m.glass,.15,21.88,27.80,13.78,2.9,.31);
  bar(m.dark,.15,35.6,31.58,14.7,.32,29.62);
  bar(m.dark,.2,17.52,27.66,11.7,1.04,1.3);
  bar(m.wood,.2,17.52,28.7,12,.13,1.48);
  for(const u of [-7,-3.5,0,3.5,7]) bar(m.dark,u,15.8,27.66,.16,3.14,.16);
  bar(m.stone,0,18.33,30.8,14.54,.29,5.9);
  for(const s of [-1,1]){
    bar(m.stone,s*6.94,8.4,27.66,1.38,.52,10.3);
    bar(m.dark,s*7.58,8.4,28.18,.18,.48,10.3);
    for(let j=0;j<3;j++) {
      const v=4.7+3.65*j;
      bar(m.dark,s*5.04,v,27.66,.28,.73,.3);
      bar(m.white,s*5.04,v,28.39,1.32,.1,1.32);
    }
    bed(s*5.44,1.53,5.76,27.66);
  }
  plant('artotel');
}

export function buildDafam(ctx,b,m) {
  const {f,put,bar,words,face,apron,bed,bays,plant,utility,ext,hollowParapet}=frontage(ctx,b,m);
  // The detected low return ov_03eed66da5 occupies the west of the
  // forecourt. Keep the arrival on its east, with through access to the doors.
  apron('dafam',5.2,25.2,16.1);
  bays(6,-6.5,4,[0,2]);
  bed(2.6,-12.45,4.46,.17,'palem');
  bed(12.7,-1.64,6.8);
  bed(-5.93,-3.2,1.94);
  put(m.white,ext([b.ring],PLINTH_EMBED_Y,23.75));
  // Double-height pointed heads above a pair of glazed portals and a narrower
  // stair opening, with a suspended metal canopy crossing the door pair.
  for(const [u,w] of [[-14.5,3.2],[-3.65,6.7],[4.3,6.7]]){
    const p=new THREE.Shape();
    p.moveTo(-w/2,0); p.lineTo(-w/2,4.55);
    p.quadraticCurveTo(-w*.47,6.14,0,8.64);
    p.quadraticCurveTo(w*.47,6.14,w/2,4.55);
    p.lineTo(w/2,0); p.closePath();
    face(m.glass,p,u,0,.17,.13);
    for(const s of [-1,1]) bar(m.stone,u+s*(w/2+.24),-.24,.17,.47,4.9,.56);
    bar(m.dark,u,-.16,.17,.13,8.5,.18);
    bar(m.dark,u,-.17,4.58,w+.1,.18,.19);
  }
  bar(m.dark,.32,-1.28,4.38,16.1,.29,2.74);
  for(const u of [-7.31,.32,7.94]) bar(m.dark,u,-.69,4.08,.19,.3,1.46);
  for(const u of [10.53,11.88,13.23,14.58])bar(m.glass,u,-.02,4.61,.69,3.26,.23);
  for(const u of [-18.52,-6.67,14.29,18.52]) {
    bar(m.white,u,-.31,9.62,.46,13.4,.69);
    for(const y of [13.68,18.38,23.02])bar(m.ivory,u,-.36,y,.84,.42,.74);
  }
  const disc=new THREE.Shape();
  disc.absellipse(0,0,1.6,1.34,0,Math.PI*2,false,0);
  face(m.blue,disc,-9.35,.03,6.07,.2);
  words(m.white,'dafam',-9.35,-.17,5.79,.65);
  for(const y of [9.33,14.1,18.8,23.63]) bar(m.stone,0,-.31,y,37.82,.29,.86);
  for(let row=0;row<3;row++){
    const y=9.72+4.68*row;
    for(const u of [-15.4,-11.66,-8.37,-5.04,-1.72,2.12,6.2,9.54,12.8,16.21]){
      const balcony=u===-15.4 || u===2.12 || u===16.21;
      const w=balcony ? 3.1 : 1.86;
      bar(m.glass,u,-.065,y+(balcony ? .18 : .72),w,balcony ? 3.28 : 2.58,.18);
      bar(m.dark,u,-.218,y+.85,.1,2.31,.13);
      if(!balcony) {
        bar(m.stone,u,-.24,y+.56,2.22,.16,.58);
        continue;
      }
      bar(m.stone,u,-.68,y,3.6,.18,1.52);
      bar(m.red,u,-.78,y+3.52,3.9,.24,1.78);
      for(const s of [-1,1]) {
        bar(m.red,u+s*1.81,-.59,y+3.12,.13,.4,1.25);
        bar(m.dark,u+s*1.65,-.7,y+1.18,.1,.1,1.39);
      }
      for(let j=-3;j<=3;j++)bar(m.dark,u+j*.54,-1.36,y+.18,.088,1,.12);
      bar(m.dark,u,-1.36,y+1.18,3.4,.1,.15);
    }
    for(const s of [-1,1]) for(let j=0;j<8;j++){
      const v=4.2+j*5.17, u=s*18.76-v*.0077;
      bar(m.glass,u,v,y+.66,.184,2.61,2.1);
      bar(m.stone,u,v,y+.43,.78,.23,2.48);
    }
    // Rear bays read from Theresia. Project onto the actual skew south
    // return so the sill and reveal do not hover outboard at either end.
    for(let j=-4;j<=4;j++){
      const v=46.28+j*.052;
      bar(m.glass,j*3.92,v+.1,y+.71,2.13,2.58,.23);
      bar(m.stone,j*3.92,v+.29,y+.48,2.52,.23,.69);
    }
    bar(m.ivory,-.25,46.39,y+3.7,36.72,.23,.91);
  }
  // Recessed access crown, visible from the north street.
  const crest = new THREE.Shape();
  crest.moveTo(-3.3,0); crest.quadraticCurveTo(0,3.59,3.3,0); crest.closePath();
  face(m.white,crest,1.5,.31,24.4,.38);
  utility(23.82);
  // Keep the utility and service decks distinct from the white cornice.
  put(m.metal,ext([b.ring],23.75,23.82));
  const stair=[f.P(-12,31),f.P(-3.7,31),f.P(-3.7,40),f.P(-12,40)];
  put(m.stone,ext([stair],23.82,25.19));
  put(m.white,hollowParapet(stair,25.19,25.47,.08,.19));
  bar(m.dark,-7.85,30.92,23.87,7.96,.91,.16);
  for(let j=0;j<3;j++)bar(m.metal,-7.85,30.84,24.02+j*.28,8,.105,.14);
  bar(m.stone,2.48,37,23.82,1.62,.06,15.34);
  // Light rear service roof offset from the smaller dark access stair.
  bar(m.stone,10.2,31.4,23.82,12.7,1.42,12.8);
  bar(m.ivory,10.2,31.4,25.24,13.15,.19,13.26);
  for(const x of [5.8,8.7,11.6,14.5])bar(m.metal,x,31.4,25.43,.13,.085,13.14);
  bar(m.stone,-1.015,36.97,23.82,5.37,.06,1.5);
  plant('dafam');
}

export function buildHongKongCafe(ctx,b,m) {
  const {f,put,bar,face,words,apron,bed,plant,ext}=frontage(ctx,b,m);
  // The small host is far behind the building line. A circular HC blade,
  // not an invented new frontage, identifies this yard from Jalan Sunda.
  apron('cafe',0,9.98,29.6);
  put(m.ivory,ext([b.ring],PLINTH_EMBED_Y,6.48));
  bar(m.glass,0,-.065,.17,8.9,5.58,.18);
  for(const u of [-4.41,-1.33,1.33,4.41]) bar(m.dark,u,-.351,.26,.17,5.76,.65);
  bar(m.wood,0,-.33,3.7,9.45,.48,.8);
  words(m.white,'HONG KONG CAFE',0,-.73,3.74,.39);
  bar(m.ivory,0,-1.41,3.35,9.7,.27,2.7);
  // Narrow shelter to the right of the central walk; preserve both
  // the Overture return to the west and the HC blade visible from Sunda.
  bar(m.ivory,3.55,-15,2.72,2.64,.18,11.3);
  for(const v of [-9.7,-15,-20.3])bar(m.dark,4.61,v,.17,.14,2.55,.14);
  for(const u of [-4.47,4.47])bar(m.dark,u,-2.35,.17,.19,3.18,.2);
  for(const u of [-3.06,3.06])bed(u,-3.94,3.32);
  for(const v of [-10,-16,-22]){
    bed(-3.93,v,1.62);
    bar(m.stone,3.97,v,.17,1.78,.16,3.63);
  }
  bed(.74,-24.35,4.6,.17,'ketapang_tier');
  const pole=-3.17;
  put(m.dark,ctx.LK.cyl(...f.P(pole,-27.35),.17,4.68,.105,.17,10));
  for(const [r,mat,v,depth] of [[1.05,m.red,-27.27,.27],[.88,m.white,-27.54,.14]]) {
    const badge=new THREE.Shape(); badge.absarc(0,0,r,0,Math.PI*2,false);
    face(mat,badge,pole,v,5.47,depth);
  }
  words(m.red,'HC',pole,-27.68,5.13,.68);
  // Preserve the extract's low pitched-roof classification (rf:1).
  const ridge=ctx.LK.frame(...f.P(0,12.5),f.a+Math.PI/2);
  bar(m.dark,0,12.5,6.48,10.32,.22,25.32);
  put(m.dark,ctx.LK.hip(ridge,-12.66,12.66,-5.16,5.16,6.7,8.42));
  bar(m.dark,0,12.5,8.38,.17,.16,15.05);
  for(const s of [-1,1]) for(const v of [4,8,12,16,20]) {
    bar(m.wood,s*4.98,v,.36,.24,6.12,.24);
    bar(m.glass,s*4.99,v+1.37,3.96,.18,1.54,2.22);
  }
  plant('cafe');
}

export function buildSundaBank(ctx,b,m) {
  const {f,put,bar,face,words,apron,bed,bays,plant,ext}=frontage(ctx,b,m);
  apron('bank',0,15.98,13.63);
  bays(-7.24,-5.63,3,[0,2]);
  bed(6.03,-3.72,3.3,.17,'palem');
  bed(-4.63,-1.39,5.51);
  put(m.stone,ext([b.ring],PLINTH_EMBED_Y,6.49));
  for(const [u,w] of [[-6.015,3.27],[-2.77,3.22],[.18,2.68],[3.065,3.09],[6.13,3.04]]) bar(m.glass,u,-.065,.17,w-.16,5.83,.13);
  for(const u of [-7.65,-4.38,-1.16,1.52,4.61,7.65]) bar(m.white,u,-.33,.28,.25,5.93,.77);
  bar(m.blue,0,-.57,3.22,16,1.42,.74);
  bar(m.blue,3.02,-1.53,3.02,4.28,.32,2.78);
  for(const u of [1.14,4.9])bar(m.metal,u,-2.51,.17,.14,2.85,.14);
  words(m.white,'mandiri',-3.3,-1.01,3.44,.76);
  const wave=new THREE.Shape();
  wave.moveTo(-1.03,0);
  for(let k=0;k<3;k++)wave.quadraticCurveTo(-.68+k*.69,.39,-.34+k*.69,0);
  wave.lineTo(.9,-.11);
  for(let k=2;k>=0;k--)wave.quadraticCurveTo(-.82+k*.69,.19,-1.17+k*.69,-.11);
  wave.closePath();
  face(m.gold,wave,-4.18,-.94,4.29,.09);
  // Glazed returns face the Sabang approach; the side party wall remains solid.
  for(let j=0;j<6;j++){
    const v=2.36+j*4.29, u=8-v*.014;
    bar(m.glass,u,v,.81,.20,4.82,3.56);
    bar(m.white,u,v,3.22,.86,.35,3.79);
  }
  // Aerial: low charcoal hipped cap with a pale return, not the default
  // flat roof with two identical condenser housings. Keep a closed soffit.
  const ridge=ctx.LK.frame(...f.P(-.19,14.57),f.a+Math.PI/2);
  put(m.ivory,ctx.LK.box(ridge,0,0,6.49,29.46,.24,16.82));
  put(m.dark,ctx.LK.hip(ridge,-14.73,14.73,-8.41,8.41,6.73,8.52));
  put(m.metal,ctx.LK.box(ridge,0,0,8.47,12.82,.17,.24));
  bar(m.ivory,5.94,-1.36,6.34,3.69,.22,2.68);
  for(const u of [4.3,7.57])bar(m.white,u,-.9,6.14,.17,.2,1.88);
  plant('bank');
}
