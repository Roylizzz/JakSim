import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { BLD_ALBEDO_GLSL } from '../src/world/buildings/building-albedo.js';
import { SkyGB } from '../src/world/buildings/overview-skyline.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function bldBoxPulseJS(x, w, fw) {
  const f = Math.max(fw, 1e-4);
  const wc = Math.max(0, Math.min(1, w));
  const h = 0.5 * wc;
  const x0 = x - 0.5 * f;
  const x1 = x + 0.5 * f;
  const fract = (v) => v - Math.floor(v);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const i0 = Math.floor(x0) * wc + clamp(fract(x0) - (0.5 - h), 0, wc);
  const i1 = Math.floor(x1) * wc + clamp(fract(x1) - (0.5 - h), 0, wc);
  return clamp((i1 - i0) / f, 0, 1);
}

test('bldBoxPulse analytical filter is energy-conserving and strictly alias-free at integer/large footprints', () => {
  assert.match(BLD_ALBEDO_GLSL, /float\s+bldBoxPulse\s*\(/);
  assert.match(BLD_ALBEDO_GLSL, /void\s+bldMacroBands\s*\(/);
  assert.match(BLD_ALBEDO_GLSL, /void\s+bldMacroArtic\s*\(/);

  for (const w of [0.16, 0.28, 0.52, 0.78]) {
    for (const fw of [0.02, 0.15, 0.45, 1.0, 2.0, 3.7]) {
      let sum = 0;
      const N = 256;
      for (let i = 0; i < N; i++) {
        const v = bldBoxPulseJS(i / N + 0.137, w, fw);
        assert.ok(v >= -1e-9 && v <= 1 + 1e-9, `out of [0,1] range: ${v}`);
        sum += v;
      }
      const mean = sum / N;
      assert.ok(Math.abs(mean - w) < 1e-3, `energy conservation failed for w=${w}, fw=${fw}: mean=${mean}`);
    }
    // At fw = 1.0 or 2.0, phase oscillation must be identically zero (no subpixel crawling!)
    for (const fw of [1.0, 2.0]) {
      for (let i = 0; i < 32; i++) {
        const v = bldBoxPulseJS(i / 32, w, fw);
        assert.ok(Math.abs(v - w) < 1e-6, `phase crawl detected at fw=${fw}: got ${v}, expected ${w}`);
      }
    }
  }
});

test('SkyGB gable roofs emit gable end-walls with wall material identity and preserve eaves overhang', () => {
  const obb = {
    u0: -5, u1: 5, v0: -3, v1: 3,
    P: (u, v) => [u, v],
  };
  const sgb = new SkyGB();
  sgb.owners.push(0, 1);
  sgb.id(7.5, 6.0);
  const wallFlags = 1 | (0 << 3);
  sgb.addPitchedRoof(obb, 6.0, 2.4, 0, 0, 0, 90, 42, 9, true, 0.55, [180, 160, 140, wallFlags, 7.5, 0]);
  const geo = sgb.build();
  assert.ok(geo, 'SkyGB gable geometry must build');
  const pos = geo.getAttribute('position');
  const meta = geo.getAttribute('aSkyMeta');
  const sty = geo.getAttribute('aSkySty');

  // 2 sloped roof quads (4 tris = 12 verts) + 2 triangular gable end-walls (2 tris = 6 verts) = 18 verts
  assert.equal(pos.count, 18, 'gable roof must emit 18 vertices (4 roof tris + 2 gable wall tris)');

  let maxX = -Infinity;
  let gableWallVerts = 0;
  for (let i = 0; i < pos.count; i++) {
    maxX = Math.max(maxX, pos.getX(i));
    if (meta.array[i * 4] === wallFlags && sty.getX(i) === 0) gableWallVerts++;
  }
  assert.ok(maxX > 5.5, `eaves overhang must extend beyond u1=5.0, got maxX=${maxX}`);
  assert.equal(gableWallVerts, 6, 'gable end-wall triangles must inherit wall flags and wall style');
  geo.dispose();
});

test('Zoom-out overview proxy and near building shell share identical albedo, macro-articulation, dielectric metalness, and per-tier roof parity', () => {
  const skySrc = read('src/world/buildings/overview-skyline.js');
  const matSrc = read('src/world/buildings/building-mat.js');
  const osmSrc = read('src/world/buildings/osm-buildings.js');

  assert.match(skySrc, /bldBoxPulse\(/);
  assert.match(skySrc, /bldMacroBands\(/);
  assert.match(skySrc, /bldMacroArtic\(/);
  assert.match(matSrc, /bldBoxPulse\(/);
  assert.match(matSrc, /bldMacroBands\(/);
  assert.match(matSrc, /bldMacroArtic\(/);

  // Dielectric glass metalness must stay strictly < 0.25 so renderer.js maquette calibration matches near shell!
  assert.match(skySrc, /_winM\s*\*\s*\(0\.04\s*\+\s*_bWin\.w\s*\*\s*0\.06\)/);
  assert.doesNotMatch(skySrc, /_winM\s*\*\s*\(0\.12\s*\+/);

  // Per-tier roof & style tracking in osm-buildings.js
  assert.match(osmSrc, /skyTierByTop/);
  assert.match(osmSrc, /skyTierRoof/);
  assert.match(osmSrc, /skyTierParapet/);
  assert.match(osmSrc, /skyStripRoofs/);
  assert.match(osmSrc, /_simplifySkyRing\(tierRing,\s*0\.22\)/);
});

test('World-stable shadows use coarse 1/2-octave ladder, fixed depth-span ladder, unjittered raycast, and C1-continuous PCSS filter', () => {
  const shSrc = read('src/loop/shadows-wind-aq.js');
  const renSrc = read('src/engine/renderer.js');

  assert.match(shSrc, /Math\.ceil\(Math\.log2\(v \* 1\.12\) \* 2\) \/ 2/);
  assert.match(shSrc, /_SH_HZ_LADDER/);
  assert.match(shSrc, /_shQuantHalfZ/);
  assert.match(shSrc, /ctx\.JIT\?\.projClean/);
  assert.match(shSrc, /U\.uShadowTexM\.value\s*=\s*tex/);

  assert.match(renSrc, /uShadowTexM:\s*\{\s*value:\s*0\.5\s*\}/);
  assert.match(renSrc, /uniform float uShadowTexM;/);
  assert.match(renSrc, /float cW\s*=\s*0\.24\s*\*\s*pcssK;/);
  assert.match(renSrc, /float anisoVar\s*=\s*max\(dot\(dnx,\s*dnx\),\s*dot\(dny,\s*dny\)\);/);
});

test('CPU LOD culling stays strictly below GPU modFadeV zero-floor and TAAPass validates history depth-in-alpha with unjittered uJitterUv', () => {
  const psSrc = read('src/world/buildings/place-streamer.js');
  const flSrc = read('src/loop/frame-loop.js');
  const pipeSrc = read('src/post/pipeline.js');

  assert.match(psSrc, /ppmNow > 0\.42.*ppmNow > 0\.50/);
  assert.match(flSrc, /ppmNow > pMin \* 0\.78.*ppmNow > pMin \* 0\.83/);
  assert.match(flSrc, /ppmNow > d\.castZ \* 0\.80.*ppmNow > d\.castZ \* 0\.96/);

  assert.match(pipeSrc, /uJitterUv:\s*\{\s*value:\s*new THREE\.Vector2\(\)\s*\}/);
  assert.match(pipeSrc, /vec2 curUv\s*=\s*clamp\(vUv \+ uJitterUv/);
  assert.match(pipeSrc, /float depthDisocc\s*=\s*0\.0;/);
  assert.match(pipeSrc, /texture2D\(tHist,\s*pTexUv\)\.a/);
  assert.match(pipeSrc, /gl_FragColor\s*=\s*vec4\(invTm\(fromY\(mix\(h,\s*curTgt,\s*a\)\)\),\s*zStore\);/);

  assert.match(flSrc, /const needTaaDepth\s*=\s*!BENCH\.noDepth;/);
  assert.match(flSrc, /e\[8\]\s*-=\s*2 \* jx \/ jw;\s*e\[9\]\s*-=\s*2 \* jy \/ jh;/);
  assert.match(flSrc, /taa\.res\.uniforms\.uJitterUv\.value\.set\(jx \/ jw,\s*jy \/ jh\)/);
});
