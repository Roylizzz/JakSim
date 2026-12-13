import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initStreetFurniture} from '../src/world/streetscape/street-furniture.js';
import {preparePacificRoadEdges, fitPacificCrossing, putPacificRoadEdges} from '../src/world/streetscape/pacific-road-edges.js';
import {PP_SOUTH_ENTRY, PP_SIDE_LANDINGS} from '../src/world/streetscape/pacific-frontage-plan.js';
import {initMath} from '../src/core/math.js';
import {initRoads} from '../src/world/roads.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';

for(const suffix of ['','-canonical']) test('Pacific Place road/kerb ownership '+(suffix||'legacy'), async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const local=data.filter(r=>r.k==='r'&&pts2(r.p).some(([x,z])=>x>-2300&&x<-1690&&z>4400&&z<4700));
  const DX=Object.fromEntries(data.filter(r=>['sigMeta','xw','xwMeta','stop'].includes(r.k)).map(r=>[r.k,r]));
  const ctx={Qd:q,pts2,REC:{b:[],l:[],w:[],a:[],r:local},DX,SX0:-2600,SX1:-1650,SZ0:4200,SZ1:4900,
    loaderSet(){},tick0(){},scene:new THREE.Scene(),CFG:{},state:{},PICK:[],patch:m=>m,groundMat:k=>k,WORLD_ANCHORS:{crosswalks:[]}};
  initMath(ctx);
  const win=globalThis.window;
  globalThis.window={};
  const end=Symbol('zebra-flush'), captured=[], zebra=[];
  ctx.addFeat=(k,r)=>r.id??'';
  ctx.Buckets=class{add(){} flush(k){if(k===10)throw end; return []}};
  ctx.GB=class{add(){} put(){}};
  ctx.groundAttrs=g=>{g.setAttribute('aRoad',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*3),3));return g};
  ctx.ribbon=(pl,w,y,road,rd2,id,yfn,wfn,normal,asym)=>{
    const r=local.find(r=>r.id===id);
    if(r)captured.push({r,pl,y0:y,yfn,asym});
    if(w===3.2&&id===-1&&pl.p[0][1]===4567)zebra.push([pl.p[0],pl.p.at(-1),y]);
    return new THREE.BufferGeometry();
  };
  try {await assert.rejects(initRoads(ctx),err=>err===end)} finally {globalThis.window=win}
  const byId=new Map(captured.map(rd=>[rd.r.id,rd]));
  const plan=ctx.pacificRoadEdges;
  assert.equal(plan.cuts.size,8);
  assert.ok(plan.habitat);
  for(const [key,id] of [['entry','w1244186484'],['walk','w1244186485']]) {
    const {r,pl,y0}=byId.get(id);
    const [[lo,hi,both]]=plan.cuts.get(id);
    assert.equal(both,true);
    for(const [i,side] of plan.habitat[key].entries()) for(const [j,[x,y,z]] of side.entries()){
      const [u,v,tx,tz]=pl.at(j?hi-.14:lo+.14), d=(i?1:-1)*(r.w/2+.006);
      assert.ok(Math.hypot(x-u-tz*d,z-v+tx*d)<.002 && y===y0);
    }
  }
  assert.equal(plan.panels.filter(p=>p.open).length,6);
  const lines=ctx.WORLD_ANCHORS.crosswalks.filter(a=>a.p0[0]===-1896.5 && a.p0[1]===4567);
  assert.equal(lines.length,1);
  const path=lines[0].pl.p;
  assert.deepEqual(path,[[-1896.5,4567],[-1889.5,4567],[-1881,4567],[-1863,4567]]);
  assert.equal(zebra.length,3);
  const over=['w457844180','w650564059','w650447884'];
  for(const [i,[a,b,y]] of zebra.entries()){
    const rd=byId.get(over[i]);
    assert.ok(a[0]<b[0] && Math.abs(y-rd.y0-.018)<1e-8);
    if(i)assert.ok(a[0]>zebra[i-1][1][0]+2);
  }
  const runs=zebra.map(([a,b])=>[...a,...b]);
  assert.equal(fitPacificCrossing(plan,path,runs),undefined);
  const untouched=preparePacificRoadEdges(q,captured);
  assert.equal(fitPacificCrossing(untouched,path,runs.slice(0,2)),undefined);
  assert.equal(fitPacificCrossing(untouched,path.slice().reverse(),runs),undefined);
  assert.equal(untouched.cuts.size,5);
  assert.equal(preparePacificRoadEdges(1,captured).cuts.size,0);
  for(const changes of [{o:0},{w:6},{tn:1},{ly:-1},{y:4},{underpass:true}]){
    const rd=byId.get('w537600144');
    assert.equal(preparePacificRoadEdges(q,[{...rd,r:{...rd.r,...changes}}]).cuts.size,0);
  }
  const index=ctx.roadIntel=createRoadCorridorIndex(captured), mats={stone:'stone',cream:'cream',bronze:'bronze'};
  await initLandmarkToolkit(ctx);
  let tri=0, gap=Infinity;
  ctx.LMK={put(mat,g,fid){
    assert.equal(fid,81);assert.ok(mat);
    const p=g.attributes.position;
    tri+=p.count/3;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      const dist=index.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:10});
      if(dist<gap)gap=dist;
      assert.ok(dist>0,'road overlap '+[x,y,z,dist]);
    }
    g.dispose();
  }};
  putPacificRoadEdges(ctx,81,mats);
  assert.ok(tri>100 && tri<800);
  const {curb:[x,z],shelter:[sx],curbY}=PP_SOUTH_ENTRY;
  const d=PP_SIDE_LANDINGS;
  const openings=[[x,curbY,z],[sx,curbY,z]];
  for(const u of [d.westX,d.eastX])for(const w of [-d.offset,d.offset])openings.push([u,d.y,d.z+w]);
  assert.equal(openings.length,6);
  for(const [x,y,z] of openings){
    const panel=plan.panels.find(({open,from:[a,b]})=>open && a[1]===y && b[1]===y &&
      Math.hypot((a[0]+b[0])/2-x,(a[2]+b[2])/2-z)<.001);
    assert.ok(panel,'no paved connection at '+[x,z]);
    const rd=byId.get(panel.id);
    for(const [px,py,pz] of panel.to) {
      assert.equal(py,rd.y0);
      assert.ok(Math.abs(index.minGroundEdgeClearance(px,pz,{driveOnly:true,maxDist:10}))<.005);
    }
  }
  // Exercise the actual 4.2m sampling, decimation and indexed kerb mesh;
  // stop before transit furniture. Compare against the same run without cuts.
  async function kerbs(cuts){
    const probe={...ctx,ROADS:captured,roadIntel:index,SW:950,SD:700,
      DRIVE:new Set(['secondary','secondary_link','service']),ROADCLS:{service:[.302,2],secondary:[.444,5],secondary_link:[.422,5]},
      RAILPL:[],OCC:[],MODS:[],sanitizeGeometry(){},scene:new THREE.Scene(),WORLD_ANCHORS:{sidewalks:[]},
      DX:{...DX,get stop(){throw end}},pacificRoadEdges:{cuts},groundMat:()=>new THREE.MeshBasicMaterial({side:THREE.DoubleSide})};
    await assert.rejects(initStreetFurniture(probe),e=>e===end);
    const ray=new THREE.Raycaster();
    return (x,z)=>{
      ray.set(new THREE.Vector3(x,2,z),new THREE.Vector3(0,-1,0));
      return ray.intersectObjects(probe.MODS,false).length>0;
    };
  }
  const old=await kerbs(new Map()), current=await kerbs(plan.cuts);
  let blocked=0, kept=0;
  for(const [id,cuts] of plan.cuts){
    const {pl,r}=byId.get(id);
    for(const [a,b,both] of cuts)for(const sign of [-1,1]){
      const s=(a+b)/2, [x,z,tx,tz]=pl.at(s), off=sign*(r.w/2+.16);
      const u=x+tz*off,v=z-tx*off, before=old(u,v),after=current(u,v);
      if(both || sign<0){
        assert.equal(after,false,'blocked mouth '+[id,sign,s]);
        blocked+=Number(before);
      }else {
        assert.equal(after,before,'opposite kerb lost '+id);
        kept+=Number(after);
      }
    }
  }
  assert.ok(blocked>=6 && kept>=4);
  t.diagnostic(JSON.stringify({tri,gap,blocked,kept}));
});
