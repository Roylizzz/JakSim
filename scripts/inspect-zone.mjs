#!/usr/bin/env node
import fs from 'node:fs';
import zlib from 'node:zlib';
import { buildOwnershipIndex, describeBuilding } from './lib/ownership-index.mjs';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';
import { assessStreetEdge } from '../src/world/arch/site-context.js';
import { ringSignedArea } from '../src/world/arch/tectonic-kernel.js';
import {
  CIVIC_KIND_NAME,
  DISTRICT_ID_LIST,
  DISTRICT_DISPLAY_NAME,
  FENCE_STYLE_NAME,
  FRONT_ACCESS,
  GROUP_KIND,
} from '../src/world/buildings/civic-taxonomy.js';
import { getDistrictArchitectureProfile } from '../src/world/buildings/regional-grammars/jakarta-districts.js';
import {
  BRAND_ATLAS_LOGO_MAP,
  resolveRealWorldCivic,
  resolveMultiTenantHub,
  AGENT_EDIT_MAP,
} from '../src/world/arch/realworld-registry.js';
import {
  createNetworkInterconnectIndex,
  solveRoadCrossSection,
} from '../src/world/arch/network-interconnect.js';

const USAGE = `Jakarta Urban Intelligence Zone & Building Dossier CLI (JKP7 + Ownership + RoadIntel + Overture).

Usage:
  node scripts/inspect-zone.mjs --id <osm-id>               Full building, parcel, road & neighbor dossier
  node scripts/inspect-zone.mjs --street "<name substring>" Corridor layout sorted along street
  node scripts/inspect-zone.mjs --district <district_id>    Regional zone audit (bespoke, Overture, clusters, parks)
  node scripts/inspect-zone.mjs --bbox x0,z0,x1,z1          Arbitrary XZ meter bounding box dossier
  Add --json for machine-readable output.
`;

const GROUP_KIND_NAME = ['single', 'ruko_strip', 'civic_compound', 'kampung_row', 'tower_complex', 'townhouse_cluster', 'estate_komplek'];
const ACCESS_NAME = ['none', 'vehicle', 'ped_only'];

function parseArgs(argv) {
  const out = { json: false, id: null, street: null, district: null, bbox: null, limit: 25 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') out.json = true;
    else if (a === '--id') out.id = argv[++i];
    else if (a === '--street') out.street = argv[++i];
    else if (a === '--district') out.district = argv[++i];
    else if (a === '--bbox') out.bbox = argv[++i];
    else if (a === '--limit') out.limit = Math.max(5, parseInt(argv[++i], 10) || 25);
    else if (a === '--help' || a === '-h') { console.log(USAGE); process.exit(0); }
  }
  return out;
}

function areaAbs(ring) {
  let a = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) * 0.5;
}

function loadWorld() {
  const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/compiled/world.json.gz')));
  const Qd = raw[0].q;
  const meta = JSON.parse(fs.readFileSync('public/compiled/parcels-meta.json', 'utf8'));
  const pBuf = zlib.gunzipSync(fs.readFileSync('public/compiled/parcels.bin.gz'));
  const ab = pBuf.buffer.slice(pBuf.byteOffset, pBuf.byteOffset + pBuf.byteLength);
  const store = new ParcelStore(ab, meta.parcels.count, meta.parcels.stride);

  let overtureById = {};
  if (fs.existsSync('public/data/overture-enrichment.json.gz')) {
    try {
      overtureById = JSON.parse(zlib.gunzipSync(fs.readFileSync('public/data/overture-enrichment.json.gz')).toString('utf8')).byId || {};
    } catch (_) {}
  }

  const ownIdx = buildOwnershipIndex();
  const bldgs = [];
  const bldgById = new Map();
  const roads = [];
  const rails = [];
  const stations = [];
  const areas = [];

  for (let i = 1; i < raw.length; i++) {
    const r = raw[i];
    if (r.k === 'b' && r.r?.[0]?.length >= 6) {
      const flat = r.r[0];
      const ring = [];
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k + 1 < flat.length; k += 2) {
        const px = flat[k] * Qd, pz = flat[k + 1] * Qd;
        ring.push([px, pz]);
        if (px < x0) x0 = px; if (px > x1) x1 = px;
        if (pz < z0) z0 = pz; if (pz > z1) z1 = pz;
      }
      const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
      if (ringSignedArea(ring)<0) ring.reverse();
      const item = { id: String(r.id), r, ring, cx, cz, x0, x1, z0, z1, A: areaAbs(ring) };
      bldgs.push(item);
      if (!bldgById.has(item.id)) bldgById.set(item.id, item);
      if (r.t === 'train_station' || (/\bstasiun\b|\bmrt\b|\blrt\b/i.test(r.n || '') && !/stasiun\s*pompa|pom\s*bensin|spbu|gas\s*station|tvri|radio/i.test(r.n || ''))) {
        stations.push({ id: item.id, name: r.n || 'Stasiun', cx, cz });
      }
    } else if (r.k === 'r' && r.p?.length >= 4) {
      const pts = [];
      for (let k = 0; k + 1 < r.p.length; k += 2) pts.push([r.p[k] * Qd, r.p[k + 1] * Qd]);
      roads.push({ id: r.id, c: r.c || '', w: r.w, y: r.y || 0, underpass:r.underpass, n: r.n || '', pts });
    } else if (r.k === 'l' && r.p?.length >= 4) {
      const pts = [];
      for (let k = 0; k + 1 < r.p.length; k += 2) pts.push([r.p[k] * Qd, r.p[k + 1] * Qd]);
      rails.push({ id: r.id, y: r.y || 0, n: r.n || '', pts });
    } else if (r.k === 'a' && (r.t === 'pi' || r.t === 'pk' || r.t === 'gd') && r.r?.[0]?.length >= 6) {
      const flat = r.r[0];
      let sx = 0, sz = 0, cnt = flat.length >> 1;
      const ring = [];
      for (let k = 0; k + 1 < flat.length; k += 2) {
        const px = flat[k] * Qd, pz = flat[k + 1] * Qd;
        sx += px; sz += pz; ring.push([px, pz]);
      }
      areas.push({ id: String(r.id), t: r.t, n: r.n || '', cx: sx / cnt, cz: sz / cnt, A: Math.round(areaAbs(ring)) });
    }
  }
  const roadIntel = createRoadCorridorIndex(roads.filter(r=>!r.y && !r.underpass));
  const netIntel = createNetworkInterconnectIndex(roads, rails, stations);
  return { meta, store, overtureById, ownIdx, bldgs, bldgById, roads, rails, stations, areas, roadIntel, netIntel };
}

function summarizeBuilding(item, world) {
  const rec = world.store.readInto(item.id, {}) || {};
  const own = describeBuilding(world.ownIdx, item.id);
  const ov = world.overtureById[item.id] || null;
  const nearRd = world.roadIntel.queryGroundRoad(item.cx, item.cz, { maxDist: 36 });
  const frontage = assessStreetEdge(item.ring,rec,world.roadIntel);
  const tollInfo = world.netIntel.queryTollCorridor(item.cx, item.cz, 90);
  const railInfo = world.netIntel.queryRailCorridor(item.cx, item.cz, 140);
  const stationInfo = world.netIntel.queryNearestStation(item.cx, item.cz, 450);
  const buswayNearby = world.netIntel.hasBuswayNearby(item.cx, item.cz, 28);
  const privSetbackM = Number(Math.max(0, (rec.frontClearM || 0) - (rec.publicStripM || 0)).toFixed(2));
  const roadCrossSection = solveRoadCrossSection({
    cls: frontage.cls || nearRd?.cls || '',
    widthM: frontage.width ?? (nearRd ? nearRd.hw * 2 : 5.0),
    roadClass: rec.roadClass || 0,
    isTollAdjacent: !!(tollInfo && tollInfo.edgeClearM <= 26),
    hasBuswayNearby: buswayNearby,
  }, { privateSetbackM: privSetbackM });
  const distId = DISTRICT_ID_LIST[rec.districtId] || 'general_urban';
  const ownerFiles = [...new Set([...(own.registrations || []), ...(own.identity || [])].map(r => r.file))];
  const effectiveName = String(item.r.n || rec.placeName || ov?.n || '').trim();
  const rwCivic = resolveRealWorldCivic(effectiveName, rec.civicKind || 0);
  const rwHub = resolveMultiTenantHub(effectiveName, {
    isLargeMallHint: ((ov?.pc || 0) >= 5 || item.A >= 1400) && (rec.inferredTypName === 'komersial' || rec.inferredTypName === 'kantor'),
    district: distId,
  });
  const logoExists = (lid) => !!(lid && fs.existsSync(`public/logos/${lid}.png`));
  return {
    id: item.id,
    center: [Math.round(item.cx), Math.round(item.cz)],
    areaM2: Math.round(item.A),
    osmName: item.r.n || '',
    placeName: rec.placeName || '',
    effectiveName,
    osmType: item.r.t || '',
    inferredTyp: rec.inferredTypName || 'unknown',
    inferredLu: rec.inferredLuName || 'unknown',
    civicKind: CIVIC_KIND_NAME[rec.civicKind || 0] || 'none',
    resTier: rec.resTier || '',
    heightM: Number(((rec.hasOvertureHeight && rec.enrichedHeightM > 0 && item.r.hs !== 0) ? rec.enrichedHeightM : (item.r.h || 4)).toFixed(1)),
    heightSource: item.r.hs === 0 ? 'osm_real' : (rec.hasOvertureHeight ? 'overture_enriched' : 'estimated'),
    isBespokeOwned: !!rec.isBespokeOwned,
    ownerModules: ownerFiles,
    overture: ov ? { name: ov.n || '', brand: ov.br || '', category: ov.cat || '', placeCount: ov.pc || 0, tenants: ov.tn || [], confidence: ov.cf || 0, ovHeight: ov.h || 0, ovFloors: ov.fl || 0 } : null,
    realWorld: {
      civic: rwCivic ? { ...rwCivic, logoReady: logoExists(rwCivic.logoId) } : null,
      multiTenantHub: rwHub ? {
        id: rwHub.id,
        inferred: !!rwHub.inferred,
        cinema: rwHub.cinema != null ? (BRAND_ATLAS_LOGO_MAP[rwHub.cinema]?.displayName || `slot:${rwHub.cinema}`) : null,
        tenants: rwHub.tenants.map(tid => BRAND_ATLAS_LOGO_MAP[tid]?.displayName || `slot:${tid}`),
      } : null,
    },
    district: distId,
    districtLabel: DISTRICT_DISPLAY_NAME[distId] || distId,
    parcel: {
      frontEdge: rec.frontEdge,
      secondEdge: rec.secondEdge === 255 ? null : rec.secondEdge,
      roadClearM: Number((rec.frontClearM || 0).toFixed(2)),
      publicStripM: Number((rec.publicStripM || 0).toFixed(2)),
      privateSetbackM: Number(Math.max(0, (rec.frontClearM || 0) - (rec.publicStripM || 0)).toFixed(2)),
      sideClearL: Number((rec.sideClearL || 0).toFixed(1)),
      sideClearR: Number((rec.sideClearR || 0).toFixed(1)),
      rearClearM: Number((rec.rearClearM || 0).toFixed(1)),
      partyWallMaskHex: '0x' + ((rec.partyWallMask || 0).toString(16)),
      fenceStyle: FENCE_STYLE_NAME[rec.fenceStyle || 0] || 'none',
      groupKind: GROUP_KIND_NAME[rec.groupKind || 0] || 'single',
      groupId: rec.groupId || 0,
      groupSize: rec.groupSize || 1,
      frontAccess: ACCESS_NAME[rec.frontAccess ?? 0] || 'none',
      frontConfidence: Number((rec.frontConfidence || 0).toFixed(2)),
    },
    road: {
      frontage,
      streetName: rec.roadName || '',
      roadClass: rec.roadClass || 0,
      junctionDistM: rec.junctionDistM ?? 255,
      isDeadEnd: !!rec.isDeadEndStreet,
      isCommercialStreet: !!rec.isCommercialStreet,
      nearestGroundClass: nearRd ? nearRd.cls : null,
      nearestGroundWidthM: nearRd ? Number((nearRd.hw * 2).toFixed(1)) : null,
      nearestEdgeClearM: nearRd ? Number(nearRd.edgeClearance.toFixed(2)) : null,
      crossSection: roadCrossSection,
    },
    network: {
      toll: tollInfo,
      rail: railInfo,
      station: stationInfo,
      hasBuswayNearby: buswayNearby,
      isUnderViaduct: !!(tollInfo?.isUnderViaduct || railInfo?.isUnderRailViaduct),
      isTodZone: !!stationInfo?.isTodZone,
    },
    inspectCmd: `window.__inspectTarget(${Math.round(item.cx)}, ${Math.round(item.cz)}, 55, 'obliqueNE')`,
  };
}

function summarizeCollection(items, label, world, opts) {
  const typCounts = {}, luCounts = {}, groupCounts = {}, ownerMods = {}, civicCounts = {};
  let bespoke = 0, ovPlaces = 0, ovHeights = 0, named = 0, lowConf = 0, multiTenantHubs = 0;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  const rec = {};

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.cx < x0) x0 = it.cx; if (it.cx > x1) x1 = it.cx;
    if (it.cz < z0) z0 = it.cz; if (it.cz > z1) z1 = it.cz;
    const p = world.store.readInto(it.id, rec);
    if (!p) continue;
    typCounts[p.inferredTypName || 'unknown'] = (typCounts[p.inferredTypName || 'unknown'] || 0) + 1;
    luCounts[p.inferredLuName || 'unknown'] = (luCounts[p.inferredLuName || 'unknown'] || 0) + 1;
    const gk = GROUP_KIND_NAME[p.groupKind || 0] || 'single';
    groupCounts[gk] = (groupCounts[gk] || 0) + 1;
    if (p.civicKind > 0) {
      const ck = CIVIC_KIND_NAME[p.civicKind] || String(p.civicKind);
      civicCounts[ck] = (civicCounts[ck] || 0) + 1;
    }
    const ov = world.overtureById[it.id];
    const effN = String(it.r.n || p.placeName || ov?.n || '');
    if (resolveMultiTenantHub(effN, { isLargeMallHint: (ov?.pc || 0) >= 5 })) multiTenantHubs++;
    if (p.isBespokeOwned) {
      bespoke++;
      const own = world.ownIdx.own.get(it.id);
      if (own?.file) ownerMods[own.file] = (ownerMods[own.file] || 0) + 1;
    }
    if (p.hasOverturePlace) ovPlaces++;
    if (p.hasOvertureHeight) ovHeights++;
    if (it.r.n || p.placeName) named++;
    if (p.roadClass === 0 || p.frontConfidence < 0.45) lowConf++;
  }

  const zoneAreas = world.areas.filter(a => a.cx >= x0 - 40 && a.cx <= x1 + 40 && a.cz >= z0 - 40 && a.cz <= z1 + 40);
  const topOwners = Object.entries(ownerMods).sort((a, b) => b[1] - a[1]).slice(0, 10);

  return {
    query: label,
    parcelVersion: world.meta.version,
    totalBuildings: items.length,
    bboxXZ: items.length ? [Math.round(x0), Math.round(z0), Math.round(x1), Math.round(z1)] : null,
    coverage: {
      bespokeOwned: bespoke,
      procedural: items.length - bespoke,
      namedOrPlaceBound: named,
      overturePlacesBound: ovPlaces,
      overtureHeightsBound: ovHeights,
      multiTenantHubs,
      lowConfidenceInterior: lowConf,
    },
    typologies: typCounts,
    civicAnchors: civicCounts,
    landuse: luCounts,
    groups: groupCounts,
    topOwnerModules: Object.fromEntries(topOwners),
    amenities: {
      sportsPitches: zoneAreas.filter(a => a.t === 'pi').length,
      parksAndGardens: zoneAreas.filter(a => a.t === 'pk' || a.t === 'gd').length,
    },
    interconnectivity: items.length ? world.netIntel.summarizeZoneInterconnectivity({ x0, z0, x1, z1 }) : null,
    agentEditMap: AGENT_EDIT_MAP,
    sampleBuildings: items.slice(0, opts.limit).map(it => summarizeBuilding(it, world)),
  };
}

const args = parseArgs(process.argv.slice(2));
if (!args.id && !args.street && !args.district && !args.bbox) {
  console.log(USAGE);
  process.exit(1);
}

const world = loadWorld();

if (args.id) {
  const it = world.bldgById.get(args.id);
  if (!it) {
    console.error(`Building ID not found in jakpus.json.gz: ${args.id}`);
    process.exit(1);
  }
  const summary = summarizeBuilding(it, world);
  const nearby = world.bldgs
    .filter(o => o.id !== it.id && Math.hypot(o.cx - it.cx, o.cz - it.cz) <= 45)
    .sort((a, b) => Math.hypot(a.cx - it.cx, a.cz - it.cz) - Math.hypot(b.cx - it.cx, b.cz - it.cz))
    .slice(0, 8)
    .map(o => {
      const pr = world.store.readInto(o.id, {}) || {};
      return {
        id: o.id,
        distM: Math.round(Math.hypot(o.cx - it.cx, o.cz - it.cz)),
        name: o.r.n || pr.placeName || '(unnamed)',
        typ: pr.inferredTypName || 'unknown',
        bespoke: !!pr.isBespokeOwned,
      };
    });
  const districtProfile = getDistrictArchitectureProfile(summary.district);
  const result = { ...summary, districtProfile, nearbyBuildings: nearby };
  if (args.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`=== ${result.id} | ${result.osmName || result.placeName || '(unnamed)'} ===`);
    console.log(`  District : ${result.district} (${result.districtLabel}) | Bespoke: ${result.isBespokeOwned} ${result.ownerModules.join(', ')}`);
    console.log(`  Identity : typ=${result.inferredTyp} | lu=${result.inferredLu} | civic=${result.civicKind} | h=${result.heightM}m (${result.heightSource})`);
    console.log(`  Parcel   : frontEdge=${result.parcel.frontEdge} | setback=${result.parcel.privateSetbackM}m (pubStrip=${result.parcel.publicStripM}m) | sideL/R=${result.parcel.sideClearL}/${result.parcel.sideClearR}m | rear=${result.parcel.rearClearM}m | party=${result.parcel.partyWallMaskHex} | fence=${result.parcel.fenceStyle} | group=${result.parcel.groupKind}(${result.parcel.groupSize})`);
    const f = result.road.frontage;
    console.log(`  JKP7     : "${result.road.streetName}" cls=${result.road.roadClass} access=${result.parcel.frontAccess} conf=${result.parcel.frontConfidence} juncDist=${result.road.junctionDistM}m`);
    console.log(`  Frontage : ${f.status}` + (f.roadId ?
      ` ${f.roadId} "${f.name || '(unnamed)'}" ${f.side} ${f.cls} w=${f.width}m ${f.access} driveway=${f.driveway} public=${f.publicStripM}m usable<=${f.availableDepthM.toFixed(2)}m` : ''));
    if (result.network?.toll || result.network?.rail || result.network?.station) {
      const tStr = result.network.toll ? `${result.network.toll.name}(${result.network.toll.edgeClearM}m${result.network.toll.isElevated ? ',elev' : ''})` : 'none';
      const rStr = result.network.rail ? `${result.network.rail.name}[${result.network.rail.railKind}](${result.network.rail.edgeClearM}m${result.network.rail.isElevated ? ',elev' : ''})` : 'none';
      const sStr = result.network.station ? `${result.network.station.name}(${result.network.station.distM}m${result.network.station.isTodZone ? ',TOD' : ''})` : 'none';
      console.log(`  Network  : toll=${tStr} | rail=${rStr} | station=${sStr}`);
    }
    if (result.realWorld?.civic) {
      console.log(`  Civic    : ${result.realWorld.civic.institution} | preset=${result.realWorld.civic.preset} | logo=${result.realWorld.civic.logoId} (ready=${result.realWorld.civic.logoReady}, slot=${result.realWorld.civic.atlasId})`);
    }
    if (result.realWorld?.multiTenantHub) {
      const h = result.realWorld.multiTenantHub;
      console.log(`  MallHub  : ${h.id} (inferred=${h.inferred}) | cinema=${h.cinema || 'none'} | tenants=${h.tenants.join(', ')}`);
    }
    console.log(`  Inspect  : ${result.inspectCmd}`);
    console.log(`  Nearby   : ${nearby.map(n => `${n.id}[${n.distM}m,${n.typ}${n.bespoke ? ',BESPOKE' : ''}]`).join(' | ')}`);
  }
  process.exit(0);
}

let matched = [];
let label = '';
if (args.street) {
  const q = args.street.toLowerCase();
  label = `street:${args.street}`;
  const rec = {};
  matched = world.bldgs.filter(b => {
    const p = world.store.readInto(b.id, rec);
    return p && p.roadName && p.roadName.toLowerCase().includes(q);
  });
  matched.sort((a, b) => (a.cx + a.cz) - (b.cx + b.cz));
} else if (args.district) {
  const dIdx = DISTRICT_ID_LIST.indexOf(args.district);
  if (dIdx < 0) {
    console.error(`Unknown district "${args.district}". Valid: ${DISTRICT_ID_LIST.join(', ')}`);
    process.exit(1);
  }
  label = `district:${args.district}`;
  const rec = {};
  matched = world.bldgs.filter(b => {
    const p = world.store.readInto(b.id, rec);
    return p && p.districtId === dIdx;
  });
} else if (args.bbox) {
  const [x0, z0, x1, z1] = args.bbox.split(',').map(Number);
  if (![x0, z0, x1, z1].every(Number.isFinite)) {
    console.error('Invalid --bbox. Expected x0,z0,x1,z1');
    process.exit(1);
  }
  label = `bbox:${args.bbox}`;
  matched = world.bldgs.filter(b => b.cx >= Math.min(x0, x1) && b.cx <= Math.max(x0, x1) && b.cz >= Math.min(z0, z1) && b.cz <= Math.max(z0, z1));
}

const report = summarizeCollection(matched, label, world, args);
if (args.json) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`=== Zone Dossier: ${report.query} (JKP${report.parcelVersion}) ===`);
  console.log(`  Buildings : ${report.totalBuildings} (bespoke=${report.coverage.bespokeOwned}, procedural=${report.coverage.procedural}, named/Overture=${report.coverage.namedOrPlaceBound}, ovPlaces=${report.coverage.overturePlacesBound}, multiTenantHubs=${report.coverage.multiTenantHubs})`);
  console.log(`  Typologies: ${JSON.stringify(report.typologies)}`);
  console.log(`  Civic     : ${JSON.stringify(report.civicAnchors)}`);
  console.log(`  Landuse   : ${JSON.stringify(report.landuse)}`);
  console.log(`  Groups    : ${JSON.stringify(report.groups)}`);
  console.log(`  Amenities : courts=${report.amenities.sportsPitches}, parks/gardens=${report.amenities.parksAndGardens}`);
  if (report.interconnectivity) {
    const ic = report.interconnectivity;
    const fmt = arr => arr.map(x => `${x.name}${x.connects.length ? `[${x.connects.join('/')}]` : ''}`).join(', ') || 'none';
    console.log(`  Tolls     : ${fmt(ic.tollways)}`);
    console.log(`  Rails     : ${fmt(ic.railCorridors)} | stations=${ic.stations.join(', ') || 'none'} | busway=${ic.hasBuswayCorridor}`);
    console.log(`  Arterials : ${fmt(ic.arterialCorridors.slice(0, 6))}`);
  }
  console.log(`  Top Owners: ${JSON.stringify(report.topOwnerModules)}`);
  console.log(`  Edit Map  : logos/malls -> realworld-registry.js | civic -> jakarta-civic-kits.js | props -> arch-primitives.js | parcels -> parcel-composer.js`);
}
