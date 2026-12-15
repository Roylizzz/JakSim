import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { veteranIIEnvelope, veteranIIVerge, VETERAN_II_NORTH, VETERAN_II_SOUTH } from '../src/world/landmarks/veteran-ii-exteriors.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';

for (const suffix of ['', '-canonical']) test('Veteran II: distinct roofs on adjacent plots, independent public street edges '+(suffix || 'default'),async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=rows[0].q, pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const b=rows.filter(r=>r.k==='b');
  const config=[['w292266495','hip',26.3,1.68],['w493608150','hip',9.44,1.05],
    ['w493608152','flat',14],['w493608102','flat',14]];
  const ctx={Qd:q,REC:{b,p:[]},pts2,WORLD_ANCHORS:{},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  ctx.FT=config.map(()=>({}));
  const topology=createGeoAuditSession({enabled:true});
  const peaks=config.map(()=>-Infinity);
  const mat=Object.fromEntries('white glass metal deck stone tile fascia'.split(' ').map(k=>[k,ctx.stoneLM]));
  let tris=0;
  ctx.LMK={put(m,g,id){
    topology.record(g,{role:'landmark',id:'veteran-'+id});
    const p=g.attributes.position;
    tris+=(g.index||p).count/3;
    for(let i=0;i<p.count;i++)peaks[id]=Math.max(peaks[id],p.getY(i));
    g.dispose();
  }};
  const owners=config.map(([id,roofKind,h,rise],i)=>veteranIIEnvelope(ctx,{fid:i,baseRing:ctx.orient(b.find(s=>s.id===id).r.map(pts2))[0]},mat,{h,roofKind,rise}));
  assert.deepEqual(owners.map(x=>x.roofKind),['hip','hip','flat','flat']);
  for(const {fid,peak} of owners) assert.ok(Math.abs(peaks[fid]-peak)<.012&&ctx.FT[fid].top===peak);
  assert.deepEqual(auditGeometryTopology(topology.parts).slice(0,3),[]);
  assert.ok(tris < 12000);
  const rds=rows.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&pts2(r.p).some(([x,z])=>x>-90&&x<52&&z>-1759&&z<-1340));
  const rings=b.filter(r=>pts2(r.r[0]).some(([x,z])=>x>-76&&x<25&&z>-1650&&z<-1368)).map(r=>pts2(r.r[0]));
  for (const lite of [false,true]) {
    ctx.ROADS=rds.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite))}));
    ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
    const p=veteranIIVerge(ctx,rings);
    assert.deepEqual([...new Set(p.map(r=>r.side))].sort(),[-1,1]);
    assert.deepEqual([...new Set(p.map(r=>r.id))].sort(),[VETERAN_II_SOUTH,VETERAN_II_NORTH].sort());
    assert.ok(p.length>45);
    let min=Infinity;
    for(const panel of p) for(const [x,z] of panel.r) min=Math.min(min,ctx.roadIntel.minGroundEdgeClearance(x,z,{maxDist:17,driveOnly:false}));
    assert.ok(min>.2);
    t.diagnostic(JSON.stringify({lite,facadeTriangles:tris,publicPanels:p.length,minClearance:min}));
  }
});
