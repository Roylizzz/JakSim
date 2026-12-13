import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { ENCLEK_FRONTAGES_CURATION as claims, initEnclekFrontages } from '../src/world/landmarks/enclek-frontages.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

for (const suffix of ['', '-canonical']) test('Enclek IV / XIII / III: residential, warung and mosque boundaries '+suffix,async t=>{
  const shrubs=[];
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,
    streetStreamer:{enqueueShrubs:(key,rows)=>shrubs.push(...rows)}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  for (const k of ['matAndesite','matSolar','matCoolGrey','matCourtGreen','matCourtBlue','spbuYel','matMaroon']) ctx[k]=k;
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[i*2]*q,flat[i*2+1]*q]);
  const near=([x,z])=> x>-1210&&x<-990&&z>-1350&&z<-1030;
  const roads=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(near))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const corridor=createRoadCorridorIndex(roads);
  const buildings=new Map(data.filter(r=>r.k==='b'&&decode(r.r[0]).some(near)).map(r=>[r.id,decode(r.r[0])]));
  const seen=new Set();
  const bad=new Map();
  const check = (id,x,z,ring,others) => {
    if(!pointInRing(x,z,ring))bad.set(id+' outside',[x,z]);
    const clear=corridor.minGroundEdgeClearance(x,z,{maxDist:7});
    if(clear<0)bad.set(id+' road',[x,z,clear]);
    for (const [oid,rr] of others) if(pointInRing(x,z,rr))bad.set(id+' overlap '+oid,[x,z]);
  };
  let triangles=0;
  ctx.LMK={};
  ctx.addDet=(id,build)=>{
    assert.ok(buildings.has(id)&&claims[id]?.own&&!seen.has(id),id);
    seen.add(id);
    const ring=ctx.orient([buildings.get(id)])[0];
    assert.equal(ring.length,4);
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    const others=[...buildings].filter(([oid,r])=>oid!==id &&
      !r.every(([x])=>x<x0) && !r.every(([x])=>x>x1) &&
      !r.every(([,z])=>z<z0) && !r.every(([,z])=>z>z1));
    if(id==='w501954701') {
      const [lon,lat,sx,sz]=data[0].o;
      assert.ok(pointInRing((106.8177166-lon)*sx,(lat+6.173132)*sz,ring),'No. 22 place pin');
    }
    let top=0,letters=0,doors=0;
    ctx.LMK.put=(m,g,fid)=>{
      assert.equal(fid,id);
      assert.ok(m,id);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      for(let i=0;i<p.count;i++) {
        check(id,p.getX(i),p.getZ(i),ring,others);
        top=Math.max(top,p.getY(i));
      }
      if(g.type==='ExtrudeGeometry' && (m===ctx.matMaroon || m===ctx.matCourtGreen)) {
        // Measured sign faces, not the rear or a blind party wall.
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        if (max.y-min.y<0.4 && max.x-min.x<0.4 && max.z-min.z<0.4) {
          letters++;
          if(m===ctx.matMaroon) assert.ok(min.x>-1069.7 && max.y<2.85,id+' sign must face XIII');
          else assert.ok(max.z<-1188.6 && min.y>7.75,id+' letters must face IV');
        }
      }
      if(m===ctx.woodLM)doors++;
      g.dispose();
    };
    build({fid:id,ring});
    assert.ok(doors>0,id);
    if(id==='w155115582'){
      assert.equal(claims[id].n,'Masjid Suluh Islam');
      assert.equal(letters,16);
      assert.ok(top>18 && top<21);
    } else {
      assert.ok(Math.abs(top-claims[id].h)<0.09,id+' top '+top);
      if(id==='w501954570') assert.equal(letters,19);
      else assert.equal(letters,0,id+' unsupported sign');
    }
  };
  initEnclekFrontages(ctx);
  assert.deepEqual(seen,new Set(Object.keys(claims)));
  assert.equal(seen.size,44);
  assert.deepEqual(Object.values(claims).filter(c=>c.n).map(c=>c.n).sort(),
    ['Masjid Suluh Islam','Nasi Uduk Kuning Murni','Warung Nasi Uduk Kuning Bu Marti']);
  assert.ok(shrubs.length>=8);
  for(const [x,,z,,,,,,,,k] of shrubs) {
    assert.ok(corridor.minGroundEdgeClearance(x,z,{maxDist:7})>0);
    assert.equal(k,'shrubPucuk');
  }
  t.diagnostic(triangles+' triangles, '+shrubs.length+' native shrubs');
  assert.deepEqual([...bad],[]);
  assert.ok(triangles<24000);
});
