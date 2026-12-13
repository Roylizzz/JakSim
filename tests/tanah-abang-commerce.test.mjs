import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initTanahAbangCommerce, TANAH_ABANG_COMMERCE_CURATION as claims } from '../src/world/landmarks/tanah-abang-commerce.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

for (const suffix of ['', '-canonical']) test('Tanah Abang I: real storefronts, roofs, party walls and service lanes '+suffix,async t=>{
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  for(const k of ['matSolar','matAndesite','matCoolGrey'])ctx[k]=k;
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]*q,p[i*2+1]*q]);
  const near=p=>p.some(([x,z])=>x>-1060&&x<-752&&z>-1560&&z<-1250);
  const roads=data.filter(r=>r.k==='r' && !r.y && near(decode(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const corridor=createRoadCorridorIndex(roads);
  const buildings=new Map(data.filter(r=>r.k==='b' && near(decode(r.r[0]))).map(r=>[r.id,decode(r.r[0])]));
  if(suffix){
    const pois=data.find(r=>r.k==='poi').d;
    for(const [id,node] of [['ov_b292d68f7d','n13588921001'],['w493644091','n6187463785']]){
      const p=pois.find(a=>a.id===node);
      assert.ok(p && pointInRing(p.qx*q,p.qz*q,buildings.get(id)),node);
    }
  }
  let triangles=0;
  let clearance=Infinity;
  const seen=new Set();
  ctx.LMK={};
  ctx.addDet=(id,build)=>{
    assert.ok(claims[id]?.own&&!seen.has(id)&&buildings.has(id),id);
    seen.add(id);
    const ring=ctx.orient([buildings.get(id)])[0];
    const others=[...buildings].filter(([s])=>s!==id).map(([,r])=>r);
    const glyphs=[], colors=new Set();
    let high=0,sloped=0;
    ctx.LMK.put=(m,g,fid)=>{
      assert.equal(fid,id);
      assert.ok(m,id);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(m===ctx.stallLM) {
        assert.equal(id,'ov_b292d68f7d');
        const c=g.attributes.color;
        for(let i=0;i<c.count;i++)colors.add([c.getX(i),c.getY(i),c.getZ(i)].join(','));
      }
      if(g.type==='ExtrudeGeometry'&&g.parameters.options.bevelSegments===1)glyphs.push(g);
      const n=g.attributes.normal;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        assert.ok(pointInRing(x,z,ring),id+' off-lot '+[x,y,z]);
        assert.ok(!others.some(r=>pointInRing(x,z,r)),id+' overlap '+[x,y,z]);
        const c=corridor.minGroundEdgeClearance(x,z,{maxDist:10});
        assert.ok(c>0.03,id+' road '+[x,y,z]+' '+c);
        clearance=Math.min(clearance,c);
        high=Math.max(high,y);
        if(y>7.18&&Math.abs(n.getY(i))>0.1&&Math.abs(n.getY(i))<0.999) sloped++;
      }
      g.dispose();
    };
    build({fid:id,ring});
    if(id==='w493644187') assert.ok(sloped>14,'Delta returns must be pitched');
    if(id==='ov_b292d68f7d') assert.ok(colors.size>=5,'coloured sculpted logo');
    if(['w493644187','w493644091','w364444601','w1130508779','w499231810'].includes(id))
      assert.ok(glyphs.length>=6,id+' 3D lettering');
    assert.ok(Math.abs(high-claims[id].h)<0.04,id+' height '+high);
  };
  initTanahAbangCommerce(ctx);
  assert.deepEqual(seen,new Set(Object.keys(claims)));
  t.diagnostic([seen.size+' footprints',triangles+' triangles','min road clearance '+clearance.toFixed(2)+' m'].join(', '));
  assert.ok(triangles<22000,String(triangles));
});
