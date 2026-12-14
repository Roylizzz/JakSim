import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { CellGeometryBuilder, preparePrimitiveTemplates } from '../src/world/buildings/place-streamer.js';
import { MAT_ROLE, roleToByte } from '../src/world/arch/material-roles.js';

test('worker and synchronous fallback preserve attribute bytes, bounds and ownership', async () => {
  let reply;
  globalThis.self = { postMessage(value, transfer) { reply = structuredClone(value, { transfer }); } };
  try {
    await import('../src/workers/geo-pack.worker.js');
    const pre = preparePrimitiveTemplates({ cube: new THREE.BoxGeometry() }, {}, new Set(['cube']), {}, { tier: 1 });
    self.onmessage({ data: { op: 'initTemplates', templates: pre.list } });
    const digest = createHash('sha256');
    for (const count of [1, 99, 2731]) {
      const b = new CellGeometryBuilder(pre);
      const isMacro = count === 99;
      for (let i = 0; i < count; i++) {
        b.addPrim('cube', i * 11, -i, i, i / 17, 1, i % 5, -3, [1, (i % 10) / 10, 0.3]);
        const z = i % 2 ? 1 : -1;
        b.addSiteQuad(i, 0, i, z, i+1, z, i+1, 0, 1, 2, 3, [1, 0.5, 0], i % 5);
      }
      let disposed = 0;
      for (const g of [new THREE.BoxGeometry(), new THREE.BoxGeometry().toNonIndexed()]) {
        g.addEventListener('dispose', () => disposed++);
        b.addGeometry('conc', g, 0, 0, 0);
      }
      const q = b.queues[0];
      const geoItems = b.geoQueues[0].map(({ geo, ...it }) => ({
        ...it, nV: geo.attributes.position.count, posBuf: geo.attributes.position.array.buffer,
        nrmBuf: geo.attributes.normal.array.buffer, idxBuf: geo.index?.array.buffer,
      }));
      const bucket = { mi: 0, primBuf: q.data.buffer, primLen: q.len, geoItems,
        vTotal: q.vCount + b.geoVCount[0], iTotal: q.iCount + b.geoICount[0],
        defaultRoleB: roleToByte(MAT_ROLE.CONCRETE) };
      self.onmessage({ data: { op: 'packCell', buckets: [bucket], isMacro, siteBuf: b.siteData.buffer, siteLen: b.siteLen } });
      assert.ok(reply.ok, reply.error);
      const group = new THREE.Group();
      const mats = { conc: new THREE.MeshBasicMaterial(), siteSurf: new THREE.MeshBasicMaterial() };
      b.bakeMaterialStep(0, group, mats, null, { isMacro });
      b.bakeSiteSurfStep(group, mats, null, {});
      assert.equal(disposed, 2);
      const names = { position:'pos', normal:'nrm', color:'col', aOrigin:'orig', aModFade:'fade',
        aMatRole:'role', uv:'uv', aEdge:'edge', aTile:'tile', index:'idx' };
      for (const [i, packed] of [reply.matResults[0], reply.siteRes].entries()) {
        const g = group.children[i].geometry;
        assert.deepEqual(packed.sphere, [...g.boundingSphere.center.toArray(), g.boundingSphere.radius]);
        assert.equal(packed.idx32, g.index.array instanceof Uint32Array);
        for (const [key, attr] of Object.entries({ ...g.attributes, index: g.index })) {
          assert.deepEqual(attr.array.buffer, packed[names[key] + 'Buf']);
          digest.update(attr.array);
        }
      }
    }
    assert.equal(digest.digest('hex'), 'bd184b8cdbe04184762dfb7cc9f2bf1ad5c2f0acc8fb7aa5a0173c8328a3034e');
  } finally { delete globalThis.self; }
});
