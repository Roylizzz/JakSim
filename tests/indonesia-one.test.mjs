import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Mesh, Raycaster, Vector3, DoubleSide, MeshBasicMaterial } from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildOneTower, buildOneAnnex, joinIndonesiaOne } from '../src/world/landmarks/indonesia-one.js';
import { THAMRIN_CFD_SHOWCASE_CURATION as sites } from '../src/world/landmarks/thamrin-cfd-showcase.js';

const names='glass champagne metal graphite concrete fascia stone red orange yellow white blue paving asphalt';
const materials=Object.fromEntries(names.split(' ').map(name=>[name,new MeshBasicMaterial({name,side:DoubleSide})]));
const env={REC:{b:[]},patch:m=>m,state:{EXTRA_TREES:[]}};
initMath(env);
await initLandmarkToolkit(env);
const ids=['w851599145','w851599144','w851599143'];
function emit(file){
  const all=JSON.parse(gunzipSync(readFileSync('public/data/'+file+'.json.gz')));
  const meshes=[],ctx={...env,WORLD_ANCHORS:{parkedVehicles:[]},FT:[{},{},{}]};
  ctx.LMK={put(mat,g,fid,meta){
    assert.ok(mat&&ids[fid]&&meta.owner==='indonesia-one'&&g.attributes.position.array.every(Number.isFinite));
    const mesh=new Mesh(g,mat);
    mesh.name=meta.role;mesh.userData.fid=fid;meshes.push(mesh);
  }};
  const hosts=ids.map((id,fid)=>{
    const r=all.find(b=>b.id===id);
    assert.equal(sites[id].own,true); assert.equal(sites[id].h,r.h);
    const a=r.r[0],ring=env.orient([a.flatMap((x,i)=>i%2?[]:[[x/2,a[i+1]/2]])])[0];
    const [cx,cz]=env.centroid(ring);
    return {r,cx,cz,ring,fid};
  });
  const [n,s,a]=hosts;
  buildOneTower(ctx,n,materials);
  buildOneTower(ctx,s,materials);
  buildOneAnnex(ctx,a,materials);
  joinIndonesiaOne(ctx,n,s,materials);
  const roads=all.filter(b=>b.k==='r'&&['w453439712','w1466835946'].includes(b.id));
  return {ctx,hosts,meshes,roads};
}
const cast=(list,x,z,top,dy)=>new Raycaster(new Vector3(x,top,z),new Vector3(0,-1,0),0,dy)
  .intersectObjects(list,false)[0];

for(const file of ['jakpus','jakpus-canonical']){
  const {ctx,hosts,meshes,roads}=emit(file);
  test(file+': two separately owned bridge halves, full bearing inside both rotated towers',()=>{
    for(const [part,levels] of [['lower',[13.215,18.365,23.515]],['upper',[117.285]]]){
      const both=meshes.filter(o=>o.name===part);
      assert.equal(both.length,2*levels.length);
      for(const {ring,fid} of hosts.slice(0,2)){
        const half=both.filter(m=>m.userData.fid===fid);
        assert.equal(half.length,levels.length);
        for(const x of [-637,-627,-619,-610]){
          for(const y of levels){
            const hit=cast(half,x,839+(fid?1:-1),y+.3,.7);
            assert.ok(hit&&Math.abs(hit.point.y-y)<.006);
          }
          // Inspect the actual slab/wall seat every 25 cm.
          const sample=half[0];let overlap=0;
          for(let z=809;z<869;z+=.25)
            if(ctx.inRing(x,z,ring)&&cast([sample],x,z,levels[0]+1,2))overlap+=.25;
          assert.ok(overlap>=.5 && overlap<=1.25,'embedded bearing '+x+' > '+overlap);
        }
      }
    }
    assert.equal(meshes.filter(o=>o.name==='truss').length,16);
    assert.ok(!cast(meshes,-625,839,10,8),'grade below the bridges must stay clear');
  });
  test(file+': tower cores recessed below work framing; no roof / bridge parking',()=>{
    assert.equal(ctx.WORLD_ANCHORS.parkedVehicles.length,0);
    for(const {fid,cx,cz,r} of hosts){
      const list=meshes.filter(o=>o.userData.fid===fid && ['form','shaft','guard','coping'].includes(o.name));
      assert.ok(list.length>0);
      const peak=Math.max(...list.map(o=>{o.geometry.computeBoundingBox();return o.geometry.boundingBox.max.y}));
      assert.ok(Math.abs(peak-r.h)<1);
      if(fid===2)continue;
      assert.ok(list.some(o=>o.name==='form'));
      assert.equal(ctx.FT[fid].hTxt,r.h+' m · en proyecto');
      assert.ok(cast(list,cx,cz,r.h+1,6));
    }
  });
  test(file+': thresholds land on the mapped northern service trace and west edge of Thamrin',()=>{
    const service=roads.find(r=>r.id==='w1466835946');
    assert.equal(service.c,'service');
    const [x,z]=service.p.slice(-2).map(a=>a/2);
    const access=meshes.filter(o=>o.name==='access');
    const obstructions=meshes.filter(o=>['post','gate','hoarding','pier','shaft'].includes(o.name));
    for(const off of [-1,0,1]){
      assert.ok(cast(access,x-.03,z+off,1,1));
      for(let i=0;i<=6;i++)assert.ok(!cast(obstructions,x-i,z+off,3.18,2.87));
    }
    const road=roads.find(r=>r.id==='w453439712');
    const [x0,z0,x1,z1]=road.p.map(v=>v/2);
    const apron=meshes.filter(o=>o.name==='apron');
    for(const z of [824,828,832]){
      const kerb=x0+(x1-x0)*(z-z0)/(z1-z0)-road.w/2;
      const hit=cast(apron,kerb-.02,z,1,1);
      assert.ok(hit&&Math.abs(hit.point.y-.49)<.01);
      assert.ok(!cast(apron,kerb+.25,z,1,1));
    }
  });
  test(file+': grade apron clears a 4.8 × 2 m vehicle from Thamrin, around the turning head and out',()=>{
    const road=meshes.filter(o=>['access','apron'].includes(o.name));
    const other=meshes.filter(o=>!road.includes(o)&&o.name!=='yard').filter(o=>{
      o.geometry.computeBoundingBox();
      const {min,max}=o.geometry.boundingBox;
      return min.y<3.25&&max.y>.315&&min.x< -516&&max.x> -614&&max.z>817&&min.z<839;
    });
    // Paths are clearance probes only; this is a restricted worksite, not an NPC route.
    const pts=[];
    for(let x=-519.5;x>-602.5;x-=.5)pts.push([x,828+diverge(x)]);
    for(let k=0;k<=50;k++)pts.push([-602.5-6.4*Math.sin(Math.PI*k/50),828+6.4*Math.cos(Math.PI*k/50)]);
    for(let x=-602;x<=-519.5;x+=.5)pts.push([x,828-diverge(x)]);
    function diverge(x) {
      const t=Math.max(0,Math.min(1,(-589.5-x)/13));return 2+4.4*t*t*(3-2*t);
    }
    for(let i=1;i<pts.length-1;i++){
      const [x,z]=pts[i],prev=pts[i-1],next=pts[i+1];
      const a=Math.atan2(next[1]-prev[1],next[0]-prev[0]);
      const f=ctx.LK.frame(x,z,a);
      for(const u of [-2.4,0,2.4])for(const v of [-1,0,1]){
        const [X,Z]=f.P(u,v),p=cast(road,X,Z,1,1.3);
        assert.ok(p&&p.point.y>=.30&&p.point.y<.5,'unsupported: '+[X,Z]);
        const obstacle=cast(other,X,Z,3.25,2.94);
        assert.ok(!obstacle,'blocked: '+[X,Z,obstacle?.object.name]);
      }
    }
    assert.ok(Math.abs(cast(road,-516.62,828,1,1).point.y-.49)<.009);
  });
}

