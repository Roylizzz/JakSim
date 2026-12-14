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
  monument: { resist: 1.7, mode: 'topple', snap: [0.3, 0.62], section: 0.3, persist: true, pitch: 7.5, hold: 0 },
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
};

export function classify(rec = {}, height = 10, area = 100, facing = 'concrete', material = 'concrete') {
  const name = String(rec.n || rec.name || '');
  const type = String(rec.t || rec.typ || '');
  const bespoke = isBespoke(rec);
  const slender = height / Math.sqrt(Math.max(1, area));
  if (rec.plaza) return 'plaza';
  if (rec.statue) return 'statue';
  if (rec.mon || (MONUMENT.test(name) && slender > 1.8) || (bespoke && slender > 3.4 && height > 25)) return 'monument';
  if (rec.isq || rec.dome || rec.lm?.kind === 'rotunda' || (bespoke && DOME.test(name) && !rec.lm?.nodome)) return 'dome';
  if ((CANOPY.test(name) || /roof|canopy|kanopi/.test(type)) && height < 14) return 'canopy';
  if (facing === 'glass' && height > 30) return 'curtain';
  if (material === 'masonry' && (bespoke || HERITAGE.test(name)) && height < 32) return 'heritage';
  return 'block';
}

// Drawn by a landmark module or a bespoke detail builder, not the extruder.
export const isBespoke = (rec = {}) => !!(rec.mon || rec.isq || rec.hp || rec.lm || rec.bespoke || (Array.isArray(rec.dome) && rec.dome.length));

// Node monuments ('m') and the Bundaran HI plaza ('hi') are landmark-built.
export const isBespokeEntity = e => e?.kind === 'm' || e?.kind === 'hi' || isBespoke(e?.rec);

export function archetype(entity, height, area, profile) {
  const rec = entity?.rec || {};
  const bespoke = isBespokeEntity(entity);
  const tagged = entity?.kind === 'hi' ? { ...rec, plaza: true } : entity?.kind === 'm' ? { ...rec, statue: true } : bespoke && !isBespoke(rec) ? { ...rec, bespoke: true } : rec;
  const kind = classify(tagged, height, area, profile?.facing, profile?.material);
  return { kind, bespoke, ...ARCHETYPES[kind] };
}
