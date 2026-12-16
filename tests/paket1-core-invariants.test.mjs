import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { evaluateWorldContext } from '../src/sim/unified-agent-kernel.js';
import { resolveDpr } from '../src/core/dpr.js';

const read = p => fs.readFileSync(p, 'utf8');

test('deferred boot cleanup preserves West/South rings via f.c and keeps REC.{a,p,l} until allMounted', () => {
  const main = read('src/main.js');
  assert.doesNotMatch(main, /\bf\.cx\b|\bf\.cz\b/, 'FT entries store f.c = [x, z], never f.cx/f.cz');
  const doneIdx = main.indexOf('if (districts.allDone())');
  const elseIdx = main.indexOf('_runEarlyBootCleanup();', doneIdx);
  const endIdx = main.indexOf('ctx.worldStreamer?.update(', elseIdx);
  assert.ok(elseIdx > 0 && endIdx > elseIdx, 'deferred West/South hydration block must exist');
  const deferredBlock = main.slice(elseIdx, endIdx);
  assert.doesNotMatch(deferredBlock, /ctx\.REC\.p\.length\s*=\s*0|ctx\.REC\.a\.length\s*=\s*0|ctx\.REC\.l\.length\s*=\s*0/,
    'must not wipe REC.{a,p,l} before deferred West/South districts mount');
});

test('flushChunk and district mount run giantSplitter before any yieldFrame/yieldSlice', () => {
  const main = read('src/main.js');
  const fcStart = main.indexOf('const flushChunk =');
  const fcEnd = main.indexOf('const runLandmarkBatch =', fcStart);
  const fcBody = main.slice(fcStart, fcEnd);
  const flushSignIdx = fcBody.indexOf('ctx.flushSignAtlas?.()');
  const splitIdx = fcBody.indexOf('ctx.giantSplitter?.run(');
  assert.ok(flushSignIdx > 0 && splitIdx > flushSignIdx);
  assert.doesNotMatch(fcBody.slice(flushSignIdx, splitIdx), /await\s+yield/,
    'flushChunk must not yield between LMK flush and giantSplitter.run()');
});

test('U.uFogFar scales from unscaled sky-weather base (zero 10Hz compounding *= fogK strobe)', () => {
  const loop = read('src/loop/frame-loop.js');
  const sky = read('src/atmosphere/sky-weather.js');
  assert.match(sky, /U\.uFogFar\._baseX\s*=/);
  assert.match(sky, /U\.uFogFar\._baseY\s*=/);
  assert.doesNotMatch(loop, /U\.uFogFar\.value\.x\s*\*=\s*fogK/, 'never compound uFogFar.value.x *= fogK in frame-loop');
  assert.doesNotMatch(loop, /U\.uFogFar\.value\.y\s*\*=\s*fogK/, 'never compound uFogFar.value.y *= fogK in frame-loop');
});

test('diurnal shadow tint weights (_mqShTint & GRADE phSh) are strictly normalized across all 24h', () => {
  const smoothstep = (e0, e1, x) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  for (let h = 0; h <= 24; h += 0.1) {
    for (const uNight of [0, 0.25, 0.5, 0.62, 0.85, 1.0]) {
      const dayW = 1 - uNight;
      const morn = smoothstep(5.2, 7.2, h) * (1 - smoothstep(8.8, 10.6, h)) * dayW;
      const eve = smoothstep(15.2, 17.0, h) * (1 - smoothstep(18.1, 19.2, h)) * dayW;
      const day = Math.max(0, dayW - morn - eve);
      const sum = morn + eve + day + uNight;
      assert.ok(Math.abs(sum - 1.0) < 1e-6, `hour=${h} uNight=${uNight} sum=${sum}`);
    }
  }
  const ren = read('src/engine/renderer.js');
  const pip = read('src/post/pipeline.js');
  assert.match(ren, /float\s+_mqDayW\s*=\s*1\.0\s*-\s*uNight/);
  assert.match(pip, /float\s+nightG\s*=\s*1\.0\s*-\s*dayG/);
});

test('single-source bloom, GTAO, and TAA swapBuffers World B guard hold', () => {
  const loop = read('src/loop/frame-loop.js');
  const aq = read('src/loop/shadows-wind-aq.js');
  const pip = read('src/post/pipeline.js');
  assert.doesNotMatch(loop, /bloom\.threshold\s*=/, 'frame-loop must not clobber sky-weather bloom.threshold');
  assert.match(aq, /aoZoomK\s*=\s*THREE\.MathUtils\.smoothstep\(/, 'stepFX must own smooth GTAO zoom ramp');
  assert.doesNotMatch(loop, /gtao\.enabled\s*=\s*gtaoActive/, 'frame-loop must not fight stepFX over gtao.enabled');
  assert.doesNotMatch(loop, /tip\.offsetWidth/, 'frame-loop must read cached ctx.state.tipW instead of forcing layout');
  assert.match(pip, /this\.readBuffer\s*===\s*taa\.hist\[0\]/, 'composer.swapBuffers must guard TAA history targets');
  assert.match(pip, /let\s+_wb\s*=\s*null,\s*_wbGen\s*=\s*0/, 'disposeWorldB must cancel in-flight ensureWorldB via generation counter');
});

test('numeric CITY_SCHED.dayMode (1=Jumat, 2=CFD) maps to evaluateWorldContext string modes', () => {
  const peds = read('src/sim/trains-peds-life.js');
  assert.match(peds, /_dmRaw\s*===\s*2.*'cfd'/);
  assert.match(peds, /_dmRaw\s*===\s*1.*'friday'/);
  const wFri = evaluateWorldContext(12.2, 'friday', 0, 0);
  const wCfd = evaluateWorldContext(8.0, 'cfd', 0, 0);
  assert.ok(wFri.jumatK > 0.5, `expected Friday jumatK > 0.5, got ${wFri.jumatK}`);
  assert.ok(wCfd.cfdK > 0.5, `expected Sunday cfdK > 0.5, got ${wCfd.cfdK}`);
});

test('flushStage1Trees preserves _treeArr & instanceMatrix when !isFinal and disposes replaced InstancedMesh', () => {
  const twb = read('src/world/vegetation/trees-wind-bakes.js');
  const rIdx = twb.indexOf('const removeAndDispose =');
  const rEnd = twb.indexOf('farSpMeshes.set(sp, parts);', rIdx);
  const seg = twb.slice(rIdx, rEnd);
  assert.match(seg, /im\.dispose\?\.\(\)/, 'removeAndDispose must call im.dispose() to free instanceMatrix VBO');
  assert.match(seg, /buildTreeBuffers\(arr,\s*isFinal\)/, 'TREE_FAR_CITY rebuild must pass isFinal, not hardcoded true');
  assert.match(seg, /isFinal\s*\?\s*null\s*:\s*arr/, 'TREE_FAR_CITY rebuild must preserve srcArr when !isFinal');
});

test('PlaceStreamer marks _cpuDropBound for coldStore and disposes brand InstancedMesh VBOs', () => {
  const ps = read('src/world/buildings/place-streamer.js');
  assert.match(ps, /attr\._cpuDropBound\s*=\s*true/);
  assert.match(ps, /trackCleanup\?\.\(\(\)\s*=>\s*bMesh\.dispose\(\)\)/);
});

test('surf-loader reuses single attachPrebaked promise and mobileLite tablet obeys pxBudget', () => {
  const sl = read('src/data/surf-loader.js');
  assert.match(sl, /const\s+prebakedAttempt\s*=\s*attachPrebaked\(\)/);
  assert.equal((sl.match(/attachPrebaked\(\)/g) || []).length, 1, 'attachPrebaked() must be invoked at most once');
  // iPad Pro under mobileLite (0.46M budget, dprMax 0.9, dprFloor 0.72) must no longer exceed budget by 2.46x
  const d = resolveDpr({ native: 2, cssW: 1024, cssH: 1366, dprMax: 0.9, dprFloor: 0.72, pxBudget: 0.46e6 });
  assert.equal(d, 0.72);
  // iPhone 15 under mobileLite keeps full 0.90 clarity
  const dPhone = resolveDpr({ native: 3, cssW: 390, cssH: 844, dprMax: 0.9, dprFloor: 0.72, pxBudget: 0.46e6 });
  assert.equal(dPhone, 0.9);
});
