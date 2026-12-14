import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {initScbdDistrictEnv} from '../src/world/landmarks/scbd-district-env.js';
import {put3DText} from '../src/world/landmarks/text-3d.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {preparePacificRoadEdges} from '../src/world/streetscape/pacific-road-edges.js';
import {scbdPlantingMask} from '../src/world/vegetation/scbd-planting-mask.js';

for(const variant of ['','-canonical']) test('Pacific Place / Lot 6: fitted paths, service lanes, visitor gate '+variant,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+variant+'.json.gz',import.meta.url))));
  const q=data[0].q;
  const decode=p=>Array.from({length:p.length/2},(_,i)=>[p[i*2]*q,p[i*2+1]*q]);
  const ctx={REC:{b:[],a:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const roads=ctx.ROADS=data.filter(r=>r.k==='r'&&!r.y&&decode(r.p).some(([x,z])=>x>-2110&&x<-1830&&z>4580&&z<4820))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,decode(r.p),false)),y0:.302+(Number(r.id.slice(1))%17)/17*.014}));
  const idx=ctx.roadIntel=createRoadCorridorIndex(roads);
  const plan=ctx.pacificRoadEdges=preparePacificRoadEdges(q,roads);
  assert.ok(plan.habitat);
  for(const id of ['w1244186484','w1244186485']){
    const rd=roads.find(a=>a.r.id===id);
    for(const changes of [{o:0},{c:'footway'},{w:4},{tn:1},{underpass:true}]) {
      const changed=roads.map(a=>a===rd?{...a,r:{...a.r,...changes}}:a);
      const fallback=preparePacificRoadEdges(q,changed);
      assert.ok(!fallback.habitat&&!fallback.cuts.has('w1244186484')&&!fallback.cuts.has('w1244186485'));
    }
  }
  const mask=scbdPlantingMask(ctx), plants=[], meshes=[], builders=new Map();
  let gap=Infinity,tri=0,glyphs=0,beerTri=0,beerSigns=0;
  const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  ctx.streetStreamer={enqueueShrubs(key,items){if(key.startsWith('scbd-habitat-'))plants.push(...items)}};
  ctx.addDet=(id,fn)=>builders.set(id,fn);
  ctx.LMK={put(m,g,id,meta){
    if(!['w1244186471','ov_a2021a76ea'].includes(id))return;
    assert.ok(m);
    const p=g.attributes.position;
    assert.ok(p.array.every(Number.isFinite));
    if(meta?.owner==='w1244186471.beer-garden')beerTri+=(g.index?.count??p.count)/3;
    tri+=(g.index?.count??p.count)/3;
    for(let j=0;j<p.count;j++){
      const x=p.getX(j),z=p.getZ(j),d=idx.minGroundEdgeClearance(x,z,{maxDist:10,driveOnly:true});
      gap=Math.min(gap,d);
      assert.ok(d>0,'intrusion into asphalt: '+[x,p.getY(j),z,d]);
    }
    meshes.push(new THREE.Mesh(g,mat));
  }};
  const H={matScbdDark:mat, matScbdWhite:mat, mat3DWhite:mat, matGreenTer:mat, matRoofMech:mat,
    rectFrameOf:()=>({L:30,W:15}),insetRing:ctx.LK.safeInset,outsetRing:ctx.LK.offR,
    hollowRimMiter:ctx.LK.hollowParapet,putSafeRoofPack(){},
    putFrame3DText(f,u,v,y,dir,text,h,d,m,id,opts){
      assert.ok(['HABITAT PARK','KORI','SAOLA','BEER GARDEN'].includes(text));
      assert.equal(dir,['HABITAT PARK','BEER GARDEN'].includes(text)?-1:1);
      const [x,z]=f.P(u,v), before=meshes.length, prior=tri;
      put3DText(ctx.LMK,m,text,x,y,z,0,dir,h,d,id,opts.track,opts.embed??.14,opts);
      if(text==='BEER GARDEN'){beerSigns++;beerTri+=tri-prior;}
      glyphs+=meshes.length-before;
    }};
  Object.assign(ctx,{stoneLM:mat,matCyanGlass:mat,matAndesite:mat,box:ctx.LK.box,ext:ctx.LK.ext,cyl:ctx.LK.cyl});
  const win=globalThis.window; globalThis.window={};
  try{
    // Stop after registrations, before emitting the unrelated roundabout.
    const stop=Symbol('registered');
    ctx.addFeat=(kind,r)=>{if(r.id==='scbd_district_realm')throw stop;return -1};
    assert.throws(()=>initScbdDistrictEnv(ctx,H),err=>err===stop);
    for(const fid of ['w1244186471','ov_a2021a76ea']){
      const ring=ctx.orient([decode(data.find(r=>r.id===fid).r[0])])[0];
      builders.get(fid)({fid,ring});
    }
  } finally {globalThis.window=win}
  const ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0);
  const yAt=(x,z,h=2)=>{
    ray.set(new THREE.Vector3(x,h,z),down);
    return ray.intersectObjects(meshes,false)[0]?.point.y;
  };
  // Check interior samples, too: a long planter could span the lane even
  // with dry corners. Both private lanes need unobstructed vehicle headroom.
  let samples=0;
  for(const id of ['w1244186484','w1244186485']){
    const {pl}=roads.find(a=>a.r.id===id);
    for(let s=0;s<pl.L;s+=.40)for(const d of [-1.62,0,1.62]){
      const [x,z,tx,tz]=pl.at(s);
      assert.equal(yAt(x+d*tz,z-d*tx,6.5),undefined,'lane blocked: '+[id,x,z,s,d]);
      samples++;
    }
  }
  function floor(x,z){
    const y=yAt(x,z,2.6);
    assert.ok(y>.27&&y<.41,'blocked or missing walking surface: '+[x,z,y]);
    assert.ok(mask.owns(x,z));
  }
  for(let x=-2028;x<=-1894;x+=.28)if(x<-1942||x>-1925)for(const z of [4671.45,4672.65,4673.95])floor(x,z);
  for(let x=-1960;x<=-1958;x+=.4)for(let z=4673;z<4704;z+=.15){
    if(z>4679.79&&z<4683.57)continue;
    floor(x,z);
  }
  assert.equal(beerSigns,1);
  assert.ok(beerTri>0 && beerTri<1800, 'Lot 6B geometry + lettering: '+beerTri);
  assert.ok(glyphs>6&&tri-beerTri<9000&&plants.length>=80,JSON.stringify({glyphs,tri,plants:plants.length}));
  assert.equal(ctx.state.EXTRA_TREES.length,2);
  for(const [x,y,z] of [...plants,...ctx.state.EXTRA_TREES.map(([x,z,,,,,y])=>[x,y,z])]){
    assert.ok(mask.owns(x,z));
    assert.ok(Math.abs(yAt(x,z)-y)<.002,'floating plant '+[x,z,y,yAt(x,z)]);
    assert.ok(idx.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:12})>.65);
  }
  t.diagnostic(JSON.stringify({gap,tri,beerTri,plants:plants.length,glyphs,samples}));
});

