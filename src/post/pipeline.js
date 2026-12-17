import * as THREE from 'three';
import { dustWakeGLSL } from './dust-wake.js';
import { meteorFieldGLSL } from './meteor-field.js';
import { METEOR_FIELDS } from '../disaster/meteor-field.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { cloudViewMask } from './cloud-view-mask.js';
import { bakeCloudNoise3D } from '../engine/noise3d.js';
import { SOLAR_HEAT_GLSL } from '../atmosphere/solar-heat.js';

export const idleRiftProjectorSlots = () => Array.from({ length: 4 }, () => new THREE.Vector4(0,0,0,0));
export const idleRiftProjectorMorph = () => Array.from({ length: 2 }, () => new THREE.Vector4(1,1,0,0));

export function configureAoTargets(gtao) {
  for (const rt of [gtao.gtaoRenderTarget, gtao.pdRenderTarget]) {
    // Both fullscreen materials sample sceneDepthTex and disable depth tests/writes.
    rt.depthBuffer = false;
    rt.texture.format = THREE.RedFormat;
    rt.texture.type = THREE.UnsignedByteType;
    rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
  }
}

export function initPostPipeline(ctx) {
  const {
    ATLAS_N, CDBG, CELESTIAL, CELL, CFG, CLOUDS, CLOUD_OVL_U, GLSL_COMMON, GPU, GREEN, JET_SPEC, LAMPS, MOBILE, MODB, PEDS, REV_Z, SX0, SX1, SZ0, SZ1, TMAT, TRAINS, TREES, U, VEH, aoCam, boltMesh, cloudMesh, cloudU, cloudVeilMesh, cloudVeilU, contrailMesh, flashBeam, grassU, hj, inView, leafAtlas, patch, rain, renderer, scene, trainAt
  } = ctx;
const RT_TYPE = (!CFG.mobileUltra && GPU.colorBufferHalfFloat) ? THREE.HalfFloatType : THREE.UnsignedByteType;
const _depthTexType = REV_Z ? THREE.FloatType : THREE.UnsignedIntType;
const sceneRT = new THREE.WebGLRenderTarget(innerWidth, innerHeight, {
  type: RT_TYPE,
  samples: CFG.msaa,
  /* Three.js r180 getInternalDepthFormat: DEPTH_COMPONENT32F for Reverse-Z desktop, universal WebGL2 DEPTH_COMPONENT24 on mobile! */
  depthTexture: new THREE.DepthTexture(innerWidth, innerHeight, _depthTexType)
});
sceneRT.depthTexture.minFilter = THREE.NearestFilter;
sceneRT.depthTexture.magFilter = THREE.NearestFilter;
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, {
  type: RT_TYPE, samples: 0, depthBuffer: false,
}));
composer.setPixelRatio(CFG.dpr); composer.setSize(innerWidth, innerHeight);
/* Zero-copy sceneRT & TAA history handoff guard: NEVER swap sceneRT or taa.hist[0..1] into writeBuffer (zero WebGL2 feedback loops!) */
const _origSwapBuffers = composer.swapBuffers.bind(composer);
composer.swapBuffers = function () {
  if (this.readBuffer === sceneRT || (typeof taa !== 'undefined' && taa?.hist && (this.readBuffer === taa.hist[0] || this.readBuffer === taa.hist[1]))) {
    const nextRead = this.writeBuffer;
    this.readBuffer = nextRead;
    this.writeBuffer = (nextRead === this.renderTarget1) ? this.renderTarget2 : this.renderTarget1;
    return;
  }
  _origSwapBuffers();
};
/* [WAVE 2 #1] DYNAMIC 128x128 RGBA8 WORLD WEATHER LUT (R=cloudShade on y=uClY, G=wetAt, B=rainAt*0.5, A=1)
   Replaces 12-cloud + 16-rain-cell per-fragment/per-vertex loops with ONE bilinear textureLod fetch across the entire city! */
class WeatherLUTPass extends Pass {
  constructor() {
    super();
    this.needsSwap = false;
    this.rt = new THREE.WebGLRenderTarget(128, 128, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
    });
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: {
        uMapXf: U.uMapXf,
        uCl: U.uCl, uClPtr: U.uClPtr, uClPtrRad: U.uClPtrRad,
        uRainCell: U.uRainCell, uRainOn: U.uRainOn, uWet: U.uWet, uOvercast: U.uOvercast, uWind: U.uWind,
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform vec4 uMapXf;
        uniform vec4 uCl[12]; uniform vec4 uClPtr; uniform float uClPtrRad;
        uniform vec4 uRainCell[8]; uniform float uRainOn, uWet, uOvercast; uniform vec3 uWind;
        varying vec2 vUv;
        float _rainA(vec2 xz){
          if (uRainOn < 0.005) return 0.0;
          float r = 0.0;
          for (int i = 0; i < 8; i++) {
            vec4 c = uRainCell[i];
            if (c.w <= 0.005) continue;
            float d = length(xz - c.xy) / max(c.z, 1.0);
            r = max(r, c.w * (1.0 - smoothstep(0.28, 1.12, d)));
          }
          return r;
        }
        float _anvilA(vec2 xz){
          if (uRainOn < 0.005) return 0.0;
          float o = 0.0;
          for (int i = 0; i < 8; i++) {
            vec4 c = uRainCell[i];
            if (c.w <= 0.005) continue;
            float d = length(xz - c.xy) / max(c.z * 1.68, 1.0);
            o = max(o, clamp(c.w, 0.0, 1.15) * (1.0 - smoothstep(0.22, 1.05, d)));
          }
          return clamp(o, 0.0, 1.0);
        }
        void main(){
          vec2 xz = uMapXf.xy + vUv * uMapXf.zw;
          float cs = 0.0;
          for (int i = 0; i < 12; i++) {
            vec4 c = uCl[i];
            if (c.w <= 0.001) continue;
            float d = length(xz - c.xy) / max(c.z, 1.0);
            cs = max(cs, c.w * (1.0 - smoothstep(0.16, 1.04, d)));
          }
          if (uClPtr.w > 0.02 && cs > 0.001) {
            float pr = max(uClPtrRad, 14.0);
            float hole = smoothstep(pr * 0.30, pr * 1.15, length(xz - uClPtr.xz));
            cs *= mix(1.0, hole, uClPtr.w * 0.85);
          }
          float rNow = _rainA(xz);
          float anvil = _anvilA(xz);
          /* ovLoc strictly tracks storm/rain canopy + global overcast (zero impact on dry fair-weather cumulus in Cerah!) */
          float ovLoc = clamp(max(anvil * 0.98, uOvercast * 0.92), 0.0, 1.0);
          float wet = 0.0;
          if (uRainOn >= 0.005 || uWet >= 0.005 || uOvercast >= 0.50) {
            vec2 wDir = normalize(uWind.xy + vec2(1e-4, 0.0));
            float rWake = _rainA(xz + wDir * 88.0) * 0.72;
            float ovDamp = smoothstep(0.52, 0.90, uOvercast) * 0.34;
            wet = clamp(max(max(max(rNow * 1.25, rWake), uWet * 0.12), ovDamp), 0.0, 1.0);
          }
          gl_FragColor = vec4(clamp(cs, 0.0, 1.0), wet, clamp(rNow * 0.5, 0.0, 1.0), ovLoc);
        }`
    });
    this.q = new FullScreenQuad(this.mat);
    this._lastT = -1e9;
  }
  setSize() {}
  render(renderer) {
    const now = performance.now();
    const minInterval = U.uClPtr.value.w >= 0.02 ? 50 : 125;
    if (U.uWeatherLUT.value && now - this._lastT < minInterval) return;
    this._lastT = now;
    const oldAC = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.rt);
    this.q.render(renderer);
    renderer.autoClear = oldAC;
    U.uWeatherLUT.value = this.rt.texture;
    U.uWeatherLUTOn.value = 1;
  }
}
const weatherLutPass = new WeatherLUTPass();
composer.addPass(weatherLutPass);
class SceneRenderPass extends Pass {
  constructor(sc, cm, rt) {
    super(); this.scene = sc; this.camera = cm; this.rt = rt; this.needsSwap = true;
    this.blitMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tCol: { value: null } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D tCol; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tCol, vUv); }'
    });
    this.blitQ = new FullScreenQuad(this.blitMat);
  }
  setSize(w, h) { this.rt.setSize(w, h); }
  render(renderer, writeBuffer) {
    const oldAutoClear = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setRenderTarget(this.rt);
    // WebGLRenderer clears both attachments via autoClear on render.
    renderer.render(this.scene, this.camera);
    this.lastCalls = renderer.info.render.calls;
    this.lastTris = renderer.info.render.triangles;
    renderer.autoClear = oldAutoClear;
    /* Zero-copy bypass (both msaa=0 and hardware msaa=2): when sceneRT.samples > 0, unbinding to null forces Three.js
       updateMultisampleRenderTarget() to hardware-resolve BOTH color & depthTexture in 1 blitFramebuffer!
       Only fall back to blitQ if a rainy CloudOverlayPass would draw directly into sceneRT while sampling its depth. */
    const gtaoWritesBuf = Boolean(gtao?.enabled && gtao.output !== GTAOPass.OUTPUT.Off);
    const hasSwapBeforeCloud = Boolean(sscsPass?.enabled || (volPass?.enabled && U.uVolOn.value >= 0.5) || taa?.enabled || SANE?.enabled);
    const cloudNeedsWritableBuf = Boolean(cloudOvlPass?.enabled && ((contrailMesh && contrailMesh.visible) || rain.visible || (boltMesh && boltMesh.visible) || (flashBeam && flashBeam.visible)));
    if (!this.renderToScreen && !gtaoWritesBuf && (hasSwapBeforeCloud || !cloudNeedsWritableBuf)) {
      if (this.rt.samples > 0) renderer.setRenderTarget(null);
      this.needsSwap = false;
      composer.readBuffer = this.rt;
      composer.writeBuffer = composer.renderTarget1;
      return;
    }
    this.needsSwap = true;
    this.blitMat.uniforms.tCol.value = this.rt.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.blitQ.render(renderer);
  }
}
const renderPass = new SceneRenderPass(scene, ctx.state.cam, sceneRT); composer.addPass(renderPass);
/* Three.js r180 hardware-resolves sceneRT.depthTexture during updateMultisampleRenderTarget() even when CFG.msaa > 0:
   read sceneRT.depthTexture directly (saves ~18 MB VRAM + 1 full-res Float32 copy pass every frame!). */
const depthCopy = { rt: { texture: sceneRT.depthTexture }, enabled: false, setSize() {} };
const sceneDepthTex = depthCopy.rt.texture;
let gtao = null, gtaoMatO = null, gtaoMatP = null;
if (CFG.ao && !CFG.fastMobile) {
  gtao = new GTAOPass(scene, aoCam, innerWidth, innerHeight);
  gtao.updateGtaoMaterial({ radius: 4.8, distanceExponent: 1.4, thickness: 4.4, scale: 1.35, samples: Math.max(4, CFG.gtaoSamples || 6), distanceFallOff: 1 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2.8, normalPhi: 4.0, radius: 5, rings: 2, samples: GPU.tier >= 3 ? 6 : 4 });
  gtao.blendIntensity = 0.26; gtao.enabled = CFG.ao; gtao.output = GTAOPass.OUTPUT.Off; gtao.needsSwap = false; composer.addPass(gtao); gtao.setGBuffer(sceneDepthTex);
}
/* FUSED PRE-TAA GTAO BILATERAL MULTIPLY + 3D VIEW-SPACE CONTACT SHADOWS + ARCHITECTURAL CAVITY
   (Zero ShaderPass / zero program compilation on fastMobile!) */
const sscsPass = CFG.fastMobile ? {
  enabled: false,
  uniforms: {
    uInvProj: { value: new THREE.Matrix4() },
    uSunView: { value: new THREE.Vector3(0.4, 0.7, 0.5) },
    uProj: { value: new THREE.Matrix4() },
    uCamWorld: { value: new THREE.Matrix4() },
    uAmt: { value: 1 },
    uFocus: { value: 0.5 },
    uBand: { value: CFG.tilt.band },
    uZoomG: U.uZoom,
    uMoonK: U.uMoonK,
    uSscsOn: { value: 0 },
    uGtaoInt: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  setSize() {},
} : new ShaderPass({
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null }, tGtao: { value: null },
    uRes: { value: new THREE.Vector2(innerWidth * CFG.dpr, innerHeight * CFG.dpr) },
    uGtaoHalfRes: { value: new THREE.Vector2(Math.max(1, Math.round(innerWidth * CFG.dpr * 0.5)), Math.max(1, Math.round(innerHeight * CFG.dpr * 0.5))) },
    uGtaoInt: { value: 0 }, uSscsOn: { value: 1 },
    uSunView: { value: new THREE.Vector3(0.4, 0.7, 0.5) },
    uProj: { value: new THREE.Matrix4() },
    uInvProj: { value: new THREE.Matrix4() },
    uCamWorld: { value: new THREE.Matrix4() },
    uWeatherLUT: U.uWeatherLUT, uWeatherLUTOn: U.uWeatherLUTOn, uMapXf: U.uMapXf, uOvercast: U.uOvercast,
    uNight: U.uNight, uMoonK: U.uMoonK, uWet: U.uWet, uCel: U.uCel, uFrameJ: U.uFrameJ, uRevZ: U.uRevZ,
    uZoomG: U.uZoom, uAmt: { value: 1 }, uFocus: { value: 0.5 }, uBand: { value: CFG.tilt.band }
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse, tDepth, tGtao, uWeatherLUT;
    uniform vec2 uRes, uGtaoHalfRes;
    uniform vec3 uSunView;
    uniform vec4 uMapXf;
    uniform mat4 uProj, uInvProj, uCamWorld;
    uniform float uNight, uMoonK, uWet, uOvercast, uWeatherLUTOn, uCel, uFrameJ, uRevZ, uZoomG, uAmt, uFocus, uBand, uGtaoInt, uSscsOn;
    varying vec2 vUv;
    vec3 viewPos(vec2 uv, float z){
      float nz = mix(z * 2.0 - 1.0, z, uRevZ);
      vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, nz, 1.0);
      return p.xyz / p.w;
    }
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      float z0 = texture2D(tDepth, vUv).r;
      if (uRevZ > 0.5 ? (z0 <= 0.00002) : (z0 > 0.9998)) { gl_FragColor = base; return; }
      float rW = 1.0 - uCel;
      bool doGtao = (uGtaoInt > 0.002 && rW > 0.01);
      float sunActive = 1.0 - smoothstep(0.08, 0.46, uMoonK);
      float sscsK = clamp(uSscsOn, 0.0, 1.0);
      float dayK = sscsK > 0.005 ? sscsK * (1.0 - smoothstep(0.45, 0.85, uNight)) * sunActive * (1.0 - max(uWet * 0.65, uOvercast * 0.82)) : 0.0;
      float cavZ = smoothstep(1.55, 2.55, uZoomG);
      /* Cavity is strictly close-up zoom-gated (NOT pointer-uFocus gated) -> zero white ridge outlines! */
      bool doCav = (sscsK > 0.005 && rW > 0.01 && cavZ > 0.005 && uAmt > 0.01);
      if (!doGtao && !doCav && dayK < 0.02) { gl_FragColor = base; return; }
      vec3 P0 = viewPos(vUv, z0);
      vec3 col = base.rgb;
      if (doGtao) {
        /* 4-tap depth-aware bilateral upsample of half-res R8 GTAO reusing P0 & uInvProj (zero extra passes!) */
        vec2 hr = max(uGtaoHalfRes, vec2(1.0));
        vec2 htx = 1.0 / hr;
        vec3 pX = viewPos(vUv + vec2(htx.x, 0.0), z0);
        float tol = max(1.2, abs(pX.x - P0.x) * 3.0);
        vec2 fpos = vUv * hr - 0.5;
        vec2 bUv = (floor(fpos) + 0.5) * htx;
        vec2 f = clamp(fract(fpos), 0.0, 1.0);
        vec2 u00 = clamp(bUv, vec2(0.001), vec2(0.999));
        vec2 u10 = clamp(bUv + vec2(htx.x, 0.0), vec2(0.001), vec2(0.999));
        vec2 u01 = clamp(bUv + vec2(0.0, htx.y), vec2(0.001), vec2(0.999));
        vec2 u11 = clamp(bUv + htx, vec2(0.001), vec2(0.999));
        float w00 = (1.0 - f.x) * (1.0 - f.y) * exp(-abs(viewPos(u00, texture2D(tDepth, u00).r).z - P0.z) / tol);
        float w10 = f.x * (1.0 - f.y) * exp(-abs(viewPos(u10, texture2D(tDepth, u10).r).z - P0.z) / tol);
        float w01 = (1.0 - f.x) * f.y * exp(-abs(viewPos(u01, texture2D(tDepth, u01).r).z - P0.z) / tol);
        float w11 = f.x * f.y * exp(-abs(viewPos(u11, texture2D(tDepth, u11).r).z - P0.z) / tol);
        float ws = w00 + w10 + w01 + w11;
        float ao = ws > 1e-4
          ? (texture2D(tGtao, u00).r * w00 + texture2D(tGtao, u10).r * w10 + texture2D(tGtao, u01).r * w01 + texture2D(tGtao, u11).r * w11) / ws
          : texture2D(tGtao, vUv).r;
        col *= mix(1.0, clamp(ao, 0.0, 1.0), uGtaoInt);
      }
      if (!doCav && dayK < 0.02) { gl_FragColor = vec4(col, base.a); return; }
      if (dayK >= 0.02 && uWeatherLUTOn > 0.5) {
        vec3 W0s = (uCamWorld * vec4(P0, 1.0)).xyz;
        vec2 wuv = (W0s.xz - uMapXf.xy) / uMapXf.zw;
        if (wuv.x >= 0.0 && wuv.x <= 1.0 && wuv.y >= 0.0 && wuv.y <= 1.0) {
          vec4 wlS = textureLod(uWeatherLUT, wuv, 0.0);
          dayK *= (1.0 - clamp(max(wlS.a * 0.94, wlS.b * 1.8), 0.0, 0.96));
        }
      }
      vec2 tx = 1.0 / max(uRes, vec2(1.0));
      vec2 uvR = clamp(vUv + vec2(tx.x, 0.0), vec2(0.001), vec2(0.999));
      vec2 uvL = clamp(vUv - vec2(tx.x, 0.0), vec2(0.001), vec2(0.999));
      vec2 uvU = clamp(vUv + vec2(0.0, tx.y), vec2(0.001), vec2(0.999));
      vec2 uvD = clamp(vUv - vec2(0.0, tx.y), vec2(0.001), vec2(0.999));
      float zR = texture2D(tDepth, uvR).r;
      float zL = texture2D(tDepth, uvL).r;
      float zU = texture2D(tDepth, uvU).r;
      float zD = texture2D(tDepth, uvD).r;
      vec3 Pr = viewPos(uvR, zR), Pl = viewPos(uvL, zL), Pu = viewPos(uvU, zU), Pd = viewPos(uvD, zD);
      vec3 dPx = abs(zR - z0) < abs(z0 - zL) ? (Pr - P0) : (P0 - Pl);
      vec3 dPy = abs(zU - z0) < abs(z0 - zD) ? (Pu - P0) : (P0 - Pd);
      vec3 cN = cross(dPx, dPy);
      if (dot(cN, cN) < 1e-10) { gl_FragColor = vec4(col, base.a); return; }
      vec3 N = normalize(cN);
      if (N.z < 0.0) N = -N;
      float pxM = max(length(dPx), length(dPy));
      if (doCav) {
        /* Pre-TAA Architectural Cavity reusing P0/Pr/Pl/Pu/Pd/N (zero extra depth taps, temporally stabilized by TAA!) */
        float pxMC = max(pxM, 1e-3);
        float lapN = (dot(N, Pr - P0) + dot(N, Pl - P0) + dot(N, Pu - P0) + dot(N, Pd - P0)) / pxMC;
        float maxDz = max(max(abs(Pr.z - P0.z), abs(Pl.z - P0.z)), max(abs(Pu.z - P0.z), abs(Pd.z - P0.z)));
        float minDz = min(min(abs(Pr.z - P0.z), abs(Pl.z - P0.z)), min(abs(Pu.z - P0.z), abs(Pd.z - P0.z)));
        float silK = 1.0 - smoothstep(mix(1.7, 2.5, cavZ), mix(4.2, 6.0, cavZ), maxDz / max(minDz + pxMC * 0.35, 1e-3));
        float cvx = clamp(-lapN * 0.9, 0.0, 1.0) * silK, ccv = clamp(lapN * 0.9, 0.0, 1.0) * silK;
        float dayG = (1.0 - smoothstep(0.35, 0.85, uNight)) * sunActive;
        float sunF = mix(0.35, 1.0, clamp(dot(N, uSunView), 0.0, 1.0)) * dayG + 0.30 * (1.0 - dayG);
        float cavPx = 1.0 - smoothstep(0.18, 0.46, pxM);
        /* Restrained architectural crease depth only (no bright white convex outline halos!) */
        col *= 1.0 + (0.025 * cvx * sunF - 0.055 * ccv) * cavZ * cavPx * rW * uAmt * sscsK;
      }
      /* 6-step tight exponential contact shadow march (crisp grounding on plinths, curbs, canopies, cars & trees; zero double-darkening!) */
      if (dayK >= 0.02 && pxM < 1.15) {
        float facing = smoothstep(0.14, 0.42, dot(N, uSunView));
        float nearK = 1.0 - smoothstep(0.28, 1.15, pxM);
        float litProxy = smoothstep(0.06, 0.28, dot(col, vec3(0.2126, 0.7152, 0.0722)));
        if (facing > 0.01 && nearK > 0.01 && litProxy > 0.02) {
          float stepM = clamp(pxM * 1.18, 0.12, 1.45);
          float minBias = max(0.16, pxM * 0.92);
          float thick = max(3.4, stepM * 5.2);
          vec3 Pstart = P0 + N * (minBias * 0.80);
          /* Static screen-space Interleaved Gradient Noise -> zero buzz/flicker when camera is still! */
          float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float occ = 0.0;
          for (int i = 1; i <= 6; i++) {
            float fi = float(i) - 0.5 + j;
            float distM = stepM * (0.65 * fi + 0.16 * fi * fi);
            vec3 Pray = Pstart + uSunView * distM;
            vec4 clip = uProj * vec4(Pray, 1.0);
            vec2 su = (clip.xy / clip.w) * 0.5 + 0.5;
            if (su.x < 0.002 || su.x > 0.998 || su.y < 0.002 || su.y > 0.998) break;
            float zS = texture2D(tDepth, su).r;
            if (uRevZ > 0.5 ? (zS <= 0.00002) : (zS > 0.9998)) continue;
            vec3 Ps = viewPos(su, zS);
            float diff = Ps.z - Pray.z;
            float hit = smoothstep(minBias, minBias * 2.4, diff) * (1.0 - smoothstep(thick * 0.28, thick, diff));
            occ = max(occ, hit * (1.0 - fi / 7.2));
          }
          vec3 shTint = mix(vec3(0.76, 0.82, 0.90), vec3(0.56, 0.52, 0.70), uCel);
          float str = mix(0.22, 0.28, uCel) * dayK * facing * nearK * litProxy;
          col *= mix(vec3(1.0), shTint, occ * str);
        }
      }
      gl_FragColor = vec4(col, base.a);
    }
  `
});
if (!CFG.fastMobile) {
  sscsPass.material.depthTest = sscsPass.material.depthWrite = false;
  sscsPass.uniforms.tDepth.value = sceneDepthTex;
  Object.assign(sscsPass.uniforms, { uNight: U.uNight, uMoonK: U.uMoonK, uWet: U.uWet, uOvercast: U.uOvercast, uWeatherLUT: U.uWeatherLUT, uWeatherLUTOn: U.uWeatherLUTOn, uMapXf: U.uMapXf, uCel: U.uCel, uFrameJ: U.uFrameJ, uRevZ: U.uRevZ, uZoomG: U.uZoom });
  sscsPass.enabled = true;
  composer.addPass(sscsPass);
}
/* WHOLE-CITY HEIGHTFIELD CREPUSCULAR SHAFTS (Realism Engine 3.0 — Nol Kotak Frustum, Nol Clip Abu-abu, 0.00 ms di Siang Hari!):
   - Raymarch 12-tap IGN eksponensial melawan uHeightTex (seluruh slab 2.37x3.97 km: menara, kampung, Monas, viaduk, & tajuk pohon!)
   - Beer-Lambert single scattering sejati + normalized Mie phase + luminance-preserving soft tone compression (hue emas murni, nol abu-abu!).
   - Sky pixels di Ortho memotong bidang y=0 (TIDAK lagi raymarch di -2.530 m bawah tanah!). */
/* kedalaman LINEAR (meter dari kamera) untuk penolakan tepi god rays: x=near, y=far, z=ortho(1)/persp(0); toleransi x=meter, y=relatif */
const VOL_NF = { value: new THREE.Vector3(1, 8000, 1) }, VOL_TOL = { value: new THREE.Vector2(2, 0) }, VOL_ZREF = 1.0; /* [Z1] zoom referensi tampilan god rays */
const VOL_LINZ = `uniform vec3 uNF; uniform vec2 uTol; uniform float uRevZ;
        float linZ(float z){ float zs = mix(z, 1.0 - z, uRevZ); return uNF.z > 0.5 ? uNF.x + zs * (uNF.y - uNF.x) : uNF.x * uNF.y / max(uNF.y - zs * (uNF.y - uNF.x), 1e-3); }
        float depthTol(float zc){ return max(uTol.x, zc * uTol.y); }`;
/* [Z2] fungsi peta bayangan kota untuk shader post-process (bilinear PCF 1:1 selaras dengan surface cityVis di renderer.js!) */
const CITY_GLSL = `uniform sampler2D uCityShTex; uniform mat4 uCityShMat; uniform float uCityOn, uCityBias, uCityTexel, uCityTexW, uRevZ;
        float cityUnpack(vec4 v){ return dot(v, vec4(0.99609375, 0.003890991, 1.5199184e-5, 5.9604645e-8)); }
        float shCmpV(float zr, float d){ return uRevZ > 0.5 ? step(d, zr) : step(zr, d); }
        float shBilinV(sampler2D smap, vec2 uv, vec2 mapSize, float zr){
          vec2 tx = vec2(1.0) / mapSize;
          vec2 p = uv * mapSize - 0.5;
          vec2 f = fract(p);
          vec2 b = (floor(p) + 0.5) * tx;
          vec2 hi = vec2(1.0) - tx;
          float s00 = shCmpV(zr, cityUnpack(textureLod(smap, clamp(b, tx, hi), 0.0)));
          float s10 = shCmpV(zr, cityUnpack(textureLod(smap, clamp(b + vec2(tx.x, 0.0), tx, hi), 0.0)));
          float s01 = shCmpV(zr, cityUnpack(textureLod(smap, clamp(b + vec2(0.0, tx.y), tx, hi), 0.0)));
          float s11 = shCmpV(zr, cityUnpack(textureLod(smap, clamp(b + tx, tx, hi), 0.0)));
          return mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);
        }
        bool isSkyV(float z){ return uRevZ > 0.5 ? (z <= 0.00004) : (z > 0.9992); }
        float cityVis(vec3 wp){
          if (uCityOn < 0.5) return -1.0;
          vec4 sc = uCityShMat * vec4(wp, 1.0);
          if (sc.x < 0.002 || sc.x > 0.998 || sc.y < 0.002 || sc.y > 0.998 || (uRevZ > 0.5 ? (sc.z < 0.001) : (sc.z > 0.999))) return -1.0;
          sc.z = uRevZ > 0.5 ? min(sc.z, 0.9995) : max(sc.z, 0.0005);
          vec2 mSz = vec2(1.0 / max(uCityTexel, 1e-5));
          float zr = uRevZ > 0.5 ? (sc.z + uCityBias) : (sc.z - uCityBias);
          return shBilinV(uCityShTex, sc.xy, mSz, zr);
        }
        uniform sampler2D uDynShTex; uniform mat4 uDynShMat; uniform float uDynOn, uDynTexel, uDynTexW, uDynBias;
        float dynVisV(vec3 wp, vec3 sd){
          if (uDynOn < 0.5) return 1.0;
          vec4 sc = uDynShMat * vec4(wp + sd * uDynTexW * 1.5, 1.0);
          if (sc.x < 0.001 || sc.x > 0.999 || sc.y < 0.001 || sc.y > 0.999 || (uRevZ > 0.5 ? (sc.z < 0.001) : (sc.z > 0.999))) return 1.0;
          sc.z = uRevZ > 0.5 ? min(sc.z, 0.9995) : max(sc.z, 0.0005);
          float zr = uRevZ > 0.5 ? (sc.z + uDynBias) : (sc.z - uDynBias);
          return shCmpV(zr, cityUnpack(textureLod(uDynShTex, sc.xy, 0.0)));
        }`;
class VolumetricPass extends Pass {
  constructor() {
    super(); this.needsSwap = true;
    /* Lazy RT allocation: 0 GPU RTs allocated while uVolOn < 0.5;
       allocated on demand at first volumetric frame and disposed after 60 idle frames.
       Pure world-space raymarch pipeline: zero screen-space fan (rtF/qFan) and zero screen-space directional blur (qBlur). */
    this.rt = null;
    this.rtB = null;
    this.rtF = null;
    this.rtM = null;
    this.hV = [null, null];
    this._idleFrames = 0;
    this._allocW = 0; this._allocH = 0;
    this._targetW = 4; this._targetH = 4;
    this._savedProj = new THREE.Matrix4();
    this._savedInvProj = new THREE.Matrix4();
    this._rayRenderCount = 0;
    this.rayMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tDepth: { value: depthCopy.rt.texture },
        uHeightTex: U.uHeightTex, uMapXf: U.uMapXf,
        uVolCol: U.uVolCol, uVolDir: U.uVolDir, uSunDir: U.uSunDir, uNight: U.uNight, uVolOn: U.uVolOn, uCel: U.uCel, uRevZ: U.uRevZ,
        uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() }, uIsOrtho: { value: 1 },
        uVolN: { value: 16 }, uMist: { value: 0 }, uMistOff: { value: new THREE.Vector2() }, uFrameJ: U.uFrameJ, uCamMoving: { value: 0 }, uLowSunK: { value: 0 },
        uShadowTex: U.uShadowTex, uShadowMat: U.uShadowMat, uShadowBias: U.uShadowBias || (U.uShadowBias = { value: -0.0004 }), uShadowTexM: U.uShadowTexM, uShadowDepthSpan: U.uShadowDepthSpan,
        uSmogTex: U.uSmogTex, uSmogP: U.uSmogP, uSmog: U.uSmog,
        uCl: U.uCl, uClY: U.uClY, uClSun: U.uClSun, uClPtr: U.uClPtr, uClPtrRad: U.uClPtrRad, uRayLen: { value: 640 }, uVEye: { value: new THREE.Vector3(0, 2000, 0) }, uStir: { value: new THREE.Vector3() }, uHRange: { value: 1600 }, uClHaze: { value: 0 }, uCityShTex: U.uCityShTex, uCityShMat: U.uCityShMat, uCityOn: U.uCityOn, uCityBias: U.uCityBias, uCityTexel: U.uCityTexel, uCityTexW: U.uCityTexW, uDynShTex: U.uDynShTex, uDynShMat: U.uDynShMat, uDynOn: U.uDynOn, uDynTexel: U.uDynTexel, uDynTexW: U.uDynTexW, uDynBias: U.uDynBias, uShadowTexel: U.uShadowTexel, uSurfTex: U.uSurfTex, uGreenTex: U.uGreenTex, uLampTex: U.uLampTex, uWet: U.uWet, uTime: U.uTime, uSemK: { value: 0 },
        uWeatherLUT: U.uWeatherLUT, uWeatherLUTOn: U.uWeatherLUTOn, uOvercast: U.uOvercast, uRainVol: { value: 0 }, uStormK: cloudU.uStormK, uFlash: U.uFlash, uFlashPos: U.uFlashPos, uFlashCol: cloudU.uFlashCol,
        uImpFlash: { value: new THREE.Vector4(0, 0, 0, 1) }, uImpFlashK: { value: 0 }
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tDepth, uHeightTex, uWeatherLUT;
        uniform vec4 uMapXf;
        uniform mat4 uInvProj, uCamWorld;
        uniform vec3 uVolCol, uVolDir, uSunDir, uCamPos, uFlashPos, uFlashCol;
        uniform vec4 uImpFlash;
        uniform float uNight, uVolOn, uCel, uIsOrtho, uVolN, uMist, uFrameJ, uCamMoving, uLowSunK, uWeatherLUTOn, uOvercast, uRainVol, uStormK, uFlash, uImpFlashK;
        uniform vec2 uMistOff;
        uniform sampler2D uShadowTex; uniform mat4 uShadowMat; uniform float uShadowBias, uShadowTexM, uShadowDepthSpan;
        uniform sampler2D uSmogTex; uniform vec4 uSmogP; uniform float uSmog;
        uniform vec4 uCl[12]; uniform float uClY, uRayLen, uClPtrRad; uniform vec3 uClSun; uniform vec4 uClPtr; uniform vec3 uVEye, uStir; uniform float uHRange, uClHaze; uniform float uShadowTexel, uTime, uSemK, uWet; uniform sampler2D uSurfTex, uGreenTex, uLampTex;
        ${CITY_GLSL}
        varying vec2 vUv;
        float shUnpack(vec4 v){ return dot(v, vec4(0.99609375, 0.003890991, 1.5199184e-5, 5.9604645e-8)); }
        float volIGN(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        float vh2(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float vnz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(vh2(i), vh2(i + vec2(1.0, 0.0)), f.x), mix(vh2(i + vec2(0.0, 1.0)), vh2(i + vec2(1.0, 1.0)), f.x), f.y); }
        /* 1:1 aligned Cascade 0 volumetric shadow visibility (matches renderer.js 0.02..0.16 crossfade border & bilinear PCF) */
        float shadowVis(vec3 sp, out float inside){
          vec4 sc = uShadowMat * vec4(sp, 1.0); sc.xyz /= max(sc.w, 1e-4);
          inside = smoothstep(0.02, 0.16, sc.x) * (1.0 - smoothstep(0.84, 0.98, sc.x))
                 * smoothstep(0.02, 0.16, sc.y) * (1.0 - smoothstep(0.84, 0.98, sc.y))
                 * smoothstep(0.0, 0.05, sc.z) * (1.0 - smoothstep(0.95, 1.0, sc.z));
          if (inside <= 0.001) return 1.0;
          sc.z = uRevZ > 0.5 ? min(sc.z, 0.9995) : max(sc.z, 0.0005);
          float sinEV = max(normalize(uSunDir).y, 0.14);
          float cotEV = min(4.2, sqrt(max(0.0, 1.0 - sinEV * sinEV)) / sinEV);
          float bAbs = max(abs(uShadowBias), (max(uShadowTexM, 0.25) * (0.32 + 0.55 * cotEV)) / max(uShadowDepthSpan, 400.0));
          float zr = uRevZ > 0.5 ? (sc.z + bAbs) : (sc.z - bAbs);
          vec2 mSz = vec2(1.0 / max(uShadowTexel, 1e-5));
          return shBilinV(uShadowTex, sc.xy, mSz, zr);
        }
        /* World-space cloud shadow aligned 1:1 with uWeatherLUT.r (includes cursor carve + organic wind-advected cumulus rim breakups) */
        float cloudS(vec3 sp){
          vec2 q = sp.xz + uClSun.xz * ((uClY - sp.y) / max(uClSun.y, 0.22));
          float s = 0.0;
          if (uWeatherLUTOn > 0.5) {
            vec2 quv = (q - uMapXf.xy) / uMapXf.zw;
            if (quv.x >= 0.0 && quv.x <= 1.0 && quv.y >= 0.0 && quv.y <= 1.0) {
              s = textureLod(uWeatherLUT, quv, 0.0).r;
            }
          } else {
            for (int i = 0; i < 12; i++) { vec4 c = uCl[i]; if (c.w <= 0.001) continue; float d = length(q - c.xy) / max(c.z, 1.0); s = max(s, c.w * (1.0 - smoothstep(0.18, 1.02, d))); }
            if (uClPtr.w > 0.02 && s > 0.001) {
              float pr = max(uClPtrRad, 14.0);
              s *= mix(1.0, smoothstep(pr * 0.30, pr * 1.15, length(q - uClPtr.xz)), uClPtr.w * 0.88);
            }
          }
          if (s > 0.015 && s < 0.96) {
            float rim = vnz(q * 0.0045 - uMistOff * 0.95);
            s = clamp(s + (rim - 0.50) * 0.24 * s * (1.0 - s) * 4.0, 0.0, 1.0);
          }
          return s;
        }
        float cloudVis(vec3 sp){
          return 1.0 - clamp(cloudS(sp) * 0.72, 0.0, 0.86);
        }
        vec3 worldFromDepth(vec2 uv, float z){
          float nz = mix(z * 2.0 - 1.0, z, uRevZ);
          vec4 ndc = vec4(uv * 2.0 - 1.0, nz, 1.0);
          vec4 vp = uInvProj * ndc; vp /= vp.w;
          return (uCamWorld * vp).xyz;
        }
        /* 8-tap world heightfield sun visibility for far skylines beyond Cascade 0 & City shadow map */
        float volSunVis(vec3 sp, vec3 sDir){
          float sy = max(sDir.y, 0.09);
          vec2 hDir = sDir.xz / sy;
          float hLen = length(hDir);
          if (hLen < 1e-4) return 1.0;
          vec2 stepDir = hDir / hLen;
          float maxD = min(360.0 / sy, uHRange);
          float occ = 0.0;
          for (int k = 0; k < 8; k++) {
            float f = k == 0 ? 0.03 : (k == 1 ? 0.07 : (k == 2 ? 0.13 : (k == 3 ? 0.21 : (k == 4 ? 0.32 : (k == 5 ? 0.47 : (k == 6 ? 0.66 : 0.90))))));
            float d = maxD * f;
            vec2 p = sp.xz + stepDir * d;
            vec2 uv = (p - uMapXf.xy) / uMapXf.zw;
            if (uv.x < 0.002 || uv.x > 0.998 || uv.y < 0.002 || uv.y > 0.998) break;
            vec4 hs = textureLod(uHeightTex, uv, 0.0);
            float topH = max(k >= 5 ? hs.a : hs.r, hs.g * 0.92);
            float diff = topH - (sp.y + d * sy);
            if (diff > 0.0) {
              float pen = max(3.5, d * 0.052);
              occ = max(occ, smoothstep(0.0, pen, diff));
              if (occ > 0.96) break;
            }
          }
          return 1.0 - occ;
        }
        /* 1:1 aligned with renderer.js heightShadow offset (0.14 * uCityTexW) -> zero god-ray offset against building shadows */
        float farVis(vec3 sp, vec3 sDir){ float c = cityVis(sp + sDir * uCityTexW * 0.14); return c >= 0.0 ? c : volSunVis(sp, sDir); }
        void main(){
          if (uVolOn < 0.5) { gl_FragColor = vec4(0.0); return; }
          float z0 = texture2D(tDepth, vUv).r;
          if (isSkyV(z0)) {
            /* Strict diorama clip identical across Ortho & Perspective */
            gl_FragColor = vec4(0.0); return;
          }
          vec3 W0 = worldFromDepth(vUv, z0);
          vec3 toCam = uIsOrtho > 0.5 ? normalize(-uVolDir) : normalize(uCamPos - W0);
          if (W0.y < -4.0) W0.y = 0.0;
          vec2 uvStart = (W0.xz - uMapXf.xy) / uMapXf.zw;
          if (uvStart.x < -0.25 || uvStart.x > 1.25 || uvStart.y < -0.25 || uvStart.y > 1.25) { gl_FragColor = vec4(0.0); return; }
          /* World-space altitude-slice raymarch:
             Samples fixed world altitude planes y_k (NEVER surface-anchored W0.y + fi and ZERO screen-space pixel jitter while moving!).
             When panning, orbiting, zooming, or switching Ortho<->Persp, every world point in a sunbeam stays 100% locked in 3D space ->
             zero boiling, zero swimming, zero flicker! */
          float topY = clamp(uClHaze > 0.01 ? (uClY + 8.0) : 250.0, 240.0, 445.0);
          float sinV = max(toCam.y, 0.18);
          float camDist = uIsOrtho > 0.5 ? 520.0 : min(520.0, length(uCamPos - W0));
          float yMax = min(topY, W0.y + camDist * sinV);
          if (yMax <= W0.y + 1.5) { gl_FragColor = vec4(0.0); return; }
          vec3 sDir = normalize(uSunDir);
          /* Full-stratum [0.02..0.98] IGN coverage kills 14-slice altitude contour banding both at rest and during pan/zoom:
             static spatial IGN while moving avoids temporal buzz while 2-pass 7-tap bilateral denoise integrates smoothly! */
          float jBase = volIGN(gl_FragCoord.xy);
          float jOff = mix(fract(jBase + uFrameJ), jBase, uCamMoving);
          float sliceF = 0.02 + 0.96 * jOff;
          float lowSunStepBoost = (1.0 - smoothstep(0.12, 0.45, sDir.y)) * 3.0;
          float nSteps = clamp(uVolN + lowSunStepBoost, 10.0, 20.0);
          float scatter = 0.0, tau = 0.0, shSum = 0.0, clGapSum = 0.0, wTot = 0.0, ambS = 0.0, cityGlow = 0.0, rainS = 0.0, flashS = 0.0, impFlashS = 0.0;
          for (int i = 0; i < 20; i++) {
            float fiIdx = float(i);
            if (fiIdx >= nSteps) break;
            float u0 = fiIdx / nSteps;
            float u1 = (fiIdx + 1.0) / nSteps;
            float y0 = topY * (0.24 * u0 + 0.76 * u0 * u0);
            float y1 = topY * (0.24 * u1 + 0.76 * u1 * u1);
            if (y1 <= W0.y) continue;
            if (y0 >= yMax) break;
            float ya = max(y0, W0.y);
            float yb = min(y1, yMax);
            float ym = mix(ya, yb, sliceF);
            float fi = (ym - W0.y) / sinV;
            float dStep = max(0.5, (yb - ya) / sinV);
            vec3 sp = W0 + toCam * fi;
            vec2 suv = (sp.xz - uMapXf.xy) / uMapXf.zw;
            float slabM = smoothstep(-0.004, 0.015, suv.x) * (1.0 - smoothstep(0.985, 1.004, suv.x)) * smoothstep(-0.004, 0.015, suv.y) * (1.0 - smoothstep(0.985, 1.004, suv.y));
            if (slabM < 0.01) continue;
            vec2 suvC = clamp(suv, vec2(0.001), vec2(0.999));
            vec4 wLut = (uRainVol > 0.01 && uWeatherLUTOn > 0.5) ? textureLod(uWeatherLUT, suvC, 0.0) : vec4(0.0, uWet, 0.0, uOvercast);
            float rCell = clamp(wLut.b * 2.0, 0.0, 1.35);
            float ovCell = clamp(max(wLut.a, uOvercast * 0.85), 0.0, 1.0);
            /* Pure world-space atmospheric density driven strictly by wind advection & slow thermal convection (ZERO camera-motion coupling!) */
            float hPos = max(sp.y, 0.0);
            float dens = (exp(-hPos / 58.0) * (1.0 + 0.80 * exp(-hPos / 20.0)) + 0.16 * exp(-hPos / 210.0)) * slabM;
            float roadSp = 0.0, grnSp = 0.0;
            if ((uSemK > 0.005 || (uRainVol > 0.02 && rCell > 0.03)) && hPos < 46.0) {
              vec4 sf = textureLod(uSurfTex, suvC, 1.0); float grn = textureLod(uGreenTex, suvC, 1.0).r;
              float road = smoothstep(0.68, 0.90, sf.r), alley = (1.0 - smoothstep(0.12, 0.38, sf.g)) * (1.0 - road);
              float conv = 0.62 + 0.76 * vnz(sp.xz * 0.055 + uMistOff * 2.8 + vec2(0.0, -uTime * 0.045));
              roadSp = road * exp(-hPos / 9.0) * conv;
              grnSp = grn * exp(-max(hPos - 2.0, 0.0) / 19.0) * (0.64 + 0.72 * vnz(sp.xz * 0.042 - uMistOff * 1.8));
              float semD = road * exp(-hPos / 7.5) * conv * 0.85
                         + grn * smoothstep(1.2, 5.5, hPos) * (1.0 - smoothstep(14.0, 26.0, hPos)) * (0.64 + 0.72 * vnz(sp.xz * 0.048 - uMistOff * 1.6)) * 0.78
                         + alley * exp(-hPos / 12.0) * (0.58 + 0.82 * vnz(sp.xz * 0.035 + uMistOff * 1.1 + vec2(0.0, -uTime * 0.03))) * 0.48;
              dens += uSemK * semD * slabM;
            }
            float convN = vnz(sp.xz * 0.015 + uMistOff * 1.85 + vec2(hPos * 0.010, -uTime * 0.024));
            float fineN = vnz(sp.xz * 0.034 - uMistOff * 2.4 + vec2(-uTime * 0.018, hPos * 0.014));
            dens *= (0.76 + 0.36 * convN + 0.16 * fineN);
            float mistN = vnz(sp.xz * 0.011 + uMistOff) * 0.65 + vnz(sp.xz * 0.033 - uMistOff * 1.55) * 0.35;
            float mist = uMist * exp(-hPos / 20.0) * (0.42 + 1.16 * mistN) * slabM;
            /* 1:1 surface-aligned sun visibility (Cascade 0 bilinear PCF -> City shadow/heightfield -> organic cloud shadow) */
            float ins; float sv = shadowVis(sp, ins);
            float lit0 = ins > 0.995 ? sv : mix(farVis(sp, sDir), sv, ins);
            float clS = cloudS(sp);
            float clTrans = 1.0 - clamp(max(clS * 0.84, rCell * 0.82), 0.0, 0.92);
            float lit = lit0 * clTrans;
            /* Upper-air cloud-gap crepuscular curtain between skyline & cloud base */
            float clEdge = clamp(clS * (1.0 - clS) * 4.0 + smoothstep(0.04, 0.42, clS) * 0.48, 0.0, 1.0);
            float hz = uClHaze * (0.14 + 0.86 * clEdge) * smoothstep(55.0, 165.0, hPos) * (1.0 - smoothstep(uClY - 26.0, uClY + 14.0, hPos)) * slabM * (0.72 + 0.56 * mistN);
            float litH = lit0 * (1.0 - clamp(clS * 2.15, 0.0, 0.92));
            /* Volumetric rain mist & tire spray locked strictly to local rain cells */
            float rExt = 0.0;
            if (uRainVol > 0.015 && rCell > 0.015) {
              float rTurb = 0.54 + 0.86 * vnz(sp.xz * 0.022 + uMistOff * 3.1 + vec2(hPos * 0.020, -uTime * 0.12));
              float lowRainMist = exp(-hPos / 28.0) * rTurb * rCell * 1.28;
              float sprayMist = (roadSp * 1.48 + grnSp * 0.86) * rCell;
              float colMist = smoothstep(22.0, 96.0, hPos) * (1.0 - smoothstep(uClY - 24.0, uClY + 16.0, hPos)) * (0.55 + 0.45 * mistN) * rCell * 0.60;
              rExt = (lowRainMist + sprayMist + colMist) * dStep * 0.0020 * uRainVol * slabM;
            }
            float ext = (dens + mist * 2.4 + hz) * dStep * 0.00172;
            tau += ext + rExt;
            float T = exp(-tau);
            float litM = (lit * (dens + mist * 2.4) + litH * hz) / max(dens + mist * 2.4 + hz, 1e-5);
            scatter += litM * ext * T;
            rainS += rExt * T;
            ambS += mist * 2.4 * dStep * 0.00172 * T;
            if ((uNight > 0.02 || (uRainVol > 0.05 && ovCell > 0.40)) && hPos < 115.0) {
              float gLamp = textureLod(uLampTex, suvC, 2.0).r;
              cityGlow += gLamp * exp(-hPos / 38.0) * dStep * 0.0044 * (1.0 + 1.85 * rCell) * slabM * T;
            }
            if (uFlash > 0.01) {
              flashS += uFlash * exp(-length(sp - uFlashPos) / 360.0) * (0.34 + 1.60 * rCell + 0.48 * ovCell) * dStep * 0.0025 * slabM * T;
            }
            if (uImpFlashK > 0.01) {
              float impR = max(uImpFlash.w, 60.0);
              impFlashS += uImpFlashK * exp(-length(sp - uImpFlash.xyz) / (impR * 0.72)) * (0.45 + 0.95 * dens) * dStep * 0.0022 * slabM * T;
            }
            shSum += (1.0 - litM) * ext;
            clGapSum += litH * clEdge * ext;
            wTot += ext + rExt;
            if (uSmogP.w > 1.5) {
              float smD = uSmog * exp(-hPos / uSmogP.x) * textureLod(uSmogTex, suvC, 0.0).r * 2.1 * slabM;
              float extS = smD * dStep * 0.00090;
              scatter += lit * extS * T;
              shSum += (1.0 - lit) * extS;
              wTot += extS;
            }
          }
          if (wTot < 1e-5) { gl_FragColor = vec4(0.0); return; }
          float cosT = dot(-toCam, sDir);
          /* Dual-lobe Mie (luminous forward core g1=0.74 + broad oblique wrap g2=0.28) + Rayleigh */
          float g1 = 0.74, hg1 = (1.0 - g1 * g1) / (12.56637 * pow(max(1.0 + g1 * g1 - 2.0 * g1 * cosT, 0.055), 1.5));
          float g2 = 0.28, hg2 = (1.0 - g2 * g2) / (12.56637 * pow(max(1.0 + g2 * g2 - 2.0 * g2 * cosT, 0.09), 1.5));
          float rayl = 0.26 + 0.14 * cosT * cosT;
          float lowSunK = max(uLowSunK, 1.0 - smoothstep(0.08, 0.56, sDir.y));
          float phase = rayl + hg1 * 2.85 + hg2 * 0.96 + 0.16 * lowSunK;
          /* True world-space volumetric contrast:
             near-zero flat baseline (0.045 -> zero milky veil over open ground or deep shadows!)
             while shadow-boundary & cloud-gap shafts bloom with luminous cores and soft volumetric penumbra. */
          float shFrac = clamp(shSum / max(wTot, 1e-4), 0.0, 1.0);
          float clGapFrac = clamp(clGapSum / max(wTot, 1e-4), 0.0, 1.0);
          float shaftMod = 0.012 + 1.66 * smoothstep(0.08, 0.48, shFrac) + 0.68 * smoothstep(0.04, 0.28, clGapFrac);
          vec3 rawCol = uVolCol * scatter * phase * shaftMod * (0.58 + 0.76 * lowSunK);
          float lRaw = dot(rawCol, vec3(0.2126, 0.7152, 0.0722));
          /* Controlled atmospheric scattering shoulder: silky volumetric shafts without milky dreamy haze wash! */
          vec3 shaftCol = min(rawCol / (1.0 + lRaw * 2.45), vec3(0.115));
          shaftCol += vec3(0.36, 0.43, 0.54) * ambS * 0.0045 * (1.0 - uNight);
          if (rainS > 0.001) {
            vec3 rDayCol = mix(vec3(0.18, 0.23, 0.31), vec3(0.10, 0.15, 0.22), uStormK);
            vec3 rNgtCol = vec3(0.028, 0.044, 0.078);
            shaftCol += mix(rDayCol, rNgtCol, uNight) * min(rainS * mix(0.62, 0.76, uStormK), 0.20);
          }
          float lampVolW = max(uNight, uRainVol * 0.24 * (1.0 - smoothstep(0.04, 0.32, sDir.y)));
          if (lampVolW > 0.02 && cityGlow > 0.001) {
            shaftCol += vec3(0.98, 0.62, 0.28) * min(cityGlow, 0.38) * lampVolW * (0.48 + 0.62 * max(uWet, uRainVol * 0.65));
          }
          if (uFlash > 0.01 && flashS > 0.001) {
            shaftCol += uFlashCol * min(flashS, 0.45);
          }
          if (uImpFlashK > 0.01 && impFlashS > 0.001) {
            shaftCol += vec3(1.0, 0.64, 0.32) * min(impFlashS, 0.55);
          }
          gl_FragColor = vec4(shaftCol, 1.0 - exp(-tau));
        }`
    });
    this.compMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tDiffuse: { value: null }, tVol: { value: null }, tDepth: { value: depthCopy.rt.texture },
        uTexel: { value: new THREE.Vector2(1 / 640, 1 / 360) }, uExtK: { value: 0.14 },
        uNF: VOL_NF, uTol: VOL_TOL, uRevZ: U.uRevZ, uIsOrtho: this.rayMat.uniforms.uIsOrtho,
        uVolDebug: { value: 0 },
        /* Compat stubs retained as no-ops (screen-space fan removed) */
        tFan: { value: null }, uFanCol: { value: new THREE.Color(0, 0, 0) }, uPiv: { value: new THREE.Vector2(0.5, 1.1) }, uPivAsp: { value: 1.5 }, uGlow: { value: 0 }
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tDiffuse, tVol, tDepth; uniform vec2 uTexel; uniform float uExtK, uIsOrtho, uVolDebug; varying vec2 vUv;
        uniform sampler2D tMask; uniform float uGI, uGIj, uBR, uShG; uniform vec3 uShTint, uRimCol;
        ${VOL_LINZ}
        void main(){
          vec4 base = texture2D(tDiffuse, vUv);
          float zRaw = texture2D(tDepth, vUv).r;
          /* Strict diorama clip identical in Ortho & Perspective: outer void stays 100% free of haze or shafts */
          if (uRevZ > 0.5 ? (zRaw <= 0.00004) : (zRaw > 0.9992)) {
            if (uVolDebug > 0.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
            vec3 oc0 = base.rgb;
            uvec3 ob0 = floatBitsToUint(oc0) & 0x7f800000u; if (any(equal(ob0, uvec3(0x7f800000u))) || max(oc0.r, max(oc0.g, oc0.b)) > 6e4) oc0 = vec3(0.0);
            gl_FragColor = vec4(clamp(oc0, 0.0, 48.0), base.a);
            return;
          }
          float zc = linZ(zRaw), tol = max(depthTol(zc), 4.0);
          /* Slope-safe Nearest-Center 4-tap Joint Bilateral Upsample (JBU):
             smoothly interpolates volumetric air across sloped roofs, facades, and ground (zero blocky pixelation!)
             while rejecting true geometric depth discontinuities (> tol) to keep skyscraper edges razor-sharp. */
          vec2 fTex = vUv / uTexel - 0.5;
          vec2 iBase = floor(fTex);
          vec2 frac = clamp(fTex - iBase, 0.0, 1.0);
          vec2 uvMin = uTexel * 0.5, uvMax = vec2(1.0) - uvMin;
          vec3 vAcc = vec3(0.0); float aAcc = 0.0, wAcc = 0.0;
          for (int jy = 0; jy < 2; jy++) {
            for (int jx = 0; jx < 2; jx++) {
              vec2 su = clamp((iBase + vec2(float(jx), float(jy)) + 0.5) * uTexel, uvMin, uvMax);
              float sw = (jx == 0 ? (1.0 - frac.x) : frac.x) * (jy == 0 ? (1.0 - frac.y) : frac.y);
              float zs = linZ(texture2D(tDepth, su).r);
              float dz = abs(zs - zc) / tol;
              float dw = exp(-dz * dz);
              float w = sw * max(dw, 0.002);
              vec4 s = texture2D(tVol, su);
              vAcc += s.rgb * w; aAcc += s.a * w; wAcc += w;
            }
          }
          vec3 shaft = vAcc / max(wAcc, 1e-4);
          float ext = aAcc / max(wAcc, 1e-4);
          vec4 mFull = texture2D(tMask, vUv);
          if (uVolDebug > 1.5) {
            gl_FragColor = vec4(mFull.r, mFull.g, mFull.a, 1.0);
            return;
          }
          if (uVolDebug > 0.5) {
            gl_FragColor = vec4(clamp(shaft * 2.2, 0.0, 4.0), 1.0);
            return;
          }
          float sunTransK = mFull.a;
          if (zc < uNF.y * 0.98) {
            vec2 fpx = uTexel * 0.5; float m0 = mFull.g;
            if (uGI > 0.001 && sunTransK > 0.05) {
              float rot = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
              vec3 gi = vec3(0.0);
              for (int i = 0; i < 4; i++) { float fi = (float(i) + 0.5) * 0.25, a = rot + float(i) * 2.39996;
                vec2 su = clamp(vUv + vec2(cos(a), sin(a)) * sqrt(fi) * uBR * fpx, vec2(0.001), vec2(0.999));
                float ms = texture2D(tMask, su).g, zs = linZ(texture2D(tDepth, su).r);
                gi += texture2D(tDiffuse, su).rgb * ms * exp(-abs(zs - zc) / (tol * 8.0 + 2.0)); }
              gi *= 0.25;
              vec3 alb = base.rgb / max(max(base.r, max(base.g, base.b)), 0.06);
              base.rgb += min(gi, vec3(4.0)) * clamp(alb, 0.0, 1.0) * uGI * sunTransK * (1.0 - 0.7 * m0);
            }
            if (uShG > 0.001 && sunTransK > 0.05) {
              float shGeff = uShG * sunTransK;
              base.rgb *= mix(vec3(1.0), uShTint, (1.0 - m0) * shGeff);
              float mR = texture2D(tMask, vUv + vec2(fpx.x * 3.0, 0.0)).g, mL = texture2D(tMask, vUv - vec2(fpx.x * 3.0, 0.0)).g,
                    mU = texture2D(tMask, vUv + vec2(0.0, fpx.y * 3.0)).g, mD = texture2D(tMask, vUv - vec2(0.0, fpx.y * 3.0)).g;
              float edge = clamp((abs(mR - mL) + abs(mU - mD)) * 1.2, 0.0, 1.0) * m0;
              base.rgb += uRimCol * edge * shGeff;
            }
          }
          /* Pure physical scattering composite: zero destructive flSub subtraction or dryBeamK damping */
          vec3 oc = base.rgb * (1.0 - ext * uExtK) + shaft;
          uvec3 ob = floatBitsToUint(oc) & 0x7f800000u; if (any(equal(ob, uvec3(0x7f800000u))) || max(oc.r, max(oc.g, oc.b)) > 6e4) oc = vec3(0.0);
          gl_FragColor = vec4(clamp(oc, 0.0, 48.0), base.a);
        }`
    });
    this.qRay = new FullScreenQuad(this.rayMat);
    /* Surface sun-visibility + local rain/sun-transmittance mask (powers bounce GI, shadow tint/rim, & weather coupling).
       Screen-space fanMat/qFan & blurMat/qBlur are permanently retired in favor of pure world-space raymarch. */
    { const rayFS = this.rayMat.fragmentShader, pre = rayFS.slice(0, rayFS.indexOf('void main(){'));
      this.maskMat = new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false,
        uniforms: Object.assign({}, this.rayMat.uniforms, { uMaskTx: { value: new THREE.Vector2(1 / 640, 1 / 360) } }),
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: pre + `
        uniform vec2 uMaskTx;
        float sunMask(vec2 uv){
          float z = texture2D(tDepth, uv).r;
          if (isSkyV(z)) return 0.0;
          vec3 W = worldFromDepth(uv, z);
          vec3 sD = normalize(uSunDir);
          float ins; float sv = shadowVis(W + sD * max(0.65, uShadowTexM * 0.95), ins);
          float m = ins > 0.995 ? sv : mix(farVis(W + vec3(0.0, max(0.5, uCityTexW * 0.22), 0.0), sD), sv, ins);
          return m * cloudVis(W);
        }
        void main(){
          float m = uVolOn < 0.5 ? 1.0 : sunMask(vUv), g = m; float z = texture2D(tDepth, vUv).r;
          float rMistM = clamp(uRainVol * 0.45, 0.0, 1.0);
          float sTransM = 1.0 - clamp(uOvercast * 0.88, 0.0, 0.94);
          if (!isSkyV(z)) {
            vec3 W = worldFromDepth(vUv, z);
            if (uWeatherLUTOn > 0.5) {
              vec2 wuvM = (W.xz - uMapXf.xy) / uMapXf.zw;
              if (wuvM.x >= 0.0 && wuvM.x <= 1.0 && wuvM.y >= 0.0 && wuvM.y <= 1.0) {
                vec4 wlM = textureLod(uWeatherLUT, wuvM, 0.0);
                float rM = clamp(wlM.b * 2.0, 0.0, 1.3);
                float ovM = max(wlM.a, uOvercast * 0.88);
                rMistM = clamp(max(rM * 0.95, ovM * uRainVol * 0.82), 0.0, 1.0);
                sTransM = 1.0 - clamp(max(wlM.r * 0.85, max(ovM * 0.90, rM * 1.45)), 0.0, 0.94);
              }
            }
            vec2 uvR = clamp(vUv + vec2(uMaskTx.x, 0.0), vec2(0.001), vec2(0.999));
            vec2 uvL = clamp(vUv - vec2(uMaskTx.x, 0.0), vec2(0.001), vec2(0.999));
            vec2 uvU = clamp(vUv + vec2(0.0, uMaskTx.y), vec2(0.001), vec2(0.999));
            vec2 uvD = clamp(vUv - vec2(0.0, uMaskTx.y), vec2(0.001), vec2(0.999));
            float zR = texture2D(tDepth, uvR).r;
            float zL = texture2D(tDepth, uvL).r;
            float zU = texture2D(tDepth, uvU).r;
            float zD = texture2D(tDepth, uvD).r;
            vec3 dWx = abs(zR - z) < abs(z - zL) ? (worldFromDepth(uvR, zR) - W) : (W - worldFromDepth(uvL, zL));
            vec3 dWy = abs(zU - z) < abs(z - zD) ? (worldFromDepth(uvU, zU) - W) : (W - worldFromDepth(uvD, zD));
            vec3 Nn = cross(dWx, dWy);
            if (dot(Nn, Nn) > 1e-10) {
              float pxM = max(length(dWx), length(dWy));
              float nK = 1.0 - smoothstep(0.65, 2.8, pxM);
              Nn = normalize(Nn); vec3 toC = worldFromDepth(vUv, uRevZ > 0.5 ? min(z + 2e-4, 1.0) : max(z - 2e-4, 0.0)) - W; if (dot(Nn, toC) < 0.0) Nn = -Nn;
              g *= mix(1.0, smoothstep(0.0, 0.22, dot(Nn, normalize(uSunDir))), nK);
            }
          }
          gl_FragColor = vec4(m, g, rMistM, sTransM);
        }` });
      this.qMask = new FullScreenQuad(this.maskMat); }
    /* No-op uniform stubs for retired screen-space fan/blur (zero shaders compiled, zero passes executed) */
    this.fanMat = { uniforms: { uPiv: { value: new THREE.Vector2(0.5, 1.1) }, uSunDir2D: { value: new THREE.Vector2(0.7, -0.3) }, uAspF: { value: 1.5 }, uFanLen: { value: 0 }, uClOp: { value: 0 }, uFanN: { value: 0 }, tMask: { value: null } } };
    this.blurMat = { uniforms: { tVol: { value: null }, uSun: { value: new THREE.Vector2(0.5, 1.1) }, uSunDir2D: { value: new THREE.Vector2(0.7, -0.3) }, uAsp: { value: 1.5 }, uJ: { value: 0 }, uLen: { value: 0 }, uMix: { value: 0 } } };
    Object.assign(this.compMat.uniforms, { tMask: { value: null }, uGI: { value: 0 }, uGIj: { value: 0 }, uBR: { value: 24 }, uShG: { value: 0 },
      uShTint: { value: new THREE.Color(0.9, 0.95, 1.06) }, uRimCol: { value: new THREE.Color(0, 0, 0) } });
    /* World-space temporal reprojection with sky-edge guard & tight 0.08 neighborhood variance clamp */
    { this.hi = 0; this.hValid = 0; this.prevVP = new THREE.Matrix4(); this.unjitteredVP = new THREE.Matrix4();
      const RU = this.rayMat.uniforms;
      this.tmpMat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
        uniforms: { tCur: { value: null }, tHist: { value: null }, tDepth: { value: depthCopy.rt.texture }, uInvProj: RU.uInvProj, uCamWorld: RU.uCamWorld, uRevZ: U.uRevZ,
          uPrevVP: { value: this.prevVP }, uTx: { value: new THREE.Vector2(1 / 640, 1 / 360) }, uK: { value: 0.86 }, uValid: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `
        uniform sampler2D tCur, tHist, tDepth; uniform mat4 uInvProj, uCamWorld, uPrevVP; uniform vec2 uTx; uniform float uK, uValid, uRevZ; varying vec2 vUv;
        bool isSkyT(float z){ return uRevZ > 0.5 ? (z <= 0.00004) : (z > 0.9992); }
        vec3 wfd(vec2 uv, float z){ float nz = mix(z * 2.0 - 1.0, z, uRevZ); vec4 v = uInvProj * vec4(uv * 2.0 - 1.0, nz, 1.0); v /= v.w; return (uCamWorld * v).xyz; }
        void main(){
          float z = texture2D(tDepth, vUv).r;
          if (isSkyT(z)) { gl_FragColor = vec4(0.0); return; }
          vec4 c = texture2D(tCur, vUv);
          if (uValid < 0.5 || uK <= 0.001) { gl_FragColor = c; return; }
          vec4 a = texture2D(tCur, clamp(vUv + vec2(uTx.x, 0.0), vec2(0.001), vec2(0.999)));
          vec4 b = texture2D(tCur, clamp(vUv - vec2(uTx.x, 0.0), vec2(0.001), vec2(0.999)));
          vec4 d = texture2D(tCur, clamp(vUv + vec2(0.0, uTx.y), vec2(0.001), vec2(0.999)));
          vec4 e = texture2D(tCur, clamp(vUv - vec2(0.0, uTx.y), vec2(0.001), vec2(0.999)));
          vec4 mn = min(c, min(min(a, b), min(d, e))), mx = max(c, max(max(a, b), max(d, e)));
          /* Tight variance clamp (0.08) kills skyscraper-edge volumetric ghosting during pan/orbit/zoom */
          vec4 ext = (mx - mn) * 0.08; mn -= ext; mx += ext;
          vec3 W = wfd(vUv, uRevZ > 0.5 ? max(z, 0.00005) : min(z, 0.9999));
          vec4 pc = uPrevVP * vec4(W, 1.0);
          if (pc.w <= 1e-5) { gl_FragColor = c; return; }
          vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
          if (puv.x < 0.001 || puv.x > 0.999 || puv.y < 0.001 || puv.y > 0.999) { gl_FragColor = c; return; }
          vec4 hRaw = texture2D(tHist, puv);
          vec4 h = clamp(hRaw, mn, mx);
          /* Gentle disocclusion damping on already-denoised volume: preserves rock-solid moving stability while rejecting ghost trails */
          float dev = length(hRaw.rgb - h.rgb);
          float effK = uK * exp(-dev * 4.5);
          gl_FragColor = mix(c, h, effK);
        }` });
      this.qTmp = new FullScreenQuad(this.tmpMat); }
    /* 2-Pass Separable 7-Tap Depth-Aware Gaussian-Bilateral Spatial Filter (49-tap effective kernel in 14 fetches!):
       Runs BEFORE temporal reprojection so both current & history buffers are silky-smooth, eliminating 100% of pixelation,
       banding, and noise-driven temporal clamp jitter while preserving razor-sharp skyscraper depth silhouettes. */
    this.denoiseMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tVol: { value: null }, tDepth: { value: depthCopy.rt.texture },
        uStep: { value: new THREE.Vector2(1 / 640, 0) },
        uNF: VOL_NF, uTol: VOL_TOL, uRevZ: U.uRevZ
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tVol, tDepth; uniform vec2 uStep; varying vec2 vUv;
        ${VOL_LINZ}
        void main(){
          float zRaw = texture2D(tDepth, vUv).r;
          if (uRevZ > 0.5 ? (zRaw <= 0.00004) : (zRaw > 0.9992)) { gl_FragColor = vec4(0.0); return; }
          float zc = linZ(zRaw), tol = max(depthTol(zc) * 1.45, 5.5);
          vec4 c0 = texture2D(tVol, vUv);
          vec4 acc = c0 * 0.2270; float wSum = 0.2270;
          /* 7-tap Gaussian weights (sigma ~ 1.75 low-res texels) with slope-safe depth edge stopping */
          for (int k = 1; k <= 3; k++) {
            float fk = float(k);
            float gw = k == 1 ? 0.1946 : (k == 2 ? 0.1216 : 0.0541);
            vec2 off = uStep * fk;
            vec2 suP = clamp(vUv + off, vec2(0.001), vec2(0.999));
            float zP = texture2D(tDepth, suP).r;
            if (!(uRevZ > 0.5 ? (zP <= 0.00004) : (zP > 0.9992))) {
              float dzP = abs(linZ(zP) - zc) / tol;
              float wP = gw * exp(-dzP * dzP);
              acc += texture2D(tVol, suP) * wP; wSum += wP;
            }
            vec2 suM = clamp(vUv - off, vec2(0.001), vec2(0.999));
            float zM = texture2D(tDepth, suM).r;
            if (!(uRevZ > 0.5 ? (zM <= 0.00004) : (zM > 0.9992))) {
              float dzM = abs(linZ(zM) - zc) / tol;
              float wM = gw * exp(-dzM * dzM);
              acc += texture2D(tVol, suM) * wM; wSum += wM;
            }
          }
          gl_FragColor = acc / max(wSum, 1e-4);
        }`
    });
    this.qDenoise = new FullScreenQuad(this.denoiseMat);
    this.qComp = new FullScreenQuad(this.compMat);
  }
  _ensureRTs(hw, hh) {
    if (!this.rt) {
      const hfOpt = { type: RT_TYPE, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      const u8Opt = { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      this.rt = new THREE.WebGLRenderTarget(hw, hh, hfOpt);
      this.rtB = new THREE.WebGLRenderTarget(hw, hh, hfOpt);
      this.rtF = null;
      this.rtM = new THREE.WebGLRenderTarget(hw, hh, u8Opt);
      this.hV = [new THREE.WebGLRenderTarget(hw, hh, hfOpt), new THREE.WebGLRenderTarget(hw, hh, hfOpt)];
      this.compMat.uniforms.tMask.value = this.rtM.texture;
      this.compMat.uniforms.tVol.value = this.rt.texture;
      this.denoiseMat.uniforms.tVol.value = this.rt.texture;
      this._allocW = hw; this._allocH = hh;
      this.hValid = 0;
      this.tmpMat.uniforms.uTx.value.set(1 / hw, 1 / hh);
      this.maskMat.uniforms.uMaskTx.value.set(1 / hw, 1 / hh);
      this.compMat.uniforms.uTexel.value.set(1 / hw, 1 / hh);
      return;
    }
    this._resizeRTs(hw, hh);
  }
  _releaseRTs() {
    if (!this.rt) return;
    this.rt.dispose(); this.rt = null;
    this.rtB?.dispose(); this.rtB = null;
    this.rtF = null;
    this.rtM?.dispose(); this.rtM = null;
    this.hV?.[0]?.dispose(); this.hV?.[1]?.dispose(); this.hV = [null, null];
    this.compMat.uniforms.tMask.value = null;
    this.compMat.uniforms.tVol.value = null;
    this.denoiseMat.uniforms.tVol.value = null;
    this._allocW = 0; this._allocH = 0;
    this.hValid = 0;
  }
  _resizeRTs(hw, hh) {
    if (!this.rt) return;
    if (this._allocW === hw && this._allocH === hh) return;
    this._allocW = hw; this._allocH = hh;
    this.rt.setSize(hw, hh); this.rtB.setSize(hw, hh); this.rtM.setSize(hw, hh);
    this.hV[0].setSize(hw, hh); this.hV[1].setSize(hw, hh);
    this.hValid = 0;
    this.tmpMat.uniforms.uTx.value.set(1 / hw, 1 / hh);
    this.maskMat.uniforms.uMaskTx.value.set(1 / hw, 1 / hh);
    this.compMat.uniforms.uTexel.value.set(1 / hw, 1 / hh);
  }
  setSize(w, h) {
    /* Reinvest retired screen-space fan/RT into crisp 0.24..0.38x world-space volumetric grid */
    const sc = Math.min(CFG.volScale || 0.34, 0.38);
    this._targetW = Math.max(4, Math.round(w * sc));
    this._targetH = Math.max(4, Math.round(h * sc));
    this._lastVolCam = [NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN];
    if (this.rt && U.uVolOn.value >= 0.5) {
      this._resizeRTs(this._targetW, this._targetH);
    }
  }
  render(renderer, writeBuffer, readBuffer) {
    if (U.uVolOn.value < 0.5) {
      this.needsSwap = false; this.hValid = 0; SANE.enabled = !JIT.on;
      /* Keep desktop VolumetricPass RTs warm so panning in/out of rain cells causes ZERO 5-RT allocation stalls! */
      if (CFG.mobileLite && ++this._idleFrames >= 600 && this.rt) this._releaseRTs();
      return;
    }
    this._idleFrames = 0;
    if (!this.rt || this._allocW !== this._targetW || this._allocH !== this._targetH) {
      this._ensureRTs(this._targetW, this._targetH);
    }
    this.needsSwap = true; SANE.enabled = false;
    this._savedProj.copy(ctx.state.cam.projectionMatrix);
    this._savedInvProj.copy(ctx.state.cam.projectionMatrixInverse);
    try {
      /* Post-TAA unjittered matrices: zero Halton sub-pixel wobble on world-space reconstruction or reprojection */
      if (JIT && JIT.projClean && JIT.invProjClean) {
        ctx.state.cam.projectionMatrix.copy(JIT.projClean);
        ctx.state.cam.projectionMatrixInverse.copy(JIT.invProjClean);
        this.rayMat.uniforms.uInvProj.value.copy(JIT.invProjClean);
      }
      shaftAnchor();
      const ccV = ctx.CAM?.cur, lcV = this._lastVolCam || (this._lastVolCam = [NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN]);
      const sunVNow = U.uSunDir?.value;
      const sunXNow = sunVNow?.x || 0, sunYNow = sunVNow?.y || 0, sunZNow = sunVNow?.z || 0;
      const dxV = ccV ? Math.abs(ccV.x - lcV[0]) : 0;
      const dzV = ccV ? Math.abs(ccV.z - lcV[1]) : 0;
      const dZoomV = ccV ? Math.abs(ccV.zoom - lcV[2]) : 0;
      const dYawV = ccV ? Math.abs(ccV.yaw - lcV[3]) : 0;
      const dProjV = ccV ? Math.abs(ccV.proj - lcV[4]) : 0;
      const sunMovedV = Math.abs(sunXNow - lcV[5]) > 2e-3 || Math.abs(sunYNow - lcV[6]) > 2e-3 || Math.abs(sunZNow - lcV[7]) > 2e-3;
      const camMovedV = !ccV || !this.hValid ||
        dxV > 1e-3 || dzV > 1e-3 || dZoomV > 1e-4 || dYawV > 1e-4 || dProjV > 1e-4 || sunMovedV;
      /* Instant history invalidation on projection switch, large teleport/jump, or abrupt time scrub (zero ghost trails!) */
      const vhNow = ccV ? ctx.viewH(ccV.zoom) : 500;
      const jumped = !this.hValid || dProjV > 0.04 || Math.hypot(dxV, dzV) > vhNow * 0.28 ||
        dYawV > 0.24 || (dZoomV / Math.max(ccV?.zoom || 1, 0.1)) > 0.24 ||
        Math.abs(sunXNow - lcV[5]) > 0.08 || Math.abs(sunYNow - lcV[6]) > 0.08;
      const fV = ctx.state?.frame || 0;
      const doRay = !this.hValid || camMovedV || (fV & 1) === 0;
      this.rayMat.uniforms.uCamMoving.value = camMovedV ? 1 : 0;
      if (doRay) {
        this._rayRenderCount++;
        if (ccV) { lcV[0] = ccV.x; lcV[1] = ccV.z; lcV[2] = ccV.zoom; lcV[3] = ccV.yaw; lcV[4] = ccV.proj; lcV[5] = sunXNow; lcV[6] = sunYNow; lcV[7] = sunZNow; }
        renderer.setRenderTarget(this.rt); this.qRay.render(renderer);
        renderer.setRenderTarget(this.rtM); this.qMask.render(renderer);
        /* 2-Pass Separable 7-tap Depth-Aware Gaussian-Bilateral Filter BEFORE temporal blend ->
           silky-smooth, zero-pixelation volumetric field fed into rock-solid temporal reprojection! */
        const DU = this.denoiseMat.uniforms;
        DU.tVol.value = this.rt.texture; DU.uStep.value.set(1 / this._allocW, 0);
        renderer.setRenderTarget(this.rtB); this.qDenoise.render(renderer);
        DU.tVol.value = this.rtB.texture; DU.uStep.value.set(0, 1 / this._allocH);
        renderer.setRenderTarget(this.rt); this.qDenoise.render(renderer);
      }
      const a = this.hi, b = 1 - a, TU = this.tmpMat.uniforms;
      TU.uValid.value = jumped ? 0 : this.hValid;
      if (doRay) {
        TU.uK.value = jumped ? 0.0 : (camMovedV ? 0.68 : 0.90);
        TU.tCur.value = this.rt.texture; TU.tHist.value = this.hV[b].texture;
        renderer.setRenderTarget(this.hV[a]); this.qTmp.render(renderer);
        this.hi = b; this.hValid = 1;
      }
      const curHistIdx = doRay ? a : b;
      this.prevVP.multiplyMatrices(ctx.state.cam.projectionMatrix, ctx.state.cam.matrixWorldInverse);
      this.compMat.uniforms.tVol.value = this.hV[curHistIdx].texture;
      this.compMat.uniforms.tDiffuse.value = readBuffer.texture;
      renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
      this.qComp.render(renderer);
    } finally {
      ctx.state.cam.projectionMatrix.copy(this._savedProj);
      ctx.state.cam.projectionMatrixInverse.copy(this._savedInvProj);
    }
  }
}
const volPass = (CFG.vol && !CFG.fastMobile) ? new VolumetricPass() : {
  enabled: false, needsSwap: false, unjitteredVP: new THREE.Matrix4(),
  rayMat: { uniforms: { uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uCamPos: { value: new THREE.Vector3() }, uIsOrtho: { value: 1 }, uMist: { value: 0 }, uVolN: { value: 0 }, uLowSunK: { value: 0 }, uRayLen: { value: 0 }, uHRange: { value: 0 }, uClHaze: { value: 0 }, uSemK: { value: 0 }, uMistOff: { value: new THREE.Vector2() }, uVEye: { value: new THREE.Vector3() }, uStir: { value: new THREE.Vector3() }, uImpFlash: { value: new THREE.Vector4() }, uImpFlashK: { value: 0 } } },
  blurMat: { uniforms: { uSun: { value: new THREE.Vector2() }, uSunDir2D: { value: new THREE.Vector2(0.7, -0.3) }, uAsp: { value: 1.5 }, uJ: { value: 0 }, uLen: { value: 0 }, uMix: { value: 0 } } },
  fanMat: { uniforms: { uPiv: { value: new THREE.Vector2() }, uSunDir2D: { value: new THREE.Vector2(0.7, -0.3) }, uAspF: { value: 1.5 }, uFanLen: { value: 0 }, uClOp: { value: 0 }, uFanN: { value: 0 } } },
  compMat: { uniforms: { uVolDebug: { value: 0 }, uPiv: { value: new THREE.Vector2() }, uPivAsp: { value: 1.5 }, uFanCol: { value: new THREE.Color() }, uGlow: { value: 0 }, uExtK: { value: 0 }, uBR: { value: 0 }, uGIj: { value: 0 }, uGI: { value: 0 }, uShG: { value: 0 }, uShTint: { value: new THREE.Color() }, uRimCol: { value: new THREE.Color() } } },
};
const _vSunV = new THREE.Vector3(), _vSunW = new THREE.Vector3();
const SA = { _p: new THREE.Vector3(), pk: 0 };
function shaftAnchor() {
  if (!CFG.vol) return;
  const { CAM, viewH } = ctx;
  const vh = viewH(CAM.cur.zoom);
  const SS = U.uNight.value > 0.6 ? GRADE.uniforms.uMoonScr.value : GRADE.uniforms.uSunScr.value;
  const pk = THREE.MathUtils.smoothstep(CAM.cur.proj, 0.2, 0.7);
  SA.pk = SS.z > 0.02 ? pk : 0;
  /* Slope-safe linear depth bounds & silhouette discontinuity tolerance for 3x3 bilateral denoise & 4-tap JBU */
  VOL_NF.value.set(ctx.state.cam.near, ctx.state.cam.far, ctx.state.cam.isOrthographicCamera ? 1 : 0);
  if (ctx.state.cam.isOrthographicCamera) VOL_TOL.value.set(Math.max(6.5, vh * 0.018), 0); else VOL_TOL.value.set(2.2, 0.028);
}
if (CFG.vol && !CFG.fastMobile) composer.addPass(volPass);
if (typeof window !== 'undefined') window.__volDebug = m => { if (volPass?.compMat?.uniforms?.uVolDebug) volPass.compMat.uniforms.uVolDebug.value = +m || 0; };
/* ---------- POST-GTAO / POST-SSCS ATMOSPHERIC OVERLAY PASS (STYLE 02 VOLUMETRIC CLOUDS + SIZE-MATCHED RAIN CURTAIN + PART/CARVE POINTER TRAIL!) ----------
   - Satu pipeline bersih tanpa konflik uniform: per-cloud analytical Ray-AABB + front-to-back sort + exact Style 02 local sphere-trace!
   - Nol clipping tepi slab di Ortho (awan mengapung alami di atas diorama), tirai hujan 100% dikunci ke perut & lebar awan induknya! */
class CloudOverlayPass extends Pass {
  constructor() {
    super();
    this.needsSwap = true;
    this.preCloudScene = new THREE.Scene();
    if (contrailMesh) { contrailMesh.renderOrder = 1; this.preCloudScene.add(contrailMesh); }
    this.rainScene = new THREE.Scene();
    if (rain) { rain.renderOrder = 4; this.rainScene.add(rain); }
    this.cloudScene = new THREE.Scene();
    for (const o of [boltMesh, flashBeam]) { if (o) this.cloudScene.add(o); }
    this.rtCloud = new THREE.WebGLRenderTarget(4, 4, {
      type: RT_TYPE, depthBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter
    });
    this.rtCloudPrev = CFG.mobileUltra ? null : new THREE.WebGLRenderTarget(4, 4, {
      type: RT_TYPE, depthBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter
    });
    this._cloudHasValid = false;
    this._cloudPrevValid = false;
    this._cloudIdlePhase = 0;
    this._cloudRenderCount = 0;
    this.invProj = new THREE.Matrix4();
    this.camWorld = new THREE.Matrix4();
    this.scaleMul = 1.0;
    this.cloudVP = new THREE.Matrix4();
    this.clMerge = Array.from({ length: 12 }, () => new THREE.Vector4());
    this.clMergeIdx = new Int8Array(12).fill(-1);
    this._lastMT = 0;
    this._lastClT = -1e9;
    this._lastClCam = '';
    /* [WAVE 2 #2A] CPU-hoisted 42x12 RGBA32F Cloud Lobe Table (texel 40 = curFlat/curDens/curEdge/curDet, texel 41 = evapK/overcastK!) */
    this.lobeData = new Float32Array(42 * 12 * 4);
    this.lobeTex = new THREE.DataTexture(this.lobeData, 42, 12, THREE.RGBAFormat, THREE.FloatType);
    this.lobeTex.minFilter = THREE.NearestFilter;
    this.lobeTex.magFilter = THREE.NearestFilter;
    this.lobeTex.generateMipmaps = false;
    this.lobeTex.flipY = false;
    this.lobeTex.needsUpdate = true;
    /* [WAVE 2 #2B] GPU-baked seamless 64^3 (32^3 on mobile) RGBA8 3D Cloud Noise (<0.5ms GPU, 0ms CPU boot, 8x smaller on mobile!) */
    this.noise3DRT = bakeCloudNoise3D(renderer, CFG.mobileLite ? 32 : 64);
    const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    this.volCloudMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: {
        ...U, ...cloudU, ...CLOUD_OVL_U, ...cloudVeilU,
        uLobeTex: { value: this.lobeTex },
        uClNoise3D: { value: this.noise3DRT ? this.noise3DRT.texture : null },
        uClNoiseOn: { value: this.noise3DRT ? 1 : 0 },
        uClMerge: { value: this.clMerge },
        uCloudViewMask: { value: 0xfff },
        uClSteps: { value: CFG.cloudSteps || 34 },
        uClMaxHit: { value: CFG.cloudMaxPerPx || 2 },
        uClShSteps: { value: CFG.mobileLite ? 1 : Math.min(2, CFG.cloudShadowSteps || 2) },
        uCirLayers: { value: CFG.cirrusLayers || 2 },
        uCDbg: { value: CDBG },
        uInvProjC: { value: this.invProj }, uCamWorldC: { value: this.camWorld },
        uIsOrthoC: { value: 1 }, uCumOn: { value: 1 }, uVeilOn: { value: 1 }
      },
      vertexShader: vs,
      fragmentShader: `${GLSL_COMMON}
        uniform int uCloudViewMask;
        uniform sampler2D uLobeTex;
        uniform highp sampler3D uClNoise3D;
        uniform float uClNoiseOn;
        uniform vec3 uCloudCol, uShadeCol, uSunTrue, uMoonTrue;
        uniform vec3 uClWOff, uClWindV, uClLCol, uClAmbT, uClAmbB, uClHazeCol, uFlashCol, uFlashCoreCol, uFlashEnd, uFlash2Pos, uFlash2Col;
        uniform vec4 uTodPhase, uClPtr, uClShapeP, uClDynP, uClLightP, uFlashP, uFlash2P, uCirP1, uCirP2;
        uniform vec4 uCl[12]; uniform vec4 uClMeta[12]; uniform vec4 uClState[12]; uniform vec4 uClAnim[12]; uniform vec4 uClMerge[12]; uniform vec4 uClExtra[12];
        uniform vec4 uClTrail[8];
        uniform vec4 uAirPulse[2];
        uniform vec2 uAirPower;
        uniform vec4 uPlume[4], uPlumeTop[4];
        uniform vec4 uAirClear, uAirClearP;
        uniform vec4 uMeteorEntryPos, uMeteorEntryDir, uMeteorEntryK;
        uniform float uOpacity, uStormK, uOvercastK, uVeilK, uVeilDiurnal, uIsOrthoC, uCumOn, uVeilOn, uClPtrRad, uCDbg, uFlash2;
        uniform float uClSteps, uClMaxHit, uClShSteps, uCirLayers;
        uniform vec2 uVeilAdv, uOvlRes;
        uniform sampler2D tDepth;
        uniform mat4 uInvProjC, uCamWorldC;
        varying vec2 vUv;

        /* State lokal per-awan yang disiapkan SEKALI sebelum raymarch awan tersebut (0 copy overhead) */
        int _gIdx;
        float _gSd, _gWR, _gWS, _gMir, _gAsp, _gSq, _gDens, _gEdge, _gDet, _gAlpha, _gSwPh, _gSwAmp, _gSwFreq, _gStSd, _gEvap;
        vec3 _gWOff, _gWDirL;
        vec4 _gMerge; /* xyz = pusat awan tetangga terdekat di ruang lokal (CPU-precomputed!), w = kekuatan coalescence */
        vec4 _gSwayC; /* (swCx, swSz, gustW, baseCut) CPU-precomputed per cloud */
        int _gHasPtr;
        vec4 _gPtr;
        vec4 _gTr[8];

        vec3 _wfd(vec2 uv, float z){
          float nz = mix(z * 2.0 - 1.0, z, uRevZ);
          vec4 v = uInvProjC * vec4(uv * 2.0 - 1.0, nz, 1.0);
          v /= v.w;
          return (uCamWorldC * v).xyz;
        }
        /* Fast branchless C1 cubic analytic 3D noise (zero sin() SFU stall, zero 8-bit 32^3 quantization or normal shimmer!) */
        float _h31(vec3 p3){
          p3 = fract(p3 * 0.1031);
          p3 += dot(p3, p3.zyx + 31.32);
          return fract((p3.x + p3.y) * p3.z);
        }
        float _vn3(vec3 x){
          vec3 i = floor(x), f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(_h31(i), _h31(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(_h31(i + vec3(0.0, 1.0, 0.0)), _h31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
            mix(mix(_h31(i + vec3(0.0, 0.0, 1.0)), _h31(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(_h31(i + vec3(0.0, 1.0, 1.0)), _h31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
            f.z
          );
        }
        float _vn3Soft(vec3 x){ return _vn3(x); }
        float _vnV(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y); }

        /* ====== STYLE 02 GOLDEN DECK + LIVING WIND PHYSICS + PROCEDURAL HUJAN/BADAI MORPHOLOGY ====== */
        float sph(vec3 p, vec3 c, float r){ return length(p - c) - r; }
        float smin(float a, float b, float k){ k *= 0.55; float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
        float hgN(float c, float g){ return (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * c, 0.04), 1.5); }
        vec2 boxHit(vec3 ro, vec3 rd, vec3 a, vec3 b){
          vec3 safeRd = vec3(
            abs(rd.x) < 1e-6 ? 1e-6 : rd.x,
            abs(rd.y) < 1e-6 ? 1e-6 : rd.y,
            abs(rd.z) < 1e-6 ? 1e-6 : rd.z
          );
          vec3 inv = 1.0 / safeRd, t0 = (a - ro) * inv, t1 = (b - ro) * inv;
          vec3 tm = min(t0, t1), tM = max(t0, t1);
          return vec2(max(max(tm.x, tm.y), tm.z), min(min(tM.x, tM.y), tM.z));
        }

        void cloudBounds(float ws, vec4 mg, out vec3 bMin, out vec3 bMax){
          /* AABB dinamis: rapat di Cerah/Hujan, cukup lebar untuk monster sweeping supercell anvil saat Badai tanpa clipping! */
          float hx = mix(42.0, 50.0, ws);
          float hz = mix(30.0, 34.0, ws);
          bMin = vec3(-hx, 0.6, -hz);
          bMax = vec3( hx, mix(34.0, 46.0, ws), hz);
          float mgK = smoothstep(0.04, 0.72, mg.w) * smoothstep(0.08, 0.72, ws);
          if (mgK > 0.01) {
            vec3 mExt = clamp(mg.xyz, vec3(-40.0, -8.0, -32.0), vec3(40.0, 12.0, 32.0)) * (0.72 * mgK);
            float mPad = mix(5.0, 14.0, mgK);
            bMin = min(bMin, max(vec3(-56.0, 0.6, -40.0), mExt - vec3(mPad, 6.0, mPad)));
            bMax = max(bMax, min(vec3( 56.0, 48.0, 40.0), mExt + vec3(mPad, 18.0, mPad)));
          }
        }

        /* Hoisted per-cloud lobe registers (loaded ONCE in marchOneCloud instead of 18 texelFetches per step x 192 steps!) */
        vec3 _lDC[7];
        vec3 _lDR[7];
        vec4 _lDT0, _lDT1, _lDT2, _lDT3;
        vec4 _lA0, _lA1, _lA2, _lAM[6], _lAF0, _lAF1, _lASh;
        vec3 _lAnvC, _lAnvR, _lApC, _lApR;
        float _gWsMorph;

        void loadCloudLobes(int idx, float wsMorph){
          _gWsMorph = wsMorph;
          if (wsMorph < 0.99) {
            for (int i = 0; i < 7; i++) {
              _lDC[i] = texelFetch(uLobeTex, ivec2(i * 2, idx), 0).xyz;
              _lDR[i] = texelFetch(uLobeTex, ivec2(i * 2 + 1, idx), 0).xyz;
            }
            _lDT0 = texelFetch(uLobeTex, ivec2(14, idx), 0);
            _lDT1 = texelFetch(uLobeTex, ivec2(15, idx), 0);
            _lDT2 = texelFetch(uLobeTex, ivec2(16, idx), 0);
            _lDT3 = texelFetch(uLobeTex, ivec2(17, idx), 0);
          }
          if (wsMorph > 0.01) {
            _lA0 = texelFetch(uLobeTex, ivec2(23, idx), 0);
            _lA1 = texelFetch(uLobeTex, ivec2(24, idx), 0);
            _lA2 = texelFetch(uLobeTex, ivec2(25, idx), 0);
            _lAnvC = texelFetch(uLobeTex, ivec2(26, idx), 0).xyz;
            _lAnvR = texelFetch(uLobeTex, ivec2(27, idx), 0).xyz;
            for (int m = 0; m < 6; m++) _lAM[m] = texelFetch(uLobeTex, ivec2(28 + m, idx), 0);
            _lAF0 = texelFetch(uLobeTex, ivec2(34, idx), 0);
            _lAF1 = texelFetch(uLobeTex, ivec2(35, idx), 0);
            _lApC = texelFetch(uLobeTex, ivec2(36, idx), 0).xyz;
            _lApR = texelFetch(uLobeTex, ivec2(37, idx), 0).xyz;
            _lASh = texelFetch(uLobeTex, ivec2(38, idx), 0);
          }
        }

        float shape0(vec3 p){
          vec3 q = vec3((p.x / _gAsp) * _gMir, p.y, p.z * sqrt(_gAsp));
          float wsMorph = _gWsMorph;

          /* A) STYLE 02 GOLDEN DECK (pure register ALU — 0 texelFetch inside inner raymarch!) */
          float dDeck = 1e3;
          if (wsMorph < 0.99) {
            for (int i = 0; i < 7; i++) {
              dDeck = smin(dDeck, (length((q - _lDC[i]) * _lDR[i]) - 1.0) * 2.8, 3.2);
            }
            dDeck = smin(dDeck, sph(q, _lDT0.xyz, _lDT0.w), 3.2);
            dDeck = smin(dDeck, sph(q, _lDT1.xyz, _lDT1.w), 3.6);
            dDeck = smin(dDeck, sph(q, _lDT2.xyz, _lDT2.w), 3.2);
            dDeck = smin(dDeck, sph(q, _lDT3.xyz, _lDT3.w), 2.8);
          }

          /* B) CUMULONIMBUS SUPERCELL / HEAVY ANVIL (pure register ALU) */
          float dAnvil = dDeck;
          if (wsMorph > 0.01) {
            dAnvil = sph(q, _lA0.xyz, _lA0.w);
            dAnvil = smin(dAnvil, sph(q, _lA1.xyz, _lA1.w), 3.8);
            dAnvil = smin(dAnvil, sph(q, _lA2.xyz, _lA2.w), 3.6);
            dAnvil = smin(dAnvil, (length((q - _lAnvC) * _lAnvR) - 1.0) * 3.8, 3.8);
            for (int m = 0; m < 6; m++) {
              dAnvil = smin(dAnvil, sph(q, _lAM[m].xyz, _lAM[m].w), 2.8);
            }
            dAnvil = smin(dAnvil, sph(q, _lAF0.xyz, _lAF0.w), 3.4);
            dAnvil = smin(dAnvil, sph(q, _lAF1.xyz, _lAF1.w), 3.4);
            dAnvil = smin(dAnvil, (length((q - _lApC) * _lApR) - 1.0) * 3.6, 3.6);
            if (_lASh.w > 0.0) {
              dAnvil = smin(dAnvil, sph(q, _lASh.xyz, _lASh.w), 3.4);
            }
          }

          /* Additive convective growth morph: menara & anvil tumbuh keluar dari dasar cumulus -> NOL kempis/kopong di tengah transisi! */
          float d;
          if (wsMorph >= 0.99) {
            d = dAnvil;
          } else if (wsMorph <= 0.01) {
            d = dDeck;
          } else {
            float dGrow = smin(dDeck, dAnvil + (1.0 - wsMorph) * 14.0, 3.8);
            d = mix(dGrow, dAnvil, smoothstep(0.55, 1.0, wsMorph));
          }

          /* 5) INTERPLAY PENGGABUNGAN AWAN (Badai Coalescence): kondensasi jembatan 2-lapis mulus */
          if (_gMerge.w > 0.02 && _gWS > 0.08) {
            vec3 mQ = vec3((_gMerge.x / _gAsp) * _gMir, _gMerge.y, _gMerge.z * sqrt(_gAsp));
            float mLen = length(mQ.xz);
            if (mLen > 0.5 && mLen < 38.0) {
              float mStr = smoothstep(0.04, 0.72, _gMerge.w) * smoothstep(0.10, 0.78, _gWS);
              if (mStr > 0.005) {
                vec3 midBase = mQ * 0.44 + vec3(0.0, 6.4, 0.0);
                vec3 midAnv  = mQ * 0.50 + vec3(0.0, 21.2, 0.0);
                float dMB = sph(q, midBase, 5.2) + (1.0 - mStr) * 13.0;
                float dMA = (length((q - midAnv) / vec3(10.8, 3.4, 6.8)) - 1.0) * 3.4 + (1.0 - mStr) * 15.0;
                d = smin(d, dMB, 4.0);
                d = smin(d, dMA, 3.8);
              }
            }
          }
          /* Dasar kondensasi rata halus persis Style 02 / Cumulonimbus */
          return -smin(-d, p.y - _gSwayC.w, 1.65);
        }

        float ptrOp(float d, vec3 p, vec4 c){
          if (c.w < 0.02) return d;
          /* Mode 0 = Pull lobe, Mode 1 = Part / Carve (lebih ramping & presisi untuk pointerSize 4.5 + klik interaktif!) */
          if (uClDynP.z < 0.5) return smin(d, length(p - c.xyz) - (0.2 + uClDynP.y * 0.46 * c.w), 2.8);
          float dCarve = length((p - c.xyz) * vec3(1.0, 0.46, 1.0)) - (0.78 + uClDynP.y * 0.62 * c.w);
          return -smin(-d, dCarve, 2.5);
        }

        float shapeD(vec3 p){
          vec3 s = p;
          /* Wind shear progresif berbasis ketinggian: subuh tenang tegak, angin laut siang condong lembut, badai menyapu puncak & anvil jauh ke downwind! */
          float hFrac = clamp((p.y - 4.2) / 14.0, 0.0, 1.65);
          float wForce = clamp(uClWindV.z, 0.0, 1.45);
          s.xz -= _gWDirL.xz * (hFrac * hFrac * wForce * 1.75 * _gSwayC.z);
          float swayK = uClDynP.x * _gSwAmp * smoothstep(0.0, 0.38, hFrac);
          float sy = s.y * (0.24 * _gSwFreq);
          float swA = sin(sy + _gSwPh * 0.65 + _gSd * 2.3) * swayK;
          float swB = cos(sy * 0.86 + _gSwPh * 0.48 + _gSd * 1.7) * swayK * 0.60;
          s.x += swA * _gSwayC.x - swB * _gSwayC.y;
          s.z += swA * _gSwayC.y + swB * _gSwayC.x;
          s.y = 4.2 + (s.y - 4.2) * _gSq;
          float lip = clamp(min(_gAsp, 1.0 / sqrt(_gAsp)), 0.86, 1.0);
          float d = shape0(s) * (0.82 * lip);
          if (_gHasPtr > 0 && uClDynP.z > -0.5) {
            d = ptrOp(d, p, _gPtr);
            for (int k = 0; k < 8; k++) d = ptrOp(d, p, _gTr[k]);
          }
          return d;
        }

        /* Sculptural billowing detail folds + physical evaporation erosion (_gEvap):
           DOMAIN NOISE TERKUNCI KE _gSd KONSTAN (HAPUS mix(_gSd, _gStSd, _gWS) yang dulu bikin noise nge-blender 1300x kecepatan angin!) */
        float fullD(vec3 p, float d){
          vec3 q = p - _gWOff + _gSd * 17.0;
          float turbAmp = uClShapeP.w * mix(3.6, 4.1, _gWS);
          if (uClNoiseOn > 0.5) {
            vec3 w3 = texture(uClNoise3D, q * (0.12 / 8.0) + vec3(0.16, 0.89, 0.46)).rgb;
            q += (w3 - 0.5) * turbAmp;
          } else {
            q += (vec3(_vn3(q * 0.12 + 1.3), _vn3(q * 0.12 + 7.1), _vn3(q * 0.12 + 3.7)) - 0.5) * turbAmp;
          }
          vec3 q0 = vec3(q.x * 0.80 + q.z * 0.60, q.y, -q.x * 0.60 + q.z * 0.80);
          vec3 q1 = vec3(q.x * 0.60 - q.y * 0.48 + q.z * 0.64, q.x * 0.48 + q.y * 0.80 + q.z * 0.36, q.z * 0.68);
          /* Hardware-trilinear 64^3 3D noise lookups (28 texels/period -> silky C2 smoothness, ~6x faster than 16x analytic _vn3!) */
          float n0 = uClNoiseOn > 0.5 ? texture(uClNoise3D, q0 * (0.28 / 8.0)).r : _vn3(q0 * 0.28);
          float n1 = uClNoiseOn > 0.5 ? texture(uClNoise3D, q1 * (0.68 / 8.0) + vec3(0.8875, 0.4125, 0.7125)).g : _vn3(q1 * 0.68 + vec3(7.1, 3.3, 5.7));
          float n2 = uClNoiseOn > 0.5 ? texture(uClNoise3D, q * (1.55 / 8.0) + vec3(0.71, 0.43, 0.19)).b : _vn3(q * 1.55 + 3.0);
          float folds = 0.86 * abs(2.0 * n0 - 1.0) + 0.36 * abs(2.0 * n1 - 1.0) + 0.08 * abs(2.0 * n2 - 1.0);
          /* Erosi evaporasi alami saat awan menghilang: tepi luar & celah tipis larut jadi sulur kabut sebelum inti padam! */
          float evapErode = _gEvap > 0.005 ? _gEvap * (1.35 + 3.4 * (1.0 - n0)) : 0.0;
          return d - _gDet * (folds - mix(0.24, 0.34, _gWS)) + evapErode;
        }

        float segDist(vec3 p, vec3 a, vec3 b){
          vec3 ba = b - a;
          float h = clamp(dot(p - a, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
          return length((p - a) - ba * h);
        }

        float densLite(vec3 p){
          vec3 sp = (p - _gWOff * 0.35) * 0.35;
          float nL = uClNoiseOn > 0.5 ? texture(uClNoise3D, sp * (1.0 / 8.0)).r : _vn3(sp);
          return clamp(-shapeD(p) / 3.0 + 0.35, 0.0, 1.0) * (0.6 + 0.8 * nL) * 2.5;
        }

        vec3 rotToLocal(vec3 v, float ca, float sa){
          return vec3(v.x * ca + v.z * sa, v.y, -v.x * sa + v.z * ca);
        }

        void marchOneCloud(
          vec3 ro, vec3 rd, float tScene,
          int cloudIdx, vec4 c, vec4 meta, vec4 st, vec4 anim, vec4 mergeInfo, vec4 extraInfo,
          vec3 trueL, float jC,
          inout vec3 acc, inout float T
        ){
          if (T < 0.03) return;
          _gIdx = cloudIdx;
          _gSwayC = texelFetch(uLobeTex, ivec2(39, cloudIdx), 0);
          float baseY = meta.x, ca = meta.z, sa = meta.w;
          float s = max(c.z / 18.0, 1.0);
          _gSd = meta.y;
          _gWR = st.x;
          _gWS = st.y;
          _gAlpha = st.z;
          _gMir = st.w < 0.0 ? -1.0 : 1.0;
          _gAsp = clamp(abs(st.w), 0.72, 1.28);
          /* Bentuk prosedural unik per awan + evaporasi fisik (_gEvap dari texel 41.x) */
          vec4 clSh = texelFetch(uLobeTex, ivec2(40, cloudIdx), 0);
          vec4 clEv = texelFetch(uLobeTex, ivec2(41, cloudIdx), 0);
          _gSq = clamp(clSh.x, 0.65, 2.55);
          _gDens = clamp(clSh.y, 0.10, 2.80);
          _gEdge = clamp(clSh.z, 0.40, 2.95);
          _gDet = clamp(clSh.w, 0.20, 1.48);
          _gEvap = clamp(clEv.x, 0.0, 1.0);
          _gSwAmp = clamp(extraInfo.y, 0.35, 1.85);
          _gSwFreq = clamp(extraInfo.z, 0.65, 1.55);
          _gStSd = extraInfo.w;
          _gSwPh = anim.w;
          _gMerge = mergeInfo;

          vec3 O = vec3(c.x, baseY, c.y);
          // World-space pressure fronts converted once per cloud. No pointer state mutation.
          vec3 airLocal[2];
          bool disturbed = max(uAirPower.x, uAirPower.y) > 0.;
          if (disturbed) {
            for (int j=0; j<2; ++j)
              airLocal[j] = rotToLocal(uAirPulse[j].xyz - O, ca, sa) / s + vec3(0.,4.2,0.);
          }
          // A rising plume punches through this cloud, shoves it aside and lifts
          // it, and the spreading umbrella drives it outward at its own level.
          vec3 plumeL[4];
          for (int j=0; j<4; ++j) {
            if (uPlume[j].w <= 0.) break;
            plumeL[j] = rotToLocal(vec3(uPlume[j].x, 0., uPlume[j].y) - O, ca, sa) / s;
          }
          vec3 clearL = uAirClearP.z > 0. ? rotToLocal(vec3(uAirClear.x, 0., uAirClear.z) - O, ca, sa) / s : vec3(0.);
          vec3 mTipL = uMeteorEntryK.x > .005 ? rotToLocal(uMeteorEntryPos.xyz - O, ca, sa) / s + vec3(0., 4.2, 0.) : vec3(0.);
          vec3 mDirL = uMeteorEntryK.x > .005 ? rotToLocal(uMeteorEntryDir.xyz, ca, sa) : vec3(0., -1., 0.);
          vec3 roL = rotToLocal(ro - O, ca, sa) / s + vec3(0.0, 4.2, 0.0);
          vec3 rdL = rotToLocal(rd, ca, sa);
          vec3 lL  = rotToLocal(trueL, ca, sa);
          _gWDirL  = rotToLocal(vec3(uClWindV.x, 0.0, uClWindV.y), ca, sa);
          _gWOff   = rotToLocal(vec3(anim.x, 0.0, anim.y), ca, sa) + vec3(0.0, anim.z, 0.0);

          vec3 bMin, bMax;
          cloudBounds(_gWS, _gMerge, bMin, bMax);
          vec2 hit = boxHit(roL, rdL, bMin, bMax);
          float tSceneL = tScene / s;
          float tStart = max(hit.x, 0.0);
          float tEnd = min(hit.y, tSceneL);
          if (tEnd <= tStart + 0.1) return;
          loadCloudLobes(cloudIdx, smoothstep(0.0, 0.94, _gWS));

          /* Transform active pointer + 8 trail stamps ONCE per hit cloud (skip completely if pointer is far!) */
          _gHasPtr = 0;
          _gPtr = vec4(0.0);
          if (uClDynP.z > -0.5) {
            vec3 pl0 = rotToLocal(uClPtr.xyz - O, ca, sa) / s + vec3(0.0, 4.2, 0.0);
            pl0.y = clamp(pl0.y, 6.2, mix(11.8, 17.5, _gWS));
            if (uClPtr.w > 0.02 && abs(pl0.x) < 42.0 && abs(pl0.z) < 32.0) {
              _gPtr = vec4(pl0, uClPtr.w);
              _gHasPtr = 1;
            }
            for (int k = 0; k < 8; k++) {
              vec4 ts = uClTrail[k];
              if (ts.w > 0.02) {
                vec3 tl = rotToLocal(ts.xyz - O, ca, sa) / s + vec3(0.0, 4.2, 0.0);
                tl.y = clamp(tl.y, 6.2, mix(11.8, 17.5, _gWS));
                if (abs(tl.x) < 42.0 && abs(tl.z) < 32.0) {
                  _gTr[k] = vec4(tl, ts.w);
                  _gHasPtr = 1;
                } else {
                  _gTr[k] = vec4(0.0);
                }
              } else {
                _gTr[k] = vec4(0.0);
              }
            }
          }

          /* Kerapatan & Palet Fisik:
             - Awan Hujan (_gWR / uOvercastK): onset cepat (smoothstep 0.04..0.62) -> puncak abu-perak dingin mendung & perut slate basah gelap kontras lawan Cerah!
             - Awan Badai (_gWS): Cumulonimbus padat tinggi (effDens 2.0x+), perut charcoal-gunmetal berat & puncak perak kontras! */
          float ovCloud  = clamp(max(_gWR, uOvercastK * 0.78), 0.0, 1.0);
          float rainDark = smoothstep(0.04, 0.62, ovCloud);
          float rainOnly = clamp(rainDark * (1.0 - _gWS * 0.78), 0.0, 1.0);
          float heavyWx  = clamp(max(rainDark * 0.90, _gWS), 0.0, 1.0);
          float effDens  = _gDens * (1.0 + 0.48 * rainDark + 0.88 * _gWS);

          vec3 greyL  = vec3(dot(uClLCol, vec3(0.299, 0.587, 0.114)));
          vec3 greyAT = vec3(dot(uClAmbT, vec3(0.299, 0.587, 0.114)));
          vec3 greyAB = vec3(dot(uClAmbB, vec3(0.299, 0.587, 0.114)));
          /* Awan Hujan Deras Jakarta -> puncak abu-perak dingin mendung (0.37..0.43), perut slate gelap sarat air (0.16..0.21)! */
          vec3 rainLCol = mix(uClLCol, greyL  * vec3(0.37, 0.39, 0.43), rainOnly * (1.0 - uNight * 0.55) * 0.96);
          vec3 rainAT   = mix(uClAmbT, greyAT * vec3(0.35, 0.38, 0.43), rainOnly * (1.0 - uNight * 0.55) * 0.96);
          vec3 rainAB   = mix(uClAmbB, greyAB * vec3(0.16, 0.18, 0.22), rainOnly * (1.0 - uNight * 0.55) * 0.98);
          /* Awan Badai -> puncak perak-abu terang kena matahari kontras tajam lawan perut charcoal-gunmetal gelap! */
          vec3 stLMul  = mix(vec3(0.74, 0.77, 0.82), vec3(0.92, 1.04, 1.30), uNight);
          vec3 stATMul = mix(vec3(0.46, 0.50, 0.56), vec3(0.88, 1.00, 1.24), uNight);
          vec3 stABMul = mix(vec3(0.15, 0.17, 0.21), vec3(0.88, 0.82, 0.78), uNight);
          vec3 lCol  = mix(rainLCol, greyL  * stLMul,  _gWS * (1.0 - uNight * 0.65)) * mix(vec3(1.0), stLMul,  _gWS * uNight * 0.65);
          vec3 ambT  = mix(rainAT,   greyAT * stATMul, _gWS * (1.0 - uNight * 0.65)) * mix(vec3(1.0), stATMul, _gWS * uNight * 0.65);
          vec3 ambB  = mix(rainAB,   greyAB * stABMul, _gWS * (1.0 - uNight * 0.65)) * mix(vec3(1.0), stABMul, _gWS * uNight * 0.65);
          vec3 greyHz = vec3(dot(uClHazeCol, vec3(0.299, 0.587, 0.114)));
          vec3 hazeC = mix(uClHazeCol, greyHz * vec3(0.40, 0.43, 0.48), heavyWx * (1.0 - uNight * 0.55));

          float cosA = dot(rdL, lL);
          float ph = mix(hgN(cosA, -0.2), hgN(cosA, 0.62), mix(0.40, 0.48, uNight));
          float celLow = 1.0 - smoothstep(0.10, 0.68, trueL.y);
          vec2 lHor = normalize(lL.xz + vec2(1e-5, 0.0));

          /* Kanal Petir Volumetrik 3D: dari mahkota anvil (flashA) turun ke titik keluar perut awan (flashB)! */
          vec3 flashA  = uFlash  > 0.01 ? (rotToLocal(uFlashPos  - O, ca, sa) / s + vec3(0.0, 4.2, 0.0)) : vec3(0.0);
          vec3 flashB  = uFlash  > 0.01 ? (rotToLocal(uFlashEnd  - O, ca, sa) / s + vec3(0.0, 4.2, 0.0)) : vec3(0.0);
          vec3 flash2L = uFlash2 > 0.01 ? (rotToLocal(uFlash2Pos - O, ca, sa) / s + vec3(0.0, 4.2, 0.0)) : vec3(0.0);
          float cityGlow = 0.0;
          if (uNight > 0.04) {
            vec2 suvC = clamp((c.xy - uMapXf.xy) / max(uMapXf.zw, vec2(1.0)), 0.0, 1.0);
            cityGlow = texture2D(uLampTex, suvC).r;
          }

          /* Exposure awan konsisten: Cerah siang 0.92, Hujan deras mendung ~0.52, Badai siang ~0.62 (puncak terang, perut tetap gelap!), Malam 0.30..0.50 */
          float wxExpMul = mix(1.0, mix(0.52, 0.62, _gWS), heavyWx * (1.0 - uNight * 0.62));
          float clExp = mix(0.92, clamp(uClLightP.z, 0.30, 0.50), uNight) * wxExpMul;

          /* 2-Phase Adaptive Surface March: fast empty-air skip + 1-step surface bisection + fine interior crust step
             -> eliminates horizontal pancake slicing completely while keeping total shaded steps lean! */
          float rayLen = tEnd - tStart;
          float baseStep = mix(0.76, 0.58, smoothstep(0.35, 1.0, uZoom));
          float coarseStep = max(baseStep, rayLen / max(uClSteps * 0.90, 22.0));
          float fineStep = min(coarseStep, mix(0.76, 0.60, smoothstep(0.35, 1.0, uZoom)));
          float effEdge = mix(_gEdge, clamp(_gEdge * 0.92, 1.08, 1.64), _gWS) * (1.0 + _gEvap * 0.45);
          float extK = mix(0.74, 1.14, _gWS) * (1.0 + 0.24 * rainOnly);
          float t = tStart + jC * fineStep;
          bool inCloud = false;
          float prevStep = coarseStep;
          int maxSteps = int(clamp(uClSteps + _gWS * 8.0, ${CFG.mobileLite ? '14.0' : '22.0'}, ${CFG.mobileLite ? '24.0' : '36.0'}));
          for (int i = 0; i < 36; i++) {
            if (i >= maxSteps || t > tEnd || T < 0.04) break;
            vec3 p = roL + rdL * t;
            float airLight = 0., airDensity = 1.;
            if (disturbed) for (int j=0; j<2; ++j) {
              if (uAirPower[j] <= 0.) continue;
              vec3 radial = (p - airLocal[j]) * s;
              float dist = max(1.,length(radial)), radius = uAirPulse[j].w;
              float behind = radius - dist;
              float strength = uAirPower[j] * (1. - smoothstep(140.,1350.,radius));
              float crest = 1. - smoothstep(0.,56.,abs(behind));
              float wake = smoothstep(-14.,52.,behind) * (1. - smoothstep(52.,460.,behind));
              p -= radial * (strength * (34.*crest + 48.*wake) / (dist*s));
              airDensity *= max(.06,1. + strength * (.55*crest - .86*wake));
              airLight += strength * (6.2 * exp(-radius*.012 - dist*.0045) + .35*crest);
            }
            // Supersonic 3D meteor entry punch-through: oblique Mach-cone tunnel,
            // perpendicular radial cloud shove, forward momentum drag, condensation rim
            // and hot plasma internal cloud illumination.
            if (uMeteorEntryK.x > .005 && uMeteorEntryK.y > 1.) {
              vec3 rel = (p - mTipL) * s;
              float back = -dot(rel, mDirL);
              if (back > -80. && back < uMeteorEntryK.y + 80.) {
                float along = clamp(back, 0., uMeteorEntryK.y);
                vec3 perp = rel + mDirL * along;
                float dist = max(1., length(perp));
                float wakeAge = uMeteorEntryDir.w;
                float orgM = _vn3(p * .085 + vec3(wakeAge * .18));
                float coneR = (uMeteorEntryPos.w * (2.6 + .11 * min(along, 750.) * (.6 + .5 * uMeteorEntryK.z)) + 15. * wakeAge) * (.82 + .36 * orgM);
                float hole = (1. - smoothstep(coneR * .48, coneR * 1.05, dist)) * smoothstep(-35., 18., back);
                float _mRim = (dist - coneR * 1.08) / max(16., coneR * .38);
                float rim = exp(-_mRim * _mRim) * smoothstep(-30., 20., back);
                float kM = uMeteorEntryK.x * exp(-wakeAge / 28.);
                p -= (perp / dist) * (kM * (rim * (42. + 36. * uMeteorEntryK.z) + hole * 26.) / s);
                p -= mDirL * (kM * (rim * 18. + hole * 14.) / s);
                airDensity *= max(.04, 1. - .96 * hole * min(1., kM)) * (1. + .52 * rim * min(1.2, kM));
                // Plasma bow-shock glow illuminates surrounding cloud billows from inside.
                if (uMeteorEntryK.w > .01) {
                  float headD = length(rel);
                  airLight += uMeteorEntryK.w * 4.8 * exp(-headD / max(55., uMeteorEntryPos.w * 6.5));
                }
              }
            }
            for (int j=0; j<4; ++j) {
              if (uPlume[j].w <= 0.) break;
              float wy = (p.y - 4.2) * s + baseY;
              vec2 rq = (p.xz - plumeL[j].xz) * s;
              float dq = max(1., length(rq));
              // Droplets mix and evaporate unevenly: an organic edge, not a disc.
              float org = _vn3(p * .11 + vec3(uPlume[j].w * 3.1));
              float rad = uPlume[j].z * (.75 + .5 * org);
              float risen = 1. - smoothstep(uPlumeTop[j].x - 40., uPlumeTop[j].x + 60., wy);
              float core = (1. - smoothstep(rad * .6, rad * 1.2, dq)) * risen * uPlume[j].w;
              float ring = exp(-pow(abs(dq - rad * 1.45) / max(1.,rad * .9), 2.)) * risen * uPlume[j].w;
              float umbra = uPlumeTop[j].w * exp(-pow(abs(wy - uPlumeTop[j].z) / max(30., uPlumeTop[j].y * .22), 2.))
                * (1. - smoothstep(uPlumeTop[j].y * .8, uPlumeTop[j].y * 1.9, dq));
              p.xz -= (rq / dq) * ((ring * (22. + 30. * org) + umbra * uPlumeTop[j].y * .45) / s);
              vec2 tangent = vec2(-rq.y,rq.x)/dq;
              p.xz += tangent*(org-.5)*(ring+umbra)*rad*.58/s;
              p.y -= (ring*(16.+28.*org) + umbra*44. + core*32.)/s;
              airLight += (ring+.4*core)*.26;
              airDensity *= max(.04, 1. - .94 * core) * (1. + .35 * ring);
            }
            // Atmospheric shock: compression heating evaporates the droplets
            // it overruns. Where the shell (a sphere about the burst) cuts
            // this layer it opens a hole that grows with the shell, rims the
            // air it shoved aside, then mixes back in from a ragged edge.
            if (uAirClearP.z > 0.) {
              float wy = (p.y - 4.2) * s + baseY, dh = wy - uAirClear.y;
              vec2 rq = (p.xz - clearL.xz) * s;
              float dq = max(1., length(rq));
              float org = _vn3(p * .06 + vec3(uAirClearP.w));
              float edge = sqrt(max(0., uAirClear.w * uAirClear.w - dh * dh)) * uAirClearP.y * (.84 + .3 * org);
              float hole = 1. - smoothstep(edge * .8, edge, dq);
              float _cRim = (dq - edge) / max(18., edge * .16);
              float rim = exp(-_cRim * _cRim) * step(1., edge);
              p.xz -= (rq / dq) * rim * uAirClearP.z * min(90., edge * .12) / s;
              airDensity *= (1. - .985 * hole * uAirClearP.z) * (1. + .4 * rim * uAirClearP.z);
            }
            float cd = shapeD(p);
            if (cd > 2.8) {
              inCloud = false;
              float ds = max(cd * 0.82, coarseStep * 1.25);
              t += ds;
              prevStep = ds;
              continue;
            }
            float d = fullD(p, cd);
            float nEdge = uClNoiseOn > 0.5 ? texture(uClNoise3D, p * (0.09 / 8.0)).g : _vn3(p * 0.09);
            float w = mix(0.58, 1.95, nEdge) * effEdge;
            vec3 bDist = min(p - bMin, bMax - p);
            float boxFade = smoothstep(0.0, 3.0, min(bDist.x, min(bDist.y, bDist.z)));
            float dens = pow(clamp(-d / max(w, 0.08), 0.0, 1.0), mix(1.04, 1.14, _gWS)) * mix(3.35, 4.35, _gWS) * effDens * boxFade * airDensity;
            if (dens > 0.02) {
              if (!inCloud && prevStep > fineStep * 1.18) {
                t = max(tStart, t - min(prevStep * 0.50, coarseStep * 0.70));
                inCloud = true;
                prevStep = fineStep;
                continue;
              }
              inCloud = true;
              /* Crisp directional normal at 0.95 + combined near/deep sun self-shadow (sculpted cauliflower depth at 2-3x shapeD!) */
              vec3 pl = p + lL * 0.95;
              float cdL = shapeD(pl);
              float ndl = clamp((cdL - cd) / 0.95, -1.0, 1.0);
              float diff = pow(clamp(ndl * 0.55 + 0.45, 0.0, 1.0), 1.55);
              float nNearL = uClNoiseOn > 0.5 ? texture(uClNoise3D, (pl - _gWOff * 0.35) * (0.35 / 8.0)).r : _vn3((pl - _gWOff * 0.35) * 0.35);
              float dNearL = clamp(-cdL / 3.0 + 0.35, 0.0, 1.0) * (0.6 + 0.8 * nNearL) * 2.5;
              float dDeep1 = densLite(p + lL * 2.45);
              float L;
              if (uClShSteps >= 2.5 || (uClShSteps >= 1.5 && heavyWx > 0.15)) {
                L = (dNearL * 0.35 + dDeep1 * 0.85 + densLite(p + lL * 4.8)) * 1.72;
              } else {
                L = dNearL * 0.75 + dDeep1 * 3.05;
              }
              /* Self-shadow & absorption fisik kuat pada awan hujan & badai -> perut hujan gelap dramatis, puncak anvil tetap bercahaya perak! */
              float shadow = exp(-L * mix(0.55, 1.02, heavyWx) * min(effDens, 3.0));
              float multiScat = (0.36 * exp(-L * 0.22) + 0.14 * exp(-L * 0.08)) * mix(1.0, 0.34, heavyWx);
              float pw = 1.0 - exp(-dens * 2.5);
              float h01 = smoothstep(4.0, mix(15.0, 22.5, _gWS), p.y);
              float nCr = uClNoiseOn > 0.5 ? texture(uClNoise3D, (p - _gWOff) * (0.26 / 8.0)).r : _vn3((p - _gWOff) * 0.26);
              float crease = smoothstep(0.06, 0.62, abs(2.0 * nCr - 1.0));
              float baseAO = mix(0.62, mix(0.28, 0.20, _gWS), heavyWx);
              float ao = (1.0 - mix(0.30, 0.52, heavyWx) * clamp(-d / 5.5, 0.0, 1.0)) * mix(baseAO, 1.0, smoothstep(4.0, 14.5, p.y)) * mix(0.74, 1.0, crease);
              float pRad = length(p.xz);
              float azDot = dot(p.xz / max(pRad, 2.5), lHor) * smoothstep(1.2, 10.5, pRad);
              float azFace = clamp(azDot * 0.5 + 0.5, 0.0, 1.0);
              vec3 azAmbTint = mix(
                mix(vec3(0.76, 0.85, 1.04), vec3(1.16, 1.07, 0.94), azFace),
                mix(vec3(0.66, 0.74, 0.92), vec3(1.24, 1.36, 1.62), azFace),
                uNight
              );
              /* Matikan suntikan tint biru/warm pada awan hujan/badai agar tetap slate-gray bersih! */
              float azTintW = (0.48 + 0.52 * celLow) * (1.0 - heavyWx * 0.72 * (1.0 - uNight * 0.5));
              vec3 amb = mix(ambB, ambT, h01) * ao * mix(vec3(1.0), azAmbTint, azTintW) + hazeC * mix(0.16, 0.08, heavyWx) * (1.0 - h01);
              float edgeThin = smoothstep(-2.4, -0.05, d) * (1.0 - pw * 0.65);
              float azRim = smoothstep(0.36, 0.96, azFace) * edgeThin * (0.40 + 0.85 * celLow) * (0.35 + 0.65 * shadow);
              float dirMod = mix(0.72, 1.24, azFace);
              float rainSheen = mix(1.0, 0.36, heavyWx);
              vec3 S = lCol * (shadow * (diff * 1.05 * dirMod + ph * 0.52 * rainSheen * (0.6 + 0.8 * pw)) + multiScat + azRim * 0.78 * rainSheen) + amb;
              if (uNight > 0.04) {
                S += vec3(0.95, 0.56, 0.24) * (0.14 + 0.85 * cityGlow) * (1.0 - h01 * 0.72) * uNight * (0.55 + 0.45 * ovCloud + 0.65 * _gWS);
              }
              /* Terapkan exposure awan SEBELUM volumetric internal lightning agar kilatan memancar tajam dari dalam di Pagi/Siang/Sore/Malam! */
              S = S * clExp + vec3(1.,.45,.15) * airLight;
              if (uFlash > 0.01) {
                /* Volumetric In-Cloud Lightning 3-Lapis Halus (silky backlit translucency, nol pola voxel kotak!): */
                float dSeg = segDist(p, flashA, flashB);
                float dExit = length(p - flashB);
                float optBacklit = smoothstep(-5.2, -0.2, d) * (0.55 + 0.45 * crease);
                float coreCh = exp(-dSeg * 0.26);
                float sheetG = exp(-dSeg * max(uFlashP.x, 0.032));
                float exitG  = exp(-dExit * 0.15) * (1.0 - h01 * 0.65);
                float stVis  = (0.42 + 0.58 * _gWS) * mix(1.02, 1.48, uNight);
                vec3 vFlash = uFlashCoreCol * (coreCh * 2.10 + exitG * 1.45)
                            + uFlashCol * sheetG * (0.95 + 1.35 * optBacklit) * (1.12 - h01 * 0.42);
                S += vFlash * uFlash * stVis;
              }
              if (uFlash2 > 0.01) {
                float d2 = length(p - flash2L);
                float optBacklit2 = smoothstep(-5.2, -0.2, d) * (0.55 + 0.45 * crease);
                float fGlow2 = exp(-d2 * max(uFlash2P.x, 0.032));
                S += uFlash2Col * uFlash2 * fGlow2 * (0.92 + 1.15 * optBacklit2) * (1.08 - h01 * 0.45) * (0.40 + 0.60 * _gWS) * mix(0.90, 1.42, uNight);
              }
              float dFade = smoothstep(0.0, 2.2, tSceneL - t);
              float a = (1.0 - exp(-dens * fineStep * extK)) * dFade * _gAlpha;
              acc += T * a * S;
              T *= 1.0 - a;
              t += fineStep;
              prevStep = fineStep;
            } else {
              /* Release inCloud once clear of cloud surface so rays passing under a storm anvil sprint across the air gap to hit the lower rain shelf & coalescence bridge! */
              if (d > 0.35) inCloud = false;
              float ds = inCloud ? (fineStep * 1.15) : clamp(d * 0.72 + fineStep * 0.65, fineStep, coarseStep);
              t += ds;
              prevStep = ds;
            }
          }
        }

        void main(){
          float sceneD = texture2D(tDepth, vUv).r;
          // Cirrus has its own target. Rain still needs its independent cell tests.
          if (uCloudViewMask == 0 && uRainOn <= 0.02) { gl_FragColor = vec4(0.0); return; }
          if (uOpacity < 0.004 && uVeilK < 0.01 && uRainOn < 0.02) { gl_FragColor = vec4(0.0); return; }

          vec3 ro = _wfd(vUv, mix(0.0, 1.0, uRevZ));
          vec3 pMidW = _wfd(vUv, 0.5);
          vec3 rd = normalize(pMidW - ro);
          bool hitSc = uRevZ > 0.5 ? (sceneD > 0.00004) : (sceneD < 0.9992);
          vec3 Pg = hitSc ? _wfd(vUv, sceneD) : vec3(0.0);
          float tScene = hitSc ? length(Pg - ro) : 1e6;

          vec3 trueL = normalize(uClSun);
          float fwd = max(dot(rd, trueL), 0.0);
          float fwd2 = fwd * fwd, fwd3 = fwd2 * fwd, fwd4 = fwd2 * fwd2;
          float lowSun = (1.0 - smoothstep(-0.02, 0.48, uSunTrue.y)) * smoothstep(-0.14, 0.01, uSunTrue.y);
          float lowMoon = (1.0 - smoothstep(-0.02, 0.52, uMoonTrue.y)) * smoothstep(-0.14, 0.02, uMoonTrue.y) * uNight;
          /* Post-TAA static blue-noise-like IGN (0 temporal speckle/boiling; dihaluskan oleh bilateral upsample di blitMat!) */
          float jC = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

          /* ================= 1) AWAN VOLUMETRIK STYLE 02 + CUMULONIMBUS (ELLIPSOID CULL + 8-SLOT CENTER-DEPTH SORT -> NOL EVICTION & NOL GARIS POTONG!) ================= */
          vec3 cumCol = vec3(0.0);
          float cumAlpha = 0.0;
          if (uCumOn > 0.5 && uOpacity > 0.004) {
            int hIdx[8];
            float hT[8];
            int nHit = 0;

            for (int i = 0; i < 12; i++) {
              if ((uCloudViewMask & (1 << i)) == 0) continue;
              vec4 c = uCl[i];
              vec4 st = uClState[i];
              if (c.z < 1.0 || st.z < 0.01) continue;
              vec4 meta = uClMeta[i];
              vec4 mg = uClMerge[i];
              float s = max(c.z / 18.0, 1.0);
              vec3 O = vec3(c.x, meta.x, c.y);
              vec3 roL = rotToLocal(ro - O, meta.z, meta.w) / s + vec3(0.0, 4.2, 0.0);
              vec3 rdL = rotToLocal(rd, meta.z, meta.w);
              vec3 hbMin, hbMax;
              cloudBounds(st.y, mg, hbMin, hbMax);
              vec2 hit = boxHit(roL, rdL, hbMin, hbMax);
              float tEnter = max(hit.x, 0.0) * s;
              float tExit  = min(hit.y * s, tScene);
              if (tExit > tEnter + 0.5) {
                /* Tolak sudut kosong AABB lewat uji elipsoid ketat (buang >45% sudut hampa tanpa memotong awan asli!) */
                vec3 eCen = 0.5 * (hbMin + hbMax);
                vec3 eInv = 1.0 / max(0.5 * (hbMax - hbMin), vec3(1.0));
                vec3 eo = (roL - eCen) * eInv;
                vec3 ed = rdL * eInv;
                float eb = dot(eo, ed);
                float ea = max(dot(ed, ed), 1e-6);
                float eMinD2 = dot(eo, eo) - (eb * eb) / ea;
                if (eMinD2 > 1.08) continue;

                vec3 cMid = vec3(c.x, meta.x + mix(6.5, 11.0, st.y) * s, c.y);
                float tSort = dot(cMid - ro, rd);
                /* Insertion sort ke 8 slot (nol eviction saat 5-8 awan berdekatan, early-out otomatis lewat T <= 0.03!) */
                if (nHit < 8) {
                  int pos = nHit;
                  for (int k = 7; k >= 0; k--) {
                    if (k < nHit && tSort < hT[k]) {
                      hT[k + 1] = hT[k];
                      hIdx[k + 1] = hIdx[k];
                      pos = k;
                    }
                  }
                  hT[pos] = tSort;
                  hIdx[pos] = i;
                  nHit++;
                } else if (tSort < hT[7]) {
                  int pos = 7;
                  for (int k = 6; k >= 0; k--) {
                    if (tSort < hT[k]) {
                      hT[k + 1] = hT[k];
                      hIdx[k + 1] = hIdx[k];
                      pos = k;
                    }
                  }
                  hT[pos] = tSort;
                  hIdx[pos] = i;
                }
              }
            }

            if (nHit > 0) {
              float T = 1.0;
              vec3 acc = vec3(0.0);
              /* Count only clouds that actually absorb light; honor CFG.cloudMaxPerPx (never override uClMaxHit=2 back to 3!) */
              int maxDrawn = int(clamp(uClMaxHit, 1.0, 6.0));
              int drawn = 0;
              for (int ci = 0; ci < 8; ci++) {
                if (ci >= nHit || drawn >= maxDrawn || T <= 0.03) break;
                int id = hIdx[ci];
                float prevT = T;
                marchOneCloud(ro, rd, tScene, id, uCl[id], uClMeta[id], uClState[id], uClAnim[id], uClMerge[id], uClExtra[id], trueL, jC, acc, T);
                if (T < prevT - 0.02) drawn++;
              }
              cumAlpha = 1.0 - T;
              if (cumAlpha > 0.002) {
                vec3 pRef = ro + rd * (hT[0] + 60.0);
                float atmK = smoothstep(750.0, 3800.0, length(pRef.xz - uCamXZ)) * clamp(uClLightP.y, 0.0, 2.0);
                vec3 hz = uSkyHorCol * mix(1.10, clamp(uClLightP.z, 0.30, 0.50) * 1.45, uNight);
                acc = mix(acc, hz * cumAlpha, clamp(atmK * 0.36, 0.0, 0.45));
                cumAlpha *= 1.0 - clamp(atmK * 0.18, 0.0, 0.25);
                if (uCDbg > 0.5) acc = vec3(cumAlpha, uClState[hIdx[0]].x, uClState[hIdx[0]].y) * cumAlpha;
                cumCol = acc * uOpacity;
                cumAlpha = clamp(cumAlpha * uOpacity, 0.0, 0.99);
              }
            }
          }

          /* ================= 1B) TIRAI HUJAN VOLUMETRIK 3D (TERKUNCI KETAT 1:1 KE PERUT AWAN, 3D SLAB SOFT-ENVELOPE TANPA POTONGAN DIAGONAL!) ================= */
          vec3 rainVCol = vec3(0.0);
          float rainVA = 0.0;
          if (uRainOn > 0.02 && abs(rd.y) > 0.02) {
            float topMax = uClY + 24.0;
            float taR = (0.0 - ro.y) / rd.y, tbR = (topMax - ro.y) / rd.y;
            float t0R = max(0.0, min(taR, tbR)), t1R = min(tScene, max(taR, tbR));
            if (t1R > t0R + 3.0) {
              vec3 pRefR = ro + rd * (0.5 * (t0R + t1R));
              vec4 hr0 = vec4(0.0), hr1 = vec4(0.0), hr2 = vec4(0.0);
              vec3 ha0 = vec3(1.0, 0.0, 1.0), ha1 = vec3(1.0, 0.0, 1.0), ha2 = vec3(1.0, 0.0, 1.0);
              float hb0 = uClY, hb1 = uClY, hb2 = uClY;
              int nRain = 0;
              for (int i = 0; i < 8; i++) {
                vec4 rc = uRainCell[i];
                if (rc.w < 0.04) continue;
                vec2 dpR = pRefR.xz - rc.xy;
                float rLim = rc.z * 1.90 + 140.0;
                if (dot(dpR, dpR) < rLim * rLim) {
                  float by = uClMeta[i].x - 8.0;
                  vec3 ha = vec3(uClMeta[i].z, uClMeta[i].w, clamp(abs(uClState[i].w), 0.78, 1.24));
                  if (nRain == 0) { hr0 = rc; hb0 = by; ha0 = ha; nRain = 1; }
                  else if (nRain == 1) { hr1 = rc; hb1 = by; ha1 = ha; nRain = 2; }
                  else if (nRain == 2) { hr2 = rc; hb2 = by; ha2 = ha; nRain = 3; break; }
                }
              }
              if (nRain > 0) {
                const int RSTEPS = 10;
                float dtR = (t1R - t0R) / float(RSTEPS);
                float jR = fract(jC + 0.381966);
                vec2 wDirR = normalize(uWind.xy + vec2(1e-4, 0.0));
                float rTrans = 1.0, stPeak = 0.0;
                for (int s = 0; s < RSTEPS; s++) {
                  if (rTrans < 0.08) break;
                  float ts = t0R + (float(s) + jR) * dtR;
                  vec3 p = ro + rd * ts;
                  vec2 dP = min(p.xz - uMapXf.xy, (uMapXf.xy + uMapXf.zw) - p.xz);
                  float slabR = smoothstep(0.0, 145.0, min(dP.x, dP.y));
                  if (slabR < 0.01) continue;
                  float softHit = smoothstep(0.0, 24.0, tScene - ts);
                  float curSwirl = 1.0;
                  vec3 pEff = p;
                  if (uClPtr.w > 0.02) {
                    vec2 dcR = p.xz - uClPtr.xz;
                    float ldR = length(dcR);
                    float prR = max(uClPtrRad, 14.0);
                    float hR = smoothstep(prR * 0.18, prR * 1.10, ldR);
                    pEff.xz += (dcR / max(ldR, 1.0)) * (1.0 - hR) * uClPtr.w * 20.0;
                    curSwirl = mix(1.0, 0.35 + 0.65 * hR, uClPtr.w * 0.72);
                  }
                  float rDens = 0.0, stMax = 0.0;
                  for (int k = 0; k < 3; k++) {
                    if (k >= nRain) break;
                    vec4 rc = k == 0 ? hr0 : (k == 1 ? hr1 : hr2);
                    float topR = k == 0 ? hb0 : (k == 1 ? hb1 : hb2);
                    vec3 ha = k == 0 ? ha0 : (k == 1 ? ha1 : ha2);
                    if (pEff.y > topR + 2.0) continue;
                    float isSt = clamp(max(uStormK, smoothstep(0.95, 1.25, rc.w)), 0.0, 1.0);
                    float fallF = clamp((topR - pEff.y) / max(topR, 1.0), 0.0, 1.0);
                    vec2 adv = wDirR * (fallF * fallF * mix(22.0, 56.0, isSt));
                    float outF = 1.0 - smoothstep(0.0, 48.0, pEff.y);
                    float radEff = rc.z * (0.78 + isSt * 0.12 * outF);
                    vec2 dpE = (pEff.xz - adv) - rc.xy;
                    vec2 dpL = vec2(dpE.x * ha.x + dpE.y * ha.y, -dpE.x * ha.y + dpE.y * ha.x);
                    dpL.x /= ha.z; dpL.y *= sqrt(ha.z);
                    float dCell = length(dpL) / max(radEff, 1.0);
                    if (dCell >= 1.02) continue;
                    float radB = max(1e-4, 1.0 - dCell * 0.94);
                    float radial = mix(radB * sqrt(radB), radB * pow(radB, 0.30), isSt);
                    float topJoin = 1.0 - smoothstep(topR - 58.0, topR, pEff.y);
                    vec3 pSh = vec3((pEff.x - adv.x) * 0.028, pEff.y * 0.0075 + uTime * mix(1.15, 2.45, isSt), (pEff.z - adv.y) * 0.028);
                    float sN0 = uClNoiseOn > 0.5 ? texture(uClNoise3D, pSh * (1.0 / 8.0)).r : _vn3(pSh);
                    float sN1 = uClNoiseOn > 0.5 ? texture(uClNoise3D, (pSh * 2.3 + vec3(7.1, uTime * 1.4, 3.7)) * (1.0 / 8.0)).g : _vn3(pSh * 2.3 + vec3(7.1, uTime * 1.4, 3.7));
                    float sheetN = sN0 * 0.62 + sN1 * 0.38;
                    float gustWave = 1.0 + isSt * 0.48 * sin(dot(pEff.xz, wDirR) * 0.022 - uTime * 3.4 + sheetN * 3.0);
                    float curtain = radial * topJoin * smoothstep(0.24, 0.78, sheetN) * clamp(rc.w, 0.0, 1.30) * gustWave;
                    /* Ground-impact splash mist skirt (0..26m) subtle enough to keep 20m close-up blacks deep & crisp! */
                    float groundSkirt = exp(-max(pEff.y, 0.0) / 24.0) * radial * clamp(rc.w, 0.0, 1.25) * (0.20 + 0.14 * isSt);
                    rDens += (curtain + groundSkirt) * softHit * slabR * mix(0.74, 0.92, isSt) * curSwirl;
                    stMax = max(stMax, isSt);
                  }
                  if (rDens < 0.008) continue;
                  vec3 dayR = mix(mix(uShadeCol * 0.90, uCloudCol * 0.78, 0.36), uShadeCol * vec3(0.44, 0.50, 0.64), stMax);
                  vec3 cR = dayR + uCloudCol * fwd4 * 0.24 * (1.0 - stMax * 0.48) * (1.0 - uNight);
                  if (uNight > 0.04) {
                    vec2 suvR = clamp((p.xz - uMapXf.xy) / max(uMapXf.zw, vec2(1.0)), 0.0, 1.0);
                    float lampR = texture2D(uLampTex, suvR).r * exp(-max(p.y, 0.0) / 58.0);
                    vec3 nightR = vec3(0.18, 0.25, 0.40) * (0.42 + 0.35 * (1.0 - stMax)) + vec3(0.92, 0.54, 0.22) * (0.06 + 0.92 * lampR) * 0.62;
                    cR = mix(cR, nightR, uNight * 0.94);
                  }
                  if (uFlash > 0.01) {
                    cR += uFlashCol * uFlash * exp(-length(p - uFlashPos) / max(uFlashP.z, 180.0)) * mix(0.65, 0.95, uNight);
                  }
                  if (uFlash2 > 0.01) {
                    cR += uFlash2Col * uFlash2 * exp(-length(p - uFlash2Pos) / max(uFlash2P.z, 180.0)) * mix(0.55, 0.85, uNight);
                  }
                  float stepRA = 1.0 - exp(-rDens * dtR * mix(0.0108, 0.0138, stMax));
                  rainVCol += cR * stepRA * rTrans;
                  rTrans *= (1.0 - stepRA);
                  stPeak = max(stPeak, stMax);
                }
                float rainZoomF = mix(1.0, 0.46, smoothstep(1.4, 3.6, uZoom));
                float rawRA = (1.0 - rTrans) * rainZoomF;
                rainVA = min(rawRA, mix(0.42, 0.52, stPeak));
                rainVCol *= rainZoomF * (rainVA / max(rawRA, 1e-4));
              }
            }
          }

          /* Komposit premultiplied eksak untuk Cumulus + Rain (Cirrus/Cirrostratus dirender di blitMat 100% FULL-RES bebas blur & bebas potong!) */
          vec3 atmCol = cumCol + rainVCol * (1.0 - cumAlpha);
          float atmA = clamp(cumAlpha + rainVA * (1.0 - cumAlpha), 0.0, 0.995);
          gl_FragColor = vec4(clamp(atmCol, 0.0, 12.0), clamp(atmA, 0.0, 0.995));
        }`
    });
    this.qCloud = new FullScreenQuad(this.volCloudMat);
    /* FULL-RES COMPOSITE + NATIVE RETINA CIRROSTRATUS/CIRRUS ENGINE (C2 quintic silk FBM, Nyquist fwidth AA, 4 varied morphologies, ZERO slab/cell cutoff!) */
    this.blitNF = new THREE.Vector3(1, 8000, 1);
    this.blitTol = new THREE.Vector2(4, 0);
    /* Half-res Cirrostratus/Cirrus RT (4x fewer pixels; updated on camera motion or 10 Hz when still) */
    this.rtCirrus = new THREE.WebGLRenderTarget(4, 4, {
      type: RT_TYPE, depthBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter
    });
    this.rtCirrusPrev = CFG.mobileUltra ? null : new THREE.WebGLRenderTarget(4, 4, {
      type: RT_TYPE, depthBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter
    });
    this._cirHasValid = false;
    this._cirPrevValid = false;
    this._cirIdlePhase = 0;
    this._cirrusRenderCount = 0;
    this._lastCirT = -1e9;
    this._lastCirCam = '';
    this.cirrusMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: {
        tDepth: { value: sceneDepthTex },
        uTime: U.uTime, uNight: U.uNight, uRevZ: U.uRevZ, uMapXf: U.uMapXf, uClY: U.uClY,
        uClPtr: U.uClPtr, uClPtrRad: U.uClPtrRad, uSkyZenCol: U.uSkyZenCol, uLampTex: U.uLampTex,
        uCloudCol: cloudU.uCloudCol, uSunTrue: cloudU.uSunTrue, uMoonTrue: cloudU.uMoonTrue,
        uTodPhase: cloudU.uTodPhase, uClLightP: cloudU.uClLightP,
        uVeilK: cloudVeilU.uVeilK, uVeilAdv: cloudVeilU.uVeilAdv, uVeilDiurnal: cloudVeilU.uVeilDiurnal,
        uCirP1: cloudVeilU.uCirP1, uCirP2: cloudVeilU.uCirP2,
        uPlume: cloudU.uPlume, uPlumeTop: cloudU.uPlumeTop, uAirClear: cloudU.uAirClear, uAirClearP: cloudU.uAirClearP,
        uAirPulse: cloudU.uAirPulse, uAirPower: cloudU.uAirPower,
        uMeteorEntryPos: cloudU.uMeteorEntryPos, uMeteorEntryDir: cloudU.uMeteorEntryDir, uMeteorEntryK: cloudU.uMeteorEntryK,
        uCirLayers: this.volCloudMat.uniforms.uCirLayers,
        uInvProjC: { value: this.invProj }, uCamWorldC: { value: this.camWorld },
        uIsOrthoC: this.volCloudMat.uniforms.uIsOrthoC, uVeilOn: this.volCloudMat.uniforms.uVeilOn
      },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tDepth, uLampTex;
        uniform float uTime, uNight, uRevZ, uClY, uClPtrRad, uVeilK, uVeilDiurnal, uCirLayers, uIsOrthoC, uVeilOn;
        uniform vec2 uVeilAdv, uAirPower;
        uniform vec3 uSkyZenCol, uCloudCol, uSunTrue, uMoonTrue;
        uniform vec4 uMapXf, uClPtr, uTodPhase, uClLightP, uCirP1, uCirP2, uPlume[4], uPlumeTop[4], uAirClear, uAirClearP, uAirPulse[2], uMeteorEntryPos, uMeteorEntryDir, uMeteorEntryK;
        uniform mat4 uInvProjC, uCamWorldC;
        varying vec2 vUv;

        float _ch12(vec2 p){
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }
        /* C2 quintic smooth value noise (zero derivative kinks / square grid artifacts!) */
        float _qn2(vec2 p){
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
          return mix(
            mix(_ch12(i), _ch12(i + vec2(1.0, 0.0)), u.x),
            mix(_ch12(i + vec2(0.0, 1.0)), _ch12(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float _qn2s(vec2 p){
          return (_qn2(p) - 0.5) * 2.25;
        }
        vec3 _wfdB(vec2 uv, float z){
          float nz = mix(z * 2.0 - 1.0, z, uRevZ);
          vec4 v = uInvProjC * vec4(uv * 2.0 - 1.0, nz, 1.0);
          v /= v.w;
          return (uCamWorldC * v).xyz;
        }
        /* Metric-space band-limited organic silk FBM (physical 2.8:1 wind shear -> ZERO 34:1 contrail barcodes!) */
        float cirrusSilkM(vec2 rpM, vec2 sOff, float tSh, float aa1, float aa2, out vec2 outWarp){
          vec2 pM = vec2(rpM.x * 0.0038, rpM.y * 0.0108) + sOff;
          vec2 w1 = vec2(
            _qn2s(pM * 0.72 + vec2(-tSh * 0.20, 2.7)),
            _qn2s(pM * 0.72 + vec2(4.3 - tSh * 0.16, 9.1))
          );
          outWarp = w1;
          vec2 q = pM + vec2(w1.x * 0.34, w1.y * 0.64);
          float w2 = aa1 > 0.005 ? _qn2s(q * 1.75 + vec2(6.1 - tSh * 0.32, 8.3)) * aa1 : 0.0;
          q += vec2(-w2 * 0.10, w2 * 0.26);
          /* 3 rotated band-limited silk octaves (metric wavelengths ~65m, ~28m, ~14m -> silky smooth at all zooms!) */
          float s0 = clamp(0.5 + 0.5 * _qn2s(vec2(q.x * 0.85 - tSh * 0.26, q.y * 1.45)), 0.0, 1.0);
          vec2 q1 = vec2(q.x * 0.982 - q.y * 0.191, q.x * 0.191 + q.y * 0.982);
          float s1 = aa1 > 0.005 ? clamp(0.5 + 0.5 * _qn2s(vec2(q1.x * 1.85 - tSh * 0.44 + 5.3, q1.y * 3.15 + s0 * 0.92)), 0.0, 1.0) : s0;
          vec2 q2 = vec2(q.x * 0.970 + q.y * 0.242, -q.x * 0.242 + q.y * 0.970);
          float s2 = aa2 > 0.005 ? clamp(0.5 + 0.5 * _qn2s(vec2(q2.x * 3.65 - tSh * 0.68 + 11.7, q2.y * 6.20 + s1 * 0.85)), 0.0, 1.0) : s1;
          float w0 = 0.50, w1w = 0.34 * aa1, w2w = 0.16 * aa2;
          return (s0 * w0 + s1 * w1w + s2 * w2w) / (w0 + w1w + w2w);
        }

        void evalCirrusFull(
          vec2 worldXZ, vec2 adv, float lSeed, vec2 wDir, vec2 sun2D,
          vec2 cellSz, float lenMul, float spdMul, float cycSpd, float curlAmt, float densMul, float pxW, float actCut,
          out float outWisp, out float outRelief, out float outCore
        ){
          vec2 wPerp = vec2(-wDir.y, wDir.x);
          vec2 flowW = worldXZ - adv;
          vec2 pFlow = vec2(dot(flowW, wDir), dot(flowW, wPerp));
          vec2 baseCell = floor(pFlow / cellSz);
          float wSum = 0.0, rAcc = 0.0, cAcc = 0.0;
          for (int ix = -1; ix <= 1; ix++) {
            for (int iz = -1; iz <= 1; iz++) {
              vec2 cid = baseCell + vec2(float(ix), float(iz));
              float hPer = _ch12(cid + vec2(43.3 + lSeed, 29.1));
              float hPh  = _ch12(cid + vec2(59.9, 17.7 + lSeed));
              float period = mix(48.0, 92.0, hPer) / max(cycSpd, 0.12);
              float rawT = uTime / period + hPh;
              float gen = floor(rawT);
              float u = fract(rawT);
              if (u < 0.01 || u > 0.98) continue;

              vec2 gSeed = cid + vec2(gen * 13.7 + lSeed * 3.1, gen * 7.3 - lSeed * 2.3);
              /* Gate the 3x3 candidates before sampling unused seeds. _ch12 is pure;
                 defer shape and sunlight noise until their existing spatial/density tests pass. */
              float h7 = _ch12(gSeed + vec2(73.1, 41.3));
              /* Ruang bernapas alami (65-75% langit tetap bersih lega -> bukan penuh coretan!) */
              if (h7 < actCut) continue;

              /* Strict 3x3 invariant: jitter <= 0.16*cellSz -> reach 1.34*cellSz -> ZERO cell-boundary clipping! */
              float h1 = _ch12(gSeed + vec2(1.7, 3.1));
              float h2 = _ch12(gSeed + vec2(7.3, 11.9));
              vec2 cPos = (cid + 0.5 + (vec2(h1, h2) - 0.5) * 0.32) * cellSz;
              vec2 dp = pFlow - cPos;
              if (abs(dp.x) > cellSz.x * 1.12 || abs(dp.y) > cellSz.y * 0.96) continue;
              float h3 = _ch12(gSeed + vec2(19.1, 5.7));
              float h4 = _ch12(gSeed + vec2(31.7, 13.3));
              float h5 = _ch12(gSeed + vec2(53.3, 27.1));
              float h6 = _ch12(gSeed + vec2(67.9, 11.3));
              float kind = _ch12(gSeed + vec2(91.7, 23.9));
              float ang = (h3 - 0.5) * 0.24;
              float caV = cos(ang), saV = sin(ang);
              vec2 rp = vec2(dp.x * caV - dp.y * saV, dp.x * saV + dp.y * caV);

              /* 4 MORFOLOGI ATMOSFER ALAMI (lebar organik & melengkung -> bukan garis contrail kaku!): */
              float lenH, widH;
              if (kind < 0.36) {
                /* Type 1: Long Sweeping Cirrus Fibratus (sapuan kuas sutra panjang melengkung 0.9..1.65 km) */
                lenH = mix(440.0, 840.0, h6) * lenMul;
                widH = mix(115.0, 205.0, h4);
              } else if (kind < 0.62) {
                /* Type 2: Hooked Cirrus Uncinus (kepala kristal es lembut + ekor mare's tail melengkung) */
                lenH = mix(300.0, 580.0, h6) * lenMul;
                widH = mix(105.0, 185.0, h4);
              } else if (kind < 0.80) {
                /* Type 3: Feathered Cirrus Floccus Wisps (sulur pendek halus berbulu pemecah ritme) */
                lenH = mix(190.0, 360.0, h6) * lenMul;
                widH = mix(95.0, 165.0, h4);
              } else {
                /* Type 4: Broad Cirrostratus Undulatus (selubung sutra lebar transparan beriak lembut) */
                lenH = mix(500.0, 880.0, h6) * lenMul;
                widH = mix(210.0, 330.0, h4);
              }
              float grow = mix(0.60, 1.0, smoothstep(0.01, 0.24, u));
              lenH = min(lenH * grow, cellSz.x * 0.92);
              widH = min(widH, cellSz.y * (kind >= 0.80 ? 0.38 : 0.28));

              float uX = rp.x / max(lenH, 1.0);
              if (abs(uX) > 1.06 || abs(rp.y) > widH * 2.45) continue;

              /* Macro organic jet-stream curvature in METERS (sweeping curves, ZERO ruler-straight contrails!) */
              float curveSign = h5 < 0.5 ? 1.0 : -1.0;
              float curveM = 0.0;
              if (kind < 0.36) {
                curveM = curveSign * curlAmt * widH * (0.64 * sin(uX * 2.10 + h2 * 6.28 + u * 0.45) + 0.32 * cos(uX * 1.05 - h1 * 4.2));
              } else if (kind < 0.62) {
                float tTail = clamp((uX + 0.52) / 1.52, 0.0, 1.0);
                curveM = curveSign * curlAmt * widH * (0.82 * tTail * tTail + 0.16 * sin(tTail * 3.4 + h2 * 6.28));
              } else if (kind < 0.80) {
                curveM = curveSign * curlAmt * widH * (0.36 * sin(uX * 2.5 + h2 * 6.28));
              } else {
                curveM = curveSign * curlAmt * widH * (0.28 * sin(uX * 1.45 + h2 * 6.28));
              }
              vec2 rpC = vec2(rp.x, rp.y - curveM);
              vec2 lp = vec2(uX, rpC.y / max(widH, 1.0));
              if (abs(lp.y) > 1.55) continue;

              /* Nyquist-safe band-limiting driven by world pixel size pxW (silky at 500m, 200m, & 100m!) */
              float aa1 = 1.0 - smoothstep(10.0, 28.0, pxW);
              float aa2 = 1.0 - smoothstep(4.5, 14.0, pxW);
              float tSh = uTime * 0.045 * spdMul + u * 0.90;
              vec2 sOff = vec2(h1 * 17.3 + h5 * 5.1, h2 * 23.7);
              vec2 w1;
              float f0 = cirrusSilkM(rpC, sOff, tSh, aa1, aa2, w1);

              /* Perturb envelope softly by macro turbulence -> ragged feathered tendrils instead of oval/bar edges! */
              vec2 lpW = lp + vec2(w1.x * 0.13, w1.y * 0.34);
              float ax = abs(lpW.x);
              float tipWidth = mix(1.0, 0.46, smoothstep(0.22, 0.96, abs(uX)));
              float ay = abs(lpW.y) / max(tipWidth, 0.28);
              if (ay >= 1.15 || ax >= 1.12) continue;

              /* Outer guard on unwarped uX ensures strict 0.0 well inside cell bounds -> ZERO cell clipping! */
              float guardX = 1.0 - smoothstep(0.58, 1.05, abs(uX));
              float endTaper = exp(-ax * ax * (kind >= 0.80 ? 1.45 : 1.70)) * (1.0 - smoothstep(0.14, 1.08, ax)) * guardX;
              float sideTaper = exp(-ay * ay * (kind >= 0.80 ? 1.55 : 1.85)) * (1.0 - smoothstep(0.10, 1.12, ay));
              float env = endTaper * sideTaper;
              if (env < 0.003) continue;

              float shapeF = f0;
              float iceHead = 0.0;
              if (kind < 0.36) {
                /* Multi-strand feathered silk plume (organic wisps, NOT parallel laser bars) */
                float plume = smoothstep(0.18, 0.86, f0);
                float rib = mix(0.84, 0.72 + 0.28 * (0.5 + 0.5 * sin(lpW.y * (3.0 + 1.8 * h4) + f0 * 3.4 + lpW.x * 1.2)), aa1);
                shapeF = clamp(mix(f0, plume, 0.45) * rib, 0.0, 1.0);
                iceHead = smoothstep(0.54, 0.88, shapeF) * 0.48;
              } else if (kind < 0.62) {
                /* Soft luminous Uncinus head + feathered sweeping fallstreak */
                vec2 dh = (lpW - vec2(-0.42, 0.0)) * vec2(2.0, 1.8);
                iceHead = exp(-dot(dh, dh)) * (0.55 + 0.45 * f0);
                shapeF = clamp(f0 * 0.92 + iceHead * 0.34, 0.0, 1.0);
              } else if (kind < 0.80) {
                /* Airy tattered Floccus wisp (feathered periphery, zero pill look!) */
                float puff = exp(-dot(lpW * vec2(1.45, 1.50), lpW * vec2(1.45, 1.50)));
                shapeF = clamp(f0 * (0.76 + 0.42 * puff), 0.0, 1.0);
                iceHead = puff * f0 * 0.52;
              } else {
                /* Broad translucent Cirrostratus Undulatus sheet with gentle Kelvin-Helmholtz ripples */
                float khAA = 1.0 - smoothstep(14.0, 38.0, pxW);
                float khWave = mix(0.84, 0.72 + 0.28 * sin(rpC.x * (0.016 + 0.008 * h3) + rpC.y * 0.008 - uTime * 0.26 * spdMul + f0 * 2.5), khAA);
                shapeF = clamp(f0 * khWave * 0.94, 0.0, 1.0);
              }

              /* Silky lifecycle fade: gentle nucleation bloom + soft sublimation mist */
              float lifeIn  = smoothstep(0.01, 0.20, u);
              float lifeOut = 1.0 - smoothstep(0.74, 0.98, u);
              float lifeK   = lifeIn * lifeOut;
              float erodeCut = mix(0.24, 0.56, 1.0 - lifeK);
              float fil = pow(smoothstep(erodeCut, erodeCut + 0.48, shapeF), 1.12) * lifeK;
              float densVar = mix(0.45, 1.0, (h7 - actCut) / max(1.0 - actCut, 0.01)) * (kind >= 0.80 ? 0.56 : 1.0) * densMul;
              float wP = env * fil * densVar;
              if (wP > 0.002) {
                vec2 _wDummy;
                float fSun = cirrusSilkM(rpC + sun2D * 32.0, sOff, tSh, aa1, 0.0, _wDummy);
                float rel = clamp(0.50 + (f0 - fSun) * 2.8, 0.0, 1.0);
                wSum = min(1.0, wSum + wP * 1.28);
                rAcc += rel * wP;
                cAcc = max(cAcc, (iceHead * 0.62 + shapeF * 0.46) * wP);
              }
            }
          }
          outWisp = clamp(wSum, 0.0, 1.0);
          outRelief = wSum > 0.004 ? clamp(rAcc / max(wSum, 0.02), 0.0, 1.0) : 0.5;
          outCore = clamp(cAcc / max(wSum, 0.04), 0.0, 1.0);
        }

        void main(){
          vec4 outC = vec4(0.0);
          if (uVeilOn > 0.5 && uVeilK > 0.01) {
            float sceneD = texture2D(tDepth, vUv).r;
            bool isSky = uRevZ > 0.5 ? (sceneD <= 0.00004) : (sceneD > 0.9992);
            /* [STRICT DIORAMA CLIP] Zero cirrus/veil spill onto outer backdrop in BOTH Ortho & Perspective! */
            if (isSky) { gl_FragColor = vec4(0.0); return; }
            vec3 pN = _wfdB(vUv, mix(0.0, 1.0, uRevZ));
            vec3 pF = _wfdB(vUv, 0.5);
            vec3 rd = normalize(pF - pN);
            vec3 ro = uIsOrthoC > 0.5 ? pN : (uCamWorldC * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            float tScene = length(_wfdB(vUv, sceneD) - ro);

            if (abs(rd.y) > 0.02) {
              /* Unified organic feathered framing INSIDE diorama perimeter for BOTH Ortho & Perspective (zero edge leak!) */
              float slabFrame = 1.0;
              if (rd.y < -0.02) {
                float tG = (0.0 - ro.y) / rd.y;
                vec2 gXZ = (ro + rd * tG).xz;
                vec2 dEG = min(gXZ - uMapXf.xy, (uMapXf.xy + uMapXf.zw) - gXZ);
                float eNG = (_qn2(gXZ * 0.0020 + vec2(4.7, 9.1)) - 0.5) * 140.0;
                slabFrame = smoothstep(20.0, 290.0, min(dEG.x, dEG.y) + eNG);
              }
              if (slabFrame > 0.004) {
                float cDens = uCirP1.y, cLen = uCirP1.z, cSpd = uCirP1.w;
                float cCyc = uCirP2.x, cCurl = uCirP2.y, cHalo = uCirP2.z;
                vec3 sunL = normalize(uSunTrue);
                vec3 moonL = normalize(uMoonTrue);
                vec3 trueL = normalize(mix(sunL, moonL, smoothstep(0.35, 0.88, uNight)));
                /* Cohesive upper-troposphere jet stream (~8° natural altitude shear, ZERO criss-cross contrail grid!) */
                vec2 wDir0 = normalize(vec2(-0.92, 0.39));
                vec2 wDir1 = normalize(vec2(-0.86, 0.51));
                vec2 sProj0 = vec2(dot(trueL.xz, wDir0), dot(trueL.xz, vec2(-wDir0.y, wDir0.x)));
                vec2 sProj1 = vec2(dot(trueL.xz, wDir1), dot(trueL.xz, vec2(-wDir1.y, wDir1.x)));
                float w0 = 0.0, r0 = 0.5, k0 = 0.0, m0 = 0.0;
                float w1 = 0.0, r1 = 0.5, k1 = 0.0, m1 = 0.0;
                vec2 suvV = vec2(0.5);

                for (int li = 0; li < 2; li++) {
                  if (li == 1 && uCirLayers <= 1.5) break;
                  float yOffL = li == 0 ? 96.0 : 154.0;
                  float tVL = (uClY + yOffL - ro.y) / rd.y;
                  if (tVL > 0.0) {
                    float depthSoft = smoothstep(tVL - 18.0, tVL + 55.0, tScene);
                    if (depthSoft > 0.004) {
                      vec3 PvL = ro + rd * tVL;
                      float pxW = max(length(fwidth(PvL.xz)), 0.5);
                      if (li == 0 || m0 <= 0.005) suvV = (PvL.xz - uMapXf.xy) / max(uMapXf.zw, vec2(1.0));
                      float perspFade = uIsOrthoC > 0.5 ? 1.0 : exp(-max(tVL - 4800.0, 0.0) / 14000.0);
                      float curL = 1.0;
                      if (uClPtr.w > 0.02) {
                        float prV = max(uClPtrRad * (li == 0 ? 1.25 : 1.35), li == 0 ? 22.0 : 24.0);
                        curL = 1.0 - (1.0 - smoothstep(0.18, 1.15, length(PvL.xz - uClPtr.xz) / prV)) * (li == 0 ? 0.55 : 0.40) * uClPtr.w;
                      }
                      float wL = 0.0, rL = 0.5, kL = 0.0;
                      // Ice wisps the plume reaches are torn open over the column and
                      // combed outward by the umbrella spreading beneath them.
                      vec2 cirXZ = PvL.xz;
                      for (int j=0; j<4; ++j) {
                        if (uPlume[j].w <= 0.) break;
                        vec2 rq = PvL.xz - uPlume[j].xy;
                        float dq = max(1.0, length(rq));
                        float reach = smoothstep(PvL.y - 120.0, PvL.y + 40.0, uPlumeTop[j].x) * uPlume[j].w;
                        float shred = sin(dot(PvL.xz, vec2(.021, .017)) + uTime * .3) * .5 + .5;
                        float umb = max(uPlumeTop[j].y, uPlume[j].z * 1.5);
                        curL *= 1.0 - reach * (1.0 - smoothstep(umb * (.45 + .25 * shred), umb * 1.1, dq)) * .9;
                        vec2 tangent = vec2(-rq.y,rq.x)/dq;
                        cirXZ += tangent*reach*(shred-.5)*umb*.44*exp(-dq/umb);
                        cirXZ -= (rq / dq) * reach * umb * .55 * exp(-pow(dq / (umb * 1.6), 2.0));
                      }
                      if (uAirClearP.z > 0.) {
                        float dh = PvL.y - uAirClear.y;
                        float edge = sqrt(max(0., uAirClear.w * uAirClear.w - dh * dh)) * uAirClearP.y;
                        float dq = length(PvL.xz - uAirClear.xz);
                        float shredC = sin(dot(PvL.xz, vec2(.013, .019)) + uAirClearP.w) * .5 + .5;
                        curL *= 1.0 - uAirClearP.z * (1.0 - smoothstep(edge * (.72 + .2 * shredC), edge, dq));
                      }
                      // Airburst shock shells distort and tear high-altitude cirrus wisps.
                      for (int j=0; j<2; ++j) {
                        if (uAirPower[j] <= 0.01 || uAirPulse[j].w <= 1.0) continue;
                        vec3 dr = PvL - uAirPulse[j].xyz;
                        float d3 = max(1.0, length(dr)), R = uAirPulse[j].w;
                        float _bCir = (d3 - R) / max(36.0, R * .22);
                        float band = exp(-_bCir * _bCir);
                        float hole = (1.0 - smoothstep(R * .45, R * .95, d3)) * smoothstep(20.0, 90.0, R);
                        float kA = uAirPower[j] * (1.0 - smoothstep(250.0, 1450.0, R));
                        vec2 dirXZ = dr.xz / max(1.0, length(dr.xz));
                        cirXZ -= dirXZ * (band * 85.0 + hole * 45.0) * kA;
                        curL *= max(0.08, 1.0 - 0.72 * hole * kA) * (1.0 + 0.32 * band * kA);
                      }
                      // Oblique meteor entry punches and shears a corridor through the cirrus veil.
                      if (uMeteorEntryK.x > 0.01 && uMeteorEntryK.y > 1.0) {
                        vec3 relC = PvL - uMeteorEntryPos.xyz;
                        float backC = -dot(relC, uMeteorEntryDir.xyz);
                        if (backC > -90.0 && backC < uMeteorEntryK.y + 90.0) {
                          float alongC = clamp(backC, 0.0, uMeteorEntryK.y);
                          vec3 perpC = relC + uMeteorEntryDir.xyz * alongC;
                          float dC = max(1.0, length(perpC));
                          float wakeAgeC = uMeteorEntryDir.w;
                          float rC = uMeteorEntryPos.w * (4.2 + 0.14 * min(alongC, 800.0)) + 20.0 * wakeAgeC;
                          float holeC = (1.0 - smoothstep(rC * .4, rC * 1.15, dC)) * smoothstep(-40.0, 20.0, backC);
                          float _rCir = (dC - rC * 1.1) / max(24.0, rC * .4);
                          float rimC = exp(-_rCir * _rCir) * smoothstep(-35.0, 20.0, backC);
                          float kC = uMeteorEntryK.x * exp(-wakeAgeC / 32.0);
                          vec2 pushC = perpC.xz / max(1.0, length(perpC.xz));
                          cirXZ -= (pushC * (rimC * 72.0 + holeC * 38.0) + uMeteorEntryDir.xz * rimC * 28.0) * kC;
                          curL *= max(0.05, 1.0 - 0.88 * holeC * min(1.0, kC)) * (1.0 + 0.38 * rimC * min(1.2, kC));
                        }
                      }
                      evalCirrusFull(
                        cirXZ,
                        li == 0 ? uVeilAdv : (uVeilAdv * 1.38 + vec2(520.0, -340.0)),
                        li == 0 ? 0.0 : 19.3,
                        li == 0 ? wDir0 : wDir1,
                        li == 0 ? sProj0 : sProj1,
                        li == 0 ? vec2(1580.0, 920.0) : vec2(2150.0, 1280.0),
                        li == 0 ? cLen : cLen * 1.12,
                        li == 0 ? cSpd : cSpd * 1.22,
                        li == 0 ? cCyc : cCyc * 0.78,
                        li == 0 ? cCurl : cCurl * 0.92,
                        li == 0 ? cDens : cDens * 0.68,
                        pxW,
                        li == 0 ? 0.40 : 0.44,
                        wL, rL, kL
                      );
                      float mL = depthSoft * perspFade * curL;
                      if (li == 0) { m0 = mL; w0 = wL; r0 = rL; k0 = kL; }
                      else { m1 = mL; w1 = wL; r1 = rL; k1 = kL; }
                    }
                  }
                }

                float a0 = w0 * m0;
                float a1 = w1 * m1 * 0.66;
                float wTot = clamp((a0 + a1 * (1.0 - a0 * 0.55)) * uVeilDiurnal, 0.0, 1.0);
                if (wTot > 0.004) {
                  float relMix = (r0 * a0 + r1 * a1) / max(a0 + a1, 0.001);
                  float coreMix = max(k0 * smoothstep(0.0, 0.04, a0), k1 * 0.85 * smoothstep(0.0, 0.04, a1));
                  float amK = uTodPhase.x, pmK = uTodPhase.y, twK = uTodPhase.z;
                  float cosSun = dot(rd, trueL);
                  float fwd2 = pow(max(cosSun, 0.0), 2.0);
                  float fwd4 = pow(max(cosSun, 0.0), 4.0);
                  float lowSun = (1.0 - smoothstep(0.0, 0.46, sunL.y)) * smoothstep(-0.14, 0.02, sunL.y);
                  float lowMoon = (1.0 - smoothstep(0.0, 0.46, moonL.y)) * smoothstep(-0.14, 0.02, moonL.y);
                  float _h22 = (cosSun - 0.927) / 0.075;
                  float halo22 = exp(-_h22 * _h22) * cHalo * mix(1.0, 0.42, uNight);
                  vec3 haloTint = mix(
                    mix(vec3(1.18, 0.96, 0.78), vec3(0.90, 1.02, 1.20), smoothstep(0.89, 0.96, cosSun)),
                    vec3(0.72, 0.86, 1.18),
                    uNight
                  );
                  vec3 goldCol = mix(vec3(1.26, 1.02, 0.82), vec3(1.52, 0.80, 0.44), clamp(pmK / max(amK + pmK, 1e-3), 0.0, 1.0));
                  goldCol = mix(goldCol, vec3(1.22, 0.58, 0.74), twK * 0.60);
                  vec3 iceShadow = mix(uCloudCol * 0.90, uSkyZenCol * 1.35 + vec3(0.46, 0.52, 0.62), 0.36);
                  vec3 iceCrest  = mix(uCloudCol * 1.22, vec3(1.14, 1.17, 1.22), 0.44);
                  vec3 daySilk = mix(iceShadow, iceCrest, clamp(0.36 + 0.54 * relMix + 0.24 * coreMix, 0.0, 1.0));
                  vec3 veilCol = daySilk
                               + mix(uCloudCol, vec3(1.0, 0.98, 0.94), 0.45) * (fwd4 * 0.50 + fwd2 * 0.14) * (1.0 - uNight)
                               + haloTint * halo22 * (0.44 + 0.36 * coreMix);
                  veilCol = mix(veilCol, goldCol * (0.90 + 0.42 * relMix + 0.20 * coreMix), lowSun * (0.58 + 0.24 * fwd2));
                  if (uNight > 0.04) {
                    float cityMapV = texture2D(uLampTex, clamp(suvV, 0.0, 1.0)).r;
                    vec3 moonSilk = vec3(0.34, 0.48, 0.80) * (0.44 + 0.64 * relMix) + vec3(0.70, 0.84, 1.0) * (fwd4 * 0.44 + fwd2 * 0.14) * (0.55 + 0.75 * lowMoon) + haloTint * halo22 * 0.56 + vec3(0.90, 0.52, 0.24) * (0.06 + 0.44 * cityMapV) * 0.24;
                    veilCol = mix(veilCol, moonSilk, uNight * 0.92);
                  }
                  veilCol *= mix(1.06, clamp(uClLightP.z, 0.30, 0.50) * 1.60, uNight);
                  float midClearV = clamp((1.0 - uTodPhase.x) * (1.0 - uTodPhase.y) * (1.0 - uTodPhase.z) * (1.0 - uNight), 0.0, 1.0);
                  float veilA = clamp(wTot * slabFrame * uVeilK * mix(mix(0.46, 0.28, midClearV), 0.26, uNight), 0.0, 0.48);
                  outC = vec4(clamp(veilCol * veilA, 0.0, 12.0), veilA);
                }
              }
            }
          }
          gl_FragColor = outC;
        }`
    });
    this.qCirrus = new FullScreenQuad(this.cirrusMat);
    this.blitMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: {
        tCol: { value: null },
        tCloud: { value: this.rtCloud.texture },
        tCloudPrev: { value: (this.rtCloudPrev || this.rtCloud).texture },
        uCloudBlend: { value: 1.0 },
        tCirrus: { value: this.rtCirrus.texture },
        tCirrusPrev: { value: (this.rtCirrusPrev || this.rtCirrus).texture },
        uCirBlend: { value: 1.0 },
        uHasCloud: { value: 1 }, uVeilOn: this.volCloudMat.uniforms.uVeilOn, uVeilK: cloudVeilU.uVeilK
      },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tCol, tCloud, tCloudPrev, tCirrus, tCirrusPrev;
        uniform float uHasCloud, uVeilOn, uVeilK, uCloudBlend, uCirBlend;
        varying vec2 vUv;
        void main(){
          vec4 base = texture2D(tCol, vUv);
          vec4 cl = vec4(0.0);
          if (uHasCloud > 0.5) {
            vec4 clCur = texture2D(tCloud, vUv);
            cl = uCloudBlend >= 0.999 ? clCur : mix(texture2D(tCloudPrev, vUv), clCur, uCloudBlend);
            base.rgb = base.rgb * (1.0 - cl.a) + cl.rgb;
          }
          if (uVeilOn > 0.5 && uVeilK > 0.01 && cl.a < 0.96) {
            vec4 cirCur = texture2D(tCirrus, vUv);
            vec4 cir = uCirBlend >= 0.999 ? cirCur : mix(texture2D(tCirrusPrev, vUv), cirCur, uCirBlend);
            float vis = 1.0 - cl.a * 0.90;
            base.rgb = base.rgb * (1.0 - cir.a * vis) + cir.rgb * vis;
          }
          gl_FragColor = vec4(clamp(base.rgb, 0.0, 12.0), base.a);
        }`
    });
    this.blitQ = new FullScreenQuad(this.blitMat);
    this._savedProj = new THREE.Matrix4();
    this._savedInvProj = new THREE.Matrix4();
    this._clCam = [NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN];
    this._cirCam = [NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN, NaN];
  }
  setScale(sc) {
    const clamped = THREE.MathUtils.clamp(sc, 0.55, 1.0);
    if (Math.abs(clamped - (this.scaleMul || 1.0)) < 0.01) return;
    this.scaleMul = clamped;
    if (this._lastW && this._lastH) {
      /* Resize ONLY cloud targets without reallocating untouched cirrus RTs! */
      const baseSc = Math.min(CFG.cloudScale || (MOBILE ? 0.36 : 0.38), 0.38);
      const effSc = baseSc * this.scaleMul;
      const cw = Math.max(4, Math.round(this._lastW * effSc)), ch = Math.max(4, Math.round(this._lastH * effSc));
      if (this.rtCloud.width !== cw || this.rtCloud.height !== ch) {
        this.rtCloud.setSize(cw, ch);
        if (this.rtCloudPrev) this.rtCloudPrev.setSize(cw, ch);
        this._cloudHasValid = false;
        this._cloudPrevValid = false;
        this._cloudIdlePhase = 0;
        this._clCam[0] = NaN;
      }
    }
  }
  setSize(w, h) {
    const rw = Math.max(1, w), rh = Math.max(1, h);
    this._lastW = rw; this._lastH = rh;
    CLOUD_OVL_U.uOvlRes.value.set(rw, rh);
    const baseSc = Math.min(CFG.cloudScale || (MOBILE ? 0.36 : 0.38), 0.38);
    const sc = baseSc * (this.scaleMul || 1.0);
    const cw = Math.max(4, Math.round(rw * sc)), ch = Math.max(4, Math.round(rh * sc));
    this.rtCloud.setSize(cw, ch);
    if (this.rtCloudPrev) this.rtCloudPrev.setSize(cw, ch);
    this._cloudHasValid = false;
    this._cloudPrevValid = false;
    this._cloudIdlePhase = 0;
    this._lastClT = -1e9;
    this._lastClF = -99;
    this._clCam[0] = NaN;
    /* High-altitude cirrus wisps are soft atmospheric streaks -> adaptive scale (0.33x desktop, 0.25x mobile, 0.20x mobileUltra) */
    const cirSc = CFG.cirrusScale || 0.33;
    const rwCir = Math.max(4, Math.round(rw * cirSc)), rhCir = Math.max(4, Math.round(rh * cirSc));
    this.rtCirrus.setSize(rwCir, rhCir);
    if (this.rtCirrusPrev) this.rtCirrusPrev.setSize(rwCir, rhCir);
    this._cirHasValid = false;
    this._cirPrevValid = false;
    this._cirIdlePhase = 0;
    this._lastCirT = -1e9;
    this._lastCirF = -99;
    this._cirCam[0] = NaN;
  }
  render(renderer, writeBuffer, readBuffer) {
    const oldAC = renderer.autoClear;
    const prevMask = ctx.state.cam.layers.mask;
    this._savedProj.copy(ctx.state.cam.projectionMatrix);
    this._savedInvProj.copy(ctx.state.cam.projectionMatrixInverse);
    try {
      CLOUD_OVL_U.tDepth.value = sceneDepthTex;
      this.cirrusMat.uniforms.tDepth.value = sceneDepthTex;
      CLOUD_OVL_U.uOvlRes.value.set(Math.max(1, readBuffer.width), Math.max(1, readBuffer.height));
      const isOrthoNow = ctx.state.cam.isOrthographicCamera ? 1 : 0;
      if (!CLOUD_OVL_U.uIsOrtho) CLOUD_OVL_U.uIsOrtho = { value: isOrthoNow };
      else CLOUD_OVL_U.uIsOrtho.value = isOrthoNow;
      const hasCumOrRain = cloudMesh.visible || (U.uRainOn.value > 0.02 && U.uCel.value < 0.35);
      const hasVeil = cloudVeilMesh.visible && U.uCel.value < 0.35;
      /* [CRITICAL ANTI-SHAKE FIX]: CloudOverlayPass berjalan POST-TAA -> WAJIB pakai matriks proyeksi BERSIH (tanpa Halton sub-pixel jitter)! */
      if (JIT && JIT.projClean) {
        ctx.state.cam.projectionMatrix.copy(JIT.projClean);
        ctx.state.cam.projectionMatrixInverse.copy(JIT.invProjClean);
      }
      this.invProj.copy(ctx.state.cam.projectionMatrixInverse);
      this.camWorld.copy(ctx.state.cam.matrixWorld);
      const cwe = this.camWorld.elements;
      const zoomTol = Math.min(1e-4, Math.max(1e-5, (ctx.CAM.cur.zoom || 1) * 1e-4));
      const vu = this.volCloudMat.uniforms;
      vu.uIsOrthoC.value = isOrthoNow;
      vu.uCumOn.value = cloudMesh.visible ? 1 : 0;
      vu.uVeilOn.value = hasVeil ? 1 : 0;
      vu.uCirLayers.value = CFG.cirrusLayers || 2;
      let didCloudIdleRender = false;
      if (hasCumOrRain) {
        const nowCl = performance.now();
        const cc = ctx.CAM.cur, lc = this._clCam;
        const nightV = U.uNight.value, stormV = cloudU.uStormK.value, ovV = cloudU.uOvercastK.value;
        const stArr0 = cloudU.uClState.value;
        let sumSt = 0;
        for (let si = 0; si < 12; si++) sumSt += stArr0[si].x + stArr0[si].y;
        /* Exact numeric delta (incl. live camWorld shake): 0ms lockstep when camera moves, 60Hz double-buffered cross-fade when stationary! */
        const camMoved = !(
          Math.abs(cc.x - lc[0]) < 1e-3 &&
          Math.abs(cc.z - lc[1]) < 1e-3 &&
          Math.abs(cc.zoom - lc[2]) < zoomTol &&
          Math.abs(cc.yaw - lc[3]) < 1e-4 &&
          Math.abs(cc.proj - lc[4]) < 2e-5 &&
          Math.abs(nightV - lc[5]) < 2e-3 &&
          Math.abs(cwe[12] - lc[9]) < 1e-3 &&
          Math.abs(cwe[13] - lc[10]) < 1e-3 &&
          Math.abs(cwe[14] - lc[11]) < 1e-3 &&
          Math.abs(cwe[8] - lc[12]) < 1e-4 &&
          Math.abs(cwe[9] - lc[13]) < 1e-4 &&
          Math.abs(cwe[10] - lc[14]) < 1e-4
        );
        const wxMorphing = !(
          Math.abs(stormV - lc[6]) < 5e-3 &&
          Math.abs(ovV - lc[7]) < 5e-3 &&
          Math.abs(sumSt - lc[8]) < 3.5e-2
        );
        const hasFlash = U.uFlash.value > 0.01 || (cloudU.uFlash2?.value || 0) > 0.01;
        const hasPtr = U.uClPtr.value.w >= 0.02;
        const aqHi = !!(ctx.AQ && ctx.AQ.lvl >= 2);
        const curF = ctx.state?.frame || 0;
        const idlePeriod = wxMorphing ? 2 : ((CFG.mobileLite || aqHi) ? 4 : 3);
        const immediateCloud = camMoved || cloudU.uAirPower.value.lengthSq() > 0 || cloudU.uPlume.value[0].w > 0 || cloudU.uMeteorEntryK.value.x > 0.005 || cloudU.uAirClearP.value.z > 0.005 || hasFlash || hasPtr || !this._cloudHasValid || !this.rtCloudPrev;
        let doCloudRender = false;
        let cloudBlend = 1.0;
        if (immediateCloud) {
          doCloudRender = true;
          cloudBlend = 1.0;
          this._cloudPrevValid = false;
          this._cloudIdlePhase = 0;
        } else if (!this._cloudPrevValid || this._cloudIdlePhase >= idlePeriod) {
          /* Double-buffered monotonic 60 Hz interpolation when camera is stationary:
             swap previous keyframe into rtCloudPrev, render fresh keyframe into rtCloud, advance 1/P .. P/P! */
          const tmpRt = this.rtCloudPrev;
          this.rtCloudPrev = this.rtCloud;
          this.rtCloud = tmpRt;
          this.blitMat.uniforms.tCloud.value = this.rtCloud.texture;
          this.blitMat.uniforms.tCloudPrev.value = this.rtCloudPrev.texture;
          doCloudRender = true;
          didCloudIdleRender = true;
          this._cloudPrevValid = true;
          this._cloudIdlePhase = 1;
          cloudBlend = 1 / idlePeriod;
        } else {
          this._cloudIdlePhase++;
          cloudBlend = Math.min(1.0, this._cloudIdlePhase / idlePeriod);
        }
        this.blitMat.uniforms.uCloudBlend.value = cloudBlend;
        if (doCloudRender) {
          this._lastClT = nowCl;
          this._lastClF = curF;
          this._cloudHasValid = true;
          this._cloudRenderCount++;
          lc[0] = cc.x; lc[1] = cc.z; lc[2] = cc.zoom; lc[3] = cc.yaw; lc[4] = cc.proj; lc[5] = nightV; lc[6] = stormV; lc[7] = ovV; lc[8] = sumSt;
          lc[9] = cwe[12]; lc[10] = cwe[13]; lc[11] = cwe[14]; lc[12] = cwe[8]; lc[13] = cwe[9]; lc[14] = cwe[10];
          /* CPU-precompute nearest coalescence neighbor (temporal low-pass + hysteresis) + 41x12 lobe table once/frame! */
        const clArr = U.uCl.value, metaArr = cloudU.uClMeta.value, stArr = cloudU.uClState.value, animArr = cloudU.uClAnim.value, exArr = cloudU.uClExtra.value, mgArr = this.clMerge;
        const viewMask = cloudViewMask(ctx.state.cam, clArr, metaArr, stArr, this.cloudVP);
        const needLobePack = !this._lobePacked || (nowCl - (this._lastLobeMs || 0)) >= 64 || wxMorphing || hasFlash || hasPtr
          || cloudU.uAirPower.value.lengthSq() > 0 || cloudU.uMeteorEntryK.value.x > 0.005 || cloudU.uAirClearP.value.z > 0.005;
        if (needLobePack) {
        this._lobePacked = true;
        this._lastLobeMs = nowCl;
        const ld = this.lobeData, wvx = cloudU.uClWindV.value.x, wvz = cloudU.uClWindV.value.y, wForceNow = Math.max(0, Math.min(1.45, cloudU.uClWindV.value.z || 0.24));
        const nowM = performance.now();
        /* Allow full real-time coalescence speed (up to 0.25s step) even during 150ms idle ticks so merging never slows 3x! */
        const dtM = this._lastMT ? Math.min(0.25, Math.max(0.001, (nowM - this._lastMT) * 0.001)) : 0.016;
        this._lastMT = nowM;
        const fract = x => x - Math.floor(x);
        const sstep = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
        for (let i = 0; i < 12; i++) {
          const c = clArr[i], st = stArr[i];
          if (c.z < 1 || st.z < 0.01) { mgArr[i].set(0, 0, 0, 0); this.clMergeIdx[i] = -1; continue; }
          const meta = metaArr[i], anim = animArr[i], ex = exArr[i], clObj = CLOUDS[i];
          const baseY = meta.x, sd = meta.y, ca = meta.z, sa = meta.w, invS = 1 / Math.max(c.z / 18, 1);
          let bestIdx = -1, bestD = 1e9, bx = 0, by = 0, bz = 0, bmk = 0;
          const prevIdx = this.clMergeIdx[i];
          for (let m = 0; m < 12; m++) {
            if (m === i) continue;
            const oc = clArr[m], ost = stArr[m];
            if (oc.z < 1 || ost.z < 0.14) continue;
            const dx = oc.x - c.x, dz = oc.y - c.y, distM = Math.hypot(dx, dz);
            if (distM < 1.5) continue;
            const stMerge = Math.min(st.y, ost.y);
            if (stMerge < 0.12) continue;
            const mergeReach = (m === prevIdx ? 1.44 : 1.30) + 0.28 * stMerge;
            const touchR = (c.z + oc.z) * mergeReach;
            const effScore = m === prevIdx ? distM * 0.86 : distM;
            if (distM < touchR && effScore < bestD) {
              bestD = effScore;
              bestIdx = m;
              const t0 = touchR * 0.38;
              const u = Math.max(0, Math.min(1, (distM - t0) / Math.max(1e-4, touchR - t0)));
              bmk = (1 - u * u * (3 - 2 * u)) * ost.z * sstep(0.12, 0.65, stMerge);
              const dy = metaArr[m].x - baseY;
              bx = (dx * ca + dz * sa) * invS;
              by = dy * invS;
              bz = (-dx * sa + dz * ca) * invS;
            }
          }
          this.clMergeIdx[i] = bestIdx;
          const curMg = mgArr[i];
          const wStep = Math.min(1, dtM * 0.55);
          if (bmk > 0.01) {
            if (curMg.w < 0.015) {
              curMg.set(bx, by, bz, curMg.w + (bmk - curMg.w) * wStep);
            } else {
              const pStep = Math.min(1, dtM * 1.4);
              curMg.x += (bx - curMg.x) * pStep;
              curMg.y += (by - curMg.y) * pStep;
              curMg.z += (bz - curMg.z) * pStep;
              curMg.w += (bmk - curMg.w) * wStep;
            }
          } else {
            /* Tahan xyz tetap diam sambil w memudar mulus ke 0 -> jembatan melarut halus di tempat tanpa meloncat! */
            curMg.w = Math.max(0, curMg.w - curMg.w * wStep - dtM * 0.04);
          }

          // Keep coalescence current offscreen. Only visible rows enter the march.
          if ((viewMask & (1 << i)) === 0) continue;
          /* Pack all 42 texels for cloud row i into this.lobeData (texel 40 = curFlat/curDens/curEdge/curDet, texel 41 = evapK/overcastK) */
          const rowOff = i * 42 * 4;
          const putL = (slot, x, y, z, w) => { const o = rowOff + slot * 4; ld[o] = x; ld[o + 1] = y; ld[o + 2] = z; ld[o + 3] = w; };
          const wr = st.x, ws = st.y, mir = st.w < 0 ? -1 : 1;
          const swPh = anim.w, swAmp = Math.max(0.35, Math.min(1.85, ex.y)), stSd = ex.w;
          const bt = swPh * 0.24;
          const swLobe = 0.75 + 0.50 * Math.max(0, Math.min(1, (swAmp - 0.55) / 0.90));
          const wsMorph = sstep(0, 0.94, ws);
          if (wsMorph < 0.99) {
            const ph = sd * 0.37, mType = fract(sd * 0.6180339);
            const wDirLx0 = wvx * ca + wvz * sa, wDirLz0 = -wvx * sa + wvz * ca;
            const wdQx0 = wDirLx0 * mir, wdQz0 = wDirLz0, wdLen0 = Math.max(Math.hypot(wdQx0, wdQz0), 0.001);
            const wdNx0 = wdQx0 / wdLen0, wdNz0 = wdQz0 / wdLen0;
            const leanK = Math.max(0, wForceNow - 0.22) * 1.9;
            const deckW = 1.0 + 0.10 * ws + Math.min(0.14, leanK * 0.07), deckH = 1.0 + 0.18 * ws;
            for (let k = 0; k < 7; k++) {
              const driftL = Math.sin(bt + k * 1.73 + sd) * 0.22 * swLobe;
              const liftL  = Math.cos(bt * 0.80 + k * 2.11 - sd) * 0.10 * swLobe;
              const pulseL = 1.0 + 0.022 * Math.sin(bt * 1.05 + k * 1.4 + sd);
              const cx = Math.sin(k * 2.1 + ph) * 10.0 * deckW + driftL;
              const cy = 5.8 + k * 0.7 + Math.sin(k * 3.0 + ph) * 0.5 + liftL;
              const cz = Math.cos(k * 1.7 + ph * 0.8) * 5.0 * deckW + Math.cos(bt * 0.72 + k * 1.3 + sd) * 0.14 * swLobe;
              const rx = (8.2 + 3.0 * Math.sin(k * 1.3 + ph)) * deckW * pulseL;
              const ry = (2.8 + 0.5 * Math.cos(k + ph)) * deckH;
              const rz = (5.6 + 1.5 * Math.sin(k * 0.9 + ph)) * deckW * pulseL;
              putL(k * 2, cx, cy, cz, 0);
              putL(k * 2 + 1, 1 / rx, 1 / ry, 1 / rz, 0);
            }
            const hVar1 = 0.78 + 0.40 * fract(sd * 1.37), hVar2 = 0.78 + 0.42 * fract(sd * 2.13);
            const mS = sstep(0.25, 0.75, mType);
            const domL = 0.88 + 0.32 * mS, domR = 1.18 - 0.34 * mS;
            const jx = Math.sin(sd * 1.9) * 1.8, jz = Math.cos(sd * 1.3) * 1.15;
            const headSw = Math.sin(bt * 0.85 + sd * 2.1) * 0.22 * swLobe;
            /* Upper cumulus turrets lean gently downwind as wind speed rises! */
            putL(14, -6.0 + jx + headSw + wdNx0 * leanK * 0.8,       9.6 + 1.1 * hVar1,  1.0 + jz + wdNz0 * leanK * 0.8,       4.1 * domL * (0.86 + 0.22 * hVar1));
            putL(15,  5.0 - jx * 0.6 + headSw + wdNx0 * leanK * 1.0, 10.5 + 1.1 * hVar2, -2.0 - jz * 0.5 + wdNz0 * leanK * 1.0, 4.7 * domR * (0.86 + 0.22 * hVar2));
            putL(16,  5.5 - jx * 0.5 + headSw * 1.2 + wdNx0 * leanK * 1.65, 13.5 + 1.2 * hVar2, -2.0 - jz * 0.5 + wdNz0 * leanK * 1.65, 3.2 * domR * hVar2);
            putL(17, -6.5 + jx * 0.8 + headSw * 1.2 + wdNx0 * leanK * 1.45, 12.1 + 1.0 * hVar1,  1.5 + jz * 0.7 + wdNz0 * leanK * 1.45, 2.7 * domL * hVar1);
          }
          if (wsMorph > 0.01) {
            /* 3-Tier Varied Cumulonimbus Storm Anvils + Wind-Swept Plume Elongation:
               - Young Towering Cell (~25% / satellites): compact nascent anvil (anvRx ~11.5..15.5) + muscular tower
               - Classic Tropical Anvil (~45%): asymmetric medium-wide anvil (anvRx ~18..24)
               - Monster Sweeping Supercell (~30% heroes): massive downwind-swept anvil (anvRx ~26..33.5) + heavy mammatus! */
            const s1 = fract(stSd * 0.6180339), s2 = fract(stSd * 0.3819660 + 0.17), s3 = fract(stSd * 0.7548777 + 0.43), s4 = fract(stSd * 0.5698403 + 0.71), s5 = fract(stSd * 0.2918341 + 0.53);
            const isHeroCl = i < 8;
            const tierR = isHeroCl ? s5 : (s5 * 0.58);
            const anvSizeK = tierR < 0.26
              ? (0.56 + (tierR / 0.26) * 0.18)
              : tierR < 0.70
              ? (0.86 + ((tierR - 0.26) / 0.44) * 0.28)
              : (1.22 + ((tierR - 0.70) / 0.30) * 0.36);
            const wAnvStretch = 1.0 + Math.max(0, wForceNow - 0.35) * 0.24;
            const baseScaleK = 0.84 + anvSizeK * 0.22;
            const wDirLx = wvx * ca + wvz * sa, wDirLz = -wvx * sa + wvz * ca;
            const wdQx = wDirLx * mir, wdQz = wDirLz, wdLen = Math.max(Math.hypot(wdQx, wdQz), 0.001);
            const wdNx = wdQx / wdLen, wdNz = wdQz / wdLen;
            const tSwX = Math.sin(bt * 0.42 + stSd) * 0.08 * swLobe, tSwZ = Math.cos(bt * 0.36 + stSd * 1.3) * 0.05 * swLobe;
            const jX = (s1 - 0.5) * 1.8, jZ = (s2 - 0.5) * 1.1;
            const anvY = (15.6 + anvSizeK * 5.2) + (s3 - 0.5) * 1.8;
            const towerMidY = 8.0 + (anvY - 12.0) * 0.46;
            /* 3 menara konvektif kembang kol asimetris mengarah ke sisi upwind (-wdNx) */
            putL(23, -wdNx * (2.0 + anvSizeK * 0.5) + jX * 0.25 + tSwX * 0.25, 7.8 + (s2 - 0.5) * 0.5, -wdNz * (1.4 + anvSizeK * 0.3) + jZ * 0.25 + tSwZ * 0.25, (5.8 + s4 * 0.7) * baseScaleK);
            putL(24, -wdNx * 1.2 + jX * 0.48 + tSwX * 0.48, towerMidY + (s3 - 0.5) * 0.5, -wdNz * 0.8 + jZ * 0.45 + tSwZ * 0.48, (5.0 + s1 * 0.65) * baseScaleK);
            putL(25,  wdNx * (0.6 + wForceNow * 0.7) + jX * 0.65 + tSwX * 0.70, anvY - 3.4, wdNz * (0.4 + wForceNow * 0.5) + jZ * 0.60 + tSwZ * 0.70, (4.5 + s2 * 0.60) * baseScaleK);
            /* Kanopi Anvil variatif & tersapu jauh searah angin downwind! */
            const anvShift = (1.8 + anvSizeK * 3.4) * wAnvStretch;
            const anvCx = wdNx * anvShift + jX * 0.8 + tSwX, anvCz = wdNz * (anvShift * 0.65) + jZ * 0.6 + tSwZ;
            putL(26, anvCx, anvY, anvCz, 0);
            const anvRx = Math.min(34.0, (19.5 * anvSizeK + s4 * 2.6) * wAnvStretch);
            const anvRy = 2.45 + anvSizeK * 1.15 + s2 * 0.35;
            const anvRz = Math.min(17.5, 9.8 * (0.72 + anvSizeK * 0.36) + s1 * 1.4);
            putL(27, 1 / anvRx, 1 / anvRy, 1 / anvRz, 0);
            /* 6 kantong Mammatus proporsional terhadap ukuran anvil */
            for (let m = 0; m < 6; m++) {
              const ma = m * 1.05 + stSd * 2.13 + Math.sin(bt * 0.24 + m) * 0.04;
              const mS1 = fract(stSd * 1.17 + m * 0.37), mS2 = fract(stSd * 1.73 + m * 0.41), mS3 = fract(stSd * 2.41 + m * 0.29);
              const mxR = (5.4 + 3.4 * mS1) * (0.70 + anvSizeK * 0.38);
              const mzR = (3.2 + 1.8 * mS2) * (0.70 + anvSizeK * 0.34);
              const mRad = (2.0 + 0.55 * mS3) * (0.78 + anvSizeK * 0.26);
              const mY = (anvY - (2.15 + anvSizeK * 0.55)) + Math.sin(m * 2.0 + stSd * 1.3 + bt * 0.26) * 0.34;
              putL(28 + m, anvCx + Math.cos(ma) * mxR, mY, anvCz + Math.sin(ma) * mzR, mRad);
            }
            /* Dasar awan hujan bawah lebar rata & sayap shelf gelap proporsional terhadap tipologi badai */
            putL(34, (-12.2 + (s1 - 0.5) * 1.6) * baseScaleK, 6.4 + (s2 - 0.5) * 0.45,  2.6 + (s3 - 0.5) * 0.9, (4.7 + s4 * 0.65) * baseScaleK);
            putL(35, ( 12.6 + (s2 - 0.5) * 1.6) * baseScaleK, 6.2 + (s1 - 0.5) * 0.45, -2.2 + (s4 - 0.5) * 0.9, (4.9 + s3 * 0.65) * baseScaleK);
            putL(36, -wdNx * 0.5, 5.4, -wdNz * 0.3, 0);
            putL(37, 1 / ((16.8 + s1 * 2.0) * baseScaleK), 1 / (3.25 + s2 * 0.40), 1 / ((10.2 + s2 * 1.4) * baseScaleK), 0);
            /* Kubah Overshooting puncak konvektif asimetris (lebih dominan di sel muda & supercell kuat!) */
            if (s4 > 0.16 || anvSizeK < 0.78) putL(38, -wdNx * 1.6 + (s2 - 0.5) * 2.0, anvY + 1.9 + anvSizeK * 0.55, -wdNz * 1.1 + (s1 - 0.5) * 1.2, (3.8 + s3 * 1.0) * (0.85 + anvSizeK * 0.20));
            else putL(38, 0, 0, 0, -1);
          }
          const swTilt = sd * 1.618;
          const baseCut = 4.2 + (3.55 - 4.2) * Math.max(0, Math.min(1, wr * 0.45 + ws * 0.70));
          putL(39, Math.cos(swTilt), Math.sin(swTilt), 0.94 + 0.06 * Math.sin(swPh * 0.35 + sd * 3.7), baseCut);
          putL(40, clObj ? clObj.curFlat : ex.x, clObj ? clObj.curDens : 1.78, clObj ? clObj.curEdge : 1.48, clObj ? clObj.curDet : 1.38);
          putL(41, clObj ? (clObj.evapK || 0) : 0, cloudU.uOvercastK.value || 0, 0, 0);
        }
        if (viewMask) this.lobeTex.needsUpdate = true;
        }
        vu.uCloudViewMask.value = viewMask;
        const baseSteps = CFG.mobileLite ? 16 : Math.min(CFG.cloudSteps || 24, aqHi ? 18 : 24);
        /* Trim soft volumetric march steps & secondary self-shadow tap slightly during active camera motion -> cuts ~30% cloud GPU cost with zero visible lag! */
        const motionStepTrim = (!CFG.mobileLite && camMoved) ? (aqHi ? 4 : 6) : 0;
        vu.uClSteps.value = Math.max(CFG.mobileLite ? 14 : 16, baseSteps - motionStepTrim);
        vu.uClMaxHit.value = Math.min(CFG.cloudMaxPerPx || 2, 2);
        vu.uClShSteps.value = (CFG.mobileLite || aqHi || camMoved) ? 1 : Math.min(CFG.cloudShadowSteps || 2, 2);
        const isO = ctx.state.cam.isOrthographicCamera;
        this.blitNF.set(ctx.state.cam.near, ctx.state.cam.far, isO ? 1 : 0);
        this.blitTol.set(isO ? Math.max(3.5, ctx.viewH(ctx.CAM.cur.zoom) * 0.012) : 1.5, isO ? 0 : 0.025);
          renderer.setRenderTarget(this.rtCloud);
          renderer.autoClear = false;
          this.qCloud.render(renderer);
        }
      }
      /* Render contrail, hujan 3D, DAN petir + volumetric flash shaft ke readBuffer SEBELUM blitQ!
         -> Perut awan (rtCloud) secara fisik mengoklusi ujung atas petir & hujan, sehingga petir benar-benar muncul DARI DALAM awan (NOL overlap di atas awan!) */
      if (contrailMesh && contrailMesh.visible) {
        renderer.setRenderTarget(readBuffer);
        renderer.autoClear = false;
        ctx.state.cam.layers.set(5);
        renderer.render(this.preCloudScene, ctx.state.cam);
      }
      if (rain.visible) {
        renderer.setRenderTarget(readBuffer);
        renderer.autoClear = false;
        ctx.state.cam.layers.set(5);
        renderer.render(this.rainScene, ctx.state.cam);
      }
      if ((boltMesh && boltMesh.visible) || (flashBeam && flashBeam.visible)) {
        renderer.setRenderTarget(readBuffer);
        renderer.autoClear = false;
        ctx.state.cam.layers.set(5);
        renderer.render(this.cloudScene, ctx.state.cam);
      }
      if (hasVeil && cloudVeilU.uVeilK.value > 0.01) {
        const nowCir = performance.now();
        const cc = ctx.CAM.cur, lr = this._cirCam;
        const nightV = U.uNight.value;
        /* Lockstep 0ms update whenever camera moves (1:1 parity with cumulus, incl. live camWorld shake) so screen-space cirrus NEVER lags, snaps, or layer-pops! */
        const cirMoved = !(
          Math.abs(cc.x - lr[0]) < 1e-3 &&
          Math.abs(cc.z - lr[1]) < 1e-3 &&
          Math.abs(cc.zoom - lr[2]) < zoomTol &&
          Math.abs(cc.yaw - lr[3]) < 1e-4 &&
          Math.abs(cc.proj - lr[4]) < 2e-5 &&
          Math.abs(nightV - lr[5]) < 2e-3 &&
          Math.abs(cwe[12] - lr[6]) < 1e-3 &&
          Math.abs(cwe[13] - lr[7]) < 1e-3 &&
          Math.abs(cwe[14] - lr[8]) < 1e-3 &&
          Math.abs(cwe[8] - lr[9]) < 1e-4 &&
          Math.abs(cwe[9] - lr[10]) < 1e-4 &&
          Math.abs(cwe[10] - lr[11]) < 1e-4
        );
        const curFC = ctx.state?.frame || 0;
        const cirPeriod = 4;
        const immediateCir = cirMoved || U.uClPtr.value.w > 0.02 || cloudU.uPlume.value[0].w > 0 || cloudU.uAirPower.value.lengthSq() > 0 || cloudU.uMeteorEntryK.value.x > 0.005 || cloudU.uAirClearP.value.z > 0.005 || !this._cirHasValid || !this.rtCirrusPrev;
        let doCirRender = false;
        let cirBlend = 1.0;
        if (immediateCir) {
          /* Lockstep 1:1 update every moving frame with full CFG.cirrusLayers (matches cumulus rtCloud; zero half-rate jitter or layer-2 pop!) */
          doCirRender = true;
          cirBlend = 1.0;
          this._cirPrevValid = false;
          this._cirIdlePhase = 0;
        } else if ((!this._cirPrevValid || this._cirIdlePhase >= cirPeriod) && !(didCloudIdleRender && this._cirPrevValid)) {
          /* Stagger idle cirrus keyframes off cloud raymarch frames to keep frame pacing razor-flat! */
          const tmpCir = this.rtCirrusPrev;
          this.rtCirrusPrev = this.rtCirrus;
          this.rtCirrus = tmpCir;
          this.blitMat.uniforms.tCirrus.value = this.rtCirrus.texture;
          this.blitMat.uniforms.tCirrusPrev.value = this.rtCirrusPrev.texture;
          doCirRender = true;
          this._cirPrevValid = true;
          this._cirIdlePhase = 1;
          cirBlend = 1 / cirPeriod;
        } else {
          this._cirIdlePhase = Math.min(cirPeriod, this._cirIdlePhase + 1);
          cirBlend = Math.min(1.0, this._cirIdlePhase / cirPeriod);
        }
        this.blitMat.uniforms.uCirBlend.value = cirBlend;
        if (doCirRender) {
          lr[0] = cc.x; lr[1] = cc.z; lr[2] = cc.zoom; lr[3] = cc.yaw; lr[4] = cc.proj; lr[5] = nightV;
          lr[6] = cwe[12]; lr[7] = cwe[13]; lr[8] = cwe[14]; lr[9] = cwe[8]; lr[10] = cwe[9]; lr[11] = cwe[10];
          this._lastCirT = nowCir;
          this._lastCirF = curFC;
          this._cirHasValid = true;
          this._cirrusRenderCount++;
          renderer.setRenderTarget(this.rtCirrus);
          renderer.autoClear = false;
          this.qCirrus.render(renderer);
        }
      }
      const needBlit = hasCumOrRain || (hasVeil && cloudVeilU.uVeilK.value > 0.01);
      // Contrails are already drawn into readBuffer and stay physically occluded underneath tFuseCloud in GRADE;
      // only rain/lightning need pre-bloom blitQ separation so bolts never bloom through opaque storm bellies.
      const hasMidLayerFx = Boolean(
        rain.visible ||
        (boltMesh && boltMesh.visible) ||
        (flashBeam && flashBeam.visible)
      );
      if (!needBlit && !this.renderToScreen) {
        this.needsSwap = false;
        if (GRADE?.uniforms?.uFuseCloud) GRADE.uniforms.uFuseCloud.value = 0;
      } else if (!hasMidLayerFx && !this.renderToScreen && GRADE?.uniforms?.uFuseCloud) {
        /* Dry-frame fusion: skip full-res RGBA16F blitQ read+write pass and composite clouds/cirrus directly inside GRADE! */
        this.needsSwap = false;
        const gu = GRADE.uniforms;
        gu.uFuseCloud.value = 1;
        gu.uFuseHasCloud.value = hasCumOrRain ? 1 : 0;
        gu.uFuseVeilOn.value = this.volCloudMat.uniforms.uVeilOn.value;
        gu.uFuseVeilK.value = cloudVeilU.uVeilK.value;
        gu.tFuseCloud.value = this.rtCloud.texture;
        gu.tFuseCloudPrev.value = (this.rtCloudPrev || this.rtCloud).texture;
        gu.uFuseCloudBlend.value = this.blitMat.uniforms.uCloudBlend.value;
        gu.tFuseCirrus.value = this.rtCirrus.texture;
        gu.tFuseCirrusPrev.value = (this.rtCirrusPrev || this.rtCirrus).texture;
        gu.uFuseCirBlend.value = this.blitMat.uniforms.uCirBlend.value;
      } else {
        this.needsSwap = true;
        if (GRADE?.uniforms?.uFuseCloud) GRADE.uniforms.uFuseCloud.value = 0;
        this.blitMat.uniforms.tCol.value = readBuffer.texture;
        this.blitMat.uniforms.uHasCloud.value = hasCumOrRain ? 1 : 0;
        renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
        renderer.autoClear = false;
        this.blitQ.render(renderer);
      }
    } finally {
      /* Pulihkan projectionMatrix kamera setelah CloudOverlayPass selesai */
      ctx.state.cam.projectionMatrix.copy(this._savedProj);
      ctx.state.cam.projectionMatrixInverse.copy(this._savedInvProj);
      ctx.state.cam.layers.mask = prevMask;
      renderer.autoClear = oldAC;
    }
  }
  dispose() {
    this.rtCloud?.dispose();
    this.rtCloudPrev?.dispose();
    this.rtCirrus?.dispose();
    this.rtCirrusPrev?.dispose();
    this.lobeTex?.dispose();
    this.noise3DRT?.dispose();
    this.volCloudMat?.dispose();
    this.cirrusMat?.dispose();
    this.blitMat?.dispose();
  }
}
const cloudOvlPass = new CloudOverlayPass();
/* dua material GTAO siap pakai (ortho + perspektif) + patch NaN/shear Three.js + depth-aware bilateral upsample + free unused normalRenderTarget */
if (gtao) {
  if (gtao.normalRenderTarget) {
    if (gtao.normalRenderTarget.depthTexture) gtao.normalRenderTarget.depthTexture.dispose();
    gtao.normalRenderTarget.dispose();
    gtao.normalRenderTarget = { setSize() {}, dispose() {}, texture: null, depthTexture: null };
  }
  /* Guard GTAOShader cross(), snap half-res depth texel centers, fix Ortho parallel viewDir, clamp cosHorizons + Reverse-Z clip-space unprojection */
  gtao.gtaoMaterial.fragmentShader = gtao.gtaoMaterial.fragmentShader
    .replace('vec3 computeNormalFromDepth(const vec2 uv) {', 'vec3 computeNormalFromDepth(vec2 uv) {')
    .replace('ivec2 p = ivec2(uv * size);', 'ivec2 p = clamp(ivec2(uv * size), ivec2(0), ivec2(size) - ivec2(1)); uv = (vec2(p) + 0.5) / size;')
    .replace('vec3 viewDir = normalize(-viewPos.xyz);', '#if PERSPECTIVE_CAMERA == 1\n\t\t\t\tvec3 viewDir = normalize(-viewPos.xyz);\n\t\t\t#else\n\t\t\t\tvec3 viewDir = vec3(0.0, 0.0, 1.0);\n\t\t\t#endif')
    .replace('return normalize(cross(dpdx, dpdy));', 'vec3 _cN = cross(dpdx, dpdy); return dot(_cN, _cN) > 1e-10 ? normalize(_cN) : vec3(0.0, 0.0, 1.0);')
    .replace('vec2 sinHorizons = sqrt(1. - cosHorizons * cosHorizons);', 'cosHorizons = clamp(cosHorizons, -0.9999, 0.9999); vec2 sinHorizons = sqrt(max(vec2(0.0), 1. - cosHorizons * cosHorizons));');
  if (REV_Z) {
    gtao.gtaoMaterial.fragmentShader = gtao.gtaoMaterial.fragmentShader
      .replace('vec4 clipSpacePosition = vec4(vec3(screenPosition, depth) * 2.0 - 1.0, 1.0);', 'vec4 clipSpacePosition = vec4(screenPosition * 2.0 - 1.0, depth, 1.0);')
      .replace('if (depth >= 1.0)', 'if (depth <= 0.00002)');
  }
  gtao.gtaoMaterial.needsUpdate = true;
  /* Fix Three.js r180 PoissonDenoiseShader shear matrix mat2(sin,-cos,sin,cos) -> orthogonal rotation + texel-center normal snap + guard cross() + R8 SAMPLE_LUMINANCE + Reverse-Z */
  gtao.pdMaterial.defines.SAMPLE_LUMINANCE = 'a.r';
  gtao.pdMaterial.fragmentShader = gtao.pdMaterial.fragmentShader
    .replace('vec3 computeNormalFromDepth(const vec2 uv) {', 'vec3 computeNormalFromDepth(vec2 uv) {')
    .replace('ivec2 p = ivec2(uv * size);', 'ivec2 p = clamp(ivec2(uv * size), ivec2(0), ivec2(size) - ivec2(1)); uv = (vec2(p) + 0.5) / size;')
    .replace('mat2 rotationMatrix = mat2(noiseVec.x, -noiseVec.y, noiseVec.x, noiseVec.y);', 'mat2 rotationMatrix = mat2(noiseVec.y, -noiseVec.x, noiseVec.x, noiseVec.y);')
    .replace('return normalize(cross(dpdx, dpdy));', 'vec3 _cN = cross(dpdx, dpdy); return dot(_cN, _cN) > 1e-10 ? normalize(_cN) : vec3(0.0, 0.0, 1.0);');
  if (REV_Z) {
    gtao.pdMaterial.fragmentShader = gtao.pdMaterial.fragmentShader
      .replace('vec4 clipSpacePosition = vec4(vec3(screenPosition, depth) * 2.0 - 1.0, 1.0);', 'vec4 clipSpacePosition = vec4(screenPosition * 2.0 - 1.0, depth, 1.0);')
      .replace('if (depth == 1. ||', 'if (depth <= 0.00002 ||');
  }
  gtao.pdMaterial.needsUpdate = true;
  /* GTAO runs with output=Off (bilateral upsample is fused in sscsPass -> skip compiling dead gtao.blendMaterial shader!) */
  gtaoMatO = gtao.gtaoMaterial;
  gtaoMatP = gtaoMatO.clone();
  gtaoMatP.defines = Object.assign({}, gtaoMatO.defines, { PERSPECTIVE_CAMERA: 1 });
  gtaoMatP.needsUpdate = true;
  /* AO setengah resolusi dalam R8 (8x hemat VRAM & bandwidth!), di-upscale bilateral di sscsPass (0 extra HDR passes!). */
  const ss = gtao.setSize.bind(gtao);
  gtao._fullW = 4; gtao._fullH = 4; gtao._shrunk = false; gtao._idleF = 0;
  gtao.setSize = (w, h) => {
    const hw = Math.max(1, Math.round(w / 2)), hh = Math.max(1, Math.round(h / 2));
    gtao._fullW = hw; gtao._fullH = hh;
    if (gtao.enabled) {
      gtao._shrunk = false;
      ss(hw, hh);
    } else {
      gtao._shrunk = true;
      ss(4, 4);
    }
    gtaoMatO.uniforms.resolution.value.set(hw, hh);
    gtaoMatP.uniforms.resolution.value.set(hw, hh);
    if (sscsPass?.uniforms?.uGtaoHalfRes) sscsPass.uniforms.uGtaoHalfRes.value.set(hw, hh);
  };
  gtao.syncActiveMemory = (active) => {
    if (active) {
      gtao._idleF = 0;
      if (gtao._shrunk) {
        gtao._shrunk = false;
        ss(gtao._fullW, gtao._fullH);
        /* Always restore resolution uniform on BOTH Ortho & Persp materials so switching projection while shrunk never leaves a 4x4 AO tile bug! */
        gtaoMatO.uniforms.resolution.value.set(gtao._fullW, gtao._fullH);
        gtaoMatP.uniforms.resolution.value.set(gtao._fullW, gtao._fullH);
      }
    } else if (CFG.mobileLite && !gtao._shrunk && ++gtao._idleF >= 180) {
      gtao._shrunk = true;
      ss(4, 4);
    }
  };
  configureAoTargets(gtao);
  if (sscsPass?.uniforms?.tGtao) sscsPass.uniforms.tGtao.value = gtao.pdRenderTarget.texture;
  gtao.setSize(innerWidth * CFG.dpr, innerHeight * CFG.dpr);
}
// sanitasi HDR sebelum bloom (skip ShaderPass allocation on fastMobile where GRADE already sanitizes IEEE NaN/Inf!)
const SANE = CFG.fastMobile ? { enabled: false, setSize() {} } : new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  /* cek NaN/Inf lewat pola bit IEEE (eksponen semua 1). "x == x" bisa dioptimasi compiler jadi selalu benar (terbukti di
     SwiftShader/ANGLE): NaN di kanal G/B lolos, layar menampilkannya 0 → bintik MERAH di batang Monas saat transisi perspektif */
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; bool bad(float x){ return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u || abs(x) > 6e4; } void main(){ vec4 c = texture2D(tDiffuse, vUv); if (bad(c.r) || bad(c.g) || bad(c.b)) c.rgb = vec3(0.0); gl_FragColor = vec4(clamp(c.rgb, 0.0, 48.0), bad(c.a) ? 1.0 : c.a); }' });
if (!CFG.fastMobile) {
  SANE.material.depthTest = SANE.material.depthWrite = false;
  SANE.enabled = !CFG.taa; /* quad layar penuh tidak boleh menulis depth; saat TAA aktif sanitasi IEEE NaN/Inf sudah menyatu di TAAPass.res */
  composer.addPass(SANE);
}
/* ---------- TAA: kamera ortho digeser sub-piksel tiap frame (Halton 2,3), history direproyeksi lalu dijepit ke varians tetangga.
   Pada ortho dengan arah pandang yang sama, geser & zoom = transformasi afin layar yang tak bergantung kedalaman, jadi
   reproyeksi eksak tanpa velocity buffer. Saat rotasi (Q/E) bobot history diturunkan. History disimpan dalam ruang
   tonemap Karis supaya piksel terang (lampu, kilau kaca) tidak berkedip. Keluaran ditajamkan tipis, history tidak. */
const TAA_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
class TAAPass extends Pass {
  constructor() { super(); this.needsSwap = true; this.i = 0; this.valid = false;
    const o = { type: RT_TYPE, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.hist = [new THREE.WebGLRenderTarget(4, 4, o), new THREE.WebGLRenderTarget(4, 4, o)];
    this.res = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tCur: { value: null }, tHist: { value: null }, tDepth: { value: null }, uDepthOn: { value: 0 }, uRevZ: U.uRevZ, uRe: { value: new THREE.Matrix4() }, uZ: { value: 0 }, uTx: { value: new THREE.Vector2() }, uJitterUv: { value: new THREE.Vector2() }, uA: { value: 0.1 }, uValid: { value: 0 }, uZoomVel: { value: 0 } },
      vertexShader: TAA_V, fragmentShader: `uniform sampler2D tCur, tHist, tDepth; uniform float uDepthOn, uRevZ; uniform mat4 uRe; uniform float uZ, uA, uValid, uZoomVel; uniform vec2 uTx, uJitterUv; varying vec2 vUv;
        bool bad(float x){ return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u || abs(x) > 6e4; }
        vec3 tm(vec3 c){ if (bad(c.r) || bad(c.g) || bad(c.b)) c = vec3(0.0); c = clamp(c, 0.0, 48.0); return c / (1.0 + max(max(c.r, c.g), c.b)); }
        vec3 toY(vec3 c){ return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
        vec3 fromY(vec3 c){ return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
        vec3 hist(vec2 uv){ /* Catmull-Rom 5 tap (Jimenez) in Karis tonemapped space over linear HDR history -> zero firefly ringing & zero q2 blit pass! */
          vec2 sp = uv / uTx, tc = floor(sp - 0.5) + 0.5, f = sp - tc, f2 = f * f, f3 = f2 * f;
          vec2 w0 = f2 - 0.5 * (f3 + f), w1 = 1.5 * f3 - 2.5 * f2 + 1.0, w3 = 0.5 * (f3 - f2), w2 = 1.0 - w0 - w1 - w3, w12 = w1 + w2;
          vec2 t0 = (tc - 1.0) * uTx, t3 = (tc + 2.0) * uTx, t12 = (tc + w2 / w12) * uTx;
          vec3 r = tm(texture2D(tHist, vec2(t12.x, t0.y)).rgb) * w12.x * w0.y + tm(texture2D(tHist, vec2(t0.x, t12.y)).rgb) * w0.x * w12.y
            + tm(texture2D(tHist, t12).rgb) * w12.x * w12.y + tm(texture2D(tHist, vec2(t3.x, t12.y)).rgb) * w3.x * w12.y + tm(texture2D(tHist, vec2(t12.x, t3.y)).rgb) * w12.x * w3.y;
          float ws = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y; return max(r / ws, vec3(0.0)); }
        vec3 invTm(vec3 k){ float m = max(k.r, max(k.g, k.b)); return k / max(1.0 - m, 1e-3); }
        void main(){
          vec2 uvLo = uTx * 0.5, uvHi = vec2(1.0) - uvLo;
          vec2 curUv = clamp(vUv + uJitterUv, uvLo, uvHi);
          vec3 m1 = vec3(0.0), m2 = vec3(0.0), mn = vec3(1e3), mx = vec3(-1e3), cc = vec3(0.0), cSoft = vec3(0.0);
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec3 s = toY(tm(texture2D(tCur, clamp(curUv + vec2(i, j) * uTx, uvLo, uvHi)).rgb));
            float wS = (i == 0 && j == 0) ? 0.25 : ((i == 0 || j == 0) ? 0.125 : 0.0625);
            cSoft += s * wS;
            m1 += s; m2 += s * s; mn = min(mn, s); mx = max(mx, s); if (i == 0 && j == 0) cc = s; }
          /* 3x3 cross closest-depth reprojection + previous-frame depth-in-alpha validation: kills parallax & moving-vehicle ghosting at zero extra VRAM! */
          float zN = uZ;
          float zStore = 1.0;
          if (uDepthOn > 0.5) {
            float zC = texture2D(tDepth, curUv).r;
            float zL = texture2D(tDepth, clamp(curUv - vec2(uTx.x, 0.0), uvLo, uvHi)).r;
            float zR = texture2D(tDepth, clamp(curUv + vec2(uTx.x, 0.0), uvLo, uvHi)).r;
            float zD = texture2D(tDepth, clamp(curUv - vec2(0.0, uTx.y), uvLo, uvHi)).r;
            float zU = texture2D(tDepth, clamp(curUv + vec2(0.0, uTx.y), uvLo, uvHi)).r;
            float zBest = uRevZ > 0.5 ? max(zC, max(max(zL, zR), max(zD, zU))) : min(zC, min(min(zL, zR), min(zD, zU)));
            zStore = clamp(zBest, 0.0, 1.0);
            /* Sky / infinite far-plane guard: prevent Reverse-Z w≈0 division NaN/wild UV jumps during Perspective orbit! */
            bool isSkyDepth = uRevZ > 0.5 ? (zBest <= 0.00005) : (zBest >= 0.99995);
            if (isSkyDepth) { gl_FragColor = vec4(invTm(fromY(cc)), zStore); return; }
            zN = mix(zBest * 2.0 - 1.0, zBest, uRevZ);
          }
          vec4 p = uRe * vec4(vUv * 2.0 - 1.0, zN, 1.0);
          /* History behind the previous eye can project to valid mirrored UVs. */
          if (!(p.w > 1e-6)) { gl_FragColor = vec4(invTm(fromY(cc)), zStore); return; }
          vec2 pu = p.xy / p.w * 0.5 + 0.5;
          if (uValid < 0.5 || pu.x < 0.0 || pu.y < 0.0 || pu.x > 1.0 || pu.y > 1.0) { gl_FragColor = vec4(invTm(fromY(cc)), zStore); return; }
          float mv = length((pu - vUv) / uTx);
          float depthDisocc = 0.0;
          if (uDepthOn > 0.5) {
            float expPrevRaw = clamp(mix((p.z / p.w) * 0.5 + 0.5, p.z / p.w, uRevZ), 0.0, 1.0);
            /* Nearest-texel depth lookup prevents FP16 LinearFilter bleed across moving building silhouettes! */
            vec2 pTexUv = clamp((floor(pu / uTx) + 0.5) * uTx, uvLo, uvHi);
            float prevRaw = texture2D(tHist, pTexUv).a;
            float dTol = max(0.0028, abs(zStore) * 0.016);
            depthDisocc = smoothstep(dTol, dTol * 3.6, abs(expPrevRaw - prevRaw));
          }
          /* Pure camera zoom is a smooth affine scale, NOT parallax disocclusion: keep variance box relaxed unless depth proves disocclusion! */
          float disoccMv = mv * (1.0 - 0.85 * uZoomVel);
          float gamma = mix(1.82, 1.12, clamp(max(smoothstep(0.05, 0.30, disoccMv), depthDisocc), 0.0, 1.0));
          vec3 mu = m1 / 9.0, sg = sqrt(max(m2 / 9.0 - mu * mu, 0.0)), lo = max(mn, mu - sg * gamma), hi = min(mx, mu + sg * gamma);
          vec3 h = toY(hist(pu)), cen = 0.5 * (hi + lo), ext = max(0.5 * (hi - lo), vec3(1e-4)), dv = (h - cen) / ext, ad = abs(dv);
          float ma = max(ad.x, max(ad.y, ad.z)); if (ma > 1.0) h = cen + (h - cen) / ma; /* clip ke AABB varians, bukan clamp per kanal: tanpa geser warna */
          /* Guarantee valid GLSL clamp() bounds (minVal <= maxVal) even when uA rises to 0.45..0.55 during orbit/LOD/proj transitions! */
          float aLo = clamp(uA, 0.04, 0.85);
          float aHi = max(aLo, mix(0.28, 0.20, uZoomVel));
          float a = max(clamp(aLo + disoccMv * 0.012, aLo, aHi), depthDisocc * 0.86);
          vec3 curTgt = mix(cc, cSoft, clamp(uZoomVel * 0.06 + smoothstep(0.5, 3.0, mv) * 0.05, 0.0, 0.12) * (1.0 - depthDisocc * 0.90));
          gl_FragColor = vec4(invTm(fromY(mix(h, curTgt, a))), zStore); }` });
    this.out = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tRes: { value: null }, uTx: { value: new THREE.Vector2() }, uK: { value: 0.0 } },
      vertexShader: TAA_V, fragmentShader: `uniform sampler2D tRes; uniform vec2 uTx; uniform float uK; varying vec2 vUv;
        void main(){
          vec3 c = texture2D(tRes, vUv).rgb;
          if (uK < 0.005) { gl_FragColor = vec4(c, 1.0); return; }
          vec3 n = texture2D(tRes, vUv + vec2(0.0, uTx.y)).rgb, s = texture2D(tRes, vUv - vec2(0.0, uTx.y)).rgb,
            e = texture2D(tRes, vUv + vec2(uTx.x, 0.0)).rgb, w = texture2D(tRes, vUv - vec2(uTx.x, 0.0)).rgb;
          vec3 mn = min(c, min(min(n, s), min(e, w))), mx = max(c, max(max(n, s), max(e, w)));
          vec3 r = clamp(c + (4.0 * c - n - s - e - w) * uK * 0.25, mn, mx);
          gl_FragColor = vec4(r, 1.0); }` });
    this.q1 = new FullScreenQuad(this.res); this.q2 = new FullScreenQuad(this.out); }
  setSize(w, h) { this.hist.forEach(r => r.setSize(w, h)); this.res.uniforms.uTx.value.set(1 / w, 1 / h); this.out.uniforms.uTx.value.set(1 / w, 1 / h); this.valid = false; }
  render(renderer, writeBuffer, readBuffer) {
    const cur = this.hist[this.i], prev = this.hist[1 - this.i];
    this.res.uniforms.tCur.value = readBuffer.texture; this.res.uniforms.tHist.value = prev.texture; this.res.uniforms.uValid.value = this.valid ? 1 : 0;
    renderer.setRenderTarget(cur); this.q1.render(renderer);
    this.i = 1 - this.i; this.valid = true;
    /* Zero-copy bypass of TAAPass.out (cuts 1 full-res HalfFloat FBO store+load every frame!) when CAS=0 and no downstream pass mutates/swaps readBuffer */
    const cloudMutatesRead = Boolean(cloudOvlPass.enabled && ((contrailMesh && contrailMesh.visible) || rain.visible || (boltMesh && boltMesh.visible) || (flashBeam && flashBeam.visible)));
    const celActive = Boolean(CEL_PASS?.enabled);
    if (!this.renderToScreen && this.out.uniforms.uK.value < 0.005 && !cloudMutatesRead && !celActive) {
      this.needsSwap = false;
      composer.readBuffer = cur;
      composer.writeBuffer = (readBuffer === composer.renderTarget1) ? composer.renderTarget2 : composer.renderTarget1;
      return;
    }
    this.needsSwap = true;
    this.out.uniforms.tRes.value = cur.texture; renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.q2.render(renderer);
  }
}
/* [PERF] Hardware MSAA 2x on sceneRT + fused edge AA in GRADE handle smooth building edges without 3-pass SMAA overhead;
   keep 3-pass SMAAPass strictly opt-in via ?smaa (saves 3 full-res passes + 2 FBOs!). */
const smaa = (/[?&]smaa\b/.test(location.search) && !/nosmaa/.test(location.search) && !CFG.taa)
  ? (() => { const s = new SMAAPass(); composer.addPass(s); Object.values(s).forEach(v => { if (v && v.isMaterial) v.depthTest = v.depthWrite = false; }); return s; })()
  : { enabled: false };
const taa = (CFG.taa && !CFG.fastMobile)
  ? (() => { const t = new TAAPass(); composer.addPass(t); return t; })()
  : { enabled: false, valid: false, res: { uniforms: { uRe: { value: new THREE.Matrix4() }, uZ: { value: 0 }, tDepth: { value: null }, uDepthOn: { value: 0 }, uJitterUv: { value: new THREE.Vector2() }, uA: { value: 0.1 }, uZoomVel: { value: 0 } } }, out: { uniforms: { uK: { value: 0 } } }, setSize() {} };
/* [POST-TAA CLOUDS] Awan Style 02, cirrostratus, contrail, & tirai hujan dikomposit SETELAH TAA -> nol ghosting/smear dari reproyeksi depth tanah! */
composer.addPass(cloudOvlPass);
const JIT = { on: Boolean(CFG.taa && !CFG.fastMobile), k: 0, vp: new THREE.Matrix4(), vpPrev: new THREE.Matrix4(), projClean: new THREE.Matrix4(), invProjClean: new THREE.Matrix4(), had: false, yaw: 0 };
const _invVP = new THREE.Matrix4(), _v4 = new THREE.Vector4();
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
/* [EXPOSURE-NORMALIZED JIMENEZ DUAL-FILTER KAWASE BLOOM]
   Ganti 13-pass UnrealBloomPass berat -> 5-tap Karis soft-knee (exposure-normalized c*uExp) + Jimenez 13-tap downsample + 9-tap tent upsample!
   Terfusi langsung ke GRADE (0 extra composite pass, + free mip-derived Halation!) -> 3-4x lebih cepat & Pearl-Silk glow bersih di siang/sore/malam! */
class KawaseBloomPass extends Pass {
  constructor(w, h, mipCount = 4) {
    super();
    this.needsSwap = false;
    this.strength = 0.25; this.threshold = 1.24; this.radius = 0.85; this.exp = 1.06;
    /* True 3-mip Kawase pyramid on desktop (1/4 -> 1/8 -> 1/16 -> 1/8 -> 1/4) so tBloomMid provides genuine wide optical halation! */
    this.mipCount = Math.min(3, Math.max(2, mipCount | 0));
    const opts = { type: RT_TYPE, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.mips = [];
    for (let i = 0; i < this.mipCount; i++) this.mips.push(new THREE.WebGLRenderTarget(4, 4, opts));
    this.setSize(w, h);
    const V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    this.preMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uThr: { value: 1.24 }, uExp: { value: 1.06 } },
      vertexShader: V,
      fragmentShader: `
        uniform sampler2D tSrc; uniform vec2 uTx; uniform float uThr, uExp; varying vec2 vUv;
        float _kl(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
        vec3 _knee(vec3 raw){
          vec3 c = max(raw, vec3(0.0)) * uExp;
          float br = max(max(c.r, c.g), c.b);
          /* Creamy optical soft-knee lets sharp specular glass/metal/water glints & lamps bloom cleanly without washing out matte concrete! */
          float kn = max(uThr * 0.33, 0.22);
          float rq = clamp(br - uThr + kn, 0.0, 2.0 * kn);
          rq = (rq * rq) / (4.0 * kn + 1e-5);
          return c * (max(rq, br - uThr) / max(br, 1e-5));
        }
        void main(){
          vec2 o = uTx * 0.75;
          vec3 c0 = _knee(texture2D(tSrc, vUv).rgb);
          vec3 c1 = _knee(texture2D(tSrc, vUv + vec2( o.x,  o.y)).rgb);
          vec3 c2 = _knee(texture2D(tSrc, vUv + vec2(-o.x,  o.y)).rgb);
          vec3 c3 = _knee(texture2D(tSrc, vUv + vec2( o.x, -o.y)).rgb);
          vec3 c4 = _knee(texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb);
          float w0 = 2.0 / (1.0 + _kl(c0) * 0.42), w1 = 1.0 / (1.0 + _kl(c1) * 0.42), w2 = 1.0 / (1.0 + _kl(c2) * 0.42), w3 = 1.0 / (1.0 + _kl(c3) * 0.42), w4 = 1.0 / (1.0 + _kl(c4) * 0.42);
          vec3 res = (c0*w0 + c1*w1 + c2*w2 + c3*w3 + c4*w4) / max(w0 + w1 + w2 + w3 + w4, 1e-5);
          gl_FragColor = vec4(min(res, vec3(24.0)), 1.0);
        }`
    });
    this.downMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: { tSrc: { value: null }, uTx: { value: new THREE.Vector2() } },
      vertexShader: V,
      fragmentShader: `
        uniform sampler2D tSrc; uniform vec2 uTx; varying vec2 vUv;
        void main(){
          vec2 x = uTx;
          vec3 a = texture2D(tSrc, vUv + vec2(-2.0*x.x,  2.0*x.y)).rgb;
          vec3 b = texture2D(tSrc, vUv + vec2( 0.0,      2.0*x.y)).rgb;
          vec3 c = texture2D(tSrc, vUv + vec2( 2.0*x.x,  2.0*x.y)).rgb;
          vec3 d = texture2D(tSrc, vUv + vec2(-2.0*x.x,  0.0)).rgb;
          vec3 e = texture2D(tSrc, vUv).rgb;
          vec3 f = texture2D(tSrc, vUv + vec2( 2.0*x.x,  0.0)).rgb;
          vec3 g = texture2D(tSrc, vUv + vec2(-2.0*x.x, -2.0*x.y)).rgb;
          vec3 h = texture2D(tSrc, vUv + vec2( 0.0,     -2.0*x.y)).rgb;
          vec3 i = texture2D(tSrc, vUv + vec2( 2.0*x.x, -2.0*x.y)).rgb;
          vec3 j = texture2D(tSrc, vUv + vec2(-x.x,  x.y)).rgb;
          vec3 k = texture2D(tSrc, vUv + vec2( x.x,  x.y)).rgb;
          vec3 l = texture2D(tSrc, vUv + vec2(-x.x, -x.y)).rgb;
          vec3 m = texture2D(tSrc, vUv + vec2( x.x, -x.y)).rgb;
          vec3 res = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
          gl_FragColor = vec4(max(res, vec3(0.0)), 1.0);
        }`
    });
    this.upMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { tSrc: { value: null }, uTx: { value: new THREE.Vector2() }, uW: { value: 0.56 } },
      vertexShader: V,
      fragmentShader: `
        uniform sampler2D tSrc; uniform vec2 uTx; uniform float uW; varying vec2 vUv;
        void main(){
          vec2 x = uTx;
          vec3 s = texture2D(tSrc, vUv + vec2(-x.x,  x.y)).rgb
                 + texture2D(tSrc, vUv + vec2( x.x,  x.y)).rgb
                 + texture2D(tSrc, vUv + vec2(-x.x, -x.y)).rgb
                 + texture2D(tSrc, vUv + vec2( x.x, -x.y)).rgb;
          s += (texture2D(tSrc, vUv + vec2( 0.0,  x.y)).rgb
              + texture2D(tSrc, vUv + vec2( 0.0, -x.y)).rgb
              + texture2D(tSrc, vUv + vec2(-x.x,  0.0)).rgb
              + texture2D(tSrc, vUv + vec2( x.x,  0.0)).rgb) * 2.0;
          s += texture2D(tSrc, vUv).rgb * 4.0;
          gl_FragColor = vec4(s * (uW / 16.0), 1.0);
        }`
    });
    this.qPre = new FullScreenQuad(this.preMat);
    this.qDown = new FullScreenQuad(this.downMat);
    this.qUp = new FullScreenQuad(this.upMat);
  }
  get outputTexture() { return this.mips[0].texture; }
  get midTexture() { return this.mips[Math.min(2, this.mips.length - 1)].texture; }
  setSize(w, h) {
    /* Quarter-res Karis prefilter + 3-mip Jimenez pyramid (1/4 -> 1/8 -> 1/16): 4x fewer prefilter pixels, 2 fewer RT switches, silky glow! */
    let mw = Math.max(2, Math.round(w * 0.25)), mh = Math.max(2, Math.round(h * 0.25));
    for (let i = 0; i < this.mips.length; i++) {
      this.mips[i].setSize(mw, mh);
      mw = Math.max(2, Math.round(mw * 0.5)); mh = Math.max(2, Math.round(mh * 0.5));
    }
  }
  render(renderer, writeBuffer, readBuffer) {
    const oldAC = renderer.autoClear;
    renderer.autoClear = false;
    /* Exposure-Normalized Jimenez Dual-Filter Kawase Bloom Pyramid (dofA/dofB mati sudah dihapus -> 2 half-res 9-tap pass/frame hemat!) */
    this.preMat.uniforms.tSrc.value = readBuffer.texture;
    this.preMat.uniforms.uTx.value.set(1 / Math.max(1, readBuffer.width), 1 / Math.max(1, readBuffer.height));
    this.preMat.uniforms.uThr.value = this.threshold;
    this.preMat.uniforms.uExp.value = this.exp;
    renderer.setRenderTarget(this.mips[0]);
    this.qPre.render(renderer);
    for (let i = 1; i < this.mips.length; i++) {
      const prev = this.mips[i - 1], cur = this.mips[i];
      this.downMat.uniforms.tSrc.value = prev.texture;
      this.downMat.uniforms.uTx.value.set(1 / prev.width, 1 / prev.height);
      renderer.setRenderTarget(cur);
      this.qDown.render(renderer);
    }
    this.upMat.uniforms.uW.value = Math.min(0.76, Math.max(0.25, 0.56 * this.radius));
    for (let i = this.mips.length - 1; i > 0; i--) {
      const src = this.mips[i], dst = this.mips[i - 1];
      this.upMat.uniforms.tSrc.value = src.texture;
      this.upMat.uniforms.uTx.value.set(1.15 / src.width, 1.15 / src.height);
      renderer.setRenderTarget(dst);
      this.qUp.render(renderer);
    }
    renderer.autoClear = oldAC;
  }
}
const bloom = (CFG.bloomMips > 0)
  ? (() => {
      const b = new KawaseBloomPass(Math.round(innerWidth * CFG.dpr), Math.round(innerHeight * CFG.dpr), CFG.bloomMips);
      composer.addPass(b);
      return b;
    })()
  : {
      enabled: false, supported: false, strength: 0, threshold: 1.24, radius: 0.85, exp: 1.06,
      mips: [], outputTexture: null, midTexture: null, setSize() {},
    };
/* ---------- DYNAMIC-IMPORT WORLD B (Ilustrasi / Ligne Claire): 0 byte JS & 0 VRAM di mode Realism sampai tombol Ilustrasi diklik! ---------- */
let _wb = null, _wbGen = 0;
async function ensureWorldB() {
  if (_wb) return _wb;
  if (!ctx.worldBPromise) {
    const gen = _wbGen;
    ctx.worldBPromise = import('../world-b/index.js').then(async ({ initWorldB }) => {
      const wb = await initWorldB(ctx);
      if (gen !== _wbGen) {
        wb?.dispose?.();
        return null;
      }
      _wb = wb;
      ctx.worldB = wb;
      return wb;
    }).catch(err => {
      if (gen === _wbGen) ctx.worldBPromise = null;
      throw err;
    });
  }
  return ctx.worldBPromise;
}
function disposeWorldB() {
  _wbGen++;
  if (_wb) {
    _wb.dispose?.();
    _wb = null;
  }
  ctx.worldB = null;
  ctx.worldBPromise = null;
  ctx.state._rescanShadows = true;
  ctx.state._staticVisDirty = true;
}
const animeWorld = {
  get celPass() { return _wb ? _wb.animeWorld.celPass : null; },
  get fx() { return _wb ? _wb.animeWorld.fx : null; },
  update(opts) { if (_wb) _wb.animeWorld.update(opts); },
  resize(w, h, dpr) { if (_wb) _wb.animeWorld.resize(w, h, dpr); },
  swapTreeAtlas(on) { if (_wb) _wb.animeWorld.swapTreeAtlas(on); },
};
const celWorldGeo = {
  get root() { return _wb ? _wb.celWorldGeo.root : null; },
  update(opts) { return _wb ? _wb.celWorldGeo.update(opts) : false; },
};
const worldBArch = {
  get root() { return _wb ? _wb.worldBArch.root : null; },
  get built() { return _wb ? _wb.worldBArch.built : false; },
  update(opts) { return _wb ? _wb.worldBArch.update(opts) : 0; },
};
const CEL_PASS = {
  get enabled() { return _wb ? _wb.animeWorld.celPass.enabled : false; },
  set enabled(v) { if (_wb) _wb.animeWorld.celPass.enabled = v; },
};
const ANIME = {
  get fx() { return _wb ? _wb.animeWorld.fx : null; },
};
/* [OPTICAL TILT-SHIFT & DEPTH-AWARE MULTIRESOLUTION DOF]
   True Scheimpflug world-space tilted focal plane + signed Circle of Confusion (near FG < 0, sharp = 0, far BG > 0):
   - Full mode (desktop): 3 ultra-lean low-res passes (0.5x Karis prefilter+CoC -> 0.25x tent+near-dilate -> 0.5x 16-tap dual-mip circular aperture w/ sharp early-out)
   - Lite mode (mobile): 2 tiny 0.25x passes (0.25x prefilter+CoC -> 0.25x 8-tap circular aperture w/ sharp early-out)
   Zero full-res intermediate passes, zero frosted-glass per-pixel IGN speckle, lazy RT allocation & idle VRAM release! */
class BokehPass extends Pass {
  constructor(w, h, mode = 'full') {
    super();
    this.needsSwap = false;
    this.mode = mode;
    this._scale = mode === 'lite' ? 0.25 : 0.5;
    this._rtOpts = { type: RT_TYPE, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this._w = Math.max(2, w); this._h = Math.max(2, h);
    this._syncDims();
    this.rt = null;
    this.rtHalf = null;
    this.rtQtr = null;
    this._onTexChange = null;
    this._idleFrames = 0;
    this.uBokehOn = { value: 0 };
    const V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const sharedCocGLSL = `
      uniform vec2 uRes;
      uniform float uFocus, uBand, uStr, uScrim, uTopH, uMaxPx, uFocusSpan, uRevZ;
      uniform vec3 uFocusPos, uFocusNorm;
      uniform vec4 uAirKeep[4];
      uniform mat4 uInvProj, uCamWorld;
      float scrimAt(vec2 uv){ return smoothstep(1.0 - uTopH * 1.35, 1.0, uv.y); }
      bool isSkyB(float z){ return uRevZ > 0.5 ? (z <= 0.00004) : (z > 0.9992); }
      vec3 worldPosB(vec2 uv, float z){
        float nz = mix(z * 2.0 - 1.0, z, uRevZ);
        vec4 vp = uInvProj * vec4(uv * 2.0 - 1.0, nz, 1.0);
        vp /= max(vp.w, 1e-5);
        return (uCamWorld * vp).xyz;
      }
      /* 3D world-space bounding-sphere sharp mask for airborne jets & helicopters so zooming on aircraft never blurs them into foreground CoC */
      float airKeepAt(vec3 wp){
        float k = 0.0;
        for (int ai = 0; ai < 4; ai++) {
          vec4 a = uAirKeep[ai];
          if (a.w <= 0.5) break;
          float d = length(wp - a.xyz);
          k = max(k, 1.0 - smoothstep(a.w * 0.78, a.w * 1.18, d));
        }
        return k;
      }
      /* Signed Scheimpflug world-space CoC: negative = near foreground, 0 = sharp focal plane, positive = far background */
      float signedCocAt(vec2 uv, float z){
        float sc = scrimAt(uv) * uScrim * 0.62;
        if (isSkyB(z)) return clamp(sc, 0.0, 1.0);
        vec3 wp = worldPosB(uv, z);
        float airK = airKeepAt(wp);
        if (airK > 0.995) return 0.0;
        float span = max(uFocusSpan, 35.0);
        float sd = dot(wp - uFocusPos, uFocusNorm);
        float bandM = max(uBand * span * 1.65, 16.0);
        float rampM = max(span * 0.72, 48.0);
        float ad = abs(sd);
        float t = smoothstep(bandM, bandM + rampM, ad);
        /* Smooth C1 optical curve: crisp focal core with gradual silky roll-off */
        float mag = clamp(pow(t, 1.15) * uStr, 0.0, 1.0) * (1.0 - airK);
        float coc = (sd < 0.0 ? -mag : mag);
        float scA = sc * (1.0 - airK);
        if (scA > 0.005 && coc >= -0.05) coc = max(coc, scA);
        return clamp(coc, -1.0, 1.0);
      }`;
    const commonUniforms = {
      tDiffuse: { value: null },
      tDepth: { value: depthCopy.rt.texture },
      uRes: { value: new THREE.Vector2(w, h) },
      uFocus: { value: 0.5 }, uBand: { value: CFG.tilt.band }, uStr: { value: 1 },
      uScrim: { value: 1 }, uTopH: { value: 0.16 }, uMaxPx: { value: CFG.tilt.maxPx },
      uFocusPos: { value: new THREE.Vector3(0, 0, 0) },
      uFocusNorm: { value: new THREE.Vector3(0, 0.14, -0.99) },
      uAirKeep: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uFocusSpan: { value: 500 },
      uBokehQuality: { value: mode === 'lite' ? 0.5 : 1.0 },
      uInvProj: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uRevZ: U.uRevZ,
      uNight: U.uNight,
    };
    /* Pass 1: Nyquist-matched Karis-prefiltered HDR downsample + 4-tap conservative depth CoC (kills 3.5-6.4x crawling FG halos!) */
    this.preMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: Object.assign({}, commonUniforms, {
        uHalfRes: { value: new THREE.Vector2(this._hw, this._hh) },
      }),
      vertexShader: V,
      fragmentShader: `
        uniform sampler2D tDiffuse, tDepth;
        uniform vec2 uHalfRes;
        varying vec2 vUv;
        ${sharedCocGLSL}
        void main(){
          vec2 px = 1.0 / max(uRes, vec2(1.0));
          vec2 halfPx = 1.0 / max(uHalfRes, vec2(1.0));
          vec2 o = max(px * ${mode === 'lite' ? '1.5' : '0.75'}, halfPx * 0.35);
          vec2 uv0 = clamp(vUv + vec2(-o.x, -o.y), px, vec2(1.0) - px);
          vec2 uv1 = clamp(vUv + vec2( o.x, -o.y), px, vec2(1.0) - px);
          vec2 uv2 = clamp(vUv + vec2(-o.x,  o.y), px, vec2(1.0) - px);
          vec2 uv3 = clamp(vUv + vec2( o.x,  o.y), px, vec2(1.0) - px);
          vec3 c0 = min(max(texture2D(tDiffuse, uv0).rgb, vec3(0.0)), vec3(28.0));
          vec3 c1 = min(max(texture2D(tDiffuse, uv1).rgb, vec3(0.0)), vec3(28.0));
          vec3 c2 = min(max(texture2D(tDiffuse, uv2).rgb, vec3(0.0)), vec3(28.0));
          vec3 c3 = min(max(texture2D(tDiffuse, uv3).rgb, vec3(0.0)), vec3(28.0));
          /* Gentle Karis highlight-safe weighting preserves luminous bokeh orbs while eliminating sub-pixel shimmer */
          float w0 = 1.0 / (1.0 + dot(c0, vec3(0.2126, 0.7152, 0.0722)) * 0.16);
          float w1 = 1.0 / (1.0 + dot(c1, vec3(0.2126, 0.7152, 0.0722)) * 0.16);
          float w2 = 1.0 / (1.0 + dot(c2, vec3(0.2126, 0.7152, 0.0722)) * 0.16);
          float w3 = 1.0 / (1.0 + dot(c3, vec3(0.2126, 0.7152, 0.0722)) * 0.16);
          vec3 col = (c0 * w0 + c1 * w1 + c2 * w2 + c3 * w3) / max(w0 + w1 + w2 + w3, 1e-4);
          /* 4-tap footprint-matched CoC eliminates single-NearestFilter depth snapping across building silhouettes! */
          float k0 = signedCocAt(uv0, texture2D(tDepth, uv0).r);
          float k1 = signedCocAt(uv1, texture2D(tDepth, uv1).r);
          float k2 = signedCocAt(uv2, texture2D(tDepth, uv2).r);
          float k3 = signedCocAt(uv3, texture2D(tDepth, uv3).r);
          float kAvg = 0.25 * (k0 + k1 + k2 + k3);
          float kNear = min(min(k0, k1), min(k2, k3));
          float coc = kNear < -0.02 ? mix(kAvg, kNear, 0.55) : kAvg;
          gl_FragColor = vec4(col, coc * 0.5 + 0.5);
        }`
    });
    /* Pass 2 (Full mode): 1/4-res tent-blurred HDR mip (RGB) + dilated smooth near-foreground CoC (A) */
    this.qtrMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: { tHalf: { value: null }, uHalfTx: { value: new THREE.Vector2(1 / this._hw, 1 / this._hh) } },
      vertexShader: V,
      fragmentShader: `
        uniform sampler2D tHalf;
        uniform vec2 uHalfTx;
        varying vec2 vUv;
        void main(){
          vec4 c = texture2D(tHalf, vUv);
          vec4 a = texture2D(tHalf, clamp(vUv + vec2( uHalfTx.x * 1.5, 0.0), uHalfTx, vec2(1.0) - uHalfTx));
          vec4 b = texture2D(tHalf, clamp(vUv + vec2(-uHalfTx.x * 1.5, 0.0), uHalfTx, vec2(1.0) - uHalfTx));
          vec4 d = texture2D(tHalf, clamp(vUv + vec2(0.0,  uHalfTx.y * 1.5), uHalfTx, vec2(1.0) - uHalfTx));
          vec4 e = texture2D(tHalf, clamp(vUv + vec2(0.0, -uHalfTx.y * 1.5), uHalfTx, vec2(1.0) - uHalfTx));
          vec4 f = texture2D(tHalf, clamp(vUv + vec2( uHalfTx.x * 2.2,  uHalfTx.y * 2.2), uHalfTx, vec2(1.0) - uHalfTx));
          vec4 g = texture2D(tHalf, clamp(vUv + vec2(-uHalfTx.x * 2.2,  uHalfTx.y * 2.2), uHalfTx, vec2(1.0) - uHalfTx));
          vec4 h = texture2D(tHalf, clamp(vUv + vec2( uHalfTx.x * 2.2, -uHalfTx.y * 2.2), uHalfTx, vec2(1.0) - uHalfTx));
          vec4 k = texture2D(tHalf, clamp(vUv + vec2(-uHalfTx.x * 2.2, -uHalfTx.y * 2.2), uHalfTx, vec2(1.0) - uHalfTx));
          /* Tent-filtered 1/4-res HDR pyramid weighted slightly toward out-of-focus energy to prevent sharp leaks */
          float wc = 0.24 * (0.35 + abs(c.a * 2.0 - 1.0));
          float wa = 0.12 * (0.35 + abs(a.a * 2.0 - 1.0));
          float wb = 0.12 * (0.35 + abs(b.a * 2.0 - 1.0));
          float wd = 0.12 * (0.35 + abs(d.a * 2.0 - 1.0));
          float we = 0.12 * (0.35 + abs(e.a * 2.0 - 1.0));
          float wf = 0.07 * (0.35 + abs(f.a * 2.0 - 1.0));
          float wg = 0.07 * (0.35 + abs(g.a * 2.0 - 1.0));
          float wh = 0.07 * (0.35 + abs(h.a * 2.0 - 1.0));
          float wk = 0.07 * (0.35 + abs(k.a * 2.0 - 1.0));
          vec3 col = (c.rgb * wc + a.rgb * wa + b.rgb * wb + d.rgb * wd + e.rgb * we + f.rgb * wf + g.rgb * wg + h.rgb * wh + k.rgb * wk)
                   / max(wc + wa + wb + wd + we + wf + wg + wh + wk, 1e-4);
          /* Dilated smooth foreground CoC enables creamy out-of-focus foreground feathering over sharp subjects */
          float fgMax = max(max(max(max(max(0.0, -(c.a * 2.0 - 1.0)), max(0.0, -(a.a * 2.0 - 1.0))),
                                    max(max(0.0, -(b.a * 2.0 - 1.0)), max(0.0, -(d.a * 2.0 - 1.0)))),
                                max(max(0.0, -(e.a * 2.0 - 1.0)), max(0.0, -(f.a * 2.0 - 1.0)))),
                            max(max(0.0, -(g.a * 2.0 - 1.0)), max(max(0.0, -(h.a * 2.0 - 1.0)), max(0.0, -(k.a * 2.0 - 1.0)))));
          float fgAvg = (max(0.0, -(c.a * 2.0 - 1.0)) * 2.0 + max(0.0, -(a.a * 2.0 - 1.0)) + max(0.0, -(b.a * 2.0 - 1.0))
                       + max(0.0, -(d.a * 2.0 - 1.0)) + max(0.0, -(e.a * 2.0 - 1.0)) + max(0.0, -(f.a * 2.0 - 1.0))
                       + max(0.0, -(g.a * 2.0 - 1.0)) + max(0.0, -(h.a * 2.0 - 1.0)) + max(0.0, -(k.a * 2.0 - 1.0))) * 0.1;
          gl_FragColor = vec4(col, mix(fgAvg, fgMax, 0.68));
        }`
    });
    /* Pass 3: Dual-Mip Concentric Optical Aperture Disc Gather (16-tap full / 8-tap lite & AQ-L2) with Sharp-Region Early-Out */
    this.discMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, blending: THREE.NoBlending,
      uniforms: Object.assign({}, commonUniforms, {
        tHalf: { value: null }, tQtr: { value: null }, uHasQtr: { value: mode === 'full' ? 1 : 0 },
        uHalfRes: this.preMat.uniforms.uHalfRes,
      }),
      vertexShader: V,
      fragmentShader: `
        uniform sampler2D tHalf, tQtr;
        uniform vec2 uRes, uHalfRes;
        uniform float uMaxPx, uNight, uBokehQuality, uHasQtr;
        varying vec2 vUv;
        void main(){
          vec4 c0 = texture2D(tHalf, vUv);
          float coc0 = c0.a * 2.0 - 1.0;
          float absCoc = abs(coc0);
          float nearCoc = uHasQtr > 0.5 ? texture2D(tQtr, vUv).a : max(-coc0, 0.0);
          /* Sharp-region early-out: skips ALL bokeh taps on the entire in-focus band (~35-45% of screen pixels!) */
          if (absCoc < 0.012 && nearCoc < 0.012) {
            gl_FragColor = vec4(c0.rgb, 0.0);
            return;
          }
          vec2 px = 1.0 / max(uRes, vec2(1.0));
          vec2 halfPx = 1.0 / max(uHalfRes, vec2(1.0));
          float bgCoc = max(coc0, 0.0);
          float fgCoc = max(max(-coc0, 0.0), nearCoc);
          float actCoc = max(bgCoc, fgCoc);
          float rad = actCoc * uMaxPx;
          float mipK = uHasQtr > 0.5 ? smoothstep(3.2, 10.5, rad) : 0.0;
          /* Single-loop 12-tap staggered 3-radius optical aperture (4 inner + 8 alternating mid/outer desktop; 6-tap AQ-L2/mobileLite):
             60% fewer texture fetches than split BG/FG loops, 100% Nyquist disc overlap via rtHalf/rtQtr, ZERO ring step contours! */
          bool hiQ = (uBokehQuality > 0.72 && uHasQtr > 0.5);
          int nInner = hiQ ? 4 : 2;
          int nOuter = hiQ ? 8 : 4;
          vec3 bgSum = c0.rgb * (bgCoc > 0.012 ? 0.85 : 0.001);
          float bgWSum = (bgCoc > 0.012 ? 0.85 : 0.001);
          vec3 fgSum = vec3(0.0);
          float fgWSum = 0.0, fgCov = 0.0;
          float maxTapW = 0.85;
          if (coc0 < -0.012) {
            float l0 = dot(c0.rgb, vec3(0.2126, 0.7152, 0.0722));
            float b0 = 1.0 + smoothstep(0.90, 3.2, l0) * mix(0.22, 1.30, uNight) * (-coc0);
            fgSum += c0.rgb * b0 * 0.85;
            fgWSum += b0 * 0.85;
            fgCov += 0.85 * smoothstep(0.015, 0.16, -coc0);
          }
          vec2 radPx = max(rad * px, halfPx * (0.55 * smoothstep(0.012, 0.08, actCoc)));
          /* Inner ring (r = 0.40) */
          for (int i = 0; i < 4; i++) {
            if (i >= nInner) break;
            float ang = float(i) * (6.2831853 / float(nInner)) + 0.3927;
            vec2 su = clamp(vUv + vec2(cos(ang), sin(ang)) * (0.40 * radPx), px * 2.0, vec2(1.0) - px * 2.0);
            vec4 sh = texture2D(tHalf, su);
            float sCoc = sh.a * 2.0 - 1.0;
            vec3 sc = mipK > 0.01 ? mix(sh.rgb, texture2D(tQtr, su).rgb, mipK) : sh.rgb;
            float luma = dot(sc, vec3(0.2126, 0.7152, 0.0722));
            if (bgCoc > 0.012 && sCoc > 0.008) {
              float wDepth = smoothstep(0.008, max(bgCoc * 0.45, 0.06), sCoc);
              float orb = 1.0 + smoothstep(0.88, 3.2, luma) * mix(0.24, 1.38, uNight) * bgCoc;
              float w = wDepth * orb;
              bgSum += sc * w; bgWSum += w;
            }
            if (fgCoc > 0.012 && sCoc < -0.008) {
              float fgS = -sCoc;
              float orb = 1.0 + smoothstep(0.88, 3.2, luma) * mix(0.22, 1.30, uNight) * fgS;
              float wF = smoothstep(0.012, 0.16, fgS);
              fgSum += sc * wF * orb; fgWSum += wF * orb; fgCov += wF;
            }
            maxTapW += 1.0;
          }
          /* Staggered mid/outer ring (r = 0.74 / 0.96) */
          for (int i = 0; i < 8; i++) {
            if (i >= nOuter) break;
            float ang = float(i) * (6.2831853 / float(nOuter)) + 0.1963;
            float rOut = mod(float(i), 2.0) < 0.5 ? 0.74 : 0.96;
            vec2 su = clamp(vUv + vec2(cos(ang), sin(ang)) * (rOut * radPx), px * 2.0, vec2(1.0) - px * 2.0);
            vec4 sh = texture2D(tHalf, su);
            float sCoc = sh.a * 2.0 - 1.0;
            vec3 sc = mipK > 0.01 ? mix(sh.rgb, texture2D(tQtr, su).rgb, mipK) : sh.rgb;
            float luma = dot(sc, vec3(0.2126, 0.7152, 0.0722));
            if (bgCoc > 0.012 && sCoc > 0.008) {
              float wDepth = smoothstep(0.008, max(bgCoc * 0.45, 0.06), sCoc);
              float orb = 1.0 + smoothstep(0.88, 3.2, luma) * mix(0.24, 1.38, uNight) * bgCoc;
              float w = 0.92 * wDepth * orb;
              bgSum += sc * w; bgWSum += w;
            }
            if (fgCoc > 0.012 && sCoc < -0.008) {
              float fgS = -sCoc;
              float orb = 1.0 + smoothstep(0.88, 3.2, luma) * mix(0.22, 1.30, uNight) * fgS;
              float wF = 0.92 * smoothstep(0.012, 0.16, fgS);
              fgSum += sc * wF * orb; fgWSum += wF * orb; fgCov += wF;
            }
            maxTapW += 0.92;
          }
          vec3 bgCol = bgCoc > 0.012 ? (bgSum / max(bgWSum, 1e-4)) : c0.rgb;
          float fgAlpha = fgCoc > 0.012 ? smoothstep(0.02, 0.78, fgCov / max(maxTapW, 1e-4)) * smoothstep(0.015, 0.22, fgCoc) : 0.0;
          vec3 fgCol = fgWSum > 1e-4 ? (fgSum / fgWSum) : c0.rgb;
          vec3 outCol = mix(bgCol, fgCol, fgAlpha);
          /* A channel carries smooth foreground-over-sharp feather alpha so out-of-focus foreground towers blend cream-softly over sharp subjects! */
          gl_FragColor = vec4(outCol, fgAlpha);
        }`
    });
    this.uniforms = commonUniforms;
    this.qPre = new FullScreenQuad(this.preMat);
    this.qQtr = new FullScreenQuad(this.qtrMat);
    this.qDisc = new FullScreenQuad(this.discMat);
    this._ensureRTs();
  }
  _ensureRTs() {
    if (this.rt) return;
    this.rt = new THREE.WebGLRenderTarget(this._hw, this._hh, this._rtOpts);
    this.rtHalf = new THREE.WebGLRenderTarget(this._hw, this._hh, this._rtOpts);
    this.rtQtr = this.mode === 'full' ? new THREE.WebGLRenderTarget(this._qw, this._qh, this._rtOpts) : null;
    this.qtrMat.uniforms.tHalf.value = this.rtHalf.texture;
    this.qtrMat.uniforms.uHalfTx.value.set(1 / this._hw, 1 / this._hh);
    this.preMat.uniforms.uHalfRes.value.set(this._hw, this._hh);
    this.discMat.uniforms.tHalf.value = this.rtHalf.texture;
    this.discMat.uniforms.tQtr.value = this.rtQtr ? this.rtQtr.texture : this.rtHalf.texture;
    this._onTexChange?.(this.rt.texture);
  }
  _releaseRTs() {
    if (!this.rt) return;
    this.rt.dispose(); this.rt = null;
    this.rtHalf?.dispose(); this.rtHalf = null;
    this.rtQtr?.dispose(); this.rtQtr = null;
    this.qtrMat.uniforms.tHalf.value = null;
    this.discMat.uniforms.tHalf.value = null;
    this.discMat.uniforms.tQtr.value = null;
    this._onTexChange?.(null);
  }
  dispose() {
    this._releaseRTs();
    this.preMat.dispose(); this.qtrMat.dispose(); this.discMat.dispose();
  }
  get outputTexture() { return this.rt ? this.rt.texture : null; }
  _syncDims() {
    /* Cap bokeh working pyramid long-edge cleanly (<=600px desktop / <=240px mobileLite):
       sharp pixels always sample full-res tDiffuse, while 4..17px out-of-focus bokeh is Nyquist-identical
       at <=600px and stays <=1.0ms hardware GPU time on M4 even at Retina DPR 1.5+! */
    const rawW = Math.max(2, Math.round(this._w * (this.mode === 'lite' ? 0.25 : 0.40)));
    const rawH = Math.max(2, Math.round(this._h * (this.mode === 'lite' ? 0.25 : 0.40)));
    const maxLong = this.mode === 'lite' ? 240 : 600;
    const longDim = Math.max(rawW, rawH);
    const capK = longDim > maxLong ? (maxLong / longDim) : 1.0;
    this._hw = Math.max(2, Math.round(rawW * capK));
    this._hh = Math.max(2, Math.round(rawH * capK));
    this._qw = Math.max(2, Math.round(this._hw * 0.5));
    this._qh = Math.max(2, Math.round(this._hh * 0.5));
  }
  setSize(w, h) {
    this._w = Math.max(2, w); this._h = Math.max(2, h);
    this._syncDims();
    if (this.rt) {
      this.rt.setSize(this._hw, this._hh);
      this.rtHalf.setSize(this._hw, this._hh);
      if (this.rtQtr) this.rtQtr.setSize(this._qw, this._qh);
      this.qtrMat.uniforms.uHalfTx.value.set(1 / this._hw, 1 / this._hh);
      this.preMat.uniforms.uHalfRes.value.set(this._hw, this._hh);
    }
  }
  render(renderer, writeBuffer, readBuffer) {
    if (this.uniforms.uStr.value < 0.005 && this.uniforms.uScrim.value < 0.005) {
      this.uBokehOn.value = 0;
      if (CFG.mobileLite && ++this._idleFrames >= 180 && this.rt) this._releaseRTs();
      return;
    }
    this._idleFrames = 0;
    if (!this.rt) this._ensureRTs();
    this.uBokehOn.value = 1;
    const oldAC = renderer.autoClear;
    renderer.autoClear = false;
    this.preMat.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.rtHalf);
    this.qPre.render(renderer);
    if (this.rtQtr) {
      renderer.setRenderTarget(this.rtQtr);
      this.qQtr.render(renderer);
    }
    renderer.setRenderTarget(this.rt);
    this.qDisc.render(renderer);
    renderer.autoClear = oldAC;
  }
}
const bokehPass = (CFG.bokeh !== false && CFG.bokehMode !== 'off')
  ? (() => {
      const bp = new BokehPass(Math.round(innerWidth * CFG.dpr), Math.round(innerHeight * CFG.dpr), CFG.bokehMode || (CFG.mobileLite ? 'lite' : 'full'));
      composer.addPass(bp);
      return bp;
    })()
  : {
      enabled: false, rt: null, rtHalf: null, rtQtr: null,
      uBokehOn: { value: 0 }, outputTexture: null,
      uniforms: {
        uRes: { value: new THREE.Vector2(1, 1) },
        uFocus: { value: 0.5 }, uBand: { value: CFG.tilt.band }, uStr: { value: 0 },
        uScrim: { value: 1 }, uTopH: { value: 0.16 }, uMaxPx: { value: 0 },
        uFocusPos: { value: new THREE.Vector3() }, uFocusNorm: { value: new THREE.Vector3(0, 0.14, -0.99) },
        uAirKeep: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
        uFocusSpan: { value: 500 }, uBokehQuality: { value: 0 },
      },
      setSize() {},
    };
/* REALISM ENGINE 3.0 UBER PASS:
   - Fused Half-Res Linear HDR Circular Golden-Angle Vogel Disc Bokeh (pre-AgX -> true glowing HDR bokeh orbs!)
   - Fused Jimenez Kawase Bloom + Free Mip-Derived Kodak Warm Halation
   - Single-Pass CAS Sharpen (taa.out uK=0) + Exact Rec.2020 AgX Punchy + sRGB OETF + Top Scrim + Vignette + Film Grain! */
const GRADE = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null },
    tBloom: { value: null }, tBloomMid: { value: null },
    tBokeh: { value: null }, uBokehOn: { value: 1 },
    uBloomStr: { value: 0.25 }, uFxaaOn: { value: CFG.taa ? 0.0 : 1.0 },
    uRes: { value: new THREE.Vector2(innerWidth * CFG.dpr, innerHeight * CFG.dpr) },
    uFocus: { value: 0.5 }, uFocusUV: { value: new THREE.Vector2(0.5, 0.5) }, uBand: { value: CFG.tilt.band }, uStr: { value: 1 }, uScrim: { value: 1 }, uTopH: { value: 0.16 }, uMaxPx: { value: CFG.tilt.maxPx }, uPersp: { value: 0 },
    uFocusPos: { value: new THREE.Vector3(0, 0, 0) }, uFocusNorm: { value: new THREE.Vector3(0, 0.14, -0.99) }, uAirKeep: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uFocusSpan: { value: 500 }, uBokehDebug: { value: 0 },
    uNight: U.uNight, uHour: U.uHour, uWet: U.uWet, uStyl: U.uStyl, uRevZ: U.uRevZ, uAmt: { value: 1 }, uWarm: { value: 0 }, uWB: { value: new THREE.Vector3(1, 1, 1) }, uCel: U.uCel, uExp: { value: 1.06 },
    uHeat: U.uHeat, uFlash: U.uFlash, uCamWorldG: { value: new THREE.Matrix4() }, uSmogTexG: U.uSmogTex, uSmogXfG: U.uSmogXf, uWindG: U.uWind,
    uSunScr: { value: new THREE.Vector4(-2, -2, 0, 0) }, uMoonScr: { value: new THREE.Vector4(-2, -2, 0, 0) }, uAsp: { value: 1.5 },
    uSunHeat: { value: new THREE.Vector4(-2, -2, 0, 0) }, uSunHeatG: { value: 0 },
    uEntryLight: { value: new THREE.Vector4(0,0,0,0) },
    uEntryFlow: { value: new THREE.Vector4() },
    uMeteorShell: { value: new THREE.Vector4(0,0,0,0) },
    uEntryPulse: { value: new THREE.Vector4() },
    tDustWake: { value: null }, uDustCount: { value: 0 },
    tMeteorVol: { value: null }, uMeteorFieldCount: { value: 0 }, uMeteorVolGrid: { value: new THREE.Vector4(1, 1, 1, 1) }, uMeteorLook: { value: new THREE.Vector4(1, 1, 1, 1) }, uMeteorMarch: { value: new THREE.Vector2(1, 1) }, uMeteorFx: { value: new THREE.Vector3(1, 1, 1) },
    uMeteorVolBox: { value: Array.from({length:METEOR_FIELDS}, () => new THREE.Vector4()) },
    // A surface burst's street-level surge (src/disaster/surge-layer.js).
    tSurgeVol: { value: null }, uSurgeBox: { value: new THREE.Vector4() }, uSurgeK: { value: new THREE.Vector4() },
    tWakeSpine: { value: null }, uWakeCount: { value: 0 },
    // Per-field dust material (src/disaster/dust-material.js).
    ...Object.fromEntries(['A','B','C','D','E','F','G'].map(k => ['uMeteorMat' + k, { value: Array.from({length:METEOR_FIELDS}, () => new THREE.Vector4()) }])),
    uMeteorVolInfo: { value: Array.from({length:METEOR_FIELDS}, () => new THREE.Vector4()) },
    uMeteorFieldBox: { value: Array.from({length:METEOR_FIELDS}, () => new THREE.Vector4()) },
    uMeteorFieldInfo: { value: Array.from({length:METEOR_FIELDS}, () => new THREE.Vector4()) },
    uMeteorFieldDrift: { value: Array.from({length:METEOR_FIELDS}, () => new THREE.Vector4()) },
    uMeteorFieldDir: { value: Array.from({length:METEOR_FIELDS}, () => new THREE.Vector4(1, 0, 0, 0)) },
    uMeteorFieldAir: { value: Array.from({length:METEOR_FIELDS}, () => new THREE.Vector2()) },
    uMeteorContactY: { value: new THREE.Vector4() },
    uMeteorCurtain: { value: new THREE.Vector4(.7, .7, .7, .7) },
    uMeteorEntryPos: { value: new THREE.Vector4() },
    uMeteorEntryDir: { value: new THREE.Vector4(0, -1, 0, 0) },
    uMeteorEntryK: { value: new THREE.Vector4() },
    uMeteorTrailCount: { value: 0 },
    uMeteorTrailA: { value: Array.from({ length: 3 }, () => new THREE.Vector4()) },
    uMeteorTrailB: { value: Array.from({ length: 3 }, () => new THREE.Vector4()) },
    uMeteorTrailC: { value: Array.from({ length: 3 }, () => new THREE.Vector4()) },
    uMeteorPlumeCount: { value: 0 },
    uMeteorPlumeA: { value: Array.from({ length: 3 }, () => new THREE.Vector4()) },
    uMeteorPlumeB: { value: Array.from({ length: 3 }, () => new THREE.Vector4()) },
    uSkyHorColG: U.uSkyHorCol,
    uDustBox: { value: Array.from({length:4}, () => new THREE.Vector4()) },
    uDustAge: { value: new THREE.Vector4() },
    uDustFlow: { value: Array.from({length:4}, () => new THREE.Vector4()) },
    uMushCount: { value: 0 }, uMush: { value: Array.from({length:44}, () => new THREE.Vector4()) }, uMushSun: U.uSunDir, uWilson: { value: new THREE.Vector4() }, uWilsonK: { value: new THREE.Vector4() }, uNukeShell: { value: new THREE.Vector4() }, uNukeShellK: { value: new THREE.Vector4() },
    uNuclear: { value: 0 },
    uNukeDome: { value: new THREE.Vector4(0, 1, 0, 0) },
    uSlabBounds: { value: new THREE.Vector4(Number.isFinite(SX0) ? SX0 : -1e6, Number.isFinite(SZ0) ? SZ0 : -1e6, Number.isFinite(SX1) ? SX1 : 1e6, Number.isFinite(SZ1) ? SZ1 : 1e6) },
    uRiftCount: { value: 0 },
    uRift: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
    uRiftWave: { value: Array.from({ length: 2 }, () => new THREE.Vector4()) },
    uRiftMeta: { value: Array.from({ length: 2 }, () => new THREE.Vector4()) },
    // Radius and wake length are inactive at boot, before the optional visual module loads.
    // The default Vector4 W is 1 and previously lit two absent slots at world origin.
    uRiftProj: { value: idleRiftProjectorSlots() },
    // Per-slot velocity-driven teardrop morph: [stretch, transScale, taperOrBaseR, wakeEnv].
    uRiftProjMorph: { value: idleRiftProjectorMorph() },
    // Brief post-pinch-off outward refractive distortion pulse (max 2): [x, y, z, radius], [ageNorm, strength, ringWidth, 0]
    uRiftRebound: { value: Array.from({ length: 2 }, () => new THREE.Vector4()) },
    uRiftReboundK: { value: Array.from({ length: 2 }, () => new THREE.Vector4()) },
    // Live Alien optical & isolated debug-layer uniforms (zero new samplers):
    // uAlienDbgA: (dbgLensing, dbgSuctionBlur, dbgEmissive, dbgClip)
    // uAlienOpt:  (lensStrength, lensRadiusMul, blurStrength, blurMaxPx)
    // uAlienOpt2: (blurRadiusMul, blurDispPx, ringGlowMul, fluidExtMul)
    // uAlienOpt3: (lensMaxRatio, blurSwirlMix, nightLightMul, dbgFluid)
    uAlienDbgA: { value: new THREE.Vector4(1, 1, 1, 1) },
    uAlienOpt: { value: new THREE.Vector4(1.26, 4.30, 0.33, 72.0) },
    uAlienOpt2: { value: new THREE.Vector4(4.8, 1.15, 1.05, 0.66) },
    uAlienOpt3: { value: new THREE.Vector4(0.70, 0.15, 0.68, 1.0) },
    // uAlienSmoke: (reboundOpacity, strideOpacity, deathOpacity, deathAshBlend)
    // uAlienSmoke2: (reboundFadeErosion, 0, 0, 0)
    uAlienSmoke: { value: new THREE.Vector4(0.4, 0.44, 0.54, 0.72) },
    uAlienSmoke2: { value: new THREE.Vector4(0.56, 0.0, 0.0, 0.0) },
    uOutages: { value: Array.from({length: 4}, () => new THREE.Vector4(0,0,0,0)) },
    uImpactFront: { value: new THREE.Vector4(0,0,0,0) },
    uImpactDir: { value: new THREE.Vector4(1,0,0,0) },
    uImpactParams: { value: new THREE.Vector4(0,0,0,0) },
    // Disaster light field: 8 fire/crater point lights (xyz, reach) with their
    // power, plus the impact flash (xyz, reach; power in uFlashK).
    uFireLights: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
    uFireHeat: { value: new Float32Array(8) },
    uFlashLight: { value: new THREE.Vector4() }, uFlashK: { value: 0 },
    uInvProj: { value: new THREE.Matrix4() }, uSunView: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uAmbCol: { value: new THREE.Color(0.4, 0.4, 0.4) }, uTime: { value: 0 }, uZoomG: { value: 1.5 },
    uFuseCloud: { value: 0 }, uFuseHasCloud: { value: 0 }, uFuseVeilOn: { value: 0 }, uFuseVeilK: { value: 0 },
    tFuseCloud: { value: null }, tFuseCloudPrev: { value: null }, uFuseCloudBlend: { value: 1.0 },
    tFuseCirrus: { value: null }, tFuseCirrusPrev: { value: null }, uFuseCirBlend: { value: 1.0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse, tDepth, tBloom, tBloomMid, tBokeh;
    uniform sampler2D tFuseCloud, tFuseCloudPrev, tFuseCirrus, tFuseCirrusPrev;
    uniform float uFuseCloud, uFuseHasCloud, uFuseVeilOn, uFuseVeilK, uFuseCloudBlend, uFuseCirBlend;
    uniform vec2 uRes, uFocusUV;
    uniform float uFocus, uBand, uStr, uScrim, uTopH, uMaxPx, uPersp, uBloomStr, uBokehOn, uFxaaOn, uFocusSpan, uBokehDebug;
    uniform vec3 uFocusPos, uFocusNorm;
    uniform vec4 uAirKeep[4];
    uniform float uNight, uHour, uWet, uAmt, uWarm, uCel, uExp, uAsp, uHeat, uFlash, uRevZ; uniform float uStyl; uniform vec3 uWB;
    uniform vec4 uSunScr, uMoonScr, uSunHeat; uniform float uSunHeatG;
    uniform float uNuclear;
    uniform vec4 uNukeDome;
    uniform vec4 uSlabBounds;
    uniform int uRiftCount;
    uniform vec4 uRift[8];
    uniform vec4 uRiftWave[2];
    uniform vec4 uRiftMeta[2];
    uniform vec4 uRiftProj[4];
    uniform vec4 uRiftProjMorph[2];
    uniform vec4 uRiftRebound[2], uRiftReboundK[2];
    uniform vec4 uAlienDbgA, uAlienOpt, uAlienOpt2, uAlienOpt3, uAlienSmoke, uAlienSmoke2;
    uniform vec4 uOutages[4];
    uniform vec4 uEntryLight, uEntryFlow, uImpactFront, uImpactParams, uImpactDir;
    uniform vec4 uMeteorShell;
    uniform vec4 uFireLights[8], uFlashLight; uniform float uFireHeat[8], uFlashK;
    uniform vec4 uEntryPulse, uAirPulse[2];
    uniform vec2 uAirPower;
    uniform mat4 uInvProj, uCamWorldG; ${CFG.mobileShader ? '' : 'uniform sampler2D uSmogTexG;'} uniform vec4 uSmogXfG; uniform vec3 uWindG;
    uniform vec3 uSunView, uSunCol, uAmbCol, uSkyHorColG;
    uniform float uTime;
    uniform float uZoomG;
    varying vec2 vUv;
    float lum(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
    vec3 gViewPos(vec2 uv){ float z = texture2D(tDepth, uv).r; float nz = mix(z * 2.0 - 1.0, z, uRevZ); vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, nz, 1.0); return p.xyz / p.w; }
    vec3 hueOf(vec3 c){ return c / max(lum(c), 1e-4); }
    float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    float _gH(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    #define DUST_STEPS ${CFG.mobileShader ? 8 : 16}
    #define MUSH_STEPS ${CFG.mobileShader ? 32 : 60}
    ${dustWakeGLSL}
    #define METEOR_STEPS ${CFG.mobileShader ? 8 : 18}
    ${meteorFieldGLSL}
    float gPxPerM(float tAlong, vec3 rd) {
      float zv = max(0.05, tAlong * dot(rd, -uCamWorldG[2].xyz));
      float wv = abs(uInvProj[2][3]) > 1e-9 ? zv : 1.0;
      return 0.5 * uRes.y / max(1e-6, abs(uInvProj[1][1]) * wv);
    }

    // Terrain-conforming dynamic SDF outer accretion apron locked to the exact dome equator ellipse (Rx, Rz) at y = C.y.
    // Conforms to flat roads/plazas/lawns within +/- 2.2 m of C.y and bridges smoothly across carved craters & discarded voids
    // without diving down crater walls, shredding on tree canopies, or bleeding onto foreground buildings.
    vec3 renderRiftGroundRing(vec3 hdrIn, vec3 surface, vec4 surfN, vec3 rayOrig, vec3 rayDir, float camD) {
      if (uAlienDbgA.z < 0.5 || uAlienOpt2.z <= 0.001) return hdrIn;
      vec3 outCol = hdrIn;
      for (int ri = 0; ri < 2; ri++) {
        if (ri >= uRiftCount) break;
        int k = ri * 4;
        vec4 r0 = uRift[k], r1 = uRift[k + 1], r2 = uRift[k + 2];
        vec4 rw = uRiftWave[ri], rm = uRiftMeta[ri];
        float Rx = r0.w, Ry = r1.x, str = r2.w;
        float Rz = rw.x > 0.15 ? rw.x : Rx;
        if (Rx <= 0.15 || Ry <= 0.10 || str <= 0.005) continue;
        vec3 C = r0.xyz;
        float rMean = 0.5 * (Rx + Rz);
        float rEff = max(0.5, mix(rMean, Ry, 0.35));
        float occPad = max(0.45, min(2.2, rEff * 0.022));
        float tPlane = rayDir.y < -1e-4 ? (C.y - rayOrig.y) / rayDir.y : -1.0;
        bool hasPlane = tPlane > 0.0 && rayOrig.y > C.y;
        float surfDy = surface.y - C.y;
        float flatSurf = smoothstep(0.45, 0.78, abs(surfN.y)) * surfN.w;
        float nearSurf = camD < 5e4 ? (1.0 - smoothstep(0.85, 2.2, abs(surfDy))) * flatSurf : 0.0;
        float planeVis = hasPlane ? smoothstep(camD + occPad * 1.1, camD - occPad * 0.2, tPlane) : 0.0;
        float visK = max(planeVis, nearSurf);
        if (visK <= 0.002) continue;
        vec3 planeP = hasPlane ? (rayOrig + rayDir * tPlane) : surface;
        vec3 ringP = mix(planeP, surface, nearSurf);
        if (ringP.x < uSlabBounds.x || ringP.x > uSlabBounds.z || ringP.z < uSlabBounds.y || ringP.z > uSlabBounds.w) continue;
        float dy = clamp(ringP.y - C.y, -2.2, 2.2);
        vec2 relXZ = ringP.xz - C.xz - vec2(dy * rw.y, dy * rw.z);
        vec2 anisoQ = vec2(relXZ.x / Rx, relXZ.y / Rz);
        float rhoNorm = length(anisoQ);
        float phase = r1.z;
        float spin = r2.z;
        float phi = atan(anisoQ.y, anisoQ.x);
        float gulp = rm.y;
        // Wobble modulates only the outer feathery apron so the inner rhoNorm == 1.0 seam stays glued 1:1 to riftDomeEval.
        float wobble = 1.0 + 0.012 * sin(phi * 3.0 - phase * 0.65) + 0.006 * cos(phi * 5.0 + phase * 1.15);
        float rOutNorm = max(1.26, min(r1.y / max(0.5, rMean), 1.48)) * wobble;
        if (rhoNorm < 0.96 || rhoNorm > rOutNorm * 1.18) continue;

        float termR = clamp(rm.z, 0.0, 1.0);
        float pinchR = clamp(r2.y, 0.0, 1.0);
        float smallSoft = clamp(smoothstep(8.0, 28.0, rMean) * (1.0 - max(pinchR * 1.15, termR * 0.55)), 0.0, 1.0);
        float rNorm = clamp((rhoNorm - 1.0) / max(0.15, rOutNorm - 1.0), 0.0, 1.0);
        float spiral = phi * 3.0 + spin * (3.8 * log(max(0.20, rhoNorm)) - phase * 1.65);
        float cur1 = mix(0.55, 0.5 + 0.5 * sin(spiral + sin(phi * 2.0 + phase * 0.55) * 0.55), smallSoft);
        float cur2 = mix(0.50, 0.5 + 0.5 * cos(phi * 5.0 - spin * rhoNorm * 4.2 + phase * 1.8), smallSoft);
        float radialWave = mix(0.50, 0.5 + 0.5 * sin(rNorm * 8.0 + phase * 2.8), smallSoft);

        float softR = clamp(rm.w, 0.20, 2.5);
        float pxPerM = gPxPerM(max(hasPlane ? tPlane : camD, rEff), rayDir);
        float aaRho = clamp(1.8 / max(1.5, rMean * pxPerM), 0.006, 0.06);
        float innerIn = smoothstep(1.0 - aaRho * 1.2, 1.0 + aaRho * 0.5, rhoNorm);
        float seamW = max(aaRho * 1.6, 0.095 * (0.65 + 0.40 * softR));
        float seam = innerIn * exp(-pow((rhoNorm - 1.03) / seamW, 2.0));
        float apron = smoothstep(0.98, 1.05, rhoNorm) * pow(1.0 - smoothstep(1.00, rOutNorm, rhoNorm), 1.95);
        float feather = smoothstep(1.00, 1.10, rhoNorm) * (1.0 - smoothstep(rOutNorm * 0.62, rOutNorm * 1.18, rhoNorm)) * 0.16;
        float flow = 0.78 + 0.16 * cur1 + 0.06 * cur2 * radialWave;
        float pinchFade = pow(max(0.0, 1.0 - pinchR), 1.65);
        float pinchBoost = (1.0 + 0.24 * termR + 0.22 * gulp) * pinchFade;

        float energy = (seam * (0.62 + 0.12 * cur2) + apron * flow * 0.46 + feather * (0.24 + 0.10 * cur1))
                     * visK * str * pinchBoost * (0.66 + 0.24 * smallSoft) * uAlienOpt2.z;
        vec3 outerCrim = vec3(0.72, 0.0, 0.14);
        vec3 midMag = vec3(1.55, 0.0, 0.34);
        vec3 ringCol = mix(outerCrim, midMag, clamp(seam * 0.76 + cur1 * 0.24 * apron, 0.0, 1.0));
        float scorch = clamp((seam * 0.72 + apron * 0.54 + feather * 0.24) * visK * str * pinchFade, 0.0, 0.85);
        outCol = outCol * (1.0 - scorch) + ringCol * energy;
      }
      return outCol;
    }

    // Dynamic anisotropic tilted traveling-wave implicit SDF (identical to crater-shader.js evalDynamicVoidSDF).
    float riftDomeEval(vec3 p, float Rx, float Ry, float Rz, float dimple, vec4 rw, vec4 rm) {
      vec3 rel = p;
      rel.x -= rel.y * rw.y;
      rel.z -= rel.y * rw.z;
      float rr2 = (rel.x * rel.x) / max(0.01, Rx * Rx) + (rel.z * rel.z) / max(0.01, Rz * Rz);
      float hScale = max(0.45, 1.0 - dimple * exp(-rr2 / 0.19));
      float yn = max(0.0, rel.y) / max(0.05, Ry * hScale);
      float base = sqrt(rr2 + yn * yn) - 1.0;
      float wAmp = rw.w;
      if (wAmp > 0.0005 && abs(base) < wAmp + 0.16) {
        float phi = atan(rel.z, rel.x);
        float elev = atan(max(0.0, rel.y), max(0.05, length(rel.xz)));
        // C-inf smooth polar & equator taper kills the |r| apex cone cusp and locks the ground base ellipse cleanly.
        float polarEnv = smoothstep(0.03, 0.26, rr2) * smoothstep(0.0, 0.16, yn);
        float wave = (0.62 * sin(2.0 * phi - rm.x * 2.3 + elev * 1.4) + 0.38 * cos(3.0 * phi + rm.x * 3.4 - elev * 1.1)) * wAmp * polarEnv;
        base += wave - rm.y * 0.065 * polarEnv;
      }
      return base;
    }
    vec3 riftDomeGrad(vec3 p, float Rx, float Ry, float Rz, float dimple, vec4 rw, vec4 rm) {
      float eps = max(0.05, min(min(Rx, Rz), Ry) * 0.012);
      vec3 g = vec3(
        riftDomeEval(p + vec3(eps, 0.0, 0.0), Rx, Ry, Rz, dimple, rw, rm) - riftDomeEval(p - vec3(eps, 0.0, 0.0), Rx, Ry, Rz, dimple, rw, rm),
        riftDomeEval(p + vec3(0.0, eps, 0.0), Rx, Ry, Rz, dimple, rw, rm) - riftDomeEval(p - vec3(0.0, eps, 0.0), Rx, Ry, Rz, dimple, rw, rm),
        riftDomeEval(p + vec3(0.0, 0.0, eps), Rx, Ry, Rz, dimple, rw, rm) - riftDomeEval(p - vec3(0.0, 0.0, eps), Rx, Ry, Rz, dimple, rw, rm)
      );
      float gl = dot(g, g);
      return gl > 1e-10 ? g * inversesqrt(gl) : vec3(0.0, 1.0, 0.0);
    }

    // Dynamic ground-anchored pitch-black singularity rupture clamped strictly to y >= C.y (zero underground cylinder skirt)
    // soft optical dark penumbra transition, soft depth/ground embed, and silky Gaussian crimson photon rim.
    // (ZERO jagged binary cutout, ZERO razor-sharp sticker rim, ZERO red stripes when small or pinching off!)
    vec3 renderSingularityDome(vec3 hdrIn, vec3 rayOrig, vec3 rayDir, float camD, inout float domeOcc) {
      vec3 outCol = hdrIn;
      for (int ri = 0; ri < 2; ri++) {
        if (ri >= uRiftCount) break;
        int k = ri * 4;
        vec4 r0 = uRift[k], r1 = uRift[k + 1], r2 = uRift[k + 2];
        vec4 rw = uRiftWave[ri], rm = uRiftMeta[ri];
        float Rx = r0.w, Ry = r1.x, str = r2.w;
        float Rz = rw.x > 0.15 ? rw.x : Rx;
        if (Rx <= 0.15 || Ry <= 0.10 || str <= 0.005) continue;
        vec3 C = r0.xyz;
        float rMean = 0.5 * (Rx + Rz);
        float rEff = max(0.5, mix(rMean, Ry, 0.35));
        float dimple = clamp(r2.x, 0.0, 0.34);
        float pinch = clamp(r2.y, 0.0, 1.0);
        float termK = clamp(rm.z, 0.0, 1.0);
        float softK = clamp(rm.w > 0.01 ? rm.w : 1.05, 0.15, 2.5);
        float phase = r1.z;
        // Wide enough bound to hold the soft optical feathered penumbra & photon aura without clipping
        float boundPad = 1.52 + rw.w * 1.45 + rm.y * 0.14 + 0.30 * softK;
        vec3 invB = vec3(1.0 / (max(Rx, Rz) * boundPad), 1.0 / (Ry * boundPad), 1.0 / (max(Rx, Rz) * boundPad));
        vec3 ro = (rayOrig - C) * invB;
        vec3 rd = rayDir * invB;
        float a = dot(rd, rd);
        float b = dot(ro, rd);
        float c = dot(ro, ro) - 1.0;
        float disc = b * b - a * c;

        if (disc <= 0.0) continue;
        float sq = sqrt(disc);
        float tNear = (-b - sq) / a;
        float tFar = (-b + sq) / a;
        if (tFar <= 0.0) continue;
        float tStart = max(0.0, tNear);
        float occPad = max(0.45, min(2.2, rEff * 0.022));
        float tPlane = rayDir.y < -1e-4 ? (C.y - rayOrig.y) / rayDir.y : -1.0;
        bool hasPlane = tPlane > 0.0 && rayOrig.y > C.y;
        float tBaseLim = hasPlane ? tPlane : tFar;
        float tOccLim = camD + occPad * 0.6;
        float tLim = min(min(tFar, tBaseLim), tOccLim);
        if (tLim <= tStart) continue;

        float tHit = tStart;
        bool hitDome = false;
        float minF = 1e4;
        float tMinF = tStart;
        float fPrev = riftDomeEval((rayOrig + rayDir * tStart) - C, Rx, Ry, Rz, dimple, rw, rm);
        minF = fPrev;
        float dtB = (tLim - tStart) / 16.0;
        if (fPrev <= 0.0) {
          hitDome = true;
          tHit = tStart;
        } else {
          float tA = tStart;
          for (int s = 1; s <= 16; s++) {
            float tB = tStart + dtB * float(s);
            float fB = riftDomeEval((rayOrig + rayDir * tB) - C, Rx, Ry, Rz, dimple, rw, rm);
            if (fB < minF) { minF = fB; tMinF = tB; }
            if (fB <= 0.0) {
              float lo = tA, hi = tB;
              for (int it = 0; it < 5; it++) {
                float mid = 0.5 * (lo + hi);
                if (riftDomeEval((rayOrig + rayDir * mid) - C, Rx, Ry, Rz, dimple, rw, rm) <= 0.0) hi = mid; else lo = mid;
              }
              tHit = hi;
              hitDome = true;
              break;
            }
            tA = tB;
          }
          // 2-point local minimum refinement catches grazing silhouette hits that slipped between coarse steps
          if (!hitDome && minF < 0.45) {
            float tL = max(tStart, tMinF - dtB * 0.42);
            float tR = min(tLim, tMinF + dtB * 0.42);
            float fL = riftDomeEval((rayOrig + rayDir * tL) - C, Rx, Ry, Rz, dimple, rw, rm);
            float fR = riftDomeEval((rayOrig + rayDir * tR) - C, Rx, Ry, Rz, dimple, rw, rm);
            if (fL <= 0.0 || fR <= 0.0) {
              float lo = fL <= 0.0 ? max(tStart, tMinF - dtB) : tMinF;
              float hi = fL <= 0.0 ? tL : tR;
              for (int it = 0; it < 4; it++) {
                float mid = 0.5 * (lo + hi);
                if (riftDomeEval((rayOrig + rayDir * mid) - C, Rx, Ry, Rz, dimple, rw, rm) <= 0.0) hi = mid; else lo = mid;
              }
              tHit = hi;
              hitDome = true;
            } else {
              float denom = fL - 2.0 * minF + fR;
              if (denom > 1e-6) {
                float shift = clamp(0.5 * (fL - fR) / denom, -0.5, 0.5);
                float tQ = clamp(tMinF + shift * dtB * 0.42, tStart, tLim);
                float fQ = riftDomeEval((rayOrig + rayDir * tQ) - C, Rx, Ry, Rz, dimple, rw, rm);
                if (fQ < minF) { minF = fQ; tMinF = tQ; }
              }
              if (fL < minF) { minF = fL; tMinF = tL; }
              if (fR < minF) { minF = fR; tMinF = tR; }
            }
          }
        }

        float tEval = hitDome ? tHit : tMinF;
        vec3 evalP = rayOrig + rayDir * tEval;
        vec3 relP = evalP - C;
        float pxPerM = gPxPerM(max(tEval, rEff), rayDir);
        float rPx = max(1.5, rEff * pxPerM);
        // Sub-pixel anti-aliased SDF edge width + artist-tunable soft optical horizon feather
        float aaF = clamp(2.0 / rPx, 0.010, 0.08);
        float softWide = max(aaF, (0.16 + 0.05 * (1.0 - pinch)) * softK);

        // Single C0/C1-continuous signed silhouette coordinate across both the upper arch AND the y = C.y equator:
        // < 0 inside black core, 0 on horizon & front ground ellipse, > 0 outside.
        float sEdge = minF;
        float ndv = 0.0;
        float baseMargin = hasPlane ? max(0.0, tPlane - tEval) / max(1.0, rEff) : 1.0;
        if (hitDome) {
          vec3 N = riftDomeGrad(relP, Rx, Ry, Rz, dimple, rw, rm);
          ndv = clamp(abs(dot(N, -rayDir)), 0.0, 1.0);
          sEdge = -min(ndv * 0.42, baseMargin);
        }
        if (sEdge > softWide * 2.8 + 0.14) continue;

        // Tight pixel-accurate depth occlusion: foreground buildings/tripods cleanly occlude the dome without a 6-14 m
        // floating ground gap, and foreground-stopped rays never emit a fake crimson outline on occluder faces.
        bool hitOcc = !hitDome && (tOccLim < tBaseLim) && (tMinF >= tOccLim - max(0.08, dtB * 0.25));
        float silVis = hitOcc ? 0.0 : 1.0;
        float depthOcc = smoothstep(camD + occPad * 1.1, camD - occPad * 0.2, tEval);
        float groundEmbed = smoothstep(C.y - 0.65, C.y + 0.12, evalP.y);
        float strCov = smoothstep(0.004, 0.08, str);
        float spatialMask = clamp(depthOcc * groundEmbed * strCov, 0.0, 1.0);
        if (spatialMask <= 0.001) continue;

        // Pitch-black absorbing core centered cleanly on sEdge == 0 + soft velvety outer penumbra
        float coreCov = 1.0 - smoothstep(-0.08 * softK - aaF * 0.5, softWide, sEdge);
        float penumbra = exp(-pow(max(0.0, sEdge + 0.02 * softK) / max(0.03, softWide * 1.35), 2.0)) * (1.0 - coreCov) * 0.58 * clamp(softK, 0.35, 1.6);
        float voidAlpha = clamp((coreCov + penumbra * silVis) * spatialMask, 0.0, 1.0);

        // Unified silky crimson-magenta Fresnel rim (top arch) + exact plane-locked equatorial collar (front seam),
        // combined via max() so 3 & 9 o'clock join seamlessly with zero hotspot, gap, or mismatched double ring.
        float phi = atan(relP.z / Rz, relP.x / Rx);
        float smallClean = smoothstep(6.0, 22.0, rMean) * (1.0 - pinch);
        float pulseMod = mix(1.0, 0.88 + 0.12 * sin(phi * 3.0 - phase * 1.9 + rm.y * 2.0), smallClean);
        float pinchFade = pow(max(0.0, 1.0 - pinch), 1.55);
        float emGain = uAlienDbgA.z * uAlienOpt2.z * pinchFade * (1.0 + 0.30 * termK + 0.22 * rm.y);
        float ringW = (0.072 * softK + aaF * 0.95) * (1.0 - 0.30 * pinch);
        float photonHalo = exp(-pow((sEdge - 0.018 * softK) / max(0.020, ringW), 2.0)) * silVis;
        float hotEdge = exp(-pow((sEdge - 0.006 * softK) / max(0.012, ringW * 0.44), 2.0)) * silVis;
        float outerAura = exp(-pow((sEdge - 0.055 * softK) / max(0.04, ringW * 2.1), 2.0)) * 0.38 * silVis;
        float innerRuby = smoothstep(-0.18, -0.02, sEdge) * (1.0 - smoothstep(0.68, 0.96, ndv)) * coreCov * 0.11;
        float collarHalo = 0.0;
        float collarHot = 0.0;
        if (hasPlane && (!hitDome || baseMargin < 0.08)) {
          vec3 pPl = rayOrig + rayDir * tPlane;
          float rhoPl = length(vec2((pPl.x - C.x) / Rx, (pPl.z - C.z) / Rz));
          float plOcc = smoothstep(camD + occPad * 1.1, camD - occPad * 0.2, tPlane);
          float cW = max(aaF, 0.038 * (0.70 + 0.35 * softK));
          collarHalo = exp(-pow((rhoPl - 1.012) / (cW * 1.45), 2.0)) * plOcc;
          collarHot = exp(-pow((rhoPl - 1.004) / (cW * 0.62), 2.0)) * plOcc;
        }
        float combHalo = max(photonHalo, collarHalo);
        float combHot = max(hotEdge, collarHot);
        vec3 rimCol = (vec3(1.65, 0.0, 0.34) * combHalo
                     + vec3(3.10, 0.06, 0.66) * combHot
                     + vec3(0.62, 0.0, 0.13) * outerAura
                     + vec3(0.22, 0.0, 0.045) * innerRuby) * pulseMod * emGain;

        domeOcc = max(domeOcc, coreCov * spatialMask * (1.0 - 0.45 * combHalo * clamp(emGain, 0.0, 1.0)));
        outCol = outCol * (1.0 - voidAlpha) + rimCol * spatialMask * str;
      }
      return outCol;
    }
    // Asymmetric velocity-aligned teardrop SDF matching alien-projectile.js PROXY_VERT bit-for-bit.
    // +dir is the bulbous leading event horizon; -dir tapers into a pinched gravitational drop tail.
    float projTeardropEval(vec3 q, vec3 dir, float R, float stretch, float trans, float taper) {
      float zL = dot(q, dir);
      float uRaw = zL / max(0.02, R * stretch);
      float u = uRaw < 0.0 ? uRaw / (1.0 + 0.28 * taper) : uRaw;
      float uc = clamp(u, -1.0, 1.0);
      float asym = mix(1.0, (0.58 + 0.42 * uc) * (1.0 - 0.22 * (1.0 - uc)), taper);
      float rPerp = length(q - dir * zL);
      float qR = rPerp / max(0.02, R * trans * max(0.08, asym));
      return sqrt(qR * qR + u * u) - 1.0;
    }
    // Velocity-driven morphing singularity core (COMPRESSION bead -> RELEASE snap -> TRANSIT teardrop).
    // Renders the single authoritative pitch-black absorbing core + silky crimson-magenta Fresnel rim.
    vec3 renderSingularityProjectile(vec3 hdrIn, vec3 rayOrig, vec3 rayDir, float camD) {
      vec3 outCol = hdrIn;
      for (int pi = 0; pi < 2; pi++) {
        vec4 pA = uRiftProj[pi * 2];
        float R = pA.w;
        if (R <= 0.01) continue;
        vec4 pB = uRiftProj[pi * 2 + 1];
        vec4 pM = uRiftProjMorph[pi];
        vec3 dir = pB.xyz * inversesqrt(max(1e-8, dot(pB.xyz, pB.xyz)));
        float stretch = max(0.35, pM.x);
        float trans = max(0.18, pM.y);
        float taper = clamp(pM.z, 0.0, 0.92);
        // Shift bounding-ellipsoid center slightly aft to tightly wrap the elongated tapered tail.
        float zTailMul = 1.0 + 0.28 * taper;
        float zFwd = R * stretch * 1.45;
        float zAft = R * stretch * zTailMul * 1.45;
        float zHalf = 0.5 * (zFwd + zAft);
        vec3 bCenter = pA.xyz + dir * (0.5 * (zFwd - zAft));
        float rBound = R * trans * 1.95;
        vec3 oc = rayOrig - bCenter;
        float ocZ = dot(oc, dir), rdZ = dot(rayDir, dir);
        vec3 ocP = oc - dir * ocZ, rdP = rayDir - dir * rdZ;
        float invR = 1.0 / max(0.05, rBound), invZ = 1.0 / max(0.05, zHalf);
        vec3 ro = ocP * invR + dir * (ocZ * invZ);
        vec3 rd = rdP * invR + dir * (rdZ * invZ);
        float a = dot(rd, rd), b = dot(ro, rd), c = dot(ro, ro) - 1.0;
        float disc = b * b - a * c;
        if (disc <= 0.0) continue;
        float sq = sqrt(disc);
        float tNear = max(0.0, (-b - sq) / a);
        float tFar = (-b + sq) / a;
        if (tFar <= tNear || tNear > camD + R * 2.0) continue;

        float tHit = tNear, tMinF = tNear;
        bool hit = false;
        float fPrev = projTeardropEval((rayOrig + rayDir * tNear) - pA.xyz, dir, R, stretch, trans, taper);
        float minF = fPrev;
        float dtS = (tFar - tNear) / 8.0;
        if (fPrev <= 0.0) {
          hit = true;
        } else {
          float tA = tNear;
          for (int s = 1; s <= 8; s++) {
            float tB = tNear + dtS * float(s);
            float fB = projTeardropEval((rayOrig + rayDir * tB) - pA.xyz, dir, R, stretch, trans, taper);
            if (fB < minF) { minF = fB; tMinF = tB; }
            if (fB <= 0.0) {
              float lo = tA, hi = tB;
              for (int it = 0; it < 4; it++) {
                float mid = 0.5 * (lo + hi);
                if (projTeardropEval((rayOrig + rayDir * mid) - pA.xyz, dir, R, stretch, trans, taper) <= 0.0) hi = mid; else lo = mid;
              }
              tHit = hi; hit = true; break;
            }
            tA = tB;
          }
          if (!hit && minF < 0.45) {
            float fL = projTeardropEval((rayOrig + rayDir * max(tNear, tMinF - dtS * 0.42)) - pA.xyz, dir, R, stretch, trans, taper);
            float fR = projTeardropEval((rayOrig + rayDir * min(tFar, tMinF + dtS * 0.42)) - pA.xyz, dir, R, stretch, trans, taper);
            if (fL < minF) { minF = fL; tMinF = max(tNear, tMinF - dtS * 0.42); }
            if (fR < minF) { minF = fR; tMinF = min(tFar, tMinF + dtS * 0.42); }
          }
        }
        float tEval = hit ? tHit : tMinF;
        vec3 qEval = (rayOrig + rayDir * tEval) - pA.xyz;
        float rMinor = max(0.3, R * trans);
        float pxPerM = gPxPerM(max(tEval, rMinor), rayDir);
        float aaF = clamp(1.8 / max(1.0, rMinor * pxPerM), 0.015, 0.14);
        float vis = 1.0 - smoothstep(camD - max(1.2, rMinor * 0.35), camD + max(1.2, rMinor * 0.35), tEval);
        if (vis <= 0.001) continue;

        float sEdge = minF;
        float ndv = 0.0;
        if (hit) {
          float eps = max(0.03, rMinor * 0.02);
          float f0 = projTeardropEval(qEval, dir, R, stretch, trans, taper);
          vec3 N = normalize(vec3(
            projTeardropEval(qEval + vec3(eps, 0.0, 0.0), dir, R, stretch, trans, taper) - f0,
            projTeardropEval(qEval + vec3(0.0, eps, 0.0), dir, R, stretch, trans, taper) - f0,
            projTeardropEval(qEval + vec3(0.0, 0.0, eps), dir, R, stretch, trans, taper) - f0
          ) + vec3(1e-5));
          ndv = clamp(abs(dot(N, -rayDir)), 0.0, 1.0);
          sEdge = -ndv * 0.38;
        }
        if (sEdge > aaF * 3.8 + 0.36) continue;
        float uAx = clamp(dot(qEval, dir) / max(0.05, R * stretch), -1.2, 1.0);
        // Leading nose blazes hotter crimson-rose; pinched tail fades smoothly into the warped wake.
        float noseBias = mix(1.0, 0.42 + 0.88 * smoothstep(-0.85, 0.65, uAx), taper);
        float coreCov = 1.0 - smoothstep(-aaF * 1.4, aaF * 2.2 + 0.04, sEdge);
        float fres = exp(-pow((sEdge - 0.012) / max(0.04, aaF * 1.6 + 0.055), 2.0));
        float hot = exp(-pow(sEdge / max(0.022, aaF * 0.75 + 0.022), 2.0)) * noseBias;
        float aura = exp(-pow(max(0.0, sEdge - 0.04) / max(0.09, aaF * 2.6 + 0.14), 2.0)) * 0.36 * (1.0 - coreCov);
        float emK = uAlienDbgA.z * (0.75 + 0.45 * uAlienOpt2.z) * (0.90 + 0.10 * sin(uTime * 19.0 + uAx * 4.5 + float(pi) * 2.1));
        vec3 rimCol = (vec3(5.2, 0.07, 0.28) * fres * noseBias + vec3(8.8, 1.85, 2.75) * hot + vec3(2.4, 0.04, 0.16) * aura) * emK;
        outCol = outCol * (1.0 - coreCov * vis) + rimCol * vis;
      }
      return outCol;
    }
    float scrimAt(vec2 uv){ return smoothstep(1.0 - uTopH * 1.35, 1.0, uv.y); }
    float linD(float z){ return 1.0 / max(1.0 - z * 0.996, 0.002); }
    ${SOLAR_HEAT_GLSL}
    bool _badF(float x){ return (floatBitsToUint(x) & 0x7f800000u) == 0x7f800000u || abs(x) > 6e4; }
    /* Exact Blender/Three.js r180 AgX Tone Mapping + Exact sRGB OETF (SATU kali saja di akhir pipeline Linear HDR!) */
    vec3 agxContrast(vec3 x){
      vec3 x2 = x * x, x4 = x2 * x2;
      return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
    }
    vec3 agxLinearToDisplay(vec3 color){
      const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
        vec3(0.6274, 0.0691, 0.0164),
        vec3(0.3293, 0.9195, 0.0880),
        vec3(0.0433, 0.0113, 0.8956)
      );
      const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
        vec3(1.6605, -0.1246, -0.0182),
        vec3(-0.5876, 1.1329, -0.1006),
        vec3(-0.0728, -0.0083, 1.1187)
      );
      const mat3 AgXInsetMatrix = mat3(
        vec3(0.856627153315983, 0.137318972929847, 0.11189821299995),
        vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903),
        vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859)
      );
      const mat3 AgXOutsetMatrix = mat3(
        vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826),
        vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294),
        vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405)
      );
      color = LINEAR_SRGB_TO_LINEAR_REC2020 * max(color, vec3(0.0));
      color = AgXInsetMatrix * color;
      color = max(color, vec3(1e-10));
      color = clamp((log2(color) + 12.47393) / 16.50000, 0.0, 1.0);
      color = agxContrast(color);
      /* Creamy Soft Cinematic AgX look (Realism): respects native Rec.2020 AgX S-curve & highlight roll-off
         without stacking harsh secondary contrast or oversaturation. Mode Cel retains its stylized curve. */
      vec3 cOld = pow(max(color, vec3(0.0)), vec3(1.20));
      cOld = mix(vec3(dot(cOld, vec3(0.2126, 0.7152, 0.0722))), cOld, 1.20);
      float agxGamma = mix(1.11, 1.15, smoothstep(0.45, 1.65, uZoomG));
      vec3 cNew = pow(max(color, vec3(0.0)), vec3(agxGamma));
      cNew = mix(cNew, cNew * cNew * (3.0 - 2.0 * cNew), 0.14);
      float lN = dot(cNew, vec3(0.2126, 0.7152, 0.0722));
      float chromaK = mix(1.06, 1.18, smoothstep(0.12, 0.72, lN));
      cNew = max(mix(vec3(lN), cNew, chromaK), vec3(0.0));
      color = mix(cNew, cOld, uCel);
      color = AgXOutsetMatrix * color;
      color = pow(max(vec3(0.0), color), vec3(2.2));
      vec3 lin = clamp(LINEAR_REC2020_TO_LINEAR_SRGB * color, 0.0, 1.0);
      return mix(pow(lin, vec3(1.0 / 2.4)) * 1.055 - 0.055, lin * 12.92, step(lin, vec3(0.0031308)));
    }
    void main(){
      float zC = texture2D(tDepth, vUv).r;
      float rW = 1.0 - uCel;
      vec2 px = 1.0 / max(uRes, vec2(1.0));
      /* [HEAT HAZE SIANG JAKARTA] Gelombang udara konveksi panas bergoyang tipis di atas aspal terik siang hari! */
      vec2 sUv0 = vUv;
      /* [ATMOS v3] HEAT HAZE BERJANGKAR DUNIA */
      float isSkyC = uRevZ > 0.5 ? step(zC, 0.00005) : step(0.9985, zC);
      float heatK = ${CFG.mobileShader ? '0.0' : 'uHeat * rW * (1.0 - isSkyC) * clamp(smoothstep(0.9, 2.2, uZoomG) + uPersp * 0.65, 0.0, 1.0)'};
      float hotM = 0.0;
      ${CFG.mobileShader ? '' : `if (heatK > 0.02) {
        float nzC = mix(zC * 2.0 - 1.0, zC, uRevZ);
        vec4 hv = uInvProj * vec4(vUv * 2.0 - 1.0, nzC, 1.0); hv /= hv.w; vec3 hw = (uCamWorldG * hv).xyz;
        vec2 hu = clamp((hw.xz - uSmogXfG.xy) / uSmogXfG.zw, 0.0, 1.0);
        hotM = smoothstep(0.22, 0.62, texture2D(uSmogTexG, hu).r * 2.0) * (1.0 - smoothstep(0.8, 4.5, hw.y));
        if (hotM > 0.01) {
          vec2 hq = hw.xz * 0.85 - uWindG.xy * uTime * 1.1; float tH = uTime * 3.6;
          float wX = sin(hq.x * 1.7 + tH + sin(hq.y * 1.3 - tH * 0.7) * 1.4) * 0.6 + sin(hq.y * 3.1 - tH * 1.6 + hq.x * 0.8) * 0.4;
          float wY = sin(hq.y * 1.9 - tH * 1.25 + sin(hq.x * 1.1 + tH * 0.6) * 1.2) * 0.7 + 0.3;
          sUv0 = clamp(vUv + vec2(wX * 0.55, -abs(wY)) * px * heatK * hotM * 1.6, px, vec2(1.0) - px);
        }
      }`}
      /* [SOLAR HEAT MIRAGE] limb + nearby sky/clouds refract through the hot air column in front of the sun */
      vec2 sunW = sunHeatOffset(vUv, uSunHeat, uAsp, uTime);
      float outage = 0.;
      vec2 shockTap = vec2(0.0), domeTap = vec2(0.), nukeDomeTap = vec2(0.);
      vec2 riftSuctionTap = vec2(0.0), riftDispDir = vec2(1.0, 0.0), riftStretchTap = vec2(0.0);
      vec2 riftCoreUv = vec2(-10.0);
      float riftCorePx = 0.0;
      float riftDispK = 0.0, riftRefT = 1e9, riftRefR = 1.0;
      float nukeDispersion = 0.0;
      float incandescence = 0.0;
      vec3 disasterLight = vec3(0.0);
      vec2 airOffset = vec2(0.);
      vec2 condensate = vec2(0.); // cold edge and shade through the hot glare
      float shadowgraph = 0.;
      bool airActive = uEntryPulse.w > 0. || max(uAirPower.x,uAirPower.y) > .4;
      bool litByDisaster = isSkyC < .5 && (uFireLights[0].w > 0.0 || uFlashK > 0.0);
      bool outageActive = uOutages[0].w > 0. && isSkyC < .5 && uNight > .05;
      bool hasSolidRift = uRiftCount > 0 && (uRift[0].w > 0.15 || (uRiftCount > 1 && uRift[4].w > 0.15));
      bool riftProjActive = uRiftProj[0].w > 0.01 || uRiftProj[2].w > 0.01;
      bool riftWakeActive = uRiftProjMorph[0].w > 0.005 || uRiftProjMorph[1].w > 0.005;
      bool riftReboundActive = uRiftReboundK[0].y > 0.002 || uRiftReboundK[1].y > 0.002;
      float nukeOuter = uNukeDome.x > 1. ? uNukeDome.x : uImpactParams.x * 1.5;
      bool thermalShell = uNuclear > .5 && uImpactParams.w > .02 && uImpactFront.w > 1. && uImpactFront.w < nukeOuter;
      bool gRayReady = false;
      vec3 gRayWp = vec3(0.0), gRayDir = vec3(0.0, 0.0, -1.0), gRayOrig = vec3(0.0);
      if (outageActive || thermalShell || uMeteorShell.y > 0. || uWakeCount > 0 || uRiftCount > 0 || riftProjActive || riftWakeActive || riftReboundActive || (uImpactParams.x > 0.0 && isSkyC < .5) || uEntryLight.w > 0.0 || airActive || litByDisaster) {
        vec4 v = uInvProj * vec4(vUv*2.0-1.0, mix(zC*2.0-1.0,zC,uRevZ),1.0);
        vec3 wp = (uCamWorldG * (v / max(abs(v.w), 1e-5) * sign(v.w >= 0. ? 1. : -1.))).xyz;
        vec3 airRay;
        if (uPersp > .001) {
          if (isSkyC > .5) {
            vec4 vs = uInvProj * vec4(vUv * 2.0 - 1.0, 0.5, 1.0);
            airRay = normalize((uCamWorldG * (vs / vs.w)).xyz - uCamWorldG[3].xyz);
          } else {
            airRay = normalize(wp - uCamWorldG[3].xyz);
          }
          gRayOrig = uCamWorldG[3].xyz;
        } else {
          airRay = -uCamWorldG[2].xyz;
          gRayOrig = wp - airRay * dot(wp - uCamWorldG[3].xyz, airRay);
        }
        gRayWp = wp; gRayDir = airRay; gRayReady = true;
        if (outageActive) {
          for(int i=0; i<4; i++) {
            vec4 zone = uOutages[i];
            if (zone.w <= 0.) break;
            float edge = length(wp.xz-zone.xy) / max(1.,zone.z);
            outage = max(outage, zone.w * (1.-smoothstep(.7,1.,edge)));
          }
        }
        // Kinetic oblique impact shockwave shell (distinct from nuclear's tall spherical dome):
        // flatter, faster, sharper compression front strongly elongated downrange along
        // uImpactDir (hx, hz, obliqueSkew) and pinched uprange, coupling into the ejecta curtain.
        if (uMeteorShell.y > 0. && uImpactFront.w > 1.) {
          float sizeK = clamp((uImpactParams.x - 105.) / 435., 0., 1.);
          float domeHeight = .56 + .12 * sizeK;
          vec3 delta = wp - uImpactFront.xyz;
          vec3 pp = delta * vec3(1., 1. / domeHeight, 1.);
          vec3 rr = airRay * vec3(1., 1. / domeHeight, 1.);
          float inv = inversesqrt(dot(rr, rr));
          rr *= inv;
          float back = dot(pp, rr);
          vec3 side = pp - rr * back;
          vec2 dirXZ = side.xz * inversesqrt(.01 + dot(side.xz, side.xz));
          float align = dot(dirXZ, uImpactDir.xy);
          float dirScale = 1. + .58 * uImpactDir.z * align;
          float r = uImpactFront.w * dirScale;
          float rimWidth = (.62 + .026 * r) * (1. + .22 * sizeK);
          float sideLen = length(side);
          float gap = (sideLen - r) / rimWidth;
          float disc = max(0., r * r - dot(side, side));
          float crossing = sqrt(disc);
          // Distance from camera to front/back dome walls along view ray.
          float camD = max(0., dot(wp - uCamWorldG[3].xyz, airRay));
          float shellNear = (back - crossing) * inv;
          float shellFar = (back + crossing) * inv;
          // Depth-aware occlusion: only distort geometry lying behind the shell.
          float frontVis = smoothstep(.2, rimWidth + 1., shellFar) * (1. - smoothstep(camD, camD + rimWidth, shellFar));
          float nearVis = disc > 0. ? smoothstep(.2, rimWidth + 1., shellNear) * (1. - smoothstep(camD, camD + rimWidth, shellNear)) : 0.;
          vec3 cap = (pp - rr * (back + crossing)) * vec3(1., domeHeight, 1.);
          // Razor-sharp kinetic compression spike + deep rarefaction trough behind front.
          float crest = 1. - smoothstep(.01, .72, abs(gap));
          float trough = 1. - smoothstep(.04, 1.32, abs(gap + 1.05));
          // Trailing turbulent shimmer inside the shell behind the leading edge.
          float inShell = smoothstep(-.1, 1.6, -gap) * (1. - smoothstep(1.0, 4.4 + 2.0 * sizeK, -gap));
          float turbN = sin(dot(cap.xz, vec2(.13, -.09)) + uTime * 11.5) * cos(dot(cap.xz, vec2(.08, .15)) - cap.y * .16 - uTime * 8.4);
          float trailTurb = inShell * (.35 + .65 * turbN) * (.34 + .52 * sizeK);
          // Ground intersection collar coupling the oblique shock into the butterfly sweep.
          float groundBand = (1. - smoothstep(0., 7. + 16. * sizeK, abs(cap.y))) * (crest + .65 * trough);
          float face = smoothstep(-rimWidth * .35, 1.8 * rimWidth, cap.y);
          float vis = max(frontVis, nearVis * .85);
          float dirGain = clamp(1. + .62 * uImpactDir.z * align, .38, 1.68);
          float gain = uMeteorShell.y * vis * max(face, groundBand * .92) * dirGain;
          vec2 sidePx = (cap * mat3(uCamWorldG)).xy;
          vec2 axis = sidePx * inversesqrt(.01 + dot(sidePx, sidePx));
          vec2 perp = vec2(-axis.y, axis.x);
          float bendPower = 1. + .88 * sizeK;
          airOffset += px * (axis * (15.0 * crest - 7.4 * trough + 6.4 * groundBand) + perp * (4.6 * trailTurb)) * gain * bendPower;
          domeTap += px * axis * gain * (13.0 * crest + 4.8 * trough + 4.2 * groundBand) * bendPower;
          // Crisp shadowgraph optical density contrast (bright edge, dark rarefaction),
          // zero glowing sci-fi bubble tint.
          shadowgraph += gain * (.21 * crest - .15 * trough + .10 * groundBand) * (.85 + .42 * sizeK);
          condensate += gain * vec2(.012 * crest * crest, .026 * trough);
        }
        if (thermalShell) {
          // Real-physics 3D hemispherical + Mach-stem refractive shock dome:
          // Rankine-Hugoniot density jump (from live Mach number uNukeDome.y),
          // Gladstone-Dale refraction, Friedlander compression/rarefaction waveform,
          // analytical Abel spherical-shell path integral, Sakurai vertical stretch,
          // and exact depth-aware front/back occlusion in both Ortho and Perspective.
          float yieldK = uNukeDome.w;
          float domeH = mix(1.12, 1.18, yieldK);
          vec3 lineW = wp - uCamWorldG[3].xyz;
          float camD = isSkyC > .5 ? 1e5 : max(0., dot(lineW, airRay));
          vec3 rayOrig = uPersp > .001 ? uCamWorldG[3].xyz : (wp - airRay * dot(lineW, airRay));
          vec3 oc = (rayOrig - uImpactFront.xyz) * vec3(1., 1. / domeH, 1.);
          vec3 rd = airRay * vec3(1., 1. / domeH, 1.);
          float rdInv = inversesqrt(max(1e-6, dot(rd, rd)));
          vec3 rdN = rd * rdInv;
          float bD = dot(oc, rdN);
          float oc2 = dot(oc, oc);
          float R = uImpactFront.w;
          float Rdom = R * 1.07;
          float perp2 = max(0., oc2 - bD * bD);
          float perpDist = sqrt(perp2);
          float disc = Rdom * Rdom - perp2;
          float shellW = (10.5 + .082 * Rdom) * mix(1.0, 1.16, yieldK);
          float limb = (perpDist - Rdom) / shellW;
          float tNear = disc > 0. ? (-bD - sqrt(disc)) * rdInv : -bD * rdInv;
          float tFar = disc > 0. ? (-bD + sqrt(disc)) * rdInv : -bD * rdInv;
          float nearVis = smoothstep(-2., shellW * .35, tNear) * (1. - smoothstep(camD - shellW * .25, camD + shellW * .25, tNear));
          float farVis = disc > 0. ? smoothstep(2., shellW * .5, tFar) * (1. - smoothstep(camD - shellW * .25, camD + shellW * .25, tFar)) : 0.;
          vec3 hitNear = rayOrig + airRay * clamp(tNear, 0., camD);
          vec3 hitFar = rayOrig + airRay * clamp(tFar, 0., camD);
          float hemiNear = smoothstep(-shellW * .45, shellW * .35, hitNear.y - uImpactFront.y) * nearVis;
          float hemiFar = smoothstep(-shellW * .45, shellW * .35, hitFar.y - uImpactFront.y) * farVis;
          float vis = max(hemiNear, hemiFar * .68);
          float M = max(1.02, uNukeDome.y);
          float M2 = M * M;
          // Rankine-Hugoniot (gamma=1.4): delta-rho / rho_0 = (2.4 M^2 / (0.4 M^2 + 2)) - 1.
          float rhoJump = clamp((2.4 * M2) / (0.4 * M2 + 2.0) - 1.0, 0.0, 3.2);
          float fadeIn = smoothstep(4., 26., R);
          float fadeOut = 1. - smoothstep(.62, 1.0, R / max(1., nukeOuter));
          float blurScale = clamp(sqrt(max(0., uImpactParams.w) / 1.35), 0., 2.2);
          float dnStrength = clamp(rhoJump * .64 + .22 * (1. - R / max(1., nukeOuter)), 0., 1.95) * fadeIn * fadeOut * blurScale;
          if (vis > .002 && limb < 1.35 && dnStrength > .002) {
            vec3 hitP = hemiNear >= hemiFar * .68 ? hitNear : hitFar;
            vec3 relHit = hitP - uImpactFront.xyz;
            float hitY = max(0., relHit.y);
            // Mach-stem intensification where the hemispherical shock fuses with its ground reflection.
            float machH = max(24., .19 * Rdom);
            float machStem = 1. + .55 * (1. - smoothstep(0., machH, hitY));
            // Friedlander waveform: sharp Rankine-Hugoniot leading edge, positive compression shell, negative rarefaction trough.
            float leadLip = exp(-pow(max(0., limb) * 2.1, 2.)) * (1. - smoothstep(0., 1.18, max(0., -limb)));
            float xi = clamp(-limb / 1.60, 0., 1.);
            float friedPos = (1. - xi) * exp(-1.12 * xi) * smoothstep(.38, -.02, limb);
            float raref = exp(-pow((limb + 1.88) / .80, 2.));
            float secWave = yieldK * .44 * exp(-pow((limb + 3.25) / .96, 2.));
            // Analytical Abel optical path through compressed spherical shell (R_in..Rdom).
            float R_in = max(0., Rdom - shellW * 2.3);
            float discIn = max(0., R_in * R_in - perp2);
            float pathShell = disc > 0. ? clamp((sqrt(disc) - sqrt(discIn)) * 2. * rdInv / max(1., shellW * 2.5), 0., 2.4) : 0.;
            float tNoise = sin(dot(relHit.xz, vec2(.092, -.071)) + relHit.y * .078 - uTime * 9.5)
                         * cos(dot(relHit.xz, vec2(.061, .108)) - relHit.y * .064 + uTime * 7.2);
            float faceWarp = pathShell * (.28 + .18 * tNoise) * smoothstep(.1, -.5, limb);
            vec3 surfN = normalize(vec3(relHit.x, relHit.y / (domeH * domeH), relHit.z) + vec3(0., 1e-4, 0.));
            vec2 nScr = (surfN * mat3(uCamWorldG)).xy;
            float nLen = length(nScr);
            vec2 radDir = nLen > 1e-4 ? nScr / nLen : vec2(0., 1.);
            vec2 tanDir = vec2(-radDir.y, radDir.x);
            float wDome = vis * dnStrength * machStem;
            float lensDisp = (1.18 * leadLip + .72 * friedPos + secWave - .58 * raref + .40 * faceWarp);
            airOffset += px * (radDir * lensDisp * 17.5 + tanDir * tNoise * pathShell * 3.1) * wDome;
            float blurAmt = (.98 * leadLip + .88 * friedPos + .44 * raref + .56 * secWave + .38 * pathShell);
            nukeDomeTap += px * radDir * blurAmt * wDome * 16.5;
            nukeDispersion = max(nukeDispersion, clamp((leadLip + .55 * friedPos) * wDome, 0., 1.25));
            shadowgraph += wDome * (.24 * leadLip + .14 * friedPos - .19 * raref + .08 * secWave);
            // Humid Jakarta layer intersecting the expanding shock hemisphere.
            float wet = smoothstep(.08, .68, uWet);
            float layerH = .18 * uImpactParams.x;
            if (wet > .0 && Rdom > layerH && airRay.y < -.01) {
              float tLayer = (uImpactFront.y + layerH - rayOrig.y) / airRay.y;
              if (tLayer > 0. && tLayer < camD) {
                vec3 pLay = rayOrig + airRay * tLayer - uImpactFront.xyz;
                float bandW = abs(length(pLay * vec3(1., 1. / domeH, 1.)) - Rdom);
                float fogW = (1. - smoothstep(0., .045 * Rdom + 4., bandW)) * wet
                  * smoothstep(0., .06 * uImpactParams.x, Rdom - layerH)
                  * (1. - smoothstep(.42, .88, Rdom / max(1., nukeOuter)));
                fogW *= .84 + .16 * sin(dot(pLay.xz, vec2(.073, .041)) + uTime * 2.);
                disasterLight += vec3(.78, .86, .94) * fogW * .75;
              }
            }
            disasterLight += (uSunCol * .16 + uAmbCol * .12 + vec3(.06)) * leadLip * wDome * (.10 + .16 * wet);
          }
        }
        if (airActive) {
          // Project the visible limb of each pressure shell onto the camera ray.
          // Reject geometry in front of it, including roofs above a low burst.
          for (int i=0; i<3; i++) {
            vec4 shell = i==0 ? uEntryPulse : (i==1 ? uAirPulse[0] : uAirPulse[1]);
            float power = i==0 ? 1. : (i==1 ? uAirPower.x : uAirPower.y);
            if (power < .4 || shell.w <= 0. || shell.w >= 532.) continue;
            vec3 d = wp-shell.xyz;
            float depth = dot(d,airRay);
            vec3 side = d-depth*airRay;
            float radius = length(side);
            float edge = (radius-shell.w)/(8. + .065*shell.w);
            float envelope = smoothstep(0.,22.,shell.w)*(1.-smoothstep(85.,532.,shell.w));
            float strength = min(power,1.2)*envelope*smoothstep(0.,12.,depth);
            vec2 dir = (side*mat3(uCamWorldG)).xy/max(.01,radius);
            float ridge = 1.-smoothstep(.04,1.,abs(edge));
            float trough = 1.-smoothstep(.0,1.6,abs(edge+1.3));
            airOffset += px*dir*strength*(ridge*6.-trough*2.);
            shockTap += px*dir*strength*(ridge*12.+trough*3.);
          }
        }
        if (uEntryLight.w > 0.0) {
          vec3 delta = wp - uEntryLight.xyz;
          float scale = 6.0 * uEntryLight.w;
          incandescence = 1.65 * scale*scale / (scale*scale + dot(delta,delta));
          // Closest point on the visible ray to the trailing compression cone.
          // A facade in front of the wake must not refract with the background.
          if (uEntryFlow.w > 0.0) {
            vec3 ray = airRay;
            vec3 axis = uEntryFlow.xyz;
            float k = dot(axis,ray);
            float along = clamp((k*dot(ray,delta)-dot(axis,delta))/max(.002,1.-k*k),0.,7.*uEntryFlow.w);
            vec3 off = delta + axis*along;
            float behind = dot(off,ray);
            vec3 radial = off-ray*behind;
            // Supersonic Mach cone trailing the descending meteor: crisp optical
            // refraction that bends clouds and skyline behind the shock sleeve.
            float edge = (length(radial)-1.16*uEntryFlow.w-.30*along)/uEntryFlow.w;
            float ridge = (1.-smoothstep(.0,.52,abs(edge))) * smoothstep(0.,uEntryFlow.w,behind)
              * (1.-smoothstep(3.5,8.5,along/uEntryFlow.w));
            vec2 bend = px * (radial * mat3(uCamWorldG)).xy * inversesqrt(.01+dot(radial,radial)) * ridge;
            airOffset += bend * 8.5;
            shockTap += bend * 12.0;
            shadowgraph += ridge * .12;
            // Option 2: Mach-cone ground-track slap — as the meteor dives low over
            // Jakarta's skyline (<650m), the supersonic cone physically sweeps a
            // hyperbolic shock wave across rooftops and avenues BEFORE ground contact!
            if (isSkyC < .5 && uEntryLight.y < 680.) {
              float altK = (1. - smoothstep(140., 680., uEntryLight.y)) * smoothstep(-10., 40., uEntryLight.y);
              float alongG = dot(-delta, axis);
              if (alongG > 0. && alongG < 720.) {
                vec3 perpG = -delta - axis * alongG;
                float rPerp = length(perpG);
                float coneR = 1.28 * uEntryFlow.w + .44 * alongG;
                float bandW = max(5., 1.15 * uEntryFlow.w + .055 * alongG);
                float mEdge = (rPerp - coneR) / bandW;
                float machGround = altK * (1. - smoothstep(260., 720., alongG))
                  * ((1. - smoothstep(.02, .85, abs(mEdge))) - .48 * (1. - smoothstep(.05, 1.45, abs(mEdge + 1.1))));
                vec2 mDir = px * (perpG * mat3(uCamWorldG)).xy * inversesqrt(.01 + dot(perpG, perpG));
                airOffset += mDir * machGround * 7.8;
                shockTap += mDir * abs(machGround) * 10.5;
                shadowgraph += machGround * .14;
              }
            }
            // Only the forward half of the moving condensation sleeve bends
            // the background. The projected velocity picks the visible arc.
            if (uMeteorShell.x > 0.) {
              float back = dot(delta, ray);
              vec3 side = (delta - ray * back) / uEntryFlow.w;
              float limb = length(side) - 2.23;
              float lip = 1. - smoothstep(.02, .34, abs(limb));
              float hollow = 1. - smoothstep(0., .46, abs(limb + .42));
              float cap = uMeteorShell.x * smoothstep(0., uEntryFlow.w, back)
                * smoothstep(-.34, .41, dot(side,axis) + .43*pow(abs(k),8.));
              vec2 normalPx = px * (side * mat3(uCamWorldG)).xy / max(.1, length(side));
              airOffset += normalPx * cap * (5.*lip - 2.*hollow);
              shockTap += normalPx * cap * (4.*lip + hollow);
              condensate += cap * vec2(.5 * lip, .38 * hollow);
            }
          }
        }
        if (uImpactParams.x > 0.0 && isSkyC < .5) {
          vec3 delta = wp - uImpactFront.xyz;
          // Match the horizontal front used by sim.field and the terrain-following ring.
          // Keep thermal illumination centred on the actual contact (possibly a roof).
          float d = length(delta.xz), age = uImpactParams.y, r = uImpactParams.z;
          float envelope = 1.0 - smoothstep(.64,1.,d/uImpactParams.x);
          float slope = (d-uImpactFront.w) / (4. + r*.34 + uImpactFront.w*.045);
          float ridge = 1. - smoothstep(.04, 1., abs(slope));
          float wake = (1. - smoothstep(.1, 2.2, abs(slope))) * (1. - smoothstep(-.4,.0,slope));
          float k = (ridge + .57*wake) * envelope;
          float hot = exp(-length(delta)/(2.1*r) - age*.34);
          vec2 normal = (vec3(delta.x,0.,delta.z) * mat3(uCamWorldG)).xy;
          normal *= inversesqrt(.01 + dot(normal,normal));
          // The same trailing lip should still bend the view across a bank
          // of translucent dust, without another flash or camera impulse.
          if (uMeteorShell.w > 0.) {
            float q = (d - uMeteorShell.z) / (2. + .026*uImpactParams.x);
            float crest = 1. - smoothstep(.03, .76, abs(q));
            float trough = 1. - smoothstep(0., 1.3, abs(q + .93));
            float roll = uMeteorShell.w * (1. - smoothstep(18., 60., wp.y));
            airOffset += px * normal * roll * (3.6 * crest - 1.8 * trough);
            shockTap += px * normal * roll * (4.*crest + 1.2*trough);
            condensate += roll * vec2(.13*crest, .14*trough);
          }
          float kick = exp(-age*7.5) * (1. - smoothstep(0., 3.5*r, d));
          // The old ground-only refraction must not overpower the 3D refractive shock dome.
          float base = uMeteorShell.y > 0. ? .14 : (thermalShell ? .18 : 1.);
          shockTap += px * normal * (k * 11. + kick * 14.) * uImpactParams.w * base;
          sUv0 += px * normal * (ridge * 5. - wake * 2.4) * envelope * uImpactParams.w * base;
          sUv0.y += px.y * sin(dot(wp.xz,vec2(.73,.37)) + age*11.0) * hot * 2.8 * uImpactParams.w;
          incandescence += k*.26 + hot * (3.7*exp(-age*4.2) + .39);
        }
        if (uRiftCount > 0 || riftProjActive || riftWakeActive || riftReboundActive) {
          vec3 _rDir = gRayDir;
          vec3 _rOrig = gRayOrig;
          float _camDR = isSkyC > .5 ? 1e5 : max(0.0, dot(wp - _rOrig, _rDir));
          vec2 riftWarp = vec2(0.0);
          vec3 riftRefC = vec3(0.0);
          for (int ri = 0; ri < 2; ri++) {
            if (ri >= uRiftCount) break;
            int rk = ri * 4;
            vec4 r0 = uRift[rk], r1 = uRift[rk + 1], r2 = uRift[rk + 2], r3 = uRift[rk + 3];
            float Rx = r0.w, Ry = r1.x, distEnv = r1.w, str = r2.w;
            // 1) Muzzle charge / lightning air pre-distortion (Rx == 0)
            if (Rx <= 0.05 && distEnv > 0.01 && uAlienDbgA.x > 0.5) {
              float tM = dot(r3.xyz - _rOrig, _rDir);
              vec3 perpM = (_rOrig + _rDir * max(0.0, tM)) - r3.xyz;
              float bM = length(perpM);
              if (bM < 26.0 && (isSkyC > .5 || tM < _camDR + 4.0)) {
                vec2 mAx = (perpM * mat3(uCamWorldG)).xy;
                mAx *= inversesqrt(0.02 + dot(mAx, mAx));
                float wM = pow(1.0 - smoothstep(2.0, 26.0, bM), 1.4) * distEnv * clamp(uAlienOpt.x, 0.0, 2.5);
                float rip = sin(bM * 0.95 - r1.z * 3.6);
                riftWarp += px * (mAx * (5.5 * rip - 2.4) + vec2(-mAx.y, mAx.x) * 3.0) * wM;
                if (tM < riftRefT) { riftRefT = tM; riftRefR = 6.0; }
              }
            }
            // 2) Separated Optical Layers:
            //    Layer A: Fold-free diffeomorphic screen-space gravitational lensing (curves avenues & silhouettes smoothly toward the void)
            //    Layer B: Velocity-driven directional suction blur (upstream infall sampling + black-core protection)
            if (Rx > 0.15 && Ry > 0.10 && distEnv > 0.005) {
              vec4 rwL = uRiftWave[ri], rmL = uRiftMeta[ri];
              float RzL = rwL.x > 0.15 ? rwL.x : Rx;
              vec3 cLens = r0.xyz + vec3(0.0, Ry * 0.42, 0.0);
              float rEff = max(0.5, mix(0.5 * (Rx + RzL), Ry, 0.35));
              float tC = dot(cLens - _rOrig, _rDir);
              vec3 perp = (_rOrig + _rDir * max(0.0, tC)) - cLens;
              float b = length(perp);
              float bNorm = b / rEff;
              float lensR = max(1.8, uAlienOpt.y);
              float blurR = max(1.5, uAlienOpt2.x);
              float maxR = max(lensR, blurR);
              if (tC > -rEff * 3.8 && bNorm < maxR) {
                float pxPerM = gPxPerM(max(tC, rEff), _rDir);
                float rScreenPx = max(6.0, rEff * pxPerM);
                float bPx = b * pxPerM;
                float worldR = isSkyC > .5 ? 1e5 : length(wp - cLens);
                // Wide 3D ground-plane envelope keeps tilted diorama front AND back halves smoothly lensed & blurred 360 deg for the ENTIRE rift lifetime!
                float fieldSpan = max(rEff * (maxR * 1.85), rEff * 8.5);
                float inField3D = 1.0 - smoothstep(fieldSpan * 0.78, fieldSpan * 1.08, worldR);
                float behind = isSkyC > .5 ? 1.0 : max(inField3D, smoothstep(tC - rEff * 1.25, tC + rEff * 0.25, _camDR));
                // Protect tall vertical foreground occluders (tripod legs / skyscrapers standing directly between camera & dome)
                float isTallFg = isSkyC > .5 ? 0.0 : smoothstep(r0.y + rEff * 0.35, r0.y + rEff * 0.95, wp.y);
                float fgBlock = isSkyC > .5 ? 0.0 : isTallFg * smoothstep(tC - rEff * 0.95, tC - rEff * 2.05, _camDR) * (1.0 - smoothstep(1.05, 2.05, bNorm));
                behind *= (1.0 - fgBlock);
                if (behind > 0.002) {
                  vec2 sAx = (perp * mat3(uCamWorldG)).xy;
                  sAx *= inversesqrt(0.02 + dot(sAx, sAx));
                  vec2 sTg = vec2(-sAx.y, sAx.x) * r2.z;
                  float termL = clamp(rmL.z, 0.0, 1.0);
                  float pinchL = clamp(r2.y, 0.0, 1.0);
                  float rushL = max(termL, pinchL);
                  // Animated straight-inward gravitational infall: wave crests visibly rush INWARD toward bNorm = 1.0 as objects are pulled in!
                  float swMix = clamp(uAlienOpt3.y, 0.0, 0.75) * (1.0 - clamp(max(termL * 0.90, pinchL), 0.0, 1.0));
                  bool needPhi = rwL.w > 0.0005 || swMix > 0.05;
                  float sPhi = needPhi ? atan(sAx.y, sAx.x) : 0.0;
                  float infallWave = 0.5 + 0.5 * sin(log(max(0.55, bNorm)) * 7.6 + uTime * (4.8 + 7.8 * rushL) - sPhi * 2.0 * r2.z * step(0.05, swMix));
                  float infallMod = 0.72 + 0.56 * infallWave;
                  float waveMod = rwL.w > 0.0005 ? (0.38 * sin(2.0 * sPhi - rmL.x * 2.3) + 0.24 * cos(3.0 * sPhi + rmL.x * 3.4)) * (rwL.w * 1.4) : 0.0;
                  float dynMod = (1.0 + waveMod + rmL.y * 0.22) * infallMod;

                  // Layer A: Fold-free animated gravitational lensing warp (bends avenues, buildings & pulled objects smoothly TOWARD the black core!
                  // Bounded derivative guarantees Jacobian > 0.30 everywhere -> ZERO UV folding, ZERO duplicated imagery, ZERO core bleed!)
                  if (uAlienDbgA.x > 0.5 && uAlienOpt.x > 0.001 && bNorm < lensR) {
                    float uL = clamp((bNorm - 1.0) / max(0.5, lensR - 1.0), 0.0, 1.0);
                    float outerL = (1.0 - uL) * (1.0 - uL) * (1.0 + 2.0 * uL);
                    float innerL = smoothstep(0.78, 1.04, bNorm);
                    float curveL = (outerL / (1.0 + 0.65 * max(0.0, bNorm - 1.0))) * innerL * distEnv * behind * dynMod * (1.0 + 0.42 * termL);
                    float safeCap = min(rScreenPx * clamp(uAlienOpt3.x, 0.15, 0.76), 108.0);
                    float rawWarp = rScreenPx * 0.78 * clamp(uAlienOpt.x, 0.0, 2.5) * curveL;
                    float warpPx = safeCap * (1.0 - exp(-rawWarp / max(1.0, safeCap)));
                    float swirlK = swMix * 0.45;
                    riftWarp += px * (sAx * warpPx - sTg * (warpPx * swirlK));
                  }

                  // Layer B: Velocity-driven localized directional suction blur (straight radial infall by default; strong surge in TERMINAL_INFALL!)
                  if (uAlienDbgA.y > 0.5 && uAlienOpt.z > 0.001 && bNorm < blurR) {
                    float uB = clamp((bNorm - 1.0) / max(0.4, blurR - 1.0), 0.0, 1.0);
                    float outerB = pow(1.0 - uB * uB * (3.0 - 2.0 * uB), mix(1.20, 0.94, termL));
                    float innerB = smoothstep(0.80, 1.05, bNorm);
                    float sucEnv = outerB * innerB * distEnv * behind * (0.86 + 0.28 * infallWave);
                    if (sucEnv > 0.002) {
                      vec2 blurDir = normalize(sAx * (1.0 - 0.28 * swMix) - sTg * swMix);
                      float tBlurMul = uRiftReboundK[0].w > 0.9 ? uRiftReboundK[0].w : 2.05;
                      float phaseBoost = mix(1.0, tBlurMul, termL) * (0.82 + 0.34 * pinchL + 0.18 * rmL.y);
                      float maxSucPx = uAlienOpt.w * mix(1.0, tBlurMul, termL);
                      float sucMag = clamp(uAlienOpt.w * clamp(uAlienOpt.z, 0.0, 2.0) * sucEnv * phaseBoost, 0.0, maxSucPx);
                      riftSuctionTap += px * blurDir * sucMag;
                    }
                    float dK = (1.0 - smoothstep(1.00, 2.35, bNorm)) * smoothstep(0.84, 1.04, bNorm) * distEnv * behind * (1.0 + 0.45 * termL);
                    if (dK > riftDispK) { riftDispK = dK; riftDispDir = sAx; }
                  }

                  if (tC < riftRefT) {
                    riftRefT = tC; riftRefR = rEff; riftRefC = cLens;
                    riftCoreUv = vUv - px * (sAx * bPx);
                    riftCorePx = rScreenPx;
                  }
                }
              }
            }
            // 3) Localized crimson HDR illumination on Tripod hull, asphalt & surrounding architecture (finite C2 cutoff)
            if (uAlienDbgA.z > 0.5 && uAlienOpt3.z > 0.001 && r3.w > 1.0 && isSkyC < .5) {
              vec3 dl = wp - r3.xyz;
              float d2 = dot(dl, dl);
              float lr2 = r3.w * r3.w;
              float maxR2 = lr2 * 2.56;
              if (d2 < maxR2) {
                float win = 1.0 - d2 / maxR2;
                float lPinch = pow(max(0.0, 1.0 - clamp(r2.y, 0.0, 1.0)), 1.55);
                float lPow = (Rx > 0.15 ? (0.95 * str * lPinch * (1.0 + 0.24 * clamp(uRiftMeta[ri].z, 0.0, 1.0))) : (1.15 * str)) * uAlienOpt3.z;
                disasterLight += vec3(0.82, 0.0, 0.18) * lPow * (lr2 / (lr2 + d2)) * (win * win);
              }
            }
          }
          // 3b) Post-pinch-off brief outward refractive distortion pulse (250..600 ms — NO fireball, NO flash, NO fullscreen blur!)
          if (riftReboundActive && uAlienDbgA.x > 0.5) {
            for (int rbi = 0; rbi < 2; rbi++) {
              vec4 rbP = uRiftRebound[rbi], rbK = uRiftReboundK[rbi];
              if (rbK.y <= 0.002 || rbP.w <= 1.0) continue;
              float tRb = dot(rbP.xyz - _rOrig, _rDir);
              vec3 perpRb = (_rOrig + _rDir * max(0.0, tRb)) - rbP.xyz;
              float bRb = length(perpRb);
              float ringR = rbP.w;
              float ringW = max(10.0, rbK.z);
              float dr = bRb - ringR;
              if (abs(dr) < ringW * 2.6 && (isSkyC > .5 || tRb < _camDR + ringW * 2.5)) {
                vec2 rAx = (perpRb * mat3(uCamWorldG)).xy;
                rAx *= inversesqrt(0.02 + dot(rAx, rAx));
                float waveEnv = exp(-(dr * dr) / (ringW * ringW)) * (1.0 - rbK.x * rbK.x) * rbK.y;
                float ripplePx = clamp(waveEnv * 18.0 * (-dr / ringW), -18.0, 18.0);
                // Negative sign bends scene subtly outward along the expanding pressure-release ripple
                riftWarp += px * (-rAx * ripplePx);
                float dKR = waveEnv * 0.48;
                if (dKR > riftDispK) { riftDispK = dKR; riftDispDir = rAx; }
                if (tRb < riftRefT) { riftRefT = tRb; riftRefR = max(ringR, 12.0); riftRefC = rbP.xyz; }
              }
            }
          }
          // Velocity-driven morphing singularity lensing + swept spatial distortion wake.
          // Anisotropic bow-pinch around the teardrop core (or tight muzzle pinch during COMPRESSION)
          // plus a capsule-bounded swept warp & directional suction blur along the trajectory that snaps shut post-impact.
          if (riftProjActive || riftWakeActive) {
            for (int pi = 0; pi < 2; pi++) {
              vec4 pA = uRiftProj[pi * 2], pB = uRiftProj[pi * 2 + 1], pM = uRiftProjMorph[pi];
              float pR = pA.w;
              float wakeEnv = clamp(pM.w, 0.0, 1.0);
              float pL = max(0.0, pB.w);
              if (pR <= 0.01 && (wakeEnv <= 0.005 || pL <= 0.5)) continue;
              vec3 pDw = pB.xyz * inversesqrt(max(1e-8, dot(pB.xyz, pB.xyz)));
              float stretch = max(0.35, pM.x);
              float trans = max(0.18, pM.y);
              float baseR = pR > 0.01 ? pR : max(2.0, pM.z);
              float lensScale = clamp(uAlienOpt.x, 0.25, 2.5) * 0.58;
              if (pR > 0.01 && uAlienDbgA.x > 0.5) {
                float rAniso = max(pR, pR * stretch * 0.72);
                float tP = dot(pA.xyz - _rOrig, _rDir);
                if (tP > -rAniso) {
                  vec3 perpP = (_rOrig + _rDir * max(0.0, tP)) - pA.xyz;
                  float zP = dot(perpP, pDw);
                  vec3 radP = perpP - pDw * zP;
                  float bEll = length(vec2(length(radP) / max(0.1, pR * trans), zP / max(0.1, pR * stretch)));
                  float maxB = pL <= 0.5 ? 6.8 : 4.8;
                  if (bEll < maxB) {
                    float pxMP = gPxPerM(max(tP, pR), _rDir);
                    float rPx = max(1.0, pR * pxMP);
                    float behindP = isSkyC > .5 ? 1.0 : smoothstep(tP - rAniso * 1.4, tP + pR * 0.4, _camDR);
                    float xo = clamp((bEll - 1.0) / (maxB - 1.0), 0.0, 1.0);
                    float outerP = 1.0 - xo * xo;
                    outerP = outerP * outerP * outerP;
                    float envP = outerP * smoothstep(0.82, 1.08, bEll) * behindP;
                    if (envP > 0.002) {
                      vec2 pAx = (perpP * mat3(uCamWorldG)).xy;
                      pAx *= inversesqrt(1e-4 + dot(pAx, pAx));
                      float compBoost = pL <= 0.5 ? (1.0 + 0.95 * wakeEnv) : (1.0 + 0.25 * clamp(zP / max(0.5, pR * stretch), -1.0, 1.0));
                      float lensPx = min(rPx * 0.92 * lensScale * compBoost * envP, 58.0);
                      riftWarp += px * (pAx * lensPx);
                      float dKP = (1.0 - smoothstep(1.0, 2.2, bEll)) * smoothstep(0.84, 1.04, bEll) * behindP;
                      if (dKP > riftDispK) { riftDispK = dKP; riftDispDir = pAx; }
                      if (tP < riftRefT) { riftRefT = tP; riftRefR = max(rAniso, 2.0); riftRefC = pA.xyz; }
                    }
                  }
                }
              }
              if (pL > 0.5 && wakeEnv > 0.005) {
                vec3 wV = -pDw * pL;
                vec3 w0 = _rOrig - pA.xyz;
                float wb = dot(_rDir, wV), wc = dot(wV, wV), wd = dot(_rDir, w0), we = dot(wV, w0);
                float wDen = wc - wb * wb;
                float sW = wDen > wc * 1e-4 ? clamp((we - wb * wd) / wDen, 0.0, 1.0) : 0.0;
                float tW = wb * sW - wd;
                if (tW > 0.0) {
                  vec3 axP = pA.xyz + wV * sW;
                  vec3 dvW = (_rOrig + _rDir * tW) - axP;
                  float dW = length(dvW);
                  float rw = max(baseR * trans * 3.2, 10.0) * (1.0 + 2.15 * sW) * (1.0 - 0.52 * sW * sW);
                  if (dW < rw) {
                    float xw = dW / rw;
                    float capW = 1.0 - xw * xw;
                    capW = capW * capW * capW;
                    float alongW = smoothstep(0.0, 0.06, sW) * pow(1.0 - sW, 1.15);
                    float behindW = isSkyC > .5 ? 1.0 : smoothstep(tW - rw * 1.1, tW + rw * 0.25, _camDR);
                    float wEnv = capW * alongW * behindW * wakeEnv;
                    if (wEnv > 0.002) {
                      float pxW = gPxPerM(tW, _rDir);
                      vec3 dV = pDw * mat3(uCamWorldG);
                      vec3 aV = (axP - uCamWorldG[3].xyz) * mat3(uCamWorldG);
                      vec2 dS = abs(uInvProj[2][3]) > 1e-9 ? dV.xy - aV.xy * (dV.z / min(aV.z, -0.05)) : dV.xy;
                      float dSl = length(dS);
                      vec2 dirS = dSl > 1e-4 ? dS / dSl : vec2(0.0);
                      float projK = clamp(dSl, 0.0, 1.0);
                      vec2 acr = (dvW * mat3(uCamWorldG)).xy;
                      acr *= inversesqrt(1e-4 + dot(acr, acr));
                      float rwPx = rw * pxW;
                      float waveW = sin(dot(axP, pDw) * (6.2831853 / max(4.0, baseR * 5.0)) - uTime * 22.0);
                      float pinchPx = min(rwPx * 0.34 * lensScale, 32.0) * wEnv * (0.65 + 0.35 * waveW);
                      float shearPx = min(rwPx * 0.42 * lensScale, 36.0) * wEnv * projK * (0.45 + 0.55 * capW);
                      if (uAlienDbgA.x > 0.5) riftWarp += px * (acr * pinchPx - dirS * shearPx);
                      if (uAlienDbgA.y > 0.5 && uAlienOpt.z > 0.001) {
                        float blurGain = clamp(uAlienOpt.z, 0.0, 2.0);
                        riftStretchTap -= px * dirS * (min(rwPx * 0.85, 26.0) * wEnv * projK * blurGain);
                        riftSuctionTap += px * (acr * 0.45 - dirS * 0.85 * projK) * (min(rwPx * 0.42, 16.0) * wEnv * blurGain);
                      }
                      float dKW = capW * (1.0 - sW) * wakeEnv * behindW * 0.72;
                      if (dKW > riftDispK) { riftDispK = dKW; riftDispDir = acr; }
                      if (tW < riftRefT) { riftRefT = tW; riftRefR = max(rw, 2.0); riftRefC = axP; }
                    }
                  }
                }
              }
            }
          }
          // 4) Two-sided foreground occlusion rejection on warped UV sample (Tripod legs & foreground buildings stay crisp!)
          if (dot(riftWarp, riftWarp) > 1e-10 || dot(riftStretchTap, riftStretchTap) > 1e-12) {
            vec2 _rB = smoothstep(vec2(0.0), vec2(0.055), vUv) * smoothstep(vec2(0.0), vec2(0.055), vec2(1.0) - vUv);
            riftWarp *= _rB.x * _rB.y;
            vec2 candUv = clamp(vUv + riftWarp, px, vec2(1.0) - px);
            float zW = textureLod(tDepth, candUv, 0.0).r;
            float isSkyW = uRevZ > 0.5 ? step(zW, 0.00005) : step(0.9985, zW);
            float fgReject = 1.0;
            if (isSkyW < 0.5) {
              vec4 vW = uInvProj * vec4(candUv * 2.0 - 1.0, mix(zW * 2.0 - 1.0, zW, uRevZ), 1.0);
              vec3 wpW = (uCamWorldG * (vW / max(abs(vW.w), 1e-5))).xyz;
              float camDW = max(0.0, dot(wpW - _rOrig, _rDir));
              float fgSpan = max(max(uAlienOpt.y, uAlienOpt2.x) * 1.85, 8.5);
              float inFieldW = 1.0 - smoothstep(riftRefR * (fgSpan * 0.78), riftRefR * (fgSpan * 1.08), length(wpW - riftRefC));
              float isTallW = smoothstep(riftRefC.y + riftRefR * 0.25, riftRefC.y + riftRefR * 0.85, wpW.y);
              fgReject = mix(1.0, max(inFieldW, smoothstep(riftRefT - riftRefR * 1.12, riftRefT - riftRefR * 0.25, camDW)), isTallW);
            }
            airOffset += riftWarp * fgReject;
            riftSuctionTap *= fgReject;
            riftStretchTap *= fgReject;
            riftDispK *= fgReject;
          }
          // 5) Projectile HDR light: crimson rim + recent wake; the absorbing core leaves its near field dark
          if (riftProjActive && isSkyC < .5) {
            for (int pi = 0; pi < 2; pi++) {
              vec4 pA = uRiftProj[pi * 2], pB = uRiftProj[pi * 2 + 1];
              float pR = pA.w;
              if (pR <= 0.01) continue;
              vec3 dlP = wp - pA.xyz;
              float d2P = dot(dlP, dlP);
              float reachP = pR * 16.0 + 18.0;
              float absorbP = smoothstep(pR * 0.9, pR * 2.6, sqrt(d2P));
              disasterLight += vec3(1.55, 0.07, 0.19) * 1.6 * absorbP * (reachP * reachP) / (reachP * reachP + d2P);
              if (pB.w > 0.5) {
                vec3 baP = -pB.xyz * inversesqrt(max(1e-8, dot(pB.xyz, pB.xyz))) * pB.w;
                float hP = clamp(dot(dlP, baP) / max(1.0, dot(baP, baP)), 0.0, 1.0);
                vec3 dSegP = wp - (pA.xyz + baP * hP);
                float reachW = pR * 7.0 + 10.0;
                float fadeW = (1.0 - hP) * (1.0 - hP);
                disasterLight += vec3(1.25, 0.08, 0.22) * 0.55 * fadeW * (reachW * reachW) / (reachW * reachW + dot(dSegP, dSegP));
              }
            }
          }
        }
        if (litByDisaster) {
          // Inverse-square-like falloff from each fire and the flash, flickering
          // per source. Range scales with the burning area and the strike size.
          if (uFlashK > 0.0) {
            vec3 df = wp - uFlashLight.xyz;
            float s2 = uFlashLight.w * uFlashLight.w;
            // White-hot contact flash shifting into warm orange fireball illumination.
            vec3 flashCol = uNuclear > .5
              ? mix(vec3(.8,.9,1.2), vec3(1.,.52,.2), smoothstep(.15, 1., uImpactParams.y))
              : mix(vec3(1.0,.95,.86), vec3(1.0,.52,.18), smoothstep(.08, .85, uImpactParams.y));
            disasterLight += flashCol * uFlashK * s2 / (s2 + dot(df,df));
          }
          for (int i = 0; i < 8; i++) {
            vec4 L = uFireLights[i];
            if (L.w <= 0.0) break;
            vec3 dl = wp - L.xyz;
            float s2 = L.w * L.w;
            float flick = .78 + .14*sin(uTime*8.3 + L.x*.37 + float(i)*1.7) + .08*sin(uTime*19.1 + L.z*.23);
            disasterLight += vec3(1.0,.4,.1) * uFireHeat[i] * flick * s2 / (s2 + dot(dl,dl));
          }
        }
      }
      sUv0 = clamp(sUv0 + sunW + airOffset, px, vec2(1.0) - px);
      vec3 hdr0 = texture2D(tDiffuse, sUv0).rgb;
      if (_badF(hdr0.r) || _badF(hdr0.g) || _badF(hdr0.b)) hdr0 = vec3(0.0);
      hdr0 *= 1. + clamp(shadowgraph, -.4, .5);
      hdr0 = clamp(hdr0, 0.0, 48.0);
      if (heatK > 0.02) hdr0 += vec3(0.016, 0.012, 0.004) * heatK * hotM;
      /* The sun sits at infinity: keep its disc + heat plume out of the miniature tilt-shift blur and top scrim */
      float sunKeep = uSunHeat.z > 1e-4 ? 1.0 - smoothstep(2.2, 4.5, length((vUv - uSunHeat.xy) * vec2(uAsp, 1.0) / uSunHeat.z)) : 0.0;
      float scTilt = scrimAt(vUv) * uScrim * 0.62 * (1.0 - sunKeep);
      float signedCoc = scTilt;
      float airKeep = 0.0;
      if (uBokehOn > 0.5 && isSkyC < 0.5) {
        vec4 vB = uInvProj * vec4(vUv * 2.0 - 1.0, mix(zC * 2.0 - 1.0, zC, uRevZ), 1.0);
        vec3 wpB = (uCamWorldG * (vB / max(vB.w, 1e-5))).xyz;
        for (int ai = 0; ai < 4; ai++) {
          vec4 ak = uAirKeep[ai];
          if (ak.w <= 0.5) break;
          airKeep = max(airKeep, 1.0 - smoothstep(ak.w * 0.78, ak.w * 1.18, length(wpB - ak.xyz)));
        }
        scTilt *= (1.0 - airKeep);
        float spanB = max(uFocusSpan, 35.0);
        float sdB = dot(wpB - uFocusPos, uFocusNorm);
        float bandMB = max(uBand * spanB * 1.65, 16.0);
        float rampMB = max(spanB * 0.72, 48.0);
        float tB = smoothstep(bandMB, bandMB + rampMB, abs(sdB));
        float magB = clamp(pow(tB, 1.15) * uStr * (1.0 - sunKeep) * (1.0 - airKeep), 0.0, 1.0);
        signedCoc = (sdB < 0.0 ? -magB : magB);
        if (scTilt > 0.005 && signedCoc >= -0.05) signedCoc = max(signedCoc, scTilt);
      }
      float cocTilt = abs(signedCoc);
      float bMix = 0.0;
      float cocPx = cocTilt * uMaxPx;
      vec4 bokehSample = uBokehOn > 0.5 ? texture2D(tBokeh, sUv0) : vec4(0.0);
      float fgFeather = uBokehOn > 0.5 ? clamp(bokehSample.a * (1.0 - sunKeep) * (1.0 - airKeep), 0.0, 1.0) : 0.0;
      /* Debug visualizations for runtime optical verification (0=off, 1=Signed CoC Heatmap, 2=Isolated Bokeh Buffer) */
      if (uBokehDebug > 1.5) {
        vec3 dbgB = max(bokehSample.rgb, vec3(0.0));
        gl_FragColor = vec4(pow(clamp(dbgB / (1.0 + dbgB), 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
        return;
      }
      if (uBokehDebug > 0.5) {
        vec3 fgC = vec3(0.10, 0.75, 1.0) * max(-signedCoc, 0.0) + vec3(0.0, 0.35, 0.6) * fgFeather * (1.0 - smoothstep(0.01, 0.12, abs(signedCoc)));
        vec3 bgC = vec3(1.0, 0.58, 0.12) * max(signedCoc, 0.0);
        gl_FragColor = vec4(clamp(fgC + bgC, 0.0, 1.0), 1.0);
        return;
      }
      // At full bokeh weight the filtered scene is completely replaced.
      bool fullBokeh = uBokehOn > 0.5 && (cocPx >= 5.6 || fgFeather >= 0.96);
      /* [FUSED LUMA-EDGE AA (FXAA-LITE) + SUB-PIXEL LOW-PASS AA — ZERO REDUNDANT CAS SHARPENING]
         Combines directional luma-edge smoothing with FXAA 3.11 sub-pixel aliasing low-pass blending
         (0 extra FBO/pass, zero CAS edge-halo bug when TAA is active with uFxaaOn=0!). */
      if (uFxaaOn > 0.5 && rW > 0.01 && !fullBokeh) {
        vec3 sN = max(texture2D(tDiffuse, sUv0 + vec2(0.0, px.y)).rgb, vec3(0.0));
        vec3 sS = max(texture2D(tDiffuse, sUv0 - vec2(0.0, px.y)).rgb, vec3(0.0));
        vec3 sE = max(texture2D(tDiffuse, sUv0 + vec2(px.x, 0.0)).rgb, vec3(0.0));
        vec3 sW = max(texture2D(tDiffuse, sUv0 - vec2(px.x, 0.0)).rgb, vec3(0.0));
        /* Perceptual Karis-compressed luma prevents bright HDR windows from over-triggering edge blur */
        float l0p = lum(hdr0), lNp = lum(sN), lSp = lum(sS), lEp = lum(sE), lWp = lum(sW);
        l0p = sqrt(l0p / (1.0 + l0p));
        lNp = sqrt(lNp / (1.0 + lNp));
        lSp = sqrt(lSp / (1.0 + lSp));
        lEp = sqrt(lEp / (1.0 + lEp));
        lWp = sqrt(lWp / (1.0 + lWp));
        float lMin = min(l0p, min(min(lNp, lSp), min(lEp, lWp)));
        float lMax = max(l0p, max(max(lNp, lSp), max(lEp, lWp)));
        float lRange = lMax - lMin;
        /* Restrained selective spatial AA paired with hardware 2x MSAA:
           higher luma threshold preserves crisp facade micro-texture & signage while smoothing
           remaining high-contrast shader, specular, and alpha edges cleanly (zero fullscreen blur). */
        float edgeMin = max(0.032, lMax * 0.110);
        if (lRange > edgeMin) {
          vec3 sNW = max(texture2D(tDiffuse, sUv0 + vec2(-px.x,  px.y)).rgb, vec3(0.0));
          vec3 sNE = max(texture2D(tDiffuse, sUv0 + vec2( px.x,  px.y)).rgb, vec3(0.0));
          vec3 sSW = max(texture2D(tDiffuse, sUv0 + vec2(-px.x, -px.y)).rgb, vec3(0.0));
          vec3 sSE = max(texture2D(tDiffuse, sUv0 + vec2( px.x, -px.y)).rgb, vec3(0.0));
          float lNW = lum(sNW); lNW = sqrt(lNW / (1.0 + lNW));
          float lNE = lum(sNE); lNE = sqrt(lNE / (1.0 + lNE));
          float lSW = lum(sSW); lSW = sqrt(lSW / (1.0 + lSW));
          float lSE = lum(sSE); lSE = sqrt(lSE / (1.0 + lSE));
          vec2 eDir = vec2(
            -((lNW + lNE) - (lSW + lSE)),
             ((lNW + lSW) - (lNE + lSE))
          );
          float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
          float rcpDirMin = 1.0 / (min(abs(eDir.x), abs(eDir.y)) + dirReduce);
          eDir = clamp(eDir * rcpDirMin, vec2(-5.0), vec2(5.0)) * px;
          vec3 rgbA = 0.5 * (
            max(texture2D(tDiffuse, clamp(sUv0 + eDir * (1.0 / 3.0 - 0.5), px, vec2(1.0) - px)).rgb, vec3(0.0)) +
            max(texture2D(tDiffuse, clamp(sUv0 + eDir * (2.0 / 3.0 - 0.5), px, vec2(1.0) - px)).rgb, vec3(0.0))
          );
          vec3 rgbB = rgbA * 0.5 + 0.25 * (
            max(texture2D(tDiffuse, clamp(sUv0 + eDir * -0.5, px, vec2(1.0) - px)).rgb, vec3(0.0)) +
            max(texture2D(tDiffuse, clamp(sUv0 + eDir *  0.5, px, vec2(1.0) - px)).rgb, vec3(0.0))
          );
          float lB = lum(rgbB); lB = sqrt(lB / (1.0 + lB));
          /* Fade the wide kernel inside the luma bounds; never use it outside. */
          float inRange = min(lB - lMin, lMax - lB);
          vec3 aaRgb = mix(rgbA, rgbB, smoothstep(0.0, 0.10 * lRange, inRange));
          /* Restrained sub-pixel aliasing low-pass blend: clean silhouettes without blurring interior detail! */
          float lAvg = (2.0 * (lNp + lSp + lEp + lWp) + (lNW + lNE + lSW + lSE)) * (1.0 / 12.0);
          vec3 rgbAvg = (2.0 * (sN + sS + sE + sW) + (sNW + sNE + sSW + sSE)) * (1.0 / 12.0);
          float subpixRaw = clamp(abs(lAvg - l0p) / max(lRange, 1e-4), 0.0, 1.0);
          float subpixS = smoothstep(0.0, 1.0, subpixRaw);
          float subpixCap = mix(0.32, 0.12, smoothstep(0.42, 1.65, uZoomG));
          float subpixK = subpixS * subpixS * subpixCap;
          vec3 filtRgb = mix(aaRgb, rgbAvg, subpixK * 0.45);
          float aaStrength = mix(0.64, 0.40, smoothstep(0.55, 1.95, uZoomG));
          float edgeK = smoothstep(0.032, 0.140, lRange);
          float edgeFade = smoothstep(edgeMin, edgeMin + 0.018, lRange);
          hdr0 = mix(hdr0, filtRgb, edgeFade * clamp(max(aaStrength * edgeK, subpixK), 0.0, 0.70));
        }
      }
      /* [DEPTH-AWARE LINEAR HDR OPTICAL BOKEH COMPOSITE]
         Seamless micro-soften bridge (0.2..3.2px) + multiresolution bokeh blend + translucent foreground-over-sharp feather! */
      if (uBokehOn > 0.5 && (cocPx > 0.22 || fgFeather > 0.015)) {
        float bgMix = signedCoc > 0.0 ? smoothstep(1.25, 5.4, cocPx) : 0.0;
        float fgMix = max(fgFeather, signedCoc < 0.0 ? smoothstep(1.05, 4.8, cocPx) : 0.0);
        bMix = clamp(max(bgMix, fgMix), 0.0, 1.0);
        /* Smooth fgBypass ramp + C1 handoff replaces binary 4.2px sharpness seam! */
        float fgBypass = 1.0 - smoothstep(0.18, 0.65, fgFeather);
        if (!fullBokeh && cocPx > 0.22 && fgBypass > 0.01) {
          float mr = clamp(cocPx * 0.28, 0.15, 1.45);
          vec3 ms = (
            max(texture2D(tDiffuse, clamp(sUv0 + vec2( mr,  mr) * px, px, vec2(1.0) - px)).rgb, vec3(0.0)) +
            max(texture2D(tDiffuse, clamp(sUv0 + vec2(-mr,  mr) * px, px, vec2(1.0) - px)).rgb, vec3(0.0)) +
            max(texture2D(tDiffuse, clamp(sUv0 + vec2( mr, -mr) * px, px, vec2(1.0) - px)).rgb, vec3(0.0)) +
            max(texture2D(tDiffuse, clamp(sUv0 + vec2(-mr, -mr) * px, px, vec2(1.0) - px)).rgb, vec3(0.0))
          ) * 0.25;
          hdr0 = mix(hdr0, ms, smoothstep(0.22, 3.2, cocPx) * 0.72 * fgBypass * (1.0 - bMix * 0.65));
        }
        vec3 bokehRgb = max(bokehSample.rgb, vec3(0.0));
        if (bMix > 0.005) hdr0 = mix(hdr0, bokehRgb, bMix);
      }
      // Composite after AA and tilt blur so neither can erase the passing front.
      if (dot(shockTap,shockTap) > 1.e-8) {
        vec3 streak = vec3(0.);
        for (int j = 1; j <= 3; ++j) {
          vec2 offset = shockTap * (float(j) / 3.);
          streak += (4. - float(j)) * (
            texture2D(tDiffuse, clamp(sUv0 - offset, px, vec2(1.) - px)).rgb +
            texture2D(tDiffuse, clamp(sUv0 + offset, px, vec2(1.) - px)).rgb);
        }
        if (!_badF(streak.r) && !_badF(streak.g) && !_badF(streak.b))
          hdr0 = mix(hdr0, clamp(streak / 12., 0., 48.), .76 * smoothstep(.0, 2., length(shockTap / px)));
      }
      if (dot(domeTap / px,domeTap / px) > .035) {
        vec3 veil = hdr0*.40;
        for (int j=1; j<=2; ++j) {
          vec2 stepT = domeTap * (.29*float(j));
          float weight = j==1 ? .21 : .09;
          veil += weight * (
            texture2D(tDiffuse,clamp(sUv0+stepT,px,vec2(1.)-px)).rgb +
            texture2D(tDiffuse,clamp(sUv0-stepT,px,vec2(1.)-px)).rgb);
        }
        hdr0 = mix(hdr0,clamp(veil,0.,48.),.92*smoothstep(.15,3.7,length(domeTap/px)));
      }
      if (dot(nukeDomeTap / px, nukeDomeTap / px) > .04) {
        // Silky 9-tap jittered anisotropic Gaussian optical shock blur + Cauchy air dispersion:
        // clean volumetric lensing across the Mach-stem dome, zero discrete ghosting bars.
        float nLenPx = length(nukeDomeTap / px);
        vec2 nRad = nukeDomeTap / max(1e-6, length(nukeDomeTap));
        vec2 nTan = vec2(-nRad.y, nRad.x);
        float rPx = min(nLenPx, 30.);
        float jit = (ign(gl_FragCoord.xy + vec2(fract(uTime * 17.) * 31., 0.)) - .5) * .34;
        vec3 accN = hdr0 * .22;
        float wSumN = .22;
        for (int j = 0; j < 4; ++j) {
          float fj = float(j);
          float tBase = j == 0 ? .24 : (j == 1 ? .50 : (j == 2 ? .78 : 1.06));
          float wTap = j == 0 ? .16 : (j == 1 ? .12 : (j == 2 ? .075 : .035));
          float sgn = mod(fj, 2.) < .5 ? -1. : 1.;
          float f = max(.08, tBase + jit * .22);
          vec2 off = (nRad * f + nTan * (sgn * .16 * f)) * rPx * px;
          vec3 cP = max(texture2D(tDiffuse, clamp(sUv0 + off, px, vec2(1.) - px)).rgb, vec3(0.));
          vec3 cM = max(texture2D(tDiffuse, clamp(sUv0 - off, px, vec2(1.) - px)).rgb, vec3(0.));
          accN += (cP + cM) * wTap;
          wSumN += 2. * wTap;
        }
        vec3 blurN = clamp(accN / wSumN, 0., 48.);
        if (nukeDispersion > .08) {
          vec2 dispV = nRad * min(rPx * .22, 4.6) * px * nukeDispersion;
          float cR = max(texture2D(tDiffuse, clamp(sUv0 - dispV * .85, px, vec2(1.) - px)).r, 0.);
          float cB = max(texture2D(tDiffuse, clamp(sUv0 + dispV * 1.05, px, vec2(1.) - px)).b, 0.);
          float dMix = clamp(nukeDispersion * .34, 0., .38);
          blurN.r = mix(blurN.r, min(cR, 48.), dMix);
          blurN.b = mix(blurN.b, min(cB, 48.), dMix);
        }
        if (!_badF(blurN.r) && !_badF(blurN.g) && !_badF(blurN.b))
          hdr0 = mix(hdr0, blurN, .90 * smoothstep(.2, 2.8, nLenPx));
      }
      if (thermalShell && dot(shockTap,shockTap) > 1.e-8) {
        hdr0.b = mix(hdr0.b,texture2D(tDiffuse,clamp(sUv0 + .22*shockTap,px,vec2(1.)-px)).b,.38);
      }
      // Adaptive depth-aware 10-tap (6 mobile) creamy Gaussian directional infall suction blur with IGN jitter
      // and alternating orthogonal softening (eliminates radial stipple while keeping foreground crisp & fast!).
      if (uAlienDbgA.y > 0.5 && dot(riftSuctionTap / px, riftSuctionTap / px) > 0.55) {
        float sucCap = max(8.0, uAlienOpt.w * max(1.0, uRiftReboundK[0].w > 0.9 ? uRiftReboundK[0].w : 2.05));
        float sucPx = min(length(riftSuctionTap / px), min(sucCap, 72.0));
        vec2 sucDir = riftSuctionTap / max(1e-6, length(riftSuctionTap));
        vec2 sucPerp = vec2(-sucDir.y, sucDir.x);
        vec2 sucStep = sucDir * sucPx * px;
        float maxTaps = ${CFG.mobileShader ? '6.0' : '10.0'};
        float nTaps = clamp(ceil(sucPx / 2.6), 4.0, maxTaps);
        float jitS = (ign(gl_FragCoord.xy + vec2(fract(uTime * 11.0) * 31.0, 13.0)) - 0.5) * 0.52 + 0.5;
        vec3 sucAcc = hdr0 * 0.30;
        float sucW = 0.30;
        for (int j = 0; j < ${CFG.mobileShader ? 6 : 10}; j++) {
          if (float(j) >= nTaps) break;
          float fracJ = (float(j) + jitS) / nTaps;
          float fj = mix(-0.18, 1.0, fracJ);
          float w = exp(-fj * fj * 2.85) * (1.0 - 0.18 * abs(fj));
          float crossSign = mod(float(j), 2.0) < 0.5 ? 1.0 : -1.0;
          vec2 crossOff = sucPerp * (crossSign * 0.72 * (0.25 + 0.75 * abs(fj))) * px;
          vec2 uA = clamp(sUv0 + sucStep * fj + crossOff, px, vec2(1.0) - px);
          // Core protection mask: never pull black pixels from inside the projected event horizon!
          float coreOk = 1.0;
          if (riftCorePx > 2.0) {
            float tapCoreDist = length((uA - riftCoreUv) / px);
            coreOk = smoothstep(riftCorePx * 0.86, riftCorePx * 1.06, tapCoreDist);
          }
          if (coreOk < 0.05) continue;
          float zA = textureLod(tDepth, uA, 0.0).r;
          // Reject steep foreground occlusion jumps while letting continuous sloped city terrain blur cleanly 360 deg
          float fgJump = uRevZ > 0.5 ? (zA - zC) : (zC - zA);
          float okA = (1.0 - smoothstep(0.008, 0.022, fgJump)) * coreOk;
          if (okA > 0.05) { sucAcc += max(textureLod(tDiffuse, uA, 0.0).rgb, vec3(0.0)) * (w * okA); sucW += w * okA; }
        }
        vec3 sucCol = clamp(sucAcc / max(sucW, 0.01), 0.0, 48.0);
        if (riftDispK > 0.02 && uAlienOpt2.y > 0.01) {
          vec2 disp = riftDispDir * min(3.5, uAlienOpt2.y * riftDispK) * px;
          float cR = max(texture2D(tDiffuse, clamp(sUv0 + disp, px, vec2(1.0) - px)).r, 0.0);
          float cB = max(texture2D(tDiffuse, clamp(sUv0 - disp, px, vec2(1.0) - px)).b, 0.0);
          float dm = clamp(riftDispK * 0.38, 0.0, 0.38);
          sucCol.r = mix(sucCol.r, min(cR, 48.0), dm);
          sucCol.b = mix(sucCol.b, min(cB, 48.0), dm);
        }
        if (!_badF(sucCol.r) && !_badF(sucCol.g) && !_badF(sucCol.b))
          hdr0 = mix(hdr0, sucCol, 0.94 * smoothstep(0.35, 3.8, sucPx));
      }
      // Temporal stretch: one-sided depth-checked taps along the event-horizon tangent / projectile wake.
      // Tap count adapts to the projected stretch length (<= 4 taps, each 1 depth + 1 colour fetch).
      if (dot(riftStretchTap / px, riftStretchTap / px) > 0.35) {
        float stPx = min(length(riftStretchTap / px), 28.0);
        vec2 stStep = (riftStretchTap / max(1e-6, length(riftStretchTap))) * stPx * px;
        float nT = clamp(ceil(stPx / 5.5), 1.0, 5.0);
        vec3 stAcc = hdr0 * 0.32;
        float stW = 0.32;
        for (int j = 0; j < 5; j++) {
          if (float(j) >= nT) break;
          float fj = (float(j) + 0.75) / nT;
          float w = 0.30 * (1.0 - 0.55 * fj);
          vec2 uT = clamp(sUv0 + stStep * fj, px, vec2(1.0) - px);
          float zT = textureLod(tDepth, uT, 0.0).r;
          float okT = uRevZ > 0.5 ? step(zT, zC + 0.004) : step(zC - 0.004, zT);
          if (okT > 0.5) { stAcc += max(textureLod(tDiffuse, uT, 0.0).rgb, vec3(0.0)) * w; stW += w; }
        }
        vec3 stCol = clamp(stAcc / max(stW, 0.01), 0.0, 48.0);
        if (!_badF(stCol.r) && !_badF(stCol.g) && !_badF(stCol.b))
          hdr0 = mix(hdr0, stCol, 0.75 * smoothstep(0.5, 3.0, stPx));
      }
      if (condensate.x + condensate.y > .0) {
        // Pull the shoulder out of clipped white bloom, not a neon outline.
        hdr0 /= 1. + min(.9, condensate.y) * (1. + max(hdr0, vec3(0.)));
        hdr0 = mix(hdr0, vec3(.72,.87,.98), min(.66, condensate.x));
      }
      hdr0 *= 1. - .72 * outage * uNight;
      float riftDomeOcc = 0.0;
      if (uMeteorFieldCount > 0 || uMeteorTrailCount > 0 || uMeteorPlumeCount > 0 || uWakeCount > 0 || uDustCount > 0 || uMushCount > 0 || uWilsonK.x > 0. || uNukeShellK.x > 0. || hasSolidRift || riftProjActive) {
        vec3 surface = gRayReady ? gRayWp : (uCamWorldG * vec4(gViewPos(vUv),1.)).xyz;
        vec3 line = surface - uCamWorldG[3].xyz;
        vec3 ray = gRayReady ? gRayDir : (uPersp > .001 ? normalize(line) : -uCamWorldG[2].xyz);
        vec3 rOrigV = gRayReady ? gRayOrig : (uPersp > .001 ? uCamWorldG[3].xyz : (surface - ray * dot(line, ray)));
        float reachT = max(0., dot(line, ray));
        // Terrain-conforming accretion ring runs BEFORE 3D fluid raymarch so inward dust spirals over it!
        float _camDV = isSkyC > .5 ? 1e5 : max(0.0, dot(surface - rOrigV, ray));
        if (hasSolidRift) {
          vec3 _dSx = dFdx(surface), _dSy = dFdy(surface);
          vec4 _surfN4 = vec4(0.0, 1.0, 0.0, 0.0);
          if (isSkyC < .5) {
            vec3 _cSN = cross(_dSx, _dSy);
            float _mPx = 1.0 / max(1e-4, gPxPerM(max(_camDV, 20.0), ray));
            float _relJump = max(length(_dSx), length(_dSy)) / max(0.4, _mPx * 1.45);
            float _ringOk = 1.0 - smoothstep(2.2, 5.5, _relJump);
            vec3 surfN = (dot(_cSN, _cSN) > 1e-8 && _relJump < 6.0) ? normalize(_cSN) : vec3(0.0, 1.0, 0.0);
            _surfN4 = vec4(surfN, _ringOk);
          }
          hdr0 = renderRiftGroundRing(hdr0, surface, _surfN4, rOrigV, ray, _camDV);
        }
        if ((uMeteorFieldCount > 0 || uMeteorTrailCount > 0 || uMeteorPlumeCount > 0) && isSkyC < .5) hdr0 = meteorShadow(hdr0,surface);
        vec3 _hdrPreDust = hdr0;
        gDustT = 1.0; gDustDepth = 1e9;
        if (uMeteorFieldCount > 0) hdr0 = meteorField(hdr0,surface,ray,reachT);
        if (uWakeCount > 0) hdr0 = meteorWake(hdr0, _hdrPreDust, rOrigV, ray, isSkyC > .5 ? 1e5 : reachT);
        if (uMushCount > 0 && isSkyC < .5) hdr0 = mushShadow(hdr0,surface);
        if (uDustCount > 0) hdr0 = dustWake(hdr0,surface,ray,reachT);
        if (uMushCount > 0) hdr0 = mushAirGlow(hdr0,surface,ray,reachT);
        hdr0 = wilson(hdr0,surface,ray,reachT);
        hdr0 = nukeShell(hdr0,surface,ray,reachT);
        for (int i=0; i<4; i++) {
          if (i>=uMushCount) break;
          hdr0 = mushroom(hdr0,surface,ray,reachT,i*11);
        }
        if (uMushCount > 0) hdr0 = mushFrontGlow(hdr0,surface,ray,reachT);
        if (hasSolidRift || riftProjActive) {
          if (hasSolidRift) hdr0 = renderSingularityDome(hdr0, rOrigV, ray, _camDV, riftDomeOcc);
          if (riftProjActive) hdr0 = renderSingularityProjectile(hdr0, rOrigV, ray, _camDV);
        }
      }
      float _fuseClA = 0.0;
      if (uFuseCloud > 0.5) {
        vec4 _fCl = vec4(0.0);
        if (uFuseHasCloud > 0.5) {
          vec2 _fUv = clamp(vUv + sunW + airOffset, px, vec2(1.) - px);
          vec4 _fCur = texture2D(tFuseCloud, _fUv);
          _fCl = uFuseCloudBlend >= 0.999 ? _fCur : mix(texture2D(tFuseCloudPrev, _fUv), _fCur, uFuseCloudBlend);
          // Localized transient illumination on clouds from the fireball (strong at night, subtle by day).
          if (uFlashK > 0.01 && _fCl.a > 0.01) {
            float clGain = (.14 + .86 * smoothstep(.12, .85, uNight)) * min(1.8, uFlashK * .18);
            _fCl.rgb += mix(vec3(1.0,.90,.74), vec3(1.0,.48,.16), smoothstep(.08, .9, uImpactParams.y)) * clGain * _fCl.a;
          }
          if (uRiftCount > 0 && uAlienDbgA.z > 0.5 && _fCl.a > 0.01) {
            float rGain = (.12 + .78 * smoothstep(.10, .85, uNight)) * max(uRift[2].w, uRiftCount > 1 ? uRift[6].w : 0.0) * uAlienOpt3.z;
            _fCl.rgb += vec3(1.15, 0.08, 0.18) * rGain * 0.22 * _fCl.a;
          }
          hdr0 = hdr0 * (1.0 - _fCl.a) + _fCl.rgb;
          _fuseClA = _fCl.a;
        }
        if (uFuseVeilOn > 0.5 && uFuseVeilK > 0.01 && _fCl.a < 0.96) {
          vec2 _fCirUv = clamp(vUv + sunW + airOffset, px, vec2(1.) - px);
          vec4 _fCirCur = texture2D(tFuseCirrus, _fCirUv);
          vec4 _fCir = uFuseCirBlend >= 0.999 ? _fCirCur : mix(texture2D(tFuseCirrusPrev, _fCirUv), _fCirCur, uFuseCirBlend);
          float _fVis = 1.0 - _fCl.a * 0.90;
          hdr0 = hdr0 * (1.0 - _fCir.a * _fVis) + _fCir.rgb * _fVis;
          _fuseClA = clamp(_fuseClA + _fCir.a * _fVis, 0.0, 1.0);
        }
        hdr0 = clamp(hdr0, 0.0, 12.0);
      }
      vec3 hdr = hdr0 * uExp + vec3(0.025, 0.032, 0.050) * uFlash * rW;
      // Disaster light reads dramatically stronger at night, subtle against noon sunlight.
      float darkGain = 0.72 + 2.85 * smoothstep(.12, .85, uNight);
      // Lit surfaces take the light by their own brightness; a small floor
      // keeps black asphalt from staying black. Smoke over the ground has no
      // depth of its own, so a big floor would lift it against the sky.
      float voidKeep = 1.0 - riftDomeOcc;
      hdr += vec3(1.0,.42,.11) * incandescence * (1.-gVolCover) * darkGain * (.23 + min(hdr,vec3(1.0))) * (1.0-_fuseClA) * voidKeep;
      hdr += disasterLight * darkGain * (.05 + .8 * min(hdr,vec3(1.0))) * (1.0-_fuseClA) * (1.0-gVolCover) * voidKeep;
      hdr += sunHeatGlow(vUv, uSunHeat, uAsp, uSunHeatG * rW, uWarm) * (1.0 - _fuseClA * 0.85) * voidKeep;
      /* [FUSED JIMENEZ KAWASE BLOOM + NATURAL OPTICAL HALATION (Sunlit Highlights, Blue-Hour Dusk & Night Optics)] */
      if (uBloomStr > 0.005) {
        vec3 bFull = texture2D(tBloom, vUv).rgb;
        float dayHalK = rW * (1.0 - smoothstep(0.18, 0.55, uNight)) * (1.0 - uWet * 0.45);
        float nightHalK = rW * smoothstep(0.25, 0.80, uNight) * (0.42 + 0.58 * uWet);
        vec3 sunBloomTint = mix(vec3(1.0), mix(vec3(1.06, 0.99, 0.89), vec3(1.14, 0.94, 0.76), uWarm), dayHalK * 0.62);
        hdr += bFull * sunBloomTint * uBloomStr * (1.-.85*gVolCover) * voidKeep;
        if (dayHalK > 0.02 || nightHalK > 0.02) {
          vec3 bMid = texture2D(tBloomMid, vUv).rgb;
          vec3 dayHalT = mix(vec3(0.36, 0.32, 0.24), vec3(0.50, 0.30, 0.14), uWarm);
          vec3 nightHalT = mix(vec3(0.46, 0.34, 0.22), vec3(0.54, 0.38, 0.24), uWet);
          hdr += bMid * (dayHalT * (0.016 + 0.125 * uWarm) * dayHalK + nightHalT * (0.14 + 0.14 * uWet) * nightHalK) * (1.-.85*gVolCover) * voidKeep;
        }
      }
      /* 1) PERSPECTIVE SCREEN-SPACE SUN RAYS & ANAMORPHIC FLARE (clipped off outer diorama void so Pagi/Sore matches Ortho!) */
      if (uCel < 0.5 && uPersp > 0.10 && uSunScr.z > 0.02 && uNight < 0.65) {
        float zHere = texture2D(tDepth, vUv).r;
        bool onDiorama = uRevZ > 0.5 ? (zHere > 0.00005) : (zHere < 0.9985);
        if (onDiorama) {
          vec2 sUv = uSunScr.xy;
          vec2 delta = (sUv - vUv);
          float dLen = length(vec2(delta.x * uAsp, delta.y));
          float skyAcc = 0.0;
          vec2 stepUv = delta * (1.0 / 9.0);
          vec2 curUv = vUv;
          float decay = 1.0;
          for (int i = 0; i < 8; i++) {
            curUv += stepUv;
            if (curUv.x >= 0.0 && curUv.x <= 1.0 && curUv.y >= 0.0 && curUv.y <= 1.0) {
              float zd = texture2D(tDepth, curUv).r;
              skyAcc += (uRevZ > 0.5 ? step(zd, 0.00005) : step(0.9985, zd)) * decay;
            }
            decay *= 0.86;
          }
          skyAcc /= 5.1;
          vec3 sunFlareC = mix(vec3(1.0, 0.94, 0.80), vec3(1.0, 0.54, 0.20), uSunScr.w);
          float radialShaft = skyAcc * exp(-dLen * 2.2) * 0.20;
          float zSunS = texture2D(tDepth, clamp(sUv, vec2(0.002), vec2(0.998))).r;
          float sunOpen = uRevZ > 0.5 ? step(zSunS, 0.00005) : step(0.9985, zSunS);
          float streak = exp(-abs(delta.y) * 42.0) * exp(-abs(delta.x) * 3.8) * sunOpen * 0.16;
          hdr += sunFlareC * (radialShaft + streak) * uSunScr.z * uPersp * (1.0 - uWet * 0.72) * (1.0 - uNight);
        }
      }
      /* 2) Linear Color Grading Bersih SEBELUM AgX (Tactile Architectural Maquette 4-Phase Diurnal Grammar; normalized sum == 1.0!) */
      vec3 hdrReal = hdr;
      float dayG   = 1.0 - smoothstep(0.35, 0.85, uNight);
      float nightG = 1.0 - dayG;
      float mornG  = smoothstep(5.2, 7.2, uHour) * (1.0 - smoothstep(8.8, 10.6, uHour)) * dayG;
      float eveG   = smoothstep(15.2, 17.0, uHour) * (1.0 - smoothstep(18.1, 19.2, uHour)) * dayG;
      float noonG  = max(0.0, dayG - mornG - eveG);
      /* Soft Filmic Highlight Knee Roll-off BEFORE AgX (preserves luminous sunlit walls & creamy specular shoulders!) */
      { float lH = lum(hdrReal), knee = mix(mix(6.2, 4.8, uWarm), 7.2, uNight);
        if (lH > knee) { float x = lH - knee; hdrReal *= (knee + x / (1.0 + x / (knee * 1.65))) / lH; } }
      if (rW > 0.01) {
        /* [AESTHETIC D] 4-PHASE DIURNAL MAQUETTE SPLIT TONING (clean linear grading; zero 4-tap clarity halos or overview pow contrast!) */
        float key = smoothstep(-5.0, 0.8, log2(max(lum(hdrReal), 1e-5)));
        vec3 sunH = hueOf(max(uSunCol, vec3(1e-4))), skyH = hueOf(max(uAmbCol, vec3(1e-4)));
        vec3 phSh = mornG * vec3(0.945, 0.985, 1.045) + noonG * vec3(0.940, 0.975, 1.045) + eveG * vec3(0.920, 0.930, 1.075) + nightG * vec3(0.915, 0.945, 1.060);
        vec3 phHi = mornG * vec3(1.068, 0.996, 0.905) + noonG * vec3(1.015, 1.005, 0.986) + eveG * vec3(1.075, 0.972, 0.885) + nightG * vec3(1.020, 0.992, 0.955);
        vec3 shTarget = mix(skyH, phSh, 0.65);
        vec3 hiTarget = mix(sunH, phHi, 0.65);
        float sH = (0.022 + 0.042 * uWarm + 0.014 * mornG + 0.018 * eveG) * dayG * rW + 0.015 * uNight * rW;
        /* Shadow split-tone = aksen tipis saja; sumber utama tint bayangan ada di lighting 3D (_mqShTint) */
        float sS = (0.017 + 0.013 * dayG + 0.011 * eveG) * rW;
        vec3 tint = mix(vec3(1.0), shTarget, (1.0 - key) * (1.0 - key) * sS) * mix(vec3(1.0), hiTarget, key * key * sH);
        hdrReal *= tint / max(lum(tint), 1e-4);
      }
      /* [LIGHT RIG C] ADAPTASI KROMATIK PARSIAL (von Kries) */
      hdrReal *= uWB;
      /* SATU panggilan Exact Rec.2020 AgX + Exact sRGB OETF per piksel */
      vec3 hdrIn = mix(hdr0 * uExp, mix(hdrReal, hdr, uCel), uAmt);
      vec3 disp = agxLinearToDisplay(hdrIn);
      if (uCel > 0.01) {
        float lA = lum(disp);
        float lcA = mix(lA, lA * lA * (3.0 - 2.0 * lA), 0.18);
        vec3 cAn = disp * (lcA / max(lA, 1e-4)); lA = lcA;
        cAn = mix(vec3(lA), cAn, 0.94 - 0.06 * uWet);
        vec3 shA = mix(vec3(0.92, 0.89, 1.04), vec3(0.88, 0.86, 1.06), uNight);
        vec3 hiA = mix(vec3(1.03, 0.95, 0.88), vec3(1.06, 0.88, 0.77), max(uWarm, 0.30 * (1.0 - uNight)));
        cAn *= mix(shA, hiA, smoothstep(0.16, 0.76, lA));
        cAn = cAn * 0.96 + mix(vec3(0.012, 0.008, 0.020), vec3(0.010, 0.009, 0.022), uNight) * (1.0 - lA);
        disp = mix(disp, clamp(cAn, 0.0, 1.0), uCel * uAmt);
      }
      /* [SOFT CINEMATIC FINISH] Pure AgX tonal roll-off (no post-AgX S-curve or highlight undo!),
         gentle canyon shadow lift & restrained vibrance for creamy architectural semi-realism. */
      if (rW > 0.01) {
        float lD = lum(disp);
        float shLift = (1.0 - lD) * (1.0 - lD) * 0.0012 * (1.0 - uNight * 0.75) * rW * uAmt;
        disp = clamp(disp + vec3(shLift * 0.92, shLift * 0.98, shLift * 1.06), 0.0, 1.0);
        float mxC = max(disp.r, max(disp.g, disp.b)), mnC = min(disp.r, min(disp.g, disp.b)), satD = (mxC - mnC) / max(mxC, 1e-4);
        float vib = 0.15 * rW * uAmt * (1.0 - satD * 0.85) * (1.0 - uNight * 0.38) * (1.0 - uWet * 0.18);
        disp = clamp(mix(vec3(lum(disp)), disp, 1.0 + vib), 0.0, 1.0);
      }
      /* [SR] Subtle architectural neutral finish */
      if (rW > 0.01 && uStyl > 0.01) {
        float kS = rW * uAmt * uStyl * (1.0 - uNight * 0.65), lD = lum(disp);
        vec3 tone = mix(vec3(0.98, 1.00, 1.02), vec3(1.0, 1.0, 1.0), smoothstep(0.10, 0.52, lD));
        disp = clamp(disp * mix(vec3(1.0), tone, 0.24 * kS), 0.0, 1.0);
      }
      /* [FINAL OPTICS] Top scrim darkening + gentle vignette + clean temporal 1-LSB anti-banding dither (ZERO static screen grit!) */
      disp *= 1.0 - 0.48 * scTilt * scTilt;
      { vec2 qV = vUv - 0.5;
        disp *= 1.0 - 0.14 * smoothstep(0.38, 0.88, length(qV * vec2(uRes.x / max(uRes.y, 1.0), 1.0) * 0.9)); }
      { vec2 fc = gl_FragCoord.xy + fract(uTime * 7.31) * vec2(113.0, 71.0);
        float n1 = ign(fc), n2 = ign(fc + vec2(37.0, 17.0));
        disp += (n1 + n2 - 1.0) * (1.0 / 255.0); }
      gl_FragColor = vec4(clamp(disp, 0.0, 1.0), 1.0);
    }`
});
/* [AESTHETIC] ShaderPass meng-clone uniform & membuang tekstur RT -> sambungkan ulang langsung ke tekstur & uniform live! */
GRADE.uniforms.tDepth.value = sceneDepthTex;
GRADE.uniforms.tBloom.value = bloom.outputTexture;
GRADE.uniforms.tBloomMid.value = bloom.midTexture;
GRADE.uniforms.uHour = U.uHour;
GRADE.uniforms.uMushSun = U.uSunDir;
GRADE.uniforms.uAirPulse = cloudU.uAirPulse;
GRADE.uniforms.uAirPower = cloudU.uAirPower;
GRADE.uniforms.uMeteorEntryPos = cloudU.uMeteorEntryPos;
GRADE.uniforms.uMeteorEntryDir = cloudU.uMeteorEntryDir;
GRADE.uniforms.uMeteorEntryK = cloudU.uMeteorEntryK;
GRADE.uniforms.tBokeh.value = bokehPass.outputTexture;
GRADE.uniforms.uBokehOn = bokehPass.uBokehOn;
if ('_onTexChange' in bokehPass) bokehPass._onTexChange = tex => { GRADE.uniforms.tBokeh.value = tex; };
Object.assign(GRADE.uniforms, { uInvProj: { value: new THREE.Matrix4() }, uSunView: sscsPass.uniforms.uSunView, uSunCol: U.uSunCol, uAmbCol: U.uAmbCol, uTime: U.uTime, uZoomG: U.uZoom, uCel: U.uCel, uStyl: U.uStyl, uRevZ: U.uRevZ, uHeat: U.uHeat, uFlash: U.uFlash, uSmogTexG: U.uSmogTex, uSmogXfG: U.uSmogXf, uWindG: U.uWind });
Object.assign(sscsPass.uniforms, { uAmt: GRADE.uniforms.uAmt, uFocus: GRADE.uniforms.uFocus, uBand: GRADE.uniforms.uBand, uZoomG: U.uZoom, uMoonK: U.uMoonK });
/* Share exact live tilt-shift uniform objects between bokehPass (TILTS[0]) and GRADE so frame-loop & shadows-wind-aq sync both in 1 write! */
const _tiltDpr = Math.max(1.0, Math.min(1.5, CFG.dpr));
GRADE.uniforms.uMaxPx.value = CFG.tilt.maxPx * _tiltDpr;
const _sharedTiltU = {
  uRes: GRADE.uniforms.uRes,
  uFocus: GRADE.uniforms.uFocus,
  uBand: GRADE.uniforms.uBand,
  uStr: GRADE.uniforms.uStr,
  uScrim: GRADE.uniforms.uScrim,
  uTopH: GRADE.uniforms.uTopH,
  uMaxPx: GRADE.uniforms.uMaxPx,
  uFocusPos: GRADE.uniforms.uFocusPos,
  uFocusNorm: GRADE.uniforms.uFocusNorm,
  uAirKeep: GRADE.uniforms.uAirKeep,
  uFocusSpan: GRADE.uniforms.uFocusSpan,
  uInvProj: GRADE.uniforms.uInvProj,
  uCamWorld: GRADE.uniforms.uCamWorldG,
};
Object.assign(bokehPass.uniforms, _sharedTiltU);
if (bokehPass.preMat) Object.assign(bokehPass.preMat.uniforms, _sharedTiltU);
if (bokehPass.discMat) Object.assign(bokehPass.discMat.uniforms, _sharedTiltU);
if (typeof window !== 'undefined') window.__bokehDebug = m => { if (GRADE?.uniforms?.uBokehDebug) GRADE.uniforms.uBokehDebug.value = +m || 0; };
composer.addPass(GRADE);
const TILTS = [bokehPass];

  Object.assign(ctx, {
    ANIME, BOKEH_PASS: bokehPass, CEL_PASS, GRADE, JIT, SA, TILTS, VOL_ZREF, _invVP, _v4, animeWorld, bloom, celWorldGeo, cloudOvlPass, composer, depthCopy, disposeWorldB, ensureWorldB, gtao, gtaoMatO, gtaoMatP, halton, renderPass, sceneDepthTex, smaa, sscsPass, taa, volPass, weatherLutPass, worldBArch
  });
}
