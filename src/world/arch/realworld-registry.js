/**
 * Unified Real-World Jakarta Brand, Multi-Tenant Mall & Civic Institution Registry.
 * Pure ES module (zero Three.js dependency) shared by:
 *   - Browser runtime (`jakarta-retail-kits.js`, `place-emitter.js`, `jakarta-civic-kits.js`, `site-context.js`)
 *   - Build & inspection CLIs (`scripts/inspect-zone.mjs`, `scripts/audit-invariants.mjs`)
 *   - Automated contract tests (`tests/realworld-registry.test.mjs`)
 *
 * SINGLE-SOURCE AGENT CONTRACT:
 *   1. Every `logoId` listed here MUST exist as a real PNG in `public/logos/<logoId>.png`
 *      (mechanically verified by `tests/realworld-registry.test.mjs` and `npm run audit:perf`).
 *   2. Brand & Civic Atlas uses a fixed 16x16 = 256-slot grid (slots 0..63 = core retail/ruko/QSR,
 *      64..119 = mall tenants, cinemas, flagships, civic crests, hospitals, ministries, campuses;
 *      120..255 = open slots for future agents) inside ONE shared 4096x2048 (mobile 2048x1024)
 *      texture = ZERO extra draw calls and ZERO extra VRAM!
 */

import { CIVIC_KIND } from '../buildings/civic-taxonomy.js';

export const REALWORLD_ATLAS_COLS = 16;
export const REALWORLD_ATLAS_ROWS = 16;
export const REALWORLD_ATLAS_MAX_SLOTS = REALWORLD_ATLAS_COLS * REALWORLD_ATLAS_ROWS; // 256

/**
 * Extended brand & civic slot IDs (64..119) appended after JKT_BRANDS (0..63).
 * Future agents adding new brands/institutions should claim the next sequential ID >= 122: JKT_BRANDS is indexed by id.
 */
export const EXTRA_BRAND_SLOTS = Object.freeze({
  // Cinemas (64..66)
  XXI: 64,
  CGV: 65,
  CINEPOLIS: 66,
  // Mall & Standalone F&B / Flagship Retail (67..79)
  SUBWAY: 67,
  PIZZA_HUT: 68,
  JCO: 69,
  MARUGAME_UDON: 70,
  UNIQLO: 71,
  HM: 72,
  SOGO: 73,
  SEIBU: 74,
  MATAHARI: 75,
  GRANDLUCKY: 76,
  OPTIK_MELAWAI: 77,
  ELECTRONIC_CITY: 78,
  // Banks & Fuel Official Slots (79..84)
  BTN: 79,
  BSI: 80,
  CIMB_NIAGA: 81,
  PERTAMINA: 82,
  SHELL: 83,
  BP: 84,
  // Civic Institutional Crests & Major Hospitals / Ministries / Campuses (85..114)
  TUT_WURI: 85,
  DKI_JAKARTA: 86,
  POLRI: 87,
  POLDA_METRO: 88,
  DAMKAR_DKI: 89,
  GARUDA: 90,
  KEMENKES: 91,
  RSCM: 92,
  SILOAM: 93,
  RS_JAKARTA: 94,
  RS_CAROLUS: 95,
  RS_HERMINA: 96,
  RS_MITRA_KELUARGA: 97,
  RS_MAYAPADA: 98,
  KEMENKEU: 99,
  PUPR: 100,
  KEMENAG: 101,
  ESDM: 102,
  KEMENDAGRI: 103,
  KEMHAN: 104,
  KEMLU: 105,
  KEMENKUMHAM: 106,
  DPR_RI: 107,
  MPR_RI: 108,
  KEJAGUNG: 109,
  BRIN: 110,
  TRISAKTI: 111,
  UNTAR: 112,
  BINUS: 113,
  ATMA_JAYA: 114,
  // Named chain outlets (115..120)
  WINGSTOP: 115,
  AW: 116,
  TEXAS_CHICKEN: 117,
  CFC: 118,
  YOSHINOYA: 119,
  DUNKIN: 120,
});

/**
 * Extra brand descriptors matching JKT_BRANDS shape so `pickRukoBrand`, `pickCommercialBrand`,
 * mall podium tenant strips, and civic plaque emitters share one unified array.
 */
export const EXTRA_BRAND_DEFS = Object.freeze([
  { id: 64,  re: /\bxxi\b|cinema\s*21|cinema\s*xxi/i, kit: 'cinema_marquee', c1: [0.10, 0.12, 0.16], c2: [0.86, 0.68, 0.24], c3: [0.96, 0.94, 0.88] },
  { id: 65,  re: /\bcgv\b|cj\s*cgv/i,                 kit: 'cinema_marquee', c1: [0.80, 0.10, 0.14], c2: [0.14, 0.15, 0.18], c3: [0.96, 0.96, 0.95] },
  { id: 66,  re: /cin[eé]polis/i,                     kit: 'cinema_marquee', c1: [0.06, 0.22, 0.56], c2: [0.96, 0.78, 0.14], c3: [0.96, 0.96, 0.96] },
  { id: 67,  re: /\bsubway\b/i,                       kit: 'mall_fnb',       c1: [0.00, 0.48, 0.24], c2: [0.96, 0.80, 0.10], c3: [0.96, 0.96, 0.95] },
  { id: 68,  re: /pizza\s*hut|phd\b/i,                kit: 'mall_fnb',       c1: [0.82, 0.12, 0.14], c2: [0.16, 0.17, 0.19], c3: [0.96, 0.95, 0.92] },
  { id: 69,  re: /\bj\.?co\b|jco\s*donut/i,           kit: 'mall_fnb',       c1: [0.34, 0.20, 0.14], c2: [0.92, 0.46, 0.14], c3: [0.96, 0.93, 0.88] },
  { id: 70,  re: /marugame/i,                         kit: 'mall_fnb',       c1: [0.84, 0.14, 0.16], c2: [0.96, 0.95, 0.92], c3: [0.22, 0.18, 0.15] },
  { id: 71,  re: /\buniqlo\b/i,                       kit: 'mall_flagship',  c1: [0.88, 0.08, 0.12], c2: [0.96, 0.96, 0.96], c3: [0.16, 0.17, 0.19] },
  { id: 72,  re: /\bh\s*&\s*m\b/i,             kit: 'mall_flagship',  c1: [0.86, 0.10, 0.14], c2: [0.96, 0.96, 0.96], c3: [0.18, 0.19, 0.21] },
  { id: 73,  re: /\bsogo\b/i,                         kit: 'mall_flagship',  c1: [0.16, 0.17, 0.20], c2: [0.88, 0.72, 0.30], c3: [0.96, 0.95, 0.92] },
  { id: 74,  re: /\bseibu\b/i,                        kit: 'mall_flagship',  c1: [0.14, 0.16, 0.20], c2: [0.94, 0.93, 0.90], c3: [0.78, 0.64, 0.28] },
  { id: 75,  re: /\bmatahari\b/i,                     kit: 'mall_flagship',  c1: [0.84, 0.12, 0.14], c2: [0.96, 0.95, 0.94], c3: [0.20, 0.22, 0.25] },
  { id: 76,  re: /grand\s*lucky/i,                    kit: 'mall_flagship',  c1: [0.10, 0.44, 0.24], c2: [0.96, 0.80, 0.14], c3: [0.96, 0.96, 0.95] },
  { id: 77,  re: /optik\s*melawai/i,                  kit: 'mall_flagship',  c1: [0.10, 0.26, 0.56], c2: [0.96, 0.96, 0.96], c3: [0.86, 0.16, 0.18] },
  { id: 78,  re: /electronic\s*city/i,                kit: 'mall_flagship',  c1: [0.08, 0.32, 0.70], c2: [0.96, 0.78, 0.10], c3: [0.96, 0.96, 0.96] },
  { id: 79,  re: /\bbtn\b|bank\s*tabungan\s*negara/i,          kit: 'bank_branch',    c1: [0.06, 0.30, 0.64], c2: [0.95, 0.96, 0.97], c3: [0.94, 0.74, 0.10] },
  { id: 80,  re: /\bbsi\b|bank\s*syariah\s*indonesia/i,           kit: 'bank_branch',    c1: [0.00, 0.56, 0.54], c2: [0.95, 0.96, 0.96], c3: [0.94, 0.68, 0.12] },
  { id: 81,  re: /cimb\s*niaga|\bcimb\b/i,            kit: 'bank_branch',    c1: [0.76, 0.08, 0.12], c2: [0.96, 0.96, 0.95], c3: [0.20, 0.21, 0.23] },
  { id: 82,  re: /pertamina/i,                        kit: 'spbu_brand',     c1: [0.84, 0.14, 0.14], c2: [0.06, 0.38, 0.74], c3: [0.14, 0.62, 0.28] },
  { id: 83,  re: /\bshell\b/i,                        kit: 'spbu_brand',     c1: [0.96, 0.80, 0.08], c2: [0.84, 0.12, 0.14], c3: [0.96, 0.96, 0.94] },
  { id: 84,  re: /\bbp\b|\bbp\s*akr\b/i,              kit: 'spbu_brand',     c1: [0.08, 0.56, 0.24], c2: [0.96, 0.84, 0.12], c3: [0.96, 0.96, 0.94] },
  { id: 85,  re: /$^/, kit: 'civic_crest', c1: [0.10, 0.32, 0.62], c2: [0.95, 0.95, 0.94], c3: [0.88, 0.70, 0.18] },
  { id: 86,  re: /$^/, kit: 'civic_crest', c1: [0.09, 0.48, 0.30], c2: [0.95, 0.95, 0.93], c3: [0.88, 0.70, 0.18] },
  { id: 87,  re: /$^/, kit: 'civic_crest', c1: [0.10, 0.18, 0.34], c2: [0.88, 0.70, 0.18], c3: [0.96, 0.95, 0.92] },
  { id: 88,  re: /$^/, kit: 'civic_crest', c1: [0.10, 0.18, 0.34], c2: [0.88, 0.70, 0.18], c3: [0.96, 0.95, 0.92] },
  { id: 89,  re: /$^/, kit: 'civic_crest', c1: [0.82, 0.14, 0.14], c2: [0.96, 0.95, 0.93], c3: [0.88, 0.70, 0.18] },
  { id: 90,  re: /$^/, kit: 'civic_crest', c1: [0.18, 0.22, 0.28], c2: [0.88, 0.70, 0.18], c3: [0.96, 0.95, 0.92] },
  { id: 91,  re: /$^/, kit: 'civic_crest', c1: [0.06, 0.50, 0.44], c2: [0.96, 0.97, 0.96], c3: [0.84, 0.14, 0.16] },
  { id: 92,  re: /$^/, kit: 'civic_crest', c1: [0.06, 0.46, 0.42], c2: [0.96, 0.97, 0.96], c3: [0.86, 0.14, 0.16] },
  { id: 93,  re: /$^/, kit: 'civic_crest', c1: [0.08, 0.38, 0.70], c2: [0.96, 0.97, 0.98], c3: [0.10, 0.56, 0.38] },
  { id: 94,  re: /$^/, kit: 'civic_crest', c1: [0.82, 0.14, 0.16], c2: [0.96, 0.97, 0.98], c3: [0.08, 0.34, 0.64] },
  { id: 95,  re: /$^/, kit: 'civic_crest', c1: [0.08, 0.34, 0.62], c2: [0.96, 0.97, 0.98], c3: [0.82, 0.14, 0.16] },
  { id: 96,  re: /$^/, kit: 'civic_crest', c1: [0.08, 0.52, 0.34], c2: [0.96, 0.97, 0.96], c3: [0.86, 0.72, 0.16] },
  { id: 97,  re: /$^/, kit: 'civic_crest', c1: [0.08, 0.42, 0.68], c2: [0.96, 0.97, 0.98], c3: [0.86, 0.16, 0.20] },
  { id: 98,  re: /$^/, kit: 'civic_crest', c1: [0.10, 0.34, 0.64], c2: [0.96, 0.97, 0.98], c3: [0.86, 0.14, 0.16] },
  { id: 99,  re: /$^/, kit: 'civic_crest', c1: [0.08, 0.24, 0.48], c2: [0.96, 0.96, 0.95], c3: [0.88, 0.72, 0.16] },
  { id: 100, re: /$^/, kit: 'civic_crest', c1: [0.10, 0.24, 0.46], c2: [0.96, 0.80, 0.10], c3: [0.96, 0.96, 0.95] },
  { id: 101, re: /$^/, kit: 'civic_crest', c1: [0.08, 0.48, 0.26], c2: [0.96, 0.96, 0.94], c3: [0.88, 0.72, 0.16] },
  { id: 102, re: /$^/, kit: 'civic_crest', c1: [0.16, 0.20, 0.26], c2: [0.96, 0.78, 0.12], c3: [0.96, 0.96, 0.95] },
  { id: 103, re: /$^/, kit: 'civic_crest', c1: [0.14, 0.22, 0.36], c2: [0.96, 0.96, 0.95], c3: [0.88, 0.72, 0.16] },
  { id: 104, re: /$^/, kit: 'civic_crest', c1: [0.22, 0.18, 0.16], c2: [0.96, 0.95, 0.93], c3: [0.86, 0.68, 0.18] },
  { id: 105, re: /$^/, kit: 'civic_crest', c1: [0.08, 0.22, 0.44], c2: [0.96, 0.96, 0.95], c3: [0.88, 0.72, 0.16] },
  { id: 106, re: /$^/, kit: 'civic_crest', c1: [0.10, 0.24, 0.44], c2: [0.96, 0.96, 0.95], c3: [0.88, 0.72, 0.16] },
  { id: 107, re: /$^/, kit: 'civic_crest', c1: [0.14, 0.20, 0.30], c2: [0.88, 0.72, 0.18], c3: [0.96, 0.95, 0.92] },
  { id: 108, re: /$^/, kit: 'civic_crest', c1: [0.14, 0.20, 0.30], c2: [0.88, 0.72, 0.18], c3: [0.96, 0.95, 0.92] },
  { id: 109, re: /$^/, kit: 'civic_crest', c1: [0.24, 0.14, 0.14], c2: [0.88, 0.72, 0.18], c3: [0.96, 0.95, 0.92] },
  { id: 110, re: /$^/, kit: 'civic_crest', c1: [0.16, 0.20, 0.26], c2: [0.84, 0.14, 0.16], c3: [0.96, 0.96, 0.95] },
  { id: 111, re: /$^/, kit: 'civic_crest', c1: [0.08, 0.24, 0.52], c2: [0.96, 0.96, 0.95], c3: [0.88, 0.72, 0.16] },
  { id: 112, re: /$^/, kit: 'civic_crest', c1: [0.68, 0.12, 0.14], c2: [0.96, 0.96, 0.94], c3: [0.88, 0.72, 0.16] },
  { id: 113, re: /$^/, kit: 'civic_crest', c1: [0.04, 0.44, 0.74], c2: [0.96, 0.96, 0.95], c3: [0.94, 0.56, 0.12] },
  { id: 114, re: /$^/, kit: 'civic_crest', c1: [0.08, 0.26, 0.54], c2: [0.96, 0.96, 0.95], c3: [0.94, 0.68, 0.12] },
  /* 115..120: chains named on real buildings (OSM / Google pins / Overture) that had no kit. Colours are brand colours from memory, INFERRED. */
  { id: 115, re: /wingstop/i,                         kit: 'qsr_chain',      c1: [0.04, 0.30, 0.20], c2: [0.96, 0.96, 0.94], c3: [0.10, 0.11, 0.12] },
  { id: 116, re: /\ba\s*&\s*w\b/i,                     kit: 'qsr_chain',      c1: [0.40, 0.20, 0.10], c2: [0.96, 0.52, 0.10], c3: [0.96, 0.95, 0.92] },
  { id: 117, re: /texas\s*chicken|church'?s\s*chicken/i, kit: 'qsr_chain',     c1: [0.80, 0.10, 0.14], c2: [0.96, 0.96, 0.95], c3: [0.16, 0.17, 0.19] },
  { id: 118, re: /\bcfc\b|california\s*fried/i,      kit: 'qsr_chain',      c1: [0.84, 0.12, 0.12], c2: [0.98, 0.82, 0.12], c3: [0.96, 0.96, 0.95] },
  { id: 119, re: /yoshinoya/i,                        kit: 'qsr_chain',      c1: [0.94, 0.42, 0.08], c2: [0.96, 0.95, 0.92], c3: [0.20, 0.16, 0.14] },
  { id: 120, re: /dunkin/i,                           kit: 'qsr_chain',      c1: [0.96, 0.95, 0.92], c2: [0.98, 0.42, 0.10], c3: [0.90, 0.20, 0.52] },
  /* 121: Kementerian Komunikasi dan Digital, official 2024 logo (Kepmen 656/2024). VERIFIED asset from Wikimedia Commons, colours from the SVG. */
  { id: 121, re: /komdigi|komunikasi\s*dan\s*digital|kominfo|komunikasi\s*dan\s*informatika/i, kit: 'civic_crest', c1: [0.0, 0.43, 0.69], c2: [0.0, 0.68, 0.90], c3: [0.96, 0.96, 0.95] },
  /* 122: Circle K. Asset is the 2015 global logo (Wikimedia Commons, public domain). INFERRED for Indonesia: the 2017 rollout covered all licensed stores in Asia (insideretail.asia, 2017-06-23); no Indonesian store photo checked. */
  { id: 122, re: /circle\s*k\b/i, kit: 'modern_mini', mini: 'konbini', c1: [0.93, 0.15, 0.13], c2: [0.96, 0.96, 0.95], c3: [0.96, 0.58, 0.12] },
]);

/**
 * Authoritative Official PNG Hydration Map for the 16x16 Brand & Civic Atlas.
 * Each entry binds a cell index (`0..121`) to an authentic verified PNG in `public/logos/<logoId>.png`
 * plus authentic fascia backdrop stripes & clean typography tags so `buildJakartaBrandAtlas()` paints
 * REAL official logos into the 1-draw-call atlas instead of synthetic Canvas2D approximations!
 */
export const BRAND_ATLAS_LOGO_MAP = Object.freeze({
  // Core Minimarkets, Cafes & QSR (0..39)
  0:  { logoId: 'indomaret',       displayName: 'Indomaret',            category: 'minimarket', signRenderMode: 'official_lightbox', bg: '#ffffff', stripes: ['#d92323', '#0f56b8', '#f5c71a'], padX: 0.10, padY: 0.18 },
  1:  { logoId: 'indomaret',       displayName: 'Indomaret Point',      category: 'minimarket', signRenderMode: 'official_lightbox', bg: '#ffffff', stripes: ['#d92323', '#0f56b8', '#f5c71a'], padX: 0.12, padY: 0.22, badge: 'POINT · 24 JAM', badgeBg: '#0f56b8', badgeFg: '#ffffff' },
  2:  { logoId: 'alfamart',        displayName: 'Alfamart',             category: 'minimarket', signRenderMode: 'official_lightbox', bg: '#ffffff', accentTop: '#d61c22', accentBot: '#f5c71a', padX: 0.08, padY: 0.14 },
  3:  { logoId: 'alfamidi',        displayName: 'Alfamidi',             category: 'minimarket', signRenderMode: 'official_lightbox', bg: '#ffffff', accentTop: '#c8181f', accentBot: '#0f4c9a', padX: 0.08, padY: 0.16 },
  4:  { logoId: 'kopi-kenangan',   displayName: 'Kopi Kenangan',        category: 'cafe',       signRenderMode: '3d_channel_letters', text3D: 'KOPI KENANGAN', letterCol: [0.96, 0.94, 0.90], bg: '#f7f2e8', accentBot: '#5c3b2c', padX: 0.08, padY: 0.12 },
  5:  { logoId: 'janji-jiwa',      displayName: 'Kopi Janji Jiwa',      category: 'cafe',       signRenderMode: '3d_channel_letters', text3D: 'JANJI JIWA', letterCol: [0.96, 0.96, 0.94], bg: '#1c1d21', accentBot: '#c68a46', padX: 0.08, padY: 0.14, invertDarkToWhite: true },
  8:  { logoId: 'mcdonalds',       displayName: "McDonald's",           category: 'qsr',        signRenderMode: '3d_sculpted_emblem', emblem3D: 'archM3d', text3D: 'MCDONALDS', letterCol: [0.98, 0.80, 0.12], bg: '#1d2d23', accentBot: '#ffc72c', padX: 0.16, padY: 0.10, badge: 'DRIVE-THRU · 24 JAM', badgeBg: '#da291c', badgeFg: '#ffffff' },
  9:  { logoId: 'kfc',             displayName: 'KFC',                  category: 'qsr',        signRenderMode: '3d_channel_letters', text3D: 'KFC', letterCol: [0.98, 0.98, 0.96], bg: '#ffffff', accentTop: '#c8102e', accentBot: '#c8102e', padX: 0.08, padY: 0.14 },
  10: { logoId: 'mixue',           displayName: 'Mixue',                category: 'cafe',       bg: '#e01924', accentBot: '#ffffff', padX: 0.08, padY: 0.14, invertDarkToWhite: true },
  11: { logoId: 'lawson',          displayName: 'Lawson Station',       category: 'minimarket', bg: '#ffffff', accentTop: '#006bb6', accentBot: '#d92836', padX: 0.08, padY: 0.16 },
  12: { logoId: 'familymart',      displayName: 'FamilyMart',           category: 'minimarket', bg: '#ffffff', accentTop: '#009f4d', accentBot: '#0078c1', padX: 0.08, padY: 0.16 },
  15: { logoId: 'apotek-k24',      displayName: 'Apotek K-24',          category: 'pharmacy',   bg: '#ffffff', accentTop: '#168c3e', accentBot: '#f5c71a', padX: 0.10, padY: 0.12 },
  16: { logoId: 'holland-bakery',  displayName: 'Holland Bakery',       category: 'bakery',     bg: '#f7f3e8', accentTop: '#163c7e', accentBot: '#d4a12a', padX: 0.10, padY: 0.14 },
  17: { logoId: 'jne',             displayName: 'JNE Express',          category: 'courier',    bg: '#ffffff', accentTop: '#0f3c86', accentBot: '#d62027', padX: 0.10, padY: 0.14 },
  20: { logoId: 'bca',             displayName: 'Bank BCA',             category: 'bank',       bg: '#ffffff', accentTop: '#00529c', accentBot: '#00529c', padX: 0.10, padY: 0.16 },
  21: { logoId: 'mandiri',         displayName: 'Bank Mandiri',         category: 'bank',       bg: '#ffffff', accentTop: '#003d79', accentBot: '#f4b400', padX: 0.10, padY: 0.16 },
  22: { logoId: 'bri',             displayName: 'Bank BRI',             category: 'bank',       bg: '#ffffff', accentTop: '#00529c', accentBot: '#f37021', padX: 0.10, padY: 0.16 },
  23: { logoId: 'bni',             displayName: 'Bank BNI',             category: 'bank',       bg: '#ffffff', accentTop: '#006677', accentBot: '#f15a22', padX: 0.10, padY: 0.16 },
  24: { logoId: 'kimia-farma',     displayName: 'Kimia Farma',          category: 'pharmacy',   bg: '#ffffff', accentTop: '#144c8c', accentBot: '#f2781c', padX: 0.10, padY: 0.12 },
  26: { logoId: 'honda-ahass',     displayName: 'AHASS Honda',          category: 'auto',       bg: '#ffffff', accentTop: '#cc0000', accentBot: '#1d1f24', padX: 0.14, padY: 0.12, badge: 'AHASS SERVICE', badgeBg: '#cc0000', badgeFg: '#ffffff' },
  32: { logoId: 'dominos',         displayName: "Domino's Pizza",       category: 'qsr',        bg: '#ffffff', accentTop: '#006491', accentBot: '#e31837', padX: 0.14, padY: 0.10 },
  33: { logoId: 'shell',           displayName: 'Shell Select',         category: 'spbu',       bg: '#fbce07', accentBot: '#dd1d21', padX: 0.18, padY: 0.10, badge: 'SHELL SELECT', badgeBg: '#dd1d21', badgeFg: '#ffffff' },
  34: { logoId: 'toyota',          displayName: 'Plaza Toyota',         category: 'auto',       bg: '#ffffff', accentTop: '#eb0a1e', accentBot: '#24272c', padX: 0.10, padY: 0.16 },
  35: { logoId: 'pegadaian',       displayName: 'Pegadaian',            category: 'bank',       bg: '#ffffff', accentTop: '#007a3d', accentBot: '#f5c71a', padX: 0.10, padY: 0.14 },
  37: { logoId: 'pos-indonesia',   displayName: 'Pos Indonesia',        category: 'courier',    bg: '#ffffff', accentTop: '#eb6518', accentBot: '#1d2d4e', padX: 0.12, padY: 0.12 },
  // Starbucks + Dedicated Street Pylons + Expanded F&B (40..57)
  40: { logoId: 'starbucks',       displayName: 'Starbucks Coffee',     category: 'cafe',       signRenderMode: '3d_sculpted_emblem', emblem3D: 'sirenDisc', text3D: 'STARBUCKS', letterCol: [0.96, 0.96, 0.94], bg: '#16382c', accentBot: '#00704a', padX: 0.16, padY: 0.10, badge: 'STARBUCKS', badgeBg: '#00704a', badgeFg: '#ffffff' },
  41: { logoId: 'alfamart',        displayName: 'Alfamart Pylon',       category: 'minimarket', signRenderMode: 'official_lightbox', bg: '#ffffff', accentTop: '#d61c22', accentBot: '#f5c71a', padX: 0.08, padY: 0.14 },
  42: { logoId: 'indomaret',       displayName: 'Indomaret Pylon',      category: 'minimarket', signRenderMode: 'official_lightbox', bg: '#ffffff', stripes: ['#d92323', '#0f56b8', '#f5c71a'], padX: 0.10, padY: 0.18 },
  43: { logoId: 'mcdonalds',       displayName: "McDonald's Pylon",     category: 'qsr',        signRenderMode: '3d_sculpted_emblem', emblem3D: 'archM3d', bg: '#da291c', accentBot: '#ffc72c', padX: 0.16, padY: 0.10 },
  49: { logoId: 'hokben',          displayName: 'HokBen',               category: 'qsr',        signRenderMode: '3d_channel_letters', text3D: 'HOKBEN', letterCol: [0.14, 0.15, 0.18], bg: '#ffde17', accentBot: '#d91e26', padX: 0.16, padY: 0.08 },
  50: { logoId: 'burger-king',     displayName: 'Burger King',          category: 'qsr',        signRenderMode: '3d_channel_letters', text3D: 'BURGER KING', letterCol: [0.98, 0.80, 0.18], bg: '#f5ebdc', accentBot: '#502314', padX: 0.18, padY: 0.08 },
  51: { logoId: 'mie-gacoan',      displayName: 'Mie Gacoan',           category: 'qsr',        signRenderMode: '3d_channel_letters', text3D: 'MIE GACOAN', letterCol: [0.98, 0.92, 0.24], bg: '#0e85c8', accentBot: '#e01e6e', padX: 0.16, padY: 0.08 },
  52: { logoId: 'bakmi-gm',        displayName: 'Bakmi GM',             category: 'qsr',        signRenderMode: '3d_channel_letters', text3D: 'BAKMI GM', letterCol: [0.96, 0.96, 0.94], bg: '#ffffff', accentTop: '#0b7a48', accentBot: '#0b7a48', padX: 0.08, padY: 0.18 },
  54: { logoId: 'chatime',         displayName: 'Chatime',              category: 'cafe',       signRenderMode: '3d_channel_letters', text3D: 'CHATIME', letterCol: [0.98, 0.96, 0.98], bg: '#6c1f86', accentBot: '#f8c41c', padX: 0.08, padY: 0.16, invertDarkToWhite: true },
  55: { logoId: 'solaria',         displayName: 'Solaria',              category: 'qsr',        signRenderMode: '3d_channel_letters', text3D: 'SOLARIA', letterCol: [0.94, 0.82, 0.44], bg: '#6e1e54', accentBot: '#e8c474', padX: 0.10, padY: 0.12, invertDarkToWhite: true },
  57: { logoId: 'kopi-kenangan',   displayName: 'Kenangan Heritage',    category: 'cafe',       signRenderMode: '3d_channel_letters', text3D: 'KENANGAN', letterCol: [0.94, 0.86, 0.74], bg: '#523629', accentBot: '#e6b89c', padX: 0.10, padY: 0.14, invertDarkToWhite: true },
  // Cinemas, Mall Tenants & Flagship Retail (64..84)
  64: { logoId: 'xxi',             displayName: 'Cinema XXI',           category: 'cinema',     signRenderMode: '3d_channel_letters', text3D: 'CINEMA XXI', letterCol: [0.92, 0.74, 0.24], bg: '#13161e', accentTop: '#d4af37', accentBot: '#d4af37', padX: 0.10, padY: 0.12 },
  65: { logoId: 'cgv',             displayName: 'CGV Cinemas',          category: 'cinema',     signRenderMode: '3d_channel_letters', text3D: 'CGV', letterCol: [0.94, 0.16, 0.18], bg: '#181a20', accentTop: '#d61c22', accentBot: '#d61c22', padX: 0.08, padY: 0.16, invertDarkToWhite: true },
  66: { logoId: 'cinepolis',       displayName: 'Cinépolis',            category: 'cinema',     signRenderMode: '3d_channel_letters', text3D: 'CINEPOLIS', letterCol: [0.96, 0.80, 0.16], bg: '#0a2558', accentBot: '#f6c828', padX: 0.08, padY: 0.16, invertDarkToWhite: true },
  67: { logoId: 'subway',          displayName: 'Subway',               category: 'qsr',        signRenderMode: '3d_channel_letters', text3D: 'SUBWAY', letterCol: [0.98, 0.84, 0.10], bg: '#ffffff', accentTop: '#008c15', accentBot: '#ffc600', padX: 0.08, padY: 0.16 },
  68: { logoId: 'pizza-hut',       displayName: 'Pizza Hut',            category: 'qsr',        signRenderMode: '3d_channel_letters', text3D: 'PIZZA HUT', letterCol: [0.96, 0.94, 0.90], bg: '#1e1f24', accentBot: '#d61c22', padX: 0.16, padY: 0.08 },
  69: { logoId: 'jco',             displayName: 'J.CO Donuts & Coffee', category: 'cafe',       signRenderMode: '3d_channel_letters', text3D: 'J.CO', letterCol: [0.96, 0.56, 0.18], bg: '#3a2218', accentBot: '#ea6c20', padX: 0.18, padY: 0.08 },
  70: { logoId: 'marugame-udon',   displayName: 'Marugame Udon',        category: 'qsr',        signRenderMode: '3d_channel_letters', text3D: 'MARUGAME', letterCol: [0.96, 0.95, 0.92], bg: '#ffffff', accentTop: '#c81c22', accentBot: '#241e1a', padX: 0.08, padY: 0.16 },
  71: { logoId: 'uniqlo',          displayName: 'UNIQLO',               category: 'retail',     signRenderMode: '3d_channel_letters', text3D: 'UNIQLO', letterCol: [0.98, 0.98, 0.98], bg: '#ffffff', accentBot: '#e01620', padX: 0.18, padY: 0.08 },
  72: { logoId: 'hm',              displayName: 'H&M',                  category: 'retail',     signRenderMode: '3d_channel_letters', text3D: 'H&M', letterCol: [0.94, 0.12, 0.14], bg: '#ffffff', accentBot: '#cc0000', padX: 0.14, padY: 0.12 },
  73: { logoId: 'sogo',            displayName: 'SOGO',                 category: 'retail',     signRenderMode: '3d_channel_letters', text3D: 'SOGO', letterCol: [0.92, 0.76, 0.30], bg: '#1c1e24', accentBot: '#d4af37', padX: 0.16, padY: 0.08, invertDarkToWhite: true },
  74: { logoId: 'seibu',           displayName: 'SEIBU',                category: 'retail',     signRenderMode: '3d_channel_letters', text3D: 'SEIBU', letterCol: [0.96, 0.95, 0.92], bg: '#1a1d24', accentBot: '#d4af37', padX: 0.16, padY: 0.08, invertDarkToWhite: true },
  75: { logoId: 'matahari',        displayName: 'Matahari',             category: 'retail',     bg: '#ffffff', accentTop: '#d61c22', accentBot: '#22242a', padX: 0.08, padY: 0.16 },
  76: { logoId: 'grandlucky',      displayName: 'GrandLucky',           category: 'retail',     bg: '#145a30', accentBot: '#f5c71a', padX: 0.08, padY: 0.14 },
  77: { logoId: 'optik-melawai',   displayName: 'Optik Melawai',        category: 'retail',     bg: '#ffffff', accentTop: '#163c7e', accentBot: '#d62027', padX: 0.08, padY: 0.16 },
  78: { logoId: 'electronic-city', displayName: 'Electronic City',      category: 'retail',     bg: '#0c3e82', accentBot: '#f5c71a', padX: 0.08, padY: 0.14, invertDarkToWhite: true },
  79: { logoId: 'btn',             displayName: 'Bank BTN',             category: 'bank',       bg: '#ffffff', accentTop: '#0c4388', accentBot: '#f5c71a', padX: 0.08, padY: 0.16 },
  80: { logoId: 'bsi',             displayName: 'Bank Syariah Indonesia', category: 'bank',     bg: '#ffffff', accentTop: '#00a39d', accentBot: '#f4a91d', padX: 0.10, padY: 0.14 },
  81: { logoId: 'cimb-niaga',      displayName: 'CIMB Niaga',           category: 'bank',       bg: '#ffffff', accentTop: '#b8141c', accentBot: '#22242a', padX: 0.08, padY: 0.16 },
  82: { logoId: 'pertamina',       displayName: 'SPBU Pertamina',       category: 'spbu',       bg: '#ffffff', accentTop: '#da1c24', accentBot: '#0f56b8', padX: 0.08, padY: 0.14 },
  83: { logoId: 'shell',           displayName: 'SPBU Shell',           category: 'spbu',       bg: '#fbce07', accentBot: '#dd1d21', padX: 0.18, padY: 0.08 },
  84: { logoId: 'bp',              displayName: 'SPBU bp-AKR',          category: 'spbu',       bg: '#ffffff', accentTop: '#009900', accentBot: '#ffcc00', padX: 0.18, padY: 0.08 },
  115: { displayName: 'Wingstop',        category: 'qsr', signRenderMode: '3d_channel_letters', text3D: 'WINGSTOP',      letterCol: [0.96, 0.96, 0.94], bg: '#0a4d33', accentBot: '#f4f4ee', padX: 0.10, padY: 0.14, invertDarkToWhite: true },
  116: { displayName: 'A&W Restaurant',  category: 'qsr', signRenderMode: '3d_channel_letters', text3D: 'A&W',           letterCol: [0.98, 0.56, 0.12], bg: '#5a2c14', accentBot: '#f58220', padX: 0.14, padY: 0.12, invertDarkToWhite: true },
  117: { displayName: 'Texas Chicken',   category: 'qsr', signRenderMode: '3d_channel_letters', text3D: 'TEXAS CHICKEN', letterCol: [0.98, 0.98, 0.96], bg: '#c8102e', accentBot: '#ffffff', padX: 0.08, padY: 0.14, invertDarkToWhite: true },
  118: { displayName: 'CFC',             category: 'qsr', signRenderMode: '3d_channel_letters', text3D: 'CFC',           letterCol: [0.98, 0.84, 0.14], bg: '#d21f1f', accentBot: '#f9d01e', padX: 0.14, padY: 0.12, invertDarkToWhite: true },
  119: { displayName: 'Yoshinoya',       category: 'qsr', signRenderMode: '3d_channel_letters', text3D: 'YOSHINOYA',     letterCol: [0.98, 0.98, 0.96], bg: '#f0701a', accentBot: '#3a2a20', padX: 0.08, padY: 0.14, invertDarkToWhite: true },
  120: { displayName: "Dunkin'",         category: 'cafe', signRenderMode: '3d_channel_letters', text3D: 'DUNKIN',       letterCol: [0.98, 0.44, 0.10], bg: '#ffffff', accentTop: '#e3298a', accentBot: '#f57f20', padX: 0.10, padY: 0.14 },
  // Official Civic & Institutional Crests / Major Hospitals / Ministries / Universities (85..114)
  85:  { logoId: 'tut-wuri-handayani', displayName: 'Tut Wuri Handayani',  category: 'civic', bg: '#f5f6f8', accentTop: '#16468a', accentBot: '#d9b236', padX: 0.18, padY: 0.08, badge: 'SEKOLAH', badgeBg: '#16468a', badgeFg: '#ffffff' },
  86:  { logoId: 'dki-jakarta',        displayName: 'Pemprov DKI Jakarta', category: 'civic', bg: '#f6f6f2', accentTop: '#166e46', accentBot: '#d9b236', padX: 0.18, padY: 0.08, badge: 'DKI JAKARTA', badgeBg: '#166e46', badgeFg: '#ffffff' },
  87:  { logoId: 'polri',              displayName: 'Polri',               category: 'civic', bg: '#152440', accentTop: '#e0b83a', accentBot: '#e0b83a', padX: 0.18, padY: 0.08, badge: 'POLRI · PRESISI', badgeBg: '#0d172b', badgeFg: '#f5d469' },
  88:  { logoId: 'polda-metro',        displayName: 'Polda Metro Jaya',    category: 'civic', bg: '#152440', accentTop: '#e0b83a', accentBot: '#e0b83a', padX: 0.18, padY: 0.08, badge: 'POLDA METRO JAYA', badgeBg: '#0d172b', badgeFg: '#f5d469' },
  89:  { logoId: 'damkar-dki',         displayName: 'Damkar Gulkarmat',    category: 'civic', bg: '#c81c22', accentBot: '#f5c71a', padX: 0.18, padY: 0.08, badge: 'DAMKAR · 112', badgeBg: '#8c1014', badgeFg: '#ffffff' },
  90:  { logoId: 'garuda-pancasila',   displayName: 'Republik Indonesia',  category: 'civic', bg: '#1c2432', accentTop: '#e0b83a', accentBot: '#c81c22', padX: 0.18, padY: 0.08, badge: 'PEMERINTAH RI', badgeBg: '#c81c22', badgeFg: '#ffffff' },
  91:  { logoId: 'kemenkes',           displayName: 'Kemenkes / Puskesmas', category: 'civic', bg: '#ffffff', accentTop: '#008c7a', accentBot: '#d92323', padX: 0.12, padY: 0.10, badge: 'IGD · 24 JAM', badgeBg: '#d92323', badgeFg: '#ffffff' },
  92:  { logoId: 'rscm',               displayName: 'RSUPN Dr. Cipto Mangunkusumo', category: 'hospital', bg: '#ffffff', accentTop: '#007a6e', accentBot: '#d92323', padX: 0.08, padY: 0.14 },
  93:  { logoId: 'siloam',             displayName: 'Siloam Hospitals',    category: 'hospital', bg: '#ffffff', accentTop: '#165aa0', accentBot: '#1ca064', padX: 0.08, padY: 0.14 },
  94:  { logoId: 'rs-jakarta',         displayName: 'RS Jakarta',          category: 'hospital', bg: '#ffffff', accentTop: '#d2262a', accentBot: '#165aa0', padX: 0.08, padY: 0.14 },
  95:  { logoId: 'rs-carolus',         displayName: 'RS Sint Carolus',     category: 'hospital', bg: '#ffffff', accentTop: '#164c8c', accentBot: '#d2262a', padX: 0.08, padY: 0.14 },
  96:  { logoId: 'rs-hermina',         displayName: 'RS Hermina',          category: 'hospital', bg: '#ffffff', accentTop: '#108c4e', accentBot: '#e8c426', padX: 0.16, padY: 0.08 },
  97:  { logoId: 'rs-mitra-keluarga',  displayName: 'RS Mitra Keluarga',   category: 'hospital', bg: '#ffffff', accentTop: '#165aa0', accentBot: '#d9262e', padX: 0.08, padY: 0.16 },
  98:  { logoId: 'rs-mayapada',        displayName: 'Mayapada Hospital',   category: 'hospital', bg: '#ffffff', accentTop: '#184286', accentBot: '#d92323', padX: 0.08, padY: 0.16 },
  99:  { logoId: 'kemenkeu',           displayName: 'Kementerian Keuangan', category: 'gov',   bg: '#ffffff', accentTop: '#103b74', accentBot: '#e2b628', padX: 0.10, padY: 0.12 },
  100: { logoId: 'pupr',               displayName: 'Kementerian PUPR',    category: 'gov',    bg: '#1c2c4c', accentBot: '#f5c71a', padX: 0.12, padY: 0.12 },
  101: { logoId: 'kemenag',            displayName: 'Kementerian Agama',   category: 'gov',    bg: '#ffffff', accentTop: '#0c7838', accentBot: '#e2b628', padX: 0.16, padY: 0.08 },
  102: { logoId: 'esdm',               displayName: 'Kementerian ESDM',    category: 'gov',    bg: '#1c2028', accentBot: '#f5c71a', padX: 0.16, padY: 0.08 },
  103: { logoId: 'kemendagri',         displayName: 'Kementerian Dalam Negeri', category: 'gov', bg: '#ffffff', accentTop: '#183868', accentBot: '#e2b628', padX: 0.16, padY: 0.08 },
  104: { logoId: 'kemhan',             displayName: 'Kementerian Pertahanan', category: 'gov', bg: '#2c1e1a', accentBot: '#e2b628', padX: 0.16, padY: 0.08 },
  105: { logoId: 'kemlu',              displayName: 'Kementerian Luar Negeri', category: 'gov', bg: '#102c58', accentBot: '#e2b628', padX: 0.16, padY: 0.08 },
  106: { logoId: 'kemenkumham',        displayName: 'Kementerian Hukum & HAM', category: 'gov', bg: '#142c52', accentBot: '#e2b628', padX: 0.16, padY: 0.08 },
  107: { logoId: 'dpr-ri',             displayName: 'DPR RI',              category: 'gov',    bg: '#1a2434', accentBot: '#e2b628', padX: 0.16, padY: 0.08 },
  108: { logoId: 'mpr-ri',             displayName: 'MPR RI',              category: 'gov',    bg: '#1a2434', accentBot: '#e2b628', padX: 0.16, padY: 0.08 },
  109: { logoId: 'kejagung',           displayName: 'Kejaksaan Agung RI',  category: 'gov',    bg: '#2b1b16', accentBot: '#e2b628', padX: 0.16, padY: 0.08 },
  110: { logoId: 'brin',               displayName: 'BRIN',                category: 'gov',    bg: '#ffffff', accentTop: '#c81c22', accentBot: '#1c2028', padX: 0.10, padY: 0.14 },
  111: { logoId: 'trisakti',           displayName: 'Universitas Trisakti', category: 'campus', bg: '#ffffff', accentTop: '#123876', accentBot: '#e2b628', padX: 0.16, padY: 0.08 },
  112: { logoId: 'untar',              displayName: 'Universitas Tarumanagara', category: 'campus', bg: '#ffffff', accentTop: '#a81c22', accentBot: '#e2b628', padX: 0.16, padY: 0.08 },
  113: { logoId: 'binus',              displayName: 'BINUS University',    category: 'campus', bg: '#ffffff', accentTop: '#0090d4', accentBot: '#f28c1c', padX: 0.10, padY: 0.14 },
  114: { logoId: 'atma-jaya',          displayName: 'Unika Atma Jaya',     category: 'campus', bg: '#ffffff', accentTop: '#123c7e', accentBot: '#f29c1c', padX: 0.12, padY: 0.12 },
  122: { logoId: 'circlek',           displayName: 'Circle K',            category: 'minimarket', bg: '#ffffff', accentTop: '#ee2722', accentBot: '#f6a01a', padX: 0.08, padY: 0.16 },
  121: { logoId: 'komdigi',           displayName: 'Kementerian Komunikasi dan Digital', category: 'gov', bg: '#ffffff', accentTop: '#006db0', accentBot: '#edbc1b', padX: 0.14, padY: 0.08 },
});

/**
 * Real-World Jakarta Multi-Tenant Malls, Plazas & Commercial Lifestyle Hubs.
 * Supplies authentic anchor tenant strips + Cinema XXI / CGV / Cinepolis marquees
 * so commercial podiums reflect real Jakarta urban life rather than generic single labels.
 */
export const MULTI_TENANT_HUBS = Object.freeze([
  { id: 'grand_indonesia',  re: /grand\s*indonesia/i,           cinema: 65, tenants: [74, 71, 72, 40, 69, 70, 52, 67] },
  { id: 'plaza_indonesia',  re: /plaza\s*indonesia/i,           cinema: 64, tenants: [73, 40, 70, 52, 69, 67, 77] },
  { id: 'plaza_senayan',    re: /plaza\s*senayan/i,             cinema: 64, tenants: [73, 40, 71, 52, 69, 77, 4] },
  { id: 'senayan_city',     re: /senayan\s*city/i,              cinema: 64, tenants: [71, 72, 40, 70, 55, 69, 49, 67] },
  { id: 'pacific_place',    re: /pacific\s*place/i,             cinema: 65, tenants: [40, 71, 69, 70, 67, 77, 4] },
  { id: 'fx_sudirman',      re: /\bfx\s*sudirman\b|\bfx\b/i,    cinema: 65, tenants: [40, 68, 49, 55, 52, 4, 67, 77] },
  { id: 'sarinah',          re: /\bsarinah\b/i,                 cinema: null, tenants: [40, 67, 4, 52, 77, 16] },
  { id: 'thamrin_city',     re: /thamrin\s*city/i,              cinema: null, tenants: [8, 9, 49, 55, 52, 2, 0, 20] },
  { id: 'plaza_semanggi',   re: /plaza\s*semanggi|lippo\s*mall\s*nusantara/i, cinema: 66, tenants: [40, 68, 55, 52, 49, 69, 4] },
  { id: 'kuningan_city',    re: /kuningan\s*city/i,             cinema: 64, tenants: [40, 67, 70, 55, 49, 4, 54, 15] },
  { id: 'lotte_avenue',     re: /lotte\s*(shopping|mall|avenue)/i, cinema: 64, tenants: [71, 40, 70, 69, 49, 52, 67] },
  { id: 'kota_kasablanka',  re: /kota\s*kasablanka|kokas/i,     cinema: 64, tenants: [73, 71, 72, 40, 70, 69, 49, 55] },
  { id: 'gandaria_city',    re: /gandaria\s*city/i,             cinema: 64, tenants: [71, 72, 40, 70, 68, 49, 55, 52] },
  { id: 'central_park',     re: /central\s*park|central\s*dept/i, cinema: 64, tenants: [73, 71, 72, 40, 70, 69, 49, 52] },
  { id: 'neo_soho',         re: /neo\s*soho/i,                  cinema: null, tenants: [40, 70, 68, 55, 4, 67] },
  { id: 'taman_anggrek',    re: /taman\s*anggrek|\bmta\b/i,     cinema: 64, tenants: [75, 71, 40, 49, 55, 52, 69, 50] },
  { id: 'plaza_blok_m',     re: /plaza\s*blok\s*m/i,            cinema: 64, tenants: [75, 40, 49, 52, 55, 69, 70, 4] },
  { id: 'blok_m_square',    re: /blok\s*m\s*square/i,           cinema: 64, tenants: [9, 49, 55, 52, 10, 54, 2, 0] },
  { id: 'senayan_park',     re: /senayan\s*park|\bspark\b/i,    cinema: 66, tenants: [40, 67, 70, 4, 69, 54] },
  { id: 'ashta_district8',  re: /\bashta\b|district\s*8/i,      cinema: 65, tenants: [40, 76, 67, 4, 70] },
  { id: 'citywalk_sudirman',re: /citywalk\s*sudirman/i,         cinema: null, tenants: [40, 69, 0, 11, 4, 20, 52] },
  { id: 'sudirman_plaza',   re: /sudirman\s*plaza|indofood\s*tower|plaza\s*marein/i, cinema: null, tenants: [40, 21, 20, 0, 17, 4] },
  { id: 'midplaza',         re: /mid\s*plaza/i,                 cinema: null, tenants: [40, 11, 20, 21, 4] },
  { id: 'sudirman_park',    re: /sudirman\s*park/i,             cinema: null, tenants: [0, 2, 12, 4, 40, 20] },
  { id: 'setiabudi_one',    re: /setiabudi\s*one/i,             cinema: 64, tenants: [40, 68, 49, 55, 52, 4, 50] },
  { id: 'epicentrum_walk',  re: /epicentrum\s*walk|epiwalk/i,   cinema: 64, tenants: [40, 68, 55, 4, 52, 69] },
  { id: 'plaza_festival',   re: /plaza\s*festival|pasar\s*festival/i, cinema: null, tenants: [8, 9, 40, 49, 55, 52, 12] },
  { id: 'gajah_mada_plaza', re: /gajah\s*mada\s*plaza/i,        cinema: 64, tenants: [75, 8, 9, 49, 55, 52, 4, 20] },
  { id: 'itc_roxy_mas',     re: /roxy\s*(mas|square)/i,         cinema: 64, tenants: [9, 49, 55, 10, 2, 0, 20, 21] },
  { id: 'menteng_huis',     re: /menteng\s*huis|menteng\s*plaza/i, cinema: null, tenants: [40, 49, 52, 4, 15, 20] },
  { id: 'pasaraya_blok_m',  re: /pasaraya/i,                    cinema: null, tenants: [40, 52, 55, 4, 77, 21] },
  { id: 'ciputra_citraland',re: /mal\s*ciputra|citraland/i,     cinema: 64, tenants: [75, 40, 8, 49, 55, 52, 69, 70] },
]);

/**
 * Resolve the official civic/institutional atlas slot + logo ID for a building based on its
 * real-world name (`effectiveName`) and `civicKind`.
 */
export function resolveRealWorldCivic(effectiveName = '', civicKind = CIVIC_KIND.NONE) {
  const n = String(effectiveName || '');
  // 1) Specific named Indonesian hospitals
  if (/cipto\s*mangunkusumo|\brscm\b/i.test(n))       return { atlasId: 92, logoId: 'rscm',              institution: 'RSUPN Dr. Cipto Mangunkusumo', preset: 'major_hospital' };
  if (/siloam/i.test(n))                              return { atlasId: 93, logoId: 'siloam',            institution: 'Siloam Hospitals',             preset: 'major_hospital' };
  if (/rs\.?\s*jakarta|rumah\s*sakit\s*jakarta/i.test(n)) return { atlasId: 94, logoId: 'rs-jakarta',    institution: 'RS Jakarta',                   preset: 'major_hospital' };
  if (/carolus/i.test(n))                             return { atlasId: 95, logoId: 'rs-carolus',        institution: 'RS Sint Carolus',              preset: 'major_hospital' };
  if (/hermina/i.test(n))                             return { atlasId: 96, logoId: 'rs-hermina',        institution: 'RS Hermina',                   preset: 'major_hospital' };
  if (/mitra\s*keluarga/i.test(n))                    return { atlasId: 97, logoId: 'rs-mitra-keluarga', institution: 'RS Mitra Keluarga',            preset: 'major_hospital' };
  if (/mayapada/i.test(n))                            return { atlasId: 98, logoId: 'rs-mayapada',       institution: 'Mayapada Hospital',            preset: 'major_hospital' };
  // 2) Specific named Police / Defense / Ministries / Universities
  if (/polda\s*metro/i.test(n))                       return { atlasId: 88, logoId: 'polda-metro',       institution: 'Polda Metro Jaya',             preset: 'police_hq' };
  if (/kementerian\s*keuangan|kemenkeu/i.test(n))     return { atlasId: 99, logoId: 'kemenkeu',          institution: 'Kementerian Keuangan',         preset: 'ministry' };
  if (/kementerian\s*pupr|pekerjaan\s*umum/i.test(n)) return { atlasId: 100, logoId: 'pupr',             institution: 'Kementerian PUPR',             preset: 'ministry' };
  if (/kementerian\s*agama|kemenag/i.test(n))         return { atlasId: 101, logoId: 'kemenag',          institution: 'Kementerian Agama',            preset: 'ministry' };
  if (/\besdm\b|energi\s*dan\s*sumber/i.test(n))      return { atlasId: 102, logoId: 'esdm',             institution: 'Kementerian ESDM',             preset: 'ministry' };
  if (/kemendagri|dalam\s*negeri/i.test(n))           return { atlasId: 103, logoId: 'kemendagri',       institution: 'Kemendagri',                   preset: 'ministry' };
  if (/kemhan|pertahanan/i.test(n))                   return { atlasId: 104, logoId: 'kemhan',           institution: 'Kementerian Pertahanan',       preset: 'ministry' };
  if (/kemlu|luar\s*negeri/i.test(n))                 return { atlasId: 105, logoId: 'kemlu',            institution: 'Kementerian Luar Negeri',      preset: 'ministry' };
  if (/kemenkumham|hukum\s*dan\s*ham/i.test(n))       return { atlasId: 106, logoId: 'kemenkumham',      institution: 'Kemenkumham',                  preset: 'ministry' };
  if (/\bdpr\s*ri\b|gedung\s*dpr/i.test(n))           return { atlasId: 107, logoId: 'dpr-ri',           institution: 'DPR RI',                       preset: 'ministry' };
  if (/\bmpr\s*ri\b|gedung\s*mpr/i.test(n))           return { atlasId: 108, logoId: 'mpr-ri',           institution: 'MPR RI',                       preset: 'ministry' };
  if (/kejaksaan\s*agung|kejagung/i.test(n))          return { atlasId: 109, logoId: 'kejagung',         institution: 'Kejaksaan Agung RI',           preset: 'ministry' };
  if (/\bbrin\b/i.test(n))                            return { atlasId: 110, logoId: 'brin',             institution: 'BRIN',                         preset: 'ministry' };
  if (/komdigi|komunikasi\s*dan\s*digital|kominfo|komunikasi\s*dan\s*informatika/i.test(n)) return { atlasId: 121, logoId: 'komdigi', institution: 'Kementerian Komunikasi dan Digital', preset: 'ministry' };
  if (/trisakti/i.test(n))                            return { atlasId: 111, logoId: 'trisakti',         institution: 'Universitas Trisakti',         preset: 'campus' };
  if (/tarumanagara|\buntar\b/i.test(n))              return { atlasId: 112, logoId: 'untar',            institution: 'Universitas Tarumanagara',     preset: 'campus' };
  if (/binus|bina\s*nusantara/i.test(n))              return { atlasId: 113, logoId: 'binus',            institution: 'BINUS University',             preset: 'campus' };
  if (/atma\s*jaya/i.test(n))                         return { atlasId: 114, logoId: 'atma-jaya',        institution: 'Unika Atma Jaya',              preset: 'campus' };
  // 3) Authoritative fallback official crest per CIVIC_KIND
  switch (civicKind) {
    case CIVIC_KIND.POLISI:        return { atlasId: 87, logoId: 'polri',              institution: 'Polri',                  preset: 'police_station' };
    case CIVIC_KIND.DAMKAR:        return { atlasId: 89, logoId: 'damkar-dki',         institution: 'Damkar DKI',             preset: 'fire_station' };
    case CIVIC_KIND.RUMAH_SAKIT:   return { atlasId: 91, logoId: 'kemenkes',           institution: 'Rumah Sakit',            preset: 'hospital' };
    case CIVIC_KIND.PUSKESMAS:     return { atlasId: 91, logoId: 'kemenkes',           institution: 'Puskesmas DKI',          preset: 'puskesmas' };
    case CIVIC_KIND.SEKOLAH:       return { atlasId: 85, logoId: 'tut-wuri-handayani', institution: 'Sekolah Indonesia',      preset: 'school' };
    case CIVIC_KIND.KAMPUS:        return { atlasId: 85, logoId: 'tut-wuri-handayani', institution: 'Perguruan Tinggi',       preset: 'campus' };
    case CIVIC_KIND.KELURAHAN:     return { atlasId: 86, logoId: 'dki-jakarta',        institution: 'Pemprov DKI Jakarta',    preset: 'kelurahan' };
    case CIVIC_KIND.KEMENTERIAN:   return { atlasId: 90, logoId: 'garuda-pancasila',   institution: 'Instansi Pemerintah RI', preset: 'ministry' };
    case CIVIC_KIND.PASAR:         return { atlasId: 86, logoId: 'dki-jakarta',        institution: 'Perumda Pasar Jaya',     preset: 'pasar' };
    case CIVIC_KIND.SPBU:
      if (/shell/i.test(n))        return { atlasId: 83, logoId: 'shell',              institution: 'SPBU Shell',             preset: 'spbu' };
      if (/\bbp\b|akr/i.test(n))   return { atlasId: 84, logoId: 'bp',                 institution: 'SPBU bp-AKR',            preset: 'spbu' };
      return { atlasId: 82, logoId: 'pertamina', institution: 'SPBU Pertamina', preset: 'spbu' };
    default:
      return null;
  }
}

/**
 * Resolve multi-tenant mall/plaza hub metadata (cinema marquee + authentic ground-floor tenant list).
 * Returns curated real-world hub if matched by name, or deterministic Jakarta commercial mall pool
 * for large uncurated malls/plazas (`isLargeMallHint === true`).
 */
export function resolveMultiTenantHub(effectiveName = '', opts = {}) {
  const n = String(effectiveName || '');
  for (let i = 0; i < MULTI_TENANT_HUBS.length; i++) {
    if (MULTI_TENANT_HUBS[i].re.test(n)) return MULTI_TENANT_HUBS[i];
  }
  /* An unlisted mall keeps a plaza shopfront strip of street trades: a cinema or a national chain is drawn only where a listed hub says so. */
  const isMallName = /\b(mall|mal|plaza|square|trade\s*center|itc|galleria|department\s*store|shopping)\b/i.test(n);
  if (isMallName) return { id: 'jakarta_mall_unlisted', cinema: null, tenants: [59, 30, 61, 25, 60, 27], inferred: true };
  return null;
}

/**
 * Resolve brand match across EXTRA_BRAND_DEFS + core brand regexes for inspection/CLI tools.
 */
export function lookupRealWorldLogoForSlot(slotId) {
  return BRAND_ATLAS_LOGO_MAP[slotId] || null;
}

/**
 * Return the canonical file-edit map printed by `scripts/inspect-zone.mjs` so future agents
 * know the exact single-source file to edit for each detailing concern without duplicating systems.
 */
export const AGENT_EDIT_MAP = Object.freeze({
  addOfficialLogo: 'public/logos/<id>.png + BRAND_ATLAS_LOGO_MAP in src/world/arch/realworld-registry.js',
  addMallOrTenants: 'MULTI_TENANT_HUBS in src/world/arch/realworld-registry.js',
  upgradeCivicKit: 'src/world/buildings/jakarta-civic-kits.js + resolveRealWorldCivic() in realworld-registry.js',
  upgradeRetailOrQSR: 'src/world/buildings/jakarta-retail-kits.js + src/world/buildings/commercial-kits.js',
  addReusableProp: 'src/world/buildings/arch-primitives.js (auto-packed <=7 draw calls, zero new shaders)',
  addStreetOrParcelEnv: 'src/world/buildings/parcel-composer.js + src/world/streetscape/street-furniture.js',
  addBespokeLandmark: 'src/world/landmarks/<region-module>.js (lazy-wired via stage1-{central,west,south}.js)',
});
