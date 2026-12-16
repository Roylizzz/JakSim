import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pointInRing, distToRingBoundary } from '../arch/tectonic-kernel.js';
import { put3DText } from './text-3d.js';

// ThamrinCity™ architectural serif letterfronts, traced in panel space from
// the July 2025 north-entry photo. March 2026 city photography confirms the
// same raised red wordmark at the southeast stone planter. Not the old JACC
// web lock-up or a synthesized all-caps font. Polygons have all holes intact.
export const TC_SIGN_PROFILES = [[[[14,42],[23,19],[101,22],[102,27],[104,27],[100,48],[97,48],[96,46],[93,47],[91,38],[84,31],[74,31],[70,33],[65,54],[64,44],[50,102],[48,104],[48,107],[56,108],[56,115],[54,116],[46,116],[46,114],[45,116],[34,116],[24,114],[25,117],[20,116],[22,107],[30,107],[32,104],[50,32],[38,31],[35,35],[33,34],[30,38],[27,38],[25,40],[26,42],[21,46],[19,45],[19,47],[14,46]]],[[[86,112],[88,106],[96,105],[97,97],[100,95],[99,89],[102,83],[102,77],[104,76],[103,68],[106,66],[105,62],[107,61],[106,58],[110,47],[110,38],[111,34],[113,34],[113,32],[111,32],[112,30],[107,30],[105,28],[107,22],[108,20],[115,19],[131,19],[133,22],[125,59],[129,56],[130,49],[136,50],[137,48],[142,48],[147,45],[156,45],[157,47],[165,48],[170,54],[170,56],[168,55],[168,72],[160,106],[168,106],[171,108],[171,116],[162,118],[142,116],[142,106],[145,100],[143,98],[146,97],[146,89],[148,86],[147,78],[150,77],[148,73],[149,69],[152,71],[152,68],[150,68],[150,62],[152,61],[150,61],[150,59],[145,60],[147,57],[141,58],[138,61],[138,64],[133,66],[135,68],[129,72],[130,74],[125,75],[125,77],[127,77],[126,79],[124,79],[125,73],[122,76],[115,103],[115,106],[118,106],[119,103],[119,117],[88,116]]],[[[173,99],[175,99],[176,93],[181,89],[181,87],[183,87],[183,85],[185,87],[188,84],[195,82],[192,80],[223,80],[224,68],[223,65],[220,64],[206,64],[202,67],[204,74],[202,76],[199,76],[198,78],[188,77],[183,71],[183,65],[186,63],[185,61],[187,61],[188,58],[193,55],[205,52],[218,52],[229,54],[237,60],[240,60],[242,64],[242,67],[240,66],[241,82],[243,83],[239,84],[236,105],[240,105],[240,107],[243,106],[243,111],[244,107],[246,108],[244,116],[226,118],[224,116],[213,114],[213,116],[203,117],[183,116],[178,113],[178,111],[176,113]],[[192,103],[192,106],[195,108],[211,107],[218,103],[217,100],[220,100],[220,92],[211,91],[202,94],[196,97],[196,101]]],[[[247,113],[249,106],[255,106],[255,104],[257,104],[256,102],[259,100],[258,97],[260,94],[261,82],[263,81],[261,78],[263,71],[261,67],[257,66],[256,57],[260,53],[283,54],[284,60],[287,55],[296,55],[297,53],[307,54],[310,58],[317,60],[318,62],[324,62],[329,58],[340,56],[355,56],[355,58],[359,58],[360,62],[365,65],[365,80],[361,106],[367,108],[368,115],[366,115],[366,117],[343,116],[344,97],[348,76],[346,73],[347,70],[342,67],[331,69],[326,74],[325,78],[323,77],[322,79],[318,107],[327,108],[327,115],[323,118],[309,116],[306,118],[295,118],[291,116],[292,108],[298,107],[300,105],[299,102],[302,102],[305,79],[302,67],[290,68],[284,75],[283,80],[280,78],[276,107],[284,107],[283,115],[286,114],[286,117],[263,117],[250,119]]],[[[373,113],[376,107],[381,106],[386,74],[384,68],[380,68],[378,65],[378,59],[380,57],[402,56],[404,57],[404,61],[406,61],[406,58],[426,56],[435,62],[436,75],[429,79],[429,81],[422,82],[422,80],[419,81],[414,78],[413,72],[410,71],[411,69],[408,69],[406,74],[404,74],[405,76],[403,79],[403,85],[401,84],[398,105],[400,107],[405,105],[406,112],[408,113],[403,113],[403,116],[394,117],[375,116]]],[[[441,65],[445,56],[453,53],[448,51],[446,48],[446,39],[450,35],[457,33],[462,35],[464,39],[463,50],[454,52],[454,54],[460,53],[464,64],[464,69],[459,73],[460,75],[457,80],[458,85],[461,88],[461,95],[455,115],[443,115],[442,113],[441,88],[446,84],[446,74],[442,71]]],[[[465,108],[466,105],[473,105],[475,99],[477,70],[476,67],[470,66],[468,63],[470,54],[494,53],[494,57],[496,57],[503,52],[518,52],[529,58],[534,73],[532,100],[533,102],[539,103],[539,111],[520,113],[515,111],[514,98],[516,89],[516,69],[512,64],[507,65],[507,63],[504,63],[504,65],[501,66],[499,65],[499,67],[496,68],[492,81],[491,101],[492,104],[498,104],[501,107],[499,111],[491,114],[467,115],[465,113]]],[[[538,60],[540,50],[544,45],[545,40],[557,27],[566,21],[586,14],[628,14],[626,39],[625,37],[621,38],[618,29],[607,22],[594,22],[585,25],[578,25],[572,29],[570,33],[568,32],[569,34],[564,39],[558,61],[560,80],[564,83],[570,93],[573,95],[576,94],[576,96],[583,96],[584,98],[601,99],[609,96],[620,87],[626,76],[630,77],[632,86],[628,95],[621,104],[613,105],[613,107],[609,108],[603,106],[602,108],[593,109],[581,108],[575,110],[573,108],[572,110],[564,108],[565,106],[560,104],[556,104],[555,101],[551,100],[548,96],[541,84]]],[[[638,44],[645,40],[653,40],[654,42],[658,42],[659,45],[659,55],[654,62],[654,71],[658,73],[657,101],[655,104],[645,104],[642,100],[639,74],[643,71],[644,65],[638,57]]],[[[640,26],[647,20],[655,21],[659,25],[658,36],[652,39],[645,39],[640,34]]],[[[665,42],[674,38],[681,31],[683,27],[683,19],[686,18],[695,19],[695,36],[711,37],[711,48],[696,50],[697,84],[700,89],[713,89],[714,94],[710,100],[692,101],[684,97],[679,84],[678,53],[667,52],[665,49]]],[[[717,35],[720,32],[739,32],[741,39],[740,69],[742,70],[740,78],[741,81],[746,84],[750,84],[749,86],[754,86],[754,84],[756,85],[759,81],[761,82],[764,79],[766,66],[764,42],[761,41],[762,39],[757,40],[756,32],[760,29],[785,29],[786,38],[780,41],[782,65],[781,84],[783,85],[782,108],[777,123],[773,128],[767,128],[764,129],[764,131],[758,132],[752,132],[749,130],[742,132],[739,128],[736,128],[736,125],[738,125],[737,123],[742,119],[758,121],[761,117],[763,118],[767,106],[765,98],[766,91],[764,89],[763,93],[742,95],[735,93],[735,91],[731,91],[726,79],[724,68],[724,47],[719,45],[719,42],[717,42]]]];
export const CITY_MALL_HOST='w121706055';
export const TC_FRONT_HOSTS=['w155106895','w494044946','w494044938','w494044984','w494044949'];
export const TC_NO_GENERIC_TREES=[
  [-1280,-1220,1130,1176],[-1133,-1089,1319,1332],
];
export const TC_NORTH_FORECOURT={
  x:-1253.5,z:1174.4,a:.123,v:-8.48, y:10.39,width:25.3,
};
export const TC_SE_FORECOURT={x:-1111.5,z:1305.5,a:-.22,r:22.1,width:16.7};
export const TC_FRONT_WALKS=[
  { side:'opposite', path:[[-1310.2,1085.3],[-1303.1,1088.60],[-1294.6,1092.75]], width:1.78 },
  { side:'opposite', path:[[-1272.3,1102.9],[-1267.2,1104.2],[-1258.3,1106.2],[-1254.4,1107.1]], width:1.60 },
  { side:'opposite', path:[[-1222.0,1110.7],[-1213.5,1112.20],[-1202.1,1113.85],[-1192.5,1115.2]], width:2.48 },
  { side:'mall', path:[[-1266.0,1134.5],[-1255.0,1136.70],[-1241.5,1139.44],[-1230.3,1141.00]], width:3.10 },
  { side:'mall', path:[[-1224.7,1140.15],[-1217.5,1140.25],[-1210.0,1141.18]], width:1.70 },
  { side:'mall', path:[[-1195.7,1143.90],[-1188.5,1144.65],[-1179.0,1145.0]], width:1.55 },
];
export const TC_TREES=[
  [-1308.6,1083.20,'ketapang_tier',.82,.54,3],[-1298.1,1088.06,'ketapang_tier',.76,1.2,3],
  [-1269.7,1101.36,'ketapang_tier',.73,.8,3],[-1212.5,1109.4,'ketapang_tier',.67,.5,3],
  [-1192.6,1112.8,'ketapang_tier',.83,1.1,3],[-1178.4,1145.85,'palem',.69,.5,3],
  [-1120.8,1328.1,'palem',.68,.95,3],[-1092.9,1321.3,'palem',.75,.35,3],
];

function toPath(Ctor,ring) {
  const path=new Ctor();
  ring.forEach(([x,y],i)=>path[i?'lineTo':'moveTo']((x-398)/772,(111-y)/772));
  path.closePath();
  return path;
}

export function buildThamrinCityWordmark(ctx,wf,u,v,y,w,fid,m,{
  signDepth=.19,look=-1, mountingY=y-.85,
}={}) {
  const {LMK,LK}=ctx, [x,z]=wf.P(u,v), nx=wf.v[0]*look,nz=wf.v[1]*look;
  const gs=[];
  const basis=new THREE.Matrix4().makeBasis(new THREE.Vector3(nz,0,-nx),new THREE.Vector3(0,1,0),new THREE.Vector3(nx,0,nz));
  for(const [outer,...holes] of TC_SIGN_PROFILES) {
    const p=toPath(THREE.Shape,outer);
    p.holes=holes.map(h=>toPath(THREE.Path,h));
    const g=new THREE.ExtrudeGeometry(p,{depth:signDepth,bevelEnabled:false,curveSegments:1});
    gs.push(g.scale(w,w,1).applyMatrix4(basis).translate(x,y,z));
  }
  const letters=mergeGeometries(gs);
  gs.forEach(g=>g.dispose());
  letters.userData.thamrinCityWordmark=true;
  LMK.put(m.red,letters,fid,{keepMacro:true});

  // Rail + four real mounting locations. At the lobby the red letterfront is
  // freestanding above teal steel, not planted in the 35 m roof fascia.
  const sf=LK.frame(x,z,Math.atan2(-nx,nz)), hl=w*.152;
  const put=(mat,g)=>LMK.put(mat,g,fid,{keepMacro:true});
  for(const h of [.09,.51])put(m.iron,LK.box(sf,0,-.15,y+hl*h,w*.994,.075+hl*.025,.15));
  for(const p of [-.39,-.126,.136,.405]){
    const ly=y+hl*.49;
    put(m.iron,LK.box(sf,w*p,-.17,mountingY,.14,Math.max(.24,ly-mountingY),.19));
  }
  const [tx,tz]=sf.P(w*.525,-.004);
  put3DText(LMK,m.tm,'TM',tx,y+hl*.80,tz,nx,nz,hl*.157,.095,fid,.036,.06);
}

function ribbon(r,width,offset=0){
  function side(d){
    const normals=r.slice(1).map(([x,z],i)=>{const dx=x-r[i][0],dz=z-r[i][1],l=Math.hypot(dx,dz);return [-dz/l,dx/l];});
    return r.map(([x,z],i)=>{
      const a=normals[Math.max(0,i-1)],b=normals[Math.min(normals.length-1,i)],f=d/(1+a[0]*b[0]+a[1]*b[1]);
      return [x+f*(a[0]+b[0]),z+f*(a[1]+b[1])];
    });
  }
  return [...side(offset-width/2),...side(offset+width/2).reverse()];
}

export function addTcLandscape(ctx,m){
  const {LMK,LK}=ctx;
  const path=(mat,r,w,y,top,off)=>LMK.put(mat,LK.ext([ribbon(r,w,off)],y,top),-1,{keepMacro:true});
  for(const {side,path:r,width} of TC_FRONT_WALKS){
    path(side==='opposite'?m.paver:m.lightG,r,width,.048,.168);
    path(m.stone,r,.18,.051,.198,width*.48);
  }
  if (ctx.state) {
    const extraTrees = (ctx.state.EXTRA_TREES ??= []);
    for (const t of TC_TREES) extraTrees.push(t);
  }
}

export function addTcSouthEntrance(ctx,fid,m){
  const {LMK,LK}=ctx,{x,z,r,a,width}=TC_SE_FORECOURT;
  const f=LK.frame(x,z,a), P=(u,v)=>f.P(u,v);
  const arc=(r0,r1,span=.49)=>[
    ...Array.from({length:21},(_,i)=>{const t=-span+2*span*i/20;return P(Math.sin(t)*r1,Math.cos(t)*r1);}),
    ...Array.from({length:21},(_,i)=>{const t=span-2*span*i/20;return P(Math.sin(t)*r0,Math.cos(t)*r0);}),
  ];
  const put=(mat,g)=>LMK.put(mat,g,fid,{keepMacro:true});
  // There are two openings beside the raised planter. Do not fill the
  // entire rotunda base with a solid disc or drop an apron onto Teluk Betung.
  put(m.paver,LK.ext([arc(23.22,25.2,.53)],.049,.183));
  put(m.stone,LK.ext([arc(20.4,23.24)],-.065,1.26));
  put(m.lightG,LK.ext([arc(20.32,23.29)],1.26,1.47));
  put(m.leaf,LK.ext([arc(20.82,22.72)],1.469,1.57));
  const shrub=[];
  for(let i=0;i<17;i++) {
    const t=-.46+i*.0575, rr=i%2?21.1:22.55,[px,pz]=P(Math.sin(t)*rr,Math.cos(t)*rr);
    shrub.push([px,1.56,pz,a+.69*i,.90,.52+i%3*.055,1.0,.28,.51,.13,i%4?'shrub':'shrubPucuk']);
  }
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('tc-south-hedge',shrub);
  else ((globalThis.window??globalThis).__EXTRA_SHRUBS??=[]).push(...shrub);
  buildThamrinCityWordmark(ctx,f,0,r,2.02,width,fid,m,{look:1,signDepth:.21,mountingY:1.49});
}

export function buildTcNorthArcade(ctx,{fid,ring},m){
  const {LK,LMK}=ctx, f=LK.frame(-1254.4,1167.9,.121);
  const put=(mat,g)=>LMK.put(mat,g,fid,{keepMacro:true});
  put(m.glass,LK.ext([LK.safeInset(ring,.33)],9.53,9.79));
  put(m.steel,LK.hollowParapet(LK.safeInset(ring,.09),9.29,9.94,0,.34));
  for(let i=0;i<11;i++) {
    const u=-22+4.4*i;
    const vs=Array.from({length:45},(_,j)=>-7.1+j*.325)
      .filter(v=>pointInRing(...f.P(u,v),ring)&&distToRingBoundary(...f.P(u,v),ring)>.17);
    if(vs.length<3)continue;
    const lo=vs[0],hi=vs.at(-1);
    put(m.cream,LK.box(f,u,(lo+hi)/2,9.79,.15,.118,hi-lo));
    if(i%2===1){
      put(m.steel,LK.box(f,u,(lo+hi)/2,9.11,.38,.5,hi-lo));
      for(const v of [lo+.46,hi-.62]){
        const pt=f.P(u,v);
        if(!ctx.roadIntel||ctx.roadIntel.minGroundEdgeClearance(...pt,{driveOnly:true,maxDist:10})>.45) {
          put(m.steel,LK.box(f,u,v,.12,.31,9.25,.38));
        }
      }
    }
  }
}

// Keep previously curated Shalva Hotel entrance and parking. These neighbors
// stay individually separated, without fabricating storefront brands.
export function buildTcOppositeHouse(ctx,b,m,i){
  const {LK,LMK}=ctx,{fid,ring,cx,cz}=b;
  const put=(mat,g)=>LMK.put(mat,g,fid,{keepMacro:true});
  const inset=d=>LK.safeInset(ring,d);
  const school=i===0, h=school?7.5:[0,6.30,6.62,6.45,6.85][i];
  put(m.stone,LK.ext([inset(.12)],-.08,.58));
  put(i%2?m.cream:m.warm,LK.ext([inset(.28)],.58,h));
  const up=school?3.65:3.29;
  for(const e of LK.edges(ring,4.8)) {
    const p=e.fr.P(e.l/2,.26),side=pointInRing(...p,ring)?-1:1;
    const n=Math.round(e.l/(school?4.6:3.3));
    for(let j=0;j<n;j++)for(const [yF,yH] of [[1.23,1.54],[up+.66,1.23]]) {
      const u=e.l*(j+.5)/n,w=Math.min(2.48,e.l/n*.66);
      put(m.cream,LK.box(e.fr,u,-side*.24,yF-.14,w+.25,yH+.27,.17));
      put(m.glass,LK.box(e.fr,u,-side*.148,yF,w,yH,.08));
      for(const t of [-.32,.32])put(m.cream,LK.box(e.fr,u+w*t,-side*.098,yF,.046,yH,.065));
    }
  }
  put(m.cream,LK.ext([inset(.10)],h-.22,h));
  put(i===2?m.charcoal:i===4?m.rust:m.clay,LK.polyLimasan(inset(.13),h,school?2.80:2.14,0,school?5.9:3.1,4));
}

