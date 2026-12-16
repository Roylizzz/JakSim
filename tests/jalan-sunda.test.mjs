import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import { createGeoAuditSession, runGeoAudit } from '../src/world/arch/geo-audit.js';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildArtotel, buildDafam, buildHongKongCafe, buildSundaBank } from '../src/world/landmarks/jalan-sunda.js';
import { KEBON_SIRIH_HOTELS_CURATION as hotels } from '../src/world/landmarks/kebon-sirih-hotels.js';
import { MIDRISE, planSabang } from '../src/world/landmarks/sabang-plan.js';
import { inPoly } from '../src/world/landmarks/grogol-campus-plan.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';

const builders = {
  w122152170: buildDafam, w383945591: buildHongKongCafe,
  w317753794: buildArtotel, w397395408: buildSundaBank,
};
const palette = Object.fromEntries('white stone ivory dark metal glass wood red blue gold soil paving mural neon'.split(' ').map(k=>[k,k]));

test('BART lives on the hotel; no duplicate ownership of the Sunda hotel row',()=>{
  assert.doesNotMatch(JSON.stringify(MIDRISE.w492694929),/BART/);
  assert.match(hotels.w317753794.note,/BART/);
  for(const id of Object.keys(builders)) {
    assert.equal(hotels[id].own,true);
    assert.equal(MIDRISE[id],undefined);
  }
});

for(const path of ['data/jakpus','compiled/world']) test(path+': Sunda parcels clear of roads and neighbours',async t=>{
  const world=JSON.parse(gunzipSync(readFileSync('public/'+path+'.json.gz')));
  const q=world[0].q;
  const points=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const plants=[], audit=createGeoAuditSession();
  const ctx={REC:{b:[]}, state:{}, WORLD_ANCHORS:{}, patch:m=>m,
    streetStreamer:{enqueueShrubs:(_,rows)=>plants.push(...rows)}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const near=([x,z])=>x>=-430 && x<=-210 && z>=460 && z<=665;
  const roads=world.filter(r=>r.k==='r'&&!r.y&&points(r.p).some(near));
  const corridors=createRoadCorridorIndex(roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),false))})));
  const neighbours=world.filter(r=>r.k==='b'&&points(r.r[0]).some(near)).map(r=>[r.id,points(r.r[0])]);
  const planting=planSabang(roads.map(r=>({...r,l:points(r.p)})),neighbours.map(([,ring])=>ring),[]).streets;
  let clearance=Infinity,tris=0;
  const fronts=[];
  for(const [id,build] of Object.entries(builders)) {
    const ring=neighbours.find(([key])=>key===id)[1];
    const counts={};
    let top=0, low=Infinity, high=0, flights=0, rearHoods=0, bankslope=false, cafeCover=false;
    ctx.LMK={put(mat,geo,fid){
      assert.ok(mat); assert.equal(fid,id);
      audit.record(geo,{fid:Number(id.slice(1)),matKey:mat});
      const p=geo.attributes.position;
      tris+=(geo.index?.count??p.count)/3;
      counts[mat]=(counts[mat]||0)+1;
      geo.computeBoundingBox();
      const {min,max}=geo.boundingBox;
      if(id==='w317753794'&&mat==='ivory'&&min.z>544&&max.z<548&&max.y-min.y>2.5)flights++;
      if(id==='w122152170'&&mat==='stone'&&min.z>601&&max.y-min.y<.28&&max.x-min.x>2.4)rearHoods++;
      if(id==='w397395408'&&mat==='dark'&&max.y>8&&min.y>6.5&&max.z-min.z>29)bankslope=true;
      if(id==='w383945591'&&mat==='ivory'&&min.y>2.65&&max.y<3&&max.z-min.z>10)cafeCover=true;
      let x0=Infinity,x1=-Infinity;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        assert.ok(Number.isFinite(x+z+y));
        clearance=Math.min(clearance,corridors.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:100}));
        x0=Math.min(x0,x);x1=Math.max(x1,x);
        top=Math.max(top,y);
        if(mat==='mural') {
          const uv=geo.attributes.uv;
          assert.ok(uv.getX(i)>=-.04&&uv.getX(i)<2.02&&uv.getY(i)>=-.01&&uv.getY(i)<1.01);
        }
        if(mat==='white' && id==='w317753794' && y>28 && z<560) high++;
        if(mat==='paving') low=Math.min(low,z);
        for(const [other,poly] of neighbours) if(other!==id && inPoly(poly,x,z))
          assert.fail(id+' '+mat+' in '+other+' at '+[x,y,z]);
      }
      if(mat==='paving') fronts.push([x0,x1,id]);
      geo.dispose();
    }};
    build(ctx,{ring,fid:id},palette);
    assert.ok(Math.abs(top-hotels[id].h)<2,id+' top '+top);
    assert.ok(low>=538.4 && low<540.4,id+' threshold '+low);
    assert.ok(counts.glass>=1 && counts.paving===1);
    if(id==='w317753794') {
      assert.equal(flights,4);
      assert.ok(counts.neon>=7 && counts.mural===2 && high>0);
    }
    if(id==='w122152170') assert.ok(counts.red>=9&&rearHoods>=27);
    if(id==='w397395408') assert.ok(counts.gold&&bankslope);
    if(id==='w383945591') assert.ok(cafeCover);
  }
  fronts.sort(([x],[y])=>x-y);
  for(let i=1;i<fronts.length;i++)assert.ok(fronts[i][0]>fronts[i-1][1],fronts[i][2]+' overlaps adjacent apron');
  assert.equal(ctx.CUSTOM_STERILE_RECTS.length,4);
  for(const [x,z] of Object.values(planting).flat()) {
    for(const r of ctx.CUSTOM_STERILE_RECTS) assert.ok(!(x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1),'double planting '+[x,z]);
  }
  assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.length,4);
  assert.equal(ctx.state.EXTRA_TREES.length,3);
  assert.ok(plants.length>=36);
  t.diagnostic(tris+' triangles, '+plants.length+' native shrubs, min road-edge clearance '+clearance.toFixed(2)+'m');
  assert.ok(Number.isFinite(clearance) && clearance>1);
  assert.ok(tris<16000);
  const result=runGeoAudit(audit);
  assert.deepEqual(result.byCode,{},result.defects[0]?.message);
});
