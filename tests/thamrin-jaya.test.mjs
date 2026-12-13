import { Mesh, MeshBasicMaterial, Raycaster, Vector3, DoubleSide } from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildThamrinJaya, jayaFrame, JAYA_COURT } from '../src/world/landmarks/thamrin-jaya.js';
import { pointInPoly } from '../src/world/landmarks/monas-park-plan.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';

for (const suffix of ['', '-canonical']) test('Thamrin Jaya: distinct upper terrace, arches, walk and service lane '+(suffix||'legacy'),async t=>{
  const world = JSON.parse(gunzipSync(readFileSync('public/compiled/world'+suffix+'.json.gz')));
  const q = world[0].q;
  const pts = a => Array.from({length:a.length/2},(_,i)=>[q*a[i*2],q*a[i*2+1]]);
  const ring = pts(world.find(r=>r.id==='w155111929').r[0]);
  const plants = [];
  const ctx = { REC:{b:[]}, WORLD_ANCHORS:{}, state:{EXTRA_TREES:[]}, patch:m=>m,
    streetStreamer:{enqueueShrubs:(owner,rows)=>plants.push(...rows)} };
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const roads = createRoadCorridorIndex(world.filter(r=>r.k==='r' && !r.y && pts(r.p).some(([x,z])=>
    x>=-600 && x<=-440 && z>=230 && z<=410)).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),false))})));
  const frame = jayaFrame(ctx.LK.frame,ring);
  assert.deepEqual(frame.P(0,0),[-518,344.5]);
  assert.ok(frame.u[0]>.99 && frame.v[1]>.99);
  const parts = [];
  const material = new MeshBasicMaterial({side:DoubleSide});
  const rays = [[-6.95,1.25],[-6.32,1.72],[-5.68,.84],[-4.75,6.7]].map(([v,y])=>{
    const [x,z]=frame.P(3.26,v);
    return new Raycaster(new Vector3(x,y,z),new Vector3(-frame.u[0],0,-frame.u[1]),0,y>5?5.52:4.75);
  });
  let triangles = 0, clearance = Infinity, courtTriangles=0, crownTriangles=0;
  const probe = (x,z) => {
    clearance = Math.min(clearance,roads.minGroundEdgeClearance(x,z,{maxDist:75,driveOnly:true}));
    assert.ok(clearance>.15,'road overlap '+[x,z,clearance]);
  };
  Object.assign(ctx,{FT:[{}],box:ctx.LK.box, cyl:ctx.LK.cyl, ext:ctx.LK.ext, edges:ctx.LK.edges});
  ctx.LMK = {put(mat,g,fid) {
    assert.ok(mat);
    assert.equal(fid,0);
    const p=g.attributes.position;
    if (mat==='screen') {
      const {uv,normal}=g.attributes;
      assert.equal(uv.getX(0),0);
      assert.equal(uv.getX(p.count-2),1);
      let previous=0;
      for (let i=0;i<p.count;i+=6) {
        assert.equal(uv.getX(i),previous);
        assert.ok(uv.getX(i+1)>previous);
        previous=uv.getX(i+1);
        assert.equal(uv.getY(i),0);
        assert.equal(uv.getY(i+2),1);
        assert.ok(normal.getX(i)+normal.getZ(i)>.8,'screen turned into the tower');
      }
    }
    const tris=(g.index?.count??p.count)/3;
    triangles+=tris;
    const court=p.getZ(0)>=350.5;
    if (court) courtTriangles+=tris;
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,y0=Infinity,y1=-Infinity;
    for (let j=0;j<p.count;j++) {
      const x=p.getX(j), z=p.getZ(j), y=p.getY(j);
      assert.ok(Number.isFinite(x+y+z));
      const u=(x-frame.cx)*frame.u[0]+(z-frame.cz)*frame.u[1];
      const v=(x-frame.cx)*frame.v[0]+(z-frame.cz)*frame.v[1];
      x0=Math.min(x0,u); x1=Math.max(x1,u); z0=Math.min(z0,v); z1=Math.max(z1,v);
      y0=Math.min(y0,y); y1=Math.max(y1,y);
      probe(x,z);
      if (court && y>.21) assert.ok(pointInPoly(x,z,JAYA_COURT),`outside court ${mat} ${x},${z}`);
    }
    if(y0>44 && y1<45.8 && (mat==='rib'||mat==='alu')) crownTriangles+=tris;
    parts.push({mat,x0,x1,z0,z1,y0,y1,n:p.count});
    const mesh = new Mesh(g,material);
    for(const ray of rays) assert.equal(ray.intersectObject(mesh,false).length,0,mat+' in door or terrace void');
    g.dispose();
  }};
  const cx = ring.reduce((sum,p)=>sum+p[0]/ring.length,0);
  const cz = ring.reduce((sum,p)=>sum+p[1]/ring.length,0);
  const scaleR = (points,k) => points.map(([x,z])=>[cx+(x-cx)*k,cz+(z-cz)*k]);
  const materials = Object.fromEntries('bronze stone rib glass warm blue alu wood white grey paving orange screen light gold red leaf'.split(' ').map(k=>[k,k]));
  buildThamrinJaya(ctx,{ring, fid:0, cx,cz,scaleR},{...materials,roof(){},parapet(){}});
  assert.equal(ctx.state.EXTRA_TREES.length,4);
  for(const [x,z] of ctx.state.EXTRA_TREES) probe(x,z);
  assert.equal(plants.length,6);
  for(const [x,y,z] of plants) probe(x,z);
  const arches=parts.filter(s=>s.mat==='gold' && s.n>100);
  assert.equal(arches.length,3);
  assert.equal(arches.filter(s=>s.y0>3 && s.z0>.7 && s.x1-s.x0>2.4).length,1);
  assert.equal(arches.filter(s=>s.y0<1 && s.x1<0 && s.z1-s.z0>2).length,1);
  const screens=parts.filter(s=>s.mat==='screen');
  assert.equal(screens.length,1);
  assert.ok(screens[0].n>120 && screens[0].y0>7.8 && screens[0].y1<10.3);
  assert.equal(parts.filter(s=>s.mat==='wood' && s.y0>5.85 && s.y0<5.94).length,7);
  const groundWood=parts.filter(s=>s.mat==='wood' && s.y0<1);
  assert.equal(groundWood.filter(p=>p.z0>6).length,7);
  assert.ok(groundWood.every(p=>p.z1<-.45||p.z0>6),'no ground tables in service lane');
  assert.equal(parts.filter(p=>p.mat==='white'&&p.y1>3&&p.z0>6).length,7);
  // Clear tactile route and the direct approach to the recessed east door.
  for (const p of parts.filter(p=>p.y1>.35 && p.y0<2.4)) {
    assert.ok(p.x1<1.45 || p.x0>3.25, 'footway blocked by '+JSON.stringify(p));

  }
  material.dispose();
  assert.ok(crownTriangles>300 && crownTriangles<400);
  assert.ok(triangles-courtTriangles-crownTriangles<6000);
  assert.ok(courtTriangles>0&&courtTriangles<6500,`${courtTriangles} court triangles`);
  t.diagnostic(triangles+' triangles (excluding roof kit), vertex-to-road clearance '+clearance.toFixed(3)+'m');
});
