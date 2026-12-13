import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { grandLuckyPlan, buildGrandLuckyApproach } from '../src/world/landmarks/scbd-grandlucky.js';

for(const name of ['world','world-canonical'])test(name+' GrandLucky frontage, door aisle and adjacent roads',async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+name+'.json.gz',import.meta.url))));
  const q=data[0].q, decode=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const ctx={REC:{b:[]},patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const ring=id=>ctx.orient(data.find(r=>r.id===id).r.map(decode))[0];
  const source=ring('w122159954'),court=ring('w457851944');
  const roads=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-2600&&x<-2200&&z>4600&&z<5000))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const clear=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:20});
  const plan=grandLuckyPlan(ctx.LK,source);
  for(const p of [plan,grandLuckyPlan(ctx.LK,source.toReversed())]){
    assert.ok(pointInRing(...p.front.P(0,3.95),court));
    assert.ok(!pointInRing(...p.front.P(0,3.95),source));
    assert.ok(!pointInRing(...p.rear.P(0,3.95),court));
    assert.ok(p.front.v[0]<-.9&&p.rear.v[1]<-.8&&p.street.v[0]>.75);
    for(const {a,b} of ctx.LK.edges(p.ring,.1)){
      for(let j=0;j<=64;j++)assert.ok(clear(...a.map((x,i)=>x+(b[i]-x)*j/64))>.85);
    }
  }
  const signs=[];
  let triangles=0;
  const f=plan.front;
  ctx.LMK={put(m,g,id){
    assert.equal(id,12); assert.ok(m);
    const p=g.attributes.position;
    triangles+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      assert.ok(Number.isFinite(x+y+z));
      if(y<3.65)assert.ok(clear(x,z)>.20);
      const u=(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1],v=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
      assert.ok(!(Math.abs(u)<1.42&&v>1.1&&v<4&&y>.28&&y<3.3),'blocked entrance');
    }
    g.dispose();
  }};
  buildGrandLuckyApproach(ctx,plan,12,{metal:1,trim:2,glass:3,silver:4,base:5,light:6,red:7},side=>signs.push(side));
  assert.deepEqual(signs,[plan.street,plan.front]);
  assert.ok(triangles>500&&triangles<3000);
});
