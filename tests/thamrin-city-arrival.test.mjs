import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {pointInRing,distToRingBoundary} from '../src/world/arch/tectonic-kernel.js';
import {TC_FRONT_HOSTS,TC_FRONT_WALKS,TC_SIGN_PROFILES,TC_SE_FORECOURT,TC_NORTH_FORECOURT,
  addTcLandscape,addTcSouthEntrance,buildThamrinCityWordmark,buildTcNorthArcade,buildTcOppositeHouse} from '../src/world/landmarks/thamrin-city-arrival.js';

const mats=Object.fromEntries('red tm iron warm cream steel paver lightG leaf stone clay rust charcoal glass'.split(' ').map(k=>[k,k]));
for(const pack of ['world','world-canonical'])test(pack+': real raised ThamrinCity, safe north and south thresholds, and a separate opposite block',async t=>{
  const a=JSON.parse(gunzipSync(readFileSync('public/compiled/'+pack+'.json.gz')));
  const q=a[0].q,pts2=p=>Array.from({length:p.length/2},(_,i)=>[q*p[i*2],q*p[i*2+1]]);
  const inZone=([x,z])=>x>-1390&&x<-1040&&z>1033&&z<1345;
  const REC={b:[],r:[]},ctx={REC,pts2,state:{EXTRA_TREES:[]},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const R=a.filter(r=>r.k==='r'&&!r.y&&pts2(r.p).some(inZone)).map(r=>({...r,pts:pts2(r.p)}));
  const idx=ctx.roadIntel=createRoadCorridorIndex(R), shapes=[],shrubs=[];
  ctx.streetStreamer={enqueueShrubs:(id,rows)=>{assert.equal(id,'tc-south-hedge');shrubs.push(...rows);}};
  ctx.LMK={put(mat,g,fid){assert.ok(mat);const p=g.attributes.position;assert.ok(p.array.every(Number.isFinite));g.computeBoundingBox();shapes.push({mat,g,p,fid});}};
  const ring=id=>ctx.orient([pts2(a.find(b=>b.id===id).r[0])])[0];
  const hostRings=TC_FRONT_HOSTS.map(ring);
  const allBuildings=a.filter(r=>r.k==='b'&&r.r?.[0]&&pts2(r.r[0]).some(inZone)&&r.t!=='roof')
    .map(r=>[r.id,pts2(r.r[0])]);
  const water=a.filter(r=>r.k==='a'&&r.r?.[0]&&r.t==='wa'&&pts2(r.r[0]).some(inZone)).map(r=>pts2(r.r[0]));
  addTcLandscape(ctx,mats);
  const north=TC_NORTH_FORECOURT;
  buildThamrinCityWordmark(ctx,ctx.LK.frame(north.x,north.z,north.a),0,north.v,north.y,north.width,71,mats,{mountingY:9.66});
  addTcSouthEntrance(ctx,72,mats);
  buildTcNorthArcade(ctx,{fid:73,ring:ring('w849812055')},mats);
  TC_FRONT_HOSTS.forEach((id,i)=>buildTcOppositeHouse(ctx,{fid:80+i,ring:ring(id)},mats,i));
  const marks=shapes.filter(s=>s.g.userData.thamrinCityWordmark);
  assert.equal(marks.length,2);
  assert.ok(TC_SIGN_PROFILES.length>=12&&TC_SIGN_PROFILES.some(g=>g.length>1),'serif contours and interior counters');
  assert.ok(marks.every(m=>m.p.count>1000));
  assert.ok(marks[0].g.boundingBox.max.y<16&&marks[1].g.boundingBox.min.y>1.49);
  assert.ok(shapes.filter(s=>s.mat==='steel'&&s.fid===73).length>=7);
  assert.ok(shrubs.length>=15&&ctx.state.EXTRA_TREES.length===8);
  assert.ok(TC_FRONT_WALKS.some(w=>w.side==='opposite'));
  let closest=Infinity,where;
  for (const {fid,mat,p,g} of shapes)for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
    if(fid!==71&&y<.9){
      const d=idx.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:30});
      if(d<closest){closest=d;where=[fid,mat,x,y,z];}
    }
    if(fid>=80) {
      const rr=hostRings[fid-80];
      assert.ok(pointInRing(x,z,rr)||distToRingBoundary(x,z,rr)<.31);
    }
    if(fid===-1)assert.ok(![...water,...allBuildings.map(([,r])=>r)].some(r=>pointInRing(x,z,r)),[mat,x,z]+' crossing built/water outline');
  }
  t.diagnostic(JSON.stringify({closest,where,shapes:shapes.length,shrubs:shrubs.length}));
  assert.ok(closest>0.10,'landmark foot or apron crosses actual road '+where);
  for(const [x,z] of ctx.state.EXTRA_TREES){
    assert.ok(![...water,...allBuildings.map(([,r])=>r)].some(r=>pointInRing(x,z,r)),[x,z]+' tree in building/water');
    assert.ok(idx.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:30})>1.18,[x,z]+' tree too close to road');
  }
  shapes.forEach(s=>s.g.dispose());
});

