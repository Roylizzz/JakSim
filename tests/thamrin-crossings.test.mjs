import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initStreetFurniture} from '../src/world/streetscape/street-furniture.js';
import {thamrinVerge} from '../src/world/streetscape/thamrin-verge.js';
import {prepareThamrinFrontage,platformEdge} from '../src/world/streetscape/thamrin-frontage.js';
import {initMath} from '../src/core/math.js';
import {initRoads} from '../src/world/roads.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';

async function fixture(suffix,full=false){
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const local=data.filter(r=>r.k==='r'&&pts2(r.p).some(([x,z])=>full ?
    x>-660&&x<-338&&z> -400&&z<2190 : x>-580&&x<-412&&z> -125&&z<871));
  const DX=Object.fromEntries(data.filter(r=>['sigMeta','xw','xwMeta','stop'].includes(r.k)).map(r=>[r.k,r]));
  const source=JSON.stringify([DX.xw,DX.xwMeta]);
  const ctx={Qd:q,pts2,REC:{b:[],l:[],w:[],a:[],r:local},DX,SX0:-720,SX1:-270,SZ0:full?-425:-250,SZ1:full?2145:1020,
    loaderSet(){},tick0(){},scene:new THREE.Scene(),CFG:{},state:{},PICK:[],patch:m=>m,groundMat:k=>k,WORLD_ANCHORS:{crosswalks:[]}};
  initMath(ctx);
  const win=globalThis.window;
  globalThis.window={};
  const paint=[]; const end=Symbol('zebra-flush'), captured=[];
  ctx.addFeat=(k,r)=>r.id??'';
  ctx.Buckets=class{add(){} flush(k){if(k===10)throw end; return []}};
  ctx.GB=class{add(){} put(){} slopedWall(){} box(){} cyl(){} beam(){}};
  ctx.groundAttrs=g=>{g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));return g};
  ctx.ribbon=(pl,w,y,road,rd2,id,yfn,wfn,normal,asym)=>{
    if(id===-1&&w===3.2&&y>.60)paint.push(pl.p);
    const r=local.find(r=>r.id===id);
    if(r)captured.push({r,pl,y0:y,yfn,asym,finish:rd2[1]});
    return new THREE.BufferGeometry();
  };
  try {await assert.rejects(initRoads(ctx),err=>err===end)} finally {globalThis.window=win}
  const byId=new Map(captured.map(rd=>[rd.r.id,rd]));
  const index=ctx.roadIntel=createRoadCorridorIndex(captured);
  return {ctx,data,q,DX,source,paint,captured,byId,index,end};
}

for(const suffix of ['','-canonical']) test('Thamrin crossings & frontage '+(suffix||'legacy'), async t=>{
  const {ctx,q,DX,source,paint,captured,byId,index,end}=await fixture(suffix);
  async function kerbs(thamrinFrontage){
    const probe={...ctx,ROADS:captured,roadIntel:index,SW:950,SD:700,
      DRIVE:new Set(['primary','secondary','secondary_link','service','busway']),ROADCLS:{primary:[.488,6],busway:[.592,5],service:[.302,2],secondary:[.444,5],secondary_link:[.422,5]},
      RAILPL:[],OCC:[],MODS:[],sanitizeGeometry(){},scene:new THREE.Scene(),WORLD_ANCHORS:{sidewalks:[]},
      DX:{...DX,get stop(){throw end}},thamrinFrontage,groundMat:()=>new THREE.MeshBasicMaterial({side:THREE.DoubleSide})};
    await assert.rejects(initStreetFurniture(probe),e=>e===end);
    const ray=new THREE.Raycaster();
    return (x,z)=>{
      ray.set(new THREE.Vector3(x,2,z),new THREE.Vector3(0,-1,0));
      return ray.intersectObjects(probe.MODS,false).length>0;
    };
  }


  const plan=ctx.thamrinFrontage;
  const arms=ctx.WORLD_ANCHORS.crosswalks.filter(a=>a.crossingArm);
  assert.equal(new Set(arms.map(a=>a.crossingArm)).size,8);
  assert.equal(arms.length,8);
  assert.equal(plan.omit.size,6);
  assert.equal(source,JSON.stringify([DX.xw,DX.xwMeta]));
  assert.equal(prepareThamrinFrontage(DX,1,captured),undefined);
  const noNorth=captured.filter(rd=>rd.r.id!=='w449551337'&&rd.r.id!=='w521425772');
  assert.equal(prepareThamrinFrontage(DX,q,noNorth),undefined);
  assert.equal(ctx.WORLD_ANCHORS.crosswalks.filter(a=>a.kind==='proc'&&a.mid[0]>-530&&a.mid[0]<-461&&a.mid[1]>-60&&a.mid[1]<810&&Math.abs(a.mid[1]-538.5)>3).length,0);
  assert.ok(paint.length>=12);
  for(const [a,b] of paint){
    const dx=Math.abs(b[0]-a[0]),dz=Math.abs(b[1]-a[1]);
    assert.ok(Math.min(dx,dz)<.12*Math.max(dx,dz),'no diagonal shortcuts');
    for(const [x,z] of [a,b,[(a[0]+b[0])/2,(a[1]+b[1])/2]]){
      assert.ok(plan.reserved(x,z));
      assert.ok(index.minGroundEdgeClearance(x,z,{maxDist:5})<.1,'stripe off driving surface');
    }
  }
  for(const id of ['w1558807237','w1514024005']){
    const walk=byId.get(id);
    assert.equal(walk.finish,72);
    for(const [x,z] of walk.pl.p){
      if(z<400||z>530.5||x> -465)continue;
      assert.ok(index.minGroundEdgeClearance(x,z,{maxDist:5})>1.05,'buried sidewalk at '+x+','+z);
      assert.ok(plan.reserved(x,z));
    }
  }
  const before=await kerbs(null),after=await kerbs(plan);
  let hits=0,blocked=0;
  const sample=(x,z)=>{hits+=+before(x,z);blocked+=+after(x,z)};
  for(const a of arms){
    for(let s=.08;s<=a.L;s+=.19){
      const [x,z]=a.pl.at(s);
      sample(x,z);
    }
  }
  const onCrossing=hits;
  assert.ok(onCrossing>0);
  for(const id of ['w974945524','w1106890736','w458631462','w1107211039','w458631448']){
    const {pl}=byId.get(id);
    for(let s=.08;s<pl.L;s+=.16){
      const [x,z]=pl.at(s);
      if(plan.reserved(x,z))sample(x,z);
    }
  }
  t.diagnostic(paint.length+' paint runs; kerb hits on crossings '+onCrossing+', incl. service drives '+hits+' -> '+blocked);
  assert.ok(hits>onCrossing);
  assert.equal(blocked,0);
});

for(const suffix of ['','-canonical']) test('Patung Kuda to Dukuh Atas: physical street footprints '+(suffix||'legacy'), async t=>{
  const {ctx, data, source, DX, byId, captured, paint, index}=await fixture(suffix,true);
  assert.equal(source,JSON.stringify([DX.xw,DX.xwMeta]));
  const verge=thamrinVerge({...ctx,ROADS:captured,REC:{...ctx.REC,b:data.filter(b=>b.k==='b')}});
  // The old CFD promenade's west row, including the pair on the screenshot.
  // The second conflicts with the access at w458631475 as well as the road.
  for(let i=0;i<11;i++){
    const x=-518.6,z=554.7+18.06*i;
    assert.ok(index.minGroundEdgeClearance(x,z,{maxDist:6})<.8);
    assert.ok(verge.publicEdge(x,z,1));
    assert.ok(!verge.available(x,z,.825,2.6));
  }
  const bays=verge.plan(),median=verge.refuges();
  const moved=bays.filter(b=>b.x< -522&&b.z>593&&b.z<675);
  for(const kind of ['tree','bed','bench'])assert.ok(moved.some(b=>b.kind===kind));
  for(const sign of [-1,1])for(const [a,b] of [[-270,365],[550,960],[1550,1990]]){
    assert.ok(bays.filter(p=>p.sign===sign&&p.z>a&&p.z<b).length>12,'missing edge '+sign+' from '+a);
  }
  assert.ok(bays.length>210&&median.length>65);
  const all=[...bays,...verge.wahidBays(),...median.map(p=>({...p,halfX:p.tree?1.38:.76,halfZ:p.tree?1.45:1.96}))];
  let samples=0;
  for(const p of all){
    for(const dx of [-p.halfX,0,p.halfX])for(const dz of [-p.halfZ,0,p.halfZ]){
      const x=p.x+dx,z=p.z+dz;
      assert.ok(!verge.building(x,z)&&!verge.reserved(x,z)&&!verge.road(x,z),'site conflict at '+x+','+z);
      assert.ok(index.minGroundEdgeClearance(x,z,{maxDist:5})>=0,'on asphalt at '+x+','+z);
      samples++;
    }
  }
  for(const id of ['w721544619','w453631218']) {
    assert.equal(platformEdge(id,-1,470),true);
    assert.equal(platformEdge(id,1,470),false);
    assert.equal(platformEdge(id,-1,550),false);
  }
  for(const id of ['w1370010725','w453631217','w1252846327','w1214084110']){
    const {r}=byId.get(id);
    assert.deepEqual([r.ln,r.w],[1,3.6],id);
  }
  for(const id of ['w1263586497','w449551306','w1288769140','w1105764508','w689908508']){
    const {r}=byId.get(id);
    assert.ok(r.w/r.ln>=3,id+' impossible width '+r.w);
  }
  const through=createRoadCorridorIndex(captured.filter(({r})=>r.c==='primary'&&r.n==='Jalan Jenderal Sudirman'));
  for(const id of ['w1263520655','w1263553276']){
    const {r,pl}=byId.get(id);
    assert.equal(byId.get(id).finish,64,'bike path must not use pedestrian tiles');
    assert.ok(pl.L>450);
    // Endpoint merges retain original topology. Check the continuous track between tapers.
    for(let s=15;s<pl.L-15;s+=.5){
      const [x,z]=pl.at(s);
      assert.ok(through.minGroundEdgeClearance(x,z,{maxDist:6})>r.w*.5+.22,'lost cycle track '+id+' at '+z);
    }
  }
  for(const id of ['w1263586493','w1263586489','w1263520672','w1263586480','w1214084107','w1263586466']){
    const {pl,finish}=byId.get(id);
    assert.equal(finish,72,'guide should follow walk');
    const bike=createRoadCorridorIndex([byId.get('w1263520655'),byId.get('w1263553276')]);
    for(let s=6;s<pl.L-6;s+=.5){
      const [x,z]=pl.at(s);
      assert.ok(bike.minGroundEdgeClearance(x,z,{maxDist:4,driveOnly:false})>=1,'bike/ped overlap '+id+' '+s);
      assert.ok(ctx.thamrinFrontage.treeConflict(x,z),'can plant over pedestrian route '+id);
    }
  }
  assert.ok(ctx.thamrinFrontage.treeConflict(-523,556),'tree at untagged guidance strip');
  assert.ok(!ctx.thamrinFrontage.treeConflict(-526.3,599.33),'valid planter rejected');
  const tosari=ctx.WORLD_ANCHORS.crosswalks.filter(a=>a.crossingArm==='tosari-zigzag');
  assert.equal(tosari.length,1);
  assert.ok(tosari[0].pl.p.length===13&&tosari[0].L>70);
  for(const [x,z] of [[-497.5,387.5],[-486.5,388],[-489.5,1555.5],[-482.5,1544]]){
    assert.ok(paint.some(([a,b])=>x>=Math.min(a[0],b[0])&&x<=Math.max(a[0],b[0])&&
      Math.abs((a[1]+b[1])/2-z)<.45),'missing busway paint at '+x+','+z);
  }
  t.diagnostic(bays.length+' verge + '+median.length+' median candidates; '+samples+' physical clearance samples including Wahid Hasyim');
});
