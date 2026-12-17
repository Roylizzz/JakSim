import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { cleanCoplanarAndInternalFaces, SEMANTIC_ROLE_RANK } from '../src/world/arch/face-dedup.js';

const read = p => fs.readFileSync(p, 'utf8');

function mkBox(cx, y0, cz, w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  g.translate(cx, y0 + h * 0.5, cz);
  g.computeBoundingBox();
  return g;
}

test('face-dedup strips both invisible internal touching caps on stacked boxes while preserving all outer faces', () => {
  const bot = mkBox(0, 0, 0, 20, 10, 20);
  const top = mkBox(0, 10, 0, 20, 10, 20);
  const st = cleanCoplanarAndInternalFaces([
    { geo: bot, roleRank: SEMANTIC_ROLE_RANK.facade, fid: 10 },
    { geo: top, roleRank: SEMANTIC_ROLE_RANK.facade, fid: 10 },
  ]);
  assert.equal(st.internalCulled, 4, 'both touching horizontal caps (2 tris each) must be stripped');
  assert.equal(st.trisRemoved, 4);
  assert.equal(bot.attributes.position.count, 10 * 3, 'bottom box keeps 10 outer triangles');
  assert.equal(top.attributes.position.count, 10 * 3, 'top box keeps 10 outer triangles');
});

test('face-dedup strips only the hidden bottom cap of a small column sitting on a large slab', () => {
  const slab = mkBox(0, 0, 0, 40, 2, 40);
  const col = mkBox(5, 2, 5, 2, 12, 2);
  const st = cleanCoplanarAndInternalFaces([
    { geo: slab, roleRank: SEMANTIC_ROLE_RANK.facade, fid: 22 },
    { geo: col, roleRank: SEMANTIC_ROLE_RANK.trim, fid: 22 },
  ]);
  assert.equal(st.internalCulled, 2, 'only the small column hidden bottom cap (2 tris) should be stripped');
  assert.equal(slab.attributes.position.count, 12 * 3, 'large visible slab top must remain 100% intact');
  assert.equal(col.attributes.position.count, 10 * 3, 'column loses its hidden bottom cap');
});

test('face-dedup resolves same-normal coplanar z-fighting by semantic role rank (including concave T-shaped roofs!)', () => {
  const glass = mkBox(0, 0, 0, 16, 12, 16);
  const facade = mkBox(0, 0, 0, 16, 12, 16);
  const st = cleanCoplanarAndInternalFaces([
    { geo: glass, roleRank: SEMANTIC_ROLE_RANK.glass, fid: 33 },
    { geo: facade, roleRank: SEMANTIC_ROLE_RANK.facade, fid: 33 },
  ]);
  assert.equal(st.coplanarCulled, 12, 'all 6 occluded glass faces must lose to higher-rank facade');
  assert.equal(glass.attributes.position.count, 0);
  assert.equal(facade.attributes.position.count, 12 * 3);

  // Concave T-shaped extruded footprint (area/bboxArea ~ 0.45 < 0.88): coplanar top caps must STILL be deduplicated!
  const mkT = (y0, y1) => {
    const sh = new THREE.Shape([
      new THREE.Vector2(-20, 0), new THREE.Vector2(20, 0), new THREE.Vector2(20, 10),
      new THREE.Vector2(6, 10), new THREE.Vector2(6, 30), new THREE.Vector2(-6, 30),
      new THREE.Vector2(-6, 10), new THREE.Vector2(-20, 10),
    ]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 })
      .rotateX(-Math.PI / 2).translate(0, y0, 0).toNonIndexed();
    g.computeBoundingBox();
    return g;
  };
  const tGlass = mkT(0, 38);
  const tRoof = mkT(37, 38);
  const tSt = cleanCoplanarAndInternalFaces([
    { geo: tGlass, roleRank: SEMANTIC_ROLE_RANK.glass, fid: 44 },
    { geo: tRoof, roleRank: SEMANTIC_ROLE_RANK.facade, fid: 44 },
  ]);
  assert.ok(tSt.coplanarCulled >= 6, `expected concave T-shaped coplanar roof cap triangles to be culled, got ${tSt.coplanarCulled}`);
});

test('zero positive polygonOffsetFactor (>0) zoom-out depth blowup on base building & landmark glass materials', () => {
  const bm = read('src/world/buildings/building-mat.js');
  const tk = read('src/world/landmarks/toolkit.js');
  const bw = read('src/world/landmarks/banteng-wave1.js');
  assert.doesNotMatch(bm, /polygonOffsetFactor\s*:\s*0\.[1-9]/, 'building-mat.js must use factor=0 (no zoom-out 1-4m push-back)');
  assert.doesNotMatch(tk, /polygonOffsetFactor\s*:\s*0\.[1-9]/, 'toolkit.js glass must use factor=0');
  assert.doesNotMatch(bw, /polygonOffsetFactor\s*=\s*0\.[1-9]/, 'banteng-wave1.js archGlassPBR must use factor=0');
});

test('consistent locked DPR, Hardware MSAA 2x on sceneRT + Fused FXAA-lite default, and opt-in TAA', () => {
  const cap = read('src/core/capabilities.js');
  const aq = read('src/loop/shadows-wind-aq.js');
  const pip = read('src/post/pipeline.js');
  const fl = read('src/loop/frame-loop.js');
  assert.match(cap, /const useTaa = !fastMobile && _qs\.has\('taa'\)/, 'TAA must stay opt-in (?taa); default uses empirically faster/cleaner MSAA 2x + Fused FXAA-lite');
  assert.match(cap, /const msaaWant = mobileUltra \? 0 : 2/, 'sceneRT must always use hardware 2x MSAA on non-ultra tiers');
  assert.match(cap, /const deskDprCap = T4\(1\.00, 1\.00, 1\.05, 1\.05\)/, 'Desktop baseline DPR cap must lock to 1.05');
  assert.match(cap, /const anisotropy = \(mobileLite \|\| MOBILE\) \? 4 : 8/, 'Anisotropic filtering must lock to 8x desktop / 4x mobile');
  assert.match(cap, /projectionJitter: false/, 'Projection jitter must default to OFF');
  assert.match(cap, /casSharpen: false/, 'CAS sharpening must default to OFF');
  assert.match(aq, /_dScale = 1\.0;\s*\n\s*AQ\.pendD = 0;/, 'AQ must never dynamically mutate DPR mid-session');
  assert.doesNotMatch(pip, /class DepthCopyPass/, 'redundant DepthCopyPass must stay removed (Three r180 resolves depth natively)');
  assert.match(pip, /FUSED LUMA-EDGE AA \(FXAA-LITE\)/, 'GRADE must include fused luma-edge AA');
  assert.match(pip, /subpixRaw/, 'GRADE must include FXAA 3.11 sub-pixel aliasing low-pass blend for overview stability');
  assert.doesNotMatch(pip, /casK\s*=/, 'GRADE must not stack redundant CAS sharpening (especially broken when uFxaaOn=0 under TAA)');
  assert.doesNotMatch(pip, /clarK\s*=/, 'GRADE must not run 4-tap unsharp clarity halos across the viewport');
  assert.doesNotMatch(pip, /_gH\(floor\(gl_FragCoord\.xy\)\)/, 'GRADE must not apply static screen-locked grit film grain');
  assert.match(pip, /uK:\s*\{\s*value:\s*0\.0\s*\}/, 'TAAPass.out must default to uK=0.0 (no redundant output sharpening)');
  assert.match(pip, /float aHi = max\(aLo,/, 'TAAPass must guarantee clamp(min <= max) even when uA > aMax during orbit/proj/LOD');
  assert.match(pip, /bool isSkyDepth =/, 'TAAPass must guard Reverse-Z sky depth w≈0 before reprojection');
  const ob = read('src/world/buildings/osm-buildings.js');
  assert.doesNotMatch(ob, /wR \* 0\.82 \+ 12/, 'OVERVIEW_SKYLINE flat roofs must match concrete/membrane palette, never wall color');
  assert.match(ob, /rectTier >= 0\.94 && tierRing\.length <= 5/, 'OVERVIEW_SKYLINE must not bloat non-rectangular roofs into wide OBBs');
  const ren = read('src/engine/renderer.js');
  assert.doesNotMatch(ren, /SHADOW_NO_TAA/, 'shadow filtering quality must stay 100% decoupled from TAA state');
  assert.match(ren, /litSoft = 0\.25/, 'getShadowPCSS must run deterministic 4-tap rotated bilinear soft PCF at overview/mid zoom');
  assert.match(fl, /_lodBoostFrames/, 'frame-loop must soften/invalidate TAA history across OVERVIEW_SKYLINE <-> REAL_BLDG LOD switches');
  const tw = read('src/world/vegetation/trees-wind-bakes.js');
  assert.match(tw, /const leafAtlas = \(\(\) =>/, 'trees-wind-bakes.js must preserve real botanical leafAtlas canopies');
  assert.match(tw, /CELL = Math\.min\(128,/, 'trees-wind-bakes.js leafAtlas must cap cell size <= 128px (avoid over-detailed micro noise & VRAM bloat)');
  assert.doesNotMatch(tw, /cross\(ax, off\)|float rustle =/, 'trees-wind-bakes.js must not run expensive individual per-leaf spin/rustle physics');
  assert.doesNotMatch(tw, /float _flAmp =/, 'trees-wind-bakes.js must not run per-fragment leaf-flip vnoise shimmer');
  const tvBlk = tw.slice(tw.indexOf('const TREE_V ='), tw.indexOf('function treeMat('));
  assert.doesNotMatch(tvBlk, /\bwindAt\(|\bgustAt\(/, 'TREE_V must stay ultra-lean (zero per-vertex windAt/gustAt texture & storm loops)');
  assert.match(fl, /U\.uShadowNrmBias\.value = Math\.min\(1\.65,/, 'shadow normal bias must scale cleanly for zoom-out overview');
  assert.match(fl, /stillF/, 'opt-in TAA jitter must decay cleanly to 0 when camera is stationary');
  assert.match(fl, /rafNow/, 'frame-loop must use vsync-aligned rAF timestamp for smooth camera dt');
});

test('unified celestial, nighttime PJU optics, wet-road AA, and contextual vehicle/rail lighting invariants', () => {
  const sky = read('src/atmosphere/sky-weather.js');
  const orr = read('src/atmosphere/celestial-orrery.js');
  const eng = read('src/engine/renderer.js');
  const veg = read('src/world/vegetation/trees-wind-bakes.js');
  const gnd = read('src/world/ground.js');
  const trf = read('src/sim/traffic.js');
  const trn = read('src/sim/trains-peds-life.js');

  assert.match(sky, /float ovSky = clamp\(uOvercast, 0\.0, 1\.0\);/, 'sky overcast must not be locked to slow-drying ground uWet');
  assert.match(sky, /const warmAM = \(1 - THREE\.MathUtils\.smoothstep\(sinE, 0\.02, 0\.56\)\) \* \(1 - isPM\);/, 'warmAM must cover 07:00-08:30 golden morning sunlight instead of cutting off at 08:00');
  assert.match(sky, /const warmGrade = Math\.min\(1, warmPM \+ warmAM \* 0\.78\)/, 'GRADE.uWarm / warmGrade must include morning golden-hour warmth alongside afternoon');
  assert.match(sky, /const fillSrc = useMoon \? moonLightDir : sunLightDir;/, 'fillL must switch atomically at km>=0.5 without zenith flip');
  assert.match(sky, /if \(uForPMREM < 0\.5\) c \+= uCityC \* uNightS \* 0\.38/, 'PMREM must not double-stack city horizon glow');
  assert.match(orr, /wxVis = 1\.0 - Math\.min\(1\.0, Math\.max\(0\.0, rain\)\) \* 0\.92/, 'ortho orrery sun/moon must dim under rain/overcast');
  assert.match(eng, /float shBilin\(/, 'DYN shadow map must use 2x2 bilinear PCF instead of nearest texel snap');
  assert.match(eng, /sunTransAt\(/, 'cloud transmittance must be unified between ground, buildings, and landmarks');
  assert.match(eng, /_uLit = smoothstep\(0\.02, 0\.20, _dL\) \* _stylSh \* _sunTrans;/, 'ambient specular bounce must be shadow-gated');
  assert.match(veg, /_lensMask = step\(1\.08, vLampX\) \* \(1\.0 - smoothstep\(-0\.75, -0\.35, vLampNy\)\)/, 'PJU emissive must be restricted to downward diffuser lens with valid lo<hi smoothstep');
  assert.doesNotMatch(veg, /CylinderGeometry\(0\.20, 3\.35, 7\.72, 12/, '12-sided fake solid PJU cones must be replaced with optical luminaire halos');
  assert.match(veg, /makeR8Tex\(lampBytes, W, H, true\)/, 'uLampTex must enable mipmaps on mobileLite too');
  assert.match(veg, /ma\._uploaded = false;\s*\n\s*ma\.needsUpdate = true;/, 'cullMesh must reset _uploaded=false whenever mutating instanceMatrix so isFinal never drops pending GPU uploads');
  assert.match(gnd, /abs\(fract\(al \/ 9\.0\) - 0\.5\)/, 'road markings must use symmetric fract() AA');
  assert.match(gnd, /_openAirG = smoothstep\(-1\.4, -0\.4, vWPos\.y\)/, 'underpasses must mask rain wetness and puddles');
  assert.doesNotMatch(gnd, /_nCell = floor\(vWPos\.xz \/ 14\.0\)/, 'fake 14m cyberpunk neon road grid must stay removed');
  assert.match(trf, /attribute float aVehId;/, 'vehMat must use stable deterministic aVehId instead of shifting gl_InstanceID');
  assert.match(trf, /aBrake\.array\[idx\] = -1\.0;/, 'parked vehicles must set ignition-off sentinel aBrake=-1.0');
  assert.match(trf, /me\._leadGap = gap;/, 'traffic IDM must record leader gap for headlight clipping & high-beam control');
  assert.match(trf, /v\._turnSig = 2\.0;/, 'traffic must support 4-way hazard blinkers');
  assert.match(trf, /v\._turnSig = v\.laneSlide > 0 \? 1 : -1;/, 'lane-change blinker sign must match LHT lateral decay direction');
  assert.match(trf, /meshKey === 'truckFire' \? 1\.5/, 'Damkar truckFire must emit emergency strobe wash');
  assert.match(trf, /meshKey === 'busSingle'/, 'busSingle must use 11.4m bus headlight/taillight offsets');
  assert.match(trf, /float _dayBrk = smoothstep\(0\.28, 0\.85, _brk\)/, 'daytime clear traffic must adapt taillights strictly to time-of-day (no red daytime running glow)');
  assert.match(trf, /float gVis = lampEnv;/, 'tailBeams ground red puddles must stay off in bright clear daylight and activate in dusk/night/storm');
  assert.match(sky, /U\.uStormDark\.value \+=/, 'sky-weather must smoothly transition uStormDark during storms');
  assert.match(eng, /stormWin = smoothstep\(/, 'evalInteriorV2 must cascade building windows ON smoothly during storm darkening');
  assert.match(trn, /trainBeamMesh\.layers\.set\(1\);/, 'trainBeamMesh must render in additive FX layer 1');
});

test('all transparent non-alphaTest materials in src/world/landmarks explicitly disable depthWrite', () => {
  const dir = 'src/world/landmarks';
  const bad = [];
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.js')) continue;
    const lines = read(path.join(dir, f)).split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('transparent: true')) {
        const block = lines.slice(i, i + 3).join(' ');
        if (!block.includes('depthWrite') && !block.includes('alphaTest')) {
          bad.push(`${f}:${i + 1}`);
        }
      }
    }
  }
  assert.deepEqual(bad, [], `transparent:true materials without depthWrite:false -> ${bad.join(', ')}`);
});

test('Unified Celestial, Architectural Lighting, PCSS, Volumetric Shadow Alignment & Zero Reversed GLSL smoothstep UB', () => {
  /* 1) Repo-wide scan: ZERO numeric reversed-edge GLSL smoothstep(a >= b, x) undefined behavior across ALL src/ */
  const reversed = [];
  const pat = /smoothstep\(\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*,/g;
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(fp);
      else if (ent.name.endsWith('.js')) {
        const lines = fs.readFileSync(fp, 'utf8').split('\n');
        for (let i = 0; i < lines.length; i++) {
          pat.lastIndex = 0;
          let m;
          while ((m = pat.exec(lines[i])) !== null) {
            if (parseFloat(m[1]) >= parseFloat(m[2])) {
              reversed.push(`${fp}:${i + 1} (${m[0]})`);
            }
          }
        }
      }
    }
  };
  walk('src');
  assert.deepEqual(reversed, [], `Reversed-edge GLSL smoothstep(a>=b) UB detected: ${reversed.slice(0, 8).join(', ')}`);

  /* 2) True celestial synchronization & smooth 0.085 solar elevation floor */
  const sky = read('src/atmosphere/sky-weather.js');
  assert.doesNotMatch(sky, /Math\.max\(0\.16, sunDir\.y\)/, 'sky-weather must replace hard 0.16 solar elevation clamp with smooth 0.085 floor');
  assert.match(sky, /_smoothEl\(sunDir\.y, 0\.085\)/, 'sunLightDir must use smooth C1 0.085 (~4.9 deg) low-elevation floor');
  assert.match(sky, /const dayVec = _sV\[5\]\.copy\(sunLightDir\);/, 'cloud shadow U.uClSun must stay synced 1:1 with sunLightDir');

  /* 3) Contact-hardening PCSS + analytic receiver-plane bias + matched 4-tap bilinear cityVis + zero twilight _stylSh leak */
  const ren = read('src/engine/renderer.js');
  assert.match(ren, /vec2 receiverPlaneDepthBias\(vec3 sc\)/, 'renderer.js must compute analytic receiver-plane depth bias');
  assert.match(ren, /if \( !_shActive \) _shC0 = 0\.0;/, 'inactive/zero-flux twilight directLight must not leak _stylSh=1.0');
  assert.match(ren, /shBilin\(uCityShTex, clamp\(sc\.xy \+ dB/, 'cityVis must use matched 4-tap rotated bilinear tent for seamless Cascade 0<->1 blend');

  /* 4) Material-aware architectural highlights, directional raking light & shadow-gated daytime interiors */
  /* Shared by the near shell and the overview proxy through building-albedo.js (material-preserving LOD). */
  const bm = read('src/world/buildings/building-mat.js') + read('src/world/buildings/building-albedo.js');
  assert.match(bm, /isZincR > 0\.5 \? 0\.28 : isRoof > 1\.5/, 'zinc roof indirect specular must precede isRoof>1.5 (zero dead branch)');
  assert.match(bm, /isZincR > 0\.5 \? 0\.38 : isRoof > 1\.5/, 'zinc roof direct specular must precede isRoof>1.5 (zero dead branch)');
  assert.match(bm, /float _matSmooth = clamp\(1\.0 - roughnessFactor/, 'architectural sheen/rim must be material-roughness aware');
  assert.match(bm, /float _rakingK = _litB \* bldRakingK\(isRoof, winMask, _sunSide, _lowSunB\)/, 'sunlit vertical facades must receive shadow-gated golden-hour raking light');
  assert.match(bm, /float _dayShGate = mix\(0\.42, 1\.0, clamp\(_stylSh \* _sunTrans/, 'daytime interior emissive must be shadow-gated');

  /* 5) Surface-to-volumetric shadow alignment, bilinear cityVis, Nearest-Center JBU, zero screen-space fan/blur, zero camera-stirred density & tightened temporal clamp */
  const pip = read('src/post/pipeline.js');
  const loop = read('src/loop/frame-loop.js');
  assert.match(pip, /float shBilinV\(/, 'VolumetricPass CITY_GLSL must use bilinear PCF matching surface shadows');
  assert.match(pip, /cityVis\(sp \+ sDir \* uCityTexW \* 0\.14\)/, 'volumetric farVis offset must match surface 0.14*uCityTexW 1:1');
  assert.match(pip, /vec4 ext = \(mx - mn\) \* 0\.08;/, 'volumetric temporal reprojection must use tight 0.08 variance clamp');
  assert.match(pip, /Math\.abs\(sunXNow - lcV\[5\]\)/, 'volumetric update gate must track full 3D sun azimuth+elevation');
  assert.doesNotMatch(pip, /this\.qFan\s*=|this\.qBlur\s*=/, 'VolumetricPass must not allocate or render retired screen-space qFan or qBlur passes');
  assert.doesNotMatch(pip, /float\s+flSub\b|float\s+dryBeamK\b/, 'VolumetricPass compMat must not subtract flSub or apply destructive dryBeamK damping');
  assert.doesNotMatch(pip, /uStir\.z\s*\*/, 'VolumetricPass rayMat density must be decoupled from camera velocity (no uStir turbulence)');
  assert.match(pip, /vec2 fTex = vUv \/ uTexel - 0\.5;/, 'VolumetricPass compMat must use Nearest-Center 4-tap Joint Bilateral Upsample');
  assert.doesNotMatch(loop, /RU\.uRayLen\.value\s*=\s*THREE\.MathUtils\.clamp\(viewH/, 'volumetric raymarch length must be world-altitude driven, not zoom-coupled');

  /* 6) World-space Scheimpflug Optical DoF & Multiresolution Blur Pyramid */
  assert.match(pip, /float signedCocAt\(vec2 uv, float z\)/, 'BokehPass must compute world-space signed CoC from depth');
  assert.match(pip, /if \(absCoc < 0\.012 && nearCoc < 0\.012\)/, 'BokehPass disc gather must bypass in-focus sharp regions');
  assert.match(pip, /this\.rtQtr/, 'BokehPass must use filtered multiresolution half/quarter pyramid to prevent frosted-glass grain');
  assert.doesNotMatch(pip, /float tsTilt = smoothstep\(uBand, uBand \+ 0\.34, abs\(vUv\.y - uFocus\)\)/, 'GRADE must not use screen-space Y-only blur');
  assert.match(loop, /GRADE\.uniforms\.uFocusPos\.value\.copy\(focus\.worldCur\)/, 'frame-loop must drive world-space 3D focus position');
  assert.match(pip, /uniform vec4 uAirKeep\[4\];/, 'BokehPass & GRADE must declare uAirKeep 3D aircraft sharp-mask spheres');
  assert.match(pip, /float airKeepAt\(vec3 wp\)/, 'BokehPass signedCocAt must exempt airborne aircraft from foreground DoF blur');
  assert.match(loop, /const airKeepArr = GRADE\.uniforms\.uAirKeep\?\.value;/, 'frame-loop must track live AIR_JETS/AIR_HELIS into uAirKeep');

  /* 7) Directional-light & shadow visibility debug views */
  const dbg = read('src/ui/arch-debug-tools.js');
  assert.match(dbg, /m === 'dirlight'/, 'arch-debug-tools must provide dirlight directional illumination debug view');
  assert.match(dbg, /m === 'shadow'/, 'arch-debug-tools must provide shadow visibility buffer debug view');
});
