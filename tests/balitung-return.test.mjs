import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { BALITUNG_DRIVES } from '../src/world/streetscape/balitung-verges.js';
import { buildBalitungReturn } from '../src/world/landmarks/balitung-return.js';
import { BALITUNG_RETURN_CURATION as plan } from '../src/world/landmarks/balitung-return-plan.js';

const m=Object.fromEntries(('stone cream concrete dark steel bronze teak wood tile brick '+
  'slate glass soil paver sand navy').split(' ').map(k=>[k,k]));

for(const atlas of ['world','world-canonical']) test('street to doorstep: '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2210&&x<-1960&&z>5170&&z<5500);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:30});
  const buildings=new Map(data.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const original=structuredClone(buildings);
  const called=new Set(), labels=new Set(), conflicts=new Set(), landings=[];
  let triangles=0,min=Infinity,plantCount=0;
  ctx.streetStreamer={enqueueShrubs(key,rows){
    assert.ok(rows.length<=256);
    for(const [x,y,z] of rows){
      assert.ok(y>.4 && gap(x,z)>1.7);
      assert.ok(!Array.from(buildings.values()).some(r=>pointInRing(x,z,r)));
    }
    plantCount+=rows.length;
  }};
  const lm={};
  function add(id,emit) {
    assert.ok(plan[id]?.own && buildings.has(id) && !called.has(id));
    called.add(id);
    const fid=2000+called.size;
    const ring=buildings.get(id);
    const others=[...buildings].filter(([key])=>key!==id);
    const drive=BALITUNG_DRIVES.find(([host])=>host===id);
    let high=-Infinity,low=Infinity,solid=Infinity,contact=false;
    lm.put=(mat,g,owner,meta)=>{
      assert.equal(owner,fid);
      assert.ok(mat);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(meta) assert.equal(meta.owner,id);
      else labels.add(id);
      if(meta?.role==='drive'||meta?.role==='walk'){
        const face=g.parameters.shapes.getPoints().map(p=>[p.x,-p.y]);
        landings.push([id,face]);
        if(drive&&meta.role==='drive') {
          const [,x,z,half]=drive;
          contact=face.filter(([a,b])=>Math.abs(Math.hypot(a-x,b-z)-(half-.035))<.005).length>=2;
        } else if(!drive && meta.role==='walk'){
          contact=true;
        }
      }
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        high=Math.max(high,y);low=Math.min(low,y);
        const clear=gap(x,z);
        min=Math.min(min,clear);
        if(y>.62) solid=Math.min(solid,clear);
        for(const [key,r] of others) if(pointInRing(x,z,r)) conflicts.add(id+' intrudes '+key);
      }
      g.dispose();
    };
    emit({fid,ring});
    assert.ok(Math.abs(low+.15)<.005 && Math.abs(high-plan[id].h)<.015,id+' bad bearing/height: '+high);
    assert.ok(solid>1.16,id+' curb intrusion '+solid);
    assert.ok(contact,id+' missing street contact');
  }
  buildBalitungReturn(ctx,lm,ctx.LK,add,m);
  assert.deepEqual(buildings,original);
  assert.equal(called.size,15);
  assert.equal(ctx.CUSTOM_STERILE_RECTS.length,15);
  assert.equal(landings.length,28);
  assert.deepEqual(labels,new Set(['w124080203','w124080193']));
  for(const [id,r] of landings) for(const [key,s] of landings) if(key!==id)
    assert.ok(r.every(([x,z])=>!pointInRing(x,z,s)),id+' overlaps '+key);
  assert.deepEqual([...conflicts],[]);
  assert.ok(min>.46 && plantCount>40 && triangles<17000);
  t.diagnostic(JSON.stringify({triangles,min,plantCount}));
});
