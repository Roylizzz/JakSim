import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createGeoAuditSession, runGeoAudit } from '../src/world/arch/geo-audit.js';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { gambirGates, cutGambirKerb, GAMBIR_FRONTAGE } from '../src/world/streetscape/gambir-crossovers.js';
import { initGambirStreets } from '../src/world/landmarks/gambir-streets.js';

for (const suffix of ['', '-canonical']) test('Tanah Abang I: civic drops + Krukut service shoulder '+(suffix||'core'),async()=>{
  const atlas=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=atlas[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=p=>p.some(([x,z])=>x>-1130 && x<-655 && z>-1640 && z<-1220);
  const by=k=>atlas.filter(r=>r.k===k);
  const ctx={REC:{b:by('b'),w:by('w')},Qd:q,pts2:decode,patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  ctx.ROADS=by('r').filter(r=>!r.y && near(decode(r.p))).map(r=>({
    r, pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false)),
    y0:({primary:0.488,tertiary:0.4,unclassified:0.34,living_street:0.32,service:0.302}[r.c]||0.3)
       +(parseInt(r.id.slice(1))%17)/17*0.014
  }));
  const rd=ctx.ROADS.find(v=>v.r.id===GAMBIR_FRONTAGE);
  const gates=gambirGates(rd);
  assert.equal(gates.length,4);
  const pts=[];
  for(let s=0;s<rd.pl.L;s+=4.2) pts.push([...rd.pl.at(s),s]);
  pts[3]=null;
  const split=cutGambirKerb(pts,rd,-1);
  assert.equal(split[3],null);
  assert.equal(cutGambirKerb(pts,rd,1),pts);
  assert.equal(cutGambirKerb(pts,{r:{id:'w28934608'}},-1),pts);
  for(const [a,b] of gates) {
    for (const s of [a,b]) assert.ok(split.some(p=>p && Math.abs(s-p[4])<1e-5));
    for(let i=1;i<split.length;i++) if (split[i-1]&&split[i]) {
      assert.ok(split[i-1][4]>=b-1e-5 || split[i][4]<=a+1e-5,'kerb bridges a gate');
    }
  }
  const before=JSON.stringify(ctx.ROADS);
  const index=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
  const river=ctx.REC.w.find(w=>w.id==='w562357833');
  const wet=createRoadCorridorIndex([{...river,c:'service',pts:decode(river.p)}]);
  const walls=ctx.REC.b.map(r=>decode(r.r[0])).filter(near);
  const counts={}, finishes={}, ramps=new Set();
  const audit=createGeoAuditSession({enabled:true});
  assert.ok(wet.minGroundEdgeClearance(...decode(river.p)[1])<0);
  let vertices=0, rail=0, minimum=100;
  ctx.LMK={put(mat,g,id) {
    assert.equal(id,-1);
    audit.record(g,{id:mat,role:'street'});
    const p=g.attributes.position;
    vertices+=p.count;
    finishes[mat]=p.count;
    assert.ok(p.count && p.array.every(Number.isFinite));
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i), z=p.getZ(i), y=p.getY(i);
      const hit=index.queryGroundRoad(x,z,{driveOnly:false});
      counts[hit.roadId]=(counts[hit.roadId]||0)+1;
      if(y>.6) {
        assert.equal(hit.roadId,GAMBIR_FRONTAGE);
        assert.ok(hit.nz<0 && hit.edgeClearance<.52);
        rail++;
      }
      assert.ok(y>-.09 && y<1.17);
      if(hit.edgeClearance<.28) {
        assert.equal(hit.roadId,GAMBIR_FRONTAGE);
        assert.ok(hit.nz>0);
        for(let j=0;j<gates.length;j++) {
          const [a,b]=gates[j], [u,v]=rd.pl.at((a+b)/2);
          if(Math.hypot(hit.projX-u,hit.projZ-v)<.08 && y>rd.y0) ramps.add(j);
        }
      }
      const check=(u,v)=>{
        const d=index.minGroundEdgeClearance(u,v,{driveOnly:false});
        minimum=Math.min(minimum,d);
        assert.ok(d>.025,'inside road '+[u,v,d]);
        assert.ok(wet.minGroundEdgeClearance(u,v)>0.8,'inside Krukut protection');
        assert.ok(!walls.some(r=>pointInRing(u,v,r)),'inside wall');
      };
      check(x,z);
      if(i%3===0) check((x+p.getX(i+1)+p.getX(i+2))/3,(z+p.getZ(i+1)+p.getZ(i+2))/3);
    }
    g.dispose();
  }};
  initGambirStreets(ctx,{solid:(_,key)=>key,iron:'iron',deck:'deck',brick:'brick',tones:['stone']});
  const report=runGeoAudit(audit);
  assert.deepEqual(report.defects,[]);
  assert.equal(ramps.size,4);
  for (const id of [GAMBIR_FRONTAGE,'w28934608','w28934611','w594008569']) assert.ok(counts[id]>300,id);
  assert.ok(rail>30 && finishes.gambirGuide>1000 && finishes.gambirPaver>1000);
  assert.ok(Object.keys(finishes).length<=6 && vertices<22500);
  assert.ok(minimum>.04);
  assert.ok(JSON.stringify(ctx.ROADS)===before);
});
