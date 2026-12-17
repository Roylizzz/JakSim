import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, Scene, ShaderMaterial, Sphere, Vector3 } from 'three';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { createStructures } from '../src/disaster/structures.js';
import { contact, solve } from '../src/disaster/fracture-support.js';
import { classify, ARCHETYPES } from '../src/disaster/archetype.js';
import { createCollapses } from '../src/disaster/collapse-view.js';
import { createGhostFalls, ghostMaterial, isOwnedBatch, TEXELS } from '../src/disaster/ghost-fall.js';
import { installCraterShader } from '../src/disaster/crater-shader.js';
import { installDamageShader } from '../src/disaster/damage-gpu.js';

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
  assert.ok(ghost.castShadow);
  const depth = { uniforms: {}, vertexShader: '#include <project_vertex>', fragmentShader: 'void main() {}' };
  ghost.customDepthMaterial.onBeforeCompile(depth);
  assert.match(depth.vertexShader, /fallFind\(owner\)/);
  assert.match(depth.fragmentShader, /vFallY < vFallFloor/);
  assert.equal(ghost.geometry.attributes.position, source.geometry.attributes.position, 'no copy, no upload');
  const sh = { uniforms: {}, vertexShader: 'void main() {\n#include <project_vertex>\n}', fragmentShader: 'void main() {\n#include <opaque_fragment>\n}' };
  ghost.material.onBeforeCompile(sh);
  assert.match(sh.vertexShader, /aMeta\.x \+ 1\.0/);
  assert.equal(sh.uniforms.uFallCount.value, 1);
  assert.equal(sh.uniforms.uFallKeys.value[0], 8);
  assert.equal(sh.uniforms.uFallKeys.value[1], 1e9, 'unused keys sort past every owner');
  assert.equal(sh.uniforms.uFallRows.value[0], body.row);
  assert.equal(depth.uniforms.uFallBodies, sh.uniforms.uFallBodies, 'colour and depth read one table');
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

test('a visible falling section keeps the same pose over ten LOD and residency swaps', () => {
  const scene = new Scene(), ctx = { scene, resources: createResourceRegistry() };
  const first = ownedBatch(7);
  scene.add(first);
  const ghosts = createGhostFalls(ctx);
  const b = { cut: 1, top: 15 };
  const entity = { fid: 7, x0: -2, x1: 2, z0: -2, z1: 2 };
  assert.equal(ghosts.attach(b, entity), true);
  b.pose.makeTranslation(2, -3.5, 1);
  ghosts.update();
  const row = b.row, matrix = [...b.pose.elements];
  const visible = () => scene.children.filter(o => o.userData.disasterGhost && o.visible);
  let old = first;
  for (let i = 0; i < 10; i++) {
    const next = ownedBatch(7);
    scene.add(next);
    old.visible = false;
    assert.equal(ctx.syncDisasterGhostSources(true), true);
    assert.equal(visible().length, 1);
    assert.equal(visible()[0].geometry.attributes.position, next.geometry.attributes.position);
    assert.equal(b.row, row);
    assert.deepEqual(b.pose.elements, matrix);
    scene.remove(old);
    old.visible = true;
    ctx.syncDisasterGhostSources();
    assert.equal(visible().length, 1, 'detached geometry cannot cast or draw a ghost');
    assert.equal(scene.children.filter(o => o.userData.disasterGhost).length, 1);
    old = next;
  }
  // Mutating a streamed chunk's source geometry in place invalidates its wrapper too.
  const replacement = ownedBatch(7).geometry;
  old.geometry = replacement;
  ctx.syncDisasterGhostSources();
  assert.equal(visible().length, 1);
  assert.equal(visible()[0].geometry.attributes.position, replacement.attributes.position);
  ghosts.reset();
  assert.equal(ctx.syncDisasterGhostSources, undefined);
});

test('standing and falling use the same ragged cut, and shadow uses the same released pose', () => {
  const scene = new Scene(), ctx = { scene, resources: createResourceRegistry() };
  const source = ownedBatch(7);
  source.material.onBeforeCompile = s => { installCraterShader(ctx, s); installDamageShader(ctx, s); };
  scene.add(source);
  const ghosts = createGhostFalls(ctx);
  const b = { cut: 2.134, top: 8.137, edgeLower: { cutY: 2.134, seed: 124, state: 3 }, edgeUpper: { cutY: 8.137, seed: 73, state: 2 } };
  ghosts.attach(b, { fid: 7, x0: -2, x1: 2, z0: -2, z1: 2 });
  const shader = () => ({
    uniforms: {}, vertexShader: 'void main() {\n#include <project_vertex>\n}',
    fragmentShader: 'void main() {\n#include <clipping_planes_fragment>\n#include <opaque_fragment>\n}',
  });
  const [standing, fall, depth] = [shader(), shader(), shader()];
  source.material.onBeforeCompile(standing);
  const [g] = b.ghosts;
  g.mesh.material.onBeforeCompile(fall);
  g.mesh.customDepthMaterial.onBeforeCompile(depth);
  const testCut = /if \(\(fLower > 0\.5.+vFallFloor\) discard;/;
  assert.equal(fall.fragmentShader.match(testCut)?.[0], depth.fragmentShader.match(testCut)?.[0]);
  assert.ok(fall.fragmentShader.match(testCut));
  const kernel = /float fractureLift\([^}]+}/;
  assert.equal(fall.fragmentShader.match(kernel)?.[0], standing.fragmentShader.match(kernel)?.[0]);
  assert.equal(fall.fragmentShader.match(kernel)?.[0], depth.fragmentShader.match(kernel)?.[0]);
  assert.equal(fall.fragmentShader.match(/float fractureLift\(/g).length, 1, 'inherited shader does not redeclare the helper');
  assert.match(fall.vertexShader, /#ifndef DISASTER_GHOST\s+if \(uSeis\.w/);
  assert.doesNotMatch(depth.vertexShader, /quakeOffset/);
  const pose = /vFallY = f\.y;\s+mvPosition = viewMatrix \* f;\s+gl_Position = projectionMatrix \* mvPosition;/;
  assert.equal(fall.vertexShader.match(pose)?.[0], depth.vertexShader.match(pose)?.[0]);
  assert.ok(depth.vertexShader.match(pose));
  const d = fall.uniforms.uFallBodies.value.image.data, off = b.row * TEXELS * 4;
  assert.equal(d[off + 16], Math.round(b.cut * 64) / 64);
  assert.equal(d[off + 20], Math.round(b.top * 64) / 64);
  assert.equal(d[off + 23], (3 * 64 + (124 & 63)) + (2 * 64 + (73 & 63)) * 512);
  ghosts.reset();
});

test('the cap draws only the stump below the cut, behind the real faces', () => {
  const { material, uniforms } = ghostMaterial(new MeshStandardMaterial(), 'cap');
  const sh = { uniforms: {}, vertexShader: 'void main() {\n#include <project_vertex>\n}', fragmentShader: 'void main() {\n#include <opaque_fragment>\n}' };
  material.onBeforeCompile(sh);
  assert.match(sh.fragmentShader, /vFallOrigY > fallEdge\(vFallCut,/);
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
  assert.ok(Math.abs(b.py - b.drop - ctx.getGroundY(b.px+b.dx*b.L*.5,b.pz+b.dz*b.L*.5)) < 1e-6, 'on the ground');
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

test('overlapping drops of the same owner keep independent floor spans and transforms in colour and depth', () => {
  const scene = new Scene(), source = ownedBatch(7);
  scene.add(source);
  const ghosts = createGhostFalls({ scene, resources: createResourceRegistry() });
  const host = { fid:7, x0:-2, x1:2, z0:-2, z1:2 };
  const upper = { cut:60, top:185 }, lower = { cut:0, top:60 };
  ghosts.attach(upper,host);
  ghosts.attach(lower,host);
  upper.pose.makeTranslation(0,-20,0);
  lower.pose.makeTranslation(0,-3,0);
  ghosts.update();
  assert.equal(ghosts.stats().ghostBatches,2);
  assert.notEqual(upper.row, lower.row);
  for (const body of [upper,lower]) {
    const g = body.ghosts[0];
    const sh = { uniforms:{}, vertexShader:'#include <project_vertex>', fragmentShader:'void main() {}' };
    g.mesh.customDepthMaterial.onBeforeCompile(sh);
    assert.equal(sh.uniforms.uFallCount.value, 1);
    assert.equal(sh.uniforms.uFallRows.value[0], body.row);
    const d = sh.uniforms.uFallBodies.value.image.data, o = body.row * TEXELS * 4;
    assert.equal(d[o + 16], body.cut);
    assert.equal(d[o + 20], body.top);
    assert.deepEqual([...d.subarray(o, o + 16)], body.pose.elements);
  }
  ghosts.detach(upper);
  assert.equal(ghosts.stats().ghostBatches,1);
  ghosts.reset();
});

test('bespoke architecture gets its structural system, never the generic box', () => {
  const own = (n, t) => ({ n, t, lm: { kind: 'own' } });
  assert.equal(classify(own('Autograph Tower · Thamrin Nine', 'office'), 402, 52 * 52, 'glass', 'concrete'), 'tower');
  assert.equal(classify(own('Menara BCA (Grand Indonesia)', 'office'), 234, 74 * 74, 'glass', 'concrete'), 'tower');
  assert.equal(classify(own('Mangkuluhur City Apartment', 'apartments'), 80, 33 * 33, 'concrete', 'concrete'), 'tower');
  assert.equal(classify(own('Apartemen Menteng', 'apartments'), 45, 40 * 40, 'concrete', 'concrete'), 'slab');
  assert.equal(classify(own('Grand Indonesia West Mall', 'mall'), 40, 200 * 120, 'concrete', 'concrete'), 'longspan');
  assert.equal(classify(own('Stasiun Gambir', 'train_station'), 22, 180 * 40, 'concrete', 'concrete'), 'longspan');
  assert.equal(classify(own('Kantor Gubernur DKI', 'government_office'), 30, 60 * 40, 'concrete', 'concrete'), 'civic');
  assert.equal(classify(own('RSCM', 'hospital'), 28, 80 * 60, 'concrete', 'concrete'), 'civic');
  assert.equal(classify(own('Ruko Sabang 12', 'commercial'), 11, 5 * 18, 'concrete', 'concrete'), 'frame');
  assert.equal(classify(own('Alfamart', 'convenience'), 6, 10 * 14, 'masonry', 'masonry'), 'frame');
  assert.equal(classify(own('Gedung DPR', 'government'), 12, 60 * 40, 'masonry', 'masonry'), 'civic');
  assert.equal(classify(own('Museum Tekstil Jakarta', 'museum'), 10, 30 * 40, 'masonry', 'masonry'), 'heritage');
  assert.equal(classify(own('Bangunan Jl. Belitung I', 'building'), 9, 15 * 20, 'masonry', 'masonry'), 'heritage');
  // The procedural city is unchanged: no bespoke flag, no structural system.
  assert.equal(classify({ n: 'Ruko', t: 'commercial' }, 11, 5 * 18, 'concrete', 'concrete'), 'block');
  assert.equal(classify({ n: 'Kantor', t: 'office' }, 160, 45 * 45, 'glass', 'concrete'), 'curtain');
  for (const kind of ['tower', 'slab', 'longspan', 'civic', 'frame']) {
    assert.ok(ARCHETYPES[kind].resist > 0 && ARCHETYPES[kind].pitch > 0, kind);
  }
});

test('a tower keeps its core: the upper floors go, never the whole shaft from a far blast', () => {
  const tags = { n: 'Menara Uji', t: 'office', lm: { kind: 'own' } };
  const { sim } = setup([feature('twr', [rect(60, -10, 20, 20)], 240, tags)]);
  const e = wave({ reach: 400, crater: 19, strength: 4 });
  const body = sim.query(0, 0, 400).find(b => b.id === 'twr');
  for (let s = 0; s < 24; s++) {
    const r = solve(sim, { ...e, seed: s }, contact(body, e));
    if (!r) continue;
    assert.equal(r.arch.kind, 'tower');
    if (r.state === 3) assert.ok(r.cutY >= .42 * 240 - 1e-9 && r.cutY <= .76 * 240 + 1e-9, `core stands to ${r.cutY}`);
  }
  sim.dispose();
});

test('a shopfront storey either holds or drops the whole ruko, never half of it', () => {
  const tags = { n: 'Ruko Uji', t: 'commercial', lm: { kind: 'own' } };
  const { sim } = setup([feature('ruko', [rect(30, -3, 6, 16)], 12, tags)]);
  const body = sim.query(0, 0, 160).find(b => b.id === 'ruko');
  let seen = 0;
  for (let s = 0; s < 40; s++) {
    const e = wave({ seed: s, strength: .4 + s * .05 });
    const r = solve(sim, e, contact(body, e));
    if (!r) continue;
    seen++;
    assert.equal(r.arch.kind, 'frame');
    assert.notEqual(r.state, 3);
    if (r.state === 4) assert.equal(r.cutY, body.y0);
  }
  assert.ok(seen > 0);
  sim.dispose();
});

test('a surface burst excavates a monument standing in its bowl; a plaza wider than the bowl only cracks', () => {
  const { sim } = setup([
    feature('mon', [rect(96, -20, 40, 40)], 140, { mon: 1, n: 'Monumen Nasional' }),
    feature('deck', [rect(-260, -260, 520, 520)], 1, { plaza: 1, n: 'Plaza' }),
  ]);
  const e = wave({ reach: 900, crater: 150, nuclear: true });
  const bodies = sim.query(0, 0, 400);
  const mon = solve(sim, e, contact(bodies.find(b => b.id === 'mon'), e));
  assert.equal(mon.state, 4);
  assert.equal(mon.cutY, 0);
  assert.equal(mon.arch.persist, false, 'nothing is left lying in the crater');
  assert.equal(mon.arch.mode, 'pancake', 'it goes straight down with the ground, never tipping on its footing');
  const deck = solve(sim, e, contact(bodies.find(b => b.id === 'deck'), e));
  assert.ok(!deck || deck.state <= 2);
  sim.dispose();
});

test('a shaft whose base fails breaks at its root; the plinth and foundation never tip', () => {
  const { sim } = setup([feature('mon', [rect(96, -20, 40, 40)], 132, { mon: 1, n: 'Monumen Nasional' })]);
  const body = sim.query(0, 0, 400).find(b => b.id === 'mon');
  // A burst just outside the bowl, and a strike at the foot of the shaft.
  for (const e of [wave({ nuclear: true, crater: 150, reach: 900, x: -60 }), wave({ fid: 0, y: 2, x: 96, crater: 30 })]) {
    const hit = solve(sim, e, contact(body, e));
    assert.equal(hit.graph.failedAt, 0, 'the base fails');
    assert.equal(hit.state, 3, 'the shaft breaks; the record is not a whole-body failure');
    assert.ok(Math.abs(hit.cutY - .13 * 132) < 1e-6, `root break at ${hit.cutY}`);
  }
  sim.dispose();
});

test('one pass serves many owners of a batch: sorted keys, binary search, rows recycled', async () => {
  const { SLOTS, ROWS } = await import('../src/disaster/ghost-fall.js');
  const scene = new Scene(), source = ownedBatch(3);
  scene.add(source);
  const ghosts = createGhostFalls({ scene, resources: createResourceRegistry() });
  const host = fid => ({ fid, x0: -1, x1: 1, z0: -1, z1: 1 });
  const bodies = [];
  // Attach in reverse so the pass must sort.
  for (let k = 99; k >= 0; k--) { const b = { cut: k, top: k + 3 }; assert.ok(ghosts.attach(b, host(k * 7))); bodies.push(b); }
  assert.equal(ghosts.stats().ghostBatches, 1, `${bodies.length} owners, one pass (SLOTS ${SLOTS})`);
  const g = bodies[0].ghosts[0];
  const sh = { uniforms: {}, vertexShader: '#include <project_vertex>', fragmentShader: 'void main() {}' };
  g.mesh.customDepthMaterial.onBeforeCompile(sh);
  const keys = [...sh.uniforms.uFallKeys.value.subarray(0, 100)];
  assert.deepEqual(keys, [...keys].sort((a, b) => a - b));
  // The GLSL search is mirrored here on the same arrays.
  const find = owner => {
    let lo = 0, hi = sh.uniforms.uFallCount.value - 1;
    for (let k = 0; k < 8 && lo <= hi; k++) {
      const mid = (lo + hi) >> 1, key = sh.uniforms.uFallKeys.value[mid];
      if (Math.abs(key - owner) < .5) return sh.uniforms.uFallRows.value[mid];
      if (key < owner) lo = mid + 1; else hi = mid - 1;
    }
    return -1;
  };
  for (const b of bodies) assert.equal(find(b.fid + 1), b.row);
  assert.equal(find(2), -1);
  assert.ok(2 ** 8 >= SLOTS, 'eight steps cover a full pass');
  const row = bodies[5].row;
  ghosts.detach(bodies[5]);
  const again = { cut: 0, top: 1 };
  ghosts.attach(again, host(1000));
  assert.equal(again.row, row, 'a freed row is reused');
  assert.ok(ROWS >= 128 * 2);
  ghosts.reset();
});

test('node owners: a figure is a statue, a station entrance a light portal, a realm an ensemble', async () => {
  const { nodeKind, archetype } = await import('../src/disaster/archetype.js');
  assert.equal(nodeKind({ n: 'Monumen Selamat Datang', t: 'monument' }), 'statue');
  assert.equal(nodeKind({ n: 'Patung Kuda', t: '' }), 'statue');
  assert.equal(nodeKind({ n: 'MRT Bundaran HI · Pintu D', t: 'train_station' }), 'portal');
  assert.equal(nodeKind({ n: 'Bundaran SCBD, Kanopi Daun SCBD Park & Fasilitas EV Hub', t: 'streetscape' }), 'ensemble');
  assert.equal(nodeKind({ n: 'Median Jl. Majapahit', t: 'streetscape' }), 'ensemble');
  const a = archetype({ kind: 'm', rec: { n: 'Taman', t: 'park' } }, 16, 900, {});
  assert.equal(a.kind, 'ensemble');
  assert.ok(a.ensemble && !a.persist && !a.snap, 'never one rigid body');
});
