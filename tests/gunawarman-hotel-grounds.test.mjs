import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import { initMath } from '../src/core/math.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { GUNAWARMAN_HOTEL as S, buildTheGunawarman } from '../src/world/landmarks/the-gunawarman.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';

const materials = Object.fromEntries('stone stoneDark brick cream glass glassRoof steel metal wood gold lamp soil roof paving leaf paver'
  .split(' ').map(key=>[key,key]));
const near = (a,b) => Math.abs(a-b)<.003;

for (const atlas of ['world','world-canonical']) test('Gunawarman entry, Sofia stair and green perimeter: '+atlas, async t=>{
  const data=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const local=pts=>pts.some(([x,z])=>Math.hypot(x-S.cx,z-S.cz)<95);
  const shrubs=[];
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m,
    streetStreamer:{enqueueShrubs:(id,rows)=>shrubs.push(...rows)}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const F=ctx.LK.frame(S.cx,S.cz,S.ang);
  const uv=(x,z)=>[F.u,F.v].map(([dx,dz])=>dx*(x-S.cx)+dz*(z-S.cz));
  ctx.ROADS=data.filter(r=>r.k==='r'&&!r.y&&local(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=createRoadCorridorIndex(ctx.ROADS);
  const solids=data.filter(r=>r.k==='b'&&local(xy(r.r[0]))).map(r=>xy(r.r[0]));
  const parts=[];
  let tris=0;
  const builder={put(mat,g,id,meta){
    assert.ok(mat&&id===71);
    const p=g.attributes.position;
    tris+=(g.index?.count??p.count)/3;
    if (meta) {
      const vu=[],vv=[],vy=[];
      for(let i=0;i<p.count;i++){
        const [u,v]=uv(p.getX(i),p.getZ(i));
        vu.push(u); vv.push(v-S.main.v1); vy.push(p.getY(i));
      }
      parts.push({role:meta.role,u0:Math.min(...vu),u1:Math.max(...vu),v0:Math.min(...vv),v1:Math.max(...vv),
        low:Math.min(...vy),high:Math.max(...vy)});
    }
    g.dispose();
  }};
  buildTheGunawarman(ctx,builder,ctx.LK,materials,71);
  const roles=role=>parts.filter(p=>p.role===role);
  const [apron]=roles('forecourt'), [ramp]=roles('ramp'), [landing]=roles('landing');
  assert.ok(near((apron.u1+apron.u0)/2,-9)&&near(apron.v1,8.663));
  assert.ok(near((landing.u1+landing.u0)/2,-15)&&near(landing.high,S.yGF));
  assert.ok(near(landing.u1,ramp.u0)&&near(ramp.high,S.yGF));
  assert.equal(roles('double-door').length,2);
  const y=roles('riser').map(p=>p.high);
  for(let i=0;i<y.length;i++) assert.ok(near(y[i],S.yGF-(i+1)*(S.yGF-.56)/5));
  const [stair]=roles('spiral');
  assert.ok(near(stair.high+.042,S.yUp+S.floorH));
  const bridges=roles('bridge');
  assert.deepEqual(bridges.map(p=>+p.high.toFixed(2)),[S.yUp,S.yUp+S.floorH]);
  assert.ok(bridges.every(p=>p.v0<stair.v1&&p.v1>-15));
  assert.equal(roles('bistro').length,4);
  assert.equal(roles('directory').length,1);
  assert.equal(roles('pavilion').length,1);
  const parked=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.equal(parked.length,2);
  for(const {x,z,y,kind} of parked) {
    const [u,v]=uv(x,z);
    assert.equal(kind,'moto');
    assert.ok(roles('apron').some(p=>near(p.high,y)&&u>p.u0+.51&&u<p.u1-.51&&
      v-S.main.v1>p.v0+1.1&&v-S.main.v1<p.v1-1.1));
  }
  const trees=ctx.state.EXTRA_TREES;
  assert.ok(trees.length>=6);
  for (const [x,z,,,pad,mode] of trees) {
    assert.ok(pad>0 && mode!==3);
    assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:40})>2.1);
    assert.ok(!solids.some(r=>pointInRing(x,z,r)));
    const [x0,x1,z0,z1]=S.noTreeRect;
    assert.ok(x<x0||x>x1||z<z0||z>z1);
  }
  assert.ok(shrubs.length>30);
  assert.ok(tris<16500);
  t.diagnostic(tris+' hotel triangles, '+trees.length+' native tree candidates, '+shrubs.length+' shrubs');
});

