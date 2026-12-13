import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initPrasastiContext } from '../src/world/landmarks/prasasti-context.js';
import { POLY, NORTH, SOUTH, TREES, COURT_TREES } from '../src/world/landmarks/prasasti-plan.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

const parts=[], shrubs=[], existing=[...TREES,...COURT_TREES];
const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,
  state:{EXTRA_TREES:[...existing]},streetStreamer:{enqueueShrubs(key,s){assert.equal(key,'prasasti-context');shrubs.push(...s);}}};
initMath(ctx);
await initLandmarkToolkit(ctx);
ctx.LMK = {put(m,g,fid) {
  assert.equal(fid,-1);
  const p=g.attributes.position;
  assert.ok(m && p.count>0 && p.array.every(Number.isFinite));
  for(let i=0;i<p.count;i++) parts.push([p.getX(i),p.getZ(i)]);
  g.dispose();
}};
initPrasastiContext(ctx);
const trees=ctx.state.EXTRA_TREES.slice(existing.length);
test('West canopy and low native verge only',()=>{
  assert.equal(trees.length,3);
  assert.ok(parts.length>0 && shrubs.length>=35 && shrubs.every(s=>s[10].startsWith('shrub')));
  for (const [x,z] of trees) assert.ok(existing.every(([a,b])=>Math.hypot(a-x,b-z)>=4));
});
for (const suffix of ['', '-canonical']) test('Rear strips clear all footprints, civic parcels and road edges '+(suffix||'default'),()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=p=>p.some(([x,z])=>x>-1130 && x<-810 && z>-1410 && z<-1180);
  const buildings=data.filter(r=>r.k==='b').map(r=>decode(r.r[0])).filter(near);
  const roads=data.filter(r=>r.k==='r' && !r.y && near(decode(r.p))).map(r=>({
    r, pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))
  }));
  assert.ok(buildings.length>10);
  for(const id of ['w1109106082','w1485520244']) assert.ok(roads.some(({r})=>r.id===id));
  const all=createRoadCorridorIndex(roads);
  const occupied=[POLY,NORTH,SOUTH,...buildings];
  for (const [x,z] of [...parts,...trees,...shrubs.map(([x,y,z])=>[x,z])]) {
    assert.ok(!occupied.some(r=>pointInRing(x,z,r)), 'footprint '+[x,z]);
    assert.ok(all.minGroundEdgeClearance(x,z,{maxDist:5})>=0.25,'asphalt '+[x,z]);
  }
});
