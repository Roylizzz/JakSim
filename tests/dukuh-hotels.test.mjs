import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {buildHotelIndonesia} from '../src/world/landmarks/hotel-indonesia.js';
import {SOUTH_HOTELS,hotelFrame,buildSkyloft,buildAi,buildLiberty,buildSmart,buildSmartPorch,buildClay} from '../src/world/landmarks/dukuh-hotels.js';

const colors='dark white teal metal blue blueglass stone leaf purple roof ivory deck pool cream glass lobbyGlass letters railGlass skyGlass warmLed louver paving sand';
const m=Object.fromEntries(colors.split(' ').map(k=>[k,k]));
const hotels=[
  ['ai','w123620142',buildAi],['liberty','w499209228',buildLiberty],['smart','w120827500',buildSmart],
  ['clay','w303431173',buildClay],['mercure','w120827522',buildSkyloft],
];
function dist([x,z],[x1,z1],[x2,z2]){
  const dx=x2-x1,dz=z2-z1,t=Math.max(0,Math.min(1,((x-x1)*dx+(z-z1)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-x1-t*dx,z-z1-t*dz);
}
for(const atlas of ['expanded','canonical']){
  const rows=JSON.parse(gunzipSync(readFileSync('public/data/jakpus-'+atlas+'.json.gz')));
  const q=rows[0].q,points=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const world={state:{},REC:{b:[]},patch:x=>x,archSolidPBR:x=>x,pts2:points};
  initMath(world);await initLandmarkToolkit(world);
  function render(id,fn){
    const r=rows.find(v=>v.id===id),ring=world.orient([points(r.r[0])])[0];
    const plants=[],geometry=[],ctx={...world,FT:[{}],WORLD_ANCHORS:{},state:{},
      streetStreamer:{enqueueShrubs:(key,tuples)=>plants.push(...tuples)},
      LMK:{put(mat,g,fid,meta){
        assert.equal(fid,0,id);assert.ok(mat,id+' '+meta?.role);
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        assert.ok([...min,...max].every(Number.isFinite));
        geometry.push({min,max,mat,role:meta?.role});
        g.dispose();
      }}};
    fn(ctx,{r,ring,fid:0},m);
    assert.ok(plants.length);
    for(const [x,y,z] of plants)assert.ok(geometry.some(({min,max,role})=>
      role==='soil'&&Math.abs(max.y-y)<.005&&x>=min.x-.01&&x<=max.x+.01&&z>=min.z-.01&&z<=max.z+.01),'unsupported shrub '+[x,y,z]);
    return {ctx,geometry,ring};
  }
  for(const [name,id,build] of hotels)test(atlas+' '+name+': owned door, connected frontage, no fictitious roof pool',()=>{
    const {ctx,geometry,ring}=render(id,build);
    const spec=SOUTH_HOTELS[name],f=hotelFrame(ctx.LK.frame,spec);
    const r=rows.find(row=>row.id===spec.road),p=points(r.p);
    for(const point of [spec.a,spec.b])assert.ok(ring.some(q=>Math.hypot(q[0]-point[0],q[1]-point[1])<.1));
    for(const t of [-.5,0,.5]){
      const curb=f.P(t*Math.hypot(spec.a[0]-spec.b[0],spec.a[1]-spec.b[1]),spec.depth);
      const gap=Math.min(...p.slice(1).map((q,i)=>dist(curb,p[i],q)))-r.w/2;
      assert.ok(gap>0 && gap<=3.6,'street gap '+gap+' m');
    }
    for(const t of [.1,.5,.9]){
      const [x,z]=f.P(0,spec.depth*t);
      assert.ok(ctx.CUSTOM_NO_TREE_RECTS.some(([x0,x1,z0,z1])=>x>=x0&&x<=x1&&z>=z0&&z<=z1));
    }
    const has=role=>geometry.some(g=>g.role===role);
    assert.ok(has('forecourt')&&has('door')&&has('canopy')&&has('plant')&&!has('water'));
    if(name==='liberty')assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.length,2);
    if(name==='mercure')assert.ok(has('restaurant')&&has('deck')&&has('shade')&&has('seat'));
    if(name==='clay')assert.ok(has('screen')&&has('brace'));
  });
  test(atlas+' Kempinski: preserve Ganesha and Ramayana and a single supported pool',()=>{
    const {geometry}=render('w120691276',(ctx,b,m)=>buildHotelIndonesia(ctx,m,b.fid));
    const [link,access]=['link','access'].map(role=>geometry.find(g=>g.role===role));
    assert.ok(Math.abs(link.max.x+659)<.01 && link.min.z>=1336 && link.max.z<1349);
    assert.ok(Math.abs(link.max.y-access.min.y)<.01 && link.max.x>access.min.x);
    const water=geometry.filter(g=>g.mat==='pool');
    assert.equal(water.length,1);
    assert.ok(water[0].max.x<-659 && water[0].min.y>35.2);
    assert.ok(geometry.some(g=>g.role==='coping'&&Math.abs(g.max.y-water[0].min.y)<.01));
  });
}

test('Smart Overture insert preserves an open entrance instead of a second house',async ()=>{
  const r=JSON.parse(gunzipSync(readFileSync('public/data/overture-gapfill.json.gz'))).buildings.find(b=>b.id==='ov_10ba8755f0');
  const ctx={state:{},REC:{b:[]},patch:x=>x,archSolidPBR:x=>x};
  const ring=Array.from({length:r.r[0].length/2},(_,i)=>[r.r[0][2*i]*.5,r.r[0][2*i+1]*.5]);
  initMath(ctx);await initLandmarkToolkit(ctx);
  const parts=[];
  ctx.LMK={put(mat,g,fid,meta){assert.equal(fid,1);g.computeBoundingBox();parts.push({...g.boundingBox,role:meta.role});g.dispose();}};
  buildSmartPorch(ctx,{fid:1,ring:ctx.orient([ring])[0]},m);
  assert.ok(parts.some(g=>g.role==='porch-roof'&&g.min.y>=4));
  assert.equal(parts.filter(g=>g.role==='porch-post').length,2);
  for(const g of parts)if(g.min.y<4&&g.max.y>.19)assert.ok(g.max.x< -536 && g.min.z>1821);
});
