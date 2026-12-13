import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { PRASASTI_KAMPUNG_CURATION as claims, initPrasastiKampung } from '../src/world/landmarks/prasasti-kampung.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

for (const suffix of ['', '-canonical']) test('Kober footprint, street, opening and roof contract '+suffix, async()=>{
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  for(const k of ['matWhiteClean','matCoolGrey','matAndesite','matTerra','matDarkCharc','matSolar']) ctx[k]=k;
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const roads=data.filter(r=>r.k==='r' && !r.y && decode(r.p).some(([x,z])=>x>-920&&x<-720&&z>-1270&&z<-1000))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const corridor=createRoadCorridorIndex(roads);
  const buildings=new Map(data.filter(r=>r.k==='b' && Object.hasOwn(claims,r.id)).map(r=>[r.id,r]));
  const others = data.filter(r=>r.k==='b' && decode(r.r[0]).some(([x,z])=>x>-920&&x<-720&&z>-1270&&z<-1000)).map(r=>[r.id,decode(r.r[0])]);
  const seen=new Set();
  let triangles=0;
  ctx.LMK={};
  ctx.addDet=(id,build)=>{
    const src=buildings.get(id);
    assert.ok(src && !src.n && !seen.has(id) && claims[id].own && !claims[id].n,id);
    seen.add(id);
    assert.equal(claims[id].h,src.h);
    const ring=ctx.orient([decode(src.r[0])])[0];
    assert.equal(ring.length,4);
    let top=0, doors=0;
    const normals=[];
    ctx.LMK.put=(m,g,fid)=>{
      assert.equal(fid,id);
      assert.ok(m);
      assert.notEqual(m,'matWhiteClean');
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i), z=p.getZ(i);
        assert.ok(pointInRing(x,z,ring),'off parcel '+id);
        assert.ok(corridor.minGroundEdgeClearance(x,z,{maxDist:5})>=-0.002,'asphalt '+id);
        assert.ok(!others.some(([oid,rr])=>oid!==id && pointInRing(x,z,rr)), 'neighbor overlap '+id);
        top=Math.max(top,p.getY(i));
      }
      if(m===ctx.woodLM || m===ctx.matSolar) {
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        const x=(min.x+max.x)/2, z=(min.z+max.z)/2;
        if(m===ctx.woodLM) {
          doors++;
          assert.ok(corridor.minGroundEdgeClearance(x,z,{maxDist:10})<6,id+' door');
        }
        normals.push([max.x-min.x,max.z-min.z]);
      }
      g.dispose();
    };
    build({fid:id,ring});
    assert.ok(Math.abs(top-src.h)<0.04,id);
    assert.equal(doors,1);
    if(id==='w501954695' || id==='w501954688') {
      assert.ok(normals.some(([x,z])=>x>2*z) && normals.some(([x,z])=>z>2*x),'corner flank '+id);
    }
  };
  initPrasastiKampung(ctx);
  assert.deepEqual(seen,new Set(Object.keys(claims)));
  assert.ok(triangles<8900,triangles);
});
