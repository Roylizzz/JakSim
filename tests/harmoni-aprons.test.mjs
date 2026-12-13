import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initHarmoniAprons } from '../src/world/landmarks/harmoni-aprons.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

for (const suffix of ['', '-canonical']) test('Harmoni parking and shaded setback '+(suffix||'default'),async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=p=>p.some(([x,z])=>x>-1130 && x<-810 && z>-1690 && z<-1460);
  const buildings=data.filter(r=>r.k==='b').map(r=>decode(r.r[0])).filter(near);
  const ctx={REC:{b:[],r:data.filter(r=>r.k==='r' && !r.y && near(decode(r.p)))},
    patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,state:{},WORLD_ANCHORS:{}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=ctx.REC.r.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const all=createRoadCorridorIndex(roads);
  const main=createRoadCorridorIndex(roads.filter(({r})=>r.id==='w497546914'));
  const parts=[],shrubs=[];
  ctx.streetStreamer={enqueueShrubs(key,s){assert.equal(key,'harmoni-aprons');shrubs.push(...s);}};
  ctx.LMK={put(m,g,fid){
    assert.equal(fid,-1);
    const p=g.attributes.position;
    assert.ok(m && p.count && p.array.every(Number.isFinite));
    for(let i=0;i<p.count;i++) parts.push([p.getX(i),p.getZ(i)]);
    g.dispose();
  }};
  initHarmoniAprons(ctx);
  const cars=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.equal(cars.length,15);
  assert.equal(ctx.state.EXTRA_TREES.length,8);
  assert.ok(shrubs.length>80 && shrubs.every(s=>s[10]==='shrubPucuk'));
  const corners=[];
  for(const {x,z,yaw} of cars) {
    const f=ctx.LK.frame(x,z,-yaw);
    for(const u of [-2.36,2.36]) for(const v of [-0.98,0.98]) corners.push(f.P(u,v));
    assert.ok(ctx.state.EXTRA_TREES.every(([a,b])=>Math.hypot(x-a,z-b)>3));
  }
  const samples=[...parts,...corners,...ctx.state.EXTRA_TREES,...shrubs.map(([x,y,z])=>[x,z])];
  const unique=[...new Map(samples.map(([x,z])=>[x+','+z,[x,z]])).values()];
  for(const [x,z] of unique) assert.ok(!buildings.some(r=>pointInRing(x,z,r)), 'footprint '+[x,z]);
  for(const [index,target] of [[all,0],[main,2]]) {
    const [d,x,z]=unique.map(([x,z])=>[index.minGroundEdgeClearance(x,z,{maxDist:8}),x,z]).sort((a,b)=>a[0]-b[0])[0];
    assert.ok(d>=target-0.001,'clearance '+[target,d,x,z]);
  }
});
