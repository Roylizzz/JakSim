// RDTR DKI subzona (Pergub 31/2022 operational map). Planning intent: a prior, never proof of built use.
// Code index 0 = unknown. Order is append-only because the index is baked into parcels-evidence.bin.
export const RDTR_SUBZONA = Object.freeze([
  ['', 'Tidak diketahui'],
  ['R.1', 'Rumah Kampung'], ['R.2', 'Rumah Sangat Kecil'], ['R.3', 'Rumah Kecil'], ['R.4', 'Rumah Sedang'],
  ['R.5', 'Rumah Besar'], ['R.6', 'Rumah Flat'], ['R.7', 'Rumah Susun'], ['R.8', 'Rumah Susun Umum'],
  ['R.9', 'Rumah KDB Rendah'], ['R.10', 'Rumah Vertikal KDB Rendah'], ['R.11', 'Perumahan Wilayah Pulau'],
  ['K.1', 'Perkantoran'], ['K.2', 'Perdagangan dan Jasa'], ['K.3', 'Perkantoran KDB Rendah'],
  ['K.4', 'Perdagangan dan Jasa KDB Rendah'], ['K.5', 'Perdagangan dan Jasa Wilayah Pulau'],
  ['C.1', 'Campuran'], ['C.2', 'Campuran'], ['C.3', 'Campuran'], ['C.4', 'Campuran'],
  ['P.1', 'Pemerintahan Nasional'], ['P.2', 'Perwakilan Negara Asing'], ['P.3', 'Pemerintahan Daerah'],
  ['S', 'Prasarana Pelayanan Sosial'], ['S.1', 'Prasarana Pendidikan'], ['S.2', 'Prasarana Kesehatan'],
  ['S.3', 'Prasarana Ibadah'], ['S.4', 'Prasarana Sosial Budaya'], ['S.5', 'Prasarana Rekreasi dan Olahraga'],
  ['S.6', 'Prasarana Pelayanan Umum'], ['S.7', 'Prasarana Terminal'],
  ['H.1', 'Hutan Kota'], ['H.2', 'Taman Kota/Lingkungan'], ['H.3', 'Pemakaman'], ['H.4', 'Jalur Hijau'],
  ['H.5', 'Hijau Tegangan Tinggi'], ['H.6', 'Hijau Pengaman Jalur KA'], ['H.7', 'Hijau Rekreasi'],
  ['H.8', 'Hijau Budidaya Wilayah Pulau'],
  ['B.1', 'Terbuka Biru'], ['G.1', 'Pergudangan'], ['I.1', 'Industri'], ['PJ', 'Prasarana Jalan'],
  ['L.1', 'Suaka dan Pelestarian Alam'], ['L.3', 'Inti Konservasi Wilayah Pulau'], ['L.4', 'Sempadan Pantai'],
  ['T.1', 'Pertambangan Wilayah Pulau'], ['GSG', 'Gosong Pantai'],
]);

const CODE_INDEX = new Map(RDTR_SUBZONA.map(([code], i) => [code, i]));
export const RDTR_CODE_PJ = CODE_INDEX.get('PJ');

export function rdtrCodeIndex(code) {
  return CODE_INDEX.get(String(code || '').trim()) ?? 0;
}

export function rdtrCode(idx) {
  return RDTR_SUBZONA[idx]?.[0] || '';
}

export function rdtrLabel(idx) {
  const row = RDTR_SUBZONA[idx];
  return row && idx > 0 ? `${row[0]} ${row[1]}` : '';
}

// Planned residential class per RDTR subzona. null = not a residential subzona.
const PLANNED_CLASS = Object.freeze({
  'R.1': 'kampung', 'R.2': 'kecil', 'R.3': 'kecil', 'R.4': 'sedang', 'R.5': 'besar', 'R.9': 'besar',
  'R.6': 'vertikal', 'R.7': 'vertikal', 'R.8': 'vertikal', 'R.10': 'vertikal', 'R.11': 'sedang',
});

export function rdtrPlannedClass(idx) {
  return PLANNED_CLASS[rdtrCode(idx)] || null;
}

/**
 * Residential tier from the RDTR prior corrected by physical evidence (footprint area A in m2, height h in m,
 * gang = pedestrian-only frontage or kampung typology: dense fabric the plan does not describe).
 * Returns null when the subzona carries no usable prior, so the caller keeps its district heuristic.
 * Vertical subzona (rusun/flat) is redevelopment intent; landed houses inside it keep the heuristic.
 * Tier names match RES_TIER_NAME: kampung_gang, middle_class, elite_villa.
 */
export function resolveRdtrResidentialTier(idx, A, h, zone = 'mixed', gang = false) {
  const planned = rdtrPlannedClass(idx);
  if (!planned || planned === 'vertikal') return null;
  if (A >= 220 || (zone === 'villa' && A >= 155)) return { tier: 'elite_villa', reason: 'size-over-rdtr' };
  if (gang && A < 95) return { tier: 'kampung_gang', reason: 'gang-over-rdtr' };
  switch (planned) {
    case 'kampung':
      return A >= 95 ? { tier: 'middle_class', reason: 'size-over-rdtr' } : { tier: 'kampung_gang', reason: 'rdtr' };
    case 'kecil':
      return A >= 62 || h >= 5 ? { tier: 'middle_class', reason: 'rdtr+size' } : { tier: 'kampung_gang', reason: 'rdtr+size' };
    case 'sedang':
      if (A >= 55 || h >= 5) return { tier: 'middle_class', reason: 'rdtr' };
      // Elite landuse with a small footprint is an annex, not kampung.
      return zone === 'villa' ? { tier: 'middle_class', reason: 'rdtr' } : { tier: 'kampung_gang', reason: 'size-over-rdtr' };
    case 'besar':
      // Small footprints on large-house lots are mostly annexes and pavilions, not kampung.
      if (A >= 135 || (zone === 'villa' && A >= 75)) return { tier: 'elite_villa', reason: 'rdtr' };
      return { tier: 'middle_class', reason: A >= 75 ? 'rdtr+size' : 'size-over-rdtr' };
    default:
      return null;
  }
}
