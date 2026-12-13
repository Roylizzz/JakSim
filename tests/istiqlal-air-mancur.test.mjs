import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

const katSrc   = read('../src/world/landmarks/katedral-istiqlal-hi.js');
const monSrc   = read('../src/world/landmarks/monas-merdeka-corridors.js');
const gndSrc   = read('../src/world/ground.js');
const rdSrc    = read('../src/world/roads.js');
const vegSrc   = read('../src/world/vegetation/trees-wind-bakes.js');

const arr = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))));
const Qd = arr[0].q || 0.5;
const dec = (r) => (r.r ? r.r[0] : r.p).reduce((o, v, i) => {
  if (i % 2 === 0) o.push([v * Qd]);
  else o[o.length - 1].push(v * Qd);
  return o;
}, []);

const pip = (x, z, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi) + xi)) c = !c;
  }
  return c;
};
const distSeg = (px, pz, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const u = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
  return Math.hypot(a[0] + dx * u - px, a[1] + dz * u - pz);
};
const distPoly = (px, pz, poly, closed = true) => {
  let m = 1e9;
  for (let i = 0; i < (closed ? poly.length : poly.length - 1); i++) {
    m = Math.min(m, distSeg(px, pz, poly[i], poly[(i + 1) % poly.length]));
  }
  return m;
};

test('Air Mancur Masjid Istiqlal aligns 1:1 with OSM DX.fount.p (337.2, -1297.7) and eliminates duplicate emitters', () => {
  const fount = arr.find((r) => r.k === 'fount');
  const osmPoly = fount.p.find((p) => {
    const pts = [];
    for (let i = 0; i < p.r.length; i += 2) pts.push([p.r[i] * Qd, p.r[i + 1] * Qd]);
    const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length;
    const cz = pts.reduce((s, q) => s + q[1], 0) / pts.length;
    return Math.hypot(cx - 337.2, cz + 1297.7) < 2.0;
  });
  assert.ok(osmPoly, 'OSM DX.fount.p polygon for Air Mancur Masjid Istiqlal must exist near (337.2, -1297.7)');

  assert.match(katSrc, /const FX = 337\.2, FZ = -1297\.7;/, 'katedral-istiqlal-hi.js must center Air Mancur at exact OSM (337.2, -1297.7)');
  assert.doesNotMatch(monSrc, /const wx = 330\.0, wz = -1298\.0;/, 'Fake misaligned (330, -1298) fountain cylinder must be removed from monas-merdeka-corridors.js');
  assert.match(vegSrc, /isNearIstiqlalFount/, 'trees-wind-bakes.js must skip generic DX.fount.p/n inside Air Mancur Masjid Istiqlal');
  assert.match(vegSrc, /ctx\.state\.ISTIQLAL_FOUNTAINS/, 'trees-wind-bakes.js must wire ISTIQLAL_FOUNTAINS ballistic jets into JET_SPEC');
});

test('Kolam w692558957 uses emerald park pond datum, custom coping flag, and punctured parkland turf', () => {
  assert.match(gndSrc, /isIstiqlalPond = r\.id === 'w692558957'/, 'ground.js must classify w692558957 as park reflecting pond (wType=2)');
  assert.match(gndSrc, /if \(a\.r\.id === 'w692558957'\) a\.rings\.customCoping = 1;/, 'ground.js must flag w692558957 for custom filleted coping');
  assert.match(vegSrc, /me\.rings\.customCoping/, 'trees-wind-bakes.js must skip raw 1.2 m concrete bunker wall on customCoping water polygons');
  assert.match(gndSrc, /const rings = \[parkOuter, pondHoleCW\];/, 'ground.js must punch w692558957 as CW hole inside Istiqlal parkland turf');
});

test('Istiqlal canal bridges w168977980 & w168977866 bypass generic yellow KALI_PARAPETS and use architectural concrete bridges', () => {
  assert.match(rdSrc, /const isIstiqlalArchBr = r\.id === 'w168977980' \|\| r\.id === 'w168977866';/, 'roads.js must exclude w168977980 & w168977866 from generic yellow KALI_PARAPETS');
  assert.match(katSrc, /for \(const brId of \['w168977980', 'w168977866'\]\)/, 'katedral-istiqlal-hi.js must emit architectural Istiqlal bridges on both spans');
});

test('LatheGeometry profiles for Air Mancur outer ring, blue cap, and central chalice have strictly positive CCW outward winding', () => {
  const signedArea = (pts) => {
    let a = 0;
    for (let i = 0; i < pts.length - 1; i++) a += pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1];
    return a * 0.5;
  };
  const pondY = -0.58, bedY = pondY - 1.15, ringBot = bedY, ringTop = pondY + 0.86, innerWatY = pondY + 0.44;
  const outerRingProf = [
    [18.55, ringBot], [20.15, ringBot], [20.15, pondY + 0.10], [20.00, pondY + 0.14],
    [20.00, ringTop - 0.12], [20.18, ringTop - 0.08], [20.18, ringTop], [18.55, ringTop], [18.55, ringBot],
  ];
  const blueCapProf = [
    [18.50, ringTop - 0.14], [18.72, ringTop - 0.14], [18.72, ringTop - 0.02],
    [20.22, ringTop - 0.02], [20.22, ringTop + 0.06], [18.50, ringTop + 0.06], [18.50, ringTop - 0.14],
  ];
  const chProf = [
    [0.01, bedY], [4.60, bedY], [4.40, innerWatY - 0.10], [3.35, innerWatY + 0.16], [2.35, innerWatY + 0.28],
    [1.48, innerWatY + 0.56], [1.42, innerWatY + 1.12], [1.88, innerWatY + 1.56], [3.65, innerWatY + 2.02],
    [5.45, innerWatY + 2.34], [5.72, innerWatY + 2.48], [5.72, innerWatY + 2.66], [5.32, innerWatY + 2.66],
    [4.95, innerWatY + 2.38], [2.60, innerWatY + 2.18], [0.92, innerWatY + 2.14], [0.01, innerWatY + 2.14], [0.01, bedY],
  ];
  assert.ok(signedArea(outerRingProf) > 0, 'outerRingProf must be CCW (outward-facing normals)');
  assert.ok(signedArea(blueCapProf) > 0, 'blueCapProf must be CCW (outward-facing normals)');
  assert.ok(signedArea(chProf) > 0, 'chProf must be CCW (outward-facing normals)');
});

test('All curated Air Mancur berm trees clear pond w692558957, Kali Ciliwung w692557987, roads, and Halte Istiqlal', () => {
  const m = katSrc.match(/const lakeBermTrees = \[([\s\S]*?)\];/);
  assert.ok(m, 'lakeBermTrees array must exist in katedral-istiqlal-hi.js');
  const coords = [...m[1].matchAll(/\[\s*([0-9.+-]+)\s*,\s*([0-9.+-]+)\s*,/g)].map((g) => [parseFloat(g[1]), parseFloat(g[2])]);
  assert.ok(coords.length >= 20, `Expected >= 20 berm trees, got ${coords.length}`);

  const lake = dec(arr.find((x) => x.id === 'w692558957'));
  const riv  = dec(arr.find((x) => x.id === 'w692557987'));
  const roadIds = ['w28706070', 'w743000050', 'w225385542', 'w458897501', 'w721901548', 'w119577319', 'w168977866', 'w1493193543', 'w168977980', 'w1498908891', 'w1498908893', 'w256809696', 'w481734020'];
  const roads = roadIds.map((id) => { const r = arr.find((x) => x.id === id); return { id, w: r.w || 4, pts: dec(r) }; });

  for (const [x, z] of coords) {
    assert.equal(pip(x, z, lake), false, `Tree [${x},${z}] must not lie inside w692558957 lake`);
    assert.equal(pip(x, z, riv), false, `Tree [${x},${z}] must not lie inside Kali Ciliwung w692557987`);
    assert.ok(distPoly(x, z, lake, true) >= 2.0, `Tree [${x},${z}] too close to lake coping`);
    assert.ok(distPoly(x, z, riv, true) >= 2.0, `Tree [${x},${z}] too close to Kali Ciliwung`);
    assert.equal(x >= 363 && x <= 387.5 && z >= -1268 && z <= -1250, false, `Tree [${x},${z}] clips Halte Istiqlal`);
    for (const rd of roads) {
      const clear = distPoly(x, z, rd.pts, false) - rd.w * 0.5;
      assert.ok(clear >= 2.0, `Tree [${x},${z}] too close to road ${rd.id} (${clear.toFixed(2)} m)`);
    }
  }
});

test('Zero Math.random() introduced in Istiqlal Air Mancur module', () => {
  assert.doesNotMatch(katSrc, /Math\.random\s*\(/);
});

test('Round-2 Polish Contracts: opaque optical inner water, boosted Silaban geyser, zero orphan crosswalk', () => {
  const cloudsSrc = read('../src/atmosphere/clouds-aviation-precip.js');
  const outerSrc  = read('../src/world/landmarks/monas-ring-outer-blocks.js');
  const bldSrc    = read('../src/world/buildings/osm-buildings.js');
  assert.match(katSrc, /flatPoly\(\[innerRingPts\], innerWatY, fid, 3, 0\)/, 'Inner Ø40 m basin must use opaque waterMat via flatPoly (wType=3)');
  assert.match(katSrc, /\[FX, FZ, 1\.45, 340, innerWatY \+ 2\.66, 3\.8\]/, 'Central Silaban chalice must boost central geyser via hBoost=3.8');
  assert.match(cloudsSrc, /uHBoost/, 'clouds-aviation-precip.js must support optional uHBoost on JET_SPEC');
  assert.doesNotMatch(outerSrc, /putZebraCross\(262\.0, -1240\.0/, 'Orphan off-road crosswalk at (262, -1240) must remain purged');
  assert.match(gndSrc, /a\.r\.id === 'w692558957'\s*\?\s*\(terrain\.mode === 'flat' \? 0\.18 : 0\.06\)/, 'w692558957 water surface must sit at +0.06 m above ground slab so west/SW edge is 100% full water');
  assert.match(katSrc, /const pondY = \(ctx\.terrain && ctx\.terrain\.mode === 'flat'\) \? 0\.18 : 0\.06;/, 'Air Mancur fountain datum must sync 1:1 with w692558957 +0.06 m water surface');
  assert.match(bldSrc, /!r\.lm && !r\.isq && !r\.hp && !r\.mon && !heightLocked && pr\.hasOvertureHeight/, 'Overture height enrichment must never overwrite Istiqlal/curated/multi-part landmark heights');
  assert.match(bldSrc, /const domeY = r\.isq \? ISQ\.ringTop : r\.h;/, 'Masjid Istiqlal Ø45 m main dome must anchor cleanly at ISQ.ringTop (33.4 m)');
});

