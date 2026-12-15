import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildMahkamahAgung } from '../src/world/landmarks/mahkamah-agung.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import { isCourtPlazaFill, MA_HOST, MA_FRONTAGE } from '../src/world/streetscape/mahkamah-frontage.js';
import { openCidengKerb } from '../src/world/streetscape/cideng-network.js';

for (const suffix of ['', '-canonical']) test('Mahkamah Agung: facade, open square & public edge '+(suffix || 'default'),async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=rows[0].q, pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const b=rows.filter(r=>r.k==='b'), p=rows.filter(r=>r.k==='p'&&r.pid===MA_HOST);
  const ma=b.find(r=>r.id===MA_HOST), fill=b.find(r=>r.id==='ov_4dff9438b6');
  const removed=b.filter(r=>isCourtPlazaFill(r,b));
  assert.deepEqual(removed.map(r=>r.id),[fill.id]);
  assert.ok(!isCourtPlazaFill(fill,[]));
  assert.ok(!isCourtPlazaFill({...fill,n:'Newly named'},b));
  assert.ok(!isCourtPlazaFill({...fill,heightSource:'survey'},b));
  const ctx={Qd:q,REC:{b,p},pts2,BID:new Map([[ma.id,1]]),WORLD_ANCHORS:{},
    MA_BOUND:[[-196,-1380],[-54,-1379.5]], patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  ctx.FT=[{},{}];
  const rds=rows.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&pts2(r.p).some(([x,z])=>x>-220&&x<-20&&z>-1520&&z<-1320));
  for(const lite of [false,true]) {
    const audit=createGeoAuditSession({enabled:true});
    ctx.state={EXTRA_TREES:[]};
    ctx.archGlassPBR=(m,_,settings)=>{assert.ok(settings.nightLit<.6); return m;};
    ctx.ROADS=rds.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite))}));
    const intel=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
    const labels=new Set();
    let tris=0,peak=0,obstructions=0;
    ctx.LMK={put(m,g,id){
      const pos=g.attributes.position;
      tris+=(g.index||pos).count/3;
      assert.ok([1,-1].includes(id));
      audit.record(g,{role:'landmark',id:'ma'});
      assert.ok(pos.array.every(Number.isFinite));
      for(let i=0;i<pos.count;i++) {
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        peak=Math.max(peak,y);
        if (x>-126&&x<-101 && z>-1401.9&&z<-1389.5 && y>.29) obstructions++;
        if (m===ctx.spireM && y>12.9 && y<14.3 && z>-1419 && z<-1416) labels.add(g.uuid);
      }
      g.dispose();
    },putC(m,g,id){this.put(m,g,id);}};
    const out=buildMahkamahAgung(ctx);
    t.diagnostic(JSON.stringify({lite,tris,peak,labels:labels.size,beds:out.beds.length,lamps:out.lamps.length,
      trees:ctx.state.EXTRA_TREES.length,cars:ctx.WORLD_ANCHORS.parkedVehicles?.length,panels:out.street.panels.length}));
    assert.equal(obstructions,0);
    assert.equal(out.piers.length,4);
    assert.equal(labels.size,13);
    assert.ok(out.front.v[1]>.98);
    assert.ok(Math.abs(peak-ctx.FT[1].top)<.01 && peak>70 && peak<76);
    assert.ok(tris<23000);
    assert.equal(ctx.LMSKIP.size,2);
    assert.ok(out.beds.length>=4 && out.lamps.length>=4 && ctx.state.EXTRA_TREES.length>=8);
    for (const bed of out.beds) assert.ok(!intel.findGroundRoadAtFootprint(bed.x,bed.z,1,0,bed.w/2,bed.d/2,.2,true));
    for (const [x,z] of [...out.lamps,...out.green]) assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:30})>.5);
    assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.length,2);
    for(const {x,z} of ctx.WORLD_ANCHORS.parkedVehicles) assert.ok(!intel.findGroundRoadAtFootprint(x,z,1,0,1.15,2.56,.22,true));
    assert.equal(out.street.panels.length,2);
    for(const panel of out.street.panels) for(const [x,z] of panel) assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:25})>.1);
    assert.equal(out.street.cuts.length,2);
    const {pl}=ctx.ROADS.find(rd=>rd.r.id===MA_FRONTAGE),samples=[];
    for(let d=0;d<pl.L;d+=4.2) samples.push([...pl.at(d),d]);
    const clipped=openCidengKerb(samples,out.street.cuts,1);
    for(const [lo,hi] of out.street.cuts) for(let j=1;j<clipped.length;j++) if(clipped[j-1]&&clipped[j])
      assert.ok(clipped[j-1][4]>=hi-1e-4 || clipped[j][4]<=lo+1e-4);
    assert.equal(openCidengKerb(samples,out.street.cuts,-1),samples);
    const problems=auditGeometryTopology(audit.parts);
    assert.deepEqual(problems.slice(0,3),[]);
  }
});
