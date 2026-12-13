import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, OrthographicCamera, PerspectiveCamera, Vector3, Vector4 } from 'three';
import { cloudViewMask } from '../src/post/cloud-view-mask.js';

const vp = new Matrix4();
const centers = Array.from({length:12}, (_,i) => new Vector4(2800*(i%3-1),2700*(Math.floor(i/3)-1),160+12*i,1));
const meta = centers.map((_,i)=>new Vector4(400,0,Math.cos(i),Math.sin(i)));
const states = centers.map((_,i)=>new Vector4(0,i/11,1,1));
const mask = cam => cloudViewMask(cam,centers,meta,states,vp);

test('orthographic culling never drops a volume intersecting both clip axes during pan, zoom or orbit',()=>{
  const cam = new OrthographicCamera(-800,800,500,-500,1200,10400);
  let rejected=0, inside=0;
  for(let f=0;f<120;f++){
    const target=new Vector3(3400*Math.cos(f*.04),0,3500*Math.sin(f*.07));
    cam.position.set(Math.cos(f*.17)*3100,3600,Math.sin(f*.17)*3100).add(target);
    cam.lookAt(target);
    cam.zoom=[.15,.75,1.25,4.2][f%4];
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const bits=mask(cam);
    for(let i=0;i<12;i++){
      const c=centers[i], m=meta[i], s=Math.max(c.z/18,1);
      const lo=new Vector3(Infinity,Infinity,Infinity), hi=lo.clone().negate();
      for(const x of [-56,56]) for(const y of [.6,48]) for(const z of [-40,40]){
        const p=new Vector3(c.x+s*(x*m.z-z*m.w),m.x+s*(y-4.2),c.y+s*(x*m.w+z*m.z)).project(cam);
        lo.min(p); hi.max(p);
      }
      if(lo.x<=1&&hi.x>=-1&&lo.y<=1&&hi.y>=-1){
        inside++;
        assert.ok(bits & (1<<i), 'intersecting cloud dropped: '+f+':'+i);
      }
      if(!(bits & (1<<i))) rejected++;
    }
  }
  assert.ok(inside>100 && rejected>100);
});

test('offscreen volumes re-enter immediately; malformed frames and perspective fail open',()=>{
  const cam=new OrthographicCamera(-150,150,150,-150,1200,10400);
  cam.position.set(14000,400,4000); cam.updateMatrixWorld();
  assert.equal(mask(cam),0);
  cam.position.set(2800,400,9200); cam.updateMatrixWorld();
  assert.ok(mask(cam)&(1<<11));
  assert.equal(mask(new PerspectiveCamera()),0xfff);
  const bad=meta.map(()=>new Vector4(400,0,0,0));
  assert.equal(cloudViewMask(cam,centers,bad,states,vp),0xfff);
});
