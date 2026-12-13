import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dopplerTrack, dopplerStep, DOPPLER_SLEW, SOUND_SPEED } from '../src/audio/source-rules.js';

const DT = 0.036;
const run = (secs, pose) => {
  const tr = dopplerTrack(), out = [];
  for (let t = 0; t <= secs; t += DT) { dopplerStep(tr, t, ...pose(t)); out.push({ t, ratio: tr.ratio, delay: tr.delay, rx: tr.rx }); }
  return out;
};
const maxRate = (seq) => Math.max(...seq.slice(1).map((s, i) => Math.abs(Math.log(s.ratio / seq[i].ratio)) / DT));

test('a 50 m/s flyby 310 m overhead follows the textbook Doppler curve', () => {
  const seq = run(40, (t) => [-1000 + 50 * t, 320, 0, 50, 0, 0, 0, 10, 0]);
  const hi = Math.max(...seq.map(s => s.ratio)), lo = Math.min(...seq.map(s => s.ratio));
  // Source-motion Doppler at the start of the pass, 1000 m out: c / (c - v cos(theta)).
  const cos0 = 1000 / Math.hypot(1000, 310);
  assert.ok(Math.abs(hi - SOUND_SPEED / (SOUND_SPEED - 50 * cos0)) < 0.01, `approach ${hi}`);
  assert.ok(lo < 0.9 && lo > 0.85, `recede ${lo}`);
  assert.ok(maxRate(seq) < 0.03, 'a real flyby glides');
});

test('sweeping the camera across an aircraft cannot sweep its pitch like a siren', () => {
  const seq = run(8, (t) => [50 * t, 320, 0, 50, 0, 0, 1800 * Math.sin(t * 4), 120, 900 * Math.cos(t * 3)]);
  assert.ok(maxRate(seq) <= DOPPLER_SLEW + 1e-9, `rate ${maxRate(seq)}`);
  const late = seq.filter(s => s.t > 1);
  assert.ok(Math.max(...late.map(s => s.ratio)) / Math.min(...late.map(s => s.ratio)) < 1.4, 'no octave swings');
});

test('the sound lags the aircraft by its travel time', () => {
  const seq = run(4, (t) => [50 * t, 320, 0, 50, 0, 0, 0, 10, 0]);
  const last = seq.at(-1);
  const x = 50 * last.t, back = x - last.rx;
  assert.ok(Math.abs(Math.hypot(last.rx, 310) - 343 * last.delay) < 0.5, 'emitted where c*delay reaches the ear');
  assert.ok(last.delay > 0.9, `delay ${last.delay}`);
  assert.ok(Math.abs(back - 50 * last.delay) < 1e-6);
});

test('jet and helicopter voices take pitch from the physical track, not the camera ray', () => {
  const s = readFileSync(new URL('../src/audio/spatial-entities.js', import.meta.url), 'utf8');
  assert.match(s, /const doppler = jetTracks\[item\.idx\]\.ratio;/);
  assert.match(s, /const doppler = heliTracks\[item\.idx\]\.ratio;/);
  assert.match(s, /projectEntity\(tr\.rx, tr\.ry, tr\.rz,/);
});

test('vehicles and trains share the physical pitch track', () => {
  const s = readFileSync(new URL('../src/audio/spatial-entities.js', import.meta.url), 'utf8');
  assert.doesNotMatch(s, /343 \/ \(343 - vRad/);
  assert.equal((s.match(/dopplerStep\(/g) || []).length, 4);
});
