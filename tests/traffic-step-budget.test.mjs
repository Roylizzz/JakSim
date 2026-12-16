import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = rel => fs.readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');

test('every traffic step dt fits the integrator clamp in stepTraffic', () => {
  const loop = read('src/loop/frame-loop.js');
  const m = loop.match(/const trStep = ([^;]+);/);
  assert.ok(m, 'trStep expression not found in frame-loop.js');
  const steps = [...m[1].matchAll(/\(\s*1\s*\/\s*(\d+)\s*\)/g)].map(x => 1 / Number(x[1]));
  assert.ok(steps.length >= 3, `expected overview, mobile and desktop rates, got ${m[1]}`);
  const traffic = read('src/sim/traffic.js');
  const clamp = traffic.match(/const eDt = Math\.min\(([\d.]+), dt\)/);
  assert.ok(clamp, 'eDt clamp not found in stepTraffic');
  for (const s of steps) assert.ok(s <= Number(clamp[1]), `step ${s} exceeds the ${clamp[1]} s integrator clamp`);
  assert.match(loop, /_sim\.trOverview\s*=\s*[^\n]*ppmNow < [\d.]+/, 'overview hysteresis flag must be gated on ppmNow');
  assert.match(m[1], /(?:\bppmNow < [\d.]+|_sim\.trOverview)\s*\?\s*\(1 \/ 5\)/, 'overview zoom must keep the reduced-rate step');
});

test('the overview step keeps full physics: no reduced tier for visible edges', () => {
  const traffic = read('src/sim/traffic.js');
  assert.match(traffic, /if \(inView\(e\.midX, e\.midZ, 160\)\) \{\s*e\._vis = true;\s*e\._visTick = simTick;\s*_visEdges\.push\(e\);/);
});
