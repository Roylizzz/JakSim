const shared = /* glsl */`
uniform highp sampler3D volume;
uniform float clock;
flat varying vec4 vFx;
varying vec3 vPos;
varying vec3 vNormal;
varying vec2 vUv;
varying float vFacing;
varying vec3 vCentre;
varying float vRad;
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
  vCentre = centre;
  vRad = r;
  vec4 eye = viewMatrix * vec4(centre, 1.0);
  if (kind == 6 || kind == 7 || kind == 13) {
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
      float turbulence = field(p * vec3(3.,.58,3.) + vec3(effect.w*37., clock*7., 0.));
      p.xz *= 1. + (turbulence - .5) * (.13 + .105*wake) + .44*effect.z;
      p.xz += vec2(sin(clock*5. + p.y),cos(clock*4. + p.y*.74)) * wake * .039;
      p.y -= wake * (.32 + .5*effect.z + .45*turbulence);
      if (kind == 13) {
        // Detached compression cap opening into a thin, velocity-aligned skirt.
        p = position;
        p.xz *= (1.55 + .38*wake) / max(.01, pow(max(.0, 1. - wake/12.), .66));
        p.y *= 1.51;
        vFacing = abs(dot(mat3(viewMatrix) * frame * normal, vec3(0.,0.,1.)));
      }
      world = frame * p;
      vNormal = frame * normal;
    }
    eye = viewMatrix * vec4(centre + world * r, 1.0);
  } else if (kind == 8) {
    float a = motion.x + motion.y * uv.x;
    float crest = sin(3.141593 * uv.y);
    centre.xz += vec2(cos(a), sin(a)) * (r + (uv.y - 0.75) * motion.w);
    centre.y = mix(centre.y, motion.z, uv.x) + 0.37 + motion.w * crest * 0.72;
    vPos = centre;
    eye = viewMatrix * vec4(centre, 1.0);
  } else if (kind == 9) {
    eye.xy += position.xy * r;
  } else if (kind == 4 || kind == 5) {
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
    vRad = r * (0.74 + 2.5 * sqrt(effect.z));
    // Shear: aged smoke smears out along its drift, so a column becomes a
    // downwind streak while it thins instead of fading as a round puff.
    vec2 drift = (mat3(viewMatrix) * motion.xyz).xy;
    float ds = length(drift);
    vec2 along = ds > 0.01 ? drift / ds : vec2(1.0, 0.0);
    float smear = (kind == 11 || kind == 0 || kind == 1) ? min(1.4, effect.z * 1.6) * clamp(ds * 0.3, 0.0, 1.0) : 0.0;
    vec2 q = position.xy;
    q += along * dot(q, along) * smear;
    eye.xy += q * vRad;
    // The quad sits on the volume's near face, not its centre: a pole or
    // cable standing inside the cloud is hidden by the smoke in front of it
    // instead of slicing the billboard plane.
    // Perspective: slide along the view ray so the projected size stays put.
    float z1 = min(eye.z + vRad * 0.82, -0.5);
    if (projectionMatrix[2][3] < -0.5) eye.xyz *= z1 / min(eye.z, -0.5);
    else eye.z = z1;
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
  // Advect incandescent filaments along the velocity axis. No rim Fresnel or collars.
  vec3 q = vPos * vec3(4.6,.49,4.6) + vec3(vFx.w * 31., clock * 7., 0.);
  float flow = .72 * field(q) + .28 * field(q*2.8);
  float bow = smoothstep(-.75,1.22,vPos.y);
  float wake = smoothstep(-12.,-.6,vPos.y);
  float strands = smoothstep(.34,.82,flow) * wake;
  float heat = vFx.y * (1. + 1.85 * vFx.z);
  vec3 ion = mix(vec3(3.6,.23,.018),vec3(7.,2.45,.32),strands) * strands;
  ion += vec3(8.,5.3,2.8) * bow * (.23 + flow);
  ion += vec3(.44,1.1,2.4) * pow(strands,4.) * heat;
  return vec4(ion * heat * (.34 + .66 * bow), 0.);
}

uniform int chordSteps;
uniform vec4 fireLights[8], flashLight;
uniform float fireHeat[8], flashK, night;
// Light the cloud from the disaster's own sources. Puffs low and close to a
// fire glow from below; the flash lights the whole column for an instant.
vec3 fireGlow(vec3 p) {
  vec3 g = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    vec4 L = fireLights[i];
    if (L.w <= 0.0) break;
    vec3 d = p - L.xyz;
    float s2 = L.w * L.w * 1.4;
    g += vec3(1.7,.6,.15) * fireHeat[i] * s2 / (s2 + dot(d,d)) * (.6 + .4 * smoothstep(-L.w, L.w * 2., -d.y + L.w));
  }
  if (flashK > 0.0) {
    vec3 d = p - flashLight.xyz;
    float s2 = flashLight.w * flashLight.w * 1.6;
    g += vec3(1.,.84,.62) * flashK * s2 / (s2 + dot(d,d));
  }
  return g * (.16 + .3 * smoothstep(.15, .85, night));
}
vec4 cloud(vec2 uv, float chord, int kind) {
  // Integrate a camera chord in a world-oriented, advecting density field.
  // Offset samples toward the sun estimate optical depth inside each eddy.
  float t = vFx.z;
  vec3 centre = vec3(23.1, 16.4, 9.3) * vFx.w;
  centre.y -= vFacing * 0.66;
  // Trails and plumes sample one world-anchored field, so overlapping puffs
  // add into a single seamless turbulent column instead of separate blobs.
  bool shared = kind == 11 || kind == 0 || kind == 12;
  float freq = (1.76 + t) / max(vRad, 0.5);
  mat3 basis = transpose(mat3(viewMatrix));
  vec3 local = basis * vec3(uv, 0.0);
  vec3 ray = basis[2] * chord;
  float mass = 0.0, light = 0.0;
  float stride = 2.0 / float(chordSteps);
  for (int i = 0; i < chordSteps; i++) {
    vec3 p = local + ray * (1.0 - (float(i) + 0.5) * stride);
    vec3 q = shared ? (vCentre + p * vRad) * freq + vec3(0.0, -clock * 0.21, clock * 0.07) : centre + p * (1.76 + t);
    float f = 0.7 * field(q) + 0.3 * field(q * 2.83 + vFacing * 0.19);
    float density = 2.0 * stride * smoothstep(0.21, 0.74, f + 0.29 - dot(p,p) * 0.65);
    float cover = field(q + sunDir * 0.78) * max(0.0, 0.84 - dot(p, sunDir));
    mass += density;
    light += density * exp(-3.9 * cover);
  }
  // Wakes age by the clock, not by their own lifetime: a 16 s fragment wake
  // and a 70 s main wake of the same age must read as the same soot.
  float tone = kind == 11 ? clamp(vFacing / 45.0, 0.0, 1.0) : t;
  vec3 colour = kind == 2 ? vec3(0.77,0.89,0.96) :
    (kind == 1 ? vec3(0.51,0.38,0.26) : mix(vec3(0.072,0.062,0.063), vec3(0.34), tone));
  vec3 glow = kind == 2 ? vec3(0.0) : fireGlow(vCentre);
  colour *= skyCol + sunCol * light / max(mass, 0.01) + vec3(0.026,0.027,0.033) + glow * (.45 + .55 * (1.0 - light / max(mass, 0.01)));
  // Wakes and settled dust hold their body, then thin while they keep expanding.
  float fadeIn = kind == 11 ? 0.38 : (kind == 1 ? 0.22 : 0.08);
  float alpha = (1.0 - exp(-mass * chord * 0.57)) * vFx.y * (1.0 - smoothstep(fadeIn, 1.0, t));
  if (kind == 0) {
    // Freshly entrained soot rolls in at the vent, without a flashing sprite.
    alpha *= smoothstep(0., .27, vFacing);
    colour += vec3(1.65, .28, .035) * exp(-vFacing * 1.35) * mass * .12;
  }
  if (kind == 11) {
    colour = mix(colour, skyCol + .56*sunCol, smoothstep(.04,.65,tone)*.7);
    // Only the hot head of a wake glows; within a second the soot is lit by
    // the sky and sun like any smoke, so trails follow the time of day.
    colour += vec3(2.9,.49,.045)*exp(-vFacing*3.2)*mass*.2;
  }
  if (kind == 12) {
    colour = mix(vec3(.115,.078,.062), vec3(.56,.397,.245), light/max(mass,.01))
      * (skyCol + sunCol*.82 + .04);
    colour += vec3(2.,.29,.03)*exp(-vFacing*2.6)*mass*.16;
  }
  if (kind == 10) {
    float fire = exp(-t * 4.1) * mass;
    colour = mix(vec3(.067,.048,.041),vec3(.25,.19,.14),light / max(mass,.01))
      + (vec3(5.4,.83,.066) + vec3(6.,5.,2.) * fire) * fire;
  }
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
  else if (kind == 13) {
    float edge = pow(1. - clamp(vFacing,0.,1.), 2.);
    float a = vFx.y * smoothstep(-6., .8, vPos.y) * (.09 + .76*edge);
    gl_FragColor = vec4(vec3(.88,1.21,1.62)*a, a*.42);
  }
  else if (kind == 8) {
    float lobe = smoothstep(0.0, 0.7, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
    float a = vFx.y * (1.0 - smoothstep(0.76, 1.0, vFx.z)) * lobe;
    a *= smoothstep(.38,.79,field(vPos * .09 + clock*.36)) * .78 + .15;
    // A compressed leading edge followed by a broader turbulent skirt.
    a += .46 * vFx.y * exp(-abs(vUv.y-.8)*24.) * (1. - smoothstep(.68,1.,vFx.z));
    gl_FragColor = vec4(mix(vec3(1.12, 0.84, 0.56), vec3(0.39, 0.75, 1.18), vFx.w) * a, a * 0.41);
  } else if (radial <= 0.0) discard;
  else if (kind == 9) {
    float falloff = radial * radial / (1. + 22. * (1. - radial));
    vec3 glow = mix(vec3(2.6,.69,.11), vec3(3.1,2.28,1.47), vFx.z);
    gl_FragColor = vec4(glow * vFx.y * falloff, 0.);
  }
  else if (kind == 3) gl_FragColor = flame(coord);
  else if (kind == 4 || kind == 5) {
    float a = radial * radial * (1.0 - vFx.z) * vFx.y;
    gl_FragColor = kind == 5 ? vec4(vec3(0.58, 0.86, 1.14) * a, a * 0.8)
      : vec4(vec3(6.2, 1.6 * (1.0 - vFx.z), 0.18) * a, 0.0);
  } else gl_FragColor = cloud(coord, sqrt(radial), kind);
}
`;
