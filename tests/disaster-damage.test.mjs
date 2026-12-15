import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { CELL, ENVELOPE, FID_PAGES, damageUniforms, envelopeClass, installDamageShader, stampDamageOwners } from '../src/disaster/damage-gpu.js';
import { BLACKOUT_RADII, installCraterShader } from '../src/disaster/crater-shader.js';
import { createDamageView } from '../src/disaster/damage-view.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { indexStaticTriangles } from '../src/world/index-static-triangles.js';
import { splitGeometryByGrid } from '../src/world/spatial-split.js';

function fixture() {
  const ctx = { SX0: -512, SZ0: -512, SX1: 512, SZ1: 512, resources: createResourceRegistry(),
    getGroundY: () => -7.5, SH: {}, U: { uCityOn: { value: 1 } } };
  const uniforms = damageUniforms(ctx);
  const view = createDamageView(ctx, {});
  function read(key, offset) {
    const bytes = uniforms.uDamageAtlas.value.image.data;
    const page = bytes[key * 4] + 256 * bytes[key * 4 + 1] + 65536 * bytes[key * 4 + 2];
    if (!page) return null;
    const i = (256 * page + offset) * 4;
    return bytes[i + 2] ? [(bytes[i] + 256 * bytes[i + 1]) / 64 - 128, bytes[i + 2], bytes[i + 3]] : null;
  }
  function spatial(x, z) {
    const grid = uniforms.uDamageGrid.value;
    const a = Math.floor((x - grid.x) / CELL), b = Math.floor((z - grid.y) / CELL);
    return read(FID_PAGES + (a >> 4) + grid.z * (b >> 4), (a % 16) + (b % 16) * 16);
  }
  return { ctx, uniforms, view, spatial, owner: fid => read(fid >> 8, fid % 256) };
}

test('sparse FT pages survive growth, coexist with spatial cells and upload only dirty rows', () => {
  const { ctx, view, owner, uniforms } = fixture();
  const ids = [0, 1, 255, 256, 65535, 65536, 16777214];
  for (let i = 1; i <= 512; i++) ids.push(i * 257);
  for (const fid of ids) view.damage({ fid, cutY: fid % 407 - 12.25, state: 2, seed: fid });
  view.render();
  for (const fid of ids) assert.deepEqual(owner(fid), [fid % 407 - 12.25, 2, fid & 63]);
  assert.equal(owner(258), null);
  assert.equal(view.stats().skipped, 0);
  assert.equal(ctx.resources.getSummary().scopeCount, 1);
  const tex = uniforms.uDamageAtlas.value;
  const version = tex.version;
  view.render();
  assert.equal(tex.version, version);
  view.damage({ fid: 1, state: 4, cutY: 0, seed: 5 });
  view.render();
  assert.equal(tex.version, version + 1);
  assert.equal(tex.updateRanges.length, 1);
  assert.equal(tex.updateRanges[0].count, tex.image.width * 4);
  assert.deepEqual(owner(1), [0, 4, 5]);
  assert.equal(uniforms.uDamageOn.value, true);
  assert.equal(ctx.SH.damageDirty, true);
  let disposed = 0;
  tex.addEventListener('dispose', () => disposed++);
  view.reset();
  view.dispose();
  assert.equal(disposed, 1);
  assert.equal(ctx.U.uCityOn.value, 0);
  assert.equal(ctx.SH._forceImmediate, true);
  assert.equal(uniforms.uDamageAtlas.value, null);
  assert.equal(uniforms.uDamageOn.value, false);
  assert.equal(ctx.resources.getSummary().scopeCount, 0);
  assert.equal(view.stats().bytes, 0);
  view.damage({ fid: 2, cutY: 4.5, state: 2, seed: 17 });
  view.render();
  assert.equal(owner(1), null);
  assert.deepEqual(owner(2), [4.5, 2, 17]);
  view.dispose();
});

test('spatial fringe covers projecting detail without filling a courtyard or overwriting FT owners', () => {
  const { view, owner, spatial } = fixture();
  const ring = r => [[-r, -r], [r, -r], [r, r], [-r, r]];
  const entity = { rings: [ring(44), ring(16)], z0: -44, z1: 44 };
  view.damage({ fid: 17, state: 1, cutY: 4, entity, seed: 0 });
  view.damage({ fid: 1234, state: 3, cutY: 21.25, entity, seed: 17 });
  view.damage({ fid: 4567, state: 1, cutY: 8, entity, seed: 29 });
  view.render();
  assert.deepEqual(owner(1234), [21.25, 3, 17]);
  assert.deepEqual(owner(4567), [8, 1, 29]);
  assert.deepEqual(spatial(-45, 18), [21.25, 3, 17]);
  assert.deepEqual(spatial(33, -43), [21.25, 3, 17]);
  assert.equal(spatial(0, 0), null);
  assert.equal(spatial(80, 3), null);
  view.impact({ x: 0, z: 0, radius: 5, crater: 19, seed: 141 });
  view.render();
  assert.deepEqual(spatial(0, 0), [-7.5, 4, 141 & 63]);
  assert.deepEqual(spatial(20, 0), [-7.5, 4, 141 & 63]);
  assert.deepEqual(spatial(34, 0), [21.25, 3, 17]);
  assert.deepEqual(owner(1234), [21.25, 3, 17]);
  view.dispose();
});

function decode(attr, i) {
  return attr.getX(i) + (attr.itemSize > 1 ? attr.getY(i) * 256 : 0)
    + (attr.itemSize > 2 ? attr.getZ(i) * 65536 : 0) - 1;
}

test('LMK owner bytes preserve indexed seams and survive spatial splitting', () => {
  const parts = [-1, 0, 65535, 87531].map((fid, i) => {
    const g = new THREE.PlaneGeometry(12, 5).translate(16 + i * 64, 0, 0).toNonIndexed();
    g.userData.fid = fid;
    return g;
  });
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(parts.flatMap(g => [...g.attributes.position.array]), 3));
  stampDamageOwners(merged, parts);
  const split = splitGeometryByGrid(merged, 64);
  assert.equal(split.length, 4);
  for (let i = 0; i < 4; i++) {
    const g = split[i];
    indexStaticTriangles(g);
    assert.equal(g.attributes.position.count, 4);
    assert.equal(g.index.count, 6);
    for (let j = 0; j < 4; j++) assert.equal(decode(g.attributes.aDamageId, j), parts[i].userData.fid);
  }
});

test('real LMK macro and micro flush release CPU owners after upload', async t => {
  globalThis.window = {};
  t.after(() => { delete globalThis.window; });
  const ctx = { REC: { b: [] }, GPU: { tier: 3 }, PICK: [], LATTICE: [], scene: new THREE.Scene(), patch: m => m, sanitizeGeometry() {} };
  await initLandmarkToolkit(ctx);
  const m = new THREE.MeshStandardMaterial();
  for (const id of [41, 500]) {
    const x = id === 41 ? 50 : 100;
    ctx.LMK.put(m, new THREE.BoxGeometry(8, 24, 8).translate(x, 12, 20), id);
    ctx.LMK.put(m, new THREE.BoxGeometry(1, 1, 1).translate(x, 27, 20), id);
  }
  ctx.LMK.flush();
  assert.ok(ctx.LMK_DETAIL.length);
  assert.ok(ctx.PICK.length);
  for (const mesh of ctx.scene.children) {
    const { position, aDamageId } = mesh.geometry.attributes;
    assert.equal(aDamageId.count, position.count);
    for (let i = 0; i < position.count; i++) assert.equal(decode(aDamageId, i), position.getX(i) < 75 ? 41 : 500);
    aDamageId.onUploadCallback();
    assert.equal(aDamageId.array, null);
  }
});

test('the envelope class rides in the atlas with the seed', () => {
  const box = h => ({ y0: 0, y1: h });
  assert.equal(envelopeClass({ facing: 'glass', material: 'concrete', entity: box(120) }), ENVELOPE.glass);
  assert.equal(envelopeClass({ facing: 'masonry', material: 'masonry', entity: box(8) }), ENVELOPE.light);
  assert.equal(envelopeClass({ facing: 'timber', material: 'timber', entity: box(4) }), ENVELOPE.light);
  assert.equal(envelopeClass({ facing: 'concrete', material: 'concrete', entity: box(40) }), ENVELOPE.solid);
  assert.equal(envelopeClass({ facing: 'steel', material: 'steel', entity: box(9) }), ENVELOPE.steel);
  const { view, owner } = fixture();
  view.damage({ fid: 9, state: 1, cutY: 30, seed: 0x1f3, facing: 'glass', material: 'concrete', entity: { ...box(30), rings: [] } });
  view.damage({ fid: 10, state: 2, cutY: 6, seed: 0x105, facing: 'masonry', material: 'masonry', entity: { ...box(8), rings: [] } });
  assert.equal(owner(9)[2], (0x1f3 & 63) | ENVELOPE.glass << 6);
  assert.equal(owner(10)[2], (0x105 & 63) | ENVELOPE.light << 6);
});

test('the blast zone loses grid power except battery lights, and the damage lookup sees the crater uniforms', () => {
  const ctx = {};
  const build = (lib, opts) => {
    const sh = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
    installCraterShader(ctx, sh, opts);
    installDamageShader(ctx, sh);
    return sh.fragmentShader;
  };
  for (const [name, lib] of [['standard', THREE.ShaderLib.physical], ['lambert', THREE.ShaderLib.lambert]]) {
    const f = build(lib);
    assert.match(f, /totalEmissiveRadiance \* craterPower\(vCutWorld\);/, name);
    assert.ok(f.indexOf('uniform vec4 uCraterCuts') < f.indexOf('float fractureAt'), name);
    assert.ok(f.indexOf('float fractureAt') < f.search(/void\s+main/), name);
    assert.ok(!build(lib, { power: false }).includes('* craterPower('), `${name} battery`);
  }
  assert.ok(BLACKOUT_RADII > 4 && BLACKOUT_RADII < 5.3);
});

test('a collapse the body pool could not take sinks its cut from the roofline, monotonically, to the final cut', () => {
  const ctx = { SX0: -512, SZ0: -512, SX1: 512, SZ1: 512, resources: createResourceRegistry(),
    getGroundY: () => 0, SH: {}, U: { uCityOn: { value: 1 } } };
  damageUniforms(ctx);
  const sim = { time: 10, ledger: { entities: new Map() }, effects: { billow() { dust++; } } };
  let dust = 0;
  const view = createDamageView(ctx, sim);
  const entity = { id: 's', rings: [[[0, 0], [8, 0], [8, 8], [0, 8]]], x0: 0, x1: 8, z0: 0, z1: 8, y0: 0, y1: 60 };
  const record = { id: 's', fid: 7, entity, state: 4, cutY: 0, seed: 1, dx: 1, dz: 0, sink: { from: 60, t0: 10, dur: 3 } };
  sim.ledger.entities.set('s', record);
  // fid 7: directory key 0, cell 7 of that page.
  const cutAt = () => { const d = damageUniforms(ctx).uDamageAtlas.value.image.data;
    const page = d[0] | d[1] << 8 | d[2] << 16, i = (page * 256 + 7) * 4; return (d[i] | d[i + 1] << 8) / 64 - 128; };
  view.damage(record);
  view.render();
  assert.equal(view.stats().sinking, 1);
  let last = cutAt();
  assert.ok(Math.abs(last - 60) < .1, `starts at the roofline, not the stump: ${last}`);
  for (let t = 10.1; t <= 13.2; t += .1) {
    sim.time = t;
    view.render();
    const y = cutAt();
    assert.ok(y <= last + 1e-6, 'never rises');
    last = y;
  }
  assert.ok(Math.abs(last) < .1, `ends at the final cut: ${last}`);
  assert.equal(view.stats().sinking, 0);
  assert.ok(dust > 0, 'the fall raises dust');
  // A superseding record owns the cut: the stale sink stops writing.
  const r2 = { ...record, sink: { from: 60, t0: 20, dur: 3 } };
  sim.ledger.entities.set('s', r2);
  view.damage(r2);
  sim.ledger.entities.set('s', { ...record, sink: null });
  sim.time = 21;
  view.render();
  assert.equal(view.stats().sinking, 0);
});

test('an ensemble owner defers to the spatial cells and breaks patch by patch, never as one cut', () => {
  const { view, spatial, owner } = fixture();
  const entity = { id: 'realm', rings: [[[0, 0], [30, 0], [30, 30], [0, 30]]], x0: 0, x1: 30, z0: 0, z1: 30, y0: -7.5, y1: 8.5 };
  const record = { id: 'realm', fid: 300, entity, state: 4, cutY: -7.5, seed: 99, arch: { ensemble: true } };
  view.damage(record);
  view.render();
  assert.equal(owner(300)[1], 5, 'the fid says: follow the cells');
  const cuts = new Set();
  let broken = 0, total = 0;
  for (let x = 1; x < 30; x += 2) for (let z = 1; z < 30; z += 2) {
    total++;
    const c = spatial(x, z);
    if (!c) continue;
    broken++;
    assert.equal(c[1], 3);
    assert.ok(c[0] > -7.5 + .3 && c[0] < -7.5 + 6, `a stub or a torn top, never below ground: ${c[0]}`);
    cuts.add(Math.round(c[0] * 4));
  }
  assert.ok(broken > total * .6, `most of a totally failed realm breaks: ${broken}/${total}`);
  assert.ok(cuts.size > 8, 'heights vary patch by patch');
});
