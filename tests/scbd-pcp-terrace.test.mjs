import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { buildPcpLeisureDeck, buildPcpArrivalName } from '../src/world/landmarks/scbd-pcp-terrace.js';

const terrain=(suffix)=>JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
const mats=Object.fromEntries('deck coping liner water metal soil timber stone'.split(' ').map(k=>[k,k]));
for(const suffix of ['', '-canonical']) test('PCP club geometry stays on its own podium and pedestrian ground '+suffix, async()=>{
  const rs=terrain(suffix),q=rs[0].q;
  const p= a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const footprint=id=>p(rs.find(r=>r.id===id).r[0]);
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m, streetStreamer:{enqueueShrubs(){}}};
  initMath(ctx);await initLandmarkToolkit(ctx);
  ctx.roadIntel=createRoadCorridorIndex(rs.filter(r=>r.k==='r'&&!r.y&&p(r.p).some(([x,z])=>x>-2200&&x<-2010&&z>4780&&z<4955)).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,p(r.p),false))})));
  const tower=footprint('w498714773'), podium=footprint('w1244589742');
  let triangles=0,waterDepth=[];
  ctx.LMK={put(m,g,id){
    assert.equal(id,82);
    const a=g.attributes.position;assert.ok(a.array.every(Number.isFinite),m);
    triangles+=(g.index?.count??a.count)/3;
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      if(y>6){
        assert.ok(pointInRing(x,z,podium),m+' podium seam '+[x,z]);
        assert.ok(!pointInRing(x,z,tower),m+' tower overlap '+[x,z]);
      }else assert.ok(ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:12})>.48);
      if(m==='water')waterDepth.push(y);
    }
    g.dispose();
  }};
  const r=buildPcpLeisureDeck(ctx,{fid:82,ring:ctx.orient([podium])[0]},mats,22.35);
  assert.ok(r&&r.basins.length===3&&r.shrubs.length>24);
  assert.ok(Math.abs(Math.hypot(r.pool[1][0]-r.pool[0][0],r.pool[1][1]-r.pool[0][1])-25)<1e-6);
  assert.ok(waterDepth.length&&Math.max(...waterDepth)<22.28);
  let signs=0;
  assert.ok(buildPcpArrivalName(ctx,82,mats,()=>signs++));
  assert.equal(signs,1);
  assert.ok(triangles<1700,'triangles: '+triangles);
});
