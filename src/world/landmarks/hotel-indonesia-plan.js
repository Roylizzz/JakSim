/* Hotel Indonesia: corrected 2026-12-16, see docs/research/thamrin-south-hotels.md.
   Ramayana is the long E-W green ribbon, Ganesha the shorter N-S white face.
   HI_SLAB/HI_WING denote directions as before, not heights. All in world metres.
   Pool access floor numbers are hotel labels, not a height in storeys above
   the mall roof. The garden sits on w120691243 west of the oval roof. */
export const HI_FOOTPRINT_ID = 'w120691276';

export const HI_SLAB = {
  x0: -618.0, x1: -598.0, z0: 1241.6, z1: 1336.0,
  ground: 5.2, floorH: 3.45, floors: 7, parapet: .92, endWall: 1.2,
};
export const hiSlabRoof = () => HI_SLAB.ground + HI_SLAB.floorH * HI_SLAB.floors;

export const HI_WING = {
  x0: -659, x1: -531.6, z0: 1336.0, z1: 1349.0,
  ground: 5.15, floorH: 3.3, floors: 13, vaults: 6, vaultRise: 1.75, vaultFrom: -595.5,
  endWall: { x0: -533.4, x1: -531.6, top: 52.0 },
  sign: { text: 'KEMPINSKI', charH: 1.7, depth: 0.18 },
};
export const hiWingRoof = () => HI_WING.ground + HI_WING.floorH * HI_WING.floors;

export const HI_TERRACE = { x0: -582.2, x1: -557.4, z0: 1326.0, z1: 1336.0, h: 8.2 };
export const HI_LOBBY = { x0: -598.0, x1: -588.3, z0: 1269.4, z1: 1302.4, h: 9.6 };
export const HI_PORTE = { x0: -588.3, x1: -579.0, z0: 1276.0, z1: 1296.0, y: 5.4, colX: -579.6, cols: [1277.2, 1286.0, 1294.8] };

/* Podium west of the slab: the OSM ring clipped at the slab's west face. */
export const HI_PODIUM = {
  ring: [[-655, 1242], [-619.5, 1235], [-618.0, 1239.8], [-618.0, 1336], [-659, 1336], [-659, 1327], [-654.5, 1326.5], [-655.5, 1261]],
  h: 35.2,
  oval: { cx: -632.5, cz: 1285.0, rx: 8.6, rz: 12.8, rise: 3.2 },
  skylight: { cx: -633.0, cz: 1326.4, w: 13.0, d: 9.4, rise: 3.0 },
};

export const HI_GARDEN = {
  x0:-680, x1:-659.5, z0:1273, z1:1336, deck:HI_PODIUM.h+1.84,
  // coping boundary, metres around (-668, 1310); inferred from aerial + operator photos
  pool:[[-4.5,-7],[-4,-8.7],[-2,-10],[1.4,-10.2],[3.1,-9.4],[3.9,-8],[3.9,-4.1],
    [5.2,-1.2],[5.2,5],[4.6,7.7],[3.6,9.1],[2.1,9.8],[-.6,9.8],[-2,9.1],[-2.9,7.6],
    [-3.1,2.8],[-4.7,0],[-4.7,-3.8],[-4.2,-5.1]],
};

export const rectRing = ({ x0, x1, z0, z1 }) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export function slabFloors() {
  const o = [];
  for (let i = 0; i <= HI_SLAB.floors; i++) o.push(HI_SLAB.ground + i * HI_SLAB.floorH);
  return o;
}
export function wingVaults() {
  const W = HI_WING, span = (W.endWall.x0 - W.vaultFrom) / W.vaults, o = [];
  for (let i = 0; i < W.vaults; i++) o.push({ x0: W.vaultFrom + i * span, x1: W.vaultFrom + (i + 1) * span });
  return o;
}

/* [x0, x1, z0, z1]: crowns stay off the porte-cochere roof and the lobby roof edge. */
export const HI_NO_TREE_RECTS = Object.freeze([
  [-590.5, -576.2, 1271.0, 1301.0],
]);
