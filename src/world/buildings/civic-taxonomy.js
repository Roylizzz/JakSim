/**
 * Shared Indonesian Civic & Urban Morphology Taxonomy for JakSim.
 * Pure ES module (zero Three.js dependency) imported by BOTH build-time
 * `scripts/compile-parcels.mjs` (JKP3) and runtime builders (`place-emitter.js`,
 * `parcel-composer.js`, `jakarta-civic-kits.js`, `street-furniture.js`) so
 * build-time compilation and runtime rendering share ONE exact contract.
 */

export const CIVIC_KIND = Object.freeze({
  NONE: 0,
  POLISI: 1,        // Polsek, Polres, Polda, Polsubsektor, Brimob, Lantas, Samsat
  DAMKAR: 2,        // Pos / Sudin Pemadam Kebakaran, Gulkarmat
  PUSKESMAS: 3,     // Puskesmas, Posyandu, Balai Pengobatan
  KLINIK_APOTEK: 4, // Klinik, Laboratorium, Apotek, Kimia Farma, K-24
  RUMAH_SAKIT: 5,   // RSUD, RSIA, RSUP, RSCM, Rumah Sakit, Hospital
  KELURAHAN: 6,     // Kantor Kelurahan, Kecamatan, Lurah, Camat, Balai RW/Warga
  KEMENTERIAN: 7,   // Kementerian, Dinas, Pemprov, Pemkot, Bappenas, BPS, Lembaga Negara
  SEKOLAH: 8,       // SDN, SMPN, SMAN, SMKN, TK, PAUD, Madrasah, Sekolah
  KAMPUS: 9,        // Universitas, Institut, Politeknik, Kampus
  MASJID: 10,       // Masjid, Musholla, Surau, Langgar
  GEREJA: 11,       // Gereja, GKI, HKBP, GPIB, GBI, Katedral
  VIHARA_PURA: 12,  // Vihara, Wihara, Klenteng, Pura
  PASAR: 13,        // Pasar Rakyat, PD Pasar Jaya
  SPBU: 14,         // SPBU Pertamina, Shell, BP, Vivo
  BANK: 15,         // Bank BCA, Mandiri, BRI, BNI, BTN, BSI, CIMB, etc.
  MINIMARKET: 16,   // Indomaret, Alfamart, Alfamidi, Lawson, FamilyMart, Circle K
});

export const CIVIC_KIND_NAME = Object.freeze([
  'none', 'polisi', 'damkar', 'puskesmas', 'klinik_apotek', 'rumah_sakit',
  'kelurahan', 'kementerian', 'sekolah', 'kampus', 'masjid', 'gereja',
  'vihara_pura', 'pasar', 'spbu', 'bank', 'minimarket',
]);

export const GROUP_KIND = Object.freeze({
  SINGLE: 0,
  RUKO_STRIP: 1,
  CIVIC_COMPOUND: 2,
  KAMPUNG_ROW: 3,
  TOWER_COMPLEX: 4,
  TOWNHOUSE_CLUSTER: 5,
  ESTATE_KOMPLEK: 6,
});

export const FENCE_STYLE = Object.freeze({
  NONE: 0,
  OPEN_CLUSTER: 1,
  FENCED_KOMPLEK: 2,
  ELITE_WALLED: 3,
});

export const FENCE_STYLE_NAME = Object.freeze([
  'none',
  'open_cluster',
  'fenced_komplek',
  'elite_walled',
]);

export const COMPOUND_ROLE = Object.freeze({
  SOLO: 0,
  PRIMARY_FRONT: 1,
  SECONDARY_WING: 2,
  STRIP_ENDCAP: 3,
  STRIP_MID: 4,
});

/** How the canonical frontage road can actually be used to reach the parcel. */
export const FRONT_ACCESS = Object.freeze({
  NONE: 0,       // no road within frontage range (interior lot)
  VEHICLE: 1,
  PED_ONLY: 2,   // gang / footway / steps: no curb cut, no car parking, no drive-thru
});

/** Narrowest carriageway a car can use; anything tighter is a motorbike/pedestrian gang. */
export const MIN_CAR_ROAD_WIDTH_M = 2.6;

export function classifyRoadAccess(roadClass, widthM = 4) {
  if (/^(motorway|busway)/.test(roadClass || '')) return FRONT_ACCESS.NONE;
  if (/^(footway|steps|path|cycleway|pedestrian)/.test(roadClass || '')) return FRONT_ACCESS.PED_ONLY;
  return widthM < MIN_CAR_ROAD_WIDTH_M ? FRONT_ACCESS.PED_ONLY : FRONT_ACCESS.VEHICLE;
}

/** Road classes that roads.js dresses with a raised public sidewalk ribbon, and that ribbon's width per side. */
export const SIDEWALK_ROAD_CLASSES = Object.freeze(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'primary_link', 'secondary_link']);
export const SIDEWALK_STRIP_M = 2.1;

export const DISTRICT_ID_LIST = Object.freeze([
  'general_urban',       // 0
  'cbd_core',            // 1
  'menteng_elite',       // 2
  'kebayoran_senopati',  // 3
  'kebayoran_elite',     // 4
  'patra_kuningan',      // 5
  'cikini_sabang',       // 6
  'pasar_baru_senen',    // 7
  'tanah_abang_kampung', // 8
  'benhil_setiabudi',    // 9
  'tomang_kemanggisan',  // 10
]);

export const DISTRICT_CODE = Object.freeze(
  Object.fromEntries(DISTRICT_ID_LIST.map((name, i) => [name, i]))
);

export const DISTRICT_DISPLAY_NAME = Object.freeze({
  general_urban: 'Jakarta urbana',
  cbd_core: 'Corredor CBD (Thamrin · Sudirman · SCBD)',
  menteng_elite: 'Menteng · Gondangdia',
  kebayoran_senopati: 'Senopati · Gunawarman · Blok M',
  kebayoran_elite: 'Kebayoran Baru · Pakubuwono',
  patra_kuningan: 'Patra Kuningan · Kuningan Timur',
  cikini_sabang: 'Gambir · Kebon Sirih · Sabang · Cikini',
  pasar_baru_senen: 'Pasar Baru · Pecenongan · Senen',
  tanah_abang_kampung: 'Tanah Abang · Cideng · Petojo',
  benhil_setiabudi: 'Benhil · Setiabudi · Mampang',
  tomang_kemanggisan: 'Tomang · Grogol · Kemanggisan',
});

/** Minimum compiled frontage confidence required before trusting a wall as a real street-facing frontage. */
export const FRONT_CONFIDENCE_MIN_STREET = 0.45;

/** Urban-graph inferred building typology enum (packed in JKP5 byte 36). */
export const INFERRED_TYP = Object.freeze({
  UNKNOWN: 0,
  KAMPUNG: 1,
  RUMAH: 2,
  VILLA: 3,
  RUKO: 4,
  KOMERSIAL: 5,
  KANTOR: 6,
  APARTEMEN: 7,
  HOTEL: 8,
  INSTITUSI: 9,
  STASIUN: 10,
  KANOPI: 11,
  ANCILLARY: 12,
  HELD: 13,
});

export const INFERRED_TYP_NAME = Object.freeze([
  '', 'kampung', 'rumah', 'rumah', 'ruko', 'komersial',
  'kantor', 'apartemen', 'hotel', 'institusi', 'stasiun', 'kanopi',
  'ancillary', 'held',
]);

export const INFERRED_TYP_LABEL = Object.freeze([
  'Edificio', 'Casa de kampung', 'Casa residencial', 'Casa tipo villa / con jardín', 'Ruko (casa-tienda)',
  'Edificio comercial', 'Oficinas', 'Apartamentos / vivienda en altura', 'Hotel',
  'Institución / equipamiento público', 'Estación', 'Techo / marquesina',
  'Estructura / función aún incierta', 'Retenido para revisión',
]);

/** Urban-graph inferred landuse / zoning class enum (packed in JKP5 byte 37). */
export const INFERRED_LU = Object.freeze({
  UNKNOWN: 0,
  RES_KAMPUNG: 1,
  RES_SUBURBAN: 2,
  RES_ELITE: 3,
  COM_STRIP: 4,
  COM_CBD: 5,
  CIVIC_INST: 6,
  MIXED_URBAN: 7,
  TRANSIT_IND: 8,
  PARK_GREEN: 9,
});

export const INFERRED_LU_NAME = Object.freeze([
  'unknown', 'res_kampung', 'res_suburban', 'res_elite', 'com_strip',
  'com_cbd', 'civic_inst', 'mixed_urban', 'transit_ind', 'park_green',
]);

export const INFERRED_LU_LABEL = Object.freeze([
  'Zona urbana', 'Asentamiento denso / kampung', 'Zona residencial',
  'Vivienda de élite / jardines', 'Corredor comercial / ruko', 'Zona de negocios / CBD',
  'Zona cívica / institucional', 'Zona mixta', 'Nudo de transporte / industria',
  'Espacio verde abierto',
]);

export const INFER_SOURCE = Object.freeze({
  OSM_EXPLICIT: 0,
  OSM_CONTEXT: 1,
  GRAPH_PROPAGATED: 2,
  MORPHOLOGY: 3,
});

export const INFER_SOURCE_LABEL = Object.freeze([
  'Datos OSM explícitos',
  'Contexto del nombre / uso del suelo OSM',
  'Inferencia de manzana y corredor vial',
  'Inferencia de la morfología de la parcela',
]);

export const RES_TIER_CODE = Object.freeze({
  NONE: 0,
  KAMPUNG_GANG: 1,
  MIDDLE_CLASS: 2,
  ELITE_VILLA: 3,
});

export const RES_TIER_NAME = Object.freeze(['', 'kampung_gang', 'middle_class', 'elite_villa']);

export const RES_TIER_LABEL = Object.freeze([
  '',
  'Asentamiento de kampung / callejones',
  'Vivienda media / conjunto residencial',
  'Vivienda de élite / villa',
]);

/**
 * Extract Jakarta street-name morphology cues (pure deterministic helper shared by compiler & runtime).
 * Returns: 'gang' | 'residential' | 'commercial_corridor' | 'none'.
 */
export function classifyStreetNameCue(roadName) {
  if (!roadName) return 'none';
  const s = String(roadName);
  if (/\b(gang|gg\.?)\b|\bdalam\b/i.test(s)) return 'gang';
  if (/\b(jenderal|jend\.?|sudirman|thamrin|gatot subroto|rasuna said|s\.?\s*parman|kyai tapa|hayam wuruk|gajah mada|suryopranoto|wahid hasyim|agus salim|sabang|cikini raya|kapten tendean|mampang prapatan raya|pasar baru|asia afrika|senopati|gunawarman|melawai|panglima polim|wolter monginsidi|h\.?\s*r\.?\s*rasuna|hasyim ashari|balikpapan raya|tanah abang raya|tomang raya|tanjung duren raya|kemanggisan raya|slipi|palmerah|k\.?h\.?\s*mas mansyur|dr\.?\s*satrio|casablanca|medan merdeka)\b|\braya\b/i.test(s)) {
    return 'commercial_corridor';
  }
  if (/\b(komplek|komp\.?|perum|perumahan|kavling|kav\.?|taman|blok\s+[a-z0-9]|pakubuwono|hang lekir|hang lekiu|kertanegara|dharmawangsa|wijaya|pondok karya|bangka|tegal parang|pancoran barat|kuningan barat|poncol|petojo|cideng|kebon kacang|kebon melati|petamburan|jati bunder|bunga|cendana|teuku umar|imam bonjol|diponegoro|suropati|menteng|kerinci|martimbang|gandaria|rengas|kebalen)\b|\b[ivx]+\b$/i.test(s)) {
    return 'residential';
  }
  return 'none';
}

export function isComplexRoadName(roadName) {
  if (!roadName) return false;
  return /\b(komplek|kompleks|blok|kav\.?|kavling|asrama|pondok|village|cluster|residence|townhouse|perum|perumahan|dinas|mess)\b/i.test(String(roadName));
}

export function isModernClusterName(roadName) {
  if (!roadName) return false;
  return /\b(cluster|townhouse|residence|village|terrace|pavilion|suites|regency|park\s+view)\b/i.test(String(roadName));
}

/**
 * Civic kinds that form enclosed institutional compounds (outer fence, single main gate,
 * courtyard/apron ownership, annex wing propagation).
 */
export function isInstitutionalCivic(kind) {
  return kind >= CIVIC_KIND.POLISI && kind <= CIVIC_KIND.PASAR;
}

/**
 * Deterministic Indonesian civic & commercial-anchor classifier from OSM name (`n`) and tag (`t`).
 * Precedence strictly evaluates emergency/security/health/education/worship/gov BEFORE `pasar`,
 * so "Polsek Pasar Baru" or "RSUD Pasar Minggu" is NEVER misclassified as a market.
 */
export function classifyCivicKind(rec) {
  if (!rec) return CIVIC_KIND.NONE;
  const n = String(rec.n || '').trim();
  const t = String(rec.t || '').toLowerCase();

  // 1) Emergency & Law Enforcement (highest precedence)
  if (t === 'fire_station' || /\b(damkar|pemadam|gulkarmat|kebakaran)\b/i.test(n)) {
    return CIVIC_KIND.DAMKAR;
  }
  if (t === 'police' || /\b(polsek|polres|polda|polisi|polsubsektor|subsektor|brimob|satlantas|samsat|polair|koramil|kodim)\b/i.test(n)) {
    return CIVIC_KIND.POLISI;
  }

  // 2) Healthcare (Hospital > Puskesmas > Klinik/Apotek)
  if (t === 'hospital' || /\b(rumah sakit|rsud|rsia|rsup|rscm|rs\s+[a-z]|hospital|siloam|hermina|mitra keluarga|mayapada|tarakan|sumber waras|harapan kita|dharmais)\b/i.test(n)) {
    return CIVIC_KIND.RUMAH_SAKIT;
  }
  if (/\b(puskesmas|posyandu|balai pengobatan|pkm\b)\b/i.test(n)) {
    return CIVIC_KIND.PUSKESMAS;
  }
  if (t === 'clinic' || t === 'pharmacy' || /\b(klinik|clinic|apotek|apotik|kimia farma|guardian|century|k-?24|prodia|laboratorium klinik|praktek dokter|dokter gigi)\b/i.test(n)) {
    return CIVIC_KIND.KLINIK_APOTEK;
  }

  // 3) Education (University/Campus > School/Madrasah/PAUD)
  if (t === 'university' || t === 'college' || /\b(universitas|kampus|institut|politeknik|akademi|stie\b|stikom|trisakti|untar|binus|atma jaya|podomoro university)\b/i.test(n)) {
    return CIVIC_KIND.KAMPUS;
  }
  if (t === 'school' || t === 'kindergarten' || /\b(sdn|smpn|sman|smkn|sd\s|smp\s|sma\s|smk\s|sekolah|madrasah|mts\b|man\s|mi\s|paud|tk\s|tkn\b|bpk penabur|santa ursula|kanisius|al-?azhar|muhammadiyah)\b/i.test(n)) {
    return CIVIC_KIND.SEKOLAH;
  }

  // 4) Houses of Worship
  if (t === 'mosque' || /\b(masjid|mesjid|mushola|musholla|musala|surau|langgar)\b/i.test(n)) {
    return CIVIC_KIND.MASJID;
  }
  if (t === 'church' || t === 'cathedral' || /\b(gereja|gki\b|hkbp|gpib|gbi\b|gkj\b|gsja|katedral|kapel|paroki)\b/i.test(n)) {
    return CIVIC_KIND.GEREJA;
  }
  if (t === 'temple' || /\b(vihara|wihara|klenteng|kelenteng|pura\s|cetiya)\b/i.test(n)) {
    return CIVIC_KIND.VIHARA_PURA;
  }

  // 5) Government & Local Civic Administration (Kelurahan/Balai vs Kementerian/Dinas)
  if (t === 'community_group_office' || /\b(kelurahan|kecamatan|kantor lurah|kantor camat|balai warga|balai rw|sekretariat rw|kantor rw|pos rw|karang taruna|pkk\b)\b/i.test(n)) {
    return CIVIC_KIND.KELURAHAN;
  }
  if (t === 'government_office' || t === 'government' || t === 'public' || /\b(kementerian|dinas\s|pemprov|pemkot|walikota|gubernur|bappenas|bps\b|bnn\b|kpu\b|bawaslu|bpk\b|dpr\b|mpr\b|mahkamah|kejaksaan|pengadilan|imigrasi|bea cukai|pajak|kpp\b|bpjs|pln\b|pam jaya|kantor pos)\b/i.test(n)) {
    return CIVIC_KIND.KEMENTERIAN;
  }

  // 6) Fuel Station
  if (t === 'fuel' || /\b(spbu|pertamina\s+\d|shell\b|pertashop|vivo\s+spbu|bp-?akr)\b/i.test(n)) {
    return CIVIC_KIND.SPBU;
  }

  // 7) Traditional Market (evaluated AFTER police/hospital/gov so district names don't hijack!)
  if (t === 'marketplace' || /\b(pd\s+pasar|pasar\s+jaya|pasar\s+tradisional|pasar\s+rakyat|pasar\s+inpres|pasar\s+(baru|senen|tanah abang|gondangdia|gandaria|palmerah|tomang|grogol|slipi|petojo|kopro|tanjung duren|kemiri|benhil|manggis|rumput|mayestik|santa))\b/i.test(n)) {
    return CIVIC_KIND.PASAR;
  }

  // 8) Retail Anchors (Bank & Minimarket)
  if (t === 'bank' || /\b(bank\s|bca\b|bri\b|bni\b|mandiri\b|btn\b|bsi\b|cimb|danamon|ocbc|permata|panin|maybank|mega\s+syariah|bank dki)\b/i.test(n)) {
    return CIVIC_KIND.BANK;
  }
  if (/\b(indomaret|alfamart|alfamidi|lawson|familymart|circle\s*k|7-?eleven|superindo|hypermart)\b/i.test(n)) {
    return CIVIC_KIND.MINIMARKET;
  }

  return CIVIC_KIND.NONE;
}

/**
 * Map Overture Maps Places (`basic_category` / `taxonomy.primary`) & Buildings (`class` / `subtype`)
 * plus real place/brand names onto JakSim's deterministic typology, civicKind, and landuse enums.
 */
export function classifyOvertureCategory(cat = '', cls = '', name = '', brand = '') {
  const c = String(cat || '').toLowerCase();
  const bCls = String(cls || '').toLowerCase();
  const combinedName = `${name || ''} ${brand || ''}`.trim();

  // 1) Indonesian civic anchor precedence from real place/brand name first
  let civicKind = combinedName ? classifyCivicKind({ n: combinedName, t: bCls }) : CIVIC_KIND.NONE;
  let typ = INFERRED_TYP.UNKNOWN;
  let lu = INFERRED_LU.UNKNOWN;

  // 2) Overture category -> civicKind / typology / landuse
  if (civicKind === CIVIC_KIND.NONE) {
    if (/(police|law_enforcement)/.test(c)) civicKind = CIVIC_KIND.POLISI;
    else if (/(fire_station|fire_department)/.test(c)) civicKind = CIVIC_KIND.DAMKAR;
    else if (/(hospital|emergency_room)/.test(c)) civicKind = CIVIC_KIND.RUMAH_SAKIT;
    else if (/(pharmacy|drugstore|medical_center|clinic|dentist|doctor|optometrist|laboratory)/.test(c)) civicKind = CIVIC_KIND.KLINIK_APOTEK;
    else if (/(college|university|higher_education)/.test(c)) civicKind = CIVIC_KIND.KAMPUS;
    else if (/(school|kindergarten|preschool|academy)/.test(c)) civicKind = CIVIC_KIND.SEKOLAH;
    else if (/(mosque|islamic)/.test(c)) civicKind = CIVIC_KIND.MASJID;
    else if (/(church|cathedral|chapel|christian)/.test(c)) civicKind = CIVIC_KIND.GEREJA;
    else if (/(temple|buddhist|hindu|synagogue)/.test(c)) civicKind = CIVIC_KIND.VIHARA_PURA;
    else if (/(government|embassy|courthouse|city_hall|consulate|public_service|post_office)/.test(c)) civicKind = CIVIC_KIND.KEMENTERIAN;
    else if (/(gas_station|fuel|petrol)/.test(c)) civicKind = CIVIC_KIND.SPBU;
    else if (/(bank|credit_union|atm\b)/.test(c)) civicKind = CIVIC_KIND.BANK;
    else if (/(convenience_store|supermarket|grocery_store|minimarket)/.test(c)) civicKind = CIVIC_KIND.MINIMARKET;
  }

  if (civicKind >= CIVIC_KIND.POLISI && civicKind <= CIVIC_KIND.PASAR) {
    typ = INFERRED_TYP.INSTITUSI;
    lu = INFERRED_LU.CIVIC_INST;
  } else if (civicKind === CIVIC_KIND.BANK || civicKind === CIVIC_KIND.MINIMARKET || civicKind === CIVIC_KIND.SPBU) {
    typ = INFERRED_TYP.KOMERSIAL;
    lu = INFERRED_LU.COM_STRIP;
  } else if (/(hotel|motel|hostel|resort|bed_and_breakfast|inn\b)/.test(c) || bCls === 'hotel') {
    typ = INFERRED_TYP.HOTEL;
    lu = INFERRED_LU.COM_CBD;
  } else if (/(apartment|condominium|dormitory)/.test(c) || /apartments|dormitory/.test(bCls)) {
    typ = INFERRED_TYP.APARTEMEN;
    lu = INFERRED_LU.RES_ELITE;
  } else if (/(train_station|metro_station|subway_station|bus_station|transit)/.test(c) || bCls === 'train_station') {
    typ = INFERRED_TYP.STASIUN;
    lu = INFERRED_LU.TRANSIT_IND;
  } else if (/(office|corporate|coworking|financial_service|insurance|law_firm|real_estate|consulting|software|tech|telecommunication|media|advertising)/.test(c) || bCls === 'office') {
    typ = INFERRED_TYP.KANTOR;
    lu = INFERRED_LU.COM_CBD;
  } else if (/(shopping_center|shopping_mall|department_store|wholesale|market)/.test(c) || /commercial|retail|supermarket/.test(bCls)) {
    typ = INFERRED_TYP.KOMERSIAL;
    lu = INFERRED_LU.COM_STRIP;
  } else if (/(restaurant|cafe|coffee|bakery|fast_food|bar\b|pub\b|food|retail|shop|store|salon|barber|spa\b|gym|fitness|auto|car_|motorcycle|laundry|print|hardware|electronics|clothing|furniture|book|florist|pet_|travel|cinema|entertainment)/.test(c)) {
    typ = INFERRED_TYP.KOMERSIAL;
    lu = INFERRED_LU.COM_STRIP;
  } else if (/(house|residential|detached|terrace|villa|bungalow)/.test(bCls)) {
    typ = INFERRED_TYP.RUMAH;
    lu = INFERRED_LU.RES_SUBURBAN;
  } else if (/(industrial|warehouse|factory|storage)/.test(bCls) || /(industrial|warehouse|factory|manufacturing)/.test(c)) {
    typ = INFERRED_TYP.KOMERSIAL;
    lu = INFERRED_LU.TRANSIT_IND;
  } else if (/(school|university|hospital|religious|civic|public|government)/.test(bCls)) {
    typ = INFERRED_TYP.INSTITUSI;
    lu = INFERRED_LU.CIVIC_INST;
  }

  return { typ, civicKind, lu };
}
