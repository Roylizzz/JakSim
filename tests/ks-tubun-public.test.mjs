import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import { auditGeometryTopology, createGeoAuditSession } from '../src/world/arch/geo-audit.js';
import { KOTA_BAMBU_JPO, TUBUN_JPO_SPAN, TUBUN_JPO_LANDINGS, prepareTubunWays,
  planTubunPublic, fitsTubun, tubunJpoWalks, tubunJpoClear } from '../src/world/streetscape/ks-tubun-public-plan.js';
import { initTubunPublic } from '../src/world/streetscape/ks-tubun-public.js';

for(const file of ['data/jakpus-canonical','data/jakpus-expanded','compiled/world']){
  test('Kota Bambu JPO and K.S. Tubun public corridor remain continuous '+file,async()=>{
    const raw=JSON.parse(gunzipSync(readFileSync('public/'+file+'.json.gz')));
    const q=raw[0].q,pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
    const ways=raw.filter(r=>r.k==='r'), buildings=raw.filter(r=>r.k==='b');
    const jpo=ways.find(r=>r.id===KOTA_BAMBU_JPO);
    const original=jpo.p.slice(), subset=ways.filter(r=>r.id!==KOTA_BAMBU_JPO && r.n?.includes('Tubun'));
    const snapshots=structuredClone(subset);
    prepareTubunWays(ways,q); prepareTubunWays(ways,q);
    assert.deepEqual(subset,snapshots,'vehicle lanes and building access left unchanged');
    assert.deepEqual(jpo.p.slice(0,original.length),original);
    assert.deepEqual(pts2(jpo.p),TUBUN_JPO_SPAN);
    assert.ok(jpo._kotaBambuDeck && jpo.y===1,'elevated footway, not a car lane');
    const localBuildings=buildings.filter(r=>r.r[0].some((v,i)=>i%2===0&&v*q>-2302&&v*q<-1840&&r.r[0][i+1]*q>190&&r.r[0][i+1]*q<620));
    const localRoads=ways.filter(r=>r.p.some((v,i)=>i%2===0&&v*q>-2350&&v*q<-1800&&r.p[i+1]*q>195&&r.p[i+1]*q<630));
    const plan=planTubunPublic(localRoads.map(r=>({...r,l:pts2(r.p)})),localBuildings.map(r=>pts2(r.r[0])));
    assert.equal(plan.walks.length,7,'School, JPO and verge paths all present');
    assert.ok(plan.plants.length>=9 && plan.mids.length>=45,'graded planted pockets and median');
    for(const {a,b,w} of plan.plants)
      assert.ok(fitsTubun(plan.K,a,b,w,.25),'beds avoid street, building and doorway');
    for(const [a,b] of plan.mids)
      assert.ok(fitsTubun(plan.K,a,b,.31,.07),'narrow median fits both lane edges');
    for(const {top,foot,landing,walk,w} of TUBUN_JPO_LANDINGS){
      assert.ok(fitsTubun({...plan.K,road:()=>25},top,landing,w,.10));
      assert.ok(fitsTubun(plan.K,landing,foot,w,.18));
      assert.ok(fitsTubun(plan.K,foot,walk,w*.76,.18));
      for(const dx of [-.295,.295])for(const oz of [-.855,-.265,.265,.855]){
        assert.ok(plan.K.road(landing[0]+dx,landing[1]+oz)>0,'clear landing pier footing');
        assert.ok(plan.K.bld(landing[0]+dx,landing[1]+oz)>0);
      }
      assert.ok(tubunJpoClear(...foot),'protection should cover the real swept approach');
    }
    const geometries=[];
    const ctx={state:{EXTRA_TREES:[]},REC:{b:localBuildings},WORLD_ANCHORS:{},pts2,patch:x=>x,FT:[{}]};
    initMath(ctx);await initLandmarkToolkit(ctx);
    ctx.ext=ctx.LK.ext;
    ctx.archSolidPBR=x=>x;
    ctx.ROADS=localRoads.map(r=>({r,pl:new ctx.PL(pts2(r.p)),yfn:()=>6.12}));
    ctx.ROADS.push(...tubunJpoWalks(ctx.PL));
    ctx.LMK={put(mat,g,fid){assert.ok(mat);geometries.push({g,fid});}};
    ctx.addFeat=()=>1;
    const out=initTubunPublic(ctx);
    assert.equal(out.walks.length,7);
    assert.equal(ctx.WORLD_ANCHORS.jpoStairs.length,2,'both landings in native navigation graph');
    assert.deepEqual(ctx.WORLD_ANCHORS.jpoStairs.map(a=>[a.tx,a.tz]),[TUBUN_JPO_SPAN[0],TUBUN_JPO_SPAN.at(-1)]);
    assert.ok(geometries.length>310);
    const session=createGeoAuditSession();
    for(const [i,{g,fid}] of geometries.entries()){
      g.computeBoundingBox();
      const {min,max}=g.boundingBox;
      assert.ok([...min,...max].every(Number.isFinite));
      assert.ok(min.y>=-.153&&max.y<(fid===1?8.9:.56),'no floating ground element or missing roof clearance');
      session.record(g,{id:'part_'+i});
      g.dispose();
    }
    assert.deepEqual(auditGeometryTopology(session.parts),[]);
  });
}
