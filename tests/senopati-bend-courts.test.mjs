import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { getRoadCorridorIntel } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { BEND_COURTS, buildSenopatiBendCourt, trimBumbuSatuRing } from '../src/world/landmarks/senopati-bend-courts.js';

for(const atlas of ['world','world-canonical']) test('Senopati bend approaches / '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*data[0].q,a[2*i+1]*data[0].q]);
  const local=pts=>pts.some(([x,z])=>x>-2280&&x<-2050&&z>5150&&z<5320);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  ctx.ROADS=data.filter(r=>r.k==='r'&&!r.y&&local(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=getRoadCorridorIntel(ctx);
  const buildings=new Map(data.filter(r=>r.k==='b'&&local(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const plots=[];
  const mats=Object.fromEntries('brick dark glass wood paving stone cream soil'.split(' ').map(k=>[k,k]));
  mats.plants=plots;
  for(const [id,s] of Object.entries(BEND_COURTS)){
    const existing=buildings.get(id); assert.ok(existing && intel.getRoad(s.street),id);
    const clear=(x,z)=>![...buildings].some(([other,ring])=>other!==id&&pointInRing(x,z,ring));
    const roles=new Set(); let worst=Infinity;
    ctx.LMK={put(mat,g,fid,meta){
      assert.ok(mat); assert.equal(fid,17); assert.equal(meta.owner,id);
      roles.add(meta.role);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i);
        if(['court','walk','planter','planter-soil','host-foot','host-post','host-board','garden-return','garden-soil'].includes(meta.role)){
          worst=Math.min(worst,intel.minGroundEdgeClearance(x,z,{maxDist:25}));
          assert.ok(clear(x,z),[id,meta.role,x,z]);
        }
      }
      g.dispose();
    }};
    const ring=id==='w124080224'?trimBumbuSatuRing(ctx,existing):existing;
    if(id==='w124080224'){
      assert.notDeepEqual(ring,existing);
      const points=ring.flatMap((a,j)=>Array.from({length:30},(_,k)=>{
        const b=ring[(j+1)%ring.length], t=k/30;
        return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      }));
      assert.ok(points.every(([x,z])=>intel.minGroundEdgeClearance(x,z,{maxDist:20})>2.06));
    }
    const attached=buildSenopatiBendCourt(ctx,ring,17,id,mats,clear);
    t.diagnostic(JSON.stringify({id,attached,roles:[...roles],worst}));
    if(id==='w124080224')assert.ok(roles.has('garden-return'));
    assert.ok(roles.has('door')&&roles.has('rainhood'));
    assert.equal(roles.has('letters'),!!s.label);
    assert.ok(attached&&roles.has('walk')&&worst>0);
  }
});
