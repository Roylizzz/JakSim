import { DataTexture, HalfFloatType, LinearFilter, RGBAFormat } from 'three';
// Keep boot shaders and the lazy simulation on the same uniform objects.
// Do not consume another sampler in the mobile ground pass.
export const MAX_CRATERS = 32;
// Shared by city colour/depth, ghost caps, replacement water and road support.
export const CRATER_CUT_EDGE = 1.04;
// Absolute height of the excavated column, above Jakarta's highest DEM ground
// and below the aviation layer.
export const CRATER_COLUMN_TOP = 180;
// Fallen deck spans: normally one sloped box per complete span, at its own level.
export const DECK_MAX = 32;
export function craterUniforms(ctx) {
  return ctx.craterUniforms ??= {
    uDeckCount: { value: 0 },
    uDeckCut: { value: new Float32Array(DECK_MAX*8) },
    uDeckBounds: { value: new Float32Array([Infinity, Infinity, -Infinity, -Infinity]) },
    uCraterCount: { value: 0 },
    uCraterCeiling: { value: 2.2 },
    uCraterBox: { value: new Float32Array(4) },
    uCraterCuts: { value: new Float32Array(MAX_CRATERS * 4) },
    // Nuclear ground scars: xz, 1/reach, age (s). See nuclear-blast.js.
    uScarCount: { value: 0 },
    uScars: { value: new Float32Array(16) },
    // Ground shaking: impact xz, age (s), active; amp (m at 40 m height),
    // dominant Hz, tremor (s), ground-wave speed; felt range, ground y.
    uSeis: { value: new Float32Array(4) },
    uSeisP: { value: new Float32Array([0, 1, 1, 1]) },
    uSeisQ: { value: new Float32Array([1, 0, 0]) },
    // Earthquake wavefield (quake.js). uQk: epicentre xz, age (s), active.
    // uQkP: hypocentral depth, Vs, Vp, surface-wave speed (m/s).
    // uQkT: source duration (s), path duration (s/km), phase seed, gain.
    // uQkL: surface-wave Hz, amplitude scale, main-shock age, transient on.
    // uQkTex (site grid over uQkBox): S displacement (m), S Hz,
    // long-period displacement (m), ground elevation (m).
    // uQkF*: surface rupture top edge, strike, dip, slip (quake-motion.js).
    uQk: { value: new Float32Array(4) },
    uQkClock: { value: new Float32Array(4) },
    uQkP: { value: new Float32Array([10000, 3500, 6000, 1000]) },
    uQkT: { value: new Float32Array([1, .05, 0, 1]) },
    uQkL: { value: new Float32Array([.2, 1, 0, 0]) },
    uQkBox: { value: new Float32Array([0, 0, 1, 1]) },
    uQkTex: { value: emptyQuakeTexture() },
    uQkF0: { value: new Float32Array(4) },
    uQkF1: { value: new Float32Array([1, 0, 1, 1]) },
    uQkF2: { value: new Float32Array([.5, 2800, 0, 0]) },
    uQkF3: { value: new Float32Array([1, 0, 1, 0]) },
    uQkSlip: { value: new Float32Array(QUAKE_SLIP_BINS) },
    // Visible ground damage (quake.js): fissure opening scale, trace wiggle
    // phase, crack gain, fissure on. uQkH: hypocentre xz, depth (m), Vs.
    uQkGap: { value: new Float32Array(4) },
    uQkH: { value: new Float32Array([0, 0, 10000, 3500]) },
    // Ground-crack falloff: full inside .x, none past .y (m from the
    // epicentre); .z scarp gain on the permanent fault offset.
    uQkR: { value: new Float32Array([0, 1, 1, 0]) },
    uQkRift: { value: new Float32Array(RIFT_MAX * 8) },
    // Rift count, seconds since the main shock (aftershocks never reset it).
    uQkRiftM: { value: new Float32Array(4) },
  };
}

export const QUAKE_SLIP_BINS = 24;
// Rift segments (quake-rift.js): per segment two vec4, (a.xz, b.xz) and
// (half-width, negative to taper; depth; open time at a; at b).
export const RIFT_MAX = 12;
export const RIFT_OPEN = 2.5;
function emptyQuakeTexture() {
  const tex = new DataTexture(new Uint16Array(4), 1, 1, RGBAFormat, HalfFloatType);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Saragoni-Hart shape exponent for eps = .2, eta = .05 (quake-motion.js).
const QK_B = (-.2 * Math.log(.05) / (1 + .2 * (Math.log(.2) - 1))).toFixed(6);

// Ground motion of an earthquake at a world point, mirrored by
// quakeGround() in quake.js. P, S, Love and Rayleigh arrive in order at
// their own speeds; everything (ground, roads, decals, water) shares the
// ground term, so stacked layers move as one. Standing structure adds its
// own first-mode response above the ground, delayed up the frame. A
// surface rupture adds the permanent elastic-rebound offset either side of
// the trace.
export const QUAKE_GLSL = `
  uniform vec4 uQkClock, uQk, uQkP, uQkT, uQkL, uQkBox, uQkF0, uQkF1, uQkF2, uQkF3, uQkR;
  uniform vec4 uQkRift[${RIFT_MAX * 2}];
  uniform vec4 uQkRiftM;
  float qkRiftJit(float s, float side, float k) { return 1.0 + .18 * sin(s * .071 + k + side * 2.3) + .09 * sin(s * .23 + 2.0 * k - side); }
  uniform float uQkSlip[${QUAKE_SLIP_BINS}];
  uniform sampler2D uQkTex;
  float qkEnv(float tau, float td) {
    if (tau <= 0.0) return 0.0;
    float u = tau / (0.2 * td);
    return pow(u, ${QK_B}) * exp(${QK_B} * (1.0 - u));
  }
  float qkCarrier(float w, float t, float ph) {
    return (0.55 * sin(w * 0.62 * t + ph) + sin(w * t + 1.7 * ph) + 0.45 * sin(w * 1.55 * t + 2.3 * ph)) * 0.625;
  }
  float qkSlip(float s) {
    float f = clamp(s * ${QUAKE_SLIP_BINS}.0 - 0.5, 0.0, ${QUAKE_SLIP_BINS - 1}.0);
    int i = int(floor(f));
    int j = min(${QUAKE_SLIP_BINS - 1}, i + 1);
    return mix(uQkSlip[i], uQkSlip[j], f - float(i));
  }
  // Visible slip along a surface trace: the physical slip, floored at a share
  // of the peak (uQkR.w) away from the tips, so the break reads wherever the
  // trace crosses the map even when the asperity ruptured off-map.
  float qkSlipVis(float s) {
    return max(qkSlip(s), uQkR.w * smoothstep(0.0, 0.06, s) * (1.0 - smoothstep(0.94, 1.0, s)));
  }
  vec3 quakeOffset(vec3 p) {
    vec3 off = vec3(0.0);
    if (uQkL.w > 0.0) {
      vec2 d = p.xz - uQk.xy;
      float e = length(d), R = length(vec2(e, uQkP.x));
      vec2 rd = e > 1.0 ? d / e : vec2(1.0, 0.0), td = vec2(-rd.y, rd.x);
      vec4 im = texture2D(uQkTex, clamp((p.xz - uQkBox.xy) * uQkBox.zw, 0.0, 1.0));
      float Td = uQkT.x + uQkT.y * R * 0.001;
      float delayS = max(.16,R/uQkP.y-uQkClock.y);
      float tS = uQk.z-delayS, tP = uQk.z-max(0.,R/uQkP.z-uQkClock.x);
      float tL = uQk.z-max(delayS+.36,e/uQkP.w-uQkClock.z);
      float w = 6.2832 * im.g, wl = 6.2832 * uQkL.x, ph = uQkT.z;
      float aS = im.r * uQkL.y * qkEnv(tS, Td), aL = im.b * uQkL.y * qkEnv(tL, Td * 1.5 + 4.0);
      float eP = im.r * uQkL.y * qkEnv(tP, max(1.5, R / uQkP.y - R / uQkP.z));
      vec2 g = (td * qkCarrier(w, tS, ph) + rd * 0.45 * sin(w * 0.8 * tS + 3.1 * ph)) * aS
             + (td * sin(wl * tL + ph) + rd * 0.55 * cos(wl * 0.94 * tL + ph)) * aL
             + rd * 0.4 * eP * sin(1.7 * w * tP + 2.0 * ph);
      off = vec3(g.x, aL * 0.62 * sin(wl * 0.94 * tL + ph) + 0.3 * eP * sin(2.0 * w * tP + ph), g.y);
      // Ground gain (uQkT.w) stays small and fixed: stacked ground layers
      // (soil, asphalt, paving, decals) are tessellated differently, and a
      // large displacement interpolates apart into z-fighting and shadow
      // flicker. Immersion comes from the camera and the structure sway
      // (uQkF2.z), which only moves vertices standing above the ground.
      off *= uQkT.w;
      float h = max(0.0, p.y - im.a);
      float st = smoothstep(2.5, 6.0, h);
      if (st > 0.0) {
        // Smooth modal response. The previous sign flip at resonance
        // put adjacent floors on opposite sides of the building.
        float flex = h/(h+36.);
        float lag = .08+.48*flex;
        float longMode = smoothstep(.0,.85,flex);
        float phase = ph + .0018*p.x + .0024*p.z;
        float shear = qkCarrier(w,tS-lag,phase)*aS;
        vec2 roll = td*sin(wl*(tL-lag)+phase) + rd*.55*cos(wl*.94*(tL-lag)+phase);
        vec2 rel = td*shear*(1.9-.93*longMode)+roll*aL*(.64+3.4*longMode);
        // Diorama exaggeration, capped at 5% drift so towers whip without
        // shearing apart; low buildings barely rack.
        float drift = h*.05;
        #ifdef QK_SWAY_CLASS
        // Per building, from the damage atlas: the envelope class sets how
        // flexible the frame is, and every damage state softens it (period
        // lengthens, drift grows). Amplitude only: the phase never jumps
        // when a record lands mid-shake.
        vec4 dk = qkDamageV(p.xz);
        if (dk.b > 0.5) {
          float cls = floor(dk.a / 64.0);
          float k = cls < 0.5 ? 0.8 : cls < 1.5 ? 1.35 : cls < 2.5 ? 1.1 : 1.25;
          rel *= k * (1.0 + 0.35 * max(0.0, dk.b - 1.0));
        }
        #endif
        vec2 sway = rel*st*flex*3.5*uQkF2.z;
        off.xz += sway*min(1.,drift/max(.001,length(sway)));
      }
    }
    if (uQkF2.w > 0.0) {
      vec2 q = p.xz - uQkF0.xy;
      float s = dot(q, uQkF0.zw) / uQkF1.z, n = dot(q, uQkF1.xy);
      float beyond = s < 0.0 ? -s : max(0.0, s - 1.0);
      float sc = clamp(s, 0.0, 1.0);
      float tr = clamp((uQkL.z - abs(sc - uQkF2.x) * uQkF1.z / uQkF2.y) / 1.6, 0.0, 1.0);
      // uQkR.z: scarp gain. The crustal blocks visibly break and offset
      // across the trace; the fissure (uQkGap) hides the step between them.
      float D = qkSlipVis(sc) * uQkR.z * exp(-pow(beyond * uQkF1.z / 600.0, 2.0)) * tr * tr * (3.0 - 2.0 * tr);
      float g = atan(uQkF1.w / max(0.5, abs(n))) / 3.14159265, side = n >= 0.0 ? 1.0 : -1.0;
      float ss = D * uQkF3.x * g * side;
      float pp = -D * uQkF3.y * uQkF3.w * g * side;
      off += vec3(uQkF0.z * ss + uQkF1.x * pp, D * uQkF3.y * uQkF3.z * g * (n >= 0.0 ? 1.2 : -0.8), uQkF0.w * ss + uQkF1.y * pp);
    }
    return off;
  }
`;

// Structures respond to the ground wave without becoming rigid bodies: a
// height-amplified sway that lags up the frame (no shear between floors), a
// fine rattle on poles, signs and fittings, and a vertical bob that rocks
// vehicles on their suspension and rolls the ground itself.
const SEISMIC_VERT = `
  if (uSeis.w > 0.0) {
    vec4 sw = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      sw = batchingMatrix * sw;
    #endif
    #ifdef USE_INSTANCING
      sw = instanceMatrix * sw;
    #endif
    sw = modelMatrix * sw;
    vec2 sd = sw.xz - uSeis.xy;
    float sr = length(sd);
    float travel = uSeisQ.z > 0.0 ? sr * sr * uSeisQ.z : sr / uSeisP.w;
    float su = uSeis.z - travel;
    if (su > 0.0) {
      float sh = max(0.0, sw.y - uSeisQ.y);
      float env = min(1.0, su * 6.0) * exp(-su * 2.3 / uSeisP.z) * exp(-1.2 * sr / uSeisQ.x);
      float w = 6.2832 * uSeisP.y;
      // Ground and near-ground layers never move: stacked paving, grass,
      // decals and water a few cm apart would z-fight (and fight their own
      // shadow map) if they bobbed. Only standing structure responds.
      float standing = smoothstep(2.5, 6.0, sh);
      float sway = uSeisP.x * min(3.0, pow(sh / 40.0, 1.3)) * sin(w * 0.35 * su - sh * 0.015) * standing;
      float rattle = uSeisP.x * 0.08 * standing * sin(w * 1.7 * su + sw.x * 0.13 + sw.z * 0.11);
      float bob = 0.0;
      #ifdef USE_INSTANCING
        // Vehicles, props and people rock on their own suspension: the base
        // stays planted and the body above it moves, so flat instanced
        // decals (stripes, covers) lying on the road never leave its plane.
        bob = uSeisP.x * 0.1 * sin(w * 0.9 * su - sr * 0.02) * smoothstep(0.05, 0.6, transformed.y);
      #endif
      vec2 dir = sr > 0.1 ? sd / sr : vec2(1.0, 0.0);
      vec3 off = vec3(dir.x * (sway + rattle), bob, dir.y * (sway + rattle)) * env;
      mvPosition.xyz += (viewMatrix * vec4(off, 0.0)).xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  }
  #ifdef QK_SWAY_CLASS
  if (uDamageBlastN > 0) {
    vec4 bw = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      bw = batchingMatrix * bw;
    #endif
    #ifdef USE_INSTANCING
      bw = instanceMatrix * bw;
    #endif
    bw = modelMatrix * bw;
    float bh = max(0.0, bw.y - uSeisQ.y);
    float bStand = smoothstep(2.0, 6.0, bh);
    if (bStand > 0.0) {
      vec4 bDmg = qkDamageV(bw.xz);
      float bState = bDmg.b;
      float bSeed = fract(mod(bDmg.a, 64.0) * 0.1731 + 0.13);
      float bCut = bState > 0.5 ? (bDmg.r + 256.0 * bDmg.g) / 64.0 - 128.0 : 1e4;
      vec3 bOff = vec3(0.0);
      for (int bi = 0; bi < 4; bi++) {
        if (bi >= uDamageBlastN) break;
        vec4 B = uDamageBlast[bi], Fr = uDamageFront[bi], Bd = uBlastDir[bi];
        if (Fr.z < 0.05 || Fr.x <= 1.0) continue;
        vec2 bd = bw.xz - B.xy;
        float br = length(bd);
        vec2 rDir = bd / max(br, 1.0);
        float align = dot(rDir, Bd.xy);
        float dirBoost = 1.0 + (0.34 + 0.42 * Bd.z) * align;
        float span = max(1.0, B.z * 1.2 * dirBoost);
        if (br <= 1.0 || br >= span || br > Fr.x) continue;
        // True combined force vector: radial blast + downrange oblique entry momentum.
        vec2 bDir = normalize(rDir + Bd.xy * (0.30 * Bd.z * smoothstep(-0.25, 0.85, align)));
        float behind = (Fr.x - br) / max(18.0, B.z * 0.14);
        float atten = pow(clamp(1.0 - br / span, 0.0, 1.0), 1.32) * min(1.42, Fr.z * (1.0 + 0.28 * Bd.z * max(0.0, align)));
        // 1) Dynamic directional blast shove + elastic whiplash as the shock front hits.
        float shove = (1.0 - exp(-behind * 3.8)) * exp(-behind * 0.36);
        float whip = shove * (1.0 + 0.38 * sin(behind * 6.8 - bh * 0.045));
        float flex = bh / (bh + 28.0);
        float dynAngle = clamp(atten * whip * (0.055 + 0.13 * flex), -0.18, 0.27);
        // 2) Permanent plastic lean (state 2) and directional topple-collapse (state 3, 4, 6).
        float plastAngle = 0.0;
        if (bState >= 1.5 && bState < 2.5) {
          plastAngle = (0.025 + 0.065 * bSeed) * atten * smoothstep(0.0, 0.55, behind);
        } else if (bState >= 2.5) {
          float fallProg = smoothstep(0.0, 1.35, behind);
          float fallMag = (bState > 3.5 ? 0.58 : 0.30) * (0.65 + 0.6 * bSeed) * clamp(0.45 + atten * 0.88, 0.35, 1.3);
          float aboveCut = smoothstep(-2.0, 6.0, bw.y - bCut);
          plastAngle = fallMag * fallProg * mix(0.42, 1.0, aboveCut);
        }
        float theta = clamp((dynAngle + plastAngle) * bStand, -0.18, 1.12);
        float cT = cos(theta), sT = sin(theta);
        bOff += vec3(bDir.x * bh * sT, -bh * (1.0 - cT), bDir.y * bh * sT);
      }
      mvPosition.xyz += (viewMatrix * vec4(bOff, 0.0)).xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  }
  #endif
  if (uQk.w > 0.0) {
    vec4 qw = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      qw = batchingMatrix * qw;
    #endif
    #ifdef USE_INSTANCING
      qw = instanceMatrix * qw;
    #endif
    qw = modelMatrix * qw;
    mvPosition.xyz += (viewMatrix * vec4(quakeOffset(qw.xyz), 0.0)).xyz;
    gl_Position = projectionMatrix * mvPosition;
  }`;

// Height above the quake site's ground, for the crack and fissure shading.
// Sampled per vertex: the colour pass is already at the 16 sampler floor
// (MeshStandardMaterial with city shadows, PBR atlases and the damage atlas),
// so the fragment stage must not take one more texture. Ground triangles
// have every vertex on the ground, so the interpolated value stays ~0 on them.
const QUAKE_ABOVE_DECL = `
  uniform vec4 uQkGap;
  varying float vQkAbove;`;
const QUAKE_ABOVE_VERT = `
  vQkAbove = 1e4;
  if (uQkGap.z > 0.0) {
    vec4 qa = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      qa = batchingMatrix * qa;
    #endif
    #ifdef USE_INSTANCING
      qa = instanceMatrix * qa;
    #endif
    qa = modelMatrix * qa;
    vQkAbove = qa.y - texture(uQkTex, clamp((qa.xz - uQkBox.xy) * uQkBox.zw, 0.0, 1.0)).a;
  }`;

// Felled poles and cut feeders black out the district well inside the swept
// zone (reach is ~5.3 crater radii for every size). Battery-lit actors keep
// their lights: pass { power: false } for vehicles, people and aircraft.
export const BLACKOUT_RADII = 4.5;
// The streetlight's additive halo must follow the same feeder as the bulb.
export const CRATER_POWER_GLSL = `
    float craterPower(vec3 p) {
      float power = 1.0;
      for (int ci = 0; ci < uCraterCount; ci++) {
        vec4 c = uCraterCuts[ci];
        power = min(power, smoothstep(${(BLACKOUT_RADII - 0.6).toFixed(1)}, ${BLACKOUT_RADII.toFixed(1)}, length(p.xz - c.xy) * c.z));
      }
      return power;
    }
`;

export function installCraterShader(ctx, sh, { power = true, debris = false } = {}) {
  if (sh.fragmentShader.includes('uniform int uCraterCount;')) return;
  Object.assign(sh.uniforms, craterUniforms(ctx));
  const world = sh.fragmentShader.includes('varying vec3 vWPos;');
  const above = sh.vertexShader.includes('#include <project_vertex>');
  if (above) {
    sh.vertexShader = 'uniform vec4 uSeis, uSeisP; uniform vec3 uSeisQ;\n' + QUAKE_GLSL + QUAKE_ABOVE_DECL + '\n' +
      sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n#ifndef DISASTER_GHOST\n' + SEISMIC_VERT + '\n#endif\n' + QUAKE_ABOVE_VERT);
  }
  if (!world) {
    // MeshDepthMaterial has no world varying. Match the colour pass even for
    // instanced kerbs and merged triangles much larger than the excavation.
    sh.vertexShader = `varying vec3 vCutWorld;\n` + sh.vertexShader.replace(
      '#include <project_vertex>', `#include <project_vertex>
      vec4 cutWorld = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        cutWorld = batchingMatrix * cutWorld;
      #endif
      #ifdef USE_INSTANCING
        cutWorld = instanceMatrix * cutWorld;
      #endif
      vCutWorld = (modelMatrix * cutWorld).xyz;`);
  }
  sh.fragmentShader = `
    ${above ? '#define QUAKE_ABOVE' : ''}
    ${debris ? '#define CRATER_DEBRIS' : ''}
    ${world ? '' : 'varying vec3 vCutWorld;'}
    uniform int uCraterCount;
    uniform float uCraterCeiling;
    uniform vec4 uCraterBox;
    uniform vec4 uCraterCuts[${MAX_CRATERS}];
    uniform int uDeckCount;
    uniform vec4 uDeckCut[${DECK_MAX * 2}];
    uniform vec4 uDeckBounds;
    #define JAKSIM_CRATER_CUT
    uniform int uScarCount;
    uniform vec4 uScars[4];
    float scarNoise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.55);
      float b = fract(sin(dot(i + vec2(1, 0), vec2(127.1, 311.7))) * 43758.55);
      float c = fract(sin(dot(i + vec2(0, 1), vec2(127.1, 311.7))) * 43758.55);
      float d = fract(sin(dot(i + vec2(1, 1), vec2(127.1, 311.7))) * 43758.55);
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    // Everything the burst swept: vegetation scorched brown, the inner zone
    // charred, the whole reach buried under settled dust as it comes down.
    // How much settled dust coats this surface: dust is matte, so polished
    // stone, glass and paint lose their gloss under it (no sky-blue sheen).
    float gScarCover = 0.0;
    vec3 scarAlbedo(vec3 c, vec3 p) {
      for (int si = 0; si < uScarCount; si++) {
        vec4 s = uScars[si];
        float r = length(p.xz - s.xy) * s.z;
        if (r > 1.2) continue;
        float n = scarNoise(p.xz * .021 + s.xy * .001), m = scarNoise(p.xz * .19);
        #ifdef CRATER_DEBRIS
        // Rubble came down after the flash: it was never scorched or
        // charred, only buried under the same settling dust as the ground.
        float settle = (1.0 - smoothstep(.62, 1.15 + .08 * n, r)) * smoothstep(.5, 14.0, s.w);
        c = mix(c, mix(vec3(.36,.31,.25), vec3(.47,.41,.33), m), settle * (.45 + .3 * n));
        gScarCover = max(gScarCover, settle);
        continue;
        #endif
        float green = clamp((c.g - max(c.r, c.b)) * 7.0, 0.0, 1.0);
        float scorch = (1.0 - smoothstep(.55, 1.05 + .1 * n, r)) * smoothstep(0.0, .35, s.w);
        c = mix(c, vec3(dot(c, vec3(.45,.4,.15))) * vec3(1.3, 1.0, .62), green * scorch);
        // Inner ground zero stays deeply carbonized and soot-blackened; settled
        // pale dust only dominates further out so the crater rim never washes out.
        float az = atan(p.z - s.y, p.x - s.x);
        float streak = 0.5 + 0.5 * sin(az * 13.0 + n * 5.0) * cos(az * 7.0 - m * 3.0);
        float charZone = (1.0 - smoothstep(.18, .58 + .14 * n + .06 * streak, r)) * smoothstep(0.0, .2, s.w);
        c = mix(c, mix(vec3(.018,.016,.015), vec3(.068,.058,.050), m), charZone * (.82 + .18 * n));
        float outerFade = smoothstep(.16, .52, r);
        float dust = (1.0 - smoothstep(.62, 1.15 + .08 * n, r)) * smoothstep(.5, 14.0, s.w);
        gScarCover = max(gScarCover, max(charZone * .65, dust * (.55 + .3 * n)));
        vec3 ashTone = mix(vec3(.085,.075,.068), mix(vec3(.28,.24,.195), vec3(.40,.35,.28), m), outerFade);
        c = mix(c, ashTone, dust * (.45 + .3 * n) * mix(.42, 1.0, outerFade));
        // Inner blast-swept zone: turf stripped to bare earth, paving
        // fractured into a crack network, all of it soiled dark.
        float swept = (1.0 - smoothstep(.35, .62 + .1 * n, r)) * smoothstep(0.0, .4, s.w);
        c = mix(c, mix(vec3(.09,.072,.058), vec3(.17,.135,.10), m), green * swept);
        float cell = scarNoise(p.xz * .09), crack = 1.0 - smoothstep(.0, .045, abs(cell - .5));
        c *= 1.0 - .65 * crack * swept * (.5 + .5 * n);
        // Debris thrown off the flattened blocks lies across streets and
        // yards in drifts and scattered chunks: dark soot-coated near ground
        // zero, pulverized masonry further out.
        float drift = scarNoise(p.xz * .055 + 3.7) * .65 + scarNoise(p.xz * .23 + 1.3) * .35;
        float strewn = 1.0 - smoothstep(.55, .88 + .08 * n, r);
        float spill = smoothstep(.46, .7, drift) * strewn * smoothstep(0.0, 2.0, s.w);
        float chunk = step(.82, scarNoise(p.xz * 1.9)) * strewn * smoothstep(0.0, 2.0, s.w);
        vec3 debrisTone = mix(vec3(.095,.085,.078), mix(vec3(.36,.33,.29), vec3(.31,.21,.15), scarNoise(p.xz * .4)), outerFade);
        c = mix(c, debrisTone, max(spill * .82, chunk * .6));
      }
      return c;
    }
    // Earthquake ground damage. Rifts (quake-rift.js) remove the ground they
    // open under; the trench mesh fills the recess. The torn band around a
    // rift and the strongly shaken districts crack and heave.
    uniform vec4 uQkGap, uQkH, uQkR;
    uniform vec4 uQkRift[${RIFT_MAX * 2}];
    uniform vec4 uQkRiftM;
    #ifdef QUAKE_ABOVE
    varying float vQkAbove;
    #else
    const float vQkAbove = 1e4;
    #endif
    float qkRiftJitF(float s, float side, float k) { return 1.0 + .18 * sin(s * .071 + k + side * 2.3) + .09 * sin(s * .23 + 2.0 * k - side); }
    // Distance (m) outside the nearest open rift edge; negative inside.
    // Mirrors riftAt() in quake-rift.js.
    float qkRiftGap(vec2 p) {
      float best = 1e9;
      for (int i = 0; i < ${RIFT_MAX}; i++) {
        if (float(i) >= uQkRiftM.x) break;
        vec4 A = uQkRift[2 * i], B = uQkRift[2 * i + 1];
        vec2 ab = A.zw - A.xy;
        float L = max(1.0, length(ab));
        vec2 dir = ab / L, nrm = vec2(-dir.y, dir.x);
        float along = dot(p - A.xy, dir), u = along / L, e = abs(B.x) / L;
        if (u < -e || u > 1.0 + e) continue;
        float uc = clamp(u, 0.0, 1.0), lat = dot(p - A.xy, nrm), side = lat >= 0.0 ? 1.0 : -1.0;
        float tOpen = mix(B.z, B.w, uc);
        float open = smoothstep(tOpen, tOpen + ${RIFT_OPEN.toFixed(1)}, uQkRiftM.y);
        float taper = B.x < 0.0 ? sqrt(max(0.0, sin(3.14159265 * uc))) : 1.0;
        best = min(best, abs(lat) - abs(B.x) * open * taper * qkRiftJitF(along, side, float(i) * 1.7));
      }
      return best;
    }
    // Everything standing in the recess goes with the ground: soil, paving,
    // roads, trees, props and vehicles (buildings on it fail in quake.js).
    bool inQuakeRift(vec3 p) {
      if (uQkRiftM.x < 0.5 || vQkAbove > 40.0) return false;
      return qkRiftGap(p.xz) < 0.0;
    }
    vec3 quakeCracks(vec3 c, vec3 p) {
      #ifdef QUAKE_RIFT_WALL
      return c;
      #endif
      if (uQkGap.z <= 0.0) return c;
      if (vQkAbove > 1.2) return c;
      float re = length(p.xz - uQkH.xy);
      float grow = clamp((uQkRiftM.y - length(vec2(re, uQkH.z)) / uQkH.w) / 3.5, 0.0, 1.0);
      float I = (1.0 - smoothstep(uQkR.x, uQkR.y, re)) * grow * uQkGap.z;
      // The torn band beside a rift: heaved, broken and dusty for tens of m.
      float gap = uQkRiftM.x > 0.5 ? qkRiftGap(p.xz) : 1e9;
      float torn = 1.0 - smoothstep(0.0, 28.0, gap);
      I = max(I, torn);
      if (I <= 0.0) return c;
      float a = scarNoise(p.xz * .055), b = scarNoise(p.xz * .21 + 7.3);
      float e = scarNoise(p.xz * .05 + 3.1);
      float wide = .012 + .05 * I;
      float crack = max(1.0 - smoothstep(0.0, wide, abs(a - .5)), .7 * (1.0 - smoothstep(0.0, wide * .6, abs(b - .5))) * step(.35, I));
      crack = max(crack, torn * (1.0 - smoothstep(0.0, .05, abs(e - .5))));
      // Heaved, broken paving around the cracks: dust and spalled edges.
      c = mix(c, c * vec3(.82, .78, .72), .35 * I * scarNoise(p.xz * .7));
      return c * (1.0 - .82 * crack * min(1.0, I * 1.6));
    }
    ${CRATER_POWER_GLSL}
  ` + sh.fragmentShader.replace(/(vec3 outgoingLight = [^;]*?)totalEmissiveRadiance;/,
      power ? `$1totalEmissiveRadiance * craterPower(${world ? 'vWPos' : 'vCutWorld'});` : '$&')
    .replace('#include <lights_physical_fragment>', `diffuseColor.rgb = quakeCracks(scarAlbedo(diffuseColor.rgb, ${world ? 'vWPos' : 'vCutWorld'}), ${world ? 'vWPos' : 'vCutWorld'});
    roughnessFactor = mix(roughnessFactor, 1.0, gScarCover);
    metalnessFactor *= 1.0 - gScarCover;
    #include <lights_physical_fragment>`)
    .replace('#include <lights_lambert_fragment>', `diffuseColor.rgb = quakeCracks(scarAlbedo(diffuseColor.rgb, ${world ? 'vWPos' : 'vCutWorld'}), ${world ? 'vWPos' : 'vCutWorld'});
    #include <lights_lambert_fragment>`)
    .replace(/void\s+main\s*\(\s*\)\s*\{/, `$&
    float craterEdge = 2.0;
    vec2 craterDelta = vec2(0.0);
    vec3 cutPos = ${world ? 'vWPos' : 'vCutWorld'};
    // Terrain cuts act on the original world, not on a released facade.
    #ifndef DISASTER_GHOST
    // Clip the deck at its own elevation. Keep the road below open.
    if (uDeckCount > 0 && all(greaterThanEqual(cutPos.xz,uDeckBounds.xy))
        && all(lessThanEqual(cutPos.xz,uDeckBounds.zw))) {
      for (int j=0;j<uDeckCount;j++) {
        vec4 deck = uDeckCut[2*j];
        vec3 delta = cutPos-deck.xyz;
        vec4 axis = uDeckCut[2*j+1];
        float u = dot(delta.xz,axis.xy);
        float h = delta.y - u * axis.w;
        if (h < -1.15 || h > 1.6) continue;
        if (abs(u) < axis.z && abs(dot(delta.xz,vec2(-axis.y,axis.x))) < deck.w) discard;
      }
    }
    #endif
    #if !defined(DISASTER_GHOST) && !defined(QUAKE_RIFT_WALL)
    if (inQuakeRift(cutPos)) discard;
    #endif
    #ifdef DISASTER_GHOST
    if (false &&
    #else
    if (uCraterCount > 0 && cutPos.y < uCraterCeiling && cutPos.y > -42.0 &&
    #endif
        all(greaterThanEqual(cutPos.xz, uCraterBox.xy)) &&
        all(lessThanEqual(cutPos.xz, uCraterBox.zw))) {
      for (int ci = 0; ci < uCraterCount; ci++) {
        vec4 cut = uCraterCuts[ci];
        vec2 d = (cutPos.xz - cut.xy) * cut.z;
        float d2 = dot(d,d);
        if (d2 > 2.89) continue;
        float edge = sqrt(d2) * (1.0 + 0.047 * sin(9.0*d.x + 5.0*d.y + cut.w)
                                     + 0.033 * sin(19.0*d.y - 13.0*d.x + cut.w));
        if (edge < ${CRATER_CUT_EDGE.toFixed(2)}) discard;
        if (edge < craterEdge) { craterEdge = edge; craterDelta = d; }
      }
    }`);
}

// Anything drawn with its own shader over the excavated column (ghost caps,
// bespoke slabs) must use this exact edge, or it survives as a lid floating
// over the bowl. Declares the crater uniforms; pass the world position.
export const CRATER_HOLE_GLSL = `
  uniform int uCraterCount;
  uniform float uCraterCeiling;
  uniform vec4 uCraterBox;
  uniform vec4 uCraterCuts[${MAX_CRATERS}];
  bool inCraterHole(vec3 p) {
    if (uCraterCount <= 0 || p.y >= uCraterCeiling || p.y <= -42.0 ||
        any(lessThan(p.xz, uCraterBox.xy)) || any(greaterThan(p.xz, uCraterBox.zw))) return false;
    for (int ci = 0; ci < uCraterCount; ci++) {
      vec4 cut = uCraterCuts[ci];
      vec2 d = (p.xz - cut.xy) * cut.z;
      float d2 = dot(d,d);
      if (d2 > 2.89) continue;
      float edge = sqrt(d2) * (1.0 + 0.047 * sin(9.0*d.x + 5.0*d.y + cut.w)
                                    + 0.033 * sin(19.0*d.y - 13.0*d.x + cut.w));
      if (edge < ${CRATER_CUT_EDGE.toFixed(2)}) return true;
    }
    return false;
  }`;

// Overhead cables hang between poles. Where the blast felled the poles the
// spans come down with them: one growing disc per impact, cut in the line shader.
export const MAX_CABLE_CUTS = 32;
export function cableUniforms(ctx) {
  return ctx.cableUniforms ??= {
    uCableCount: { value: 0 },
    uCableCuts: { value: new Float32Array(MAX_CABLE_CUTS * 4) },
  };
}

export function installCableCut(ctx, sh) {
  if (sh.fragmentShader.includes('uniform int uCableCount;')) return;
  Object.assign(sh.uniforms, cableUniforms(ctx));
  sh.vertexShader = 'varying vec2 vCableXZ;\n' + sh.vertexShader.replace('#include <project_vertex>',
    '#include <project_vertex>\n  vCableXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
  sh.fragmentShader = `varying vec2 vCableXZ;
    uniform int uCableCount;
    uniform vec4 uCableCuts[${MAX_CABLE_CUTS}];
  ` + sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, `$&
    for (int ci = 0; ci < uCableCount; ci++) {
      vec4 cut = uCableCuts[ci];
      vec2 d = vCableXZ - cut.xy;
      if (dot(d, d) < cut.z * cut.z) discard;
    }`);
}
