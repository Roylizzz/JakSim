import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Mesh, Raycaster, Vector3, DoubleSide, MeshBasicMaterial } from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { bankBuilding, paninLobby, senayanPorch, paninDriveThru, paninService, paninCanteen, paninMasjid } from '../src/world/landmarks/panin-senayan.js';
import { paninForecourts } from '../src/world/landmarks/panin-forecourts.js';
import { paninRows, paninStalls } from '../src/world/streetscape/panin-plan.js';
import { SENAYAN_PARKING_LOT_ZONES } from '../src/world/landmarks/senayan-precinct-plan.js';

const m=Object.fromEntries(('white acp cyan smoke bronze shop rail ink roof stone green blue red zinc turf paving '
  +'lawn yellow tactile tile glass').split(' ').map(k=>[k,new MeshBasicMaterial({name:k,side:DoubleSide})]));
m.label='PANIN BANK';
const env={REC:{b:[]},patch:m=>m,state:{EXTRA_TREES:[]}};
initMath(env);
await initLandmarkToolkit(env);
const {frame}=env.LK;
const ids=['w119772916','w119772925','w659759469','w659759472','w659759479','w659759487','w659759483','w659759485'];
const {orient,inRing}=env;
const cast=(list,xyz,dir,limit)=>new Raycaster(new Vector3(...xyz),new Vector3(...dir),0,limit).intersectObjects(list,false)[0];

function scene(file){
  const all=JSON.parse(gunzipSync(readFileSync('public/data/'+file+'.json.gz')));
  const pts2=p=>p.flatMap((v,i)=>i%2?[]:[[v*.5,p[i+1]*.5]]);
  const near=p=>p.some((x,i)=>!(i%2)&&x>=-6400&&x<=-5800&&p[i+1]>9500&&p[i+1]<10050);
  const buildings=all.filter(b=>b.k==='b'&&near(b.r[0])).map(b=>({id:b.id,ring:orient([pts2(b.r[0])])[0]}));
  const ROADS=all.filter(r=>r.k==='r'&&near(r.p)).map(r=>({r,pts:pts2(r.p)}));
  const ctx={...env,state:{EXTRA_TREES:[]},pts2,WORLD_ANCHORS:{},ROADS,REC:{a:all.filter(o=>o.k==='a')},
    inBld:(x,z)=>buildings.some(b=>inRing(x,z,b.ring))};
  const meshes=[],shrubs=[];
  ctx.LMK={put(mat,g,id){
    assert.ok(mat&&ids[id]&&g.attributes.position.array.every(Number.isFinite));
    const mesh=new Mesh(g,mat);
    mesh.name=mat.name; mesh.userData.fid=id; meshes.push(mesh);
  }};
  const saved=globalThis.window;
  globalThis.window={__EXTRA_SHRUBS:shrubs};
  let site;
  try{
    ids.forEach((id,fid)=>{
      const r=buildings.find(b=>b.id===id); assert.ok(r,id);r.fid=fid;
      if(fid<2)bankBuilding(ctx,m,r,!fid);
      else [senayanPorch,paninDriveThru,paninLobby,paninService,paninCanteen,paninMasjid][fid-2](ctx,m,r);
    });
    site=paninForecourts(ctx,m,0);
  }finally{if(saved===undefined)delete globalThis.window;else globalThis.window=saved;}
  return {ctx,meshes,buildings,site,shrubs};
}

for (const file of ['jakpus','jakpus-canonical']){
  const {ctx,meshes,buildings,site,shrubs}=scene(file);
  test(file+': Panin banks, canteen and mosque retain distinct shells and visible street-level glazing',()=>{
    assert.equal(new Set(meshes.map(o=>o.userData.fid)).size,8);
    const hit=(id,x,y,z)=>cast(meshes.filter(o=>o.userData.fid===id),[x,y,z],[0,-1,0],60);
    assert.equal(hit(6,-3102,20,4861)?.object.name,'zinc');
    assert.equal(hit(7,-3077,20,4848)?.object.name,'tile');
    assert.equal(hit(2,-2986,20,4873)?.object.name,'cyan');
    for(const fid of [0,1]){
      const bd=buildings.find(o=>o.id===ids[fid]);
      const e=ctx.LK.edges(bd.ring).find(e=>!fid?e.n[1]>.8&&e.l>27:e.l>50);
      const list=meshes.filter(o=>o.userData.fid===fid);
      const dir=[-e.n[0],0,-e.n[1]];
      const face=y=>cast(list,e.fr.P3(2.4,-2,y),dir,4);
      assert.equal(face(2.24)?.object.name,'shop');
      assert.equal(face(12.3)?.object.name,!fid?'smoke':'bronze');
      assert.ok(face(12.3).distance>2.44);
    }
  });
  test(file+': pass-through lanes stay open below both roofs',()=>{
    for(const [fid,x,z,tx,tz] of [[2,-2985.5,4873.5,8,-6],[3,-3022,4898.75,10,-7.5]]){
      const f=frame(x,z,Math.atan2(tz,tx)), own=meshes.filter(o=>o.userData.fid===fid);
      for(const offset of [-1.6,0,1.6])for(const y of [.41,1.8,3.7])
        assert.ok(!cast(own,f.P3(-7,offset,y),[f.u[0],0,f.u[1]],14),'blocked '+fid+' '+offset+' y='+y);
      assert.ok(cast(own,f.P3(0,0,.41),[0,1,0],10));
    }
  });
  test(file+': a single owner, 2 courts, no stalls or trunks in vehicle or walking lanes',t=>{
    const units=ctx.WORLD_ANCHORS.parkedVehicles,trees=ctx.state.EXTRA_TREES;
    t.diagnostic(JSON.stringify({bays:site.bays.length,units:units.length,beds:site.beds.length,trees:trees.length,shrubs:shrubs.length}));
    assert.ok(SENAYAN_PARKING_LOT_ZONES.find(z=>z.id==='stc_panin_lot')?.structuredOnly);
    assert.ok(site.bays.length>=85 && units.length>40 && units.length<site.bays.length);
    assert.ok(trees.length>=15 && shrubs.length>=55);
    assert.equal(meshes.filter(o=>o.name==='turf').length,4);
    for(const [x,z] of trees){
      assert.equal(paninStalls(x,z,.5),false);
      assert.equal(ctx.roadIntel.isOnGroundCarriageway(x,z,.9,{driveOnly:false}),false);
    }
    for(const {x,z,y,yaw,kind} of units){
      assert.ok(paninStalls(x,z));
      assert.equal(ctx.roadIntel.findGroundRoadAtFootprint(x,z,Math.cos(yaw),-Math.sin(yaw),kind==='moto'?1.08:2.45,kind==='moto'?.45:1,.02),null);
      assert.equal(y,.26);
    }
  });
}

test('Panin: neighbouring angled parking rows have separate oriented extents',()=>{
  for (let i=0;i<paninRows.length;i++) for(let j=0;j<i;j++){
    const rect=r=>{
      const u=(r.n-1)*r.step/2;
      return {x:r.x+r.tx*u,z:r.z+r.tz*u,axes:[[r.tx,r.tz,r.step*r.n/2],[-r.tz,r.tx,r.depth/2]]};
    };
    const a=rect(paninRows[i]),b=rect(paninRows[j]),axes=[...a.axes,...b.axes];
    const sep=axes.some(([t,n])=>Math.abs(t*(a.x-b.x)+n*(a.z-b.z))>axes.reduce((d,[x,z,l])=>d+l*Math.abs(t*x+n*z),0));
    assert.ok(sep,'overlap '+i+' and '+j);
  }
});

