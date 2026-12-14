import test from 'node:test';
import assert from 'node:assert/strict';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createLateShrubIntake } from '../src/world/vegetation/late-shrub-intake.js';
import { buildGunawarmanContextDetail, placeGunawarmanContext } from '../src/world/landmarks/gunawarman-context-detail.js';

const shared=Object.fromEntries('dark wood cream stone soil'.split(' ').map(key=>[key,key]));
async function fixture(angle) {
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const frame=ctx.LK.frame(-2208,5734,angle);
  ctx.ROADS=[{id:'avenue',c:'secondary',w:6,pts:[frame.P(-14,12.11),frame.P(14,12.11)]}];
  const spec={id:'test-parcel',fid:144,frame,door:[0,0],walk:[0,7],label:"A & J's",plants:[],
    zones:[
      {bounds:[-7,-4,.8,6],y:.32,kinds:['parking'],driveway:true},
      {bounds:[-3.7,-1.1,1,3],y:.45,kinds:['table']},
      {bounds:[-3.7,-1.1,4,5],y:.45,kinds:['garden']},
      {bounds:[-.8,.8,.15,1.1],y:.58,kinds:['threshold']},
      {bounds:[1.1,2.1,1,2],y:.56,kinds:['menu']},
      {bounds:[1.1,2.1,3,4],y:.56,kinds:['host']},
      {bounds:[1.1,3.1,5,6],y:.54,kinds:['sign']},
    ]};
  return {ctx,spec};
}

function capture(ctx,spec) {
  const meshes=[];
  ctx.LMK.put=(material,g,fid,meta)=>{
    assert.ok(Object.values(shared).includes(material));
    assert.equal(fid,spec.fid);
    assert.equal(meta.owner,spec.id);
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    meshes.push({material,g,role:meta.role});
  };
  return meshes;
}

for (const angle of [-1.574,.316,2.773]) test('Gunawarman: complete assembled footprint, support and mounting at '+angle,async t=>{
  const {ctx,spec}=await fixture(angle);
  const meshes=capture(ctx,spec);
  let reported;
  ctx.onGunawarmanContext=p=>reported=p;
  const plan=placeGunawarmanContext(ctx,shared,spec);
  assert.equal(plan,reported);
  assert.equal(plan.roadId,'avenue');
  assert.deepEqual(plan.rejected,[]);
  assert.deepEqual(plan.items.map(item=>item.kind),spec.zones.map(z=>z.kinds[0]));
  const {frame}=spec;
  let triangles=0;
  for(const item of plan.items) {
    const {u,v,w,d,y,kind}=item;
    const [cx,cz]=frame.P(u,v);
    let low=Infinity,high=-Infinity,glyphs=0;
    for(const {g,role} of meshes) if(role==='context-'+kind) {
      const p=g.attributes.position;
      triangles+=(g.index?.count??p.count)/3;
      let back=Infinity,face=-Infinity;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i)-cx,z=p.getZ(i)-cz,h=p.getY(i)-y;
        const a=x*frame.u[0]+z*frame.u[1],b=x*frame.v[0]+z*frame.v[1];
        assert.ok(Math.abs(a)<=w/2+.001&&Math.abs(b)<=d/2+.001,kind+' at '+[a,b]);
        low=Math.min(low,h);high=Math.max(high,h);
        back=Math.min(back,b);face=Math.max(face,b);
      }
      if(kind==='sign'&&g.type==='ExtrudeGeometry') {
        assert.ok(back<.0715 && face>.10,'channel letter mounted inside panel and protrudes');
        glyphs++;
      }
      g.dispose();
    }
    assert.ok(low>=-.016&&low<.001&&high>.015,kind+' support '+[low,high]);
    if(kind==='sign') assert.equal(glyphs,5);
    if(kind==='threshold') assert.ok(high<.021);
  }
  assert.ok(triangles<1900);
  assert.equal(spec.plants.length,3);
  const bed=plan.items.find(item=>item.kind==='garden');
  const [x,z]=frame.P(bed.u,bed.v);
  for(const [px,py,pz] of spec.plants) {
    assert.ok(Math.hypot(px-x,pz-z)<.41);
    assert.ok(Math.abs(py-bed.y-.416)<.001);
  }
  const cells=[];
  const intake=createLateShrubIntake({cfgs:[{key:'shrub'},{key:'shrubPucuk'}],cells,cellSize:280});
  assert.equal(intake.enqueue('gunawarman-test',spec.plants),3);
  assert.equal(intake.enqueue('gunawarman-test',spec.plants),0);
  t.diagnostic(triangles+' triangles on 7 accepted surfaces; 3 native shrubs');
});

test('Gunawarman: private context never installs props from a rejected request',async()=>{
  const {ctx,spec}=await fixture(.149);
  const meshes=capture(ctx,spec);
  const sign=spec.zones.at(-1);
  for(const [label,reason] of [['','no-tenant'],['A@B','unsupported-glyph']]) {
    const plan=placeGunawarmanContext(ctx,shared,{...spec,label,zones:[sign]});
    assert.equal(plan.items.length,0);
    assert.equal(plan.rejected[0].reason,reason);
  }
  const blocked=placeGunawarmanContext(ctx,shared,{...spec,blocked:[[-9,9,0,7]]});
  assert.equal(blocked.items.length,0);
  assert.equal(meshes.length,0);
  assert.deepEqual(spec.plants,[]);
});

test('Gunawarman: standalone adapter submits one grouped native bed and preserves the host plan',async()=>{
  const {ctx,spec}=await fixture(Math.PI/2);
  const calls=[];
  ctx.streetStreamer={enqueueShrubs:(key,rows)=>calls.push([key,rows])};
  const meshes=capture(ctx,spec);
  const plan={...spec,items:[Object.freeze({kind:'garden',u:3,v:2,w:1.44,d:.65,y:.56,heading:Math.PI})]};
  buildGunawarmanContextDetail(ctx,plan,shared);
  assert.equal(calls.length,1);
  assert.deepEqual(calls[0][1].map(r=>r[10]),['shrub','shrubPucuk','shrub']);
  assert.deepEqual(spec.plants,[]);
  for(const {g} of meshes) g.dispose();
});
