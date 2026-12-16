import { createLastWave, lastWaveTime } from '../src/disaster/meteor-dust.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, InstancedMesh, Scene } from 'three';
import { createDebris } from '../src/disaster/debris.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { createVegetation, treeResponse } from '../src/disaster/vegetation.js';
import { wrapSharedGeometry } from '../src/world/tile-stream-manager.js';
import { createTreeWind } from '../src/world/vegetation/tree-wind.js';

const angsana = { name: 'angsana', r: .34, flex: 1, H: 11, bark: [.40, .35, .30] };
const event = { x: 0, z: 0, vx: 0, vz: 0, reach: 100, speed: 10, time: 0, strength: 1, seed: 424 };

function park(t, positions) {
  const wind = createTreeWind(), base = new BoxGeometry(), pieces = [];
  wind.isPark = () => false;
  const tile = { minX: 0, maxX: 110, minZ: 0, maxZ: 10, nearBySp: new Map(), farBySp: new Map() };
  const ctx = {
    treeWind: wind, TREE_TILES: [tile], TREES: [], SPEC: [angsana], hj: () => .5,
    getGroundY: () => 0, terrain: { getBaseY: () => 0 }, SH: {}, U: { uCityOn: { value: 1 } },
    state: {}, resources: createResourceRegistry(), analyticalPicker: { setSupportedHeight() {} },
  };
  function meshes(count) {
    return Array.from({ length: 2 }, () => {
      const mesh = new InstancedMesh(wrapSharedGeometry(base), undefined, count);
      mesh.instanceMatrix.array = null;
      return mesh;
    });
  }
  function grow(xs) {
    const first = ctx.TREES.length;
    for (const x of xs) {
      const i = ctx.TREES.length;
      wind.add(tile, 0, i, i + 3);
      ctx.TREES.push(Object.freeze([x, 0, 0, 0, 1, 0, .08]));
    }
    const count = ctx.TREES.length;
    tile.nearBySp.set(0, { meshes: meshes(count) });
    tile.farBySp.set(0, { meshes: meshes(count) });
    wind.bindCity(0, meshes(count + 3));
    wind.bindTile(tile, 0);
    wind.onGrowth?.(first);
  }
  grow(positions);
  const sim = createSimulation(ctx);
  sim.install('debris', { spawn(piece) { pieces.push(piece); return true; } });
  const veg = createVegetation(ctx, sim);
  sim.install('vegetation', veg);
  function advance(time) {
    sim.time = time;
    veg.step(1 / 60);
    veg.render(0);
  }
  t.after(() => sim.dispose());
  return { sim, ctx, wind, tile, batch: tile.wind.get(0), pieces, veg, advance, grow };
}

test('radial arrival, reversible sway, lasting branch loss and root failure hit both tile LODs and overview', t => {
  const { sim, ctx, wind, tile, batch, pieces, veg, advance } = park(t, [40, 20, 80, 101, 15]);
  wind.culled.add(ctx.TREES[4]);
  ctx.TREE_TILES.push({ minX: 1300, get wind() { assert.fail('remote tile visited'); } });
  veg.impact(event);
  ctx.TREE_TILES.length = 0;
  advance(1.99);
  assert.equal(sim.ledger.trees.size, 0);
  assert.equal(batch.attr, undefined);
  advance(2);
  assert.equal(sim.ledger.trees.get('tree:1').fallen, true);
  assert.deepEqual(pieces.map(p => p.material), ['wood', 'foliage']);
  assert.ok(pieces.every(p => p.vx > 0 && p.sx > 0 && p.sy > 0 && p.sz > 0));
  advance(4);
  assert.equal(sim.ledger.trees.get('tree:0').fallen, false);
  advance(8);
  assert.equal(sim.ledger.trees.size, 2);
  assert.equal(wind.clock.value, 8);
  assert.equal(ctx.SH.needStatic, true);
  assert.equal(ctx.SH.damageDirty, true);
  assert.deepEqual([0, 1, 2, 3, 4].map(i => batch.attr.getW(i)), [2, -1, 1, 0, 0]);
  assert.deepEqual(batch.city.attr.array.slice(12), batch.attr.array);
  for (const mesh of batch.meshes) assert.equal(mesh.geometry.attributes.aTreePulse, batch.attr);
  const version = batch.attr.version;
  advance(300);
  assert.equal(batch.attr.version, version);
  assert.equal(veg.stats().fronts, 0);
  ctx.TREE_TILES.push(tile);
  veg.impact({ ...event, time: 300, x: 20 });
  advance(300);
  assert.equal(batch.attr.version, version, 'a fallen tree cannot topple twice');
});

test('species, anchorage, existing damage and planter root volume shift failure thresholds monotonically', () => {
  const banyan = { ...angsana, r: .75, flex: .6 };
  for (let i = 1; i <= 100; i++) {
    const load = i / 100;
    const response = (s, scale = 1, roof = false, roots = .5, broken = false) =>
      treeResponse(s, load, scale, roof, roots, broken);
    const a = response(angsana), b = response(banyan);
    assert.ok(a.bend >= b.bend);
    assert.ok(!b.fallen || a.fallen);
    assert.ok(!a.fallen || response(angsana, 1, true).fallen);
    assert.ok(!a.fallen || response(angsana, 1, false, .2).fallen);
    assert.ok(!a.fallen || response(angsana, 1, false, .5, true).fallen);
  }
  assert.equal(treeResponse(angsana, .6, 1, false, .5).fallen, true);
  assert.equal(treeResponse(banyan, .6, 1, false, .5).fallen, false);
});

test('Stage 1 rebinding preserves falls, new planting catches up, reset restores static geometry on replay', t => {
  const { ctx, sim, wind, veg, advance, batch, grow, pieces } = park(t, [0]);
  ctx.getGroundY = () => -5;
  sim.ledger.impacts.push(event);
  veg.impact(event);
  advance(0);
  assert.equal(batch.attr.getW(0), -6);
  assert.ok(batch.attr.getX(0) > 0);
  advance(12);
  grow([10]);
  assert.equal(batch.attr.getW(0), -6);
  advance(13);
  assert.equal(batch.attr.getW(1), -6);
  assert.deepEqual(batch.city.attr.array.slice(12), batch.attr.array);
  assert.equal(pieces.length, 2, 'no stale debris bursts on late hydration');
  for (let i = 0; i < 2; i++) {
    const g = batch.meshes[0].geometry, { index, attributes, userData } = g;
    const { disposeIdle } = userData;
    sim.reset();
    assert.equal(g.index, index);
    assert.equal(g.attributes, attributes);
    assert.equal(g.dispose, disposeIdle);
    assert.equal(g.attributes.aTreePulse.getW(0), 0);
    assert.equal(wind.clock.value, 0);
    assert.equal(batch.attr, null);
    assert.equal(batch.city.attr, null);
    assert.equal(sim.ledger.trees.size, 0);
    veg.impact(event);
    advance(0);
    assert.equal(batch.attr.getW(0), -6);
    assert.deepEqual(pieces.slice(-2), pieces.slice(0, 2));
  }
  veg.dispose();
  assert.equal(ctx.resources.getSummary().scopeCount, 0);
  assert.equal(wind.onGrowth, null);
});

test('dense groves bound shared debris requests and a full physics pool never suppresses ledger damage', t => {
  const { sim, veg, advance } = park(t, Array.from({ length: 512 }, (_, i) => i / 64));
  let calls = 0;
  sim.debris.spawn = () => { calls++; return false; };
  veg.impact(event);
  for (let i = 0; i < 60; i++) advance(i / 60);
  assert.equal(veg.stats().fallen, 512);
  assert.equal(veg.stats().debris, 0);
  assert.ok(calls > 0 && calls <= 48);
});

test('shared debris physics accepts vegetation pieces, settles them once and resets alongside the tree', async t => {
  const { sim, ctx, veg, advance } = park(t, [0]);
  ctx.scene = new Scene();
  sim.install('debris', await createDebris(ctx, sim));
  sim.ledger.impacts.push(event);
  veg.impact(event);
  advance(0);
  assert.equal(sim.debris.stats().active, 2);
  for (let i = 1; i <= 600; i++) {
    sim.time = i / 60;
    sim.debris.step(1 / 60);
  }
  assert.deepEqual(sim.ledger.debris.map(p => p.material).sort(), ['foliage', 'wood']);
  assert.ok(sim.ledger.debris.every(p => p.entityId === 'tree:0' && p.x > 0));
  sim.reset();
  assert.equal(sim.ledger.debris.length, 0);
  assert.equal(sim.ledger.trees.size, 0);
  assert.equal(ctx.U.uCityOn.value, 0);
});

test('outward gust bends the outer canopy without changing the damage ledger and recasts after recovery', t => {
  const { ctx, sim, batch, veg, advance } = park(t, [105, 124]);
  veg.impact(event);
  advance(10.49);
  assert.equal(batch.attr, undefined);
  advance(10.5);
  assert.ok(batch.attr.getX(0) > .2);
  assert.equal(batch.attr.getZ(0), 10.5);
  assert.equal(batch.attr.getW(0), 1);
  assert.equal(batch.city.attr.getX(3), batch.attr.getX(0));
  advance(15);
  assert.equal(batch.attr.getW(1), 0);
  assert.equal(sim.ledger.trees.size, 0);
  assert.ok(ctx.SH.needStatic && ctx.SH.damageDirty);
});

test('only the primary meteor roll finishes weakened roots, preserving spring time and debris budget', t => {
  const { sim, veg, advance, pieces, batch } = park(t, [5, 27, 79]);
  const e = { ...event, energy: undefined, size: 'kecil', crater: 19, reach: 105 };
  const wave = createLastWave(e), crest = lastWaveTime(wave, 27);
  sim.ledger.impacts.push(e);
  veg.impact(e);
  advance(sim.arrival(e, 27) + .001);
  const tree = sim.ledger.trees.get('tree:1');
  assert.ok(tree.broken && !tree.fallen);
  const z = batch.attr.getZ(1), count = pieces.length;
  assert.ok(batch.attr.getX(1) > 0);
  advance(crest - .001);
  assert.equal(tree.fallen, false);
  advance(crest + .001);
  assert.equal(tree.fallen, true);
  assert.equal(tree.lastWaveAt, crest);
  assert.equal(batch.attr.getZ(1), z);
  assert.equal(batch.attr.getW(1), batch.city.attr.getW(4));
  assert.equal(pieces.length, count);
  advance(9);
  assert.equal(veg.stats().fronts, 0);
  assert.equal(sim.ledger.trees.size, 2);
  assert.equal(sim.ledger.trees.get('tree:0').lastWaveAt, undefined);
  sim.reset();
  veg.impact({ ...e, secondary: true });
  advance(9);
  assert.equal(sim.ledger.trees.get('tree:1').fallen, false);
});

test('meteor thermal zone: trees catch inside the shared radius, standing or felled, never beyond it', async t => {
  const { meteorThermalRadius } = await import('../src/disaster/energy.js');
  const xs = Array.from({ length: 22 }, (_, i) => 6 + i * 5);
  const { sim, veg, advance } = park(t, xs);
  const fires = [];
  sim.install('effects', { igniteFuel(x, y, z, r, life, roll, kind) { fires.push({ x, kind }); return true; } });
  // energy: earlier tests cache energyOf() on the shared event object.
  const e = { ...event, energy: undefined, id: 1, x: -40, crater: 49, depth: 15, reach: 260, size: 'besar', strength: .55, vy: -100 };
  veg.impact(e);
  for (let time = .1; time < 12; time += .1) advance(time);
  const thermR = meteorThermalRadius(e);
  assert.ok(fires.length > 2, `fires ${fires.length}`);
  assert.ok(fires.every(f => Math.abs(f.x - e.x) < thermR && f.kind === 'tree'), `beyond ${thermR}: ${fires.map(f => f.x)}`);
  // Intact trees (no break, no fall) used to be skipped before the fire roll.
  const intact = fires.filter(f => !sim.ledger.trees.has(`tree:${xs.indexOf(f.x)}`));
  assert.ok(intact.length > 0, 'an intact standing tree in the thermal zone catches');
});
