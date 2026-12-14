import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { attachCpuDropOnUpload } from '../src/world/tile-stream-manager.js';

// Regression: a mesh uploaded on a frame where a warm was pending never got packed, kept its CPU copy forever
// and, having no blob, could never be evicted (mobile sat at ~180 MB GPU against a 96 MB budget).

class FakeWorker {
  static all = [];
  static last = null;
  constructor() { this.q = []; FakeWorker.last = this; FakeWorker.all.push(this); }
  postMessage(msg) { this.q.push(msg); }
  flush() {
    for (const w of FakeWorker.all) {
      const q = w.q; w.q = [];
      for (const m of q) w.onmessage({ data: { id: m.id, ok: true, bufs: m.bufs.map(b => b.slice(0)) } });
    }
  }
  terminate() {}
}

async function makeStore(budgetBytes, packHighWater) {
  FakeWorker.all = [];
  globalThis.Worker = FakeWorker;
  const { createGeometryColdStore } = await import('../src/world/geometry-cold-store.js');
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(50, 1, 1, 5000);
  cam.position.set(0, 400, 0); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const ctx = { scene, state: { cam }, CAM: { cur: { x: 0, z: 0, zoom: 1 } }, U: {}, CFG: {} };
  const store = createGeometryColdStore(ctx, { gpuBudgetBytes: budgetBytes, packHighWater });
  assert.ok(store, 'cold store unavailable in this Node (needs CompressionStream)');
  return { store, scene, worker: FakeWorker.last };
}

const meshAt = (x, z) => {
  const g = new THREE.BoxGeometry(10, 10, 10, 64, 64, 64);
  attachCpuDropOnUpload(g, false);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  m.position.set(x, 0, z); m.updateMatrixWorld();
  return m;
};
const upload = m => { for (const a of [m.geometry.index, ...Object.values(m.geometry.attributes)]) if (a) a.onUploadCallback?.(); };

test('batch pressure drains without waiting for held, never-uploaded meshes', async t => {
  const { store, scene, worker } = await makeStore(1e8, 1);
  t.after(() => store.dispose());
  const fresh = meshAt(0, 0), held = meshAt(5, 5);
  scene.add(fresh, held);
  store.scan();
  assert.ok(store.hasPackPressure());
  upload(fresh);
  store.update(1);
  worker.flush();
  store.update(2);
  assert.ok(!store.hasPackPressure());
  assert.equal(store.getStats().packs, 1);
  assert.ok(held.geometry.attributes.position.array);
});

test('an uploaded mesh still gets packed after a frame where a warm blocked packing', async () => {
  const { store, scene, worker } = await makeStore(1);
  const parked = meshAt(0, 0), fresh = meshAt(30, 0);
  scene.add(parked, fresh);
  store.scan();

  // Park the first mesh offscreen so it later needs a warm.
  parked.visible = false;
  let f = 1;
  for (; f < 6; f++) store.update(f);
  worker.flush();
  for (; f < 9; f++) store.update(f);
  parked.visible = true;

  // Same frame: the parked mesh asks for a warm, the fresh mesh finishes its upload.
  upload(fresh);
  store.update(f++); // upload noticed while a warm is pending: packing skipped this frame
  for (let k = 0; k < 5; k++, f++) { worker.flush(); store.update(f); }
  worker.flush();
  store.update(f++);

  const s = store.getStats();
  assert.equal(s.adopted, 2, `harness did not adopt both meshes: ${JSON.stringify(s)}`);
  // The GPU-resident mesh must have handed its CPU copy to a blob (the parked one may hold arrays while it awaits upload).
  assert.equal(fresh.geometry.attributes.position.array, null, `uploaded mesh kept its CPU copy: ${JSON.stringify(s)}`);
  assert.ok(s.packs >= 2, `fresh mesh never packed: ${JSON.stringify(s)}`);
});
