// Per-building tenant provenance (Hybrid Jakarta rule 2). One packed int per building id, bounded by the
// building count; written once per emission, read by the inspector and the audit hook.
import { TENANT_PROV, TENANT_PROV_NAME } from './evidence-codes.js';

const RANK = [0, 3, 2, 1]; // none < simulated < named < verified
const records = new Map();

export function recordTenant(bldId, brand, prov, tierA = false) {
  if (!bldId || !brand || !prov) return;
  const key = String(bldId);
  const prev = records.get(key);
  if (prev !== undefined && RANK[prev & 3] >= RANK[prov]) return;
  records.set(key, ((brand.id + 1) << 3) | (tierA ? 4 : 0) | prov);
}

export function getTenantRecord(bldId, out) {
  const v = records.get(String(bldId));
  if (v === undefined) return null;
  out.brandId = (v >> 3) - 1;
  out.provenance = v & 3;
  out.provenanceName = TENANT_PROV_NAME[v & 3];
  out.tierA = (v & 4) !== 0;
  return out;
}

export function tenantAudit() {
  const byProv = { verified: 0, named: 0, simulated: 0 };
  let tierASimulated = 0;
  for (const v of records.values()) {
    byProv[TENANT_PROV_NAME[v & 3]]++;
    if ((v & 4) && (v & 3) === TENANT_PROV.SIMULATED) tierASimulated++;
  }
  return { buildings: records.size, byProv, tierASimulated, ok: tierASimulated === 0 };
}

export function clearTenantRecords() {
  records.clear();
}

if (typeof window !== 'undefined') window.__tenantAudit = tenantAudit;
