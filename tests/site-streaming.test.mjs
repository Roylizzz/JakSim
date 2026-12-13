import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry, Group, MeshBasicMaterial, Scene } from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createCityBuildField } from '../src/core/city-build-field.js';
import { registerSitePack } from '../src/world/arch/site-context.js';
import { PlaceStreamer } from '../src/world/buildings/place-streamer.js';
import pack from '../src/world/landmarks/pacific-place.site.json' with { type:'json' };
import { createStreetStreamer } from '../src/world/streetscape/street-furniture.js';

test('navigation snap cannot expose a held region or a still decompressing building', () => {
  const f=createCityBuildField({x0:0,z0:0,w:800,d:800,size:8});
  f.markColdOffscreen([0,0,2,0]);
  f.holdRegionBox(110,10,190,90);
  f.beginFrame();
  f.noteVisibleMesh([2,0,2,0],true);
  f.step(.016,()=>true,true);
  assert.deepEqual([...f.data.slice(0,3)],[255,0,0]);
  f.releaseRegionBox(110,10,190,90);
  f.beginFrame();
  f.step(.016,()=>true,true);
  assert.deepEqual([...f.data.slice(0,3)],[255,255,255]);
});

test('cell coverage cannot multiply site owners, and a failed registration is atomic', () => {
  const ctx = {};
  for (const cell of pack.cells) registerSitePack(ctx,pack);
  assert.equal(ctx.siteBySource.size,7);
  assert.deepEqual(new Set(ctx.siteBySource.values()),new Set([pack]));
  assert.throws(() => registerSitePack(ctx,{...pack,site:'other',hosts:{new:'unused',mall:pack.hosts.mall}}),/conflict/);
  assert.ok(!ctx.siteBySource.has('unused'));
});

function workerFixture() {
  const jobs = [], kin = { epoch:1 };
  const ctx = { scene:new Scene(), resources:createResourceRegistry(), state:{}, ptrs:new Set(),
    CAM:{cur:{x:0,z:0},vel:{x:0,z:0}}, worldStreamer:{getKinematics:()=>kin} };
  const s = new PlaceStreamer(ctx,{pre:{},mats:{},maxCells:4,emitBuildingDetail(){}});
  s._packPool = { size:2, cancelWhere:()=>0, dispose(){}, submit(_,job){ jobs.push(job); } };
  const rows=[];
  for (let i=-2;i<=2;i++) for (let j=-2;j<=2;j++) rows.push({c:[i*210+105,j*210+105]});
  s.indexBuildings(rows.concat(rows));
  function step(budget=2.2) {
    ctx.state._frameStreamBudgetMs=budget;
    s.update(ctx.CAM.cur.x,ctx.CAM.cur.z,1,false,720);
    assert.ok(s.active.size<=4);
    assert.ok(s._workerInFlight.size+s._readyQueue.length<=4);
  }
  return { jobs, s, kin, ctx, step, complete:i=>jobs[i].onDone({ok:true,matResults:[]}) };
}

test('stationary worker path settles at capacity instead of endlessly packing rejected candidates', () => {
  const {jobs,s,step,complete}=workerFixture();
  let done=0;
  for(let i=0;i<100;i++){
    step();
    while(done<jobs.length) complete(done++);
  }
  assert.equal(jobs.length,4);
  assert.equal(s.active.size,4);
  assert.equal(s.stats().staleDroppedCount,0);
  assert.equal(s.stats().invalidatedCount,0);
});

test('a slow worker reserves the last free cell until publication', () => {
  const {s,jobs,step,complete}=workerFixture();
  for(let i=0;i<3;i++) { step(); complete(i); }
  for(let i=0;i<30;i++) step();
  assert.equal(s.active.size,3);
  assert.equal(jobs.length,4);
  complete(3);
  step();
  assert.equal(s.active.size,4);
});

test('drag continues producing; simultaneous replies survive a turn but not a changed footprint', () => {
  const {jobs,s,kin,ctx,step,complete}=workerFixture();
  ctx.ptrs.add(1);
  ctx.CAM.vel.x=70;
  for(let i=0;i<12;i++) step();
  assert.equal(jobs.length,4);
  complete(0); complete(1);
  kin.epoch++;
  step(0);
  assert.equal(s.active.size,0);
  assert.equal(s.stats().readyQueue,2);
  complete(2);
  const stale = jobs[3].tag.slice('place:'.length);
  const cell = s.cells.get(stale);
  s.indexBuildings([{c:[cell.cx,cell.cz]}]);
  step(); step(); step();
  assert.equal(s.active.size,3);
  assert.equal(s.active.has(stale),false);
  assert.equal(s.stats().staleDroppedCount,1);
  assert.equal(jobs.length,5);
  assert.equal(jobs[4].tag,jobs[3].tag);
  complete(3);
  assert.equal(s.stats().workerInFlight,1,'old completion cannot release the new reservation');
  assert.equal(s.stats().readyQueue,0);
  const scopeName = jobs[0].tag.replace('place:', 'placeCell:');
  assert.ok(ctx.resources.getScope(scopeName));
  s.disposeAll();
  complete(4);
  assert.equal(s.stats().readyQueue,0);
  assert.equal(ctx.scene.children.length,0);
  assert.equal(ctx.resources.getScope(scopeName),null);
});

test('street detail shares the budget and mounts nearest first, one batch per drag frame', () => {
  const scene=new Scene(), root=new Group();
  scene.add(root);
  const ctx={ptrs:new Set([1]),CAM:{cur:{zoom:4},vel:{x:65,z:0}},state:{_frameStreamBudgetMs:0}};
  const cfg={geo:new BoxGeometry(),mat:new MeshBasicMaterial(),layer:1,key:'shrub',minZ:1};
  const cells=[180,20].map(cx=>({cx,cz:0,kind:'shrub',cnt:1,estBytes:76,minZ:1,cfg,
    qBuf:new Float32Array([cx,0,0,0,1,1,1,1,1,1])}));
  const s=createStreetStreamer({ctx,scene,streetStreamRoot:root,lazyCells:cells,SHRUB_CFG:[cfg],CELL_S:280,maxResidentBytes:200});
  assert.equal(s.update(0,0,3,1),0);
  ctx.state._frameStreamBudgetMs=2;
  assert.equal(s.update(0,0,3,2),1);
  assert.equal(cells[1].mesh,root.children[0]);
  s.dispose();
  cfg.mat.dispose();
  assert.equal(scene.children.length,0);
});
