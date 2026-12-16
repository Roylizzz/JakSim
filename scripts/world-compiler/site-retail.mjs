import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { difference, intersection } from 'polyclip-ts';
import { STREET_LOTS } from '../../src/data/street-lots.js';
import { PLACE_PINS } from '../../src/data/place-pins.js';
import { assessStreetEdge } from '../../src/world/arch/site-context.js';
import { DISTRICT_ID_LIST, isInstitutionalCivic } from '../../src/world/buildings/civic-taxonomy.js';
import { NAMED_PLACE_MIN_CONF } from '../../src/world/buildings/evidence-codes.js';
import { rdtrCode } from '../../src/world/buildings/rdtr-zoning.js';
import { bounds, isMall } from './site-ownership.mjs';

export const retailInputs=['sites/retail-directory.json','sites/overture-places.json.gz','public/data/jakpus-canonical.json.gz'];
const load=file=>JSON.parse(gunzipSync(readFileSync(file)));
const lots=new Map(STREET_LOTS.map(l=>[l.id,l]));
const chains=[
  ['McDonald\'s',/\b(?:mcdonald(?:'s|s)?|mcd|mccafe)\b/i],
  ['KFC',/\b(?:kfc|kentucky fried chicken)\b/i],['Starbucks',/\bstarbucks\b/i],
  ['Indomaret',/\bindomaret\b/i],['Alfamart',/\balfamart\b/i],['Alfamidi',/\balfamidi\b/i],
  ['FamilyMart',/\bfamily ?mart\b/i],['Lawson',/\blawson\b/i],['Circle K',/\bcircle ?k\b/i],
  ['Kopi Kenangan',/\bkopi kenangan\b/i],['Fore Coffee',/\bfore coffee\b/i],
  ['Janji Jiwa',/\bjanji jiwa\b/i],['Tomoro Coffee',/\btomoro coffee\b/i],
];
export const chainOf=name=>chains.find(([,re])=>re.test(name))?.[0];
const minimarkets=new Set(['Indomaret','Alfamart','Alfamidi','FamilyMart','Lawson','Circle K']);
const food=/restaurant|coffee_shop|cafe|fast_food|food_court|bakery|convenience|tea_shop|ice_cream/;
const excluded=/^(atm|parking|parking_entrance|real_estate_service|event_or_party_service|professional_service)$/;
const hidden=r=>r.siteRole==='held' || r.siteRole==='roof-child';
// A row or complex name ("Ruko Agus Salim") names the shell, not the tenant inside it.
const complexName=/^(ruko|rukan|kompleks?|komplek|blok|gedung komersial|pertokoan|shopping arcade|garden shopping arcade)\b/i;
// Places are geocoded to the shopfront, often a few metres onto the forecourt or walk.
export const SNAP_M=6;
const DEDUPE_M=40;
const segDist=(x,z,ax,az,bx,bz)=>{
  const dx=bx-ax, dz=bz-az, L=dx*dx+dz*dz, t=L?Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/L)):0;
  const px=ax+dx*t, pz=az+dz*t;
  return [Math.hypot(x-px,z-pz),px,pz];
};
function nearestOnRing(x,z,ring) {
  let best=[Infinity,0,0];
  for (let i=0;i<ring.length;i++) {
    const a=ring[i], b=ring[(i+1)%ring.length], d=segDist(x,z,a[0],a[1],b[0],b[1]);
    if (d[0]<best[0]) best=d;
  }
  return best;
}
// A local place name can be useful below the confidence needed to display a corporate logo.
const chainEvidence=row=>row.chain && (row.source!=='overture' ||
  (row.confidence>=.8 && (!row.status || row.status==='open')));

// A point on the walk belongs to the wall it stands in front of, never to a
// lot across the carriageway, and never when two walls are about as close.
export function chainSnapper(index,hosts) {
  return row=>{
    const {x,z}=row, near=new Map();
    for (const o of index.query({x0:x-SNAP_M,x1:x+SNAP_M,z0:z-SNAP_M,z1:z+SNAP_M})) {
      if (!o.b || hidden(o.r) || !hosts.get(o.id) || near.has(o.id)) continue;
      near.set(o.id,[...nearestOnRing(x,z,(o.r.siteClip || o.poly)[0]),o.b]);
    }
    const ranked=[...near.values()].filter(c=>c[0]<=SNAP_M).sort((a,b)=>a[0]-b[0]);
    if (!ranked.length) return [{...row,match:'outside'},null];
    const [d,px,pz,b]=ranked[0];
    if (ranked[1] && ranked[1][0]-d<1.5) return [{...row,match:'ambiguous'},null];
    const L=Math.hypot(x-px,z-pz);
    if (L>.05 && index.roads.findGroundRoadAtFootprint((x+px)/2,(z+pz)/2,(x-px)/L,(z-pz)/L,L/2,0)!=null)
      return [{...row,match:'across-road'},null];
    return [{...row,match:'snapped',snapM:Math.round(d*10)/10},b];
  };
}

export function streetOf(b,roads) {
  return assessStreetEdge(b.ring,{...b,frontConfidence:b.frontConf/255,frontClearM:b.frontCm/100,
    publicStripM:b.publicStripDm/10},roads);
}

function lotFits(l,b,index,street) {
  if (!l?.real || b.locked || b.r.siteClip || b.r.r.length!==1 || street.status!=='facing' ||
      street.access!=='vehicle-capable' || l.w<5 || l.d<6 || b.bestN[0]*l.nx+b.bestN[1]*l.nz<.95) return false;
  const hw=l.w/2, hd=l.d/2;
  const zone=[[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([u,v])=>
    [l.x+u*l.nz+v*l.nx,l.z-u*l.nx+v*l.nz]);
  // The bounding rectangle is not a land title. Reject lots where even
  // the inset plinth would leave the host (concavity, chamfers, holes).
  const inside=[[-hw+.4,-hd+.4],[hw-.4,-hd+.4],[hw-.4,hd-.4],[-hw+.4,hd-.4]].map(([u,v])=>
    [l.x+u*l.nz+v*l.nx,l.z-u*l.nx+v*l.nz]);
  if (difference([inside],b.sitePoly).length) return false;
  if (index.roads.findGroundRoadAtFootprint(l.x,l.z,l.nz,-l.nx,hw,hd,street.publicStripM+.2,true)) return false;
  if (index.query(bounds(zone)).some(o=>o.id!==l.id && intersection([zone],o.poly).length)) return false;
  index.claim('parcel_apron',l.id,[zone]);
  return true;
}

function reserveApron(b,index,street) {
  if (street.status!=='facing') return 0;
  const a=b.ring[b.frontEdge], end=b.ring[(b.frontEdge+1)%b.ring.length];
  const [nx,nz]=b.bestN, cx=(a[0]+end[0])/2, cz=(a[1]+end[1])/2;
  const hw=Math.hypot(end[0]-a[0],end[1]-a[1])/2;
  for (let d=Math.floor(Math.min(9.8,street.availableDepthM)*10)/10;d>=.5;d-=.5) {
    const x=cx+nx*d/2, z=cz+nz*d/2;
    if (index.roads.findGroundRoadAtFootprint(x,z,-nz,nx,hw,d/2,.1,true)) continue;
    const zone=[a,end,[end[0]+nx*d,end[1]+nz*d],[a[0]+nx*d,a[1]+nz*d]];
    if (index.query(bounds(zone)).some(o=>!hidden(o.r || {}) && intersection([zone],o.r?.siteClip || o.poly).length)) continue;
    index.claim('parcel_apron',b.r.id,[zone]);
    return d;
  }
  return 0;
}

export function compileRetail(raw,parsed,index,pip) {
  const [directoryFile,placesFile,canonicalFile]=retailInputs;
  const dir=JSON.parse(readFileSync(directoryFile)), ov=load(placesFile);
  const osm=raw[0].canonical ? raw : load(canonicalFile);
  const points=osm.find(r=>r.k==='poi').d, q=osm[0].q;
  const [lon0,lat0,kx,kz]=raw[0].o;
  const hosts=new Map(), records=[], zones={}, formats={};
  for (const b of parsed) hosts.set(b.r.id,hosts.has(b.r.id)?null:b);
  const byHost=new Map();
  function add(row,host) {
    const chain=excluded.test(row.category)?undefined:chainOf(row.brand || row.name);
    const record={...row,chain,host:host?.r.id || null};
    records.push(record);
    if (!host) return;
    if (!byHost.has(host)) byHost.set(host,[]);
    byHost.get(host).push(record);
  }
  // Ambiguous and unhosted points stay in the inventory without licensing an exterior logo.
  function point(row) {
    const {x,z}=row;
    const hits=index.query({x0:x-.001,x1:x+.001,z0:z-.001,z1:z+.001}).filter(o=>{
      if (!o.b || hidden(o.r) || !hosts.get(o.id)) return false;
      const poly=o.r.siteClip || o.poly;
      return pip(x,z,poly[0]) && !poly.slice(1).some(h=>pip(x,z,h));
    });
    if (hits.length) return add({...row,match:hits.length>1?'ambiguous':'inside'},hits.length===1?hits[0].b:null);
    if (excluded.test(row.category) || !chainOf(row.brand || row.name)) return add({...row,match:'outside'},null);
    pending.push(snap(row));
  }
  const pending=[];
  const snap=chainSnapper(index,hosts);
  for (const branch of dir.branches) {
    const host=hosts.get(branch.host);
    const x=(branch.lon-lon0)*kx,z=-(branch.lat-lat0)*kz;
    if (branch.host && (!host || hidden(host.r) || (branch.match==='curated'
      ? !host.isCuratedIdentity || !chainOf(host.curId?.n)
      : !pip(x,z,host.ring) || (host.r.siteClip || host.sitePoly).slice(1).some(h=>pip(x,z,h)))))
      throw new Error(`Review locator host ${branch.host} for ${branch.branch}`);
    add({...branch,name:"McDonald's",source:dir.locator,checked:dir.checked,verified:true,driveway:'unknown'},host);
  }
  const mallDirectoryHosts=new Set();
  for (const tenant of dir.directory) {
    const host=hosts.get(tenant.host);
    // Coarse extracts can omit the mall tag even for an authored mall host.
    if (!host || !(isMall(host.r) || (host.isCuratedIdentity && isMall(host.curId))))
      throw new Error(`Missing directory host ${tenant.host}`);
    mallDirectoryHosts.add(host);
    add({...tenant,format:'mall',checked:tenant.checked ?? dir.checked,verified:true},host);
  }
  for (const p of points) point({source:'osm',id:p.id,x:p.qx*q,z:p.qz*q,name:p.n || p.br,brand:p.br,category:p.cat});
  for (const [id,x,z,name,brand,category,confidence,status] of ov.places)
    point({source:'overture',id,x,z,name,brand,category,confidence,status});
  // OSM and Overture often geocode one store twice, a few metres apart and sometimes on the
  // neighbouring footprint. The copy never founds a second outlet: OSM wins over Overture,
  // a point inside a footprint wins over a snapped one.
  // Rank: a footprint named for the chain, then OSM inside, then Overture inside, then snapped.
  const rank=r=>r.source==='footprint' || r.source==='curated' ? 3 : r.match==='inside' ? (r.source==='osm' ? 2 : 1) : 0;
  const inside=records.filter(r=>r.match==='inside' && r.chain);
  for (const b of parsed) {
    const named=b.r.n || b.curId?.n || PLACE_PINS[b.r.id]?.[0], chain=named && chainOf(named);
    if (!chain || hidden(b.r)) continue;
    const n=b.ring.length;
    inside.push({chain,source:'footprint',host:b.r.id,id:b.r.id,x:b.ring.reduce((s,p)=>s+p[0],0)/n,z:b.ring.reduce((s,p)=>s+p[1],0)/n});
  }
  const twinOf=(row,host)=>inside.find(r=>r.chain===row.chain && r.host!==host && r!==row &&
    rank(r)>rank(row) && Math.hypot(r.x-row.x,r.z-row.z)<DEDUPE_M);
  for (const [row,host] of pending) {
    const twin=host && twinOf({...row,chain:chainOf(row.brand || row.name)},host.r.id);
    if (twin) add({...row,match:'duplicate',of:twin.id},null);
    else add(row,host);
  }
  for (const [host,rows] of byHost) for (let i=rows.length-1;i>=0;i--) {
    const row=rows[i];
    if (row.match!=='inside' || !row.chain || row.source!=='overture') continue;
    const twin=twinOf(row,host.r.id);
    if (twin) { rows.splice(i,1); row.match='duplicate'; row.of=twin.id; row.host=null; }
  }
  for (const b of parsed) {
    const r=b.r;
    if (hidden(r)) continue;
    const direct=r.n || b.curId?.n || PLACE_PINS[r.id]?.[0];
    if (direct && (chainOf(direct) || lots.has(r.id) || food.test(r.t)))
      add({source:r.n?'footprint':'curated',name:direct,category:r.t,id:r.id},b);
    // The host's own place name is evidence when it is a chain and confident
    // enough to license a logo; below that it only names the shop.
    const placeChain=chainOf(b.placeNameRaw || '');
    if (placeChain && b.placeConf>=.8 && !(byHost.get(b) || []).some(row=>row.chain===placeChain)) {
      const x=b.ring.reduce((s,p)=>s+p[0],0)/b.ring.length, z=b.ring.reduce((s,p)=>s+p[1],0)/b.ring.length;
      const twin=twinOf({chain:placeChain,source:'place',match:'place',x,z},r.id);
      add({source:'place',name:b.placeNameRaw,category:'place',id:r.id,confidence:b.placeConf,x,z,
        ...(twin?{match:'duplicate',of:twin.id}:{})},twin?null:b);
    }
    const rows=byHost.get(b) || [];
    const candidates=rows.filter(chainEvidence);
    const names=[...new Set(candidates.map(row=>row.chain))];
    if (!names.length && !lots.has(r.id) && !b.mall && !mallDirectoryHosts.has(b) && !chainOf(b.placeNameRaw)) continue;
    const district=DISTRICT_ID_LIST[b.districtId];
    for (const chain of names) {
      const zone=zones[district]??={};
      zone[chain]=(zone[chain]||0)+1;
    }
    const street=streetOf(b,index.roads);
    const official=rows.filter(row=>row.verified);
    const mapped=candidates.find(row=>row.source==='footprint' || row.source==='curated');
    const primary=official[0] || mapped || candidates.find(row=>row.source==='osm') || candidates[0];
    const lot=lots.get(r.id);
    const local=!primary && lot && rows.find(row=>(row.source!=='overture' || row.confidence>=NAMED_PLACE_MIN_CONF) && /warteg|padang/i.test(row.name) &&
      row.name?.toLowerCase()===lot.n.toLowerCase());
    // A minimarket takes the ground floor of a low ruko or shophouse; other names on the
    // same footprint are usually upstairs or a neighbour's mis-geocode (INFERRED from street practice).
    const groundShop=minimarkets.has(primary?.chain) && b.effH<=12 && b.A<=1200 && !b.mall && !r.siteRole;
    const multi=names.length>1 || (!groundShop && rows.some(row=>!row.chain && food.test(row.category) && row.name));
    const conflictingName=!groundShop && b.placeNameRaw && b.placeConf>=NAMED_PLACE_MIN_CONF && !mapped && !local &&
      !complexName.test(b.placeNameRaw) &&
      chainOf(b.placeNameRaw)!==primary?.chain;
    const interior=conflictingName || b.mall || mallDirectoryHosts.has(b) || r.hp || b.effH>18 || b.A>2200 || r.mh>0 || r.siteRole ||
      /^(train_station|hotel|office|apartments|house|residential|transportation|roof)$/.test(r.t) ||
      isInstitutionalCivic(b.civicKind) || (direct && !mapped && !local) ||
      (multi && !official.length && !mapped && !local);
    const identity=official.length ? (official[0].format==='standalone' && !interior && official[0]) : !interior && (primary || local);
    const format=identity ? (local || chainOf(lot?.n)===identity.chain) && lotFits(lot,b,index,street)
      ? 'street-lot' : identity.format || (b.sideLDm>=24 && b.sideRDm>=24?'standalone':'inline')
      : primary || b.mall ? primary?.format || 'interior' : 'unresolved';
    formats[format]=(formats[format]||0)+1;
    const retail={format,interior:!identity,chains:names};
    if (official.length) retail.directory=official;
    if (identity) {
      retail.name=identity.chain==='Indomaret' && /indomaret.*point/i.test(identity.name)?'Indomaret Point':
        identity.chain || identity.name;
      retail.source=identity.source;
      retail.verified=!!identity.verified;
      if (rows.some(row=>row.category==='atm' && (row.source==='osm' || row.confidence>=NAMED_PLACE_MIN_CONF))) retail.atm=true;
      retail.street=street;
      retail.apronM=format==='street-lot' || b.locked ? 0 : reserveApron(b,index,street);
      if (!b.placeNameRaw || b.placeConf<NAMED_PLACE_MIN_CONF) {
        b.placeNameRaw=identity.name || retail.name;
        b.placeConf=identity.confidence ?? 1;
      }
    }
    r.retail=retail;
    for (const row of rows) if (row.chain) {
      row.district=district;
      row.rdtr=rdtrCode(b.rdtrIdx);
      row.road=street.roadId;
    }
  }
  return {release:ov.release,osmTimestamp:osm[0].ts,osmPoints:points.length,overturePoints:ov.places.length,
    bound:records.filter(row=>row.host).length,zones,formats,records};
}
