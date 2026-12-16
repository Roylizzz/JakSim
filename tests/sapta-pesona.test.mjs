import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { MONAS_PARK_CLEANUP_IDS, MONAS_RING_CURATION } from '../src/world/landmarks/monas-park-bi.js';
import { saptaExterior, indosatExterior, merdekaExterior, foldedRoof, northExterior, frontage } from '../src/world/landmarks/sapta-pesona.js';

const owners = {
  w497570489:saptaExterior, w121716527:indosatExterior, w497570491:merdekaExterior, w1466121935:foldedRoof,
  w492953272:northExterior, w28932386:northExterior, w28932388:northExterior, w497570494:northExterior,
};
for (const suffix of ['', '-canonical']) test('SW Monas: roofs, open frontage and clear parked anchors '+(suffix||'default'),async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const local=a=>a.some(([x,z])=>x>-780&&x<-518&&z>-651&&z<-293);
  const b=data.filter(r=>r.k==='b'&&local(pts2(r.r[0])));
  const rds=data.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&local(pts2(r.p)));
  const ctx={Qd:q,REC:{b,p:[]},pts2,WORLD_ANCHORS:{},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const outlines=b.filter(r=>!MONAS_PARK_CLEANUP_IDS.has(r.id)).map(r=>pts2(r.r[0]));
  ctx.inBld=(x,z,d)=>outlines.some(p=>pointInRing(x,z,p)||distToRingBoundary(x,z,p)<d);
  const basic=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const m=Object.fromEntries('white silver dark stone slate teal sky smoke grass red blue pool champagne glass sand pave'.split(' ').map(k=>[k,basic]));
  const audit=createGeoAuditSession({enabled:true}), models=new Map();
  let tris=0;
  const ids=Object.keys(owners);
  ctx.LMK={put(mat,g,id) {
    assert.ok(mat); assert.ok(id===-1 || ids[id]);
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    tris+=(g.index||g.attributes.position).count/3;
    audit.record(g,{role:'landmark',id:ids[id]||'frontage'});
    if(!models.has(id))models.set(id,[]);
    models.get(id).push(new THREE.Mesh(g,basic));
  }};
  ctx.FT=ids.map(id=>({kind:'b',rec:b.find(x=>x.id===id)}));
  for(const [fid,id] of ids.entries()){
    const r=b.find(x=>x.id===id);
    owners[id](ctx,{r,fid,baseRing:ctx.orient(r.r.map(pts2))[0]},m);
  }
  function top(id,x,z) {
    const ray=new THREE.Raycaster(new THREE.Vector3(x,160,z),new THREE.Vector3(0,-1,0));
    return ray.intersectObjects(models.get(id),false)[0]?.point.y||0;
  }
  const FT=ctx.FT.slice(0,3).map(f=>({...f,rec:{...f.rec,h:MONAS_RING_CURATION[f.rec.id].h}}));
  const picker=createAnalyticalPicker({FT,pts2});
  const pickTop=(x,z)=>160-(picker.pickRay({x,y:160,z},{x:0,y:-1,z:0})[0]?.d||160);
  assert.equal(pickTop(-654,-482),96);
  assert.ok(pickTop(-640,-511)<25 && pickTop(-640,-511)>22);
  assert.ok(pickTop(-658,-446)<17 && pickTop(-658,-446)>16);
  assert.ok(pickTop(-631,-384)<23 && pickTop(-631,-384)>20);
  assert.equal(pickTop(-679,-384),114.8);
  assert.equal(pickTop(-739,-478),135);
  assert.match(MONAS_RING_CURATION.w497570489.n,/Kementerian Pariwisata/);
  assert.equal(FT[0].placeNameAlias,'Gedung Sapta Pesona · Kemenparekraf RI');
  assert.equal(FT[1].placeNameAlias,undefined);
  assert.equal(b.find(r=>r.id===ids[0]).lv,25);
  assert.ok(top(0,-653,-482)>95);
  for(const z of [-511,-454])assert.ok(top(0,-640,z)>22&&top(0,-640,z)<25);
  assert.ok(top(0,-658,-446)>16&&top(0,-658,-446)<17);
  assert.ok(top(0,-630,-482)>6&&top(0,-630,-482)<8);
  assert.ok(top(1,-631,-384)>22 && top(1,-631,-384)<23);
  assert.ok(top(1,-679,-384)<111 && top(1,-679,-384)>108);
  assert.ok(top(2,-739,-478)>134 && top(2,-739,-478)<136);
  assert.ok(top(3,-631,-355)>9&&top(3,-631,-355)<12);
  assert.ok(top(4,-625,-564)>11&&top(4,-625,-564)<13);
  assert.equal(top(5,-702,-553),0,'roof box in L-shaped void');
  assert.ok(top(6,-713,-553)>66);
  for(const id of ['ov_05765d99ee','ov_141b14939a','ov_c69efd73da'])assert.ok(MONAS_PARK_CLEANUP_IDS.has(id));
  for(const lite of [true,false]) {
    ctx.state={EXTRA_TREES:[]};ctx.WORLD_ANCHORS={};
    const intel=ctx.roadIntel=createRoadCorridorIndex(rds.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite))})));
    const {rows,beds,trees}=frontage(ctx,m);
    const parked=ctx.WORLD_ANCHORS.parkedVehicles||[];
    t.diagnostic(JSON.stringify({lite,tris,rows:rows.length,beds:beds.length,trees:trees.length,parked:parked.length,treeClearance:Math.min(...trees.map(([x,z])=>intel.minGroundEdgeClearance(x,z,{maxDist:20})))}));
    assert.ok(rows.length>=22&&parked.length>=12&&rows.length>parked.length);
    assert.ok(trees.length>=18&&beds.length>=10);
    for(const {x,z,w,d} of beds) assert.ok(!intel.findGroundRoadAtFootprint(x,z,1,0,w/2,d/2,.18,true));
    for(const {x,z} of parked) {
      assert.ok(rows.some(r=>r.x===x&&r.z===z));
      assert.ok(!intel.findGroundRoadAtFootprint(x,z,1,0,1.1,2.57,.16,true));
      assert.ok(!ctx.inBld(x,z,2.45));
    }
    for(const [x,z] of trees) {
      assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:20})>1.94,[x,z].join(','));
      assert.ok(!ctx.inBld(x,z,2.05));
    }
  }
  assert.deepEqual(auditGeometryTopology(audit.parts).slice(0,4),[]);
  assert.ok(tris<44000);
  for(const list of models.values())for(const mesh of list)mesh.geometry.dispose();
  basic.dispose();
});
