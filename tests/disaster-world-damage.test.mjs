import './meteor-fixed-flight.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, BufferAttribute, Mesh, MeshStandardMaterial, Scene } from 'three';
import { createAnalyticalPicker } from '../src/core/analytical-picker.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createDamageView } from '../src/disaster/damage-view.js';
import { damageUniforms } from '../src/disaster/damage-gpu.js';
import { createQuake } from '../src/disaster/quake.js';
import { initMath } from '../src/core/math.js';
import { createMobility } from '../src/disaster/mobility.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { createStructures } from '../src/disaster/structures.js';
import { createWorldDamage } from '../src/disaster/world-damage.js';

test('ordered physical damage survives draw lifetime and does not conflate same XY at two levels', () => {
  const world = createWorldDamage(new Map());
  const a = { level: 8, openedAt: 1 }, b = { level: 8, openedAt: 2 }, under = { level: -3, openedAt: 3 };
  assert.equal(world.surfaceRevision, 0);
  assert.equal(world.commitSurface('roadDeck', 'way-1', 'bay-1:8', a), a);
  assert.equal(world.commitSurface('roadDeck', 'way-1', 'bay-2:8', b), b);
  assert.equal(world.surface('roadDeck', 'way-1', 'bay-1:-3'), undefined);
  assert.equal(world.commitSurface('roadDeck', 'way-1', 'bay-1:-3', under), under);
  assert.equal(world.commitSurface('roadDeck', 'way-1', 'bay-1:8', { level: 8, openedAt: 4 }), a);
  assert.equal(world.surfaceRevision, 3);
  assert.deepEqual([...world.surfaces('roadDeck', 'way-1')], [a,b,under]);
  assert.equal(world.hasSurfaceLoss('roadDeck', 'way-1'), true);
  assert.equal(world.hasSurfaceLoss('rail', 'way-1'), false);
  world.reset();
  assert.equal(world.hasSurfaceLoss('roadDeck', 'way-1'), false);
  assert.equal(world.surfaceRevision, 4);
});

test('a quake crown shed releases only the lost floors, and the remaining tower can be struck and reset', () => {
  const x = 300, z = -450, id = 'test36';
  const rings = [[[x,z],[x+24,z],[x+24,z+25],[x,z+25]]];
  const feature = { kind: 'b', rec: { id, h: 105, fl: 3.5, bespoke: true, t: 'office', _rings: rings } };
  const FT = [feature];
  const ctx = { SX0:-800, SX1:800, SZ0:-800, SZ1:800, state: {}, FT, CFG: {},
    analyticalPicker:createAnalyticalPicker({FT}), resources:createResourceRegistry(), scene:new Scene(),
    getGroundY:()=>0, inRing:pointInRing };
  const sim = createSimulation(ctx);
  sim.install('terrain', { waterAt:()=>false, blocked:()=>false });
  sim.install('debris', { spawn:()=>{} });
  sim.install('structures', createStructures(ctx, sim));
  sim.install('damageView', createDamageView(ctx, sim));
  sim.install('quake', createQuake(ctx, sim));
  let seenRifts = 0;
  sim.install('mobility', { quake() { seenRifts = sim.quake.rifts().length; } });
  const entity = sim.query(x,z,40)[0];
  const g = new BoxGeometry(24,105,25).translate(entity.x,52.5,entity.z);
  g.setAttribute('aDamageId', new BufferAttribute(new Uint8Array(g.attributes.position.count).fill(entity.fid+1),1));
  g.computeBoundingSphere();
  const mat = new MeshStandardMaterial();
  const tile = new Mesh(g,mat);
  ctx.scene.add(tile);
  try {
    const { x, z } = entity;
    const top = () => sim.sweep({ x,y:160,z }, { x,y:1,z },0)?.y;
    const pick = () => ctx.analyticalPicker.pickRay({ x,y:160,z }, {x:0,y:-1,z:0})[0];
    assert.equal(top(),105);
    assert.equal(pick().d,55);
    sim.obstruct({x:0,y:.6,z:0,sx:4,sy:1.2,sz:4});
    assert.equal(sim.rubbleBlocked(0,0,0,.15),true);
    assert.equal(sim.rubbleBlocked(0,8,0,.15),false);
    assert.equal(sim.launch('crustal', {x:0,y:0,z:0},63),true);
    const rift = sim.quake.rifts()[0];
    assert.ok(seenRifts > 0, 'mobility sees the authored rift when it plans');
    const midX = (rift.ax + rift.bx) * .5, midZ = (rift.az + rift.bz) * .5;
    assert.equal(sim.blocked(midX, midZ, 1.1), false, 'agent clearance is not a cut before opening');
    let released;
    for (let i=0;i<1800;i++) {
      sim.advanceFrame(1/60);
      released ??= sim.structures.bodies.find(b=>b.id===id);
      if (released) break;
    }
    assert.equal(sim.blocked(midX, midZ, 1.1), true, 'opening cuts the route');
    const partial = sim.worldDamage.building(id);
    assert.equal(partial.quake,'crown-shed');
    assert.equal(partial.state,3);
    assert.equal(partial.cutY,97);
    assert.equal(released.ghost,true);
    assert.equal(released.cut,97);
    assert.equal(released.top,105);
    assert.ok(Math.abs(top()-97)<1e-6);
    const atlas = damageUniforms(ctx).uDamageAtlas.value.image.data;
    const page = atlas[0] + 256*atlas[1] + 65536*atlas[2];
    const i = (page*256+entity.fid)*4;
    assert.equal((atlas[i] + 256*atlas[i+1])/64-128,97);
    assert.equal(atlas[i+2],3);

    // Advancing/evicting render ownership must not restore the physics prism.
    ctx.scene.remove(tile);
    sim.advanceFrame(1/60);
    assert.equal(pick().d,63);
    ctx.scene.add(tile);
    assert.equal(pick().d,63);

    // A later failure can still consume the standing section.
    const t = sim.time + .05;
    sim.structures.seismic(entity, { state:4,cutY:entity.y0,mode:'pancake',lean:null,
      arch:partial.arch,profile:{ pitch:partial.pitch,material:partial.material,facing:partial.facing,floors:partial.floors },dx:1,dz:0,time:t,crack:t-.01,demand:2,tag:'fixture-support-loss',
      seed:92,intensity:8 });
    for (let i=0;i<16;i++) sim.advanceFrame(1/60);
    assert.equal(sim.worldDamage.building(id).state,4);
    assert.equal(top(),undefined);
    assert.equal(pick(),undefined);
    sim.reset();
    assert.equal(sim.worldDamage.building(id),undefined);
    assert.equal(top(),105);
    assert.equal(pick().d,55);
  } finally {
    sim.dispose();
    g.dispose();
    mat.dispose();
  }
});

test('one fictional block removes deck support and ground rail, drops the car, and resets the routes', () => {
  const FT = [];
  const ctx = { FT, SX0:-2000, SX1:2000, SZ0:-2000, SZ1:2000, state:{}, getGroundY:()=>0,
    VEH:[], TRAINS:[], WORLD_ANCHORS:{parkedVehicles:[]},
    trafficHazards:{forecourt:[], parkedGrid:()=>new Map(), release:()=>{}} };
  initMath(ctx);
  ctx.analyticalPicker = createAnalyticalPicker(ctx);
  const pl = new ctx.PL([[-200,0],[200,0]]);
  const road = { i:7, r:{id:'fixture-viaduct',y:1,w:4}, pl, lanes:[pl], veh:[ctx.VEH], yat:()=>9,
    out:[], midX:0, midZ:0, get _vehCnt(){ return ctx.VEH.length; } };
  ctx.EDGE_TILES = [{ cx:0,cz:0,radius:300,edges:[road] }];
  ctx.RAILPL = [0,16].map((y,i) => ({
    r:{id:'track-'+i}, pl, y, damageSlot:i*100+1, damageKey:'test-track-'+i,
  }));
  const sim = createSimulation(ctx);
  sim.install('terrain', { waterAt:()=>false, heightAt:()=>0,
    blocked:(x,z,pad=0)=>sim.ledger.craters.some(e=>Math.hypot(x-e.x,z-e.z)<e.crater+pad),
    impact:e=>{ if(!e.secondary) sim.ledger.craters.push(e); } });
  sim.install('debris', { spawn:()=>true });
  sim.install('mobility', createMobility(ctx,sim));
  ctx.disaster = sim;
  const car = { e:road, uid:3, type:'car', s:200, lane:0, v:10 };
  ctx.VEH.push(car);
  const train = y => ({ h:162, dir:1, v:6, c:{pl,yAt:()=>y} });
  const railGap = y => sim.mobility.railGap(train(y),8);
  const deckLost = () => sim.mobility.supportLost(road,200,0,9,0);
  try {
    assert.equal(railGap(0),Infinity);
    assert.equal(railGap(16),Infinity);
    assert.equal(deckLost(),false);
    assert.equal(sim.launch('kecil', {x:0,y:0,z:0},81),true);
    let seenAboveGround = false;
    for (let i=0;i<480;i++) {
      sim.advanceFrame(1/60);
      if (car._wreck && car._wreck.base + car._wreck.lift > 7) seenAboveGround = true;
    }
    assert.equal(sim.worldDamage.hasSurfaceLoss('roadDeck','fixture-viaduct'),true);
    assert.equal(deckLost(),true);
    assert.ok(Number.isFinite(sim.mobility.roadGap({e:road,s:170,v:12,lane:0},3,()=>undefined)));
    assert.equal(seenAboveGround,true);
    assert.ok(car._wreck.base + car._wreck.lift < 1);
    const gap = railGap(0);
    assert.ok(Number.isFinite(gap));
    assert.equal(railGap(16),Infinity,'track above the excavation never loses ground support');
    sim.advanceFrame(45);
    assert.equal(railGap(0),gap,'route doesn’t silently reopen after the pulse expires');
    assert.equal(sim.worldDamage.hasSurfaceLoss('rail','test-track-0'),true);
    sim.reset();
    assert.equal(car._wreck,null);
    assert.equal(railGap(0),Infinity);
    assert.equal(deckLost(),false);
    assert.equal(sim.worldDamage.hasSurfaceLoss('roadDeck','fixture-viaduct'),false);
    assert.equal(sim.worldDamage.hasSurfaceLoss('rail','test-track-0'),false);
  } finally {
    sim.dispose();
  }
});
