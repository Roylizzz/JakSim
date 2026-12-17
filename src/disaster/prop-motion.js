// The idle VAO has no motion buffer. WebGL supplies (0,0,0,1) for it.
export function installPropMotion(ctx, shader) {
  shader.uniforms.uPropTime = ctx.propTime ??= { value: 0 };
  shader.vertexShader = `
    attribute vec4 aPropFall;
    attribute vec4 aPropSpin;
    uniform float uPropTime;
    vec3 spinProp(vec3 v) {
      vec4 q = normalize(aPropSpin);
      return v + 2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);
    }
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
      // Flex out from the pivot, then return to neutral exactly where
      // the original mesh hands off to the rigid body or hinge animation.
      if (aPropFall.z < 0.) {
        float phase = clamp((uPropTime + aPropFall.z + 1.) / max(.001, aPropFall.w), 0., 1.);
        return sin(3.14159265 * phase);
      }
      float t = max(0.,uPropTime-aPropFall.z);
      if (t < .6) return t*t/.36;
      float bounce = clamp((t-.6)/.32,0.,1.);
      return 1.-.11*abs(sin(6.283185*bounce))*(1.-bounce)*(1.-bounce);
    }
  ` + shader.vertexShader
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      if (aPropFall.w < -99999.) objectNormal = spinProp(objectNormal);
      else if (dot(aPropFall.xy,aPropFall.xy) > .0001) objectNormal = rotateProp(objectNormal, fallProgress());`)
    .replace('#include <project_vertex>', `
      #ifndef USE_INSTANCING
        if (aPropFall.w < -99999.) {
          if (aPropFall.y <= -900.0) {
            transformed = vec3(0.0);
          } else {
            vec3 origin = aStrAnchor.xyz * vec3(.25,.05,.25);
            transformed = origin + spinProp(transformed-origin) + aPropFall.xyz;
          }
        } else if (dot(aPropFall.xy,aPropFall.xy) > .0001) {
          vec3 pivot = aStrAnchor.xyz * vec3(.25,.05,.25);
          float progress = fallProgress();
          transformed = pivot + rotateProp(transformed - pivot, progress);
          if (aPropFall.z >= 0.) transformed.y += progress * aPropFall.w;
        }
      #endif
      #include <project_vertex>`);
}
