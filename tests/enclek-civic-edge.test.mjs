import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad, hasEnclekCustomPaint } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { ENCLEK_IV, ENCLEK_XIII, FRONTAGE, enclekRoadSample, initEnclekIVEdgePaint, initEnclekCivicEdge } from '../src/world/landmarks/enclek-civic-edge.js';
import { WALIKOTA_LIGHT_ROOF, initWalikotaLightRoof } from '../src/world/landmarks/walikota-light-roof.js';
test('Only surveyed Enclek roads replace synthetic paint, no change to other streets',()=>{
  for(const id of [ENCLEK_XIII,'w1108814694',ENCLEK_IV]) assert.equal(hasEnclekCustomPaint(id),true);
  for(const id of ['w28934601','w28934604','w674374095','w1109106083']) assert.equal(hasEnclekCustomPaint(id),false);
});
const opt={driveOnly:false,maxDist:8};
for (const suffix of ['', '-canonical']) test('Enclek edge and hump dry fit '+(suffix||'core'),async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, F=FRONTAGE.sample;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=p=>p.some(([x,z])=>Math.hypot(x-F[0],z-F[1])<145);
  const buildings=data.filter(r=>r.k==='b').map(r=>decode(r.r[0])).filter(near);
  const ctx={REC:{b:data.filter(r=>r.k==='b')},Qd:q,pts2:decode,patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  ctx.ROADS=data.filter(r=>r.k==='r' && !r.y && near(decode(r.p))).map(r=>({
    r, pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false)), y0:0.32
  }));
  const before=JSON.stringify(ctx.ROADS);
  const idx=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
  const counts={hump:0, wall:0};
  const pl=ctx.ROADS.find(v=>v.r.id===ENCLEK_XIII).pl;
  assert.ok(enclekRoadSample(pl,...F).d < 5);
  ctx.LMK={put(m,g,id){
    assert.equal(id,-1);
    const p=g.attributes.position;
    assert.ok(p.count>0 && p.array.every(Number.isFinite));
    const color=m.color.getHex(), hump=color===0xae914b||color===0x505050;
    counts[hump?'hump':'wall']+=p.count;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), z=p.getZ(i);
      assert.ok(!buildings.some(r=>pointInRing(x,z,r)), [m.name,color,x,z].join(' '));
      const clear=idx.minGroundEdgeClearance(x,z,opt);
      if(hump) assert.ok(clear<=0.03, clear);
      else assert.ok(clear>0.28,clear);
    }
    g.dispose();
  }};
  initEnclekCivicEdge(ctx);
  assert.ok(counts.hump>60, JSON.stringify(counts));
  assert.ok(counts.wall>150, JSON.stringify(counts));
  let n=0, sign=0;
  const iv=ctx.ROADS.find(v=>v.r.id===ENCLEK_IV);
  ctx.LMK={put(m,g,id){
    assert.equal(id,-1);
    const p=g.attributes.position;
    g.computeBoundingBox();
    if(g.boundingBox.max.y>1){
      assert.ok(g.boundingBox.min.x>-1078 && g.boundingBox.max.x<-1074,'south sign near junction');
      sign++;
      g.dispose();
      return;
    }
    n+=p.count;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), z=p.getZ(i), delta=enclekRoadSample(iv.pl,x,z).d;
      assert.ok(delta > iv.r.w/2-0.23 && delta < iv.r.w/2-0.1, delta);
    }
    g.dispose();
  }};
  initEnclekIVEdgePaint(ctx);
  assert.ok(n>=120,n);
  assert.equal(sign,3);
  let up=0,down=0,low=0;
  ctx.LMK={put(m,g,id){
    assert.equal(id,-1);
    const p=g.attributes.position, nv=g.attributes.normal;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      assert.ok(idx.minGroundEdgeClearance(x,z,opt)>0.52);
      if(y<0.3){
        assert.ok(pointInRing(x,z,WALIKOTA_LIGHT_ROOF));
        assert.ok(!buildings.some(r=>pointInRing(x,z,r)));
        low++;
      }
      if(i===0 && p.count>=400) {
        if(nv.getY(0)>.9) up++;
        if(nv.getY(0)<-.9) down++;
      }
    }
    g.dispose();
  }};
  initWalikotaLightRoof(ctx);
  assert.ok(up===1 && down===1 && low>8,JSON.stringify({up,down,low}));
  const blocks=(x,z)=>ctx.CUSTOM_NO_TREE_RECTS.some(r=>x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3]);
  assert.ok(WALIKOTA_LIGHT_ROOF.every(p=>blocks(...p)));
  assert.equal(blocks(-1061,-1215),false,'preserve side street and housing trees');
  assert.equal(JSON.stringify(ctx.ROADS),before);
});
