import { DataTexture, RedFormat, UnsignedByteType, NearestFilter, MeshDepthMaterial, RGBADepthPacking } from 'three';

// One byte per native rail interval. Colour and shadows read the same mask
// using route ribbon attributes; no XZ-only clipping between stacked tracks.
const WIDTH = 256;
export function createRailCutView(ctx, spanLength, count) {
  const height = Math.max(1, Math.ceil(count / WIDTH));
  const bytes = new Uint8Array(WIDTH * height);
  const texture = new DataTexture(bytes, WIDTH, height, RedFormat, UnsignedByteType);
  texture.magFilter = texture.minFilter = NearestFilter;
  texture.needsUpdate = true;
  const uniforms = {
    uRailCut: { value: texture }, uRailCutHeight: { value: height }, uRailCutActive: { value: 0 },
  };
  const dirty = () => {
    texture.needsUpdate = true;
    if (ctx.SH) ctx.SH.localCutDirty = ctx.SH.damageDirty = true;
  };
  const addShader = shader => {
    Object.assign(shader.uniforms, uniforms);
    const inRail = shader.vertexShader.includes('attribute vec2 aUvW;') ? '' : 'attribute vec2 aUvW; attribute vec2 aRoad2;';
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      '#include <common>\n' + inRail + '\nvarying vec2 vRailCut;');
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vRailCut = vec2(aRoad2.y, aUvW.x);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vRailCut;
      uniform sampler2D uRailCut;
      uniform float uRailCutHeight, uRailCutActive;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      if (uRailCutActive > 0.5) {
        float railSlot = floor(vRailCut.x + 0.5) + floor(vRailCut.y / ${spanLength.toFixed(1)});
        vec2 railUV = vec2((mod(railSlot, ${WIDTH.toFixed(1)}) + 0.5) / ${WIDTH.toFixed(1)},
          (floor(railSlot / ${WIDTH.toFixed(1)}) + 0.5) / uRailCutHeight);
        if (texture2D(uRailCut, railUV).r > 0.5) discard;
      }`);
  };
  function patch(mat) {
    if (!mat || typeof mat !== 'object') return;
    const prev = mat.onBeforeCompile, cache = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '';
    mat.onBeforeCompile = function (shader, ...args) {
      prev?.call(this, shader, ...args);
      addShader(shader);
    };
    mat.customProgramCacheKey = () => cache + '|railSpanCutV1';
    mat.needsUpdate = true;
  }
  function depth() {
    const mat = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
    ctx.patchRiseDepthMaterial?.(mat, 'railCut');
    patch(mat);
    return mat;
  }
  return {
    patch, depth,
    cut(slot) {
      if (!Number.isInteger(slot) || slot <= 0 || slot >= count || bytes[slot]) return;
      bytes[slot] = 255;
      uniforms.uRailCutActive.value = 1;
      dirty();
    },
    reset() {
      if (!uniforms.uRailCutActive.value) return;
      bytes.fill(0);
      uniforms.uRailCutActive.value = 0;
      dirty();
    },
  };
}
