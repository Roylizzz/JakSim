import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { SCBD_ENV_CURATION as hosts } from '../src/world/landmarks/scbd-district-env.js';
import { submitScbdPlanting } from '../src/world/landmarks/scbd-planting-batch.js';
import { createScbdResidential } from '../src/world/landmarks/scbd-residential.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';

const ids=['w228320888','w1244589755','w1244589756','w1244589757','w1244589758',
  'w1244589759','ov_0339ecc17f','w228320886','w528667397'];
for (const atlas of ['world','world-canonical']) test('SCBD residential: residential balcony, deck and street clearance '+atlas, async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=r=>r.some(([x,z])=>x>-1950&&x<-1500&&z>4450&&z<5000);
  const shrubs=[], beds=[], keys=[];
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m,
    streetStreamer:{enqueueShrubs:(key,items)=>{keys.push(key);shrubs.push(...items)}}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  ctx.LMK={};
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(decode(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const clearance=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:6});
  const buildings=new Map(data.filter(r=>r.k==='b'&&near(decode(r.r[0])))
    .map(r=>[r.id,ctx.orient(r.r.map(decode))[0]]));
  const palette='tint glass panel warm dark metal stone trim cream brick tile roof gold wood water soil'
    .split(' ').map(k=>[k,k]);
  const emit=createScbdResidential(ctx,Object.fromEntries(palette),beds);
  let triangles=0, min=Infinity;
  for(const [index,id] of ids.entries()){
    const ring=buildings.get(id),cap=index===1||index===2, pool=index===6;
    assert.ok(hosts[id]?.own&&ring,id+' missing owned contour');
    const others=[...buildings].filter(([k])=>k!==id).filter(([k])=>{
      // Tower and podium deliberately overlap in plan, not in height.
      if(index===0 && (k===ids[1]||k===ids[2])) return false;
      if(cap && k===ids[0]) return false;
      // The raw Overture rectangle clips the tower; we test the actual
      // inset deck against that tower separately below.
      if(index===4 && k===ids[6]) return false;
      return true;
    });
    let high=-Infinity, low=Infinity, water=0, tiles=0, caps=0, labels=0, rails=0;
    const collisions=new Set();
    ctx.LMK.put=(m,g,fid)=>{
      assert.equal(fid,index+700);
      assert.ok(m);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(m==='tile') tiles++;
      if(m==='gold') labels++;
      if(m==='water') water++;
      g.computeBoundingBox();
      const height=g.boundingBox.max.y-g.boundingBox.min.y;
      if(m==='metal' && Math.abs(height-.105)<.001) rails++;
      if(cap && m==='warm' && Math.abs(height-2.1)<.001) caps++;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
        min=Math.min(min,clearance(x,z));
        high=Math.max(high,y); low=Math.min(low,y);
        if(pool || (cap && y>hosts[id].h-15.5)) assert.ok(pointInRing(x,z,ring),id+' off deck');
        if(index===0 && m==='gold') assert.ok(x < -1842 && z>4599 && z<4611,'wrong west return');
        for(const [other,r] of others) if(pointInRing(x,z,r)) collisions.add(other);
      }
      g.dispose();
    };
    emit(id,{fid:index+700,ring},hosts[id].h);
    assert.deepEqual([...collisions],[],id+' neighbor collision');
    assert.ok(Math.abs(low-(cap?19.9:-.15))<.01,id+' grounded');
    assert.ok(Math.abs(high-hosts[id].h)<.01,id+' roof height: '+high);
    assert.equal(water,pool?2:0,'water at '+id);
    if(cap) assert.equal(caps,index===1?2:1);
    if(index>=3 && index<=5) assert.equal(tiles,1);
    if(index>=1 && index<=5) assert.ok(rails>15,'habitable loggias on '+id);
    assert.equal(labels>0,index===0||index===4,id+' unverified brand');
  }
  assert.deepEqual(keys,[]);
  submitScbdPlanting(ctx,'scbd-east-residences',beds);
  assert.deepEqual(keys,['scbd-east-residences-0']);
  assert.equal(shrubs.length,21);
  assert.deepEqual(shrubs,beds);
  assert.ok(shrubs.length>=15 && shrubs.every(([x,,z])=>clearance(x,z)>.6));
  assert.ok(min>.5,'road or service lane conflict: '+min);
  assert.ok(triangles<42000,'residential triangle budget');
  t.diagnostic(triangles+' triangles; narrowest road clearance '+min.toFixed(2)+' m');
});
