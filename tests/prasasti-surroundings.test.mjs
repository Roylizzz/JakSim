import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { prasastiSurroundings } from '../src/world/landmarks/prasasti-surroundings.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';

const parts=[], trees=[], shrubs=[];
const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
initMath(ctx);
await initLandmarkToolkit(ctx);
ctx.LMK = {put(m,g,fid) {
  assert.equal(fid,-1);
  const p=g.attributes.position;
  assert.ok(p.count>0 && p.array.every(Number.isFinite));
  g.computeBoundingBox();
  if (m==='thatch') {
    const normals=g.attributes.normal;
    for (let i=0;i<normals.count;i++) assert.ok(normals.getY(i)>0,'inverted or vertical roof face');
  }
  parts.push({m,box:g.boundingBox,verts:Array.from({length:p.count},(_,i)=>[p.getX(i),p.getZ(i)])});
  g.dispose();
}};
const palette=Object.fromEntries('paving stone timber thatch fascia clay tin dark light ground'.split(' ').map(k=>[k,k]));
function render(width) {
  parts.length=trees.length=shrubs.length=0;
  prasastiSurroundings(ctx,palette,(...row)=>trees.push(row),(...row)=>shrubs.push(row),width);
}

test('East court uses curved eaves, a narrow frontage and native canopy requests only',()=>{
  render(3.2);
  const hips=parts.filter(p=>p.m==='thatch');
  assert.equal(hips.length,2, 'satellite: dominant west hall and smaller cap to its east');
  const [main,cap]=hips.slice().sort((a,b)=>a.box.min.x-b.box.min.x);
  const width=({box})=>box.max.x-box.min.x;
  assert.ok(width(cap)/width(main)<.61 && width(cap)/width(main)>.43);
  assert.ok(main.box.max.y>cap.box.max.y+.75);
  assert.ok(hips.every(p=>new Set(p.verts.map(([x])=>x)).size>40));
  const decks=parts.filter(p=>p.m==='timber' && Math.abs(p.box.min.y-0.265)<0.001);
  assert.equal(decks.length,2);
  for (const {box} of decks) assert.ok(Math.abs(box.max.y-0.475)<0.001,'deck extruded vertically');
  for (const {m,box} of parts) assert.ok(box.max.y<=(m==='thatch'?7.06:4.67),'above roof: '+m);
  assert.equal(trees.length,5);
  assert.equal(shrubs.length,10);
  assert.ok(parts.length<160);
  const src=readFileSync(new URL('../src/world/landmarks/monas-ring-outer-blocks.js',import.meta.url),'utf8');
  assert.equal(src.match(/prasastiSurroundings\(ctx,/g)?.length,1);
  assert.doesNotMatch(src,/const kkYard/);
});

for (const suffix of ['', '-canonical']) test('Prasasti opposite frontage: physical lot, lanes and doorway gaps '+(suffix||'default'),()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=p=>p.some(([x,z])=>x>-900 && x<-730 && z>-1330 && z<-1160);
  const buildings=data.filter(r=>r.k==='b').map(r=>decode(r.r[0])).filter(near);
  const roads=data.filter(r=>r.k==='r' && !r.y && near(decode(r.p))).map(r=>({
    r, pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))
  }));
  assert.ok(buildings.length>10);
  render(roads.find(({r})=>r.id==='w1369613256').r.w);
  const all=createRoadCorridorIndex(roads);
  const lane=createRoadCorridorIndex(roads.filter(({r})=>r.id==='w1369613256'));
  const samples=parts.flatMap(p=>p.verts);
  for (const [x,z] of [...samples,...trees,...shrubs.map(([x,y,z])=>[x,z])]) {
    assert.ok(!buildings.some(r=>pointInRing(x,z,r)), 'footprint '+[x,z]);
    assert.ok(all.minGroundEdgeClearance(x,z,{maxDist:5})>=-0.002,'on asphalt '+[x,z]);
  }
  const edge=Math.min(...samples.map(([x,z])=>lane.minGroundEdgeClearance(x,z,{maxDist:5})));
  assert.ok(edge>=-0.002 && edge<0.04,'apron-to-lane gap '+edge);
  for (const [x,z] of trees) assert.ok(buildings.every(r=>distToRingBoundary(x,z,r)>1.5));
});
