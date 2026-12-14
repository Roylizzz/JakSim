// Copy into the baseline scripts/ directory too. Expose its private factory in memory.
import { registerHooks } from 'node:module';
import { initMath } from '../src/core/math.js';
import { initFacadeModules } from '../src/world/buildings/facade-modules.js';
import { Scene, MeshBasicMaterial } from 'three';
import assert from 'node:assert/strict';
registerHooks({ load(url,ctx,next) {
  const result = next(url,ctx);
  if (url.endsWith('/osm-buildings.js')) {
    const source = result.source.toString();
    if (source.includes('function _createMobileBldgStreamer('))
      return {...result,source:source+'\nexport { _createMobileBldgStreamer as createMobileBldgStreamer };'};
  }
  return result;
}});
const {createMobileBldgStreamer}=await import('../src/world/buildings/osm-buildings.js');
const ctx={state:{},PARCEL_ASSETS_PROMISE:Promise.resolve(null)};
initMath(ctx);initFacadeModules(ctx);
for(const width of [32,128,256]) {
  const chunks=[],REAL_BLDG=[];
  for(let i=0;i<width*width;i++){
    const tx=(i%width-width/2)*420,tz=(Math.floor(i/width)-width/2)*420;
    chunks.push({tx,tz,ops:[[2,new Float32Array([tx,tz,tx+10,tz,tx+10,tz+8,tx,tz+8]),0,12,[1,1,0,12],3,0]]});
  }
  const t=performance.now();
  const m=createMobileBldgStreamer({ctx,chunks,baseLoadR:1050,maxLoadR:1750,maxResident:15,
    bm:new MeshBasicMaterial(),scene:new Scene(),REAL_BLDG,GB:ctx.GB,kParapetGb:{},kHipGb:{},cx0:0,cz0:0,
    totalOps:chunks.length,cellSize:420,originX:-210,originZ:-210});
  const initMs=performance.now()-t;
  for(let i=0;i<300;i++)m.update(0,0,3,i);
  const expected=chunks.filter(c=>c.tx*c.tx+c.tz*c.tz<1050**2);
  assert.equal(REAL_BLDG.length,expected.length);
  assert.ok(expected.every(c=>c.mesh));
  const samples=[];
  for(let i=300;i<1300;i++){
    const start=performance.now();m.update(0,0,3,i);samples.push(performance.now()-start);
  }
  samples.sort((a,b)=>a-b);
  console.log(JSON.stringify({width,initMs,stats:m.getStats(),ms_p50_p95_p99_max:[499,949,989,999].map(i=>samples[i])}));
}
