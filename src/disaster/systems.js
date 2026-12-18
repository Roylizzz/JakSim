import { createTerrain } from './terrain.js';
import { createDebris } from './debris.js';
import { createStructures } from './structures.js';
import { createDamageView } from './damage-view.js';
import { createVegetation } from './vegetation.js';
import { createMobility } from './mobility.js';
import { createEffects } from './effects.js';
import { createAcoustics } from './acoustics.js';
import { createOptics } from './optics.js';
import { createProps } from './props.js';
import { createQuake } from './quake.js';

// Terrain must be committed before contact, structural and mobility responses.
export const systems = {
  terrain: createTerrain, debris: createDebris, structures: createStructures,
  damageView: createDamageView, vegetation: createVegetation, props: createProps, mobility: createMobility,
  effects: createEffects, acoustics: createAcoustics, optics: createOptics, quake: createQuake,
};
