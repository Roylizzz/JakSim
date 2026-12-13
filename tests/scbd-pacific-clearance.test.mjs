import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initRoads } from '../src/world/roads.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createPacificLampGuard, clashesWithPacificArrival } from '../src/world/streetscape/pacific-clearance.js';

const ids = ['w1505405302','w1506002548','w1244589746'];

// Real road chainages, junction handling and final lamp dedup. Stub only
// rendering/batching so no desktop or GPU is required to reproduce the bug.
async function roadFixture(data, decode) {
  const inside = ([x,z]) => x > -2090 && x < -1820 && z > 4350 && z < 4710;
  const REC = { b:[], p:[], l:[], w:[], a:[], r:[] };
  const DX = {};
  for (const r of data) {
    if (r.k === 'r' && !r.y && decode(r.p).some(inside)) REC.r.push(r);
    if ((r.k === 'b' || r.k === 'p') && r.r?.[0] && decode(r.r[0]).some(inside)) REC[r.k].push(r);
    if (['sigMeta','xw','xwMeta','stop'].includes(r.k)) DX[r.k] = r;
  }
  const ctx = {
    Qd:data[0].q, pts2:decode, REC, DX, SX0:-2600, SX1:-1650, SZ0:4200, SZ1:5600,
    loaderSet(){}, tick0(){}, scene:new THREE.Scene(), CFG:{}, state:{}, PICK:[],
    patch:m=>m, groundMat:k=>k, WORLD_ANCHORS:{crosswalks:[]}, addFeat:(k,r)=>r.id??'',
    Buckets:class { add(){} flush(){return []} },
    GB:class { p=[]; slopedWall(){} box(){} },
    groundAttrs:g=>g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)),
    ribbon:()=>new THREE.BufferGeometry(),
  };
  initMath(ctx);
  const win = globalThis.window;
  globalThis.window = {};
  try { await initRoads(ctx); }
  finally { if (win === undefined) delete globalThis.window; else globalThis.window = win; }
  return ctx;
}

for (const suffix of ['', '-canonical']) test('Southway PJU stays clear of Pacific Place canopies '+suffix, async t => {
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q = data[0].q;
  const decode = p => Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const { ROADS, LAMPS } = await roadFixture(data, decode);
  const { r, pl } = ROADS.find(d=>d.r.id==='w650564059');
  const site = (s, side) => {
    const [x,z,tx,tz] = pl.at(s), offset = side * (r.w/2 + 1.4);
    return [x+tz*offset, z-tx*offset];
  };
  const kept = ([x,z]) => LAMPS.some(([lx,lz])=>Math.hypot(x-lx,z-lz)<.01);
  const records = ids.map(id=>data.find(r=>r.id===id));
  const rings = records.map(r=>decode(r.r[0]));
  const offender = site(44,-1);
  assert.ok(pointInRing(...offender, rings[1]));
  assert.ok(Math.abs(distToRingBoundary(...offender,rings[1])-1.884)<.01);
  assert.ok(!kept(offender), 'Southway mast pierced the east canopy at '+offender);
  assert.ok(kept(site(44,1)), 'opposite side must stay lit');
  assert.ok(kept(site(10,-1)), 'preceding lamp must stay');
  for (const [x,z] of LAMPS) {
    assert.ok(rings.every(ring=>!pointInRing(x,z,ring) && distToRingBoundary(x,z,ring)>.22));
  }
  const guard = createPacificLampGuard(decode);
  records.forEach(guard.register);
  const blocked = (x,z,yaw=0,tier=.5) => guard.blocks([x,z,9,yaw,tier]);
  assert.ok(blocked(-1959,4412), 'north is a part in canonical data');
  assert.ok(blocked(-2022,4540));
  assert.ok(!blocked(-1893,4525), 'preserve the notch in the east ring');
  assert.ok(blocked(-1885,4545,Math.PI,1), 'low inward-facing lamp arm clips glass');
  assert.ok(!blocked(-1885,4545,0,1), 'low outward-facing arm misses glass');
  assert.ok(!blocked(-1885,4545,Math.PI,.5), 'higher arm clears the fascia');
  t.diagnostic('Southway rejected '+offender.join(',')+'; '+LAMPS.length+' lamps retained in local fixture');
});

test('Pacific Place arrivals reject scatter only at occupied grade and respect scale', () => {
  const blocked = (kind,x,z,y=.2,scale=1) => clashesWithPacificArrival(kind,[x,y,z,0,scale,1,scale]);
  assert.ok(blocked('roadCar',-1955.4,4641));
  assert.ok(blocked('bench',-1892.29,4549-4.34));
  assert.ok(blocked('bin',-2018.99,4549+4.34));
  assert.ok(blocked('planter',-1970.4,4645.66));
  assert.ok(!blocked('shrub',-1970.4,4645.66,30));
  assert.ok(!blocked('grate',-1955.4,4641));
  assert.ok(!blocked('bollard',-1877,4545));
  assert.ok(!blocked('shrub',-1955.4,4652));
  assert.ok(blocked('shrub',-1955.4,4652,.2,1.8));
});
