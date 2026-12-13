import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initSharedLandmarkPalette } from '../src/world/landmarks/shared-palette.js';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { repairPetojoRoadSeams, filletGroundRoad } from '../src/world/roads.js';
import { SPATIAL_REGIONS } from '../src/core/world-streamer.js';
import { CIDENG_NEIGHBOURHOOD_CURATION as hosts, initCidengNeighbourhood } from '../src/world/landmarks/cideng-neighbourhood.js';

const ids = Object.keys(hosts);
const file = name => gunzipSync(readFileSync(new URL('../public/compiled/'+name+'.gz',import.meta.url)));
for (const suffix of ['','-canonical']) test('Cideng frontages | '+(suffix || 'core'),async () => {
  const data = JSON.parse(file('world'+suffix+'.json')), q=data[0].q;
  const raw=file('parcels'+suffix+'.bin');
  const store = new ParcelStore(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
  const decode = flat => Array.from({length:flat.length/2}, (_,i) => [flat[2*i]*q,flat[2*i+1]*q]);
  const ctx={patch:m=>m, archSolidPBR:(m,k)=>k, archGlassPBR:(m,k)=>k, REC:{b:[]}, WORLD_ANCHORS:{}, PARCEL_STORE:store};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&r.p&&decode(r.p).some(([x,z])=>x>-2270&&x<-1370&&z>-1320&&z<-770));
  repairPetojoRoadSeams(roads,q);
  const ROADS=roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false))}));
  const intel=createRoadCorridorIndex(ROADS);
  const adjacent=data.filter(r=>r.k==='b'&&r.r[0][0]*q>-2120&&r.r[0][0]*q< -1470&&r.r[0][1]*q > -1190&&r.r[0][1]*q< -875)
    .map(r=>({id:r.id, ring:decode(r.r[0])}));
  const source=new Map(data.filter(r=>r.k==='b'&&hosts[r.id]).map(r=>[r.id,r]));
  const seen=new Set(), captures=new Map();
  ctx.getB=id=>{
    assert.ok(!seen.has(id)&&source.has(id),id);
    const r=source.get(id);
    assert.equal(hosts[id].h,r.lv*3.5,id);
    seen.add(id);
    return {fid:id, ring:ctx.orient(r.r.map(decode))[0],r};
  };
  initSharedLandmarkPalette(ctx);
  const LMK={put(mat,g,id){
    assert.ok(mat&&g&&hosts[id],id+' missing material/geometry');
    const pos=g.getAttribute('position');
    assert.ok(pos.count && pos.array.every(Number.isFinite),id+' non-finite');
    g.computeBoundingBox();
    if(!captures.has(id))captures.set(id,[]);
    captures.get(id).push({mat,box:g.boundingBox,pts:pos});
    g.dispose();
  }};
  initCidengNeighbourhood({...ctx,LMK,ROADS});
  assert.equal(ids.length,15);
  assert.deepEqual(seen,new Set(ids));
  assert.equal(captures.size,ids.length);
  assert.deepEqual(SPATIAL_REGIONS.filter(r=>r.tasks.includes('cidengNeighbourhood')).map(r=>r.id),['west_tomang_cideng']);
  const named=ids.filter(id=>hosts[id].n);
  assert.deepEqual(named,['w492911517']);
  assert.equal(store.readInto(named[0],{}).placeName,'Signora');
  let count=0,minRoad=Infinity;
  for(const [id,parts] of captures) {
    assert.ok(parts.some(({box})=>box.min.y<=0),id+' missing plinth');
    assert.ok(Math.abs(Math.max(...parts.map(p=>p.box.max.y))-hosts[id].h)<0.02,id+' altered level envelope');
    const parcel=store.readInto(id,{}), ring=ctx.orient(source.get(id).r.map(decode))[0];
    const front=ctx.LK.edges(ring)[parcel.frontEdge];
    const p=parcel.roadName;
    assert.equal(p,id.startsWith('w494')?'Jalan Petojo Sabangan III':/^w49291151/.test(id)?'Jalan Cideng Barat':'Jalan Musi');
    assert.ok(p==='Jalan Petojo Sabangan III'?Math.abs(front.n[1])>0.95:front.n[0]>0.92,id+' wrong frontage');
    const neighbours=adjacent.filter(n=>n.id!==id&&Math.hypot(n.ring[0][0]-ring[0][0],n.ring[0][1]-ring[0][1])<52);
    for(const {pts} of parts) {
      count++;
      for(let i=0;i<pts.count;i++) {
        const x=pts.getX(i),z=pts.getZ(i);
        const clearance=intel.minGroundEdgeClearance(x,z,{maxDist:4});
        minRoad=Math.min(minRoad,clearance);
        assert.ok(clearance>=0,id+' crosses a street '+[x,z]);
        const n=neighbours.find(n=>ctx.inRing(x,z,n.ring));
        assert.ok(!n,id+' intrudes '+n?.id+' '+[x,z]);
      }
    }
  }
  assert.ok(minRoad>0.60,'frontage public clearance '+minRoad);
  assert.ok(count<1050,'unbatched parts: '+count);
  const vehicles=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.equal(vehicles.length,5);
  for (const v of vehicles) {
    assert.equal(v.kind,'moto');
    const id=v.x< -1900?'w492911776':'w492911517';
    const {fr,l}=ctx.LK.edges(ctx.LK.safeInset(ctx.orient(source.get(id).r.map(decode))[0],0.17))[store.readInto(id,{}).frontEdge];
    const u=(v.x-fr.cx)*fr.u[0]+(v.z-fr.cz)*fr.u[1];
    assert.ok(u>l/2+0.58&&u<l-0.68,'door lane must be clear');
    for (const t of [-1.04,1.04]) {
      const x=v.x+t*Math.cos(v.yaw),z=v.z-t*Math.sin(v.yaw);
      assert.ok(intel.minGroundEdgeClearance(x,z,{maxDist:4})>0.6);
      assert.ok(!adjacent.some(n=>ctx.inRing(x,z,n.ring)));
    }
  }
  assert.equal(vehicles.filter(v=>v.x< -1900).length,3);
  assert.equal(vehicles.filter(v=>v.x> -1900).length,2);
  const signs=captures.get('w492911517').filter(p=>p.mat==='matWhiteClean'&&p.box.min.y>2.9&&p.box.max.y<3.61);
  assert.equal(signs.length,7,'SIGNORA in real extruded letters');
});
