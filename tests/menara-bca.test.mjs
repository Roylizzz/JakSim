import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { THAMRIN_CFD_SHOWCASE_CURATION as meta } from '../src/world/landmarks/thamrin-cfd-showcase.js';
import { buildBca,buildBcaArrival } from '../src/world/landmarks/menara-bca.js';
import { BCA } from '../src/world/landmarks/skye-rooftop-plan.js';

const hosts=['w492250605','w1376348439','w1374482408'];
const palette=Object.fromEntries('glass aqua metal cream granite dark wood water cool warm stone soil letters ochre white champ beacon'.split(' ').map(k=>[k,k]));
async function generate(atlas,tiny){
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m,archSolidPBR:(m,key)=>key};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-650&&x<-450&&z>1360&&z<1530);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),tiny))}));
  ctx.roadIntel=createRoadCorridorIndex(roads);
  const buildings=hosts.map((id,fid)=>{
    const r=data.find(r=>r.id===id);
    assert.equal(meta[id].own,true);
    return {r,fid,ring:ctx.orient(r.r.map(xy))[0]};
  });
  const meshes=[],shrubs=[];
  ctx.streetStreamer={enqueueShrubs(k,a){shrubs.push(...a);}};
  ctx.LMK={put(mat,g,fid){meshes.push({mat,g,fid});}};
  const result=buildBca(ctx,buildings[0],palette);
  buildBcaArrival(ctx,buildings[1],palette,true);
  buildBcaArrival(ctx,buildings[2],palette,false);
  return {ctx,buildings,meshes,shrubs,result};
}
for(const atlas of ['world','world-canonical']) for(const tiny of [false,true]) test('BCA public parcel, roof and road clearance: '+atlas+' lite='+tiny,async t=>{
  const {ctx,buildings,meshes,shrubs,result}=await generate(atlas,tiny);
  const area=buildings[0].ring, {x:cx,z:cz,yaw}=BCA;
  const u=(x,z)=>(x-cx)*Math.cos(yaw)+(z-cz)*Math.sin(yaw);
  const v=(x,z)=>(z-cz)*Math.cos(yaw)-(x-cx)*Math.sin(yaw);
  const dist=(x,z)=>ctx.roadIntel.minGroundEdgeClearance(x,z,{maxDist:12});
  let triangles=0,hi=0,gate=0,over=0,minGap=Infinity,closest=null,most=null,culprits=new Set();
  const entered=new Set(),pool=[];
  for(const {mat,g,fid} of meshes){
    assert.ok(mat&&fid>=0&&fid<=2);
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    triangles+=(g.index?.count??p.count)/3;
    entered.add(fid);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(fid===0){
        hi=Math.max(hi,y);
        if(y>BCA.base+1&&!pointInRing(x,z,area)){
          const d=distToRingBoundary(x,z,area);
          if(d>over){over=d;most=[mat,x,y,z];}
        }
        if(mat==='water') pool.push([u(x,z),v(x,z),y]);
      }else if(fid===1){gate=Math.max(gate,y);}
      if(y<3.55){
        const d=dist(x,z);
        if(d<minGap){minGap=d;closest=[fid,mat,x,y,z];}
        if(d<.01)culprits.add([fid,mat,x.toFixed(1),z.toFixed(1)].join(':'));
      }
    }
    // Sample long ground triangles: clear endpoints alone miss a road
    // passing through a planter, a bollard base or one of the two aprons.
    const idx=i=>g.index?g.index.getX(i):i;
    for(let i=0;i<(g.index?.count??p.count);i+=3) for(let j=0;j<3;j++){
      const a=idx(i+j),b=idx(i+(j+1)%3);
      if(p.getY(a)>3.55 || p.getY(b)>3.55) continue;
      const x=p.getX(a),z=p.getZ(a),dx=p.getX(b)-x,dz=p.getZ(b)-z;
      const steps=Math.ceil(Math.hypot(dx,dz)/.22);
      for(let k=1;k<steps;k++){
        const d=dist(x+dx*k/steps,z+dz*k/steps);
        if(d<minGap){minGap=d;closest=[fid,mat,x+dx*k/steps,z+dz*k/steps];}
      }
    }
  }
  t.diagnostic(JSON.stringify({minGap,closest,over,most,triangles,culprits:Array.from(culprits).slice(0,12),shrubs:shrubs.length,trees:ctx.state.EXTRA_TREES.length,hi,gate,result}));
  assert.equal(entered.size,3);
  assert.ok(hi>230&&hi<240);
  assert.ok(gate>7&&gate<8);
  assert.ok(minGap>.01);
  assert.ok(over<.12);
  assert.ok(pool.length>0&&pool.every(([du,dv,y])=>du>=20&&Math.abs(dv)<7.3&&y>BCA.deck&&y<BCA.deck+1));
  assert.ok(ctx.state.EXTRA_TREES.length>=65&&shrubs.length>=10);
  for(const [x,z,,,,,y] of ctx.state.EXTRA_TREES){
    assert.ok(pointInRing(x,z,area)&& (y>BCA.deck&&y<BCA.deck+1.05||y>BCA.base&&y<BCA.base+1));
  }
  for(const [x,,z] of shrubs)assert.ok(dist(x,z)>.33&&!pointInRing(x,z,area));
  assert.equal(result.frontage,'w489759494');
  assert.ok(result.landing && dist(...result.landing)>1);
  assert.ok(triangles<36000);
});
