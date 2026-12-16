// Continuous volumes for a surface burst, integrated in the grade pass up to
// the opaque depth, so facades in front of them clip them correctly.
//   dustWake    the three-layer surge field simulated in disaster/dust-wake.js
//               (RGB = low, mid, high; A = ground), each layer with its own
//               height profile and eddy structure.
//   mushroom    one density field for the cloud: base skirt, stem, shoulder
//               and a toroidal cap, smooth-blended, displaced by noise that
//               rides the vortex ring, lit by marching toward the sun.
export const dustWakeGLSL = /* glsl */`
uniform sampler2D tDustWake;
uniform int uDustCount;
uniform vec4 uDustAge;
uniform vec4 uDustBox[4], uDustFlow[4];
uniform vec4 uMush[44];
uniform int uMushCount;
uniform vec3 uMushSun;
uniform vec4 uWilson, uWilsonK;
uniform vec4 uNukeShell, uNukeShellK;
// Thermal output of a nuclear fireball has two pulses: a millisecond spike
// (the flash) and, after a brief minimum, a second, longer maximum as the
// fireball grows. Scaled to the sim's timeline, the second keeps the ball
// brilliant for seconds instead of fading straight after the flash.
float nukeFlash(float age) { return exp(-age*3.2); }
float nukePulse(float age) { return smoothstep(.04,.38,age)*exp(-max(0.,age-.9)/3.4); }
// How much of the pixel the volumes cover: light meant for the opaque
// surface behind them (the flash on the ground) must not wash over them.
float gVolCover = 0.;

float dustHash(vec2 p) {
  // Mix both lattice coordinates before interpolation. Adjacent cells
  // otherwise form conspicuous diagonal streaks on calm streets.
  uvec2 v = uvec2(ivec2(floor(p)));
  uint h = v.x*1664525u+v.y*1013904223u;
  h = (h^(h>>16))*2246822519u;
  h = (h^(h>>13))*3266489917u;
  return float(h^(h>>16))*(1./4294967296.);
}
float dustNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(dustHash(i),dustHash(i+vec2(1.,0.)),f.x),
             mix(dustHash(i+vec2(0.,1.)),dustHash(i+vec2(1.)),f.x),f.y);
}
float mushNoise(vec3 p);
// Henyey-Greenstein, normalised so isotropic scattering is 1: smoke and
// condensate scatter strongly forward (bright silver edges against the sun,
// flatter when the sun is behind the viewer).
float hgPhase(float c, float g) {
  float g2 = g*g;
  return (1.-g2)/pow(max(1e-4,1.+g2-2.*g*c),1.5);
}
vec3 dustWake(vec3 hdr, vec3 surface, vec3 ray, float limit) {
  float N = float(textureSize(tDustWake,0).x);
  vec3 inv = 1. / mix(vec3(.00001),ray,greaterThan(abs(ray),vec3(.00001)));
  for (int i=0; i<4; ++i) {
    if (i>=uDustCount) break;
    vec4 box = uDustBox[i], flow = uDustFlow[i];
    vec3 origin = (surface-box.xyz)/box.w;
    vec3 a = (origin-vec3(1.,.21,1.))*inv;
    vec3 b = (origin+vec3(1.,.17,1.))*inv;
    vec3 lo = min(a,b), hi = max(a,b);
    float start = max(0.,max(lo.x,max(lo.y,lo.z)));
    float endT = min(limit/box.w,min(hi.x,min(hi.y,hi.z)));
    if (start>=endT) continue;
    float stepSize = (endT-start)/float(DUST_STEPS);
    float jitter = .4+.2*dustHash(gl_FragCoord.xy);
    float curlTime = uDustAge[i];
    float mass = 0., lifted = 0., shade = 0., fl = 0., sunAcc = 0., sunW = 0.;
    vec3 sunDir = normalize(uMushSun+vec3(0.,.0001,0.));
    // Horizontal shift (box units) per metre of height toward the sun.
    vec2 sunShift = sunDir.xz/max(.12,sunDir.y)/box.w;
    // The burning cloud lights the dust around its foot (orange underlight,
    // dominant at night when sun and sky are dim).
    vec3 fc = box.xyz;
    float fs2 = 1., fk = 0.;
    for (int m=0; m<4; m++) {
      if (m>=uMushCount) break;
      int k = m*11;
      if (distance(box.xz,uMush[k].xz) > box.w*.2) continue;
      fc = uMush[k].xyz + vec3(uMush[k+1].x*.4,uMush[k+2].z*.34,uMush[k+1].y*.4);
      fs2 = max(1.,uMush[k+4].z*uMush[k+4].z*.84);
      fk = uMush[k+4].x*uMush[k+3].z;
      break;
    }
    for (int j=0; j<DUST_STEPS; j++) {
      // Bias integration toward the terrain. Account for the length of
      // each interval, including at oblique camera angles.
      float f = (float(j)+jitter)/float(DUST_STEPS);
      float bias = .64*smoothstep(.09,.45,-ray.y);
      float stride = stepSize*(1.+bias*(2.*f-1.));
      vec3 p = origin-ray*mix(start,endT,f*(1.-bias+bias*f));
      vec2 uv = ((p.xz*.5+.5)*(N-1.)+.5)/N;
      uv.y = (uv.y+float(i))*.25;
      vec4 s = textureLod(tDustWake,uv,0.);
      vec3 layers = s.rgb*s.rgb;
      float hm = (p.y-(s.a-.5)*.42)*box.w;
      if (hm < -2.) continue;
      // World-anchored eddies, sheared and lifted with height.
      vec2 q = (p.xz*box.w+box.xz)*.021;
      // The turbulent head rolls outward while the bed keeps its own flow.
      // It modulates existing density only, including behind buildings.
      float r = length(p.xz)*box.w;
      float ridge = (r-flow.x)/max(12.,flow.x*.16);
      float inner = (r-flow.y)/max(11.,flow.y*.19);
      float head = flow.z*(exp(-ridge*ridge)+.86*exp(-inner*inner)*smoothstep(0.,42.,flow.y));
      vec2 dir = p.xz*box.w/max(1.,r);
      q -= dir*(flow.x*.017 + hm*.024)*head;
      // Independent vertical noise slices avoid projecting a 2D pattern
      // through the entire layer as parallel sheets at oblique zooms.
      vec3 parcel = vec3(q.x,hm*.038-flow.x*.003-curlTime*.067,q.y);
      float curl = mushNoise(parcel+vec3(7.1,2.3,19.6));
      vec3 warp = parcel*1.87+vec3(curl,1.-curl,.52*curl)*1.62;
      float eddy = .94*curl+1.06*mushNoise(warp)-1.;
      float fine = dustNoise((warp.xz+warp.y*.24)*3.1+flow.x*.003);
      float crest = head*(.28+1.26*curl+.45*fine);
      float low = layers.r*(1.-smoothstep(0.,11.+10.*eddy+6.*fine+crest*24.,hm));
      float mid = layers.g*smoothstep(2.,12.,hm)*(1.-smoothstep(21.,42.+18.*eddy+34.*crest,hm));
      float high = layers.b*smoothstep(18.,40.,hm)*(1.-smoothstep(70.,104.+26.*eddy,hm));
      float w = stride*(box.w/786.)*(.46+1.43*smoothstep(-.34,.83,eddy+.47*fine));
      float m = w*(low+.8*mid+.45*high)*(1.+crest*1.65);
      // Inflow: the surge converges on the column's foot and climbs into it.
      if (fk > 0.) {
        vec2 dq = p.xz*box.w+box.xz-fc.xz;
        float feed = exp(-dot(dq,dq)/(fs2*.09));
        m *= 1.+2.2*feed*(1.-smoothstep(0.,sqrt(fs2)*.9,hm));
      }
      shade += m*exp(-mass*21.)*(.13+1.4*smoothstep(.12,.87,.3+eddy+.4*fine+.38*head));
      // Sunlight reaching this sample: the dust column it crosses on the
      // way down from the sun, read once from the same field upwind.
      if (m > 0.) {
        vec2 su = (((p.xz+sunShift*max(0.,46.-hm))*.5+.5)*(N-1.)+.5)/N;
        su.y = (clamp(su.y,0.,1.)+float(i))*.25;
        vec3 ls = textureLod(tDustWake,su,0.).rgb;
        ls *= ls;
        float above = (ls.r*(1.-smoothstep(0.,22.,hm))+ls.g*(1.-smoothstep(14.,48.,hm))*.9+ls.b*.6);
        float seen = m*exp(-mass*21.);
        sunAcc += seen*exp(-above*2.6/max(.15,sunDir.y));
        sunW += seen;
      }
      if (fk > 0.) { vec3 dw = p*box.w+box.xyz-fc; fl += m*fs2/(fs2+dot(dw,dw)); }
      mass += m;
      lifted += w*(.62*mid+.38*high);
    }
    float alpha = (1.-exp(-mass*69.))*flow.w;
    float up = lifted/max(.001,mass);
    // Pulverised concrete, plaster and soil: a pale, barely saturated grey
    // that only browns where soot from the burning base is carried up.
    vec3 ash = mix(vec3(.30,.27,.24),vec3(.47,.44,.40),up);
    float lit = shade/max(.001,mass);
    float sunT = sunW > 0. ? sunAcc/sunW : 1.;
    float phase = .72+.28*hgPhase(dot(ray,sunDir),.55);
    float day = smoothstep(-.04,.12,sunDir.y);
    // Single scattering dies with depth; light scattered many times inside a
    // thick cloud does not (Wrenninge's octave approximation), so a dense
    // pall stays lit by the sun of the hour instead of going chocolate.
    float atten = exp(-mass*3.), multi = .32*(1.-atten)*mix(.35,1.,sunT);
    vec3 light = uAmbCol*(.34+.32*up) + uSunCol*day*((.06+1.3*lit*mix(.18,1.,sunT)*phase)*atten + multi)
      + vec3(2.2,.68,.16)*fk*(1.+1.8*nukePulse(uDustAge[i]))*fl/max(.001,mass)
      + vec3(1.15,.72,.38)*min(4.5,uFlashK*(.18+.42*smoothstep(.15,.85,uNight)))*fl/max(.001,mass);
    hdr = mix(hdr,ash*light,alpha);
    gVolCover = 1.-(1.-gVolCover)*(1.-alpha);
  }
  return hdr;
}

float mushHash(vec3 p) {
  p = fract(p*vec3(.1031,.1030,.0973));
  p += dot(p,p.yxz+33.33);
  return fract((p.x+p.y)*p.z);
}
float mushNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(mix(mushHash(i),mushHash(i+vec3(1,0,0)),f.x),mix(mushHash(i+vec3(0,1,0)),mushHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(mushHash(i+vec3(0,0,1)),mushHash(i+vec3(1,0,1)),f.x),mix(mushHash(i+vec3(0,1,1)),mushHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float mushFbm(vec3 p, int oct) {
  float s = 0., a = .5;
  for (int i=0; i<4; i++) {
    if (i>=oct) break;
    s += a*mushNoise(p);
    p = p*2.03+vec3(1.7,9.2,3.3);
    a *= .5;
  }
  return s;
}
float smin(float a, float b, float k) {
  float h = clamp(.5+.5*(b-a)/k,0.,1.);
  return mix(b,a,h)-k*h*(1.-h);
}
// Cauliflower lumps: distance to the nearest jittered puff centre, so the
// surface is made of convex billows (cumulus), not wrinkles.
float mushPuff(vec3 p) {
  vec3 i = floor(p-.5), f = p-i;
  float m = 9.;
  for (int z=0; z<=1; z++) for (int y=0; y<=1; y++) for (int x=0; x<=1; x++) {
    vec3 g = vec3(x,y,z), o = vec3(mushHash(i+g),mushHash(i+g+19.7),mushHash(i+g+41.3));
    vec3 r = g+.24+.52*o-f;
    m = min(m,dot(r,r));
  }
  return 1.-sqrt(m);
}
// Signed distance (m) to the displaced cloud.
// uMush: 0 base x, ground y, base z, top | 1 drift x, drift z, stemR, skew
//        2 ring R, minor, capY, flat | 3 rotation, feed, glow, ember
//        4 alpha, roll, span, skirtR | 5,6 bounding box min, max
//        7 foot x, foot z, twist, source | 8 ring evap, ring mass, drift x, z
//        9 ring y, outer radius, half thickness, on | 10 hole radius, bulge, bulge radius, domeHold
// The stem is a buoyant plume, not a pipe: its axis meanders with height
// (the column's own large eddies, carried up at the updraft speed) and its
// radius swells in stacked thermals that ride upward with the feed.
// Set by mushField beside mantle: how much of the condensation ring's
// density is left where the wind is dispersing it (read by the march).
float ringFade = 1.;
float mushField(int id, vec3 p, int oct, out float wcap, out float grain, out float mantle) {
  vec4 A = uMush[id+0], B = uMush[id+1], C = uMush[id+2], D = uMush[id+3], E = uMush[id+4];
  float age = uMush[id+5].w, phase = uMush[id+6].w;
  vec4 wind = uMush[id+7];
  float h = p.y-A.y;
  float R = C.x, a = C.y, capY = C.z, stemR = B.z, neck = capY-a*.9;
  float lean = smoothstep(0.,max(1.,capY-a*.24),h);
  float normalized = clamp(h/A.w,0.,1.);
  float rise = D.y*A.w*.5;
  float hs = (h-rise)/(stemR*3.2);
  float under = 1.-smoothstep(neck-a*.6,capY,h);
  vec2 wob = (vec2(mushNoise(vec3(hs,1.3,7.1)),mushNoise(vec3(hs,8.2,2.9)))-.5)*stemR*1.5*under*smoothstep(0.,stemR*2.,h);
  vec2 twist = vec2(sin(phase+normalized*6.-age*.38),cos(phase+normalized*4.-age*.29));
  vec2 axis = A.xz+mix(wind.xy,B.xy,lean)+wob+twist*stemR*.48*under;
  axis += vec2(-B.y,B.x)*wind.z*.34*sin(lean*3.14159);
  // Pull the lower skirts downwind and shear the head aloft.
  vec2 q = p.xz-axis;
  vec2 orient = vec2(cos(phase),sin(phase));
  float stretch = .84+.08*sin(phase);
  vec2 ellipse = vec2(dot(q,orient),dot(q,vec2(-orient.y,orient.x)));
  float r = mix(length(q),length(ellipse*vec2(stretch,1.05)),lean*.86);
  // Unequal rolling lobes, seeded per event. Keep the axis solid.
  float front = 1.-smoothstep(0.,max(1.,neck),h);
  float lobe = sin(phase+ellipse.x/R*5.+D.x*.31)*cos(ellipse.y/R*4.-phase);
  r *= 1.+B.w*lean*lobe*.64;
  r *= 1.+front*.13*sin(phase+q.x*.024+q.y*.016-age*.65);
  float bulge = 1.+.38*(mushNoise(vec3(.7,(h-rise)/(stemR*1.7),3.3))-.4);
  float flare = smoothstep(neck-a*1.42,capY-a*.29,h);
  // The collar rides just under the cap, fused into the flared neck.
  // Match the shoulder anchor used by the mobile CROWN batch.
  float beltY = neck-stemR*(.72+.08*sin(phase+D.y*2.2));
  float ripple = sin(phase+q.x/stemR*1.7+D.x*.63)*cos(q.y/stemR);
  vec2 belt = vec2(r-stemR*(1.61+.16*ripple), (h-beltY)/.75-stemR*.22*ripple);
  float dBelt = length(belt)-stemR*(.83+.12*ripple);
  // Broad flared debris intake bell at the base of the stem (anchors the rising
  // mushroom firmly into the ground sweep rather than a skinny stick neck).
  float baseFlare = pow(1. - smoothstep(0., max(1., capY * .62), h), 1.65) * max(E.w * .74, stemR * 1.48) * smoothstep(.06, .52, E.y);
  float Rs = stemR*bulge*(1.+.25*smoothstep(0.,max(1.,neck),h)) + baseFlare + (R-a*.6-stemR)*flare*sqrt(flare);
  float dStem = max(r-Rs,h-capY-a*.2);
  float wrap = E.y*smoothstep(1.9,4.6,capY/stemR);
  dStem = mix(dStem,smin(dStem,dBelt,stemR*.59),wrap);
  vec2 t = vec2(r-R,(h-capY)/(.72+.28*C.w));
  float dTor = length(t)-a;
  float dDome = (length(vec3(q.x,(h-capY-a*.35)*R/(a*.85),q.y))-R*.95)*a*.85/R;
  vec2 sk = vec2((r-E.w*1.16)/2.25,h-stemR*.45);
  float dSkirt = length(sk)-stemR*.90;
  float fringe = smoothstep(.10,.88,r/max(1.,E.w*1.16+stemR*1.25));
  dSkirt += stemR*fringe*(.24+.65*mushNoise(vec3(q/max(1.,stemR),phase+age*.22)));
  float base = length(vec2(r*.35,(h-stemR*.26)*1.06))-stemR*1.12;
  dSkirt = smin(dSkirt,base,stemR*.88);
  float d = smin(smin(dStem,dTor,a*.5),dDome,a*.4);
  d = smin(d,dSkirt,max(2.,stemR*1.15));
  vec4 F = uMush[id+8], G = uMush[id+9], Hn = uMush[id+10];
  float domeHold = Hn.w;
  // Blazing hemispherical detonation dome grounded on ground zero during the early
  // fireball phase (zero stem/skirt underneath!), expanding to engulf the crater floor
  // with roaring convective plasma relief before buoyant lift-off draws up the stem.
  float domeR = E.z * 1.04;
  vec3 dp = vec3(q.x, (h - domeR * .06) / .94, q.y);
  float fireDome = (length(dp) - domeR) * .94;
  float ball = length(vec3(q.x, h - capY, q.y)) - E.z * .56;
  float earlyBody = mix(ball, fireDome, domeHold);
  float stemSuction = smoothstep(.05, .56, E.y);
  float inlet = max(smin(dStem, dSkirt, max(2., stemR * .9)), h - capY);
  float lifted = mix(earlyBody, smin(earlyBody, inlet, max(3., stemR * .95)), stemSuction);
  d = mix(lifted, d, smoothstep(.12, .96, E.y));
  d = max(d, -h - mix(3.0, stemR * .2, E.y));
  // Condensation layer (tight pileus -> curved vortex skirt -> thermodynamic vaporization).
  // F.x = evaporation progress (0..1), F.y = condensate liquid mass (0..1), F.zw = true wind drift.
  float dRing = 1e9, ringMask = 0., ringPuff = .45, ringSpreadK = 1.;
  ringFade = 1.;
  if (G.w > .0004 && F.y > .0004) {
    vec2 qr = p.xz - (A.xz + F.zw);
    // Dispersal by the wind, not erosion: as the ring evaporates the layer
    // wind shears it, so it stretches downwind (the far side drifts further)
    // while its density fades. Its shape stays whole: no holes.
    float dl = length(F.zw);
    vec2 wd = dl > 1. ? F.zw / dl : vec2(1., 0.);
    if (dl > 1.) {
      float along = dot(qr, wd), s = .85 * F.x;
      ringSpreadK = 1. / (1. + 1.85 * s);
      qr -= wd * (along * s / (1. + s) + G.z * 2.1 * F.x);
    }
    float rr = length(qr), az = atan(qr.y, qr.x);
    float tube = G.z;
    float bandW = max(tube * 1.2, G.y - Hn.x);
    float bandFrac = clamp((rr - Hn.x) / bandW, 0., 1.);
    float punched = smoothstep(0., max(1., G.y * .25), Hn.x);
    // Azimuthal undulation + curved vortex lip drape (inner edge lifted, outer skirt droops).
    float wave = tube * (.45 * sin(az * 3. + phase) + .24 * sin(az * 7. - phase * 1.3 + age * .08)) * smoothstep(G.y * .22, G.y * .6, rr);
    float lift = Hn.y * exp(-rr * rr / (Hn.z * Hn.z));
    float vortexDrape = punched * tube * (.55 * (1. - bandFrac) - .95 * bandFrac * bandFrac);
    float edge = tube * .62 * sin(az * 5. + phase * 2.);
    float radial = max(Hn.x - rr, rr - G.y - edge);
    // Thin tapered veil while pileus, curling thicker lip at vortex rim once punched.
    float taperY = mix(.42, .62, punched * (1. - .35 * bandFrac));
    vec2 band = vec2(radial + tube, abs(p.y - G.x - wave - lift - vortexDrape) / taperY);
    dRing = length(max(band, 0.)) + min(max(band.x, band.y), 0.) - tube;
    if (dRing > tube * 1.5) dRing -= tube * .65;
    else {
      float b1 = mushNoise(vec3(qr / (tube * 2.2), p.y / tube + F.x * 4.));
      float b2 = mushNoise(vec3(qr / (tube * .85), p.y / (tube * .5) - F.x * 6.));
      float b3 = mushNoise(vec3(qr / (tube * .34), p.y / (tube * .3) + F.x * 9.));
      float puff = .56 * (1. - abs(2. * b1 - 1.)) + .32 * (1. - abs(2. * b2 - 1.)) + .12 * b3;
      ringPuff = puff;
      dRing -= tube * 1.15 * (puff - .5) * (1. - .45 * F.x);
      // Soften the radial boundary as the ring widens & disperses in the wind.
      float softW = tube * (1. + .55 * F.x);
      ringMask = min(1., (1. - smoothstep(-.2, .68, dRing / max(1., softW))) * (.72 + .55 * b2));
      // Broad wind-stretched vapor wisps: upwind edge thins gently ahead of the
      // trailing downwind veil while keeping the ring smooth (zero hole pop).
      float patchy = mushNoise(vec3(qr / (tube * 6.), phase * 1.3 + F.x * 1.2));
      float windTrail = dl > 1. ? smoothstep(-.7, .8, dot(qr / max(1., rr), wd)) : .5;
      float windWisp = mix(1., .48 + .52 * windTrail, smoothstep(.18, .92, F.x));
      ringFade = mix(1., .32 + .68 * patchy, smoothstep(.08, .9, F.x)) * windWisp * ringSpreadK * ringMask;
    }
  }
  // Displacement in coordinates that move with the flow: the cap's lumps
  // roll with the ring vortex (rotation in the poloidal plane, seamless in
  // azimuth); the stem's lumps climb with the updraft.
  wcap = max(smoothstep(neck-a*.3,capY-a*.6,h), domeHold);
  float big = max(2.,mix(stemR*1.21,max(a*.89,R*.21),wcap));
  // Bold convective boiling plasma cells across the early hemispherical fireball dome.
  big = mix(big, max(6., domeR * .18), domeHold);
  // The displacement below never moves the surface by more than ~.86 big.
  // Out of its reach, skip the noise and return a conservative bound: the
  // march only uses it to step through empty air.
  if (d > big*1.25) {
    grain = dRing < d ? ringPuff : .45; mantle = dRing < d ? 1. : 0.;
    if (dRing < d) wcap = 1.;
    // Never report density from the bound: true distance here is at least
    // ~.39 big, which is always past the marcher's soft shell.
    return min(max(d-big*.9,max(3.,a*.09)*1.05),dRing);
  }
  float ang = D.x+phase*.3;
  // Roll texture in an undistorted frame. The lobed silhouette radius
  // is not a vector length: dividing q by it smears wide heads sideways.
  float qr = length(q);
  vec2 arc = vec2(qr-R,t.y);
  vec2 tr = vec2(arc.x*cos(ang)-arc.y*sin(ang),arc.x*sin(ang)+arc.y*cos(ang));
  vec2 dir = q/max(.01,qr);
  // The center crown is the toroidal fountain: buoyant flow rises up the throat
  // and diverges radially outward into the rolling vortex rim. Two half-cycle
  // overlapping phases (ph0/ph1) advect upward + radially outward continuously
  // with zero pole pinch and zero freeze, synced to rotation (D.x) & feed (D.y).
  vec3 rolled = vec3(dir.x*(R+tr.x),tr.y,dir.y*(R+tr.x));
  float fFlow = D.x * .34 + D.y * .48;
  float ph0 = fract(fFlow), ph1 = fract(fFlow + .5);
  float fTri = abs(2. * ph0 - 1.);
  float fMix = fTri * fTri * (3. - 2. * fTri);
  float radScale0 = exp(-ph0 * .58), radScale1 = exp(-ph1 * .58);
  vec3 crest0 = vec3(q.x * radScale0, (h - capY) - ph0 * a * 1.25, q.y * radScale0);
  vec3 crest1 = vec3(q.x * radScale1, (h - capY) - ph1 * a * 1.25, q.y * radScale1);
  float outer = smoothstep(.52,1.,qr/R);
  // The stem's lumps climb the updraft along a helix: the column carries
  // swirl, so its thermals stack as a twisted rope, not a straight pipe.
  float tw = (h-rise)/(stemR*2.6)+D.x*.6;
  vec2 qt = vec2(q.x*cos(tw)-q.y*sin(tw),q.x*sin(tw)+q.y*cos(tw));
  // Crossfade density samples at the shoulder. Interpolating texture
  // coordinates between distant moving frames creates streaks and aliasing.
  vec3 rising = vec3(qt.x,h-rise,qt.y);
  float around = -D.x*1.16;
  vec2 rollBelt = mat2(cos(around),sin(around),-sin(around),cos(around))*belt;
  // Warp in the rising frame. Mixing absolute origins stretches noise by the full ascent.
  vec2 offset = (qt/max(length(qt),1.))*(rollBelt.x-belt.x);
  // Return the same warped fold for shading. A mask based only on y
  // paints the entire stem, even the gaps between adjacent lobes.
  // The shoulder roll is the head's own dirty air; only the detached
  // condensation ring (slots 8, 9) turns white.
  mantle = 0.;
  float inBelt = wrap*(1.-smoothstep(.44,1.18,length(belt)/stemR));
  rising += vec3(offset.x,rollBelt.y-belt.y,offset.y)*inBelt*.44;
  bool full = oct > 2;
  vec3 seed = vec3(phase,phase*.7,-phase);
  vec3 stemUV = rising/max(2.,stemR*1.21)+seed;
  float capScale = max(2.,max(a*.89,R*.21));
  vec3 capUV = rolled/capScale + seed;
  vec3 crestUV0 = crest0/capScale + seed;
  vec3 crestUV1 = crest1/capScale + seed + vec3(4.7, 2.3, -3.9);
  // Crossfade adjacent density samples, never their coordinates. The
  // stem/crest and crest/rim bands share one secondary sample budget.
  float blend = wcap*(1.+outer);
  bool onCap = blend >= 1.;
  float n, P, s;
  if (blend >= 2.) {
    n = mushFbm(capUV*2.65, full ? 4 : 2);
    P = full ? mushPuff(capUV+vec3(0.,0.,E.y*2.)) : .45+.5*(n-.375);
    s = full ? mushFbm(capUV*6.7+7.3, 3) : .45;
  } else if (onCap) {
    float n0 = mushFbm(crestUV0*2.65, full ? 4 : 2);
    float n1 = full ? mushFbm(crestUV1*2.65, 3) : n0;
    n = mix(n0, n1, fMix);
    if (full) {
      float p0 = mushPuff(crestUV0+vec3(0.,0.,E.y*2.));
      float p1 = mushPuff(crestUV1+vec3(0.,0.,E.y*2.));
      P = mix(p0, p1, fMix);
      float s0 = mushFbm(crestUV0*6.7+7.3, 3);
      float s1 = mushFbm(crestUV1*6.7+7.3, 2);
      s = mix(s0, s1, fMix);
    } else {
      P = .45+.5*(n-.375);
      s = .45;
    }
  } else {
    n = mushFbm(stemUV*2.65, full ? 4 : 2);
    P = full ? mushPuff(stemUV+vec3(0.,0.,E.y*2.)) : .45+.5*(n-.375);
    s = full ? mushFbm(stemUV*6.7+7.3, 3) : .45;
  }
  float crossFade = fract(blend);
  if (crossFade > 0.) {
    if (onCap) {
      float other = mushFbm(capUV*2.65, full ? 4 : 2);
      n = mix(n, other, crossFade);
      P = mix(P, full ? mushPuff(capUV+vec3(0.,0.,E.y*2.)) : .45+.5*(other-.375), crossFade);
    } else {
      float c0 = mushFbm(crestUV0*2.65, full ? 4 : 2);
      float c1 = full ? mushFbm(crestUV1*2.65, 2) : c0;
      float other = mix(c0, c1, fMix);
      n = mix(n, other, crossFade);
      P = mix(P, full ? mix(mushPuff(crestUV0+vec3(0.,0.,E.y*2.)), mushPuff(crestUV1+vec3(0.,0.,E.y*2.)), fMix) : .45+.5*(other-.375), crossFade);
      if (full) s = mix(s, mix(mushFbm(crestUV0*6.7+7.3, 2), mushFbm(crestUV1*6.7+7.3, 2), fMix), crossFade);
    }
  }
  grain = .46*n+.31*P+.23*s;
  d -= big*(.85*(P-.46)+.27*(s-.44)+.44*(n-.45));
  // The creases between lobes take less light, the heads catch it.
  // When dRing wins, mark the sample 100% pure condensate (mantle = 1.0) while
  // ringFade carries the soft fringe mask, preventing dark solid smoke fringes.
  if (dRing < d) { mantle = 1.; wcap = 1.; grain = ringPuff; }
  d = min(d,dRing);
  return d;
}
vec3 mushroom(vec3 hdr, vec3 surface, vec3 ray, float limit, int id) {
  if (uMush[id+4].x <= 0.) return hdr;
  vec3 bmin = uMush[id+5].xyz, bmax = uMush[id+6].xyz;
  vec3 eye = surface-ray*limit;
  vec3 inv = 1./mix(vec3(.00001),ray,greaterThan(abs(ray),vec3(.00001)));
  vec3 t0 = (bmin-eye)*inv, t1 = (bmax-eye)*inv;
  vec3 lo = min(t0,t1), hi = max(t0,t1);
  float tn = max(0.,max(lo.x,max(lo.y,lo.z))), tf = min(limit,min(hi.x,min(hi.y,hi.z)));
  if (tn >= tf) return hdr;
  vec4 C = uMush[id+2], D = uMush[id+3];
  float a = C.y, domeHold0 = uMush[id+10].w;
  float soft = max(3.6, a * mix(.125, .22, domeHold0));
  float T = 1., t = tn+mushHash(vec3(gl_FragCoord.xy,1.))*max(1.,a*.045);
  vec3 col = vec3(0.);
  vec3 sun = normalize(uMushSun+vec3(0.,.0001,0.));
  float age = uMush[id+5].w;
  float flash = exp(-age*3.8);
  float dark = smoothstep(.1,.9,uNight);
  float sunPhase = (.7+.3*hgPhase(dot(ray,sun),.6))*smoothstep(-.04,.12,sun.y);
  float ringEvap = min(.999, uMush[id+8].x), ringMass = uMush[id+8].y;
  float veil = mix(.28, 1.0, smoothstep(0., .32, uMush[id+10].x / max(1., uMush[id+9].y)));
  float ringOptBase = veil * .64 * ringMass * pow(1. - ringEvap, 1.15) * uMush[id+9].w;
  for (int i=0; i<MUSH_STEPS; i++) {
    if (t >= tf || T < .02) break;
    vec3 p = eye+ray*t;
    float wcap, grain, mantle;
    float d = mushField(id,p,4,wcap,grain,mantle);
    if (d > soft) { t += max(d*.56,a*.038); continue; }
    // Preserve this sample's ringFade before shadow taps overwrite the shared variable!
    float curRingFade = ringFade;
    float dens = clamp((soft-d)/(soft*2.),0.,1.);
    float dt = max(1.1,a*.058);
    // Light: a few steps toward the sun through the same field. Scale ring
    // self-shadowing 1:1 with live optical density so shadows fade seamlessly!
    float od = 0., wl, gl, ml;
    for (int k=1; k<=3; k++) {
      float sd = mushField(id,p+sun*a*.28*float(k),2,wl,gl,ml);
      float shWeight = mix(1., clamp(ringOptBase * ringFade * 1.45, 0., 1.), ml);
      od += clamp((soft-sd)/(soft*2.),0.,1.) * shWeight;
    }
    ringFade = curRingFade;
    float lit = exp(-od*1.4);
    float depth = clamp(-d/(a*.46),0.,1.);
    float y = p.y-uMush[id].y;
    float height = (y-C.z)/a;
    float crown = smoothstep(-.72,.82,height);
    float collar = exp(-abs(height+.64)*2.2);
    float axial = 1.-wcap;
    float rollK = uMush[id+4].y;
    float domeHold = uMush[id+10].w;
    float pulseT = nukePulse(age);
    // Volumetric subsurface internal glow: compute radial optical core density
    // inside the blazing fireball & rising stem throat, then transmit magma-gold
    // light through thinner soot crevices & translucent outer fringes rather than
    // painting flat cracks on an opaque surface.
    vec3 coreCenter = uMush[id].xyz + vec3(uMush[id+1].x * wcap, mix(C.z, uMush[id+4].z * .34, domeHold), uMush[id+1].y * wcap);
    vec3 coreOff = p - coreCenter;
    float coreRad = max(12., mix(C.x + a * .90, uMush[id+4].z * 1.04, domeHold));
    float rCore = length(vec3(coreOff.x, coreOff.y * 1.12, coreOff.z)) / coreRad;
    float coreVol = exp(-rCore * rCore * 1.85);
    vec2 stemXZ = p.xz - (uMush[id].xz + uMush[id+1].xy * clamp(y / max(1., C.z), 0., 1.));
    float stemCore = exp(-dot(stemXZ, stemXZ) / max(48., uMush[id+1].z * uMush[id+1].z * 2.6)) * (1. - smoothstep(0., max(1., C.z * 1.05), y)) * axial;
    float crevice = pow(clamp(1. - smoothstep(.26, .74, grain + .09 * lit - .16 * depth), 0., 1.), 1.32);
    float sssTrans = exp(-max(0., -d) / max(4.5, a * .34));
    float boil = smoothstep(.24, .78, grain + .20 * depth);
    float hotBase = exp(-abs(y) / max(1., a * .75)) * uMush[id+7].w;
    float volHeat = (coreVol * (.44 + 1.48 * crevice) + stemCore * (.36 + .92 * crevice) + collar * (.48 * crevice)) * (D.z * 1.32 + .42 * hotBase);
    float temp = volHeat + D.w * crevice * (.52 + collar + .35 * coreVol) + (flash * 1.75 + pulseT * (1.15 + .95 * coreVol)) * (1. - mantle);
    // Volumetric glowing plasma core during grounded domeHold: blazing core fading
    // smoothly through billowing translucent plasma fringes (no hard leopard spots).
    float domeTemp = (.52 + 1.35 * coreVol + .78 * boil * (.45 + .55 * coreVol) + .55 * pulseT + .80 * flash) * (.72 + .28 * sssTrans);
    temp = mix(temp, max(temp, domeTemp), domeHold * (1. - mantle));
    // Brooding dark charred soot early -> dark volcanic storm-ash as it cools (never chalky pale grey!).
    float rim = pow(max(0., lit), 1.8) * (.2 + .8 * crown);
    vec3 ash = mix(vec3(.092, .088, .087), vec3(.022, .019, .021), smoothstep(.05, .68, D.z + .35 * domeHold));
    vec3 c = ash * (uAmbCol * (.14 + .38 * crown) + uSunCol * sunPhase * (.08 + 1.15 * rim) + .032 * (1. - .7 * dark));
    c *= (.28 + .72 * lit) * (.30 + 1.08 * smoothstep(.40, .68, grain));
    // Deep volumetric fire spectrum (crimson magma -> molten orange -> glowing gold -> incandescent ivory).
    vec3 fire = mix(vec3(.88, .09, .008), vec3(2.85, .50, .032), smoothstep(.22, .95, temp));
    fire = mix(fire, vec3(4.3, 1.85, .44), smoothstep(1.0, 1.95, temp));
    fire = mix(fire, vec3(5.8, 4.2, 2.5), smoothstep(2.05, 3.15, temp));
    float emitCap = mix(2.55, 4.1, domeHold);
    // Subsurface volumetric bleed warms the dark billowing soot ridges from inside out!
    vec3 sssGlow = vec3(2.1, .52, .08) * (D.z + .65 * domeHold + .5 * pulseT) * coreVol * sssTrans * (.32 + .68 * crevice);
    c += (fire * min(emitCap, temp * temp) + sssGlow) * (.92 - .18 * dark) * (1. - mantle);
    // Dark pulverized concrete rubble skirt anchoring the wide base bell into the grey sweep.
    float skirtGate = smoothstep(.14, .66, rollK) * (1. - domeHold);
    float skirtMix = (1. - smoothstep(.0, 1.55, y / max(1., a))) * skirtGate;
    vec3 surgeAsh = mix(vec3(.11, .108, .106), vec3(.21, .20, .19), .35 + .3 * grain);
    vec3 surgeLight = uAmbCol * .42 + uSunCol * sunPhase * (.14 + .44 * lit) + vec3(1.85, .52, .11) * (D.z * .55 + hotBase * .35);
    c = mix(c, surgeAsh * surgeLight, skirtMix * .80 * (1. - mantle));
    c += vec3(.52, .12, .022) * (D.z + .35 * D.w) * (collar + .25 * stemCore + .15) * (.55 + .45 * lit) * (1. - mantle);
    // Slightly grey atmospheric condensation mist (never stark bleached snow-white):
    // cool dusty cloud-grey in shadow with soft silver-grey sunlit rims and subtle warm underside glow.
    vec3 ringAlb = mix(vec3(.42, .43, .45), vec3(.60, .61, .63), lit);
    vec3 pearl = ringAlb * (.50 * uAmbCol + uSunCol * sunPhase * (.08 + .78 * lit) + .030 * (1. - .7 * dark));
    pearl += vec3(.32, .17, .08) * D.z * (1. - .5 * uMush[id+8].x);
    pearl *= (.48 + .52 * lit) * (.64 + .46 * smoothstep(.34, .62, grain));
    c = mix(c, pearl, .95 * mantle);
    // Soften optical extinction in glowing core phases so rays penetrate deep into the
    // volume and accumulate rich multi-layer volumetric glow instead of a solid shell;
    // feather the wide skirt's ground edge gently into the 3D dust sweep.
    float ringK = veil * .64 * ringMass * pow(1. - ringEvap, 1.15) * uMush[id+9].w * ringFade;
    float glowSoft = mix(1., .48, clamp(domeHold * .82 + D.z * .42, 0., 1.));
    float skirtEdgeSoft = mix(1., smoothstep(-2., 16., y), skirtMix * smoothstep(uMush[id+1].z * 1.1, uMush[id+1].z * 2.6, length(stemXZ)));
    float sigma = mix(.115, .078, wcap) * glowSoft * skirtEdgeSoft * mix(1., ringK, mantle);
    float ab = 1.-exp(-dens*sigma*dt);
    col += T*ab*c;
    T *= 1.-ab;
    t += dt;
  }
  float alpha = uMush[id+4].x;
  if (T<.04) T=0.;
  gVolCover = 1.-(1.-gVolCover)*mix(1.,T,alpha);
  return hdr*mix(1.,T,alpha)+col*alpha;
}
// The fireball lights the air around it. Single scattering from a point
// source in a uniform haze has a closed form along a ray: the integral of
// 1/(h^2+s^2) is atan(s/h)/h, h being the ray's closest approach. Every
// pixel gets it, sky included, so the dome glows in volume and the air
// around it carries the light, not a disc clipped to the cloud's box.
// It is added before the cloud is composited: the opaque head hides the
// glow behind it, not the glow in front.
vec3 mushAirGlow(vec3 hdr, vec3 surface, vec3 ray, float limit) {
  vec3 eye = surface-ray*limit;
  for (int m=0; m<4; m++) {
    if (m>=uMushCount) break;
    int id = m*11;
    float alpha = uMush[id+4].x;
    if (alpha <= 0.) continue;
    vec4 C = uMush[id+2], D = uMush[id+3];
    float age = uMush[id+5].w, span = max(10.,uMush[id+4].z);
    float flash = nukeFlash(age), pulse = nukePulse(age), domeHold = uMush[id+10].w;
    float nightGain = mix(.92, 1.38, smoothstep(.15, .85, uNight));
    // Volumetric atmospheric in-scattering corona around both the incandescent head
    // AND the glowing stem throat, modulated by 3D turbulent haze filaments.
    float power = (2.8*flash + 1.85*pulse + 1.55*domeHold + 1.25*D.z + .38*D.w) * nightGain;
    if (power < .01) continue;
    vec3 col = mix(mix(vec3(.98,.24,.04),vec3(1.,.54,.16),smoothstep(.05,.6,D.z)),vec3(1.,.88,.66),min(1.,flash+.58*pulse+.44*domeHold));
    vec3 center = uMush[id].xyz+vec3(uMush[id+1].x*.6,mix(C.z*.78, span*.34, domeHold),uMush[id+1].y*.6);
    vec3 gap = center-eye;
    float b = dot(gap,ray);
    vec3 closestP = eye + ray * clamp(b, 0., limit);
    float turb = .74 + .52 * mushNoise(closestP / max(18., span * .42) + vec3(0., -age * .12, uMush[id+6].w));
    float h = max(span*.30,length(gap-ray*b));
    float reach = span*mix(2.6, 2.05, domeHold);
    float s0 = max(-b,-reach), s1 = min(limit-b,reach);
    if (s1 > s0) {
      float line = (atan(s1/h)-atan(s0/h))/h;
      hdr += col*power*alpha*.36*turb*span*line*exp(-h/(span*mix(1.75, 1.28, domeHold)));
    }
    // Lower stem/base-bell warm volumetric bounce glow beneath the overhanging cap.
    if (domeHold < .92 && D.z > .05) {
      vec3 baseC = uMush[id].xyz + vec3(uMush[id+1].x*.25, C.z*.28, uMush[id+1].y*.25);
      vec3 gB = baseC - eye;
      float bB = dot(gB, ray);
      float hB = max(span*.36, length(gB - ray*bB));
      float rB = span * 1.9;
      float sb0 = max(-bB, -rB), sb1 = min(limit - bB, rB);
      if (sb1 > sb0) {
        float lB = (atan(sb1/hB) - atan(sb0/hB)) / hB;
        hdr += vec3(1.,.44,.11) * (D.z * 1.1 + .4 * D.w) * (1. - domeHold) * nightGain * alpha * .22 * turb * span * lB * exp(-hB / (span * 1.35));
      }
    }
  }
  return hdr;
}
// Foreground atmospheric forward-scattering aureole composited AFTER mushroom():
// air & haze between the viewer and the blazing core softly scatter volumetric light
// across dark foreground soot ridges so the fireball glows in 3D space!
vec3 mushFrontGlow(vec3 hdr, vec3 surface, vec3 ray, float limit) {
  vec3 eye = surface - ray * limit;
  for (int m = 0; m < 4; m++) {
    if (m >= uMushCount) break;
    int id = m * 11;
    float alpha = uMush[id+4].x;
    if (alpha <= 0.) continue;
    vec4 C = uMush[id+2], D = uMush[id+3];
    float age = uMush[id+5].w, span = max(10., uMush[id+4].z);
    float flash = nukeFlash(age), pulse = nukePulse(age), domeHold = uMush[id+10].w;
    float power = (1.6*flash + 1.25*pulse + 1.15*domeHold + .85*D.z) * mix(.75, 1.25, smoothstep(.15, .85, uNight));
    if (power < .02) continue;
    vec3 center = uMush[id].xyz + vec3(uMush[id+1].x*.6, mix(C.z*.82, span*.34, domeHold), uMush[id+1].y*.6);
    vec3 gap = center - eye;
    float b = dot(gap, ray);
    if (b <= 0. || b > limit + span * 1.4) continue;
    float h = length(gap - ray * b);
    float rNorm = h / max(12., span * mix(1.35, 1.15, domeHold));
    if (rNorm > 2.6) continue;
    vec3 cp = eye + ray * min(b, limit);
    float wisps = .76 + .48 * mushNoise(cp / max(16., span * .36) + vec3(0., -age * .15, uMush[id+6].w + 3.1));
    float veil = exp(-rNorm * rNorm * 1.65) * .65 + exp(-rNorm * 1.35) * .35;
    vec3 col = mix(vec3(1., .46, .10), vec3(1., .86, .58), min(1., flash + .55 * pulse + .45 * domeHold));
    hdr += col * power * alpha * .24 * wisps * veil;
  }
  return hdr;
}
// The shock front as its own layer, separate from the fireball: a
// hemispherical pressure shell (uNukeShell: centre, radius) seen where the
// view ray grazes it. Compressed air refracts and, in humid air, briefly
// condenses, so the shell reads as a bright thin rim, near invisible face-on.
// uNukeShellK: strength, rim sharpness.
vec3 nukeShell(vec3 hdr, vec3 surface, vec3 ray, float limit) {
  if (uNukeShellK.x <= 0.) return hdr;
  vec3 eye = surface-ray*limit, C = uNukeShell.xyz;
  float R = uNukeShell.w;
  float domeH = uNukeShellK.z > .5 ? uNukeShellK.z : 1.;
  vec3 oc = (eye - C) * vec3(1., 1. / domeH, 1.);
  vec3 rd = ray * vec3(1., 1. / domeH, 1.);
  float rdInv = inversesqrt(max(1e-6, dot(rd, rd)));
  vec3 rdN = rd * rdInv;
  float b = dot(oc, rdN), c = dot(oc, oc) - R * R, disc = b * b - c;
  if (disc <= 0.) return hdr;
  float sq = sqrt(disc);
  vec3 lit = uAmbCol*.9+uSunCol*.6+vec3(.22,.24,.28);
  for (int k=0; k<2; k++) {
    float t = (k == 0 ? -b-sq : -b+sq) * rdInv;
    if (t <= 0. || t >= limit) continue;
    vec3 p = eye+ray*t;
    if (p.y < C.y-1.) continue;
    vec3 rel = p - C;
    vec3 nrm = normalize(vec3(rel.x, rel.y / (domeH * domeH), rel.z) + vec3(0., 1e-4, 0.));
    float graze = clamp(1. - abs(dot(nrm, ray)), 0., 1.);
    float rim = (graze > 1e-4 ? pow(graze, uNukeShellK.y) : 0.) * (.35 + .65 * smoothstep(C.y, C.y + R * .15, p.y));
    hdr += lit*uNukeShellK.x*rim;
  }
  return hdr;
}
// The cloud's shadow on the city: march from the surface toward the sun
// through each mushroom's box and dim the direct share of the lit colour.
// The grade pass has no direct/ambient split, so the ambient share is
// estimated from the scene's own sun and sky colours.
vec3 mushShadow(vec3 hdr, vec3 surface) {
  vec3 sun = normalize(uMushSun+vec3(0.,.0001,0.));
  if (sun.y < .02) return hdr;
  vec3 inv = 1./mix(vec3(.00001),sun,greaterThan(abs(sun),vec3(.00001)));
  float T = 1.;
  for (int m=0; m<4; m++) {
    if (m>=uMushCount) break;
    int id = m*11;
    float alpha = uMush[id+4].x * (1. - uMush[id+10].w);
    if (alpha <= .005) continue;
    vec3 t0 = (uMush[id+5].xyz-surface)*inv, t1 = (uMush[id+6].xyz-surface)*inv;
    vec3 lo = min(t0,t1), hi = max(t0,t1);
    float tn = max(.5,max(lo.x,max(lo.y,lo.z))), tf = min(hi.x,min(hi.y,hi.z));
    if (tn >= tf) continue;
    float a = uMush[id+2].y, soft = max(3.,a*.09);
    // Sphere-trace the empty air, take dense short steps inside the cloud:
    // uniform steps across a kilometre-wide box band the shadow edge.
    float inside = max(6.,a*.11);
    float rEv = min(.999, uMush[id+8].x), rMs = uMush[id+8].y;
    float rShOpt = clamp(rMs * pow(1. - rEv, 1.15) * uMush[id+9].w, 0., 1.);
    float od = 0., wc, gr, mt;
    float t = tn+inside*(.25+.5*mushHash(vec3(gl_FragCoord.xy,7.)));
    for (int k=0; k<18; k++) {
      if (t >= tf || od > 6.) break;
      float d = mushField(id,surface+sun*t,1,wc,gr,mt);
      if (d > soft) { t += max(d*.8,inside); continue; }
      // Scale ring city-shadow 1:1 with live optical density so it fades smoothly to 0 (zero snap!).
      od += clamp((soft-d)/(soft*2.),0.,1.)*mix(.11,.05*rShOpt*ringFade,mt)*inside;
      t += inside;
    }
    T *= exp(-od*alpha);
  }
  if (T > .995) return hdr;
  float sl = dot(uSunCol,vec3(.3,.59,.11))*sun.y*2.2, al = dot(uAmbCol,vec3(.3,.59,.11));
  float amb = clamp(al/max(1e-3,al+sl),.12,1.);
  return hdr*mix(amb,1.,T);
}
// Wilson condensation cloud: the rarefaction behind the shock chills humid
// air below its dew point for a moment, so a thin pale shell (densest near
// the ground and at the equator of the dome) rides the shock, then flashes
// away as the pressure recovers. Its own layer, not the smoke.
vec3 wilson(vec3 hdr, vec3 surface, vec3 ray, float limit) {
  float R = uWilson.w, k = uWilsonK.x;
  if (k <= 0. || R <= 1.) return hdr;
  vec3 eye = surface-ray*limit, oc = eye-uWilson.xyz;
  float b = dot(oc,ray), c = dot(oc,oc)-R*R, disc = b*b-c;
  if (disc <= 0.) return hdr;
  float s = sqrt(disc), t0 = max(0.,-b-s), t1 = min(limit,-b+s);
  if (t0 >= t1) return hdr;
  float th = R*uWilsonK.y, mass = 0.;
  float stride = (t1-t0)/12.;
  for (int i=0; i<12; i++) {
    vec3 p = eye+ray*(t0+(float(i)+.5)*stride)-uWilson.xyz;
    if (p.y < -2.) continue;
    float r = length(p);
    float band = 1.-smoothstep(0.,th,R-r);
    vec3 n = p/max(r,1.);
    float lumps = mushNoise(n*9.+uWilsonK.w)*.7+mushNoise(n*23.)*.3;
    float low = 1.-smoothstep(.15,.85,n.y);
    mass += stride*band*smoothstep(.3,.75,lumps)*(.12+.88*low);
  }
  float a = (1.-exp(-mass/(th*1.6)))*k;
  vec3 white = uSunCol*.9+uAmbCol*1.1+vec3(.04);
  gVolCover = 1.-(1.-gVolCover)*(1.-a);
  return mix(hdr,white,a);
}
`;
