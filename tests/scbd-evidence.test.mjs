import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const src = (f) => readFileSync(new URL(`../src/world/landmarks/${f}`, import.meta.url), 'utf8');
const block = (s, start, end) => { const a = s.indexOf(start); assert.ok(a >= 0, `missing ${start}`); const b = s.indexOf(end, a + start.length); return s.slice(a, b < 0 ? undefined : b); };

test('District 8 towers end flat in glass, not in the old gold lattice crown (Street View Oct 2019)', () => {
  const crown = block(src('scbd-semanggi.js'), 'const addDistrict8ArtDecoCrown', '/* Helper: vertical architectural fins');
  assert.doesNotMatch(crown, /matD8GoldCrown|matScbdRimWarm/);
  assert.match(crown, /matIceGlass/);
});

test('Infinity and Eternity carry a carved spine notch, not a surface strip', () => {
  const t = block(src('scbd-semanggi.js'), "for (const [id] of [['w513330880'], ['w513330878']])", 'RESIDENCE 8 @ SENOPATI');
  assert.match(t, /const notched = /);
  assert.match(t, /ext\(\[notched\]/);
});

test('Lot 18 active owner uses the parcel-specific facade and roof emitter', () => {
  const env = src('scbd-district-env.js');
  const lot = src('scbd-parc18-frontage.js');
  assert.match(env, /for \(const id of PARC_TOWERS\) addDet\(id, b => buildParcTower/);
  assert.match(lot, /hollowParapet\(ring,H-/);
  assert.doesNotMatch(lot, /matGreenTer|putRoofSkyGarden|putRoofSolarArray/);
  assert.match(lot, /frontage/);
});

test('SCBD site-kit suppresses random Stage-0 trees, routes trees/palms to EXTRA_TREES, eliminates pitch-black foliage billboards, and uses polygon-exact OSM parking lots', () => {
  const kit = src('scbd-site-kit.js');
  assert.match(kit, /CUSTOM_NO_TREE_RECTS/);
  assert.match(kit, /CUSTOM_STERILE_RECTS/);
  assert.match(kit, /ctx\.state\.EXTRA_TREES\.push/);
  assert.doesNotMatch(kit, /spawnInstanced\(gCanopyCrown/);
  assert.doesNotMatch(kit, /scbdBotFol/); // banned pitch-black 2D leaf-atlas bush billboard shader!
  assert.match(kit, /const gHedgeBlock =/);
  assert.match(kit, /const buildOsmExactParkingLot =/);
  assert.match(kit, /buildOsmExactParkingLot\('w28191771'/);
  assert.match(kit, /buildOsmExactParkingLot\('w975651132'/);
  assert.match(kit, /buildOsmExactParkingLot\('w481956368'/);
  assert.match(kit, /18 PARC PLACE/);
  assert.doesNotMatch(kit, /Math\.random\(/);
});

test('SCBD district env curates Wave P4 Tulodong/Masjid Nurul Iman buildings and upgrades major roofs', () => {
  const env = src('scbd-district-env.js');
  for (const id of ['w528667346', 'w975651131', 'w528667340', 'w528667337', 'w528667398', 'w528667363', 'w528667366', 'w528667367', 'w528667368', 'w528667393', 'w498717439', 'w228320886', 'w520234587', 'w124080197']) {
    assert.match(env, new RegExp(`${id}:\\s*\\{[^}]*own:\\s*true`));
  }
  assert.match(env, /matRedBrick/);
  assert.match(env, /matEcRoof/);
  assert.match(env, /putRoofSkyGarden/);
  // The disconnected wudhu pavilion overlapped Pasar Tulodong Atas.
  // Physical gate, market and lane clearances: scbd-black-owl.test.mjs.
  assert.match(env, /addDet\('w521807781', host => buildNurulIslam/);
  assert.doesNotMatch(env, /putWudhuPavilion/);
  assert.doesNotMatch(env, /Math\.random\(/);
});

test('SCBD towers choose separate office utility roofs and occupied residential decks', () => {
  const sem = src('scbd-semanggi.js');
  const mq = src('semanggi-quadrant.js');
  assert.match(sem, /putRoofPoolAndCourt/);
  assert.match(sem,/district8West\(/);
  assert.match(src('district8-west.js'),/residence/i);
  assert.doesNotMatch(sem,/putRoofSkyGarden/); // no shared fake garden kit on the named towers
  assert.match(sem, /TREASURY TOWER/);
  assert.match(sem, /PROSPERITY TOWER/);
  assert.match(sem, /EQUITY TOWER/);
  assert.doesNotMatch(sem, /Math\.random\(/);
  const mandiri = src("scbd-mandiri.js");
  assert.match(mq, /mandiriTower\(/);
  assert.match(mq, /buildLouveredMepYard\(/);
  assert.match(mandiri, /put3DText\(/);
});

test('SCBD Wave 2 architectural 3D signage, rooftop gardens, Sudirman gate arch, APILL/RPPJ & unbuilt OSM parcels are wired cleanly', () => {
  const sem = src('scbd-semanggi.js');
  const env = src('scbd-district-env.js');
  const kit = src('scbd-site-kit.js');
  const up  = src('scbd-underpass.js');
  const jup = src('jakarta-urban-props.js');
  for (const fn of ['putJakartaApillSignal', 'putWayfindingGantryRPPJ', 'putScbdCornerMonolith', 'putStreetDrainageAndUtility', 'putScbdDoublePostLamp']) {
    assert.match(jup, new RegExp(`const ${fn} =`));
  }
  assert.match(sem, /INDONESIA STOCK EXCHANGE/);
  assert.match(sem, /ONE PACIFIC PLACE/);
  assert.match(sem, /RITZ-CARLTON/);
  assert.match(sem, /THE LANGHAM/);
  assert.match(sem, /THE ENERGY/);
  assert.match(sem, /SEQUIS/);
  assert.match(sem, /ARTHA GRAHA/);
  assert.match(sem, /CIMB NIAGA/);
  assert.match(env, /SCBD PARK/);
  assert.match(env, /SUDIRMAN MANSION/);
  assert.match(env, /PLAZA ASIA/);
  assert.match(src('scbd-residential.js'), /THE CAPITAL RESIDENCE/);
  assert.match(src('scbd-parc18-frontage.js'), /18 PARC/);
  assert.match(kit, /putJakartaApillSignal/);
  assert.match(kit, /putWayfindingGantryRPPJ/);
  assert.match(kit, /putScbdCornerMonolith/);
  assert.match(kit, /buildOsmExactParkingLot\('w481956368'/);
  assert.match(kit, /Taman Widya Chandra/);
  assert.match(env, /MASJID NURUL ISLAM/);
  assert.match(env, /THE H CLUB/);
  const signs = JSON.parse(src('pacific-place.site.json')).signs;
  assert.equal(signs['hm.sign'].text, 'H&M');
  assert.equal(signs['cgv.sign'].text, 'CGV');
  assert.match(sem, /if\s*\(isPrimaryWest\)\s*putPacificTenants\(LMK,\s*fPyl,\s*fid,\s*pp\.site\.signs,/);
  // Nov 2022 imagery: the wayfinding pair is on the west headwall.
  // The exit has planting, not a second gantry or duplicate box shrubs.
  assert.match(up, /JL\. GATOT SUBROTO/);
  assert.match(up, /JL\. WIDYA CHANDRA/);
  assert.doesNotMatch(up, /putWayfindingGantryRPPJ|matPucukRed/);
  assert.doesNotMatch(up, /Math\.random\(/);
});

test('SCBD dead-end road stitches are registered in roads.js', () => {
  const roads = readFileSync(new URL('../src/world/roads.js', import.meta.url), 'utf8');
  for (const id of [
    'syn_scbd_tulodong_viii',
    'syn_scbd_d8_south',
    'syn_scbd_lot17_n1',
    'syn_scbd_lot17_n2',
    'syn_scbd_lot17_s1',
    'syn_scbd_18parc_round',
    'syn_scbd_d8_pcp_link',
    'syn_scbd_hclub_link',
    'syn_scbd_east_up_svc',
    'syn_scbd_gl_west1',
    'syn_scbd_gl_west2',
  ]) {
    assert.match(roads, new RegExp(`id:\\s*'${id}'`));
  }
});

test('SCBD Wave 4 multi-source photo reconstructions, Lot 17/23 auto-phase parking & sports court z-fighting fixes are enforced', () => {
  const env = src('scbd-district-env.js');
  const sem = src('scbd-semanggi.js');
  const kit = src('scbd-site-kit.js');
  /* Black Owl matte-charcoal perforated facade + white soffit canopy + circular owl medallion */
  assert.match(env, /w1560949446[\s\S]*matHClubObs[\s\S]*matScbdWhite[\s\S]*BLACK OWL/);
  /* Habitat Park curved timber-steel skywalk + white circular disc canopy */
  assert.match(env, /ELEVATED CURVED TIMBER-AND-BLACK-STEEL SKYWALK BRIDGE/);
  /* Physical test scbd-park-shells checks white crest on the northwest arrival arc. */
  assert.match(env, /addDet\('w492281468', data => parkShell\('w492281468'/);
  assert.doesNotMatch(env, /fCrest\.toWorldGeo/);
  assert.match(env, /'BOTTEGA'/);
  assert.match(env, /'akasta'/);
  // Never pin an SCBD Park restaurant to a house on Tulodong Bawah X.
  assert.doesNotMatch(env, /Batik Kuring/i);
  assert.match(env, /w498717439:\s*\{[^}]*t: 'residential'/);
  for (const id of ['w498717451', 'w498717453', 'w498717440', 'w498717436', 'w517813596', 'w528667397']) {
    assert.match(env, new RegExp(`${id}:\\s*\\{[^}]*own:\\s*true`));
  }
  /* Pacific Place widened 18.2m pylon + coffered timber porte-cochere + IDX approach + Sequis gatehouse */
  assert.match(sem, /BoxGeometry\(18\.2/);
  assert.doesNotMatch(sem, /fBull/);
  assert.match(sem, /exchangeCourts\(northBeds\.ctx,fid,fPort/);
  assert.match(sem, /fSeqGt/);
  /* Parking lots raised cleanly above ground.js pa (0.138 m) + auto-phase + Sports Court raised (0.225 m) + zero Bundaran double-build */
  assert.match(kit, /ext\(\[ring\], PLINTH_EMBED_Y, 0\.138\)/);
  assert.match(kit, /autoOrient = true/);
  assert.match(kit, /matCourtBlu,\s+box\(fCt, du, 0, 0\.225/);
  assert.match(kit, /17 PARK/);
  assert.doesNotMatch(kit, /putFloralParterreBed\(-2334\.6, 4753\.9/);
  assert.doesNotMatch(kit, /gBevelCar/);
});

test('Simpang Susun Semanggi unified 1961/2017 interchange, 4 bypass stitches, busway width, Halte rotation & Taman Semanggi are locked', () => {
  const rd = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
  const roads = rd('src/world/roads.js');
  const sem   = src('scbd-semanggi.js');
  const quad  = src('semanggi-quadrant.js');
  const tj    = rd('src/world/streetscape/transjakarta-haltes.js');
  const skg   = src('sudirman-kuningan-gatsu.js');
  const trees = rd('src/world/vegetation/trees-wind-bakes.js');
  /* 1) Fake enclosed JPO bridge sidewalks suppressed + 4 S-curve bypass gaps stitched + unified 1961 elevation field */
  assert.match(roads, /'w1263553304', 'w1263553305'/);
  for (const id of ['syn_sem_gap1_e', 'syn_sem_gap2_s', 'syn_sem_gap3_w', 'syn_sem_gap4_n']) {
    assert.match(roads, new RegExp(id));
  }
  assert.match(roads, /SEMANGGI_1961_MAIN_IDS/);
  assert.match(roads, /SEMANGGI_CLOVER_META/);
  assert.match(roads, /distToGEnd < 16\.5/); // zero merge-gore parapet wedges
  assert.match(roads, /hA > 1\.35 \|\| Math\.abs\(s - \(r\._semGapS \?\? -999\)\) <= 18\.0/); // open-span cloverleaf viaducts, zero fortress walls
  /* 2) Jl. Sudirman Koridor 1 Busway locked to 1-lane 3.6m (never 7.4m swallowing Sudirman asphalt!) */
  assert.match(roads, /r\.id === 'w449670342' \|\| r\.id === 'w1214084111'.*r\.w = 3\.6; r\.ln = 1/);
  /* 3) 1961 V-strut piers, winding-verified 3-layer RGB LED + bridge median/lights, 5 highway RPPJ gantries & Tol Ixora median */
  assert.match(sem, /pushLQOut/);
  assert.match(sem, /BUNDARAN HI · MONAS/);
  assert.match(sem, /GUNAKAN GT SEMANGGI 2/);
  assert.match(sem, /strutBetween\(\[fx, 0\.25, fz\]/);
  /* 4) Halte Semanggi rotation bug fixed (rfRaw.a, NEVER rfRaw.ry!) + skipped from double-build in transjakarta-haltes.js */
  assert.match(quad, /frame\(rfRaw\.cx, rfRaw\.cz, rfRaw\.a \+ Math\.PI \* 0\.5\)/);
  assert.doesNotMatch(quad, /frame\(rfRaw\.cx, rfRaw\.cz, rfRaw\.ry \+ Math\.PI \* 0\.5\)/);
  assert.match(tj, /SKIP_GROUND_HALTE = new Set\(\[[^\]]*'w1302415718'[^\]]*'w1302415719'/);
  /* 5) Mangkuluhur City helipad, road-clear WSUD pockets, 5/5 Sultan parking lots, curated perimeter & 4-petal forestry */
  assert.match(skg, /rHeli = Math\.min\(11\.6/);
  assert.match(quad, /cx: -1769\.0, cz: 3965\.0/);
  assert.match(quad, /cx: -1633\.0, cz: 3864\.0/);
  assert.match(quad, /putParkedLot\(-1874\.0, 3922\.0/);
  assert.match(quad, /putParkedLot\(-1908\.0, 4050\.0/);
  assert.match(quad, /w481949841\s*:/);
  assert.match(trees, /semNorthSouthFill/);
  assert.doesNotMatch(trees, /PAL_SEMANGGI\s*=\s*\[[^\n]*\[0\.\d+,\s*(10|6)\]/);
});

test('Pacific Place west tenant shapes seat on the carrier, clear each other and the upper crest',async t=>{
  const {putPacificTenants}=await import('../src/world/landmarks/scbd-pacific-tenants.js');
  const {createEdgeFrame}=await import('../src/world/arch/tectonic-kernel.js');
  const edge=createEdgeFrame(-2000,4500,0,-1,-1,0);
  const signs=JSON.parse(src('pacific-place.site.json')).signs;
  const out=[];
  let tris=0;
  const LMK={put(m,g,fid){
    assert.equal(fid,74);
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    tris+=p.count/3;
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    assert.ok(min.z>4496.8&&max.z<4503.2&&min.y>6&&max.y<16);
    out.push({m,back:-max.x-2000,front:-min.x-2000,base:min.y,top:max.y});
    g.dispose();
  }};
  putPacificTenants(LMK,edge,74,signs,'red','white','trim');
  const [trim,carrier,script,cinema,...subtitle]=out;
  assert.equal(trim.m,'trim');
  assert.equal(carrier.m,'white');
  assert.ok(trim.back<0 && carrier.back<trim.front && script.back<carrier.front);
  assert.ok(script.front>carrier.front+.14 && script.base>carrier.base && script.top<carrier.top);
  assert.ok(cinema.back<0 && cinema.front>.15 && cinema.top>14.8);
  assert.equal(subtitle.length,7);
  assert.ok([script,cinema,...subtitle].every(b=>b.m==='red'));
  assert.ok(subtitle.every(b=>b.base>carrier.top && b.top<cinema.base && b.back<0));
  assert.ok(tris<2200);
  t.diagnostic(tris+' triangles for two marks, mount and cinema subtitle');
});
