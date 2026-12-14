import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('WebGL2: the same hole cuts large ground, asphalt, pavement, water and depth triangles; local soil closes every pixel', {
  skip: !process.env.JAKSIM_DAMAGE_CHROME,
}, async t => {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ executablePath: process.env.JAKSIM_DAMAGE_CHROME });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 160, height: 160 } });
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.route('**/*', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({ contentType: 'text/html', body:
      '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><canvas id="gl"></canvas>' });
    if (!/^\/(src|node_modules\/three)\/.*\.js$/.test(path)) return route.abort();
    return route.fulfill({ contentType: 'text/javascript', body: await readFile(new URL('..' + path, import.meta.url)) });
  });
  await page.goto('https://jaksim.invalid/?debugShader');
  const result = await page.evaluate(async () => {
    const T = await import('three');
    const { initRenderer } = await import('/src/engine/renderer.js');
    const { initGround } = await import('/src/world/ground.js');
    const { initMath } = await import('/src/core/math.js');
    const { createTerrain } = await import('/src/disaster/terrain.js');
    const { createResourceRegistry } = await import('/src/core/resource-registry.js');
    const ctx = { $: s => document.querySelector(s), state: {}, GPU: {}, resources: createResourceRegistry(),
      SX0: -256, SZ0: -256, SX1: 256, SZ1: 256, SW: 512, SD: 512,
      REC: { r: [], a: [], w: [], b: [] }, Qd: 1, loaderSet() {}, tick0() {},
      CFG: { dpr: 1, wind: [0,0,0], shadow: 1024, mobileLite: false, mobileShader: false } };
    initMath(ctx);
    initRenderer(ctx);
    await initGround(ctx);
    const { scene, renderer } = ctx;
    scene.clear();
    scene.background = null;
    const camera = new T.OrthographicCamera(-32, 32, 32, -32, .1, 130);
    camera.position.set(0, 70, 0);
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 0, 0);
    const target = new T.WebGLRenderTarget(160, 160);
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    const plane = new T.Mesh(ctx.groundAttrs(new T.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), -1), ctx.groundMat(0));
    scene.add(plane, new T.AmbientLight(0xffffff, 1));
    const ground = plane.material, pixels = new Uint8Array(160 * 160 * 4);
    function mask(material) {
      plane.material = material;
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, 160, 160, pixels);
      let bits = '';
      for (let i = 0; i < pixels.length; i += 4) bits += pixels[i] || pixels[i+1] || pixels[i+2] || pixels[i+3] ? '1' : '0';
      return bits;
    }
    const baseline = mask(ground);
    const sim = { time: 0, ledger: { craters: [] } }, api = createTerrain(ctx, sim);
    const event = { x: -1.3, z: 2.6, crater: 19, depth: 6, time: 0, seed: 219 };
    api.impact(event);
    const root = scene.getObjectByName('disaster:terrain');
    root.visible = false;
    const cut = mask(ground);
    const matches = [ctx.groundMat(2), ctx.groundMat(3), ctx.groundMat(10), ctx.waterMat,
      ctx.patchRiseDepthMaterial(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }))].map(mat => mask(mat) === cut);
    root.visible = true;
    const closed = mask(ground) === baseline;
    api.reset();
    api.impact({ ...event, water: true });
    const flooded = mask(ground) === baseline;
    api.reset();
    for (let k = 0; k < 24; k++) {
      api.impact({ ...event, x: k % 6 * 9 - 23 + .19 * k, z: Math.floor(k / 6) * 12 - 15 + .11 * k,
        crater: 1.06 + k * .04, depth: .4, seed: 109 * k, secondary: true });
    }
    const fragments = mask(ground) === baseline;
    api.reset();
    return { filled: !baseline.includes('0'), hole: cut.split('0').length - 1, matches, closed,
      fragments, flooded, restored: mask(ground) === baseline, glError: renderer.getContext().getError() };
  });
  t.diagnostic(JSON.stringify(result));
  assert.deepEqual(errors, []);
  assert.ok(result.filled && result.closed && result.flooded && result.fragments && result.restored);
  assert.ok(result.hole > 6500 && result.hole < 8800);
  assert.ok(result.matches.every(Boolean));
  assert.equal(result.glError, 0);
});
