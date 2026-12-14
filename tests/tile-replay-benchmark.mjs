// From repo root: node tests/tile-replay-benchmark.mjs
// Copy this harness to the baseline checkout for the identical run.
import { initMath } from '../src/core/math.js';
import { initFacadeModules } from '../src/world/buildings/facade-modules.js';
import { createBuildingReplay } from '../src/world/buildings/osm-buildings.js';
import { createTileStreamManager } from '../src/world/tile-stream-manager.js';

const ctx = { PARCEL_ASSETS_PROMISE: Promise.resolve(null) };
initMath(ctx);
initFacadeModules(ctx);
for (const n of [2000,10000]) {
  const rows = [];
  for (let i = 0; i < 12; i++) {
    const ops = [], sq = new Float32Array([0,0,10,0,10,8,0,8]);
    for (let j = 0; j < n; j++) ops.push([0,j,0,0,0], [2,sq,0,12,[j,1,0,12],3,0]);
    let verts;
    const calls = [];
    const manager = createTileStreamManager(ctx);
    manager.enqueueTask('T', 0, 0, 300, createBuildingReplay(ops,ctx.GB,{},{},g => verts = g.attributes.position.count,() => {}));
    while (manager.pendingCount) {
      const t = performance.now();
      manager.pump(0,0,0.8);
      calls.push(performance.now()-t);
    }
    if (verts !== n*24) throw Error('bad count');
    if (i >= 2) rows.push([calls.length, Math.max(...calls), calls.at(-1), calls.reduce((a,b) => a+b)].map(x => +x.toFixed(3)));
  }
  console.log(n, JSON.stringify(rows));
}
