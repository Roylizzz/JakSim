import test from 'node:test';
import assert from 'node:assert/strict';
import {DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3} from 'three';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {prasastiSurroundings} from '../src/world/landmarks/prasasti-surroundings.js';

test('Abdul Muis: uninterrupted pedestrian route from east apron through portal and into each dining hall',async()=>{
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const surfaces=[], mat=new MeshBasicMaterial({side:DoubleSide});
  ctx.LMK={put:(_,g)=>surfaces.push(new Mesh(g,mat))};
  const keys='paving stone timber thatch fascia clay tin dark light ground'.split(' ');
  prasastiSurroundings(ctx,Object.fromEntries(keys.map(k=>[k,k])),()=>{},()=>{},3.5);
  const site=ctx.LK.frame(-806,-1253,.31);
  const down=new Vector3(0,-1,0);
  function check(u,v,lo,hi) {
    const ray=new Raycaster(new Vector3(...site.P3(u,v,2.42)),down);
    const top=ray.intersectObjects(surfaces,false)[0]?.point.y;
    assert.ok(top>=lo-.002 && top<=hi+.002,'blocked or missing surface at '+[u,v,top]);
  }
  for(const offset of [-.68,0,.68]) {
    for(let u=18.8;u>=-6.1;u-=.19) check(u,-1.5+offset,.30,.30);
    for(const [u,end] of [[-5.38,-9.8],[9.7,-8.25]]) {
      for(let v=-1.5;v>end;v-=.12) check(u+offset,v,.30,.475);
      check(u+offset,end,.475,.475);
    }
  }
  surfaces.forEach(s=>s.geometry.dispose());
  mat.dispose();
});
