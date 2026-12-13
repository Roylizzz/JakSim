import test from 'node:test';
import assert from 'node:assert/strict';
import { createFrameCadence } from '../src/loop/frame-cadence.js';

test('phase survives fractional refresh rates without halving FPS', () => {
  for (const hz of [20, 30, 60, 72, 75, 90, 120, 144, 165, 240]) {
    for (const cap of [30, 60]) {
      const c = createFrameCadence();
      let frames = 0;
      for (let i = 0; i < 10 * hz; i++) {
        if (c.accept(i * 1000 / hz, cap)) frames++;
      }
      assert.equal(frames, 10 * Math.min(hz, cap), hz + ' Hz @ ' + cap);
    }
  }
});

test('pause, bypass and long stalls do not leave render debt', () => {
  const c = createFrameCadence();
  assert.ok(c.accept(0, 60));
  assert.ok(!c.accept(8, 60));
  assert.ok(c.accept(2012, 60));
  assert.ok(!c.accept(2018, 60));
  assert.ok(c.accept(2020, 0));
  assert.ok(c.accept(2021, 60));
  c.reset();
  assert.ok(c.accept(2022, 60));
});

test('cadence measures submitted intervals, including a hitch, excluding pause', () => {
  const c = createFrameCadence();
  for (let i = 0; i < 10; i++) assert.equal(c.record(i * 50), 0);
  assert.equal(c.record(500), 50);
  assert.equal(c.record(1100), 600);
  c.reset();
  assert.equal(c.record(10000), 0);
  let interval;
  for (let i = 1; i <= 30; i++) interval = c.record(10000 + i * 1000 / 60);
  assert.ok(Math.abs(interval - 1000 / 60) < 1e-6);
});
