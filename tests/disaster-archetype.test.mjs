import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, Scene, ShaderMaterial, Sphere, Vector3 } from 'three';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { createStructures } from '../src/disaster/structures.js';
import { contact, solve } from '../src/disaster/fracture-support.js';
import { classify } from '../src/disaster/archetype.js';
import { createCollapses } from '../src/disaster/collapse-view.js';
import { createGhostFalls, ghostMaterial, isOwnedBatch } from '../src/disaster/ghost-fall.js';

const rect = (x, z, w, l) => [[x, z], [x + w, z], [x + w, z + l], [x, z + l]];
// The picker reads a monument's height from FT.top (Monas: 140), not rec.h.
const feature = (id, rings, h, tags = {}) => ({ kind: 'b', top: h, rec: Object.freeze({ id, h, fl: 3.2, _rings: rings, ...tags }) });
const wave = (o = {}) => ({ id: 1, seed: 248, x: 0, y: 0, z: 0, vx: 55, vz: 0, speed: 100, strength: 1, reach: 160, crater: 19, time: 0, fid: -1, ...o });

function setup(FT) {
  const ctx = {
    analyticalPicker: createAnalyticalPicker({ FT }), resources: createResourceRegistry(),
    scene: new Scene(), getGroundY: () => 0, inRing: pointInRing,
  };
  const sim = createSimulation(ctx), commits = [];
  sim.install('terrain', { waterAt: () => false });
  sim.install('debris', { spawn() {} });
  const lane = createStructures(ctx, sim);
  sim.install('structures', lane);
  sim.install('observer', { damage: r => commits.push(r) });
  return { ctx, sim, lane, commits };
}

test('archetypes come from the builder flags, names and slenderness, not one box rule', () => {
  assert.equal(classify({ mon: 1, n: 'Monumen Nasional' }, 132, 45 * 45), 'monument');
  assert.equal(classify({ n: 'Tugu Tani' }, 14, 2.5 * 2.5), 'monument');
  assert.equal(classify({ isq: 1, n: 'Masjid Istiqlal' }, 60, 120 * 120), 'dome');
  assert.equal(classify({ lm: { kind: 'own' }, n: 'Gereja Katedral' }, 30, 30 * 60), 'dome');
  assert.equal(classify({ lm: { kind: 'own', nodome: 1 }, n: 'Masjid Sunda Kelapa' }, 9, 40 * 40, 'concrete', 'masonry'), 'heritage');
  assert.equal(classify({ n: 'Halte Monumen Nasional', t: 'roof' }, 5, 40), 'canopy');
  assert.equal(classify({ n: 'Menara Kantor' }, 160, 45 * 45, 'glass', 'concrete'), 'curtain');
  assert.equal(classify({ lm: { kind: 'own' }, n: 'Museum Nasional' }, 14, 60 * 80, 'masonry', 'masonry'), 'heritage');
  assert.equal(classify({ n: 'Ruko' }, 12, 6 * 18, 'masonry', 'masonry'), 'block');
});

test('a monument shaft is stiffer, snaps once at a mid section and keeps its archetype', () => {
  const shaft = [rect(40, -6, 12, 12)];
  const { sim } = setup([feature('mon', shaft, 110, { mon: 1, n: 'Monumen' }), feature('blk', [rect(40, 30, 12, 12)], 110)]);
  const e = wave();
  const bodies = sim.query(0, 0, 160);
  const mon = solve(sim, e, contact(bodies.find(b => b.id === 'mon'), e));
  const blk = solve(sim, e, contact(bodies.find(b => b.id === 'blk'), e));
  assert.equal(mon.arch.kind, 'monument');
  assert.equal(mon.arch.bespoke, true);
  assert.equal(blk.arch.kind, 'block');
  assert.ok(mon.demand < blk.demand, `stone shaft demand ${mon.demand} vs ${blk.demand}`);
  // A direct hit on the shaft breaks it once, inside the snap band.
  const direct = wave({ fid: 0, y: 80, x: 46, z: 0, crater: 4 });
  const strong = solve(sim, direct, contact(bodies.find(b => b.id === 'mon'), direct));
  assert.equal(strong.state, 3);
  assert.ok(strong.cutY >= 0.3 * 110 - 1e-9 && strong.cutY <= 0.62 * 110 + 1e-9, `snap at ${strong.cutY}`);
  sim.dispose();
});

test('a bespoke stump is never replaced by a footprint prism; only rubble at its foot', () => {
  const { ctx, sim, lane, commits } = setup([feature('mon', [rect(20, -6, 12, 12)], 110, { mon: 1, n: 'Monumen' })]);
  lane.impact(wave({ fid: 0, y: 80, x: 26, z: 0, crater: 4 }));
  for (let t = 0; t < 4; t += 1 / 60) { sim.time = t; lane.step(1 / 60); }
  const record = commits.find(r => r.id === 'mon');
  assert.ok(record, 'the shaft failed');
  let top = -Infinity;
  ctx.scene.traverse(o => {
    if (!/^disaster-fracture-/.test(o.name)) return;
    const a = o.geometry.attributes.position.array;
    for (let i = 1; i < a.length; i += 3) if (a[i] !== 0 || a[i - 1] !== 0) top = Math.max(top, a[i]);
  });
  assert.equal(record.state, 3);
  assert.equal(lane.stats().pendingFailures, 0, 'one piece, no crown-then-floors split');
  assert.ok(top < 3, `remnant tops out at ${top} m, the cut is at ${record.cutY} m`);
  sim.dispose();
});

function ownedBatch(fid) {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
  g.setAttribute('aMeta', new BufferAttribute(new Float32Array([fid, 0, 0, 0, fid, 0, 0, 0, fid, 0, 0, 0]), 4));
  g.computeBoundingSphere();
  return new Mesh(g, new MeshStandardMaterial({ vertexColors: false }));
}

test('ghost falls share the batch buffers, filter by owner and release without disposing them', () => {
  const scene = new Scene();
  const ctx = { scene, resources: createResourceRegistry() };
  const source = ownedBatch(7);
  scene.add(source);
  scene.add(new Mesh(source.geometry.clone(), new ShaderMaterial()));
  assert.equal(isOwnedBatch(scene.children[1]), false, 'custom shaders are never drawn unfiltered');
  let disposed = 0;
  source.geometry.addEventListener('dispose', () => disposed++);
  const ghosts = createGhostFalls(ctx);
  const body = { cut: 0.2, top: 1e6, floor: -1, crumble: 0, pitch: 3, dx: 1, dz: 0 };
  assert.equal(ghosts.attach(body, { fid: 7, x0: -1, x1: 1, z0: -1, z1: 1 }), true);
  const ghost = scene.children.find(o => o.name === 'disaster-ghost-fall');
  assert.ok(ghost);
  assert.equal(ghost.geometry.attributes.position, source.geometry.attributes.position, 'no copy, no upload');
  const sh = { uniforms: {}, vertexShader: 'void main() {\n#include <project_vertex>\n}', fragmentShader: 'void main() {\n#include <opaque_fragment>\n}' };
  ghost.material.onBeforeCompile(sh);
  assert.match(sh.vertexShader, /aMeta\.x \+ 1\.0/);
  assert.equal(sh.uniforms.uFallCount.value, 1);
  assert.equal(sh.uniforms.uFallFid.value[0], 8);
  // A parked batch (cold store) hides the wrapper with it.
  source.geometry.boundingSphere = new Sphere(new Vector3(0, -1e9, 0), 1);
  assert.ok(ghost.geometry.boundingSphere.center.y < -1e8);
  ghosts.detach(body);
  assert.equal(scene.children.includes(ghost), false);
  assert.equal(disposed, 0, 'the live batch keeps its buffers');
  assert.equal(source.geometry.attributes.position.count, 3);
  assert.equal(ghosts.attach({ ...body }, { fid: 9, x0: -1, x1: 1, z0: -1, z1: 1 }), false, 'a parked batch is never drawn');
  source.geometry.computeBoundingSphere();
  assert.equal(ghosts.attach({ ...body }, { fid: 9, x0: -1, x1: 1, z0: -1, z1: 1 }), true, 'a resident batch overlapping is drawn');
  ghosts.reset();
  assert.equal(scene.children.filter(o => /disaster-ghost/.test(o.name)).length, 0);
});

test('the cap draws only the stump below the cut, behind the real faces', () => {
  const { material, uniforms } = ghostMaterial(new MeshStandardMaterial(), 'cap');
  const sh = { uniforms: {}, vertexShader: 'void main() {\n#include <project_vertex>\n}', fragmentShader: 'void main() {\n#include <opaque_fragment>\n}' };
  material.onBeforeCompile(sh);
  assert.match(sh.fragmentShader, /vFallOrigY > vFallCut\) discard/);
  assert.equal(material.side, 1, 'back faces');
  assert.equal(material.polygonOffset, true);
  assert.ok(uniforms.uFracture.value);
});

function fakeCtx() {
  const added = [];
  const scope = { trackMaterial: m => m, trackGeometry: g => g, dispose() {} };
  return { added, getGroundY: () => 0, scene: { add: m => { added.push(m); m.removeFromParent = () => added.splice(added.indexOf(m), 1); } },
    resources: { createScope: () => scope } };
}

test('a toppled monument comes to rest on the ground, lands once, stays until reset', () => {
  const ctx = fakeCtx();
  const billow = [], thuds = [];
  const sim = { time: 0, effects: { billow: (...a) => billow.push(a) }, acoustics: { collision: e => thuds.push(e) } };
  const falls = createCollapses(ctx, sim);
  const arch = { kind: 'monument', bespoke: false, mode: 'topple', persist: true, section: 0.3, hold: 0 };
  const b = falls.release({ id: 'mon', state: 3, cutY: 50, pressure: 0.8, pitch: 7.5, facing: 'masonry', seed: 3, dx: 0, dz: 1, arch,
    entity: { id: 'mon', rings: [rect(-22, -22, 44, 44)], x0: -22, x1: 22, z0: -22, z1: 22, y0: 0, y1: 132 } }, 132);
  assert.ok(b && b.persist);
  // 132 m shaft snapped at 50 m: a tenth of its height, tapered, not the 44 m plinth.
  assert.ok(Math.abs(b.w - 13.2 * (1 - 0.5 * 50 / 132)) < 1e-9, `section ${b.w}`);
  for (let i = 0; i < 60 * 30; i++) { sim.time += 1 / 60; falls.step(1 / 60); }
  assert.equal(b.rest, true);
  assert.ok(Math.abs(b.theta - Math.PI / 2) < 1e-6, 'lies flat');
  assert.ok(Math.abs(b.py - b.drop - 0.25) < 1e-6, 'on the ground');
  // Pushed away from the strike, whatever heading the solver recorded.
  const away = falls.release({ id: 'm2', state: 3, cutY: 50, pressure: 0.8, pitch: 7.5, facing: 'masonry', seed: 5, dx: 1, dz: 0, arch,
    entity: { id: 'm2', rings: [rect(100, -22, 44, 44)], x0: 100, x1: 144, z0: -22, z1: 22, y0: 0, y1: 132 } }, 132, { x: 160, z: 0 });
  assert.ok(away.dx < -0.99, `falls west, away from the impact: ${away.dx}`);
  assert.ok(b.crumble <= 0.42);
  assert.equal(thuds.length, 1);
  assert.equal(falls.stats().resting, 1);
  assert.equal(falls.bodies.length, 2);
  falls.reset();
  assert.equal(falls.stats().resting, 0);
  assert.equal(ctx.added.length, 0);
});

test('curtain walls hold the frame back while their panes go', () => {
  const falls = createCollapses(fakeCtx(), {});
  const b = falls.release({ id: 'c', state: 3, cutY: 20, pressure: 0.8, pitch: 3.7, facing: 'glass', seed: 4, dx: 1, dz: 0,
    arch: { kind: 'curtain', hold: 0.55, glass: 10 }, entity: { id: 'c', rings: [rect(0, 0, 30, 30)], x0: 0, x1: 30, z0: 0, z1: 30, y0: 0, y1: 120 } }, 120);
  for (let i = 0; i < 30; i++) falls.step(1 / 60);
  assert.equal(b.drop, 0);
  assert.equal(b.theta, 0);
  for (let i = 0; i < 60; i++) falls.step(1 / 60);
  assert.ok(b.drop > 0 || b.theta > 0);
});

test('node monuments get a plinth ring and break at the figure; the HI plaza cracks but never falls', () => {
  // OSM node statue: no rings, only a centre and FT.top, as trees-wind-bakes adds it.
  const statue = { kind: 'm', top: 36, c: [60, 0], rec: Object.freeze({ n: 'Monumen Selamat Datang', t: '', id: '' }) };
  const plaza = { kind: 'hi', top: 12, rec: Object.freeze({ id: 'r4633700', n: 'Bundaran Hotel Indonesia', h: 12, _rings: [rect(40, -40, 80, 80)] }) };
  const { sim } = setup([statue, plaza]);
  const e = wave({ x: 0, reach: 105 });
  const bodies = sim.query(0, 0, 160);
  const s = bodies.find(b => b.kind === 'm'), p = bodies.find(b => b.id === 'r4633700');
  assert.ok(s, 'the node statue reaches area queries');
  assert.ok(s.id && s.id !== 'undefined' && s.rings[0].length === 8);
  const fig = solve(sim, e, contact(s, e));
  assert.equal(fig.arch.kind, 'statue');
  assert.equal(fig.arch.bespoke, true);
  assert.equal(fig.state, 3);
  assert.ok(fig.cutY > 0.6 * 36 - 1e-9 && fig.cutY < 0.75 * 36 + 1e-9, `figure breaks at the plinth top: ${fig.cutY}`);
  const deck = solve(sim, wave({ x: 70, z: 0, fid: 1, crater: 19 }), contact(p, wave({ x: 70, z: 0, fid: 1 })));
  assert.equal(deck.arch.kind, 'plaza');
  assert.ok(deck.state <= 2 && deck.cutY === p.y1, `plaza keeps its deck: ${deck.state} ${deck.cutY}`);
  sim.dispose();
});
