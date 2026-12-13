import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initSuryopranotoSouth } from '../src/world/landmarks/suryopranoto-south.js';
import { SURYOPRANOTO_CURATION as claims } from '../src/world/landmarks/suryopranoto-plan.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

for (const suffix of ['', '-canonical']) test('Suryopranoto south: shops, campus, service lanes '+suffix, async()=>{
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  for(const k of ['matCoolGrey','matAndesite','matSolar']) ctx[k]=k;
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=p=>p.some(([x,z])=>x>-1120&&x<-800&&z>-1620&&z<-1390);
  const roads=data.filter(r=>r.k==='r' && !r.y && near(decode(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const corridor=createRoadCorridorIndex(roads);
  const bldgs=new Map(data.filter(r=>r.k==='b'&&near(decode(r.r[0]))).map(r=>[r.id,decode(r.r[0])]));
  const seen=new Set();
  let triangles=0;
  ctx.LMK={};
  ctx.addDet=(id,build)=>{
    assert.ok(!seen.has(id) && claims[id],id);
    seen.add(id);
    const ring=ctx.orient([bldgs.get(id)])[0];
    const others=[...bldgs].filter(([s])=>s!==id).map(([,r])=>r);
    let top=0,capCount=0,lowClearance=Infinity;
    const upperSides=new Set();
    ctx.LMK.put=(m,g,fid)=>{
      assert.equal(fid,id);
      assert.ok(m);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      g.computeBoundingBox();
      const {min,max}=g.boundingBox;
      if(min.y>=claims[id].h-0.89 && max.x-min.x>6 && max.z-min.z>6) capCount++;
      if(min.y>4 && max.y<claims[id].h-1) {
        const x=(max.x+min.x)/2, z=(max.z+min.z)/2;
        const score=e=>(x-e.a[0])*e.n[0]+(z-e.a[1])*e.n[1];
        const edge=ctx.LK.edges(ring).sort((a,b)=>score(b)-score(a))[0];
        upperSides.add(ring.indexOf(edge.a));
      }
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i), z=p.getZ(i);
        assert.ok(pointInRing(x,z,ring),'off parcel '+id+' '+[x,z]);
        assert.ok(!others.some(o=>pointInRing(x,z,o)),'neighbor '+id+' '+[x,z]);
        lowClearance=Math.min(lowClearance,corridor.minGroundEdgeClearance(x,z,{maxDist:5}));
        top=Math.max(top,p.getY(i));
      }
      g.dispose();
    };
    build({fid:id,ring});
    assert.ok(lowClearance>0.03,'asphalt '+id+' '+lowClearance);
    assert.ok(Math.abs(top-claims[id].h)<0.04,id+' '+top);
    assert.equal(upperSides.size,ring.length);
    assert.ok(capCount>=9,id);
  };
  initSuryopranotoSouth(ctx);
  assert.deepEqual(seen,new Set(['w493644186','w493644145','w493644141']));
  assert.ok(triangles<29000,triangles);
});
