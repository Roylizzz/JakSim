import { createLastWave, lastWaveTime } from '../src/disaster/meteor-dust.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerScreens } from '../src/disaster/attachments.js';
import { BufferGeometry, Float32BufferAttribute, Mesh, Group, MeshStandardMaterial, Scene } from 'three';
import { createStreetStreamer } from '../src/world/streetscape/street-furniture.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { createProps } from '../src/disaster/props.js';

test('a cold pole falls before a bolted bollard, blocks only its footprint and survives LRU replacement', t => {
  const root = new Group();
  const ctx = { scene: new Scene(), state: {}, analyticalPicker: { setSupportedHeight() {} } };
  ctx.scene.add(root);
  const sim = ctx.disaster = createSimulation(ctx);
  sim.install('terrain', { blocked: () => false });
  sim.install('props', createProps(ctx, sim));
  const unitList = ['clusterLamp', 'bollard'].map(kind => ({
    kind, p: [0,0,0, .1,0,0, 0,4,0], n: [0,0,1, 0,0,1, 0,0,1], c: Array(9).fill(1),
    vCnt: 3, iCnt: 3, mZ: 1,
  }));
  const qBuf = new Float32Array([20,0,0,0,1,1,1,1,1,1, 20,0,2,0,1,1,1,1,1,1]);
  const entry = { kind: 'static', bm: { name: 'band', layer: 0 }, cx: 20, cz: 0,
    uIdxArr: [0,1], cnt: 2, nV: 6, nI: 6, estBytes: 900, minZ: 1, qBuf };
  const mat = new MeshStandardMaterial();
  const stream = ctx.streetStreamer = createStreetStreamer({ ctx, scene: ctx.scene, streetStreamRoot: root,
    lazyCells: [entry], unitList, mat, SHRUB_CFG: [], CELL_S: 280, maxResidentBytes: 1100 });
  t.after(() => { sim.dispose(); stream.dispose(); mat.dispose(); });
  const e = { x: 0, z: 0, vx: 1, vz: 0, speed: 20, reach: 100, strength: .59, time: 0 };
  sim.ledger.impacts.push(e);
  sim.props.onStreetReady();
  sim.time = .99; sim.props.step();
  assert.equal(sim.ledger.props.size, 0);
  sim.time = 1.7; sim.props.step();
  assert.equal(sim.ledger.props.size, 1);
  assert.equal(sim.blocked(22, 0, .3), true);
  assert.equal(sim.blocked(22, 1, .3), false);
  stream.update(0, 0, 5, 1);
  const motion = entry.mesh.geometry.attributes.aPropFall.array.slice();
  assert.ok(motion[0] > 1 && motion[2] === 1);
  assert.ok(motion.slice(12).every(x => !x));
  stream.update(5000, 0, 5, 8);
  assert.equal(entry.mesh, null);
  stream.update(0, 0, 5, 9);
  assert.deepEqual(entry.mesh.geometry.attributes.aPropFall.array, motion);
  sim.reset();
  stream.update(0, 0, 5, 10);
  assert.equal(entry.mesh.geometry.attributes.aPropFall, undefined);
  assert.equal(entry.estBytes, 900);
  assert.equal(sim.blocked(22, 0, .3), false);
});


test('a meteor lifts an existing tent once and preserves the fallback for secondary fragments', () => {
  for (const secondary of [true,false]) {
    const unit = { kind:'tent', p:[0,0,0, 2,0,1, 1,2,2], vCnt:3 };
    const entry = { bm:{ name:'roof' }, cx:0, cz:0, qBuf:[12,0,0,0,1,1,1,1,1,1] };
    const ctx = { analyticalPicker:{ setSupportedHeight() {} }, streetStreamer:{
      visitFurniture(x,z,r,fn) { fn(entry,unit,0,0,12); }, reserveMotion() {},
    }};
    const sim = createSimulation(ctx), lifted = [];
    sim.install('debris', { spawn: p => lifted.push(p) });
    sim.install('terrain', { blocked: () => false });
    sim.install('props', createProps(ctx,sim));
    const e = { x:0, z:0, time:0, size:'besar', crater:49, reach:260, speed:119, seed:37, secondary };
    sim.props.impact(e);
    sim.time = .8;
    sim.props.step();
    assert.equal(lifted.length, Number(!secondary));
    if (!secondary) assert.ok(lifted[0].vy > 0 && typeof lifted[0].pose === 'function');
    sim.dispose();
  }
});

test('a severed host removes the matching screen, frame and light once, then reset restores all indices', () => {
  const ctx = { SH:{}, state:{}, analyticalPicker:{ setSupportedHeight() {} } };
  const sim = createSimulation(ctx);
  const pieces = [];
  sim.install('debris',{ spawn: p => pieces.push(p) });
  sim.install('props',createProps(ctx,sim));
  const geo = n => new BufferGeometry().setAttribute('position',new Float32BufferAttribute(new Float32Array(n*3),3));
  const batches = [12,12,12].map(n=>new Mesh(geo(n)));
  const panels = [0,1].map(i=>({ fid:i, x:10*i, z:0, y:6, w:8, h:4, tx:1, tz:0, frame:i, face:i*6, glow:i*6 }));
  registerScreens(ctx,panels,...batches,[geo(6),geo(6)]);
  const damage = cutY => sim.damage({ id:'host', fid:1, state:3, cutY, pressure:.8 },{ x:0,z:0 });
  damage(11);
  assert.equal(pieces.length,0);
  damage(8);
  damage(4);
  assert.equal(pieces.length,5);
  assert.ok(ctx.SH.damageDirty && ctx.SH.localCutDirty);
  for (const m of batches) assert.deepEqual([...m.geometry.index.array],[0,1,2,3,4,5,6,6,6,6,6,6]);
  sim.reset();
  for (const m of batches) assert.deepEqual([...m.geometry.index.array],Array.from({length:12},(_,i)=>i));
  sim.props.impact({ time:0,x:0,y:6,z:0,reach:80,speed:10,strength:1 });
  sim.props.step();
  assert.equal(sim.ledger.props.size,1);
  sim.time=1.1;
  sim.props.step();
  assert.equal(sim.ledger.props.size,2);
  sim.dispose();
});

test('a loose meteor prop flexes, survives rebind and hands off once to the solver on the dust crest', () => {
  const lifted = [], unit = { kind: 'tent', p: [0,0,0, 2,0,1, 1,2,2], vCnt: 3 };
  const entry = { bm: { name: 'roof' }, cx: 0, cz: 0, qBuf: [55,0,0,0,1,1,1,1,1,1] };
  const ctx = { analyticalPicker: { setSupportedHeight() {} }, streetStreamer: {
    visitFurniture(x,z,r,fn) { fn(entry, unit, 0, 0, 55); }, reserveMotion() {},
  }};
  const sim = createSimulation(ctx);
  sim.install('debris', { spawn: p => lifted.push(p) });
  sim.install('terrain', { blocked: () => false });
  sim.install('props', createProps(ctx, sim));
  const e = { x: 0, z: 0, time: 0, size: 'kecil', crater: 19, reach: 105, speed: 76, seed: 8 };
  sim.pressure = () => .145; // below initial release for this mount
  sim.props.impact(e);
  sim.time = sim.arrival(e, 55) + .001;
  sim.props.step();
  const r = sim.ledger.props.get('roof:0:0:0');
  const at = lastWaveTime(createLastWave(e), 55);
  assert.equal(r.releaseAt, at);
  const g = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(unit.p, 3));
  sim.props.bind(entry, g);
  assert.ok(g.attributes.aPropFall.getX(0) > 0 && g.attributes.aPropFall.getZ(0) < 0);
  sim.time = at - .001; sim.props.step();
  assert.equal(lifted.length, 0);
  sim.time = at + .001; sim.props.step();
  assert.equal(lifted.length, 1);
  assert.equal(r.lastWaveAt, at);
  assert.ok(r.rotation && lifted[0].vx > 0);
  sim.props.impact(e);
  sim.props.step();
  assert.equal(lifted.length, 1);
  assert.equal(sim.ledger.props.size, 1);
  sim.reset();
  assert.equal(sim.props.stats().fronts, 0);
  sim.dispose();
  g.dispose();
});
