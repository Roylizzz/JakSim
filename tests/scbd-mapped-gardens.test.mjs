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
import { placeScbdGardens } from '../src/world/landmarks/scbd-mapped-gardens.js';
import { clearance } from '../src/world/landmarks/grogol-campus-plan.js';

for (const variant of ['', '-canonical']) test('SCBD mapped gardens: ring, clearance, access and native stream '+(variant||'core'), () => {
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+variant+'.json.gz',import.meta.url))));
  const q = data[0].q;
  const decode = p=>Array.from({length:p.length/2},(_,i)=>[q*p[i*2],q*p[i*2+1]]);
  const near = p=>p.some(([x,z])=>x>-2460 && x<-1770 && z>4560 && z<5320);
  const bs = data.filter(b=>b.k==='b').map(b=>decode(b.r[0])).filter(near);
  const rs = data.filter(r=>r.k==='r'&&!r.y&&near(decode(r.p))).map(r=>({...r,pts:filletGroundRoad(r,decode(r.p),false)}));
  const lots = data.filter(a=>a.k==='a'&&/^(pa|pi|pv|wa)$/.test(a.t)).map(a=>decode(a.r[0])).filter(near);
  const K=clearance(rs.map(r=>({l:r.pts,w:r.w||3})),bs,{x:[-2410,-1810],z:[4650,5220]});
  const ctx={state:{},roadIntel:createRoadCorridorIndex(rs),Qd:q,REC:{a:data.filter(b=>b.k==='a')}};
  initMath(ctx);
  ctx.pts2 ||= decode;
  ctx.inRing ||= pointInRing;
  const mask=scbdPlantingMask(ctx);
  const cells=[], cfgs=['shrub','shrubGrass','shrubPalm'].map(key=>({key}));
  const intake=createLateShrubIntake({cells,cfgs,cellSize:280});
  const byOwner={};
  ctx.streetStreamer={enqueueShrubs(owner,rows){
    assert.ok(rows.length>0 && rows.length<=256,owner+' '+rows.length);
    byOwner[owner]=rows;
    return intake.enqueue(owner,rows);
  }};
  placeScbdGardens(ctx,mask,K,lots,true);
  const first=ctx.state.EXTRA_TREES.slice();
  const count=intake.stats().curatedShrubs;
  assert.ok(Object.keys(byOwner).length<=3 && count>500);
  placeScbdGardens(ctx,mask,K,lots,true);
  assert.deepEqual(ctx.state.EXTRA_TREES,first);
  assert.equal(intake.stats().curatedShrubs,count);
  assert.equal(mask.pockets.size,9);
  assert.ok(!mask.pockets.has('w943460508'));
  assert.ok(!mask.owns(-2334.6,4753.9));
  assert.ok(mask.owns(-1992.95,5013.74)); // Motoplex entrance
  assert.ok(!mask.owns(-1988.7,5011.14)); // beyond its apron
  assert.ok(!mask.owns(-1998.15,5005.24)); // flanking tree
  assert.ok(!mask.owns(-2043,4878)); // earlier park verge
  assert.ok(first.filter(([x,z])=>mask.frontage(x,z)).length>=8);
  assert.ok(first.filter(([x,z])=>mask.habitat(x,z)).length>=8);
  for (const [x,z,sp,scale,rpad,mode,y] of first) {
    assert.equal(mode,2); assert.ok(rpad>0 && y<0.30);
    const radius=effectiveCrownRadius(resolveTreeSpeciesIndex(sp),computeTreeInstanceScale(0,ctx.hj(x,z),scale));
    assert.ok(K.bld(x,z)>radius+WALL_CLEARANCE_M && K.road(x,z)>2.34,x+','+z);
    assert.ok(!lots.some(w=>pointInRing(x,z,w)));
  }
  const rows=Object.values(byOwner).flat();
  assert.equal(count,rows.length);
  for (const [id,{ring}] of mask.pockets) {
    const plants=rows.filter(([x,,z])=>pointInRing(x,z,ring));
    assert.ok(plants.length>5,id);
    for (const [x,,z,,sx] of plants) {
      assert.ok(pointInRing(x,z,ring) && distToRingBoundary(x,z,ring)>=0.8*sx);
    }
  }
  assert.ok(rows.filter(([x,,z])=>mask.frontage(x,z)).length>=80);
  for (const [x,,z,,sx] of rows) {
    assert.ok(mask.owns(x,z));
    assert.ok(K.bld(x,z)>sx && K.road(x,z)>sx*0.92,'shrub '+x+','+z);
    assert.ok(!lots.some(w=>pointInRing(x,z,w)));
  }
  for (const [x,z] of [...first,...rows.map(([x,,z])=>[x,z])]) {
    if (!mask.habitat(x,z)) continue;
    assert.ok(Math.hypot(x+1969,z-4722)>12 && Math.hypot(x+1957,z-4725.5)>8);
    assert.ok(!(x>-2017 && x<-1903 && z>4702 && z<4711)); // walk
    assert.ok(!(x>-1988 && x<-1932 && z>4711 && z<4733)); // plaza
  }
});
