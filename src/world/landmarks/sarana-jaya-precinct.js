import * as THREE from 'three';
import { union } from 'polyclip-ts';
import { computeWallAlignedOBB, PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { registerParcelExclusion } from '../arch/parcel-ledger.js';
import { effectiveCrownRadius } from '../vegetation/tree-clearance.js';
import { buildSaranaArrival, planSaranaEastArrival } from './bi-visible-fronts.js';
import { parkVehicle } from '../../sim/parked-cars.js';
import { put3DText } from './text-3d.js';
import {
  SARANA_ID,SARANA_REAR,PRAJA_ID,NORTH_LOW,PALE_LOW,planSaranaGround,saranaFrame,
} from './sarana-jaya-plan.js';

// The 17-floor count is from owner, not the 16-floor default atlas:
// https://www.sarana-jaya.co.id/project/gedung-sarana-jaya
// Documented silhouette: broad south bands with an attached faceted
// end, dark pyramid and open crown, distinct window ribbons on the side.
// https://www.sarana-jaya.co.id/lib/images/report/Sarana_Jaya_Annual_Report_-_Tanpa_Audit-compressed.pdf#page=3
// https://www.sarana-jaya.co.id/lib/images/report/03072025_HQ_Laporan_Tahunan_Integrasi_Perumda_Sarana_Jaya_TA_2024_%28Compressed%29_compressed.pdf#page=107
// 2025-07-21 Esri/Vantor WV02 (0.5m; absolute accuracy 8.47m). Roof
// appearance and parking visible; metre dimensions and soil beds inferred.
// https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/271160/417711
// https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/271160/417712
function makeMats(ctx, glass, path) {
  const s=(c,k,r=.78,m=.04)=>ctx.archSolidPBR(new THREE.MeshStandardMaterial({
    color:c,roughness:r,metalness:m,
  }),k,{scale:.38,wetK:.23});
  const p=(c,k)=>ctx.archGlassPBR(new THREE.MeshStandardMaterial({
    color:c, roughness:.19, metalness:.22, ...ctx.w1PO
  }),k,{floorH:3.18,bayW:2.6,envBoost:1.55,nightLit:.63});
  return {pave:path,glass:p(0x40667a,'sjGlaze26'),darkGlass:glass,
    facade:s(0xcfcec5,'sjTrav26'),trim:s(0xc2c5c3,'sjAlu26',.55,.19),straight:s(0xa9b6bc,'sjSpandrel26',.67,.18),
    deck:s(0xaca293,'sjDeck26',.94),cap:s(0x524c46,'sjRoof26',.88),dark:s(0x484d4e,'sjSlate26'),
    pale:s(0xe3ded4,'sjWhite26'),soil:s(0x64594b,'sjBed26',.96),asphalt:s(0x4b4a48,'sjAsph26',.96),
    leaf:s(0x455932,'sjFoliage26',.92),fence:s(0x656969,'sjFence26',.75,.14)};
}
const local=(ctx,b)=>{
  const o=computeWallAlignedOBB(b.baseRing||b.ring);
  const f=ctx.LK.frame(o.boxCx,o.boxCz,o.a+(o.wid>o.len?Math.PI/2:0));
  const L=Math.max(o.len,o.wid),D=Math.min(o.len,o.wid)*.5;
  return {f,L,D};
};
const poly=(f,p)=>p.map(([u,v])=>f.P(u,v));
const rect=(f,x,z,l,w)=>poly(f,[[x-l/2,z-w/2],[x+l/2,z-w/2],[x+l/2,z+w/2],[x-l/2,z+w/2]]);

export function buildSaranaTower(ctx,b,m) {
  const {LK,LMK,ext,box}=ctx,{f,L,D}=local(ctx,b);
  const put=(mat,g)=>LMK.put(mat,g,b.fid);
  const B=(mat,...args)=>put(mat,box(f,...args));
  const E=(mat,p,y,h)=>put(mat,ext([p],y,y+h));
  const l=L/2-.17,v=D-.2, end=l-21.2, p0=l-7.0;
  const bounds=poly(f,[[-l,-v],[p0,-v],[l,-v+5.17],[l,v-5.17],[p0,v],[-l,v]]);
  const right=(inset=0)=>poly(f,[[end+inset,-v+inset],[p0-inset,-v+inset],[l-inset,-v+5.17+inset*.3],
    [l-inset,v-5.17-inset*.3],[p0-inset,v-inset],[end+inset,v-inset]]);
  E(m.pave,rect(f,0,0,L,2*D),PLINTH_EMBED_Y,.54-PLINTH_EMBED_Y);
  E(m.glass,LK.safeInset(bounds,.66),.44,49.9);
  E(m.facade,bounds,3.63,.84);
  const pitch=3.03;
  for(let j=0;j<15;j++) {
    const y=4.94+j*pitch;
    E(j%5===4?m.straight:m.facade,bounds,y,1.53);
    // Side bands have finer, uninterrupted vertical aluminium by the
    // quieter north wing; south facade reads mostly as big white strips.
    for(let u=-l+2.3;u<l-12.8;u+=3.28) {
      B(m.trim,u,-v+.27,y+1.52,.095,pitch-1.55,.32);
      if(j%5!==4)B(m.trim,u,v-.28,y+1.53,.088,pitch-1.55,.31);
    }
  }
  // Narrow west return from the second operator aerial: deep blades, no
  // big uniformly orange window quad. Let through night lighting vary.
  for(let vv=-v+.58;vv<v-.58;vv+=.92)B(m.straight,-l+.25,vv,8.04,.34,42.50,.116);
  // Overhangs in the old version relied on the longest edge and placed
  // the canopy on the service side. The pointed approach faces east.
  const rampAcross=6.1;
  const ramp=f.P(l+.64,-1.56);
  // Touch the plaza at its low toe without placing raised paving on the aisle.
  put(m.pave,new THREE.BoxGeometry(1.99,.16,rampAcross)
    .rotateZ(-.137).rotateY(f.ry).translate(ramp[0],.293,ramp[1]));
  B(m.pave,l+.71,-1.56,-.091,1.78,.29,rampAcross-.065);
  B(m.facade,l+.52,-1.56,3.85,2.43,.35,rampAcross+.33);
  for(const vPost of [-4.22,.97])B(m.facade,l+1.10,vPost,.43,.22,3.46,.25);
  B(m.darkGlass,l+.004,-1.56,.53,.095,3.28,4.92);
  // Shallow fascia across the main south elevation supports raised
  // letters recorded in the operator report. No made-up media panel.
  B(m.pale,-20.2,v-.115,48.84,48.85,2.09,.61);
  const [x,z]=f.P(-20.2,v+.215);
  put3DText(LMK,m.pale,'GEDUNG SARANA JAYA',x,49.16,z,f.v[0],f.v[1],1.51,.24,b.fid,.074,.087);
  E(m.deck,bounds,50.45,1.18);
  put(m.facade,LK.hollowParapet(bounds,51.63,52.35,.092,.40));
  B(m.dark,-27.3,1.1,51.63,10.5,1.5,6.12);
  B(m.pale,-26.6,1.1,53.13,10.8,.21,6.23);
  B(m.pale,-7.6,-3.12,51.63,8.25,1.80,5.09);
  B(m.dark,-7.6,-3.12,53.43,8.44,.26,5.20);
  B(m.trim,12,2.1,51.63,4.8,1.33,5.2);
  B(m.pale,12,2.1,52.96,4.9,.19,5.34);
  // The octagonal east bay ends in an open columned crown with a dark
  // pyramidal roof. No tall aerial, extra penthouse or navy-gold belt.
  const crown=right(.28);
  for(const [u,w] of [[end+2.8,-v+1.8],[end+2.8,v-1.8],[l-2.3,-4.2],[l-2.3,4.2],[l-8.2,-v+1.9],[l-8.2,v-1.9]])
    B(m.pale,u,w,51.62,.53,4.74,.61);
  E(m.pale,crown,56.36,1.08);
  E(m.darkGlass,rect(f,l-9.11,.14,11.83,9.22),57.44,1.19);
  put(m.cap,LK.polyLimasan(rect(f,l-9.11,.14,12.52,9.95),58.63,4.57,.30,4.2,3));
}

const LOW_INFO={
  [SARANA_REAR]:{eave:10.56,floors:3,face:'covered',roof:'white'},
  [PRAJA_ID]:{eave:23.30,floors:7,face:'public',roof:'concrete'},
  [NORTH_LOW]:{eave:6.10,floors:2,face:'covered',roof:'shallow'},
  [PALE_LOW]:{eave:4.55,floors:1,face:'plain',roof:'light'},
};
export function buildSaranaLow(ctx,b,m,id){
  const data=LOW_INFO[id],ring=b.baseRing||b.ring,{f,L,D}=local(ctx,b);
  const {LK,LMK,ext,box}=ctx, {eave:H,floors,face,roof}=data, put=(mat,g)=>LMK.put(mat,g,b.fid);
  const E=(mat,p,y,h)=>put(mat,ext([p],y,y+h)),B=(mat,...args)=>put(mat,box(f,...args));
  E(m.pave,LK.safeInset(ring,.078)||ring,PLINTH_EMBED_Y,.56-PLINTH_EMBED_Y);
  E(face==='plain'?m.facade:m.glass,LK.safeInset(ring,.38)||ring,.64,H-1.13);
  for(let i=0;i<floors;i++){
    const y=.52+(H-.52)*i/floors;
    E(i%2===1&&face==='public'?m.trim:m.facade,ring,y,face==='public'?1.06:.68);
  }
  for(const e of ctx.edges(ring,3)){
    const [ax,az]=e.a,[bx,bz]=e.b,count=Math.ceil(e.l/(face==='plain'?4.8:3.35));
    const fr=LK.frame((ax+bx)/2,(az+bz)/2,Math.atan2(bz-az,bx-ax));
    for(let j=0;j<count;j++){
      put(m.facade,box(fr,(j+.5-count/2)*(e.l-.29)/count,0,.692,face==='plain'?3.93:.46,H-.963,.48));
    }
  }
  E(m.facade,ring,H-.53,.55);
  if(roof==='shallow')put(m.deck,LK.polyLimasan(ring,H,0.88,.35,3.45,2));
  else if(roof==='light') {
    E(m.pale,LK.safeInset(ring,.080)||ring,H-.085,.445);
    for(const v of [-3.34,-.15,3.0])B(m.straight,0,v,H+.375,L-.62,.054,.075);
  } else if(roof==='concrete') {
    E(m.cap,LK.safeInset(ring,.081)||ring,H-.074,.474);
    put(m.facade,LK.hollowParapet(ring,H+.41,H+.79,.087,.34));
    B(m.trim,-L*.23,-D*.15,H+.42,4.5,1.16,3.4);
    B(m.pale,-L*.23,-D*.15,H+1.57,4.61,.11,3.56);
  } else {
    E(m.pale,LK.safeInset(ring,.081)||ring,H-.071,.621);
    // The bright offset roof has a recess in the middle, not a broad
    // bridged slab. Preserve that gap and the narrow daylight strips.
    for(const s of [-1,1]){
      const x=s*(L*.25+.9),w=s*.34;
      const footprint=rect(f,x,w,12.5,8.45);
      const inside=([px,pz])=>ring.reduce((hit,a,i)=>{
        const z=ring[(i+1)%ring.length];
        return ((a[1]>pz)!==(z[1]>pz) && px<(z[0]-a[0])*(pz-a[1])/(z[1]-a[1])+a[0])?!hit:hit;
      },false);
      if(footprint.every(inside)){
        B(m.deck,x,w,H+.54,12.5,.08,8.45);
        B(m.trim,x,w+3.88,H+.61,12.6,.30,.15);
      }
    }
    put(m.trim,LK.hollowParapet(ring,H+.57,H+1.04,.088,.25));
  }
}

export function initSaranaPrecinct(ctx,glass,path){
  const {addDet,LMK,LK}=ctx;
  const mat=makeMats(ctx,glass,path);
  addDet(SARANA_ID,b=>buildSaranaTower(ctx,b,mat));
  for(const id of [SARANA_REAR,PRAJA_ID,NORTH_LOW,PALE_LOW])addDet(id,b=>buildSaranaLow(ctx,b,mat,id));
  if(!ctx.getB(SARANA_ID))return null;
  const near=([x,z])=>x>-1000&&x<-753&&z>-580&&z<-356;
  const pts=ctx.pts2;
  const b=ctx.REC.b.map(b=>b.r[0]).filter(p=>{
    for(let i=0;i<p.length;i+=2)if(near([p[i]*.5,p[i+1]*.5]))return true;
    return false;
  }).map(pts);
  const r=ctx.ROADS.filter(({pl,r})=>!r.y&&pl.p.some(near)).map(({pl,r})=>({l:pl.p,w:r.w||3}));
  const old=(ctx.WORLD_ANCHORS?.parkedVehicles||[]).filter(p=>near([p.x,p.z]));
  const C=(sp,s)=>effectiveCrownRadius(sp,s*1.20);
  const arrival=planSaranaEastArrival(ctx);
  const exclusion=arrival && [saranaFrame(arrival.f.cx,arrival.f.cz,arrival.f.a),15.4,5.2];
  const plan=planSaranaGround(r,b,C,old,exclusion), put=(m,g)=>LMK.put(m,g,-1,{keepMacro:true});
  if(arrival){
    buildSaranaArrival(ctx,arrival,{stone:mat.pale,pave:mat.pave,soil:mat.soil});
    registerParcelExclusion(ctx,arrival.f.cx,arrival.f.cz,6.7,2.6,arrival.f.a,'sarana-arrival-forecourt');
  }
  const B=(m,f,l,w,y,t)=>put(m,ctx.box(LK.frame(f.x,f.z,f.a),0,0,y,l,t,w));
  const pockets=[];
  for(const [f,l,w] of plan.walks) {
    const poly=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([du,dv])=>f.p(l*.5*du,w*.5*dv));
    pockets.push([poly]);
    registerParcelExclusion(ctx,f.x,f.z,l/2,w/2,f.a,'sarana-forecourt-walk');
  }
  if(pockets.length)for(const p of union(...pockets)){
    put(mat.pave,ctx.ext(p.map(r=>r.slice(0,-1)),PLINTH_EMBED_Y,.241));
  }
  for(const [f,l,w] of plan.bays){
    B(mat.asphalt,f,l,w,PLINTH_EMBED_Y,.382);
    parkVehicle(ctx,f.x,f.z,-f.a,.232);
    registerParcelExclusion(ctx,f.x,f.z,l/2,w/2,f.a,'sarana-forecourt-bay');
  }
  for(const [x,z,sp,s] of plan.trees){
    const f=LK.frame(x,z,0);
    put(mat.soil,ctx.cyl(x,z,PLINTH_EMBED_Y,.38,.78,.72,7));
    ctx.state.EXTRA_TREES.push([x,z,sp,s,.96,2]);
    registerParcelExclusion(ctx,x,z,.73,.73,f.a,'sarana-forecourt-bed');
    for(const q of [-1,1])globalThis.__EXTRA_SHRUBS?.push([x+q*.34,.23,z+q*.25,0,.61,.51,.58,.24,.46,.18]);
  }
  return plan;
}
