import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Matrix4, Quaternion, Scene, Vector3 } from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createLastWave } from '../src/disaster/meteor-dust.js';
import { createDebris } from '../src/disaster/debris.js';
import { rng } from '../src/disaster/random.js';
import { createSimulation } from '../src/disaster/simulation.js';

const piece = {
  x: 9, y: 5, z: -9, sx: 2, sy: .5, sz: 1.4, vx: 0, vy: 0, vz: 0,
  color: 0xa06442, seed: 24, material: 'masonry', entityId: 'b4',
};
const close = (a, b, tolerance = 1e-5) => assert.ok(Math.abs(a - b) < tolerance, `${a} vs ${b}`);

async function fixture(t, getGroundY = () => 0, mobileLite = false) {
  const ctx = { scene: new Scene(), resources: createResourceRegistry(), getGroundY, CFG: { mobileLite } };
  const sim = { time: 0, ledger: { impacts: [{ x: 0, z: 0, reach: 260 }], debris: [] } };
  const d = sim.debris = await createDebris(ctx, sim);
  t.after(() => d.dispose());
  function tick(n) {
    for (let i = 0; i < n; i++) {
      sim.time += 1 / 60;
      d.step(1 / 60);
    }
  }
  function pose(alpha = 1) {
    d.render(alpha);
    const mesh = ctx.scene.children.find(m => m.visible);
    const p = new Vector3(), q = new Quaternion(), s = new Vector3(), m = new Matrix4();
    mesh.getMatrixAt(0, m);
    m.decompose(p, q, s);
    return { p, q, s, mesh };
  }
  return { d, ctx, sim, tick, pose, ledger: sim.ledger.debris };
}

test('only light meteor dressing rides the last wave and settles without blocking paths', async t => {
  const event = { x:0, z:0, time:0, crater:19, reach:105 };
  const a = await fixture(t), b = await fixture(t);
  const tile = { ...piece, x:27, z:0, y:24, sy:.075, material:'steel' };
  a.d.spawn({ ...tile, sheet: { event, wave:createLastWave(event) } });
  b.d.spawn(tile);
  a.tick(10); b.tick(10);
  close(a.pose().p.x, b.pose().p.x);
  a.tick(60); b.tick(60);
  assert.ok(a.pose().p.x > b.pose().p.x && a.pose().p.y > b.pose().p.y);
  a.tick(840);
  assert.equal(a.ledger.length, 1);
  assert.ok(a.ledger[0].cosmetic);
  const sim = createSimulation({ analyticalPicker: { setSupportedHeight() {} } });
  sim.obstruct(a.ledger[0]);
  assert.equal(sim.blocked(a.ledger[0].x,a.ledger[0].z), false);
  sim.dispose();
});

test('source tint, dimensions and yaw survive instancing; rendering interpolates without advancing physics', async t => {
  const { d, tick, pose, ledger } = await fixture(t);
  assert.ok(d.spawn({ ...piece, angle: .6, vx: 5, material: 'steel' }));
  tick(1);
  const a = pose(0), mid = pose(.5), b = pose(1);
  for (const axis of ['x', 'y', 'z']) {
    close(a.p[axis], piece[axis]);
    close(a.s[axis], piece[`s${axis}`]);
    close(mid.p[axis], (a.p[axis] + b.p[axis]) * .5);
  }
  close(a.q.y, Math.sin(.3));
  assert.ok(b.p.x > a.p.x && a.q.angleTo(b.q) > .001);
  close(mid.q.angleTo(a.q), mid.q.angleTo(b.q), .0001);
  assert.deepEqual(pose(1).p, b.p);
  assert.equal(ledger.length, 0);
  const tint = new Color();
  a.mesh.getColorAt(0, tint);
  assert.equal(tint.getHex(), piece.color);
  assert.ok(a.mesh.material.metalness > .5 && a.mesh.userData.dyn);
  assert.ok(a.mesh.geometry.attributes.position.count > 36);
});

test('sloped terrain contact, friction, sleeping and deformation keep the ledger and submitted pose aligned', async t => {
  let delta = 0;
  const ground = (x, z) => 1 + x * .02 - z * .05 + delta;
  const { d, tick, pose, ledger } = await fixture(t, ground);
  d.spawn({ ...piece, vx: 2 });
  tick(720);
  assert.equal(d.stats().slept, 1);
  assert.equal(d.stats().tiles, 0);
  const r = ledger[0];
  assert.equal(r.entityId, piece.entityId);
  assert.equal(r.seed, piece.seed);
  assert.ok(r.x > piece.x && r.x < piece.x + 8);
  close(r.y - r.sy / 2, ground(r.x, r.z), .16);
  const { mesh, p } = pose();
  close(p.y, r.y);
  const version = mesh.instanceMatrix.version;
  tick(30);
  pose(.25);
  assert.equal(mesh.instanceMatrix.version, version);
  delta = -3;
  d.impact({ x: r.x, z: r.z, reach: 10 });
  close(pose().p.y, p.y - 3);
  close(r.y, p.y - 3);
});

test('a sleeping slab remains a physical support for later chunks', async t => {
  const { d, tick, ledger } = await fixture(t);
  d.spawn({ ...piece, y: .25, sx: 8, sz: 8 });
  tick(360);
  assert.equal(d.stats().supports, 1);
  d.spawn({ ...piece, y: 1, seed: 7 });
  tick(450);
  assert.equal(d.stats().slept, 2);
  close(ledger[1].y - ledger[1].sy / 2, ledger[0].y + ledger[0].sy / 2, .04);
});

test('far field and thin panes use seeded ballistics, slide to rest on the thin axis and replay exactly', async t => {
  const { d, sim, tick, ledger, pose } = await fixture(t, () => -4);
  function run() {
    d.spawn({ ...piece, x: 200, vx: 2 });
    d.spawn({ ...piece, material: 'glass', sz: .06, sy: 2.3, seed: 99, angle: .7 });
    assert.equal(d.stats().analytic, 2);
    tick(600);
    assert.equal(d.stats().settled, 2);
    assert.equal(d.stats().tiles, 0);
    const glass = ledger.find(r => r.material === 'glass');
    close(glass.sy, .06);
    close(glass.y, -3.97);
    pose();
    return structuredClone(ledger);
  }
  const first = run();
  d.reset();
  sim.time = 0;
  assert.equal(ledger.length, 0);
  assert.deepEqual(run(), first);
});

test('bounded mixed load settles once per accepted piece, replays identically and frees every owned resource', async t => {
  const { d, ctx, sim, tick, ledger } = await fixture(t, () => 0, true);
  const { rigidLimit, activeLimit } = d.stats();
  assert.equal(d.spawn({ ...piece, y: NaN }), false);
  assert.equal(d.spawn({ ...piece, sy: -1 }), false);
  assert.equal(d.spawn({ ...piece, x: Number.MAX_VALUE }), false);
  function run() {
    const random = rng(22);
    for (let i = 0; i < activeLimit; i++) {
      assert.ok(d.spawn({ ...piece, seed: i, x: i % 10 * 4, z: Math.floor(i / 10) * 5,
        y: 1 + random() * 12, vx: random() - .5, vz: random() - .5 }));
    }
    assert.equal(d.spawn(piece), false);
    assert.equal(d.stats().rigid, rigidLimit);
    assert.equal(d.stats().active, activeLimit);
    tick(1200);
    d.render(1);
    assert.equal(new Set(ledger.map(r => r.seed)).size, activeLimit);
    assert.equal(d.stats().active, 0);
    assert.equal(ctx.scene.children.reduce((n, m) => n + m.count, 0), activeLimit);
    return structuredClone(ledger);
  }
  const first = run();
  d.reset();
  assert.ok(ctx.scene.children.every(m => !m.visible && !m.count));
  sim.time = 0;
  assert.deepEqual(run(), first);
  const owned = ctx.scene.children.flatMap(m => [m, m.geometry, m.material]);
  let cleaned = 0;
  for (const target of owned) target.addEventListener('dispose', () => cleaned++);
  ctx.resources.disposeAll();
  d.dispose();
  assert.equal(cleaned, owned.length);
  assert.equal(ctx.scene.children.length, 0);
  assert.equal(ctx.resources.getSummary().scopeCount, 0);
  assert.equal(ledger.length, 0);
  assert.equal(d.spawn(piece), false);
});

test('controller indexes settled obstructions, not airborne pieces; frame cadence does not alter the fixed clock', async t => {
  const ctx = {
    scene: new Scene(), resources: createResourceRegistry(), getGroundY: () => 0,
    analyticalPicker: { setSupportedHeight() {} },
  };
  const sim = createSimulation(ctx);
  t.after(() => sim.dispose());
  sim.install('terrain', { blocked: () => false });
  sim.install('debris', await createDebris(ctx, sim));
  function replay(hz) {
    sim.ledger.launches.push({ tick: 0 });
    sim.debris.spawn(piece);
    sim.advanceFrame(0);
    assert.equal(sim.time, 0);
    assert.equal(sim.blocked(piece.x, piece.z), false);
    for (let frame = 0; frame < hz * 8; frame++) sim.advanceFrame(1 / hz);
    assert.equal(sim.time, 8);
    assert.equal(sim.ledger.debris.length, 1);
    const r = sim.ledger.debris[0];
    assert.ok(sim.blocked(r.x, r.z));
    sim.reset();
    assert.equal(sim.blocked(r.x, r.z), false);
    return r;
  }
  assert.deepEqual(replay(24), replay(120));
});

test('persistent capacity never overwrites an already published obstacle', async t => {
  const { d, ledger, tick, pose } = await fixture(t, () => 0, true);
  const { capacity, activeLimit } = d.stats();
  const far = { ...piece, x: 300, y: .25 };
  for (let i = 0; i < capacity; i += activeLimit) {
    for (let j = 0; j < Math.min(activeLimit, capacity - i); j++) {
      assert.ok(d.spawn({ ...far, x: far.x + i + j }));
    }
    tick(15);
  }
  assert.equal(ledger.length, capacity);
  assert.equal(d.spawn(piece), false);
  assert.equal(d.stats().dropped, 1);
  assert.equal(pose().mesh.count, capacity);
  assert.deepEqual(new Set(ledger.map(r => r.x)), new Set(Array.from({ length: capacity }, (_, i) => far.x + i)));
});

test('an unusually long flight releases the rigid slot without publishing midair debris', async t => {
  const { d, ledger, tick, pose } = await fixture(t);
  d.spawn({ ...piece, y: 2000 });
  tick(901);
  assert.equal(d.stats().demoted, 1);
  assert.equal(d.stats().analytic, 1);
  assert.equal(d.stats().tiles, 0);
  assert.equal(ledger.length, 0);
  const height = pose().p.y;
  tick(1);
  assert.ok(pose().p.y < height);
  tick(1800);
  assert.equal(ledger.length, 1);
  close(ledger[0].y, piece.sy * .5);
});

test('excavation throws gravel and blocks, with a wider footprint at higher ejecta energy', async t => {
  const strike = async ejecta => {
    const { d, tick, ledger } = await fixture(t);
    d.impact({ x:0, z:0, reach:260, seed:92, crater:49, energy:{ ejecta, steep:1 } });
    tick(60*25);
    assert.ok(ledger.length >= 25 && ledger.every(p => p.material === 'rock'));
    assert.ok(ledger.some(p => p.sx < .3) && ledger.some(p => p.sx > 1));
    return ledger.reduce((sum,p) => sum + Math.hypot(p.x,p.z),0) / ledger.length;
  };
  const low = await strike(.32), high = await strike(1);
  assert.ok(high > low*1.2, low + ' -> ' + high);
});

for (const rigid of [true,false]) test('fast '+(rigid?'rigid':'ballistic')+' rubble hits the next facade, rebounds and comes to rest', async t=>{
  const wall = {id:'wall',fid:8,y0:0,y1:16,rings:[[[12,-12],[13,-12],[13,-6],[12,-6]]]};
  const ctx = { scene:new Scene(), resources:createResourceRegistry(), getGroundY:()=>0,
    inRing:()=>false, analyticalPicker:{setSupportedHeight(){}, buildingsInBox(x,z,X,Z,y,visit){
      visit({...wall,id:piece.entityId,fid:4,rings:[[[10,-12],[11,-12],[11,-6],[10,-6]]]});
      visit(wall);
    }}};
  const sim = createSimulation(ctx), impacts=[];
  sim.ledger.launches.push({tick:0});
  sim.install('terrain',{waterAt:()=>false});
  sim.install('structures',{impact:e=>impacts.push(e)});
  const d = await createDebris(ctx,sim);
  sim.install('debris',d);
  t.after(()=>sim.dispose());
  assert.ok(d.spawn({...piece,sy:rigid ? .5 : .1,vx:40}));
  assert.equal(d.stats().rigid,Number(rigid));
  sim.advanceFrame(8);
  assert.equal(impacts.length,1);
  assert.equal(impacts[0].targetId,wall.id);
  assert.equal(impacts[0].chainDepth,1);
  assert.equal(impacts[0].crater,0);
  const [rest] = sim.ledger.debris;
  assert.ok(rest.x<11 && Math.abs(rest.y-rest.sy*.5)<.15);
});

test('videotron sections articulate, separate, and settle without hanging joints', async t => {
  const { d, tick, ledger } = await fixture(t);
  const pieces = Array.from({length:5},(_,i)=>({...piece,x:9,z:2*i,y:11,angle:-Math.PI/2,
    material:'steel',sz:.16,seed:19+i,vy:i*.4,vx:5}));
  d.panels(pieces);
  assert.equal(d.stats().joints,4);
  tick(60);
  assert.equal(d.stats().joints,0);
  tick(1200);
  assert.equal(ledger.length,5);
  assert.ok(ledger.every(p=>p.y-p.sy*.5<.5));
  d.panels(pieces);
  d.reset();
  assert.equal(d.stats().joints,0);
});

test('a full solver lays its smallest loose fragment down instead of refusing a larger thrown piece', async t => {
  const { d, sim } = await fixture(t, () => 0, true);
  const { activeLimit } = d.stats();
  for (let i = 0; i < activeLimit; i++)
    assert.ok(d.spawn({ ...piece, sx: .3, sy: .2, sz: .25, material: 'rock', seed: i, x: 200 + i % 20, z: Math.floor(i / 20), y: 6 }));
  const before = d.stats();
  assert.equal(d.spawn({ ...piece, sx: .2, sy: .2, sz: .2, x: 220, seed: 9001 }), false, 'a pebble does not evict a pebble');
  assert.ok(d.spawn({ ...piece, sx: 2.4, sy: 1.1, sz: 1.6, x: 230, seed: 9002, vx: 14, vy: 6 }), 'a kiosk-sized piece gets a slot');
  const after = d.stats();
  assert.equal(after.active, activeLimit);
  assert.equal(after.retired, 1);
  assert.equal(after.settled, before.settled + 1, 'the retired fragment rests on the ground, it is not deleted');
  assert.equal(sim.ledger.debris.at(-1).y, .1, 'laid on the ground on its thin axis');
});
