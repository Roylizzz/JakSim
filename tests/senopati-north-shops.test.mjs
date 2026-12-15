import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
import { SENOPATI_NORTH_SHOPS as sites, SCBD_OUTER_DISTRICT_CURATION as hosts }
  from '../src/world/landmarks/scbd-outer-district.js';
import { buildSenopatiNorthShops } from '../src/world/landmarks/senopati-north-shops.js';
import { senopatiCuts } from '../src/world/streetscape/senopati-verges.js';
import { PLACE_PINS } from '../src/data/place-pins.js';

const materials=Object.fromEntries(('trim concrete cream stone dark charcoal glass wood brick '+
  'corten teak tile bronze silver red gold navy slate soil').split(' ').map(k=>[k,k]));

test('commercial conflicts use independent operator evidence',()=>{
  assert.ok(hosts.w124080192.note.includes('19'));
  assert.match(hosts.w124080287.n,/Giora.*Tohang/);
  assert.equal(PLACE_PINS.w124080287,undefined);
  assert.equal(PLACE_PINS.w124080225,undefined);
  assert.match(hosts.w124080246.note,/Dough Lab/);
  assert.doesNotMatch(hosts.w124080225.n,/Dough|Anomali/);
  assert.equal(PLACE_PINS.w124080295,undefined);
  assert.equal(hosts.w124080295.n,"The Bluebell Public House");
});

for(const atlas of ['world','world-canonical']) test('north Senopati and Tulodong Atas portals: '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=pts=>pts.some(([x,z])=>x>-2250&&x<-1960&&z>5100&&z<5370);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const intel=createRoadCorridorIndex(roads);
  const plans=[], paths=[], obstacles=[];
  ctx.ROADS=roads;
  ctx.roadIntel=intel;
  ctx.onGunawarmanContext=plan=>plans.push(plan);
  const gap=(x,z)=>intel.minGroundEdgeClearance(x,z,{maxDist:30});
  const buildings=new Map(data.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const original=structuredClone(buildings);
  const called=new Set(), labels=new Set(), conflicts=new Set(), aprons=[];
  const cfgs=['shrub','shrubPucuk'].map(key=>({key}));
  const intake=createLateShrubIntake({cells:[],cfgs,cellSize:280});
  const aliases=new Map(sites);
  let triangles=0,tightest=Infinity,groups=0;
  ctx.streetStreamer={enqueueShrubs(key,rows){
    groups++;
    assert.equal(intake.enqueue(key,rows),rows.length);
    for(const [x,y,z] of rows) {
      assert.ok(y>.4 && gap(x,z)>2.5);
      assert.ok(!Array.from(buildings.values()).some(r=>pointInRing(x,z,r)));
    }
  }};
  ctx.LMK={};
  ctx.addDet=(id,emit)=>{
    assert.ok(hosts[id]?.own && buildings.has(id) && !called.has(id));
    called.add(id);
    const shop=aliases.get(id), fid=4200+called.size;
    let high=-Infinity, low=Infinity, clear=Infinity,solid=Infinity;
    const ring=buildings.get(id);
    const neighbours=[...buildings].filter(([other])=>other!==id);
    const e=ctx.LK.edges(ring).find(e=>shop==='bluebell'?e.n[1]<-.88:e.n[1]>.88);
    const f=ctx.LK.frame(...e.fr.P(e.l/2,0),e.fr.a+Math.PI);
    ctx.LMK.put=(mat,g,owner)=>{
      assert.equal(owner,fid);
      assert.ok(mat);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      triangles+=(g.index?.count??p.count)/3;
      const glyph=g.type==='ExtrudeGeometry' && Math.abs(g.parameters?.options?.depth-.109)<1e-6;
      if(glyph) labels.add(shop);
      if(mat==='trim' && g.type==='ExtrudeGeometry') {
        paths.push([id,g.parameters.shapes.getPoints().map(p=>[p.x,-p.y])]);
      }
      if(mat==='concrete') aprons.push([id,g.parameters.shapes.getPoints().map(p=>[p.x,-p.y])]);
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(y>.63 && y<2.36) obstacles.push([id,x,z]);
        high=Math.max(high,y); low=Math.min(low,y);
        if(glyph) assert.ok((x-f.cx)*f.v[0]+(z-f.cz)*f.v[1]>.04,shop+' backward/inside lettering');
        clear=Math.min(clear,gap(x,z));
        if(y>.6) solid=Math.min(solid,gap(x,z));
        for(const [other,r] of neighbours) if(pointInRing(x,z,r)) conflicts.add(id+' vs '+other);
      }
      g.dispose();
    };
    emit({fid,ring});
    assert.ok(Math.abs(low+.15)<.005 && Math.abs(high-hosts[id].h)<.035,id+' mass/bearing '+high);
    assert.ok(clear>.62 && solid>2.45,id+' road intrusion '+clear+' / '+solid);
    tightest=Math.min(tightest,clear);
  };
  buildSenopatiNorthShops(ctx,sites.map(([id,k,d])=>[id,k,hosts[id].h,d]),materials);
  assert.deepEqual(buildings,original,'source contours are immutable');
  assert.equal(called.size,10);
  assert.equal(aprons.length,10);
  for (const [id,r] of aprons) for (const [other,s] of aprons) if(id!==other) {
    assert.ok(!r.some(([x,z])=>pointInRing(x,z,s)),id+' vs '+other+' apron');
  }
  assert.deepEqual([...conflicts],[]);
  assert.equal(groups,1);
  assert.ok(intake.stats().curatedShrubs>=31);
  assert.deepEqual([...labels].sort(),['anomali','bluebell','f45','flip','giora','jiwa','pantja','rr']);
  assert.equal(plans.length,7);
  assert.deepEqual(plans.flatMap(p=>p.rejected),[]);
  assert.deepEqual(plans.flatMap(p=>p.items.map(i=>i.kind)).sort(),
    ['garden','garden','garden','garden','garden','garden','host','menu','menu','menu','menu']);
  const parks=ctx.WORLD_ANCHORS.parkedVehicles;
  assert.deepEqual(parks.map(p=>p.kind).sort(),['hatch','hatch','moto','moto','moto']);
  const landings=[
    ['jiwa',3.20],['jiwa',7.73],['anomali',20.4],['studio',34.8],['rr',46.7],
    ['giora',59.7],['f45',73.2],['flip',87.1],
    ['anomali',23.13,2],['giora',62.47,1],['f45',76.35,1],['flip',84.26,1],
  ];
  for (const [shop,s,expected] of landings) {
    const id=sites.find(([,name])=>name===shop)[0];
    const rd=roads.find(({r})=>r.id===(shop==='jiwa'?'w650564071':'w650428282'));
    const cuts=senopatiCuts(rd,1,!expected);
    const half=expected?(expected===2||shop==='giora'?1.07:1.22):.71;
    assert.ok(cuts.some(([lo,hi])=>s-half>=lo && s+half<=hi),shop+' blocked curb');
    const regions=expected?aprons:paths;
    for(const at of [s-half,s,s+half]) {
      const [x,z,tx,tz]=rd.pl.at(at);
      assert.ok(regions.some(([owner,ring])=>id===owner &&
        pointInRing(x+tz*6.11,z-tx*6.11,ring)),shop+' lip '+at);
    }
    const [x,z,tx,tz]=rd.pl.at(s);
    const atMouth=(X,Z)=>Math.abs((X-x)*tx+(Z-z)*tz)<=half &&
      (X-x)*tz-(Z-z)*tx>6 && (X-x)*tz-(Z-z)*tx<9.9;
    assert.equal(parks.filter(p=>atMouth(p.x,p.z)).length,expected||0,shop+' access');
    if(!expected) assert.ok(!obstacles.some(([owner,X,Z])=>id===owner && atMouth(X,Z)),shop+' obstructed path');
  }
  const jiwa=plans.find(p=>aliases.get(p.id)==='jiwa');
  for(const [u,v] of [[-4.58,.3],[-4.58,3.3],[-2.5,3.3],[0,3.3],[4.58,.3]]) {
    assert.ok(paths.some(([owner,r])=>owner===jiwa.id && pointInRing(...jiwa.frame.P(u,v),r)));
  }
  assert.equal(intake.stats().curatedShrubs,73);
  assert.ok(triangles<20000, String(triangles));
  t.diagnostic(triangles+' triangles; narrowest sample '+tightest.toFixed(2)+' m; '+intake.stats().curatedShrubs+' plants');
});
