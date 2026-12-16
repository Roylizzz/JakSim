import { PLINTH_EMBED_Y, pointInRing, safeInset } from '../arch/tectonic-kernel.js';

// Pusenlis is one map host. The rooftop is not a single hipped polygon.
// See docs/research/pusenlis-ks-tubun.md for the imagery and its limits.
export const PUSENLIS_ID='w122152161';
export const PUSENLIS_TOP=25.6;

const yardTrees=[
  [-2117,342,'ketapang_tier',.88],[-2103.2,341.3,'angsana',.82],
  [-2126,351,'ketapang_tier',.93],[-2124,366,'glodokan',.83],
  [-2109.27,363.2,'ketapang_tier',.91],[-2094.6,345.9,'angsana',.87],
  [-2116.2,419.3,'palem',.71],[-2142.1,394.5,'glodokan',.80],
];
export const pusenlisTrees=()=>yardTrees.map(a=>[...a,.81,2,.103]);

export function buildPusenlis(ctx,{fid,ring},m) {
  const {LK,LMK,FT}=ctx, {frame,box,cyl,ext,edges,quad,tris}=LK;
  const yard=frame(0,0,0), put=(mat,g)=>LMK.put(mat,g,fid);
  const slab=(mat,r,y0,y1)=>put(mat,ext([r],y0,y1));
  const bar=(mat,f,u,v,y,w,h,d)=>put(mat,box(f,u,v,y,w,h,d));
  const narrowWall=safeInset(ring,.54);
  if (!narrowWall) return;
  // Matching these anchors tolerates the two atlas versions without
  // relying on polygon winding or a brittle clockwise array index.
  function nearest(x,z) {
    const p=ring.reduce((a,b)=>Math.hypot(a[0]-x,a[1]-z)<Math.hypot(b[0]-x,b[1]-z)?a:b);
    return Math.hypot(p[0]-x,p[1]-z)<1.25?p:null;
  }
  const A=nearest(-2081.5,329.5), B=nearest(-2051.5,327),
    C=nearest(-2047,378.5), D=nearest(-2070,407), H=nearest(-2078,365.5);
  // Default to the validated original footprint if a later map changes
  // this subdivision. Do not project stale roof geometry outside it.
  const fitted=A&&B&&C&&D&&H&&nearest(-2132,408)&&nearest(-2132,381)&&nearest(-2097.5,381);
  const deck=21.0;
  const glass=safeInset(ring,.57)??narrowWall;
  const plinth=safeInset(ring,.24)??narrowWall;
  slab(m.stone,plinth,PLINTH_EMBED_Y,.54);
  slab(m.body,narrowWall,.54,3.67);
  slab(m.body,plinth,3.67,4.27);
  for (let i=0;i<5;i++) {
    const y=4.27+i*3.28;
    slab(m.glass,glass,y,y+1.84);
    slab(m.body,ring,y+1.84,y+3.28);
  }
  slab(m.dark,narrowWall,20.67,deck-.17);
  slab(m.roof,narrowWall,deck-.17,deck);
  const cornerPad=.61;
  for(const e of edges(ring,4)) {
    const {fr,l}=e, n=Math.round(l/2.42);
    // Maintain a physical sill and shadow line on every public façade.
    for(let i=0;i<5;i++) {
      const y=4.27+i*3.28;
      bar(m.trim,fr,l*.5,.36,y+.10,l-2*cornerPad,.141,.55);
      for(let j=1;j<n;j++)bar(m.trim,fr,l*j/n,.468,y+.243,.084,1.597,.226);
    }
    bar(m.body,fr,l*.5,.218,20.72,l-.5,.78,.436);
    bar(m.trim,fr,l*.5,.21,21.50,l-.49,.10,.39);
  }
  const shrubs=[];
  if(fitted) {
    // Upper level on the stepped north block; the blue roof near the
    // elbow is smaller and does not bridge the open section of the deck.
    const t=(H[1]-C[1])/(B[1]-C[1]), N=[C[0]+t*(B[0]-C[0]),H[1]-.19];
    const north=safeInset([A,B,N,H],.75);
    slab(m.glass,safeInset(north,.57),deck,23.09);
    slab(m.body,north,23.09,24.18);
    slab(m.blue,safeInset(north,.23),24.18,24.39);
    put(m.body,LK.hollowParapet(north,24.39,24.90,0,.26));
    const elbow=[[-2065.4,366.72],[-2048.15,378.25],[-2065.85,401.47],[-2083.5,389.37]];
    // Low pitched metal wing. One lid with two joined slopes wholly
    // inside the mapped outline and away from the tall north deck.
    const mid=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5];
    const [a,b,c,d]=elbow;
    const r0=mid(a,b), r1=mid(c,d);
    const cap=[...quad([a[0],21.75,a[1]],[r0[0],23.08,r0[1]],[r1[0],23.08,r1[1]],[d[0],21.75,d[1]]),
      ...quad([r0[0],23.08,r0[1]],[b[0],21.75,b[1]],[c[0],21.75,c[1]],[r1[0],23.08,r1[1]])];
    slab(m.body,elbow,deck,21.75);
    put(m.blue,tris(cap));
    // Roof details have compact bases, leaving the dark older deck open.
    const cores=[
      [-2122.9,389.9,4.7,4.0,1.62,deck,m.dark],
      [-2108.0,398.65,10.1,5.54,1.40,deck,m.trim],
      [-2098,386.34,5.8,4.7,1.67,deck,m.blue],
      [-2064.3,341.4,8.5,4.9,1.21,24.39,m.dark],
    ];
    for(const [x,z,w,d,h,y,mat] of cores)bar(mat,yard,x,z,y,w,h,d);
    for (const [x,z] of [[-2123.85,389.84],[-2121.81,389.84]])
      put(m.trim,cyl(x,z,22.62,.28,.75,.75,12));
    // Keep the deck partly open. A textured rectangle is visible in
    // the imagery; the original video called out an outdoor roof area.
    // Do not invent a current public café, tables or more structures.
    bar(m.pave,yard,-2118.12,400.19,deck,9.4,.097,5.62);
    for(const x of [-2121.4,-2114.82]) {
      bar(m.stone,yard,x,400.19,deck+.097,1.24,.37,3.42);
      for(const z of [399.18,400.19,401.20])shrubs.push(
        [x,deck+.467,z,0,1.02,.65,.95,.26,.42,.13,'shrubPucuk']);
    }
  }

  // South forecourt visible in aerial images. Retain the adjacent
  // carriageway; only the narrow curb-to-wall threshold is detailed.
  const shift=(x0,z0,x1,z1)=>frame(x0,z0,Math.atan2(z1-z0,x1-x0));
  const arrival=shift(-2109.5,407.64,-2091.5,407.35);
  bar(m.pave,arrival,0,.94,.033,27.8,.161,1.84);
  bar(m.trim,arrival,0,-.72,.8,9.43,2.41,.13);
  bar(m.glass,arrival,0,-.464,.96,8.95,2.08,.08);
  for(const u of [-4.52,-2.31,0,2.31,4.52]) {
    bar(m.body,arrival,u,.075,.194,.123,3.12,.18);
  }
  bar(m.dark,arrival,0,1.02,3.31,10.42,.38,2.02);
  bar(m.blue,arrival,0,1.02,3.69,10.27,.14,2.02);
  for(let i=1;i<12;i++)bar(m.trim,arrival,-5.1+i*.85,1.02,3.83,.036,.042,1.97);
  // Light panels and foliage are intentionally generic representations.
  for(const u of [-8.86,9.94,15.05]) {
    bar(m.stone,arrival,u,1.02,.194,2.9,.29,.78);
  }
  // The aerial shows a diagonal hardscape strip within the lawn. It is
  // visual only; the real public sidewalk and access graph remain outside.
  const walk=shift(-2121,362,-2091,338.5);
  const walkLen=Math.hypot(30,23.5);
  const walkR=LK.rect(walk,0,walkLen,-.66,.66);
  if(walkR.every(([x,z])=>!pointInRing(x,z,ring)&&
      !ctx.roadIntel?.isOnGroundCarriageway?.(x,z,.54))) {
    slab(m.pave,walkR,.012,.139);
    for(const v of [-.7,.7])bar(m.trim,walk,walkLen/2,v,.035,walkLen,.118,.08);
  }
  const trees=ctx.state.EXTRA_TREES??=[];
  const clear=(x,z,pad)=>!pointInRing(x,z,ring) &&
    !ctx.roadIntel?.isOnGroundCarriageway?.(x,z,pad);
  for(const t of pusenlisTrees()) if(clear(t[0],t[1],.83))trees.push(t);
  for(const u of [-8.86,9.94,15.05])for(const du of [-.92,0,.92]){
    const [x,z]=arrival.P(u+du,1.02);
    if(clear(x,z,.26))shrubs.push([x,.484,z,.02,1.10,.78,1.04,.19,.33,.11,'shrubPucuk']);
  }
  if(shrubs.length) {
    if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('pusenlis-threshold',shrubs);
    else ((globalThis.window??globalThis).__EXTRA_SHRUBS??=[]).push(...shrubs);
  }
  if(FT?.[fid])Object.assign(FT[fid],{
    top:fitted?PUSENLIS_TOP:21.6,
    hTxt:fitted?'≈25 m · hingga 7 lantai':'≈21 m · profil perkiraan',
    hSrc:'Profil PUSENLIS dan laporan PLN Enjiniring. Ketinggian, bentuk atap, dan detail muka bangunan diperkirakan dari peta dan foto umum.',
  });
}

// Secondary publicly visible office beside the Museum Tekstil lane. The
// atlas carries the name; no logo, branch function, or interior is inferred.
export function buildTubunOffice(ctx,{fid,ring},m) {
  const {LK,LMK,FT}=ctx,{ext,box,edges,frame,hip}=LK;
  const inset=safeInset(ring,.55);
  if (!inset) return;
  function volume(mat,p,a,b){LMK.put(mat,ext([p],a,b),fid);}
  volume(m.stone,inset,PLINTH_EMBED_Y,.55);
  volume(m.body,ring,.55,2.17);
  for(let i=0;i<3;i++){
    const y=2.17+i*2.68;
    volume(m.glass,inset,y,y+1.45);
    volume(m.body,ring,y+1.45,y+2.68);
  }
  for(const {fr,l} of edges(ring,3)){
    const n=Math.round(l/2.75);
    for(let j=1;j<n;j++)LMK.put(m.trim,box(fr,l*j/n,.45,2.19,.12,7.8,.29),fid);
  }
  const f=LK.obbOf(ring);
  const coords=ring.map(([x,z])=>[(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1],(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1]]);
  const u0=Math.min(...coords.map(p=>p[0])),u1=Math.max(...coords.map(p=>p[0])),
    v0=Math.min(...coords.map(p=>p[1])),v1=Math.max(...coords.map(p=>p[1]));
  const slope=frame(f.cx,f.cz,f.a+(u1-u0>v1-v0?0:Math.PI/2));
  const ps=ring.map(([x,z])=>[(x-f.cx)*slope.u[0]+(z-f.cz)*slope.u[1],(x-f.cx)*slope.v[0]+(z-f.cz)*slope.v[1]]);
  const lim=i=>[Math.min(...ps.map(p=>p[i]))+.82,Math.max(...ps.map(p=>p[i]))-.82];
  const [a,b]=lim(0),[c,d]=lim(1);
  LMK.put(m.roof,hip(slope,a,b,c,d,10.21,11.8),fid);
  if(FT?.[fid])Object.assign(FT[fid],{top:11.8,hTxt:'≈12 m · perkiraan'});
}
