// Keep boot shaders and the lazy simulation on the same uniform objects.
// Do not consume another sampler in the mobile ground pass.
export const MAX_CRATERS = 32;
export function craterUniforms(ctx) {
  return ctx.craterUniforms ??= {
    uCraterCount: { value: 0 },
    uCraterCeiling: { value: 2.2 },
    uCraterBox: { value: new Float32Array(4) },
    uCraterCuts: { value: new Float32Array(MAX_CRATERS * 4) },
  };
}

export function installCraterShader(ctx, sh) {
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
  ` + sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, `$&
    float craterEdge = 2.0;
    vec2 craterDelta = vec2(0.0);
    vec3 cutPos = ${world ? 'vWPos' : 'vCutWorld'};
    if (uCraterCount > 0 && cutPos.y < uCraterCeiling && cutPos.y > -42.0 &&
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
