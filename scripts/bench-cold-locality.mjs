// Deterministic fake transport. Measures update bookkeeping only, not codec, GL or RAF.
import * as T from 'three';
import { createGeometryColdStore } from '../src/world/geometry-cold-store.js';
import { attachCpuDropOnUpload } from '../src/world/tile-stream-manager.js';
import { cpus } from 'node:os';
const pending = [];
globalThis.Worker = class {
  postMessage(msg) { pending.push(() => this.onmessage({ data: {...msg, ok:true} })); }
  terminate() {}
};
for (const count of [512,4096,16384]) {
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-100,100,100,-100,1,900);
  cam.position.set(0,400,0); cam.lookAt(0,0,0); cam.updateMatrixWorld();
  const store = createGeometryColdStore({scene,state:{cam}}, {workers:4,maxPacksInFlight:48});
  const mat = new T.MeshBasicMaterial();
  for(let i=0;i<count;i++) {
    const m = new T.Mesh(attachCpuDropOnUpload(new T.BoxGeometry(8,8,8)),mat);
    m.position.set(4000+32*(i%128),0,32*(i>>7)); scene.add(m);
  }
  store.scan();
  const tick = frame => { store.update(frame); while(pending.length) pending.pop()(); };
  for(let i=1;i<Math.ceil(count/48)+10;i++) tick(i);
  if(store.getStats().cold!==count) throw Error(JSON.stringify(store.getStats()));
  for(let i=1;i<150;i++) tick(i);
  const samples=[];
  for(let i=1;i<=900;i++) {
    const start=performance.now(); tick(i);
    samples.push(performance.now()-start);
  }
  const report = a => {
    a.sort((x,y)=>x-y);
    return [.5,.95,.99,1].map(q=>+a[Math.ceil(q*a.length)-1].toFixed(5));
  };
  console.log(JSON.stringify({node:process.version,cpu:cpus()[0].model,count,scanFrames:samples.filter((_,i)=>i%300===299),ms_p50_p95_p99_max:report(samples)}));
  store.dispose();
}
