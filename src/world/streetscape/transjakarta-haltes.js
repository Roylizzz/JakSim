import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DECK as PECENONGAN_DECK, FLOORS as PECENONGAN_FLOORS, PECENONGAN_HALTE_ID, doors as pecenonganDoors } from '../landmarks/pecenongan-halte-plan.js';
import { HI_HALTE, buildHiHalte } from './bundaran-hi-halte.js';
import { SARINAH_HALTE, buildSarinahHalte } from './sarinah-halte.js';
import { JUANDA_HALTE_ID } from '../landmarks/juanda-halte-plan.js';
import { attachCpuDropOnUpload, quantizeMobileGeometry } from '../tile-stream-manager.js';

/**
 * Photo-Accurate TransJakarta BRT Halts, Terminals, Logos, Interior & Environmental Streetscape
 *
 * ZERO Z-FIGHTING GEOMETRIC INVARIANTS:
 *  1. Strictly disjoint vertical intervals (`extBand`) on every stacked roof/deck extrusion
 *     (minimum 1.2cm separation gap, never sharing exact `y` plane or coplanar sidewalls).
 *  2. Bundaran HI shares one continuous upper plate from stairwell to round lookout; Tosari has a detached bow.
 *  3. Pure-units Reverse-Z polygonOffset (`polygonOffsetFactor: 0, polygonOffsetUnits: -6`) matching
 *     engine depth contract + physical 4.5cm standoff on every sign/logo/display quad.
 *  4. Tactile guiding strips, Mind-The-Gap doorway mats, and Busway stopping bay stencils strictly
 *     elevated above concrete/asphalt with zero coplanar overlap.
 *
 * HIGH-CRAFT ARCHITECTURAL, LOGO & ENVIRONMENTAL DETAILING (4 merged draw calls total):
 *  - Giant circular illuminated TransJakarta Swoosh Logo Medallions at terminal portals & crowns
 *  - Rooftop standing-seam ribs, angled solar PV panel arrays, rooftop HVAC chillers & skylights
 *  - Digital PIS LED bus arrival boards, JakLingko e-money Top-Up kiosks, retail/coffee tenant booths
 *  - Stainless queue guardrails, green/yellow dual trash bins, wall-mounted split-AC units, Mind-The-Gap mats
 *  - Bundaran HI ASTRA: flared arches, winding canopy and open lookout. Tosari: arch and planters.
 *  - Surrounding streetscape: Thamrin angled concrete planter boxes with layered tropical shrubs,
 *    orange safety barriers & cones, bollard rows, pedestrian entry lamps, and `BUSWAY TRANSJAKARTA` lane stencils.
 */

const HALTE_META_BY_ID = {
  w1226072557: { name: 'Bundaran HI ASTRA', corr: ['1', '6A', '6B'], col: '#D62828', arch: 'cruise_south' },
  w1225962464: { name: 'Tosari', corr: ['1', '4C', '6B'], col: '#D62828', arch: 'cruise_north' },
  [SARINAH_HALTE]: { name: 'M.H. Thamrin', corr: ['1','6A','6B'], col: '#D62828', arch: 'sarinah' },
  w1213887784: { name: 'Monumen Nasional', corr: ['1', '2', '3'], col: '#D62828', arch: 'monas' },
  w1233555570: { name: 'Balai Kota', corr: ['1', '2', '5C'], col: '#1B5E9E', arch: 'balaikota' },
  w1233571414: { name: 'Juanda', corr: ['2', '8', '5C'], col: '#1B5E9E', arch: 'wing' },
  w1233820853: { name: 'Pecenongan', corr: ['2', '3', '8'], col: '#1B5E9E', arch: 'wing' },
  w1233838806: { name: 'Pasar Baru', corr: ['2', '8', 'H1'], col: '#D92B6B', arch: 'wing' },
  w1284871161: { name: 'Grogol Reformasi', corr: ['9', '3F', '8'], col: '#2E8B57', arch: 'grogol' },
  w1244290588: { name: 'Grogol', corr: ['3', '8', '9'], col: '#F2A900', arch: 'grogol' },
  w1226244431: { name: 'Kebon Sirih', corr: ['1', '2', '6A'], col: '#D62828', arch: 'corridor' },
  w1226244432: { name: 'Kebon Sirih', corr: ['1', '2', '6A'], col: '#D62828', arch: 'corridor' },
  w1213999352: { name: 'Gambir', corr: ['2', '5C', '7F'], col: '#1B5E9E', arch: 'corridor' },
  w201183534:  { name: 'Gambir 2', corr: ['2', '6H'], col: '#1B5E9E', arch: 'corridor' },
  w1214031147: { name: 'Istiqlal', corr: ['2', '5C', '8'], col: '#1B5E9E', arch: 'corridor' },
  w1213999351: { name: 'Pejambon', corr: ['2', '6H'], col: '#1B5E9E', arch: 'corridor' },
  w1213999348: { name: 'RSPAD', corr: ['2', '5C'], col: '#1B5E9E', arch: 'corridor' },
  w1239781909: { name: 'Petojo', corr: ['3', '8', '2A'], col: '#F2A900', arch: 'corridor' },
  w1239781894: { name: 'Tarakan', corr: ['8', '3', '2A'], col: '#D92B6B', arch: 'corridor' },
  w1239781904: { name: 'Roxy', corr: ['3', '8', '2A'], col: '#F2A900', arch: 'corridor' },
  w1239767491: { name: 'Tomang Raya', corr: ['8', '9', '3F'], col: '#D92B6B', arch: 'corridor' },
  w732045051:  { name: 'Tanjung Duren', corr: ['9', '3F', '8A'], col: '#2E8B57', arch: 'corridor' },
  w732045052:  { name: 'Taman Anggrek', corr: ['9', '3F', '8A'], col: '#2E8B57', arch: 'corridor' },
  w732045053:  { name: 'Tanjung Duren', corr: ['9', '3F', '8A'], col: '#2E8B57', arch: 'corridor' },
  w732045054:  { name: 'Central Park', corr: ['9', '3F', '8A'], col: '#2E8B57', arch: 'corridor' },
  w732230677:  { name: 'Kota Bambu', corr: ['9', '3F', '8A'], col: '#2E8B57', arch: 'corridor' },
  w732230680:  { name: 'Kota Bambu', corr: ['9', '3F', '8A'], col: '#2E8B57', arch: 'corridor' },
  w734410521:  { name: 'Kemanggisan', corr: ['9', '3F'], col: '#2E8B57', arch: 'corridor' },
  w734410522:  { name: 'Kemanggisan', corr: ['9', '3F'], col: '#2E8B57', arch: 'corridor' },
  /* Koridor 1, 6, 9, & 13 Jakarta Selatan (Karet -> Semanggi -> GBK -> Bundaran Senayan -> Blok M + Rasuna Said) */
  w1015511827: { name: 'Karet', corr: ['1', '6B', '9C'], col: '#D62828', arch: 'thamrin' },
  w1214084113: { name: 'Bendungan Hilir', corr: ['1', '6B', '9C'], col: '#D62828', arch: 'thamrin' },
  w1302415718: { name: 'Semanggi', corr: ['9', '9A', '9C'], col: '#2E8B57', arch: 'wing' },
  w1302415719: { name: 'Semanggi', corr: ['9', '9A', '9C'], col: '#2E8B57', arch: 'wing' },
  w1214084114: { name: 'Polda Metro Jaya', corr: ['1', '6B', '9C'], col: '#D62828', arch: 'thamrin' },
  w1214084116: { name: 'Senayan Bank DKI', corr: ['1', '3F', '9C'], col: '#D62828', arch: 'thamrin' },
  w1225579121: { name: 'Gerbang Pemuda', corr: ['9', '3F', '10H'], col: '#2E8B57', arch: 'corridor' },
  w1225579122: { name: 'Gerbang Pemuda', corr: ['9', '3F', '10H'], col: '#2E8B57', arch: 'corridor' },
  w1214084121: { name: 'Bundaran Senayan', corr: ['1', '6B', '10H'], col: '#D62828', arch: 'bundaran_senayan' },
  w1225926852: { name: 'Masjid Agung', corr: ['1', '6V'], col: '#D62828', arch: 'corridor' },
  w1225902137: { name: 'Blok M', corr: ['1', '6M', '13'], col: '#D62828', arch: 'monas' },
  w1238740856: { name: 'Setiabudi', corr: ['6', '6A', '6B'], col: '#2E8B57', arch: 'corridor' },
  w1238742882: { name: 'Kuningan Madya', corr: ['6', '6A'], col: '#2E8B57', arch: 'corridor' },
  w1239624799: { name: 'Rasuna Said', corr: ['6', '6A', '6H'], col: '#2E8B57', arch: 'wing' },
  w1240891730: { name: 'Karet Kuningan', corr: ['6', '6A'], col: '#2E8B57', arch: 'corridor' },
  w1240891736: { name: 'Kuningan', corr: ['6', '6A', '9'], col: '#2E8B57', arch: 'wing' },
  w1225579115: { name: 'Widya Chandra', corr: ['9', '9A'], col: '#2E8B57', arch: 'corridor' },
  w1225579116: { name: 'Widya Chandra', corr: ['9', '9A'], col: '#2E8B57', arch: 'corridor' },
  w1302415711: { name: 'Denpasar', corr: ['9', '9A', '9C'], col: '#2E8B57', arch: 'corridor' },
  w1302415713: { name: 'Denpasar', corr: ['9', '9A', '9C'], col: '#2E8B57', arch: 'corridor' },
  w1240891738: { name: 'Patra Kuningan', corr: ['6', '6A', '6B'], col: '#2E8B57', arch: 'corridor' },
  w1240891739: { name: 'Underpass Kuningan', corr: ['6', '6A', '6B'], col: '#2E8B57', arch: 'corridor' },
  w1225579112: { name: 'Simpang Kuningan', corr: ['9', '6B', '9A'], col: '#2E8B57', arch: 'wing' },
  w1225573211: { name: 'Tegal Parang', corr: ['9', '9A', '9C'], col: '#2E8B57', arch: 'corridor' },
  w1225573212: { name: 'Tegal Parang', corr: ['9', '9A', '9C'], col: '#2E8B57', arch: 'corridor' },
  w1237048647: { name: 'Tegal Mampang', corr: ['13', '13B', '13E'], col: '#6A2E98', arch: 'corridor' },
  w1238503769: { name: 'Mampang Prapatan', corr: ['6', '6A', '6B'], col: '#2E8B57', arch: 'corridor' },
  w1284828518: { name: 'Pancoran', corr: ['9', '9A', '9C'], col: '#2E8B57', arch: 'wing' },
  w1284828519: { name: 'Pancoran', corr: ['9', '9A', '9C'], col: '#2E8B57', arch: 'wing' },
  w1237048648: { name: 'Pasar Santa', corr: ['13', '13B', '13E'], col: '#6A2E98', arch: 'corridor' },
  w1225659809: { name: 'Rawa Barat', corr: ['13', '13B', '13E'], col: '#6A2E98', arch: 'corridor' },
  w1237048649: { name: 'Mayestik', corr: ['13', '13B', '13E'], col: '#6A2E98', arch: 'corridor' },
};
/* Halte layang CSW (+19.5m), struktur CSW utama, & 4 Halte Koridor Semanggi (own:true bespoke di semanggi-quadrant.js!) -> lewati shelter duplikat! */
const SKIP_GROUND_HALTE = new Set(['w1225902150', 'r16738416', 'w1302415715', 'w1302415718', 'w1302415719', 'w1214084113', 'w1214084114', 'w1214088254']);

function resolveHalteMeta(r) {
  if (r.id && HALTE_META_BY_ID[r.id]) return HALTE_META_BY_ID[r.id];
  const raw = (r.n || 'TransJakarta').replace(/^Halte\s+(TransJakarta\s+)?/i, '').trim() || 'TransJakarta';
  if (/Bundaran HI/i.test(raw)) return { name: 'Bundaran HI ASTRA', corr: ['1', '6A'], col: '#D62828', arch: 'cruise_south' };
  if (/Tosari/i.test(raw)) return { name: 'Tosari', corr: ['1', '4C'], col: '#D62828', arch: 'cruise_north' };
  if (/Thamrin|Sarinah/i.test(raw)) return HALTE_META_BY_ID[SARINAH_HALTE];
  if (/Monas|Monumen Nasional/i.test(raw)) return { name: 'Monumen Nasional', corr: ['1', '2', '3'], col: '#D62828', arch: 'monas' };
  if (/Balai Kota/i.test(raw)) return { name: 'Balai Kota', corr: ['1', '2'], col: '#1B5E9E', arch: 'balaikota' };
  if (/Juanda|Pecenongan|Pasar Baru/i.test(raw)) return { name: raw, corr: ['2', '8'], col: '#1B5E9E', arch: 'wing' };
  if (/Grogol/i.test(raw)) return { name: raw, corr: ['3', '8', '9'], col: '#2E8B57', arch: 'grogol' };
  return { name: raw.slice(0, 22), corr: ['1', '2'], col: '#0E58BC', arch: 'corridor' };
}

/* ============================================================================
   1-DRAW-CALL 2048x2048 STATION SIGNAGE, LOGOS, PIS LED, TENANTS & SOLAR ATLAS
   ============================================================================ */
function drawTJCircle(c, cx, cy, r, bg = '#0E58BC', fg = '#FFFFFF') {
  c.save();
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fillStyle = bg;
  c.fill();
  c.strokeStyle = fg;
  c.lineWidth = r * 0.23;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(cx - r * 0.54, cy - r * 0.26);
  c.quadraticCurveTo(cx - r * 0.12, cy - r * 0.56, cx + r * 0.22, cy - r * 0.18);
  c.lineTo(cx - r * 0.22, cy + r * 0.18);
  c.quadraticCurveTo(cx + r * 0.12, cy + r * 0.56, cx + r * 0.54, cy + r * 0.26);
  c.stroke();
  c.lineWidth = Math.max(1.5, r * 0.08);
  c.beginPath();
  c.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

function drawJakBadge(c, x, y, h) {
  c.save();
  c.fillStyle = '#0D62C8';
  c.beginPath();
  c.roundRect(x, y, h * 1.95, h, h * 0.16);
  c.fill();
  c.fillStyle = '#3CC4FF';
  c.beginPath();
  c.arc(x + h * 1.56, y + h * 0.34, h * 0.20, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#FFFFFF';
  c.font = `800 ${Math.round(h * 0.40)}px "Helvetica Neue", Arial, sans-serif`;
  c.textAlign = 'left';
  c.textBaseline = 'top';
  c.fillText('Jak', x + h * 0.14, y + h * 0.10);
  c.fillText('Lingko', x + h * 0.14, y + h * 0.50);
  c.restore();
}

function createHalteSignAtlas() {
  const S = 2048;
  const caCan = document.createElement('canvas'); caCan.width = caCan.height = S;
  const ceCan = document.createElement('canvas'); ceCan.width = ceCan.height = S;
  const ca = caCan.getContext('2d');
  const ce = ceCan.getContext('2d');
  ca.fillStyle = '#0B3C7A'; ca.fillRect(0, 0, S, S);
  ce.fillStyle = '#000000'; ce.fillRect(0, 0, S, S);

  const uvOf = (x0, y0, w, h) => [
    (x0 + 4) / S,
    1 - (y0 + h - 4) / S,
    (x0 + w - 4) / S,
    1 - (y0 + 4) / S,
  ];

  /* Top 1456px: 3 cols (682px) x 16 rows (91px) = 48 high-contrast illuminated station banners (full Jakpus + Jaksel!) */
  const COLS = 3, ROWS = 16, BW = 682, BH = 91;
  const slotByKey = new Map();
  let nextSlot = 0;

  function allocBanner(meta) {
    const key = meta.name + '|' + (meta.corr[0] || '1');
    if (slotByKey.has(key)) return slotByKey.get(key);
    const idx = Math.min(nextSlot++, COLS * ROWS - 1);
    const col = idx % COLS, row = Math.floor(idx / COLS);
    const x0 = col * BW, y0 = row * BH;

    for (const ctx of [ca, ce]) {
      const isEm = ctx === ce;
      ctx.save();
      if (meta === HALTE_META_BY_ID[HI_HALTE] || meta === HALTE_META_BY_ID[SARINAH_HALTE]) {
        // White station letters on the dark rail, not a blue route panel
        // across the south observation deck.
        ctx.fillStyle = isEm ? '#010203' : '#24282e';
        ctx.fillRect(x0,y0,BW,BH);
        drawJakBadge(ctx,x0+9,y0+24,43);
        drawTJCircle(ctx,x0+127,y0+46,24,'#1472EC','#FFFFFF');
        ctx.fillStyle = '#D62828'; ctx.beginPath(); ctx.arc(x0+185,y0+46,22,0,2*Math.PI); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '800 30px "Helvetica Neue", sans-serif';
        ctx.fillText('1',x0+185,y0+47);
        ctx.font = '700 53px "Helvetica Neue", sans-serif'; ctx.textAlign = 'left';
        ctx.fillText(meta.name,x0+222,y0+47,BW-235);
        ctx.restore();
        continue;
      }
      const grad = ctx.createLinearGradient(x0, y0, x0 + BW, y0 + BH);
      grad.addColorStop(0, isEm ? '#09397B' : '#0B4DA2');
      grad.addColorStop(0.5, isEm ? '#0C4DA2' : '#0E62CC');
      grad.addColorStop(1, isEm ? '#083068' : '#093F85');
      ctx.fillStyle = grad;
      ctx.fillRect(x0 + 3, y0 + 3, BW - 6, BH - 6);
      ctx.fillStyle = isEm ? '#42C0FF' : '#2DA8F0';
      ctx.fillRect(x0 + 3, y0 + 3, BW - 6, 4);
      ctx.fillStyle = isEm ? '#1A6AC4' : '#E8EEF5';
      ctx.fillRect(x0 + 3, y0 + BH - 7, BW - 6, 4);

      /* Left identity badges: [JakLingko] [TJ Circle] [Corridor Number Badge] */
      drawJakBadge(ctx, x0 + 12, y0 + 16, 58);
      drawTJCircle(ctx, x0 + 160, y0 + 45, 27, '#1472EC', '#FFFFFF');

      ctx.fillStyle = meta.col || '#D62828';
      ctx.beginPath(); ctx.arc(x0 + 224, y0 + 45, 25, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 28px "Helvetica Neue", Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(meta.corr[0] || '1', x0 + 224, y0 + 47);

      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      const fSize = meta.name.length > 15 ? 32 : 38;
      ctx.font = `800 ${fSize}px "Helvetica Neue", Arial, sans-serif`;
      ctx.fillText(meta.name, x0 + 262, y0 + 36, BW - 278);

      ctx.fillStyle = isEm ? '#9CD8FF' : '#D0ECFF';
      ctx.font = '700 15px "Helvetica Neue", Arial, sans-serif';
      ctx.fillText('TRANSJAKARTA BRT  ·  KORIDOR ' + meta.corr.join(' · '), x0 + 264, y0 + 70, BW - 278);
      ctx.restore();
    }

    const rect = uvOf(x0, y0, BW, BH);
    slotByKey.set(key, rect);
    return rect;
  }

  /* ==================== BOTTOM 592px (y = 1456..2048): RICH DETAILING & LOGO TILES ==================== */
  const yA = 1456; // Row A: y = 1456..1752 (h = 296)
  const yB = 1752; // Row B: y = 1752..2048 (h = 296)

  /* 1. Totem Pylon Face [0..256, yA..2048] (h = 592 full tall aspect!) */
  for (const ctx of [ca, ce]) {
    const isEm = ctx === ce;
    ctx.save();
    ctx.fillStyle = isEm ? '#0A3B80' : '#0E4FA8';
    ctx.fillRect(0, yA, 256, 592);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.roundRect(68, yA + 28, 120, 114, 22); ctx.fill();
    ctx.fillStyle = '#0E4FA8';
    ctx.fillRect(90, yA + 48, 76, 50);
    ctx.fillRect(92, yA + 114, 18, 14);
    ctx.fillRect(146, yA + 114, 18, 14);
    drawTJCircle(ctx, 64, yA + 186, 24, '#1674F0', '#FFFFFF');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'italic 900 26px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('transjakarta', 94, yA + 186);
    ctx.fillStyle = isEm ? '#DDEEFF' : '#F4F6FA';
    ctx.fillRect(14, yA + 234, 228, 112);
    ctx.fillStyle = '#0B3E82'; ctx.textAlign = 'center';
    ctx.font = '800 22px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('HALTE BRT', 128, yA + 266);
    ctx.font = '900 32px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('JakLingko', 128, yA + 310);
    ctx.fillStyle = '#242D3A';
    ctx.fillRect(14, yA + 358, 228, 214);
    const cols = [['1', '#D62828'], ['2', '#1B5E9E'], ['3', '#F2A900'], ['8', '#D92B6B'], ['9', '#2E8B57']];
    cols.forEach(([num, col], i) => {
      const bx = 36 + i * 46, by = yA + 412;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(bx, by, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '900 19px "Helvetica Neue", Arial, sans-serif';
      ctx.fillText(num, bx, by + 1);
    });
    ctx.fillStyle = '#9AD4FF'; ctx.font = '700 16px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('TAP IN · E-MONEY · FLAZZ', 128, yA + 482);
    ctx.fillStyle = '#00E676'; ctx.fillRect(36, yA + 516, 184, 34);
    ctx.fillStyle = '#082E18'; ctx.font = '900 18px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('BUSWAY 24 JAM', 128, yA + 534);
    ctx.restore();
  }
  const UV_TOTEM = uvOf(0, yA, 256, 592);

  /* 2. Giant Circular TransJakarta Emblem Logo Medallion [256..552, yA..yB] (296x296) */
  for (const ctx of [ca, ce]) {
    const isEm = ctx === ce;
    ctx.save();
    ctx.fillStyle = isEm ? '#082E68' : '#0B4DA2';
    ctx.fillRect(256, yA, 296, 296);
    drawTJCircle(ctx, 404, yA + 114, 82, '#1472EC', '#FFFFFF');
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'italic 900 40px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('transjakarta', 404, yA + 230);
    ctx.fillStyle = '#7FD4FF';
    ctx.font = '700 18px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('CONNECTING JAKARTA', 404, yA + 266);
    ctx.restore();
  }
  const UV_LOGO_BADGE = uvOf(256, yA, 296, 296);

  /* 3. Backlit Route Map Lightbox [552..936, yA..yB] (384x296) */
  for (const ctx of [ca, ce]) {
    const isEm = ctx === ce;
    ctx.save();
    ctx.fillStyle = isEm ? '#C8DCEF' : '#F2F5FA';
    ctx.fillRect(552, yA, 384, 296);
    ctx.fillStyle = '#0D52AD'; ctx.fillRect(552, yA, 384, 54);
    ctx.fillStyle = '#FFFFFF'; ctx.font = '800 24px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('PETA RUTE TRANSJAKARTA', 572, yA + 28);
    const lines = [
      ['#D62828', [[620, 260], [700, 220], [744, 160], [744, 84]]],
      ['#1B5E9E', [[744, 160], [820, 140], [900, 140]]],
      ['#F2A900', [[576, 118], [680, 128], [744, 140]]],
      ['#2E8B57', [[590, 250], [656, 184], [712, 92]]],
      ['#D92B6B', [[610, 270], [640, 152], [810, 92]]],
    ];
    for (const [lc, pts] of lines) {
      ctx.strokeStyle = lc; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], k) => k === 0 ? ctx.moveTo(px, yA + py) : ctx.lineTo(px, yA + py));
      ctx.stroke();
      for (const [px, py] of pts) {
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(px, yA + py, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = lc; ctx.lineWidth = 2.5; ctx.stroke();
      }
    }
    ctx.restore();
  }
  const UV_MAP = uvOf(552, yA, 384, 296);

  /* 4. Digital PIS LED Bus Arrival Board [936..1448, yA..yA+148] (512x148, bright emissive!) */
  for (const ctx of [ca, ce]) {
    ctx.save();
    ctx.fillStyle = ctx === ca ? '#0B0F16' : '#020408';
    ctx.fillRect(936, yA, 512, 148);
    ctx.fillStyle = '#0E5AC0'; ctx.fillRect(936, yA, 512, 34);
    ctx.fillStyle = '#FFFFFF'; ctx.font = '800 18px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('JADWAL BUS BERIKUTNYA · REAL-TIME PIS', 954, yA + 18);
    /* Row 1: Koridor 1 */
    ctx.fillStyle = '#D62828'; ctx.fillRect(952, yA + 44, 42, 38);
    ctx.fillStyle = '#FFFFFF'; ctx.font = '900 24px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText('1', 973, yA + 64);
    ctx.textAlign = 'left'; ctx.fillStyle = '#FFB020'; ctx.font = '800 24px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('BLOK M - KOTA', 1008, yA + 64);
    ctx.textAlign = 'right'; ctx.fillStyle = '#00E676'; ctx.fillText('2 MNT', 1430, yA + 64);
    /* Row 2: Koridor 2 EV */
    ctx.fillStyle = '#1470E4'; ctx.fillRect(952, yA + 94, 42, 38);
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.fillText('2', 973, yA + 114);
    ctx.textAlign = 'left'; ctx.fillStyle = '#40DCFF'; ctx.fillText('PULOGADUNG · EV', 1008, yA + 114);
    ctx.textAlign = 'right'; ctx.fillStyle = '#FFB020'; ctx.fillText('TIBA', 1430, yA + 114);
    ctx.restore();
  }
  const UV_PIS = uvOf(936, yA, 512, 148);

  /* 5. PSD Boarding Door Header [936..1448, yA+148..yB] (512x148) */
  for (const ctx of [ca, ce]) {
    ctx.save();
    ctx.fillStyle = ctx === ce ? '#141E2C' : '#1E2836';
    ctx.fillRect(936, yA + 148, 512, 148);
    ctx.fillStyle = '#E85A1B'; ctx.fillRect(936, yA + 148, 108, 148);
    ctx.fillStyle = '#FFFFFF'; ctx.font = '900 66px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('A', 990, yA + 222);
    ctx.textAlign = 'left'; ctx.font = '800 30px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('PINTU DERMAGA · BOARDING', 1064, yA + 196);
    ctx.fillStyle = '#F7C91C'; ctx.font = '700 22px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('DAHULUKAN PENUMPANG TURUN', 1064, yA + 248);
    ctx.restore();
  }
  const UV_PSD_HDR = uvOf(936, yA + 148, 512, 148);

  /* 6. JakLingko Top-Up E-Money Kiosk Screen [1448..1720, yA..yB] (272x296) */
  for (const ctx of [ca, ce]) {
    ctx.save();
    ctx.fillStyle = '#0D4CA0'; ctx.fillRect(1448, yA, 272, 296);
    ctx.fillStyle = '#38C8FF'; ctx.fillRect(1468, yA + 24, 232, 134);
    ctx.fillStyle = '#08264C'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '900 26px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('TOP UP KARTU', 1584, yA + 64);
    ctx.font = '800 22px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('JakLingko · E-Money', 1584, yA + 106);
    ctx.fillStyle = '#FFFFFF'; ctx.font = '700 18px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('FLAZZ · BRIZZI · TAPCASH', 1584, yA + 196);
    ctx.fillStyle = '#00E676'; ctx.fillRect(1504, yA + 224, 160, 44);
    ctx.fillStyle = '#062614'; ctx.font = '900 20px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('TEMPEL KARTU', 1584, yA + 246);
    ctx.restore();
  }
  const UV_KIOSK = uvOf(1448, yA, 272, 296);

  /* 7. Turnstile Green TAP-IN Reader [1720..2048, yA..yB] (328x296) */
  for (const ctx of [ca, ce]) {
    ctx.save();
    ctx.fillStyle = '#0D1722'; ctx.fillRect(1720, yA, 328, 296);
    ctx.fillStyle = '#00E676';
    ctx.beginPath(); ctx.arc(1884, yA + 106, 62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#082E18'; ctx.font = '900 40px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TAP', 1884, yA + 106);
    ctx.fillStyle = '#38B6FF'; ctx.font = '800 32px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('JakLingko', 1884, yA + 212);
    ctx.fillStyle = '#FFFFFF'; ctx.font = '700 20px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('TAP IN / TAP OUT', 1884, yA + 256);
    ctx.restore();
  }
  const UV_TAP = uvOf(1720, yA, 328, 296);

  /* 8. Diamond-Perforated Champagne Aluminum Panel [256..640, yB..2048] (384x296, NON-EMISSIVE!) */
  ca.save();
  ca.fillStyle = '#C4B7A4';
  ca.fillRect(256, yB, 384, 296);
  ca.strokeStyle = '#8C7E6C';
  ca.lineWidth = 3;
  for (let gx = 256; gx < 640; gx += 28) {
    for (let gy = yB; gy < 2048; gy += 28) {
      ca.beginPath();
      ca.moveTo(gx + 14, gy + 3); ca.lineTo(gx + 25, gy + 14);
      ca.lineTo(gx + 14, gy + 25); ca.lineTo(gx + 3, gy + 14);
      ca.closePath();
      ca.stroke();
      ca.fillStyle = ((gx + gy) / 28) % 3 === 0 ? '#746858' : '#D9CEC0';
      ca.fill();
    }
  }
  ca.restore();
  const UV_DIAMOND = uvOf(256, yB, 384, 296);

  /* 9. Rooftop Photovoltaic Solar Panel Array [640..1024, yB..2048] (384x296, NON-EMISSIVE!) */
  ca.save();
  ca.fillStyle = '#132642';
  ca.fillRect(640, yB, 384, 296);
  ca.strokeStyle = '#9BB4D0'; ca.lineWidth = 5;
  ca.strokeRect(644, yB + 4, 376, 288);
  /* Crisp solar cell grid & silver busbars */
  ca.strokeStyle = '#2A4E7E'; ca.lineWidth = 2;
  for (let gx = 640; gx < 1024; gx += 32) {
    ca.beginPath(); ca.moveTo(gx, yB); ca.lineTo(gx, 2048); ca.stroke();
  }
  for (let gy = yB; gy < 2048; gy += 37) {
    ca.beginPath(); ca.moveTo(640, gy); ca.lineTo(1024, gy); ca.stroke();
  }
  ca.strokeStyle = '#C4D4E6'; ca.lineWidth = 3;
  for (let gx = 640 + 96; gx < 1024; gx += 96) {
    ca.beginPath(); ca.moveTo(gx, yB); ca.lineTo(gx, 2048); ca.stroke();
  }
  ca.restore();
  const UV_SOLAR = uvOf(640, yB, 384, 296);

  /* 10. Retail / Coffee Tenant Booth Header [1024..1536, yB..yB+148] (512x148) */
  for (const ctx of [ca, ce]) {
    ctx.save();
    ctx.fillStyle = ctx === ce ? '#241810' : '#322218';
    ctx.fillRect(1024, yB, 512, 148);
    ctx.fillStyle = '#E09F3E'; ctx.fillRect(1024, yB, 512, 12);
    ctx.fillStyle = '#E09F3E'; ctx.fillRect(1024, yB + 136, 512, 12);
    ctx.fillStyle = '#FFF5E0'; ctx.font = '800 36px "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('KOPI & TENANT HALTE', 1280, yB + 60);
    ctx.fillStyle = '#F2B84B'; ctx.font = '700 22px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText('POINT COFFEE · MINIMARKET · JAKLINGKO', 1280, yB + 104);
    ctx.restore();
  }
  const UV_TENANT = uvOf(1024, yB, 512, 148);

  /* 11. Yellow-Black "HATI-HATI MELANGKAH / MIND THE GAP" Mat [1024..1536, yB+148..2048] (512x148, NON-EMISSIVE!) */
  ca.save();
  ca.fillStyle = '#F7C91C';
  ca.fillRect(1024, yB + 148, 512, 148);
  ca.fillStyle = '#15171A';
  for (let sx = 1024; sx < 1536; sx += 38) {
    ca.beginPath();
    ca.moveTo(sx, yB + 148); ca.lineTo(sx + 18, yB + 148);
    ca.lineTo(sx + 6, yB + 174); ca.lineTo(sx - 12, yB + 174);
    ca.closePath(); ca.fill();
  }
  ca.font = '900 34px "Helvetica Neue", Arial, sans-serif';
  ca.textAlign = 'center'; ca.textBaseline = 'middle';
  ca.fillText('HATI-HATI MELANGKAH', 1280, yB + 216);
  ca.font = '800 24px "Helvetica Neue", Arial, sans-serif';
  ca.fillText('PLEASE MIND THE GAP', 1280, yB + 262);
  ca.restore();
  const UV_GAPMAT = uvOf(1024, yB + 148, 512, 148);

  /* 12. Busway Road Asphalt Stencil ("BUSWAY · TRANSJAKARTA") [1536..2048, yB..2048] (512x296, NON-EMISSIVE!) */
  ca.save();
  ca.fillStyle = '#9C322C';
  ca.fillRect(1536, yB, 512, 296);
  ca.strokeStyle = '#F4F4F0'; ca.lineWidth = 10;
  ca.strokeRect(1552, yB + 16, 480, 264);
  ca.fillStyle = '#F7C91C';
  ca.fillRect(1552, yB + 16, 480, 26);
  ca.fillRect(1552, yB + 254, 480, 26);
  ca.fillStyle = '#FFFFFF';
  ca.textAlign = 'center'; ca.textBaseline = 'middle';
  ca.font = '900 72px "Helvetica Neue", Arial, sans-serif';
  ca.fillText('BUSWAY', 1792, yB + 124);
  ca.font = '800 36px "Helvetica Neue", Arial, sans-serif';
  ca.fillText('KHUSUS TRANSJAKARTA', 1792, yB + 196);
  ca.restore();
  const UV_BUSWAY = uvOf(1536, yB, 512, 296);

  function finalizeTextures() {
    const map = new THREE.CanvasTexture(caCan);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    map.needsUpdate = true;

    const emMap = new THREE.CanvasTexture(ceCan);
    emMap.colorSpace = THREE.SRGBColorSpace;
    emMap.anisotropy = 4;
    emMap.needsUpdate = true;
    return { map, emMap };
  }

  return {
    allocBanner, finalizeTextures,
    UV_TOTEM, UV_LOGO_BADGE, UV_MAP, UV_PIS, UV_PSD_HDR, UV_KIOSK,
    UV_TAP, UV_DIAMOND, UV_SOLAR, UV_TENANT, UV_GAPMAT, UV_BUSWAY,
  };
}

/* Helper: UV-mapped quad in local Matrix4 frame */
function addSignQuad(arr, w, h, lx, ly, lz, fr, uvRect, rotY = 0, rotX = 0) {
  const g = new THREE.PlaneGeometry(w, h).toNonIndexed();
  const [u0, v0, u1, v1] = uvRect;
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  }
  if (rotX) g.rotateX(rotX);
  if (rotY) g.rotateY(rotY);
  g.translate(lx, ly, lz);
  if (fr) g.applyMatrix4(fr);
  arr.push(g);
}

/* Helper: double-sided illuminated signboard with generous 4.5cm physical standoff (ZERO z-fighting!) */
function addSignBoard(HG, SG, boxFn, w, h, d, lx, ly, lz, fr, uvRect, colFrame = [0.14, 0.17, 0.22], doubleSided = true) {
  boxFn(HG, w, h, d, lx, ly, lz, fr, colFrame);
  const standOff = d * 0.5 + 0.045;
  addSignQuad(SG, w - 0.08, h - 0.08, lx, ly, lz + standOff, fr, uvRect, 0);
  if (doubleSided) {
    addSignQuad(SG, w - 0.08, h - 0.08, lx, ly, lz - standOff, fr, uvRect, Math.PI);
  }
}

/* Helper: Giant Circular Illuminated TransJakarta Swoosh Logo Medallion (Ø 1.8–2.2m) mounted on portal/roof! */
function addLogoMedallion(HG, SG, boxFn, size, lx, ly, lz, fr, uvLogo, rotY = 0) {
  const f2 = fr ? fr.clone() : new THREE.Matrix4();
  const loc = new THREE.Matrix4().compose(
    new THREE.Vector3(lx, ly, lz),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY),
    new THREE.Vector3(1, 1, 1)
  );
  f2.multiply(loc);
  /* Crisp royal-blue octagonal/square bezel + silver mounting bracket + double-sided logo face */
  boxFn(HG, size + 0.14, size + 0.14, 0.16, 0, 0, 0, f2, [0.06, 0.30, 0.72]);
  boxFn(HG, 0.16, 0.45, 0.14, 0, -size * 0.5 - 0.22, 0, f2, [0.22, 0.25, 0.30]);
  addSignQuad(SG, size, size, 0, 0, 0.125, f2, uvLogo, 0);
  addSignQuad(SG, size, size, 0, 0, -0.125, f2, uvLogo, Math.PI);
}

/* Helper: Authentic TransJakarta blue-white Totem Pylon */
function addTotemPylon(HG, SG, boxFn, x, y0, z, yaw, uvTotem) {
  const fr = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y0, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
    new THREE.Vector3(1, 1, 1)
  );
  /* Strictly disjoint plinth (0..0.24), body (0.26..3.06), cap (3.08..3.24) + 4.5cm face standoff! */
  boxFn(HG, 1.08, 0.24, 0.46, 0, 0.12, 0, fr, [0.20, 0.22, 0.26]);
  boxFn(HG, 0.92, 2.80, 0.22, 0, 1.66, 0, fr, [0.06, 0.28, 0.68]);
  boxFn(HG, 0.84, 0.16, 0.20, 0, 3.16, 0, fr, [0.10, 0.46, 0.86]);
  addSignQuad(SG, 0.84, 2.68, 0, 1.66, 0.155, fr, uvTotem, 0);
  addSignQuad(SG, 0.84, 2.68, 0, 1.66, -0.155, fr, uvTotem, Math.PI);
}

/* Helper: Angled White Thamrin Concrete Planter Box with Tropical Layered Shrub (from Bundaran HI & Monas photos!) */
function addPlanterBox(HG, boxFn, x, y0, z, yaw, scale = 1.0) {
  const fr = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y0, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
    new THREE.Vector3(scale, scale, scale)
  );
  /* Black-yellow hazard base + white concrete planter body + dark soil + layered tropical green bush */
  boxFn(HG, 1.48, 0.12, 0.74, 0, 0.06, 0, fr, [0.14, 0.15, 0.18]);
  boxFn(HG, 1.50, 0.05, 0.76, 0, 0.15, 0, fr, [0.92, 0.76, 0.12]);
  boxFn(HG, 1.38, 0.56, 0.66, 0, 0.46, 0, fr, [0.90, 0.90, 0.88]);
  boxFn(HG, 1.22, 0.06, 0.52, 0, 0.78, 0, fr, [0.28, 0.20, 0.14]);
  /* Multi-cluster organic tropical foliage (3 overlapping shaded canopies + bougainvillea bloom accent) */
  boxFn(HG, 0.66, 0.44, 0.54, -0.34, 1.04, 0.02, fr, [0.16, 0.44, 0.18], 0.14);
  boxFn(HG, 0.72, 0.52, 0.58, 0.04, 1.12, -0.02, fr, [0.20, 0.52, 0.22], -0.10);
  boxFn(HG, 0.62, 0.42, 0.50, 0.38, 1.02, 0.03, fr, [0.14, 0.38, 0.16], 0.18);
  boxFn(HG, 0.22, 0.16, 0.20, 0.14, 1.32, 0.10, fr, [0.84, 0.24, 0.52]); // tropical bougainvillea accent
}

/* Helper: Jakarta Orange-White Entry Safety Barrier & Traffic Cones (from Balai Kota photo!) */
function addEntrySafetyKit(HG, boxFn, x, y0, z, yaw) {
  const fr = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y0, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
    new THREE.Vector3(1, 1, 1)
  );
  /* Orange jersey barrier + white reflective stripe + 2 traffic cones */
  boxFn(HG, 1.15, 0.68, 0.44, 0, 0.34, 0, fr, [0.92, 0.36, 0.10]);
  boxFn(HG, 1.18, 0.12, 0.46, 0, 0.50, 0, fr, [0.95, 0.95, 0.94]);
  for (const cx of [-0.95, 0.95]) {
    boxFn(HG, 0.32, 0.06, 0.32, cx, 0.03, 0, fr, [0.14, 0.15, 0.18]);
    boxFn(HG, 0.20, 0.48, 0.20, cx, 0.30, 0, fr, [0.95, 0.38, 0.08]);
    boxFn(HG, 0.16, 0.10, 0.22, cx, 0.34, 0, fr, [0.96, 0.96, 0.96]);
  }
}

/* Helper: Rooftop Solar PV Panel Rack (tilted cleanly above roof top — ZERO coplanar contact!) */
function addSolarArray(HG, SG, boxFn, fr, startX, endX, yRoofTop, zOff, uvSolar) {
  const span = endX - startX;
  if (span < 6.0) return;
  const nMod = Math.min(8, Math.floor(span / 4.2));
  const step = span / nMod;
  for (let i = 0; i < nMod; i++) {
    const px = startX + (i + 0.5) * step;
    const modW = Math.min(3.3, step - 0.65);
    /* Aluminum rack pedestals + tilted dark PV module backing + crisp solar cell quad (+4.5cm above backing) */
    boxFn(HG, modW * 0.8, 0.18, 0.10, px, yRoofTop + 0.10, zOff - 0.55, fr, [0.68, 0.71, 0.75]);
    boxFn(HG, modW * 0.8, 0.36, 0.10, px, yRoofTop + 0.19, zOff + 0.55, fr, [0.68, 0.71, 0.75]);
    const pf = fr.clone().multiply(new THREE.Matrix4().compose(
      new THREE.Vector3(px, yRoofTop + 0.30, zOff),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.16, 0, 0)),
      new THREE.Vector3(1, 1, 1)
    ));
    boxFn(HG, modW, 0.06, 1.55, 0, 0, 0, pf, [0.12, 0.16, 0.24]);
    addSignQuad(SG, modW - 0.06, 1.48, 0, 0.065, 0, pf, uvSolar, 0, -Math.PI * 0.5);
  }
}

/* Helper: Rooftop HVAC Chiller / AC Outdoor Unit */
function addRoofHVAC(HG, boxFn, fr, lx, yRoofTop, lz) {
  boxFn(HG, 1.85, 0.12, 1.15, lx, yRoofTop + 0.07, lz, fr, [0.34, 0.37, 0.42]);
  boxFn(HG, 1.72, 0.72, 1.02, lx, yRoofTop + 0.50, lz, fr, [0.80, 0.82, 0.84]);
  boxFn(HG, 0.66, 0.08, 0.66, lx - 0.42, yRoofTop + 0.90, lz, fr, [0.20, 0.22, 0.26]); // fan grille 1
  boxFn(HG, 0.66, 0.08, 0.66, lx + 0.42, yRoofTop + 0.90, lz, fr, [0.20, 0.22, 0.26]); // fan grille 2
}

/* Helper: Stainless-steel JakLingko e-money turnstile bank + Top-Up Kiosk + Hanging PIS LED */
function addTurnstileAndKiosk(HG, SG, boxFn, fr, cx, cz, nLanes, atlas, deckId, halteIdx, eventsOut, roofLocalY) {
  const laneW = 0.88;
  const totalW = nLanes * laneW;
  const startX = cx - totalW * 0.5;
  const STS = [0.76, 0.78, 0.82];
  const DKG = [0.16, 0.19, 0.24];
  const GRN = [0.06, 0.88, 0.42];
  const worldPos = new THREE.Vector3();
  const dirZ = new THREE.Vector3(0, 0, 1).transformDirection(fr);

  for (let i = 0; i <= nLanes; i++) {
    const gx = startX + i * laneW;
    /* Disjoint cabinet (0.02..0.96), dark lid (0.98..1.06), glowing LED (1.08..1.14) */
    boxFn(HG, 0.22, 0.94, 1.24, gx, 0.49, cz, fr, STS);
    boxFn(HG, 0.24, 0.08, 1.28, gx, 1.02, cz, fr, DKG);
    boxFn(HG, 0.14, 0.06, 0.14, gx, 1.11, cz + 0.44, fr, GRN);
    addSignQuad(SG, 0.18, 0.26, gx, 1.10, cz + 0.20, fr, atlas.UV_TAP, 0, -Math.PI * 0.44);
    if (i < nLanes) {
      boxFn(HG, 0.46, 0.04, 0.04, gx + laneW * 0.42, 0.82, cz, fr, STS);
      worldPos.set(gx + laneW * 0.5, 0, cz).applyMatrix4(fr);
      eventsOut.gates.push({ x: worldPos.x, y: worldPos.y, z: worldPos.z, tx: dirZ.x, tz: dirZ.z, deckId, halteIdx });
    }
  }

  /* JakLingko E-Money Top-Up Kiosk Machine standing cleanly beside turnstile bank */
  const kx = startX - 0.85;
  boxFn(HG, 0.72, 1.88, 0.56, kx, 0.96, cz, fr, [0.08, 0.34, 0.76]);
  boxFn(HG, 0.76, 0.12, 0.60, kx, 1.97, cz, fr, [0.16, 0.58, 0.92]);
  addSignQuad(SG, 0.62, 0.82, kx, 1.32, cz + 0.33, fr, atlas.UV_KIOSK, 0);
  addSignQuad(SG, 0.62, 0.82, kx, 1.32, cz - 0.33, fr, atlas.UV_KIOSK, Math.PI);

  /* Overhead Hanging Digital PIS LED Bus Arrival Board suspended from ceiling! */
  const pisY = Math.max(2.35, roofLocalY - 0.45);
  boxFn(HG, 0.06, 0.42, 0.06, cx - 1.1, pisY + 0.42, cz, fr, DKG);
  boxFn(HG, 0.06, 0.42, 0.06, cx + 1.1, pisY + 0.42, cz, fr, DKG);
  addSignBoard(HG, SG, boxFn, 2.75, 0.68, 0.14, cx, pisY, cz, fr, atlas.UV_PIS, DKG, true);
}

/* Compute PCA principal axis & bounding extents along axis of a 2D polygon ring */
function ringPCA(ring, c) {
  let sxx = 0, szz = 0, sxz = 0;
  for (const [x, z] of ring) {
    const dx = x - c[0], dz = z - c[1];
    sxx += dx * dx; szz += dz * dz; sxz += dx * dz;
  }
  const th = 0.5 * Math.atan2(2 * sxz, sxx - szz);
  const ax = Math.cos(th), az = Math.sin(th);
  const bx = -az, bz = ax;
  let s0 = 1e9, s1 = -1e9, w0 = 1e9, w1 = -1e9;
  for (const [x, z] of ring) {
    const dx = x - c[0], dz = z - c[1];
    const s = dx * ax + dz * az, w = dx * bx + dz * bz;
    if (s < s0) s0 = s; if (s > s1) s1 = s;
    if (w < w0) w0 = w; if (w > w1) w1 = w;
  }
  return { th, ax, az, bx, bz, s0, s1, w0, w1, L: s1 - s0, W: w1 - w0, sc: (s0 + s1) * 0.5, wc: (w0 + w1) * 0.5 };
}

export function buildTransJakartaHaltes(ctx, deps) {
  const { HALTE_OSM, BUS_E, EDGES, ROADS, DRIVE, R, rr, colorize, areaR, centroid, inRing, orient, patch, rep, scene, toXZ } = ctx;
  const { RSH, rshGet, RSC, roadNear, HSTAND, STOPS } = deps;
  const _getRsh = rshGet || ((cx, cz) => RSH.get(cx + ',' + cz));

  /* 1. BIND & SORT BUS STOPS FOR ALL 30 OSM HALTS ON BUS_E & NEARBY ARTERIAL EDGES */
  {
    const bindEdgePool = BUS_E && BUS_E.length ? [...BUS_E] : [];
    if (EDGES) {
      for (let i = 0; i < EDGES.length; i++) {
        const e = EDGES[i];
        if (!e.bus && e.isArtery && !e.isToll) bindEdgePool.push(e);
      }
    }
    for (const h of HALTE_OSM) {
      const [hx, hz] = h.c;
      for (let ei = 0; ei < bindEdgePool.length; ei++) {
        const e = bindEdgePool[ei];
        const maxD = e.bus ? 24 : 18;
        let bd = maxD, bs = -1;
        const p = e.pl.p;
        for (let i = 0; i < p.length - 1; i++) {
          const ax = p[i][0], az = p[i][1], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, l2 = dx * dx + dz * dz || 1;
          const t = Math.max(0, Math.min(1, ((hx - ax) * dx + (hz - az) * dz) / l2));
          const d = Math.hypot(ax + dx * t - hx, az + dz * t - hz);
          if (d < bd) { bd = d; bs = e.pl.c[i] + Math.sqrt(l2) * t; }
        }
        if (bs >= 6 && bs <= e.pl.L - 6) (e.stops ||= []).push(bs);
      }
    }
    const allEdges = EDGES || BUS_E || [];
    for (let i = 0; i < allEdges.length; i++) {
      const st = allEdges[i].stops;
      if (!st || !st.length) continue;
      st.sort((a, b) => a - b);
      const dedup = [st[0]];
      for (let k = 1; k < st.length; k++) {
        if (st[k] - dedup[dedup.length - 1] > 22) dedup.push(st[k]);
      }
      allEdges[i].stops = dedup;
    }
  }

  /* 2. INITIALIZE EVENT ANCHOR REGISTRY */
  const halteEvents = { doors: [], gates: [], skydeck: [], attendants: [] };
  if (ctx.WORLD_ANCHORS) ctx.WORLD_ANCHORS.halteEvents = halteEvents;

  const HG = [], GG = [], SG = [];
  const atlas = createHalteSignAtlas();

  const HM = new THREE.Matrix4(), HQ = new THREE.Quaternion(), HP = new THREE.Vector3(), HS = new THREE.Vector3(1, 1, 1);
  const box = (arr, w, h, d, lx, ly, lz, fr, col, rx = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.deleteAttribute('uv');
    if (rx) g.rotateZ(rx);
    g.translate(lx, ly, lz);
    if (fr) g.applyMatrix4(fr);
    colorize(g, () => col);
    arr.push((g.index ? g.toNonIndexed() : g));
  };
  const putC = (g, col, arr = HG) => {
    g.deleteAttribute('uv');
    arr.push(colorize(g.index ? g.toNonIndexed() : g, () => col));
  };

  /* Color Palette calibrated from real Wikimedia Jakarta photos */
  const CON   = [0.64, 0.64, 0.62];
  const CRM   = [0.90, 0.88, 0.83];
  const DKG   = [0.19, 0.21, 0.25];
  const ALUM  = [0.78, 0.80, 0.83];
  const WH    = [0.94, 0.95, 0.95];
  const BLU   = [0.06, 0.32, 0.72];
  const SKYB  = [0.14, 0.62, 0.88];
  const YEL   = [0.94, 0.78, 0.14];
  const GLC   = [0.54, 0.72, 0.80];
  const GLPSD = [0.36, 0.48, 0.56];
  const CHAMP = [0.82, 0.72, 0.54];
  const TEAK  = [0.54, 0.35, 0.20];
  const TERRA = [0.68, 0.38, 0.24];
  const LEDW  = [0.99, 0.94, 0.78];
  const GRNB  = [0.12, 0.54, 0.28]; // green trash bin

  /* Footprint edge-clipping against nearby driving lanes */
  {
    const CLR = 0.25;
    const segsAt = (x, z) => {
      const o = [];
      const cx0 = Math.floor(x / RSC), cz0 = Math.floor(z / RSC);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        for (const s of _getRsh(cx0 + a, cz0 + b) || []) {
          if (s[6] <= 1 && DRIVE.has(ROADS[s[5]].r.c)) o.push(s);
        }
      }
      return o;
    };
    const LOG = [];
    for (let i = HALTE_OSM.length - 1; i >= 0; i--) {
      if (SKIP_GROUND_HALTE.has(HALTE_OSM[i].r?.id)) { HALTE_OSM.splice(i, 1); continue; }
      const h = HALTE_OSM[i], src = h.rings[0], A0 = Math.abs(areaR(src));
      let P = [];
      for (let k = 0; k < src.length; k++) {
        const a = src[k], b = src[(k + 1) % src.length];
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5));
        for (let q = 0; q < n; q++) P.push([a[0] + (b[0] - a[0]) * q / n, a[1] + (b[1] - a[1]) * q / n]);
      }
      let moved = 0;
      P = P.map(([x, z]) => {
        for (let it = 0; it < 4; it++) {
          let hit = false;
          for (const s of segsAt(x, z)) {
            const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
            const u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2));
            const qx = s[0] + dx * u, qz = s[1] + dz * u, d = Math.hypot(x - qx, z - qz), need = s[4] + CLR;
            if (d >= need) continue;
            let nx, nz;
            if (d > 1e-3) { nx = (x - qx) / d; nz = (z - qz) / d; }
            else { const l = Math.sqrt(l2); nx = dz / l; nz = -dx / l; if ((h.c[0] - qx) * nx + (h.c[1] - qz) * nz < 0) { nx = -nx; nz = -nz; } }
            x = qx + nx * need; z = qz + nz * need; hit = true; moved++;
          }
          if (!hit) break;
        }
        return [x, z];
      });
      for (let pass = 0; pass < 3; pass++) {
        P = P.filter((p, k) => {
          const a = P[(k + P.length - 1) % P.length], b = P[(k + 1) % P.length];
          const ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez);
          return l > 1e-6 && Math.abs((p[0] - a[0]) * ez - (p[1] - a[1]) * ex) / l > 0.12 && Math.hypot(p[0] - a[0], p[1] - a[1]) > 0.05;
        });
      }
      const A1 = P.length >= 3 ? Math.abs(areaR(P)) : 0;
      LOG.push([h.r.n, Math.round(A0), Math.round(A1), moved]);
      if (A1 < A0 * 0.6 || P.length < 3) continue;
      h.rings = orient([P]); h.c = centroid(h.rings[0]);
    }
    window.__halteClip = LOG;
  }

  /* 3. NON-OSM ROADSIDE SHELTERS & STANDALONE BRT HALTS (ZERO Z-FIGHTING + LOGOS + PLANTERS + TOTEMS!) */
  const BIG_RE = /Bundaran HI|Sarinah|Tosari|Dukuh Atas/i;
  for (const st of STOPS) {
    // Station-specific curbside stops have mapped approaches and a single
    // sign/shelter owner in gambir-street-links; don't emit a duplicate.
    if (st.gambirCurb) continue;
    // The museum parcel owns the wavy canopy at this mapped curb stop.
    // Keep the stop and its seats. The Monumen Nasional BRT island is separate.
    if (st.n === 'Museum Nasional' && Math.hypot(st.x+541, st.z+806.5)<1 &&
        ctx.REC?.b?.some(r => r.id === 'r9123397' && r.n === 'Museum Nasional Indonesia' && !r._skipOverlap)) {
      for (const dz of [-1.12,0,1.12]) ctx.WORLD_ANCHORS?.seats?.push({
        x:-541.45,y:.83,z:-806.5+dz,yaw:Math.PI/2,kind:'shelter',occ:-1
      });
      continue;
    }
    let fx, fz, tx, tz, nx, nz, y0, tj = !!st.e;
    if (tj) {
      const e = st.e; let bs = 0, bd = 1e9;
      for (let s = 0; s <= e.pl.L; s += 1) { const [x, z] = e.pl.at(s), d = Math.hypot(x - st.x, z - st.z); if (d < bd) { bd = d; bs = s; } }
      const [x, z, ttx, ttz] = e.pl.at(bs); tx = ttx; tz = ttz; nx = tz; nz = -tx;
      const sd = ((st.x - x) * nx + (st.z - z) * nz) >= 0 ? 1 : -1; nx *= sd; nz *= sd;
      const o = e.r.w / 2 + 1.95; fx = x + nx * o; fz = z + nz * o; y0 = e.rd.y0;
    } else {
      let s = null, sbd = 14;
      const cx0 = Math.floor(st.x / RSC), cz0 = Math.floor(st.z / RSC);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        for (const q of _getRsh(cx0 + a, cz0 + b) || []) {
          if (q[6] > 1) continue;
          const dx = q[2] - q[0], dz = q[3] - q[1], l2 = dx * dx + dz * dz || 1;
          const u = Math.max(0, Math.min(1, ((st.x - q[0]) * dx + (st.z - q[1]) * dz) / l2));
          const d = Math.hypot(q[0] + dx * u - st.x, q[1] + dz * u - st.z) - q[4];
          if (d < sbd) { sbd = d; s = q; }
        }
      }
      if (!s) continue;
      const dx = s[2] - s[0], dz = s[3] - s[1], l = Math.hypot(dx, dz) || 1; tx = dx / l; tz = dz / l;
      const u = Math.max(0, Math.min(1, ((st.x - s[0]) * dx + (st.z - s[1]) * dz) / (l * l)));
      const x = s[0] + dx * u, z = s[1] + dz * u; nx = tz; nz = -tx;
      const sd = ((st.x - x) * nx + (st.z - z) * nz) >= 0 ? 1 : -1; nx *= sd; nz *= sd;
      let ok = false;
      for (let o = s[4] + 1.6; o < s[4] + 4.5 && !ok; o += 0.7) {
        fx = x + nx * o; fz = z + nz * o; ok = true;
        for (const a of [-3.3, 0, 3.3]) for (const b of [-1.15, 0, 1.35]) {
          if (roadNear(fx + tx * a + nx * b, fz + tz * a + nz * b, -1, 0.05)) ok = false;
        }
      }
      if (!ok) continue;
      y0 = 0.205;
    }
    tx = nz; tz = -nx;
    HQ.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(tx, 0, tz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)));
    HP.set(fx, y0, fz); let F = HM.clone().compose(HP, HQ, HS);

    /* Non-BRT roadside shelter (Metrotrans / JakLingko stop): strictly disjoint geometry + Totem + Planter!
       Hindari kolisi dengan tangga/lift pendaratan JPO (geser sepanjang trotoar atau lewati bila tumpang-tindih JPO!) */
    if (!tj) {
      const _jpoC = ctx.JPO_CLEAR || [];
      const nearAnyJpo = (px, pz, rad = 11.5) => {
        const r2 = rad * rad;
        for (let ji = 0; ji < _jpoC.length; ji++) {
          const a = _jpoC[ji][0], b = _jpoC[ji][1];
          const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
          const u = Math.max(-0.22, Math.min(1.22, ((px - a[0]) * dx + (pz - a[1]) * dz) / l2));
          const ex = a[0] + dx * u - px, ez = a[1] + dz * u - pz;
          if (ex * ex + ez * ez < r2) return true;
        }
        return false;
      };
      if (nearAnyJpo(fx, fz, 11.5)) {
        let shifted = false;
        for (const ds of [16, -16, 22, -22]) {
          const sx2 = fx + tx * ds, sz2 = fz + tz * ds;
          if (!nearAnyJpo(sx2, sz2, 11.5) && !roadNear(sx2, sz2, -1, 0.45)) {
            fx = sx2; fz = sz2;
            HP.set(fx, y0, fz); F = HM.clone().compose(HP, HQ, HS);
            shifted = true; break;
          }
        }
        if (!shifted) continue;
      }
      box(HG, 6.2, 0.16, 2.2, 0, 0.08, 0, F, CON);
      box(HG, 6.0, 0.03, 0.28, 0, 0.19, -0.90, F, YEL); // +1.5cm clear above slab
      box(HG, 6.6, 0.16, 2.42, 0, 2.74, 0.12, F, WH);
      box(HG, 6.66, 0.28, 0.14, 0, 2.74, -1.24, F, BLU); // strictly outside roof z = -1.09!
      /* Mini TJ logo badge on roof front fascia */
      addSignQuad(SG, 1.30, 0.24, 0, 2.74, -1.355, F, atlas.UV_TENANT, Math.PI);
      box(GG, 5.6, 2.04, 0.05, 0, 1.42, 1.02, F, GLC);
      for (const lx of [-2.85, 0, 2.85]) box(HG, 0.11, 2.48, 0.11, lx, 1.42, 0.96, F, DKG);
      box(HG, 3.6, 0.07, 0.46, 0, 0.56, 0.66, F, ALUM);
      box(HG, 3.6, 0.32, 0.06, 0, 0.78, 0.86, F, BLU);
      addSignQuad(SG, 1.25, 0.96, 1.85, 1.56, 0.90, F, atlas.UV_MAP, Math.PI);
      /* Green roadside bin + Blue-White Totem Pylon + Planter Box */
      box(HG, 0.36, 0.62, 0.34, -2.45, 0.48, 0.62, F, GRNB);
      addTotemPylon(HG, SG, box, fx - tx * 3.85 + nx * 0.1, y0, fz - tz * 3.85 + nz * 0.1, Math.atan2(-tz, tx), atlas.UV_TOTEM);
      if (!roadNear(fx + tx * 4.0 + nx * 0.15, fz + tz * 4.0 + nz * 0.15, -1, 0.20)) {
        addPlanterBox(HG, box, fx + tx * 4.0 + nx * 0.15, y0, fz + tz * 4.0 + nz * 0.15, Math.atan2(-tz, tx), 0.82);
      }
      if (ctx.WORLD_ANCHORS) {
        const sYaw = Math.atan2(nz, -nx);
        for (const uS of [-1.05, 0, 1.05]) {
          ctx.WORLD_ANCHORS.seats.push({ x: fx + tx * uS + nx * 0.64, y: y0 + 0.18, z: fz + tz * uS + nz * 0.64, yaw: sYaw, kind: 'shelter', occ: -1 });
        }
      }
      /* Zero independent static HSTAND crowd statues — real unified PEDS arrive via sidewalks & sit/board organically! */
      continue;
    }

    if (HALTE_OSM.some(h => Math.hypot(h.c[0] - st.x, h.c[1] - st.z) < 55)) continue;
    /* Never spawn a generic procedural blue BRT fallback shelter on top of a bespoke `own: true` Halte (e.g. Halte Galunggung w1214088254)! */
    if (Math.hypot(st.x - (-454.0), st.z - 2297.8) < 72 || /galunggung|dukuh atas 2/i.test(st.n || '')) continue;

    /* Standalone non-OSM BRT halte (median island) — strictly disjoint roof/fascia + Logo Medallion + PIS + Solar! */
    const big = BIG_RE.test(st.n || ''), L = big ? 34 : 26, PH = 1.0;
    {
      const ri = ROADS.indexOf(st.e.rd), o0 = st.e.r.w / 2 + 1.95, bx0 = fx - nx * o0, bz0 = fz - nz * o0;
      let done = false;
      for (const zs of [1, 0.64]) {
        const o = st.e.r.w / 2 + 0.3 + 2.3 * zs, cx = bx0 + nx * o, cz = bz0 + nz * o;
        let clash = false;
        for (let a = -L / 2 - 1; a <= L / 2 + 1 && !clash; a += 3) {
          for (const b of [-2.3 * zs, 0, 2.3 * zs]) {
            if (roadNear(cx + tx * a + nx * b, cz + tz * a + nz * b, ri, 0.0)) { clash = true; break; }
          }
        }
        if (!clash) { fx = cx; fz = cz; HP.set(fx, y0, fz); HS.set(1, 1, zs); F = HM.clone().compose(HP, HQ, HS); HS.set(1, 1, 1); done = true; break; }
      }
      if (!done) continue;
    }
    const meta = resolveHalteMeta({ n: st.n || 'TransJakarta' });
    const uvSign = atlas.allocBanner(meta);
    box(HG, L, PH, 3.5, 0, PH * 0.5, 0, F, CON);
    box(HG, L - 0.3, 0.03, 0.35, 0, PH + 0.03, -1.52, F, YEL); // +1.5cm clear above deck
    for (let lx = -L / 2 + 1; lx <= L / 2 - 1; lx += 4.2) {
      for (const lz of [-1.58, 1.58]) box(HG, 0.18, 2.86, 0.18, lx, PH + 1.45, lz, F, BLU);
    }
    box(GG, L - 0.5, 2.30, 0.05, 0, PH + 1.22, 1.62, F, GLC);
    for (let lx = -L / 2 + 2.4; lx < L / 2 - 2; lx += 5.4) {
      box(GG, 2.45, 2.30, 0.05, lx + 1.25, PH + 1.22, -1.62, F, GLC);
      box(GG, 1.10, 2.12, 0.04, lx - 0.58, PH + 1.12, -1.48, F, GLPSD);
      box(GG, 1.10, 2.12, 0.04, lx + 0.58, PH + 1.12, -1.48, F, GLPSD);
      addSignQuad(SG, 2.3, 0.34, lx, PH + 2.58, -1.72, F, atlas.UV_PSD_HDR, Math.PI);
      /* Yellow-black Mind-The-Gap mat inside each boarding door */
      addSignQuad(SG, 2.2, 0.52, lx, PH + 0.045, -1.24, F, atlas.UV_GAPMAT, 0, -Math.PI * 0.5);
    }
    /* Strictly disjoint roof slab (z ∈ [-2.35, +2.35]) + outer blue fascia beams (z = ±2.48, ZERO overlap!) */
    const roofY = PH + 3.05;
    box(HG, L + 2.1, 0.26, 4.70, 0, roofY, 0, F, ALUM);
    for (const lz of [-2.48, 2.48]) box(HG, L + 2.25, 0.36, 0.14, 0, roofY - 0.04, lz, F, BLU);
    /* Standing-seam roof ribs + Solar array + HVAC on top */
    for (let rx = -L * 0.45; rx <= L * 0.45; rx += 3.2) box(HG, 0.10, 0.08, 4.55, rx, roofY + 0.19, 0, F, DKG);
    addSolarArray(HG, SG, box, F, -L * 0.34, L * 0.34, roofY + 0.16, 0.4, atlas.UV_SOLAR);
    addRoofHVAC(HG, box, F, -L * 0.42, roofY + 0.15, 0);
    /* Large illuminated station nameboard + Circular TJ Logo Medallion at entry gable! */
    addSignBoard(HG, SG, box, Math.min(11.5, L * 0.46), 1.38, 0.18, 0, roofY + 0.96, -2.42, F, uvSign, BLU, true);
    addLogoMedallion(HG, SG, box, 1.55, L * 0.5 + 0.45, roofY + 0.85, 0, F, atlas.UV_LOGO_BADGE, Math.PI * 0.5);
    /* Benches + Hanging PIS + Trash bin + Totem */
    box(HG, 4.2, 0.08, 0.50, 0, PH + 0.48, 0.95, F, ALUM);
    box(HG, 0.40, 0.66, 0.38, -2.8, PH + 0.36, 0.95, F, GRNB);
    addSignBoard(HG, SG, box, 2.5, 0.62, 0.14, 0, PH + 2.56, 0, F, atlas.UV_PIS, DKG, true);
    addTotemPylon(HG, SG, box, fx + tx * (L * 0.5 + 1.4), y0, fz + tz * (L * 0.5 + 1.4), Math.atan2(-tz, tx), atlas.UV_TOTEM);
    let deckId = -1;
    if (ctx.WORLD_ANCHORS) {
      deckId = ctx.WORLD_ANCHORS.halteDecks.length;
      ctx.WORLD_ANCHORS.halteDecks.push({ kind: 'obb', cx: fx, cz: fz, tx, tz, nx, nz, hl: L / 2 - 1.3, hw: 1.10, y: y0 + PH });
      const sYaw = Math.atan2(nz, -nx) + Math.PI;
      for (const uS of [-1.4, 0, 1.4]) {
        ctx.WORLD_ANCHORS.seats.push({ x: fx + tx * uS + nx * 0.85, y: y0 + PH, z: fz + tz * uS + nz * 0.85, yaw: sYaw, kind: 'halte', occ: -1 });
      }
      for (let lx = -L / 2 + 4.5; lx <= L / 2 - 4.5; lx += 6.5) {
        halteEvents.doors.push({ x: fx + tx * lx - nx * 0.95, y: y0 + PH, z: fz + tz * lx - nz * 0.95, outX: -nx, outZ: -nz, deckId, halteIdx: -1 });
      }
    }
    /* Zero independent static HSTAND halte commuters — unified PEDS walk up ramps, tap in, and board real buses! */
  }

  /* 4. ALL 30 OSM TRANSJAKARTA HALTS & TERMINALS — ZERO Z-FIGHTING + RICH LOGOS & ENVIRONMENTAL DETAILS */
  const offR = (ring, d) => ring.map((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length];
    let e1x = p[0] - a[0], e1z = p[1] - a[1], e2x = b[0] - p[0], e2z = b[1] - p[1];
    const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1;
    const n1x = e1z / l1, n1z = -e1x / l1, n2x = e2z / l2, n2z = -e2x / l2;
    let mx = n1x + n2x, mz = n1z + n2z; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = Math.min(3, 1 / Math.max(0.33, mx * n1x + mz * n1z));
    return [p[0] + mx * d * k, p[1] + mz * d * k];
  });

  const laneAt = (x, z) => {
    const cx0 = Math.floor(x / RSC), cz0 = Math.floor(z / RSC);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      for (const s of _getRsh(cx0 + a, cz0 + b) || []) {
        if (s[6] > 1 || !DRIVE.has(ROADS[s[5]].r.c)) continue;
        const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2));
        if (Math.hypot(s[0] + dx * u - x, s[1] + dz * u - z) < s[4] + 0.9) return s;
      }
    }
    return null;
  };

  /* Helper: accurately detect elevated roads / flyover ramps using rd.yfn(s) too! */
  const nearElevatedRoad = (x, z) => {
    for (let i = 0; i < ROADS.length; i++) {
      const rd = ROADS[i];
      const hasElev = (rd.y0 || 0) >= 2.0 || (rd.r.y > 0) || !!rd.yfn;
      if (!hasElev) continue;
      const p = rd.pl.p;
      for (let j = 0; j < p.length - 1; j++) {
        const ax = p[j][0], az = p[j][1], dx = p[j + 1][0] - ax, dz = p[j + 1][1] - az, l2 = dx * dx + dz * dz || 1;
        const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
        if (Math.hypot(ax + dx * u - x, az + dz * u - z) < (rd.r.w || 10) * 0.5 + 4.5) {
          const sDist = rd.pl.c[j] + Math.sqrt(l2) * u;
          const ey = typeof rd.yfn === 'function' ? rd.yfn(sDist) : (rd.y0 || 0);
          if (ey > 2.2) return true;
        }
      }
    }
    return false;
  };

  let signCount = 0;
  for (let hi = 0; hi < HALTE_OSM.length; hi++) {
    const { r, rings, c } = HALTE_OSM[hi];
    // DAMRI is an at-grade coach shelter, not a blue BRT platform.
    // Its ground deck and open seating are built in gambir-public-realm.js.
    if (r.id==='w201183535') {
      ctx.WORLD_ANCHORS?.halteDecks.push({kind:'poly',ring:rings[0],y:.36});
      continue;
    }
    /* Halte Juanda has its own two-level build in landmarks/juanda-halte.js */
    if (r.id === JUANDA_HALTE_ID) continue;
    /* Halte Pecenongan spans the canal, built in landmarks/pecenongan-halte.js; passengers still need its floor and doors. */
    if (r.id === PECENONGAN_HALTE_ID) {
      for (const { p, ring, gate, access } of PECENONGAN_FLOORS) {
        const deckId = ctx.WORLD_ANCHORS ? ctx.WORLD_ANCHORS.halteDecks.push({ kind: 'poly', ring, access, y: PECENONGAN_DECK }) - 1 : -1;
        halteEvents.gates.push({ x: gate[0], y: PECENONGAN_DECK, z: gate[1], tx: Math.cos(p.a), tz: Math.sin(p.a), deckId, halteIdx: hi });
        for (const d of pecenonganDoors()) if (d.p === p) halteEvents.doors.push({ x: d.ix, y: PECENONGAN_DECK, z: d.iz, outX: d.outX, outZ: d.outZ, deckId, halteIdx: hi });
      }
      continue;
    }
    const ring = rings[0];
    const meta = resolveHalteMeta(r);
    const uvSign = atlas.allocBanner(meta);
    if (r.id === HI_HALTE || r.id === SARINAH_HALTE) {
      const build = r.id === HI_HALTE ? buildHiHalte : buildSarinahHalte;
      signCount += build(ctx, { HG, GG, SG, box, putC, addSignQuad, addSignBoard,
        addTurnstileAndKiosk, atlas, uvSign, halteEvents, hi });
      continue;
    }
    const arch = meta.arch;
    const isElevK13 = meta.corr && meta.corr[0] === '13' && c[0] < 240 && c[1] > 5500;
    const PH = 1.0, y0 = isElevK13 ? 22.40 : 0.4, top = y0 + PH;
    const pca = ringPCA(ring, c);
    const shp = (rg) => new THREE.Shape(rg.map(([x, z]) => new THREE.Vector2(x, -z)));

    /* STRICTLY DISJOINT extrusion helper: yBot -> yTop (never overlaps adjacent band!) */
    const extBand = (yBot, yTop, col, d = 0, arr = HG) => {
      const h = Math.max(0.04, yTop - yBot);
      const g = new THREE.ExtrudeGeometry(shp(d ? offR(ring, d) : ring), { depth: h, bevelEnabled: false });
      g.rotateX(-Math.PI / 2); g.translate(0, yBot, 0); g.deleteAttribute('uv');
      arr.push(colorize(g.index ? g.toNonIndexed() : g, () => col));
    };

    const innerRing = offR(ring, -0.75);
    let deckId = -1;
    if (ctx.WORLD_ANCHORS) {
      deckId = ctx.WORLD_ANCHORS.halteDecks.length;
      ctx.WORLD_ANCHORS.halteDecks.push({ kind: 'poly', ring: innerRing, y: top });
    }

    const pcaOrigin = new THREE.Vector3(c[0] + pca.ax * pca.sc + pca.bx * pca.wc, top, c[1] + pca.az * pca.sc + pca.bz * pca.wc);
    const pcaFrame = new THREE.Matrix4().compose(
      pcaOrigin,
      new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
        new THREE.Vector3(pca.ax, 0, pca.az),
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(pca.bx, 0, pca.bz)
      )),
      new THREE.Vector3(1, 1, 1)
    );

    /* Concrete platform deck [y0 .. top] */
    const deckCol = (arch === 'balaikota' || arch === 'grogol') ? CRM : CON;
    extBand(y0, top, deckCol, 0);

    /* Perimeter columns, boarding PSD doors, Mind-The-Gap mats, indoor AC units, guardrails & busway stencils */
    const roofY = top + (arch === 'balaikota' ? 3.25 : arch === 'monas' ? 3.35 : 3.05);
    const colH = roofY - top - 0.16; // stops cleanly below roof soffit!
    const colColor = arch === 'corridor' ? BLU : (arch === 'thamrin' || arch === 'bundaran_senayan' ? WH : DKG);
    const busSides = [];

    for (let k = 0; k < ring.length; k++) {
      const a = ring[k], b = ring[(k + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 0.6) continue;
      const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = uz, nz = -ux;
      const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
      const busLane = l > 4.2 ? laneAt(mx + nx * 1.6, mz + nz * 1.6) : null;
      const isBusSide = !!busLane;
      const F = new THREE.Matrix4().compose(
        new THREE.Vector3(mx - nx * 0.16, top, mz - nz * 0.16),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-uz, ux)),
        new THREE.Vector3(1, 1, 1)
      );

      /* Structural columns strictly from top+0.02 to top+colH */
      const nP = Math.max(1, Math.round(l / 4.8));
      for (let q = 0; q <= nP; q++) {
        const px = -l / 2 + l * q / nP;
        if (arch === 'wing') {
          const cy = new THREE.CylinderGeometry(0.14, 0.14, colH, 8).translate(px, 0.02 + colH * 0.5, 0);
          cy.applyMatrix4(F); putC(cy, DKG);
        } else {
          box(HG, 0.18, colH, 0.18, px, 0.02 + colH * 0.5, 0, F, colColor);
        }
      }
      box(HG, l - 0.12, 0.14, 0.14, 0, 2.48, 0, F, colColor);

      if (isBusSide) {
        busSides.push({ mx, mz, ux, uz, nx, nz, l, F });
        /* Tactile yellow safety strip strictly elevated +1.5cm ABOVE platform floor (ZERO floor z-fighting!) */
        box(HG, l - 0.4, 0.032, 0.40, 0, 0.032, 0.08, F, YEL);
        box(HG, l - 0.3, 0.10, 0.08, 0, -0.08, 0.24, F, DKG);

        /* Bold BUSWAY TRANSJAKARTA pavement stencil strictly +4.5cm above actual adjacent busway asphalt (local -Z = outward toward busway lane!) */
        if (l >= 14 && busLane[6] < 1.2 && !nearElevatedRoad(mx + nx * 2.4, mz + nz * 2.4)) {
          const roadY = busLane[6] + 0.045 - top;
          addSignQuad(SG, Math.min(8.6, l * 0.45), 2.35, 0, roadY, -2.55, F, atlas.UV_BUSWAY, 0, -Math.PI * 0.5);
        }

        const nD = Math.max(1, Math.min(8, Math.floor((l - 1.2) / 6.8)));
        const sp = l / nD;
        for (let q = 0; q < nD; q++) {
          const x0 = -l / 2 + q * sp, dc = x0 + sp * 0.5;
          const gw = (sp - 2.45) * 0.5;
          if (gw > 0.35) {
            for (const gx of [x0 + gw * 0.5, x0 + sp - gw * 0.5]) {
              if (arch === 'balaikota') {
                box(HG, gw - 0.10, 1.04, 0.12, gx, 0.54, 0, F, CRM);
                for (let lv = -gw * 0.38; lv <= gw * 0.38; lv += 0.24) {
                  box(HG, 0.06, 1.34, 0.08, gx + lv, 1.76, 0, F, TEAK);
                }
              } else if (arch === 'wing' || arch === 'grogol') {
                box(HG, gw - 0.10, 1.12, 0.12, gx, 0.58, 0, F, CRM);
                box(GG, gw - 0.16, 1.08, 0.05, gx, 1.74, 0, F, GLC);
              } else if (arch === 'corridor' && q % 2 === 1) {
                box(HG, gw - 0.12, 2.30, 0.08, gx, 1.20, 0, F, [0.58, 0.62, 0.66]);
                for (let ly = 0.28; ly <= 2.24; ly += 0.24) box(HG, gw - 0.16, 0.055, 0.14, gx, ly, 0.05, F, ALUM);
              } else {
                box(GG, gw - 0.10, 2.32, 0.05, gx, 1.20, 0, F, GLC);
              }
            }
          }
          /* Twin PSD sliding glass doors + aluminum header + illuminated bay sign (4.5cm standoff) */
          box(GG, 1.10, 2.12, 0.05, dc - 0.58, 1.12, 0.14, F, GLPSD);
          box(GG, 1.10, 2.12, 0.05, dc + 0.58, 1.12, 0.14, F, GLPSD);
          box(HG, 2.46, 0.10, 0.14, dc, 2.24, 0.14, F, ALUM);
          box(HG, 2.52, 0.34, 0.10, dc, 2.66, 0.08, F, DKG);
          addSignQuad(SG, 2.44, 0.28, dc, 2.66, 0.175, F, atlas.UV_PSD_HDR, 0);

          /* Authentic interior boarding details (local +Z = inward onto platform deck!):
             1. Yellow-black "HATI-HATI MELANGKAH / MIND THE GAP" floor mat (+4.5cm above floor, inward at +0.52)
             2. Stainless-steel queue guardrail flanking doorway
             3. Wall-mounted white split-AC indoor unit above every 2nd door
             4. Green/yellow trash bin beside doorway */
          addSignQuad(SG, 2.24, 0.56, dc, 0.05, 0.52, F, atlas.UV_GAPMAT, 0, -Math.PI * 0.5);
          for (const sdRail of [-1.42, 1.42]) {
            box(HG, 0.05, 0.88, 0.05, dc + sdRail, 0.46, 0.58, F, ALUM);
            box(HG, 0.05, 0.88, 0.05, dc + sdRail, 0.46, 1.18, F, ALUM);
            box(HG, 0.05, 0.05, 0.64, dc + sdRail, 0.88, 0.88, F, ALUM);
          }
          if (q % 2 === 0) {
            box(HG, 1.05, 0.28, 0.22, dc, 2.58, 0.28, F, WH); // indoor split-AC unit
            box(HG, 0.38, 0.64, 0.36, dc + 1.85, 0.34, 0.64, F, q % 4 === 0 ? GRNB : YEL); // trash bin
          }

          const wx = mx + ux * dc - nx * 1.15;
          const wz = mz + uz * dc - nz * 1.15;
          if (inRing(wx, wz, innerRing)) {
            halteEvents.doors.push({ x: wx, y: top, z: wz, outX: nx, outZ: nz, deckId, halteIdx: hi });
          }
        }

        /* Corridor classic stations get iconic blue TransJakarta nameboards right between bays */
        if (arch === 'corridor' && l >= 12) {
          const signW = Math.min(7.8, l * 0.38);
          addSignBoard(HG, SG, box, signW, 0.96, 0.14, 0, 1.92, 0.22, F, uvSign, BLU, false);
          signCount++;
        }
      } else {
        if (arch === 'monas' && l < 18) {
          box(HG, l - 0.2, 2.42, 0.10, 0, 1.24, 0, F, ALUM);
          for (let ly = 0.28; ly <= 2.34; ly += 0.24) box(HG, l - 0.3, 0.055, 0.16, 0, ly, 0.06, F, DKG);
        } else if (arch === 'balaikota') {
          box(HG, l - 0.2, 1.04, 0.14, 0, 0.54, 0, F, CRM);
          for (let lx = -l * 0.46; lx <= l * 0.46; lx += 0.32) box(HG, 0.07, 1.40, 0.09, lx, 1.78, 0, F, TEAK);
        } else {
          box(GG, l - 0.3, 2.32, 0.05, 0, 1.20, 0, F, GLC);
        }
      }
    }

    /* ==================== EDGE-ANCHORED SIGNAGE HELPER (ZERO FLOATING / ZERO HIGHWAY-SPANNING SIGNS) ==================== */
    const signLen = Math.min(14.5, Math.max(6.4, pca.L * 0.26));
    const mountEdgeSigns = (yLocal, hSign, maxW = signLen, maxEdges = 2, outOff = 0.78) => {
      const sorted = [...busSides]
        .filter(sd => sd.l >= 4.5 && !nearElevatedRoad(sd.mx, sd.mz) && !roadNear(sd.mx, sd.mz, -1, -0.35))
        .sort((a, b) => b.l - a.l);
      let placed = 0;
      for (const sd of sorted) {
        if (placed >= maxEdges) break;
        const w = Math.min(maxW, sd.l * 0.70);
        addSignBoard(HG, SG, box, w, hSign, 0.20, 0, yLocal, outOff, sd.F, uvSign, BLU, true);
        signCount++;
        placed++;
      }
      if (placed === 0) {
        let bestEdge = null;
        for (let k = 0; k < ring.length; k++) {
          const a = ring[k], b = ring[(k + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const mx = (a[0] + b[0]) * 0.5, mz = (a[1] + b[1]) * 0.5;
          if (l >= 5 && !nearElevatedRoad(mx, mz) && !roadNear(mx, mz, -1, -0.35) && (!bestEdge || l > bestEdge.l)) {
            const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
            bestEdge = { l, F: new THREE.Matrix4().compose(new THREE.Vector3(mx, top, mz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-uz, ux)), new THREE.Vector3(1, 1, 1)) };
          }
        }
        if (bestEdge) {
          addSignBoard(HG, SG, box, Math.min(maxW, bestEdge.l * 0.65), hSign, 0.20, 0, yLocal, 0.28, bestEdge.F, uvSign, BLU, true);
          signCount++;
        }
      }
    };

    /* ==================== OVERHEAD JPO SKYBRIDGE CROSSING DETECTOR (ZERO ROOF CLASH + TOD TRANSFER VESTIBULE!) ==================== */
    let jpoCross = null;
    {
      const jSegs = ctx.JPOSEG || [];
      let sxJ = 0, szJ = 0, syJ = 0, cntJ = 0;
      for (let ji = 0; ji < jSegs.length; ji++) {
        const [ja, jb, jya, jyb] = jSegs[ji];
        for (let t = 0; t <= 1.001; t += 0.125) {
          const px = ja[0] + (jb[0] - ja[0]) * t, pz = ja[1] + (jb[1] - ja[1]) * t;
          if (inRing(px, pz, ring)) {
            sxJ += px; szJ += pz; syJ += jya + (jyb - jya) * t; cntJ++;
          }
        }
      }
      if (cntJ > 0) {
        const jx = sxJ / cntJ, jz = szJ / cntJ, deckY = syJ / cntJ;
        const localX = (jx - pcaOrigin.x) * pca.ax + (jz - pcaOrigin.z) * pca.az;
        jpoCross = { x: jx, z: jz, deckY, localX };
      }
    }

    /* ==================== ARCHETYPE-SPECIFIC SUPERSTRUCTURES (100% DISJOINT BANDS, ZERO Z-FIGHTING!) ==================== */
    let roofTopLocal = roofY - top + 0.65;
    let roofWorldTop = roofY + 0.65;

    if (arch === 'cruise_south' || arch === 'cruise_north') {
      /* ===== ICONIC CRUISE-SHIP 2-STORY REVITALISASI (Tosari and unnamed-ID fallback; not w1226072557):
         ALL vertical layers strictly separated by >= 0.02m — ZERO coplanar CHAMP/TEAK flicker! ===== */
      const isSouth = arch === 'cruise_south';
      const bowSign = isSouth ? (pca.az >= 0 ? 1 : -1) : (pca.az >= 0 ? -1 : 1);
      const bowExt = bowSign > 0 ? pca.s1 : pca.s0;
      const bowX = c[0] + pca.ax * (bowExt - bowSign * 4.8);
      const bowZ = c[1] + pca.az * (bowExt - bowSign * 4.8);
      const bowRad = isSouth ? 7.3 : 6.4;

      /* Strictly disjoint Level 2 deck bands:
         Band 1 (WH hull belly): [roofY - 0.14 .. roofY + 0.28]
         Band 2 (CHAMP rim):     [roofY + 0.30 .. roofY + 0.54]
         Band 3 (TEAK deck):     [roofY + 0.56 .. roofY + 0.68] -> deckTop = roofY + 0.68! */
      extBand(roofY - 0.14, roofY + 0.28, WH, 0.68);
      extBand(roofY + 0.30, roofY + 0.54, CHAMP, 0.94);
      extBand(roofY + 0.56, roofY + 0.68, TEAK, 0.38);
      const deckY = roofY + 0.68;

      /* Slim diamond-perforated champagne vaulted arch piers nested cleanly below hull belly */
      const nArch = Math.max(4, Math.min(10, Math.floor(pca.L / 15)));
      for (let ai = 0; ai < nArch; ai++) {
        const lx = -pca.L * 0.40 + (pca.L * 0.80) * ((ai + 0.5) / nArch);
        for (const sd of [-1, 1]) {
          const lz = sd * (pca.W * 0.44 + 0.16);
          box(HG, 3.6, 0.68, 0.18, lx, roofY - 0.52 - top, lz, pcaFrame, CHAMP);
          box(HG, 0.78, colH * 0.86, 0.18, lx - 1.95, colH * 0.44, lz, pcaFrame, CHAMP, 0.20);
          box(HG, 0.78, colH * 0.86, 0.18, lx + 1.95, colH * 0.44, lz, pcaFrame, CHAMP, -0.20);
          /* Diamond-perforated panel strictly smaller than backing box & 4.5cm proud -> ZERO overlap/z-fight! */
          addSignQuad(SG, 3.44, 0.60, lx, roofY - 0.52 - top, lz + sd * 0.135, pcaFrame, atlas.UV_DIAMOND, sd > 0 ? 0 : Math.PI);
          box(HG, 0.36, 0.06, 0.36, lx, roofY - 0.20 - top, lz + sd * 0.46, pcaFrame, LEDW);
        }
      }

      /* Level 2 main concourse stops 15m BEFORE the open-air circular skydeck bow! */
      const upH = isSouth ? 3.45 : 2.95;
      const concLen = Math.max(24, pca.L - 19);
      const concCenterX = -bowSign * 9.5;
      const concW = pca.W + 0.6;
      const upBase = deckY - top + 0.04;
      box(GG, concLen - 2, upH - 0.36, concW - 0.8, concCenterX, upBase + upH * 0.5, 0, pcaFrame, GLC);

      /* Terracotta-teak fins + champagne mullions strictly between upBase and upBase+upH */
      const nFins = Math.max(12, Math.floor(concLen / 4.2));
      for (let fi = 0; fi < nFins; fi++) {
        const lx = concCenterX - concLen * 0.48 + (concLen * 0.96) * (fi / Math.max(1, nFins - 1));
        for (const sd of [-1, 1]) {
          const isClad = (fi % 3 === 1);
          box(HG, isClad ? 1.85 : 0.22, upH - 0.12, isClad ? 0.22 : 0.36, lx, upBase + upH * 0.5, sd * (concW * 0.48), pcaFrame, isClad ? TEAK : CHAMP);
        }
      }

      /* Concourse Roof: strictly disjoint slabs (ZERO rib/slab/skylight intersection!) */
      const cRoofBot = upBase + upH + 0.04;
      const cRoofTop = cRoofBot + 0.30;
      box(HG, concLen + 2.0, 0.30, concW + 2.6, concCenterX, cRoofBot + 0.15, 0, pcaFrame, WH);
      for (const sd of [-1, 1]) {
        /* Champagne perimeter fascia strictly outside roof width (+1.48 vs 1.30!) */
        box(HG, concLen + 2.2, 0.28, 0.20, concCenterX, cRoofBot + 0.15, sd * (concW * 0.5 + 1.44), pcaFrame, CHAMP);
      }
      /* Crisp standing-seam ribs + Dual Solar PV Panel Arrays + Central Raised Glass Skylight + HVAC on concourse roof! */
      for (let rx = concCenterX - concLen * 0.46; rx <= concCenterX + concLen * 0.46; rx += 4.5) {
        box(HG, 0.12, 0.07, concW + 2.4, rx, cRoofTop + 0.05, 0, pcaFrame, ALUM);
      }
      box(HG, concLen - 10, 0.22, 2.1, concCenterX, cRoofTop + 0.16, 0, pcaFrame, ALUM);
      box(GG, concLen - 10.4, 0.08, 1.7, concCenterX, cRoofTop + 0.32, 0, pcaFrame, GLC);
      addSolarArray(HG, SG, box, pcaFrame, concCenterX - concLen * 0.38, concCenterX + concLen * 0.38, cRoofTop + 0.04, (concW * 0.28 + 0.55), atlas.UV_SOLAR);
      addSolarArray(HG, SG, box, pcaFrame, concCenterX - concLen * 0.38, concCenterX + concLen * 0.38, cRoofTop + 0.04, -(concW * 0.28 + 0.55), atlas.UV_SOLAR);
      addRoofHVAC(HG, box, pcaFrame, concCenterX - bowSign * (concLen * 0.42), cRoofTop + 0.04, 0);

      /* Giant Circular TransJakarta Logo Medallion on Level 2 concourse portal facing skydeck! */
      addLogoMedallion(HG, SG, box, 2.2, concCenterX + bowSign * (concLen * 0.5 + 0.6), cRoofTop + 1.25, 0, pcaFrame, atlas.UV_LOGO_BADGE, Math.PI * 0.5);

      /* Level 2 Coffee / Retail Tenant Booth inside concourse facing skydeck! */
      const tenX = concCenterX + bowSign * (concLen * 0.38);
      box(HG, 3.8, 2.55, 2.8, tenX, upBase + 1.30, 0, pcaFrame, [0.24, 0.17, 0.12]);
      addSignBoard(HG, SG, box, 3.5, 0.68, 0.14, tenX, upBase + 2.38, 1.48, pcaFrame, atlas.UV_TENANT, DKG, true);

      /* OPEN-AIR Rounded Cruise-Ship Observation Skydeck Bow — strictly elevated 4cm ABOVE rectangular TEAK deck (ZERO coplanar flicker!) */
      const bowDirZ = isSouth ? 1 : -1;
      const arcStart = isSouth ? -Math.PI * 0.65 : Math.PI * 0.35;
      const torusRotY = isSouth ? Math.PI * 0.15 : -Math.PI * 0.85;
      const bDeckY = deckY + 0.06; // strictly above rectangular TEAK deckY -> ZERO z-fighting where circle meets rectangle!
      putC(new THREE.CylinderGeometry(bowRad, bowRad - 1.1, 0.46, 28).translate(bowX, bDeckY - 0.52, bowZ), WH);
      putC(new THREE.CylinderGeometry(bowRad + 0.30, bowRad + 0.10, 0.24, 28).translate(bowX, bDeckY - 0.15, bowZ), CHAMP);
      putC(new THREE.CylinderGeometry(bowRad - 0.24, bowRad - 0.24, 0.10, 28).translate(bowX, bDeckY + 0.04, bowZ), TEAK);
      /* Frameless glass skydeck railing + champagne handrail + warm perimeter LED ring */
      putC(new THREE.CylinderGeometry(bowRad - 0.16, bowRad - 0.16, 1.24, 28, 1, true, arcStart, Math.PI * 1.3).translate(bowX, bDeckY + 0.72, bowZ), GLC, GG);
      putC(new THREE.TorusGeometry(bowRad - 0.16, 0.09, 6, 28, Math.PI * 1.3).rotateX(Math.PI * 0.5).rotateY(torusRotY).translate(bowX, bDeckY + 1.36, bowZ), CHAMP);
      putC(new THREE.TorusGeometry(bowRad + 0.22, 0.08, 6, 28, Math.PI * 1.3).rotateX(Math.PI * 0.5).rotateY(torusRotY).translate(bowX, bDeckY + 0.05, bowZ), LEDW);

      /* Iconic Skydeck Photo-Frame Arch + Flank Planter Troughs with Greenery! */
      const archFr = new THREE.Matrix4().compose(
        new THREE.Vector3(bowX, bDeckY + 0.09, bowZ + bowDirZ * (bowRad - 1.55)),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), isSouth ? 0 : Math.PI),
        new THREE.Vector3(1, 1, 1)
      );
      for (const sx of [-1.75, 1.75]) box(HG, 0.18, 2.65, 0.18, sx, 1.34, 0, archFr, CHAMP);
      box(HG, 3.72, 0.20, 0.22, 0, 2.74, 0, archFr, CHAMP);
      box(HG, 3.56, 0.08, 0.10, 0, 2.60, 0, archFr, LEDW);
      addPlanterBox(HG, box, bowX - (bowRad - 1.8), bDeckY + 0.09, bowZ - bowDirZ * 2.2, 0, 0.78);
      addPlanterBox(HG, box, bowX + (bowRad - 1.8), bDeckY + 0.09, bowZ - bowDirZ * 2.2, 0, 0.78);

      /* Teak amphitheater seating tiers */
      for (const [rr0, dy0] of [[bowRad * 0.58, 0.44], [bowRad * 0.36, 0.84]]) {
        putC(new THREE.TorusGeometry(rr0, 0.28, 6, 20, Math.PI * 0.88).rotateX(Math.PI * 0.5).rotateY(isSouth ? -Math.PI * 0.06 : -Math.PI * 1.06).translate(bowX, bDeckY + dy0, bowZ - bowDirZ * 1.2), TEAK);
        if (ctx.WORLD_ANCHORS) {
          const nS = rr0 > 3 ? 7 : 5;
          for (let k = 0; k < nS; k++) {
            const a = (isSouth ? Math.PI * 0.14 : -Math.PI * 0.86) + (Math.PI * 0.72) * ((k + 0.5) / nS);
            ctx.WORLD_ANCHORS.seats.push({
              x: bowX + Math.cos(a) * rr0, y: bDeckY + dy0 - 0.34, z: bowZ - bowDirZ * 1.2 + Math.sin(a) * rr0,
              yaw: isSouth ? -Math.PI * 0.5 : Math.PI * 0.5, kind: 'skydeck', occ: -1
            });
          }
        }
      }

      /* Prominent Illuminated Station Nameboards (1.58m tall!) on BOTH flanks AND bow */
      mountEdgeSigns(roofY - top + 1.05, 1.56, signLen, 2, 1.15);
      const bowSignFr = new THREE.Matrix4().compose(
        new THREE.Vector3(bowX, bDeckY + 0.72, bowZ + bowDirZ * (bowRad + 0.48)),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), isSouth ? 0 : Math.PI),
        new THREE.Vector3(1, 1, 1)
      );
      addSignBoard(HG, SG, box, 8.2, 1.34, 0.20, 0, 0, 0, bowSignFr, uvSign, BLU, true);
      signCount++;

      /* Register Skydeck Deck + Dense Sightseeing Crowd */
      let skyDeckId = -1;
      if (ctx.WORLD_ANCHORS) {
        skyDeckId = ctx.WORLD_ANCHORS.halteDecks.length;
        ctx.WORLD_ANCHORS.halteDecks.push({ kind: 'disc', cx: bowX, cz: bowZ, r: bowRad - 0.95, y: bDeckY + 0.09 });
      }
      const hiC = ctx.state.HI?.c || toXZ(106.82300, -6.19498);
      const nSky = isSouth ? 16 : 12;
      for (let k = 0; k < nSky; k++) {
        const arcA = (isSouth ? -Math.PI * 0.48 : Math.PI * 0.52) + (k / Math.max(1, nSky - 1)) * Math.PI * 0.96;
        const rad = (k % 3 === 0) ? (bowRad - 1.35) : rr(bowRad * 0.42, bowRad - 1.55);
        const sx = bowX + Math.sin(arcA) * rad, sz = bowZ + Math.cos(arcA) * rad;
        /* Register skydeck POI anchors ONLY — zero static HSTAND decorative statues at Bundaran HI / Tosari! */
        halteEvents.skydeck.push({ x: sx, y: bDeckY + 0.09, z: sz, lookX: hiC[0], lookZ: hiC[1], deckId: skyDeckId });
      }
      roofTopLocal = roofY - top - 0.18;
      roofWorldTop = top + cRoofTop;
    } else if (arch === 'bundaran_senayan') {
      /* ===== HALTE REVITALISASI BUNDARAN SENAYAN (VERIFIED `step_280_shot_2` May 2025 SV!):
         Atap kantilever arang gelap ramping + rusuk portal ACP geometris putih-sampanye miring tegas
         + bay kaca terbuka menerus + lampu plafon hangat & panel surya atap ===== */
      extBand(roofY - 0.10, roofY + 0.22, WH, 1.12);
      extBand(roofY + 0.24, roofY + 0.68, DKG, 1.44);
      extBand(roofY + 0.70, roofY + 0.80, ALUM, 1.24);
      const bsTopLoc = roofY + 0.80 - top;
      roofWorldTop = roofY + 0.80;
      const nRibs = Math.max(8, Math.floor(pca.L / 5.4));
      for (let i = 0; i < nRibs; i++) {
        const lx = -pca.L * 0.45 + (pca.L * 0.90) * (i / Math.max(1, nRibs - 1));
        for (const sd of [-1, 1]) {
          // Geometric white/champagne angular trapezoidal ACP structural portal fins along both busway sides
          box(HG, 0.42, colH * 0.94, 0.48, lx, colH * 0.48, sd * (pca.W * 0.50 + 0.24), pcaFrame, WH);
          box(HG, 0.56, 0.42, 0.92, lx, colH - 0.14, sd * (pca.W * 0.50 + 0.46), pcaFrame, CHAMP);
          box(HG, 0.44, 0.06, 0.44, lx, roofY - top - 0.14, sd * (pca.W * 0.5 + 0.62), pcaFrame, LEDW);
        }
        box(HG, 0.16, 0.08, pca.W + 2.2, lx, bsTopLoc + 0.05, 0, pcaFrame, DKG);
      }
      addSolarArray(HG, SG, box, pcaFrame, -pca.L * 0.36, pca.L * 0.36, bsTopLoc + 0.03, 0, atlas.UV_SOLAR);
      addRoofHVAC(HG, box, pcaFrame, -pca.L * 0.41, bsTopLoc + 0.03, 0);
      addLogoMedallion(HG, SG, box, 2.05, pca.L * 0.44, bsTopLoc + 1.12, 0, pcaFrame, atlas.UV_LOGO_BADGE, Math.PI * 0.5);
      mountEdgeSigns(bsTopLoc - 0.14, 1.28, signLen, 2, 1.46);
      roofTopLocal = roofY - top - 0.14;
    } else if (arch === 'thamrin') {
      /* ===== HALTE REVITALISASI KORIDOR 1 (Karet, Benhil, Polda, Senayan):
         Paviliun 1-lantai modern ramping putih-sampanye-terakota (atap puncak ~4.94 m -> >= 1.35 m BERSIH di bawah soffit JPO!)
         + lampu plafon hangat, sirip aksen terakota, solar PV & medali logo aman dari koridor JPO, NOL ramp miring menjorok! ===== */
      extBand(roofY - 0.10, roofY + 0.22, WH, 1.05);
      extBand(roofY + 0.24, roofY + 0.54, CHAMP, 1.24);
      extBand(roofY + 0.56, roofY + 0.64, ALUM, 1.08);
      const tTopLoc = roofY + 0.64 - top;
      roofWorldTop = roofY + 0.64;
      /* Warm terracotta architectural accent fins along perimeter glass bays + recessed warm ceiling downlights */
      const nFins = Math.max(8, Math.floor(pca.L / 6.2));
      for (let i = 0; i < nFins; i++) {
        const lx = -pca.L * 0.44 + (pca.L * 0.88) * (i / Math.max(1, nFins - 1));
        if (jpoCross && Math.abs(lx - jpoCross.localX) < 3.4) continue;
        for (const sd of [-1, 1]) {
          box(HG, 0.36, 0.06, 0.36, lx, roofY - top - 0.14, sd * (pca.W * 0.5 + 0.52), pcaFrame, LEDW);
          if (i % 2 === 0) box(HG, 0.26, colH * 0.88, 0.14, lx, colH * 0.46, sd * (pca.W * 0.48), pcaFrame, TERRA);
        }
      }
      /* Standing-seam aluminum roof ribs (cleanly split around any overhead JPO skybridge!) */
      for (let rx = -pca.L * 0.44; rx <= pca.L * 0.44; rx += 4.0) {
        if (jpoCross && Math.abs(rx - jpoCross.localX) < 4.2) continue;
        box(HG, 0.12, 0.06, pca.W + 1.6, rx, tTopLoc + 0.04, 0, pcaFrame, ALUM);
      }
      /* Rooftop Solar PV arrays strictly clear of any JPO crossing corridor */
      if (jpoCross) {
        const xA0 = -pca.L * 0.40, xA1 = jpoCross.localX - 5.2;
        const xB0 = jpoCross.localX + 5.2, xB1 = pca.L * 0.40;
        if (xA1 - xA0 > 8.0) addSolarArray(HG, SG, box, pcaFrame, xA0, xA1, tTopLoc + 0.03, 0, atlas.UV_SOLAR);
        if (xB1 - xB0 > 8.0) addSolarArray(HG, SG, box, pcaFrame, xB0, xB1, tTopLoc + 0.03, 0, atlas.UV_SOLAR);
      } else {
        addSolarArray(HG, SG, box, pcaFrame, -pca.L * 0.36, pca.L * 0.36, tTopLoc + 0.03, 0, atlas.UV_SOLAR);
      }
      const medSign = (jpoCross && jpoCross.localX < 0) ? 1 : -1;
      addRoofHVAC(HG, box, pcaFrame, -medSign * pca.L * 0.40, tTopLoc + 0.03, 0);
      addLogoMedallion(HG, SG, box, 1.95, medSign * pca.L * 0.44, tTopLoc + 1.08, 0, pcaFrame, atlas.UV_LOGO_BADGE, medSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      /* Prominent glowing station fascia signboards mounted flush on outer architectural fascia (strictly < 5.2 m -> zero JPO clash!) */
      mountEdgeSigns(tTopLoc - 0.12, 1.18, signLen, 2, 1.30);
      roofTopLocal = roofY - top - 0.14;
    } else if (arch === 'balaikota') {
      /* ===== HALTE BALAI KOTA REVITALISASI: Strictly Disjoint Teak Soffit + Charcoal Fascia + Solar + Logo ===== */
      extBand(roofY - 0.14, roofY + 0.04, TEAK, 1.32);
      extBand(roofY + 0.06, roofY + 0.58, DKG, 1.48);
      extBand(roofY + 0.60, roofY + 0.72, ALUM, 1.30);
      const bTopLoc = roofY + 0.72 - top;
      for (let lx = -pca.L * 0.42; lx <= pca.L * 0.42; lx += 3.8) {
        for (const sd of [-1, 1]) box(HG, 0.36, 0.06, 0.36, lx, roofY - top - 0.18, sd * (pca.W * 0.5 + 0.68), pcaFrame, LEDW);
        box(HG, 0.12, 0.07, pca.W + 2.2, lx, bTopLoc + 0.05, 0, pcaFrame, DKG);
      }
      addSolarArray(HG, SG, box, pcaFrame, -pca.L * 0.34, pca.L * 0.34, bTopLoc + 0.03, 0, atlas.UV_SOLAR);
      addRoofHVAC(HG, box, pcaFrame, -pca.L * 0.40, bTopLoc + 0.03, 0);
      addLogoMedallion(HG, SG, box, 1.9, pca.L * 0.46, bTopLoc + 1.05, 0, pcaFrame, atlas.UV_LOGO_BADGE, Math.PI * 0.5);
      mountEdgeSigns(bTopLoc + 0.88, 1.52, Math.min(12.5, signLen), 2, 1.08);
      roofTopLocal = roofY - top - 0.18;
    } else if (arch === 'monas') {
      /* ===== HALTE MONUMEN NASIONAL GRAND HUB: Strictly Disjoint Blue Fascia + Silver Roof + Solar + Logo ===== */
      extBand(roofY - 0.16, roofY + 0.10, BLU, 1.48);
      extBand(roofY + 0.12, roofY + 0.46, ALUM, 1.66);
      const mTopLoc = roofY + 0.46 - top;
      /* Standing-seam ribs + Central skylight monitor + Solar arrays + Giant TJ Logo Medallions */
      for (let rx = -pca.L * 0.44; rx <= pca.L * 0.44; rx += 4.2) {
        box(HG, 0.12, 0.07, pca.W * 0.65, rx, mTopLoc + 0.05, 0, pcaFrame, DKG);
      }
      box(HG, Math.max(8, pca.L - 10), 0.44, 2.5, 0, mTopLoc + 0.25, 0, pcaFrame, ALUM);
      box(GG, Math.max(7.6, pca.L - 10.4), 0.10, 2.0, 0, mTopLoc + 0.53, 0, pcaFrame, GLC);
      addSolarArray(HG, SG, box, pcaFrame, -pca.L * 0.36, -6, mTopLoc + 0.03, 2.6, atlas.UV_SOLAR);
      addSolarArray(HG, SG, box, pcaFrame, 6, pca.L * 0.36, mTopLoc + 0.03, -2.6, atlas.UV_SOLAR);
      addRoofHVAC(HG, box, pcaFrame, -pca.L * 0.42, mTopLoc + 0.03, 0);
      addLogoMedallion(HG, SG, box, 2.1, pca.L * 0.46, mTopLoc + 1.15, 0, pcaFrame, atlas.UV_LOGO_BADGE, Math.PI * 0.5);
      addLogoMedallion(HG, SG, box, 2.1, -pca.L * 0.46, mTopLoc + 1.15, 0, pcaFrame, atlas.UV_LOGO_BADGE, -Math.PI * 0.5);
      mountEdgeSigns(mTopLoc + 0.86, 1.56, signLen, 2, 1.18);
      roofTopLocal = roofY - top - 0.18;
    } else if (arch === 'wing') {
      /* ===== SCULPTED ROUNDED-WING REVITALISASI (Juanda, Pecenongan, Pasar Baru): Strictly Disjoint + Solar + Logo ===== */
      extBand(roofY - 0.08, roofY + 0.20, ALUM, 1.24);
      extBand(roofY + 0.22, roofY + 0.86, WH, 1.72);
      extBand(roofY + 0.88, roofY + 1.02, DKG, 1.52);
      const wTopLoc = roofY + 1.02 - top;
      for (let rx = -pca.L * 0.42; rx <= pca.L * 0.42; rx += 4.0) {
        box(HG, 0.12, 0.07, pca.W + 1.8, rx, wTopLoc + 0.05, 0, pcaFrame, ALUM);
      }
      addSolarArray(HG, SG, box, pcaFrame, -pca.L * 0.32, pca.L * 0.32, wTopLoc + 0.03, 0, atlas.UV_SOLAR);
      const wMedSign = (jpoCross && jpoCross.localX > 0) ? -1 : 1;
      addLogoMedallion(HG, SG, box, 1.9, wMedSign * pca.L * 0.44, wTopLoc + 1.05, 0, pcaFrame, atlas.UV_LOGO_BADGE, wMedSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      mountEdgeSigns(roofY - top - 0.42, 1.24, signLen, 2, 0.42);
      mountEdgeSigns(wTopLoc + 0.82, 1.44, signLen * 0.88, 2, 1.24);
      roofTopLocal = roofY - top - 0.14;
      roofWorldTop = roofY + 1.02;
    } else if (arch === 'grogol') {
      /* ===== WEST INTERCHANGE TERMINAL (Grogol Reformasi & Grogol): Strictly Disjoint + Ribs + Solar + Logo ===== */
      extBand(roofY - 0.10, roofY + 0.22, DKG, 1.40);
      extBand(roofY + 0.24, roofY + 0.60, [0.22, 0.25, 0.30], 1.56);
      extBand(top + 2.08, top + 2.42, CRM, 0.28);
      const gTopLoc = roofY + 0.60 - top;
      for (let rx = -pca.L * 0.42; rx <= pca.L * 0.42; rx += 4.5) {
        box(HG, 0.12, 0.07, Math.min(pca.W, 12), rx, gTopLoc + 0.05, 0, pcaFrame, ALUM);
      }
      addLogoMedallion(HG, SG, box, 2.0, -pca.L * 0.40, gTopLoc + 1.15, 0, pcaFrame, atlas.UV_LOGO_BADGE, Math.PI * 0.5);
      mountEdgeSigns(gTopLoc + 0.88, 1.54, signLen, 2, 1.08);
      roofTopLocal = roofY - top - 0.14;
    } else {
      /* ===== CLASSIC ROYAL-BLUE STEEL & ALUMINUM CORRIDOR HALTE (20 Stations): Strictly Disjoint + Ribs + Logo ===== */
      extBand(roofY - 0.14, roofY + 0.12, BLU, 0.94);
      extBand(roofY + 0.14, roofY + 0.44, ALUM, 0.80);
      extBand(roofY + 0.46, roofY + 0.56, SKYB, 0.64);
      const kTopLoc = roofY + 0.56 - top;
      if (pca.L > 12 && pca.W > 4.2) {
        box(HG, pca.L - 4.4, 0.32, 0.14, 0, kTopLoc + 0.18, -0.88, pcaFrame, ALUM);
        box(HG, pca.L - 4.4, 0.32, 0.14, 0, kTopLoc + 0.18, 0.88, pcaFrame, ALUM);
        box(GG, pca.L - 4.6, 0.06, 1.64, 0, kTopLoc + 0.38, 0, pcaFrame, GLC);
      }
      for (let rx = -pca.L * 0.40; rx <= pca.L * 0.40; rx += 4.0) {
        box(HG, 0.10, 0.06, pca.W + 0.8, rx, kTopLoc + 0.04, 0, pcaFrame, DKG);
      }
      addRoofHVAC(HG, box, pcaFrame, -pca.L * 0.36, kTopLoc + 0.03, 0);
      addLogoMedallion(HG, SG, box, 1.6, pca.L * 0.44, kTopLoc + 0.90, 0, pcaFrame, atlas.UV_LOGO_BADGE, Math.PI * 0.5);
      mountEdgeSigns(kTopLoc + 0.82, 1.34, signLen, 2, 0.68);
      roofTopLocal = roofY - top - 0.18;
      roofWorldTop = roofY + 0.56;
    }

    /* ==================== INTEGRATED TOD SKYBRIDGE-TO-HALTE GLAZED TRANSFER VESTIBULE ====================
       Saat JPO melintas bersih di atas atap Halte (jpoCross.deckY > roofWorldTop + 0.6), bangun inti eskalator/tangga
       kaca berbingkai perunggu-sampanye yang menyambungkan lantai peron Halte ke dek JPO secara arsitektural! */
    if (jpoCross && jpoCross.deckY > roofWorldTop + 0.65 && Math.abs(jpoCross.localX) < pca.L * 0.46) {
      const vx = jpoCross.localX;
      const vW = Math.min(4.6, Math.max(3.0, pca.L * 0.14));
      const vD = Math.min(4.2, Math.max(2.6, pca.W - 1.8));
      const yBaseLoc = roofWorldTop - top + 0.04;
      const yTopLoc = (jpoCross.deckY - 0.34) - top;
      const vH = yTopLoc - yBaseLoc;
      if (vH > 0.35 && vH < 5.5) {
        /* Champagne-bronze roof curb collar + upper JPO docking collar */
        box(HG, vW + 0.36, 0.18, vD + 0.36, vx, yBaseLoc + 0.09, 0, pcaFrame, CHAMP);
        box(HG, vW + 0.28, 0.18, vD + 0.28, vx, yTopLoc - 0.09, 0, pcaFrame, CHAMP);
        /* 4 structural corner steel piers anchoring JPO transfer core cleanly down to Halte platform */
        const fullPierH = yTopLoc;
        for (const cx2 of [-vW * 0.48, vW * 0.48]) {
          for (const cz2 of [-vD * 0.48, vD * 0.48]) {
            box(HG, 0.18, fullPierH, 0.18, vx + cx2, fullPierH * 0.5, cz2, pcaFrame, DKG);
          }
        }
        /* Translucent glass shaft enclosure + warm teak internal stair flights visible inside! */
        box(GG, vW - 0.10, vH - 0.16, vD - 0.10, vx, yBaseLoc + vH * 0.5, 0, pcaFrame, GLC);
        box(HG, vW * 0.56, 0.22, vD * 0.56, vx, yBaseLoc + vH * 0.35, 0, pcaFrame, TEAK, 0.42);
        box(HG, vW * 0.42, 0.08, vD * 0.42, vx, yTopLoc - 0.22, 0, pcaFrame, LEDW);
      }
    }

    /* ==================== INTERIOR TERMINAL HARDWARE ON EVERY SINGLE HALTE ==================== */
    const nGates = pca.L > 50 ? 4 : pca.L > 22 ? 3 : 2;
    const gateX = Math.max(-pca.L * 0.36, -Math.min(pca.L * 0.32, 18));
    addTurnstileAndKiosk(HG, SG, box, pcaFrame, gateX, 0, nGates, atlas, deckId, hi, halteEvents, roofTopLocal);

    /* Retail / Coffee Tenant Booth on ground concourse for non-cruise major hubs (Monas, Balai Kota, Thamrin, Juanda, Grogol) */
    const isMajorHub = arch !== 'corridor' || Math.abs(areaR(ring)) > 380;
    if (isMajorHub && arch !== 'cruise_south' && arch !== 'cruise_north' && pca.L > 26 && pca.W > 7.5) {
      const txBooth = Math.min(pca.L * 0.32, gateX + 9.5);
      box(HG, 3.6, 2.35, 2.2, txBooth, 1.20, 0, pcaFrame, [0.24, 0.17, 0.12]);
      addSignBoard(HG, SG, box, 3.2, 0.62, 0.14, txBooth, 2.15, 1.18, pcaFrame, atlas.UV_TENANT, DKG, true);
    }

    /* Brushed-steel interior waiting benches registered in WORLD_ANCHORS.seats */
    const nBenches = Math.min(4, Math.max(1, Math.floor(pca.L / 22)));
    const benchWorld = new THREE.Vector3();
    for (let bi = 0; bi < nBenches; bi++) {
      const bx = -pca.L * 0.25 + (pca.L * 0.55) * ((bi + 0.5) / nBenches);
      if (Math.abs(bx - gateX) < 3.6) continue;
      box(HG, 2.8, 0.08, 0.58, bx, 0.46, 0, pcaFrame, ALUM);
      box(HG, 2.8, 0.32, 0.07, bx, 0.68, 0, pcaFrame, BLU);
      for (const lx of [-1.05, 1.05]) box(HG, 0.08, 0.44, 0.46, bx + lx, 0.22, 0, pcaFrame, DKG);
      if (ctx.WORLD_ANCHORS) {
        const bYaw = Math.atan2(-pca.bz, pca.bx);
        for (const uS of [-0.85, 0, 0.85]) {
          benchWorld.set(bx + uS, 0, 0.18).applyMatrix4(pcaFrame);
          if (inRing(benchWorld.x, benchWorld.z, innerRing)) {
            ctx.WORLD_ANCHORS.seats.push({ x: benchWorld.x, y: top, z: benchWorld.z, yaw: bYaw, kind: 'halte', occ: -1 });
          }
        }
      }
    }

    /* Backlit Route Map Lightbox stand */
    const mapX = Math.min(pca.L * 0.34, gateX + 5.2);
    box(HG, 0.18, 1.95, 1.34, mapX, 1.00, 0, pcaFrame, DKG);
    addSignQuad(SG, 1.24, 1.02, mapX + 0.135, 1.38, 0, pcaFrame, atlas.UV_MAP, Math.PI * 0.5);
    addSignQuad(SG, 1.24, 1.02, mapX - 0.135, 1.38, 0, pcaFrame, atlas.UV_MAP, -Math.PI * 0.5);

    /* ==================== ENVIRONMENTAL STREETSCAPE AROUND ENTRY PLAZAS ==================== */
    const endYaw = Math.atan2(-pca.az, pca.ax) + Math.PI * 0.5;
    const swY = 0.24; // exact Jakarta sidewalk surface elevation (no floating totems/planters!)
    for (const endSign of [-1, 1]) {
      const ex = c[0] + pca.ax * ((endSign > 0 ? pca.s1 : pca.s0) + endSign * 1.6);
      const ez = c[1] + pca.az * ((endSign > 0 ? pca.s1 : pca.s0) + endSign * 1.6);
      if (!roadNear(ex, ez, -1, 0.15)) {
        /* Tall Blue-White TransJakarta Totem Pylon */
        addTotemPylon(HG, SG, box, ex, swY, ez, endYaw, atlas.UV_TOTEM);
        /* Flanking White Thamrin Concrete Planter Boxes with Tropical Shrubs! */
        for (const latS of [-2.4, 2.4]) {
          const px = ex + pca.bx * latS, pz = ez + pca.bz * latS;
          if (!roadNear(px, pz, -1, 0.25)) addPlanterBox(HG, box, px, swY, pz, endYaw, 0.92);
        }
        /* Orange Safety Barrier & Cones + Bollard Pair at main approach (from Balai Kota photo!) */
        const bx0 = ex + pca.ax * endSign * 2.4, bz0 = ez + pca.az * endSign * 2.4;
        if (endSign === 1 && !roadNear(bx0, bz0, -1, 0.20)) {
          addEntrySafetyKit(HG, box, bx0, swY, bz0, endYaw);
        }
      } else {
        const ptx = c[0] + pca.ax * ((endSign > 0 ? pca.s1 - 1.5 : pca.s0 + 1.5));
        const ptz = c[1] + pca.az * ((endSign > 0 ? pca.s1 - 1.5 : pca.s0 + 1.5));
        if (inRing(ptx, ptz, ring)) {
          addTotemPylon(HG, SG, box, ptx, top, ptz, endYaw, atlas.UV_TOTEM);
        }
      }
      /* Sloped Accessible Concrete Entry Ramp with Dual Stainless Handrails */
      const rx0 = c[0] + pca.ax * ((endSign > 0 ? pca.s1 + 2.8 : pca.s0 - 2.8));
      const rz0 = c[1] + pca.az * ((endSign > 0 ? pca.s1 + 2.8 : pca.s0 - 2.8));
      if (!roadNear(rx0, rz0, -1, 0.25)) {
        const rFr = new THREE.Matrix4().compose(
          new THREE.Vector3(rx0, swY + 0.54, rz0),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-pca.az, pca.ax)),
          new THREE.Vector3(1, 1, 1)
        );
        box(HG, 4.2, 0.16, 2.2, 0, 0, 0, rFr, CON, endSign > 0 ? -0.22 : 0.22);
        for (const rz of [-1.02, 1.02]) box(HG, 4.2, 0.06, 0.06, 0, 0.92, rz, rFr, ALUM, endSign > 0 ? -0.22 : 0.22);
      }
    }

    /* ==================== ZERO STATIC DECORATIVE HALTE CROWDS ====================
       All Bundaran HI & TransJakarta halte passengers are real unified destination-driven `PEDS`
       arriving via sidewalks/ramps/turnstiles and boarding/alighting real TransJakarta buses. */
  }

  /* 5. MERGE & ADD TO SCENE (3 Total Draw Calls, Pure-Units Reverse-Z PolygonOffset -> ZERO Z-FLICKERING!) */
  const hm = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.10 }), 'halte', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n { vec3 Nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz); float isWarmLed = step(0.95, diffuseColor.r) * step(0.90, diffuseColor.g) * step(0.70, diffuseColor.b); float _hDark = max(uNight, uStormDark * 0.90); totalEmissiveRadiance += diffuseColor.rgb * _hDark * (Nw.y < -0.5 ? 2.6 : 0.20) * vec3(1.0, 0.95, 0.86) + vec3(1.0, 0.90, 0.68) * isWarmLed * (0.4 + 2.8 * _hDark); }');
  });
  const gm = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.12, transparent: true, opacity: 0.44, depthWrite: false }), 'halteG', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0, 0.91, 0.76) * max(uNight, uStormDark * 0.90) * 0.38;');
  });
  const { map: signMap, emMap: signEmMap } = atlas.finalizeTextures();
  const sm = patch(new THREE.MeshStandardMaterial({
    map: signMap,
    emissiveMap: signEmMap,
    emissive: new THREE.Color('#000000'),
    emissiveIntensity: 1.0,
    roughness: 0.26,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: 0,
    polygonOffsetUnits: -6,
  }), 'halteSigns', sh => {
    sh.fragmentShader = rep(sh.fragmentShader, '#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
      vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
      totalEmissiveRadiance = emissiveColor.rgb * (0.36 + 1.95 * uNight);
      #endif`);
  });

  const _finHalte = (arr, mat, cast, ro = 0) => {
    if (!arr.length) return;
    const g = mergeGeometries(arr);
    if (ctx.CFG?.mobileLite) quantizeMobileGeometry(g, { dropMeta: true });
    attachCpuDropOnUpload(g, false);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = cast; m.receiveShadow = true;
    if (ro) m.renderOrder = ro;
    scene.add(m);
    for (let i = 0; i < arr.length; i++) arr[i].dispose();
    arr.length = 0;
  };
  _finHalte(HG, hm, true, 0);
  _finHalte(GG, gm, false, 1);
  _finHalte(SG, sm, false, 1);

  ctx.state.TJ_STATS = {
    osmHaltes: HALTE_OSM.length,
    signs: signCount,
    doors: halteEvents.doors.length,
    gates: halteEvents.gates.length,
    skydeckSpots: halteEvents.skydeck.length,
    attendants: halteEvents.attendants.length,
  };
}
