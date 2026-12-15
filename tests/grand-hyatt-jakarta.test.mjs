import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Mesh, Raycaster, Vector3, DoubleSide, MeshBasicMaterial } from 'three';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildHyattTower, hyattWingFrames } from '../src/world/landmarks/grand-hyatt-jakarta.js';
import { buildHyattArrival, HYATT_APPROACH } from '../src/world/landmarks/grand-hyatt-arrival.js';

const ctx = { REC:{b:[]},patch:m=>m,state:{EXTRA_TREES:[]} };
initMath(ctx);
await initLandmarkToolkit(ctx);
ctx.FT = [{},{}];
const {frame} = ctx.LK;
const mats = Object.fromEntries(('stone light jamb bronze dark silver brass cushion teak soil glass rooms skylight shop roof '
  + 'paving concrete pool glow beacon crown lettering red lawn drive').split(' ').map(k=>[k,new MeshBasicMaterial({name:k,side:DoubleSide})]));
const meshes=[], panels=[], ground=frame(-565,1147,-Math.PI/4), wings=hyattWingFrames(frame);
ctx.LMK={put(mat,g,id){
  assert.ok(mat && (id===0 || id===1));
  assert.ok(g.attributes.position.array.every(Number.isFinite));
  const object=new Mesh(g,mat);
  object.name=mat.name;
  meshes.push(object);
}};
const save=globalThis.window;
globalThis.window={__EXTRA_SHRUBS:[]};
try {
  buildHyattTower(ctx,mats,0,...wings);
  buildHyattArrival(ctx,mats,ground,0,1,panels);
} finally {
  if(save===undefined)delete globalThis.window;
  else globalThis.window=save;
}

const cast=(from,dir,limit)=>new Raycaster(new Vector3(...from),new Vector3(...dir),0,limit).intersectObjects(meshes,false)[0];

test('Grand Hyatt: every facade bay and atrium pane is visible in front of opaque walls',t=>{
  let count=0;
  for(const [f,front] of [[wings[0],-1],[wings[1],1]]){
    for (let section=0;section<3;section++) {
      for (let c=0;c<4;c++) {
        for(let floor=0;floor<22-2*section;floor++){
          const y=24.3+(floor+0.51)*4.05;
          const u=section*12.5+(c+0.5)*3.125+0.42;
          const h=cast(f.P3(u,front*14,y),[-front*f.v[0],0,-front*f.v[1]],7);
          assert.equal(h?.object.name,'rooms','wing '+front+' step '+section+' bay '+c+' storey '+floor);
          count++;
        }
      }
    }
  }
  assert.equal(count,480);
  const core=frame(-599.5,1112.5,-Math.PI/4);
  for(let i=0;i<22;i++){
    const hit=cast(core.P3(0,24,26.2+i*4.05),[-core.v[0],0,-core.v[1]],10);
    assert.equal(hit?.object.name,'rooms');
  }
  t.diagnostic('480 bay + 22 atrium sightlines');
});

test('Grand Hyatt: both private terraces, palms and mastheads are supported',()=>{
  for (const [x,z,,,,,base] of ctx.state.EXTRA_TREES) {
    const hit=cast([x,base+0.6,z],[0,-1,0],1);
    assert.ok(hit && Math.abs(hit.point.y-base)<0.28,'tree floating at '+[x,z,base]);
  }
  assert.equal(ctx.state.EXTRA_TREES.filter(a=>a[6]>100).length,2);
  for (let k=-4;k<=4;k++) {
    const hit=cast(ground.P3(k*2.38,25.4,6.92),[0,-1,0],0.6);
    assert.ok(hit && Math.abs(hit.point.y-6.6)<0.005);
  }
  assert.match(ctx.FT[0].hTxt,/26/);
});

test('Plaza Indonesia: ramp joins the hotel deck, gate and return remain clear beneath canopy',()=>{
  for(let i=1;i<HYATT_APPROACH.length;i++){
    const a=HYATT_APPROACH[i-1], b=HYATT_APPROACH[i];
    const mid=(r,t)=>[r[0]+t*(r[2]-r[0]),r[1]+t*(r[3]-r[1])];
    assert.ok(b[4]>a[4]);
    const [dx,dz]=mid(b,0.5).map((v,j)=>v-mid(a,0.5)[j]);
    assert.ok((b[4]-a[4])/Math.hypot(dx,dz)<0.19);
    for(const t of [0.23,0.77]){
      const [x,z]=mid(a,t).map((v,j)=>(mid(b,t)[j]+v)/2);
      assert.equal(cast([x,24,z],[0,-1,0],25)?.object.name,'drive');
    }
  }
  const [x,z,,,y]=HYATT_APPROACH.at(-1);
  const hit=cast([x-0.2,y+3,z+3],[0,-1,0],4);
  assert.equal(hit.object.name,'drive');
  assert.ok(Math.abs(hit.point.y-y)<0.003);
  for (const [u,v] of [[0,10],[0,16],[14,17],[-14,17]]) {
    assert.equal(cast(ground.P3(u,v,y+3.6),[0,-1,0],4)?.object.name,'drive');
  }
});

test('Plaza Indonesia: all five screen segments meet a real backing',()=>{
  assert.equal(panels.length,5);
  assert.equal(panels.filter(p=>p.nm.startsWith('PI-Ribbon-')).length,3);
  for(const panel of panels){
    const {cx,cz,y0,h}=panel;
    for(const k of [0.1,0.5,0.9]){
      const angle=panel.arcStart+k*panel.arcSpan;
      const [nx,nz]=panel.curved?[Math.cos(angle),Math.sin(angle)]:[panel.tz,-panel.tx];
      const shift=panel.curved?0:(k-0.5)*panel.w;
      const d=panel.curved?panel.radius:panel.off;
      const point=[cx+nx*d-nz*shift,y0+h*0.5,cz+nz*d+nx*shift];
      const hit=cast(point,[-nx,0,-nz],0.15);
      assert.equal(hit?.object.name,'dark',panel.nm+' at '+k);
    }
  }
});

for(const atlas of ['world','world-canonical'])test('Plaza Indonesia: '+atlas+' entrance connects to service and avoids the public route',()=>{
  const db=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  function points(id){
    const row=db.find(r=>r.k==='r'&&r.id===id);
    return Array.from({length:row.p.length/2},(_,i)=>[row.p[2*i]*db[0].q,row.p[2*i+1]*db[0].q]);
  }
  const slip=points('w203858769'), walk=points('w537312091');
  assert.ok(slip.some(([x,z])=>x>-529.25&&x<-522.15&&Math.abs(z-HYATT_APPROACH[0][1])<1.8));
  for(const [, ,x,z] of HYATT_APPROACH){
    const i=walk.findIndex(([A,B],k)=>k>0&& (z-B)*(z-walk[k-1][1])<=0);
    assert.ok(i>0);
    const [a,b]=walk[i-1], [c,d]=walk[i];
    assert.ok(a+(c-a)*(z-b)/(d-b)-x>2.75);
  }
});

