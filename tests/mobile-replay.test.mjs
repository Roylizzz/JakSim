import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, MeshBasicMaterial } from 'three';
import { initMath } from '../src/core/math.js';
import { initFacadeModules } from '../src/world/buildings/facade-modules.js';
import { createMobileBldgStreamer } from '../src/world/buildings/osm-buildings.js';

test('one unpublished mobile replay survives slices, cancels on teleport, and restores on return',t=>{
  let cleanup, now=0;
  t.mock.method(performance,'now',()=>now+=1);
  const ctx = {state:{},PARCEL_ASSETS_PROMISE:Promise.resolve(null),
    resources:{createScope:()=>({trackCleanup:fn=>cleanup=fn})}};
  initMath(ctx); initFacadeModules(ctx);
  const scene = new Scene(), REAL_BLDG=[];
  const chunks=[-4200,4200].map(tx=>({tx,tz:0,ops:Array.from({length:80},(_,i)=>
    [2,new Float32Array([tx,0,tx+10,0,tx+10,8,tx,8]),0,12,[i,1,0,12],3,0])}));
  const m=createMobileBldgStreamer({ctx,chunks,baseLoadR:250,maxLoadR:300,maxResident:1,
    bm:new MeshBasicMaterial(),scene,REAL_BLDG,GB:ctx.GB,kParapetGb:{},kHipGb:{},cx0:0,cz0:0,
    totalOps:160,cellSize:420,originX:-210,originZ:-210});
  let frame=0;
  const tick=x=>m.update(x,0,1,++frame);
  assert.equal(tick(-4200),0);
  assert.ok(m.getStats().pending);
  assert.equal(scene.children.length,0);
  let before;
  for(const x of [4200,-4200,4200]) {
    let built=0;
    for(let i=0;i<20 && !built;i++) built=tick(x);
    assert.equal(built,1);
    assert.equal(REAL_BLDG.length,1);
    const g=REAL_BLDG[0].geometry;
    assert.equal(g.boundingSphere.center.x,x+5);
    if(x>0) {
      if(before) assert.deepEqual(g.attributes.position.array,before);
      before=g.attributes.position.array.slice();
    }
    assert.ok(chunks.every(c=>c.ops.length===80));
  }
  tick(-4200); cleanup();
  assert.equal(tick(-4200),0);
  assert.equal(scene.children.length,0);
  assert.equal(m.getStats().pending,false);
});
