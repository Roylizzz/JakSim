import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {buildBalitungGreen} from '../src/world/landmarks/balitung-green.js';
import {solveResidentialAmenities} from '../src/world/streetscape/residential-amenities.js';

function groundDistance([x,z],lines) {
  let min=Infinity;
  for (const {p,w} of lines) for(let j=1;j<p.length;j++) {
    const [ax,az]=p[j-1], dx=p[j][0]-ax, dz=p[j][1]-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    min=Math.min(min,Math.hypot(x-(ax+dx*t),z-(az+dz*t))-w/2);
  }
  return min;
}

const materials=Object.fromEntries('concrete sand soil tactile red brick blue steel stone tile dark green cream'.split(' ').map(k=>[k,{name:k}]));
for(const name of ['world','world-canonical']) test('Balitung / '+name+' / public landings, clearances and native planting',async t=>{
  const all=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+name+'.json.gz',import.meta.url))));
  const q=all[0].q, pts2=r=>Array.from({length:r.length/2},(_,i)=>[r[2*i]*q,r[2*i+1]*q]);
  const park=all.find(r=>r.id==='w28207743');
  const held=all.find(r=>r.id==='ov_8c93b11524');
  assert.equal(held.siteRole,'held');
  const roads=all.filter(r=>['w28207717','w756604723','w652015785'].includes(r.id)).map(r=>({p:pts2(r.p),w:r.w}));
  assert.equal(roads.length,3);
  const rows=[], ctx={REC:{a:[park],b:[]},CFG:{mobileLite:name==='world'},state:{},pts2,
    WORLD_ANCHORS:{},patch:m=>m,streetStreamer:{enqueueShrubs:(key,batch)=>{assert.equal(key,'taman-balitung-0');rows.push(...batch);}}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const ring=ctx.orient(park.r.map(pts2))[0];
  const item={...park,ring};
  assert.equal(solveResidentialAmenities([item],null).props.length,0);
  const other=solveResidentialAmenities([{...item,id:'other'}],null);
  assert.ok(other.props.length>0);
  const fid=ctx.addFeat('a',park,ctx.centroid(ring),4);
  const roles=new Set(), landings=[], treesInMask=[];
  let tris=0, min=Infinity;
  const LMK={put(mat,g,owner,{role}) {
    assert.equal(owner,fid);
    assert.ok(mat,role);
    roles.add(role);
    const p=g.attributes.position;
    tris+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      assert.ok(Number.isFinite(x+y+z),role);
      const d=groundDistance([x,z],roads);
      if (d<min) min=d;
      assert.ok(d>2.09,[role,x,z,d].join(' '));
      assert.ok(!ctx.inRing(x,z,pts2(held.r[0])),role+' at held footprint');
      if (role==='park-promenade'&&y>.45) landings.push([x,z]);
    }
    if(role==='park-promenade' || role==='park-guidance') {
      for (let i=0;i<p.count;i+=3) {
        const vertex=[i,i+1,i+2];
        if(g.attributes.normal.getY(i)<.9) continue;
        const avg=k=>vertex.reduce((sum,j)=>sum+p[k](j)/3,0);
        const x=avg('getX'),z=avg('getZ');
        const grade=Math.max(0,(-2127.3-x)/3.702,(z-5344)/3.7795);
        const expected=.19+.27*grade+(role==='park-guidance' ? .018 : 0);
        assert.ok(Math.abs(expected-avg('getY'))<.002,'ramp interpolation crossing interior '+role);
      }
    }
    g.dispose();
  }};
  const draw=()=>buildBalitungGreen(ctx,LMK,ctx.LK,null,materials);
  ctx.REC.a=[{...park,r:[park.r[0].map(v=>v+20)]}]; draw(); assert.equal(tris,0);
  ctx.REC.a=[park]; draw();
  assert.ok(tris>0 && tris<4500,tris+' source triangles');
  for(const [tx,tz] of [[-2131.016,5337.7],[-2130.988,5341.3],[-2093.3,5347.761],[-2095.7,5347.798]]) {
    assert.ok(landings.some(([x,z])=>Math.hypot(x-tx,z-tz)<.003));
  }
  for(const role of ['guidance','tree-well','play-court','lamp','seat','swing','slide','roster','bollard']) assert.ok(roles.has('park-'+role));
  assert.ok(rows.length>80&&rows.length<=256);
  const trees=ctx.state.EXTRA_TREES;
  for(const [x,z] of trees) if(ctx.CUSTOM_NO_TREE_RECTS.some(([a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d)) treesInMask.push([x,z]);
  assert.deepEqual(treesInMask,[]);
  for(const [x,z] of [...trees,...rows.map(([x,,z])=>[x,z])]) {
    assert.ok(ctx.inRing(x,z,ring),'outside park '+[x,z]);
    assert.ok(!ctx.inRing(x,z,pts2(held.r[0])),'held '+[x,z]);
    assert.ok(groundDistance([x,z],roads)>2.1);
  }
  t.diagnostic([tris+' tris',trees.length+' native tree requests',rows.length+' shrub requests',min.toFixed(3)+'m asphalt margin'].join('; '));
});
