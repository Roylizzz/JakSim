import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { initShadowsWindAQ } from '../src/loop/shadows-wind-aq.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';

function fixture(t) {
  for (const [name, value] of Object.entries({localStorage:{},window:{},location:{search:''},addEventListener:()=>{}})) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {configurable:true, value});
    t.after(() => old ? Object.defineProperty(globalThis,name,old) : delete globalThis[name]);
  }
  const noop = () => {};
  const cur = {x:0,z:0,zoom:3,yaw:0};
  const ctx = {$:noop,state:{}, MODS:[], LMK_DETAIL:[], scene:new T.Scene(), sun:new T.DirectionalLight(),
    CAM:{cur, goal:cur, vel:{x:20,z:0,lz:0,yaw:0}}, CEL:{cur:0}, GPU:{}, T3:()=>1, cloudU:{},
    CFG:{cityShadow:0,dynShadow:1024,dynEvery:2}, viewH:()=>100,
    renderer:{shadowMap:{},getContext:noop,getRenderTarget:noop,getClearAlpha:noop,getClearColor:noop,
      setRenderTarget:noop,setClearColor:noop,clear:noop,render:noop},
    U:{uPpm:{value:3},uDynShMat:{value:new T.Matrix4()},uDynShTex:{},uDynOn:{},uDynTexel:{},uDynTexW:{},uDynBias:{},uDynRad:{}}};
  initShadowsWindAQ(ctx);
  return ctx;
}

test('deferred visibility refreshes during continuous pan without repeated caster scans', t => {
  const c = fixture(t);
  const m = new T.Mesh(); m.castShadow=true; c.scene.add(m);
  c.shadowFrame();
  let reads = 0;
  Object.defineProperty(m,'visible',{get(){ reads++; return false; }});
  for(let i=0;i<5;i++) {
    c.SH._lastShadowRenderMs=performance.now();
    c.state._staticVisDirty=true;
    c.shadowFrame();
    assert.equal(c.SH.refreshed,false);
  }
  const deferredReads = reads;
  c.SH._lastShadowRenderMs=performance.now()-800;
  c.shadowFrame();
  t.diagnostic('visibility reads before deadline: '+deferredReads+'; refreshed after deadline: '+c.SH.refreshed);
  assert.equal(c.SH.refreshed,true);
  assert.equal(c.DYN.vis.committedCount,0);
  assert.equal(deferredReads,0);
  c.CAM.vel.x=0; c.shadowFrame(); assert.equal(c.SH.refreshed,false);
});

test('localized shader cuts refresh shadows without polling static visibility or retaining detached debris', t => {
  const c = fixture(t);
  c.CAM.vel.x = 0;
  c.state.frame = 1;
  const building = new T.Mesh(), soil = new T.Mesh(), debris = new T.Mesh();
  building.castShadow = true;
  soil.userData.dyn = soil.userData.noShadowCaster = true;
  debris.castShadow = debris.userData.dyn = true;
  c.scene.add(building, soil);
  c.shadowFrame();
  c.shadowFrameEnd();
  assert.ok(!c.DYN.cast.includes(soil));
  const scope = createResourceRegistry().createScope('debris');
  c.scene.add(debris);
  c.shadowRegistry.trackDynamic(debris, scope);
  assert.ok(c.DYN.dynCast.includes(debris));
  let reads = 0;
  Object.defineProperty(building, 'visible', { get() { reads++; return true; } });
  c.SH.localCutDirty = true;
  c.SH._lastShadowRenderMs = performance.now();
  c.shadowFrame();
  assert.equal(c.SH.refreshed, false);
  c.SH._lastShadowRenderMs -= 100;
  c.shadowFrame();
  c.shadowFrameEnd();
  assert.equal(c.SH.refreshed, true);
  assert.equal(reads, 0);
  c.shadowRegistry.markDirty();
  c.shadowRegistry.ensureSynced();
  scope.dispose();
  assert.ok(!c.DYN.cast.includes(debris) && !c.DYN.dynCast.includes(debris));
});

test('dynamic texel phase is world-locked through static map recenters', t => {
  const c = fixture(t);
  const s = c.sun;
  s.shadow.camera.left=-220; s.shadow.camera.right=220;
  c.DYN.n=1;
  const L = new T.Vector3(1,2,3).normalize();
  const p = new T.Vector3(10,4,-33);
  let prev, max = 0;
  for(let i=0;i<120;i++){
    c.CAM.cur.x=i*0.88;
    s.target.position.set(Math.floor(i/8)*6.41,0,0);
    s.position.copy(s.target.position).addScaledVector(L,1000);
    c.renderDynShadow(true);
    const next=p.clone().applyMatrix4(c.U.uDynShMat.value).multiplyScalar(c.CFG.dynShadow);
    if(prev) for(const k of ['x','y']){
      const d=next[k]-prev[k]; max=Math.max(max,Math.abs(d-Math.round(d)));
    }
    prev=next;
  }
  t.diagnostic('max fractional texel jump: '+max);
  assert.ok(max<1e-7);
});

function replayFixture(t) {
  const c = fixture(t);
  Object.assign(c.state, {frame: 1, hydrationDone: true});
  c.CAM.vel.x = 0;
  c.REAL_BLDG = [];
  c.tileStream = {pendingCount: 20};
  c.streetStreamer = {root: new T.Group()};
  c.placeStreamer = {root: new T.Group()};
  c.scene.add(c.streetStreamer.root, c.placeStreamer.root);
  const mesh = () => Object.assign(new T.Mesh(), {castShadow: true});
  const car = mesh(); car.userData.dyn = true;
  c.scene.add(car);
  let scans = 0;
  const traverse = c.scene.traverse.bind(c.scene);
  c.scene.traverse = fn => { scans++; traverse(fn); };
  function tick() {
    c.shadowRegistry.syncNewRealBldg();
    c.shadowFrame();
    c.shadowFrameEnd();
    c.state.frame++;
  }
  function append(m = mesh()) {
    c.scene.add(m);
    c.REAL_BLDG.push(m);
    c.state._staticVisDirty = true;
    const fast = c.shadowRegistry.appendRealBldg(m);
    if (!fast) c.state._rescanShadows = true;
    return fast;
  }
  tick();
  return {c, append, mesh, tick, car, scans: () => scans};
}

test('desktop leaf replay matches forced full caster scan and drops listeners when drained', t => {
  const {c, append, mesh, tick, car, scans} = replayFixture(t);
  for (let i = 0; i < 20; i++) {
    const m = mesh();
    m.visible = i % 3 !== 0;
    c.tileStream.pendingCount--;
    assert.equal(append(m), true);
    tick();
    assert.equal(c.SH.refreshed, true);
    assert.ok(m.customDepthMaterial);
    assert.equal(c.DYN.staticCast[i], m);
  }
  assert.equal(scans(), 1);
  assert.equal(c.DYN.dynCast[0], car);
  assert.equal(c.DYN.n, 1);
  const snap = () => [c.DYN.sig, ...c.DYN.cast.map(m => m.id)];
  const incremental = snap();
  c.shadowRegistry.markDirty();
  tick();
  assert.deepEqual(snap(), incremental);
  assert.equal(scans(), 2);
  for (const root of [c.scene,c.streetStreamer.root,c.placeStreamer.root]) {
    assert.equal(root._listeners?.childadded?.length || 0, 0);
    assert.equal(root._listeners?.childremoved?.length || 0, 0);
  }
});

test('published cell swaps release detached casters without rescanning scene during or after replay', t => {
  const {c, append, mesh, tick, scans, car} = replayFixture(t);
  const root = c.placeStreamer.root;
  const group = new T.Group(), first = mesh(), second = mesh();
  group.add(first, second);
  root.add(group);
  c.shadowRegistry.publishCell(root, group, true);
  assert.equal(append(), true);
  tick();
  assert.ok(c.DYN.staticCast.includes(first) && c.DYN.staticCast.includes(second));
  c.tileStream.pendingCount = 0;
  tick();
  root.remove(group);
  c.shadowRegistry.publishCell(root, group, false);
  tick();
  assert.equal(scans(), 1);
  assert.equal(c.DYN.cast.includes(first) || c.DYN.staticCast.includes(second), false);
  assert.deepEqual(c.DYN.dynCast, [car]);
  const before = c.DYN.sig;
  c.shadowRegistry.markDirty();
  tick();
  assert.equal(c.DYN.sig, before);
});

test('concurrent street/place replacements and unrelated invalidations keep full registry sync', t => {
  const {c, append, mesh, tick, scans} = replayFixture(t);
  for (const root of [c.streetStreamer.root,c.placeStreamer.root,c.scene]) {
    const prev = mesh(), next = mesh();
    root.add(prev);
    assert.equal(append(), false);
    tick();
    assert.ok(c.DYN.staticCast.includes(prev));
    root.remove(prev); root.add(next);
    assert.equal(append(), false);
    tick();
    assert.ok(c.DYN.staticCast.includes(next));
    assert.ok(!c.DYN.staticCast.includes(prev));
  }
  const group = mesh(), nested = mesh(); group.add(nested);
  assert.equal(append(group), false);
  tick();
  assert.ok(c.DYN.staticCast.includes(nested));
  c.shadowRegistry.markDirty();
  assert.equal(append(), false);
  tick();
  assert.equal(scans(), 9);
  assert.equal(append(), true);
  tick();
  assert.equal(scans(), 9);
});

test('persistent fracture surfaces stay in the static pass across the dynamic zoom cutoff', t => {
  const c = fixture(t);
  c.state.frame = 1;
  c.shadowFrame();
  c.shadowFrameEnd();
  const scope = createResourceRegistry().createScope('fracture');
  const slab = new T.Mesh();
  slab.castShadow = true;
  slab.customDepthMaterial = new T.MeshDepthMaterial();
  c.scene.add(slab);
  c.shadowRegistry.trackStatic(slab, scope);
  for (const ppm of [.42, .72, 1.4, 4, .51]) {
    c.U.uPpm.value = ppm;
    c.SH.localCutDirty = true;
    c.SH._lastShadowRenderMs = performance.now() - 110;
    c.shadowFrame();
    assert.ok(c.SH.refreshed && slab.castShadow);
    assert.ok(c.DYN.staticCast.includes(slab) && !c.DYN.dynCast.includes(slab));
    c.shadowFrameEnd();
  }
  scope.dispose();
  assert.ok(!c.DYN.staticCast.includes(slab) && c.SH.damageDirty && c.SH.needStatic);
});
