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
import { tarakanFrame, tarakanPodium, tarakanArrival, tarakanPassage, tarakanRear, wismaArrival } from '../src/world/landmarks/cideng-access.js';

const main='w492535915',rear='w492507079',office='w493578079';
for (const suffix of ['','-canonical']) test('Tarakan service loop, bridge and Abadi forecourt: '+(suffix||'default'),async t=>{
  const shrubs=[];
  const ctx={REC:{b:[],p:[]},patch:m=>m,state:{},WORLD_ANCHORS:{},BID:new Map(),
    streetStreamer:{enqueueShrubs:(k,rows)=>shrubs.push(...rows)}};
  initMath(ctx); await initLandmarkToolkit(ctx);
  for (const key of ['matWhiteClean','matAndesite','matDarkCharc','matCoolGrey','spbuBlu','spbuYel','woodLM','w1SkyGlass'])
    ctx[key]??=key;
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=raw[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2030&&x<-1690&&z>-1450&&z<-1180);
  const roads=raw.filter(r=>r.k==='r'&&!r.y&&near(decode(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const mainIntel=createRoadCorridorIndex(roads.filter(({r})=>r.c==='primary'));
  const walls=new Map(raw.filter(r=>r.k==='b'&&near(decode(r.r[0]))).map(r=>[r.id,ctx.orient([decode(r.r[0])])[0]]));
  const hits=new Set(), meshes=[];
  let drive=Infinity, triangles=0, worst, car=Infinity, foliage=Infinity, arterial=Infinity;
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const clear=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:10,driveOnly:false});
  const foreign=(x,z,host)=>{
    for(const [id,rg] of walls) if(id!==host && !(id===rear&&host===main) && pointInRing(x,z,rg)) hits.add(host+'->'+id);
  };
  ctx.LMK.put=(mat,g,fid)=>{
    assert.ok(mat&&[main,rear,office].includes(fid));
    const p=g.attributes.position;
    assert.ok(p.count && p.array.every(Number.isFinite));
    triangles+=(g.index?.count??p.count)/3;
    const mesh=new THREE.Mesh(g,material);
    meshes.push(mesh);
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      if(y>=4.52-.001) continue;
      const d=clear(x,z);
      arterial=Math.min(arterial,mainIntel.minGroundEdgeClearance(x,z,{maxDist:10}));
      if(d<drive) { drive=d; worst=[fid,x,z,y,d]; }
      foreign(x,z,fid);
    }
  };
  const f=tarakanFrame(ctx.LK);
  tarakanPodium(ctx,main,walls.get(main),'tile');
  tarakanArrival(ctx,main,walls.get(main),{glass:'glass',red:'red',sage:'sage'});
  tarakanPassage(ctx,main,walls.get(main),'glass','sage');
  tarakanRear(ctx,rear,walls.get(rear));
  wismaArrival(ctx,office,walls.get(office),16.5);
  for(const v of ctx.WORLD_ANCHORS.parkedVehicles){
    const vf=ctx.LK.frame(v.x,v.z,-v.yaw);
    const [l,w]=v.kind==='moto'?[1.11,.47]:[2.7,1.175];
    for(const u of [-l,0,l]) for(const z of [-w,0,w]){
      const pt=vf.P(u,z);
      car=Math.min(car,clear(...pt));
      foreign(...pt,'parked');
    }
  }
  for(const [x,z] of [...ctx.state.EXTRA_TREES,...shrubs.map(([x,y,z])=>[x,z])]) {
    foliage=Math.min(foliage,clear(x,z));
    foreign(x,z,'plant');
  }
  assert.deepEqual([...hits],[]);
  assert.ok(arterial>=2.1 && drive>.19,JSON.stringify({worst,arterial}));
  assert.ok(triangles<9000 && triangles>3000);
  assert.ok(car>.58 && foliage>1);
  assert.equal(ctx.state.EXTRA_TREES.filter(t=>t[2]==='palem').length,6);
  assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.filter(v=>v.kind==='ambulance').length,2);

  // Reproduce the old overlap on the same roads. Full dimensions from
  // sim/traffic.js; both of the old fixed signs were inside carriageways.
  const original=[15.5,20.3,25.1].map(u=>{
    const vf=ctx.LK.frame(...f.P(u,-29.5),f.a-Math.PI/2);
    return Math.min(...[-2.7,0,2.7].flatMap(o=>[-1.175,0,1.175].map(v=>clear(...vf.P(o,v)))));
  });
  assert.ok(original.every(d=>d<-.8));
  assert.ok(clear(-1847,-1377)<-1 && clear(-1814,-1380)<-2);

  const ray=new THREE.Raycaster();
  function ceiling(x,z){
    ray.set(new THREE.Vector3(x,.345,z),new THREE.Vector3(0,1,0));
    return ray.intersectObjects(meshes,false)[0]?.point.y ?? Infinity;
  }
  const lane=ctx.LK.frame(-1940.5,-1325.5,Math.atan2(-12.5,77));
  for(const s of [-1.4,0,1.4]) for(let u=.5;u<=77.5;u+=.5) {
    const h=ceiling(...lane.P(u,s));
    assert.ok(h>=4.50 && h<4.9,'covered through lane '+[u,s,h]);
  }
  for(const s of [-1.35,0,1.35]) for(let u=8.4;u<=13.9;u+=.55){
    const h=ceiling(...f.P(u,47.8+s));
    assert.ok(h>=6.6 && h<7.2,'bridge underpass '+[u,s,h]);
  }
  // Every corner of both ends is inside its own host, not a bridge
  // floating half a metre off the oblique south wall.
  for(const u of [7.78,14.4]) {
    assert.ok(pointInRing(...f.P(u,20.95),walls.get(main)));
    assert.ok(pointInRing(...f.P(u,66.35),walls.get(rear)));
  }
  for(const [u,v0,v1] of [[-10,-28.55,-24.3],[21,-27.52,-22.8]]) {
    for(let v=v0;v<v1;v+=.28) for(const s of [-1.42,0,1.42]) {
      assert.ok(ceiling(...f.P(u+s,v))>4.5,'blocked entry '+[u,v,s]);
      ray.set(new THREE.Vector3(...f.P3(u+s,v,1.9)),new THREE.Vector3(0,-1,0));
      const y=ray.intersectObjects(meshes,false)[0]?.point.y;
      assert.ok(y>.1 && y<.26,'discontinuous ramp '+[u,v,y]);
    }
  }
  t.diagnostic(JSON.stringify({drive,arterial,original,car,foliage,triangles}));
  for(const mesh of meshes) mesh.geometry.dispose();
  material.dispose();
});
