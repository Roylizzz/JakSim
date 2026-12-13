import {
  CIVIC_KIND_NAME,
  FENCE_STYLE_NAME,
  INFERRED_TYP_NAME,
  INFERRED_LU_NAME,
  DISTRICT_ID_LIST,
  FRONT_ACCESS,
  FRONT_CONFIDENCE_MIN_STREET,
  classifyRoadAccess,
} from '../buildings/civic-taxonomy.js';
import {
  resolveJakartaDistrict,
  getDistrictArchitectureProfile,
  isEliteResidentialDistrict,
  allowsInformalStreetClutter,
} from '../buildings/regional-grammars/jakarta-districts.js';
import { solveParcelFrame } from '../buildings/parcel-composer.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { registerParcelExclusion, VEHICLE_LEDGER_KINDS } from './parcel-ledger.js';
import { APRON_EDGE_GAP_M } from './parcel-apron.js';
import {
  resolveRealWorldCivic,
  resolveMultiTenantHub,
  AGENT_EDIT_MAP,
} from './realworld-registry.js';
import {
  getNetworkInterconnectIntel,
  solveRoadCrossSection,
} from './network-interconnect.js';

/**
 * Unified Runtime Jakarta Urban Intelligence & Site Context Facade (Zero Three.js dependency).
 *
 * Composes JKP7 ParcelStore, ParcelFrame, RoadCorridorIntel, District Architectural DNA,
 * tree-clearance sidewalk rules, and sterile-zone registration into ONE clean query for BOTH
 * procedural builders (`place-emitter`, `parcel-composer`) and bespoke landmark builders!
 */

const SIDEWALK_SAFE_SPECIES = Object.freeze([
  'ketapang_tier', 'glodokan', 'palem', 'tabebuya', 'tabebuya_yel', 'semak_tropis',
]);
const PARK_ONLY_WIDE_SPECIES = Object.freeze([
  'ketapang_tier', 'glodokan', 'palem', 'tabebuya', 'tabebuya_yel', 'semak_tropis', 'angsana', 'beringin', 'trembesi',
]);

function ringCentroidSimple(ring) {
  let sx = 0, sz = 0;
  for (let i = 0; i < ring.length; i++) { sx += ring[i][0]; sz += ring[i][1]; }
  const inv = 1 / Math.max(1, ring.length);
  return [sx * inv, sz * inv];
}

function resolveBuildingInput(ctx, idOrRec) {
  if (!idOrRec) return null;
  if (typeof idOrRec === 'object' && idOrRec.ring) return idOrRec;
  const id = typeof idOrRec === 'string' ? idOrRec : String(idOrRec.id || '');
  if (!id) return null;
  if (ctx?.BID && typeof ctx.BID.get === 'function') {
    const found = ctx.BID.get(id);
    // In the live world BID stores numeric feature indices, including 0.
    // Only a building record can be passed to solveParcelFrame.
    if (found?.ring) return found;
  }
  if (ctx?.MODB && Array.isArray(ctx.MODB)) {
    for (let i = 0; i < ctx.MODB.length; i++) {
      if (ctx.MODB[i]?.r?.id === id) return ctx.MODB[i];
    }
  }
  return null;
}

// Regional ownership outlives any one detail cell. Do not create a second mesh
// owner or attach the source dossier to the scene graph.
export function registerSitePack(ctx, pack) {
  if (pack.version !== 1) throw new Error(`Unsupported site pack ${pack.site}`);
  const owners = ctx.siteBySource ??= new Map();
  const ids = Object.values(pack.hosts);
  if (new Set(ids).size !== ids.length) throw new Error(`Duplicate host in ${pack.site}`);
  for (const id of ids) {
    const prev = owners.get(id);
    if (prev && prev !== pack) throw new Error(`Site ownership conflict ${id}: ${prev.site} / ${pack.site}`);
  }
  for (const id of ids) owners.set(id,pack);
}

// A postal street may have been inherited from a nearby named road. Match the
// actual street edge instead. Facing it is not evidence of a gate or driveway.
export function assessStreetEdge(ring, parcel, roads) {
  const k = parcel.edgeIdx ?? parcel.frontEdge;
  const wallClear = parcel.roadClearM ?? parcel.frontClearM;
  if (!roads || !ring?.[k] || k === 255 || !parcel.roadClass || !Number.isFinite(wallClear) ||
      !(parcel.frontConfidence >= FRONT_CONFIDENCE_MIN_STREET) ||
      (parcel.frontAccess !== FRONT_ACCESS.VEHICLE && parcel.frontAccess !== FRONT_ACCESS.PED_ONLY))
    return {status:'unknown'};
  if (k < 16 && (parcel.partyWallMask & (1 << k))) return {status:'party-wall'};
  const a = ring[k], b = ring[(k+1)%ring.length];
  const len = Math.hypot(b[0]-a[0],b[1]-a[1]);
  if (!(len >= 1.5)) return {status:'short-edge'};
  const tx=(b[0]-a[0])/len, tz=(b[1]-a[1])/len;
  const x=(a[0]+b[0])/2, z=(a[1]+b[1])/2;
  const hit=roads.queryGroundRoad(x,z,{maxDist:24,driveOnly:false,wall:{tx,tz}});
  const road = hit && roads.getRoad(hit.roadId);
  if (!road || hit.isHighway || road.underpass || Math.abs(road.y)>.5)
    return {status:'no-ground-street'};
  if (!road.widthKnown || !hit.cls) return {status:'unknown'};
  // A perpendicular dead end can project onto the wall normal at its endpoint.
  if (tx*hit.nz-tz*hit.nx < .8 || Math.abs(tx*hit.tx+tz*hit.tz)<.8) return {status:'misaligned'};
  const width=hit.hw*2;
  const cross=solveRoadCrossSection({cls:hit.cls,widthM:width,roadClass:parcel.roadClass});
  const reserved=Math.max(parcel.publicStripM || 0,cross.sidewalkW);
  const clear=Math.min(hit.edgeClearance,wallClear);
  const depth=Math.max(0,clear-reserved-APRON_EDGE_GAP_M);
  const vehicle=parcel.frontAccess===FRONT_ACCESS.VEHICLE && hit.isDrive &&
    classifyRoadAccess(hit.cls,width)===FRONT_ACCESS.VEHICLE;
  return {status:depth>0?'facing':'no-setback',roadId:hit.roadId,name:road.n || null,cls:hit.cls,width,
    access:vehicle?'vehicle-capable':'pedestrian-only',driveway:'unknown',
    publicStripM:reserved,availableDepthM:depth,side:hit.tx*hit.nz-hit.tz*hit.nx>0?'right':'left'};
}

/**
 * Query complete urban intelligence for a single building (`identity`, `parcel`, `road`, `env`).
 * Works both inside the live WebGL runtime AND in headless Node unit tests!
 */
export function getBuildingSiteContext(ctx, idOrRec, opts = {}) {
  const B = resolveBuildingInput(ctx, idOrRec);
  const parcelStore = opts.parcelStore || ctx?.PARCEL_STORE || null;
  const roadIntel = opts.roadIntel || (ctx ? getRoadCorridorIntel(ctx) : null);
  const netIntel = opts.networkIntel || (ctx ? getNetworkInterconnectIntel(ctx) : null);
  const roadNear = opts.roadNear || null;

  if (!B && !parcelStore) return null;

  const id = B?.r?.id ? String(B.r.id) : (typeof idOrRec === 'string' ? idOrRec : String(idOrRec?.id || ''));
  const frame = B ? solveParcelFrame(B, parcelStore, roadNear, { ...ctx, roadIntel }) : null;

  // Fallback direct store read when caller only passed an OSM ID without a ring
  let directRec = null;
  if (!frame && parcelStore && id) {
    directRec = parcelStore.readInto(id, {});
    if (!directRec) return null;
  }

  const src = frame || directRec;
  if (!src) return null;
  const ring = B?.ring || null;
  const [cx, cz] = B?.c || (ring ? ringCentroidSimple(ring) : [0, 0]);
  const r = B?.r || {};

  const districtFromCode = DISTRICT_ID_LIST[src.districtId];
  const district = (districtFromCode && districtFromCode !== 'general_urban')
    ? districtFromCode
    : resolveJakartaDistrict(cx, cz, r.zone || 'mixed', { isHighRise: (r.h || src.enrichedHeightM || 4) >= 28 });
  const districtProfile = getDistrictArchitectureProfile(district);
  const isElite = isEliteResidentialDistrict(district);
  const informalClutter = allowsInformalStreetClutter(district, r.zone || '');

  const civicKind = src.civicKind | 0;
  const fenceStyle = Number.isFinite(src.fenceStyle) && src.fenceStyle >= 0 ? (src.fenceStyle | 0) : 0;
  const privateSetbackM = frame ? frame.frontClearM : Math.max(0, (src.frontClearM || 0) - (src.publicStripM || 0));

  const isRoadClear = (px, pz, pad = 0.25) => {
    if (frame?.isRoadClear) return frame.isRoadClear(px, pz, pad);
    if (roadIntel && roadIntel.isOnGroundCarriageway(px, pz, pad)) return false;
    if (roadNear && roadNear(px, pz, Math.max(5, pad + 1)) < pad) return false;
    return true;
  };
  const isSpanRoadClear = (x, z, halfLen, halfWid, pad = 0.25) => {
    if (frame?.isSpanRoadClear) return frame.isSpanRoadClear(x, z, halfLen, halfWid, pad);
    if (roadIntel) return roadIntel.checkSegmentSpanClear(x, z, 1, 0, halfLen, halfWid, pad);
    return isRoadClear(x, z, pad);
  };
  const nearestGroundRoad = (x = cx, z = cz, maxDist = 28) => (
    roadIntel ? roadIntel.queryGroundRoad(x, z, { maxDist }) : null
  );

  const frontage = assessStreetEdge(ring,src,roadIntel);
  const vehicleAccess = frontage.status === 'facing' && frontage.access === 'vehicle-capable';
  if (frame && !vehicleAccess) {
    // The live network can veto a stale JKP7 vehicle hint, never promote one.
    frame.vehicleAccess = false;
    frame.ledger.deny(VEHICLE_LEDGER_KINDS);
    frame.sec?.ledger.deny(VEHICLE_LEDGER_KINDS);
  }
  const claimApron = (pad = 0.25, kind = 'bespoke_apron') => {
    if (!ctx || !frame || frontage.status !== 'facing' || frame.l < 2 || !Number.isFinite(pad) || pad < 0) return false;
    const d = Math.min(8.5, frontage.availableDepthM, frame.maxOAt(0), frame.maxOAt(frame.l));
    if (d < .8) return false;
    const [acx, acz] = frame.P(frame.l * 0.5, d * 0.5);
    const margin = Math.min(pad, APRON_EDGE_GAP_M);
    if (roadIntel.findGroundRoadAtFootprint(acx,acz,...frame.t,frame.l/2+margin,d/2+margin,frontage.publicStripM,true) ||
        !frame.ledger.tryReserve(0,frame.l,0,d,kind)) return false;
    registerParcelExclusion(ctx, acx, acz, frame.l/2+margin, d/2+margin, frame.ang, kind);
    return true;
  };

  const nearRoadNow = frontage.roadId ? null : nearestGroundRoad(cx, cz, 32);
  const tollInfo = netIntel ? netIntel.queryTollCorridor(cx, cz, 90) : null;
  const railInfo = netIntel ? netIntel.queryRailCorridor(cx, cz, 140) : null;
  const stationInfo = netIntel ? netIntel.queryNearestStation(cx, cz, 450) : null;
  const buswayNearby = netIntel ? netIntel.hasBuswayNearby(cx, cz, 28) : false;
  const roadCrossSection = solveRoadCrossSection({
    cls: frontage.cls || nearRoadNow?.cls || '',
    widthM: frontage.width ?? (nearRoadNow ? nearRoadNow.hw * 2 : 5.0),
    roadClass: src.roadClass | 0,
    isTollAdjacent: !!(tollInfo && tollInfo.edgeClearM <= 26),
    hasBuswayNearby: buswayNearby,
  }, { privateSetbackM });

  return {
    id,
    site: ctx?.siteBySource?.get(id) ?? null,
    center: [cx, cz],
    identity: {
      id,
      name: String(r.n || src.placeName || ''),
      osmName: String(r.n || ''),
      placeName: String(src.placeName || ''),
      typology: src.inferredTypName || INFERRED_TYP_NAME[src.inferredTyp] || r.typ || 'rumah',
      civicKind,
      civicKindName: CIVIC_KIND_NAME[civicKind] || 'none',
      landuse: src.inferredLuName || INFERRED_LU_NAME[src.inferredLu] || 'unknown',
      resTier: src.resTier || '',
      enrichedHeightM: src.enrichedHeightM || 0,
      isBespokeOwned: !!src.isBespokeOwned,
      isCuratedIdentity: !!src.isCuratedIdentity,
      hasOverturePlace: !!src.hasOverturePlace,
      hasOvertureHeight: !!src.hasOvertureHeight,
      hasOvertureLu: !!src.hasOvertureLu,
      placeDensityTier: src.placeDensityTier | 0,
      groupId: src.groupId | 0,
      groupKind: src.groupKind | 0,
      groupSize: src.groupSize || 1,
      groupSlot: src.groupSlot | 0,
    },
    parcel: {
      frame,
      edgeIdx: frame ? frame.edgeIdx : (src.frontEdge ?? 255),
      edgeLen: frame ? frame.l : (src.frontEdgeLen || 0),
      privateSetbackM,
      publicStripM: src.publicStripM || 0,
      roadClearM: frame ? frame.roadClearM : (src.frontClearM || 0),
      sideClearL: src.sideClearL || 0,
      sideClearR: src.sideClearR || 0,
      rearClearM: src.rearClearM || 0,
      partyWallMask: src.partyWallMask | 0,
      fenceStyle,
      fenceStyleName: FENCE_STYLE_NAME[fenceStyle] || 'none',
      isCorner: !!src.isCorner,
      isStandalone: !!src.isStandalone,
      touchRow: !!src.touchRow,
      hasBackyardPool: !!src.hasBackyardPool,
      frontAccess: src.frontAccess,
      frontConfidence: src.frontConfidence ?? 0,
      trustedStreetFront: !!frontage.roadId,
      vehicleAccess,
    },
    road: {
      frontage,
      name: String(src.roadName || ''),
      roadClass: src.roadClass | 0,
      isCommercialStreet: !!src.isCommercialStreet,
      isResidentialBlock: !!src.isResidentialBlock,
      junctionDistM: src.junctionDistM ?? 255,
      isDeadEndStreet: !!src.isDeadEndStreet,
      crossSection: roadCrossSection,
      isRoadClear,
      isSpanRoadClear,
      nearestGroundRoad,
    },
    network: {
      toll: tollInfo,
      rail: railInfo,
      station: stationInfo,
      hasBuswayNearby: buswayNearby,
      isUnderViaduct: !!(tollInfo?.isUnderViaduct || railInfo?.isUnderRailViaduct),
      isTodZone: !!stationInfo?.isTodZone,
    },
    env: {
      district,
      districtProfile,
      isElite,
      allowsInformalClutter: informalClutter,
      allowedSidewalkSpecies: privateSetbackM >= 5.0 ? PARK_ONLY_WIDE_SPECIES : SIDEWALK_SAFE_SPECIES,
      claimApron,
    },
    realWorld: {
      retail: r.retail || null,
      effectiveName: String(r.n || src.placeName || ''),
      civic: resolveRealWorldCivic(String(r.n || src.placeName || ''), civicKind),
      multiTenantHub: resolveMultiTenantHub(String(r.n || src.placeName || ''), {
        isLargeMallHint: (src.placeDensityTier | 0) >= 2 && (r.h || src.enrichedHeightM || 4) >= 8.0,
        district,
      }),
      editMap: AGENT_EDIT_MAP,
    },
  };
}

/**
 * Query SiteContexts for every building inside an XZ bounding box `{ x0, z0, x1, z1 }`.
 */
export function queryZoneSiteContexts(ctx, bounds, opts = {}) {
  const { x0, z0, x1, z1 } = bounds;
  const list = opts.buildings || ctx?.MODB || [];
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const B = list[i];
    const c = B?.c || (B?.ring ? ringCentroidSimple(B.ring) : null);
    if (!c) continue;
    if (c[0] < x0 || c[0] > x1 || c[1] < z0 || c[1] > z1) continue;
    const sc = getBuildingSiteContext(ctx, B, opts);
    if (sc) out.push(sc);
  }
  return out;
}
