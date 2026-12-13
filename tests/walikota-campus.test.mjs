import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initSharedLandmarkPalette } from '../src/world/landmarks/shared-palette.js';
import { initPrasastiDistrict, PRASASTI_CURATION } from '../src/world/landmarks/prasasti-district.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { insideBy, edgeDist } from '../src/world/landmarks/prasasti-plan.js';

const ids=['w28934614','w28934615','w496643335','w496804898','w496804897','w155115575','ov_32e11b20d6','ov_9adc57ba0b'];
for (const atlas of ['world','world-canonical']) test(atlas+' Walikota: current assemblies, car route and service roofs',async()=>{
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=raw[0].q, decode=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m,archSolidPBR:(m,k)=>k,archGlassPBR:(m,k)=>k};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=raw.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-1100&&x<-750&&z<-1040&&z>-1280))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const records = new Map(raw.filter(r=>ids.includes(r.id)).map(r=>[r.id,ctx.orient(r.r.map(decode))[0]]));
  const parts=new Map(), calls=new Set();
  const put=(m,g,fid)=>{
    if(!records.has(fid)){g.dispose();return;}
    const p=g.attributes.position;
    assert.ok(m && p.count && p.array.every(Number.isFinite));
    const r=parts.get(fid)??{n:0,top:0,low:Infinity,gap:Infinity,close:null,labels:0,clay:0,plant:0,roofgap:Infinity,clips:0,where:null};
    r.n+=(g.index?.count??p.count)/3;
    if(m==='matTerra')r.clay++;
    if(g.type==='ExtrudeGeometry'&&m==='prWhite'&&p.count>48)r.labels++;
    const entry=records.get(fid);
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      r.top=Math.max(r.top,y);r.low=Math.min(r.low,y);
      if(y<3.18) {
        const gap=intel.minGroundEdgeClearance(x,z,{maxDist:12});
        if(gap<r.gap){r.gap=gap;r.close=[x,y,z];}
        if(y>.51)for(const [id,ring] of records)if(id!==fid&&insideBy(ring,x,z,.02)){r.clips++;r.where=[x,y,z,id];}
      }
      if(fid.startsWith('w49680489')&&y>21.9){
        r.roofgap=Math.min(r.roofgap,insideBy(entry,x,z,0)?edgeDist(entry,x,z):-1);
        r.plant++;
      }
    }
    parts.set(fid,r);
    g.dispose();
  };
  Object.assign(ctx,ctx.LK,{LMK:{put},stoneLM:'stone',goldM:'gold',spireM:'spire',lampLM:'lamp',w1Pool:'pool',
    getB(id) {
      if(!records.has(id))return;
      assert.ok(!calls.has(id),'duplicate assembly: '+id);
      calls.add(id);
      const ring=records.get(id);
      return {fid:id,ring,o:ctx.obbOf(ring)};
    },
    streetStreamer:{enqueueShrubs(){}},
  });
  initSharedLandmarkPalette(ctx);
  initPrasastiDistrict(ctx);
  assert.deepEqual(calls,new Set(ids));
  for(const id of ids){
    assert.equal(PRASASTI_CURATION[id]?.own,true);
    const r=parts.get(id);
    assert.ok(r.gap>.12,'road overlap: '+id+' '+r.gap+' '+r.close);
    assert.equal(r.clips,0,'neighboring structure collision: '+id+' '+r.where);
    assert.ok(r.n>60&&r.low<0&&r.top>3.4,'missing anchored shell '+id);
    if(id.startsWith('w49680489'))assert.ok(r.plant>60&&r.roofgap>=1.8);
  }
  assert.ok(parts.get('w28934614').clay>=6&&parts.get('w28934614').labels>20);
  assert.ok(parts.get('w155115575').top>20&&parts.get('w155115575').top<23);
  assert.ok([...parts.values()].reduce((n,r)=>n+r.n,0)<45000);
});
