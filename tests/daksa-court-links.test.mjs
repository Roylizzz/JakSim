import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {buildSenopatiSouth} from '../src/world/landmarks/senopati-south.js';
import {buildBalitungPark} from '../src/world/landmarks/balitung-park.js';
import {SCBD_OUTER_DISTRICT_CURATION as outer} from '../src/world/landmarks/scbd-outer-district-plan.js';
import {pointInRing,distToRingBoundary} from '../src/world/arch/tectonic-kernel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {isBalitungCourtGapfill} from '../src/world/landmarks/balitung-park-plan.js';

test('Daksa court equipment cannot reappear when West streams in after South',()=>{
  const file=readFileSync(new URL('../src/world/landmarks/taman-anggrek-trisakti.js',import.meta.url),'utf8');
  const excluded=file.match(/const SKIP_AUTO_PITCH_IDS = new Set\(\[([\s\S]*?)\]\)/)?.[1] ?? '';
  for(const id of ['w538876317','w711024343']) assert.ok(excluded.includes("'"+id+"'"));
  assert.ok(file.includes('SKIP_AUTO_PITCH_IDS.has(r.id)'));
});

for (const atlas of ['world','world-canonical']) test('Daksa returns: supported, connected and off the service spur '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=p=>Array.from({length:p.length/2},(_,i)=>[q*p[2*i],q*p[2*i+1]]);
  const near=p=>p.some(([x,z])=>x>-2400&&x<-2170&&z>5125&&z<5395);
  const park='w498495093', back='w498495094', side='w498495092', daksa='w538876319';
  const targets=new Set([park,back,side,daksa]);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const road=createRoadCorridorIndex(roads);
  const bld=new Map(data.filter(r=>r.k==='b'&&!isBalitungCourtGapfill(r)&&near(xy(r.r[0])))
    .map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const seen=new Set(),surfaces=[],bed=[];
  let edge=Infinity;
  ctx.addDet=(id,emit)=>{
    if(!targets.has(id)) return;
    assert.ok(!seen.has(id));
    seen.add(id);
    emit({fid:id,ring:bld.get(id)});
  };
  const gap=(x,z)=>road.minGroundEdgeClearance(x,z,{maxDist:8});
  const palette=Object.fromEntries('glass wood soil cream concrete sand stone dark steel teak bronze paver slate water clay'.split(' ').map(k=>[k,k]));
  ctx.LMK={put(mat,g,id){
    const pos=g.attributes.position;
    for(let i=0;i<(g.index?.count??pos.count);i+=3) {
      const at=k=>g.index?g.index.getX(k):k;
      const ix=[at(i),at(i+1),at(i+2)], tri=ix.map(j=>[pos.getX(j),pos.getZ(j)]);
      const lo=Math.min(...ix.map(j=>pos.getY(j))),hi=Math.max(...ix.map(j=>pos.getY(j)));
      if(lo>.3&&hi<.62&&hi-lo<.002) surfaces.push({id,tri,y:hi});
      if(lo<.7){
        // Vertex-only tests missed the long path across the road end.
        for(let k=0;k<3;k++) {
          const [x,z]=tri[k],[a,b]=tri[(k+1)%3];
          const n=Math.max(1,Math.ceil(Math.hypot(a-x,b-z)/.18));
          for(let j=0;j<n;j++) edge=Math.min(edge,gap(x+(a-x)*j/n,z+(b-z)*j/n));
        }
      }
    }
    g.dispose();
  }};
  ctx.streetStreamer={enqueueShrubs:(key,rows)=>bed.push(...rows)};
  buildSenopatiSouth(ctx,[[back,outer[back].h]],palette);
  buildBalitungPark(ctx,ctx.LMK,ctx.LK,ctx.addDet,palette,{id:park});
  assert.deepEqual(seen,targets);
  assert.ok(edge>.72,'road clearance '+edge);
  const supported=(x,z,y,id)=>surfaces.some(s=>(!id||s.id===id) && Math.abs(y-s.y)<.005 && pointInRing(x,z,s.tri));
  const end=ctx.LK.frame(-2281.875,5264.5,.31);
  assert.ok(gap(...end.P(24.92,21.52))<-1.4,'control: previous service spur collision');
  for(let v=-14;v<26;v+=.18) {
    assert.ok(supported(...end.P(28.55,v),.48,park),'no court connection at '+v);
    assert.ok(!supported(...end.P(24.92,v),.48,park) || gap(...end.P(24.92,v))>.72);
  }
  for(const [way,sideSign,s,hw,lip,y,id] of [
    ['w1047091107',1,72.2,2.17,.9,.46,back],
    ['w1047091107',1,121.8,1.60,.9,.38,side],
    ['w1047091107',1,125.12,1.41,.9,.46,side],
    ['w27989892',-1,111.09,2.17,1.61,.46,daksa],
  ]){
    const {pl,r}=roads.find(a=>a.r.id===way);
    for(let u=-hw+.05;u<hw;u+=.10){
      const [x,z,dx,dz]=pl.at(s+u),d=(r.w/2+lip+.01)*sideSign;
      assert.ok(supported(x+d*dz,z-d*dx,y,id),'unsupported lip '+[way,s,u]);
    }
  }
  const cars=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.deepEqual(cars.map(c=>c.kind).sort(),['car','car','moto','moto']);
  for (const car of cars) {
    const f=ctx.LK.frame(car.x,car.z,-car.yaw);
    const [w,d]=car.kind==='moto'?[1.1,.45]:[2.4,.99];
    for(const [x,z] of ctx.LK.rect(f,-w,w,-d,d)) {
      assert.ok(supported(x,z,car.y),'vehicle off pad '+[car.kind,x,z]);
      assert.ok(gap(x,z)>.98);
    }
  }
  for(const [x,z] of ctx.state.EXTRA_TREES){
    assert.ok(gap(x,z)>1.85);
    for(const [id,r] of bld)
      assert.ok(!pointInRing(x,z,r)&&distToRingBoundary(x,z,r)>=1.3,'tree close to '+id+' '+[x,z]);
    assert.ok(!surfaces.some(s=>pointInRing(x,z,s.tri)),'tree on paving '+[x,z]);
    assert.ok(!ctx.CUSTOM_NO_TREE_RECTS.some(([a,b,c,d])=>a<=x&&x<=b&&c<=z&&z<=d));
    assert.ok(!bed.some(([a,,b])=>Math.hypot(x-a,z-b)<.59),'tree in raised planter '+[x,z]);
  }
  assert.ok(ctx.state.EXTRA_TREES.length>=34 && bed.length>200);
  t.diagnostic('edge samples '+edge.toFixed(3)+'m, '+cars.length+' native vehicles, '+ctx.state.EXTRA_TREES.length+' trees and '+bed.length+' shrubs');
});