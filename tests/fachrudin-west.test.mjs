import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { readWorld } from '../scripts/compile-sites.mjs';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createFachrudinWest } from '../src/world/landmarks/fachrudin-west.js';

const district=readFileSync(new URL('../src/world/landmarks/tanah-abang-district.js',import.meta.url),'utf8');
const hosts=[...district.matchAll(/addDet\('(w\d+)', west\.(\w+)\)/g)].map(m=>[m[1],m[2]]);
const palette=Object.fromEntries('ivory sand slate stone glass brick dark metal white teal deck timber line soil red orange blue yellow mint green'.split(' ').map(k=>[k,k]));
for(const suffix of ['', '-canonical']) test('Fachrudin and Jati Baru: both banks, twenty owned buildings and connected courts '+suffix,async t=>{
  const world=readWorld(suffix),q=world[0].q;
  const pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const near=([x,z])=>x > -1410 && x < -1100 && z > -360 && z < 25;
  const ctx={Qd:q,pts2,REC:{b:world.filter(r=>r.k==='b'&&pts2(r.r[0]).some(near))},
    WORLD_ANCHORS:{},state:{EXTRA_TREES:[]},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=createRoadCorridorIndex(world.filter(r=>r.k==='r'&&!r.underpass&&!r.y&&pts2(r.p).some(near))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))})));
  const water=world.filter(r=>r.k==='w'&&pts2(r.p).some(near)).flatMap(r=>{
    const p=pts2(r.p);
    return p.slice(1).map(([x,z],i)=>{
      const [a,b]=p[i],dx=x-a,dz=z-b;
      return (u,v)=>{
        const l=Math.max(0,Math.min(1,((u-a)*dx+(v-b)*dz)/(dx*dx+dz*dz||1)));
        return Math.hypot(u-a-l*dx,v-b-l*dz)-r.w/2;
      };
    });
  });
  const gaps={}, shrubs=[], maxY={}, surfaces=[], walls=[], checked=new Set();
  const names=new Set(hosts.map(([fid])=>fid));
  const neighbours=ctx.REC.b.filter(b=>!names.has(b.id)).map(b=>pts2(b.r[0]));
  ctx.FT=Object.fromEntries(hosts.map(([id])=>[id,{}]));
  function free(x,z){
    return !walls.some(fn=>fn(x,z)) && !neighbours.some(r=>pointInRing(x,z,r));
  }
  // Use emitted triangles, not a rotated slab's world-aligned bounding box.
  // All four wheel corners must be on paving and outside actual plinths.
  function recordTop(g,height,dest){
    const p=g.attributes.position, index=g.index;
    const vertex=i=>{const k=index?index.getX(i):i;return [p.getX(k),p.getY(k),p.getZ(k)];};
    for(let i=0;i<(index?.count??p.count);i+=3){
      const points=[vertex(i),vertex(i+1),vertex(i+2)];
      if(points.some(([,y])=>Math.abs(y-height)>.001)) continue;
      dest.push((u,v)=>{
        const turns=points.map(([x,,z],i)=>{
          const [a,,b]=points[(i+1)%3];
          return (a-x)*(v-z)-(b-z)*(u-x);
        });
        return turns.every(v=>v>=-.001)||turns.every(v=>v<=.001);
      });
    }
  }
  let active,triangles=0;
  function clearance(id,x,z){
    const key=id+' '+x+' '+z;
    if(checked.has(key))return;
    checked.add(key);
    const ds=[roads.minGroundEdgeClearance(x,z,{maxDist:80,driveOnly:true}),Math.min(...water.map(fn=>fn(x,z)))];
    ds.forEach((d,i)=>{
      const k=id+(i?' water':' road');
      if(!gaps[k]||gaps[k][0]>d)gaps[k]=[d,x,z];
    });
  }
  ctx.streetStreamer={enqueueShrubs:(_,rows)=>shrubs.push(...rows)};
  ctx.LMK={put(mat,geo,fid){
    assert.ok(mat&&geo.attributes.position);
    assert.equal(fid,active);
    const p=geo.attributes.position;
    geo.computeBoundingBox();
    const h=geo.boundingBox.max.y;
    maxY[fid]=Math.max(maxY[fid]||0,h);
    triangles+=(geo.index?.count||p.count)/3;
    if(geo.boundingBox.min.y<-.1) recordTop(geo,h,h>.3?walls:surfaces);
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),z=p.getZ(j),y=p.getY(j);
      assert.ok(Number.isFinite(x+z+y));
      clearance(fid,x,z);
    }
  }};
  const kit=createFachrudinWest(ctx,palette);
  assert.equal(hosts.length,20);
  assert.equal(Object.keys(kit).length,20);
  assert.equal(new Set(hosts.map(h=>h[0])).size,20);
  for(const [fid,fn] of hosts){
    active=fid;
    const r=ctx.REC.b.find(b=>b.id===fid);
    assert.ok(r,fid);
    kit[fn]({r,fid,ring:pts2(r.r[0])});
    assert.ok(maxY[fid]>6,fid);
    assert.ok(Math.abs(ctx.FT[fid].top-maxY[fid])<.065,'picking top '+[fid,ctx.FT[fid].top,maxY[fid]]);
  }
  assert.ok(maxY.w491544393>32 && maxY.w491544385<8 && maxY.w491571549<15 && maxY.w313773340<9);
  for(const [x,z] of ctx.state.EXTRA_TREES) { clearance('tree',x,z); assert.ok(free(x,z),'tree/building '+[x,z]); }
  for(const [x,,z] of shrubs) { clearance('shrub',x,z); assert.ok(free(x,z),'shrub/building '+[x,z]); }
  for(const {x,y,z,yaw,kind} of ctx.WORLD_ANCHORS.parkedVehicles){
    assert.equal(y,.19);
    for(const i of [-1,1]) for(const j of [-1,1]){
      const dx=i*(kind==='car'?2.22:1.03),dz=j*(kind==='car' ? .94 : .4);
      const u=x+dx*Math.cos(yaw)+dz*Math.sin(yaw),v=z-dx*Math.sin(yaw)+dz*Math.cos(yaw);
      clearance('vehicle',u,v);
      assert.ok(free(u,v),'vehicle/building '+[u,v]);
      assert.ok(surfaces.some(inside=>inside(u,v)),'unsupported tyre '+[u,v]);
    }
  }
  assert.ok(shrubs.length>60 && ctx.state.EXTRA_TREES.length>14 && ctx.WORLD_ANCHORS.parkedVehicles.length>20);
  const intrusions=Object.entries(gaps).filter(([,g])=>g[0]<0);
  t.diagnostic(JSON.stringify({triangles,shrubs:shrubs.length,trees:ctx.state.EXTRA_TREES.length,parked:ctx.WORLD_ANCHORS.parkedVehicles.length,intrusions}));
  assert.equal(intrusions.length,0);
});
