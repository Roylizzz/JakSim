import { edgeSite, kit, glazedCanopy, planter } from './thamrin-hotel-passes.js';

// Gallery-based public fronts. Building shells use OSM rings, equipment edges
// follow Esri imagery; no fabricated rooftop dining, pools, or store leases.
export const WAHID_HOTEL_HOSTS = Object.freeze({
  ashley:'w492902112', swiss:'w292990655', swissMislabel:'w484874638',
  verse:'w484874640', express:'w380531360', aone:'w483587470', aoneWing:'w483587471',
});

function podium(ctx,b,m,h,low=m.stone) {
  ctx.LMK.put(low,ctx.LK.ext([b.ring],-.18,h),b.fid);
}
function deck(ctx,b,m,H,scale=.95) {
  ctx.LMK.put(m.roof,ctx.LK.ext([b.scaleR(b.ring,scale)],H,H+.12),b.fid);
  const rim=ctx.LK.hollowParapet?.(b.ring,H-.015,H+.48,0,.26);
  if(rim)ctx.LMK.put(m.stone,rim,b.fid);
}
function siteFront(ctx,b,d,min=7) {
  return edgeSite(ctx,b,d,.007,min);
}
// Do not invent an ingress or push a planter onto the public pavement. Extend
// only toward the known frontage to the first asphalt/sidewalk buffer.
function margin(ctx,e,w,limit) {
  const roads=ctx.roadIntel;
  if(!roads?.minGroundEdgeClearance)return limit;
  let d=0;
  for(let v=.25;v<=limit+.01;v+=.25){
    if([-.48,0,.48].some(u=>roads.minGroundEdgeClearance(...e.fr.P(w*u,e.s*v),{driveOnly:true,maxDist:12})<1.35))break;
    d=v;
  }
  return d;
}
function paving(ctx,k,m,e,maxD,w) {
  const d=margin(ctx,e,w,maxD);
  k.box(m.paving,e.fr,0,e.s*d*.5,-.035,w,.099,d);
  return d;
}
function keepEntryClear(ctx,e,w,d) {
  if(d<2)return;
  const points=[-w/2,w/2].flatMap(u=>[.15,d].map(v=>e.fr.P(u,e.s*v)));
  const x=points.map(p=>p[0]), z=points.map(p=>p[1]);
  (ctx.CUSTOM_NO_TREE_RECTS??=[]).push([Math.min(...x),Math.max(...x),Math.min(...z),Math.max(...z)]);
}
function steps(k,m,e,u,w,d,y=.46) {
  for(let j=0;j<3;j++)k.box(m.paving,e.fr,u,e.s*(j+.5)*d/3,.04,w,y*(1-j/3),d/3+.015);
}
function entrance(k,m,e,u,w,y,h) {
  k.box(m.dark,e.fr,u,e.s*.045,y,w,h,.15);
  k.box(m.glass,e.fr,u,e.s*.14,y+.11,w-.22,h-.22,.055);
  for(const f of [-.49,-.25,0,.25,.49])k.box(m.metal,e.fr,u+w*f,e.s*.185,y,.048,h,.065);
}
function limitedPlants(ctx,k,m,e,w,d,t=.38) {
  if(d<1.1)return;
  for(const a of [-1,1])planter(ctx,k,m.dark,m.leaf,e.fr,a*w*.41,e.s*Math.min(1.65,d-.43),.065,w*.14,.65,t);
}
function rearWindows(ctx,b,m,front,H,base,yStep,second=null) {
  const k=kit(ctx,b.fid);
  for(const a of ctx.LK.edges(b.ring,9)){
    const [x,z]=[(a.a[0]+a.b[0])/2,(a.a[1]+a.b[1])/2];
    if(Math.hypot(x-front.x,z-front.z)<1 || (second&&Math.hypot(x-second.x,z-second.z)<1))continue;
    const f=k.frame(x,z,Math.atan2(a.b[1]-a.a[1],a.b[0]-a.a[0]));
    const s=(x-b.cx)*f.v[0]+(z-b.cz)*f.v[1]>0?1:-1;
    const n=Math.ceil(a.l/3.8);
    for(let j=0;j<n;j++)for(let y=base;y+1.40<H;y+=yStep) {
      const u=a.l*((j+.5)/n-.5);
      k.box(m.glass,f,u,s*.028,y,Math.min(a.l/n*.60,1.85),1.40,.105);
    }
  }
}
function note(ctx,b,t) {if(ctx.FT[b.fid])ctx.FT[b.fid].hSrc=t;}

export function buildAshleySabang(ctx,b,m) {
  const e=siteFront(ctx,b,[1,0],7);
  if(!e)return;
  const k=kit(ctx,b.fid),{fr,s,o,len}=e,H=24,w=len-.25;
  podium(ctx,b,m,H);
  deck(ctx,b,m,H,.91);
  rearWindows(ctx,b,m,e,H,5.95,2.92);
  // The 4 recessed bays are window surrounds, not balconies.
  for(let j=0;j<7;j++){
    const y=4.55+j*2.62;
    for(let i=0;i<4;i++){
      const u=w*((i+.5)/4-.5), span=w/4-.14;
      k.box(m.glass,fr,u,s*.035,y+.17,span-.27,1.96,.09);
      k.box(m.metal,fr,u,s*.22,y,span,.17,.39);
      k.box(m.metal,fr,u,s*.25,y+2.15,span,.31,.42);
      const gr=u+(i%2===j%2?1:-1)*span*.34;
      for(let t=-2;t<=2;t++)k.box(m.dark,fr,gr+t*.10,s*.24,y+.2,.042,1.92,.20);
    }
  }
  for(let i=0;i<=4;i++)k.box(m.dark,fr,w*(i/4-.5),s*.25,4.4,.11,19.15,.22);
  const D=paving(ctx,k,m,e,15.7,w*.92), cw=Math.min(6.8,w*.62);
  keepEntryClear(ctx,e,Math.min(4.5,cw),D);
  entrance(k,m,e,0,cw,.49,3.61);
  steps(k,m,e,0,cw,Math.min(1.55,Math.max(.55,D)),.48);
  k.box(m.stone,fr,0,s*.28,4.08,cw+.52,.34,.62);
  k.label(m.letters,fr,0,s*.62,3.40,'ASHLEY',...o,.68);
  k.label(m.blue,fr,0,s*.62,3.07,'SABANG',...o,.31);
  if(D>=1.25)for(const d of [-1,1]){
    const u=d*w*.435;
    for(const h of [.10,1.02,1.92]){
      planter(ctx,k,m.dark,m.leaf,fr,u,s*.63,h,w*.12,.46,.13);
    }
  }
  note(ctx,b,'Ashley Sabang 22 A–B · portal batu, tangga dan vegetasi vertikal di sisi Agus Salim berdasarkan foto operator. Atap servis, tanpa rooftop lounge terverifikasi.');
}

export function buildSwissBelinn(ctx,b,m) {
  const e=siteFront(ctx,b,[0,-1],12);
  if(!e)return;
  const k=kit(ctx,b.fid),{fr,s,o,len}=e,H=18.6,w=len-.23;
  podium(ctx,b,m,H,m.stone);
  deck(ctx,b,m,H,.92);
  rearWindows(ctx,b,m,e,H,4.65,2.94);
  const west=fr.u[0]<0?1:-1, side=west*w*.355, sideW=w*.24;
  const sideD=Math.min(25.5,Math.max(11,2*Math.abs(b.cz-e.z)-1.2));
  const V=-s*sideD*.5;
  k.box(m.metal,fr,side,V,H-.025,sideW,7.12,sideD-.45);
  k.box(m.dark,fr,side,s*.01,3.2,sideW,15.42,.28);
  k.box(m.metal,fr,side,s*.14,12.55,sideW,.15,.34);
  k.box(m.roof,fr,side,V,25.72,sideW-.3,.19,sideD-.75);
  k.box(m.roof,fr,side,V-s*sideD*.29,25.9,sideW*.66,1.36,4.1);
  for(let j=0;j<7;j++)for(const t of [-.22,.22]){
    const y=5.30+j*2.85;
    k.box(m.glass,fr,side+t*sideW,s*.232,y,sideW*.27,1.24,.105);
  }
  for(let j=0;j<6;j++)for(let z=1.1;z<sideD-1.07;z+=2.2)
    k.box(m.glass,fr,side-west*(sideW*.5+.025),-s*z,8.3+j*2.8,.09,1.44,1.66);
  const uMain=-west*w*.13,mw=w*.73;
  for(let j=0;j<4;j++)for(let i=0;i<5;i++){
    const u=uMain+mw*((i+.5)/5-.5), y=6.8+j*2.62+(i%2===j%2?.43:0);
    k.box(m.glass,fr,u,s*.05,y,mw/5-.24,1.23,.12);
    k.box(m.metal,fr,u,s*.24,y+1.16,mw/5-.065,.10,.48);
  }
  const D=paving(ctx,k,m,e,4.75,w*.97), u=west*w*.055;
  entrance(k,m,e,u,w*.27,.32,3.2);
  k.box(m.tile,fr,u-west*w*.24,s*.078,.24,w*.29,3.82,.20);
  entrance(k,m,e,u-west*w*.27,w*.18,.28,2.18);
  k.label(m.letters,fr,u-west*w*.22,s*.25,2.45,'BANG BANG',...o,.30);
  steps(k,m,e,u,w*.31,Math.min(1.65,Math.max(.6,D)),.31);
  const canopy=Math.min(3.1,Math.max(.58,D-.25));
  k.box(m.dark,fr,u,s*canopy*.49,3.95,w*.60,.48,canopy);
  k.label(m.letters,fr,u,s*(canopy+.07),4.09,'SWISS-BELINN',...o,.54);
  limitedPlants(ctx,k,m,e,w,D,.39);
  note(ctx,b,'Swiss-Belinn No. 135–137, satu host eks Favehotel/ARTOTEL. Dua sayap tinggi berbeda dan restoran BANG BANG di dasar, sesuai operator.');
}

// Four quads bevel a window into its opaque module. The sash is behind the
// modeled reveal, not printed on a solid flat band and not a balcony railing.
function foldedCells(ctx,k,b,m,e,{cols,rows,w,y0,pitch,depth,mode}) {
  const {fr,s}=e, vertices=[[],[],[],[]], ds=w/cols;
  function P(u,y,v){const [x,z]=fr.P(u,s*v);return [x,y,z];}
  function push(i,A,B,C,D){vertices[i].push(A,B,C,A,C,D);}
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const u=w*((i+.5)/cols-.5), y=y0+j*pitch, q=ds*.49;
    const flip=(i+j)%2?1:-1;
    const ext0=mode==='zig'?depth*(flip>0?1.02:.28):depth*.95;
    const ext1=mode==='zig'?depth*(flip<0?1.02:.28):depth*.95;
    const x0=u-q*(.57+flip*.18), x1=u+q*(.57-flip*.18);
    const A=P(u-q,y,ext0),B=P(u+q,y,ext1),C=P(u+q,y+pitch-.07,ext1),D=P(u-q,y+pitch-.07,ext0);
    const a=P(x0,y+pitch*.26,.13),bb=P(x1,y+pitch*.26,.13),c=P(x1,y+pitch*.85,.13),d=P(x0,y+pitch*.85,.13);
    push(0,A,B,bb,a);push(1,B,C,c,bb);push(2,C,D,d,c);push(3,D,A,a,d);
    k.box(m.glass,fr,(x0+x1)*.5,s*.087,y+pitch*.251,x1-x0+.02,pitch*.61,.09);
  }
  const mats=mode==='zig'?[m.stone,m.dark,m.dark,m.stone]:[m.stone,m.metal,m.stone,m.metal];
  for(let i=0;i<4;i++)ctx.LMK.put(mats[i],ctx.LK.tris(vertices[i],true),b.fid);
}

export function buildVerseLuxe(ctx,b,m) {
  const e=siteFront(ctx,b,[0,-1],7.8);
  if(!e)return;
  const k=kit(ctx,b.fid),{fr,s,o,len}=e,H=26.8,w=len-.30;
  podium(ctx,b,m,H);
  deck(ctx,b,m,H,.89);
  rearWindows(ctx,b,m,e,H,5.2,2.84);
  foldedCells(ctx,k,b,m,e,{cols:4,rows:8,w,y0:4.65,pitch:2.74,depth:.68,mode:'bevel'});
  const D=paving(ctx,k,m,e,17.2,w), cw=w*.66, cp=Math.min(D,3.65), west=fr.u[0]<0?1:-1;
  keepEntryClear(ctx,e,Math.min(4.35,cw),D);
  entrance(k,m,e,0,cw,.64,3.59);
  for(const u of [-cw*.5,cw*.5])k.box(m.tile,fr,u,s*.075,.07,.42,4.60,1.2);
  glazedCanopy(k,m.dark,m.glass,fr,0,s*(cp*.5+.11),4.43,cw+.52,Math.max(1.35,cp),s);
  steps(k,m,e,0,cw,Math.min(1.85,Math.max(.7,D)),.60);
  k.label(m.letters,fr,0,s*(Math.max(1.35,cp)+.18),4.46,'VERSE HOTEL',...o,.53);
  limitedPlants(ctx,k,m,e,w,D,.55);
  k.box(m.roof,fr,west*.70,-s*15.6,H+.12,4.1,1.18,3.1);
  note(ctx,b,'Verse Luxe No. 131 · delapan deret bukaan chamfer, kanopi baja-kaca dan tangga di antara planter. FamilyMart tidak dipasang di badan hotel karena persil tokonya belum terverifikasi.');
}

export function buildHolidayExpress(ctx,b,m) {
  const e=siteFront(ctx,b,[0,-1],12);
  if(!e)return;
  const k=kit(ctx,b.fid),{fr,s,o,len}=e,H=28,w=len-.14;
  podium(ctx,b,m,H);
  deck(ctx,b,m,H,.90);
  rearWindows(ctx,b,m,e,H,5.4,3.0);
  foldedCells(ctx,k,b,m,e,{cols:5,rows:7,w,y0:4.65,pitch:3.28,depth:1.12,mode:'zig'});
  // The official front has a broad thin horizontal canopy, pylons and
  // illuminated glass lobby. Local roof retained as plain service.
  const D=paving(ctx,k,m,e,4.7,w),cp=Math.min(4.03,Math.max(.84,D-.18));
  entrance(k,m,e,0,w*.83,.53,3.85);
  steps(k,m,e,0,w*.48,Math.min(1.42,Math.max(.6,D)),.50);
  k.box(m.stone,fr,0,s*cp*.5,4.52,w,.34,cp);
  k.box(m.metal,fr,0,s*cp,4.50,w,.22,.16);
  if(D>1.9)for(const u of [-.41,-.18,.18,.41])k.box(m.blue,fr,u*w,s*(cp-.34),.05,.20,4.47,.22);
  k.box(m.blue,fr,w*.19,s*.23,.51,w*.24,2.68,.15);
  k.label(m.letters,fr,w*.19,s*.34,2.48,'HOLIDAY INN',...o,.39);
  k.label(m.letters,fr,w*.19,s*.34,1.95,'EXPRESS',...o,.38);
  limitedPlants(ctx,k,m,e,w,D,.31);
  note(ctx,b,'IHG No. 123 · fasad lipat 5 bay, porte-cochère dan lobi sesuai galeri IHG. Bukan eks Holiday Inn di Dukuh Atas, tanpa lounge di atap.');
}

export function buildAone(ctx,b,m) {
  const e=siteFront(ctx,b,[.18,1],7);
  if(!e)return;
  const wing=ctx.getB?.(WAHID_HOTEL_HOSTS.aoneWing);
  const H=35,k=kit(ctx,b.fid),{fr,s,o,len}=e;
  podium(ctx,b,m,H,m.dark);
  deck(ctx,b,m,H,.84);
  if(wing) {
    // Geospatial side footprint aligns with the adjacent lower mass, not
    // BCA across the neighboring wall. Keep picking on one hotel.
    ctx.LMSKIP?.add(WAHID_HOTEL_HOSTS.aoneWing);
    const part={...wing,fid:b.fid};
    podium(ctx,part,m,17.5,m.dark);
    deck(ctx,part,m,17.5,.86);
    const f=siteFront(ctx,part,[.18,1],4);
    if(f)for(let j=0;j<4;j++)k.box(m.glass,f.fr,0,f.s*.04,4.7+j*2.8,f.len-.44,1.74,.10);
  }
  const east=siteFront(ctx,b,[1,0],20);
  rearWindows(ctx,b,m,e,H,4.9,3.12,east);
  if(east){
    const a=east, eastNorth=a.fr.u[1]>0?-1:1, ew=a.len-.22;
    for(let j=0;j<9;j++){
      const y=5.15+j*3.13;
      for(let i=0;i<9;i++){
        const u=eastNorth*ew*(.5-(i+.5)/9);
        k.box(m.glass,a.fr,u,a.s*.083,y,ew*(i<4?.079:.070),1.90,.13);
        if(i>=4)k.box(m.stone,a.fr,u+eastNorth*ew*.039,a.s*.227,y-.08,.21,2.58,.46);
      }
      k.box(m.metal,a.fr,eastNorth*ew*.26,a.s*.246,y+2.04,ew*.48,.12,.47);
      k.box(ctx.lbGlow??m.light,a.fr,eastNorth*ew*.26,a.s*.49,y+2.02,ew*.47,.065,.050);
    }
  }
  const w=len-.32,D=paving(ctx,k,m,e,3.92,w),cw=w*.89,cp=Math.min(3.25,Math.max(.80,D-.13));
  for(let j=0;j<9;j++){
    const y=5.26+j*3.11;
    k.box(m.glass,fr,0,s*.055,y,w-.27,1.94,.11);
    for(const c of [-.29,0,.29])k.box(m.metal,fr,c*w,s*.102,y,.13,1.94,.16);
    k.box(m.metal,fr,0,s*.21,y+1.98,w,.11,.43);
  }
  k.box(m.glass,fr,0,s*.145,32.0,w*.93,2.66,.20);
  entrance(k,m,e,0,cw,.16,3.81);
  k.box(m.dark,fr,0,s*cp*.49,4.14,cw,.32,cp);
  k.label(m.letters,fr,0,s*(cp+.043),4.285,'AONE HOTEL',...o,.48);
  k.label(m.letters,fr,0,s*.29,33.21,'AONE',...o,.63);
  limitedPlants(ctx,k,m,e,w,D,.36);
  note(ctx,b,'AONE Hotel No. 80 · strip kaca dan pencahayaan arsitektural sesuai foto, dua tapak massa yang sudah ada, kolam di dalam bangunan dan bukan atap.');
}

