import test from 'node:test';
import assert from 'node:assert/strict';

import { JKT_BRANDS, pickRukoBrand, pickCommercialBrand, TENANT_PROV } from '../src/world/buildings/jakarta-retail-kits.js';
import { lookupRealWorldLogoForSlot } from '../src/world/arch/realworld-registry.js';
import { recordTenant, getTenantRecord, tenantAudit, clearTenantRecords } from '../src/world/buildings/tenant-registry.js';

const logoFor = name => {
  const b = JKT_BRANDS.find(x => x.re.test(name));
  return b ? (lookupRealWorldLogoForSlot(b.id)?.logoId ?? null) : null;
};

// Real Jakarta names: generic words and other chains must never wear a different chain's official logo.
const CORPUS = [
  ['Apotek Sehat Jaya', null], ['Apotek Kimia Farma Cikini', 'kimia-farma'], ['Apotek K-24 Menteng', 'apotek-k24'],
  ['Guardian Grand Indonesia', null], ['Century Healthcare', null],
  ['Toko Mandiri Jaya', null], ['Paviliun Lapangan Tenis Mandiri', null], ['Bank Mandiri KCP Sabang', 'mandiri'],
  ['Plaza Mandiri', 'mandiri'], ['Mandiri Digital Tower', 'mandiri'],
  ['Roti Bakery Enak', null], ['Holland Bakery Cikini', 'holland-bakery'],
  ['TIKI Kebon Sirih', null], ['J&T Express Tanah Abang', null], ['JNE Cideng', 'jne'], ['Kantor Pos Cikini', 'pos-indonesia'],
  ['Gadai Mas Jaya', null], ['Pegadaian Cabang Petojo', 'pegadaian'],
  ['Bakmi Ayam Pak Kumis', null], ['Bakmi GM Sabang', 'bakmi-gm'],
  ['Haus! Cikini', null], ['Xiboba Senen', null], ['Chatime Sarinah', 'chatime'],
  ['Bengkel Yamaha Jaya', null], ['Astra International HQ', null], ['AHASS Honda Petojo', 'honda-ahass'],
  ['HM Sampoerna', null], ['H&M Grand Indonesia', 'hm'],
  ['Bank Syariah Bukopin', null], ['BSI KCP Tanah Abang', 'bsi'],
  ['BTPN Bank Tabungan Pensiunan Nasional', null], ['Bank Tabungan Negara Harmoni', 'btn'],
  ['BK Konseling Center', null], ['Burger King Sabang', 'burger-king'],
];

test('brand regexes never put another chain logo on a real place name', () => {
  for (const [name, want] of CORPUS) assert.equal(logoFor(name), want, name);
});

test('a named place without a chain match stays unbranded instead of taking sim fill', () => {
  const out = {};
  for (let i = 0; i < 200; i++) {
    const h = i / 200;
    const meta = { namedPlace: true, district: 'menteng_elite', trustedStreetFront: true };
    assert.equal(pickRukoBrand('Apotek Sehat Jaya', h, 'cbd', meta, out), null);
    assert.equal(out.provenance, TENANT_PROV.NONE);
    assert.equal(pickCommercialBrand('Apotek Sehat Jaya', h, 8, 8, 120, 0, 'pharmacy', meta, out), null);
    assert.equal(out.provenance, TENANT_PROV.NONE);
  }
});

test('evidence wins: a matched name is `named`, never `simulated`', () => {
  const out = {};
  const b = pickRukoBrand('Indomaret Cikini Raya', 0.99, 'mixed', { namedPlace: true }, out);
  assert.equal(b.id, 0);
  assert.equal(out.provenance, TENANT_PROV.NAMED);
});

test('Tier A hosts never receive simulated tenants, across the whole seed range', () => {
  const out = {};
  const zones = ['cbd', 'hub', 'mixed', 'kampung'];
  const metas = [
    { noSimulated: true, district: 'menteng_elite', trustedStreetFront: true },
    { noSimulated: true, region: 'kyai_tapa', subzone: 'north' },
    { noSimulated: true, region: 'sudirman_gatsu', subzone: 'core' },
  ];
  for (const meta of metas) {
    for (const zone of zones) {
      for (let i = 0; i < 500; i++) {
        assert.equal(pickRukoBrand('', i / 500, zone, meta, out), null);
        assert.equal(pickCommercialBrand('', i / 500, 8, 8, 120, 0, 'bank', meta, out), null);
      }
    }
  }
});

test('unknown frontages still get labeled sim fill (Hybrid Jakarta keeps the city alive)', () => {
  const out = {};
  let simulated = 0;
  for (let i = 0; i < 500; i++) {
    const b = pickRukoBrand('', i / 500, 'cbd', { district: 'menteng_elite', trustedStreetFront: true }, out);
    if (b) {
      assert.equal(out.provenance, TENANT_PROV.SIMULATED);
      simulated++;
    } else {
      assert.equal(out.provenance, TENANT_PROV.NONE);
    }
  }
  assert.ok(simulated > 100, `pool fill disappeared: ${simulated}`);
});

test('every returned brand carries provenance', () => {
  const out = {};
  const names = ['', 'Indomaret Point Sabang', 'Warung Bu Siti', 'Bank BCA KCU'];
  for (const name of names) {
    for (let i = 0; i < 300; i++) {
      out.provenance = -1;
      const b = pickRukoBrand(name, i / 300, 'mixed', { district: 'tanah_abang_kampung' }, out);
      assert.equal(!!b, out.provenance > 0, `${name} @${i}`);
    }
  }
});

test('tenant registry keeps the strongest evidence and flags Tier A sim fill', () => {
  clearTenantRecords();
  const brand = JKT_BRANDS[0];
  recordTenant('w1', brand, TENANT_PROV.SIMULATED);
  recordTenant('w1', brand, TENANT_PROV.NAMED);
  recordTenant('w1', brand, TENANT_PROV.SIMULATED);
  assert.equal(getTenantRecord('w1', {}).provenance, TENANT_PROV.NAMED);
  assert.equal(getTenantRecord('w1', {}).brandId, 0);
  assert.equal(tenantAudit().ok, true);
  recordTenant('w2', brand, TENANT_PROV.SIMULATED, true);
  const audit = tenantAudit();
  assert.equal(audit.tierASimulated, 1);
  assert.equal(audit.ok, false);
  clearTenantRecords();
});
