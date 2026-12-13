import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing,distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { putScbdMedia,SCBD_MEDIA } from '../src/world/landmarks/scbd-media.js';

const source=readFileSync(new URL('../src/world/landmarks/scbd-site-kit.js',import.meta.url),'utf8');
test('one site-kit emitter, no old NW plate or repeated 2-sided map',()=>{
  assert.equal(source.match(/putScbdMedia\(/g)?.length,1);
  assert.doesNotMatch(source,/fVid|ledMonoliths|matScbdMonoScreen/);
});

for(const name of ['world','world-canonical']) test(name+' SCBD media faces, ground and support clearances',async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+name+'.json.gz',import.meta.url))));
  const q=data[0].q,decode=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const ctx={REC:{b:[]},patch:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const near=([x,z])=>x>-2500&&x<-1440&&z>4000&&z<5550;
  const roads=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(near))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=ctx.roadIntel=createRoadCorridorIndex(roads);
  const buildings=data.filter(r=>r.k==='b'&&decode(r.r[0]).some(near)).map(r=>decode(r.r[0]));
  const occupied=(x,z,pad)=>buildings.some(r=>pointInRing(x,z,r)||distToRingBoundary(x,z,r)<pad);
  const faces=[],books=[],tabs=[];
  let ground=Infinity, edges=Infinity, tri=0;
  ctx.LMK={put(m,g,id){
    const p=g.attributes.position;
    assert.equal(id,17); assert.ok(m);
    tri+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      assert.ok(Number.isFinite(x+y+z)&&y<17);
      const d=intel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:24});
      if(y<1)ground=Math.min(d,ground);
      edges=Math.min(d,edges);
    }
    g.dispose();
  }};
  const draw={fillRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},arc(){}};
  ctx.mkArchSign=(w,h,key,art,col,night)=>{art(draw,w,h);assert.ok(night<.8);return key;};
  ctx.putArchSign=(key,w,h,f,u,v,y,rot)=>{
    assert.ok(u===0&&v>0&&rot===0&&y>h/2);
    for(let i=0;i<=8;i++)assert.ok(!occupied(...f.P((i/8-.5)*w,v),.5));
    faces.push([w,h,Math.sign(f.v[1]),key,f]);
  };
  const M={matScbdSilver:1,matScbdDark:2,matBlackGranite:3,mat3DWhite:4,
    putFrame3DText(f,u,v,y,face,text){tabs.push([text,face]);}};
  putScbdMedia(ctx,17,M,occupied,books);
  assert.ok(ground>.6&&edges>.1,ground+' / '+edges);
  assert.ok(tri>900&&tri<2700,tri+' tris');
  assert.equal(books.length,8);
  assert.deepEqual(tabs,[['SCBD',1]]);
  assert.deepEqual(faces.map(s=>s.slice(0,3)),[
    [6,11,-1],[6,11,-1],[8,4,1],[10,5,1],[10,6,-1],[6,12,-1],[10,5,-1],[8,4,1],
  ]);
  assert.equal(new Set(faces.map(s=>s[3])).size,4);
  const meanX=(faces[0][4].cx+faces[1][4].cx)*.5;
  assert.ok(Math.abs(meanX+1870.39)<1);
  const garden=decode(data.find(r=>r.id==='w943464128').r[0]);
  const senopati=faces.at(-1)[4];
  for(const u of [-1.22,1.22])for(const v of [-.86,.86])
    assert.ok(pointInRing(...senopati.P(u,v),garden));
  // A changed curb/obstruction never causes one half-gateway to survive.
  faces.length=0;
  const [x,z]=SCBD_MEDIA[0].sites[0];
  putScbdMedia(ctx,17,M,(a,b)=>Math.hypot(x-a,z-b)<2,[]);
  assert.equal(faces.filter(s=>s[1]===11).length,0);
});
