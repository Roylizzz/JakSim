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
    const { createRoadSupport } = await import('/src/disaster/road-support.js');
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

    // Identical x/z in a road overpass and the surface below. Only the
    // sloped deck should disappear, with the same holes in color and depth.
    const support = createRoadSupport(sim, ctx.craterUniforms);
    support.admit({ owner: 'overpass', key: 'sloped-bay', level: 8, boxes: [
      { x: 0, y: 8, z: 0, tx: 1, tz: 0, slope: .12, halfWidth: 4, halfLength: 13 },
    ] }, 0);
    plane.position.y = 8;
    plane.rotation.z = Math.atan(.12);
    const deckMask = mask(ground);
    const deckHole = deckMask.split('0').length - 1;
    const deckDepth = mask(ctx.patchRiseDepthMaterial(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }))) === deckMask;
    plane.position.y = plane.rotation.z = 0;
    const roadUnderDeck = mask(ground) === baseline;
    support.reset();
    plane.position.y = 8;
    plane.rotation.z = Math.atan(.12);
    const deckRestored = mask(ground) === baseline;
    plane.position.y = plane.rotation.z = 0;

    // Two intersecting cuts, while the Giant's apron is still queued.
    // Cover the whole rim, including four signed tile quadrants. At this
    // angle the raised paint, pavement and asphalt masks should be identical.
    const roads = [2, 3, 10, 11].map(k => ctx.groundMat(k));
    camera.zoom = .22;
    camera.updateProjectionMatrix();
    plane.scale.setScalar(2);
    api.impact({ ...event, crater: 102, depth: 33 });
    api.impact({ ...event, x: 95, z: 19, crater: 49, depth: 15, seed: 614 });
    root.visible = false;
    const roadCut = mask(roads[0]);
    const roadMatches = roads.every((mat, i) => {
      plane.position.y = .18 + .03 * i;
      return mask(mat) === roadCut;
    });
    root.visible = true;
    const roadClosed = mask(roads[0]) === baseline;
    api.flush();
    root.visible = false;
    const stable = mask(roads[0]) === roadCut;
    root.visible = true;
    api.reset();
    const roadRestored = mask(roads[0]) === baseline;
    const roadHole = roadCut.split('0').length - 1;
    plane.position.y = 0;
    plane.scale.setScalar(1);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    api.impact({ ...event, water: true });
    const flooded = mask(ground) === baseline;
    api.reset();
    for (let k = 0; k < 24; k++) {
      api.impact({ ...event, x: k % 6 * 9 - 23 + .19 * k, z: Math.floor(k / 6) * 12 - 15 + .11 * k,
        crater: 1.06 + k * .04, depth: .4, seed: 109 * k, secondary: true });
    }
    const fragments = mask(ground) === baseline;
    api.reset();
    // A crater in a lake: the flood sheet must stay inside the cut, never
    // stack on the surviving city water (z-fight speckle and flicker).
    ctx.waterSurfaces.push({ rings: [[[-100, -100], [100, -100], [100, 100], [-100, 100]]], x0: -100, z0: -100, x1: 100, z1: 100, y: 0 });
    const lake = createTerrain(ctx, { time: 0, ledger: { craters: [] } });
    lake.impact({ ...event, water: true });
    const lakeRoot = scene.getObjectByName('disaster:terrain');
    const floods = [];
    lakeRoot.traverse(o => { if (o.isMesh && o.geometry.attributes.aSurge) floods.push(o); });
    lakeRoot.traverse(o => { if (o.isMesh && !o.geometry.attributes.aSurge) o.visible = false; });
    plane.visible = false;
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, 160, 160, pixels);
    let wet = 0, outside = 0, bright = 0;
    for (let i = 0, k = 0; i < pixels.length; i += 4, k++) {
      if (!pixels[i + 3]) continue;
      wet++;
      if (cut[k] === '1') outside++;
      if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 3 * 90) bright++;
    }
    plane.visible = true;
    lake.dispose();
    ctx.waterSurfaces.length = 0;
    return { filled: !baseline.includes('0'), hole: cut.split('0').length - 1, matches, closed,
      roadMatches, roadClosed, roadRestored, roadHole, stable, deckHole, deckDepth, roadUnderDeck, deckRestored,
      fragments, flooded, restored: mask(ground) === baseline, floods: floods.length, wet, outside, bright,
      glError: renderer.getContext().getError() };
  });
  t.diagnostic(JSON.stringify(result));
  assert.deepEqual(errors, []);
  assert.ok(result.filled && result.closed && result.flooded && result.fragments && result.restored);
  assert.ok(result.hole > 6500 && result.hole < 8800);
  assert.ok(result.roadMatches && result.roadClosed && result.roadRestored && result.stable);
  assert.ok(result.deckHole > 1000 && result.deckHole < 1600, 'the entire sloped bay is cut');
  assert.ok(result.deckDepth && result.roadUnderDeck && result.deckRestored);
  assert.ok(result.roadHole > 10000 && result.roadHole < 14000);
  assert.ok(result.floods > 0 && result.wet > 4000, 'the bowl floods');
  assert.ok(result.outside <= result.wet * 0.01, `flood sheet outside the cut: ${result.outside}/${result.wet}`);
  assert.equal(result.bright, 0, 'flood water is as dark as the lake, not bright teal');
  assert.ok(result.matches.every(Boolean));
  assert.equal(result.glError, 0);
});
