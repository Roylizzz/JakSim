// The idle VAO has no motion buffer. WebGL supplies (0,0,0,1) for it.
export function installPropMotion(ctx, shader) {
  shader.uniforms.uPropTime = ctx.propTime ??= { value: 0 };
  shader.vertexShader = `
    attribute vec4 aPropFall;
    uniform float uPropTime;
    vec3 rotateProp(vec3 v, float progress) {
      float angle = length(aPropFall.xy);
      vec2 axis = aPropFall.xy / angle;
      float c = cos(angle * progress), s = sin(angle * progress);
      float along = dot(v.xz, axis);
      v.xz += axis * ((c - 1.) * along + s * v.y);
      v.y = c * v.y - s * along;
      return v;
    }
    float fallProgress() {
      float t = clamp((uPropTime - aPropFall.z) * 1.65, 0., 1.);
      return t * t * (2. - t);
    }
  ` + shader.vertexShader
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      if (dot(aPropFall.xy,aPropFall.xy) > .0001) objectNormal = rotateProp(objectNormal, fallProgress());`)
    .replace('#include <project_vertex>', `
      #ifndef USE_INSTANCING
        if (dot(aPropFall.xy,aPropFall.xy) > .0001) {
          vec3 pivot = aStrAnchor.xyz * vec3(.25,.05,.25);
          float progress = fallProgress();
          transformed = pivot + rotateProp(transformed - pivot, progress);
          transformed.y += progress * aPropFall.w;
        }
      #endif
      #include <project_vertex>`);
}
