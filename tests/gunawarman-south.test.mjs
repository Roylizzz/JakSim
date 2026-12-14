import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { GUNAWARMAN_SOUTH_CURATION as hosts } from '../src/world/landmarks/gunawarman-south-plan.js';
import { buildGunawarmanSouth } from '../src/world/landmarks/gunawarman-south.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';

const palette = Object.fromEntries('cream sand stone paver wood dark navy clay brick steel bronze slate glass soil gold'.split(' ').map(k=>[k,k]));
test('Southern venues are not inherited from conflicting adjacent map pins',()=>{
  assert.equal(Object.keys(hosts).length,29);
  assert.match(hosts.w528332267.n,/Casa Cuomo/);
  assert.equal(hosts.w528332267.st,3);
  assert.equal(hosts.w528332240.n,'Le Quartier');
  assert.equal(hosts.w528332228.n,'That’s Life Coffee');
  assert.doesNotMatch(hosts.w528332230.n,/life coffee/i);
  assert.doesNotMatch(hosts.w528332238.n,/Turkuaz/);
  assert.equal(hosts.w528332315,undefined);
  assert.match(hosts.w528332248.n,/Helen.*Captain Livehouse/);
  assert.match(hosts.w528351518.n,/Exquise/);
  assert.match(hosts.w528332319.n,/Saint Anna Bakery.*VITABON/);
});

for(const atlas of ['world','world-canonical']) test('Gunawarman south: 29 thresholds and their shared party walls in '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2350&&x<-2100&&z>5600&&z<6210);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  ctx.roadIntel=intel;
  const plans=new Map();
  ctx.onGunawarmanContext=plan=>{
    assert.ok(!plans.has(plan.id),plan.id);
    plans.set(plan.id,plan);
  };
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:6});
  const bld=new Map(data.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const called=new Set(), conflicts=new Set();
  const cfgs=['shrub','shrubPucuk'].map(key=>({key}));
  const intake=createLateShrubIntake({cells:[],cfgs,cellSize:280});
  let triangles=0,tightest=Infinity,parking=0,letters=0;
  const aprons=new Map();
  ctx.streetStreamer={enqueueShrubs(key,rows){
    assert.equal(intake.enqueue(key,rows),rows.length);
    for(const [x,y,z] of rows) {
      if(!(y>.4 && gap(x,z)>1.85)) conflicts.add('plant in road '+[x,z,gap(x,z)]);
      for(const [other,r] of bld) if(pointInRing(x,z,r)) conflicts.add('plant vs '+other+' '+x+' '+z);
    }
  }};
  ctx.LMK={};
  ctx.addDet=(id,emit)=>{
    assert.ok(!called.has(id) && bld.has(id) && hosts[id]?.own,id);
    called.add(id);
    const fid=4500+called.size, ring=bld.get(id), before=structuredClone(ring);
    let high=-Infinity,low=Infinity,clear=Infinity;
    const neighbours=[...bld].filter(([other,r])=>other!==id && r.some(([x,z])=>Math.hypot(x-ring[0][0],z-ring[0][1])<90));
    ctx.LMK.put=(mat,g,owner)=>{
      assert.equal(owner,fid);
      assert.ok(mat);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(mat==='gold')letters++;
      if(mat==='cream') {
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        if(Math.abs(max.y-.572)<.001 && Math.abs(Math.hypot(max.x-min.x,max.z-min.z)-4.96)<.12) parking+=.5;
      }
      if (g.type==='ExtrudeGeometry' && (mat==='stone'||mat==='paver')) {
        const poly=g.parameters.shapes.getPoints().map(p=>[p.x,-p.y]);
        if(poly.length===6)aprons.set(id,poly);
      }
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        high=Math.max(high,y);low=Math.min(low,y);
        clear=Math.min(clear,gap(x,z));
        for(const [other,r] of neighbours) if(pointInRing(x,z,r)) conflicts.add(id+' vs '+other+' '+mat);
      }
      g.dispose();
    };
    emit({fid,ring});
    assert.deepEqual(ring,before);
    if (Math.abs(low+.15)>.005 || Math.abs(high-hosts[id].h)>.025) conflicts.add(id+' y '+low+'..'+high+' expected '+hosts[id].h);
    if(clear<1.62) conflicts.add(id+' curb gap '+clear);
    tightest=Math.min(tightest,clear);
  };
  buildGunawarmanSouth(ctx,palette);
  assert.equal(called.size,29);
  assert.equal(aprons.size,29);
  for(const [id,poly] of aprons){
    for(let i=0;i<poly.length;i++){
      const [x0,z0]=poly[i], [x1,z1]=poly[(i+1)%poly.length];
      for(let j=0;j<=40;j++){
        const x=x0+(x1-x0)*j/40,z=z0+(z1-z0)*j/40;
        for(const [other,b] of bld) if(other!==id&&pointInRing(x,z,b)) conflicts.add(id+' apron inside '+other);
        for(const [other,a] of aprons) if(other!==id&&pointInRing(x,z,a)) conflicts.add(id+' apron overlaps '+other);
      }
    }
  }
  t.diagnostic(triangles+' triangles; narrowest sample '+tightest.toFixed(2)+' m; '+intake.stats().curatedShrubs+' plants; '+parking+' marked bays; '+letters+' lettering parts');
  const has=(id,kind)=>plans.get(id).items.some(i=>i.kind===kind);
  const [lon,lat,kx,kz]=data[0].o;
  const pin=(id,north,east)=>assert.ok(pointInRing((east-lon)*kx,(lat-north)*kz,bld.get(id)),id);
  for(const [id,plan] of plans){
    assert.ok(has(id,'threshold'),id+' needs a clear landing');
    assert.ok(plan.roadId,id+' needs a street');
  }
  t.diagnostic(plans.size+' frontages; '+[...plans.values()].reduce((n,p)=>n+p.items.length,0)+' context items');
  pin('w528351518',-6.2359988,106.8073754); // Exquise, not Kyuri
  pin('w528332317',-6.23751,106.80757); // Costa's rounded listing
  assert.equal(plans.size,21);
  assert.equal(plans.get('w528332248').roadId,'w745183844');
  assert.equal(plans.get('w528332319').items.find(i=>i.kind==='sign').label,'SAINT ANNA');
  for(const id of ['w528332319','w528332325','w528332228'])assert.ok(!has(id,'table'));
  for(const id of ['w528332251','w528332242'])assert.ok(has(id,'table'));
  for(const id of ['w528332238','w528332244','w528332323'])assert.ok(!plans.has(id));
  assert.deepEqual([...conflicts],[]);
  assert.ok(parking>=6);
  assert.ok(letters>=17);
  assert.ok(intake.stats().curatedShrubs>=45);
  assert.ok(triangles<40000);
});

