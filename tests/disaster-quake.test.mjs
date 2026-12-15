import test from 'node:test';
import assert from 'node:assert/strict';
import { aftershockClock, generateQuake, grMagnitude, QUAKE_KINDS, ruptureDistance, slipAt, surfaceRuptureP } from '../src/disaster/quake-source.js';
import { envelope, eventSpectrum, liquefaction, mmi, permanentOffset, PERIODS, saAt, siteModel, siteMotion } from '../src/disaster/quake-motion.js';
import { demand, fragility, naturalPeriod, quakeClass, sampleState } from '../src/disaster/quake-fragility.js';
import { QUAKE_GLSL } from '../src/disaster/crater-shader.js';

const T0 = { x: 0, z: 0 };
const rock = siteModel(760, 40), soft = siteModel(190, 1100);
const motion = (kind, Mw, rrup, site, depth) => {
  const q = generateQuake(kind, T0, 4242);
  q.Mw = Mw; q.M0 = 10 ** (1.5 * Mw + 9.1);
  if (depth) q.hypo.depth = depth;
  q.stress = (QUAKE_KINDS[kind].stress[0] + QUAKE_KINDS[kind].stress[1]) / 2;
  return siteMotion(eventSpectrum(q), site, rrup);
};

test('every trigger is a new event; a replayed seed is the same event', () => {
  for (const kind of Object.keys(QUAKE_KINDS)) {
    const a = generateQuake(kind, T0, 101), b = generateQuake(kind, T0, 101), c = generateQuake(kind, T0, 102);
    assert.deepEqual(a, b);
    assert.notEqual(a.Mw, c.Mw);
    assert.notEqual(a.strike, c.strike);
    assert.notDeepEqual([...a.slip], [...c.slip]);
  }
});

test('the three archetypes are three source models, not three amplitudes', () => {
  for (let s = 1; s <= 40; s++) {
    const c = generateQuake('crustal', T0, s), m = generateQuake('megathrust', T0, s), i = generateQuake('intraslab', T0, s);
    assert.ok(c.hypo.depth <= 14000 && c.Mw >= 6.2 && c.Mw <= 7.2, 'crustal: shallow, local magnitude');
    assert.ok(Math.hypot(m.hypo.x, m.hypo.z) > 150e3 && m.Mw >= 8, 'megathrust: offshore, great');
    assert.ok(m.dip < 20 && m.mechanism === 'thrust', 'megathrust: shallow-dipping thrust interface');
    assert.ok(i.hypo.depth >= 70e3, 'intraslab: inside the slab');
    assert.equal(i.surface, 0);
    assert.equal(m.surface, 0);
    assert.ok(m.fault.L > 5 * c.fault.L, 'megathrust ruptures far longer');
    assert.ok(m.rupture > c.rupture, 'and for longer');
    // A crustal fault's trace runs through the picked point.
    assert.ok(ruptureDistance(c, 0, 0) < c.fault.top + 1);
  }
});

test('moment, rupture area and slip agree (M0 = mu A D) and slip tapers to the tips', () => {
  for (const kind of Object.keys(QUAKE_KINDS)) {
    const q = generateQuake(kind, T0, 77);
    const mean = q.slip.reduce((s, v) => s + v, 0) / q.slip.length;
    assert.ok(Math.abs(mean - q.meanSlip) / q.meanSlip < 1e-5);
    assert.ok(Math.abs(QUAKE_KINDS[kind].mu * q.fault.L * q.fault.W * mean / q.M0 - 1) < 1e-4);
    assert.ok(slipAt(q, 0) < .5 * Math.max(...q.slip));
  }
});

test('Gutenberg-Richter: small events outnumber large ones; Youngs surface rupture grows with M', () => {
  let low = 0;
  for (let i = 0; i < 1000; i++) if (grMagnitude((i + .5) / 1000, 6.2, 7.2) < 6.7) low++;
  assert.ok(low > 700);
  assert.ok(surfaceRuptureP(7) > surfaceRuptureP(6.2));
});

test('aftershocks: Omori-compressed clock, Bath ceiling, intraslab poorer than crustal', () => {
  let crust = 0, slab = 0;
  for (let s = 1; s <= 20; s++) {
    const c = generateQuake('crustal', T0, s), i = generateQuake('intraslab', T0, s);
    for (const q of [c, i]) {
      assert.ok(q.aftershocks.list.length <= 18);
      let prev = -Infinity;
      for (const a of q.aftershocks.list) {
        assert.ok(a.Mw <= q.Mw - .6 + 1e-9);
        const t = aftershockClock(a.days, 100, 150, q.aftershocks.window);
        assert.ok(t >= 100 && t <= 250 && t >= prev);
        prev = t;
      }
    }
    crust += c.aftershocks.expected * 10 ** (-.91 * (c.Mw - 7));
    slab += i.aftershocks.expected * 10 ** (-.91 * (i.Mw - 7));
  }
  assert.ok(slab < crust, 'intermediate-depth events are aftershock poor');
});

test('ground motion attenuates with distance and scales with magnitude', () => {
  let prev = Infinity;
  for (const r of [3e3, 10e3, 30e3, 80e3]) {
    const m = motion('crustal', 6.8, r, rock);
    assert.ok(m.pga < prev);
    prev = m.pga;
  }
  assert.ok(motion('crustal', 7, 10e3, rock).pgv > motion('crustal', 6.2, 10e3, rock).pgv * 2);
  // Ballpark against NGA/BCHydro-type medians (factor 2).
  const c = motion('crustal', 7, 10e3, rock).pga, mg = motion('megathrust', 9, 200e3, rock).pga;
  assert.ok(c > .17 && c < .7, `crustal M7 R10 PGA ${c}`);
  assert.ok(mg > .02 && mg < .12, `megathrust M9 R200 PGA ${mg}`);
});

test('soft Jakarta basin amplifies and lengthens; megathrust is long-period and long-lasting', () => {
  const r = motion('crustal', 6.8, 15e3, rock), s = motion('crustal', 6.8, 15e3, soft);
  assert.ok(s.pgv > 1.5 * r.pgv);
  assert.ok(soft.T0 > 4, 'deep northern basin resonates at several seconds');
  const crust = motion('crustal', 6.5, 30e3, soft), mega = motion('megathrust', 8.8, 220e3, soft);
  const long = m => m.sa[PERIODS.indexOf(3)] / m.sa[PERIODS.indexOf(.3)];
  assert.ok(long(mega) > 1.4 * long(crust));
  assert.ok(mega.td > 4 * crust.td);
  const slab = motion('intraslab', 7.6, 130e3, soft, 120e3);
  assert.ok(eventSpectrum(generateQuake('intraslab', T0, 9)).surface < .2, 'deep sources barely excite surface waves');
  assert.ok(slab.pga > .05);
});

test('tall frames feel the megathrust, low ruko feel the crustal pulse', () => {
  const crust = motion('crustal', 6.8, 8e3, soft), mega = motion('megathrust', 8.8, 220e3, soft);
  const ratio = m => demand('c2', 180, m).sd / (.6 * 180) / (demand('c3', 7, m).sd / (.75 * 7));
  assert.ok(ratio(mega) > 2 * ratio(crust));
  assert.ok(naturalPeriod('c1', 200) > 3 && naturalPeriod('c3', 7) < .5);
});

test('fragility is monotone, nested and degraded by prior damage', () => {
  let prev = [0, 0, 0, 0];
  for (const sd of [.002, .01, .03, .1, .3]) {
    const p = fragility('c3', 7, sd);
    for (let i = 0; i < 4; i++) assert.ok(p[i] >= prev[i] && (i === 0 || p[i] <= p[i - 1]));
    prev = p;
  }
  assert.ok(fragility('c3', 7, .02, 2)[2] > fragility('c3', 7, .02, 0)[2]);
  for (let u = 0; u < 1; u += .01) {
    const p = fragility('urm', 6, .015), s = sampleState(p, u);
    assert.ok(s === 0 || u < p[s - 1]);
  }
  assert.equal(quakeClass({ kind: 'frame' }, { material: 'concrete' }, 8), 'c3');
  assert.equal(quakeClass({ kind: 'plaza' }, { material: 'concrete' }, 1), null);
});

test('liquefaction needs shaking, soft soil and water', () => {
  assert.equal(liquefaction(2, 180, .1, 1), 0);
  assert.ok(liquefaction(60, 180, .05, 1) > liquefaction(60, 380, .05, 1));
  assert.ok(liquefaction(60, 180, .05, 1) > liquefaction(60, 180, 3, 5));
  assert.ok(mmi(.5, 80) > mmi(.05, 5));
});

test('surface rupture: offset jumps across the trace, follows the rupture front, decays away', () => {
  let q;
  for (let s = 1; !q; s++) { const c = generateQuake('crustal', T0, s); if (c.surface) q = c; }
  const f = q.fault, mid = .5, x = f.ax + f.sx * f.L * mid, z = f.az + f.sz * f.L * mid;
  const at = (n, age) => permanentOffset(q, x + f.dipX * n, z + f.dipZ * n, age, { x: 0, y: 0, z: 0 });
  const left = at(-2, 999), rightSide = at(2, 999);
  const jump = Math.hypot(left.x - rightSide.x, left.y - rightSide.y, left.z - rightSide.z);
  assert.ok(jump > .6 * slipAt(q, mid), `offset ${jump}`);
  const far = at(4000, 999);
  assert.ok(Math.hypot(far.x, far.y, far.z) < Math.hypot(rightSide.x, rightSide.y, rightSide.z));
  const before = at(2, Math.abs(mid - q.along) * f.L / q.vr - 1);
  assert.equal(Math.hypot(before.x, before.y, before.z), 0);
  const blind = { ...q, surface: 0 };
  assert.equal(permanentOffset(blind, x, z, 999, { x: 0, y: 0, z: 0 }).x, 0);
});

test('the shader and the JS clock share one envelope', () => {
  assert.ok(Math.abs(envelope(2, 10) - 1) < 1e-9);
  assert.ok(envelope(.5, 10) < 1 && envelope(20, 10) < .1);
  const b = Number(QUAKE_GLSL.match(/pow\(u, ([\d.]+)\)/)[1]);
  const eps = .2, eta = .05;
  assert.ok(Math.abs(b - (-eps * Math.log(eta) / (1 + eps * (Math.log(eps) - 1)))) < 1e-5);
  assert.ok(!/\bout\b\s*=/.test(QUAKE_GLSL), 'GLSL reserved word');
  assert.ok(saAt(new Float32Array(PERIODS.length).fill(1), .4) === 1);
});

test('quake shaking reads at any zoom: sway grows with the view span, the ground gain stays fixed, each source keeps its character', async () => {
  const { quakeGains, QUAKE_STYLE } = await import('../src/disaster/quake.js');
  for (const kind of ['crustal', 'megathrust', 'intraslab']) {
    const near = quakeGains(kind, 200), city = quakeGains(kind, 6000);
    // Stacked ground layers z-fight and the cached shadow flickers if the
    // ground itself is exaggerated: it stays fixed, only the sway grows.
    assert.equal(city.ground, near.ground, `${kind} ground gain is fixed`);
    assert.ok(city.ground <= 2.4);
    assert.ok(city.sway > near.sway, `${kind} sway gain scales with span`);
    assert.deepEqual(quakeGains(kind, 6000, true), { ground: .35, sway: .35 }, 'reduced motion stays calm');
  }
  // Megathrust: towers sway most, rolling. Crustal: sharpest jolts.
  // Intraslab: strongest vertical. Each type is more destructive than physics alone.
  assert.ok(QUAKE_STYLE.megathrust.sway > QUAKE_STYLE.crustal.sway && QUAKE_STYLE.megathrust.sway > QUAKE_STYLE.intraslab.sway);
  assert.ok(QUAKE_STYLE.crustal.jolt > QUAKE_STYLE.intraslab.jolt && QUAKE_STYLE.crustal.jolt > QUAKE_STYLE.megathrust.jolt);
  assert.ok(QUAKE_STYLE.intraslab.heave > QUAKE_STYLE.crustal.heave && QUAKE_STYLE.intraslab.heave > QUAKE_STYLE.megathrust.heave);
  assert.ok(QUAKE_STYLE.megathrust.roll > QUAKE_STYLE.crustal.roll);
  for (const k of Object.values(QUAKE_STYLE)) assert.ok(k.severity > 1);
});

test('the GLSL quake and rift code avoids reserved words and shares the rift edge jitter with the CPU', async () => {
  const { readFile } = await import('node:fs/promises');
  const { riftJit } = await import('../src/disaster/quake-rift.js');
  const shader = await readFile(new URL('../src/disaster/crater-shader.js', import.meta.url), 'utf8');
  const quake = await readFile(new URL('../src/disaster/quake.js', import.meta.url), 'utf8');
  const rift = await readFile(new URL('../src/disaster/quake-rift.js', import.meta.url), 'utf8');
  const jit = 'return 1.0 + .18 * sin(s * .071 + k + side * 2.3) + .09 * sin(s * .23 + 2.0 * k - side);';
  assert.equal(shader.split(jit).length - 1, 2, 'vertex and fragment carry the same edge jitter');
  // The CPU mirror evaluates to the same numbers.
  for (const [x, side, k] of [[0, 1, 0], [137.5, -1, 3.4], [912, 1, 18.7]])
    assert.ok(Math.abs(riftJit(x, side, k) - (1 + .18 * Math.sin(x * .071 + k + side * 2.3) + .09 * Math.sin(x * .23 + 2 * k - side))) < 1e-12);
  // GLSL ES 3.0 reserves these; a shader using one fails to compile on every device.
  for (const src of [shader, quake, rift]) for (const word of ['half', 'input', 'output', 'filter', 'sizeof', 'cast', 'namespace', 'common', 'partition', 'active'])
    assert.ok(!new RegExp(`\\bfloat\\s+${word}\\b|\\bvec[234]\\s+${word}\\b`).test(src), `reserved GLSL word ${word}`);
});

test('rifts: deterministic, inside the map, closed before the rupture reaches them, open after, each source its own pattern', async () => {
  const { buildRifts, riftAt, packRifts } = await import('../src/disaster/quake-rift.js');
  const { RIFT_MAX } = await import('../src/disaster/crater-shader.js');
  const bounds = { x0: -6000, z0: -6000, x1: 6000, z1: 6000 };
  const cells = [], field = [];
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) {
    const x = -5600 + i * 750, z = -5600 + j * 750;
    cells.push({ x, z });
    field.push({ mmi: 9 - Math.hypot(x, z) / 2500, liq: z > 2000 ? .6 : .05, tS: 4 + Math.hypot(x, z) / 3500, td: 8 });
  }
  const make = (kind, surface) => {
    const q = generateQuake(kind, T0, 4242);
    q.time = 0; q.surface = surface;
    return [q, buildRifts(q, { bounds, cells, field })];
  };
  const [q, crust] = make('crustal', 1);
  assert.deepEqual(make('crustal', 1)[1], crust, 'deterministic for a seed');
  assert.ok(crust.length >= 3 && crust.length <= RIFT_MAX, `rift count ${crust.length}`);
  const main = crust.filter(r => !r.taper), splays = crust.filter(r => r.taper);
  assert.ok(main.length >= 2 && splays.length >= 1, 'a main chain with splays');
  for (const r of crust) for (const [x, z] of [[r.ax, r.az], [r.bx, r.bz]])
    assert.ok(x >= bounds.x0 - 1e-6 && x <= bounds.x1 + 1e-6 && z >= bounds.z0 - 1e-6 && z <= bounds.z1 + 1e-6);
  // Main rift: crater-scale recess, tens of metres wide and deep.
  for (const r of main) { assert.ok(r.hw >= 5 && r.depth > r.hw, `main rift ${r.hw} x ${r.depth}`); }
  const m = main[0], cx = (m.ax + m.bx) / 2, cz = (m.az + m.bz) / 2;
  const before = riftAt(crust, cx, cz, Math.min(m.tA, m.tB) - .5), after = riftAt(crust, cx, cz, Math.max(m.tA, m.tB) + 5);
  assert.ok(before.gap >= 0, 'closed before the rupture front');
  assert.ok(after.gap < -m.hw * .5, 'open after it');
  // Beside the rift the fall direction points into it.
  const ex = m.bx - m.ax, ez = m.bz - m.az, L = Math.hypot(ex, ez), nx = -ez / L, nz = ex / L;
  const lip = riftAt(crust, cx + nx * (m.hw * 2), cz + nz * (m.hw * 2));
  assert.ok(lip.gap > 0 && lip.dx * nx + lip.dz * nz < -.99, 'lip falls toward the rift');
  const packed = new Float32Array(RIFT_MAX * 8);
  packRifts(crust, packed);
  assert.ok(Math.abs(packed[4]) > 0 && (crust.length === RIFT_MAX || packed[8 * crust.length] === 0));
  // Without surface rupture: tapered fissure sets in the soft, strongly shaken ground.
  const [, mega] = make('megathrust', 0), [, slab] = make('intraslab', 0);
  assert.ok(mega.length > slab.length, `megathrust is regional: ${mega.length} vs ${slab.length}`);
  for (const r of [...mega, ...slab]) assert.ok(r.taper && r.hw < 7);
  assert.ok(mega.every(r => r.tA > 0), 'fissures open with the strong shaking, not before');
});

test('the crater/quake fragment injection adds no sampler: the city colour pass sits at the 16-unit floor', async () => {
  const { installCraterShader } = await import('../src/disaster/crater-shader.js');
  for (const world of [true, false]) {
    const sh = { uniforms: {}, vertexShader: 'void main(){\n#include <begin_vertex>\n#include <project_vertex>\n}',
      fragmentShader: (world ? 'varying vec3 vWPos;\n' : '') + 'void main(){\n#include <clipping_planes_fragment>\n#include <lights_physical_fragment>\n}' };
    installCraterShader({}, sh);
    // One more fragment sampler fails to link MeshStandardMaterial ground
    // (MAX_TEXTURE_IMAGE_UNITS 16): the ground vanishes, the water shows.
    assert.equal((sh.fragmentShader.match(/\bsampler(2D|3D|Cube|2DArray)\b/g) || []).length, 0);
    assert.ok(sh.fragmentShader.includes('#define QUAKE_ABOVE') && sh.vertexShader.includes('vQkAbove ='), 'height above ground comes from the vertex stage');
  }
});

test('QUAKE_GLSL ends on its own line: prepended to a shader it never swallows the next preprocessor line', () => {
  assert.ok(QUAKE_GLSL.endsWith('\n'));
});
