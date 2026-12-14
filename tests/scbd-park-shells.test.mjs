import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { SCBD_ENV_CURATION as hosts } from '../src/world/landmarks/scbd-district-env.js';
import { createScbdParkShells } from '../src/world/landmarks/scbd-park-shells.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

const read = path => JSON.parse(gunzipSync(readFileSync(new URL('../public/'+path+'.json.gz',import.meta.url))));
const pts = (r,q) => Array.from({ length:r.length/2 },(_,i)=>[r[i*2]*q,r[i*2+1]*q]);
const tenants = {
  w228375703:'n3722288372', w498977779:'n3742367709', w498977780:'n3740002425', w557560303:'n4242555864',
  w498977778:'n8229907384', w528667396:'n11565244217',
  w557560306:'n11565244218', w528667325:'n7315487507',
};
const other = ['w228375704','w1047093428','w528667328','w528667329',
  'w528667395','w557560305'];
test('SCBD Park: named tenants fall inside their own host, not a neighbouring shop',()=>{
  const data=read('data/jakpus-canonical'), poi=data.find(r=>r.k==='poi').d;
  for (const [bid,nid] of Object.entries(tenants)) {
    const p=poi.find(n=>n.id===nid);
    assert.ok(pointInRing(p.qx,p.qz,pts(data.find(r=>r.id===bid).r[0],1)),bid);
    assert.ok(hosts[bid].n.toLowerCase().includes(p.n.toLowerCase()),bid);
  }
});
for(const suffix of ['', '-canonical']) test('SCBD Park: 16 ground and facade clearances '+suffix,async()=>{
  const ctx={REC:{b:[]}, state:{}, WORLD_ANCHORS:{}, patch:m=>m, archSolidPBR:(_,k)=>k};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const data=read('compiled/world'+suffix), q=data[0].q;
  const near=points=>points.some(([x,z])=>x>-2050&&x<-1760&&z>4730&&z<5010);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(pts(r.p,q)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p,q),false))}));
  const corridor=createRoadCorridorIndex(roads);
  const buildings=new Map(data.filter(r=>r.k==='b'&&near(pts(r.r[0],q))).map(r=>[r.id,pts(r.r[0],q)]));
  const greenery=new Map();
  ctx.streetStreamer={enqueueShrubs:(key,rows)=>greenery.set(key,rows)};
  ctx.LMK={};
  const palette=Object.fromEntries('glass stone silver cream roof charcoal black timber tile redBrick letter light yellow water cool'.split(' ').map(s=>[s,s]));
  const emit=createScbdParkShells(ctx,palette);
  let triangles=0;
  for(const id of [...Object.keys(tenants),...other,'w492281468','w528667349']) {
    const ring=ctx.orient([buildings.get(id)])[0],others=[...buildings].filter(([other])=>other!==id);
    let high=-1,low=1e3,clear=Infinity,letters=0,court=0,sky=0,violations=new Set(),glyphs=0;
    const words=[];
    ctx.LMK.put=(m,g,fid)=>{
      assert.equal(fid,id);
      assert.ok(m);
      if (g.parameters?.options?.bevelSegments===1) {
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        words.push({m,x:(min.x+max.x)/2,z:(min.z+max.z)/2,y:min.y});
      }
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      if(m==='letter') letters++;
      if(g.parameters?.options?.bevelSize>0) glyphs++;
      if(m==='tile') sky++;
      if(m==='water') court++;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        high=Math.max(high,y);
        low=Math.min(low,y);
        const dist=corridor.minGroundEdgeClearance(x,z,{maxDist:5});
        clear=Math.min(clear,dist);
        for(const [other,r] of others) if(pointInRing(x,z,r)) violations.add(other);
        if (m==='letter' && id==='w492281468') assert.ok(x>-1824&&z<4851);
      }
      g.dispose();
    };
    emit(id,{fid:id,ring},hosts[id].h);
    assert.deepEqual([...violations],[],id+' encroaches: '+[...violations]);
    assert.ok(clear>.20,id+' road clearance '+clear);
    assert.ok(Math.abs(low+.15)<.011,id+' ground '+low);
    assert.ok(Math.abs(high-hosts[id].h)<.055,id+' top '+high);
    if (id==='w498977779') assert.ok(sky>=3 && glyphs>=4,'TEMU tiled gables / lettering');
    else if (id==='w492281468') assert.ok(court===3 && letters>=10,'arrival fountain and white crest');
    else if (id==='w228375704') {
      assert.ok(letters>=10 && words.filter(p=>p.m==='letter'&&p.x<-1957).length>=10,'Galeria / ChanChan on west edge');
      assert.equal(words.filter(p=>p.m==='black'&&p.x>-1901&&p.z>4798&&p.y<2).length,11,'Livingstone metal jamb letters on east');
    } else if (id==='w1047093428') {
      assert.equal(words.filter(p=>p.m==='yellow'&&p.x<-1958&&p.z<4831).length,6,'Flowey by NW landing');
    } else if (id==='w528667396') {
      assert.equal(words.filter(p=>p.x<-1961&&p.m==='redBrick').length,6,'Jon & Lou split red sign');
      assert.equal(words.filter(p=>p.m==='park7Mint').length,1);
    } else if (id==='w498977778') {
      assert.equal(words.filter(p=>p.m==='letter'&&p.x<-1960.50).length,8,'Fan Fries west counter');
    }
    else if (other.includes(id)) assert.equal(letters,0,'do not guess tenants for '+id);
    else assert.ok(letters>=5,id+' missing sign');

  }

  assert.equal(greenery.size,3);
  for (const [key,plants] of greenery) for(const [x,y,z,,,,,,,,kind] of plants) {
    assert.equal(kind,'shrubPucuk');
    assert.ok(y>.5 && corridor.minGroundEdgeClearance(x,z,{maxDist:5})>.6,key);
    for (const ring of buildings.values()) assert.ok(!pointInRing(x,z,ring),key);
  }
  assert.ok(triangles<19000);
});
