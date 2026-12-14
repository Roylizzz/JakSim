import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { SCBD_OUTER_DISTRICT_CURATION as outer } from '../src/world/landmarks/scbd-outer-district-plan.js';
import { SENOPATI_SOUTH_CURATION as south } from '../src/world/landmarks/senopati-south-plan.js';
import { buildSenopatiSouth } from '../src/world/landmarks/senopati-south.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';

const arms=[['w498495094',outer.w498495094.h]]; // Daksa L is covered in balitung-park.test.mjs.
const materials=Object.fromEntries('stone cream sand concrete tile dark steel wood glass slate soil clay'.split(' ').map(k=>[k,k]));
test('Belitung I keeps the eight matched two-level footprints tenant-neutral',()=>{
  const facts=JSON.parse(gunzipSync(readFileSync(new URL('../public/data/overture-enrichment.json.gz',import.meta.url)))).byId;
  const hosts=Object.entries(south).filter(([,r])=>r.n==='Bangunan Jl. Belitung I');
  assert.equal(hosts.length,8);
  for(const [id,r] of hosts) {
    assert.equal(r.st,2);
    assert.equal(facts[id]?.fl,r.st);
    assert.ok(!facts[id]?.n && !outer[id]);
  }
});

for(const atlas of ['world','world-canonical']) test('Belitung I thresholds and Daksa courtyards: '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2460&&x<-1910&&z>5100&&z<5430);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:6});
  const bld=new Map(data.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const called=new Set(), conflicts=new Set();
  const cfgs=['shrub','shrubPucuk'].map(key=>({key}));
  const intake=createLateShrubIntake({cells:[],cfgs,cellSize:280});
  let triangles=0,tightest=Infinity,groups=0;
  ctx.streetStreamer={enqueueShrubs(key,rows){
    groups++;
    assert.equal(intake.enqueue(key,rows),rows.length);
    for(const [x,y,z] of rows) {
      if(!(y>.4 && gap(x,z)>1.8)) conflicts.add('plant in road '+[x,z,gap(x,z)]);
      for(const [other,r] of bld) if(pointInRing(x,z,r)) conflicts.add('plant vs '+other+' '+x+' '+z);
    }
  }};
  ctx.LMK={};
  ctx.addDet=(id,emit)=>{
    assert.ok(!called.has(id) && bld.has(id) && !!outer[id]?.own!==!!south[id]?.own);
    called.add(id);
    const fid=4500+called.size, ring=bld.get(id), before=structuredClone(ring);
    let high=-Infinity,low=Infinity,clear=Infinity;
    const neighbours=[...bld].filter(([other,r])=>other!==id && r.some(([x,z])=>Math.hypot(x-ring[0][0],z-ring[0][1])<110));
    let approach;
    ctx.LMK.put=(mat,g,owner)=>{
      assert.equal(owner,fid);
      assert.ok(mat);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(id.startsWith('w124') && mat==='concrete' && g.type==='ExtrudeGeometry'){
        approach=g.parameters.shapes.getPoints().map(v=>[v.x,-v.y]);
      }
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        high=Math.max(high,y);low=Math.min(low,y);
        clear=Math.min(clear,gap(x,z));
        if(approach && (mat==='soil'||mat==='stone') && pointInRing(x,z,approach))
          conflicts.add(id+' planter crosses approach');
        for(const [other,r] of neighbours) if(pointInRing(x,z,r)) conflicts.add(id+' vs '+other+' '+mat+' '+x.toFixed(1)+' '+z.toFixed(1));
      }
      g.dispose();
    };
    emit({fid,ring});
    assert.deepEqual(ring,before);
    const expected=(south[id]||outer[id]).h;
    if (Math.abs(low+.15)>.005 || Math.abs(high-expected)>.025) conflicts.add(id+' y '+low+'..'+high+' expected '+expected);
    if(clear<.88) conflicts.add(id+' curb gap '+clear);
    tightest=Math.min(tightest,clear);
  };
  buildSenopatiSouth(ctx,arms,materials);
  assert.equal(called.size,11);
  assert.equal(groups,1);
  t.diagnostic(triangles+' triangles; narrowest sample '+tightest.toFixed(2)+' m; '+intake.stats().curatedShrubs+' plants');
  assert.deepEqual([...conflicts],[]);
  assert.ok(intake.stats().curatedShrubs>=45);
  assert.ok(triangles<12000);
});
