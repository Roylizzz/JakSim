import { ParcelOccupancyLedger } from '../arch/parcel-ledger.js';

// Full assembled bounds (including occupied chair space and projecting feet),
// not pillar centres. +u runs along the facade, +v towards its known landing.
const sizes = new Map([
  ['menu',[.64,.55]], ['host',[.86,.57]], ['table',[2.1,1.5]],
  ['garden',[1.44,.65]], ['parking',[2.55,4.9]], ['threshold',[1.46,.74]],
  ['sign',[1.52,.44]],
]);
const point = a => Array.isArray(a) && a.length===2 && a.every(Number.isFinite);
const rect = a => Array.isArray(a) && a.length===4 && a.every(Number.isFinite) &&
  a[0]<a[1] && a[2]<a[3];

// AABB axes plus the normal of the actual (often diagonal) access segment.
// Expand the box by 75cm: conservative at corners, no gaps between samples.
function blocksPath([x,z],[X,Z],u,v,w,d) {
  const a=w/2+.75, b=d/2+.75;
  if(Math.max(x,X)<u-a || Math.min(x,X)>u+a ||
     Math.max(z,Z)<v-b || Math.min(z,Z)>v+b) return false;
  const dx=X-x, dz=Z-z;
  return Math.abs((u-x)*dz-(v-z)*dx)<=a*Math.abs(dz)+b*Math.abs(dx);
}

// Each zone is a measured free rectangle *on* the host's apron, not an
// inferred postal lot, verge or footprint. Try the centre first, then the
// ends and shoulders. Bounded work even if a supplied rectangle is very wide.
function probes(lo,hi) {
  return hi-lo<.04 ? [(lo+hi)/2] : [(lo+hi)/2,lo,hi,(3*lo+hi)/4,(lo+3*hi)/4];
}

export function planGunawarmanContext(spec) {
  const {id,fid,frame,door,walk,blocked=[],zones=[],label,roadIntel}=spec;
  const items=[],rejected=[];
  const plan={id,fid,frame,door,walk,items,rejected};
  if(!id || !frame?.P || !point(frame.u) || !point(frame.v) || !point(door) || !point(walk) ||
     !(walk[1]>door[1]) || !Array.isArray(blocked) || !blocked.every(rect) ||
     !Array.isArray(zones)) {
    rejected.push({reason:'invalid-frontage'});
    return plan;
  }
  // Bespoke hosts have known private approaches. Validate their endpoint on
  // the current atlas rather than choosing the nearest road to the building.
  // A moved or missing street must not silently restore guessed props.
  if(!roadIntel?.findGroundRoadAtFootprint || !roadIntel.queryGroundRoad) {
    rejected.push({reason:'no-ground-index'});
    return plan;
  }
  const street=roadIntel.queryGroundRoad(...frame.P(...walk),{maxDist:4,driveOnly:false});
  if(!street || street.isHighway || street.edgeClearance<-.15 ||
     (street.nx*frame.v[0]+street.nz*frame.v[1])>.35) {
    rejected.push({reason:'no-ground-landing'});
    return plan;
  }
  plan.roadId=street.roadId;
  const ledger=new ParcelOccupancyLedger();
  for(const bounds of blocked) ledger.reserveForce(...bounds,'authored');
  for(const [index,zone] of zones.entries()) {
    if(!rect(zone?.bounds) || !Number.isFinite(zone.y) || !Array.isArray(zone.kinds)) {
      rejected.push({index,reason:'invalid-support'});
      continue;
    }
    const [left,right,back,out]=zone.bounds;
    const y=zone.y;
    let reason='no-fit', placed=false;
    choice: for(const kind of zone.kinds) {
      const size=sizes.get(kind);
      if(!size) continue;
      const [w,d]=size;
      if(kind==='sign' && !(typeof label==='string' && label.trim())) {
        reason='no-tenant';
        continue;
      }
      if(kind==='sign' && (!/^[A-Za-z0-9&.' -]+$/.test(label) || !/[A-Za-z0-9]/.test(label))) {
        reason='unsupported-glyph'; continue;
      }
      if(kind==='parking' && !(zone.driveway===true && street.isDrive)) { reason='no-driveway'; continue; }
      if(right-left<w-1e-6 || out-back<d-1e-6) continue;
      for(const v of probes(back+d/2,out-d/2)) for(const u of probes(left+w/2,right-w/2)) {
        if(kind==='threshold') {
          // Flush paving is the sole allowed item on the route, at its door.
          if(Math.abs(u-door[0])>.3 || Math.abs(v-door[1])>1.5) { reason='not-door'; continue; }
        } else if(blocksPath(door,walk,u,v,w,d)) { reason='access'; continue; }
        const [x,z]=frame.P(u,v);
        // Include mapped service lanes, footways and public sidewalks. No
        // nearest-road guess: an oblique side road can clip a single corner.
        if(roadIntel.findGroundRoadAtFootprint(x,z,...frame.u,w/2,d/2,.1,true)!=null) {
          reason='public-way'; continue;
        }
        if(!ledger.tryReserve(u-w/2,u+w/2,v-d/2,v+d/2,kind,.12)) {
          reason='occupied'; continue;
        }
        items.push({kind,u,v,w,d,y,heading:0,index,...(kind==='sign'?{label:label.trim()}:{})});
        placed=true;
        break choice;
      }
    }
    if(!placed) rejected.push({index,reason});
  }
  return plan;
}

