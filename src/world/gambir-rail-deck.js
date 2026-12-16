import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three';
import { difference } from 'polyclip-ts';

/* 4 native tracks through Gambir, tied into the 2-track approaches on each
   side. Source switch records are single-track, not extra parallel decks. */
export const GAMBIR_TRACK_IDS = new Set([
  'w256809696','w481734020','w1218969711','w1218969712',
  'w791799196','w791799197','w1264141963','w1264141964',
  'w1311268015','w1311268016','w1311298028','w1311298029',
  'w1218969709','w1218969710',
]);
export const GAMBIR_RAIL_RENDER = { ballast:2, railhead:3 };
const GAUGE_HALF = 0.72, HEAD_HALF = 0.072, BED_HALF = 1.85;
const mm=n=>Math.round(n*1000)/1000;
function bounds(ring) {
  const box=[Infinity,Infinity,-Infinity,-Infinity];
  for(const [x,z] of ring) {
    box[0]=Math.min(box[0],x);box[1]=Math.min(box[1],z);
    box[2]=Math.max(box[2],x);box[3]=Math.max(box[3],z);
  }
  return box;
}
const intersects=(a,b)=>a[0]<b[2]&&a[1]<b[3]&&a[2]>b[0]&&a[3]>b[1];
// Long diagonal strips can share very large AABBs without sharing any
// surface. Reject them (and touching longitudinal seams) before invoking
// the exact polygon kernel. These mitered track quads are convex.
function sharesInterior(A,B) {
  for(const r of [A,B])for(let i=1;i<5;i++) {
    const nx=r[i][1]-r[i-1][1],nz=r[i-1][0]-r[i][0];
    let a0=Infinity,b0=Infinity,a1=-Infinity,b1=-Infinity;
    for(let j=0;j<4;j++) {
      const a=nx*A[j][0]+nz*A[j][1],b=nx*B[j][0]+nz*B[j][1];
      a0=Math.min(a0,a);a1=Math.max(a1,a);b0=Math.min(b0,b);b1=Math.max(b1,b);
    }
    if(Math.min(a1,b1)-Math.max(a0,b0)<=1e-8) return false;
  }
  return true;
}

// Every patch carries its original track/arc/slot for rail damage and
// picking. Clip positive-area overlaps, not route paths or switch IDs.
// Clipping railhead strips separately also resolves coplanar metal at frogs.
export function gambirRailSurfaces(tracks) {
  const bedOwners=[], headOwners=[], pieces=[];
  function take(from, i, lo, hi, off, owners, kind) {
    const {pl, r, y, damageSlot, normals} = from;
    const a=pl.p[i],b=pl.p[i+1],n=normals[i],m=normals[i+1];
    if(pl.c[i+1]-pl.c[i]<.02) return;
    const P=(p,v,u)=>[mm(p[0]+v[0]*u),mm(p[1]+v[1]*u)];
    const q=P(a,n,lo+off);
    const ring=[q,P(a,n,hi+off),P(b,m,hi+off),P(b,m,lo+off),q];
    const box=bounds(ring), masks=owners.filter(o=>intersects(box,o.box)&&sharesInterior(ring,o.ring)).map(o=>[o.ring]);
    const mats=masks.length?difference([ring],...masks):[[ring]];
    owners.push({box,ring});
    for(const poly of mats) {
      if(poly[0].length<4)continue;
      const rings=poly.map(p=>p.slice(0,-1));
      pieces.push({track:r.id, damageSlot, length:pl.L, baseY:y,
        kind, y:y+(kind===GAMBIR_RAIL_RENDER.railhead?.36:.30),
        a,b,s0:pl.c[i],s1:pl.c[i+1], rings});
    }
  }
  for(const t of tracks) {
    const row={...t,normals:t.pl.normals()};
    for(let i=0;i<t.pl.p.length-1;i++) {
      take(row,i,-BED_HALF,BED_HALF,0,bedOwners,GAMBIR_RAIL_RENDER.ballast);
      for(const side of [-1,1])
        take(row,i,-HEAD_HALF,HEAD_HALF,side*GAUGE_HALF,headOwners,GAMBIR_RAIL_RENDER.railhead);
    }
  }
  return pieces;
}

export function gambirRailGeometry(pieces) {
  const p=[],uv=[],rd=[],r2=[],idx=[],nrm=[];
  for(const piece of pieces) {
    const {a,b,s0,s1,y,kind,length,damageSlot,rings}=piece;
    const [outer,...holes]=rings.map(r=>r.map(([x,z])=>new Vector2(x,z)));
    const faces=ShapeUtils.triangulateShape(outer,holes);
    const offset=p.length/3,dx=b[0]-a[0],dz=b[1]-a[1],d2=dx*dx+dz*dz,D=Math.sqrt(d2);
    for(const r of [outer,...holes])for(const {x,y:z} of r) {
      const rx=x-a[0],rz=z-a[1],t=Math.max(0,Math.min(1,(dx*rx+dz*rz)/d2));
      const side=(rx*dz-rz*dx)/D;
      p.push(x,y,z);nrm.push(0,1,0);uv.push(s0+(s1-s0)*t,.5+side/(BED_HALF*2));
      rd.push(BED_HALF*2,1,kind);r2.push(length,damageSlot);
    }
    for(const f of faces) {
      const [i,j,k]=f.map(v=>offset+v);
      if ((p[j*3+2]-p[i*3+2])*(p[k*3]-p[i*3]) <
          (p[k*3+2]-p[i*3+2])*(p[j*3]-p[i*3])) idx.push(i,k,j);
      else idx.push(i,j,k);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(p,3));
  g.setAttribute('normal',new Float32BufferAttribute(nrm,3));
  g.setAttribute('aUvW',new Float32BufferAttribute(uv,2));
  g.setAttribute('aRoad',new Float32BufferAttribute(rd,3));
  g.setAttribute('aRoad2',new Float32BufferAttribute(r2,2));
  g.setIndex(idx);
  return g;
}
