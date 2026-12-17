// Meteor dust: raymarches the 3D fluid grid that src/disaster/meteor-field.js
// steps on the GPU (fine dust, coarse grit, heat per voxel), self-shadowed
// toward the sun, clipped by opaque depth, plus the analytic contact flash,
// vapour jet and ballistic curtain of the first seconds.
export const meteorFieldGLSL = /* glsl */`
uniform sampler2D tMeteorVol;
uniform vec4 uMeteorVolGrid;
// x opacity, y unused, z dust brightness, w detail noise (meteor-volume.js METEOR_LOOK).
uniform vec4 uMeteorLook;
// x step jitter 0..1, y step count multiplier (0.5..3).
uniform vec2 uMeteorMarch;
// x unused (curtain moved per-slot to uMeteorCurtain), y contact vapour jet, z entry trail inside the dust and its ground shadow.
uniform vec3 uMeteorFx;
uniform vec4 uMeteorVolBox[4], uMeteorVolInfo[4];
uniform int uMeteorFieldCount, uMeteorTrailCount, uMeteorPlumeCount;
uniform vec4 uMeteorContactY, uMeteorCurtain;
uniform vec2 uMeteorFieldAir[4];
uniform vec4 uMeteorFieldBox[4], uMeteorFieldInfo[4], uMeteorFieldDrift[4], uMeteorFieldDir[4];
uniform vec4 uMeteorTrailA[3], uMeteorTrailB[3], uMeteorTrailC[3];
uniform vec4 uMeteorPlumeA[3], uMeteorPlumeB[3];
uniform vec4 uMeteorEntryPos, uMeteorEntryDir, uMeteorEntryK;
// Dust material per field (src/disaster/dust-material.js), linear colours:
// A hot + glow, B warm + glow seconds, C body + heat-to-temperature,
// D cold ash + atmospheric take-up, E soil + mixing mottle,
// F absorbing soot/species2 + soot extinction, G phase g + wet darken + thermal bounce.
uniform vec4 uMeteorMatA[4], uMeteorMatB[4], uMeteorMatC[4], uMeteorMatD[4], uMeteorMatE[4], uMeteorMatF[4], uMeteorMatG[4];
// Street-level surge (surge-layer.js): state (depth, u, v, bed above
// ground zero), x0, z0, L, field + 1 | density, ground y, slab top, crater depth.
uniform sampler2D tSurgeVol;
uniform vec4 uSurgeBox, uSurgeK;
// Continuous Lagrangian swept-capsule meteor wakes (src/disaster/wake-volume.js, 128 x MAX_RIBBONS RGBA32F).
uniform highp sampler2D tWakeSpine;
uniform int uWakeCount;
float gDustT = 1.0, gDustDepth = 1e9;
// Fine-dust equivalent of the surge at a world point: dense at the street,
// thinning to a soft top at its depth.
float surgeAt(vec3 w, int i) {
  if (int(uSurgeBox.w + .5) != i + 1) return 0.;
  vec2 q = (w.xz - uSurgeBox.xy) / uSurgeBox.z;
  if (any(lessThan(q, vec2(0.))) || any(greaterThan(q, vec2(1.)))) return 0.;
  vec4 s = textureLod(tSurgeVol, q, 0.);
  if (s.r < .05) return 0.;
  float y = w.y - uSurgeK.y - s.a;
  if (y < -1. || y > s.r + 2.) return 0.;
  float top = 1. - smoothstep(s.r * .45, s.r + 1.5, y);
  float rim = 1. - smoothstep(.42, .5, length(q - .5));
  return uSurgeK.x * min(1., s.r / 5.) * top * rim;
}

// q in [0,1]^3 over the slot's box. Linear for meteor/nuclear (exact HEAD look);
// C1 Hermite-warped texel lookup + slice blend when c1 is true (alien/stride, 0 extra fetches).
vec2 gInvMeteorVolSz = vec2(0.);
const mat3 ALIEN_OCT_ROT = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
vec4 meteorVol(vec3 q, float slot, bool c1) {
  vec4 G = uMeteorVolGrid;
  if (any(lessThan(q, vec3(0.))) || any(greaterThan(q, vec3(1.)))) return vec4(0.);
  float ty = ceil(G.y / G.w);
  float sy = clamp(q.y * G.y - .5, 0., G.y - 1.), s0 = floor(sy), s1 = min(s0 + 1., G.y - 1.);
  float sf = sy - s0;
  vec2 loc;
  if (c1) {
    sf = sf * sf * (3. - 2. * sf);
    vec2 tc = q.xz * G.xz - .5;
    vec2 fl = floor(tc), fr = tc - fl; fr = fr * fr * (3. - 2. * fr);
    loc = clamp(fl + fr + .5, vec2(.5), G.xz - .5);
  } else {
    loc = clamp(q.xz * G.xz, vec2(.5), G.xz - .5);
  }
  vec2 base = vec2(0., slot * G.z * ty);
  vec2 t0 = vec2(mod(s0, G.w), floor(s0 / G.w)) * G.xz, t1 = vec2(mod(s1, G.w), floor(s1 / G.w)) * G.xz;
  vec4 a = textureLod(tMeteorVol, (base + t0 + loc) * gInvMeteorVolSz, 0.);
  vec4 b = textureLod(tMeteorVol, (base + t1 + loc) * gInvMeteorVolSz, 0.);
  return mix(a, b, sf);
}
vec4 meteorVolAt(vec3 world, int i) {
  float slabD = min(min(world.x - uSlabBounds.x, uSlabBounds.z - world.x), min(world.z - uSlabBounds.y, uSlabBounds.w - world.z));
  float slabM = smoothstep(0.0, 18.0, slabD);
  if (slabM <= 0.0) return vec4(0.);
  vec4 B = uMeteorVolBox[i], I = uMeteorVolInfo[i];
  vec3 q = (world - B.xyz) / vec3(B.w, I.x, B.w);
  // Fade to nothing at the box walls and lid: exact HEAD fade for meteor/nuclear, wider feather for drifting alien/stride slots.
  bool isAlienSlot = uMeteorFieldInfo[i].y > .5;
  float edge = isAlienSlot
    ? (1. - smoothstep(.34, .495, length(q.xz - .5))) * smoothstep(0., .14, 1. - q.y) * slabM
    : (1. - smoothstep(.4, .49, length(q.xz - .5))) * smoothstep(0., .1, 1. - q.y) * slabM;
  vec4 v = meteorVol(q, I.y, isAlienSlot) * edge;
  v.r += surgeAt(world, i);
  return v * I.z;
}
// Extinction per metre: fine dust is optically thick, grit less so per unit
// mass, and soot/absorber (channel A) attenuates light strongly.
float meteorSigmaEx(vec4 v, float sootExt) { return (.05 * v.r + .028 * v.g + sootExt * v.a) * uMeteorLook.x; }
float meteorSigma(vec4 v) { return meteorSigmaEx(v, .08); }

// Sun-projected city shadows from meteor entry smoke trails, wind-bent crater
// aftermath plumes, and lofted sweep dust (matches mushShadow physical ambient floor).
vec3 meteorShadow(vec3 hdr, vec3 surface) {
  if (surface.x < uSlabBounds.x || surface.x > uSlabBounds.z || surface.z < uSlabBounds.y || surface.z > uSlabBounds.w) return hdr;
  vec3 sun = normalize(uMushSun + vec3(0., .0001, 0.));
  float dayK = (1. - smoothstep(.55, .90, uNight)) * smoothstep(.02, .10, sun.y);
  if (dayK <= .005) return hdr;
  float T = 1.;
  // 1) Drifted 3D meteor entry smoke trail shadow ribbon across streets & roofs.
  for (int i = 0; i < 3; i++) {
    if (i >= uMeteorTrailCount) break;
    vec4 A = uMeteorTrailA[i], B = uMeteorTrailB[i], C = uMeteorTrailC[i];
    if (C.w <= .01 || B.w <= 1.) continue;
    vec3 w0 = surface - (A.xyz + vec3(C.x, 0., C.y) * .95);
    float bD = dot(sun, B.xyz), dD = dot(sun, w0), eD = dot(B.xyz, w0);
    float den = max(1e-4, 1. - bD * bD);
    float s = clamp((bD * dD - eD) / den, 0., B.w);
    vec3 pt = A.xyz + B.xyz * s;
    float shearK = clamp(pow(max(4., pt.y) * .1, .14), .70, 1.85);
    pt.xz += C.xy * shearK;
    float tSun = dot(pt - surface, sun);
    if (tSun <= 2.0) continue;
    float dist = length((surface + sun * tSun) - pt);
    float trR = A.w * 1.20;
    if (dist < trR * 2.2) {
      float puff = .52 + .48 * mushNoise(pt * .042 + vec3(0., -C.z * .05, 0.));
      float cov = (1. - smoothstep(trR * .30, trR * 2.05, dist)) * puff * C.w * uMeteorFx.z;
      T *= exp(-cov * 1.45);
    }
  }
  // 2) Bent-over crater smoke plume shadow stretching downwind across buildings.
  for (int i = 0; i < 3; i++) {
    if (i >= uMeteorPlumeCount) break;
    vec4 A = uMeteorPlumeA[i], B = uMeteorPlumeB[i];
    if (B.w <= .01 || B.z <= 2.) continue;
    float od = 0.;
    for (int k = 0; k < 5; k++) {
      float f = .14 + float(k) * .205;
      float fBend = f * sqrt(f);
      vec3 pt = A.xyz + vec3(B.x * fBend, B.z * sqrt(f), B.y * fBend);
      float tSun = dot(pt - surface, sun);
      if (tSun <= 2.5) continue;
      float dist = length((surface + sun * tSun) - pt);
      float rad = A.w * (.95 + 2.05 * f);
      if (dist < rad * 1.9) {
        float eddy = .52 + .48 * mushNoise(pt * .038);
        float dens = (1. - smoothstep(rad * .25, rad * 1.80, dist)) * (1. - .38 * f) * eddy;
        od += dens * B.w * .52;
      }
    }
    T *= exp(-od);
  }
  // 3) The dust volume's own shadow: optical depth along the sun ray from
  // the surface up through the grid.
  if (uMeteorFieldCount > 0) {
    if (gInvMeteorVolSz.x <= 0.) gInvMeteorVolSz = 1. / max(vec2(1.), vec2(textureSize(tMeteorVol, 0)));
    for (int i = 0; i < 4; i++) {
      if (i >= uMeteorFieldCount) break;
      float fKind = uMeteorFieldInfo[i].y;
      if (((fKind > .5 && fKind < 1.5) || uMeteorFieldInfo[i].x > 1.5) && uAlienOpt3.w < .5) continue;
      vec4 B = uMeteorVolBox[i], I = uMeteorVolInfo[i];
      if (I.z <= .005) continue;
      // The sun ray's own stretch inside the box: a ground point outside it
      // is still shaded by dust inside under a low sun. Testing the point
      // against the box instead cut the shadow off square at the walls.
      vec3 bMin = B.xyz, bMax = B.xyz + vec3(B.w, I.x, B.w);
      vec3 sInv = 1. / mix(vec3(1e-5), sun, greaterThan(abs(sun), vec3(1e-5)));
      vec3 ta = (bMin - surface) * sInv, tb = (bMax - surface) * sInv;
      vec3 tlo = min(ta, tb), thi = max(ta, tb);
      float t0 = max(0., max(tlo.x, max(tlo.y, tlo.z))), t1 = min(thi.x, min(thi.y, thi.z));
      if (t1 <= t0) continue;
      int nSh = fKind > .5 ? 4 : 6;
      float fnSh = float(nSh);
      float run = t1 - t0, od = 0.;
      for (int k = 0; k < 6; k++) {
        if (k >= nSh) break;
        float t = t0 + run * (float(k) + .5) / fnSh;
        od += meteorSigma(meteorVolAt(surface + sun * t, i)) * run / fnSh;
      }
      T *= exp(-od * uMeteorFieldDrift[i].z);
    }
  }
  if (T > .994) return hdr;
  float sl = dot(uSunCol, vec3(.3, .59, .11)) * sun.y * 2.2;
  float al = dot(uAmbCol, vec3(.3, .59, .11));
  float amb = clamp(al / max(1e-3, al + sl), .15, 1.);
  return hdr * mix(1., mix(amb, 1., T), dayK);
}

vec3 meteorField(vec3 hdr, vec3 surface, vec3 ray, float limit) {
  gDustT = 1.0; gDustDepth = 1e9;
  if (gInvMeteorVolSz.x <= 0.) gInvMeteorVolSz = 1. / max(vec2(1.), vec2(textureSize(tMeteorVol, 0)));
  vec3 inv = 1. / mix(vec3(.00001),ray,greaterThan(abs(ray),vec3(.00001)));
  vec3 sunDir = normalize(uMushSun + vec3(0., .0001, 0.));
  float sunDay = smoothstep(-.04, .12, sunDir.y);
  float wetK = clamp(uWet, 0., 1.);
  float nightBoost = smoothstep(.12, .85, uNight);
  for (int i=0;i<4;++i) {
    if (i>=uMeteorFieldCount) break;
    vec4 box = uMeteorFieldBox[i], info = uMeteorFieldInfo[i];
    vec4 wind = uMeteorFieldDrift[i], fDir = uMeteorFieldDir[i];
    vec4 VB = uMeteorVolBox[i], VI = uMeteorVolInfo[i];
    vec4 MA = uMeteorMatA[i], MB = uMeteorMatB[i], MC = uMeteorMatC[i], MD = uMeteorMatD[i], ME = uMeteorMatE[i];
    vec4 MF = uMeteorMatF[i], MG = uMeteorMatG[i];
    float sootExt = MF.w > 1e-4 ? MF.w : .08;
    float phaseG = MG.x > 1e-3 ? MG.x : .48;
    float wetDark = MG.y > 0. ? MG.y : .38;
    float thermBounce = MG.z;
    float phase = .52 + .34 * hgPhase(dot(ray, sunDir), phaseG) + .14 * hgPhase(dot(ray, sunDir), -.25);
    // Match active nuclear fireball/dome so inner dust billows receive localized
    // incandescent in-scattering (vital at night & early detonation, zero cost for meteor).
    vec3 nukeFc = box.xyz;
    float nukeFs2 = 1., nukeFk = 0.;
    vec3 nukeCol = vec3(1., .52, .14);
    if (info.x > .5 && uMushCount > 0 && thermBounce > .001) {
      for (int m = 0; m < 4; m++) {
        if (m >= uMushCount) break;
        int mk = m * 11;
        if (distance(box.xz, uMush[mk].xz) > box.w * .25) continue;
        float mAlpha = uMush[mk + 4].x;
        float mAge = uMush[mk + 5].w;
        float mDome = uMush[mk + 10].w;
        float mGlow = uMush[mk + 3].z;
        float mSpan = max(16., uMush[mk + 4].z);
        nukeFc = uMush[mk].xyz + vec3(uMush[mk + 1].x * .45, mix(uMush[mk + 2].z * .42, mSpan * .32, mDome), uMush[mk + 1].y * .45);
        nukeFs2 = mSpan * mSpan * mix(.62, .95, mDome);
        float mFlash = nukeFlash(mAge), mPulse = nukePulse(mAge);
        nukeFk = mAlpha * (2.2 * mFlash + 1.65 * mPulse + 1.25 * mDome + .95 * mGlow);
        nukeCol = mix(vec3(1., .44, .10), vec3(1., .88, .66), clamp(mFlash + .55 * mPulse + .35 * mDome, 0., 1.));
        break;
      }
    }
    vec2 dirH = fDir.xy;
    float skew = fDir.z, raySeed = fDir.w;
    float age = info.z, crater = info.w;
    float contactY = uMeteorContactY[i];
    // info.x == 2: rift Phase 3-4 hollow aftermath (shares exact meteor raymarch/dither/bisection/6-tap shadow, zero kinetic jet/curtain).
    // info.y == 1: alien active inward vortex; info.y == 2: colossal stride dust; info.y == 3: tripod death aftermath.
    float isRiftAft = step(1.5, info.x);
    float isAlien = step(.5, info.y) * (1. - step(1.5, info.y));
    float isStride = step(1.5, info.y);
    float isDeath = step(2.5, info.y);
    float kinetic = (1. - step(.5, info.x)) * (1. - step(.5, info.y));
    if (VI.z <= .005 || ((isAlien > .5 || isRiftAft > .5) && uAlienOpt3.w < .5)) continue;
    // Match active Alien ground-anchored dome for inward fluid void clipping & crimson ring HDR scattering
    vec3 alienC = box.xyz;
    float alienRx = max(1., info.w), alienRy = max(1., info.w * .76), alienStr = 0.;
    if (isAlien > .5 && uRiftCount > 0) {
      for (int ri = 0; ri < 2; ri++) {
        if (ri >= uRiftCount) break;
        int rk = ri * 4;
        if (uRift[rk].w > .15 && distance(box.xz, uRift[rk].xz) < box.w * .35) {
          alienC = uRift[rk].xyz;
          alienRx = uRift[rk].w;
          alienRy = max(.5, uRift[rk + 1].x);
          alienStr = uRift[rk + 2].w;
          break;
        }
      }
    }
    float sizeK = clamp((crater - 19.) / 83., 0., 1.);
    vec3 eye = surface-ray*limit;
    float jetSpan = .68 + 1.05 * sizeK;
    float jetEnv = smoothstep(0., .03, age) * (1. - smoothstep(jetSpan * .35, jetSpan, age)) * uMeteorFx.y * kinetic;
    float core = exp(-(7.8 - 3.6 * sizeK) * age) * smoothstep(0., .018, age) * kinetic;
    float jetLen = crater * (.85 + 1.75 * sizeK) * sqrt(clamp(age / jetSpan, 0., 1.));
    vec3 jetAxis = normalize(vec3(dirH.x * skew * 1.18, .88, dirH.y * skew * 1.18));
    // Ballistic curtain (meteor-dust.js curtainSpan/curtainBase): the
    // outermost ejecta lands curtReach crater widths out, so its flight
    // time follows from R = v^2/g at 45 degrees.
    float curtReach = 1.7 + 1.1 * sizeK;
    float curtSpan = 1.41421 * sqrt(curtReach * crater / 9.81);
    float curtAge = clamp(age / curtSpan, 0., 1.);
    // The drawn cone is the bright early sheet only: the same wall is put
    // into the dust volume as it flies (meteor-volume.js meteorRingsAt
    // curtain), and that fluid copy drifts and thins in the wind. So this
    // one fades out while the curtain is still rising.
    float curtEnv = smoothstep(.02, .11, age) * (1. - smoothstep(.22, .55, curtAge)) * uMeteorCurtain[i] * kinetic;
    float curtPeakH = crater * (1.25 + 1.15 * sizeK);
    float curtCurH = max(4., curtPeakH * sin(clamp(curtAge * 1.18, 0., 1.) * 3.14159));
    float curtBaseR = crater * (.26 + (curtReach - .26) * sqrt(curtAge));
    // March the union of the dust volume and the contact/curtain region.
    vec3 vMin = VB.xyz, vMax = VB.xyz + vec3(VB.w, VI.x, VB.w);
    float reachC = max(jetLen * 1.4, curtBaseR + curtCurH * 1.6 + crater);
    vec3 cMin = box.xyz + vec3(-reachC, -2., -reachC);
    vec3 cMax = box.xyz + vec3(reachC, contactY + max(jetLen * 1.25, curtPeakH * 1.45) + 4., reachC);
    bool contact = jetEnv > .001 || curtEnv > .001 || core > .001;
    // Empty-space skip: coarse probes at fixed spacing find the stretch of
    // this ray the dust actually occupies; the march spends its steps there
    // and on the contact region (jet, curtain) while that is alive. A dense
    // layer a few cells thick then gets steps finer than a cell, instead of
    // one 30-40 m step that lands in it on some pixels and misses on the
    // next: that per-pixel lottery is the grain, and this pass runs after
    // TAA, so nothing averages it away later.
    vec3 a = (vMin-eye)*inv, b = (vMax-eye)*inv;
    vec3 lo=min(a,b), hi=max(a,b);
    float vfBox=min(hi.x,min(hi.y,hi.z));
    float vn=max(0.,max(lo.x,max(lo.y,lo.z))), vf=min(limit,vfBox);
    float tn = 1e9, tf = -1.;
    if (vn < vf) {
      const int PROBES = METEOR_STEPS > 8 ? 24 : 8;
      float ps = (vf - vn) / float(PROBES);
      float pThr = info.y > .5 ? 5e-6 : 2e-5;
      for (int k = 0; k < PROBES; k++) {
        float tp = vn + (float(k) + .5) * ps;
        if (meteorSigma(meteorVolAt(eye + ray * tp, i)) > pThr) { tn = min(tn, tp - ps); tf = max(tf, tp + ps); }
      }
      tn = max(tn, vn); tf = min(tf, vf);
    }
    // The surge is a layer a few tens of metres thick: probes this far apart
    // step over it, so its slab is always marched.
    if (int(uSurgeBox.w + .5) == i + 1) {
      vec3 sMin = vec3(uSurgeBox.x, uSurgeK.y - uSurgeK.w - 2., uSurgeBox.y);
      vec3 sMax = vec3(uSurgeBox.x + uSurgeBox.z, uSurgeK.y + uSurgeK.z, uSurgeBox.y + uSurgeBox.z);
      a = (sMin-eye)*inv; b = (sMax-eye)*inv;
      lo=min(a,b); hi=max(a,b);
      float sn=max(0.,max(lo.x,max(lo.y,lo.z))), sf=min(limit,min(hi.x,min(hi.y,hi.z)));
      if (sn < sf) { tn = min(tn, sn); tf = max(tf, sf); }
    }
    if (contact) {
      a = (cMin-eye)*inv; b = (cMax-eye)*inv;
      lo=min(a,b); hi=max(a,b);
      float cn=max(0.,max(lo.x,max(lo.y,lo.z))), cf=min(limit,min(hi.x,min(hi.y,hi.z)));
      if (cn < cf) { tn = min(tn, cn); tf = max(tf, cf); }
    }
    if (tn>=tf) continue;
    // The first seconds march the contact region too (jet, curtain, dome
    // shell): a longer ray through the densest, sharpest structure, so it
    // gets twice the steps. Only while that region is alive.
    float baseSteps = contact ? float(METEOR_STEPS * 2) : (info.y > .5 ? float(METEOR_STEPS) * 2.15 : float(METEOR_STEPS));
    int nSteps = clamp(int(baseSteps * uMeteorMarch.y + .5), 4, METEOR_STEPS * 4);
    float stride = (tf-tn)/float(nSteps), T = 1.;
    vec3 col = vec3(0.);
    // Alien rift/rebound/death/stride volumes (info.y > 0.5) run post-TAA (TAA is off by default), so per-pixel
    // white-noise jitter reads as sandy stipple grain; lock them to deterministic midpoint sampling + dense steps.
    vec3 oq = fract(vec3(gl_FragCoord.xyx) * vec3(.1031, .1030, .0973));
    oq += dot(oq, oq.yxz + 33.33);
    float ditherK = info.y > .5 ? 0.0 : clamp(uMeteorMarch.x, 0., 1.);
    float offset = mix(.5, fract((oq.x + oq.y) * oq.z), ditherK);
    // Sub-voxel detail: cap alien/stride/death world cell so Titan billows stay as sharp as emergence clouds.
    float cell = VB.w / uMeteorVolGrid.x;
    float detailCell = info.y > .5 ? clamp(cell * .50, 2.8, 6.4) : max(3., cell * .9);
    float detail = 1. / detailCell;
    // The entry trail, where it runs through the dust. Its sprites (effects.js
    // WAKE) write no depth and this pass draws over them, so inside the dust
    // the trail is drawn here, in depth order with the dust: in front it
    // covers the dust, behind it is covered. In clear air the sprites show.
    vec3 tDir = normalize(-uMeteorEntryDir.xyz + vec3(0., 1e-4, 0.));
    vec3 tP0 = uMeteorEntryPos.xyz + vec3(wind.x, 0., wind.y) * .85;
    // Same spread as vfx-view.js wakeRadius (k1 3.2, k2 .022), x2 for the tube.
    float wAge = max(0., uMeteorEntryDir.w);
    float tR = max(13., 2. * sqrt(uMeteorEntryPos.w * uMeteorEntryPos.w * .72 + 3.2 * wAge + .022 * wAge * wAge));
    float tK = uWakeCount == 0 && uMeteorEntryK.y > 1. && kinetic > .5 ? uMeteorFx.z * (.6 + .4 * clamp(uMeteorEntryK.x, 0., 1.))
      * (1. - .8 * smoothstep(55., 138., wAge)) * (1. - smoothstep(120., 140., wAge)) / tR : 0.;
    // Analytic AABB-locked march lattice for alien/death/stride volumes (ditherK = 0): adjacent pixels stay on the exact
    // same depth sheets even when a coarse empty-space probe flips, eliminating staircase seams and terrain-contact slicing.
    float spanBox = max(1., vfBox - vn);
    float minDtAlien = max(2.2, spanBox / float(METEOR_STEPS * 4));
    float dtAlien = clamp(spanBox / float(nSteps), minDtAlien, max(minDtAlien, cell * 1.15));
    float t0Alien = vn + (floor(max(0., tn - vn) / dtAlien) + .5) * dtAlien;
    float tEndAlien = min(vf, tf + .5 * dtAlien);
    float slotW = 0., slotWT = 0.;
    for (int j=0;j<METEOR_STEPS*4;++j) {
      if (T<.024) break;
      float dt, tCur;
      if (info.y > .5) {
        float tLo = t0Alien + (float(j) - .5) * dtAlien;
        if (tLo >= tEndAlien) break;
        dt = min(tLo + dtAlien, tEndAlien) - tLo;
        tCur = tLo + .5 * dt;
      } else {
        if (j >= nSteps) break;
        float x = (float(j)+offset)/float(nSteps);
        float lean = .54*smoothstep(.22,.68,-ray.y);
        dt = stride*(1.+lean*(1.-2.*x));
        tCur = mix(tn,tf,x*(1.+lean-lean*x));
      }
      vec3 wp = eye+ray*tCur;
      vec4 V = meteorVolAt(wp, i);
      // Land the first dense sample on the dust surface itself, not wherever
      // the jittered step fell inside it: the light changes within one cell
      // of the top, so a first hit that wanders by a step per pixel is grain.
      if (T > .9 && ditherK > .05) {
        float thr = .15 / max(dt, 1.);
        if (meteorSigma(V) > thr) {
          float ta = max(tn, tCur - dt), tb = tCur;
          for (int k = 0; k < 4; k++) {
            float tm = .5 * (ta + tb);
            vec4 vm = meteorVolAt(eye + ray * tm, i);
            if (meteorSigma(vm) > thr) { tb = tm; V = vm; } else ta = tm;
          }
          tCur = tb; wp = eye + ray * tCur;
        }
      }
      vec3 p = wp - box.xyz;
      float rDist = length(p.xz);
      vec2 rDir = p.xz * inversesqrt(max(4., dot(p.xz, p.xz)));
      float alignD = dot(rDir, dirH);
      float ang = atan(p.z, p.x + 1e-4);
      float alienAq2 = 99.;
      if (isAlien > .5 && alienStr > .01 && wp.y >= alienC.y - .35) {
        vec3 aq = vec3((wp.x - alienC.x) / alienRx, max(0., wp.y - alienC.y) / alienRy, (wp.z - alienC.z) / alienRx);
        alienAq2 = dot(aq, aq);
        if (alienAq2 < .98) continue;
      }
      float ember = 0., vaporJet = 0., ejectaCurtain = 0., curtGlow = 0.;
      // 1) Kinetic contact flash & angled vapor-plasma jet shooting downrange from impact.
      if (jetEnv > .001) {
        vec3 jp = p - vec3(0., contactY + crater * .06, 0.);
        float alongJ = dot(jp, jetAxis);
        if (alongJ > -crater * .32 && alongJ < jetLen * 1.35) {
          float jf = clamp(alongJ / max(1., jetLen), 0., 1.);
          float perpJ = length(jp - jetAxis * alongJ);
          float jetR = crater * (.28 + .42 * sqrt(jf)) * (1. - .34 * jf);
          if (perpJ < jetR * 2.0) {
            vec3 jq = vec3(jp.xz / max(4., crater * .26), (alongJ - age * (36. + 28. * sizeK)) / max(6., crater * .42)) + raySeed;
            // Same rule as the dust detail: octaves finer than the step fade
            // to their mean, or each pixel samples an unrelated value.
            float jScale = max(4., crater * .26);
            float jl1 = 1. - smoothstep(.9, 2.4, dt / jScale), jl2 = 1. - smoothstep(.9, 2.4, dt * 2.5 / jScale);
            float jn = mix(.5, mushNoise(jq), jl1) * .68 + mix(.5, mushNoise(jq * 2.5 + vec3(0., -age * 2.2, 0.)), jl2) * .32;
            float radialJ = (perpJ / max(1., jetR)) + .55 * (jn - .48);
            float endFade = smoothstep(-.28, .08, jf) * (1. - smoothstep(.55, 1.15, jf));
            vaporJet = jetEnv * (1. - smoothstep(.32, 1.08, radialJ)) * endFade;
            ember = vaporJet * (1. - .52 * jf) * smoothstep(.26, .82, jn) * exp(-age * (2.6 - 1.1 * sizeK));
          }
        }
        float coreR = crater * (.42 + .24 * sizeK);
        float cD = length(jp);
        if (cD < coreR * 1.35) {
          ember = max(ember, core * (1. - smoothstep(.08, coreR, cD)) * 1.55);
        }
      }
      // 2) Hollow 45-degree inverted-cone ballistic ejecta curtain (signature kinetic meteor silhouette).
      if (curtEnv > .001) {
        float hc = p.y - contactY;
        if (hc > -1.5 && hc < curtCurH * 1.22) {
          float obliqWall = clamp(1. + .64 * skew * alignD + .18 * skew * (1. - 2. * alignD * alignD), .34, 1.66);
          float hNorm = clamp(hc / max(4., curtCurH), 0., 1.);
          float flareSlope = (.88 + .26 * curtAge) * (.86 + .30 * max(0., alignD) * skew);
          float lipCurl = smoothstep(.56, 1.0, hNorm) * crater * (.20 + .38 * curtAge);
          float coneR = curtBaseR * obliqWall + max(0., hc) * flareSlope + lipCurl;
          float wallThick = max(3.6, crater * (.13 + .11 * curtAge));
          float drWall = (rDist - coneR) / wallThick;
          if (abs(drWall) < 2.2) {
            float wallShell = exp(-drWall * drWall);
            float nRays = 9. + 4. * sizeK;
            float rayRib = .50 + .50 * sin(ang * nRays + raySeed) * cos(ang * (nRays * .5 - 1.) - raySeed * 1.7);
            vec3 qCurt = vec3(p.xz / max(5., crater * .22) - rDir * (age * 2.2),
              (hc - age * (26. + 20. * sizeK)) / max(6., crater * .34)) + raySeed;
            float cScale = max(5., crater * .22);
            float cN1 = mix(.5, mushNoise(qCurt), 1. - smoothstep(.9, 2.4, dt / cScale));
            float cN2 = mix(.5, mushNoise(qCurt * 2.4 + vec3(cN1 * .4, -age * 1.6, 0.)), 1. - smoothstep(.9, 2.4, dt * 2.4 / cScale));
            float cNoise = .68 * cN1 + .32 * cN2;
            float hCap = smoothstep(-1.0, 4.5, hc) * (1. - smoothstep(.68, 1.08, hNorm));
            ejectaCurtain = curtEnv * wallShell * hCap * (.44 + .76 * rayRib) * smoothstep(.18, .72, cNoise) * obliqWall;
            curtGlow = ejectaCurtain * exp(-age * (2.5 - .85 * sizeK)) * (1. - smoothstep(0., .58, hNorm)) * (.5 + .5 * smoothstep(.42, .85, cNoise));
          }
        }
      }
      float sigma = meteorSigmaEx(V, sootExt);
      // A step much longer than the fluid's own cells lets one dense column
      // fall between samples on some pixels and not others: the dither then
      // shows as a stipple. Where a step is optically thick, sample its whole
      // length instead of one point in it.
      if (info.y > .5 ? (sigma * dt > .16 && dt > cell * 1.85) : (sigma * dt > .12 && dt > cell * 1.5)) {
        vec4 Va = meteorVolAt(wp - ray * dt * .34, i), Vb = meteorVolAt(wp + ray * dt * .34, i);
        V = info.y > .5 ? (Va + V * 2. + Vb) * .25 : (V + Va + Vb) / 3.;
        sigma = meteorSigmaEx(V, sootExt);
      }
      if (sigma < 1e-5 && ejectaCurtain < .001 && vaporJet < .001 && ember < .001) continue;
      float dust = 0., nMix = .5;
      if (sigma > 1e-5) {
        // Wind-advected domain-warped FBM billows so drifting clouds carry crisp rolling wisps instead of blurry blobs.
        vec3 advOff = info.y > .5 ? vec3(-wind.x * .82, -age * .09, -wind.y * .82) : vec3(0., -age * .04, 0.);
        vec3 dq = (wp + advOff) * detail + wind.w;
        float f1 = info.y > .5 ? .36 : .33;
        float f2 = info.y > .5 ? .82 : 1.0;
        float f3 = 1.72;
        float n1Raw = mushNoise(dq * f1);
        #if METEOR_STEPS > 8
          vec3 dq2 = info.y > .5
            ? (ALIEN_OCT_ROT * (dq * f2) + vec3(n1Raw * 1.15, -n1Raw * .32, -n1Raw * .95))
            : (dq + vec3(n1Raw * 1.2, 0., -n1Raw));
          float n2Raw = mushNoise(dq2);
          float n3Raw = info.y > .5 ? mushNoise(ALIEN_OCT_ROT * (dq2 * (f3 / f2)) + vec3(n2Raw * .85, n1Raw * .55, -n2Raw * .75)) : n2Raw;
        #else
          float n2Raw = n1Raw;
          float n3Raw = n1Raw;
        #endif
        // Gate octave LOD against full unclipped dtAlien so the terminal ground-contact sliver never pops noise in/out,
        // while keeping octaves 2 and 3 alive at normal isometric step lengths.
        float dtLod = info.y > .5 ? dtAlien : dt;
        float lod1 = info.y > .5 ? (1. - smoothstep(1.15, 3.6, dtLod * detail * f1)) : (1. - smoothstep(.9, 2.4, dt * detail * .33));
        float lod2 = info.y > .5 ? (1. - smoothstep(1.25, 3.8, dtLod * detail * f2)) : (1. - smoothstep(.9, 2.4, dt * detail));
        float lod3 = info.y > .5 ? (1. - smoothstep(.80, 2.6, dtLod * detail * f3)) : 0.;
        float detMul = info.y > .5 ? max(uMeteorLook.w, 1.0) : uMeteorLook.w;
        float n1 = mix(.5, n1Raw, lod1 * detMul), n2 = mix(.5, n2Raw, lod2 * detMul), n3 = mix(.5, n3Raw, lod3 * detMul);
        // Blend rotated FBM with mean-matched billow-cumulus lobes so edges stay soft and cores stay cohesive without Swiss-cheese holes.
        float thick = smoothstep(.002, info.y > .5 ? .034 : .03, sigma);
        float nFbm = info.y > .5 ? (.52 * n1 + .32 * n2 + .16 * n3) : (.65 * n1 + .35 * n2);
        float b1 = mix(.5, clamp((1. - abs(2. * n1Raw - 1.) - .22) / .78, 0., 1.), clamp(lod1 * detMul, 0., 1.));
        float b2 = mix(.5, clamp((1. - abs(2. * n2Raw - 1.) - .22) / .78, 0., 1.), clamp(lod2 * detMul, 0., 1.));
        float nPuff = info.y > .5 ? mix(nFbm, .62 * b1 + .38 * b2, .48) : nFbm;
        nMix = nPuff;
        dust = sigma * (info.y > .5
          ? mix(smoothstep(.08, .82, nPuff) * 1.44, .72 + .56 * nPuff, thick * .85)
          : mix(smoothstep(.28, .72, nMix) * 1.6, .75 + .5 * n1, thick));
        // Soft erosive dissolution during wind-drift aftermath: outer wisps peel away gently while dense cores stay cohesive and hole-free.
        if (info.y > .5 && VI.z < .995 && uAlienSmoke2.x > .01) {
          float erK = clamp(uAlienSmoke2.x, 0., 1.);
          float erodeAmt = smoothstep(0., .92, 1. - VI.z) * (.86 + .14 * erK);
          float coreBias = smoothstep(.001, .022, sigma) * .38;
          float eMask = smoothstep(erodeAmt - .42, erodeAmt + .42, nPuff + coreBias);
          dust *= mix(1., mix(.18 * VI.z, 1., eMask), erK) * smoothstep(0.0, 0.22, VI.z);
        }
      }
      float curtSigma = ((1.5 + .5 * sizeK) * ejectaCurtain + (.44 + .18 * sizeK) * vaporJet) * (.052 + .60 / max(24., crater));
      float trailSig = 0., trailTone = 0.;
      if (tK > 0. && sigma > 3e-4) {
        float sT = clamp(dot(wp - tP0, tDir), 0., uMeteorEntryK.y);
        vec3 tc = tP0 + tDir * sT;
        tc.xz += wind.xy * clamp((tc.y - box.y) * .0035, 0., .75);
        float dT = length(wp - tc) / tR;
        if (dT < 1.6) {
          trailSig = tK * exp(-2. * dT * dT) * smoothstep(5., 18., tc.y - box.y) * smoothstep(3e-4, 4e-3, sigma);
          // Fresh soot low and near the head, paler ash aloft and as it ages.
          trailTone = wAge;
        }
      }
      // Unified death-grade volumetric extinction: snaps swiftly from active fluidExtMul to full reboundOpacity on pinch-off.
      float alienWhiten = isAlien > .5 ? clamp(MG.w, 0., 1.) : 0.;
      float rbExtTgt = uAlienSmoke.x > .001 ? uAlienSmoke.x : max(uAlienOpt2.w, 0.54);
      float alienExt = mix(uAlienOpt2.w, rbExtTgt, smoothstep(0.0, 0.14, alienWhiten)) * uAlienOpt3.w;
      float strideExt = isDeath > .5
        ? (uAlienSmoke.z > .001 ? uAlienSmoke.z : 0.56)
        : (uAlienSmoke.y > .001 ? uAlienSmoke.y : 0.44);
      float rbAftExt = uAlienSmoke.x > .001 ? uAlienSmoke.x : 0.4;
      float ext = (dust + curtSigma + trailSig) * wind.z * (isAlien > .5 ? alienExt : isStride > .5 ? strideExt : isRiftAft > .5 ? rbAftExt : 1.0);
      if (ext <= 1e-4 && ember <= 1e-4 && curtGlow <= 1e-4) continue;
      // Self-shadow: optical depth toward the sun through the grid itself.
      float od = 0.;
      #if METEOR_STEPS > 8
        if (info.y > .5) {
          od += meteorSigmaEx(meteorVolAt(wp + sunDir * cell * 1.1, i), sootExt) * cell * 1.35;
          od += meteorSigmaEx(meteorVolAt(wp + sunDir * cell * 3.1, i), sootExt) * cell * 2.85;
          od += meteorSigmaEx(meteorVolAt(wp + sunDir * cell * 6.8, i), sootExt) * cell * 5.2;
          od += max(0., .60 - nMix) * dust * detailCell * 2.35;
        } else {
          od += meteorSigmaEx(meteorVolAt(wp + sunDir * cell * 1.5, i), sootExt) * cell * 1.5;
          od += meteorSigmaEx(meteorVolAt(wp + sunDir * cell * 4.5, i), sootExt) * cell * 3.;
          od += meteorSigmaEx(meteorVolAt(wp + sunDir * cell * 10., i), sootExt) * cell * 5.5;
        }
      #else
        od += meteorSigmaEx(meteorVolAt(wp + sunDir * cell * 4., i), sootExt) * cell * 8.;
      #endif
      float sunTrans = exp(-od * 1.6 - curtSigma * cell * 2.);
      float sunTrans2 = exp(-od * .44 - curtSigma * cell * .65);
      // Thermo-Chromatic 4-species optical shading (src/disaster/dust-material.js):
      // R=mineral fines (high scatter), G=coarse soil/rubble grit, B=thermal heat,
      // A=absorbing charcoal soot (low single-scattering albedo, high extinction).
      float temp = 1. - exp(-V.b * MC.w);
      float gritShare = V.g / max(1e-4, V.r + V.g);
      float sootShare = clamp((V.a * sootExt) / max(1e-5, .05 * V.r + .028 * V.g + sootExt * V.a), 0., 1.);
      // Nuclear starts as pulverized concrete grey across the whole fresh blast
      // ring before evolving smoothly into weathered mineral ash; meteor cools
      // radially outward from its incandescent excavation core.
      float rNorm = clamp(rDist / max(45., box.w * .52), 0., 1.4);
      float spatialCool = info.x > .5
        ? exp(-age / max(.5, VI.w) * (.85 + .22 * rNorm))
        : exp(-age / max(.5, VI.w) * (.55 + 1.15 * rNorm)) * (1. - .52 * rNorm);
      float warm = clamp(max(temp, spatialCool), 0., 1.);
      vec3 dustAlbedo = isAlien > .5
        // Unified sunlit concrete-to-pale-ash palette matching tripod death smoke (active crimson bounce comes from ring scatter below).
        ? mix(
            mix(mix(MD.rgb, MC.rgb, smoothstep(.002, .026, sigma)), ME.rgb, gritShare * .42),
            mix(vec3(.58, .57, .55), vec3(.78, .79, .80), smoothstep(.002, .026, sigma)),
            alienWhiten
          )
        : isStride > .5
          ? mix(isDeath > .5 ? MD.rgb : mix(MD.rgb, MC.rgb, .72), MC.rgb, smoothstep(.002, .022, sigma))
          : mix(MC.rgb, MD.rgb, clamp(smoothstep(0., .75, 1. - warm) + (nMix - .5) * 2. * ME.w, 0., 1.));
      if (isAlien < .5) dustAlbedo = mix(dustAlbedo, ME.rgb, gritShare * (isStride > .5 ? .55 : .8));
      // Unify aging tripod-death dust toward the same weathered pale-ash palette as drifting rift-rebound clouds.
      if (isDeath > .5 && MG.w > .005) {
        vec3 ashUni = mix(vec3(.56, .55, .53), vec3(.75, .76, .77), smoothstep(.002, .026, sigma));
        dustAlbedo = mix(dustAlbedo, ashUni, clamp(MG.w, 0., 1.));
      }
      // Pressure-drop condensation veil right outside the event horizon collar (adiabatic suction cooling).
      if (isAlien > .5 && alienStr > .05 && alienAq2 >= .98 && alienAq2 < 2.35) {
        float condK = (1.0 - smoothstep(1.35, 2.35, alienAq2)) * smoothstep(.98, 1.14, alienAq2) * alienStr * (.26 + .52 * wetK) * smoothstep(.001, .016, sigma);
        dustAlbedo = mix(dustAlbedo, vec3(.76, .81, .88), condK * .18);
      }
      vec3 skyTint = uSkyHorColG / max(1e-3, dot(uSkyHorColG, vec3(.3, .59, .11))) * dot(dustAlbedo, vec3(.3, .59, .11));
      float atmosK = (isStride > .5 && isDeath < .5) ? MD.w * .28 : MD.w;
      dustAlbedo = mix(dustAlbedo, skyTint, (1. - smoothstep(.0015, .02, sigma)) * atmosK * (1. - .6 * sootShare));
      // Wet-surface optical coupling during rain: damp mineral dust darkens and
      // shifts slightly toward cool muted wet slate instead of staying dry-pale.
      if (wetK > .01) {
        float albL = dot(dustAlbedo, vec3(.3, .59, .11));
        dustAlbedo = mix(dustAlbedo, vec3(albL) * vec3(.90, .93, .98), wetK * .32) * (1. - wetK * wetDark);
      }
      // Absorbing soot species pulls albedo deep dark and cuts multiple scattering (clears out as rebound smoke turns white!).
      float sootVis = sootShare * (isAlien > .5 ? .62 : .88) * (1.0 - 0.86 * alienWhiten);
      dustAlbedo = mix(dustAlbedo, MF.rgb, sootVis);
      dustAlbedo *= uMeteorLook.z;
      float scatterEff = 1. - .48 * sootShare;
      float dustGlow = MA.w * exp(-age / max(.1, MB.w)) * smoothstep(.26, .92, temp) * temp;
      vec3 dustEmit = isAlien > .5
        ? mix(vec3(1.05, 0.0, 0.22), vec3(1.95, 0.03, 0.42), smoothstep(.35, 1., temp)) * smoothstep(.18, .82, temp) * MA.w * (.26 / (1. + 1.05 * nightBoost)) * uAlienDbgA.z * uAlienOpt2.z
        : mix(MB.rgb, MA.rgb, smoothstep(.50, 1., temp)) * dustGlow;
      vec3 curtAlbedo = mix(vec3(.24, .21, .18), vec3(.48, .43, .37), clamp((p.y - contactY) / max(8., curtCurH), 0., 1.));
      float curtShare = curtSigma / max(1e-6, curtSigma + dust);
      vec3 albedo = mix(dustAlbedo, curtAlbedo, curtShare);
      // Same albedo ramp as the trail sprites (vfx-shader.js kind 11): soot, ash, then white condensate.
      vec3 trailAlb = mix(vec3(.095, .088, .092), vec3(.46, .45, .44), smoothstep(.5, 9., trailTone));
      trailAlb = mix(trailAlb, vec3(.74, .75, .77), smoothstep(8., 40., trailTone));
      albedo = mix(albedo, trailAlb, trailSig / max(1e-6, trailSig + dust + curtSigma));
      float hRel = max(0., wp.y - box.y);
      float aloft = smoothstep(4., 60., hRel);
      float multi = .24 * (1. - exp(-ext * cell * 2.4)) * (.22 + .78 * sunTrans2) * scatterEff;
      vec3 directL = uSunCol * sunDay * (sunTrans * phase * 1.18 + multi);
      vec3 shadowL = mix(uAmbCol * .58, uSkyHorColG * .36, .24 + .28 * aloft) * (.44 + .56 * aloft) * mix(1., .46, uNight);
      vec3 lit = albedo * (shadowL + directL);
      lit += mix(vec3(2.8,.78,.18),vec3(6.2,5.6,4.8),clamp(2.4*ember,0.,1.))*ember*(1.65 + .60*sizeK)*wind.z;
      lit += vec3(1.55,.42,.08)*curtGlow*(1.15 + .45 * sizeK)*wind.z;
      // Spatial thermal emission + localized fireball / city-fire internal scattering.
      float nightGlow = 1.0 + 1.35 * nightBoost;
      lit += dustEmit * nightGlow * wind.z;
      // HDR crimson scattering from the ground-anchored contact ring illuminating inward dust & dark smoke streams
      if (isAlien > .5 && alienStr > .01 && ext > 1e-4 && uAlienDbgA.z > .5) {
        vec3 dRing = wp - (alienC + vec3(0., 2.4, 0.));
        float dRing2 = dot(dRing, dRing);
        float ringS2 = max(64., alienRx * alienRx * 1.45);
        float ringCut = clamp(1. - dRing2 / (ringS2 * 3.2), 0., 1.);
        float ringAtt = (ringS2 / (ringS2 + dRing2)) * (ringCut * ringCut);
        float toRing = .45 + .55 * max(0., dot(normalize((alienC + vec3(0., 2.0, 0.)) - wp + vec3(0., 1e-4, 0.)), -ray));
        float dayNightR = mix(.22, .48, nightBoost);
        lit += vec3(1.25, 0.0, 0.28) * alienStr * thermBounce * ringAtt * toRing * (1. - .35 * sootShare) * dayNightR * min(1., ext * 22.) * wind.z * uAlienOpt2.z;
      }
      if (nukeFk > .005 && thermBounce > .001) {
        vec3 dfN = wp - nukeFc;
        float fbAtten = nukeFs2 / (nukeFs2 + dot(dfN, dfN));
        float inward = .55 + .45 * max(0., dot(normalize(nukeFc - wp + vec3(0., 1e-4, 0.)), -ray));
        // Subtle in daylight (competing with sun so early sweep stays crisp concrete grey),
        // dramatic localized inner-wall glow at night while outer sweep stays dark indigo.
        float fbDayNight = mix(.22, 1.05, nightBoost);
        lit += nukeCol * nukeFk * thermBounce * fbAtten * inward * (1. - .38 * sootShare) * fbDayNight * min(1., ext * 28.) * wind.z;
      }
      if (thermBounce > .001 && ext > 1e-4 && uFireLights[0].w > 0.) {
        vec3 fireScatter = vec3(0.);
        for (int fi = 0; fi < 4; fi++) {
          vec4 FL = uFireLights[fi];
          if (FL.w <= 0.) break;
          vec3 dfF = wp - FL.xyz;
          float fS2 = FL.w * FL.w;
          fireScatter += vec3(1.0, .42, .11) * uFireHeat[fi] * (fS2 / (fS2 + dot(dfF, dfF)));
        }
        lit += fireScatter * thermBounce * (.22 + .78 * nightBoost) * (1. - .35 * sootShare) * min(1., ext * 24.) * wind.z;
      }
      vec3 delta = p-vec3(0.,contactY+crater*.20,0.);
      float flashFall = crater*crater*(2.4 + 2.2 * sizeK);
      float heatPulse = max(core, jetEnv * exp(-age * (2.6 - .9 * sizeK)) * .52);
      lit += vec3(1.30,.56,.18)*heatPulse*nightGlow*(flashFall/(flashFall+dot(delta,delta)))*min(1.,ext*40.);
      float absorption = 1.-exp(-dt*ext);
      float dm = T * absorption;
      slotWT += tCur * dm;
      slotW += dm;
      col += dm*lit;
      T *= 1.-absorption;
    }
    hdr = hdr*T+col;
    gDustT *= T;
    if (slotW > 0.05) gDustDepth = min(gDustDepth, slotWT / slotW);
    gVolCover = 1.-(1.-gVolCover)*T;
  }
  return hdr;
}

// Exact convex ray-capsule entry/exit (ro, unit rd, pa->pb, r). Returns vec2(1e9, -1.) on miss.
vec2 rayCapsuleSpan(vec3 ro, vec3 rd, vec3 pa, vec3 pb, float r) {
  vec3 ba = pb - pa;
  vec3 oa = ro - pa;
  float baba = dot(ba, ba);
  float bard = dot(ba, rd);
  float baoa = dot(ba, oa);
  float rdoa = dot(rd, oa);
  float oaoa = dot(oa, oa);
  float r2 = r * r;
  float tn = 1e9, tf = -1e9;
  if (baba > 1e-4) {
    float a = baba - bard * bard;
    float b = baba * rdoa - baoa * bard;
    float c = baba * oaoa - baoa * baoa - r2 * baba;
    float h = b * b - a * c;
    if (h >= 0.0 && abs(a) > 1e-5) {
      float sh = sqrt(h);
      float t0 = (-b - sh) / a;
      float t1 = (-b + sh) / a;
      float y0 = baoa + t0 * bard;
      float y1 = baoa + t1 * bard;
      if (y0 >= 0.0 && y0 <= baba) { tn = min(tn, t0); tf = max(tf, t0); }
      if (y1 >= 0.0 && y1 <= baba) { tn = min(tn, t1); tf = max(tf, t1); }
    }
  }
  {
    float h = rdoa * rdoa - (oaoa - r2);
    if (h >= 0.0) {
      float sh = sqrt(h);
      tn = min(tn, -rdoa - sh); tf = max(tf, -rdoa + sh);
    }
  }
  {
    vec3 ob = ro - pb;
    float b = dot(rd, ob);
    float h = b * b - (dot(ob, ob) - r2);
    if (h >= 0.0) {
      float sh = sqrt(h);
      tn = min(tn, -b - sh); tf = max(tf, -b + sh);
    }
  }
  return tn < tf ? vec2(tn, tf) : vec2(1e9, -1.0);
}

// Evaluates one continuous swept-capsule wake ribbon at world position wp using immutable
// Lagrangian birth coordinates B (zero beading, zero downward marching, anisotropic expansion).
bool evalWakeRibbon(
  vec3 wp, int rib, int nNodes, vec3 c0, vec3 axis, float len2,
  vec4 h2, bool fullOct,
  out float outSig, out float outAge, out float outHeat, out float outRad,
  out float outUR, out float outShape, out float outTipGlow
) {
  int nSeg = nNodes - 1;
  if (nSeg <= 0) return false;
  float sNorm = clamp(dot(wp - c0, axis) / len2, 0.0, 1.0);
  int kHint = clamp(int(sNorm * float(nSeg)), 0, nSeg - 1);
  int kLo = max(0, kHint - 4);
  int kHi = min(nSeg - 1, kHint + 4);
  vec4 prevP = texelFetch(tWakeSpine, ivec2(kLo * 3, rib), 0);
  float bestD2 = 1e18, bestF = 0.0, bestRad = 1.0;
  int bestK = kLo;
  vec3 bestPerp = vec3(0.0), bestDir = vec3(0.0, -1.0, 0.0);
  for (int stepK = 0; stepK < 9; stepK++) {
    int k = kLo + stepK;
    if (k > kHi) break;
    vec4 curP = texelFetch(tWakeSpine, ivec2((k + 1) * 3, rib), 0);
    vec3 ba = curP.xyz - prevP.xyz;
    vec3 pa = wp - prevP.xyz;
    float ba2 = dot(ba, ba);
    float f = ba2 > 1e-4 ? clamp(dot(pa, ba) / ba2, 0.0, 1.0) : 0.0;
    vec3 diff = pa - ba * f;
    float d2 = dot(diff, diff);
    if (d2 < bestD2) {
      bestD2 = d2;
      bestF = f;
      bestK = k;
      bestRad = max(1.0, mix(prevP.w, curP.w, f));
      bestPerp = diff;
      bestDir = ba2 > 1e-4 ? ba * inversesqrt(ba2) : vec3(0.0, -1.0, 0.0);
    }
    prevP = curP;
  }
  float boundR = bestRad * 1.98;
  if (bestD2 > boundR * boundR) return false;

  vec4 Ba = texelFetch(tWakeSpine, ivec2(bestK * 3 + 1, rib), 0);
  vec4 Bb = texelFetch(tWakeSpine, ivec2((bestK + 1) * 3 + 1, rib), 0);
  vec4 Ma = texelFetch(tWakeSpine, ivec2(bestK * 3 + 2, rib), 0);
  vec4 Mb = texelFetch(tWakeSpine, ivec2((bestK + 1) * 3 + 2, rib), 0);
  vec3 B = mix(Ba.xyz, Bb.xyz, bestF);
  float age = max(0.0, mix(Ba.w, Bb.w, bestF));
  float r0 = max(1.0, mix(Ma.x, Mb.x, bestF));
  float dens = max(0.0, mix(Ma.y, Mb.y, bestF));
  float heat = clamp(mix(Ma.z, Mb.z, bestF), 0.0, 1.0);
  float arcS = mix(Ma.w, Mb.w, bestF);
  float life = max(10.0, h2.w);
  float lifeT = age / life;
  if (dens <= 0.001 || lifeT >= 0.999) return false;

  // Anisotropic atmospheric stratification: aged wakes spread wider horizontally than vertically.
  vec3 pAniso = bestPerp;
  pAniso.y *= 1.0 + 0.30 * smoothstep(10.0, 70.0, age);
  float uR = length(pAniso) / bestRad;
  if (uR > 1.95) return false;

  // Transverse-only expansion in material coordinates; longitudinal B stays pinned in world space.
  float along = dot(bestPerp, bestDir);
  vec3 dPerp = bestPerp - bestDir * along;
  float stretchInv = mix(1.0, clamp(r0 / bestRad, 0.12, 1.0), 0.52);
  vec3 matPos = B + dPerp * stretchInv + bestDir * along;
  float freq = 1.0 / clamp(r0 * 1.55, 5.5, 28.0);
  vec3 q = matPos * freq + h2.x * 37.1;
  // Static zero-mean 3D curl bloom scaled by sqrt(age): billows swell outward in place with zero marching drift.
  vec3 qw = q;
  if (fullOct) {
    float bloomAmp = min(1.35, 0.22 * sqrt(age) + 0.008 * age);
    vec3 warp = vec3(
      mushNoise(q * 0.62 + vec3(11.3, 4.7, 19.1)),
      mushNoise(q * 0.62 + vec3(27.1, -8.3, 5.9)),
      mushNoise(q * 0.62 + vec3(-14.2, 23.5, 43.7))
    ) - 0.5;
    qw += warp * bloomAmp;
  }
  float n1 = mushNoise(qw);
  float n2 = fullOct ? mushNoise(ALIEN_OCT_ROT * (qw * 2.18) + vec3(3.7, -5.1, 2.3)) : n1;
  #if METEOR_STEPS > 8
    float fbm = fullOct
      ? (0.52 * n1 + 0.32 * n2 + 0.16 * mushNoise(ALIEN_OCT_ROT * (ALIEN_OCT_ROT * (qw * 4.55)) + vec3(-2.4, 6.2, 1.9)))
      : (0.72 * n1 + 0.28 * n2);
  #else
    float fbm = 0.68 * n1 + 0.32 * n2;
  #endif
  float billow = 1.0 - abs(2.0 * n1 - 1.0);
  float nShape = mix(fbm, 0.62 * billow + 0.38 * n2, 0.42);

  float turbExpand = (nShape - 0.46) * (0.68 + 0.38 * smoothstep(2.0, 28.0, age));
  float core = 1.0 - smoothstep(0.18, 1.52, uR - turbExpand);
  float coreSoft = core * core * (3.0 - 2.0 * core);
  // Keep the blazing plasma nose unobstructed while blooming smoke cleanly from behind its sheath.
  float tipSmoke = 1.0, tipGlow = 0.0;
  if (h2.y > 0.01) {
    float arcFromTip = max(0.0, h2.z - arcS);
    tipSmoke = smoothstep(r0 * 1.15, r0 * 4.6, arcFromTip);
    tipGlow = smoothstep(0.0, r0 * 1.35, arcFromTip) * (1.0 - smoothstep(r0 * 1.4, r0 * 8.5, arcFromTip)) * h2.y;
  }
  float dil = pow(clamp(r0 / bestRad, 0.01, 1.0), 1.08);
  float erode = smoothstep(0.55, 0.98, lifeT);
  float lifeFade = (1.0 - smoothstep(0.68, 1.0, lifeT)) * smoothstep(erode - 0.42, erode + 0.42, nShape + 0.25 * (1.0 - lifeT));
  float baseExt = 0.115 / max(0.45, sqrt(r0 / 14.0));
  float sig = baseExt * coreSoft * dens * tipSmoke * dil * lifeFade * (0.62 + 0.76 * nShape);
  if (sig <= 1e-5 && tipGlow <= 1e-3) return false;
  outSig = sig;
  outAge = age;
  outHeat = heat;
  outRad = bestRad;
  outUR = uR;
  outShape = nShape;
  outTipGlow = tipGlow * exp(-uR * uR * 1.8) * (0.55 + 0.45 * nShape);
  return true;
}

// Single-pass continuous volumetric raymarch for all active meteor & fragment wakes,
// interleaved cleanly at gDustDepth with meteorField (front/back transmittance exact).
vec3 meteorWake(vec3 hdrCur, vec3 hdrPreDust, vec3 eye, vec3 ray, float limit) {
  if (uWakeCount <= 0 || uMeteorFx.z <= 0.005) return hdrCur;
  #if METEOR_STEPS > 8
    const int WAKE_RIB_CAP = 32;
    const int WAKE_STEP_CAP = 36;
  #else
    const int WAKE_RIB_CAP = 16;
    const int WAKE_STEP_CAP = 20;
  #endif
  int hitIdx[6];
  int hitN[6];
  vec3 hitC0[6];
  vec3 hitAx[6];
  vec4 hitH2[6];
  float hitL2[6];
  float hitTn[6];
  float hitTf[6];
  float hitRad[6];
  int nHit = 0;
  for (int r = 0; r < WAKE_RIB_CAP; r++) {
    if (r >= uWakeCount) break;
    vec4 h0 = texelFetch(tWakeSpine, ivec2(96, r), 0);
    vec4 h1 = texelFetch(tWakeSpine, ivec2(97, r), 0);
    int nNodes = int(h1.w + 0.5);
    if (nNodes < 2 || h0.w <= 0.5) continue;
    vec2 sp = rayCapsuleSpan(eye, ray, h0.xyz, h1.xyz, h0.w);
    float rn = max(0.0, sp.x);
    float rf = min(limit, sp.y);
    if (rn >= rf) continue;
    vec4 h2 = texelFetch(tWakeSpine, ivec2(98, r), 0);
    vec4 h3 = texelFetch(tWakeSpine, ivec2(99, r), 0);
    vec3 ax = h1.xyz - h0.xyz;
    float l2 = max(1e-4, dot(ax, ax));
    // Insertion sort front-to-back by entry distance rn (at most 6 overlapping ribbons per pixel).
    int pos = nHit;
    if (nHit < 6) {
      nHit++;
    } else if (rn >= hitTn[5]) {
      continue;
    } else {
      pos = 5;
    }
    for (int s = 5; s > 0; s--) {
      if (s > pos) continue;
      if (rn < hitTn[s - 1]) {
        hitIdx[s] = hitIdx[s - 1]; hitN[s] = hitN[s - 1]; hitC0[s] = hitC0[s - 1];
        hitAx[s] = hitAx[s - 1]; hitH2[s] = hitH2[s - 1]; hitL2[s] = hitL2[s - 1];
        hitTn[s] = hitTn[s - 1]; hitTf[s] = hitTf[s - 1]; hitRad[s] = hitRad[s - 1];
        pos = s - 1;
      } else {
        break;
      }
    }
    hitIdx[pos] = r; hitN[pos] = nNodes; hitC0[pos] = h0.xyz;
    hitAx[pos] = ax; hitH2[pos] = h2; hitL2[pos] = l2;
    hitTn[pos] = rn; hitTf[pos] = rf; hitRad[pos] = max(2.0, h3.x);
  }
  if (nHit == 0) return hdrCur;

  vec3 sunDir = normalize(uMushSun + vec3(0.0, 1e-4, 0.0));
  float sunDay = smoothstep(-0.04, 0.14, sunDir.y);
  float wetK = clamp(uWet, 0.0, 1.0);
  float nightBoost = smoothstep(0.12, 0.85, uNight);
  float phase = 0.56 + 0.30 * hgPhase(dot(ray, sunDir), 0.52) + 0.14 * hgPhase(dot(ray, sunDir), -0.22);
  // Subtle time-locked interleaved gradient offset prevents slice banding without noisy post-TAA stipple.
  float jit = 0.5 + (ign(gl_FragCoord.xy) - 0.5) * 0.44;

  vec3 colF = vec3(0.0), colB = vec3(0.0);
  float tF = 1.0, tB = 1.0;
  int g = 0;
  for (int gi = 0; gi < 6; gi++) {
    if (g >= nHit || tF < 0.015) break;
    float gTn = hitTn[g], gTf = hitTf[g], gMinR = hitRad[g];
    int gEnd = g + 1;
    for (int gj = 0; gj < 6; gj++) {
      if (gEnd >= nHit || hitTn[gEnd] > gTf + 4.0) break;
      gTf = max(gTf, hitTf[gEnd]);
      gMinR = min(gMinR, hitRad[gEnd]);
      gEnd++;
    }
    float spanLen = gTf - gTn;
    int nSteps = clamp(int(ceil(spanLen / max(4.2, gMinR * 0.55))), 12, WAKE_STEP_CAP);
    float dt = spanLen / float(nSteps);
    for (int j = 0; j < WAKE_STEP_CAP; j++) {
      if (j >= nSteps || tF < 0.015) break;
      float tCur = gTn + (float(j) + jit) * dt;
      vec3 wp = eye + ray * tCur;
      float sigSum = 0.0, ageAcc = 0.0, heatAcc = 0.0, radAcc = 0.0, shapeAcc = 0.0, glowAcc = 0.0, emberAcc = 0.0;
      for (int m = 0; m < 6; m++) {
        if (m < g || m >= gEnd) continue;
        if (tCur < hitTn[m] || tCur > hitTf[m]) continue;
        float rSig, rAge, rHeat, rRad, rUR, rShape, rGlow;
        if (evalWakeRibbon(wp, hitIdx[m], hitN[m], hitC0[m], hitAx[m], hitL2[m], hitH2[m], true,
            rSig, rAge, rHeat, rRad, rUR, rShape, rGlow)) {
          sigSum += rSig;
          ageAcc += rAge * rSig;
          heatAcc += rHeat * rSig;
          radAcc += rRad * rSig;
          shapeAcc += rShape * rSig;
          glowAcc += rGlow;
          emberAcc += exp(-rAge * 2.8) * rHeat * exp(-rUR * rUR * 1.8) * rSig;
        }
      }
      if (sigSum <= 1e-5 && glowAcc <= 1e-3) continue;
      float invS = 1.0 / max(sigSum, 1e-5);
      float wAge = ageAcc * invS;
      float wRad = max(2.0, radAcc * invS);
      float wShape = shapeAcc * invS;
      float ext = sigSum * uMeteorFx.z;

      // Coherent 2-tap sun-direction self-shadow across the unified volume (no per-sphere hemispheres).
      float od = 0.0;
      if (ext > 1e-4 && sunDay > 0.01) {
        vec3 sp1 = wp + sunDir * (wRad * 0.58);
        vec3 sp2 = wp + sunDir * (wRad * 1.48);
        float s1, s2, dA, dH, dR, dU, dSh, dG;
        for (int m = 0; m < 6; m++) {
          if (m < g || m >= gEnd) continue;
          if (evalWakeRibbon(sp1, hitIdx[m], hitN[m], hitC0[m], hitAx[m], hitL2[m], hitH2[m], false, s1, dA, dH, dR, dU, dSh, dG))
            od += s1 * (wRad * 0.72);
          if (evalWakeRibbon(sp2, hitIdx[m], hitN[m], hitC0[m], hitAx[m], hitL2[m], hitH2[m], false, s2, dA, dH, dR, dU, dSh, dG))
            od += s2 * (wRad * 1.08);
        }
        od += max(0.0, 0.58 - wShape) * ext * wRad * 0.52;
      }
      float sunTrans = exp(-od * 1.45);
      float sunTrans2 = exp(-od * 0.42);
      float powder = 0.48 + 0.52 * (1.0 - exp(-ext * wRad * 1.35));

      // Age-dependent cooling: dark ablated soot -> mid-grey ash -> pale atmospheric condensate.
      vec3 wakeAlb = mix(vec3(0.085, 0.080, 0.084), vec3(0.46, 0.46, 0.47), smoothstep(0.6, 8.5, wAge));
      float white = smoothstep(7.0, 34.0, wAge);
      vec3 condCol = mix(vec3(0.78, 0.80, 0.83), vec3(0.84, 0.86, 0.89), wetK * 0.5);
      wakeAlb = mix(wakeAlb, condCol, white) * (1.0 - wetK * 0.20 * (1.0 - 0.5 * white));

      float aloft = smoothstep(20.0, 420.0, wp.y);
      float multi = mix(0.18, 0.34, white) * (1.0 - exp(-ext * wRad * 1.6)) * (0.28 + 0.72 * sunTrans2);
      vec3 directL = uSunCol * sunDay * (sunTrans * phase * powder * 1.12 + multi);
      vec3 shadowL = mix(uAmbCol * 0.62, uSkyHorColG * 0.38, 0.28 + 0.32 * aloft) * (0.50 + 0.50 * aloft) * mix(1.0, 0.48, uNight);
      vec3 lit = wakeAlb * (shadowL + directL);

      // Local entry plasma & impact flash scattering.
      if (uEntryLight.w > 0.01) {
        vec3 de = wp - uEntryLight.xyz;
        float eS2 = max(120.0, uEntryLight.w * uEntryLight.w * 1.6);
        lit += vec3(1.25, 0.58, 0.18) * (eS2 / (eS2 + dot(de, de))) * (0.45 + 0.85 * nightBoost) * wakeAlb;
      }
      if (uFlashK > 0.01) {
        vec3 df = wp - uFlashLight.xyz;
        float fS2 = max(400.0, uFlashLight.w * uFlashLight.w * 1.4);
        lit += vec3(1.0, 0.82, 0.58) * uFlashK * (fS2 / (fS2 + dot(df, df))) * (0.25 + 0.75 * nightBoost) * wakeAlb;
      }
      // Incandescent inner ablation throat directly behind the blazing meteor head.
      lit += vec3(3.0, 0.68, 0.10) * (emberAcc * invS) * (0.42 + 0.65 * nightBoost);

      float absorption = 1.0 - exp(-dt * ext);
      vec3 emitTip = vec3(3.4, 0.92, 0.18) * glowAcc * (0.012 + 0.016 * nightBoost) * dt;
      if (tCur < gDustDepth) {
        colF += tF * (absorption * lit + emitTip);
        tF *= 1.0 - absorption;
      } else {
        colB += tB * (absorption * lit + emitTip);
        tB *= 1.0 - absorption;
      }
    }
    g = gEnd;
  }
  vec3 dustCol = max(vec3(0.0), hdrCur - hdrPreDust * gDustT);
  return ((hdrPreDust * tB + colB) * gDustT + dustCol) * tF + colF;
}
`;
