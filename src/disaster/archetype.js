// How a structure fails, from what the city already knows about it: the
// builder's own flags (mon, isq, dome, hp, lm, bespoke), OSM name and type,
// and its slenderness. OSM has no internal structure, so every number here is
// a gameplay estimate, never a validated engineering capacity.
const MONUMENT = /monumen|monument|tugu|obelisk|tiang bendera|menara masjid|minaret|patung|statue/i;
const DOME = /masjid|mosque|katedral|cathedral|planetarium|kubah|dome|rotunda|gereja|church/i;
const CANOPY = /kanopi|canopy|selasar|shelter|halte|pergola|amfiteater|amphitheat|tribun|pendopo|gazebo/i;
const HERITAGE = /museum|gereja|church|katedral|istana|palace|stasiun|station|cagar|balai|kantor pos|arsip|gedung (kesenian|pancasila|sate)|klenteng|vihara|bank indonesia|heritage/i;

export const ARCHETYPES = {
  // Slender stone-clad shaft: stiff, snaps at a mid section and topples whole.
  monument: { resist: 1.7, mode: 'topple', snap: [0.3, 0.62], root: 0.13, section: 0.3, persist: true, pitch: 7.5, hold: 0 },
  // Shell action carries a dome until the drum gives; then it implodes.
  dome: { resist: 1.25, mode: 'pancake', crush: 1.5, pitch: 4.5, hold: 0.18 },
  // Light roof on posts: the joints fail and it folds over.
  canopy: { resist: 0.68, mode: 'shed', fold: [0.5, 0.95], pitch: 3, hold: 0 },
  // Curtain wall lets go before the frame: panes rain, then the body goes.
  curtain: { resist: 1, mode: null, glass: 10, pitch: null, hold: 0.55 },
  // Unreinforced masonry: walls splay outward, roof drops in.
  heritage: { resist: 0.84, mode: 'pancake', splay: 1.8, pitch: null, hold: 0.1 },
  block: { resist: 1, mode: null, pitch: null, hold: 0 },
  // A paved plaza or pool basin: nothing stands to fall. The deck cracks and
  // scorches, its fountain pumps die with the grid.
  plaza: { resist: 1, mode: null, pitch: null, hold: 0, ground: true },
  // A cast figure on a plinth (node monuments): the figure is anchored at its
  // feet, so it breaks off at the plinth top long before the plinth fails.
  statue: { resist: 0.55, mode: 'topple', snap: [0.62, 0.74], section: 0.5, persist: true, pitch: 4, hold: 0, yields: 0.16 },
  // A landmark's realm (bundaran island, median, park furniture, kiosks,
  // canopies, fountain basins) drawn under one owner. It is many small
  // free-standing things, never one rigid body: each 2 m patch of it breaks
  // on its own (damage-view.js), the pieces fly as debris, nothing tips as
  // a whole.
  ensemble: { resist: 0.8, mode: null, pitch: null, hold: 0, ensemble: true },
  // A station entrance or lift: a light roof on posts.
  portal: { resist: 0.72, mode: 'shed', fold: [0.35, 0.8], pitch: 3, hold: 0 },
  // Bespoke structural systems. Each fails the way its system fails, not by
  // the box rule; the geometry that falls is still the builder's own.
  // Core-wall high-rise: the curtain wall sheds first, the stiff core holds
  // longest, and the frame lets go high up: the upper floors crush down onto
  // a standing core.
  tower: { resist: 1.38, mode: 'pancake', snap: [0.42, 0.76], crush: 1.15, glass: 12, pitch: 4, hold: 0.5 },
  // Shear-wall residential or hotel slab: floors drop one onto the next.
  slab: { resist: 1.12, mode: 'pancake', crush: 1.1, splay: 1.15, pitch: 3.1, hold: 0.3 },
  // Long-span hall (mall, station, stadium, car park): the roof and the top
  // level cave in fast while the perimeter walls are pushed out.
  longspan: { resist: 0.88, mode: 'pancake', snap: [0.52, 0.72], crush: 1.8, splay: 1.6, pitch: 5.2, hold: 0.05 },
  // Institutional frame with heavy masonry infill: the panels blow out and
  // the frame folds back over its own footprint.
  civic: { resist: 1.12, mode: null, splay: 1.5, pitch: 3.9, hold: 0.2 },
  // Ruko and low commercial frame: the open shopfront storey is the weak
  // link. It either stands cracked or loses that storey and drops whole.
  frame: { resist: 0.86, mode: 'pancake', soft: true, crush: 1.25, splay: 1.1, pitch: 3.6, hold: 0.08 },
};
const TOWER_USE = /office|hotel|apartments|residential|mixed|commercial|kantor|condominium/;
const HALL_USE = /mall|retail|supermarket|stadium|sports_centre|sports_hall|train_station|station|transportation|parking|exhibition|convention|cinema|theatre|warehouse|market/;
const CIVIC_USE = /government|governor|police|courthouse|embassy|townhall|public|civic|school|university|college|kindergarten|hospital|clinic|bank|museum|library|fire_station|military|ministry/;
// Present-day uses: a bespoke ruko or hotel is an RC frame with brick infill,
// not unreinforced heritage masonry, unless its name says otherwise.
const MODERN_USE = /commercial|retail|convenience|kiosk|sports|gym|restaurant|cafe|fast_food|shop|supermarket|fuel|parking|apartments|residential|house|hotel|office|mall|hospital|clinic|school|university|police/;
const SLAB_USE = /apartments|residential|hotel|dormitory|condominium/;

export function classify(rec = {}, height = 10, area = 100, facing = 'concrete', material = 'concrete') {
  const name = String(rec.n || rec.name || '');
  const type = String(rec.t || rec.typ || '');
  const bespoke = isBespoke(rec);
  const slender = height / Math.sqrt(Math.max(1, area));
  if (rec.plaza) return 'plaza';
  if (rec.statue) return 'statue';
  if (rec.mon || (MONUMENT.test(name) && slender > 1.8) || /^(monument|obelisk|minaret)$/.test(type)) return 'monument';
  if (rec.isq || rec.dome || rec.lm?.kind === 'rotunda' || (bespoke && DOME.test(name) && !rec.lm?.nodome)) return 'dome';
  if ((CANOPY.test(name) || /roof|canopy|kanopi/.test(type)) && height < 14) return 'canopy';
  if (bespoke && TOWER_USE.test(type) && (height >= 100 || (height >= 60 && slender >= 2.2))) return 'tower';
  if (facing === 'glass' && height > 30) return 'curtain';
  const hall = HALL_USE.test(type) || /\bmall\b|stasiun|stadion|stadium|gelanggang|parkir|pasar|bioskop/i.test(name);
  if (bespoke && hall) return 'longspan';
  // Unreinforced masonry: historic by name, or a bespoke low building whose
  // use nobody recorded (old villas, kampung houses). A typed present-day
  // use is an RC frame with infill instead.
  const typed = MODERN_USE.test(type) || CIVIC_USE.test(type) || /service|substation|transformer|industrial|construction|religious|place_of_worship/.test(type);
  if (material === 'masonry' && (HERITAGE.test(name) || (bespoke && !typed)) && height < 32) return 'heritage';
  if (bespoke) {
    if (CIVIC_USE.test(type)) return 'civic';
    if (SLAB_USE.test(type) && height >= 20) return 'slab';
    if (height < 24) return 'frame';
    return height >= 60 ? 'tower' : 'slab';
  }
  return 'block';
}

// Drawn by a landmark module or a bespoke detail builder, not the extruder.
export const isBespoke = (rec = {}) => !!(rec.mon || rec.isq || rec.hp || rec.lm || rec.bespoke || (Array.isArray(rec.dome) && rec.dome.length));

// Node monuments ('m') and the Bundaran HI plaza ('hi') are landmark-built.
export const isBespokeEntity = e => e?.kind === 'm' || e?.kind === 'hi' || isBespoke(e?.rec);

// Node owners are not all figures: a station entrance or a landmark's whole
// streetscape is registered the same way. Only a cast or carved figure,
// column or memorial is a statue.
const FIGURE_T = /^(monument|memorial|artwork|statue|sculpture|obelisk|column|tugu)$/;
export function nodeKind(rec = {}) {
  const t = String(rec.t || ''), n = String(rec.n || '');
  if (FIGURE_T.test(t) || (!t && MONUMENT.test(n))) return 'statue';
  if (/station|entrance|subway|lift|elevator/.test(t) || /^MRT |pintu|lift/i.test(n)) return 'portal';
  return 'ensemble';
}

export function archetype(entity, height, area, profile) {
  const rec = entity?.rec || {};
  const bespoke = isBespokeEntity(entity);
  if (entity?.kind === 'm') {
    const kind = nodeKind(rec);
    return { kind, bespoke, ...ARCHETYPES[kind] };
  }
  const tagged = entity?.kind === 'hi' ? { ...rec, plaza: true } : bespoke && !isBespoke(rec) ? { ...rec, bespoke: true } : rec;
  const kind = classify(tagged, height, area, profile?.facing, profile?.material);
  return { kind, bespoke, ...ARCHETYPES[kind] };
}
