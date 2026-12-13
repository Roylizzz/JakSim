import * as THREE from 'three';
import { PLINTH_EMBED_Y, computeWallAlignedOBB, safeRoofBox } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { computeTreeInstanceScale } from '../vegetation/tree-clearance.js';
import { measure3DText } from './text-3d.js';

// Kav. 71: the old S. Widjojo building. Not KPF's taller Sequis Tower.
// References, orientation and inference limits: docs/research/scbd-sequis-center.md.
const BELT = 5.8, EAVE = 40.45;
const ROWS = 11 * 3; // three hoods per storey above the open ground level

// Each strip has a pinched, projecting lip between two folded shoulders.
// Its negative space exposes recessed glass. One mesh, six triangles per
// repeating unit, no duplicate back wall or individual extrusion per cell.
function shade(points, edge) {
  const bays = edge.n[0] < -.93 ? 7 : Math.round((edge.l - .4) / 2.20);
  const pitch = (edge.l - .4) / bays, rise = (EAVE - BELT) / ROWS;
  for (let i = 0; i < bays; i++) {
    const x = .2 + i * pitch;
    for (let j = 0; j < ROWS; j++) {
      const y = BELT + j * rise;
      const p = (t,d,h) => edge.fr.P3(x + t*pitch, d, y + h*rise);
      const a = p(0,.75,1), b = p(.24,0,.61), c = p(.76,0,.61), d = p(1,.75,1);
      const A = p(0,.75,0), B = p(.24,0,.39), C = p(.76,0,.39), D = p(1,.75,0);
      points.push(a,b,B,a,B,A, b,c,C,b,C,B, c,d,D,c,D,C);
    }
  }
}

// Extruded wordmark, including the angled q descender and triangular i
// accent on the first line of the local public/logos/sequis.png reference.
// No insurance strapline on this building. The planter lettering is white.
function wordmark(put, fid, label, f, u, v, y, h, m, planter=false) {
  const ink = planter ? m.white : m.pewter;
  const accent = planter ? m.white : m.accent;
  const words = [['Se',ink],['q',accent],['u',ink],['i',ink],['s',ink],['center',m.white]];
  const widths = words.map(([s]) => measure3DText(s,h,.015));
  let cursor = u + (widths.reduce((a,b)=>a+b,0) + .22*h)/2;
  const depth = .095*h;
  for (let i=0; i<words.length; i++) {
    const [s,mat] = words[i];
    if (s==='center') cursor -= .145*h;
    if (s==='i') {
      const mark = new THREE.Shape();
      mark.moveTo(-.08,.76); mark.lineTo(.28,1); mark.lineTo(.28,.76); mark.closePath();
      const g = new THREE.ExtrudeGeometry(mark,{depth:depth+.05,bevelEnabled:false});
      const [x,z] = f.P(cursor,v+.045);
      put(accent,g.scale(h,h,1).rotateY(Math.PI-f.a).translate(x,y,z));
      put(mat,new THREE.BoxGeometry(.18*h,.69*h,depth+.05).rotateY(-f.a)
        .translate(...f.P3(cursor-.18*h,v+.021-depth/2,y+.345*h)));
    } else {
      label(f,cursor-widths[i]/2,v,y,-1,s,h,depth,mat,fid,{track:.015,embed:.055});
    }
    cursor -= widths[i] + .015*h;
  }
}

export function buildSequisCenter(ctx,{fid,ring},m,label) {
  const {frame,box,ext,tris,edges,hollowParapet,safeInset} = ctx.LK;
  const put = (mat,g) => ctx.LMK.put(mat,g,fid);
  const {boxCx,boxCz,a} = computeWallAlignedOBB(ring);
  const site = frame(boxCx,boxCz,a);
  const shell = safeInset(ring,.68);
  const lobby = safeInset(ring,2.65);
  const pane = safeInset(ring,1.84);
  const B = (mat,f,...args) => put(mat,box(f,...args));
  put(m.pave,ext([shell],PLINTH_EMBED_Y,.22));
  put(m.glass,ext([lobby],.21,4.54));
  put(m.cream,ext([shell],4.52,BELT));
  put(m.glass,ext([pane],BELT-.03,EAVE+.04));
  const floors = safeInset(ring,1.24);
  for (let i=1;i<11;i++) {
    const y = BELT + i*(EAVE-BELT)/11;
    put(m.silver,ext([floors],y-.24,y+.24));
  }
  const folds=[];
  for (const e of edges(shell)) {
    const {fr:f,l} = e;
    if (l<5) continue;
    shade(folds,e);
    for (const x of [.22,l-.22]) B(m.cream,f,x,.56,BELT-.03,.42,EAVE-BELT+.08,1.25);
    const n = Math.ceil(l/7);
    for (let j=0;j<n;j++) B(m.cream,f,(j+.5)*l/n,1,PLINTH_EMBED_Y,.76,4.72,1.05);
    if (e.n[0]<-.93) {
      // Only the chamfer facing the bank has the top and lobby lettering.
      wordmark(put,fid,label,f,l/2,-.015,EAVE+.43,.92,m);
      wordmark(put,fid,label,f,l/2,-.015,4.88,.74,m);
      B(m.dark,f,l/2,1.9,.2,4.53,3.81,.24);
      B(m.cyan,f,l/2,1.76,.23,3.94,3.47,.12);
      for(const dx of [-1.9,0,1.9]) B(m.fin,f,l/2+dx,1.65,.22,.13,3.51,.2);
      B(m.wood,f,l/2,1.29,3.7,5.45,.68,1.54);
      B(m.warm,f,l/2,.81,3.65,4.28,.08,.11);
    }
  }
  put(m.cream,tris(folds));

  // Level service deck, closed upstand, continuous planted margin, paired
  // stair/lift cheeks around the darker recessed louvres of the overrun.
  put(m.roof,ext([safeInset(ring,.97)],EAVE-.02,EAVE+.4));
  put(m.cream,hollowParapet(shell,EAVE,42,0,.46));
  const shrubs=[];
  function bed(f,u,v,y,w,d,top,tree=0) {
    B(m.pewter,f,u,v,y,w,top-y,d);
    B(m.soil,f,u,v,top-.02,w-.21,.07,d-.21);
    const count = Math.max(1,Math.floor(w/.94));
    for (let i=0;i<count;i++) {
      const [x,z]=f.P(u+((i+.5)/count-.5)*(w-.2),v);
      shrubs.push([x,top+.05,z,i*1.85,.9,.55+.13*(i%3),.75,.18,.37,.13,'shrubPucuk']);
    }
    if(tree) {
      const [x,z]=f.P(u,v);
      (ctx.state.EXTRA_TREES ||= []).push([x,z,'ketapang_tier',tree/computeTreeInstanceScale(0,ctx.hj(x,z)),.46,2,top+.05]);
    }
  }
  for (const e of edges(shell,8)) {
    bed(e.fr,e.l/2,1.24,EAVE+.35,e.l-3.4,1.23,41.68);
  }
  // A pale, separately supported roof strip above the greenery, not a
  // glowing solid lid. The interior of the deck stays open for access.
  const lantern = safeInset(ring,2.82);
  put(m.cream,hollowParapet(lantern,42.64,43.02,0,.55));
  for (const e of edges(lantern,6)) {
    const n = Math.ceil(e.l / 7.5);
    for (let i=0;i<n;i++) B(m.cream,e.fr,(i+.5)*e.l/n,.26,EAVE+.34,.44,1.92,.41);
  }
  const rb = safeRoofBox(ring,{maxW:10,maxD:23,margin:3.4});
  if (rb) {
    const r = frame(rb.cx,rb.cz,rb.ang);
    const deck = EAVE+.4;
    B(m.cream,r,0,0,deck-.05,rb.pw,1.05,rb.pd);
    B(m.roof,r,0,0,deck+.96,rb.pw-.56,.1,rb.pd-.56);
    for (const s of [-1,1]) {
      B(m.cream,r,0,s*rb.pd*.32,deck+.98,rb.pw,4.72,rb.pd*.18);
      B(m.silver,r,0,s*rb.pd*.32,deck+5.66,rb.pw+.15,.18,rb.pd*.18+.17);
      B(m.dark,r,0,s*rb.pd*.32,deck+5.8,rb.pw*.36,.22,rb.pd*.09);
      B(m.fin,r,1,s*rb.pd*.32,deck+5.96,.08,1.46,.08);
      B(m.char,r,s*rb.pw*.416,0,deck+1.02,.27,3.65,rb.pd*.49);
      for (let i=0;i<6;i++) B(m.fin,r,s*rb.pw*.44,0,deck+1.32+i*.55,.28,.16,rb.pd*.46);
    }
    B(m.cream,r,0,0,deck+4.63,rb.pw*.89,.36,rb.pd*.49);
  }

  // w458017612 is a *live drive* between the glazed entrance and the
  // public forecourt. Land the walk on either side; no paved-over lane.
  const S = (mat,...dims) => B(mat,site,...dims);
  const slab = (mat,pts,y0,y1) => put(mat,ext([pts.map(p=>site.P(...p))],y0,y1));
  registerParcelExclusion(ctx,...site.P(-9,-51.5),9,8.6,a,'sequis-center-arrival');
  slab(m.pave,[[-18.1,-59.8],[.14,-61.2],[1.33,-44.6],[-17.25,-42.85]],PLINTH_EMBED_Y,.216);
  slab(m.pave,[[-16.5,-36.45],[-2.6,-37.6],[-2.55,-30],[-11.55,-23.8],[-15,-24.5]],PLINTH_EMBED_Y,.204);
  // Approach from the NE along Sudirman: a canopy returns down the
  // east edge of the raised letter bed. Do not span the two live drives.
  const kerb = frame(...site.P(-11.57,-58.87),a-.079);
  bed(kerb,0,0,.19,10.6,1.88,.94);
  wordmark(put,fid,label,kerb,-1.6,-.95,.427,.46,m,true);
  for (const u of [-13.81,-7.95]) bed(site,u,-53,.19,4.36,3.9,.52,.54);
  for (const u of [-3.85,-.42]) {
    for (const v of [-58.6,-52.2,-45.47]) S(m.cream,u,v,PLINTH_EMBED_Y,.24,4.51,.31);
    S(m.fin,u,-52,4.24,.29,.34,15.8);
  }
  S(m.cyan,-2.135,-52,4.51,3.92,.14,15.73);
  for (let i=0;i<=8;i++) S(m.cream,-2.135,-59.78+1.94*i,4.4,4.09,.29,.115);
  for (const u of [-3.62,-.65]) S(m.silver,u,-51.85,.199,.14,.053,15.95);
  // Glazed reception booth set back from the public walk and approach.
  S(m.cream,-14.48,-46.8,.2,4.21,.62,3.23);
  S(m.glass,-14.48,-46.8,.8,3.3,2.31,2.3);
  for (const du of [-1.77,1.77]) for (const dv of [-1.29,1.29])
    S(m.cream,-14.48+du,-46.8+dv,.75,.23,2.4,.28);
  S(m.cream,-14.48,-46.8,3.08,5.08,.35,3.94);
  S(m.roof,-14.48,-46.8,3.4,4.66,.12,3.48);
  // Flush paving inlays, not a third vehicular lane. Ground slots and
  // curb-side guides finish on their respective sides of the crossing.
  for (const v of [-57.5,-54.3,-51.1,-47.9,-44.7]) S(m.silver,-2.135,v,.203,2.89,.044,.24);
  for (let i=0;i<4;i++) S(m.pewter,-9.5,-35.33+.15*i,.2,11.09,.037,.065);
  ctx.streetStreamer.enqueueShrubs('sequis-center',shrubs);
}
