import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGeometryColdStore } from '../src/world/geometry-cold-store.js';
import { attachCpuDropOnUpload } from '../src/world/tile-stream-manager.js';

test('worker constructor failure leaves build-field texture ownership unchanged', t => {
  const previous = globalThis.Worker; globalThis.Worker = class { constructor() { throw Error('worker blocked'); } };
  t.after(() => { if (previous) globalThis.Worker = previous; else delete globalThis.Worker; });
  const placeholder = new THREE.Texture(); placeholder._isPlaceholder = true;
  let disposed = 0; placeholder.addEventListener('dispose', () => disposed++);
  const ctx = { U: { uTileBuildTex: { value: placeholder } } };
  assert.equal(createGeometryColdStore(ctx), null);
  assert.equal(disposed, 0); assert.equal(ctx.U.uTileBuildTex.value, placeholder); assert.equal(ctx.buildField, undefined);
});

test('a newly attached mesh uses its transformed ancestors for residency before the first render', async t => {
  const previous = globalThis.Worker;
  const jobs = []; globalThis.Worker = class { postMessage(msg) { jobs.push(msg.op); } terminate() {} };
  t.after(() => { if (previous) globalThis.Worker = previous; else delete globalThis.Worker; });
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50,1,1,2000);
  cam.position.z = 100; cam.updateMatrixWorld();
  const root = new THREE.Group(); root.position.x = 5000; scene.add(root);
  const mesh = new THREE.Mesh(attachCpuDropOnUpload(new THREE.BoxGeometry(4,4,4)));
  root.add(mesh);
  const store = createGeometryColdStore({scene,state:{cam}}); t.after(() => store.dispose());
  assert.equal(store.scan(),1); store.update(1);
  assert.deepEqual(jobs,['pack'], 'off-camera child was incorrectly treated as visible at the scene origin');
});

test('a preloaded building rises during a drag instead of snapping to full height', t => {
  const previous = globalThis.Worker;
  globalThis.Worker = class { postMessage() {} terminate() {} };
  t.after(() => { globalThis.Worker = previous; });
  let now = 1;
  t.mock.method(performance, 'now', () => now);
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-80,80,80,-80,1,2000);
  const mesh = new THREE.Mesh(attachCpuDropOnUpload(new THREE.BoxGeometry(10,20,10)));
  mesh.position.set(850,10,50);
  scene.add(mesh);
  const kin = { leadActive:true, leadX:850, leadZ:50, leadR:400, hysteresisR:800, epoch:1 };
  const ctx = { scene, state:{cam,hydrationDone:true}, SX0:0, SZ0:0, SW:6400, SD:6400,
    ptrs:new Set([1]), worldStreamer:{getKinematics:()=>kin}, U:{uBuildAnimOn:{value:0}} };
  const store = createGeometryColdStore(ctx);
  t.after(() => store.dispose());
  store.scan();
  const field = ctx.buildField, idx = field.centerCell(850,50);
  field.markColdOffscreen([8,0,8,0]);
  const tick = x => {
    cam.position.set(x,400,50);
    cam.lookAt(x,0,50);
    cam.updateMatrixWorld();
    now += 50;
    store.update(now);
  };
  tick(50);
  assert.ok(field.frameNeeded[idx], 'lead must actually prefetch this mesh');
  assert.equal(field.data[idx],0);
  tick(830);
  assert.equal(ctx.U.uBuildAnimOn.value,1);
  const first = field.data[idx];
  assert.ok(first > 0 && first < 255);
  kin.epoch++;
  tick(850);
  assert.ok(field.data[idx] > first && field.data[idx] < 255);
  for (let i=0; i<14; i++) tick(850);
  tick(50);
  tick(850);
  assert.equal(field.data[idx],255);
  assert.equal(ctx.U.uBuildAnimOn.value,0);
});
