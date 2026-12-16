import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { initMath } from '../src/core/math.js';
import { initRoads } from '../src/world/roads.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildSemanticWalkGraph } from '../src/sim/citywide-world-intelligence.js';
import { APL_JPO, APL_LANDINGS, APL_SPAN, aplJpoClear, initAplJpo } from '../src/world/streetscape/apl-jpo.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { aplFront } from '../src/world/landmarks/laguna-arrival.js';

async function fixture(file, mobileLite) {
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+file+'.json.gz',import.meta.url))));
  const q=data[0].q, pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const within=([x,z])=>x>-4195&&x<-3480&&z>-1120&&z<-640;
  const REC={b:[], l:[], w:[], a:[], r:[]}, DX={};
  for(const r of data){
    const p=r.p??r.r?.[0];
    if(REC[r.k] && p && (r.k==='w' || pts2(p).some(within))) REC[r.k].push(r);
    if(['sigMeta','xw','xwMeta','stop'].includes(r.k)) DX[r.k]=r;
  }
  const ctx={REC,DX,Qd:q,pts2,PICK:[],SX0:-4450,SX1:1185,SZ0:-1985,SZ1:7150,
    CFG:{mobileLite},loaderSet(){},tick0(){},addFeat:()=>1,scene:new THREE.Scene(),groundMat:()=>new THREE.MeshStandardMaterial(),patch:m=>m,rep:(s,a,b)=>s.replace(a,b),
    WORLD_ANCHORS:{crosswalks:[]},state:{},
    Buckets:class{add(){}flush(){return[]}},
    GB:class{p=[];add(){}put(){}slopedWall(){}box(){}tri(){}quad(){}cyl(){}},
    groundAttrs:g=>g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)),
    ribbon:()=>new THREE.BufferGeometry(),
  };
  initMath(ctx);
  const old=globalThis.window;
  globalThis.window={};
  try{await initRoads(ctx);await initLandmarkToolkit(ctx);}
  finally{globalThis.window=old;}
  return ctx;
}

for (const atlas of ['world','world-canonical']) for(const mobileLite of [false,true])
test('APL JPO: exact mapped span, road-safe supports, working NPC stair route '+atlas+' mobile='+mobileLite, async t=>{
  const ctx=await fixture(atlas,mobileLite);
  const {ROADS, roadIntel, WORLD_ANCHORS, REC, pts2}=ctx;
  const rd=ROADS.find(({r})=>r.id===APL_JPO);
  assert.ok(rd,'must participate in native road topology');
  assert.equal(rd.r.bk,'jpo');
  assert.deepEqual(rd.pl.p,APL_SPAN);
  const y=rd.yfn(0);
  const nGet=REC.b.filter(r=>/w277665612|w73204505[1-4]/.test(r.id));
  assert.equal(nGet.length,5,'check existing APL and four atlas stops');
  const solid=nGet.map(r=>pts2(r.r[0]));
  const clear=(x,z)=>roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:30});
  let low=50,total=0,roofTop=0,intrusion=null;
  ctx.matCoolGrey=Symbol('deck');ctx.matWhiteClean=Symbol('rails');ctx.matDarkCharc=Symbol('steel');
  ctx.addFeat=()=>1;

  ctx.LMK={put(mat,g,fid){
    assert.ok(mat); assert.equal(fid,1);
    g.computeBoundingBox();
    roofTop=Math.max(roofTop,g.boundingBox.max.y);
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    total+=(g.index?.count??p.count)/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),h=p.getY(i),z=p.getZ(i);
      assert.ok(solid.every(r=>!pointInRing(x,z,r)),'geometry penetrates APL or existing platform '+[x,h,z]);
      if(h<4.52){
        const m=clear(x,z);if(m<low){low=m;intrusion=[x,h,z];}
      }
    }
    g.dispose();
  }};
  initAplJpo(ctx);
  assert.equal(WORLD_ANCHORS.jpoStairs.length,2);
  assert.ok(rd.aplFoundations.length>=2);
  assert.ok(total>5000&&total<20000,'triangles: '+total);
  assert.ok(Math.abs(roofTop-(y+3))<.1);
  const {nav}=buildSemanticWalkGraph({roads:ROADS,jpoStairs:WORLD_ANCHORS.jpoStairs,includeCanonicalStations:false,
    roadNear:(x,z,_i,p)=>clear(x,z)<p});
  const mappedSidewalks=['w436537363','w732230682'].map(id=>ROADS.find(({r})=>r.id===id));
  assert.ok(mappedSidewalks.every(Boolean));
  const nodes=mappedSidewalks.map(rd=>{
    const p=rd.pl.p.at(-1);
    return nav.findNearestNode(...p,0,1.0)?.id ?? -1;
  });
  assert.ok(nodes.every(id=>id>=0));
  const path=[];
  nav.findPath(...nodes,path,2048,{requireComplete:true});
  assert.equal(path[0],nodes[0]);
  assert.equal(path.at(-1),nodes[1]);
  const route=path.map(i=>nav.nodes[i]);
  assert.ok(route.filter(n=>n.kind==='jpo').length>=6,'must go through the bridge, not through traffic');
  assert.equal(route.filter(n=>n.kind==='jpo_landing').length,2);
  const slope=Math.max(...route.slice(1).map((b,i)=>Math.abs(b.y-route[i].y)/Math.max(.1,Math.hypot(b.x-route[i].x,b.z-route[i].z))));
  const f=aplFront(ctx.LK.frame);
  assert.ok(!aplJpoClear(...f.P(15.1,15.65),4.8),'relocated palm crown clear in the planter');
  t.diagnostic(JSON.stringify({y,total,foundations:rd.aplFoundations.length,steps:route.length,slope,low,intrusion}));
  assert.ok(slope<=.57);
  assert.ok(low>.1,'stairstep, footing or handrail inside roadway '+intrusion);
});

test('APL public crossing boots before pedestrian graphs without waiting for CP retail landmarks',()=>{
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  const mount=main.indexOf("['aplJpo', () => initAplJpo(ctx)]");
  const flush=main.indexOf("['lmkFlushStage1',",mount);
  const npcs=main.indexOf("['trainsPedsLife',",flush);
  assert.ok(mount>0 && flush>mount && npcs>flush);
});
