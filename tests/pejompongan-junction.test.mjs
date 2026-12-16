import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { BNI_FRAME, PEJOMPONGAN_CURATION, buildBni, initOppositePejompongan, buildPejomponganJdc } from '../src/world/landmarks/pejompongan-junction.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { auditGeometryTopology, createGeoAuditSession } from '../src/world/arch/geo-audit.js';

for (const map of ['', '-canonical']) test('Pejompongan: separate roof zones & street-facing masses '+(map||'standard'),async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+map+'.json.gz',import.meta.url))));
  const q=rows[0].q,pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const hosts=['w626432196',...Object.keys(PEJOMPONGAN_CURATION),'w120908549'];
  const b=rows.filter(r=>r.k==='b'&&hosts.includes(r.id));
  assert.equal(b.length,6);
  const basic = new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const ctx={Qd:q,REC:{b,p:[]},pts2,WORLD_ANCHORS:{parkedVehicles:[]},state:{EXTRA_TREES:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const mats=Object.fromEntries(('White Cream Alu Iron LightGr Slate RoofDk Teal BniOrg HalteYl Granite DarkGls TealGls SilvGls CoolGrey Asph RedBrk SkyBlue BlueGls CyanGlass BrassPBR LeafD LeafL CourtGreen CourtBlue Padel Red').split(' ').map(k=>['mat'+k,basic]));
  Object.assign(ctx,mats,{box:ctx.LK.box,cyl:ctx.LK.cyl,ext:ctx.LK.ext});
  const audit=createGeoAuditSession({enabled:true});
  const geo=hosts.map(()=>[]);
  let tris=0;
  const form=id=>({fid:hosts.indexOf(id),ring:ctx.orient(b.find(r=>r.id===id).r.map(pts2))[0]});
  ctx.addDet=(id,fn)=>fn(form(id));
  ctx.LMK={put(mat,g,fid){
    assert.ok(hosts[fid]&&mat);
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    tris+=(g.index||g.attributes.position).count/3;
    audit.record(g,{id:hosts[fid],role:'landmark'});
    geo[fid].push(new THREE.Mesh(g,basic));
  }};
  buildBni(ctx,form(hosts[0]),mats);
  initOppositePejompongan(ctx,mats);
  buildPejomponganJdc(ctx,form(hosts.at(-1)),mats);
  const local=ctx.LK.frame(...BNI_FRAME);
  const top=(i,[x,z])=>new THREE.Raycaster(new THREE.Vector3(x,151,z),new THREE.Vector3(0,-1,0)).intersectObjects(geo[i],false)[0]?.point.y||0;
  const curtain=geo[0].filter(g=>{g.geometry.computeBoundingBox();return g.geometry.boundingBox.max.y>70});
  for(const mesh of curtain){
    const a=mesh.geometry.attributes.position;
    for(let j=0;j<a.count;j++){
      const u=(a.getX(j)-local.cx)*local.u[0]+(a.getZ(j)-local.cz)*local.u[1];
      assert.ok(u>41&&u<94,'tower escaped east bay');
    }
  }
  const roof=(u,v)=>top(0,local.P(u,v));
  assert.ok(roof(67,-4.6)>114&&roof(67,-4.6)<116);
  assert.ok(roof(-70,-4.5)>32&&roof(-70,-4.5)<36);
  assert.ok(roof(-14,-5.6)>20&&roof(-14,-5.6)<21);
  assert.ok(roof(53,8)<10);
  assert.ok(roof(35,-25)>5,'drop-off canopy missing');
  for(let u=-85;u<=85;u+=3) assert.equal(roof(u,15.2),0,'return lane blocked');
  assert.ok(top(1,[-2919,2120])>60);
  assert.ok(top(2,[-2853,2062])>80);
  assert.ok(top(3,[-2893,2176])>9);
  assert.ok(top(4,[-2942,2077])>=14);
  assert.ok(top(5,[-2937,1995])>28);
  assert.deepEqual(auditGeometryTopology(audit.parts),[]);
  assert.ok(tris<55000);
  const roads=rows.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&pts2(r.p).some(([x,z])=>x>-3090&&x<-2540&&z>1810&&z<2460));
  const parked=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.ok(parked.length>18);
  for(const lite of [true,false]){
    const intel=createRoadCorridorIndex(roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite))})));
    const errors=[];
    for(const p of parked){
      const c=intel.minGroundEdgeClearance(p.x,p.z,{maxDist:15});
      assert.ok(Number.isFinite(p.yaw)&&p.y>.19);
      if(c<2.32)errors.push([+p.x.toFixed(1),+p.z.toFixed(1),+c.toFixed(2)]);
    }
    const all=[];
    for(let model=0;model<geo.length;model++) {
      let min=Infinity, xz;
      for(const obj of geo[model]) {
        const a=obj.geometry.attributes.position;
        const idx=obj.geometry.index, n=idx?.count??a.count;
        const at=i=>idx?idx.getX(i):i;
        for(let i=0;i<n;i++){
          const k=at(i),l=at(i%3===2?i-2:i+1);
          if(a.getY(k)>.14||a.getY(l)>.14)continue;
          const x0=a.getX(k),z0=a.getZ(k),dx=a.getX(l)-x0,dz=a.getZ(l)-z0;
          const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.5));
          for(let j=0;j<=count;j++) {
            const x=x0+dx*j/count,z=z0+dz*j/count;
            const c=intel.minGroundEdgeClearance(x,z,{maxDist:18});
            if(c<min){min=c;xz=[x,z]}
          }
        }
      }
      all.push([model,+min.toFixed(2),xz?.map(v=>+v.toFixed(1))]);
    }
    const bedIssues=ctx.state.EXTRA_TREES.filter(([x,z,sp,sc,arg,p,y])=>y<1&&intel.minGroundEdgeClearance(x,z,{maxDist:12})<1.1);
    t.diagnostic(JSON.stringify({tris,lite,all,bedIssues,parked:parked.length,clearance:errors,trees:ctx.state.EXTRA_TREES.length}));
    assert.equal(errors.length,0,JSON.stringify(errors));
    assert.deepEqual(bedIssues,[]);
    for(const [i,c,point] of all)assert.ok(c>.15,hosts[i]+' ground edge on road at '+point+' : '+c);
  }
  geo.flat().forEach(o=>o.geometry.dispose());
  basic.dispose();
});

