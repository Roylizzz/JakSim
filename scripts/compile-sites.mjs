import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { intersection } from 'polyclip-ts';
import { buildOwnershipIndex } from './lib/ownership-index.mjs';
import { normalizeSite } from './world-compiler/site-manifest.mjs';
import { syncCohorts } from './compile-site-cohorts.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
export const output = resolve(root,'src/world/landmarks/pacific-place.site.json');
const receipt = resolve(root,'sites/pacific-place.inputs.json');
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const pilot = JSON.parse(readFileSync(resolve(root,'sites/pacific-place.json')));
export const readWorld = (suffix = '') =>
  JSON.parse(gunzipSync(readFileSync(resolve(root,`public/compiled/world${suffix}.json.gz`))));

// Coverage is a reverse lookup, not a list of geometry jobs. South owns one assembly.
function coverage(polygons) {
  const cells = new Set(), size = 210;
  for (const p of polygons) {
    const xs = p[0].map(([x]) => Math.floor(x/size)), zs = p[0].map(([,z]) => Math.floor(z/size));
    for (let i=Math.min(...xs); i<=Math.max(...xs); i++) for (let j=Math.min(...zs); j<=Math.max(...zs); j++) {
      const x=i*size, z=j*size;
      if (intersection(p,[[[x,z],[x+size,z],[x+size,z+size],[x,z+size]]]).length) cells.add(`${i},${j}`);
    }
  }
  return [...cells].sort();
}

// Binding contract of the existing authored kit. Unknown dimensions stay null,
// never inferred from the ordinal printed on a lift button.
export function compilePacificPlace(m, world, ownership) {
  const { geometry, structures, signs, sources } = normalizeSite(m,world,ownership);
  const n = m.entities;
  const requireMount = (id,valid) => {
    if (!valid) throw new Error(JSON.stringify({site:m.site,entity:id,stage:'bind',
      source:'scbd-pacific-place.js',message:'missing or incompatible authored mount'}));
  };
  const hosts = Object.fromEntries(structures.map(([id,e]) => [id,e.geometry]));
  // Compatibility pins for the hand-fitted v1 silhouette, not atlas height estimates.
  const expected = { mall:['w125583159',30.5], north:['w1039442041',190],
    'apt.w':['w1244589747',180], 'apt.e':['w1244589748',180],
    'lobby.n':['w1244589746',9], 'lobby.w':['w1505405302',6.45], 'lobby.e':['w1506002548',6.45] };
  for (const [id,[ref,top]] of Object.entries(expected)) {
    const source = sources.find(s => s.id === id);
    requireMount(id,hosts[id] === ref && source.modelTop === top);
    const residence = id === 'apt.w' || id === 'apt.e';
    requireMount(id,source.parent === (residence && source.kind === 'p' ? hosts.mall : null));
    requireMount(id,n[id].elevation === (residence ? n.deck?.elevation : 0));
  }
  requireMount(m.site,structures.length === Object.keys(expected).length);
  requireMount('deck',n.deck?.parent === 'mall' && n.deck.elevation === n.mall.height - .12 && n.deck.slabThickness === 1.08);
  requireMount('basin',n.basin?.kit === 'pp.basin.v1' && n.basin.parent === 'pool' && n.pool?.parent === 'deck');
  for (const side of ['e','w']) {
    const id = `arrival.${side}`, road = side === 'e' ? 'east' : 'west';
    requireMount(id,n[id]?.parent === `lobby.${side}` && m.relations.some(r =>
      r.type === 'connectedTo' && r.from === id && r.to === road));
  }
  const zone = geometry.get(n.pool.geometry);
  requireMount('pool',zone.length === 1 && zone[0].length === 1);
  const islands = [], levels = {}, placements = {};
  for (const id of Object.keys(n).sort()) {
    const e = n[id];
    if (e.type === 'floor') levels[id] = [e.parent,e.index,e.elevation];
    if (e.type === 'space' || e.type === 'entrance') placements[id] = [e.parent,e.anchor ?? null];
    if (e.type !== 'asset') continue;
    if (e.kit === 'pp.planter.v1') {
      requireMount(id,e.parent === 'pool' && e.width === 3.68 && e.depth === 2.42);
      islands.push(e.anchor);
    } else if (id !== 'basin') {
      requireMount(id,e.parent === 'mall' && e.tags.includes('west.pylon') && ['hm.sign','cgv.sign'].includes(id));
    }
  }
  for (const [id,slot] of [['hm.sign',72],['cgv.sign',65]]) requireMount(id,signs[id]?.slot === slot);
  const cells = coverage(structures.flatMap(([,e]) => geometry.get(e.geometry)));
  const tenants = m.relations.filter(r => r.type === 'occupies').map(r => [r.from,r.to]).sort();
  const payload = { version:1, site:m.site, region:'south', cells, hosts, levels, placements, tenants,
    signs, pool:{ outline:zone[0][0], origin:n.pool.anchor, islands } };
  const inputs = sources.map(s => [s,geometry.get(s.ref)]).sort(([a],[b]) => a.id.localeCompare(b.id,'en'));
  return { pack:{...payload,hash:digest(payload)}, sources, atlasHash:digest(inputs) };
}

function syncArtifact(path, value) {
  const data = JSON.stringify(value,null,2) + '\n';
  const previous = existsSync(path) ? readFileSync(path,'utf8') : null;
  if (previous !== data) {
    if (process.argv.includes('--check')) throw new Error(`${pilot.site}: stale ${path}; run npm run compile:sites`);
    writeFileSync(path,data);
  }
  return Buffer.byteLength(data);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ownership = buildOwnershipIndex(root);
  const {pack,sources,atlasHash} = compilePacificPlace(pilot,readWorld(),ownership);
  const canonical = existsSync(resolve(root,'public/compiled/world-canonical.json.gz'))
    ? compilePacificPlace(pilot,readWorld('-canonical'),ownership) : null;
  if (canonical && pack.hash !== canonical.pack.hash) throw new Error(`${pilot.site}: variant-specific runtime pack required`);
  // Source geometry differs by variant. Audit both without pulling either into the browser.
  const inputs = {version:1,site:pack.site,manifest:digest(pilot),legacy:atlasHash};
  if (canonical) inputs.canonical = canonical.atlasHash;
  else if (existsSync(receipt)) inputs.canonical = JSON.parse(readFileSync(receipt)).canonical;
  syncArtifact(receipt,inputs);
  const bytes = syncArtifact(output,pack);
  syncCohorts(ownership,process.argv.includes('--check'));
  console.log(JSON.stringify({version:1,site:pack.site,hash:pack.hash,cells:pack.cells,bytes,
    legacy:sources,canonical:canonical?.sources ?? null}));
}
