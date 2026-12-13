import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { buildCideng02, lematangFace } from '../src/world/landmarks/cideng-02.js';

const ownership=readFileSync('src/world/buildings/osm-buildings.js','utf8');
const emit=readFileSync('src/world/landmarks/tomang-cideng.js','utf8');
for(const id of ['world','world-canonical'])test(id+' SDN Cideng 02: one frontage, two missing-height intrusions in yard, clear school gate',async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+id+'.json.gz',import.meta.url))));
  const q=data[0].q,decode=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},patch:m=>m,state:{},hj:()=>.5};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const rec=k=>data.find(r=>r.id===k);
  const ring=ctx.orient(rec('w155110159').r.map(decode))[0];
  const f=lematangFace(ctx.LK,ring);
  assert.ok(f.v[1]>.95 && lematangFace(ctx.LK,ring.toReversed()).v[1]>.95);
  const u=(x,z)=>(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1];
  const v=(x,z)=>(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
  for(const k of ['ov_49b38868cb','ov_692a7e807a']){
    const r=rec(k);
    assert.equal(r.cf,'low');assert.equal(r.heightSource,'missing_procedural_estimate');
    assert.ok(ownership.includes("r.id === '"+k+"'"));
    for(const p of decode(r.r[0]))assert.ok(Math.abs(u(...p))<25.3&&v(...p)>0&&v(...p)<18.3);
  }
  assert.match(ownership,/w155110159: .*own:true/);
  assert.match(emit,/addDet\('w155110159', b => buildCideng02/);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-2100&&x<-1815&&z>-1350&&z<-1170))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const index=createRoadCorridorIndex(roads);
  let tris=0,roof=0,clear=Infinity,atlas=[];
  Object.assign(ctx,{matTerra:1,matWhiteClean:2,matAndesite:3,matCourtGreen:4,matDarkCharc:5,matCoolGrey:6,matCourtBlue:7,matSolar:8,woodLM:9});
  ctx.streetStreamer={enqueueShrubs(k,rows){atlas.push(...rows);}};
  ctx.LMK={put(mat,g,fid){
    assert.ok(mat);assert.equal(fid,3);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      clear=Math.min(index.minGroundEdgeClearance(x,z,{maxDist:25}),clear);
      roof=Math.max(roof,y);
      if(v(x,z)>2&&y>.38&&y<3)assert.ok(Math.abs(u(x,z)-13.82)>1.98,'gate obstruction');
      if(v(x,z)>3.2&&v(x,z)<13.9&&Math.abs(u(x,z)+3.8)<14.8)assert.ok(y<.32,'blocked play area');
    }
    tris+=(g.index?.count??p.count)/3;
    g.dispose();
  }};
  buildCideng02(ctx,{fid:3,ring},10);
  assert.ok(clear>.35&&clear<.85,'road margin '+clear);
  assert.ok(roof>10.5&&roof<10.7);
  assert.ok(tris>1700&&tris<7700,'triangle budget '+tris);
  assert.equal(ctx.state.EXTRA_TREES.length,5);
  assert.equal(atlas.length,28);
  console.log({id,tris,clear});
});
