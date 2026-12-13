import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { SCBD_SEMANGGI_CURATION as plaza } from '../src/world/landmarks/scbd-semanggi.js';
import { SEMANGGI_QUADRANT_CURATION as towers } from '../src/world/landmarks/semanggi-quadrant.js';
import { mandiriTower,mandiriLobby,mandiriLink,mandiriHall,mandiriScreen } from '../src/world/landmarks/scbd-mandiri.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';

for(const suffix of ['','-canonical'])test('Mandiri: podium, through lane, signed towers and Sudirman media '+suffix,async()=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const points=r=>Array.from({ length:r.length/2 },(_,i)=>[r[i*2]*q,r[i*2+1]*q]);
  const shrubs=[];
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,mkArchSign:()=> 'screen',
    streetStreamer:{enqueueShrubs(_k,batch){shrubs.push(...batch);}}};
  initMath(ctx);await initLandmarkToolkit(ctx);
  const ring=id=>ctx.orient([points(data.find(r=>r.id===id).r[0])])[0];
  const roads=data.filter(r=>r.k==='r'&&!r.y&&points(r.p).some(([x,z])=>x>-2320&&x<-2020&&z>4360&&z<4660))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),false))}));
  const corridor=createRoadCorridorIndex(roads);
  const m=Object.fromEntries('glass smoke metal granite white gold light soil paving stone dark roof'.split(' ').map(s=>[s,s]));
  const sites={w113880139:mandiriTower,w656621434:mandiriTower,w656621435:mandiriLobby,w656621436:mandiriLink,w114060789:mandiriHall,ov_beed6b3544:mandiriScreen};
  const bad=[];
  let tris=0;
  for(const [id,emit] of Object.entries(sites)){
    const host=(towers[id]||plaza[id]);
    assert.ok(host?.own,id);
    const r=ring(id);
    let maximum=-Infinity,minimum=Infinity,waves=0,display=0;
    const tiers=[];
    const check=(x,z,mat)=>{
      const d=corridor.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:15});
      if(d<.14&&bad.length<10)bad.push([id,mat,x,z,d]);
    };
    ctx.LMK={put(mat,g,fid){
      assert.ok(mat,id);assert.equal(fid,586);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      tris+=(g.index?.count??p.count)/3;
      g.computeBoundingBox();const {min,max}=g.boundingBox;
      minimum=Math.min(minimum,min.y);maximum=Math.max(maximum,max.y);
      if(mat==='gold')waves++;
      if(mat==='screen'){
        display++;
        const uv=g.attributes.uv;
        assert.equal(uv.count,p.count);
        assert.equal(uv.getX(0),0);assert.equal(uv.getX(uv.count-2),1);
      }
      if(mat==='light'&&min.y>110){
        tiers.push(max.x-min.x);
        const corners=new Set();
        for(let i=0;i<p.count;i++)corners.add(p.getX(i)+','+p.getZ(i));
        assert.equal(corners.size,8);
      }
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        if(y<5.25)check(x,z,mat);
        if(y>110.5)assert.ok(pointInRing(x,z,r),'crown overhang '+id);
      }
      // A long apron or doorway can straddle a lane even when all its
      // vertices are outside. Probe the edges of each low triangle.
      const index=g.index;
      const v=i=>index?index.getX(i):i;
      if(min.y<5.25)for(let i=0;i<(index?.count??p.count);i+=3){
        for(let j=0;j<3;j++){
          const a=v(i+j),b=v(i+(j+1)%3);
          if(Math.min(p.getY(a),p.getY(b))>5.25)continue;
          const x=p.getX(a),z=p.getZ(a),dx=p.getX(b)-x,dz=p.getZ(b)-z;
          const samples=Math.ceil(Math.hypot(dx,dz)*2);
          for(let k=1;k<samples;k++)check(x+dx*k/samples,z+dz*k/samples,mat);
        }
      }
      g.dispose();
    }};
    emit(ctx,{ring:r,fid:586},m,id==='w656621434');
    assert.ok(Math.abs(maximum-host.h)<1,id+' top '+maximum);
    if(emit===mandiriTower){
      assert.ok(waves>=2);
      assert.equal(tiers.length,4);
      assert.ok(tiers.every((w,i)=>i===0||w<tiers[i-1]-1));
    }
    if(emit===mandiriLink)assert.ok(minimum>5.4);
    if(emit===mandiriScreen)assert.equal(display,1);
  }
  assert.ok(shrubs.length>30);
  assert.ok(ctx.state.EXTRA_TREES.length>=3);
  for(const [x,,z] of shrubs)assert.ok(corridor.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:15})>.7,'shrub near road '+[x,z]);
  assert.deepEqual(bad,[]);
  assert.ok(tris<40000,'triangle budget: '+tris);
});
