import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { buildBiGardens, buildBiRoofGroup } from '../src/world/landmarks/bi-south-gardens.js';
import { useBiRoofGroup, isBiRoofFill } from '../src/world/landmarks/thamrin-precinct-plan.js';
import { pointInRing, distToRingBoundary } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';

// Inspect the actual geometry submitted to the renderer, not a parallel list of landmarks.
const trees=[], shrubs=[], paths=[], roofs=[];
const ctx={
  LMK:{put: (mat,part,id) => (id===-1 ? paths : roofs).push({...part,mat})},
  LK:{frame:(x,z,a)=>({P:(u,v)=>[x+u*Math.cos(a)-v*Math.sin(a),z+u*Math.sin(a)+v*Math.cos(a)]})},
  box:(f,x,z,y,w,h,d)=>({
    top:y+h,
    ring:[[1,1],[-1,1],[-1,-1],[1,-1]].map(([sx,sz])=>f.P(x+sx*w/2,z+sz*d/2)),
  }),
  ext:([ring],y,top)=>({ring,top}),
  cyl:(x,z,y,h,r,s,n)=>({
    top:y+h,
    ring:Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),z+r*Math.sin(i*2*Math.PI/n)]),
  }),
};
buildBiGardens(ctx,{
  stone:'stone', edge:'edge', pale:'curb', grey:'drain',
  pushTree:(x,z)=>trees.push([x,z]), putShrub:(x,z)=>shrubs.push([x,z]),
});
buildBiRoofGroup(ctx,987,{cap:'roof',base:'base'});
function samples({ring}){
  return ring.flatMap(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length], n=Math.ceil(Math.hypot(u-x,v-z)*2);
    return Array.from({length:n},(_,i)=>[x+(u-x)*i/n,z+(v-z)*i/n]);
  });
}
test('Open octagonal plaza, unobstructed walks, no rotunda in eastern glade',()=>{
  assert.ok(paths.every(p=>p.top<.31));
  assert.ok(paths.some(p=>p.ring.length===8&&pointInRing(-649,-100,p.ring)));
  assert.ok(!paths.some(p=>pointInRing(-575,-112,p.ring)));
  const walks=paths.filter(p=>p.mat==='stone');
  assert.ok(walks.filter(p=>p.ring.some(([x,z])=>Math.hypot(x+649,z+100)<5)).length>=6);
  for(const [x,z] of [...trees,...shrubs]) for(const {ring} of walks){
    assert.ok(!pointInRing(x,z,ring)&&distToRingBoundary(x,z,ring)>.55,'plant obstructs walk '+[x,z]);
  }
  const base=roofs.find(p=>p.mat==='base').ring;
  for(const [x,z] of trees) assert.ok(!pointInRing(x,z,base));
  assert.ok(roofs.filter(p=>p.mat==='roof').length>1);
  assert.ok(roofs.every(p=>p.top<=4.1));
});
for(const version of ['', '-canonical']) test('Kebon Sirih: geometry vs actual roads, stop and buildings '+(version||'default'),()=>{
  const [meta,...atlas]=JSON.parse(zlib.gunzipSync(fs.readFileSync('public/compiled/world'+version+'.json.gz')));
  const pts=a=>Array.from({length:a.length/2},(_,i)=>[meta.q*a[i*2],meta.q*a[i*2+1]]);
  const roads=createRoadCorridorIndex(atlas.filter(a=>a.k==='r').map(a=>({...a,pts:pts(a.p)})));
  for(const [points,limit] of [[paths.flatMap(samples),.8],[roofs.flatMap(samples),3],[trees,2.5],[shrubs,2.5]]){
    for (const [x,z] of points) assert.ok(roads.minGroundEdgeClearance(x,z)>=limit,'road encroachment '+[x,z]);
  }
  const footprint=id=>pts(atlas.find(a=>a.id===id).r[0]);
  const river=footprint('w28934575');
  for(const [x,z] of trees) {
    assert.ok(!pointInRing(x,z,river)&&distToRingBoundary(x,z,river)>1.45,'inside Kali Cideng '+[x,z]);
  }
  const stop=footprint('w1226244432');
  assert.ok(paths.some(p=>p.mat==='stone' && p.ring.some(([x,z])=>distToRingBoundary(x,z,stop)<.25)));
  for (const id of ['w499205077','w655649064','w1226244432','r9117609']) {
    const ring=footprint(id);
    for (const [x,z] of [...trees,...roofs.flatMap(samples)]) {
      assert.ok(!pointInRing(x,z,ring)&&distToRingBoundary(x,z,ring)>1.3,'conflict with '+id+' at '+[x,z]);
    }
  }
  assert.ok(useBiRoofGroup(atlas));
  const source=atlas.find(a=>a.id==='ov_0dc390a1ed');
  if(source){
    assert.ok(isBiRoofFill(source));
    for(const override of [{n:'verified'}, {lv:2}, {cf:'high'}, {heightSource:'survey'}, {prov:{source:'osm'}}]){
      const newer={...source,...override};
      assert.equal(isBiRoofFill(newer),false);
      assert.equal(useBiRoofGroup([newer]),false);
    }
  }
});
