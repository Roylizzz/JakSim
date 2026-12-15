// Terrain-relative meteor dust & billowing smoke field. Integrates up to opaque
// depth so foreground buildings clip it, starts thin & ground-hugging initially,
// lofts buoyantly into wind shear, matches the crisp self-shadowed volumetric
// smoke grammar of the meteor entry trail, and preserves the trail corridor.
export const meteorFieldGLSL = /* glsl */`
uniform sampler2D tMeteorField;
uniform int uMeteorFieldCount, uMeteorTrailCount, uMeteorPlumeCount;
uniform vec4 uMeteorContactY;
uniform vec2 uMeteorFieldAir[3];
uniform vec4 uMeteorFieldBox[3], uMeteorFieldInfo[3], uMeteorFieldFrame[3], uMeteorFieldDrift[3], uMeteorFieldDir[3];
uniform vec4 uMeteorTrailA[3], uMeteorTrailB[3], uMeteorTrailC[3];
uniform vec4 uMeteorPlumeA[3], uMeteorPlumeB[3];
uniform vec4 uMeteorEntryPos, uMeteorEntryDir, uMeteorEntryK;

vec4 meteorTex(vec2 xz, vec4 frame, float width) {
  vec2 uv = (clamp(xz,0.,1.)*(width-1.)+.5)/width;
  vec4 a = textureLod(tMeteorField,vec2(uv.x,(uv.y+frame.x)/frame.w),0.);
  vec4 b = textureLod(tMeteorField,vec2(uv.x,(uv.y+frame.y)/frame.w),0.);
  return mix(a,b,frame.z);
}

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
      float cov = (1. - smoothstep(trR * .30, trR * 2.05, dist)) * puff * C.w;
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
  // 3) Sweeping & lofted meteor blast dust shadow on city streets below.
  if (uMeteorFieldCount > 0) {
    float width = float(textureSize(tMeteorField, 0).x);
    vec2 sunStepXZ = sun.xz / max(.14, sun.y);
    for (int i = 0; i < 3; i++) {
      if (i >= uMeteorFieldCount) break;
      vec4 box = uMeteorFieldBox[i], info = uMeteorFieldInfo[i], frame = uMeteorFieldFrame[i], wind = uMeteorFieldDrift[i];
      if (abs(surface.x - box.x) > box.w * 1.35 || abs(surface.z - box.z) > box.w * 1.35) continue;
      float od = 0.;
      for (int k = 0; k < 4; k++) {
        float hSample = 4. + float(k) * 14.;
        vec2 pXZ = surface.xz + sunStepXZ * hSample;
        vec2 uv = (pXZ - box.xz) / (2. * box.w) + .5;
        if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) continue;
        vec4 tex = meteorTex(uv, frame, width);
        vec3 d3 = tex.rgb * tex.rgb;
        float wLayer = k == 0 ? d3.r : (k == 1 ? d3.g : d3.b);
        od += wLayer * .42 * wind.z;
      }
      T *= exp(-od);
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
  float width = float(textureSize(tMeteorField,0).x);
  vec3 sunDir = normalize(uMushSun + vec3(0., .0001, 0.));
  float sunDay = smoothstep(-.04, .12, sunDir.y);
  float phase = .68 + .32 * hgPhase(dot(ray, sunDir), .48);
  for (int i=0;i<3;++i) {
    if (i>=uMeteorFieldCount) break;
    vec4 box = uMeteorFieldBox[i], info = uMeteorFieldInfo[i], frame = uMeteorFieldFrame[i];
    vec4 wind = uMeteorFieldDrift[i], fDir = uMeteorFieldDir[i];
    vec2 air = uMeteorFieldAir[i];
    vec2 dirH = fDir.xy;
    float skew = fDir.z, raySeed = fDir.w;
    float age = info.z, crater = info.w, extent = info.x;
    float contactY = uMeteorContactY[i];
    float sizeK = clamp((crater - 19.) / 83., 0., 1.);
    vec3 eye = surface-ray*limit;
    // Kinetic hypervelocity impact anatomy (distinct from nuclear's rising thermal dome):
    // 1) Sub-second contact flash + angled downrange vapor-plasma jet (NO slow round fireball!).
    // 2) Hollow 45-deg inverted-cone ballistic ejecta curtain skewed downrange with uprange notch.
    // 3) Asymmetric butterfly & rayed splashdown sweep advected outward, then carried by wind.
    float jetSpan = .68 + 1.05 * sizeK;
    float jetEnv = smoothstep(0., .03, age) * (1. - smoothstep(jetSpan * .35, jetSpan, age));
    float core = exp(-(7.8 - 3.6 * sizeK) * age) * smoothstep(0., .018, age);
    float jetLen = crater * (.85 + 1.75 * sizeK) * sqrt(clamp(age / jetSpan, 0., 1.));
    vec3 jetAxis = normalize(vec3(dirH.x * skew * 1.18, .88, dirH.y * skew * 1.18));
    float curtSpan = 1.95 + 2.85 * sizeK;
    float curtAge = clamp(age / curtSpan, 0., 1.);
    float curtEnv = smoothstep(.02, .11, age) * (1. - smoothstep(.54, 1.0, curtAge));
    float curtPeakH = crater * (1.25 + 1.15 * sizeK);
    float curtCurH = max(4., curtPeakH * sin(clamp(curtAge * 1.18, 0., 1.) * 3.14159));
    float curtBaseR = crater * (.26 + 1.08 * sqrt(curtAge));
    // Buoyant thermal lift raises fine sweep smoke off the streets so ambient wind
    // catches it, shears it downwind, and disperses it smoothly over time.
    float buoy = smoothstep(1.4 + .9 * sizeK, 10.0 + 7.0 * sizeK, age);
    float buoyLift = buoy * (8.0 + 22.0 * sizeK);
    vec3 origin = eye-box.xyz;
    float topBound = max(info.y + extent + buoyLift,
      contactY + max(jetLen * 1.25 * step(.001, jetEnv), curtPeakH * 1.45 * step(.001, curtEnv)));
    vec3 a = (vec3(-box.w,-info.y,-box.w)-origin)*inv;
    vec3 b = (vec3(box.w,topBound,box.w)-origin)*inv;
    vec3 lo=min(a,b), hi=max(a,b);
    float tn=max(0.,max(lo.x,max(lo.y,lo.z))), tf=min(limit,min(hi.x,min(hi.y,hi.z)));
    if (tn>=tf) continue;
    float stride = (tf-tn)/float(METEOR_STEPS), T = 1.;
    vec3 col = vec3(0.);
    // Full [0,1) interleaved gradient jitter eliminates raymarch slice banding.
    float offset = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    // Crisp WAKE-grade world-space eddy scale (~6-11m) so sweep billows match the
    // sharp cauliflower smoke texture of the meteor entry trail instead of soft fog.
    float scale = clamp(5.5 + .032 * crater + .009 * box.w, 5.5, 11.5);
    // Stage 01-02: immediate violent blast surge erupting out of ground zero (NO late fade-in!),
    // starting low & fast under radial overpressure, then lifting buoyantly into wind shear.
    float stageGrow = .32 + .68 * smoothstep(.08, 1.8 + 1.4 * sizeK, age);
    float earlyThin = smoothstep(.02, .20 + .12 * sizeK, age);
    float loft = max(7.0, (crater * .32 + min(age, 24.) * (.48 + .24 * sizeK)) * stageGrow + buoyLift * .62);
    float carry = smoothstep(.90 + .85 * sizeK, 5.2 + 4.0 * sizeK, age);
    // Integrated radial blast push distance from ground zero (fast explosive outflow in stages 01-02,
    // smoothly saturating as ambient wind takes over so 3D billows physically surge outward instead of
    // standing frozen like a static mask!).
    float pushTau = 1.65 - .48 * sizeK;
    float radialPushDist = (crater * (1.65 + 1.45 * sizeK) + box.w * .15) * (1. - exp(-age * pushTau));
    float pushVel = (1.65 + 1.45 * sizeK) * exp(-age * pushTau);
    vec2 axis = air*inversesqrt(.08+dot(air,air));
    vec2 across = vec2(-axis.y,axis.x);
    // Analytic ray vs drifted 3D meteor smoke trail corridor: prevents post-pass
    // dust behind or around the transparent WAKE sprites from veiling the trail.
    float trailMask = 0., tTrail = 1e6, trailR = 14.;
    if (uMeteorEntryK.x > .01 && uMeteorEntryK.y > 1.) {
      vec3 dirUp = normalize(-uMeteorEntryDir.xyz + vec3(0., 1e-4, 0.));
      vec3 p0 = uMeteorEntryPos.xyz + vec3(wind.x, 0., wind.y) * .85;
      vec3 w0 = eye - p0;
      float bT = dot(ray, dirUp), dT = dot(ray, w0), eT = dot(dirUp, w0);
      float denT = max(1e-4, 1. - bT * bT);
      float sT = clamp((eT - bT * dT) / denT, 0., uMeteorEntryK.y);
      vec3 trPt = p0 + dirUp * sT;
      trPt.xz += wind.xy * clamp((trPt.y - box.y) * .0035, 0., .75);
      tTrail = max(0., dot(trPt - eye, ray));
      float dRayT = length((eye + ray * tTrail) - trPt);
      trailR = max(13., uMeteorEntryPos.w * 2.0 + sqrt(max(0., age)) * 3.4);
      trailMask = (1. - smoothstep(trailR * .42, trailR * 1.55, dRayT)) * smoothstep(5., 18., trPt.y - box.y);
    }
    for (int j=0;j<METEOR_STEPS;++j) {
      if (T<.024) break;
      float x = (float(j)+offset)/float(METEOR_STEPS);
      float lean = .54*smoothstep(.22,.68,-ray.y);
      float dt = stride*(1.+lean*(1.-2.*x));
      float tCur = mix(tn,tf,x*(1.+lean-lean*x));
      vec3 p = origin+ray*tCur;
      vec2 uv = p.xz/(2.*box.w)+.5;
      vec4 aTex = meteorTex(uv,frame,width);
      vec3 k = aTex.rgb*aTex.rgb;
      float h = p.y-(2.*aTex.a-1.)*info.y;
      float rDist = length(p.xz);
      vec2 rDir = p.xz * inversesqrt(max(4., dot(p.xz, p.xz)));
      float alignD = dot(rDir, dirH);
      float ang = atan(p.z, p.x + 1e-4);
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
            float jn = mushNoise(jq) * .68 + mushNoise(jq * 2.5 + vec3(0., -age * 2.2, 0.)) * .32;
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
            float cN1 = mushNoise(qCurt);
            float cN2 = mushNoise(qCurt * 2.4 + vec3(cN1 * .4, -age * 1.6, 0.));
            float cNoise = .68 * cN1 + .32 * cN2;
            float hCap = smoothstep(-1.0, 4.5, hc) * (1. - smoothstep(.68, 1.08, hNorm));
            ejectaCurtain = curtEnv * wallShell * hCap * (.44 + .76 * rayRib) * smoothstep(.18, .72, cNoise) * obliqWall;
            curtGlow = ejectaCurtain * exp(-age * (2.5 - .85 * sizeK)) * (1. - smoothstep(0., .58, hNorm)) * (.5 + .5 * smoothstep(.42, .85, cNoise));
          }
        }
      }
      if (max(k.r,max(k.g,k.b)) < .0008 && ejectaCurtain < .001 && vaporJet < .001 && ember < .001) continue;
      // 3) Asymmetric butterfly + crater-ray splashdown sweep advected outward from ground zero!
      // Subtracting directional rDir * radialSlide physically pushes inner & outer concrete-dust
      // eddies far downrange along the impact vector before handing off to ambient Jakarta wind.
      float hRel = max(0., h - buoyLift * .38 * carry);
      float dirBoost = clamp(1. + .65 * skew * alignD, .42, 1.65);
      float blastFall = .34 + .66 * exp(-rDist / max(36., box.w * .52));
      float lowRoll = 1. - .55 * smoothstep(0., loft * 1.1, hRel);
      vec2 radialSlide = rDir * (radialPushDist * dirBoost * blastFall * lowRoll);
      vec2 windSlide = wind.xy * (1.15 + .85 * smoothstep(0., loft * 1.5, h));
      vec2 parcel = (p.xz - radialSlide - windSlide) / scale;
      parcel -= axis * dot(parcel, axis) * carry * .42;
      parcel += across * dot(parcel, across) * carry * .26;
      // Forward ballistic splashdown roll driven by radial blast velocity & buoyancy.
      float rollVortex = pushVel * dirBoost * lowRoll * (.55 + .45 * smoothstep(crater * .5, box.w * .6, rDist));
      vec3 q = vec3(parcel.x, (hRel - (.48 + .52 * buoy) * min(age, 28.) - rollVortex * 3.2) / scale * 1.22, parcel.y) + wind.w;
      float n1 = mushNoise(q);
      #if METEOR_STEPS > 8
        float n2 = mushNoise(q * 2.83 + vec3(n1 * .65, -age * .09, -n1 * .55));
        float fine = dustNoise(q.xz * 3.4 + vec2(n1, -n2) + wind.w);
      #else
        float n2 = .5 * n1 + .25;
        float fine = n1;
      #endif
      // Sculpted WAKE-style cauliflower smoke silhouette + ballistic crater rays!
      float fWake = .70 * n1 + .30 * n2;
      float billow = .68 * smoothstep(.24, .76, fWake) + .22 * (1. - abs(2. * n2 - 1.)) + .10 * fine;
      float shape = smoothstep(.22 + .22 * carry, .74, billow);
      float rayField = .56 + .44 * (.58 * sin(ang * (8. + 4. * sizeK) + raySeed) + .42 * sin(ang * (13. + 5. * sizeK) - raySeed * 1.3));
      float rayMod = mix(.62 + .60 * rayField, 1.0, carry * .74);
      float butterflyMod = mix(clamp(1. + .36 * skew * alignD + .12 * skew * (1. - 2. * alignD * alignD), .55, 1.46), 1.0, carry * .76);
      float rim = max(2.0, crater * (.10 + .07 * stageGrow)) * (.52 + 1.38 * n1 + .24 * n2);
      float low = k.r * (1. - smoothstep(rim * .24, rim * 1.10, hRel));
      float mid = k.g * smoothstep(.18, rim * .44, hRel) * (1. - smoothstep(loft * .55, loft * (1.24 + n1), hRel));
      float high = k.b * smoothstep(rim * .45, loft * .65, hRel) * (1. - smoothstep(loft * 1.0, loft * (1.88 + n1), hRel));
      float dust = (low * .74 + (mid * .64 + high * .50) * (.14 + .86 * shape)) * smoothstep(-1.8, .7, h) * earlyThin * rayMod * butterflyMod;
      // Never veil or bury the WAKE meteor smoke trail behind or inside the sweep dust.
      if (trailMask > .01 && (tCur > tTrail - trailR * 1.25 || h > 10.)) {
        float trailAtten = tCur > tTrail - trailR * 1.25 ? .94 : .78 * smoothstep(10., 26., h);
        dust *= 1. - trailMask * trailAtten;
      }
      float m = dust * (.48 + 1.02 * billow);
      m += (.88 + .26 * sizeK) * ejectaCurtain + (.44 + .18 * sizeK) * vaporJet;
      // Two-scale sun-direction self-shadowing (local eddy + deep body) + vertical underside occlusion:
      // crisp sunlit crowns over deep shadowed creases in every Time-of-Day phase (zero chalky wash-out!).
      float sunOccNear = mushNoise(q + sunDir * .76);
      float sunOccFar = mushNoise(q + sunDir * 1.85);
      float sunOcc = sunOccNear * .58 + sunOccFar * .42 + (1. - smoothstep(0., max(8., loft * .75), hRel)) * .22;
      float sunTrans = exp(-4.6 * sunOcc * (.44 + .56 * smoothstep(0., .42, max(dust, ejectaCurtain) * 4.5)));
      float aloftMix = clamp((.42 * mid + .85 * high) / max(.04, dust) + .30 * carry, 0., 1.);
      float tone = clamp(aloftMix * .70 + buoy * .30, 0., 1.);
      // Pulverized concrete/asphalt grit & excavated soil ejecta — distinctly grittier than nuclear soot!
      vec3 sweepAlbedo = mix(vec3(.095, .088, .085), vec3(.44, .41, .38), tone);
      vec3 curtAlbedo = mix(vec3(.24, .21, .18), vec3(.48, .43, .37), clamp((p.y - contactY) / max(8., curtCurH), 0., 1.));
      float curtShare = ejectaCurtain / max(1e-4, ejectaCurtain + dust + .02);
      vec3 smokeAlbedo = mix(sweepAlbedo, curtAlbedo, curtShare);
      float multi = .15 * (1. - exp(-m * 2.2)) * (.30 + .70 * sunTrans);
      vec3 directL = uSunCol * sunDay * (sunTrans * phase * 1.18 + multi);
      vec3 shadowL = mix(uAmbCol * .58, uSkyHorColG * .34, .25 + .25 * aloftMix) * (.46 + .54 * aloftMix) * mix(1., .52, uNight);
      vec3 lit = smokeAlbedo * (shadowL + directL);
      // White-gold kinetic plasma jet & scorching molten rim glow inside the hollow ejecta funnel.
      lit += mix(vec3(2.8,.78,.18),vec3(6.2,5.6,4.8),clamp(2.4*ember,0.,1.))*ember*(1.65 + .60*sizeK)*wind.z;
      lit += vec3(1.55,.42,.08)*curtGlow*(1.15 + .45 * sizeK)*wind.z;
      // Localized transient heat glow scattering inside surrounding smoke billows (stronger at dusk/night).
      vec3 delta = p-vec3(0.,contactY+crater*.20,0.);
      float flashFall = crater*crater*(2.4 + 2.2 * sizeK);
      float heatPulse = max(core, jetEnv * exp(-age * (2.6 - .9 * sizeK)) * .52);
      float nightGlow = 1.0 + 1.35 * smoothstep(.15, .85, uNight);
      lit += vec3(1.30,.56,.18)*heatPulse*nightGlow*(flashFall/(flashFall+dot(delta,delta)))*min(1.,(dust + ejectaCurtain)*5.5)*wind.z;
      // Physically calibrated optical thickness: bold 45-deg ejecta curtain, gritty splashdown rays, clean wind fade.
      float absorption = 1.-exp(-dt*m*wind.z*(.052 + .60/max(24.,crater)));
      col += T*absorption*lit;
      T *= 1.-absorption;
    }
    hdr = hdr*T+col;
    gVolCover = 1.-(1.-gVolCover)*T;
  }
  return hdr;
}
`;
