import assert from 'node:assert/strict';
import test from 'node:test';
import { initMath } from '../src/core/math.js';
import { createPedestrianEvacuation } from '../src/disaster/npc-evacuation.js';

function fixture({ blocked = false, midBlock = false } = {}) {
  const ctx = {}; initMath(ctx);
  const line = (x, y, kind) => ({ kind, pl: new ctx.PL([[x, 0], [y, 0]]), out: [[], []] });
  const seg = line(10, midBlock ? 40 : 20, 'sidewalk'), xw = line(20, 30, 'xw'), safe = line(30, 65, 'sidewalk');
  xw.xw = { activePeds: 0 };
  if (midBlock) {
    seg.midXws = [{ s: 10, xwSeg: xw, enterEnd: 0 }];
    xw.midExit = [null, { seg: safe, s: 0 }];
  } else {
    seg.out[1].push({ seg: xw, enterEnd: 0 });
    xw.out[1].push({ seg: safe, enterEnd: 0 });
  }
  const threat = { x: 0, z: 0 }, p = { id: 8, x: midBlock ? 16 : 20, y: 0, z: 0, seg, s: midBlock ? 6 : 10, d: 1, v: 1.6 };
  const sim = { time: 0, blocked: (x, z, pad) => blocked && x + pad > 22 && x - pad < 28 };
  const control = { clear: false, demands: 0, shaky: false, reactTicks: 0 };
  const canCross = () => { control.demands++; return control.clear; };
  const clearPath = (x, z, u, v, pad) =>
    Array.from({ length: 60 }, (_, i) => x + (u - x) * (i + 1) / 60).every(s => !sim.blocked(s, z, pad));
  const danger = (x) => control.shaky ? { quake: true } : x < 45 ? threat : null;
  const npc = createPedestrianEvacuation({ sim, danger, clearPath,
    react(_p, _dt, e) { if (e.quake) control.reactTicks++; return !!e.quake; } });
  const tick = n => {
    for (let i = 0; i < n; i++) {
      sim.time += 0.05;
      const old = p.x;
      xw.xw.activePeds = 0;
      npc.step(p, 0.05, danger(p.x), () => 0, canCross);
      assert.ok(Math.abs(p.x - old) < 0.25, 'no abrupt position jump');
    }
  };
  return { npc, p, control, tick };
}

test('zebra-only exit waits on red then crosses and counts arrival only at safety', () => {
  const { npc, p, control, tick } = fixture();
  tick(40);
  assert.equal(p.x, 20);
  assert.equal(npc.status(p), 'waiting');
  assert.ok(control.demands > 0);
  assert.equal(npc.stats().arrived, 0);
  control.clear = true;
  tick(400);
  assert.ok(p.x >= 45);
  assert.equal(npc.status(p), 'arrived');
  assert.equal(npc.stats().arrived, 1);
});

test('rubble-severed zebra is not a valid exit and not counted as arrival', () => {
  const { npc, p, control, tick } = fixture({ blocked: true });
  control.clear = true;
  tick(200);
  assert.equal(p.x, 20);
  assert.equal(npc.status(p), 'trapped');
  assert.equal(control.demands, 0);
  assert.equal(npc.stats().arrived, 0);
});

test('midblock crossing and evacuation remain connected after the shaking pose', () => {
  const { npc, p, control, tick } = fixture({ midBlock: true });
  control.shaky = true;
  tick(45);
  assert.equal(p.x, 16);
  assert.equal(control.reactTicks, 45);
  assert.equal(npc.status(p), 'reacting');
  control.shaky = false;
  control.clear = true;
  tick(400);
  assert.ok(p.x >= 45);
  assert.equal(npc.stats().arrived, 1);
  npc.reset();
  assert.equal(npc.status(p), undefined);
  assert.equal(npc.stats().arrived, 0);
});
