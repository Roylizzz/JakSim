import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { createGeoAuditSession, runGeoAudit } from '../src/world/arch/geo-audit.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing,createEdgeFrame } from '../src/world/arch/tectonic-kernel.js';
import { SCBD_SEMANGGI_CURATION as hosts } from '../src/world/landmarks/scbd-semanggi.js';
import { PP_POOL_TREES,pacificPlaceKit,putPacificMedallion,ownPacificResidence } from '../src/world/landmarks/scbd-pacific-place.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';

for(const suffix of ['','-canonical']) test('Pacific Place: three approaches, elevated courts, split pool and paired 180m roofs '+suffix,async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const points=r=>Array.from({ length:r.length/2 },(_,i)=>[r[i*2]*q,r[i*2+1]*q]);
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const get=id=>data.find(r=>r.id===id);
  const ring=id=>ctx.orient([points(get(id).r[0])])[0];
  const roads=data.filter(r=>r.k==='r'&&!r.y&&points(r.p).some(([x,z])=>x>-2100&&x<-1850&&z>4360&&z<4680))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),false))}));
  const streets=createRoadCorridorIndex(roads);
  const twins=['w1244589747','w1244589748'];
  const aprons=['w1244589746','w1505405302','w1506002548'];
  const towers=twins.map(ring),mall=ring('w125583159'),north=ring('w1039442041');
  const palette=Object.fromEntries('cream metal bronze gold wood warm clear shadow glass stone white court field green water heli roof'.split(' ').map(s=>[s,s]));
  let anchors=0;
  const audit=createGeoAuditSession({groundAt:()=>pp.site.levels.deck[2]});
  let phase,triangles=0,top,low,water=0,rails=0,headroom,ramp=0;
  ctx.LMK={put(m,g,fid){
    assert.equal(fid,3128);
    assert.ok(m);
    if (phase==='pool') audit.record(g,{fid,owner:'w125583159',role:m,sourceFile:'scbd-pacific-place.js'});
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    triangles+=(g.index?.count??p.count)/3;
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    if(m==='gold'&&Math.abs(min.y-11.21)<.01){
      const rear=phase==='w1505405302'?max.x:min.x;
      assert.ok(pointInRing(rear,(min.z+max.z)/2,mall),'external canopy bracket');
      anchors++;
    }
    if(m==='water') water++;
    if(m==='clear'&&min.y>30) rails++;
    if(m==='cream'&&min.y>.10&&max.y<.38) ramp++;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      low=Math.min(y,low);top=Math.max(y,top);
      if(y<5){
        const d=streets.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:12});
        assert.ok(d>.20,phase+' intersects through lane at '+[x,z,d]);
        assert.ok(!towers.some(t=>pointInRing(x,z,t)),'intrusion into housing footprint');
      }
      if(phase==='pool'||phase==='court'){
        assert.ok(!towers.some(t=>pointInRing(x,z,t)),'inside apartment tower '+[x,z]);
        assert.ok(pointInRing(x,z,mall)||pointInRing(x,z,north),'unsheltered upper deck '+[x,z]);
      }
    }
    if(phase==='w1244589746' && min.z<4426 && max.z>4421) headroom=Math.min(headroom,min.y);
    g.dispose();
  }};
  const pp=pacificPlaceKit(ctx,palette);
  for(const id of aprons){
    phase=id;anchors=0;top=-1;low=Infinity;headroom=Infinity;ramp=0;
    pp.lobby(id,{fid:3128,ring:ring(id)});
    assert.ok(low<0&&Math.abs(top-hosts[id].h)<.03 || (id!=='w1244589746'&&low<0&&top>11));
    if(id==='w1244589746') assert.ok(headroom>5.6&&headroom<6.2);
    else { assert.equal(ramp,2); assert.equal(anchors,5); }
  }
  phase='south';
  pp.south({fid:3128});
  phase='pool';
  pp.pool({fid:3128});
  const report=runGeoAudit(audit);
  assert.ok(report.partCount>0);
  assert.deepEqual(report.byCode,{},JSON.stringify(report.defects.slice(0,2)));
  assert.equal(water,1);
  assert.ok(PP_POOL_TREES.every(([x,z])=>pointInRing(x,z,mall)&&!towers.some(t=>pointInRing(x,z,t))));
  phase='court';
  pp.roofEast({fid:3128});
  for(const id of twins){
    phase=id; top=-1;low=Infinity;rails=0;
    const h=hosts[id].h;
    let count=0;
    pp.residences(id,{fid:3128,ring:ring(id)},h,(x,z,y,r,isGreen,fid)=>{
      count++;
      assert.ok(pointInRing(x,z,ring(id))&&isGreen&&fid===3128);
      assert.ok(Math.abs(y+.37-h)<.01);
    });
    assert.equal(count,1);
    assert.equal(h,180);
    assert.ok(low>30&&top>179.6);
    assert.equal(rails,50);
  }
  assert.equal(hosts.w1039442041.h,190);
  phase='medallion';
  putPacificMedallion(ctx.LMK,'crest',createEdgeFrame(-2010,4595,0,1,-1,0),3128);
  assert.ok(triangles<20000,'new geometry triangles: '+triangles);
});


test('canonical residence parts preserve source rings and exclusively own their selectable masonry', () => {
  const src=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world-canonical.json.gz',import.meta.url))));
  const BID=new Map([['w125583159',0]]);
  const FT=[{kind:'b',rec:{id:'w125583159'}}];
  const ctx={BID,FT,addFeat:(kind,rec,c,top)=>FT.push({kind,rec,c,top})-1};
  for (const id of ['w1244589747','w1244589748']) {
    const original=src.find(r=>r.id===id);
    assert.equal(original.k,'p');
    assert.equal(original.pid,'w125583159');
    const own={...original,lm:{kind:'own'},h:180,hNote:'source'};
    const feature={r:own,cx:1,cz:2,fid:0};
    const result=ownPacificResidence(ctx,feature);
    assert.notEqual(result.fid,0);
    assert.equal(FT[result.fid].rec.r,original.r);
    assert.equal(FT[result.fid].top,184);
    assert.equal(FT[result.fid].hSrc,'source');
    assert.equal(ownPacificResidence(ctx,feature).fid,result.fid);
    const unrelated={...feature,r:{...own,id:'w-other'}};
    assert.equal(ownPacificResidence(ctx,unrelated),unrelated);
  }
  assert.equal(FT.length,3);
});
