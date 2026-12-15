import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildSenopatiKano } from '../src/world/landmarks/senopati-kano.js';
import { SENOPATI_KANO_CURATION } from '../src/world/landmarks/senopati-kano-plan.js';
import { buildBraudFronts } from '../src/world/landmarks/senopati-braud.js';

const fronts=[['w498714777','kopitiam'],['w318794662','bakery'],['w318794661','bend']];
const palette=Object.fromEntries('cream white glass stone iron metal teak navy tile paver slate soil dark wood concrete steel sand green tactile'
  .split(' ').map(v=>[v,v]));
const load=file=>JSON.parse(gunzipSync(readFileSync(new URL('../public/'+file+'.json.gz',import.meta.url))));
const kano='w498714776', bend='w318794661';
test('No 32 stays a distinct, evidence-backed counter next to No 34',()=>{
  assert.equal(load('data/overture-enrichment').byId[kano].n.toUpperCase(),'KOPI KANO');
  assert.deepEqual(Object.keys(SENOPATI_KANO_CURATION),[kano]);
  assert.ok(SENOPATI_KANO_CURATION[kano].own);
  assert.match(SENOPATI_KANO_CURATION[kano].n,/KANO/);
});

for(const atlas of ['world','world-canonical']) test('Senopati: four forecourts and protected approaches '+atlas,async t=>{
  const data=load('compiled/'+atlas), q=data[0].q;
  const xy=p=>Array.from({length:p.length/2},(_,i)=>[q*p[2*i],q*p[2*i+1]]);
  const near=p=>p.some((x,i)=>!(i%2)&&Math.abs(x*q+2255)<104&&Math.abs(p[i+1]*q-5202)<107);
  const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const ctx={REC:{b:[]},state:{},patch:m=>m,WORLD_ANCHORS:{}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const hosts=new Map(data.filter(o=>o.k==='b'&&near(o.r[0])).map(o=>[o.id,ctx.orient(o.r.map(xy))[0]]));
  const roads=data.filter(r=>r.k==='r'&&near(r.p));
  const f=ctx.LK.frame(-2255.25,5202.5,Math.atan2(6,15));
  for(const lite of [false,true]){
    const emitted=[],plants=[],plans=[],owners=[],roles=new Set();
    ctx.WORLD_ANCHORS={};
    ctx.roadIntel=createRoadCorridorIndex(roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),lite))})));
    ctx.onGunawarmanContext=p=>plans.push(p);
    ctx.streetStreamer={enqueueShrubs:(key,rows)=>plants.push(...rows)};
    let triangles=0,minRoad=Infinity;
    ctx.addDet=(id,fn)=>{
      assert.ok(hosts.has(id)&&!owners.includes(id));
      owners.push(id);
      fn({fid:owners.length-1,ring:hosts.get(id),id});
    };
    ctx.LMK={put:(mat,g,fid,{owner,role})=>{
      assert.ok(mat&&owner===owners[fid]);
      const pos=g.attributes.position;
      triangles+=(g.index?.count??pos.count)/3;
      assert.ok(pos.array.every(Number.isFinite));
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i);
        minRoad=Math.min(minRoad,ctx.roadIntel.minGroundEdgeClearance(x,z,{maxDist:42,driveOnly:false}));
        if(owner===kano) for(const [id,ring] of hosts)
          if(id!==owner)assert.ok(!pointInRing(x,z,ring),'KANO over '+id);
        if(role==='letters'){
          assert.equal(owner,kano);
          assert.ok(pos.getY(i)>3.15&&pos.getY(i)<3.57,'KANO stays on the canopy');
        }
      }
      roles.add(role);
      const mesh=new THREE.Mesh(g,material);
      mesh.userData={owner,role};
      emitted.push(mesh);
    }};
    buildSenopatiKano(ctx,palette);
    buildBraudFronts(ctx,fronts,palette);
    const ray=new THREE.Raycaster();
    const cast=(from,dir)=>{
      ray.set(new THREE.Vector3(...from),new THREE.Vector3(...dir));
      return ray.intersectObjects(emitted)[0];
    };
    for(const {x,z,y} of ctx.WORLD_ANCHORS.parkedVehicles) {
      const g=cast([x,1,z],[0,-1,0]);
      assert.ok(g&&Math.abs(g.point.y-y)<.01,'vehicle anchor must be on paving');
    }
    for(const [u,v,h] of [[-27.9,-24.08,.46],[-21.9,-24.07,.56],[-14,-24.1,.46],[-5.37,-24.1,.56],[20.5,-22.21,.46],[24.65,-21.53,.56]]){
      const g=cast(f.P3(u,v,1.28),[0,-1,0]);
      assert.ok(g&&Math.abs(g.point.y-h)<.02,'street contact at '+[u,v]+' y='+g?.point.y);
    }
    const facade=ctx.LK.edges(hosts.get(bend)).find(e=>e.n[1]<-.85&&e.l>13);
    for(const side of [-.68,0,.68]){
      const hit=cast(facade.fr.P3(facade.l/2+side,-9,1.75),[-facade.n[0],0,-facade.n[1]]);
      assert.ok(hit?.distance>10.15 && hit.distance<10.4,'column obstructing bend door '+side+': '+hit?.distance);
    }
    for(const [u,v1,v2] of [[-21.94,-23.98,-13.63],[-13.93,-24,-13.96],[-5.37,-23.9,-4.49],[24.68,-21.35,-12.95]]) {
      for(let v=v1;v<v2;v+=.3) {
        const g=cast(f.P3(u,v,1.93),[0,-1,0]);
        assert.ok(g&&g.point.y>=.455&&g.point.y<=.75,'unsupported or blocked walk at '+[u,v]+' '+g?.point.y);
      }
    }
    for(const [x,,z] of plants)for(const [id,ring] of hosts)assert.ok(!pointInRing(x,z,ring),'plant inside '+id);
    t.diagnostic(JSON.stringify({lite,triangles,minRoad,plants:plants.length,context:plans.map(p=>[p.id,p.items.length,p.rejected])}));
    assert.equal(owners.length,4);
    assert.ok(minRoad>1.8&&triangles<8100);
    assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.length,5);
    assert.ok(plants.length>90);
    assert.ok(plans.length===3&&plans.every(p=>p.items.length>0));
    for(const role of ['umbrella','context-menu','context-garden','letters','blade','canopy','terrace','path','bay','stop'])assert.ok(roles.has(role),role);
    for(const obj of emitted)obj.geometry.dispose();
  }
  material.dispose();
});

