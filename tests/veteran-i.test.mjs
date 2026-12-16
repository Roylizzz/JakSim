import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { MeshStandardMaterial } from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { VETERAN_SHOPS, veteranStreetFootprint, veteranWalkGuard } from '../src/world/landmarks/veteran-i-plan.js';
import { veteranCanal } from '../src/world/landmarks/veteran-i-canal.js';
import { veteranRear, veteranRetail, veteranMaterials, sriwijaya } from '../src/world/landmarks/veteran-i.js';

for(const suffix of ['', '-canonical']) {
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=rows[0].q, pts2=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const b=new Map(rows.filter(r=>r.k==='b').map(r=>[r.id,r]));
  const rds=rows.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&pts2(r.p).some(([x,z])=>x>192&&x<330&&z>-1750&&z<-1340));
  for(const lite of [false,true]) test('Veteran I: storefronts, paths & hotel '+(suffix || 'default')+' lite='+lite,async t=>{
    const ctx={Qd:q,REC:{b:[]},pts2,BID:new Map(),state:{EXTRA_TREES:[]},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
    initMath(ctx); await initLandmarkToolkit(ctx);
    Object.assign(ctx,ctx.LK);
    ctx.ROADS=rds.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),lite))}));
    const roads=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
    const idOf=id=>{
      const r=b.get(id);
      return {r,fid:87,ring:ctx.orient(r.r.map(pts2))[0]};
    };
    const ids = Object.keys(VETERAN_SHOPS);
    const occ = ids.map(id=>veteranStreetFootprint(idOf(id).ring,roads).shell);
    ctx.inBld=(x,z)=>occ.some(ring=>ctx.inRing(x,z,ring));
    let tris=0,min=Infinity,green=0;
    const mats=new Proxy({},{get:()=>new MeshStandardMaterial()});
    ctx.streetStreamer={enqueueShrubs:(_,v)=>{green+=v.length}};
    ctx.LMK={put(m,g,id){
      assert.ok(m && id===87);
      const pos=g.attributes.position;
      assert.ok(pos.array.every(Number.isFinite));
      tris+=(g.index||pos).count/3;
      for(let i=0;i<pos.count;i++) {
        const x=pos.getX(i),z=pos.getZ(i);
        min=Math.min(min,roads.minGroundEdgeClearance(x,z));
      }
      g.dispose();
    }};
    const M=veteranMaterials(ctx,{white:mats.white,yellow:mats.yellow,cream:mats.cream,grey:mats.grey,red:mats.red,turq:mats.turq,blue:mats.blue}, {tRed:mats.red,tGold:mats.gold},mats.terra,mats.slate);
    const isWalk=veteranWalkGuard(rds.map(r=>({n:r.n,l:pts2(r.p),w:r.w})));
    const street=[];
    for(const id of ids){
      const raw=idOf(id), copy=structuredClone(raw.ring);
      const {bays,shift,gap,shell,length,roofs,face}=veteranRetail(ctx,raw,id,M);
      assert.equal(roofs.filter(r=>r.role==='street').length,1,'front tiles run across leases');
      assert.ok(Math.abs(roofs.reduce((s,r)=>s+ctx.areaR(r.poly),0)-ctx.areaR(shell))<.01,'roof coverage');
      if(id==='w493611541'||id==='w493611559') {
        assert.equal(roofs[0].normal,face.v,'front ridge runs parallel to street');
        assert.ok(roofs.some(r=>r.role==='shed' && r.normal===face.u && r.rise<roofs[0].rise));
        if(id==='w493611541'){
          assert.ok(roofs[0].hi-roofs[0].lo>10 && roofs[0].hi-roofs[0].lo<12);
          assert.equal(bays[2].wall,'salmon');
          assert.ok(bays.slice(3).every(b=>b.wall==='ochre'));
        }
      }
      assert.deepEqual(raw.ring,copy,'raw atlas must not change');
      if(id==='w492891278' || id==='w493611559'){
        assert.ok(gap < -.85,'fixture must reproduce the old asphalt intrusion');
        assert.ok(shift > 4 && shift<5.65,'reclaim the footway without moving the back wall');
      }
      assert.ok(Math.abs(length-bays.reduce((sum,row)=>sum+row.w,0))<.01);
      const area=bays.reduce((sum,row)=>sum+ctx.areaR(row.poly),0);
      assert.ok(area>ctx.areaR(shell)*.99 && area<=ctx.areaR(shell)+.01,'party walls stay within host');
      for(const {f,poly,key,door,w,props,depth} of bays){
        assert.ok(f.v[0]>.89 && f.u[1]<-.9,'address faces east, increasing u towards north');
        assert.ok(ctx.areaR(poly)>12 && w>4 && depth>=3.07);
        for(let v=.2; v<depth-.25; v+=.2) {
          assert.ok(!ctx.inBld(...f.P(door,v)),key+' walkway must not be in building occupancy');
        }
        if(f.cz < -1440) {
          assert.ok(isWalk(...f.P(door,depth-1)),key+' cannot receive generic hedge strip');
          assert.ok(!isWalk(...f.P(door,depth+8.7)),'opposite bank untouched');
        }
        for(const {du,v,W,D} of props){
          assert.ok(Math.abs(du-door)>1.05+W/2 && Math.abs(du)+W/2<w/2);
          assert.ok(depth-v-D/2>2.1,'public strip remains free');
          assert.equal(roads.findGroundRoadAtFootprint(...f.P(du,v),...f.u,W/2,D/2,1.65,true),null);
        }
      }
      street.push(...bays);
    }

    street.sort((a,b)=>b.f.cz-a.f.cz);
    assert.equal(street.length,19);
    assert.deepEqual(street.map(o=>o.key).filter(Boolean),
      ['ambo','pondok','factory','babah','ragusa','kelinci','kopi']);
    const find=key=>street.find(o=>o.key===key);
    assert.equal(street.indexOf(find('ragusa'))-street.indexOf(find('babah')),2);
    assert.equal(street.indexOf(find('kelinci'))-street.indexOf(find('ragusa')),1);
    assert.deepEqual(find('ragusa').props.map(p=>p.kind),['cart','pot','pot']);
    assert.ok(find('babah').props.some(p=>p.kind==='menu'));
    // Independent street pins are evidence along the front, not exact door points.
    const [lon0,lat0,sx,sz]=rows[0].o;
    for(const [key,lat,lon] of [
      ['ragusa',-6.16978,106.82987],
      ['babah',-6.16989539,106.82986968],
      ['pondok',-6.17053,106.82964],
    ]) {
      const {f,w}=find(key);
      const along=((lon-lon0)*sx-f.cx)*f.u[0]+((lat0-lat)*sz-f.cz)*f.u[1];
      assert.ok(Math.abs(along)<w/2,key+' must contain its street projection: '+along);
    }
    assert.ok(min>1.55,'shop apron stays away from lane: '+min);
    const shopMin=min;
    for(const id of ['w493611561','w493611562','w493611564']){
      const before=tris;
      const entry=sriwijaya(ctx,idOf(id),id,M);
      assert.ok(tris>before+300);
      if (id==='w493611561') {
        assert.ok(entry.D>3 && entry.f.v[0]>.95 && entry.gap>entry.D+.65);
        const [x,z]=entry.f.P(0,entry.D);
        const r=roads.getRoad('w1493100117');
        assert.ok(r.pts.some(p=>Math.abs(p[0]-x)<7 && Math.abs(p[1]-z)<15));
      } else assert.equal(entry,undefined,'one lobby per complex');
    }
    assert.ok(min>.3 && tris<44000 && green>=36);
    t.diagnostic(tris+' triangles, '+green+' shrubs; nearest road clearance shops '+shopMin.toFixed(2)+' m, hotel '+min.toFixed(2)+' m');

    const start=tris;
    for(const n of [540,542,543,545,546,547,551,552,553,555,556,557,558,563]){
      const prev=tris;
      veteranRear(ctx,idOf('w493611'+n),M);
      assert.ok(tris>prev+32,'visible rear host '+n);
    }
    assert.ok(tris-start<8500,'bounded rear visibility cost');
    t.diagnostic((tris-start)+' rear triangles');
    const channel=rows.find(o=>o.id==='w692557987');
    ctx.REC.a=[channel];ctx.REC.w=[rows.find(o=>o.id==='w18082882')];ctx.WORLD_ANCHORS={};
    const water=pts2(channel.r[0]);
    let bankTris=0,streetMin=Infinity;
    ctx.LMK.put=(m,g,id)=>{
      assert.ok(m && id===-1);
      const p=g.attributes.position;
      bankTris+=(g.index||p).count/3;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),z=p.getZ(i);
        assert.ok(Number.isFinite(x+z+p.getY(i)));
        assert.ok(!ctx.inRing(x,z,water),'no bank furniture in river '+x+' '+z);
        streetMin=Math.min(streetMin,roads.minGroundEdgeClearance(x,z));
      }
      g.dispose();
    };
    const bank=veteranCanal(ctx,M);
    assert.ok(bank);
    const {cuts,trees,benches,motors,sign}=bank;
    assert.ok(cuts[0].z-cuts.at(-1).z>=199 && cuts.every(q=>q.width>4));
    assert.ok(trees.length>=14 && benches.length>=5);
    assert.ok(streetMin>.06,'east walk stays off asphalt: '+streetMin);
    assert.ok(bankTris<6500,'bounded street detail');
    const both=veteranWalkGuard(rds.map(r=>({n:r.n,l:pts2(r.p),w:r.w})),true);
    for(const p of trees){
      assert.ok(motors.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>1.8));
      assert.ok(benches.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>1.8));
    }
    assert.ok(trees.some(t=>t.z<-1590) && trees.filter(t=>t.z<-1505 && t.z>-1560).length>=3);
    const parked=ctx.WORLD_ANCHORS.parkedVehicles;
    assert.ok(motors.length>=6 && motors.length===parked.length);
    assert.ok(parked.every(q=>q.kind==='moto' && roads.minGroundEdgeClearance(q.x,q.z)>1));
    for(const q of cuts) assert.ok(both(...q.point(q.guide)),'avoid duplicated beds');
    for(const [x,z,clear] of [
      ...trees.map(q=>[q.x,q.z,1.0]),
      ...benches.map(q=>[q.x,q.z,1.0]),
      ...motors.map(q=>[q.x,q.z,1.78]),
      [...sign.point(1.43),.8],
    ]) {
      assert.ok(!ctx.inRing(x,z,water));
      for(let i=1;i<cuts.length;i++){
        const a=cuts[i-1],b=cuts[i], [ax,az]=a.point(a.guide), [bx,bz]=b.point(b.guide);
        const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
        assert.ok(Math.hypot(x-ax-t*dx,z-az-t*dz)>clear,'keep guide clear: '+[x,z,clear]);
      }
    }
    t.diagnostic([bankTris+' bank triangles',trees.length+' trees',benches.length+' benches',motors.length+' motos',streetMin.toFixed(2)+' m to asphalt'].join(', '));

  });
}
