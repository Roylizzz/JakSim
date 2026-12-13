import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { inPoly, clearance } from '../src/world/landmarks/grogol-campus-plan.js';
import * as SP from '../src/world/landmarks/scbd-garden-plan.js';

const REC = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))));
const pts = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] / 2, a[i + 1] / 2]); return o; };
const rings = new Map(REC.filter(r => r.k === 'b').map(r => [r.id, pts(r.r[0])]));
const roads = REC.filter(r => r.k === 'r').map(r => ({ w: r.w || 3, c: r.c, l: pts(r.p) }));
const lots = REC.filter(r => r.k === 'a' && /^(pa|pi|pv|wa)$/.test(r.t)).map(r => pts(r.r[0]));
const plan = SP.planGarden(roads, [...rings.values()], lots, id => rings.get(id));

test('SCBD gets a dense planting of beds, trees and parterres', () => {
  assert.ok(plan.beds.length > 60 && plan.trees.length > 80 && plan.parterres.length > 10 && plan.monuments.length > 8);
});

test('nothing planted stands on a road, in a building or in a parking lot', () => {
  const K = clearance(roads, [...rings.values()], SP.ZONE);
  for (const [x, z] of [...plan.beds, ...plan.trees, ...plan.parterres, ...plan.monuments]) {
    assert.ok(K.road(x, z) > 2.9, `road ${x},${z}`); assert.ok(K.bld(x, z) > 1.4, `building ${x},${z}`);
    assert.ok(!lots.some(W => inPoly(W, x, z)), `lot ${x},${z}`);
  }
});

test('every signed venue is a real building and the task streams with SCBD', () => {
  for (const id of [SP.SOL_ID, ...SP.MONUMENTS.map(m => m[0]).filter(i => rings.has(i))]) assert.ok(rings.has(id), id);
  assert.ok(!SP.MONUMENTS.some(([id,name]) => id==='w228375706' || name==='bengkel-space'));
  assert.doesNotMatch(fs.readFileSync(new URL('../src/world/landmarks/scbd-garden.js', import.meta.url), 'utf8'), /SP\.PAVILIONS/);
  assert.match(fs.readFileSync(new URL('../src/core/world-streamer.js', import.meta.url), 'utf8'), /south_semanggi_scbd[\s\S]{0,400}'scbdGarden'/);
});

import { placeParkVerge, parkVerge } from '../src/world/landmarks/scbd-lot8-planting.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { initMath } from '../src/core/math.js';
import { computeTreeInstanceScale, effectiveCrownRadius, resolveTreeSpeciesIndex, WALL_CLEARANCE_M } from '../src/world/vegetation/tree-clearance.js';

test('SCBD Park verge replaces random ornaments; low planting leaves the fork open', () => {
  for (const [x,z] of [...plan.beds,...plan.parterres,...plan.trees]) assert.ok(!parkVerge(x,z));
  const {trees,shrubs} = plan.park;
  assert.ok(trees.filter(([x])=>x < -2000).length >= 13);
  assert.ok(trees.filter(([x])=>x > -1900).length >= 13);
  assert.ok(!trees.some(([x,z])=>x<-2000 && z>4915 && z<4948));
  const split = shrubs.filter(([x,,z])=>x<-2037 && z>4923 && z<4942);
  assert.ok(split.length >= 35 && split.every(r=>r[5] < 0.75));
  assert.deepEqual(new Set(split.map(r=>r[10])),new Set(['shrub','shrubPalm','shrubBloom']));
  assert.ok(split.every(([x,,z])=>Math.hypot(x+2047,z-4939)>1.1));
});

for (const variant of ['', '-canonical']) test('SCBD native planting dry fit: '+(variant||'core'), () => {
  const data=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/compiled/world'+variant+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=p=>Array.from({length:p.length/2},(_,i)=>[q*p[i*2],q*p[i*2+1]]);
  const near=p=>p.some(([x,z])=>x>-2150 && x<-1800 && z>4670 && z<5060);
  const bs=data.filter(b=>b.k==='b').map(b=>decode(b.r[0])).filter(near);
  const rs=data.filter(r=>r.k==='r'&&!r.y&&near(decode(r.p))).map(r=>({...r,pts:filletGroundRoad(r,decode(r.p),false)}));
  const lots=data.filter(a=>a.k==='a'&&/^(pa|pi|pv|wa)$/.test(a.t)).map(a=>decode(a.r[0])).filter(near);
  const K=clearance(rs.map(r=>({l:r.pts,w:r.w||3})),bs,SP.ZONE);
  const ctx={state:{},roadIntel:createRoadCorridorIndex(rs)};
  initMath(ctx);
  const cells=[], cfgs=['shrub','shrubBloom','shrubPalm'].map(key=>({key}));
  const intake=createLateShrubIntake({cells,cfgs,cellSize:280});
  const byOwner={};
  ctx.streetStreamer={enqueueShrubs(key,rows){
    assert.ok(rows.length>0 && rows.length<=256,key+' '+rows.length);
    byOwner[key]=rows;
    return intake.enqueue(key,rows);
  }};
  placeParkVerge(ctx,plan.park);
  const first=ctx.state.EXTRA_TREES.slice();
  const count=intake.stats().curatedShrubs;
  placeParkVerge(ctx,plan.park);
  assert.deepEqual(ctx.state.EXTRA_TREES,first);
  assert.equal(intake.stats().curatedShrubs,count);
  assert.equal(ctx.CUSTOM_NO_TREE_RECTS.length,1);
  assert.equal(first.length,plan.park.trees.length);
  for (const [x,z,sp,scale,rpad,mode] of first) {
    assert.equal(mode,2); assert.ok(rpad>0);
    const crown=effectiveCrownRadius(resolveTreeSpeciesIndex(sp),computeTreeInstanceScale(0,ctx.hj(x,z),scale));
    assert.ok(K.bld(x,z)>crown+WALL_CLEARANCE_M && K.road(x,z)>3.5,x+','+z);
    assert.ok(!lots.some(w=>inPoly(w,x,z)));
  }
  const rows=Object.values(byOwner).flat();
  assert.equal(count,rows.length);
  for (const side of ['west','east']) {
    const hedge=byOwner['scbd-park-kerb-'+side];
    assert.ok(hedge.length>75);
    for(const [x,,z] of hedge) {
      const d=ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:5});
      assert.ok(d>=0.77 && d<=0.93,'kerb '+x+','+z+' '+d);
      assert.ok(Math.hypot(x+2050.5,z-4937.9)>=1.75);
      assert.ok(!(x<-2044 && z>=4788 && z<=4796));
    }
  }
  for (const [x,,z,,sx] of rows) {
    assert.ok(K.bld(x,z)>1.3 && K.road(x,z)>sx*0.92,'shrub '+x+','+z);
    assert.ok(!lots.some(w=>inPoly(w,x,z)));
  }
  console.log(variant||'core',first.length,Object.entries(byOwner).map(([k,v])=>[k,v.length]));
});
