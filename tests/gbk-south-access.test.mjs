import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { gbkSouthBays, gbkSouthKerbCuts, gbkSouthNoStalls, isGbkSouthParkingStrip } from '../src/world/streetscape/gbk-south-access.js';

import { addGbkSouthWalks, softballWalkPlan } from '../src/world/landmarks/gbk-south-walks.js';

function frame(cx,cz,a) {
  const u=[Math.cos(a),Math.sin(a)],v=[-u[1],u[0]];
  return {cx,cz,a,u,v,P:(s,t)=>[cx+s*u[0]+t*v[0],cz+s*u[1]+t*v[1]]};
}
const near=(x,z,[[ax,az],[bx,bz]])=>{
  const dx=bx-ax,dz=bz-az,t=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(ax+t*dx-x,az+t*dz-z);
};
function inside(x,z,ring) {
  let hit=false;
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [a,b]=ring[i], [c,d]=ring[j];
    if ((b>z)!=(d>z) && x<(c-a)*(z-b)/(d-b)+a) hit=!hit;
  }
  return hit;
}
for (const suffix of ['', '-canonical']) test('GBK south parking and walk openings '+(suffix||'legacy'),t=>{
  const atlas=JSON.parse(gunzipSync(fs.readFileSync('public/compiled/world'+suffix+'.json.gz')));
  const pts=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*atlas[0].q,a[i*2+1]*atlas[0].q]);
  const roads=atlas.filter(r=>r.k==='r' && /^(primary|secondary|service|unclassified|busway)$/.test(r.c) &&
    r.p.some((n,i)=>!(i%2)&&Math.abs(n*atlas[0].q+2480)<215&&Math.abs(r.p[i+1]*atlas[0].q-4270)<245));
  const segs=roads.flatMap(r=>{const p=pts(r.p);return p.slice(1).map((b,i)=>[[p[i],b],r.w/2]);});
  const margin=(x,z)=>Math.min(...segs.map(([s,w])=>near(x,z,s)-w));
  const {road,deck,spur,apron}=softballWalkPlan(frame);
  assert.deepEqual(apron.slice(0,2),[deck[5],deck[4]]);
  const vehicles=[], ctx={pts2:pts,WORLD_ANCHORS:{parkedVehicles:vehicles}};
  initMath(ctx);
  ctx.roadIntel=createRoadCorridorIndex(roads.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),false))})));
  const north=pts(atlas.find(r=>r.id==='w403720960').r[0]);
  for(const [x,z] of spur.slice(0,2)) assert.ok(near(x,z,[north[0],north.at(-1)])<.06);
  for(const [x,z] of spur.slice(-2)) assert.ok(near(x,z,[deck[3],deck[4]])<1e-5);
  const rings=atlas.filter(r=>r.id==='w403720888'||r.id==='w403720898'||r.id==='w403720909'||
    (r.k==='b'&&r.id!=='w403720960'&&r.r[0].some((n,i)=>!(i%2)&&Math.abs(n*atlas[0].q+2500)<160&&Math.abs(r.r[0][i+1]*atlas[0].q-4380)<110)))
    .map(r=>pts(r.r[0]));
  let min=Infinity;
  const polys=[], posts=[];
  addGbkSouthWalks({ctx,findArea:id=>atlas.find(r=>r.id===id),pointInPoly:inside,frame,emit:()=>{},box:(f,u,v,y,w,h,d)=>polys.push(
    [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>f.P(u+i*w/2,v+j*d/2))),
    cyl:(x,z)=>posts.push([x,z]),ext:([p])=>polys.push(p),orient:r=>r,
    putParkLamp:(x,z)=>posts.push([x,z]),putSafeTree:(x,z)=>posts.push([x,z]),putShrub:(x,z)=>posts.push([x,z]),
    putGbkBladePylon:(x,z)=>posts.push([x,z]),putBench:()=>{},hitsPublicRoad:(x,z,r)=>margin(x,z)<r});
  assert.ok(vehicles.length>=18 && vehicles.length<=36,'car count '+vehicles.length);
  assert.equal(new Set(vehicles.map(v=>v.x+':'+v.z)).size,vehicles.length);
  for(const {x,z,y,yaw,kind} of vehicles) {
    assert.equal(y,.25);
    assert.equal(kind,'car');
    assert.ok(isGbkSouthParkingStrip(x,z));
    assert.ok(ctx.roadIntel.checkSegmentSpanClear(x,z,Math.cos(yaw),-Math.sin(yaw),2.5,1.4,.19));
  }
  t.diagnostic(vehicles.length+' native car anchors');
  for(const [x,z] of posts) {
    assert.ok(margin(x,z)>.35&&!inside(x,z,deck)&&!inside(x,z,spur),'blocked route');
    assert.ok(!rings.some(r=>inside(x,z,r)), 'prop outside its verge');
  }
  for(const p of polys) for(let i=0;i<p.length;i++) {
    const [ax,az]=p[i], [bx,bz]=p[(i+1)%p.length], n=Math.ceil(Math.hypot(ax-bx,az-bz)/.25);
    for(let j=0;j<=n;j++) {
      const x=ax+(bx-ax)*j/n,z=az+(bz-az)*j/n;
      min=Math.min(min,margin(x,z));
      assert.ok(!rings.some(r=>inside(x,z,r)), 'footprint intrusion '+[x,z]);
    }
  }
  t.diagnostic('Minimum paving-to-lane margin: '+min.toFixed(3)+'m');
  assert.ok(min>.1);
  for(const id of ['w403720884','w403720885']){
    const ring=pts(atlas.find(r=>r.id===id).r[0]);
    const bays=gbkSouthBays(id,(x,z)=>inside(x,z,ring)&&margin(x,z)>=.20);
    t.diagnostic(id+': '+bays.length+' bays');
    assert.ok(bays.length>=12);
    for (const {x,z,tx,tz} of bays) for (let a=-1.4;a<=1.4;a+=.35) for (let b=-2.5;b<=2.5;b+=.5) {
      assert.ok(margin(x+a*tx-b*tz,z+a*tz+b*tx)>.19,id+' intrusion');
    }
  }
  for (const [id,foot] of [['w973974174','w1480852673'],['w557560288','w1480852674'],['w674345095','w403721014']]) {
    const r=roads.find(r=>r.id===id),p=pts(r.p),walk=pts(atlas.find(r=>r.id===foot).p);
    const cuts=gbkSouthKerbCuts({r,pl:{p}});
    let s=0,hit=false;
    for (let i=0;i<p.length;i++) {
      if (i) s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);
      if (walk.some(([x,z])=>x===p[i][0]&&z===p[i][1])) {
        assert.ok(cuts?.some(([a,b,both])=>both&&a<s-2&&b>s+2)); hit=true;
      }
    }
    assert.ok(hit,id+' must keep its footway node');
  }
});


test('Pintu Satu driveways do not receive invented perpendicular parking',()=>{
  for (const id of ['w1040478742','w1465243234','w592542467','w1471818358']) assert.ok(gbkSouthNoStalls(id));
  assert.equal(gbkSouthNoStalls('w1040478743'),false);
  assert.equal(isGbkSouthParkingStrip(-2473,4243.8),false);
});
