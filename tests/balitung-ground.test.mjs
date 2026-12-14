import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBalitungGround} from '../src/world/landmarks/balitung-ground.js';
import {buildTheGunawarman} from '../src/world/landmarks/the-gunawarman.js';
import {createLateShrubIntake} from '../src/world/vegetation/late-shrub-intake.js';
import { BALITUNG_GROUND_CURATION as plan } from '../src/world/landmarks/balitung-ground-plan.js';
import { BALITUNG_GROUND_GATES as gates } from '../src/world/streetscape/balitung-verges.js';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const m=Object.fromEntries('stone stoneDark brick cream glass glassRoof steel metal wood gold lamp soil roof paving slate dark sand tile concrete paver'
  .split(' ').map(name=>[name,name]));

test('Street owners retain known levels; neutral back gates do not duplicate businesses',()=>{
  const facts=JSON.parse(gunzipSync(readFileSync('public/data/overture-enrichment.json.gz'))).byId;
  assert.equal(Object.keys(plan).length,28);
  assert.equal(gates.length,28);
  assert.equal(gates.filter(a=>a[2]>0).length,9);
  for(const [id,host] of Object.entries(plan)) {
    assert.ok(host.own);
    if (facts[id]?.fl) assert.equal(host.st,facts[id].fl,id);
    if (id!=='w124075567') assert.match(host.n,/^Bangunan Jl\./);
  }
  assert.equal(plan.w124075567.n,'Balitung Breeze');
});

for (const atlas of ['world','world-canonical']) test('Balitung linked frontages and hotel grade: '+atlas,async t=>{

  const data=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2260&&x<-1910&&z>5150&&z<5470);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:25});
  const bld=new Map(data.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  ctx.ROADS=roads;
  const suppressed=new Set(['w124080177','w124080180','w124080185','w124080289','w124080294']);
  const cfgs=['shrub','shrubPucuk'].map(key=>({key}));
  const intake=createLateShrubIntake({cells:[],cfgs,cellSize:280});
  const conflicts=new Set();
  let groups=0,plants=0,triangles=0,low=Infinity;
  ctx.streetStreamer={enqueueShrubs(key,rows){
    assert.equal(intake.enqueue(key,rows),rows.length,key);
    groups++; plants+=rows.length;
    for(const [x,y,z] of rows) {
      assert.ok(gap(x,z)>1.8 && y>.42);
      for(const [other,r] of bld)
        if(pointInRing(x,z,r)) conflicts.add(key+' shrub vs '+other);
    }
  }};
  const called=new Set(),LMK={};
  const visit=(id,emit)=>{
    const hotel=id==='w124080185', ring=bld.get(id), fid=700+called.size;
    assert.ok(ring && !called.has(id),id);
    const [x,z,half]=hotel ? [-2203.9,5298.15,3.3] : gates[Object.keys(plan).indexOf(id)];
    called.add(id);
    const neighbours=[...bld].filter(([other,r])=>other!==id && !(hotel&&suppressed.has(other))
      && r.some(([px,pz])=>Math.hypot(px-x,pz-z)<66));
    let high=-Infinity, gateDist=Infinity, min=Infinity;
    const roles=new Set();
    LMK.put=(mat,g,owner,meta)=>{
      assert.ok(mat && owner===fid);
      assert.notEqual(g.type,'SphereGeometry');
      const p=g.attributes.position,role=meta?.role;
      assert.ok(p.array.every(Number.isFinite));
      if(role) roles.add(role);
      triangles+=(g.index?.count??p.count)/3;
      for(let i=0;i<p.count;i++){
        const px=p.getX(i),y=p.getY(i),pz=p.getZ(i);
        if(role==='approach'||role==='forecourt'){
          if(Math.abs(y-(hotel ? .56 : half>0 ? .38 : .46))<.001)
            gateDist=Math.min(gateDist,Math.hypot(px-x,pz-z));
        }
        if(!hotel||meta) min=Math.min(min,gap(px,pz));
        high=Math.max(high,y);
        for(const [other,r] of neighbours) if(pointInRing(px,pz,r)) conflicts.add(id+' '+(role||mat)+' vs '+other);
      }
      g.dispose();
    };
    emit({ring,fid});
    assert.ok(Math.abs(gateDist-Math.abs(half))<.12,id+' disconnected '+gateDist);
    assert.ok(min>(hotel ? 2.098 : half>0 ? .768 : .898),id+' over asphalt edge '+min);
    if(hotel) {
      for(const r of ['valet','forecourt','service','low-roof','passage']) assert.ok(roles.has(r),r);
    } else {
      low=Math.min(low,min);
      for(const r of ['approach','entry','glazing','roof','sill','hood']) assert.ok(roles.has(r),id+' '+r);
      assert.equal(roles.has('carport'),half>0,id);
      assert.ok(Math.abs(high-plan[id].h)<.01,id+' roof '+high);
    }
  };
  buildBalitungGround(ctx,LMK,ctx.LK,visit,m);
  assert.ok(triangles<18000);
  visit('w124080185',({fid})=>buildTheGunawarman(ctx,LMK,ctx.LK,m,fid));
  assert.equal(called.size,29);
  assert.equal(groups,2);
  assert.ok(plants>190 && plants<=280);
  assert.equal(ctx.CUSTOM_STERILE_RECTS.length,29);
  assert.deepEqual([...conflicts],[]);
  t.diagnostic(triangles+' triangles incl. hotel; '+plants+' shrub requests; '+low.toFixed(3)+' m narrowest road clearance');
});

