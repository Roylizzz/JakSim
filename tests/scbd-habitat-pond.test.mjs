import test from 'node:test';
import assert from 'node:assert/strict';
import {pointInRing} from '../src/world/arch/tectonic-kernel.js';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createTerrainEngine,HABITAT_LOT6_DATUM,HABITAT_PAVED_RING} from '../src/world/terrain-engine.js';
import {buildHabitatSkywalk} from '../src/world/landmarks/scbd-habitat-edge.js';

test('Lot 6: open water, flanking decks and two dry ways into the stepped viewing apron',async t=>{
  const ctx={REC:{b:[],a:[]},state:{},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const fid='w1244186471', meshes=[];
  const materials=Object.fromEntries(['water','iron','timber','cream','stone','soil']
    .map(name=>[name,new THREE.MeshBasicMaterial({name})]));
  let triangles=0;
  ctx.LMK={put(m,g,id){
    assert.equal(id,fid);
    assert.ok(m);
    const p=g.attributes.position;
    triangles+=(g.index?.count??p.count)/3;
    // The SW disc has a radius of 11.2 m. The SE botanical pavilion is
    // 23.4 x 14.8 m in a rotated frame. Leave both apron edges accessible.
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      assert.ok(Math.hypot(x+1994,z-4722)>12,'inside circular pavilion');
      const u=(x+1938)*Math.cos(-.26)+(z-4724)*Math.sin(-.26);
      assert.ok(u< -12.5,'inside SE pavilion approach');
      assert.ok(z>4711&&z<4733,'outside the paved garden');
    }
    meshes.push(new THREE.Mesh(g,m));
  }};
  buildHabitatSkywalk(ctx,fid,materials);
  const terrain = createTerrainEngine({flatBoxes:[HABITAT_LOT6_DATUM]});
  assert.ok(triangles<1850,'keep the plot budget for the conservatory and entrances');
  assert.ok(!pointInRing(-2013,4723,HABITAT_PAVED_RING),'leave planted lawn outside paved spine alone');
  const ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0);
  const sample=(x,z,kind)=>{
    ray.set(new THREE.Vector3(-1967.45+x,4,4721.5+z),down);
    const first=ray.intersectObjects(meshes,false)[0];
    assert.equal(first?.object.material.name,kind,'surface at '+[x,z]);
    assert.ok(pointInRing(-1967.45+x,4721.5+z,HABITAT_PAVED_RING),'grass mask covers '+kind);
    assert.ok(terrain.getGroundY(-1967.45+x,4721.5+z) < first.point.y,'ground must not cover '+kind);
    return first.point.y;
  };
  // An over-water bridge or solid coping will fail the open water swath.
  for(const z of [0,.6,1.2,1.8])for(let x=-8;x<4.4;x+=.27)
    assert.ok(sample(x,z,'water')<.4);
  for(const x of [-4,-2,0,2,4]){
    const back=-5.94+.86*(x/6.2)**2;
    const levels=[.40,1.18,1.97,2.91].map(d=>sample(x,back+d,'cream'));
    for(let i=1;i<levels.length;i++)assert.ok(Math.abs(levels[i-1]-levels[i]-.33)<.002);
    // Timber circulation passes behind the upper row and along the far bank.
    for(const z of [back-1.75,back-.56,x<0?5.64:6.22]){
      const h=sample(x,z,'timber');
      assert.ok(h>=.30&&h<=.44);
    }
  }
  // Keep the shore rocks out of both ends of the apron.
  for(let x=-7.55;x<=7.6;x+=.04){
    const z=-2.23+.86*(Math.min(6.2,Math.abs(x))/6.2)**2;
    assert.ok(Math.abs(sample(x,z,Math.abs(x)<6.2?'cream':'timber')-.44)<.002);
  }
  for(const side of [-1,1]){
    for(let d=6.36;d<=7.5;d+=.19)for(let z=-6;z<-1.46;z+=.21){
      const h=sample(side*d,z,'timber');
      assert.ok(h>=.36&&h<.45);
    }
    for(let x=4.31;x<=7.45;x+=.24){
      const h=sample(side*x,-1.78,x<6.2?'cream':'timber');
      assert.ok(Math.abs(h-.44)<.002,'a step across the apron');
    }
  }
  t.diagnostic('Pond, seating, decks and beds: '+triangles+' source triangles');
});
