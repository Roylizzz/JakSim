import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { initCidengFrontages } from '../src/world/landmarks/cideng-frontages.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';

const wanted = new Map([['w497132082',31.28],['w156898979',16.03],['w492499533',13.37],['w492499532',12.58]]);
const curation = readFileSync(new URL('../src/world/buildings/osm-buildings.js',import.meta.url),'utf8');
for(const variant of ['','-canonical']) test('Cideng Timur / Sangihe: setbacks, occupancies and signs '+variant,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+variant+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const points=r=>Array.from({length:r.length/2},(_,i)=>[r[i*2]*q,r[i*2+1]*q]);
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const near=([x,z])=>x>-2015&&x<-1750&&z>-1707&&z<-1360;
  const neighbors=data.filter(r=>r.k==='b'&&points(r.r[0]).some(near)).map(r=>[r.id,points(r.r[0])]);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&points(r.p).some(near))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),false))}));
  const streets=createRoadCorridorIndex(roads);
  const mat=Object.fromEntries('white grey pale gold mint glass aqua dark wood tile green red stone'.split(' ').map(s=>[s,s]));
  const IDs = new Set();
  let active,triangles=0,mg=Infinity,at=[],top=0,low=0,bad=[],marks=0;
  const measure=(x,z)=>{
    const d=streets.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:12});
    if(d<mg) {mg=d;at=[x,z,d]}
  };
  ctx.LMK={put(m,g,fid){
    assert.equal(fid,321);
    assert.ok(m);
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    triangles+=(g.index?.count??p.count)/3;
    if (g.type==='ExtrudeGeometry') marks++;
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    top=Math.max(top,max.y);low=Math.min(low,min.y);
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      if(y<4.05) measure(x,z);
      const hit=neighbors.find(([id,ring])=>id!==active&&pointInRing(x,z,ring));
      if(hit&&bad.length<3) bad.push([hit[0],x,z,y]);
    }
    g.dispose();
  }};
  ctx.addDet=(id,fn)=>{
    assert.ok(!IDs.has(id));
    IDs.add(id);
    active=id;mg=Infinity;at=[];top=0;low=0;bad=[];marks=0;
    const ring=neighbors.find(([k])=>k===id)[1];
    const rows=curation.split('\n').filter(l=>l.includes(id+':'));
    assert.equal(rows.length,1);
    assert.match(rows[0],/own:true/);
    assert.ok(rows[0].includes('h:'+wanted.get(id)+','));
    fn({fid:321,ring});
    assert.ok(low<=-.06&&Math.abs(top-wanted.get(id))<.01,id+' height '+top);
    t.diagnostic([id,mg.toFixed(2)+'m',at.slice(0,2),marks+' glyphs',JSON.stringify(bad)].join(' '));
    assert.equal(bad.length,0,JSON.stringify(bad));
    assert.ok(mg>.12,id+' intrudes on mapped road '+at);
    if(id!=='w492499532')assert.ok(marks>=8);
  };
  initCidengFrontages(ctx,mat);
  assert.deepEqual([...IDs],[...wanted.keys()]);
  assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.length,2);
  const hotel=neighbors.find(([id])=>id==='w497132082')[1];
  mg=Infinity;
  for(const [x,z,,,,,y] of ctx.state.EXTRA_TREES){
    if(y>20) assert.ok(pointInRing(x,z,hotel),'unsupported roof planting');
    else measure(x,z);
  }
  for(const {x,z,yaw} of ctx.WORLD_ANCHORS.parkedVehicles) for(const i of [-1,0,1]) for(const j of [-1,0,1]){
    const px=x+2.22*i*Math.cos(yaw)+.99*j*Math.sin(yaw);
    const pz=z-2.22*i*Math.sin(yaw)+.99*j*Math.cos(yaw);
    assert.ok(!pointInRing(px,pz,hotel));
    measure(px,pz);
  }
  assert.ok(mg>.15,'planter or parking inside lane '+at);
  t.diagnostic(triangles+' incl. channel letters');
  assert.ok(triangles<18000);
});
