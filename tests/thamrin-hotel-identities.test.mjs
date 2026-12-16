import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { buildSiteIndex, bounds } from '../scripts/world-compiler/site-ownership.mjs';
import { compileRetail } from '../scripts/world-compiler/site-retail.mjs';
import { SABANG_CURATION } from '../src/world/landmarks/sabang-plan.js';
import { THAMRIN_CFD_SHOWCASE_CURATION } from '../src/world/landmarks/thamrin-cfd-showcase.js';
import { THAMRIN_PRECINCT_CURATION } from '../src/world/landmarks/thamrin-precinct-detail.js';

test('MaxOne appears on Agus Salim 24, not the separate shop row', () => {
  assert.equal(THAMRIN_PRECINCT_CURATION.w487355454.t, 'hotel');
  assert.match(THAMRIN_PRECINCT_CURATION.w487355454.n, /MaxOne/);
  assert.equal(SABANG_CURATION.w483591574.t, 'commercial');
  assert.doesNotMatch(SABANG_CURATION.w483591574.n, /MaxOne/i);
});

const directory = JSON.parse(readFileSync('sites/retail-directory.json'));
const ids = new Set([...directory.branches, ...directory.directory].map(r => r.host).filter(Boolean));
function pip(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
for (const atlas of ['jakpus', 'jakpus-canonical']) {
  test(`${atlas}: Amaris is one verified indoor tenant, not a second hotel shell`, () => {
    const world = JSON.parse(gunzipSync(readFileSync(`public/data/${atlas}.json.gz`)));
    const q = world[0].q;
    const parsed = world.filter(r => r.k === 'b' && ids.has(r.id)).map(r => {
      const ring = Array.from({ length: r.r[0].length / 2 }, (_, i) => [r.r[0][i * 2] * q, r.r[0][i * 2 + 1] * q]);
      const curId = r.id === 'w155111929' ? { n: "McDonald's Thamrin Jaya" } : THAMRIN_CFD_SHOWCASE_CURATION[r.id];
      return { r, ring, A: 5000, effH: r.h, curId, isCuratedIdentity: !!curId, ...bounds(ring) };
    });
    const raw = [world[0], ...world.filter(r => r.k === 'poi')];
    const host = parsed.find(b => b.r.id === 'w121706055').r;
    const orig = { ring: JSON.stringify(host.r), type: host.t, height: host.h };
    compileRetail(raw, parsed, buildSiteIndex(raw, parsed), pip);
    const { interior, name, street, directory: tenants } = host.retail;
    assert.equal(interior, true);
    assert.equal(name, undefined);
    assert.equal(street, undefined);
    const amaris = tenants.filter(t => t.name === 'Amaris Hotel Thamrin City');
    assert.equal(amaris.length, 1);
    assert.deepEqual([amaris[0].host, amaris[0].verified, amaris[0].floor, amaris[0].zone], ['w121706055', true, '6', 'Blok HT No.1']);
    assert.deepEqual({ ring: JSON.stringify(host.r), type: host.t, height: host.h }, orig);
  });
}
