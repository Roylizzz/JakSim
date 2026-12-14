import test from 'node:test';
import assert from 'node:assert/strict';
import { initMath } from '../src/core/math.js';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { createMobility } from '../src/disaster/mobility.js';
import { STEP } from '../src/disaster/meteor.js';
import { createParkedGrid } from '../src/sim/parked-cars.js';
import { devastationAround } from '../src/audio/source-rules.js';

function city() {
  const ctx = {
    state: {}, SX0: -4000, SX1: 4000, SZ0: -4000, SZ1: 4000, VEH: [], TRAINS: [],
    WORLD_ANCHORS: { parkedVehicles: [] }, getGroundY: () => 0,
    trafficHazards: { parkedGrid: createParkedGrid(), forecourt: [], release() {} },
  };
  initMath(ctx);
  const rail = new ctx.PL([[-3000, 30], [3000, 30]]);
  ctx.EDGE_TILES = [];
  ctx.analyticalPicker = createAnalyticalPicker(ctx);
  const sim = createSimulation(ctx);
  ctx.disaster = sim;
  sim.install('terrain', {
    waterAt: () => false,
    blocked: (x, z, pad = 0) => sim.ledger.craters.some(c => Math.hypot(x - c.x, z - c.z) < c.crater + pad),
    impact: e => { if (!e.secondary) sim.ledger.craters.push(e); },
  });
  sim.install('debris', {});
  const m = createMobility(ctx, sim);
  sim.install('mobility', m);
  return { ctx, sim, m, rail };
}

test('a train in the swept zone derails and stays down; one outside runs on; reset restores both', () => {
  const { ctx, sim, m, rail } = city();
  const hit = { c: { pl: rail }, dir: 1, h: 3000 + 20, v: 14 };
  const far = { c: { pl: rail }, dir: 1, h: 3000 + 2900, v: 14 };
  ctx.TRAINS.push(hit, far);
  assert.ok(sim.launch('besar', { x: 0, y: 0, z: 0 }, 81));
  for (let i = 0; i < 2400 && !hit._wreck; i++) {
    sim.advanceFrame(STEP);
    for (const t of ctx.TRAINS) m.railGap(t, 120);
  }
  assert.ok(hit._wreck, 'the front derails the train');
  assert.equal(m.railGap(hit, 120), 0, 'a derailed train never moves again');
  assert.equal(hit.v, 0);
  assert.ok(!far._wreck, 'beyond the reach it runs on');
  assert.equal(m.stats().derailed, 1);
  sim.reset();
  assert.equal(hit._wreck, null);
  assert.equal(m.railGap(hit, 120), Infinity);
});

test('the city falls silent where it was flattened, not where it stands', () => {
  const e = { x: 0, z: 0, reach: 400, crater: 60 };
  const sim = { ledger: { impacts: [e] }, wave: () => 1e9,
    pressure: (ev, x, z) => Math.max(0, 1.2 * (1 - Math.hypot(x - ev.x, z - ev.z) / ev.reach)) };
  assert.equal(devastationAround(null, 0, 0, 100), 0);
  assert.equal(devastationAround({ ledger: { impacts: [] } }, 0, 0, 100), 0);
  assert.equal(devastationAround(sim, 0, 0, 50), 1, 'in the bowl: nothing left');
  assert.equal(devastationAround(sim, 2000, 0, 100), 0, 'far away: the city goes on');
  const edge = devastationAround(sim, 330, 0, 120);
  assert.ok(edge > 0 && edge < 1, `partly ruined at the rim of the reach: ${edge}`);
  assert.equal(devastationAround({ ...sim, wave: () => 0 }, 0, 20, 10), 1, 'inside the crater even before the front');
  assert.equal(devastationAround({ ...sim, wave: () => 0 }, 200, 0, 50), 0, 'nothing is dead before the front gets there');
  assert.equal(devastationAround({ ...sim, ledger: { impacts: [{ ...e, secondary: true }] } }, 0, 0, 50), 0, 'fragments do not wipe out districts');
});
