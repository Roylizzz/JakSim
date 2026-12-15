import { FloatType, HalfFloatType, RedFormat } from 'three';

// Nominal attachment sizes for JakSim's 2D R8/RGBA targets, in bytes.
// Depth24 is budgeted as 4 bytes. Driver padding and tile memory are unknown.
export function measureTargets(ctx, city, dyn, sh, rows) {
  let bytes = 0, rtCount = 0;
  function add(name, rt) {
    if (!rt?.width || !rt.height) return;
    const { texture, width: w, height: h } = rt;
    const channels = texture.format === RedFormat ? 1 : 4;
    const bpp = channels * (texture.type === FloatType ? 4 : texture.type === HalfFloatType ? 2 : 1);
    const depthBpp = rt.depthBuffer || rt.depthTexture ? 4 : 0;
    const samp = rt.samples ? Math.min(rt.samples, ctx.renderer.capabilities.maxSamples) : 1;
    // Three r180 WebGLTextures.setupRenderTarget allocates both MS renderbuffers
    // and resolved textures unless WEBGL_multisampled_render_to_texture is active.
    const separate = rt.samples > 0 && !ctx.renderer.extensions.has('WEBGL_multisampled_render_to_texture');
    const size = Math.floor(w) * Math.floor(h) * (bpp + depthBpp) * (samp + Number(separate));
    bytes += size;
    rtCount++;
    if (rows) rows.push({ name, w, h, samp, bpp, depthBpp, separate, bytes: size, mb: +(size / 1048576).toFixed(2) });
  }
  const { composer, gtao, volPass: vol, taa, smaa, cloudOvlPass: cloud, bloom } = ctx;
  add('composer.rt1', composer?.renderTarget1);
  add('composer.rt2', composer?.renderTarget2);
  add('sceneRT', ctx.renderPass?.rt); // depthCopy aliases sceneRT.depthTexture
  add('weatherLUT', ctx.weatherLutPass?.rt);
  add('gtao.rt', gtao?.gtaoRenderTarget);
  add('gtao.pdRt', gtao?.pdRenderTarget);
  add('vol.rt', vol?.rt);
  add('vol.rtB', vol?.rtB);
  add('vol.rtF', vol?.rtF);
  add('vol.rtM', vol?.rtM);
  add('vol.hV0', vol?.hV?.[0]);
  add('vol.hV1', vol?.hV?.[1]);
  add('taa.h0', taa?.hist?.[0]);
  add('taa.h1', taa?.hist?.[1]);
  add('smaa.edges', smaa?._edgesRT);
  add('smaa.weights', smaa?._weightsRT);
  add('cloudOvl.rt', cloud?.rtCloud);
  add('cloudOvl.prev', cloud?.rtCloudPrev);
  add('cloudOvl.cir', cloud?.rtCirrus);
  add('cloudOvl.cirPrev', cloud?.rtCirrusPrev);
  for (let i = 0; i < bloom?.mips?.length; i++) add(rows ? `bloom.mip${i}` : null, bloom.mips[i]);
  add('bokeh.rt', ctx.BOKEH_PASS?.rt);
  add('bokeh.rtHalf', ctx.BOKEH_PASS?.rtHalf);
  add('bokeh.rtQtr', ctx.BOKEH_PASS?.rtQtr);
  add('CITYSH', city.rt);
  add('DYN', dyn.rt);
  add('sun.shadow', ctx.sun?.shadow?.map);
  add('SH.B', sh.B?.shadow?.map);
  return { rtCount, totalRtMB: +(bytes / 1048576).toFixed(2) };
}
