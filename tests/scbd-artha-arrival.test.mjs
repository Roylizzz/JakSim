import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {buildArthaArrival} from '../src/world/landmarks/scbd-artha-arrival.js';
import {SCBD_SEMANGGI_CURATION} from '../src/world/landmarks/scbd-semanggi.js';
for(const atlas of ['world','world-canonical'])test('Artha Graha west lobby avoids active service driveway '+atlas,async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const q=rows[0].q, decode=r=>Array.from({length:r.length/2},(_,i)=>[r[i*2]*q,r[i*2+1]*q]);
  const shrubs=[],labels=[];
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,streetStreamer:{enqueueShrubs:(k,rs)=>shrubs.push(...rs)}};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const near=([x,z])=>x>=-1880&&x<=-1780&&z>=4490&&z<=4570;
  const road=createRoadCorridorIndex(rows.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(near)).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))})));
  const ring=ctx.orient(rows.find(r=>r.id==='w122152224').r.map(decode))[0];
  const m=Object.fromEntries('stone dark glass roof red metal water soil'.split(' ').map(v=>[v,v]));
  let clear=Infinity,water=0,tri=0;
  ctx.LMK={put(mat,g,fid){
    assert.equal(fid,1);
    if(mat==='water')water++;
    const p=g.attributes.position;tri+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);assert.ok(Number.isFinite(x+y+z));
      clear=Math.min(clear,road.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:10}));
    }
    g.dispose();
  }};
  buildArthaArrival(ctx,{fid:1,ring},m,(f,u,v,y,side,text)=>{
    assert.ok(f.v[0]<-.9); labels.push(text);
  });
  assert.equal(SCBD_SEMANGGI_CURATION.w122152224.h,125);
  assert.equal(water,1);assert.equal(shrubs.length,10);assert.deepEqual(labels,['GEDUNG ARTHA GRAHA']);
  assert.ok(clear>.3,'road clearance '+clear);
  assert.ok(tri<2300,'lobby triangle budget '+tri);
  t.diagnostic('nearest active lane '+clear.toFixed(2)+' m; '+tri+' triangles');
});
