import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {penangSite,PENANG_ID} from '../src/world/landmarks/penang-sirih.js';
import {SABANG_CURATION,planSabang} from '../src/world/landmarks/sabang-plan.js';

const seg=(x,z,a,b,c,d)=>{
 const dx=c-a,dz=d-b,k=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(x-a-k*dx,z-b-k*dz);
};
const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function eGap(a,b,c,d){
 if(orient(a,b,c)*orient(a,b,d)<0&&orient(c,d,a)*orient(c,d,b)<0)return 0;
 return Math.min(seg(...a,...c,...d),seg(...b,...c,...d),seg(...c,...a,...b),seg(...d,...a,...b));
}
function inTri(p,a,b,c){
 if(Math.abs(orient(a,b,c))<1e-7)return false;
 const x=orient(a,b,p),y=orient(b,c,p),z=orient(c,a,p);
 return (x>=0&&y>=0&&z>=0)||(x<=0&&y<=0&&z<=0);
}

for(const suffix of ['','-canonical']){
 const raw=JSON.parse(gunzipSync(fs.readFileSync('public/compiled/world'+suffix+'.json.gz'))),q=raw[0].q;
 const pts=f=>f.filter((_,i)=>!(i%2)).map((x,i)=>[x*q,f[2*i+1]*q]);
 const local=f=>pts(f).some(([x,z])=>x>-450&&x<350&&z>-440&&z<300);
 const roads=raw.filter(r=>r.k==='r'&&local(r.p)).map(r=>({...r,l:pts(r.p)}));
 const localSegments=roads.flatMap(r=>r.l.slice(1).map((p,i)=>[r.l[i],p,r.w])).filter(([a,b,w])=>
   Math.min(a[0],b[0])-w/2<7&&Math.max(a[0],b[0])+w/2>-35&&Math.min(a[1],b[1])-w/2<8&&Math.max(a[1],b[1])+w/2>-43);
 const blds=raw.filter(r=>r.k==='b'&&local(r.r[0])).map(r=>pts(r.r[0]));
 const {K,streets,alley}=planSabang(roads,blds,[]);
 test((suffix||'expanded')+' bistro: four storeys, compound roof and open street-facing undercroft',async()=>{
   const rec=raw.find(r=>r.id===PENANG_ID),ctx={state:{},REC:{b:[]},WORLD_ANCHORS:{},patch:m=>m};
   initMath(ctx);await initLandmarkToolkit(ctx);
   const ring=ctx.orient([pts(rec.r[0])])[0],old=structuredClone(ring);
   const parts=new Map();let gap=Infinity;
   ctx.LMK={put(m,g,f,{role}){
     assert.equal(f,27);assert.ok(m);const p=g.attributes.position;
     for(let i=0;i<p.count;i++){
       const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
       assert.ok(Number.isFinite(x+y+z));gap=Math.min(gap,K.road(x,z));
       if(role!=='bistro-floor'&&role!=='parking-column')assert.ok(y>=3.53,role+' blocks parking');
     }
     const ix=g.index,N=ix?ix.count:p.count;
     for(let j=0;j<N;j+=3){
       const tri=[0,1,2].map(i=>{const k=ix?ix.getX(j+i):j+i;return [p.getX(k),p.getZ(k)];});
       const [a,b,c]=tri;
       for(const [s,t,w] of localSegments){
         const clearance=(inTri(s,a,b,c)||inTri(t,a,b,c)?0:Math.min(eGap(a,b,s,t),eGap(b,c,s,t),eGap(c,a,s,t)))-w/2;
         assert.ok(clearance>.05,role+' intersects road surface: '+clearance);
       }
     }
     parts.set(role,(parts.get(role)||0)+1);g.dispose();
   }};
   const m=Object.fromEntries('concrete glass steel timber ivory stone deck tile bronze darkGreen'.split(' ').map(k=>[k,k]));
   penangSite(ctx,{fid:27,ring},m);
   assert.equal(SABANG_CURATION[PENANG_ID].lv,4);
   for(const role of ['bistro-glass-ridge','bistro-pale-ridge','bistro-rear-cap','bistro-west-roof','bistro-east-roof','badge-rim','badge-inset','badge-letters'])
     assert.ok(parts.has(role),role);
   assert.equal(parts.get('parking-column'),9);assert.equal(parts.get('timber-fin'),63);
   assert.ok(gap>.05,'part inside carriageway '+gap);assert.deepEqual(ring,old);
 });
 test((suffix||'expanded')+' bistro: decorative envelope clears roads, north walk not duplicated across driveways',()=>{
   for(const [rows,pad] of [[streets.hedges,2.58],[streets.beds,2.23],[streets.parterres,3.4],[streets.trees,.72],[alley,2.0]])
    for(const [x,z] of rows)if(x>=-115&&x<=64&&z>=-88&&z<=18)assert.ok(K.road(x,z)>pad);
   const hits=new Set(roads.filter(r=>r.c==='service'&&r.l.some(([x,z])=>x>=-247.5&&x<=-22.5&&z>=-82.6&&z<=-78.4)).map(r=>r.id));
   assert.ok(hits.size>=5,'former fixed street slab crosses multiple real service roads');
   assert.ok(!fs.readFileSync('src/world/landmarks/monas-south-ring.js','utf8').includes('225.0, 0.295, 4.2'));
 });
}
