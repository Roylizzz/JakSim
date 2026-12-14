const shared = /* glsl */`
uniform highp sampler3D volume;
uniform float clock;
flat varying vec4 vFx;
varying vec3 vPos;
varying vec3 vNormal;
varying vec2 vUv;
varying float vFacing;
float field(vec3 p) { return textureLod(volume, p / 32.0, 0.0).r; }
`;

export const vertexShader = /* glsl */`
${shared}
attribute vec4 origin;
attribute vec4 motion;
attribute vec4 effect;
uniform float ppm;

vec3 spin(vec3 v, vec3 axis, float angle) {
  float c = cos(angle);
  return c * v + sin(angle) * cross(axis, v) + (1.0 - c) * dot(axis, v) * axis;
}

void main() {
  vFx = effect;
  vUv = uv;
  vPos = position;
  vNormal = normal;
  vFacing = motion.w;
  int kind = int(effect.x);
  vec3 centre = origin.xyz;
  float r = origin.w;
  vec4 eye = viewMatrix * vec4(centre, 1.0);
  if (kind == 6 || kind == 7) {
    vec3 dir = normalize(motion.xyz + vec3(0.0, -0.0001, 0.0));
    vec3 world;
    if (kind == 6) {
      vec3 axis = normalize(vec3(cos(effect.w * 31.0), 0.47, sin(effect.w * 31.0)));
      world = spin(position, axis, motion.w);
      vNormal = spin(normal, axis, motion.w);
      vFacing = dot(dir, normalize(world));
    } else {
      vec3 side = normalize(cross(dir, abs(dir.x) < 0.88 ? vec3(1,0,0) : vec3(0,0,1)));
      mat3 frame = mat3(side, dir, cross(side, dir));
      vec3 p = position;
      float wake = max(-p.y, 0.0);
      p.xz *= 1.0 + (field(p + vec3(0, clock * 6.0, 0)) - 0.5) * 0.075 * wake;
      p.xz += vec2(sin(clock * 7.0 + p.y), cos(clock * 5.0 + p.y)) * wake * wake * 0.006;
      world = frame * p;
      vNormal = frame * normal;
    }
    eye = viewMatrix * vec4(centre + world * r, 1.0);
  } else if (kind == 8) {
    float a = motion.x + motion.y * uv.x;
    float crest = sin(3.141593 * uv.y);
    centre.xz += vec2(cos(a), sin(a)) * (r + (uv.y - 0.75) * motion.w);
    centre.y = mix(centre.y, motion.z, uv.x) + 0.37 + motion.w * crest * 0.43;
    vPos = centre;
    eye = viewMatrix * vec4(centre, 1.0);
  } else if (kind >= 4) {
    vec2 vel = (mat3(viewMatrix) * motion.xyz).xy;
    float speed = length(vel);
    vec2 axis = speed > 0.001 ? vel / speed : vec2(0.0, 1.0);
    float width = max(r, 0.57 / max(0.1, ppm));
    eye.xy += vec2(axis.y, -axis.x) * position.x * width +
      axis * (position.y * width + (position.y - 1.0) * speed * 0.031);
  } else if (kind == 3) {
    float flicker = 0.88 + 0.12 * sin(clock * 8.0 + effect.w * 37.0);
    r *= sqrt(effect.y) * flicker;
    vec3 rise = mat3(viewMatrix) * vec3(motion.x * 0.053, 1.37, motion.z * 0.053);
    vec2 axis = length(rise.xy) > 0.001 ? normalize(rise.xy) : vec2(0.0, 1.0);
    eye.xyz += rise * r * 0.7;
    eye.xy += r * (vec2(axis.y, -axis.x) * position.x + axis * position.y * (0.85 + length(rise.xy) * 0.74));
  } else {
    eye.xy += position.xy * r * (0.74 + 2.5 * sqrt(effect.z));
  }
  gl_Position = projectionMatrix * eye;
}
`;

export const fragmentShader = /* glsl */`
${shared}
uniform vec3 sunDir;
uniform vec3 sunCol;
uniform vec3 skyCol;

vec4 stone() {
  vec3 n = normalize(vNormal);
  float heat = vFx.y;
  float bow = smoothstep(-0.4, 1.0, vFacing);
  vec3 p = vPos * 4.3 + vFx.w * 17.0;
  float grain = field(p * 11.0);
  float pores = field(p * 3.9);
  float warp = (pores - 0.5) * 0.63;
  float vein = abs(field(p + warp) - 0.47);
  float branch = abs(field(p * 1.86 + warp) - 0.5) + 0.11 * vein;
  float d = min(vein, branch + 0.017);
  float aa = clamp(fwidth(d) * 0.42, 0.008, 0.042);
  float crack = 1.0 - smoothstep(0.003, 0.02 + aa, d);
  float occlusion = clamp(1.0 - 4.2 * vUv.x + 4.0 * vUv.y, 0.24, 1.0);
  float crust = (0.36 + grain * 0.86 + pores * 0.46) * occlusion;
  vec3 rock = vec3(0.092, 0.067, 0.058) * crust * (skyCol + sunCol * max(0.0, dot(n, sunDir)));
  float pulse = field(p * 0.63 + vec3(0.0, clock * 0.9, 0.0));
  float molten = heat * (0.25 + 0.75 * bow) * (0.53 + pulse);
  float rind = pow(bow, 4.0) * (0.09 + pores * 0.55) + vUv.y * 4.2;
  rock += vec3(2.1, 0.095, 0.009) * molten * (exp(-16.0 * d) * 0.27 + rind);
  rock += vec3(4.0, 1.15, 0.12) * crack * molten * molten;
  return vec4(rock, 1.0);
}

vec4 plasma() {
  float rim = pow(max(0.0, 1.0 - abs((mat3(viewMatrix) * normalize(vNormal)).z)), 2.0);
  vec3 q = vPos * vec3(4.0, 1.26, 4.0);
  q.y += clock * 8.0;
  float stream = field(q) * 0.67 + field(q * 2.7) * 0.33;
  float bow = smoothstep(-0.75, 0.9, vPos.y);
  float tail = smoothstep(-7.85, -3.0, vPos.y);
  float collar = smoothstep(1.28, 1.67, length(vPos.xz)) * (0.37 + stream);
  float ribbons = smoothstep(0.35, 0.82, stream) * (1.0 - bow);
  vec3 ion = vec3(0.38, 1.05, 2.4) * collar;
  ion += vec3(3.2, 0.4, 0.027) * (0.09 + ribbons * 0.57 + rim * 0.3);
  ion += vec3(4.3, 2.0, 0.69) * (rim + 0.12) * bow;
  return vec4(ion * vFx.y * tail * (0.31 + 0.69 * rim), 0.0);
}

uniform int chordSteps;
vec4 cloud(vec2 uv, float chord, int kind) {
  // Integrate a camera chord in a world-oriented, advecting density field.
  // Offset samples toward the sun estimate optical depth inside each eddy.
  float t = vFx.z;
  vec3 centre = vec3(23.1, 16.4, 9.3) * vFx.w;
  centre.y -= vFacing * 0.66;
  mat3 basis = transpose(mat3(viewMatrix));
  vec3 local = basis * vec3(uv, 0.0);
  vec3 ray = basis[2] * chord;
  float mass = 0.0, light = 0.0;
  float stride = 2.0 / float(chordSteps);
  for (int i = 0; i < chordSteps; i++) {
    vec3 p = local + ray * (1.0 - (float(i) + 0.5) * stride);
    vec3 q = centre + p * (1.76 + t);
    float f = 0.7 * field(q) + 0.3 * field(q * 2.83 + vFacing * 0.19);
    float density = 2.0 * stride * smoothstep(0.21, 0.74, f + 0.29 - dot(p,p) * 0.65);
    float cover = field(q + sunDir * 0.78) * max(0.0, 0.84 - dot(p, sunDir));
    mass += density;
    light += density * exp(-3.9 * cover);
  }
  vec3 colour = kind == 2 ? vec3(0.77,0.89,0.96) :
    (kind == 1 ? vec3(0.51,0.38,0.26) : mix(vec3(0.072,0.062,0.063), vec3(0.34), t));
  colour *= skyCol + sunCol * light / max(mass, 0.01) + vec3(0.026,0.027,0.033);
  float alpha = (1.0 - exp(-mass * chord * 0.57)) * vFx.y * (1.0 - smoothstep(0.08, 1.0, t));
  if (kind == 0) colour += vec3(1.65, 0.28, 0.035) * exp(-vFacing * 5.4) * mass * 0.17;
  return vec4(colour * alpha, alpha);
}

vec4 flame(vec2 uv) {
  vec3 p = vec3(uv * vec2(2.4, 1.61), vFx.w * 22.0);
  p.y -= clock * 4.6;
  float n = field(p) * 0.65 + field(p * 2.37) * 0.35;
  float y = uv.y + 0.23;
  float width = 1.0 - 0.36 * y;
  float fuel = 0.85 + (n - 0.5) * 1.18 - abs(uv.x + 0.1 * sin(p.y * 3.1) * y) / width - y * y * 0.61;
  float a = smoothstep(0.04, 0.53, fuel) * (1.0 - smoothstep(0.4, 1.0, dot(uv,uv))) * vFx.y;
  vec3 c = vec3(3.8, 0.29, 0.017) + vec3(3.2, 2.4, 0.65) * smoothstep(0.34, 1.02, fuel);
  return vec4(a * c, a * 0.73);
}

void main() {
  int kind = int(vFx.x);
  vec2 coord = vUv * 2.0 - 1.0;
  float radial = 1.0 - dot(coord, coord);
  if (kind == 6) gl_FragColor = stone();
  else if (kind == 7) gl_FragColor = plasma();
  else if (kind == 8) {
    float lobe = smoothstep(0.0, 0.7, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
    float a = vFx.y * (1.0 - smoothstep(0.58, 1.0, vFx.z)) * lobe;
    a *= 0.35 + 0.65 * field(vPos * 0.16);
    gl_FragColor = vec4(mix(vec3(1.12, 0.84, 0.56), vec3(0.39, 0.75, 1.18), vFx.w) * a, a * 0.41);
  } else if (radial <= 0.0) discard;
  else if (kind == 3) gl_FragColor = flame(coord);
  else if (kind >= 4) {
    float a = radial * radial * (1.0 - vFx.z) * vFx.y;
    gl_FragColor = kind == 5 ? vec4(vec3(0.58, 0.86, 1.14) * a, a * 0.8)
      : vec4(vec3(6.2, 1.6 * (1.0 - vFx.z), 0.18) * a, 0.0);
  } else gl_FragColor = cloud(coord, sqrt(radial), kind);
}
`;
