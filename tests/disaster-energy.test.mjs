import test from 'node:test';
import assert from 'node:assert/strict';
import { arrival, dustArrival, frontRadius, impactEnergy, peakPressure } from '../src/disaster/energy.js';
import { PROFILES } from '../src/disaster/meteor.js';

const strike = (size, o = {}) => ({ ...PROFILES[size], x: 0, y: 0, z: 0, vx: 0, vy: -1, vz: 0, strength: 1, ...o });
const SIZES = ['kecil', 'besar', 'raksasa'];

test('the three sizes do not share one pressure curve at the same relative distance', () => {
  for (const f of [.1, .25, .5, .75]) {
    const [k, b, g] = SIZES.map(s => { const e = strike(s); return peakPressure(e, e.reach * f, 0); });
    assert.ok(k < b && b < g, `at ${f} reach: ${k.toFixed(3)} / ${b.toFixed(3)} / ${g.toFixed(3)}`);
  }
  // A giant keeps a larger share of its peak further out (flatter decay).
  const share = s => { const e = strike(s); return peakPressure(e, e.reach * .6, 0) / peakPressure(e, 1, 0); };
  assert.ok(share('raksasa') > share('kecil') * 1.5);
});

test('every channel grows with size; water kills heat and damps the ground and ejecta', () => {
  const [k, b, g] = SIZES.map(s => impactEnergy(strike(s)));
  for (const c of ['seismic', 'peak', 'duration', 'wind', 'thermal', 'ejecta', 'travel']) {
    assert.ok(k[c] < b[c] && b[c] < g[c], `${c}: ${k[c]} / ${b[c]} / ${g[c]}`);
  }
  const wet = impactEnergy(strike('besar', { water: true }));
  assert.equal(wet.thermal, 0);
  assert.ok(wet.seismic < b.seismic && wet.ejecta < b.ejecta);
  // A grazing strike couples less into the rock and throws less than a steep one.
  const graze = impactEnergy(strike('besar', { vx: 10, vy: -1 })), steep = impactEnergy(strike('besar', { vx: 1, vy: -10 }));
  assert.ok(graze.seismic < steep.seismic && graze.ejecta < steep.ejecta);
  // ...and drives its blast downrange harder.
  const e = strike('besar', { vx: 10, vy: -1 });
  assert.ok(peakPressure(e, 120, 0) > peakPressure(e, -120, 0));
});

test('the front leaves violently, decelerates, and a giant takes longer to spread', () => {
  for (const s of SIZES) {
    const e = strike(s), T = impactEnergy(e).travel;
    const early = frontRadius(e, .05 * T) / (.05 * T), late = (frontRadius(e, T) - frontRadius(e, .95 * T)) / (.05 * T);
    assert.ok(early > late * 3, `${s}: early ${early.toFixed(0)} m/s vs late ${late.toFixed(0)} m/s`);
    assert.ok(Math.abs(frontRadius(e, arrival(e, e.reach * .7)) - e.reach * .7) < 1e-6, 'arrival inverts the front');
  }
  const time = s => { const e = strike(s); return arrival(e, e.reach); };
  assert.ok(time('kecil') < time('besar') && time('besar') < time('raksasa'));
});

test('pressure, blast wind and dust do not end together', () => {
  for (const s of SIZES) {
    const e = strike(s), E = impactEnergy(e), d = e.reach * .5;
    const front = arrival(e, d), pressureEnds = front + E.duration, windEnds = front + E.duration * 3;
    const dust = dustArrival(e, d);
    assert.ok(dust > front, `${s}: dust ${dust} after front ${front}`);
    assert.ok(pressureEnds < windEnds);
    assert.ok(dust !== pressureEnds && dust !== windEnds);
  }
});
