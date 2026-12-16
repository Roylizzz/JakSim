import * as THREE from 'three';
import {
  createEdgeFrame,
  fromParcelEdge,
  fitBrandSign,
  BRAND_ATLAS_CELL_W,
  BRAND_ATLAS_CELL_H,
  BRAND_ATLAS_ASPECT,
} from '../arch/tectonic-kernel.js';
import {
  makeProceduralSink,
  buildRecessedStorefrontBay,
  buildAnchoredCanopy,
  buildMountedLightboxSign,
  buildGroundedPylon,
  buildPlinthAndCurbRamp,
  buildWallBracketedAC,
} from '../arch/component-builders.js';
import {
  pickKyaiTapaBrandId, pickKyaiTapaRukoKit,
} from './regional-grammars/kyai-tapa-grammar.js';
import {
  pickSudirmanGatsuBrandId, pickSudirmanGatsuRukoKit,
} from './regional-grammars/sudirman-gatsu-grammar.js';
import {
  pickDistrictRukoBrandId,
} from './regional-grammars/jakarta-districts.js';
import {
  REALWORLD_ATLAS_COLS,
  REALWORLD_ATLAS_ROWS,
  EXTRA_BRAND_DEFS,
  BRAND_ATLAS_LOGO_MAP,
} from '../arch/realworld-registry.js';
import { build3DChannelTextGeo } from '../landmarks/text-3d.js';
import { MAT_ROLE } from '../arch/material-roles.js';
import { assetManager } from '../../core/asset-manager.js';
import { TENANT_PROV, TENANT_PROV_NAME } from './evidence-codes.js';

/**
 * Photo-verified Jakarta Retail, Cafe, Kuliner, Standalone QSR (McD / KFC),
 * and Ruko Architectural Ecosystem Kits.
 *
 * Grounded directly in field-studied Jakarta Pusat photography:
 *  - Indomaret Standar (tri-stripe off-center capsule, gooseneck floodlights, hanging promo banners, UMKM gerobak + Aqua gallons, blue/yellow bin, parked scooters)
 *  - Indomaret Point (3-bay white arcade, Point Coffee bistro bay, Sosis Bakar booth, standing roll-up banners, ATM blade, 3 wall-bracket ACs above fascia)
 *  - Alfamart / Alfamidi (segmented vertical red-yellow fascia panels, red scalloped awning below fascia, yellow bin, low yellow pipe guardrail)
 *  - Kopi Kenangan Modern (matte terracotta-chocolate chamfered fascia + cream soffit, black andesite stone column bases, corner-protruding red heart, circular 24-jam lollipop sign)
 *  - Janji Jiwa / Jiwa Toast (full 2F matte-black vertical steel-slat cage + floating white text, steel truss downlight canopy, raised dark-brick terrace + stairs + scooters)
 *  - Fore Coffee (floor-to-ceiling white aluminum glass grid with warm bright interior, diagonal white steel struts + dark wood soffit, pickup window, striped curb)
 *  - Toko Kopi Tuku (white plaster cottage gable, terracotta clay-tile rain eaves, thin black pole with glowing white cube signbox, hanging ferns, orange traffic cone)
 *  - McDonald's Standalone (2-story tinted curtain-wall glass cube, bold wrap-around yellow spandrel, dark stone service shaft, Golden Arches crown, red overhead Drive-Thru clearance gantry)
 *  - KFC Standalone (asymmetric red corner signage tower, curved gray bay, 3 rooftop sail fins, 2F balcony railing, red patio umbrellas, palms, Drive-Thru pylon)
 *  - Warteg Kharisma Bahari & Warung Sabang / RM Padang (acid lime-green + butter-yellow dual banners; checkerboard tiles + projecting bright vitrine + folded brown gate)
 *  - Ruko Modern 2026 (twin sharp triangular gables, exposed concrete panels, floating white-framed dark terracotta roster box, 2F sill planters)
 *  - Heritage Pasar Baru & Senen (ribbed white metal fascia + dark blue soffit + blade lightbox; Peranakan stepped gable + clay eaves + turquoise iron 2F loggia)
 */

export const BRAND_COLS = REALWORLD_ATLAS_COLS;
export const BRAND_ROWS = REALWORLD_ATLAS_ROWS;

export const JKT_BRANDS = [
  { id: 0,  re: /indomaret(?!.*point)/i, kit: 'indomaret_std', mini: 'indomaret', c1: [0.06, 0.34, 0.72], c2: [0.95, 0.78, 0.10], c3: [0.85, 0.14, 0.14] },
  { id: 1,  re: /indomaret.*point|point coffee/i, kit: 'indomaret_pt', mini: 'indomaret', c1: [0.06, 0.34, 0.72], c2: [0.95, 0.78, 0.10], c3: [0.10, 0.54, 0.28] },
  { id: 2,  re: /alfamart/i,             kit: 'alfamart', mini: 'alfamart',      c1: [0.85, 0.12, 0.14], c2: [0.96, 0.80, 0.10], c3: [0.06, 0.32, 0.70] },
  { id: 3,  re: /alfamidi/i,             kit: 'alfamart', mini: 'alfamart',      c1: [0.78, 0.10, 0.14], c2: [0.95, 0.95, 0.94], c3: [0.95, 0.76, 0.12] },
  { id: 4,  re: /\bkopi kenangan\b/i,    kit: 'kopi_kenangan', c1: [0.43, 0.30, 0.25], c2: [0.91, 0.88, 0.81], c3: [0.86, 0.18, 0.20] },
  { id: 5,  re: /janji jiwa|jiwa toast/i,kit: 'janji_jiwa',    c1: [0.13, 0.14, 0.16], c2: [0.92, 0.92, 0.90], c3: [0.48, 0.34, 0.22] },
  { id: 6,  re: /\bfore\b|fore coffee/i, kit: 'fore_coffee',   c1: [0.95, 0.95, 0.92], c2: [0.10, 0.42, 0.25], c3: [0.42, 0.26, 0.16] },
  { id: 7,  re: /\btuku\b/i,             kit: 'kopi_tuku',     c1: [0.94, 0.93, 0.90], c2: [0.74, 0.38, 0.22], c3: [0.22, 0.24, 0.26] },
  { id: 8,  re: /\b(mcdonalds?|mcd|mccafe)\b/i, kit: 'mcdonalds', c1: [0.98, 0.78, 0.12], c2: [0.84, 0.14, 0.14], c3: [0.14, 0.20, 0.18] },
  { id: 9,  re: /\bkfc\b|kentucky fried chicken/i, kit: 'kfc', c1: [0.80, 0.08, 0.14], c2: [0.94, 0.94, 0.92], c3: [0.22, 0.23, 0.26] },
  { id: 10, re: /mixue/i,                kit: 'mixue',         c1: [0.88, 0.12, 0.14], c2: [0.96, 0.96, 0.96], c3: [0.96, 0.76, 0.76] },
  { id: 11, re: /lawson/i,               kit: 'modern_mini', mini: 'konbini',   c1: [0.07, 0.30, 0.68], c2: [0.95, 0.96, 0.98], c3: [0.84, 0.18, 0.24] },
  { id: 12, re: /familymart|family mart/i,kit:'modern_mini', mini: 'konbini',   c1: [0.08, 0.56, 0.30], c2: [0.96, 0.96, 0.96], c3: [0.08, 0.48, 0.80] },
  { id: 13, re: /warteg|bahari/i,        kit: 'warteg_bahari', c1: [0.22, 0.78, 0.12], c2: [0.92, 0.84, 0.26], c3: [0.84, 0.14, 0.14] },
  { id: 14, re: /padang|sederhana|pagi sore|warung|bakmi(?!\s*gm)/i, kit: 'sabang_padang', c1: [0.76, 0.12, 0.14], c2: [0.94, 0.78, 0.18], c3: [0.46, 0.30, 0.20] },
  { id: 15, re: /apotek.*k-?24|\bk-?24\b/i, kit: 'apotek_k24', c1: [0.10, 0.56, 0.26], c2: [0.96, 0.96, 0.94], c3: [0.96, 0.80, 0.12] },
  { id: 16, re: /holland\s*bakery|\bholland\b/i,       kit: 'bakery_shop',   c1: [0.10, 0.26, 0.58], c2: [0.90, 0.72, 0.22], c3: [0.94, 0.90, 0.82] },
  { id: 17, re: /\bjne\b/i, kit: 'courier_shop', c1: [0.08, 0.28, 0.64], c2: [0.84, 0.14, 0.16], c3: [0.95, 0.95, 0.96] },
  { id: 18, re: /bengkel|\btoko\s*ban\b|\bganti\s*ban\b|otomotif|\bservis\s*motor\b/i, kit: 'bengkel', c1: [0.08, 0.24, 0.48], c2: [0.94, 0.76, 0.12], c3: [0.46, 0.48, 0.50] },
  { id: 19, re: /gym|fitness|celebrity/i,kit: 'podium_tenant', c1: [0.18, 0.20, 0.22], c2: [0.86, 0.70, 0.24], c3: [0.92, 0.90, 0.86] },
  { id: 20, re: /\bbca\b|bank central asia/i, kit: 'bank_branch', c1: [0.00, 0.32, 0.61], c2: [0.94, 0.95, 0.97], c3: [0.06, 0.46, 0.82] },
  { id: 21, re: /bank\s*mandiri|\bmandiri\s*(kcp|kc|atm|digital\s*tower)\b|(plaza|menara|graha|wisma)\s*mandiri/i,              kit: 'bank_branch',   c1: [0.00, 0.24, 0.48], c2: [0.93, 0.94, 0.96], c3: [0.95, 0.72, 0.04] },
  { id: 22, re: /\bbri\b|bank rakyat/i,  kit: 'bank_branch',   c1: [0.00, 0.32, 0.61], c2: [0.94, 0.95, 0.96], c3: [0.95, 0.44, 0.12] },
  { id: 23, re: /\bbni\b|bank negara/i,  kit: 'bank_branch',   c1: [0.00, 0.40, 0.47], c2: [0.94, 0.95, 0.95], c3: [0.94, 0.35, 0.14] },
  { id: 24, re: /kimia\s*farma/i,   kit: 'apotek_k24',    c1: [0.08, 0.34, 0.66], c2: [0.96, 0.96, 0.95], c3: [0.94, 0.46, 0.10] },
  { id: 25, re: /laundry|binatu|cuci/i,  kit: 'laundry_shop',  c1: [0.10, 0.56, 0.84], c2: [0.95, 0.97, 0.99], c3: [0.96, 0.80, 0.16] },
  { id: 26, re: /ahass|astra\s*motor|honda\s*(motor|sepeda)/i, kit: 'bengkel',   c1: [0.82, 0.10, 0.14], c2: [0.96, 0.96, 0.95], c3: [0.16, 0.17, 0.20] },
  { id: 27, re: /madura|kelontong|sembako|agen/i, kit: 'warung_madura', c1: [0.94, 0.76, 0.10], c2: [0.12, 0.54, 0.24], c3: [0.84, 0.14, 0.14] },
  { id: 28, re: /\batm\b/i,              kit: 'bank_branch',   c1: [0.08, 0.28, 0.58], c2: [0.92, 0.94, 0.96], c3: [0.94, 0.74, 0.14] },
  { id: 29, re: /klinik|clinic|puskesmas|dokter|gigi/i, kit: 'apotek_k24', c1: [0.12, 0.54, 0.44], c2: [0.96, 0.96, 0.94], c3: [0.16, 0.42, 0.72] },
  { id: 30, re: /fotocopy|foto copy|print|atk|digital dimensi|surya|fotoku/i, kit: 'courier_shop', c1: [0.14, 0.36, 0.68], c2: [0.96, 0.82, 0.14], c3: [0.94, 0.94, 0.92] },
  { id: 31, re: /toko\s*bangunan|bahan\s*bangunan|\bmaterial\b|\btoko\s*besi\b|\btoko\s*cat\b|tb bahagia/i, kit: 'bengkel', c1: [0.76, 0.28, 0.12], c2: [0.92, 0.88, 0.78], c3: [0.24, 0.26, 0.30] },
  // 32..39: Jl. Kyai Tapa, Jakarta Barat Verified Regional Brand Slots (4x10 atlas, 1 draw call!)
  { id: 32, re: /domino/i, kit: 'dominos', c1: [0.02, 0.36, 0.64], c2: [0.84, 0.12, 0.18], c3: [0.96, 0.96, 0.96] },
  { id: 33, re: /shell.*select|deli2go/i, kit: 'shell_select_store', c1: [0.98, 0.80, 0.08], c2: [0.86, 0.11, 0.13], c3: [0.96, 0.96, 0.94] },
  { id: 34, re: /plaza toyota|toyota/i, kit: 'automotive_showroom', c1: [0.82, 0.08, 0.12], c2: [0.94, 0.95, 0.96], c3: [0.20, 0.22, 0.25] },
  { id: 35, re: /pegadaian/i, kit: 'gadai_shop', c1: [0.00, 0.48, 0.24], c2: [0.96, 0.78, 0.10], c3: [0.95, 0.96, 0.94] },
  { id: 36, re: /upnormal|o good coffee|kopi_mahasiswa/i, kit: 'upnormal_cafe', c1: [0.16, 0.17, 0.19], c2: [0.90, 0.46, 0.12], c3: [0.94, 0.92, 0.86] },
  { id: 37, re: /pos indonesia|pos_indonesia|\bkantor\s*pos\b/i, kit: 'courier_shop', c1: [0.92, 0.38, 0.10], c2: [0.12, 0.19, 0.34], c3: [0.96, 0.96, 0.94] },
  { id: 38, re: /apotek.*medika|usakti.*farma|sehat sejahtera|apotek_medika/i, kit: 'apotek_k24', c1: [0.06, 0.48, 0.36], c2: [0.96, 0.97, 0.96], c3: [0.94, 0.78, 0.14] },
  { id: 39, re: /leumart/i, kit: 'modern_mini', c1: [0.08, 0.34, 0.62], c2: [0.16, 0.66, 0.44], c3: [0.96, 0.96, 0.95] },
  // 40: Dedicated Starbucks Coffee kit (separated out of Kopi Tuku!) + 41..43 dedicated high-res street pylon faces
  { id: 40, re: /starbucks|\bsbx\b/i, kit: 'starbucks', c1: [0.00, 0.40, 0.26], c2: [0.15, 0.17, 0.18], c3: [0.54, 0.36, 0.20] },
  { id: 41, re: /$^/, kit: 'pylon_face', c1: [0.85, 0.12, 0.14], c2: [0.96, 0.80, 0.10], c3: [0.06, 0.32, 0.70] },
  { id: 42, re: /$^/, kit: 'pylon_face', c1: [0.06, 0.34, 0.72], c2: [0.95, 0.78, 0.10], c3: [0.85, 0.14, 0.14] },
  { id: 43, re: /$^/, kit: 'pylon_face', c1: [0.78, 0.08, 0.14], c2: [0.98, 0.78, 0.12], c3: [0.14, 0.18, 0.16] },
  // 44..57: Expanded City-Wide Jakarta Specialty Cafes, F&B Pavilions & Culinary Chains (8x8 square atlas = 1 draw call!)
  { id: 44, re: /kopi nako|nako/i,             kit: 'kopi_nako',       c1: [0.16, 0.17, 0.19], c2: [0.94, 0.94, 0.92], c3: [0.56, 0.38, 0.22] },
  { id: 45, re: /anomali|1\/15|ombe|common grounds|filosofi kopi/i, kit: 'anomali_coffee', c1: [0.22, 0.17, 0.14], c2: [0.88, 0.82, 0.72], c3: [0.76, 0.56, 0.28] },
  { id: 46, re: /tanamera/i,                    kit: 'tanamera_coffee', c1: [0.14, 0.15, 0.17], c2: [0.82, 0.14, 0.16], c3: [0.54, 0.36, 0.22] },
  { id: 47, re: /bakoel|batavia|cikini.*kopi|djournal/i, kit: 'heritage_cafe', c1: [0.18, 0.34, 0.24], c2: [0.92, 0.89, 0.81], c3: [0.50, 0.33, 0.19] },
  { id: 48, re: /monsieur spoon|union|paul|eric kayser|patisserie|bakery.*artisan/i, kit: 'artisan_bakery', c1: [0.14, 0.18, 0.26], c2: [0.93, 0.90, 0.84], c3: [0.78, 0.62, 0.30] },
  { id: 49, re: /hokben|hoka.*bento/i,          kit: 'hokben',          c1: [0.94, 0.50, 0.08], c2: [0.96, 0.82, 0.12], c3: [0.16, 0.18, 0.20] },
  { id: 50, re: /burger\s*king/i,          kit: 'burger_king',     c1: [0.78, 0.14, 0.14], c2: [0.96, 0.68, 0.12], c3: [0.52, 0.26, 0.18] },
  { id: 51, re: /gacoan|mie gacoan/i,           kit: 'mie_gacoan',      c1: [0.10, 0.58, 0.86], c2: [0.88, 0.14, 0.46], c3: [0.18, 0.19, 0.22] },
  { id: 52, re: /bakmi\s*gm/i,              kit: 'bakmi_gm',        c1: [0.06, 0.48, 0.30], c2: [0.95, 0.95, 0.93], c3: [0.94, 0.74, 0.14] },
  { id: 53, re: /sederhana|pagi sore|garuda.*padang|natrabu|padang.*sederhana/i, kit: 'padang_gonjong', c1: [0.06, 0.52, 0.26], c2: [0.94, 0.78, 0.16], c3: [0.80, 0.14, 0.14] },
  { id: 54, re: /chatime/i, kit: 'boba_shop',  c1: [0.48, 0.14, 0.58], c2: [0.96, 0.94, 0.98], c3: [0.96, 0.74, 0.14] },
  { id: 55, re: /solaria/i,                     kit: 'solaria_cafe',    c1: [0.46, 0.14, 0.36], c2: [0.94, 0.91, 0.86], c3: [0.64, 0.48, 0.24] },
  { id: 56, re: /richeese/i,                    kit: 'richeese',        c1: [0.84, 0.10, 0.12], c2: [0.96, 0.54, 0.10], c3: [0.14, 0.15, 0.17] },
  { id: 57, re: /kenangan.*rumah|kenangan.*heritage/i, kit: 'kopi_kenangan', c1: [0.46, 0.31, 0.24], c2: [0.92, 0.88, 0.80], c3: [0.86, 0.18, 0.20] },
  // 58..63: Jakarta Neighborhood Warung, Warteg Bahari Classic, Warkop 24 Jam, Bakso/Mie Ayam, Konter Pulsa, Cuci Steam (fills 8x8 atlas cleanly!)
  { id: 58, re: /warteg.*tegal|warteg.*dki|warung.*nasi/i, kit: 'warteg_bahari', c1: [0.08, 0.42, 0.78], c2: [0.96, 0.72, 0.12], c3: [0.86, 0.18, 0.14] },
  { id: 59, re: /warkop|burjo|warmindo|indomie/i,          kit: 'warkop_warung', c1: [0.92, 0.64, 0.12], c2: [0.48, 0.28, 0.16], c3: [0.84, 0.18, 0.14] },
  { id: 60, re: /warung.*sembako|toko.*beras|agen.*galon/i,kit: 'warung_madura', c1: [0.10, 0.40, 0.78], c2: [0.95, 0.95, 0.93], c3: [0.86, 0.16, 0.16] },
  { id: 61, re: /bakso|mie.*ayam|soto.*betawi|pecel/i,     kit: 'warkop_warung', c1: [0.88, 0.34, 0.10], c2: [0.96, 0.84, 0.20], c3: [0.68, 0.12, 0.12] },
  { id: 62, re: /pulsa|konter|brilink|\bcell\b|aksesoris.*hp/i,kit: 'warung_madura', c1: [0.06, 0.56, 0.82], c2: [0.96, 0.82, 0.14], c3: [0.10, 0.30, 0.66] },
  { id: 63, re: /cuci.*steam|steam.*motor|tambal.*ban/i,   kit: 'bengkel',       c1: [0.08, 0.28, 0.62], c2: [0.96, 0.80, 0.12], c3: [0.94, 0.95, 0.96] },
  // 64..114: Unified Real-World Cinemas (XXI/CGV/Cinepolis), Mall Flagships, Banks, SPBU & Civic Institutional Crests
  ...EXTRA_BRAND_DEFS,
];

const NON_RUKO_KITS = new Set(['mcdonalds', 'kfc', 'podium_tenant', 'cinema_marquee', 'civic_crest', 'spbu_brand']);

// Only generic trade signs can be chosen by district probabilities.
const RUKO_TRADES = [59, 60, 61, 63];
/* A building the map names after one of these chains is that chain's outlet, never a strip of ruko bays. */
const CHAIN_OUTLET_KITS = new Set(['mcdonalds', 'kfc', 'starbucks', 'hokben', 'burger_king', 'mie_gacoan', 'kopi_nako', 'richeese', 'solaria_cafe',
  'mall_fnb', 'qsr_chain', 'anomali_coffee', 'tanamera_coffee', 'bakmi_gm']);
export function namedChainOutlet(name) {
  if (!name) return null;
  const b = JKT_BRANDS.find(x => x.re.test(name));
  return b && CHAIN_OUTLET_KITS.has(b.kit) ? b : null;
}
export function rukoTenant(b, h) {
  if (b && RUKO_TRADES.includes(b.id)) return b;
  return JKT_BRANDS[RUKO_TRADES[Math.floor(((h * 997) % 1) * RUKO_TRADES.length)]];
}

export { TENANT_PROV, TENANT_PROV_NAME };
const _tenant = { brand: null, prov: TENANT_PROV.NONE };
function tenantOf(brand, prov) {
  _tenant.brand = brand || null;
  _tenant.prov = brand ? prov : TENANT_PROV.NONE;
  return _tenant;
}

function resolveRukoTenant(rName, hVal, zone, regionMeta) {
  if (rName) {
    const hit = JKT_BRANDS.find(b => b.re.test(rName));
    if (hit && !NON_RUKO_KITS.has(hit.kit) && ![13,14,30].includes(hit.id)) return tenantOf(hit, regionMeta?.verified ? TENANT_PROV.VERIFIED : TENANT_PROV.NAMED);
    return tenantOf(null, TENANT_PROV.NONE);
  }
  if (regionMeta?.noSimulated || regionMeta?.namedPlace || regionMeta?.trustedStreetFront === false) return tenantOf(null, TENANT_PROV.NONE);
  if (regionMeta?.region === 'kyai_tapa' && regionMeta.subzone) {
    const bid = pickKyaiTapaBrandId(regionMeta.subzone, hVal);
    return tenantOf(bid >= 0 ? rukoTenant(JKT_BRANDS[bid], hVal) : null, TENANT_PROV.SIMULATED);
  }
  if (regionMeta?.region === 'sudirman_gatsu' && regionMeta.subzone) {
    const bid = pickSudirmanGatsuBrandId(regionMeta.subzone, hVal);
    return tenantOf(bid >= 0 ? rukoTenant(JKT_BRANDS[bid], hVal) : null, TENANT_PROV.SIMULATED);
  }
  let brandRate = zone === 'cbd' || zone === 'hub' ? 0.56 : zone === 'kampung' ? 0.30 : 0.46;
  if (regionMeta?.isResidentialBlock && !regionMeta?.isCommercialStreet && (regionMeta.roadClass || 0) <= 2) {
    brandRate = 0.14;
  } else if (regionMeta?.vehicleAccess === false) {
    brandRate = Math.min(brandRate, 0.20);
  }
  if (hVal > brandRate) return tenantOf(null, TENANT_PROV.NONE);
  const p = hVal / brandRate;
  if (regionMeta?.district) {
    const dBid = pickDistrictRukoBrandId(regionMeta.district, p);
    if (dBid >= 0 && JKT_BRANDS[dBid]) return tenantOf(rukoTenant(JKT_BRANDS[dBid], hVal), TENANT_PROV.SIMULATED);
  }
  return tenantOf(rukoTenant(null, hVal), TENANT_PROV.SIMULATED);
}

/**
 * Ruko tenant for one bay. Only a source name licenses a chain; a real place name with no
 * chain match stays unbranded; district pools fill unknown frontages as `simulated`, never on Tier A hosts.
 * Pass `out` to receive `out.provenance` (TENANT_PROV).
 */
export function pickRukoBrand(rName, hVal, zone = 'mixed', regionMeta = null, out = null) {
  const t = resolveRukoTenant(rName, hVal, zone, regionMeta);
  if (out) out.provenance = t.prov;
  return t.brand;
}


export function pickCommercialBrand(rName, hVal, l, H, A, mh = 0, t = '', regionMeta = null, out = null) {
  const r = resolveCommercialTenant(rName, hVal, l, H, A, mh, t, regionMeta);
  if (out) out.provenance = r.prov;
  return r.brand;
}

function resolveCommercialTenant(rName, hVal, l, H, A, mh, t, regionMeta) {
  if (mh > 0.5 || H > 18 || H < 3.4 || l < 4.5 || A > 2200) return tenantOf(null, TENANT_PROV.NONE);
  if (rName) {
    const hit = JKT_BRANDS.find(b => b.re.test(rName));
    if (hit && ![13,14,30].includes(hit.id) && hit.kit !== 'civic_crest' && hit.kit !== 'spbu_brand' && hit.kit !== 'cinema_marquee')
      return tenantOf(hit, regionMeta?.verified ? TENANT_PROV.VERIFIED : TENANT_PROV.NAMED);
  }
  /* No name, no chain: a McDonald's or a Starbucks is drawn only where the map names one. Unnamed shops go to the ruko trades. */
  return tenantOf(null, TENANT_PROV.NONE);
}

function makeLocalEdgeFrameFromP(P, uCenter, mh, spanLen) {
  const [ox, oz] = P(uCenter, 0);
  const [tx1, tz1] = P(uCenter + 1, 0);
  const [nx1, nz1] = P(uCenter, 1);
  return createEdgeFrame(ox, oz, tx1 - ox, tz1 - oz, nx1 - ox, nz1 - oz, mh, spanLen);
}

function makePerpPylonFrameFromP(P, uPos, oPos, mh) {
  const [px, pz] = P(uPos, oPos);
  const [tx1, tz1] = P(uPos + 1, oPos);
  const [nx1, nz1] = P(uPos, oPos + 1);
  const tx = tx1 - px, tz = tz1 - pz;
  const nx = nx1 - px, nz = nz1 - pz;
  return createEdgeFrame(px, pz, -nx, -nz, tx, tz, mh, 2.0);
}

function pushFlushSocketSigns(BRAND_SIGNS, sock, brandId) {
  if (!sock || !Number.isFinite(brandId) || BRAND_SIGNS.length >= 24000) return;
  BRAND_SIGNS.push([sock.front.x, sock.front.y, sock.front.z, sock.front.ang, sock.sw, sock.sh, brandId]);
  if (BRAND_SIGNS.length < 24000) {
    BRAND_SIGNS.push([sock.back.x, sock.back.y, sock.back.z, sock.back.ang, sock.sw, sock.sh, brandId]);
  }
}

function pushFlushCanopySign(BRAND_SIGNS, anchor, maxW, fracH, brandId, sink = null, ef = null, cabOpts = null) {
  if (!anchor || !Number.isFinite(brandId) || BRAND_SIGNS.length >= 24000) return;
  if (sink && ef) {
    const sf = buildMountedLightboxSign(sink, ef, anchor, {
      maxW,
      maxH: anchor.fasciaH * fracH,
      ...(cabOpts || {}),
    });
    if (sf) {
      BRAND_SIGNS.push([sf.x, sf.y, sf.z, sf.ang, sf.sw, sf.sh, brandId]);
      return;
    }
  }
  const { sw, sh } = fitBrandSign(Math.min(anchor.width * 0.78, maxW), anchor.fasciaH * fracH, BRAND_ATLAS_ASPECT);
  BRAND_SIGNS.push([anchor.worldX, anchor.worldY, anchor.worldZ, anchor.rotY, sw, sh, brandId]);
}

/**
 * Emit a grounded roadside pylon WITH real double-sided brand sign faces (fixes zero-sign pylons!).
 * Uses `buildGroundedPylon` when `sink` is available, or flush double-sided signs on fallback `pylon` primitive.
 */
function emitBrandedStreetPylon({ sink, add, P, ang, uPos, oPos, mh, height, style, poleCol, accentCol, cabinetCol, brandId, BRAND_SIGNS, ledger }) {
  if (ledger && ledger.hasKind('pylon')) return;
  if (ledger && !ledger.tryReserve(uPos - 0.65, uPos + 0.65, oPos - 0.65, oPos + 0.65, 'pylon', 0.10)) return;
  if (sink) {
    const pyEf = makePerpPylonFrameFromP(P, uPos, oPos, mh);
    const sock = buildGroundedPylon(sink, pyEf, {
      u: 0, o: 0, height, style,
      poleCol, accentCol, cabinetCol,
      boxW: style === 'twin_monolith' ? 1.56 : 1.48,
      boxH: 0.88,
      boxD: 0.22,
    });
    pushFlushSocketSigns(BRAND_SIGNS, sock, brandId);
  } else {
    const [px, pz] = P(uPos, oPos);
    const pyAng = ang + Math.PI * 0.5;
    const snX = Math.sin(pyAng), snZ = Math.cos(pyAng);
    const { sw, sh } = fitBrandSign(1.42, 0.72, BRAND_ATLAS_ASPECT);
    const pySx = (sw + 0.14) / 0.76;
    const pySz = 0.88;
    add('pylon', px, mh, pz, pyAng, pySx, height, pySz, poleCol);
    if (Number.isFinite(brandId) && BRAND_SIGNS.length < 24000) {
      // Exact flush offset against `pylon` unit backlit panel half-depth (`0.12 * pySz + 0.018` -> ZERO air gap!)
      const flushOff = 0.12 * pySz + 0.018;
      const signY = mh + height * 0.80;
      BRAND_SIGNS.push([px + snX * flushOff, signY, pz + snZ * flushOff, pyAng, sw, sh, brandId]);
      if (BRAND_SIGNS.length < 24000) {
        BRAND_SIGNS.push([px - snX * flushOff, signY, pz - snZ * flushOff, pyAng + Math.PI, sw, sh, brandId]);
      }
    }
  }
}

/**
 * Emit a complete photo-accurate Jakarta Ruko bay (architecture + signage + environmental forecourt).
 */
export function emitRukoUnit(p) {
  const {
    at, add, P, ang, um, w, uw, mh, GF, fl, y1, nF, roof, deep,
    brand, q, paint, conc, frameC, DARK, WHITE, WOOD,
    SIGN, ROLLC, GOODS, AWNC, GRC, TANK, inSafeRoof, BRAND_SIGNS,
    bld = null, frame = null,
  } = p;

  const sink = bld ? makeProceduralSink(bld) : null;
  const bayEf = sink ? makeLocalEdgeFrameFromP(P, um, mh, w) : null;
  const ledger = frame?.ledger || null;

  const rClrR = mh < 0.5 ? p.rClrR : 0;
  const maxCan = mh < 0.5 ? p.maxCan : 0.85;
  const TEAK = [0.46, 0.30, 0.17], SLATE = [0.24, 0.26, 0.30], TRAV = [0.85, 0.80, 0.72];
  const ROST = [0.64, 0.34, 0.22], ANDESITE = [0.22, 0.23, 0.24], CHOC = [0.44, 0.31, 0.25];
  const CREAM = [0.91, 0.88, 0.81], LIME_W = [0.22, 0.76, 0.14], BUTTER = [0.90, 0.83, 0.34];
  const LEAF = [0.20, 0.46, 0.20], TURQ = [0.24, 0.56, 0.62], NAVY_S = [0.14, 0.24, 0.38];
  const COOL_WIN = [0.86, 0.94, 1.00], WARM_WIN = [1.00, 0.80, 0.52], NEON_WIN = [0.96, 0.96, 0.76];

  const signW = Math.max(1.85, Math.min(w - 0.26, 4.1));
  const signH = Math.min(1.04, Math.max(0.78, signW * 0.42));

  const putBrandAt = (uPos, zOut, yBot, maxW, maxH, cabCol, br = brand) => {
    const { sw, sh } = fitBrandSign(maxW, maxH, BRAND_ATLAS_ASPECT);
    at('box', uPos, zOut - 0.18, yBot, sw + 0.14, sh + 0.10, 0.18, cabCol);
    if (br && BRAND_SIGNS.length < 24000) {
      const [bx, bz] = P(uPos, zOut + 0.018);
      BRAND_SIGNS.push([bx, yBot + (sh + 0.10) * 0.5, bz, ang, sw, sh, br.id]);
    }
  };

  const regionMeta = p.regionMeta || null;
  const isKyaiTapa = regionMeta?.region === 'kyai_tapa';
  const isSudGatsu = regionMeta?.region === 'sudirman_gatsu';
  const dist = regionMeta?.district || '';
  const kit = brand
    ? brand.kit
    : isKyaiTapa
      ? pickKyaiTapaRukoKit(regionMeta.subzone, q(77), regionMeta.ktKit)
      : isSudGatsu
        ? pickSudirmanGatsuRukoKit(regionMeta.subzone, q(77), regionMeta.sgKit)
        : (dist === 'kebayoran_senopati' || dist === 'menteng_elite' || dist === 'kebayoran_elite')
          ? (q(77) < 0.56 ? 'senopati_boutique' : q(77) < 0.84 ? 'ruko_modern_2026' : 'sudirman_office_arcade')
          : (dist === 'pasar_baru_senen' || dist === 'cikini_sabang')
            ? (q(77) < 0.42 ? 'ruko_peranakan' : q(77) < 0.78 ? 'ruko_pasar_baru' : 'ruko_modern_2026')
            : (dist === 'tanah_abang_kampung')
              ? (q(77) < 0.44 ? 'ruko_90s' : q(77) < 0.76 ? 'kyai_tapa_90s_ruko' : 'student_kos_shophouse')
              : (dist === 'benhil_setiabudi' || dist === 'patra_kuningan')
                ? (q(77) < 0.44 ? 'sudirman_office_arcade' : q(77) < 0.74 ? 'ruko_modern_2026' : 'kyai_tapa_90s_ruko')
                : (dist === 'tomang_kemanggisan')
                  ? (q(77) < 0.36 ? 'kyai_tapa_90s_ruko' : q(77) < 0.68 ? 'student_kos_shophouse' : 'ruko_modern_2026')
                  : (q(77) < 0.28 ? 'ruko_modern_2026'
                    : q(77) < 0.52 ? 'ruko_pasar_baru'
                    : q(77) < 0.74 ? 'ruko_peranakan'
                    : 'ruko_90s');

  /* ======================================================================
     1) INDOMARET STANDAR (Distinct colonnaded deep porch ~1.95 m on grounded
        steel columns + concrete plinth boots, recessed 3-bay dark storefront,
        gooseneck lamps, yellow hanging banners, UMKM gerobak, blue/yellow bin!)
     ====================================================================== */
  if (kit === 'indomaret_std') {
    const cd = Math.min(2.02, Math.max(1.38, maxCan + 0.18)), cy = mh + GF - 0.22;
    if (sink && bayEf) {
      buildPlinthAndCurbRamp(sink, bayEf, {
        uCenter: 0, width: w, plinthDepth: Math.min(cd, Math.max(0.85, rClrR - 0.55)),
        plinthH: 0.20, rampU: -w * 0.30, rampW: Math.min(1.25, w * 0.28), tileCol: [0.82, 0.80, 0.76],
      });
      buildRecessedStorefrontBay(sink, bayEf, {
        uCenter: 0, width: w * 0.96, yBot: 0.20, height: GF - 0.44,
        bayPitch: Math.max(1.35, (w * 0.96 - 0.64) / 3), pierW: 0.30, pierDepth: 0.48,
        frameCol: [0.20, 0.22, 0.26], pierCol: [0.88, 0.89, 0.90], glassCol: COOL_WIN, hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.04, ySoffit: GF - 0.22, fasciaH: 1.04, depth: cd,
        support: 'columns', fasciaCol: brand.c3, stripeCol1: brand.c1, stripeCol2: brand.c2,
        soffitCol: [0.90, 0.92, 0.94], steelCol: [0.74, 0.77, 0.80], plinthCol: [0.46, 0.48, 0.50],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(w - 0.14, 4.4), 0.78, brand.id, sink, bayEf, { frameCol: WHITE, trimCol: brand.c1 });
    } else {
      at('box', um, 0.02, mh, w - 0.02, 0.20, Math.min(cd, 1.35), [0.82, 0.80, 0.76]); // deeper veranda plinth
      at('winShop', um, 0.04, mh + 0.20, w * 0.92, GF - 0.52, 1, COOL_WIN);
      at('box', um + w * 0.44, 0.08, mh + 0.20, 0.28, GF - 0.55, 0.22, [0.62, 0.60, 0.54]);
      // Deep colonnaded porch canopy on grounded stone plinth boots + steel columns
      at('box', um, 0.02, cy, w - 0.02, 0.16, cd, [0.88, 0.90, 0.92]);
      for (const sd of [-1, 1]) {
        at('box', um + sd * (w * 0.44), cd - 0.18, mh, 0.28, 0.42, 0.28, [0.46, 0.48, 0.50]);
        at('col', um + sd * (w * 0.44), cd - 0.18, mh + 0.40, 0.14, cy - mh - 0.40, 0.14, [0.76, 0.78, 0.80]);
      }
      putBrandAt(um, cd + 0.02, cy + 0.14, Math.min(w - 0.14, 4.4), Math.min(1.02, signH * 1.05), brand.c1);
    }
    // 3 gooseneck floodlight arms poking over top of fascia
    at('floodArm', um, cd - 0.08, cy + 1.04, Math.min(w * 0.82, 3.8), 1, 1, [0.95, 0.95, 0.92]);
    // Yellow hanging price promo banners dangling from front canopy lip
    if (w > 3.2) {
      at('banner', um - w * 0.24, cd - 0.06, cy - 0.56, Math.min(1.45, w * 0.36), 0.54, 1, [0.96, 0.84, 0.14]);
      at('banner', um + w * 0.22, cd - 0.06, cy - 0.54, Math.min(1.35, w * 0.34), 0.50, 1, [0.90, 0.34, 0.14]);
    }
    if (rClrR > 1.85) {
      if (q(41) < 0.62 && w > 3.6) {
        const gu = um - w * 0.30, go = Math.min(1.45, rClrR - 0.85);
        if (!ledger || ledger.tryReserve(gu - 0.7, gu + 0.7, go - 0.6, go + 0.6, 'ruko_cart', 0.10)) {
          const [gx, gz] = P(gu, go);
          add('cart', gx, mh, gz, ang, 0.92, 0.92, 0.92, q(42) < 0.5 ? [0.92, 0.38, 0.12] : [0.14, 0.44, 0.78]);
        }
      }
      const bu = um + w * 0.40, bo = Math.min(1.05, rClrR - 0.70);
      if (!ledger || ledger.tryReserve(bu - 0.32, bu + 0.32, bo - 0.32, bo + 0.32, 'ruko_bin', 0.08)) {
        const [bx0, bz0] = P(bu, bo);
        add('bin', bx0, mh, bz0, ang, 1, 1, 1, [0.12, 0.40, 0.78]);
      }
      if (rClrR > 2.65) {
        const mu = um + w * 0.05, mo = Math.min(2.25, rClrR - 0.95);
        if (!ledger || ledger.tryReserve(mu - 0.95, mu + 0.95, mo - 0.75, mo + 0.75, 'ruko_moto', 0.10)) {
          const [mx, mz] = P(mu, mo);
          add('motoPark', mx, mh, mz, ang + (q(44) - 0.5) * 0.25, 1, 1, 1, [1, 1, 1]);
        }
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, [0.84, 0.84, 0.82]);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.65, w * 0.80, fl * 0.54, 1, DARK);
        if (q(34 + f) < 0.65) {
          if (sink && bayEf) buildWallBracketedAC(sink, bayEf, { u: w * 0.34, y: yb - mh + 0.45, o: 0.12 });
          else at('ac', um + w * 0.34, 0.22, yb + 0.45, 1, 1, 1, WHITE);
        }
      }
    }
  } else if (kit === 'indomaret_pt') {
    /* ======================================================================
       2) INDOMARET POINT (Deep white colonnaded arcade porch on grounded piers,
          recessed storefront bay, Point Coffee bistro, standing roll-up banners,
          ATM blade, & wall-bracketed ACs above fascia!)
       ====================================================================== */
    const cd = Math.min(1.92, Math.max(1.35, maxCan + 0.12)), cy = mh + GF - 0.16;
    if (sink && bayEf) {
      buildPlinthAndCurbRamp(sink, bayEf, {
        uCenter: 0, width: w, plinthDepth: Math.min(cd, Math.max(0.95, rClrR - 0.55)),
        plinthH: 0.18, rampU: w * 0.30, rampW: Math.min(1.25, w * 0.28), tileCol: [0.78, 0.78, 0.76],
      });
      buildRecessedStorefrontBay(sink, bayEf, {
        uCenter: 0, width: w * 0.96, yBot: 0.18, height: GF - 0.40,
        bayPitch: Math.max(1.35, (w * 0.96 - 0.64) / 3), pierW: 0.32, pierDepth: 0.50,
        frameCol: [0.18, 0.20, 0.24], pierCol: WHITE, glassCol: COOL_WIN, hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.04, ySoffit: GF - 0.18, fasciaH: 1.06, depth: cd,
        support: 'columns', fasciaCol: WHITE, stripeCol1: brand.c1, stripeCol2: brand.c2,
        soffitCol: WHITE, steelCol: WHITE, plinthCol: [0.42, 0.44, 0.47],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, signW, 0.78, brand.id, sink, bayEf, { frameCol: WHITE, trimCol: brand.c1 });
    } else {
      at('box', um, 0.02, mh, w - 0.02, 0.16, cd, [0.76, 0.76, 0.74]);
      at('winShop', um, 0.04, mh + 0.16, w * 0.94, GF - 0.42, 1, COOL_WIN);
      at('box', um, 0.02, cy, w - 0.02, 0.26, cd, [0.92, 0.92, 0.90]);
      for (const sd of [-1, 1]) {
        at('box', um + sd * (w * 0.45), cd - 0.26, mh, 0.34, 0.42, 0.34, [0.42, 0.44, 0.47]);
        at('box', um + sd * (w * 0.45), cd - 0.26, mh + 0.40, 0.26, cy - mh - 0.40, 0.26, WHITE);
      }
      putBrandAt(um, cd + 0.02, cy + 0.20, signW, signH * 1.04, WHITE);
    }
    if (rClrR > 1.55) {
      at('banner', um - w * 0.22, cd - 0.14, mh + 0.18, 0.58, 1.48, 1, [0.96, 0.94, 0.86]);
      at('banner', um + w * 0.22, cd - 0.14, mh + 0.18, 0.58, 1.48, 1, [0.88, 0.18, 0.18]);
      at('blade', um - w * 0.34, cd - 0.12, mh + GF - 1.15, 0.65, 0.55, 0.75, [0.16, 0.28, 0.52]);
      if (rClrR > 2.2) {
        const bu = um - w * 0.32, bo = Math.min(1.55, rClrR - 0.75);
        if (!ledger || ledger.tryReserve(bu - 0.65, bu + 0.65, bo - 0.65, bo + 0.65, 'ruko_bistro', 0.10)) {
          const [bx0, bz0] = P(bu, bo);
          add('bistro', bx0, mh, bz0, ang, 0.95, 0.95, 0.95, [0.22, 0.24, 0.26]);
        }
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, WHITE);
      for (const sd of [-0.32, 0.32]) {
        if (sink && bayEf) buildWallBracketedAC(sink, bayEf, { u: sd * w, y: GF + 0.25, o: 0.12 });
        else at('ac', um + sd * w, 0.22, mh + GF + 0.25, 1, 1, 1, WHITE);
      }
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.85, w * 0.82, fl * 0.48, 1, DARK);
      }
    }
  } else if (kit === 'alfamart') {
    /* ======================================================================
       3) ALFAMART / ALFAMIDI (Distinct grey-clay cantilevered silhouette vs Indomaret!
          Stepped cantilevered red-yellow-white fascia on diagonal corner knee-brackets
          with ZERO front columns, recessed 4-bay silver-aluminum storefront >= 0.45 m,
          raised 2-step ceramic veranda plinth + trolley ramp, wall-bracketed AC,
          & flanking yellow bin beside pier — NEVER blocking door!)
       ====================================================================== */
    const cd = Math.min(1.38, maxCan), cy = mh + GF - 0.18;
    const stepD = Math.min(1.10, Math.max(0.65, rClrR - 0.55));
    if (sink && bayEf) {
      buildPlinthAndCurbRamp(sink, bayEf, {
        uCenter: 0, width: w, plinthDepth: stepD, plinthH: 0.24,
        rampU: w * 0.32, rampW: Math.min(1.25, w * 0.28), tileCol: [0.92, 0.92, 0.90],
      });
      buildRecessedStorefrontBay(sink, bayEf, {
        uCenter: 0, width: w * 0.96, yBot: 0.24, height: GF - 0.48,
        bayPitch: Math.max(0.95, (w * 0.96 - 0.64) / 4), pierW: 0.32, pierDepth: 0.48,
        frameCol: [0.76, 0.79, 0.82], pierCol: [0.94, 0.94, 0.92], glassCol: COOL_WIN, hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.10, ySoffit: GF - 0.20, fasciaH: 1.22, depth: cd,
        support: 'corner_brackets', fasciaCol: brand.c1, stripeCol1: brand.c2, stripeCol2: WHITE,
        soffitCol: [0.95, 0.95, 0.94], steelCol: [0.24, 0.26, 0.29],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(w - 0.16, 4.1), 0.76, brand.id, sink, bayEf, { frameCol: WHITE, trimCol: brand.c1 });
    } else {
      // Fallback: 2-step white ceramic veranda + recessed piers + anchored cantileverVisor (NO columns!)
      at('box', um, 0.02, mh, w - 0.02, 0.14, stepD, [0.91, 0.91, 0.89]);
      at('box', um, 0.02, mh + 0.14, w - 0.04, 0.12, stepD * 0.62, [0.95, 0.95, 0.93]);
      at('winShop', um, 0.05, mh + 0.26, w * 0.84, GF - 0.52, 1, COOL_WIN);
      for (const sd of [-0.46, 0.46]) {
        at('box', um + sd * w, 0.06, mh + 0.26, 0.32, GF - 0.44, 0.48, [0.94, 0.94, 0.92]); // deep 0.48m flanking piers
      }
      at('cantileverVisor', um, 0.06, cy - 0.06, w + 0.06, 1.0, cd, [0.94, 0.94, 0.93]);
      const fasH = Math.max(0.98, signH * 1.08);
      at('box', um, cd - 0.24, cy + 0.08 + fasH * 0.34, w + 0.08, fasH * 0.66, 0.28, brand.c1);
      at('box', um, cd - 0.24, cy + 0.08,               w + 0.08, fasH * 0.34, 0.28, brand.c2);
      at('box', um, cd - 0.22, cy + 0.08 + fasH * 0.33, w + 0.10, 0.045, 0.31, WHITE);
      for (const sd of [-0.48, -0.25, 0.25, 0.48]) {
        at('box', um + sd * w, cd - 0.20, cy + 0.06, 0.055, fasH + 0.04, 0.32, WHITE);
      }
      putBrandAt(um, cd + 0.02, cy + 0.10, Math.min(w - 0.18, 4.1), fasH - 0.06, brand.c1);
    }
    if (rClrR > 1.65) {
      // Flanking yellow bin beside left concrete pier (NEVER blocking center door!)
      const bu = um - w * 0.38, bo = Math.min(stepD + 0.32, rClrR - 0.62);
      if (!ledger || ledger.tryReserve(bu - 0.35, bu + 0.35, bo - 0.35, bo + 0.35, 'ruko_bin', 0.08)) {
        if (w >= 4.4 && q(43) < 0.48) {
          const [spX, spZ] = P(um - w * 0.24, Math.min(0.68, rClrR - 0.95));
          add('miniSideProps', spX, mh + 0.24, spZ, ang, 0.80, 0.80, 0.80, [1, 1, 1]);
        } else {
          const [bx0, bz0] = P(bu, bo);
          add('bin', bx0, mh, bz0, ang, 0.95, 0.95, 0.95, [0.95, 0.76, 0.10]);
        }
      }
      if (rClrR > 2.65 && q(45) < 0.62) {
        const mu = um + w * 0.14, mo = Math.min(2.15, rClrR - 0.95);
        if (!ledger || ledger.tryReserve(mu - 0.95, mu + 0.95, mo - 0.75, mo + 0.75, 'ruko_moto', 0.10)) {
          const [mx, mz] = P(mu, mo);
          add('motoPark', mx, mh, mz, ang + 0.18, 1, 1, 1, [1, 1, 1]);
        }
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, [0.94, 0.94, 0.93]);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.65, w * 0.78, fl * 0.54, 1, DARK);
        if (q(34 + f) < 0.62) {
          if (sink && bayEf) buildWallBracketedAC(sink, bayEf, { u: -w * 0.34, y: yb - mh + 0.45, o: 0.12 });
          else at('ac', um - w * 0.34, 0.22, yb + 0.45, 1, 1, 1, WHITE);
        }
      }
    }
  } else if (kit === 'starbucks') {
    /* ======================================================================
       3B) STARBUCKS COFFEE (Dedicated architectural kit — matte espresso-charcoal
           aluminum frame, warm vertical teak timber louvers, warm 3000K glazing,
           slim dark-wood soffit canopy, 3D glowing emerald Siren medallion, &
           outdoor emerald patio umbrella + bistro terrace!)
       ====================================================================== */
    const SBX_GRN = [0.00, 0.40, 0.26], SBX_DARK = [0.14, 0.16, 0.17];
    const cd = Math.min(1.70, maxCan), cy = mh + GF - 0.14;
    // Dark granite plinth + floor-to-ceiling warm 3000K café glazing
    at('box', um, 0.02, mh, w - 0.02, 0.20, 0.52, ANDESITE);
    at('winShop', um, 0.05, mh + 0.20, w * 0.88, GF - 0.38, 1, WARM_WIN);
    // Flanking dark espresso-charcoal pilasters + warm teak vertical timber louver trim
    for (const sd of [-0.46, 0.46]) {
      at('box', um + sd * w, 0.06, mh + 0.20, 0.24, GF - 0.20, 0.28, SBX_DARK);
      at('box', um + sd * w * 0.88, 0.10, mh + 0.20, 0.10, GF - 0.24, 0.22, TEAK);
    }
    // Deep matte-black cantilevered canopy with warm ribbed teak wood soffit!
    at('box', um, 0.02, cy, w + 0.04, 0.18, cd, SBX_DARK);
    at('box', um, 0.04, cy - 0.06, w - 0.04, 0.06, Math.max(0.55, cd - 0.10), TEAK);
    // Dark charcoal fascia + emerald Starbucks sign + sculpted 3D glowing Siren medallion!
    at('box', um, 0.04, cy + 0.18, w + 0.04, 1.05, 0.30, SBX_DARK);
    putBrandAt(um - w * 0.08, 0.30, cy + 0.26, Math.min(w * 0.66, 3.4), Math.min(0.88, signH * 0.94), SBX_DARK);
    const [sdX, sdZ] = P(um + w * 0.38, 0.38);
    add('sirenDisc', sdX, cy + 0.22, sdZ, ang, 0.92, 0.92, 0.92, [1, 1, 1]);
    // Outdoor Starbucks bistro terrace + emerald umbrella + tropical palm planter!
    if (rClrR > 1.85) {
      const [ux, uz] = P(um - w * 0.22, Math.min(1.55, rClrR - 0.78));
      add('umbrella', ux, mh, uz, ang, 0.92, 0.94, 0.92, SBX_GRN);
      const [px, pz] = P(um + w * 0.34, Math.min(1.15, rClrR - 0.65));
      add('palmPot', px, mh, pz, ang, 0.80, 0.85, 0.80, [1, 1, 1]);
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, SBX_DARK);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.22, yb + 0.42, w * 0.78, fl * 0.58, 1, DARK);
        // Vertical warm teak timber slats accenting 2nd floor Starbucks lounge
        for (let ks = 0; ks < 4; ks++) {
          at('box', um - w * 0.44 + ks * 0.16, 0.26, yb + 0.18, 0.07, fl * 0.82, 0.14, TEAK);
        }
      }
    }
  } else if (kit === 'kopi_kenangan') {
    /* ======================================================================
       4) KOPI KENANGAN MODERN (Ruko Mardani JakPus photo!):
          Warm terracotta-chocolate thick chamfered fascia + cream soffit,
          black split-face andesite column plinths, corner-protruding red heart,
          circular lollipop BUKA 24 JAM pole sign!
       ====================================================================== */
    const cd = Math.min(1.55, maxCan), cy = mh + GF - 0.12;
    // Flanking columns clad in dark split-face black andesite at base + chocolate stucco above!
    for (const sd of [-1, 1]) {
      at('box', um + sd * (w * 0.43), 0.03, mh, w * 0.15, GF * 0.56, 0.48, ANDESITE);
      at('box', um + sd * (w * 0.43), 0.03, mh + GF * 0.56, w * 0.15, GF * 0.44, 0.44, CHOC);
    }
    at('winShop', um, 0.05, mh + 0.10, w * 0.74, GF - 0.34, 1, WARM_WIN);
    // Warm cream soffit underside + thick matte terracotta-chocolate monolithic canopy fascia!
    at('box', um, 0.04, cy - 0.08, w - 0.02, 0.10, cd, CREAM);
    at('box', um, 0.03, cy + 0.02, w - 0.02, 1.55, cd + 0.08, CHOC);
    putBrandAt(um - w * 0.04, cd + 0.12, cy + 0.28, signW * 0.92, signH * 0.92, CHOC);
    // Protruding 3D red heart accent sticking past the right corner edge!
    at('box', um + w * 0.48, cd + 0.06, cy + 0.95, 0.44, 0.56, 0.14, [0.86, 0.16, 0.20]);
    // Freestanding circular lollipop 24-JAM pole sign + bistro/moto forecourt
    if (rClrR > 1.75) {
      const [lx, lz] = P(um + w * 0.44, Math.min(1.55, rClrR - 0.65));
      add('lollipop', lx, mh, lz, ang, 1, 1, 1, [0.84, 0.16, 0.18]);
      if (rClrR > 2.4 && q(46) < 0.65) {
        const [mx, mz] = P(um - w * 0.15, Math.min(1.95, rClrR - 0.9));
        add('motoPark', mx, mh, mz, ang - 0.12, 0.95, 0.95, 0.95, [1, 1, 1]);
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF + 1.45, w - 0.02, Math.max(0.2, y1 - mh - GF - 1.45), 0.16, CHOC);
      for (let f = 1; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.55, w * 0.72, fl * 0.52, 1, DARK);
      }
    }
  } else if (kit === 'janji_jiwa') {
    /* ======================================================================
       5) JANJI JIWA / JIWA TOAST (ARDAYA architect photo!):
          Full 2nd-floor matte-black vertical steel-slat cage + floating white
          signage, dark steel truss downlight canopy, raised dark-brick terrace
          with perforated railing + steps + parked scooters!
       ====================================================================== */
    const cd = Math.min(1.55, maxCan), cy = mh + GF - 0.15;
    at('box', um, 0.03, mh, w - 0.02, GF, 0.16, [0.14, 0.14, 0.16]);
    at('winShop', um + w * 0.04, 0.22, mh + 0.55, w * 0.76, GF - 0.85, 1, WARM_WIN);
    // Dark steel truss canopy overhanging raised terrace
    at('box', um, 0.04, cy, w - 0.02, 0.14, cd, [0.15, 0.16, 0.18]);
    // Raised black-brick terrace plinth on left + concrete entry stairs on right!
    if (rClrR > 1.75) {
      const td = Math.min(1.45, rClrR - 0.65);
      at('box', um - w * 0.16, 0.04, mh, w * 0.56, 0.65, td, [0.24, 0.25, 0.27]); // dark brick plinth
      at('grille', um - w * 0.16, td + 0.02, mh + 0.65, w * 0.54, 0.82, 1, DARK); // perforated steel railing
      at('box', um + w * 0.30, 0.04, mh, w * 0.32, 0.22, td, [0.64, 0.63, 0.60]); // step 1
      at('box', um + w * 0.30, 0.04, mh + 0.22, w * 0.32, 0.22, td * 0.65, [0.68, 0.67, 0.64]); // step 2
      at('box', um + w * 0.30, 0.04, mh + 0.44, w * 0.32, 0.21, td * 0.35, [0.72, 0.71, 0.68]); // step 3
      if (rClrR > 2.45) {
        const [mx, mz] = P(um - w * 0.22, Math.min(td + 0.68, rClrR - 0.80));
        add('motoPark', mx, mh, mz, ang + 0.25, 0.95, 0.95, 0.95, [1, 1, 1]);
      }
    }
    if (nF) {
      const h2 = y1 - mh - GF;
      at('box', um, 0.03, mh + GF, w - 0.02, h2, 0.16, [0.16, 0.17, 0.19]);
      // Full-height matte-black vertical steel-slat cage secondary skin!
      const nBars = Math.min(9, Math.max(5, Math.floor(w * 1.9)));
      for (let bi = 0; bi < nBars; bi++) {
        const bu = um - w * 0.45 + (w * 0.90) * (bi / Math.max(1, nBars - 1));
        at('box', bu, 0.42, mh + GF + 0.05, 0.055, h2 + (roof ? 0.65 : 0), 0.10, DARK);
      }
      // Projecting horizontal steel cage frame rails
      at('box', um, 0.20, mh + GF + 0.05, w * 0.94, 0.12, 0.36, DARK);
      at('box', um, 0.20, y1 + (roof ? 0.65 : -0.14), w * 0.94, 0.12, 0.36, DARK);
      putBrandAt(um, 0.56, mh + GF + Math.min(1.05, h2 * 0.35), signW * 0.94, signH * 1.05, DARK);
    } else {
      putBrandAt(um, cd + 0.04, cy + 0.14, signW * 0.92, signH * 0.92, DARK);
    }
  } else if (kit === 'fore_coffee') {
    /* ======================================================================
       6) FORE COFFEE (Modern Glasshouse Cafe):
          Recessed full-height white aluminum-mullion glass bay + warm interior,
          anchored tension-rod diagonal-bracket canopy with teak wood soffit
          (FIXED missing diagonal brackets!), timber terrace pergola + planters!
       ====================================================================== */
    const cd = Math.min(1.55, Math.max(1.05, maxCan)), cy = mh + GF - 0.16;
    if (sink && bayEf) {
      buildRecessedStorefrontBay(sink, bayEf, {
        uCenter: 0, width: w * 0.96, yBot: 0.08, height: GF - 0.26,
        bayPitch: 1.15, pierW: 0.22, pierDepth: 0.46,
        frameCol: WHITE, pierCol: [0.95, 0.95, 0.92], glassCol: WARM_WIN, hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.04, ySoffit: GF - 0.18, fasciaH: 0.52, depth: cd,
        support: 'tension_rods', fasciaCol: [0.95, 0.95, 0.92], stripeCol1: [0.10, 0.42, 0.25],
        soffitCol: TEAK, steelCol: WHITE,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, signW * 0.84, 0.76, brand.id, sink, bayEf, { frameCol: [0.95, 0.95, 0.92], trimCol: [0.10, 0.42, 0.25] });
    } else {
      at('box', um, 0.03, mh, w - 0.02, GF, 0.14, [0.94, 0.94, 0.91]);
      at('winShop', um, 0.18, mh + 0.08, w * 0.90, GF - 0.26, 1, WARM_WIN);
      for (const sd of [-0.46, 0.46]) at('box', um + sd * w, 0.14, mh, 0.18, GF + 0.15, 0.34, WHITE);
      // Anchored diagonal tension-rod visor + warm teak soffit (ZERO floating overhang!)
      at('cantileverVisor', um, 0.12, cy, w - 0.02, 1.05, cd, [0.94, 0.94, 0.92]);
      at('box', um, 0.10, cy - 0.04, w - 0.08, 0.08, Math.max(0.55, cd - 0.14), TEAK);
      putBrandAt(um, 0.32, mh + GF * 0.56, signW * 0.80, signH * 0.78, [0.95, 0.95, 0.92]);
    }
    // Timber terrace pergola slats + bistro seating + lush planters
    if (rClrR > 1.75) {
      at('trellis', um, 0.12, cy - 0.02, w * 0.86, 0.14, Math.min(1.45, cd), TEAK);
      const [bx0, bz0] = P(um - w * 0.22, Math.min(1.25, rClrR - 0.70));
      add('bistro', bx0, mh, bz0, ang, 1, 1, 1, [0.84, 0.76, 0.64]);
      const [px, pz] = P(um + w * 0.34, Math.min(0.95, rClrR - 0.65));
      add('palmPot', px, mh, pz, ang, 0.76, 0.80, 0.76, [1, 1, 1]);
      const [ax, az] = P(um + w * 0.12, Math.min(1.35, rClrR - 0.65));
      add('aframe', ax, mh, az, ang + 0.18, 0.9, 0.9, 0.9, [0.10, 0.42, 0.25]);
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, [0.94, 0.93, 0.89]);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.45, w * 0.78, fl * 0.62, 1, WHITE);
      }
    }
  } else if (kit === 'kopi_tuku') {
    /* ======================================================================
       7) TOKO KOPI TUKU (adaptive neighborhood white gable cafe photo!):
          White plaster storefront, orange terracotta clay-tile rain skirt,
          glowing white cube lightbox on thin black pole, ferns + traffic cone!
       ====================================================================== */
    const cd = Math.min(1.25, maxCan), cy = mh + GF - 0.22;
    at('box', um, 0.03, mh, w - 0.02, GF, 0.16, [0.95, 0.94, 0.91]);
    at('winShop', um, 0.21, mh + 0.08, w * 0.82, GF - 0.44, 1, WARM_WIN);
    // Warm orange terracotta clay-tile projecting rain skirt (tritisan genteng!)
    at('awn', um, 0.04, cy + 0.14, w - 0.02, 1.0, cd, [0.76, 0.38, 0.21]);
    at('box', um, 0.04, cy - 0.04, w - 0.02, 0.10, cd * 0.85, TEAK);
    putBrandAt(um + w * 0.22, 0.28, mh + GF * 0.62, signW * 0.56, signH * 0.86, WHITE);
    if (rClrR > 1.65) {
      // Iconic thin black steel pole with glowing white cube signbox!
      const [cx0, cz0] = P(um - w * 0.40, Math.min(1.15, rClrR - 0.60));
      add('cubeSign', cx0, mh, cz0, ang, 1, 1, 1, [0.96, 0.95, 0.92]);
      // Orange traffic cone on right corner + lush pot!
      const [cnX, cnZ] = P(um + w * 0.38, Math.min(1.05, rClrR - 0.55));
      add('cone', cnX, mh, cnZ, ang, 1, 1, 1, [1, 1, 1]);
      at('pot', um + w * 0.30, 0.55, mh, 1.0, 1.15, 1.0, [1, 1, 1]);
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, [0.94, 0.93, 0.90]);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.55, w * 0.66, fl * 0.52, 1, TEAK);
      }
    }
    if (roof) at('gable', um, 0.03, y1, w - 0.04, Math.min(1.85, w * 0.32), 0.32, [0.94, 0.93, 0.90]);
  } else if (kit === 'warteg_bahari') {
    /* ======================================================================
       8) WARTEG KHARISMA BAHARI / WARTEG TEGAL (Tiled counter base + projecting
          sloped aluminum-glass `wartegEtalase` lauk vitrine + grounded spandek
          veranda canopy + flush 2:1 banner sign + long wooden eating bench!)
       ====================================================================== */
    const cd = Math.min(1.55, Math.max(0.95, maxCan)), cy = mh + GF - 0.16;
    const isClassicBlue = brand && brand.id === 58;
    const trimC = isClassicBlue ? brand.c1 : LIME_W;
    const baseWallC = isClassicBlue ? [0.92, 0.91, 0.86] : BUTTER;
    const tileC = isClassicBlue ? [0.84, 0.88, 0.92] : [0.90, 0.88, 0.72];
    at('box', um, 0.03, mh, w - 0.02, GF, 0.18, baseWallC);
    // Ceramic threshold plinth + sliding aluminum/wood entry door on left
    at('box', um, 0.02, mh, w - 0.04, 0.14, Math.min(cd, 0.95), tileC);
    at('box', um - w * 0.34, 0.18, mh + 0.14, Math.min(1.05, w * 0.25), GF - 0.52, 0.08, trimC);
    // Projecting glazed Warteg lauk display vitrine (`wartegEtalase`) + glowing interior window behind
    const etW = Math.min(1.15, Math.max(0.74, (w * 0.56) / 1.86));
    at('wartegEtalase', um + w * 0.12, 0.12, mh + 0.14, etW, 1.0, 1.0, tileC);
    at('winShop', um + w * 0.12, 0.20, mh + 1.15, w * 0.58, Math.max(0.95, GF - 1.52), 1, NEON_WIN);
    // Anchored steel-post canopy + crisp flush 2:1 Warteg lightbox sign
    if (sink && bayEf) {
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.04, ySoffit: GF - 0.20, fasciaH: 0.98, depth: cd,
        support: 'columns', fasciaCol: trimC, stripeCol1: isClassicBlue ? brand.c2 : BUTTER, stripeCol2: brand.c3,
        soffitCol: [0.88, 0.88, 0.85], steelCol: DARK, plinthCol: [0.46, 0.48, 0.50],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(w - 0.16, 4.2), 0.80, brand.id, sink, bayEf, { frameCol: trimC, trimCol: brand.c3 });
    } else {
      at('box', um, 0.03, cy, w - 0.02, 1.02, Math.min(0.95, cd), trimC);
      putBrandAt(um, Math.min(0.95, cd) + 0.04, cy + 0.10, Math.min(w - 0.18, 4.2), signH * 0.96, trimC);
    }
    // Classic Warteg wooden eating bench & narrow counter tucked under canopy overhang + customer scooter
    if (rClrR > 1.85 && w >= 3.6) {
      const bu = um + w * 0.10, bo = Math.min(1.22, rClrR - 0.72);
      if (!ledger || ledger.tryReserve(bu - 0.92, bu + 0.92, bo - 0.45, bo + 0.45, 'warteg_bench', 0.08)) {
        const [bx0, bz0] = P(bu, bo);
        add('wartegBenchTable', bx0, mh, bz0, ang, Math.min(1.0, w * 0.22), 1, 1, isClassicBlue ? [0.16, 0.46, 0.80] : [0.20, 0.64, 0.24]);
      }
      if (rClrR > 2.45) {
        const mu = um - w * 0.24, mo = Math.min(1.85, rClrR - 0.82);
        if (!ledger || ledger.tryReserve(mu - 0.90, mu + 0.90, mo - 0.72, mo + 0.72, 'ruko_moto', 0.08)) {
          const [mx, mz] = P(mu, mo);
          add('motoPark', mx, mh, mz, ang + 0.30, 0.92, 0.92, 0.92, [1, 1, 1]);
        }
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, paint);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.55, w * 0.72, fl * 0.52, 1, WOOD);
        if (q(34 + f) < 0.5) at('ac', um + w * 0.34, 0.22, yb + 0.45, 1, 1, 1, WHITE);
      }
    }
  } else if (kit === 'sabang_padang') {
    /* ======================================================================
       9) WARUNG SABANG / RM PADANG (Authentic Minang pitched Gonjong / stepped
          timber fascia crown + open-display food etalase veranda + folded gate!)
       ====================================================================== */
    const cd = Math.min(1.65, Math.max(1.05, maxCan)), cy = mh + GF - 0.16;
    at('box', um, 0.03, mh, w - 0.02, GF, 0.16, [0.90, 0.89, 0.85]);
    // Open-display food showcase veranda plinth + projecting lit glass lauk vitrine!
    at('box', um + w * 0.12, 0.18, mh, w * 0.62, 0.78, 0.48, [0.22, 0.22, 0.24]);
    at('winShop', um + w * 0.12, 0.48, mh + 0.78, w * 0.60, GF - 1.22, 1, NEON_WIN);
    at('box', um + w * 0.12, 0.18, mh + 0.78, w * 0.62, 0.34, 0.50, [0.95, 0.78, 0.14]);
    at('roll', um - w * 0.36, 0.18, mh, w * 0.22, GF - 0.32, 1, [0.46, 0.30, 0.20]);
    if (sink && bayEf) {
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.06, ySoffit: GF - 0.16, fasciaH: 0.92, depth: cd,
        support: 'columns', fasciaCol: brand.c1, stripeCol1: brand.c2, stripeCol2: TEAK,
        soffitCol: TEAK, steelCol: TEAK, plinthCol: [0.46, 0.34, 0.22],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, signW * 0.92, 0.78, brand.id, sink, bayEf, { frameCol: brand.c1, trimCol: brand.c2 });
    } else {
      at('box', um, 0.04, cy, w + 0.04, 0.22, cd, TEAK);
      for (const sd of [-1, 1]) {
        at('box', um + sd * (w * 0.44), cd - 0.16, mh, 0.24, 0.38, 0.24, [0.46, 0.34, 0.22]);
        at('col', um + sd * (w * 0.44), cd - 0.16, mh + 0.36, 0.13, cy - mh - 0.36, 0.13, TEAK);
      }
      putBrandAt(um, cd + 0.02, cy + 0.16, signW * 0.94, signH * 0.94, brand.c1);
    }
    if (rClrR > 1.65) {
      at('box', um + w * 0.12, Math.min(1.15, rClrR - 0.65), mh, Math.min(1.4, w * 0.42), 0.42, 0.36, WOOD);
      at('banner', um - w * 0.42, Math.min(1.35, rClrR - 0.55), mh + 0.55, 0.42, 2.25, 1, q(47) < 0.5 ? [0.92, 0.18, 0.18] : [0.95, 0.76, 0.12]);
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, paint);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.55, w * 0.74, fl * 0.54, 1, WOOD);
      }
    }
    if (roof) at('gonjongCap', um, 0.04, y1, Math.min(w * 0.92, 4.8), Math.min(2.15, w * 0.40), 1.25, [0.68, 0.16, 0.14]);
  } else if (kit === 'apotek_k24') {
    /* Dedicated inline Apotek K-24 / Kimia Farma / Klinik bay: recessed clinical storefront,
       anchored tension-rod canopy, 3D glowing cross, & REAL BRAND-SIGNED roadside pylon! */
    const cd = Math.min(1.55, maxCan), cy = mh + GF - 0.16;
    if (sink && bayEf) {
      buildRecessedStorefrontBay(sink, bayEf, {
        uCenter: 0, width: w * 0.94, yBot: 0.14, height: GF - 0.34,
        bayPitch: 1.35, pierW: 0.28, pierDepth: 0.46,
        frameCol: [0.76, 0.79, 0.82], pierCol: WHITE, glassCol: [0.94, 0.98, 1.00], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.04, ySoffit: GF - 0.18, fasciaH: 0.96, depth: cd,
        support: 'tension_rods', fasciaCol: WHITE, stripeCol1: brand.c1, stripeCol2: brand.c3,
        soffitCol: WHITE, steelCol: [0.72, 0.75, 0.78],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, signW * 0.92, 0.78, brand.id, sink, bayEf, { frameCol: WHITE, trimCol: brand.c1 });
    } else {
      at('box', um, 0.03, mh, w - 0.02, GF, 0.16, WHITE);
      at('winShop', um, 0.20, mh + 0.12, w * 0.88, GF - 0.36, 1, [0.94, 0.98, 1.00]);
      at('cantileverVisor', um, 0.06, cy, w - 0.02, 1.0, cd, WHITE);
      at('box', um, 0.06, cy + 0.14, w - 0.02, 0.14, cd + 0.04, brand.c1);
      putBrandAt(um, 0.32, cy + 0.24, signW * 0.92, signH * 0.94, WHITE);
    }
    at('pharmCross', um + w * 0.43, 0.18, cy - 0.15, 0.92, 0.92, 0.92, brand.c1);
    if (rClrR > 1.85) {
      // FIXED zero-sign pylon on Apotek: emits grounded pylon with flush double-sided brand signs!
      emitBrandedStreetPylon({
        sink, add, P, ang, uPos: um - w * 0.38, oPos: Math.min(1.55, rClrR - 0.65), mh,
        height: 3.6, style: 'slender_totem', poleCol: brand.c1, accentCol: brand.c3, cabinetCol: WHITE,
        brandId: brand.id, BRAND_SIGNS, ledger,
      });
      const mu = um + w * 0.10, mo = Math.min(1.85, rClrR - 0.85);
      if (!ledger || ledger.tryReserve(mu - 0.95, mu + 0.95, mo - 0.75, mo + 0.75, 'ruko_moto', 0.10)) {
        const [mx, mz] = P(mu, mo);
        add('motoPark', mx, mh, mz, ang + 0.20, 0.94, 0.94, 0.94, [1, 1, 1]);
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, WHITE);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.55, w * 0.76, fl * 0.54, 1, DARK);
        if (q(34 + f) < 0.6) {
          if (sink && bayEf) buildWallBracketedAC(sink, bayEf, { u: -w * 0.34, y: yb - mh + 0.45, o: 0.12 });
          else at('ac', um - w * 0.34, 0.22, yb + 0.45, 1, 1, 1, WHITE);
        }
      }
    }
  } else if (kit === 'bank_branch') {
    /* Inline Bank BCA / Mandiri / BRI / BNI ruko branch: corporate ACP + blue glass + embedded ATM booth + bollards! */
    const cd = Math.min(1.55, maxCan), cy = mh + GF - 0.14;
    at('box', um, 0.03, mh, w - 0.02, GF, 0.16, brand.c2);
    at('winShop', um, 0.20, mh + 0.10, w * 0.86, GF - 0.32, 1, [0.68, 0.82, 0.96]);
    at('box', um, 0.04, cy, w - 0.02, 0.18, cd, brand.c1);
    at('box', um, 0.06, cy - 0.10, w - 0.02, 0.12, cd + 0.04, brand.c3);
    putBrandAt(um, 0.34, cy + 0.20, signW * 0.94, signH * 0.98, brand.c1);
    if (rClrR > 2.25 && w >= 3.8) {
      const [ax, az] = P(um + w * 0.32, 0.08);
      add('atmBooth', ax, mh, az, ang, 0.84, 0.92, 0.84, brand.c1);
      const [bx, bz] = P(um - w * 0.36, Math.min(1.35, rClrR - 0.65));
      add('bollard', bx, mh, bz, ang, 1, 1, 1, [0.76, 0.78, 0.82]);
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, brand.c2);
      at('box', um - w * 0.40, 0.18, mh + GF, w * 0.16, y1 - mh - GF, 0.22, brand.c1);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um + w * 0.06, 0.23, yb + 0.50, w * 0.72, fl * 0.56, 1, DARK);
      }
    }
  } else if (kit === 'laundry_shop') {
    /* Dedicated Laundry Kiloan / Coin Laundry bay: cyan-white facade + visible washer-dryer drums + tariff banner! */
    const cd = Math.min(1.45, maxCan), cy = mh + GF - 0.16;
    at('box', um, 0.03, mh, w - 0.02, GF, 0.16, [0.95, 0.97, 0.99]);
    at('winShop', um, 0.20, mh + 0.14, w * 0.84, GF - 0.42, 1, COOL_WIN);
    at('awn', um, 0.04, cy + 0.06, w - 0.02, 1.0, cd, brand.c1);
    putBrandAt(um, 0.28, cy + 0.18, signW * 0.92, signH * 0.92, brand.c1);
    if (rClrR > 1.55) {
      const [lx, lz] = P(um - w * 0.16, 0.24);
      add('laundryRack', lx, mh, lz, ang, 0.88, 0.92, 0.88, [0.16, 0.62, 0.88]);
      at('banner', um + w * 0.38, Math.min(1.15, rClrR - 0.55), mh + 0.45, 0.48, 1.85, 1, brand.c3);
      if (rClrR > 2.2) {
        const [mx, mz] = P(um + w * 0.20, Math.min(1.65, rClrR - 0.75));
        add('motoSingle', mx, mh, mz, ang + 0.35, 0.95, 0.95, 0.95, [0.16, 0.17, 0.19]);
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, paint);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.55, w * 0.72, fl * 0.52, 1, WHITE);
        at('ac', um + w * 0.34, 0.22, yb + 0.42, 1, 1, 1, WHITE);
      }
    }
  } else if (kit === 'warung_madura') {
    /* Warung Madura 24 Jam / Warung Sembako / Konter Pulsa:
       grounded `warungSachetRack` (hanging colorful `rentengan` sachets + toples + cold drink chiller)
       + stacked Aqua 19L gallons & 3kg green LPG canisters + spandek canopy on grounded steel posts! */
    const cd = Math.min(1.55, Math.max(0.95, maxCan)), cy = mh + GF - 0.16;
    const isKonter = brand && brand.id === 62;
    const isSembako = brand && brand.id === 60;
    const awnCol = isKonter ? [0.06, 0.52, 0.80] : isSembako ? [0.12, 0.38, 0.74] : [0.84, 0.16, 0.16];
    const ctrCol = isKonter ? [0.94, 0.82, 0.18] : isSembako ? [0.14, 0.44, 0.76] : [0.12, 0.52, 0.24];
    at('box', um, 0.03, mh, w - 0.02, GF, 0.16, [0.94, 0.92, 0.84]);
    at('winShop', um, 0.20, mh + GF * 0.38, w * 0.84, GF * 0.48, 1, NEON_WIN);
    // Signature hanging sachet rack + snack counter + drink fridge!
    const srSc = Math.min(1.08, Math.max(0.72, (w * 0.68) / 2.2));
    at('warungSachetRack', um, 0.12, mh, srSc, 1.0, 1.0, ctrCol);
    if (sink && bayEf) {
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.02, ySoffit: GF - 0.18, fasciaH: 0.94, depth: cd,
        support: 'columns', fasciaCol: brand.c1, stripeCol1: brand.c2, stripeCol2: awnCol,
        soffitCol: [0.86, 0.86, 0.84], steelCol: DARK, plinthCol: [0.44, 0.46, 0.48],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(w - 0.16, 4.1), 0.78, brand.id, sink, bayEf, { frameCol: brand.c1, trimCol: brand.c3 });
    } else {
      at('awn', um, 0.04, cy + 0.08, w - 0.02, 1.0, cd, awnCol);
      putBrandAt(um, 0.28, cy + 0.16, signW * 0.94, signH * 0.92, brand.c1);
    }
    if (rClrR > 1.55) {
      const au = um - w * 0.30, ao = Math.min(0.95, rClrR - 0.65);
      if (!ledger || ledger.tryReserve(au - 0.65, au + 0.65, ao - 0.45, ao + 0.45, 'warung_lpg', 0.06)) {
        const [ax, az] = P(au, ao);
        add(isKonter ? 'aframe' : 'aquaLpgStack', ax, mh, az, ang, 0.92, 0.92, 0.92, isKonter ? brand.c1 : [1, 1, 1]);
      }
      if (rClrR > 2.2) {
        const mu = um + w * 0.24, mo = Math.min(1.65, rClrR - 0.75);
        if (!ledger || ledger.tryReserve(mu - 0.65, mu + 0.65, mo - 0.75, mo + 0.75, 'ruko_moto', 0.08)) {
          const [mx, mz] = P(mu, mo);
          add('motoSingle', mx, mh, mz, ang - 0.28, 0.95, 0.95, 0.95, [0.82, 0.16, 0.16]);
        }
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, paint);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.55, w * 0.72, fl * 0.52, 1, WOOD);
      }
    }
  } else if (kit === 'warkop_warung') {
    /* ======================================================================
       9B) WARKOP 24 JAM / WARUNG BAKSO & MIE AYAM (Grounded veranda canopy +
           sachet rack or food vitrine + long wooden eating bench + banner!)
       ====================================================================== */
    const cd = Math.min(1.65, Math.max(1.05, maxCan)), cy = mh + GF - 0.16;
    const isBakso = brand && brand.id === 61;
    at('box', um, 0.03, mh, w - 0.02, GF, 0.16, [0.93, 0.90, 0.82]);
    at('winShop', um, 0.20, mh + 0.95, w * 0.80, Math.max(1.1, GF - 1.32), 1, WARM_WIN);
    if (isBakso) {
      at('wartegEtalase', um - w * 0.08, 0.12, mh, Math.min(1.05, (w * 0.58) / 1.86), 1.0, 1.0, [0.88, 0.84, 0.76]);
    } else {
      at('warungSachetRack', um, 0.12, mh, Math.min(1.04, (w * 0.66) / 2.2), 1.0, 1.0, brand.c2);
    }
    if (sink && bayEf) {
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.04, ySoffit: GF - 0.18, fasciaH: 0.96, depth: cd,
        support: 'columns', fasciaCol: brand.c1, stripeCol1: brand.c2, stripeCol2: brand.c3,
        soffitCol: [0.85, 0.83, 0.78], steelCol: DARK, plinthCol: [0.46, 0.45, 0.43],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(w - 0.16, 4.2), 0.78, brand.id, sink, bayEf, { frameCol: brand.c1, trimCol: brand.c3 });
    } else {
      at('spandekCanopy', um, 0.02, cy, w - 0.02, 1.0, cd, brand.c1);
      putBrandAt(um, Math.min(0.95, cd) + 0.04, cy + 0.12, signW * 0.94, signH * 0.92, brand.c1);
    }
    if (rClrR > 1.85 && w >= 3.4) {
      const bu = um + w * 0.06, bo = Math.min(1.24, rClrR - 0.72);
      if (!ledger || ledger.tryReserve(bu - 0.90, bu + 0.90, bo - 0.45, bo + 0.45, 'warteg_bench', 0.08)) {
        const [bx0, bz0] = P(bu, bo);
        add('wartegBenchTable', bx0, mh, bz0, ang, Math.min(1.0, w * 0.22), 1, 1, isBakso ? [0.82, 0.22, 0.16] : [0.52, 0.34, 0.20]);
      }
      if (rClrR > 2.35) {
        const mu = um - w * 0.28, mo = Math.min(1.78, rClrR - 0.75);
        if (!ledger || ledger.tryReserve(mu - 0.65, mu + 0.65, mo - 0.72, mo + 0.72, 'ruko_moto', 0.08)) {
          const [mx, mz] = P(mu, mo);
          add('motoSingle', mx, mh, mz, ang + 0.34, 0.95, 0.95, 0.95, [0.16, 0.17, 0.19]);
        }
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, paint);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.55, w * 0.72, fl * 0.52, 1, WOOD);
        if (q(34 + f) < 0.45) at('ac', um + w * 0.34, 0.22, yb + 0.45, 1, 1, 1, WHITE);
      }
    }
  } else if (kit === 'mixue' || kit === 'modern_mini' || kit === 'bakery_shop' || kit === 'courier_shop' || kit === 'bengkel') {
    /* ======================================================================
       10) MIXUE / LAWSON / FAMILYMART / APOTEK / BAKERY / JNE / BENGKEL
           Distinct storefront architectures per business type!
       ====================================================================== */
    const isBengkel = kit === 'bengkel';
    const isMixue = kit === 'mixue';
    const cd = Math.min(1.65, maxCan), cy = mh + GF - 0.16;
    if (isBengkel) {
      // Wide open rolling-door workshop bay + deep zinc spandek canopy + tireRack/oil drum/compressor + A-frame!
      at('roll', um, 0.04, mh + GF * 0.52, w - 0.04, GF * 0.42, 1, [0.32, 0.44, 0.58]); // half-open rolling door!
      at('box', um, 0.03, mh, w - 0.04, GF * 0.54, 0.08, [0.10, 0.11, 0.12]); // dark garage interior
      at('awn', um, 0.03, cy + 0.14, w - 0.02, 1, Math.min(1.85, cd + 0.25), [0.50, 0.54, 0.58]);
      putBrandAt(um, 0.26, cy + 0.22, signW * 0.96, signH * 0.94, brand.c1);
      if (rClrR > 1.75) {
        const [tx, tz] = P(um - w * 0.28, Math.min(0.95, rClrR - 0.72));
        add('tireRack', tx, mh, tz, ang, 0.88, 0.88, 0.88, brand.c1);
        const [mx, mz] = P(um + w * 0.14, Math.min(1.65, rClrR - 0.75));
        add('motoPark', mx, mh, mz, ang - 0.4, 0.96, 0.96, 0.96, [1, 1, 1]);
        const [ax, az] = P(um + w * 0.38, Math.min(1.45, rClrR - 0.65));
        add('aframe', ax, mh, az, ang, 1, 1, 1, brand.c2);
      }
    } else if (isMixue) {
      // Vibrant red portal framing crisp white glass + vertical corner fin + umbrella/bistro!
      at('box', um, 0.03, mh, w - 0.02, GF, 0.18, brand.c1);
      at('winShop', um, 0.22, mh + 0.12, w * 0.84, GF - 0.42, 1, COOL_WIN);
      at('box', um, 0.04, cy, w - 0.02, 0.24, Math.min(1.15, cd), brand.c1);
      putBrandAt(um, Math.min(1.15, cd) + 0.04, cy + 0.16, signW, signH * 1.04, brand.c1);
      if (rClrR > 2.15) {
        const [ux, uz] = P(um, Math.min(1.55, rClrR - 0.85));
        add('umbrella', ux, mh, uz, ang, 0.82, 0.88, 0.82, [0.90, 0.14, 0.16]);
      }
    } else if (kit === 'bakery_shop') {
      // Holland Bakery / Heritage Bakery: deep pilaster_return veranda porch + stepped cornice + warm pastry bay!
      if (sink && bayEf) {
        buildRecessedStorefrontBay(sink, bayEf, {
          uCenter: 0, width: w * 0.94, yBot: 0.16, height: GF - 0.38,
          bayPitch: 1.35, pierW: 0.34, pierDepth: 0.50,
          frameCol: brand.c1, pierCol: CREAM, glassCol: WARM_WIN, hasSlidingDoor: true,
        });
        const canAnchor = buildAnchoredCanopy(sink, bayEf, {
          uCenter: 0, width: w + 0.04, ySoffit: GF - 0.18, fasciaH: 1.02, depth: Math.min(1.55, cd),
          support: 'pilaster_return', fasciaCol: brand.c1, stripeCol1: brand.c2,
          soffitCol: CREAM, plinthCol: CREAM,
        });
        pushFlushCanopySign(BRAND_SIGNS, canAnchor, signW * 0.90, 0.78, brand.id, sink, bayEf, { frameCol: brand.c1, trimCol: brand.c2 });
      } else {
        for (const sd of [-1, 1]) at('box', um + sd * (w * 0.45), 0.06, mh, 0.34, GF, Math.min(1.15, cd * 0.72), CREAM);
        at('winShop', um, 0.08, mh + 0.14, w * 0.80, GF - 0.38, 1, WARM_WIN);
        at('box', um, 0.04, cy, w + 0.04, 0.24, Math.min(1.45, cd), brand.c1);
        at('corn', um, Math.min(1.45, cd), cy + 0.22, w + 0.08, 0.75, 0.75, brand.c2);
        putBrandAt(um, Math.min(1.45, cd) + 0.04, cy + 0.24, signW * 0.88, signH * 0.92, brand.c1);
      }
      if (rClrR > 1.85) {
        const [bx0, bz0] = P(um - w * 0.24, Math.min(1.30, rClrR - 0.68));
        add('bistro', bx0, mh, bz0, ang, 0.92, 0.92, 0.92, brand.c1);
        const [px, pz] = P(um + w * 0.34, Math.min(0.95, rClrR - 0.62));
        add('palmPot', px, mh, pz, ang, 0.74, 0.80, 0.74, [1, 1, 1]);
      }
    } else {
      // Lawson / FamilyMart / LEUmart / JNE / Fotocopy: asymmetric architectural tower fin + anchored canopy + REAL BRAND-SIGNED pylon!
      const finSide = q(65) < 0.5 ? -1 : 1;
      at('box', um + finSide * (w * 0.39), 0.04, mh, w * 0.20, (y1 - mh) + (roof ? 1.45 : 0.3), 0.52, brand.c1);
      if (sink && bayEf) {
        const subOff = -finSide * (w * 0.11);
        buildRecessedStorefrontBay(sink, bayEf, {
          uCenter: bayEf.uOf(w * 0.5 + subOff), width: w * 0.76, yBot: 0.14, height: GF - 0.38,
          bayPitch: 1.35, pierW: 0.24, pierDepth: 0.46,
          frameCol: [0.22, 0.25, 0.28], pierCol: WHITE, glassCol: COOL_WIN, hasSlidingDoor: true,
        });
        const canAnchor = buildAnchoredCanopy(sink, bayEf, {
          uCenter: bayEf.uOf(w * 0.5 + subOff), width: w * 0.78, ySoffit: GF - 0.18, fasciaH: 0.92,
          depth: Math.min(1.30, cd), support: 'corner_brackets',
          fasciaCol: brand.c1, stripeCol1: brand.c2, stripeCol2: brand.c3, soffitCol: WHITE,
        });
        pushFlushCanopySign(BRAND_SIGNS, canAnchor, signW * 0.78, 0.78, brand.id, sink, bayEf, { frameCol: WHITE, trimCol: brand.c1 });
      } else {
        at('winShop', um - finSide * (w * 0.11), 0.05, mh + 0.12, w * 0.76, GF - 0.40, 1, COOL_WIN);
        at('cantileverVisor', um - finSide * (w * 0.11), 0.04, cy, w * 0.76, 1.0, Math.min(1.25, cd), brand.c2);
        putBrandAt(um - finSide * (w * 0.11), 0.34, cy + 0.16, signW * 0.78, signH * 0.92, brand.c1);
      }
      if (rClrR > 1.85) {
        // FIXED zero-sign pylon on modern_mini / courier_shop: real double-sided brand sign faces!
        emitBrandedStreetPylon({
          sink, add, P, ang, uPos: um + finSide * (w * 0.38), oPos: Math.min(1.48, rClrR - 0.65), mh,
          height: 3.4, style: 'slender_totem', poleCol: brand.c1, accentCol: brand.c2, cabinetCol: WHITE,
          brandId: brand.id, BRAND_SIGNS, ledger,
        });
        const [bx0, bz0] = P(um - finSide * (w * 0.26), Math.min(0.90, rClrR - 0.65));
        add('bin', bx0, mh, bz0, ang, 0.9, 0.9, 0.9, brand.c1);
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, kit === 'bakery_shop' ? CREAM : TRAV);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.50, w * 0.74, fl * 0.58, 1, DARK);
        if (q(34 + f) < 0.55) at('ac', um + w * 0.32, 0.22, yb + 0.45, 1, 1, 1, WHITE);
      }
    }
  } else if (kit === 'kopi_nako') {
    /* KOPI NAKO MODERN GLASSHOUSE RUKO: Exposed black steel portal + full glass + white breeze-block roster + raised timber patioDeck + gable crown! */
    const cd = Math.min(2.1, Math.max(1.25, maxCan));
    const cy = mh + GF - 0.14;
    at('box', um, 0.02, mh, w - 0.02, 0.20, 0.52, [0.84, 0.83, 0.80]);
    at('winShop', um, 0.05, mh + 0.20, w * 0.90, GF - 0.44, 1, WARM_WIN);
    for (const sd of [-1, 1]) at('box', um + sd * (w * 0.46), 0.08, mh, 0.16, y1 - mh, 0.22, DARK);
    at('cantileverVisor', um, 0.10, cy, w - 0.08, 1.05, Math.min(1.55, cd), DARK);
    putBrandAt(um, 0.30, cy + 0.16, Math.min(w * 0.74, 3.6), signH * 0.92, DARK);
    if (rClrR > 2.05) {
      at('patioDeck', um, 0.04, mh, w * 0.92, 1.0, Math.min(2.05, rClrR - 0.65), [0.95, 0.88, 0.68]);
      const [bx0, bz0] = P(um, Math.min(1.15, rClrR - 0.95));
      add('bistro', bx0, mh + 0.18, bz0, ang, 0.90, 0.90, 0.90, DARK);
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, WHITE);
      at('winShop', um - w * 0.16, 0.20, mh + GF + 0.28, w * 0.54, fl * 0.72, 1, WARM_WIN);
      // Iconic white concrete breeze-block (`roster`) flank panel
      at('box', um + w * 0.28, 0.22, mh + GF + 0.24, w * 0.30, fl * 0.76, 0.20, [0.90, 0.90, 0.88]);
      at('grille', um + w * 0.28, 0.43, mh + GF + 0.24, w * 0.28, fl * 0.74, 1, DARK);
    }
    if (roof) at('gable', um, 0.03, y1, w - 0.04, Math.min(2.1, w * 0.40), 0.34, DARK);
  } else if (kit === 'anomali_coffee' || kit === 'tanamera_coffee') {
    /* ANOMALI COFFEE (warm Menteng masonry + walnut timber slats) vs TANAMERA COFFEE (moody matte-charcoal + crimson fin!) */
    const isTana = kit === 'tanamera_coffee';
    const cd = Math.min(1.85, Math.max(1.05, maxCan));
    const cy = mh + GF - 0.14;
    const shellC = isTana ? [0.16, 0.17, 0.19] : [0.87, 0.82, 0.74];
    at('box', um, 0.02, mh, w - 0.02, y1 - mh, 0.16, shellC);
    at('winShop', um, 0.19, mh + 0.16, w * 0.84, GF - 0.44, 1, WARM_WIN);
    if (isTana) {
      // Signature Tanamera bold crimson vertical architectural fin!
      at('box', um - w * 0.41, 0.18, mh, w * 0.14, y1 - mh + (roof ? 0.8 : 0), 0.46, brand.c2);
      at('cantileverVisor', um + w * 0.06, 0.18, cy, w * 0.84, 1.0, cd, DARK);
    } else {
      // Anomali warm walnut timber slat framing + teak soffit visor
      for (const sd of [-1, 1]) {
        for (let ks = 0; ks < 3; ks++) at('box', um + sd * (w * 0.45 - ks * 0.14), 0.20, mh + 0.16, 0.06, GF - 0.36, 0.14, TEAK);
      }
      at('cantileverVisor', um, 0.18, cy, w * 0.94, 1.05, cd, TEAK);
    }
    putBrandAt(um + (isTana ? w * 0.06 : 0), 0.34, cy + 0.14, Math.min(w * 0.72, 3.5), signH * 0.88, isTana ? DARK : brand.c1);
    if (rClrR > 1.95) {
      at('patioDeck', um, 0.04, mh, w * 0.88, 1.0, Math.min(1.85, rClrR - 0.65), isTana ? brand.c2 : [0.96, 0.86, 0.62]);
      const [bx0, bz0] = P(um, Math.min(1.05, rClrR - 0.90));
      add('bistro', bx0, mh + 0.18, bz0, ang, 0.90, 0.90, 0.90, isTana ? DARK : TEAK);
    }
    if (nF) {
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.22, yb + 0.45, w * 0.72, fl * 0.54, 1, isTana ? DARK : TEAK);
      }
    }
  } else if (kit === 'heritage_cafe' || kit === 'artisan_bakery') {
    /* BAKOEL KOFFIE HERITAGE CAFE & MONSIEUR SPOON / ARTISAN PATISSERIE:
       Cream colonial masonry, striped fabric awning with side brackets, warm pastry/coffee vitrine, wrought-iron bistro patio! */
    const isBak = kit === 'artisan_bakery';
    const cd = Math.min(1.65, Math.max(0.95, maxCan));
    const cy = mh + GF - 0.16;
    at('box', um, 0.02, mh, w - 0.02, y1 - mh, 0.16, CREAM);
    for (const sd of [-1, 1]) at('box', um + sd * (w * 0.45), 0.18, mh, 0.34, y1 - mh, 0.18, WHITE);
    at('winShop', um, 0.18, mh + 0.22, w * 0.82, GF - 0.56, 1, WARM_WIN);
    at('awn', um, 0.18, cy + 0.14, w * 0.90, 1.0, cd, isBak ? [0.14, 0.19, 0.28] : [0.16, 0.36, 0.24]);
    putBrandAt(um, 0.32, cy + 0.26, Math.min(w * 0.72, 3.6), signH * 0.86, brand.c1);
    if (rClrR > 1.85) {
      const [bx0, bz0] = P(um - w * 0.18, Math.min(1.35, rClrR - 0.70));
      add('bistro', bx0, mh, bz0, ang, 0.94, 0.94, 0.94, DARK);
      const [px, pz] = P(um + w * 0.34, Math.min(1.05, rClrR - 0.65));
      add('palmPot', px, mh, pz, ang, 0.74, 0.82, 0.74, [1, 1, 1]);
    }
    if (nF) {
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.22, yb + 0.48, w * 0.64, fl * 0.56, 1, isBak ? DARK : [0.16, 0.36, 0.24]);
        at('balc', um, 0.22, yb, w * 0.78, 0.92, 0.62, WHITE);
      }
    }
    if (roof) at('gable', um, 0.03, y1, uw - 0.04, Math.min(1.75, uw * 0.32), 0.30, CREAM);
  } else if (kit === 'padang_gonjong') {
    /* RM PADANG SEDERHANA / PAGI SORE: Bright street-facing dish etalase display window, emerald/gold fascia, & iconic Minangkabau Gonjong roof crown! */
    const cd = Math.min(1.95, Math.max(1.1, maxCan));
    const cy = mh + GF - 0.16;
    at('box', um, 0.02, mh, w - 0.02, 0.22, 0.55, [0.88, 0.86, 0.82]);
    // Bright warm-lit Padang food showcase window (`etalase`) occupying prime front!
    at('winShop', um, 0.06, mh + 0.22, w * 0.88, GF - 0.52, 1, [1.0, 0.90, 0.64]);
    at('box', um, 0.04, cy, w - 0.02, 0.20, cd, brand.c1);
    for (const sd of [-1, 1]) at('col', um + sd * (w * 0.44), cd - 0.14, mh, 0.14, cy - mh, 0.14, [0.94, 0.94, 0.92]);
    putBrandAt(um, 0.30, cy + 0.18, Math.min(w - 0.14, 4.2), signH * 1.04, brand.c1);
    if (rClrR > 2.2) {
      const [mx, mz] = P(um + w * 0.18, Math.min(1.85, rClrR - 0.85));
      add('motoPark', mx, mh, mz, ang + 0.2, 0.95, 0.95, 0.95, [1, 1, 1]);
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, CREAM);
      for (let f = 0; f < nF; f++) at('win', um, 0.22, mh + GF + f * fl + 0.50, w * 0.74, fl * 0.54, 1, brand.c1);
    }
    // Signature Minangkabau curved horn roof crest (`Atap Gonjong`)!
    if (roof) at('gonjongCap', um, 0.04, y1, Math.min(w * 0.96, 5.2), Math.min(2.45, w * 0.46), 1.4, [0.68, 0.16, 0.14]);
  } else if (kit === 'mie_gacoan') {
    /* MIE GACOAN OPEN-AIR INDUSTRIAL PAVILION: Exposed dark steel columns, corrugated metal canopy, bright cyan-magenta fascia, heavy ojol scooter court! */
    const cd = Math.min(2.45, Math.max(1.35, maxCan + 0.25));
    const cy = mh + GF - 0.14;
    at('box', um, 0.02, mh, w - 0.02, y1 - mh, 0.16, [0.22, 0.23, 0.26]);
    at('winShop', um, 0.19, mh + 0.14, w * 0.90, GF - 0.40, 1, COOL_WIN);
    at('spandekCanopy', um, 0.16, cy, w - 0.04, 1.0, cd, DARK);
    for (const sd of [-1, 1]) at('col', um + sd * (w * 0.45), cd - 0.14, mh, 0.12, cy - mh, 0.12, DARK);
    at('box', um, 0.20, cy + 0.14, w, 0.14, 0.30, brand.c2); // magenta neon accent line
    putBrandAt(um, 0.34, cy + 0.28, Math.min(w * 0.82, 4.0), signH * 1.02, brand.c1);
    if (rClrR > 1.95) {
      const [mx, mz] = P(um, Math.min(1.90, rClrR - 0.78));
      add('motoPark', mx, mh, mz, ang + 0.22, 1.02, 1.02, 1.02, [1, 1, 1]);
      if (rClrR > 2.6 && w > 4.2) {
        const [ax, az] = P(um - w * 0.36, Math.min(1.35, rClrR - 0.70));
        add('aframe', ax, mh, az, ang, 0.96, 0.96, 0.96, brand.c2);
      }
    }
    if (nF) {
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.22, yb + 0.42, w * 0.80, fl * 0.56, 1, DARK);
        at('grille', um, 0.34, yb + 0.42, w * 0.78, fl * 0.54, 1, brand.c1);
      }
    }
  } else if (kit === 'hokben') {
    /* UN-COLLAPSED RUKO CHAIN 1/6 — HOKBEN:
       Japanese-Modernist deep pilaster-return orange portal frame + right-flank vertical teak
       brise-soleil louver screen + stepped charcoal fascia crown + warm dining bay! */
    const cd = Math.min(1.75, Math.max(1.05, maxCan)), cy = mh + GF - 0.16;
    at('box', um, 0.02, mh, w - 0.02, y1 - mh, 0.16, [0.94, 0.93, 0.90]);
    if (sink && bayEf) {
      buildRecessedStorefrontBay(sink, bayEf, {
        uCenter: 0, width: w * 0.88, yBot: 0.14, height: GF - 0.38,
        bayPitch: 1.4, pierW: 0.34, pierDepth: 0.50,
        frameCol: [0.16, 0.18, 0.20], pierCol: brand.c1, glassCol: WARM_WIN, hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.04, ySoffit: GF - 0.18, fasciaH: 1.02, depth: cd,
        support: 'pilaster_return', fasciaCol: [0.16, 0.18, 0.20], stripeCol1: brand.c1, stripeCol2: brand.c2,
        soffitCol: TEAK, plinthCol: brand.c1,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(w * 0.80, 3.8), 0.78, brand.id, sink, bayEf, { frameCol: [0.16, 0.18, 0.20], trimCol: brand.c1 });
    } else {
      for (const sd of [-1, 1]) at('box', um + sd * (w * 0.44), 0.08, mh, 0.38, GF + 0.65, Math.min(1.15, cd * 0.72), brand.c1);
      at('winShop', um - w * 0.08, 0.18, mh + 0.14, w * 0.68, GF - 0.42, 1, WARM_WIN);
      at('box', um, 0.08, cy, w + 0.04, 0.22, cd, [0.16, 0.18, 0.20]);
      at('box', um, 0.08, cy - 0.06, w - 0.06, 0.06, Math.max(0.55, cd - 0.12), TEAK);
      putBrandAt(um, cd + 0.04, cy + 0.22, Math.min(w * 0.78, 3.8), signH * 0.96, brand.c1);
    }
    // Signature Japanese vertical cedar/teak brise-soleil slat wing on right flank
    for (let ks = 0; ks < 4; ks++) at('box', um + w * 0.26 + ks * 0.16, 0.22, mh + 0.18, 0.065, GF - 0.38, 0.16, TEAK);
    if (rClrR > 1.85) {
      const [ax, az] = P(um - w * 0.32, Math.min(1.30, rClrR - 0.68));
      add('aframe', ax, mh, az, ang, 0.94, 0.94, 0.94, brand.c2);
    }
    if (nF) {
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.22, yb + 0.48, w * 0.74, fl * 0.54, 1, DARK);
        at('box', um, 0.20, yb + fl - 0.16, w * 0.90, 0.16, 0.42, [0.16, 0.18, 0.20]); // Japanese eave band
      }
    }
  } else if (kit === 'burger_king') {
    /* UN-COLLAPSED RUKO CHAIN 2/6 — BURGER KING:
       Industrial 20/20 red-brick masonry shell + asymmetric charcoal corner signage monolith
       rising above parapet + tension-rod matte-black steel canopy w/ warm teak soffit! */
    const cd = Math.min(1.80, Math.max(1.05, maxCan)), cy = mh + GF - 0.16;
    at('box', um, 0.02, mh, w - 0.02, y1 - mh, 0.18, [0.54, 0.28, 0.20]); // warm brick facade
    at('box', um - w * 0.38, 0.12, mh, w * 0.22, (y1 - mh) + (roof ? 1.25 : 0.25), 0.44, [0.18, 0.19, 0.22]); // corner monolith
    if (sink && bayEf) {
      buildRecessedStorefrontBay(sink, bayEf, {
        uCenter: bayEf.uOf(w * 0.5 + w * 0.11), width: w * 0.74, yBot: 0.14, height: GF - 0.38,
        bayPitch: 1.45, pierW: 0.28, pierDepth: 0.48,
        frameCol: DARK, pierCol: [0.54, 0.28, 0.20], glassCol: WARM_WIN, hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: bayEf.uOf(w * 0.5 + w * 0.11), width: w * 0.78, ySoffit: GF - 0.18, fasciaH: 0.68, depth: cd,
        support: 'tension_rods', fasciaCol: DARK, stripeCol1: brand.c2, soffitCol: TEAK, steelCol: DARK,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(w * 0.72, 3.5), 0.78, brand.id, sink, bayEf, { frameCol: DARK, trimCol: brand.c2 });
    } else {
      at('winShop', um + w * 0.11, 0.19, mh + 0.14, w * 0.72, GF - 0.42, 1, WARM_WIN);
      at('cantileverVisor', um + w * 0.11, 0.18, cy, w * 0.76, 1.0, cd, DARK);
      putBrandAt(um + w * 0.11, 0.36, cy + 0.18, Math.min(w * 0.72, 3.5), signH * 0.96, brand.c1);
    }
    if (rClrR > 2.05) {
      at('patioDeck', um + w * 0.08, 0.04, mh, w * 0.78, 1.0, Math.min(1.85, rClrR - 0.65), brand.c2);
      const [bx0, bz0] = P(um + w * 0.10, Math.min(1.15, rClrR - 0.85));
      add('bistro', bx0, mh + 0.18, bz0, ang, 0.94, 0.94, 0.94, DARK);
    }
    if (nF) {
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um + w * 0.10, 0.22, yb + 0.48, w * 0.68, fl * 0.54, 1, DARK);
      }
    }
  } else if (kit === 'bakmi_gm') {
    /* UN-COLLAPSED RUKO CHAIN 3/6 — BAKMI GM:
       Classic emerald-and-cream colonnaded family noodle veranda (grounded columns w/ plinths!),
       raised ceramic entry plinth + pitched triangular entrance gable crown! */
    const cd = Math.min(1.85, Math.max(1.15, maxCan)), cy = mh + GF - 0.16;
    at('box', um, 0.02, mh, w - 0.02, y1 - mh, 0.16, [0.95, 0.95, 0.93]);
    if (sink && bayEf) {
      buildPlinthAndCurbRamp(sink, bayEf, {
        uCenter: 0, width: w, plinthDepth: Math.min(cd, Math.max(0.85, rClrR - 0.55)),
        plinthH: 0.20, rampU: w * 0.30, rampW: Math.min(1.2, w * 0.26), tileCol: [0.86, 0.86, 0.84],
      });
      buildRecessedStorefrontBay(sink, bayEf, {
        uCenter: 0, width: w * 0.94, yBot: 0.20, height: GF - 0.42,
        bayPitch: 1.4, pierW: 0.32, pierDepth: 0.48,
        frameCol: brand.c1, pierCol: WHITE, glassCol: WARM_WIN, hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.04, ySoffit: GF - 0.18, fasciaH: 0.98, depth: cd,
        support: 'columns', fasciaCol: brand.c1, stripeCol1: brand.c3, soffitCol: WHITE,
        steelCol: WHITE, plinthCol: [0.46, 0.48, 0.46],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(w * 0.82, 3.9), 0.78, brand.id, sink, bayEf, { frameCol: brand.c1, trimCol: brand.c3 });
    } else {
      at('box', um, 0.02, mh, w - 0.02, 0.20, Math.min(cd, 1.25), [0.86, 0.86, 0.84]);
      at('winShop', um, 0.18, mh + 0.20, w * 0.86, GF - 0.46, 1, WARM_WIN);
      at('box', um, 0.04, cy, w + 0.04, 0.24, cd, brand.c1);
      for (const sd of [-1, 1]) {
        at('box', um + sd * (w * 0.44), cd - 0.18, mh, 0.28, 0.40, 0.28, [0.46, 0.48, 0.46]);
        at('col', um + sd * (w * 0.44), cd - 0.18, mh + 0.38, 0.14, cy - mh - 0.38, 0.14, WHITE);
      }
      putBrandAt(um, cd + 0.04, cy + 0.22, Math.min(w * 0.80, 3.8), signH * 0.98, brand.c1);
    }
    if (nF) {
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.22, yb + 0.48, w * 0.74, fl * 0.54, 1, brand.c1);
        at('box', um, 0.22, yb + 0.48 + fl * 0.54, w * 0.82, 0.10, 0.36, brand.c1);
      }
    }
    if (roof) at('gable', um, 0.04, y1, w * 0.88, Math.min(1.65, w * 0.30), 0.32, brand.c1);
  } else if (kit === 'boba_shop') {
    /* UN-COLLAPSED RUKO CHAIN 4/6 — CHATIME / HAUS! BOBA KIOSK:
       Express walk-up counter bay (waist-high ledge + pickup sliding window) +
       cantilevered corner-bracket striped visor + projecting menu blade + ojol scooter pocket! */
    const cd = Math.min(1.38, Math.max(0.85, maxCan)), cy = mh + GF - 0.18;
    at('box', um, 0.02, mh, w - 0.02, y1 - mh, 0.16, brand.c2);
    // Waist-high walk-up tiled counter wall + bright pickup ledge + recessed service window
    at('box', um, 0.08, mh, w * 0.92, 0.92, 0.34, brand.c1);
    at('box', um, 0.14, mh + 0.90, w * 0.94, 0.09, 0.44, WHITE);
    at('winShop', um, 0.20, mh + 0.99, w * 0.86, GF - 1.26, 1, COOL_WIN);
    if (sink && bayEf) {
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.04, ySoffit: GF - 0.20, fasciaH: 0.90, depth: cd,
        support: 'corner_brackets', fasciaCol: brand.c1, stripeCol1: brand.c3,
        soffitCol: WHITE, steelCol: brand.c1,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(w * 0.82, 3.6), 0.78, brand.id, sink, bayEf, { frameCol: brand.c1, trimCol: brand.c3 });
    } else {
      at('cantileverVisor', um, 0.14, cy, w * 0.94, 1.0, cd, brand.c1);
      putBrandAt(um, 0.34, cy + 0.14, Math.min(w * 0.78, 3.6), signH * 0.94, brand.c1);
    }
    // Projecting perpendicular menu blade sign
    at('blade', um + w * 0.44, 0.24, cy - 0.45, 0.72, 0.85, 0.78, brand.c3);
    if (rClrR > 1.85) {
      const [ax, az] = P(um - w * 0.34, Math.min(1.25, rClrR - 0.65));
      add('aframe', ax, mh, az, ang + 0.15, 0.90, 0.90, 0.90, brand.c3);
      if (rClrR > 2.25) {
        const [mx, mz] = P(um + w * 0.18, Math.min(1.85, rClrR - 0.80));
        add('motoPark', mx, mh, mz, ang + 0.22, 0.94, 0.94, 0.94, [1, 1, 1]);
      }
    }
    if (nF) {
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.22, yb + 0.48, w * 0.72, fl * 0.54, 1, brand.c1);
      }
    }
  } else if (kit === 'solaria_cafe') {
    /* UN-COLLAPSED RUKO CHAIN 5/6 — SOLARIA FAMILY CAFE:
       Deep pilaster-return warm-stone dining veranda + molded bronze-purple cornice band +
       planter terrace + outdoor bistro! */
    const cd = Math.min(1.65, Math.max(1.00, maxCan)), cy = mh + GF - 0.15;
    at('box', um, 0.02, mh, w - 0.02, y1 - mh, 0.16, [0.94, 0.91, 0.86]);
    if (sink && bayEf) {
      buildRecessedStorefrontBay(sink, bayEf, {
        uCenter: 0, width: w * 0.90, yBot: 0.16, height: GF - 0.38,
        bayPitch: 1.45, pierW: 0.36, pierDepth: 0.52,
        frameCol: brand.c3, pierCol: [0.92, 0.88, 0.81], glassCol: WARM_WIN, hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: 0, width: w + 0.06, ySoffit: GF - 0.16, fasciaH: 0.96, depth: cd,
        support: 'pilaster_return', fasciaCol: brand.c1, stripeCol1: brand.c3,
        soffitCol: [0.94, 0.91, 0.86], plinthCol: [0.88, 0.84, 0.76],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(w * 0.80, 3.8), 0.78, brand.id, sink, bayEf, { frameCol: brand.c1, trimCol: brand.c3 });
    } else {
      for (const sd of [-1, 1]) at('box', um + sd * (w * 0.45), 0.08, mh, 0.36, GF, Math.min(1.15, cd * 0.70), [0.90, 0.86, 0.78]);
      at('winShop', um, 0.18, mh + 0.16, w * 0.78, GF - 0.42, 1, WARM_WIN);
      at('box', um, 0.06, cy, w + 0.04, 0.24, cd, brand.c1);
      at('corn', um, cd, cy + 0.22, w + 0.08, 0.72, 0.72, brand.c3);
      putBrandAt(um, cd + 0.04, cy + 0.22, Math.min(w * 0.76, 3.6), signH * 0.94, brand.c1);
    }
    if (rClrR > 1.85) {
      const [bx0, bz0] = P(um - w * 0.20, Math.min(1.40, rClrR - 0.72));
      add('bistro', bx0, mh, bz0, ang, 0.94, 0.94, 0.94, brand.c1);
      const [px, pz] = P(um + w * 0.34, Math.min(1.05, rClrR - 0.65));
      add('palmPot', px, mh, pz, ang, 0.78, 0.84, 0.78, [1, 1, 1]);
    }
    if (nF) {
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.22, yb + 0.48, w * 0.76, fl * 0.54, 1, brand.c3);
        at('balc', um, 0.20, yb, w * 0.80, 0.86, 0.58, [0.92, 0.88, 0.81]);
      }
    }
  } else if (kit === 'richeese') {
    /* UN-COLLAPSED RUKO CHAIN 6/6 — RICHEESE FACTORY:
       Bold matte-black industrial shell + asymmetric crimson projecting corner fin +
       tension-rod steel truss canopy + stepped sawtooth fire-orange crown parapet! */
    const cd = Math.min(1.85, Math.max(1.10, maxCan)), cy = mh + GF - 0.16;
    at('box', um, 0.02, mh, w - 0.02, y1 - mh, 0.16, [0.15, 0.16, 0.18]);
    at('box', um + w * 0.40, 0.14, mh, w * 0.18, (y1 - mh) + (roof ? 1.35 : 0.25), 0.48, brand.c1);
    if (sink && bayEf) {
      buildRecessedStorefrontBay(sink, bayEf, {
        uCenter: bayEf.uOf(w * 0.5 - w * 0.09), width: w * 0.78, yBot: 0.12, height: GF - 0.36,
        bayPitch: 1.4, pierW: 0.26, pierDepth: 0.46,
        frameCol: [0.14, 0.15, 0.17], pierCol: [0.18, 0.19, 0.22], glassCol: WARM_WIN, hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, bayEf, {
        uCenter: bayEf.uOf(w * 0.5 - w * 0.09), width: w * 0.80, ySoffit: GF - 0.18, fasciaH: 0.96, depth: cd,
        support: 'tension_rods', fasciaCol: brand.c1, stripeCol1: brand.c2,
        soffitCol: [0.16, 0.17, 0.19], steelCol: brand.c2,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(w * 0.74, 3.6), 0.78, brand.id, sink, bayEf, { frameCol: [0.16, 0.17, 0.19], trimCol: brand.c2 });
    } else {
      at('winShop', um - w * 0.09, 0.19, mh + 0.14, w * 0.76, GF - 0.42, 1, WARM_WIN);
      at('cantileverVisor', um - w * 0.09, 0.18, cy, w * 0.78, 1.05, cd, brand.c1);
      putBrandAt(um - w * 0.09, 0.36, cy + 0.16, Math.min(w * 0.74, 3.6), signH * 0.96, brand.c1);
    }
    if (rClrR > 1.95) {
      const [mx, mz] = P(um - w * 0.12, Math.min(1.85, rClrR - 0.80));
      add('motoPark', mx, mh, mz, ang + 0.25, 0.98, 0.98, 0.98, [1, 1, 1]);
    }
    if (nF) {
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um - w * 0.08, 0.22, yb + 0.45, w * 0.70, fl * 0.54, 1, brand.c2);
      }
    }
    if (roof) {
      at('wedge', um - w * 0.12, 0.06, y1, w * 0.68, 1.35, 0.85, brand.c1);
      at('box', um, 0.18, y1 + 0.02, w, 0.18, 0.28, brand.c2);
    }
  } else if (kit === 'ruko_modern_2026') {
    /* ======================================================================
       11) RUKO MODERN 2026 (Cibubur / Cideng photo!):
           Sharp minimalist triangular gable roof crown, raw exposed concrete
           panels, floating white-framed dark terracotta roster box, 2F linear
           planter boxes, wide black steel parking canopy, warm interior glow!
       ====================================================================== */
    const cd = Math.min(1.65, maxCan), cy = mh + GF - 0.14;
    at('box', um, 0.03, mh, w - 0.02, GF, 0.16, [0.90, 0.89, 0.86]);
    at('winShop', um, 0.21, mh + 0.10, w * 0.84, GF - 0.36, 1, WARM_WIN);
    // Wide flat black steel canopy with warm timber soffit
    at('box', um, 0.04, cy, w - 0.02, 0.16, cd, SLATE);
    at('box', um, 0.06, cy - 0.06, w * 0.92, 0.06, cd * 0.88, TEAK);
    if (rClrR > 1.65) {
      // Built-in low planter strip + warm bistro or palm pot
      at('box', um - w * 0.22, 0.55, mh, w * 0.42, 0.36, 0.40, WHITE);
      at('box', um - w * 0.22, 0.58, mh + 0.34, w * 0.38, 0.30, 0.32, LEAF);
      const [px, pz] = P(um + w * 0.36, Math.min(1.15, rClrR - 0.65));
      add('palmPot', px, mh, pz, ang, 0.72, 0.78, 0.72, [1, 1, 1]);
    }
    if (nF) {
      const h2 = y1 - mh - GF;
      at('box', um, 0.03, mh + GF, w - 0.02, h2, 0.16, [0.93, 0.93, 0.91]); // crisp white gable wall
      // Raw exposed concrete panel inlay on 2F
      at('box', um, 0.19, mh + GF + 0.25, w * 0.72, Math.max(1.2, h2 - 0.45), 0.10, [0.64, 0.64, 0.62]);
      // Floating white-framed dark terracotta roster box centered on 2F!
      at('box', um, 0.29, mh + GF + 0.65, w * 0.56, Math.min(2.1, fl * 0.66), 0.34, WHITE);
      at('box', um, 0.36, mh + GF + 0.77, w * 0.48, Math.min(1.86, fl * 0.58), 0.30, ROST);
      at('grille', um, 0.67, mh + GF + 0.77, w * 0.46, Math.min(1.84, fl * 0.56), 1, DARK);
      // 2F linear sill green planter strip!
      at('box', um, 0.22, mh + GF + 0.04, w * 0.86, 0.28, 0.38, WHITE);
      at('box', um, 0.26, mh + GF + 0.30, w * 0.80, 0.26, 0.30, LEAF);
      for (let f = 1; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.45, w * 0.68, fl * 0.56, 1, DARK);
      }
    }
    // Crisp minimalist triangular gable crown!
    if (roof) at('gable', um, 0.03, y1, w - 0.04, Math.min(2.15, w * 0.38), 0.32, [0.93, 0.93, 0.91]);
  } else if (kit === 'ruko_pasar_baru') {
    /* ======================================================================
       12) PASAR BARU COMMERCIAL (Tropic Pasar Baru photo!):
           Ribbed vertical white/silver metal-sheet fascia + deep dark-blue
           painted soffit + brown accordion gates + perpendicular weathered
           lightbox blade sign + potted palms!
       ====================================================================== */
    const cd = Math.min(1.55, maxCan), cy = mh + GF - 0.14;
    at('winShop', um, 0.04, mh + 0.14, w * 0.84, GF - 0.38, 1, WARM_WIN);
    // Brown folded accordion iron gates pushed to left & right sides
    for (const sd of [-1, 1]) at('roll', um + sd * (w * 0.42), 0.06, mh, w * 0.14, GF - 0.22, 1, [0.40, 0.28, 0.20]);
    // Deep dark-blue painted corrugated soffit + tall vertical ribbed silver-white metal fascia!
    at('box', um, 0.03, cy - 0.08, w - 0.02, 0.12, cd, NAVY_S);
    at('box', um, 0.03, cy + 0.04, w - 0.02, 1.08, cd, [0.88, 0.90, 0.92]);
    // Subtle vertical ribs on the metal fascia
    for (let rk = -2; rk <= 2; rk++) at('box', um + rk * (w * 0.19), cd + 0.02, cy + 0.05, 0.04, 1.04, 0.04, [0.74, 0.77, 0.80]);
    // Perpendicular glowing lightbox blade sign projecting off column!
    at('blade', um - w * 0.44, 0.36, cy + 0.15, 0.85, 1.05, 1.0, SIGN[Math.floor(q(16) * SIGN.length)]);
    if (rClrR > 1.7) {
      const [px, pz] = P(um + w * 0.36, Math.min(1.15, rClrR - 0.65));
      add('palmPot', px, mh, pz, ang, 0.68, 0.72, 0.68, [1, 1, 1]);
      if (q(48) < 0.45 && rClrR > 2.3) {
        const [mx, mz] = P(um - w * 0.12, Math.min(1.75, rClrR - 0.85));
        add('motoPark', mx, mh, mz, ang - 0.25, 0.95, 0.95, 0.95, [1, 1, 1]);
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, paint);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.23, yb + 0.55, w * 0.76, fl * 0.54, 1, WOOD);
        at('box', um, 0.22, yb + 0.55 + fl * 0.54, w * 0.84, 0.12, 0.40, WHITE);
      }
    }
  } else if (kit === 'ruko_peranakan') {
    /* ======================================================================
       13) HERITAGE SENEN / PERANAKAN SHOPHOUSE (Senen photo!):
           Blue timber folding doors, terracotta clay-tile rain eaves between
           1F & 2F, deep shaded 2F loggia with turquoise geometric iron
           balustrade, ventilation roster squares, stepped heritage gable!
       ====================================================================== */
    const cd = Math.min(1.40, maxCan), cy = mh + GF - 0.14;
    // Painted heritage timber folding doors + side shutter window
    at('box', um - w * 0.18, 0.04, mh, w * 0.54, GF - 0.34, 0.10, [0.36, 0.52, 0.62]);
    at('win', um + w * 0.28, 0.04, mh + 0.65, w * 0.32, GF - 1.15, 1, [0.36, 0.52, 0.62]);
    // Terracotta clay-tile sloped rain eaves between 1F and 2F!
    at('awn', um, 0.03, cy + 0.10, w - 0.02, 1.0, cd, [0.74, 0.37, 0.20]);
    if (rClrR > 1.5) at('pot', um + w * 0.36, 0.65, mh, 1.0, 1.15, 1.0, [1, 1, 1]);
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.14, paint);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        // Deep shaded 2F loggia recessed shadow box + turquoise decorative iron balustrade!
        at('box', um, 0.18, yb + 0.12, w * 0.86, fl - 0.35, 0.12, [0.09, 0.09, 0.11]);
        at('balc', um, 0.22, yb, w * 0.88, 0.92, 0.66, WHITE);
        at('grille', um, 0.90, yb + 0.14, w * 0.84, 0.78, 1, TURQ);
        // Row of ventilation roster dots above loggia
        for (let rv = -2; rv <= 2; rv++) at('box', um + rv * (w * 0.16), 0.19, yb + fl - 0.38, 0.22, 0.22, 0.08, [0.22, 0.22, 0.22]);
      }
    }
    // Stepped Chinese-Indies / Art-Deco heritage gable parapet + party-wall ridges (sopiana!)
    if (roof) {
      at('gable', um, 0.03, y1, uw - 0.04, Math.min(1.95, uw * 0.35), 0.32, paint);
      at('box', um, 0.03, y1 + Math.min(1.95, uw * 0.35) - 0.15, uw * 0.34, 0.42, 0.36, WHITE);
      at('corn', um, 0.03, y1 + 0.02, uw + 0.04, 0.85, 0.85, WHITE);
    }
  } else if (kit === 'kyai_tapa_90s_ruko' || kit === 'gadai_shop' || kit === 'upnormal_cafe' || kit === 'dominos') {
    /* ======================================================================
       14) JL. KYAI TAPA 1988-2005 ARTERIAL BOULEVARD RUKO + REGIONAL CHAINS:
           Deep galvanized steel-pipe spandek awning, folded harmonika iron
           gate flanking bright storefront glass, patchy per-bay ACP renovation
           vs weathered plaster upper floors, concrete eyebrow sunshades,
           security grilles, clustered outdoor AC units, & split-tenant signage!
       ====================================================================== */
    const cd = Math.min(3.05, Math.max(1.25, maxCan + 0.35));
    const cy = mh + GF - 0.14;
    const isCafe = kit === 'upnormal_cafe';
    const isGadai = kit === 'gadai_shop';
    const isDom = kit === 'dominos';
    const hasAcpRenov = isCafe || isGadai || isDom || q(61) < (regionMeta?.subzone === 'KT-5' ? 0.42 : 0.28);

    // Ground floor: bright interior glass + folded steel harmonika gate bunched at party wall
    at('box', um, 0.02, mh, w - 0.02, 0.16, 0.45, [0.76, 0.74, 0.70]);
    at('winShop', um, 0.05, mh + 0.16, w * 0.86, GF - 0.44, 1, isCafe ? WARM_WIN : COOL_WIN);
    at('roll', um + w * 0.43, 0.08, mh + 0.16, Math.min(0.45, w * 0.12), GF - 0.42, 1, ROLLC[Math.floor(q(11) * ROLLC.length)]);

    // Deep galvanized pipe-truss spandek canopy projecting over scooter forecourt
    const canCol = isCafe ? [0.20, 0.21, 0.23] : isGadai ? [0.06, 0.42, 0.24] : isDom ? [0.04, 0.34, 0.62] : [0.58, 0.61, 0.64];
    at('spandekCanopy', um, 0.03, cy, w - 0.02, 1, cd, canCol);
    if (cd > 1.85) {
      for (const sd of [-1, 1]) at('col', um + sd * (w * 0.45), cd - 0.14, mh, 0.09, cy - mh - 0.08, 0.09, [0.56, 0.58, 0.60]);
    }

    // Tenant fascia board mounted cleanly above canopy lip
    if (brand) {
      putBrandAt(um, 0.30, cy + 0.12, signW, signH * 1.02, brand.c1);
      if (isGadai || isCafe) {
        at('floodArm', um, 0.32, cy + 0.18 + signH, Math.min(w * 0.76, 3.6), 1, 1, [0.95, 0.95, 0.92]);
      }
    } else if (q(8) < 0.82) {
      at('box', um, 0.18, cy + 0.14, w * 0.86, 0.78, 0.16, SIGN[Math.floor(q(6) * SIGN.length)]);
    }

    // Street-edge contextual forecourt micro-props (respecting 2.4m Door-Corridor Invariant!)
    if (rClrR > 1.75) {
      if (isCafe && rClrR > 2.2) {
        const [bx0, bz0] = P(um - w * 0.30, Math.min(1.55, rClrR - 0.75));
        add('bistro', bx0, mh, bz0, ang, 0.92, 0.92, 0.92, [0.22, 0.23, 0.25]);
      } else if (rClrR > 1.95 && q(43) < 0.52) {
        const [ax, az] = P(um + w * 0.36, Math.min(1.35, rClrR - 0.68));
        add('aframe', ax, mh, az, ang + (q(44) - 0.5) * 0.25, 0.96, 0.96, 0.96, brand ? brand.c2 : SIGN[Math.floor(q(14) * SIGN.length)]);
      }
      if (rClrR > 2.45 && q(49) < 0.70) {
        const [mx, mz] = P(um + (isCafe ? w * 0.24 : -w * 0.14), Math.min(2.15, rClrR - 0.85));
        add('motoPark', mx, mh, mz, ang + 0.20 + (q(45) - 0.5) * 0.24, 0.95, 0.95, 0.95, [1, 1, 1]);
      }
    }

    // Upper floors: patchy ACP renovation vs weathered 90s West-Jakarta plaster + concrete eyebrows + clustered ACs
    if (nF) {
      const upperWall = isCafe ? [0.22, 0.23, 0.26]
        : hasAcpRenov ? [0.76, 0.78, 0.80]
        : paint.map(v => v * (0.86 + 0.10 * q(63)));
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, upperWall);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        const winH = fl * 0.52;
        at('win', um, 0.22, yb + 0.52, w * 0.78, winH, 1, isCafe ? DARK : frameC);
        // Thin concrete eyebrow sunshade above each window bay
        at('box', um, 0.20, yb + 0.52 + winH + 0.04, w * 0.86, 0.11, 0.44, conc);
        // Narrow utility balcony + security iron grille on alternate bays
        if (!hasAcpRenov && q(28 + f) < 0.68) {
          at('balc', um, 0.20, yb, w * 0.88, 0.92, 0.58, conc);
          at('grille', um, 0.80, yb + 0.10, w * 0.86, fl * 0.42, 1, GRC[Math.floor(q(30 + f) * GRC.length)]);
        }
        // Dense West-Jakarta split AC outdoor units (staggered left/right!)
        if (q(34 + f) < 0.78) {
          const acSide = ((f + Math.floor(q(39) * 2)) % 2 === 0) ? 0.34 : -0.34;
          at('ac', um + w * acSide, 0.22, yb + 0.40, 1, 1, 1, WHITE);
        }
      }
    }
    if (q(10) < 0.42 && nF) {
      at('blade', um - w * 0.44, 0.34, mh + GF + 0.75, 0.85, 0.95, 0.92, brand ? brand.c1 : SIGN[Math.floor(q(16) * SIGN.length)]);
    }
  } else if (kit === 'student_kos_shophouse') {
    /* ======================================================================
       15) DR. SUSILO / TAWAKAL STUDENT SHOPHOUSE & KOS-KOSAN HYBRID:
           Ground-floor open print/laundry/warung/kopi bay with low spandek
           canopy, A-frame tariff sign, laundry rack / scooter bays; upper 2F-3F
           continuous steel-railing kos corridor, compact room windows,
           clustered split ACs, & student drying laundry!
       ====================================================================== */
    const cd = Math.min(2.35, Math.max(1.15, maxCan + 0.20));
    const cy = mh + Math.min(3.35, GF - 0.10);
    at('box', um, 0.02, mh, w - 0.02, 0.14, 0.40, [0.78, 0.76, 0.72]);
    at('winShop', um, 0.04, mh + 0.14, w * 0.84, Math.max(2.3, cy - mh - 0.30), 1, q(19) < 0.5 ? NEON_WIN : COOL_WIN);
    at('spandekCanopy', um, 0.02, cy, w - 0.02, 1, cd, AWNC[Math.floor(q(13) * AWNC.length)]);
    if (brand) {
      putBrandAt(um, 0.28, cy + 0.08, signW, signH * 0.92, brand.c1);
    } else {
      // Wide student vinyl banner (`PRINT · JILID · KOST · LAUNDRY`)
      at('banner', um, cd - 0.04, cy - 0.52, Math.min(w * 0.86, 3.6), 0.56, 1, SIGN[Math.floor(q(6) * SIGN.length)]);
    }
    if (rClrR > 1.65) {
      const [ax, az] = P(um - w * 0.34, Math.min(1.25, rClrR - 0.65));
      add('aframe', ax, mh, az, ang + 0.12, 0.92, 0.92, 0.92, brand ? brand.c2 : [0.95, 0.80, 0.14]);
      if (rClrR > 2.25 && q(46) < 0.78) {
        const [mx, mz] = P(um + w * 0.16, Math.min(1.95, rClrR - 0.80));
        add('motoPark', mx, mh, mz, ang + 0.26, 0.94, 0.94, 0.94, [1, 1, 1]);
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, paint);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        // Exterior student kos corridor balcony + hollow-steel railing
        at('balc', um, 0.18, yb, w * 0.94, 0.92, 0.92, [0.74, 0.72, 0.68]);
        at('grille', um, 1.08, yb + 0.12, w * 0.92, 0.88, 1, DARK);
        // Twin compact kos room windows side-by-side
        const nWin = w > 4.2 ? 2 : 1;
        for (let wi = 0; wi < nWin; wi++) {
          const wu = um + (nWin === 2 ? (wi === 0 ? -w * 0.22 : w * 0.22) : 0);
          at('win', wu, 0.22, yb + 0.58, nWin === 2 ? w * 0.34 : w * 0.62, fl * 0.46, 1, WOOD);
        }
        // Dense student AC units + hanging kos laundry!
        if (q(34 + f) < 0.84) at('ac', um + w * 0.36, 0.22, yb + 0.42, 1, 1, 1, WHITE);
        if (q(55 + f) < 0.56) at('cloth', um - w * 0.12, 0.72, yb + 0.14, Math.min(w * 0.58, 2.2), 1, 1, [1, 1, 1]);
      }
    }
  } else if (kit === 'senopati_boutique') {
    /* ======================================================================
       16) SENOPATI / KEBAYORAN BARU BOUTIQUE F&B VILLA (SG-5 Sudirman South):
           Converted upscale residential-to-dining frontage: matte oat or
           charcoal plaster shell, warm 3000K recessed black-steel glazing,
           slim matte-black architectural awning, vertical teak louver screen,
           minimalist brass/dark plaque (ZERO cluttered banners/rolling doors!),
           & curated sidewalk bistro/planter terrace!
       ====================================================================== */
    const darkShell = q(15) < 0.38;
    const shellCol = darkShell ? [0.22, 0.23, 0.25] : [0.89, 0.86, 0.80];
    const cd = Math.min(1.55, Math.max(0.85, maxCan));
    const cy = mh + Math.min(3.55, GF - 0.18);
    // Raised travertine/andesite entry plinth + recessed warm hospitality glazing
    at('box', um, 0.02, mh, w - 0.02, 0.24, 0.52, darkShell ? ANDESITE : TRAV);
    at('winShop', um, 0.04, mh + 0.24, w * 0.90, Math.max(2.4, cy - mh - 0.36), 1, WARM_WIN);
    // Matte-black steel framing pilasters & slim cantilevered steel blade canopy
    for (const sd of [-1, 1]) at('box', um + sd * (w * 0.46), 0.08, mh + 0.24, 0.14, cy - mh - 0.24, 0.18, DARK);
    at('box', um, 0.02, cy, w - 0.02, 0.11, cd, DARK);
    at('box', um, 0.02, cy - 0.04, w - 0.08, 0.05, Math.max(0.45, cd - 0.12), TEAK);
    // Minimalist architectural fascia plaque or brand emblem
    if (brand) {
      putBrandAt(um, 0.24, cy + 0.14, Math.min(w * 0.62, 2.8), Math.min(0.76, signH * 0.84), DARK);
    } else {
      at('box', um, 0.16, cy + 0.16, Math.min(w * 0.48, 2.1), 0.48, 0.12, darkShell ? TRAV : DARK);
    }
    // Sidewalk bistro seating + lush planter pot (strictly respecting door clearance)
    if (rClrR > 1.85) {
      const [bx0, bz0] = P(um - w * 0.26, Math.min(1.45, rClrR - 0.72));
      add('bistro', bx0, mh, bz0, ang, 0.96, 0.96, 0.96, darkShell ? TEAK : DARK);
      if (w > 3.6 && rClrR > 2.0) {
        const [px0, pz0] = P(um + w * 0.34, Math.min(1.15, rClrR - 0.65));
        add('palmPot', px0, mh, pz0, ang, 0.75, 0.78, 0.75, LEAF);
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, shellCol);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.20, yb + 0.42, w * 0.78, fl * 0.56, 1, DARK);
        // Signature Senopati vertical teak-slat architectural louver screen over half bay
        if (q(25 + f) < 0.72) {
          const side = q(29 + f) < 0.5 ? -0.22 : 0.22;
          at('box', um + w * side, 0.28, yb + 0.22, w * 0.44, fl * 0.74, 0.14, TEAK);
        }
        at('box', um, 0.16, yb + fl - 0.14, w * 0.92, 0.12, 0.34, darkShell ? SLATE : CREAM);
      }
    }
  } else if (kit === 'sudirman_office_arcade') {
    /* ======================================================================
       17) SUDIRMAN / BENHIL / KARET / MAMPANG CORPORATE-BELT SHOPHOUSE (SG-1/3/7):
           Modernized CBD backing-pocket ruko serving white-collar employees:
           dark granite base plinth, bright cool-white glass storefront, sleek
           charcoal cantilevered canopy, clean backlit corporate fascia, modern
           cream/cool-grey plastered upper bays with dark ribbon windows & neat
           commuter scooter forecourt.
       ====================================================================== */
    const cd = Math.min(1.85, Math.max(1.05, maxCan));
    const cy = mh + Math.min(3.65, GF - 0.12);
    const bodyCol = q(17) < 0.52 ? [0.90, 0.90, 0.88] : [0.78, 0.81, 0.84];
    at('box', um, 0.02, mh, w - 0.02, 0.22, 0.46, ANDESITE);
    at('winShop', um, 0.04, mh + 0.22, w * 0.92, Math.max(2.4, cy - mh - 0.34), 1, q(19) < 0.65 ? COOL_WIN : WARM_WIN);
    // Clean charcoal-steel flat cantilevered canopy (no rusted corrugated awnings)
    at('box', um, 0.02, cy, w - 0.02, 0.16, cd, SLATE);
    at('box', um, 0.02, cy - 0.05, w - 0.06, 0.06, Math.max(0.55, cd - 0.10), CREAM);
    if (brand) {
      putBrandAt(um, 0.26, cy + 0.18, signW, signH * 0.96, brand.c1);
    } else if (q(8) < 0.78) {
      at('box', um, 0.20, cy + 0.18, w * 0.82, 0.72, 0.16, SIGN[Math.floor(q(6) * SIGN.length)]);
    }
    if (rClrR > 1.85) {
      if (q(41) < 0.46) {
        const [ax, az] = P(um + w * 0.32, Math.min(1.30, rClrR - 0.68));
        add('aframe', ax, mh, az, ang + (q(44) - 0.5) * 0.20, 0.94, 0.94, 0.94, brand ? brand.c2 : SLATE);
      }
      if (rClrR > 2.40 && q(49) < 0.62) {
        const [mx, mz] = P(um - w * 0.12, Math.min(2.05, rClrR - 0.85));
        add('motoPark', mx, mh, mz, ang + 0.18 + (q(45) - 0.5) * 0.20, 0.95, 0.95, 0.95, [1, 1, 1]);
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, bodyCol);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl;
        at('win', um, 0.22, yb + 0.46, w * 0.82, fl * 0.56, 1, DARK);
        at('box', um, 0.18, yb + fl - 0.16, w * 0.94, 0.14, 0.38, conc);
        if (q(34 + f) < 0.52) at('ac', um + w * 0.36, 0.22, yb + 0.36, 1, 1, 1, WHITE);
      }
    }
  } else {
    /* ======================================================================
       14) RUKO KLASIK JAKARTA 90AN (rolling door + goods + kerangkeng besi +
           corrugated awning + wooden warteg bench + AC + rooftop tank)
       ====================================================================== */
    const cd = Math.min(1.35, maxCan), cy = mh + GF - 0.08 + (q(3) - 0.5) * 0.35;
    if (q(1) < 0.50) at('roll', um, 0.03, mh, w - 0.02, GF - 0.35, 1, ROLLC[Math.floor(q(11) * ROLLC.length)]);
    else {
      at('box', um, 0.03, mh, w - 0.04, GF - 0.35, 0.08, [0.07, 0.07, 0.08]);
      for (let k = 0; k < 3; k++) at('box', um + (k - 1) * w * 0.31, 0.18 + q(12 + k) * 0.42, mh, w * 0.26, 0.48 + q(k + 5) * 0.72, 0.58, GOODS[Math.floor(q(18 + k) * GOODS.length)]);
    }
    at('awn', um, 0.02, cy + 0.22, w - 0.02, 1, cd, AWNC[Math.floor(q(13) * AWNC.length)]);
    if (rClrR > 1.55) {
      at('box', um - w * 0.25, 0.82, mh, 1.35, 0.42, 0.36, WOOD);
      if (q(49) < 0.38 && rClrR > 2.4) {
        const [mx, mz] = P(um + w * 0.15, Math.min(1.85, rClrR - 0.85));
        add('motoPark', mx, mh, mz, ang + 0.15, 0.95, 0.95, 0.95, [1, 1, 1]);
      }
    }
    if (nF) {
      at('box', um, 0.03, mh + GF, w - 0.02, y1 - mh - GF, 0.16, paint);
      if (q(8) < 0.78) at('box', um, 0.21, mh + GF + 0.30, w * 0.76, 0.66, 0.12, SIGN[Math.floor(q(6) * SIGN.length)]);
      for (let f = 0; f < nF; f++) {
        const yb = mh + GF + f * fl, gc = GRC[Math.floor(q(30) * GRC.length)];
        at('balc', um, 0.20, yb, w * 0.90, 1, 0.82, conc);
        at('win', um, 0.23, yb + 0.25, w * 0.64, fl - 0.75, 1, frameC);
        at('grille', um, 1.10, yb + 0.12, w * 0.90, fl - 0.45, 1, gc);
        if (q(34 + f) < 0.6) at('ac', um + w * 0.35, 0.21, yb + 0.45, 1, 1, 1, WHITE);
      }
    }
    if (q(10) < 0.35 && nF) at('blade', um - w * 0.42, 0.34, mh + GF + 0.8, 1, 0.95, 1, SIGN[Math.floor(q(16) * SIGN.length)]);
  }

  // Rooftop parapet + water tank + dish for flat-parapet kits
  if (roof && kit !== 'ruko_peranakan' && kit !== 'ruko_modern_2026' && kit !== 'kopi_tuku' && kit !== 'kopi_nako' && kit !== 'heritage_cafe' && kit !== 'artisan_bakery' && kit !== 'padang_gonjong' && kit !== 'sabang_padang' && kit !== 'bakmi_gm' && kit !== 'richeese') {
    const ph = 0.55 + q(40) * 1.10;
    const pCol = kit === 'kopi_kenangan' ? CHOC : kit === 'janji_jiwa' ? DARK : kit === 'fore_coffee' ? WHITE : paint;
    at('box', um, 0.02, y1, w - 0.02, ph, 0.24, pCol);
    at('corn', um, 0.02, y1 + ph, uw + 0.06, 1, 1, kit === 'kopi_kenangan' ? CREAM : WHITE);
    if (q(50) < 0.42 && deep > 6) {
      const [tx, tz] = P(um + (q(52) - 0.5) * w * 0.4, -2.5);
      if (inSafeRoof(tx, tz, 1.0)) {
        add('stand', tx, y1, tz, ang, 1.25, 1.4, 1.25, [0.4, 0.42, 0.44]);
        add('tank', tx, y1 + 1.4, tz, ang, 1.05, 1.25 + q(53) * 0.35, 1.05, TANK[Math.floor(q(54) * 3)]);
      }
    }
    if (q(51) < 0.18) {
      const [dx0, dz0] = P(um - w * 0.28, -1.4);
      if (inSafeRoof(dx0, dz0, 0.7)) add('dish', dx0, y1, dz0, ang, 1, 1, 1, WHITE);
    }
  } else if (!roof) {
    at('corn', um, 0, y1 - 0.4, uw, 0.8, 0.8, WHITE);
  }
}

/**
 * Emit a complete photo-accurate Standalone QSR / Flagship Commercial building
 * with genuinely distinct tectonic grammars across every brand family:
 *  - Drive-Thru QSRs: McDonald's, KFC, HokBen, Burger King, Richeese
 *  - Modern Glasshouse Cafes: Kopi Nako, Fore Coffee, Kopi Kenangan, Anomali, Tanamera
 *  - Heritage / Veranda Coffee & Bakery: Starbucks (Heritage / Reserve), Bakoel Koffie, Monsieur Spoon
 *  - Nusantara & Family Dining: RM Padang Gonjong, Mie Gacoan, Bakmi GM, Solaria
 */
export function emitStandaloneQSR(p) {
  const {
    at, add, P, ang, l, mh, y0, y1, H, brand, rClrR, DARK, WHITE, BRAND_SIGNS, frame = null, bld = null,
  } = p;
  const hSpan = Math.max(4.0, y1 - mh);
  const mid = l * 0.5;
  const TEAK = [0.56, 0.38, 0.21];
  const CREAM_H = [0.92, 0.89, 0.81];
  const ANDESITE = [0.22, 0.23, 0.25];
  const sink = bld ? makeProceduralSink(bld) : null;
  const ef = frame?.frame || (sink ? makeLocalEdgeFrameFromP(P, mid, mh, l) : null);
  const ledger = frame?.ledger || null;

  const putBrandAt = (uPos, zOut, yBot, maxW, maxH, cabCol, brId = brand.id) => {
    const { sw, sh } = fitBrandSign(maxW, maxH, BRAND_ATLAS_ASPECT);
    at('box', uPos, zOut - 0.18, yBot, sw + 0.14, sh + 0.10, 0.18, cabCol);
    if (BRAND_SIGNS.length < 24000) {
      const [bx, bz] = P(uPos, zOut + 0.018);
      BRAND_SIGNS.push([bx, yBot + (sh + 0.10) * 0.5, bz, ang, sw, sh, brId]);
    }
  };

  // Reserve main entrance door corridor in shared ledger so patios/drive-thru/pylons never collide!
  if (ledger && !ledger.hasKind('door_corridor')) {
    ledger.reserveForce(mid - 1.25, mid + 1.25, 0.0, Math.min(2.2, Math.max(1.2, rClrR - 0.4)), 'door_corridor');
  }

  const reservePatio = (u0, u1, o0, o1, kind = 'qsr_patio') => {
    if (kind.startsWith('drive_thru') && (!frame?.vehicleAccess || frame.retail?.street?.driveway !== 'mapped')) return false;
    if (!ledger) return true;
    return ledger.tryReserve(u0, u1, o0, o1, kind, 0.10);
  };

  if (brand.kit === 'mcdonalds') {
    /* MCDONALD'S STANDALONE / CORNER DRIVE-THRU PAVILION:
       Grounded dark-stone service core + recessed 2-story curtain storefront + wrap-around YELLOW
       spandrel band + grounded roof fascia pedestal holding 3D Golden Arches (FIXED floating!) +
       grounded parapet signboard wall (FIXED loose cabinet!) + anchored tension-rod wood-soffit
       canopy (FIXED unsupported canopy!) + Drive-Thru clearance gantry! */
    const glassW = l * 0.76, glassMid = l * 0.58;
    const canD = Math.min(2.35, Math.max(1.30, rClrR - 0.8));
    // Dark stone service core shaft on left
    at('box', l * 0.12, 0.03, mh, l * 0.22, hSpan + 0.55, 0.55, [0.20, 0.21, 0.23]);
    // Recessed curtain-wall ground storefront + upper 2nd-story glazing
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(glassMid), width: glassW, yBot: 0.12, height: Math.min(3.52, hSpan - 0.85),
        bayPitch: 1.65, pierW: 0.34, pierDepth: 0.50,
        frameCol: [0.16, 0.18, 0.20], pierCol: [0.22, 0.23, 0.25], glassCol: [0.98, 0.84, 0.56], hasSlidingDoor: true,
      });
      if (hSpan > 5.4) {
        at('winShop', glassMid, 0.08, mh + 3.72, glassW * 0.94, hSpan - 4.45, 1, [0.96, 0.82, 0.54]);
      }
      // Anchored wide tension-rod entrance canopy with warm teak soffit & yellow trim (ZERO floating slab!)
      buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(glassMid), width: Math.min(7.8, glassW * 0.86), ySoffit: Math.min(3.66, hSpan - 1.1),
        fasciaH: 0.46, depth: canD, support: 'tension_rods',
        fasciaCol: [0.16, 0.20, 0.18], stripeCol1: [0.98, 0.78, 0.10], soffitCol: TEAK, steelCol: DARK,
      });
    } else {
      at('winShop', glassMid, 0.06, mh + 0.12, glassW, hSpan - 0.55, 1, [0.98, 0.84, 0.56]);
      at('cantileverVisor', glassMid, 0.08, mh + 3.68, Math.min(7.4, glassW * 0.80), 1.08, canD, [0.18, 0.19, 0.21]);
    }
    // Wrap-around bold McDonald's YELLOW horizontal spandrel band + stepped matte-espresso roof crown!
    at('box', glassMid, 0.06, y1 - 1.35, glassW + 0.28, 0.62, 0.52, [0.98, 0.78, 0.10]);
    at('box', glassMid, 0.06, y1 - 0.40, glassW + 0.26, 0.46, 0.48, [0.16, 0.20, 0.18]);
    // FIXED: Grounded roof fascia pedestal supporting 3D Golden Arches `M` (ZERO floating arches!)
    const archU = glassMid - glassW * 0.22;
    at('box', archU, 0.06, y1 - 0.40, 2.35, 0.56, 0.68, [0.16, 0.20, 0.18]);
    const [mX, mZ] = P(archU, 0.42);
    add('archM3d', mX, y1 + 0.12, mZ, ang, 2.20, 2.00, 1.25, [1, 1, 1]);
    // FIXED: Grounded parapet pedestal + aspect-locked 2:1 McDonald's roof cabinet flush (ZERO stretch / ZERO floating!)
    const cabU = glassMid + glassW * 0.18;
    const { sw: mcdSw, sh: mcdSh } = fitBrandSign(Math.min(4.4, glassW * 0.46), 1.32, BRAND_ATLAS_ASPECT);
    const mcdCabBot = y1 - 0.04;
    at('box', cabU, 0.06, y1 - 0.40, mcdSw + 0.18, 0.38, 0.46, [0.14, 0.20, 0.18]);
    at('box', cabU, 0.06, mcdCabBot, mcdSw + 0.14, mcdSh + 0.10, 0.46, [0.14, 0.20, 0.18]);
    if (BRAND_SIGNS.length < 24000) {
      const [bx, bz] = P(cabU, 0.52 + 0.018);
      BRAND_SIGNS.push([bx, mcdCabBot + (mcdSh + 0.10) * 0.5, bz, ang, mcdSw, mcdSh, brand.id]);
    }
    if (glassW > 6.5) {
      at('banner', glassMid - glassW * 0.34, 0.22, mh + 0.35, 1.45, Math.min(3.2, hSpan * 0.48), 1, [0.94, 0.66, 0.16]);
      at('banner', glassMid + glassW * 0.34, 0.22, mh + 0.35, 1.45, Math.min(3.2, hSpan * 0.48), 1, [0.58, 0.36, 0.20]);
    }
    // Corner L-wrap glass + yellow spandrel + grounded canopy & Golden Arches on secondary street face!
    if (frame?.isCorner && frame.sec && frame.sec.l >= 4.5 && bld) {
      const s = frame.sec, sMid = s.l * 0.5;
      const sEf = s.frame || fromParcelEdge({ a: s.a, b: s.b || s.P(s.l, 0), tx: s.t[0], tz: s.t[1], nx: s.n[0], nz: s.n[1], l: s.l }, mh);
      const sDepth = Math.min(1.65, Math.max(0.95, (s.clearM || 2.0) - 0.6));
      if (sink) {
        buildRecessedStorefrontBay(sink, sEf, {
          uCenter: sEf.uOf(sMid), width: s.l * 0.86, yBot: 0.14, height: Math.min(3.45, hSpan - 0.8),
          bayPitch: 1.65, pierDepth: 0.46, frameCol: [0.16, 0.18, 0.20], pierCol: [0.22, 0.23, 0.25], glassCol: [0.98, 0.84, 0.56], hasSlidingDoor: false,
        });
        buildAnchoredCanopy(sink, sEf, {
          uCenter: sEf.uOf(sMid), width: s.l * 0.92, ySoffit: Math.min(3.64, hSpan - 1.0),
          fasciaH: 0.42, depth: sDepth, support: 'tension_rods', fasciaCol: [0.16, 0.20, 0.18], stripeCol1: [0.98, 0.78, 0.10], soffitCol: TEAK,
        });
      }
      const [spX, spZ] = s.P(sMid, 0.12);
      bld.addPrim('box', spX, y1 - 1.35, spZ, s.ang, s.l + 0.18, 0.62, 0.42, [0.98, 0.78, 0.10]);
      bld.addPrim('box', spX, y1 - 0.38, spZ, s.ang, 2.05, 0.52, 0.60, [0.16, 0.20, 0.18]);
      const [smX, smZ] = s.P(sMid, 0.40);
      bld.addPrim('archM3d', smX, y1 + 0.10, smZ, s.ang, 1.90, 1.75, 1.15, [1, 1, 1]);
    }
    // Red overhead Drive-Thru clearance gantry + illuminated Drive-Thru menu board + outdoor patio cluster!
    if (rClrR > 2.2) {
      const dtU = l * 0.10, dtO = Math.min(2.2, rClrR - 0.9);
      if (reservePatio(dtU - 1.2, dtU + 1.4, dtO - 0.8, dtO + 0.8, 'drive_thru')) {
        const [gx, gz] = P(dtU, dtO);
        add('driveThru', gx, mh, gz, ang, 3.6, 3.6, 1, [0.86, 0.14, 0.14]);
      }
      if (rClrR > 3.6 && reservePatio(dtU - 1.1, dtU + 1.1, dtO + 1.1, dtO + 2.2, 'drive_thru_board')) {
        const [mx, mz] = P(dtU, Math.min(dtO + 1.55, rClrR - 0.85));
        add('driveThruBoard', mx, mh, mz, ang, 0.95, 0.95, 0.95, [0.98, 0.84, 0.24]);
      }
      if (reservePatio(glassMid - 1.1, glassMid + 1.1, 1.0, Math.min(2.8, rClrR - 0.6), 'qsr_umbrella')) {
        const [bx0, bz0] = P(glassMid, Math.min(1.85, rClrR - 0.95));
        add('cafePatioCluster', bx0, mh, bz0, ang, 0.96, 0.96, 0.96, [0.86, 0.14, 0.14]);
      }
    }
    return true;
  }

  if (brand.kit === 'starbucks') {
    /* STARBUCKS COFFEE — TWO DISTINCT TECTONIC MODES:
       (A) Heritage Adaptive-Reuse Villa (Menteng / Cikini): colonnaded veranda porch (`columns`) +
           stepped cornice + pitched terracotta gable + raised bistro patio!
       (B) Modern Espresso-Steel Reserve Pavilion (Senopati / SCBD / Arterials): deep `pilaster_return`
           charcoal-and-teak portal + vertical timber louvers + emerald crown + 3D Siren medallion! */
    const dist = p.district || '';
    const isHeritageSbx = dist === 'menteng_elite' || dist === 'cikini_sabang';
    const SBX_GRN = [0.00, 0.40, 0.26], SBX_DARK = [0.15, 0.17, 0.18];
    const canD = Math.min(2.35, Math.max(1.30, rClrR - 0.8));
    at('box', mid, 0.03, mh, l - 0.06, hSpan, 0.22, isHeritageSbx ? CREAM_H : SBX_DARK);
    const canY = Math.min(4.0, hSpan - 0.85);
    if (sink && ef) {
      buildPlinthAndCurbRamp(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.94, plinthDepth: Math.min(1.45, canD), plinthH: 0.20,
        tileCol: isHeritageSbx ? [0.86, 0.84, 0.78] : [0.28, 0.29, 0.31],
      });
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.86, yBot: 0.20, height: Math.min(3.7, hSpan - 1.0),
        bayPitch: 1.55, pierW: 0.36, pierDepth: 0.52,
        frameCol: isHeritageSbx ? SBX_GRN : SBX_DARK, pierCol: isHeritageSbx ? CREAM_H : SBX_DARK,
        glassCol: [1.0, 0.80, 0.50], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.96, ySoffit: canY, fasciaH: 0.88, depth: canD,
        support: isHeritageSbx ? 'columns' : 'pilaster_return',
        fasciaCol: isHeritageSbx ? SBX_GRN : SBX_DARK, stripeCol1: isHeritageSbx ? CREAM_H : SBX_GRN,
        soffitCol: TEAK, steelCol: isHeritageSbx ? WHITE : SBX_DARK, plinthCol: isHeritageSbx ? CREAM_H : ANDESITE,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 5.0, 0.76, brand.id, sink, ef, { frameCol: isHeritageSbx ? SBX_GRN : SBX_DARK, trimCol: isHeritageSbx ? CREAM_H : SBX_GRN });
    } else {
      at('winShop', mid, 0.24, mh + 0.14, l * 0.82, Math.min(4.2, hSpan - 0.9), 1, [1.0, 0.80, 0.50]);
      at('cantileverVisor', mid, 0.14, mh + canY, l + 0.12, 1.1, canD, isHeritageSbx ? SBX_GRN : SBX_DARK);
      putBrandAt(mid + l * 0.08, 0.44, Math.max(mh + canY + 0.42, y1 - 1.55), Math.min(5.2, l * 0.50), 1.24, isHeritageSbx ? SBX_GRN : SBX_DARK);
    }
    for (let ks = 0; ks < 5; ks++) {
      at('box', 0.45 + ks * 0.26, 0.24, mh + 0.20, 0.10, hSpan - 0.40, 0.20, isHeritageSbx ? SBX_GRN : TEAK);
      at('box', l - 0.45 - ks * 0.26, 0.24, mh + 0.20, 0.10, hSpan - 0.40, 0.20, isHeritageSbx ? SBX_GRN : TEAK);
    }
    if (isHeritageSbx) {
      at('corn', mid, 0.18, y1 - 0.14, l + 0.32, 0.9, 0.9, CREAM_H);
      at('gable', mid, 0.04, y1, Math.min(l * 0.68, 9.2), 2.15, 0.46, [0.74, 0.38, 0.24]);
    } else {
      at('box', mid, 0.14, y1 - 0.42, l + 0.24, 0.38, 0.38, SBX_GRN);
    }
    const [sdX, sdZ] = P(l * 0.18, 0.46);
    add('sirenDisc', sdX, Math.max(mh + canY + 0.35, y1 - 1.85), sdZ, ang, 1.55, 1.55, 1.4, [1, 1, 1]);
    if (frame?.isCorner && frame.sec && frame.sec.l >= 4.2 && bld) {
      const s = frame.sec, sMid = s.l * 0.5;
      const sEf = s.frame || fromParcelEdge({ a: s.a, b: s.b || s.P(s.l, 0), tx: s.t[0], tz: s.t[1], nx: s.n[0], nz: s.n[1], l: s.l }, mh);
      if (sink) {
        buildAnchoredCanopy(sink, sEf, {
          uCenter: sEf.uOf(sMid), width: s.l * 0.92, ySoffit: canY, fasciaH: 0.72,
          depth: Math.min(1.65, Math.max(0.95, (s.clearM || 2.0) - 0.6)),
          support: isHeritageSbx ? 'columns' : 'pilaster_return',
          fasciaCol: isHeritageSbx ? SBX_GRN : SBX_DARK, soffitCol: TEAK,
        });
      }
      const [swX, swZ] = s.P(sMid, 0.06);
      bld.addPrim('winShop', swX, mh + 0.14, swZ, s.ang, s.l * 0.78, Math.min(3.8, hSpan - 0.8), 1, [1.0, 0.80, 0.50]);
      const [smX, smZ] = s.P(sMid, 0.42);
      bld.addPrim('sirenDisc', smX, Math.max(mh + canY + 0.35, y1 - 1.75), smZ, s.ang, 1.35, 1.35, 1.3, [1, 1, 1]);
    }
    if (rClrR > 2.25 && reservePatio(mid - l * 0.40, mid + l * 0.40, 0.1, Math.min(2.35, rClrR - 0.75), 'cafe_patio')) {
      at('patioDeck', mid, 0.06, mh, Math.min(l * 0.84, 11.2), 1.0, Math.min(2.25, rClrR - 0.75), [0.96, 0.88, 0.66]);
      for (const sd of [-1, 1]) {
        const [ux, uz] = P(mid + sd * Math.min(2.8, l * 0.24), Math.min(1.65, rClrR - 0.95));
        add('umbrella', ux, mh + 0.18, uz, ang, 1.0, 1.0, 1.0, sd < 0 ? SBX_GRN : [0.22, 0.23, 0.25]);
      }
      const [px, pz] = P(l * 0.12, Math.min(1.35, rClrR - 0.75));
      add('palmPot', px, mh, pz, ang, 1.0, 1.15, 1.0, [1, 1, 1]);
    }
    return true;
  }

  if (brand.kit === 'kfc') {
    /* KFC STANDALONE DRIVE-THRU PAVILION:
       Asymmetric towering CRIMSON corner signage monolith (+2.2m above roof) + recessed main
       dining storefront + grounded COLONNADED entrance canopy (FIXED unsupported canopy!) +
       3 rooftop diagonal sail fins + 2F balcony + Drive-Thru order portal! */
    const towerW = Math.min(4.6, l * 0.32);
    at('box', l - towerW * 0.52, 0.04, mh, towerW, hSpan + 2.15, 0.65, [0.80, 0.08, 0.14]);
    at('winShop', l - towerW * 0.52, 0.68, mh + 0.20, towerW * 0.62, hSpan - 0.85, 1, [0.96, 0.86, 0.70]);
    putBrandAt(l - towerW * 0.52, 0.72, y1 + 0.32, Math.min(towerW * 0.88, 3.8), 1.28, [0.80, 0.08, 0.14]);
    const mainW = l - towerW - 0.2;
    const mainMid = mainW * 0.5;
    const canD = Math.min(1.98, Math.max(1.22, rClrR - 0.8));
    at('box', mainMid, 0.04, mh, mainW, hSpan, 0.28, [0.80, 0.81, 0.82]);
    at('box', mainMid, 0.32, y1 - 0.45, mainW + 0.2, 0.45, 0.28, [0.80, 0.08, 0.14]);
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mainMid), width: mainW * 0.90, yBot: 0.18, height: Math.min(3.32, hSpan - 0.9),
        bayPitch: 1.55, pierW: 0.32, pierDepth: 0.48,
        frameCol: [0.22, 0.23, 0.26], pierCol: [0.84, 0.85, 0.86], glassCol: [0.96, 0.84, 0.64], hasSlidingDoor: true,
      });
      // FIXED unsupported KFC canopy: grounded steel columns with concrete plinth boots + crimson-white fascia!
      buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mainMid), width: mainW * 0.90, ySoffit: Math.min(3.52, hSpan - 0.85),
        fasciaH: 0.42, depth: canD, support: 'columns',
        fasciaCol: [0.80, 0.08, 0.14], stripeCol1: WHITE, soffitCol: [0.90, 0.90, 0.88],
        steelCol: [0.34, 0.36, 0.40], plinthCol: [0.46, 0.47, 0.49],
      });
    } else {
      at('winShop', mainMid, 0.34, mh + 0.25, mainW * 0.74, Math.min(3.4, hSpan - 0.8), 1, [0.96, 0.84, 0.64]);
      at('cantileverVisor', mainMid, 0.30, mh + 3.52, mainW * 0.86, 1.05, canD, [0.46, 0.48, 0.52]);
    }
    if (hSpan >= 6.4) {
      at('balc', mainMid * 0.55, 0.34, mh + 3.92, Math.min(5.2, mainW * 0.52), 1.0, 1.35, [0.76, 0.78, 0.80]);
    }
    // 3 iconic diagonal rooftop sail fins seated directly on roof slab
    for (let fk = 0; fk < 3; fk++) {
      const [fx, fz] = P(mainMid * 0.4 + fk * Math.min(2.2, mainW * 0.24), -0.4);
      add('wedge', fx, y1 - 0.04, fz, ang + Math.PI * 0.5, 0.24, 2.35, 1.25, fk === 1 ? [0.80, 0.08, 0.14] : WHITE);
    }
    if (frame?.isCorner && frame.sec && frame.sec.l >= 4.2 && bld) {
      const s = frame.sec, sMid = s.l * 0.5;
      const [scX, scZ] = s.P(sMid, 0.14);
      bld.addPrim('box', scX, y1 - 0.48, scZ, s.ang, s.l + 0.16, 0.48, 0.28, [0.80, 0.08, 0.14]);
      const [swX, swZ] = s.P(sMid, 0.06);
      bld.addPrim('winShop', swX, mh + 0.25, swZ, s.ang, s.l * 0.72, Math.min(3.2, hSpan - 0.8), 1, [0.96, 0.84, 0.64]);
      const { sw: kfcSw, sh: kfcSh } = fitBrandSign(Math.min(s.l * 0.46, 3.6), 1.16, BRAND_ATLAS_ASPECT);
      const kfcCabBot = y1 - 1.15 - (kfcSh + 0.10) * 0.5;
      const [scbX, scbZ] = s.P(sMid, 0.04);
      bld.addPrim('box', scbX, kfcCabBot, scbZ, s.ang, kfcSw + 0.14, kfcSh + 0.10, 0.26, [0.80, 0.08, 0.14]);
      const [sbX, sbZ] = s.P(sMid, 0.30 + 0.018);
      bld.addBrandSign(sbX, y1 - 1.15, sbZ, s.ang, kfcSw, kfcSh, brand.id);
    }
    if (rClrR > 2.2) {
      if (rClrR >= 3.2 && l >= 10.5 && reservePatio(0.2, 2.8, 1.4, Math.min(3.0, rClrR - 0.7), 'drive_thru')) {
        const [gx, gz] = P(l * 0.08, Math.min(2.2, rClrR - 0.9));
        add('driveThru', gx, mh, gz, ang, 3.5, 3.5, 1, [0.80, 0.08, 0.14]);
      }
      if (reservePatio(mainMid - 2.2, mainMid + 2.2, 1.1, Math.min(2.3, rClrR - 0.6), 'qsr_patio')) {
        const [ux, uz] = P(mainMid - 1.2, Math.min(1.85, rClrR - 0.85));
        add('umbrella', ux, mh, uz, ang, 1.05, 1.05, 1.05, [0.84, 0.10, 0.14]);
        const [px, pz] = P(mainMid + 1.5, Math.min(1.65, rClrR - 0.80));
        add('palmPot', px, mh, pz, ang, 1.05, 1.25, 1.05, [1, 1, 1]);
      }
    }
    return true;
  }

  // Flagship standalone Kopi Nako Glasshouse Pavilion (Recessed mullioned glasshouse + tension-rod pergola + twin gables!)
  if (brand.kit === 'kopi_nako') {
    const canD = Math.min(2.3, Math.max(1.25, rClrR - 0.8));
    at('box', mid, 0.03, mh, l - 0.08, hSpan, 0.18, [0.92, 0.92, 0.90]);
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid - l * 0.10), width: l * 0.70, yBot: 0.14, height: Math.min(3.85, hSpan - 0.6),
        bayPitch: 1.25, pierW: 0.24, pierDepth: 0.48,
        frameCol: DARK, pierCol: [0.92, 0.92, 0.90], glassCol: [1.0, 0.86, 0.60], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.94, ySoffit: Math.min(3.92, hSpan - 0.72),
        fasciaH: 0.56, depth: canD, support: 'tension_rods',
        fasciaCol: DARK, stripeCol1: WHITE, soffitCol: TEAK, steelCol: DARK,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 4.6, 0.76, brand.id, sink, ef, { frameCol: DARK, trimCol: WHITE });
    } else {
      at('winShop', mid - l * 0.10, 0.20, mh + 0.16, l * 0.68, hSpan - 0.55, 1, [1.0, 0.86, 0.60]);
      at('cantileverVisor', mid, 0.18, mh + Math.min(3.9, hSpan - 0.7), l * 0.92, 1.1, canD, DARK);
      putBrandAt(mid, 0.40, y1 - 1.35, Math.min(4.8, l * 0.48), 1.18, DARK);
    }
    // Concrete breeze-block (`roster`) wing on right flank + exposed black steel portal frame + timber pergola!
    at('box', l * 0.84, 0.24, mh + 0.16, l * 0.24, hSpan - 0.45, 0.26, [0.88, 0.88, 0.86]);
    at('grille', l * 0.84, 0.52, mh + 0.18, l * 0.22, hSpan - 0.50, 1, DARK);
    for (const fu of [0.06, 0.38, 0.70, 0.94]) at('box', l * fu, 0.18, mh, 0.24, hSpan + 0.2, 0.34, DARK);
    at('trellis', mid, 0.12, mh + Math.min(3.86, hSpan - 0.78), l * 0.88, 0.16, Math.min(1.85, canD), TEAK);
    at('gable', l * 0.32, 0.05, y1, Math.min(l * 0.52, 7.2), 2.5, 0.42, DARK);
    if (l >= 11) at('gable', l * 0.74, 0.05, y1, Math.min(l * 0.42, 5.8), 2.1, 0.42, WHITE);
    if (rClrR > 2.25 && reservePatio(mid - l * 0.42, mid + l * 0.42, 0.1, Math.min(2.35, rClrR - 0.75), 'cafe_patio')) {
      at('patioDeck', mid, 0.06, mh, Math.min(l * 0.86, 11.8), 1.0, Math.min(2.30, rClrR - 0.75), [0.96, 0.88, 0.66]);
      for (const sd of [-1, 1]) {
        const [ux, uz] = P(mid + sd * Math.min(3.0, l * 0.24), Math.min(1.65, rClrR - 0.95));
        add('umbrella', ux, mh + 0.18, uz, ang, 0.96, 0.98, 0.96, [0.92, 0.90, 0.84]);
      }
      const [px, pz] = P(l * 0.12, Math.min(1.35, rClrR - 0.75));
      add('palmPot', px, mh, pz, ang, 1.0, 1.15, 1.0, [1, 1, 1]);
    }
    return true;
  }

  // Flagship Standalone HokBen (Japanese-Modernist pilaster-return orange portal + stepped hip crown + Drive-Thru!)
  if (brand.kit === 'hokben') {
    const canD = Math.min(2.25, Math.max(1.25, rClrR - 0.8));
    at('box', mid, 0.03, mh, l - 0.06, hSpan, 0.22, [0.94, 0.93, 0.90]);
    at('box', mid, 0.12, y1 - 1.25, l + 0.20, 1.25, 0.36, [0.16, 0.18, 0.20]);
    at('box', mid, 0.16, y1 - 0.04, l + 0.44, 0.24, 0.68, [0.16, 0.18, 0.20]); // Japanese overhanging roof eave crown!
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.82, yBot: 0.14, height: Math.min(3.75, hSpan - 1.3),
        bayPitch: 1.55, pierW: 0.40, pierDepth: 0.54,
        frameCol: [0.16, 0.18, 0.20], pierCol: brand.c1, glassCol: [1.0, 0.88, 0.64], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.88, ySoffit: Math.min(3.85, hSpan - 1.25),
        fasciaH: 1.04, depth: canD, support: 'pilaster_return',
        fasciaCol: brand.c1, stripeCol1: brand.c2, soffitCol: TEAK, plinthCol: brand.c1,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 5.2, 0.78, brand.id, sink, ef, { frameCol: brand.c1, trimCol: brand.c2 });
    } else {
      at('winShop', mid, 0.24, mh + 0.14, l * 0.78, Math.min(4.0, hSpan - 1.4), 1, [1.0, 0.88, 0.64]);
      for (const sd of [-1, 1]) at('box', mid + sd * (l * 0.42), 0.22, mh, 0.68, hSpan + 0.65, 0.56, brand.c1);
      at('cantileverVisor', mid, 0.22, mh + Math.min(3.85, hSpan - 1.3), l * 0.84, 1.05, canD, brand.c1);
      putBrandAt(mid, 0.48, y1 - 1.20, Math.min(5.2, l * 0.52), 1.24, brand.c1);
    }
    for (let ks = 0; ks < 4; ks++) at('box', l * 0.86 + ks * 0.24, 0.26, mh + 0.20, 0.09, hSpan - 1.6, 0.18, TEAK);
    if (rClrR > 2.8 && reservePatio(0.2, 3.0, 1.4, Math.min(3.0, rClrR - 0.7), 'drive_thru')) {
      const [gx, gz] = P(l * 0.08, Math.min(2.2, rClrR - 0.9));
      add('driveThru', gx, mh, gz, ang, 3.5, 3.5, 1, brand.c1);
    }
    return true;
  }

  // Flagship Standalone Burger King (Industrial 20/20 red-brick + charcoal tower + columned pavilion canopy + clerestory + Drive-Thru!)
  if (brand.kit === 'burger_king') {
    const canD = Math.min(2.35, Math.max(1.30, rClrR - 0.8));
    at('box', mid, 0.03, mh, l - 0.06, hSpan, 0.24, [0.54, 0.28, 0.20]); // warm brick shell
    at('box', l * 0.16, 0.16, mh, l * 0.26, hSpan + 1.25, 0.56, [0.18, 0.19, 0.22]); // charcoal corner signage tower
    at('box', mid, 0.20, y1 - 0.45, l + 0.24, 0.44, 0.40, brand.c1);
    at('wedge', l * 0.62, 0.06, y1, l * 0.66, 1.55, 1.15, [0.20, 0.21, 0.24]); // sloped industrial clerestory roof crown!
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(l * 0.62), width: l * 0.68, yBot: 0.14, height: Math.min(3.75, hSpan - 0.85),
        bayPitch: 1.65, pierW: 0.34, pierDepth: 0.50,
        frameCol: DARK, pierCol: [0.54, 0.28, 0.20], glassCol: [1.0, 0.82, 0.54], hasSlidingDoor: true,
      });
      buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(l * 0.62), width: l * 0.70, ySoffit: Math.min(3.85, hSpan - 0.85),
        fasciaH: 0.54, depth: canD, support: 'columns',
        fasciaCol: DARK, stripeCol1: brand.c2, soffitCol: TEAK, steelCol: DARK, plinthCol: [0.54, 0.28, 0.20],
      });
    } else {
      at('winShop', l * 0.62, 0.24, mh + 0.14, l * 0.68, Math.min(4.2, hSpan - 0.8), 1, [1.0, 0.82, 0.54]);
      at('cantileverVisor', l * 0.62, 0.22, mh + Math.min(3.85, hSpan - 0.8), l * 0.68, 1.05, canD, TEAK);
    }
    putBrandAt(l * 0.16, 0.68, y1 - 0.45, Math.min(3.8, l * 0.34), 1.45, brand.c1);
    if (rClrR > 2.4) {
      if (reservePatio(l - 3.0, l - 0.2, 1.4, Math.min(3.0, rClrR - 0.7), 'drive_thru')) {
        const [gx, gz] = P(l * 0.90, Math.min(2.2, rClrR - 0.9));
        add('driveThru', gx, mh, gz, ang, 3.5, 3.5, 1, brand.c1);
      }
      if (reservePatio(l * 0.28, l * 0.80, 0.1, Math.min(2.1, rClrR - 0.8), 'qsr_patio')) {
        at('patioDeck', l * 0.56, 0.06, mh, Math.min(l * 0.54, 8.0), 1.0, Math.min(2.1, rClrR - 0.8), brand.c2);
      }
    }
    return true;
  }

  // Flagship Standalone Mie Gacoan (High-capacity open-air columned steel pavilion + cyan/magenta LED crown + dense ojol scooter court!)
  if (brand.kit === 'mie_gacoan') {
    const canD = Math.min(2.75, Math.max(1.45, rClrR - 0.75));
    at('box', mid, 0.03, mh, l - 0.06, hSpan, 0.20, [0.20, 0.21, 0.24]);
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.90, yBot: 0.14, height: Math.min(3.80, hSpan - 0.7),
        bayPitch: 1.65, pierW: 0.30, pierDepth: 0.48,
        frameCol: DARK, pierCol: [0.22, 0.23, 0.26], glassCol: [0.92, 0.96, 1.0], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l + 0.10, ySoffit: Math.min(3.92, hSpan - 0.65),
        fasciaH: 1.08, depth: canD, support: 'columns',
        fasciaCol: brand.c1, stripeCol1: brand.c2, soffitCol: [0.22, 0.23, 0.26],
        steelCol: DARK, plinthCol: [0.36, 0.37, 0.40],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 5.6, 0.78, brand.id, sink, ef, { frameCol: brand.c1, trimCol: brand.c2 });
    } else {
      at('winShop', mid, 0.20, mh + 0.14, l * 0.88, Math.min(4.2, hSpan - 0.6), 1, [0.92, 0.96, 1.0]);
      at('spandekCanopy', mid, 0.16, mh + Math.min(3.9, hSpan - 0.6), l, 1.0, canD, DARK);
      for (let ci = 0; ci < 4; ci++) at('col', l * (0.08 + ci * 0.28), canD - 0.14, mh, 0.15, Math.min(3.85, hSpan - 0.6), 0.15, DARK);
      putBrandAt(mid, 0.44, y1 - 1.45, Math.min(5.6, l * 0.54), 1.28, brand.c1);
    }
    at('box', mid, 0.22, y1 - 0.36, l + 0.22, 0.34, 0.38, brand.c2);
    if (rClrR > 2.2) {
      if (reservePatio(0.4, l * 0.58, 0.1, Math.min(2.0, rClrR - 0.8), 'qsr_patio')) {
        at('patioDeck', mid - l * 0.18, 0.06, mh, Math.min(l * 0.50, 7.6), 1.0, Math.min(2.0, rClrR - 0.8), brand.c1);
      }
      for (const fu of [0.68, 0.86]) {
        const mu = l * fu, mo = Math.min(2.2, rClrR - 0.85);
        if (reservePatio(mu - 1.0, mu + 1.0, mo - 0.8, mo + 0.8, 'qsr_moto')) {
          const [mx, mz] = P(mu, mo);
          add('motoPark', mx, mh, mz, ang + 0.18, 1.04, 1.04, 1.04, [1, 1, 1]);
        }
      }
    }
    return true;
  }

  // Flagship Standalone RM Padang Sederhana / Pagi Sore (Colonnaded open-display veranda + stepped timber fascia + twin Minang Gonjong horns!)
  if (brand.kit === 'padang_gonjong') {
    const canD = Math.min(2.35, Math.max(1.30, rClrR - 0.8));
    at('box', mid, 0.03, mh, l - 0.06, hSpan, 0.22, [0.93, 0.91, 0.85]);
    if (sink && ef) {
      buildPlinthAndCurbRamp(sink, ef, {
        uCenter: ef.uOf(mid), width: l + 0.12, plinthDepth: Math.min(1.65, canD), plinthH: 0.26,
        rampU: ef.uOf(l * 0.82), rampW: 1.45, tileCol: [0.84, 0.82, 0.78],
      });
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.88, yBot: 0.26, height: Math.min(3.65, hSpan - 0.95),
        bayPitch: 1.65, pierW: 0.36, pierDepth: 0.52,
        frameCol: TEAK, pierCol: [0.93, 0.91, 0.85], glassCol: [1.0, 0.90, 0.62], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l + 0.18, ySoffit: Math.min(3.95, hSpan - 0.65),
        fasciaH: 1.08, depth: canD, support: 'columns',
        fasciaCol: brand.c1, stripeCol1: brand.c2, stripeCol2: TEAK,
        soffitCol: TEAK, steelCol: WHITE, plinthCol: [0.46, 0.34, 0.22],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 5.6, 0.78, brand.id, sink, ef, { frameCol: brand.c1, trimCol: brand.c2 });
    } else {
      at('box', mid, 0.04, mh, l + 0.18, 0.28, 0.85, [0.82, 0.80, 0.76]);
      at('winShop', mid, 0.24, mh + 0.28, l * 0.84, Math.min(3.8, hSpan - 0.9), 1, [1.0, 0.90, 0.62]);
      at('box', mid, 0.18, mh + Math.min(4.0, hSpan - 0.6), l + 0.16, 0.24, canD, brand.c1);
      for (let ci = 0; ci < 4; ci++) at('col', l * (0.10 + ci * 0.266), canD - 0.16, mh + 0.26, 0.18, Math.min(3.75, hSpan - 0.85), 0.18, WHITE);
      putBrandAt(mid, 0.42, mh + Math.min(4.24, hSpan - 0.36), Math.min(5.6, l * 0.56), 1.24, brand.c1);
    }
    // Iconic twin Minangkabau curved Gonjong roof horn crowns!
    at('gonjongCap', mid, 0.08, y1, Math.min(l * 0.62, 8.4), Math.min(3.2, l * 0.28), 1.8, [0.68, 0.16, 0.14]);
    if (l >= 14) {
      for (const sd of [-1, 1]) at('gonjongCap', mid + sd * (l * 0.34), 0.08, y1, Math.min(l * 0.28, 4.2), 2.1, 1.2, [0.06, 0.44, 0.22]);
    }
    return true;
  }

  /* ==========================================================================
     UN-COLLAPSED STANDALONE SPECIALTY CAFES & DINING PAVILIONS (9 DISTINCT KITS!)
     ========================================================================== */

  // 1/9: FORE COFFEE GLASSHOUSE PAVILION (Full-height white mullion glass + tension-rod teak canopy + skylight clerestory + pergola!)
  if (brand.kit === 'fore_coffee') {
    const canD = Math.min(2.05, Math.max(1.20, rClrR - 0.75));
    at('box', mid, 0.03, mh, l - 0.08, hSpan, 0.18, [0.95, 0.95, 0.92]);
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.90, yBot: 0.12, height: Math.min(4.0, hSpan - 0.75),
        bayPitch: 1.25, pierW: 0.24, pierDepth: 0.48,
        frameCol: WHITE, pierCol: [0.95, 0.95, 0.92], glassCol: [1.0, 0.84, 0.58], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.96, ySoffit: Math.min(4.1, hSpan - 0.72),
        fasciaH: 0.68, depth: canD, support: 'tension_rods',
        fasciaCol: [0.95, 0.95, 0.92], stripeCol1: brand.c2, soffitCol: TEAK, steelCol: WHITE,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 4.6, 0.76, brand.id, sink, ef, { frameCol: [0.95, 0.95, 0.92], trimCol: brand.c2 });
    } else {
      at('winShop', mid, 0.20, mh + 0.14, l * 0.86, Math.min(4.2, hSpan - 0.8), 1, [1.0, 0.84, 0.58]);
      at('cantileverVisor', mid, 0.16, mh + Math.min(4.1, hSpan - 0.7), l * 0.94, 1.05, canD, WHITE);
      putBrandAt(mid, 0.40, y1 - 1.25, Math.min(4.6, l * 0.46), 1.12, WHITE);
    }
    // Stepped glasshouse skylight clerestory + timber pergola slats
    at('box', mid, 0.08, y1, l * 0.64, 0.95, 1.85, WHITE);
    at('trellis', mid, 0.12, mh + Math.min(4.04, hSpan - 0.78), l * 0.88, 0.16, Math.min(1.65, canD), TEAK);
    if (rClrR > 2.2 && reservePatio(mid - l * 0.38, mid + l * 0.38, 0.1, Math.min(2.15, rClrR - 0.75), 'cafe_patio')) {
      at('patioDeck', mid, 0.06, mh, Math.min(l * 0.80, 10.2), 1.0, Math.min(2.10, rClrR - 0.75), [0.92, 0.90, 0.84]);
      for (const sd of [-1, 1]) {
        const [px, pz] = P(mid + sd * Math.min(2.8, l * 0.24), Math.min(1.45, rClrR - 0.85));
        add(sd < 0 ? 'palmPot' : 'bistro', px, mh + 0.18, pz, ang, 0.95, 0.98, 0.95, [0.84, 0.76, 0.64]);
      }
    }
    return true;
  }

  // 2/9: KOPI KENANGAN FLAGSHIP (Terracotta-chocolate pilaster-return portico on split-face andesite plinths + corner red heart + 24-jam lollipop!)
  if (brand.kit === 'kopi_kenangan') {
    const CHOC = [0.43, 0.30, 0.25];
    const canD = Math.min(2.15, Math.max(1.25, rClrR - 0.75));
    at('box', mid, 0.03, mh, l - 0.08, hSpan, 0.22, CHOC);
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.82, yBot: 0.14, height: Math.min(3.85, hSpan - 1.15),
        bayPitch: 1.55, pierW: 0.42, pierDepth: 0.56,
        frameCol: ANDESITE, pierCol: ANDESITE, glassCol: [1.0, 0.80, 0.52], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.96, ySoffit: Math.min(3.98, hSpan - 1.12),
        fasciaH: 1.28, depth: canD, support: 'pilaster_return',
        fasciaCol: CHOC, stripeCol1: CREAM_H, soffitCol: CREAM_H, plinthCol: ANDESITE,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 5.0, 0.74, brand.id, sink, ef, { frameCol: CHOC, trimCol: CREAM_H });
    } else {
      at('winShop', mid, 0.22, mh + 0.14, l * 0.78, Math.min(3.9, hSpan - 1.1), 1, [1.0, 0.80, 0.52]);
      at('cantileverVisor', mid, 0.18, mh + Math.min(4.0, hSpan - 1.0), l * 0.94, 1.1, canD, CHOC);
      putBrandAt(mid, 0.44, y1 - 1.35, Math.min(5.0, l * 0.48), 1.18, CHOC);
    }
    // Signature protruding red heart emblem on corner fascia + freestanding 24-JAM lollipop sign!
    at('box', l - 0.35, canD + 0.04, mh + Math.min(4.6, hSpan - 0.5), 0.58, 0.72, 0.18, [0.86, 0.18, 0.20]);
    if (rClrR > 2.0) {
      const [lx, lz] = P(l * 0.86, Math.min(1.65, rClrR - 0.75));
      add('lollipop', lx, mh, lz, ang, 1.05, 1.05, 1.05, [0.84, 0.16, 0.18]);
      if (rClrR > 2.35 && reservePatio(mid - l * 0.34, mid + l * 0.26, 0.1, Math.min(2.05, rClrR - 0.75), 'cafe_patio')) {
        at('patioDeck', mid - l * 0.06, 0.06, mh, Math.min(l * 0.62, 8.2), 1.0, Math.min(2.0, rClrR - 0.75), CREAM_H);
        const [ux, uz] = P(mid - l * 0.06, Math.min(1.45, rClrR - 0.95));
        add('umbrella', ux, mh + 0.18, uz, ang, 0.94, 0.96, 0.94, CHOC);
      }
    }
    return true;
  }

  // 3/9: ANOMALI COFFEE ROASTERY (Warm Menteng masonry + walnut timber brise-soleil + corner-bracket visor + sawtooth roastery skylight!)
  if (brand.kit === 'anomali_coffee') {
    const canD = Math.min(1.95, Math.max(1.15, rClrR - 0.75));
    at('box', mid, 0.03, mh, l - 0.08, hSpan, 0.22, [0.86, 0.81, 0.72]);
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.82, yBot: 0.16, height: Math.min(3.8, hSpan - 0.85),
        bayPitch: 1.5, pierW: 0.34, pierDepth: 0.50,
        frameCol: [0.22, 0.17, 0.14], pierCol: [0.86, 0.81, 0.72], glassCol: [1.0, 0.82, 0.54], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.92, ySoffit: Math.min(3.96, hSpan - 0.75),
        fasciaH: 0.82, depth: canD, support: 'corner_brackets',
        fasciaCol: [0.22, 0.17, 0.14], stripeCol1: brand.c3, soffitCol: TEAK, steelCol: [0.22, 0.17, 0.14],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 4.8, 0.78, brand.id, sink, ef, { frameCol: [0.22, 0.17, 0.14], trimCol: brand.c3 });
    } else {
      at('winShop', mid, 0.24, mh + 0.14, l * 0.80, Math.min(4.0, hSpan - 0.9), 1, [1.0, 0.82, 0.54]);
      at('cantileverVisor', mid, 0.20, mh + Math.min(4.0, hSpan - 0.7), l * 0.90, 1.05, canD, TEAK);
      putBrandAt(mid, 0.44, y1 - 1.30, Math.min(4.8, l * 0.46), 1.14, brand.c1);
    }
    // Signature vertical walnut timber brise-soleil screens + twin sawtooth roastery roof skylights!
    for (const side of [0, 1]) {
      for (let ks = 0; ks < 4; ks++) {
        const lu = side === 0 ? 0.36 + ks * 0.22 : l - 0.36 - ks * 0.22;
        at('box', lu, 0.24, mh + 0.18, 0.08, hSpan - 0.42, 0.18, TEAK);
      }
    }
    for (const frac of [0.30, 0.70]) at('wedge', l * frac, 0.08, y1, l * 0.34, 1.45, 1.10, [0.24, 0.20, 0.17]);
    if (rClrR > 2.2 && reservePatio(mid - l * 0.38, mid + l * 0.38, 0.1, Math.min(2.1, rClrR - 0.75), 'cafe_patio')) {
      at('patioDeck', mid, 0.06, mh, Math.min(l * 0.82, 10.0), 1.0, Math.min(2.05, rClrR - 0.75), TEAK);
      for (const sd of [-1, 1]) {
        const [bx0, bz0] = P(mid + sd * Math.min(2.4, l * 0.22), Math.min(1.45, rClrR - 0.90));
        add('bistro', bx0, mh + 0.18, bz0, ang, 0.95, 0.95, 0.95, [0.22, 0.17, 0.14]);
      }
    }
    return true;
  }

  // 4/9: TANAMERA COFFEE ROASTERY (Moody charcoal industrial shell + tall asymmetric CRIMSON blade tower + tension-rod steel canopy!)
  if (brand.kit === 'tanamera_coffee') {
    const canD = Math.min(2.1, Math.max(1.20, rClrR - 0.75));
    at('box', mid, 0.03, mh, l - 0.08, hSpan, 0.20, [0.14, 0.15, 0.17]);
    // Towering asymmetric crimson vertical fin rising +1.65 m above roof
    at('box', l * 0.12, 0.18, mh, Math.min(2.2, l * 0.18), hSpan + 1.65, 0.56, brand.c2);
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(l * 0.58), width: l * 0.74, yBot: 0.14, height: Math.min(3.9, hSpan - 0.8),
        bayPitch: 1.55, pierW: 0.28, pierDepth: 0.50,
        frameCol: [0.12, 0.13, 0.15], pierCol: [0.18, 0.19, 0.21], glassCol: [1.0, 0.82, 0.56], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(l * 0.58), width: l * 0.78, ySoffit: Math.min(4.0, hSpan - 0.75),
        fasciaH: 0.86, depth: canD, support: 'tension_rods',
        fasciaCol: [0.14, 0.15, 0.17], stripeCol1: brand.c2, soffitCol: TEAK, steelCol: [0.20, 0.21, 0.24],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 4.6, 0.78, brand.id, sink, ef, { frameCol: [0.14, 0.15, 0.17], trimCol: brand.c2 });
    } else {
      at('winShop', l * 0.58, 0.24, mh + 0.14, l * 0.72, Math.min(4.0, hSpan - 0.9), 1, [1.0, 0.82, 0.56]);
      at('cantileverVisor', l * 0.58, 0.20, mh + Math.min(4.0, hSpan - 0.7), l * 0.76, 1.05, canD, DARK);
      putBrandAt(l * 0.58, 0.44, y1 - 1.35, Math.min(4.8, l * 0.46), 1.18, DARK);
    }
    if (rClrR > 2.2 && reservePatio(l * 0.22, l * 0.92, 0.1, Math.min(2.1, rClrR - 0.75), 'cafe_patio')) {
      at('patioDeck', l * 0.58, 0.06, mh, Math.min(l * 0.70, 9.2), 1.0, Math.min(2.05, rClrR - 0.75), [0.22, 0.23, 0.25]);
      const [ux, uz] = P(l * 0.58, Math.min(1.50, rClrR - 0.90));
      add('umbrella', ux, mh + 0.18, uz, ang, 0.96, 0.98, 0.96, brand.c2);
    }
    return true;
  }

  // 5/9: HERITAGE CAFE / BAKOEL KOFFIE (Colonial Indies colonnaded veranda porch + stepped cornice + steep terracotta gable!)
  if (brand.kit === 'heritage_cafe') {
    const canD = Math.min(2.25, Math.max(1.30, rClrR - 0.75));
    at('box', mid, 0.03, mh, l - 0.08, hSpan, 0.22, CREAM_H);
    if (sink && ef) {
      buildPlinthAndCurbRamp(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.94, plinthDepth: Math.min(1.75, canD), plinthH: 0.24,
        tileCol: [0.86, 0.84, 0.78],
      });
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.84, yBot: 0.24, height: Math.min(3.7, hSpan - 0.95),
        bayPitch: 1.5, pierW: 0.36, pierDepth: 0.50,
        frameCol: brand.c1, pierCol: WHITE, glassCol: [1.0, 0.84, 0.56], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.96, ySoffit: Math.min(3.98, hSpan - 0.70),
        fasciaH: 0.86, depth: canD, support: 'columns',
        fasciaCol: brand.c1, stripeCol1: CREAM_H, soffitCol: TEAK, steelCol: WHITE, plinthCol: WHITE,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 4.8, 0.78, brand.id, sink, ef, { frameCol: brand.c1, trimCol: CREAM_H });
    } else {
      at('winShop', mid, 0.24, mh + 0.22, l * 0.80, Math.min(3.8, hSpan - 0.9), 1, [1.0, 0.84, 0.56]);
      at('awn', mid, 0.22, mh + Math.min(4.0, hSpan - 0.6), l * 0.90, 1.0, canD, brand.c1);
      putBrandAt(mid, 0.44, y1 - 1.35, Math.min(4.8, l * 0.46), 1.14, brand.c1);
    }
    at('corn', mid, 0.16, y1 - 0.14, l + 0.30, 0.92, 0.92, WHITE);
    at('gable', mid, 0.04, y1, Math.min(l * 0.68, 8.8), 2.35, 0.48, [0.72, 0.36, 0.22]);
    if (rClrR > 2.2 && reservePatio(mid - l * 0.36, mid + l * 0.36, 0.1, Math.min(2.15, rClrR - 0.75), 'cafe_patio')) {
      for (const sd of [-1, 1]) {
        const [bx0, bz0] = P(mid + sd * Math.min(2.4, l * 0.22), Math.min(1.65, rClrR - 0.85));
        add('bistro', bx0, mh, bz0, ang, 0.95, 0.95, 0.95, brand.c1);
      }
      const [px, pz] = P(l * 0.14, Math.min(1.45, rClrR - 0.75));
      add('palmPot', px, mh, pz, ang, 0.95, 1.10, 0.95, [1, 1, 1]);
    }
    return true;
  }

  // 6/9: ARTISAN BAKERY / MONSIEUR SPOON (Parisian-Jakarta pilaster-return stone veranda + navy-brass cornice + pitched mansard crown!)
  if (brand.kit === 'artisan_bakery') {
    const canD = Math.min(2.05, Math.max(1.20, rClrR - 0.75));
    at('box', mid, 0.03, mh, l - 0.08, hSpan, 0.22, [0.94, 0.91, 0.85]);
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.84, yBot: 0.16, height: Math.min(3.8, hSpan - 0.9),
        bayPitch: 1.4, pierW: 0.40, pierDepth: 0.54,
        frameCol: brand.c1, pierCol: [0.94, 0.91, 0.85], glassCol: [1.0, 0.86, 0.58], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.94, ySoffit: Math.min(3.96, hSpan - 0.75),
        fasciaH: 0.92, depth: canD, support: 'pilaster_return',
        fasciaCol: brand.c1, stripeCol1: brand.c3, soffitCol: [0.94, 0.91, 0.85], plinthCol: [0.90, 0.86, 0.78],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 4.8, 0.76, brand.id, sink, ef, { frameCol: brand.c1, trimCol: brand.c3 });
    } else {
      at('winShop', mid, 0.24, mh + 0.14, l * 0.80, Math.min(4.0, hSpan - 0.9), 1, [1.0, 0.86, 0.58]);
      at('awn', mid, 0.22, mh + Math.min(4.0, hSpan - 0.6), l * 0.90, 1.0, canD, brand.c1);
      putBrandAt(mid, 0.44, y1 - 1.30, Math.min(4.8, l * 0.46), 1.14, brand.c1);
    }
    // Molded Parisian cornice + dark slate pitched mansard crown
    at('corn', mid, 0.16, y1 - 0.16, l + 0.30, 0.92, 0.92, brand.c3);
    at('box', mid, 0.08, y1, l * 0.92, 1.15, 0.68, [0.16, 0.20, 0.28]);
    if (rClrR > 2.2 && reservePatio(mid - l * 0.38, mid + l * 0.38, 0.1, Math.min(2.1, rClrR - 0.75), 'cafe_patio')) {
      for (const sd of [-1, 1]) {
        const [ux, uz] = P(mid + sd * Math.min(2.6, l * 0.22), Math.min(1.55, rClrR - 0.95));
        add('umbrella', ux, mh, uz, ang, 0.92, 0.95, 0.92, brand.c1);
      }
    }
    return true;
  }

  // 7/9: BAKMI GM FAMILY PAVILION (Deep emerald-and-white colonnaded veranda + raised ceramic plinth + triangular entrance pediment!)
  if (brand.kit === 'bakmi_gm') {
    const canD = Math.min(2.20, Math.max(1.30, rClrR - 0.75));
    at('box', mid, 0.03, mh, l - 0.08, hSpan, 0.20, [0.95, 0.95, 0.93]);
    if (sink && ef) {
      buildPlinthAndCurbRamp(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.96, plinthDepth: Math.min(1.60, canD), plinthH: 0.22,
        rampU: ef.uOf(l * 0.78), rampW: 1.45, tileCol: [0.86, 0.86, 0.84],
      });
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.88, yBot: 0.22, height: Math.min(3.7, hSpan - 0.95),
        bayPitch: 1.6, pierW: 0.34, pierDepth: 0.50,
        frameCol: brand.c1, pierCol: WHITE, glassCol: [1.0, 0.86, 0.58], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l + 0.12, ySoffit: Math.min(3.96, hSpan - 0.72),
        fasciaH: 1.04, depth: canD, support: 'columns',
        fasciaCol: brand.c1, stripeCol1: brand.c3, soffitCol: WHITE, steelCol: WHITE, plinthCol: [0.44, 0.46, 0.44],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 5.2, 0.78, brand.id, sink, ef, { frameCol: brand.c1, trimCol: brand.c3 });
    } else {
      at('winShop', mid, 0.24, mh + 0.18, l * 0.84, Math.min(3.9, hSpan - 0.9), 1, [1.0, 0.86, 0.58]);
      at('cantileverVisor', mid, 0.20, mh + Math.min(4.0, hSpan - 0.7), l * 0.94, 1.05, canD, brand.c1);
      putBrandAt(mid, 0.44, y1 - 1.30, Math.min(5.0, l * 0.48), 1.18, brand.c1);
    }
    at('gable', mid, 0.06, y1, Math.min(l * 0.58, 7.6), 1.85, 0.42, brand.c1);
    return true;
  }

  // 8/9: SOLARIA DINING CONSERVATORY (Double-height pilaster-return cream-stone cheeks + horizontal bronze-purple sunshade louvers!)
  if (brand.kit === 'solaria_cafe') {
    const canD = Math.min(2.05, Math.max(1.20, rClrR - 0.75));
    at('box', mid, 0.03, mh, l - 0.08, hSpan, 0.22, [0.94, 0.91, 0.86]);
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.84, yBot: 0.16, height: Math.min(4.1, hSpan - 0.85),
        bayPitch: 1.55, pierW: 0.44, pierDepth: 0.56,
        frameCol: brand.c3, pierCol: [0.90, 0.86, 0.78], glassCol: [1.0, 0.84, 0.58], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: l * 0.94, ySoffit: Math.min(4.15, hSpan - 0.72),
        fasciaH: 0.98, depth: canD, support: 'pilaster_return',
        fasciaCol: brand.c1, stripeCol1: brand.c3, soffitCol: [0.94, 0.91, 0.86], plinthCol: [0.86, 0.82, 0.74],
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 5.0, 0.78, brand.id, sink, ef, { frameCol: brand.c1, trimCol: brand.c3 });
    } else {
      at('winShop', mid, 0.24, mh + 0.14, l * 0.80, Math.min(4.2, hSpan - 0.9), 1, [1.0, 0.84, 0.58]);
      at('cantileverVisor', mid, 0.20, mh + Math.min(4.1, hSpan - 0.7), l * 0.92, 1.05, canD, brand.c1);
      putBrandAt(mid, 0.44, y1 - 1.35, Math.min(5.0, l * 0.48), 1.18, brand.c1);
    }
    at('corn', mid, 0.16, y1 - 0.12, l + 0.26, 0.85, 0.85, brand.c3);
    if (rClrR > 2.2 && reservePatio(mid - l * 0.36, mid + l * 0.36, 0.1, Math.min(2.0, rClrR - 0.75), 'cafe_patio')) {
      for (const sd of [-1, 1]) {
        const [px, pz] = P(mid + sd * Math.min(2.8, l * 0.24), Math.min(1.35, rClrR - 0.80));
        add('palmPot', px, mh, pz, ang, 0.92, 1.05, 0.92, [1, 1, 1]);
      }
    }
    return true;
  }

  // 9/9: RICHEESE FACTORY DRIVE-THRU QSR (Asymmetric crimson corner tower + tension-rod wide drive-thru canopy + sawtooth crown + Drive-Thru!)
  if (brand.kit === 'richeese') {
    const canD = Math.min(2.25, Math.max(1.25, rClrR - 0.75));
    at('box', mid, 0.03, mh, l - 0.08, hSpan, 0.22, [0.15, 0.16, 0.18]);
    // Asymmetric crimson-orange corner signage tower on left
    at('box', l * 0.14, 0.16, mh, Math.min(3.4, l * 0.24), hSpan + 1.45, 0.56, brand.c1);
    at('box', l * 0.14, 0.22, y1 + 0.15, Math.min(3.5, l * 0.25), 0.28, 0.62, brand.c2);
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(l * 0.60), width: l * 0.72, yBot: 0.14, height: Math.min(3.8, hSpan - 0.85),
        bayPitch: 1.55, pierW: 0.30, pierDepth: 0.48,
        frameCol: [0.14, 0.15, 0.17], pierCol: [0.20, 0.21, 0.24], glassCol: [1.0, 0.82, 0.54], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(l * 0.60), width: l * 0.76, ySoffit: Math.min(3.92, hSpan - 0.75),
        fasciaH: 0.96, depth: canD, support: 'tension_rods',
        fasciaCol: brand.c1, stripeCol1: brand.c2, soffitCol: [0.16, 0.17, 0.19], steelCol: brand.c2,
      });
      pushFlushCanopySign(BRAND_SIGNS, canAnchor, 4.8, 0.78, brand.id, sink, ef, { frameCol: [0.16, 0.17, 0.19], trimCol: brand.c2 });
    } else {
      at('winShop', l * 0.60, 0.24, mh + 0.14, l * 0.70, Math.min(4.0, hSpan - 0.9), 1, [1.0, 0.82, 0.54]);
      at('cantileverVisor', l * 0.60, 0.20, mh + Math.min(3.95, hSpan - 0.7), l * 0.74, 1.05, canD, brand.c1);
      putBrandAt(l * 0.60, 0.44, y1 - 1.30, Math.min(4.8, l * 0.46), 1.18, brand.c1);
    }
    at('wedge', l * 0.62, 0.08, y1, l * 0.54, 1.55, 1.05, brand.c1);
    if (rClrR > 2.4) {
      if (reservePatio(l - 3.0, l - 0.2, 1.4, Math.min(3.0, rClrR - 0.7), 'drive_thru')) {
        const [gx, gz] = P(l * 0.90, Math.min(2.2, rClrR - 0.9));
        add('driveThru', gx, mh, gz, ang, 3.5, 3.5, 1, brand.c1);
      }
      if (reservePatio(l * 0.40, l * 0.76, 1.2, Math.min(2.4, rClrR - 0.6), 'qsr_moto')) {
        const [mx, mz] = P(l * 0.58, Math.min(1.90, rClrR - 0.80));
        add('motoPark', mx, mh, mz, ang + 0.20, 1.0, 1.0, 1.0, [1, 1, 1]);
      }
    }
    return true;
  }

  /* Chain outlets without a bespoke kit (Pizza Hut, Subway, J.CO, Marugame, Wingstop, A&W, Texas Chicken, CFC, Yoshinoya, Dunkin'):
     glazed shopfront under a brand-coloured canopy, 3D channel letters set into the canopy fascia, brand band on the parapet.
     The layout is INFERRED (the common Jakarta street-outlet pattern); the brand and the building are from the map. */
  if (brand.kit === 'mall_fnb' || brand.kit === 'qsr_chain') {
    const spec = BRAND_ATLAS_LOGO_MAP[brand.id] || null;
    const lightFascia = (brand.c1[0] + brand.c1[1] + brand.c1[2]) > 2.4;
    const fasciaCol = brand.c1, trimCol = brand.c2;
    const canD = Math.min(2.1, Math.max(1.15, rClrR - 0.75));
    const bayW = Math.min(l - 0.6, Math.max(3.2, l * 0.82));
    const soffit = Math.min(3.7, hSpan - 0.8);
    at('box', mid, 0.03, y1 - 0.9, l - 0.06, 0.9, 0.24, fasciaCol);
    at('box', mid, 0.05, y1 - 0.98, l - 0.02, 0.08, 0.28, trimCol);
    if (sink && ef) {
      buildRecessedStorefrontBay(sink, ef, {
        uCenter: ef.uOf(mid), width: bayW, yBot: 0.14, height: soffit - 0.12,
        bayPitch: 1.5, pierW: 0.26, pierDepth: 0.46,
        frameCol: [0.16, 0.17, 0.19], pierCol: lightFascia ? [0.86, 0.86, 0.84] : [0.20, 0.21, 0.24], glassCol: [1.0, 0.86, 0.62], hasSlidingDoor: true,
      });
      const canAnchor = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(mid), width: bayW + 0.3, ySoffit: soffit, fasciaH: 0.9, depth: canD, support: l > 9 ? 'columns' : 'tension_rods',
        fasciaCol, stripeCol1: trimCol, soffitCol: [0.20, 0.21, 0.23], steelCol: [0.18, 0.19, 0.21],
      });
      const yMid = soffit + 0.45;
      const [tx, tz] = ef.P(ef.uOf(mid), canD);
      const chRes = spec?.text3D ? build3DChannelTextGeo(spec.text3D, tx, mh + yMid - 0.17, tz, ef.n[0], ef.n[1], {
        maxWidth: Math.min(bayW * 0.8, 4.2), charH: 0.36, depth: 0.10, embed: 0.05, track: 0.12,
      }) : null;
      if (chRes?.geo) sink.emit('metal', chRes.geo, [tx, mh + yMid, tz], { rgb: spec.letterCol || WHITE, matRole: MAT_ROLE.PAINTED_STEEL, minZ: 0.44 });
      else pushFlushCanopySign(BRAND_SIGNS, canAnchor, Math.min(bayW * 0.7, 3.6), 0.78, brand.id, sink, ef, { frameCol: [0.16, 0.17, 0.19], trimCol });
    } else {
      at('winShop', mid, 0.24, mh + 0.14, bayW, soffit - 0.12, 1, [1.0, 0.86, 0.62]);
      at('cantileverVisor', mid, 0.20, mh + soffit, bayW + 0.3, 0.9, canD, fasciaCol);
      putBrandAt(mid, 0.44, mh + soffit + 0.06, Math.min(3.6, bayW * 0.6), 0.78, fasciaCol);
    }
    if (rClrR > 2.6 && reservePatio(l * 0.70, l - 0.3, 1.2, Math.min(2.4, rClrR - 0.6), 'qsr_moto')) {
      const [mx, mz] = P(l * 0.84, Math.min(1.9, rClrR - 0.8));
      add('motoPark', mx, mh, mz, ang + 0.2, 1.0, 1.0, 1.0, [1, 1, 1]);
    }
    return true;
  }

  return false;
}

/**
 * Emit a real-world Multi-Tenant Mall / Plaza Podium Storefront Strip + Upper Cinema XXI / CGV / Cinepolis Marquee!
 * Splits wide commercial frontages (`l >= 16 m`) into tectonic recessed retail/F&B tenant bays with
 * anchored canopies, official brand fascia lightboxes, outdoor cafe patio clusters, and flowering planters,
 * PLUS a crown cinema marquee box when the hub hosts a real multiplex. Zero new draw calls!
 */
export function emitMallMultiTenantStrip({
  hub, at, add, P, ang, l, mh, y0, y1, H, rClrR, DARK, WHITE, BRAND_SIGNS, frame, bld, hs,
}) {
  if (!hub || !Array.isArray(hub.tenants) || !hub.tenants.length || l < 14 || H < 6.5) return false;
  const sink = bld ? makeProceduralSink(bld) : null;
  const ef = frame?.frame || (frame ? fromParcelEdge({
    a: frame.a, b: frame.b || frame.P(l, 0), tx: frame.t[0], tz: frame.t[1], nx: frame.n[0], nz: frame.n[1], l,
  }, mh) : null);
  if (!sink || !ef) return false;

  const ledger = frame?.ledger || null;
  const tenants = hub.tenants;
  const nBays = Math.min(tenants.length, Math.max(2, Math.min(6, Math.floor((l - 2.4) / 6.2))));
  const usableW = Math.min(l - 1.6, nBays * 7.8);
  const startU = (l - usableW) * 0.5;
  const bayW = usableW / nBays;
  const gfH = Math.min(4.45, Math.max(3.45, H * 0.34));
  const canD = Math.min(2.45, Math.max(1.10, rClrR - 0.75));
  const midU = l * 0.5;

  // Ground-floor tenant bay arcade: recessed shop glazing + individual brand canopy + official logo fascia
  for (let i = 0; i < nBays; i++) {
    const bSlot = tenants[i % tenants.length];
    const br = JKT_BRANDS[bSlot] || JKT_BRANDS[59];
    const uC = startU + (i + 0.5) * bayW;
    const isCafe = br.kit === 'starbucks' || br.kit === 'kopi_kenangan' || br.kit === 'mall_fnb' || br.kit === 'boba_shop' || br.kit === 'solaria_cafe';
    const isCenterEntry = Math.abs(uC - midU) < bayW * 0.55;
    const wBay = Math.max(3.6, bayW - 0.55);

    buildRecessedStorefrontBay(sink, ef, {
      uCenter: ef.uOf(uC),
      width: wBay,
      yBot: 0.12,
      height: Math.min(3.55, gfH - 0.32),
      bayPitch: 1.55,
      pierW: 0.36,
      pierDepth: 0.52,
      frameCol: DARK,
      pierCol: [0.84, 0.82, 0.78],
      glassCol: isCafe ? [0.98, 0.86, 0.62] : [0.86, 0.92, 0.98],
      hasSlidingDoor: isCenterEntry || i === 0,
      minZ: 0.52,
    });

    if (canD >= 1.05 && (!ledger || ledger.tryReserve(uC - wBay * 0.48, uC + wBay * 0.48, 0.0, canD + 0.25, 'mall_canopy', 0.06))) {
      const host = buildAnchoredCanopy(sink, ef, {
        uCenter: ef.uOf(uC),
        width: wBay + 0.16,
        ySoffit: gfH - 0.18,
        fasciaH: 0.98,
        depth: isCenterEntry ? Math.min(3.4, canD + 0.55) : canD,
        support: isCenterEntry ? 'columns' : 'tension_rods',
        fasciaCol: br.c1,
        soffitCol: isCafe ? [0.46, 0.32, 0.20] : [0.22, 0.24, 0.28],
        steelCol: DARK,
        plinthCol: [0.34, 0.35, 0.38],
        minZ: 0.46,
      });
      // Context-dependent 3D brand signage: true 3D sculpted emblem (`archM3d` / `sirenDisc`) +
      // extruded 3D channel letters for iconic flagships, or official framed lightbox where real-world uses a lightbox!
      const logoSpec = BRAND_ATLAS_LOGO_MAP[br.id];
      const hostDepth = isCenterEntry ? Math.min(3.4, canD + 0.55) : canD;
      const yMidFascia = gfH - 0.18 + 0.49;
      if (logoSpec?.signRenderMode === '3d_sculpted_emblem' && logoSpec.emblem3D) {
        const [ex, ez] = P(uC, hostDepth + 0.08);
        if (logoSpec.emblem3D === 'archM3d') {
          add('archM3d', ex, mh + gfH + 0.72, ez, ang, 1.35, 1.15, 0.95, [1, 1, 1]);
        } else if (logoSpec.emblem3D === 'sirenDisc') {
          add('sirenDisc', ex, mh + yMidFascia, ez, ang, 0.92, 0.92, 0.85, [1, 1, 1]);
        }
        if (logoSpec.text3D) {
          const [tx, tz] = ef.P(ef.uOf(uC), hostDepth);
          const chRes = build3DChannelTextGeo(logoSpec.text3D, tx, mh + yMidFascia - 0.16, tz, ef.n[0], ef.n[1], {
            maxWidth: Math.min(wBay * 0.76, 3.6), charH: 0.34, depth: 0.09, embed: 0.05, track: 0.12,
          });
          if (chRes?.geo) sink.emit('metal', chRes.geo, [tx, mh + yMidFascia, tz], { rgb: logoSpec.letterCol || WHITE, matRole: MAT_ROLE.PAINTED_STEEL, minZ: 0.44 });
        }
      } else if (logoSpec?.signRenderMode === '3d_channel_letters' && logoSpec.text3D) {
        const [tx, tz] = ef.P(ef.uOf(uC), hostDepth);
        const chRes = build3DChannelTextGeo(logoSpec.text3D, tx, mh + yMidFascia - 0.18, tz, ef.n[0], ef.n[1], {
          maxWidth: Math.min(wBay * 0.78, 3.8), charH: 0.36, depth: 0.10, embed: 0.05, track: 0.14,
        });
        if (chRes?.geo) {
          sink.emit('metal', chRes.geo, [tx, mh + yMidFascia, tz], { rgb: logoSpec.letterCol || WHITE, matRole: MAT_ROLE.PAINTED_STEEL, minZ: 0.44 });
        } else {
          pushFlushCanopySign(BRAND_SIGNS, host, Math.min(wBay * 0.72, 3.2), 0.78, br.id, sink, ef, { frameCol: WHITE, trimCol: br.c1 });
        }
      } else {
        pushFlushCanopySign(BRAND_SIGNS, host, Math.min(wBay * 0.72, 3.2), 0.78, br.id, sink, ef, {
          frameCol: WHITE,
          trimCol: br.c1,
        });
      }
    } else if (BRAND_SIGNS.length < 24000) {
      const { sw, sh } = fitBrandSign(Math.min(wBay * 0.68, 3.0), 1.15, BRAND_ATLAS_ASPECT);
      const ySign = mh + gfH - 0.10;
      at('box', uC, -0.04, ySign, sw + 0.16, sh + 0.12, 0.26, br.c1);
      const [bx, bz] = P(uC, 0.235);
      BRAND_SIGNS.push([bx, ySign + (sh + 0.12) * 0.5, bz, ang, sw, sh, br.id]);
    }

    // Outdoor cafe terrace cluster or flowering architectural planter box in front of tenant bays!
    if (rClrR >= 3.2 && ledger) {
      const oProp = Math.min(canD + 0.85, rClrR - 1.25);
      if (isCafe && !isCenterEntry && oProp >= 1.55 && ledger.tryReserve(uC - 1.25, uC + 1.25, oProp - 1.0, oProp + 1.0, 'mall_patio', 0.10)) {
        const [px, pz] = P(uC, oProp);
        add('cafePatioCluster', px, mh, pz, ang, 1.0, 1.0, 1.0, br.c1);
      } else if (!isCenterEntry && oProp >= 1.2 && ledger.tryReserve(uC - 0.95, uC + 0.95, oProp - 0.45, oProp + 0.45, 'mall_planter', 0.08)) {
        const [px, pz] = P(uC, oProp);
        add('flowerPlanter', px, mh, pz, ang, 1.05, 1.0, 1.0, [0.92, 0.24, 0.48]);
      }
    }
  }

  // Upper-Podium Cinema XXI / CGV / Cinepolis Architectural Marquee Crown (TRUE 3D Extruded Channel Letters + Framed Box!)
  if (hub.cinema != null && H >= 10.5 && l >= 18.0 && BRAND_SIGNS.length < 24000) {
    const cinBr = JKT_BRANDS[hub.cinema] || JKT_BRANDS[64];
    const cinSpec = BRAND_ATLAS_LOGO_MAP[cinBr.id];
    const cinY = Math.min(y1 - 2.35, Math.max(mh + gfH + 2.4, mh + H * 0.62));
    const { sw: cSw, sh: cSh } = fitBrandSign(Math.min(6.4, l * 0.28), 2.4, BRAND_ATLAS_ASPECT);
    const cinU = midU + (hs(211) < 0.5 ? -1 : 1) * Math.min(l * 0.22, 9.5);
    // Framed architectural backlit cinema marquee box with brass/red top & bottom light trim
    at('box', cinU, -0.06, cinY - 0.18, cSw + 0.56, cSh + 0.48, 0.54, cinBr.c1);
    at('box', cinU, 0.42, cinY - 0.20, cSw + 0.62, 0.10, 0.14, cinBr.c2);
    at('box', cinU, 0.42, cinY + cSh + 0.24, cSw + 0.62, 0.10, 0.14, cinBr.c2);
    // True 3D extruded metallic channel letters projected proud of marquee fascia (reads in clay AND lit!)
    const cinText = cinSpec?.text3D || 'CINEMA XXI';
    const [tx, tz] = ef.P(ef.uOf(cinU), 0.48);
    const chGeo = build3DChannelTextGeo(cinText, tx, cinY + cSh * 0.24, tz, ef.n[0], ef.n[1], {
      maxWidth: cSw * 0.90, charH: Math.min(1.05, cSh * 0.52), depth: 0.18, embed: 0.08, track: 0.16,
    });
    if (chGeo?.geo) {
      sink.emit('metal', chGeo.geo, [tx, cinY + cSh * 0.5, tz], {
        rgb: cinSpec?.letterCol || cinBr.c2, matRole: MAT_ROLE.PAINTED_STEEL, minZ: 0.34,
      });
    } else {
      const [cx, cz] = P(cinU, 0.50);
      BRAND_SIGNS.push([cx, cinY + cSh * 0.5 + 0.06, cz, ang, cSw, cSh, cinBr.id]);
    }
  }
  return true;
}

/**
 * Build the 1-draw-call 256-slot (16 cols x 16 rows) high-DPI Jakarta Brand, Mall Tenant & Civic Crest Atlas.
 * Exact 4096x2048 desktop / 2048x1024 mobile power-of-two texture (`256x128` desktop / `128x64` mobile per cell,
 * exact 2.00:1 aspect, ZERO extra VRAM, ZERO extra draw calls!).
 * Renders crisp architectural fallback art immediately on Frame 1, then asynchronously hydrates ALL mapped
 * slots in `BRAND_ATLAS_LOGO_MAP` with authentic verified official PNGs from `public/logos/<logoId>.png`
 * using debounced GPU uploads (`tex.needsUpdate = true`)!
 */
export function buildJakartaBrandAtlas(renderer, opts = {}) {
  const cv = document.createElement('canvas');
  const maxTex = renderer?.capabilities?.maxTextureSize || 4096;
  const mobileLite = !!opts.mobileLite;
  const fullRes = !mobileLite && maxTex >= 4096;
  const cellW = fullRes ? 256 : 128;
  const cellH = fullRes ? 128 : 64;
  cv.width = BRAND_COLS * cellW;   // 4096 desktop / 2048 mobile
  cv.height = BRAND_ROWS * cellH;  // 2048 desktop / 1024 mobile
  const c = cv.getContext('2d');

  const padX0 = 16, padY0 = 8;
  const artW = BRAND_ATLAS_CELL_W - padX0 * 2; // 480 (exact 2.00:1 virtual art coords)
  const artH = BRAND_ATLAS_CELL_H - padY0 * 2; // 240 (exact 2.00:1 virtual art coords)
  const sc = cellW / BRAND_ATLAS_CELL_W;       // 0.5 desktop / 0.25 mobile
  const pX = Math.round(padX0 * sc);           // 8 desktop / 4 mobile
  const pY = Math.round(padY0 * sc);           // 4 desktop / 2 mobile
  const inW = cellW - pX * 2;
  const inH = cellH - pY * 2;

  const paintBleed = (x0, y0) => {
    c.save();
    c.drawImage(cv, x0 + pX, y0 + pY, 1, inH, x0, y0 + pY, pX, inH);
    c.drawImage(cv, x0 + pX + inW - 1, y0 + pY, 1, inH, x0 + pX + inW, y0 + pY, pX, inH);
    c.drawImage(cv, x0, y0 + pY, cellW, 1, x0, y0, cellW, pY);
    c.drawImage(cv, x0, y0 + pY + inH - 1, cellW, 1, x0, y0 + pY + inH, cellW, pY);
    c.restore();
  };

  const drawCell = (idx, fn) => {
    const col = idx % BRAND_COLS, row = Math.floor(idx / BRAND_COLS);
    const x0 = col * cellW, y0 = row * cellH;
    // 1) Draw strictly inside the safe inner art rect [x0+pX .. x0+pX+inW) x [y0+pY .. y0+pY+inH)
    c.save();
    c.beginPath();
    c.rect(x0 + pX, y0 + pY, inW, inH);
    c.clip();
    c.translate(x0 + pX, y0 + pY);
    c.scale(sc, sc);
    fn(artW, artH);
    c.restore();
    // 2) Non-destructive outward edge bleed: copy 1px outer border of inner art rect into all 4 gutters + corners!
    paintBleed(x0, y0);
  };

  const txt = (s, x, y, font, col, align = 'center', maxW = 440) => {
    c.fillStyle = col;
    c.font = font;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(s, x, y, maxW);
  };

  const txtStroke = (s, x, y, font, fillCol, strokeCol, lineW, align = 'center', maxW = 420) => {
    c.font = font;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.lineWidth = lineW;
    c.lineJoin = 'round';
    c.strokeStyle = strokeCol;
    c.strokeText(s, x, y, maxW);
    c.fillStyle = fillCol;
    c.fillText(s, x, y, maxW);
  };

  const pill = (x, y, w, h, r) => {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    c.beginPath();
    c.moveTo(x + rr, y); c.lineTo(x + w - rr, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rr); c.lineTo(x + w, y + h - rr);
    c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h); c.lineTo(x + rr, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rr); c.lineTo(x, y + rr);
    c.quadraticCurveTo(x, y, x + rr, y); c.closePath();
  };

  // 0: Indomaret Standar (tri-stripe + 24 JAM left + crisp off-center white oval capsule right)
  drawCell(0, (w, h) => {
    c.fillStyle = '#d92323'; c.fillRect(0, 0, w, 82);
    c.fillStyle = '#0f56b8'; c.fillRect(0, 82, w, 79);
    c.fillStyle = '#f5c71a'; c.fillRect(0, 161, w, 79);
    // 24 JAM badge left
    c.fillStyle = '#1b1d22'; c.fillRect(18, 76, 82, 88);
    c.strokeStyle = '#f5c71a'; c.lineWidth = 3; c.strokeRect(18, 76, 82, 88);
    txt('24', 59, 108, '900 32px sans-serif', '#f5c71a', 'center', 70);
    txt('JAM', 59, 140, '800 18px sans-serif', '#ffffff', 'center', 70);
    // Crisp white beveled oval capsule right
    pill(116, 36, 346, 168, 84);
    c.fillStyle = '#ffffff'; c.fill();
    c.lineWidth = 8; c.strokeStyle = '#d92323'; c.stroke();
    txt('Indomaret', 289, 122, 'italic 900 54px sans-serif', '#0f56b8', 'center', 304);
  });

  // 1: Indomaret Point (tri-stripe + centered white Indomaret oval + Point badge)
  drawCell(1, (w, h) => {
    c.fillStyle = '#d92323'; c.fillRect(0, 0, w, 82);
    c.fillStyle = '#0f56b8'; c.fillRect(0, 82, w, 79);
    c.fillStyle = '#f5c71a'; c.fillRect(0, 161, w, 79);
    pill(56, 20, 368, 122, 61);
    c.fillStyle = '#ffffff'; c.fill();
    c.lineWidth = 7; c.strokeStyle = '#d92323'; c.stroke();
    txt('Indomaret', 240, 82, 'italic 900 54px sans-serif', '#0f56b8', 'center', 326);
    pill(152, 154, 176, 66, 20);
    c.fillStyle = '#0f56b8'; c.fill();
    c.lineWidth = 4; c.strokeStyle = '#ffffff'; c.stroke();
    txt('Point', 240, 189, 'italic 900 40px sans-serif', '#ffffff', 'center', 148);
  });

  // 2: Alfamart Fascia (modular red-top/yellow-bottom + white ribs + white rounded pill with blue Alfa + italic red mart + red/yellow swoosh bars)
  drawCell(2, (w, h) => {
    c.fillStyle = '#e31b23'; c.fillRect(0, 0, w, 158);
    c.fillStyle = '#ffd200'; c.fillRect(0, 158, w, 82);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 154, w, 6);
    c.fillRect(46, 0, 6, h);
    c.fillRect(428, 0, 6, h);
    pill(64, 22, 352, 196, 36);
    c.fillStyle = '#ffffff'; c.fill();
    c.lineWidth = 8; c.strokeStyle = '#e31b23'; c.stroke();
    txt('Alfa', 240, 92, '900 68px sans-serif', '#0b52a8', 'right', 155);
    txt('mart', 244, 94, 'italic 900 66px sans-serif', '#d91c24', 'left', 155);
    c.fillStyle = '#e31b23'; c.fillRect(96, 144, 288, 20);
    c.fillStyle = '#ffd200'; c.fillRect(96, 172, 288, 12);
  });

  // 3: Alfamidi
  drawCell(3, (w, h) => {
    c.fillStyle = '#c8161d'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.fillRect(0, 174, w, 28);
    c.fillStyle = '#f4c41c'; c.fillRect(0, 202, w, 38);
    txt('Alfamidi', 240, 90, '900 72px sans-serif', '#ffffff', 'center', 432);
  });

  // 4: Kopi Kenangan (terracotta-chocolate stucco + cream trim + lowercase serif + true circular red heart badge r=34)
  drawCell(4, (w, h) => {
    c.fillStyle = '#6d4c41'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e8e2d0'; c.fillRect(0, 212, w, 28);
    txt('kopi kenangan', 196, 108, 'italic 900 44px Georgia, serif', '#ffffff', 'center', 340);
    c.fillStyle = '#e02832';
    c.beginPath(); c.arc(414, 106, 34, 0, Math.PI * 2); c.fill();
    txt('♥', 414, 109, '900 40px sans-serif', '#ffffff', 'center', 54);
  });

  // 5: Janji Jiwa / Jiwa Toast (matte black slat cage + crisp stacked white typography)
  drawCell(5, (w, h) => {
    c.fillStyle = '#18191c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#25272c';
    for (let x = 8; x < w; x += 16) c.fillRect(x, 0, 4, h);
    txt('Janji Jiwa', 240, 56, 'italic 800 48px Georgia, serif', '#ffffff', 'center', 432);
    txt('jiwa', 240, 128, '900 66px sans-serif', '#ffffff', 'center', 432);
    txt('T O A S T', 240, 192, '700 24px sans-serif', '#d8d6d0', 'center', 432);
  });

  // 6: Fore Coffee (warm white backdrop + green wireframe leaf + lowercase fore)
  drawCell(6, (w, h) => {
    c.fillStyle = '#f5f5f0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#115836'; c.fillRect(0, 208, w, 32);
    c.strokeStyle = '#115836'; c.lineWidth = 7;
    pill(36, 44, 72, 122, 32); c.stroke();
    c.beginPath(); c.moveTo(72, 58); c.lineTo(72, 152); c.stroke();
    txt('fore', 290, 94, '700 84px sans-serif', '#115836', 'center', 320);
    txt('C O F F E E', 290, 162, '700 24px sans-serif', '#2a6b48', 'center', 320);
  });

  // 7: Toko Kopi Tuku (warm white box + minimalist charcoal cup left + bold TUKU wordmark right)
  drawCell(7, (w, h) => {
    c.fillStyle = '#f7f5ef'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#2b2d30'; c.lineWidth = 8;
    c.strokeRect(54, 76, 64, 96);
    c.beginPath(); c.moveTo(44, 76); c.lineTo(128, 76); c.stroke();
    c.lineWidth = 6;
    c.strokeRect(62, 58, 48, 18);
    txt('TUKU', 302, 98, '900 78px sans-serif', '#2b2d30', 'center', 290);
    txt('TOKO KOPI', 302, 166, '700 26px sans-serif', '#765038', 'center', 290);
  });

  // 8: McDonald's (deep espresso green + Golden Arches M + yellow McCafé strip)
  drawCell(8, (w, h) => {
    c.fillStyle = '#1b2b22'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffc72c'; c.fillRect(0, 192, w, 48);
    c.strokeStyle = '#ffc72c'; c.lineWidth = 20; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(156, 166); c.quadraticCurveTo(194, -60, 240, 132);
    c.quadraticCurveTo(286, -60, 324, 166);
    c.stroke();
    txt('McCafé', 240, 217, 'italic 900 28px Georgia, serif', '#1b2b22', 'center', 360);
  });

  // 9: KFC (crimson red + white edge bars + bold italic KFC + 14022)
  drawCell(9, (w, h) => {
    c.fillStyle = '#c8102e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, 20); c.fillRect(0, 220, w, 20);
    txt('KFC', 240, 100, 'italic 900 108px Georgia, serif', '#ffffff', 'center', 420);
    txt('PESAN ANTAR 14022', 240, 184, '900 26px sans-serif', '#ffe6e6', 'center', 430);
  });

  // 10: Mixue (red + true circular white medallion + MIXUE)
  drawCell(10, (w, h) => {
    c.fillStyle = '#e61c24'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(86, 120, 52, 0, Math.PI * 2); c.fill();
    txt('M', 86, 123, '900 58px sans-serif', '#e61c24', 'center', 84);
    txt('MIXUE', 304, 96, '900 72px sans-serif', '#ffffff', 'center', 296);
    txt('ICE CREAM & TEA', 304, 162, '700 24px sans-serif', '#ffe6e6', 'center', 296);
  });

  // 11: Lawson
  drawCell(11, (w, h) => {
    c.fillStyle = '#0e4c9c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.fillRect(0, 176, w, 28);
    c.fillStyle = '#e02840'; c.fillRect(0, 204, w, 36);
    txt('LAWSON', 240, 92, '900 76px sans-serif', '#ffffff', 'center', 432);
  });

  // 12: FamilyMart
  drawCell(12, (w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#149448'; c.fillRect(0, 0, w, 50);
    c.fillStyle = '#1282cc'; c.fillRect(0, 190, w, 50);
    txt('FamilyMart', 240, 122, '900 66px sans-serif', '#1282cc', 'center', 432);
  });

  // 13: Warteg Kharisma Bahari (acid lime border + butter yellow vinyl + white-outlined red text)
  drawCell(13, (w, h) => {
    c.fillStyle = '#39c81e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f5e232'; c.fillRect(16, 16, w - 32, h - 32);
    txtStroke('WARTEG', 240, 62, '900 44px sans-serif', '#d91818', '#ffffff', 6, 'center', 416);
    txtStroke('KHARISMA', 240, 122, '900 54px sans-serif', '#d91818', '#ffffff', 6, 'center', 416);
    txt('B A H A R I  ·  24 JAM', 240, 184, '900 24px sans-serif', '#0d6e18', 'center', 416);
  });

  // 14: RM Padang Sederhana / Sabang (crimson & gold bars + serif wordmark)
  drawCell(14, (w, h) => {
    c.fillStyle = '#a81418'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f5cb24'; c.fillRect(16, 14, w - 32, 46); c.fillRect(16, 182, w - 32, 44);
    txt('MASAKAN PADANG', 240, 38, '900 26px sans-serif', '#961214', 'center', 420);
    txt('SEDERHANA', 240, 122, '900 58px Georgia, serif', '#ffe26a', 'center', 430);
    txt('RM · SABANG JAKARTA', 240, 205, '800 22px sans-serif', '#8a1012', 'center', 420);
  });

  // 15: Apotek K-24
  drawCell(15, (w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#188e42'; c.fillRect(0, 0, w, 38); c.fillRect(0, 202, w, 38);
    c.fillRect(36, 108, 64, 24); c.fillRect(56, 88, 24, 64);
    txt('APOTEK K-24', 290, 122, '900 50px sans-serif', '#188e42', 'center', 328);
  });

  // 16: Holland Bakery
  drawCell(16, (w, h) => {
    c.fillStyle = '#163a78'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e8b93a'; c.lineWidth = 6; c.strokeRect(16, 16, w - 32, h - 32);
    txt('Holland Bakery', 240, 122, '800 52px Georgia, serif', '#f5cf58', 'center', 416);
  });

  // 17: JNE Express
  drawCell(17, (w, h) => {
    c.fillStyle = '#104494'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d92228'; c.fillRect(0, 188, w, 52);
    txt('JNE', 146, 98, '900 84px sans-serif', '#ffffff', 'center', 220);
    txt('EXPRESS', 354, 102, '800 38px sans-serif', '#f5c71a', 'center', 190);
  });

  // 18: Bengkel & Ban
  drawCell(18, (w, h) => {
    c.fillStyle = '#12386e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f2c21a'; c.fillRect(0, 172, w, 68);
    txt('BENGKEL & BAN', 240, 88, '900 48px sans-serif', '#ffffff', 'center', 432);
    txt('SERVIS · OLI · AKI', 240, 207, '900 26px sans-serif', '#12386e', 'center', 432);
  });

  // 19: Gold's Gym / Fitness
  drawCell(19, (w, h) => {
    c.fillStyle = '#24262a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d9b23a'; c.fillRect(0, 188, w, 52);
    txt("GOLD'S GYM", 240, 96, '900 60px sans-serif', '#f0c846', 'center', 432);
    txt('FITNESS & WELLNESS', 240, 215, '800 22px sans-serif', '#1e2024', 'center', 432);
  });

  // 20: Bank BCA
  drawCell(20, (w, h) => {
    c.fillStyle = '#00529b'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.fillRect(0, 188, w, 52);
    txt('BCA', 240, 98, 'italic 900 104px sans-serif', '#ffffff', 'center', 420);
    txt('KCP · GALERI ATM 24 JAM', 240, 215, '800 22px sans-serif', '#00529b', 'center', 432);
  });

  // 21: Bank Mandiri
  drawCell(21, (w, h) => {
    c.fillStyle = '#003d79'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f5b800'; c.fillRect(0, 166, w, 40);
    c.fillStyle = '#002c58'; c.fillRect(0, 206, w, 34);
    txt('mandiri', 240, 86, '800 84px sans-serif', '#ffffff', 'center', 432);
    txt('CABANG · ATM CENTER', 240, 187, '900 22px sans-serif', '#003d79', 'center', 432);
  });

  // 22: Bank BRI
  drawCell(22, (w, h) => {
    c.fillStyle = '#00529c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f37021'; c.fillRect(0, 180, w, 60);
    txt('BRI', 240, 92, '900 106px sans-serif', '#ffffff', 'center', 420);
    txt('BANK RAKYAT INDONESIA', 240, 211, '800 24px sans-serif', '#ffffff', 'center', 432);
  });

  // 23: Bank BNI
  drawCell(23, (w, h) => {
    c.fillStyle = '#006677'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f15a23'; c.fillRect(0, 180, w, 60);
    txt('BNI', 240, 92, '900 106px sans-serif', '#ffffff', 'center', 420);
    txt('MELAYANI NEGERI · ATM', 240, 211, '800 24px sans-serif', '#ffffff', 'center', 432);
  });

  // 24: Kimia Farma
  drawCell(24, (w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1256a8'; c.fillRect(0, 0, w, 42);
    c.fillStyle = '#f07418'; c.fillRect(0, 198, w, 42);
    txt('kimia farma', 240, 102, '800 60px sans-serif', '#1256a8', 'center', 432);
    txt('APOTEK & KLINIK', 240, 162, '800 24px sans-serif', '#f07418', 'center', 432);
  });

  // 25: Laundry Kiloan / Coin Laundry
  drawCell(25, (w, h) => {
    c.fillStyle = '#1490d8'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f7cf22'; c.fillRect(0, 178, w, 62);
    txt('LAUNDRY', 240, 74, '900 66px sans-serif', '#ffffff', 'center', 432);
    txt('KILOAN · EXPRESS', 240, 138, '800 28px sans-serif', '#d8f2ff', 'center', 432);
    txt('CUCI SETRIKA · COIN', 240, 210, '900 24px sans-serif', '#0e4a78', 'center', 432);
  });

  // 26: AHASS Honda Service
  drawCell(26, (w, h) => {
    c.fillStyle = '#cc141b'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; c.fillRect(0, 152, w, 40);
    c.fillStyle = '#1a1c20'; c.fillRect(0, 192, w, 48);
    txt('AHASS', 240, 78, 'italic 900 92px sans-serif', '#ffffff', 'center', 432);
    txt('BENGKEL RESMI HONDA', 240, 173, '900 23px sans-serif', '#cc141b', 'center', 432);
    txt('SERVIS · SUKU CADANG ASLI', 240, 217, '800 20px sans-serif', '#f2f2f0', 'center', 432);
  });

  // 27: Warung Madura 24 Jam
  drawCell(27, (w, h) => {
    c.fillStyle = '#f5ca18'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#148436'; c.fillRect(0, 0, w, 52);
    c.fillStyle = '#d61c1c'; c.fillRect(0, 188, w, 52);
    txt('TOKO KELONTONG', 240, 27, '900 24px sans-serif', '#ffffff', 'center', 432);
    txt('WARUNG', 240, 92, '900 54px sans-serif', '#d61c1c', 'center', 432);
    txt('MADURA', 240, 152, '900 54px sans-serif', '#148436', 'center', 432);
    txt('BUKA 24 JAM · SEMBAKO', 240, 215, '900 23px sans-serif', '#ffe842', 'center', 432);
  });

  // 28: Galeri ATM Center
  drawCell(28, (w, h) => {
    c.fillStyle = '#123d7a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f4c41c'; c.fillRect(0, 180, w, 60);
    txt('ATM CENTER', 240, 92, '900 60px sans-serif', '#ffffff', 'center', 432);
    txt('BCA · MANDIRI · BRI · BNI', 240, 211, '900 23px sans-serif', '#123d7a', 'center', 432);
  });

  // 29: Klinik Pratama & Dokter
  drawCell(29, (w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#18886e'; c.fillRect(0, 0, w, 42); c.fillRect(0, 198, w, 42);
    txt('KLINIK PRATAMA', 240, 100, '900 46px sans-serif', '#18886e', 'center', 432);
    txt('DOKTER UMUM & GIGI', 240, 160, '800 24px sans-serif', '#2a5a96', 'center', 432);
  });

  // 30: Foto Copy & Digital Print
  drawCell(30, (w, h) => {
    c.fillStyle = '#18509a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f5cb20'; c.fillRect(16, 14, w - 32, 40);
    txt('FOTOCOPY', 240, 114, '900 66px sans-serif', '#ffffff', 'center', 432);
    txt('PRINT · JILID · ATK', 240, 188, '900 28px sans-serif', '#f5cb20', 'center', 432);
  });

  // 31: Toko Bangunan / Material
  drawCell(31, (w, h) => {
    c.fillStyle = '#c4441a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#24262a'; c.fillRect(0, 178, w, 62);
    txt('TB · MATERIAL', 240, 92, '900 54px sans-serif', '#ffffff', 'center', 432);
    txt('SEMEN · CAT · BESI · ALAT', 240, 210, '800 23px sans-serif', '#f5cb20', 'center', 432);
  });

  // 32: Domino's Pizza (true 38x38 domino tiles + crisp pips)
  drawCell(32, (w, h) => {
    c.fillStyle = '#006491'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e31837'; c.fillRect(0, 182, w, 58);
    // Upper red domino tile (38x38) with white rim & center pip
    c.fillStyle = '#e31837'; c.fillRect(40, 48, 38, 38);
    c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.strokeRect(40, 48, 38, 38);
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(59, 67, 5, 0, Math.PI * 2); c.fill();
    // Lower white domino tile (38x38) with 2 blue pips
    c.fillStyle = '#ffffff'; c.fillRect(40, 92, 38, 38);
    c.fillStyle = '#006491';
    c.beginPath(); c.arc(50, 102, 4.5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(68, 120, 4.5, 0, Math.PI * 2); c.fill();
    txt("Domino's", 284, 92, '900 66px sans-serif', '#ffffff', 'center', 336);
    txt('PIZZA · DELIVERY 30 MIN', 240, 212, '900 23px sans-serif', '#ffffff', 'center', 432);
  });

  // 33: Shell Select / deli2go (true circular shell badge r=42)
  drawCell(33, (w, h) => {
    c.fillStyle = '#fbce07'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#dd1d21'; c.fillRect(0, 178, w, 62);
    c.fillStyle = '#dd1d21'; c.beginPath(); c.arc(76, 88, 42, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fbce07'; c.beginPath(); c.arc(76, 90, 28, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#dd1d21'; c.lineWidth = 4;
    for (const dx of [-14, 0, 14]) {
      c.beginPath(); c.moveTo(76, 114); c.lineTo(76 + dx, 66); c.stroke();
    }
    txt('Shell Select', 298, 92, '900 54px sans-serif', '#dd1d21', 'center', 316);
    txt('deli2go · COFFEE & SNACKS', 240, 210, '800 23px sans-serif', '#ffffff', 'center', 432);
  });

  // 34: Plaza Toyota Kyai Tapa
  drawCell(34, (w, h) => {
    c.fillStyle = '#f4f5f7'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#cc0014'; c.fillRect(0, 0, w, 38); c.fillRect(0, 184, w, 56);
    txt('PLAZA TOYOTA', 240, 112, '900 52px sans-serif', '#cc0014', 'center', 432);
    txt('KYAI TAPA · SALES · SERVICE · PARTS', 240, 213, '800 19px sans-serif', '#ffffff', 'center', 440);
  });

  // 35: Pegadaian / Pusat Gadai
  drawCell(35, (w, h) => {
    c.fillStyle = '#007a3d'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f2c419'; c.fillRect(0, 178, w, 62);
    txt('PUSAT GADAI', 240, 74, '900 54px sans-serif', '#ffffff', 'center', 432);
    txt('PEGADAIAN · ELEKTRONIK', 240, 136, '800 24px sans-serif', '#d9f99d', 'center', 432);
    txt('CAIR CEPAT · RESMI OJK', 240, 210, '900 23px sans-serif', '#005a2b', 'center', 432);
  });

  // 36: Warunk UPNORMAL
  drawCell(36, (w, h) => {
    c.fillStyle = '#1f2226'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e87a1e'; c.fillRect(0, 182, w, 58);
    txt('WARUNK', 240, 56, '900 36px sans-serif', '#e87a1e', 'center', 432);
    txt('UPNORMAL', 240, 126, '900 64px sans-serif', '#ffffff', 'center', 432);
    txt('KOPI · ROTI · INDOMIE · WIFI', 240, 212, '900 22px sans-serif', '#1f2226', 'center', 432);
  });

  // 37: Pos Indonesia / TIKI
  drawCell(37, (w, h) => {
    c.fillStyle = '#f26522'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1a2b4c'; c.fillRect(0, 178, w, 62);
    txt('POS IND', 240, 92, '900 72px sans-serif', '#ffffff', 'center', 432);
    txt('KANTOR POS · PAKET KILAT', 240, 210, '800 23px sans-serif', '#facc15', 'center', 432);
  });

  // 38: Apotek Medika / Usakti Farma
  drawCell(38, (w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#0c7c59'; c.fillRect(0, 0, w, 38); c.fillRect(0, 202, w, 38);
    c.fillRect(34, 109, 60, 22); c.fillRect(53, 90, 22, 60);
    txt('APOTEK MEDIKA', 286, 98, '900 42px sans-serif', '#0c7c59', 'center', 336);
    txt('OBAT RESEP · ALKES · 24 JAM', 286, 152, '800 20px sans-serif', '#1f4e5f', 'center', 336);
  });

  // 39: LEUmart / Minimarket Kampus
  drawCell(39, (w, h) => {
    c.fillStyle = '#145096'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#22a86e'; c.fillRect(0, 178, w, 62);
    txt('LEUmart', 240, 92, '900 72px sans-serif', '#ffffff', 'center', 432);
    txt('MINIMARKET · KOPI · SNACK', 240, 210, '800 23px sans-serif', '#ffffff', 'center', 432);
  });

  // 40: Starbucks Coffee (matte espresso + true circular emerald Siren medallion r=56 + crisp white wordmark)
  drawCell(40, (w, h) => {
    c.fillStyle = '#18221e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#8b5e36'; c.fillRect(0, 206, w, 34);
    c.fillStyle = '#00704a';
    c.beginPath(); c.arc(92, 104, 56, 0, Math.PI * 2); c.fill();
    c.lineWidth = 6; c.strokeStyle = '#ffffff'; c.stroke();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(92, 104, 26, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#00704a';
    c.beginPath(); c.arc(92, 108, 16, 0, Math.PI * 2); c.fill();
    txt('★', 92, 86, '900 20px sans-serif', '#ffffff', 'center', 32);
    txt('STARBUCKS', 312, 84, '900 46px sans-serif', '#ffffff', 'center', 296);
    txt('C O F F E E', 312, 142, '700 26px sans-serif', '#cce8db', 'center', 296);
  });

  // 41: Alfamart Street Pylon Lightbox (red frame + crisp white Alfa/mart pill top + clean 6-icon yellow service strip bottom)
  drawCell(41, (w, h) => {
    c.fillStyle = '#d61f26'; c.fillRect(0, 0, w, h);
    pill(18, 16, 444, 134, 22);
    c.fillStyle = '#ffffff'; c.fill();
    txt('Alfa', 238, 62, '900 62px sans-serif', '#0b52a8', 'right', 190);
    txt('mart', 242, 64, 'italic 900 60px sans-serif', '#d91c24', 'left', 190);
    c.fillStyle = '#d91c24'; c.fillRect(50, 104, 380, 18);
    c.fillStyle = '#f8cf1c'; c.fillRect(50, 126, 380, 10);
    // Lower iconic yellow 6-icon service strip
    pill(18, 162, 444, 62, 14);
    c.fillStyle = '#f8cf1c'; c.fill();
    const icons = ['☕', 'WC', 'HP', 'Rp', '💳', '24h'];
    for (let k = 0; k < 6; k++) {
      const ix = 30 + k * 71.6;
      pill(ix, 171, 62, 44, 8);
      c.fillStyle = '#f9f3d2'; c.fill();
      txt(icons[k], ix + 31, 194, '900 20px sans-serif', '#b81c22', 'center', 54);
    }
  });

  // 42: Indomaret Street Pylon Lightbox (white border + tri-stripe + 24 badge + crisp centered oval)
  drawCell(42, (w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    const p = 14, iw = w - p * 2;
    c.fillStyle = '#d92323'; c.fillRect(p, 14, iw, 72);
    c.fillStyle = '#0f56b8'; c.fillRect(p, 86, iw, 70);
    c.fillStyle = '#f6c918'; c.fillRect(p, 156, iw, 70);
    txt('24', 50, 194, '900 34px sans-serif', '#0f56b8', 'center', 60);
    c.save();
    c.beginPath();
    c.ellipse(246, 118, 166, 68, 0, 0, Math.PI * 2);
    c.fillStyle = '#ffffff'; c.fill();
    c.lineWidth = 8; c.strokeStyle = '#d92323'; c.stroke();
    c.restore();
    txt('Indomaret', 246, 120, 'italic 900 56px sans-serif', '#0f56b8', 'center', 296);
  });

  // 43: McDonald's Street Pylon / McCafé
  drawCell(43, (w, h) => {
    c.fillStyle = '#c8102e'; c.fillRect(0, 0, w, 126);
    c.fillStyle = '#241812'; c.fillRect(0, 126, w, 60);
    c.fillStyle = '#f5a618'; c.fillRect(0, 186, w, 54);
    c.strokeStyle = '#ffc72c'; c.lineWidth = 14; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(188, 78); c.quadraticCurveTo(212, -16, 240, 58);
    c.quadraticCurveTo(268, -16, 292, 78);
    c.stroke();
    txt("McDonald's", 240, 104, '900 32px sans-serif', '#ffffff', 'center', 420);
    txt('McCafé', 240, 157, 'italic 900 40px Georgia, serif', '#f6e4c4', 'center', 420);
    txt('24 JAM · DRIVE THRU', 240, 214, '900 24px sans-serif', '#241812', 'center', 432);
  });

  // 44: Kopi Nako
  drawCell(44, (w, h) => {
    c.fillStyle = '#1d1f23'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.strokeRect(18, 16, w - 36, h - 32);
    txt('KOPI', 240, 62, '800 36px sans-serif', '#d8c3a5', 'center', 400);
    txt('NAKO', 240, 128, '900 72px sans-serif', '#ffffff', 'center', 400);
    txt('GLASSHOUSE · WARUNG KOPI', 240, 192, '700 20px sans-serif', '#b6a898', 'center', 408);
  });

  // 45: Anomali Coffee
  drawCell(45, (w, h) => {
    c.fillStyle = '#241b16'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#c49048'; c.fillRect(0, 186, w, 54);
    txt('ANOMALI', 240, 74, '900 62px Georgia, serif', '#f5ede0', 'center', 432);
    txt('COFFEE ROASTERS', 240, 140, '700 24px sans-serif', '#d9b27c', 'center', 432);
    txt('INDONESIAN SPECIALTY COFFEE', 240, 214, '800 20px sans-serif', '#241b16', 'center', 432);
  });

  // 46: Tanamera Coffee (moody black + true 76x76 iconic red square badge)
  drawCell(46, (w, h) => {
    c.fillStyle = '#141518'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d42027'; c.fillRect(36, 62, 76, 76);
    txt('T', 74, 102, '900 56px sans-serif', '#ffffff', 'center', 62);
    txt('TANAMERA', 292, 82, '900 50px sans-serif', '#ffffff', 'center', 324);
    txt('COFFEE INDONESIA', 292, 134, '700 22px sans-serif', '#e63946', 'center', 324);
    c.fillStyle = '#d42027'; c.fillRect(0, 202, w, 38);
  });

  // 47: Bakoel Koffie / Heritage Cikini Cafe
  drawCell(47, (w, h) => {
    c.fillStyle = '#1f422e'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d9b86c'; c.lineWidth = 5; c.strokeRect(16, 14, w - 32, h - 28);
    txt('BAKOEL', 240, 68, '900 54px Georgia, serif', '#f5eedc', 'center', 408);
    txt('KOFFIE', 240, 132, '900 54px Georgia, serif', '#e6c26c', 'center', 408);
    txt('HERITAGE ROASTERY · EST. 1878', 240, 192, '700 19px sans-serif', '#d2e2d6', 'center', 412);
  });

  // 48: Monsieur Spoon / Artisan French Patisserie
  drawCell(48, (w, h) => {
    c.fillStyle = '#182130'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d6b46c'; c.lineWidth = 4; c.strokeRect(18, 16, w - 36, h - 32);
    txt('MONSIEUR', 240, 68, '700 44px Georgia, serif', '#f6f0e2', 'center', 404);
    txt('SPOON', 240, 130, '900 58px Georgia, serif', '#e2be72', 'center', 404);
    txt('FRENCH BAKERY & CAFE', 240, 188, '700 20px sans-serif', '#cfd6e0', 'center', 404);
  });

  // 49: HokBen
  drawCell(49, (w, h) => {
    c.fillStyle = '#f5c71a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#eb6e10'; c.fillRect(0, 0, w, 48);
    c.fillStyle = '#1c1f24'; c.fillRect(0, 186, w, 54);
    txt('HokBen', 240, 118, 'italic 900 82px sans-serif', '#c81c1c', 'center', 420);
    txt('JAPANESE FAST FOOD · DRIVE THRU', 240, 214, '800 20px sans-serif', '#f5c71a', 'center', 436);
  });

  // 50: Burger King (unclipped true bun silhouette r=72)
  drawCell(50, (w, h) => {
    c.fillStyle = '#f5ebdc'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f5821f';
    c.beginPath(); c.arc(240, 84, 72, Math.PI, 0); c.fill();
    pill(168, 152, 144, 30, 12); c.fill();
    c.fillStyle = '#f5ebdc'; c.fillRect(158, 66, 164, 86);
    txt('BURGER', 240, 92, '900 38px sans-serif', '#d62300', 'center', 190);
    txt('KING', 240, 130, '900 44px sans-serif', '#d62300', 'center', 190);
    c.fillStyle = '#502314'; c.fillRect(0, 198, w, 42);
    txt('FLAME GRILLED · 24 JAM', 240, 220, '800 20px sans-serif', '#f5ebdc', 'center', 432);
  });

  // 51: Mie Gacoan
  drawCell(51, (w, h) => {
    c.fillStyle = '#0e85c8'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#e01e6e'; c.fillRect(0, 176, w, 64);
    txt('MIE', 240, 54, '900 46px sans-serif', '#ffffff', 'center', 432);
    txt('GACOAN', 240, 122, 'italic 900 68px sans-serif', '#ffe844', 'center', 432);
    txt('NO.1 MIE PEDAS · DINE IN & OJOL', 240, 209, '900 21px sans-serif', '#ffffff', 'center', 436);
  });

  // 52: Bakmi GM
  drawCell(52, (w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#0b7a48'; c.fillRect(0, 0, w, 46); c.fillRect(0, 186, w, 54);
    txt('Bakmi GM', 240, 118, '900 72px sans-serif', '#0b7a48', 'center', 432);
    txt('SEJAK 1959 · BAKMI & PANGSIT', 240, 214, '800 21px sans-serif', '#ffe14c', 'center', 432);
  });

  // 53: RM Padang Sederhana (emerald & gold)
  drawCell(53, (w, h) => {
    c.fillStyle = '#0a7a3e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f2c419'; c.fillRect(0, 182, w, 58);
    txt('RUMAH MAKAN PADANG', 240, 46, '800 24px sans-serif', '#f2c419', 'center', 432);
    txt('SEDERHANA', 240, 118, '900 64px Georgia, serif', '#ffffff', 'center', 432);
    txt('MASAKAN MINANGKABAU ASLI', 240, 212, '900 22px sans-serif', '#084e28', 'center', 432);
  });

  // 54: Chatime / Haus! Boba Tea
  drawCell(54, (w, h) => {
    c.fillStyle = '#6c1f86'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f8c41c'; c.fillRect(0, 182, w, 58);
    txt('Chatime', 240, 96, '900 74px sans-serif', '#ffffff', 'center', 432);
    txt('FRESH TEA & BOBA · TAKE AWAY', 240, 212, '900 21px sans-serif', '#4e1264', 'center', 432);
  });

  // 55: Solaria
  drawCell(55, (w, h) => {
    c.fillStyle = '#6e1e54'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e8c474'; c.lineWidth = 6; c.strokeRect(18, 16, w - 36, h - 32);
    txt('SOLARIA', 240, 98, '900 68px Georgia, serif', '#ffffff', 'center', 408);
    txt('FAMILY RESTAURANT & CAFE', 240, 168, '700 22px sans-serif', '#f4d998', 'center', 408);
  });

  // 56: Richeese Factory
  drawCell(56, (w, h) => {
    c.fillStyle = '#d6161c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#18191c'; c.fillRect(0, 176, w, 64);
    txt('Richeese', 240, 68, 'italic 900 68px sans-serif', '#ffffff', 'center', 432);
    txt('FACTORY', 240, 134, '900 40px sans-serif', '#ffae19', 'center', 432);
    txt('FIRE CHICKEN · CHEESE SAUCE', 240, 209, '800 21px sans-serif', '#ffae19', 'center', 432);
  });

  // 57: Kopi Kenangan Rumah / Heritage
  drawCell(57, (w, h) => {
    c.fillStyle = '#6c4938'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ebe4d6'; c.fillRect(0, 178, w, 62);
    txt('KENANGAN', 240, 68, '900 54px Georgia, serif', '#ffffff', 'center', 432);
    txt('HERITAGE', 240, 132, '800 34px sans-serif', '#e6b89c', 'center', 432);
    txt('COFFEE HOUSE · BAKERY', 240, 210, '900 22px sans-serif', '#523426', 'center', 432);
  });

  // 58: Warteg Bahari Classic (blue-yellow-orange Jakarta neighborhood warteg fascia!)
  drawCell(58, (w, h) => {
    c.fillStyle = '#1264b8'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f6bc18'; c.fillRect(14, 14, w - 28, h - 78);
    c.fillStyle = '#d9261c'; c.fillRect(0, 182, w, 58);
    txtStroke('WARTEG', 240, 66, '900 50px sans-serif', '#0e4c94', '#ffffff', 6, 'center', 416);
    txtStroke('BAHARI', 240, 130, '900 56px sans-serif', '#d9261c', '#ffffff', 6, 'center', 416);
    txt('NASI RAMEZ · ANEKA LAUK · ES TEH', 240, 212, '900 21px sans-serif', '#fff5cc', 'center', 436);
  });

  // 59: Warkop 24 Jam / Warmindo (ochre yellow-chocolate-red Jakarta street warkop!)
  drawCell(59, (w, h) => {
    c.fillStyle = '#f2b81c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#5c2f18'; c.fillRect(0, 0, w, 54);
    c.fillStyle = '#d4221a'; c.fillRect(0, 184, w, 56);
    txt('WARUNG KOPI · 24 JAM', 240, 28, '900 24px sans-serif', '#ffe57a', 'center', 432);
    txtStroke('WARKOP', 240, 102, '900 66px sans-serif', '#d4221a', '#ffffff', 6, 'center', 420);
    txt('MIE INSTAN · KOPI · GORENGAN', 240, 160, '900 22px sans-serif', '#4e2410', 'center', 432);
    txt('ROTI BAKAR · ES NUTRISARI', 240, 213, '800 22px sans-serif', '#ffffff', 'center', 432);
  });

  // 60: Warung Sembako / Agen Galon & LPG (classic blue-white-red neighborhood kelontong!)
  drawCell(60, (w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1256a8'; c.fillRect(0, 0, w, 62);
    c.fillStyle = '#d82222'; c.fillRect(0, 180, w, 60);
    txt('WARUNG', 240, 34, '900 34px sans-serif', '#ffffff', 'center', 432);
    txt('SEMBAKO', 240, 122, '900 64px sans-serif', '#1256a8', 'center', 432);
    txt('BERAS · AQUA GALON · GAS LPG 3KG', 240, 211, '900 21px sans-serif', '#ffe844', 'center', 436);
  });

  // 61: Bakso · Mie Ayam · Soto Betawi (warm orange-crimson culinary warung!)
  drawCell(61, (w, h) => {
    c.fillStyle = '#e85a14'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff3d4'; c.fillRect(14, 16, w - 28, 152);
    c.fillStyle = '#a81414'; c.fillRect(0, 180, w, 60);
    txt('BAKSO & MIE AYAM', 240, 66, '900 40px sans-serif', '#b81814', 'center', 416);
    txt('SOTO BETAWI', 240, 128, '900 44px Georgia, serif', '#1e4a22', 'center', 416);
    txt('MENERIMA PESANAN · BUNGKUS', 240, 211, '800 22px sans-serif', '#ffe57a', 'center', 432);
  });

  // 62: Konter Pulsa & BRILink Corner Kiosk
  drawCell(62, (w, h) => {
    c.fillStyle = '#0e7cc4'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f8cc18'; c.fillRect(0, 0, w, 54);
    c.fillStyle = '#103b7a'; c.fillRect(0, 182, w, 58);
    txt('KONTER PULSA & DATA', 240, 29, '900 25px sans-serif', '#103b7a', 'center', 432);
    txt('CELL · BRILINK', 240, 118, '900 54px sans-serif', '#ffffff', 'center', 432);
    txt('TOKEN PLN · TOP UP · TRANSFER', 240, 212, '800 21px sans-serif', '#f8cc18', 'center', 436);
  });

  // 63: Cuci Steam Motor & Tambal Ban
  drawCell(63, (w, h) => {
    c.fillStyle = '#14448e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f6c818'; c.fillRect(0, 174, w, 66);
    txt('CUCI STEAM', 240, 70, '900 58px sans-serif', '#ffffff', 'center', 432);
    txt('MOTOR & MOBIL', 240, 134, '800 32px sans-serif', '#9ed8ff', 'center', 432);
    txt('TAMBAL BAN · NITROGEN · OLI', 240, 208, '900 23px sans-serif', '#14448e', 'center', 432);
  });

  // 64..114: Clean architectural fallback frames for extended mall/cinema/civic slots before async PNG hydration
  const drawBackdrop = (spec, w, h) => {
    c.fillStyle = spec.bg || '#ffffff';
    c.fillRect(0, 0, w, h);
    if (Array.isArray(spec.stripes) && spec.stripes.length) {
      const sh = Math.ceil(h / spec.stripes.length);
      for (let si = 0; si < spec.stripes.length; si++) {
        c.fillStyle = spec.stripes[si];
        c.fillRect(0, si * sh, w, sh + 1);
      }
      pill(w * 0.08, h * 0.14, w * 0.84, h * (spec.badge ? 0.56 : 0.72), h * 0.24);
      c.fillStyle = '#ffffff';
      c.fill();
    } else {
      if (spec.accentTop) {
        c.fillStyle = spec.accentTop;
        c.fillRect(0, 0, w, Math.round(h * 0.11));
      }
      if (spec.accentBot && !spec.badge) {
        c.fillStyle = spec.accentBot;
        c.fillRect(0, Math.round(h * 0.89), w, Math.ceil(h * 0.11));
      }
    }
    if (spec.badge) {
      const bh = Math.round(h * 0.22);
      c.fillStyle = spec.badgeBg || spec.accentBot || '#181a20';
      c.fillRect(0, h - bh, w, bh);
      txt(spec.badge, w * 0.5, h - bh * 0.48, '900 22px sans-serif', spec.badgeFg || '#ffffff', 'center', w * 0.90);
    }
  };

  for (const [kStr, spec] of Object.entries(BRAND_ATLAS_LOGO_MAP)) {
    const idx = Number(kStr);
    if (!Number.isFinite(idx) || idx < 64) continue;
    drawCell(idx, (w, h) => {
      drawBackdrop(spec, w, h);
      const isDarkBg = /^#[0-5]/i.test(spec.bg || '');
      txt((spec.displayName || '').toUpperCase(), w * 0.5, spec.badge ? h * 0.42 : h * 0.50, '900 36px sans-serif', isDarkBg ? '#f4f6fa' : '#182230', 'center', w * 0.86);
    });
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = mobileLite ? 1 : Math.min(16, renderer?.capabilities?.getMaxAnisotropy?.() || 8);

  // Asynchronous Official Logo Hydration: fetches ONE pre-baked content-addressed WebP sprite sheet
  // (`logos/brand-atlas-sheet.webp` + `logos/brand-atlas-sheet.json`, ~877 KB instead of 83 PNGs / 6.36 MiB!)
  // and paints verified logos onto each mapped atlas cell (fallback to individual content-addressed PNG only if missing).
  if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
    const byLogo = new Map();
    for (const [kStr, spec] of Object.entries(BRAND_ATLAS_LOGO_MAP)) {
      const idx = Number(kStr);
      if (!Number.isFinite(idx) || !spec?.logoId) continue;
      let list = byLogo.get(spec.logoId);
      if (!list) { list = []; byLogo.set(spec.logoId, list); }
      list.push({ idx, spec });
    }

    let uploadTimer = null;
    const scheduleUpload = () => {
      if (uploadTimer !== null) return;
      uploadTimer = setTimeout(() => {
        uploadTimer = null;
        tex.needsUpdate = true;
      }, 90);
    };

    const prepareInvertedRegion = (img, sx, sy, sw, sh) => {
      const dimSc = Math.min(1, 256 / Math.max(sw, sh, 1));
      const tw = Math.max(1, Math.round(sw * dimSc));
      const th = Math.max(1, Math.round(sh * dimSc));
      const tmp = document.createElement('canvas');
      tmp.width = tw; tmp.height = th;
      const tc = tmp.getContext('2d', { willReadFrequently: true });
      tc.drawImage(img, sx, sy, sw, sh, 0, 0, tw, th);
      try {
        const idata = tc.getImageData(0, 0, tw, th);
        const d = idata.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 18) continue;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
          const sat = mx > 0 ? (mx - mn) / mx : 0;
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          if (lum < 0.52 && sat < 0.25) {
            d[i] = 248; d[i + 1] = 250; d[i + 2] = 252;
          }
        }
        tc.putImageData(idata, 0, 0);
      } catch (_) {}
      return tmp;
    };

    const paintTargetsFromRegion = (img, sx, sy, sw, sh, targets) => {
      if (!sw || !sh) return;
      let invCanvas = null;
      for (let ti = 0; ti < targets.length; ti++) {
        const { idx, spec } = targets[ti];
        const useInv = !!spec.invertDarkToWhite;
        const srcImg = useInv ? (invCanvas || (invCanvas = prepareInvertedRegion(img, sx, sy, sw, sh))) : img;
        const rSx = useInv ? 0 : sx, rSy = useInv ? 0 : sy;
        const sW = useInv ? srcImg.width : sw, sH = useInv ? srcImg.height : sh;
        drawCell(idx, (w, h) => {
          drawBackdrop(spec, w, h);
          const topOff = spec.accentTop ? h * 0.11 : (spec.stripes ? h * 0.16 : 0);
          const botOff = spec.badge ? h * 0.23 : (spec.accentBot ? h * 0.11 : (spec.stripes ? h * 0.16 : 0));
          const padX = w * (spec.padX ?? 0.10);
          const padY = h * (spec.padY ?? 0.12);
          const boxX = padX;
          const boxY = topOff + padY * 0.55;
          const boxW = Math.max(16, w - padX * 2);
          const boxH = Math.max(16, h - topOff - botOff - padY * 1.10);
          const fitSc = Math.min(boxW / sW, boxH / sH);
          const dw = sW * fitSc, dh = sH * fitSc;
          c.drawImage(srcImg, rSx, rSy, sW, sH, boxX + (boxW - dw) * 0.5, boxY + (boxH - dh) * 0.5, dw, dh);
        });
      }
      if (invCanvas) invCanvas.width = invCanvas.height = 0;
    };

    const loadIndividualLogo = (logoId, targets) => {
      assetManager.loadImage(`logos/${logoId}.png`).then((img) => {
        const nw = img.naturalWidth || img.width;
        const nh = img.naturalHeight || img.height;
        paintTargetsFromRegion(img, 0, 0, nw, nh, targets);
        scheduleUpload();
      }).catch(() => {});
    };

    (async () => {
      try {
        const [metaRes, sheetImg] = await Promise.all([
          fetch(assetManager.resolveUrl('logos/brand-atlas-sheet.json')),
          assetManager.loadImage('logos/brand-atlas-sheet.webp'),
        ]);
        if (!metaRes.ok) throw new Error(`HTTP ${metaRes.status}`);
        const sheetMeta = await metaRes.json();
        const rects = sheetMeta?.entries || {};
        for (const [logoId, targets] of byLogo.entries()) {
          const rect = rects[logoId];
          if (Array.isArray(rect) && rect.length >= 4 && rect[2] > 0 && rect[3] > 0) {
            paintTargetsFromRegion(sheetImg, rect[0], rect[1], rect[2], rect[3], targets);
          } else if (rect && rect.w > 0 && rect.h > 0) {
            paintTargetsFromRegion(sheetImg, rect.x, rect.y, rect.w, rect.h, targets);
          } else {
            loadIndividualLogo(logoId, targets);
          }
        }
        scheduleUpload();
      } catch (_) {
        for (const [logoId, targets] of byLogo.entries()) {
          loadIndividualLogo(logoId, targets);
        }
      }
    })();
  }

  return tex;
}
