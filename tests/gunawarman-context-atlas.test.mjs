import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {buildGunawarmanNorth} from '../src/world/landmarks/gunawarman-north.js';
import {buildGunawarmanSouth} from '../src/world/landmarks/gunawarman-south.js';
import {buildGunawarmanSide} from '../src/world/landmarks/gunawarman-side.js';
import {buildGunawarmanCorners} from '../src/world/landmarks/gunawarman-corners.js';

// Sample the assembled item against actual, previously authored surfaces,
// not its own base geometry and not the same input bounds it was given.
function collectSurfaces(g,out) {
  const p=g.attributes.position;
  const at=i=>g.index?g.index.getX(i):i;
  for(let i=0;i<(g.index?.count??p.count);i+=3) {
    const a=at(i),b=at(i+1),c=at(i+2);
    const y=p.getY(a);
    if(y<.08 || y>3 || Math.abs(y-p.getY(b))>.001 || Math.abs(y-p.getY(c))>.001)continue;
    const x=p.getX(a),z=p.getZ(a),u=p.getX(b)-x,v=p.getZ(b)-z,s=p.getX(c)-x,t=p.getZ(c)-z;
    const det=u*t-v*s;
    if(det<-.00001)out.push({x,y,z,u,v,s,t,det});
  }
}

function supported(surfaces,[x,z],h) {
  return surfaces.some(q=>{
    if(Math.abs(q.y-h)>.004)return false;
    const a=((x-q.x)*q.t-(z-q.z)*q.s)/q.det;
    const b=((z-q.z)*q.u-(x-q.x)*q.v)/q.det;
    return Math.min(a,b,1-a-b)>=-.001;
  });
}

const builders=[buildGunawarmanNorth,buildGunawarmanSouth,buildGunawarmanSide,buildGunawarmanCorners];
const palette=Object.fromEntries(('cream stone steel wood glass gold navy slate soil concrete bronze brick '+
  'teak silver glow sand clay red dark paver tile trim').split(' ').map(k=>[k,k]));

for(const atlas of ['world','world-canonical'])test('Gunawarman: context detail stands on authored paving in '+atlas,async t=>{
  const records=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=records[0].q;
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=points=>points.some(([x,z])=>x>-2500 && x<-1900 && z>5150 && z<6300);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);await initLandmarkToolkit(ctx);
  ctx.ROADS=records.filter(r=>r.k==='r' && !r.y && near(xy(r.p)))
    .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
  const hosts=new Map(records.filter(r=>r.k==='b' && near(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
  const owners=new Set(),plans=new Map(),errors=new Set(),rejected=[],counts={};
  let triangles=0;
  ctx.LMK={};
  ctx.streetStreamer={enqueueShrubs:(_,rows)=>rows.length};
  ctx.onGunawarmanContext=plan=>{
    assert.ok(!plans.has(plan.id),'duplicate plan '+plan.id);
    plans.set(plan.id,plan);
  };
  ctx.addDet=(id,emit)=>{
    assert.ok(hosts.has(id) && !owners.has(id),id);
    owners.add(id);
    const fid=owners.size+5000, surfaces=[],rendered=new Set();
    ctx.LMK.put=(mat,g,owner,info)=>{
      assert.equal(owner,fid);
      if(info?.role?.startsWith('context-')){
        assert.equal(info.owner,id);
        rendered.add(info.role.slice(8));
        triangles+=(g.index?.count??g.attributes.position.count)/3;
      } else collectSurfaces(g,surfaces);
      g.dispose();
    };
    emit({fid,ring:hosts.get(id)});
    const plan=plans.get(id);
    if(!plan)return;
    if(!plan.roadId) errors.add(id+' disconnected from road');
    for(const r of plan.rejected)rejected.push([id,r.reason,r.index]);
    for(const item of plan.items) {
      const {kind,u,v,w,d,y}=item;
      assert.ok(rendered.has(kind),id+' '+kind+' not drawn');
      counts[kind]=(counts[kind]||0)+1;
      for(const a of [-.47,0,.47])for(const b of [-.47,0,.47]) {
        const sample=plan.frame.P(u+a*w,v+b*d);
        if(!supported(surfaces,sample,y)) errors.add(id+' '+kind+' unsupported at '+[a,b]+' y='+y);
      }
    }
    if(process.env.GUNAWARMAN_REPORT) t.diagnostic(id+' '+plan.roadId+' '+plan.items.map(i=>i.kind+'@'+i.u.toFixed(2)+','+i.v.toFixed(2)).join(' '));
  };
  for(const build of builders) build(ctx,palette);
  t.diagnostic(JSON.stringify({owners:owners.size,plans:plans.size,active:[...plans.values()].filter(p=>p.items.length).length,counts,triangles,rejected}));
  assert.deepEqual([...errors],[]);
  // Regression floor: 6 north, 21 south, 8 side, 4 corner approaches.
  assert.ok([...plans.values()].filter(p=>p.items.length).length>=39);
  for(const kind of ['threshold','host','menu','sign','table','garden','parking']) assert.ok(counts[kind],kind);
  assert.ok(triangles>0 && triangles<16000,'context triangle budget changed');
  assert.ok(plans.get('w528351519').items.length,'No.16 frontage lost');
  assert.ok(plans.get('w124080273').items.some(i=>i.kind==='parking'));
  assert.ok(plans.get('w124075529').items.some(i=>i.kind==='threshold'));
  assert.ok(!plans.get('w528332319').items.some(i=>i.kind==='table'),'takeaway does not authorize a dining terrace');
});
