import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function shCmpJS(zr, d, revZ) {
  return revZ ? (d <= zr ? 1 : 0) : (zr <= d ? 1 : 0);
}

/**
 * Mirrors GLSL `shBilinSlope` + `receiverPlaneDepthBias` on a flat coplanar plane
 * with shadow-space slope `dzduv = -(S / depthSpan) * cot(elev)` (sign flipped by revZ).
 */
function evalPlaneShadowRow({ S, mapSize, depthSpan, sunY, revZ, useSlopeBilin, occluderHeightM = 0 }) {
  const tex = S / mapSize;
  const sinE = clamp(sunY, 0.14, 0.999);
  const cotE = Math.min(4.2, Math.sqrt(Math.max(0, 1 - sinE * sinE)) / sinE);
  const biasMag = useSlopeBilin
    ? Math.min(0.0022, Math.max(0.000022, (tex * (0.24 + 0.34 * cotE)) / depthSpan))
    : Math.min(0.00034, Math.max(0.000018, (tex * 0.19) / depthSpan));
  const bias = (revZ ? 1 : -1) * biasMag;
  // Moving +1 UV in shadow Y moves +S meters along ay, shifting depth by -S*cotE meters on y=0 plane.
  // Under revZ (1=near, 0=far), closer to sun => larger z.
  const trueDzDuvY = (revZ ? 1 : -1) * ((S * cotE) / depthSpan);
  const rpSlopeY = useSlopeBilin ? clamp(trueDzDuvY, -16.0, 16.0) : clamp(trueDzDuvY, -0.08, 0.08);
  const maxSlopeTx = (Math.max(tex, 0.08) * 3.8) / Math.max(depthSpan, 400.0);
  const dzTxY = useSlopeBilin ? clamp(rpSlopeY / mapSize, -maxSlopeTx, maxSlopeTx) : 0;

  const zBase = 0.5;
  const planeZAtTexel = (j) => zBase + ((j + 0.5) / mapSize - 0.5) * trueDzDuvY;
  // Occluder at height H moves surface closer to sun by H * sinE meters along sun ray.
  const occDeltaZ = (revZ ? 1 : -1) * ((occluderHeightM * sinE) / depthSpan);

  let minLit = 1;
  let maxLit = 0;
  for (let step = 0; step < 64; step++) {
    const uvY = 0.5 + (step / 64) * (2 / mapSize);
    const scZ = zBase + (uvY - 0.5) * trueDzDuvY;
    const zr = scZ + bias;
    const pY = uvY * mapSize - 0.5;
    const j0 = Math.floor(pY);
    const fy = pY - j0;
    const d0 = planeZAtTexel(j0) + occDeltaZ;
    const d1 = planeZAtTexel(j0 + 1) + occDeltaZ;
    const z0 = zr - fy * dzTxY;
    const z1 = zr + (1 - fy) * dzTxY;
    const lit = (1 - fy) * shCmpJS(z0, d0, revZ) + fy * shCmpJS(z1, d1, revZ);
    minLit = Math.min(minLit, lit);
    maxLit = Math.max(maxLit, lit);
  }
  return { minLit, maxLit, swing: maxLit - minLit };
}

test('shBilinSlope + physical receiverPlaneDepthBias eliminates periodic texel-row sawtooth across all solar elevations and frustum sizes without Peter-Panning', () => {
  const renSrc = read('src/engine/renderer.js');
  assert.match(renSrc, /float shBilinSlope\(sampler2D smap, vec2 uv, vec2 mapSize, float zr, vec2 dzTx\)/);
  assert.match(renSrc, /return clamp\(dzduv, vec2\(-16\.0\), vec2\(16\.0\)\);/);
  assert.doesNotMatch(renSrc, /return clamp\(dzduv, vec2\(-0\.08\), vec2\(0\.08\)\);/);
  assert.match(renSrc, /float maxSlopeTx = \(max\(uShadowTexM, 0\.08\) \* 3\.8\) \/ max\(uShadowDepthSpan, 400\.0\);/);
  assert.doesNotMatch(renSrc, /zr \+ dzA \* rSign/);
  assert.doesNotMatch(renSrc, /zr \+ dzA2 \* rSign/);

  // Ensure GLSL_COMMON (which may be injected into vertex shaders) never calls fragment-only dFdx/dFdy
  const fragIdx = renSrc.indexOf('const GLSL_FRAG =');
  const commonSlice = renSrc.slice(renSrc.indexOf('float cityUnpack('), fragIdx);
  assert.doesNotMatch(commonSlice, /\bdFd[xy]\(/, 'GLSL_COMMON must remain 100% vertex-shader safe');

  // Verify broken old behavior WOULD oscillate on 08:00/16:30 flat planes (mutation proof)
  const legacy = evalPlaneShadowRow({ S: 7200, mapSize: 2048, depthSpan: 5720, sunY: 0.376, revZ: true, useSlopeBilin: false });
  assert.ok(legacy.swing > 0.5, `expected legacy uncompensated shBilin to oscillate heavily, got swing=${legacy.swing}`);

  // Verify fixed shBilinSlope achieves strictly zero self-shadowing oscillation across elevations, scales, and both REV_Z modes
  const cases = [
    { S: 512, depthSpan: 960 },
    { S: 1024, depthSpan: 1800 },
    { S: 2896, depthSpan: 3480 },
    { S: 4096, depthSpan: 5720 },
    { S: 7200, depthSpan: 5720 },
  ];
  for (const revZ of [true, false]) {
    for (const sunY of [0.20, 0.288, 0.376, 0.94]) {
      for (const { S, depthSpan } of cases) {
        const res = evalPlaneShadowRow({ S, mapSize: 2048, depthSpan, sunY, revZ, useSlopeBilin: true });
        assert.equal(res.minLit, 1, `self-shadow acne at S=${S}, sunY=${sunY}, revZ=${revZ}: minLit=${res.minLit}`);
        assert.equal(res.swing, 0, `periodic striping at S=${S}, sunY=${sunY}, revZ=${revZ}: swing=${res.swing}`);
      }
    }
  }

  // Contact shadow fidelity: at close-up S=512m (0.25m/texel, 08:00), a 0.85m low curb/car occluder must still cast a clean shadow (no Peter-Panning)
  const contact = evalPlaneShadowRow({ S: 512, mapSize: 2048, depthSpan: 960, sunY: 0.376, revZ: true, useSlopeBilin: true, occluderHeightM: 0.85 });
  assert.equal(contact.maxLit, 0, `expected crisp contact shadow for 0.85m occluder at S=512m, got maxLit=${contact.maxLit}`);
});

test('fitShadow never mutates SH.S/SH.SA ahead of deferPanShadow, steps down during zoom-in, and syncs uShadowNrmBias from baked SH.fit.S', () => {
  const shSrc = read('src/loop/shadows-wind-aq.js');
  const flSrc = read('src/loop/frame-loop.js');

  assert.match(shSrc, /let nextS = SH\.S \|\| _shQuant\(w \* 1\.20\);/);
  assert.match(shSrc, /const scaleCloseEnough = Boolean\(/);
  assert.match(shSrc, /S >= F0\.S \* 0\.72/);
  assert.match(shSrc, /S >= F0\.S \* 0\.48 && \(nowMs - \(SH\._lastPanBakeMs \|\| 0\)\) < 95/);
  assert.match(shSrc, /&& scaleCloseEnough/);
  // SH.S and SH.SA commit must live inside the atomic commit branch after deferPanShadow
  const commitIdx = shSrc.indexOf('if ((shChanged && !deferPanShadow) || !SH.sig)');
  assert.ok(commitIdx > 0);
  const commitSlice = shSrc.slice(commitIdx, commitIdx + 300);
  assert.match(commitSlice, /SH\.S = S;\s*\n\s*SH\.SA = S;/);

  // Elevation-coupled sun.shadow.bias & U.uCityBias
  assert.match(shSrc, /cotEC/);
  assert.match(shSrc, /U\.uCityBias\.value = \(texW \* \(0\.34 \+ 0\.95 \* cotEC\)\)/);
  assert.match(shSrc, /sun\.shadow\.bias = \(REV_Z \? 1 : -1\) \* Math\.min\(0\.0022,/);

  // frame-loop uShadowNrmBias must read baked SH.fit.S
  assert.match(flSrc, /U\.uShadowNrmBias\.value = Math\.min\(1\.65, Math\.max\(0\.14, \(\(SH\.fit \? SH\.fit\.S : SH\.SA\)/);

  // Behavioral check of zoom-in deferral rule: F0.S=7200 shrinking to S=1024 must NEVER defer even while panFast=true
  const shouldDefer = (F0S, S, elapsedMs) => (
    S <= F0S * 1.01
    && (S >= F0S * 0.72 || (S >= F0S * 0.48 && elapsedMs < 95))
  );
  assert.equal(shouldDefer(7200, 7200, 10), true, 'same-scale lateral pan inside F0 stays deferred');
  assert.equal(shouldDefer(7200, 5091, 10), true, 'single 1/2-octave shrink throttles briefly (<95ms)');
  assert.equal(shouldDefer(7200, 5091, 100), false, 'single 1/2-octave shrink rebakes once >=95ms elapsed');
  assert.equal(shouldDefer(7200, 2896, 10), false, '>2x zoom-in shrink rebakes immediately without lingering 7200m shadow map');
  assert.equal(shouldDefer(7200, 1024, 10), false, 'overview-to-closeup zoom-in rebakes immediately');
});

test('VolumetricPass full-stratum IGN, GTAOPass half-res depth snap & Ortho viewDir, and BokehPass/GRADE C1 handoff are locked', () => {
  const pip = read('src/post/pipeline.js');

  // VolumetricPass: no 0.5 motion collapse, full [0.02..0.98] coverage, texel-scaled sunMask lift
  assert.doesNotMatch(pip, /float sliceF = mix\(0\.5, 0\.22 \+ 0\.56 \* jOff/);
  assert.match(pip, /float jOff = mix\(fract\(jBase \+ uFrameJ\), jBase, uCamMoving\);/);
  assert.match(pip, /float sliceF = 0\.02 \+ 0\.96 \* jOff;/);
  assert.match(pip, /shadowVis\(W \+ sD \* max\(0\.65, uShadowTexM \* 0\.95\), ins\)/);
  assert.match(pip, /uShadowTexM: U\.uShadowTexM, uShadowDepthSpan: U\.uShadowDepthSpan/);

  // GTAO & PoissonDenoise: exact texel-center normal reconstruction & parallel Ortho viewDir
  assert.match(pip, /computeNormalFromDepth\(vec2 uv\) \{/);
  assert.match(pip, /ivec2 p = clamp\(ivec2\(uv \* size\), ivec2\(0\), ivec2\(size\) - ivec2\(1\)\); uv = \(vec2\(p\) \+ 0\.5\) \/ size;/);
  assert.match(pip, /#if PERSPECTIVE_CAMERA == 1[\s\S]*?vec3 viewDir = normalize\(-viewPos\.xyz\);[\s\S]*?#else[\s\S]*?vec3 viewDir = vec3\(0\.0, 0\.0, 1\.0\);/);

  // BokehPass & GRADE: half-res Nyquist floor, staggered outer ring, smooth C1 transition without 4.2px cliff
  assert.match(pip, /uHalfRes: this\.preMat\.uniforms\.uHalfRes/);
  assert.match(pip, /vec2 radPx = max\(rad \* px, halfPx \* \(0\.55 \* smoothstep\(0\.012, 0\.08, actCoc\)\)\);/);
  assert.match(pip, /float rOut = mod\(float\(i\), 2\.0\) < 0\.5 \? 0\.74 : 0\.96;/);
  assert.match(pip, /bool fullBokeh = uBokehOn > 0\.5 && \(cocPx >= 5\.6 \|\| fgFeather >= 0\.96\);/);
  assert.match(pip, /float bgMix = signedCoc > 0\.0 \? smoothstep\(1\.25, 5\.4, cocPx\) : 0\.0;/);
});
