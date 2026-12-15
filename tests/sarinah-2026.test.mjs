import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import test from 'node:test';
import {Vector3} from 'three';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {buildSarinahPodium, buildSarinahTower, SKYDECK} from '../src/world/landmarks/sarinah-2026.js';
import {THAMRIN_CORRIDOR_CURATION} from '../src/world/landmarks/thamrin-corridor.js';
import {buildSarinahApproach,RAMP_START,RAMP_END} from '../src/world/streetscape/sarinah-halte.js';
import {buildSarinahLanding,normalizeSarinahBusway} from '../src/world/streetscape/sarinah-jpo.js';

for(const mode of ['','-canonical']) {
  const raw=JSON.parse(gunzipSync(readFileSync('public/compiled/world'+mode+'.json.gz')));
  const points=p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]*raw[0].q,p[i*2+1]*raw[0].q]);
  const ring=id=>points(raw.find(r=>r.id===id).r[0]);
  const ctx={REC:{b:[]},state:{EXTRA_TREES:[]},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  for(const r of raw) if(r.k==='r')normalizeSarinahBusway(r);
  const roads=createRoadCorridorIndex(raw.filter(r=>r.k==='r'&&!r.y&&r.p&&points(r.p).some(([x,z])=>
    x>-610&&x<-300&&z>280&&z<595)).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,points(r.p),false))})));
  const clearance=(x,z)=>roads.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:40});

  assert.ok(clearance(-486.5,388)<0,'must see actual busway');
  test('Skydeck is the shared datum, not the office roof; street/terrace plants have support '+mode,t=>{
    ctx.FT=[{},{}]; const beds=[],parts=[];
    ctx.streetStreamer={enqueueShrubs:(_,rows)=>beds.push(...rows)};
    const mats=Object.fromEntries('wall cream weave glass blue metal stone dark roof paver wood lamp plant red amber bronze granite carmine'.split(' ').map(k=>[k,k]));
    let triangles=0, min=Infinity;
    ctx.LMK={put(mat,g,fid,meta){
      assert.ok(mat && [0,1].includes(fid) && meta.owner.startsWith('sarinah'));
      g.computeBoundingBox();
      const {min:lo,max:hi}=g.boundingBox;
      assert.ok([...lo,...hi].every(Number.isFinite));
      if(fid===1)assert.ok(lo.y>=SKYDECK-.002);
      const p=g.attributes.position;
      triangles+=(g.index?.count||p.count)/3;
      parts.push({mat,lo,hi,fid});
      g.dispose();
    }};
    buildSarinahPodium(ctx,{ring:ring('w97550317'),fid:0},mats);
    buildSarinahTower(ctx,{ring:ring('w1514023978'),fid:1},mats);
    assert.equal(THAMRIN_CORRIDOR_CURATION.w97550317.h,SKYDECK);
    assert.equal(THAMRIN_CORRIDOR_CURATION.w1514023978.h,74);
    const tops=ctx.FT.map(f=>f.top);
    for(const {hi,fid} of parts)assert.ok(hi.y<=tops[fid]+.002);
    assert.ok(parts.some(p=>p.fid===1 && p.hi.y===74 && p.mat==='roof'));
    assert.ok(parts.find(p=>!p.fid&&p.hi.y===SKYDECK&&p.hi.x-p.lo.x>70));
    assert.ok(parts.some(p=>p.mat==='wood' && Math.abs(p.hi.y-12.28)<.001 && p.lo.x<-459));
    assert.ok(beds.length>85);
    const trees=ctx.state.EXTRA_TREES;
    assert.equal(trees.filter(r=>r[6]>SKYDECK).length,10);
    for(const [x,z,,,,,base] of trees){
      assert.ok(parts.some(({lo,hi})=>lo.x<=x&&hi.x>=x&&lo.z<=z&&hi.z>=z&&Math.abs(hi.y-base)<.003),
        'unsupported tree '+[x,z,base]);
      if(base<4) min=Math.min(min,clearance(x,z));
    }
    assert.ok(Number.isFinite(min)&&min>.8,'tree centre to road '+min);
    assert.ok(triangles<32500,'geometry budget '+triangles);
    t.diagnostic(JSON.stringify({triangles,trees:trees.length,shrubs:beds.length,min}));
  });

  test('M.H. Thamrin: no planter, post or rail blocks the north approach or a bus lane '+mode,t=>{
    const HG=[],SG=[],plants=[], atlas={UV_BUSWAY:'busway'}, top=1.4;
    let min=Infinity;
    function box(arr,w,h,d,x,y,z,frame,col,tilt=0){
      if(!tilt && h<.04 && y<.7)return; // lane paint
      if(y-h/2>6)return; // overhead lamp arms
      for (const s of [-1,1])for(const b of [-1,1]){
        const v=new Vector3(x+s*w*.5*Math.cos(tilt),0,z+b*d*.5).applyMatrix4(frame);
        const gap=clearance(v.x,v.z);
        assert.ok(gap>.14,'clearance '+[gap,v.x,v.z,w,h,d]);
        min=Math.min(min,gap);
      }
      if(y-h/2>1.48&&y-h/2<3.42) assert.ok(Math.abs(z)-d/2>1.12,'blocked tactile corridor');
      arr.push({w,h,d,x,y,z,frame,tilt});
    }
    buildSarinahApproach({streetStreamer:{enqueueShrubs:(_,v)=>plants.push(...v)}},
      {box,HG,SG,addSignQuad:(arr,...v)=>arr.push(v),uvSign:'portal',atlas,top});
    assert.equal(SG.length,3);
    assert.equal(plants.length,70);
    for(const [x,,z] of plants)min=Math.min(min,clearance(x,z)-.26);
    assert.ok(Number.isFinite(min)&&min>.14,'bus lane clearance '+min);
    const deck=HG.find(r=>r.d===4.16);
    for(const s of [-1,1]){
      const u=deck.x+s*deck.w/2*Math.cos(deck.tilt);
      const p=new Vector3(u,0,0).applyMatrix4(deck.frame);
      const target=s<0?RAMP_START:RAMP_END;
      assert.ok(Math.hypot(p.x-target[0],p.z-target[1])<.01);
      if(s>0)assert.ok(Math.abs(deck.y+deck.h/2+deck.w/2*Math.sin(deck.tilt)-top)<.003);
    }
    t.diagnostic('minimum clear distance '+min.toFixed(3)+' m');
  });

  test('Both JPO lift shafts, footings and stair runs stay out of traffic '+mode,t=>{
    const anchors={};let min=Infinity;
    const sample=(x,z)=>{min=Math.min(min,clearance(x,z))};
    for(const east of [false,true]) {
      buildSarinahLanding({east,x0:east?-475:-519.5,z0:east?470:468,yTop:5.6,anchors,
        jpoBox:(_arr,w,h,d,x,y,z)=>{
          if(y-h/2>4.6)return;
          for(const s of [-1,1])for(const b of [-1,1])sample(x+s*w/2,z+b*d/2);
        },
        buildFlight:(x,z,y,x1,z1,y1,w)=>{
          for(let j=0;j<50;j++)for(const s of [-1,1])sample(x+s*w/2,z+(z1-z)*j/50);
        }});
    }
    assert.equal(anchors.jpoStairs.length,2);
    assert.ok(Number.isFinite(min)&&min>.05,'clearance '+min);
    t.diagnostic('minimum clear distance '+min.toFixed(3)+' m');
  });
}
