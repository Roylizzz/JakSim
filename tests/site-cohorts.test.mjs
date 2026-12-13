import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { routeSite } from '../scripts/compile-site-cohorts.mjs';
import { readWorld } from '../scripts/compile-sites.mjs';
import { normalizeSite } from '../scripts/world-compiler/site-manifest.mjs';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import { assessStreetEdge, getBuildingSiteContext } from '../src/world/arch/site-context.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { ringSignedArea } from '../src/world/arch/tectonic-kernel.js';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import { emitBuildingDetail, emitBuildingMacro } from '../src/world/buildings/place-emitter.js';
import { solveParcelFrame } from '../src/world/buildings/parcel-composer.js';
import { canBindFrontage, emitSiteFrontage, FRONTAGES } from '../src/world/buildings/site-frontage.js';

const read = name => JSON.parse(readFileSync(new URL(`../${name}`,import.meta.url)));
const samples = read('sites/cohorts.samples.json');

test('frontage follows the wall, not the postal street or a road behind it',()=>{
  const ring=[[0,0],[10,0],[10,4],[0,4]];
  const rec={frontEdge:0,roadClass:2,frontAccess:1,frontConfidence:.9,frontClearM:7,roadName:'Arterial'};
  const road={id:'w1',c:'residential',w:4,pts:[[-10,-8],[20,-8]]};
  const edge=(edit={},p={})=>assessStreetEdge(ring,{...rec,...p},createRoadCorridorIndex([{...road,...edit}]));
  const street=edge();
  assert.equal(street.side,'right');
  assert.equal(street.name,null);
  assert.equal(street.driveway,'unknown');
  assert.equal(street.access,'vehicle-capable');
  assert.ok(Math.abs(street.availableDepthM-3.54)<1e-6);
  assert.equal(edge({pts:road.pts.slice().reverse()}).side,'left');
  for (const edit of [{c:'footway'}, {w:2.5}, {c:'steps'}]) assert.equal(edge(edit).access,'pedestrian-only');
  assert.equal(edge({},{frontAccess:2}).access,'pedestrian-only');
  assert.equal(edge({},{frontClearM:2.2}).status,'no-setback');
  assert.equal(edge({},{partyWallMask:1}).status,'party-wall');
  for (const edit of [{y:6},{y:-3},{underpass:true},{c:'motorway'},{c:'busway'},{w:undefined},
    {pts:[[5,-15],[5,-8]]},{pts:[[0,6],[10,6]]}]) assert.equal(edge(edit).roadId,undefined);
  const ctx={roadIntel:createRoadCorridorIndex([road,{...road,id:'w2',n:'Arterial',pts:[[0,5],[10,5]]}]),
    PARCEL_STORE:{readInto:()=>rec},CUSTOM_STERILE_RECTS:[]};
  const B={ring,r:{id:'w3'},mh:0,typ:'rumah'};
  const sc=getBuildingSiteContext(ctx,B);
  assert.equal(sc.road.frontage.roadId,'w1');
  assert.equal(sc.road.nearestGroundRoad().roadId,'w2');
  assert.equal(sc.env.claimApron(),true);
  assert.equal(sc.env.claimApron(),false);
  assert.equal(ctx.CUSTOM_STERILE_RECTS.length,1);
  assert.ok(ctx.CUSTOM_STERILE_RECTS[0].z0>=-3.9);
  const corner=createRoadCorridorIndex([road,{...road,id:'w4',pts:[[-3,-16],[-3,10]]}]);
  assert.equal(getBuildingSiteContext(ctx,B,{roadIntel:corner}).env.claimApron(),false);
  assert.equal(ctx.CUSTOM_STERILE_RECTS.length,1);
  const alley=createRoadCorridorIndex([{...road,c:'footway',w:1.5}]);
  const ped=getBuildingSiteContext(ctx,B,{roadIntel:alley});
  assert.equal(ped.parcel.vehicleAccess,false);
  assert.equal(ped.parcel.frame.vehicleAccess,false);
  assert.equal(ped.parcel.frame.ledger.tryReserve(1,4,0,3,'car_bay'),false);
  assert.equal(ped.env.claimApron(0,'parking_gate'),false);
  assert.equal(ped.env.claimApron(0,'walk'),true);
  const sideRoad=createRoadCorridorIndex([{...road,pts:[[-3.5,-16],[-3.5,10]]}]);
  assert.equal(sideRoad.findGroundRoadAtFootprint(5,-1,1,0,5,1,.2),null);
  assert.equal(sideRoad.findGroundRoadAtFootprint(5,-1,1,0,5,1,.2,true),'w1');
});

test('a local civic or residential override cannot acquire a commercial frontage',()=>{
  for (const typ of ['institusi','rumah','landmark','kampung'])
    assert.equal(canBindFrontage({typ,r:{}},['wide']),false);
  assert.equal(canBindFrontage({typ:'komersial',r:{brandHint:'known'}},['strip']),false);
  assert.equal(canBindFrontage({typ:'ruko',r:{}},['house']),false);
});

test('inferred form cannot override identity, shared shell, blocked face, or contradictory OSM use',()=>{
  const r={id:'w1',h:7,r:[[0,0,8,0,8,10,0,10]]};
  const p={inferredTypName:'ruko',frontAccess:2,roadClass:1,frontEdge:0,frontEdgeLen:8,
    frontConfidence:.8,frontClearM:4,publicStripM:2,groupKind:1,groupSize:3,groupSlot:0,groupId:8};
  assert.equal(routeSite(r,p),'strip');
  for (const [edit,reason] of [
    [{isBespokeOwned:true},'protected'],[{isCuratedIdentity:true},'protected'],
    [{placeName:'Kedai'},'identity'],[{hasOverturePlace:true},'identity'],[{civicKind:2},'civic'],
    [{partyWallMask:1},'access'],[{frontConfidence:.2},'access'],[{publicStripM:3.8},'access'],
    [{groupSize:0},'conflict'],[{groupKind:3},'conflict'],
  ]) assert.equal(routeSite(r,{...p,...edit}),reason);
  assert.equal(routeSite({...r,t:'house'},p),'conflict');
  assert.equal(routeSite(r,p,true),'complex');
});

test('generated v1 manifests reject moved or detached fronts and unlicensed roof programs',()=>{
  const world = readWorld();
  const ids = new Set(Object.values(samples).flatMap(m=>[m.entities.shell.geometry,m.entities.road.geometry]));
  const rows=world.filter((r,i)=>!i || ids.has(r.id));
  for (const m of Object.values(samples)) {
    normalizeSite(m,rows);
    assert.equal(m.boundary,null);
    assert.equal(m.evidence.model.state,'inferred');
    assert.deepEqual(m.entities.cap.tags,['roof','unknown']);
    for (const mutate of [
      a=>{ a.entities.frontage.anchor[0]+=.4; },
      a=>{ a.entities.frontage.width+=8; },
      a=>{ a.relations=[]; },
      a=>{ a.entities.frontage.kit='pp.basin.v1'; },
    ]) {
      const bad=structuredClone(m);
      mutate(bad);
      assert.throws(()=>normalizeSite(bad,rows),e=>e.diagnostic?.site===m.site &&
        e.diagnostic.entity==='frontage' && e.diagnostic.stage==='graph' && !!e.diagnostic.source);
    }
  }
});

for (const suffix of ['','-canonical']) test(`every pilot host fits its own JKP7 wall with no invented tenant (${suffix||'legacy'})`,()=>{
  const pack=read(`src/world/buildings/site-cohorts${suffix}.json`);
  const report=read(`docs/site-cohorts${suffix}.json`);
  const bytes=gunzipSync(readFileSync(new URL(`../public/compiled/parcels${suffix}.bin.gz`,import.meta.url)));
  const store=new ParcelStore(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  const world=readWorld(suffix), q=world[0].q;
  const roads=world.filter(r=>r.k==='r' && !r.y && !r.underpass).map(r=>({...r,
    pts:Array.from({length:r.p.length/2},(_,i)=>[r.p[i*2]*q,r.p[i*2+1]*q])}));
  const counts={},ctx={siteFits:new Map(),roadIntel:createRoadCorridorIndex(roads)};
  let approaches=0;
  assert.equal(Object.values(report.environment.street).reduce((a,b)=>a+b,0),store.count);
  assert.equal(Object.values(report.routes).reduce((a,b)=>a+b,0),store.count);
  assert.equal(report.compiled+report.diagnostics.length,Object.keys(FRONTAGES).reduce((n,k)=>n+(report.pilot[k]||0),0));
  for (const r of world) {
    const mount=pack.mounts[r.id];
    if (!mount) continue;
    const [role,edge,width,depth,x,z]=mount, p=store.readInto(r.id,{});
    assert.equal(routeSite(r,p),role);
    const flat=r.r[0], ring=Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
    if (ringSignedArea(ring)<0) ring.reverse();
    const B={r,ring,siteFrontage:mount,fac:[[ring,0,r.h]],mh:0,A:ringSignedArea(ring),seed:42,typ:p.inferredTypName,top:ring};
    const f=solveParcelFrame(B,store,null,ctx);
    assert.equal(f.edgeIdx,edge);
    const street=assessStreetEdge(ring,p,ctx.roadIntel);
    assert.equal(street.roadId,mount[7]);
    assert.equal(street.driveway,'unknown');
    assert.ok(depth/100<=street.availableDepthM);
    for (const [k,value] of [[7,'w0'],[8,3-mount[8]]]) {
      const stale=mount.slice();
      stale[k]=value;
      assert.equal(emitSiteFrontage(B,f,stale,{},{}),'street',r.id);
      assert.equal(f.ledger.rects.length,0);
    }
    const session=createGeoAuditSession();
    const quads=[];
    const builder={
      addGeometry(bucket,g) {
        session.record(g,{owner:r.id,role:bucket});
        const pos=g.attributes.position;
        for (let i=0;i<pos.count;i++) {
          const dx=pos.getX(i)-x,dz=pos.getZ(i)-z;
          assert.ok(dx*f.n[0]+dz*f.n[1]<=depth/100+.001 && Math.abs(dx*f.t[0]+dz*f.t[1])<=width/200+.001,r.id);
          assert.ok(pos.getY(i)<=r.h+.001,r.id);
        }
        g.dispose();
      },
      addSiteQuad(...args){
        const offsets=[];
        for (let i=0;i<8;i+=2) {
          const dx=args[i]-x,dz=args[i+1]-z;
          assert.ok(Math.abs(dx*f.t[0]+dz*f.t[1])<=width/200+.001,r.id);
          offsets.push(dx*f.n[0]+dz*f.n[1]);
        }
        assert.ok(Math.min(...offsets)>=0 && Math.max(...offsets)<=depth/100+.001,r.id);
        quads.push(offsets);
      },
      addBrandSign(){ assert.fail(`invented business on ${r.id}`); },
      addPrim(unit,...dims) {
        assert.ok(['win','blade','frame','box','grille'].includes(unit),unit);
        assert.ok(dims.slice(0,7).every(Number.isFinite));
      },
    };
    emitBuildingMacro(B,{}, {parcelStore:store});
    emitBuildingDetail(B,builder,{ctx,parcelStore:store});
    assert.equal(ctx.siteFits.get(r.id),role,r.id);
    if (depth/100>FRONTAGES[role].depth) {
      approaches++;
      assert.ok(street.publicStripM>0);
      assert.equal(quads.length,2);
      assert.ok(Math.abs(quads[0][2]-quads[1][0])<.001);
      assert.ok(Math.abs(quads[1][2]-depth/100)<.001);
    } else assert.equal(quads.length,1);
    assert.ok(session.parts.length>=2);
    assert.deepEqual(auditGeometryTopology(session.parts),[],r.id);
    f.ledger.reserveForce(0,f.l,0,depth/100,'walk');
    assert.equal(emitSiteFrontage(B,f,mount,{},{}),'occupied');
    counts[role]=(counts[role]||0)+1;
  }
  assert.deepEqual(counts,report.accepted);
  assert.ok(approaches>0);
  assert.equal(approaches,report.extendedApproaches);
  assert.deepEqual(Object.keys(counts).sort(),Object.keys(FRONTAGES).sort());
});
