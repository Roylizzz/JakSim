import test from 'node:test';
import assert from 'node:assert/strict';
import { readWorld } from '../scripts/compile-sites.mjs';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createGelongBlock, gelongFrame } from '../src/world/landmarks/gelong-baru.js';

const ids = {rearWing:'w156926497',telkom:'w156926468',garuda:'w156926494',offices:'w521466489',carLife:'w521466487'};
const palette = Object.fromEntries(('white cream beige teal glass graphite silver chrome stone paver '+
  'green blue brick soil turquoise red navy glow shadow tile').split(' ').map(k=>[k,k]));

for(const suffix of ['', '-canonical']) test('Gelong Baru: entries, planted avenue, open through aisle '+suffix, async t=>{
  const world=readWorld(suffix), q=world[0].q;
  const pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const near=([x,z])=>x>-3970&&x< -3580&&z> -1090&&z< -765;
  const ctx={Qd:q,pts2,REC:{b:world.filter(r=>r.k==='b'&&pts2(r.r[0]).some(near))},
    WORLD_ANCHORS:{},state:{EXTRA_TREES:[]},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  Object.assign(ctx,{box:ctx.LK.box,cyl:ctx.LK.cyl,ext:ctx.LK.ext});
  const roads=world.filter(r=>r.k==='r'&&!r.underpass&&!r.y&&pts2(r.p).some(near))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))}));
  const idx=createRoadCorridorIndex(roads);
  const gap=(x,z)=>idx.minGroundEdgeClearance(x,z,{maxDist:80,driveOnly:true});
  const shrubs=[],terraces=[],clearance=new Map(),heights={};
  const fr=gelongFrame(ctx);
  // Check actual paved polygons, not just bounding rectangles. A notch in
  // the forecourt must not count as support under a tyre.
  const ext=ctx.ext;
  ctx.ext=(rings,low,high)=>{
    if(low<0&&high>.22&&high<.29) terraces.push([rings[0],high]);
    return ext(rings,low,high);
  };
  const local=(x,z)=>[((x-fr.cx)*fr.u[0]+(z-fr.cz)*fr.u[1]),((x-fr.cx)*fr.v[0]+(z-fr.cz)*fr.v[1])];
  let tris=0,court=0;
  function record(id,x,z,r=0){
    const distance=gap(x,z)-r;
    if((clearance.get(id)?.distance??Infinity)>distance)clearance.set(id,{distance,at:local(x,z)});
  }
  ctx.LMK={put(mat,geo,fid){
    assert.ok(mat&&geo.attributes.position);
    assert.ok(fid===-1||Object.values(ids).includes(fid));
    geo.computeBoundingBox();
    const p=geo.attributes.position;
    const h=geo.boundingBox.max.y;
    tris+=(geo.index?.count??p.count)/3;
    heights[fid]=Math.max(heights[fid]||0,h);
    let u0=Infinity,u1=-Infinity,v1=-Infinity;
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),z=p.getZ(j),y=p.getY(j);
      assert.ok(Number.isFinite(x+z+y));
      const [u,v]=local(x,z);
      if(fid!==-1||h>.59) record(fid===-1?'street':fid,x,z);
      u0=Math.min(u0,u); u1=Math.max(u1,u); v1=Math.max(v1,v);
    }
    if(fid===ids.garuda) assert.ok(u1<3.59||u0>8.29,'Service drive sealed');
    if(fid===-1&&mat==='blue'&&v1<-130) court++;

    geo.dispose();
  }};
  const kit=createGelongBlock(ctx,palette,shrubs);
  for(const [key,fid] of Object.entries(ids)){
    assert.ok(ctx.REC.b.find(b=>b.id===fid));
    kit[key]({fid});
  }
  kit.tennis(); kit.avenue(); kit.motorCourt(); kit.eastFrontage();
  const parked=ctx.WORLD_ANCHORS.parkedVehicles;
  for(const [i,c] of parked.entries()){
    const bike=c.kind==='moto';
    for(const a of [-1,1])for(const b of [-1,1]){
      const dx=a*(bike ? .97 : 2.34), dz=b*(bike ? .39 : .98);
      const x=c.x+Math.cos(c.yaw)*dx+Math.sin(c.yaw)*dz,z=c.z-Math.sin(c.yaw)*dx+Math.cos(c.yaw)*dz;
      record(c.kind,x,z);
      const [u,v]=local(x,z);
      assert.ok(terraces.some(([polygon,level])=>Math.abs(level-c.y)<.01&&ctx.inRing(x,z,polygon)),'Unsupported parking '+[u,v]);
    }
    for(const p of parked.slice(i+1))assert.ok(Math.hypot(p.x-c.x,p.z-c.z)>(bike ? .98 : 2.54));
  }
  for(const [x,z] of ctx.state.EXTRA_TREES){
    record('trunk',x,z,.29);
    for(const c of parked){
      const u=(x-c.x)*Math.cos(c.yaw)-(z-c.z)*Math.sin(c.yaw);
      const v=(x-c.x)*Math.sin(c.yaw)+(z-c.z)*Math.cos(c.yaw);
      const car=c.kind==='car';
      assert.ok(Math.abs(u)>(car ? 2.65 : 1.26)||Math.abs(v)>(car ? 1.28 : .68),'Tree in parked vehicle '+local(x,z));
    }
  }
  for(const [x,,z] of shrubs)record('shrub',x,z,.66);
  assert.equal(court,2);
  assert.ok(heights[ids.garuda]<9.1&&heights[ids.carLife]>22&&heights[ids.telkom]>66);
  assert.ok(parked.filter(c=>c.kind==='moto').length>=50);
  assert.ok(ctx.state.EXTRA_TREES.length>=35&&shrubs.length>=140);
  assert.ok(tris<30000);
  t.diagnostic(JSON.stringify({tris,cars:parked.filter(c=>c.kind==='car').length,bikes:parked.filter(c=>c.kind==='moto').length,trees:ctx.state.EXTRA_TREES.length,beds:shrubs.length,gaps:Object.fromEntries(clearance)}));
  for(const [id,check] of clearance)assert.ok(check.distance>.25,'Lane intrusion '+id+' '+JSON.stringify(check));
});

