import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initSuryopranotoYards, initGambirClinicCourt } from '../src/world/landmarks/suryopranoto-yards.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { effectiveCrownRadius, resolveTreeSpeciesIndex, computeTreeInstanceScale } from '../src/world/vegetation/tree-clearance.js';

for (const suffix of ['', '-canonical']) test('Tanah Abang I: clinic gate and commercial courts '+(suffix||'default'),async()=>{
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,
    state:{},WORLD_ANCHORS:{},BID:new Map(),spbuYel:'yellow',matCoolGrey:'silver'};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  // No orphan site geometry outside the loaded OSM region.
  initGambirClinicCourt(ctx);
  initSuryopranotoYards(ctx);
  assert.equal(ctx.WORLD_ANCHORS.parkedVehicles,undefined);
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=raw[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-1110&&x<-805&&z>-1630&&z<-1370);
  const roads=raw.filter(r=>r.k==='r'&&!r.y&&near(decode(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const all=createRoadCorridorIndex(roads), streets=createRoadCorridorIndex(roads.filter(({r})=>r.c!=='service'));
  const walls=raw.filter(r=>r.k==='b'&&near(decode(r.r[0]))).map(r=>[r.id,decode(r.r[0])]);
  ctx.BID=new Map(walls);
  let glyphs=0, kerbs=0, tris=0, clinic=true;
  const plants=[], points=[], shrubs=[];
  const toClinic=(x,z)=>[(3*(x+910.5)+z+1429)/Math.sqrt(10),((x+910.5)-3*(z+1429))/Math.sqrt(10)];
  const gate=(x,z)=>{const [u,d]=toClinic(x,z);return Math.abs(u)<2.795&&d>0&&d<12.95;};
  ctx.streetStreamer={enqueueShrubs(key,arr){assert.equal(key,clinic?'gambir-clinic-yard':'suryopranoto-yards');shrubs.push(...arr);}};
  ctx.LMK={put(m,g,fid){
    assert.ok(m && fid===-1);
    const p=g.attributes.position;
    assert.ok(p.count && p.array.every(Number.isFinite));
    tris+=(g.index?.count??p.count)/3;
    if(m==='silver') glyphs++;
    if(m==='yellow') kerbs++;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.ok(!clinic||y<0.39||!gate(x,z),'gate obstruction '+[x,y,z]);
      points.push([x,z,clinic]);
    }
    // Sample long exposed edges as well as corners through curved carriageways.
    if(g.type==='ExtrudeGeometry' && m!=='silver') {
      const ring=g.parameters.shapes.getPoints();
      ring.forEach(({x,y},i)=>{
        const b=ring[(i+1)%ring.length];
        const steps=Math.ceil(Math.hypot(x-b.x,y-b.y)*2);
        for(let j=1;j<steps;j++) points.push([x+(b.x-x)*j/steps,-y-(b.y-y)*j/steps,clinic]);
      });
    }
    g.dispose();
  }};
  initGambirClinicCourt(ctx);
  assert.equal(glyphs,15);
  assert.equal(kerbs,8);
  assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.length,4);
  assert.ok(points.some(([x,z])=>Math.abs(toClinic(x,z)[1]-12.55)<0.01));
  clinic=false;
  initSuryopranotoYards(ctx);
  assert.ok(tris<4500,'excessive geometry '+tris);
  assert.ok(ctx.CUSTOM_STERILE_RECTS.length>=10);
  const cars=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.ok(cars.filter(c=>c.kind==='car').length>=17 && cars.filter(c=>c.kind==='moto').length>=15);
  assert.ok(shrubs.length>=70 && shrubs.every(s=>s[10]==='shrubPucuk'||s[10]==='shrubBloom'));
  assert.ok(ctx.state.EXTRA_TREES.length>=15);
  for(const [x,z,sp,sc,,,h] of ctx.state.EXTRA_TREES) {
    assert.ok(h<1 && h>0.3);
    const cr=effectiveCrownRadius(resolveTreeSpeciesIndex(sp),computeTreeInstanceScale(0,ctx.hj?.(x,z),sc));
    for(const [id,r] of walls) assert.ok(distToRingBoundary(x,z,r)>=cr+0.42,'crown '+[x,z,sp,id]);
    plants.push([x,z]);
  }
  for(const [x,,z] of shrubs) plants.push([x,z]);
  for (const [x,z] of plants) {
    assert.ok(!gate(x,z));
    points.push([x,z,toClinic(x,z)[1]<14]);
  }
  for (const {x,z,yaw,kind} of cars){
    const f=ctx.LK.frame(x,z,-yaw), length=kind==='moto'?1.09:2.58, width=kind==='moto'?0.49:1.19;
    for(const u of [-length,length]) for(const d of [-width,width]) {
      const [px,pz]=f.P(u,d);
      assert.ok(!gate(px,pz));
      points.push([px,pz,toClinic(px,pz)[1]<14]);
    }
    assert.ok(plants.every(([a,b])=>Math.abs((a-x)*f.u[0]+(b-z)*f.u[1])>length+0.4 ||
      Math.abs((a-x)*f.v[0]+(b-z)*f.v[1])>width+0.4),'vehicle vs planting '+[x,z]);
  }
  const unique=[...new Map(points.map(p=>[p.join(','),p])).values()];
  for(const [x,z,c] of unique){
    for(const [id,r] of walls) assert.ok(!pointInRing(x,z,r),'building '+[x,z,id]);
    const edge=all.minGroundEdgeClearance(x,z,{maxDist:8});
    const front=streets.minGroundEdgeClearance(x,z,{maxDist:8});
    assert.ok(edge>=0.39,'service '+[edge,x,z]);
    assert.ok(front>=(c?1.395:1.91),'public walk '+[front,x,z]);
  }
});
