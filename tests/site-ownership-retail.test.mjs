import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { intersection } from 'polyclip-ts';
import { buildSiteIndex, resolveSiteOwnership, simpleClipRing, bounds, roadBetween } from '../scripts/world-compiler/site-ownership.mjs';
import { pickCommercialBrand, pickRukoBrand, TENANT_PROV } from '../src/world/buildings/jakarta-retail-kits.js';
import { lookupRealWorldLogoForSlot } from '../src/world/arch/realworld-registry.js';
import { STREET_LOTS } from '../src/data/street-lots.js';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';
import { GROUP_KIND, INFERRED_LU } from '../src/world/buildings/civic-taxonomy.js';

test('an off-centre public road splits a compound, an elevated crossing does not',()=>{
  for (const y of [0,8]) {
    const {roads}=buildSiteIndex([{q:1},{k:'r',id:'crossing',c:'primary',w:4,p:[7,-50,7,50],y}],[]);
    const main={cx:0,cz:0}, wing={cx:54,cz:0};
    assert.equal(roadBetween(roads,main,wing),y===0);
    assert.equal(roadBetween(roads,wing,main),y===0);
    assert.equal(roadBetween(roads,main,{cx:0,cz:30}),false);
  }
});

test('hints never license a logo, and seeded fill never resolves a corporate identity', () => {
  for (const brandHint of ["McDonald's",'Starbucks','Alfamart','Indomaret','KFC']) {
    const meta={brandHint,namedPlace:true,noSimulated:true};
    assert.equal(pickCommercialBrand('Warung Bu Sri',.1,12,8,120,0,'restaurant',meta),null);
    assert.equal(pickRukoBrand('Kopi Pak Andi',.1,'mixed',meta),null);
    assert.equal(pickCommercialBrand('KFC',.1,12,8,120,0,'restaurant',meta).kit,'kfc');
  }
  const out={};
  for (const region of [null,'kyai_tapa','sudirman_gatsu']) for (let i=0;i<1000;i++) {
    const brand=pickRukoBrand('',i/1000,'cbd',{region,subzone:'SG-5',district:'cikini_sabang'},out);
    if (!brand) continue;
    assert.equal(out.provenance,TENANT_PROV.SIMULATED);
    assert.ok(!lookupRealWorldLogoForSlot(brand.id));
  }
  assert.ok(STREET_LOTS.every(l=>l.real && l.n && (!l.brand || l.n.toLowerCase().includes(l.brand))));
});

test('bow ties fail closed; repeated endpoints and collinear spurs normalize before wall indexing', () => {
  assert.equal(simpleClipRing([[0,0],[5,5],[0,5],[5,0]]),null);
  assert.equal(simpleClipRing([[0,0],[5,0],[NaN,4]]),null);
  const ring=simpleClipRing([[0,0],[5,0],[5,0],[5,5],[5,4],[0,4],[0,0]]);
  assert.equal(ring.length,4);
  assert.deepEqual(bounds(ring),{x0:0,x1:5,z0:0,z1:4});
});

test('a road claim trims only the obstructed volume, allowing clear decks and shared walls', () => {
  for (const y of [0,5,12]) {
    const parsed=[0,1].map(i=>{
      const x=i*10,ring=[[x,0],[x+10,0],[x+10,10],[x,10]];
      return {r:{id:`w${i}`,r:[ring.flat()]},effH:6,ring,A:100,...bounds(ring)};
    });
    const raw=[{q:1},{k:'r',c:'primary',id:'road',y,w:4,p:[-2,0,25,0]}];
    resolveSiteOwnership(parsed,buildSiteIndex(raw,parsed));
    for (const b of parsed) {
      assert.equal(b.A,y===12?100:80);
      assert.equal(b.r.siteRole,undefined);
    }
  }
});

const load=path=>gunzipSync(readFileSync(`public/compiled/${path}.gz`));
for (const suffix of ['','-canonical']) {
  test(`protected geometry and source inventory in ${suffix || 'default'}`, {
    skip:!!suffix && !existsSync('public/compiled/world-canonical.json.gz'),
  },()=>{
    const world=JSON.parse(load(`world${suffix}.json`));
    const {retail,spatial}=JSON.parse(load(`site-audit${suffix}.json`));
    const rows=world.filter(r=>r.k==='b'),byId=new Map(rows.map(r=>[r.id,r]));
    const store=new ParcelStore(load(`parcels${suffix}.bin`).buffer);
    const park=world.find(r=>r.id==='w628537709' && r.k==='a');
    const decode=flat=>Array.from({length:flat.length/2},(_,i)=>[flat[i*2],flat[i*2+1]]);
    const poly=park.r.map(decode),box=bounds(poly[0]);
    for (const r of rows) {
      assert.ok(!r.siteRole || !r.retail?.name,r.id);
      if (r.siteClip) for (const ring of r.r) assert.ok(simpleClipRing(decode(ring)),r.id);
      if (r.siteRole==='held') continue;
      const bb=bounds(decode(r.r[0]));
      if (bb.x0>box.x1 || bb.x1<box.x0 || bb.z0>box.z1 || bb.z1<box.z0) continue;
      if (intersection(poly,r.r.map(decode)).length)
        assert.doesNotMatch(store.readInto(r.id,{}).inferredTypName,/^(rumah|kampung|villa)$/,r.id);
    }
    assert.equal(spatial.counts['roof-child'],4);
    assert.equal(byId.get('ov_5293210b24').siteRole,'held');
    assert.equal(byId.get('ov_5293210b24').siteParent,'w1160588289');
    assert.equal(store.readInto('w1214031147',{}).inferredTypName,'stasiun');
    for (const id of ['w201183532','w201183535','w1160795929','w1160194171','w1160194172','w1160194174'])
      assert.notEqual(byId.get(id).siteRole,'held',id);
    assert.equal(byId.get('w1507033899').siteParent,'w538319726');
    assert.equal(byId.get('w492962225').siteRole,'ancillary');
    for (const id of ['w1479660609','w1479660636','w484492782']) {
      const pavilion=byId.get(id);
      assert.ok(pavilion.n && pavilion.siteParent);
      assert.equal(pavilion.siteRole,'ancillary');
      assert.equal(store.readInto(id,{}).frontConfidence,0);
    }
    assert.equal(store.readInto('w120703749',{}).inferredTypName,'institusi','a mosque named after a rusun is not housing');
    const cideng=byId.get('w492911535').retail;
    assert.equal(cideng.verified,true);
    assert.equal(store.readInto('w492911535',{}).groupKind,GROUP_KIND.SINGLE);
    const pedestrian=byId.get('w539176976').retail;
    assert.equal(pedestrian.street.access,'pedestrian-only');
    assert.equal(pedestrian.verified,false);
    assert.equal(pedestrian.format,'inline');
    assert.equal(cideng.street.name,'Jalan Cideng Barat');
    assert.equal(cideng.street.driveway,'unknown');
    assert.ok(cideng.apronM<=cideng.street.availableDepthM);
    assert.equal(cideng.directory[0].driveThru,true);
    const mall=byId.get('w974882100').retail;
    const gi=store.readInto('w974882100',{});
    assert.equal(gi.isBespokeOwned,true);
    assert.equal(gi.inferredLu,INFERRED_LU.COM_CBD);
    assert.ok(mall.interior && !mall.name);
    assert.equal(mall.directory.find(r=>r.name==='KFC').floor,'5');
    assert.ok(retail.records.filter(r=>r.host==='w974882100').length>250);
    assert.equal(retail.records.filter(r=>r.source==='overture').length,31677);
    assert.equal(retail.records.filter(r=>r.source==='osm').length,4070);
    assert.ok(retail.records.filter(r=>['ambiguous','outside'].includes(r.match)).every(r=>!r.host));
  });
}
