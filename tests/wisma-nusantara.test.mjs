import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { buildWismaNusantara } from '../src/world/landmarks/wisma-nusantara.js';
import { THAMRIN_NINE_HI_CURATION } from '../src/world/landmarks/thamrin-nine-hi.js';

const id = 'w120691360';
const materials = Object.fromEntries('white metal glass roof stone dark pave light letters red'.split(' ').map(name=>[name,name]));
for (const suffix of ['', '-canonical']) test('Wisma Nusantara: Thamrin elevation, setbacks, link clearance '+suffix, async t => {
  const a = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz', import.meta.url))));
  const q = a[0].q;
  const points = r => Array.from({length:r.length/2}, (_,i)=>[r[i*2]*q, r[i*2+1]*q]);
  const hedges = [];
  const ctx = {REC:{b:[]}, state:{EXTRA_TREES:[]}, WORLD_ANCHORS:{}, patch:m=>m,
    streetStreamer:{enqueueShrubs:(_key,rows)=>hedges.push(...rows)}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  Object.assign(ctx,ctx.LK);
  ctx.FT[0] = {};
  const roads = a.filter(r=>r.k==='r' && !r.y && points(r.p).some(([x,z])=>x>-500 && x<-310 && z>1040 && z<1230))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),false))}));
  assert.ok(roads.some(({r})=>r.id==='w203858767') && roads.some(({r})=>r.id==='w121870912'));
  const index = createRoadCorridorIndex(roads);
  const ring = ctx.orient([points(a.find(r=>r.id===id).r[0])])[0];
  let high = 0, tris = 0, margin = 99, nearest, links = 0, grid = 0, letters = 0, wings = 0;
  const check = (x,z) => {
    const d = index.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:16});
    if (d<margin) { margin=d; nearest=[x,z]; }
  };
  ctx.LMK = { put(mat,g,fid) {
    assert.ok(mat); assert.equal(fid,0);
    g.computeBoundingBox();
    const {min,max} = g.boundingBox;
    high = Math.max(high,max.y);
    const p = g.attributes.position;
    const n = g.index?.count ?? p.count;
    tris += n/3;
    assert.ok(p.array.every(Number.isFinite));
    if (mat==='letters') {
      assert.ok(max.x < -445.5 && min.y > 5.4 && max.y < 6.8, 'raised street sign on canopy only');
      letters++;
    }
    if (mat==='glass' && min.z < 1111.51) {
      assert.ok(min.y>=5.39 && Math.abs(max.z-1126)<.01 && Math.abs(min.x+439.95)<.01, 'hotel lobby joint');
      links++;
    }
    if (mat==='glass' && min.y>11.4 && max.y>65 && max.y<100) wings++;
    if (mat==='metal' && min.x<-425 && min.x>-427 && max.y-min.y>101 && max.z-min.z<.22) grid++;
    for (let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if (y>11.56) assert.ok(pointInRing(x,z,ring),'tower outside atlas footprint '+[mat,x,y,z]);
      if (y>90) assert.ok(z>1130.5 && z<1147.5,'upper tower steps back north and south');
      if (y<5.05) check(x,z);
    }
    // The connector has ground-level supports on both sides of a service
    // road: vertex-only tests would pass a slab across the entire driveway.
    const at = i=>g.index ? g.index.getX(i) : i;
    if (min.y<5.05) for(let i=0;i<n;i+=3) for(let j=0;j<3;j++) {
      const a=at(i+j),b=at(i+(j+1)%3);
      if(Math.min(p.getY(a),p.getY(b))>=5.05) continue;
      const x=p.getX(a),z=p.getZ(a),dx=p.getX(b)-x,dz=p.getZ(b)-z;
      const steps=Math.ceil(Math.hypot(dx,dz)*2);
      for(let k=1;k<steps;k++) check(x+dx*k/steps,z+dz*k/steps);
    }
    g.dispose();
  }};
  buildWismaNusantara(ctx,{fid:0,ring},materials);
  for (const [x,z] of ctx.state.EXTRA_TREES) check(x,z);
  for (const [x,,z] of hedges) check(x,z);
  t.diagnostic(JSON.stringify({tris,high,links,wings,grid,letters,margin,nearest}));
  assert.ok(ctx.state.EXTRA_TREES.length>=4 && hedges.length>35);
  assert.ok(margin>.15,'road blocked at '+nearest);
  assert.equal(links,1);
  assert.equal(wings,2);
  assert.equal(grid,14,'13 glazed bays at west');
  assert.ok(letters>0);
  assert.ok(THAMRIN_NINE_HI_CURATION[id].own);
  assert.equal(high,THAMRIN_NINE_HI_CURATION[id].h);
  assert.equal(ctx.FT[0].top,high);
  for (const id of ['w203858783','w203858788']) assert.equal(a.find(r=>r.id===id).t,'fo');
});

test('No fictitious HI south parking slabs over wooded plots / Syahrir', () => {
  const source = readFileSync(new URL('../src/world/landmarks/thamrin-cfd-showcase.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/fillParkingLot\(\s*(?:-456,\s*-372,\s*1173|-366,\s*-280,\s*1166)/);
});
