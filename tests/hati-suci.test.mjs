import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import { restoreHatiSuciCourt } from '../src/world/landmarks/hati-suci-plan.js';
import { hatiSuciSchool, kampungBaliSchool, hatiSuciPark, hatiSuciWing, wismaSakura } from '../src/world/landmarks/hati-suci.js';

for (const suffix of ['', '-canonical']) test('Hati Suci: open courts, school, office and access '+suffix, async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=rows[0].q, pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const sites=['r7296736','w491571527','w155111946','w497048607','w497097016','w497097017','w497096981'];
  const b=rows.filter(r=>r.k==='b');
  const materials=Object.fromEntries('stoneLM matWhiteClean matTerra matAndesite matDarkCharc matCoolGrey roofLM tileM w1SkyGlass spbuYel woodLM matCemLawn matCourtGreen matAluSilver matTaCream matHarkitTeal'.split(' ').map(k=>[k,k]));
  const ctx={...materials,Qd:q,REC:{b,r:rows.filter(r=>r.k==='r'),a:rows.filter(r=>r.k==='a'),p:[]},pts2,WORLD_ANCHORS:{},state:{},goldM:'gold',patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const n=b.length;
  const dup=b.filter(r=>/^r7296736(_o1)?$/.test(r.id));
  const stale={b:structuredClone(dup),a:ctx.REC.a.filter(r=>r.id!=='w497048608')};
  restoreHatiSuciCourt(stale);
  assert.deepEqual(stale.b,dup,'unverified relation should remain untouched');
  restoreHatiSuciCourt(ctx.REC);
  restoreHatiSuciCourt(ctx.REC);
  assert.equal(n,b.length,'packed building indices changed');
  const school=b.filter(r=>/^r7296736(_o1)?$/.test(r.id)&&!r._skipOverlap);
  assert.equal(school.length,1);
  assert.equal(b.filter(r=>r._hatiSuciCourtFill && r._skipOverlap).length,1);
  assert.ok(!school[0]._hatiSuciCourtFill);
  assert.equal(school[0].r.length,2);
  const court=pts2(school[0].r[1]);
  const roads=rows.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&pts2(r.p).some(([x,z])=>x>-1210&&x<-950&&z>-150&&z<135));
  const records=sites.map((id,fid)=>{
    const r=b.find(r=>r.id===id&&!r._skipOverlap);
    return {r,fid,ring:ctx.orient(r.r.map(pts2))[0]};
  });
  const solid=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const checks=createGeoAuditSession({enabled:true}), parts=[], peaks=sites.map(()=>0);
  let lane=''; let count=0;
  ctx.LMK={put(mat,g,id){
    assert.ok(mat && (id===-1||sites[id]),'missing material/owner: '+mat+' '+id);
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    count+=(g.index||p).count/3;
    checks.record(g,{role:'landmark',id:sites[id]||lane});
    parts.push({g,mat,id,lane,model:new THREE.Mesh(g,solid)});
    for(let i=0;i<p.count;i++)if(id>=0)peaks[id]=Math.max(peaks[id],p.getY(i));
  }};
  lane='hati'; hatiSuciSchool(ctx,materials,records[0],'green');
  lane='sdn'; kampungBaliSchool(ctx,materials,records[1],'green');
  lane='rptra'; hatiSuciPark(ctx,materials,'green');
  lane='sakura'; wismaSakura(ctx,materials,records[2]);
  for (const rec of records.slice(3)) {
    lane=rec.r.id; hatiSuciWing(ctx,materials,rec,'green');
  }
  const neighbours=b.filter(r=>!sites.includes(r.id)&&!r._skipOverlap&&pts2(r.r[0]).some(
    ([x,z])=>x>-1180&&x<-990&&z>-130&&z<115)).map(r=>[r.id,pts2(r.r[0])]);
  for(const [x,z] of ctx.state.EXTRA_TREES) for(const [id,r] of neighbours){
    assert.ok(!pointInRing(x,z,r)&&distToRingBoundary(x,z,r)>1.2,'tree in neighbouring footprint '+id);
  }
  const probe=(x,z)=>new THREE.Raycaster(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0))
    .intersectObjects(parts.map(p=>p.model),false)[0]?.point.y ?? 0;
  for(const lite of [false,true]){
    const intel=createRoadCorridorIndex(roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite))})));
    const D=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:20,driveOnly:true});
    const ground={};
    for (const {g,mat,lane} of parts) {
      const p=g.attributes.position;
      for (let j=0;j<p.count;j++) {
        if(p.getY(j)>.49)continue;
        const x=p.getX(j),z=p.getZ(j),d=D(x,z);
        if(!ground[lane]||ground[lane].d>d)ground[lane]={d:+d.toFixed(3),x:+x.toFixed(2),z:+z.toFixed(2),mat:typeof mat==='string'?mat:'stone'};
      }
    }
    const trees=ctx.state.EXTRA_TREES.filter(([x,z])=>D(x,z)<1.05||records.some(r=>pointInRing(x,z,r.ring) && !pointInRing(x,z,court)));
    t.diagnostic(JSON.stringify({lite,minRoad:Math.min(...Object.values(ground).map(v=>v.d)),count,nativeTrees:ctx.state.EXTRA_TREES.length}));
    assert.ok(Object.values(ground).every(p=>p.d>=.02),'wall or landing in carriageway');
    assert.equal(trees.length,0,'tree in carriageway or building');
    for(const car of ctx.WORLD_ANCHORS.parkedVehicles){
      assert.ok(D(car.x,car.z)>2);
      assert.ok(!records.some(r=>pointInRing(car.x,car.z,r.ring)));
    }
  }
  assert.ok(count<15500,'unbounded geometry growth');
  for(const [x,z] of [[-1096,29],[-1101,41],[-1096,20],[-1133,-50],[-1158,-19]]){
    const y=probe(x,z);
    assert.ok(y>.2&&y<.42,'missing surface or unexpected roof over court at '+x+' '+z+': '+y);
  }
  assert.ok(probe(-1144,-46)>4 && probe(-1144,-46)<5,'open pavilion roof');
  assert.ok(probe(-1141,-14)>7,'school street wing');
  assert.ok(probe(-1100,-82)>18 && probe(-1100,-82)<19,'five office storeys');
  assert.ok(probe(-1100,-71)<.2,'open parking aisle');
  assert.ok(peaks.every((y,i)=>Math.abs(y-[10.15,9.62,19.86,9.5,10.5,5.55,10.5][i])<.01));
  for (const [x,z] of ctx.state.EXTRA_TREES.filter(([x,z])=>pointInRing(x,z,court))) {
    assert.ok(distToRingBoundary(x,z,court)>3.6);
    assert.ok(!pointInRing(x,z,pts2(rows.find(r=>r.id==='w497048608').r[0])));
  }
  assert.deepEqual(auditGeometryTopology(checks.parts).slice(0,2),[]);
  assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.length,5);
  assert.equal(ctx.state.EXTRA_TREES.filter(([x,z])=>pointInRing(x,z,court)).length,5);
  assert.ok(peaks.every(v=>v>5));
  for(const {g} of parts)g.dispose();
  solid.dispose();
});
