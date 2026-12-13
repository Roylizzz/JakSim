import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { SCBD_ENV_CURATION as hosts } from '../src/world/landmarks/scbd-district-env.js';
import { createEastFrontages } from '../src/world/landmarks/scbd-east-frontages.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

const read = path => JSON.parse(gunzipSync(readFileSync(new URL('../public/'+path+'.json.gz',import.meta.url))));
const pts = (r,q) => Array.from({ length:r.length/2 },(_,i)=>[r[i*2]*q,r[i*2+1]*q]);
const targets=['w121870254','ov_0e12ec00b3',...Array.from({length:11},(_,i)=>'w528667'+(364+i))];
for(const suffix of ['', '-canonical']) test('East SCBD: literal host identity, access lanes and geometry '+suffix,async()=>{
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const data=read('compiled/world'+suffix),q=data[0].q;
  const near=points=>points.some(([x,z])=>x>-1950&&x<-1720&&z>4650&&z<5040);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(pts(r.p,q)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p,q),false))}));
  const corridor=createRoadCorridorIndex(roads);
  const buildings=new Map(data.filter(r=>r.k==='b'&&near(pts(r.r[0],q))).map(r=>[r.id,pts(r.r[0],q)]));
  ctx.LMK={};
  const palette=Object.fromEntries('cream silver panel blue roof stone black timber terracotta glass shopGlass channel amber yellow'.split(' ').map(s=>[s,s]));
  const emit=createEastFrontages(ctx,palette);
  let triangles=0;
  for(const [index,id] of targets.entries()) {
    const runtimeFid = 7400 + index;
    const source=data.find(r=>r.id===id);
    const ring=ctx.orient([buildings.get(id)])[0],others=[...buildings].filter(([other])=>other!==id);
    let high=-1,low=1e3,clear=Infinity,glyphs=0,arcs=0,lattice=0,violations=new Set();
    ctx.LMK.put=(m,g,fid)=>{
      assert.equal(fid,runtimeFid);
      assert.ok(m);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(m==='channel'){
        if(g.parameters?.options?.bevelEnabled===false)arcs++;else glyphs++;
      }
      if(id==='w528667369'&&m==='cream'&&g.type==='BoxGeometry') lattice++;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        high=Math.max(high,y);
        low=Math.min(low,y);
        const dist=corridor.minGroundEdgeClearance(x,z,{maxDist:6});
        clear=Math.min(clear,dist);
        for(const [other,r] of others) if(pointInRing(x,z,r)) violations.add(other);
        if(m==='channel') assert.ok(z<4690 && x<-1790 && z>4682);
      }
      g.dispose();
    };
    emit(id,{fid:runtimeFid,ring},hosts[id].h);
    assert.ok(hosts[id].own,id);
    assert.deepEqual([...violations],[],id+' overlapping another building');
    assert.ok(clear>.25,id+' ground road clearance: '+clear);
    assert.ok(Math.abs(low+.15)<.005,id+' grounded plinth');
    assert.ok(Math.abs(high-hosts[id].h)<.025,id+' roof height');
    if(id==='w121870254') {
      assert.equal(source.n,'Electronic City');
      assert.equal(arcs,3,'physical arc emblem');
      assert.ok(glyphs>=14 && glyphs<=17,'one stacked wordmark, not two');
    } else {
      assert.equal(glyphs+arcs,0,'no unsupported logo on '+id);
      if (id==='w528667369') {
        assert.equal(source.t,'hotel');
        assert.equal(hosts[id].t,source.t);
        assert.ok(lattice>=110,'upper screen should not be a single flat plate');
      } else assert.equal(hosts[id].n,'','unconfirmed tenancy on '+id);
    }
  }

  assert.ok(triangles<18000);
});
