import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {initMath} from '../src/core/math.js';
import {initLandmarkToolkit} from '../src/world/landmarks/toolkit.js';
import {buildSouthStreet} from '../src/world/landmarks/senopati-street.js';
import {prepareScbdLoop} from '../src/world/streetscape/scbd-loop.js';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {filletGroundRoad} from '../src/world/roads.js';
import {prepareScbdGateways} from '../src/world/streetscape/scbd-gateways.js';
import {gunawarmanSection,gunawarmanCuts} from '../src/world/streetscape/gunawarman-verges.js';
import {senopatiSection,senopatiCuts} from '../src/world/streetscape/senopati-verges.js';
import {pointInRing,distToRingBoundary} from '../src/world/arch/tectonic-kernel.js';
import {gunawarmanFurniture} from '../src/world/streetscape/gunawarman-furniture.js';
import {balitungLane,parkWalk} from '../src/world/streetscape/balitung-verges.js';

const palette=Object.fromEntries('stone concrete dark rib paving tactile bike cream teak soil gold glow'
  .split(' ').map(n=>[n,n]));
// Point-in-triangle against actual uploaded faces, not a bounding box that
// bridges diagonally over a missing strip. Ignore vertical/skirt triangles.
function sample(faces,x,z) {
  const out=[];
  for (const [mat,ax,az,bx,bz,cx,cz,ay,by,cy] of faces) {
    const det=bx*cz-cx*bz, dx=x-ax,dz=z-az;
    const b=(dx*cz-dz*cx)/det, c=(dz*bx-dx*bz)/det;
    if (b>=-.000001 && c>=-.000001 && b+c<=1.000001) out.push([mat,ay+b*by+c*cy]);
  }
  return out;
}

for (const atlas of ['world','world-canonical']) test('Balitung public landings meet the right parcel side: '+atlas,t=>run(t,atlas));
async function run(t,atlas) {
  const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/'+atlas+'.json.gz',import.meta.url))));
  const q=data[0].q, xy=a=>Array.from({length:a.length/2},(_,i)=>[a[2*i]*q,a[2*i+1]*q]);
  const near=points=>points.some(([x,z])=>x>-2380&&x<-1930&&z>5100&&z<5500);
  const ctx={REC:{b:[]},WORLD_ANCHORS:{},state:{EXTRA_TREES:[]},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const occ=data.filter(r=>r.k==='b'&&near(xy(r.r[0]))).map(r=>{
    const pts=xy(r.r[0]), xs=pts.map(a=>a[0]),zs=pts.map(a=>a[1]);
    return [pts,Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs),r.id];
  });
  const raw=data.filter(r=>r.k==='r' && near(xy(r.p)));
  prepareScbdGateways(raw,[],q);
  const levels={secondary:.444,tertiary:.4,residential:.36,primary:.488,service:.302,footway:.262};
  for(const lite of [true,false]) {
    ctx.ROADS=raw.map(r=>({r,pl:new ctx.PL(filletGroundRoad(r,xy(r.p),lite)),
      y0:(levels[r.c]||.4)+(Number(r.id.slice(1))%17)*.014/17}));
    ctx.roadIntel=createRoadCorridorIndex(ctx.ROADS);
    ctx.scbdLoop=prepareScbdLoop({},q,ctx.ROADS);
    const checks={inBld:(x,z,d)=>occ.some(([ring,x0,x1,z0,z1])=>x>=x0-d && x<=x1+d && z>=z0-d && z<=z1+d &&
      (pointInRing(x,z,ring) || distToRingBoundary(x,z,ring)<d))};
    const {plates,lamps}=gunawarmanFurniture(ctx.ROADS,ctx.roadIntel,checks,lite?[]:ctx.ROADS);
    const bendPlates=plates.filter(p=>p.id==='w650428282'||p.id==='w28191706');
    assert.deepEqual(bendPlates.map(p=>p.label).sort(),lite ? [] : ['Jalan Senopati','Jalan Tulodong Atas']);
    ctx.gunawarmanPosts=new Map();
    if (!lite) for(const {id,s,side} of [...plates,...lamps]) {
      if (!ctx.gunawarmanPosts.has(id)) ctx.gunawarmanPosts.set(id,[]);
      ctx.gunawarmanPosts.get(id).push([side,s]);
    }
    // Production uses the raw city occupancy lookup and untagged rings.
    ctx.inBld=checks.inBld;
    const faces=[];
    ctx.LMK.put=(mat,g)=>{
      if(!['paving','concrete','tactile'].includes(mat)) return;
      const p=g.attributes.position, ix=g.index;
      for(let j=0;j<(ix?.count??p.count);j+=3) {
        const [a,b,c]=[j,j+1,j+2].map(i=>ix?ix.getX(i):i);
        const ax=p.getX(a),az=p.getZ(a),ay=p.getY(a);
        const bx=p.getX(b)-ax,bz=p.getZ(b)-az,cx=p.getX(c)-ax,cz=p.getZ(c)-az;
        if (bx*cz-cx*bz<-.0001) faces.push([mat,ax,az,bx,bz,cx,cz,ay,p.getY(b)-ay,p.getY(c)-ay]);
      }
    };
    buildSouthStreet(ctx,palette,()=>{},occ.map(e=>e.slice(0,5)));
    for (const p of bendPlates)
      assert.ok(sample(faces,p.x,p.z).some(([m])=>m!=='tactile'),'post is on a continuous public verge');
    let drives=0,walks=0;
    const missing=[];
    for (const rd of ctx.ROADS) {
      const {r,pl}=rd;
      if (!balitungLane(r) && !['w650428282','w652042270','w650564071','w28197757','w651967814','w27989892'].includes(r.id)) continue;
      assert.ok(!(gunawarmanSection(r)&&senopatiSection(r)),r.id+' has two verge owners');
      const cuts=senopatiSection(r)?senopatiCuts:gunawarmanCuts;
      for(const side of [-1,1]) for(const [a,b] of cuts(rd,side,true)||[]) {
        const s=(a+b)/2;
        if (r.id==='w652042270' && Math.abs(s-117.55)>.2)continue;
        const drive=!!cuts(rd,side)?.some(([u,v])=>u===a&&v===b);
        if(drive)drives++;else walks++;
        const oldRow=r.id==='w652015785' && s<125;
        const moto=r.id==='w1047091107' && side===1;
        const depth=r.id==='w27989892' ? 1.61 : !balitungLane(r) ? 2.1 : oldRow ? 1.12 : drive ? (moto ? .90 : .77) : parkWalk(r.id,side,s)||.90;
        const top=drive && ['w28197757','w651967814','w27989892'].includes(r.id) ? .46 : !balitungLane(r) ? .56 : oldRow ? .48 : drive ? .38 : .46;
        for(const t of [s,a+.18,b-.18]) for(const d of [drive ? .06 : .32,depth-.04]) {
          const [x,z,tx,tz]=pl.at(t), u=side*(r.w*.5+d);
          const hits=sample(faces,x+tz*u,z-tx*u);
          const h0=rd.y0+.008, y=drive ? h0+(top-h0)*(d-.04)/(depth-.04) : top;
          // A north door shares the edge of the mapped unmarked crossing's lowered slab.
          if(r.id==='w650428282' && Math.abs(t-ctx.scbdLoop.accessCuts.get(r.id))<2) {
            assert.ok(hits.some(([m,h])=>m==='concrete'&&Math.abs(h-rd.y0)<.02));
            continue;
          }
          if(!hits.some(([mat,h])=>mat===(drive?'concrete':'paving')&&Math.abs(h-y)<.016))
            missing.push([r.id,side,s.toFixed(2),t.toFixed(2),d,hits]);
        }
      }
    }
    assert.deepEqual([drives,walks],[40,55]);
    for(const [x,z] of [[-2131.1,5340.1],[-2094.5,5347.84]]) {
      const support=sample(faces,x,z);
      assert.ok(support.some(([m,h])=>m==='paving' && Math.abs(h-.46)<.001),'park landing');
      assert.ok(support.some(([m,h])=>m==='tactile' && Math.abs(h-.474)<.001),'tactile return');
    }
    // Follow the actual bend between the two gates, the far end of both
    // T junctions and the Senopati bend. No slit or overlapping top face.
    for(const [id,side,d,from,to] of [
      ['w756604723',-1,1.12,53.74,64],['w28207717',1,1.12,3.23,41],
      ['w756604723',1,.56,47.12,54],['w28207656',-1,.56,56.14,62],
      ['w650428282',-1,1.12,161.08,161.84],
      ['w650564071',1,1.46,.36,10.16],['w650428282',1,1.46,.54,86],
      ['w651967814',1,1.46,12.37,77],['w457855456',-1,1.46,10.37,48],
      ['w760603601',-1,.68,.47,8.35],['w652015785',1,.68,.47,13.14],
    ]) {
      const {r,pl}=ctx.ROADS.find(rd=>rd.r.id===id);
      for(let s=from;s<to;s+=.243) {
        const [x,z,tx,tz]=pl.at(s),u=side*(r.w*.5+d);
        const deck=sample(faces,x+u*tz,z-u*tx).filter(([m])=>m!=='tactile');
        assert.equal(deck.length,1,id+' support at '+s);
      }
    }
    const carrier=ctx.ROADS.find(rd=>rd.r.id==='w650428282');
    const cross=ctx.scbdLoop.accessCuts.get(carrier.r.id);
    for (const side of [-1,1]) for (const s of [cross-.43,cross+.43]) {
      const [x,z,tx,tz]=carrier.pl.at(s), u=side*(carrier.r.w/2+.61);
      const pad=sample(faces,x+u*tz,z-u*tx);
      assert.ok(pad.some(([m])=>m==='tactile') && pad.some(([m])=>m==='concrete'),'warning pad at crossing');
    }
    const reverse={r:carrier.r,pl:new ctx.PL([...carrier.pl.p].reverse())};
    assert.equal(senopatiCuts(reverse,-1,true),undefined,'never project chainages onto the wrong end');
    t.diagnostic(JSON.stringify({lite,drives,walks,missing:missing.length}));
    assert.equal(missing.length,0,JSON.stringify(missing));
  }
}
