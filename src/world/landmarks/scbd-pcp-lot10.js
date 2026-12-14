import * as THREE from 'three';
import { PLINTH_EMBED_Y, createEdgeFrame, dominantWallAngle, ringCentroid, strutBetween } from '../arch/tectonic-kernel.js';
import { buildPcpLeisureDeck, buildPcpArrivalName } from './scbd-pcp-terrace.js';

// Pacific Century Place, Lot 10. See docs/research/scbd-pcp-lot10.md.
// H. Ito (Takenaka), Steel Construction Today & Tomorrow 73, Table 1, Figs 1–3.
// Distinguish the office plate from the outer shade line and the taller base.
export const PCP_HEIGHT = 209.25;
const HALF_X=45.5/2, HALF_Z=55.1/2, CLUB=31.5, OFFICE=36;
const rect=(f,x,z)=>[[-x,-z],[x,-z],[x,z],[-x,z]].map(p=>f.P(...p));

// The photographs show the orange arrow inside the D, and the red arc above
// the second half of citi. Cut these profiles directly, with no backing decal.
function channel(ctx,fid,m,f,u,v,y,face,name,h){
  const [x,z]=f.P(u,v);
  const [nx,nz]=face==='east'?f.u:f.v;
  const edge=createEdgeFrame(x,z,nz,-nx,nx,nz,y);
  const width=name==='FWD'?2.54:1.86;
  const put=(mat,g)=>ctx.LMK.put(mat,edge.toWorldGeo(g),fid);
  const path=points=>new THREE.Shape(points.map(([a,b])=>new THREE.Vector2(a,b)));
  const glyph=(shape,mat=m.white)=>{
    const g=new THREE.ExtrudeGeometry(Array.isArray(shape)?path(shape):shape,{
      depth:Math.min(.208,h*.051),bevelEnabled:false,curveSegments:6,
    });
    put(mat,g.scale(h,h,1).translate(-width*h/2,0,-.045));
  };
  for(const k of [.25,.68]){
    for(const a of [-.37,0,.37]){
      put(m.dark,new THREE.BoxGeometry(.08*h,.049*h,.94).translate(width*h*a,h*k,-.533));
    }
    put(m.dark,new THREE.BoxGeometry(width*h,.041*h,.18).translate(0,h*k,-.115));
  }
  if(name==='FWD'){
    glyph([[0,0],[.148,0],[.148,.42],[.61,.42],[.61,.57],[.148,.57],[.148,.85],[.613,.85],[.613,1],[0,1]]);
    glyph([[.66,1],[.812,1],[.98,.3],[1.14,1],[1.28,1],[1.46,.3],[1.61,1],[1.768,1],[1.54,0],[1.39,0],[1.21,.67],[1.05,0],[.90,0]]);
    const d=new THREE.Shape().moveTo(1.835,0).lineTo(2.034,0);
    d.bezierCurveTo(2.7,0,2.7,1,2.034,1).lineTo(1.835,1).lineTo(1.835,.85).lineTo(2.034,.85);
    d.bezierCurveTo(2.5,.85,2.5,.15,2.034,.15).lineTo(1.835,.15);
    glyph(d);
    glyph([[1.847,.224],[2.12,.50],[1.847,.776]],m.orange);
  }else{
    const c=new THREE.Shape();
    c.absarc(.36,.35,.35,.72,Math.PI*2-.72,false);
    c.absarc(.36,.35,.216,Math.PI*2-.72,.72,true);
    glyph(c);
    for(const a of [.777,1.685]){
      glyph([[a,0],[a+.136,0],[a+.136,.69],[a,.69]]);
      glyph([[a,.777],[a+.136,.777],[a+.136,.908],[a,.908]]);
    }
    const t=new THREE.Shape().moveTo(1.03,.56).lineTo(1.03,.69).lineTo(1.14,.69)
      .lineTo(1.14,.814).lineTo(1.28,.94).lineTo(1.28,.69).lineTo(1.50,.69)
      .lineTo(1.50,.56).lineTo(1.28,.56).lineTo(1.28,.224)
      .quadraticCurveTo(1.28,.073,1.50,.16).lineTo(1.52,.032)
      .quadraticCurveTo(1.14,-.095,1.14,.2).lineTo(1.14,.56);
    glyph(t);
    const arc=new THREE.Shape().moveTo(.632,.982).quadraticCurveTo(1.29,1.685,1.958,.982)
      .lineTo(1.78,.982).quadraticCurveTo(1.29,1.45,.815,.982);
    glyph(arc,m.red);
  }
}

// The apron enters the canopy on the west. The east walk in scbd-site-kit
// starts at x=-2080.5. Join that paving, not the asphalt on either side.
function arrivals(ctx,fid,m,f,n,s) {
  const {LMK,LK}=ctx;
  const put=(mat,g)=>LMK.put(mat,g,fid);
  const bar=(mat,u,v,y,w,h,d)=>put(mat,LK.box(f,u,v,y,w,h,d));
  const plan=[[-21.2,n],[21.2,n],[21.2,-7],[18.3,-7],[18.3,7],[21.2,7],
    [21.2,s],[-21.2,s],[-21.2,9.4],[-17.4,9.4],[-17.4,-9.4],[-21.2,-9.4]].map(p=>f.P(...p));
  put(m.lobbyGlass,LK.ext([plan],.18,8.85));
  // Cross mullions and pilasters return onto the end elevations. The long
  // ground plane reads as individual bays even from the south service lane.
  for(const [v,sign] of [[n,-1],[s,1]]){
    for(let i=-5;i<=5;i++){
      const pier=i%3===0;
      bar(pier?m.stone:m.dark,i*3.54,v+sign*.075,.185,pier ? .72 : .118,8.67,pier ? .59 : .18);
    }
    bar(m.silver,0,v+sign*.121,4.42,42.35,.19,.25);
  }
  // Tie the separate OSM slats to the slab; the roof is inset on both
  // sides of the shared quantised edge and otherwise appears to float.
  for(const v of [-21.6,-10.8,0,10.8,21.6]){
    bar(m.silver,-23.68,v,8.05,3.23,.84,.34);
  }
  const beds=[];
  for(const side of [-1,1]){
    const west=side<0, inner=west?17.4:18.3, halfDoor=west?9.4:7;
    const outer=west?30.25:(-2080.5-f.cx)/f.u[0];
    const apron=[[inner,-halfDoor],[21.2,-halfDoor],[21.2,-25],
      [outer-.4,-25],[outer,-22],[outer,22],[outer-.4,25],[21.2,25],
      [21.2,halfDoor],[inner,halfDoor]].map(([a,b])=>f.P(side*a,b));
    // Stop the east edge exactly at the old stone promenade without overlap.
    if(!west) for(const p of apron)if(p[0]>-2082)p[0]=-2080.5;
    put(m.stone,LK.ext([apron],PLINTH_EMBED_Y,.22));
    for(const v of [-21.6,-10.8,10.8,21.6]){
      const [x,z]=f.P(side*22.68,v);
      put(m.stone,LK.cyl(x,z,.22,8.67,.71,.71,10));
      put(m.silver,LK.cyl(x,z,.22,.24,.76,.76,10));
    }
    for(const v of [-5.45,5.45]){
      bar(m.stone,side*(inner+.32),v,.22,.73,8.64,1.04);
      bar(m.silver,side*(inner+.77),v,.25,.25,5.24,.54);
    }
    for(const v of [-3.3,-1.65,0,1.65,3.3])bar(m.silver,side*(inner+.09),v,.22,.27,4.04,.113);
    bar(m.silver,side*(inner+1.03),0,4.25,2.19,.245,9.8);
    bar(m.light,side*(inner+2.04),0,4.15,.092,.105,9.2);
    for(const v of [-23,-17,-13,13,17,23])bar(m.dark,side*21.28,v,.24,.21,8.61,.135);
    // A pair of low planted shoulders, clear of the central wheelchair route.
    for(const v of [-16.2,16.2]){
      const u=side*(west?27.05:24.92);
      bar(m.stone,u,v,.22,1.34,.46,7.34);
      bar(m.soil,u,v,.677,1.10,.054,7.12);
      for(let j=-4;j<=4;j++){
        const [x,z]=f.P(u+.11*Math.sin(j),v+.75*j);
        beds.push([x,.731,z,j*.44,.76,.67,.79,.21,.38,.19,j%2?'shrubGrass':'shrubPucuk']);
      }
    }
  }
  ctx.streetStreamer?.enqueueShrubs('pcp-apron',beds);
}

// Sole owner of the entire lower volume. The tower's OSM footprint is
// contained by this podium. Starting a second tower at grade hid the lobby.
export function buildPcpBase(ctx,{fid,ring},m,putFrame3DText) {
  const {LK,LMK}=ctx;
  const f=LK.frame(...ringCentroid(ring),dominantWallAngle(ring));
  const vs=ring.map(([x,z])=>(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1]);
  const n=Math.min(...vs),s=Math.max(...vs);
  // The lobby follows the office grid, not the asymmetrical south apron.
  const lobby=LK.frame(...f.P(0,n+34.8),f.a);
  arrivals(ctx,fid,m,lobby,-32.6,s-n-37);
  const put=(mat,g)=>LMK.put(mat,g,fid);
  put(m.dark,LK.ext([ring],PLINTH_EMBED_Y,.187));
  put(m.stone,LK.ext([LK.safeInset(ring,.06)],8.81,9.23));
  put(m.dark,LK.ext([LK.safeInset(ring,.68)],9.2,CLUB));
  // Screened parking, not more office glass. Keep the deep shadow pocket
  // behind the fascia; FWD sits at the right end of the upper screen.
  for(let j=0;j<=8;j++){
    const y=9.27+2.73*j;
    put(m.silver,LK.hollowParapet(ring,y,y+.29,0,1.08));
  }
  put(m.dark,LK.hollowParapet(ring,CLUB-.25,CLUB+1.15,0,.56));
  put(m.silver,LK.hollowParapet(ring,CLUB+1.15,CLUB+1.27,0,.57));
  // Sample the *actual* wall edges, which are independently quantised.
  for(const {a,b,l} of LK.edges(ring,36)){
    const east=(a[0]+b[0])*.5>f.cx+18;
    const south=(a[1]+b[1])*.5>f.cz+30;
    if(!east&&!south) continue;
    const sign=east?Math.sign(b[1]-a[1]):Math.sign(b[0]-a[0]);
    const ang=Math.atan2(sign*(b[1]-a[1]),sign*(b[0]-a[0]))-(east?Math.PI/2:0);
    const ef=LK.frame((a[0]+b[0])/2,(a[1]+b[1])/2,ang);
    const end=l/2-5.05;
    channel(ctx,fid,m,ef,east ? .025 : end,east?-end:.025,28.94,east?'east':'south','FWD',1.76);
  }
  buildPcpLeisureDeck(ctx,{fid,ring},m,CLUB+.35);
  buildPcpArrivalName(ctx,fid,m,(fr,v,y)=>putFrame3DText(fr,0,v,y,+1,'PACIFIC CENTURY PLACE',.64,.13,m.white,fid,{track:.10}));
}

export function buildPcpShaft(ctx,{fid,ring},m) {
  const {LK,LMK}=ctx;
  const f=LK.frame(...ringCentroid(ring),dominantWallAngle(ring));
  const put=(mat,g)=>LMK.put(mat,g,fid);
  const bar=(mat,u,v,y,w,h,d)=>put(mat,LK.box(f,u,v,y,w,h,d));
  const plate=rect(f,HALF_X,HALF_Z);
  const shade=rect(f,HALF_X+.76,HALF_Z+.76);
  const inset=rect(f,HALF_X-2.3,HALF_Z-2.64);
  // Level 7 wraps beneath the cantilever. Long faces have a 10.8 m column
  // pitch; the corners deliberately have no post (Ito, Fig. 1).
  put(m.glass,LK.ext([inset],CLUB-.04,OFFICE));
  for(const side of [-1,1]){
    for(const v of [-21.6,-10.8,0,10.8,21.6]){
      const [x,z]=f.P(side*21.24,v);
      put(m.silver,LK.cyl(x,z,CLUB,OFFICE-CLUB,.53,.53,12));
    }
    for(const u of [-16.8,-5.4,5.4,16.8]){
      const [x,z]=f.P(u,side*26.09);
      put(m.silver,LK.cyl(x,z,CLUB,OFFICE-CLUB,.53,.53,12));
    }
  }
  // Three distinct glass zones and two real, deeply shadowed breaks. The
  // upper one has a recessed view terrace, not glass across the opening.
  put(m.dark,LK.ext([plate],OFFICE-.32,OFFICE+.31));
  put(m.glass,LK.ext([plate],OFFICE+.31,83.25));
  put(m.dark,LK.ext([rect(f,HALF_X-.89,HALF_Z-.89)],83.25,85.5));
  put(m.glass,LK.ext([plate],85.5,180));
  put(m.metal,LK.ext([plate],180,180.29));
  put(m.glass,LK.ext([inset],180.29,184.5));
  put(m.dark,LK.ext([plate],184.5,184.83));
  put(m.glass,LK.ext([plate],184.83,195.75));
  put(m.glass,LK.hollowParapet(plate,195.75,PCP_HEIGHT-.24,0,.66));
  put(m.silver,LK.hollowParapet(shade,PCP_HEIGHT-.24,PCP_HEIGHT,0,1.48));
  put(m.metal,LK.ext([LK.safeInset(plate,.49)],195.58,196.1));

  // Solar blades are finer than floor lines. Matching the two shades per
  // typical 4.5 m bay avoids the former 3.2 m beat against 4 m glass.
  for(let i=0;i<77;i++){
    if(i===65) continue;
    put(m.silver,LK.hollowParapet(shade,OFFICE+i*2.25,OFFICE+i*2.25+(i%2 ? .15 : .234),0,.86));
  }
  for(const y of [83.25,85.5,180,184.5]){
    put(m.dark,LK.hollowParapet(plate,y-.20,y+.04,0,1.15));
  }
  put(m.glass,LK.hollowParapet(LK.safeInset(plate,.45),180.29,181.31,0,.095));
  put(m.silver,LK.hollowParapet(LK.safeInset(plate,.45),181.31,181.47,0,.135));
  for(const side of [-1,1]){
    for(const v of [-21.6,-10.8,0,10.8,21.6])bar(m.dark,side*21.76,v,180.29,.44,4.22,.46);
    for(const u of [-16.8,-5.4,5.4,16.8])bar(m.dark,u,side*26.55,180.29,.46,4.22,.44);
  }
  const shrubs=[];
  for(const u of [-10.9,10.9]){
    bar(m.stone,u,26.7,180.29,8.54,.52,.93);
    bar(m.soil,u,26.7,180.8,8.32,.06,.78);
    for(let i=-5;i<=5;i++){
      const [x,z]=f.P(u+i*.735,26.7);
      shrubs.push([x,180.86,z,.7*i,.72,.74,.72,.2,.37,.17,'shrubPucuk']);
    }
  }
  ctx.streetStreamer?.enqueueShrubs('pcp-upper-view',shrubs);

  // Two-level screened plant room and trussed roof per the section, Fig 2.
  // Internal plant arrangement and screen spacing are diagrammatic.
  bar(m.dark,0,-1,196.07,25,10.48,33.1);
  bar(m.metal,0,-1,206.55,25.45,.37,33.6);
  for(const u of [-16.8,16.8]){
    for(const v of [-16.4,-4.6,7.2]){
      bar(m.metal,u,v,196.08,6.86,5.35,10.62);
      const [x,z]=f.P(u,v);
      put(m.silver,LK.cyl(x,z,201.43,1.02,2.69,2.47,12));
      put(m.dark,LK.cyl(x,z,202.45,.12,2.1,2.11,12));
    }
  }
  for(const u of [-19.1,-9.55,0,9.55,19.1]){
    bar(m.silver,u,0,208.53,.29,.44,54.18);
    for(let i=-3;i<3;i++){
      const y0=i%2?206.94:208.6, y1=i%2?208.6:206.94;
      put(m.metal,strutBetween(f.P3(u,i*9,y0),f.P3(u,(i+1)*9,y1),.22,.22));
    }
  }
  for(let i=-8;i<=8;i++)bar(m.silver,0,i*3.17,208.97,44.41,.23,.29);

  // Photo 1: letters centred on the east shaft, citi high and right on
  // both visible faces. Anchor through the blades to the curtain wall.
  channel(ctx,fid,m,f,HALF_X+.81,0,150.92,'east','FWD',10.52);
  channel(ctx,fid,m,f,HALF_X+.81,-17.7,197.87,'east','citi',6.74);
  channel(ctx,fid,m,f,13.34,HALF_Z+.81,197.87,'south','citi',6.74);
  return {plate,shade};
}
