import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { GUNAWARMAN_CORNERS_CURATION as owners } from '../src/world/landmarks/gunawarman-corners-plan.js';
import { buildGunawarmanCorners } from '../src/world/landmarks/gunawarman-corners.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
const mats=Object.fromEntries('paver steel slate cream wood glass sand soil stone red brick gold silver tile dark'.split(' ').map(k=>[k,k]));
test('Gunawarman: old clinic name is not presented as a verified tenant',()=>{
  assert.ok(!/Prodia/i.test(owners.w427926265.n));
  assert.equal(owners.w528332315.st,3);
  assert.equal(owners.w427926265.n,'Technogym Jakarta');
  assert.equal(owners.w427926265.st,3);
  assert.equal(owners.w528332471.n,'FOOGU Bar');
  assert.equal(owners.w318794663.n,'KFC Gunawarman');
});
for (const suffix of ['','-canonical']) test('Gunawarman signed corners and Ciawi I service edge '+suffix,async t=>{
  const world=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*world[0].q,a[i*2+1]*world[0].q]);
  const near=pts=>pts.some(([x,z])=>x>-2300&&x<-2130&&z>5690&&z<6170);
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const roads=world.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p))).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  ctx.roadIntel=intel;
  const plans=new Map();
  ctx.onGunawarmanContext=plan=>{
    assert.ok(!plans.has(plan.id),plan.id);
    plans.set(plan.id,plan);
  };
  const publicIntel=createRoadCorridorIndex(roads.filter(r=>r.r.c!=='service'));
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:12});
  const bld=new Map(world.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const called=new Set(), conflicts=new Set();
  const cfgs=['shrub','shrubPucuk'].map(key=>({key}));
  const intake=createLateShrubIntake({cells:[],cfgs,cellSize:280});
  let total=0,minimum=Infinity,publicMin=Infinity;
  ctx.streetStreamer={enqueueShrubs(k,rows){
    assert.equal(intake.enqueue(k,rows),rows.length);
    for (const [x,y,z] of rows){
      assert.ok(y>.4 && gap(x,z)>1.9);
      for(const [other,r] of bld) if(pointInRing(x,z,r)) conflicts.add('plant vs '+other);
    }
  }};
  ctx.LMK={};
  ctx.addDet=(id,emit)=>{
    assert.ok(!called.has(id) && bld.has(id) && owners[id].own,id);called.add(id);
    const fid=called.size,ring=bld.get(id),before=structuredClone(ring);
    const neighbours=[...bld].filter(([j,p])=>j!==id&&p.some(([x,z])=>Math.hypot(x-ring[0][0],z-ring[0][1])<70));
    let high=-Infinity,low=Infinity,tightest=Infinity,street=Infinity;
    const roles=new Set();
    ctx.LMK.put=(mat,g,feature,info)=>{
      assert.equal(feature,fid);assert.ok(mat);assert.equal(info.owner,id);
      roles.add(info.role);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));total+=(g.index?.count??p.count)/3;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        high=Math.max(high,y);low=Math.min(low,y);tightest=Math.min(tightest,gap(x,z));
        const clear=publicIntel.minGroundEdgeClearance(x,z,{maxDist:12});
        if(info.role==='walk-link'){
          assert.equal(id,'w528332471');
          assert.ok(clear>.24 && z>=6089.03 && z<6091.1, 'FOOGU must stop on its side of Ciawi I: '+[clear,x,z]);
          if(z<6089.1 && y>0)assert.ok(Math.abs(y-.46)<.001);
        } else street=Math.min(street,clear);
        for(const [other,r] of neighbours) if(pointInRing(x,z,r)) conflicts.add(id+' vs '+other+' '+info.role);
      }
      g.dispose();
    };
    emit({fid,ring});
    assert.deepEqual(ring,before);
    assert.ok(roles.has('entry')&&roles.has('roof')&&roles.has('approach'),id);
    if(id==='w318794663')assert.ok(roles.has('bay')&&roles.has('balcony')&&roles.has('sign'));
    if(id==='w528351516')assert.ok(roles.has('screen')&&roles.has('marker')&&roles.has('sign'));
    if(id==='w528332315')assert.ok(roles.has('arches')&&roles.has('sign'));
    if(Math.abs(high-owners[id].h)>.012||Math.abs(low+.15)>.005)conflicts.add(id+' height '+[low,high]);
    if(tightest<.12||street<2.099)conflicts.add(id+' road '+[tightest,street]);
    minimum=Math.min(minimum,tightest);publicMin=Math.min(publicMin,street);
  };
  buildGunawarmanCorners(ctx,mats);
  assert.equal(called.size,Object.keys(owners).length);
  t.diagnostic(JSON.stringify({total,minimum,publicMin,plants:intake.stats().curatedShrubs}));
  const has=(id,kind)=>plans.get(id).items.some(i=>i.kind===kind);
  const [lon,lat,kx,kz]=world[0].o;
  const pin=(id,north,east)=>assert.ok(pointInRing((east-lon)*kx,(lat-north)*kz,bld.get(id)),id);
  for(const [id,plan] of plans){
    assert.ok(has(id,'threshold'),id+' needs a clear landing');
    assert.ok(plan.roadId,id+' needs a street');
  }
  t.diagnostic(plans.size+' frontages; '+[...plans.values()].reduce((n,p)=>n+p.items.length,0)+' context items');
  pin('w528332471',-6.2388117,106.8074597); // ISMAYA link, lane behind No.77
  pin('w528332249',-6.2388261,106.8069239); // operator pin, no second street sign
  assert.equal(plans.size,4);
  assert.ok(!plans.has('w528332249') && !plans.has('w427926265'));
  assert.equal(plans.get('w528332471').roadId,'w28378007');
  assert.equal(plans.get('w318794663').roadId,'w802380415');
  assert.ok(has('w528332471','host') && has('w528351516','garden'));
  assert.ok(!has('w528332315','table') && !has('w528332315','sign'));
  assert.deepEqual([...conflicts],[]);
  assert.ok(total<12500&&intake.stats().curatedShrubs>38);
});
