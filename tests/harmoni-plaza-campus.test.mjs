import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { initHarmoniPlazaCampus } from '../src/world/landmarks/harmoni-plaza-campus.js';

const ids=['w121986330','w121986292','w493644114'];
for(const name of ['world','world-canonical']) test(name+' Harmoni: access, roofs and 3 ownership claims',async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+name+'.json.gz',import.meta.url))));
  const q=data[0].q, decode=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:(m,k)=>k,archGlassPBR:(m,k)=>k};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-1150&&x<-790&&z<-1500&&z>-1730))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const calls=[],tops={},base={};
  Object.assign(ctx,ctx.LK,{stoneLM:'stone',matAndesite:'andesite',w1SkyGlass:'sky',
    addDet(fid,fn){
      calls.push(fid);
      const row=data.find(r=>r.id===fid);
      assert.ok(row,fid);
      base[fid]=ctx.orient(row.r.map(decode))[0];
      fn({fid,ring:base[fid]});
    },
    LMK:{put(m,g,fid) {
      const p=g.attributes.position;
      assert.ok(m&&p.count&&p.array.every(Number.isFinite));
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        tops[fid]=Math.max(tops[fid]||0,y);
        if(y<3) assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:12})>.05,'road '+[fid,m,x,y,z]);
        if((fid===ids[0]&&m==="hpSlate"&&y>28.2)||y>({w121986330:29,w121986292:43,w493644114:11.5})[fid])
          assert.ok(pointInRing(x,z,base[fid]),'roof '+[fid,m,x,y,z]);
      }
      g.dispose();
    }}
  });
  initHarmoniPlazaCampus(ctx);
  assert.deepEqual(calls,ids);
  assert.ok(tops.w121986292>42&&tops.w121986330>29&&tops.w493644114<13);
});
