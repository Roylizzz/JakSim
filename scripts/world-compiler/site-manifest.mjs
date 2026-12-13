import { readFileSync } from 'node:fs';
import Ajv from 'ajv';
import { difference, intersection, union } from 'polyclip-ts';
import { describeBuilding } from '../lib/ownership-index.mjs';
import { ParcelOccupancyLedger } from '../../src/world/arch/parcel-ledger.js';
import { validateComplexContract } from '../../src/world/arch/spatial-contract.js';
import { lookupRealWorldLogoForSlot } from '../../src/world/arch/realworld-registry.js';
import { pointInRing, distToRingBoundary, ringSignedArea } from '../../src/world/arch/tectonic-kernel.js';
import { createRoadCorridorIndex } from '../../src/world/road-corridor-intel.js';
import { APRON_EDGE_GAP_M, APRON_MAX_DEPTH_M } from '../../src/world/arch/parcel-apron.js';
import { solveRoadCrossSection } from '../../src/world/arch/network-interconnect.js';

const schema = JSON.parse(readFileSync(new URL('../../sites/site.schema.json', import.meta.url)));
const check = new Ajv().compile(schema);
const parents = {
  city: [null], district: ['city'], corridor: ['district'], site: ['corridor'],
  structure: ['site'], floor: ['structure'], space: ['floor','site'], entrance: ['structure','site'],
  network: ['corridor'], business: [null], brand: [null], venue: ['site'],
  asset: ['structure','space','floor','site'],
};
const endpoints = {
  occupies: ['venue','space'], identifies: ['brand','venue'], operates: ['business','venue'],
  connectedTo: ['entrance','network'], displays: ['asset','brand'], supportedBy: ['structure','floor'],
  faces: ['structure','network'], accessedFrom: ['space','entrance'],
  attachedTo: ['structure','structure'],
};
const spatial = new Set(['structure','floor','space','network','site','entrance','asset']);
const eps = 1e-6;
const entries = obj => Object.entries(obj).sort(([a],[b]) => a < b ? -1 : a > b ? 1 : 0);
const area = ring => Math.abs(ringSignedArea(ring));
const inside = ([x,z], polygons) => polygons.some(([outer,...holes]) =>
  (pointInRing(x,z,outer) || distToRingBoundary(x,z,outer) < eps) &&
  !holes.some(h => pointInRing(x,z,h) || distToRingBoundary(x,z,h) < eps));

function reject(m, id, stage, message, source) {
  const e = m?.entities?.[id];
  const diagnostic = { site: m?.site ?? '?', entity: id, stage,
    source: source || e?.geometry || m?.evidence?.[e?.proof]?.source || 'manifest', message };
  throw Object.assign(new Error(JSON.stringify(diagnostic)), { diagnostic });
}

// Runtime rings are open, with one exterior per record. The canonical compiler
// already repairs raw OSM. Reject invalid edits here rather than silently clipping.
function validatePolygons(m, id, polygons) {
  const bad = reason => reject(m, id, 'geometry', reason);
  let expected = 0;
  for (const [outer,...holes] of polygons) {
    for (const ring of [outer,...holes]) {
      if (ring.length < 3 || new Set(ring.map(p => p.join(','))).size !== ring.length ||
          !ring.every(p => p.every(Number.isFinite)) || area(ring) < eps) bad('degenerate ring');
      const simple = union([ring]);
      if (simple.length !== 1 || simple[0].length !== 1 || Math.abs(area(simple[0][0]) - area(ring)) > eps)
        bad('self-intersecting ring');
    }
    for (const hole of holes) if (difference([hole],[outer]).length) bad('hole outside exterior');
    expected += area(outer) - holes.reduce((n,h) => n + area(h), 0);
  }
  const merged = union(polygons);
  const actual = merged.reduce((n,[r,...holes]) => n + area(r) - holes.reduce((a,h) => a + area(h), 0), 0);
  if (expected <= 0 || Math.abs(actual - expected) > eps) bad('overlapping polygons or holes');
}

export function normalizeSite(m, world, ownership) {
  if (!check(m)) {
    const err = check.errors[0];
    reject(m, err.instancePath.split('/')[2] || 'root', 'schema', `${err.instancePath}: ${err.message}`);
  }
  const { entities: nodes, evidence, relations, zones = {} } = m;
  const list = entries(nodes);
  const of = type => list.filter(([,e]) => e.type === type);
  const fail = (id, reason) => reject(m,id,'graph',reason);
  const proof = (id,key) => {
    if (!Object.hasOwn(evidence,key)) fail(id, `missing evidence ${key}`);
    return evidence[key].state;
  };
  for (const [key,e] of entries(evidence)) {
    if ((e.state === 'unknown') !== (e.confidence === 0)) fail(key,'invalid evidence confidence');
  }
  if (nodes[m.site]?.type !== 'site' || of('site').length !== 1) fail(m.site,'expected one site root');
  for (const [id,e] of list) {
    if (!parents[e.type].includes(e.parent === null ? null : nodes[e.parent]?.type) ||
        (e.type === 'site' && id !== m.site)) fail(id,'invalid parent');
    proof(id,e.proof);
    for (const [field,key] of entries(e.fields || {})) {
      if (!Object.hasOwn(e,field)) fail(id,`missing field ${field}`);
      proof(id,key);
    }
  }
  const edges = new Set();
  for (const r of relations) {
    const a = nodes[r.from], b = nodes[r.to], pair = endpoints[r.type];
    const key = `${r.from}/${r.type}/${r.to}`;
    if (!a || !b || r.from === r.to || edges.has(key) ||
        (pair ? a.type !== pair[0] || b.type !== pair[1] : !spatial.has(a.type) || !spatial.has(b.type)))
      fail(r.from,`invalid edge ${key}`);
    edges.add(key);
    if (proof(r.from,r.proof) === 'unknown') fail(r.from,'unsupported relationship');
  }
  const links = (from,type) => relations.filter(r => r.from === from && r.type === type);
  const structures = of('structure');
  if (!structures.length) fail(m.site,'missing structures');
  const refs = new Map(), geometry = new Map(), sources = [];
  for (const [id,z] of entries(zones)) {
    if (proof(id,z.proof) === 'unknown') fail(id,'unsupported zone');
    validatePolygons(m,id,z.polygons);
    geometry.set(id,z.polygons);
  }
  if (m.boundary !== null && !geometry.has(m.boundary)) fail(m.site,'boundary requires separate zone');
  for (const [id,e] of [...structures,...of('network')]) {
    if (!e.geometry || refs.has(e.geometry) || geometry.has(e.geometry)) fail(id,'missing or duplicate source owner');
    if (proof(id,e.fields?.geometry ?? e.proof) === 'unknown') fail(id,'unsupported geometry');
    refs.set(e.geometry,id);
  }
  const q = world[0]?.q;
  if (!(Number.isFinite(q) && q > 0)) reject(m,m.site,'normalize','missing atlas scale');
  const decode = (flat,id) => {
    if (!Array.isArray(flat) || flat.length < 4 || flat.length % 2 || !flat.every(Number.isSafeInteger))
      reject(m,id,'normalize','malformed quantized coordinates');
    return Array.from({length:flat.length/2}, (_,i) => [flat[i*2]*q,flat[i*2+1]*q]);
  };
  for (const row of world) {
    // The atlas can retain the original ID on just one clipped piece. The v1
    // builder must not accept that piece as if it covered the whole source.
    if (row.mp && row.mp !== row.id && refs.has(row.mp))
      reject(m,refs.get(row.mp),'normalize',`split source requires explicit piece binding: ${row.id}`);
    const id = refs.get(row.id);
    if (!id) continue;
    const road = nodes[id].type === 'network';
    if (geometry.has(row.id) || (road ? row.k !== 'r' : !['p','b'].includes(row.k) || !row.r?.length))
      reject(m,id,'normalize','duplicate or wrong source type');
    if (road) {
      if (!(Number.isFinite(row.w) && row.w > 0) || !Number.isFinite(row.y ?? 0))
        reject(m,id,'normalize','invalid road width or elevation');
      geometry.set(row.id,{ line:decode(row.p,id), y:row.y ?? 0, width:row.w, kind:row.c });
    } else {
      const polygons = [row.r.map(r => decode(r,id))];
      validatePolygons(m,id,polygons);
      geometry.set(row.id,polygons);
      if (ownership) {
        const d = describeBuilding(ownership,row.id);
        if (!d.own || d.identity.length !== 1 || d.registrations.length !== 1)
          reject(m,id,'ownership','expected one bespoke identity and builder');
      }
    }
    sources.push({ id, ref:row.id, kind:row.k, parent:row.pid ?? null, atlasHeight:row.h ?? null,
      heightSource:row.heightSource ?? row.hs ?? null, modelTop:road ? null : nodes[id].elevation + nodes[id].height });
  }
  for (const [id,e] of list) if (e.geometry && !geometry.has(e.geometry)) reject(m,id,'normalize','missing source');
  const shape = e => geometry.get(e.geometry);
  for (const r of relations) {
    const a = nodes[r.from], b = nodes[r.to];
    if (r.type === 'above' && a.elevation != null && b.elevation != null && a.elevation <= b.elevation)
      fail(r.from,'inverted above relation');
    if (!Array.isArray(shape(a)) || !Array.isArray(shape(b))) continue;
    if (r.type === 'within' && difference(shape(a),shape(b)).length) fail(r.from,'outside enclosing geometry');
    if (r.type === 'overlaps' && !intersection(shape(a),shape(b)).length) fail(r.from,'missing overlap');
  }
  const floorKeys = new Set();
  for (const [id,e] of structures) {
    if (e.elevation == null || !e.height || !e.roof || proof(id,e.proof) === 'unknown' ||
        proof(id,e.fields?.height ?? e.proof) === 'unknown') fail(id,'invalid vertical interval or roof');
    for (const fid of e.roof) {
      const floor = nodes[fid];
      if (floor?.type !== 'floor' || floor.parent !== id || !floor.tags.includes('roof') ||
          floor.elevation == null || proof(fid,floor.proof) === 'unknown') fail(id,'invalid roof program');
    }
    if (m.boundary && difference(shape(e),geometry.get(m.boundary)).length) fail(id,'outside site boundary');
  }
  for (const [id,e] of of('floor')) {
    const parent = nodes[e.parent], key = `${e.parent}/${e.index}`;
    if (!Number.isInteger(e.index) || floorKeys.has(key) || e.height === undefined || e.elevation === undefined ||
        (e.elevation !== null && ((e.index >= 0 && e.elevation < parent.elevation) ||
          e.elevation + (e.height ?? 0) > parent.elevation + parent.height + eps))) fail(id,'invalid or duplicate floor');
    floorKeys.add(key);
    if (e.tags.includes('roof') && !parent.roof.includes(id)) fail(id,'unowned roof');
    if (e.geometry && (!Array.isArray(shape(e)) || difference(shape(e),shape(parent)).length ||
        e.elevation == null || !e.slabThickness)) fail(id,'unsupported slab');
    if (e.openAirVoids?.length && !e.geometry) fail(id,'void without slab');
    for (const [other,b] of of('floor')) {
      if (b.parent !== e.parent || b.index <= e.index || e.elevation == null || b.elevation == null) continue;
      if (b.elevation <= e.elevation || b.elevation < e.elevation + (e.height ?? 0) - eps) fail(other,'inverted or overlapping floor');
    }
  }
  for (const [id,e] of structures) {
    const levels = [], openAirVoids = [];
    for (const [fid,floor] of of('floor')) {
      if (floor.parent !== id || !floor.geometry) continue;
      shape(floor).forEach(([outerRing,...voids],i) => levels.push({
        id:`${fid}:${i}`, elevation:floor.elevation, slabThickness:floor.slabThickness, outerRing, voids,
      }));
      for (const key of floor.openAirVoids ?? []) {
        const zone = zones[key]?.polygons;
        if (!zone || difference(zone,shape(e)).length || intersection(zone,shape(floor)).length)
          fail(fid,'invalid open-air void');
        for (const [ring,...holes] of zone) {
          if (holes.length) fail(fid,'void must be a simple ring');
          openAirVoids.push({id:key,ring,minY:floor.elevation});
        }
      }
    }
    const {errors} = validateComplexContract({levels,openAirVoids});
    if (errors.length) reject(m,id,'spatial-contract',errors[0].message);
    for (const edge of links(id,'supportedBy')) {
      const floor = nodes[edge.to];
      if (floor.parent === id || !floor.geometry || floor.elevation == null ||
          Math.abs(e.elevation - floor.elevation) > eps || difference(shape(e),shape(floor)).length)
        fail(id,'unsupported tower');
    }
    for (const [other,b] of structures) {
      if (id >= other || e.elevation >= b.elevation+b.height || b.elevation >= e.elevation+e.height ||
          !intersection(shape(e),shape(b)).length) continue;
      // The deck is embedded in the podium cap, not a second ground-level building.
      const supported = (a,host) => links(a,'supportedBy').some(r =>
        nodes[r.to].parent === host && nodes[host].elevation + nodes[host].height - nodes[a].elevation <= .15);
      if (!supported(id,other) && !supported(other,id)) fail(id,`unexplained overlap with ${other}`);
    }
  }
  for (const [id,e] of of('entrance')) {
    const host = nodes[e.parent], linksTo = links(id,'connectedTo');
    if (!e.anchor || !linksTo.length || (host.type === 'structure' && !inside(e.anchor,shape(host)))) fail(id,'unanchored entrance');
    const [x,z] = e.anchor;
    for (const edge of linksTo) {
      const road = shape(nodes[edge.to]);
      // Test each segment, never close an open street with a fictitious last-to-first edge.
      if (Math.abs(road.y - (e.elevation ?? 0)) > .5 || !road.line.some((p,i) =>
        i && distToRingBoundary(x,z,[road.line[i-1],p]) <= road.width/2)) fail(id,'disconnected access');
    }
  }
  for (const [id,e] of of('space')) {
    if (typeof e.outdoor !== 'boolean') fail(id,'missing exposure');
    if (!e.outdoor) continue;
    const floor = nodes[e.parent], support = floor.type === 'site' ? geometry.get(m.boundary) : shape(floor);
    if (!Array.isArray(support) || !Array.isArray(shape(e)) || !e.anchor || !inside(e.anchor,shape(e)) ||
        difference(shape(e),support).length || (floor.type === 'floor' && floor.elevation == null))
      fail(id,'outdoor area outside support');
    for (const [other,b] of structures) if (other !== floor.parent &&
      b.elevation <= (floor.elevation ?? 0) && b.elevation+b.height > (floor.elevation ?? 0) &&
      intersection(shape(e),shape(b)).length) fail(id,`outdoor area inside ${other}`);
  }
  for (const [id,e] of of('venue')) {
    if (!e.name || proof(id,e.proof) !== 'verified' || proof(id,e.fields?.name ?? e.proof) !== 'verified' ||
        !links(id,'occupies').length) fail(id,'unverified or unplaced venue');
  }
  const reservations = new Map(), signs = {};
  for (const [id,e] of of('asset')) {
    const host = nodes[e.parent];
    if (proof(id,e.proof) === 'unknown') fail(id,'unsupported asset');
    if (e.kit === 'frontage.v1') {
      const faces = links(e.parent,'faces');
      const family = e.tags[0]==='wide' ? 'commercial' : e.tags[0]==='strip' ? 'ruko' : 'house';
      if (host.type !== 'structure' || faces.length !== 1 || !e.anchor || e.elevation !== host.elevation ||
          !(e.width >= 2.95 && e.width <= 17.6 && e.depth >= .85 && e.depth <= APRON_MAX_DEPTH_M[family]) ||
          e.tags.length !== 1 || !['row','cluster','estate','house','strip','wide'].includes(e.tags[0]) ||
          reservations.has(e.parent)) fail(id,'invalid or duplicate frontage');
      const [x,z] = e.anchor, road = shape(nodes[faces[0].to]);
      const index = createRoadCorridorIndex([{id:'road',pts:road.line,w:road.width,c:road.kind,y:road.y}]);
      const hit = index.queryGroundRoad(x,z,{maxDist:24,driveOnly:false});
      const ring = shape(host)[0][0], sign = Math.sign(ringSignedArea(ring));
      const {sidewalkW}=solveRoadCrossSection({cls:road.kind,widthM:road.width});
      if (!hit || hit.isHighway || Math.abs(road.y-e.elevation)>.5 ||
          hit.edgeClearance+eps < e.depth+sidewalkW+APRON_EDGE_GAP_M || !ring.some(([ax,az],i) => {
        const [bx,bz] = ring[(i+1)%ring.length], len = Math.hypot(bx-ax,bz-az);
        return Math.hypot((ax+bx)/2-x,(az+bz)/2-z)<eps && len >= e.width+.49 &&
          sign*((bz-az)*hit.nx-(bx-ax)*hit.nz) <= -.8*len;
      })) fail(id,'frontage detached or not facing ground street');
      reservations.set(e.parent,true);
    } else if (e.kit === 'channel.v1') {
      const display = links(id,'displays'), brand = nodes[display[0]?.to];
      const logo = lookupRealWorldLogoForSlot(brand?.slot);
      const matches = brand && links(display[0].to,'identifies').some(r =>
        proof(id,r.proof) === 'verified' && links(r.to,'occupies').some(o =>
          nodes[nodes[o.to].parent].parent === e.parent && proof(id,o.proof) === 'verified'));
      if (host.type !== 'structure' || display.length !== 1 || !matches || logo?.logoId !== display[0].to ||
          logo?.signRenderMode !== '3d_channel_letters' || proof(id,brand.proof) !== 'verified' ||
          e.elevation == null || e.elevation < host.elevation || e.elevation >= host.elevation + host.height)
        fail(id,'sign incompatible with brand, host or elevation');
      signs[id] = { slot:brand.slot, text:logo.text3D, y:e.elevation };
    } else if (['pp.planter.v1','pp.basin.v1'].includes(e.kit)) {
      if (!host.outdoor || !host.tags.includes('outdoor.pool.residence') || !nodes[host.parent].tags.includes('roof') ||
          !['verified','observed'].includes(proof(id,host.proof))) fail(id,'unsupported roof facility');
      if (e.kit === 'pp.basin.v1') continue;
      if (!e.anchor || !e.width || !e.depth) fail(id,'missing planter dimensions');
      const [x,z] = e.anchor, x0=x-e.width/2, x1=x+e.width/2, z0=z-e.depth/2, z1=z+e.depth/2;
      if (!reservations.has(e.parent)) reservations.set(e.parent,new ParcelOccupancyLedger());
      if (difference([[[x0,z0],[x1,z0],[x1,z1],[x0,z1]]],shape(host)).length ||
          !reservations.get(e.parent).tryReserve(x0,x1,z0,z1,id)) fail(id,'planter outside zone or occupied');
    } else fail(id,`unknown asset kit ${e.kit}`);
  }
  return { geometry, sources, signs, structures };
}
