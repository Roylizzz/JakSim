import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { fitPlazaSalehRoad, planPlazaSalehRoad } from '../src/world/streetscape/plaza-saleh-road.js';
import { put3DPlazaIndonesiaLogo } from '../src/world/landmarks/plaza-indonesia-mark.js';
import { PI_SOUTH_OUTLINES } from '../src/world/landmarks/plaza-south-logo-data.js';

for (const s of ['', '-canonical']) test('Saleh Ishak: one drivable surface per lane and clear median in '+(s||'expanded'),()=>{
  const a=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+s+'.json.gz',import.meta.url))));
  const ctx={};initMath(ctx);
  const q=a[0].q,pts=r=>Array.from({length:r.length/2},(_,i)=>[r[2*i]*q,r[2*i+1]*q]);
  const local=a.filter(r=>r.k==='r'&&!r.y&&pts(r.p).some(([x,z])=>x>-755&&x<-562&&z>1150&&z<1230));
  const asRoute=r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),false))});
  const before=planPlazaSalehRoad(local.map(asRoute),()=>20);
  assert.ok(Math.min(...before.sections.map(c=>c.s-c.n))<-.90,'old 6 m ribbons overlap despite being distinct directions');
  for (const lite of [false,true]) {
    const fitted=[];
    const roads=local.map(r0=>{
      const r={...r0};
      if(fitPlazaSalehRoad(r)){
        fitted.push(r);
        assert.equal(r.p,r0.p,'preserve exact OSM graph');
        assert.equal(r.ln,r0.ln);
        assert.equal(r.o,r0.o);
      }
      return {r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),lite))};
    });
    assert.equal(fitted.length,5);
    assert.equal(fitted.find(r=>r.id==='w567637539')._piSalehFinish,13,'westbound mall edge follows negative normal');
    assert.equal(fitted.find(r=>r.id==='w974924310')._piSalehFinish,12,'eastbound mall edge follows positive normal');
    const index=createRoadCorridorIndex(roads);
    const clear=(x,z)=>index.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:8});
    const p=planPlazaSalehRoad(roads,clear);
    assert.ok(p.sections.length>=130);
    assert.ok(Math.min(...p.sections.map(c=>c.s-c.n))>.50);
    assert.ok(p.barriers.length>=40&&p.tactile.length>=70);
    for(const {x,z,w,len,ang} of p.barriers)for(const u of [-1,0,1])for(const v of [-1,1]){
      const X=x+u*Math.cos(ang)*len*.5-v*Math.sin(ang)*w*.5;
      const Z=z+u*Math.sin(ang)*len*.5+v*Math.cos(ang)*w*.5;
      assert.ok(clear(X,Z)>.019,`barrier clips drivable surface: ${X},${Z}`);
    }
    for(const {x,z,len,ang} of p.tactile)for(const u of [-1,0,1])for(const v of [-1,1]){
      const X=x+u*Math.cos(ang)*len*.5-v*Math.sin(ang)*.14;
      const Z=z+u*Math.sin(ang)*len*.5+v*Math.cos(ang)*.14;
      assert.ok(clear(X,Z)>.09,`tactile guide clips drivable surface: ${X},${Z}`);
    }
  }
});

test('South Plaza mark uses twelve official solid contours, one façade mount and open counters',()=>{
  const emitted=[];
  const {width,height}=put3DPlazaIndonesiaLogo({put(mat,g,fid){
    assert.equal(fid,81);
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    assert.ok(g.attributes.normal.array.every(Number.isFinite));
    g.computeBoundingBox();
    emitted.push({mat,min:g.boundingBox.min.clone(),max:g.boundingBox.max.clone()});
    g.dispose();
  }},'blue','gold',0,18,0,0,1,1.18,.135,81,.056);
  assert.ok(width>8.5 && width<8.9);
  assert.ok(height>3.40 && height<3.46);
  assert.equal(emitted.filter(g=>g.mat==='gold').length,9,'INDONESIA; no billboard or extra tagline');
  assert.equal(emitted.filter(g=>g.mat==='blue').length,3,'joined blue script');
  assert.equal(PI_SOUTH_OUTLINES.blue.reduce((n,p)=>n+p.length-1,0),3,'P and both a counters remain open');
  assert.ok(PI_SOUTH_OUTLINES.gold.some(p=>p.length>1));
  assert.ok(emitted.every(g=>Math.abs(g.min.z+.056)<.00001&&g.min.y>=16.27&&g.max.y<=19.73));
  assert.ok(emitted.every(g=>Math.abs(g.max.z-(g.mat==='blue'?.151:.135))<.00001),'specified depth; no overlapping gold/script top plane');
});

test('The Saleh Ishak segment has only native lane and bike paint',()=>{
  const road=readFileSync(new URL('../src/world/roads.js',import.meta.url),'utf8');
  const shader=readFileSync(new URL('../src/world/ground.js',import.meta.url),'utf8');
  const frontage=readFileSync(new URL('../src/world/landmarks/plaza-indonesia-surroundings.js',import.meta.url),'utf8');
  assert.match(road,/fitPlazaSalehRoad\(r\)/);
  assert.match(road,/r\._piSalehFinish \* 8 \+ cls/);
  assert.match(shader,/Saleh Ishak mall-side green edge/);
  assert.doesNotMatch(frontage,/medianPts|vLane|0\.412, len/);
});
