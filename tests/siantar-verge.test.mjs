import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildSiantarVerge } from '../src/world/landmarks/siantar-verge.js';

for(const id of ['world','world-canonical'])test(id+' Siantar: dry frontage, actual traffic anchors, open walkway and two unlit atlas panels',async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+id+'.json.gz',import.meta.url))));
  const q=data[0].q,decode=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const ring=id=>ctx.orient(data.find(r=>r.id===id).r.map(decode))[0];
  const school=ring('w155110159'),hospital=ring('w492507079');
  // Only the canonical file carries the full water polygon; use that
  // stricter bank as an exclusion on the old centreline-only set too.
  const canonical=id==='world-canonical'?data:JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world-canonical.json.gz',import.meta.url))));
  const river=decode(canonical.find(r=>r.id==='w499738249').r[0]);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-2100&&x<-1815&&z>-1350&&z<-1170))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const index=createRoadCorridorIndex(roads);
  const m={paving:1,cap:2,teal:3,dark:4,glass:5,blue:6,red:7,wood:8,white:9,steel:10};
  const points=[],images=[],paints=[];
  let tris=0;
  ctx.LMK={put(mat,g){
    assert.ok(mat);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++)points.push([p.getX(i),p.getY(i),p.getZ(i)]);
    tris+=(g.index?.count??p.count)/3;
    g.dispose();
  }};
  ctx.mkCanvasPBR=(w,h,k,draw,opts)=>{
    assert.ok(!opts.emissive && opts.alphaTest>0 && w<=512);
    const painter=new Proxy({},{get:(target,key)=>(...args)=>{
      if (key==='ellipse')paints.push(args);
      assert.ok(args.every(Number.isFinite));
    }});
    draw(painter,w,h);return k;
  };
  ctx.addTexturedPanel=(...args)=>images.push(args);
  const f=buildSiantarVerge(ctx,m);
  assert.ok(paints.length>40 && images.length===2);
  assert.ok(images.every(([key,w,h,d,g,u,v,y,rot])=>v>5.9 && rot===Math.PI/2));
  const check=(x,y,z)=>{
    assert.ok(Number.isFinite(x+y+z));
    const margin=index.minGroundEdgeClearance(x,z,{maxDist:13});
    assert.ok(margin>.25,'asphalt '+[x,z,margin]);
    assert.ok(x<-1913,'bridge easement');
    for(const outline of [school,hospital,river]){
      assert.ok(!pointInRing(x,z,outline)&&distToRingBoundary(x,z,outline)>2.6,'site intrusion '+[x,z]);
    }
    const v=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
    if(y>.28)assert.ok(v>3.76,'walkway obstruction '+v);
  };
  for(const p of points)check(...p);
  assert.ok(tris<1950&&tris>700);
  const bikes=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.equal(bikes.length,11);
  for(const bike of bikes) {
    assert.equal(bike.kind,'moto');
    const frame=ctx.LK.frame(bike.x,bike.z,-bike.yaw);
    for(const u of [-.94,.94])for(const v of [-.38,.38]) {
      const [x,z]=frame.P(u,v);check(x,1,z);
    }
  }
});
