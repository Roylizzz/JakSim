import {
  CIVIC_KIND_NAME,
  FENCE_STYLE_NAME,
  INFERRED_TYP_NAME,
  INFERRED_LU_NAME,
  DISTRICT_ID_LIST,
} from '../buildings/civic-taxonomy.js';
import {
  resolveJakartaDistrict,
  getDistrictArchitectureProfile,
  isEliteResidentialDistrict,
  allowsInformalStreetClutter,
} from '../buildings/regional-grammars/jakarta-districts.js';
import { solveParcelFrame } from '../buildings/parcel-composer.js';
import { getRoadCorridorIntel } from '../road-corridor-intel.js';
import { registerParcelExclusion } from './parcel-ledger.js';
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

  const claimApron = (pad = 0.25, kind = 'bespoke_apron') => {
    if (!ctx || !frame || privateSetbackM < 0.8 || frame.l < 2.0) return false;
    const d = Math.min(8.5, Math.max(0.8, privateSetbackM - 0.15));
    const [acx, acz] = frame.P(frame.l * 0.5, d * 0.5);
    registerParcelExclusion(ctx, acx, acz, frame.l * 0.5 + pad, d * 0.5 + pad, frame.ang, kind);
    return true;
  };

  const nearRoadNow = nearestGroundRoad(cx, cz, 32);
  const tollInfo = netIntel ? netIntel.queryTollCorridor(cx, cz, 90) : null;
  const railInfo = netIntel ? netIntel.queryRailCorridor(cx, cz, 140) : null;
  const stationInfo = netIntel ? netIntel.queryNearestStation(cx, cz, 450) : null;
  const buswayNearby = netIntel ? netIntel.hasBuswayNearby(cx, cz, 28) : false;
  const roadCrossSection = solveRoadCrossSection({
    cls: nearRoadNow?.cls || '',
    widthM: nearRoadNow ? nearRoadNow.hw * 2 : 5.0,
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
      trustedStreetFront: frame ? frame.trustedStreetFront : (src.roadClass > 0 && (src.frontConfidence ?? 0) >= 0.45),
      vehicleAccess: frame ? frame.vehicleAccess : (src.frontAccess === 1),
    },
    road: {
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
