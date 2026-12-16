import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = p => readFile(new URL('../' + p, import.meta.url), 'utf8');

// Material-preserving LOD: the overview proxy (bldLod2) and the near shell (bld)
// must be shaded from one albedo source, on one identity, never a far-only palette.
test('near shell and overview proxy share one canonical albedo source', async () => {
  const [albedo, near, sky, osm] = await Promise.all([
    read('src/world/buildings/building-albedo.js'), read('src/world/buildings/building-mat.js'),
    read('src/world/buildings/overview-skyline.js'), read('src/world/buildings/osm-buildings.js'),
  ]);
  assert.match(albedo, /vec3 bldWallBase\(vec4 inf, float packed, vec3 bpos, out vec4 win\)/);
  assert.match(albedo, /void bldRoofSurf\(/);
  for (const [name, src] of [['building-mat.js', near], ['overview-skyline.js', sky]]) {
    assert.match(src, /import \{ BLD_ALBEDO_GLSL \} from '\.\/building-albedo\.js'/, `${name} imports the canonical albedo`);
    assert.match(src, /BLD_ALBEDO_GLSL \+ '\\n' \+ m/, `${name} injects it before main`);
  }
  assert.match(near, /bldWallBase\(vInfo, vMeta\.z, vWPos, bWin\)/);
  assert.match(near, /bldRoofSurf\(seed, vInfo\.y, isRoof, glass, marbleS, vWPos,/);
  assert.match(sky, /bldWallBase\(vec4\(vSkyId\.x, vSkyId\.y, _surf, _ext \* 255\.0\), vSkyPacked, vWPos, _bWin\)/);
  assert.match(sky, /bldRoofSurf\(vSkyId\.x, vSkyId\.y, _surf,/);
  // Facade typology, curtain-wall tint, opaque sun response, raking light, window interior and
  // night lights: each one function, called by both sides (the proxy never grows its own grammar).
  for (const fn of ['bldWallTypology', 'bldGlassTint', 'bldOpaqueSpec', 'bldRakingK', 'bldWindowDayAmb', 'bldMacroNight', 'bldDecorNight', 'bldRoofGlint', 'bldRoofSkySpec']) {
    assert.match(albedo, new RegExp(`\\b${fn}\\(`), `${fn} defined in building-albedo.js`);
    assert.match(near, new RegExp(`\\b${fn}\\(`), `building-mat.js calls ${fn}`);
    assert.match(sky, new RegExp(`\\b${fn}\\(`), `overview-skyline.js calls ${fn}`);
  }
  assert.doesNotMatch(near, /float _wallSheen = pow\(/, 'wall sheen lives in bldOpaqueSpec');
  assert.doesNotMatch(near, /vec3 cwTint = gt < 0\.22/, 'curtain-wall tints live in bldGlassTint');
  assert.doesNotMatch(sky, /_farGain = mix\(0\.82, 0\.58/, 'no far-only night window grammar');
  // One palette: no inline copy in the near shell, no JS re-derivation for the proxy.
  assert.doesNotMatch(near, /void styleOf\(/, 'styleOf lives only in building-albedo.js');
  for (const src of [sky, osm]) {
    assert.doesNotMatch(src, /Math\.sin\(x \* 127\.1\) \* 43758\.5453/, 'no JS sin-hash palette pick (GPU hash11 differs)');
    assert.doesNotMatch(src, /vertexColors: true/, 'the proxy carries identity, not a baked colour');
  }
  assert.doesNotMatch(osm, /_skyColTmp/);
  // Identity plumbing: seed float32 + style code, per tier from the prism the near shell emitted.
  assert.match(sky, /setAttribute\('aSkySeed'/);
  assert.match(sky, /setAttribute\('aSkySty'/);
  assert.match(osm, /skyTierRec\.set\(rings\[0\], \[style, this\.meta \? this\.meta\[2\] : -1, seed\]\)/);
  assert.match(osm, /Bk\.set\(k, recordSkyTiers\(/);
  // Desktop keeps every shell in the overview (small kampung houses used to vanish at the swap).
  assert.match(osm, /mobileLite \? 5\.8 : 0\)/);
  assert.match(osm, /mobileLite \? 56 : 0\)/);
});

// Opt in with a local Chrome executable (same harness as disaster-damage-webgl).
test('overview proxy matches the near shell colour for the same identity', {
  skip: !process.env.JAKSIM_DAMAGE_CHROME,
}, async t => {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ executablePath: process.env.JAKSIM_DAMAGE_CHROME });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 64, height: 64 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  await page.route('**/*', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/') return route.fulfill({ contentType: 'text/html', body:
      '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><canvas id="gl"></canvas>' });
    if (!/^\/(src|node_modules\/three\/(build|examples\/jsm))\/.*\.js$/.test(path)) return route.abort();
    return route.fulfill({ contentType: 'text/javascript', body: await readFile(new URL('..' + path, import.meta.url)) });
  });
  await page.goto('https://jaksim.invalid/?debugShader');
  const rows = await page.evaluate(async () => {
    const THREE = await import('three');
    const { initRenderer } = await import('/src/engine/renderer.js');
    const { initBuildingMat } = await import('/src/world/buildings/building-mat.js');
    const { SkyGB, SKY_FLAT, SKY_PITCH, createOverviewSkylineMaterial } = await import('/src/world/buildings/overview-skyline.js');
    const { createResourceRegistry } = await import('/src/core/resource-registry.js');
    const ctx = { $: s => document.querySelector(s), state: {}, GPU: {}, resources: createResourceRegistry(),
      SX0: -256, SZ0: -256, SX1: 256, SZ1: 256, SW: 512, SD: 512, getGroundY: () => 0,
      CFG: { dpr: 1, wind: [0, 0, 0], shadow: 1024 } };
    initRenderer(ctx);
    initBuildingMat(ctx);
    const { renderer, scene, U } = ctx;
    U.uZoom.value = 0.62; // the swap band
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(30, 60, 20);
    scene.add(sun, new THREE.AmbientLight(0xffffff, 0.6));
    const N = 32, target = new THREE.WebGLRenderTarget(N, N);
    const px = new Float32Array(N * N * 4), raw = new Uint8Array(N * N * 4);
    renderer.setRenderTarget(target);
    const near = ctx.buildingMat(), far = createOverviewSkylineMaterial(ctx);
    const S = 24, Y = 20;
    function shoot(mesh, cam) {
      scene.add(mesh); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); scene.remove(mesh);
      renderer.readRenderTargetPixels(target, 0, 0, N, N, raw);
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < raw.length; i += 4) if (raw[i + 3]) { r += raw[i]; g += raw[i + 1]; b += raw[i + 2]; n++; }
      mesh.geometry.dispose();
      return n ? [r / n, g / n, b / n] : null;
    }
    // Near shell quad with the attributes GB writes.
    function nearGeo(pos, nrm, uv, info, packed, yBase) {
      const g = new THREE.BufferGeometry(), n = pos.length / 3, f = (v, k) => new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => v).flat()), k);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('normal', f(nrm, 3)); g.setAttribute('aUvW', new THREE.BufferAttribute(new Float32Array(uv), 2));
      g.setAttribute('aTan', f([1, 0, 0], 3)); g.setAttribute('aInfo', f(info, 4)); g.setAttribute('aFloor', f([3.4], 1));
      g.setAttribute('aMeta', f([0, 0, packed, yBase], 4));
      return g;
    }
    const ring = [[-S, -S], [S, -S], [S, S], [-S, S]];
    const top = new THREE.OrthographicCamera(-S * 0.8, S * 0.8, S * 0.8, -S * 0.8, 1, 200);
    top.position.set(0, Y + 50, 0); top.up.set(0, 0, -1); top.lookAt(0, Y, 0);
        const out = [];
    const CONDS = { day: { uHour: 14, uNight: 0, uWet: 0, uRainOn: 0 }, night: { uHour: 21, uNight: 1, uWet: 0, uRainOn: 0 }, rain: { uHour: 14, uNight: 0, uWet: 1, uRainOn: 1 } };
    for (const [cond, uv] of Object.entries(CONDS)) {
    for (const k in uv) U[k].value = uv[k];
    const roofs = [[0, 3.1, 1], [0, 17.7, 1], [0, 29.4, 1], [0, 44.2, 1], [2, 12.3, 1], [4, 8.8, 1], [5, 21.0, 1]];
    for (const sty of [6.0, 6.1, 6.18, 6.26, 6.3, 6.4, 6.52, 6.6, 6.8]) for (const seed of [5.5, 19.25, 33.3, 47.9]) roofs.push([sty, seed, 2]);
    for (const [sty, seed, kind] of roofs) {
      const pos = [-S, Y, S, S, Y, S, S, Y, -S, -S, Y, S, S, Y, -S, -S, Y, -S];
      const uv = [-S, S, S, S, S, -S, -S, S, S, -S, -S, -S];
      const a = shoot(new THREE.Mesh(nearGeo(pos, [0, 1, 0], uv, [seed, sty, kind, Y], -1, 0), near), top);
      const sg = new SkyGB(); sg.owners.push(0, 1); sg.id(seed, sty);
      sg.addFlatCap([ring], Y, 0, 0, 0, kind === 2 ? SKY_PITCH : SKY_FLAT, 60, 0, Y);
      const b = shoot(new THREE.Mesh(sg.build(), far), top);
      out.push({ cond, surf: kind === 2 ? 'pitched' : 'flat', sty, seed, near: a, far: b });
    }
    // Walls: base palette and OSM colour; windows differ by design, so the mean is compared loosely.
    // [style, seed, OSM colour, height, far grammar]: realistic heights per typology.
    const walls = [[0, 4.4, -1, 20, 3], [0, 23.9, -1, 9, 0], [0, 31.2, -1, 48, 3], [6.08, 13.1, -1, 7, 0], [6.4, 27.5, -1, 4.2, 0], [7, 31.7, -1, 11, 1],
      [0, 9.9, 0xc8b69e, 14, 0], [3, 40.2, -1, 40, 3], [2, 15.5, -1, 60, 2], [5, 8.1, -1, 18, 5], [0, 36.6, -1, 30, 4]];
    for (const [sty, seed, hex, H, typ] of walls) {
      const pos = [-S, 0, S, S, 0, S, S, H, S, -S, 0, S, S, H, S, -S, H, S];
      const uv = [0, 0, 2 * S, 0, 2 * S, H, 0, 0, 2 * S, H, 0, H];
      const cam = new THREE.OrthographicCamera(-S * 0.8, S * 0.8, H * 0.9, H * 0.1, 1, 200);
      cam.position.set(0, 0, S + 60); cam.lookAt(0, 0, 0);
      const a = shoot(new THREE.Mesh(nearGeo(pos, [0, 0, 1], uv, [seed, sty, 0, H], hex, 0), near), cam);
      const sg = new SkyGB(); sg.owners.push(0, 1); sg.id(seed, sty);
      sg.addWalls([[S, S], [-S, S], [-S, -S], [S, -S]], 0, H, (hex >> 16) & 255, (hex >> 8) & 255, hex & 255, (hex >= 0 ? 1 : 0) | (typ << 3), 60, 0, Math.ceil(H));
      const b = shoot(new THREE.Mesh(sg.build(), far), cam);
      out.push({ cond, surf: 'wall', sty, seed, H, typ, near: a, far: b });
    }
    }
    return out;
  });
  assert.deepEqual(errors.filter(e => /error|ERROR/.test(e)), []);
  const lab = c => {
    const l = c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    const f = q => q > 0.008856 ? Math.cbrt(q) : 7.787 * q + 16 / 116;
    const X = f((0.4124 * l[0] + 0.3576 * l[1] + 0.1805 * l[2]) / 0.95047), Yv = f(0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]), Z = f((0.0193 * l[0] + 0.1192 * l[1] + 0.9505 * l[2]) / 1.08883);
    return [116 * Yv - 16, 500 * (X - Yv), 200 * (Yv - Z)];
  };
  const de = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const report = rows.map(r => ({ ...r, dE: r.near && r.far ? +de(r.near, r.far).toFixed(2) : null }));
  if (process.env.JAKSIM_LOD_REPORT) console.log(JSON.stringify(report.filter(r => r.surf === 'wall' || r.dE > 0.5).map(({ cond, surf, sty, seed, H, typ, near, far, dE }) => [cond, surf, sty, seed, H, typ, near && near.map(Math.round), far && far.map(Math.round), dE])));
  for (const r of report) {
    assert.ok(r.near && r.far, `${r.cond} ${r.surf} ${r.sty}/${r.seed} rendered`);
    // A wrong palette row is ΔE 15..40; a JND is ~2.3.
    // Night walls carry the staged lit-window cells: a small quad samples only a few of them, so its mean
    // wanders around the far-limit row average even when both sides run the same bldMacroNight.
    const lim = r.surf !== 'wall' ? 2.5 : (r.cond === 'night' ? 6.5 : 4);
    assert.ok(r.dE < lim, `${r.cond} ${r.surf} style ${r.sty} seed ${r.seed}: near ${r.near.map(Math.round)} vs proxy ${r.far.map(Math.round)} (ΔE ${r.dE})`);
  }
});
