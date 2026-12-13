import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { initMath } from '../src/core/math.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
import { westwayRefuge,placeWestwayBed } from '../src/world/vegetation/scbd-westway-refuge.js';

for(const variant of ['world','world-canonical']) test('Gatot Westway tactile refuge: '+variant,t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+variant+'.json.gz',import.meta.url))));
  const decode=p=>Array.from({length:p.length/2},(_,i)=>[data[0].q*p[2*i],data[0].q*p[2*i+1]]);
  const rs=data.filter(r=>r.k==='r' && !r.y && decode(r.p).some(([x,z])=>x>-1530&&x<-1290&&z>4280&&z<4550));
  const raw=createRoadCorridorIndex(rs.map(r=>({...r,pts:decode(r.p)})));
  const roads=createRoadCorridorIndex(rs.map(r=>({...r,pts:filletGroundRoad(r,decode(r.p),false)})));
  const patch=westwayRefuge(roads);
  const ctx={roadIntel:roads};
  initMath(ctx);
  // Existing main-road scatter starts at 8 m. One proposal is <0.13 m
  // from the axis, right in the tactile path, the other is on the edge.
  for(const [id,limit] of [['w652553883',2.9],['w652553884',.15]]){
    const r=roads.getRoad(id);
    const [a,b,tx,tz]=new ctx.PL(r.pts).at(8);
    const x=a-tz*(r.hw+4.2),z=b+tx*(r.hw+4.2);
    assert.ok(Math.abs((z-4406)*10.5-(x+1411.5)*15.5)/Math.hypot(10.5,15.5)<limit);
    assert.ok(patch.clearOfTrees(x,z));
  }
  assert.equal(patch.blocksFurniture(...patch.at(9.2,0.6)),true,'protocol pot intrudes into the crossing');
  assert.equal(patch.blocksFurniture(...patch.at(9.2,4.3)),false,'keep planting in the verified bed');
  assert.ok(!patch.clearOfTrees(...patch.at(9.2,21)));
  const intake=createLateShrubIntake({cells:[],cfgs:[{key:'shrub'},{key:'shrubGrass'}],cellSize:280});
  const opts={driveOnly:false,maxDist:10};
  let min=Infinity,foot=Infinity;
  ctx.streetStreamer={enqueueShrubs(key,rows){
    for(const [x,,z,,r,h] of rows){
      assert.ok(patch.clearOfTrees(x,z));
      const v=((z-4406)*10.5-(x+1411.5)*15.5)/Math.hypot(10.5,15.5);
      foot=Math.min(foot,v-r);
      min=Math.min(min,roads.minGroundEdgeClearance(x,z,opts)-r,raw.minGroundEdgeClearance(x,z,opts)-r);
      assert.ok(h<.55);
    }
    return intake.enqueue(key,rows);
  }};
  const accepted=placeWestwayBed(ctx);
  t.diagnostic(JSON.stringify({accepted,min,foot}));
  assert.ok(accepted>=24 && accepted<=29);
  assert.ok(min>2.08 && foot>4.2);
  assert.equal(placeWestwayBed(ctx),0);
  assert.equal(placeWestwayBed({}),0);
});
