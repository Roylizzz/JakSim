// Alien Incursion encounter archetypes (configurable design targets).
// Shared by simulation.js (DISASTERS), tripod-rig.js (locomotion + intelligence),
// tripod-mesh.js, alien-vortex.js (singularity dome), alien-volume.js (fluid),
// alien-projectile.js, alien-audio.js and ui.js.
//
// Scale is never a uniform multiplier. Each class carries its own mass, Froude
// number (gait), turn rate, foot pad, crush threshold and singularity envelope.
// Walk speed and step period follow dynamic similarity: v = sqrt(Fr * g * Lleg),
// T_swing ~ k * sqrt(Lleg / g). Load ~ mass (cube law, softened by alien alloy).
const G = 9.81;

export function recomputeAlienDerived(p) {
  const legLen = p.tripodHeight * 0.90;
  p.legLen = legLen;
  p.femurLen = legLen * 0.36;
  p.tibiaLen = legLen * 0.42;
  p.tarsusLen = legLen * 0.22;
  p.walkSpeed = Math.sqrt(p.froude * G * legLen);
  p.swingDur = p.swingK * Math.sqrt(legLen / G);
  return p;
}

function derive(p) {
  return recomputeAlienDerived({ ...p });
}

export const ALIEN_PROFILES = {
  colossus: derive({
    alien: true,
    kind: 'colossus',
    archetype: 'I',
    label: 'Colossus',
    subtitle: '200 m',
    tripodHeight: 200,
    tripodCount: 1,
    massKt: 42,
    froude: 0.085,
    swingK: 0.62,
    turnRate: 0.34,
    footPadR: 7.5,
    crushH: 76,
    stepOverH: 92,
    reach: 210,
    outer: 260,
    crater: 42,
    depth: 14,
    domeRx: 44,
    domeRy: 26,
    horizonR: 44,
    pullG: 185,
    power: 1.0,
    projectileSpeed: 2400,
    projectileR: 3.4,
    lifetime: 96,
    frame: 640,
    chargeDur: 2.2,
    compressDur: 0.10,
    releaseDur: 0.040,
    contactDur: 0.065,
    formDur: 0.22,
    riftDur: 8.6,
    collapseDur: 0.24,
    arrivalDur: 3.2,
  }),
  titan: derive({
    alien: true,
    kind: 'titan',
    archetype: 'II',
    label: 'Titan',
    subtitle: '450 m',
    tripodHeight: 450,
    tripodCount: 1,
    massKt: 310,
    froude: 0.055,
    swingK: 0.70,
    turnRate: 0.17,
    footPadR: 14.5,
    crushH: 170,
    stepOverH: 205,
    reach: 420,
    outer: 510,
    crater: 96,
    depth: 28,
    domeRx: 108,
    domeRy: 63,
    horizonR: 108,
    pullG: 235,
    power: 1.25,
    projectileSpeed: 3200,
    projectileR: 6.4,
    lifetime: 112,
    frame: 1180,
    chargeDur: 2.7,
    compressDur: 0.11,
    releaseDur: 0.045,
    contactDur: 0.072,
    formDur: 0.27,
    riftDur: 10.5,
    collapseDur: 0.28,
    arrivalDur: 4.2,
  }),
  incursion: derive({
    alien: true,
    kind: 'incursion',
    archetype: 'III',
    label: 'Titan Incursion',
    subtitle: '3× 450 m',
    tripodHeight: 450,
    tripodCount: 3,
    massKt: 310,
    froude: 0.055,
    swingK: 0.70,
    turnRate: 0.17,
    footPadR: 14.5,
    crushH: 170,
    stepOverH: 205,
    reach: 370,
    outer: 450,
    crater: 84,
    depth: 25,
    domeRx: 94,
    domeRy: 55,
    horizonR: 94,
    pullG: 220,
    power: 1.15,
    projectileSpeed: 3000,
    projectileR: 6.0,
    lifetime: 118,
    frame: 1650,
    chargeDur: 2.5,
    compressDur: 0.105,
    releaseDur: 0.042,
    contactDur: 0.068,
    formDur: 0.25,
    riftDur: 9.8,
    collapseDur: 0.28,
    arrivalDur: 4.2,
    groupSpacing: 820,
  }),
};

export const ALIEN_PROFILE_DEFAULTS = Object.freeze({
  colossus: Object.freeze({ ...ALIEN_PROFILES.colossus }),
  titan: Object.freeze({ ...ALIEN_PROFILES.titan }),
  incursion: Object.freeze({ ...ALIEN_PROFILES.incursion }),
});
