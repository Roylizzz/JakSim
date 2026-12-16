import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Scene, Raycaster, Vector3 } from 'three';
import { initMath } from '../src/core/math.js';
import { SARINAH_HALTE } from '../src/world/streetscape/sarinah-halte.js';
import { SARINAH_JPO, SARINAH_CROSS, sarinahPoint, sarinahLanding, normalizeSarinahBusway } from '../src/world/streetscape/sarinah-jpo.js';
import { buildTransJakartaHaltes } from '../src/world/streetscape/transjakarta-haltes.js';
import { createTransJakartaNpcController } from '../src/sim/transjakarta-npc-events.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';

function fixture(mode) {
  const raw=JSON.parse(gunzipSync(readFileSync('public/compiled/world'+mode+'.json.gz')));
  const pts=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*raw[0].q,p[2*i+1]*raw[0].q]);
  const r=raw.find(b=>b.id===SARINAH_HALTE), ring=pts(r.r[0]);
  const crossing=raw.find(b=>b.k==='xw').d.map(pts).find(p=>p.some(([x,z])=>x===-492&&z===387.5));
  const A={halteDecks:[],seats:[]};
  const ctx={scene:new Scene(),WORLD_ANCHORS:A,DRIVE:new Set(['busway']),patch:m=>m,
    state:{BUS_DWELLS:[]},streetStreamer:{enqueueShrubs(){}}};
  initMath(ctx);
  const lanes=raw.filter(b=>b.k==='r'&&['w453631218','w721544619'].includes(b.id)).map(r=>{
    normalizeSarinahBusway(r);
    return {r,pl:new ctx.PL(pts(r.p)),bus:true};
  });
  const jpo=raw.find(x=>x.id===SARINAH_JPO);
  const y=5.84;
  Object.assign(ctx,{ROADS:[...lanes,{r:jpo,yfn:()=>y}],EDGES:lanes,BUS_E:lanes,HALTE_OSM:[{r,c:ctx.centroid(ring),rings:[ring]}]});
  const win=globalThis.window,doc=globalThis.document;
  try {
    globalThis.window={};
    const canvas=new Proxy({},{get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
    globalThis.document={createElement:()=>({getContext:()=>canvas})};
    buildTransJakartaHaltes(ctx,{RSH:new Map(),RSC:32,STOPS:[],roadNear:()=>false});
  } finally { globalThis.window=win;globalThis.document=doc; }
  return {ctx,A,crossing,lanes,y};
}

for(const mode of ['','-canonical']) {
  const {ctx,A,crossing,lanes,y}=fixture(mode);
  const [ground,upper]=A.halteDecks, {gates,doors,skydeck}=A.halteEvents;
  const ray=new Raycaster();
  function floor(x,z,y) {
    ray.set(new Vector3(x,y,z),new Vector3(0,-1,0));
    return ray.intersectObjects(ctx.scene.children)[0]?.point.y;
  }
  test('M.H. Thamrin: through-concourse, open stair head, inclined roof and busway clearance '+mode,t=>{
    assert.equal(ctx.scene.children.length,3);
    assert.equal(A.halteDecks.length,2);
    assert.equal(upper.y,y-.015);
    assert.ok(crossing.some(([x,z])=>x===ground.access.x && z===ground.access.z));
    assert.deepEqual([upper.access.x,upper.access.z],sarinahLanding(true,y).foot);
    assert.equal(gates.length,3);assert.equal(doors.length,18);
    assert.ok(doors.every(d=>d.z>465 && d.deckId===0));
    for(const p of [...gates,...doors,...skydeck,...A.seats]) {
      if(p.deckId!==undefined)assert.ok(ctx.inRing(p.x,p.z,A.halteDecks[p.deckId].ring));
      assert.ok(Math.abs(floor(p.x,p.z,p.y+.15)-p.y)<.055,'deck supports '+JSON.stringify(p));
    }
    const low=floor(...sarinahPoint(0,3),16), middle=floor(...sarinahPoint(0,11),16), high=floor(...sarinahPoint(0,40),16);
    assert.ok(low+1.65<middle&&middle+1.65<high,'roof must rise over the stairs');
    assert.ok(floor(...sarinahPoint(.13,12),upper.y+.02)<upper.y-1,'stairwell must stay open');
    for(const x of [-3,-1.9,0,1.9,3])
      assert.ok(Math.abs(floor(...sarinahPoint(x,SARINAH_CROSS),upper.y+2.18)-upper.y)<.045,'no glass box or pillars across the transfer');
    const road=createRoadCorridorIndex(lanes);
    let min=Infinity,tri=0;
    for(const mesh of ctx.scene.children) {
      const pos=mesh.geometry.attributes.position;
      tri+=pos.count/3;
      assert.ok(pos.array.every(Number.isFinite));
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        if(y<.69||y>4.6)continue;
        const d=road.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:12});
        min=Math.min(min,d);
        assert.ok(d>.04,'bus lane obstruction '+[x,y,z,d]);
      }
    }
    t.diagnostic('triangles: '+tri+', min. busway clearance: '+min.toFixed(3));
    assert.ok(tri<17500);
  });
  test('M.H. Thamrin: walk from pelican or JPO, bus boarding both directions '+mode,()=>{
    const seg={y:.24};
    const ctrl=createTransJakartaNpcController(ctx,{
      inHalteDeck:(id,x,z)=>ctx.inRing(x,z,A.halteDecks[id].ring),
      findNearestWalkSeg:()=>seg,projectOnSeg:(s,x,z)=>({x,z,s:0}),releaseSeat(){},SEATS:[]});
    for(const [i,dk] of [ground,upper].entries()) {
      const rp=ctrl.rampByDeck.get(i);
      assert.ok(rp.path.totalLen>(i?35:87));
      const p={id:22+i,x:dk.access.x,z:dk.access.z,y:.24,st:'walk',v:1.3,seatIdx:-1,seg};
      assert.ok(ctrl.tryEnterHalteFromSidewalk(p,4));
      for(let t=0;t<2500&&!['skydeck_view','queue_door'].includes(p.st);t++){
        ctrl.beginFrame(.1);ctrl.stepHalteNpc(p,.1);
      }
      assert.equal(p.st,i?'skydeck_view':'queue_door');
    }
    for(const way of lanes) {
      assert.equal(way.stops.length,1);
      const [x,z,tx,tz]=way.pl.at(way.stops[0]);
      const door=doors.reduce((a,b)=>Math.hypot(x-a.x,z-a.z)<Math.hypot(x-b.x,z-b.z)?a:b);
      assert.equal(Math.sign(door.outX),Math.sign(x+497));
      assert.ok(Math.hypot(x-door.x,z-door.z)<7.5);
      ctx.state.BUS_DWELLS=[{id:701,x,z,tx,tz,dwell:7}];
      const p={id:501,x:door.x,z:door.z,y:ground.y,st:'queue_door',stT:12,tjDestDeckId:-1,
        deckId:0,doorRef:door,seg,onDeck:true,seatIdx:-1};
      ctrl.beginFrame(.05);ctrl.stepHalteNpc(p,.05);
      assert.equal(p.st,'board_bus');
    }
  });
}
