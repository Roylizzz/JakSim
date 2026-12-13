import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { northGateKit } from '../src/world/landmarks/scbd-north-gate.js';
import { scbdPlantingScope } from '../src/world/landmarks/scbd-planting-batch.js';
import { exchangeCourts, pacificLink } from '../src/world/landmarks/scbd-sudirman-arrival.js';

for(const suffix of ['','-canonical']) test('Sudirman: BEI from MRT, private turn and covered footway '+(suffix||'default'),async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, decode=p=>Array.from({length:p.length/2},(_,i)=>[q*p[2*i],q*p[2*i+1]]);
  const near=([x,z])=>x>-2225&&x<-1850&&z>4200&&z<4505;
  const ctx={REC:{b:[]},state:{},patch:m=>m,WORLD_ANCHORS:{}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(near))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const wall=decode(data.find(r=>r.id==='w228375370').r[0]);
  const mat=Object.fromEntries('pale stone metal trim glass gloss graphite bronze clear charcoal warm white aqua lawn dark'.split(' ').map(s=>[s,s]));
  const ray=new THREE.Raycaster(), meshes=[], shrubs=[], calls=[];
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  let lane=Infinity, walk=Infinity, count=0, phase='host', hit;
  ctx.streetStreamer={enqueueShrubs:(k,rows)=>{calls.push(k);shrubs.push(...rows);}};
  ctx.LMK.put=(m,g,fid)=>{
    assert.ok(m && fid===(phase==='path'?3:2));
    const p=g.attributes.position;
    assert.ok(p.count && p.array.every(Number.isFinite));
    meshes.push(new THREE.Mesh(g,material));
    if(phase==='host') return;
    count+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const d=intel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:14});
      if(d<lane){lane=d;hit=[x,z,m];}
      if(phase==='court'){
        assert.ok(!pointInRing(x,z,wall),'slab in IDX '+[x,y,z,m]);
        if(y>.33) walk=Math.min(walk,intel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:14}));
      }
    }
  };
  const batch=scbdPlantingScope(ctx,'north');
  const front=northGateKit(batch.ctx,mat,()=>{},()=>{}).exchange(2);
  const oldCount=meshes.length;
  phase='court';
  exchangeCourts(batch.ctx,2,front,mat);
  phase='path';
  pacificLink(ctx,3,mat);
  batch.flush();
  assert.equal(calls.length,1);
  assert.ok(shrubs.length>100 && shrubs.length<230);
  assert.equal(ctx.state.EXTRA_TREES.filter(t=>t[2]==='palem').length,2);
  for(const [x,y,z] of [...shrubs,...ctx.state.EXTRA_TREES.map(t=>[t[0],t[6],t[1]])]) {
    ray.set(new THREE.Vector3(x,y+.04,z),new THREE.Vector3(0,-1,0));
    const cap=ray.intersectObjects(meshes,false)[0]?.point.y;
    assert.ok(Math.abs(cap-y)<.002,'unsupported planting '+[x,z,cap,y]);
    assert.ok(!pointInRing(x,z,wall));
    assert.ok(intel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:10})>1);
  }
  t.diagnostic(JSON.stringify({lane,walk,count,hit,shrubs:shrubs.length}));
  assert.ok(lane>.005 && lane<.035 && walk>.45,'paving in drive '+[lane,walk,hit]);
  assert.ok(count>320 && count<2400);
  const down=new THREE.Vector3(0,-1,0), up=new THREE.Vector3(0,1,0);
  function first(f,u,v,y,direction=down) {
    ray.set(new THREE.Vector3(...f.P3(u,v,y)),direction);
    return ray.intersectObjects(meshes,false)[0]?.point.y;
  }
  // Connect the main pavement only at the two open bypasses, not through
  // the mapped C headhouse or its elevator; the central door is behind C.
  function check(f,u,v) {
    const floor=first(f,u,v,1.96);
    assert.ok(floor>.19 && floor<.34,'missing threshold '+[u,v,floor]);
    assert.ok((first(f,u,v,.4,up)??Infinity)>2.55,'blocked approach '+[u,v]);
  }
  for(const u of [-23.25,18.95]) for(const s of [-1.3,0,1.3]) {
    for(let v=u<0?-21.4:-20.28;v<-9;v+=.3) check(front,u+s,v);
  }
  for(let u=-24.65;u<20.4;u+=.25) for(const v of [-11.5,-9,-7.7]) check(front,u,v);
  for(let v=-10;v<-4.3;v+=.23) for(const s of [-1.7,0,1.7]) check(front,s,v);
  const east=ctx.LK.frame(-2056.25,4437,Math.atan2(46,-21.5));
  for(let v=-7.03;v<-.68;v+=.19) for(const s of [-1.72,0,1.72]) check(east,s,v);
  // Cross-check against the actual two station spurs, exit and lift.
  for(const [id,length] of [['w1263520678',12.5],['w1263520677',3.1]]){
    const [a,b]=decode(data.find(r=>r.id===id).p).slice(-2);
    const mouth=ctx.LK.frame(...b,Math.atan2(b[1]-a[1],b[0]-a[0]));
    for(let i=-8;i<=length;i+=.3) for(const s of [-2.1,0,2.1]) {
      ray.set(new THREE.Vector3(...mouth.P3(i,s,1.96)),down);
      assert.equal(ray.intersectObjects(meshes.slice(oldCount),false).length,0,'over station '+[id,i,s]);
    }
  }
  const line=decode(data.find(r=>r.id==='w1244589750').p);
  const [[x,z],[a,b]]=line, span=Math.hypot(a-x,b-z);
  const f=ctx.LK.frame(x,z,Math.atan2(b-z,a-x));
  for(let i=.04;i<span;i+=.18) for(const s of [-.96,0,.96]) {
    const base=.26277+(-3.2-.26277)*i/span;
    const y=first(f,i,s,base+.1,up);
    assert.ok(y-base>2.6 && y<3.5,'canopy clearance '+[i,s,y]);
  }
  // No roof across the uncovered approach or onward tunnel.
  for(const i of [-15,-1,span+.3,span+3]) assert.equal(first(f,i,0,.36,up),undefined);
  for(const mesh of meshes) mesh.geometry.dispose();
  material.dispose();
});
