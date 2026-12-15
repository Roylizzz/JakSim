import test from 'node:test';
import * as THREE from 'three';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { createGeoAuditSession, auditGeometryTopology } from '../src/world/arch/geo-audit.js';
import { openCidengKerb } from '../src/world/streetscape/cideng-network.js';
import { gambirFrame, gambirSpans, gambirCanopy, gambirFasciaSignPlan, gambirRoofMark, kaiRelief, GAMBIR_PORTICO, GAMBIR_ROOF, GAMBIR_COACH } from '../src/world/streetscape/gambir-station.js';
import { gambirStationKerbs, gambirTransfers } from '../src/world/streetscape/gambir-station-cuts.js';
import { gambirPublicRealm } from '../src/world/landmarks/gambir-public-realm.js';
import { measure3DText } from '../src/world/landmarks/text-3d.js';

for (const suffix of ['', '-canonical']) test('Gambir: stepped roof, public walks, streets, DAMRI '+(suffix||'default'),async t=>{
  const all=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suffix+'.json.gz',import.meta.url))));
  const q=all[0].q;
  const pts=a=>Array.from({length:a.length/2},(_,i)=>[a[i*2]*q,a[2*i+1]*q]);
  const local=r=>{const p=r.r?.[0]||r.p;return p?.some((x,i)=>i%2===0&&x*q>220&&x*q<470&&p[i+1]*q> -930&&p[i+1]*q< -570);};
  const buildings=all.filter(r=>r.k==='b'&&local(r)), rds=all.filter(r=>r.k==='r'&&!r.y&&!r.underpass&&local(r));
  const ring=id=>pts(buildings.find(b=>b.id===id).r[0]);
  const hall=ring('w201183532'), F=gambirFrame(hall), spans=gambirSpans(F,ring(GAMBIR_ROOF));
  assert.equal(spans.length,7);
  assert.ok(spans[0].hw<spans[1].hw&&spans[1].hw<spans[2].hw&&spans[2].hw<spans[3].hw);
  assert.ok(spans[6].hw<spans[5].hw&&spans[5].hw<spans[4].hw&&spans[4].hw<spans[3].hw);
  assert.ok(spans[6].hi-spans[0].lo>167 && spans[3].hw>21);
  assert.equal(gambirSpans(F,hall),null);
  const audit=createGeoAuditSession({enabled:true});
  let roofTris=0,top=0,solar=0,orange=0;
  gambirCanopy(F,spans,(g,color)=>{
    const p=g.attributes.position;
    const n=(g.index||p).count/3;
    roofTris+=n;
    audit.record(g,{role:'roof',id:'gambir'+color});
    assert.ok(p.array.every(Number.isFinite));
    for(let i=0;i<p.count;i++) {
      const y=p.getY(i),[u,v]=F.UV(p.getX(i),p.getZ(i));
      top=Math.max(top,y);
      assert.ok(y>8.5 && Math.abs(v)<23.6 && u> -77 && u<95);
      if(color===0x263249){assert.ok(v>3&&v<12&&y>16);solar++;}
      if(color===0xed6b23){assert.ok(v>11&&v<21&&y>16);orange++;}
    }
    g.dispose();
  });
  assert.ok(top>24&&top<25.4&&roofTris<4000&&solar>0&&orange>0);
  const ctx={Qd:q,REC:{b:buildings},pts2:pts,BID:new Map([[GAMBIR_COACH,88]]),
    patch:m=>m,archSolidPBR:m=>m,archGlassPBR:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  for(const lite of [false,true]) {
    const counts={};
    ctx.state={GAMBIR:{rings:[hall],id:77},EXTRA_TREES:[]};
    ctx.ROADS=rds.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),lite)),
      y0:.302+(parseInt(r.id.slice(1))%17)/17*.014}));
    const intel=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
    let tris=0,min=1e3;
    const palette=Object.fromEntries('white cream ink navy glass green lime alu amber orange pave stone lawn tile light'.split(' ').map(s=>[s,s]));
    const hits=[];
    ctx.LMK={put(m,g,id) {
      const p=g.attributes.position, n=(g.index||p).count/3;
      counts[id]=(counts[id]||0)+n; tris+=n;
      if(!lite)audit.record(g,{role:'street',id:m});
      assert.ok(p.array.every(Number.isFinite),m);
      for(let i=0;i<p.count;i++){
        const y=p.getY(i);
        assert.ok(y>=-.16 && y<16.8);
        if (y>=3.15 || (id===-1&&m==='white'))continue;
        const x=p.getX(i),z=p.getZ(i),d=intel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:25});
        if (d<-.005&&hits.length<10) hits.push([m,id,+x.toFixed(2),+z.toFixed(2),+y.toFixed(2),+d.toFixed(3)]);
        min=Math.min(min,d);
      }
      g.dispose();
    }};
    const out=gambirPublicRealm(ctx,palette);
    t.diagnostic(JSON.stringify({roofTris,tris,counts,cuts:out.crossings.length,beds:out.beds.length,palms:out.palms.length,min,hits}));
    assert.equal(hits.length,0,'ground collision '+JSON.stringify(hits));
    assert.ok(counts[77]>1000&&counts[88]>500&&counts[-1]>300&&tris<25000);
    assert.equal(out.crossings.length,4);
    assert.ok(out.beds.length>=15&&out.palms.length>=8);
    for(const b of out.beds)assert.ok(!intel.findGroundRoadAtFootprint(b.x,b.z,...b.u,b.w/2,b.d/2,.30,true));
    for(const rd of ctx.ROADS){
      const links=gambirTransfers(rd), cuts=gambirStationKerbs(rd);
      if(!links.length){assert.ok(!cuts?.length); continue;}
      assert.equal(cuts.length,links.length);
      const samples=[];
      for(let d=0;d<rd.pl.L;d+=4.2) samples.push([...rd.pl.at(d),d]);
      for(const side of [-1,1]){
        const clipped=openCidengKerb(samples,cuts,side);
        for (const [lo,hi] of cuts) for (let j=1;j<clipped.length;j++) if (clipped[j-1]&&clipped[j])
          assert.ok(clipped[j-1][4]>=hi-1e-4 || clipped[j][4]<=lo+1e-4,'kerb across pedestrian landing');
      }
    }
  }
  // Topology across all pieces. Registration/clearance of structural joints,
  // markings and solid terrain is checked separately in the plan above.
  assert.deepEqual(auditGeometryTopology(audit.parts),[]);
});


// The close zoom must expose structure. Exercise the two actual mesh outputs,
// including the reversed winding found in some extracts, not only the outline.
test('Gambir: rooftop mark and PV follow interactive cutaway, posts remain visible',()=>{
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world.json.gz',import.meta.url))));
  const outline=id=>{
    const p=rows.find(r=>r.id===id).r[0], q=rows[0].q;
    return Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]).reverse();
  };
  const f=gambirFrame(outline('w201183532')), roof=new Set(), frame=new Set();
  gambirCanopy(f,gambirSpans(f,outline(GAMBIR_ROOF)),(g,c)=>{roof.add(c);g.dispose();},(g,c)=>{frame.add(c);g.dispose();});
  for(const c of [0x263249,0xed6b23,0xb56045])assert.ok(roof.has(c)&&!frame.has(c));
  for(const c of [0x728242,0x839446])assert.ok(frame.has(c)&&!roof.has(c));
  const source=readFileSync(new URL('../src/world/streetscape/transit-decor.js',import.meta.url),'utf8');
  assert.match(source,/gambirCanopy\(gFrame,spans,stationPart\(RG\),stationPart\(G\)\)/);
  assert.match(source,/ST\.roof = new THREE\.Mesh\(_gGmbR, rm\)/);
});

test('Gambir: entire raised fascia group is centred, mounted and visible past both columns',()=>{
  const textScale=measure3DText('Gambir',1,.095);
  const {logo,word,width,safe}=gambirFasciaSignPlan(textScale);
  const {inner,radius,fasciaFace,fasciaBase,fasciaHeight}=GAMBIR_PORTICO;
  const u0=logo.u-logo.w*.5, u1=word.u+word.h*textScale*.5;
  assert.ok(Math.abs(u0+u1)<1e-6 && width<=2*safe+1e-5);
  assert.ok(logo.u+logo.w/2+.55<=word.u-word.h*textScale*.5);
  for(const [bottom,top] of [[logo.y-logo.w*29/136,logo.y+logo.w*29/136],[word.y,word.y+word.h]])
    assert.ok(bottom>fasciaBase+.24&&top<fasciaBase+fasciaHeight-.24);
  assert.ok(logo.v<fasciaFace && logo.v+logo.depth>fasciaFace+.12);
  assert.ok(word.v-word.embed<fasciaFace && word.v+word.depth>fasciaFace+.12);
  const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
  const g=new THREE.CylinderGeometry(radius,.82,10.75,36).translate(0,-.15+10.75/2,.63);
  const columns=[-inner,inner].map(u=>{const m=new THREE.Mesh(g,mat);m.position.x=u; m.updateMatrixWorld();return m;});
  const hit=(x,y,z,az)=>{
    const dir=new THREE.Vector3(Math.sin(az),.23,Math.cos(az)).normalize();
    return new THREE.Raycaster(new THREE.Vector3(x,y,z).addScaledVector(dir,30),dir.clone().negate(),0,30-1e-4)
      .intersectObjects(columns).length>0;
  };
  assert.ok(hit(-5.98,9.05,1.10,0),'reproduce old KAI blocking');
  for(const az of [-Math.PI/3,-Math.PI/6,0,Math.PI/6,Math.PI/3])
    for(let x=u0;x<=u1+.045;x+=.15)
      assert.equal(hit(x,logo.y,fasciaFace+.14,az),false,'blocked glyph at '+x+' / '+az);
  g.dispose(); mat.dispose();
});

test('Gambir: roof relief follows the opaque/transparent tile slope with inset margins',()=>{
  for(const suff of ['', '-canonical']){
    const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+suff+'.json.gz',import.meta.url))));
    const q=rows[0].q, ring=id=>{const a=rows.find(r=>r.id===id).r[0];return Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);};
    const f=gambirFrame(ring('w201183532')), c=gambirSpans(f,ring(GAMBIR_ROOF))[3];
    const fit=gambirRoofMark(c), [nx,ny,nz]=fit.normal;
    assert.equal(fit.u,c.mid);
    assert.ok(Math.abs((fit.z-fit.inner)-(fit.outer-fit.z))<1e-7);
    const lift=(y,z)=>(y-(19.86-(fit.z-fit.inner)*Math.tan(fit.angle)))*ny+(z-(fit.z+c.v))*nz;
    assert.ok(Math.abs(lift(fit.y,fit.v)+fit.embed)<1e-7);
    const tiles=['K','A','A','I','I'];
    let count=0;
    kaiRelief(fit.w,fit.thickness,(g)=>{
      assert.ok(nx===0&&tiles[count++]);
      g.rotateX(-Math.PI/2+fit.angle).translate(fit.u,fit.y,fit.v);
      const p=g.getAttribute('position');
      for(let i=0;i<p.count;i++){
        const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
        assert.ok(x>c.lo+3 && x<c.hi-3);
        assert.ok(z>=c.v+fit.inner+.85 && z<=c.v+fit.outer-.85);
        const plane=lift(y,z);
        assert.ok(plane>=-fit.embed-1e-5&&plane<=fit.thickness-fit.embed+1e-5);
      }
      g.dispose();
    });
    assert.equal(count,5);
  }
});
