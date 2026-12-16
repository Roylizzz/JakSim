import * as THREE from 'three';
import { pointInRing, PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { rectsWithHoles } from './komdigi-site-plan.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { put3DText } from './text-3d.js';

export const RUSUN_ID = 'w505444563', KPP_ID = 'w121706041', ANNEX_ID = 'w505471949', SDN_ID = 'w495395064';
export const RUSUN_STALE_GAPFILL = 'ov_62cd3408a5';
export const RUSUN_COURT = {x:-1933.2,z:329.8,w:17.4,l:33.7,a:Math.atan2(-1,17)};
export const RUSUN_CORE_XZ = [[-1984,294,7.8,6.5],[-1982,344,8.56,7.45],[-1992,314,7.5,11.7]];
export const RUSUN_PLANT = [[-1976,310,'glodokan',.71],[-1962.4,308.5,'palem',.91],
  [-1961,331.4,'glodokan',.73],[-1976.9,334.2,'palem',.75],[-1922.4,308.7,'glodokan',.72],
  [-1921,336.7,'angsana',.74],[-1924.1,349.7,'glodokan',.79],[-1959.3,359.9,'ketapang_tier',.71]];

const closedRect=(u,v,w,h)=>new THREE.Path([
  new THREE.Vector2(u,v),new THREE.Vector2(u+w,v),new THREE.Vector2(u+w,v+h),new THREE.Vector2(u,v+h)]);

function workshop(ctx,fid) {
  const { ext, box, cyl, frame } = ctx.LK;
  const put=(mat,g,role)=>ctx.LMK.put(mat,g,fid,{role});
  const at=frame(0,0,0);
  const block=(mat,f,u,v,y,w,h,d,role)=>put(mat,box(f,u,v,y,w,h,d),role);
  const layer=(mat,r,y0,y1,role)=>put(mat,ext([r],y0,y1),role);
  const pole=(mat,f,u,v,y,h,r,role)=>put(mat,cyl(...f.P(u,v),y,h,r,r,10),role);
  function line(mat,p,q,y,w,h,role) {
    const d=Math.hypot(p[0]-q[0],p[1]-q[1]);
    if(d<.03)return;
    block(mat,frame(p[0],p[1],Math.atan2(q[1]-p[1],q[0]-p[0])),d/2,0,y,d,h,w,role);
  }
  return {put,at,block,layer,pole,line};
}

// Connected A/B/C geometry, surface attached to verified H footprint. Each
// shader material only describes paint/reflectance; perforations are real
// recessed openings, including open vertical circulation slots.
export function buildRusunKSTubun(ctx,b,m) {
  const {frame,edges,safeInset,hollowParapet}=ctx.LK;
  const {block,layer,pole,line,put,at}=workshop(ctx,b.fid);
  const ring=safeInset(b.ring,.83), h=b.r.h, deck=10.37, rows=13, fl=(h-deck)/rows;
  const core=safeInset(ring,.81), lobby=safeInset(ring,.54);
  const es=edges(ring,3); // +v into CCW ring, -v is outward
  layer(m.plinth,ring,PLINTH_EMBED_Y,.22,'foundation');
  layer(m.dark,safeInset(ring,1.28),.255,deck-.325,'garage-back');
  for(const y of [3.57,6.90,deck-.40])layer(m.body,lobby,y-.32,y,'podium-slab');
  // Continuous sills and restrained glazed bays. Keep the depths separate
  // from columns and each of the structural slabs they meet.
  for(const e of es) {
    const {fr,l,n}=e, end=l<24 && Math.abs(e.t[1])>.7, cells=Math.max(2,Math.round(l/4.45));
    const edgePad=l<20?.45:.66;
    for(const y of [.255,3.632,6.955]){
      const openingH=y<1?3.10:y<4?2.91:2.94;
      block(m.plinth,fr,l/2,.40,y,l-edgePad*2,.615,.28,'garage-sill');
      if(end)block(m.body,fr,l/2,.58,y+.71,l-1.50,1.38,.12,'garage-core');
      for(let j=0;j<cells;j++){
        const u = edgePad+(j+.5)*(l-2*edgePad)/cells;
        block(m.plinth,fr,u,.19,y+.02,.48,openingH,.43,'garage-pier');
        if(!end&&y<1&&j%3===1)block(m.glass,fr,u,.76,y+.715,l/cells-1.63,2.14,.045,'garage-glazed-bay');
      }
    }
    block(m.plinth,fr,l/2,.21,deck-.75,l-.26,.75,.41,'podium-spandrel');
    const apertures=[], bands=[], glazing=[];
    const long=Math.abs(e.t[0])>.67, inner=n[0]>.6 && l>26 && l<43;
    const cellsUp=Math.max(3,Math.round(l/(long?3.2:inner?3.8:4.9))), step=l/cellsUp;
    const strips=wideCells(cellsUp,long,inner);
    for(let k=0;k<rows;k++) {
      for(let j=0;j<cellsUp;j++){
        const mid=(j+.5)*step, y=k*fl, slot=strips.includes(j), pair=long && ((k*3+j*2)%13<2) && !slot;
        const w=slot?Math.min(step*.48,1.40):pair?step*.62:Math.min(step*.36,long?1.23:.97);
        const sy=slot?.24:pair?1.40:1.15, ht=slot?fl-.57:pair?.97:1.32;
        const x=mid-w/2;
        apertures.push(closedRect(x,y+sy,w,ht));
        if(slot){
          bands.push([m.orange,mid+step*.41,y+1.11,step*.22,.93]);
        } else {
          glazing.push([mid,y+sy,w,ht,pair]);
          if(long || inner) {
            const cross=(k+j*3)%9;
            if((cross===0||cross===2||cross===5||cross===7)&&j>0&&j<cellsUp-1)bands.push([cross===5?m.panel:m.mint,mid,y+.28,step*.61,.60]);
          }
        }
      }
    }
    const face=new THREE.Shape(closedRect(0,0,l,h-deck).getPoints());
    face.holes=apertures;
    put(m.body,new THREE.ExtrudeGeometry(face,{depth:.37,bevelEnabled:false}).rotateY(fr.ry).translate(fr.cx,deck,fr.cz),'upper-punched-concrete');
    // Batch flat color infills and panes per facade. Jamb shadows come from the
    // punched wall's real .37 m reveal, not half a dozen tiny overlapping boxes.
    const faces=new Map();
    const addFace=(mat,u,v,y,w,ht)=>{
      const t=faces.get(mat)??[];
      const P=(x,j)=>fr.P3(u+x*w*.5,v,deck+y+j*ht);
      t.push(...ctx.LK.quad(P(-1,0),P(-1,1),P(1,1),P(1,0)));
      faces.set(mat,t);
    };
    for(const [mat,u,y,w,panelH] of bands)addFace(mat,u,-.022,y,w,panelH);
    for(const [u,y,w,ht,pair] of glazing){
      addFace(m.glass,u,.397,y+.007,w-.015,ht-.014);
      if(pair)for(const f of [-.24,0,.24])addFace(m.trim,u+f*w,.382,y+.005,.049,ht-.010);
    }
    for(const [mat,pts] of faces)put(mat,ctx.LK.tris(pts),'upper-attached-insets');
    // Coral outer service return, distinct from grey upper panels; inset slit windows survive.
    if(!long&&l<22) {
      const u=.9;
      block(m.coral,fr,u,-.14,deck,.66,h-deck-.148,.25,'service-pilaster');
      block(m.coral,fr,l-u,-.14,deck,.66,h-deck-.148,.25,'service-pilaster');
    }
  }
  layer(m.dark,core,deck,h-.24,'recessed-backwall');
  layer(m.deck,safeInset(ring,.095),h-.194,h+.076,'concrete-roof');
  put(m.trim,hollowParapet(ring,h,h+.71,.031,.22),'roof-parapet');
  const angle=Math.atan2(-4.5,55.4);
  for(const [i,[x,z,w,d]] of RUSUN_CORE_XZ.entries()){
    const f=frame(x,z,angle), th=i===2?3.25:2.43;
    block(i===2?m.metal:m.panel,f,0,0,h,w,th,d,'roof-core');
    block(i===2?m.blueRoof:m.trim,f,0,0,h+th,w+.17,.18,d+.24,'roof-core-cap');
    block(m.dark,f,0,d*.486,h+.38,w*.64,1.34,.035,'roof-louver');
    if(i===2) {
      for(const u of [-1.75,1.75])pole(m.metal,f,u,0,h+th+.18,1.10,.79,'roof-tank');
    }
  }
  // The pavilion/recess opens east toward the mapped loop. A photographed
  // low orange patterned signboard and lawn sit in front of Tower B.
  const cour=frame(-1985.3,321.3,Math.atan2(36,3));
  const sign=frame(-1976.95,321.0,Math.atan2(36,3));
  const letter = (mat,t,f,u,v,y,s)=>put3DText(ctx.LMK,mat,t,...unpackText(f,u,v,y),s,.087,b.fid,.12,.037);
  block(m.paver,cour,.11,-4.4,.031,20.65,.143,8.6,'front-threshold');
  block(m.paver,cour,.75,2.02,.03,8.20,.159,4.32,'front-threshold');
  block(m.plinth,cour,.65,.52,.189,7.34,.23,1.18,'entrance-step');
  block(m.glass,cour,.65,.292,.419,7.11,3.59,.165,'lobby-door');
  for(const u of [-3.24,-1.94,-.72,.65,2.04,3.25,4.1])block(m.trim,cour,u,.162,.419,.12,3.52,.19,'lobby-mullion');
  block(m.metal,cour,.65,-2.15,4.18,10.54,.26,5.8,'entry-canopy');
  block(m.orange,cour,.65,.31,4.44,7.62,.232,1.23,'entry-canopy-fascia');
  for(let i=-3;i<4;i++){
    block(m.orange,cour,.65+i*.98,-.28,5.38,.79,4.08,.13,'entry-decor-panel');
    block(m.trim,cour,.65+i*.98-.119,-.357,6.48,.10,1.54,.045,'entry-decor-trim');
    block(m.metal,cour,.65+i*.98+.127,-.36,7.85,.132,.19,.041,'entry-decor-trim');
  }
  for(const u of [-4.22,5.27])pole(m.trim,cour,u,-4.45,.174,4.01,.18,'entry-canopy-post');
  for(const [u,mat] of [[-2.65,m.coral],[0,m.mint],[2.65,m.panel]])block(mat,sign,u,0,.02,2.65,2.37,.28,'entry-name-wall');
  letter(m.dark,'KS TUBUN',sign,0,-.201,.51,1.02);
  letter(m.dark,'RUSUNAWA',sign,0,-.201,1.66,.38);
  pole(m.metal,sign,.3,-1.08,.046,7.41,.075,'flag-pole');
  block(m.coral,sign,.98,-1.08,6.88,1.36,.28,.05,'flag');
  block(m.trim,sign,.98,-1.08,6.61,1.36,.27,.05,'flag');

  // Recreation court follows the riverside buffer rather than the
  // apartment axes. Surface and props are on a single fitted dry parcel.
  const {x,z,a,w,l}=RUSUN_COURT, sport=frame(x,z,a),
    C=(u,v)=>sport.P(u,v), p=(p1,p2,mw=.10)=>line(m.trim,C(...p1),C(...p2),.230,mw,.020,'court-paint');
  block(m.courtEdge,sport,0,0,.026,w+.6,.143,l+.50,'court-kerb');
  block(m.courtRed,sport,0,0,.169,w,.036,l,'court-hardscape');
  p([-w/2+.6,-l/2+.65],[-w/2+.6,l/2-.65]);
  p([w/2-.6,-l/2+.65],[w/2-.6,l/2-.65]);
  for(const sg of [-1,1]){
    block(m.courtBlue,sport,0,sg*12.43,.205,6.23,.026,7.42,'court-paint-zone');
    // hoops face inwards; the adjacent public lane outside the apron stays unblocked.
    const end=sg*(l/2-1.13);
    pole(m.metal,sport,0,end,.205,3.76,.10,'court-hoop-post');
    block(m.metal,sport,0,end-sg*.57,3.73,.112,.112,1.25,'court-hoop-arm');
    block(m.trim,sport,0,end-sg*1.16,3.03,1.76,1.07,.082,'court-hoop-board');
    const [hx,hz]=C(0,end-sg*1.51);
    const hoop=new THREE.TorusGeometry(.24,.034,5,14).rotateX(-Math.PI/2).translate(hx,3.08,hz);
    put(m.orange,hoop,'court-hoop-rim');
    p([-w/2+.6,sg*(l/2-.65)],[w/2-.6,sg*(l/2-.65)]);
    p([-3.08,sg*8.77],[3.08,sg*8.77]);
    for(const s of [-1,1])p([s*3.08,sg*8.77],[s*3.08,sg*15.56]);
  }
  p([-w/2+.64,0],[w/2-.64,0]);
  for(let i=0;i<20;i++){const a=i/20*Math.PI*2,b=(i+1)/20*Math.PI*2;p([1.82*Math.cos(a),1.82*Math.sin(a)],[1.82*Math.cos(b),1.82*Math.sin(b)],.075);}
  // Parking on the south side is visual anchors; no fictional through road or interior vehicle graph.
  layer(m.paver,[[-2009.3,360.12],[-1994.4,359.57],[-1993.9,365.07],[-2008.86,365.74]],.012,.086,'parking-apron');
  for(const [i,px] of [-2007.1,-2004.3,-2001.5,-1998.7,-1995.9].entries()){
    const pz=362.65-(px+2007.1)*.085;
    if(!clearPoint(ctx,ring,px,pz,2.60))continue;
    block(m.trim,at,px-1.42,pz,.086,.11,.025,4.72,'parking-divider');
    block(m.metal,at,px,pz-2.03,.086,1.08,.09,.16,'parking-stop');
    if(ctx.WORLD_ANCHORS&&i!==1)parkVehicle(ctx,px,pz,0,.11,i===3?'motor':'car');
  }
}

function unpackText(f,u,v,y) {
  const [x,z]=f.P(u,v);return [x,y,z,-f.v[0],-f.v[1]];
}
function wideCells(n,long,inner) {
  return Array.from({length:n},(_,j)=>j).filter(j=>j>0&&j<n-1&&(long? j%5===3:inner?j%4===1:false));
}
function clearPoint(ctx,ring,x,z,pad=.8) {
  return !pointInRing(x,z,ring) && !ctx.roadIntel?.isOnGroundCarriageway?.(x,z,pad);
}
function placePlant(ctx,ring,a) {
  const list=ctx.state.EXTRA_TREES??=[];
  const out=a.filter(([x,z])=>clearPoint(ctx,ring,x,z,1.05)).map(q=>[...q,.84,2,.165]);
  list.push(...out);
  return out;
}
export function initRusunKSTubunParcel(ctx,ring) {
  const trees=placePlant(ctx,ring,RUSUN_PLANT);
  const a=[-1978,-1918,302,349.1];
  (ctx.CUSTOM_NO_TREE_RECTS??=[]).push(...rectsWithHoles(a,trees.filter(([x,z])=>x>=a[0]+.8&&x<=a[1]-.8&&z>=a[2]+.8&&z<=a[3]-.8),.8));
  (ctx.CUSTOM_STERILE_RECTS??=[]).push([-1942.5,-1923.5,312,348.2],[-1983.0,-1960,309,331.0]);
}

function bearing(ctx,ring){const e=ctx.LK.edges(ring,3).sort((a,b)=>b.l-a.l)[0];return Math.atan2(e.t[1],e.t[0]);}
function longRoof(ctx,w,ring,y,mat,hip=0){
  const {put,layer}=w;
  const inset=ctx.LK.safeInset(ring,.22);
  layer(mat,inset,y-.12,y,'roof-deck');
  if(hip)put(mat,ctx.LK.polyLimasan(ring,y,y+hip),'hip-roof');
}

// Both masses behind Pusenlis have separate roof shapes and parcel ownership.
// Second mass remains unnamed; published official photos demonstrate a shared
// paved ceremony court but do not identify every building/tenant.
export function buildTubunTaxBlock(ctx,b,m,annex=false){
  const {safeInset,edges,frame,hollowParapet}=ctx.LK, w=workshop(ctx,b.fid), {put,block,layer}=w;
  // The annex's Overture seam adds sub-metre near-collinear vertices.
  // Collapse those short ticks before the setback or the miter can reverse.
  const quad=annex?[[-2119.5,422.5],[-2103.5,422],[-2101.5,486],[-2117.5,486.5]]:b.ring;
  const ring=safeInset(quad,annex?1.23:.88), h=b.r.h, loft=h-(annex?1.4:1.14), base=annex?3.28:3.8, floors=annex?3:5;
  layer(m.plinth,ring,PLINTH_EMBED_Y,.26,'foundation');
  layer(m.body,safeInset(ring,.32),.26,base,'ground-floor');
  for(let j=0;j<floors;j++){
    const y=base+j*(loft-base)/floors, f=(loft-base)/floors;
    layer(m.dark,safeInset(ring,.43),y,y+f*.62,'reveal-bed');
    layer(m.body,ring,y+f*.62,y+f,'spandrel');
    for(const {fr,l} of edges(ring,3)){
      const n=Math.max(1,Math.round(l/(annex?2.9:2.42)));
      for(let i=0;i<n;i++) {
        const u=(i+.5)*l/n;
        block(annex?m.metal:m.plinth,fr,u,.11,y+.02,.344,f*.60,.216,'window-return');
        block(m.glass,fr,u,.267,y+.20,l/n-.49,f*.55-.28,.024,'window-recess');
      }
      if(l>6)block(m.trim,fr,l/2,-.053,y-.138,l-.23,.108,.102);
    }
  }
  const f=frame(b.cx,b.cz,bearing(ctx,ring));
  layer(m.panel,ring,loft,h-.18,'top-wall');
  longRoof(ctx,w,ring,h,annex?m.deck:m.dark);
  put(m.trim,hollowParapet(ring,h,h+.53,.031,.22),'roof-parapet');
  if(annex) {
    block(m.deck,f,0,0,h+.037,50.9,.18,10.44,'annex-metal-cap');
    for(let j=-11;j<=11;j++)block(m.metal,f,j*2.27,0,h+.217,.037,.083,10.21,'metal-seam');
    block(m.roofTerra,f,-21.4,0,h+.239,5.86,.11,9.82,'weathered-ends');
  } else {
    for(const [u,v] of [[-16.8,-3.6],[11.7,2.9]]) {
      block(m.body,f,u,v,h,6.37,1.30,4.35,'roof-core');
      block(m.deck,f,u,v,h+1.30,6.67,.14,4.57,'roof-core-lid');
    }
  }
  const p=frame(b.cx+(annex?-7.4:9.6),b.cz,Math.atan2(47,-2.5));
  const sg=annex?1:-1; // annex west, main office east onto actual service lane
  block(m.glass,p,0,sg*.143,.35,10.1,2.85,.121,'entry-glazed-wall');
  for(const u of [-4.43,-1.42,1.42,4.43])block(m.trim,p,u,sg*.233,.26,.158,2.97,.198);
  block(m.paver,p,0,sg*.62,.034,12.25,.133,1.52,'entrance-threshold');
  block(m.trim,p,0,sg*.63,3.62,11.70,.246,1.43,'entry-canopy');
  block(m.metal,p,0,sg*1.39,3.58,11.75,.704,.13,'entry-fascia');
  if(!annex){
    const [x,z]=p.P(0,1.49*sg);
    put3DText(ctx.LMK,m.trim,'KPP PRATAMA',x,3.74,z,...p.v.map(n=>n*sg),.38,.052,b.fid,.085,.03);
    // Court wraps outside the road envelope; don't place DJP visitors inside the through route.
    placePlant(ctx,ring,[[-2069.6,441.2,'palem',.83],[-2068.5,454.7,'palem',.77]]);
  }
}

export function buildTubunSchool(ctx,b,m) {
  const {frame,hip,edges}=ctx.LK, w=workshop(ctx,b.fid), {put,block,pole,layer,line,at}=w;
  const {ring}=b;
  layer(m.plinth,ring,PLINTH_EMBED_Y,.22,'foundation');
  layer(m.body,ring,.22,6.75,'school-wall');
  const f=frame(-2133.5,522.0,Math.atan2(-.092,1));
  for(const [u0,u1,v0,v1] of [[-16.1,11.2,-32.8,-20.54],[-6.6,6.3,-20.50,20.49],[-14.6,9.8,20.52,33.19]]) {
    put(m.roofTerra,hip(f,u0,u1,v0,v1,6.78,9.22),'three-wing-tile');
    block(m.trim,f,(u0+u1)/2,(v0+v1)/2,6.60,u1-u0,.18,v1-v0,'eave');
  }
  for(const {fr,l} of edges(ring,5)){
    const n=Math.round(l/2.55);
    for(let j=0;j<n;j++)for(const y of [1.77,4.63]){
      const u=(j+.5)*l/n;
      block(m.glass,fr,u,-.079,y,Math.min(1.57,l/n-.40),1.08,.068,'school-window');
      block(m.trim,fr,u,-.098,y-.08,Math.min(1.78,l/n-.27),.10,.156,'school-sill');
      block(m.metal,fr,u,-.083,y,.04,1.08,.064);
    }
  }
  // Forecourt opens from Jl. KS Tubun I (not onto parallel main road).
  const play=frame(-2145.7,521.7,.021);
  block(m.paver,play,0,-8.37,.04,6.78,.138,16.64,'school-forecourt');
  block(m.paver,play,0,8.37,.04,6.78,.138,16.64,'school-forecourt');
  for(const u of [-3.77,3.77])block(m.paver,play,u,0,.04,.634,.138,33.38,'school-forecourt');
  block(m.trim,play,0,0,.04,6.78,.138,.10,'court-stripe');
  for (const u of [-3.44,3.44])block(m.trim,play,u,0,.04,.10,.138,33.38,'court-stripe');
  pole(m.metal,play,0,-12.91,.178,4.95,.065,'flag-pole');
  const gate=frame(-2151.1,524.8,Math.PI/2);
  for(const u of [-2.25,2.25])block(m.plinth,gate,u,0,.044,.39,2.34,.45,'gate-pier');
  block(m.trim,gate,0,-.033,2.38,4.88,.424,.235,'name-board');
  const [x,z]=gate.P(0,.111);
  put3DText(ctx.LMK,m.dark,'SDN KOTA BAMBU',x,2.495,z,...gate.v,.223,.033,b.fid,.12,.024);
  for(const s of [-1,1]) {
    const z0=524.8+s*3.10, z1=524.8+s*19.6;
    line(m.plinth,[-2151.10,z0],[-2151.10,z1],.037,.26,.29,'fence-plinth');
    line(m.metal,[-2151.10,z0],[-2151.10,z1],1.52,.063,.061,'fence-rail');
    for(let i=0;i<=34;i++)block(m.metal,at,-2151.10,z0+(z1-z0)*i/34,.326,.049,1.20,.049);
  }
  const tr=placePlant(ctx,ring,[[-2148.75,508.1,'glodokan',.69],[-2149.1,537.7,'glodokan',.72],[-2124.2,531.3,'ketapang_tier',.74]]);
  (ctx.CUSTOM_NO_TREE_RECTS??=[]).push(...rectsWithHoles([-2152,-2141.4,503.5,540],tr.filter(r=>r[0]<-2142.4),.85));
}
