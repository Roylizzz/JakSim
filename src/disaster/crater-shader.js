// Keep boot shaders and the lazy simulation on the same uniform objects.
// Do not consume another sampler in the mobile ground pass.
export const MAX_CRATERS = 32;
// Absolute height of the excavated column, above Jakarta's highest DEM ground
// and below the aviation layer.
export const CRATER_COLUMN_TOP = 180;
export function craterUniforms(ctx) {
  return ctx.craterUniforms ??= {
    uCraterCount: { value: 0 },
    uCraterCeiling: { value: 2.2 },
    uCraterBox: { value: new Float32Array(4) },
    uCraterCuts: { value: new Float32Array(MAX_CRATERS * 4) },
  };
}

// Felled poles and cut feeders black out the district well inside the swept
// zone (reach is ~5.3 crater radii for every size). Battery-lit actors keep
// their lights: pass { power: false } for vehicles, people and aircraft.
export const BLACKOUT_RADII = 4.5;

export function installCraterShader(ctx, sh, { power = true } = {}) {
  if (sh.fragmentShader.includes('uniform int uCraterCount;')) return;
  Object.assign(sh.uniforms, craterUniforms(ctx));
  const world = sh.fragmentShader.includes('varying vec3 vWPos;');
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
    ${world ? '' : 'varying vec3 vCutWorld;'}
    uniform int uCraterCount;
    uniform float uCraterCeiling;
    uniform vec4 uCraterBox;
    uniform vec4 uCraterCuts[${MAX_CRATERS}];
    #define JAKSIM_CRATER_CUT
    float craterPower(vec3 p) {
      float power = 1.0;
      for (int ci = 0; ci < uCraterCount; ci++) {
        vec4 c = uCraterCuts[ci];
        power = min(power, smoothstep(${(BLACKOUT_RADII - 0.6).toFixed(1)}, ${BLACKOUT_RADII.toFixed(1)}, length(p.xz - c.xy) * c.z));
      }
      return power;
    }
  ` + sh.fragmentShader.replace(/(vec3 outgoingLight = [^;]*?)totalEmissiveRadiance;/,
      power ? `$1totalEmissiveRadiance * craterPower(${world ? 'vWPos' : 'vCutWorld'});` : '$&')
    .replace(/void\s+main\s*\(\s*\)\s*\{/, `$&
    float craterEdge = 2.0;
    vec2 craterDelta = vec2(0.0);
    vec3 cutPos = ${world ? 'vWPos' : 'vCutWorld'};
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
        if (edge < 1.04) discard;
        if (edge < craterEdge) { craterEdge = edge; craterDelta = d; }
      }
    }`);
}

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
