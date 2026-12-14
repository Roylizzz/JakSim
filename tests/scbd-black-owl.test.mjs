import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { buildBlackOwl, buildNurulIslam } from '../src/world/landmarks/scbd-black-owl.js';
import { SCBD_ENV_CURATION as owners } from '../src/world/landmarks/scbd-district-env.js';
import { createJakartaUrbanProps } from '../src/world/landmarks/jakarta-urban-props.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';

const owl='w1560949446', mosque='w521807781', market='w521807780';
const colors='black charcoal white stone silver soil brick glass gold letter light green travertine tile'.split(' ');
const palette={...Object.fromEntries(colors.map(c=>[c,c])),name:'BLACK OWL',label:'MASJID NURUL ISLAM'};
for (const suffix of ['', '-canonical']) test('SCBD Black Owl, Nurul Islam and market frontage '+suffix,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=data[0].q, pts=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[i*2+1]*q]);
  const near=ring=>ring.some(([x,z])=>x>-2320&&x<-2080&&z>4850&&z<5050);
  const shrubs=[];
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},LMK:{},patch:m=>m,archSolidPBR:(_,key)=>key,
    matCoolGrey:'grey',matDarkCharc:'steel',streetStreamer:{enqueueShrubs(_key,rows){shrubs.push(...rows);}}};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const props=createJakartaUrbanProps(ctx);
  const roads=data.filter(r=>r.k==='r'&&!r.y&&near(pts(r.p))).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),false))}));
  const corridor=createRoadCorridorIndex(roads);
  const b=new Map(data.filter(r=>r.k==='b'&&near(pts(r.r[0]))).map(r=>[r.id,ctx.orient([pts(r.r[0])])[0]]));
  assert.ok(b.has(market)&&b.has('w498714774'));
  assert.equal(owners[owl].n,data.find(r=>r.id===owl).n);
  assert.equal(owners[owl].t,'bar');
  for(const id of [owl,mosque]) {
    const ring=b.get(id),other=[...b].filter(([k])=>k!==id);
    const [cx,cz]=ring.reduce(([a,b],[x,z])=>[a+x/ring.length,b+z/ring.length],[0,0]);
    const face=ctx.LK.edges(ring).sort((a,b)=>b.n[0]-a.n[0])[0];
    const f=ctx.LK.frame(...face.fr.P(face.l/2,0),face.fr.a+Math.PI);
    let tri=0,glyphs=0,min=Infinity,signNear=Infinity,finOut=-Infinity;
    let high=-Infinity,low=Infinity,glassHigh=-Infinity,hasRail=false;
    const isBar=id===owl, passage=isBar?4:-8.7;
    const check=(x,z)=>{
      for(const [key,r] of other)assert.ok(!pointInRing(x,z,r),id+' intrudes into '+key);
      min=Math.min(min,corridor.minGroundEdgeClearance(x,z,{maxDist:6}));
    };
    ctx.LMK.put=(mat,g,key)=>{
      assert.ok(mat);
      assert.equal(key,id);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      tri+=(g.index?.count??p.count)/3;
      const glyph=!!g.parameters?.options?.depth;
      if(glyph) glyphs++;
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
        check(x,z);
        const u=(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1];
        const v=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
        if(y>.42&&y<2.46&&v>.15&&v<4.6)assert.ok(Math.abs(u-passage)>1.05,'obstructed walk');
        if(mat==='glass') glassHigh=Math.max(glassHigh,y);
        if(mat==='light') assert.ok(y<.5,'no solid light sheet over glazing');
        if(isBar && mat==='black' && u>11 && u<27 && y>10) finOut=Math.max(finOut,v);
        if(isBar && mat==='gold') signNear=Math.min(signNear,v);
        if(!isBar&&mat==='green'&&v>3.7&&y>2.45) hasRail=true;
        high=Math.max(high,y);low=Math.min(low,y);
      }
    };
    (isBar?buildBlackOwl:buildNurulIslam)(ctx,{fid:id,ring,cx,cz},palette,props);
    for(const [x,,z] of shrubs) check(x,z);
    t.diagnostic(id+' tri='+tri+' clear='+min.toFixed(3)+'m shrubs='+shrubs.length+' glyphs='+glyphs);
    assert.ok(min>.20&&Number.isFinite(min),id+' road clearance '+min);
    assert.ok(glyphs>=10 && low<-.1 && high>15 && tri<8500);
    assert.ok(shrubs.length>=3);
    if(isBar) {
      assert.ok(glassHigh>4&&glassHigh<5);
      assert.ok(signNear>finOut+.04&&Number.isFinite(signNear)&&Number.isFinite(finOut),'channel lettering clear of fins');
    } else assert.ok(hasRail);
    shrubs.length=0;
  }
});
