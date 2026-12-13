import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { filletGroundRoad } from '../src/world/roads.js';
import { pointInRing } from '../src/world/arch/tectonic-kernel.js';
import { PARC_TOWERS, buildParcTower, buildMotoplexScbd } from '../src/world/landmarks/scbd-parc18-frontage.js';

const read = f=>JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world'+f+'.json.gz',import.meta.url))));
const palette=Object.fromEntries('blue back ivory black silver roof mint letter signBlue signRed'.split(' ').map(k=>[k,k]));
for (const file of ['', '-canonical']) test('Lot 18 / Motoplex use real footprints, finite geometry and clear access '+file,async()=>{
  const data=read(file), q=data[0].q;
  const pts=p=>p.reduce((p,x,i)=>{if(i%2===1)p.at(-1).push(x*q); else p.push([x*q]); return p},[]);
  const focus=points=>points.some(([x,z])=>x>-2050&&x<-1800&&z>4982&&z<5228);
  const ctx={REC:{b:[]},state:{},WORLD_ANCHORS:{},patch:m=>m};
  initMath(ctx); await initLandmarkToolkit(ctx);
  ctx.roadIntel=createRoadCorridorIndex(data.filter(r=>r.k==='r'&&!r.y&&focus(pts(r.p))).map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,pts(r.p),false))})));
  const bldgs=data.filter(r=>r.k==='b'&&focus(pts(r.r[0]))).map(r=>[r.id,ctx.orient([pts(r.r[0])])[0]]);
  ctx.parc18Blocked=(p,host)=>bldgs.some(([k,r],i)=>k!==host&&i+127!==host&&pointInRing(...p,r));
  let entrances=0, triangles=0;
  for (const fid of [...PARC_TOWERS,'w528667326']){
    const numericFid=127+bldgs.findIndex(b=>b[0]===fid);
    const ring=bldgs.find(b=>b[0]===fid)[1];
    let top=0, min=Infinity, clearance=Infinity, tint=new Set(), signs=0, bow=0;
    ctx.LMK={put(m,g,id){
      assert.equal(id,numericFid);
      assert.ok(m&&g);
      tint.add(m);
      if(m==='letter' && g.parameters?.options?.depth>0) signs++;
      const v=g.attributes.position;
      assert.ok(v.array.every(Number.isFinite),fid);
      triangles+=(g.index?.count??v.count)/3;
      for(let i=0;i<v.count;i++){
        const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
        if(ctx.parc18Blocked([x,z],fid))bow++;
        if(y<5)clearance=Math.min(clearance,ctx.roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:10}));
        top=Math.max(top,y); min=Math.min(min,y);
      }
      g.dispose();
    }};
    if(fid==='w528667326'){
      buildMotoplexScbd(ctx,{fid:numericFid,ring},palette);
      assert.ok(signs>18&&tint.has('signBlue')&&tint.has('signRed'),fid+' dimensional branded fascia');
      const display=ctx.WORLD_ANCHORS.parkedVehicles||[];
      assert.equal(display.length,4);
      for(const p of display) assert.ok(p.kind==='moto'&&p.y===.11&&!ctx.parc18Blocked([p.x,p.z],numericFid));
      assert.ok(Math.abs(top-10.45)<.06,fid+' roof '+top);
    } else {
      const r=buildParcTower(ctx,{fid:numericFid,ring},palette,fid);
      entrances+=Number(r.publicEntry);
      assert.ok(r.frontCount&&tint.has('blue')&&tint.has('back'),fid+' dual material faces');
      assert.ok(!r.publicEntry||signs>3,fid+' dimensional entrance ID');
      assert.ok(Math.abs(top-41.8)<.055,fid+' roof '+top);
    }
    assert.ok(Math.abs(min+.15)<.022,fid+' grounded '+min);
    assert.equal(bow,0,fid+' neighbouring footprint encroachment');
    assert.ok(clearance>.22,fid+' drive clearance '+clearance);
  }
  assert.ok(entrances>=4,entrances+'/5 clear front approaches');
  assert.ok(triangles<=15000,'triangle budget '+triangles);
});
