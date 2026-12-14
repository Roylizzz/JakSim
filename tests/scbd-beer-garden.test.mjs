import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {buildBeerGarden,lot6NorthBays} from '../src/world/landmarks/scbd-beer-garden.js';
import {put3DText} from '../src/world/landmarks/text-3d.js';

for(const mode of ['', '-canonical'])test('SCBD Lot 6B: separate western threshold, cut-through trellis and native planting '+mode, async()=>{
  const rows=JSON.parse(gunzipSync(readFileSync('public/compiled/world'+mode+'.json.gz')));
  const {q,o:[lon,lat,kx,kz]}=rows[0];
  const fid='w1244186471', raw=rows.find(row=>row.id===fid).r[0];
  const ring=Array.from({length:raw.length/2},(_,i)=>[q*raw[2*i],q*raw[2*i+1]]);
  const site=lot6NorthBays(ring), plants=[], signs=[], meshes=[];
  assert.ok((106.8092463-lon)*kx<site.split && (106.8093525-lon)*kx>site.split);
  assert.ok((lat+6.2260028)*kz>site.z && (lat+6.2260899)*kz<site.z+15);
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m,streetStreamer:{enqueueShrubs:(_,a)=>plants.push(...a)}};
  initMath(ctx); await initLandmarkToolkit(ctx);
  const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  ctx.LMK={put(m,g,id,meta){
    assert.equal(id,fid); assert.ok(m);
    g.computeBoundingBox();
    assert.ok(g.boundingBox.max.x<site.split && g.boundingBox.min.x>=site.x);
    assert.ok(g.boundingBox.max.z<=4699.5 && g.boundingBox.min.z>=4683);
    assert.ok(g.boundingBox.max.y<=8);
    const mesh=new THREE.Mesh(g,mat);
    mesh.name=meta?.role??'letters'; meshes.push(mesh);
  }};
  const m=Object.fromEntries('paving iron glass canopyGlass timber brass cream soil roof light stone'.split(' ').map(k=>[k,k]));
  function label(f,u,v,y,dir,text,h,d,ink,id,opts){
    const [x,z]=f.P(u,v);
    signs.push([text,dir]);
    put3DText(ctx.LMK,ink,text,x,y,z,0,dir,h,d,id,opts.track,opts.embed);
  }
  assert.equal(buildBeerGarden(ctx,{fid,ring:ring.map(([x,z])=>[x+20,z])},m,label),false);
  assert.equal(meshes.length,0);
  assert.equal(buildBeerGarden(ctx,{fid,ring},m,label),true);
  assert.deepEqual(signs,[['BEER GARDEN',-1]]);
  assert.equal(meshes.filter(o=>o.name==='superscript').length,3);
  assert.equal(meshes.filter(o=>o.name==='letters').length,10);
  const ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0);
  function cast(x,y,z,dir=down) {
    ray.set(new THREE.Vector3(x,y,z),dir);
    return ray.intersectObjects(meshes,false)[0];
  }
  const south=new THREE.Vector3(0,0,1);
  for(const x of [6.32,6.71,7.72,8.02]){
    for(let z=-1.72;z<3.85;z+=.20){
      const y=cast(site.x+x,2.6,site.z+z)?.point.y;
      assert.ok(y>.30 && y<.40,'continuous clear threshold '+[x,y,z]);
    }
    assert.equal(cast(site.x+x,1.7,site.z-1,south)?.object.name,'door');
  }
  for(const [x,y,z] of plants){
    const hit=cast(x,y+.08,z);
    assert.ok(hit?.object.name==='planter' && Math.abs(hit.point.y-y)<.002);
  }
  assert.ok(plants.length>=30 && plants.some(p=>p[1]>5));
  const covered=cast(site.x+2.92,9,site.z+4.39);
  assert.equal(covered.object.name,'skylight');
  assert.equal(cast(site.x+2.92,6,site.z+4.39).object.name,'deck');
  assert.ok(cast(site.x+10.40,9,site.z+4.39).point.y>covered.point.y);
  for(const o of meshes)o.geometry.dispose();
  mat.dispose();
});
