import test from 'node:test';
import assert from 'node:assert/strict';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { SCBD_ENV_CURATION } from '../src/world/landmarks/scbd-district-env.js';
import { buildLot8, buildFairgrounds, lot8Plan, fairgroundsPlan } from '../src/world/landmarks/scbd-market-fairgrounds.js';
import { pointInRing, safeInset } from '../src/world/arch/tectonic-kernel.js';
import { put3DText } from '../src/world/landmarks/text-3d.js';

// OSM half-metre snapshot, decoded to local XZ. Keep tests independent of an optional compiled build.
const lot8 = [[-2019,4904.5],[-1903.5,4908.5],[-1906,4974],[-2021.5,4969.5]];
const lot14 = [[-2190.5,4696],[-2248,4699.5],[-2266,4717],[-2277,4721.5],[-2287,4730],[-2287.5,4758.5],[-2275,4758],[-2263,4770.5],[-2252,4773.5],[-2191.5,4782],[-2191,4742.5],[-2190.5,4716]];
const southNeighbour = [[-1997,4972],[-1997,4984.5],[-2027,4984],[-2027,4970],[-2017,4970],[-2017,4971.5]];

test('SCBD Lot 8 market and Lot 14 event venue do not trade identities', () => {
  const a = SCBD_ENV_CURATION.w228375706, b = SCBD_ENV_CURATION.w123422055;
  assert.ok(a.own && b.own);
  assert.match(a.n, /Lot 8.*SESA/);
  assert.doesNotMatch(a.n + a.note, /Bengkel|Fairgrounds|barrel|oculus/i);
  assert.match(b.n, /Fairgrounds.*Bengkel Space.*Lot 14/);
});

test('Lot 8 threshold aligns to both promenade endpoints; roof wings stay in the parcel regardless of winding', () => {
  for (const ring of [lot8, lot8.toReversed()]) {
    const { site, wings, walk, sesa } = lot8Plan(ring);
    const [market, link, hall] = wings;
    const [gx, gz] = site.P(walk, link.front);
    assert.ok(gx > -1972.5 && gx < -1964 && gz > 4904);
    const [sx, sz] = site.P(market.left, sesa);
    assert.ok(sx < -2015.5 && Math.abs(sz - 4938) < 0.3);
    assert.equal(market.right, link.left);
    assert.equal(link.right, hall.left);
    assert.ok(hall.h > market.h && market.h > link.h);
    for (const w of wings) for (const x of [w.left, w.right]) for (const z of [w.front, w.back]) {
      assert.ok(pointInRing(...site.P(x,z), ring));
    }
  }
});

test('w497634254 service lane is not swallowed by the Fairgrounds shell; inset roofs stay inside it', () => {
  const { body, west, main, north } = fairgroundsPlan(lot14);
  for (const xz of [[-2275.5,4725],[-2272.5,4736],[-2271,4745.5],[-2272,4755]]) {
    assert.ok(pointInRing(...xz, lot14));
    assert.ok(!pointInRing(xz[0] + 1.75, xz[1], body));
  }
  for (const roof of [west, main, north]) {
    assert.ok(roof.length >= 3);
    for (const p of roof) assert.ok(pointInRing(...p, body));
  }
});

test('real toolkit emits finite, owner-tagged geometry with one west SESA, one Lot 14 directory and no spill into neighbouring entrances', async () => {
  const ctx = { REC: { b: [] }, patch: m => m };
  await initLandmarkToolkit(ctx);
  const signs = [], top = [0, 0], counts = [0, 0], arrivals=[], decks=[];
  const LMK = { put(mat, geo, fid) {
    assert.ok(mat && (fid === 0 || fid === 1));
    const pos = geo.attributes.position;
    if(!fid) {
      geo.computeBoundingBox();
      const {min,max}=geo.boundingBox;
      if(mat==='paving') arrivals.push([min,max]);
      if(mat!=='frame' && min.y>8.9 && max.x-min.x>8 && max.z-min.z>7 && max.y-min.y<.21) decks.push(mat);
      assert.notEqual(mat,'brick','do not wrap Lot 8 in Fairgrounds brick');
    }
    counts[fid] += (geo.index?.count ?? pos.count) / 3;
    for (let i = 0; i < pos.count; ++i) {
      const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i);
      assert.ok(Number.isFinite(x + y + z));
      top[fid] = Math.max(top[fid], y);
      if (!fid) {
        assert.ok(pointInRing(x,z,lot8),`${mat} escapes Lot 8: ${x},${z}`);
        assert.ok(!pointInRing(x, z, southNeighbour));
        assert.ok(z > 4902.25 + 0.035 * (x + 1968.25) + 1.75, 'north service aisle w1244186476');
      } else assert.ok(x > -2269.25, 'west service aisle');
    }
  }};
  const { box, cyl, ext } = ctx.LK;
  Object.assign(ctx, { box, cyl, ext, LMK, matAndesite:'stone', matTerra:'tile' });
  const H = {
    matScbdDark:'frame', matScbdWhite:'white', matScbdSilver:'silver', mat3DWhite:'sign', mat3DGold:'gold',
    hollowRimMiter: (r, a, b, o, t) => ext([r, safeInset(r, t).reverse()], a, b),
    recessedShell: (r, a, b, mat, glass, fid) => LMK.put(mat, ext([r], a, b), fid),
    putFrame3DText(f, u, v, y, dir, label, h, d, mat, fid) {
      const [x,z] = f.P(u,v);
      signs.push([fid, label, f.v, x, z]);
      put3DText(LMK, mat, label, x, y, z, ...f.v, h, d, fid);
    },
  };
  const M = { wood:'wood', brick:'brick', warm:'warm', glass:'glass', roof:'roof', metal:'metal',
    planting:'planting',paving:'paving',cladding:'cladding' };
  buildLot8(ctx, H, M, { fid: 0, ring: lot8 });
  assert.equal(arrivals.length,3);
  assert.equal(decks.length,6);
  assert.ok(decks.includes('silver') && decks.includes('metal'));
  buildFairgrounds(ctx, H, M, { fid: 1, ring: lot14 }, 'BOTTEGA');
  assert.deepEqual(signs.map(([fid, word]) => [fid, word]), [[0,'SCBD PARK'], [0,'SESA'], [1,'BOTTEGA'], [1,'FAIRGROUNDS'], [1,'BENGKEL SPACE']]);
  assert.ok(signs[1][2][0] < -0.98 && signs[1][3] < -2015.5);
  assert.ok(top[0] < 10.2 && top[1] > 12 && top[1] < 12.6);
  assert.ok(counts.every(n => n > 0 && n < 15000), counts.toString());
});
