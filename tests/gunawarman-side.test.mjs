import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {GUNAWARMAN_SIDE_CURATION as plan} from '../src/world/landmarks/gunawarman-side-plan.js';
import {buildGunawarmanSide} from '../src/world/landmarks/gunawarman-side.js';
import {SCBD_OUTER_DISTRICT_CURATION as existing} from '../src/world/landmarks/scbd-outer-district-plan.js';
import {GUNAWARMAN_PIN_EVIDENCE as pins} from '../src/data/place-pins.js';
import {pointInRing} from '../src/world/arch/tectonic-kernel.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {createLateShrubIntake} from '../src/world/vegetation/late-shrub-intake.js';

const mats=Object.fromEntries('stone cream sand concrete tile dark steel wood glass slate soil clay navy'.split(' ').map(k=>[k,k]));
test('Taman Gunawarman keeps the actual public pins; no extra active Soulfood, Blink or unproven tenants',()=>{
  for (const id of ['w528351499','w528351628','w528351610'])assert.equal(plan[id].n,pins[id][0]);
  assert.equal(plan.w124075568.st,2);
  assert.ok(!Object.values(plan).some(r=>/Soulfood|Blink/i.test(r.n)));
  assert.equal(Object.keys(plan).length,26);
  assert.equal(plan.w393320622.n, pins.w393320622[0]);
  assert.equal(plan.w528351583.n,'SUARA Restaurant');
  assert.equal(plan.w528332401.n,'Waras Ciragil');
  assert.equal(plan.w528351548.n,'Straw & Brew');
  assert.equal(Object.values(plan).filter(p=>p.n==='Straw & Brew').length,1);
});
for(const atlas of ['world','world-canonical'])test('Taman Gunawarman approach clearances, adjacent roofs and planting: '+atlas,async t=>{
  const d=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=d[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2400&&x<-1920&&z>5350&&z<6130);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const roads=d.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p))).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  ctx.roadIntel=intel;
  const contexts=new Map(), emitted=new Set();
  ctx.onGunawarmanContext=p=>contexts.set(p.id,p);
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:6});
  const bld=new Map(d.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const origin=d[0].o;
  for(const [id,lat,lon] of [['w528351499',-6.2345771,106.8072175],['w528351628',-6.233651,106.807215],
    ['w528351548',-6.2353253,106.8089192],['w528332401',-6.2372137,106.8088474],
    ['w393320621',-6.2374368,106.8088846],['w393320622',-6.2380914,106.808936]]) {
    assert.ok(pointInRing((lon-origin[0])*origin[2],(origin[1]-lat)*origin[3],bld.get(id)),id+' place pin missed the host');
  }
  const called=new Set(),conflicts=new Set();
  let triangles=0,tightest=Infinity;
  const cfgs=['shrub','shrubPucuk'].map(key=>({key}));
  const intake=createLateShrubIntake({cells:[],cfgs,cellSize:280});
  ctx.streetStreamer={enqueueShrubs(key,rows){
    assert.equal(intake.enqueue(key,rows),rows.length);
    for(const [x,y,z] of rows){
      if(y<.7||gap(x,z)<1.65)conflicts.add('plant road '+[x,z]);
      for(const [other,r] of bld)if(pointInRing(x,z,r))conflicts.add('plant in '+other+' '+x+' '+z);
    }
  }};
  ctx.LMK={};
  ctx.addDet=(id,make)=>{
    assert.ok(plan[id].own&&!existing[id]?.own&&!called.has(id)&&bld.has(id),id);
    called.add(id);
    const fid=4500+called.size,ring=bld.get(id),before=structuredClone(ring);
    let low=Infinity,high=-Infinity,clear=Infinity,openSigns=0;
    const others=[...bld].filter(([other,r])=>other!==id&&r.some(([x,z])=>Math.hypot(x-ring[0][0],z-ring[0][1])<95));
    ctx.LMK.put=(mat,g,owner,info)=>{
      if (info?.role?.startsWith('context-')) {
        assert.equal(info.owner,id);
        emitted.add(id+':'+info.role.slice(8));
      }
      assert.equal(owner,fid);
      assert.ok(mat&&g.attributes.position.array.every(Number.isFinite));
      const p=g.attributes.position;
      triangles+=(g.index?.count??p.count)/3;
      if(id==='w528351499'&&g.type==='ExtrudeGeometry'&&mat==='steel'&&g.parameters.shapes.holes?.length) openSigns++;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        low=Math.min(low,y);high=Math.max(high,y);clear=Math.min(clear,gap(x,z));
        for(const [other,r] of others)if(pointInRing(x,z,r))conflicts.add(id+' vs '+other+' '+mat);
      }
      g.dispose();
    };
    make({ring,fid});
    if(id==='w528351499')assert.equal(openSigns,2);
    assert.deepEqual(ring,before);
    if(Math.abs(low+.15)>.005||Math.abs(high-plan[id].h)>.05)conflicts.add(id+' height '+low+' to '+high);
    if(clear<.81)conflicts.add(id+' curb '+clear);
    tightest=Math.min(tightest,clear);
  };
  buildGunawarmanSide(ctx,mats);
  t.diagnostic(triangles+' triangles; narrowest sample '+tightest.toFixed(2)+' m; '+intake.stats().curatedShrubs+' plant requests');
  const contacts={
    w528351499:'w650420719',w528351583:'w652022277',w528351548:'w1111124544',
    w528351547:'w1111124544',w528332401:'w28194742',w393320621:'w95226492',
    w393320622:'w28194742',w498229925:'w18565483',
  };
  assert.equal(contexts.size,Object.keys(contacts).length);
  for(const [id,way] of Object.entries(contacts)){
    const c=contexts.get(id);
    assert.equal(c?.roadId,way,id+' landed on the wrong side street');
    assert.deepEqual(c.rejected,[],id+' has unusable patio space');
    assert.ok(c.items.some(i=>i.kind==='threshold'));
    for(const item of c.items) {
      assert.ok(emitted.has(id+':'+item.kind),id+' missing '+item.kind+' geometry');
      assert.notEqual(item.kind,'parking','pedestrian access is not a driveway');
    }
  }
  for(const id of ['w528351548','w393320621'])assert.equal(contexts.get(id).items.filter(i=>i.kind==='table').length,3);
  const c=contexts.get('w528351583');
  const x=(106.8078947-origin[0])*origin[2], z=(origin[1]+6.2341273)*origin[3];
  const [a,b]=c.frame.P(...c.door),[u,v]=c.frame.P(...c.walk);
  assert.ok(u<x && x<a && Math.abs(z-b)<.1 && Math.abs(z-v)<.1,'Suara pin not on west approach');
  assert.ok(!pointInRing(x,z,bld.get('w538876309')),'old Soulfood is not the booking pin');
  assert.equal(called.size,26);
  assert.deepEqual([...conflicts],[]);
  assert.ok(intake.stats().curatedShrubs>=206 && intake.stats().curatedShrubs<=256);
  assert.ok(triangles<26600);
});
