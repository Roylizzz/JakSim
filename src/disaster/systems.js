import { createTerrain } from './terrain.js';
import { createDebris } from './debris.js';
import { createMultiphysics } from './multiphysics.js';
import { createFractureLattice } from './fracture-lattice.js';
import { createGranularMPM } from './granular-mpm.js';
import { createStructures } from './structures.js';
import { createDamageView } from './damage-view.js';
import { createVegetation } from './vegetation.js';
import { createMobility } from './mobility.js';
import { createEffects } from './effects.js';
import { createAcoustics } from './acoustics.js';
import { createOptics } from './optics.js';
import { createProps } from './props.js';
import { createQuake } from './quake.js';
import { createAlienIncursion } from './alien-incursion.js';

// Terrain & debris/multiphysics initialize before structural, mobility, fluid and alien responders.
export const systems = {
  terrain: createTerrain, debris: createDebris, multiphysics: createMultiphysics, lattice: createFractureLattice, granular: createGranularMPM,
  structures: createStructures, damageView: createDamageView, vegetation: createVegetation, props: createProps,
  mobility: createMobility, effects: createEffects, acoustics: createAcoustics, optics: createOptics,
  quake: createQuake, alien: createAlienIncursion,
};
