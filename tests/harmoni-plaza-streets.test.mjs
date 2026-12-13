import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { initHarmoniPlazaStreets } from '../src/world/landmarks/harmoni-plaza-streets.js';


const kit = {iron:'iron', deck:'deck', brick:'brick', pave:'pave', tones:['stone','grey','ramp']};
for (const suffix of ['', '-canonical']) test('Harmoni plaza street dry fit: '+(suffix||'core'),async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=p=>p.some(([x,z])=>x>-1180 && x<-730 && z>-1800 && z<-1480);
  const buildings=data.filter(r=>r.k==='b').map(r=>decode(r.r[0])).filter(near);
  const ctx={DX:{stop:data.find(r=>r.k==='stop')},REC:{b:data.filter(r=>r.k==='b')},Qd:q,pts2:decode,patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  ctx.ROADS=data.filter(r=>r.k==='r' && !r.y && near(decode(r.p))).map(r=>({
    r, pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false)),
    y0:({primary:0.488,tertiary:0.4,unclassified:0.34,living_street:0.32,service:0.302}[r.c]||0.3)
       +(parseInt(r.id.slice(1))%17)/17*0.014
  }));
  const stops=ctx.DX.stop.d.filter(([, , n])=>n==='Halte Sekolah'||n==='Sbr. Duta Merlin');
  assert.equal(stops.length,2);
  const colors=new Set();
  const before=JSON.stringify(ctx.ROADS);
  const idx=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
  const counts={}, errors=new Set();
  let batches=0, vertices=0;
  ctx.LMK={put(mat,g,id) {
    assert.equal(id,-1);
    batches++;
    if (mat.color) colors.add(mat.color.getHex());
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
      assert.ok(y>0.14 && y<0.64);
      assert.ok(hit.edgeClearance>0.275);

      for(const [sx,sz,name] of stops) {
        assert.ok(Math.hypot(x-sx*q,z-sz*q)>5,name);
      }
      if(buildings.some(r=>pointInRing(x,z,r))) errors.add([hit.roadId,Math.round(x),Math.round(z)].join());
    }

    g.dispose();
  }};
  initHarmoniPlazaStreets(ctx,kit);
  for(const id of ['w497546913','w497546914','w497546915','w754582367']) assert.ok(counts[id]>900,id);
  assert.deepEqual(colors,new Set([0xd9ad44,0xb89f80]));
  assert.equal(errors.size,0);
  assert.ok(batches<=8);
  assert.ok(vertices<20000);
  assert.ok(JSON.stringify(ctx.ROADS)===before,'must not mutate transport graph');
});
