import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { BALITUNG_IDENTITY_CURATION as sites } from '../src/world/landmarks/balitung-identity-plan.js';
import { buildBalitungIdentity } from '../src/world/landmarks/balitung-identity.js';

const m=Object.fromEntries(('stone cream concrete dark steel bronze teak wood tile brick slate glass '+
  'soil paver sand olive red gold white tactile green blue coral').split(' ').map(k=>[k,k]));
const isNear=pts=>pts.some(([x,z])=>x>-2250&&x<-1960&&z>5100&&z<5370);
const entries=[27,55,67,79,89.25,105,115.8,130,142.75,160.5,173.75,185.75];
const drives=[94.8,120,147.21,177.6];

for (const atlas of ['world','world-canonical']) test('Balitung shop courts / '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*data[0].q,a[2*i+1]*data[0].q]);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
    ctx.ROADS=data.filter(r=>r.k==='r'&&!r.y&&isNear(xy(r.p)))
      .map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),false))}));
    const pl=ctx.ROADS.find(r=>r.r.id==='w650428282').pl;
    const intel=createRoadCorridorIndex(ctx.ROADS);
    const buildings=new Map(data.filter(r=>r.k==='b'&&isNear(xy(r.r[0]))).map(r=>[r.id,ctx.orient(r.r.map(xy))[0]]));
    const before=structuredClone(buildings);
    const visited=new Set(), signs=new Set(), conflicts=new Set(), roles={}, paths=[], areas=[], plots=[], props=[];
    let triangles=0, minimum=Infinity;
    ctx.streetStreamer={enqueueShrubs(key,rows){ plots.push(...rows); }};
    ctx.onGunawarmanContext=p=> {
      assert.deepEqual(p.rejected,[],p.id);
      assert.equal(p.roadId,'w650428282');
      for(const {u,v,w,d,kind} of p.items) for(const dx of [-w/2,w/2]) for(const dz of [-d/2,d/2])
        props.push({id:p.id,kind,pt:p.frame.P(u+dx,v+dz)});
    };
    ctx.LMK={};
    function addDet(id,fn) {
      assert.ok(sites[id]?.own && buildings.has(id) && !visited.has(id));
      visited.add(id);
      const fid=visited.size, ring=buildings.get(id);
      const near=[...buildings].filter(([other,r])=>other!==id && Math.hypot(r[0][0]-ring[0][0],r[0][1]-ring[0][1])<65);
      ctx.LMK.put=(mat,g,owner,info)=>{
        assert.equal(owner,fid);
        assert.equal(info.owner,id);
        assert.ok(mat);
        const p=g.attributes.position, role=info.role;
        (roles[role]??=new Set()).add(id);
        assert.ok(p.array.every(Number.isFinite));
        triangles+=(g.index?.count??p.count)/3;
        if(role==='letters') signs.add(id);
        if(['walk','bay','apron','passage'].includes(role)) {
          const points=g.parameters.shapes.getPoints().map(a=>[a.x,-a.y]);
          if(role==='apron') areas.push({id,points}); else paths.push({id,role,points});
        }
        for(let i=0;i<p.count;i++) {
          const x=p.getX(i), z=p.getZ(i);
          minimum=Math.min(minimum,intel.minGroundEdgeClearance(x,z,{maxDist:30}));
          for(const [key,r] of near) if(pointInRing(x,z,r)) conflicts.add(id+' '+role+' hits '+key);
        }
      };
      fn({fid,ring});
    }
    buildBalitungIdentity(ctx,ctx.LMK,ctx.LK,addDet,m);
    t.diagnostic(JSON.stringify({triangles,minimum,plants:plots.length}));
    assert.deepEqual([...conflicts],[]);
    for(const {id,kind,pt} of props) {
      assert.ok(pointInRing(...pt,areas.find(a=>a.id===id).points),id+' '+kind+' not on court');
    }
    assert.deepEqual(before,buildings);
    assert.equal(visited.size,14);
    assert.equal(signs.size,10);
    assert.equal(sites.w538876290.st,2);
    assert.ok(roles['salira-upper-window'].has('w538876290'));
    assert.ok(roles['salira-blind'].has('w538876290'));
    assert.ok(roles['salira-terrace'].has('w538876290'));
    assert.ok(roles['salira-bench'].has('w538876290'));
    assert.equal(areas.length,12);
    assert.equal(roles['threshold-link'].size,2);
    assert.equal(roles['context-sign'].size,5);
    assert.equal(roles['context-parking'].size,4);
    assert.ok(plots.length>=30 && minimum>0);
    for(const [x,,z] of plots) assert.ok(!Array.from(buildings.values()).some(r=>pointInRing(x,z,r)));
    for(const [axes,role,radius] of [[entries,'walk',.9],[drives,'bay',1.55],[[153.3],'passage',.85]]) {
      
      for(const s of axes) for(const side of [-1,1]) {
        const [x,z,tx,tz]=pl.at(s+side*radius);
        assert.ok(paths.some(a=>a.role===role&&a.points.some(([X,Z])=>Math.hypot(X-x+tz*6.1,Z-z-tx*6.1)<.001)),role+' at '+s);
      }
    }
});

