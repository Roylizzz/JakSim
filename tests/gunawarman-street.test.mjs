import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildOsmSignageMeshes} from '../src/world/streetscape/osm-signage-atlas.js';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {buildGunawarmanStreet} from '../src/world/landmarks/senopati-street.js';
import {prepareScbdLoop} from '../src/world/streetscape/scbd-loop.js';
import {createLateShrubIntake} from '../src/world/vegetation/late-shrub-intake.js';
import {gunawarmanFurniture} from '../src/world/streetscape/gunawarman-furniture.js';
import {distToRingBoundary,pointInRing} from '../src/world/arch/tectonic-kernel.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {prepareScbdGateways} from '../src/world/streetscape/scbd-gateways.js';
import {gunawarmanSection,gunawarmanCuts} from '../src/world/streetscape/gunawarman-verges.js';
import {openCidengKerb} from '../src/world/streetscape/cideng-network.js';

const names='stone concrete dark rib paving tactile bike cream teak soil gold glow'.split(' ');
const palette=Object.fromEntries(names.map(n=>[n,n]));
const junctions = [
  ['w28191657','w685390239',-2249,6065],['w28191657','w685390241',-2248.5,6047],
  ['w202367176','w745183844',-2245.5,6138.5],['w652298944','w28378113',-2147.5,5894],
];

for (const atlas of ['world','world-canonical']) test('Gunawarman real road geometry, approaches and public edges: '+atlas,async t=>{
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q, xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=points=>points.some(([x,z])=>x>-2490&&x<-1970&&z>5180&&z<6215);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{EXTRA_TREES:[]},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const occ=data.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>{
    const pts=xy(r.r[0]), xs=pts.map(a=>a[0]),zs=pts.map(a=>a[1]);
    return [pts,Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs),r.id];
  });
  const raw=data.filter(r=>r.k==='r' && near(xy(r.p)));
  const byId=new Map(raw.map(r=>[r.id,r]));
  for(const [owner,peer] of junctions) {
    const single={...byId.get(owner)};
    prepareScbdGateways([single,{...byId.get(peer),ly:1}],[],q);
    assert.equal(single._scbdPins,undefined,'bridge must not bind');
  }
  prepareScbdGateways(raw,[],q);
  assert.equal(raw.filter(r=>gunawarmanSection(r)==='main').length,5);
  const levels={secondary:.444,tertiary:.4,residential:.36,primary:.488,service:.302,footway:.262};
  for(const lite of [true,false]) {
    ctx.ROADS=raw.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),lite)),
      y0:(levels[r.c]||.4)+(Number(r.id.slice(1))%17)*.014/17}));
    const byWay=new Map(ctx.ROADS.map(rd=>[rd.r.id,rd]));
    for(const [owner,peer,x,z] of junctions) for(const id of [owner,peer]) {
      assert.ok(byWay.get(id).pl.p.some(([a,b])=>x===a&&z===b),id+' vertex lost');
    }
    const loop=prepareScbdLoop({},q,ctx.ROADS);
    assert.equal(loop.mute.get('w745183844'),32,'keep Wolter; suppress only the Ciawi duplicate');
    assert.equal(loop.mute.get('w28191657'),16);
    let main=0,lane=0,walk=0;
    for(const rd of ctx.ROADS) if(gunawarmanSection(rd.r)) {
      assert.equal(gunawarmanSection({...rd.r,tn:1}),undefined);
      for(const side of [1,-1]) {
        const cuts=gunawarmanCuts(rd,side)||[];
        walk+=(gunawarmanCuts(rd,side,true)?.length||0)-cuts.length;
        if(gunawarmanSection(rd.r)==='main')main+=cuts.length;else lane+=cuts.length;
        const pts=[];
        for(let s=0;s<rd.pl.L;s+=4.2)pts.push([...rd.pl.at(s),s]);
        const open=openCidengKerb(pts,cuts,side);
        for(const [a,b] of cuts) {
          assert.ok(a>=0 && b<=rd.pl.L);
          assert.ok(!open.some((v,i)=>v&&open[i+1]&&v[4]<b&&open[i+1][4]>a),'closed kerb on '+rd.r.id);
        }
      }
    }
    assert.deepEqual({main,lane,walk},{main:40,lane:48,walk:49});
    const service=byWay.get('w745183844');
    assert.equal(gunawarmanCuts(service,1),undefined,'do not mirror the service entry');
    assert.equal(gunawarmanCuts(service,-1).length,1);
    assert.equal(gunawarmanCuts({...service, r:{...service.r,ly:-1}},-1),undefined);
  }
  const idx=ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
  const clearance=(x,z)=>idx.minGroundEdgeClearance(x,z,{driveOnly:false,maxDist:10});
  const checks={
    inBld:(x,z,d)=>occ.some(([ring,x0,x1,z0,z1])=>x>=x0-d && x<=x1+d && z>=z0-d && z<=z1+d &&
      (pointInRing(x,z,ring) || distToRingBoundary(x,z,ring)<d)),
  };
  const {plates,lamps}=gunawarmanFurniture(ctx.ROADS,idx,checks);
  t.diagnostic(JSON.stringify({plates:plates.map(p=>p.label),lamps:lamps.length}));
  assert.deepEqual(gunawarmanFurniture([...ctx.ROADS].reverse(),idx,checks),{plates,lamps});
  assert.deepEqual(gunawarmanFurniture(ctx.ROADS,idx,{inCustomSterile:()=>true}),{plates:[],lamps:[]});
  assert.deepEqual(gunawarmanFurniture(ctx.ROADS,idx,{fastNearStop:()=>true}),{plates:[],lamps:[]});
  assert.ok(plates.length>=16 && plates.length<=24);
  assert.ok(plates.some(p=>p.label==='Jalan Gunawarman'));
  for (const n of ['I','II','III']) assert.ok(plates.some(p=>p.label==='Jalan Belitung '+n));
  assert.ok(lamps.length>90 && lamps.length<160);
  assert.equal(new Set(plates.map(p=>p.label)).size,plates.length);
  ctx.gunawarmanPosts=new Map();
  for(const {id,label,dir,s,side,x,z,ang} of [...plates,...lamps]){
    const rd=ctx.ROADS.find(d=>d.r.id===id);
    if(label)assert.equal(label,rd.r.n);
    const [cx,cz,tx,tz]=rd.pl.at(s);
    assert.ok((gunawarmanSection(rd.r)==='main' ? .68:.55) > Math.hypot(cx-x,cz-z)-rd.r.w/2);
    assert.ok(clearance(x,z)>.49);
    assert.ok(!checks.inBld(x,z,.25));
    if(dir)assert.ok((Math.cos(ang)*tx-Math.sin(ang)*tz)*dir>.999);
    for(const [a,b] of gunawarmanCuts(rd,side,true)||[]) {
      assert.ok(s+Math.max(.2,(dir||0)*1.3)<a-.35 || s-Math.max(.2,-(dir||0)*1.3)>b+.35);
    }
    if(!ctx.gunawarmanPosts.has(id)) ctx.gunawarmanPosts.set(id,[]);
    ctx.gunawarmanPosts.get(id).push([side,s]);
  }
  const lights=[],shrubs=[],geometry=[];
  const main=ctx.ROADS.filter(rd=>gunawarmanSection(rd.r)==='main');
  const lane=ctx.ROADS.filter(rd=>gunawarmanSection(rd.r)==='lane');
  assert.equal(lane.length,51);
  const parks=data.filter(r=>r.k==='a'&&r.t==='pk'&&['w28207639','w28207640'].includes(r.id)).map(r=>xy(r.r[0]));
  assert.equal(parks.length,2);
  const intake=createLateShrubIntake({cells:[],cfgs:['shrub','shrubPucuk'].map(key=>({key})),cellSize:40,
    allow:row=>clearance(row[0],row[2])>.4});
  const shade={};
  let min=Infinity,tris=0;
  ctx.streetStreamer={enqueueShrubs:(key,rows)=>{assert.ok(rows.length<=256);shrubs.push(...rows);assert.equal(intake.enqueue(key,rows),rows.length);}};
  ctx.LMK.put=(mat,g,fid)=>{
    assert.equal(fid,-1);
    assert.ok(mat);
    const a=g.attributes.position;
    tris+=(g.index?.count || a.count)/3;
    shade[mat]=(shade[mat]||0)+1;
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      if(y<5) {
        min=Math.min(min,clearance(x,z));
        assert.ok(clearance(x,z)>.035,'road collision '+mat+' at '+[x,z]+' y='+y);
      }
      for (const [ring,x0,x1,z0,z1,id] of occ) {
        if (x<x0||x>x1||z<z0||z>z1) continue;
        assert.ok(!pointInRing(x,z,ring),'intrusion into '+id+' '+[x,z]);
      }
    }
    geometry.push([mat,g]);
  };
  buildGunawarmanStreet(ctx,palette,(x,z)=>lights.push([x,z]),occ);
  const ramps=geometry.filter(([m,g])=>m==='concrete' && g.attributes.position.count===6 &&
    Math.abs(g.attributes.position.getZ(0)-5764.6)<2 && g.attributes.position.getX(0)<-2206);
  assert.ok(ramps.length>0,'No. 16 must have a sloping, not just clipped, entry');
  for(const [x,z] of lights) {
    assert.ok(Math.hypot(x+2244.5,z-6006.5)>6.6 && Math.hypot(x+2214,z-5608)>8);
  }
  // New kerbside equipment must not occupy a shop threshold or aisle.
  for(const rd of main) for(const side of [1,-1]){
    for(const [lo,hi] of gunawarmanCuts(rd,side,true)||[]) {
      const [x,z,dx,dz]=rd.pl.at((lo+hi)/2);
      for (const [px,pz] of [...lights,...shrubs.map(([u,,v])=>[u,v])]) {
        if (Math.abs((px-x)*dz-(pz-z)*dx-3.66*side)>.9) continue;
        assert.ok(Math.abs((px-x)*dx+(pz-z)*dz)>(hi-lo)/2+.4,'obstructed approach');
      }
    }
  }
  assert.ok(!shade.bike && !shade.cream,'no duplicate cycling shoulder');
  assert.ok(shade.tactile>300 && shade.soil>25 && shade.glow>=30);
  assert.ok(tris>0 && tris<28000);
  assert.ok(ctx.state.EXTRA_TREES.length>=18);
  for(const [x,z] of ctx.state.EXTRA_TREES) {
    assert.ok(clearance(x,z)>3.45 && parks.some(r=>pointInRing(x,z,r)),'tree must belong to mapped park');
  }
  assert.equal(intake.stats().curatedShrubs,shrubs.length);
  assert.ok(shrubs.length>80 && shrubs.length<200);
  for (const rd of lane) for (const side of [1,-1]){
    const all=gunawarmanCuts(rd,side,true)||[],veh=gunawarmanCuts(rd,side)||[];
    for (const [lo,hi] of all) if (!veh.some(([l,h])=>l===lo&&h===hi)){
      const [x,z,tx,tz]=rd.pl.at((lo+hi)/2);
      const px=x+tz*side*(rd.r.w*.5+.59),pz=z-tx*side*(rd.r.w*.5+.59);
      const sill=geometry.some(([mat,g])=>{
        if(mat!=='paving')return false;
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        return Math.abs(max.y-(rd.r.id==='w652015785' && lo<125 ? .48 : .46))<.002 && min.x<=px && max.x>=px && min.z<=pz && max.z>=pz;
      });
      // Ciawi I is private right up to the kerb; its landing has its own owner.
      assert.equal(sill,rd.r.id!=='w28378007','wrong sill ownership at '+[rd.r.id,px,pz]);
    }
  }
  const length=rs=>rs.reduce((sum,rd)=>sum+rd.pl.L,0);
  t.diagnostic(JSON.stringify({mainLength:length(main),laneLength:length(lane)}));
  t.diagnostic(JSON.stringify({tris,min,lights:lights.length,shade,shrubs:shrubs.length,trees:ctx.state.EXTRA_TREES.length}));
  for(const [,g] of geometry)g.dispose();
});

test('a full DKI atlas retains its 256 names plus the curated streets without growing texture memory',()=>{
  const labels=[], MODS=[];
  const image={getContext:()=>({fillRect(){},strokeRect(){},fillText(s){labels.push(s);}})};
  const save=globalThis.document;
  try {
    globalThis.document={createElement:()=>image};
    const nameplates=Array.from({length:256},(_,i)=>({x:i,z:0,y:.205,ang:0,label:'Jalan '+i}));
    nameplates.push({x:281,z:0,y:.205,ang:0,label:'Jalan Gunawarman',authored:true,postMinZ:3.3});
    const stats=buildOsmSignageMeshes({nameplates,scene:{add(){}},MODS});
    assert.equal(stats.nameplates,257);
    assert.equal(labels[255],'JL. 255');
    assert.equal(labels[256],'JL. GUNAWARMAN');
    assert.ok(image.width<=2048 && image.height<=2048);
    assert.ok(MODS.some(mesh=>mesh.userData.minZ===3.3 && mesh.geometry.index.count===12));
    for(const m of MODS)m.geometry.dispose();
    MODS[0].material.map.dispose();
    MODS[0].material.dispose();
  } finally {
    if (save===undefined) delete globalThis.document; else globalThis.document=save;
  }
});
