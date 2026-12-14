import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serveStatic } from './lib/server.mjs';

const phone = process.argv.includes('phone');
const canonical = process.argv.includes('canonical');
const capture = process.argv.includes('capture');
const crossRegion = process.argv.includes('cross-region');
const resident = process.argv.includes('resident');
const server = await serveStatic('dist');
const browser = await chromium.launch({ channel: 'chrome', headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const page = await browser.newPage({
  viewport: phone ? { width: 393, height: 852 } : { width: 1280, height: 800 },
  isMobile: phone, hasTouch: phone, deviceScaleFactor: 1,
});
const errors = new Set();
let stage = 'boot';
let interrupt;
const interrupted = new Promise((_, reject) => { interrupt = reason => reject(new Error(`${stage}: ${reason}`)); });
function error(e) {
  const s = String(e);
  if (errors.size < 8 && !errors.has(s)) console.error(s.slice(0, 1500));
  errors.add(s);
}
page.on('pageerror', e => error(e.stack));
page.on('crash', () => interrupt('renderer process crashed'));
page.on('console', m => {
  if (/CONTEXT_LOST/.test(m.text())) interrupt(m.text());
  if (m.type() === 'error' || /INVALID_OPERATION|CONTEXT_LOST/.test(m.text())) error(m.text());
});
page.setDefaultTimeout(90000);
const snap = label => capture && page.screenshot({ path: `.dev/disaster-${label}.jpg`, quality: 93 });
const click = selector => phone ? page.tap(selector) : page.click(selector);
const until = time => page.waitForFunction(t => window.__dio.disaster.time >= t, time);
const owned = () => page.evaluate(() => Object.fromEntries(Object.entries(window.__dio.resources.getSummary().byScope)
  .filter(([name]) => name.startsWith('disaster'))));
const snapshot = () => page.evaluate(() => {
  const d = window.__dio, s = d.disaster;
  const vals = window.samples.splice(0);
  function measure(k, f) {
    const a = vals.map(v => v[k]).sort((a,b) => a-b);
    return Math.round(a[Math.floor((a.length - 1) * f)] * 10) / 10;
  }
  const registry = d.resources.getSummary();
  return { ...s.stats(), states: [1,2,3,4].map(level => [...s.ledger.entities.values()].filter(e => e.state === level).length),
    frames: vals.length, median: measure(0,.5), p95: measure(0,.95), max: measure(0,1), draws: measure(1,.5),
    bodiesPeak: measure(2,1), particlesPeak: measure(3,1), simP95: measure(4,.95), simMax: measure(4,1),
    heapMiB: Math.round(performance.memory.usedJSHeapSize / 1048576),
    memory: { ...d.renderer.info.memory }, scopes: registry.scopeCount,
    contextLost: d.renderer.getContext().isContextLost() };
});
async function run() {
  console.log(browser.version(), phone ? 'phone viewport' : 'desktop', canonical ? 'canonical' : 'default');
  const flags = new URLSearchParams({ e2e: '1' });
  if (phone) flags.set('mobile','iphone');
  if (canonical) flags.set('world','canonical');
  if (process.argv.includes('debug')) flags.set('debugShader','1');
  await page.addInitScript(() => {
    document.addEventListener('webglcontextlost', () => console.error('CONTEXT_LOST: WebGL recovery started'), true);
  });
  await page.goto(`${server.url}/?${flags}`, { waitUntil: 'commit' });
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame()) interrupt(`unexpected navigation to ${frame.url()}`);
  });
  await page.waitForFunction(() => window.__dio?.disaster, null, { timeout: 360000 });
  console.log('engine initialized');
  await page.waitForFunction(() => window.__bootProfile?.hydratedMs, null, { timeout: 720000 });
  console.log('hydrated', await page.evaluate(() => window.__bootProfile.hydratedMs));
  await page.evaluate(() => {
    const d = window.__dio, r = d.renderer, s = d.disaster;
    d.setWxMode(1);
    window.__jaksimJump(0, 0, 3, .785, 0, 14);
    const render = d.composer.render, gl = r.getContext();
    const advance = s.advanceFrame;
    let n = 0, prev = performance.now(), elapsed = 0;
    s.advanceFrame = dt => {
      const start = performance.now();
      advance(dt);
      elapsed = performance.now() - start;
    };
    window.samples = [];
    // Three resets renderer.info between passes. Count all GL draws instead.
    for (const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) {
      const draw = gl[method];
      gl[method] = function () { n++; return draw.apply(this, arguments); };
    }
    d.composer.render = function (...args) {
      render.apply(this, args);
      const now = performance.now();
      window.samples.push([now - prev, n, s.debris?.stats().rigid || 0, s.effects?.stats().particles || 0, elapsed]);
      prev = now; n = 0;
    };
  });
  await page.waitForTimeout(10000);
  await page.evaluate(() => { window.samples.length = 0; });
  await page.waitForFunction(() => window.samples.length >= 120);
  console.log('idle', JSON.stringify(await snapshot()));
  stage = 'kecil';
  if (await page.locator('#dockTog').getAttribute('aria-expanded') === 'false') await click('#dockTog');
  await click('#disaster-btn');
  await click('#disaster-meteor');
  await click('[data-size=kecil]');
  await page.evaluate(async () => { await window.__dio.disaster.prepare(); });
  const prepared = await owned();
  if (process.argv.includes('audio')) await page.evaluate(() => {
    const sound = window.__audio;
    window.disasterPeaks = { entry: -99, impact: -99 };
    window.disasterMeter = setInterval(() => {
      const s = window.__dio.disaster;
      if (!s.ledger.launches.length) return;
      const phase = s.ledger.impacts.some(e => !e.secondary) ? 'impact' : 'entry';
      window.disasterPeaks[phase] = Math.max(window.disasterPeaks[phase], sound.getState().dBFS?.disaster ?? -99);
    }, 40);
  });
  await snap('aim');
  await page.evaluate(() => { window.samples.length = 0; });
  if (phone) await page.touchscreen.tap(196, 305);
  else await page.mouse.click(640, 400);
  await page.waitForFunction(() => window.__dio.disaster.ledger.launches.length === 1);
  assert.ok(await page.locator('#disaster-panel').isHidden());
  await until(2.1);
  await snap('entry');
  await page.waitForFunction(() => window.__dio.disaster.ledger.impacts.some(e => !e.secondary));
  await snap('impact');
  await until(8);
  if (process.argv.includes('audio')) {
    const peaks = await page.evaluate(() => {
      clearInterval(window.disasterMeter);
      return window.disasterPeaks;
    });
    console.log('disaster bus peak RMS (dBFS)', peaks);
    assert.ok(peaks.entry > -55 && peaks.impact > -45, 'silent or weak disaster bus');
  }
  const small = await snapshot();
  console.log('small', JSON.stringify(small));
  assert.ok(small.ledger.impacts && small.ledger.craters && !small.faults && !small.contextLost);
  await snap('aftermath');
  if (!phone || process.argv.includes('full')) {
    stage = 'besar';
    await page.evaluate(() => {
      const d = window.__dio;
      const f = d.FT.find(f => f.kind === 'b' && f.rec?.id === 'w97550317');
      if (!f) throw Error('Sarinah missing');
      const [x,z] = f.c;
      window.__jaksimJump(x, z, 3.8, .785, 1, 17);
    });
    await page.waitForTimeout(2500);
    await page.evaluate(() => {
      const s = window.__dio.disaster, p = s.pick(innerWidth / 2, innerHeight / 2);
      if (!p || !s.launch('besar', p, 844)) throw Error('perspective launch failed');
      window.samples.length = 0;
    });
    await until(12.5);
    await snap('district');
    await until(19);
    const medium = await snapshot();
    console.log('medium', JSON.stringify(medium));
    assert.ok(medium.ledger.entities && medium.ledger.debris && !medium.faults);
    await snap('fractures');
    stage = 'streaming round trip';
    const previous = await page.evaluate(south => {
      const s = window.__dio.disaster;
      // Separate a local LOD round trip from cold-loading all of South Jakarta.
      if (south) window.__jaksimJump(-1955,4551,.52,.34,0,22);
      else window.__jaksimJump(380,-920,.52,.34,0,22);
      return Array.from(s.ledger.entities, ([id,e]) => [id,e.cutY]);
    }, crossRegion || resident);
    if (resident) {
      await page.waitForFunction(() => window.__dio.worldStreamer.getRegionState('south_semanggi_scbd') === 'resident',
        null, { timeout: 240000 });
    } else await page.waitForTimeout(4500);
    if (crossRegion || resident) {
      console.log('south', await page.evaluate(() => {
        const d = window.__dio;
        return { state: d.worldStreamer.getRegionState('south_semanggi_scbd'), storage: d.coldStore?.getStats() };
      }));
    }
    await page.evaluate(() => {
      const s = window.__dio.disaster, p = s.ledger.launches[1].target;
      window.__jaksimJump(p.x,p.z,4.5,1.9,0,10);
    });
    await page.waitForTimeout(3500);
    assert.deepEqual(await page.evaluate(() => Array.from(window.__dio.disaster.ledger.entities, ([id,e]) => [id,e.cutY])), previous);
    console.log('return', previous.length, 'unchanged cuts');
    await snap('return');
    for (let i = 0; i < (process.argv.includes('repeat') ? 2 : 1); i++) {
      stage = `raksasa ${i + 1}`;
      await page.evaluate(() => {
        window.__dio.disaster.reset();
        window.__jaksimJump(0,0,2,.785,0,14);
        window.samples.length = 0;
      });
      assert.deepEqual(await owned(), prepared);
      await page.waitForFunction(() => window.samples.length >= 90);
      await page.evaluate(() => {
        if (!window.__dio.disaster.launch('raksasa', {x:0,y:0,z:0}, 921)) throw Error('launch failed');
        window.samples.length = 0;
      });
      await until(12);
      const large = await snapshot();
      console.log('large', JSON.stringify(large));
      assert.ok(large.ledger.craters && large.ledger.entities && large.ledger.props && !large.contextLost && !large.faults);
      await snap('large');
    }
  }
  stage = 'reset';
  await click('#disaster-btn');
  await click('#disaster-reset');
  assert.deepEqual(await owned(), prepared);
  await page.evaluate(() => { window.samples.length = 0; });
  await page.waitForFunction(() => window.samples.length >= 60);
  const restored = await snapshot();
  console.log('reset', JSON.stringify(restored));
  assert.ok(Object.values(restored.ledger).every(n => n === 0) && !restored.faults && !restored.contextLost);
  assert.equal(restored.debris.active + restored.acoustics.voices + restored.effects.particles + restored.damageView.bytes, 0);
  assert.equal(errors.size, 0);
}
try {
  await Promise.race([run(), interrupted]);
} finally {
  await browser.close();
  await server.close();
}
