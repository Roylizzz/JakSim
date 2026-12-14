import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { buildPcpShaft, buildPcpBase } from '../src/world/landmarks/scbd-pcp-lot10.js';
const mats=Object.fromEntries('light silver dark white glass lobbyGlass orange red deck coping liner water metal soil timber stone'.split(' ').map(k=>[k,k]));

for(const variant of ['','-canonical']) test('PCP one owner at grade, trussed crown and two arrival portals '+variant,async()=>{
  const rs=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+variant+'.json.gz',import.meta.url))));
  const q=rs[0].q;
  const p=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const footprint=id=>p(rs.find(r=>r.id===id).r[0]);
  const shrubs={}, ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m,streetStreamer:{enqueueShrubs(k,s){shrubs[k]=s}}};
  initMath(ctx);await initLandmarkToolkit(ctx);
  ctx.roadIntel=createRoadCorridorIndex(rs.filter(r=>r.k==='r'&&!r.y&&p(r.p).some(([x,z])=>x>-2200&&x<-2010&&z>4780&&z<4955)).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,p(r.p),false))})));
  const tower=footprint('w498714773'),podium=footprint('w1244589742');
  const count={red:0,orange:0,light:0,lobbyGlass:0};
  let total=0, min=Infinity, highest=0, low=Infinity, signs=0;
  ctx.LMK={put(m,g,id){
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    if(m in count) count[m]++;
    total+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(y<6)min=Math.min(min,ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:12}));
      if(id===2){
        assert.ok(pointInRing(x,z,tower),'tower envelope '+[x,y,z,m]);
        low=Math.min(low,y);
        highest=Math.max(highest,y);
      }else assert.equal(id,1);
    }
    g.dispose();
  }};
  buildPcpBase(ctx,{fid:1,ring:ctx.orient([podium])[0]},mats,()=>signs++);
  const {plate}=buildPcpShaft(ctx,{fid:2,ring:ctx.orient([tower])[0]},mats);
  const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  assert.ok(Math.abs(length(plate[0],plate[1])-45.5)<1e-6);
  assert.ok(Math.abs(length(plate[1],plate[2])-55.1)<1e-6);
  assert.ok(min>.6 && low>=31.4 && highest===209.25,JSON.stringify({min,low,highest}));
  assert.deepEqual(count,{red:2,orange:3,light:2,lobbyGlass:1});
  assert.equal(signs,1);
  assert.ok(shrubs['pcp-apron'].length>=28);
  assert.ok(shrubs['pcp-upper-view'].every(([x,y,z])=>y>180&&pointInRing(x,z,tower)));
  assert.ok(total<11600, 'triangles: '+total);
});
