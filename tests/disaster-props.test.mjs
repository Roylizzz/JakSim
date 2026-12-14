import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, MeshStandardMaterial, Scene } from 'three';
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
