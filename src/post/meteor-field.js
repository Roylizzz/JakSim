// Terrain-relative meteor dust & billowing smoke field. Integrates up to opaque
// depth so foreground buildings clip it, starts thin & ground-hugging initially,
// lofts buoyantly into wind shear, matches the crisp self-shadowed volumetric
// smoke grammar of the meteor entry trail, and preserves the trail corridor.
export const meteorFieldGLSL = /* glsl */`
uniform sampler2D tMeteorField;
uniform int uMeteorFieldCount;
uniform vec4 uMeteorContactY;
uniform vec2 uMeteorFieldAir[3];
uniform vec4 uMeteorFieldBox[3], uMeteorFieldInfo[3], uMeteorFieldFrame[3], uMeteorFieldDrift[3];
uniform vec4 uMeteorEntryPos, uMeteorEntryDir, uMeteorEntryK;

vec4 meteorTex(vec2 xz, vec4 frame, float width) {
  vec2 uv = (clamp(xz,0.,1.)*(width-1.)+.5)/width;
  vec4 a = textureLod(tMeteorField,vec2(uv.x,(uv.y+frame.x)/frame.w),0.);
  vec4 b = textureLod(tMeteorField,vec2(uv.x,(uv.y+frame.y)/frame.w),0.);
  return mix(a,b,frame.z);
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
    vec4 wind = uMeteorFieldDrift[i];
    vec2 air = uMeteorFieldAir[i];
    float age = info.z, crater = info.w, extent = info.x;
    float contactY = uMeteorContactY[i];
    float sizeK = clamp((crater - 19.) / 83., 0., 1.);
    vec3 eye = surface-ray*limit;
    // Distinct per-size fireball lifecycles: kecil sharp & compact, besar boiling,
    // raksasa monumental incandescent dome rising into a thermal plume.
    float headSpan = 1.25 + 2.45 * sizeK;
    float head = smoothstep(0., .045 + .035 * sizeK, age) * (1. - smoothstep(headSpan * .42, headSpan, age));
    float core = exp(-(5.8 - 3.3 * sizeK) * age) * smoothstep(0., .024, age);
    float ball = crater * (.24 + (.88 + .38 * sizeK) * sqrt(clamp(age / headSpan, 0., 1.)));
    // Buoyant thermal lift raises fine sweep smoke off the streets so ambient wind
    // catches it, shears it downwind, and disperses it smoothly over time.
    float buoy = smoothstep(1.4 + .9 * sizeK, 10.0 + 7.0 * sizeK, age);
    float buoyLift = buoy * (8.0 + 22.0 * sizeK);
    vec3 origin = eye-box.xyz;
    vec3 a = (vec3(-box.w,-info.y,-box.w)-origin)*inv;
    vec3 b = (vec3(box.w,max(info.y+extent+buoyLift,contactY+2.35*ball*head),box.w)-origin)*inv;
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
    // Stage 01 keeps inner & outer sweep physically thin and ground-hugging initially;
    // volume builds as blast scour entrains debris, then lifts buoyantly into wind shear.
    float stageGrow = .24 + .76 * smoothstep(.35, 3.4 + 2.4 * sizeK, age);
    float earlyThin = mix(.26, .92, smoothstep(.25, 3.2 + 2.0 * sizeK, age));
    float loft = max(6.5, (crater * .30 + min(age, 24.) * (.46 + .22 * sizeK)) * stageGrow + buoyLift * .62);
    float carry = smoothstep(.90 + .85 * sizeK, 5.2 + 4.0 * sizeK, age);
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
      float ember = 0., ashBall = 0., hotRim = 0.;
      if (head>.001) {
        float riseY = contactY + crater * (.14 + (.12 + .14 * sizeK) * age);
        vec3 u = vec3(p.x, p.y - riseY, p.z) / max(1., ball);
        u.y *= 1.18 - .16 * sizeK;
        float r2 = dot(u,u);
        if (r2 < 2.25) {
          float gn1 = mushNoise(u * (2.2 + .5 * sizeK) + vec3(wind.w, -age * (.75 + .35 * sizeK), wind.w * .6));
          float gn2 = mushNoise(u * 4.8 + vec3(-age * .9, gn1 * 1.4, wind.w));
          float gn = .68 * gn1 + .32 * gn2;
          float d = sqrt(r2) + (.44 + .14 * sizeK) * (gn - .48);
          hotRim = head * smoothstep(.56, .84, d) * (1. - smoothstep(.90, 1.24, d)) * (.75 + .55 * gn2);
          ashBall = head * (1. - smoothstep(.58, 1.26, d));
          ember = core * (1. - smoothstep(.08, .76 + .12 * sizeK, d));
          float folds = head * (1. - smoothstep(.18, .92, d)) * smoothstep(.42, .86, gn) * exp(-age * (1.6 - .75 * sizeK));
          ember = max(ember, folds * (.55 + .45 * sizeK));
        }
      }
      if (max(k.r,max(k.g,k.b)) < .0008 && ashBall<.001 && hotRim<.001) continue;
      // 3D billowing turbulence matching WAKE meteor smoke trail (vfx-shader.js):
      // buoyant thermal lift into wind shear + sharp 2.83x cauliflower eddies.
      float hRel = max(0., h - buoyLift * .38 * carry);
      vec2 parcel = (p.xz - wind.xy * (1.15 + .85 * smoothstep(0., loft * 1.5, h))) / scale;
      parcel -= axis * dot(parcel, axis) * carry * .42;
      parcel += across * dot(parcel, across) * carry * .26;
      vec3 q = vec3(parcel.x, (hRel - (.48 + .52 * buoy) * min(age, 28.)) / scale * 1.22, parcel.y) + wind.w;
      float n1 = mushNoise(q);
      #if METEOR_STEPS > 8
        float n2 = mushNoise(q * 2.83 + vec3(n1 * .65, -age * .09, -n1 * .55));
        float fine = dustNoise(q.xz * 3.4 + vec2(n1, -n2) + wind.w);
      #else
        float n2 = .5 * n1 + .25;
        float fine = n1;
      #endif
      // Sculpted WAKE-style cauliflower smoke silhouette (crisp lit puffs, deep dark crevices).
      float fWake = .70 * n1 + .30 * n2;
      float billow = .68 * smoothstep(.24, .76, fWake) + .22 * (1. - abs(2. * n2 - 1.)) + .10 * fine;
      float shape = smoothstep(.22 + .22 * carry, .74, billow);
      float rim = max(2.0, crater * (.10 + .07 * stageGrow)) * (.52 + 1.38 * n1 + .24 * n2);
      float low = k.r * (1. - smoothstep(rim * .24, rim * 1.10, hRel));
      float mid = k.g * smoothstep(.18, rim * .44, hRel) * (1. - smoothstep(loft * .55, loft * (1.24 + n1), hRel));
      float high = k.b * smoothstep(rim * .45, loft * .65, hRel) * (1. - smoothstep(loft * 1.0, loft * (1.88 + n1), hRel));
      float dust = (low * .74 + (mid * .64 + high * .50) * (.14 + .86 * shape)) * smoothstep(-1.8, .7, h) * earlyThin;
      // Never veil or bury the WAKE meteor smoke trail behind or inside the sweep dust.
      if (trailMask > .01 && (tCur > tTrail - trailR * 1.25 || h > 10.)) {
        float trailAtten = tCur > tTrail - trailR * 1.25 ? .94 : .78 * smoothstep(10., 26., h);
        dust *= 1. - trailMask * trailAtten;
      }
      float m = dust * (.48 + 1.02 * billow);
      m += (.52 + .18 * sizeK) * ashBall + (.38 + .16 * sizeK) * hotRim;
      // WAKE-matched sun-direction self-shadowing (exp(-3.9 * cover)):
      // crisp bright silver-ash sunlit crowns over deep volcanic-soot shadow folds.
      float sunOcc = mushNoise(q + sunDir * .78) * .72 + n2 * .28;
      float sunTrans = exp(-3.9 * sunOcc * (.42 + .58 * smoothstep(0., .45, dust * 4.5)));
      float aloftMix = clamp((.42 * mid + .85 * high) / max(.04, dust) + .32 * carry, 0., 1.);
      float tone = clamp(aloftMix * .72 + buoy * .35, 0., 1.);
      // WAKE smoke palette: charcoal-soot core transitioning to pale sky-caught ash as it lofts.
      vec3 smokeAlbedo = mix(vec3(.074, .064, .064), vec3(.36, .35, .34), tone);
      vec3 lit = smokeAlbedo * (uAmbCol + uSunCol * sunDay * sunTrans * phase * 1.18 + vec3(.026, .027, .033));
      lit = mix(lit, (uAmbCol + .52 * uSunCol * sunDay) * (.55 + .45 * sunTrans), smoothstep(.18, .85, buoy) * .42);
      lit += mix(vec3(2.4,.68,.16),vec3(5.6,5.2,4.6),clamp(2.8*ember,0.,1.))*ember*(1.45 + .55*sizeK)*wind.z;
      // Localized transient heat glow scattering inside surrounding smoke billows.
      vec3 delta = p-vec3(0.,contactY+crater*.26,0.);
      float flashFall = crater*crater*(2.6 + 2.4 * sizeK);
      float heatPulse = max(core, head * exp(-age * (1.8 - .8 * sizeK)) * .48);
      lit += vec3(1.25,.52,.16)*heatPulse*(flashFall/(flashFall+dot(delta,delta)))*min(1.,dust*5.5)*wind.z;
      lit += vec3(.82,.24,.055)*hotRim*(1. + .35 * sizeK)*wind.z;
      // Physically calibrated optical thickness: thin & translucent at impact, crisp billowing body, clean wind fade.
      float absorption = 1.-exp(-dt*m*wind.z*(.052 + .62/max(24.,crater)));
      col += T*absorption*lit;
      T *= 1.-absorption;
    }
    hdr = hdr*T+col;
    gVolCover = 1.-(1.-gVolCover)*T;
  }
  return hdr;
}
`;
