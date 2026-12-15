import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { kemendagriPublic } from '../src/world/landmarks/kemendagri-public.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { rectIndex } from '../src/world/vegetation/rect-index.js';
import { KEMENDAGRI_FLAG, isKemendagriPlazaFill } from '../src/world/streetscape/kemendagri-square.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';

for (const suffix of ['', '-canonical']) test('Kemendagri: two silhouettes, single owner, clear plaza and sidewalk '+(suffix || 'default'),async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=rows[0].q, pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const b=rows.filter(r=>r.k==='b');
  const hosts = ['w28706103','w492890870','w292266495','w493608147','w493608165'];
  const fill=b.find(r=>r.id==='ov_38bc5363ee');
  assert.deepEqual(b.filter(r=>isKemendagriPlazaFill(r,b)),[fill]);
  assert.ok(!isKemendagriPlazaFill(fill,[]));
  for (const change of [{n:'new'},{t:'office'},{heightSource:'survey'},{cf:'high'}])
    assert.ok(!isKemendagriPlazaFill({...fill,...change},b));
  const ctx={Qd:q,REC:{b,p:[]},pts2,BID:new Map(hosts.map((id,i)=>[id,i+1])),
    WORLD_ANCHORS:{},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  ctx.FT=Array.from({length:6},()=>({}));
  const rds=rows.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&pts2(r.p).some(([x,z])=>x>-60&&x<130&&z>-1450&&z<-1350));
  const geo=hosts.map((id,i)=>({fid:i+1,baseRing:ctx.orient(b.find(r=>r.id===id).r.map(pts2))[0]}));
  const area=poly=>Math.abs(poly.reduce((a,p,i)=>{const [x,z]=poly[(i+1)%poly.length];return a+p[0]*z-p[1]*x},0)/2);
  for (const lite of [false,true]) {
    const checks=createGeoAuditSession({enabled:true});
    ctx.state={EXTRA_TREES:[]}; ctx.LMK_DETAIL=[];
    ctx.ROADS=rds.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite))}));
    const intel=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
    let tris=0;
    const peaks=[0,0,0,0,0,0];
    ctx.LMK={put(m,g,id){
      const pos=g.attributes.position;
      tris+=(g.index||pos).count/3;
      assert.ok(id===-1||id>0&&id<=5);
      checks.record(g,{role:'landmark',id:'kem'+id});
      assert.ok(pos.array.every(Number.isFinite));
      for(let i=0;i<pos.count;i++) if(id>0)peaks[id]=Math.max(peaks[id],pos.getY(i));
      g.dispose();
    }};
    const palette=Object.fromEntries('white glass metal slate alu stone deck brick iron'.split(' ').map(k=>[k,ctx.stoneLM]));
    const site=kemendagriPublic(ctx,palette);
    site.main(geo[0]);site.east(geo[1]);
    for(const i of [2,3,4]) site.wing(geo[i],i===2?28:35);
    site.publicWalk();
    const a=site.audit;
    t.diagnostic(JSON.stringify({lite,tris,peaks,roofs:a.roofs.length,beds:a.beds.length,walk:a.walk.length,trees:a.trees.length,square:!!a.square}));
    assert.ok(a.a.h+20<a.b.peak);
    assert.ok(Math.abs(area(a.a.low)+area(a.b.high)-area(geo[0].baseRing))<.01);
    assert.equal(a.hosts.length,5);
    for(const {fid,h} of a.hosts) assert.ok(Math.abs(peaks[fid]-h)<.01&&ctx.FT[fid].top===h);
    assert.equal(a.roofs.length,5);
    assert.ok(a.signs.every(s=>s.w<=s.max+.001));
    assert.deepEqual(a.signs.map(s=>s.text),['GEDUNG B','GEDUNG A','KEMENTERIAN DALAM NEGERI']);
    assert.equal(ctx.LMK_DETAIL.length,2);
    for(const {m} of ctx.LMK_DETAIL)assert.ok(m.userData.__logoAudit.normal[2]>.96);
    for (const {r,f,w,d} of a.roofs) for(const i of [-1,1]) for(const j of [-1,1]) {
      const [x,z]=f.P(w/2*i,d/2*j);
      assert.ok(pointInRing(x,z,r)&&distToRingBoundary(x,z,r)>1.8);
    }
    assert.ok(a.square);
    assert.ok(rectIndex(ctx.CUSTOM_NO_TREE_RECTS)(...KEMENDAGRI_FLAG));
    const {court,w,d}=a.square;
    assert.ok(!intel.findGroundRoadAtFootprint(court.cx,court.cz,...court.u,w/2,d/2,.2,true));
    assert.ok(a.beds.length>=6 && a.trees.length>=2 && a.walk.length>42);
    for(const {x,z,w,d,f} of a.beds) assert.ok(!intel.findGroundRoadAtFootprint(x,z,...f.u,w/2,d/2,.3,true));
    for(const [x,z] of a.trees) assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:20})>=2.6);
    for(const panel of a.walk)for(const [x,z] of panel) assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:30,driveOnly:true})>.01);
    assert.deepEqual(auditGeometryTopology(checks.parts).slice(0,3),[]);
    assert.ok(tris<30000);
  }
});
