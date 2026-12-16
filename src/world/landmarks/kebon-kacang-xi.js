import * as THREE from 'three';
import { computeWallAlignedOBB, PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { effectiveCrownRadius, WALL_CLEARANCE_M } from '../vegetation/tree-clearance.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { civicKit } from './civic-kit.js';
import { KACANG_PAIRS, KACANG_HALL, KACANG_PAVILION, KACANG_RIDGE } from './sabang-plan.js';

// RW 01 on Kebon Kacang XI behind Topas, NOT the much larger Mas Mansyur estate.
// Resident account: four floors, parked vehicles. The atlas lists five levels,
// but the public elevation and fourth-floor gallery support four plus the roof.
// https://news.detik.com/berita/d-2199642/menengok-rusun-kebon-kacang-dan-deretan-mobil-pemiliknya
// Feb 2025 photos: exposed gables, split galleries, central common landing,
// weathered pale walls, railings, planted pots, water storage and parked bikes.
// https://images.bloombergtechnoz.com/data/2025/02/image-20250218142349.jpeg
// https://images.bloombergtechnoz.com/data/2025/02/image-20250218142403.jpeg
// https://images.bloombergtechnoz.com/data/2025/02/image-20250218143533.jpeg
// https://www.detik.com/properti/foto-berita/d-8772771/rusun-kebon-kacang-jejak-sejarah-hunian-vertikal-jakarta-sejak-1981
// North-up Esri WV02 2025-07-21, 0.50 m pixels, 8.47 m absolute accuracy:
// grey paired roof runs, service head in the middle, tree cover and small
// red roofs at the perimeter. Only the footprint data positions buildings.
// https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/271174/417714
// https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/271173/417714
// Bay counts, stair geometry, colours, street parking and plants are inferred.
const Y = .24, STEP = 2.85, EAVE = Y+4*STEP;

function wingFrame(ctx,b) {
  const {boxCx,boxCz,len,wid,a} = computeWallAlignedOBB(b.baseRing || b.ring);
  const f = ctx.LK.frame(boxCx,boxCz,a+(wid>len ? Math.PI/2 : 0));
  return {b,f,L:Math.max(len,wid)-.36,D:Math.min(len,wid)/2-.19};
}

// +v toward the second wing: galleries face each other, private window
// reveals and piecemeal sun hoods face the outside. Preserve the air slot.
function wing(ctx,p,m,side,seed) {
  const {b,f,L,D} = p, {box,LMK,LK} = ctx;
  const put = (mat,geo)=>LMK.put(mat,geo,b.fid);
  const B = (mat,u,v,y,w,h,d)=>put(mat,box(f,u,v*side,y,w,h,d));
  const wall = seed%3===2 ? m.mortar : m.plaster;
  const n = L>40 ? 10 : 9, pitch = L/n;
  B(m.foot,0,0,PLINTH_EMBED_Y,L,Y-PLINTH_EMBED_Y,2*D);
  B(m.glass,0,-.36,Y,L-.42,4*STEP-.04,2*D-2.02);
  for (let k=0;k<4;k++) {
    const y=Y+k*STEP;
    if (k) B(m.sill,0,0,y-.18,L,.18,2*D);
    // Recessed, alternating open and screened living bays, never the same
    // blank walkway rail on both faces. The slabs cap the window recess.
    B(wall,0,-D+.38,y,L,.91,.78);
    B(m.sill,0,-D+.35,y+2.34,L,.37,.76);
    B(wall,0,D-1.28,y+.06,L,.78,.24);
    B(wall,0,D-1.26,y+2.24,L,.44,.27);
    if (k) {
      for(const sign of [-1,1]){
        const width=L/2-2.39;
        const u=sign*(2.39+width/2);
        B(wall,u,D-.12,y,width,.67,.16);
        B(m.iron,u,D-.12,y+.93,width,.07,.08);
        B(m.iron,sign*2.45,D-.12,y+.66,.09,.31,.09);
      }
    }
    for(let i=0;i<n;i++){
      const u=pitch*(i+.5)-L/2, t=(seed*23+k*17+i*37+i*i)%19;
      const dir=(i%2===0?1:-1);
      B(m.wood,u+.86*dir,D-1.16,y,.97,2.24,.14);
      B(wall,u-.93*dir,-D+.4,y+.90,pitch*.46,1.48,.74);
      if(t<6) B(t<3?m.sage:m.sill,u+dir*.85,-D-.17,y+2.25,2.2,.12,.57);
      if(t===6||t===13) B(m.steel,u-dir*.92,-D-.21,y+1.23,.82,.55,.53);
      if(t===8 && k && Math.abs(u)>2.79){
        B(m.clay,u,D-.21,y+.66,.7,.28,.36);
        B(m.leaf,u,D-.21,y+.94,.82,.35,.42);
      }
    }
  }
  for(let i=0;i<=n;i++){
    const u=(i-n/2)*(L-.28)/n;
    B(i%2?wall:m.mortar,u,-D+.34,Y,.28,STEP*4,.81);
    B(wall,u,D-.68,Y,.24,4*STEP,1.36);
  }
  // End faces include the return of the recessed balcony, exposed lintels
  // and downpipe. The old identical decorative tanks are gone.
  for(const s of [-1,1]){
    B(wall,s*(L/2-.12),-.62,Y,.26,4*STEP,D*2-1.22);
    B(m.sill,s*(L/2+.06),-D*.58,Y,.23,4*STEP,.47);
    B(m.steel,s*(L/2+.12),D*.55,Y,.15,4*STEP,.16);
    for(let k=1;k<=3;k++)B(m.mortar,s*(L/2+.03),-.56,Y+k*STEP-.18,.12,.21,2*D-1.12);
  }
  // Watertight gable + paired, slightly pitched corrugated roof panels.
  const peak=KACANG_RIDGE-.12, rise=peak-EAVE, run=D+.36, slope=Math.atan2(rise,run);
  B(m.sill,0,0,EAVE-.18,L+.11,.19,D*2+.06);
  const g=LK.frame(f.cx,f.cz,f.a+Math.PI/2);
  put(wall,m.upright(g,[[-D,EAVE],[D,EAVE],[0,peak]],L-.1,-L/2+.05));
  for(const s of [-1,1]){
    const a=s*slope;
    const panel=(mat,u,v,w,d,offset,depth)=>{
      const [x,z]=f.P(u,s*v);
      put(mat,new THREE.BoxGeometry(w,depth,d).rotateX(a).rotateY(f.ry)
        .translate(x,peak-rise*v/run+offset,z));
    };
    panel(m.sheet[seed%3],0,run/2,L+.45,Math.hypot(rise,run),0,.16);
    B(m.sill,0,s*side*(run-.04),EAVE-.12,L+.48,.23,.13);
    // Capped seams split at the common core; a few replacement sheets are
    // visibly lighter, unlike two orange drums duplicated along every ridge.
    for(let i=1;i<n;i++) panel(m.rib,i*pitch-L/2,run/2,.082,Math.hypot(rise,run),.093,.055);
    if((seed+s)%3===0)panel(m.repair,((seed*7)%n+.5)*pitch-L/2,run*.41,1.18,run*.64,.1,.06);
  }
  B(m.rib,0,0,peak+.03,L+.5,.08,.25);
}

// A single common stair between opposing galleries, not a roof over
// the whole gap. Both landing ends reach the *actual* inward slab edges.
function join(ctx,a,b,m) {
  const {LMK,LK,box,cyl}=ctx;
  const ax=b.f.cx-a.f.cx, az=b.f.cz-a.f.cz;
  const sign=Math.sign(ax*a.f.v[0]+az*a.f.v[1]);
  const dir=a.f.a+(sign<0?Math.PI:0);
  const from=a.f.P(0,sign*a.D);
  const t=((from[0]-b.f.cx)*b.f.u[0]+(from[1]-b.f.cz)*b.f.u[1]);
  const to=b.f.P(t,-sign*b.D);
  const gap=Math.hypot(from[0]-to[0],from[1]-to[1]);
  if(gap<1.9||gap>5.1)return;
  const f=LK.frame((from[0]+to[0])/2,(from[1]+to[1])/2,dir);
  const put=(mat,geo)=>LMK.put(mat,geo,a.b.fid);
  const B=(mat,...args)=>put(mat,box(f,...args));
  B(m.path,0,0,PLINTH_EMBED_Y,5.6,Y-PLINTH_EMBED_Y,gap+.05);
  for(const s of [-1,1]){
    for(const v of [-1,1])B(m.mortar,2.26*s,v*(gap/2-.17),Y,.22,4*STEP,.24);
    B(m.deck,s*2.35,0,Y+2.4,.19,STEP*4-2.8,gap-.43);
  }
  for(let k=0;k<3;k++){
    const y=Y+STEP*k, d=gap/2-.16;
    const rise=STEP/2, run=2.1;
    for(const sign of [-1,1]) {
      const [x,z]=f.P(0,sign*gap*.25);
      put(m.sill,new THREE.BoxGeometry(Math.hypot(run,rise)+.08,.15,d)
        .rotateZ(-sign*Math.atan2(rise,run)).rotateY(f.ry)
        .translate(x,y+(sign<0?.5:1.5)*rise-.06,z));
    }
    B(m.deck,1.68,0,y+rise-.17,1.3,.17,gap-.11);
    B(m.deck,-1.69,0,y+STEP-.17,1.36,.17,gap+.06);
    // Short transverse deck at full-storey level, leaving the stairwell open.
    for(const side of [-1,1])B(m.sill,-1.67,side*(gap/2),y+STEP-.16,1.31,.15,.21);
  }
  B(m.mortar,0,0,EAVE-.38,4.96,.38,gap+.24);
  B(m.deck,0,0,EAVE,4.9,.14,gap+.19);
  for(const u of [-.87,.87]){
    const [x,z]=f.P(u,0);
    put(m.iron,cyl(x,z,EAVE+.14,1.16,.63,.62,10));
    put(m.slate,cyl(x,z,EAVE+1.3,.14,.64,.5,10));
  }
}

// Two small civic neighbours have neither rooftop parking nor a tower
// crown. The L-shaped hall retains its lower return and public porch.
function neighbours(ctx,m){
  const {addDet,LMK,LK,box,ext,edges}=ctx;
  for(const id of [KACANG_HALL,KACANG_PAVILION])addDet(id,b=>{
    const ring=b.baseRing||b.ring, hall=id===KACANG_HALL;
    const put=(mat,g)=>LMK.put(mat,g,b.fid);
    const n=hall?2:1, h=hall?5.98:3.56;
    put(m.foot,ext([ring],PLINTH_EMBED_Y,.3));
    put(m.glass,ext([LK.safeInset(ring,.58)],.28,h-.2));
    put(m.plaster,ext([ring],h-.35,h));
    for(let k=0;k<n;k++){
      const y=.3+(h-.3)*k/n;
      put(m.plaster,ext([ring],y,y+.76));
    }
    const sides=edges(ring,4).map(e=>({l:e.l,f:m.outward(e,ring)}));
    const entrance=sides.filter(e=>e.f.v[1]>.6).sort((a,b)=>b.l-a.l)[0];
    for(const edge of sides){
      const {f,l}=edge, count=Math.round(l/3.2);
      for(let i=0;i<=count;i++)put(m.plaster,box(f,(i/count-.5)*(l-.37),-.30,.24,.4,h-.3,.73));
      if(edge!==entrance)continue;
      put(m.sill,box(f,0,.86,2.66,l*.59,.19,1.92));
      for(const d of [-1,1])put(m.mortar,box(f,d*l*.265,1.53,PLINTH_EMBED_Y,.22,2.84,.22));
      put(m.wood,box(f,0,-.25,.29,1.58,2.32,.45));
      put(m.path,box(f,0,1.03,PLINTH_EMBED_Y,l*.6,.44,2.13));
    }
    put(m.brick,LK.polyLimasan(ring,h-.015,hall?1.82:2.14,.4,hall?4.85:5.2,2));
  });
}

// Exterior shared paving and side parking, not private traffic lanes.
// Anchor each strip on the same frame as its resident cars/bikes.
export function courtyard(ctx,K,m){
  const {LMK,LK,box}=ctx, A=ctx.WORLD_ANCHORS;
  const occupied=[],walks=[];
  const fits=(f,w,d,r=.28)=> {
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++) {
      const [x,z]=f.P(i*w/2,j*d/2);
      if(K.road(x,z)<r||K.bld(x,z)<.36)return false;
    }
    return true;
  };
  const reserve=(f,w,d,role)=>{
    registerParcelExclusion(ctx,f.cx,f.cz,w/2,d/2,f.a,'kacang-xi-'+role);
    occupied.push({f,w,d});
  };
  const blocked=(x,z,r)=>occupied.some(({f,w,d})=>{
    const dx=x-f.cx,dz=z-f.cz;
    return Math.abs(f.u[0]*dx+f.u[1]*dz)<w*.5+r && Math.abs(f.v[0]*dx+f.v[1]*dz)<d*.5+r;
  });
  const path=(x,z,x1,z1,w,y)=>{
    const l=Math.hypot(x1-x,z1-z), f=LK.frame((x+x1)/2,(z+z1)/2,Math.atan2(z1-z,x1-x));
    LMK.put(m.pave,box(f,0,0,PLINTH_EMBED_Y,l,y-PLINTH_EMBED_Y,w),-1);
    reserve(f,l,w,'walk'); walks.push([x,z,x1,z1,w]);
  };
  // Five east-facing gallery runs off Jl. Kebon Kacang XI, a short path
  // north across to the other pair and two western connections. Exit the
  // paved strips just before the mapped carriageway / service road.
  path(-628.73,493.26,-579.73,496.62,1.91,.197);
  path(-631.41,521.50,-579.73,525.21,1.94,.197);
  path(-633.2,546.65,-580.34,550.42,1.86,.197);
  path(-638.95,573.7,-581.1,577.87,1.88,.197);
  path(-641.69,602.04,-587.18,606.09,1.84,.197);
  path(-643.31,507.4,-647.36,555.18,1.91,.197);
  path(-652.43,554.03,-656.56,610.74,1.87,.197);
  path(-634.76,427.44,-637.87,471.69,1.66,.197);
  path(-630.23,507.4,-631.81,534.05,1.95,.155);
  path(-631.81,534.05,-633.02,555.94,1.85,.213);
  path(-633.02,555.94,-640.95,587.2,1.85,.151);
  path(-640.95,587.2,-641.55,610.82,1.85,.154);
  path(-643.31,507.4,-630.5,507.4,1.91,.21);
  path(-642.21,496.67,-638.63,496.67,1.7,.171);
  path(-638.63,496.67,-638.71,507.46,1.6,.194);
  path(-646.27,555.39,-653.56,554.92,1.3,.148);
  path(-604.27,467.72,-604.5,472.38,2.33,.179);
  path(-612.29,632.7,-613.14,634.35,1.83,.179);

  const parked=[], previous=(A?.parkedVehicles||[]).filter(p=>
    Math.abs(p.y)<1 && p.x>-679 && p.x<-578 && p.z>425 && p.z<620);
  for(const [x,z,a,kind] of [
    [-613,479.9,.05],[-603.4,480.4,.05],[-596.84,480.73,.05],
    [-649.01,484,1.6],[-648.96,490,1.6],[-639.95,483,1.55],[-639.95,489.2,1.55],
    [-662.2,532,1.76],[-665.58,546.4,1.76],[-669.52,566.4,1.76],[-671,573.5,1.76],[-673.64,584.44,1.76],
    [-583.02,543.37,1.58],[-583.22,556.53,1.58],[-583.38,563.01,1.58],[-583.89,583.77,1.625],
    [-587.71,596,1.8],[-588.88,601.85,1.8],[-591.75,611.5,1.94],
    [-651.96,440,1.59],[-652.5,449.91,1.59],
    ...[0,1,2,4,5,7].map(i=>[-653.24,479.65+i*1.08,.09,'moto']),
    ...[0,1,3,4,6,7].map(i=>[-633.68,479.23+i*1.15,.12,'moto']),
    ...[0,2,3,4].map(i=>[-586.9,463.23+i*1.02,.04,'moto']),
  ]){
    const f=LK.frame(x,z,a), w=kind?2.14:5.28,d=kind ? .96 : 2.39;
    if(blocked(x,z,.5)||!fits(f,w,d,.32)||previous.some(p=>Math.hypot(x-p.x,z-p.z)<(kind&&p.kind==='moto'?1:3.6)))continue;
    LMK.put(m.asph,box(f,0,0,PLINTH_EMBED_Y,w,.34,d),-1);
    parkVehicle(ctx,x,z,-a,.19,kind||'car');
    reserve(f,w,d,'bay'); parked.push([x,z]);
  }
  const trees=[];
  for(const [x,z,sp,scale] of [
    [-652,459.6,2,.76],[-651.6,432.5,2,.77],[-583.55,464,2,.81],
    [-651.6,500.9,11,.81],[-655.5,491.28,2,.85],[-636,498.69,11,.72],
    [-634.93,490.65,2,.83],[-635.94,481.6,2,.69],[-620.04,479.5,2,.79],
    [-590.22,480.72,11,.54],[-664.57,540.05,2,.95],[-664.55,551.75,11,.69],
    [-668.78,560,2,.86],[-668.41,584.28,11,.8],[-670.44,597.6,11,.82],
    [-637.89,561.1,2,.81],[-641.1,585.8,2,.71],[-582.69,537.09,2,.65],
    [-582.68,570.68,2,.68],[-585.95,590.8,9,.84],[-591.91,601.9,2,.7],
    [-624.01,622.26,2,.76],[-599.23,620.52,11,.79],[-647.31,612.01,11,.73],
  ]) {
    if(blocked(x,z,1.34)||K.road(x,z)<1.07||K.bld(x,z)<Math.max(1.55,effectiveCrownRadius(sp,scale*1.28)+WALL_CLEARANCE_M))continue;
    const f=LK.frame(x,z,0);
    LMK.put(m.soil,box(f,0,0,PLINTH_EMBED_Y,1.28,.37,1.28),-1);
    (ctx.state.EXTRA_TREES||=[]).push([x,z,sp,scale,.89,2]);
    trees.push([x,z]);reserve(f,1.28,1.28,'tree');
    const shrubs=globalThis.__EXTRA_SHRUBS;
    if(shrubs)for(const s of [-1,1])shrubs.push([x+s*.37,.22,z,.55,.48,.4,.55,.13,.31,.09]);
  }
  return {trees,parked,walks};
}

export function buildKacangXI(ctx, K, palette=civicKit(ctx)){
  const {solid}=palette;
  const m={...palette,foot:ctx.matAndesite,steel:ctx.stoneLM,
    sheet:[solid(0x555651,'kkRoof0',.87),solid(0x5e5c54,'kkRoof1',.8),solid(0x494d4c,'kkRoof2',.91)],
    plaster:solid(0xbfbba6,'kkWall',.86),mortar:solid(0x999986,'kkReturn',.81),
    sill:solid(0x98958e,'kkSill',.77),wood:solid(0x584536,'kkDoor',.82),
    repair:solid(0x979380,'kkRepair',.72),rib:solid(0x666863,'kkSeam',.8),
    sage:solid(0x627a74,'kkAwning',.81),slate:solid(0x383e41,'kkLid',.71),
    clay:solid(0x894937,'kkPlanter',.84),leaf:ctx.matLeafL||palette.hedge};
  let present=0;
  for(const [i,pair] of KACANG_PAIRS.entries()){
    const [a,b]=pair.map(id=>{const host=ctx.getB(id);return host && wingFrame(ctx,host);});
    if(!a&&!b)continue;
    const side=a&&b?Math.sign((b.f.cx-a.f.cx)*a.f.v[0]+(b.f.cz-a.f.cz)*a.f.v[1]):1;
    if(a)wing(ctx,a,m,side,i*2);
    if(b)wing(ctx,b,m,-side,i*2+1);
    if(a&&b){join(ctx,a,b,m);present++;}
  }
  neighbours(ctx,m);
  return present ? courtyard(ctx,K,m) : null;
}
