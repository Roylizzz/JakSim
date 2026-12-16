import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { komdigiKarsa } from '../src/world/landmarks/komdigi-karsa.js';
import * as KD from '../src/world/landmarks/komdigi-site-plan.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import { effectiveCrownRadius, computeTreeInstanceScale, resolveTreeSpeciesIndex } from '../src/world/vegetation/tree-clearance.js';
import { rectIndex } from '../src/world/vegetation/rect-index.js';

for (const suffix of ['', '-canonical']) test('Komdigi / Karsa: continuous elevations, roof fit and clear public frontage '+(suffix||'default'), async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=rows[0].q, pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const hosts=['w28717125','w497570504','w497570502','w656103596'];
  const b=rows.filter(r=>r.k==='b');
  const ctx={Qd:q,REC:{b,p:[]},pts2,WORLD_ANCHORS:{},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const rds=rows.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&pts2(r.p).some(([x,z])=>x>-725&&x<-520&&z>-1065&&z<-898));
  const forms=hosts.map((id,fid)=>({fid,ring:ctx.orient(b.find(r=>r.id===id).r.map(pts2))[0]}));
  const outlines=b.filter(r=>pts2(r.r[0]).some(([x,z])=>x>-725&&x<-520&&z>-1065&&z<-898)).map(r=>pts2(r.r[0]));
  for(const lite of [false,true]) {
    ctx.state={EXTRA_TREES:[]}; ctx.LMK_DETAIL=[]; ctx.CUSTOM_NO_TREE_RECTS=[];ctx.CUSTOM_STERILE_RECTS=[];
    const intel=ctx.roadIntel=createRoadCorridorIndex(rds.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite))})));
    const checks=createGeoAuditSession({enabled:true}), models=hosts.map(()=>[]);
    const basic=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
    let tris=0;
    ctx.LMK={put(m,g,id){
      assert.ok(hosts[id]); assert.ok(g.attributes.position.array.every(Number.isFinite));
      tris+=(g.index||g.attributes.position).count/3;
      checks.record(g,{role:'landmark',id:hosts[id]});
      models[id].push(new THREE.Mesh(g,basic));
    }};
    const m=Object.fromEntries('white silver slate iron blue dark navy stone deck grass emblem'.split(' ').map(k=>[k,basic]));
    const site=komdigiKarsa(ctx,m);
    site.front(forms[0]);site.arrival(0);
    site.rear(forms[1]);site.court(1);site.karsa(forms[2]);site.wing(forms[3]);
    assert.ok(b.some(r=>r.id==='ov_c48085426c'));
    const canopy=[];
    ctx.LMK.put=(mat,g,id)=>{
      assert.equal(id,4);
      canopy.push(new THREE.Mesh(g,basic));
      checks.record(g,{role:'landmark',id:'ov_c48085426c'});
      g.computeBoundingBox();
      if (g.boundingBox.min.y<.1) {
        const {x,z}=g.boundingBox.getCenter(new THREE.Vector3());
        assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:20})>.3);
      }
    };
    site.streetCanopy(4);
    const grounded=canopy.filter(o=>o.geometry.boundingBox.min.y<.1);
    assert.equal(grounded.length,7);
    const pad=grounded.find(o=>o.geometry.boundingBox.max.y<.3);
    assert.ok(pad);
    for(const s of [-1,1]) for(const k of [-1,1]) {
      const [x,z]=ctx.LK.frame(-551.93,-1043.76,.032).P(s*7.04,.36+k*3.18);
      assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:20})>.2);
    }
    canopy.forEach(o=>o.geometry.dispose());
    const a=site.audit;
    const top=(i,x,z)=>new THREE.Raycaster(new THREE.Vector3(x,100,z),new THREE.Vector3(0,-1,0)).intersectObjects(models[i],false)[0]?.point.y||0;
    t.diagnostic(JSON.stringify({lite,tris,roofs:a.roof.map(x=>x.id),trees:a.trees.length,beds:a.beds.length,
      ground:a.ground.map(o=>Math.min(...o.r.map(([x,z])=>intel.minGroundEdgeClearance(x,z,{maxDist:20})))),
      treeRoad:Math.min(...a.trees.map(([x,z])=>intel.minGroundEdgeClearance(x,z,{maxDist:20}))),
      treeWall:Math.min(...a.trees.flatMap(([x,z])=>outlines.map(r=>distToRingBoundary(x,z,r))))}));
    assert.equal(a.signs[0].text,'Kementerian Komunikasi dan Digital RI');
    assert.ok(a.signs[0].w<a.signs[0].span*.65 && a.signs[0].normal[0]>.98);
    assert.deepEqual(forms.map(h=>a.bands.filter(r=>r.id===h.fid).length),[5,6,8,5]);
    assert.ok(a.bands.every(o=>o.recess>=.45));
    assert.deepEqual(a.roof.map(p=>p.id),[0,0,0,1,1,2,2,3]);
    for(const {id,corners} of a.roof)for(const [x,z] of corners)
      assert.ok(pointInRing(x,z,forms[id].ring)&&distToRingBoundary(x,z,forms[id].ring)>1.8);
    assert.ok(top(0,-580,-937)>30 && top(0,-580,-954)<27);
    assert.ok(top(1,-678,-950)>27 && top(1,-673,-950)<27);
    for(const c of KD.COURTS) for(const dx of [-.45,0,.45])for(const dz of [-.45,0,.45]){
      const h=top(1,c.x+c.lx*dx,c.z+c.lz*dz);
      assert.ok(h>.18&&h<.2,'roof or tree bed on court');
    }
    assert.ok(top(2,-580,-1018)>37,'the folding facade must continue across the centre notch');
    assert.equal(a.walks.length,2);
    for (const [i,walk] of a.walks.entries()) {
      const z=i ? -1017.5 : KD.AXIS_Z;
      const face=i ? -570.35 : KD.VERGE_X1;
      const sidewalk=i ? -532.8 : KD.roadCenterX(z)-KD.ROAD_HW-KD.SIDEWALK_W;
      assert.ok(walk[0][0]<=face && walk[1][0]>=sidewalk);
      assert.ok(walk[0][1]<=z-1.49 && walk[3][1]>=z+1.49);
    }
    assert.ok(a.beds.length>=14 && a.trees.length>=14);
    for(const {x,z,w,d} of a.beds)assert.ok(!intel.findGroundRoadAtFootprint(x,z,1,0,w/2,d/2,.18,true));
    for(const [x,z,sp,sc] of a.trees) {
      const radius=effectiveCrownRadius(resolveTreeSpeciesIndex(sp),computeTreeInstanceScale(0,1,sc,false));
      const clearance=Math.min(...outlines.map(r=>distToRingBoundary(x,z,r)));
      assert.ok(clearance>=radius+.42,[x,z,sp,sc,radius,clearance].join(' '));
      assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:20})>=radius,[x,z,sp,radius].join(' '));
      assert.ok(!rectIndex(ctx.CUSTOM_NO_TREE_RECTS)(x,z));
      assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:20})>=2.6);
      assert.ok(outlines.every(r=>!pointInRing(x,z,r)&&distToRingBoundary(x,z,r)>=3.5),x+','+z);
    }
    for(const {r} of a.ground)for(const e of ctx.LK.edges(r,.01)){
      for(let v=0;v<e.l;v+=.35) {
        const [x,z]=e.fr.P(v,0);
        assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:20})>.22,x+','+z);
      }
    }
    assert.deepEqual(auditGeometryTopology(checks.parts).slice(0,3),[]);
    assert.ok(tris<30000);
    models.flat().forEach(o=>o.geometry.dispose());basic.dispose();
  }
});

