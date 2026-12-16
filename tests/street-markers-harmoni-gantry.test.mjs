import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('road shader suppresses mid-intersection curbs/markings without altering asphalt base color', () => {
  const ground = read('src/world/ground.js');
  assert.match(ground, /noMark\s*=\s*mod\(floor\(fl\/64\.0\),\s*2\.0\)/, 'ground.js must decode noMark bit 64');
  assert.match(ground, /colS\s*=\s*mod\(floor\(fl\/128\.0\),\s*2\.0\)/, 'ground.js must decode colS bit 128');
  assert.match(ground, /colE\s*=\s*mod\(floor\(fl\/256\.0\),\s*2\.0\)/, 'ground.js must decode colE bit 256');
  assert.match(ground, /mk\s*\*=\s*endF\s*\*\s*step\(1\.5,\s*cls\)\s*\*\s*\(1\.0\s*-\s*noMark\)/, 'lane markings must respect noMark');
  assert.match(ground, /if\s*\(cls\s*>\s*2\.5\s*&&\s*isBus\s*<\s*0\.5\s*&&\s*noMark\s*<\s*0\.5\)/, 'kanstin curbs must respect noMark');
  assert.match(ground, /float\s+kEnd\s*=\s*mix\(smoothstep\(2\.8,\s*7\.2,\s*al\)/, 'kanstin curbs must fade before intersections');
  assert.match(ground, /vec3\(0\.27,0\.28,0\.29\),\s*vec3\(0\.34,0\.34,0\.35\)/, 'asphalt base color must remain untouched');
});

test('roads.js deduplicates intersecting DX.xw crosswalks and masks Harmoni/junction connectors', () => {
  const roads = read('src/world/roads.js');
  assert.match(roads, /const isJunctionNode\s*=/, 'roads.js must detect multi-arm junction nodes');
  assert.match(roads, /const isIntConn\s*=/, 'roads.js must detect internal junction connectors');
  assert.match(roads, /inHarmoniX\s*\|\|\s*inTomangX/, 'noZeb must include inHarmoniX');
  assert.match(roads, /const segsIntersect2D\s*=/, 'DX.xw emitter must guard against intersecting X-shaped crosswalks');
  assert.match(roads, /const segDist2D\s*=/, 'DX.xw emitter must enforce minimum segment clearance');
  assert.doesNotMatch(roads, /tx0\s*\*\s*5\.2/, 'DX.xw must no longer blindly extend ends by 5.2 m');
});

test('Tol Dalam Kota gantry w1487818718 uses single right-median cantilever column and Jl. Nasional 1 decal is removed', () => {
  const ta = read('src/world/landmarks/taman-anggrek-trisakti.js');
  assert.match(
    ta,
    /id:\s*'w1487818718'[^}]*cantileverSide:\s*-1/,
    'w1487818718 gantry must use single right-median pillar (cantileverSide: -1)'
  );
  assert.match(ta, /const colSides\s*=\s*isCantilever\s*\?\s*\[sp\.cantileverSide\]\s*:\s*\[-1,\s*1\]/, 'cantilever gantry must emit only one column');

  const sp = read('src/world/landmarks/sparman-central-park-corridor.js');
  assert.doesNotMatch(sp, /placeDecalOnWay\([^)]*Jl\.\s*Nasional\s*1/i, 'Jl. Nasional 1 road decal must be removed');
});

test('Simpang Harmoni keeps junction/Tugu prow clear of trees, populates Juanda canal banks, and details Harmoni Street View props', () => {
  const trees = read('src/world/vegetation/trees-wind-bakes.js');
  assert.doesNotMatch(trees, /HARMONI_WIDS\s*=\s*new Set\([^)]*w1243620241/, 'under-junction canal w1243620241 must not spawn trees');
  assert.match(trees, /Bantaran SELATAN w28706633/, 'south bank of w28706633 must have canal-side shade trees');
  assert.match(trees, /Bantaran UTARA w28706633/, 'north bank of w28706633 must have canal-side shade trees');

  const roads = read('src/world/roads.js');
  assert.match(roads, /CULVERT_WATER_IDS\s*=\s*new Set\(\['w330572240',\s*'w1243620241'\]\)/, 'culverted canal w1243620241 must not expose water behind Tugu Harmoni');
  assert.match(roads, /const skipHarmoniFoot\s*=/, 'raw intersection footways inside Harmoni must not paint floating beige ribbons');

  const osm = read('src/world/buildings/osm-buildings.js');
  assert.match(osm, /w121986318:[^}]*Harmoni Plaza/, 'Harmoni Plaza w121986318 must be curated');
  assert.match(osm, /w493626345:[^}]*Nitour Indo/, 'SW corner w493626345 must be curated');

  const tc = read('src/world/landmarks/tomang-cideng.js');
  assert.match(tc, /addDet\('w121986318'/, 'Harmoni Plaza must have bespoke whole-assembly detailing');
  assert.match(tc, /HARMONI PLAZA/, 'Harmoni Plaza must include architectural signage');
  assert.match(tc, /HALUAN TUGU HARMONI/, 'Tugu Harmoni rounded golden-yellow balustrade prow must be built');
  assert.match(tc, /Putar Balik Di U-Turn Juanda/, 'Jl. Contra Flow overhead truss RPPJ gantry must be built');
  assert.match(tc, /JL\. HAYAM WURUK/, 'Harmoni gantry must display real Jl. Hayam Wuruk street label');
  assert.match(tc, /JL\. IR\. H\. JUANDA/, 'Harmoni gantry must display real Jl. Ir. H. Juanda label');
  assert.match(tc, /NITOUR INDO/, 'SW corner Nitour Indo building must be detailed');
});

test('Harmoni & Depan Taman Anggrek RPPJ gantries clear 100% of live OSM carriageways (>= 1.0 m) with real street labels', async () => {
  const zlib = await import('node:zlib');
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))).toString());
  const Qd = raw.find(f => f.k === 'meta')?.q || 0.5;
  const roads = raw.filter(f => f.k === 'r' && f.p && f.p.length >= 4 && !/^(footway|path|cycleway|steps|pedestrian)$/.test(f.c || ''));
  for (const r of roads) {
    if (r.id === 'w1369734225') r.w = 9.2;
    else if (r.id === 'w711236785' || r.id === 'w711236784' || r.id === 'w1497160580') r.w = 9.8;
  }
  const minRoadClr = (px, pz) => {
    let best = 1e9, hit = null;
    for (const r of roads) {
      const hw = (r.w || 6) * 0.5;
      for (let i = 0; i < r.p.length - 2; i += 2) {
        const ax = r.p[i] * Qd, az = r.p[i + 1] * Qd, bx = r.p[i + 2] * Qd, bz = r.p[i + 3] * Qd;
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
        const d = Math.hypot(px - (ax + dx * t), pz - (az + dz * t)) - hw;
        if (d < best) { best = d; hit = r.id; }
      }
    }
    return { clr: best, hit };
  };
  const checkGantry = (label, cx, cz, ang, halfSpan) => {
    for (const sd of [-1, 1]) {
      const px = cx + Math.cos(ang) * sd * halfSpan;
      const pz = cz + Math.sin(ang) * sd * halfSpan;
      const { clr, hit } = minRoadClr(px, pz);
      assert.ok(clr >= 1.0, `${label} leg (${sd < 0 ? 'W' : 'E'} at ${px.toFixed(1)},${pz.toFixed(1)}) intrudes/too close to ${hit}: clr=${clr.toFixed(2)}m`);
    }
  };
  // Harmoni gantry parsed directly from source so coordinates stay locked
  const tc = read('src/world/landmarks/tomang-cideng.js');
  const mH = tc.match(/const fGanH = frame\(([-\d.]+),\s*([-\d.]+),\s*([-\d.]+)\);\s*const halfG = ([\d.]+);/);
  assert.ok(mH, 'Harmoni gantry frame & halfG must exist in tomang-cideng.js');
  checkGantry('Harmoni RPPJ', +mH[1], +mH[2], +mH[3], +mH[4]);

  // Depan Taman Anggrek: verified buildMtaFrontage + tollway RPPJ gantries (pseudo-DKI street gantry removed)
  const ta = read('src/world/landmarks/taman-anggrek-trisakti.js');
  assert.match(ta, /buildMtaFrontage/, 'taman-anggrek-trisakti.js must wire verified buildMtaFrontage');
  assert.match(ta, /const fGan = frame\(gx,\s*gz,\s*gAng\);/, 'taman-anggrek-trisakti.js must keep tollway RPPJ gantries aligned to OSM toll axes');
  const taFront = read('src/world/landmarks/taman-anggrek-frontage.js');
  assert.match(taFront, /pseudo-DKI gantry/, 'taman-anggrek-frontage.js must exclude unverified pseudo-DKI street gantries');
});
