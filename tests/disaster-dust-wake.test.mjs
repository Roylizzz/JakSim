import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector4 } from 'three';
import { createDustWake, surgeRadius } from '../src/disaster/dust-wake.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { curlNoise } from '../src/disaster/effects.js';
import { createResourceRegistry } from '../src/core/resource-registry.js';

function setup(t, lite) {
  const slots = () => ({value:Array.from({length:4},()=>new Vector4())});
  const u = {tDustWake:{value:null},uDustCount:{value:0},uDustBox:slots(),uDustFlow:slots()};
  const ctx = {CFG:{mobileLite:lite}, GRADE:{uniforms:u}, state:{}, getGroundY:()=>0,
    analyticalPicker:{setSupportedHeight(){}}, SX0:-2000,SZ0:-2000,SX1:2000,SZ1:2000,
    roadIntel:{queryGroundRoad:(x,z)=>Math.abs(z)<5 ? {} : null}};
  const sim = createSimulation(ctx), scope = createResourceRegistry().createScope('dust');
  const wind = {wx:4,wz:0,rain:0};
  const wake = createDustWake(ctx,sim,scope,p=>Object.assign(p,wind),curlNoise);
  sim.install('terrain',{waterAt:()=>false});
  sim.install('debris',{});
  sim.install('wake',{...wake,impact:wake.start});
  t.after(()=>{sim.dispose();scope.dispose();assert.equal(u.tDustWake.value,null);});
  return {sim,u,wind};
}

for (const lite of [false,true]) test('continuous ground-to-plume wake '+(lite?'lite':'desktop'),t=>{
  const {sim,u,wind} = setup(t,lite);
  sim.launch(lite?'localized':'regional',{x:0,z:0,y:0},17);
  const e = sim.ledger.impacts[0];
  const {data,width:n} = u.tDustWake.value.image, mid = (n-1)/2;
  // Channels are sqrt-encoded: RGB = surge, lifted, high; A = ground.
  const density = (x,z,c=0) => data[4*((Math.round(mid+z))*n+Math.round(mid+x))+c];
  sim.advanceFrame(1.2);
  const cellsPerM = mid/u.uDustBox.value[0].w, stem = e.radius*2.2*cellsPerM;
  assert.ok(density(Math.round(e.crater*.8*cellsPerM),0)>75,'surge behind the passing front');
  assert.equal(density(Math.round(.8*mid),0),0,'no dust ahead of front');
  sim.advanceFrame(7);
  assert.equal(u.uDustCount.value,1);
  const ring = [], head = surgeRadius(e, sim.time-e.time)*cellsPerM;
  for (let x=-mid;x<=mid;x++) for(let z=-mid;z<=mid;z++) {
    const r = Math.hypot(x,z);
    if (r>stem*2.2 && r<Math.min(mid*.55, head*.8)) ring.push([density(x,z),density(x,z,1)]);
  }
  assert.ok(Math.max(...ring.map(c=>c[1]))>20,'turbulence lifts material into the middle layer');
  assert.ok(Math.min(...ring.map(c=>c[0]))>8,'no empty interior cells');
  assert.ok(Math.max(...ring.map(c=>c[0]))-Math.min(...ring.map(c=>c[0]))>40,'spatial variation');
  assert.ok(density(0,0)>20 && density(0,0,1)>8,'the inlet stays filled while material lifts');
  const before = u.uDustBox.value[0].x;
  wind.wx=-4;
  sim.advanceFrame(.1);
  assert.ok(Math.abs(u.uDustBox.value[0].x-before)<1,'the frame turns with the wind, not instantly');
  sim.advanceFrame(e.lifetime*.57);
  assert.ok(u.uDustBox.value[0].x<before,'the field drifts downwind');
  let bed = 0;
  for (let x=-mid;x<=mid;x++) bed = Math.max(bed, density(x,0));
  assert.ok(bed>15,'bed persists with the column');
  assert.ok(u.uDustFlow.value[0].w>0 && u.uDustFlow.value[0].w<1);
  sim.advanceFrame(e.lifetime*.44);
  assert.equal(u.uDustCount.value,0);
  sim.launch('localized',{x:0,z:0,y:0},18);
  sim.advanceFrame(1);
  sim.reset();
  assert.equal(u.uDustCount.value,0);
});
