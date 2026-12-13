import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { initPrasastiStreets } from '../src/world/landmarks/prasasti-streets.js';
import { POLY, insideBy } from '../src/world/landmarks/prasasti-plan.js';

const kit = {iron:'iron', deck:'deck', brick:'brick', pave:'pave', tones:['stone','grey','ramp']};
for (const suffix of ['', '-canonical']) test('Prasasti street dry fit: '+(suffix||'core'),async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=p=>p.some(([x,z])=>x>-1040 && x<-755 && z>-1320 && z<-1110);
  const buildings=data.filter(r=>r.k==='b').map(r=>decode(r.r[0])).filter(near);
  const ctx={REC:{b:data.filter(r=>r.k==='b')},Qd:q,pts2:decode,patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  ctx.ROADS=data.filter(r=>r.k==='r' && !r.y && near(decode(r.p))).map(r=>({
    r, pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false)),
    y0:({tertiary:0.4,unclassified:0.34,living_street:0.32,service:0.302}[r.c]||0.3)
       +(parseInt(r.id.slice(1))%17)/17*0.014
  }));
  const before=JSON.stringify(ctx.ROADS);
  const idx=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
  const counts={}, errors=new Set();
  let batches=0, vertices=0;
  ctx.LMK={put(mat,g,id) {
    assert.equal(id,-1);
    batches++;
    const p=g.attributes.position;
    vertices+=p.count;
    assert.ok(p.count && p.array.every(Number.isFinite));
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i), z=p.getZ(i), y=p.getY(i);
      if (i%3===0) {
        const cx=(x+p.getX(i+1)+p.getX(i+2))/3, cz=(z+p.getZ(i+1)+p.getZ(i+2))/3;
        assert.ok(idx.minGroundEdgeClearance(cx,cz,{driveOnly:false})>0.27);
        assert.ok(!buildings.some(r=>pointInRing(cx,cz,r)));
      }
      const hit=idx.queryGroundRoad(x,z,{driveOnly:false});
      counts[hit.roadId]=(counts[hit.roadId]||0)+1;
      assert.ok(y>0.14 && y<0.45);
      assert.ok(hit.edgeClearance>0.275);
      assert.ok(!insideBy(POLY,x,z,0));
      if(buildings.some(r=>pointInRing(x,z,r))) errors.add([hit.roadId,Math.round(x),Math.round(z)].join());
    }
    if(mat==='ramp') {
      g.computeBoundingBox();
      assert.ok(g.boundingBox.min.y<0.27 && g.boundingBox.max.y>0.4);
    }
    g.dispose();
  }};
  initPrasastiStreets(ctx,kit);
  for(const id of ["w28934608","w386578298","w674374080","w674374091","w556948833","w496643307","w496643306"]) assert.ok(counts[id]>=30,id);
  assert.equal(errors.size,0);
  assert.equal(batches,6);
  assert.ok(vertices<12000);
  assert.equal(JSON.stringify(ctx.ROADS),before);
});
