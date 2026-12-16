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
        p.xz *= (1.71 + .38*wake) / max(.01, pow(max(.0, 1. - wake/12.), .66));
        p.y *= 1.79;
        vFacing = abs(dot(mat3(viewMatrix) * frame * normal, vec3(0.,0.,1.)));
      }
      world = frame * p;
      vNormal = frame * normal;
    }
    eye = viewMatrix * vec4(centre + world * r, 1.0);
  } else if (kind == 8 || kind == 15) {
    float a = motion.x + motion.y * uv.x;
    float crest = sin(3.141593 * uv.y);
    centre.xz += vec2(cos(a), sin(a)) * (r + (uv.y - 0.75) * motion.w);
    float rise = kind == 15 ? .27 : .72;
    centre.y = mix(centre.y, motion.z, uv.x) + 0.37 + motion.w * crest * rise;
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
    if (kind == 11 || kind == 12 || kind == 14 || kind == 16) vPos = motion.xyz;
    else if (kind == 0) vRad = r * (0.86 + 2.25 * sqrt(effect.z));
    else vRad = r * (0.74 + 2.5 * sqrt(effect.z));
    // Shear: aged smoke stretches organically along wind drift into rich volcanic ribbons.
    vec2 drift = (mat3(viewMatrix) * motion.xyz).xy;
    float ds = length(drift);
    vec2 along = ds > 0.01 ? drift / ds : vec2(1.0, 0.0);
    float smear = kind == 0 ? min(1.18, effect.z * 1.35) * clamp(ds * 0.26, 0.0, 1.0) : 0.0;
    vec2 q = position.xy;
    q += along * dot(q, along) * smear;
    // Ground dust reads low at street level, full-width from above.
    if (kind == 16) q.y *= mix(.53 + .36 * smoothstep(.1, .6, effect.z), 1., abs(viewMatrix[1].z));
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
uniform vec3 horCol;
uniform float overcast;

float hgSmoke(float c, float g) {
  float g2 = g * g;
  return (1.0 - g2) / pow(max(1e-4, 1.0 + g2 - 2.0 * g * c), 1.5);
}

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
  return g * (.22 + .78 * smoothstep(.10, .82, night));
}
vec4 cloud(vec2 uv, float chord, int kind) {
  // Integrate a camera chord in a world-oriented, advecting density field.
  // Two-scale sun-direction sampling + vertical self-shadowing + HG phase
  // scattering keep smoke sculpted and locked to all 5 Time-of-Day phases.
  float t = vFx.z;
  vec3 centre = vec3(23.1, 16.4, 9.3) * vFx.w;
  centre.y -= vFacing * 0.66;
  bool coherentVolume = kind == 14 || kind == 11 || kind == 0 || kind == 12 || kind == 16;
  float freq = kind == 14 ? (vFx.w >= 64. ? .022 : .04) : (kind == 11 || kind == 12 || kind == 16) ? .114 : kind == 0 ? .106 : .068;
  bool sheet = kind == 12 || kind == 16;
  vec3 flowOrigin = (kind == 11 || sheet) ? vPos : vCentre;
  if (kind == 14) flowOrigin.xz -= vPos.yz;
  vec3 evolution = kind == 11 ? vec3(0., -.032 * clock, 0.) : vec3(0., -.21 * clock, .07 * clock);
  if (sheet) evolution = vec3(0., -.078 * clock, .025 * clock);
  mat3 basis = transpose(mat3(viewMatrix));
  vec3 local = basis * vec3(uv, 0.0);
  vec3 ray = basis[2] * chord;
  float mass = 0.0, light = 0.0, upAcc = 0.0;
  float stride = 2.0 / float(chordSteps);
  for (int i = 0; i < chordSteps; i++) {
    vec3 p = local + ray * (1.0 - (float(i) + 0.5) * stride);
    vec3 q = coherentVolume ? (flowOrigin + p * vRad) * freq + evolution : centre + p * (1.76 + t);
    float f = 0.7 * field(q) + 0.3 * field(q * 2.83 + (coherentVolume ? clock : vFacing) * 0.19);
    float density = kind == 14
      ? 2.0 * stride * smoothstep(0.32, 0.6, 1.35 * f + 0.12 - dot(p,p) * 0.36)
      : (kind == 0 || kind == 11)
        ? 2.0 * stride * smoothstep(0.24, 0.74, f + 0.28 - dot(p,p) * 0.66)
        : 2.0 * stride * smoothstep(0.23, 0.75, f + 0.27 - dot(p,p) * 0.68);
    // Two-scale sun-direction optical depth (local eddy + deep plume body) + underside shadow.
    float occNear = field(q + sunDir * 0.74);
    float occFar = field(q + sunDir * 1.85);
    float dirShade = max(0.0, 0.84 - dot(p, sunDir));
    float underShade = 0.30 * (1.0 - smoothstep(-0.75, 0.85, p.y));
    float cover = (occNear * 0.58 + occFar * 0.42) * dirShade + underShade;
    mass += density;
    light += density * exp(-4.8 * cover);
    upAcc += density * smoothstep(-0.85, 0.85, p.y);
  }
  float sunTrans = light / max(mass, 0.01);
  float upFace = upAcc / max(mass, 0.01);
  // True 5-phase Time-of-Day volumetric lighting (morning/midday/golden-hour/twilight/night):
  // directional sun/moon key + HG Mie phase + Beer-Powder edge crispness + cool/horizon sky shadow fill.
  vec3 viewDir = normalize(vCentre - cameraPosition + vec3(0.0, 0.0001, 0.0));
  float cosV = dot(viewDir, sunDir);
  float phase = mix(0.68, 1.54, clamp(0.45 * hgSmoke(cosV, 0.50) + 0.55 * hgSmoke(cosV, -0.15), 0.0, 2.2) * 0.50);
  float sunElev = smoothstep(-0.04, 0.14, sunDir.y);
  float powder = 0.44 + 0.56 * (1.0 - exp(-mass * chord * 1.35));
  float multi = 0.15 * (1.0 - exp(-mass * 1.05)) * (0.28 + 0.72 * sunTrans);
  vec3 directL = sunCol * sunElev * (sunTrans * phase * powder * 1.06 + multi) * (1.0 - 0.50 * overcast);
  vec3 skyFill = mix(skyCol * 0.58, horCol * 0.34, 0.24 + 0.28 * upFace);
  vec3 shadowL = skyFill * (0.40 + 0.60 * upFace) * mix(1.0, 0.52, night);
  vec3 glow = kind == 2 ? vec3(0.0) : fireGlow(vCentre);
  vec3 fireBounce = glow * (0.48 + 0.52 * (1.0 - sunTrans)) * (1.0 - 0.52 * upFace);
  // Wakes age by the clock, not by their own lifetime: a fragment wake and
  // the main wake of the same age must read as the same smoke.
  float tone = kind == 11 ? clamp(vFacing / 45.0, 0.0, 1.0) : t;
  vec3 colour = kind == 2 ? vec3(0.76, 0.86, 0.94) :
    (kind == 1 || kind == 16 ? vec3(0.44, 0.36, 0.28) : mix(vec3(0.075, 0.068, 0.070), vec3(0.36, 0.35, 0.34), tone));
  colour *= shadowL + directL + fireBounce;
  // Wakes and settled dust hold their body, then thin while they keep expanding.
  float fadeIn = kind == 14 ? .36 : kind == 11 ? 0.34 : (kind == 1 ? 0.22 : 0.10);
  float alpha = (1.0 - exp(-mass * chord * 0.52)) * vFx.y;
  if (!sheet) alpha *= 1.0 - smoothstep(fadeIn, 1.0, t);
  if (kind == 16) {
    alpha *= smoothstep(0., .38, vFacing) * (.45 + .55 * smoothstep(.05, .32, t));
    vec3 sweepAlb = mix(vec3(0.09, 0.082, 0.080), vec3(0.40, 0.38, 0.36), clamp(t * .65 + .30 * sunTrans, 0., 1.));
    colour = sweepAlb * (shadowL + directL * 1.08 + fireBounce);
  }
  if (kind == 0) {
    // Crater & fire aftermath smoke: crisp sculpted dark-soot throat transitioning
    // into wind-diluted ash, strictly lit by current Time-of-Day sun/sky + crater glow.
    alpha *= smoothstep(0., .28, vFacing) * (1.0 - .42 * smoothstep(.18, .92, t));
    float ageAsh = clamp(t * .78 + .16 * sunTrans, 0., 1.);
    vec3 soot = mix(vec3(0.062, 0.056, 0.058), vec3(0.34, 0.33, 0.32), ageAsh);
    colour = soot * (shadowL * 0.96 + directL * 1.12 + fireBounce * 1.25);
    colour += vec3(1.85, .38, .05) * exp(-vFacing * 1.85) * mass * (.12 + .18 * night);
  }
  if (kind == 11) {
    // Meteor entry trail by the clock: dark ablation soot at the head, then
    // water condensing on the cooling ash turns it white (lit by the same
    // sun and sky as everything else, so dusk tints it and night keeps it
    // dark), then it re-evaporates: thins and fades while still widening.
    float wakeAge = vFacing;
    alpha *= 1.0 - smoothstep(55.0, 138.0, wakeAge) * (.55 + .45 * smoothstep(.55, 1.0, t));
    vec3 wakeAlb = mix(vec3(0.095, 0.088, 0.092), vec3(0.46, 0.45, 0.44), smoothstep(0.5, 9.0, wakeAge));
    float white = smoothstep(8.0, 40.0, wakeAge);
    wakeAlb = mix(wakeAlb, vec3(0.74, 0.75, 0.77), white);
    // Bright condensate must not clip: it carries the sky and sun colour
    // (dusk peach, night dark), so the soot's extra direct gain fades out.
    colour = wakeAlb * (shadowL * 1.04 + directL * mix(1.18, .86, white) + fireBounce);
    colour += vec3(2.8, .50, .05) * exp(-vFacing * 3.0) * mass * (.18 + .16 * night);
  }
  if (kind == 12) {
    alpha *= .58 * smoothstep(0., .35, vFacing);
    vec3 surgeAlb = mix(vec3(0.085, 0.078, 0.078), vec3(0.42, 0.40, 0.38), clamp(t * .5 + .45 * sunTrans, 0., 1.));
    colour = surgeAlb * (shadowL + directL * 1.08 + fireBounce);
    colour += vec3(1.9, .30, .035) * exp(-vFacing * 2.6) * mass * (.14 + .12 * night);
  }
  if (kind == 14) {
    float sun = light / max(mass,.01);
    // Incandescence lives in the dense interior; thin, sunlit edges are
    // already soot, so the fireball reads as a mottled volume, not a disc.
    float heat = min(2.2, max(0.,vPos.x) * smoothstep(.10, 1.35, mass) * mix(1.35, .52, sun));
    float shade = mod(floor(vFx.w),64.);
    float collar = step(32.,shade);
    float intake = fract(vFx.w), occl = (shade-32.*collar) / 31.;
    // Hard-edged, self-shadowed billows: deep creases between rolls, lit
    // crowns, an opaque body with a crisp silhouette rather than haze.
    // Column-scale occlusion (ring underside, collar, inner folds) darkens
    // whole billows; the sunlit crest keeps its bright rims.
    sun *= .25 + .9 * occl;
    vec3 ash = mix(vec3(.05,.045,.043), vec3(.64,.55,.46), pow(clamp(sun,0.,1.), 1.5));
    ash = mix(ash, vec3(.34,.24,.15), intake);
    alpha = min(1., alpha * 1.6);
    colour = ash * (.65*skyCol + .75*sunCol * sun + .035 + min(glow,vec3(1.)) * .12);
    colour += vec3(.62,.18,.03)*intake*exp(-vFacing*.08);
    vec3 fireC = mix(vec3(1.7,.17,.012), vec3(3.6,1.15,.22), smoothstep(.62,1.25,heat));
    fireC = mix(fireC, vec3(4.8,3.2,1.7), smoothstep(1.35,2.0,heat));
    colour += fireC * min(2.8, heat * heat) * (1. - collar);
    // Dusty cloud-grey atmospheric condensate for the pileus/vortex collar (matches desktop raymarch).
    vec3 pearl = mix(vec3(.42,.43,.45), vec3(.60,.61,.63), clamp(sun,0.,1.))*(.50*skyCol + sunCol*sun*.76 + .030);
    pearl += vec3(.34,.19,.10)*min(1., max(0.,vPos.x));
    colour = mix(colour,pearl*(.46+.54*sun),collar*.90*(1.-intake));
  }
  if (kind == 0 || kind == 11) alpha = 1. - pow(max(0.,1.-alpha), 1.48);
  if (kind == 10) {
    // Dense pockets stay incandescent after the thin edges have cooled.
    float ignition = .18 + .82 * smoothstep(0., .17, vFacing);
    float fire = ignition * exp(-t * (5.1 - 1.6 * min(1., mass))) * mass;
    // Meteor jets can stack densely enough to clip all three channels.
    // The first flash stays hot; separate amber lobes expose the moving
    // roofline and the softer dust roll behind them as they rise.
    fire /= 1. + (.17 + 1.08 * smoothstep(.14, .73, vFacing)) * fire;
    alpha *= 1. - .44 * smoothstep(.45, 2.4, vFacing);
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
    // Broken strands of condensation peel back from the refractive lip.
    float steam = field(vPos * vec3(3.7, .94, 3.7) + vec3(vFx.w * 31., clock * 6., 0.));
    float veil = smoothstep(-4.3, .4, vPos.y) * smoothstep(.23, .78, steam);
    float a = vFx.y * veil * (.06 + .58 * edge);
    gl_FragColor = vec4(vec3(.80,.91,.98) * a, a * .82);
  }
  else if (kind == 8) {
    // Subtle ground-contact compression shimmer at the base of the refractive
    // shock dome (water impacts keep crisp spray; dry land avoids a fake ribbon ring).
    float lobe = smoothstep(0.0, 0.7, vUv.y) * (1.0 - smoothstep(0.7, 1.0, vUv.y));
    float a = vFx.y * (1.0 - smoothstep(0.72, 1.0, vFx.z)) * lobe;
    a *= smoothstep(.38,.79,field(vPos * .09 + clock*.36)) * .72 + .14;
    a += .32 * vFx.y * exp(-abs(vUv.y-.82)*26.) * (1. - smoothstep(.64,1.,vFx.z));
    float dry = mix(.14, .42, vFx.w);
    vec3 col = mix(vec3(.62, .52, .42) * (skyCol + sunCol * .65 + .1), vec3(0.45, 0.78, 1.12), vFx.w);
    gl_FragColor = vec4(col * a * dry, a * dry);
  } else if (kind == 15) {
    // Keep the trailing roll integrated into the volumetric meteorField rather
    // than drawing a second detached opaque brown band over the streets.
    float n = field(vPos * .071 + vec3(0., -.34 * clock, 0.));
    float wisps = field(vPos * .19 + vec3(.15 * clock, 0., 0.));
    float edge = .75 + (n - .5) * .26 + (wisps - .5) * .10;
    float skirt = smoothstep(.02, edge, vUv.y) * (1. - smoothstep(edge, .995, vUv.y));
    float a = vFx.y * (.14 + .52 * smoothstep(.28, .75, n)) * skirt * mix(.10, .48, vFx.w);
    vec3 base = mix(vec3(.44,.35,.26), vec3(.53,.72,.85), vFx.w);
    vec3 light = skyCol + sunCol * (.24 + .68 * wisps) + .08;
    gl_FragColor = vec4(base * light * a, a * .85);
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
