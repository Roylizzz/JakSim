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
import { veteranRetail, veteranMaterials, sriwijaya } from '../src/world/landmarks/veteran-i.js';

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
      const {bays,shift,gap,shell,length}=veteranRetail(ctx,raw,id,M);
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
  });
}
