import { CIDENG_WORKS_PAVING } from './cideng-thamrin-plan.js';
import * as THREE from 'three';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { PLINTH_EMBED_Y, ringSignedArea, safeInset } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

// West Thamrin: positive Z south. See docs/research/cideng-thamrin.md.
// No synthetic road/extruded canal: the city already owns both banks.
function site(ctx, fid, name) {
  const { box, ext, frame }=ctx.LK, axis=frame(0,0,0);
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  const bar=(m,x,z,y,w,h,d)=>put(m,box(axis,x,z,y,w,h,d));
  const slab=(m,r,y,h)=>put(m,ext([r],y,h));
  const trees=ctx.state.EXTRA_TREES ||= [];
  const shrub=[];
  function shrubs(x,z,y,n,pitch,heading,rough=0) {
    for(let i=0;i<n;i++) {
      const seed=ctx.hj?.(x+i,z)??.5;
      const s=(i-(n-1)/2)*pitch;
      const v=rough*(seed-.5);
      const species=seed<.43?'shrubGrass':seed<.7?'shrubPucuk':'shrub';
      shrub.push([x+s*Math.cos(heading)-v*Math.sin(heading),y,z+s*Math.sin(heading)+v*Math.cos(heading),
        heading+.22*seed,Math.min(1.65,pitch+.25),.49+.54*seed,.97+.42*seed,
        .14+seed*.12,.32+seed*.14,.11+.05*seed,species]);
    }
  }
  function flush() {
    if (!shrub.length) return;
    if (ctx.streetStreamer?.enqueueShrubs) {
      for(let i=0;i<shrub.length;i+=240) ctx.streetStreamer.enqueueShrubs(name+'-'+i,shrub.slice(i,i+240));
    } else (globalThis.__EXTRA_SHRUBS||=[]).push(...shrub);
  }
  return {put,bar,slab,trees,shrubs,flush};
}

// Three diagonally interlocked red links, traced in relief from the existing
// public/logos/lippo.png. The brand is on a low planted wall, not the roof.
function lippoMark(put,mat,x,y,z) {
  const s=new THREE.Shape();
  s.moveTo(0,0).bezierCurveTo(-.39,0,-.62,.34,-.62,.64)
    .bezierCurveTo(-.62,1.08,-.12,1.48,.33,1.19)
    .bezierCurveTo(.52,1.08,.58,.85,.43,.65).lineTo(.1,.18)
    .bezierCurveTo(.04,.08,-.03,.05,-.1,.03).lineTo(0,0);
  const hole=new THREE.Path();
  hole.moveTo(-.16,.22).lineTo(.26,.84)
    .bezierCurveTo(.36,.99,.15,1.2,-.08,1.16)
    .bezierCurveTo(-.56,1.08,-.7,.46,-.32,.19).quadraticCurveTo(-.24,.13,-.16,.22);
  s.holes.push(hole);
  for (let i=0;i<3;i++) {
    const g=new THREE.ExtrudeGeometry(s,{depth:.095,bevelEnabled:false,curveSegments:6});
    put(mat,g.rotateY(Math.PI/2).translate(x+.017*i,y,z+.76*(1-i)));
  }
}

export function buildLippoThamrin(ctx,{ring,fid},m) {
  const {edges,hollowParapet,box}=ctx.LK;
  const {put,bar,slab,trees,shrubs,flush}=site(ctx,fid,'lippo-thamrin');
  // Preserve the measured ring, softening only the convex west corners
  // of the southern bay. The east front and the short re-entrant steps
  // around the lift cores are straight on both maps and the floor plan.
  const source=ringSignedArea(ring)>0?ring:[...ring].reverse();
  const outline=source.flatMap(([x,z],i)=>{
    if(x>-559 || z<644.5)return [[x,z]];
    const blend=step=>{
      const [px,pz]=source[(i+step+source.length)%source.length];
      const t=Math.min(.33,1.86/Math.hypot(px-x,pz-z));
      return [x+t*(px-x),z+t*(pz-z)];
    };
    const a=blend(-1),b=blend(1);
    return [a,[(a[0]+2*x+b[0])/4,(a[1]+2*z+b[1])/4],b];
  });
  const front=edges(outline,30).find(e=>e.n[0]>.95);
  if (!front) throw new Error('Lippo Thamrin: missing east facade');
  const {fr,l}=front;
  const strip=(mat,...args)=>put(mat,box(fr,...args));
  const base=safeInset(outline,.53), glass=safeInset(outline,.47);
  slab(m.dark,outline,PLINTH_EMBED_Y,.49);
  slab(m.glass,base,.49,6.5);
  slab(m.trim,outline,6.5,6.83);
  slab(m.glass,glass,6.83,55.32);
  // At the upper edge the metal sun fins project over narrow joint
  // strips. Some stop high above the lobby, others descend to its edge.
  const north=edges(outline,10).find(e=>e.n[1]<-.95&&e.a[1]<609);
  for(const e of edges(outline,5.6)) {
    const count=Math.round(e.l/2.09),east=e.n[0]>.95, corner=e.n[1]<-.95&&e.a[1]<609;
    for(let i=0;i<count;i++) {
      const u=(i+.5)*e.l/count;
      const sill=(east&&u<18.3)||corner ? 18.67 : 6.84;
      if(east||corner) {
        const y=Math.max(sill,[6.84,30,7.1,36.8,9.3,24.1,34.8,7.1][i%8]);
        put(m.dark,box(e.fr,u,.432,sill,.084,55.35-sill,.14));
        put(m.trim,box(e.fr,u,.148,y,.113,55.35-y,.428));
      } else put(m.dark,box(e.fr,u,.295,7.03,.125,48.34,.62));
      if (e.l>11&&!corner) put(m.trim,box(e.fr,u,.26,.49,.13,6.01,.61));
    }
    if(east||corner){
      if(east)put(m.trim,box(e.fr,e.l/2+.1,.258,3.2,e.l-1.12,.81,.39));
      for(let y=10.22;y<55;y+=3.45)put(m.shadow,box(e.fr,e.l/2,.4,y,e.l-.86,.051,.21));
    }
  }
  // Wrap the horizontal blades through the measured north corner, not
  // along global X. Leave the original glazing visible through the blades.
  for(const [e,u,w] of [[front,9.485,17.8],[north,north.l/2+.18,north.l+.36]]) {
    for(let i=0;i<21;i++) {
      const y=6.97+.57*i;
      put(m.dark,box(e.fr,u,.075,y,w,.167,.86));
      put(m.trim,box(e.fr,u,-.33,y+.127,w-.14,.111,.17));
    }
    for(let i=0;i<=4;i++)put(m.shadow,box(e.fr,u+(i/4-.5)*(w-.55),.36,6.83,.088,11.84,.29));
  }
  slab(m.trim,outline,55.32,55.66);
  slab(m.stone,safeInset(outline,.39),55.66,55.84);
  put(m.trim,hollowParapet(outline,55.66,57,0,.33));
  // Aerial: an open centre and three small plant strips following the
  // stepped western cores. Equipment heights/types are estimated.
  for(const [x,z,w,d] of [[-557.8,655,4.7,10.2],[-549,636,8.4,5.4],[-548,619.2,5.8,4.6]]){
    bar(m.dark,x,z,55.84,w,.19,d);
    if(d>w) {
      for(const zz of [z-2.3,z+2.3]) {
        bar(m.trim,x,zz,56.03,3.4,1.27,3.8);
        for (let i=0;i<6;i++) bar(m.dark,x,zz-1.2+i*.48,57.3,2.68,.08,.19);
      }
    } else {
      bar(m.trim,x,z,56.03,w-.28,.82,d-.28);
      for(const dx of [-w/4,w/4]){
        put(m.shadow,ctx.LK.cyl(x+dx,z,56.85,.17,1.12,1.12,12));
        put(m.dark,ctx.LK.cyl(x+dx,z,57.02,.1,.88,.88,12));
        put(m.trim,ctx.LK.cyl(x+dx,z,57.12,.1,.18,.18,8));
      }
    }
  }
  // Northern shoulder: the apron connects to w1034692256 (loop to
  // w1106890735/736). No parking painted on top of it or over the sidewalk.
  registerParcelExclusion(ctx,-540.6,600.8,10.54,6.96,0,'lippo-north');
  registerParcelExclusion(ctx,-531.4,636.6,3.9,32.6,0,'lippo-front');
  slab(m.paver,[[-549.35,593.32],[-535.53,593.32],[-535.53,608.39],[-547.5,607.9],[-549.35,607.9]],PLINTH_EMBED_Y,.215);
  // Continue the paved forecourt to the northern loop. The metal
  // porte-cochère straddles the arrival; piers and planted edges leave
  // the centre and the turn off the service lane unobstructed.
  bar(m.shadow,-541.6,599.27,.215,8.69,.049,11.84);
  bar(m.stone,-541.6,606.45,.215,9.59,.18,2.52);
  bar(m.dark,-541.6,607.85,.395,4.83,.064,2.64);
  const portal=(mat,...dims)=>put(mat,box(north.fr,...dims));
  for(const offset of [-5.35,-3.46,-2.35,2.35,3.46,5.35])
    portal(m.trim,north.l/2+offset,.27,.429,.145,4.604,.6);
  portal(m.trim,north.l/2,.17,3.25,11.53,.3,.52);
  portal(m.dark,north.l/2,.12,3.55,5,.29,.49);
  for(const x of [-546.46,-536.73]) {
    bar(m.trim,x,597.7,.215,.27,4.705,.27);
    bar(m.trim,x,602.84,4.92,.23,.22,11.09);
    bar(m.stone,x,599.64,.215,.28,.093,11.68);
  }
  bar(m.trim,-541.6,602.81,5.14,11.7,.2,11.13);
  bar(m.shadow,-541.6,602.66,5.34,11.15,.10,10.75);
  for(let i=0;i<6;i++)bar(m.trim,-546.91+i*2.1,602.66,5.44,.09,.075,10.75);
  for(let i=0;i<16;i++)bar(m.shadow,-545.94+i*.58,602.69,5.05,.18,.09,10.65);
  bar(m.dark,-548.26,601.41,.215,1.86,.35,10.76);
  bar(m.soil,-548.26,601.41,.565,1.7,.08,10.55);
  shrubs(-548.26,601.41,.645,13,.78,Math.PI/2,.35);
  const edge=(u,v)=>fr.P(u,v);
  slab(m.paver,[edge(-8.2,-8.5),edge(l+.3,-8.5),edge(l+.3,-.06),edge(-8.2,-.06)],PLINTH_EMBED_Y,.186);
  strip(m.dark,l*.5,-3.46,.186,l+.27,1.39,2.86);
  strip(m.soil,l*.5,-3.46,1.576,l-.03,.097,2.57);
  const [sx,sz]=edge(6.07,-4.89);
  put3DText(ctx.LMK,m.white,'LIPPO THAMRIN',sx,.868,sz,front.n[0],front.n[1],.915,.12,fid,.108,.075);
  const [mx,mz]=edge(12.65,-4.91);
  lippoMark(put,m.red,mx,.65,mz);
  const [bx,bz]=edge(l*.5,-3.42);
  shrubs(bx,bz,1.673,60,.96,fr.a,.34);
  for(const u of [-4,4.8,15.8,24.1,32.9,41.7,50.3,58.1]){
    strip(m.dark,u,-6.5,.186,1.74,.045,1.77);
    trees.push([...edge(u,-6.5),'ketapang_tier',.87+(ctx.hj?.(u,92)??.5)*.16,1.1,2,.231]);
  }
  flush();
  if (ctx.FT?.[fid]) Object.assign(ctx.FT[fid],{top:57.38,hTxt:'57 m',hSrc:'OpenStreetMap w851599142'});
}

export function buildCidengFrontage(ctx,m) {
  const fid=ctx.addFeat('m',{id:'indonesia1_east_works',n:'Indonesia One · Pelataran proyek',t:'construction',h:5.4,
    hNote:'Batas proyek dari OSM. Susunan bangunan sementara dan vegetasi merupakan perkiraan.'},[-571,742],5.4);
  const {bar,slab,trees,shrubs,flush}=site(ctx,fid,'indonesia1-east');
  const {frame,box}=ctx.LK;
  const noTree=ctx.CUSTOM_NO_TREE_RECTS||=[];
  noTree.push(...CIDENG_WORKS_PAVING);
  registerParcelExclusion(ctx,-560.6,738.7,32.7,11.8,0,'indo1-north-yard');
  registerParcelExclusion(ctx,-558.1,839.16,29.76,5.46,0,'indo1-mrt-B');
  // Broken hoarding line behind w537312091. Both the mapped private
  // service road and the modelled southern return have clear throats.
  function fence(a,b) {
    const f=frame(...a,Math.atan2(b[1]-a[1],b[0]-a[0])),d=Math.hypot(b[0]-a[0],b[1]-a[1]);
    const n=Math.ceil(d/3.15);
    const run=(mat,...args)=>ctx.LMK.put(mat,box(f,...args),fid);
    run(m.dark,d/2,0,PLINTH_EMBED_Y,d,.49,.29);
    for(let i=0;i<n;i++) run(m.trim,d*(i+.5)/n,0,.34,d/n-.084,1.78,.106);
    run(m.shadow,d/2,0,2.12,d,.112,.174);
    for(let i=0;i<=n;i++) run(m.shadow,d*i/n,0,.34,.084,1.78,.184);
  }
  fence([-529.45,680],[-530.9,747.7]);
  fence([-530.78,757.7],[-528.92,820]);
  fence([-530.9,747.7],[-539.6,747.95]);
  fence([-530.78,757.7],[-539.9,758.15]);
  // April 2026 construction polygon w476945496, including two exposed
  // rectangles in the aerial. No 7 m high row of tiled houses across it.
  slab(m.stone,[[-613.4,728.3],[-532.4,728.3],[-532.4,747.45],[-598,750.38],[-605,741.5],[-613.4,741.5]],PLINTH_EMBED_Y,.142);
  function frameBay(x,z,w,d,depth) {
    // Open temporary structure with exposed uprights and a recessed floor.
    bar(m.shadow,x,z,.142,w,.208,d);
    const n=Math.ceil(w/4.86);
    for (const sign of [-1,1]) {
      const px=x+sign*(w/2-.12),pz=z+sign*(d/2-.12);
      bar(m.stone,x,pz,.35,w,.68,.21);
      bar(m.stone,px,z,.35,.21,.68,d-.5);
      for(let i=0;i<=n;i++)bar(m.stone,x+(w-.24)*(i/n-.5),pz,1.03,.2,depth-1.03,.22);
      bar(m.trim,x,pz,depth,w,.21,.26);
      bar(m.trim,px,z,depth,.25,.21,d-.52);
    }
    for(let i=1;i<n;i++)bar(m.shadow,x+(w-.24)*(i/n-.5),z,depth,.12,.16,d-.52);
  }
  frameBay(-580.17,733.3,19.7,6.33,4.3);
  frameBay(-535.65,737.93,5.6,9.42,3.8);
  // Thin low work canopy, open underneath, not an invented tenant.
  for(const x of [-589,-581,-573,-565])for (const z of [741.7,746.45])
    bar(m.dark,x,z,.142,.19,3.3,.19);
  bar(m.trim,-577,744,3.442,25.5,.23,6.47);
  for(let i=0;i<11;i++)bar(m.shadow,-589+i*2.4,744,3.672,.06,.07,6.48);
  // OSM n11871166079 sits in the east end of w492893119. The MRT kit
  // owns the stair and sign, we own only the link to the public footway.
  bar(m.paver,-529.56,838.68,PLINTH_EMBED_Y,9.28,.363,7.48);
  bar(m.tactile,-529.42,838.68,.213,9.01,.044,.34);
  for(let i=-1;i<=1;i++)bar(m.tactile,-533.61,838.68+i*.34,.257,.46,.04,.28);
  // Vegetated banks: no new water geometry. Keep the open centre of the
  // western strip; the east block reads as dense scrub, not a public park.
  // The baked surf atlas still carries the 2017 office apron. Ground
  // cover follows the irregular edge of the grove inside the new yard.
  slab(m.grass,[[-592,761],[-566,760],[-542,765],[-534,774],
    [-532,792],[-536,815],[-554,821],[-587,819],[-592,809]],PLINTH_EMBED_Y,.086);
  const bank=ctx.REC?.w?.find(r=>r.id==='w28908008');
  if(bank) {
    const path=new ctx.PL(ctx.pts2(bank.p));
    for(let s=0;s<path.L;s+=3.1) {
      const [x,z,tx,tz]=path.at(s);
      if (z<668 || z>834) continue;
      const f=frame(x,z,Math.atan2(tz,tx)),seed=ctx.hj?.(x,z)??.5;
      const setback=(bank.w||7.5)/2+3.98;
      shrubs(...f.P(0,-setback),.08,3,1.12,f.a,.9);
      if (s%12.4<3.1) trees.push([...f.P(0,-setback-2.6),'angsana',.78+.24*seed,1.2,2,.08]);
      if(z<716) shrubs(...f.P(0,setback),.08,3,1.1,f.a,.75);
    }
  }
  for(const [x,z] of [[-579,685],[-586,694],[-594,709],[-606,717],[-579,710],[-573,719],
      [-554,715],[-541,703],[-536,712],[-545,723],[-565,694],[-556,685],
      [-587,767],[-578,762],[-569,770],[-556,765],[-545,767],[-536,774],[-551,779],
      [-588,785],[-589,799],[-583,809],[-575,817],[-562,809],[-550,814],[-538,804],[-536,785],
      [-560,780],[-581,785],[-573,791],[-562,798],[-580,799],[-570,805],[-567,790],[-554,787],[-578,795],[-567,799],[-545,794],[-538,816]]) {
    const seed=ctx.hj?.(x,z)??.5;
    trees.push([x,z,seed<.25?'glodokan':seed<.6?'ketapang_tier':'angsana',.84+seed*.24,1.05,2,.08]);
    for (const sign of [-1,1])
      shrubs(x+sign*1.8,z+1.91,.08,4,1.22,sign*.56+seed,1.8);
  }
  flush();
}
