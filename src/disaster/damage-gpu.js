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
// Share of openings blown in, by envelope class, for an exposed wall at
// state 1 and at state 2+. Leeward walls lose a third as many.
export const BLOWN = [[0.22, 0.6], [0.62, 0.92], [0.3, 0.7], [0.12, 0.45]];


export function damageUniforms(ctx) {
  return ctx.damageUniforms ??= {
    uDamageAtlas: { value: null },
    uDamageGrid: { value: new THREE.Vector4() },
    uDamageOn: { value: false },
  };
}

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

const lookup = `
uniform sampler2D uDamageAtlas;
uniform vec4 uDamageGrid;
uniform bool uDamageOn;
flat varying float vDamageId;
vec4 damageFetch(int i) {
  return floor(texelFetch(uDamageAtlas, ivec2(i % ${WIDTH}, i / ${WIDTH}), 0) * 255.0 + 0.5);
}
vec4 damageAt(vec2 xz) {
  int key, cell;
  if (vDamageId > 0.5) {
    int fid = int(vDamageId) - 1;
    key = fid / 256;
    cell = fid % 256;
  } else {
    ivec2 p = ivec2(floor((xz - uDamageGrid.xy) / ${CELL}.0));
    if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p / 16, ivec2(uDamageGrid.zw)))) return vec4(0.0);
    key = ${FID_PAGES} + p.x / 16 + p.y / 16 * int(uDamageGrid.z);
    cell = p.x % 16 + (p.y % 16) * 16;
  }
  vec3 page = damageFetch(key).rgb;
  int off = int(dot(page, vec3(1.0, 256.0, 65536.0)));
  return off == 0 ? vec4(0.0) : damageFetch(off * 256 + cell);
}
float fractureNoise(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float fractureAt(vec3 p) {
#ifdef DISASTER_GHOST
  return 0.0;
#endif
  if (!uDamageOn) return 0.0;
  vec4 d = damageAt(p.xz);
  if (d.b < 0.5) return 0.0;
  vec2 blast = vec2(0.0);
#ifdef JAKSIM_CRATER_CUT
  // The strongest excavation (r^2/d^2) sets the blast side. Damaged cells only.
  float best = 0.0;
  for (int ci = 0; ci < uCraterCount; ci++) {
    vec4 c = uCraterCuts[ci];
    vec2 q = p.xz - c.xy;
    float k = 1.0 / (c.z * c.z * max(1.0, dot(q, q)));
    if (k > best) { best = k; blast = c.xy; }
  }
#endif
  float cls = floor(d.a / 64.0);
  vec2 xz = p.xz + mod(d.a, 64.0);
  float coarse = fractureNoise(floor(xz * 0.56));
  float chip = fractureNoise(floor(xz * 3.8));
  float cut = (d.r + 256.0 * d.g) / 64.0 - 128.0;
  float rim = 0.0;
  if (d.b > 1.5) {
    // Torn wall stubs rise from the unsupported floor, not below it: the
    // exposed slab and members in fracture-geometry start at exactly cutY.
    if (d.b < 3.5) cut += (0.82 * coarse + 0.18 * chip) * (d.b - 1.0) * 0.58;
    if (p.y > cut) discard;
    rim = 1.0 - smoothstep(0.0, 1.9 + coarse, cut - p.y);
  }
  float bay = fractureNoise(floor(vec2(xz.x + xz.y, p.y) / vec2(2.6, 3.3)));
  // Only the torn edge is dirty: broken concrete, exposed rebar, dust caught
  // on the fracture. The standing facade keeps its own material and keeps
  // answering the time of day and the weather; damage reads as form (lost
  // floors, blown openings, falling sections and their dust), never as a
  // building painted dark.
  float soot = rim * (0.34 + 0.18 * bay + 0.06 * chip);
  // Openings blown in: dark voids on a 2.6 m bay x 3.3 m storey grid, most
  // on the walls facing the blast. Walls only; roofs of light construction
  // lose sheets instead.
  vec3 n = normalize(cross(dFdx(p), dFdy(p)));
  float facing = length(blast) > 0.0 ? dot(n.xz, normalize(blast - p.xz)) : 0.0;
  vec2 g = vec2((abs(n.x) > abs(n.z) ? xz.y : xz.x), p.y) / vec2(2.6, 3.3);
  vec2 f = fract(g);
  float cell = fractureNoise(floor(g) + 17.0 * cls);
  float share = cls < 0.5 ? (d.b > 1.5 ? ${BLOWN[0][1]} : ${BLOWN[0][0]})
    : cls < 1.5 ? (d.b > 1.5 ? ${BLOWN[1][1]} : ${BLOWN[1][0]})
    : cls < 2.5 ? (d.b > 1.5 ? ${BLOWN[2][1]} : ${BLOWN[2][0]})
    : (d.b > 1.5 ? ${BLOWN[3][1]} : ${BLOWN[3][0]});
  share *= facing > 0.2 ? 1.0 : 0.33;
  float frame = cls > 0.5 && cls < 1.5 ? 0.06 : 0.2;
  bool wall = abs(n.y) < 0.35;
  bool opening = all(greaterThan(f, vec2(frame, frame * 1.3))) && all(lessThan(f, vec2(1.0 - frame, 1.0 - frame * 0.9)));
  if (wall && opening && cell < share) return 0.985;
  // Torn roofing on light construction: pitched tile or sheet roofs lose
  // courses along the slope. A flat slab (dak beton) does not strip.
  if (!wall && n.y > 0.5 && n.y < 0.97 && cls > 1.5 && cls < 2.5) {
    vec2 down = normalize(n.xz);
    vec2 course = vec2(dot(xz, vec2(-down.y, down.x)) / 2.4, dot(xz, down) / 0.9);
    if (fractureNoise(floor(course)) < (d.b > 1.5 ? 0.5 : 0.24)) return 0.9;
  }
  return soot;
}`;

export function installDamageShader(ctx, sh) {
  Object.assign(sh.uniforms, damageUniforms(ctx));
  // GB and bespoke setMeta geometry already carry FT.x. Absent attributes
  // read (0,0,0,1); unlike that sentinel, fid zero is a valid owner.
  const meta = sh.vertexShader.includes('attribute vec4 aMeta;') ? '' : 'attribute vec4 aMeta;';
  sh.vertexShader = `${meta}
    attribute vec3 aDamageId;
    flat varying float vDamageId;
  ` + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    vDamageId = aMeta == vec4(0.0, 0.0, 0.0, 1.0) ? dot(aDamageId, vec3(1.0, 256.0, 65536.0)) : aMeta.x + 1.0;`);
  // installCraterShader supplies the depth world position as well.
  const wp = sh.fragmentShader.includes('varying vec3 vWPos;') ? 'vWPos' : 'vCutWorld';
  // After the crater uniforms, so a damaged cell can find the blast side.
  sh.fragmentShader = sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, m => lookup + '\n' + m)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float fracture = fractureAt(${wp});`)
    .replace('#include <opaque_fragment>', `
      outgoingLight *= mix(vec3(1.0), vec3(0.10, 0.073, 0.058), fracture);
      #include <opaque_fragment>`);
}
