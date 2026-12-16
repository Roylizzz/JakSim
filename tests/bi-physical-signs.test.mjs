import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { BI_THAMRIN_SIGN, mountBiCanopyName, mountBiStoneWordmark, mountBudiHospitalName } from '../src/world/landmarks/bi-physical-signs.js';

for(const atlas of ['world','world-canonical'])test(`${atlas}: fitted solid BI signs and raised LKBK script`,async(t)=>{
  const raw=JSON.parse(gunzipSync(readFileSync(`public/compiled/${atlas}.json.gz`))),q=raw[0].q;
  const pts2=a=>Array.from({length:a.length/2},(_,i)=>[q*a[2*i],q*a[2*i+1]]);
  const ctx={state:{},REC:{b:[]},pts2,patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const near=([x,z])=>x>-600&&x<-500&&z>-290&&z<-173;
  const intel=createRoadCorridorIndex(raw.filter(r=>r.k==='r'&&!r.y&&pts2(r.p).some(near))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))})));
  const marks=[], audit=createGeoAuditSession();
  ctx.LMK={put(mat,g,fid,options){
    assert.equal(fid,27); assert.ok(options.keepMacro);
    g.computeBoundingBox();
    audit.record(g,{fid,matKey:mat});
    marks.push({mat,g,b:g.boundingBox.clone()});
  }};
  const {x,z,width}=BI_THAMRIN_SIGN;
  mountBiStoneWordmark(ctx,ctx.LK.frame(x,z,-Math.PI/2),27,'stone','silver');
  assert.deepEqual(marks.map(x=>x.mat),['stone','silver','silver','silver','silver']);
  const b=marks[0].b;
  assert.ok(b.min.y<0&&Math.abs(b.max.z-b.min.z-width)<1e-4);
  let margin=Infinity;
  for(const {g,b} of marks) {
    assert.ok(b.max.y<=1.43,'marker exceeds the documented low parapet scale');
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++)margin=Math.min(margin,intel.minGroundEdgeClearance(p.getX(i),p.getZ(i),{driveOnly:true,maxDist:45}));
  }
  assert.ok(margin>2.38,'logo or stone wall intrudes on the walking clearance');
  mountBiCanopyName(ctx,27,ctx.LK.frame(-552,-224,-Math.PI/2),1,0,6.98,30,'brass');
  const letters=marks.at(-1).b;
  assert.ok(letters.min.y<6.98&&letters.max.y>8.1);
  assert.ok(letters.min.x>-548.73&&letters.max.x<-548.4,'letters actually land on the canopy, not its edge');
  mountBudiHospitalName(ctx.LMK,27,'lkbk',-1041,-339,0,-1);
  const lkbk=marks.at(-1).b;
  assert.ok(lkbk.max.y<23.10&&lkbk.max.y-lkbk.min.y>2.8, '3D name remains within the tower’s green panel');
  assert.ok(lkbk.max.z-lkbk.min.z>.09);
  assert.deepEqual(auditGeometryTopology(audit.parts),[]);
  for(const {g} of marks)g.dispose();
  t.diagnostic(`minimum wall/letters carriageway clearance ${margin.toFixed(2)}m`);
});

test('physical BI exterior preserves other campus builders and removes the unsupported upper panel',()=>{
  const src=readFileSync('src/world/landmarks/monas-park-bi.js','utf8');
  assert.doesNotMatch(src,/BI_Utama_Logo|biUtamaGold3D/);
  assert.match(src,/mountBiCanopyName\(ctx,fid,cFr,eEast.ox,eEast.oz,6.98,canW/);
  assert.match(src,/buildBiThreshold\(ctx,eEast/);
  assert.match(src,/addDet\('w497570484'/);
  assert.match(src,/addDet\('w120555910'/);
  assert.match(src,/addDet\('w121716527'/);
});
