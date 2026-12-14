import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial } from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initBantengWave1 } from '../src/world/landmarks/banteng-wave1.js';
import { initScbdDistrictEnv } from '../src/world/landmarks/scbd-district-env.js';

test('SCBD Park: dining hall uses scheduled glass, not a permanently lit wall', async () => {
  const ctx = {
    REC: { b: [], p: [], a: [] }, state: {}, WORLD_ANCHORS: {},
    patch(m, key) { m.userData.patchKey = key; return m; },
  };
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const discard = (_, g) => g.dispose();
  Object.assign(ctx, { box: ctx.LK.box, cyl: ctx.LK.cyl, LMK: { put: discard, putC: discard } });
  initBantengWave1(ctx);
  const fid = 'w1047093428'; // Dining Gallery, metre-space compiled footprint
  const ring = ctx.orient([[[-1958,4841.5],[-1958,4820.5],[-1903.5,4821],[-1904,4842]]])[0];
  const shells = [];
  const panes = [];
  ctx.LMK = { put(m, g) {
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    const coversFloor = max.x - min.x > 40 && max.z - min.z > 15;
    if (coversFloor && max.y - min.y > 6) shells.push(m);
    if (coversFloor && m.userData.patchKey === "archGlassPBR_shared") panes.push({ m, min: min.y, max: max.y });
    g.dispose();
  }};
  const win = globalThis.window, registered = Symbol('registered');
  let emit;
  const stone = new MeshStandardMaterial();
  ctx.matAndesite = stone;
  const materials = Object.fromEntries(['matRoofMech','mat3DWhite','matScbdDark','matScbdSilver'].map(k => [k, stone]));
  globalThis.window = {};
  try {
    ctx.addDet = (id, fn) => { if (id === fid) { emit = fn; throw registered; } };
    assert.throws(() => initScbdDistrictEnv(ctx, materials), e => e === registered);
    emit({ fid, ring });
  } finally {
    if (win === undefined) delete globalThis.window; else globalThis.window = win;
  }
  assert.equal(shells.filter(m => m.emissive?.getHex()).length, 0, "no building-height emissive wall");
  assert.equal(panes.length, 2, "ground-floor and clerestory glazing actually emitted");
  assert.ok(panes[0].max < panes[1].min, "solid belt separates the glazing bands");
  assert.equal(panes[0].m, panes[1].m, "reuse the same batched material");
  const glass = panes[0].m;
  assert.equal(glass.emissive.getHex(), 0, 'no baked-in amber radiance');
  assert.ok(glass.color.b >= glass.color.r, 'neutral or cool glass base');
  assert.equal(glass.userData.patchKey, 'archGlassPBR_shared');
  assert.equal(glass.transparent, false);
  assert.equal(glass.polygonOffsetUnits, 2);
  const { uGlassP, uGlassTint } = glass.userData.uni;
  assert.ok(uGlassP.value.w >= .55 && uGlassP.value.w <= .70, 'keep modest scheduled room lighting');
  assert.ok(uGlassTint.value.x < 1.12, 'no warm override in the merged glass batch');
});
