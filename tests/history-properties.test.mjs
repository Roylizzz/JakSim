import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { intersectPickMesh } from '../src/ui/camera-picking-hud.js';
import { beginBoot, releaseBoot, resetBootGuard, BOOT_GUARD_WINDOW_MS as W } from '../src/core/boot-guard.js';
import { mulberry } from '../src/core/math.js';
import { safeRoofBox } from '../src/world/arch/tectonic-kernel.js';
import { computeTreeInstanceScale, effectiveCrownRadius, resolveTreeBuildingClearance } from '../src/world/vegetation/tree-clearance.js';
import { dopplerStep, dopplerTrack } from '../src/audio/source-rules.js';

test('B-P1 picking skips missing CPU inputs and restores masked attributes even after faults', () => {
  const ray = new THREE.Raycaster(new THREE.Vector3(0.2, 0, 2), new THREE.Vector3(0, 0, -1));
  const fault = { intersectObject() { throw new Error('injected'); } };
  const material = new THREE.MeshBasicMaterial();
  for (let mask = 0; mask < 64; ++mask) {
    const g = new THREE.PlaneGeometry(2, 2);
    g.computeBoundingBox();
    g.computeBoundingSphere();
    g.setAttribute('aMeta', new THREE.Float32BufferAttribute([7, 7, 7, 7], 1));
    g.setAttribute('uv1', g.attributes.uv.clone());
    const mesh = new THREE.Mesh(g, material);
    const attrs = { ...g.attributes };
    [attrs.position, attrs.aMeta, g.index, attrs.normal, attrs.uv, attrs.uv1].forEach((attr, bit) => {
      if (mask & (1 << bit)) attr.array = null;
    });
    const hits = [];
    intersectPickMesh(ray, mesh, hits);
    assert.equal(hits.length, mask & 7 ? 0 : 1, 'mask ' + mask);
    const check = () => {
      for (const [key, attr] of Object.entries(attrs)) assert.equal(g.attributes[key], attr, key + ' mask ' + mask);
    };
    check();
    if (!(mask & 7)) {
      assert.throws(() => intersectPickMesh(fault, mesh, []), /injected/);
      check();
    }
    g.dispose();
  }
  material.dispose();
});

test('B-S7 bounded boot model agrees on retries, expiry, pagehide and hydration', () => {
  // Count unreleased boots. Each row gives the action for [normal, already lite].
  const action = [['boot', 'boot'], ['lite', 'boot'], ['stop', 'stop']];
  function explore(raw, count, depth, now) {
    if (depth === 0) return;
    for (const dt of [1, W, W + 1]) for (const lite of [false, true]) {
      let record = raw;
      const storage = { getItem: () => record, setItem: (_, v) => { record = v; }, removeItem: () => { record = null; } };
      const t = now + dt;
      const n = dt > W ? 0 : count;
      const expected = action[n][+lite];
      assert.deepEqual(beginBoot(storage, t, { alreadyLite: lite }), { crashes: n, action: expected });
      if (expected === 'boot') {
        explore(record, n + 1, depth - 1, t); // killed without pagehide
        releaseBoot(storage, t);
        explore(record, n, depth - 1, t);
      }
      resetBootGuard(storage);
      assert.equal(record, null);
    }
  }
  explore(null, 0, 4, 0);
});

test('B-G1 rotated roof boxes are finite, positive and inset in the original host frame', () => {
  const rand = mulberry(0x97fb737);
  for (let i = 0; i < 256; i++) {
    const a = 2 * Math.PI * rand(), c = Math.cos(a), s = Math.sin(a);
    const w = 10 + 90 * rand(), d = 10 + 90 * rand(), margin = 1.8 + 2 * rand();
    const x = 8000 * rand(), z = -8000 * rand();
    const ring = [[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v]) => [x + c*u - s*v, z + s*u + c*v]);
    const b = safeRoofBox(i % 2 ? ring : ring.reverse(), { margin, maxW: 200, maxD: 200 });
    assert.ok(b && b.pw > 0 && b.pd > 0 && Number.isFinite(b.ang), 'host ' + i);
    for (const u of [-b.pw/2, b.pw/2]) for (const v of [-b.pd/2, b.pd/2]) {
      const dx = b.cx - x + b.ux*u + b.vx*v, dz = b.cz - z + b.uz*u + b.vz*v;
      assert.ok(Math.abs(c*dx + s*dz) <= w - margin + 1e-4 && Math.abs(c*dz - s*dx) <= d - margin + 1e-4, 'host ' + i);
    }
  }
});

test('B-V4 accepted trees clear trunks and crowns after GPU scale reconstruction', () => {
  const rand = mulberry(0x431), actions = new Set();
  for (let i = 0; i < 10000; i++) {
    const input = { sp: i % 16, src: (i >> 4) % 2, hAge: rand(), shr: 0.1 + rand()*2.9,
      inMonas: rand() < 0.5, signedDist: rand()*24 - 2, seed: rand(), allowSpeciesDownshift: rand() < 0.5 };
    const fit = resolveTreeBuildingClearance(input);
    actions.add(fit.action);
    if (fit.action === 'drop') continue;
    const scale = computeTreeInstanceScale(input.src, input.hAge, fit.shr, input.inMonas);
    const radius = effectiveCrownRadius(fit.sp, scale);
    assert.ok(radius > 0 && Math.abs(radius - fit.effCrownR) <= 1e-6, 'tree ' + i);
    assert.ok(input.signedDist >= 1.30 && radius + 0.42 <= input.signedDist + 1e-6, 'tree ' + i);
  }
  assert.deepEqual([...actions].sort(), ['downshift', 'drop', 'keep', 'shrink']);
});

test('B-SM2 changing subsonic velocity and ear position respect 0.08 ln pitch per second', () => {
  const rand = mulberry(0x9db24fd), track = dopplerTrack();
  let t = 0;
  for (let i = 0; i < 4096; i++) {
    const dt = rand() * 0.2, prev = track.ratio;
    t += dt;
    dopplerStep(track, t, 800, 300, -500, rand()*220-110, rand()*60-30, rand()*220-110,
      rand()*1200-600, 10, rand()*1200-600);
    if (i) assert.ok(Math.abs(Math.log(track.ratio / prev)) <= 0.08*dt + 1e-12, 'step ' + i);
  }
});
