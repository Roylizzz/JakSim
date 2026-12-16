import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {distToRingBoundary,pointInRing} from '../src/world/arch/tectonic-kernel.js';
import {distToPolyline} from '../src/world/landmarks/monas-park-plan.js';
import {HARMONI_EAST_REFS,buildHarmoniEast,dressHarmoniEastParcel} from '../src/world/landmarks/harmoni-majapahit-east.js';
const mat=Object.fromEntries('wall trim glass plinth dark concrete ground pave blue blueRib slab metal warm pale'.split(' ').map(v=>[v,v]));
for(const atlas of ['world','world-canonical'])test(atlas+': Wisma and four north Majapahit building owners; sidewalks and native roots fit source parcels',async t=>{
  const rows=JSON.parse(gunzipSync(readFileSync('public/compiled/'+atlas+'.json.gz')));
  const q=rows[0].q,pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const near=(x,z)=>x>=-925&&x<-683&&z>=-1800&&z<-1510, local=a=>a?.some((x,i)=>i%2===0&&near(x*q,a[i+1]*q));
  const REC={b:rows.filter(r=>r.k==='b'&&local(r.r?.[0])),w:rows.filter(r=>r.k==='w'),r:rows.filter(r=>r.k==='r'&&local(r.p))};
  const ctx={state:{},REC,Qd:q,pts2,patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  ctx.roadIntel=createRoadCorridorIndex(REC.r.filter(r=>!r.y).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))})));
  const road=(x,z)=>ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:32});
  const nearby=ctx.REC.b.map(r=>[r.id,pts2(r.r[0])]);
  for(const [i,[id,cfg]] of Object.entries(HARMONI_EAST_REFS).entries()){
    const a=REC.b.find(r=>r.id===id),ring=ctx.orient([pts2(a.r[0])])[0];
    const r=id==='w493626393'?{...a,h:11.2}:a,fid=20+i;
    let tris=0,min=Infinity,top=0;const meta={};
    ctx.LMK={put(m,g,owner,part){
      assert.ok(m&&g);assert.equal(owner,fid);
      const role=part?.role??'label', p=g.attributes.position;
      meta[role]=(meta[role]||0)+1;
      tris+=(g.index?.count??p.count)/3;
      for(let j=0;j<p.count;j++){
        const x=p.getX(j),y=p.getY(j),z=p.getZ(j);assert.ok(Number.isFinite(x+y+z));
        if(y<3.8)min=Math.min(min,road(x,z));
        if(y>.2&&y<18)for(const [bid,rb] of nearby)assert.ok(bid===id||!pointInRing(x,z,rb)||distToRingBoundary(x,z,rb)<.15,'crosses '+bid);
        if(role==='wisma-roof-core'||role==='split-roof-cover')assert.ok(pointInRing(x,z,ring),'hovering roof part');
        top=Math.max(top,y);
      }
      g.dispose();
    }};
    buildHarmoniEast(ctx,{r,ring,fid},mat,id);
    assert.equal(meta['glazed-recess'],cfg.levels);
    assert.ok(min>.14&&tris<5500&&top>=r.h);
    if(i===0){
      assert.equal(r.lv,7);
      assert.equal(meta['wisma-blue-roof'],1);
      assert.equal(meta['wisma-roof-core'],1);
      assert.equal(meta['entry-cover'],1);
      assert.ok(!meta.label&&!meta['split-roof-cover'],'no physical sign without a source showing its mounting');
    }else if(cfg.roof==='pitched')assert.equal(meta['small-pitched-roof'],1);
    else assert.ok(meta['split-roof-cover']>=2);
    t.diagnostic(JSON.stringify({id,min,tris}));
  }

  const wet=(x,z)=>Math.min(...REC.w.filter(r=>['w31295276','w562357832','w562357833'].includes(r.id))
    .map(r=>distToPolyline(x,z,pts2(r.p))-r.w*.5));
  const out={};
  ctx.LMK={put(m,g,fid,role){
    assert.ok(m&&g&&fid===-1);
    g.dispose();
    out[role.role]=(out[role.role]||0)+1;
  }};
  const plan=dressHarmoniEastParcel(ctx,mat);
  assert.equal(out['parcel-walk'],3);
  assert.equal(out['verge-rooted-soil'],3);
  assert.equal(ctx.state.EXTRA_TREES.length,15);
  for(const r of [...plan.planters,...plan.walks])for(const [x,z] of r){
    assert.ok(road(x,z)>.9&&wet(x,z)>.2);
    for(const [id,near] of nearby)assert.ok(!pointInRing(x,z,near),'parcel surface over '+id);
  }
  for(const [x,z] of ctx.state.EXTRA_TREES){
    assert.ok(road(x,z)>1.44&&wet(x,z)>1.44);
    assert.ok(!ctx.CUSTOM_NO_TREE_RECTS.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d),'custom native root accidentally masked');
  }
});
test('east street registrations replace each original owner rather than double-append',()=>{
  const s=readFileSync('src/world/landmarks/tomang-cideng.js','utf8');
  for(const id of Object.keys(HARMONI_EAST_REFS)){
    assert.equal(s.split("addDet('"+id+"'").length,2,id);
    assert.equal(s.split("'"+id+"'").length,3,id);
  }
});
