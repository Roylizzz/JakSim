import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Opt in with a local Chrome executable. Requests are fulfilled in memory,
// without a dev server, world build, network, or screenshot files.
test('damage cuts match colour/depth pixels and fit WebGL2 sampler floor', {
  skip: !process.env.JAKSIM_DAMAGE_CHROME,
}, async t => {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ executablePath: process.env.JAKSIM_DAMAGE_CHROME });
  t.after(() => browser.close());
  for (const mobile of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 64, height: 64 } });
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.route('**/*', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/') return route.fulfill({ contentType: 'text/html', body:
        '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><canvas id="gl"></canvas>' });
      if (!/^\/(src|node_modules\/three\/(build|examples\/jsm))\/.*\.js$/.test(path)) return route.abort();
      return route.fulfill({ contentType: 'text/javascript', body: await readFile(new URL('..' + path, import.meta.url)) });
    });
    await page.goto('https://jaksim.invalid/?debugShader');
    const result = await page.evaluate(async mobile => {
      const THREE = await import('three');
      const { initRenderer } = await import('/src/engine/renderer.js');
      const { initBuildingMat } = await import('/src/world/buildings/building-mat.js');
      const { createDamageView } = await import('/src/disaster/damage-view.js');
      const { installPropMotion } = await import('/src/disaster/prop-motion.js');
      const { createResourceRegistry } = await import('/src/core/resource-registry.js');
      const ctx = { $: s => document.querySelector(s), state: {}, GPU: {}, resources: createResourceRegistry(),
        SX0: -256, SZ0: -256, SX1: 256, SZ1: 256, SW: 512, SD: 512, getGroundY: () => 0,
        CFG: { dpr: 1, wind: [0, 0, 0], shadow: 1024, mobileLite: mobile, mobileShader: mobile } };
      initRenderer(ctx);
      initBuildingMat(ctx);
      const { renderer, scene } = ctx, gl = renderer.getContext();
      const cam = new THREE.OrthographicCamera(-8, 8, 16, 0, 1, 50);
      cam.position.z = 20;
      const sun = new THREE.DirectionalLight();
      sun.position.set(2, 18, 30);
      sun.castShadow = true;
      renderer.shadowMap.autoUpdate = false;
      scene.add(sun, new THREE.AmbientLight());
      const env = new THREE.Texture({ width: 768, height: 1024 });
      env.mapping = THREE.CubeUVReflectionMapping;
      scene.environment = env;
      const target = new THREE.WebGLRenderTarget(64, 64);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0, 0);
      const geo = ctx.setMeta(new THREE.PlaneGeometry(16, 16).translate(0, 8, 0), 0);
      const bld = ctx.buildingMat();
      const mesh = new THREE.Mesh(geo, bld);
      mesh.receiveShadow = true;
      scene.add(mesh);
      const damage = createDamageView(ctx, {});
      const depth = ctx.patchRiseDepthMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
      const plain = ctx.patch(new THREE.MeshStandardMaterial(), 'plainMatteM');
      const pixels = new Uint8Array(64 * 64 * 4);
      function mask(mat) {
        mesh.material = mat;
        renderer.render(scene, cam);
        renderer.readRenderTargetPixels(target, 0, 0, 64, 64, pixels);
        let bits = '';
        for (let i = 0; i < pixels.length; i += 4) bits += (pixels[i] || pixels[i+1] || pixels[i+2] || pixels[i+3]) ? '1' : '0';
        return bits;
      }
      const baseline = mask(bld);
      // No orbit/camera updates. The displacement itself must move pixels
      // in both passes, and the original silhouette must return on reset.
      const { createQuake } = await import('/src/disaster/quake.js');
      const clock = {time:0, query:()=>[], ledger:{zones:[]}};
      const quake = createQuake(ctx,clock);
      quake.trigger({kind:'crustal'},{x:0,y:0,z:0},37,0);
      let sway = false, aligned = true;
      for (const time of [3,4,5,6]) {
        clock.time = time;
        quake.render();
        const moving = mask(bld);
        sway ||= moving !== baseline && moving.includes('1');
        aligned &&= moving === mask(depth);
      }
      quake.reset();
      const quakeMatch = sway && aligned && mask(bld) === baseline;
      damage.damage({ fid: 0, state: 3, seed: 119, cutY: 9 });
      damage.render();
      const cut = mask(bld);
      const depthMatch = mask(depth) === cut;
      geo.deleteAttribute('aMeta');
      geo.setAttribute('aDamageId', new THREE.Uint16BufferAttribute([1, 1, 1, 1], 1));
      const lmkMatch = mask(plain) === cut && mask(depth) === cut;
      damage.damage({ fid: 0, state: 4, seed: 199, cutY: 0 });
      damage.render();
      // A total collapse leaves only the ragged ground-storey stubs: far
      // less than the 9 m cut, never the facade standing.
      const ones = m => m.split('1').length - 1;
      const stubs = ones(mask(plain));
      const gone = stubs < ones(cut) * .45;
      geo.deleteAttribute('aDamageId');
      const propBefore = mask(plain);
      damage.impact({ x: 0, z: 0, crater: 4, radius: 1 });
      damage.render();
      const propCut = mask(plain);
      const propMatch = mask(depth) === propCut;
      damage.reset();
      const restored = mask(plain) === baseline && mask(depth) === baseline;
      const craters = ctx.craterUniforms;
      craters.uCraterBox.value.set([-6, -6, 6, 6]);
      craters.uCraterCuts.value.set([0, 0, 0.25, 0.2]);
      craters.uCraterCount.value = 1;
      const excavation = mask(plain);
      const craterMatch = excavation !== baseline && mask(depth) === excavation;
      craters.uCraterCount.value = 0;
      const falling = sh => {
        sh.vertexShader = 'attribute vec4 aStrAnchor;\n' + sh.vertexShader;
        installPropMotion(ctx, sh);
      };
      const street = ctx.patch(new THREE.MeshStandardMaterial(), 'street', falling, { tier: 'prop' });
      const streetDepth = ctx.patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'streetD', falling);
      mesh.geometry = new THREE.BoxGeometry(.8, 6, .8).translate(0, 3, 0);
      const count = mesh.geometry.attributes.position.count;
      mesh.geometry.setAttribute('aStrAnchor', new THREE.Int16BufferAttribute(new Int16Array(count * 4), 4));
      const standing = mask(street);
      const motion = new THREE.BufferAttribute(new Float32Array(count * 4), 4);
      for (let i = 0; i < count; i++) motion.setXYZW(i, 1.56, 0, 2, .4);
      mesh.geometry.setAttribute('aPropFall', motion);
      const held = mask(street) === standing;
      ctx.propTime.value = 3;
      const fallen = mask(street);
      const propFall = held && fallen.includes('1') && fallen !== standing && mask(streetDepth) === fallen;
      for (let i = 0; i < count; i++) motion.setXYZW(i, .18, 0, -3, 2);
      motion.needsUpdate = true;
      const flex = mask(street), flexDepth = mask(streetDepth);
      ctx.propTime.value = 4;
      const propFlex = flex !== standing && flex === flexDepth && mask(street) === standing;
      mesh.geometry.dispose();
      mesh.geometry = geo;
      const { installCraterShader } = await import('/src/disaster/crater-shader.js');
      const { installDamageShader } = await import('/src/disaster/damage-gpu.js');
      const beacon = new THREE.MeshBasicMaterial();
      beacon.onBeforeCompile = sh => { installCraterShader(ctx, sh); installDamageShader(ctx, sh); };
      scene.remove(mesh);
      const instance = new THREE.InstancedMesh(geo, beacon, 1);
      instance.setMatrixAt(0, new THREE.Matrix4());
      scene.add(instance);
      geo.setAttribute('aDamageId', new THREE.InstancedBufferAttribute(new Float32Array([250001]), 1));
      const visible = mask(beacon) === baseline;
      damage.damage({ fid: 250000, state: 4, cutY: 0, seed: 1 });
      damage.render();
      const beaconMatch = visible && ones(mask(beacon)) < ones(baseline) * .3;
      const samplers = renderer.info.programs.map(p => {
        const names = [];
        for (let i = 0; i < gl.getProgramParameter(p.program, gl.ACTIVE_UNIFORMS); i++) {
          const u = gl.getActiveUniform(p.program, i);
          if ([gl.SAMPLER_2D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW].includes(u.type)) names.push(u.name);
        }
        return names;
      });
      return { baseline: !baseline.includes('0'), remaining: cut.split('1').length - 1,
        quakeMatch, depthMatch, lmkMatch, gone, propBefore: propBefore === baseline,
        prop: propCut.includes('0') && propCut.includes('1'), propMatch, restored,
        craterMatch, beaconMatch, propFall, propFlex, samplers, error: gl.getError() };
    }, mobile);
    t.diagnostic(JSON.stringify({ mobile, ...result }));
    assert.deepEqual(errors, []);
    assert.equal(result.error, 0);
    assert.ok(result.remaining > 2304 && result.remaining < 2600);
    for (const [key, value] of Object.entries(result)) if (typeof value === 'boolean') assert.ok(value, key);
    for (const samplers of result.samplers) {
      assert.ok(samplers.includes('uDamageAtlas'));
      assert.ok(samplers.length <= 16);
    }
    await page.close();
  }
});
