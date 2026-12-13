import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { SCBD_COURTS } from '../src/world/landmarks/scbd-court-ids.js';
import { buildScbdCourt } from '../src/world/landmarks/scbd-courts.js';

const src = file => readFileSync(new URL('../src/world/'+file,import.meta.url),'utf8');
test('South owns the courts before the generic parking pass, not after its cars are emitted',()=>{
  const street = src('streetscape/street-furniture.js'), kit = src('landmarks/scbd-site-kit.js');
  assert.match(street,/if \(SCBD_COURTS\[PA_AREAS\[pi\].r.id\]\) continue;\s*const .* = PA_AREAS\[pi\]/);
  assert.match(street,/if \(inParkingArea\(px, pz, true\)\) continue;/);
  assert.match(kit,/if \(SCBD_COURTS\[osmId\]\) return buildScbdCourt/);
  for(const id of Object.keys(SCBD_COURTS)) assert.ok(kit.includes("buildOsmExactParkingLot('"+id+"');"));
  assert.equal(SCBD_COURTS.w481956368,undefined); // Lot 23 remains on the old path.
});

for (const suffix of ['', '-canonical']) test('SCBD courts keep gates, service aisles and footways clear '+(suffix||'default'),async()=>{
  const ctx={REC:{b:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,
    state:{},WORLD_ANCHORS:{},BID:new Map()};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const raw=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=raw[0].q;
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2200&&x<-1840&&z>4800&&z<5130);
  const roads=raw.filter(r=>r.k==='r'&&!r.y&&near(decode(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  // Include the three runtime stitches, not just the raw road extract.
  for (const [,id,w,p] of src('roads.js').matchAll(/id: '(syn_scbd_lot17_\w+)',\s+c: 'service',\s+w: ([\d.]+).*?_mkP\((\[.*?\])\)/g)) {
    roads.push({r:{id,c:'service',w:Number(w)},pl:new ctx.PL(JSON.parse(p).map(pair=>pair.map(n=>Math.round(n/q)*q)))});
  }
  assert.equal(roads.filter(({r})=>r.id.startsWith('syn_scbd_lot17_')).length,3);
  const walls=raw.filter(r=>r.k==='b'&&near(decode(r.r[0]))).map(r=>[r.id,decode(r.r[0])]);
  const intel=ctx.roadIntel=createRoadCorridorIndex(roads);
  const blocked=(x,z,pad)=>walls.some(([,ring])=>pointInRing(x,z,ring)||distToRingBoundary(x,z,ring)<pad);
  const materials={asphalt:'tar',paving:'pave',paint:'paint',amber:'amber',soil:'soil',iron:'iron',glass:'glass',navy:'navy'};
  const all={driveOnly:false};
  let tris=0,booth=0;
  for(const [id,key] of Object.entries(SCBD_COURTS)){
    const ring=decode(raw.find(r=>r.id===id&&r.k==='a').r[0]);
    const shrubs=[], vehicles=ctx.WORLD_ANCHORS.parkedVehicles ||= [], start=vehicles.length;
    const clear=(x,z,pad)=>{
      const msg=id+' '+[x,z];
      assert.ok(pointInRing(x,z,ring),'off-site '+msg);
      assert.ok(!blocked(x,z,.4),'building '+msg);
      assert.ok(intel.minGroundEdgeClearance(x,z,all)>pad,'road '+msg);
    };
    ctx.streetStreamer={enqueueShrubs(tag,items){assert.equal(tag,'scbd-'+key);shrubs.push(...items);}};
    ctx.LMK={put(mat,g,fid){
      assert.ok(mat && fid===102);
      const pos=g.attributes.position;
      assert.ok(pos.count && pos.array.every(Number.isFinite));
      tris+=(g.index?.count??pos.count)/3;
      if(mat==='glass') booth++;
      if(mat!=='tar') for(let i=0;i<pos.count;i++) clear(pos.getX(i),pos.getZ(i),.36);
      g.dispose();
    }};
    buildScbdCourt(ctx,id,ring,102,blocked,materials);
    const cars=vehicles.slice(start);
    const expected={'lot17-north':[13,9], 'lot17-south':[12,17], 'park-west':[13,0], 'park-east':[18,0]};
    assert.deepEqual(['car','moto'].map(type=>cars.filter(c=>c.kind===type).length),expected[key]);
    assert.ok(shrubs.length>12 && shrubs.every(s=>s[10]==='shrubPucuk'));
    for(const [x,,z] of shrubs) clear(x,z,.7);
    for(const c of cars){
      const f=ctx.LK.frame(c.x,c.z,-c.yaw), moto=c.kind==='moto';
      const l=moto?1.15:2.63,w=moto ? .51:1.18;
      assert.ok(!intel.findGroundRoadAtFootprint(c.x,c.z,...f.u,l,w,.36));
      const approach=intel.queryGroundRoad(...f.P(moto?3.7:5.85,0));
      assert.ok(approach && approach.cls==='service' && approach.dist<1.64,'unreachable '+[c.x,c.z]);
      for(const u of [-l,l]) for(const v of [-w,w]) clear(...f.P(u,v),.36);
      for(const [x,,z] of shrubs){
        const dx=x-c.x,dz=z-c.z;
        assert.ok(Math.abs(dx*f.u[0]+dz*f.u[1])>l+.46 || Math.abs(dx*f.v[0]+dz*f.v[1])>w+.46,'plant conflict');
      }
      for(const other of cars) if(other!==c){
        const dx=other.x-c.x,dz=other.z-c.z, bike=other.kind==='moto';
        assert.ok(Math.abs(dx*f.u[0]+dz*f.u[1])>l+(bike?1.15:2.63)||Math.abs(dx*f.v[0]+dz*f.v[1])>w+(bike ? .51:1.18),'double-parked');
      }
    }
    buildScbdCourt(ctx,id,ring,102,blocked,materials);
    assert.equal(vehicles.length,start+cars.length);
  }
  assert.equal(booth,2);
  assert.ok(tris/2<2200, 'court budget: '+tris/2);
});
