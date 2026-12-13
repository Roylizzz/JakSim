import test from 'node:test';
import assert from 'node:assert/strict';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
const configs=['shrub','shrubBloom','shrubGrass','shrubPucuk','shrubPalm'].map(key=>({key,minZ:2.05,cast:false,castZ:2.6}));
const q=(x,z,kind='shrub')=>[x,0.57,z,0.2,0.6,0.4,0.5,0.2,0.52,0.21,kind];

test('late West plants reuse native configs grouped by cell and botanical type',()=>{
  const cells=[{kind:'static'}];
  const intake=createLateShrubIntake({cells,cfgs:configs,cellSize:280});
  const rows=[q(-1201,-1249),q(-1204,-1250),q(-1001,-1248),q(-1202,-1247,'shrubPalm')];
  assert.equal(intake.enqueue('Petojo',rows),4);
  assert.equal(cells.length,4);
  const item=cells[1];
  assert.equal(item.cfg,configs[0]);
  assert.deepEqual([item.cx,item.cz,item.cnt,item.estBytes],[-1260,-1260,2,152]);
  assert.equal(item.qBuf.length,20);
  assert.equal(item.qBuf[0],-1201);
  assert.equal(item.mesh,null);
  assert.equal(intake.stats().curatedShrubsVisible,0);
  item.mesh={visible:true};
  assert.equal(intake.stats().curatedShrubsVisible,2);
});

test('row clearance, dedupe and geometry bounds survive repeated regional mounts',()=>{
  const cells=[];
  const intake=createLateShrubIntake({cells,cfgs:configs,cellSize:280,allow: row=>row[0] < -1190});
  const leaf=q(-1200,-1250,'shrubGrass');
  assert.equal(intake.enqueue('parcel',[leaf,q(-1189,-1250),q(-1202,-1250,'box'),q(NaN,-1250),[...q(-1204,-1250).slice(0,4),300,...q(-1204,-1250).slice(5)]]),1);
  assert.equal(intake.enqueue('parcel',[q(-1203,-1251)]),0);
  assert.equal(intake.enqueue('street',[q(-1200.01,-1250.01,'shrubPalm')]),0);
  assert.equal(intake.enqueue('oversized',Array.from({length:257},()=>leaf)),0);
  assert.equal(cells.length,1);
  intake.dispose();
  assert.equal(intake.stats().curatedShrubs,0);
  assert.equal(intake.enqueue('after-disposal',[q(-1203,-1251)]),0);
});

test('small garden owners 33 through 64 fit without admitting duplicates or a 65th',()=>{
  const cells=[];
  const intake=createLateShrubIntake({cells,cfgs:configs,cellSize:280});
  for (let i=1; i<=64; i++) {
    const owner='site-'+i;
    assert.equal(intake.enqueue(owner,[q(i,10)]),1,owner);
    assert.equal(intake.enqueue(owner,[q(i,11)]),0);
  }
  assert.equal(intake.enqueue('site-65',[q(65,10)]),0);
  assert.equal(intake.stats().curatedShrubs,64);
});

test('late shrub budget still caps total placements at 8192, without partial batches',()=>{
  const cells=[];
  const intake=createLateShrubIntake({cells,cfgs:configs,cellSize:280});
  const bank=(z,n)=>Array.from({length:n},(_,x)=>q(x,z));
  for (let i=0;i<31;i++) assert.equal(intake.enqueue('full-'+i,bank(i,256)),256);
  assert.equal(intake.enqueue('near',bank(31,255)),255);
  assert.equal(intake.enqueue('last',bank(32,2)),0);
  assert.equal(intake.enqueue('last',bank(32,1)),1);
  assert.equal(intake.enqueue('overflow',bank(33,1)),0);
  assert.equal(intake.stats().curatedShrubs,8192);
  assert.equal(cells.reduce((n,cell)=>n+cell.cnt,0),8192);
});
