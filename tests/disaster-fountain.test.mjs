import './meteor-fixed-flight.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferAttribute, BufferGeometry, Scene } from 'three';
import { initMath } from '../src/core/math.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { addFountainBasin, basinUniforms, markBasinWater, setDryBasins } from '../src/disaster/fountain-basins.js';
import { createTerrain } from '../src/disaster/terrain.js';
import { createTerrainEngine } from '../src/world/terrain-engine.js';
import { createSimulation } from '../src/disaster/simulation.js';

const box = (x0, z0, x1, z1) => [[x0,z0], [x1,z0], [x1,z1], [x0,z1]];
const small = { x:0, z:0, y:0.6, crater:19, depth:6, time:0, id:1, seed:63, water:true };
function fixture(t) {
  const terrain = createTerrainEngine({ mode: 'flat' });
  const lake = { x0:94, x1:126, z0:-16, z1:16, rings:[box(94,-16,126,16)], y:-.55 };
  const ctx = { terrain, getGroundY: terrain.getGroundY, scene: new Scene(),
    waterSurfaces: [lake], resources: createResourceRegistry() };
  initMath(ctx);
  const rubble = [], sim = { time: 0, ledger: { craters: [] }, debris: { spawn: p => rubble.push(p) } };
  const basin = addFountainBasin(ctx, [box(-65,-7,65,11)], .6);
  const other = addFountainBasin(ctx, [box(-65,25,65,30)], .65, { foundation: false });
  const api = createTerrain(ctx,sim);
  t.after(() => api.dispose());
  return { api, ctx, sim, rubble, basin, other };
}

test('center hit drains the whole contained basin, including the old sheet outside the crater', t => {
  const { api, ctx, sim, rubble } = fixture(t);
  assert.equal(api.waterY(0,0), .6);
  assert.equal(api.waterY(55,0), .6);
  api.impact(small);
  api.flush();
  sim.time = 40;
  api.render();
  assert.equal(api.stats().wetTiles, 0);
  assert.equal(api.waterAt(0,0), false);
  assert.equal(api.waterAt(55,0), false);
  assert.equal(api.waterY(0,28), .65);
  assert.equal(basinUniforms(ctx).uDryBasins.value[0], 1);
  assert.ok(rubble.length > 0 && rubble.length <= 4);
  assert.ok(rubble.every(p => p.material === 'masonry' && Math.abs(p.x) < 19 && p.y >= .6));
  const count = rubble.length;
  api.impact({ ...small, id:2, time:40 });
  assert.equal(rubble.length, count, 'already excavated coping is not spawned again');
  api.reset();
  assert.equal(api.waterY(55,0), .6);
  assert.equal(basinUniforms(ctx).uDryBasins.value[0], 0);
});

test('edge hit breaches long coping even with every ring vertex outside the crater; natural lake still fills', t => {
  const { api, sim, rubble } = fixture(t);
  api.impact({ ...small, z:-16, water:false, y:0 });
  assert.equal(api.waterAt(55,0), false);
  assert.ok(rubble.some(p => p.z === -7));
  api.impact({ ...small, id:2, x:110, y:-.55 });
  api.flush();
  assert.ok(api.stats().wetTiles > 0);
  sim.time = 40;
  api.render();
  assert.ok(Math.abs(api.waterY(110,0) + .55) < 1e-5);
});

test('signed per-vertex basin identity does not affect adjacent generic water attributes', t => {
  const { ctx, basin, other } = fixture(t);
  const geometry = new BufferGeometry();
  geometry.setAttribute('aRoad2', new BufferAttribute(new Float32Array([0,1,0,1,0,1]), 2));
  assert.equal(markBasinWater(geometry, basin), geometry);
  assert.deepEqual([...geometry.attributes.aRoad2.array], [-1,1,-1,1,-1,1]);
  assert.equal(other, -2);
  setDryBasins(ctx, [0,31,32,127,128,1023]);
  const words = basinUniforms(ctx).uDryBasins.value;
  assert.equal(words[0], 0x80000001);
  assert.equal(words[1], 1);
  assert.equal(words[3], 0x80000000);
  assert.equal(words[4], 1);
  assert.equal(words.at(-1), 0x80000000);
});

test('a full meteor flight couples a contained wet contact to soil, but keeps open-water impacts wet', t => {
  const { api, ctx } = fixture(t);
  Object.assign(ctx, { SX0:-5000, SZ0:-5000, SX1:5000, SZ1:5000,
    analyticalPicker: { buildingsInBox() {}, setSupportedHeight() {} } });
  const sim = createSimulation(ctx);
  // Keep test worlds isolated; physical terrain behavior is tested above.
  sim.install('terrain', { waterAt:api.waterAt, waterY:api.waterY, containedWaterAt:api.containedWaterAt });
  sim.install('debris', {});
  t.after(() => sim.dispose());
  for (const [x, y, contained] of [[0,.6,true], [110,-.55,false]]) {
    assert.ok(sim.launch('kecil', { x, z:0, y }, 63));
    sim.advanceFrame(5);
    const hit = sim.ledger.impacts.find(e => !e.secondary);
    assert.ok(hit);
    assert.equal(!!hit.basinWater, contained);
    assert.equal(!!hit.water, !contained);
    assert.equal(hit.energy.thermal > 0, contained);
    sim.reset();
  }
});

test('streamed basins join the live index after preparation and reuse their damage identity on replay', t => {
  const { api, ctx, rubble } = fixture(t);
  assert.equal(api.waterY(-80,-90), null);
  const rings = [box(-85,-95,-75,-85)];
  const code = addFountainBasin(ctx, rings, .86, { id:'streamed-basin' });
  assert.ok(code < 0);
  assert.equal(api.waterY(-80,-90), .86);
  assert.equal(api.containedWaterAt(-80,-90), true);
  const count = ctx.waterSurfaces.length;
  assert.equal(addFountainBasin(ctx, structuredClone(rings), .86, { id:'streamed-basin' }), code);
  assert.equal(ctx.waterSurfaces.length, count);
  api.impact({ ...small, id:2, x:-80, z:-90, y:.86 });
  assert.equal(api.waterY(-80,-90), null);
  assert.ok(rubble.length > 0);

  api.impact({ ...small, id:3, x:95, z:90, y:0, water:false });
  const before = rubble.length;
  const late = addFountainBasin(ctx, [box(90,85,100,95)], .86, { id:'late-over-cut' });
  api.render();
  assert.equal(api.waterY(95,90), null);
  assert.equal(rubble.length, before, 'no new rubble or impact when an already-dry basin streams in');
  assert.ok(basinUniforms(ctx).uDryBasins.value[0] & (1 << (-late - 1)));
  api.reset();
  assert.equal(api.waterY(-80,-90), .86);
  assert.equal(api.waterY(95,90), .86);
});
