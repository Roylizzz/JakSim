import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { thamrinVerge } from '../src/world/streetscape/thamrin-verge.js';
import { biMarkerSightline } from '../src/world/landmarks/bi-sign-site.js';
import { isTopasServiceRoof } from '../src/world/landmarks/cideng-thamrin-plan.js';
import { sarinahBridge, sarinahLanding, SARINAH_JPO } from '../src/world/streetscape/sarinah-jpo.js';

function inRing(x,z,p) {
  let inside=false;
  for (let i=0,j=p.length-1;i<p.length;j=i++) {
    const [u,v]=p[i], [a,b]=p[j];
    if ((v>z)!==(b>z) && x<(a-u)*(z-v)/(b-v)+u) inside=!inside;
  }
  return inside;
}
for (const name of ['world','world-canonical']) test(name+': Thamrin bays stay out of paths and arrivals',t=>{
  const raw=JSON.parse(gunzipSync(readFileSync('public/compiled/'+name+'.json.gz')));
  const Qd=raw[0].q;
  function pts2(a) {
    const pts=[];
    for (let i=0;i<a.length;i+=2) pts.push([a[i]*Qd,a[i+1]*Qd]);
    return pts;
  }
  const ROADS=raw.filter(r=>r.k==='r').map(r=>({r,pl:{p:pts2(r.p)}}));
  assert(ROADS.some(({r})=>r.id===SARINAH_JPO && r.y));
  assert(raw.some(b=>b.k==='b' && b.id==='w1226072558'));
  const ctx={Qd,pts2,inRing,ROADS,REC:{b:raw.filter(b=>b.k==='b')}};
  const plan=thamrinVerge(ctx), items=plan.plan(), counts={};
  const occludesBi=p=>p.sign<0&&p.kind==='bed'&&biMarkerSightline(p.x,p.z,p.halfX,p.halfZ);
  assert.ok(thamrinVerge({...ctx,REC:{b:ctx.REC.b.filter(b=>b.id!=='w499205077')}}).plan().some(occludesBi),
    'original generic concrete planter actually occludes this street-facing logo');
  assert.ok(!items.some(occludesBi),'BI logo remains visible from the Thamrin footway');
  assert.ok(items.some(p=>p.sign<0&&p.kind==='tree'&&Math.abs(p.z+226.2)<11),'retain existing nearby trees');
  const grates=items.filter(it=>it.grate&&!it.civic),civic=items.filter(it=>it.civic);
  assert.equal(civic.length,3,'supported pits fit both sides of the Bawaslu entrance');
  for(const {x,z} of [...grates,...civic]){
    assert.ok(!plan.road(x,z,.62,true),'native tree trunk too close to service traffic');
    assert.ok(plan.aprons.some(p=>inRing(x,z,p)),'unsupported grate');
  }
  const walk=plan.aprons.find(p=>inRing(-532,587.5,p));
  assert.ok(walk&&inRing(-525,585,walk),'both open service covers connect to the public walk');
  for(let x=-542.9;x<=-524.5;x+=.21)for(let z=583.6;z<588.6;z+=.2) {
    if(inRing(x,z,walk))assert.ok(!plan.road(x,z,.39,true),'service walk on a carriageway');
  }
  t.diagnostic('Topas supported pits: '+grates.length);
  assert.ok(grates.length>=2 && grates.every(p=>p.z<541 || p.z>556));
  for (const east of [false,true]) {
    const {foot:[x,z]}=sarinahLanding(east,6.77);
    for (const dx of [-1.16,0,1.16]) {
      assert.ok(plan.aprons.some(p=>inRing(x+dx,z-1.66,p)), 'supported JPO threshold');
      assert.ok(!plan.road(x+dx,z-1.66,0,true) && !plan.building(x+dx,z-1.66));
    }
  }
  const covers=ctx.REC.b.filter(b=>isTopasServiceRoof(b,Qd));
  assert.equal(covers.length,2);
  for (const b of covers) {
    for (const change of [{n:'shop'},{h:8},{lv:1},{t:'residential'},{prov:{source:'osm'}},
      {heightSource:'exact_osm_height'},{r:[b.r[0].map(v=>v+100)]}])
      assert.ok(!isTopasServiceRoof({...b,...change},Qd));
  }
  const cross=plan.wahidBays();
  for (const side of [1,-1]) for(const west of [true,false]) {
    const strip=cross.filter(b=>b.side===side && (b.x< -480)===west);
    t.diagnostic(`${side} west=${west}: ${strip.length} bays`);
    assert.ok(strip.some(b=>b.kind==='tree'));
  }
  for(const {x,z,halfX,halfZ} of cross)
    for(const px of [x-halfX,x,x+halfX]) for(const pz of [z-halfZ,z,z+halfZ])
      assert(!plan.road(px,pz) && !plan.building(px,pz) && !plan.reserved(px,pz));
  assert(items.length>110);
  assert.equal(plan.plan().length,items.length);
  for (const item of items) {
    const {x,z,halfX,halfZ,kind,sign}=item;
    counts[kind]=(counts[kind]||0)+1;
    assert(!(sign<0 && z>285 && z<345),'McD authors its own pavement');
    assert(!(sign<0 && z>423 && z<435),'Bawaslu arrival');
    for (let i=-4;i<=4;i++) {
      const pz=z+i*halfZ/4, p=plan.profile(pz);
      assert(sign*(x-(sign<0?p.left:p.right))-halfX>2.1,'full tactile path at '+JSON.stringify(item));
      for (const px of [x-halfX,x,x+halfX]) {
        assert(!plan.road(px,pz) && !plan.building(px,pz) && !plan.reserved(px,pz),JSON.stringify(item));
      }
    }
  }
  for (const kind of ['tree','bed','lamp','bench','bin']) assert(counts[kind]>0);
  for (let i=0;i<items.length;i++) {
    const a=items[i];
    for(let j=i+1;j<items.length;j++){
      const b=items[j];
      assert(Math.abs(a.x-b.x)>a.halfX+b.halfX || Math.abs(a.z-b.z)>a.halfZ+b.halfZ);
    }
  }
  const m=items.find(it=>it.kind==='bed');
  const guarded=thamrinVerge({...ctx,thamrinFrontage:{reserved:(_,z,pad)=>Math.abs(z-(m.z+m.halfZ))<pad}});
  assert(guarded.plan().every(it=>Math.abs(it.z-(m.z+m.halfZ))>it.halfZ),'drive cut over far end, not centre');
  t.diagnostic(JSON.stringify({counts,aprons:plan.aprons.length}));
});

test('Sarinah: two published spans, 2.1m clear, deck remains open at the BRT exchange',()=>{
  const parts=[], led=[], glass=[];
  sarinahBridge([-519.5,468],[-475,470],6.77,(...p)=>parts.push(p),glass,led);
  for (const p of parts) {
    assert(p.slice(0,3).every(n=>n>0));
    assert(p.slice(0,5).concat(p.slice(6,10)).every(Number.isFinite));
    if (p[3]-p[1]/2 < 2.30 && p[3]+p[1]/2>0.08)
      assert(Math.abs(p[4])-p[2]/2>=1.05-1e-6,'clear envelope obstructed');
  }
  assert.deepEqual(parts.filter(p=>p[10]===led).map(p=>p[0]),[19.54,19.54,20.24,20.24]);
  assert(parts.some(p=>p[10]===glass));
  assert(parts.length<300,'excessive JPO geometry');
});
