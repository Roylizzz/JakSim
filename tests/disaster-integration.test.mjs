import './meteor-fixed-flight.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, OrthographicCamera, Vector4 } from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { initMath } from '../src/core/math.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { systems } from '../src/disaster/systems.js';
import { createParkedGrid } from '../src/sim/parked-cars.js';
import { createTerrainEngine } from '../src/world/terrain-engine.js';
import { createTreeWind } from '../src/world/vegetation/tree-wind.js';

test('production system order: three seeded strikes across reset, fixed physics, no accumulated scopes or roots', async t => {
  const terrain = createTerrainEngine({ mode: 'flat' });
  const ctx = {
    terrain, getGroundY: terrain.getGroundY, resources: createResourceRegistry(),
    scene: new Scene(), state: { cam: new OrthographicCamera() }, CAM: { cur: { x: 0, z: 0 } },
    GRADE: { uniforms: { uImpactParams: { value: new Vector4() }, uEntryLight: { value: new Vector4() },
      uImpactFront: { value: new Vector4() }, uEntryFlow: { value: new Vector4() } } },
    SX0: -1000, SZ0: -1000, SX1: 1000, SZ1: 1000, CFG: {}, treeWind: createTreeWind(),
    VEH: [], TRAINS: [], TREE_TILES: [], EDGE_TILES: [], WORLD_ANCHORS: { parkedVehicles: [] },
    trafficHazards: { parkedGrid: createParkedGrid(), forecourt: [] },
  };
  initMath(ctx);
  const source = Object.freeze({ id: 'owner', h: 28, _ring: [[-10,-10],[10,-10],[10,10],[-10,10]] });
  ctx.addFeat('b', source, [0,0], 28);
  ctx.analyticalPicker = createAnalyticalPicker(ctx);
  const sim = createSimulation(ctx);
  for (const [name, factory] of Object.entries(systems)) sim.install(name, await factory(ctx, sim));
  t.after(() => sim.dispose());
  const baseline = ctx.resources.getSummary(), roots = ctx.scene.children.length;
  let expected;
  for (const cadence of [1, 2, 3]) {
    assert.ok(sim.launch('kecil', { x: 0, y: 28, z: 0 }, 419));
    for (let i = 0; i < 480; i += cadence) sim.advanceFrame(cadence / 60);
    const event = sim.ledger.impacts.find(e => !e.secondary);
    assert.equal(event.fid, 0);
    assert.ok(ctx.getGroundY(event.x,event.z) < -4);
    assert.ok(sim.ledger.entities.get('owner').state >= 2);
    assert.ok(sim.ledger.debris.length);
    const actual = JSON.stringify([sim.ledger.impacts, [...sim.ledger.entities], sim.ledger.debris]);
    if (expected) assert.equal(actual, expected);
    expected = actual;
    sim.reset();
    assert.equal(ctx.getGroundY(event.x,event.z), 0);
    assert.equal(sim.stats().debris.active, 0);
    assert.deepEqual(ctx.resources.getSummary(), baseline);
    assert.equal(ctx.scene.children.length, roots);
    assert.equal(ctx.FT[0].rec, source);
  }
  sim.dispose();
  assert.equal(ctx.resources.getSummary().scopeCount, 0);
  assert.equal(ctx.scene.children.length, 0);
});
