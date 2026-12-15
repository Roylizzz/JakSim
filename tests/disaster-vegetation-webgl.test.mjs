import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';

test('tree wind WebGL2: generated trunk and leaf silhouettes fall in colour and depth, then restore without CPU matrices', {
  skip: !process.env.JAKSIM_DAMAGE_CHROME,
}, async t => {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ executablePath: process.env.JAKSIM_DAMAGE_CHROME });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.route('**/*', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({ contentType: 'text/html', body:
      '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script><canvas id="gl"></canvas>' });
    if (!/^\/(src|node_modules\/three\/build)\/.*\.js$/.test(path)) return route.abort();
    let body = await readFile(new URL('..' + path, import.meta.url), 'utf8');
    if (path.endsWith('/trees-wind-bakes.js')) {
      // Exercise the production generator, atlas and shader patches without a world boot.
      body = `import * as THREE from 'three';
        import { mulberry } from '../../core/math.js';
        import { createTreeWind } from './tree-wind.js';
        import { CEL_TREE_GLSL } from '../../shaders/cel-shaders.js';
        import { damageUniforms, TREE_BLAST_DECL, TREE_BLAST_FRAG, TREE_BLAST_VERT } from '../../disaster/damage-gpu.js';
        export function plant(ctx) {
          const { CFG, renderer, patch, rep } = ctx;
          ${body.slice(body.indexOf('const ATLAS_N ='), body.indexOf("_vpM('atlas+mats'"))}
          return { genTree, SPEC, TMAT };
        }`;
    }
    return route.fulfill({ contentType: 'text/javascript', body });
  });
  await page.goto('https://jaksim.invalid/?debugShader');
  const samples = await page.evaluate(async () => {
    const T = await import('three');
    const { initRenderer } = await import('/src/engine/renderer.js');
    const { plant } = await import('/src/world/vegetation/trees-wind-bakes.js');
    const { wrapSharedGeometry } = await import('/src/world/tile-stream-manager.js');
    const ctx = { $: s => document.querySelector(s), state: {}, GPU: {},
      SX0: -256, SZ0: -256, SX1: 256, SZ1: 256, SW: 512, SD: 512,
      CFG: { atlas: 64, dpr: 1, shadow: 1024, wind: [0, 0, 0] } };
    initRenderer(ctx);
    const { genTree, SPEC, TMAT } = plant(ctx);
    const { renderer, scene, treeWind: wind } = ctx;
    const cam = new T.OrthographicCamera(-9, 19, 20, -8, 1, 60);
    cam.position.z = 30;
    scene.add(new T.AmbientLight(0xffffff, 2));
    const target = new T.WebGLRenderTarget(192, 192);
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    function measure() {
      renderer.render(scene, cam);
      const data = new Uint8Array(192 * 192 * 4);
      renderer.readRenderTargetPixels(target, 0, 0, 192, 192, data);
      let top = 0, totalX = 0, pixels = 0;
      for (let i = 0; i < data.length / 4; i++) {
        if (!data[4*i] && !data[4*i+1] && !data[4*i+2] && !data[4*i+3]) continue;
        top = Math.max(top, Math.floor(i / 192));
        totalX += i % 192;
        pixels++;
      }
      return { top, centerX: totalX / Math.max(1, pixels), pixels };
    }
    const results = [];
    for (const far of [false, true]) {
      const geo = genTree(SPEC[0], 1, far ? 2 : 1);
      for (const leaf of [false, true]) for (const depth of [false, true]) {
        const key = (depth ? leaf ? 'dL' : 'dW' : leaf ? 'leaf' : 'wood') + (far ? 'F' : '');
        const mesh = new T.InstancedMesh(wrapSharedGeometry(leaf ? geo.leaf : geo.wood), TMAT[key], 1);
        mesh.frustumCulled = false;
        scene.add(mesh);
        const tile = { nearBySp: new Map([[0, { meshes: [mesh] }]]), farBySp: new Map([[0, { meshes: [] }]]) };
        wind.add(tile, 0, 0, 0);
        wind.bindCity(0, [new T.InstancedMesh(wrapSharedGeometry(geo.wood), TMAT.woodF, 1)]);
        wind.bindTile(tile, 0);
        const upright = measure();
        mesh.instanceMatrix.array = null;
        wind.pulse(tile.wind.get(0), 0, .7, 0, 0, -1);
        wind.clock.value = 4;
        const fallen = measure();
        wind.pulse(tile.wind.get(0), 0, .7, 0, 0, 2);
        wind.clock.value = .8;
        const first = measure();
        wind.pulse(tile.wind.get(0), 0, .7, 0, 0, 3.8);
        const handoff = measure();
        wind.clock.value = 4;
        const late = measure();
        wind.reset();
        results.push({ key, upright, fallen, first, handoff, late, restored: measure() });
        scene.remove(mesh);
      }
    }
    return results;
  });
  assert.deepEqual(errors, []);
  for (const sample of samples) {
    const { key, upright, fallen, restored } = sample;
    assert.ok(fallen.pixels && fallen.top < upright.top && fallen.centerX > upright.centerX, JSON.stringify(sample));
    assert.deepEqual(sample.first, sample.handoff, key);
    assert.deepEqual(sample.late, fallen, key);
    assert.deepEqual(restored, upright, key);
  }
});
