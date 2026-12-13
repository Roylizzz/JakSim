import { difference, intersection } from 'polyclip-ts';
import { diff, intersection as intersectClosed } from 'martinez-polygon-clipping';
import { WorldSurfaceOwnershipIndex } from '../../src/world/arch/parcel-ledger.js';
import { ringSignedArea } from '../../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../../src/world/road-corridor-intel.js';
import { INFERRED_TYP as T } from '../../src/world/buildings/civic-taxonomy.js';
import { rdtrCode } from '../../src/world/buildings/rdtr-zoning.js';

const area = polys => polys.reduce((a,rings) => a + rings.reduce((s,ring,i) =>
  s + (i ? -1 : 1)*Math.abs(ringSignedArea(ring)),0),0);
const residential = /^(house|residential|apartments|detached|terrace|dormitory|semidetached_house)$/;
const support = /^(pumping_station|service|utility|toilets|guardhouse|substation|power_substation|shed|transformer_tower)$/;
const park = new Set(['pk','rg','sc','wa','gd','pv','pl','fo','gr']);
const monasCourts = new Set(['w1160588289','w1160194190']);
const home = new Set([T.KAMPUNG,T.RUMAH,T.VILLA]);
const closed=poly=>poly.map(ring=>ring[0][0]===ring.at(-1)[0] && ring[0][1]===ring.at(-1)[1] ? ring : [...ring,ring[0]]);

// Remove duplicate endpoints and collinear backtracks, then fail closed on
// non-adjacent crossings or pinches. A split polygon has no single frontage.
export function simpleClipRing(points) {
  const ring=[];
  for (const p of points) {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
    const prev=ring.at(-1);
    if (!prev || Math.hypot(p[0]-prev[0],p[1]-prev[1])>1e-7) ring.push(p);
  }
  const side=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  for (let i=0;i<ring.length && ring.length>=3;) {
    const n=ring.length;
    if (Math.abs(side(ring[(i+n-1)%n],ring[i],ring[(i+1)%n]))<1e-8) {
      ring.splice(i,1);
      i=Math.max(0,i-1);
    } else i++;
  }
  const n=ring.length;
  if (n<3 || n>=255) return null;
  for (let i=0;i<n;i++) for (let j=i+2;j<n;j++) {
    if (!i && j===n-1) continue;
    const a=ring[i],b=ring[(i+1)%n],c=ring[j],d=ring[(j+1)%n];
    if ([0,1].some(k=>Math.min(a[k],b[k])>Math.max(c[k],d[k]) ||
        Math.min(c[k],d[k])>Math.max(a[k],b[k]))) continue;
    if (side(a,b,c)*side(a,b,d)<=0 && side(c,d,a)*side(c,d,b)<=0) return null;
  }
  return ring;
}

// Polyclip's decimal sweep can fail to close a ring on coincident segments.
// Martinez expects explicitly closed input, including courtyard boundaries.
function clip(operation,poly,other,counts) {
  try {
    return operation(poly,other);
  } catch (err) {
    if (!err.message.startsWith('Unable to complete output ring')) throw err;
    counts.alternateSweep=(counts.alternateSweep || 0)+1;
    return (operation===intersection?intersectClosed:diff)(closed(poly),closed(other)) || [];
  }
}

// AABB candidates include many parallel walls and party-wall contacts. A
// separating axis proves disjointness even when one polygon is concave.
function separated(a,b) {
  for (let i=0,j=a.length-1;i<a.length;j=i++) {
    const u=a[j][1]-a[i][1], v=a[i][0]-a[j][0];
    if (!u && !v) continue;
    let lo=Infinity,hi=-Infinity;
    for (const [x,z] of a) {
      const d=x*u+z*v;
      lo=Math.min(lo,d); hi=Math.max(hi,d);
    }
    let left=true,right=true;
    for (const [x,z] of b) {
      const d=x*u+z*v;
      if (d>lo+1e-8) left=false;
      if (d<hi-1e-8) right=false;
      if (!left && !right) break;
    }
    if (left || right) return true;
  }
  return false;
}

export function isMall(r) {
  return /^(mall|shopping_centre)$/.test(r.t) ||
    /\b(mall|mal|shopping (town|center|centre)|plaza indonesia|plaza senayan|sarinah)\b/i.test(r.n || '');
}

// A midpoint probe misses a road beside the smaller wing of an asymmetric site.
export function roadBetween(roads,a,b) {
  const dx=b.cx-a.cx, dz=b.cz-a.cz, length=Math.hypot(dx,dz);
  if (!length) return false;
  return roads.findGroundRoadAtFootprint((a.cx+b.cx)/2,(a.cz+b.cz)/2,
    dx/length,dz/length,length/2,0) != null;
}

export function bounds(ring) {
  let x0=Infinity, z0=Infinity, x1=-Infinity, z1=-Infinity;
  for (const [x,z] of ring) {
    x0=Math.min(x0,x); z0=Math.min(z0,z); x1=Math.max(x1,x); z1=Math.max(z1,z);
  }
  return {x0,z0,x1,z1};
}

// All broad-phase claims share the plan plane. Resolve real height intervals
// and courtyard holes before treating a pair as incompatible.
export function buildSiteIndex(raw, parsed) {
  const q=raw[0].q, surfaces=new WorldSurfaceOwnershipIndex(), entries=[];
  const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[2*i]*q,flat[2*i+1]*q]);
  const claim=(domain,id,poly,extra={})=>{
    const surfaceId=String(entries.length);
    surfaces.claim({surfaceId,owner:id,domain,...bounds(poly[0])});
    entries.push({domain,id,poly,...extra});
  };
  const query=box=>surfaces.queryConflicts({...box,yMax:0},{minOverlapXZ:0}).map(c=>entries[c.otherSurfaceId]);
  const roads=createRoadCorridorIndex(raw.filter(r=>r.k==='r' && !r.underpass && !r.y && r.p)
    .map(r=>({...r,pts:decode(r.p)})));
  function corridor(s) {
    const {ax,az,bx,bz,hw}=s, scale=hw/Math.hypot(bx-ax,bz-az);
    if (!Number.isFinite(scale)) return;
    const u=(bz-az)*scale, v=(ax-bx)*scale;
    const ring=[[ax+u,az+v],[bx+u,bz+v],[bx-u,bz-v],[ax-u,az-v]];
    claim(s.deck?'bridge_deck':s.isDrive?'road_carriageway':'sidewalk',s.id,
      [ring.map(p=>p.map(x=>Math.round(x*1000)/1000))],{cls:s.cls,deck:s.deck});
  }
  roads.forEachGroundSegment(corridor);
  const parents=new Set();
  for (const r of raw) {
    if (r.k==='r' && r.y>.6 && r.p && !r.underpass) {
      const pts=decode(r.p);
      for (let i=1;i<pts.length;i++) {
        const [ax,az]=pts[i-1], [bx,bz]=pts[i];
        corridor({ax,az,bx,bz,hw:(r.w||4)/2,id:r.id,cls:'deck',deck:r.y});
      }
    }
    if (r.k==='p') {
      parents.add(r.pid);
      claim('building_plinth',r.id,r.r.map(decode),{r});
    }
    if (r.k==='a' && (park.has(r.t) || (r.t==='pa' && monasCourts.has(r.id)))) claim('ground_area',r.id,r.r.map(decode),{r});
  }
  for (const b of parsed) {
    const r=b.r;
    b.sitePoly=[b.ring,...r.r.slice(1).map(decode)];
    b.locked=!!(b.isBespokeOwned || b.isCuratedIdentity || r.mon || r.hp || parents.has(r.id) || r.mp);
    b.mall=isMall(r);
    b.envelope=b.locked || b.mall || /^(hotel|train_station|stadium|hospital|university|government_office)$/.test(r.t);
    claim('building_plinth',r.id,b.sitePoly,{r,b});
  }
  return {query,claim,roads};
}

export function resolveSiteOwnership(parsed,index) {
  const counts={}, decisions=[];
  const count=k=>{counts[k]=(counts[k]||0)+1;};
  const order=(a,b)=>Number(b.envelope)-Number(a.envelope) || Number(!!b.r.n)-Number(!!a.r.n) ||
    Number(!!a.r.ovId)-Number(!!b.r.ovId) || b.A-a.A || a.r.id.localeCompare(b.r.id,'en');
  const done=new Set();
  for (const b of [...parsed].sort(order)) {
    const {r,sitePoly:poly}=b;
    const generic=!b.envelope && !r.n && !r.mh && !r.isq && !r.dome && r.rf!==2 &&
      !r.t?.match(/^(roof|bridge|train_station|transportation|canopy|mosque|church|cathedral)$/);
    const adjustable=generic && b.effH<=16 && !b.civicKind && !b.hasOverturePlace;
    const cuts=[], conflicts=[], roadCuts=[];
    let parent=null, site=null;
    for (const o of index.query(b)) {
      if (o.id===r.id || o.r?.pid===r.id) continue;
      const ground=o.domain==='ground_area', road=!!o.cls;
      // A low-confidence roof detection over a bus bay may be a vehicle.
      // Never use parking to displace OSM facilities, named hosts or canopies.
      if (ground && o.r.t==='pa' && !(adjustable && r.ovId && r.cf==='low' && !r.t && b.effH<=7)) continue;
      if (!o.deck && (road || ground) && r.mh>=(o.domain==='sidewalk'?2.5:4.5)) continue;
      if (o.deck && (b.effH+1.5<=o.deck || r.mh>=o.deck+4.5)) continue;
      if (o.b && (!done.has(o.b) || ['held','roof-child'].includes(o.r.siteRole))) continue;
      if (o.r && !ground && ((o.r.mh||0)>=b.effH || (r.mh||0)>=(o.b?.effH||o.r.h))) continue;
      const other=o.r?.siteClip || o.poly;
      if (separated(b.ring,other[0]) || (other[0].length<32 && separated(other[0],b.ring))) continue;
      const overlap=area(clip(intersection,poly,other,counts));
      if (overlap<1e-5) continue;
      const fraction=overlap/b.A;
      if (ground && o.r.t==='pa' && fraction<.95) continue;
      if (ground && !['wa','pv','pl'].includes(o.r.t)) {
        if (!site || (site.id!=='w628537709' && fraction>site.fraction) || o.id==='w628537709') site={...o,fraction};
        continue;
      }
      if (o.b?.envelope && fraction>=.5 && o.b.A>b.A && b.effH<=o.b.effH) {
        if (!parent || parent.fraction<fraction) parent={...o,fraction};
      }
      if (o.r && (o.r.rf===2 || o.r.t==='roof' || o.r.t==='canopy')) continue;
      if (overlap<.05) continue;
      conflicts.push([o.id,ground?o.r.t:road?o.cls:'building',+overlap.toFixed(3)]);
      if (o.domain==='road_carriageway') roadCuts.push(other);
      if (adjustable && (ground || road || !o.b || o.b.effH>=b.effH-1.5 || fraction<.5)) cuts.push(other);
    }
    done.add(b);
    const monas=site?.id==='w628537709';
    const prior=rdtrCode(b.rdtrIdx);
    const untyped=!r.t || r.t==='yes';
    if (site && (monas || site.fraction>=.5) && untyped && !b.envelope && !r.mh) b.groundOwner=site.id;
    // A POI cannot grant a ground shell permission to occupy the road.
    // Only override a mapped footprint for a material carriageway incursion.
    const roadCheck=roadCuts.length && !b.envelope && !r.mh && b.effH<=16 && r.rf!==2 &&
      !/^(roof|transportation|bridge|train_station|canopy)$/.test(r.t);
    if (roadCheck && !adjustable) cuts.push(...roadCuts);
    if (parent?.id==='w538319726' && /^w150703(3899|390[012])$/.test(r.id)) {
      // Already built at y=27.5 by plaza-ne-roof-plan, not at ground level.
      r.siteParent=parent.id;
      r.siteRole='roof-child';
    } else if (generic && parent && !residential.test(r.t) && (untyped || r.ovId)) {
      r.siteParent=parent.id;
      r.siteRole='held';
    } else if (generic && site && (monas || site.fraction>=.5) && (untyped || r.ovId || support.test(r.t))) {
      r.siteParent=site.id;
      r.siteRole=(r.ovId || (monas && untyped))?'held':'ancillary';
    } else if (!b.envelope && support.test(r.t)) {
      r.siteRole='ancillary';
    }
    if (cuts.length && !['held','roof-child'].includes(r.siteRole)) {
      // Cut one obstacle at a time: intersecting corridor pieces at a
      // junction can otherwise create non-closing rings in the sweep.
      let free=[poly];
      for (const cut of cuts) {
        if (free.length!==1) break;
        free=clip(difference,free[0],cut,counts);
      }
      const clean=free.length===1 && free[0].map(simpleClipRing);
      const majorRoad=roadCheck && roadCuts.length===cuts.length && area(free)<=b.A*.70;
      const eligible=adjustable || majorRoad;
      if (eligible && clean && clean.every(Boolean) && area([clean])>=Math.max(10,b.A*(majorRoad ? .30 : .5))) {
        r.siteClip=clean;
        b.ring=r.siteClip[0];
        Object.assign(b,bounds(b.ring));
        b.A=Math.abs(ringSignedArea(b.ring));
        b.cx=(b.x0+b.x1)*.5;
        b.cz=(b.z0+b.z1)*.5;
      } else if (eligible && (r.ovId || untyped || majorRoad)) {
        r.siteRole='held';
      }
    }
    if (r.siteRole) {
      count(r.siteRole);
    }
    if (r.siteClip) count('clipped');
    if (conflicts.length) {
      count('intersecting');
      if ((!r.siteClip || cuts.length!==conflicts.length) && !['held','roof-child'].includes(r.siteRole)) count('review');
    }
    if (r.siteRole || conflicts.length) decisions.push({id:r.id,role:r.siteRole || (r.siteClip?'clipped':'review'),
      clipped:!!r.siteClip,review:!!conflicts.length && (!r.siteClip || cuts.length!==conflicts.length) && !['held','roof-child'].includes(r.siteRole),
      parent:r.siteParent,rdtr:prior,conflicts});
  }
  return {counts,decisions};
}

export function applySiteRoles(parsed,spatial) {
  for (const b of parsed) {
    const r=b.r, prior=rdtrCode(b.rdtrIdx);
    // Named park facilities still need protection from a residential
    // morphology vote. Keep the mapped name and the original pavilion.
    if (b.groundOwner && !r.siteRole && !r.retail?.name && home.has(b.inferredTyp)) {
      r.siteParent=b.groundOwner;
      r.siteRole='ancillary';
      spatial.counts.parkUseVeto=(spatial.counts.parkUseVeto || 0)+1;
    }
    // Planning intent vetoes inferred home details, never an observed use or volume.
    if (!r.siteRole && !r.retail?.name && !b.envelope && !r.n && (!r.t || r.t==='yes') && !b.civicKind &&
        !b.hasOverturePlace && home.has(b.inferredTyp) && /^(H\.|B\.|P\.|S\.|S$)/.test(prior)) {
      r.siteRole='ancillary';
      spatial.counts.zoningVeto=(spatial.counts.zoningVeto || 0)+1;
    }
    if (r.siteRole) {
      if (r.siteRole==='ancillary' && r.ovId && r.rf===1 && r.heightSource==='missing_procedural_estimate') r.rf=0;
      b.inferredTyp=r.siteRole==='held'?T.HELD:T.ANCILLARY;
      b.frontConf=0;
    }
  }
}
