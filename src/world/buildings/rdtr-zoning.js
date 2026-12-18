// RDTR DKI subzona (Pergub 31/2022 operational map). Planning intent: a prior, never proof of built use.
// Code index 0 = unknown. Order is append-only because the index is baked into parcels-evidence.bin.
export const RDTR_SUBZONA = Object.freeze([
  ['', 'Desconocido'],
  ['R.1', 'Casa de kampung'], ['R.2', 'Casa muy pequeña'], ['R.3', 'Casa pequeña'], ['R.4', 'Casa mediana'],
  ['R.5', 'Casa grande'], ['R.6', 'Casa tipo flat'], ['R.7', 'Vivienda en altura'], ['R.8', 'Vivienda social en altura'],
  ['R.9', 'Casa de baja ocupación'], ['R.10', 'Vivienda vertical de baja ocupación'], ['R.11', 'Vivienda insular'],
  ['K.1', 'Oficinas'], ['K.2', 'Comercio y servicios'], ['K.3', 'Oficinas de baja ocupación'],
  ['K.4', 'Comercio y servicios de baja ocupación'], ['K.5', 'Comercio y servicios insular'],
  ['C.1', 'Mixto'], ['C.2', 'Mixto'], ['C.3', 'Mixto'], ['C.4', 'Mixto'],
  ['P.1', 'Gobierno nacional'], ['P.2', 'Representación extranjera'], ['P.3', 'Gobierno regional'],
  ['S', 'Equipamiento social'], ['S.1', 'Equipamiento educativo'], ['S.2', 'Equipamiento sanitario'],
  ['S.3', 'Equipamiento religioso'], ['S.4', 'Equipamiento sociocultural'], ['S.5', 'Equipamiento recreativo y deportivo'],
  ['S.6', 'Equipamiento de servicios públicos'], ['S.7', 'Terminal de transporte'],
  ['H.1', 'Bosque urbano'], ['H.2', 'Parque urbano/barrial'], ['H.3', 'Cementerio'], ['H.4', 'Corredor verde'],
  ['H.5', 'Verde de alta tensión'], ['H.6', 'Verde de protección ferroviaria'], ['H.7', 'Verde recreativo'],
  ['H.8', 'Verde agrícola insular'],
  ['B.1', 'Agua abierta'], ['G.1', 'Almacenamiento'], ['I.1', 'Industria'], ['PJ', 'Infraestructura vial'],
  ['L.1', 'Reserva y conservación natural'], ['L.3', 'Núcleo de conservación insular'], ['L.4', 'Franja costera'],
  ['T.1', 'Minería insular'], ['GSG', 'Banco de arena costero'],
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
