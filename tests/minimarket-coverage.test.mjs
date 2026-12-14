import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

import { chainOf, chainSnapper, SNAP_M } from '../scripts/world-compiler/site-retail.mjs';
import { JKT_BRANDS } from '../src/world/buildings/jakarta-retail-kits.js';
import { BRAND_ATLAS_LOGO_MAP } from '../src/world/arch/realworld-registry.js';
import { FRONT_ACCESS } from '../src/world/buildings/civic-taxonomy.js';
import { solveParcelFrame } from '../src/world/buildings/parcel-composer.js';
import { emitStandaloneMinimarket } from '../src/world/buildings/commercial-kits.js';

const CHAINS = ['Indomaret', 'Alfamart', 'Alfamidi', 'FamilyMart', 'Lawson', 'Circle K'];
const brandOf = name => JKT_BRANDS.find(b => b.re.test(name));

test('every Jakarta minimarket chain is named by the compiler and drawn by a minimarket kit with a real logo', () => {
  for (const name of CHAINS) {
    assert.equal(chainOf(name), name, `${name} must be a compiler chain`);
    const brand = brandOf(name);
    assert.ok(brand?.mini, `${name} must route to the minimarket kit`);
    const logo = BRAND_ATLAS_LOGO_MAP[brand.id]?.logoId;
    assert.ok(logo && fs.existsSync(`public/logos/${logo}.png`), `${name} needs an official logo in the atlas`);
  }
  assert.equal(chainOf('The Family Residence'), undefined);
});

// Two hosts 8 m apart (z 6 and z 14) with a carriageway along z = 12.
function fakeIndex(roadZ = 12) {
  const host = (id, x0, z0) => {
    const ring = [[x0, z0], [x0 + 8, z0], [x0 + 8, z0 + 6], [x0, z0 + 6]];
    return { id, b: { r: { id } }, r: { id }, poly: [ring] };
  };
  const a = host('a', 0, 0), b = host('b', 0, 14);
  const entries = [a, b];
  return {
    hosts: new Map(entries.map(e => [e.id, e.b])),
    index: {
      query: box => entries.filter(e => e.poly[0].some(([x, z]) => x >= box.x0 - 8 && x <= box.x1 + 8 && z >= box.z0 - 6 && z <= box.z1 + 6)),
      roads: {
        findGroundRoadAtFootprint: (x, z, tx, tz, halfLen) => {
          const z0 = z - tz * halfLen, z1 = z + tz * halfLen;
          return (Math.min(z0, z1) < roadZ + 1.5 && Math.max(z0, z1) > roadZ - 1.5) ? 'road' : null;
        },
      },
    },
  };
}

test('a chain point on the walk snaps to the wall in front of it, never across the road or into a tie', () => {
  const { index, hosts } = fakeIndex();
  const snap = chainSnapper(index, hosts);
  const [near, hostA] = snap({ x: 4, z: 7.5, name: 'Indomaret' });
  assert.equal(near.match, 'snapped');
  assert.equal(hostA.r.id, 'a');
  // Closest wall is host b but the carriageway lies between.
  const [cross, none] = snap({ x: 4, z: 11.8, name: 'Alfamart' });
  assert.equal(cross.match, 'across-road');
  assert.equal(none, null);
  const [far] = snap({ x: 8 + SNAP_M + 1, z: 3, name: 'Alfamart' });
  assert.notEqual(far.match, 'snapped');
  const roadless = fakeIndex(-100);
  const [tie] = chainSnapper(roadless.index, roadless.hosts)({ x: 4, z: 10, name: 'Lawson' });
  assert.equal(tie.match, 'ambiguous');
});

test('the compiled world draws minimarket storefronts for every chain, from evidence only', () => {
  const world = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/compiled/world.json.gz')));
  const count = Object.fromEntries(CHAINS.map(c => [c, 0]));
  const q = world[0].q, stores = [];
  let total = 0;
  for (const r of world) {
    if (r?.k !== 'b' || !r.retail || r.retail.interior) continue;
    const name = r.retail.name === 'Indomaret Point' ? 'Indomaret' : r.retail.name;
    if (!(name in count)) continue;
    count[name]++;
    total++;
    const ring = r.r[0], n = ring.length / 2;
    let x = 0, z = 0;
    for (let i = 0; i < n; i++) { x += ring[2 * i] * q / n; z += ring[2 * i + 1] * q / n; }
    for (const s of stores) assert.ok(s.name !== name || Math.hypot(s.x - x, s.z - z) >= 25, `${name} drawn twice: ${s.id} and ${r.id}`);
    stores.push({ name, id: r.id, x, z });
    assert.ok(['osm', 'overture', 'place', 'footprint', 'curated'].includes(r.retail.source) || r.retail.verified, `${r.id} storefront without a source`);
  }
  assert.ok(total >= 155, `expected >= 155 minimarket storefronts, got ${total}`);
  for (const c of CHAINS) assert.ok(count[c] >= 1, `${c} has no storefront`);
});

function mockStore(overrides) {
  return {
    readInto(_id, out) {
      Object.assign(out, {
        frontEdge: 0, secondEdge: 255, frontClearM: 7.5, sideClearL: 4, sideClearR: 4,
        roadClass: 3, isCorner: false, touchRow: false, isStandalone: true, age: 0.4,
        secondClearM: 0, frontRunPrev: 0, frontRunNext: 0, publicStripM: 0,
        frontAccess: FRONT_ACCESS.VEHICLE, frontConfidence: 0.9, civicKind: 0,
        hasCompoundYard: false, ownsFullApron: true, isCommercialStreet: true, isResidentialBlock: false,
      }, overrides);
      return out;
    },
  };
}

function emitStore(name, seed, overrides = {}) {
  const ring = [[14, 0], [0, 0], [0, -12], [14, -12]];
  const frame = solveParcelFrame({ r: { id: `mini_${seed}` }, ring, mh: 0, typ: 'komersial', A: 168, seed }, mockStore(overrides), null);
  const prims = [], boxes = [];
  const bld = {
    addSiteQuad() {}, addGeometry() {}, addBrandSign() {}, addBox() {},
    addPrim: kind => prims.push(kind),
  };
  const hash = k => (Math.abs(Math.sin(seed * 12.9898 + k * 78.233)) * 43758.5453) % 1;
  emitStandaloneMinimarket({
    frame, at: kind => boxes.push(kind), P: frame.P, ang: frame.ang, l: frame.l, mh: 0, y1: 4.2, fl: 3.5,
    brand: brandOf(name), hs: hash, bld,
  });
  return { frame, prims, boxes };
}

test('a FamilyMart forecourt carries eat-in seats and no galon stack; minimarket forecourts vary by store', () => {
  const fm = emitStore('FamilyMart', 3);
  assert.ok(fm.frame.ledger.hasKind('eat_in'), 'FamilyMart must keep outdoor eat-in seats');
  assert.ok(!fm.prims.includes('aquaLpgStack') && !fm.prims.includes('crateRack'));
  const sets = new Set();
  for (let s = 1; s <= 8; s++) {
    const { prims, boxes } = emitStore('Alfamart', s);
    assert.ok(prims.length > 0);
    sets.add([...prims, ...boxes].sort().join());
  }
  assert.ok(sets.size >= 4, `eight Alfamart forecourts collapsed into ${sets.size} layouts`);
  const gang = emitStore('Indomaret', 5, { frontAccess: FRONT_ACCESS.PED_ONLY, roadClass: 1, isCommercialStreet: false });
  assert.ok(!gang.prims.includes('motoSingle') || !gang.frame.ledger.hasKind('ojol_wait'), 'no curbside riders on a pedestrian gang');
});
