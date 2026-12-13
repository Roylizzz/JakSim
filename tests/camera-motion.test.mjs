import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stepCameraMotion, zoomCameraAbout } from '../src/core/camera-motion.js';

const cfg = { pitch: Math.atan(1 / Math.SQRT2), frustumH: 900, zoom: { min: 0.18, max: 36 } };
const bounds = { SX0: -6000, SX1: 6000, SZ0: -6000, SZ1: 6000 };
const keys = ['x', 'z', 'lz', 'yaw'];
const W = 1920, H = 1080;
function setup(proj = 0) {
  const cur = { x: -1000, z: 2000, zoom: 2, yaw: Math.PI / 4, proj };
  return { cur, goal: { ...cur }, vel: { x: 0, z: 0, lz: 0, yaw: 0, proj: 0 }, projLin: proj };
}
const zoom = (cam, k, x = W / 2, y = H / 2) => zoomCameraAbout(cam, cfg, bounds, k, x, y, W, H);
const tick = (cam, dt = 1 / 60, reduced = false) => stepCameraMotion(cam, keys, dt, 10, reduced);

// Independent oracle: project the ray hit with actual Three matrices, not
// the interpolation equations in the code under test.
function projectCamera(c) {
  const h = cfg.frustumH, w = h * W / H, p = cfg.pitch;
  const tan = 0.00436335 + (0.3249197 - 0.00436335) * c.proj;
  const camera = c.proj ? new THREE.PerspectiveCamera(2 * Math.atan(tan) * 180 / Math.PI, W / H, 1, 200000)
    : new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 200000);
  if (!c.proj) camera.zoom = c.zoom;
  const center = new THREE.Vector3(c.x, 0, c.z);
  const offset = new THREE.Vector3(Math.cos(p) * Math.sin(c.yaw), Math.sin(p), Math.cos(p) * Math.cos(c.yaw));
  camera.position.copy(center).addScaledVector(offset, c.proj ? h / (2 * c.zoom * tan) : 10000);
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}
for (const proj of [0, 0.45, 1]) test('cursor stays anchored throughout wheel motion, projection ' + proj, () => {
  for (const [x, y] of [[1500, 780], [270, 180]]) {
    const cam = setup(proj), ray = new THREE.Raycaster();
    ray.setFromCamera({ x: x / W * 2 - 1, y: 1 - y / H * 2 }, projectCamera(cam.cur));
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    for (let i = 0; i < 320; i++) {
      if (i === 0) zoom(cam, 0.5, x, y);
      if (i === 45) zoom(cam, 2.6, x, y);
      if (i === 58) zoom(cam, 0.65, x, y);
      tick(cam, [1 / 60, 1 / 75, 0.05][i % 3]);
      const p = hit.clone().project(projectCamera(cam.cur));
      const drift = Math.hypot((p.x + 1) * W / 2 - x, (1 - p.y) * H / 2 - y);
      assert.ok(drift < 0.001, 'frame ' + i + ' drift ' + drift + 'px');
    }
    assert.equal(cam.zoomTrack, null);
    assert.deepEqual(cam.cur, cam.goal);
  }
});
test('overview zoom does not pull to origin, regardless of wheel event splitting', () => {
  for (const n of [1, 40]) {
    const cam = setup(1);
    for (const c of [cam.cur, cam.goal]) Object.assign(c, { x: -2500, z: 4800, zoom: 1 });
    for (let i = 0; i < n; i++) { zoom(cam, 0.5 ** (1 / n)); tick(cam); }
    assert.ok(Math.abs(cam.goal.zoom - 0.5) < 1e-12);
    assert.equal(cam.goal.x, -2500);
    assert.equal(cam.goal.z, 4800);
  }
});
test('pan interrupts zoom track; reduced motion respects freeze and settles without overshoot', () => {
  const cam = setup();
  zoom(cam, 0.6, 1500, 780); tick(cam);
  cam.goal.x += 120;
  tick(cam);
  assert.equal(cam.zoomTrack, null);
  const old = { ...cam.cur };
  tick(cam, 0, true);
  assert.deepEqual(cam.cur, old);
  for (let i = 0; i < 10; i++) {
    tick(cam, 0.05, true);
    assert.deepEqual(cam.cur, cam.goal);
    assert.ok(Object.values(cam.vel).every(v => v === 0));
  }
});
test('zoom respects slab limits, min/max and queued translation', () => {
  const cam = setup(1);
  cam.goal.z += 180;
  zoom(cam, 2);
  assert.equal(cam.goal.z, 2180);
  tick(cam, 0.05, true);
  for (const [factor, expected] of [[0.00001, cfg.zoom.min], [1e5, cfg.zoom.max]]) {
    zoom(cam, factor, 1919, 1);
    assert.equal(cam.goal.zoom, expected);
    for (let i = 0; i < 160; i++) {
      tick(cam, 0.05);
      assert.ok(Math.abs(cam.cur.x) <= bounds.SX1 && Math.abs(cam.cur.z) <= bounds.SZ1);
    }
  }
});

test('pan, orbit and zoom agree through irregular frame intervals', () => {
  function move(intervals) {
    const cam = setup();
    Object.assign(cam.goal, { x: -350, z: 2500, yaw: 1.2, zoom: 4 });
    for (const dt of intervals) tick(cam, dt);
    return cam;
  }
  const regular = move(Array(12).fill(1 / 60));
  const uneven = move([0.013, 0.042, 0.01, 0.035, 0.05, 0.022, 0.028]);
  for (const key of ['x','z','zoom','yaw']) {
    assert.ok(Math.abs(regular.cur[key] - uneven.cur[key]) < 1e-9, key);
  }
});
