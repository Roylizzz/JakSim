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
// x ejecta curtain, y contact vapour jet, z entry trail inside the dust and its ground shadow.
uniform vec3 uMeteorFx;
uniform vec4 uMeteorVolBox[3], uMeteorVolInfo[3];
uniform int uMeteorFieldCount, uMeteorTrailCount, uMeteorPlumeCount;
uniform vec4 uMeteorContactY;
uniform vec2 uMeteorFieldAir[3];
uniform vec4 uMeteorFieldBox[3], uMeteorFieldInfo[3], uMeteorFieldDrift[3], uMeteorFieldDir[3];
uniform vec4 uMeteorTrailA[3], uMeteorTrailB[3], uMeteorTrailC[3];
uniform vec4 uMeteorPlumeA[3], uMeteorPlumeB[3];
uniform vec4 uMeteorEntryPos, uMeteorEntryDir, uMeteorEntryK;
// Dust material per field (src/disaster/dust-material.js), linear colours:
// A hot + glow, B warm + glow seconds, C body + heat-to-temperature,
// D cold ash + atmospheric take-up, E soil + mixing mottle,
// F absorbing soot/species2 + soot extinction, G phase g + wet darken + thermal bounce.
uniform vec4 uMeteorMatA[3], uMeteorMatB[3], uMeteorMatC[3], uMeteorMatD[3], uMeteorMatE[3], uMeteorMatF[3], uMeteorMatG[3];
// Street-level surge (surge-layer.js): state (depth, u, v, bed above
// ground zero), x0, z0, L, field + 1 | density, ground y, slab top, crater depth.
uniform sampler2D tSurgeVol;
uniform vec4 uSurgeBox, uSurgeK;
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

// q in [0,1]^3 over the slot's box. Linear inside a slice tile (clamped half
// a texel in, so tiles never bleed), linear between the two nearest slices.
vec4 meteorVol(vec3 q, float slot) {
  vec4 G = uMeteorVolGrid;
  if (any(lessThan(q, vec3(0.))) || any(greaterThan(q, vec3(1.)))) return vec4(0.);
  float ty = ceil(G.y / G.w);
  vec2 size = vec2(textureSize(tMeteorVol, 0));
  float sy = clamp(q.y * G.y - .5, 0., G.y - 1.), s0 = floor(sy), s1 = min(s0 + 1., G.y - 1.);
  vec2 loc = clamp(q.xz * G.xz, vec2(.5), G.xz - .5);
  vec2 base = vec2(0., slot * G.z * ty);
  vec2 t0 = vec2(mod(s0, G.w), floor(s0 / G.w)) * G.xz, t1 = vec2(mod(s1, G.w), floor(s1 / G.w)) * G.xz;
  vec4 a = textureLod(tMeteorVol, (base + t0 + loc) / size, 0.);
  vec4 b = textureLod(tMeteorVol, (base + t1 + loc) / size, 0.);
  return mix(a, b, sy - s0);
}
vec4 meteorVolAt(vec3 world, int i) {
  vec4 B = uMeteorVolBox[i], I = uMeteorVolInfo[i];
  vec3 q = (world - B.xyz) / vec3(B.w, I.x, B.w);
  // Fade to nothing at the box walls and lid: a hard cut there is a plane
  // the jittered march samples on some pixels and not others.
  // Round, not square: a box-shaped fade reads as a square sweep.
  float edge = (1. - smoothstep(.4, .49, length(q.xz - .5))) * smoothstep(0., .1, 1. - q.y);
  vec4 v = meteorVol(q, I.y) * edge;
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
    for (int i = 0; i < 3; i++) {
      if (i >= uMeteorFieldCount) break;
      vec4 B = uMeteorVolBox[i], I = uMeteorVolInfo[i];
      // The sun ray's own stretch inside the box: a ground point outside it
      // is still shaded by dust inside under a low sun. Testing the point
      // against the box instead cut the shadow off square at the walls.
      vec3 bMin = B.xyz, bMax = B.xyz + vec3(B.w, I.x, B.w);
      vec3 sInv = 1. / mix(vec3(1e-5), sun, greaterThan(abs(sun), vec3(1e-5)));
      vec3 ta = (bMin - surface) * sInv, tb = (bMax - surface) * sInv;
      vec3 tlo = min(ta, tb), thi = max(ta, tb);
      float t0 = max(0., max(tlo.x, max(tlo.y, tlo.z))), t1 = min(thi.x, min(thi.y, thi.z));
      if (t1 <= t0) continue;
      float run = t1 - t0, od = 0.;
      for (int k = 0; k < 6; k++) {
        float t = t0 + run * (float(k) + .5) / 6.;
        od += meteorSigma(meteorVolAt(surface + sun * t, i)) * run / 6.;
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
  vec3 inv = 1. / mix(vec3(.00001),ray,greaterThan(abs(ray),vec3(.00001)));
  vec3 sunDir = normalize(uMushSun + vec3(0., .0001, 0.));
  float sunDay = smoothstep(-.04, .12, sunDir.y);
  float wetK = clamp(uWet, 0., 1.);
  float nightBoost = smoothstep(.12, .85, uNight);
  for (int i=0;i<3;++i) {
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
    // A surface burst's sweep: no contact jet, curtain, flash core or trail.
    float kinetic = 1. - step(.5, info.x);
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
    float curtEnv = smoothstep(.02, .11, age) * (1. - smoothstep(.22, .55, curtAge)) * uMeteorFx.x * kinetic;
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
    float vn=max(0.,max(lo.x,max(lo.y,lo.z))), vf=min(limit,min(hi.x,min(hi.y,hi.z)));
    float tn = 1e9, tf = -1.;
    if (vn < vf) {
      const int PROBES = METEOR_STEPS > 8 ? 16 : 6;
      float ps = (vf - vn) / float(PROBES);
      for (int k = 0; k < PROBES; k++) {
        float tp = vn + (float(k) + .5) * ps;
        if (meteorSigma(meteorVolAt(eye + ray * tp, i)) > 2e-5) { tn = min(tn, tp - ps); tf = max(tf, tp + ps); }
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
    int nSteps = clamp(int(float(contact ? METEOR_STEPS * 2 : METEOR_STEPS) * uMeteorMarch.y + .5), 4, METEOR_STEPS * 4);
    float stride = (tf-tn)/float(nSteps), T = 1.;
    vec3 col = vec3(0.);
    // White-noise step offset, not interleaved gradient noise: this pass runs
    // after TAA, and the bokeh pass decimates it to 1/2 and 1/4 res then
    // gathers on a fixed 12-tap ring. IGN's lattice aliases through that into
    // a dot grid over every out-of-focus dust column; white noise just blurs.
    vec3 oq = fract(vec3(gl_FragCoord.xyx) * vec3(.1031, .1030, .0973));
    oq += dot(oq, oq.yxz + 33.33);
    float offset = mix(.5, fract((oq.x + oq.y) * oq.z), clamp(uMeteorMarch.x, 0., 1.));
    // Sub-voxel detail scaled to the grid: erodes edges into filaments,
    // never adds mass where the fluid has none.
    float cell = VB.w / uMeteorVolGrid.x;
    float detail = 1. / max(3., cell * .9);
    // The entry trail, where it runs through the dust. Its sprites (effects.js
    // WAKE) write no depth and this pass draws over them, so inside the dust
    // the trail is drawn here, in depth order with the dust: in front it
    // covers the dust, behind it is covered. In clear air the sprites show.
    vec3 tDir = normalize(-uMeteorEntryDir.xyz + vec3(0., 1e-4, 0.));
    vec3 tP0 = uMeteorEntryPos.xyz + vec3(wind.x, 0., wind.y) * .85;
    // Same spread as vfx-view.js wakeRadius (k1 3.2, k2 .022), x2 for the tube.
    float wAge = max(0., uMeteorEntryDir.w);
    float tR = max(13., 2. * sqrt(uMeteorEntryPos.w * uMeteorEntryPos.w * .72 + 3.2 * wAge + .022 * wAge * wAge));
    float tK = uMeteorEntryK.y > 1. && kinetic > .5 ? uMeteorFx.z * (.6 + .4 * clamp(uMeteorEntryK.x, 0., 1.))
      * (1. - .8 * smoothstep(55., 138., wAge)) * (1. - smoothstep(120., 140., wAge)) / tR : 0.;
    for (int j=0;j<METEOR_STEPS*4;++j) {
      if (j >= nSteps) break;
      if (T<.024) break;
      float x = (float(j)+offset)/float(nSteps);
      float lean = .54*smoothstep(.22,.68,-ray.y);
      float dt = stride*(1.+lean*(1.-2.*x));
      float tCur = mix(tn,tf,x*(1.+lean-lean*x));
      vec3 wp = eye+ray*tCur;
      // Land the first dense sample on the dust surface itself, not wherever
      // the jittered step fell inside it: the light changes within one cell
      // of the top, so a first hit that wanders by a step per pixel is grain.
      if (T > .9) {
        float thr = .15 / max(dt, 1.);
        if (meteorSigma(meteorVolAt(wp, i)) > thr) {
          float ta = max(tn, tCur - dt), tb = tCur;
          for (int k = 0; k < 4; k++) {
            float tm = .5 * (ta + tb);
            if (meteorSigma(meteorVolAt(eye + ray * tm, i)) > thr) tb = tm; else ta = tm;
          }
          tCur = tb; wp = eye + ray * tCur;
        }
      }
      vec3 p = wp - box.xyz;
      float rDist = length(p.xz);
      vec2 rDir = p.xz * inversesqrt(max(4., dot(p.xz, p.xz)));
      float alignD = dot(rDir, dirH);
      float ang = atan(p.z, p.x + 1e-4);
      vec4 V = meteorVolAt(wp, i);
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
      if (sigma * dt > .12 && dt > cell * 1.5) {
        vec4 Va = meteorVolAt(wp - ray * dt * .34, i), Vb = meteorVolAt(wp + ray * dt * .34, i);
        V = (V + Va + Vb) / 3.;
        sigma = meteorSigmaEx(V, sootExt);
      }
      if (sigma < 1e-5 && ejectaCurtain < .001 && vaporJet < .001 && ember < .001) continue;
      float dust = 0., nMix = .5;
      if (sigma > 1e-5) {
        // Billows about three cells across, then voxel-scale grain.
        vec3 dq = wp * detail + vec3(0., -age * .04, 0.) + wind.w;
        float n1 = mushNoise(dq * .33);
        #if METEOR_STEPS > 8
          float n2 = mushNoise(dq + vec3(n1 * 1.2, 0., -n1));
        #else
          float n2 = n1;
        #endif
        // A step longer than a noise wavelength samples it at random: every
        // pixel lands on an unrelated value and the column turns to grain.
        // Fade each octave toward its mean as the step outgrows it.
        float lod1 = 1. - smoothstep(.9, 2.4, dt * detail * .33), lod2 = 1. - smoothstep(.9, 2.4, dt * detail);
        n1 = mix(.5, n1, lod1 * uMeteorLook.w); n2 = mix(.5, n2, lod2 * uMeteorLook.w);
        // Thin parts erode into filaments; thick cores stay solid.
        float thick = smoothstep(.002, .03, sigma);
        nMix = .65 * n1 + .35 * n2;
        dust = sigma * mix(smoothstep(.28, .72, .65 * n1 + .35 * n2) * 1.6, .75 + .5 * n1, thick);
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
      float ext = (dust + curtSigma + trailSig) * wind.z;
      // Self-shadow: optical depth toward the sun through the grid itself.
      float od = 0.;
      #if METEOR_STEPS > 8
        od += meteorSigmaEx(meteorVolAt(wp + sunDir * cell * 1.5, i), sootExt) * cell * 1.5;
        od += meteorSigmaEx(meteorVolAt(wp + sunDir * cell * 4.5, i), sootExt) * cell * 3.;
        od += meteorSigmaEx(meteorVolAt(wp + sunDir * cell * 10., i), sootExt) * cell * 5.5;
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
      vec3 dustAlbedo = mix(MC.rgb, MD.rgb, clamp(smoothstep(0., .75, 1. - warm) + (nMix - .5) * 2. * ME.w, 0., 1.));
      dustAlbedo = mix(dustAlbedo, ME.rgb, gritShare * .8);
      vec3 skyTint = uSkyHorColG / max(1e-3, dot(uSkyHorColG, vec3(.3, .59, .11))) * dot(dustAlbedo, vec3(.3, .59, .11));
      dustAlbedo = mix(dustAlbedo, skyTint, (1. - smoothstep(.0015, .02, sigma)) * MD.w * (1. - .6 * sootShare));
      // Wet-surface optical coupling during rain: damp mineral dust darkens and
      // shifts slightly toward cool muted wet slate instead of staying dry-pale.
      if (wetK > .01) {
        float albL = dot(dustAlbedo, vec3(.3, .59, .11));
        dustAlbedo = mix(dustAlbedo, vec3(albL) * vec3(.90, .93, .98), wetK * .32) * (1. - wetK * wetDark);
      }
      // Absorbing soot species pulls albedo deep dark and cuts multiple scattering.
      dustAlbedo = mix(dustAlbedo, MF.rgb, sootShare * .88);
      dustAlbedo *= uMeteorLook.z;
      float scatterEff = 1. - .48 * sootShare;
      float dustGlow = MA.w * exp(-age / max(.1, MB.w)) * smoothstep(.26, .92, temp) * temp;
      vec3 dustEmit = mix(MB.rgb, MA.rgb, smoothstep(.50, 1., temp)) * dustGlow;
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
      col += T*absorption*lit;
      T *= 1.-absorption;
    }
    hdr = hdr*T+col;
    gVolCover = 1.-(1.-gVolCover)*T;
  }
  return hdr;
}
`;
