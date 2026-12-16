import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {distToRingBoundary,pointInRing} from '../src/world/arch/tectonic-kernel.js';
import {BUDI_WINGS,CIDENG_ROW,BUDI_TREES,BUDI_APRONS,createBudiCideng,buildBudiCidengParcel} from '../src/world/landmarks/budi-kemuliaan-cideng.js';

const m=Object.fromEntries('cream mint olive neutral paleRoof solar charcoal clay clayDark stone timber glass letters pave green'.split(' ').map(k=>[k,k]));
for(const pack of ['world','world-canonical']) test(pack+': Budi Kemuliaan and Kali Cideng real host roof envelopes and parcel clearances',async t=>{
  const a=JSON.parse(gunzipSync(readFileSync('public/compiled/'+pack+'.json.gz')));
  const q=a[0].q, pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const zone=([x,z])=>x>-1170&&x<-930&&z>-448&&z<-145;
  const REC={b:[],r:[]},ctx={REC,pts2, WORLD_ANCHORS:{}, patch:m=>m,state:{EXTRA_TREES:[]}};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const covered=a.filter(r=>r.k==='b'&&r.r?.[0]&&pts2(r.r[0]).some(zone)).map(r=>({id:r.id,ring:pts2(r.r[0])}));
  const roads=createRoadCorridorIndex(a.filter(r=>r.k==='r'&&!r.y&&pts2(r.p).some(zone)).map(r=>({...r,pts:pts2(r.p)})));
  const river=a.filter(r=>r.k==='a'&&(r.t==='water'||r.t==='river')&&r.r?.[0]&&pts2(r.r[0]).some(zone)).map(r=>pts2(r.r[0]));
  const geom=[], ids=[...BUDI_WINGS,...CIDENG_ROW];
  ctx.LMK={put(mat,g,fid){
    assert.ok(mat);const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));g.computeBoundingBox();
    geom.push({mat,g,fid,p,max:g.boundingBox.max,min:g.boundingBox.min});
  }};
  const k=createBudiCideng(ctx,m);
  const fn=[k.main,b=>k.wing(b,0),b=>k.wing(b,1),b=>k.wing(b,2),k.longClay,k.courtyard,k.solarRoof,k.insetRoof];
  for(let i=0;i<ids.length;i++){
    const source=a.find(r=>r.id===ids[i]);
    assert.ok(source,ids[i]);
    const rings=ctx.orient(source.r.map(pts2));fn[i]({fid:i,ring:rings[0],rings});
  }
  buildBudiCidengParcel(ctx,m);
  for(const [i,id] of ids.entries()){
    const meshes=geom.filter(g=>g.fid===i), {ring}=covered.find(f=>f.id===id);
    for(const g of meshes)for(let q=0;q<g.p.count;q++){
      const x=g.p.getX(q),y=g.p.getY(q),z=g.p.getZ(q);
      assert.ok(pointInRing(x,z,ring)||distToRingBoundary(x,z,ring)<.46,id+' escaped host at '+[x,y,z,g.mat]);
    }
    assert.ok(meshes.length>24,id+' has no true window relief');
  }
  assert.ok(geom.some(g=>g.fid===0&&g.mat==='olive'&&g.max.y>24.3));
  assert.ok(!geom.some(g=>g.fid===0&&g.mat==='solar'));
  assert.ok(geom.some(g=>g.fid===3&&g.mat==='clay'&&g.max.y>10.7));
  assert.ok(geom.some(g=>g.fid===4&&g.mat==='clay'&&g.max.y>11.3));
  assert.ok(geom.some(g=>g.fid===6&&g.mat==='solar'&&g.p.count>400));
  assert.ok(geom.some(g=>g.fid===7&&g.mat==='paleRoof'&&g.max.y>19));
  const inner=pts2(a.find(r=>r.id===CIDENG_ROW[1]).r[1]);
  for(const g of geom.filter(g=>g.fid===5)) {
    for(let q=0;q<g.p.count;q++){
      const x=g.p.getX(q),y=g.p.getY(q),z=g.p.getZ(q);
      if(y>1)assert.ok(!pointInRing(x,z,inner)||distToRingBoundary(x,z,inner)<.012,'covered a courtyard '+[x,y,z,g.mat]);
    }
  }
  for(const [x,z] of BUDI_TREES) {
    assert.ok(roads.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:35})>1.65,[x,z]+' tree in live road');
    assert.ok(![...river,...covered.map(b=>b.ring)].some(r=>pointInRing(x,z,r)||distToRingBoundary(x,z,r)<1.35),[x,z]+' tree in footprint');
  }
  assert.equal(ctx.state.EXTRA_TREES.length,BUDI_TREES.length);
  assert.equal(geom.filter(g=>g.fid===-1&&g.mat==='green').length,BUDI_APRONS.length);
  for (const g of geom.filter(g=>g.fid===-1))for(let i=0;i<g.p.count;i++){
    const x=g.p.getX(i),z=g.p.getZ(i);
    assert.ok(roads.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:35})>1.45,[x,z]+' apron in live road');
    assert.ok(![...river,...covered.map(b=>b.ring)].some(r=>pointInRing(x,z,r)),[x,z]+' apron in footprint');
  }
  t.diagnostic('roof + facade shapes: '+geom.length+', tree pockets: '+BUDI_TREES.length);
  geom.forEach(({g})=>g.dispose());
});

