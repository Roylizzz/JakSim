import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildEnergyShaft, buildEnergyArrival, buildEnergyGate, buildSequis } from '../src/world/landmarks/scbd-lot11.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

const ids = ['w122159999', 'w656621443', 'w656621444', 'w513514530'];
const ctx = { REC:{b:[]}, state:{}, WORLD_ANCHORS:{}, patch:m=>m, archSolidPBR:(_,k)=>k };
initMath(ctx);
await initLandmarkToolkit(ctx);
const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world-canonical.json.gz',import.meta.url))));
const q = data[0].q;
const footprint = id => {
  const r = data.find(b=>b.id===id).r[0];
  return ctx.orient([Array.from({length:r.length/2},(_,i)=>[r[i*2]*q,r[i*2+1]*q])])[0];
};
const palette = Object.fromEntries('silver energy char dark warm roof glass white cyan pave soil wood cream fin pewter'.split(' ').map(k=>[k,k]));
const signs=[], shrubs=[], parts=[];
ctx.streetStreamer={enqueueShrubs:(_,group)=>shrubs.push(...group)};
let triangles=0;
ctx.LMK={put:(m,g,id)=>{
  assert.ok(m && ids.includes(id));
  const p=g.attributes.position;
  for (const c of p.array) assert.ok(Number.isFinite(c));
  triangles+=(g.index?.count??p.count)/3;
  g.computeBoundingBox();
  const {min,max}=g.boundingBox;
  parts.push({m,id,min,max,x:(min.x+max.x)/2,z:(min.z+max.z)/2});
  g.dispose();
}};
for (const [idx,build] of [buildEnergyShaft, buildEnergyArrival, buildEnergyGate, buildSequis].entries()) {
  const fid=ids[idx],ring=footprint(fid);
  build(ctx,{fid,ring},palette,(f,u,v,y,dir,text)=>signs.push({x:f.P(u,v)[0],z:f.P(u,v)[1],y,dir,text}),ctx.LK.frame(-2252,4681,-.386));
}
const byId = idx=>parts.filter(p=>p.id===ids[idx]);
test('The Energy: two decks, 217 m apex; no fan buried in a pitched floor',()=>{
  const t=byId(0);
  assert.ok(Math.abs(Math.max(...t.map(g=>g.max.y))-217)<.1);
  const deck=t.find(g=>g.m==='energy');
  assert.ok(Math.abs(deck.max.y-190.2)<.01);
  const roof=t.find(g=>g.m==='roof'&&g.min.y>192);
  assert.ok(roof.max.y>215&&roof.min.y<194);
});
test('Lot 11A: open doorway, canopied lane and a separate tall ramp cover',()=>{
  const drop=byId(1), gate=byId(2);
  assert.equal(drop.filter(g=>g.min.y<4.3 && g.max.y>.42 && g.max.z-g.min.z>6).length,0);
  assert.ok(drop.some(g=>g.min.y>6&&g.max.x-g.min.x>28));
  assert.ok(gate.some(g=>g.m==='cream'&&g.min.y>4.5&&g.max.z-g.min.z>10));
});
test('Sequis: planted terraces only on lower decks; north logo, roadside planter letters and open crossing',()=>{
  const t=byId(3);
  assert.ok(Math.abs(Math.max(...t.map(g=>g.max.y))-206.3)<.1);
  assert.deepEqual(signs.map(s=>[s.text,s.dir]),[['Sequis',-1],['Sequis tower',1]]);
  assert.ok(signs[1].y<1 && signs[0].y>195);
  assert.ok(t.some(p=>p.m==='cream' && p.min.y>192 && p.max.x-p.min.x>15));
  const ring=footprint(ids[3]);
  assert.ok(shrubs.length && shrubs.every(s => s[1]<2));
  const roofPlants=ctx.state.EXTRA_TREES;
  assert.equal(roofPlants.filter(p=>p[2]===11).length,2);
  assert.equal(roofPlants.filter(p=>p[2]==='semak_tropis').length,24);
  for (const [x,z,,,,,y] of roofPlants) {
    assert.ok(pointInRing(x,z,ring));
    assert.ok(Math.abs(y-167.5)<.5||Math.abs(y-184.9)<.5);
  }
  const overGate=t.filter(g=>Math.hypot(g.x+2252,g.z-4681)<4.4);
  assert.ok(overGate.length>2&&overGate.every(g=>g.min.y>4));
  assert.ok(triangles<10500,triangles+' triangles');
});
