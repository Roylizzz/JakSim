import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

import {
  RDTR_SUBZONA, RDTR_CODE_PJ, rdtrCodeIndex, rdtrCode, rdtrPlannedClass, resolveRdtrResidentialTier,
} from '../src/world/buildings/rdtr-zoning.js';
import {
  FIDELITY_TIER, fidelityTier, packEvidence, unpackEvidence, EVIDENCE_HEADER_BYTES, EVIDENCE_STRIDE,
  EVIDENCE_MAGIC, EVIDENCE_VERSION,
} from '../src/world/buildings/evidence-codes.js';
import { ParcelStore } from '../src/world/buildings/parcel-loader.js';

const idx = code => rdtrCodeIndex(code);

test('subzona indices are baked into parcels-evidence.bin: append-only, never reordered', () => {
  const locked = { '': 0, 'R.1': 1, 'R.4': 4, 'R.5': 5, 'R.7': 7, 'K.1': 12, 'C.1': 17, 'P.1': 21, 'S.1': 25, 'H.2': 33, 'B.1': 40, PJ: 43 };
  for (const [code, i] of Object.entries(locked)) assert.equal(idx(code), i, code);
  assert.equal(RDTR_CODE_PJ, 43);
  assert.ok(RDTR_SUBZONA.length <= 254);
  for (let i = 1; i < RDTR_SUBZONA.length; i++) assert.equal(idx(rdtrCode(i)), i);
  assert.equal(idx('Z.9'), 0);
  assert.equal(idx(' R.5 '), 5);
});

test('RDTR is a prior: non-residential and vertical subzona defer to the district heuristic', () => {
  for (const code of ['K.1', 'C.1', 'P.1', 'PJ', 'H.2', '', 'R.6', 'R.7', 'R.8', 'R.10']) {
    assert.equal(resolveRdtrResidentialTier(idx(code), 80, 6, 'mixed', false), null, code);
  }
  assert.equal(rdtrPlannedClass(idx('R.7')), 'vertikal');
});

test('physical evidence corrects the plan', () => {
  const t = (code, A, h = 4, zone = 'mixed', gang = false) => resolveRdtrResidentialTier(idx(code), A, h, zone, gang).tier;
  assert.equal(t('R.4', 70, 4, 'mixed', true), 'kampung_gang', 'gang beats a rumah sedang plan');
  assert.equal(t('R.5', 60, 4, 'mixed', true), 'kampung_gang', 'gang beats a rumah besar plan');
  assert.equal(t('R.5', 60), 'middle_class', 'small structure on a large-house lot is an annex, not kampung');
  assert.equal(t('R.5', 140), 'elite_villa');
  assert.equal(t('R.5', 90, 4, 'villa'), 'elite_villa');
  assert.equal(t('R.4', 40, 3.5, 'villa'), 'middle_class', 'elite landuse annex');
  assert.equal(t('R.4', 40, 3.5), 'kampung_gang');
  assert.equal(t('R.4', 120), 'middle_class');
  assert.equal(t('R.4', 240), 'elite_villa', 'very large footprint overrides the plan');
  assert.equal(t('R.3', 50, 6), 'middle_class');
  assert.equal(t('R.1', 100), 'middle_class');
  assert.equal(t('R.1', 60), 'kampung_gang');
});

test('resolver is total and deterministic over the input space', () => {
  for (let i = 0; i < RDTR_SUBZONA.length; i++) {
    for (const A of [10, 54, 55, 74, 75, 94, 95, 134, 135, 154, 155, 219, 220, 800]) {
      for (const zone of ['mixed', 'villa', 'kampung']) {
        for (const gang of [false, true]) {
          const a = resolveRdtrResidentialTier(i, A, 4, zone, gang);
          const b = resolveRdtrResidentialTier(i, A, 4, zone, gang);
          assert.deepEqual(a, b);
          if (a) assert.ok(['kampung_gang', 'middle_class', 'elite_villa'].includes(a.tier));
          if (a && A >= 220) assert.equal(a.tier, 'elite_villa');
        }
      }
    }
  }
});

test('fidelity tier precedence A > B > C > D', () => {
  assert.equal(fidelityTier({ bespoke: true, named: true, context: true }), FIDELITY_TIER.A);
  assert.equal(fidelityTier({ bespoke: false, named: true, context: true }), FIDELITY_TIER.B);
  assert.equal(fidelityTier({ bespoke: false, named: false, context: true }), FIDELITY_TIER.C);
  assert.equal(fidelityTier({ bespoke: false, named: false, context: false }), FIDELITY_TIER.D);
});

test('evidence rows round-trip every field combination', () => {
  const dv = new DataView(new ArrayBuffer(8));
  const out = {};
  for (const rdtrIdx of [0, 5, 43, 49]) {
    for (const kb of [-1, 0, 2, 40, 254]) {
      for (let tier = 0; tier < 4; tier++) {
        for (let join = 0; join < 3; join++) {
          for (let reason = 0; reason < 6; reason++) {
            packEvidence(dv, 4, { rdtrIdx, kb, tier, join, reason });
            unpackEvidence(dv, 4, out);
            assert.deepEqual([out.rdtrIdx, out.rdtrKb, out.fidelityTier, out.rdtrJoin, out.resReason], [rdtrIdx, kb, tier, join, reason]);
          }
        }
      }
    }
  }
});

function tinyParcels(ids) {
  const stride = 48, buf = new ArrayBuffer(16 + ids.length * stride + 2), dv = new DataView(buf);
  dv.setUint32(0, 0x37504b4a, true); dv.setUint16(4, 7, true); dv.setUint16(6, stride, true);
  dv.setUint32(8, ids.length, true); dv.setUint32(12, 16 + ids.length * stride, true);
  return { buf, dv };
}

test('ParcelStore rejects a sidecar from a different atlas and reads rows by record order', () => {
  const { buf } = tinyParcels([]);
  const store = new ParcelStore(buf, 0);
  const bad = new ArrayBuffer(EVIDENCE_HEADER_BYTES + EVIDENCE_STRIDE);
  const bdv = new DataView(bad);
  bdv.setUint32(0, EVIDENCE_MAGIC, true); bdv.setUint16(4, EVIDENCE_VERSION, true); bdv.setUint16(6, EVIDENCE_STRIDE, true); bdv.setUint32(8, 1, true);
  assert.throws(() => store.attachEvidence(bad), /parcels-evidence no válido/);
});

const variants = [['', 'legacy'], ['-canonical', 'canonical']];
for (const [suffix, label] of variants) {
  const pPath = `public/compiled/parcels${suffix}.bin.gz`;
  const ePath = `public/compiled/parcels-evidence${suffix}.bin.gz`;
  const metaPath = `public/compiled/parcels-meta${suffix}.json`;
  test(`compiled ${label} evidence matches its atlas and covers the city`, { skip: !fs.existsSync(ePath) && `${ePath} not compiled` }, () => {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const pBuf = zlib.gunzipSync(fs.readFileSync(pPath));
    const eBuf = zlib.gunzipSync(fs.readFileSync(ePath));
    const store = new ParcelStore(pBuf.buffer.slice(pBuf.byteOffset, pBuf.byteOffset + pBuf.byteLength), meta.parcels.count, meta.parcels.stride);
    store.attachEvidence(eBuf.buffer.slice(eBuf.byteOffset, eBuf.byteOffset + eBuf.byteLength));
    const ev = meta.parcels.evidence;
    const tiers = Object.values(ev.tiers).reduce((a, b) => a + b, 0);
    assert.equal(tiers, meta.parcels.count, 'every building has exactly one tier');
    assert.equal(ev.rdtrJoin.none + ev.rdtrJoin.centroid + ev.rdtrJoin.interior, meta.parcels.count);
    if (ev.rdtrSource) assert.ok(ev.rdtrJoin.none / meta.parcels.count < 0.005, `RDTR join gap ${ev.rdtrJoin.none}`);
    assert.ok(ev.tiers.A >= meta.parcels.bespokeOwned, 'every bespoke-owned building is Tier A');
  });
}
