import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as KD from '../src/world/landmarks/komdigi-site-plan.js';
import { effectiveCrownRadius, computeTreeInstanceScale, resolveTreeSpeciesIndex } from '../src/world/vegetation/tree-clearance.js';

const osm = JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))));
const q = osm[0].q || 0.5;
const byId = id => osm.find(f => f.id === id);
const pts = flat => { const out = []; for (let i = 0; i < flat.length; i += 2) out.push([flat[i] * q, flat[i + 1] * q]); return out; };
const src = fs.readFileSync(new URL('../src/world/landmarks/monas-merdeka-corridors.js', import.meta.url), 'utf8');
const block = src.slice(src.indexOf("addDet('w28717125'"), src.indexOf('/* Komdigi Rear Complex'));

const segDist = ([px, pz], [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  const t = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2)) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
};
const lineDist = (p, line) => { let d = Infinity; for (let i = 0; i < line.length - 1; i++) d = Math.min(d, segDist(p, line[i], line[i + 1])); return d; };
const DRIVES = [KD.DRIVE_LOOP, KD.DRIVE_IN_STUB, KD.DRIVE_OUT_STUB];
const driveDist = p => Math.min(...DRIVES.map(l => lineDist(p, l)));
const rectCorners = (x, z, lx, lz) => [[x - lx / 2, z - lz / 2], [x + lx / 2, z - lz / 2], [x + lx / 2, z + lz / 2], [x - lx / 2, z + lz / 2], [x, z]];

test('Komdigi plan: anchors match the OSM footprint, U-drive, stubs and Medan Merdeka Barat', () => {
  const ring = pts(byId('w28717125').r[0]);
  const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
  assert.equal(Math.max(...xs), KD.KOMDIGI_FACE_X);
  assert.equal(KD.faceX(-980.5), -564.5);
  assert.equal(KD.faceX(-911.5), -566.0);
  assert.equal(Math.min(...zs), KD.KOMDIGI_Z0);
  assert.equal(Math.max(...zs), KD.KOMDIGI_Z1);
  assert.deepEqual(pts(byId('w1040131008').p), KD.DRIVE_LOOP);
  assert.deepEqual(pts(byId('w1108804117').p), KD.DRIVE_IN_STUB);
  assert.deepEqual(pts(byId('w1108804116').p), KD.DRIVE_OUT_STUB);
  const road = byId('w764070766');
  assert.deepEqual(pts(road.p).slice(0, 3), KD.ROAD_POLY);
  assert.equal(road.w / 2, KD.ROAD_HW);
  assert.equal(byId('w1040131008').w / 2, KD.DRIVE_HW);
});

test('Komdigi plan: fence sits behind a lawn verge and the verge never runs onto the sidewalk', () => {
  let swBack = Infinity;
  for (let z = KD.KOMDIGI_Z0; z <= KD.GATE_IN.z0; z += 0.5) swBack = Math.min(swBack, KD.roadCenterX(z) - KD.ROAD_HW - KD.SIDEWALK_W);
  assert.ok(KD.SIDEWALK_BACK_X <= swBack + 1e-9 && swBack - KD.SIDEWALK_BACK_X < 0.1, `sidewalk back ${swBack} vs ${KD.SIDEWALK_BACK_X}`);
  assert.ok(KD.VERGE_X1 <= swBack, 'verge overlaps the sidewalk ribbon');
  assert.ok(KD.SIDEWALK_BACK_X - KD.FENCE_X >= 4.5, `verge only ${(KD.SIDEWALK_BACK_X - KD.FENCE_X).toFixed(2)} m`);
});

test('Komdigi plan: both stubs pass through a fence opening with clearance, piers stay off the drive', () => {
  for (const [stub, gate] of [[KD.DRIVE_IN_STUB, KD.GATE_IN], [KD.DRIVE_OUT_STUB, KD.GATE_OUT]]) {
    const [[ax, az], [bx, bz]] = stub;
    const zc = az + (bz - az) * ((KD.FENCE_X - ax) / (bx - ax));
    assert.ok(gate.z0 + 0.4 <= zc - KD.DRIVE_HW - 0.2 && gate.z1 - 0.4 >= zc + KD.DRIVE_HW + 0.2, `gate ${gate.z0}..${gate.z1} vs drive at ${zc.toFixed(2)}`);
    for (const gz of [gate.z0, gate.z1]) assert.ok(driveDist([KD.FENCE_X, gz]) >= KD.DRIVE_HW + 0.4, `pier at ${gz} on the drive`);
  }
});

test('Komdigi plan: no prop, column or trunk stands on the drive', () => {
  const need = KD.DRIVE_HW + 0.4;
  for (const g of KD.GUARD_POSTS) for (const c of rectCorners(g.x, g.z, g.lx + 0.9, g.lz + 0.9)) assert.ok(driveDist(c) >= need, `guard post at ${g.x},${g.z}`);
  const V = KD.VIDEOTRON;
  for (const c of rectCorners(V.x, V.z, 1.6, V.width + 0.6)) assert.ok(driveDist(c) >= need, 'videotron on the drive');
  const N = KD.NAME_WALL;
  for (const c of rectCorners(N.x, N.z, 0.72, N.len + 0.2)) assert.ok(driveDist(c) >= need, 'name wall on the drive');
  assert.ok(driveDist([KD.FLAGPOLE.x, KD.FLAGPOLE.z]) >= need + 1.9, 'flagpole base on the drive');
  for (const z of [KD.CANOPY.z0 + 1.0, KD.CANOPY.z1 - 1.0]) assert.ok(driveDist([KD.CANOPY.colX, z]) >= KD.DRIVE_EDGE + 0.3, 'canopy column in the drive');
  for (const [x, z] of KD.PARCEL_TREES) assert.ok(driveDist([x, z]) >= need, `trunk ${x},${z} on the drive`);
  for (const p of KD.PAVILION_RING) assert.ok(driveDist(p) >= KD.DRIVE_HW + KD.KERB_W + KD.PAVILION_OVERHANG + 0.3, `pavilion corner ${p} too close to the drive`);
  for (const c of KD.EXIT_CANOPY.cols) assert.ok(driveDist(c) >= KD.DRIVE_EDGE + 0.3, `exit canopy column ${c} in the drive`);
});

test('Komdigi plan: pavilion sits on the Google Open Buildings footprint, the generic gap-fill house is dropped, canopy spans the exit lane', () => {
  const gap = JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/data/overture-gapfill.json.gz', import.meta.url))));
  const gq = gap.meta?.q || 0.5;
  const gbFlat = gapRing('ov_276fd1e17e');
  assert.ok(gbFlat, 'ov_276fd1e17e missing from gap-fill runtime data or rejection ledger');
  assert.equal(gapRejection('ov_276fd1e17e')?.reason, 'bespoke_compound_context');
  const ring = []; for (let i = 0; i < gbFlat.length; i += 2) ring.push([gbFlat[i] * gq, gbFlat[i + 1] * gq]);
  assert.deepEqual(canonCyclicRing(KD.PAVILION_RING), canonCyclicRing(ring));
  const cx = ring.reduce((a, p) => a + p[0], 0) / ring.length, cz = ring.reduce((a, p) => a + p[1], 0) / ring.length;
  const loader = fs.readFileSync(new URL('../src/data/osm-loader.js', import.meta.url), 'utf8');
  const rects = [...loader.matchAll(/\[(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+),\s*(-?[\d.]+)\],\s*\/\/ Kemenkomdigi/g)].map(m => m.slice(1, 5).map(Number));
  assert.ok(rects.some(([x0, x1, z0, z1]) => cx >= x0 && cx <= x1 && cz >= z0 && cz <= z1), 'osm-loader must drop the generic gap-fill house under the pavilion');
  const E = KD.EXIT_CANOPY;
  for (let x = E.x0 + 0.5; x <= E.x1 - 0.5; x += 0.5) {
    const zLane = -967.5 + 0.5 * ((x + 553) / 11.5);
    assert.ok(E.z0 <= zLane - KD.DRIVE_HW && E.z1 >= zLane + KD.DRIVE_HW, `canopy misses the exit lane at x=${x}`);
  }
  assert.match(block, /KD\.PAVILION_RING/);
  assert.match(block, /KD\.EXIT_CANOPY/);
});

test('Komdigi plan: every surface top keeps a 3 cm gap from land-use, sidewalk and its neighbours', () => {
  const LAND_MAX = 0.15, SW = [0.222, 0.246], ROAD_SERVICE = 0.302;
  for (const [k, y] of Object.entries({ Y_LAWN: KD.Y_LAWN, Y_PATH: KD.Y_PATH, Y_APRON: KD.Y_APRON, Y_TABLE: KD.Y_TABLE, Y_KERB: KD.Y_KERB, Y_EDGE: KD.Y_EDGE })) {
    assert.ok(y >= LAND_MAX + 0.03, `${k}=${y} shares the land-use band`);
    assert.ok(y <= SW[0] - 0.03 || y >= SW[1] + 0.03, `${k}=${y} shares the sidewalk band`);
  }
  assert.ok(KD.Y_TABLE >= ROAD_SERVICE + 0.03, 'zebra table must clear the service road it sits on');
  assert.ok(KD.Y_PATH - KD.Y_LAWN >= 0.03 && KD.Y_EDGE - KD.Y_LAWN >= 0.03, 'path/edge must clear the lawn they overlap');
  /* apron and path stop at the kerb, so they never overlap the drive ribbon */
  for (const z of [KD.APRON.z0, KD.APRON.z1]) assert.ok(lineDist([KD.driveCenterX(z) - KD.DRIVE_EDGE, z], KD.DRIVE_LOOP) >= KD.DRIVE_HW + KD.KERB_W - 0.05);
  assert.ok(lineDist([KD.driveCenterX(KD.AXIS_Z) + KD.DRIVE_EDGE, KD.AXIS_Z], KD.DRIVE_LOOP) >= KD.DRIVE_HW + KD.KERB_W - 0.05);
  /* the old 28 x 62 m slab at 0.14 over the drive was the flicker source */
  assert.doesNotMatch(block, /eEast\.mx \+ 14\.0/);
  assert.doesNotMatch(block, /-0\.18, 28\.0, 0\.32, 62\.0/);
});

test('Komdigi plan: curated tree crowns clear the drive, the facade and the videotron at every age', () => {
  const V = KD.VIDEOTRON;
  for (const [x, z, sp, sc] of KD.PARCEL_TREES) {
    const si = resolveTreeSpeciesIndex(sp);
    const dDrive = driveDist([x, z]) - KD.DRIVE_HW;
    const dFace = x - KD.faceX(z);
    const dx = Math.max(0, Math.abs(x - V.x) - V.depth / 2), dz = Math.max(0, Math.abs(z - V.z) - V.width / 2);
    const dScreen = Math.hypot(dx, dz);
    for (const inMonas of [false, true]) for (let a = 0; a <= 1.0001; a += 0.05) {
      const reach = effectiveCrownRadius(si, computeTreeInstanceScale(0, a, sc, inMonas));
      assert.ok(reach <= dDrive, `${sp} ${x},${z} age ${a.toFixed(2)}: crown ${reach.toFixed(2)} over drive (${dDrive.toFixed(2)})`);
      assert.ok(reach + 0.42 <= dFace && dFace >= 1.3, `${sp} ${x},${z} crown into facade`);
      assert.ok(reach <= dScreen, `${sp} ${x},${z} crown into videotron`);
      const P = KD.PAVILION_RING, px0 = Math.min(...P.map(p => p[0])) - KD.PAVILION_OVERHANG, px1 = Math.max(...P.map(p => p[0])) + KD.PAVILION_OVERHANG;
      const pz0 = Math.min(...P.map(p => p[1])) - KD.PAVILION_OVERHANG, pz1 = Math.max(...P.map(p => p[1])) + KD.PAVILION_OVERHANG;
      const dPav = Math.hypot(Math.max(0, px0 - x, x - px1), Math.max(0, pz0 - z, z - pz1));
      assert.ok(reach + 0.42 <= dPav, `${sp} ${x},${z} crown into the pavilion`);
    }
  }
});

test('Komdigi plan: no-tree rects leave a hole at every curated trunk and cover the rest of the site', () => {
  const rects = KD.rectsWithHoles(KD.SITE_RECT, KD.PARCEL_TREES.map(t => [t[0], t[1]]));
  const inAny = (x, z) => rects.some(([x0, x1, z0, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
  for (const [x, z] of KD.PARCEL_TREES) assert.ok(!inAny(x, z), `curated trunk ${x},${z} would be culled`);
  const [x0, x1, z0, z1] = KD.SITE_RECT;
  let holes = 0;
  for (let x = x0 + 0.05; x < x1; x += 0.5) for (let z = z0 + 0.05; z < z1; z += 0.5) {
    const nearTree = KD.PARCEL_TREES.some(([tx, tz]) => Math.max(Math.abs(x - tx), Math.abs(z - tz)) <= 2.5);
    if (!nearTree) assert.ok(inAny(x, z), `site point ${x.toFixed(2)},${z.toFixed(2)} left open to random trees`);
    else if (!inAny(x, z)) holes++;
  }
  assert.ok(holes > 0);
  assert.match(block, /EXTRA_TREES\.push\(\[tx, tz, sp, sc, 1\.1, 2\]\)/, 'curated trees must use protMode 2 (survives the cull)');
});

const gap = JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/data/overture-gapfill.json.gz', import.meta.url))));
const gapAudit = JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/data/overture-gapfill-rejections.json.gz', import.meta.url))));
const gapRejection = id => gapAudit.rejections.find(r => r.id === id);
const gapRing = id => {
  const live = gap.buildings.find(b => b.id === id);
  if (live) return live.r?.[0];
  return gapRejection(id)?.evidence?.rings?.[0]?.[0] || null;
};
const loaderSrc = fs.readFileSync(new URL('../src/data/osm-loader.js', import.meta.url), 'utf8');
const inRing = (x, z, R) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [xi, zi] = R[i], [xj, zj] = R[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const ringDist = (x, z, R) => { let d = Infinity; for (let i = 0; i < R.length; i++) d = Math.min(d, segDist([x, z], R[i], R[(i + 1) % R.length])); return d; };
const canonCyclicRing = R => {
  let best = 0;
  for (let i = 1; i < R.length; i++) if (R[i][0] < R[best][0] || (R[i][0] === R[best][0] && R[i][1] < R[best][1])) best = i;
  return R.slice(best).concat(R.slice(0, best));
};

test('Komdigi logo: official 2024 PNG on disk and resolved for every Komdigi / Kominfo name', async () => {
  const { resolveRealWorldCivic, BRAND_ATLAS_LOGO_MAP } = await import('../src/world/arch/realworld-registry.js');
  const png = fs.readFileSync(new URL('../public/logos/komdigi.png', import.meta.url));
  assert.ok(png.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])));
  assert.equal(png.readUInt32BE(16), 947);
  assert.equal(png.readUInt32BE(20), 815);
  for (const n of ['Kementerian Komunikasi dan Digital RI (Kemenkomdigi · Gedung Utama)', 'Kantor Komdigi', 'Kemenkominfo', 'Kementerian Komunikasi dan Informatika']) {
    const r = resolveRealWorldCivic(n);
    assert.equal(r?.logoId, 'komdigi', n);
    assert.equal(BRAND_ATLAS_LOGO_MAP[r.atlasId].logoId, 'komdigi');
  }
  assert.notEqual(resolveRealWorldCivic('Kementerian Keuangan')?.logoId, 'komdigi');
});

test('Komdigi court: both ochre courts sit on the paved court, clear of the front block, the rear block and the annex', () => {
  const P = KD.COURT_PAVING;
  const annex = pts(byId('w496843543').r[0]);
  for (const c of KD.COURTS) {
    const x0 = c.x - c.lx / 2, x1 = c.x + c.lx / 2, z0 = c.z - c.lz / 2, z1 = c.z + c.lz / 2;
    assert.ok(x0 >= P.x0 && x1 <= P.x1 && z0 >= P.z0 && z1 <= P.z1, `court ${c.x},${c.z} off the paving`);
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [c.x, c.z]]) {
      assert.ok(!inRing(x, z, annex) && ringDist(x, z, annex) >= 1.0, `court point ${x},${z} on the annex`);
      assert.ok(x < KD.faceX(z) - 28, `court point ${x},${z} against the front block`);
    }
  }
  assert.ok(KD.Y_COURT - 0.1455 >= 0.03 && KD.Y_COURT < 0.222, 'court must clear the paving and stay under the sidewalk band');
});

test('Komdigi annex w496843543: both roof domes and the skylight stand inside the OSM footprint with margin', () => {
  const ring = pts(byId('w496843543').r[0]);
  for (const [x, z, r] of [[-647.5, -957.5, 1.9], [-650.2, -944.5, 1.7]]) {
    assert.ok(inRing(x, z, ring), `dome ${x},${z} outside the footprint`);
    assert.ok(ringDist(x, z, ring) >= r + 0.25 + 0.2, `dome ${x},${z} drum overhangs the parapet (${ringDist(x, z, ring).toFixed(2)} m)`);
  }
  const a = 1.82, ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux;
  for (const [du, dv] of [[-3.2, -2.1], [3.2, -2.1], [3.2, 2.1], [-3.2, 2.1]]) {
    const x = -646.1 + ux * du + vx * dv, z = -951.5 + uz * du + vz * dv;
    assert.ok(inRing(x, z, ring) && ringDist(x, z, ring) >= 1.0, `skylight corner ${x.toFixed(1)},${z.toFixed(1)} too close to the parapet`);
  }
  assert.match(src, /addDet\('w496843543'/);
  assert.match(src, /w496843543:\s*\{[^}]*own: true/, 'curation must mark the annex bespoke so the generic hip-tile house is not generated');
});

test('Komdigi court: the phantom gap-fill house ov_d3b72e2c3b is excluded and nothing real inside the compound is', () => {
  const phRej = gapRejection('ov_d3b72e2c3b');
  assert.equal(phRej?.reason, 'bespoke_compound_context', 'phantom house must be rejected with compound-context evidence');
  const r = gapRing('ov_d3b72e2c3b'), n = r.length / 2;
  let cx = 0, cz = 0; for (let i = 0; i < r.length; i += 2) { cx += r[i] * q; cz += r[i + 1] * q; } cx /= n; cz /= n;
  const m = loaderSrc.match(/\[(-630),\s*(-618),\s*(-955),\s*(-943)\],\s*\/\/ Kemenkomdigi inner courtyard/);
  assert.ok(m, 'exclusion rect missing from osm-loader.js');
  const [x0, x1, z0, z1] = m.slice(1).map(Number);
  assert.ok(cx >= x0 && cx <= x1 && cz >= z0 && cz <= z1, `phantom centre ${cx.toFixed(1)},${cz.toFixed(1)} outside the rect`);
  for (const id of ['w28717125', 'w497570504', 'w496843543', 'w655904973']) {
    const R = pts(byId(id).r[0]);
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) assert.ok(!inRing(x, z, R), `rect corner ${x},${z} cuts into ${id}`);
  }
});

test('Komdigi rear bus lot: pad sits between the service lane and Kali Krukut, outside every building, and the phantom ML house is excluded', () => {
  const B = KD.REAR_BUS_LOT;
  const lane = pts(byId('w1040471292').p);
  for (const z of [B.z0, (B.z0 + B.z1) / 2, B.z1]) assert.ok(lineDist([B.x1, z], lane) >= 1.6 + 0.1, `pad edge at z ${z} on the lane`);
  const river = pts(byId('w497132105').p), rw = byId('w497132105').w / 2;
  for (const z of [B.z0, B.z1]) assert.ok(lineDist([B.x0, z], river) >= rw, `pad edge at z ${z} in the river`);
  for (const id of ['w497570504', 'w655904973', 'w496843543']) {
    const R = pts(byId(id).r[0]);
    for (const [x, z] of [[B.x0, B.z0], [B.x1, B.z0], [B.x1, B.z1], [B.x0, B.z1]]) assert.ok(!inRing(x, z, R), `pad corner on ${id}`);
  }
  for (const [x, z] of B.buses) assert.ok(x - 1.3 >= B.x0 && x + 1.3 <= B.x1 && z - 5.4 >= B.z0 && z + 5.4 <= B.z1, `bus ${x},${z} overhangs the pad`);
  const phRej = gapRejection('ov_e52fbc7ee0'), r = gapRing('ov_e52fbc7ee0');
  assert.equal(phRej?.reason, 'bespoke_compound_context', 'rear bus-lot phantom must be rejected with compound-context evidence');
  assert.ok(r, 'rear bus-lot phantom lacks polygon evidence');
  let cx = 0, cz = 0; for (let i = 0; i < r.length; i += 2) { cx += r[i] * q; cz += r[i + 1] * q; } cx /= r.length / 2; cz /= r.length / 2;
  assert.match(loaderSrc, /\[-714,\s*-706,\s*-961,\s*-953\],\s*\/\/ Kemenkomdigi rear bus lot/);
  assert.ok(cx >= -714 && cx <= -706 && cz >= -961 && cz <= -953, `phantom centre ${cx},${cz} outside the rect`);
});

test('Komdigi south court: phantom gap-fill house ov_dc786c752b is excluded, the OSM service road beside it stays', () => {
  const phRej = gapRejection('ov_dc786c752b');
  assert.equal(phRej?.reason, 'bespoke_compound_context', 'south-court phantom must be rejected with compound-context evidence');
  const r = gapRing('ov_dc786c752b'), n = r.length / 2;
  let cx = 0, cz = 0; for (let i = 0; i < r.length; i += 2) { cx += r[i] * q; cz += r[i + 1] * q; } cx /= n; cz /= n;
  const m = loaderSrc.match(/\[(-646),\s*(-634),\s*(-927),\s*(-915)\],\s*\/\/ Kemenkomdigi south court/);
  assert.ok(m, 'exclusion rect missing from osm-loader.js');
  const [x0, x1, z0, z1] = m.slice(1).map(Number);
  assert.ok(cx >= x0 && cx <= x1 && cz >= z0 && cz <= z1, `phantom centre ${cx.toFixed(1)},${cz.toFixed(1)} outside the rect`);
  assert.ok(byId('w1040471294'), 'the court service road must still exist in OSM');
});
