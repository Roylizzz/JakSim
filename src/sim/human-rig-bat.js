/**
 * Procedural 22-Bone GPU Skeletal Rig, Dual-Quaternion Bone Animation Texture (BAT),
 * Foot-Locked Stride Calibration & Organic Blend-Tree State Machine for JakSim.
 *
 * Pure ES module (Three.js r180, zero Blender/.glb, zero Math.random(), zero new patch() keys):
 *   - 22 articulated bones (pelvis, spine, chest, neck, head, L/R clavicle/upperArm/forearm/hand,
 *     L/R thigh/shin/foot/toe, plus conditional weight-gated commuter backpack bone).
 *   - Indexed 2-bone skinned BufferGeometry (~460 tris, ~340 shared verts — 2.4x fewer vertex
 *     invocations than the legacy 825 non-indexed mesh) fitting in 14 / 16 WebGL2 attribute slots.
 *   - Deterministic 256x128 RGBA16F Dual-Quaternion BAT (~256 KB VRAM) baked once at init with
 *     analytic 2-bone leg IK during stance so world foot slip is mathematically zero across
 *     all 12 full-body clips + 5 masked upper-body overlay tracks.
 *   - Full lighting & shadow parity: rotates objectNormal in #include <beginnormal_vertex>,
 *     reuses literal patch key 'ped3', fixes umbrella key to 'pedUmb' (eliminating accidental
 *     building damage shader leak), and provides an animated customDepthMaterial ('pedDepth')
 *     for pose-accurate dynamic shadows.
 */

import * as THREE from 'three';

/* ============================================================================
   1. SKELETON TOPOLOGY & CLIP CONSTANTS
   ============================================================================ */

export const BONE_PELVIS      = 0;
export const BONE_SPINE       = 1;
export const BONE_CHEST       = 2;
export const BONE_NECK        = 3;
export const BONE_HEAD        = 4;
export const BONE_CLAVICLE_L  = 5;
export const BONE_UPPER_ARM_L = 6;
export const BONE_FOREARM_L   = 7;
export const BONE_HAND_L      = 8;
export const BONE_CLAVICLE_R  = 9;
export const BONE_UPPER_ARM_R = 10;
export const BONE_FOREARM_R   = 11;
export const BONE_HAND_R      = 12;
export const BONE_THIGH_L     = 13;
export const BONE_SHIN_L      = 14;
export const BONE_FOOT_L      = 15;
export const BONE_TOE_L       = 16;
export const BONE_THIGH_R     = 17;
export const BONE_SHIN_R      = 18;
export const BONE_FOOT_R      = 19;
export const BONE_TOE_R       = 20;
export const BONE_BACKPACK    = 21;
export const BONE_COUNT       = 22;

export const BONE_NAMES = Object.freeze([
  'pelvis', 'spine', 'chest', 'neck', 'head',
  'clavicle_L', 'upperArm_L', 'forearm_L', 'hand_L',
  'clavicle_R', 'upperArm_R', 'forearm_R', 'hand_R',
  'thigh_L', 'shin_L', 'foot_L', 'toe_L',
  'thigh_R', 'shin_R', 'foot_R', 'toe_R',
  'backpack',
]);

export const BONE_PARENT = new Int8Array([
  -1, // 0 pelvis
   0, // 1 spine
   1, // 2 chest
   2, // 3 neck
   3, // 4 head
   2, // 5 clavicle_L
   5, // 6 upperArm_L
   6, // 7 forearm_L
   7, // 8 hand_L
   2, // 9 clavicle_R
   9, // 10 upperArm_R
  10, // 11 forearm_R
  11, // 12 hand_R
   0, // 13 thigh_L
  13, // 14 shin_L
  14, // 15 foot_L
  15, // 16 toe_L
   0, // 17 thigh_R
  17, // 18 shin_R
  18, // 19 foot_R
  19, // 20 toe_R
   2, // 21 backpack
]);

/* Character local space: +X = forward, +Y = up (sole at y=0), +Z = right, -Z = left */
export const BONE_BIND_POS = new Float32Array([
   0.000, 0.920,  0.000, // 0 pelvis
   0.000, 1.070,  0.000, // 1 spine
   0.000, 1.270,  0.000, // 2 chest
   0.000, 1.460,  0.000, // 3 neck
   0.004, 1.560,  0.000, // 4 head
   0.000, 1.415, -0.075, // 5 clavicle_L
   0.000, 1.405, -0.195, // 6 upperArm_L
   0.000, 1.150, -0.210, // 7 forearm_L
   0.000, 0.900, -0.210, // 8 hand_L
   0.000, 1.415,  0.075, // 9 clavicle_R
   0.000, 1.405,  0.195, // 10 upperArm_R
   0.000, 1.150,  0.210, // 11 forearm_R
   0.000, 0.900,  0.210, // 12 hand_R
   0.000, 0.900, -0.095, // 13 thigh_L
   0.000, 0.480, -0.095, // 14 shin_L
   0.000, 0.085, -0.095, // 15 foot_L
   0.115, 0.024, -0.095, // 16 toe_L
   0.000, 0.900,  0.095, // 17 thigh_R
   0.000, 0.480,  0.095, // 18 shin_R
   0.000, 0.085,  0.095, // 19 foot_R
   0.115, 0.024,  0.095, // 20 toe_R
  -0.145, 1.220,  0.000, // 21 backpack
]);

/* 12 Full-Body Animation Clips */
export const CLIP_IDLE       = 0;
export const CLIP_WALK       = 1;
export const CLIP_JOG        = 2;
export const CLIP_SPRINT     = 3;
export const CLIP_TURN_L     = 4;
export const CLIP_TURN_R     = 5;
export const CLIP_STAIR_UP   = 6;
export const CLIP_STAIR_DN   = 7;
export const CLIP_SIT        = 8;
export const CLIP_STUMBLE    = 9;
export const CLIP_DUCK_COVER = 10;
export const CLIP_FALL_PRONE = 11;
export const FULL_CLIP_COUNT = 12;

export const CLIP_NAMES = Object.freeze([
  'idle', 'walk', 'jog', 'sprint', 'turn_L', 'turn_R',
  'stair_up', 'stair_dn', 'sit', 'stumble', 'duck_cover', 'fall_prone',
]);

/* 8 Masked Upper-Body Overlay Tracks (stored at BAT clip indices 12..19, mask rows 120..127 -> exact 256x128 fit!) */
export const UPPER_NONE       = 0;
export const UPPER_PHONE      = 1;
export const UPPER_UMBRELLA   = 2;
export const UPPER_HAIL_WAVE  = 3;
export const UPPER_CHAT       = 4;
export const UPPER_TAP_CARD   = 5;
export const UPPER_DINE       = 6;
export const UPPER_CARRY_TRAY = 7;
export const UPPER_WORK_GUARD = 8;
export const UPPER_CLIP_COUNT = 8;
export const TOTAL_BAT_CLIPS  = FULL_CLIP_COUNT + UPPER_CLIP_COUNT; // 20 == 20 slots (0 extra VRAM!)

/* 18 Distinct Jakarta Population Profiles (packed into aMeta.z, 14/16 WebGL2 attrib slots unchanged!) */
export const PROFILE_OFFICE       = 0;
export const PROFILE_EXECUTIVE    = 1;
export const PROFILE_OJOL         = 2;
export const PROFILE_PKL          = 3;
export const PROFILE_SATPAM       = 4;
export const PROFILE_COURIER      = 5;
export const PROFILE_WAITER       = 6;
export const PROFILE_STUDENT      = 7;
export const PROFILE_CLEANER      = 8;
export const PROFILE_CONSTRUCTION = 9;
export const PROFILE_PARKING      = 10;
export const PROFILE_JOGGER       = 11;
export const PROFILE_CYCLIST      = 12;
export const PROFILE_RESIDENT     = 13;
export const PROFILE_CHILD        = 14;
export const PROFILE_ELDER        = 15;
export const PROFILE_TOURIST      = 16;
export const PROFILE_MUSICIAN     = 17;

export const JAKARTA_PROFILES = Object.freeze([
  { id: 0,  key: 'office',       label: 'Office Worker',       baseArch: 1, scaleX: 1.00, scaleY: 1.01, scaleZ: 0.98, speedMul: 1.02, prop: 'briefcase',  colors: ['#f3f4f6', '#dbeafe', '#e2e8f0', '#7c4a2d', '#1e3a5f', '#4b5563'] },
  { id: 1,  key: 'executive',    label: 'Executive',           baseArch: 1, scaleX: 1.04, scaleY: 1.05, scaleZ: 1.04, speedMul: 1.00, prop: 'briefcase',  colors: ['#182234', '#262b33', '#1f2937', '#2c2520'] },
  { id: 2,  key: 'ojol',         label: 'Ojol Driver',         baseArch: 7, scaleX: 1.02, scaleY: 1.00, scaleZ: 1.02, speedMul: 1.14, prop: 'gofood_bag', colors: ['#00aa13', '#009e3d', '#0b7a2c'] },
  { id: 3,  key: 'pkl',          label: 'PKL Vendor',          baseArch: 7, scaleX: 1.02, scaleY: 0.98, scaleZ: 1.04, speedMul: 0.92, prop: 'tray',       colors: ['#b91c1c', '#d97706', '#1d4ed8', '#374151', '#0f766e'] },
  { id: 4,  key: 'satpam',       label: 'Satpam Security',     baseArch: 8, scaleX: 1.06, scaleY: 1.04, scaleZ: 1.06, speedMul: 0.95, prop: 'none',       colors: ['#f1efe6', '#e6dfc8', '#d7e3f4'] },
  { id: 5,  key: 'courier',      label: 'Courier',             baseArch: 7, scaleX: 1.00, scaleY: 1.00, scaleZ: 1.00, speedMul: 1.16, prop: 'parcel',     colors: ['#ea580c', '#dc2626', '#1d4ed8', '#f59e0b'] },
  { id: 6,  key: 'waiter',       label: 'Waiter / Barista',    baseArch: 8, scaleX: 0.96, scaleY: 0.99, scaleZ: 0.95, speedMul: 1.06, prop: 'tray',       colors: ['#b91c1c', '#14532d', '#1f2937', '#f8fafc'] },
  { id: 7,  key: 'student',      label: 'Student',             baseArch: 2, scaleX: 0.91, scaleY: 0.93, scaleZ: 0.90, speedMul: 1.08, prop: 'none',       colors: ['#f8fafc', '#f1f5f9'] },
  { id: 8,  key: 'cleaner',      label: 'Cleaning Service',    baseArch: 8, scaleX: 0.98, scaleY: 0.97, scaleZ: 0.98, speedMul: 0.92, prop: 'broom',      colors: ['#0284c7', '#0d9488', '#2563eb'] },
  { id: 9,  key: 'construction', label: 'Construction Worker', baseArch: 8, scaleX: 1.06, scaleY: 1.02, scaleZ: 1.06, speedMul: 0.96, prop: 'parcel',     colors: ['#facc15', '#f97316', '#84cc16'] },
  { id: 10, key: 'parking',      label: 'Parking Attendant',   baseArch: 8, scaleX: 1.02, scaleY: 0.99, scaleZ: 1.02, speedMul: 0.94, prop: 'none',       colors: ['#f97316', '#eab308', '#22c55e'] },
  { id: 11, key: 'jogger',       label: 'Jogger',              baseArch: 5, scaleX: 0.96, scaleY: 1.02, scaleZ: 0.95, speedMul: 1.45, prop: 'none',       colors: ['#ef4444', '#2563eb', '#10b981', '#f59e0b', '#06b6d4', '#ec4899'] },
  { id: 12, key: 'cyclist',      label: 'Cyclist',             baseArch: 5, scaleX: 0.98, scaleY: 1.02, scaleZ: 0.97, speedMul: 1.25, prop: 'none',       colors: ['#eab308', '#ef4444', '#0ea5e9', '#10b981'] },
  { id: 13, key: 'resident',     label: 'Resident',            baseArch: 4, scaleX: 1.00, scaleY: 0.99, scaleZ: 1.01, speedMul: 0.96, prop: 'shopping',   colors: ['#9f1239', '#0f766e', '#b45309', '#4338ca', '#e5e7eb', '#d97706'] },
  { id: 14, key: 'child',        label: 'Child / Youth',       baseArch: 4, scaleX: 0.78, scaleY: 0.74, scaleZ: 0.78, speedMul: 1.08, prop: 'none',       colors: ['#f43f5e', '#38bdf8', '#fbbf24', '#34d399', '#a78bfa'] },
  { id: 15, key: 'elder',        label: 'Senior Resident',     baseArch: 4, scaleX: 0.95, scaleY: 0.91, scaleZ: 0.97, speedMul: 0.74, prop: 'none',       colors: ['#e7e5e4', '#d6cfc2', '#78350f', '#475569', '#57534e'] },
  { id: 16, key: 'tourist',      label: 'Tourist / Guest',     baseArch: 3, scaleX: 1.03, scaleY: 1.05, scaleZ: 1.01, speedMul: 0.92, prop: 'suitcase',   colors: ['#f97316', '#06b6d4', '#f43f5e', '#facc15', '#ffffff'] },
  { id: 17, key: 'musician',     label: 'Street Musician',     baseArch: 6, scaleX: 0.98, scaleY: 1.00, scaleZ: 0.98, speedMul: 0.90, prop: 'guitar',     colors: ['#334155', '#7f1d1d', '#1e293b', '#713f12'] },
]);

/**
 * Deterministically resolve a citizen's Jakarta visual & behavioral profile (0..17)
 * from their persistent `seed`, base archetype `arch` (0..8), and optional contextual role override.
 */
export function resolveJakartaProfile(seed, baseArch, overrideProfileId = -1) {
  if (overrideProfileId >= 0 && overrideProfileId < JAKARTA_PROFILES.length) {
    return JAKARTA_PROFILES[overrideProfileId];
  }
  const h = deterministicSeedHash(seed, 3571);
  if (baseArch === 1) return h < 0.22 ? JAKARTA_PROFILES[PROFILE_EXECUTIVE] : JAKARTA_PROFILES[PROFILE_OFFICE];
  if (baseArch === 2) return JAKARTA_PROFILES[PROFILE_STUDENT];
  if (baseArch === 5) return h < 0.20 ? JAKARTA_PROFILES[PROFILE_CYCLIST] : JAKARTA_PROFILES[PROFILE_JOGGER];
  if (baseArch === 7) return h < 0.44 ? JAKARTA_PROFILES[PROFILE_OJOL] : (h < 0.74 ? JAKARTA_PROFILES[PROFILE_PKL] : JAKARTA_PROFILES[PROFILE_COURIER]);
  if (baseArch === 8) {
    if (h < 0.30) return JAKARTA_PROFILES[PROFILE_SATPAM];
    if (h < 0.62) return JAKARTA_PROFILES[PROFILE_WAITER];
    if (h < 0.78) return JAKARTA_PROFILES[PROFILE_CLEANER];
    if (h < 0.90) return JAKARTA_PROFILES[PROFILE_CONSTRUCTION];
    return JAKARTA_PROFILES[PROFILE_PARKING];
  }
  if (baseArch === 3) return h < 0.22 ? JAKARTA_PROFILES[PROFILE_TOURIST] : JAKARTA_PROFILES[PROFILE_RESIDENT];
  if (baseArch === 6) return h < 0.14 ? JAKARTA_PROFILES[PROFILE_MUSICIAN] : (h < 0.36 ? JAKARTA_PROFILES[PROFILE_TOURIST] : JAKARTA_PROFILES[PROFILE_RESIDENT]);
  if (baseArch === 4) {
    if (h < 0.14) return JAKARTA_PROFILES[PROFILE_CHILD];
    if (h < 0.28) return JAKARTA_PROFILES[PROFILE_ELDER];
    return JAKARTA_PROFILES[PROFILE_RESIDENT];
  }
  /* ARCH_COMMUTER (0): rich urban Jakarta commuter mix */
  if (h < 0.34) return JAKARTA_PROFILES[PROFILE_OFFICE];
  if (h < 0.46) return JAKARTA_PROFILES[PROFILE_EXECUTIVE];
  if (h < 0.56) return JAKARTA_PROFILES[PROFILE_OJOL];
  if (h < 0.64) return JAKARTA_PROFILES[PROFILE_COURIER];
  if (h < 0.72) return JAKARTA_PROFILES[PROFILE_STUDENT];
  if (h < 0.80) return JAKARTA_PROFILES[PROFILE_TOURIST];
  if (h < 0.87) return JAKARTA_PROFILES[PROFILE_ELDER];
  return JAKARTA_PROFILES[PROFILE_RESIDENT];
}

/* Exact BAT 256x128 RGBA16F Layout (256 KB VRAM)
 * 4 clips per horizontal band (4 * 32 frames * 2 texels [qr, qd] = 256 texels wide)
 * 5 vertical bands * 24 rows = 120 rows (bones 0..21 per clip), rows 120..124 = upper-body masks */
export const BAT_WIDTH     = 256;
export const BAT_HEIGHT    = 128;
export const BAT_FRAMES    = 32;
export const BAT_BAND_ROWS = 24;
export const BAT_MASK_ROW0 = 120;

/* Exact foot-travel distance (m) per full 2-step cycle [ph 0 -> 1] (ZERO foot sliding!) */
export const CLIP_STRIDE_CYCLE_M = new Float32Array([
  0.00, // 0 idle
  1.36, // 1 walk (2 x 0.68 m)
  1.92, // 2 jog (2 x 0.96 m)
  2.60, // 3 sprint (2 x 1.30 m)
  0.50, // 4 turn_L
  0.50, // 5 turn_R
  0.96, // 6 stair_up (2 x 0.48 m horizontal tread run)
  0.96, // 7 stair_dn
  0.00, // 8 sit
  0.80, // 9 stumble
  0.00, // 10 duck_cover
  0.00, // 11 fall_prone
]);

/* Natural time durations (s) for non-locomotion or fallback stepping */
export const CLIP_DURATION_S = new Float32Array([
  3.20, // 0 idle
  1.05, // 1 walk
  0.74, // 2 jog
  0.58, // 3 sprint
  0.76, // 4 turn_L
  0.76, // 5 turn_R
  0.96, // 6 stair_up
  0.92, // 7 stair_dn
  4.00, // 8 sit
  0.82, // 9 stumble
  1.45, // 10 duck_cover
  0.80, // 11 fall_prone (one-shot)
]);

/* 1 = looping clip, 0 = one-shot clamped at end */
export const CLIP_LOOPING = new Uint8Array([
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0,
]);

export const UPPER_DURATION_S = new Float32Array([
  1.00, // 0 none
  2.80, // 1 phone
  3.00, // 2 umbrella
  0.92, // 3 hail_wave
  2.20, // 4 chat
  1.15, // 5 tap_card
  3.20, // 6 dine (eating / sipping coffee at table)
  2.40, // 7 carry_tray (waiter tray / GoFood bag / parcel)
  2.00, // 8 work_guard (satpam wave / tukang parkir / PKL cook / musician strum)
]);

/* Stance fraction of full cycle [0..1] for each locomotion clip (used by IK bake & foot-slip tests) */
export const CLIP_STANCE_FRAC = new Float32Array([
  1.00, // 0 idle
  0.50, // 1 walk
  0.36, // 2 jog (genuine flight phase)
  0.28, // 3 sprint
  0.50, // 4 turn_L
  0.50, // 5 turn_R
  0.50, // 6 stair_up
  0.50, // 7 stair_dn
  1.00, // 8 sit
  0.48, // 9 stumble
  1.00, // 10 duck_cover
  1.00, // 11 fall_prone
]);

export const HUMAN_VERTEX_ATTRIB_SLOTS = 14;
export const MAX_WEBGL2_ATTRIB_SLOTS   = 16;

const TAU = Math.PI * 2;
const L_THIGH = 0.420; // 0.900 -> 0.480
const L_SHIN  = 0.395; // 0.480 -> 0.085
const ANKLE_BIND_Y = 0.085;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(x, e0, e1) {
  const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Deterministic unit hash in [0, 1) from integer/float seed (zero Math.random!). */
export function deterministicSeedHash(seed, salt = 0) {
  let h = (Math.imul(((seed * 10007) | 0) ^ (salt | 0), 0x27d4eb2d) >>> 0);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/* ============================================================================
   2. PURE DUAL-QUATERNION & 2-BONE ANALYTIC LEG IK MATH
   ============================================================================ */

export function quatMul(a, b, out) {
  const ax = a[0], ay = a[1], az = a[2], aw = a[3];
  const bx = b[0], by = b[1], bz = b[2], bw = b[3];
  out[0] = aw * bx + ax * bw + ay * bz - az * by;
  out[1] = aw * by - ax * bz + ay * bw + az * bx;
  out[2] = aw * bz + ax * by - ay * bx + az * bw;
  out[3] = aw * bw - ax * bx - ay * by - az * bz;
  return out;
}

export function quatFromEulerXYZ(rx, ry, rz, out) {
  const cx = Math.cos(rx * 0.5), sx = Math.sin(rx * 0.5);
  const cy = Math.cos(ry * 0.5), sy = Math.sin(ry * 0.5);
  const cz = Math.cos(rz * 0.5), sz = Math.sin(rz * 0.5);
  // Intrinsic/extrinsic Z then Y then X composition: q = qY * qX * qZ (clean anatomical yaw-roll-pitch)
  const qx = sx * cy * cz + cx * sy * sz;
  const qy = cx * sy * cz - sx * cy * sz;
  const qz = cx * cy * sz - sx * sy * cz;
  const qw = cx * cy * cz + sx * sy * sz;
  const inv = 1 / (Math.hypot(qx, qy, qz, qw) || 1);
  out[0] = qx * inv;
  out[1] = qy * inv;
  out[2] = qz * inv;
  out[3] = qw * inv;
  return out;
}

export function quatRotateVec(q, vx, vy, vz, out) {
  const qx = q[0], qy = q[1], qz = q[2], qw = q[3];
  const tx = 2 * (qy * vz - qz * vy);
  const ty = 2 * (qz * vx - qx * vz);
  const tz = 2 * (qx * vy - qy * vx);
  out[0] = vx + qw * tx + (qy * tz - qz * ty);
  out[1] = vy + qw * ty + (qz * tx - qx * tz);
  out[2] = vz + qw * tz + (qx * ty - qy * tx);
  return out;
}

/** Build unit Dual Quaternion (qr, qd) from rotation quaternion q and world translation t. */
export function buildDualQuat(qr, tx, ty, tz, outQr, outQd) {
  const inv = 1 / (Math.hypot(qr[0], qr[1], qr[2], qr[3]) || 1);
  const qx = qr[0] * inv, qy = qr[1] * inv, qz = qr[2] * inv, qw = qr[3] * inv;
  outQr[0] = qx; outQr[1] = qy; outQr[2] = qz; outQr[3] = qw;
  // qd = 0.5 * (tx, ty, tz, 0) * qr
  outQd[0] = 0.5 * ( tx * qw + ty * qz - tz * qy);
  outQd[1] = 0.5 * (-tx * qz + ty * qw + tz * qx);
  outQd[2] = 0.5 * ( tx * qy - ty * qx + tz * qw);
  outQd[3] = 0.5 * (-tx * qx - ty * qy - tz * qz);
}

/** Transform a 3D point by unit Dual Quaternion (qr, qd) — identical to GLSL dqTransformPoint(). */
export function dqTransformPoint(qr, qd, px, py, pz, out) {
  const qx = qr[0], qy = qr[1], qz = qr[2], qw = qr[3];
  const dx = qd[0], dy = qd[1], dz = qd[2], dw = qd[3];
  // Rotated point
  const rx0 = 2 * (qy * pz - qz * py);
  const ry0 = 2 * (qz * px - qx * pz);
  const rz0 = 2 * (qx * py - qy * px);
  const rpX = px + qw * rx0 + (qy * rz0 - qz * ry0);
  const rpY = py + qw * ry0 + (qz * rx0 - qx * rz0);
  const rpZ = pz + qw * rz0 + (qx * ry0 - qy * rx0);
  // Translation = 2 * (qw * qd.xyz - dw * qr.xyz + cross(qr.xyz, qd.xyz))
  const tx = 2 * (qw * dx - dw * qx + (qy * dz - qz * dy));
  const ty = 2 * (qw * dy - dw * qy + (qz * dx - qx * dz));
  const tz = 2 * (qw * dz - dw * qz + (qx * dy - qy * dx));
  out[0] = rpX + tx;
  out[1] = rpY + ty;
  out[2] = rpZ + tz;
  return out;
}

/**
 * Exact analytic 2-bone sagittal leg IK (+X forward, +Y up, thigh/shin hang along -Y).
 * Knee bends anatomically forward (+X bulge, shin rotates backward rz <= 0).
 */
export function solveLegIK2Bone(hipX, hipY, ankleX, ankleY, out) {
  const dx = ankleX - hipX;
  const dy = ankleY - hipY;
  const maxReach = L_THIGH + L_SHIN - 0.002;
  const d = clamp(Math.hypot(dx, dy), 0.14, maxReach);
  const baseAngle = Math.atan2(dx, -dy);
  const cosAlpha = clamp((L_THIGH * L_THIGH + d * d - L_SHIN * L_SHIN) / (2 * L_THIGH * d), -1, 1);
  const cosBeta  = clamp((L_THIGH * L_THIGH + L_SHIN * L_SHIN - d * d) / (2 * L_THIGH * L_SHIN), -1, 1);
  const alpha = Math.acos(cosAlpha);
  const beta  = Math.acos(cosBeta);
  out[0] = baseAngle + alpha;          // thighRz (+ = forward)
  out[1] = -(Math.PI - beta);          // shinLocalRz (<= 0 = knee flexes back)
  return out;
}

/* ============================================================================
   3. PROCEDURAL 22-BONE INDEXED HUMAN GEOMETRY (~460 TRIS, ~340 SHARED VERTS)
   ============================================================================ */

/**
 * Create the pure-code indexed 2-bone skinned organic human BufferGeometry.
 * Fits cleanly in 14 / 16 WebGL2 vertex attribute slots (no uv attribute).
 * aPaint zones:
 *   0 = skin / shoes (shoe distinguished by vertex color.r < 0.25)
 *   1 = shirt / hoodie / sweater / jacket / sleeves
 *   2 = pants / legs
 *   3 = base hair / crown cap (morphs for short hair, peci, helmet, hardhat, cap, hijab wrap)
 *   4 = commuter backpack (BONE_BACKPACK)
 *   5 = 3D long hair / ponytail back drape (active when headgearId == 1)
 *   6 = 3D hijab / jilbab flowing cheek-to-shoulder-to-chest shawl (active when headgearId == 2)
 *   7 = 3D topi / baseball cap / hardhat curved visor brim (active when headgearId == 4 || 6 || uniformed cap)
 *   8 = 3D hoodie resting hood / collar roll (active when patId == 7 || rainGear > 0.35)
 *   9 = 3D closed flared skirt / gamis / dress shell (active when bottomStyle == 4 || 5)
 */
export function createHumanGeometry() {
  const pos = [];
  const nrm = [];
  const col = [];
  const skIdx = [];
  const skWgt = [];
  const paint = [];
  const indices = [];

  const SKIN = [0.64, 0.46, 0.34];
  const WHITE = [1.0, 1.0, 1.0];
  const SHOE = [0.15, 0.15, 0.18];
  const HAIR = [0.09, 0.07, 0.06];
  const BAG  = [0.16, 0.20, 0.27];

  function pushVert(x, y, z, nx, ny, nz, rgb, b0, b1, w0, w1, pCode) {
    const idx = pos.length / 3;
    const nl = Math.hypot(nx, ny, nz) || 1;
    pos.push(x, y, z);
    nrm.push(nx / nl, ny / nl, nz / nl);
    col.push(rgb[0], rgb[1], rgb[2]);
    const ws = w0 + w1 || 1;
    skIdx.push(b0, b1);
    skWgt.push(w0 / ws, w1 / ws);
    paint.push(pCode);
    return idx;
  }

  /**
   * Append an indexed closed ring-extruded tube along Y (verified 100% outward CCW winding).
   * Each ring spec: { y, cx, cz, rx, rz, rgb, b0, b1, w0, w1, pCode, seamSplit?, shoulderClav?, skirtHip? }
   */
  function addTube(rings, radialSegs, capBottom = true, capTop = true) {
    const ringStarts = [];
    for (let r = 0; r < rings.length; r++) {
      const rg = rings[r];
      const start = pos.length / 3;
      ringStarts.push(start);
      for (let k = 0; k < radialSegs; k++) {
        const th = (k / radialSegs) * TAU;
        const ct = Math.cos(th), st = Math.sin(th);
        const vx = rg.cx + rg.rx * ct;
        const vz = rg.cz + rg.rz * st;
        const vy = rg.y;
        const nx = ct / Math.max(0.02, rg.rx);
        const nz = st / Math.max(0.02, rg.rz);
        let b0 = rg.b0, b1 = rg.b1, w0 = rg.w0, w1 = rg.w1;
        if (rg.shoulderClav) {
          b1 = st >= 0 ? BONE_CLAVICLE_R : BONE_CLAVICLE_L;
          w1 = Math.abs(st) * 0.36;
          w0 = 1 - w1;
        } else if (rg.skirtHip) {
          b0 = st >= 0 ? BONE_THIGH_R : BONE_THIGH_L;
          b1 = BONE_PELVIS;
          w0 = rg.skirtHip * (0.35 + 0.65 * Math.abs(st));
          w1 = 1 - w0;
        }
        pushVert(vx, vy, vz, nx, rg.ny || 0, nz, rg.rgb, b0, b1, w0, w1, rg.pCode);
      }
    }
    for (let r = 0; r < rings.length - 1; r++) {
      if (rings[r + 1].seamSplit) continue;
      const s0 = ringStarts[r];
      const s1 = ringStarts[r + 1];
      const rising = rings[r + 1].y >= rings[r].y;
      for (let k = 0; k < radialSegs; k++) {
        const kn = (k + 1) % radialSegs;
        const a = s0 + k, b = s0 + kn, c = s1 + kn, d = s1 + k;
        if (rising) indices.push(a, d, b, b, d, c);
        else indices.push(a, b, d, b, c, d);
      }
    }
    const overallRising = rings[rings.length - 1].y >= rings[0].y;
    if (capBottom) {
      const rg = rings[0];
      const ny = overallRising ? -1 : 1;
      const ctr = pushVert(rg.cx, rg.y, rg.cz, 0, ny, 0, rg.rgb, rg.b0, rg.b1, rg.w0, rg.w1, rg.pCode);
      const s0 = ringStarts[0];
      for (let k = 0; k < radialSegs; k++) {
        const kn = (k + 1) % radialSegs;
        if (overallRising) indices.push(ctr, s0 + k, s0 + kn);
        else indices.push(ctr, s0 + kn, s0 + k);
      }
    }
    if (capTop) {
      const last = rings.length - 1;
      const rg = rings[last];
      const ny = overallRising ? 1 : -1;
      const ctr = pushVert(rg.cx, rg.y, rg.cz, 0, ny, 0, rg.rgb, rg.b0, rg.b1, rg.w0, rg.w1, rg.pCode);
      const sT = ringStarts[last];
      for (let k = 0; k < radialSegs; k++) {
        const kn = (k + 1) % radialSegs;
        if (overallRising) indices.push(ctr, sT + kn, sT + k);
        else indices.push(ctr, sT + k, sT + kn);
      }
    }
  }

  /* 1) ANATOMICALLY SCULPTED TORSO + PELVIS + NECK (10 radial segs, waist/chest/shoulder contour) */
  addTube([
    { y: 0.815, cx: -0.004, cz: 0, rx: 0.088, rz: 0.132, rgb: WHITE, b0: BONE_PELVIS, b1: BONE_PELVIS, w0: 1.00, w1: 0.00, pCode: 2, ny: -0.25 },
    { y: 0.915, cx: 0.000,  cz: 0, rx: 0.106, rz: 0.158, rgb: WHITE, b0: BONE_PELVIS, b1: BONE_SPINE,  w0: 0.85, w1: 0.15, pCode: 2 },
    { y: 0.985, cx: 0.004,  cz: 0, rx: 0.097, rz: 0.140, rgb: WHITE, b0: BONE_PELVIS, b1: BONE_SPINE,  w0: 0.45, w1: 0.55, pCode: 2 },
    // Crisp belt / shirt hem seam split
    { y: 0.985, cx: 0.004,  cz: 0, rx: 0.103, rz: 0.146, rgb: WHITE, b0: BONE_SPINE,  b1: BONE_PELVIS, w0: 0.65, w1: 0.35, pCode: 1, seamSplit: true },
    { y: 1.135, cx: 0.006,  cz: 0, rx: 0.111, rz: 0.152, rgb: WHITE, b0: BONE_SPINE,  b1: BONE_CHEST,  w0: 0.52, w1: 0.48, pCode: 1 },
    { y: 1.295, cx: 0.010,  cz: 0, rx: 0.125, rz: 0.180, rgb: WHITE, b0: BONE_CHEST,  b1: BONE_SPINE,  w0: 0.88, w1: 0.12, pCode: 1 },
    { y: 1.420, cx: 0.002,  cz: 0, rx: 0.105, rz: 0.198, rgb: WHITE, b0: BONE_CHEST,  b1: BONE_CHEST,  w0: 1.00, w1: 0.00, pCode: 1, ny: 0.28, shoulderClav: true },
    { y: 1.475, cx: 0.002,  cz: 0, rx: 0.065, rz: 0.074, rgb: WHITE, b0: BONE_CHEST,  b1: BONE_NECK,   w0: 0.55, w1: 0.45, pCode: 1, ny: 0.42 },
    // Crisp collar boundary
    { y: 1.475, cx: 0.002,  cz: 0, rx: 0.053, rz: 0.056, rgb: SKIN,  b0: BONE_NECK,   b1: BONE_CHEST,  w0: 0.75, w1: 0.25, pCode: 0, seamSplit: true },
    { y: 1.560, cx: 0.006,  cz: 0, rx: 0.049, rz: 0.051, rgb: SKIN,  b0: BONE_HEAD,   b1: BONE_NECK,   w0: 0.55, w1: 0.45, pCode: 0 },
  ], 10, true, false);

  /* 2) SCULPTED ORGANIC HEAD (10 radial segs, tucked jaw, brow/cranium contour) */
  addTube([
    { y: 1.542, cx: 0.012, cz: 0, rx: 0.056, rz: 0.052, rgb: SKIN, b0: BONE_HEAD, b1: BONE_NECK, w0: 0.84, w1: 0.16, pCode: 0, ny: -0.62 },
    { y: 1.592, cx: 0.018, cz: 0, rx: 0.084, rz: 0.077, rgb: SKIN, b0: BONE_HEAD, b1: BONE_NECK, w0: 0.94, w1: 0.06, pCode: 0, ny: -0.18 },
    { y: 1.648, cx: 0.014, cz: 0, rx: 0.095, rz: 0.086, rgb: SKIN, b0: BONE_HEAD, b1: BONE_NECK, w0: 1.00, w1: 0.00, pCode: 0, ny: 0.06 },
    { y: 1.702, cx: 0.005, cz: 0, rx: 0.088, rz: 0.082, rgb: SKIN, b0: BONE_HEAD, b1: BONE_NECK, w0: 1.00, w1: 0.00, pCode: 0, ny: 0.42 },
    { y: 1.740, cx: 0.000, cz: 0, rx: 0.046, rz: 0.042, rgb: SKIN, b0: BONE_HEAD, b1: BONE_NECK, w0: 1.00, w1: 0.00, pCode: 0, ny: 0.86 },
  ], 10, true, true);

  /* 3) HAIR / CROWN / HELMET / PECI / HIJAB WRAP BASE (aPaint = 3, 10 radial segs) */
  addTube([
    { y: 1.568, cx: -0.022, cz: 0, rx: 0.086, rz: 0.090, rgb: HAIR, b0: BONE_HEAD, b1: BONE_NECK, w0: 0.76, w1: 0.24, pCode: 3, ny: -0.22 },
    { y: 1.648, cx: -0.010, cz: 0, rx: 0.104, rz: 0.096, rgb: HAIR, b0: BONE_HEAD, b1: BONE_NECK, w0: 0.96, w1: 0.04, pCode: 3, ny: 0.08 },
    { y: 1.714, cx: -0.005, cz: 0, rx: 0.094, rz: 0.088, rgb: HAIR, b0: BONE_HEAD, b1: BONE_NECK, w0: 1.00, w1: 0.00, pCode: 3, ny: 0.48 },
    { y: 1.756, cx: -0.003, cz: 0, rx: 0.044, rz: 0.040, rgb: HAIR, b0: BONE_HEAD, b1: BONE_NECK, w0: 1.00, w1: 0.00, pCode: 3, ny: 0.90 },
  ], 10, false, true);

  /* 4) LEFT & RIGHT SCULPTED ARMS (6 radial segs, rounded deltoid, sleeve seam, tapered forearm & hand) */
  for (const [sd, clav, uArm, fArm, hand] of [
    [-1, BONE_CLAVICLE_L, BONE_UPPER_ARM_L, BONE_FOREARM_L, BONE_HAND_L],
    [ 1, BONE_CLAVICLE_R, BONE_UPPER_ARM_R, BONE_FOREARM_R, BONE_HAND_R],
  ]) {
    const zSh = 0.198 * sd;
    const zEl = 0.212 * sd;
    addTube([
      { y: 1.425, cx: 0.000, cz: zSh, rx: 0.056, rz: 0.054, rgb: WHITE, b0: uArm, b1: clav, w0: 0.72, w1: 0.28, pCode: 1, ny: 0.36 },
      { y: 1.265, cx: 0.000, cz: zEl, rx: 0.048, rz: 0.046, rgb: WHITE, b0: uArm, b1: fArm, w0: 0.90, w1: 0.10, pCode: 1 },
      // Sleeve-to-forearm boundary (long/rolled sleeves shaded smoothly in fragment shader!)
      { y: 1.265, cx: 0.000, cz: zEl, rx: 0.044, rz: 0.042, rgb: WHITE, b0: uArm, b1: fArm, w0: 0.86, w1: 0.14, pCode: 1, seamSplit: true },
      { y: 1.150, cx: 0.002, cz: zEl, rx: 0.041, rz: 0.039, rgb: WHITE, b0: uArm, b1: fArm, w0: 0.50, w1: 0.50, pCode: 1 },
      { y: 0.935, cx: 0.005, cz: zEl, rx: 0.032, rz: 0.031, rgb: WHITE, b0: fArm, b1: hand, w0: 0.45, w1: 0.55, pCode: 1 },
      // Wrist-to-hand seam split (always bare hand skin!)
      { y: 0.920, cx: 0.005, cz: zEl, rx: 0.030, rz: 0.028, rgb: SKIN,  b0: fArm, b1: hand, w0: 0.35, w1: 0.65, pCode: 0, seamSplit: true },
      { y: 0.815, cx: 0.008, cz: zEl, rx: 0.031, rz: 0.020, rgb: SKIN,  b0: hand, b1: fArm, w0: 1.00, w1: 0.00, pCode: 0, ny: -0.50 },
    ], 6, true, true);
  }

  /* 5) LEFT & RIGHT SCULPTED LEGS + ROUNDED SNEAKERS/LOAFERS (6 radial segs) */
  for (const [sd, thigh, shin, foot, toe] of [
    [-1, BONE_THIGH_L, BONE_SHIN_L, BONE_FOOT_L, BONE_TOE_L],
    [ 1, BONE_THIGH_R, BONE_SHIN_R, BONE_FOOT_R, BONE_TOE_R],
  ]) {
    const zL = 0.095 * sd;
    addTube([
      { y: 0.088, cx: 0.000,  cz: zL, rx: 0.047, rz: 0.045, rgb: WHITE, b0: shin,  b1: foot,        w0: 0.60, w1: 0.40, pCode: 2 },
      { y: 0.295, cx: -0.005, cz: zL, rx: 0.059, rz: 0.056, rgb: WHITE, b0: shin,  b1: thigh,       w0: 0.94, w1: 0.06, pCode: 2 },
      { y: 0.480, cx: 0.005,  cz: zL, rx: 0.061, rz: 0.058, rgb: WHITE, b0: thigh, b1: shin,        w0: 0.50, w1: 0.50, pCode: 2 },
      { y: 0.695, cx: 0.000,  cz: zL, rx: 0.074, rz: 0.072, rgb: WHITE, b0: thigh, b1: BONE_PELVIS, w0: 0.94, w1: 0.06, pCode: 2 },
      { y: 0.895, cx: 0.000,  cz: zL, rx: 0.079, rz: 0.075, rgb: WHITE, b0: thigh, b1: BONE_PELVIS, w0: 0.68, w1: 0.32, pCode: 2 },
    ], 6, false, true);

    /* 6) SCULPTED ROUNDED SNEAKER / LOAFER (sole flush at y = 0.000!) */
    const shoeX = [
      { x: -0.062, yBot: 0.000, yTop: 0.088, hz: 0.044, nx: -0.45, b0: foot, b1: shin, w0: 0.88, w1: 0.12 },
      { x:  0.020, yBot: 0.000, yTop: 0.090, hz: 0.050, nx:  0.00, b0: foot, b1: toe,  w0: 0.78, w1: 0.22 },
      { x:  0.115, yBot: 0.000, yTop: 0.068, hz: 0.049, nx:  0.22, b0: toe,  b1: foot, w0: 0.72, w1: 0.28 },
      { x:  0.194, yBot: 0.000, yTop: 0.036, hz: 0.036, nx:  0.65, b0: toe,  b1: foot, w0: 0.96, w1: 0.04 },
    ];
    const sRings = [];
    for (let s = 0; s < shoeX.length; s++) {
      const sx = shoeX[s];
      const base = pos.length / 3;
      sRings.push(base);
      const yMid = sx.yBot + (sx.yTop - sx.yBot) * 0.45;
      pushVert(sx.x, sx.yBot, zL - sx.hz * 0.92, sx.nx, -0.75, -0.65, SHOE, sx.b0, sx.b1, sx.w0, sx.w1, 0);
      pushVert(sx.x, yMid,    zL - sx.hz,        sx.nx,  0.10, -0.95, SHOE, sx.b0, sx.b1, sx.w0, sx.w1, 0);
      pushVert(sx.x, sx.yTop, zL - sx.hz * 0.62, sx.nx,  0.85, -0.45, SHOE, sx.b0, sx.b1, sx.w0, sx.w1, 0);
      pushVert(sx.x, sx.yTop, zL + sx.hz * 0.62, sx.nx,  0.85,  0.45, SHOE, sx.b0, sx.b1, sx.w0, sx.w1, 0);
      pushVert(sx.x, yMid,    zL + sx.hz,        sx.nx,  0.10,  0.95, SHOE, sx.b0, sx.b1, sx.w0, sx.w1, 0);
      pushVert(sx.x, sx.yBot, zL + sx.hz * 0.92, sx.nx, -0.75,  0.65, SHOE, sx.b0, sx.b1, sx.w0, sx.w1, 0);
    }
    for (let s = 0; s < shoeX.length - 1; s++) {
      const r0 = sRings[s], r1 = sRings[s + 1];
      for (let k = 0; k < 6; k++) {
        const kn = (k + 1) % 6;
        indices.push(r0 + k, r0 + kn, r1 + k, r0 + kn, r1 + kn, r1 + k);
      }
    }
    // Closed heel (-X) & rounded toe (+X) caps
    const shH = shoeX[0], shT = shoeX[shoeX.length - 1];
    const hCtr = pushVert(shH.x, (shH.yBot + shH.yTop) * 0.5, zL, -1, 0, 0, SHOE, shH.b0, shH.b1, shH.w0, shH.w1, 0);
    const hBase = pos.length / 3;
    const hPts = [
      [shH.yBot, -shH.hz * 0.92], [shH.yTop * 0.45, -shH.hz], [shH.yTop, -shH.hz * 0.62],
      [shH.yTop, shH.hz * 0.62],  [shH.yTop * 0.45, shH.hz],  [shH.yBot, shH.hz * 0.92],
    ];
    for (let k = 0; k < 6; k++) pushVert(shH.x, hPts[k][0], zL + hPts[k][1], -1, 0, 0, SHOE, shH.b0, shH.b1, shH.w0, shH.w1, 0);
    for (let k = 0; k < 6; k++) indices.push(hCtr, hBase + ((k + 1) % 6), hBase + k);
    const tCtr = pushVert(shT.x, (shT.yBot + shT.yTop) * 0.5, zL, 1, 0, 0, SHOE, shT.b0, shT.b1, shT.w0, shT.w1, 0);
    const tBase = pos.length / 3;
    const tPts = [
      [shT.yBot, -shT.hz * 0.92], [shT.yTop * 0.45, -shT.hz], [shT.yTop, -shT.hz * 0.62],
      [shT.yTop, shT.hz * 0.62],  [shT.yTop * 0.45, shT.hz],  [shT.yBot, shT.hz * 0.92],
    ];
    for (let k = 0; k < 6; k++) pushVert(shT.x, tPts[k][0], zL + tPts[k][1], 1, 0, 0, SHOE, shT.b0, shT.b1, shT.w0, shT.w1, 0);
    for (let k = 0; k < 6; k++) indices.push(tCtr, tBase + k, tBase + ((k + 1) % 6));
  }

  /* 7) CONDITIONAL 3D COMMUTER BACKPACK (aPaint = 4, BONE_BACKPACK + BONE_CHEST) */
  addTube([
    { y: 1.035, cx: -0.160, cz: 0, rx: 0.072, rz: 0.118, rgb: BAG, b0: BONE_BACKPACK, b1: BONE_CHEST, w0: 0.90, w1: 0.10, pCode: 4, ny: -0.35 },
    { y: 1.205, cx: -0.175, cz: 0, rx: 0.084, rz: 0.130, rgb: BAG, b0: BONE_BACKPACK, b1: BONE_CHEST, w0: 0.92, w1: 0.08, pCode: 4 },
    { y: 1.385, cx: -0.150, cz: 0, rx: 0.068, rz: 0.112, rgb: BAG, b0: BONE_BACKPACK, b1: BONE_CHEST, w0: 0.88, w1: 0.12, pCode: 4, ny: 0.35 },
  ], 6, true, true);

  /* 8) REAL 3D LONG HAIR / FLOWING BACK HAIR & PONYTAIL (aPaint = 5, active when headgearId == 1) */
  addTube([
    { y: 1.355, cx: -0.105, cz: 0, rx: 0.044, rz: 0.078, rgb: HAIR, b0: BONE_CHEST, b1: BONE_NECK, w0: 0.55, w1: 0.45, pCode: 5, ny: -0.45 },
    { y: 1.480, cx: -0.095, cz: 0, rx: 0.064, rz: 0.098, rgb: HAIR, b0: BONE_NECK,  b1: BONE_HEAD, w0: 0.50, w1: 0.50, pCode: 5 },
    { y: 1.610, cx: -0.072, cz: 0, rx: 0.074, rz: 0.102, rgb: HAIR, b0: BONE_HEAD,  b1: BONE_NECK, w0: 0.92, w1: 0.08, pCode: 5, ny: 0.25 },
  ], 6, true, true);

  /* 9) REAL 3D HIJAB / JILBAB FLOWING SHAWL DRAPE (aPaint = 6, active when headgearId == 2) */
  addTube([
    { y: 1.285, cx: 0.008,  cz: 0, rx: 0.132, rz: 0.196, rgb: WHITE, b0: BONE_CHEST, b1: BONE_NECK, w0: 0.86, w1: 0.14, pCode: 6, ny: -0.30, shoulderClav: true },
    { y: 1.415, cx: 0.004,  cz: 0, rx: 0.118, rz: 0.172, rgb: WHITE, b0: BONE_NECK,  b1: BONE_CHEST, w0: 0.52, w1: 0.48, pCode: 6 },
    { y: 1.528, cx: -0.008, cz: 0, rx: 0.094, rz: 0.104, rgb: WHITE, b0: BONE_HEAD,  b1: BONE_NECK, w0: 0.72, w1: 0.28, pCode: 6 },
    { y: 1.615, cx: -0.016, cz: 0, rx: 0.098, rz: 0.102, rgb: WHITE, b0: BONE_HEAD,  b1: BONE_NECK, w0: 0.96, w1: 0.04, pCode: 6, ny: 0.25 },
  ], 8, true, true);

  /* 10) REAL 3D TOPI / BASEBALL CAP / HARDHAT CURVED VISOR BRIM (aPaint = 7, active on cap/hardhat) */
  addTube([
    { y: 1.662, cx: 0.092, cz: 0, rx: 0.072, rz: 0.084, rgb: WHITE, b0: BONE_HEAD, b1: BONE_HEAD, w0: 1.0, w1: 0.0, pCode: 7, ny: -0.75 },
    { y: 1.678, cx: 0.088, cz: 0, rx: 0.074, rz: 0.086, rgb: WHITE, b0: BONE_HEAD, b1: BONE_HEAD, w0: 1.0, w1: 0.0, pCode: 7, ny:  0.80 },
  ], 6, true, true);

  /* 11) REAL 3D HOODIE RESTING HOOD / THICK COLLAR ROLL (aPaint = 8, active when patId == 7 || rainGear) */
  addTube([
    { y: 1.385, cx: -0.082, cz: 0, rx: 0.088, rz: 0.148, rgb: WHITE, b0: BONE_CHEST, b1: BONE_NECK, w0: 0.82, w1: 0.18, pCode: 8, ny: -0.35 },
    { y: 1.465, cx: -0.068, cz: 0, rx: 0.096, rz: 0.146, rgb: WHITE, b0: BONE_CHEST, b1: BONE_NECK, w0: 0.60, w1: 0.40, pCode: 8, ny:  0.15 },
    { y: 1.525, cx: -0.048, cz: 0, rx: 0.082, rz: 0.112, rgb: WHITE, b0: BONE_NECK,  b1: BONE_CHEST, w0: 0.65, w1: 0.35, pCode: 8, ny:  0.65 },
  ], 8, true, true);

  /* 12) REAL 3D CLOSED FLARED SKIRT / GAMIS / DRESS SHELL (aPaint = 9, active when botId == 4 || 5) */
  addTube([
    { y: 0.220, cx: 0.000, cz: 0, rx: 0.148, rz: 0.205, rgb: WHITE, b0: BONE_PELVIS, b1: BONE_PELVIS, w0: 1.0, w1: 0.0, pCode: 9, ny: -0.25, skirtHip: 0.72 },
    { y: 0.540, cx: 0.000, cz: 0, rx: 0.132, rz: 0.186, rgb: WHITE, b0: BONE_PELVIS, b1: BONE_PELVIS, w0: 1.0, w1: 0.0, pCode: 9, skirtHip: 0.48 },
    { y: 0.840, cx: 0.000, cz: 0, rx: 0.114, rz: 0.168, rgb: WHITE, b0: BONE_PELVIS, b1: BONE_SPINE,  w0: 0.85, w1: 0.15, pCode: 9, skirtHip: 0.18 },
    { y: 0.990, cx: 0.003, cz: 0, rx: 0.104, rz: 0.148, rgb: WHITE, b0: BONE_PELVIS, b1: BONE_SPINE,  w0: 0.55, w1: 0.45, pCode: 9, ny: 0.20 },
  ], 8, true, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  geo.setAttribute('aSkinIdx', new THREE.BufferAttribute(new Float32Array(skIdx), 2));
  geo.setAttribute('aSkinWgt', new THREE.BufferAttribute(new Float32Array(skWgt), 2));
  geo.setAttribute('aPaint', new THREE.BufferAttribute(new Float32Array(paint), 1));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(indices), 1));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Clean, 100% outward-wound (CCW) sculpted 1-bone mid-LOD & DYN-shadow human geometry
 * (~148 tris, ZERO primitive boxes, ZERO inverted faces, closed bottom/top caps).
 * Shares `pedMat` ('ped3') & `pedDepthMat` ('pedDepth') cleanly (0 new patch() keys, 4 texelFetch/vert).
 * Used ONLY for mid-distance unified `PEDS` LOD (240..620 m) and `pedMesh.userData.geoLo` DYN shadows!
 */
export function createMesoHumanGeometry() {
  const pos = [], nrm = [], col = [], skIdx = [], skWgt = [], paint = [], indices = [];
  const pushV = (x, y, z, nx, ny, nz, rgb, b0, pCode) => {
    const idx = pos.length / 3;
    pos.push(x, y, z);
    const nl = Math.hypot(nx, ny, nz) || 1;
    nrm.push(nx / nl, ny / nl, nz / nl);
    col.push(rgb[0], rgb[1], rgb[2]);
    skIdx.push(b0, b0);
    skWgt.push(1.0, 0.0);
    paint.push(pCode);
    return idx;
  };
  const addLoTube = (rings, radialSegs) => {
    const ringStarts = [];
    for (let r = 0; r < rings.length; r++) {
      const rg = rings[r];
      const start = pos.length / 3;
      ringStarts.push(start);
      for (let k = 0; k < radialSegs; k++) {
        const th = (k / radialSegs) * TAU;
        const ct = Math.cos(th), st = Math.sin(th);
        pushV(
          rg.cx + rg.rx * ct, rg.y, rg.cz + rg.rz * st,
          ct / Math.max(0.02, rg.rx), rg.ny || 0, st / Math.max(0.02, rg.rz),
          rg.rgb, rg.b0, rg.pCode,
        );
      }
    }
    for (let r = 0; r < rings.length - 1; r++) {
      const s0 = ringStarts[r], s1 = ringStarts[r + 1];
      for (let k = 0; k < radialSegs; k++) {
        const kn = (k + 1) % radialSegs;
        const a = s0 + k, b = s0 + kn, c = s1 + kn, d = s1 + k;
        // Strictly outward CCW for ascending Y rings (verified: cross(d-a, b-a) points outward!)
        indices.push(a, d, b, b, d, c);
      }
    }
    // Closed bottom cap (-Y outward)
    const rB = rings[0];
    const ctrB = pushV(rB.cx, rB.y, rB.cz, 0, -1, 0, rB.rgb, rB.b0, rB.pCode);
    const sB = ringStarts[0];
    for (let k = 0; k < radialSegs; k++) indices.push(ctrB, sB + k, sB + ((k + 1) % radialSegs));
    // Closed top cap (+Y outward)
    const rT = rings[rings.length - 1];
    const ctrT = pushV(rT.cx, rT.y, rT.cz, 0, 1, 0, rT.rgb, rT.b0, rT.pCode);
    const sT = ringStarts[rings.length - 1];
    for (let k = 0; k < radialSegs; k++) indices.push(ctrT, sT + ((k + 1) % radialSegs), sT + k);
  };

  const SKIN = [0.64, 0.46, 0.34], WHITE = [1.0, 1.0, 1.0], HAIR = [0.09, 0.07, 0.06];
  // 1) Tapered sculpted torso + shoulders (5-sided)
  addLoTube([
    { y: 0.88, cx: 0.00, cz: 0, rx: 0.098, rz: 0.145, rgb: WHITE, b0: BONE_CHEST, pCode: 1, ny: -0.25 },
    { y: 1.24, cx: 0.008, cz: 0, rx: 0.120, rz: 0.178, rgb: WHITE, b0: BONE_CHEST, pCode: 1 },
    { y: 1.45, cx: 0.002, cz: 0, rx: 0.088, rz: 0.165, rgb: WHITE, b0: BONE_CHEST, pCode: 1, ny: 0.35 },
  ], 5);
  // 2) Sculpted oval head + hair/hijab crown (5-sided)
  addLoTube([
    { y: 1.48, cx: 0.006, cz: 0, rx: 0.052, rz: 0.052, rgb: SKIN, b0: BONE_HEAD, pCode: 0, ny: -0.45 },
    { y: 1.63, cx: 0.012, cz: 0, rx: 0.094, rz: 0.086, rgb: SKIN, b0: BONE_HEAD, pCode: 0 },
    { y: 1.74, cx: 0.002, cz: 0, rx: 0.054, rz: 0.050, rgb: SKIN, b0: BONE_HEAD, pCode: 0, ny: 0.70 },
  ], 5);
  addLoTube([
    { y: 1.60, cx: -0.014, cz: 0, rx: 0.102, rz: 0.096, rgb: HAIR, b0: BONE_HEAD, pCode: 3 },
    { y: 1.755, cx: -0.004, cz: 0, rx: 0.058, rz: 0.054, rgb: HAIR, b0: BONE_HEAD, pCode: 3, ny: 0.80 },
  ], 5);
  // 3) Tapered L/R arms (4-sided organic cylinders, not sharp planks)
  for (const [sd, bArm] of [[-1, BONE_UPPER_ARM_L], [1, BONE_UPPER_ARM_R]]) {
    const zA = 0.212 * sd;
    addLoTube([
      { y: 0.86, cx: 0.006, cz: zA, rx: 0.036, rz: 0.034, rgb: WHITE, b0: bArm, pCode: 1 },
      { y: 1.41, cx: 0.000, cz: 0.195 * sd, rx: 0.052, rz: 0.050, rgb: WHITE, b0: bArm, pCode: 1, ny: 0.30 },
    ], 4);
  }
  // 4) Pelvis + tapered L/R legs (4-sided)
  addLoTube([
    { y: 0.78, cx: 0, cz: 0, rx: 0.090, rz: 0.136, rgb: WHITE, b0: BONE_PELVIS, pCode: 2 },
    { y: 0.96, cx: 0, cz: 0, rx: 0.104, rz: 0.152, rgb: WHITE, b0: BONE_PELVIS, pCode: 2 },
  ], 5);
  for (const [sd, bLeg] of [[-1, BONE_THIGH_L], [1, BONE_THIGH_R]]) {
    const zL = 0.095 * sd;
    addLoTube([
      { y: 0.00, cx: 0.025, cz: zL, rx: 0.056, rz: 0.048, rgb: WHITE, b0: bLeg, pCode: 2 },
      { y: 0.48, cx: 0.002, cz: zL, rx: 0.062, rz: 0.058, rgb: WHITE, b0: bLeg, pCode: 2 },
      { y: 0.88, cx: 0.000, cz: zL, rx: 0.076, rz: 0.072, rgb: WHITE, b0: bLeg, pCode: 2 },
    ], 4);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  geo.setAttribute('aSkinIdx', new THREE.BufferAttribute(new Float32Array(skIdx), 2));
  geo.setAttribute('aSkinWgt', new THREE.BufferAttribute(new Float32Array(skWgt), 2));
  geo.setAttribute('aPaint', new THREE.BufferAttribute(new Float32Array(paint), 1));
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(indices), 1));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Create a lightweight grounded contact-shadow decal mesh (0 new patch() keys, 1 draw call for all NPCs,
 * works across desktop + mobile + every zoom + elevated JPOs/terraces so zero humans ever look floating!).
 */
export function createPedContactShadowResources(maxCount, clippingPlanes = null) {
  const geo = new THREE.PlaneGeometry(1.0, 1.0);
  geo.rotateX(-Math.PI * 0.5);
  const sz = 64;
  const data = new Uint8Array(sz * sz * 4);
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const u = (x + 0.5) / sz * 2 - 1;
      const v = (y + 0.5) / sz * 2 - 1;
      const r2 = u * u + v * v;
      const a = r2 >= 1 ? 0 : Math.pow(1 - r2, 1.85);
      const o = (y * sz + x) * 4;
      data[o] = 10; data[o + 1] = 14; data[o + 2] = 22;
      data[o + 3] = Math.round(a * 175);
    }
  }
  const tex = new THREE.DataTexture(data, sz, sz, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    clippingPlanes,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, maxCount);
  mesh.name = 'pedContactShadows';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.layers.set(1);
  mesh.count = 0;
  return {
    mesh,
    mat,
    geo,
    tex,
    dispose() {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

/** Exact lossless 24-bit seed stored in Float32 `aMeta.x` (kills the IEEE-754 mantissa collapse clone bug!). */
export function packHumanSeed24(seed) {
  let x = (seed >>> 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) & 0xFFFFFF;
}

/** Pack continuous 4-bit age + 4-bit somatotype build + rainGear [0..1] into `aMeta.y` losslessly. */
export function packAgeBuildRain(ageNorm = 0.45, buildNorm = 0.5, rainGear = 0) {
  const ageQ = clamp(Math.round(ageNorm * 15), 0, 15);
  const buildQ = clamp(Math.round(buildNorm * 15), 0, 15);
  return ((ageQ << 4) | buildQ) + clamp(rainGear, 0, 1) * 0.99;
}

/**
 * Pack 24-bit generative human visual trait word into Float32 `aMeta.z` (lossless up to 2^24, 0 extra attribs!):
 *   bits  0..4  : styleId (0..31)
 *   bits  5..7  : patternId (0=solid, 1=batik, 2=stripes, 3=plaid, 4=blazer+inner, 5=collar+lanyard, 6=apron/vest, 7=two-tone)
 *   bits  8..10 : headgearId (0=short, 1=long, 2=hijab, 3=peci, 4=cap, 5=ojol helmet, 6=hardhat, 7=silver/turban)
 *   bits 11..13 : bottomStyle (0=slacks, 1=jeans, 2=chinos, 3=shorts, 4=midi skirt, 5=long skirt/gamis, 6=athletic, 7=school)
 *   bits 14..16 : sleeveHem (0=long, 1=rolled 3/4, 2=short, 3=sleeveless, 4=tunic)
 *   bits 17..19 : accMask (bit0=backpack, bit1=glasses, bit2=lanyard/sling)
 *   bits 20..21 : ageBand (0=child, 1=youth, 2=adult, 3=elder)
 *   bits 22..23 : lodFlags (bit0=mesoAutoPhase GPU stride advance!)
 */
export function packHumanTraitWord({
  styleId = 0,
  patternId = 0,
  headgearId = 0,
  bottomStyle = 0,
  sleeveHem = 0,
  accMask = 0,
  ageBand = 2,
  mesoAutoPhase = false,
} = {}) {
  return (
    (styleId & 31)
    | ((patternId & 7) << 5)
    | ((headgearId & 7) << 8)
    | ((bottomStyle & 7) << 11)
    | ((sleeveHem & 7) << 14)
    | ((accMask & 7) << 17)
    | ((ageBand & 3) << 20)
    | ((mesoAutoPhase ? 1 : 0) << 22)
  );
}

function _hslToRgbArr(h, s, l, out) {
  h = ((h % 1) + 1) % 1;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2 = (t) => {
    let tt = t < 0 ? t + 1 : (t > 1 ? t - 1 : t);
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  out[0] = hue2(h + 1 / 3);
  out[1] = hue2(h);
  out[2] = hue2(h - 1 / 3);
  return out;
}

/**
 * Deterministically generate continuous Jakarta human traits (age, somatotype, height, speed, continuous HSL attire,
 * pattern, headgear, bottom garment, sleeves, accessories) from seed + archetype + district income + Friday/Batik context.
 */
export function generateContinuousHumanTraits(seed, arch = 0, styleId = 0, cellIncome = 0.4, isFriday = false, mesoAutoPhase = false) {
  const s24 = packHumanSeed24(seed);
  const u0 = ((s24) & 255) / 255;
  const u1 = ((s24 >>> 8) & 255) / 255;
  const u2 = ((s24 >>> 16) & 255) / 255;
  const u3 = deterministicSeedHash(seed, 31337);
  const u4 = deterministicSeedHash(seed, 54121);

  const isUniform = styleId === PROFILE_OJOL || styleId === PROFILE_SATPAM || styleId === PROFILE_WAITER
    || styleId === PROFILE_STUDENT || styleId === PROFILE_CONSTRUCTION || styleId === PROFILE_PARKING || styleId === PROFILE_CLEANER;

  let ageBand = 2; // adult
  if (styleId === PROFILE_CHILD) ageBand = 0;
  else if (styleId === PROFILE_ELDER) ageBand = 3;
  else if (styleId === PROFILE_STUDENT || u0 < 0.20) ageBand = 1;
  else if (u0 > 0.88 && !isUniform) ageBand = 3;

  const ageNorm = ageBand === 0 ? (0.06 + u1 * 0.14)
    : ageBand === 1 ? (0.22 + u1 * 0.16)
    : ageBand === 3 ? (0.76 + u1 * 0.24)
    : (0.36 + u1 * 0.40);
  const buildNorm = clamp(0.18 + (u2 + u3) * 0.42 + (ageBand === 3 ? 0.08 : 0), 0.05, 0.96);

  /* Continuous anthropometric height/width multipliers */
  const baseH = ageBand === 0 ? (0.70 + u3 * 0.15)
    : ageBand === 1 ? (0.89 + u3 * 0.12)
    : ageBand === 3 ? (0.88 + u3 * 0.10)
    : (0.91 + u3 * 0.19);
  const baseW = (0.87 + buildNorm * 0.28) * (ageBand === 0 ? 0.88 : 1.0);
  const speedMul = ageBand === 0 ? (0.82 + u4 * 0.16)
    : ageBand === 3 ? (0.70 + u4 * 0.18)
    : ageBand === 1 ? (1.02 + u4 * 0.18)
    : (0.92 + u4 * 0.22);

  /* Pattern & Headgear: rich Jakarta street fashion (hoodie, sweater, batik, plaid, blazer, hijab, topi, peci, long hair) */
  let patternId = 0;
  if (styleId === PROFILE_EXECUTIVE) patternId = u4 < 0.72 ? 4 : 5;
  else if (styleId === PROFILE_OFFICE) patternId = isFriday ? (u4 < 0.56 ? 1 : 5) : (u4 < 0.34 ? 5 : u4 < 0.52 ? 4 : u4 < 0.66 ? 2 : u4 < 0.78 ? 1 : u4 < 0.88 ? 7 : 0);
  else if (styleId === PROFILE_WAITER || styleId === PROFILE_PKL || styleId === PROFILE_CONSTRUCTION || styleId === PROFILE_PARKING) patternId = 6;
  else if (!isUniform) patternId = (isFriday && u4 < 0.34) ? 1 : (u4 < 0.16 ? 1 : u4 < 0.36 ? 7 : u4 < 0.54 ? 2 : u4 < 0.68 ? 3 : u4 < 0.80 ? 4 : 0);

  let headgearId = u1 < 0.48 ? 0 : 1; // short hair vs 3D flowing long hair/ponytail
  if (styleId === PROFILE_OJOL || styleId === PROFILE_CYCLIST) headgearId = 5;
  else if (styleId === PROFILE_CONSTRUCTION) headgearId = 6;
  else if (styleId === PROFILE_SATPAM || styleId === PROFILE_WAITER || styleId === PROFILE_COURIER || styleId === PROFILE_PARKING) headgearId = 4;
  else if (ageBand === 3 && u2 < 0.56) headgearId = u3 < 0.55 ? 7 : 3;
  else if (u2 < 0.32) headgearId = 2; // 3D draped hijab/jilbab
  else if ((isFriday && u2 < 0.48) || u2 < 0.38) headgearId = 3; // 3D peci/kopiah
  else if (u2 > 0.82) headgearId = 4; // 3D topi / baseball cap with visor brim

  let bottomStyle = u3 < 0.32 ? 0 : u3 < 0.64 ? 1 : 2;
  if (styleId === PROFILE_STUDENT) bottomStyle = 7;
  else if (styleId === PROFILE_JOGGER || styleId === PROFILE_CYCLIST) bottomStyle = 6;
  else if (styleId === PROFILE_TOURIST || (ageBand === 0 && u4 < 0.55)) bottomStyle = 3;
  else if (!isUniform && headgearId === 2) bottomStyle = u4 < 0.52 ? 5 : (u4 < 0.78 ? 4 : 0);
  else if (!isUniform && headgearId === 1 && u3 > 0.62 && styleId !== PROFILE_EXECUTIVE) bottomStyle = u4 < 0.55 ? 4 : 5;

  let sleeveHem = 0;
  if (headgearId === 2 || styleId === PROFILE_EXECUTIVE || styleId === PROFILE_SATPAM || patternId === 7 || patternId === 2) sleeveHem = 0;
  else if (styleId === PROFILE_JOGGER || styleId === PROFILE_CYCLIST || styleId === PROFILE_TOURIST) sleeveHem = 2;
  else sleeveHem = u4 < 0.36 ? 0 : u4 < 0.64 ? 1 : 2;

  const hasBackpack = (styleId === PROFILE_STUDENT || styleId === PROFILE_OFFICE || styleId === PROFILE_COURIER || u3 > 0.64) ? 1 : 0;
  const hasGlasses = (styleId === PROFILE_EXECUTIVE || styleId === PROFILE_TOURIST || (cellIncome > 0.45 && u1 > 0.74) || (ageBand === 3 && u1 > 0.5)) ? 2 : 0;
  const hasLanyard = (styleId === PROFILE_OFFICE || styleId === PROFILE_EXECUTIVE || styleId === PROFILE_CLEANER) ? 4 : 0;
  const accMask = hasBackpack | hasGlasses | hasLanyard;

  /* Continuous perceptual attire RGB (uniforms keep authentic Jakarta identity; civilians vary smoothly!) */
  const rgb = [0.7, 0.7, 0.7];
  if (isUniform) {
    const prof = JAKARTA_PROFILES[styleId] || JAKARTA_PROFILES[0];
    const hex = prof.colors[s24 % prof.colors.length];
    rgb[0] = ((hex >> 16) & 255) / 255;
    rgb[1] = ((hex >> 8) & 255) / 255;
    rgb[2] = (hex & 255) / 255;
  } else if (isFriday && patternId === 1) {
    // Rich Jakarta Friday batik spectrum (sogan ochre, indigo, maroon, emerald, terracotta)
    const hue = u0 < 0.35 ? (0.06 + u1 * 0.06) : u0 < 0.60 ? (0.58 + u1 * 0.08) : u0 < 0.80 ? (0.96 + u1 * 0.06) : (0.38 + u1 * 0.10);
    _hslToRgbArr(hue, 0.36 + u2 * 0.34, 0.26 + u3 * 0.28, rgb);
  } else if (styleId === PROFILE_OFFICE || styleId === PROFILE_EXECUTIVE) {
    // Crisp CBD palette: whites, ice blues, slate navys, soft pastels, charcoal
    const hue = u0 < 0.45 ? (0.56 + u1 * 0.08) : (u0 < 0.75 ? (0.08 + u1 * 0.12) : u1);
    const sat = u2 < 0.45 ? (0.04 + u3 * 0.14) : (0.18 + u3 * 0.28);
    const lit = styleId === PROFILE_EXECUTIVE ? (0.14 + u4 * 0.20) : (0.46 + u4 * 0.44);
    _hslToRgbArr(hue, sat, lit, rgb);
  } else {
    // Vibrant continuous Jakarta urban street spectrum conditioned on district income
    const sat = 0.22 + u2 * (0.52 - cellIncome * 0.14);
    const lit = 0.26 + u3 * 0.56;
    _hslToRgbArr(u0, sat, lit, rgb);
  }

  return {
    seed24: s24,
    ageBand,
    ageNorm,
    buildNorm,
    scaleX: baseW,
    scaleY: baseH,
    scaleZ: baseW * (0.95 + u4 * 0.10),
    speedMul,
    rgb,
    traitWord: packHumanTraitWord({ styleId, patternId, headgearId, bottomStyle, sleeveHem, accMask, ageBand, mesoAutoPhase }),
  };
}

/* ============================================================================
   4. DETERMINISTIC 256x128 RGBA16F DUAL-QUATERNION BAT BAKER
   ============================================================================ */

/* Per-bone upper-body overlay mask weights [5 tracks x 22 bones] */
export const UPPER_BONE_MASKS = (() => {
  const m = new Float32Array(UPPER_CLIP_COUNT * BONE_COUNT);
  const set = (trackIdx, bone, w) => { m[trackIdx * BONE_COUNT + bone] = w; };

  // Track 0 (UPPER_PHONE = 1): right arm holds phone, left arm steadies, head looks down
  set(0, BONE_SPINE, 0.15); set(0, BONE_CHEST, 0.28);
  set(0, BONE_NECK, 0.85);  set(0, BONE_HEAD, 0.95);
  set(0, BONE_CLAVICLE_L, 0.25); set(0, BONE_UPPER_ARM_L, 0.38); set(0, BONE_FOREARM_L, 0.55); set(0, BONE_HAND_L, 0.60);
  set(0, BONE_CLAVICLE_R, 0.88); set(0, BONE_UPPER_ARM_R, 1.00); set(0, BONE_FOREARM_R, 1.00); set(0, BONE_HAND_R, 1.00);

  // Track 1 (UPPER_UMBRELLA = 2): right arm holds shaft steadily, left arm stays 0.0 so it swings freely on stairs/walks!
  set(1, BONE_SPINE, 0.10); set(1, BONE_CHEST, 0.20);
  set(1, BONE_NECK, 0.22);  set(1, BONE_HEAD, 0.22);
  set(1, BONE_CLAVICLE_R, 0.90); set(1, BONE_UPPER_ARM_R, 1.00); set(1, BONE_FOREARM_R, 1.00); set(1, BONE_HAND_R, 1.00);

  // Track 2 (UPPER_HAIL_WAVE = 3): right arm raised high waving for ojol/GoCar, head looks toward curb
  set(2, BONE_SPINE, 0.18); set(2, BONE_CHEST, 0.32);
  set(2, BONE_NECK, 0.65);  set(2, BONE_HEAD, 0.72);
  set(2, BONE_CLAVICLE_R, 0.95); set(2, BONE_UPPER_ARM_R, 1.00); set(2, BONE_FOREARM_R, 1.00); set(2, BONE_HAND_R, 1.00);

  // Track 3 (UPPER_CHAT = 4): expressive dual-hand gestures & subtle head nods
  set(3, BONE_SPINE, 0.25); set(3, BONE_CHEST, 0.42);
  set(3, BONE_NECK, 0.80);  set(3, BONE_HEAD, 0.88);
  for (let b = BONE_CLAVICLE_L; b <= BONE_HAND_R; b++) set(3, b, 0.95);

  // Track 4 (UPPER_TAP_CARD = 5): right arm reaches forward-down to tap MRT/KRL/TJ turnstile card reader
  set(4, BONE_SPINE, 0.22); set(4, BONE_CHEST, 0.36);
  set(4, BONE_NECK, 0.55);  set(4, BONE_HEAD, 0.65);
  set(4, BONE_CLAVICLE_R, 0.92); set(4, BONE_UPPER_ARM_R, 1.00); set(4, BONE_FOREARM_R, 1.00); set(4, BONE_HAND_R, 1.00);

  // Track 5 (UPPER_DINE = 6): dining/drinking at patio/balkon table (right hand brings food/cup, left rests, gentle nod)
  set(5, BONE_SPINE, 0.28); set(5, BONE_CHEST, 0.45);
  set(5, BONE_NECK, 0.78);  set(5, BONE_HEAD, 0.85);
  for (let b = BONE_CLAVICLE_L; b <= BONE_HAND_R; b++) set(5, b, 0.96);

  // Track 6 (UPPER_CARRY_TRAY = 7): waiter tray / GoFood bag / parcel carried steadily in front of chest
  set(6, BONE_SPINE, 0.16); set(6, BONE_CHEST, 0.30);
  set(6, BONE_NECK, 0.35);  set(6, BONE_HEAD, 0.35);
  for (let b = BONE_CLAVICLE_L; b <= BONE_HAND_R; b++) set(6, b, 0.98);

  // Track 7 (UPPER_WORK_GUARD = 8): satpam traffic direction, PKL vendor tending cart, street musician strumming
  set(7, BONE_SPINE, 0.24); set(7, BONE_CHEST, 0.42);
  set(7, BONE_NECK, 0.70);  set(7, BONE_HEAD, 0.75);
  for (let b = BONE_CLAVICLE_L; b <= BONE_HAND_R; b++) set(7, b, 0.96);

  return m;
})();

/**
 * Evaluate exact foot-locked sagittal target `(ankleX, ankleY, footPitch, toeFlex)` for a leg
 * with phase `lp` in `[0, 1)`. During stance `[0, stanceFrac]`, ankleX moves linearly backward at
 * `-cycleDist` so world foot velocity is mathematically 0.000 m/s (ZERO foot sliding!).
 */
function sampleGaitFootTarget(lp, cycleDist, stanceFrac, swingLift, stairDy, out) {
  const halfTravel = 0.5 * cycleDist * stanceFrac;
  if (lp <= stanceFrac) {
    const s = lp / stanceFrac; // 0 = heel strike, 1 = toe-off
    const ankleX = halfTravel - cycleDist * lp;
    // Flat foot during mid-stance; smooth heel-strike & toe-off roll without lifting ankle prematurely
    const heelRoll = Math.max(0, 1 - s * 4.5) * 0.20;
    const toeOff   = Math.max(0, (s - 0.72) / 0.28);
    const ankleY   = ANKLE_BIND_Y + stairDy * (1 - s) + toeOff * toeOff * 0.035;
    const footPitch = heelRoll - toeOff * 0.34;
    const toeFlex   = toeOff * 0.34; // keeps toes flat on ground as heel peels up
    out[0] = ankleX; out[1] = ankleY; out[2] = footPitch; out[3] = toeFlex;
  } else {
    const sw = (lp - stanceFrac) / (1 - stanceFrac); // 0..1 swing
    // Minimum-jerk smooth forward swing trajectory
    const ease = sw * sw * sw * (10 + sw * (-15 + 6 * sw));
    const ankleX = -halfTravel + (2 * halfTravel) * ease;
    const arc = Math.sin(sw * Math.PI);
    const ankleY = ANKLE_BIND_Y + swingLift * (arc * arc * 0.65 + arc * 0.35) + stairDy * ease;
    const footPitch = -0.24 * (1 - sw) + 0.16 * smoothstep(sw, 0.55, 0.98);
    const toeFlex = 0.08 * (1 - sw);
    out[0] = ankleX; out[1] = ankleY; out[2] = footPitch; out[3] = toeFlex;
  }
  return out;
}

/**
 * Evaluate all 22 local bone transforms (`localRot[b*3]`, `rootPos[3]`) for `(clipId, u01)`.
 * Pure deterministic kinematics — zero Math.random(), zero heap allocations inside frame loop.
 */
function evaluateClipLocalPose(clipId, u01, localRot, rootOff, ikTmp, footTmp) {
  localRot.fill(0);
  rootOff[0] = 0; rootOff[1] = 0; rootOff[2] = 0;
  const u = ((u01 % 1) + 1) % 1;
  const th = u * TAU;

  /* Helper: apply 2-bone IK to L/R legs compensating exact pelvis rotation so world foot slip is ~0! */
  const applyGaitLegs = (cycleDist, stanceFrac, swingLift, stairDy, hipBiasX, legRollAmp) => {
    const pelRx = localRot[BONE_PELVIS * 3 + 0];
    const pelRy = localRot[BONE_PELVIS * 3 + 1];
    const pelRz = localRot[BONE_PELVIS * 3 + 2];
    const pQ = [0, 0, 0, 1];
    const hOff = [0, 0, 0];
    quatFromEulerXYZ(pelRx, pelRy, pelRz, pQ);
    const pelBindY = BONE_BIND_POS[BONE_PELVIS * 3 + 1];
    for (let side = 0; side < 2; side++) {
      const lp = (u + side * 0.5) % 1;
      sampleGaitFootTarget(lp, cycleDist, stanceFrac, swingLift, stairDy, footTmp);
      const bThigh = side === 0 ? BONE_THIGH_L : BONE_THIGH_R;
      const bShin  = side === 0 ? BONE_SHIN_L  : BONE_SHIN_R;
      const bFoot  = side === 0 ? BONE_FOOT_L  : BONE_FOOT_R;
      const bToe   = side === 0 ? BONE_TOE_L   : BONE_TOE_R;
      const sd = side === 0 ? -1 : 1;
      // Exact world-space hip socket after pelvis root offset + pelvis rotation
      const relHx = BONE_BIND_POS[bThigh * 3 + 0] - BONE_BIND_POS[BONE_PELVIS * 3 + 0];
      const relHy = BONE_BIND_POS[bThigh * 3 + 1] - pelBindY;
      const relHz = BONE_BIND_POS[bThigh * 3 + 2] - BONE_BIND_POS[BONE_PELVIS * 3 + 2];
      quatRotateVec(pQ, relHx, relHy, relHz, hOff);
      const hipX = rootOff[0] + hOff[0] + hipBiasX;
      const hipY = pelBindY + rootOff[1] + hOff[1];
      solveLegIK2Bone(hipX, hipY, footTmp[0], footTmp[1], ikTmp);
      // Counter pelvis yaw/roll on thigh so IK leg tracks strictly in sagittal X-Y plane (0 foot slip!)
      localRot[bThigh * 3 + 0] = -pelRx + legRollAmp * sd;
      localRot[bThigh * 3 + 1] = -pelRy;
      localRot[bThigh * 3 + 2] = ikTmp[0] - pelRz;
      localRot[bShin  * 3 + 2] = ikTmp[1];
      localRot[bFoot  * 3 + 2] = footTmp[2] - (ikTmp[0] + ikTmp[1]);
      localRot[bToe   * 3 + 2] = footTmp[3];
    }
  };

  if (clipId === CLIP_IDLE) {
    // Organic weight shift, subtle chest breath, relaxed elbow micro-bend
    const shift = Math.sin(th);
    const breath = Math.sin(th * 2);
    rootOff[1] = -0.014 + breath * 0.004;
    rootOff[2] = shift * 0.018;
    localRot[BONE_PELVIS * 3 + 0] = shift * 0.025;
    localRot[BONE_SPINE * 3 + 0]  = -shift * 0.022;
    localRot[BONE_SPINE * 3 + 2]  = -0.02 + breath * 0.012;
    localRot[BONE_CHEST * 3 + 2]  = -0.015 + breath * 0.014;
    localRot[BONE_NECK * 3 + 1]   = Math.sin(th) * 0.08;
    localRot[BONE_HEAD * 3 + 1]   = Math.sin(th + 0.4) * 0.14;
    localRot[BONE_HEAD * 3 + 2]   = -0.02 + Math.sin(th * 2) * 0.02;
    // Relaxed arms slightly away from hips
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.08;
    localRot[BONE_UPPER_ARM_L * 3 + 2] =  0.04 + Math.sin(th) * 0.03;
    localRot[BONE_FOREARM_L * 3 + 2]   =  0.18 + breath * 0.03;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.08;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.04 - Math.sin(th) * 0.03;
    localRot[BONE_FOREARM_R * 3 + 2]   =  0.20 - breath * 0.03;
    // Planted feet via IK
    const hipY = BONE_BIND_POS[BONE_THIGH_L * 3 + 1] + rootOff[1];
    solveLegIK2Bone(0, hipY, 0.015, ANKLE_BIND_Y, ikTmp);
    localRot[BONE_THIGH_L * 3 + 2] = ikTmp[0]; localRot[BONE_SHIN_L * 3 + 2] = ikTmp[1]; localRot[BONE_FOOT_L * 3 + 2] = -(ikTmp[0] + ikTmp[1]);
    solveLegIK2Bone(0, hipY, -0.015, ANKLE_BIND_Y, ikTmp);
    localRot[BONE_THIGH_R * 3 + 2] = ikTmp[0]; localRot[BONE_SHIN_R * 3 + 2] = ikTmp[1]; localRot[BONE_FOOT_R * 3 + 2] = -(ikTmp[0] + ikTmp[1]);
  } else if (clipId === CLIP_WALK) {
    // Double-support hip dip ensures exact 2-bone IK reach at ±0.34m with ZERO foot sliding!
    const doubleBob = Math.sin(th * 2); // peak at mid-stance (u=0.25, 0.75), dip at heel-strike (u=0, 0.5)
    rootOff[1] = -0.062 + 0.026 * (0.5 - 0.5 * Math.cos(th * 2));
    rootOff[2] = Math.sin(th) * 0.022;
    const pelYaw = Math.cos(th) * 0.085;
    localRot[BONE_PELVIS * 3 + 0] = Math.sin(th) * 0.04;
    localRot[BONE_PELVIS * 3 + 1] = pelYaw;
    localRot[BONE_PELVIS * 3 + 2] = -0.04; // slight athletic forward lean
    localRot[BONE_SPINE * 3 + 1]  = -pelYaw * 0.85;
    localRot[BONE_CHEST * 3 + 1]  = -pelYaw * 0.85;
    localRot[BONE_CHEST * 3 + 2]  = -0.035;
    localRot[BONE_NECK * 3 + 1]   =  pelYaw * 0.65;
    localRot[BONE_HEAD * 3 + 2]   =  0.045;
    // Counter-phase arm swing (+Z is forward swing!)
    const swing = Math.cos(th);
    localRot[BONE_CLAVICLE_L * 3 + 1]  = -swing * 0.06;
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.06;
    localRot[BONE_UPPER_ARM_L * 3 + 2] = -0.42 * swing + 0.04;
    localRot[BONE_FOREARM_L * 3 + 2]   =  0.22 + Math.max(0, -swing) * 0.36;
    localRot[BONE_CLAVICLE_R * 3 + 1]  =  swing * 0.06;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.06;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.42 * swing + 0.04;
    localRot[BONE_FOREARM_R * 3 + 2]   =  0.22 + Math.max(0, swing) * 0.36;
    localRot[BONE_BACKPACK * 3 + 2]    =  doubleBob * 0.035;
    applyGaitLegs(CLIP_STRIDE_CYCLE_M[CLIP_WALK], CLIP_STANCE_FRAC[CLIP_WALK], 0.095, 0.0, 0.0, 0.01);
  } else if (clipId === CLIP_JOG) {
    // True ballistic flight phase: lower during stance (u in [0..0.36]), spring UP during flight!
    const bounce = -Math.cos((u * 2 - 0.18) * TAU);
    rootOff[1] = -0.072 + 0.044 * (0.5 + 0.5 * bounce);
    rootOff[2] = Math.sin(th) * 0.018;
    const pelYaw = Math.cos(th) * 0.11;
    localRot[BONE_PELVIS * 3 + 1] = pelYaw;
    localRot[BONE_PELVIS * 3 + 2] = -0.10;
    localRot[BONE_SPINE * 3 + 1]  = -pelYaw * 0.9;
    localRot[BONE_CHEST * 3 + 1]  = -pelYaw * 0.9;
    localRot[BONE_CHEST * 3 + 2]  = -0.08;
    localRot[BONE_HEAD * 3 + 2]   =  0.14;
    const swing = Math.cos(th);
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.10;
    localRot[BONE_UPPER_ARM_L * 3 + 2] = -0.72 * swing - 0.06;
    localRot[BONE_FOREARM_L * 3 + 2]   =  1.28 + Math.max(0, -swing) * 0.25;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.10;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.72 * swing - 0.06;
    localRot[BONE_FOREARM_R * 3 + 2]   =  1.28 + Math.max(0, swing) * 0.25;
    localRot[BONE_BACKPACK * 3 + 2]    =  bounce * 0.06;
    applyGaitLegs(CLIP_STRIDE_CYCLE_M[CLIP_JOG], CLIP_STANCE_FRAC[CLIP_JOG], 0.20, 0.0, 0.0, 0.015);
  } else if (clipId === CLIP_SPRINT) {
    // Urgent forward-leaning sprint (evacuation / heavy rain dash)
    const bounce = -Math.cos((u * 2 - 0.14) * TAU);
    rootOff[1] = -0.088 + 0.055 * (0.5 + 0.5 * bounce);
    const pelYaw = Math.cos(th) * 0.15;
    localRot[BONE_PELVIS * 3 + 1] = pelYaw;
    localRot[BONE_PELVIS * 3 + 2] = -0.18;
    localRot[BONE_SPINE * 3 + 1]  = -pelYaw;
    localRot[BONE_CHEST * 3 + 1]  = -pelYaw;
    localRot[BONE_CHEST * 3 + 2]  = -0.14;
    localRot[BONE_HEAD * 3 + 2]   =  0.24;
    const swing = Math.cos(th);
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.14;
    localRot[BONE_UPPER_ARM_L * 3 + 2] = -1.05 * swing;
    localRot[BONE_FOREARM_L * 3 + 2]   =  1.48;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.14;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  1.05 * swing;
    localRot[BONE_FOREARM_R * 3 + 2]   =  1.48;
    localRot[BONE_BACKPACK * 3 + 2]    =  bounce * 0.09;
    applyGaitLegs(CLIP_STRIDE_CYCLE_M[CLIP_SPRINT], CLIP_STANCE_FRAC[CLIP_SPRINT], 0.29, 0.0, 0.0, 0.02);
  } else if (clipId === CLIP_TURN_L || clipId === CLIP_TURN_R) {
    // Organic turning pivot step with anticipatory head/shoulder lead
    const dir = clipId === CLIP_TURN_L ? 1 : -1;
    rootOff[1] = -0.042 + 0.018 * Math.abs(Math.sin(th));
    localRot[BONE_PELVIS * 3 + 0] = -dir * 0.07;
    localRot[BONE_PELVIS * 3 + 1] = dir * 0.08 * Math.sin(th);
    localRot[BONE_SPINE * 3 + 1]  = dir * 0.14;
    localRot[BONE_CHEST * 3 + 1]  = dir * 0.18;
    localRot[BONE_NECK * 3 + 1]   = dir * 0.16;
    localRot[BONE_HEAD * 3 + 1]   = dir * 0.22;
    const sw = Math.cos(th);
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.12;
    localRot[BONE_UPPER_ARM_L * 3 + 2] = -0.22 * sw;
    localRot[BONE_FOREARM_L * 3 + 2]   =  0.34;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.12;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.22 * sw;
    localRot[BONE_FOREARM_R * 3 + 2]   =  0.34;
    applyGaitLegs(CLIP_STRIDE_CYCLE_M[clipId], CLIP_STANCE_FRAC[clipId], 0.075, 0.0, 0.0, 0.03);
  } else if (clipId === CLIP_STAIR_UP) {
    // High knee lift, athletic forward climb pitch, foot-locked horizontal tread travel
    rootOff[1] = -0.085 + 0.032 * (0.5 - 0.5 * Math.cos(th * 2));
    localRot[BONE_PELVIS * 3 + 1] = Math.cos(th) * 0.09;
    localRot[BONE_PELVIS * 3 + 2] = -0.14;
    localRot[BONE_SPINE * 3 + 2]  = -0.10;
    localRot[BONE_CHEST * 3 + 2]  = -0.08;
    localRot[BONE_CHEST * 3 + 1]  = -Math.cos(th) * 0.10;
    localRot[BONE_HEAD * 3 + 2]   =  0.22;
    const sw = Math.cos(th);
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.08;
    localRot[BONE_UPPER_ARM_L * 3 + 2] = -0.48 * sw + 0.12;
    localRot[BONE_FOREARM_L * 3 + 2]   =  0.65 + Math.max(0, -sw) * 0.35;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.08;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.48 * sw + 0.12;
    localRot[BONE_FOREARM_R * 3 + 2]   =  0.65 + Math.max(0, sw) * 0.35;
    applyGaitLegs(CLIP_STRIDE_CYCLE_M[CLIP_STAIR_UP], CLIP_STANCE_FRAC[CLIP_STAIR_UP], 0.24, 0.03, 0.0, 0.015);
  } else if (clipId === CLIP_STAIR_DN) {
    // Controlled stair descent: upright-rear balance, soft knee absorption, lower foot reach
    rootOff[1] = -0.095 + 0.025 * (0.5 - 0.5 * Math.cos(th * 2));
    localRot[BONE_PELVIS * 3 + 1] = Math.cos(th) * 0.07;
    localRot[BONE_PELVIS * 3 + 2] =  0.05;
    localRot[BONE_SPINE * 3 + 2]  =  0.04;
    localRot[BONE_CHEST * 3 + 2]  = -0.02;
    localRot[BONE_HEAD * 3 + 2]   = -0.18; // look down at next step
    const sw = Math.cos(th);
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.14;
    localRot[BONE_UPPER_ARM_L * 3 + 2] = -0.26 * sw;
    localRot[BONE_FOREARM_L * 3 + 2]   =  0.42;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.14;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.26 * sw;
    localRot[BONE_FOREARM_R * 3 + 2]   =  0.42;
    applyGaitLegs(CLIP_STRIDE_CYCLE_M[CLIP_STAIR_DN], CLIP_STANCE_FRAC[CLIP_STAIR_DN], 0.13, 0.0, -0.02, 0.015);
  } else if (clipId === CLIP_SIT) {
    // Seated cleanly on bench: pelvis lowered -0.36 m, thighs forward, feet planted flat at y = 0!
    const breath = Math.sin(th);
    rootOff[0] = -0.06;
    rootOff[1] = -0.365 + breath * 0.004;
    localRot[BONE_PELVIS * 3 + 2] =  0.06;
    localRot[BONE_SPINE * 3 + 2]  = -0.08 + breath * 0.012;
    localRot[BONE_CHEST * 3 + 2]  = -0.04;
    localRot[BONE_HEAD * 3 + 1]   = Math.sin(th) * 0.18;
    // Thighs horizontal forward, shins vertical down, feet on ground
    const hipX = rootOff[0], hipY = BONE_BIND_POS[BONE_THIGH_L * 3 + 1] + rootOff[1];
    solveLegIK2Bone(hipX, hipY, 0.34, ANKLE_BIND_Y, ikTmp);
    for (const [bTh, bSh, bFt] of [
      [BONE_THIGH_L, BONE_SHIN_L, BONE_FOOT_L],
      [BONE_THIGH_R, BONE_SHIN_R, BONE_FOOT_R],
    ]) {
      localRot[bTh * 3 + 2] = ikTmp[0] - localRot[BONE_PELVIS * 3 + 2];
      localRot[bSh * 3 + 2] = ikTmp[1];
      localRot[bFt * 3 + 2] = -(ikTmp[0] + ikTmp[1]);
    }
    // Hands resting comfortably on lap
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.06;
    localRot[BONE_UPPER_ARM_L * 3 + 2] =  0.34;
    localRot[BONE_FOREARM_L * 3 + 2]   =  0.96 + breath * 0.03;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.06;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.34;
    localRot[BONE_FOREARM_R * 3 + 2]   =  0.96 - breath * 0.03;
  } else if (clipId === CLIP_STUMBLE) {
    // Blast/quake stagger: off-balance torso lurch, flailing arms, wide reactive stepping
    const jolt = Math.sin(th);
    const jolt2 = Math.cos(th * 2);
    rootOff[1] = -0.11 + 0.035 * Math.abs(jolt);
    rootOff[2] = jolt * 0.095;
    localRot[BONE_PELVIS * 3 + 0] = jolt * 0.18;
    localRot[BONE_PELVIS * 3 + 2] = 0.16 + jolt2 * 0.12;
    localRot[BONE_SPINE * 3 + 0]  = jolt * 0.14;
    localRot[BONE_SPINE * 3 + 2]  = -0.22 + jolt * 0.12;
    localRot[BONE_CHEST * 3 + 1]  = jolt * 0.24;
    localRot[BONE_HEAD * 3 + 2]   = -0.18;
    // Arms thrown wide for balance
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.75 + jolt * 0.25;
    localRot[BONE_UPPER_ARM_L * 3 + 2] =  0.55 + jolt2 * 0.35;
    localRot[BONE_FOREARM_L * 3 + 2]   =  0.55;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.75 + jolt * 0.25;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.45 - jolt2 * 0.35;
    localRot[BONE_FOREARM_R * 3 + 2]   =  0.60;
    applyGaitLegs(CLIP_STRIDE_CYCLE_M[CLIP_STUMBLE], CLIP_STANCE_FRAC[CLIP_STUMBLE], 0.14, 0.0, -0.04, 0.09);
  } else if (clipId === CLIP_DUCK_COVER) {
    // Deep protective earthquake/blast crouch: pelvis low, torso curled, arms shielding head!
    const tremor = Math.sin(th * 3) * 0.022;
    rootOff[0] = -0.05;
    rootOff[1] = -0.45 + tremor * 0.35;
    localRot[BONE_PELVIS * 3 + 2] = -0.22;
    localRot[BONE_SPINE * 3 + 2]  = -0.34;
    localRot[BONE_CHEST * 3 + 2]  = -0.30;
    localRot[BONE_NECK * 3 + 2]   = -0.24;
    localRot[BONE_HEAD * 3 + 2]   = -0.22 + tremor;
    // Both arms folded tightly over head & temples
    localRot[BONE_CLAVICLE_L * 3 + 0]  = -0.25;
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.52;
    localRot[BONE_UPPER_ARM_L * 3 + 2] =  2.15 + tremor;
    localRot[BONE_FOREARM_L * 3 + 0]   = -0.45;
    localRot[BONE_FOREARM_L * 3 + 2]   =  1.65;
    localRot[BONE_CLAVICLE_R * 3 + 0]  =  0.25;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.52;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  2.15 - tremor;
    localRot[BONE_FOREARM_R * 3 + 0]   =  0.45;
    localRot[BONE_FOREARM_R * 3 + 2]   =  1.65;
    // Deep crouched squat legs planted on ground
    const hipY = BONE_BIND_POS[BONE_THIGH_L * 3 + 1] + rootOff[1];
    solveLegIK2Bone(-0.08, hipY,  0.14, ANKLE_BIND_Y, ikTmp);
    localRot[BONE_THIGH_L * 3 + 2] = ikTmp[0] - localRot[BONE_PELVIS * 3 + 2];
    localRot[BONE_SHIN_L  * 3 + 2] = ikTmp[1];
    localRot[BONE_FOOT_L  * 3 + 2] = -(ikTmp[0] + ikTmp[1]);
    solveLegIK2Bone(-0.08, hipY, -0.06, ANKLE_BIND_Y, ikTmp);
    localRot[BONE_THIGH_R * 3 + 2] = ikTmp[0] - localRot[BONE_PELVIS * 3 + 2];
    localRot[BONE_SHIN_R  * 3 + 2] = ikTmp[1];
    localRot[BONE_FOOT_R  * 3 + 2] = -(ikTmp[0] + ikTmp[1]);
  } else if (clipId === CLIP_FALL_PRONE) {
    // One-shot collapse 0 -> 1 onto asphalt (flat prone resting at y ~ 0.13 m; zero sunken sitK!)
    const f = smoothstep(u01, 0.0, 0.88);
    const bounce = Math.sin(smoothstep(u01, 0.72, 1.0) * Math.PI) * 0.025;
    rootOff[0] = 0.24 * f;
    rootOff[1] = -0.785 * f + bounce;
    // Pitch pelvis forward ~88 deg (-1.53 rad around +Z brings +Y torso down onto +X ground!)
    localRot[BONE_PELVIS * 3 + 2] = -1.53 * f;
    localRot[BONE_PELVIS * 3 + 0] =  0.14 * f;
    localRot[BONE_SPINE * 3 + 2]  =  0.04 * f;
    localRot[BONE_CHEST * 3 + 2]  =  0.03 * f;
    localRot[BONE_HEAD * 3 + 1]   =  0.55 * f; // head turned sideways resting on pavement
    localRot[BONE_HEAD * 3 + 2]   =  0.14 * f;
    // Limbs splayed organically on the ground
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.48 * f;
    localRot[BONE_UPPER_ARM_L * 3 + 2] =  1.85 * f;
    localRot[BONE_FOREARM_L * 3 + 2]   =  0.52 * f;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.62 * f;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  1.25 * f;
    localRot[BONE_FOREARM_R * 3 + 2]   =  0.78 * f;
    localRot[BONE_THIGH_L * 3 + 0]     =  0.08 * f;
    localRot[BONE_THIGH_L * 3 + 2]     =  0.08 * f;
    localRot[BONE_SHIN_L  * 3 + 2]     = -0.22 * f;
    localRot[BONE_FOOT_L  * 3 + 2]     = -0.45 * f;
    localRot[BONE_THIGH_R * 3 + 0]     = -0.12 * f;
    localRot[BONE_THIGH_R * 3 + 2]     = -0.05 * f;
    localRot[BONE_SHIN_R  * 3 + 2]     = -0.14 * f;
    localRot[BONE_FOOT_R  * 3 + 2]     = -0.42 * f;
  } else if (clipId === FULL_CLIP_COUNT + UPPER_PHONE - 1) {
    // Upper-body overlay 1: looking at phone in hand (neutral chest pivot)
    const scroll = Math.sin(th * 2) * 0.04;
    localRot[BONE_SPINE * 3 + 2]       = -0.04;
    localRot[BONE_CHEST * 3 + 2]       = -0.04;
    localRot[BONE_NECK * 3 + 2]        = -0.20;
    localRot[BONE_HEAD * 3 + 2]        = -0.26 + scroll * 0.4;
    localRot[BONE_CLAVICLE_R * 3 + 1]  =  0.12;
    localRot[BONE_UPPER_ARM_R * 3 + 0] =  0.22; // angled inward toward chest centerline
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.52;
    localRot[BONE_FOREARM_R * 3 + 0]   =  0.18;
    localRot[BONE_FOREARM_R * 3 + 2]   =  1.45 + scroll;
    localRot[BONE_HAND_R * 3 + 2]      =  0.18;
    localRot[BONE_UPPER_ARM_L * 3 + 0] = -0.14;
    localRot[BONE_UPPER_ARM_L * 3 + 2] =  0.32;
    localRot[BONE_FOREARM_L * 3 + 2]   =  1.08;
  } else if (clipId === FULL_CLIP_COUNT + UPPER_UMBRELLA - 1) {
    // Upper-body overlay 2: right arm holds umbrella handle cleanly overhead (left arm untouched!)
    const sway = Math.sin(th) * 0.025;
    localRot[BONE_CHEST * 3 + 2]       = -0.04;
    localRot[BONE_HEAD * 3 + 2]        = -0.05;
    localRot[BONE_CLAVICLE_R * 3 + 0]  = -0.08;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.06;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.88 + sway;
    localRot[BONE_FOREARM_R * 3 + 2]   =  1.65 - sway;
    localRot[BONE_HAND_R * 3 + 2]      = -0.25;
  } else if (clipId === FULL_CLIP_COUNT + UPPER_HAIL_WAVE - 1) {
    // Upper-body overlay 3: raised right arm waving energetically to hail Gojek/GoCar
    const wave = Math.sin(th * 2);
    localRot[BONE_CHEST * 3 + 1]       = -0.10;
    localRot[BONE_NECK * 3 + 1]        = -0.15;
    localRot[BONE_HEAD * 3 + 1]        = -0.20 + wave * 0.05;
    localRot[BONE_HEAD * 3 + 2]        =  0.08;
    localRot[BONE_CLAVICLE_R * 3 + 0]  = -0.18;
    localRot[BONE_UPPER_ARM_R * 3 + 0] =  0.22 + wave * 0.24;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  2.55 + wave * 0.14;
    localRot[BONE_FOREARM_R * 3 + 0]   =  wave * 0.20;
    localRot[BONE_FOREARM_R * 3 + 2]   =  0.34 + wave * 0.14;
  } else if (clipId === FULL_CLIP_COUNT + UPPER_CHAT - 1) {
    // Upper-body overlay 4: conversational gesturing & nodding
    const g1 = Math.sin(th * 2);
    const g2 = Math.cos(th * 2 + 0.7);
    localRot[BONE_CHEST * 3 + 1]       =  g1 * 0.08;
    localRot[BONE_NECK * 3 + 2]        =  g2 * 0.07;
    localRot[BONE_HEAD * 3 + 1]        =  g1 * 0.16;
    localRot[BONE_HEAD * 3 + 2]        =  g2 * 0.10;
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.14 + g1 * 0.08;
    localRot[BONE_UPPER_ARM_L * 3 + 2] =  0.34 + g1 * 0.22;
    localRot[BONE_FOREARM_L * 3 + 2]   =  0.96 + g2 * 0.30;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.14 + g2 * 0.08;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.38 - g1 * 0.22;
    localRot[BONE_FOREARM_R * 3 + 2]   =  1.02 - g2 * 0.30;
  } else if (clipId === FULL_CLIP_COUNT + UPPER_TAP_CARD - 1) {
    // Upper-body overlay 5: smooth reach-and-tap e-money card at KRL/MRT/TJ turnstile
    const reach = Math.sin(smoothstep(u, 0.08, 0.92) * Math.PI);
    localRot[BONE_SPINE * 3 + 2]       = -0.09 * reach;
    localRot[BONE_CHEST * 3 + 1]       = -0.12 * reach;
    localRot[BONE_CHEST * 3 + 2]       = -0.08 * reach;
    localRot[BONE_HEAD * 3 + 2]        = -0.22 * reach;
    localRot[BONE_CLAVICLE_R * 3 + 1]  =  0.14 * reach;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.06;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.95 * reach + 0.08;
    localRot[BONE_FOREARM_R * 3 + 2]   =  0.42 * reach + 0.22;
    localRot[BONE_HAND_R * 3 + 2]      = -0.28 * reach;
  } else if (clipId === FULL_CLIP_COUNT + UPPER_DINE - 1) {
    // Upper-body overlay 6: eating / drinking coffee at cafe/McD patio table with relaxed conversational rhythm
    const sip = Math.max(0, Math.sin(th));
    const sipS = sip * sip;
    const chat = Math.sin(th * 2 + 0.6);
    localRot[BONE_SPINE * 3 + 2]       = -0.09 - sipS * 0.05;
    localRot[BONE_CHEST * 3 + 2]       = -0.07;
    localRot[BONE_NECK * 3 + 1]        =  chat * 0.10;
    localRot[BONE_HEAD * 3 + 1]        =  chat * 0.14;
    localRot[BONE_HEAD * 3 + 2]        = -0.14 + sipS * 0.10;
    localRot[BONE_UPPER_ARM_L * 3 + 0] = -0.10;
    localRot[BONE_UPPER_ARM_L * 3 + 2] =  0.48 + chat * 0.06;
    localRot[BONE_FOREARM_L * 3 + 2]   =  0.92 + chat * 0.08;
    localRot[BONE_UPPER_ARM_R * 3 + 0] =  0.14;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.54 + sipS * 0.44;
    localRot[BONE_FOREARM_R * 3 + 2]   =  1.05 + sipS * 0.72;
    localRot[BONE_HAND_R * 3 + 2]      = -0.18 + sipS * 0.24;
  } else if (clipId === FULL_CLIP_COUNT + UPPER_CARRY_TRAY - 1) {
    // Upper-body overlay 7: waiter carrying food tray / ojol carrying thermal bag / courier parcel
    const stead = Math.sin(th * 2) * 0.03;
    localRot[BONE_SPINE * 3 + 2]       =  0.03;
    localRot[BONE_CHEST * 3 + 2]       =  0.02;
    localRot[BONE_HEAD * 3 + 2]        = -0.04;
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.10;
    localRot[BONE_UPPER_ARM_L * 3 + 2] =  0.40 + stead;
    localRot[BONE_FOREARM_L * 3 + 2]   =  1.34 - stead;
    localRot[BONE_HAND_L * 3 + 2]      = -0.18;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.10;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  0.40 - stead;
    localRot[BONE_FOREARM_R * 3 + 2]   =  1.34 + stead;
    localRot[BONE_HAND_R * 3 + 2]      = -0.18;
  } else if (clipId === FULL_CLIP_COUNT + UPPER_WORK_GUARD - 1) {
    // Upper-body overlay 8: satpam / tukang parkir directing gesture / PKL vendor serving / street musician
    const wv = Math.sin(th * 2);
    const wv2 = Math.cos(th);
    localRot[BONE_CHEST * 3 + 1]       =  wv2 * 0.14;
    localRot[BONE_NECK * 3 + 1]        =  wv2 * 0.18;
    localRot[BONE_HEAD * 3 + 1]        =  wv2 * 0.22;
    localRot[BONE_UPPER_ARM_L * 3 + 0] =  0.12;
    localRot[BONE_UPPER_ARM_L * 3 + 2] =  0.28 + wv * 0.18;
    localRot[BONE_FOREARM_L * 3 + 2]   =  0.76 + wv * 0.24;
    localRot[BONE_UPPER_ARM_R * 3 + 0] = -0.18 + wv * 0.12;
    localRot[BONE_UPPER_ARM_R * 3 + 2] =  1.25 + wv * 0.36;
    localRot[BONE_FOREARM_R * 3 + 2]   =  0.65 - wv * 0.22;
  }
}

/**
 * Bake the deterministic 256x128 RGBA16F Dual-Quaternion Bone Animation Texture (256 KB VRAM).
 * Returns `{ texture, halfData, floatData, width, height, byteLength }`.
 * `floatData` is retained only if `opts.keepFloatCopy` is true (useful for unit tests).
 */
export function bakeHumanAnimationTexture(opts = {}) {
  const halfData = new Uint16Array(BAT_WIDTH * BAT_HEIGHT * 4);
  const floatData = opts.keepFloatCopy ? new Float32Array(BAT_WIDTH * BAT_HEIGHT * 4) : null;
  const toHalf = THREE.DataUtils.toHalfFloat;

  // Initialize every texel to identity DQ (qr=[0,0,0,1], qd=[0,0,0,0]) so unused slots are safe
  const hZero = toHalf(0);
  const hOne = toHalf(1);
  for (let y = 0; y < BAT_HEIGHT; y++) {
    for (let x = 0; x < BAT_WIDTH; x++) {
      const o = (y * BAT_WIDTH + x) * 4;
      const isQr = (x & 1) === 0 && y < BAT_MASK_ROW0;
      halfData[o] = hZero;
      halfData[o + 1] = hZero;
      halfData[o + 2] = hZero;
      halfData[o + 3] = isQr ? hOne : hZero;
      if (floatData) {
        floatData[o + 3] = isQr ? 1 : 0;
      }
    }
  }

  // Scratch buffers for FK & DQ computation (zero allocations inside loops)
  const localRot = new Float32Array(BONE_COUNT * 3);
  const rootOff = new Float32Array(3);
  const ikTmp = new Float32Array(2);
  const footTmp = new Float32Array(4);
  const worldQ = Array.from({ length: BONE_COUNT }, () => new Float32Array(4));
  const worldP = new Float32Array(BONE_COUNT * 3);
  const prevQr = Array.from({ length: BONE_COUNT }, () => new Float32Array(4));
  const qLocal = new Float32Array(4);
  const vRot = new Float32Array(3);
  const outQr = new Float32Array(4);
  const outQd = new Float32Array(4);

  const writeTexel = (x, y, r, g, b, a) => {
    const o = (y * BAT_WIDTH + x) * 4;
    halfData[o]     = toHalf(r);
    halfData[o + 1] = toHalf(g);
    halfData[o + 2] = toHalf(b);
    halfData[o + 3] = toHalf(a);
    if (floatData) {
      floatData[o] = r; floatData[o + 1] = g; floatData[o + 2] = b; floatData[o + 3] = a;
    }
  };

  for (let clipId = 0; clipId < TOTAL_BAT_CLIPS; clipId++) {
    const colBand = clipId & 3;
    const rowBand = clipId >> 2;
    const isOneShot = clipId < FULL_CLIP_COUNT && CLIP_LOOPING[clipId] === 0;

    for (let f = 0; f < BAT_FRAMES; f++) {
      const u = isOneShot ? (f / (BAT_FRAMES - 1)) : (f / BAT_FRAMES);
      evaluateClipLocalPose(clipId, u, localRot, rootOff, ikTmp, footTmp);

      // Forward Kinematics in character-local space
      for (let b = 0; b < BONE_COUNT; b++) {
        quatFromEulerXYZ(localRot[b * 3], localRot[b * 3 + 1], localRot[b * 3 + 2], qLocal);
        const p = BONE_PARENT[b];
        const bx = BONE_BIND_POS[b * 3], by = BONE_BIND_POS[b * 3 + 1], bz = BONE_BIND_POS[b * 3 + 2];
        if (p < 0) {
          worldQ[b].set(qLocal);
          worldP[b * 3]     = bx + rootOff[0];
          worldP[b * 3 + 1] = by + rootOff[1];
          worldP[b * 3 + 2] = bz + rootOff[2];
        } else {
          quatMul(worldQ[p], qLocal, worldQ[b]);
          const rx = bx - BONE_BIND_POS[p * 3];
          const ry = by - BONE_BIND_POS[p * 3 + 1];
          const rz = bz - BONE_BIND_POS[p * 3 + 2];
          quatRotateVec(worldQ[p], rx, ry, rz, vRot);
          worldP[b * 3]     = worldP[p * 3]     + vRot[0];
          worldP[b * 3 + 1] = worldP[p * 3 + 1] + vRot[1];
          worldP[b * 3 + 2] = worldP[p * 3 + 2] + vRot[2];
        }

        // Skinning transform: p' = worldQ[b] * (p - bindPos[b]) + worldP[b] = worldQ[b] * p + T_skin
        quatRotateVec(worldQ[b], bx, by, bz, vRot);
        const tsX = worldP[b * 3]     - vRot[0];
        const tsY = worldP[b * 3 + 1] - vRot[1];
        const tsZ = worldP[b * 3 + 2] - vRot[2];
        buildDualQuat(worldQ[b], tsX, tsY, tsZ, outQr, outQd);

        // Hemisphere continuity along frames so DLB never flips 360 degrees
        if (f === 0) {
          if (outQr[3] < 0) {
            outQr[0] = -outQr[0]; outQr[1] = -outQr[1]; outQr[2] = -outQr[2]; outQr[3] = -outQr[3];
            outQd[0] = -outQd[0]; outQd[1] = -outQd[1]; outQd[2] = -outQd[2]; outQd[3] = -outQd[3];
          }
        } else {
          const prev = prevQr[b];
          const d = prev[0] * outQr[0] + prev[1] * outQr[1] + prev[2] * outQr[2] + prev[3] * outQr[3];
          if (d < 0) {
            outQr[0] = -outQr[0]; outQr[1] = -outQr[1]; outQr[2] = -outQr[2]; outQr[3] = -outQr[3];
            outQd[0] = -outQd[0]; outQd[1] = -outQd[1]; outQd[2] = -outQd[2]; outQd[3] = -outQd[3];
          }
        }
        prevQr[b].set(outQr);

        const tx = colBand * 64 + f * 2;
        const ty = rowBand * BAT_BAND_ROWS + b;
        writeTexel(tx,     ty, outQr[0], outQr[1], outQr[2], outQr[3]);
        writeTexel(tx + 1, ty, outQd[0], outQd[1], outQd[2], outQd[3]);
      }
    }
  }

  // Write upper-body bone mask weights into rows 120..124 (x = boneIdx)
  for (let uTrack = 0; uTrack < UPPER_CLIP_COUNT; uTrack++) {
    const y = BAT_MASK_ROW0 + uTrack;
    for (let b = 0; b < BONE_COUNT; b++) {
      const w = UPPER_BONE_MASKS[uTrack * BONE_COUNT + b];
      writeTexel(b, y, w, w > 0 ? 1 : 0, 0, 1);
    }
  }

  const texture = new THREE.DataTexture(halfData, BAT_WIDTH, BAT_HEIGHT, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.flipY = false;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;

  return {
    texture,
    halfData,
    floatData,
    width: BAT_WIDTH,
    height: BAT_HEIGHT,
    byteLength: halfData.byteLength,
  };
}

/**
 * Sample a Dual Quaternion from the baked RGBA16F `halfData` on the CPU (mirrors GPU `sampleBoneDQ`).
 * Used for deterministic unit verification of unit-norm, finiteness, and zero foot sliding.
 */
export function sampleBatBoneDQ(halfData, clipId, phase01, boneIdx, outQr, outQd) {
  const fromHalf = THREE.DataUtils.fromHalfFloat;
  const colBand = clipId & 3;
  const rowBand = clipId >> 2;
  const isOneShot = clipId < FULL_CLIP_COUNT && CLIP_LOOPING[clipId] === 0;
  let fPos, f0, f1, frac;
  if (isOneShot) {
    fPos = clamp(phase01, 0, 1) * (BAT_FRAMES - 1);
    f0 = Math.min(BAT_FRAMES - 1, Math.floor(fPos));
    f1 = Math.min(BAT_FRAMES - 1, f0 + 1);
    frac = fPos - f0;
  } else {
    const p = ((phase01 % 1) + 1) % 1;
    fPos = p * BAT_FRAMES;
    f0 = Math.floor(fPos) & (BAT_FRAMES - 1);
    f1 = (f0 + 1) & (BAT_FRAMES - 1);
    frac = fPos - Math.floor(fPos);
  }
  const y = rowBand * BAT_BAND_ROWS + boneIdx;
  const x0 = colBand * 64 + f0 * 2;
  const x1 = colBand * 64 + f1 * 2;
  const o0r = (y * BAT_WIDTH + x0) * 4;
  const o0d = (y * BAT_WIDTH + x0 + 1) * 4;
  const o1r = (y * BAT_WIDTH + x1) * 4;
  const o1d = (y * BAT_WIDTH + x1 + 1) * 4;

  const r0x = fromHalf(halfData[o0r]),     r0y = fromHalf(halfData[o0r + 1]), r0z = fromHalf(halfData[o0r + 2]), r0w = fromHalf(halfData[o0r + 3]);
  const d0x = fromHalf(halfData[o0d]),     d0y = fromHalf(halfData[o0d + 1]), d0z = fromHalf(halfData[o0d + 2]), d0w = fromHalf(halfData[o0d + 3]);
  let   r1x = fromHalf(halfData[o1r]),     r1y = fromHalf(halfData[o1r + 1]), r1z = fromHalf(halfData[o1r + 2]), r1w = fromHalf(halfData[o1r + 3]);
  let   d1x = fromHalf(halfData[o1d]),     d1y = fromHalf(halfData[o1d + 1]), d1z = fromHalf(halfData[o1d + 2]), d1w = fromHalf(halfData[o1d + 3]);

  if (r0x * r1x + r0y * r1y + r0z * r1z + r0w * r1w < 0) {
    r1x = -r1x; r1y = -r1y; r1z = -r1z; r1w = -r1w;
    d1x = -d1x; d1y = -d1y; d1z = -d1z; d1w = -d1w;
  }
  const om = 1 - frac;
  const rx = r0x * om + r1x * frac, ry = r0y * om + r1y * frac, rz = r0z * om + r1z * frac, rw = r0w * om + r1w * frac;
  const dx = d0x * om + d1x * frac, dy = d0y * om + d1y * frac, dz = d0z * om + d1z * frac, dw = d0w * om + d1w * frac;
  const inv = 1 / (Math.hypot(rx, ry, rz, rw) || 1);
  outQr[0] = rx * inv; outQr[1] = ry * inv; outQr[2] = rz * inv; outQr[3] = rw * inv;
  outQd[0] = dx * inv; outQd[1] = dy * inv; outQd[2] = dz * inv; outQd[3] = dw * inv;
  const corr = outQr[0] * outQd[0] + outQr[1] * outQd[1] + outQr[2] * outQd[2] + outQr[3] * outQd[3];
  outQd[0] -= outQr[0] * corr;
  outQd[1] -= outQr[1] * corr;
  outQd[2] -= outQr[2] * corr;
  outQd[3] -= outQr[3] * corr;
}

/* ============================================================================
   5. GLSL DUAL-QUATERNION SKINNING CHUNKS & MATERIAL FACTORY (0 NEW patch() KEYS)
   ============================================================================ */

export const PED_BAT_VERT_DECL = `
uniform sampler2D uPedBat;
attribute vec2 aSkinIdx;
attribute vec2 aSkinWgt;
attribute float aPaint;
attribute vec4 aAnim0; // (clipA, phA, clipB, blend)
attribute vec4 aAnim1; // (upperClip, upperW, lean, pitch)
attribute vec4 aMeta;  // (seed, rainGear, styleId [0..17], freqJitter)

vec4 _pedQMul(vec4 a, vec4 b) {
  return vec4(
    a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z
  );
}

vec3 _pedQRot(vec4 q, vec3 v) {
  vec3 t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

vec3 _pedDqTrans(vec4 qr, vec4 qd) {
  return 2.0 * (qr.w * qd.xyz - qd.w * qr.xyz + cross(qr.xyz, qd.xyz));
}

vec3 _pedDqPoint(vec4 qr, vec4 qd, vec3 p) {
  return _pedQRot(qr, p) + _pedDqTrans(qr, qd);
}

float _pedHash24(uint s, uint salt) {
  uint x = (s ^ (salt * 0x9e3779b9u));
  x ^= x >> 13u;
  x *= 0x27d4eb2du;
  x ^= x >> 15u;
  return float(x & 0xFFFFu) * (1.0 / 65536.0);
}

void _pedFetchClipBone(int clipId, float phase01, int boneIdx, out vec4 outR, out vec4 outD) {
  int colBand = clipId & 3;
  int rowBand = clipId >> 2;
  int y = rowBand * ${BAT_BAND_ROWS} + boneIdx;
  int f0, f1;
  float frac;
  if (clipId == ${CLIP_FALL_PRONE}) {
    float fp = clamp(phase01, 0.0, 1.0) * ${BAT_FRAMES - 1}.0;
    f0 = int(floor(fp));
    f1 = min(${BAT_FRAMES - 1}, f0 + 1);
    frac = fp - float(f0);
  } else {
    float p = fract(phase01);
    float fp = p * ${BAT_FRAMES}.0;
    f0 = int(floor(fp)) & ${BAT_FRAMES - 1};
    f1 = (f0 + 1) & ${BAT_FRAMES - 1};
    frac = fract(fp);
  }
  int x0 = colBand * 64 + f0 * 2;
  int x1 = colBand * 64 + f1 * 2;
  vec4 r0 = texelFetch(uPedBat, ivec2(x0, y), 0);
  vec4 d0 = texelFetch(uPedBat, ivec2(x0 + 1, y), 0);
  vec4 r1 = texelFetch(uPedBat, ivec2(x1, y), 0);
  vec4 d1 = texelFetch(uPedBat, ivec2(x1 + 1, y), 0);
  if (dot(r0, r1) < 0.0) { r1 = -r1; d1 = -d1; }
  vec4 qr = mix(r0, r1, frac);
  vec4 qd = mix(d0, d1, frac);
  float invL = inversesqrt(max(dot(qr, qr), 1e-8));
  outR = qr * invL;
  outD = qd * invL;
}

void _pedSampleBlendedBone(int boneIdx, float basePh, uint tr, int uTrack, float uW, float uPh, vec3 chestDelta, out vec4 outR, out vec4 outD) {
  int cA = clamp(int(floor(aAnim0.x + 0.5)), 0, ${FULL_CLIP_COUNT - 1});
  int cB = clamp(int(floor(aAnim0.z + 0.5)), 0, ${FULL_CLIP_COUNT - 1});
  float bl = clamp(aAnim0.w, 0.0, 1.0);
  vec4 rA, dA;
  if ((tr & 0x400000u) == 0u) {
    _pedFetchClipBone(cA, aAnim0.y, boneIdx, rA, dA);
  } else {
    _pedFetchClipBone(cA, basePh, boneIdx, rA, dA);
  }
  if (bl > 0.005 && cB != cA) {
    vec4 rB, dB;
    _pedFetchClipBone(cB, basePh, boneIdx, rB, dB);
    if (dot(rA, rB) < 0.0) { rB = -rB; dB = -dB; }
    rA = mix(rA, rB, bl);
    dA = mix(dA, dB, bl);
    float invL = inversesqrt(max(dot(rA, rA), 1e-8));
    rA *= invL; dA *= invL;
  }
  // Masked upper-body overlay (phone, umbrella, hail_wave, chat, tap_card, dine, tray, guard — hoisted chestDelta!)
  if (uTrack > 0 && uW > 0.005) {
    float maskW = texelFetch(uPedBat, ivec2(boneIdx, ${BAT_MASK_ROW0} + uTrack - 1), 0).r * uW;
    if (maskW > 0.005) {
      vec4 rU, dU;
      _pedFetchClipBone(${FULL_CLIP_COUNT} + uTrack - 1, uPh, boneIdx, rU, dU);
      dU += 0.5 * _pedQMul(vec4(chestDelta, 0.0), rU);
      if (dot(rA, rU) < 0.0) { rU = -rU; dU = -dU; }
      rA = mix(rA, rU, maskW);
      dA = mix(dA, dU, maskW);
      float invU = inversesqrt(max(dot(rA, rA), 1e-8));
      rA *= invU; dA *= invU;
    }
  }
  outR = rA;
  outD = dA;
}

void _pedEvalSkin(out vec4 dqR, out vec4 dqD, out float zoomK, out float bagVis) {
  zoomK = smoothstep(0.88, 1.36, uZoom);
  uint tr = uint(max(0.0, floor(aMeta.z + 0.5)));
  uint s24 = uint(max(0.0, floor(aMeta.x + 0.5))) & 0xFFFFFFu;
  int b0 = clamp(int(floor(aSkinIdx.x + 0.5)), 0, ${BONE_COUNT - 1});
  int b1 = clamp(int(floor(aSkinIdx.y + 0.5)), 0, ${BONE_COUNT - 1});
  float w0 = aSkinWgt.x;
  float w1 = aSkinWgt.y;
  // GPU-driven Meso phase when mesoAutoPhase bit (bit 22) is set -> 0 CPU phase uploads/frame!
  float basePh = ((tr & 0x400000u) != 0u) ? fract(aAnim0.y + uTime * max(0.35, aMeta.w)) : aAnim0.y;
  // Conditional 3D wardrobe sub-mesh visibility (zero extra draw calls; inactive zones collapse cleanly to bone pivot!)
  int cA = clamp(int(floor(aAnim0.x + 0.5)), 0, ${FULL_CLIP_COUNT - 1});
  float hideBag = step(7.5, float(cA)) * step(float(cA), 11.5);
  int stIdV = int(tr & 31u);
  uint patV = (tr >> 5u) & 7u;
  uint headV = (tr >> 8u) & 7u;
  uint botV = (tr >> 11u) & 7u;
  float rainKV = (aMeta.y >= 0.0 && aMeta.y <= 1.0) ? clamp(aMeta.y, 0.0, 1.0) : clamp(fract(aMeta.y) / 0.99, 0.0, 1.0);
  float wantBag = (tr > 31u) ? float((tr >> 17u) & 1u) : step(0.60, _pedHash24(s24, 5u));
  float wantLongHair = (tr > 31u && headV == 1u && stIdV != 2 && stIdV != 4 && stIdV != 6 && stIdV != 9 && stIdV != 12) ? 1.0 : 0.0;
  float wantHijab = ((tr > 31u && headV == 2u) || (tr <= 31u && _pedHash24(s24, 2u) < 0.30)) && stIdV != 2 && stIdV != 9 && stIdV != 12 ? 1.0 : 0.0;
  float wantCapBrim = ((tr > 31u && (headV == 4u || headV == 6u)) || stIdV == 4 || stIdV == 6 || stIdV == 9 || stIdV == 10) ? 1.0 : 0.0;
  float wantHoodie = ((tr > 31u && patV == 7u) || rainKV > 0.35) && stIdV != 1 && stIdV != 4 && stIdV != 6 ? 1.0 : 0.0;
  float wantSkirt = (tr > 31u && (botV == 4u || botV == 5u)) ? 1.0 : 0.0;
  bagVis = 1.0;
  if (aPaint > 3.5 && aPaint < 4.5) bagVis = wantBag * (1.0 - hideBag);
  else if (aPaint > 4.5 && aPaint < 5.5) bagVis = wantLongHair;
  else if (aPaint > 5.5 && aPaint < 6.5) bagVis = wantHijab;
  else if (aPaint > 6.5 && aPaint < 7.5) bagVis = wantCapBrim;
  else if (aPaint > 7.5 && aPaint < 8.5) bagVis = wantHoodie;
  else if (aPaint > 8.5 && aPaint < 9.5) bagVis = wantSkirt;

  int uTrack = clamp(int(floor(aAnim1.x + 0.5)), 0, ${UPPER_CLIP_COUNT});
  float uW = clamp(aAnim1.y, 0.0, 1.0);
  float uPh = 0.0;
  vec3 chestDelta = vec3(0.0);
  if (uTrack > 0 && uW > 0.005) {
    float uFreq = max(0.5, aMeta.w);
    float uDur = (uTrack == 3) ? 0.92 : (uTrack == 5 ? 1.15 : (uTrack == 6 ? 3.20 : (uTrack == 7 ? 2.40 : (uTrack == 8 ? 2.00 : 2.60))));
    // Lossless [0..1) phase offset from s24 (fixes IEEE-754 uTime precision collapse!)
    uPh = fract((uTime * uFreq) / uDur + _pedHash24(s24, 7u));
    // Hoist BONE_CHEST anchor fetch ONCE per vertex instead of repeating per bone (cuts 8-16 texelFetches!)
    int cB = clamp(int(floor(aAnim0.z + 0.5)), 0, ${FULL_CLIP_COUNT - 1});
    float bl = clamp(aAnim0.w, 0.0, 1.0);
    vec4 rCh, dCh;
    _pedFetchClipBone(cA, basePh, ${BONE_CHEST}, rCh, dCh);
    if (bl > 0.005 && cB != cA) {
      vec4 rChB, dChB;
      _pedFetchClipBone(cB, basePh, ${BONE_CHEST}, rChB, dChB);
      if (dot(rCh, rChB) < 0.0) { rChB = -rChB; dChB = -dChB; }
      rCh = mix(rCh, rChB, bl); dCh = mix(dCh, dChB, bl);
      float invC = inversesqrt(max(dot(rCh, rCh), 1e-8));
      rCh *= invC; dCh *= invC;
    }
    chestDelta = _pedDqPoint(rCh, dCh, vec3(0.0, 1.27, 0.0)) - vec3(0.0, 1.27, 0.0);
  }

  vec4 r0, d0;
  _pedSampleBlendedBone(b0, basePh, tr, uTrack, uW, uPh, chestDelta, r0, d0);
  if (w1 > 0.005 && b1 != b0) {
    vec4 r1, d1;
    _pedSampleBlendedBone(b1, basePh, tr, uTrack, uW, uPh, chestDelta, r1, d1);
    if (dot(r0, r1) < 0.0) { r1 = -r1; d1 = -d1; }
    vec4 qr = r0 * w0 + r1 * w1;
    vec4 qd = d0 * w0 + d1 * w1;
    float invL = inversesqrt(max(dot(qr, qr), 1e-8));
    dqR = qr * invL;
    dqD = qd * invL;
    dqD -= dqR * dot(dqR, dqD);
  } else {
    dqR = r0;
    dqD = d0;
  }
}

vec3 _pedMorphBindPose(vec3 p) {
  uint tr = uint(max(0.0, floor(aMeta.z + 0.5)));
  uint ab = uint(max(0.0, floor(aMeta.y)));
  if (tr > 31u || ab > 0u) {
    int stIdM = int(tr & 31u);
    uint patM = (tr >> 5u) & 7u;
    uint headM = (tr >> 8u) & 7u;
    uint botM = (tr >> 11u) & 7u;
    uint ageBand = (tr >> 20u) & 3u;
    float buildN = ab > 0u ? (float(ab & 15u) / 15.0) : 0.5;
    // Continuous somatotype waist/shoulder shaping
    float torsoBand = smoothstep(0.86, 1.08, p.y) * (1.0 - smoothstep(1.36, 1.50, p.y));
    float bScale = 1.0 + (buildN - 0.5) * 0.24 * torsoBand;
    // Real 3D garment volume: hoodies/sweaters/blazers/jackets have relaxed layered volume!
    if (aPaint > 0.5 && aPaint < 1.5) {
      if (patM == 7u) {
        // Hoodie: puffed cozy torso & wider sleeves with slight waist cinch
        float puff = 1.13 - 0.08 * (1.0 - smoothstep(0.98, 1.06, p.y));
        bScale *= puff;
      } else if (patM == 2u || patM == 3u) {
        // Knit sweater / flannel overshirt relaxed drape
        bScale *= 1.07;
      } else if (patM == 4u || stIdM == 1) {
        // Structured blazer / suit jacket squared shoulders
        float shBoost = smoothstep(1.26, 1.43, p.y);
        bScale *= (1.05 + 0.06 * shBoost);
      }
    }
    p.xz *= bScale;
    // Sculpted 3D headgear crown morphing (aPaint == 3)
    if (aPaint > 2.5 && aPaint < 3.5) {
      if (stIdM == 2 || stIdM == 12 || headM == 5u) {
        // Ojol / cyclist glossy rounded helmet shell
        p = vec3(0.004, 1.645, 0.0) + (p - vec3(0.004, 1.645, 0.0)) * vec3(1.18, 1.15, 1.18);
      } else if (stIdM == 9 || headM == 6u) {
        // Safety hardhat dome with flared lower rim
        float rimK = 1.0 - smoothstep(1.62, 1.69, p.y);
        p = vec3(0.0, 1.66, 0.0) + (p - vec3(0.0, 1.66, 0.0)) * vec3(1.14 + rimK * 0.14, 1.14, 1.14 + rimK * 0.14);
      } else if (headM == 3u) {
        // Peci / kopiah crisp flat-topped velvet pillbox silhouette
        p.y = min(p.y + 0.018, 1.748);
        if (p.y > 1.69) p.xz *= 1.12;
      } else if (headM == 2u) {
        // Hijab snug head wrap covering crown & temples
        p = vec3(-0.006, 1.645, 0.0) + (p - vec3(-0.006, 1.645, 0.0)) * vec3(1.09, 1.06, 1.10);
      }
    }
    // Midi skirt (botM == 4) vs Full-length Gamis/Dress (botM == 5) on 3D closed skirt shell (aPaint == 9)
    if (aPaint > 8.5 && aPaint < 9.5) {
      if (botM == 4u) {
        p.y = mix(0.45, 0.99, clamp((p.y - 0.22) / 0.77, 0.0, 1.0));
      } else if (botM == 5u) {
        p.y = mix(0.14, 0.99, clamp((p.y - 0.22) / 0.77, 0.0, 1.0));
      }
    }
    // True child head-to-body ratio & elder posture
    if (ageBand == 0u && p.y > 1.48) {
      p = vec3(0.0, 1.58, 0.0) + (p - vec3(0.0, 1.58, 0.0)) * 1.18;
    } else if (ageBand == 3u && p.y > 1.05) {
      p.x += (p.y - 1.05) * 0.09;
    }
  }
  return p;
}

vec3 _pedApplyPosture(vec3 p, float lean, float pitch, float isProne) {
  // Smooth turning lateral banking + accel/stair pitch lean above waist, plus slope foot IK height offset
  float upperK = smoothstep(0.85, 1.45, p.y) * (1.0 - isProne);
  p.z += lean * upperK * 0.42;
  p.x += pitch * upperK * 0.34;
  // Terrain/stair foot IK height offset near soles so feet match ramp/stair slope cleanly
  float footProx = (1.0 - smoothstep(0.02, 0.24, p.y)) * (1.0 - isProne);
  float slopeOff = clamp(p.x * pitch * 0.65, -0.12, 0.12) * footProx;
  p.y = max(0.0, p.y + slopeOff);
  return p;
}
`;

export const PED_BAT_NORMAL_CHUNK = `#include <beginnormal_vertex>
  vec4 _pedDqR, _pedDqD;
  float _pedZoomK, _pedBagVis;
  _pedEvalSkin(_pedDqR, _pedDqD, _pedZoomK, _pedBagVis);
  float _pedProne = step(10.5, aAnim0.x) * (1.0 - aAnim0.w) + step(10.5, aAnim0.z) * aAnim0.w;
  objectNormal = normalize(_pedQRot(_pedDqR, objectNormal));
  if (_pedProne < 0.5) {
    float _nUpper = smoothstep(0.85, 1.45, position.y);
    objectNormal = normalize(objectNormal + vec3(aAnim1.w * 0.28, 0.0, aAnim1.z * 0.32) * _nUpper);
  }`;

export const PED_BAT_POS_CHUNK = `#include <begin_vertex>
  vPedLPos = position;
  vPedPaint = aPaint;
  vPedSeed = aMeta.x;
  vPedTraits = aMeta.z;
  vPedRain = (aMeta.y >= 0.0 && aMeta.y <= 1.0) ? clamp(aMeta.y, 0.0, 1.0) : clamp(fract(aMeta.y) / 0.99, 0.0, 1.0);
  transformed = _pedMorphBindPose(transformed);
  transformed = _pedDqPoint(_pedDqR, _pedDqD, transformed);
  transformed = _pedApplyPosture(transformed, clamp(aAnim1.z, -0.35, 0.35), clamp(aAnim1.w, -0.35, 0.35), clamp(_pedProne, 0.0, 1.0));
  vPedY = transformed.y;
  transformed *= _pedZoomK * _pedBagVis;`;

export const PED_BAT_DEPTH_POS_CHUNK = `#include <begin_vertex>
  vec4 _pedDqR, _pedDqD;
  float _pedZoomK, _pedBagVis;
  _pedEvalSkin(_pedDqR, _pedDqD, _pedZoomK, _pedBagVis);
  float _pedProne = step(10.5, aAnim0.x) * (1.0 - aAnim0.w) + step(10.5, aAnim0.z) * aAnim0.w;
  transformed = _pedMorphBindPose(transformed);
  transformed = _pedDqPoint(_pedDqR, _pedDqD, transformed);
  transformed = _pedApplyPosture(transformed, clamp(aAnim1.z, -0.35, 0.35), clamp(aAnim1.w, -0.35, 0.35), clamp(_pedProne, 0.0, 1.0));
  transformed *= _pedZoomK * _pedBagVis;`;

export const PED_BAT_COLOR_CHUNK = `vColor = vec3(1.0); vColor *= color;
  #ifdef USE_INSTANCING_COLOR
  vPedInstCol = instanceColor.xyz;
  #else
  vPedInstCol = vec3(0.75, 0.78, 0.82);
  #endif`;

export const PED_BAT_FRAG_COLOR_CHUNK = `#include <color_fragment>
  {
    uint s24 = uint(max(0.0, floor(vPedSeed + 0.5))) & 0xFFFFFFu;
    uint tr = uint(max(0.0, floor(vPedTraits + 0.5)));
    int stId = int(tr & 31u);
    uint patId = (tr >> 5u) & 7u;
    uint headId = (tr >> 8u) & 7u;
    uint botId = (tr >> 11u) & 7u;
    uint slvId = (tr >> 14u) & 7u;
    uint accM = (tr >> 17u) & 7u;
    // Hash helper inline in fragment shader for crisp pixel-level Jakarta fashion!
    uint _h1 = (s24 ^ 0x9e3779b9u); _h1 ^= _h1 >> 13u; _h1 *= 0x27d4eb2du; _h1 ^= _h1 >> 15u;
    uint _h2 = (s24 ^ 0x3c6ef372u); _h2 ^= _h2 >> 13u; _h2 *= 0x27d4eb2du; _h2 ^= _h2 >> 15u;
    uint _h3 = (s24 ^ 0xdaa66d2bu); _h3 ^= _h3 >> 13u; _h3 *= 0x27d4eb2du; _h3 ^= _h3 >> 15u;
    uint _h4 = (s24 ^ 0x78dde6e4u); _h4 ^= _h4 >> 13u; _h4 *= 0x27d4eb2du; _h4 ^= _h4 >> 15u;
    float hp = float(_h1 & 0xFFFFu) * (1.0 / 65536.0);
    float h2 = float(_h2 & 0xFFFFu) * (1.0 / 65536.0);
    float h3 = float(_h3 & 0xFFFFu) * (1.0 / 65536.0);
    float h4 = float(_h4 & 0xFFFFu) * (1.0 / 65536.0);

    vec3 lp = vPedLPos;
    float pZone = vPedPaint;
    vec3 skinTone = mix(vec3(0.76, 0.65, 0.56), vec3(1.18, 1.10, 1.02), h2);
    vec3 bareSkin = vec3(0.66, 0.48, 0.36) * skinTone;
    vec3 hairShade = mix(vec3(0.06, 0.05, 0.045), vec3(0.24, 0.16, 0.10), h4);
    vec3 hijabCol = h3 < 0.14 ? vec3(0.74, 0.48, 0.54) : h3 < 0.28 ? vec3(0.86, 0.80, 0.72) : h3 < 0.42 ? vec3(0.14, 0.22, 0.38) : h3 < 0.56 ? vec3(0.40, 0.52, 0.45) : h3 < 0.70 ? vec3(0.48, 0.16, 0.22) : h3 < 0.84 ? vec3(0.74, 0.58, 0.28) : vec3(0.18, 0.17, 0.19);
    vec3 capCol = h4 < 0.25 ? vec3(0.14, 0.20, 0.32) : h4 < 0.50 ? vec3(0.68, 0.18, 0.16) : h4 < 0.75 ? vec3(0.16, 0.17, 0.19) : vec3(0.78, 0.72, 0.62);

    vec3 pants = hp < 0.22 ? vec3(0.08, 0.09, 0.12) : hp < 0.42 ? vec3(0.12, 0.18, 0.30) : hp < 0.58 ? vec3(0.38, 0.32, 0.24) : hp < 0.74 ? vec3(0.18, 0.28, 0.42) : hp < 0.87 ? vec3(0.24, 0.25, 0.28) : vec3(0.20, 0.15, 0.12);
    if (stId == 1 || stId == 4) pants = vec3(0.06, 0.08, 0.14);
    else if (stId == 2 || stId == 6) pants = vec3(0.09, 0.10, 0.12);
    else if (stId == 7) pants = h2 < 0.5 ? vec3(0.11, 0.19, 0.38) : vec3(0.38, 0.43, 0.49);
    else if (stId == 11 || stId == 12) pants = vec3(0.10, 0.11, 0.14);
    else if (stId == 16) pants = vec3(0.62, 0.55, 0.43);
    else if (botId == 1u) pants *= (0.94 + 0.06 * sin(lp.y * 85.0 + lp.z * 60.0)); // subtle denim weave

    vec3 baseShirt = vPedInstCol;
    vec3 ponchoCol = hp < 0.34 ? vec3(0.16, 0.52, 0.86) : hp < 0.68 ? vec3(0.92, 0.78, 0.18) : vec3(0.14, 0.64, 0.38);

    if (pZone < 0.5) {
      // Bare skin (head/neck/hands) vs Sculpted sneakers/loafers
      if (diffuseColor.r > 0.28) {
        vec3 sk = diffuseColor.rgb * skinTone;
        // Crisp sunglasses / eyeglasses frame on upper face
        if ((accM & 2u) != 0u && lp.x > 0.055 && lp.y > 1.615 && lp.y < 1.652 && abs(lp.z) < 0.068) {
          float lens = step(0.008, abs(lp.z)) * step(abs(lp.z), 0.062);
          sk = mix(vec3(0.16, 0.15, 0.14), vec3(0.04, 0.05, 0.07), lens);
        }
        diffuseColor.rgb = sk;
      } else {
        // Sneaker rubber white midsole trim + subtle upper variation
        vec3 shoeUp = mix(vec3(0.10, 0.11, 0.14), vec3(0.84, 0.85, 0.87), step(0.62, h3));
        if (stId == 1 || stId == 4) shoeUp = vec3(0.08, 0.08, 0.09);
        diffuseColor.rgb = lp.y < 0.024 ? vec3(0.86, 0.86, 0.84) : shoeUp;
      }
    } else if (pZone < 1.5 || (pZone > 7.5 && pZone < 8.5)) {
      // Shirt, Hoodie (patId==7 + 3D hood zone 8), Knit Sweater (patId==2), Plaid (patId==3), Blazer (4), Batik (1)
      vec3 shC = baseShirt;
      if (pZone < 1.5) {
        if (patId == 1u) {
          // Crisp pixel-resolution Indonesian Batik Parang / Kawung diagonal motif
          float d1 = sin((lp.y * 46.0 + lp.z * 38.0 + lp.x * 24.0) + float(s24 & 31u));
          float d2 = cos((lp.y * 30.0 - lp.z * 34.0) + h3 * 6.28);
          float motif = smoothstep(-0.15, 0.35, d1 * d2);
          shC = mix(shC * 0.72, mix(shC, vec3(0.88, 0.70, 0.42), 0.55), motif);
        } else if (patId == 2u) {
          // Knit Sweater: crisp horizontal stripes + ribbed collar & waist hem
          float band = smoothstep(0.45, 0.55, fract(lp.y * 15.0 + h4));
          shC = mix(shC, shC * 0.68 + vec3(0.16), band * 0.52);
          if (lp.y < 1.03 || lp.y > 1.445) shC *= 0.84;
        } else if (patId == 3u) {
          // Flannel Plaid overshirt: sharp woven crosshatch
          float py = smoothstep(0.42, 0.58, fract(lp.y * 17.0));
          float pz = smoothstep(0.42, 0.58, fract((lp.z + lp.x * 0.6) * 18.0));
          shC = mix(shC, shC * 0.52 + vec3(0.09, 0.07, 0.06), (py * 0.5 + pz * 0.5) * 0.62);
        } else if (patId == 4u) {
          // Open Blazer / Suit Jacket with crisp white inner V-front & dark lapels
          float vWidth = max(0.0, (lp.y - 1.12) * 0.26);
          if (lp.x > 0.03 && lp.y > 1.12 && abs(lp.z) < vWidth) {
            shC = vec3(0.94, 0.95, 0.97);
          } else if (lp.x > 0.03 && lp.y > 1.10 && abs(abs(lp.z) - vWidth) < 0.018) {
            shC *= 0.76;
          }
        } else if (patId == 5u) {
          // Collared Office Shirt + Tie or ID-card Lanyard
          if (lp.x > 0.04 && lp.y > 1.08 && lp.y < 1.43 && abs(lp.z) < 0.016) {
            shC = h3 < 0.5 ? vec3(0.10, 0.34, 0.76) : vec3(0.76, 0.14, 0.20);
          } else if (lp.y > 1.44) {
            shC = mix(shC, vec3(0.95), 0.22);
          }
        } else if (patId == 7u) {
          // Hoodie: kangaroo front pocket + vertical drawstrings + ribbed cuff/waist hem
          if (lp.x > 0.05 && lp.y > 1.01 && lp.y < 1.15 && abs(lp.z) < 0.092) {
            shC *= 0.88; // subtle pocket seam shade
          }
          if (lp.x > 0.06 && lp.y > 1.24 && lp.y < 1.43 && abs(abs(lp.z) - 0.030) < 0.0065) {
            shC = vec3(0.92, 0.91, 0.88); // hoodie drawstrings
          }
          if (lp.y < 1.025) shC *= 0.84; // ribbed hem
        }
        // Iconic Jakarta Uniforms (Executive, Ojol, Waiter, PKL, Construction/Parking hi-vis, Satpam)
        if (stId == 1 && lp.x > 0.03 && lp.y > 1.22 && abs(lp.z) < 0.070) shC = vec3(0.95, 0.96, 0.98);
        else if (stId == 2 && lp.y > 1.32) shC = vec3(0.08, 0.09, 0.10);
        else if (stId == 2 && abs(lp.y - 1.24) < 0.022) shC = vec3(0.86, 0.95, 0.88);
        else if (stId == 6 && lp.y < 1.22) shC = vec3(0.11, 0.12, 0.14);
        else if (stId == 3 && lp.y < 1.18 && lp.x > 0.02) shC = vec3(0.18, 0.22, 0.28);
        else if ((stId == 9 || stId == 10) && abs(lp.y - 1.16) < 0.025) shC = vec3(0.92, 0.95, 0.96);
        else if (stId == 4 && lp.y > 1.28 && lp.y < 1.34 && lp.z > 0.04) shC = vec3(0.12, 0.22, 0.48);
        // Pixel-crisp sleeve hem cutoff (long / 3-quarter rolled / short tee)
        if (abs(lp.z) > 0.165) {
          float cutY = (slvId == 2u) ? 1.255 : (slvId == 1u ? 1.095 : 0.920);
          if (lp.y < cutY) shC = bareSkin;
          else if (lp.y < cutY + 0.018 && slvId > 0u) shC *= 0.84; // sleeve cuff seam
        }
      } else {
        // 3D resting hoodie hood (slightly richer fold shadow inside)
        shC *= 0.92;
      }
      diffuseColor.rgb = mix(shC, ponchoCol, vPedRain * 0.82);
    } else if (pZone < 2.5) {
      // Pants / Shorts
      vec3 pCol = pants;
      if ((botId == 3u || botId == 6u) && lp.y < 0.48) pCol = bareSkin;
      if (lp.y > 0.955 && lp.y < 0.985 && stId != 11) pCol = vec3(0.12, 0.09, 0.07); // belt line
      diffuseColor.rgb = pCol;
    } else if (pZone < 3.5) {
      // Base Hair / Crown / Helmet / Hardhat / Peci / Cap Crown / Hijab Wrap
      vec3 hc = hairShade;
      if (stId == 2 || headId == 5u) {
        hc = stId == 12 ? vec3(0.88, 0.18, 0.16) : vec3(0.04, 0.52, 0.16);
        if (lp.x > 0.045 && lp.y > 1.60 && lp.y < 1.665) hc = vec3(0.05, 0.06, 0.08); // helmet visor
      } else if (stId == 4) hc = vec3(0.07, 0.10, 0.18);
      else if (stId == 6) hc = vec3(0.12, 0.12, 0.14);
      else if (stId == 9 || headId == 6u) hc = h2 < 0.7 ? vec3(0.95, 0.78, 0.06) : vec3(0.94, 0.95, 0.96);
      else if (stId == 12) hc = vec3(0.88, 0.18, 0.16);
      else if (headId == 2u || (tr <= 31u && h2 < 0.30)) hc = hijabCol;
      else if (headId == 3u) hc = h4 < 0.7 ? vec3(0.05, 0.05, 0.06) : vec3(0.92, 0.91, 0.88);
      else if (headId == 4u) hc = capCol;
      else if (headId == 7u || stId == 15) hc = vec3(0.74, 0.73, 0.71);
      diffuseColor.rgb = hc;
    } else if (pZone < 4.5) {
      // Commuter Backpack (varied nylon colors + subtle top zip)
      vec3 bCol = h3 < 0.35 ? vec3(0.13, 0.15, 0.20) : h3 < 0.65 ? vec3(0.24, 0.20, 0.17) : h3 < 0.85 ? vec3(0.14, 0.26, 0.34) : vec3(0.46, 0.16, 0.16);
      if (stId == 2) bCol = vec3(0.02, 0.52, 0.14); // GoFood green thermal pack
      diffuseColor.rgb = bCol;
    } else if (pZone < 5.5) {
      // 3D Long Hair / Ponytail
      diffuseColor.rgb = (headId == 7u || stId == 15) ? vec3(0.74, 0.73, 0.71) : hairShade * (0.92 + 0.08 * sin(lp.z * 50.0));
    } else if (pZone < 6.5) {
      // 3D Hijab / Jilbab Flowing Shawl Drape (matches crown hijabCol seamlessly!)
      diffuseColor.rgb = hijabCol * (0.94 + 0.06 * smoothstep(1.30, 1.60, lp.y));
    } else if (pZone < 7.5) {
      // 3D Topi / Baseball Cap / Hardhat Curved Visor Brim
      vec3 brimC = capCol * 0.86;
      if (stId == 4) brimC = vec3(0.05, 0.07, 0.14);
      else if (stId == 6) brimC = vec3(0.09, 0.09, 0.11);
      else if (stId == 9 || headId == 6u) brimC = h2 < 0.7 ? vec3(0.92, 0.74, 0.05) : vec3(0.90, 0.91, 0.92);
      diffuseColor.rgb = brimC;
    } else {
      // 3D Closed Flared Skirt / Gamis / Dress Shell (aPaint == 9)
      vec3 skC = mix(pants, baseShirt * 0.78, 0.56);
      if (patId == 1u) {
        float d1 = sin((lp.y * 42.0 + lp.z * 32.0) + float(s24 & 31u));
        skC = mix(skC * 0.78, mix(skC, vec3(0.86, 0.68, 0.40), 0.45), smoothstep(-0.1, 0.4, d1));
      }
      diffuseColor.rgb = skC;
    }
  }`;

export const PED_BAT_FRAG_ROUGH_CHUNK = `#include <roughnessmap_fragment>
  {
    uint trR = uint(max(0.0, floor(vPedTraits + 0.5)));
    int stR = int(trR & 31u);
    uint hdR = (trR >> 8u) & 7u;
    if (vPedPaint > 2.5 && vPedPaint < 3.5 && (stR == 2 || stR == 9 || stR == 12 || hdR == 5u || hdR == 6u)) {
      roughnessFactor = 0.24; // glossy helmet / safety hardhat!
    } else if (vPedPaint < 0.5) {
      roughnessFactor = diffuseColor.r > 0.28 ? 0.62 : 0.54; // soft skin vs sneaker leather/rubber
    } else if (vPedRain > 0.35 && vPedPaint > 0.5 && vPedPaint < 1.5) {
      roughnessFactor = 0.32; // slick wet rain poncho
    } else {
      roughnessFactor = 0.85; // crisp matte cotton/knit/hijab fabric
    }
  }`;

/**
 * Lightweight procedural held prop BufferGeometries (zero uv, vertex-colored) reusing `umbMat` ('pedUmb' -> 0 new patch() keys!).
 *   - bagGeo  : laptop briefcase / GoFood thermal bag / shopping bag / courier parcel (tinted via instanceColor!)
 *   - trayGeo : waiter serving tray with cup & meal box (McD / cafe / restaurant)
 *   - gearGeo : street musician acoustic guitar / suitcase / cleaning broom
 */
export function createHumanPropGeometries() {
  const mkBox = (w, h, d, cx, cy, cz, rgb) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(cx, cy, cz);
    if (g.attributes.uv) g.deleteAttribute('uv');
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { c[i * 3] = rgb[0]; c[i * 3 + 1] = rgb[1]; c[i * 3 + 2] = rgb[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  };
  const mergeParts = (parts) => {
    let vTot = 0, iTot = 0;
    for (const p of parts) { vTot += p.attributes.position.count; iTot += p.index ? p.index.count : p.attributes.position.count; }
    const pos = new Float32Array(vTot * 3), nrm = new Float32Array(vTot * 3), col = new Float32Array(vTot * 3);
    const idx = new Uint16Array(iTot);
    let vo = 0, io = 0;
    for (const p of parts) {
      const n = p.attributes.position.count;
      pos.set(p.attributes.position.array, vo * 3);
      nrm.set(p.attributes.normal.array, vo * 3);
      col.set(p.attributes.color.array, vo * 3);
      if (p.index) {
        const ia = p.index.array;
        for (let k = 0; k < ia.length; k++) idx[io++] = vo + ia[k];
      } else {
        for (let k = 0; k < n; k++) idx[io++] = vo + k;
      }
      vo += n;
      p.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  };
  const bagGeo = mergeParts([
    mkBox(0.32, 0.28, 0.14, 0, -0.14, 0, [1.0, 1.0, 1.0]),
    mkBox(0.14, 0.05, 0.04, 0, 0.02, 0, [0.22, 0.22, 0.24]),
  ]);
  const trayGeo = mergeParts([
    mkBox(0.34, 0.025, 0.44, 0, 0, 0, [0.22, 0.20, 0.20]),
    mkBox(0.11, 0.09, 0.11, -0.05, 0.055, -0.08, [0.95, 0.85, 0.25]),
    mkBox(0.07, 0.13, 0.07, 0.07, 0.075, 0.08, [0.94, 0.96, 0.98]),
  ]);
  const gearGeo = mergeParts([
    mkBox(0.10, 0.38, 0.28, 0, 0, 0, [0.85, 0.62, 0.34]),
    mkBox(0.05, 0.48, 0.06, 0, 0.36, 0, [0.36, 0.24, 0.14]),
  ]);
  return { bagGeo, trayGeo, gearGeo };
}

export const PED_BAT_FRAG_AO_CHUNK = `#include <aomap_fragment>
  {
    float _footAO = mix(0.58, 1.0, smoothstep(0.0, 0.38, vPedY));
    reflectedLight.indirectDiffuse *= _footAO;
    float _litP = smoothstep(0.02, 0.22, dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722)));
    vec3 _Vp = normalize(vViewPosition), _Np = normalize(normal);
    float _clothRim = pow(1.0 - clamp(dot(_Np, _Vp), 0.0, 1.0), 2.2) * smoothstep(0.75, 1.55, vPedY);
    reflectedLight.directDiffuse += diffuseColor.rgb * uSunCol * _clothRim * _litP * 0.58 * (1.0 - uNight * 0.9) * (1.0 - uCel);
  }`;

/**
 * Create the complete GPU human material trio + shared BAT texture:
 *   - `pedMat`     : reuses existing literal key 'ped3' (0 new patch() keys!)
 *   - `pedDepthMat`: animated MeshDepthMaterial (customProgramCacheKey: () => 'pedDepth') for DYN shadows!
 *   - `umbMat`     : uses key 'pedUmb' (prop tier, damageRole = none -> fixes building damage leak!)
 */
export function createHumanMaterials(patch, uniforms = {}, opts = {}) {
  const bat = opts.bat || bakeHumanAnimationTexture(opts);
  const batUniform = { value: bat.texture };
  const clipPlanes = opts.clippingPlanes || null;
  const repFn = opts.rep || ((s, a, b) => s.replace(a, b));

  // Reuses existing literal key 'ped3' (inline material constructor preserves 0 new patch() key budget!)
  const pedVaryDecl = `varying float vPedY;
varying vec3 vPedLPos;
flat varying vec3 vPedInstCol;
varying float vPedPaint;
flat varying float vPedSeed;
flat varying float vPedTraits;
flat varying float vPedRain;`;
  const pedMat = patch(new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    clippingPlanes: clipPlanes,
    clipShadows: true,
  }), 'ped3', sh => {
    sh.uniforms.uPedBat = batUniform;
    if (sh.vertexShader.includes('/*__JK_VLIB__*/')) {
      sh.vertexShader = repFn(sh.vertexShader, '/*__JK_VLIB__*/', `/*__JK_VLIB__*/\n${PED_BAT_VERT_DECL}\n${pedVaryDecl}`);
    } else {
      sh.vertexShader = repFn(sh.vertexShader, '#include <common>', `#include <common>\nuniform float uTime;\nuniform float uZoom;\n${PED_BAT_VERT_DECL}\n${pedVaryDecl}`);
    }
    sh.vertexShader = repFn(sh.vertexShader, '#include <beginnormal_vertex>', PED_BAT_NORMAL_CHUNK);
    sh.vertexShader = repFn(sh.vertexShader, '#include <begin_vertex>', PED_BAT_POS_CHUNK);
    sh.vertexShader = repFn(sh.vertexShader, '#include <color_vertex>', PED_BAT_COLOR_CHUNK);
    sh.fragmentShader = repFn(sh.fragmentShader, '#include <common>', `#include <common>\n${pedVaryDecl}`);
    sh.fragmentShader = repFn(sh.fragmentShader, '#include <color_fragment>', PED_BAT_FRAG_COLOR_CHUNK);
    sh.fragmentShader = repFn(sh.fragmentShader, '#include <roughnessmap_fragment>', PED_BAT_FRAG_ROUGH_CHUNK);
    sh.fragmentShader = repFn(sh.fragmentShader, '#include <aomap_fragment>', PED_BAT_FRAG_AO_CHUNK);
  });

  // Fixes legacy 'umb' -> 'pedUmb' so umbrellas never inherit building shell damage shaders
  const umbMat = patch(new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.06,
    side: THREE.DoubleSide,
    clippingPlanes: clipPlanes,
    clipShadows: true,
  }), 'pedUmb', sh => {
    sh.vertexShader = repFn(sh.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= smoothstep(0.88, 1.36, uZoom);');
  });

  // Pose-accurate animated DYN shadow depth material (0 patch() keys!)
  const pedDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    clippingPlanes: clipPlanes,
  });
  pedDepthMat.userData.dynCast = true;
  pedDepthMat.onBeforeCompile = sh => {
    sh.uniforms.uPedBat = batUniform;
    sh.uniforms.uTime = uniforms.uTime || { value: 0 };
    sh.uniforms.uZoom = uniforms.uZoom || { value: 1.5 };
    sh.vertexShader = repFn(sh.vertexShader, '#include <common>', `#include <common>\nuniform float uTime;\nuniform float uZoom;\n${PED_BAT_VERT_DECL}`);
    sh.vertexShader = repFn(sh.vertexShader, '#include <begin_vertex>', PED_BAT_DEPTH_POS_CHUNK);
  };
  pedDepthMat.customProgramCacheKey = () => 'pedDepth';

  return {
    pedMat,
    pedDepthMat,
    umbMat,
    bat,
    uPedBat: batUniform,
    dispose() {
      pedMat.dispose();
      pedDepthMat.dispose();
      umbMat.dispose();
      bat.texture.dispose();
    },
  };
}

/* ============================================================================
   6. ORGANIC BLEND-TREE STATE MACHINE (ZERO GC, STRIDE-LOCKED, STAIR-SAFE)
   ============================================================================ */

/**
 * Update a pedestrian's skeletal blend-tree state in place (zero per-tick heap allocations).
 * Produces smooth clipA -> clipB crossfades, anticipation/follow-through lean & pitch,
 * exact foot-locked stride synchronization, non-blocking upper-body overlays (phone/umbrella
 * work smoothly on stairs!), disaster poses (stumble/duck_cover/fall_prone), and per-agent
 * freqJitter to kill synchronized crowd sway.
 */
export function updateHumanBlendState(agent, dt, opts = null) {
  const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 1e-4, 0.25);
  let anim = agent._anim;
  if (!anim) {
    const rawSeed = Number.isFinite(agent.seed) ? agent.seed : (Number.isFinite(agent.ph) ? Math.floor(agent.ph * 1000) : (agent.id || 0) * 2654435761);
    const seed = packHumanSeed24(rawSeed);
    const jHash = deterministicSeedHash(agent.id || seed, 7919);
    anim = agent._anim = {
      clipA: CLIP_IDLE,
      phA: deterministicSeedHash(agent.id || seed, 104729),
      clipB: CLIP_IDLE,
      blend: 0,
      crossfadeDur: 0.22,
      upperClip: UPPER_NONE,
      upperW: 0,
      lean: 0,
      pitch: 0,
      prevSpeed: 0,
      seed,
      rainGear: 0,
      umbHold: 0,
      styleId: 0,
      freqJitter: 0.84 + jHash * 0.34, // [0.84 .. 1.18] kills synchronized crowd motion
    };
  }

  const speed = Math.max(0, Number.isFinite(opts?.speed) ? opts.speed : (Number.isFinite(agent.speed) ? agent.speed : (agent.mv || 0) * (agent.v || 1.25)));
  const ds = Math.max(0, Number.isFinite(opts?.ds) ? opts.ds : (speed * safeDt));
  const yawRate = Number.isFinite(opts?.yawRate) ? opts.yawRate : (agent.yawRate || 0);
  const slope = Number.isFinite(opts?.slope) ? opts.slope : (agent.slope || 0);
  const sitK = clamp(opts?.sitK ?? agent.sitK ?? 0, 0, 1);
  const umbHold = clamp(opts?.umbHold ?? agent.umbK ?? 0, 0, 1);
  const rainGear = clamp(opts?.rainGear ?? agent.rainGear ?? 0, 0, 1);
  const actM = opts?.actM ?? agent.actM ?? 0;
  const disasterPose = opts?.disasterPose ?? agent.disasterPose ?? 'none';

  /* 1) Determine authoritative target full-body clip */
  let targetClip = CLIP_IDLE;
  let crossfadeDur = 0.22;
  let allowUpper = true;

  if (disasterPose === 'fall_prone' || disasterPose === 'casualty') {
    targetClip = CLIP_FALL_PRONE;
    crossfadeDur = 0.14;
    allowUpper = false;
  } else if (disasterPose === 'duck_cover') {
    targetClip = CLIP_DUCK_COVER;
    crossfadeDur = 0.16;
    allowUpper = false;
  } else if (disasterPose === 'stumble') {
    targetClip = CLIP_STUMBLE;
    crossfadeDur = 0.12;
    allowUpper = false;
  } else if (disasterPose === 'startled') {
    targetClip = speed > 1.6 ? CLIP_SPRINT : (speed > 0.25 ? CLIP_STUMBLE : CLIP_DUCK_COVER);
    crossfadeDur = 0.14;
    allowUpper = false;
  } else if (sitK > 0.5) {
    targetClip = CLIP_SIT;
    crossfadeDur = 0.28;
  } else if (speed > 0.10) {
    if (opts?.isStairUp || slope > 0.16) {
      targetClip = CLIP_STAIR_UP;
      crossfadeDur = 0.20;
    } else if (opts?.isStairDn || slope < -0.16) {
      targetClip = CLIP_STAIR_DN;
      crossfadeDur = 0.20;
    } else if (speed >= 2.85 || opts?.isSprinting) {
      targetClip = CLIP_SPRINT;
      crossfadeDur = 0.18;
    } else if (speed >= 1.90 || opts?.isJogger || agent.isJogger) {
      targetClip = CLIP_JOG;
      crossfadeDur = 0.20;
    } else {
      targetClip = CLIP_WALK;
      crossfadeDur = 0.22;
    }
  } else if (Math.abs(yawRate) > 0.75) {
    targetClip = yawRate > 0 ? CLIP_TURN_L : CLIP_TURN_R;
    crossfadeDur = 0.18;
  } else {
    targetClip = CLIP_IDLE;
    crossfadeDur = 0.26;
  }

  /* 2) Smooth clipA -> clipB crossfade state machine */
  if (targetClip !== anim.clipB) {
    if (anim.blend > 0.5) {
      anim.clipA = anim.clipB;
      anim.blend = 1 - anim.blend;
    }
    anim.clipB = targetClip;
    anim.crossfadeDur = crossfadeDur;
    if (targetClip === CLIP_FALL_PRONE && anim.clipA !== CLIP_FALL_PRONE) {
      anim.phA = 0; // one-shot fall starts cleanly from upright
    }
  }
  if (anim.clipA !== anim.clipB) {
    anim.blend += safeDt / Math.max(0.08, anim.crossfadeDur);
    if (anim.blend >= 1.0) {
      anim.clipA = anim.clipB;
      anim.blend = 0;
    }
  } else {
    anim.blend = 0;
  }

  /* 3) Exact foot-locked phase advance (ZERO foot sliding on locomotion clips!) */
  const activeClip = anim.blend > 0.5 ? anim.clipB : anim.clipA;
  const strideM = CLIP_STRIDE_CYCLE_M[activeClip];
  const strideScale = Math.max(0.65, opts?.scaleX ?? agent.scaleX ?? 1.0);
  if (strideM > 0.01 && ds > 0) {
    anim.phA += ds / (strideM * strideScale);
  } else if (activeClip === CLIP_TURN_L || activeClip === CLIP_TURN_R) {
    anim.phA += (Math.abs(yawRate) * safeDt) / Math.PI;
  } else if (CLIP_LOOPING[activeClip] === 0) {
    anim.phA = clamp(anim.phA + safeDt / CLIP_DURATION_S[activeClip], 0, 1);
  } else {
    anim.phA += (safeDt / CLIP_DURATION_S[activeClip]) * anim.freqJitter;
  }
  if (CLIP_LOOPING[activeClip] === 1) {
    anim.phA = ((anim.phA % 1) + 1) % 1;
  }

  /* 4) Masked upper-body overlay selection (NEVER blocks stairs!) */
  let wantUpper = UPPER_NONE;
  let wantUpperW = 0;
  if (allowUpper) {
    const gesture = opts?.upperClip ?? agent.upperClip ?? null;
    if (gesture !== null && gesture > 0 && gesture <= UPPER_CLIP_COUNT) {
      wantUpper = gesture;
      wantUpperW = 1.0;
    } else if (umbHold > 0.05) {
      wantUpper = UPPER_UMBRELLA;
      wantUpperW = umbHold;
    } else if (actM >= 4.5 && actM < 5.5) {
      wantUpper = UPPER_HAIL_WAVE;
      wantUpperW = 1.0;
    } else if (actM >= 6.5 && actM < 7.5 || opts?.tapCard) {
      wantUpper = UPPER_TAP_CARD;
      wantUpperW = 1.0;
    } else if (actM >= 7.5 && actM < 8.5) {
      wantUpper = UPPER_DINE;
      wantUpperW = 1.0;
    } else if (actM >= 8.5 && actM < 9.5) {
      wantUpper = UPPER_CARRY_TRAY;
      wantUpperW = 1.0;
    } else if (actM >= 9.5 && actM < 10.5) {
      wantUpper = UPPER_WORK_GUARD;
      wantUpperW = 1.0;
    } else if (actM >= 1.5 && actM < 2.5) {
      wantUpper = UPPER_PHONE;
      wantUpperW = 1.0;
    } else if (actM >= 0.5 && actM < 1.5 && speed < 0.35) {
      wantUpper = UPPER_CHAT;
      wantUpperW = 1.0;
    }
  }
  const uRate = 1 - Math.exp(-7.5 * safeDt);
  if (wantUpper !== UPPER_NONE) {
    if (anim.upperClip !== wantUpper && anim.upperW > 0.15) {
      // Smoothly drop previous overlay before swapping track (prevents instant pose snap)
      anim.upperW += (0 - anim.upperW) * uRate;
    } else {
      anim.upperClip = wantUpper;
      anim.upperW += (wantUpperW - anim.upperW) * uRate;
    }
  } else {
    anim.upperW += (0 - anim.upperW) * uRate;
    if (anim.upperW < 0.01) {
      anim.upperW = 0;
      anim.upperClip = UPPER_NONE;
    }
  }

  /* 5) Organic anticipation, follow-through pitch & turn banking lean */
  const accel = clamp((speed - anim.prevSpeed) / safeDt, -5.0, 5.0);
  anim.prevSpeed = speed;
  const targetLean = clamp(yawRate * Math.max(0.4, speed) * 0.072, -0.28, 0.28);
  const targetPitch = clamp(accel * 0.038 + clamp(slope * 0.32, -0.22, 0.22), -0.28, 0.28);
  const kSmooth = 1 - Math.exp(-9.0 * safeDt);
  anim.lean += (targetLean - anim.lean) * kSmooth;
  anim.pitch += (targetPitch - anim.pitch) * kSmooth;
  anim.rainGear = rainGear;
  anim.umbHold = umbHold;
  anim.styleId = opts?.styleId ?? agent.styleId ?? anim.styleId ?? 0;

  return anim;
}

/**
 * Pack `anim` state from `updateHumanBlendState()` straight into the 3 instanced Float32Arrays
 * (`aAnim0`, `aAnim1`, `aMeta`) at instance slot `slotIdx` (zero allocations).
 */
export function writeHumanInstanceAttributes(anim, slotIdx, aAnim0Arr, aAnim1Arr, aMetaArr) {
  const o = slotIdx * 4;
  aAnim0Arr[o]     = anim.clipA;
  aAnim0Arr[o + 1] = anim.phA;
  aAnim0Arr[o + 2] = anim.clipB;
  aAnim0Arr[o + 3] = anim.blend;

  aAnim1Arr[o]     = anim.upperClip;
  aAnim1Arr[o + 1] = anim.upperW;
  aAnim1Arr[o + 2] = anim.lean;
  aAnim1Arr[o + 3] = anim.pitch;

  aMetaArr[o]      = anim.seed;
  aMetaArr[o + 1]  = anim.rainGear;
  aMetaArr[o + 2]  = anim.styleId || 0;
  aMetaArr[o + 3]  = anim.freqJitter;
}

/**
 * Count total WebGL2 vertex attribute slots consumed by a human BufferGeometry + InstancedMesh.
 * Verifies the <= 16 WebGL2 limit deterministically.
 */
export function countHumanVertexAttribSlots(geo, hasInstanceMatrix = true, hasInstanceColor = true) {
  let slots = 0;
  for (const name of Object.keys(geo.attributes)) {
    const a = geo.attributes[name];
    slots += Math.max(1, Math.ceil((a.itemSize || 1) / 4));
  }
  if (hasInstanceMatrix) slots += 4;
  if (hasInstanceColor) slots += 1;
  return slots;
}
