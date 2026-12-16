import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { solveParcelFrame } from '../src/world/buildings/parcel-composer.js';

test('solveParcelFrame resolves dual-frontage corner exposure, party walls, shared strip, and rear service access', () => {
  // Rectangular 10m x 8m corner lot facing South (+Z road at z=12) AND East (+X road at x=13)
  const ring = [
    [0, 0],
    [10, 0],
    [10, 8],
    [0, 8],
  ];
  // Distance to closest of two orthogonal roads: South road z=11.2 (clear=3.2m), East road x=12.6 (clear=2.6m)
  const roadNear = (x, z) => Math.min(Math.abs(11.2 - z), Math.abs(12.6 - x));

  const corner = solveParcelFrame({ r: { id: 'test_corner' }, ring, mh: 0, seed: 42 }, null, roadNear);
  assert.ok(corner, 'corner parcel frame must resolve');
  assert.equal(corner.isCorner, true, 'proven two-road corner site must set isCorner=true');
  assert.ok(corner.sec && corner.sec.l >= 3.2, 'secondary corner street edge must be populated');
  assert.ok(corner.rear, 'opposite rear edge must be identified');
  assert.equal(corner.partyWallL, false);
  assert.equal(corner.partyWallR, false);
  assert.equal(corner.sharedStrip, false);

  // Rowhouse with tight party walls on both sides from a mock ParcelStore
  const mockStore = {
    readInto(_id, out) {
      out.frontEdge = 2;
      out.secondEdge = 255;
      out.frontClearM = 1.9;
      out.sideClearL = 0.2;
      out.sideClearR = 0.3;
      out.roadClass = 1;
      out.flags = 0;
      out.isCorner = false;
      out.touchRow = true;
      out.nearArterial = false;
      out.hasForecourt = false;
      out.isStandalone = false;
      out.age = 0.5;
      out.frontEdgeLen = 10;
      out.secondClearM = 0;
      return out;
    },
  };
  const rowhouse = solveParcelFrame({ r: { id: 'test_row' }, ring, mh: 0, seed: 7 }, mockStore, null);
  assert.equal(rowhouse.partyWallL, true, 'sideClearL < 0.75m must flag partyWallL');
  assert.equal(rowhouse.partyWallR, true, 'sideClearR < 0.75m must flag partyWallR');
  assert.equal(rowhouse.sharedStrip, true, 'touchRow with party wall must flag sharedStrip');
  assert.equal(rowhouse.isCorner, false, 'inline rowhouse must not be flagged as corner');
});

test('kolong-tol-gates and street-furniture enforce KRL rail clearance and ban primitive Icosahedron flower balls', () => {
  const kolongSrc = fs.readFileSync(new URL('../src/world/landmarks/kolong-tol-gates.js', import.meta.url), 'utf8');
  assert.match(kolongSrc, /railGrid/, 'kolong-tol-gates.js must build a railGrid exclusion index from RAILPL');
  assert.match(kolongSrc, /hitsSiblingDeck/, 'kolong-tol-gates.js must skip inner-gap clearance signs between twin parallel bridges');
  assert.match(kolongSrc, /!hitSegGrid\(railGrid, dx, dz, 3\.5\)/, 'kolong-tol-gates.js must not mount 4.2m vehicle clearance signs over KRL tracks');
  assert.doesNotMatch(kolongSrc, /new\s+THREE\.IcosahedronGeometry/, 'kolong-tol-gates.js must not emit primitive IcosahedronGeometry flower blobs');

  const taHubSrc = fs.readFileSync(new URL('../src/world/landmarks/tanah-abang-hub-waterfront.js', import.meta.url), 'utf8');
  assert.match(taHubSrc, /putArchSign\(rppjSignMat,/, 'Simpang Jembatan Tinggi RPPJ sign must render via UV-mapped putArchSign');
  assert.match(taHubSrc, /const emitMiteredRibbon =/, 'BKB waterfront embankments must use continuous vertex-mitered ribbons');
  assert.doesNotMatch(taHubSrc, /\[-1902,\s*650\]/, 'East-bank RTH jogging path must never cross Banjir Kanal Barat water');
  assert.doesNotMatch(taHubSrc, /isSouthBridgeGap/, 'BKB waterfront promenade must run continuously under overhead bridges without bridge holes');

  const furnSrc = fs.readFileSync(new URL('../src/world/streetscape/street-furniture.js', import.meta.url), 'utf8');
  assert.match(furnSrc, /function railNear\(/, 'street-furniture.js must define a spatial railNear exclusion gate');
  assert.match(furnSrc, /railDropPad > 0 && railNear\(/, 'master furniture filter must drop ground props on railway tracks');
  assert.match(furnSrc, /const hasArterial = nd\.ro\.some\(/, 'street-furniture.js must ban random kampung tents/warungs on primary arterial junctions');
  assert.match(furnSrc, /!roadNear\(p1x, p1z, R0\.ri, 0\.45\)/, 'gapura placement must verify both pillars clear adjacent roads');
  assert.match(furnSrc, /fastNearStop\(q\[0\], q\[2\], 4\.6, 6\.5\)/, 'curated ground shrubs must clear roadside bus shelters');

  const roadsSrc = fs.readFileSync(new URL('../src/world/roads.js', import.meta.url), 'utf8');
  assert.doesNotMatch(roadsSrc, /syn_ta_inspeksi_n/, 'roads.js must not inject fake syn_ta_inspeksi_n slicing across KS Tubun / Jembatan Tinggi');
  assert.match(roadsSrc, /'w1487800394'/, 'roads.js must suppress orphan dead-end stub w1487800394 alongside w1487800393');
  assert.match(roadsSrc, /for \(const st of \(DX\.stop\?\.d \|\| \[\]\)\)/, 'roads.js must exclude roadside bus stops from PJU streetlamps');
  assert.match(roadsSrc, /rd\.yfn\(\(c\[i\] \+ c\[i \+ 1\]\) \* 0\.5\) >= 2\.4/, 'river turap RDG must skip overhead elevated highway bridges so embankments remain continuous');
  assert.match(roadsSrc, /const aOut0 = \[p0\[0\] \+ N\[i\]\[0\] \* sd \* \(hw0 \+ th\)/, 'river turap outer edge must use clamped vertex miter normals');

  const trainsSrc = fs.readFileSync(new URL('../src/sim/trains-peds-life.js', import.meta.url), 'utf8');
  assert.match(trainsSrc, /const _edCat = window\.__elevDeckAt\?\./, 'trains-peds-life.js must skip 6.8m KRL catenary portals inside low highway bridges');

  const treesSrc = fs.readFileSync(new URL('../src/world/vegetation/trees-wind-bakes.js', import.meta.url), 'utf8');
  assert.match(treesSrc, /const isNearBusStop =/, 'trees-wind-bakes.js must enforce bus-shelter clearance on Stage-0 and Stage-1 trees');
  assert.match(treesSrc, /effectiveTreeHeight\(t\[2\], sc\) \+ 0\.8 >= ed\.deckY - 1\.2/, 'Stage-0 trees must enforce crown-aware elevated bridge deck clearance');
  assert.match(treesSrc, /const edSt1 = window\.__elevDeckAt\?\.\(px, pz, Math\.max\(4\.2, effCrSt1 \+ 1\.4\)\)/, 'Stage-1 trees must enforce crown-aware elevated bridge deck clearance');
});

test('Pasar Tanah Abang Core & Underpass Tanah Abang enforce elevated skybridges, trench holes, and landmark ownership', () => {
  const groundSrc = fs.readFileSync(new URL('../src/world/ground.js', import.meta.url), 'utf8');
  assert.match(groundSrc, /taUpHoleNorth/, 'ground.js must cut Underpass Tanah Abang north trench hole');
  assert.match(groundSrc, /taUpHoleMid/, 'ground.js must cut Underpass Tanah Abang mid trench hole under JMTA');
  assert.match(groundSrc, /taUpHoleSouth/, 'ground.js must cut Underpass Tanah Abang south trench hole opposite Masjid Al-Ma\'mur');

  const roadsSrc = fs.readFileSync(new URL('../src/world/roads.js', import.meta.url), 'utf8');
  assert.match(roadsSrc, /TA_UP_IDS/, 'roads.js must define TA_UP_IDS for Underpass Tanah Abang sunken lanes');
  assert.match(roadsSrc, /'w1035077767'/, 'roads.js must demote Blok B SW perimeter lane w1035077767 to ground');

  const osmSrc = fs.readFileSync(new URL('../src/world/buildings/osm-buildings.js', import.meta.url), 'utf8');
  for (const id of ['w1489566143', 'w492944998', 'w155110264', 'w495320681', 'w497048673', 'w497048672', 'w155106922', 'w155111940']) {
    assert.match(osmSrc, new RegExp(`${id}:\\s*\\{[^\\n]*own:\\s*true`), `LM_OVR must claim own: true for ${id}`);
  }

  const coreSrc = fs.readFileSync(new URL('../src/world/landmarks/tanah-abang-core.js', import.meta.url), 'utf8');
  assert.doesNotMatch(coreSrc, /Math\.random\(/, 'tanah-abang-core.js must remain 100% deterministic (zero Math.random)');
  assert.doesNotMatch(coreSrc, /new\s+THREE\.IcosahedronGeometry/, 'tanah-abang-core.js must not emit primitive IcosahedronGeometry blobs');
  assert.match(coreSrc, /addDet\('w1489566143'/, 'tanah-abang-core.js must build elevated Blok B–C skybridge w1489566143');
  assert.match(coreSrc, /addDet\('w492944998'/, 'tanah-abang-core.js must build Masjid Jami\' Al-Ma\'mur w492944998');
  assert.match(coreSrc, /JMTA — Jembatan Metro Tanah Abang/, 'tanah-abang-core.js must build JMTA skybridge over Underpass Tanah Abang');
  assert.match(coreSrc, /put3DText\(LMK,\s*matTaBrightGrn,\s*'PUSAT'/, 'tanah-abang-core.js must extrude true 3D PUSAT GROSIR BLOK B channel lettering');
  assert.match(coreSrc, /putPointedArchPortal\(/, 'tanah-abang-core.js must construct real curved pointed Moorish glass arch portals');
  assert.match(coreSrc, /curvedCornerHousing\(/, 'tanah-abang-core.js must wrap Blok B SE LED screen cleanly with curvedCornerHousing');
  assert.match(coreSrc, /MASJID FATAHILLAH/i, 'tanah-abang-core.js must include Blok B rooftop Masjid Fatahillah dome');
  assert.match(coreSrc, /Betawi Golden-Ochre Pierced SQUARE-RING X-FRAME/, 'tanah-abang-core.js must enclose Underpass Tanah Abang with photo-exact Betawi balustrades');
  assert.match(coreSrc, /const makeRppjSign =/, 'tanah-abang-core.js must render RPPJ gantries via measureText auto-fit makeRppjSign');
  assert.match(coreSrc, /c\.measureText\(txt\)\.width/, 'makeRppjSign must auto-scale typography to prevent plaque overflow clipping');
  assert.match(coreSrc, /putRppjGantry\(-1350\.10,\s*631\.65,\s*0\.1860/, 'Jl. KH Mas Mansyur RPPJ gantry must sit perpendicular on exact West/East median centers');
  assert.match(coreSrc, /const taRampY = z =>/, 'Underpass open cuts must emit watertight sloped ramp sub-slabs matching road ramp curves');
  assert.match(roadsSrc, /TA_UP_SLIP_IDS/, 'roads.js must suppress floating sidewalks/curbs on short Simpang Fachrudin crossing connectors');
  assert.match(groundSrc, /noZebS = mod\(floor\(fl\/16\.0\)/, 'ground.js must decode per-endpoint start/end procedural zebra suppression flags');
  assert.match(roadsSrc, /const isCollinearSplit =/, 'roads.js must suppress fake procedural zebra crosswalks on collinear straight road way-splits');
  assert.match(roadsSrc, /const onDriveAsphalt =/, 'roads.js must split/clip DX.xw crosswalk ribbons strictly to drivable asphalt (zero median-flying stripes)');
  assert.match(roadsSrc, /'w1184964048'/, 'roads.js must suppress floating y=6.5m Kampung Bali micro-stub w1184964048');
  const furnSrc = fs.readFileSync(new URL('../src/world/streetscape/street-furniture.js', import.meta.url), 'utf8');
  assert.match(furnSrc, /const _nearSigXw =/, 'street-furniture.js must push SIGPOLE traffic lights clear of DX.xw pedestrian crosswalks');

  const distSrc = fs.readFileSync(new URL('../src/world/landmarks/tanah-abang-district.js', import.meta.url), 'utf8');
  assert.doesNotMatch(distSrc, /Math\.random\(/, 'tanah-abang-district.js must remain 100% deterministic (zero Math.random)');
  assert.doesNotMatch(distSrc, /new\s+THREE\.IcosahedronGeometry/, 'tanah-abang-district.js must not emit primitive IcosahedronGeometry blobs');
  for (const id of ['w491571607', 'w121706043', 'w155111924', 'w492945012', 'w492945014', 'w497066159', 'w491034907', 'w155110262', 'w497570479', 'w313773340', 'w497101132', 'w497101121']) {
    assert.match(distSrc, new RegExp(`'${id}'`), `tanah-abang-district.js must construct bespoke landmark ${id}`);
    assert.match(osmSrc, new RegExp(`${id}:\\s*\\{[^\\n]*own:\\s*true`), `LM_OVR must claim own: true for district landmark ${id}`);
  }
  assert.match(distSrc, /initSaranaPrecinct/, 'tanah-abang-district.js must delegate Gedung Sarana Jaya (w497547356) to initSaranaPrecinct');
  const saranaPlanSrc = fs.readFileSync(new URL('../src/world/landmarks/sarana-jaya-plan.js', import.meta.url), 'utf8');
  assert.match(saranaPlanSrc, /SARANA_ID\s*=\s*'w497547356'/, 'sarana-jaya-plan.js must own Gedung Sarana Jaya w497547356');
  assert.match(saranaPlanSrc, /own:\s*true/, 'sarana-jaya-plan.js must claim own: true for Gedung Sarana Jaya');
  assert.match(osmSrc, /\.\.\.SARANA_PRECINCT_CURATION/, 'LM_OVR must spread SARANA_PRECINCT_CURATION');

  /* Reusable Jakarta Urban Environmental Props Kit invariants + Tanah Abang I-III road stitches */
  const propsSrc = fs.readFileSync(new URL('../src/world/landmarks/jakarta-urban-props.js', import.meta.url), 'utf8');
  assert.doesNotMatch(propsSrc, /Math\.random\(/, 'jakarta-urban-props.js must remain 100% deterministic (zero Math.random)');
  assert.doesNotMatch(propsSrc, /\bpatch\s*\(/, 'jakarta-urban-props.js must add zero literal patch() shader keys');
  assert.match(propsSrc, /import\s*\{\s*tubeBetween\s*\}\s*from\s*'\.\.\/arch\/tectonic-kernel\.js'/, 'jakarta-urban-props.js must import tubeBetween directly from tectonic-kernel.js');
  assert.match(propsSrc, /-0\.15/, 'jakarta-urban-props.js must embed grounded plinths to -0.15 m');
  for (const fn of ['putKaliEmbankment', 'putPintuAirGantry', 'putCanalFootbridge', 'putGapuraKampung', 'putPosKamling', 'putParkirGateAndMotoShelter', 'putHalteFeeder', 'putTamanRPTRA', 'putBilikAtmAndKiosk', 'putGarduPLN', 'putWudhuPavilion', 'putOffStreetParkingBay']) {
    assert.match(propsSrc, new RegExp(`\\b${fn}\\b`), `jakarta-urban-props.js must export reusable builder ${fn}`);
  }
  for (const sid of ['syn_ta13_ta_timur', 'syn_ta13_kjahe_split', 'syn_ta13_s3_west_a', 'syn_ta13_s3_east', 'syn_ta13_civic_l1', 'syn_ta13_saranajaya', 'syn_tas_ta3_split', 'syn_tas_bk_split', 'syn_tas_bapenda_s', 'syn_tas_cideng_jtb']) {
    assert.match(roadsSrc, new RegExp(`'${sid}'`), `roads.js must include Tanah Abang anti-dead-end road stitch ${sid}`);
  }

  /* Extended Tanah Abang Surroundings (Zones 12–15) invariants */
  const surSrc = fs.readFileSync(new URL('../src/world/landmarks/tanah-abang-surroundings.js', import.meta.url), 'utf8');
  assert.doesNotMatch(surSrc, /Math\.random\(/, 'tanah-abang-surroundings.js must remain 100% deterministic (zero Math.random)');
  assert.doesNotMatch(surSrc, /\bpatch\s*\(/, 'tanah-abang-surroundings.js must add zero literal patch() shader keys');
  const spbuSrc = fs.readFileSync(new URL('../src/world/landmarks/spbu-pertamina-sim.js', import.meta.url), 'utf8');
  assert.match(spbuSrc, /'w761841671'/, 'spbu-pertamina-sim.js must build SPBU Pertamina COCO 31.102.02 Abdul Muis w761841671');
  for (const id of ['w28934538', 'w153748595', 'w496834882', 'w153748598', 'r7296736', 'w497054895', 'w492944996', 'w491571747', 'w1443046217', 'w492512034', 'w492512042', 'w494110686', 'w497065021']) {
    assert.match(surSrc, new RegExp(`'${id}'`), `tanah-abang-surroundings.js must construct verified landmark ${id}`);
    assert.match(osmSrc, new RegExp(`${id}:\\s*\\{[^\\n]*own:\\s*true`), `LM_OVR must claim own: true for surrounding landmark ${id}`);
  }
});

test('Pasar Tanah Abang Blok A & Blok B fifth-facade rooftops stay strictly inside real OSM footprints with >= 1.8 m margin', () => {
  const coreSrc = fs.readFileSync(new URL('../src/world/landmarks/tanah-abang-core.js', import.meta.url), 'utf8');
  const coreCode = coreSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert.doesNotMatch(coreCode, /gable\(\s*fRoof\s*,/, 'tanah-abang-core.js must never call gable(fRoof, ...) directly (causes dv-ignored stacked skylights)');
  assert.doesNotMatch(coreCode, /\bpatch\s*\(/, 'tanah-abang-core.js must add zero literal patch() shader keys');
  assert.doesNotMatch(coreSrc, /Math\.random\(/, 'tanah-abang-core.js must remain deterministic');
  assert.doesNotMatch(coreSrc, /new\s+THREE\.IcosahedronGeometry/, 'tanah-abang-core.js must not emit IcosahedronGeometry');
  assert.match(coreCode, /const fRoof = frame\(rcX \/ ring\.length, rcZ \/ ring\.length, -0\.118\)/, 'tanah-abang-core.js must anchor fRoof to exact vertex-average centroid of ring so containment matches OSM');
  for (const sym of ['putNabawiCanopy', 'putRibbedSkylight', 'putChillerBank', 'putPipeRack', 'matTaPavSlate', 'matTaRoofBitumen']) {
    assert.match(coreSrc, new RegExp(`\\b${sym}\\b`), `tanah-abang-core.js must define and use ${sym}`);
  }

  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/data/jakpus.json.gz', import.meta.url))));
  const Qd = raw[0].q;
  const loadRing = id => {
    const rec = raw.find(r => r.id === id);
    assert.ok(rec, `OSM record ${id} must exist in jakpus.json.gz`);
    const flat = (rec.p || rec.r)[0];
    const pts = [];
    for (let i = 0; i < flat.length; i += 2) pts.push([flat[i] * Qd, flat[i + 1] * Qd]);
    let sx = 0, sz = 0;
    for (const [x, z] of pts) { sx += x; sz += z; }
    return { pts, cx: sx / pts.length, cz: sz / pts.length };
  };
  const inRing = (x, z, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, zi] = ring[i], [xj, zj] = ring[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };
  const edgeClearance = (x, z, ring) => {
    let best = Infinity;
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
      const dx = bx - ax, dz = bz - az;
      const len2 = dx * dx + dz * dz;
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2)) : 0;
      const d = Math.hypot(x - (ax + t * dx), z - (az + t * dz));
      if (d < best) best = d;
    }
    return best;
  };
  const makeFrame = (cx, cz, a) => {
    const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]];
    return { P: (du, dv) => [cx + u[0] * du + v[0] * dv, cz + u[1] * du + v[1] * dv] };
  };
  const rectCorners = (fr, cu, cv, lu, lv) => {
    const hu = lu * 0.5, hv = lv * 0.5;
    return [fr.P(cu - hu, cv - hv), fr.P(cu + hu, cv - hv), fr.P(cu + hu, cv + hv), fr.P(cu - hu, cv + hv)];
  };
  const assertContained = (label, corners, ring, minMargin = 1.8) => {
    for (const [x, z] of corners) {
      assert.equal(inRing(x, z, ring), true, `${label} corner [${x.toFixed(1)}, ${z.toFixed(1)}] must lie inside OSM polygon`);
      const clr = edgeClearance(x, z, ring);
      assert.ok(clr >= minMargin, `${label} corner [${x.toFixed(1)}, ${z.toFixed(1)}] clearance ${clr.toFixed(2)}m < ${minMargin}m`);
    }
  };

  /* Blok A (w497048673) roof containment */
  const blokA = loadRing('w497048673');
  const fA = makeFrame(blokA.cx, blokA.cz, -0.118);
  const [pavX, pavZ] = fA.P(57.5, 9.5);
  const fPav = makeFrame(pavX, pavZ, -0.118 - 0.49);
  assertContained('Blok A Tilted Gable Pavilion eaves', rectCorners(fPav, 0, 0, 30.1, 21.3), blokA.pts, 1.8);
  assertContained('Blok A East Terracotta Courtyard', rectCorners(fA, 56.5, 9.5, 63.0, 40.0), blokA.pts, 1.8);
  assertContained('Blok A N-S Louvered Trench', rectCorners(fA, -20.5, 9.5, 6.6, 36.2), blokA.pts, 1.8);
  assertContained('Blok A 3 Water Tanks Skid', rectCorners(fA, 14.0, 18.2, 4.0, 11.4), blokA.pts, 1.8);
  assertContained('Blok A SW 6-Cell Cooling Yard', rectCorners(fA, -47.0, 14.0, 32.4, 12.4), blokA.pts, 1.8);
  assertContained('Blok A North 2-Cell Chiller', rectCorners(fA, -42.5, 0.5, 16.0, 8.5), blokA.pts, 1.8);
  assertContained('Blok A NW Elevator Penthouse', rectCorners(fA, -62.5, 0.8, 10.5, 9.2), blokA.pts, 1.8);

  /* Blok B (w497048672) roof containment */
  const blokB = loadRing('w497048672');
  const fB = makeFrame(blokB.cx, blokB.cz, -0.118);
  assertContained('Blok B A-B Linear Skylight Seam', rectCorners(fB, 9.5, -34.0, 157.0, 5.0), blokB.pts, 1.8);
  assertContained('Blok B Masjid Fatahillah Terrace', rectCorners(fB, -40.5, -7.0, 31.0, 28.0), blokB.pts, 1.8);
  for (const nu of [-20.5, -13.5, -6.5, 0.5]) {
    for (const nv of [-27.0, -20.0, -13.0]) {
      assertContained(`Blok B Nabawi NE (${nu},${nv})`, rectCorners(fB, nu, nv, 6.2, 6.2), blokB.pts, 1.8);
    }
  }
  for (const nu of [-49.0, -40.5, -32.0]) {
    assertContained(`Blok B Nabawi North (${nu},-26.5)`, rectCorners(fB, nu, -26.5, 6.2, 6.2), blokB.pts, 1.8);
  }
  assertContained('Blok B North-Central D-Terrace', rectCorners(fB, 29.75, -19.35, 45.5, 21.7), blokB.pts, 1.8);
  assertContained('Blok B South-Central Chiller Yard', rectCorners(fB, 15.75, 3.15, 73.5, 17.3), blokB.pts, 1.8);
  assertContained('Blok B Raised East Dark L-Roof', rectCorners(fB, 72.25, -7.6, 34.5, 45.2), blokB.pts, 1.8);
  assertContained('Blok B East Hollow Central-Shaft Penthouse', rectCorners(fB, 67.5, 6.2, 16.0, 12.0), blokB.pts, 1.8);
});
