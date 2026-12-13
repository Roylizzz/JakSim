import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { onParkWalk, putParkStreetEdges } from '../src/world/landmarks/scbd-park-streets.js';

const mats = Object.fromEntries(['silver','dark','white','granite','yellow','teal'].map(m=>[m,m]));

test('SCBD Park: protect only the inside footway of both one-way arterials',()=>{
  assert.ok(onParkWalk('w650564070',1) && onParkWalk('w652556208',1));
  assert.ok(!onParkWalk('w650564070',-1) && !onParkWalk('w652556208',-1));
  assert.ok(!onParkWalk('w638932127',1));
  assert.ok(!onParkWalk('w521807778',1)); // Jl. Guru Saibi
  putParkStreetEdges({},42,()=>false,mats);
});

for (const suffix of ['', '-canonical']) test('SCBD Park: collector, gantry and access clearance '+(suffix||'core'),async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=p=>p.some(([x,z])=>x>-2130 && x<-1810 && z>4650 && z<5080);
  const buildings=data.filter(r=>r.k==='b').map(r=>decode(r.r[0])).filter(near);
  const ctx={REC:{b:data.filter(r=>r.k==='b')},Qd:q,pts2:decode,patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  ctx.ROADS=data.filter(r=>r.k==='r' && !r.y && near(decode(r.p))).map(r=>({
    r, pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))
  }));
  const before=JSON.stringify(ctx.ROADS);
  const idx=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
  const writing=[], signs=[], foundations=[], blocked=[], articles=[];
  const inside=(x,z)=>buildings.some(r=>pointInRing(x,z,r));
  ctx.mkArchSign=(w,h,key,draw)=>{
    draw({fillText:text=>writing.push(text),fillRect(){},strokeRect(){},beginPath(){},arc(){},
      moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){}},w,h);
    return key;
  };
  ctx.putArchSign=(key,w,h,f,u,v,y)=>signs.push({key,w,h,...f,xz:f.P(u,v),y});
  let faces=0, left=0, right=0;
  ctx.LMK={put(mat,g,fid){
    assert.equal(fid,42);
    assert.ok(mat in mats);
    const p=g.attributes.position;
    faces+=(g.index?.count||p.count)/3;
    assert.ok(p.count && p.array.every(Number.isFinite));
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    if (mat==='dark' && min.y<0) foundations.push([min.x,max.x]);
    if (mat==='teal') articles.push([min.z,max.z]);
    function check(x,y,z){
      const hit=idx.queryGroundRoad(x,z,{driveOnly:false});
      const crossing=hit?.edgeClearance<0.10;
      if (crossing && y<(hit.roadId==='w638932127'?3.0:5.90)) blocked.push({x,y,z,road:hit.roadId});
      if (y<3 && inside(x,z)) blocked.push({x,y,z,building:true});
      if (mat==='granite' && y>0.42 && y<0.46) x<-2000 ? left++ : right++;
    }
    for(let i=0;i<p.count;i++) check(p.getX(i),p.getY(i),p.getZ(i));
    for(let i=0;i<(g.index?.count||p.count);i+=3){
      const ids=[i,i+1,i+2].map(j=>g.index?g.index.getX(j):j);
      check(...['getX','getY','getZ'].map(f=>ids.reduce((sum,j)=>sum+p[f](j)/3,0)));
    }
    g.dispose();
  }};
  putParkStreetEdges(ctx,42,inside,mats);
  t.diagnostic(JSON.stringify({faces,left,right,foundations,articles,signs:signs.map(s=>s.key)}));
  assert.deepEqual(blocked.slice(0,5),[]);
  assert.equal(foundations.length,2);
  assert.equal(articles.length,2);
  assert.ok(articles.every(([z])=>z>4944),'terminal must sit to the right of eastbound entry');
  assert.ok(left>300 && right>300);
  assert.ok(faces<5500);
  assert.deepEqual(writing.slice(0,9),['WIDYA CHANDRA','GATOT SUBROTO','( VIA TUNNEL )','DISTRICT 8',
    'SUDIRMAN','BLOK M','BURSA EFEK INDONESIA','SUDIRMAN','ARTHA GRAHA']);
  assert.ok(signs.slice(0,3).every(s=>s.v[1]>0.99 && s.y-s.h/2>5.90),'portal faces south');
  assert.equal(signs.filter(s=>s.key==='parkStop').length,2);
  assert.equal(signs.find(s=>s.key==='parkInlet').v[0]<-0.99,true);
  assert.equal(JSON.stringify(ctx.ROADS),before);
  // A missing inlet or an obstructed portal must not leave free-floating faces.
  ctx.ROADS=ctx.ROADS.filter(r=>r.r.id!=='w638932127');
  ctx.LMK.put=()=>{};
  signs.length=0;
  putParkStreetEdges(ctx,42,(x,z)=>z>4936 && z<4939,mats);
  assert.ok(!signs.some(s=>s.key.startsWith('parkWay') || s.key==='parkInlet'));
});
