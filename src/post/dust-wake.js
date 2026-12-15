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
  float Rs = stemR*bulge*(1.+.25*smoothstep(0.,max(1.,neck),h))+(R-a*.6-stemR)*flare*sqrt(flare);
  float dStem = max(r-Rs,h-capY-a*.2);
  float wrap = E.y*smoothstep(1.9,4.6,capY/stemR);
  dStem = mix(dStem,smin(dStem,dBelt,stemR*.59),wrap);
  vec2 t = vec2(r-R,(h-capY)/(.72+.28*C.w));
  float dTor = length(t)-a;
  float dDome = (length(vec3(q.x,(h-capY-a*.35)*R/(a*.85),q.y))-R*.95)*a*.85/R;
  vec2 sk = vec2((r-E.w)/1.8,h-stemR*.3);
  float dSkirt = length(sk)-stemR*.61;
  float fringe = smoothstep(.12,.87,r/max(1.,E.w+stemR));
  dSkirt += stemR*fringe*(.24+.65*mushNoise(vec3(q/stemR,phase+age*.22)));
  float base = length(vec2(r*.47,(h-stemR*.14)*1.2))-stemR*.76;
  dSkirt = smin(dSkirt,base,stemR*.6);
  float d = smin(smin(dStem,dTor,a*.5),dDome,a*.4);
  d = smin(d,dSkirt,stemR*.9);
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
  float stemSuction = smoothstep(.18, .70, E.y);
  float inlet = max(dStem, h - capY);
  float lifted = mix(earlyBody, smin(earlyBody, inlet, max(2., stemR * .75)), stemSuction);
  d = mix(lifted, d, smoothstep(.12, .96, E.y));
  d = max(d, -h - mix(3.0, stemR * .2, E.y));
  // Condensation layer (tight pileus -> curved vortex skirt -> thermodynamic vaporization).
  // F.x = evaporation progress (0..1), F.y = condensate liquid mass (0..1), F.zw = true wind drift.
  float dRing = 1e9, ringMask = 0., ringPuff = .45;
  if (G.w > .005 && F.y > .005) {
    vec2 qr = p.xz - (A.xz + F.zw);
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
      // Edge-first thermodynamic vaporization: hot inner edge facing stem/fireball
      // and thin outer dry-entrained edge evaporate into wispy filaments first.
      float innerMelt = punched * .34 * exp(-(max(0., rr - Hn.x)) / max(1., tube * 1.6));
      float outerMelt = .26 * smoothstep(.52, 1., bandFrac);
      float rag = mushNoise(vec3(qr / (tube * 4.2), phase * 1.7 + F.x * 3.4));
      float ragFine = mushNoise(vec3(qr / (tube * 1.7), phase * 2.3 - F.x * 5.2));
      float ragField = .68 * rag + .32 * ragFine;
      float evapCut = F.x * 1.22 + (innerMelt + outerMelt) * smoothstep(.08, .75, F.x);
      dRing += tube * 3.4 * max(0., evapCut - ragField) + tube * (1. - G.w) * 3.2;
      float b1 = mushNoise(vec3(qr / (tube * 2.2), p.y / tube + F.x * 4.));
      float b2 = mushNoise(vec3(qr / (tube * .85), p.y / (tube * .5) - F.x * 6.));
      float b3 = mushNoise(vec3(qr / (tube * .34), p.y / (tube * .3) + F.x * 9.));
      float puff = .56 * (1. - abs(2. * b1 - 1.)) + .32 * (1. - abs(2. * b2 - 1.)) + .12 * b3;
      ringPuff = puff;
      dRing -= tube * 1.15 * (puff - .5) * (1. - .45 * F.x);
      ringMask = min(1., (1. - smoothstep(-.2, .58, dRing / tube)) * (.72 + .55 * b2));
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
    grain = dRing < d ? ringPuff : .45; mantle = dRing < d ? ringMask : 0.;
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
  // The crest has its own stable texture frame. Blending two moving
  // coordinate systems here pinches the dome into spokes once per turn.
  vec3 rolled = vec3(dir.x*(R+tr.x),tr.y,dir.y*(R+tr.x));
  vec3 crest = vec3(q.x,h-capY-sin(D.y)*a*.4,q.y);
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
  vec3 crestUV = crest/capScale + seed;
  // Crossfade adjacent density samples, never their coordinates. The
  // stem/crest and crest/rim bands share one secondary sample budget.
  float blend = wcap*(1.+outer);
  bool onCap = blend >= 1.;
  vec3 c = blend >= 2. ? capUV : onCap ? crestUV : stemUV;
  float n = mushFbm(c*2.65,full ? 4 : 2);
  float P = full ? mushPuff(c+vec3(0.,0.,E.y*2.)) : .45+.5*(n-.375);
  float s = full ? mushFbm((onCap ? crestUV : stemUV)*6.7+7.3,3) : .45;
  float crossFade = fract(blend);
  if (crossFade > 0.) {
    vec3 otherUV = onCap ? capUV : crestUV;
    float other = mushFbm(otherUV*2.65,full ? 4 : 2);
    n = mix(n,other,crossFade);
    P = mix(P,full ? mushPuff(otherUV+vec3(0.,0.,E.y*2.)) : .45+.5*(other-.375),crossFade);
    if (full && !onCap) s = mix(s,mushFbm(crestUV*6.7+7.3,3),crossFade);
  }
  grain = .46*n+.31*P+.23*s;
  d -= big*(.85*(P-.46)+.27*(s-.44)+.44*(n-.45));
  // The creases between lobes take less light, the heads catch it.
  if (dRing < d) { mantle = ringMask; wcap = 1.; grain = ringPuff; }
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
  float a = C.y, soft = max(3.,a*.09);
  float T = 1., t = tn+mushHash(vec3(gl_FragCoord.xy,1.))*max(1.,a*.045);
  vec3 col = vec3(0.);
  vec3 sun = normalize(uMushSun+vec3(0.,.0001,0.));
  float age = uMush[id+5].w;
  float flash = exp(-age*3.8);
  float dark = smoothstep(.1,.9,uNight);
  float sunPhase = (.7+.3*hgPhase(dot(ray,sun),.6))*smoothstep(-.04,.12,sun.y);
  for (int i=0; i<MUSH_STEPS; i++) {
    if (t >= tf || T < .02) break;
    vec3 p = eye+ray*t;
    float wcap, grain, mantle;
    float d = mushField(id,p,4,wcap,grain,mantle);
    if (d > soft) { t += max(d*.56,a*.038); continue; }
    float dens = clamp((soft-d)/(soft*2.),0.,1.);
    float dt = max(1.1,a*.058);
    // Light: a few steps toward the sun through the same field.
    float od = 0., wl, gl, ml;
    for (int k=1; k<=3; k++) od += clamp((soft-mushField(id,p+sun*a*.28*float(k),2,wl,gl,ml))/(soft*2.),0.,1.);
    float lit = exp(-od*1.4);
    float depth = clamp(-d/(a*.46),0.,1.);
    float y = p.y-uMush[id].y;
    float height = (y-C.z)/a;
    float crown = smoothstep(-.72,.82,height);
    float collar = exp(-abs(height+.64)*2.2);
    float axial = 1.-wcap;
    float rollK = uMush[id+4].y;
    float domeHold = uMush[id+10].w;
    // Blazing incandescent plasma detonation dome: turbulent white-hot convective
    // crests separated by molten-gold/fiery-orange troughs while grounded; cools
    // into dark soot crust with glowing fissures only after buoyant lift-off.
    float boil = smoothstep(.28, .74, grain + .16 * depth);
    float fissure = 1.-smoothstep(.393,.562,grain+.036*lit-.09*depth);
    float hotBase = exp(-abs(y)/max(1.,a*.63))*uMush[id+7].w;
    float temp = D.z*(.08+1.44*fissure)*(.73+axial*.41+collar*.73+.46*depth+hotBase*.29);
    float pulseT = nukePulse(age);
    temp += D.w*fissure*(.49+collar)+flash*1.85+pulseT*(1.05+1.05*depth)*(1.-mantle);
    // High-contrast boiling plasma skin on the detonation dome (menacing 3D relief
    // instead of a flat clipped white disc!): molten orange troughs -> yellow-white crests!
    float domeTemp = .88 + 1.38 * boil + .55 * pulseT + .85 * flash;
    temp = mix(temp, max(temp, domeTemp), domeHold * (1. - mantle));
    float rim = pow(max(0.,lit),1.8)*(.2+.8*crown);
    vec3 ash = mix(vec3(.18,.165,.158),vec3(.058,.038,.036),smoothstep(.08,.77,D.z));
    vec3 c = ash*(uAmbCol*(.12+.42*crown)+uSunCol*sunPhase*(.08+1.24*rim)+.044*(1.-.7*dark));
    c *= (.32+.68*lit)*(.28+1.18*smoothstep(.42,.665,grain));
    vec3 fire = mix(vec3(.95,.095,.008),vec3(2.95,.48,.025),smoothstep(.28,1.0,temp));
    fire = mix(fire,vec3(4.2,1.72,.38),smoothstep(1.05,2.05,temp));
    fire = mix(fire,vec3(5.6,3.9,2.2),smoothstep(2.15,3.25,temp));
    // The condensation ring is atmosphere, not fire: no emission of its own.
    float emitCap = mix(2.4, 3.8, domeHold);
    c += fire*min(emitCap,temp*temp)*(.90-.22*dark)*(1.-mantle);
    // Carry reflected light across the ground dust skirt ONLY after buoyant lift-off
    // starts drawing up the stem — NEVER smear dark dust over the blazing fireball dome!
    float skirtGate = smoothstep(.20, .74, rollK) * (1. - domeHold);
    float skirtMix = (1.-smoothstep(.0,1.4,y/max(1.,a))) * skirtGate;
    vec3 surgeAsh = mix(vec3(.30,.27,.24),vec3(.47,.44,.40),.35+.3*grain);
    vec3 surgeLight = uAmbCol*.4+uSunCol*sunPhase*(.14+.42*lit)+vec3(1.65,.43,.085)*(D.z*.4+hotBase*.3);
    c = mix(c,surgeAsh*surgeLight,skirtMix*.82*(1.-mantle));
    c += vec3(.36,.065,.011)*D.z*(collar+.15)*(.55+.45*lit)*(1.-mantle);
    // Pure white atmospheric condensation: backlit silver-white by sun, subtly warmed
    // on its inner underside by the glowing cap, thinning naturally as ringMass vaporizes.
    vec3 pearl = vec3(.84,.85,.88)*(.56*uAmbCol+uSunCol*sunPhase*(.10+.92*lit)+.042*(1.-.7*dark));
    pearl += vec3(.42,.22,.10)*D.z*(1.-.5*uMush[id+8].x);
    pearl *= (.62+.38*lit)*(.66+.48*smoothstep(.34,.62,grain));
    c = mix(c,pearl,.95*mantle);
    // Optical thickness coupled directly to live condensate mass (uMush[id+8].y) &
    // evaporation thinning: silky thin veil as pileus, dense curled lip at punch-through,
    // wispy translucent tendrils as it vaporizes to zero!
    float ringEvap = uMush[id+8].x, ringMass = uMush[id+8].y;
    float veil = mix(.28, 1.0, smoothstep(0., .32, uMush[id+10].x / max(1., uMush[id+9].y)));
    float ringK = veil * .64 * ringMass * (1. - .52 * ringEvap);
    float sigma = mix(.125, .092, wcap) * mix(1., ringK, mantle);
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
    float nightAtten = 1. - .46 * smoothstep(.18, .85, uNight);
    // White-hot flash, focused blazing detonation dome corona, golden second pulse, orange fireball.
    float power = (2.6*flash + 1.55*pulse + 1.15*domeHold + 1.05*D.z + .32*D.w) * nightAtten;
    if (power < .01) continue;
    vec3 col = mix(mix(vec3(.95,.20,.03),vec3(1.,.50,.14),smoothstep(.05,.6,D.z)),vec3(1.,.86,.62),min(1.,flash+.60*pulse+.42*domeHold));
    vec3 center = uMush[id].xyz+vec3(uMush[id+1].x*.6,mix(C.z*.82, span*.34, domeHold),uMush[id+1].y*.6);
    vec3 gap = center-eye;
    float b = dot(gap,ray);
    float h = max(span*.32,length(gap-ray*b));
    // Tight atmospheric corona around the blazing dome so Jakarta keeps dramatic contrast.
    float reach = span*mix(2.0, 1.55, domeHold);
    float s0 = max(-b,-reach), s1 = min(limit-b,reach);
    if (s1 <= s0) continue;
    float line = (atan(s1/h)-atan(s0/h))/h;
    hdr += col*power*alpha*.26*span*line*exp(-h/(span*mix(1.45, 1.02, domeHold)));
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
  vec3 oc = eye-C;
  float b = dot(oc,ray), c = dot(oc,oc)-R*R, disc = b*b-c;
  if (disc <= 0.) return hdr;
  float sq = sqrt(disc);
  vec3 lit = uAmbCol*.9+uSunCol*.6+vec3(.25,.28,.32);
  for (int k=0; k<2; k++) {
    float t = k == 0 ? -b-sq : -b+sq;
    if (t <= 0. || t >= limit) continue;
    vec3 p = eye+ray*t;
    if (p.y < C.y-1.) continue;
    float graze = clamp(1. - abs(dot((p - C) / max(1e-4, R), ray)), 0., 1.);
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
    float od = 0., wc, gr, mt;
    float t = tn+inside*(.25+.5*mushHash(vec3(gl_FragCoord.xy,7.)));
    for (int k=0; k<18; k++) {
      if (t >= tf || od > 6.) break;
      float d = mushField(id,surface+sun*t,1,wc,gr,mt);
      if (d > soft) { t += max(d*.8,inside); continue; }
      od += clamp((soft-d)/(soft*2.),0.,1.)*mix(.11,.05,mt)*inside;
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
