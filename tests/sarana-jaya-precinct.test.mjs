import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createGeoAuditSession, auditGeometryTopology, auditCoplanarZFight } from '../src/world/arch/geo-audit.js';
import { SARANA_PRECINCT_CURATION, SARANA_ID, SARANA_REAR, PRAJA_ID, NORTH_LOW, PALE_LOW } from '../src/world/landmarks/sarana-jaya-plan.js';
import { initSaranaPrecinct } from '../src/world/landmarks/sarana-jaya-precinct.js';

async function scene(file){
  const raw=JSON.parse(gunzipSync(readFileSync('public/'+file+'.json.gz'))),q=raw[0].q;
  const pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]*q,p[i*2+1]*q]);
  const REC={b:raw.filter(r=>r.k==='b'),r:raw.filter(r=>r.k==='r')};
  const ctx={state:{EXTRA_TREES:[]},WORLD_ANCHORS:{},REC,pts2,FT:[{}],patch:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  for(const k of ['ext','edges','box','cyl'])ctx[k]=ctx.LK[k];
  ctx.archSolidPBR=(m,k)=>k; ctx.archGlassPBR=ctx.archSolidPBR;
  const fids=new Map(REC.b.filter(b=>b.id in SARANA_PRECINCT_CURATION).map((r,i)=>[r.id,{r,ring:ctx.orient([pts2(r.r[0])])[0],fid:i+1}]));
  ctx.getB=id=>fids.get(id);
  ctx.addDet=(id,build)=>{const x=ctx.getB(id);if(x)build(x);};
  const p={};
  ctx.ROADS=REC.r.filter(r=>r.p.some((v,i)=>i%2===0&&v*q>-1010&&v*q<-745&&r.p[i+1]*q>-600&&r.p[i+1]*q<-353))
    .map(r=>({r,pl:{p:pts2(r.p)}}));
  let serial=0;const s=createGeoAuditSession();
  ctx.LMK={put(mat,g,fid){
    assert.ok(mat);
    s.record(g,{id:String(mat)+'_'+serial++,fid});g.computeBoundingBox();
    (p[fid]??=[]).push({mat,g,fid,bbox:g.boundingBox.clone()});
  }};
  const out=initSaranaPrecinct(ctx,'existing-glass','existing-paver');
  return {out,p,fids,s,ctx};
}

for(const file of ['data/jakpus-canonical','data/jakpus-expanded','compiled/world']){
  test('Sarana Jaya: real roof, smaller surroundings and clear parking '+file,async()=>{
    const {out,p,fids,s,ctx}=await scene(file);
    assert.equal(fids.size,5);
    for(const [k,{fid}] of fids){
      const profile=SARANA_PRECINCT_CURATION[k];
      assert.ok(profile.own && p[fid]?.length>24,k);
      const h=Math.max(...p[fid].map(o=>o.bbox.max.y));
      assert.ok(Math.abs(h-profile.h)<.11,'curated vs actual top '+k+' '+h);
    }
    const roof=p[fids.get(SARANA_ID).fid].filter(o=>o.mat==='sjRoof26');
    assert.equal(roof.length,1,'one open-column tower crown with pyramid above');
    assert.ok(roof[0].bbox.min.y>58.5);
    assert.equal(SARANA_PRECINCT_CURATION[SARANA_ID].lv,17);
    assert.equal(SARANA_PRECINCT_CURATION[PRAJA_ID].lv,7);
    assert.ok(out.bays.length>=5&&out.walks.length>=4&&out.trees.length>=6);
    assert.equal(out.bays.length,ctx.WORLD_ANCHORS.parkedVehicles.length);
    for(const [f,l,w] of [...out.bays,...out.walks]){
      for(const i of [-1,0,1])for(const j of [-1,0,1]){
        const [x,z]=f.p(l/2*i,w/2*j);
        assert.ok(out.K.road(x,z)>.07 && out.K.bld(x,z)>.20,'frontage element in road or building '+[x,z]);
      }
    }
    for(const [x,z] of out.trees)assert.ok(out.K.road(x,z)>1&&out.K.bld(x,z)>1.2);
    assert.deepEqual(auditGeometryTopology(s.parts),[]);
    assert.deepEqual(auditCoplanarZFight(s.parts),[]);
    for(const gs of Object.values(p))for(const {g} of gs)g.dispose();
  });
}
