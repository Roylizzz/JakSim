import test from 'node:test';
import assert from 'node:assert/strict';
import { ShaderLib, MeshStandardMaterial } from 'three';
import { createRailDamage } from '../src/disaster/rail-damage.js';
import { createRailCutView } from '../src/disaster/rail-damage-view.js';
import { createWorldDamage } from '../src/disaster/world-damage.js';
import { initStationCommuterSim } from '../src/sim/station-commuter-sim.js';

const line = {
  L: 120,
  at(s) { return [s - 60, 0]; },
  atInto(s, out) { out[0] = s - 60; out[1] = 0; },
};
const gate = { near: () => false, active:false, derail: () => false, onBrake: () => {} };

function fixture() {
  const base = [0, 12, -8].map((y, i) => ({
    y, pl: line, isTunnel: y < 0, r: { id: 'synthetic-track-' + i }, damageSlot: 1 + 40*i,
  }));
  const cuts = new Set(), worldDamage = createWorldDamage(new Map());
  const ctx = { RAILPL: base, getGroundY: () => 0, railCutView: { cut: s => cuts.add(s), reset: () => cuts.clear() } };
  const groundAbsent = (x, z) => Math.hypot(x, z) <= 9;
  const sim = { time: 0, terrain: { blocked: groundAbsent }, blocked: groundAbsent, worldDamage };
  const train = (y, dir) => ({ h: 60 - dir*22, dir, c: { pl: line, yAt: () => y }, v: 8 });
  return { base, cuts, ctx, damage: createRailDamage(ctx, sim), sim, train };
}

test('persistent surface loss gates both directions but never stacked tunnel and viaduct', () => {
  const { cuts, damage, sim, train } = fixture();
  damage.impact({ crater: 9, x: 0, z: 0 });
  damage.step();
  assert.ok(cuts.size > 0 && [...cuts].every(s => s < 41));
  sim.terrain.blocked = sim.blocked = () => false; // transient hazard expired
  sim.time += 400;
  for (const dir of [-1, 1]) {
    assert.ok(Number.isFinite(damage.gap(train(0, dir), 24, gate)));
    assert.equal(damage.gap(train(12, dir), 24, gate), Infinity);
    assert.equal(damage.gap(train(-8, dir), 24, gate), Infinity);
  }
  damage.reset();
  sim.worldDamage.reset();
  assert.equal(cuts.size, 0);
  assert.equal(damage.gap(train(0, 1), 24, gate), Infinity);
});

test('rift loss reuses the same track owner after rebuilding the draw atlas', () => {
  const { base, cuts, ctx, damage, sim, train } = fixture();
  sim.quake = { rifts: () => [{ ax:0, bx:0, az:-20, bz:20, hw:2 }], blocked: (x, z) => Math.abs(x) < 2 };
  damage.stepQuake();
  assert.ok(cuts.size > 0);
  const replayed = new Set();
  ctx.RAILPL = base.slice();
  ctx.railCutView = { cut: s => replayed.add(s), reset: () => replayed.clear() };
  assert.ok(Number.isFinite(damage.gap(train(0, 1), 24, gate)));
  assert.equal(damage.gap(train(12, 1), 24, gate), Infinity);
  assert.deepEqual(replayed, cuts);
});

test('rail colour and shadows read and clear the same physical span mask', () => {
  const ctx = { SH: {} }, view = createRailCutView(ctx, 4, 513);
  const mat = new MeshStandardMaterial();
  view.patch(mat);
  const depth = view.depth();
  const compile = (m, id) => {
    const { vertexShader, fragmentShader } = ShaderLib[id];
    const s = { vertexShader, fragmentShader, uniforms: {} };
    m.onBeforeCompile(s);
    assert.match(s.vertexShader, /vRailCut = vec2\(aRoad2\.y, aUvW\.x\)/);
    assert.match(s.fragmentShader, /texture2D\(uRailCut, railUV\)\.r > 0\.5\) discard/);
    return s.uniforms;
  };
  const color = compile(mat, 'standard'), shadow = compile(depth, 'depth');
  assert.equal(color.uRailCut, shadow.uRailCut);
  assert.equal(color.uRailCutHeight.value, 3);
  view.cut(502);
  assert.equal(color.uRailCut.value.image.data[502], 255);
  assert.equal(shadow.uRailCutActive.value, 1);
  assert.equal(ctx.SH.damageDirty, true);
  view.reset();
  assert.equal(color.uRailCut.value.image.data[502], 0);
  assert.equal(shadow.uRailCutActive.value, 0);
});

test('wrecked train riders do not teleport when station fallback times out', () => {
  const prev = globalThis.window;
  try {
    globalThis.window = {};
    const car = { id:0, _headX:9, _headY:2, _headZ:1, _wreck:{} };
    const ctx = { state:{}, TRAINS:[car], disasterMobility:{ danger:() => true } };
    const rail = initStationCommuterSim(ctx);
    rail.beginRailFrame(ctx.TRAINS);
    const p = { x:0, y:0, z:0, st:'riding_rail', stT:-50, railTrainId:0,
      railStation:{ id:'dummy', platX:100, platZ:0, yPlat:1 } };
    rail.stepRailPed(p, .1, () => 0, () => 1);
    assert.equal(p.st, 'riding_rail');
    assert.equal(p.stT, -50);
    assert.deepEqual([p.x,p.y,p.z], [9,2,1]);
  } finally { globalThis.window = prev; }
});
