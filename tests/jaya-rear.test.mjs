import test from 'node:test';
import assert from 'node:assert/strict';
import { readWorld } from '../scripts/compile-sites.mjs';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { thamrinVerge } from '../src/world/streetscape/thamrin-verge.js';
import { buildJayaRear, jayaAnnex } from '../src/world/landmarks/jaya-rear.js';
import { THAMRIN_CORRIDOR_CURATION as owners } from '../src/world/landmarks/thamrin-corridor.js';

for (const suffix of ['', '-canonical']) test('Jaya rear: connected courts, planting, water and lane clearances '+suffix, async t=>{
  const world=readWorld(suffix), q=world[0].q;
  const pts2=p=>Array.from({length:p.length/2},(_,i)=>[q*p[2*i],q*p[2*i+1]]);
  const near=([x,z])=>x> -645 && x< -530 && z>255 && z<380;
  const ctx={Qd:q,pts2,REC:{b:world.filter(r=>r.k==='b'&&pts2(r.r[0]).some(near))},
    WORLD_ANCHORS:{},state:{EXTRA_TREES:[]},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  Object.assign(ctx,{box:ctx.LK.box,cyl:ctx.LK.cyl,ext:ctx.LK.ext});
  ctx.ROADS=world.filter(r=>r.k==='r'&& !r.underpass && !r.y && pts2(r.p).some(near))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))}));
  const idx=createRoadCorridorIndex(ctx.ROADS), verge=thamrinVerge(ctx);
  const conflict=(x,z,r)=>verge.building(x,z,r)||verge.road(x,z,r)||verge.reserved(x,z,r);
  const water=pts2(world.find(r=>r.id==='w28934575').r[0]);
  const palette=Object.fromEntries('stone wall cream granite paver green gold dark metal roof bronze glass'.split(' ').map(k=>[k,k]));
  const shrubs=[],pads=[];
  let tris=0,gap=Infinity;
  ctx.LMK={put(mat,g,fid){
    assert.ok(mat && g.attributes.position);
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    const p=g.attributes.position;
    tris+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      assert.ok(Number.isFinite(x+z+y));
      assert.ok(!ctx.inRing(x,z,water),'Canal intrusion at '+[x,z]);
      if(max.y>.24){
        const clearance=idx.minGroundEdgeClearance(x,z,{maxDist:50,driveOnly:true});
        gap=Math.min(gap,clearance);
        assert.ok(clearance>.09,'Lane obstruction: '+[fid,mat,x,z,clearance]);
        if(fid===-1) assert.ok(!verge.building(x,z,.05),'wall obstruction: '+[x,z]);
      }
    }
    if(fid===-1 && max.y>.24) {
      assert.ok(max.x<=-568.3 || min.x>=-562.7 || max.z<294 || min.z>348,'Blocked drive aisle');
      assert.ok(max.x<=-581 || min.x>=-557 || max.z<311.4 || min.z>313.6,'Blocked pub walk');
    }
    g.dispose();
  }};
  // Track support polygons independently of appearance/texture.
  const ext=ctx.ext;
  ctx.ext=(rings,from,to)=>{
    if(to>=.135 && to<.24) pads.push(rings[0]);
    return ext(rings,from,to);
  };
  buildJayaRear(ctx,palette,shrubs,conflict);
  for(const id of ['w481717463','w481717478','ov_8e7e317b21','ov_905c51f027','ov_42106e0136']) {
    const r=ctx.REC.b.find(x=>x.id===id);
    assert.ok(r && owners[id]?.own,id);
    jayaAnnex(ctx,{ring:pts2(r.r[0]),fid:id,r},palette,owners[id]);
  }
  const supported=(x,z)=>pads.some(r=>ctx.inRing(x,z,r));
  const cars=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.ok(cars.filter(c=>c.kind==='car').length>=15 && cars.filter(c=>c.kind==='moto').length>=15);
  for(const [i,c] of cars.entries()){
    const bike=c.kind==='moto';
    for(const dx of [-1,1]) for(const dz of [-1,1]) {
      const x=c.x+dx*(bike ? .94 : 2.22),z=c.z+dz*(bike ? .36 : .96);
      assert.ok(supported(x,z) && !conflict(x,z,.1),'Unusable bay '+[x,z]);
    }
    for(const b of cars.slice(i+1)) assert.ok(Math.abs(b.x-c.x)>(bike?2:4.7)||Math.abs(b.z-c.z)>(bike ? .95 : 2.3));
  }
  for(const [x,z] of ctx.state.EXTRA_TREES) {
    assert.ok(!conflict(x,z,.73));
    for(const c of cars) assert.ok(Math.abs(c.x-x)>3 || Math.abs(c.z-z)>1.73,'Tree in bay');
  }
  for(const [x,,z] of shrubs) assert.ok(!conflict(x,z,.47),'Plant in lane or wall '+[x,z]);
  for(const [a,b] of [
    [[-575.99,350.5],[-565.5,350.5]],[[-565.5,350.5],[-565.5,292]],
    [[-565.5,292],[-558,292]],[[-558,292],[-558,278.3]],
    [[-585.75,293.6],[-585.75,297]], [[-579.3,308],[-579.3,310.5]],
    [[-574.7,289.6],[-574.7,291.68]], [[-566.4,289.05],[-566.4,291]],
    [[-576.72,335],[-573.9,335]],
    [[-581,312.5],[-557,312.5]],[[-605,303],[-611,303]],[[-605,325],[-611,325]],
  ]) for(let i=0;i<=256;i++){
    const x=a[0]+(b[0]-a[0])*i/256,z=a[1]+(b[1]-a[1])*i/256;
    assert.ok(supported(x,z),'Paving gap at '+[x,z]);
  }
  t.diagnostic(JSON.stringify({tris,gap,trees:ctx.state.EXTRA_TREES.length,shrubs:shrubs.length,vehicles:cars.length}));
  assert.ok(tris<20000 && ctx.state.EXTRA_TREES.length>=22 && shrubs.length>=50);
});
