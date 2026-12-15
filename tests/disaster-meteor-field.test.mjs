import test from 'node:test';
import assert from 'node:assert/strict';
import { OrthographicCamera, Scene, Vector4 } from 'three';
import { createResourceRegistry } from '../src/core/resource-registry.js';
import { createMeteorField, METEOR_FIELDS } from '../src/disaster/meteor-field.js';
import { createDustSheet, advanceDustSheet } from '../src/disaster/meteor-dust.js';
import { createEffects } from '../src/disaster/effects.js';
import { createSimulation } from '../src/disaster/simulation.js';
import { PROFILES, STEP } from '../src/disaster/meteor.js';

function uniforms() {
  const vectors=()=>({value:Array.from({length:METEOR_FIELDS},()=>new Vector4())});
  const u={ tMeteorField:{value:null},uMeteorFieldCount:{value:0},uMeteorFieldBox:vectors(),
    uMeteorFieldInfo:vectors(),uMeteorFieldFrame:vectors(),uMeteorFieldDrift:vectors(),
    uMeteorFieldDir:vectors() };
  return u;
}
function run(t, lite) {
  const u=uniforms();
  const ctx={GRADE:{uniforms:u},CFG:{mobileLite:lite},getGroundY:(x,z)=> .02*x + .01*z};
  const sim={time:0,terrain:{}}, scope=createResourceRegistry().createScope('meteor:test');
  t.after(()=>scope.dispose());
  return {u,sim,fx:createMeteorField(ctx,sim,scope),ctx};
}
const event=(x=0)=>({x,z:0,time:0,size:'besar',strength:1,reach:260,crater:49,seed:7});

test('meteor carriers make a connected grid and advect into a different cell without changing slots',t=>{
  for (const lite of [false,true]) {
    const {u,sim,fx}=run(t,lite), e=event(), sheet=createDustSheet(e);
    fx.start(e,sheet);
    assert.ok(sheet.visual);
    const texture=u.tMeteorField.value;
    const n=texture.image.width;
    assert.equal(n,lite?41:65);
    const data=texture.image.data;
    const clouds=Array.from({length:5},(_,i)=>({sheet,sweep:e,radius:15,x:-36+i*18,z:0,y:2,age:1,
      intensity:1,birthX:0,birthZ:0,cx:-36+i*18,cz:0,wx:4,wz:0,event:e}));
    const sample=(x,z,c=0)=>{
      const b=u.uMeteorFieldBox.value[0].w, stride=2*b/(n-1);
      const k=Math.round((z+b)/stride)*n+Math.round((x+b)/stride);
      const row=u.uMeteorFieldFrame.value[0].y;
      return data[(row*n*n+k)*4+c];
    };
    sim.time=1;advanceDustSheet(sheet,sim.time);fx.step(clouds);fx.render();
    for (let x=-36;x<=36;x+=3) assert.ok(sample(x,0)>80,'no channels between carriers');
    assert.equal(sample(105,0),0,'no density ahead of the carriers');
    const before=u.uMeteorFieldFrame.value[0].y;
    const h0=sample(0,0,2);
    for (const p of clouds) {p.x+=96;p.y=33;p.age=7;}
    sim.time+=lite ? 1/20 : 1/30;advanceDustSheet(sheet,sim.time);fx.step(clouds);fx.render();
    assert.notEqual(u.uMeteorFieldFrame.value[0].y,before);
    assert.equal(u.uMeteorFieldFrame.value[0].x,before,'previous frame is retained for texture interpolation');
    assert.ok(sample(96,0,2)>h0);
    assert.ok(sample(-43,0)>0, 'carriers leave some mixed dust behind');
    assert.ok(u.uMeteorFieldDrift.value[0].x>0);
    assert.equal(u.tMeteorField.value,texture);
    sim.time=sheet.life*1.17;fx.step([]);fx.render();
    assert.ok(!sheet.visual);
    assert.equal(u.uMeteorFieldCount.value,0);
  }
});

const clamp = x=>Math.max(0,Math.min(1,x));
const smooth = (a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};

// Approximate a moderate turbulent profile from the actual packed texture.
// Check across height as well as XZ; a sprite count cannot detect a hollow eye.
function sampleVolume(u,x,y,z) {
  const {image:{data,width:n}} = u.tMeteorField.value;
  const b=u.uMeteorFieldBox.value[0], f=u.uMeteorFieldFrame.value[0], info=u.uMeteorFieldInfo.value[0];
  const j=Math.round((z-b.z+b.w)/(2*b.w)*(n-1)), i=Math.round((x-b.x+b.w)/(2*b.w)*(n-1));
  if (i<0||j<0||i>=n||j>=n) return 0;
  const k=(f.y*n*n+j*n+i)*4, h=y-b.y-(2*data[k+3]/255-1)*info.y;
  const r=Math.max(3,.20*info.w)*1.4, loft=Math.max(8,.36*info.w+Math.min(info.z,18)*.46);
  const low = (data[k]/255)**2*(1-smooth(r*.28,r*1.18,h))*.77;
  const mid = (data[k+1]/255)**2*smooth(.15,r*.50,h)*(1-smooth(loft*.66,loft*1.8,h))*.62;
  const high = (data[k+2]/255)**2*smooth(r*.52,loft*.75,h)*(1-smooth(loft*1.15,loft*2.52,h))*.54;
  return (low+mid+high)*smooth(-2.2,.6,h);
}

test('all meteor sizes leave connected dust in the centre and aloft, then thin, on both field budgets',t=>{
  for (const lite of [false,true]) for (const [size,profile] of Object.entries(PROFILES)) {
    const u=uniforms(), ctx={scene:new Scene(), state:{cam:new OrthographicCamera()}, resources:createResourceRegistry(),
      CFG:{mobileLite:lite},GRADE:{uniforms:u}, getGroundY:()=>0, SX0:-1e4, SZ0:-1e4, SX1:1e4, SZ1:1e4,
      analyticalPicker:{setSupportedHeight(){},buildingsInBox(){}}, windAt(_x,_z,_t,out){out[0]=1;out[1]=0;return out;}};
    const sim=createSimulation(ctx);
    sim.install('terrain',{waterAt:()=>false});
    sim.install('debris',{});
    const fx=createEffects(ctx,sim);
    sim.install('effects',fx);
    t.after(()=>sim.dispose());
    const e={...profile, ...event(),reach:profile.reach,crater:profile.crater,size,y:0,seed:63};
    const until=age=>{while (sim.time<age-1e-6){sim.time+=STEP;fx.step(STEP);}fx.render();};
    const near=(y)=>sampleVolume(u,0,y,0);
    const pass=msg=>size+(lite?' lite: ':': ')+msg;
    fx.impact(e);
    until(.55);
    assert.ok(sampleVolume(u,e.reach*.75,4,0)<.001,pass('cannot source dust ahead of the flow'));
    until(3);
    const h=Math.max(8,profile.crater*.27);
    const body=near(h), nearGround=near(3), rays=[];
    assert.ok(body>.035 && nearGround>.04,pass('inner volume is connected without an opaque near-ground slab'));
    until(5);
    for (const radius of [.055,.12,.25,.40]) for (let j=0;j<24;j++){
      const a=j*Math.PI/12;
      rays.push(sampleVolume(u,radius*e.reach*Math.cos(a),h,radius*e.reach*Math.sin(a))>.026);
    }
    assert.ok(rays.filter(Boolean).length>=91,pass('connected azimuth coverage at mid-height'));
    // Inspect after each size's radial front has travelled to runout.
    until(e.reach>300 ? 21 : 13);
    assert.ok(sampleVolume(u,19,h,0)>.025,pass('interior remains suspended as wind carries it'));
    const totals = [0,0];
    for (let j=0;j<=10;j++) for (let i=1;i<=10;i++) {
      const z=(j-5)*.088*e.reach,x=i*.041*e.reach;
      totals[0]+=sampleVolume(u,-x,h,z);
      totals[1]+=sampleVolume(u,x,h,z);
    }
    assert.ok(totals[1]>totals[0]*1.18,pass('upwind ground clears as airborne mass moves downwind, not just global alpha'));
    const sheet=sim.ledger.smoke.find(p=>p.sheet)?.sheet;
    assert.ok(sheet);
    until(sheet.life+.3);
    assert.ok(!sim.ledger.smoke.some(p=>p.sheet),pass('no extra carrier particles'));
    assert.ok(u.uMeteorFieldCount.value && sampleVolume(u,60,h,0)>.001,pass('advected dust remains briefly after the carriers clear'));
    until(sheet.life*1.18);
    assert.equal(u.uMeteorFieldCount.value,0,pass('tail fades, then recycles'));
  }
});

test('reversing world wind reverses transported mass, not a screen-space fade',t=>{
  const observations=[];
  for (const direction of [1,-1]) {
    const {u,sim,fx} = run(t,false), e=event(), sheet=createDustSheet(e);
    fx.start(e,sheet);
    const sample={sheet,event:e,sweep:e,radius:23,x:0,y:2,z:0,age:0,intensity:1,wx:direction*5,wz:0};
    const packets=[sample];
    for (let j=1;j<=900;j++) {
      sim.time=j/60;
      sample.age=sim.time;
      // A carrier's course is the only source. After the brief feed, only
      // the transported density and its vertical exchange remain.
      advanceDustSheet(sheet,sim.time);
      fx.step(j<100 ? packets : []);
    }
    fx.render();
    const {data,width:n}=u.tMeteorField.value.image, row=u.uMeteorFieldFrame.value[0].y;
    let weighted=0,total=0,up=0,down=0;
    for (let k=0;k<n*n;k++) {
      const idx=(row*n*n+k)*4;
      const x=(k%n)/(n-1)*2*u.uMeteorFieldBox.value[0].w-u.uMeteorFieldBox.value[0].w;
      const value=(data[idx+1]**2+data[idx+2]**2)/65025;
      weighted+=value*x;total+=value;up+=x*direction<0?value:0;down+=x*direction>=0?value:0;
    }
    assert.ok(total>.3 && down>up*3);
    observations.push(weighted/total);
  }
  assert.ok(observations[0]>35 && observations[1]<-35);
  assert.ok(Math.abs(observations[0]+observations[1])<.1);
});

test('oblique entry momentum biases dust downrange and urban heightfield deflects ground flow', t => {
  const measure = (vx, wf) => {
    const u = uniforms();
    const ctx = { GRADE: { uniforms: u }, CFG: { mobileLite: false }, getGroundY: () => 0,
      ...(wf ? { WF: wf, SX0: -500, SZ0: -500, SW: 1000, SD: 1000 } : {}) };
    const sim = { time: 0, terrain: {} }, scope = createResourceRegistry().createScope('meteor:dir');
    t.after(() => scope.dispose());
    const fx = createMeteorField(ctx, sim, scope);
    const e = { ...event(), vx, vy: -120, vz: 0 }, sheet = createDustSheet(e);
    fx.start(e, sheet);
    const carriers = [{ sheet, event: e, sweep: e, radius: 22, x: 0, y: 2, z: 0, age: 0, intensity: 1, wx: 0, wz: 0 }];
    for (let j = 1; j <= 180; j++) {
      sim.time = j / 60; carriers[0].age = sim.time;
      advanceDustSheet(sheet, sim.time);
      fx.step(j < 45 ? carriers : []);
    }
    fx.render();
    const { data, width: n } = u.tMeteorField.value.image, row = u.uMeteorFieldFrame.value[0].y;
    let posX = 0, negX = 0;
    for (let k = 0; k < n * n; k++) {
      const idx = (row * n * n + k) * 4, v = data[idx] / 255 + data[idx + 1] / 255;
      const x = (k % n) / (n - 1) * 2 * u.uMeteorFieldBox.value[0].w - u.uMeteorFieldBox.value[0].w;
      if (x > 10) posX += v; else if (x < -10) negX += v;
    }
    return { posX, negX };
  };
  const east = measure(220, null);
  assert.ok(east.posX > east.negX * 1.35, `oblique butterfly downrange (+X) dominates uprange: ${JSON.stringify(east)}`);
  // Verify uMeteorFieldDir publishes per-slot normalized entry heading, skew, and deterministic ray phase.
  {
    const { u, sim, fx } = run(t, false);
    const e = { ...event(), vx: 220, vy: -120, vz: 0, seed: 77 };
    fx.start(e, createDustSheet(e));
    sim.time = .1; fx.step([]); fx.render();
    const d0 = u.uMeteorFieldDir.value[0];
    assert.ok(Math.abs(d0.x - 1) < 1e-4 && Math.abs(d0.y) < 1e-4 && d0.z > 0.8 && d0.w > 0,
      `uMeteorFieldDir populated cleanly: ${d0.toArray().join(',')}`);
  }
  // Place a 120 m skyscraper block on the +X side to verify urban canyon blocking.
  const H = new Float32Array(64 * 64);
  for (let gz = 24; gz <= 40; gz++) for (let gx = 33; gx <= 46; gx++) H[gz * 64 + gx] = 120;
  const blocked = measure(220, { H, gw: 64, gh: 64 });
  assert.ok(blocked.posX < east.posX * 0.96, `tower heightfield slows/deflects ground dust: ${blocked.posX} vs ${east.posX}`);
});

test('meteor texture is bounded; water, nuclear and secondary events cannot enable it',t=>{
  const {u,sim,fx}=run(t,true);
  const e=event();
  for (const flag of ['water','nuclear','secondary','quake']) fx.start({...e,[flag]:true},createDustSheet(e));
  fx.render();
  assert.equal(u.uMeteorFieldCount.value,0);
  assert.equal(u.tMeteorField.value,null);
  const sheets=Array.from({length:6},(_,i)=>{
    const e=event(200*i), s=createDustSheet(e);fx.start(e,s);return s;
  });
  sim.time=.05;fx.step([]);fx.render();
  assert.equal(u.uMeteorFieldCount.value,2);
  assert.deepEqual(sheets.map(s=>!!s.visual),[false,false,false,false,true,true]);
  fx.reset();assert.equal(u.uMeteorFieldCount.value,0);
  assert.ok(sheets.every(s=>!s.visual));
});