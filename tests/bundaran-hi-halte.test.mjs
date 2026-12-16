import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Scene, Raycaster, Vector3 } from 'three';
import { initMath } from '../src/core/math.js';
import { HI_HALTE, HI_XW } from '../src/world/streetscape/bundaran-hi-halte.js';
import { HI_BUSWAYS, normalizeSarinahBusway } from '../src/world/streetscape/sarinah-jpo.js';
import { buildTransJakartaHaltes } from '../src/world/streetscape/transjakarta-haltes.js';
import { createTransJakartaNpcController } from '../src/sim/transjakarta-npc-events.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';

function fixture(mode) {
  const raw=JSON.parse(gunzipSync(readFileSync('public/compiled/world'+mode+'.json.gz')));
  const pts=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*raw[0].q,p[2*i+1]*raw[0].q]);
  const r=raw.find(b=>b.id===HI_HALTE);
  const ring=pts(r.r[0]);
  const xw=raw.find(b=>b.k==='xw').d.map(pts).find(p=>p.some(([x,z])=>x===-497.5&&z===HI_XW));
  const shrubs=[];
  const A={halteDecks:[],seats:[]};
  const ctx={scene:new Scene(),WORLD_ANCHORS:A,DRIVE:new Set(['busway']),patch:m=>m,
    state:{HI:{c:[-495,1264]},BUS_DWELLS:[]},streetStreamer:{enqueueShrubs:(_,q)=>shrubs.push(...q)}};
  initMath(ctx);
  const ROADS=raw.filter(b=>b.k==='r'&&HI_BUSWAYS.has(b.id)).map(r=>{
    normalizeSarinahBusway(r);
    assert.equal(r.ln,1); assert.equal(r.w,3.6);
    return {r,pl:new ctx.PL(pts(r.p)),bus:true};
  });
  const index=createRoadCorridorIndex(ROADS);
  Object.assign(ctx,{ROADS,EDGES:ROADS,BUS_E:ROADS,HALTE_OSM:[{r,c:ctx.centroid(ring),rings:[ring]}]});
  const win=globalThis.window,doc=globalThis.document;
  try{
    // Keep the real batch composer, only replace the raster canvas in Node.
    globalThis.window={};
    const canvas=new Proxy({},{get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
    globalThis.document={createElement:()=>({getContext:()=>canvas})};
    buildTransJakartaHaltes(ctx,{RSH:new Map(),RSC:32,STOPS:[],roadNear:()=>false});
  }finally{ globalThis.window=win; globalThis.document=doc; }
  return {ctx,A,shrubs,index,ring,xw};
}

for(const mode of ['','-canonical']) {
  const {ctx,A,shrubs,index,ring,xw}=fixture(mode);
  const [ground,sky]=A.halteDecks;
  const {gates,doors,skydeck}=A.halteEvents;
  const ray=new Raycaster();
  function floor(x,z,y){
    ray.set(new Vector3(x,y,z),new Vector3(0,-1,0));
    return ray.intersectObjects(ctx.scene.children)[0]?.point.y;
  }
  test('HI: one BRT, grade crossing and stair opening, elevated bow '+mode,()=>{
    assert.equal(A.halteDecks.length,2);
    assert.equal(ctx.scene.children.length,3);
    assert.equal(xw[0][0],ground.access.x);
    for(const mesh of ctx.scene.children) {
      const p=mesh.geometry.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(y<.6||y>4.3)continue;
        const d=index.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:12});
        assert.ok(d>-.035,'lane obstruction '+[x,y,z,d]);
      }
      ray.set(new Vector3(-504,1.62,HI_XW),new Vector3(1,0,0));
      assert.equal(ray.intersectObject(mesh).length,0,'no walls across the pelican');
    }
    assert.ok(floor(-497,1057,2)<.62);
    assert.ok(floor(-497.42,1045,7)<4.15,'walkable opening through L2');
    assert.ok(floor(-493,1172,4)<1.45,'south lawn, not platform');
    assert.equal(gates.length,4);
    for(const g of [...gates,...doors,...skydeck]){
      assert.ok(ctx.inRing(g.x,g.z,A.halteDecks[g.deckId].ring),'anchor on deck '+[g.x,g.z]);
      assert.ok(Math.abs(floor(g.x,g.z,g.y+.15)-g.y)<.055,'anchor height '+[g.x,g.z]);
    }
    assert.ok(shrubs.length>=24);
    for(const [x,y,z] of shrubs){
      assert.ok(index.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:12})>.8);
      assert.ok(Math.hypot(x+495,z-1172.4)>1.21);
      assert.ok(Math.abs(floor(x,z,y+.1)-y)<.01,'bed below root');
    }
    assert.equal(skydeck.length,16);
    for(const p of skydeck)assert.ok(ctx.inRing(p.x,p.z,ring));
  });
  test('HI: transit controller follows two distinct paths and both real bus approaches board '+mode,()=>{
    const seg={y:.24};
    const ctrl=createTransJakartaNpcController(ctx,{
      inHalteDeck:(id,x,z)=>ctx.inRing(x,z,A.halteDecks[id].ring),
      findNearestWalkSeg:()=>seg,projectOnSeg:(s,x,z)=>({x,z,s:0}),releaseSeat(){},SEATS:[]});
    for(const [i,d] of [ground,sky].entries()) {
      const rp=ctrl.rampByDeck.get(i);
      assert.ok(rp.path.pts.some(p=>Math.abs(p[2]-1057)<.1 && p[0]<-493 && p[0]>-501));
      assert.ok(Math.abs(rp.accessX-d.access.x)<.05);
      assert.equal(rp.deckY,d.y);
      const person={id:22+i,x:d.access.x,z:d.access.z,y:.24,st:'walk',v:1.3,seatIdx:-1,seg};
      assert.ok(ctrl.tryEnterHalteFromSidewalk(person,4));
      for(let t=0;t<3000 && !['skydeck_view','queue_door'].includes(person.st);t++){
        ctrl.beginFrame(.1);ctrl.stepHalteNpc(person,.1);
      }
      assert.equal(person.st,i?'skydeck_view':'queue_door');
    }
    for(const way of ctx.ROADS.filter(r=>r.pl.L>100)) {
      assert.ok(way.stops.length>0);
      const [x,z,tx,tz]=way.pl.at(way.stops[0]);
      const door=doors.reduce((a,b)=>Math.hypot(x-a.x,z-a.z)<Math.hypot(x-b.x,z-b.z)?a:b);
      assert.equal(door.outX,Math.sign(x+496));
      assert.ok(Math.hypot(x-door.x,z-door.z)<10);
      ctx.state.BUS_DWELLS=[{id:701,x,z,tx,tz,dwell:7}];
      const p={id:501,x:door.x,z:door.z,y:ground.y,st:'queue_door',stT:12,tjDestDeckId:-1,
        deckId:0,doorRef:door,seg,onDeck:true,seatIdx:-1};
      ctrl.beginFrame(.05);ctrl.stepHalteNpc(p,.05);
      assert.equal(p.st,'board_bus');
    }
  });
}
