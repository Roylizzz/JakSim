import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { initMath } from '../src/core/math.js';
import { computeTreeInstanceScale, effectiveCrownRadius, resolveTreeSpeciesIndex, WALL_CLEARANCE_M } from '../src/world/vegetation/tree-clearance.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
import { scbdPlantingMask } from '../src/world/vegetation/scbd-planting-mask.js';
import { placeScbdPublicVerges } from '../src/world/landmarks/scbd-public-verges.js';
import { clearance } from '../src/world/landmarks/grogol-campus-plan.js';

for (const variant of ['', '-canonical']) test('SCBD Sudirman/IDX gate, Ritz, Eastway and Lot 22: edges, clearance, ownership '+(variant||'core'), () => {
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+variant+'.json.gz',import.meta.url))));
  const q = data[0].q;
  const decode = p=>Array.from({length:p.length/2},(_,i)=>[q*p[i*2],q*p[i*2+1]]);
  const near = p=>p.some(([x,z])=>x>-2240 && x<-1550 && z>4070 && z<4910);
  const bs = data.filter(b=>b.k==='b').map(b=>decode(b.r[0])).filter(near);
  const rs = data.filter(r=>r.k==='r'&&!r.y&&near(decode(r.p))).map(r=>({...r,pts:filletGroundRoad(r,decode(r.p),false)}));
  const lots = data.filter(a=>a.k==='a'&&/^(pa|pi|pv|wa)$/.test(a.t)).map(a=>decode(a.r[0])).filter(near);
  const K=clearance(rs.map(r=>({l:decode(r.p),w:r.w||3})),bs,{x:[-2190,-1550],z:[4180,4850]});
  const ctx={state:{},roadIntel:createRoadCorridorIndex(rs),Qd:q,REC:{a:data.filter(b=>b.k==='a')}};
  initMath(ctx);
  ctx.pts2 ||= decode;
  ctx.inRing ||= pointInRing;
  const mask=scbdPlantingMask(ctx);
  const cells=[], cfgs=[{key:'shrub'},{key:'shrubBloom'}];
  const intake=createLateShrubIntake({cells,cfgs,cellSize:280});
  const byOwner={};
  ctx.streetStreamer={enqueueShrubs(owner,rows){
    assert.ok(rows.length>0 && rows.length<=256,owner+' '+rows.length);
    byOwner[owner]=rows;
    return intake.enqueue(owner,rows);
  }};
  placeScbdPublicVerges(ctx,mask,K,lots);
  const trees=ctx.state.EXTRA_TREES.slice(), rows=Object.values(byOwner).flat();
  assert.equal(mask.verges.length,17);
  const isTract=(kind,x,z)=>mask.verges.some(r=>r.tract===kind && r.points.some(p=>(p.x-x)**2+(p.z-z)**2 < 2.2**2));
  const borders=kind=>rows.filter(([x,,z])=>isTract(kind,x,z));
  const crowns=kind=>trees.filter(([x,z])=>isTract(kind,x,z));
  const original=(x,z)=>['sudirman','lot1','gate','east','south'].some(k=>isTract(k,x,z));
  const oldRows=rows.filter(([x,,z])=>original(x,z));
  const oldTrees=trees.filter(([x,z])=>original(x,z));
  assert.equal(Object.keys(byOwner).length,3);
  assert.equal(rows.length,intake.stats().curatedShrubs);
  assert.ok(oldRows.length>420 && oldRows.length<=512);
  assert.ok(oldTrees.length>=26 && oldTrees.length<=34);
  assert.ok(trees.filter(([x,z])=>z<4280).length>=6,'Sudirman footway');
  assert.ok(trees.filter(([x,z])=>z>4290 && z<4380).length>=9,'Lot 1');
  assert.ok(trees.filter(([x,z])=>x>-1720 && z>4700).length>=3,'Lot 22 east');
  assert.ok(trees.filter(([x,z])=>x<-1750 && z>4770).length>=6,'Lot 22 south');
  const gate=mask.verges.filter(r=>r.tract==='gate');
  const inGate=(x,z)=>gate.some(r=>r.points.some(p=>(p.x-x)**2+(p.z-z)**2<2.2**2));
  assert.ok(!trees.some(([x,z])=>inGate(x,z)),'open gate sightline');
  assert.ok(rows.filter(([x,,z])=>inGate(x,z)).length>215);
  assert.ok(!mask.owns(-1940,4211),'Polda bridge');
  assert.ok(!mask.owns(-2026.5,4322.5),'central path');
  assert.ok(!mask.owns(-1966,4412),'Ritz arrival');
  assert.equal(crowns('ritz').length,0);
  assert.ok(borders('ritz').length>=110);
  assert.ok(mask.owns(-1948.41,4390.40),'keep generic broad crown out of low approach');
  const canopy=decode(data.find(b=>b.id==='w1244589746').r[0]);
  assert.ok(pointInRing(-1959,4424,canopy),'former rigid hedge crossed the drop-off canopy');
  assert.ok(!mask.owns(-1959,4424));
  assert.ok(!mask.owns(-2038,4497),'west signal and taxi approach');
  assert.ok(crowns('boulevard').length>=6 && crowns('boulevard').every(t=>t[2]==='palem'));
  assert.ok(borders('boulevard').some(q=>q[10]==='shrubBloom'));
  assert.ok(crowns('parking').length>=5);
  assert.ok(borders('parking').length>=34);
  for(const [x,z] of [[-1858.05,4729.56],[-1863.94,4735.81]]) {
    assert.ok(mask.owns(x,z) && !mask.publicVerge(x,z),'clear scatter without replanting shuttle apron');
  }
  const parking=decode(data.find(a=>a.id==='w711024345').r[0]);
  function verify(x,z,pad) {
    assert.ok(mask.publicVerge(x,z) && mask.owns(x,z));
    assert.ok(K.road(x,z)>pad && K.bld(x,z)>pad);
    assert.ok(ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:12})>pad);
    assert.ok(!lots.some(p=>pointInRing(x,z,p) || distToRingBoundary(x,z,p)<pad));
    if (original(x,z)) assert.ok(z<4380 || z>4700,'original corridor stays clear of PP and ramps');
    assert.ok(!pointInRing(x,z,canopy) && distToRingBoundary(x,z,canopy)>pad);
    assert.ok(z<4557 || z>4687,'no new planting near the east zebra, steps or underpass');
    if (isTract('parking',x,z)) {
      assert.ok(x<-1852 && distToRingBoundary(x,z,parking)>pad);
      assert.ok(z<4720 || z>4740,'boarding approach remains free');
      assert.ok(Math.hypot(x+1858,z-4755)>4,'utility access');
    }
  }
  trees.forEach(([x,z,sp,scale,,mode,y],i)=>{
    verify(x,z,3.25);
    const radius=effectiveCrownRadius(resolveTreeSpeciesIndex(sp),computeTreeInstanceScale(0,ctx.hj(x,z),scale));
    assert.ok(K.bld(x,z)>radius+WALL_CLEARANCE_M);
    assert.equal(mode,2); assert.ok(y<0.30);
    assert.ok(!trees.slice(0,i).some(([tx,tz])=>Math.hypot(tx-x,tz-z)<6.5));
  });
  rows.forEach(([x,y,z,,sx],i)=>{
    assert.ok(y<0.30); verify(x,z,sx+1.1);
    assert.ok(!rows.slice(0,i).some(([u,,v])=>Math.hypot(x-u,z-v)<0.88));
  });
  placeScbdPublicVerges(ctx,mask,K,lots);
  assert.deepEqual(ctx.state.EXTRA_TREES,trees);
  assert.equal(intake.stats().curatedShrubs,rows.length);
});

test('no roads means no phantom clearings or planting',()=>{
  const ctx={REC:{a:[]},state:{}};
  const mask=scbdPlantingMask(ctx);
  assert.equal(mask.verges.length,0);
  assert.ok(!mask.owns(-1963,4231));
  placeScbdPublicVerges(ctx,mask,null,[]);
  assert.equal(ctx.state.EXTRA_TREES,undefined);
});
