import * as THREE from 'three';
import { wrapAngle } from './tripod-rig.js';

const UP = new THREE.Vector3(0, 1, 0);

// Exact local height (in scaleK units) from ground contact plane (y = 0) to the pointed needle-spear ankle junction.
export const FOOT_ANKLE_HEIGHT_U = 2.1;

// 100%-accurate turnaround Void Tripod GPU cubic-Bezier ribbed obsidian leg sheath:
// deep jet-black corrugated armored shaft, periodic heavier segmented collar bands,
// twin parallel glowing crimson-red lateral energy conduit channels, plus hip & ankle crimson seals.
// Shared identically across color and RGBADepthPacking shadow passes (0 new samplers, 0 patch() keys).
const LEG_VERT_DECL = `
attribute float aLegT;
attribute vec2 aRadial;
attribute float aAngle;
uniform vec3 uP0;
uniform vec3 uP1;
uniform vec3 uP2;
uniform vec3 uP3;
uniform vec3 uBendDir;
uniform float uLegScale;
varying float vLegT;
varying float vAngle;
varying vec2 vRadial;
#ifdef LEG_COLOR_PASS
varying vec3 vLegNormW;
varying vec3 vLegViewW;
varying vec3 vLegTangW;
varying vec3 vLegBitW;
#endif
`;

const LEG_VERT_BODY = `
  float _t = aLegT;
  float _it = 1.0 - _t;
  float _b0 = _it * _it * _it;
  float _b1 = 3.0 * _it * _it * _t;
  float _b2 = 3.0 * _it * _t * _t;
  float _b3 = _t * _t * _t;
  vec3 _center = uP0 * _b0 + uP1 * _b1 + uP2 * _b2 + uP3 * _b3;
  vec3 _tang = 3.0 * _it * _it * (uP1 - uP0) + 6.0 * _it * _t * (uP2 - uP1) + 3.0 * _t * _t * (uP3 - uP2);
  float _tLen = length(_tang);
  vec3 _T = _tLen > 1e-4 ? _tang / _tLen : vec3(0.0, -1.0, 0.0);
  // Twist-free orthogonal frame locked to the leg's horizontal swing plane (guarded for horizontal fallen legs)
  vec3 _B = normalize(vec3(-uBendDir.z, 0.0, uBendDir.x) + vec3(1e-5, 0.0, 0.0));
  vec3 _rawN = cross(_B, _T);
  vec3 _N = length(_rawN) > 1e-4 ? normalize(_rawN) : vec3(0.0, 1.0, 0.0);
  // Sculpted chevron-lapped obsidian carapace silhouette: stout hip shroud -> knee shield -> slender taper meeting 0.118 needle collar.
  float _hipBell = exp(-pow(_t / 0.048, 2.0)) * 0.145;
  float _kneeShield = exp(-pow((_t - 0.41) / 0.072, 2.0)) * 0.068 * smoothstep(-0.22, 0.72, aRadial.x);
  float _kneeSwell = exp(-pow((_t - 0.42) / 0.15, 2.0)) * 0.028 + _kneeShield;
  float _tipTaper = mix(1.0, 0.59, smoothstep(0.84, 1.0, _t));
  float _chevT = _t * 14.0 - abs(aRadial.y) * 0.54 * smoothstep(-0.35, 0.80, aRadial.x);
  float _gp = fract(_chevT);
  float _armorMask = smoothstep(0.06, 0.12, _t) * (1.0 - smoothstep(0.86, 0.94, _t));
  float _greaveLip = 1.0 + 0.052 * smoothstep(0.10, 0.22, _gp) * (1.0 - smoothstep(0.82, 0.94, _gp))
                   * (0.34 + 0.66 * smoothstep(-0.20, 0.85, aRadial.x)) * _armorMask;
  float _dorsalKeel = 1.0 + 0.064 * pow(max(0.0, aRadial.x), 3.0) * (1.0 - smoothstep(0.86, 0.98, _t));
  float _taper = (mix(0.42, 0.20, pow(_t, 0.72)) + _hipBell + _kneeSwell) * _tipTaper;
  float _radProfile = _taper * _greaveLip * _dorsalKeel * uLegScale;
  vec3 _off = (_N * aRadial.x + _B * aRadial.y) * _radProfile;
  transformed = _center + _off;
  vLegT = _t;
  vAngle = aAngle;
  vRadial = aRadial;
  #ifdef LEG_COLOR_PASS
    vec4 _lWp = modelMatrix * vec4(transformed, 1.0);
    vLegViewW = cameraPosition - _lWp.xyz;
    vec3 _surfN = normalize(_N * aRadial.x + _B * aRadial.y);
    vLegNormW = normalize(mat3(modelMatrix) * _surfN);
    vLegTangW = normalize(mat3(modelMatrix) * _T);
    vLegBitW = normalize(mat3(modelMatrix) * (-_N * aRadial.y + _B * aRadial.x));
  #endif
`;

function buildUnitLegGeometry() {
  const rings = 72;
  const segs = 20;
  const vertCount = (rings + 1) * (segs + 1);
  const pos = new Float32Array(vertCount * 3);
  const norm = new Float32Array(vertCount * 3);
  const legT = new Float32Array(vertCount);
  const radial = new Float32Array(vertCount * 2);
  const angle = new Float32Array(vertCount);
  const indices = [];

  let vi = 0;
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      pos[vi * 3] = ca;
      pos[vi * 3 + 1] = -t * 26;
      pos[vi * 3 + 2] = sa;
      norm[vi * 3] = ca;
      norm[vi * 3 + 1] = 0;
      norm[vi * 3 + 2] = sa;
      legT[vi] = t;
      radial[vi * 2] = ca;
      radial[vi * 2 + 1] = sa;
      angle[vi] = a;
      vi++;
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * (segs + 1) + s;
      const b = a + segs + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geo.setAttribute('aLegT', new THREE.BufferAttribute(legT, 1));
  geo.setAttribute('aRadial', new THREE.BufferAttribute(radial, 2));
  geo.setAttribute('aAngle', new THREE.BufferAttribute(angle, 1));
  geo.setIndex(indices);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1200);
  return geo;
}

function createLegMaterials(scope, scaleK) {
  const uniforms = {
    uP0: { value: new THREE.Vector3() },
    uP1: { value: new THREE.Vector3() },
    uP2: { value: new THREE.Vector3() },
    uP3: { value: new THREE.Vector3() },
    uBendDir: { value: new THREE.Vector3(1, 0, 0) },
    uLegScale: { value: scaleK },
    uCharge: { value: 0 },
    uPulse: { value: 0 },
    uWake: { value: 1 },
    uLegTime: { value: 0 },
  };
  // Deep coated obsidian-armor PBR finish (matching closed visor sheen; 0.26 coated metalness avoids silver daylight wash)
  const mat = scope.trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x050609,
    roughness: 0.36,
    metalness: 0.26,
  }));
  mat.defines = { LEG_COLOR_PASS: '' };
  mat.customProgramCacheKey = () => 'disaster-tripod-leg-v19';
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = LEG_VERT_DECL + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        {
          float _tn = aLegT, _itn = 1.0 - _tn;
          vec3 _tangN = 3.0 * _itn * _itn * (uP1 - uP0) + 6.0 * _itn * _tn * (uP2 - uP1) + 3.0 * _tn * _tn * (uP3 - uP2);
          float _tlN = length(_tangN);
          vec3 _TN = _tlN > 1e-4 ? _tangN / _tlN : vec3(0.0, -1.0, 0.0);
          vec3 _BN = normalize(vec3(-uBendDir.z, 0.0, uBendDir.x) + vec3(1e-5, 0.0, 0.0));
          vec3 _rawNN = cross(_BN, _TN);
          vec3 _NN = length(_rawNN) > 1e-4 ? normalize(_rawNN) : vec3(0.0, 1.0, 0.0);
          objectNormal = normalize(_NN * aRadial.x + _BN * aRadial.y + _TN * 0.025);
        }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${LEG_VERT_BODY}`);
    sh.fragmentShader = `
      uniform float uCharge;
      uniform float uPulse;
      uniform float uWake;
      uniform float uLegTime;
      varying float vLegT;
      varying float vAngle;
      varying vec2 vRadial;
      varying vec3 vLegNormW;
      varying vec3 vLegViewW;
      varying vec3 vLegTangW;
      varying vec3 vLegBitW;
      float _legHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float _legNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(_legHash(i), _legHash(i + vec2(1.0, 0.0)), f.x),
                   mix(_legHash(i + vec2(0.0, 1.0)), _legHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      // Sculpted fwidth-AA obsidian carapace evaluator: chevron-lapped armor greaves, interlocking staggered flank plates,
      // diamond knee-guard shield, hip/ankle lock shrouds, and recessed ventral hex-sinew flex lattice (zero generic horizontal stripes).
      void _evalLegArmor(float t, vec2 rn, out float plate, out float plateDx, out float plateDy, out float bevel, out float seam, out float kneeRim, out float plateTone, out float micro, out float scuff) {
        float fwT = max(fwidth(t), 1e-4);
        float fwR = max(length(vec2(dFdx(rn.x), dFdy(rn.x))), length(vec2(dFdx(rn.y), dFdy(rn.y))));
        float ay = abs(rn.y);
        float outer = smoothstep(-0.30, 0.56, rn.x);
        float inner = 1.0 - outer;
        float sweepK = 0.54 * smoothstep(-0.35, 0.80, rn.x);
        float chevT = t * 14.0 - ay * sweepK;
        float gId = floor(chevT);
        float gp = fract(chevT);
        float aMask = smoothstep(0.06, 0.115, t) * (1.0 - smoothstep(0.865, 0.935, t));
        float wT = max(fwT * 18.0, 0.016);
        float wS = max(fwR * 1.4, 0.018);

        // Overlapping chevron greave lip (upper plate casts dark recessed overlap groove at gp ~ 0.06, chamfered bevel at 0.15 & 0.88).
        float lapGroove = (1.0 - smoothstep(0.04, 0.04 + wT * 2.2, gp)) + smoothstep(0.95 - wT * 1.8, 0.99, gp);
        float eTop = exp(-pow((gp - 0.15) / max(wT * 1.45, 0.018), 2.0));
        float eBot = exp(-pow((gp - 0.87) / max(wT * 1.35, 0.016), 2.0));
        float greaveBody = smoothstep(0.07 - wT, 0.07 + wT, gp) * (1.0 - smoothstep(0.93 - wT, 0.93 + wT, gp));
        float greaveMask = greaveBody * outer * aMask;

        // Interlocking staggered longitudinal flank panel seams & dorsal keel ridge (100% seam-free via abs(rn.y)).
        float stag = mod(gId, 2.0) * 0.11 - 0.055;
        float flankU = 0.44 + stag + 0.05 * sin(gId * 2.13);
        float dFlank = abs(ay - flankU);
        float flankSeam = (1.0 - smoothstep(0.008, 0.008 + wS * 1.35, dFlank)) * outer * aMask;
        float flankBev = exp(-pow((dFlank - 0.026) / max(wS * 1.2, 0.014), 2.0)) * outer * aMask;
        float dKeel = ay;
        float keelSplit = (1.0 - smoothstep(0.006, 0.006 + wS * 1.1, dKeel)) * smoothstep(0.55, 0.92, rn.x) * aMask;
        float keelBev = exp(-pow((dKeel - 0.042) / max(wS * 1.3, 0.020), 2.0)) * smoothstep(0.35, 0.90, rn.x) * aMask;
        // Diagonal brace notch slicing alternating plates for forged alien exoskeleton silhouette.
        float diagV = abs((gp - 0.50) * 0.85 + (ay - 0.24) * (mod(gId, 2.0) > 0.5 ? 1.1 : -1.1));
        float diagSeam = (1.0 - smoothstep(0.008, 0.008 + wT * 1.2, diagV)) * smoothstep(0.14, 0.40, ay) * (1.0 - smoothstep(0.46, 0.66, ay)) * outer * aMask;

        // Bespoke diamond carapace knee-guard shield (overrides repeated greaves around t ~ 0.41).
        float kt = (t - 0.41) / 0.070;
        float kDist = abs(kt) + ay * 0.78;
        float kW = max(fwT * 16.0, 0.024);
        float kneePlate = (1.0 - smoothstep(0.96 - kW, 0.96 + kW, kDist)) * smoothstep(0.02, 0.36, rn.x);
        float kneeBev = exp(-pow((kDist - 0.92) / max(kW * 1.4, 0.032), 2.0)) * smoothstep(0.02, 0.36, rn.x);
        float kneeInset = (1.0 - smoothstep(0.014, 0.014 + kW, abs(kDist - 0.58))) * kneePlate;
        kneeRim = exp(-pow((kDist - 1.01) / max(kW * 1.3, 0.026), 2.0)) * smoothstep(0.02, 0.36, rn.x);

        // Heavy hip shroud & lower ankle lock cuff with diagonal lock seam.
        float hipCuff = (1.0 - smoothstep(0.072, 0.098, t - ay * 0.018));
        float ankCuff = smoothstep(0.875, 0.905, t + ay * 0.016);
        float cuffEdge = (exp(-pow((t - ay * 0.018 - 0.085) / 0.008, 2.0)) + exp(-pow((t + ay * 0.016 - 0.890) / 0.008, 2.0))) * 0.9;

        // Ventral recessed diamond-hex sinew lattice + twin muscular tendon flutes inside the unarmored inner arch.
        float hexAA = 1.0 - smoothstep(0.010, 0.036, fwT);
        vec2 hp = vec2(t * 58.0, rn.y * 8.5);
        vec2 hf = abs(fract(hp + vec2(0.5 * floor(hp.y), 0.0)) - 0.5);
        float hexCell = smoothstep(0.06, 0.24, 0.5 - max(hf.x * 1.15, hf.y + hf.x * 0.5));
        float tendon = 0.5 + 0.5 * cos(rn.y * 12.566);
        float sinew = mix(0.32, (0.28 + 0.44 * hexCell) * (0.72 + 0.28 * tendon), hexAA) * inner;

        // Combine armor layers cleanly (knee shield & cuffs sit proud above greaves).
        float rawSeam = clamp(lapGroove * outer * aMask + flankSeam * 0.92 + keelSplit * 0.72 + diagSeam * 0.70, 0.0, 1.0);
        seam = clamp(rawSeam * (1.0 - kneePlate) * (1.0 - max(hipCuff, ankCuff) * 0.85) + kneeInset * 0.85 + kneeRim * 0.95, 0.0, 1.0);
        plate = clamp(max(max(greaveMask, kneePlate), max(hipCuff, ankCuff) * 0.92) * (1.0 - seam * 0.90) + sinew * 0.28, 0.0, 1.0);
        bevel = clamp(((eTop * 0.95 + eBot * 0.72) * outer * aMask + flankBev * 0.78 + keelBev * 0.65) * (1.0 - kneePlate) + kneeBev * 1.05 + cuffEdge * 0.72, 0.0, 1.0);

        // Analytic tangent/bitangent gradients for crisp beveled normal perturbation matching the chevron angle.
        float chevSlope = -sweepK * sign(rn.y + 1e-4) / 14.0;
        plateDx = ((eTop - eBot) * 0.52 * outer * aMask) * (1.0 - kneePlate) - sign(kt + 1e-4) * kneeBev * 0.48 + (hipCuff - ankCuff) * cuffEdge * 0.30;
        plateDy = (plateDx * chevSlope * 6.0) + sign(ay - flankU) * sign(rn.y + 1e-4) * flankBev * 0.34 - sign(rn.y + 1e-4) * keelBev * 0.32;

        // Per-plate forged-alloy tonal variation + stretched micro-grain + lower-spike ground scuff.
        float seamFreeU = rn.x * 1.9 + rn.y * 1.4;
        float nLo = _legNoise(vec2(t * 28.0, seamFreeU * 5.5));
        float nHi = _legNoise(vec2(t * 92.0, seamFreeU * 11.5));
        micro = nLo * 0.58 + nHi * 0.42;
        float panelIdx = kneePlate > 0.5 ? 77.0 : (gId + step(flankU, ay) * 31.0);
        plateTone = _legHash(vec2(panelIdx, 4.17));
        scuff = smoothstep(0.86, 0.99, t) * (0.28 + 0.56 * micro) * (1.0 - 0.38 * plate);
      }
    ` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 _lRn = normalize(vRadial + vec2(1e-5));
        float _lPlate, _lDx, _lDy, _lBevel, _lSeam, _lKneeRim, _lTone, _lMicro, _lScuff;
        _evalLegArmor(vLegT, _lRn, _lPlate, _lDx, _lDy, _lBevel, _lSeam, _lKneeRim, _lTone, _lMicro, _lScuff);
        vec3 _lRecess = vec3(0.0020, 0.0024, 0.0040);
        vec3 _lObsid = mix(vec3(0.008, 0.010, 0.016), vec3(0.025, 0.029, 0.042), _lTone * 0.72 + _lMicro * 0.28);
        diffuseColor.rgb = mix(_lRecess, _lObsid, _lPlate) * (1.0 - 0.78 * _lSeam) + vec3(0.036, 0.042, 0.056) * _lBevel;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.086, 0.080, 0.072), _lScuff * 0.24);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        // Glossy coated smoked-obsidian carapace faces vs matte recessed carbon-sinew joints & seams.
        float _lFaceR = mix(0.105, 0.175, _lTone);
        float _lRough = mix(0.56, _lFaceR, _lPlate);
        _lRough = mix(_lRough, 0.64, _lSeam * 0.85);
        _lRough = mix(_lRough, 0.085, _lBevel * 0.90);
        roughnessFactor = clamp(_lRough + (_lMicro - 0.5) * 0.055 + _lScuff * 0.28, 0.07, 0.78);
      `)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        float _lMet = mix(0.18, mix(0.34, 0.56, _lTone), _lPlate);
        _lMet = mix(_lMet, 0.86, _lBevel);
        metalnessFactor = clamp(_lMet * (1.0 - _lSeam * 0.55) * (1.0 - _lScuff * 0.45), 0.12, 0.88);
      `)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 _tV = normalize((viewMatrix * vec4(vLegTangW, 0.0)).xyz + vec3(1e-5));
          vec3 _bV = normalize((viewMatrix * vec4(vLegBitW, 0.0)).xyz + vec3(1e-5));
          normal = normalize(normal - _tV * (_lDx * 0.55) - _bV * (_lDy * 0.48));
        }
      `)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // Razor-thin recessed crimson energy veins: keep armor seams sleek pitch-obsidian at idle; flare along seams only on step/charge!
        vec2 _rn = _lRn;
        float _ay = abs(_rn.y);
        float _veinFlank = exp(-pow((_ay - 0.85) / 0.018, 2.0)) * smoothstep(-0.35, 0.18, _rn.x) * (1.0 - smoothstep(0.42, 0.78, _rn.x));
        float _veinMask = 1.0 - 0.82 * _lPlate;
        float _veinSeam = _lSeam * smoothstep(0.05, 0.75, _rn.x);
        float _flow = 0.62 + 0.38 * sin(vLegT * 18.0 - uLegTime * (2.4 + 7.2 * uCharge));
        float _hipRing = exp(-pow((vLegT - 0.026) / 0.009, 2.0));
        float _ankleRing = exp(-pow((1.0 - vLegT - 0.012) / 0.005, 2.0));
        float _stepWave = exp(-pow(((1.0 - vLegT) - fract(uLegTime * 1.15)) / 0.08, 2.0)) * uPulse * 0.85;
        float _chargeWave = exp(-pow((vLegT - fract(uLegTime * 1.45)) / 0.07, 2.0)) * uCharge * 2.4;
        float _idleVein = (_veinFlank * _veinMask * 0.42 + _lKneeRim * 0.28) * _flow;
        float _activeVein = (_veinFlank * _veinMask + _veinSeam * 0.55 + _lKneeRim * 1.10) * (0.48 * uPulse + 2.20 * uCharge + _stepWave + _chargeWave);
        float _sealPower = _hipRing * (1.25 + 2.4 * uCharge) + _ankleRing * (0.10 * uPulse + 0.65 * uCharge);
        float _env = clamp(uWake, 0.0, 1.0);
        vec3 _crim = vec3(2.6, 0.025, 0.095);
        vec3 _hot = vec3(5.4, 0.24, 0.38);
        totalEmissiveRadiance += (_crim * (_idleVein + _activeVein) + mix(_crim, _hot, 0.45) * _sealPower) * _env;

        // Dual-lobe coated obsidian clearcoat specular + crisp cool sky Fresnel rim (matching createClosedHelmetMaterial!).
        vec3 _NwP = normalize((vec4(normal, 0.0) * viewMatrix).xyz + vec3(1e-5));
        vec3 _VwL = normalize(vLegViewW + vec3(1e-5));
        float _ndvL = clamp(abs(dot(_NwP, _VwL)), 0.0, 1.0);
        float _fresL = pow(1.0 - _ndvL, 3.2);
        float _coatMask = (0.16 + 0.84 * _lPlate) * (1.0 - _lSeam * 0.82) * (1.0 - _lScuff * 0.72) * (1.0 + 0.72 * _lBevel);
        vec3 _skyKeyL = normalize(vec3(-0.36, 0.84, 0.41));
        vec3 _skyRimL = normalize(vec3(0.55, 0.62, -0.56));
        float _spec1L = pow(max(0.0, dot(_NwP, normalize(_skyKeyL + _VwL))), 84.0);
        float _spec2L = pow(max(0.0, dot(_NwP, normalize(_skyRimL + _VwL))), 22.0);
        vec3 _coatL = (vec3(0.34, 0.44, 0.60) * (_fresL * 0.56 + _spec2L * 0.28)
                     + vec3(0.88, 0.93, 1.00) * (_spec1L * 1.25)) * _coatMask;
        // Restrained crimson bounce only right beside the recessed flank conduit & knee socket (zero red wash over black plates).
        float _veinBounce = exp(-pow((_ay - 0.85) / 0.14, 2.0)) * 0.35 + _lKneeRim * 0.55;
        vec3 _cBounce = vec3(1.10, 0.012, 0.16) * _veinBounce * (0.04 + 0.32 * uCharge + 0.10 * uPulse) * _env * (0.20 + 0.80 * _lBevel);
        totalEmissiveRadiance += _coatL + _cBounce;
      `);
  };

  const depthMat = scope.trackMaterial(new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
  }));
  depthMat.customProgramCacheKey = () => 'disaster-tripod-leg-depth-v19';
  depthMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = LEG_VERT_DECL + sh.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${LEG_VERT_BODY}`);
  };
  return { mat, depthMat, uniforms };
}

// Diagonal cowl seam in unit-sphere space: > 0 is closed glossy coated smoked-glass visor dome,
// <= 0 is matte-satin segmented obsidian rear carapace. Sweeps from upper-rear crest down to lower-front cheeks.
function helmetSeamVal(x, y, z) {
  const cheekCut = 0.26 * (x * x);
  return z * 0.86 + y * 0.44 - 0.06 - cheekCut;
}

// Sculpted ovoid command-sphere shape matching all 4 turnaround views (forward-pitched sleek helmet,
// smooth rounded front-upper visor crown, crisp swept-back upper-rear crest, tapered lower chin/neck undercut).
function deformHelmetPoint(x, y, z) {
  let sx = x * 3.72;
  let sy = y * 4.62 + 1.38;
  let sz = z * 3.92;
  const chinK = Math.max(0, -y);
  const taper = 1.0 - 0.58 * Math.pow(chinK, 1.52);
  sx *= taper;
  sz *= taper;
  const crownK = Math.max(0, y);
  sz -= crownK * 0.88;
  if (z < 0 && y > -0.10) {
    const backK = -z * Math.sin(Math.min(1, (y + 0.10) / 1.10) * Math.PI);
    sz -= backK * 1.28;
    sy += backK * 0.52;
    sx *= 1.0 - 0.10 * backK;
  }
  if (z < -0.05 && y < 0.28) {
    const underK = (-z - 0.05) * Math.min(1, (0.28 - y) / 1.05);
    sz += underK * 1.05;
    sx *= 1.0 - 0.18 * underK;
  }
  return [sx, sy, sz];
}

// Single seamless, completely CLOSED sculpted helmet geometry (ZERO triangle-cut sawtooth seam, ZERO open gap!).
function buildClosedHelmetGeometry() {
  const geo = new THREE.SphereGeometry(1.0, 48, 36);
  const pos = geo.attributes.position;
  const unitArr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i), uy = pos.getY(i), uz = pos.getZ(i);
    unitArr[i * 3] = ux;
    unitArr[i * 3 + 1] = uy;
    unitArr[i * 3 + 2] = uz;
    const [sx, sy, sz] = deformHelmetPoint(ux, uy, uz);
    const sv = helmetSeamVal(ux, uy, uz);
    const carMask = 1.0 - Math.max(0, Math.min(1, (sv + 0.03) / 0.09));
    const seamLip = Math.exp(-Math.pow((sv + 0.04) / 0.08, 2.0)) * 0.022;
    const spineKeel = Math.exp(-Math.pow(ux / 0.13, 2.0)) * Math.max(0, -uz - 0.12) * Math.max(0, 1.0 - Math.abs(uy - 0.18) * 1.1) * 0.058;
    const inVent = Math.max(0, -uz - 0.30) * Math.exp(-Math.pow((uy - 0.18) / 0.24, 2.0)) * Math.max(0, 1.0 - Math.pow(ux / 0.62, 2.0));
    const r = 1.0 + carMask * 0.018 + seamLip + spineKeel - inVent * 0.024;
    pos.setXYZ(i, sx * r, sy * r, sz * r);
  }
  geo.setAttribute('aUnitPos', new THREE.BufferAttribute(unitArr, 3));
  geo.computeVertexNormals();
  return geo;
}

// Compute exact surface position + outward unit normal on the closed helmet shell so the cyclopean eye bezel sits flush.
function sampleHelmetSurface(ux, uy, uz) {
  const len = Math.hypot(ux, uy, uz) || 1;
  const nx = ux / len, ny = uy / len, nz = uz / len;
  const p0 = new THREE.Vector3(...deformHelmetPoint(nx, ny, nz));
  const eps = 0.012;
  const t1 = new THREE.Vector3(nz, 0, -nx).normalize();
  const t2 = new THREE.Vector3(nx, ny, nz).cross(t1).normalize();
  const pa = new THREE.Vector3(nx, ny, nz).addScaledVector(t1, eps).normalize();
  const pb = new THREE.Vector3(nx, ny, nz).addScaledVector(t2, eps).normalize();
  const va = new THREE.Vector3(...deformHelmetPoint(pa.x, pa.y, pa.z)).sub(p0);
  const vb = new THREE.Vector3(...deformHelmetPoint(pb.x, pb.y, pb.z)).sub(p0);
  const nrm = va.cross(vb).normalize();
  if (nrm.dot(new THREE.Vector3(nx, ny, nz)) < 0) nrm.negate();
  return { pos: p0, normal: nrm };
}

// Unified CLOSED obsidian helmet material (MeshStandardMaterial PBR + GLSL onBeforeCompile, 0 extra samplers):
// - Front-upper visor is CLOSED glossy coated jet-black smoked glass (stays dark & sleek while walking/idle!).
// - Swirling crimson-magenta plasma nebula ignites DEEP INSIDE behind the closed smoked glass ONLY when charging
//   to fire (uCharge: 0 -> 1, plus a brief muted flicker on awakening), rendered with 3-layer refracted parallax.
// - Rear/lower cowl is matte-satin segmented obsidian armor with crisp panel seams, dorsal spine slit & rear louvers.
function createClosedHelmetMaterial(scope) {
  const uniforms = {
    uHTime: { value: 0 },
    uHCharge: { value: 0 },
    uHWake: { value: 1 },
    uHWakeFlash: { value: 0 },
  };
  const mat = scope.trackMaterial(new THREE.MeshStandardMaterial({
    name: 'disaster-tripod-visor-mat',
    color: 0x07080c,
    roughness: 0.42,
    metalness: 0.34,
  }));
  mat.userData.helmetUniforms = uniforms;
  mat.customProgramCacheKey = () => 'disaster-tripod-helmet-v9';
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = `
      attribute vec3 aUnitPos;
      varying vec3 vHUnit;
      varying vec3 vHLoc;
      varying vec3 vHViewW;
      varying vec3 vHNormW;
      varying vec3 vHViewL;
      varying vec3 vHNormL;
    ` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vHUnit = aUnitPos;
      vHLoc = transformed;
      vec4 _hWp = modelMatrix * vec4(transformed, 1.0);
      vHViewW = cameraPosition - _hWp.xyz;
      vHNormW = normalize(mat3(modelMatrix) * objectNormal);
      // Transform world view vector into helmet local space for depth-parallax internal nebula refraction
      vec3 _camL = (vec4(cameraPosition, 1.0) - modelMatrix[3]).xyz;
      vec3 _c0 = modelMatrix[0].xyz, _c1 = modelMatrix[1].xyz, _c2 = modelMatrix[2].xyz;
      vec3 _vL = vec3(dot(_camL, _c0) / max(1e-6, dot(_c0, _c0)),
                      dot(_camL, _c1) / max(1e-6, dot(_c1, _c1)),
                      dot(_camL, _c2) / max(1e-6, dot(_c2, _c2))) - transformed;
      vHViewL = _vL;
      vHNormL = normalize(objectNormal);
    `);
    sh.fragmentShader = `
      uniform float uHTime;
      uniform float uHCharge;
      uniform float uHWake;
      uniform float uHWakeFlash;
      varying vec3 vHUnit;
      varying vec3 vHLoc;
      varying vec3 vHViewW;
      varying vec3 vHNormW;
      varying vec3 vHViewL;
      varying vec3 vHNormL;
      float _hHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float _hNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(_hHash(i), _hHash(i + vec2(1.0, 0.0)), f.x),
                   mix(_hHash(i + vec2(0.0, 1.0)), _hHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float _hFbm(vec2 p) {
        float v = 0.0, a = 0.54;
        mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 3; i++) { v += a * _hNoise(p); p = m * p * 2.04; a *= 0.5; }
        return v;
      }
      float _hSeam(vec3 u) {
        return u.z * 0.86 + u.y * 0.44 - 0.06 - 0.26 * (u.x * u.x);
      }
    ` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 _uN = normalize(vHUnit);
        float _sv = _hSeam(_uN);
        float _svW = max(fwidth(_sv), 0.004);
        float _isVisor = smoothstep(-_svW * 1.4, _svW * 1.4, _sv);
        float _rimBand = exp(-pow((_sv + 0.015) / 0.028, 2.0));
        // Rear carapace segmented panel lines (crisp anti-aliased armor plates, matching BACK / SIDE turnaround)
        float _pY = abs(fract(_uN.y * 2.6 + 0.32) - 0.5);
        float _pFlank = abs(abs(_uN.x) - (0.34 + 0.14 * max(0.0, _uN.y)));
        float _pSpine = abs(abs(_uN.x) - 0.11);
        float _seamY = 1.0 - smoothstep(0.008, 0.024, _pY);
        float _seamF = (1.0 - smoothstep(0.010, 0.026, _pFlank)) * (1.0 - smoothstep(-0.15, 0.25, _uN.z));
        float _seamS = (1.0 - smoothstep(0.008, 0.020, _pSpine)) * (1.0 - smoothstep(-0.35, 0.05, _uN.z));
        float _panelLine = clamp(max(max(_seamY * 0.65, _seamF * 0.85), _seamS * 0.90), 0.0, 0.92);
        // Slightly contrasting secondary obsidian panel along the dorsal spine keel
        float _spinePlate = (1.0 - smoothstep(0.09, 0.13, abs(_uN.x))) * (1.0 - smoothstep(-0.30, 0.10, _uN.z));
        vec3 _carCol = mix(vec3(0.011, 0.012, 0.017), vec3(0.022, 0.024, 0.031), _spinePlate);
        _carCol *= (1.0 - _panelLine * 0.72);
        float _ventMask = (1.0 - smoothstep(-0.46, -0.34, _uN.z)) * (1.0 - smoothstep(0.16, 0.28, abs(_uN.y - 0.18)))
                        * (1.0 - smoothstep(0.38, 0.54, abs(_uN.x))) * smoothstep(0.10, 0.15, abs(_uN.x));
        _carCol *= (1.0 - _ventMask * 0.78);
        // Closed glossy coated pitch-black smoked glass visor (GLASS / DOME COATED)
        vec3 _visCol = vec3(0.005, 0.006, 0.011);
        diffuseColor.rgb = mix(_carCol, _visCol, _isVisor);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.028, 0.030, 0.038), _rimBand * 0.65);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec3 _uR = normalize(vHUnit);
        float _svR = _hSeam(_uR);
        float _svWR = max(fwidth(_svR), 0.004);
        float _isVisR = smoothstep(-_svWR * 1.4, _svWR * 1.4, _svR);
        float _rimR = exp(-pow((_svR + 0.015) / 0.028, 2.0));
        float _spineR = (1.0 - smoothstep(0.09, 0.13, abs(_uR.x))) * (1.0 - smoothstep(-0.30, 0.10, _uR.z));
        roughnessFactor = mix(mix(0.44, 0.34, _spineR), 0.065, _isVisR);
        roughnessFactor = mix(roughnessFactor, 0.26, _rimR * 0.75);
      `)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        vec3 _uM = normalize(vHUnit);
        float _svM = _hSeam(_uM);
        float _svWM = max(fwidth(_svM), 0.004);
        float _isVisM = smoothstep(-_svWM * 1.4, _svWM * 1.4, _svM);
        float _rimM = exp(-pow((_svM + 0.015) / 0.028, 2.0));
        metalnessFactor = mix(0.36, 0.28, _isVisM);
        metalnessFactor = mix(metalnessFactor, 0.74, _rimM * 0.75);
      `)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 _uE = normalize(vHUnit);
        float _svE = _hSeam(_uE);
        float _svWE = max(fwidth(_svE), 0.004);
        float _isVisE = smoothstep(-_svWE * 1.4, _svWE * 1.4, _svE);
        vec3 _Nw = normalize(vHNormW);
        vec3 _Vw = normalize(vHViewW + vec3(1e-5));
        float _ndv = clamp(abs(dot(_Nw, _Vw)), 0.0, 1.0);
        float _fres = pow(1.0 - _ndv, 3.8);
        float _chg = clamp(uHCharge, 0.0, 1.0);
        float _wake = clamp(uHWake, 0.0, 1.0);
        // 1) Closed coated smoked-glass clearcoat reflection on visor (ALWAYS visible so dome reads solidly closed, no blue dome wash!)
        vec3 _skyKey = normalize(vec3(-0.36, 0.84, 0.41));
        vec3 _skyRim = normalize(vec3(0.55, 0.62, -0.56));
        float _spec1 = pow(max(0.0, dot(_Nw, normalize(_skyKey + _Vw))), 96.0);
        float _spec2 = pow(max(0.0, dot(_Nw, normalize(_skyRim + _Vw))), 28.0) * smoothstep(-0.1, 0.75, _uE.y);
        vec3 _coatRefl = (vec3(0.32, 0.42, 0.58) * (_fres * 0.42 + _spec2 * 0.14)
                        + vec3(0.78, 0.86, 0.98) * (_spec1 * 0.92)) * _isVisE;
        totalEmissiveRadiance += _coatRefl;

        // 2) Internal swirling deep-crimson plasma nebula DEEP INSIDE the closed smoked-glass dome (only while charging/awakening).
        vec3 _eyeCenterL = vec3(0.0, 0.58, 3.55);
        float _eyeD = length(vHLoc.xy - _eyeCenterL.xy) * 0.34;
        float _innerVis = clamp(pow(_chg, 1.25) + clamp(uHWakeFlash, 0.0, 1.0), 0.0, 1.0) * _wake;
        if (_isVisE > 0.005) {
          float _eyeSeat = exp(-_eyeD * _eyeD * 8.5) * smoothstep(0.18, 0.70, _uE.z) * (0.16 * _wake);
          totalEmissiveRadiance += vec3(1.1, 0.02, 0.07) * _eyeSeat * _isVisE;
          if (_innerVis > 0.002) {
            vec3 _Nl = normalize(vHNormL);
            vec3 _Vl = normalize(vHViewL + vec3(1e-5));
            vec3 _inRay = refract(-_Vl, _Nl, 1.0 / 1.52);
            if (dot(_inRay, _inRay) < 0.01) _inRay = -_Vl;
            vec3 _nebAcc = vec3(0.0);
            float _cavR = mix(0.28, 1.05, sqrt(_innerVis));
            for (int li = 0; li < 3; li++) {
              float _depth = 0.55 + float(li) * 0.62;
              vec3 _sp = vHLoc + _inRay * _depth;
              vec2 _dp = (_sp.xy - vec2(0.0, 0.85)) * 0.27;
              float _rr = length(_dp);
              float _ang = atan(_dp.y, _dp.x);
              float _spin = _ang + (2.9 + float(li) * 0.65) / (_rr + 0.26) - uHTime * (1.25 + 3.4 * _chg + float(li) * 0.45);
              vec2 _uv = vec2(cos(_spin), sin(_spin)) * (_rr * (2.5 + float(li) * 0.55));
              float _n1 = _hFbm(_uv + vec2(uHTime * 0.24, -uHTime * 0.16));
              float _n2 = _hFbm(_uv * 1.85 - vec2(_n1 * 1.35, uHTime * 0.30));
              float _wisp = pow(clamp(_n1 * 0.52 + _n2 * 0.68, 0.0, 1.0), 1.65);
              float _radEnv = exp(-(_rr * _rr) / max(0.08, _cavR * _cavR));
              float _lw = (li == 0 ? 0.52 : (li == 1 ? 0.34 : 0.22));
              vec3 _layerCol = vec3(1.9, 0.02, 0.09) * (_radEnv * (0.28 + 0.88 * _wisp))
                             + vec3(4.2, 0.14, 0.38) * (_radEnv * _wisp * 1.15)
                             + vec3(6.8, 1.8, 2.7) * (exp(-_rr * _rr * 6.5) * (0.45 + 0.65 * _wisp));
              _nebAcc += _layerCol * _lw;
            }
            float _edgeSeal = smoothstep(0.02, 0.22, _svE);
            float _crownShade = 1.0 - smoothstep(0.08, 0.84, _uE.y);
            float _glassTrans = (1.0 - 0.64 * _fres) * _edgeSeal * (0.36 + 0.64 * _crownShade);
            totalEmissiveRadiance += _nebAcc * _glassTrans * _innerVis * (0.95 + 1.35 * _chg) * _isVisE;
          }
        }

        // 3) Hair-thin internal crimson leak along cowl seam gasket (dark when dead, subtle idle, bright when charging)
        float _seamSlit = exp(-pow(_svE / max(_svWE * 1.5, 0.008), 2.0)) * (1.0 - smoothstep(-0.35, 0.45, _uE.y));
        totalEmissiveRadiance += vec3(2.4, 0.03, 0.11) * _seamSlit * (0.06 * _wake + 1.85 * _chg * _wake);

        // 4) Rear carapace razor-thin vertical dorsal spine slit + 4 curved recessed horizontal cooling louvers
        float _carE = 1.0 - _isVisE;
        if (_carE > 0.005) {
          float _dorsalSlit = exp(-pow(_uE.x / 0.011, 2.0)) * (1.0 - smoothstep(-0.45, -0.22, _uE.z))
                            * smoothstep(-0.42, -0.20, _uE.y) * (1.0 - smoothstep(0.48, 0.72, _uE.y));
          float _ventBox = (1.0 - smoothstep(-0.46, -0.36, _uE.z)) * (1.0 - smoothstep(0.14, 0.24, abs(_uE.y - 0.18)))
                         * (1.0 - smoothstep(0.36, 0.50, abs(_uE.x))) * smoothstep(0.11, 0.15, abs(_uE.x));
          float _louverWave = smoothstep(0.58, 0.90, cos((_uE.y - 0.18) * 95.0));
          float _louvers = _ventBox * _louverWave;
          totalEmissiveRadiance += vec3(2.6, 0.03, 0.12) * (_dorsalSlit * (0.55 * _wake + 2.8 * _chg * _wake)
                                 + _louvers * (0.45 * _wake + 2.6 * _chg * _wake)) * _carE;
        }
      `);
  };
  return { mat, uniforms };
}

// Recessed cyclopean crimson-white optical projector eye shader
function createEyeApertureMaterial(scope) {
  const uniforms = {
    uTime: { value: 0 },
    uCharge: { value: 0 },
    uCoreGlow: { value: 1 },
  };
  const mat = scope.trackMaterial(new THREE.ShaderMaterial({
    name: 'disaster-tripod-eye-mat',
    uniforms,
    toneMapped: false,
    vertexShader: `
      varying vec3 vObjPos;
      void main() {
        vObjPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision highp float;
      uniform float uTime;
      uniform float uCharge;
      uniform float uCoreGlow;
      varying vec3 vObjPos;
      void main() {
        vec3 p = normalize(vObjPos);
        float r = length(p.xy);
        float pulse = 0.94 + 0.06 * sin(uTime * (4.5 + 12.0 * uCharge));
        float pupil = exp(-r * r * (6.8 - 2.6 * uCharge));
        float iris = exp(-r * r * 2.15);
        float ring = exp(-pow((r - 0.78) / 0.09, 2.0));
        vec3 col = vec3(0.03, 0.002, 0.006)
                 + vec3(2.1, 0.03, 0.12) * (iris * (0.72 + 2.6 * uCharge) + ring * (0.65 + 1.8 * uCharge))
                 + vec3(4.2, 2.1, 2.8) * pupil * (0.85 + 2.8 * uCharge) * pulse;
        col *= clamp(uCoreGlow, 0.0, 1.0);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }));
  return { mat, uniforms };
}

// Sleek tapered pointed metallic spear/needle foot tip matching live reference (zero blocky shoe!).
// Local y = 0 sits flush at ground contact (needle tip embeds to -0.55 so slopes never reveal a floating gap).
// Ankle cuff receiving bz.p3 sits at (0, FOOT_ANKLE_HEIGHT_U, 0).
function buildAnchorFootAssembly(scope, scaleK, hullPrimary, hullSecondary, accentMetal, crimsonEmissive) {
  const g = new THREE.Group();
  g.name = 'disaster-tripod-anchor';
  g.userData.dyn = true;

  const add = (geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(scope.trackGeometry(geo), mat);
    m.name = 'disaster-tripod-anchor-part';
    m.userData.dyn = true;
    m.castShadow = m.receiveShadow = true;
    m.position.set(px * scaleK, py * scaleK, pz * scaleK);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx * scaleK, sy * scaleK, sz * scaleK);
    g.add(m);
    return m;
  };

  // Continuous seamless tapered obsidian-to-gunmetal needle/spear tip (ZERO glowing torus blob, ZERO boxy shoe!).
  // Upper collar radius 0.118 matches lower leg Bezier tube (_t = 1: 0.165 * 0.72 = 0.1188) with 0 gap; tip embeds to -0.64.
  const spearMat = scope.trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x11131a, roughness: 0.14, metalness: 0.86,
  }));
  add(new THREE.CylinderGeometry(0.118, 0.092, 0.56, 14), hullPrimary, 0, 1.82, 0);
  add(new THREE.CylinderGeometry(0.092, 0.058, 0.62, 14), hullSecondary, 0, 1.23, 0);
  add(new THREE.CylinderGeometry(0.058, 0.005, 1.56, 12), spearMat, 0, 0.14, 0);

  return g;
}

/**
 * 100%-accurate Void Tripod 3D hierarchy matching the official 4-view turnaround sheet:
 * forward-pitched obsidian-black armored command helmet, coated smoked-glass front visor dome
 * revealing an animated swirling crimson-magenta plasma nebula vortex, recessed cyclopean iris eye,
 * twin chunky spherical cheek weapon pods, segmented crimson-lit rotary pelvis hub,
 * jet-black corrugated GPU cubic-Bezier legs with twin glowing crimson conduit rails,
 * and compact heavy beveled obsidian anchor feet locked flush to terrain.
 */
export function createTripodVisual(ctx, scope, rig) {
  const scaleK = rig.state.scaleK;
  const root = new THREE.Group();
  root.name = 'disaster-tripod-root';
  root.userData.dyn = true;

  // Deep coated obsidian-black PBR palette (tuned for AgX + bright daylight — never washes out to silver-grey!)
  const hullPrimary = scope.trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x06070a, roughness: 0.28, metalness: 0.34,
  }));
  const hullSecondary = scope.trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x101218, roughness: 0.26, metalness: 0.58,
  }));
  const accentMetal = scope.trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x1b1e28, roughness: 0.18, metalness: 0.84,
  }));
  const crimsonEmissive = scope.trackMaterial(new THREE.MeshStandardMaterial({
    color: 0x160105, emissive: new THREE.Color(0xff103c), emissiveIntensity: 1.8, roughness: 0.20, metalness: 0.15,
  }));

  const helmetShader = createClosedHelmetMaterial(scope);
  const eyeShader = createEyeApertureMaterial(scope);

  const pelvisGrp = new THREE.Group();
  pelvisGrp.name = 'disaster-tripod-pelvis';
  pelvisGrp.userData.dyn = true;
  root.add(pelvisGrp);

  const mkPart = (parent, name, geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(scope.trackGeometry(geo), mat);
    m.name = name;
    m.userData.dyn = true;
    m.castShadow = m.receiveShadow = true;
    m.position.set(px * scaleK, py * scaleK, pz * scaleK);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx * scaleK, sy * scaleK, sz * scaleK);
    parent.add(m);
    return m;
  };

  // --- Pelvis / Leg Joint Hub (exact match to LEG JOINT - DETAIL!) ---
  mkPart(pelvisGrp, 'disaster-tripod-hull', new THREE.CylinderGeometry(1.62, 1.48, 0.62, 20), hullSecondary, 0, 1.05, 0);
  mkPart(pelvisGrp, 'disaster-tripod-hull', new THREE.TorusGeometry(1.52, 0.09, 8, 24), accentMetal, 0, 1.32, 0, Math.PI / 2, 0, 0);
  const waistGlow = mkPart(pelvisGrp, 'disaster-tripod-core', new THREE.CylinderGeometry(1.24, 1.24, 0.62, 20), crimsonEmissive, 0, 0.44, 0);
  waistGlow.castShadow = false;
  for (let r = 0; r < 12; r++) {
    const a = (r / 12) * Math.PI * 2;
    mkPart(pelvisGrp, 'disaster-tripod-hull', new THREE.BoxGeometry(0.18, 0.68, 0.30), hullPrimary,
      Math.sin(a) * 1.32, 0.44, Math.cos(a) * 1.32, 0, a, 0);
  }
  mkPart(pelvisGrp, 'disaster-tripod-hull', new THREE.CylinderGeometry(1.42, 1.18, 0.88, 18), hullPrimary, 0, -0.32, 0);
  mkPart(pelvisGrp, 'disaster-tripod-hull', new THREE.CylinderGeometry(0.92, 0.68, 0.82, 16), hullSecondary, 0, -1.12, 0);
  mkPart(pelvisGrp, 'disaster-tripod-hull', new THREE.TorusGeometry(0.92, 0.07, 8, 18), crimsonEmissive, 0, -0.78, 0, Math.PI / 2, 0, 0);
  for (let i = 0; i < 3; i++) {
    const a = [Math.PI / 3, -Math.PI / 3, Math.PI][i];
    const sx = Math.sin(a), sz = Math.cos(a);
    mkPart(pelvisGrp, 'disaster-tripod-hull', new THREE.CylinderGeometry(0.48, 0.58, 1.28, 14), hullSecondary,
      sx * 1.28, -0.44, sz * 1.28, sz * 0.46, 0, -sx * 0.46);
    const seal = mkPart(pelvisGrp, 'disaster-tripod-core', new THREE.TorusGeometry(0.56, 0.10, 8, 16), crimsonEmissive,
      sx * 1.56, -0.98, sz * 1.56, Math.PI / 2 + sz * 0.46, 0, -sx * 0.46);
    seal.castShadow = false;
    mkPart(pelvisGrp, 'disaster-tripod-hull', new THREE.CylinderGeometry(0.56, 0.48, 0.58, 14), hullPrimary,
      sx * 1.66, -1.26, sz * 1.66, sz * 0.24, 0, -sx * 0.24);
  }

  // --- Articulated 2-DOF Sculpted Forward-Pitched Command Helmet Head (exact 4-view turnaround!) ---
  const headGrp = new THREE.Group();
  headGrp.name = 'disaster-tripod-head';
  headGrp.userData.dyn = true;
  headGrp.position.set(0, 4.35 * scaleK, 0);
  pelvisGrp.add(headGrp);

  const headTilt = new THREE.Group();
  headTilt.name = 'disaster-tripod-head-tilt';
  headTilt.userData.dyn = true;
  headTilt.rotation.x = 0.24;
  headGrp.add(headTilt);

  const visorMesh = mkPart(headTilt, 'disaster-tripod-visor', buildClosedHelmetGeometry(), helmetShader.mat, 0, 0, 0);
  visorMesh.castShadow = true;
  visorMesh.receiveShadow = true;
  mkPart(headGrp, 'disaster-tripod-hull', new THREE.CylinderGeometry(1.68, 1.48, 0.98, 18), hullPrimary, 0, -2.95, -0.15);
  const neckRing = mkPart(headGrp, 'disaster-tripod-core', new THREE.TorusGeometry(1.56, 0.08, 8, 22), crimsonEmissive, 0, -2.62, -0.15, Math.PI / 2, 0, 0);
  neckRing.castShadow = false;

  const eyeSurf = sampleHelmetSurface(0, -0.18, 0.983);
  const eyeGrp = new THREE.Group();
  eyeGrp.name = 'disaster-tripod-eye-mount';
  eyeGrp.userData.dyn = true;
  eyeGrp.position.copy(eyeSurf.pos).multiplyScalar(scaleK);
  eyeGrp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), eyeSurf.normal);
  headTilt.add(eyeGrp);
  mkPart(eyeGrp, 'disaster-tripod-hull', new THREE.CylinderGeometry(1.18, 1.32, 0.42, 24), hullPrimary, 0, 0, -0.14, Math.PI / 2, 0, 0);
  mkPart(eyeGrp, 'disaster-tripod-hull', new THREE.TorusGeometry(1.12, 0.20, 12, 26), hullSecondary, 0, 0, 0.06);
  mkPart(eyeGrp, 'disaster-tripod-hull', new THREE.TorusGeometry(1.26, 0.08, 8, 26), accentMetal, 0, 0, 0.02);
  const eyeInnerRim = mkPart(eyeGrp, 'disaster-tripod-core', new THREE.TorusGeometry(0.88, 0.08, 10, 22), crimsonEmissive, 0, 0, 0.14);
  eyeInnerRim.castShadow = false;
  const eyeLens = mkPart(eyeGrp, 'disaster-tripod-core', new THREE.SphereGeometry(0.86, 18, 14), eyeShader.mat, 0, 0, -0.02, 0, 0, 0, 1.0, 1.0, 0.42);
  eyeLens.castShadow = false;

  const podPivotL = new THREE.Group();
  podPivotL.name = 'disaster-tripod-pod-l';
  podPivotL.userData.dyn = true;
  podPivotL.position.set(-2.35 * scaleK, -1.65 * scaleK, 0.45 * scaleK);
  headGrp.add(podPivotL);
  const podPivotR = new THREE.Group();
  podPivotR.name = 'disaster-tripod-pod-r';
  podPivotR.userData.dyn = true;
  podPivotR.position.set(2.35 * scaleK, -1.65 * scaleK, 0.45 * scaleK);
  headGrp.add(podPivotR);

  for (const [piv, sign] of [[podPivotL, -1], [podPivotR, 1]]) {
    mkPart(piv, 'disaster-tripod-hull', new THREE.CylinderGeometry(0.32, 0.42, 1.55, 10), hullSecondary,
      -sign * 0.72, 0.35, -0.12, 0, 0, sign * 1.15);
    mkPart(piv, 'disaster-tripod-hull', new THREE.TorusGeometry(0.38, 0.08, 8, 14), accentMetal,
      -sign * 0.48, 0.22, -0.08, 0, Math.PI / 2, 0);
    mkPart(piv, 'disaster-tripod-hull', new THREE.SphereGeometry(0.92, 16, 12), hullPrimary, 0, 0, 0.28);
    mkPart(piv, 'disaster-tripod-hull', new THREE.TorusGeometry(0.84, 0.14, 10, 18), hullSecondary, 0, 0, 0.76);
    mkPart(piv, 'disaster-tripod-hull', new THREE.TorusGeometry(0.68, 0.07, 8, 16), accentMetal, 0, 0, 1.02);
    const pr = mkPart(piv, 'disaster-tripod-core', new THREE.TorusGeometry(0.56, 0.08, 8, 16), crimsonEmissive, 0, 0, 1.14);
    pr.castShadow = false;
    const pl = mkPart(piv, 'disaster-tripod-core', new THREE.SphereGeometry(0.48, 12, 10), eyeShader.mat, 0, 0, 1.00, 0, 0, 0, 1, 1, 0.65);
    pl.castShadow = false;
  }

  // Three sleek jet-black ribbed GPU cubic-Bezier legs (matching 4-view turnaround) + compact heavy beveled anchor feet
  const legGeo = scope.trackGeometry(buildUnitLegGeometry());
  const legViews = [];
  const legMeshes = [];
  const footGroups = [];
  for (let i = 0; i < 3; i++) {
    const lv = createLegMaterials(scope, scaleK);
    const legMesh = new THREE.Mesh(legGeo, lv.mat);
    legMesh.name = `disaster-tripod-leg-${i}`;
    legMesh.userData.dyn = true;
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    legMesh.frustumCulled = false;
    legMesh.customDepthMaterial = lv.depthMat;
    root.add(legMesh);
    legViews.push(lv);
    legMeshes.push(legMesh);

    const fg = buildAnchorFootAssembly(scope, scaleK, hullPrimary, hullSecondary, accentMetal, crimsonEmissive);
    root.add(fg);
    footGroups.push(fg);
  }

  ctx.scene.add(root);
  scope.trackCleanup(() => { root.removeFromParent(); });

  const tmpNorm = new THREE.Vector3();
  const tmpTiltQ = new THREE.Quaternion();
  const tmpYawQ = new THREE.Quaternion();
  const tmpTargetQ = new THREE.Quaternion();
  const tmpAnkleOff = new THREE.Vector3();
  const footInit = [false, false, false];
  let lastSyncAge = null;

  function sync(simTime) {
    const st = rig.state;
    const vis = !st.done && (!st.submerged || st.emergeK > 0.005);
    root.visible = vis;
    if (!vis) {
      footInit[0] = footInit[1] = footInit[2] = false;
      lastSyncAge = null;
      return;
    }

    const animT = Number.isFinite(st.age) ? st.age : simTime;
    const dtVis = lastSyncAge == null ? (1 / 60) : Math.max(0, Math.min(0.1, animT - lastSyncAge));
    lastSyncAge = animT;
    const footSlerp = 1 - Math.exp(-18 * dtVis);

    const emerging = st.phase === 'EMERGENCE';
    pelvisGrp.visible = !emerging || st.emergeStage === 'SELF_LIFT' || st.emergeStage === 'SETTLE';
    pelvisGrp.position.set(st.pelvis.x, st.pelvis.y, st.pelvis.z);
    pelvisGrp.rotation.set(st.pitch, st.yaw, st.roll, 'YXZ');

    const fb = st.fallenBlend ?? ((st.phase === 'DYING' || st.phase === 'DEAD') ? 1 : 0);
    const relHeadYaw = wrapAngle(st.headYaw - st.yaw);
    const liveRx = -st.headPitch - st.pitch * 0.4;
    const deadRx = -st.headPitch * 0.42;
    headGrp.rotation.set(
      liveRx + (deadRx - liveRx) * fb,
      relHeadYaw * (1 - 0.65 * fb),
      -st.roll * 0.4 * (1 - fb),
      'YXZ'
    );

    const conv = st.podConverge;
    podPivotL.rotation.set(-0.22 * conv, 0.28 * conv, 0);
    podPivotR.rotation.set(-0.22 * conv, -0.28 * conv, 0);

    const wakeK = st.coreGlow ?? 1;
    const compK = st.coreCompressK || 0;
    const gaitPulse = 0.14 * Math.sin(st.gaitPhase * Math.PI * 2);
    const wakeFlash = st.phase === 'AWAKENING'
      ? Math.max(0, Math.sin(Math.min(1, (st.phaseTime || 0) / 2.6) * Math.PI)) * 0.22 * wakeK
      : 0;
    helmetShader.uniforms.uHTime.value = animT;
    helmetShader.uniforms.uHCharge.value = st.chargeK * (1 - 0.22 * compK);
    helmetShader.uniforms.uHWake.value = wakeK;
    helmetShader.uniforms.uHWakeFlash.value = wakeFlash;
    eyeShader.uniforms.uTime.value = animT;
    eyeShader.uniforms.uCharge.value = st.chargeK;
    eyeShader.uniforms.uCoreGlow.value = wakeK * (1 - 0.45 * compK);
    crimsonEmissive.emissiveIntensity = (wakeK > 0.001 ? (1.85 + gaitPulse) * wakeK : 0) + 12.0 * st.chargeK + 5.5 * compK;
    const lensScale = (1 - 0.48 * compK) * scaleK;
    eyeLens.scale.set(lensScale, lensScale, lensScale * 0.42);

    for (let i = 0; i < 3; i++) {
      const L = st.legs[i];
      const legVis = !emerging || L.breachFired || L.plantedOnEmerge;
      legMeshes[i].visible = legVis;
      const fg = footGroups[i];
      fg.visible = legVis;

      const bz = L.bezier;
      // Ground pointed spear tip directly at authoritative world contact (L.x, L.y, L.z)
      fg.position.set(L.x, L.y, L.z);
      let hasTargetQ = false;
      if (!L.anchored) {
        // Align any airborne needle tip (walking swing, emerging, or fallen) smoothly along lower-leg Bezier tangent
        tmpNorm.set(bz.p2.x - bz.p3.x, bz.p2.y - bz.p3.y, bz.p2.z - bz.p3.z);
        if (tmpNorm.lengthSq() > 1e-4) {
          tmpNorm.normalize();
          tmpTargetQ.setFromUnitVectors(UP, tmpNorm);
          hasTargetQ = true;
        }
      } else {
        tmpNorm.set(L.normal.x || 0, L.normal.y || 1, L.normal.z || 0).normalize();
        tmpYawQ.setFromAxisAngle(UP, L.footYaw || 0);
        tmpTiltQ.setFromUnitVectors(UP, tmpNorm);
        tmpTargetQ.copy(tmpTiltQ).multiply(tmpYawQ);
        hasTargetQ = true;
      }
      if (hasTargetQ) {
        if (!footInit[i] || !legVis) {
          fg.quaternion.copy(tmpTargetQ);
          footInit[i] = legVis;
        } else {
          fg.quaternion.slerp(tmpTargetQ, footSlerp);
        }
      }

      // Compute exact world position of the spear ankle cuff so leg tube p3 mates with 0.000 m gap.
      // When fallen/dead, prevent a horizontal spear orientation from pulling uP3 below the terrain-clamped bz.p3.y.
      tmpAnkleOff.set(0, FOOT_ANKLE_HEIGHT_U * scaleK, 0).applyQuaternion(fg.quaternion).add(fg.position);
      if (!L.anchored && (st.phase === 'DYING' || st.phase === 'DEAD')) {
        const minAnkY = bz.p3.y;
        if (tmpAnkleOff.y < minAnkY) {
          const lift = minAnkY - tmpAnkleOff.y;
          fg.position.y += lift;
          tmpAnkleOff.y += lift;
        }
      }

      const u = legViews[i].uniforms;
      u.uP0.value.set(bz.p0.x, bz.p0.y, bz.p0.z);
      u.uP1.value.set(bz.p1.x, bz.p1.y, bz.p1.z);
      u.uP2.value.set(bz.p2.x, bz.p2.y, bz.p2.z);
      u.uP3.value.copy(tmpAnkleOff);
      u.uBendDir.value.set(L.planeDir.x, 0, L.planeDir.z);
      u.uCharge.value = st.chargeK * wakeK;
      u.uPulse.value = Math.max(L.conduitPulse, L.load * 0.45) * wakeK;
      u.uWake.value = wakeK;
      u.uLegTime.value = animT;
    }
  }

  return { root, sync };
}
