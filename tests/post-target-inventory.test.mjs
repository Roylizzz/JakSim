import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { configureAoTargets } from '../src/post/pipeline.js';
import { measureTargets } from '../src/post/target-inventory.js';

function inventory(ctx) {
  const rows = [];
  const detail = measureTargets(ctx, {}, {}, {}, rows);
  assert.deepEqual(measureTargets(ctx, {}, {}, {}), detail);
  assert.equal(detail.rtCount, rows.length);
  assert.equal(detail.totalRtMB, +(rows.reduce((n, r) => n + r.bytes, 0) / 1048576).toFixed(2));
  return rows;
}

test('AO writes color only and samples scene depth throughout shrink and resize', () => {
  const gtao = new GTAOPass(new THREE.Scene(), new THREE.OrthographicCamera(), 756, 473);
  const depth = new THREE.DepthTexture(1512, 945);
  gtao.setGBuffer(depth);
  for (const mat of [gtao.gtaoMaterial, gtao.pdMaterial]) {
    assert.equal(mat.depthTest, false);
    assert.equal(mat.depthWrite, false);
    assert.equal(mat.uniforms.tDepth.value, depth);
  }
  for (const rt of [gtao.gtaoRenderTarget, gtao.pdRenderTarget]) {
    assert.equal(rt.depthBuffer, true);
    rt.texture.format = THREE.RedFormat;
    rt.texture.type = THREE.UnsignedByteType;
  }
  const baseline = inventory({ gtao });
  configureAoTargets(gtao);
  for (const [w, h] of [[756,473],[4,4],[177,297],[756,473]]) {
    gtao.setSize(w,h);
    const rows = inventory({ gtao });
    assert.deepEqual(rows.map(r => r.bytes), [w*h,w*h]);
    if (w === 756) assert.equal(baseline[0].bytes + baseline[1].bytes - 2*w*h, 2860704);
  }
});

test('count MSAA resolve once, both cloud histories and r180 SMAA targets', () => {
  const rt = new THREE.WebGLRenderTarget(512, 256, {samples: 2, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(512,256)});
  const make = () => new THREE.WebGLRenderTarget(128,128,{depthBuffer:false});
  for (const extension of [false,true]) {
    const ctx = {
      renderer: { capabilities: { maxSamples: 4 }, extensions: { has: name => extension && name === 'WEBGL_multisampled_render_to_texture' } },
      renderPass: { rt }, depthCopy: { rt: { texture: rt.depthTexture } },
      cloudOvlPass: { rtCloud: make(), rtCloudPrev: make(), rtCirrus: make(), rtCirrusPrev: make() },
      smaa: { _edgesRT: make(), _weightsRT: make() },
    };
    const rows = inventory(ctx);
    assert.equal(rows.length, 7);
    assert.equal(rows[0].bytes, 512*256*12*(extension ? 2 : 3));
    ctx.cloudOvlPass.rtCloudPrev = ctx.cloudOvlPass.rtCirrusPrev = null;
    assert.equal(inventory(ctx).length, 5);
  }
});
