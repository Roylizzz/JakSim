import { buildAnchoredCanopy, buildRecessedStorefrontBay } from '../arch/component-builders.js';
import { assessStreetEdge } from '../arch/site-context.js';
import { apronDepth, apronFamilyOf } from '../arch/parcel-apron.js';
import { FRONT_ACCESS } from './civic-taxonomy.js';
import { emitApronQuad } from './parcel-composer.js';

// Geometry only. No profile licenses a tenant, car access, garden or roof use.
export const FRONTAGES = Object.freeze({
  row:     { pitch:2.45, depth:1.25, shade:.76, pier:[.74,.70,.61] },
  cluster: { pitch:2.85, depth:1.25, shade:.94, pier:[.84,.81,.75] },
  estate:  { pitch:3.25, depth:1.80, shade:.62, pier:[.70,.67,.62] },
  house:   { pitch:2.95, depth:1.45, shade:.68, pier:[.76,.73,.65] },
  strip:   { pitch:4.20, depth:1.60, shade:1, pier:[.76,.72,.64] },
  wide:    { pitch:5.20, depth:2.10, shade:.84, pier:[.68,.71,.71] },
});

const bronze = [.31,.24,.18], graphite = [.19,.23,.25], stone = [.81,.79,.72];
const timber = [.50,.34,.22], terrazzo = [.76,.75,.72];

export function canBindFrontage(B, mount) {
  if (B.r.lm || B.r.n || B.r.brandHint || B.r._parcelPlaceName || B.r._parcelIsBespoke || B.mh) return false;
  const role = mount[0];
  if (role === 'wide' || role === 'strip') return B.typ === 'komersial' || B.typ === 'ruko';
  return !!FRONTAGES[role] && (B.typ === 'rumah' || B.typ === 'kampung');
}

export function emitSiteFrontage(B, f, mount, bld, sink) {
  const [role,edge,widthCm,depthCm,x,z,pitchCm,roadId,access] = mount;
  const spec = FRONTAGES[role], depth = depthCm/100;
  if (!canBindFrontage(B,mount) || !roadId || !(pitchCm>0) || !(depth>=.85)) return 'binding';
  if (!f?.trustedStreetFront || f.edgeIdx !== edge || f.isBespokeOwned || f.isCuratedIdentity ||
      f.placeName || f.civicKind || (f.partyWallMask & (1 << edge)) || B.mh ||
      depth>Math.min(f.maxOAt(0),f.maxOAt(f.l/2),f.maxOAt(f.l))+.001) return 'frame';
  // Check the atlas edge before fitting the kit to the shell's party-wall inset.
  const source=B.r._ring || B.ring, a=source[edge], b=source[(edge+1)%source.length];
  if (!a || Math.hypot((a[0]+b[0])/2-x,(a[1]+b[1])/2-z)>.01 ||
      Math.abs(Math.hypot(b[0]-a[0],b[1]-a[1])-widthCm/100-.5)>.015 ||
      Math.hypot(a[0]-f.a[0],a[1]-f.a[1])>.2 || Math.hypot(b[0]-f.b[0],b[1]-f.b[1])>.2) return 'shell';
  const width=Math.min(widthCm/100,f.l-.5);
  const [cx,cz] = f.P(f.l/2,depth/2);
  const street = assessStreetEdge(source,f,f.roadIntel);
  const threshold=Math.min(depth,spec.depth);
  if (depth>threshold && (!street.publicStripM || depth>apronDepth(apronFamilyOf(f.inferredTypName,f),f.frontClearM)+.001))
    return 'approach';
  if (street.roadId!==roadId || street.status!=='facing' || depth>street.availableDepthM+.001 ||
      access!==(street.access==='pedestrian-only'?FRONT_ACCESS.PED_ONLY:FRONT_ACCESS.VEHICLE)) return 'street';
  if (f.roadIntel.findGroundRoadAtFootprint(cx,cz,...f.t,f.l/2,depth/2,street.publicStripM+.2,true) ||
      !f.isSpanRoadClear(cx,cz,f.l/2,depth/2,street.publicStripM+.2)) return 'road';
  const base = B.fac.find(([ring,y])=>ring===B.ring && y===B.mh);
  if (!base || base[2]<3.35) return 'host';
  const margin=(f.l-width)/2;
  if (!f.ledger.tryReserve(margin,f.l-margin,0,depth,'frontage')) return 'occupied';

  const shop = role==='strip' || role==='wide';
  const bays = Math.max(1,Math.round(width*100/pitchCm)), span = width/bays;
  const steel = f.n[0] < -.5 ? bronze : graphite;
  const high = Math.min(base[2]-.56,shop?3.18:2.86);
  const part = (unit,u,o,y,w,h,d,col) => {
    const [px,pz]=f.P(u,o);
    bld.addPrim(unit,px,y,pz,f.ang,w,h,d,col);
  };
  const entry = f.partyWallR && !f.partyWallL ? 0 : f.partyWallL && !f.partyWallR ? bays-1 : Math.floor(bays/2);
  for (let i=0;i<bays;i++) {
    const u=margin+(i+.5)*span;
    if (shop) {
      buildRecessedStorefrontBay(sink,f.frame,{uCenter:f.frame.uOf(u),width:span-.08,
        yBot:.16,height:high-.48,pierW:.22,pierDepth:.55,interiorCol:null,
        frameCol:steel,pierCol:spec.pier,hasSlidingDoor:i===entry});
    } else if (i===entry) {
      const w=Math.min(span-.38,1.58);
      part('box',u,-.045,0,w,2.38,.17,timber);
      for (const s of [-1,1]) part('box',u+s*(w/2+.06),-.04,0,.12,2.38,.54,spec.pier);
      part('box',u,-.04,2.38,w+.24,.16,.54,spec.pier);
      part('grille',u,.126,1.88,w-.12,.42,1,steel);
    } else {
      part('win',u,-.015,.76,span*.66,1.55,1,steel);
      part('frame',u,-.02,.65,span*.72,1.8,.44,spec.pier);
    }
    const floor = Math.max(2.65,B.r.fl || 3.5);
    for (let y=high+1; y+1.7<=base[2]; y+=floor) {
      const w=Math.min(span*.72,2.45);
      part('win',u,-.015,y,w,1.48,1,steel);
      part('frame',u,-.02,y-.09,w+.16,1.69,.43,spec.pier);
      if (Math.abs(f.n[0])>.6) {
        const side=f.n[0]<0?-1:1;
        part('blade',u+side*(w*.5+.1),-.025,y,1,1.48,.64,steel);
      }
    }
  }
  // Both the fascia return and the projecting drip lip must fit inside the claim.
  const shadeW=Math.min(width-.2,Math.max(2.1,width*spec.shade));
  const door=margin+(entry+.5)*span;
  const shadeU=Math.min(f.l-margin-shadeW/2-.1,Math.max(margin+shadeW/2+.1,door));
  buildAnchoredCanopy(sink,f.frame,{uCenter:f.frame.uOf(shadeU),width:shadeW,depth:threshold-.14,
    ySoffit:high,fasciaH:shop?.38:.26,fasciaCol:shop?steel:spec.pier,
    soffitCol:stone,steelCol:steel,support:base[2]>=high+1.25?'tension_rods':'corner_brackets'});
  // Keep the path clear rather than filling an inferred setback with vehicles.
  const halfPath=Math.min(.9,span/2-.05);
  emitApronQuad(f,bld,shop?margin:door-halfPath,shop?f.l-margin:door+halfPath,.01,threshold,.023,terrazzo,shop?1:7);
  if (depth>threshold) {
    emitApronQuad(f,bld,door-halfPath,door+halfPath,threshold,depth,.023,stone,0);
  }
  return role;
}
