// Synthetic codec transport. Count pending uncompressed geometry, not total RSS.
import * as THREE from 'three';
import { createGeometryColdStore } from '../src/world/geometry-cold-store.js';
import { attachCpuDropOnUpload } from '../src/world/tile-stream-manager.js';
import assert from 'node:assert/strict';

export function pressureProbe(count=64, limitMeshes=4, reverse=false) {
  const old=globalThis.Worker, pending=[];
  globalThis.Worker=class {
    postMessage(m){pending.push(()=>this.onmessage({data:{...m,ok:true}}));}
    terminate(){}
  };
  const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(60,1,1,1000);
  cam.position.z=100;cam.updateMatrixWorld();
  for(let i=0;i<count;i++) {
    const m=new THREE.Mesh(attachCpuDropOnUpload(new THREE.BoxGeometry(5,5,5,32,32,32)));
    m.visible=false;scene.add(m);
  }
  const g=scene.children[0].geometry;
  const bytes=[g.index,...Object.values(g.attributes)].reduce((s,a)=>s+a.array.byteLength,0);
  const limit=Math.floor(bytes*limitMeshes);
  const store=createGeometryColdStore({scene,state:{cam}}, {workers:2,maxInFlightBytes:limit,
    maxStageCountPerFrame:1,maxPacksInFlight:8});
  try {
    let frame=0, peak=0,peakReserved=0;
    function tick() {
      store.update(++frame);
      while(pending.length) pending.shift()();
      const s=store.getStats();
      peak=Math.max(peak,s.stagedQueue*bytes);
      peakReserved=Math.max(peakReserved,s.peakCodecBytes || 0);
      return s;
    }
    store.scan();
    while(tick().packs<count) assert.ok(frame<count*3);
    for(const m of scene.children)m.visible=true;
    const start=frame;
    tick();
    if(reverse) {
      cam.position.x=9000;cam.updateMatrixWorld();tick();
      cam.position.x=0;cam.updateMatrixWorld();
    }
    while(tick().staged<count) assert.ok(frame<start+count*4);
    assert.ok(scene.children.every(m=>m.geometry.attributes.position.array));
    return {count,bytes,limit,peak,peakReserved,frames:frame-start,remaining:store.getStats().codecBytes};
  } finally {store.dispose();globalThis.Worker=old;}
}
