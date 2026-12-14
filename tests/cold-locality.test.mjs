import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createGeometryColdStore } from '../src/world/geometry-cold-store.js';
import { attachCpuDropOnUpload } from '../src/world/tile-stream-manager.js';

function fixture(t, reject=false) {
  const old = globalThis.Worker, queue = [];
  globalThis.Worker = class {
    postMessage(m) {
      if (reject) throw Error('transport refused transfer');
      queue.push(() => this.onmessage({ data: {...m,ok:true} }));
    }
    terminate() {}
  };
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-20,20,20,-20,1,900);
  const kin={leadActive:false,epoch:0,leadR:20,hysteresisR:200};
  const store = createGeometryColdStore({scene,state:{cam},worldStreamer:{getKinematics:()=>kin}},
    {workers:2,maxPacksInFlight:64,padView:0,padCaster:300});
  t.after(()=>{store.dispose(); globalThis.Worker=old;});
  const add = x => {
    const mesh = new T.Mesh(attachCpuDropOnUpload(new T.BoxGeometry(4,4,4)));
    mesh.position.x = x; scene.add(mesh); store.adoptMesh(mesh);
    return mesh;
  };
  let frame=0;
  function tick(x=0) {
    cam.position.set(x,400,0); cam.lookAt(x,0,0); cam.updateMatrixWorld();
    store.update(++frame);
    while(queue.length) queue.shift()();
  }
  return {add,tick,store,kin,scene};
}

test('parked members wake at a cell edge, through caster padding, or on lead before arrival', t=>{
  const {add,tick,store,kin}=fixture(t);
  const meshes = [4097,4607,8192,12288].map(add);
  tick(); tick();
  assert.equal(store.getStats().activeEntries,0);
  meshes[2].castShadow=true;
  Object.assign(kin,{leadActive:true,leadX:12288,leadZ:0});
  tick(4607); tick(4607);
  assert.deepEqual(meshes.map(m=>!!m.geometry.attributes.position.array),[false,true,false,true]);
  kin.epoch++; kin.leadActive=false;
  tick(7900); tick(7900);
  assert.ok(meshes[2].geometry.attributes.position.array);
});

test('swap removal and same-frame reparent preserve exactly the retained parked geometries', t=>{
  const {add,tick,store,scene}=fixture(t);
  const meshes=Array.from({length:48},(_,i)=>add(4200+i*1024));
  tick();tick();
  for(let i=0;i<48;i++) {
    const m=meshes[i];
    if(i%3===0) m.geometry.dispose();
    else {scene.remove(m); if(i%3===1)scene.add(m);}
  }
  tick();
  assert.equal(store.getStats().entries,16);
  for(let i=1;i<48;i+=3) {
    tick(meshes[i].position.x); tick(meshes[i].position.x);
    assert.ok(meshes[i].geometry.attributes.position.array);
  }
});

test('failed pre-transfer worker submission retains CPU buffers and restores the sphere', t=>{
  const {add,tick,store}=fixture(t,true);
  const m=add(4000), before=m.geometry.attributes.position.array.slice();
  tick();
  assert.equal(store.getStats().entries,1);
  assert.deepEqual(m.geometry.attributes.position.array,before);
  assert.equal(m.geometry.boundingSphere.center.y,0);
});
