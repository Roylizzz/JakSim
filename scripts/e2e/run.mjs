#!/usr/bin/env node
/**
 * Cross-browser boot, render, interaction and frame-cost harness for JakSim.
 *
 *   node scripts/e2e/run.mjs                       all engines, desktop + iphone, production build
 *   node scripts/e2e/run.mjs --browsers chrome --profiles iphone --scenes default,cbd --label after
 *   node scripts/e2e/run.mjs --url http://127.0.0.1:8098   test a running dev server instead
 *
 * Engines are Playwright's Firefox and WebKit builds plus the installed Google Chrome. They prove engine
 * behaviour, not branded Safari, iOS, Samsung Internet or real phone memory limits.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices, firefox, webkit } from 'playwright';
import { decodePng, gradientEnergy, luma, stats } from './lib/png.mjs';
import { serveStatic } from './lib/server.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : (args[i + 1]?.startsWith('--') || args[i + 1] === undefined ? true : args[i + 1]); };
const list = (name, fallback) => String(opt(name, fallback)).split(',').filter(Boolean);
const root = fileURLToPath(new URL('../../', import.meta.url));
const outDir = path.join(root, '.dev/e2e');
const label = opt('label', 'run');
const headed = !!opt('headed', false);
const repeat = Math.max(1, +opt('repeat', 1));
const hydrateTimeout = +opt('hydrate-timeout', 240) * 1000;

const ENGINES = {
  chrome: () => chromium.launch({
    channel: 'chrome', headless: !headed,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc', '--autoplay-policy=no-user-gesture-required'],
  }),
  // A private home keeps Firefox's profile registry inside the workspace (sandboxed shells cannot write ~/Library).
  firefox: () => { const home = path.join(outDir, 'firefox-home'); fs.mkdirSync(home, { recursive: true }); return firefox.launch({ headless: !headed, env: { ...process.env, CFFIXED_USER_HOME: home }, firefoxUserPrefs: { 'webgl.force-enabled': true } }); },
  webkit: () => webkit.launch({ headless: !headed }),
};
const strip = ({ defaultBrowserType, ...d }) => d;
const PROFILES = {
  desktop: () => ({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }),
  iphone: () => strip(devices['iPhone 15']),
  ipad: () => strip(devices['iPad Pro 11']),
  android: () => strip(devices['Pixel 7']),
};
const SCENES = {
  default: null,
  overview: [0, 1200, 0.45, 0.785, 0, 14],
  cbd: [-500, 1258, 2.74, 3.927, 0, 14],
  kampung: [-1718, -1727, 9.5, 0.785, 0, 14],
  street: [-985, 2512, 6.0, 0.4, 0, 14],
  night_rain: [-500, 1258, 2.74, 3.927, 0, 21],
};

const INIT = `(() => {
  const E = window.__e2e = { peak: 0, errs: [], ctxLost: 0, ctxRestored: 0, gaps: [] };
  setInterval(() => { const m = performance.memory; if (m && m.usedJSHeapSize > E.peak) E.peak = m.usedJSHeapSize; }, 200);
  addEventListener('error', e => E.errs.push(String(e.message).slice(0, 240)));
  addEventListener('unhandledrejection', e => E.errs.push('rejection: ' + String(e.reason && e.reason.message || e.reason).slice(0, 240)));
  document.addEventListener('webglcontextlost', () => E.ctxLost++, true);
  document.addEventListener('webglcontextrestored', () => E.ctxRestored++, true);
  let last = performance.now();
  const loop = () => { const n = performance.now(); if (n - last > 100) E.gaps.push([Math.round(last), Math.round(n - last)]); last = n; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
})();`;

const sleep = ms => new Promise(r => setTimeout(r, ms));
// page.evaluate has no timeout of its own: a stalled or crashed tab would otherwise hang the whole run.
const withTimeout = (p, ms, label) => {
  let t;
  return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`${label} timed out after ${ms} ms`)), ms); })]).finally(() => clearTimeout(t));
};
const pct = (sorted, f) => +sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * f))].toFixed(1);

async function measureScene(page, frames) {
  return withTimeout(page.evaluate(async n => {
    const d = window.__dio, R = d.renderer, raf = () => new Promise(r => requestAnimationFrame(r));
    const dts = []; let p = performance.now(); const tEnd = p + 30000;
    for (let i = 0; i < n && performance.now() < tEnd; i++) { await raf(); const t = performance.now(); dts.push(t - p); p = t; }
    await raf(); R.info.autoReset = false; R.info.reset(); await raf();
    const calls = R.info.render.calls, tris = R.info.render.triangles; R.info.autoReset = true;
    const m = performance.memory;
    return { dts, calls, tris, aqLvl: d.AQ.lvl, cpuLvl: d.AQ.cpuLvl, cpuMs: +(+d.AQ.cpuMs || 0).toFixed(1), gpuMs: +(+d.AQ.gpuMs || 0).toFixed(1),
      geometries: R.info.memory.geometries, textures: R.info.memory.textures, programs: R.info.programs.length, heapMB: m ? Math.round(m.usedJSHeapSize / 1048576) : null,
      zoom: +d.CAM.cur.zoom.toFixed(2), frames: dts.length };
  }, frames), 60000, 'measureScene').then(r => {
    const s = r.dts.slice().sort((a, b) => a - b); delete r.dts;
    return { p50: pct(s, 0.5), p95: pct(s, 0.95), p99: pct(s, 0.99), max: +s[s.length - 1].toFixed(1), fps: +(1000 / pct(s, 0.5)).toFixed(1), ...r };
  });
}

async function shot(page, file) {
  const buf = await page.screenshot({ type: 'png' });
  if (file) fs.writeFileSync(file, buf);
  const l = luma(decodePng(buf));
  return { ...stats(l), grad: gradientEnergy(l), w: l.w, h: l.h };
}

async function interactions(page, engine) {
  const r = {};
  const cam = () => page.evaluate(() => { const g = window.__dio.CAM.goal; return { x: g.x, z: g.z, zoom: g.zoom, yaw: g.yaw }; });
  const fire = (steps) => page.evaluate(seq => {
    const c = document.getElementById('gl');
    for (const [type, id, x, y, ptype] of seq) c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: ptype, isPrimary: id === 1, clientX: x, clientY: y, bubbles: true, cancelable: true, buttons: type === 'pointerup' ? 0 : 1 }));
  }, steps);
  const vp = page.viewportSize(), cx = Math.round(vp.width / 2), cy = Math.round(vp.height / 2);
  let a = await cam();
  await fire([['pointerdown', 1, cx, cy, 'touch'], ['pointermove', 1, cx + 30, cy + 20, 'touch'], ['pointermove', 1, cx + 90, cy + 60, 'touch'], ['pointerup', 1, cx + 90, cy + 60, 'touch']]);
  let b = await cam();
  r.touchPan = Math.hypot(b.x - a.x, b.z - a.z) > 1;
  a = b;
  await fire([['pointerdown', 1, cx - 40, cy, 'touch'], ['pointerdown', 2, cx + 40, cy, 'touch'], ['pointermove', 1, cx - 60, cy, 'touch'], ['pointermove', 2, cx + 60, cy, 'touch'], ['pointermove', 1, cx - 90, cy, 'touch'], ['pointermove', 2, cx + 90, cy, 'touch'], ['pointerup', 1, cx - 90, cy, 'touch'], ['pointerup', 2, cx + 90, cy, 'touch']]);
  b = await cam();
  r.pinchZoomIn = b.zoom > a.zoom * 1.05;
  a = b;
  await page.evaluate(([x, y]) => document.getElementById('gl').dispatchEvent(new WheelEvent('wheel', { deltaY: 240, clientX: x, clientY: y, bubbles: true, cancelable: true })), [cx, cy]);
  b = await cam();
  r.wheelZoomOut = b.zoom < a.zoom;
  // Rotate the device: the canvas and its drawing buffer must follow the new viewport.
  const before = await page.evaluate(() => { const c = document.getElementById('gl'); return [c.clientWidth, c.clientHeight, c.width, c.height]; });
  await page.setViewportSize({ width: vp.height, height: vp.width });
  const tRot = Date.now();
  let after = null;
  while (Date.now() - tRot < 6000) {
    await sleep(250);
    after = await page.evaluate(() => { const c = document.getElementById('gl'); return [c.clientWidth, c.clientHeight, c.width, c.height, innerWidth, innerHeight]; });
    if (after[0] === after[4] && after[1] === after[5]) break;
  }
  r.rotate = { before, after, followMs: Date.now() - tRot, cssFollows: after[0] === after[4] && after[1] === after[5], bufferFollows: Math.abs(after[2] / after[3] - after[4] / after[5]) < 0.03 };
  await page.setViewportSize(vp);
  await sleep(700);
  return r;
}

async function runOne(engineName, profileName, baseUrl, scenes) {
  const res = { engine: engineName, profile: profileName, ok: false, console: [], failed: [] };
  let browser;
  try { browser = await ENGINES[engineName](); } catch (e) { res.error = 'launch failed: ' + String(e?.message || e).split('\n')[0].slice(0, 200); return res; }
  res.browserVersion = browser.version();
  const ctxOpts = PROFILES[profileName]();
  if (engineName === 'firefox') delete ctxOpts.isMobile; // Firefox has no mobile emulation switch
  const context = await browser.newContext(ctxOpts);
  await context.addInitScript(INIT);
  const page = await context.newPage();
  page.on('console', m => { if (m.type() === 'error') res.console.push(m.text().slice(0, 240)); });
  page.on('pageerror', e => res.console.push('pageerror: ' + String(e.message).slice(0, 240)));
  page.on('response', r => { if (r.status() >= 400) res.failed.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  try {
    const q = opt('query', '');
    const t0 = Date.now();
    await page.goto(`${baseUrl}/?e2e=1${q ? '&' + q : ''}`, { waitUntil: 'commit', timeout: 60000 });
    await page.waitForFunction(() => !!window.__bootProfile || (document.getElementById('err') && document.getElementById('err').textContent), null, { timeout: 180000, polling: 250 });
    res.bootError = await page.evaluate(() => document.getElementById('err')?.textContent || null);
    if (res.bootError) throw new Error(`boot error: ${res.bootError}`);
    res.loaderWallMs = Date.now() - t0;
    res.loaderMs = await page.evaluate(() => window.__bootProfile.totalMs);
    await sleep(1200);
    res.firstRender = await shot(page, opt('shots', false) ? path.join(outDir, `${label}-${engineName}-${profileName}-first.png`) : null);
    res.hydrated = await page.waitForFunction(() => window.__bootProfile.hydratedMs, null, { timeout: hydrateTimeout, polling: 500 }).then(() => true, () => false);
    await sleep(2500);
    Object.assign(res, await page.evaluate(async () => {
      const d = window.__dio, R = d.renderer, gl = R.getContext(), E = window.__e2e, bp = window.__bootProfile;
      const ext = gl.getSupportedExtensions() || [], has = n => ext.includes(n);
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const sz = new d.THREE.Vector2(); R.getDrawingBufferSize(sz);
      const after = E.gaps.filter(g => g[0] > bp.totalMs);
      let meshes = 0; d.scene.traverse(o => { if (o.isMesh) meshes++; });
      let steady = null;
      if (typeof gc === 'function' && performance.memory) { gc(); await new Promise(r => setTimeout(r, 300)); gc(); steady = Math.round(performance.memory.usedJSHeapSize / 1048576); }
      return {
        hydratedMs: bp.hydratedMs || null,
        bootTop: (bp.steps || []).slice().sort((a, b) => b[1] - a[1]).slice(0, 6),
        firstFrameMs: window.__flProf ? window.__flProf.warmupTickMs : null,
        gpu: { renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), tier: d.GPU.tier, profile: d.GPU.profile, mobileLite: !!d.GPU.mobileLite, mobileUltra: !!d.GPU.mobileUltra, memGB: d.GPU.memGB },
        aa: { taa: !!(d.taa && d.taa.enabled), smaa: !!(d.smaa && d.smaa.enabled), msaa: d.CFG.msaa, maxSamples: gl.getParameter(gl.MAX_SAMPLES) },
        res: { css: [innerWidth, innerHeight], dpr: devicePixelRatio, buffer: [sz.x, sz.y], cfgDpr: +d.CFG.dpr.toFixed(2), share: +((sz.x * sz.y) / (innerWidth * devicePixelRatio * innerHeight * devicePixelRatio)).toFixed(3) },
        ext: { n: ext.length, halfFloatRT: has('EXT_color_buffer_half_float') || has('EXT_color_buffer_float'), floatRT: has('EXT_color_buffer_float'), floatLinear: has('OES_texture_float_linear'), clipControl: has('EXT_clip_control'), parallelCompile: has('KHR_parallel_shader_compile'), timerQuery: has('EXT_disjoint_timer_query_webgl2'), astc: has('WEBGL_compressed_texture_astc'), etc: has('WEBGL_compressed_texture_etc'), s3tc: has('WEBGL_compressed_texture_s3tc') },
        api: { decompressionStream: typeof DecompressionStream === 'function', offscreenCanvas: typeof OffscreenCanvas === 'function', perfMemory: !!performance.memory, deviceMemory: navigator.deviceMemory || null, idleCallback: typeof requestIdleCallback === 'function', audioWorklet: typeof AudioWorkletNode === 'function' },
        stalls: { n: after.length, totalMs: after.reduce((a, g) => a + g[1], 0), worstMs: after.reduce((a, g) => Math.max(a, g[1]), 0) },
        heap: performance.memory ? { peakMB: Math.round(E.peak / 1048576), steadyMB: steady } : null,
        counts: { meshes, geometries: R.info.memory.geometries, textures: R.info.memory.textures, programs: R.info.programs.length, veh: d.VEH ? d.VEH.length : null, peds: d.PEDS ? d.PEDS.length : null },
        resources: (() => {
          const rows = performance.getEntriesByType('resource');
          return {
            count: rows.length,
            transferBytes: rows.reduce((a, r) => a + (r.transferSize || 0), 0),
            encodedBytes: rows.reduce((a, r) => a + (r.encodedBodySize || 0), 0),
            cacheHitBytes: rows.reduce((a, r) => a + ((r.transferSize || 0) === 0 ? (r.encodedBodySize || 0) : 0), 0),
          };
        })(),
        pageErrors: E.errs.slice(0, 8), ctxLost: E.ctxLost,
      };
    }));
    res.scenes = {};
    for (const name of scenes) {
      const jump = SCENES[name];
      if (jump) {
        await page.evaluate(([j, wx]) => { window.__jaksimJump(...j); window.__dio.setWxMode(wx); }, [jump, name === 'night_rain' ? 2 : 1]);
        await sleep(3500);
      }
      res.scenes[name] = await measureScene(page, 120);
      if (opt('shots', false)) res.scenes[name].shot = await shot(page, path.join(outDir, `${label}-${engineName}-${profileName}-${name}.png`));
    }
    if (!opt('no-interact', false)) res.interact = await withTimeout(interactions(page, engineName), 120000, 'interactions');
    if (opt('ctxloss', false)) {
      const url0 = page.url();
      await page.evaluate(() => window.__dio.renderer.getContext().getExtension('WEBGL_lose_context')?.loseContext());
      await sleep(4000);
      res.ctxLossTest = await page.evaluate(u => ({ navigatedTo: location.href !== u ? location.search : null, banner: !!document.getElementById('jaksim-gl-recover'), lost: window.__dio ? window.__dio.renderer.getContext().isContextLost() : null }), url0).catch(e => ({ error: String(e.message).slice(0, 160) }));
    }
    if (opt('warm', false)) {
      const tw0 = Date.now();
      await page.reload({ waitUntil: 'commit', timeout: 60000 });
      await page.waitForFunction(() => !!window.__bootProfile || (document.getElementById('err') && document.getElementById('err').textContent), null, { timeout: 180000, polling: 250 });
      const warmBootError = await page.evaluate(() => document.getElementById('err')?.textContent || null);
      if (warmBootError) throw new Error(`warm boot error: ${warmBootError}`);
      const warmHydrated = await page.waitForFunction(() => window.__bootProfile.hydratedMs, null, { timeout: hydrateTimeout, polling: 500 }).then(() => true, () => false);
      await sleep(1200);
      res.warm = await page.evaluate(() => {
        const resources = performance.getEntriesByType('resource');
        const byteStats = rows => ({
          count: rows.length,
          transferBytes: rows.reduce((a, r) => a + (r.transferSize || 0), 0),
          encodedBytes: rows.reduce((a, r) => a + (r.encodedBodySize || 0), 0),
          cacheHitBytes: rows.reduce((a, r) => a + ((r.transferSize || 0) === 0 ? (r.encodedBodySize || 0) : 0), 0),
        });
        return {
          loaderMs: window.__bootProfile.totalMs,
          hydratedMs: window.__bootProfile.hydratedMs || null,
          heapPeakMB: performance.memory ? Math.round((window.__e2e?.peak || 0) / 1048576) : null,
          heapNowMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
          resources: byteStats(resources),
        };
      });
      res.warm.hydrated = warmHydrated;
      res.warm.loaderWallMs = Date.now() - tw0;
    }
    res.ok = !!res.hydrated && res.firstRender.std > 6;
  } catch (e) {
    res.error = String(e?.message || e).split('\n')[0].slice(0, 300);
  } finally {
    res.failed = [...new Set(res.failed)].slice(0, 40);
    res.console = [...new Set(res.console)].slice(0, 12);
    await browser.close().catch(() => {});
  }
  return res;
}

fs.mkdirSync(outDir, { recursive: true });
let baseUrl = opt('url', null), server = null;
if (!baseUrl) {
  const dist = path.join(root, opt('dist', '.dev/e2e-dist'));
  if (!opt('no-build', false) && !opt('dist', false)) {
    const b = spawnSync(path.join(root, 'node_modules/.bin/vite'), ['build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'warn'], { cwd: root, stdio: 'inherit' });
    if (b.status !== 0) process.exit(b.status ?? 1);
  }
  server = await serveStatic(dist);
  baseUrl = server.url;
}
const report = { label, at: new Date().toISOString(), baseUrl, runs: [] };
for (const e of list('browsers', 'chrome,firefox,webkit')) for (const p of list('profiles', 'desktop,iphone')) for (let k = 0; k < repeat; k++) {
  process.stdout.write(`[e2e] ${e}/${p}${repeat > 1 ? ` #${k + 1}` : ''} ... `);
  const r = await runOne(e, p, baseUrl, list('scenes', 'default,cbd,kampung'));
  report.runs.push(r);
  const s = r.scenes?.default;
  console.log(r.ok ? `ok  loader ${r.loaderMs} ms, hydrated ${r.hydratedMs} ms, ${s ? `${s.p50} ms/frame, ${s.calls} calls, ${(s.tris / 1e6).toFixed(1)}M tris` : ''}${r.heap ? `, heap peak ${r.heap.peakMB} MB steady ${r.heap.steadyMB} MB` : ''}, stalls ${r.stalls?.n} (${r.stalls?.totalMs} ms)` : `FAIL ${r.error || (r.hydrated ? 'blank first render' : 'never hydrated')}`);
  if (r.console.length) console.log(`       console: ${r.console.slice(0, 3).join(' | ')}`);
}
const file = path.join(outDir, `${label}.json`);
fs.writeFileSync(file, JSON.stringify(report, null, 1));
console.log(`[e2e] report: ${path.relative(root, file)}`);
await server?.close();
process.exit(report.runs.every(r => r.ok) ? 0 : 1);
