import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Raycaster, Scene, Vector3 } from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createTerrainEngine } from '../src/world/terrain-engine.js';
import { buildUnifiedApillSystem } from '../src/world/streetscape/apill-system.js';
import { createTerrain } from '../src/disaster/terrain.js';
import { PROFILES } from '../src/disaster/meteor.js';

const point = { x: -489.7, z: 898.5, seed: 283, id: 1, time: 0 };
function road(t) {
  const terrain = createTerrainEngine({ mode: 'flat' });
  const ctx = {
    terrain, scene: new Scene(), resources: createResourceRegistry(), SH: {},
    roadIntel: { isOnGroundCarriageway: x => Math.abs(x - point.x) <= 6 },
  };
  const sim = { time: 0, ledger: { craters: [] } };
  const api = createTerrain(ctx, sim);
  t.after(() => api.dispose());
  return { ctx, api, sim };
}

test('every meteor opens road support on impact, not after the distant ejecta, and closes on reset', t => {
  const { ctx, api } = road(t);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const profile of Object.values(PROFILES)) {
    api.impact({ ...point, ...profile });
    assert.equal(ctx.craterUniforms.uCraterCount.value, 1);
    assert.equal(ctx.SH.localCutDirty, true);
    const [x0, z0, inv, phase] = ctx.craterUniforms.uCraterCuts.value;
    const before = api.stats().tiles;
    const meshes = ctx.scene.getObjectByName('disaster:terrain');
    for (let i = 0; i < 96; ++i) {
      const angle = i * Math.PI / 48;
      for (const radius of [.4, .954, 1.015, 1.035, 1.05, 1.074, 1.122, 1.14]) {
        const dx = Math.cos(angle) * radius, dz = Math.sin(angle) * radius;
        const x = x0 + dx / inv, z = z0 + dz / inv;
        const edge = radius * (1 + .047 * Math.sin(9*dx + 5*dz + phase) + .033 * Math.sin(19*dz - 13*dx + phase));
        assert.equal(api.blocked(x, z), edge < 1.04);
        if (edge < 1.04 && i % 8 === 0) {
          ray.ray.origin.set(x, 100, z);
          const hit = ray.intersectObject(meshes, true)[0];
          assert.ok(hit && Math.abs(hit.point.y - ctx.terrain.getGroundY(x, z)) < 1e-5,
            'the replacement terrain already agrees with support inside the road cut');
        }
      }
    }
    api.flush();
    if (profile === PROFILES.raksasa) assert.ok(api.stats().tiles > before);
    api.reset();
    assert.equal(ctx.craterUniforms.uCraterCount.value, 0);
    assert.equal(api.stats().tiles, 0);
    assert.equal(api.blocked(point.x, point.z), false);
  }
});

test('overlapping meteor on queued terrain consumes shared tiles once and resets without a stale cut', t => {
  const { ctx, api, sim } = road(t);
  api.impact({ ...point, crater: 125, depth: 17 });
  const old = sim.ledger.craters[0], pending = old.pending;
  api.impact({ ...point, ...PROFILES.raksasa, id: 2, x: point.x + 32 });
  assert.ok(old.pending > 0 && old.pending < pending);
  assert.equal(ctx.craterUniforms.uCraterCount.value, 1);
  const y = ctx.terrain.getGroundY(point.x + 32, point.z);
  api.flush();
  assert.equal(old.pending, 0);
  assert.equal(ctx.craterUniforms.uCraterCount.value, 2);
  assert.equal(ctx.terrain.getGroundY(point.x + 32, point.z), y);
  api.impact({ ...point, ...PROFILES.raksasa, id: 3, x: point.x + 153 });
  api.reset();
  api.render();
  api.flush();
  assert.equal(ctx.craterUniforms.uCraterCount.value, 0);
  assert.equal(api.stats().tiles, 0);
});

test('ground loss removes an entire APILL assembly, not just its lens; late mounts and reset agree', t => {
  const { ctx, api } = road(t);
  const signalized = [100, 800].map((x, id) => ({
    id, x, z: 20, arms: [{ stopX: x, stopZ: 20, stopTx: 0, stopTz: -1, roadWidth: 9 }],
  }));
  const junctionController = { signalized, simTime: 0, getArmVisualState: () => ({ veh: 'g' }), getAuditSnapshot: () => ({}) };
  const sys = buildUnifiedApillSystem({ ctx, scene: ctx.scene, patch: m => m, junctionController });
  const { cantGroup, cabMesh } = sys.groups;
  const g = cantGroup.cells[0], matrices = new Matrix4();
  const pieces = [g.mSteel, g.mDark, g.mAccent, g.mLens, cabMesh];
  const snapshot = pieces.map(m => m.instanceMatrix.array.slice());
  const scaled = (m, i) => { m.getMatrixAt(i, matrices); return matrices.determinant(); };
  api.impact({ ...point, ...PROFILES.besar, x: 100, z: 20 });
  for (const m of pieces) {
    assert.equal(scaled(m, 0), 0);
    assert.ok(scaled(m, 1) > .99);
  }
  assert.ok(sys.attachLandmarkApill(118, 20, 0));
  assert.equal(scaled(cantGroup.extra.mSteel, 0), 0);
  api.impact({ ...point, ...PROFILES.kecil, id: 2, x: 112, z: 18 });
  assert.equal(scaled(cantGroup.extra.mLens, 0), 0);
  api.reset();
  pieces.forEach((m, i) => assert.deepEqual(m.instanceMatrix.array, snapshot[i]));
  assert.ok(scaled(cantGroup.extra.mSteel, 0) > .99);
});
