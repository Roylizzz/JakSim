import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {pointInRing,distToRingBoundary} from '../src/world/arch/tectonic-kernel.js';
import {WAVE3_HOTELS,THAMRIN_SEVEN_HOTELS_CURATION,wave3Frame} from '../src/world/landmarks/thamrin-seven-hotels-plan.js';
import {SPATIAL_REGIONS} from '../src/core/world-streamer.js';
import {getCentralLandmarkTasks} from '../src/world/landmarks/stage1-central.js';
import {buildWave3Hotel} from '../src/world/landmarks/thamrin-seven-hotels.js';

const mats=Object.fromEntries('white stone ivory dark king blue orange bronze green grass metal glass water leaf paving roof'.split(' ').map(k=>[k,k]));
const parse=name=>JSON.parse(gunzipSync(readFileSync('public/data/jakpus-'+name+'.json.gz')));
const required={
  ana:['bronze-fin','brand-pier'],picasso:['rooftop-table','side-awning','lounge-beam'],
  shalva:['name-wall','entry-sign'],urban:['pool','bistro-deck','tile-hip','screen-rib'],
  erian:['terrace','roof-pergola','roof-bench','facade-sill'],
  cipta:['tile-hip','porch-column'],studio:['orange-face','name-wall','bathroom-window']
};
function dist([x,z],[x0,z0],[x1,z1]){
  const dx=x1-x0,dz=z1-z0,t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-x0-t*dx,z-z0-t*dz);
}
for(const atlas of ['expanded','canonical']){
  const rows=parse(atlas),q=rows[0].q;
  const pts=arr=>Array.from({length:arr.length/2},(_,i)=>[arr[2*i]*q,arr[2*i+1]*q]);
  const base={REC:{b:[]},patch:x=>x,archSolidPBR:x=>x,pts2:pts};
  initMath(base);await initLandmarkToolkit(base);
  for(const d of Object.values(WAVE3_HOTELS))test(atlas+' '+d.key+': real host, grounded entrance, no speculative pool',()=>{
    assert.equal(THAMRIN_SEVEN_HOTELS_CURATION[d.id].own,true);
    const r=rows.find(r=>r.id===d.id), road=rows.find(r=>r.id===d.road);
    assert.ok(r&&road,'atlas host and entrance road');
    const ring=base.orient([pts(r.r[0])])[0], line=pts(road.p),g=[],shrubs=[];
    const f=wave3Frame(base.LK.frame,d);
    const dims=(coords)=>coords.flat().every(Number.isFinite);
    const ctx={...base,state:{},FT:[{}], streetStreamer:{enqueueShrubs:(_k,t)=>shrubs.push(...t)},
      LMK:{put(mat,geom,fid,meta){
        assert.equal(fid,0);assert.ok(mat,'material '+meta?.role);
        geom.computeBoundingBox();
        const min=[...geom.boundingBox.min],max=[...geom.boundingBox.max];
        assert.ok(dims([min,max]));
        const role=meta?.role;
        if(role==='pool'||role==='roof-deck'||role==='roof-surface'){
          const pa=geom.attributes.position;
          for(let i=0;i<pa.count;i++){
            const x=pa.getX(i),z=pa.getZ(i);
            assert.ok(pointInRing(x,z,ring)||distToRingBoundary(x,z,ring)<.025,d.key+' '+role+' fits host: '+[x,z]);
          }
        }
        g.push({role,min,max});geom.dispose();
      }}};
    buildWave3Hotel(ctx,{r,fid:0,ring},d.id,mats);
    for(const role of ['door','canopy','foundation',...required[d.key]])assert.ok(g.some(v=>v.role===role),role);
    assert.ok(g.length<4200,d.key+' bounded mesh emission');
    const puddles=g.filter(g=>g.role==='pool');
    assert.equal(puddles.length,d.key==='urban'?2:0);
    for(const v of puddles)assert.ok(g.some(k=>k.role?.endsWith('-coping')&&Math.abs(v.min[1]-k.max[1])<.01));
    // Sample straight sidewalk/drive center; do not create a parcel across
    // public asphalt. Tiny offsets on the Shalva service bend are intentional.
    const mid=f.P(0,d.depth);
    const gap=Math.min(...line.slice(1).map((p,i)=>dist(mid,line[i],p)))-road.w/2;
    assert.ok(gap>=-.1&&gap<3.5,[d.key,gap]);
    assert.ok(dims(ctx.CUSTOM_NO_TREE_RECTS));
    for(const [x,y,z] of shrubs)assert.ok(g.some(({min,max,role})=>
      role==='soil'&&x>=min[0]-.01&&x<=max[0]+.01&&z>=min[2]-.01&&z<=max[2]+.01&&Math.abs(max[1]-y)<.009),'plant grounded');
    assert.equal(ctx.FT[0].hSrc,d.note);
  });
}

test('From central Thamrin, Kebon Kacang hosts register before any West-zone camera movement',()=>{
  const west=SPATIAL_REGIONS.find(r=>r.id==='west_slipi_tanahabang');
  const ids=['w494051916','w494051917','w494044848'];
  for(const id of ids){
    const {a,b}=WAVE3_HOTELS[id];
    assert.ok(Math.min(a[0],b[0])>west.bbox[2], 'facade is outside west bounds');
  }
  const registered=[];
  const task=getCentralLandmarkTasks({addDet:(id,emit)=>registered.push([id,emit])})
    .find(([key])=>key==='kebonKacangHotels');
  assert.ok(task, 'central cold-start owner task exists');
  task[1]();
  assert.deepEqual(registered.map(([id])=>id),ids);
  for(const [,fn] of registered)assert.equal(typeof fn,'function');
});
