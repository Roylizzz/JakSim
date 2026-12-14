import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

import test from 'node:test';
import assert from 'node:assert/strict';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { SCBD_ENV_CURATION } from '../src/world/landmarks/scbd-district-env.js';
import { buildLot8, buildFairgrounds, lot8Plan, fairgroundsPlan } from '../src/world/landmarks/scbd-market-fairgrounds.js';
import { pointInRing, safeInset } from '../src/world/arch/tectonic-kernel.js';
import { put3DText } from '../src/world/landmarks/text-3d.js';

// OSM half-metre snapshot, decoded to local XZ. Keep tests independent of an optional compiled build.
const lot8 = [[-2019,4904.5],[-1903.5,4908.5],[-1906,4974],[-2021.5,4969.5]];
const lot14 = [[-2190.5,4696],[-2248,4699.5],[-2266,4717],[-2277,4721.5],[-2287,4730],[-2287.5,4758.5],[-2275,4758],[-2263,4770.5],[-2252,4773.5],[-2191.5,4782],[-2191,4742.5],[-2190.5,4716]];
const southNeighbour = [[-1997,4972],[-1997,4984.5],[-2027,4984],[-2027,4970],[-2017,4970],[-2017,4971.5]];

test('SCBD Lot 8 market and Lot 14 event venue do not trade identities', () => {
  const a = SCBD_ENV_CURATION.w228375706, b = SCBD_ENV_CURATION.w123422055;
  assert.ok(a.own && b.own);
  assert.match(a.n, /Lot 8.*SESA/);
  assert.doesNotMatch(a.n + a.note, /Bengkel|Fairgrounds|barrel|oculus/i);
  assert.match(b.n, /Fairgrounds.*Bengkel Space.*Lot 14/);
});

test('Lot 8 threshold aligns to both promenade endpoints; roof wings stay in the parcel regardless of winding', () => {
  for (const ring of [lot8, lot8.toReversed()]) {
    const { site, wings, walk, sesa } = lot8Plan(ring);
    const [market, link, hall] = wings;
    const [gx, gz] = site.P(walk, link.front);
    assert.ok(gx > -1972.5 && gx < -1964 && gz > 4904);
    const [sx, sz] = site.P(market.left, sesa);
    assert.ok(sx < -2015.5 && Math.abs(sz - 4938) < 0.3);
    assert.equal(market.right, link.left);
    assert.equal(link.right, hall.left);
    assert.ok(hall.h > market.h && market.h > link.h);
    for (const w of wings) for (const x of [w.left, w.right]) for (const z of [w.front, w.back]) {
      assert.ok(pointInRing(...site.P(x,z), ring));
    }
  }
});

test('w497634254 service lane is not swallowed by the Fairgrounds shell; inset roofs stay inside it', () => {
  const { body, west, main, north } = fairgroundsPlan(lot14);
  for (const xz of [[-2275.5,4725],[-2272.5,4736],[-2271,4745.5],[-2272,4755]]) {
    assert.ok(pointInRing(...xz, lot14));
    assert.ok(!pointInRing(xz[0] + 1.75, xz[1], body));
  }
  for (const roof of [west, main, north]) {
    assert.ok(roof.length >= 3);
    for (const p of roof) assert.ok(pointInRing(...p, body));
  }
});

test('real toolkit emits finite, owner-tagged geometry with one west SESA, one Lot 14 directory and no spill into neighbouring entrances', async () => {
  const shrubs = [], fairPlants = [];
  const ctx = { REC: { b: [] }, patch: m => m,
    streetStreamer:{enqueueShrubs:(key,rows)=>(key==='scbd-fairgrounds-0' ? fairPlants : shrubs).push(...rows)} };
  await initLandmarkToolkit(ctx);
  const signs = [], top = [0, 0], counts = [0, 0], arrivals=[], decks=[];
  const LMK = { put(mat, geo, fid) {
    assert.ok(mat && (fid === 0 || fid === 1));
    const pos = geo.attributes.position;
    if(!fid) {
      geo.computeBoundingBox();
      const {min,max}=geo.boundingBox;
      if(mat==='paving') arrivals.push([min,max]);
      if(mat!=='frame' && min.y>8.9 && max.x-min.x>8 && max.z-min.z>7 && max.y-min.y<.21) decks.push(mat);
      assert.notEqual(mat,'brick','do not wrap Lot 8 in Fairgrounds brick');
    }
    counts[fid] += (geo.index?.count ?? pos.count) / 3;
    for (let i = 0; i < pos.count; ++i) {
      const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i);
      assert.ok(Number.isFinite(x + y + z));
      top[fid] = Math.max(top[fid], y);
      if (!fid) {
        assert.ok(pointInRing(x,z,lot8),`${mat} escapes Lot 8: ${x},${z}`);
        assert.ok(!pointInRing(x, z, southNeighbour));
        assert.ok(z > 4902.25 + 0.035 * (x + 1968.25) + 1.75, 'north service aisle w1244186476');
      } else assert.ok(x > -2269.25, 'west service aisle');
    }
  }};
  const { box, cyl, ext } = ctx.LK;
  Object.assign(ctx, { box, cyl, ext, LMK, matAndesite:'stone', matTerra:'tile' });
  const H = {
    matScbdDark:'frame', matScbdWhite:'white', matScbdSilver:'silver', mat3DWhite:'sign', mat3DGold:'gold',
    hollowRimMiter: (r, a, b, o, t) => ext([r, safeInset(r, t).reverse()], a, b),
    recessedShell: (r, a, b, mat, glass, fid) => LMK.put(mat, ext([r], a, b), fid),
    putFrame3DText(f, u, v, y, dir, label, h, d, mat, fid) {
      const [x,z] = f.P(u,v);
      signs.push([fid, label, f.v, x, z, y, h]);
      put3DText(LMK, mat, label, x, y, z, ...f.v, h, d, fid);
    },
  };
  const M = { wood:'wood', brick:'brick', warm:'warm', glass:'glass', roof:'roof', metal:'metal',
    planting:'planting',paving:'paving',cladding:'cladding' };
  buildLot8(ctx, H, M, { fid: 0, ring: lot8 });
  assert.equal(arrivals.length,3);
  assert.equal(decks.length,6);
  assert.ok(decks.includes('silver') && decks.includes('metal'));
  buildFairgrounds(ctx, H, M, { fid: 1, ring: lot14 }, 'BOTTEGA');
  assert.deepEqual(signs.map(([fid, word]) => [fid, word]), [[0,'LAPO'], [0,'PORSEA'], [0,'SCBD PARK'], [0,'SESA'], [1,'BOTTEGA'], [1,'FAIRGROUNDS'], [1,'BENGKEL SPACE']]);
  const [lapo,porsea,,sesa] = signs;
  assert.ok(sesa[2][0] < -0.98 && sesa[3] < -2015.5);
  assert.ok(lapo[2][1] < -.98 && lapo[3] > -1930 && lapo[3] < -1915 && lapo[4] < 4914);
  assert.deepEqual(lapo.slice(2,5),porsea.slice(2,5));
  assert.ok(lapo[5] > porsea[5]+porsea[6] && lapo[6] > porsea[6]*2);
  assert.equal(fairPlants.length, 7);
  assert.ok(fairPlants.every(([x,y,z])=>!pointInRing(x,z,lot14) && y>.6 && z<4699));
  assert.ok(shrubs.every(([x,y,z])=>pointInRing(x,z,lot8) && y>.6));
  const forecourt=shrubs.filter(([,y])=>y>.8);
  assert.equal(forecourt.length,7);
  assert.ok(forecourt.every(([x,,z])=>x>-1927 && x<-1920 && z>4907 && z<4913));
  assert.ok(top[0] < 10.2 && top[1] > 12 && top[1] < 12.6);
  assert.ok(counts.every(n => n > 0 && n < 15000), counts.toString());
});

for (const suffix of ['', '-canonical']) test('Lot 14: clear walks and service lane, '+(suffix || 'legacy'), async () => {
  const data = JSON.parse(gunzipSync(readFileSync(new URL('../public/data/jakpus'+suffix+'.json.gz', import.meta.url))));
  const pts = a => Array.from({length:a.length/2},(_,i)=>[a[2*i]*data[0].q,a[2*i+1]*data[0].q]);
  const ring = pts(data.find(r=>r.id==='w123422055').r[0]);
  const lanes = ['w497634254','w760213441','w28197433','w1109088785','w22094392'].map(id=>{
    const r=data.find(r=>r.id===id);
    return {id,line:pts(r.p),half:r.w/2};
  });
  const plants=[], parts=[], signs=[];
  const ctx = {REC:{b:[]}, patch:m=>m, streetStreamer:{enqueueShrubs:(key,rows)=>plants.push(...rows)}};
  await initLandmarkToolkit(ctx);
  const {box,cyl,ext,frame}=ctx.LK;
  const LMK={put(mat,geo,fid){ assert.equal(fid,14); parts.push({mat,geo}); }};
  Object.assign(ctx,{box,cyl,ext,LMK,matAndesite:'stone',matTerra:'tile'});
  const n=frame(-2219.25,4697.75,Math.atan2(3.5,-57.5));
  const H={matScbdDark:'dark',matScbdWhite:'cream',mat3DGold:'gold',mat3DWhite:'white',
    recessedShell(){}, hollowRimMiter:(r,a,b)=>ext([r],a,b),
    putFrame3DText(f,u,v,y,dir,label,h,d,mat,fid) {
      signs.push([label,...f.P(u,v)]);
      put3DText(LMK,mat,label,...f.P3(u,v,y),...f.v,h,d,fid);
    }};
  const M={wood:'wood',brick:'brick',warm:'light',glass:'glass',roof:'roof',metal:'metal',planting:'soil',paving:'pave'};
  buildFairgrounds(ctx,H,M,{fid:14,ring},'BOTTEGA');
  assert.deepEqual(signs.map(([s])=>s),['BOTTEGA','FAIRGROUNDS','BENGKEL SPACE']);
  assert.equal(ctx.CUSTOM_STERILE_RECTS.length,4);
  assert.equal(plants.length,7);
  assert.ok(plants.every(([x,y,z,,,,,,,,kind])=>kind==='shrubPucuk' && y>.6 && !pointInRing(x,z,ring)));
  const margins=lanes.map(()=>Infinity);
  function checkEdge(x,z) {
    lanes.forEach(({line,half},j)=>{
      for(let k=1;k<line.length;k++) {
        const [a,b]=line[k-1], dx=line[k][0]-a, dz=line[k][1]-b;
        const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
        margins[j]=Math.min(margins[j],Math.hypot(x-a-t*dx,z-b-t*dz)-half);
      }
    });
  }
  const north=(x,z,axis)=>(x-n.cx)*n[axis][0]+(z-n.cz)*n[axis][1];
  // The original mapped northwest shell corner has only 1.63 m of
  // setback. Check the two NEW approaches separately from that envelope.
  const start=parts.findIndex(({mat})=>mat==='pave');
  assert.ok(start>0);
  for(const {mat,geo} of parts.slice(start)) {
    const p=geo.attributes.position;
    let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity,lo=Infinity,hi=-Infinity;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
      const u=north(x,z,'u'),v=north(x,z,'v');
      u0=Math.min(u0,u); u1=Math.max(u1,u); v0=Math.min(v0,v); v1=Math.max(v1,v);
      lo=Math.min(lo,y); hi=Math.max(hi,y);
      checkEdge(x,z);
    }
    // A service bend can hit the middle of a long face despite clear corners.
    if(lo<.28) {
      const id=i=>geo.index ? geo.index.getX(i) : i;
      for(let k=0;k<(geo.index?.count??p.count);k++) {
        const i=id(k),j=id(k%3===2 ? k-2 : k+1);
        const x=p.getX(i), z=p.getZ(i), dx=p.getX(j)-x, dz=p.getZ(j)-z;
        const divisions=Math.ceil(Math.hypot(dx,dz)*4);
        for(let l=1;l<divisions;l++) checkEdge(x+dx*l/divisions,z+dz*l/divisions);
      }
    }
    if(lo<2.45 && hi>.36 && v1>.4 && v0<5) {
      for(const center of [-14.4,8.64]) assert.ok(u0>center+1.4 || u1<center-1.4,mat+' blocks the walk');
    }
    geo.dispose();
  }
  assert.ok(margins[0]>.70, 'service edge');
  assert.ok(margins.slice(1).every(d=>d>2.09),'keep Eastway public strip clear');
});
