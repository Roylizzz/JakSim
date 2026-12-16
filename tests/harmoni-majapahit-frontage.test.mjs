import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {initHarmoniMajapahitFrontage} from '../src/world/landmarks/harmoni-majapahit-frontage.js';

for(const atlas of ['world','world-canonical'])test(atlas+': the entrance plane reaches its proper road reserve without opening fictitious parking',async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const Q=rows[0].q, P=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*Q,a[i*2+1]*Q]);
  const ctx={patch:m=>m,REC:{b:[]},state:{},pts2:P,Qd:Q};
  initMath(ctx);await initLandmarkToolkit(ctx);
  ctx.REC.b=rows.filter(r=>r.k==='b');
  const roadRows=rows.filter(r=>r.k==='r'&&!r.y&&P(r.p).some(([x,z])=>x>-934&&x<-660&&z>-1720&&z<-1420));
  for(const id of ['w1452253320','w497570446','w594008613'])assert.ok(roadRows.some(r=>r.id===id),id);
  ctx.roadIntel=createRoadCorridorIndex(roadRows.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,P(r.p),false))})));
  const roleMap=new Map(), shrubs=[];
  ctx.streetStreamer={enqueueShrubs(_,s){shrubs.push(...s);}};
  ctx.LMK={put(mat,g,fid,meta){
    assert.ok(mat&&g&&fid===-1&&meta.role);
    const rr=roleMap.get(meta.role)||{n:0,min:Infinity,minY:Infinity,maxY:-Infinity};
    rr.n++;
    for(let i=0,p=g.attributes.position;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      rr.min=Math.min(rr.min,ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:34}));
      rr.minY=Math.min(rr.minY,y);rr.maxY=Math.max(rr.maxY,y);
    }
    assert.ok(rr.min>.3,meta.role+' enters carriageway');
    roleMap.set(meta.role,rr);g.dispose();
  }};
  const m=Object.fromEntries('deck soil pave path iron zinc'.split(' ').map(n=>[n,n]));
  assert.equal(initHarmoniMajapahitFrontage(ctx,m),7);
  assert.equal(initHarmoniMajapahitFrontage(ctx,m),0,'do not duplicate parcel geometry on reentry');
  assert.equal(roleMap.get('stie-central-step').n,3);
  assert.equal(roleMap.get('stie-rail').n,2);
  assert.equal(roleMap.get('acset-front-drain').n,2);
  assert.equal(roleMap.get('wisma-sidewalk-continuation').n,1);
  assert.equal(roleMap.get('row-pedestrian-verge').n,20);
  assert.ok(roleMap.get('stie-access-ramp').maxY>.59);
  assert.ok(roleMap.get('stie-aisle-ramp').min>.55);
  assert.ok(roleMap.get('wisma-sidewalk-continuation').min>1.40);
  assert.equal(shrubs.length,16);
  for(const [x,,z] of shrubs)assert.ok(ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:34})>2);
  for(const tag of ['acset-pedestrian-only','wisma-clear-path','stie-clear-forecourt'])
    assert.equal(ctx.CUSTOM_STERILE_RECTS.filter(r=>r.tag===tag).length,1);
  assert.ok(!ctx.WORLD_ANCHORS?.parkedVehicles?.length);
  t.diagnostic(JSON.stringify({
    acset:roleMap.get('acset-curbside-landing').min,
    stie:roleMap.get('stie-aisle-ramp').min,
    wisma:roleMap.get('wisma-sidewalk-continuation').min,
    row:roleMap.get('row-pedestrian-verge').min, nativeShrubs:shrubs.length
  }));
});
test('campus portal has no legacy step geometry or six-meter competing parking run',()=>{
  const yard=readFileSync('src/world/landmarks/suryopranoto-yards.js','utf8');
  const a=readFileSync('src/world/landmarks/suryopranoto-south.js','utf8');
  assert.match(yard,/cars\(a,49\.2,1,\[0\],4\.04,h\)/);
  assert.doesNotMatch(a,/u,-\.79-\.16\*k/);
});
