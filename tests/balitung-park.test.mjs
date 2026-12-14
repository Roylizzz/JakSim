import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { SCBD_OUTER_DISTRICT_CURATION as outer } from '../src/world/landmarks/scbd-outer-district-plan.js';
import { buildBalitungPark } from '../src/world/landmarks/balitung-park.js';
import { isBalitungCourtGapfill } from '../src/world/landmarks/balitung-park-plan.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';

const id='w498495093';
const materials=Object.fromEntries('stone cream sand concrete dark steel wood teak bronze glass slate soil paver water'.split(' ').map(k=>[k,k]));

for(const atlas of ['world','world-canonical']) test('Daksa: private court, roof elbow and street entries: '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2390&&x<-2170&&z>5150&&z<5400);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:8});
  const skipped=data.filter(isBalitungCourtGapfill);
  assert.deepEqual(skipped.map(r=>r.id).sort(),['ov_844566808e','ov_b3e2a97a7f']);
  for(const r of skipped) {
    assert.ok(!isBalitungCourtGapfill({...r,heightSource:'survey'}));
    assert.ok(!isBalitungCourtGapfill({...r,n:'New building'}));
    assert.ok(!isBalitungCourtGapfill({...r,prov:{source:'overture',osmSourceId:'w2'}}));
    const p=xy(r.r[0]), cx=p.reduce((s,v)=>s+v[0],0)/p.length, cz=p.reduce((s,v)=>s+v[1],0)/p.length;
    assert.ok(data.some(a=>a.k==='a'&&['w538876317','w711024343'].includes(a.id)&&pointInRing(cx,cz,xy(a.r[0]))));
  }
  const bld=new Map(data.filter(r=>r.k==='b'&&!isBalitungCourtGapfill(r)&&near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const ring=bld.get(id), canonical=structuredClone(ring);
  const conflicts=new Set(), cfgs=['shrub','shrubPucuk'].map(key=>({key}));
  const intake=createLateShrubIntake({cells:[],cfgs,cellSize:280});
  let low=Infinity, high=-Infinity, clear=Infinity, triangles=0, roofArea=0;
  const check=(x,z,role,margin)=>{
    const distance=gap(x,z);
    clear=Math.min(clear,distance);
    if(distance<margin) conflicts.add(role+' road gap '+[x,z,distance]);
    for (const [host,r] of bld) {
      if (role==='mesh' && host===id) continue;
      if (pointInRing(x,z,r)) conflicts.add(role+' vs '+host+' at '+[x,z]);
    }
  };
  ctx.streetStreamer={enqueueShrubs(key,rows){
    assert.equal(intake.enqueue(key,rows),rows.length);
    for(const [x,,z] of rows) check(x,z,'hedge',1.8);
  }};
  const surfaces=[];
  const LMK={put(mat,g,owner){
    assert.equal(owner,45);
    assert.ok(mat);
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    triangles+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      high=Math.max(high,y); low=Math.min(low,y);
      check(x,z,'mesh',.72);
      if(x>-2224 && x<-2214 && Math.abs(z-5293.8)<1.04 && y>.64 && y<2.64)
        conflicts.add('obstructed walk: '+mat+' '+[x,y,z]);
    }
    const index=i=>g.index?g.index.getX(i):i;
    for(let i=0;i<(g.index?.count??p.count);i+=3) {
      const tri=[i,i+1,i+2].map(index), xz=tri.map(j=>[p.getX(j),p.getZ(j)]);
      const [[x,z],[a,b],[c,d]]=xz;
      const area=Math.abs((x-a)*(z-d)-(x-c)*(z-b))/2;
      if(area<.00001)continue;
      if(mat==='dark') {
        roofArea+=area;
        assert.ok(pointInRing((x+a+c)/3,(z+b+d)/3,ring));
      }
      if(tri.every(j=>p.getY(j)<.601 && p.getY(j)>.3))
        surfaces.push({mat,y:p.getY(tri[0]),xz});
    }
    g.dispose();
  }};
  const attach=(key,fn)=>{ assert.equal(key,id); fn({ring,fid:45}); };
  buildBalitungPark(ctx,LMK,ctx.LK,attach,materials,{id});
  assert.deepEqual(ring,canonical);
  assert.ok(outer[id].own);
  assert.ok(Math.abs(low+.15)<.005 && Math.abs(high-outer[id].h)<.01);
  assert.ok(Math.abs(roofArea-1170)<1,'roof must cover actual L, not bounding rectangle: '+roofArea);
  for(const [x,z] of ctx.state.EXTRA_TREES) {
    check(x,z,'tree',1.85);
    assert.ok(!ctx.CUSTOM_NO_TREE_RECTS.some(([a,b,c,d])=>a<=x&&x<=b&&c<=z&&z<=d),'tree culled '+[x,z]);
    assert.ok(!surfaces.some(s=>pointInRing(x,z,s.xz)),'tree on paving '+[x,z]);
  }
  const supported=(x,z,name,y)=>assert.ok(surfaces.some(s=>s.mat===name && Math.abs(s.y-y)<.01 && pointInRing(x,z,s.xz)), 'missing '+[name,y,x,z]);
  supported(-2310.42,5253.76,'water',.42);
  for(const [x,z] of [[-2281.8,5264.5],[-2266.5,5269.25]]) supported(x,z,'stone',.425);
  assert.ok(ctx.state.EXTRA_TREES.length>=15);
  assert.ok(intake.stats().curatedShrubs>=55);
  assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.length,1);
  for(const v of ctx.WORLD_ANCHORS.parkedVehicles) {
    const f=ctx.LK.frame(v.x,v.z,-v.yaw);
    for(const [x,z] of ctx.LK.rect(f,-2.4,2.4,-.99,.99)) {
      check(x,z,'parked',.94);
      supported(x,z,'stone',v.y);
    }
  }
  const north=roads.find(({r})=>r.id==='w1047091107').pl;
  for(const s of [106.7,111,113.92,115,119]) {
    const [x,z,tx,tz]=north.at(s);
    supported(x-tz*3.065,z+tx*3.065,'stone',.38);
  }
  for(let x=-2214.55;x>-2225.22;x-=.25) supported(x,5293.7,'paver',.56);
  t.diagnostic(triangles+' triangles; narrowest sample '+clear.toFixed(2)+' m; '+ctx.state.EXTRA_TREES.length+' trees, '+intake.stats().curatedShrubs+' shrubs');
  assert.deepEqual([...conflicts],[]);
  assert.ok(triangles<4600);
});
