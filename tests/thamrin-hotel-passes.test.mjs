import { buildPullmanMain, buildPullmanTower, PULLMAN_PALMS } from '../src/world/landmarks/pullman-thamrin.js';
import {WAHID_HOTEL_HOSTS,buildAshleySabang,buildSwissBelinn,buildVerseLuxe,buildHolidayExpress,buildAone} from '../src/world/landmarks/wahid-hasyim-hotels-26.js';
import {SABANG_CURATION,isAloftArrivalFill,isVerseArrivalFill} from '../src/world/landmarks/sabang-plan.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import test from 'node:test';
import {initMath} from '../src/core/math.js';
import {createGeoAuditSession,runGeoAudit} from '../src/world/arch/geo-audit.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {buildTopas,buildMorrissey,buildJambuluwuk,buildKosenda,MORRISSEY_LEVEL6,TOPAS_ACCESS,PULLMAN_COURT,buildMercureSabang,MERCURE_ELEV,MERCURE_BASIN,buildTamarin,TAMARIN_TERRACE,buildHorison,buildAloft,ALOFT_DRIVE,buildAshleyWahid,buildAkmani,buildOria} from '../src/world/landmarks/thamrin-hotel-passes.js';

test("Aloft driveway removes only the synthetic canopy fill",()=>{
  const raw=JSON.parse(gunzipSync(readFileSync('public/compiled/world.json.gz')));
  const roof=raw.find(r=>r.id==='ov_e4e3e78546');
  assert.ok(isAloftArrivalFill(roof));
  assert.ok(!isAloftArrivalFill({...roof,n:'Surveyed other building'}));
  assert.ok(!isAloftArrivalFill({...roof,id:'w483587466'}));
  assert.ok(!isAloftArrivalFill({...roof,cf:'high'}));
});
test('Verse entry removes only the unverified fill on its confirmed arrival',()=>{
  const raw=JSON.parse(gunzipSync(readFileSync('public/compiled/world.json.gz')));
  const fake=raw.find(r=>r.id==='ov_9a9b59ed86'), other=raw.find(r=>r.id==='ov_bc6d322bf7');
  assert.ok(isVerseArrivalFill(fake));
  assert.ok(other&&!isVerseArrivalFill(other));
  assert.ok(!isVerseArrivalFill({...fake,n:'Mapped replacement'}));
  assert.ok(!isVerseArrivalFill({...fake,heightSource:'exact_osm_height'}));
});
const materials=Object.fromEntries('stone blue dark roof paving metal canopy leaf letters deck water glass earth light tile red silver'.split(' ').map(s=>[s,s]));
materials.facets=['brise_light','brise_dark'];
materials.burst=['green','blue','yellow','red'];
materials.panels=['panel0','panel1','panel2','panel3'];

for(const atlas of ['expanded','canonical']){
  const raw=JSON.parse(gunzipSync(readFileSync('public/data/jakpus-'+atlas+'.json.gz')));
  const q=raw[0].q,pts2=p=>Array.from({length:p.length/2},(_,i)=>[p[2*i]*q,p[2*i+1]*q]);
  const ctx={state:{EXTRA_TREES:[]}, WORLD_ANCHORS:{},REC:{b:[]},pts2,patch:x=>x,FT:[{}]};
  initMath(ctx);await initLandmarkToolkit(ctx);
  function site(id){
    const record=raw.find(r=>r.id===id); assert.ok(record,id);
    const ring=ctx.orient([pts2(record.r[0])])[0];
    const [cx,cz]=ring.reduce(([x,z],p)=>[x+p[0]/ring.length,z+p[1]/ring.length],[0,0]);
    const scaleR=(p,k)=>p.map(([x,z])=>[cx+(x-cx)*k,cz+(z-cz)*k]);
    return {r:record,fid:0,ring,cx,cz,scaleR};
  }
  function run(id,fn,inspect){
    const geom=[];
    ctx.LMK={put(mat,g,fid){
      assert.equal(fid,0);
      assert.ok(mat);
      g.computeBoundingBox();const lo=g.boundingBox.min,hi=g.boundingBox.max;
      assert.ok([...lo,...hi].every(Number.isFinite),String(mat));
      assert.ok(g.getAttribute('position').count>0);
      inspect?.(mat,g);
      geom.push({mat,lo:lo.toArray(),hi:hi.toArray(),vertices:g.getAttribute('position').count});g.dispose();
    }};
    globalThis.__EXTRA_SHRUBS=[];ctx.FT[0]={};
    try{
      fn(ctx,site(id),materials);
      assert.ok(geom.length>=24,id);
      assert.ok(globalThis.__EXTRA_SHRUBS.length>0,id);
      for(const [x,y,z] of globalThis.__EXTRA_SHRUBS){
        assert.ok(geom.some(({lo,hi})=>x>=lo[0]-.05&&x<=hi[0]+.05&&Math.abs(y-hi[1])<.003&&z>=lo[2]-.05&&z<=hi[2]+.05), 'planter without support '+[x,y,z]);
      }
      return geom;
    }finally{delete globalThis.__EXTRA_SHRUBS;}
  }
  test(atlas+': Topas preserves the Thamrin service loop and only one hotel/office host',()=>{
    const lane=raw.filter(r=>['w458631478','w774954235'].includes(r.id));
    assert.equal(lane.length,2);
    const idx=createRoadCorridorIndex(lane.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))})));
    const audit=createGeoAuditSession(), f=ctx.LK.frame(-538.45,517.25,Math.atan2(89,-5));
    const signedEnds=new Set(), shoulderMax=[0,0];
    let throat=Infinity, tri=0, glassJoint=false;
    const g=run('w120691385',buildTopas,(mat,geo)=>{
      const p=geo.attributes.position;
      tri+=(geo.index?.count??p.count)/3;
      audit.record(geo,{fid:0,matKey:mat});
      for(let i=0;i<p.count;i++) {
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        const u=(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1];
        const v=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
        if(y<4.25)throat=Math.min(throat,idx.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:60}));
        if(mat==='letters'&&y>54&&Math.abs(u)>26)signedEnds.add(Math.sign(u));
        if(mat==='blue'&&y>50&&Math.abs(u)<3&&v< -8&&v> -9)glassJoint=true;
        if(Math.abs(u)>32)shoulderMax[+(u>0)]=Math.max(shoulderMax[+(u>0)],y);
      }
    });
    const report=runGeoAudit(audit);
    assert.deepEqual(report.byCode,{},report.defects[0]?.message);
    assert.ok(throat>.2,'entry obstructs the live lane: '+throat);
    assert.ok(shoulderMax.every(h=>h>18&&h<23),'low shoulders at both ends, not one long tower');
    assert.ok(glassJoint,'centre vision glass recessed between the elevated wings');
    assert.equal(signedEnds.size,2,'channel signs on both end faces');
    assert.ok(Math.abs(Math.max(...g.map(r=>r.hi[1]))-ctx.FT[0].top)<.02);
    assert.ok(tri<10500,'Topas triangle budget '+tri);
    const mid=TOPAS_ACCESS[2];
    assert.ok(idx.minGroundEdgeClearance(...mid,{driveOnly:true,maxDist:10})<0);
    assert.ok(g.some(x=>x.mat==='letters'&&x.hi[1]>55));
    assert.ok(g.some(x=>x.mat==='canopy'&&x.lo[1]>4.39&&x.hi[1]<5));
    assert.ok(g.every(x=>x.hi[1]<59));
    assert.equal(g.filter(o=>o.mat==='stone'&&o.lo[1]<0).length,1);
  });
  test(atlas+': Morrissey pool enclosed on level six with higher hotel/offices distinct',()=>{
    const g=run('w155112976',buildMorrissey), pool=g.find(x=>x.mat==='water');
    assert.ok(pool);
    assert.ok(pool.lo[1]>MORRISSEY_LEVEL6&&pool.hi[1]<MORRISSEY_LEVEL6+.50);
    assert.equal(g.filter(x=>x.mat==='water').length,1);
    assert.ok(g.some(x=>x.mat==='roof'&&x.lo[1]>27.9));
    assert.ok(g.filter(x=>x.mat==='glass').length>=36);
  });
  test(atlas+': Jambuluwuk has individual projecting balcony railings, glazed canopy and open roof court',()=>{
    const g=run('w483407253',buildJambuluwuk);
    assert.ok(g.filter(x=>x.mat==='glass'&&x.lo[1]>6&&x.hi[1]<28.6).length>=36);
    assert.ok(g.filter(x=>x.mat==='dark'&&x.lo[1]>6&&x.hi[1]<28.6).length>=150);
    assert.ok(g.some(x=>x.mat==='glass'&&x.lo[1]>3.8&&x.hi[1]<4));
    assert.ok(g.some(x=>x.mat==='roof'&&x.hi[1]>33));
    assert.equal(g.filter(x=>x.mat==='water').length,0,'do not invent a pool on the rooftop terrace');
  });
  test(atlas+': Kosenda has actual faceted front, three entrance risers and roof seating',()=>{
    const g=run('w313773638',buildKosenda);
    for(const mat of materials.facets) assert.equal(g.filter(x=>x.mat===mat).length,1);
    assert.equal(g.filter(x=>x.mat==='paving'&&x.lo[1]<.05).length,3);
    assert.ok(g.filter(x=>x.mat==='deck'&&x.lo[1]>24.9).length>=5);
  });
  test(atlas+': Pullman has distinct L2 pool and open L15 rooftop, supported by the real tower envelope',()=>{
    const lanes=raw.filter(r=>['w452675874','w203858767','w121870887','w974945516'].includes(r.id));
    assert.equal(lanes.length,4);
    const idx=createRoadCorridorIndex(lanes.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts2(r.p),false))})));
    for(const [x,z] of PULLMAN_PALMS){
      assert.ok(idx.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:10})>1.0,'palm inside service drive');
    }
    const audit=createGeoAuditSession();
    let margin=Infinity, tri=0;
    function inspect(mat,geo){
      const p=geo.attributes.position;
      audit.record(geo,{fid:0,matKey:mat});
      tri+=(geo.index?.count??p.count)/3;
      if(geo.boundingBox.max.y<.25)return; // surface paving is intentionally flush
      for(let i=0;i<p.count;i++){
        if(p.getY(i)>4)continue;
        margin=Math.min(margin,idx.minGroundEdgeClearance(p.getX(i),p.getZ(i),{driveOnly:true,maxDist:10}));
      }
    }
    const g=run('w120691230',buildPullmanMain,inspect);
    assert.ok(g.every(x=>x.hi[1]<49));
    assert.ok(g.filter(x=>x.mat==='letters').every(x=>x.lo[1]>45.5&&x.hi[2]<1080));
    assert.ok(g.filter(x=>x.mat==='letters').length>=7);
    assert.ok(g.some(x=>x.mat==='glass'&&x.lo[1]<1&&x.hi[1]>10&&Math.abs(x.hi[2]-1115)<.35));
    assert.equal(g.filter(x=>x.mat==='deck').length,0,'no UNA on the old hotel roof');
    const tower=run('w120691255',buildPullmanTower,inspect);
    assert.ok(Math.abs(Math.max(...tower.map(x=>x.hi[1]))-68.90)<.01);
    assert.ok(tower.filter(x=>x.mat==='letters').length>=7);
    assert.ok(!tower.some(x=>x.mat==='water'));
    assert.ok(tower.filter(x=>x.mat==='deck').every(x=>x.lo[2]>1003&&x.hi[2]<1012&&x.lo[1]>58));
    const excluded=(x,z)=>ctx.CUSTOM_NO_TREE_RECTS.some(([x0,x1,z0,z1])=>x>x0&&x<x1&&z>z0&&z<z1);
    assert.ok(excluded(-447,1074),'block procedural palms through the glass porte cochere');
    for(const [x,z] of PULLMAN_PALMS){
      const row=ctx.state.EXTRA_TREES.find(t=>t[0]===x&&t[1]===z);
      assert.ok(row&&row[4]<1&&!excluded(x,z),'native palm rejected by Stage 1 '+[x,z]);
      assert.ok(g.some(el=>el.mat==='paving'&&Math.abs(el.hi[1]-row[6])<.01&&el.lo[0]<x&&el.hi[0]>x&&el.lo[2]<z&&el.hi[2]>z),'palm outside planter');
    }
    const report=runGeoAudit(audit);
    assert.deepEqual(report.byCode,{},report.defects[0]?.message);
    assert.ok(tri<22500,'Pullman complex triangle budget '+tri);
    assert.ok(margin>.05,'service lane obstruction '+margin);
    const [water]=g.filter(x=>x.mat==='water');
    assert.equal(g.filter(x=>x.mat==='water').length,1);
    assert.ok(water.lo[1]>PULLMAN_COURT.y&&water.hi[1]<PULLMAN_COURT.y+.5);
    assert.ok(water.hi[2]<1006&&water.lo[2]>985);
    const [wx,wz]=[(water.hi[0]+water.lo[0])/2,(water.hi[2]+water.lo[2])/2];
    assert.ok(!g.some(b=>b.mat==='stone'&&b.hi[1]>water.hi[1]&&wx>b.lo[0]&&wx<b.hi[0]&&wz>b.lo[2]&&wz<b.hi[2]),'pool coping must never occlude basin');
    assert.ok(tower.some(x=>x.mat==='light'&&x.lo[1]>47));
    assert.ok(tower.filter(x=>x.mat==='deck'&&x.lo[1]>45).length>5);
  });
  test(atlas+': Mercure Sabang courtyard water stays wholly inside mapped opening',()=>{
    const g=run('r8386148',buildMercureSabang);
    const r=raw.find(r=>r.id==='r8386148');
    for(const p of MERCURE_BASIN)assert.ok(ctx.inRing(...p,pts2(r.r[1])),p.join());
    const water=g.filter(x=>x.mat==='water');
    assert.equal(water.length,1);
    assert.ok(water[0].lo[1]>.20&&water[0].hi[1]<.50);
    assert.ok(g.every(x=>x.hi[1]<MERCURE_ELEV+2));
  });
  test(atlas+': Tamarin pools share a supported side deck below the roof; no fake balcony mesh',()=>{
    const g=run('w495324488',buildTamarin);
    const water=g.filter(x=>x.mat==='water');
    assert.equal(water.length,2);
    for(const w of water) {
      assert.ok(w.lo[1]>TAMARIN_TERRACE.y&&w.hi[1]<TAMARIN_TERRACE.y+.50);
      assert.ok(w.hi[0]<-87.0&&w.hi[2]<472);
      const [wx,wz]=[(w.hi[0]+w.lo[0])/2,(w.hi[2]+w.lo[2])/2];
      const outline=pts2(raw.find(r=>r.id==='w495324488').r[0]);
      for(const x of [w.lo[0],wx,w.hi[0]])for(const z of [w.lo[2],wz,w.hi[2]])assert.ok(!ctx.inRing(x,z,outline),'no water through room block');
      assert.ok(!g.some(b=>b.mat==='stone'&&b.lo[1]>TAMARIN_TERRACE.y-.20&&b.hi[1]>w.hi[1]&&wx>b.lo[0]&&wx<b.hi[0]&&wz>b.lo[2]&&wz<b.hi[2]),'pool coping must never occlude basin');
    }
    assert.ok(g.filter(x=>x.mat==='red'&&x.lo[1]>7&&x.hi[1]<28).length>80);
  });
  test(atlas+': Arcadia restores four tones of cladding and differentiated entry',()=>{
    assert.equal(SABANG_CURATION.w48031280.t,'hotel');
    const g=run('w48031280',buildHorison);
    for(const mat of materials.panels) assert.ok(g.filter(x=>x.mat===mat).length>18);
    assert.ok(g.some(x=>x.mat==='letters'&&x.lo[1]>25));
    assert.ok(g.some(x=>x.mat==='letters'&&x.lo[1]>3.4&&x.hi[1]<4.3));
  });

  test(atlas+': Aloft is one actual host with a pitched curved crown, one podium pool and a mapped arrival',()=>{
    assert.equal(SABANG_CURATION.w483587466.t,'hotel');
    const g=run('w483587466',buildAloft);
    const path=raw.find(r=>r.id==='w895656966');
    for(const target of ALOFT_DRIVE.slice(0,2))
      assert.ok(pts2(path.p).some(([x,z])=>Math.hypot(x-target[0],z-target[1])<1.1));
    const [roof]=g.filter(x=>x.mat==='metal'&&x.hi[1]>59);
    assert.ok(roof&&roof.hi[1]-roof.lo[1]>4.0);
    const [pool]=g.filter(x=>x.mat==='water');
    assert.equal(g.filter(x=>x.mat==='water').length,1);
    assert.ok(pool.lo[1]>6.65&&pool.hi[1]<6.93);
    assert.ok(g.some(x=>x.mat==='paving'&&x.hi[2]>314.70));
  });
  test(atlas+': Ashley and Akmani do not share a generic roof, threshold or awning',()=>{
    const ash=run('w495324437',buildAshleyWahid),ak=run('w495324458',buildAkmani);
    assert.ok(ash.filter(x=>x.mat==='metal'&&x.lo[1]>31).length>=2);
    assert.equal(ash.filter(x=>x.mat==='water').length,0);
    assert.ok(ash.some(x=>x.mat==='light'&&x.lo[1]>4.9&&x.hi[1]<5.3));
    const [pool]=ak.filter(x=>x.mat==='water');
    assert.ok(pool&&pool.lo[1]>8.91&&pool.hi[1]<9.16);
    assert.ok(ak.filter(x=>x.mat==='metal'&&x.hi[1]>34).length>15);
    assert.ok(ak.some(x=>x.mat==='paving'&&x.lo[2]>392));
  });
  test(atlas+': Oria uses distinct 35 m and 11 m parts, not two fabricated rooftop pools',()=>{
    const g=run('w1416868055',(c,t,m)=>buildOria(c,t,site('w1416868056'),m));
    assert.equal(g.filter(x=>x.mat==='water').length,0);
    assert.ok(g.some(x=>x.mat==='roof'&&x.hi[1]>35));
    assert.ok(g.some(x=>x.mat==='roof'&&x.hi[1]>=11&&x.hi[1]<12));
    assert.ok(g.some(x=>x.mat==='silver'&&x.hi[1]>=34.9&&x.lo[1]<.05));
  });

  test(atlas+': Ashley Sabang faces the actual Agus Salim street and has vertical planting',()=>{
    const b=site(WAHID_HOTEL_HOSTS.ashley), g=run(WAHID_HOTEL_HOSTS.ashley,buildAshleySabang);
    assert.ok(g.some(x=>x.mat==='letters'&&x.lo[0]>b.cx&&x.lo[1]<5),'sign faces east and sits at lobby, not at roof');
    assert.ok(g.filter(x=>x.mat==='dark'&&x.hi[1]>12).length>=50,'actual window screens, no ribbon-only render');
    assert.ok(g.every(x=>x.mat!=='water'&&x.mat!=='deck'));
    assert.ok(g.some(x=>x.mat==='paving'&&x.hi[0]-x.lo[0]>14),'arrival reaches into the property, not a disconnected threshold');
  });
  test(atlas+': Swiss-Belinn occupies the larger historic Fave footprint with separate roof heights',()=>{
    const b=site(WAHID_HOTEL_HOSTS.swiss);
    assert.ok(b.cz>390&&b.cx< -770);
    const g=run(WAHID_HOTEL_HOSTS.swiss,buildSwissBelinn);
    assert.ok(g.some(x=>x.mat==='roof'&&x.lo[1]===Math.fround(18.6)));
    assert.ok(g.some(x=>x.mat==='roof'&&x.lo[1]>25));
    assert.ok(g.some(x=>x.mat==='tile'&&x.hi[1]<4.3),'Bang Bang restaurant base');
    assert.ok(g.some(x=>x.mat==='letters'&&x.lo[2]<b.cz&&x.hi[1]<5));
  });
  for(const [id,builder,roof,faces] of [
    [WAHID_HOTEL_HOSTS.verse,buildVerseLuxe,26.8,4*8],
    [WAHID_HOTEL_HOSTS.express,buildHolidayExpress,28,5*7],
  ]) test(atlas+': '+id+' gets projecting bevels at the north façade rather than balconies/lounges',()=>{
    const g=run(id,builder), b=site(id);
    assert.equal(g.filter(x=>['stone','metal','dark'].includes(x.mat)&&x.vertices===faces*12&&x.lo[2]<b.cz).length,4);
    assert.ok(g.filter(x=>x.mat==='glass'&&x.lo[2]<b.cz&&x.hi[1]>7).length>=35);
    assert.ok(g.some(x=>x.mat==='roof'&&x.hi[1]>roof&&x.hi[1]<roof+.15));
    assert.ok(g.some(x=>x.mat==='letters'&&x.hi[1]<5.2&&x.lo[2]<b.cz));
    assert.ok(g.every(x=>x.mat!=='water'&&x.mat!=='deck'));
  });
  test(atlas+': AONE annex uses its own trace but keeps the main hotel identity and no outdoor pool',()=>{
    const g=run(WAHID_HOTEL_HOSTS.aone,(c,b,m)=>{
      c.LMSKIP=new Set();
      c.getB=id=>id===WAHID_HOTEL_HOSTS.aoneWing?site(id):null;
      try{
        buildAone(c,b,m);
        assert.deepEqual([...c.LMSKIP],[WAHID_HOTEL_HOSTS.aoneWing]);
      }finally{
        delete c.getB;delete c.LMSKIP;
      }
    });
    assert.ok(g.some(x=>x.mat==='roof'&&x.hi[1]>17.5&&x.hi[1]<18));
    assert.ok(g.some(x=>x.mat==='roof'&&x.hi[1]>35));
    assert.ok(g.some(x=>x.mat==='letters'&&x.lo[1]>32));
    assert.ok(g.every(x=>x.mat!=='water'&&x.mat!=='deck'));
  });

}

