import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { axisSlots, buildPcpWestCanopy, PCP_ARRIVAL_BEDS } from '../src/world/landmarks/scbd-pcp-arrival.js';

test('PCP cross sections respect a notched footprint',()=>{
  const ring=[[0,0],[7,0],[7,6],[4,6],[4,4],[1,4],[1,6],[0,6]];
  assert.deepEqual(axisSlots(ring,5),[[0,1],[4,7]]);
  assert.deepEqual(axisSlots(ring,2),[[0,7]]);
});

for(const suffix of ['','-canonical']) test('PCP louver and street-level clearance '+(suffix||'core'),async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const points=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(p=>p.k==='r'&&!p.y&&points(p.p).some(([x,z])=>x>-2200&&x<-2020&&z>4810&&z<4970))
    .map(r=>({r,pl:new ctx.PL(points(r.p)),y0:.3}));
  ctx.roadIntel=createRoadCorridorIndex(roads);
  const shell=data.find(r=>r.id==='w943484447');
  const towers=['w1244589742','w498714773'].map(id=>points(data.find(r=>r.id===id).r[0]));
  const ring=ctx.orient([points(shell.r[0])])[0];
  const plants=[]; let blades=0, low=0, tris=0;
  ctx.LMK={put(m,g,id){
    assert.equal(id,31);
    g.computeBoundingBox();
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    if(g.boundingBox.min.y>7 && g.boundingBox.min.y<8.5) blades++;
    tris+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i), x=p.getX(i), z=p.getZ(i);
      if(y>7) {
        assert.ok(!towers.some(t=>pointInRing(x,z,t)),[x,z].join(','));
      } else {
        low++;
        assert.ok(ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:12})>.5);
        assert.ok(!towers.some(t=>pointInRing(x,z,t)));
      }
    }
    g.dispose();
  }};
  ctx.streetStreamer={enqueueShrubs:(id,slots)=>{
    assert.equal(id,'pcp-west-arrival');
    plants.push(...slots);
  }};
  buildPcpWestCanopy(ctx,{fid:31,ring});
  assert.ok(blades>65 && tris<2000,{blades,tris});
  assert.ok(low>30 && plants.length>9,{low,plants:plants.length});
  for(const [x,y,z] of plants) {
    assert.equal(y,.49);
    assert.ok(PCP_ARRIVAL_BEDS.some(b=>pointInRing(x,z,b)));
  }
});
