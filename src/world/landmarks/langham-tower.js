import * as THREE from 'three';
import { safeInset } from '../arch/tectonic-kernel.js';
import { submitScbdPlanting } from './scbd-planting-batch.js';

// Separate guest-facing labels from actual construction levels. In particular
// 223 is a room count, not a surveyed height. See docs/langham-section.md.
export const LANGHAM_SECTION = Object.freeze({
  // Preserve the adjacent authored Revenue datum and their joint project delta.
  crest: 215.6, garden: 197, loggia: 171, transfer: 107, hotel: 115,
  residences: 19, guestPlates: 13,
});

export function northLanghamFrame(ctx, ring) {
  const [l,r]=[...ring].sort((a,b)=>a[1]-b[1]).slice(0,2).sort((a,b)=>a[0]-b[0]);
  return ctx.LK.frame((l[0]+r[0])/2,(l[1]+r[1])/2,Math.atan2(r[1]-l[1],r[0]-l[0]));
}

// One raised medallion on the projecting NW blade. Its front faces -v,
// so screen-right points west. No texture plane or four repeated billboards.
function monogram(put, f, m, h) {
  const pos=(v)=>f.P3(-11.65,v,h-6.25);
  const disk=(r,d,v)=>new THREE.CylinderGeometry(r,r,d,36)
    .rotateX(-Math.PI/2).rotateY(f.ry).translate(...pos(v));
  put(m.dark,disk(4.16,.82,.26));
  put(m.letter,disk(4.03,.23,-.23));
  const L=new THREE.Shape();
  L.moveTo(-.20,.6); L.lineTo(.30,.6); L.lineTo(.29,.545);
  L.quadraticCurveTo(.15,.545,.13,.43); L.lineTo(-.035,-.33);
  L.quadraticCurveTo(-.08,-.52,.13,-.48);
  L.quadraticCurveTo(.42,-.48,.55,-.23);
  L.lineTo(.61,-.24); L.lineTo(.47,-.55); L.lineTo(-.42,-.55);
  L.lineTo(-.41,-.49); L.quadraticCurveTo(-.27,-.49,-.24,-.38);
  L.lineTo(-.07,.425); L.quadraticCurveTo(-.05,.54,-.21,.545); L.closePath();
  const swash=new THREE.Shape();
  swash.moveTo(-.94,-.31); swash.bezierCurveTo(-.89,.44,.78,-.23,.91,.39);
  swash.bezierCurveTo(.84,-.41,-.83,.23,-.94,-.31); swash.closePath();
  for (const [mark,v] of [[L,-.33],[swash,-.365]])
    put(m.dark,new THREE.ExtrudeGeometry(mark,{depth:.18,curveSegments:6,bevelEnabled:false})
      .scale(3.95,3.95,1).rotateY(f.ry+Math.PI).translate(...pos(v)));
}

export function buildLanghamTower(ctx, fid, ring, deck, m) {
  const {box,ext,hollowParapet,rect,edges}=ctx.LK;
  const f=northLanghamFrame(ctx,ring), y=deck.yBase;
  const {crest,garden,loggia,transfer,hotel,residences,guestPlates}=LANGHAM_SECTION;
  const put=(mat,g)=>ctx.LMK.put(mat,g,fid);
  const b=(mat,...args)=>put(mat,box(f,...args));
  const panel=(mat,u0,u1,v0,v1,a,z)=>b(mat,(u0+u1)/2,(v0+v1)/2,a,u1-u0,z-a,v1-v0);
  // Ground glazing sits behind the two vestibules, NOT inside a solid base.
  // Leave all four north doors clear of the side colonnade.
  put(m.glass,ext([safeInset(ring,.81)],-.15,y-.74));
  for (const edge of edges(ring)) {
    if (edge.a[1]<f.cz+3 && edge.b[1]<f.cz+3) continue;
    const n=Math.round(edge.l/7.2);
    for (let i=0;i<n;i++) put(m.stone,box(edge.fr,(i+.5)*edge.l/n,.42,-.12,1.3,y-.6,1.28));
  }
  for(const u of [-19.2,19.58]) b(m.stone,u,64.41,-.12,1.35,y-.6,1.47);
  for(const u of [-19,-14.3,-4.65,2.02,12.66,18.84]) {
    b(m.stone,u,.49,-.1,1.55,y-.43,1.28);
    b(m.dark,u,.42,-.1,1.71,1.65,1.39);
  }
  for(const h of [11.1,16.57]) {
    put(m.dark,hollowParapet(ring,h,h+.34,.15,.94));
    for(let i=-7;i<=7;i++) b(m.dark,i*2.4,.66,h+.32,.13,5.24,.44);
  }
  put(m.stone,ext([ring],y-1.44,y));
  put(m.dark,hollowParapet(ring,y-1.67,y-1.28,-.12,.98));
  // L6 facing the main garden: broken east guard around the walk-out.
  for (const u of [-19.36,19.36]) {
    const sections=u<0?[[.53,64.35]]:[[.53,30.2],[38.25,64.35]];
    for(const [a,z] of sections) panel(m.rail,u-.11,u+.11,a,z,y,y+1.12);
  }
  for (const v of [.53,64.35]) b(m.rail,0,v,y,38.8,1.12,.2);
  // The old shaft covered 90% of the entire podium. The north entrance is
  // the fixed edge. ~31.7 x 45 m matches the project report's typical plate.
  const west=-16.5, east=15.2, south=46.6;
  panel(m.smoke,west,east,4.10,south,y-.05,transfer);
  panel(m.glass,west,-1.17,1.60,4.1,y,transfer-.11);
  panel(m.glass,1.82,east,1.92,4.1,y,transfer-.11);
  for (let i=0;i<10;i++) b(m.dark,2.12+i*1.4,1.76,y,.16,transfer-y,.63);
  // Stack of open, inset loggias in the north elevation. Slabs bridge the
  // returns, with a dark recessed door, a real railing and a clear floor.
  const bayH=(transfer-y)/residences;
  for(let i=0;i<residences;i++) {
    const z=y+i*bayH;
    b(m.dark,.33,2.79,z,3.1,.29,2.96);
    b(m.rail,.32,1.52,z+.29,3.04,.98,.12);
    b(m.silver,.32,1.52,z+1.27,3.08,.09,.16);
    b(m.dark,.17,4,z+.29,.105,2.88,.25);
    b(m.dark,-8.99,1.53,z,15.35,.32,.36);
    b(m.dark,west,18,z,.43,.31,32.94);
    b(m.silver,.1,south,z,29.91,.27,.28);
  }
  for (const side of [-1,1]) for(let i=0;i<7;i++)
    b(m.dark,side===-1?west:east,34.55+i*1.91,y,.55,transfer-y,.19);
  // Full recessed transfer belt, rather than decorative gold stripes.
  panel(m.dark,west+.37,east-.37,1.93,south-.42,transfer-.1,hotel+.1);
  panel(m.smoke,west+.29,east-.29,1.83,south-.31,transfer+2.86,transfer+5.15);
  for(let i=0;i<=23;i++) b(m.dark,west+.36+i*1.35,1.77,transfer-.2,.18,hotel-transfer+.25,.77);
  // Hotel: horizontal vision glass, dark NW spine, and one NE recess
  // visible on the operator's exterior photograph (not an outdoor pool).
  panel(m.glass,west,east,5.95,south,hotel,garden-.1);
  panel(m.glass,-7.3,east,1.73,5.95,hotel,loggia);
  panel(m.glass,-7.3,6.34,1.73,5.95,loggia,loggia+5.29);
  panel(m.glass,-7.3,east,1.73,5.95,loggia+5.29,garden);
  panel(m.dark,6.27,east,1.44,6.1,loggia-.11,loggia+.18);
  b(m.rail,10.73,1.69,loggia+.17,8.86,1.12,.14);
  b(m.silver,10.73,1.69,loggia+1.29,8.89,.08,.2);
  b(m.rail,15.09,3.84,loggia+.17,.14,1.12,4.34);
  b(m.silver,15.09,3.84,loggia+1.29,.2,.08,4.34);
  const bands=Array.from({length:guestPlates+1},(_,i)=>hotel+(loggia-hotel)*i/guestPlates);
  for (const a of [...bands,loggia+5.29,185,191.42,196.3]) {
    b(m.dark,3.95,1.65,a-.26,22.52,.32,.63);
    for(const u of [west,east]) b(m.dark,u,23.95,a-.26,.45,.32,45.25);
    b(m.dark,-.68,south,a-.26,31.81,.33,.45);
  }
  panel(m.smoke,-16.62,-6.73,.78,10.52,hotel-.1,crest-.3);
  for(let i=0;i<=7;i++) b(m.dark,-16.45+i*1.36,.70,hotel-.3,.22,crest-hotel+.3,.63);
  for(let i=0;i<=6;i++) b(m.dark,-16.57,1.07+i*1.51,hotel-.3,.57,crest-hotel+.3,.2);
  for(let i=0;i<5;i++) b(m.dark,-16.56,11.34+i*1.63,hotel,.45,garden-hotel,.18);
  monogram(put,f,m,crest);
  // L65 Artesian's open garden, raised parapet, pergola and stepped screened
  // headhouse sit behind the blade. L63 swimming is indoors.
  panel(m.slate,west,east,1.48,south,garden-.26,garden+.01);
  panel(m.smoke,west+.26,east-.51,13.52,south-.76,garden,crest-10.4);
  panel(m.slate,-11.7,9.8,19.14,40.95,crest-10.42,crest-7.53);
  put(m.dark,hollowParapet(rect(f,-13,11,17.93,42.10),crest-10.48,crest-6.95,0,.38));
  for(let i=-4;i<=4;i++) b(m.silver,i*2,30,crest-7.54,.34,.21,21.87);
  b(m.rail,4.18,1.82,garden,21.85,1.16,.2);
  b(m.rail,14.97,7.66,garden,.18,1.18,11.88);
  b(m.dark,4.3,9.87,garden+.01,7.12,1.16,2.09);
  b(m.warm,4.3,9.87,garden+1.14,7.3,.11,2.17);
  for (const u of [-4.36,12.65]) b(m.dark,u,8.7,garden,.2,4.02,.19);
  b(m.glass,4.15,10.91,garden+3.92,17.23,.16,5.26);
  for(let i=0;i<=8;i++) b(m.dark,-4.36+i*2.13,10.94,garden+3.86,.15,.33,5.57);
  const rows=[];
  for(const v of [2.83,61.84]) {
    const top=v<10?garden:y;
    const from=v<10?-5.4:-16.05, count=v<10?20:33;
    b(m.stone,from+(count-1)/2,v,top,count,.48,1.12);
    for(let i=0;i<count;i++) {
      const [x,z]=f.P(from+i,v);
      rows.push([x,top+.48,z,.47*i,.79,.72,.83,.32,.47,.15,'shrubPucuk']);
    }
  }
  submitScbdPlanting(ctx,'langham-corners',rows);
}
