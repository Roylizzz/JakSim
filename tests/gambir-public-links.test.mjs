import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {createGeoAuditSession,auditGeometryTopology} from '../src/world/arch/geo-audit.js';
import { renderGambirStreetLinks } from '../src/world/landmarks/gambir-street-links.js';
import { gambirCurbApproaches, gambirPejambonLanding, gambirStopRecord, GAMBIR_NORTH_TAXI, GAMBIR_PJ_ID, isGambirPejambonXw } from '../src/world/streetscape/gambir-public-plan.js';

const beds=id=>id.startsWith('w') ? id.slice(1) : id;
test('Gambir transit: keep nearby Gambir BRT, Gambir 2 and DAMRI distinct from four curbside stop groups',()=>{
  assert.equal(gambirStopRecord(317,-997.5,'Gambir'),undefined);
  assert.equal(gambirStopRecord(394,-519.5,'Gambir 2'),undefined);
  assert.equal(gambirStopRecord(305,-757,'Damri Stasiun Gambir'),undefined);
  assert.equal(gambirStopRecord(422,-683.5,'Stasiun Gambir')?.key,'station');
  assert.equal(gambirStopRecord(420,-741,'Seberang Stasiun Gambir')?.key,'opposite');
  assert.equal(gambirStopRecord(474.5,-558,'Galeri Nasional')?.key,'gallery');
});
for(const suffix of ['', '-canonical']) test('Gambir: public frontage topology and ground clearance '+(suffix||'default'),async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=rows[0].q, pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const filter=r=>(r.p||r.r?.[0])?.some((v,i,a)=>i%2===0 && v*q>245 && v*q<525 && a[i+1]*q> -1050 && a[i+1]*q< -455);
  const b=rows.filter(r=>r.k==='b'&&filter(r)), a=rows.filter(r=>r.k==='a'&&filter(r)), r=rows.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&filter(r));
  const raw=rows.find(r=>r.k==='xw').d;
  assert.equal(raw.filter(a=>isGambirPejambonXw(a,q)).length,1);
  assert.equal(isGambirPejambonXw([821,-1611,820,-1620],q),false);
  const ctx={Qd:q,REC:{b,a,r},pts2,patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,state:{},WORLD_ANCHORS:{seats:[]}};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const bRings=b.filter(x=>x.t!=='roof').map(r=>pts2(r.r[0]));
  ctx.inBld=(x,z,d)=>bRings.some(r=>ctx.inRing(x,z,r)||ctx.inRing(x+d,z,r)||ctx.inRing(x-d,z,r)||ctx.inRing(x,z+d,r)||ctx.inRing(x,z-d,r));
  for(const mobile of [false,true]){
    ctx.ROADS=r.map(r=>{const h={primary:[.488],busway:[.592],footway:[.262],service:[.302]}[r.c]; return {r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),mobile)),y0:(h?.[0]??.3)+(Number(beds(r.id))%13)/13*.005};});
    ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
    const rd=ctx.ROADS.find(d=>d.r.id===GAMBIR_PJ_ID);
    const ramp=gambirPejambonLanding(rd,ctx.roadIntel);
    assert.ok(ramp && ramp.error<.5 && ramp.cut[1]-ramp.cut[0]>3.5);
    assert.equal(gambirPejambonLanding({...rd,r:{...rd.r,id:'foreign'}}),null);
    for(const p of [ramp.start,ramp.end])assert.ok(ctx.roadIntel.minGroundEdgeClearance(...p,{maxDist:20,driveOnly:true})>.35);
    const stops=gambirCurbApproaches(ctx.ROADS,ctx.roadIntel);
    assert.equal(stops.length,4);
    for(const s of stops){
      assert.equal(s.rd.r.c,'primary');
      assert.ok(ctx.roadIntel.checkSegmentSpanClear(s.x,s.z,s.tx,s.tz,s.shelter?3.15:.55,s.shelter?1.04:.13,.12));
    }
    const taxi=GAMBIR_NORTH_TAXI;
    assert.ok(ctx.inRing(taxi.x,taxi.z,pts2(a.find(r=>r.id==='w1160588289').r[0])));
    const audit=createGeoAuditSession({enabled:true});
    let n=0;
    ctx.LMK={put(m,g,owner){
      assert.equal(owner,-1);
      audit.record(g,{id:String(m),role:'street'});
      n+=(g.index?.count??g.attributes.position.count)/3;
      g.dispose();
    }};
    const result=renderGambirStreetLinks(ctx,Object.fromEntries('white cream ink navy glass green alu amber orange pave stone lawn tile'.split(' ').map(s=>[s,s])));
    t.diagnostic(JSON.stringify({mobile,n,...result}));
    assert.deepEqual(auditGeometryTopology(audit.parts),[]);
    assert.ok(n>350&&n<21000);
    assert.ok(result.strip>=9);
    assert.equal(result.signBuilt,true);
    assert.equal(result.piers,2);
    assert.equal(result.ramps,2);
    assert.equal(result.taxiBuilt,true);
  }
});
