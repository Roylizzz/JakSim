import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { intersection } from 'polyclip-ts';
import { buildOwnershipIndex } from './lib/ownership-index.mjs';
import { normalizeSite } from './world-compiler/site-manifest.mjs';
import { ringSignedArea } from '../src/world/arch/tectonic-kernel.js';
import { WorldSurfaceOwnershipIndex } from '../src/world/arch/parcel-ledger.js';
import { assessStreetEdge } from '../src/world/arch/site-context.js';
import { parcelApronStrips } from '../src/world/arch/parcel-apron.js';
import { DISTRICT_ID_LIST, GROUP_KIND as G, FRONT_ACCESS } from '../src/world/buildings/civic-taxonomy.js';
import { solveParcelFrame } from '../src/world/buildings/parcel-composer.js';
import { FRONTAGES } from '../src/world/buildings/site-frontage.js';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import { createRoadCorridorIndex } from '../src/world/road-corridor-intel.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const config = JSON.parse(readFileSync(resolve(root,'sites/cohorts.json')));
const hash = data => createHash('sha256').update(data).digest('hex');
const increment = (obj,key) => { obj[key] = (obj[key] || 0) + 1; };
const siteId = id => `jakarta.auto.${id}`;
const profiles = Object.keys(FRONTAGES);

// A group describes a construction rhythm, not a legal property or a tenant.
export function routeSite(r,p,ambiguous = false) {
  if (r.siteRole || r.siteClip || r.retail) return 'protected';
  if (p.isBespokeOwned || p.isCuratedIdentity) return 'protected';
  if (ambiguous || r.mp || !/^w\d+$/.test(r.id) || r.r.length !== 1 || r.mh) return 'complex';
  if (p.civicKind || p.groupKind === G.CIVIC_COMPOUND) return 'civic';
  if (r.n || p.placeName || p.hasOverturePlace || r.brandHint) return 'identity';
  if (!(r.h >= 3.5 && r.h <= 16) || !/^(yes|house|residential|detached|terrace|retail|commercial)?$/.test(r.t || ''))
    return 'other';
  if (!p.roadClass || ![FRONT_ACCESS.VEHICLE,FRONT_ACCESS.PED_ONLY].includes(p.frontAccess) ||
      !(p.frontConfidence >= .6 && p.frontEdgeLen >= 3.5 && p.frontEdgeLen <= 18 &&
        p.frontClearM - p.publicStripM >= 1.25 && p.frontEdge < 16 && p.frontEdge < r.r[0].length/2) ||
      (p.partyWallMask & (1 << p.frontEdge))) return 'access';
  const home = ['rumah','kampung'].includes(p.inferredTypName);
  const retail = ['komersial','ruko'].includes(p.inferredTypName);
  if (!home && !retail) return 'other';
  if ((home && /^(retail|commercial)$/.test(r.t)) || (retail && /^(house|residential|detached|terrace)$/.test(r.t)))
    return 'conflict';
  if (p.groupKind === G.SINGLE) return home ? 'house' : 'wide';
  if (!p.groupId || p.groupSize < 2 || p.groupSlot >= p.groupSize) return 'conflict';
  if (retail && p.groupKind === G.RUKO_STRIP) return 'strip';
  if (home && p.groupKind === G.KAMPUNG_ROW) return 'row';
  if (home && p.groupKind === G.TOWNHOUSE_CLUSTER) return 'cluster';
  if (home && p.groupKind === G.ESTATE_KOMPLEK) return 'estate';
  return 'conflict';
}

function proposal(r,p,role,road,frame,depth,source) {
  const site = siteId(r.id), checked = config.checked;
  const district = DISTRICT_ID_LIST[p.districtId];
  const proof = 'model', parent = 'shell';
  const width = Math.floor((frame.l - .5)*100)/100;
  return {
    version:1,site,crs:config.crs,boundary:null,
    evidence:{
      atlas:{state:'observed',source,checked,confidence:1,claim:'Recorded atlas geometry, not surveyed ownership.'},
      model:{state:'inferred',source:`JKP7:${r.id}`,checked,confidence:p.frontConfidence,
        claim:'Frontage score only. Inferred envelope, section, shade and pedestrian threshold; no tenant or access assertion.'},
      missing:{state:'unknown',source,checked,confidence:0,claim:'Boundary, occupants, amenities and roof use.'},
    },
    entities:{
      jakarta:{type:'city',parent:null,tags:['jakarta'],proof:'atlas'},
      district:{type:'district',parent:'jakarta',tags:[district],proof},
      street:{type:'corridor',parent:'district',tags:['frontage'],proof},
      road:{type:'network',parent:'street',geometry:road.id,tags:['ground'],proof:'atlas'},
      [site]:{type:'site',parent:'street',tags:['provisional',`form.${role}`],proof},
      shell:{type:'structure',parent:site,tags:['lowrise'],geometry:r.id,fields:{geometry:'atlas'},proof,
        elevation:0,height:r.h,roof:['cap']},
      cap:{type:'floor',parent,index:Math.max(1,Math.round(r.h/(r.fl || 3.5))),height:null,elevation:r.h,
        tags:['roof','unknown'],proof},
      frontage:{type:'asset',parent,kit:'frontage.v1',tags:[role],proof,width,depth,
        anchor:frame.P(frame.l/2,0),elevation:0},
    },
    relations:[{from:'shell',type:'faces',to:'road',proof}],
  };
}

function bounds(flat,q) {
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for (let i=0;i<flat.length;i+=2) {
    const x=flat[i]*q,z=flat[i+1]*q;
    x0=Math.min(x0,x); x1=Math.max(x1,x); z0=Math.min(z0,z); z1=Math.max(z1,z);
  }
  return [x0,z0,x1,z1];
}

export function compileCohorts(suffix,ownership,queue) {
  const meta = JSON.parse(readFileSync(resolve(root,`public/compiled/parcels-meta${suffix}.json`)));
  const load = name => {
    const file = `public/compiled/${name}${suffix}.${name==='world'?'json':'bin'}.gz`;
    const bytes = readFileSync(resolve(root,file));
    if (hash(bytes)!==meta.outputs[file]) throw new Error(`jakarta.auto / ${name} / ingest: stale ${file}`);
    return gunzipSync(bytes);
  };
  const raw = JSON.parse(load('world')), q = raw[0].q, bytes = load('parcels');
  const store = new ParcelStore(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
  const windows = Object.entries(config.windows);
  if (config.version!==1 || config.crs!=='jaksim.xz.m' || !(q>0) || !windows.length ||
      windows.some(([,v])=>v.length!==4 || !v.every(Number.isFinite) || v[0]>=v[2] || v[1]>=v[3]))
    throw new Error('jakarta.auto / windows / schema: invalid sites/cohorts.json');
  const counts=new Map(), roads=new Map(), blocked=new Set(), selected=[];
  const surfaces=new WorldSurfaceOwnershipIndex(), polygons=new Map();
  function reserve(claim,rings) {
    surfaces.claim(claim);
    polygons.set(claim.surfaceId,rings);
  }
  const decode = flat => Array.from({length:flat.length/2},(_,i)=>[flat[i*2]*q,flat[i*2+1]*q]);
  for (const r of raw) {
    if (r.k==='b') counts.set(r.id,(counts.get(r.id)||0)+1);
    if (r.mp) blocked.add(r.mp);
    if (r.k==='p' && r.pid) blocked.add(r.pid);
    if (r.k==='r') {
      if (roads.has(r.id)) blocked.add(r.id);
      roads.set(r.id,r);
    }
  }
  const intel=createRoadCorridorIndex(Array.from(roads.values()).filter(r=>!r.underpass && !r.y)
    .map(r=>({...r,pts:decode(r.p)})));
  const routes={}, districts={}, groups=new Map(), widths=new Map(), seen=new Map(), pilot={}, reasons={};
  const environment={street:{},access:{},withPublicStrip:0,addressDiffers:0,addressOnUnnamedWay:0};
  let poolFlags=0,parts=0,total=0;
  const p={};
  for (const r of raw) {
    if (r.k!=='b' && r.k!=='p') continue;
    const [x0,z0,x1,z1]=bounds(r.r[0],q),x=(x0+x1)/2,z=(z0+z1)/2;
    if (!(r.mh>16) && windows.some(([,v])=>x1>=v[0]-32 && z1>=v[1]-32 && x0<=v[2]+32 && z0<=v[3]+32))
      reserve({surfaceId:`${r.k}:${r.id}:${seen.get(r.id)||0}`,owner:r.id,domain:'building_plinth',
        x0,z0,x1,z1,yMax:0},r.r.map(decode));
    if (r.k==='p') { parts++; continue; }
    const ordinal=seen.get(r.id)||0;
    if (!store.readInto(r.id,p,ordinal)) throw new Error(`${siteId(r.id)} / shell / join: missing JKP7:${r.id}#${ordinal}`);
    seen.set(r.id,ordinal+1);
    total++;
    if (p.hasBackyardPool) poolFlags++;
    if (p.groupId) groups.set(p.groupId,p.groupKind);
    const district=DISTRICT_ID_LIST[p.districtId];
    const ring=decode(r.r[0]);
    if (ringSignedArea(ring)<0) ring.reverse();
    const street=assessStreetEdge(ring,p,intel);
    increment(environment.street,street.status);
    if (street.roadId) {
      increment(environment.access,street.access);
      if (street.publicStripM>0) environment.withPublicStrip++;
      if (p.roadName && !street.name) environment.addressOnUnnamedWay++;
      else if (p.roadName && street.name!==p.roadName) environment.addressDiffers++;
    }
    const role=ownership.own.has(r.id) ? 'protected' : routeSite(r,p,counts.get(r.id)>1 || blocked.has(r.id));
    increment(routes,role);
    increment(districts[district]??={},role);
    if (p.groupId && profiles.includes(role)) {
      const key = `${p.groupId}:${role}`;
      if (!widths.has(key)) widths.set(key,[]);
      widths.get(key).push(p.frontEdgeLen-.5);
    }
    const window=windows.find(([,v])=>x>=v[0] && z>=v[1] && x<v[2] && z<v[3])?.[0];
    if (window) increment(pilot,role);
    if (queue) queue({site:siteId(r.id),entity:'shell',stage:'route',source:r.id,ordinal,district,window,role,
      typ:p.inferredTypName,typSource:p.typSource,address:p.roadName,street,group:p.groupId,confidence:p.frontConfidence,x,z});
    if (window && profiles.includes(role)) selected.push({r,role,p:{...p},ring,street});
  }
  if (total!==store.count) throw new Error(`jakarta.auto / shell / join: ${total} rows for ${store.count} JKP7 records`);
  const distance=(x,z,maxDist)=>intel.minGroundEdgeClearance(x,z,{maxDist,driveOnly:false});
  const mounts={}, samples={}, accepted={}, diagnostics=[];
  let extendedApproaches=0;
  const source = `world${suffix}.json.gz`;
  for (const list of widths.values()) list.sort((a,b)=>a-b);
  for (const {r,p,role,ring,street} of selected.sort((a,b)=>a.r.id.localeCompare(b.r.id,'en'))) {
    const reject = message => {
      increment(reasons,message);
      diagnostics.push({site:siteId(r.id),entity:'frontage',stage:'fit',source:r.id,message});
    };
    const f=solveParcelFrame({r,ring,mh:0},store,distance,{roadIntel:intel});
    if (!f?.trustedStreetFront || f.edgeIdx!==p.frontEdge) { reject('frame'); continue; }
    const apron=parcelApronStrips(ring,p.inferredTypName,p).find(s=>!s.sec && s.ax===f.a[0] && s.az===f.a[1]);
    if (!apron) { reject('no-apron'); continue; }
    const road=roads.get(street.roadId);
    if (street.status!=='facing') { reject(street.status); continue; }
    if (!road || blocked.has(road.id) || !/^w\d+$/.test(road.id)) { reject('road'); continue; }
    const maxD=Math.min(f.maxOAt(0),f.maxOAt(f.l/2),f.maxOAt(f.l),street.availableDepthM);
    const limit=Math.floor(Math.min(maxD,apron.depth)*100)/100;
    const threshold=Math.min(limit,FRONTAGES[role].depth);
    if (!(threshold>=.85)) { reject('setback'); continue; }
    // Only extend toward a modeled sidewalk. Retain the shallow threshold
    // if a neighbor or crossing street interrupts the longer approach.
    const fit=depth=>{
      const [cx,cz]=f.P(f.l/2,depth/2);
      if (intel.findGroundRoadAtFootprint(cx,cz,...f.t,f.l/2,depth/2,street.publicStripM+.2,true) ||
          !f.isSpanRoadClear(cx,cz,f.l/2,depth/2,street.publicStripM+.2)) return {error:'setback'};
      const zone=[f.P(.1,.01),f.P(f.l-.1,.01),f.P(f.l-.1,depth),f.P(.1,depth)];
      const [x0,z0,x1,z1]=bounds(zone.flat(),1);
      const claim={surfaceId:`apron:${r.id}`,owner:siteId(r.id),domain:'parcel_apron',x0,z0,x1,z1,yMax:0};
      if (surfaces.queryConflicts(claim,{minOverlapXZ:0}).some(c=>
        intersection([zone],polygons.get(c.otherSurfaceId)).length)) return {error:'occupied'};
      return {claim,zone,depth};
    };
    const extend=street.publicStripM>0 && limit>=threshold+.8 && limit>=street.availableDepthM-.5;
    let placement=fit(extend?limit:threshold);
    if (extend && placement.error) placement=fit(threshold);
    if (placement.error) { reject(placement.error); continue; }
    const {depth,claim,zone}=placement;
    const manifest=proposal(r,p,role,road,f,depth,source);
    try {
      normalizeSite(manifest,[raw[0],r,road]);
    } catch (err) {
      // Removing duplicate quantized vertices would renumber JKP7 wall indices.
      if (err.diagnostic?.stage!=='geometry') throw err;
      diagnostics.push(err.diagnostic);
      increment(reasons,'geometry');
      continue;
    }
    const a=manifest.entities.frontage;
    // Include members outside the rollout window. Cell boundaries must not change bay rhythm.
    const peers=widths.get(`${p.groupId}:${role}`);
    const median=peers?.[peers.length>>1] ?? a.width;
    const pitch=median/Math.max(1,Math.round(median/FRONTAGES[role].pitch));
    mounts[r.id]=[a.tags[0],f.edgeIdx,Math.round(a.width*100),Math.round(a.depth*100),...a.anchor,
      Math.round(pitch*100),road.id,street.access==='pedestrian-only'?FRONT_ACCESS.PED_ONLY:FRONT_ACCESS.VEHICLE];
    reserve(claim,[zone]);
    if (depth>threshold) extendedApproaches++;
    increment(accepted,role);
    samples[role]??=manifest;
  }
  const groupCounts={};
  for (const k of groups.values()) increment(groupCounts,Object.keys(G).find(key=>G[key]===k));
  const key=meta.outputs[`public/compiled/parcels${suffix}.bin.gz`];
  const world=meta.outputs[`public/compiled/${source}`];
  const report={version:1,source,key,world,total,parts,unique:seen.size,poolFlags,groupCounts,environment,routes,districts,
    candidates:profiles.reduce((n,k)=>n+(routes[k]||0),0),pilot,reasons,accepted,extendedApproaches,compiled:Object.keys(mounts).length,
    hash:hash(JSON.stringify(mounts)),diagnostics};
  return {report,samples,pack:{version:1,key,world,mounts}};
}

export function syncCohorts(ownership,check) {
  const sync=(name,data,pretty=true)=>{
    const file=resolve(root,name), text=JSON.stringify(data,null,pretty?2:0)+'\n';
    if (existsSync(file) && readFileSync(file,'utf8')===text) return;
    if (check) throw new Error(`jakarta.auto / cohort / bind: stale ${name}; run npm run compile:sites`);
    writeFileSync(file,text);
  };
  for (const variant of ['legacy','canonical']) {
    const suffix=variant==='legacy'?'':'-canonical';
    if (suffix && !existsSync(resolve(root,'public/compiled/world-canonical.json.gz'))) continue;
    const {report,pack,samples}=compileCohorts(suffix,ownership);
    sync(`src/world/buildings/site-cohorts${suffix}.json`,pack,false);
    sync(`docs/site-cohorts${suffix}.json`,report);
    if (!suffix) sync('sites/cohorts.samples.json',samples);
    console.log(`${report.source}: ${report.total} joined, ${report.candidates} candidates, ${report.compiled} pilot mounts`);
  }
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const ownership=buildOwnershipIndex(root);
  if (process.argv.includes('--queue')) {
    const suffix=process.argv.includes('--canonical')?'-canonical':'';
    const {report}=compileCohorts(suffix,ownership,item=>console.log(JSON.stringify(item)));
    for (const d of report.diagnostics) console.log(JSON.stringify(d));
  } else syncCohorts(ownership,process.argv.includes('--check'));
}
