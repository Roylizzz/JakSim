#!/usr/bin/env node
/**
 * Same-view screenshot comparison between two configurations of the same build (or two builds).
 *
 *   node scripts/e2e/visual.mjs --profile iphone --a "cold=0" --b "" --scenes default,cbd,kampung
 *   node scripts/e2e/visual.mjs --profile iphone --a "..." --b "..." --ref "dpr=4&aa=ref"   AA score vs supersampled reference
 *
 * Time is frozen and moving actors are hidden so that differences come from the configuration, not from
 * traffic. `a` is captured twice; the a-vs-a figure is the noise floor every other comparison is read against.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices, firefox, webkit } from 'playwright';
import { decodePng, gradientEnergy, luma, psnr, ssim } from './lib/png.mjs';
import { serveStatic } from './lib/server.mjs';

const args = process.argv.slice(2);
const opt = (n, f) => { const i = args.indexOf(`--${n}`); return i < 0 ? f : (args[i + 1] === undefined || args[i + 1].startsWith('--') ? true : args[i + 1]); };
const root = fileURLToPath(new URL('../../', import.meta.url));
const outDir = path.join(root, '.dev/e2e/visual');
fs.mkdirSync(outDir, { recursive: true });
const strip = ({ defaultBrowserType, ...d }) => d;
const PROFILES = { desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, iphone: strip(devices['iPhone 15']), phone2x: { viewport: { width: 393, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: devices['iPhone 15'].userAgent }, android: strip(devices['Pixel 7']) };
const SCENES = { default: [-42, -910, 1.5, 0.785, 0, 14], overview: [0, 1200, 0.45, 0.785, 0, 14], cbd: [-500, 1258, 2.74, 3.927, 0, 14], kampung: [-1718, -1727, 9.5, 0.785, 0, 14], street: [-985, 2512, 6.0, 0.4, 0, 14], west: [-3100, -900, 3.2, 0.785, 0, 14], monas: [-42, -910, 2.1, 0.785, 0, 14], banteng: [817, -1450, 4.4, 0.785, 0, 14], cattleya: [-3622, -200, 5.2, 0.785, 0, 14], gbk: [-2238, 4254, 2.5, 0.785, 0, 14], suropati: [572, 1678, 5.4, 0.785, 0, 14], waterTunnel: [-668, -1407, 8.0, 0.785, 0, 14], mrtTunnel: [-490, 1347, 7.0, 0.785, 0, 14], juanda: [320, -1900, 5.0, 0.785, 0, 14], scbdRitz: [-1949, 4539, 3.0, 0.785, 0, 14], gama: [691, 4462, 3.0, 0.785, 0, 14], cosmo: [-1207, 1222, 4.2, 0.785, 0, 14], embassy: [349, -256, 4.8, 0.785, 0, 14], kuningan: [-164, 4365, 3.5, 0.785, 0, 14], fx: [-2632, 4532, 3.5, 0.785, 0, 14], ratu: [-2899, 4760, 4.0, 0.785, 0, 14], jb: [-355, -101, 5.0, 0.785, 0, 14], astra: [-706, 2595, 4.0, 0.785, 0, 14], grandIndonesia: [-735, 1342, 3.2, 0.785, 0, 14], thamrinNine: [-686, 1620, 3.0, 0.785, 0, 14] };
const scenes = String(opt('scenes', 'default,cbd,kampung')).split(',');
const engine = opt('browser', 'chrome');
const launch = () => engine === 'webkit' ? webkit.launch() : engine === 'firefox' ? firefox.launch({ env: { ...process.env, CFFIXED_USER_HOME: path.join(root, '.dev/e2e/firefox-home') } })
  : chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const servers = new Map();
const serverFor = async dist => { if (!servers.has(dist)) servers.set(dist, await serveStatic(path.join(root, dist))); return servers.get(dist).url; };

async function capture(tag, query, dist) {
  const browser = await launch();
  const page = await (await browser.newContext(PROFILES[opt('profile', 'iphone')])).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.message).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  await page.goto(`${await serverFor(dist)}/?e2e=1${query ? '&' + query : ''}`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__bootProfile && window.__bootProfile.hydratedMs, null, { timeout: 600000, polling: 500 });
  // Clear weather first and let it settle while time still runs; freezing mid-transition would bake in a random sky.
  await page.evaluate(() => { window.__dio.setWxMode(1); window.__jaksimJump(-42, -910, 1.5, 0.785, 0, 14); });
  await new Promise(r => setTimeout(r, +opt('weather-settle', 14000)));
  await page.evaluate(() => {
    const d = window.__dio;
    window.__bench.freeze = true; window.__bench.t = 30;
    // Hide everything that moves on its own: instanced actors with per-frame matrices and flagged dynamics.
    const hide = () => d.scene.traverse(o => { if ((o.isInstancedMesh && o.instanceMatrix && o.instanceMatrix.usage === d.THREE.DynamicDrawUsage) || o.userData?.dyn) { o.visible = false; if (o.isInstancedMesh) o.count = 0; } });
    hide(); window.__hideDyn = hide;
  });
  const shots = {}, cost = {};
  for (const name of scenes) {
    await page.evaluate(j => { window.__jaksimJump(...j); }, SCENES[name]);
    // Let streaming, cold-store restores and LOD settle, then hide actors again right before the frame.
    await new Promise(r => setTimeout(r, +opt('settle', 9000)));
    await page.evaluate(() => new Promise(r => { window.__hideDyn(); requestAnimationFrame(() => requestAnimationFrame(r)); }));
    const buf = await page.screenshot({ type: 'png' });
    fs.writeFileSync(path.join(outDir, `${tag}-${name}.png`), buf);
    shots[name] = luma(decodePng(buf));
    cost[name] = await page.evaluate(async () => { const d = window.__dio, dts = []; let p = performance.now(); for (let i = 0; i < 60; i++) { await new Promise(r => requestAnimationFrame(r)); const t = performance.now(); dts.push(t - p); p = t; } dts.sort((a, b) => a - b); return { p50: +dts[30].toFixed(1), gpuMs: +(+d.AQ.gpuMs || 0).toFixed(1) }; });
  }
  const info = await page.evaluate(() => { const d = window.__dio, c = d.renderer.domElement; return { buffer: [c.width, c.height], dpr: +d.CFG.dpr.toFixed(2), taa: !!(d.taa && d.taa.enabled), msaa: d.CFG.msaa, smaa: !!(d.smaa && d.smaa.enabled), cold: window.__coldStore ? window.__coldStore.getStats() : null }; });
  await browser.close();
  return { shots, cost, info, errors: [...new Set(errors)].slice(0, 5) };
}

const dist = opt('dist', '.dev/e2e-dist');
// --configs "q1;q2;q3": the first is the baseline and is captured twice (noise floor). --a/--b remain as a two-config shorthand.
const configs = opt('configs', false) ? String(opt('configs')).split(';') : [opt('a', ''), opt('b', '')];
const caps = [];
for (let i = 0; i < configs.length; i++) caps.push(await capture(`c${i}`, configs[i] === true ? '' : configs[i], dist));
const again = await capture('c0b', configs[0] === true ? '' : configs[0], dist);
const R = opt('ref', false) ? await capture('ref', opt('ref'), dist) : null;
caps.forEach((c, i) => console.log(`c${i} [${configs[i]}]: buffer ${c.info.buffer.join('x')} dpr ${c.info.dpr} msaa ${c.info.msaa} taa ${c.info.taa} smaa ${c.info.smaa}`));
if (R) console.log(`ref [${opt('ref')}]: buffer ${R.info.buffer.join('x')} dpr ${R.info.dpr} msaa ${R.info.msaa}`);
for (const name of scenes) {
  console.log(`scene ${name}: noise floor ssim ${ssim(caps[0].shots[name], again.shots[name])} psnr ${psnr(caps[0].shots[name], again.shots[name])}${R ? ` | ref sharpness ${gradientEnergy(R.shots[name])}` : ''}`);
  caps.forEach((c, i) => {
    const row = { cfg: `c${i}`, vs_c0_ssim: ssim(caps[0].shots[name], c.shots[name]), vs_c0_psnr: psnr(caps[0].shots[name], c.shots[name]), sharpness: gradientEnergy(c.shots[name]), frame_p50: c.cost[name].p50, gpuMs: c.cost[name].gpuMs };
    if (R) Object.assign(row, { vs_ref_ssim: ssim(c.shots[name], R.shots[name]), vs_ref_psnr: psnr(c.shots[name], R.shots[name]) });
    console.log('  ' + JSON.stringify(row));
  });
}
const errs = [...caps.flatMap(c => c.errors), ...(R ? R.errors : [])];
if (errs.length) console.log('errors:', [...new Set(errs)]);
for (const sv of servers.values()) await sv.close();
