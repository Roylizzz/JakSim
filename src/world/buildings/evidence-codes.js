// Codes baked into parcels-evidence.bin (JKE1, 4 bytes per JKP7 record, same order). Append-only.

// Fidelity tier per building (AGENTS.md "Fidelity Tiers"). B1/B2 split happens at tenant resolution time.
export const FIDELITY_TIER = Object.freeze({ A: 0, B: 1, C: 2, D: 3 });
export const FIDELITY_TIER_NAME = Object.freeze(['A', 'B', 'C', 'D']);

// Why a residential tier was chosen.
export const RES_REASON = Object.freeze({
  none: 0, 'district-heuristic': 1, rdtr: 2, 'rdtr+size': 3, 'size-over-rdtr': 4, 'gang-over-rdtr': 5,
});
export const RES_REASON_NAME = Object.freeze(['', 'district-heuristic', 'rdtr', 'rdtr+size', 'size-over-rdtr', 'gang-over-rdtr']);

// How the RDTR polygon was matched: 0 none, 1 centroid, 2 interior sample.
export const RDTR_JOIN_NAME = Object.freeze(['none', 'centroid', 'interior']);

// Tenant identity provenance (AGENTS.md Hybrid Jakarta rule 2).
export const TENANT_PROV = Object.freeze({ NONE: 0, VERIFIED: 1, NAMED: 2, SIMULATED: 3 });
export const TENANT_PROV_NAME = Object.freeze(['', 'verified', 'named', 'simulated']);

export const EVIDENCE_MAGIC = 0x31454b4a; // 'JKE1'
export const EVIDENCE_VERSION = 1;
export const EVIDENCE_HEADER_BYTES = 16;
export const EVIDENCE_STRIDE = 4;
export const UNKNOWN_U8 = 255;

/** Minimum Overture/curated confidence for a place name to count as identity evidence (Tier B). */
export const NAMED_PLACE_MIN_CONF = 0.7;

/**
 * Pure tier rule shared by the compiler and tests.
 * bespoke: owned by a bespoke/site builder. named: place name with confidence >= NAMED_PLACE_MIN_CONF.
 * context: trusted street frontage or an RDTR prior.
 */
export function fidelityTier({ bespoke, named, context }) {
  if (bespoke) return FIDELITY_TIER.A;
  if (named) return FIDELITY_TIER.B;
  if (context) return FIDELITY_TIER.C;
  return FIDELITY_TIER.D;
}

export function packEvidence(dv, off, { rdtrIdx, kb, tier, join, reason }) {
  dv.setUint8(off, rdtrIdx & 255);
  dv.setUint8(off + 1, kb >= 0 && kb < UNKNOWN_U8 ? kb : UNKNOWN_U8);
  dv.setUint8(off + 2, (tier & 3) | ((join & 3) << 2) | ((reason & 7) << 4));
  dv.setUint8(off + 3, 0);
}

export function unpackEvidence(dv, off, out) {
  out.rdtrIdx = dv.getUint8(off);
  const kb = dv.getUint8(off + 1);
  out.rdtrKb = kb === UNKNOWN_U8 ? -1 : kb;
  const m = dv.getUint8(off + 2);
  out.fidelityTier = m & 3;
  out.rdtrJoin = (m >> 2) & 3;
  out.resReason = (m >> 4) & 7;
  return out;
}
