import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { auditGeometryTopology, createGeoAuditSession, runGeoAudit } from '../src/world/arch/geo-audit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { distToRingBoundary, pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { buildPusenlis, buildTubunOffice, PUSENLIS_ID, PUSENLIS_TOP, pusenlisTrees } from '../src/world/landmarks/pusenlis-ks-tubun.js';

for (const name of ['world','world-canonical'])test(name+': Pusenlis is one host with a continuous public face and distinct roofs',async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync('public/compiled/'+name+'.json.gz')));
  const q=rows[0].q,pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=([x,z])=>x>=-2190&&x<=-2004&&z>=260&&z<=545;
  const hosts=rows.filter(r=>r.k==='b'&&r.r?.[0]&&pts2(r.r[0]).some(near)).map(r=>[r.id,pts2(r.r[0])]);
  const ring=hosts.find(([id])=>id===PUSENLIS_ID)[1];
  const ways=rows.filter(r=>r.k==='r'&&!r.y&&pts2(r.p).some(near));
  const shrubs=[],ctx={state:{},WORLD_ANCHORS:{},REC:{b:rows.filter(r=>r.k==='b')},pts2,patch:m=>m,
    streetStreamer:{enqueueShrubs:(_,rows)=>shrubs.push(...rows)}};
  initMath(ctx);await initLandmarkToolkit(ctx);ctx.FT=[{},{}];
  ctx.roadIntel=createRoadCorridorIndex(ways.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))})));
  assert.ok(ways.some(r=>r.id==='w156922087'),'mapped service lane in fixture');
  const audit=createGeoAuditSession(), mat=Object.fromEntries(
    'body trim blue stone dark roof glass pave'.split(' ').map(key=>[key,key]));
  let tris=0,top=0,min=Infinity,northMax=0,westMax=0,blueElbow=0,westDeck=false,canopy=false;
  ctx.LMK={put(material,g,fid){
    assert.equal(fid,1,'one host ID for every exterior part');
    assert.ok(material);
    audit.record(g,{fid,matKey:material});
    const p=g.attributes.position; tris+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      top=Math.max(top,y);
      if(y<4.2)min=Math.min(min,ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:45}));
      if(y>8)assert.ok(pointInRing(x,z,ring)||distToRingBoundary(x,z,ring)<.08,'upper face outside host');
      if(y>8)for(const [id,r] of hosts)
        assert.ok(id===PUSENLIS_ID||!pointInRing(x,z,r)||distToRingBoundary(x,z,r)<.05,'crosses '+id);
      if(z<364)northMax=Math.max(northMax,y);
      if(x< -2110)westMax=Math.max(westMax,y);
      if(material==='blue'&&y>21&&z>374)blueElbow++;
      if(material==='roof'&&y>=20&&x<-2128)westDeck=true;
      if(material==='blue'&&y>3.69&&y<3.85&&z>409)canopy=true;
    }
    g.dispose();
  }};
  buildPusenlis(ctx,{fid:1,ring},mat);
  const issues=runGeoAudit(audit);
  assert.deepEqual(issues.byCode,{},issues.defects[0]?.message);
  assert.ok(pusenlisTrees().length>=8&&ctx.state.EXTRA_TREES.length>=6&&shrubs.length===15);
  assert.equal(shrubs.filter(([,y])=>y>21&&y<22).length,6,'native shrubs seated on the existing roof deck');
  for(const [x,z] of ctx.state.EXTRA_TREES) {
    assert.ok(!pointInRing(x,z,ring),'planted inside building');
    assert.ok(!ctx.roadIntel.isOnGroundCarriageway(x,z,.78),'planted in local traffic');
  }
  assert.ok(northMax>25&&westMax<23.5&&blueElbow>10&&westDeck&&canopy);
  assert.ok(min>.13&&Math.abs(ctx.FT[1].top-top)<.02&&Math.abs(top-PUSENLIS_TOP)<.02);
  assert.ok(tris<9000,'triangle budget without using a second LOD owner');
  const ipRing=hosts.find(([id])=>id==='w495395305')[1], ipAudit=createGeoAuditSession();
  let ipTop=-Infinity;
  ctx.LMK={put(material,g,fid){
    assert.equal(fid,2);
    ipAudit.record(g,{fid,matKey:material});
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const [x,y,z]=[p.getX(i),p.getY(i),p.getZ(i)];
      assert.ok(pointInRing(x,z,ipRing)||distToRingBoundary(x,z,ipRing)<.04,'office roof protrudes');
      if (y<4.25) assert.ok(!ctx.roadIntel.isOnGroundCarriageway(x,z,.04));
      ipTop=Math.max(ipTop,y);
    }
    g.dispose();
  }};
  buildTubunOffice(ctx,{fid:2,ring:ipRing},mat);
  assert.ok(Math.abs(ipTop-11.8)<.02);
  assert.equal(runGeoAudit(ipAudit).defectCount,0);
  t.diagnostic(JSON.stringify({tris,min,top,westMax,northMax,trees:ctx.state.EXTRA_TREES.length,shrubs:shrubs.length}));
});
