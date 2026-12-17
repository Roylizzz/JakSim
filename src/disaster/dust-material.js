// Material layer of the dust fluid: what the solver's fields look like.
// The solver (meteor-field.js, surge-layer.js) owns velocity, density
// (R=fine mineral, G=coarse grit, B=heat, A=soot/absorber) and transport;
// the raymarch (src/post/meteor-field.js) owns scattering, absorption,
// self-shadow, ToD/rain optics and HDR. This table is the optical identity
// in between, one preset per disaster on the same solver:
//   meteor       incandescent amber -> terracotta -> dusty beige + basalt char
//   nuclear      brilliant ivory -> pulverized concrete ash + charcoal soot core
//   earthquake   cold concrete/limestone dust (zero heat/soot)
//   fire         heavy buoyant hydrocarbon soot + ember glow
//   alien_vortex spectral crimson-magenta absorber & exotic emission
// Colours are hex strings; the ?dev panel edits them live.
const MATERIAL = Object.freeze({
  // sRGB picks; the shader works in linear light.
  meteor: Object.freeze({
    matHot: '#ffcf8a', matWarm: '#ff8a3d', matBody: '#a86b52', matAsh: '#b9aa98', matSoil: '#7d6a58', matSoot: '#2a221f',
    matGlow: 2.8, matGlowTau: 7, matHeat: .65, matAtmos: .55, matMottle: .45, matCoolTau: 14,
    matSootExt: .068, matPhaseG: .48, matWetDark: .4, matThermalBounce: .85,
  }),
  // Nuclear: starts as dark pulverized concrete GREY right at detonation (matBody,
  // calibrated against METEOR_LOOK.bright = 1.6) with deep absorbing charcoal soot
  // in channel A (matSoot), then transitions smoothly into weathered warm ash (matAsh).
  nuclear: Object.freeze({
    matHot: '#fff6e3', matWarm: '#ff9638', matBody: '#484b4f', matAsh: '#8e8982', matSoil: '#55514e', matSoot: '#161518',
    matGlow: 2.2, matGlowTau: 7.5, matHeat: .42, matAtmos: .52, matMottle: .44, matCoolTau: 14,
    matSootExt: .115, matPhaseG: .56, matWetDark: .38, matThermalBounce: 1,
  }),
  earthquake: Object.freeze({
    matHot: '#d9d4cb', matWarm: '#b8b2a8', matBody: '#b4afa7', matAsh: '#9e9a94', matSoil: '#756f68', matSoot: '#32302d',
    matGlow: 0, matGlowTau: 1, matHeat: .1, matAtmos: .62, matMottle: .35, matCoolTau: 8,
    matSootExt: .02, matPhaseG: .4, matWetDark: .44, matThermalBounce: 0,
  }),
  fire: Object.freeze({
    matHot: '#ffe3a8', matWarm: '#ff6a1a', matBody: '#4a433e', matAsh: '#3b393c', matSoil: '#2c2725', matSoot: '#141316',
    matGlow: 3.2, matGlowTau: 14, matHeat: .75, matAtmos: .45, matMottle: .5, matCoolTau: 16,
    matSootExt: .11, matPhaseG: .42, matWetDark: .2, matThermalBounce: 1.15,
  }),
  alien_vortex: Object.freeze({
    matHot: '#ffd1eb', matWarm: '#e01b5d', matBody: '#8f8b85', matAsh: '#7d7870', matSoil: '#695c4e', matSoot: '#221c20',
    matGlow: 3.6, matGlowTau: 24, matHeat: .65, matAtmos: .58, matMottle: .44, matCoolTau: 24,
    matSootExt: .068, matPhaseG: .48, matWetDark: .32, matThermalBounce: 1.25,
  }),
  // Rift Phase 3-4 hollow decompression: shaded on the exact meteor/nuclear raymarch path (zero fire glow).
  // Dense pulverized concrete grey with dark absorbing soot in rolling undersides, cooling into pale mineral ash.
  rift_aftermath: Object.freeze({
    matHot: '#d6d2cc', matWarm: '#aba6a0', matBody: '#7b7874', matAsh: '#c7c9cc', matSoil: '#5b5651', matSoot: '#211f22',
    matGlow: 0, matGlowTau: 1, matHeat: .18, matAtmos: .54, matMottle: .44, matCoolTau: 11,
    matSootExt: .074, matPhaseG: .48, matWetDark: .38, matThermalBounce: 0,
  }),
  stride: Object.freeze({
    matHot: '#d8d3ca', matWarm: '#b5afa6', matBody: '#969087', matAsh: '#7d7870', matSoil: '#695c4e', matSoot: '#252324',
    matGlow: 0, matGlowTau: 1, matHeat: .12, matAtmos: .58, matMottle: .42, matCoolTau: 8,
    matSootExt: .055, matPhaseG: .46, matWetDark: .42, matThermalBounce: .22,
  }),
});
export const DUST_MATERIAL_DEFAULTS = MATERIAL;
export const DUST_MATERIAL = Object.freeze(Object.fromEntries(Object.entries(MATERIAL).map(([k, v]) => [k, { ...v }])));
export const materialKind = size => size === 'localized' || size === 'regional' ? 'nuclear'
  : size === 'kecil' || size === 'besar' || size === 'raksasa' ? 'meteor'
  : size === 'crustal' || size === 'intraslab' || size === 'megathrust' || size === 'earthquake' ? 'earthquake'
  : size === 'fire' ? 'fire'
  : size === 'alien' || size === 'alien_vortex' ? 'alien_vortex'
  : size === 'rift_aftermath' ? 'rift_aftermath'
  : size === 'stride' ? 'stride' : null;
export const isHexColour = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

// Linear RGB of a hex colour into out (Vector4-like), w left as given.
export function writeColour(hex, out, w) {
  const n = parseInt(hex.slice(1), 16), lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
  return out.set(lin(n >> 16 & 255), lin(n >> 8 & 255), lin(n & 255), w);
}
