import * as THREE from 'three';

// One RGBA8 texture. Directory entries address 256 consecutive feature IDs or
// a 16x16 patch of the slab. Zero means the page has never been touched.
export const WIDTH = 2048, FID_PAGES = 65536, CELL = 2;

// Alpha byte: 6 bits of seed, 2 bits of envelope class. The class decides how
// the shell answers overpressure before any floor fails: curtain glazing goes
// at ~1 psi, punched windows in masonry/concrete need more, light roofs strip.
export const ENVELOPE = { solid: 0, glass: 1, light: 2, steel: 3 };
export function envelopeClass(record) {
  if (record?.facing === 'glass') return ENVELOPE.glass;
  if (record?.material === 'steel') return ENVELOPE.steel;
  const h = (record?.entity?.y1 ?? 0) - (record?.entity?.y0 ?? 0);
  if (record?.material === 'timber' || (record?.material === 'masonry' && h <= 14)) return ENVELOPE.light;
  return ENVELOPE.solid;
}
export const packSeed = (seed, cls) => ((seed >>> 0) & 63) | ((cls & 3) << 6);

// What a material IS to the blast, from the key the city compiled it under,
// so every landmark, regional kit and generic block answers by its part:
// glazing shatters into the gutted floor behind it, a shell loses its
// cladding down to the slab edges, signage is torn off its fixings, and
// the generic facade shader hands over its own window mask per pixel.
export const DAMAGE_ROLE = { none: 0, glass: 1, shell: 2, sign: 3, facade: 4 };
export function damageRole(key = '') {
  if (key === 'bld') return DAMAGE_ROLE.facade;
  if (/^(gnd|water|tree|shrub|veh|ped|bird|krl|jet|heli|flag)/.test(key)) return DAMAGE_ROLE.none;
  if (/[Ss]ign|[Ll]ogo|chan3d|canvas|Brand/.test(key)) return DAMAGE_ROLE.sign;
  if (/[Gg]lass|domeG|curtain|[Vv]itr/.test(key)) return DAMAGE_ROLE.glass;
  return DAMAGE_ROLE.shell;
}


export function damageUniforms(ctx) {
  return ctx.damageUniforms ??= {
    uDamageAtlas: { value: null },
    uDamageGrid: { value: new THREE.Vector4() },
    uDamageOn: { value: false },
    // Blast sources for the envelope: xz, radius the shell reads to,
    // thermal radius (scorch). The atlas holds how hard each owner was hit;
    // which of its faces took it is the face normal against this source.
    uDamageBlast: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
    uDamageBlastN: { value: 0 },
    // Per source: shock front radius now, flattened/felling radius, strength,
    // seconds since detonation. Vegetation & buildings answer the moving front.
    uDamageFront: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
    // Per source: horizontal entry heading (hx, hz), oblique skew (0..1), crater radius (m).
    // Drives directional downrange blowdown, building topple asymmetry & crater-rim scorch.
    uBlastDir: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1, 0, 0, 0)) },
  };
}

// Whole-forest blast response on the GPU, so every instance answers rather
// than the few the CPU budget can topple. Thermal flash arrives with the
// light (scorch out to the thermal radius at once); the shock strips leaves,
// leans and topples trunks radially + downrange behind the moving front.
// Runs in colour and depth passes, so shadows follow.
export const TREE_BLAST_DECL = `
uniform vec4 uDamageBlast[4];
uniform int uDamageBlastN;
uniform vec4 uDamageFront[4];
uniform vec4 uBlastDir[4];
varying float vTreeScorch;`;
export const TREE_BLAST_VERT = `
{
  float _scorch = 0.0, _strip = 0.0, _topple = 0.0, _snap = 0.0; vec2 _lean = vec2(0.0);
  float _bestPull = 0.0, _treeLift = 0.0; vec2 _treePullDir = vec2(0.0); bool _treeSwallowed = false;
  float _tSeed = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
  for (int bi = 0; bi < 4; bi++) {
    if (bi >= uDamageBlastN) break;
    vec4 B = uDamageBlast[bi], Fr = uDamageFront[bi], Bd = uBlastDir[bi];
    if (Fr.z < 0.05) continue;
    bool _isNuke = Fr.z >= 0.95;
    bool _isImplode = Bd.w < -0.5;
    vec2 d = ip.xz - B.xy; float r = length(d);
    vec2 rDir = d / max(r, 1.0);
    float _align = dot(rDir, Bd.xy);
    float _dirBoost = 1.0 + (0.34 + 0.42 * Bd.z) * _align;
    // Nuclear scorches out to thermal radius B.w. A meteor's B.w is the same
    // thermal zone vegetation.js sets trees alight in (energy.js
    // meteorThermalRadius), reaching further downrange: browning -> char.
    float _thermR = max(28.0, _isNuke
      ? max(Bd.w * (3.6 + 1.4 * Bd.z * max(0.0, _align)), B.z * (0.48 + 0.28 * Bd.z * max(0.0, _align)))
      : B.w * (1.0 + 0.4 * Bd.z * max(0.0, _align)));
    float _craterHeat = _isImplode ? 0.0 : clamp(1.0 - r / _thermR, 0.0, 1.0);
    _scorch = max(_scorch, clamp(1.0 - r / max(1.0, B.w), 0.0, 1.0) * (_isNuke ? 1.0 : 0.0));
    if (!_isNuke) _scorch = max(_scorch, _craterHeat * 0.96);
    if (r > Fr.x) continue;
    float q = r / max(1.0, B.z * _dirBoost);
    float behind = clamp((Fr.x - r) / max(8.0, B.z * 0.07), 0.0, 1.0);
    float flatF = Fr.y / max(1.0, B.z);
    // Pressure-driven directional tree felling strictly scaled by radius + entry momentum:
    // explosions topple outward; gravitational implosions bend & advect straight INWARD without scorch.
    float fellBand = 1.0 - smoothstep(flatF * 0.52, flatF * (1.06 + 0.30 * _tSeed), q);
    if (!_isImplode) _topple = max(_topple, fellBand * behind);
    if (_isNuke) _snap = max(_snap, (1.0 - smoothstep(flatF * 0.28, flatF * 0.52, q)) * behind);
    float push = (1.0 - smoothstep(0.28, 1.22, q)) * min(1.35, Fr.z + 0.38) * behind;
    // Trees close to a meteor crater lose leaves from fireball & blast; rift pull preserves lush foliage.
    float leafLoss = _isImplode
      ? fellBand * 0.16 * behind
      : max(push * (_isNuke ? 0.95 : 0.72), max(fellBand * (_isNuke ? 0.92 : 0.65), _craterHeat * 0.92) * behind);
    _strip = max(_strip, leafLoss);
    vec2 _fDir = _isImplode
      ? -rDir
      : normalize(rDir + Bd.xy * (0.32 * Bd.z * smoothstep(-0.25, 0.85, _align)));
    _lean += _fDir * (_isImplode ? max(push, fellBand * 1.15 * behind) : max(push, fellBand * 1.55 * behind));
    // Trees owned by CPU tree-wind (aTreePulse.w <= -500) already warp, spiral, and swallow cleanly on the GPU.
    // For untouched trees, pull strictly inside clearR (2.82 * Rx) so zero outer trees get displaced over the crater rim.
    if (_isImplode && aTreePulse.w > -500.0) {
      float _rRx = max(14.0, -Bd.w);
      if (r <= _rRx * 2.82) {
        float _tAge = smoothstep(0.0, 0.95, max(0.0, Fr.w - (r / max(180.0, B.z)) * 0.25));
        float _pull = _tAge * min(r * 1.18, _rRx * 3.4);
        if (Fr.w > 1.35 || r - _pull < _rRx * 0.92) {
          _treeSwallowed = true;
        } else if (_pull > _bestPull) {
          _bestPull = _pull;
          _treePullDir = -rDir;
          float _liveWin = 1.0 - smoothstep(1.1, 3.6, Fr.w);
          _treeLift = _tAge * _liveWin * (3.0 + 16.0 * smoothstep(_rRx * 2.6, _rRx * 0.85, r - _pull));
        }
      }
    }
  }
  vTreeScorch = _scorch;
  float _sy = sqrt(max(dot(im3[1], im3[1]), 1e-4)), _hw = max(transformed.y, 0.0) * _sy;
  #ifdef TREE_LEAF
    float _card = fract(sin(dot(floor(aLeaf.xyz * 4.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    if (_snap > 0.5 || _card < _strip * 0.92) transformed = aLeaf.xyz;
  #else
    if (_snap > 0.5) transformed.y = min(transformed.y, (0.9 + 0.8 * _tSeed) / _sy);
  #endif
  // Avoid double-rotating trees already uprooted by CPU vegetation.js (aTreePulse).
  bool _cpuDown = (aTreePulse.w < 0.0 || aTreePulse.w >= 3.0);
  float _a = _cpuDown ? 0.0 : mix(min(1.18, length(_lean) * 1.15), 1.48, _topple) * (1.0 - _snap);
  if (_a > 0.001 && length(_lean) > 0.001) {
    vec2 _ld = normalize(_lean);
    vec3 _off = im3 * transformed;
    float _along = dot(_ld, _off.xz);
    float _ca = cos(_a), _sa = sin(_a);
    _off.xz += _ld * ((_ca - 1.0) * _along + _sa * _off.y);
    _off.y = max(0.04, _ca * _off.y - _sa * _along);
    transformed = (transpose(im3) * _off) * vec3(isc2, 1.0 / max(dot(im3[1], im3[1]), 1e-4), isc2);
  }
  if (aTreePulse.w > -500.0) {
    if (_treeSwallowed) {
      transformed = vec3(0.0);
    } else if (_bestPull > 0.01) {
      vec3 _advW = vec3(_treePullDir.x * _bestPull, _treeLift, _treePullDir.y * _bestPull);
      transformed += (transpose(im3) * _advW) * vec3(isc2, 1.0 / max(dot(im3[1], im3[1]), 1e-4), isc2);
    }
  }
}`;
// Leaves brown then char with fluence; bark blackens. Lit like any albedo.
export const TREE_BLAST_FRAG = `
{
  float _s = smoothstep(0.0, 0.4, vTreeScorch);
  float _lum = dot(diffuseColor.rgb, vec3(0.3333));
  vec3 _burnt = mix(vec3(0.45, 0.29, 0.13), vec3(0.06, 0.05, 0.045), smoothstep(0.5, 0.95, vTreeScorch));
  diffuseColor.rgb = mix(diffuseColor.rgb, _burnt * (0.6 + 1.4 * _lum), _s);
}`;

// Stamp once AFTER merging. Don't retain per-part arrays or route new meshes
// through the CPU picking fallback (which treats aMeta as raycastable).
export function stampDamageOwners(merged, parts) {
  let max = -1;
  for (const g of parts) if (Number.isInteger(g.userData.fid)) max = Math.max(max, g.userData.fid);
  if (!(max >= 0)) return;
  // indexStaticTriangles accepts byte/float attributes, not Uint16. Missing
  // components read as zero, also allowing a scalar owner on overview meshes.
  const stride = max < 255 ? 1 : max < 65535 ? 2 : 3;
  const ids = new Uint8Array(merged.attributes.position.count * stride);
  let i = 0;
  for (const g of parts) {
    const end = i + g.attributes.position.count * stride;
    const id = (g.userData.fid ?? -1) + 1;
    if (Number.isInteger(id) && id > 0) {
      for (; i < end; i += stride) {
        ids[i] = id;
        if (stride >= 2) ids[i + 1] = id >> 8;
        if (stride >= 3) ids[i + 2] = id >> 16;
      }
    }
    i = end;
  }
  merged.setAttribute('aDamageId', new THREE.BufferAttribute(ids, stride));
}

// Vertex-stage lookup for the earthquake sway (crater-shader.js QUAKE_GLSL):
// the spatial pages only, so any building geometry finds its owner's class
// and state by world position, plus exact constant per-building fid so
// neighbouring towers oscillate out of phase with zero floor tearing.
// Declared before QUAKE_GLSL in the source.
const vertexLookup = `
#define QK_SWAY_CLASS
uniform sampler2D uDamageAtlas;
uniform vec4 uDamageGrid;
uniform bool uDamageOn;
uniform vec4 uDamageBlast[4];
uniform int uDamageBlastN;
uniform vec4 uDamageFront[4];
uniform vec4 uBlastDir[4];
float gQkBuildingId = 0.0;
vec4 qkDamageFetchV(int i) {
  return floor(texelFetch(uDamageAtlas, ivec2(i % ${WIDTH}, i / ${WIDTH}), 0) * 255.0 + 0.5);
}
vec4 qkDamageV(vec2 xz) {
  if (!uDamageOn) return vec4(0.0);
  ivec2 p = ivec2(floor((xz - uDamageGrid.xy) / ${CELL}.0));
  if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p / 16, ivec2(uDamageGrid.zw)))) return vec4(0.0);
  int key = ${FID_PAGES} + p.x / 16 + p.y / 16 * int(uDamageGrid.z);
  int off = int(dot(qkDamageFetchV(key).rgb, vec3(1.0, 256.0, 65536.0)));
  return off == 0 ? vec4(0.0) : qkDamageFetchV(off * 256 + p.x % 16 + (p.y % 16) * 16);
}
`;

// Shared by the standing stump, released section, cap and depth passes.
export const FRACTURE_EDGE_GLSL = `
float fractureNoise(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// Debris settles in mounds, not in grid cells: two octaves of smooth value
// noise (about 9 m and 3.5 m) so a collapsed block reads as a heap with
// slumped flanks. A floor() grid here drew 2 m checkerboards of stubs.
float fractureValue(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = fractureNoise(i), b = fractureNoise(i + vec2(1.0, 0.0));
  float c = fractureNoise(i + vec2(0.0, 1.0)), d = fractureNoise(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fractureChip(vec2 xz) { return fractureValue(xz * 0.9 + 11.7); }
float fractureCoarse(vec2 xz) {
  return clamp(0.68 * fractureValue(xz * 0.11) + 0.32 * fractureValue(xz * 0.29 + 7.3), 0.0, 1.0);
}
float fractureLift(float state, float coarse, float chip, bool spatial) {
  if (state < 1.5) return 0.0;
  if (state < 3.5) return (0.82 * coarse + 0.18 * chip) * (state - 1.0) * 0.58;
  return spatial ? 0.0 : smoothstep(0.28, 0.72, coarse) * (0.4 + 3.2 * coarse) + 0.18 * chip;
}`;

const lookup = `
#define DAMAGE_ENVELOPE
uniform sampler2D uDamageAtlas;
uniform vec4 uDamageGrid;
uniform bool uDamageOn;
uniform vec4 uDamageBlast[4];
uniform int uDamageBlastN;
uniform vec4 uDamageFront[4];
flat varying float vDamageId;
// Written by a facade shader that knows its glazing (building-mat.js).
float gDamageWin = 0.0, gDamageFacade = 0.0;
vec4 gDamageCell = vec4(0.0);
vec4 damageFetch(int i) {
  return floor(texelFetch(uDamageAtlas, ivec2(i % ${WIDTH}, i / ${WIDTH}), 0) * 255.0 + 0.5);
}
bool damageSpatial;
vec4 damageCell(int key, int cell) {
  vec3 page = damageFetch(key).rgb;
  int off = int(dot(page, vec3(1.0, 256.0, 65536.0)));
  return off == 0 ? vec4(0.0) : damageFetch(off * 256 + cell);
}
vec4 damageSpatialAt(vec2 xz) {
  damageSpatial = true;
  ivec2 p = ivec2(floor((xz - uDamageGrid.xy) / ${CELL}.0));
  if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p / 16, ivec2(uDamageGrid.zw)))) return vec4(0.0);
  return damageCell(${FID_PAGES} + p.x / 16 + p.y / 16 * int(uDamageGrid.z), p.x % 16 + (p.y % 16) * 16);
}
vec4 damageAt(vec2 xz) {
  damageSpatial = false;
  if (vDamageId > 0.5) {
    int fid = int(vDamageId) - 1;
    vec4 d = damageCell(fid / 256, fid % 256);
    // An ensemble owner breaks patch by patch: follow the spatial cells.
    if (d.b > 4.5) return damageSpatialAt(xz);
    // An owner the simulation never registered still goes down with the
    // ground under it inside a flattened zone (state 6), and nowhere else:
    // an untouched ruko must not take its neighbour's fringe.
    if (d.b < 0.5) { vec4 s = damageSpatialAt(xz); return s.b > 5.5 ? s : d; }
    // Inside a flattened zone the ground-level cut wins over a registered
    // owner's own (higher) break: no snapped tower stub left standing.
    if (d.b > 1.5) {
      vec4 s = damageSpatialAt(xz);
      if (s.b > 5.5 && s.r + 256.0 * s.g < d.r + 256.0 * d.g) return s;
    }
    return d;
  }
  return damageSpatialAt(xz);
}
${FRACTURE_EDGE_GLSL}
float fractureAt(vec3 p) {
#ifdef DISASTER_GHOST
  return 0.0;
#endif
  if (!uDamageOn) return 0.0;
  vec4 d = damageAt(p.xz);
  if (d.b > 5.5) d.b = 4.0;
  gDamageCell = d;
  if (d.b < 0.5) return 0.0;
  vec2 xz = p.xz + mod(d.a, 64.0);
  float coarse = fractureCoarse(xz);
  // Smooth ~1.1 m chips, identical in the colour and shadow passes: a
  // 0.26 m cell grid aliased in the shadow map as cascades re-fit on zoom,
  // so the shadow of every broken top crawled.
  float chip = fractureChip(xz);
  float cut = (d.r + 256.0 * d.g) / 64.0 - 128.0;
  float rim = 0.0;
  if (d.b > 1.5) {
    // Broken wall stubs and released sections share one boundary.
    cut += fractureLift(d.b, coarse, chip, damageSpatial);
    if (p.y > cut) discard;
    rim = 1.0 - smoothstep(0.0, 1.9 + coarse, cut - p.y);
  }
  // Only the torn edge is dirty: broken concrete, exposed rebar, dust caught
  // on the fracture. The standing facade keeps its own material and keeps
  // answering the time of day; damage reads as form (lost floors, falling
  // sections, their dust and rubble). No per-pixel window or roof-course
  // patterns: a screen-derivative normal and a noise grid flicker under
  // motion and TAA, and a dark square is not a broken window.
  float soot = rim * (0.34 + 0.18 * coarse + 0.06 * chip);
  return soot;
}
// The envelope answers the blast face by face, before any floor fails:
// the wall facing the source takes the reflected pressure, so its glazing
// goes first, then its cladding tears off and shows the slab edges and
// frame; the lee wall keeps most of its glass until the frame itself is
// hurt. Windows are the facade's own panes (gDamageWin), so a blown bay
// is a real opening onto a dark gutted floor, never a painted square.
// Cells are bay-sized in world space and fade to their mean once a cell
// is under a few pixels, so nothing shimmers at overview.
#ifndef DAMAGE_ROLE
#define DAMAGE_ROLE 2
#endif
// A flattened block is a debris field, whatever it was built from: the
// stump and heap take a mixed rubble albedo (crushed concrete, brick,
// char, settled ash) lit by the light the surface actually receives, so it
// still follows the sun, the sky and the night instead of keeping a glass
// or tile finish down to the ground.
vec3 rubbleAt(vec3 col, vec3 albedo, vec3 p) {
  vec4 d = gDamageCell;
  if (d.b < 3.5 || d.b > 4.5) return col;
  float irr = min(3.0, dot(col, vec3(0.299, 0.587, 0.114)) / max(0.06, dot(albedo, vec3(0.299, 0.587, 0.114))));
  float m = fractureValue(p.xz * 0.45 + mod(d.a, 64.0)), n = fractureValue(p.xz * 1.7 + 3.1);
  vec3 rub = mix(vec3(0.46, 0.43, 0.39), vec3(0.42, 0.27, 0.19), smoothstep(0.55, 0.8, m));
  rub = mix(rub, vec3(0.09, 0.08, 0.07), smoothstep(0.62, 0.9, n) * 0.7);
  rub = mix(rub, vec3(0.55, 0.5, 0.44), (1.0 - smoothstep(0.05, 0.35, n)) * 0.5);
  vec3 outC = mix(col, rub * irr, 0.9);
  // Smouldering and inner-core charring: inside a nuclear burst's core the
  // flattened wreckage is soot-blackened and keeps burning in scattered pockets.
  float ember = 0.0, nukeChar = 0.0;
  for (int bi = 0; bi < 4; bi++) {
    if (bi >= uDamageBlastN) break;
    vec4 B = uDamageBlast[bi], Fr = uDamageFront[bi];
    if (Fr.z < 0.95) continue;
    float rN = length(p.xz - B.xy) / max(1.0, B.z);
    nukeChar = max(nukeChar, 1.0 - smoothstep(0.18, 0.52, rN));
    float q = length(p.xz - B.xy) / max(1.0, B.w);
    ember = max(ember, (1.0 - smoothstep(0.15, 0.8, q)) * smoothstep(3.0, 25.0, Fr.w) * exp(-Fr.w / 600.0)
      * (0.65 + 0.35 * sin(Fr.w * 1.7 + m * 31.0)));
  }
  outC = mix(outC, outC * vec3(0.28, 0.25, 0.23), nukeChar * (0.65 + 0.35 * m));
  float pocket = smoothstep(0.74, 0.93, fractureValue(p.xz * 0.85 + 7.7)) * smoothstep(0.3, 0.7, n);
  return outC + vec3(2.2, 0.55, 0.09) * ember * pocket;
}
vec3 envelopeAt(vec3 col, vec3 p, vec3 nW) {
  vec4 d = gDamageCell;
#if DAMAGE_ROLE == 0
  return col;
#endif
#if DAMAGE_ROLE == 4
  if (gDamageFacade < 0.5) return col;
#elif DAMAGE_ROLE == 1
  gDamageWin = 1.0;
#else
  gDamageWin = 0.0;
#endif
  if (d.b < 0.5 || d.b > 4.5 || uDamageBlastN == 0 || abs(nW.y) > 0.5) return col;
  vec2 n = normalize(nW.xz);
  float best = 1e9; vec2 src = vec2(0.0); vec4 B = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    if (i >= uDamageBlastN) break;
    float r = length(uDamageBlast[i].xy - p.xz) / max(1.0, uDamageBlast[i].z);
    if (r < best) { best = r; B = uDamageBlast[i]; }
  }
  vec2 to = B.xy - p.xz;
  float dist = length(to);
  float face = dot(n, to / max(1.0, dist));
  float front = smoothstep(-0.15, 0.55, face);
  float state = d.b;
  float glassK = front * (state < 1.5 ? 0.62 : state < 2.5 ? 0.9 : 1.0) + (1.0 - front) * (state < 1.5 ? 0.04 : state < 2.5 ? 0.3 : 0.62);
  float cladK = front * (state < 1.5 ? 0.0 : state < 2.5 ? 0.42 : 0.8) + (1.0 - front) * (state < 2.5 ? 0.0 : 0.2);
  vec2 t = vec2(-n.y, n.x);
  float along = dot(p.xz, t);
  float seedK = mod(d.a, 64.0) * 7.31;
  vec2 bay = floor(vec2(along / 3.1, p.y / 3.4));
  vec2 slab = floor(vec2(along / 6.2, p.y / 6.8));
  float hBay = fractureNoise(bay + seedK), hSlab = fractureNoise(slab * 1.7 + seedK + 19.0);
  float px = length(fwidth(p));
  float lod = smoothstep(0.7, 2.2, px);
#if DAMAGE_ROLE == 3
  // Signage faces the street and the street faces the blast: a fascia
  // sign or lightbox on the loaded side is ripped off whole.
  if (fractureNoise(floor(vec2(along, p.y) / 7.0) + seedK) < front * min(1.0, 0.55 + 0.3 * state)) discard;
  return col;
#endif
  float blown = mix(step(hBay, glassK), glassK, lod) * gDamageWin;
  // Jagged shards stay in the frame of a blown pane: sparse 0.7 m chips
  // keep their glass, so the opening has a torn edge rather than a mask.
  float shard = step(0.9, fractureNoise(floor(vec2(along, p.y) * 1.4) + seedK)) * (1.0 - smoothstep(0.25, 0.7, px));
  blown *= 1.0 - shard;
  float strip = mix(step(hSlab, cladK), cladK, lod) * (1.0 - gDamageWin);
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  // Gutted interior: the room behind the pane, no glass, no lit lamps.
  // The ceiling slab shades the room; light reaches the floor by the sill.
  float room = 0.55 + 0.45 * (1.0 - smoothstep(0.1, 0.85, fract(p.y / 3.4)));
  vec3 hole = (col * vec3(0.12, 0.10, 0.085) + lum * vec3(0.015, 0.012, 0.01)) * room;
  // Bare structure: grey concrete with the floor slab edge as a dark course.
  float edge = 1.0 - smoothstep(0.0, 0.45, abs(fract(p.y / 3.4) - 0.5) * 3.4 - 1.25);
  vec3 bare = lum * vec3(0.86, 0.83, 0.78) * (1.0 - 0.45 * edge * (1.0 - lod));
  col = mix(col, hole, blown);
  col = mix(col, bare, strip);
  // Thermal pulse: the lit side chars inside the thermal radius.
  float burn = front * clamp(1.0 - dist / max(1.0, B.w), 0.0, 1.0);
  col *= 1.0 - 0.5 * burn * burn * (1.0 - blown);
  return col;
}`;

export function installDamageShader(ctx, sh, role = DAMAGE_ROLE.shell) {
  Object.assign(sh.uniforms, damageUniforms(ctx));
  // GB and bespoke setMeta geometry already carry FT.x. Absent attributes
  // read (0,0,0,1); unlike that sentinel, fid zero is a valid owner.
  const meta = sh.vertexShader.includes('attribute vec4 aMeta;') ? '' : 'attribute vec4 aMeta;';
  sh.vertexShader = `${meta}
    attribute vec3 aDamageId;
    flat varying float vDamageId;
    ${vertexLookup}
  ` + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    vDamageId = aMeta == vec4(0.0, 0.0, 0.0, 1.0) ? dot(aDamageId, vec3(1.0, 256.0, 65536.0)) : aMeta.x + 1.0;
    gQkBuildingId = vDamageId;`);
  // installCraterShader supplies the depth world position as well.
  const wp = sh.fragmentShader.includes('varying vec3 vWPos;') ? 'vWPos' : 'vCutWorld';
  // After the crater uniforms, so a damaged cell can find the blast side.
  sh.fragmentShader = sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, m => `#define DAMAGE_ROLE ${role | 0}\n` + lookup + '\n' + m)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float fracture = fractureAt(${wp});`)
    .replace('#include <opaque_fragment>', `
      #if defined(STANDARD)
      // The torn edge is a band on the walls; a roof or slab lying at the
      // cut keeps its finish instead of taking the noise as a speckle.
      fracture *= 1.0 - 0.85 * smoothstep(0.55, 0.9, abs(inverseTransformDirection(nonPerturbedNormal, viewMatrix).y));
      #endif
      outgoingLight *= mix(vec3(1.0), vec3(0.10, 0.073, 0.058), fracture);
      #if defined(STANDARD) || defined(PHONG) || defined(LAMBERT) || defined(TOON)
      outgoingLight = envelopeAt(outgoingLight, ${wp}, inverseTransformDirection(nonPerturbedNormal, viewMatrix));
      outgoingLight = rubbleAt(outgoingLight, diffuseColor.rgb, ${wp});
      #endif
      #include <opaque_fragment>`);
}
