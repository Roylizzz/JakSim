import test from 'node:test';
import assert from 'node:assert/strict';
import { ambientWind, curlNoise, windShear } from '../src/disaster/effects.js';

test('turbulence is spatially coherent and divergence-free, not a private swirl per puff', () => {
  const v = (x, z, t = 30) => curlNoise(x, z, t, 1, [0, 0]);
  let near = 0, far = 0, n = 0;
  for (let i = 0; i < 200; i++) {
    const x = (i * 97.3) % 3000 - 1500, z = (i * 61.7) % 3000 - 1500;
    const a = v(x, z), b = v(x + 4, z + 3), c = v(x + 700, z - 450);
    near += Math.hypot(a[0] - b[0], a[1] - b[1]);
    far += Math.hypot(a[0] - c[0], a[1] - c[1]);
    n++;
    // Plan divergence of the curl field is zero (finite difference).
    const h = .5, div = (v(x + h, z)[0] - v(x - h, z)[0] + v(x, z + h)[1] - v(x, z - h)[1]) / (2 * h);
    assert.ok(Math.abs(div) < 1e-3, `divergence ${div}`);
  }
  assert.ok(near / n < .1 * far / n, `neighbours share an eddy: near ${near / n} far ${far / n}`);
  // It evolves slowly: the same spot a second later barely changes.
  const a = v(120, -40, 10), b = v(120, -40, 11);
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < .2);
});

test('smoke drifts in metres per second of real air, sheared gently with height', () => {
  assert.ok(ambientWind(1) > 2 && ambientWind(1) < 5, `typical breeze ${ambientWind(1)} m/s`);
  assert.ok(ambientWind(2.8) < 8);
  assert.ok(windShear(10) >= .99 && windShear(10) <= 1.01);
  assert.ok(windShear(100) > 1.25 && windShear(100) < 1.5);
  assert.ok(windShear(624) < 2, `624 m sees ${windShear(624)}x, not 3.4x`);
  for (let h = 0; h < 3000; h += 50) assert.ok(windShear(h + 50) >= windShear(h));
});
