import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {GBK_SOFTBALL_APRONS,GBK_SOFTBALL_FIELDS,inGbkField,planGbkSoftball} from '../src/world/landmarks/gbk-softball-field-plan.js';
import {emitGbkSoftballField} from '../src/world/landmarks/gbk-softball-fields.js';
import {initGbkSoftballStand} from '../src/world/landmarks/gbk-softball-stands.js';
import {createGeoAuditSession,auditGeometryTopology} from '../src/world/arch/geo-audit.js';

const frame=(cx,cz,a)=>{
  const u=[Math.cos(a),Math.sin(a)], v=[-u[1],u[0]];
  return {cx,cz,a,u,v,ry:-a,P:(x,z)=>[cx+u[0]*x+v[0]*z,cz+u[1]*x+v[1]*z]};
};
const box=(f,u,v,y,w,h,d)=>{
  const [x,z]=f.P(u,v);
  return new THREE.BoxGeometry(w,h,d).rotateY(f.ry).translate(x,y+h/2,z);
};
const cyl=(x,z,y,h,r,t,n)=>new THREE.CylinderGeometry(t,r,h,n).translate(x,y+h/2,z);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const checkEdges=(ring,fn)=>{
  for(let i=0;i<ring.length;++i)fn(ring[i],ring[(i+1)%ring.length]);
};

for (const suffix of ['', '-canonical']) test('GBK softball: both dirt sidelines meet, gate openings and terrain '+(suffix||'legacy'),t=>{
  const rows=JSON.parse(gunzipSync(fs.readFileSync('public/compiled/world'+suffix+'.json.gz')));
  for (const [id,site] of Object.entries(GBK_SOFTBALL_FIELDS)){
    const a=rows.find(r=>r.id===id && r.t==='pi').r[0], q=rows[0].q;
    const ring=Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
    const {rays,lines,bases,fence}=planGbkSoftball(site,ring);
    let perimeter=0,area2=0;
    checkEdges(ring,(a,b)=>{perimeter+=dist(a,b);area2+=a[0]*b[1]-b[0]*a[1];});
    assert.equal(bases.length,4,id);
    assert.ok(lines.every(([,len])=>len>site.bases*2.5),id+' foul lines must face the outfield');
    assert.ok(bases.every(p=>dist(p,site.mound)<site.radius),id+' all four bases on clay');
    const touched=rays.filter(r=>dist(r.clay,r.outer)<.0001);
    assert.ok(touched.length>=6,id+' backstop must meet the infield');
    const gates=fence.filter(e=>e.gateEnd);
    assert.equal(gates.length,2,id);
    let covered=0;
    checkEdges(fence,(a,b)=>{
      covered+=dist(a.a,a.b);
      assert.ok(Math.abs(dist(a.b,b.a)-(a.gateEnd?1.90:0))<.001,id+' unexpected gap at post');
      assert.equal(a.gateEnd,b.gateStart);
    });
    assert.ok(Math.abs(covered+3.8-perimeter)<.001,'all perimeter segments accounted for');
    for (const apron of GBK_SOFTBALL_APRONS)checkEdges(apron,(a,b)=>{
      const n=Math.ceil(dist(a,b)/.15);
      for(let i=0;i<n;i++){
        const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n;
        assert.ok(!inGbkField(x,z,ring),id+' training hardstanding crosses pitch');
      }
    });
    const session=createGeoAuditSession();
    let surface=0,mesh=0,area=0,triangles=0;
    const LMK={put(m,g){
      session.record(g,{id:id+'_'+session.parts.length,role:'field'});
      const p=g.attributes.position;
      triangles+=(g.index?.count||p.count)/3;
      if(m==='mesh')mesh++;
      if(m==='turf'){
        surface++;
        const c=g.attributes.color;
        assert.ok(c && c.count===p.count);
        assert.ok(new Set(c.array).size>20,'subtle grass and wear variation');
        for(let j=0;j<p.count;j+=3){
          const up=g.attributes.normal.getY(j);
          if(Math.abs(up)<.001)continue; // vertical margin only
          assert.ok(up>.99,id+' bottom or reversed face');
          const xy=i=>[p.getX(i),p.getZ(i)];
          const [a,b,c]=[xy(j),xy(j+1),xy(j+2)];
          area+=Math.abs((a[0]-c[0])*(b[1]-c[1])-(b[0]-c[0])*(a[1]-c[1]))*.5;
        }
      }
      g.dispose();
    }};
    emitGbkSoftballField({LMK,LK:{frame},box,cyl},site,ring,{turf:'turf',mesh:'mesh',steel:'steel',chalk:'chalk'});
    assert.equal(surface,1,'no conflicting layers');
    assert.ok(Math.abs(area-Math.abs(area2)*.5)<.08,id+' projected area');
    assert.equal(mesh,fence.length,id+' complete mesh');
    assert.ok(triangles<5500,id+' geometry cap');
    assert.deepEqual(auditGeometryTopology(session.parts),[]);
    t.diagnostic(id+': '+mesh+' closed screen sections, two gates, '+triangles+' triangles total');
  }
});

test('GBK tribune: 700 individually formed seats, grouped by half row, two seating banks',()=>{
  const m={stone:'stone',white:'white',dark:'dark',glass:'glass',teal:'teal',silver:'silver',lamp:'lamp',clay:'clay',turf:'turf'};
  let backs=0,batches=0;
  const ctx={LK:{frame},box,cyl,ext:()=>new THREE.BoxGeometry(1,1,1),addDet(id,cb){
    if(id==='w403720960')cb({fid:44,ring:[]});
  },LMK:{put(mat,g){
    if(mat===m.white && g.type==='BufferGeometry' && g.attributes.position.count>=330){
      const n=g.attributes.position.count/30;
      assert.ok(n===11||n===20);
      batches++;
      backs+=n;
    }
    g.dispose();
  }}};
  initGbkSoftballStand(ctx,m,'GBK SOFTBALL');
  assert.equal(backs,700);
  assert.equal(batches,44);
});
