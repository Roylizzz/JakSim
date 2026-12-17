import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { OrthographicCamera, Scene } from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { createEffects, WAKE_LIFE, curlNoise, windShear } from '../src/disaster/effects.js';
import { WAKE } from '../src/disaster/vfx-view.js';
import { PROFILES, STEP, advance, meteor } from '../src/disaster/meteor.js';
import { createWakeVolume, fragmentWakeEmit, fragmentWakeLife, wakeTubeRadius, WAKE_MAX_NODES, WAKE_MAX_RIBBONS_DESKTOP, WAKE_MAX_RIBBONS_LITE, WAKE_TEX_W } from '../src/disaster/wake-volume.js';

function mkCtx(withWebGL2 = false, mobileLite = false) {
  const resources = createResourceRegistry();
  return {
    scene: new Scene(),
    state: { cam: new OrthographicCamera() },
    CFG: { mobileLite },
    resources,
    analyticalPicker: { setSupportedHeight() {}, buildingsInBox() {} },
    SX0: -10000, SZ0: -10000, SX1: 10000, SZ1: 10000,
    getGroundY: () => 0,
    windAt(_x, _z, _t, out) { out[0] = 1; out[1] = 0; return out; },
    ...(withWebGL2 ? {
      renderer: { capabilities: { isWebGL2: true } },
      GRADE: { uniforms: { tWakeSpine: { value: null }, uWakeCount: { value: 0 } } },
    } : {}),
  };
}

test('wake-volume deposits immutable world-space birth coordinates with zero downward slip and anisotropic expansion', () => {
  const ctx = mkCtx(true, false);
  const sim = { time: 0, projectiles: [], field: null };
  const scope = ctx.resources.createScope('test-wake-vol');
  const weather = n => { n.wx = 3.2; n.wz = 0; n.rain = 0; };
  const wv = createWakeVolume(ctx, sim, scope, {
    weather, windShear, curlNoise, WAKE_LIFE, WAKE_SECONDARY_LIFE: 119, PROFILES,
  });

  const p = meteor(1, 'besar', { x: 0, y: 0, z: 0 }, 101, 0);
  sim.projectiles.push(p);
  wv.launch(p);
  assert.equal(wv.count(), 1, 'launch immediately registers 1 active ribbon');
  assert.equal(wv.render(1), true, 'WebGL2 + GRADE uploads RGBA32F spine texture');
  assert.equal(ctx.GRADE.uniforms.uWakeCount.value, 1);
  const tex = ctx.GRADE.uniforms.tWakeSpine.value;
  assert.ok(tex && tex.image.width === WAKE_TEX_W && tex.image.height === WAKE_MAX_RIBBONS_DESKTOP);

  // Advance halfway down and verify committed nodes keep immutable birth coords (bx, by, bz) and monotonic arcS.
  for (let i = 0; i < 180; i++) {
    sim.time += STEP;
    advance({ ...sim, inside: () => true, sweep: () => null, airburst: bp => wv.airburst(bp), landed: lp => wv.trail(lp, true) }, () => {});
    for (const pr of sim.projectiles) wv.trail(pr);
    wv.step(STEP);
  }
  const rib = wv.debug().ribbons.find(r => r.used && r.primary);
  assert.ok(rib && rib.count >= 6 && rib.count <= WAKE_MAX_NODES, `expected 6..32 spine nodes (got ${rib?.count})`);
  const snapK = 4;
  const snapNode = rib.nodes[snapK];
  const birth0 = [snapNode.bx, snapNode.by, snapNode.bz, snapNode.arcS];
  const y0 = snapNode.y;
  const r0 = snapNode.rad;

  // Step another 10 s: meteor keeps dropping far below, yet snapNode's birth coords stay bit-identical and y does NOT march downward.
  for (let i = 0; i < 600; i++) {
    sim.time += STEP;
    advance({ ...sim, inside: () => true, sweep: () => null, airburst: bp => wv.airburst(bp), landed: lp => wv.trail(lp, true) }, () => {});
    for (const pr of sim.projectiles) wv.trail(pr);
    wv.step(STEP);
  }
  const afterNode = rib.nodes[snapK];
  assert.deepEqual([afterNode.bx, afterNode.by, afterNode.bz, afterNode.arcS], birth0, 'committed material coordinates must remain immutable (zero downward marching)');
  assert.ok(afterNode.y >= y0 - 2.5, `committed air parcel must not march downward with meteor (y: ${y0.toFixed(1)} -> ${afterNode.y.toFixed(1)})`);
  assert.ok(afterNode.x > afterNode.bx + 20, 'committed parcel drifts downwind with local velocity field');
  assert.ok(afterNode.rad > r0 * 1.25, `transverse radius expands anisotropically (${r0.toFixed(1)} -> ${afterNode.rad.toFixed(1)} m)`);
  for (let k = 1; k < rib.count; k++) {
    assert.ok(rib.nodes[k].arcS >= rib.nodes[k - 1].arcS, 'arcS must stay monotonically non-decreasing along spine');
  }

  // Every fragment ribbon embeds its root node directly at its parent breakup coordinate.
  const frags = wv.debug().ribbons.filter(r => r.used && !r.primary);
  assert.ok(frags.length >= 3, `expected >= 3 fragment ribbons (got ${frags.length})`);
  for (const fr of frags) {
    assert.ok(fr.count >= 2 && fr.nodes[0].arcS === 0 && fr.nodes[0].density < 0.45, 'fragment root blends softly inside parent core');
  }

  // Finalize primary & detach any still-flying fragments (mock sweep returned null), let wake linger after impact, then expire cleanly.
  const landed = { ...p, x: 0, y: 0, z: 0 };
  wv.trail(landed, true);
  sim.projectiles.length = 0;
  assert.equal(rib.live, false);
  wv.render(0.5);
  assert.ok(ctx.GRADE.uniforms.uWakeCount.value >= 1, 'wake persists after impact');

  // Verify live tip interpolation & bounding capsule packing in texel 96..99.
  const arr = tex.image.data;
  const cRad = arr[96 * 4 + 3];
  const nodeCnt = arr[97 * 4 + 3];
  const minTube = arr[99 * 4 + 0];
  const maxTube = arr[99 * 4 + 1];
  assert.ok(Number.isFinite(cRad) && cRad >= 8 && nodeCnt >= 2 && minTube >= 2 && maxTube >= minTube);

  for (let i = 0; i < (WAKE_LIFE + 2) * 10; i++) {
    sim.time += 0.1;
    wv.step(0.1);
  }
  assert.equal(wv.count(), 0, 'all ribbons expire cleanly after WAKE_LIFE');
  wv.render(1);
  assert.equal(ctx.GRADE.uniforms.uWakeCount.value, 0);

  // Anisotropic radius growth sanity across ages.
  assert.ok(wakeTubeRadius(14, 0) === 14 && wakeTubeRadius(14, 40) > 30 && wakeTubeRadius(14, 120) > 45);
  scope.dispose();
  assert.equal(ctx.GRADE.uniforms.tWakeSpine.value, null);
});

test('wake-volume suppresses duplicate WAKE billboards when WebGL2 GRADE is present and falls back cleanly without it', () => {
  // With WebGL2 + GRADE: ledger still holds WAKE particles, ejecta-plumes skips drawing duplicate billboard spheres.
  const ctxGpu = mkCtx(true, false);
  const simGpu = createSimulation(ctxGpu);
  simGpu.install('terrain', { waterAt: () => false });
  simGpu.install('debris', {});
  const fxGpu = createEffects(ctxGpu, simGpu);
  simGpu.install('effects', fxGpu);
  simGpu.launch('besar', { x: 0, y: 0, z: 0 }, 77);
  simGpu.advanceFrame(0.5);
  fxGpu.render(1);
  assert.ok(simGpu.ledger.smoke.some(p => p.kind === WAKE), 'ledger preserves WAKE parcels');
  assert.ok(ctxGpu.GRADE.uniforms.uWakeCount.value >= 1, 'GRADE receives active volumetric wake spine');
  const gGpu = ctxGpu.scene.getObjectByName('ejecta-plumes').geometry;
  let wakeQuads = 0;
  for (let i = 0; i < gGpu.instanceCount; i++) {
    if (gGpu.attributes.effect.getX(i) === WAKE) wakeQuads++;
  }
  assert.equal(wakeQuads, 0, 'zero duplicate WAKE billboard beads drawn when volumetric wake raymarch is active');
  simGpu.dispose();

  // Lite cap stays at 16 ribbons (32 KiB) and without GRADE falls back to WAKE instances.
  const ctxFb = mkCtx(false, true);
  const simFb = createSimulation(ctxFb);
  simFb.install('terrain', { waterAt: () => false });
  simFb.install('debris', {});
  const fxFb = createEffects(ctxFb, simFb);
  simFb.install('effects', fxFb);
  simFb.launch('kecil', { x: 0, y: 0, z: 0 }, 88);
  simFb.advanceFrame(0.5);
  fxFb.render(1);
  const gFb = ctxFb.scene.getObjectByName('ejecta-plumes').geometry;
  let fbQuads = 0;
  for (let i = 0; i < gFb.instanceCount; i++) {
    if (gFb.attributes.effect.getX(i) === WAKE) fbQuads++;
  }
  assert.ok(fbQuads > 0, 'fallback without GRADE still draws WAKE quads');
  assert.equal(WAKE_MAX_RIBBONS_LITE, 16);
  simFb.dispose();
});

test('GLSL meteorWake & GRADE wiring enforce exact sampler/uniform contracts, zero downward drift, and brace balance', async () => {
  const [pmf, pipe, vfx] = await Promise.all([
    readFile(new URL('../src/post/meteor-field.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/post/pipeline.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/disaster/vfx-shader.js', import.meta.url), 'utf8'),
  ]);
  assert.ok(pmf.includes('uniform highp sampler2D tWakeSpine;') && pmf.includes('uniform int uWakeCount;'));
  assert.ok(pmf.includes('vec2 rayCapsuleSpan(') && pmf.includes('bool evalWakeRibbon(') && pmf.includes('vec3 meteorWake('));
  assert.ok(pmf.includes('uWakeCount == 0 && uMeteorEntryK.y > 1.'), 'old straight-line dust-box trail disables when volumetric wake is active');
  assert.ok(pmf.includes('gDustDepth') && pmf.includes('gDustT') && pmf.includes('vec3 matPos = B + dPerp * stretchInv'));
  assert.ok(pmf.includes('float bloomAmp = min(1.35, 0.22 * sqrt(age) + 0.008 * age);'));
  assert.ok(pipe.includes('tWakeSpine: { value: null }, uWakeCount: { value: 0 },'));
  assert.ok(pipe.includes('if (uWakeCount > 0) hdr0 = meteorWake(hdr0, _hdrPreDust, rOrigV, ray, isSkyC > .5 ? 1e5 : reachT);'));
  assert.ok(vfx.includes('vec3 evolution = kind == 11 ? vec3(0.0)'), 'fallback WAKE shader has zero vertical noise scroll');

  // Verify GLSL template body brace/paren balance in post/meteor-field.js (ignoring // and /* */ comments like "1) ...").
  const start = pmf.indexOf('export const meteorFieldGLSL');
  const glsl = pmf.slice(pmf.indexOf('`', start) + 1, pmf.lastIndexOf('`'))
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  let brace = 0, paren = 0;
  for (const ch of glsl) {
    if (ch === '{') brace++; else if (ch === '}') brace--;
    else if (ch === '(') paren++; else if (ch === ')') paren--;
    assert.ok(brace >= 0 && paren >= 0, 'unmatched closing brace/paren in meteorFieldGLSL');
  }
  assert.equal(brace, 0, `unbalanced {} in meteorFieldGLSL (${brace})`);
  assert.equal(paren, 0, `unbalanced () in meteorFieldGLSL (${paren})`);
});

test('Opsi A: secondary fragments burn out or enter cold dark flight mid-air, sealing tapered ribbons above ground', () => {
  assert.equal(fragmentWakeEmit({ secondary: false, heat: 0 }), 1);
  assert.equal(fragmentWakeEmit({ secondary: true, heat: 0.14 }), 0);
  assert.equal(fragmentWakeEmit({ secondary: true, heat: 0.9, dark: true }), 0);
  assert.equal(fragmentWakeEmit({ secondary: true, heat: 0.9, wakeSealed: true }), 0);
  assert.ok(fragmentWakeEmit({ secondary: true, heat: 0.8 }) === 1);
  assert.ok(fragmentWakeLife({ bornR: 1.2 }, 110) < fragmentWakeLife({ bornR: 10 }, 110) && fragmentWakeLife({ bornR: 10 }, 110) < WAKE_LIFE);

  function runSize(size, seed) {
    const ctx = mkCtx(true, false);
    const sim = { time: 0, projectiles: [], field: null };
    const scope = ctx.resources.createScope(`opsiA-${size}`);
    const wv = createWakeVolume(ctx, sim, scope, {
      weather: n => { n.wx = 2; n.wz = 0; n.rain = 0; }, windShear, curlNoise, WAKE_LIFE, WAKE_SECONDARY_LIFE: 110, PROFILES,
    });
    const m = meteor(1, size, { x: 0, y: 0, z: 0 }, seed, 0);
    sim.projectiles.push(m);
    wv.launch(m);
    const burnouts = [];
    const landedFrags = [];
    const sealedTips = new Map();
    for (let i = 0; i < 2400 && sim.projectiles.length; i++) {
      sim.time += STEP;
      advance({
        ...sim,
        inside: () => true,
        sweep: (_a, b, r) => b.y <= r ? { x: b.x, y: 0, z: b.z } : null,
        airburst: bp => wv.airburst(bp),
        burnout: bp => { burnouts.push({ id: bp.id, y: bp.y, r: bp.radius }); wv.burnout(bp); },
        landed: lp => {
          if (lp.secondary) landedFrags.push({ id: lp.id, heat: lp.heat, dark: lp.dark, wakeSealed: lp.wakeSealed });
          wv.trail(lp, true);
        },
      }, () => {});
      for (const pr of sim.projectiles) wv.trail(pr);
      wv.step(STEP);
      for (const rb of wv.debug().ribbons) {
        if (rb.used && !rb.primary && !rb.live && !sealedTips.has(rb.id)) {
          const tip = rb.nodes[rb.count - 1];
          sealedTips.set(rb.id, { y: tip.by, density: tip.density, heat: tip.heat, life: rb.life, arcS: tip.arcS });
        }
      }
    }
    const primaryRib = wv.debug().ribbons.find(r => r.used && r.primary);
    const primaryTipY = primaryRib.nodes[primaryRib.count - 1].by;
    const finalTips = new Map(wv.debug().ribbons.filter(r => r.used && !r.primary).map(r => [r.id, r.nodes[r.count - 1].by]));
    scope.dispose();
    return { burnouts, landedFrags, sealedTips, finalTips, primaryTipY };
  }

  const kecil = runSize('kecil', 42);
  const besar = runSize('besar', 42);
  const raksasa = runSize('raksasa', 42);
  assert.ok(kecil.primaryTipY <= 1 && besar.primaryTipY <= 1 && raksasa.primaryTipY <= 1, 'primary parent still seals at ground');
  assert.ok(kecil.burnouts.length >= 1, `kecil small splinter must burn out mid-air (got ${kecil.burnouts.length})`);
  assert.ok(kecil.burnouts[0].y > 400, `kecil splinter burnout stays high (${kecil.burnouts[0].y.toFixed(0)} m)`);
  assert.ok(kecil.landedFrags.length >= 1, 'kecil keeps at least one dark-flight surviving fragment');
  for (const res of [kecil, besar, raksasa]) {
    for (const lf of res.landedFrags) {
      assert.equal(lf.dark, true, `${lf.id} must enter dark flight before landing`);
      assert.ok(lf.heat < 0.05, `${lf.id} must land cold (heat=${lf.heat})`);
      assert.equal(lf.wakeSealed, true, `${lf.id} ribbon must already be sealed above ground`);
    }
    for (const [id, tip] of res.sealedTips) {
      assert.equal(tip.density, 0, `${id} sealed tip tapers cleanly to density 0`);
      assert.equal(tip.heat, 0, `${id} sealed tip clears heat to 0`);
      assert.ok(tip.y > 150, `${id} stops well above ground (${tip.y.toFixed(0)} m)`);
      assert.ok(tip.life < WAKE_LIFE, `${id} fades faster than primary (${tip.life} < ${WAKE_LIFE})`);
      assert.equal(res.finalTips.get(id), tip.y, `${id} landing never drags sealed ribbon tip down to ground`);
    }
  }
  const minKecilY = Math.min(...[...kecil.sealedTips.values()].map(t => t.y));
  const minRaksasaY = Math.min(...[...raksasa.sealedTips.values()].map(t => t.y));
  assert.ok(minRaksasaY < minKecilY, `raksasa massive fragments burn deeper than kecil (${minRaksasaY.toFixed(0)} < ${minKecilY.toFixed(0)} m)`);
});
