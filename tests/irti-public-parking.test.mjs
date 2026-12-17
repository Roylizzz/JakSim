import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {IRTI_PARKING,irtiLayout,irtiAccess,irtiFence} from '../src/world/landmarks/irti-site-plan.js';
import {pointInPoly,distToPolyline} from '../src/world/landmarks/monas-park-plan.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';

for(const atlas of ['', '-canonical']) test('IRTI public road, both driveways, fence, parking and walk '+(atlas||'expanded'),t=>{
  const r=JSON.parse(gunzipSync(fs.readFileSync(new URL('../public/compiled/world'+atlas+'.json.gz',import.meta.url))));
  const q=r[0].q, pts=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const parcel=pts(r.find(r=>r.id===IRTI_PARKING).r[0]), ways=r.filter(r=>r.k==='r');
  const access=irtiAccess(ways,pts);
  assert.equal(access.length,2); assert.deepEqual(access[0].p.at(-1),access[1].p[0]);
  const obstacles=r.filter(e=>e.k==='b'&&e.r[0][0]*q>=-225&&e.r[0][0]*q<=-105&&e.r[0][1]*q>=-520&&e.r[0][1]*q<=-355)
    .map(e=>{const p=pts(e.r[0]);return [...p,p[0]];});
  const rd=createRoadCorridorIndex(ways.map(r=>({...r,pts:pts(r.p)})));
  const site=irtiLayout(parcel,rd,obstacles);
  assert.ok(site.bays.length>30 && site.bays.filter(b=>b.bus).length>=2);
  assert.ok(site.trees.length>=8 && site.lamps.length>=2);
  const objects=[...site.bays,...site.trees.map(t=>({...t,w:.7,d:.7})),...site.lamps.map(t=>({...t,w:.32,d:.32}))];
  for(const [i,{x,z,w,d}] of objects.entries()) {
    for(let dx=-w;dx<=w+.001;dx+=w) for(let dz=-d;dz<=d+.001;dz+=d) {
      assert.ok(pointInPoly(x+dx,z+dz,parcel));
      assert.ok(!obstacles.some(p=>pointInPoly(x+dx,z+dz,p)));
      assert.ok(rd.minGroundEdgeClearance(x+dx,z+dz,{driveOnly:false})>.44);
    }
    for(const o of objects.slice(0,i)) assert.ok(Math.abs(o.x-x)>=w+o.w || Math.abs(o.z-z)>=d+o.d);
  }
  const barriers=r.find(r=>r.k==='bar').d.filter(b=>b.k==='fence').map(b=>pts(b.p));
  let changes=0, before=Infinity, after=Infinity;
  for(const p of barriers) {
    const fixed=irtiFence(p,access);
    if(fixed===p) continue;
    changes++;assert.ok(fixed.length>=2);
    const check=(a,b)=>Math.min(...access.map(c=>distToPolyline(a,b,c.p)-c.hw));
    for(const [x,z] of p) before=Math.min(before,check(x,z));
    for(let i=1;i<fixed.length;i++){
      const [ax,az]=fixed[i-1],[bx,bz]=fixed[i],n=Math.ceil(Math.hypot(bx-ax,bz-az)/.1);
      for(let k=0;k<=n;k++)after=Math.min(after,check(ax+(bx-ax)*k/n,az+(bz-az)*k/n));
    }
  }
  assert.equal(changes,2);assert.ok(before< -1);assert.ok(after>=.599);
  assert.ok(ways.some(r=>r.id==='w1160410880'&&r.c==='footway'));
  t.diagnostic(JSON.stringify({bays:site.bays.length,coach:site.bays.filter(b=>b.bus).length,trees:site.trees.length,lights:site.lamps.length,before,after}));
});

test('parking and real paths have a single owner, no competing gate, planted lane or fabricated shortcut',()=>{
  const read=p=>fs.readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
  const build=read('world/landmarks/monas-merdeka-corridors.js');
  for(const [file,names] of [['world/ground.js',['IRTI_PARKING']],['world/streetscape/street-furniture.js',['IRTI_PARKING']],
    ['world/vegetation/trees-wind-bakes.js',['irtiAccess','irtiFence']], ['world/landmarks/monas-merdeka-corridors.js',['IRTI_PARKING','irtiLayout']]]) {
    const imp=read(file).match(/import \{([^}]+)\} from '[^']*irti-site-plan\.js';/);
    assert.ok(imp,file+' must import its actual site geometry helpers');
    for(const name of names)assert.ok(imp[1].split(',').map(s=>s.trim()).includes(name),name);
  }
  assert.match(build,/irtiLayout\(plot/); assert.doesNotMatch(build,/translate\(-162\.0, 3\.65, -372\.5\)|translate\(-162\.0, -0\.02, -438\.0\)/);
  assert.match(read('world/streetscape/street-furniture.js'),/lot\.id===IRTI_PARKING/);
  assert.match(read('world/ground.js'),/r\.id===IRTI_PARKING/);
  assert.doesNotMatch(read('sim/trains-peds-life.js'),/\[-216, -440\], \[-48, -425\]/);
});
