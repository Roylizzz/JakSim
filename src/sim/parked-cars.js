/**
 * Parked vehicles share the moving-traffic models through WORLD_ANCHORS.parkedVehicles, so a car in a lot is the same car as on the road.
 * Pure data: no three import, safe for the Node compilers.
 */

/* Linear-light body colours, weighted the way Jakarta traffic reads: neutrals lead, then reds, blues and the bright city-car shades. */
const hex = h => [16, 8, 0].map(s => { const c = ((h >> s) & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
export const CAR_HEX = [
  '#e4e3de', '#dcdcd8', '#191b1f', '#22252a', '#9aa1a8', '#7d858d', '#565d65', '#4a4f57',
  '#a3201f', '#8a1a24', '#c4372a', '#1f4f94', '#17345f', '#2f6f9f', '#b5541f', '#d98a1e', '#6d5a45', '#b3a78e', '#3f5a49', '#5a2a3f',
];
const COLORS = CAR_HEX.map(c => hex(parseInt(c.slice(1), 16)));
const LUX = ['#15171b', '#e4e3de', '#2d3138', '#5a5148'].map(c => hex(parseInt(c.slice(1), 16)));
const KINDS = ['car', 'car', 'car', 'hatch', 'hatch', 'hatch', 'suv', 'suv', 'sedan', 'mpvLux', 'evMicro', 'pickup'];
export const GOJEK_ROW = 18, GRAB_ROW = 19, POLICE_ROW = 10, AMBULANCE_ROW = 11, BLUEBIRD_ROW = 12, MIKRO_ROW = 17;

const hash = (x, z, k) => { const s = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };

/** Give a generic parked car its model, colour and stickers from its position. Bikes, taxis and service vehicles keep what they were given. */
export function dressParked(p) {
  if (p.dressed) return p;
  p.dressed = true;
  if (p.kind === 'patwal' || p.kind === 'ambulance') { p.fleet = p.kind === 'patwal' ? POLICE_ROW : AMBULANCE_ROW; p.r = p.g = p.b = 1; return p; }
  if (p.kind === 'mikro') { p.fleet = MIKRO_ROW; return p; }
  if (p.kind !== 'car' && p.kind !== 'suv') return p;
  const kind = KINDS[Math.floor(hash(p.x, p.z, 1) * KINDS.length)], pal = kind === 'mpvLux' ? LUX : COLORS, t = hash(p.x, p.z, 3);
  if (p.kind === 'car' && t < 0.05) { p.kind = 'taxi'; p.fleet = BLUEBIRD_ROW; [p.r, p.g, p.b] = hex(0x1982d8); return p; }
  p.kind = kind; [p.r, p.g, p.b] = pal[Math.floor(hash(p.x, p.z, 2) * pal.length)];
  if (kind === 'car' || kind === 'hatch') p.fleet = t < 0.13 ? GOJEK_ROW : t < 0.21 ? GRAB_ROW : -1;
  return p;
}

/** Park one vehicle: `ry` is the three.js yaw of its nose (+X), `y` the surface under its tyres. Same spot twice is one vehicle. Returns false where no world exists (Node compile). */
export function parkVehicle(ctx, x, z, ry, y = 0.12, kind = 'car', rgb = null) {
  const A = ctx && ctx.WORLD_ANCHORS; if (!A || !Number.isFinite(x + z + ry + y)) return false;
  const list = A.parkedVehicles ||= [], seen = A.parkedKeys ||= new Set(), key = `${Math.round(x * 2)},${Math.round(z * 2)}`;
  if (!seen.has(key)) { seen.add(key); list.push({ x, y, z, yaw: ry, kind, ...(rgb && { r: rgb[0], g: rgb[1], b: rgb[2] }) }); }
  return true;
}

/** Producers append parked anchors as parcels stream in. Preserve insertion order:
 * the renderer uses each car's cell ordinal for its deterministic ojol subset.
 * Rebuild on new source, shrink or replaced tail; callers editing interiors
 * in place must invalidate explicitly by passing null before the next sync. */
export function createParkedGrid() {
  const grid = new Map();
  let source = null, indexed = 0, tail;
  return function sync(list) {
    if (!list || source !== list || list.length < indexed || (indexed && list[indexed - 1] !== tail)) {
      grid.clear();
      source = list;
      indexed = 0;
      tail = undefined;
    }
    if (!list || indexed === list.length) return grid;
    for (; indexed < list.length; indexed++) {
      const p = list[indexed];
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
      const key = ((Math.floor(p.x / 240) + 1024) << 12) | (Math.floor(p.z / 240) + 1024);
      let bucket = grid.get(key);
      if (!bucket) { bucket = []; grid.set(key, bucket); }
      bucket.push(dressParked(p));
    }
    tail = list[indexed - 1];
    return grid;
  };
}
