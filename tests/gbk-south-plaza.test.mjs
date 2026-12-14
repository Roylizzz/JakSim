
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {GBK_SOUTH_PLAZA as P, gbkSouthPlazaSectors, isLegacyGbkStatueFountain} from '../src/world/landmarks/gbk-south-plaza-plan.js';
import {addGbkSouthPlaza} from '../src/world/landmarks/gbk-south-plaza.js';

test('both GBK maps retain the public loop, and only the stale fountain is excluded',()=>{
  for(const suffix of ['', '-canonical']){
    const records=JSON.parse(gunzipSync(fs.readFileSync('public/compiled/world'+suffix+'.json.gz')));
    const q=records[0].q, ring=records.find(r=>r.id===P.carrier);
    assert.equal(ring.c,'footway');
    assert.deepEqual(ring.p.slice(0,2),ring.p.slice(-2));
    for(const id of Object.keys(P.approaches)){
      const branch=records.find(r=>r.id===id);
      assert.equal(branch.c,'footway');
      const seam=branch.p.slice(0,2);
      assert.ok(ring.p.some((x,i)=>i%2===0 && seam[0]===x && seam[1]===ring.p[i+1]));
    }
    const stale=(records.find(r=>r.k==='fount').p).filter(f=>{
      const p=f.r; let sx=0,sz=0;
      for(let i=0;i<p.length;i+=2){sx+=p[i];sz+=p[i+1];}
      return isLegacyGbkStatueFountain(sx*2*q/p.length,sz*2*q/p.length);
    });
    assert.equal(stale.length,suffix ? 0 : 1);
  }
  assert.equal(isLegacyGbkStatueFountain(-2630.5,4304.5),false,'keep southern Taman Kota fountain');
});

test('statue, planting and continuous dry paving build inside Plaza Selatan',()=>{
  const sectors=gbkSouthPlazaSectors(), writes=[], plants=[];
  assert.equal(sectors.length,16);
  assert.ok(Math.abs(sectors.at(-1)[1]-sectors[0][0]-Math.PI*2)<1e-10);
  const mats=Object.fromEntries(['gray','rim','clay','basalt','bronze','soil'].map(x=>[x,x]));
  addGbkSouthPlaza({place:(mat,geo,fid)=>writes.push({mat,geo,fid}),materials:mats,putShrub:(...a)=>plants.push(a),fid:23,baseY:-.32});
  assert.equal(plants.length,90);
  assert.equal(plants.filter(p=>p[4]==='shrubGrass').length,25);
  assert.equal(plants.filter(p=>p[4]==='shrub').length,65);
  const matSet=new Set();
  const peak={bronze:-Infinity,basalt:-Infinity};
  for(const {mat,geo,fid} of writes){
    matSet.add(mat); assert.equal(fid,23);
    for(let i=0;i<geo.attributes.position.count;i++){
      const v=geo.attributes.position;
      assert.ok(Math.hypot(v.getX(i)-P.x,v.getZ(i)-P.z) <= P.radius+.001);
      if(mat in peak) peak[mat]=Math.max(peak[mat],v.getY(i));
    }
    if(['gray','clay'].includes(mat)) assert.ok(geo.attributes.normal.getY(0)>.9);
    geo.dispose();
  }
  assert.ok(Math.abs(peak.bronze-peak.basalt-P.statueHeight)<.001);
  assert.deepEqual([...matSet].sort(),Object.keys(mats).sort());
  const heights=new Set();
  for(const [x,z,scale,y] of plants){
    const r=Math.hypot(x-P.x,z-P.z);
    assert.ok(r-.76*scale>2.70 && r+.76*scale<5.88,'vegetation off plinth and curb');
    heights.add(y);
    const t=Math.atan2(z-P.z,x-P.x);
    assert.ok(Math.abs(Math.atan2(Math.sin(5*(t-P.facing)), Math.cos(5*(t-P.facing))))<Math.PI-.156*5,'stepped notches stay clear');
    assert.ok(Math.abs(P.deckY+.845-.715*Math.max(0,r-3.83)/2.06-y-.06)<.00001,'native leaves anchored to the sloping bank');
  }
  assert.equal(heights.size,3);
});

import {GBK_SOFTBALL_FIELDS, inGbkField, planGbkSoftball} from '../src/world/landmarks/gbk-softball-field-plan.js';

test('three photographed softball infields stay in their mapped pitches in both atlases',()=>{
  for(const suffix of ['', '-canonical']){
    const records=JSON.parse(gunzipSync(fs.readFileSync('public/compiled/world'+suffix+'.json.gz')));
    const q=records[0].q;
    for(const [id,site] of Object.entries(GBK_SOFTBALL_FIELDS)){
      const flat=records.find(r=>r.id===id && r.t==='pi').r[0];
      const outline=[];
      for(let i=0;i<flat.length;i+=2)outline.push([flat[i]*q,flat[i+1]*q]);
      const plan=planGbkSoftball(site,outline);
      assert.ok(plan,id);
      assert.equal(plan.bases.length,4,id);
      assert.ok(plan.clay.length>=22,id);
      assert.ok(inGbkField(...site.mound,outline),id);
      for(const [a,l] of plan.lines){
        assert.ok(l>8,id);
        const [x,z]=site.home;
        for(let d=0;d<=l;d+=.4)assert.ok(inGbkField(x+Math.cos(a)*d,z+Math.sin(a)*d,outline),id);
      }
      for(const v of plan.clay) assert.ok(Math.hypot(v[0]-site.mound[0],v[1]-site.mound[1])<=site.radius+1e-7,id);
    }
  }
});


import {smoothAndResamplePolyline} from '../src/world/landmarks/gbk-road-corridor-engine.js';
import {isOutsideSugbkSibling} from '../src/world/landmarks/gbk-precinct-plan.js';
import {addGbkPromenade,gbkPlazaPlanting,gbkPromenadeRings} from '../src/world/landmarks/gbk-south-promenade.js';
import {createLateShrubIntake} from '../src/world/vegetation/late-shrub-intake.js';

test('Plaza Selatan: centerlines meet the paving, shoulders clear service roads, and late foliage uses native cells',t=>{
  for(const suffix of ['', '-canonical']){
    const data=JSON.parse(gunzipSync(fs.readFileSync('public/compiled/world'+suffix+'.json.gz')));
    const q=data[0].q;
    const points=arr=>Array.from({length:arr.length/2},(_,i)=>[arr[2*i]*q,arr[2*i+1]*q]);
    const local=(x,z)=>Math.abs(x-P.x)<250 && Math.abs(z-P.z)<300;
    const protectedStrips=gbkPromenadeRings(data,points);
    assert.equal(protectedStrips.length,2);
    const segments=data.filter(r=>r.k==='r' && /^(service|residential|unclassified|tertiary|secondary|primary|trunk|motorway)$/.test(r.c)
      && r.p.some((v,i)=>!(i%2)&&local(v*q,r.p[i+1]*q)))
      .flatMap(r=>{const p=points(r.p);return p.slice(1).map(([x,z],i)=>[...p[i],x-p[i][0],z-p[i][1],r.w/2]);});
    const hitsPublicRoad=(x,z,pad)=>segments.some(([ax,az,dx,dz,w])=>{
      const s=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
      return Math.hypot(x-ax-dx*s,z-az-dz*s)<w+pad;
    });
    const plants=[], heads=[], trees=[];
    const intake=createLateShrubIntake({cells:[],cfgs:[{key:'shrub'},{key:'shrubGrass'}],cellSize:280});
    const gbk=gbkPlazaPlanting({streetStreamer:{enqueueShrubs:(key,batch)=>{
      plants.push(...batch);
      assert.equal(intake.enqueue(key,batch),batch.length);
    }}});
    const frame=(x,z,a)=>({a,P:(u,v)=>[x+Math.cos(a)*u-Math.sin(a)*v,z+Math.sin(a)*u+Math.cos(a)*v]});
    const ring=points(data.find(r=>r.id===P.carrier).p);
    assert.ok(ring.every(([x,z])=>Math.hypot(x-P.x,z-P.z)+1<P.radius));
    assert.ok(P.deckY>.267 && P.deckY<.302);
    for(const id of Object.keys(P.approaches)){
      const samples=smoothAndResamplePolyline(points(data.find(r=>r.id===id).p),2.4);
      const {x,z}=samples[0];
      assert.ok(Math.hypot(x-P.x,z-P.z)<P.radius);
      if(id==='w403721014')assert.ok(Math.abs(Math.atan2(z-P.z,x-P.x)-P.facing)<.013);
      const geometry=[];
      addGbkPromenade({id,samples,frame,materials:{},baseY:-.15,safePoint:isOutsideSugbkSibling,hitsPublicRoad,
        emit:(_mat,g)=>{if(g)geometry.push(g);},box:()=>{},cyl:(x,z,y)=>{if(y<0)heads.push([x,z]);},
        putSafeTree:(x,z,sp)=>{assert.equal(sp,8);trees.push([x,z]);},putPlant:gbk.put});
      assert.ok(geometry.length>=5);
      for(const [i,g] of geometry.entries()){
        const v=g.attributes.position;
        for(let j=0;j<v.count;j++){
          if(v.getY(j)<0)continue;
          if(i===0)assert.ok(v.getY(j)>.267 && v.getY(j)<.302,'center paving above footway but below service road');
          else assert.ok(!hitsPublicRoad(v.getX(j),v.getZ(j),.1),'raised shoulders cannot run across a service road');
        }
        g.dispose();
      }
    }
    gbk.flush();
    assert.ok(heads.length>12 && heads.length%2===0);
    for(const [x,z] of [...heads,...trees]){
      assert.ok(Math.hypot(x-P.x,z-P.z)>P.radius,'no props or trees inside the circular deck');
      assert.ok(!hitsPublicRoad(x,z,1.5));
      for(const strip of protectedStrips)assert.ok(!inGbkField(x,z,strip),'promenade is a through route');
    }
    assert.equal(intake.stats().curatedShrubs,trees.length*3);
    t.diagnostic((suffix||'legacy')+': '+heads.length+' T-heads, '+trees.length+' native palms submitted, '+plants.length+' groundcover rows');
  }
});

