import {strict as assert} from 'node:assert';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {buildTheresia, THERESIA_CURATION as hosts} from '../src/world/landmarks/theresia-campus.js';
import {isTheresiaCourtFill} from '../src/world/landmarks/theresia-fill.js';
import {THERESIA_SIDEPARCELS_CURATION as sides} from '../src/world/landmarks/theresia-sideparcels.js';
import {THAMRIN_CFD_SHOWCASE_CURATION as cfd} from '../src/world/landmarks/thamrin-cfd-showcase.js';
import {SABANG_CURATION as sabang} from '../src/world/landmarks/sabang-plan.js';
import {pointInRing,distToRingBoundary,ringSignedArea} from '../src/world/arch/tectonic-kernel.js';
import {createGeoAuditSession,runGeoAudit} from '../src/world/arch/geo-audit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';

test('One Theresia owner per polygon, no stale CFD or Sabang shell',()=>{
  const ids=[...Object.keys(hosts),...Object.keys(sides)];
  assert.equal(ids.length, new Set(ids).size);
  for(const id of ids) {
    assert.equal((hosts[id]??sides[id]).own,true);
    assert.ok(!cfd[id]&&!sabang[id],id+' double-booked');
  }
  const hooks=readFileSync('src/world/landmarks/stage1-central.js','utf8');
  assert.match(hooks,/buildTheresiaSideParcels\(ctx\);\s+addTheresiaStreets\(ctx\);/);
});

for(const suffix of ['','-canonical'])test('Theresia geometry /'+(suffix||'default'),async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync('public/compiled/world'+suffix+'.json.gz')));
  const q=rows[0].q, ids=Object.keys(hosts), FT=ids.map(()=>({}));
  const pts=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const b=rows.filter(r=>r.k==='b'), byId=id=>b.find(r=>r.id===id);
  const records=b.filter(r=>r.r[0][0]*q>-360&&r.r[0][0]*q<100&&r.r[0][1]*q>470&&r.r[0][1]*q<910);
  const ctx={Qd:q,REC:{b,p:[]},state:{},FT,WORLD_ANCHORS:{},pts2:pts,patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);ctx.FT=FT;await initLandmarkToolkit(ctx);
  const roads=rows.filter(r=>r.k==='r'&&!r.y&&pts(r.p).some(([x,z])=>x>-340&&x<80&&z>470&&z<910));
  const intel=ctx.roadIntel=createRoadCorridorIndex(roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),false))})));
  const mats=Object.fromEntries('ivory white arch green glass tile red slate steel dark paving sand grass blue teal clay'.split(' ').map(k=>[k,k]));
  const geo=createGeoAuditSession({enabled:true}),mesh=[],basic=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),count=new Map();
  let triangles=0;
  ctx.LMK={put(mat,g,fid,meta){
    assert.ok(mat && ids[fid]);
    triangles+=(g.index??g.attributes.position).count/3;
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    count.set(ids[fid],(count.get(ids[fid])??0)+1);
    geo.record(g,{fid,role:'landmark',matKey:mat,...meta});
    g.computeBoundingBox();
    mesh.push(new THREE.Mesh(g,basic));
  }};
  ctx.addDet=(id,fn)=>{
    const r=byId(id);assert.ok(r,id);
    fn({fid:ids.indexOf(id),r,ring:ctx.orient(r.r.map(pts))[0]});
  };
  const site=buildTheresia(ctx,mats);
  const ringOf=r=>pts(r.r[0]);
  await t.test('Real open courts replace the five anonymous infills, never surveyed or named records',()=>{
    const ghost=byId('ov_8df877bab9');
    assert.equal(b.filter(r=>isTheresiaCourtFill(r,b)).length,5);
    assert.ok(isTheresiaCourtFill(ghost,b));
    assert.ok(!isTheresiaCourtFill(ghost,[]));
    for(const change of [{n:'survey'},{lv:4},{cf:'high'},{t:'roof'},{heightSource:'surveyed'}])assert.ok(!isTheresiaCourtFill({...ghost,...change},b));
    for(const id of ['w485813909','w485813881'])assert.ok(pts(rows.find(r=>r.id===id).r[0]).some(p=>pointInRing(...p,ringOf(ghost))));
    assert.equal(ctx.FT[ids.indexOf('w486500803')].compoundLabel,'Campus Santa Theresia');
  });
  await t.test('Eave projection counts every square metre exactly once, including the wing returns',()=>{
    assert.equal(site.roofs.length,7);
    for(const {id,facets,base,spine} of site.roofs) {
      const area=facets.reduce((a,f)=>a+Math.abs(ringSignedArea(f)),0);
      assert.ok(Math.abs(area-Math.abs(ringSignedArea(base)))<.001,id+' fold');
      for(const p of spine)assert.ok(pointInRing(...p,base),id);
    }
  });
  await t.test('Three open court surfaces, distinct uncovered futsal deck and road clearance',()=>{
    assert.equal(site.courts.length,4);
    const e=site.extensions[0];
    const real=records.filter(r=>!isTheresiaCourtFill(r,b));
    for(const ring of [...site.courts.map(c=>c.ring),e,...site.beds]){
      for(let i=0;i<ring.length;i++){
        const a=ring[i],c=ring[(i+1)%ring.length];
        for(let k=0;k<13;k++){
          const x=a[0]+(c[0]-a[0])*k/13,z=a[1]+(c[1]-a[1])*k/13;
          const hit=real.find(r=>pointInRing(x,z,ringOf(r)));
          assert.ok(!hit,JSON.stringify([x,z,hit?.id,ring]));
          assert.ok(!intel.findGroundRoadAtFootprint(x,z,1,0,.08,.08,.05,true));
        }
      }
    }
    for(const {kind,ring,y} of site.courts){
      const [x,z]=ctx.centroid(ring);
      const ray=new THREE.Raycaster(new THREE.Vector3(x,40,z),new THREE.Vector3(0,-1,0));
      const h=ray.intersectObjects(mesh,false)[0]?.point.y;
      assert.ok(h>=y&&h<=y+.18,kind+' '+h);
      if(kind==='futsal')assert.ok(y>12 && ring.every(p=>pointInRing(...p,e)));
    }
  });
  await t.test('No planters or tree roots inside buildings, on playing areas or on the road',()=>{
    assert.ok(site.trees.length>=16);
    for(const [x,z] of site.trees){
      assert.ok(!site.courts.some(({ring})=>pointInRing(x,z,ring)),[x,z].join());
      assert.ok(!records.some(r=>!isTheresiaCourtFill(r,b)&&pointInRing(x,z,ringOf(r))),[x,z].join());
      assert.ok(!intel.findGroundRoadAtFootprint(x,z,1,0,1,1,.28,true));
    }
  });
  await t.test('Batched finite geometry, all 12 owned hosts and bounded tessellation',()=>{
    const defects=runGeoAudit(geo);
    t.diagnostic(JSON.stringify({triangles,trees:site.trees.length,parts:mesh.length,errors:defects.byCode}));
    assert.equal(count.size,12);
    assert.ok(triangles<43000);
    assert.deepEqual(defects.byCode,{},JSON.stringify(defects.defects[0]));
  });
  for(const m of mesh)m.geometry.dispose();basic.dispose();
});

