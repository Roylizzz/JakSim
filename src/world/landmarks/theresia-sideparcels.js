import { fromLandmarkFrame, PLINTH_EMBED_Y, safeInset, safeRoofBox } from '../arch/tectonic-kernel.js';
import { ParcelOccupancyLedger, registerParcelExclusion } from '../arch/parcel-ledger.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { civicKit } from './civic-kit.js';
import { ShapeUtils, Vector2 } from 'three';
import { band } from './veteran-i-plan.js';
import { mk3DChannelMat, put3DText } from './text-3d.js';
import { parkVehicle } from '../../sim/parked-cars.js';

// OSM JakPus 2026-12-05: footprints (w IDs) & lane centre-lines, not tenant proof.
// North-up Esri World Imagery, WV02 / Vantor captured 2025-07-21, 0.5 m pixels,
// 8.47 m source accuracy. Street-side canopy cover, open court vs built mass and
// roof families read visually only. Door positions, paving, storeys and tree
// spacing are interpretations; no new tenancy inferred for unnamed frontages.
// https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/identify?f=json&geometry=106.82586,-6.18927&geometryType=esriGeometryPoint&sr=4326&layers=all&tolerance=1&mapExtent=106.825,-6.190,106.827,-6.188&imageDisplay=750,750,96&returnGeometry=false
// https://www.zapclinic.com/locations lists both clinics at No. 1, replacing
// the 2017 Kafe Pisa name. Don't propagate a second old place pin next door.
// Operator pins: https://maps.app.goo.gl/mTM2GhT1zQZybtky6 and https://maps.app.goo.gl/BcSBQy4zonmjHCqw5
// https://manual.co.id/wp-content/uploads/2024/09/18_Emilia-321_Website.jpg
// https://eatout.id/tempat/emilia-bar-italiano-menteng-thamrin pin projects to
// the N end of the charcoal-roof parcel at No. 74, not a survey of its door.
export const THERESIA_SIDEPARCELS_CURATION = {
  w317753795: { n:'ZAP Premiere Menteng · MEN/O/LOGY', h:9.1, st:2, lv:2, t:'clinic', own:true, note:'Gereja Theresia No. 1, sesuai direktori ZAP. Fasad dan lokasi pintu diperkirakan.' },
  w485813599: { n:'Bangunan · Gereja Theresia', h:7.4, st:2, lv:2, t:'building', own:true, note:'Tidak ada bukti penyewa aktif di bangunan ini.' },
  w485813600: { n:'Rumah · Gereja Theresia', h:8.7, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w485813612: { n:'Bangunan · Gereja Theresia', h:7.4, st:2, lv:2, t:'building', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w485813614: { n:'Bangunan · Gereja Theresia', h:8.1, st:2, lv:2, t:'building', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w485813616: { n:'Rumah · Gereja Theresia', h:8.6, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w485813636: { n:'Rumah · Gereja Theresia', h:8.1, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w485813638: { n:'Rumah · Gereja Theresia', h:9.1, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w485813660: { n:'Rumah · Gereja Theresia', h:7.5, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w485813661: { n:'Rumah · Gereja Theresia', h:8.1, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w485813662: { n:'Rumah · Gereja Theresia', h:7.8, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w485813587: { n:'Rumah · Jalan Sumatra', h:8.1, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w481722150: { n:'Bangunan · H. Agus Salim', h:7.9, st:2, lv:2, t:'building', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w481722157: { n:'Pelataran · H. Agus Salim', h:1.66, st:2, lv:0, t:'courtyard', own:true, note:'Citra 21 Juli 2025 memperlihatkan bidang hijau terbuka. Peruntukan belum pasti.' },
  w481722156: { n:'Paviliun · H. Agus Salim', h:5.3, st:2, lv:1, t:'building', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w481722149: { n:'Bangunan · H. Agus Salim', h:8.8, st:2, lv:2, t:'building', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w483407237: { n:'Bangunan · H. Agus Salim', h:7.6, st:2, lv:2, t:'building', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w483407241: { n:'Emilia Bar Italiano Menteng', h:6.2, st:2, lv:1, t:'restaurant', own:true, note:'H. Agus Salim No. 74. Kanopi dan tulisan dari foto Manual Jakarta; posisi pada persil ini perkiraan.' },
  w483407235: { n:'Rumah sudut · Jalan Lombok', h:8.4, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w483407234: { n:'Rumah · Jalan Lombok', h:7.3, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w481724280: { n:'Rumah · Jalan Lombok', h:7.8, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w481724309: { n:'Rumah · Jalan Lombok', h:7.4, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w481724238: { n:'Rumah · Jalan Lombok', h:8.2, st:3, lv:2, t:'house', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w483407248: { n:'Bangunan · Jalan Lombok', h:8.2, st:2, lv:2, t:'building', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w483407247: { n:'Bangunan · Jalan Lombok', h:7.7, st:2, lv:2, t:'building', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
  w483407249: { n:'Bangunan · Jalan Lombok', h:7.6, st:2, lv:2, t:'building', own:true, note:'Tapak OSM; tinggi, jenis, fasad dan pekarangan perkiraan.' },
};

// Approach street, roof family and elevation type. Kept out of the startup bundle.
const forms = {
  w317753795: ['g','tile','clinic'],
  w485813599: ['g','slate','villa'],
  w485813600: ['g','clay','villa'],
  w485813612: ['g','slate','screen'],
  w485813614: ['g','deck','gallery'],
  w485813616: ['g','slate','villa'],
  w485813636: ['g','slate','screen'],
  w485813638: ['g','tile','villa'],
  w485813660: ['g','tile','villa'],
  w485813661: ['g','clay','villa'],
  w485813662: ['g','slate','screen'],
  w485813587: ['n','tile','villa'],
  w481722150: ['w','tile','gallery'],
  w481722157: ['w','open','court'],
  w481722156: ['w','clay','gallery'],
  w481722149: ['w','tile','screen'],
  w483407237: ['w','tile','gallery'],
  w483407241: ['w','slate','emilia'],
  w483407235: ['s','tile','villa'],
  w483407234: ['s','slate','screen'],
  w481724280: ['s','tile','villa'],
  w481724309: ['s','clay','villa'],
  w481724238: ['s','slate','screen'],
  w483407248: ['l','slate','gallery'],
  w483407247: ['l','deck','screen'],
  w483407249: ['l','tile','villa'],
};

// OSM approach from the lot, NOT OSM digitisation vector. Each row gets its
// own local front on a real edge; never use a PCA box across a re-entrant lot.
//         way,       street end minus start (m), side of the traced way
const axes = {
  w:['w18070225',     4.5,-358.5, -1], // Salim: west bank
  g:['w745178523',    262,259,    -1], // Gereja: NE bank
  n:['w18070004',     194,2.5,     1], // Sumatra: south bank
  s:['w540373989',  112.5,17,      1], // Lombok: SE leg
  l:['w31602554',   -95.5,1.5,    -1], // Lombok: western return
};
const dot = (a,b)=>a[0]*b[0]+a[1]*b[1];
const WALK = 2.1, Y = .255;

export function sideParcelPlan(ctx, id, footprint) {
  // These two raw OSM house polygons cross at one 0.1 m sliver. Retract
  // the walls below their common eave; keep both map records immutable.
  const ring=id==='w317753795'||id==='w485813587'
    ? (safeInset(footprint,.32)||footprint) : footprint;
  const [row,roof,kind] = forms[id];
  const [way,dx,dz,bank] = axes[row];
  const angle = Math.atan2(-bank*dz,-bank*dx);
  const normal = [-Math.sin(angle),Math.cos(angle)];
  const roads = getRoadCorridorIntel(ctx);
  const gapAt = (x,z)=>roads?.minGroundEdgeClearance(x,z,{maxDist:50}) ?? Infinity;
  const edges = ctx.LK.edges(ring,.7);
  let front, merit=-Infinity;
  for(const e of edges){
    const face = dot(normal,e.n);
    if(face<.76 || e.l<3)continue;
    const mid=e.fr.P(e.l/2,0);
    const score = Math.min(11,e.l)*.41 + face*4 + dot(normal,mid);
    if(score>merit){front=e;merit=score;}
  }
  if(!front) return null;
  const f=ctx.LK.frame(...front.fr.P(front.l/2,0),angle);
  const facade=ctx.LK.frame(f.cx,f.cz,Math.atan2(-front.n[0],front.n[1]));
  const align=dot(f.u,facade.u);
  const half=Math.min(front.l*align/2-.22,kind==='emilia'?11.2:kind==='clinic'?10.2:8.4);
  const slope=dot(f.v,facade.u)/align;
  // Preserve a straight shop/walk axis even if the building is skew to its
  // road. Both shoulders independently meet the rendered, filleted footway.
  const depth=u=>{
    const at=v=>gapAt(...f.P(u,v))-WALK;
    const initial=at(0);
    if(!Number.isFinite(initial)||initial<=0)return 0;
    let low=0, high=initial+1;
    // At the Lombok corner the nearest way at the building is not
    // the way across the apron. Bracket the actual walking edge first.
    while(high<48 && at(high)>0)high+=1;
    if(at(high)>0)return 0;
    for(let k=0;k<14;k++){
      const m=(low+high)/2;
      if(at(m)>0)low=m;else high=m;
    }
    return low;
  };
  const left=depth(-half),right=depth(half);
  const d=Math.min(left,right,depth(0));
  const door=kind==='emilia'?6.52:0;
  const clear=kind==='emilia'?1.7:kind==='clinic'||kind==='gallery'?1.6:1.2;
  const entry=f.P(door,depth(door));
  const ledger=new ParcelOccupancyLedger(half*2,d);
  ledger.reserveForce(door-clear,door+clear,-1,d,'access');
  const paving=[f.P(-half,-half*slope),f.P(half,half*slope),f.P(half,right),f.P(-half,left)];
  return {id,ring,roof,kind,way,front,edges,facade,f,half,slope,d,door,clear,entry,ledger,paving};
}

// Four rigid roof planes instead of a smoothed pillow. Clip each footprint
// triangle separately so a re-entrant wing cannot bridge a notch or yard.
// A clipped edge returns to the soffit as a gable, even on the short wings.
function streetHip(ctx,ring,y,rise) {
  const {frame,dominantWallAngle,offR,tris}=ctx.LK;
  const f=frame(0,0,dominantWallAngle(ring));
  const rim=offR(ring,.095);
  const eaves=[f.u,f.v,f.u.map(x=>-x),f.v.map(x=>-x)].map(n=>({
    n, low:Math.min(...rim.map(p=>dot(p,n)))
  }));
  const cells=ShapeUtils.triangulateShape(rim.map(p=>new Vector2(...p)),[])
    .map(face=>face.map(i=>rim[i]));
  const pos=[];
  let peak=0;
  for(const {n,low} of eaves){
    const cuts=eaves.filter(e=>e.n!==n).map(e=>[[n[0]-e.n[0],n[1]-e.n[1]],low-e.low]);
    const lift=p=>[p[0],Math.max(0,dot(p,n)-low),p[1]];
    for(let face of cells){
      for(const [axis,max] of cuts)face=band(face,axis,-Infinity,max);
      for(let i=1;i+1<face.length;i++)pos.push(lift(face[0]),lift(face[i+1]),lift(face[i]));
    }
    for(let i=0;i<rim.length;i++){
      const a=rim[i],b=rim[(i+1)%rim.length];
      let start=0,end=1;
      for(const [axis,max] of cuts){
        const x=dot(a,axis)-max,z=dot(b,axis)-max;
        if(x>0&&z>0){end=-1;break;}
        if(x>0)start=Math.max(start,x/(x-z));
        if(z>0)end=Math.min(end,x/(x-z));
      }
      if(end-start<1e-6)continue;
      const along=t=>lift([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
      const A=along(start),B=along(end);
      const a0=[A[0],0,A[2]],b0=[B[0],0,B[2]];
      pos.push(a0,A,B,a0,B,b0);
    }
  }
  for(const p of pos)peak=Math.max(peak,p[1]);
  // Shared triangle vertices are reused on a gable; don't transform twice.
  return tris(pos.map(([x,h,z])=>[x,y+rise*h/Math.max(peak,.01),z]));
}

function buildShell(ctx,b,p,K) {
  const {fid}=b, {ring,front,edges,facade:f,kind,roof,id}=p;
  const {h,lv}=THERESIA_SIDEPARCELS_CURATION[id];
  const {box,ext,hollowParapet}=ctx.LK;
  const put=(m,g)=>ctx.LMK.put(m,g,fid);
  const part=(m,...args)=>put(m,box(f,...args));
  const wall=kind==='emilia'||kind==='villa'?K.cream:K.white;
  const glazed=kind==='clinic'?K.teal:K.glass;
  const rise=roof==='deck'?.4:Math.min(2.15,h-.12-(lv*2.75+Y));
  const eave=h-rise-.12, pitch=(eave-Y)/lv;
  const recess=safeInset(ring,.51);
  put(ctx.matAndesite,ext([ring],PLINTH_EMBED_Y,Y));
  if(recess) put(glazed,ext([recess],Y,eave-.18));
  else put(wall,ext([ring],Y,eave-.18));
  for(let j=0;j<lv;j++){
    const base=Y+j*pitch;
    if(j)put(wall,ext([ring],base-.13,base+.76));
    put(wall,ext([ring],base+pitch-.49,base+pitch-.13));
  }
  for(const e of edges){
    const face=e===front, count=Math.max(1,Math.round(e.l/(kind==='villa'?3.75:3.14)));
    const step=e.l/count;
    const pier=kind==='villa'?.96:kind==='gallery'?.69:.44;
    const flank=(m,...args)=>put(m,box(e.fr,...args));
    if(!face)flank(wall,e.l/2,.31,Y,e.l,.74,.62);
    for(let k=0;k<=count;k++){
      const start=k===0,end=k===count;
      const width=start||end?Math.min(.53,step*.45):pier;
      const u=start?width/2:end?e.l-width/2:k*step;
      const jamb=e.l/2-u;
      const inDoor=face && Math.abs(jamb-p.door)<1.055+width/2;
      const y=inDoor?Y+pitch-.17:Y;
      if(eave-.14>y)flank(wall,u,.282,y,width,eave-.14-y,.626);
    }
    if(!face)continue;
    // Return the frontage sill on each side of the entrance, never across it.
    for(const sign of [-1,1]){
      const u=p.door+sign*1.04, end=sign*(e.l/2-.05);
      if(Math.abs(end-u)>.05)part(wall,(u+end)/2,-.31,Y,Math.abs(end-u),
        kind==='clinic'||kind==='emilia'?.26:.68,.62);
      part(K.iron,u,-.21,Y,.124,pitch-.41,.66);
      part(K.iron,p.door+sign*.117,-.413,Y+.89,.065,.56,.23);
    }
    part(K.iron,p.door,-.21,Y+pitch-.54,2.18,.14,.66);
    // Low wing and upper sunshade stay related to the actual skewed host.
    if(lv>1){
      part(K.white,0,.13,Y+pitch-.14,e.l-.16,.17,.56);
      if(kind==='screen'){
        for(let i=0;i<count*2;i++)part(K.kerb,-e.l/2+(i+.5)*step/2,.07,
          Y+pitch+.035,.132,pitch-.43,.47);
      }else if(kind==='gallery'||kind==='clinic'){
        part(wall,0,.32,Y+pitch-.23,e.l-.28,.22,1.08);
        for(let j=0;j<=count;j++)part(K.iron,(j-count/2)*(e.l-.47)/count,.76,Y+pitch-.02,.065,.86,.075);
        for(const y of [.38,.84])part(K.iron,0,.76,Y+pitch+y,e.l-.4,.07,.09);
      }
    }
  }
  put(wall,ext([ring],eave-.13,eave));
  if(roof==='deck'){
    put(K.deck,ext([ring],eave,eave+.1));
    put(wall,hollowParapet(ring,eave+.1,h,0,.22));
    const fit=safeRoofBox(ring,{margin:1.8,maxW:5.2,maxD:2.2});
    if(fit){
      const q=ctx.LK.frame(fit.cx,fit.cz,fit.ang);
      put(ctx.matAndesite,box(q,0,0,eave+.1,fit.pw,.19,fit.pd));
      for(let j=0;j<4;j++)put(K.tones[2],box(q,(j-1.5)*fit.pw/4,0,eave+.29,fit.pw*.16,.135,fit.pd*.89));
    }
  }else{
    // One roof follows all court notches and returns. Keep the very narrow
    // diagonal lots separate, especially at the stepped east party walls.
    put(wall,ext([ctx.LK.offR(ring,.095)],eave,eave+.12));
    put(roof==='tile'?K.brick:roof==='clay'?ctx.matTerra:ctx.matAndesite,
      streetHip(ctx,ring,eave+.12,rise));
  }
  const canopy=Math.min(front.l-.4,kind==='clinic'?10.4:kind==='gallery'?7:3.25);
  const depth=Math.min(1.86,p.d-.38);
  if(kind==='emilia'){
    // Photo: single-storey set-back entrance on right, red cantilever fabric
    // with black outriggers, narrow cornice, lit channel letters, potted edge.
    const u=3.82, width=16.4;
    part(wall,u,.12,3.14,width+.42,1.66,.54);
    part(K.cream,u,.25,4.78,width+.68,.14,.57);
    part(ctx.spbuRed,u,1.12,3.05,width,.115,2.66);
    part(ctx.spbuRed,u,2.43,2.9,width,.34,.16);
    for(let j=0;j<7;j++){
      const x=u+(j-3)*(width-.16)/6;
      part(K.iron,x,1.07,2.956,.072,.09,2.71);
      part(K.iron,x,-.15,2.5,.072,.49,.91);
    }
    part(K.iron,u,2.33,2.91,width,.06,.095);
    const mark=fromLandmarkFrame(f.cx,f.cz,f.a);
    K.text(K.neon,'EMILIA',f,u,.393,3.68,.83,fid,.105,.08);
    const [x,z]=mark.P(u+1.33,.395);
    put3DText(ctx.LMK,K.white,'Italiano',x,3.31,z,mark.nx,mark.nz,.28,.09,fid,.05,.055,{italic:.22,mixedCase:true});
  }else if(depth>.61 && canopy>2.3){
    const y=Math.min(2.77,Y+pitch-.54);
    part(kind==='screen'?ctx.matAndesite:wall,0,depth/2-.14,y,canopy,.137,depth+.28);
    part(kind==='clinic'?K.gothic:K.kerb,0,depth-.025,y-.05,canopy,.23,.1);
    for(const s of [-1,1]){
      const x=s*(canopy/2-.16);
      part(K.iron,x,depth/2-.11,y-.089,.1,.09,depth+.21);
      if(depth>1.48 && Math.abs(x)>1.44)part(K.iron,x,depth-.19,Y,.125,y-Y-.07,.13);
      else part(K.iron,x,-.14,y-.46,.1,.4,.71);
    }
  }
}

function buildApron(ctx,b,p,K,shrubs) {
  const {id,f,kind,door,clear,slope,half,d,ledger,paving}=p;
  const {box,ext,cyl}=ctx.LK;
  const put=(m,g)=>ctx.LMK.put(m,g,b.fid);
  const part=(m,...args)=>put(m,box(f,...args));
  const garden=kind==='villa'||kind==='screen';
  const open=kind==='court';
  const outside=kind==='emilia'||kind==='clinic';
  if(open){
    // 2017 OSM w481722157 says building=yes. The 2025 overhead shows two
    // green rectangles and a pale strip rather than a continuous shop roof.
    // Avoid sport-specific markings or a claim about the use of the venue.
    put(K.pave,ext([b.ring],PLINTH_EMBED_Y,Y));
    for(const v of [-10.75,-31.4]){
      part(K.cream,0,v,Y,14,.105,19.2);
      part(v< -20?K.turf:K.hedge,0,v,Y+.105,13.4,.061,18.6);
      for(const s of [-1,1])part(K.white,7.6*s,v,Y, .18,.305,19.8);
    }
  }
  if(d<=.2)return;
  registerParcelExclusion(ctx,...f.P(0,d/2),half,d/2,f.a,'theresia-'+id);
  put(garden?K.path:K.pave,ext([paving],PLINTH_EMBED_Y,Y));
  const bed=(u,v,w,len,tree=false)=>{
    if(w<.6||len<.65||!ledger.tryReserve(u-w/2,u+w/2,v-len/2,v+len/2,'planting',.1))return;
    const y=Y+.13;
    part(K.tones[0],u,v,Y,w,.08,len);
    part(garden?K.turf:K.soil,u,v,Y+.08,w-.16,.05,len-.16);
    if(tree){
      const pt=f.P(u,v);
      if(!ctx.inBld?.(...pt,1.4)){
        (ctx.state.EXTRA_TREES ||= []).push([...pt,kind==='screen'||kind==='clinic'?'glodokan':'ketapang_tier',.72,.92,2,y]);
      }
    }
    const steps=Math.min(6,Math.max(1,Math.floor(len/.94)));
    for(let i=0;i<steps;i++){
      const off=(i-(steps-1)/2)*Math.min(1.2,(len-.12)/steps);
      if(tree&&Math.abs(off)<.65)continue;
      const [x,z]=f.P(u,v+off);
      if(!ctx.inBld?.(x,z,.2))shrubs.push([x,y,z,f.ry,Math.min(w-.19,.89),.68,.84,.21,.40,.14,'shrubPucuk']);
    }
  };
  if(garden||open){
    // A recessed wall with a genuine opening. The approach tapers towards
    // the gate; the leafy outer border never occupies the public walk.
    const gate=d-.42;
    for(const s of [-1,1]){
      const edge=door+s*(clear+.23), end=s*(half-.1);
      const w=Math.abs(end-edge), u=(edge+end)/2;
      if(w>.38 && gate>.65+Math.abs(slope*half)){
        part(K.cream,u,gate,Y,w,.47,.22);
        part(K.white,u,gate,Y+.47,w,.105,.31);
        for(const h of [.72,1.12])part(K.iron,u,gate,Y+h,w,.052,.065);
        for(const x of [edge,end]){
          part(K.white,x,gate,Y,.19,1.32,.26);
          part(K.cream,x,gate,Y+1.32,.25,.085,.31);
        }
      }
      const from=Math.max(1.5,2.3+slope*u), to=gate-.44;
      if(w>1&&to>from+.77){
        const len=to-from;
        bed(u,(from+to)/2,w-.25,len,len>6&&w>2.6);
      }
    }
    const start=Math.abs(slope)*1.2;
    if(gate>start+.26)part(K.tones[2],door,(start+gate)/2,Y,2.06,.043,gate-start);
  }else{
    // Only the photographed restaurant forecourt gets parked vehicles.
    if(kind==='emilia'){
      const v=4.4;
      if(d>7.8&&ledger.tryReserve(-2.75,.1,1.92,6.88,'car_bay'))
        parkVehicle(ctx,...f.P(-1.33,v),f.ry+Math.PI/2,Y);
      for(const u of [door-2.1,door+2.06,door-4.2]){
        const z=.87+slope*u;
        if(!ledger.tryReserve(u-.36,u+.36,z-.36,z+.36,'pot',.02))continue;
        const [x,w]=f.P(u,z);
        put(K.brick,cyl(x,w,Y,.62,.24,.355,8));
        shrubs.push([x,Y+.6,w,f.ry,.84,1.32,.85,.16,.36,.12,'shrubPucuk']);
      }
    }
    for(const s of [-1,1]){
      const w=Math.min(2.58,half-clear-.65), x=s*(half-w/2-.15);
      const start=2.43+Math.max(0,x*slope), len=d-start-.71;
      if(w>.7 && len>.86)bed(x,start+len/2,w,len,len>6);
    }
    if(outside&&d>5){
      part(K.iron,0,d-.28,Y,half*2-.66,.045,.16);
      for(let u=1-half;u<half-.42;u+=1.44)part(K.tones[2],u,d-.28,Y+.045,.1,.038,.18);
    }
  }
}

export function buildTheresiaSideParcels(ctx) {
  const K={...civicKit(ctx),neon:mk3DChannelMat(ctx.patch,ctx.rep,'theresiaLetters',
    0xde3d24,'vec3(1.0, 0.17, 0.065)',{dayGlow:.14,nightGlow:1.31})};
  const shrubs=[];
  const entrances=ctx.theresiaSideEntrances=[];
  const aprons=ctx.theresiaSideAprons=[];
  for(const id of Object.keys(THERESIA_SIDEPARCELS_CURATION)){
    ctx.addDet(id,b=>{
      const p=sideParcelPlan(ctx,id,b.ring);
      if(!p)return;
      if(p.kind!=='court')buildShell(ctx,b,p,K);
      buildApron(ctx,b,p,K,shrubs);
      if(p.d>.2){
        entrances.push({id,x:p.entry[0],z:p.entry[1],radius:p.clear});
        aprons.push(p.paving);
      }
    });
  }
  if(ctx.streetStreamer?.enqueueShrubs)ctx.streetStreamer.enqueueShrubs('theresia-lots',shrubs);
  else (globalThis.__EXTRA_SHRUBS ||= []).push(...shrubs);
}
