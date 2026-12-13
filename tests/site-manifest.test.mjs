import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compilePacificPlace, output, pilot, readWorld } from '../scripts/compile-sites.mjs';
import { normalizeSite } from '../scripts/world-compiler/site-manifest.mjs';
import { buildOwnershipIndex } from '../scripts/lib/ownership-index.mjs';
import { SCBD_SEMANGGI_CURATION } from '../src/world/landmarks/scbd-semanggi.js';

const ids = new Set(Object.values(pilot.entities).map(e => e.geometry).filter(Boolean));
const extract = suffix => readWorld(suffix).filter((r,i) => !i || ids.has(r.id));
const world = extract('');
const compiled = JSON.parse(readFileSync(output));

test('one South assembly across three cells, independent of atlas ordering and building:part migration', () => {
  const index = buildOwnershipIndex();
  const current = compilePacificPlace(pilot,world,index);
  const canonical = compilePacificPlace(pilot,extract('-canonical'),index);
  const inputs = JSON.parse(readFileSync(new URL('../sites/pacific-place.inputs.json',import.meta.url)));
  assert.equal(inputs.legacy,current.atlasHash);
  assert.equal(inputs.canonical,canonical.atlasHash);
  assert.equal(current.sources.filter(s => s.kind === 'p').length,0);
  assert.equal(canonical.sources.filter(s => s.kind === 'p').length,4);
  assert.deepEqual(current.pack,compiled,'stale site pack, run npm run compile:sites');
  assert.deepEqual(canonical.pack,compiled);
  assert.equal(new Set(Object.values(compiled.hosts)).size,7);
  for (const s of current.sources) if (s.kind === 'b') {
    assert.equal(SCBD_SEMANGGI_CURATION[s.ref].h,s.modelTop,s.id);
  }
  assert.deepEqual(compiled.cells,['-10,21','-10,22','-9,21']);
  assert.notEqual(compiled.levels['mall.6'][0],compiled.levels['hotel.6'][0]);
  assert.equal(compiled.levels['hotel.6'][2],null);
  assert.ok(!JSON.stringify(compiled).includes('https:'));
  const shuffled = {...pilot, entities:Object.fromEntries(Object.entries(pilot.entities).reverse())};
  assert.deepEqual(compilePacificPlace(shuffled,[world[0],...world.slice(1).reverse()]).pack,compiled);
});

test('negative cases report site, entity, stage and source; invalid records cannot compile', () => {
  const cases = [
    ['schema',m => { m.version=2; }],
    ['parent',m => { m.entities.spa.parent='cgv'; }],
    ['invalid edge',m => { m.relations.find(r => r.type==='attachedTo').to='walk'; }],
    ['incompatible authored mount',m => { m.entities.north.height=191; }],
    ['incompatible authored mount',(_,w) => { Object.assign(w.find(r=>r.id==='w1244589747'),{k:'p',pid:'w1039442041'}); }],
    ['unverified',m => { m.entities.pasola.fields={name:'missing'}; }],
    ['duplicate',m => { m.entities.north.geometry=m.entities.mall.geometry; }],
    ['unverified',m => { m.entities['cgv.pp'].proof='missing'; }],
    ['brand',m => { m.entities.cgv.slot=72; }],
    ['incompatible authored mount',m => { m.relations.find(r => r.from==='hm.sign').to='cgv'; }],
    ['roof',m => { m.entities.mall.roof=[]; }],
    ['tower',m => { m.entities['apt.e'].elevation=0; }],
    ['floor',m => { m.entities['mall.1'].elevation=20; m.entities['mall.6'].elevation=18; }],
    ['outside',m => { m.entities['island.d'].anchor=[-1926,4628]; }],
    ['occupied',m => { m.entities['island.c'].anchor=m.entities['island.b'].anchor; }],
    ['missing source',(_,w) => w.pop()],
    ['disconnected',(_,w) => { w.find(r=>r.id==='w1505405301').y=-3.5; }],
    ['duplicate',(_,w) => w.push(w[1])],
    ['split source',(_,w) => w.push({id:'w1505405301_seg1',mp:'w1505405301',k:'r'})],
    ['invalid road',(_,w) => { w.find(r => r.id==='w1505405301').w=0; }],
    ['degenerate',(_,w) => { w.find(r=>r.id==='w125583159').r=[[1,1,1,1,1,1]]; }],
    ['overlap',(_,w) => { w.find(r=>r.id==='w1039442041').r=w.find(r=>r.id==='w125583159').r; }],
  ];
  for (const [reason,mutate] of cases) {
    const m=structuredClone(pilot), w=structuredClone(world);
    mutate(m,w);
    assert.throws(() => compilePacificPlace(m,w), err => {
      const d = JSON.parse(err.message);
      assert.equal(d.site,pilot.site);
      assert.ok(d.entity && d.source && d.stage);
      assert.match(err.message,new RegExp(reason,'i'));
      return true;
    },reason);
  }
});

test('known slabs enforce headroom and never close an explicitly open courtyard', () => {
  const m=structuredClone(pilot);
  const outer=[[-1964,4608],[-1950,4608],[-1950,4616],[-1964,4616]];
  const hole=[[-1960,4610],[-1956,4610],[-1956,4614],[-1960,4614]];
  m.zones.lower={proof:'model',polygons:[[outer,hole]]};
  m.zones.lightwell={proof:'model',polygons:[[hole]]};
  const floor = m.entities['mall.1'];
  Object.assign(floor,{geometry:'lower',slabThickness:.25,elevation:28});
  assert.throws(()=>normalizeSite(m,world),/Clear height/);
  floor.elevation=5;
  floor.openAirVoids=['lightwell'];
  assert.throws(()=>normalizeSite(m,world),/capped/);
});

test('retain islands and courtyards, reject a deck crossing a hole even with all corners inside', () => {
  const m = structuredClone(pilot);
  m.zones.parcel = {proof:'model', polygons:[
    [[[-2100,4400],[-1800,4400],[-1800,4700],[-2100,4700]],
      [[-2090,4410],[-2080,4410],[-2080,4420],[-2090,4420]]],
    [[[-1600,4400],[-1590,4400],[-1590,4410],[-1600,4410]]],
  ]};
  m.boundary='parcel';
  assert.deepEqual(normalizeSite(m,world).geometry.get('parcel'),m.zones.parcel.polygons);
  const w = structuredClone(world);
  w.find(r => r.id === 'w125583159').r.push([-3910,9230,-3908,9230,-3908,9232,-3910,9232]);
  assert.throws(() => normalizeSite(m,w), /outdoor area outside support/);
});
