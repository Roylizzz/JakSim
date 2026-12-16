import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { soedirmanExterior, westWingExterior, mandiriExterior } from '../src/world/landmarks/mni-south.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';

for (const suffix of ['', '-canonical']) test('Museum Nasional: three southwest neighbours, decks, arcade and curb '+suffix, async t=>{
  const rows = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=rows[0].q, pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const sites=['r7237601','w292272621','w122152097'];
  const b=rows.filter(r=>r.k==='b');
  const ctx={Qd:q,REC:{b,p:[]},pts2,WORLD_ANCHORS:{},goldM:'gold',patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const roads=rows.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&pts2(r.p).some(([x,z])=>x>-830&&x<-520&&z>-840&&z<-640));
  const forms=sites.map(id=>ctx.orient(b.find(r=>r.id===id).r.map(pts2)));
  const museum=ctx.orient(b.find(r=>r.id==='r9123397').r.map(pts2))[0];
  const other=b.filter(r=>!sites.includes(r.id)&&pts2(r.r[0]).some(([x,z])=>x>-810&&x<-520&&z>-825&&z<-665)).map(r=>[r.id,pts2(r.r[0])]);
  const m=Object.fromEntries('white black glass warm cream stone slate alu red grass sand deck'.split(' ').map(k=>[k,k]));
  const basic=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  for(const lite of [false,true]) {
    ctx.state={};ctx.CUSTOM_STERILE_RECTS=[];ctx.CUSTOM_NO_TREE_RECTS=[];
    ctx.ROADS=roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite))}));
    const intel=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
    const checks=createGeoAuditSession({enabled:true}), peaks=[0,0,0], counts=[0,0,0];
    const ground=[Infinity,Infinity,Infinity], offenders=new Set(), models=[[],[],[]];
    let letters=0, threshold=Infinity;
    ctx.LMK={put(mat,g,id){
      assert.ok(mat && sites[id]);
      const pos=g.attributes.position;
      assert.ok(pos.array.every(Number.isFinite));
      counts[id]+=(g.index||pos).count/3;
      checks.record(g,{role:'landmark',id:sites[id]});
      if(g.type==='ExtrudeGeometry' && g.parameters.options.depth<.17 && ['white','gold'].includes(mat)) letters++;
      for(let i=0;i<pos.count;i++) {
        const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
        peaks[id]=Math.max(peaks[id],y);
        assert.ok(!pointInRing(x,z,museum),'overlaps museum');
        if(y<.4) {
          const d=intel.minGroundEdgeClearance(x,z,{maxDist:15,driveOnly:true});
          ground[id]=Math.min(ground[id],d);
          if (mat==='deck'&&id===2) threshold=Math.min(threshold,d);
        }
        for (const [otherId,r] of other) if(pointInRing(x,z,r)) offenders.add(otherId);
      }
      models[id].push(new THREE.Mesh(g,basic));
    }};
    soedirmanExterior(ctx,0,forms[0],m);
    westWingExterior(ctx,{fid:1,baseRing:forms[1][0]},m);
    mandiriExterior(ctx,{fid:2,baseRing:forms[2][0]},m);
    t.diagnostic(JSON.stringify({lite,counts,peaks,letters,ground,offenders:[...offenders],threshold,claims:ctx.CUSTOM_STERILE_RECTS.length}));
    assert.equal(b.find(r=>r.id===sites[2]).lv,12);
    assert.ok(letters>=50,'raised letters missing');
    assert.ok(25<peaks[0] && peaks[0]<27 && Math.abs(peaks[1]-17.92)<.01 && peaks[2]>44 && peaks[2]<45);
    assert.deepEqual([...offenders],[]);
    const probe=(id,x,z) => new THREE.Raycaster(new THREE.Vector3(x,100,z), new THREE.Vector3(0,-1,0)).intersectObjects(models[id],false)[0]?.point.y ?? 0;
    assert.ok(probe(0,-662,-722)<.3,'floating roof in the open side court');
    assert.ok(probe(0,-608,-706)<.3,'inner court flooded by roof');
    assert.ok(probe(0,-630,-755)>9.4,'side wing roof relief missing');
    assert.ok(probe(1,-692,-720)>17.4);
    for (const [x,z] of ctx.state.EXTRA_TREES) {
      assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:20})>=2.6);
      assert.ok(!pointInRing(x,z,forms[2][0])&&distToRingBoundary(x,z,forms[2][0])>=3);
    }
    assert.equal(ctx.state.EXTRA_TREES.filter(([x,z])=>pointInRing(x,z,forms[0][1])).length,3);
    assert.equal(ctx.state.EXTRA_TREES.length,9);
    assert.ok(ctx.CUSTOM_NO_TREE_RECTS.some(([x0,x1,z0,z1])=>x0<-566&&x1>-551&&z0<-719&&z1>-697));
    assert.ok(ctx.CUSTOM_STERILE_RECTS.length>=8);
    assert.ok(ground.every(x=>x>.01),'walls or plant beds on road surface');
    assert.ok(threshold<.16,'bank threshold disconnected');
    assert.deepEqual(auditGeometryTopology(checks.parts).slice(0,2),[]);
    assert.ok(counts.reduce((a,b)=>a+b,0)<26000);
    for(const model of models.flat()) model.geometry.dispose();
  }
  basic.dispose();
});
