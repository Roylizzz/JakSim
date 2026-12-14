import { BoxGeometry } from 'three';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { put3DText } from './text-3d.js';

// Photo: one open steel truss spans two service lanes, with a slatted
// intermediate pier on the island. It does not span public Pintu Satu.
// https://kumparan.com/kumparannews/pengunjung-belum-terima-booster-masih-boleh-masuk-ke-fx-sudirman-1yTq4fBmmql
// https://www.google.com/maps/@-6.224129,106.803933,213m/data=!3m1!1e3
const MAIN='w1040478742', SIDE='w496025719';
const STATION=4.5;

export function getFxSenayanGatePlan(roads, frame) {
  const drive=roads?.getRoad?.(MAIN), side=roads?.getRoad?.(SIDE);
  if (![drive,side].every(r => r?.c==='service' && !r.y && !r.underpass) || drive.pts.length!==2) return;
  const [a,b]=drive.pts;
  if (Math.hypot(a[0]+2605.5,a[1]-4465.5)>1 || Math.hypot(b[0]+2618,b[1]-4476.5)>1) return;
  const f=frame(...a,Math.atan2(a[0]-b[0],b[1]-a[1]));
  const local = p => {
    const x=p[0]-f.cx,z=p[1]-f.cz;
    return [x*f.u[0]+z*f.u[1],x*f.v[0]+z*f.v[1]];
  };
  let left=NaN;
  for(let i=1;i<side.pts.length;i++){
    const [u1,v1]=local(side.pts[i-1]),[u2,v2]=local(side.pts[i]);
    if((v1<STATION)===(v2<STATION))continue;
    const u=u1+(u2-u1)*(STATION-v1)/(v2-v1);
    if(u>-8.5 && u<-4.5)left=u;
  }
  if(!Number.isFinite(left))return;
  const laneEdges=[left-side.hw,left+side.hw,-drive.hw,drive.hw];
  if (laneEdges[2]-laneEdges[1]<1.65) return;
  const supports=[laneEdges[0]-1.03,(laneEdges[1]+laneEdges[2])/2,laneEdges[3]+1.16];
  const free=(u,v,w,d,pad=.22,opts)=>roads.checkSegmentSpanClear(...f.P(u,v),...f.u,w/2,d/2,pad,opts);
  if(supports.some(u=>!free(u,STATION,1.08,1.45)))return;
  // Check the entire head section against every other drivable link.
  const span=[supports[0]-.58,supports[2]+.58];
  const onlyGate={excludeIds:new Set([MAIN,SIDE])};
  if(!free((span[1]+span[0])/2,STATION,span[1]-span[0],1.3,.20,onlyGate))return;
  return {f,free,supports,span,left,station:STATION,lanes:[SIDE,MAIN]};
}

export function buildFxSenayanGate(ctx, fid, m) {
  const roads=getRoadCorridorIntel(ctx);
  const plan=getFxSenayanGatePlan(roads,ctx.LK?.frame);
  if(!plan)return;
  const {f,free,supports,span,station}=plan;
  const bar=(mat,...args)=>ctx.LMK.put(mat,ctx.LK.box(f,...args),fid);
  const planting=[];
  const trough=(u,v,sx,sz,style=0)=>{
    if(!free(u,v,sx,sz))return;
    bar(m.steel,u,v,.15,sx,.52,sz);
    bar(m.black,u,v,.67,sx-.18,.035,sz-.16);
    const n=Math.max(1,Math.floor(Math.max(sx,sz)/.9));
    for(let i=0;i<n;i++){
      const k=((i+.5)/n-.5)*(Math.max(sx,sz)-.12);
      const [x,z]=f.P(u+(sx>=sz?k:0),v+(sx<sz?k:0));
      const palm=(i+style)%4===2 && n>1;
      planting.push([x,.707,z,f.a+i*.69,.73,palm?1.03:.71,.73,.17,.39,.13,
        palm?'shrubPalm':'shrubPucuk']);
    }
  };
  // Short island heads, rather than running a continuous divider into the
  // point where the two approaches meet the existing internal junction.
  for(const [idx,u] of supports.entries()){
    bar(m.paver,u,station,-.09,1.08,.32,1.45);
    bar(m.black,u,station,.23,.40,4.61,.87);
    for(const o of [-.39,-.20,0,.20,.39])bar(m.steel,u+o,station,.23,.068,4.76,1.16);
    bar(m.steel,u,station,1.75,.86,.086,1.11);
    for(const v of idx===0?[2.6,6.4]:[2.45,6.25,7.85,9.45,11.05])
      trough(u,v,idx===1?.92:1.03,1.28,idx);
  }
  const len=span[1]-span[0], center=(span[0]+span[1])/2, low=4.81, high=5.94;
  for(const v of [station-.50,station+.50]){
    bar(m.steel,center,v,low,len,.145,.14);
    bar(m.steel,center,v,high,len,.145,.14);
    const n=Math.ceil(len/1.05);
    for(let i=0;i<n;i++){
      const x=span[0]+(i+.5)*len/n,[px,pz]=f.P(x,v);
      const dy=high-low,dx=len/n;
      const g=new BoxGeometry(Math.hypot(dx,dy)+.045,.093,.10)
        .rotateZ((i%2?-1:1)*Math.atan2(dy,dx)).rotateY(-f.a).translate(px,(low+high)/2+.06,pz);
      ctx.LMK.put(m.steel,g,fid);
    }
  }
  for(const u of supports)for(const y of [low,high])bar(m.steel,u,station,y,.18,.14,1.14);
  const [sx,sz]=f.P(center+.27,station-.66);
  put3DText(ctx.LMK,m.white,'SENAYAN GATE',sx,5.13,sz,-f.v[0],-f.v[1],.52,.08,fid,.073,.15);

  // Link the planted gate to the Pintu Satu pavement and the private
  // internal lane. The striped crossing is visible in the operator-side
  // photo above. Its exact position is fitted to clear the two real drives.
  const bed=(u,v,w)=>{
    if(!free(u,v,w,1.28)) return;
    bar(m.steel,u,v,-.09,w,.62,1.28);
    bar(m.black,u,v,.53,w-.22,.065,1.06);
    const n=Math.floor(w/1.05);
    for(let i=0;i<n;i++) {
      const [px,pz]=f.P(u+((i+.5)/n-.5)*w,v);
      const palm=i%5===2;
      planting.push([px,.595,pz,f.a+i*.73,.96,palm?1.12:.64,.96,.16,.38,.12,
        palm?'shrubPalm':'shrubPucuk']);
    }
  };
  if (free(5,7.4,3,14.5)) {
    bar(m.paver,5,7.4,-.08,3,.39,14.5);
    for(let i=0;i<14;i++) bar(m.yellow,5,1+i,.309,2.28,.024,.48);
    if (free(16.75,2.65,20.5,2.5)) {
      bar(m.paver,16.75,2.65,-.08,20.5,.39,2.5);
      bar(m.steel,16.75,1.6,.308,20.5,.026,.115);
      for (const u of [10.3,18.7,24.4]) bed(u,4.55,4.55);
    }
  }

  // The public verge along the Gedung D frontage sits BETWEEN the two
  // parallel roads, not in the ministry service lane. Planting and dark piers
  // reference the campus frontage, not the unconfirmed location of a gate.
  // https://www.kompas.com/edu/read/2025/02/05/170313671/rencana-pemotongan-anggaran-kemdiktisaintek-rp-225-triliun-disebut-terbesar
  if (roads.getRoad('w1465243234') && free(-33,-.25,30,2.9)) {
    bar(m.paver,-33,-.25,-.08,30,.37,2.9);
    bar(m.steel,-33,-1.46,.289,30,.024,.13);
    for (const u of [-43.5,-32.5,-22.7]) {
      bed(u,1.85,7.8);
      if (!free(u,2.95,8.3,.45)) continue;
      for (const off of [-4,0,4]) {
        bar(m.steel,u+off,2.95,-.08,.43,1.91,.44);
        bar(m.paver,u+off,2.95,1.83,.5,.14,.5);
      }
      for(const h of [.42,1.64]) bar(m.black,u,2.95,h,8,.092,.1);
    }
  }
  // These are mapped open forecourts, not missing building lots. Extend
  // the fX pedestrian edge toward Sudirman; retain a distinct waiting
  // pocket at the ministry boundary with no unverified gate or tenant.
  const paved=(u,v,w,d)=>{
    if(!free(u,v,w,d))return false;
    bar(m.paver,u,v,-.085,w,.385,d);
    return true;
  };
  if(paved(34,2.7,14,2.4)){
    if(paved(34,5.95,12.1,4.1)){
      for(const u of [30.2,37.8])trough(u,7.67,3.45,.86,1);
      if(free(34,4.14,11.7,.12))bar(m.steel,34,4.14,.30,11.7,.028,.12);
    }
    if(free(34,1.59,13.8,.13))bar(m.steel,34,1.59,.30,13.8,.028,.13);
  }
  if(paved(-13.7,.15,8.6,2.25) && paved(-14,3.33,3.8,4.11)){
    trough(-15.38,3.43,.93,2.0,1);
    if(free(-13.28,4.72,1.63,.43)){
      bar(m.steel,-13.28,4.72,.30,.12,.39,.40);
      bar(m.black,-13.28,4.72,.69,1.63,.095,.38);
    }
  }
  // Satellite shows hardstanding along the Dikti wall behind the gate.
  // Keep the distinct cross-drive at v≈9 open; taper the paved setback
  // toward the wall instead of painting another car park across the strip.
  if(paved(-13.95,15.95,7.1,8.1)){
    if(paved(-13.98,23.8,6.0,7.6)){
      if(free(-11.08,23.8,.11,7.55))bar(m.steel,-11.08,23.8,.299,.11,.021,7.55);
      for(const v of [21.8,25.6])trough(-16.59,v,.81,2.02,1);
    }
    if(free(-10.47,15.95,.11,8.02))bar(m.steel,-10.47,15.95,.299,.11,.021,8.02);
    for(const v of [13.7,17.9])trough(-16.63,v,1.02,2.15,1);
  }
  ctx.streetStreamer?.enqueueShrubs?.('fx-senayan-gate',planting);
}
