import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Vector4 } from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createMeteorField, volumeLayout } from '../src/disaster/meteor-field.js';
import { LOOK_DEFAULTS, applyMeteorTuning, characterOf, MAX_SOURCES, METEOR_DEFAULTS, METEOR_LOOK, meteorRingsAt, meteorSourcesAt, meteorTuningDiff, meteorVolumePlan, resetMeteorTuning, setMeteorTuning } from '../src/disaster/meteor-volume.js';
import { createDustSheet, curtainBase, curtainReach, curtainSpan } from '../src/disaster/meteor-dust.js';
import { PROFILES } from '../src/disaster/meteor.js';

const event = (size, extra = {}) => ({ ...PROFILES[size], size, x: 0, y: 0, z: 0, time: 0, strength: 1, seed: 7, vx: 0, vy: -100, vz: 0, ...extra });
const scratch = () => Array.from({ length: MAX_SOURCES }, () => ({}));
const injected = (plan, until, key) => {
  let total = 0;
  const out = scratch();
  for (let t = 0; t < until; t += .05) {
    const n = meteorSourcesAt(plan, t, out);
    for (let i = 0; i < n; i++) total += out[i][key] * .05 * out[i].r ** 3;
  }
  return total;
};

test('each size is its own event: different sources, timing and materials, not one recipe scaled', () => {
  const [k, b, r] = ['kecil', 'besar', 'raksasa'].map(s => meteorVolumePlan(event(s)));
  // Excavation lasts longer and venting goes on (giant column) as size grows.
  assert.ok(k.C.excavate < b.C.excavate && b.C.excavate < r.C.excavate);
  assert.equal(k.C.column, 0); assert.ok(r.C.column > 10);
  // Separate rising lobes only for large and giant; a giant's curtain collapses into a second surge.
  assert.equal(k.lobes.length, 0); assert.ok(b.lobes.length >= 4 && r.lobes.length > b.lobes.length);
  assert.ok(!k.C.surge2 && !b.C.surge2 && r.C.surge2);
  // Small is grit-heavy and settles fast; giant keeps its fines aloft.
  assert.ok(k.C.coarse / k.C.fine > r.C.coarse / r.C.fine);
  assert.ok(k.C.settleCoarse > b.C.settleCoarse && b.C.settleCoarse > r.C.settleCoarse);
  assert.ok(k.C.settleFine > r.C.settleFine * 3);
  // besar outlives raksasa in Alex's tuning (2026-12-16); kecil stays shortest.
  assert.ok(k.C.life < b.C.life && k.C.life < r.C.life);
  // Heat drives the lofting: more of it with size, and only the giant keeps venting late.
  const heat = (p, from, to) => injected(p, to, 'heat') - injected(p, from, 'heat');
  assert.ok(heat(k, 0, 30) < heat(b, 0, 30) && heat(b, 0, 30) < heat(r, 0, 30));
  // No opening dome (removed 2026-12-16): no ring and no tuning key for it.
  for (const p of [k, b, r]) {
    assert.ok(!('dome' in meteorRingsAt(p, .5)));
    assert.ok(!Object.keys(p.C).some(key => key.startsWith('dome')));
  }
  // The domain holds each event's own reach and height.
  assert.ok(k.L < b.L && b.L < r.L && k.H < b.H && b.H < r.H);
});

test('sources follow the impact clock: excavation at once, lobes later, curtain landing out to its reach', () => {
  for (const size of Object.keys(PROFILES)) {
    const plan = meteorVolumePlan(event(size)), out = scratch();
    assert.ok(meteorSourcesAt(plan, .01, out) >= 1, `${size} excavates at contact`);
    assert.ok(out[0].vy > 0 && out[0].heat > 0);
    const rings = meteorRingsAt(plan, plan.span * .5);
    assert.ok(rings.landing && Math.abs(rings.landing.r - curtainBase(plan.e, plan.span * .5)) < 1e-9);
    assert.equal(meteorRingsAt(plan, plan.span + .01).landing, null);
    assert.ok(Math.abs(curtainBase(plan.e, plan.span) - curtainReach(plan.e) * plan.e.crater) < 1e-9);
    assert.ok(Math.abs(curtainSpan(plan.e) - Math.SQRT2 * Math.sqrt(curtainReach(plan.e) * plan.e.crater / 9.81)) < 1e-9);
    // Blast wind first, ambient wind later: never both at full strength.
    assert.ok(meteorRingsAt(plan, .3).ambient === 0 && meteorRingsAt(plan, .3).front.accel > 0);
    assert.equal(meteorRingsAt(plan, plan.C.life).ambient, 1);
    assert.equal(meteorRingsAt(plan, plan.C.life).front, null);
  }
  // A grazing strike puts its lobes downrange, never straight back up its path.
  const plan = meteorVolumePlan(event('raksasa', { vx: 90, vy: -20 }));
  for (const lobe of plan.lobes) assert.ok(Math.cos(lobe.angle) > -.95, `lobe at ${lobe.angle}`);
});

test('crater smoke is not in the volume: once excavation and column end, no source feeds the bowl', () => {
  // The sprite vents in effects.js draw it from impact, as they always did.
  for (const size of ['kecil', 'besar', 'raksasa']) {
    const plan = meteorVolumePlan(event(size)), out = scratch();
    const after = Math.max(plan.C.excavate, plan.C.column) + .5;
    for (let t = after; t < plan.life; t += 1) {
      const n = meteorSourcesAt(plan, t, out);
      assert.ok(!out.slice(0, n).some(src => Math.hypot(src.x, src.z) < 1 && src.vx === 0 && src.vz === 0), `${size} bowl source at ${t}`);
      assert.ok(!out.slice(0, n).some(src => 'soot' in src));
    }
  }
});

test('without a float-capable WebGL2 renderer the volume stands down and the sprite carriers draw the sweep', t => {
  const scope = createResourceRegistry().createScope('meteor:test');
  t.after(() => scope.dispose());
  const u = { tMeteorVol: { value: null }, uMeteorFieldCount: { value: 0 } };
  const fx = createMeteorField({ GRADE: { uniforms: u }, CFG: {}, getGroundY: () => 0 }, { time: 0 }, scope);
  const e = event('besar'), sheet = createDustSheet(e);
  assert.equal(fx.start(e, sheet), false);
  assert.ok(!sheet.visual);
  fx.step(); fx.render();
  assert.equal(u.uMeteorFieldCount.value, 0);
  // Nuclear, water and secondary events never get a meteor volume.
  for (const other of [{ nuclear: true }, { water: true }, { secondary: true }])
    assert.equal(fx.start({ ...e, ...other }, sheet), false);
  const L = volumeLayout(false), lite = volumeLayout(true);
  assert.ok(L.nx * L.ny * L.nz >= 8 * lite.nx * lite.ny * lite.nz && lite.slots === 1);
  assert.equal(characterOf({ size: 'unknown' }), characterOf({ size: 'besar' }));
});

// Opt in with a local Chrome: runs the real solver on the GPU and reads the
// grid back. Requests are served from the repo in memory.
test('GPU dust volume: thick rolling surge, sheared by wind, blocked by buildings, distinct per size', {
  skip: !process.env.JAKSIM_DAMAGE_CHROME, timeout: 240000,
}, async t => {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ executablePath: process.env.JAKSIM_DAMAGE_CHROME,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 64, height: 64 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({ contentType: 'text/html', body:
      '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script><canvas id="gl"></canvas>' });
    if (!/^\/(src|node_modules\/three\/build)\/.*\.js$/.test(path)) return route.abort();
    return route.fulfill({ contentType: 'text/javascript', body: await readFile(new URL('..' + path, import.meta.url)) });
  });
  await page.goto('https://jaksim.invalid/');
  const run = (spec) => page.evaluate(async spec => {
    const THREE = await import('three');
    const { createMeteorField } = await import('/src/disaster/meteor-field.js');
    const { createDustSheet } = await import('/src/disaster/meteor-dust.js');
    const { PROFILES } = await import('/src/disaster/meteor.js');
    const tuning = await import('/src/disaster/meteor-volume.js');
    tuning.resetMeteorTuning();
    for (const [k, v] of Object.entries(spec.tune || {})) tuning.setMeteorTuning(spec.size, k, v);
    const { createResourceRegistry } = await import('/src/core/resource-registry.js');
    const renderer = window.__r ??= new THREE.WebGLRenderer({ canvas: document.getElementById('gl') });
    const v4 = n => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) });
    const u = { tMeteorVol: { value: null }, uMeteorFieldCount: { value: 0 }, uMeteorVolGrid: { value: new THREE.Vector4() },
      uMeteorVolBox: v4(4), uMeteorVolInfo: v4(4), uMeteorFieldBox: v4(4), uMeteorFieldInfo: v4(4), uMeteorFieldDrift: v4(4),
      uMeteorFieldDir: v4(4), uMeteorFieldAir: { value: [0, 0, 0, 0].map(() => new THREE.Vector2()) }, uMeteorContactY: { value: new THREE.Vector4() }, uMeteorCurtain: { value: new THREE.Vector4(.7, .7, .7, .7) } };
    const block = spec.block;
    const sim = { time: 0, ledger: { entities: new Map() },
      query: () => block ? [{ id: 'b', x0: block[0], z0: block[1], x1: block[2], z1: block[3], y0: 0, y1: block[4] }] : [] };
    const scope = createResourceRegistry().createScope('vol');
    const weather = p => { p.wx = spec.wind; p.wz = 0; p.rain = 0; };
    const e = { ...PROFILES[spec.size], size: spec.size, x: 0, y: 0, z: 0, time: 0, strength: 1, seed: 11, vx: 0, vy: -100, vz: 0 };
    // The crater is already cut when the volume starts: ground at ground zero
    // is the bowl floor, the city surface stays at 0.
    const R = e.crater * .5, bowl = (x, z) => { const q = Math.hypot(x, z) / R; return q < 1 ? -e.depth * (1 - q * q) : 0; };
    const fx = createMeteorField({ renderer, GRADE: { uniforms: u }, CFG: { mobileLite: !!spec.lite }, getGroundY: bowl,
      terrain: { getBaseY: () => 0 } }, sim, scope, weather);
    const ok = fx.start(e, createDustSheet(e));
    const out = { ok, frames: [] };
    if (!ok) return out;
    const L = fx.layout;
    const read = () => {
      const g = fx.debug(), W = L.width, H = L.height;
      const pick = (rt) => { const b = new Uint16Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, b); return b; };
      const st = pick(g.state[g.s]), vel = pick(g.vel[g.v]);
      const f = THREE.DataUtils.fromHalfFloat;
      const plan = g.slots[0].plan, dx = plan.L / L.nx, dy = plan.H / L.ny, x0 = plan.cx - plan.L / 2, z0 = plan.cz - plan.L / 2;
      const sectors = new Array(16).fill(0);
      let mass = 0, mx = 0, my = 0, lowX = 0, lowM = 0, highX = 0, highM = 0, rMax = 0, upAtHead = 0, downAtHead = 0, inBlock = 0, top = 0;
      const cells = [];
      for (let j = 0; j < L.ny; j++) for (let k = 0; k < L.nz; k++) for (let i = 0; i < L.nx; i++) {
        const tx = j % L.tx, ty = Math.floor(j / L.tx);
        const idx = ((ty * L.nz + k) * W + tx * L.nx + i) * 4;
        const m = f(st[idx]) + f(st[idx + 1]);
        if (!(m > 1e-3)) continue;
        const x = x0 + (i + .5) * dx, y = g.slots[0].base + (j + .5) * dy, z = z0 + (k + .5) * dx, h = y - g.slots[0].ground;
        mass += m; mx += m * x; my += m * h;
        if (h < 15) { lowX += m * x; lowM += m; } else if (h > 40) { highX += m * x; highM += m; }
        if (m > .05) top = Math.max(top, h);
        if (m > .2) {
          rMax = Math.max(rMax, Math.hypot(x, z));
          const sec = Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * 16) % 16;
          sectors[sec] = Math.max(sectors[sec], Math.hypot(x, z));
        }
        if (block && x > block[0] && x < block[2] && z > block[1] && z < block[3] && h < block[4] - dy) inBlock += m;
        cells.push([Math.hypot(x, z), f(vel[idx + 1]), m]);
      }
      for (const [r, vy, m] of cells) if (r > rMax * .7 && m > .05) { if (vy > .5) upAtHead++; if (vy < -.5) downAtHead++; }
      return { sectors, mass, cx: mx / mass, cy: my / mass, lowX: lowX / lowM, highX: highX / Math.max(1e-6, highM), highM, rMax, top, upAtHead, downAtHead, inBlock };
    };
    // A sandbox reset or scrub sends the sim clock back: run the strike past
    // its prime, reset, and strike again; the second run must be live.
    if (spec.rewind) {
      for (let t = 1 / 30; t <= spec.rewind + 1e-6; t += 1 / 30) { sim.time = t; fx.step(); fx.render(); }
      sim.time = 0; fx.reset();
      fx.start(e, createDustSheet(e));
    }
    for (let t = 1 / 30, f = 0; t <= spec.until + 1e-6; t += 1 / 30) {
      sim.time = t; fx.step(); fx.render();
      if (spec.at.some(a => Math.abs(a - t) < 1 / 60)) out.frames.push({ t, clock: fx.debug().clock, ...read() });
      if (++f % 30 === 0) await new Promise(r => setTimeout(r, 0));
    }
    scope.dispose();
    return out;
  }, spec);

  const calm = await run({ size: 'besar', wind: 0, until: 20, at: [2, 6, 20] });
  assert.ok(calm.ok, 'float render targets available');
  const [early, mid, late] = calm.frames;
  // Thick, not a sheet: dust stands tens of metres tall with mass well off the ground.
  assert.ok(mid.top > 30 && mid.cy > 6, `top ${mid.top} centroid height ${mid.cy}`);
  // The sweep comes from the front scouring the surface, ahead of where the
  // curtain's ejecta are landing; once the density current has formed, its
  // head rolls: air rises and sinks there at once.
  assert.ok(early.rMax > curtainBase(event('besar'), 2) * 1.3, `front ${early.rMax} vs curtain foot ${curtainBase(event('besar'), 2)}`);
  assert.ok(mid.upAtHead > 20 && mid.downAtHead > 20, `rolling head up ${mid.upAtHead} down ${mid.downAtHead}`);
  // It travels out from the impact over time, then settles and thins locally.
  assert.ok(mid.rMax > early.rMax, `front ${early.rMax} -> ${mid.rMax}`);
  // Not a growing circle: the front runs out further down some bearings.
  const reachBy = mid.sectors.slice().sort((a, b) => a - b);
  assert.ok(reachBy[13] > 1.3 * reachBy[2], `front by bearing ${mid.sectors.map(Math.round)}`);
  assert.ok(late.mass < mid.mass, 'grit settles out of the air');

  const again = (await run({ size: 'besar', wind: 0, until: 6, at: [6], rewind: 30 })).frames[0];
  assert.ok(Math.abs(again.clock - 6) < .1 && again.top > 30, `after a reset: solver clock ${again.clock}, top ${again.top}`);

  const east = (await run({ size: 'besar', wind: 6, until: 22, at: [22] })).frames[0];
  const west = (await run({ size: 'besar', wind: -6, until: 22, at: [22] })).frames[0];
  assert.ok(east.cx > 25 && west.cx < -25, `centroid east ${east.cx} west ${west.cx}`);
  // Sheared, not slid: the lofted part has gone further downwind than the surface part.
  assert.ok(east.highM > 0 && east.highX - east.lowX > 15, `high ${east.highX} low ${east.lowX}`);
  assert.ok(west.lowX - west.highX > 15, `high ${west.highX} low ${west.lowX}`);

  const blocked = (await run({ size: 'besar', wind: 0, until: 6, at: [6], block: [60, -40, 100, 40, 70] })).frames[0];
  assert.ok(blocked.inBlock < 1e-3 * blocked.mass, `dust inside a standing block ${blocked.inBlock}`);

  const small = (await run({ size: 'kecil', wind: 0, until: 18, at: [3, 18] })).frames;
  const giant = (await run({ size: 'raksasa', wind: 0, until: 18, at: [3, 18] })).frames;
  // Small clears fast; giant keeps most of its suspended mass; giant builds far taller structures.
  assert.ok(small[1].mass / small[0].mass < giant[1].mass / giant[0].mass, `small ${small[1].mass / small[0].mass} giant ${giant[1].mass / giant[0].mass}`);
  // Compared at like times (18 vs 20 s): the crater smoke keeps climbing.
  assert.ok(giant[1].top > 2 * late.top && late.top > small[1].top, `tops ${small[1].top} ${late.top} ${giant[1].top}`);

  const lite = await run({ size: 'besar', wind: 0, until: 6, at: [6], lite: true });
  const cOn = (await run({ size: 'besar', wind: 6, until: 14, at: [4, 14] })).frames;
  const cOff = (await run({ size: 'besar', wind: 6, until: 14, at: [4, 14], tune: { curtainDust: 0 } })).frames;
  // The ejecta curtain is born in the fluid: its wall stands tall in the
  // volume while it flies (absent with curtainDust 0), then drifts downwind
  // and thins instead of fading in place. Measured 1192 vs 0 above 40 m at
  // 4 s, top 79 vs 26 m; at 14 s 201 left, centred 74 m downwind.
  assert.ok(cOn[0].highM > 300 && cOn[0].highM > 10 * (cOff[0].highM + 1), `curtain in the fluid ${cOn[0].highM} vs ${cOff[0].highM}`);
  assert.ok(cOn[0].top > cOff[0].top + 30, `curtain height ${cOn[0].top} vs ${cOff[0].top}`);
  assert.ok(cOn[1].highX > 30, `curtain drifts downwind ${cOn[1].highX}`);
  assert.ok(cOn[1].highM < .5 * cOn[0].highM, `curtain thins ${cOn[0].highM} -> ${cOn[1].highM}`);
  assert.ok(lite.ok && lite.frames[0].mass > 0 && lite.frames[0].top > 15, 'lite budget runs the same solver');
  assert.deepEqual(errors, []);
});

test('dev tuning edits the live table, refuses bad input and round-trips as a diff', () => {
  resetMeteorTuning();
  try {
    const plan = meteorVolumePlan(event('besar'));
    assert.ok(setMeteorTuning('besar', 'buoyancy', 9));
    // A planned volume reads the same object, so a slider move reaches a cloud in the air.
    assert.equal(plan.C.buoyancy, 9);
    assert.notEqual(METEOR_DEFAULTS.besar.buoyancy, 9, 'defaults stay frozen');
    assert.ok(Object.isFrozen(METEOR_DEFAULTS.besar));
    for (const [size, key, v] of [['besar', 'nope', 1], ['besar', 'life', NaN], ['besar', 'life', -1], ['besar', 'life', 'x'], ['besar', 'surge2', 1], ['huge', 'life', 3], ['look', 'opacity', Infinity]])
      assert.equal(setMeteorTuning(size, key, v), false, `${size}.${key}=${v}`);
    assert.ok(setMeteorTuning('look', 'bright', 1.5));
    const diff = meteorTuningDiff();
    assert.deepEqual(diff, { besar: { buoyancy: 9 }, look: { bright: 1.5 } });
    resetMeteorTuning();
    assert.equal(characterOf({ size: 'besar' }).buoyancy, METEOR_DEFAULTS.besar.buoyancy);
    assert.equal(METEOR_LOOK.bright, LOOK_DEFAULTS.bright);
    const { applied, refused } = applyMeteorTuning({ ...JSON.parse(JSON.stringify(diff)), kecil: { evil: 1 }, raksasa: 'x' });
    assert.equal(applied, 2);
    assert.deepEqual(refused.sort(), ['kecil.evil', 'raksasa']);
    assert.deepEqual(meteorTuningDiff(), diff);
  } finally { resetMeteorTuning(); }
});

test('dev tuning reaches the impact profile: crater, power, and the diff merges both tables', async () => {
  const { DISASTERS } = await import('../src/disaster/simulation.js');
  resetMeteorTuning();
  try {
    assert.ok(setMeteorTuning('besar', 'crater', 60));
    assert.ok(setMeteorTuning('besar', 'scour', 9));
    // The simulation's profile table shares the live object: the next launch sees it.
    assert.equal(DISASTERS.besar.crater, 60);
    assert.equal(PROFILES.besar.crater, 60);
    assert.deepEqual(meteorTuningDiff(), { besar: { crater: 60, scour: 9 } });
    assert.equal(setMeteorTuning('besar', 'power', -1), false);
    resetMeteorTuning('besar');
    assert.equal(PROFILES.besar.crater, 49);
    assert.equal(PROFILES.kecil.sparks, 4.45);
    assert.equal(PROFILES.besar.sparks, 4.45);
    assert.equal(PROFILES.raksasa.sparks, 5);
    assert.equal(METEOR_DEFAULTS.kecil.curtain, .7);
    assert.equal(METEOR_DEFAULTS.besar.curtain, .7);
    assert.equal(METEOR_DEFAULTS.raksasa.curtain, 1.21);
    assert.equal(setMeteorTuning('raksasa', 'curtain', 1.4), true);
    assert.equal(characterOf({ size: 'besar' }).curtain, .7);
    assert.equal(characterOf({ size: 'raksasa' }).curtain, 1.4);
    assert.equal(setMeteorTuning('look', 'curtain', 1.4), false);
    resetMeteorTuning('raksasa');
    assert.deepEqual(meteorTuningDiff(), {});
  } finally { resetMeteorTuning(); }
});

test('ejecta curtain ring follows the ballistic foot while it flies, then is gone', () => {
  const plan = meteorVolumePlan(event('besar'));
  const mid = meteorRingsAt(plan, plan.span * .5).curtain;
  assert.ok(mid && mid.h > 4 && mid.fine > 0 && mid.coarse > 0);
  assert.ok(Math.abs(mid.base - curtainBase(event('besar'), plan.span * .5)) < 1e-9);
  assert.equal(meteorRingsAt(plan, plan.span * .95).curtain, null);
  assert.equal(meteorRingsAt(plan, 0).curtain, null);
});

test('every launch rolls 3..8 fragments and an 8..10.05 s flight from its seed, and lands on time', async () => {
  const { meteor, meteorRoll, PROFILES, advance } = await import('../src/disaster/meteor.js');
  for (const size of ['kecil', 'besar', 'raksasa']) {
    const seen = new Set(), flights = [];
    for (let seed = 1; seed < 400; seed++) {
      const r = meteorRoll(size, seed);
      assert.deepEqual(meteorRoll(size, seed), r);
      assert.ok(Number.isInteger(r.fragments) && r.fragments >= 3 && r.fragments <= 8, `${size} ${r.fragments}`);
      assert.ok(r.flight >= 8 && r.flight <= 10.05, `${size} ${r.flight}`);
      seen.add(r.fragments); flights.push(r.flight);
    }
    assert.equal(seen.size, 6, `${size} covers 3..8`);
    assert.ok(Math.min(...flights) < 8.2 && Math.max(...flights) > 9.85);
    // The projectile carries its own roll; the aimed body lands at its flight time.
    const seed = 77, roll = meteorRoll(size, seed), p = meteor('m', size, { x: 0, y: 0, z: 0 }, seed, 0);
    assert.equal(p.flight, roll.flight);
    assert.equal(p.splits.length, roll.fragments);
    const sim = { time: 0, projectiles: [p], sweep: (a, b) => b.y <= PROFILES[size].radius ? { x: b.x, y: b.y, z: b.z } : null,
      inside: () => true, landed() {}, airburst() {} };
    let at = null;
    for (let i = 0; i < 60 * 14 && at == null; i++) {
      sim.time += 1 / 60;
      advance(sim, () => { at = sim.time; });
      sim.projectiles = sim.projectiles.filter(q => !q.secondary);
    }
    assert.ok(at != null && Math.abs(at - roll.flight) < .35, `${size} landed ${at} vs ${roll.flight}`);
    // The longer, slower entry is still heated as the tuned entry was.
    assert.ok(p.heat > .9, `${size} heat ${p.heat}`);
  }
});

test('nuclear tables are live for ?dev: profile shared by DISASTERS, cloud read by advanceColumn, identity locked', async () => {
  const { DISASTERS } = await import('../src/disaster/simulation.js');
  const { NUCLEAR_PROFILES, NUCLEAR_CLOUD_DEFAULTS } = await import('../src/disaster/nuclear-tuning.js');
  const { advanceColumn } = await import('../src/disaster/nuclear-cloud.js');
  resetMeteorTuning();
  assert.equal(DISASTERS.localized, NUCLEAR_PROFILES.localized);
  assert.equal(DISASTERS.regional.reach, 1530);
  const rise = () => {
    const e = { ...DISASTERS.regional, x: 0, y: 0, z: 0, seed: 5, time: 0 };
    const c = { e, tick: -1, x: 0, z: 0, height: 0, speed: 0, phase: 0, twist: 0, growth: 1, footX: 0, footZ: 0,
      footVX: 0, footVZ: 0, dx: 0, dz: 0, heat: 1, rotation: 0, feed: 0, spread: 0, skew: .05, breadth: 1, wx: 0, wz: 0, rain: 0 };
    for (let i = 1; i <= 600; i++) advanceColumn(c, i / 30, 1 / 30, i, () => {}, () => 1);
    return c;
  };
  const base = rise();
  assert.ok(setMeteorTuning('regional', 'lift', NUCLEAR_CLOUD_DEFAULTS.regional.lift * 2));
  assert.ok(setMeteorTuning('regional', 'domeDur', 1));
  const fast = rise();
  assert.ok(fast.height > base.height, `lift ${fast.height} vs ${base.height}`);
  assert.ok(setMeteorTuning('localized', 'reach', 700) && DISASTERS.localized.reach === 700);
  for (const key of ['nuclear', 'regional']) assert.equal(setMeteorTuning('regional', key, false), false);
  assert.equal(DISASTERS.regional.nuclear, true);
  assert.deepEqual(meteorTuningDiff(), { localized: { reach: 700 }, regional: { lift: NUCLEAR_CLOUD_DEFAULTS.regional.lift * 2, domeDur: 1 } });
  resetMeteorTuning();
  assert.deepEqual(meteorTuningDiff(), {});
  assert.equal(DISASTERS.localized.reach, 740);
});

test('dust material: one preset per disaster on the same solver, editable as colours, driven by the fluid state', async () => {
  const { DUST_MATERIAL, DUST_MATERIAL_DEFAULTS } = await import('../src/disaster/dust-material.js');
  const V = await import('../src/disaster/meteor-volume.js');
  assert.notEqual(DUST_MATERIAL.meteor.matHot, DUST_MATERIAL.nuclear.matHot);
  assert.ok(V.setMeteorTuning('raksasa', 'matAsh', '#112233'));
  assert.equal(DUST_MATERIAL.meteor.matAsh, '#112233', 'any meteor size edits the meteor preset');
  assert.equal(V.setMeteorTuning('besar', 'matAsh', 'red'), false);
  assert.equal(V.setMeteorTuning('besar', 'matAsh', 3), false);
  assert.deepEqual(V.meteorTuningDiff().besar, { matAsh: '#112233' });
  // Nuclear cloud keys keep their own: the material never shadows them.
  assert.ok(V.setMeteorTuning('localized', 'glowTau', 30));
  assert.equal(DUST_MATERIAL.nuclear.matGlowTau, DUST_MATERIAL_DEFAULTS.nuclear.matGlowTau);
  V.resetMeteorTuning();
  assert.equal(DUST_MATERIAL.meteor.matAsh, DUST_MATERIAL_DEFAULTS.meteor.matAsh);
  const post = await readFile(new URL('../src/post/meteor-field.js', import.meta.url), 'utf8');
  assert.doesNotMatch(post, /vec3\(\.46, \.43, \.39\)/, 'no fixed dust albedo left');
  assert.match(post, /float temp = 1\. - exp\(-V\.b \* MC\.w\)/, 'temperature from the fluid heat');
  // 4-channel Thermo-Chromatic upgrade: soot absorber in channel A, spatial radial cooling,
  // rain wetness darkening, nuclear fireball/fire internal scatter, and universal disaster profiles.
  for (const kind of ['meteor', 'nuclear', 'earthquake', 'fire', 'alien_vortex']) {
    const m = DUST_MATERIAL_DEFAULTS[kind];
    assert.ok(m && /^#[0-9a-f]{6}$/.test(m.matSoot), `${kind} defines matSoot hex`);
    assert.ok(m.matSootExt > 0 && m.matPhaseG > 0 && m.matPhaseG < .95, `${kind} defines optical extinction & phase g`);
  }
  const solver = await readFile(new URL('../src/disaster/meteor-field.js', import.meta.url), 'utf8');
  assert.match(solver, /float soot = tri\(tState, gS, s\)\.a \* open\(gS\);/, 'advects channel A soot in existing RGBA16F state');
  assert.match(solver, /o = vec4\(max\(fine, 0\.\), max\(grit, 0\.\), max\(heat, 0\.\), max\(soot, 0\.\)\);/, 'writes soot to channel A');
  assert.match(post, /float sootShare =/, 'separates absorbing soot from scattering mineral dust');
  assert.match(post, /float spatialCool =/, 'cools spatially outward rather than uniform global color snap');
  assert.match(post, /if \(wetK > \.01\)/, 'couples rain wetness optically into dust albedo');
  assert.match(post, /nukeFk > \.005 && thermBounce > \.001/, 'scatters nuclear fireball light inside the 3D dust surge');
});
