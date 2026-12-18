import * as THREE from 'three';
import { CEL_LIGHTING_GLSL } from '../shaders/cel-shaders.js';
import { parseSimpleEmissiveSnippet } from '../core/shader-dedup.js';
import { installCraterShader } from '../disaster/crater-shader.js';
import { DAMAGE_ROLE, damageRole, installDamageShader } from '../disaster/damage-gpu.js';
import { useFirstVertexConvention } from './provoking-vertex.js';

export function initRenderer(ctx) {
  const {
    $, CFG, GPU, SD, SW, SX0, SZ0
  } = ctx;
const canvas = $('#gl');
const _useRevZ = !CFG.mobileLite;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: CFG.mobileLite ? 'default' : 'high-performance',
  stencil: false,
  reversedDepthBuffer: _useRevZ,
});
/* Disable synchronous getProgramInfoLog / getShaderInfoLog pipeline stalls on first use (4.2s drag stall measured);
   re-enable explicitly via ?debugShader or ?prof when authoring GLSL. */
renderer.debug.checkShaderErrors = /[?&](debugShader|prof)\b/.test(location.search);
ctx.state.firstVertexConvention = useFirstVertexConvention(renderer.getContext());
const REV_Z = !!renderer.capabilities.reversedDepthBuffer;
if (REV_Z) {
  /* Three.js r180 WebGLState.setPolygonOffset passes raw factor/units without flipping sign for Reverse-Z (gl.GEQUAL):
     negate once at the GL boundary so standard negative=closer / positive=farther polarity holds across ALL materials! */
  const _gl = renderer.getContext();
  const _origPO = _gl.polygonOffset.bind(_gl);
  _gl.polygonOffset = (factor, units) => _origPO(-factor, -units);
  /* three r180 Raycaster.setFromCamera (ortho) puts the origin at NDC z=(n+f)/(n-f), which is outside the frustum under reversed depth [0,1]
     -> origin ends up below the ground, every intersectPlane fails (fitShadow, picking, groundAt, KURSOR, tree culling). Fix: unproject z=0.5 (inside), then move back to the camera plane. */
  const _rcSet = THREE.Raycaster.prototype.setFromCamera, _rcA = new THREE.Vector3(), _rcB = new THREE.Vector3();
  THREE.Raycaster.prototype.setFromCamera = function (coords, camera) {
    if (!camera.isOrthographicCamera) return _rcSet.call(this, coords, camera);
    this.ray.direction.set(0, 0, -1).transformDirection(camera.matrixWorld);
    this.ray.origin.set(coords.x, coords.y, 0.5).unproject(camera);
    _rcB.setFromMatrixPosition(camera.matrixWorld);
    _rcA.subVectors(this.ray.origin, _rcB);
    this.ray.origin.addScaledVector(this.ray.direction, -_rcA.dot(this.ray.direction));
    this.camera = camera;
  };
}
renderer.setPixelRatio(CFG.dpr); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.AgXToneMapping;
const showGlRecoveryBanner = (reason) => {
  let box = document.getElementById('jaksim-gl-recover');
  if (box) return;
  box = document.createElement('div');
  box.id = 'jaksim-gl-recover';
  box.setAttribute('role', 'alert');
  Object.assign(box.style, {
    position: 'fixed', left: '50%', bottom: '24px', transform: 'translateX(-50%)',
    zIndex: '99999', maxWidth: 'min(92vw, 380px)', padding: '14px 16px',
    background: 'rgba(14,18,16,0.94)', color: '#eef4f0',
    border: '1px solid rgba(139,199,170,0.38)', borderRadius: '12px',
    fontFamily: 'system-ui, -apple-system, sans-serif', fontSize: '13px', lineHeight: '1.45',
    boxShadow: '0 10px 32px rgba(0,0,0,0.55)', backdropFilter: 'blur(8px)',
  });
  const title = document.createElement('div');
  title.style.fontWeight = '700';
  title.style.marginBottom = '6px';
  title.textContent = 'El contexto WebGL se pausó temporalmente';
  const desc = document.createElement('div');
  desc.style.opacity = '0.86';
  desc.style.marginBottom = '12px';
  desc.textContent = reason || 'La memoria gráfica del dispositivo está llena. Recarga en modo ligero para que funcione con fluidez.';
  const row = document.createElement('div');
  row.style.display = 'flex';
  row.style.gap = '8px';
  const mkBtn = (label, primary, onClick) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    Object.assign(b.style, {
      flex: '1', padding: '8px 12px', borderRadius: '8px', cursor: 'pointer',
      fontWeight: '700', fontSize: '12px',
      border: primary ? 'none' : '1px solid rgba(255,255,255,0.22)',
      background: primary ? '#52a67f' : 'transparent',
      color: primary ? '#0e120f' : '#eef4f0',
    });
    b.addEventListener('click', onClick);
    return b;
  };
  row.append(
    mkBtn('Cargar modo ligero', true, () => {
      try { sessionStorage.setItem('jaksim_gl_recover', '1'); } catch (_) {}
      const u = new URL(window.location.href);
      u.searchParams.set('mobile', 'lite');
      window.location.replace(u.toString());
    }),
    mkBtn('Intentarlo de nuevo', false, () => {
      try { sessionStorage.setItem('jaksim_gl_recover', '1'); } catch (_) {}
      window.location.reload();
    })
  );
  box.append(title, desc, row);
  document.body.appendChild(box);
};
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  ctx.state.contextLost = true;
  ctx.loaderPipeline?.setContextLost?.(true);
  let alreadyTried = false;
  try { alreadyTried = sessionStorage.getItem('jaksim_gl_recover') === '1'; } catch (_) {}
  if (!alreadyTried && !CFG.mobileUltra && !ctx.state.hydrationDone) {
    try { sessionStorage.setItem('jaksim_gl_recover', '1'); } catch (_) {}
    const u = new URL(window.location.href);
    u.searchParams.set('mobile', 'lite');
    window.location.replace(u.toString());
    return;
  }
  showGlRecoveryBanner();
}, false);
canvas.addEventListener('webglcontextrestored', () => {
  ctx.state.firstVertexConvention = useFirstVertexConvention(renderer.getContext());
  ctx.state.contextLost = false;
  ctx.loaderPipeline?.setContextLost?.(false);
  let alreadyTried = false;
  try { alreadyTried = sessionStorage.getItem('jaksim_gl_recover') === '1'; } catch (_) {}
  if (!alreadyTried) {
    try { sessionStorage.setItem('jaksim_gl_recover', '1'); } catch (_) {}
    if (CFG.mobileLite && !CFG.mobileUltra) {
      const u = new URL(window.location.href);
      u.searchParams.set('mobile', 'lite');
      window.location.replace(u.toString());
    } else {
      window.location.reload();
    }
    return;
  }
  showGlRecoveryBanner('Los gráficos se recuperaron, pero siguen en pausa para evitar recargas repetidas.');
}, false);
const scene = new THREE.Scene();
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 1200, 10400);
const persp = new THREE.PerspectiveCamera(30, 1, 1, 20000);
const aoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1200, 10400);
ortho._reversedDepth = REV_Z; persp._reversedDepth = REV_Z; aoCam._reversedDepth = REV_Z;
ortho.layers.enable(1); persp.layers.enable(1);
ctx.state.cam = ortho;

const _envSdfPlaceholder = new THREE.DataTexture(new Uint8Array([255, 255, 255, 122]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
_envSdfPlaceholder._isPlaceholder = true;
_envSdfPlaceholder.minFilter = THREE.LinearFilter;
_envSdfPlaceholder.magFilter = THREE.LinearFilter;
_envSdfPlaceholder.wrapS = _envSdfPlaceholder.wrapT = THREE.ClampToEdgeWrapping;
_envSdfPlaceholder.needsUpdate = true;

const _terrainDemPlaceholder = new THREE.DataTexture(new Uint8Array([64, 0, 0, 128]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
_terrainDemPlaceholder._isPlaceholder = true;
_terrainDemPlaceholder.minFilter = THREE.LinearFilter;
_terrainDemPlaceholder.magFilter = THREE.LinearFilter;
_terrainDemPlaceholder.wrapS = _terrainDemPlaceholder.wrapT = THREE.ClampToEdgeWrapping;
_terrainDemPlaceholder.needsUpdate = true;

const _buildTexFallback = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat, THREE.UnsignedByteType);
_buildTexFallback._isPlaceholder = true;
_buildTexFallback.minFilter = THREE.LinearFilter;
_buildTexFallback.magFilter = THREE.LinearFilter;
_buildTexFallback.wrapS = _buildTexFallback.wrapT = THREE.ClampToEdgeWrapping;
_buildTexFallback.needsUpdate = true;

const _bldgOccFallback = new THREE.DataTexture(new Uint8Array([128, 255, 160, 255]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
_bldgOccFallback._isPlaceholder = true;
_bldgOccFallback.colorSpace = THREE.NoColorSpace;
_bldgOccFallback.minFilter = THREE.NearestFilter;
_bldgOccFallback.magFilter = THREE.NearestFilter;
_bldgOccFallback.needsUpdate = true;

const U = {
  uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uRevZ: { value: REV_Z ? 1 : 0 },
  uWind: { value: new THREE.Vector3(...CFG.wind) }, uPush: { value: new THREE.Vector4(0, 0, 0, 30) }, uTrail: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uTrailB: { value: new THREE.Vector4(1e9, 1e9, -1e9, -1e9) },
  uCamBack: { value: new THREE.Vector3(0, 1, 0) },
  uAOTex: { value: null }, uLampTex: { value: null }, uGreenTex: { value: null },
  uMapXf: { value: new THREE.Vector4(SX0, SZ0, SW, SD) },
  uHoverCol: { value: new THREE.Color().setRGB(0.79, 0.95, 0.23, THREE.SRGBColorSpace) },
  uHoverId: { value: -1 }, uHoverAmt: { value: 0 }, uHoverId2: { value: -1 }, uHoverAmt2: { value: 0 }, uLUTex: { value: null }, uSurfTex: { value: null }, uEnvSdfTex: { value: _envSdfPlaceholder }, uTerrainDemTex: { value: _terrainDemPlaceholder }, uIsqC: { value: new THREE.Vector2(390, -1492) }, uGreenBlur: { value: null }, uVolOn: { value: 0 }, uShadowTex: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowTex2: { value: null }, uShadowMat2: { value: new THREE.Matrix4() }, uShadowBlend: { value: 0 }, uShadowTexel: { value: 1 / Math.max(1024, CFG.shadow) }, uShadowNrmBias: { value: 0.38 }, uShadowBias: { value: -0.0004 }, uShadowDepthSpan: { value: 1800 }, uShadowTexM: { value: 0.5 }, uVolCol: { value: new THREE.Color() }, uVolDir: { value: new THREE.Vector3(0, 0, -1) }, uSrcMode: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uAmbCol: { value: new THREE.Color(0.4, 0.4, 0.4) },
  uSkyZenCol: { value: new THREE.Color(0.18, 0.45, 0.84) }, uSkyHorCol: { value: new THREE.Color(0.72, 0.78, 0.86) }, uMoonK: { value: 0 }, uOvercast: { value: 0 },
  uHazeT: { value: 0 }, uWindOn: { value: 0 }, uWindArr: { value: null }, uWindIdx0: { value: 0 }, uWindIdx1: { value: 0 }, uWindMix: { value: 0 },
  uWindAdv: { value: new THREE.Vector4(0, 0, 0, 0) }, uWindPh: { value: new THREE.Vector4(0, 0, 0, 0) }, uWindMeta: { value: new THREE.Vector4(3.8, 0.24, 0.28, 0) },
  uRainC: { value: new THREE.Vector3() }, uRainBox: { value: new THREE.Vector3(600, 260, 600) }, uRainOn: { value: 0 },
  uWeatherLUT: { value: null }, uWeatherLUTOn: { value: 0 },
  uCl: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 1, 0)) }, uClY: { value: 418 }, uClSun: { value: new THREE.Vector3(0, 1, 0) },
  uClPtr: { value: new THREE.Vector4(0, 418, 0, 0) }, uClPtrRad: { value: 32 },
  uHour: { value: 16 }, uFogRef: { value: new THREE.Vector3(6000, 900, 0) }, uFrameJ: { value: 0 }, uFogFar: { value: new THREE.Vector3(0.03, 0.2, 0) }, uFogFarCol: { value: new THREE.Color(0.7, 0.75, 0.8) }, uFogMie: { value: new THREE.Color(0.18, 0.14, 0.08) },
  uWallPBR: { value: null }, uTilePBR: { value: null }, uInteriorAtlas: { value: null }, uWaterNormTex: { value: null }, uWaterReflTex: { value: null }, uWaterReflMat: { value: new THREE.Matrix4() }, uWaterReflOn: { value: 0 }, uZoom: { value: 1.5 }, uPpm: { value: 1.5 }, uCel: { value: 0 }, uCelT: { value: 0 },
  uCamXZ: { value: new THREE.Vector2() }, uCullR: { value: 900 }, uHeightTex: { value: null },
  uFlash: { value: 0 }, uFlashPos: { value: new THREE.Vector3(0, 440, 0) }, uSmog: { value: 0.45 }, uHeat: { value: 0 }, uSunHeatGlow: { value: 0 }, uSunHeatWarp: { value: 0 }, uSteam: { value: 0 }, uStormDark: { value: 0 },
  uRainCell: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 1, 0)) },
  /* SMOG MEDIUM DUNIA: uSmogP = (tinggi skala H m, puncak lapisan m, sigma ekstingsi /m, aktif 0/1); uSmogXf = slab (x0, z0, lebar, dalam) */
  uRise: { value: new THREE.Vector4(1e9, 0, 0, 260) }, /* [LOADER v2] reveal: x = jari-jari muka gelombang (m), yz = pusat, w = lebar pita; x ≥ 1e8 = mati */
  uTileBuildTex: { value: _buildTexFallback }, uBuildAnimOn: { value: 0 }, uBuildLayer: { value: 2 },
  uBldgOccTex: { value: _bldgOccFallback }, uBldgOccOn: { value: 0 },
  uGndA: { value: null }, uGndD: { value: null }, uGndOn: { value: 0 }, /* [GROUND v2] atlas tekstur tanah (diisi async) */
  uSmogTex: { value: null }, uSmogP: { value: new THREE.Vector4(36, 250, 0.0062, 0) }, uSmogXf: { value: new THREE.Vector4(SX0, SZ0, SW, SD) },
  /* [ATMOS v3] uSmogAdv = (drift terakumulasi x,z m, offset plume searah angin x,z m); uSmogCol = (tint per waktu, w = pendar lampu kota malam) */
  uSmogAdv: { value: new THREE.Vector4(0, 0, 0, 0) }, uSmogCol: { value: new THREE.Vector4(0.66, 0.58, 0.47, 0) },
};
/* [Z2] PETA BAYANGAN SELURUH KOTA (resolusi rendah, geometri asli): dipakai god rays & bayangan di luar cascade presisi. Dirender ulang hanya saat Matahari bergeser */
Object.assign(U, { uCityShTex: { value: null }, uCityShMat: { value: new THREE.Matrix4() }, uCityOn: { value: 0 }, uCityBias: { value: 0.001 }, uCityTexel: { value: 1 / 2048 }, uCityTexW: { value: 3 } });
Object.assign(U, { uDynShTex: { value: null }, uDynShMat: { value: new THREE.Matrix4() }, uDynOn: { value: 0 }, uDynTexel: { value: 1 / 2048 }, uDynTexW: { value: 0.5 }, uDynBias: { value: 0.0004 }, uDynRad: { value: 1 } });
/* [SR] Stylized Realism = tampilan Realism resmi (diorama maket hangat). Toggle perbandingan lama dihapus. */
U.uStyl = { value: 1 };
U.uShDensity = { value: 0.48 };

/* height fog + bayangan awan analitik + Contact-Hardening PCSS-Lite (Cascade 0 4096) + Dual-Cascade Whole-City (CITYSH / Heightfield) + Rotated Vogel-Disk Dynamic Shadow! */
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace(
  'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;',
  `{ float _shC0 = 1.0;
    bool _shActive = directLight.visible && receiveShadow && dot( directLight.color, vec3( 1.0 ) ) > 0.0;
    if ( !_shActive ) _shC0 = 0.0;
    #ifndef TREE_LEAF
    if ( _shActive && dot( nonPerturbedNormal, directLight.direction ) <= 0.0 ) {
      _shC0 = 0.0;
      _shActive = false;
    }
    #endif
    if ( _shActive ) {
      #ifdef HAS_HEIGHT_SH
        /* Unified 9-tap bilinear tent (zoom-out) + normalized close-up RGSS PCSS */
        _shC0 = getShadowPCSS( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );
      #else
        _shC0 = getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] );
      #endif
    }
    #ifdef HAS_HEIGHT_SH
    if ( _shActive ) {
      vec3 _sc0 = vDirectionalShadowCoord[ i ].xyz / vDirectionalShadowCoord[ i ].w;
      /* Smooth 14% crossfade margin Cascade 0 <-> Cascade 1 (strictly ordered lo < hi edges -> zero GLSL UB!) */
      float _c0In = smoothstep( 0.02, 0.16, _sc0.x ) * ( 1.0 - smoothstep( 0.84, 0.98, _sc0.x ) )
                  * smoothstep( 0.02, 0.16, _sc0.y ) * ( 1.0 - smoothstep( 0.84, 0.98, _sc0.y ) )
                  * smoothstep( 0.0, 0.05, _sc0.z ) * ( 1.0 - smoothstep( 0.95, 1.0, _sc0.z ) );
      if ( _c0In < 0.995 ) {
        /* Unperturbed geometric vertex normal prevents per-window/rib bump-normal shadow sparkle in CITYSH */
        vec3 _nWSh = inverseTransformDirection( nonPerturbedNormal, viewMatrix );
        float _shC1 = heightShadow( vWPos + _nWSh * uCityTexW * 0.14, uSunDir );
        _shC0 = mix( _shC1, _shC0, _c0In );
      }
      if ( _shC0 > 0.02 && vWPos.y < 18.0 ) {
        _shC0 = min( _shC0, dynVisV( vWPos, vec3( uSunDir ) ) ); /* [R1] skip dynamic car/ped shadow fetch on shadowed pixels or >18m roofs! */
      }
    }
    _stylSh = min( _stylSh, _shC0 ); /* [SR] dicatat untuk pewarnaan bayangan bergaya */
    _sunTrans = sunTransAt( vWPos ); /* [REGIONAL RAIN/CLOUD OCCLUSION] Redam sinar matahari langsung SEBELUM shading agar bayangan keras luluh alami di bawah awan hujan! */
    directLight.color *= _shC0 * _sunTrans;
    #else
    directLight.color *= _shC0;
    #endif
  }`
);
/* [UNIFIED URBAN GI] SATU sistem Global Illumination & Sky Visibility untuk SEMUA material (prosedural + non-prosedural):
   1) Directional Sky Visibility (canyonAO) lewat Jimenez Multi-Bounce AO -> warna tetap hidup di gang teduh, nol double-AO!
   2) Colored Ground-to-Wall Radiosity Bounce nyata dari uLUTex (taman hijau, plaza travertine, genteng terakota, aspal) x fluks uSunCol!
   3) Directional Sky-Tint aktif di SIANG (Matahari) maupun MALAM (Bulan + sodium kota) -> 100% Single Source of Truth! */
THREE.ShaderChunk.aomap_fragment = THREE.ShaderChunk.aomap_fragment + `
#ifdef HAS_HEIGHT_SH
if (uCel < 0.5) {
  vec3 _nW = inverseTransformDirection(normal, viewMatrix);
  #ifdef PROP_TIER
  float _cao = 0.88;
  #else
  /* Reuse L1-cached 2D uAOTex on upward horizontal planes (ground/roads/roofs) instead of 4 wide-stride HalfFloat uHeightTex cache misses! */
  float _cao = (_nW.y > 0.85) ? (vWPos.y > 22.0 ? 1.0 : (0.56 + 0.44 * sampleAO2D(mapUV(vWPos)))) : canyonAO(vWPos, _nW);
  #endif
  /* Reuse per-fragment cached uWeatherLUT from sunTransAt (kills 3 redundant texture fetches per fragment!) */
  vec4 _wlGI = (uRainOn >= 0.005 || uWet >= 0.005 || uOvercast >= 0.02) ? sampleWeatherLUT(vWPos.xz) : vec4(0.0);
  float _ovGI = max(_wlGI.a, uOvercast * 0.90);
  float _wetGI = (uRainOn >= 0.005 || uWet >= 0.005 || uOvercast >= 0.50) ? _wlGI.g : 0.0;
  float _sT = _sunTrans;
  float _caoEff = _ovGI < 0.02 ? _cao : pow(max(_cao, 0.001), mix(1.0, 1.24, _ovGI));
  float _dayK = (1.0 - uNight) * smoothstep(0.015, 0.14, uSunDir.y);
  float _moonDayK = uMoonK * smoothstep(0.0, 0.20, uSunDir.y);
  float _wallK = 1.0 - abs(_nW.y), _lowK = exp(-max(vWPos.y, 0.0) / 16.0);
  vec3 _sunH = normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + 1e-5);
  float _face = dot(_nW, _sunH) * 0.5 + 0.5;
  /* Jimenez Multi-Bounce AO pada canyonAO: menjaga saturasi fasad & daun di area teduh; sedikit lebih dalam saat mendung hujan agar bentuk gedung tetap bervolume! */
  vec3 _albGI = max(diffuseColor.rgb, vec3(0.03));
  vec3 _caoMB = max(vec3(_caoEff), ((_caoEff * (2.0404 * _albGI - 0.3324) + (-4.7951 * _albGI + 0.6417)) * _caoEff + (2.7552 * _albGI + 0.6903)) * _caoEff);
  /* Directional Sky-Tint dinamis mengikuti uSkyZenCol & uSunCol: melunak menuju overcast dingin saat di bawah sel hujan */
  float _lowSunGI = (1.0 - smoothstep(0.14, 0.52, uSunDir.y)) * _dayK * (1.0 - max(uOvercast, _ovGI) * 0.85) * _sT;
  vec3 _skyOpp = mix(mix(vec3(0.90, 0.96, 1.10), vec3(0.80, 0.89, 1.16), _lowSunGI), vec3(1.10, 0.90, 0.72), uMoonK);
  vec3 _skyKey = mix(mix(vec3(1.07, 1.02, 0.94), vec3(1.16, 0.99, 0.84), _lowSunGI), vec3(0.86, 0.95, 1.14), uMoonK);
  vec3 _skyTint = mix(_skyOpp, _skyKey, _face);
  float _dirVis = max(_dayK, _moonDayK * 0.75) * smoothstep(0.0, 0.08, abs(uMoonK - 0.5)) * mix(0.25, 1.0, _sT);
  /* Redup regional lokal di bawah sel hujan (diffuse ambient + global IBL sky-occlusion backstop -> nol permukaan basah menyala memantulkan langit cerah!) */
  float _locAmbDamp = mix(1.0, 0.64, _ovGI * (1.0 - uNight * 0.55));
  vec3 _locCool = mix(vec3(1.0), vec3(0.86, 0.92, 1.03), _ovGI * (1.0 - uNight * 0.65));
  reflectedLight.indirectDiffuse *= mix(vec3(1.0), _skyTint, _wallK * _dirVis * 0.88) * _caoMB * _locAmbDamp * _locCool;
  /* Preserve lively sky/environment reflections in street canyons instead of squaring _cao to near-zero! */
  reflectedLight.indirectSpecular *= mix(0.42, 1.0, _cao) * mix(1.0, 0.44, clamp(_ovGI, 0.0, 1.0));
  /* Colored Urban Radiosity Bounce: skip uLUTex 2048x2048 fetch on roofs/ground/roads/high-floors where bounce weight is ~0! */
  if (_dayK > 0.01 && _sT > 0.04 && _lowK * _wallK > 0.03) {
    vec4 _luGI = texture2D(uLUTex, mapUV(vWPos));
    vec3 _surfBounceC = mix(vec3(0.68, 0.67, 0.64), _luGI.rgb * 1.38, _luGI.a * 0.76);
    float _bAmt = (0.28 * _wallK + 0.06 * max(-_nW.y, 0.0)) * _lowK * _dayK * smoothstep(0.03, 0.45, uSunDir.y) * mix(0.45, 1.0, _cao) * _sT * mix(0.26, 1.0, _stylSh);
    reflectedLight.indirectDiffuse += _albGI * uSunCol * _surfBounceC * _bAmt;
  }
  /* [SR] STYLIZED REALISM & SHADOW DENSITY: digerbang _sT agar bayangan keras luluh mulus di dalam zona hujan lokal! */
  float _sh = 1.0 - _stylSh, _keyK = smoothstep(0.0, 0.14, dot(uSunCol, vec3(0.3333))) * _sT, _sk = uStyl * max(_dayK, _moonDayK * 0.55) * _keyK;
  vec3 _shSkyC = mix(vec3(0.82, 0.91, 1.12), normalize(max(uSkyZenCol, vec3(0.08))) * 1.58, 0.44);
  reflectedLight.indirectDiffuse *= mix(vec3(1.0), clamp(_shSkyC, vec3(0.78), vec3(1.16)) * 0.94, _sh * _sk * 0.82);
  float _castK = mix(0.42, 1.0, smoothstep(-0.35, 0.22, dot(_nW, uSunDir)));
  reflectedLight.indirectDiffuse *= 1.0 - uShDensity * _sh * _castK * max(_dayK, _moonDayK * 0.55) * _keyK;
  /* [TREE-DAPPLE] Bercak sinar matahari menembus celah daun HANYA saat close/mid zoom (uPpm > 0.45) & tidak di bawah awan hujan */
  if (uPpm > 0.45 && _nW.y > 0.75 && vWPos.y < 3.0 && _dayK > 0.02 && _stylSh > 0.02 && _sT > 0.12) {
    vec2 _tUv = mapUV(vWPos + vec3(uSunDir.x, 0.0, uSunDir.z) * (3.5 / max(uSunDir.y, 0.22)));
    vec4 _tHs = textureLod(uHeightTex, _tUv, 0.0);
    float _treeH = _tHs.g;
    if (_treeH > 2.5 && _tHs.r < _treeH) {
      vec2 _dp = vWPos.xz + uSunDir.xz * (3.5 / max(uSunDir.y, 0.22)) + uWind.xy * uTime * 0.16;
      float _dn = vnoise(_dp * 0.95);
      float _dapple = smoothstep(0.36, 0.78, _dn);
      float _gMask = smoothstep(2.5, 6.0, _treeH) * _dayK * _stylSh * _sT * (1.0 - _wetGI * 0.6);
      reflectedLight.directDiffuse *= mix(1.0, mix(0.78, 1.16, _dapple), _gMask);
    }
  }
}
#endif`;
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying float vFogDepth; varying vec3 vFogWorld;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogDepth = - mvPosition.z;
vec4 fogWP = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
fogWP = instanceMatrix * fogWP;
#endif
fogWP = modelMatrix * fogWP;
vFogWorld = fogWP.xyz;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
varying float vFogDepth; varying vec3 vFogWorld;
uniform float uVolOn; ${CFG.mobileShader ? '' : 'uniform sampler2D uShadowTex; uniform mat4 uShadowMat;'} uniform vec3 uVolCol; uniform vec3 uVolDir;
uniform vec3 uFogRef;
#ifndef HAS_HEIGHT_SH
uniform float uClY; uniform vec3 uClSun;
uniform float uFrameJ; uniform float uSmog; uniform float uFlash; uniform vec3 uFlashPos; uniform float uZoom; uniform float uRainOn; uniform float uNight;
uniform vec4 uMapXf; uniform sampler2D uWeatherLUT; uniform float uWeatherLUTOn;
#endif
uniform vec3 uFogFar; uniform vec3 uFogFarCol; uniform vec3 uFogMie; uniform float uHazeT;
float volDepth(vec4 v){ return dot(v, vec4(0.99609375, 0.003890991, 1.5199184e-5, 5.9604645e-8)); }
float cloudShade(vec3 wp){
  if (uWeatherLUTOn <= 0.5) return 0.0;
  vec2 q = wp.xz + uClSun.xz * ((uClY - wp.y) / max(uClSun.y, 0.22));
  vec2 uv = (q - uMapXf.xy) / uMapXf.zw;
  return (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) ? textureLod(uWeatherLUT, uv, 0.0).r : 0.0;
}
float rainAtFog(vec2 xz){
  if (uRainOn < 0.005 || uWeatherLUTOn <= 0.5) return 0.0;
  vec2 uv = (xz - uMapXf.xy) / uMapXf.zw;
  return (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) ? textureLod(uWeatherLUT, uv, 0.0).b * 2.0 : 0.0;
}
/* ================= SMOG JAKARTA = MEDIUM FISIK BER-JANGKAR DUNIA (bukan overlay layar) =================
   Densitas ρ(x,y,z) = exp(-y/H) · N(x,z) · denyut hanyut angin. N = peta emisi yang dibake dari jalan OSM (koridor arteri/tol pekat) dikurangi
   taman & air (bersih). Kedalaman optik dihitung ANALITIK sepanjang sinar pandang yang sesungguhnya, dari fragmen mundur ke arah mata sampai
   sinar keluar dari lapisan smog (puncak uSmogP.y), dari slab diorama, atau mencapai kamera:
       ∫ exp(-y(s)/H) ds = H/k · (e^(-y0/H) - e^(-(y0+kL)/H)),  k = laju naik sinar per meter
   -> TIDAK bergantung zoom maupun posisi pan: zoom hanya mengubah berapa piksel yang kita lihat, bukan jumlah kabutnya. Dasar gedung tenggelam,
   puncak menara menembus lapisan; di perspektif rendah jalur sinar memanjang -> pita cokelat cakrawala muncul sendiri secara fisik.
   Warna: abu-cokelat ambient mengikuti terang horizon (otomatis gelap malam) + hamburan Mie Henyey-Greenstein (g 0,62) dari warna Matahari fisik
   (uFogMie, sudah dibobot golden hour) -> menghadap Matahari sore = oranye menyala, membelakangi = abu-cokelat. */
${CFG.mobileShader ? '' : 'uniform sampler2D uSmogTex;'} uniform vec4 uSmogP; uniform vec4 uSmogXf; uniform vec4 uSmogAdv; uniform vec4 uSmogCol;
vec4 smogMedium(vec3 wp){
  if (uSmogP.w < 0.5 || uSmog < 0.002) return vec4(0.0);
  vec3 sd = isOrthographic ? -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]) : normalize(wp - cameraPosition);
  float H = uSmogP.x, y0 = max(wp.y, 0.0), k = -sd.y;
  float L = isOrthographic ? 1e5 : distance(cameraPosition, wp);
  if (k > 1e-3) L = min(L, max(0.0, (uSmogP.y - y0) / k));
  vec2 bd = -sd.xz, bMin = uSmogXf.xy, bMax = uSmogXf.xy + uSmogXf.zw;
  float tx = bd.x > 1e-5 ? (bMax.x - wp.x) / bd.x : (bd.x < -1e-5 ? (bMin.x - wp.x) / bd.x : 1e5);
  float tz = bd.y > 1e-5 ? (bMax.y - wp.z) / bd.y : (bd.y < -1e-5 ? (bMin.y - wp.z) / bd.y : 1e5);
  L = clamp(min(L, min(tx, tz)), 0.0, 7000.0);
  if (L <= 0.0) return vec4(0.0);
  float e0 = exp(-y0 / H);
  float I = abs(k) > 1e-3 ? H / k * (e0 - exp(-(y0 + k * L) / H)) : L * e0;
  vec3 pm = wp - sd * (L * 0.33);
  /* [ATMOS v3] 1 midpoint uSmogTex fetch over smooth 1-2 km plume (50% fewer smog reads, identical horizon haze) */
  ${CFG.mobileShader ? 'float n = 0.85;' : 'vec2 u1 = clamp((pm.xz - uSmogAdv.zw - uSmogXf.xy) / uSmogXf.zw, 0.0, 1.0);\n  float n = texture2D(uSmogTex, u1).r * 2.0;'}
  vec2 q = pm.xz - uSmogAdv.xy;
  float pat = 0.5 + 0.5 * sin(q.x * 0.0042 + q.y * 0.0028) * sin(q.y * 0.0037 - q.x * 0.0024);
  float dr = 0.58 + 0.74 * pat;
  float a = min(1.0 - exp(-uSmogP.z * I * n * dr * uSmog), 0.62) * (1.0 - uFogFar.z * 0.65);
  float lum = dot(fogColor, vec3(0.2126, 0.7152, 0.0722));
  vec3 amb = mix(fogColor, uSmogCol.rgb * (lum * 1.25 + 0.02), 0.6);
  /* malam: lapisan rendah disinari lampu jalan dari bawah (emisi jalan = lampu jalan) -> kubah oranye kota */
  vec3 glow = vec3(1.0, 0.58, 0.28) * uSmogCol.w * clamp(n, 0.0, 1.6) * 0.12;
  float c = dot(sd, normalize(uClSun)), g = 0.62, _hgD = max(1.0 + g * g - 2.0 * g * c, 1e-3), hg = (1.0 - g * g) / (_hgD * sqrt(_hgD));
  return vec4((amb + glow + uFogMie * (0.9 + min(hg, 6.0) * 0.55) * (uSmogP.w > 1.5 ? 0.55 : 1.0)) * a, a);
}
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  /* [LUMINOUS CLOUD SHADOW + LOCALIZED RAIN MOOD TINT] Direct sun & ambient sudah diredam fisik SEBELUM shading; di sini hanya aksen sejuk tipis agar emissive lampu/jendela tetap menyala! */
  #ifdef HAS_HEIGHT_SH
  float _csFog = (_csFrag >= 0.0) ? _csFrag : cloudShade(vFogWorld);
  #else
  float _csFog = cloudShade(vFogWorld);
  #endif
  { float csF = _csFog * mix(1.0, 0.28, uNight);
    float _rLoc = uRainOn >= 0.005 ? rainAtFog(vFogWorld.xz) : 0.0;
    float csCel = smoothstep(0.10, 0.18, csF) * 0.30;
    float shAmt = clamp(max(csF * 0.34, _rLoc * 0.22), 0.0, 0.32);
    vec3 shTint = mix(vec3(0.70, 0.79, 0.92), vec3(0.62, 0.72, 0.85), clamp(_rLoc * 0.90, 0.0, 1.0));
    vec3 realSh = mix(vec3(1.0), shTint, shAmt);
    vec3 celSh  = mix(vec3(1.0), vec3(0.58, 0.70, 0.96), csCel);
    gl_FragColor.rgb *= mix(realSh, celSh, uFogFar.z);
    /* Distance-integrated Beer-Lambert localized rain depth veil: use continuous relative vFogDepth - uFogRef.x so dolly-zoom never spikes camera distance! */
    if (_rLoc > 0.02) {
      float _dCam = max(0.0, vFogDepth - uFogRef.x);
      float _dRain = max(0.0, _dCam - 24.0);
      float _altF = 0.38 + 0.62 * exp(-max(vFogWorld.y, 0.0) / 95.0);
      float _rMist = clamp((1.0 - exp(-_dRain * 0.00062 * _rLoc)) * _altF, 0.0, 0.24) * (1.0 - uFogFar.z * 0.65);
      vec3 _rDayC = mix(fogColor * vec3(0.56, 0.64, 0.75), vec3(0.14, 0.19, 0.27), 0.54);
      vec3 _rNgtC = vec3(0.036, 0.056, 0.098);
      vec3 _rMC = mix(_rDayC, _rNgtC, 1.0 - smoothstep(0.025, 0.16, dot(fogColor, vec3(0.3, 0.6, 0.1))));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, _rMC, _rMist);
    } }
  /* Kedalaman absolut (meter) relatif bidang fokus + Lapisan Smog/Haze Atmosfer Jakarta KHUSUS overview & horizon jauh (0% kabut pas zoom in dekat!) */
  float dAbs = uFogRef.y > 0.5 ? max(0.0, (vFogDepth - uFogRef.x)) / 1250.0 : 0.0;
  float aer = smoothstep(0.18, 1.45, dAbs);
  float _tMin = mix(0.78, 0.56, aer) * (1.0 - clamp((uFogFar.x - 0.0022) * 13.0, 0.0, 1.0) * 0.42);
  if (uSmog > 0.002 && uSmogP.w > 0.5 && aer > 0.18) {
    float _dGate = smoothstep(0.18, 0.88, aer);
    vec4 _sm = smogMedium(vFogWorld);
    float _sa = min(_sm.a * (0.12 + 0.88 * _dGate), 1.0 - _tMin); _sm.rgb *= _sa / max(_sm.a, 1e-4); _sm.a = _sa;
    gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - _sm.a) + _sm.rgb; _tMin = _tMin / max(1.0 - _sm.a, 1e-3);
  }
  float fogHz = exp(-max(vFogWorld.y, 0.0) / fogNear);
  float fogFactor = clamp(uFogFar.x * (0.45 + 0.55 * fogHz) + uFogFar.y * aer * (0.35 + 0.65 * aer) * (0.58 + 0.42 * fogHz), 0.0, 0.68);
  vec3 fogC = fogColor;
  if (fogFactor > 0.01) {
    float hz = 0.5 + 0.5 * sin(vFogWorld.x * 0.0021 - uHazeT * 0.9 + vFogWorld.z * 0.0017 + uHazeT * 0.55);
    fogFactor *= 0.88 + 0.24 * hz;
    vec3 _fVd = normalize(vFogWorld - cameraPosition);
    float _fD = max(dot(_fVd, normalize(uClSun)), 0.0);
    float _fD2 = _fD * _fD;
    float _fMie = _fD2 * _fD2;
    float _fSunGap = 1.0 - clamp(_csFog * 1.4, 0.0, 0.85);
    fogC = mix(fogColor, uFogFarCol, aer) + uFogMie * (0.22 + 0.78 * _fMie) * (0.40 + 0.60 * aer) * _fSunGap * (1.0 - uFogFar.z);
  }
  /* Kilat petir menerangi daerah di bawah sel badai secara lokal (bukan kedip layar rata!) */
  if (uFlash > 0.01) {
    float _fLoc = exp(-length(vFogWorld.xz - uFlashPos.xz) / 560.0);
    gl_FragColor.rgb += vec3(0.40, 0.54, 0.88) * uFlash * (0.05 + 0.34 * _fLoc) * (1.0 - uFogFar.z * 0.5);
    fogC += vec3(0.55, 0.68, 0.95) * uFlash * (0.08 + 0.24 * _fLoc);
  }
  if (fogFactor > 0.004) gl_FragColor.rgb = mix(gl_FragColor.rgb, fogC, clamp(fogFactor, 0.0, min(0.72, max(0.0, 1.0 - _tMin))));
#endif`;
scene.fog = new THREE.Fog(0xcfc7b4, 70, 0.1);

const GLSL_COMMON = `
#define JAKSIM_CREATOR_0XNIHILIST 1
#define HAS_HEIGHT_SH 1
${CFG.mobileShader ? '#define MOBILE_SHADER 1' : ''}
uniform float uTime; uniform float uNight; uniform float uWet; uniform float uRevZ; uniform vec3 uWind; uniform vec4 uPush; uniform vec4 uTrail[16]; uniform vec4 uTrailB; uniform vec3 uCamBack;
uniform sampler2D uAOTex; uniform sampler2D uLampTex; uniform sampler2D uGreenTex;
#ifndef MOBILE_SHADER
uniform sampler2D uGreenBlur;
#endif
uniform vec4 uMapXf; uniform vec3 uHoverCol;
uniform float uHour; uniform float uFrameJ; uniform float uHoverId; uniform float uHoverAmt; uniform float uHoverId2; uniform float uHoverAmt2; uniform sampler2D uLUTex; uniform sampler2D uSurfTex; uniform sampler2D uEnvSdfTex; uniform sampler2D uTerrainDemTex; uniform vec2 uIsqC; uniform float uSrcMode; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uAmbCol; uniform vec3 uSkyZenCol; uniform vec3 uSkyHorCol; uniform float uMoonK; uniform float uOvercast; uniform float uWindOn; uniform highp sampler2DArray uWindArr; uniform float uWindIdx0; uniform float uWindIdx1; uniform float uWindMix; uniform vec4 uWindAdv; uniform vec4 uWindPh; uniform vec4 uWindMeta;
uniform sampler2D uWallPBR;
#ifndef MOBILE_SHADER
uniform sampler2D uTilePBR; uniform sampler2D uInteriorAtlas; uniform sampler2D uWaterReflTex;
#endif
uniform sampler2D uWaterNormTex; uniform mat4 uWaterReflMat; uniform float uWaterReflOn; uniform float uZoom; uniform float uPpm; uniform float uCel; uniform float uCelT; uniform vec2 uCamXZ; uniform float uCullR; uniform sampler2D uHeightTex;
uniform float uFlash; uniform vec3 uFlashPos; uniform float uSmog; uniform float uHeat; uniform float uSteam; uniform float uRainOn; uniform float uStormDark;
uniform sampler2D uTileBuildTex; uniform float uBuildAnimOn;
uniform sampler2D uWeatherLUT; uniform float uWeatherLUTOn;
uniform float uClY; uniform vec3 uClSun;
uniform vec4 uRainCell[8];
vec4 _wlFrag = vec4(-1.0);
float _csFrag = -1.0;
float _ao2DFrag = -1.0;
float sampleAO2D(vec2 uv){
  if (_ao2DFrag < 0.0) _ao2DFrag = texture2D(uAOTex, uv).r;
  return _ao2DFrag;
}
vec4 sampleWeatherLUT(vec2 xz){
  if (_wlFrag.x >= 0.0) return _wlFrag;
  if (uWeatherLUTOn > 0.5) {
    vec2 uv = (xz - uMapXf.xy) / uMapXf.zw;
    if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) { _wlFrag = textureLod(uWeatherLUT, uv, 0.0); return _wlFrag; }
  }
  _wlFrag = vec4(0.0, 0.0, 0.0, uOvercast * 0.90);
  return _wlFrag;
}
float rainAt(vec2 xz){
  if (uRainOn < 0.005 || uWeatherLUTOn <= 0.5) return 0.0;
  vec2 uv = (xz - uMapXf.xy) / uMapXf.zw;
  return (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) ? textureLod(uWeatherLUT, uv, 0.0).b * 2.0 : 0.0;
}
/* [LOCALIZED WETNESS + RAIN WAKE] 1-fetch 128x128 World Weather LUT (zero uRainCell[8] uniform4fv bloat!) */
float wetAt(vec2 xz){
  if (uRainOn < 0.005 && uWet < 0.005 && uOvercast < 0.50) return 0.0;
  if (uWeatherLUTOn > 0.5) {
    vec2 uv = (xz - uMapXf.xy) / uMapXf.zw;
    if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) return textureLod(uWeatherLUT, uv, 0.0).g;
  }
  return clamp(max(uWet * 0.12, smoothstep(0.52, 0.90, uOvercast) * 0.34), 0.0, 1.0);
}
/* [REGIONAL OVERCAST & CLOUD TRANSMITTANCE] Single-source per-pixel storm dome darkening, sky-IBL occlusion, & sun transmittance */
float overcastAt(vec2 xz){
  if (uWeatherLUTOn > 0.5) {
    vec2 uv = (xz - uMapXf.xy) / uMapXf.zw;
    if (uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0) return max(textureLod(uWeatherLUT, uv, 0.0).a, uOvercast * 0.90);
  }
  return clamp(max(uOvercast, rainAt(xz) * 0.95), 0.0, 1.0);
}
float skyOccAt(vec2 xz){
  return mix(1.0, 0.36, clamp(overcastAt(xz), 0.0, 1.0));
}
float sunTransAt(vec3 wp){
  float cs = 0.0;
  float ov = uOvercast * 0.88;
  if (uWeatherLUTOn > 0.5) {
    /* Unified cloud-shadow projection: match cloudShade()/VolumetricPass altitude uClY & direction uClSun (zero 150-400m shadow offset!) */
    vec2 q = wp.xz + uClSun.xz * ((uClY - wp.y) / max(uClSun.y, 0.22));
    vec2 uvC = (q - uMapXf.xy) / uMapXf.zw;
    if (uvC.x >= 0.0 && uvC.x <= 1.0 && uvC.y >= 0.0 && uvC.y <= 1.0) cs = textureLod(uWeatherLUT, uvC, 0.0).r;
    if (uRainOn >= 0.005 || uOvercast >= 0.02) {
      vec4 wl = sampleWeatherLUT(wp.xz);
      ov = max(ov, max(wl.a * 0.92, wl.b * 1.88));
    }
  } else if (uRainOn >= 0.005) {
    ov = max(ov, rainAt(wp.xz) * 0.95);
  }
  _csFrag = cs;
  float blk = max(cs * mix(0.65, 0.94, smoothstep(0.40, 0.84, max(cs, ov))), ov * 0.90);
  return 1.0 - clamp(blk, 0.0, 0.93);
}
/* Fast Chilliant cubic sRGB->Linear EOTF (<0.0006 max error on [0,1], 3 MADs vs 3 SFU pow() per call across all 140 shaders!) */
vec3 srgb(vec3 c){ return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878); }
/* Whole-City Heightfield Shadow (Cascade 1): 8 langkah eksponensial melintasi seluruh slab 2.37x3.97 km Jakarta Pusat! */
/* [Z2] visibilitas Matahari dari peta bayangan SELURUH KOTA (geometri asli: gedung, rumah, pohon, kendaraan). PCF 4 tap. -1 = di luar peta */
#ifndef MOBILE_SHADER
uniform sampler2D uCityShTex;
#endif
uniform mat4 uCityShMat; uniform float uCityOn, uCityBias, uCityTexel, uCityTexW;
uniform float uStyl; float _stylSh = 1.0; float _sunTrans = 1.0; /* [SR] */
uniform float uShDensity;
float cityUnpack(vec4 v){ return dot(v, vec4(0.99609375, 0.003890991, 1.5199184e-5, 5.9604645e-8)); }
float shIGN(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec2 vogelPt(int i, int n, float phi){
  float r = sqrt((float(i) + 0.5) / float(n));
  float t = float(i) * 2.39996323 + phi;
  return vec2(cos(t), sin(t)) * r;
}
/* [CREAMY BILINEAR SHADOW GATHER] 2x2 manual bilinear PCF pada RGBA8 shadow map -> 1 tap = 4 texel terinterpolasi mulus tanpa anak tangga! */
float shCmp(float zr, float d){ return uRevZ > 0.5 ? step(d, zr) : step(zr, d); }
float shBilin(sampler2D smap, vec2 uv, vec2 mapSize, float zr){
  vec2 tx = vec2(1.0) / mapSize;
  vec2 p = uv * mapSize - 0.5;
  vec2 f = fract(p);
  vec2 b = (floor(p) + 0.5) * tx;
  vec2 hi = vec2(1.0) - tx;
  float s00 = shCmp(zr, cityUnpack(textureLod(smap, clamp(b, tx, hi), 0.0)));
  float s10 = shCmp(zr, cityUnpack(textureLod(smap, clamp(b + vec2(tx.x, 0.0), tx, hi), 0.0)));
  float s01 = shCmp(zr, cityUnpack(textureLod(smap, clamp(b + vec2(0.0, tx.y), tx, hi), 0.0)));
  float s11 = shCmp(zr, cityUnpack(textureLod(smap, clamp(b + tx, tx, hi), 0.0)));
  return mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);
}
float cityVis(vec3 wp){
#ifdef MOBILE_SHADER
  return -1.0;
#else
  if (uCityOn < 0.5) return -1.0;
  vec4 sc = uCityShMat * vec4(wp, 1.0);
  if (sc.x < 0.002 || sc.x > 0.998 || sc.y < 0.002 || sc.y > 0.998 || (uRevZ > 0.5 ? (sc.z < 0.001) : (sc.z > 0.999))) return -1.0;
  sc.z = uRevZ > 0.5 ? min(sc.z, 0.9995) : max(sc.z, 0.0005);
  /* Matched 4-tap rotated bilinear tent on whole-city CITYSH -> seamless Cascade 0 <-> Cascade 1 penumbra, zero stair-step banding! */
  vec2 mSz = vec2(1.0 / max(uCityTexel, 1e-5));
  vec2 txC = vec2(uCityTexel);
  vec2 hiC = vec2(1.0) - txC;
  vec2 dA = vec2(0.86, 0.42) * uCityTexel * 0.85;
  vec2 dB = vec2(-0.42, 0.86) * uCityTexel * 0.85;
  float zr = uRevZ > 0.5 ? (sc.z + uCityBias) : (sc.z - uCityBias);
  return 0.25 * (
    shBilin(uCityShTex, clamp(sc.xy + dA, txC, hiC), mSz, zr) +
    shBilin(uCityShTex, clamp(sc.xy - dA, txC, hiC), mSz, zr) +
    shBilin(uCityShTex, clamp(sc.xy + dB, txC, hiC), mSz, zr) +
    shBilin(uCityShTex, clamp(sc.xy - dB, txC, hiC), mSz, zr)
  );
#endif
}
/* [R1] Dynamic shadows: 1-tap bilinear PCF matched to tight DYN frustum (4 fetches vs 16, vertex+fragment safe) */
#ifndef MOBILE_SHADER
uniform sampler2D uDynShTex;
#endif
uniform mat4 uDynShMat; uniform float uDynOn, uDynTexel, uDynTexW, uDynBias, uDynRad;
float dynVisV(vec3 wp, vec3 sd){
#ifdef MOBILE_SHADER
  return 1.0;
#else
  if (uDynOn < 0.005) return 1.0;
  vec4 sc = uDynShMat * vec4(wp + sd * uDynTexW * 0.22, 1.0);
  if (sc.x < 0.001 || sc.x > 0.999 || sc.y < 0.001 || sc.y > 0.999 || (uRevZ > 0.5 ? (sc.z < 0.001) : (sc.z > 0.999))) return 1.0;
  sc.z = uRevZ > 0.5 ? min(sc.z, 0.9995) : max(sc.z, 0.0005);
  float edge = smoothstep(0.0, 0.08, sc.x) * (1.0 - smoothstep(0.92, 1.0, sc.x)) * smoothstep(0.0, 0.08, sc.y) * (1.0 - smoothstep(0.92, 1.0, sc.y));
  float zr = uRevZ > 0.5 ? (sc.z + uDynBias) : (sc.z - uDynBias);
  vec2 dSz = vec2(1.0 / max(uDynTexel, 1e-4));
  return mix(1.0, shBilin(uDynShTex, sc.xy, dSz, zr), uDynOn * edge);
#endif
}
/* [L1] AO LORONG KOTA (sky visibility): 2-tap directional wall lookup (zero cos/sin, 50% fewer HalfFloat cache misses!) */
float canyonAO(vec3 wp, vec3 nW){
  vec2 uv0 = (wp.xz - uMapXf.xy) / uMapXf.zw; if (uv0.x < 0.0 || uv0.x > 1.0 || uv0.y < 0.0 || uv0.y > 1.0) return 1.0;
  vec2 nH = normalize(nW.xz + vec2(1e-4, 0.0));
  vec2 d0 = vec2(nH.x * 0.866 - nH.y * 0.5, nH.x * 0.5 + nH.y * 0.866);
  vec2 d1 = vec2(nH.x * 0.866 + nH.y * 0.5, -nH.x * 0.5 + nH.y * 0.866);
  vec4 hs0 = textureLod(uHeightTex, (wp.xz + d0 * 11.0 - uMapXf.xy) / uMapXf.zw, 0.0);
  vec4 hs1 = textureLod(uHeightTex, (wp.xz + d1 * 26.0 - uMapXf.xy) / uMapXf.zw, 0.0);
  float e0 = max(0.0, max(hs0.r, hs0.g * 0.7) - wp.y) / 11.0;
  float e1 = max(0.0, max(hs1.r, hs1.g * 0.7) - wp.y) / 26.0;
  float occ = 0.55 * (e0 * inversesqrt(1.0 + e0 * e0)) + 0.45 * (e1 * inversesqrt(1.0 + e1 * e1));
  return clamp(1.0 - 0.74 * occ, 0.42, 1.0);
}
float heightShadow(vec3 wp, vec3 sDir){
  /* Tight sun offset (0.12) matched to BackSide CITYSH eliminates Peter-Panning & bright washout at Cascade 0 -> Cascade 1 border */
  { float cv = cityVis(wp + normalize(sDir) * uCityTexW * 0.12);
    if (cv >= 0.0) {
      if (uBuildAnimOn > 0.5) {
        vec2 cUv = (wp.xz + normalize(sDir).xz * 24.0 - uMapXf.xy) / uMapXf.zw;
        if (cUv.x >= 0.0 && cUv.x <= 1.0 && cUv.y >= 0.0 && cUv.y <= 1.0) {
          float bRaw = textureLod(uTileBuildTex, cUv, 0.0).r;
          float bSh = bRaw * bRaw * (3.0 - 2.0 * bRaw);
          cv = mix(1.0, cv, bSh);
        }
      }
      return cv;
    } }
  float sy = max(sDir.y, 0.08);
  vec2 hDir = sDir.xz / sy;
  float hLen = length(hDir);
  if (hLen < 1e-4) return 1.0;
  vec2 stepDir = hDir / hLen;
  float maxDist = min(380.0 / sy, 680.0);
  float occ = 0.0;
  for (int i = 0; i < 8; i++) {
    float u = (float(i) + 0.55) / 8.0;
    float d = max(2.2, maxDist * pow(u, 2.35));
    vec2 p = wp.xz + stepDir * d;
    vec2 uv = (p - uMapXf.xy) / uMapXf.zw;
    if (uv.x < 0.002 || uv.x > 0.998 || uv.y < 0.002 || uv.y > 0.998) break;
    vec4 hs = textureLod(uHeightTex, uv, 0.0);
    float rayY = wp.y + d * sy + 0.28;
    float topH = max(i >= 5 ? hs.a : hs.r, hs.g);
    if (uBuildAnimOn > 0.5) {
      float hRaw = textureLod(uTileBuildTex, uv, 0.0).r;
      float hRk = hRaw * hRaw * (3.0 - 2.0 * hRaw);
      topH *= mix(0.015, 1.0, hRk);
    }
    float diff = topH - rayY;
    if (diff > 0.0) {
      float pen = max(1.5, d * 0.055);
      float distFade = 1.0 - smoothstep(240.0, 680.0, d) * 0.45;
      float w = (hs.r >= hs.g ? 1.0 : 0.72) * distFade;
      occ = max(occ, smoothstep(0.0, pen, diff) * w);
      if (occ > 0.96) break;
    }
  }
  return 1.0 - occ;
}
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x), u.y); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise(p); p*=2.03; a*=0.5; } return s; }
/* Medan angin spasial terintegrasi (100% C-infinity kontinu saat rotasi arah angin harian & bebas secular phase explosion):
   (1) uWind.xy = arah angin harian Jakarta (angin darat malam <-> angin laut siang-sore),
   (2) uWindAdv = posisi adveksi dunia terintegrasi (kecepatan rambat ikut waktu & cuaca: ~3.8 m/s tenang -> ~8 m/s angin laut -> ~15 m/s badai),
   (3) uWindPh = fase monoton 4-tier (batang, cabang, daun, bendera), uWindMeta = (advSpd, gustK, wEff, 0). Versi JS di bawah identik. */
float gustAt(vec2 p, float t){
  vec2 d = normalize(uWind.xy + vec2(1e-4, 0.0));
  float lag = t - uTime;
  float spd = max(uWindMeta.x, 1.5);
  vec2 q1 = p - (uWindAdv.xy + d * (spd * lag));
  vec2 q2 = p - (uWindAdv.zw + d * (spd * 1.35 * lag));
  float s1 = 0.5 + 0.5 * sin(q1.x * 0.0115 + 0.65 * sin(q1.y * 0.0073 + 1.4));
  float s2 = 0.5 + 0.5 * sin(q1.y * 0.0097 + 0.60 * sin(q1.x * 0.0067 - 0.8));
  float s3 = 0.5 + 0.5 * sin(q2.x * 0.0195 + 1.9 + 0.5 * sin(q2.y * 0.014));
  float s4 = 0.5 + 0.5 * sin(q2.y * 0.0175 + 0.7 + 0.45 * sin(q2.x * 0.013));
  float raw = smoothstep(0.16, 0.88, s1 * s2 * 0.72 + s3 * s4 * 0.38);
  return raw * uWindMeta.y;
}
/* medan dasar sadar-gedung (uWindArr prebaked 8-arah, grid 10 m): rg = vektor aliran relatif angin bebas, b = turbulensi lee. */
vec3 windBase(vec2 p){
  vec2 uv = (p - uMapXf.xy) / uMapXf.zw; vec2 d = normalize(uWind.xy + vec2(1e-4, 0.0));
  float ins = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0) * uWindOn;
  if (ins < 0.5) return vec3(d, 0.0);
  vec4 f0 = textureLod(uWindArr, vec3(uv, uWindIdx0), 0.0);
  vec4 f1 = textureLod(uWindArr, vec3(uv, uWindIdx1), 0.0);
  vec4 f = mix(f0, f1, uWindMix);
  vec2 rg = (f.rg * 2.0 - 1.0) * 1.75;
  return vec3(rg, f.b);
}
/* [LOCALIZED STORM WIND & MICROBURST OUTFLOW] Tepat di bawah awan hujan/badai angin lokal mengencang + outflow radial badai -> pohon, bendera, air, & arus angin bereaksi lokal! */
vec2 stormWindAt(vec2 p, float t, out float rBoost){
  vec2 outV = vec2(0.0);
  rBoost = 0.0;
  if (uRainOn < 0.005) return outV;
  for (int i = 0; i < 8; i++) {
    vec4 c = uRainCell[i];
    if (c.w <= 0.02) continue;
    vec2 dv = p - c.xy;
    float rad = max(c.z * 1.32, 1.0);
    float d = length(dv) / rad;
    if (d >= 1.18) continue;
    float k = (1.0 - smoothstep(0.10, 1.18, d)) * clamp(c.w, 0.0, 1.35);
    float st = smoothstep(0.86, 1.22, c.w);
    rBoost = max(rBoost, k * (0.85 + 1.45 * st));
    vec2 rDir = dv / max(length(dv), 1.0);
    vec2 tang = vec2(-rDir.y, rDir.x);
    float ring = smoothstep(0.06, 0.42, d) * (1.0 - smoothstep(0.54, 1.18, d));
    float pulse = 0.72 + 0.28 * sin(d * 7.5 - uWindPh.y * 1.15 + float(i) * 1.9);
    outV += (rDir * (0.55 + 1.05 * st) + tang * (0.28 * st)) * ring * k * pulse * (0.55 + 1.05 * st);
  }
  return outV;
}
vec2 windAt(vec2 p, float t){
  vec3 B = windBase(p); float T = B.z;
  float g = gustAt(p, t) * (1.0 - 0.50 * T);
  float rBoost = 0.0;
  vec2 sOut = stormWindAt(p, t, rBoost);
  float turb = sin(p.x * 0.024 + uWindPh.y * 0.55) * sin(p.y * 0.021 - uWindPh.x * 0.65);
  float ang = 0.18 * turb * (0.35 + g + rBoost * 0.45) + T * 0.65 * sin(uWindPh.y * 0.72 + p.x * 0.05 + p.y * 0.04) * sin(uWindPh.x * 0.48 + p.y * 0.035);
  float ca = cos(ang), sa = sin(ang); vec2 F = vec2(B.x * ca - B.y * sa, B.x * sa + B.y * ca);
  return F * uWind.z * (0.62 + 0.10 * turb + 0.78 * g) * (1.0 + rBoost) + sOut * (0.75 + 0.35 * uWind.z);
}
/* sapuan kursor: uPush.z = kekuatan maks jejak (keluar cepat bila 0), uPush.w = radius, uTrailB = kotak pembatas jejak (keluar cepat di luar) */
vec2 pushAt(vec2 p){ if (uPush.z < 0.02 || p.x < uTrailB.x || p.y < uTrailB.y || p.x > uTrailB.z || p.y > uTrailB.w) return vec2(0.0);
  vec2 F = vec2(0.0); float R = uPush.w;
  for (int i = 0; i < 16; i++) { vec4 q = uTrail[i]; vec2 d = p - q.xy; float l = length(d), k = 1.0 - smoothstep(0.0, R, l); if (k <= 0.0) continue; k *= k;
    F += q.zw * k + d / max(l, 0.001) * length(q.zw) * k * 0.3; }
  float m = length(F); return m > 4.0 ? F * (4.0 / m) : F; }
vec2 mapUV(vec3 wp){ return (wp.xz - uMapXf.xy) / uMapXf.zw; }
`;
const GLSL_FRAG = `
uniform float uShadowDepthSpan;
uniform float uShadowTexM;
/* Analytic Receiver-Plane Depth Bias (eliminates grazing-angle shadow banding & plinth light leakage!) */
vec2 receiverPlaneDepthBias(vec3 sc){
  vec3 dX = dFdx(sc);
  vec3 dY = dFdy(sc);
  float det = dX.x * dY.y - dX.y * dY.x;
  if (abs(det) < 1e-11) return vec2(0.0);
  vec2 dzduv = vec2(dY.y * dX.z - dX.y * dY.z, dX.x * dY.z - dY.x * dX.z) / det;
  /* Physical UV-space clamp (up to +-16 per map span); per-texel cap is enforced against uShadowTexM/uShadowDepthSpan below */
  return clamp(dzduv, vec2(-16.0), vec2(16.0));
}
/* Slope-compensated 2x2 bilinear shadow gather: extrapolates receiver depth to all 4 texel centers so coplanar
   horizontal/sloped roofs, roads, water & terrain never emit periodic bilinear texel-row sawtooth stripes. */
float shBilinSlope(sampler2D smap, vec2 uv, vec2 mapSize, float zr, vec2 dzTx){
  vec2 tx = vec2(1.0) / mapSize;
  vec2 p = uv * mapSize - 0.5;
  vec2 f = fract(p);
  vec2 b = (floor(p) + 0.5) * tx;
  vec2 hi = vec2(1.0) - tx;
  float s00 = shCmp(zr - f.x * dzTx.x - f.y * dzTx.y, cityUnpack(textureLod(smap, clamp(b, tx, hi), 0.0)));
  float s10 = shCmp(zr + (1.0 - f.x) * dzTx.x - f.y * dzTx.y, cityUnpack(textureLod(smap, clamp(b + vec2(tx.x, 0.0), tx, hi), 0.0)));
  float s01 = shCmp(zr - f.x * dzTx.x + (1.0 - f.y) * dzTx.y, cityUnpack(textureLod(smap, clamp(b + vec2(0.0, tx.y), tx, hi), 0.0)));
  float s11 = shCmp(zr + (1.0 - f.x) * dzTx.x + (1.0 - f.y) * dzTx.y, cityUnpack(textureLod(smap, clamp(b + tx, tx, hi), 0.0)));
  return mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);
}
/* Zero-Flicker Soft Deterministic Shadow Filtering + Close-Up Contact-Hardening PCSS + Receiver-Plane Slope Bias (100% Decoupled From TAA!):
   - PROP_TIER: deterministic 2-tap antipodal soft bilinear PCF
   - Overview/mid zoom (uPpm <= 1.85): deterministic 4-tap rotated bilinear PCF tent with receiver-plane bias
   - Close-up (uPpm > 1.85): world-stable 4-tap Vogel blocker search + smooth contact-hardening 4-tap bilinear penumbra */
float getShadowPCSS(sampler2D smap, vec2 mapSize, float shInt, float bias, float baseRad, vec4 shCoord){
  vec3 sc = shCoord.xyz / shCoord.w;
  if (sc.x < 0.001 || sc.x > 0.999 || sc.y < 0.001 || sc.y > 0.999 || (uRevZ > 0.5 ? (sc.z < 0.001) : (sc.z > 0.999))) return 1.0;
  sc.z = uRevZ > 0.5 ? min(sc.z, 0.9995) : max(sc.z, 0.0005);
  float zr = sc.z + bias;
  vec2 tx = vec2(1.0) / mapSize;
  vec2 hi = vec2(1.0) - tx;
  float rSign = uRevZ > 0.5 ? 1.0 : -1.0;
  #ifdef PROP_TIER
    float propZr = zr + rSign * (max(uShadowTexM, 0.08) * 0.45) / max(uShadowDepthSpan, 400.0);
    vec2 pOff = vec2(0.70, 0.42) * tx;
    float litProp = 0.5 * (
      shBilin(smap, clamp(sc.xy + pOff, tx, hi), mapSize, propZr) +
      shBilin(smap, clamp(sc.xy - pOff, tx, hi), mapSize, propZr)
    );
    return mix(1.0, litProp, shInt);
  #endif
  vec2 rpSlope = receiverPlaneDepthBias(sc);
  float maxSlopeTx = (max(uShadowTexM, 0.08) * 3.8) / max(uShadowDepthSpan, 400.0);
  vec2 dzTx = clamp(rpSlope * tx, vec2(-maxSlopeTx), vec2(maxSlopeTx));
  float maxTapDz = maxSlopeTx * 2.6;
  float pcssK = smoothstep(1.65, 3.00, uPpm) * (1.0 - uCel);
  float texComp = clamp(0.45 / max(uShadowTexM, 0.08), 0.72, 1.38);
  float softR = mix(1.52, 1.08, smoothstep(0.35, 1.65, uPpm)) * mix(1.0, texComp, 0.42) * (1.0 + uOvercast * 0.60);
  vec2 oA = vec2(0.86, 0.42) * tx * softR;
  vec2 oB = vec2(-0.42, 0.86) * tx * softR;
  if (pcssK <= 0.005) {
    float dzA = clamp(dot(oA, rpSlope), -maxTapDz, maxTapDz);
    float dzB = clamp(dot(oB, rpSlope), -maxTapDz, maxTapDz);
    float litSoft = 0.25 * (
      shBilinSlope(smap, clamp(sc.xy + oA, tx, hi), mapSize, zr + dzA, dzTx) +
      shBilinSlope(smap, clamp(sc.xy - oA, tx, hi), mapSize, zr - dzA, dzTx) +
      shBilinSlope(smap, clamp(sc.xy + oB, tx, hi), mapSize, zr + dzB, dzTx) +
      shBilinSlope(smap, clamp(sc.xy - oB, tx, hi), mapSize, zr - dzB, dzTx)
    );
    return mix(1.0, litSoft, shInt);
  }
  float phi = 0.39;
  float lightSz = mix(1.0 + (1.0 - smoothstep(0.10, 0.52, uSunDir.y)) * 0.55, 1.25, uMoonK) * (1.0 + uOvercast * 1.15);
  float penK = 1.05 + uOvercast * 0.80;
  vec2 sr = tx * clamp(baseRad * 2.25 * lightSz, 2.0, 6.2);
  float bSum = 0.0, bCnt = 0.0;
  /* 6-tap Vogel blocker search yields buttery smooth contact-to-penumbra transition without discrete ring steps */
  for (int b = 0; b < 6; b++) {
    vec2 boff = vogelPt(b, 6, phi) * sr;
    vec2 buv = clamp(sc.xy + boff, vec2(0.001), vec2(0.999));
    float zb = zr + clamp(dot(boff, rpSlope), -maxTapDz * 2.0, maxTapDz * 2.0);
    float db = cityUnpack(textureLod(smap, buv, 0.0));
    if (uRevZ > 0.5 ? (db > zb) : (db < zb)) { bSum += db; bCnt += 1.0; }
  }
  if (bCnt > 0.5) {
    float dzM = max(uRevZ > 0.5 ? ((bSum / bCnt) - zr) : (zr - (bSum / bCnt)), 0.0) * max(uShadowDepthSpan, 400.0);
    /* Razor-crisp contact shadow near base (dzM < 1.5m -> penPcss ~0.76), silky penumbra on tall tower shadows! */
    float penPcss = clamp(0.76 + pow(dzM * 0.056 * lightSz, 0.84), 0.76, 3.15);
    float hitConf = smoothstep(0.0, 2.5, bCnt);
    penK = mix(penK, penPcss, pcssK * hitConf);
  }
  float rEff = mix(softR, clamp(baseRad * penK, 0.92, 3.45) * 0.62, pcssK);
  vec2 dA = vec2(0.86, 0.42) * tx * rEff;
  vec2 dB = vec2(-0.42, 0.86) * tx * rEff;
  float dzA2 = clamp(dot(dA, rpSlope), -maxTapDz * 1.4, maxTapDz * 1.4);
  float dzB2 = clamp(dot(dB, rpSlope), -maxTapDz * 1.4, maxTapDz * 1.4);
  /* C1-continuous center-weight ramp (0 -> 0.24 over pcssK) eliminates the 4-tap -> 5-tap sharpness step at uPpm = 1.65! */
  float cW = 0.24 * pcssK;
  float rW = (1.0 - cW) * 0.25;
  float litClose = cW * shBilinSlope(smap, clamp(sc.xy, tx, hi), mapSize, zr, dzTx) + rW * (
    shBilinSlope(smap, clamp(sc.xy + dA, tx, hi), mapSize, zr + dzA2, dzTx) +
    shBilinSlope(smap, clamp(sc.xy - dA, tx, hi), mapSize, zr - dzA2, dzTx) +
    shBilinSlope(smap, clamp(sc.xy + dB, tx, hi), mapSize, zr + dzB2, dzTx) +
    shBilinSlope(smap, clamp(sc.xy - dB, tx, hi), mapSize, zr - dzB2, dzTx)
  );
  return mix(1.0, litClose, shInt);
}
/* sorot arsitektural: tiga lampu sorot di tanah dengan arah & kekuatan berbeda (sisi monumen dapat nilai berbeda, bentuk terbaca),
   meredup ke atas, bidang atas hanya kena lampu pelataran. Pengganti emissive rata yang membuat Monas jadi gumpalan krem */
/* PENCAHAYAAN ARSITEKTURAL malam (dulu: emissive 3 arah rata → seluruh muka putih menyala seragam). Model: lampu sorot di tanah menyapu dinding ke atas
   — hanya bidang tegak, kolam cahaya tiap 4,2 m (Istana) / 6 m (Istiqlal) sepanjang dinding, padam eksponensial menurut tinggi (H 9 / 22 m),
   atap & bidang datar hampir gelap, sehingga ada hirarki: kaki & kolom terang, atap gelap, siluet terbaca. Warna: Istana warm-white ±3000 K,
   Istiqlal cool-white ±4500 K (radius 110–160 m dari pusat kubah). Intensitas = albedo × fluks, bukan konstanta → batu tetap batu, bukan lampu */
/* Strict spatial mask for Jakarta's genuine floodlit architectural monuments (Monas, Istana, Istiqlal, Katedral, Lapangan Banteng, Bundaran HI, Patung Kuda/BI).
   Prevents non-monument towers, apartments, and podiums from glowing flat unshadowed white at night! */
float isMonumentFloodZone(vec2 xz){
  float m = 0.0;
  m = max(m, 1.0 - smoothstep(95.0, 145.0, length(xz - vec2(-39.0, -908.0))));     // Monas (Obelisk, Cawan & Pelataran)
  m = max(m, 1.0 - smoothstep(140.0, 195.0, length(xz - vec2(-370.0, -1565.0))));  // Istana Merdeka & Negara
  m = max(m, 1.0 - smoothstep(62.0, 96.0, length(xz - vec2(-117.0, -1465.0))));    // Mahkamah Agung RI
  m = max(m, 1.0 - smoothstep(56.0, 92.0, length(xz - vec2(32.0, -1465.0))));      // Kementerian Dalam Negeri RI
  m = max(m, 1.0 - smoothstep(68.0, 108.0, length(xz - vec2(-635.0, -830.0))));    // Museum Nasional Indonesia
  m = max(m, 1.0 - smoothstep(64.0, 102.0, length(xz - vec2(-638.0, -695.0))));    // Kementerian Pertahanan & Kemenko Polkam
  m = max(m, 1.0 - smoothstep(72.0, 115.0, length(xz - vec2(-608.0, -1055.0))));   // Komdigi, Kemenhub, Mahkamah Konstitusi & Kemenko PMK
  m = max(m, 1.0 - smoothstep(98.0, 148.0, length(xz - vec2(-20.0, -285.0))));     // Balai Kota DKI, Perpusnas, Lemhannas & Istana Wapres
  m = max(m, 1.0 - smoothstep(88.0, 138.0, length(xz - vec2(410.0, -775.0))));     // Stasiun Gambir & Gereja GPIB Immanuel
  m = max(m, 1.0 - smoothstep(135.0, 185.0, length(xz - uIsqC)));                  // Masjid Istiqlal
  m = max(m, 1.0 - smoothstep(68.0, 105.0, length(xz - vec2(675.0, -1475.0))));    // Gereja Katedral
  m = max(m, 1.0 - smoothstep(115.0, 155.0, length(xz - vec2(817.0, -1440.0))));   // Lapangan Banteng / A.A. Maramis
  m = max(m, 1.0 - smoothstep(26.0, 44.0, length(xz - vec2(-498.0, 1105.0))));     // Monumen Selamat Datang HI (strict pedestal & ring only!)
  m = max(m, 1.0 - smoothstep(82.0, 128.0, length(xz - vec2(-515.0, -495.0))));    // Patung Kuda / Bank Indonesia / Indosat / Sapta Pesona
  m = max(m, 1.0 - smoothstep(88.0, 138.0, length(xz - vec2(-3015.0, 2952.0))));   // Gedung Nusantara DPR/MPR RI & Grand Ceremonial Staircase
  m = max(m, 1.0 - smoothstep(32.0, 56.0, length(xz - vec2(-2706.0, 2785.0))));    // Gerbang Utama DPR/MPR RI (Jl. Gatot Subroto)
  m = max(m, 1.0 - smoothstep(24.0, 44.0, length(xz - vec2(-3391.0, 2955.0))));    // Gerbang Pancasila DPR/MPR RI (Jl. Gelora)
  m = max(m, 1.0 - smoothstep(28.0, 50.0, length(xz - vec2(-3301.0, 2825.0))));    // Masjid Baiturrahman Kompleks DPR/MPR RI
  m = max(m, 1.0 - smoothstep(46.0, 82.0, length(xz - vec2(-2545.0, 3145.0))));    // Senayan Park (SPARK) Skywalk & Pulau Satu Dome
  m = max(m, 1.0 - smoothstep(138.0, 178.0, length(xz - vec2(-2755.0, 3836.0))));  // Stadion Utama Gelora Bung Karno
  m = max(m, 1.0 - smoothstep(22.0, 36.0, length(xz - vec2(-3103.5, 5046.0))));    // Patung Pemuda Bundaran Senayan
  m = max(m, 1.0 - smoothstep(42.0, 68.0, length(xz - vec2(-3221.0, 6235.0))));    // Cakram CSW ASEAN
  m = max(m, 1.0 - smoothstep(48.0, 76.0, length(xz - vec2(-3281.0, 6343.0))));    // Kejaksaan Agung RI
  m = max(m, 1.0 - smoothstep(44.0, 70.0, length(xz - vec2(-3112.0, 5683.0))));    // Masjid Agung Al-Azhar
  return m;
}
/* Deterministic 24-hour staggered PJU streetlight feeder-circuit state (100% scrub-safe forwards & backwards!).
   roadTier: 0.0 = Tol/Protokol LED, 0.5 = Arterial/Collector, 1.0 = Kampung/Alley. Returns vec2(intensity01, warmUp01). */
vec2 pjuCircuitState(vec2 xz, float hr, float roadTier){
  float hh = hr < 12.0 ? hr + 24.0 : hr;
  /* Smooth spatial feeder variation (zero 24m/135m hard slice across light pools!) + staggered storm auto-ignition */
  float ch = vnoise(xz * (1.0 / 135.0));
  float baseOn = roadTier < 0.5 ? mix(17.58, 17.74, roadTier * 2.0) : mix(17.74, 17.88, (roadTier - 0.5) * 2.0);
  float tOn = baseOn + ch * 0.24;
  float tOff = mix(29.88, 29.55, clamp(roadTier, 0.0, 1.0)) - ch * 0.20;
  float duskOn = smoothstep(tOn, tOn + 0.065, hh) * (1.0 - smoothstep(tOff, tOff + 0.075, hh));
  float stormSig = max(uStormDark, smoothstep(0.62, 0.92, uOvercast) * 0.78);
  float stormOn = smoothstep(0.16 + ch * 0.34, 0.38 + ch * 0.34, stormSig) * 0.92;
  float onK = max(duskOn, stormOn);
  float warmK = max(smoothstep(tOn, tOn + 0.14, hh), smoothstep(0.24 + ch * 0.30, 0.52 + ch * 0.30, stormSig));
#ifdef JAKSIM_CRATER_CUT
  /* A meteor blackout trips the feeders: no lamp pools inside the dead grid. */
  onK *= craterPower(vec3(xz.x, 0.0, xz.y));
#endif
  return vec2(onK, warmK);
}
/* Analytical screen-space curvature micro-bevel highlight (restrained close-up only -> zero bright corner outlines!) */
float archBevelMask(vec3 N, float zoomK){
  vec3 dNx = dFdx(N), dNy = dFdy(N);
  float curv = clamp(length(dNx) + length(dNy), 0.0, 1.5);
  return smoothstep(0.14, 0.52, curv) * smoothstep(1.45, 2.65, zoomK) * (1.0 - smoothstep(0.95, 1.45, curv) * 0.55);
}
/* Unified 3D Interior Mapping v2 + Occupancy-Coupled Illumination + Animated Behind-Glass Meso Silhouettes.
   kind: 0 = CBD Office, 1 = Hotel/Apartment, 2 = Retail Podium/Ruko, 3 = Kampung/Residential
   bldgOcc: R = live occupancy (0..1), G = active floor profile, B = ground/lobby activity, A = open/intact (0 = blackout/evacuated) */
vec3 evalInteriorV2Occ(vec3 rayT, vec2 cellUv, vec2 gridDx, vec2 gridDy, vec2 cellSz, vec2 roomId, float seed, float bldH, float kind, float hr, float nightK, float lodK, vec4 bldgOcc, out float litOut){
  float hh = hr < 12.0 ? hr + 24.0 : hr;
  float rH1 = hash12(roomId * 3.17 + seed * 7.13);
  float rH2 = hash12(roomId * 7.31 + seed * 1.91);
  float flH = hash11(roomId.y * 5.23 + seed * 11.7);
  float bSeed = hash11(seed * 4.41);
  float occLive = clamp(bldgOcc.r, 0.0, 1.0);
  float flLive = clamp(bldgOcc.g, 0.0, 1.0);
  float grLive = clamp(bldgOcc.b, 0.0, 1.0);
  float aliveOpen = clamp(bldgOcc.a, 0.0, 1.0);
  /* Typology-aware staged room & floor ignition / shutdown curves modulated by live occupancy! */
  float lit = 0.0;
  vec3 lampC = vec3(1.0, 0.78, 0.48);
  if (kind > 1.5 && kind < 2.5) {
    /* Retail Podium / Mall / Ruko / QSR: early dusk ignition, 24h venues & busy storefronts stay warmly lit! */
    float tOn = 17.15 + rH2 * 0.50;
    float is24 = step(mix(0.85, 0.35, smoothstep(0.65, 0.95, grLive)), rH1);
    float tOff = mix(21.65 + rH1 * 1.25, 29.85, is24);
    float isOpen = step(mix(0.55, 0.06, grLive), rH1);
    lit = isOpen * smoothstep(tOn, tOn + 0.07, hh) * (1.0 - smoothstep(tOff, tOff + 0.08, hh)) * (2.5 + 1.05 * grLive);
    lampC = rH2 < 0.45 ? vec3(0.90, 0.96, 1.02) : rH2 < 0.78 ? vec3(1.0, 0.84, 0.56) : vec3(1.0, 0.92, 0.72);
  } else if (kind < 0.5) {
    /* CBD Office Tower: occupancy-driven floor clusters, overtime desks, dark when empty/CFD/evacuated! */
    float floorOn = 17.68 + flH * 0.52 + rH2 * 0.24;
    float isOT = step(mix(0.92, 0.72, occLive), rH1);
    float floorOff = mix(20.50 + flH * 2.85 + rH2 * 0.45, 29.65, isOT);
    float occTh = mix(0.76, 0.14, clamp(occLive * 0.7 + flLive * 0.3, 0.0, 1.0));
    float occ = step(occTh + 0.14 * bSeed, mix(flH, rH1, 0.55));
    lit = occ * smoothstep(floorOn, floorOn + 0.06, hh) * (1.0 - smoothstep(floorOff, floorOff + 0.09, hh)) * (2.15 + 0.85 * rH2);
    lampC = rH2 < 0.62 ? vec3(0.86, 0.94, 1.02) : rH2 < 0.88 ? vec3(1.0, 0.88, 0.66) : vec3(1.0, 0.76, 0.44);
  } else if (kind < 1.5) {
    /* Apartment / Hotel: warm room-by-room ignition + Sahur/Subuh wake-up coupled to occLive! */
    float tOn = 17.78 + rH2 * 1.32;
    float tOff = 22.15 + rH1 * 3.40;
    float eve = smoothstep(tOn, tOn + 0.07, hh) * (1.0 - smoothstep(tOff, tOff + 0.09, hh));
    float subuh = step(mix(0.84, 0.36, occLive), rH1) * smoothstep(27.0 + rH2 * 0.85, 27.15 + rH2 * 0.85, hh) * (1.0 - smoothstep(29.75, 29.95, hh));
    float occ = step(mix(0.72, 0.22, occLive) + 0.14 * bSeed, rH1);
    lit = occ * max(eve, subuh * 0.82) * (2.05 + 0.60 * rH2);
    float isTv = step(0.89, hash12(roomId * 4.7 + seed * 2.1));
    lampC = rH2 < 0.58 ? vec3(1.0, 0.74, 0.40) : rH2 < 0.86 ? vec3(1.0, 0.86, 0.62) : vec3(0.88, 0.94, 1.0);
    if (isTv > 0.5) {
      float fl = mix(0.72, 0.58 + 0.24 * sin(uTime * 3.1 + seed * 13.0) * sin(uTime * 1.3 + roomId.x), 1.0 - lodK);
      lampC = vec3(0.46, 0.70, 1.05) * fl;
    }
  } else {
    /* Kampung / Low-rise Residential: warm evening wave + Subuh/Sahur wake-up! */
    float tOn = 17.82 + rH2 * 0.72;
    float tOff = 22.10 + rH1 * 1.85;
    float eve = smoothstep(tOn, tOn + 0.06, hh) * (1.0 - smoothstep(tOff, tOff + 0.08, hh));
    float subuh = step(mix(0.72, 0.28, occLive), rH1) * smoothstep(27.0 + rH2 * 0.75, 27.15 + rH2 * 0.75, hh) * (1.0 - smoothstep(29.55, 29.80, hh));
    float occ = step(mix(0.62, 0.16, occLive), rH1);
    lit = occ * max(eve, subuh * 0.88) * 2.45;
    lampC = rH2 < 0.72 ? vec3(1.0, 0.72, 0.36) : vec3(0.92, 0.96, 1.0);
  }
  /* Dawn cutoff safety + staggered daytime storm-darkness + daytime busy interior warmth */
  float stormWin = smoothstep(0.10 + bSeed * 0.36 + flH * 0.16, 0.30 + bSeed * 0.36 + flH * 0.16, uStormDark);
  float stormOcc = kind < 0.5 ? step(mix(0.68, 0.14, occLive), mix(flH, rH1, 0.5))
                 : kind > 1.5 && kind < 2.5 ? step(mix(0.50, 0.08, grLive), rH1)
                 : step(mix(0.64, 0.20, occLive), rH1);
  float _stormWinLit = stormOcc * stormWin * (kind < 0.5 ? 2.15 : (kind > 1.5 && kind < 2.5 ? 2.65 : 1.85));
  float duskEnv = max(nightK, smoothstep(17.05, 17.90, hh) * (1.0 - smoothstep(29.70, 30.15, hh)));
  float dayBiz = (1.0 - duskEnv) * smoothstep(0.42, 0.88, kind > 1.5 && kind < 2.5 ? grLive : occLive) * step(0.32, rH1) * (kind > 1.5 && kind < 2.5 ? 0.58 : 0.26);
  lit = max(max(lit * duskEnv, _stormWinLit), dayBiz) * aliveOpen;
  litOut = clamp(lit * 0.42, 0.0, 1.0);

  /* True 3D Ray-Box Parallax Interior Projection into 4x4 uInteriorAtlas */
  vec3 roomRgb = vec3(0.22, 0.24, 0.27);
  if (lodK < 0.98) {
    vec3 p = vec3(clamp(cellUv * cellSz, vec2(0.001), cellSz - vec2(0.001)), 0.06);
    float rx = abs(rayT.x) < 1e-4 ? 1e-4 : rayT.x;
    float ry = abs(rayT.y) < 1e-4 ? -1e-4 : rayT.y;
    float rz = max(rayT.z, 0.08);
    float tx = ((rx > 0.0 ? cellSz.x : 0.0) - p.x) / rx;
    float ty = ((ry > 0.0 ? cellSz.y : 0.0) - p.y) / ry;
    float tz = 3.85 / rz;
    float tm = clamp(min(min(tx, ty), tz), 0.0, 42.0);
    vec3 h = p + vec3(rx, ry, rz) * tm;
    float rowIdx = kind < 0.5 ? 0.0 : (kind < 1.5 ? (rH1 < 0.5 ? 1.0 : 2.0) : (kind < 2.5 ? 3.0 : 2.0));
    float colIdx = floor(fract(rH1 * 7.13 + rH2 * 3.7) * 4.0);
    vec2 subUv = vec2(0.5);
    float faceShade = 1.0;
    if (tm == tz) {
      subUv = clamp(h.xy / cellSz, vec2(0.02), vec2(0.98));
      faceShade = 1.0;
    } else if (tm == tx) {
      subUv = vec2(clamp(h.z / 3.85, 0.04, 0.96), clamp(h.y / cellSz.y, 0.02, 0.98));
      faceShade = 0.68;
    } else {
      subUv = vec2(clamp(h.x / cellSz.x, 0.02, 0.98), clamp(h.z / 3.85, 0.04, 0.96));
      faceShade = ry > 0.0 ? 1.24 : 0.44;
    }
    vec2 atlUv = (vec2(colIdx, 3.0 - rowIdx) + clamp(subUv, vec2(0.03), vec2(0.97))) * 0.25;
    #ifdef MOBILE_SHADER
      float _wallG = mix(0.68, 0.94, clamp(subUv.y, 0.0, 1.0));
      vec3 _baseRoom = kind < 0.5 ? vec3(0.78, 0.84, 0.90) : (kind < 2.5 ? vec3(0.86, 0.80, 0.71) : vec3(0.82, 0.76, 0.68));
      roomRgb = _baseRoom * _wallG * faceShade * exp(-tm * 0.075);
    #else
      roomRgb = textureGrad(uInteriorAtlas, atlUv, gridDx * 0.25, gridDy * 0.25).rgb * faceShade * exp(-tm * 0.075);
    #endif
    /* Animated Behind-Glass Meso Occupant Silhouettes (office desk workers, walking figures, cafe patrons):
       projected on an inner mid-room plane at depth ~1.45 m, driven by live occLive & uTime (0 extra draw calls!) */
    float silChance = kind > 1.5 && kind < 2.5 ? mix(0.10, 0.82, grLive) : mix(0.06, 0.74, occLive);
    float hasSil = step(1.0 - silChance, hash12(roomId * 5.13 + seed * 3.7)) * (1.0 - smoothstep(0.45, 0.82, lodK)) * aliveOpen;
    if (hasSil > 0.5 && tm >= 1.15) {
      vec3 hp = p + vec3(rx, ry, rz) * min(tm, 1.55 / rz);
      vec2 sUv = hp.xy / cellSz;
      float walkMode = step(0.55, rH2);
      float sway = walkMode > 0.5
        ? sin(uTime * (0.28 + 0.34 * rH1) + roomId.x * 3.7 + seed) * 0.22
        : sin(uTime * (0.65 + 0.50 * rH2) + roomId.y * 5.1) * 0.035;
      float px0 = clamp(0.24 + 0.52 * rH1 + sway, 0.14, 0.86);
      float pyBase = walkMode > 0.5 ? 0.08 : 0.18; // standing vs seated at office desk / cafe table
      float headY = pyBase + (walkMode > 0.5 ? 0.46 : 0.34);
      vec2 dHead = vec2((sUv.x - px0) * cellSz.x, (sUv.y - headY) * cellSz.y);
      float mHead = 1.0 - smoothstep(0.11, 0.17, length(dHead));
      vec2 dTorso = vec2((sUv.x - px0) * cellSz.x / 0.23, (sUv.y - (headY - 0.34 / max(cellSz.y, 1.5))) * cellSz.y / 0.32);
      float mTorso = (1.0 - smoothstep(0.82, 1.12, length(dTorso))) * step(pyBase - 0.04, sUv.y);
      float silMask = clamp(max(mHead, mTorso), 0.0, 1.0) * (1.0 - smoothstep(0.45, 0.82, lodK));
      roomRgb *= mix(1.0, 0.26, silMask);
    }
    /* Sheer venetian blinds / upper curtain partial cover */
    float curH = 0.14 + 0.58 * hash12(roomId * 5.7 + seed);
    float curtain = kind > 1.5 && kind < 2.5 ? 0.0 : smoothstep(1.0 - curH - 0.04, 1.0 - curH + 0.04, cellUv.y) * step(0.42, hash12(roomId * 9.1 + seed));
    roomRgb = mix(roomRgb, vec3(0.58, 0.56, 0.52) * (0.55 + 0.35 * litOut), curtain * 0.72);
  }
  /* Monsoon storm daytime office/retail ignition + realistic overcast-dimmed daytime interior */
  float stormLit = smoothstep(0.60, 0.92, uOvercast) * (kind < 0.5 ? 0.55 : (kind > 1.5 && kind < 2.5 ? 0.65 : 0.28)) * (0.35 + 0.65 * step(0.48, rH2)) * aliveOpen;
  litOut = max(litOut, stormLit);
  vec3 dayInterior = roomRgb * mix(0.24, 0.44, step(0.5, kind > 1.5 && kind < 2.5 ? 1.0 : 0.0)) * (1.0 - uOvercast * 0.45);
  vec3 nightInterior = roomRgb * lampC * max(lit, stormLit * 0.85);
  return mix(dayInterior, nightInterior, clamp(litOut * 1.15, 0.0, 1.0));
}
vec3 evalInteriorV2(vec3 rayT, vec2 cellUv, vec2 gridDx, vec2 gridDy, vec2 cellSz, vec2 roomId, float seed, float bldH, float kind, float hr, float nightK, float lodK, out float litOut){
  return evalInteriorV2Occ(rayT, cellUv, gridDx, gridDy, cellSz, roomId, seed, bldH, kind, hr, nightK, lodK, vec4(0.55, 1.0, 0.68, 1.0), litOut);
}
vec3 floodLight(vec3 N, vec3 wp, vec3 alb){
  if (max(uNight, uStormDark) < 0.01) return vec3(0.0);
  float mon = isMonumentFloodZone(wp.xz);
  if (mon < 0.005) return vec3(0.0);
  float isq = 1.0 - smoothstep(110.0, 160.0, length(wp.xz - uIsqC));
  float monasCore = 1.0 - smoothstep(28.0, 58.0, length(wp.xz - vec2(-39.0, -908.0)));
  vec3 cw = mix(vec3(1.04, 0.82, 0.56), vec3(0.86, 0.93, 1.0), isq);
  cw = mix(cw, vec3(1.08, 0.88, 0.62), monasCore);
  float side = 1.0 - smoothstep(0.35, 0.78, abs(N.y));
  vec2 t = normalize(vec2(-N.z, N.x) + vec2(1e-4)); float u = dot(wp.xz, t);
  float pool = 0.34 + 0.66 * pow(0.5 + 0.5 * cos(u * 6.2831 / mix(4.2, 6.0, isq)), 2.2);
  float baseUp = exp(-max(wp.y - 0.4, 0.0) / mix(12.5, 22.0, isq));
  float shaftUp = monasCore * smoothstep(15.0, 22.0, wp.y) * exp(-max(wp.y - 17.5, 0.0) / 62.0) * 1.15;
  float up = max(baseUp, shaftUp);
  return alb * cw * mon * (side * (0.06 + 0.96 * up * pool) + smoothstep(0.6, 1.0, N.y) * (0.03 + 0.14 * monasCore)); }
vec3 bumpN(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir){ // perturbNormalArb (Mikkelsen) tanpa tangent
  // turunan layar bisa nol (dinding sejajar arah pandang ortho, quad 2x2 degenerate) → normalize(0) = NaN → bloom menyebarkannya jadi layar hitam. Jaga semua pembagian.
  vec3 sx = dFdx(surf_pos), sy = dFdy(surf_pos); sx *= inversesqrt(max(dot(sx, sx), 1e-14)); sy *= inversesqrt(max(dot(sy, sy), 1e-14));
  vec3 r1 = cross(sy, surf_norm), r2 = cross(surf_norm, sx);
  float det = dot(sx, r1) * faceDir; vec3 grad = sign(det) * (dHdxy.x * r1 + dHdxy.y * r2); vec3 n = abs(det) * surf_norm - grad;
  return dot(n, n) > 1e-10 ? normalize(n) : surf_norm; }
`;
const GLSL_VERT_SLIM = `
#define JAKSIM_CREATOR_0XNIHILIST 1
#define HAS_HEIGHT_SH 1
${CFG.mobileShader ? '#define MOBILE_SHADER 1' : ''}
uniform float uTime; uniform float uNight; uniform float uWet; uniform float uRevZ;
uniform vec4 uMapXf; uniform vec3 uCamBack; uniform vec2 uCamXZ; uniform float uCullR;
uniform float uZoom; uniform float uPpm; uniform float uCel; uniform float uCelT;
uniform float uHour; uniform float uFrameJ; uniform float uOvercast; uniform float uRainOn;
uniform sampler2D uTileBuildTex; uniform float uBuildAnimOn;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uWind;
vec2 mapUV(vec3 wp){ return (wp.xz - uMapXf.xy) / uMapXf.zw; }
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
`;
const GLSL_FRAG_INTERIOR_IDX = GLSL_FRAG.indexOf('/* Unified 3D Interior Mapping v2');
const GLSL_FRAG_FLOOD_IDX = GLSL_FRAG.indexOf('vec3 floodLight(');
const GLSL_FRAG_BUMP_IDX = GLSL_FRAG.indexOf('vec3 bumpN(');
const GLSL_FRAG_HEAD = GLSL_FRAG.slice(0, GLSL_FRAG_INTERIOR_IDX);
const GLSL_FRAG_INTERIOR = GLSL_FRAG.slice(GLSL_FRAG_INTERIOR_IDX, GLSL_FRAG_FLOOD_IDX);
const GLSL_FRAG_FLOOD = GLSL_FRAG.slice(GLSL_FRAG_FLOOD_IDX, GLSL_FRAG_BUMP_IDX);
const GLSL_FRAG_BUMP = GLSL_FRAG.slice(GLSL_FRAG_BUMP_IDX);
const GLSL_COMMON_WIND_IDX = GLSL_COMMON.indexOf('/* Medan angin spasial terintegrasi');
const GLSL_COMMON_MAPUV_IDX = GLSL_COMMON.indexOf('vec2 mapUV(');
const GLSL_COMMON_NOWIND = GLSL_COMMON.slice(0, GLSL_COMMON_WIND_IDX) + GLSL_COMMON.slice(GLSL_COMMON_MAPUV_IDX);
const GLSL_COMMON_WIND = GLSL_COMMON.slice(GLSL_COMMON_WIND_IDX, GLSL_COMMON_MAPUV_IDX);
const gustAt = (x, z, t) => {
  const w = U.uWind.value, l = Math.hypot(w.x, w.y) || 1, dx = w.x / l, dz = w.y / l;
  const adv = U.uWindAdv.value, meta = U.uWindMeta.value;
  const lag = (t ?? U.uTime.value) - U.uTime.value;
  const spd = Math.max(meta.x, 1.5);
  const q1x = x - (adv.x + dx * spd * lag), q1z = z - (adv.y + dz * spd * lag);
  const q2x = x - (adv.z + dx * spd * 1.35 * lag), q2z = z - (adv.w + dz * spd * 1.35 * lag);
  const s1 = 0.5 + 0.5 * Math.sin(q1x * 0.0115 + 0.65 * Math.sin(q1z * 0.0073 + 1.4));
  const s2 = 0.5 + 0.5 * Math.sin(q1z * 0.0097 + 0.60 * Math.sin(q1x * 0.0067 - 0.8));
  const s3 = 0.5 + 0.5 * Math.sin(q2x * 0.0195 + 1.9 + 0.5 * Math.sin(q2z * 0.014));
  const s4 = 0.5 + 0.5 * Math.sin(q2z * 0.0175 + 0.7 + 0.45 * Math.sin(q2x * 0.013));
  const raw = THREE.MathUtils.smoothstep(s1 * s2 * 0.72 + s3 * s4 * 0.38, 0.16, 0.88);
  return raw * meta.y;
};
const WF = { packed: null, i0: 0, i1: 0, mixW: 0, scale: 1.75, gw: 0, gh: 0, on: 0 }; /* sampel bilinear identik dengan textureLod(uWindArr) di GLSL */
const _wbScratch = [0, 0, 0], _waScratch = [0, 0];
const windBase = (x, z, out = _wbScratch) => { const w = U.uWind.value, l = Math.hypot(w.x, w.y) || 1, dx = w.x / l, dz = w.y / l;
  if (!WF.on || !WF.packed) { out[0] = dx; out[1] = dz; out[2] = 0; return out; }
  const fx = (x - SX0) / SW * WF.gw - 0.5, fz = (z - SZ0) / SD * WF.gh - 0.5;
  if (fx < 0 || fz < 0 || fx > WF.gw - 1 || fz > WF.gh - 1) { out[0] = dx; out[1] = dz; out[2] = 0; return out; }
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, G = WF.gw;
  const P = WF.packed, stride = G * WF.gh * 4, o0 = WF.i0 * stride, o1 = WF.i1 * stride, mw = WF.mixW, sc = WF.scale;
  const idx00 = (j * G + i) * 4, idx10 = idx00 + 4, idx01 = idx00 + G * 4, idx11 = idx01 + 4;
  const w00 = (1 - u) * (1 - v), w10 = u * (1 - v), w01 = (1 - u) * v, w11 = u * v;
  const s0x = (P[o0 + idx00] * w00 + P[o0 + idx10] * w10 + P[o0 + idx01] * w01 + P[o0 + idx11] * w11) / 255;
  const s1x = (P[o1 + idx00] * w00 + P[o1 + idx10] * w10 + P[o1 + idx01] * w01 + P[o1 + idx11] * w11) / 255;
  const s0y = (P[o0 + idx00 + 1] * w00 + P[o0 + idx10 + 1] * w10 + P[o0 + idx01 + 1] * w01 + P[o0 + idx11 + 1] * w11) / 255;
  const s1y = (P[o1 + idx00 + 1] * w00 + P[o1 + idx10 + 1] * w10 + P[o1 + idx01 + 1] * w01 + P[o1 + idx11 + 1] * w11) / 255;
  const s0t = (P[o0 + idx00 + 2] * w00 + P[o0 + idx10 + 2] * w10 + P[o0 + idx01 + 2] * w01 + P[o0 + idx11 + 2] * w11) / 255;
  const s1t = (P[o1 + idx00 + 2] * w00 + P[o1 + idx10 + 2] * w10 + P[o1 + idx01 + 2] * w01 + P[o1 + idx11 + 2] * w11) / 255;
  out[0] = ((s0x * (1 - mw) + s1x * mw) * 2 - 1) * sc;
  out[1] = ((s0y * (1 - mw) + s1y * mw) * 2 - 1) * sc;
  out[2] = s0t * (1 - mw) + s1t * mw;
  return out; };
const windAt = (x, z, t, out = _waScratch) => { const B = windBase(x, z, _wbScratch), T = B[2], g = gustAt(x, z, t) * (1 - 0.50 * T);
  const ph = U.uWindPh.value;
  let rBoost = 0, outX = 0, outZ = 0;
  if (U.uRainOn.value >= 0.005) {
    for (let i = 0; i < 8; i++) {
      const c = U.uRainCell.value[i]; if (c.w <= 0.02) continue;
      const dx = x - c.x, dz = z - c.y, dist = Math.hypot(dx, dz), rad = Math.max(c.z * 1.32, 1), d = dist / rad;
      if (d >= 1.18) continue;
      const k = (1 - THREE.MathUtils.smoothstep(d, 0.10, 1.18)) * Math.min(1.35, c.w);
      const st = THREE.MathUtils.smoothstep(c.w, 0.86, 1.22);
      rBoost = Math.max(rBoost, k * (0.85 + 1.45 * st));
      const rx = dx / Math.max(dist, 1), rz = dz / Math.max(dist, 1);
      const ring = THREE.MathUtils.smoothstep(d, 0.06, 0.42) * (1 - THREE.MathUtils.smoothstep(d, 0.54, 1.18));
      const pulse = 0.72 + 0.28 * Math.sin(d * 7.5 - ph.y * 1.15 + i * 1.9);
      const amp = ring * k * pulse * (0.55 + 1.05 * st);
      outX += (rx * (0.55 + 1.05 * st) - rz * (0.28 * st)) * amp;
      outZ += (rz * (0.55 + 1.05 * st) + rx * (0.28 * st)) * amp;
    }
  }
  const turb = Math.sin(x * 0.024 + ph.y * 0.55) * Math.sin(z * 0.021 - ph.x * 0.65);
  const ang = 0.18 * turb * (0.35 + g + rBoost * 0.45) + T * 0.65 * Math.sin(ph.y * 0.72 + x * 0.05 + z * 0.04) * Math.sin(ph.x * 0.48 + z * 0.035), ca = Math.cos(ang), sa = Math.sin(ang);
  const m = U.uWind.value.z * (0.62 + 0.10 * turb + 0.78 * g) * (1 + rBoost), oK = 0.75 + 0.35 * U.uWind.value.z;
  out[0] = (B[0] * ca - B[1] * sa) * m + outX * oK;
  out[1] = (B[0] * sa + B[1] * ca) * m + outZ * oK;
  return out; };
const WPOS_V = `
vec4 _wp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
_wp = instanceMatrix * _wp;
#endif
_wp = modelMatrix * _wp; vWPos = _wp.xyz;`;
/* [UNIFIED ORGANIC TECTONIC RISE — IDENTICAL AT INITIAL MONAS BOOT AND UNVISITED ZONE STREAMING]
   Both initial radial boot reveal (`uRise.x < 1e8`) and regional streaming (`uBuildAnimOn > 0.5`)
   share the exact same layered `easeOutCubic` cascade (`roads -> buildings -> vehicles -> trees/props`),
   subtle spatial wave ripple, and `-3.5 m` ground sink (zero squashed pancakes, zero stiff elevator slabs).
   Coherent uniform branches -> 0.000 ms GPU cost once visible cells finish revealing! */
const RISE_V = `
#ifndef DISASTER_GHOST
if (uBuildLayer > 0.5 && (uRise.x < 1.0e8 || uBuildAnimOn > 0.5)) {
  #ifdef USE_INSTANCING
    vec2 _bSampleXZ = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz;
  #else
    vec2 _bSampleXZ = _wp.xz;
  #endif
  float _bp = 1.0;
  if (uRise.x < 1.0e8) {
    _bp = clamp((uRise.x - length(_bSampleXZ - uRise.yz)) / max(uRise.w, 1.0), 0.0, 1.0);
  } else {
    vec2 _bUv = (_bSampleXZ - uMapXf.xy) / uMapXf.zw;
    _bp = (_bUv.x >= 0.0 && _bUv.x <= 1.0 && _bUv.y >= 0.0 && _bUv.y <= 1.0)
      ? textureLod(uTileBuildTex, _bUv, 0.0).r : 1.0;
  }
  if (_bp < 0.996) {
    float _waveOff = 0.055 * sin(_bSampleXZ.x * 0.014 + _bSampleXZ.y * 0.011);
    float _tRaw;
    if (uBuildLayer < 1.5) {
      _tRaw = clamp((_bp + 0.06) / 0.34, 0.0, 1.0);
    } else if (uBuildLayer < 2.5) {
      _tRaw = clamp((_bp - 0.04 + _waveOff) / 0.72, 0.0, 1.0);
    } else if (uBuildLayer < 3.5) {
      _tRaw = clamp((_bp - 0.28 + _waveOff) / 0.66, 0.0, 1.0);
    } else {
      _tRaw = clamp((_bp - 0.16 + _waveOff) / 0.52, 0.0, 1.0);
    }
    float _invT = 1.0 - _tRaw;
    float _rk = 1.0 - _invT * _invT * _invT;
    vec4 _rw = _wp;
    if (uBuildLayer < 1.5) {
      if (_rw.y > 0.0) _rw.y *= mix(0.02, 1.0, _rk);
    } else {
      /* Sink cleanly below opaque ground plane (-3.5m) while _rk=0 -> ZERO pancake smear AND ZERO stretched clip-corner triangles! */
      _rw.y = (_rw.y > 0.0 ? _rw.y * _rk : _rw.y) - (1.0 - _rk) * 3.5;
    }
    mvPosition = viewMatrix * _rw; gl_Position = projectionMatrix * mvPosition;
  }
}
#endif
`;
const _L1_BUILD_KEYS = new Set(['water4', 'turap', 'trashBoom', 'roadSkirt', 'grogolCulvert', 'siteSurf', 'ggConcSlab', 'ggPaveBlk', 'ggPedGran', 'ggLawnTrf', 'monasPlaza', 'bikeGrn', 'upStripe', 'upZebra', 'parkPave']);
const _L3_BUILD_KEYS = new Set(['street', 'streetD', 'shrubLeaf', 'shrubD', 'sig', 'fpole', 'flag', 'bar', 'pklBulb', 'parkLamp', 'parkHedge', 'parkBench', 'fenceBar', 'turapRail', 'jpl', 'jktBrandSign', 'towerSign', 'umb', 'railBufRed', 'railBufWht']);
const _L4_BUILD_KEYS = new Set(['krl', 'tjLivery', 'contLivery', 'trnDoorOpen', 'trnDoorLeaf']);
function _resolveBuildLayer(mat, key, noRise) {
  if (noRise || key === 'gnd0' || key === 'celSteam3DB' || key === 'celFount3DB') return 0;
  const gk = mat.userData?.uni?.uGndKind?.value;
  if (gk === 0 || gk === 6) return 0;
  if (gk !== undefined || key.startsWith('gnd') || key.startsWith('water') || _L1_BUILD_KEYS.has(key)) return 1;
  if (key.startsWith('tree') || key.startsWith('lamp') || _L3_BUILD_KEYS.has(key)) return 3;
  if (key.startsWith('veh') || key.startsWith('ped') || _L4_BUILD_KEYS.has(key)) return 4;
  return 2;
}
const _hasEmi = m => !!(m.emissiveMap || (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) * (m.emissiveIntensity ?? 1) > 0.01));
const _PROBE_VS = '#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>\n#include <logdepthbuf_vertex>';
const _PROBE_FS_PRE = '#include <common>\n#include <color_fragment>\n#include <normal_fragment_maps>\n#include <roughnessmap_fragment>\n#include <metalnessmap_fragment>\n#include <lights_fragment_maps>\n#include <lights_physical_fragment>\n';
const _PROBE_FS_MID = '#include <emissivemap_fragment>';
const _PROBE_FS_POST = '\n#include <aomap_fragment>\n#include <opaque_fragment>\n#include <dithering_fragment>';
const _PROBE_FS = _PROBE_FS_PRE + _PROBE_FS_MID + _PROBE_FS_POST;
let _probingRep = false, _probeRepMiss = false;
function _uniEmiFn(sh) {
  sh.fragmentShader = rep(sh.fragmentShader, '#include <common>', '#include <common>\nuniform vec3 uUniEmiCol; uniform vec4 uUniEmiCfg; uniform float uUniEmiDiff;');
  sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { float _uDark = max(uNight, uStormDark * 0.88);
      float _uEN = uUniEmiCfg.w > uUniEmiCfg.z ? smoothstep(uUniEmiCfg.z, uUniEmiCfg.w, _uDark) : _uDark;
      vec3 _uEC = uUniEmiDiff > 0.5 ? diffuseColor.rgb * uUniEmiCol : uUniEmiCol;
      totalEmissiveRadiance += _uEC * (uUniEmiCfg.x + uUniEmiCfg.y * _uEN); }`);
}
function _tryCollapseSimpleEmissive(fn) {
  const probe = { vertexShader: _PROBE_VS, fragmentShader: _PROBE_FS, uniforms: {} };
  _probingRep = true; _probeRepMiss = false;
  try { fn(probe); } catch (_) { return null; } finally { _probingRep = false; }
  if (_probeRepMiss || probe.vertexShader !== _PROBE_VS || Object.keys(probe.uniforms).length > 0) return null;
  if (probe.fragmentShader === _PROBE_FS) return { noop: true };
  const head = _PROBE_FS_PRE + _PROBE_FS_MID;
  if (!probe.fragmentShader.startsWith(head) || !probe.fragmentShader.endsWith(_PROBE_FS_POST)) return null;
  const snippet = probe.fragmentShader.slice(head.length, probe.fragmentShader.length - _PROBE_FS_POST.length);
  return parseSimpleEmissiveSnippet(snippet);
}
function patch(mat, key, fn, opt) {
  mat.userData.patchKey = key;
  const isPropTier = opt?.tier === 'prop' || key.startsWith('veh') || key.startsWith('ped') || key.startsWith('tree') || key === 'krl';
  const _uniArchFlag = !isPropTier && !!mat.isMeshStandardMaterial && !mat.userData.hasArchPBR && key !== 'bld' && key !== 'bldg' && !key.startsWith('gnd') && !key.startsWith('water') && !key.startsWith('tree') && !key.startsWith('ped') && key !== 'bird2' && key !== 'krl' && !key.startsWith('veh') && key !== 'tjLivery' && key !== 'contLivery' && key !== 'sig' && key !== 'monasFlame' && key !== 'flag';
  let _isUniEmi = false;
  if (_uniArchFlag && fn && fn !== hoverable) {
    const emiSpec = _tryCollapseSimpleEmissive(fn);
    if (emiSpec?.noop) {
      fn = null;
    } else if (emiSpec) {
      mat.userData.uni = Object.assign({}, mat.userData.uni, {
        uUniEmiCol: { value: new THREE.Vector3(emiSpec.r, emiSpec.g, emiSpec.b) },
        uUniEmiCfg: { value: new THREE.Vector4(emiSpec.base, emiSpec.gain, emiSpec.e0, emiSpec.e1) },
        uUniEmiDiff: { value: emiSpec.useDiff },
      });
      fn = _uniEmiFn;
      _isUniEmi = true;
    }
  }
  const _allowRk = !isPropTier && !!mat.isMeshStandardMaterial && !opt?.noRk
    && key !== 'bld' && key !== 'bldg' && key !== 'street' && key !== 'archC' && key !== 'archM' && key !== 'archW' && key !== 'archSW' && key !== 'archP'
    && key !== 'krl' && key !== 'flag' && key !== 'bird2' && key !== 'jktBrandSign'
    && !key.startsWith('gnd') && !key.startsWith('water') && !key.startsWith('tree') && !key.startsWith('ped') && !key.startsWith('veh');
  mat.userData._hasRkHook = _allowRk;
  /* Airborne actors (jets, helicopters, birds) must NEVER be squashed to y=0 and rocketed upward by the building reveal wave! */
  const _noRise = Boolean(opt?.noRise) || key === 'jet' || key === 'heli' || key === 'heliR' || key === 'bird2';
  const _buildLayer = _resolveBuildLayer(mat, key, _noRise);
  // Canonical buckets share one program even when their source keys differ.
  const _damage = (_uniArchFlag && (!fn || fn === hoverable || _isUniEmi))
    || ((_buildLayer === 2 || _buildLayer === 3) && !key.startsWith('tree') && !key.startsWith('shrub'));
  mat.userData.damage = _damage;
  if (_buildLayer !== 2) {
    mat.userData.uni = Object.assign({}, mat.userData.uni, { uBuildLayer: { value: _buildLayer } });
  }
  mat.onBeforeCompile = function (sh) {
    const _m = this || mat;
    Object.assign(sh.uniforms, U);
    if (_m.userData?.uni) Object.assign(sh.uniforms, _m.userData.uni);
    if (_allowRk && !sh.uniforms.uRkEnable) sh.uniforms.uRkEnable = { value: 0.0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n/*__JK_VLIB__*/\nvarying vec3 vWPos;\nuniform vec4 uRise;\nuniform float uBuildLayer;\n' + (_allowRk ? 'uniform float uRkEnable;\nattribute vec4 aRkFade;\nvarying float vRkF;\n' : '')).replace('#include <project_vertex>', '#include <project_vertex>\n' + WPOS_V + (_noRise ? '' : RISE_V));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + (isPropTier ? '#define PROP_TIER 1\n' : '') + '/*__JK_FLIB__*/\nvarying vec3 vWPos;\n' + (_allowRk ? 'uniform float uRkEnable;\nvarying float vRkF;\n' : ''));
    fn && fn(sh);
    installCraterShader(ctx, sh, { power: !_battery, water: /^water/.test(key), airborne: _noRise });
    // Shared canonical buckets (uni_*) hold plain opaque solids from many
    // keys in one program, merged by toolkit.js on that exact key: they
    // are shells to the blast. Glass and signage compile under their own key.
    if (_damage) installDamageShader(ctx, sh, _isPlainKey || _isUniEmi ? DAMAGE_ROLE.shell : damageRole(key));
    if (_allowRk) {
      if (sh.vertexShader.includes('#include <begin_vertex>')) {
        sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          vRkF = 1.0;
          #ifndef DISASTER_GHOST
          if (uRkEnable > 0.5) {
            float _rkF = smoothstep(aRkFade.w * 0.85, aRkFade.w * 1.48, uPpm);
            vRkF = _rkF;
            if (_rkF < 0.999) transformed += aRkFade.xyz * (1.0 - _rkF);
          }
          #endif`);
      }
      if (sh.vertexShader.includes('#include <logdepthbuf_vertex>')) {
        sh.vertexShader = sh.vertexShader.replace('#include <logdepthbuf_vertex>', `#ifndef DISASTER_GHOST
          if (uRkEnable > 0.5) {
            if (vRkF < 0.03) {
              gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            } else {
              vec4 _mvRk = mvPosition;
              _mvRk.xyz += (isPerspectiveMatrix(projectionMatrix) ? normalize(-_mvRk.xyz) : vec3(0.0, 0.0, 1.0)) * 0.014;
              vec4 _cRk = projectionMatrix * _mvRk;
              gl_Position.z = _cRk.z / _cRk.w * gl_Position.w;
            }
          }
          #endif
          #include <logdepthbuf_vertex>`);
      }
      if (sh.fragmentShader.includes('#include <lights_physical_fragment>')) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `if (uRkEnable > 0.5) roughnessFactor = mix(max(roughnessFactor, 0.74), roughnessFactor, vRkF);
          #include <lights_physical_fragment>`);
      }
    }
    /* Specular AA (Kaplanyan-Hill): anisotropic + isotropic normal variance filtering kills subpixel bevel/mullion crawl without dulling flat glass! */
    if (sh.fragmentShader.includes('#include <lights_physical_fragment>')) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_fragment>', `{ vec3 nAA = normalize(normal), dnx = dFdx(nAA), dny = dFdy(nAA);
        float isoVar = 0.25 * (dot(dnx, dnx) + dot(dny, dny));
        float anisoVar = max(dot(dnx, dnx), dot(dny, dny));
        float varAA = mix(isoVar, anisoVar * 0.55, 0.55), aAA = roughnessFactor * roughnessFactor;
        float farAA = (1.0 - smoothstep(0.32, 1.15, uZoom)) * 0.052 * (1.0 - metalnessFactor * 0.45);
        roughnessFactor = sqrt(sqrt(clamp(aAA * aAA + min(1.55 * varAA, 0.42) + farAA, 0.0, 1.0)));
        /* Vivid Semi-Realistic Maquette Grammar (Realism Mode): prevent chalky white blowout while keeping
           architectural colors, terracotta roofs, and tropical foliage rich & vivid across all 50+ modules! */
        if (uCel < 0.5 && metalnessFactor < 0.25) {
          vec3 aM = clamp(diffuseColor.rgb, vec3(0.02), vec3(0.95));
          float lM = dot(aM, vec3(0.2126, 0.7152, 0.0722));
          if (lM > 0.64) {
            float lComp = 0.64 + (lM - 0.64) / (1.0 + (lM - 0.64) * 1.65);
            aM *= lComp / max(lM, 1e-4);
            lM = lComp;
          }
          float mxA = max(aM.r, max(aM.g, aM.b)), mnA = min(aM.r, min(aM.g, aM.b));
          float sA = (mxA - mnA) / max(mxA, 1e-4);
          float matteW = smoothstep(0.32, 0.58, roughnessFactor);
          if (sA > 0.72 && matteW > 0.01) {
            float sTarget = 0.72 + (sA - 0.72) * 0.52;
            aM = mix(aM, mix(vec3(lM), aM, sTarget / max(sA, 1e-4)), matteW);
          } else if (uStyl > 0.01) {
            float clean = smoothstep(0.14, 0.54, sA);
            aM = mix(vec3(lM), aM, 1.0 + 0.03 * clean * uStyl);
          }
          diffuseColor.rgb = clamp(aM, vec3(0.02), vec3(0.82));
        } }
      #include <lights_physical_fragment>`);
    /* REALISM ENGINE 3.0 HEIGHT-AWARE SKY AO + LOCALIZED GI BOUNCE + UNIVERSAL WORLD/TIME-OF-DAY PBR COUPLING:
       Menjamin 100% SEMUA bangunan non-procedural (Istana, Monas, Istiqlal, Katedral, Grand Indonesia, Plaza Indonesia,
       Sarinah, Gambir, MRT, Halte, JPO, dsb.) punya inter-relasi penuh dengan PMREM langit, matahari pagi/siang/sore,
       bayangan nyata, hujan (uWet), & malam hari (uNight) — 1 bahasa fisik dengan bangunan procedural! */
    const _uniArch = !isPropTier && !!mat.isMeshStandardMaterial && !mat.userData.hasArchPBR && key !== 'bld' && key !== 'bldg' && !key.startsWith('gnd') && !key.startsWith('water') && !key.startsWith('tree') && !key.startsWith('ped') && key !== 'bird2' && key !== 'krl' && !key.startsWith('veh') && key !== 'tjLivery' && key !== 'contLivery' && key !== 'sig' && key !== 'monasFlame' && key !== 'flag';
    if (_uniArch) {
      const hasEmi = _hasEmi(mat);
      const _mainIdx = sh.fragmentShader.indexOf('void main');
      const _fBody = _mainIdx >= 0 ? sh.fragmentShader.slice(_mainIdx) : sh.fragmentShader;
      const _isPlainLMK = !!mat.isMeshStandardMaterial && key !== 'archP' && key !== 'siteSurf' && sh.vertexShader.includes('#include <beginnormal_vertex>') && sh.fragmentShader.includes('#include <color_fragment>') && !_fBody.includes('uWallPBR') && !_fBody.includes('uTilePBR') && !mat.map && !mat.transparent && !hasEmi && (mat.roughness ?? 0.5) >= 0.25 && (mat.metalness ?? 0) < 0.6;
      if (_isPlainLMK && !sh.vertexShader.includes('vUniWN')) {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vUniWN;');
        sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          vec3 _uObjN = objectNormal;
          #ifdef USE_INSTANCING
            _uObjN = mat3(instanceMatrix) * _uObjN;
          #endif
          vec3 _uWN0 = mat3(modelMatrix) * _uObjN;
          vUniWN = dot(_uWN0, _uWN0) > 1e-8 ? normalize(_uWN0) : vec3(0.0, 1.0, 0.0);`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vUniWN;');
      }
      if (sh.fragmentShader.includes('#include <color_fragment>')) {
        const triPBR = _isPlainLMK ? `
          vec3 _uWN = dot(vUniWN, vUniWN) > 1e-8 ? normalize(vUniWN) : vec3(0.0, 1.0, 0.0);
          float _uRoof = smoothstep(0.65, 0.88, abs(_uWN.y));
          float _uWallU = abs(_uWN.x) > abs(_uWN.z) ? vWPos.z : vWPos.x;
          float _uFw = max(fwidth(vWPos.x), max(fwidth(vWPos.y), fwidth(vWPos.z)));
          float _uDet = 1.0 - smoothstep(0.14, 0.48, _uFw);
          vec4 _uPbr = vec4(0.5, 0.5, 0.84, 0.5);
          float _uDrip = 0.0, _uSplash = 0.0;
          if (_uDet > 0.01) {
            vec2 _uPbrUv = _uRoof > 0.5 ? vWPos.xz * 0.28 : vec2(_uWallU, vWPos.y) * 0.28;
            _uPbr = texture2D(uWallPBR, _uPbrUv);
            if (_uRoof < 0.90) {
              float _uDn = vnoise(vec2(_uWallU * 0.42, vWPos.y * 0.08)) * 0.65 + vnoise(vec2(_uWallU * 0.85, vWPos.y * 0.17)) * 0.35;
              _uDrip = smoothstep(0.52, 0.86, _uDn) * (1.0 - _uRoof) * _uDet;
              _uSplash = (1.0 - smoothstep(0.15, 1.75, max(vWPos.y, 0.0))) * (1.0 - _uRoof) * _uDet;
            }
          }
          float _uGrnd = mix(0.80, 1.0, 1.0 - exp(-max(vWPos.y, 0.0) / 3.4));
          float _uBev = uZoom > 0.55 ? archBevelMask(_uWN, uZoom) : 0.0;
          diffuseColor.rgb *= mix(1.0, 0.88 + 0.20 * _uPbr.b, _uDet) * mix(_uGrnd, 1.0, _uRoof) * (1.0 - 0.09 * _uDrip - 0.08 * _uSplash);
          diffuseColor.rgb *= (1.0 + 0.06 * _uBev * (1.0 - uCel));` : '';
        /* Single-fetch uWeatherLUT cached per fragment -> reused across wet, rain, roughness, and overcast! */
        const wetLine = `\n          vec4 _wLut = (uRainOn >= 0.005 || uWet >= 0.005 || uOvercast >= 0.02) ? sampleWeatherLUT(vWPos.xz) : vec4(0.0);
          float _uWetCached = (uRainOn < 0.005 && uWet < 0.005 && uOvercast < 0.50) ? 0.0 : (uWeatherLUTOn > 0.5 ? _wLut.g : wetAt(vWPos.xz));` + (!_fBody.includes('uWet') && !_fBody.includes('wetAt') ? ` diffuseColor.rgb *= (1.0 - (0.18 * (1.0 - metalness)) * _uWetCached);` : '');
        sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>${triPBR}${wetLine}`);
      }
      if (_isPlainLMK && sh.fragmentShader.includes('#include <normal_fragment_maps>')) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float _uBk = 0.036 * _uDet * smoothstep(1.60, 2.80, uZoom) * (1.0 - uCel * 0.90);
            if (_uBk > 0.002) {
              float _uBH = _uPbr.r * 0.55 + _uPbr.g * 0.45;
              vec2 _udB = clamp(vec2(dFdx(_uBH), dFdy(_uBH)), vec2(-0.14), vec2(0.14));
              normal = bumpN(-vViewPosition, normal, _udB * _uBk * 12.0, faceDirection);
            } }`);
      }
      if (sh.fragmentShader.includes('#include <roughnessmap_fragment>')) {
        const pbrR = _isPlainLMK ? `\n          roughnessFactor = clamp(roughnessFactor + (_uPbr.a - 0.5) * 0.22 * _uDet + _uSplash * 0.08 - _uBev * 0.12, 0.08, 0.96);` : '';
        const wetR = !_fBody.includes('roughnessFactor = mix') ? `\n          float _uRainCached = uRainOn < 0.005 ? 0.0 : (uWeatherLUTOn > 0.5 ? _wLut.b * 2.0 : rainAt(vWPos.xz));
          roughnessFactor = mix(roughnessFactor, min(roughnessFactor, mix(0.28, 0.34, _uRainCached)), _uWetCached * 0.72);` : '';
        if (pbrR || wetR) {
          sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>${pbrR}${wetR}`);
        }
      }
      if (sh.fragmentShader.includes('#include <metalnessmap_fragment>') && !_fBody.includes('_far')) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
          { float _farU = 1.0 - smoothstep(0.36, 1.18, uZoom);
            roughnessFactor = mix(roughnessFactor, max(roughnessFactor, mix(0.24, 0.44, 1.0 - metalnessFactor)), _farU * 0.46); }`);
      }
      if (sh.fragmentShader.includes('#include <lights_fragment_maps>')) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          #if defined( RE_IndirectSpecular )
          { float _uSmooth = 1.0 - smoothstep(0.12, 0.52, roughnessFactor);
            if (_uSmooth > 0.01) {
              float _uNdv = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
              float _uFres = 0.12 + 0.88 * pow(1.0 - _uNdv, 2.8);
              float _uSkyV = mix(0.50 + 0.50 * textureLod(uHeightTex, mapUV(vWPos), 0.0).b, 1.0, smoothstep(14.0, 56.0, vWPos.y));
              float _uZoomK = mix(0.84, 1.0, smoothstep(0.32, 0.90, uZoom));
              float _uSkyOcc = mix(1.0, 0.44, clamp((uRainOn < 0.005 && uWet < 0.005 && uOvercast < 0.02) ? 0.0 : (uWeatherLUTOn > 0.5 ? max(uOvercast * 0.90, _wLut.a) : overcastAt(vWPos.xz)), 0.0, 1.0));
              radiance *= clamp(1.0 + _uSmooth * (0.42 + 1.28 * _uFres) * _uSkyV * _uZoomK * _uSkyOcc * (1.0 - uCel * 0.75), 1.0, 2.40);
            } }
          #endif`);
      }
      if (sh.fragmentShader.includes('#include <emissivemap_fragment>') && !sh.fragmentShader.includes('floodLight(') && !_fBody.includes('totalEmissiveRadiance +=') && !hasEmi && !mat.transparent) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (uNight > 0.01) {
            totalEmissiveRadiance += uNight * 0.58 * floodLight(normalize((vec4(normal, 0.0) * viewMatrix).xyz), vWPos, diffuseColor.rgb);
          }`);
      }
    }
    if (sh.fragmentShader.includes('#include <aomap_fragment>')) sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
      {
        if (uCel < 0.99) {
          vec2 _mUv = mapUV(vWPos);
          float _ao2D = vWPos.y < 16.0 ? sampleAO2D(_mUv) : 1.0;
          vec3 _albR = max(diffuseColor.rgb, vec3(0.03));
          float _albL = max(dot(_albR, vec3(0.2126, 0.7152, 0.0722)), 0.04);
          float _dL = dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)) / _albL;
          /* Contact AO khusus kaki objek 0-3.8 m (0 extra texture reads -> mobile-safe depth!).
             Base-grounding vertikal sudah ditangani SATU sumber di diffuse (_uGrnd/_asGrnd) -> tidak ada AO kaki yang dikali dobel! */
          float _aoContact = vWPos.y < 16.0 ? mix(1.0, smoothstep(0.04, 0.76, _ao2D) * 0.48 + 0.52, exp(-max(vWPos.y, 0.0) / 3.8)) : 1.0;
          float _mqH = 1.0 - exp(-max(vWPos.y, 0.0) / 5.2);
          vec3 _mbAO = _aoContact < 0.995 ? max(vec3(_aoContact), ((_aoContact * (2.0404 * _albR - 0.3324) + (-4.7951 * _albR + 0.6417)) * _aoContact + (2.7552 * _albR + 0.6903)) * _aoContact) : vec3(1.0);
          /* Diurnal Maquette Colored Shadows (strictly normalized: _mqMorn + _mqDay + _mqEve + uNight == 1.0 -> zero +45% dusk spike!) + Warm Ground Bounce */
          float _mqDayW = 1.0 - uNight;
          float _mqMorn = smoothstep(5.2, 7.2, uHour) * (1.0 - smoothstep(8.8, 10.6, uHour)) * _mqDayW;
          float _mqEve  = smoothstep(15.2, 17.0, uHour) * (1.0 - smoothstep(18.1, 19.2, uHour)) * _mqDayW;
          float _mqDay  = max(0.0, _mqDayW - _mqMorn - _mqEve);
          vec3 _mqShTint = _mqMorn * vec3(0.93, 0.98, 1.06) + _mqDay * vec3(0.92, 0.96, 1.07) + _mqEve * vec3(0.90, 0.89, 1.11) + uNight * vec3(0.86, 0.91, 1.10);
          /* Ground bounce gated to sunlit vertical walls (never lighting flat roads, roofs, or shadowed storm blocks!) */
          vec3 _mqNW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          vec3 _mqBounce = _albR * uSunCol * vec3(1.06, 0.93, 0.76) * (1.0 - abs(_mqNW.y)) * (1.0 - _mqH) * (1.0 - uNight) * (1.0 - uWet * 0.55) * (1.0 - uOvercast * 0.75) * _sunTrans * _stylSh * 0.048;
          /* Night Streetlight GI (skip gnd & tree which compute dedicated pools/uplight -> zero double bounce!) + Nocturne Rim */
          vec3 _lampB = vec3(0.0);
          float _lampDark = max(uNight, smoothstep(0.62, 0.92, uOvercast) * 0.45);
          if (_lampDark > 0.01) {
            ${(!key.startsWith('gnd') && !key.startsWith('tree')) ? `if (vWPos.y < 46.0) {
              _lampB = _albR * vec3(1.08, 0.82, 0.54) * texture2D(uLampTex, _mUv).r * exp(-max(vWPos.y, 0.0) / 15.0) * _lampDark * 0.36;
            }` : ''}
            if (vWPos.y > 4.0 && uNight > 0.01) {
              float _nV = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
              float _n1 = 1.0 - _nV;
              _lampB += vec3(0.044, 0.068, 0.124) * (_n1 * _n1 * _n1) * smoothstep(4.0, 34.0, vWPos.y) * uNight;
            }
          }
          float _rW = 1.0 - uCel;
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, reflectedLight.indirectDiffuse * _mbAO * _mqShTint + _mqBounce + _lampB, _rW);
          reflectedLight.indirectSpecular *= mix(1.0, mix(1.0, _aoContact, 0.38), _rW);
          ${_uniArch ? `/* Unified material-aware Sun/Moon specular sheen & strict shadow-gated (_stylSh) glint on marble, metal, glass & wet landmarks! */
          { float _uLit = smoothstep(0.02, 0.20, _dL) * _stylSh * _sunTrans;
            float _uSmooth2 = 1.0 - smoothstep(0.12, 0.52, roughnessFactor);
            if (_uLit > 0.01 || _uSmooth2 > 0.05) {
              vec3 _uV = normalize(vViewPosition), _uN = normalize(normal);
              float _uNdv2 = clamp(dot(_uN, _uV), 0.0, 1.0);
              float _u1v = 1.0 - _uNdv2, _uRim = _u1v * _u1v * _u1v;
              float _uZoomS = smoothstep(0.35, 1.15, uZoom);
              float _uWetSp = _uWetCached;
              if (_uLit > 0.01) {
                vec3 _uLv = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
                float _uSunF = smoothstep(0.04, 0.50, dot(_uN, _uLv));
                vec3 _uH = normalize(_uV + _uLv);
                float _uNdh = max(dot(_uN, _uH), 0.0);
                vec3 _udNx = dFdx(_uN), _udNy = dFdy(_uN);
                float _uSpecVar = clamp(dot(_udNx, _udNx) + dot(_udNy, _udNy), 0.0, 0.5);
                float _uVarDamp = 1.0 / (1.0 + _uSpecVar * 6.0);
                float _uSp = 0.0;
                if (_uSmooth2 > 0.01) {
                  float _uExp68 = 76.0 / (1.0 + 140.0 * _uSpecVar);
                  float _uExp14 = 16.0 / (1.0 + 28.0 * _uSpecVar);
                  _uSp = (pow(_uNdh, _uExp68) * ((_uExp68 + 2.0) * 0.022) * (0.36 + 0.64 * _uZoomS) + pow(_uNdh, _uExp14) * ((_uExp14 + 2.0) * 0.026) * (0.62 + 0.38 * _uZoomS)) * (_uSmooth2 + _uWetSp * 0.32);
                }
                float _n2 = _uNdh * _uNdh, _n4 = _n2 * _n2, _uNdh9 = _n4 * _n4 * _uNdh;
                float _uMatte = smoothstep(0.32, 0.72, roughnessFactor);
                float _uStoneSheen = _uNdh9 * (0.09 + 0.14 * _uRim) * _uMatte * (0.64 + 0.36 * _uZoomS) * (1.0 - uMoonK * 0.58) * _uVarDamp;
                vec3 _uGlintC = mix(uSunCol * 1.92, uSunCol * 1.38 + uSkyHorCol * 0.18, uMoonK);
                reflectedLight.directSpecular += _uGlintC * (_uSp + _uStoneSheen * _uSunF + _uRim * _uSunF * (0.22 + 0.36 * _uSmooth2 + 0.24 * _uWetSp) * (0.60 + 0.40 * _uZoomS) * _uVarDamp) * _uLit * _rW;
              }
              if (_uSmooth2 > 0.05) {
                float _uOvLoc = uWeatherLUTOn > 0.5 ? max(_wLut.a, uOvercast * 0.90) : overcastAt(vWPos.xz);
                vec3 _uSkyT = mix(uSkyHorCol, uSkyZenCol, 0.42) * mix(1.0, 0.44, clamp(_uOvLoc, 0.0, 1.0)) * (1.0 - _uOvLoc * 0.42);
                reflectedLight.indirectSpecular += _uSkyT * _uRim * (_uSmooth2 + _uWetSp * 0.25) * (0.14 + 0.14 * _uWetSp) * (0.64 + 0.36 * _uZoomS) * _rW;
              }
            } }` : ''}
        }
      }`);
    if (sh.fragmentShader.includes('#include <opaque_fragment>')) sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      ${CEL_LIGHTING_GLSL}
      #include <opaque_fragment>`);
    /* Demand-inject only the GLSL library blocks actually referenced by this shader (cuts MSL compile time & code size 70%+ across 150 materials!) */
    const _vNeedsFull = /windAt\(|pushAt\(|gustAt\(|windBase\(|stormWindAt\(|rainAt\(|wetAt\(|overcastAt\(|skyOccAt\(|vnoise\(|fbm\(|srgb\(|cityVis\(|dynVisV\(|canyonAO\(|heightShadow\(|sunTransAt\(|sampleWeatherLUT\(|sampleAO2D\(|uHeightTex|uAOTex|uLUTex|uSurfTex|uTerrainDemTex|uEnvSdfTex|uGreenTex|uWindArr|uWindPh|uWindAdv|uWindMeta|uWindOn|uPush|uTrail|uRainCell|uWeatherLUT|uStyl|uMoonK|uHover|uAmbCol|uSkyZen|uSkyHor|uWaterRefl|uWaterNorm|uFlash|uSmog|uHeat|uSteam|uIsqC|uSrcMode|uCitySh|uDynSh|uWallPBR|uTilePBR|uLampTex/.test(sh.vertexShader);
    sh.vertexShader = sh.vertexShader.replace('/*__JK_VLIB__*/', _vNeedsFull ? GLSL_COMMON : GLSL_VERT_SLIM);
    const _fNeedsWind = /windAt\(|pushAt\(|gustAt\(|windBase\(|stormWindAt\(/.test(sh.fragmentShader);
    const _fNeedsInterior = sh.fragmentShader.includes('evalInteriorV2(') || sh.fragmentShader.includes('evalInteriorV2Occ(');
    const _fNeedsFlood = sh.fragmentShader.includes('floodLight(') || sh.fragmentShader.includes('isMonumentFloodZone(');
    const _fNeedsBump = sh.fragmentShader.includes('bumpN(');
    const _fLib = (_fNeedsWind ? GLSL_COMMON : GLSL_COMMON_NOWIND) + GLSL_FRAG_HEAD + (_fNeedsInterior ? GLSL_FRAG_INTERIOR : '') + (_fNeedsFlood ? GLSL_FRAG_FLOOD : '') + (_fNeedsBump ? GLSL_FRAG_BUMP : '');
    sh.fragmentShader = sh.fragmentShader.replace('/*__JK_FLIB__*/', _fLib);
  };
  /* Collapse ~240 identical plain + simple-emissive landmark & 3D-sign PBR cache keys into shared canonical buckets (cuts cold & mid-pan shader compile stalls by 80%+) */
  const _isPlainKey = _uniArchFlag && (!fn || fn === hoverable);
  // Lights that run off a battery stay on through a disaster blackout. Only
  // for materials with their own program key, never a shared uni_ bucket.
  const _battery = !_isPlainKey && !_isUniEmi && /^(veh|ped|jet|heli|bird|krl|mrt|lrt|tj|bus)/.test(key);
  const _hasEmiFlag = _hasEmi(mat);
  const _plainFlag = !!mat.isMeshStandardMaterial && key !== 'archP' && key !== 'siteSurf' && !mat.map && !mat.transparent && !_hasEmiFlag && (mat.roughness ?? 0.5) >= 0.25 && (mat.metalness ?? 0) < 0.6;
  const _emFlag = !_hasEmiFlag && !mat.transparent ? '1' : '0';
  const _finalKey = _isPlainKey
    ? `uni_${_plainFlag ? 't' : 'f'}_${_emFlag}`
    : (_isUniEmi
      ? `uni_emi_${_plainFlag ? 't' : 'f'}_${_emFlag}`
      : (_uniArchFlag ? `${key}_${_plainFlag ? 't' : 'f'}_${_emFlag}` : key));
  mat.customProgramCacheKey = () => _finalKey; return mat;
}
const rep = (s, a, b) => { if (!s.includes(a)) { if (_probingRep) { _probeRepMiss = true; return s; } console.warn('chunk missing', a); } return s.replace(a, b); };
// Hover uses the analytical picker. Building materials and structural cuts read aMeta.
function hoverable() {}
const setMeta = (g, id, hs = 0, col = -1) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([id, hs, col, 0], i * 4); g.setAttribute('aMeta', new THREE.BufferAttribute(a, 4)); return g; };

/* ================================================================
   TEKSTUR PBR PROSEDURAL (tileable 256×256, mipmap + anisotropy 8):
   R = tinggi meso, G = tinggi mikro, B = micro-AO, A = variasi roughness.
   Menggantikan 2-oktaf vnoise polos dengan pori beton/plester, nat/sambungan, dan gelombang genteng/seng nyata.
   ================================================================ */
{
  const mkPBRFromBytes = (d, N) => {
    const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.generateMipmaps = !CFG.mobileLite;
    t.minFilter = CFG.mobileLite ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = CFG.mobileLite ? 1 : Math.min(16, renderer.capabilities.getMaxAnisotropy());
    t.onUpdate = () => { if (t.image?.data) t.image.data = null; t.onUpdate = null; };
    t.needsUpdate = true;
    return t;
  };
  const mkPBR = (N, fn) => {
    const d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [r, g, b, a] = fn(x / N, y / N, x, y, N);
      const o = (y * N + x) * 4;
      d[o] = Math.max(0, Math.min(255, Math.round(r * 255)));
      d[o + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      d[o + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      d[o + 3] = Math.max(0, Math.min(255, Math.round(a * 255)));
    }
    return mkPBRFromBytes(d, N);
  };
  const prePbr = ctx.PREBAKED?.pbr;
  const ph = (ix, iy, p) => { const x = ((ix % p) + p) % p, y = ((iy % p) + p) % p; const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const pvn = (u, v, p) => { const fx = u * p, fy = v * p, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty);
    const a = ph(ix, iy, p), b = ph(ix + 1, iy, p), c = ph(ix, iy + 1, p), d = ph(ix + 1, iy + 1, p); return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy; };
  const pfbm = (u, v, p0) => pvn(u, v, p0) * 0.5 + pvn(u, v, p0 * 2) * 0.28 + pvn(u, v, p0 * 4) * 0.14 + pvn(u, v, p0 * 8) * 0.08;
  U.uWallPBR.value = prePbr ? mkPBRFromBytes(prePbr.wall, 512) : mkPBR(512, (u, v) => {
    const macro = pfbm(u, v, 6), trowel = pfbm(u * 2 + 0.3, v * 2 + 0.7, 14), grit = pvn(u, v, 56) * 0.62 + pvn(u, v, 112) * 0.38;
    const hJoint = Math.min(Math.abs(((v * 4) % 1) - 0.5), 0.5), vJoint = Math.min(Math.abs(((u * 2 + Math.floor(v * 4) * 0.5) % 1) - 0.5), 0.5);
    const seam = (hJoint > 0.486 || vJoint > 0.492) ? 1 : 0;
    /* Architectural concrete formwork tie-holes & subtle rain-wash vertical anisotropy */
    const tu = ((u * 4) % 1) - 0.5, tv = ((v * 4) % 1) - 0.5;
    const tieHole = Math.hypot(tu, tv) < 0.048 ? 1 : 0;
    const streak = pvn(u, v * 0.25, 24);
    const meso = Math.max(0, macro * 0.52 + trowel * 0.48 - seam * 0.28 - tieHole * 0.34);
    const micro = grit * 0.74 + trowel * 0.26;
    const ao = Math.max(0.45, 0.84 + 0.16 * macro - seam * 0.20 - tieHole * 0.26 - Math.max(0, 0.38 - grit) * 0.18 - (1 - streak) * 0.06);
    const rough = Math.min(0.98, 0.56 + 0.34 * (1 - macro) + 0.22 * (grit - 0.5) + seam * 0.14 + (1 - streak) * 0.08);
    return [meso, micro, ao, rough];
  });
  if (!CFG.mobileShader) {
    U.uTilePBR.value = prePbr ? mkPBRFromBytes(prePbr.tile, 256) : mkPBR(256, (u, v) => {
      const col = Math.floor(u * 10), row = Math.floor(v * 8);
      const fu = (u * 10) % 1, fv = (v * 8) % 1;
      const wave = 0.5 + 0.5 * Math.sin((fu - 0.15) * Math.PI * 2);
      const lip = Math.pow(fv, 0.65);
      const gapV = fv < 0.09 ? 1 - fv / 0.09 : 0;
      const gapU = (fu < 0.07 || fu > 0.93) ? 1 : 0;
      const n = pvn(u, v, 32), jitter = ph(col, row, 10) * 0.16;
      const meso = Math.max(0, (wave * 0.48 + lip * 0.52) * (1 - gapV * 0.55) * (1 - gapU * 0.25));
      const micro = pvn(u, v, 64) * 0.6 + n * 0.4;
      const ao = (0.72 + 0.28 * lip) * (1 - gapV * 0.38) * (0.88 + 0.12 * wave) * (0.9 + jitter);
      const rough = 0.52 + 0.34 * (1 - wave * 0.5) + (n - 0.5) * 0.2 + gapV * 0.2;
      return [meso, micro, ao, rough];
    });
  }
  /* 512x512 4x4 Procedural Architectural Interior Room Atlas (skipped on MOBILE_SHADER -> analytic 3D parallax!) */
  if (!CFG.mobileShader) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512;
    const c = cv.getContext('2d');
    const S = 128;
    const wallPals = [
      /* Row 0: CBD Offices (cool crisp plaster/glass/acoustic ceiling) */
      ['#cfd8e0', '#dce3ea', '#c8d2dc', '#d6dde4'],
      /* Row 1: Executive / Luxury Hotel Rooms (warm cream/oak/draped) */
      ['#e5d6be', '#dfd0b8', '#d8cab4', '#e8dac4'],
      /* Row 2: Apartments & Kampung Living Rooms (warm domestic walls) */
      ['#e2d2b8', '#d4dcd4', '#e0ccb2', '#d2d8e2'],
      /* Row 3: Retail Storefronts / Cafes / Minimarkets */
      ['#eef2f6', '#f2dfc2', '#e8eff4', '#ecd4b6'],
    ];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const x0 = col * S, y0 = row * S;
        const g = c.createLinearGradient(x0, y0, x0, y0 + S);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.18, wallPals[row][col]);
        g.addColorStop(0.84, wallPals[row][col]);
        g.addColorStop(1, '#584b3e');
        c.fillStyle = g; c.fillRect(x0, y0, S, S);
        /* Ceiling light fixtures (recessed LED troffers for office/retail, warm cove/pendant for hotel/apt) */
        if (row === 0 || row === 3) {
          c.fillStyle = '#ffffff';
          c.fillRect(x0 + 16, y0 + 6, 38, 8);
          c.fillRect(x0 + 74, y0 + 6, 38, 8);
          c.fillStyle = 'rgba(180,210,235,0.22)';
          c.fillRect(x0 + 8, y0 + 14, 112, 14);
        } else {
          c.fillStyle = '#fff3d6';
          c.fillRect(x0 + 44, y0 + 5, 40, 9);
          c.fillStyle = 'rgba(255,214,148,0.26)';
          c.beginPath(); c.arc(x0 + 64, y0 + 26, 34, 0, Math.PI * 2); c.fill();
        }
        /* Floor baseboard & room furniture silhouettes */
        c.fillStyle = row === 0 ? '#5c6672' : '#4a3a2d';
        c.fillRect(x0, y0 + 104, S, 24);
        if (row === 0) {
          /* Office desks, monitor screens, glass partition & whiteboard */
          c.fillStyle = 'rgba(90,110,130,0.35)'; c.fillRect(x0 + 62, y0 + 22, 4, 82);
          c.fillStyle = '#e8eef5'; c.fillRect(x0 + 14, y0 + 34, 38, 24);
          c.fillStyle = '#3d4550'; c.fillRect(x0 + 12, y0 + 78, 46, 26); c.fillRect(x0 + 70, y0 + 78, 46, 26);
          c.fillStyle = '#8cc8ff'; c.fillRect(x0 + 22, y0 + 64, 18, 12); c.fillRect(x0 + 84, y0 + 64, 20, 12);
        } else if (row === 1) {
          /* Hotel headboard, warm bedside lamp glow, framed art & side curtains */
          c.fillStyle = '#6c4d35'; c.fillRect(x0 + 24, y0 + 66, 80, 38);
          c.fillStyle = '#e8e4dc'; c.fillRect(x0 + 30, y0 + 78, 68, 22);
          c.fillStyle = '#8f7256'; c.fillRect(x0 + 44, y0 + 32, 40, 24);
          c.fillStyle = '#ffda98'; c.fillRect(x0 + 14, y0 + 58, 10, 14); c.fillRect(x0 + 104, y0 + 58, 10, 14);
          c.fillStyle = 'rgba(72,62,54,0.42)'; c.fillRect(x0, y0 + 16, 12, 92); c.fillRect(x0 + 116, y0 + 16, 12, 92);
        } else if (row === 2) {
          /* Apartment / Kampung living room: bookshelf, sofa, warm lamp, wall frames */
          c.fillStyle = '#5f4634'; c.fillRect(x0 + 10, y0 + 36, 30, 68);
          c.fillStyle = '#c4a47c'; for (let sy = 44; sy < 96; sy += 14) c.fillRect(x0 + 13, y0 + sy, 24, 4);
          c.fillStyle = col % 2 ? '#42525e' : '#6c4f42'; c.fillRect(x0 + 48, y0 + 74, 64, 30);
          c.fillStyle = '#9e8870'; c.fillRect(x0 + 60, y0 + 34, 28, 22);
        } else {
          /* Retail showcase: illuminated shelving rows + product blocks + counter */
          c.fillStyle = '#3c444e'; c.fillRect(x0 + 10, y0 + 30, 108, 74);
          for (let sy = 38; sy < 94; sy += 18) {
            c.fillStyle = '#fff5dc'; c.fillRect(x0 + 14, y0 + sy, 100, 4);
            c.fillStyle = sy % 36 === 2 ? '#d66844' : '#4a86b8'; c.fillRect(x0 + 18, y0 + sy + 4, 24, 10);
            c.fillStyle = '#74a86c'; c.fillRect(x0 + 48, y0 + sy + 4, 28, 10);
            c.fillStyle = '#e0b048'; c.fillRect(x0 + 82, y0 + sy + 4, 26, 10);
          }
        }
        /* Subtle depth vignette per room cell */
        c.strokeStyle = 'rgba(20,24,30,0.34)'; c.lineWidth = 4; c.strokeRect(x0 + 2, y0 + 2, S - 4, S - 4);
      }
    }
    const itex = new THREE.CanvasTexture(cv);
    itex.colorSpace = THREE.SRGBColorSpace;
    itex.wrapS = itex.wrapT = THREE.ClampToEdgeWrapping;
    itex.generateMipmaps = true; itex.minFilter = THREE.LinearMipmapLinearFilter; itex.magFilter = THREE.LinearFilter;
    itex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    itex.needsUpdate = true;
    U.uInteriorAtlas.value = itex;
  }
  /* 256x256 Seamless Tileable Multi-Band Gerstner + Capillary Directional Wave Normal+Height Map (replaces blurry vnoise!) */
  {
    const WAVES = [
      [ 2,  1, 0.24, 0.3], [-1,  3, 0.20, 1.7], [ 3, -2, 0.16, 2.9], [ 4,  3, 0.13, 0.8],
      [-4,  2, 0.11, 4.1], [ 5, -4, 0.09, 2.2], [-6, -3, 0.08, 5.4], [ 7,  5, 0.07, 1.1],
      [-8,  6, 0.055, 3.6], [11, -7, 0.042, 0.5], [-13, -9, 0.035, 2.7], [17, 11, 0.026, 4.8]
    ];
    U.uWaterNormTex.value = prePbr ? mkPBRFromBytes(prePbr.water, 256) : mkPBR(256, (u, v) => {
      const TAU = Math.PI * 2;
      let h = 0, dhdu = 0, dhdv = 0, curv = 0;
      for (let i = 0; i < WAVES.length; i++) {
        const [kx, ky, amp, ph] = WAVES[i];
        const th = TAU * (kx * u + ky * v) + ph;
        const s = Math.sin(th), cs = Math.cos(th);
        /* Steepened trochoidal crest wave shape (sharper crests, broader troughs!) */
        h += amp * s + 0.18 * amp * Math.sin(2 * th);
        const dScale = amp * (cs + 0.36 * Math.cos(2 * th));
        dhdu += dScale * kx * 0.32;
        dhdv += dScale * ky * 0.32;
        curv += amp * Math.max(0, s);
      }
      const nx = Math.max(-1, Math.min(1, -dhdu * 0.42)) * 0.5 + 0.5;
      const ny = Math.max(-1, Math.min(1, -dhdv * 0.42)) * 0.5 + 0.5;
      const hn = Math.max(0, Math.min(1, h * 0.45 + 0.5));
      const fn = Math.max(0, Math.min(1, curv * 0.85));
      return [nx, ny, hn, fn];
    });
  }
}

/* Depth-material unified pop-up sync: matches zone pop-up height 1:1 (`_dwp.y *= mix(0.015, 1.0, _drk)`)
   so shadows grow in exact physical lockstep with buildings, trees & props (leaving initial uRise untouched!). */
function patchRiseDepthMaterial(depthMat, keySuffix = '') {
  depthMat.onBeforeCompile = (sh) => {
    sh.uniforms.uRise = U.uRise;
    sh.uniforms.uMapXf = U.uMapXf;
    sh.uniforms.uTileBuildTex = U.uTileBuildTex;
    sh.uniforms.uBuildAnimOn = U.uBuildAnimOn;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec4 uRise;\nuniform vec4 uMapXf;\nuniform sampler2D uTileBuildTex;\nuniform float uBuildAnimOn;\n')
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (uRise.x < 1.0e8 || uBuildAnimOn > 0.5) {
          vec4 _dwp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            vec2 _dbXZ = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xz;
            _dwp = instanceMatrix * _dwp;
          #else
            vec2 _dbXZ = (modelMatrix * _dwp).xz;
          #endif
          _dwp = modelMatrix * _dwp;
          float _dbp = 1.0;
          if (uRise.x < 1.0e8) {
            _dbp = clamp((uRise.x - length(_dbXZ - uRise.yz)) / max(uRise.w, 1.0), 0.0, 1.0);
          } else {
            vec2 _dbUv = (_dbXZ - uMapXf.xy) / uMapXf.zw;
            _dbp = (_dbUv.x >= 0.0 && _dbUv.x <= 1.0 && _dbUv.y >= 0.0 && _dbUv.y <= 1.0)
              ? textureLod(uTileBuildTex, _dbUv, 0.0).r : 1.0;
          }
          if (_dbp < 0.996 && _dwp.y > 0.0) {
            float _dWave = 0.055 * sin(_dbXZ.x * 0.014 + _dbXZ.y * 0.011);
            float _dt = clamp((_dbp - 0.04 + _dWave) / 0.72, 0.0, 1.0);
            float _di = 1.0 - _dt;
            float _drk = 1.0 - _di * _di * _di;
            _dwp.y = _dwp.y * _drk - (1.0 - _drk) * 3.5;
            mvPosition = viewMatrix * _dwp;
            gl_Position = projectionMatrix * mvPosition;
          }
        }`);
    installCraterShader(ctx, sh);
    installDamageShader(ctx, sh);
  };
  depthMat.customProgramCacheKey = () => 'riseDepth_' + keySuffix + '_' + depthMat.side;
  return depthMat;
}

  Object.assign(ctx, {
    GLSL_COMMON, REV_Z, U, WF, aoCam, canvas, gustAt, hoverable, ortho, patch, patchRiseDepthMaterial, persp, renderer, rep, scene, setMeta, windAt, windBase
  });
}
