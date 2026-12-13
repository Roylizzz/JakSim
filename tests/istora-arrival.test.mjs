import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { initMath } from '../src/core/math.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
import { scbdPlantingMask } from '../src/world/vegetation/scbd-planting-mask.js';
import { ISTORA_PORTALS,istoraApproach } from '../src/world/streetscape/istora-arrival-plan.js';
import { placeIstora } from '../src/world/streetscape/istora-arrival.js';

const records=name=>JSON.parse(gunzipSync(readFileSync(new URL('../public/'+name+'.json.gz',import.meta.url))));

test('six surveyed Istora thresholds, no borrowed Halte GBK entrance',()=>{
  const pts=records('data/osm-fusion').records.filter(r=>r.id.startsWith('n101213576'));
  for(const p of ISTORA_PORTALS){
    const q=pts.find(r=>r.id===p.node);
    assert.ok(Math.hypot(q.bbox[0]-p.x,q.bbox[1]-p.z)<.01,p.ref);
    assert.ok(p.lift ? q.tags.highway==='elevator' && q.tags.wheelchair==='designated'
      : q.tags.railway==='subway_entrance' && q.tags.ref===p.ref);
  }
  const source=readFileSync(new URL('../src/world/streetscape/jaksel-env-details.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/-2392, 4476/);
  assert.ok(source.includes('placeIstora(ctx,istora'));
  // Other stations' portals come from OSM thresholds in mrt-portals-plan.js.
  assert.doesNotMatch(source,/-2916, 4878|-1368, 3678/);
  assert.equal(istoraApproach(null).reserved(-2105,4264),false);
  assert.equal(istoraApproach({getRoad:()=>({pts:[[0,0]]})}).active.length,0);
});

for(const variant of ['world','world-canonical']) test('Istora exterior and walking envelopes: '+variant,t=>{
  const data=records('compiled/'+variant), q=data[0].q;
  const pts2=p=>Array.from({length:p.length/2},(_,i)=>[q*p[2*i],q*p[2*i+1]]);
  const near=r=>pts2(r.p).some(([x,z])=>x>-2340&&x<-1790&&z>4040&&z<4560);
  const rs=data.filter(r=>r.k==='r' && !r.y && near(r));
  const raw=createRoadCorridorIndex(rs.map(r=>({...r,pts:pts2(r.p)})));
  const roads=createRoadCorridorIndex(rs.map(r=>({...r,pts:filletGroundRoad(r,pts2(r.p),false)})));
  const scene=new THREE.Scene(), geometry=[];
  const frame=(x,z,a)=>({ry:-a,u:[Math.cos(a),Math.sin(a)],v:[-Math.sin(a),Math.cos(a)],
    P:(u,v)=>[x+u*Math.cos(a)-v*Math.sin(a),z+u*Math.sin(a)+v*Math.cos(a)]});
  const box=(f,u,v,y,w,h,d)=>{
    const [x,z]=f.P(u,v);
    return new THREE.BoxGeometry(w,h,d).rotateY(f.ry).translate(x,y+h/2,z);
  };
  const intake=createLateShrubIntake({cells:[],cfgs:[{key:'shrub'},{key:'shrubGrass'}],cellSize:280});
  const ctx={state:{},scene,REC:{a:[]},pts2,roadIntel:roads,LK:{frame},box,
    LMK:{put(m,g,id){geometry.push({m,g,id});}},
    streetStreamer:{enqueueShrubs:intake.enqueue}};
  initMath(ctx);
  const plan=istoraApproach(roads),mask=scbdPlantingMask(ctx);
  assert.deepEqual(plan.active.map(p=>p.ref),['A','B','C','D','AB','CD']);
  assert.ok(!mask.owns(-2392,4476));
  const materials=Object.fromEntries(['red','stone','warm','blue','glass','silver','metal']
    .map(k=>[k,new THREE.MeshStandardMaterial()]));
  placeIstora(ctx,plan,materials);
  assert.equal(ctx.FT.length,6);
  assert.equal(scene.children.length,0,'no detached logo quads; all reliefs share the portal batch');
  assert.equal(geometry.filter(({g})=>g.attributes.position.count===14*6*6).length,4);
  let triangles=0, min=Infinity;
  for(const p of plan.active){
    assert.ok(mask.owns(p.x,p.z));
    const opts={driveOnly:false,maxDist:6,excludeIds:new Set([p.id])};
    const samples=new Set();
    const parts=geometry.filter(({id})=>ctx.FT[id].rec.id===p.node);
    checkFascia(p,parts,materials);
    for(const {g} of parts) {
      const a=g.getAttribute('position'); triangles+=(g.index?.count || a.count)/3;
      for(let i=0;i<a.count;i++){
        const x=a.getX(i),z=a.getZ(i);
        assert.ok(Number.isFinite(x+z+a.getY(i)));
        const key=x+','+z;
        if(samples.has(key)) continue;
        samples.add(key);
        const d=Math.min(raw.minGroundEdgeClearance(x,z,opts),roads.minGroundEdgeClearance(x,z,opts));
        assert.ok(d>0,p.ref+' not clear at '+[x,z,d]);
        min=Math.min(min,d);
      }
    }
    assert.ok(samples.size>60);
  }
  const stats=intake.stats();
  t.diagnostic(JSON.stringify({triangles,min,shrubs:stats.curatedShrubs,shade:ctx.state.EXTRA_TREES.length}));
  assert.equal(ctx.state.EXTRA_TREES.length,1);
  assert.equal(stats.curatedShrubs,10);
  assert.ok(triangles<18000);
});


// Inspect emitted geometry in pedestrian space. C and D look opposite
// ways in world space, but every approaching passenger sees this order.
function checkFascia(p,parts,M){
  const projected=parts.map(({m,g})=>{
    const a=g.getAttribute('position'), bounds=new THREE.Box3();
    for(let i=0;i<a.count;i++){
      const x=a.getX(i)-p.x, z=a.getZ(i)-p.z;
      bounds.expandByPoint(new THREE.Vector3(x*p.tx+z*p.tz,a.getY(i),-x*p.tz+z*p.tx));
    }
    return {m,min:bounds.min,max:bounds.max};
  });
  const badges=projected.filter(t=>t.m===M.red);
  assert.equal(badges.length,p.lift ? 0 : 1,p.ref+' line badge');
  if(p.lift){
    assert.ok(projected.some(t=>t.m===M.blue),'lift fascia preserved');
    return;
  }
  const face=projected.filter(t=>t.min.x>0 && t.max.x<.24 && t.min.y>3);
  const gate=face.find(t=>t.m===M.warm), badge=badges[0];
  const glyphs=face.filter(t=>t.m===M.silver);
  const operator=glyphs.find(t=>t.min.z>1.2);
  const name=glyphs.filter(t=>t.min.z>badge.max.z && t.max.z<1.2);
  assert.ok(gate.max.z<badge.min.z && badge.max.z<0 && operator.max.z<p.hw-.26);
  assert.ok(face.some(t=>t.m===M.metal && t.min.z>gate.min.z && t.max.z<gate.max.z),'gate letter');
  assert.equal(glyphs.filter(t=>t.min.z>badge.min.z && t.max.z<badge.max.z).length,3,'M / 09');
  assert.ok(name.length>=13 && name.some(t=>t.max.z<0) && name.some(t=>t.min.z>0),'Istora Mandiri spans centre');
  for(const t of face) assert.ok(t.max.x-t.min.x>.01,'raised, not a flat decal');
}
