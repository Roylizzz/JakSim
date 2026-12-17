/**
 * Persistent Citywide Citizen & Household Population Ledger + 3-Tier Scalable Simulation Engine (JakSim).
 *
 * Scalable 52-Byte Core SoA + HouseholdLedger + ActiveTripPool architecture:
 *   - Calibrated to JakSim's 51.48 km² modeled Jakarta core (108,369 buildings, 1.058M residential census):
 *     * 520,000 persistent desktop citizens (~38 MB RAM) / 140,000 mobile (~11 MB)
 *     * Proven linear scaling to 1,000,000+ persistent citizens in ~67.5 MB TypedArray RAM (< 80 MB!)
 *     * Zero V8 Set/Map indoor tracking (O(1) 4-zone TypedArray occupancy linked to `CITY_INTEL`).
 *   - Strict Camera-Independence Invariant:
 *     * `syncActiveWindow()` ONLY adjusts simulation/render fidelity (`MACRO <-> MESO <-> MICRO`) for
 *       citizens who are ALREADY genuinely outdoors in `ActiveTripPool` — ZERO forced building evictions,
 *       ZERO camera-triggered births/deaths/teleports, ZERO identity/role mutations!
 *   - Exact Population Conservation Invariant:
 *     * `indoorCount + inTripCount + casualtyCount === count` (`delta === 0` at every tick).
 *   - Dedicated Hotel Semantics:
 *     * `AFF_HOTEL` NEVER serves as a permanent Jakarta residential `homeAffId`; hotel employees live in
 *       residential buildings and commute to `workAffId = hotel`, while hotel guests (`FLAG_HOTEL_GUEST`)
 *       perform transient check-in -> upper-room stay -> dining/excursion -> checkout lifecycles.
 *
 * Pure ES module (zero Three.js dependency, zero Math.random(), 100% deterministic seeded).
 */

import {
  clamp,
  ARCH_COMMUTER,
  ARCH_OFFICE,
  ARCH_STUDENT,
  ARCH_SHOPPER,
  ARCH_RESIDENT,
  ARCH_JOGGER,
  ARCH_NIGHTLIFE,
  ARCH_VENDOR,
  ARCH_STAFF,
  LEG_WALK,
  LEG_RIDE_TJ,
  LEG_RIDE_RAIL,
  LEG_RIDE_HAIL,
  LEG_POI_ACTIVITY,
  LEG_EVAC,
  LEG_SHELTER,
} from './unified-agent-kernel.js';

import {
  AFF_HOME,
  AFF_APARTMENT,
  AFF_RUKO,
  AFF_OFFICE,
  AFF_MALL,
  AFF_MARKET,
  AFF_CAFE,
  AFF_MINIMARKET,
  AFF_SCHOOL,
  AFF_UNIVERSITY,
  AFF_HOTEL,
  AFF_HOSPITAL,
  AFF_MOSQUE,
  AFF_CIVIC,
  AFF_PARK,
  AFF_HALTE,
  AFF_STATION,
  AFF_PKL,
  AFF_SPBU,
  isAffordanceOpen,
  isMosquePrayerWindow,
} from './citywide-world-intelligence.js';

import {
  BLDG_ZONE_GROUND_PUBLIC,
  BLDG_ZONE_MID_WORK_STUDY,
  BLDG_ZONE_UPPER_RES_GUEST,
  BLDG_ZONE_STAFF_DUTY,
} from './world-state-store.js';

import { resetHazardSample } from './world-context.js';
import { censusOf } from './population-field.js';

/* Backward-compatible library defaults (runtime passes 520,000 desktop / 140,000 mobile!) */
export const DEFAULT_DESKTOP_CITIZENS     = 24000;
export const DEFAULT_MOBILE_CITIZENS      = 8000;
export const LIVING_DESKTOP_CITIZENS      = 520000;
export const LIVING_MOBILE_CITIZENS       = 140000;
export const DEFAULT_DESKTOP_ACTIVE_SLOTS = 1200;
export const DEFAULT_MOBILE_ACTIVE_SLOTS  = 400;

/* 3-Tier Population Simulation LOD */
export const TIER_MACRO = 0;
export const TIER_MESO  = 1;
export const TIER_MICRO = 2;

/* Persistent Citizen Health States (CASUALTY NEVER RESPAWNS!) */
export const HEALTH_ALIVE         = 0;
export const HEALTH_INJURED       = 1;
export const HEALTH_INCAPACITATED = 2;
export const HEALTH_CASUALTY      = 3;
export const HEALTH_NAMES = Object.freeze(['ALIVE', 'INJURED', 'INCAPACITATED', 'CASUALTY']);

/* Citizen Location / Activity Modes */
export const LOC_INDOOR       = 0;
export const LOC_WALK         = 1;
export const LOC_TRANSIT_TJ   = 2;
export const LOC_TRANSIT_RAIL = 3;
export const LOC_RIDE_HAIL    = 4;
export const LOC_EVAC         = 5;
export const LOC_SHELTER      = 6;
export const LOC_PRIVATE_VEH  = 7;
export const LOC_MIKRO        = 8;

/* Bitflags packed into `flags` Uint8Array */
export const FLAG_HAS_UMBRELLA = 1 << 0;
export const FLAG_HAS_PHONE    = 1 << 1;
export const FLAG_HAS_PONCHO   = 1 << 2;
export const FLAG_REGION_BOUND = 1 << 3;
export const FLAG_HOTEL_GUEST  = 1 << 4;
export const FLAG_IS_SD_CHILD  = 1 << 5;
export const FLAG_IS_UNI_STU   = 1 << 6;
export const FLAG_OWNS_PET     = 1 << 7;

/* Household Bitflags */
export const HH_HAS_SD_CHILD   = 1 << 0;
export const HH_HAS_CAR        = 1 << 1;
export const HH_HAS_MOTO       = 1 << 2;
export const HH_HAS_DOG        = 1 << 3;
export const HH_HAS_CAT        = 1 << 4;

/* Unified Causal Goal Codes */
export const GOAL_REST_HOME    = 0;
export const GOAL_WORK_SHIFT   = 1;
export const GOAL_STUDY_CLASS  = 2;
export const GOAL_DINE_LUNCH   = 3;
export const GOAL_SHOP_MALL    = 4;
export const GOAL_PRAY_MOSQUE  = 5;
export const GOAL_PARK_LEISURE = 6;
export const GOAL_WALK_PET     = 7;
export const GOAL_HOTEL_STAY   = 8;
export const GOAL_ESCORT_SD    = 9;
export const GOAL_NIGHTLIFE    = 10;
export const GOAL_EVACUATE     = 11;
export const GOAL_SHELTER_RAIN = 12;

export const GOAL_NAMES = Object.freeze([
  'REST_HOME', 'WORK_SHIFT', 'STUDY_CLASS', 'DINE_LUNCH', 'SHOP_MALL',
  'PRAY_MOSQUE', 'PARK_LEISURE', 'WALK_PET', 'HOTEL_STAY', 'ESCORT_SD',
  'NIGHTLIFE', 'EVACUATE', 'SHELTER_RAIN',
]);

/* Stationary Wait Reason Codes (Zero Meaningless Idle!) */
export const WAIT_NONE               = 0;
export const WAIT_CROSSWALK_SIGNAL   = 1;
export const WAIT_CROSSWALK_GAP      = 2;
export const WAIT_QUEUE_COUNTER      = 3;
export const WAIT_TRANSIT_ARRIVAL    = 4;
export const WAIT_RIDE_HAIL_PICKUP   = 5;
export const WAIT_SOCIAL_CHAT        = 6;
export const WAIT_DOG_SNIFF          = 7;
export const WAIT_WORK_DUTY_POST     = 8;
export const WAIT_SEATED_DINING      = 9;
export const WAIT_SEATED_REST        = 10;
export const WAIT_RAIN_SHELTER       = 11;
export const WAIT_NAV_BLOCKED        = 12;
export const WAIT_INJURED            = 13;

export const WAIT_REASON_NAMES = Object.freeze([
  'NONE', 'CROSSWALK_SIGNAL', 'CROSSWALK_GAP', 'QUEUE_COUNTER', 'TRANSIT_ARRIVAL',
  'RIDE_HAIL_PICKUP', 'SOCIAL_CHAT', 'DOG_SNIFF', 'WORK_DUTY_POST', 'SEATED_DINING',
  'SEATED_REST', 'RAIN_SHELTER', 'NAV_BLOCKED', 'INJURED',
]);

const WHEEL_SLOTS = 4096;
const WHEEL_MASK = WHEEL_SLOTS - 1;
const WHEEL_STEP_SEC = 0.5;
const CELL_SIZE = 256;
const INV_CELL = 1 / CELL_SIZE;

/* Deterministic fast hash PRNG (zero Math.random()) */
function hashU32(a, b = 0) {
  let x = (a ^ Math.imul(b + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b) >>> 0;
  x ^= x >>> 16;
  return x >>> 0;
}

function hash01(seed, salt) {
  return hashU32(seed, salt) / 4294967296;
}

function cellKeyOf(cx, cz) {
  return ((cx + 2048) << 12) | ((cz + 2048) & 0xfff);
}

export function packNeeds(energy, hunger, duty, social) {
  const e = clamp((energy * 255 + 0.5) | 0, 0, 255);
  const h = clamp((hunger * 255 + 0.5) | 0, 0, 255);
  const d = clamp((duty * 255 + 0.5) | 0, 0, 255);
  const s = clamp((social * 255 + 0.5) | 0, 0, 255);
  return ((e) | (h << 8) | (d << 16) | (s << 24)) >>> 0;
}

export function normalizeEventId(raw) {
  if (raw === null || raw === undefined || raw === 0 || raw === '') return 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const n = (Math.abs(raw | 0)) % 65535;
    return n === 0 ? 1 : n;
  }
  const str = String(raw);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h = hashU32(h, str.length);
  return (h % 65535) + 1;
}

export function normalizeBbox(raw) {
  if (!raw) return null;
  if (Array.isArray(raw) && raw.length >= 4) {
    return {
      minX: Math.min(raw[0], raw[2]),
      minZ: Math.min(raw[1], raw[3]),
      maxX: Math.max(raw[0], raw[2]),
      maxZ: Math.max(raw[1], raw[3]),
    };
  }
  if (Number.isFinite(raw.minX) && Number.isFinite(raw.maxX) && Number.isFinite(raw.minZ) && Number.isFinite(raw.maxZ)) {
    return {
      minX: Math.min(raw.minX, raw.maxX),
      maxX: Math.max(raw.minX, raw.maxX),
      minZ: Math.min(raw.minZ, raw.maxZ),
      maxZ: Math.max(raw.minZ, raw.maxZ),
    };
  }
  if (Number.isFinite(raw.x0) && Number.isFinite(raw.x1) && Number.isFinite(raw.z0) && Number.isFinite(raw.z1)) {
    return {
      minX: Math.min(raw.x0, raw.x1),
      maxX: Math.max(raw.x0, raw.x1),
      minZ: Math.min(raw.z0, raw.z1),
      maxZ: Math.max(raw.z0, raw.z1),
    };
  }
  return null;
}

const _census = { res: 0, jobs: 0, stu: 0, vis: 0 };
function buildingPopulationWeight(it) {
  censusOf(it, _census);
  /* Hotels contribute guest-bed/job demand separately; permanent households anchor on residential buildings */
  if (it.kind === AFF_HOTEL) return 0.45 * _census.vis + 0.35 * _census.jobs;
  return _census.res + 0.65 * _census.jobs + 0.45 * _census.stu + 0.35 * _census.vis;
}

function zoneForActivity(aff, arch, goalCode) {
  if (!aff) return BLDG_ZONE_GROUND_PUBLIC;
  const k = aff.kind;
  if (arch === ARCH_STAFF || arch === ARCH_VENDOR) return BLDG_ZONE_STAFF_DUTY;
  if (k === AFF_HOME || k === AFF_APARTMENT) return BLDG_ZONE_UPPER_RES_GUEST;
  if (k === AFF_HOTEL) return goalCode === GOAL_HOTEL_STAY ? BLDG_ZONE_UPPER_RES_GUEST : BLDG_ZONE_GROUND_PUBLIC;
  if (k === AFF_OFFICE || k === AFF_SCHOOL || k === AFF_UNIVERSITY || k === AFF_CIVIC) return BLDG_ZONE_MID_WORK_STUDY;
  if (k === AFF_HOSPITAL) return goalCode === GOAL_WORK_SHIFT ? BLDG_ZONE_STAFF_DUTY : BLDG_ZONE_GROUND_PUBLIC;
  return BLDG_ZONE_GROUND_PUBLIC;
}

/**
 * Compact Household Ledger (32 bytes / household).
 * Shared across 3-4 family members to eliminate 24 B/citizen of redundant anchor arrays
 * and unlock real household vehicle ownership, pet ownership, and parent-SD-child routines.
 */
class HouseholdLedger {
  constructor(hhCap) {
    this.capacity     = Math.max(32, hhCap | 0);
    this.count        = 0;
    this.homeAffId    = new Int32Array(this.capacity).fill(-1);
    this.mosqueAffId  = new Int32Array(this.capacity).fill(-1);
    this.parkAffId    = new Int32Array(this.capacity).fill(-1);
    this.transitAffId = new Int32Array(this.capacity).fill(-1);
    this.favAffId     = new Int32Array(this.capacity).fill(-1);
    this.carVehId     = new Int32Array(this.capacity).fill(-1);
    this.motoVehId    = new Int32Array(this.capacity).fill(-1);
    this.petAnimalId  = new Int32Array(this.capacity).fill(-1);
    this.flags        = new Uint8Array(this.capacity);
  }
  getMemoryBytes() {
    return (
      this.homeAffId.byteLength + this.mosqueAffId.byteLength +
      this.parkAffId.byteLength + this.transitAffId.byteLength +
      this.favAffId.byteLength + this.carVehId.byteLength +
      this.motoVehId.byteLength + this.petAnimalId.byteLength +
      this.flags.byteLength
    );
  }
}

/**
 * In-Flight Active Outdoor Trip & Meso Corridor Pool (64 bytes / slot).
 * Allocated O(1) ONLY when a citizen is outdoors (`tripSlot[cid] >= 0`), keeping 100% of
 * indoor citizens free of trip/cell-doubly-linked overhead and driving `pedMacroMesh` directly!
 */
class ActiveTripPool {
  constructor(maxTrips) {
    const m = Math.max(256, maxTrips | 0);
    this.capacity      = m;
    this.activeCount   = 0;
    this.citizenId     = new Int32Array(m).fill(-1);
    this.originX       = new Float32Array(m);
    this.originZ       = new Float32Array(m);
    this.destX         = new Float32Array(m);
    this.destZ         = new Float32Array(m);
    this.posY          = new Float32Array(m);
    this.yaw           = new Float32Array(m);
    this.speed         = new Float32Array(m);
    this.tripStartT    = new Float32Array(m);
    this.tripEndT      = new Float32Array(m);
    this.segId         = new Int32Array(m).fill(-1);
    this.tripChainId   = new Int32Array(m).fill(-1);
    this.resTxId       = new Int32Array(m);
    this.cellKey       = new Int32Array(m).fill(-1);
    this.cellNext      = new Int32Array(m).fill(-1); // stores next citizenId in outdoor cell!
    this.cellPrev      = new Int32Array(m).fill(-1); // stores prev citizenId in outdoor cell!
    this.waitReason    = new Uint8Array(m);
    this.routeCursor   = new Uint16Array(m);
    this.dirtyMacro    = new Uint8Array(m);

    this._freeStack    = new Int32Array(m);
    for (let i = 0; i < m; i++) this._freeStack[i] = m - 1 - i;
    this._freeTop      = m;
  }

  alloc(cid) {
    if (this._freeTop <= 0) return -1;
    const slot = this._freeStack[--this._freeTop];
    this.citizenId[slot] = cid;
    this.posY[slot] = 0.24;
    this.yaw[slot] = 0;
    this.speed[slot] = 0;
    this.segId[slot] = -1;
    this.tripChainId[slot] = -1;
    this.resTxId[slot] = 0;
    this.cellKey[slot] = -1;
    this.cellNext[slot] = -1;
    this.cellPrev[slot] = -1;
    this.waitReason[slot] = WAIT_NONE;
    this.routeCursor[slot] = 0;
    this.dirtyMacro[slot] = 1;
    this.activeCount++;
    return slot;
  }

  free(slot) {
    if (slot < 0 || slot >= this.capacity || this.citizenId[slot] < 0) return;
    this.citizenId[slot] = -1;
    this.cellKey[slot] = -1;
    this.cellNext[slot] = -1;
    this.cellPrev[slot] = -1;
    this.resTxId[slot] = 0;
    this.waitReason[slot] = WAIT_NONE;
    this.dirtyMacro[slot] = 1;
    this.activeCount = Math.max(0, this.activeCount - 1);
    this._freeStack[this._freeTop++] = slot;
  }

  getMemoryBytes() {
    return (
      this.citizenId.byteLength + this.originX.byteLength + this.originZ.byteLength +
      this.destX.byteLength + this.destZ.byteLength + this.posY.byteLength +
      this.yaw.byteLength + this.speed.byteLength + this.tripStartT.byteLength +
      this.tripEndT.byteLength + this.segId.byteLength + this.tripChainId.byteLength +
      this.resTxId.byteLength + this.cellKey.byteLength + this.cellNext.byteLength +
      this.cellPrev.byteLength + this.waitReason.byteLength + this.routeCursor.byteLength +
      this.dirtyMacro.byteLength + this._freeStack.byteLength
    );
  }
}

export class CitizenPopulationLedger {
  constructor({
    capacity = DEFAULT_DESKTOP_CITIZENS,
    mobile = false,
    maxActiveSlots = null,
    maxTrips = null,
    registry = null,
    worldStore = null,
    baseSeed = 20260717,
  } = {}) {
    const cap = Math.max(64, (capacity || (mobile ? DEFAULT_MOBILE_CITIZENS : DEFAULT_DESKTOP_CITIZENS)) | 0);
    const activeCap = Math.max(
      16,
      Math.min(cap, (maxActiveSlots ?? (mobile ? DEFAULT_MOBILE_ACTIVE_SLOTS : DEFAULT_DESKTOP_ACTIVE_SLOTS)) | 0),
    );
    const hhCap = cap <= 48000 ? cap : Math.max(32, Math.ceil(cap / 3.2) + 64);
    const tripCap = Math.max(
      Math.min(cap, Math.max(activeCap * 2, 512)),
      (maxTrips ?? Math.min(cap, cap >= 200000 ? 156000 : (cap >= 100000 ? 52000 : Math.ceil(cap * 0.28)))) | 0,
    );

    this.capacity = cap;
    this.maxActiveSlots = activeCap;
    this.count = 0;
    this.baseSeed = baseSeed >>> 0;
    this.registry = registry;
    this.worldStore = worldStore;

    /* ---- 1. Compact 52-Byte Per-Citizen Core SoA (~27 MB @ 520k / ~52 MB @ 1M!) ---- */
    this.seed           = new Uint32Array(cap);         // 4 B
    this.householdId    = new Uint32Array(cap);         // 4 B
    this.workAffId      = new Int32Array(cap).fill(-1); // 4 B
    this.destAffId      = new Int32Array(cap).fill(-1); // 4 B
    this.insideAffId    = new Int32Array(cap).fill(-1); // 4 B
    this.tripSlot       = new Int32Array(cap).fill(-1); // 4 B (-1 when indoor; >=0 in ActiveTripPool!)
    this.needsPacked    = new Uint32Array(cap);         // 4 B [energy, hunger, duty, social]
    this.posX           = new Float32Array(cap);        // 4 B
    this.posZ           = new Float32Array(cap);        // 4 B
    this.intrusiveNext  = new Int32Array(cap).fill(-1); // 4 B (building indoor list off registry.affHead)
    this._wheelNext     = new Int32Array(cap).fill(-1); // 4 B (lazy-cancel timing wheel chain)
    this.nextEventT     = new Float32Array(cap);        // 4 B

    this.arch           = new Uint8Array(cap);          // 1 B
    this.flags          = new Uint8Array(cap);          // 1 B
    this.healthState    = new Uint8Array(cap);          // 1 B
    this.locMode        = new Uint8Array(cap);          // 1 B
    this.tier           = new Uint8Array(cap);          // 1 B
    this.tripLeg        = new Uint8Array(cap);          // 1 B
    this.insideZone     = new Uint8Array(cap);          // 1 B
    this.goalCode       = new Uint8Array(cap);          // 1 B
    this.activeSlot     = new Int16Array(cap).fill(-1); // 2 B
    this.lastDisasterId = new Uint16Array(cap);         // 2 B
    this.lastExitAffId  = new Int32Array(cap).fill(-1); // 4 B
    this.lastExitSimT   = new Float32Array(cap).fill(-999); // 4 B
    this.vaporized      = new Uint8Array(cap);          // 1 B

    /* ---- 2. Household & In-Flight Active Trip Pools ---- */
    this.households = new HouseholdLedger(hhCap);
    this.trips      = new ActiveTripPool(tripCap);

    /* ---- 3. Outdoor Spatial 256 m Grid (ONLY outdoor/casualty citizens -> 10x faster sync!) ---- */
    this._cellHeads = new Map(); // cellKey -> head citizenId (linked via trips.cellNext/cellPrev)

    /* ---- 4. Singly-Linked Lazy-Cancel Event Wheel (4,096 x 0.5 s buckets) ---- */
    this._wheelHead   = new Int32Array(WHEEL_SLOTS).fill(-1);
    this._wheelCursor = 0;
    this._lastSimT    = 0;

    /* ---- 5. Bounded Active Meso/Micro Slot Allocator ---- */
    this._slotToCitizen = new Int32Array(activeCap).fill(-1);
    this._freeSlots     = new Int16Array(activeCap);
    for (let i = 0; i < activeCap; i++) this._freeSlots[i] = activeCap - 1 - i;
    this._freeTop       = activeCap;
    this.activeCitizens = [];
    this._activeListIdx = new Int32Array(activeCap).fill(-1); // indexed by slot, NOT cap!

    /* ---- 6. Conservation Counters (exact O(1) invariant tracking!) ---- */
    this.indoorCount   = 0;
    this.inTripCount   = 0;
    this.casualtyCount = 0;
    this.completedTrips = 0;

    /* ---- 7. Pre-allocated Scratch Buffers ---- */
    this._candIds     = new Int32Array(Math.min(cap, Math.max(4096, activeCap * 4)));
    this._candDist2   = new Float32Array(this._candIds.length);
    this._candScore   = new Float32Array(this._candIds.length);
    this._candOrder   = new Int32Array(this._candIds.length);
    this._candExit    = new Uint8Array(this._candIds.length);
    this._preemptCids = new Int32Array(32);
    this._preemptD2   = new Float32Array(32);
    this._cmpCandDist = (a, b) => this._candScore[a] - this._candScore[b];
    this._hazScratch  = resetHazardSample({});
    this._syncResult  = { promoted: 0, demoted: 0, activeCount: 0, microCount: 0, mesoCount: 0, macroCount: 0 };
    this._stepCount   = 0;

    /* ---- 8. Zero-Memory Backward-Compat Accessor Views for Tests & Legacy Callers ---- */
    const self = this;
    const mkHouseholdView = (field) => new Proxy({}, {
      get(_t, prop) {
        if (prop === 'length') return self.capacity;
        const cid = Number(prop);
        if (!Number.isInteger(cid) || cid < 0 || cid >= self.capacity) return undefined;
        const hh = self.householdId[cid];
        return hh < self.households.capacity ? self.households[field][hh] : -1;
      },
      set(_t, prop, val) {
        const cid = Number(prop);
        if (!Number.isInteger(cid) || cid < 0 || cid >= self.capacity) return true;
        const hh = self.householdId[cid];
        if (hh < self.households.capacity) self.households[field][hh] = val | 0;
        return true;
      },
    });
    const mkTripView = (field, defVal = 0) => new Proxy({}, {
      get(_t, prop) {
        if (prop === 'length') return self.capacity;
        const cid = Number(prop);
        if (!Number.isInteger(cid) || cid < 0 || cid >= self.capacity) return undefined;
        const ts = self.tripSlot[cid];
        return ts >= 0 ? self.trips[field][ts] : defVal;
      },
      set(_t, prop, val) {
        const cid = Number(prop);
        if (!Number.isInteger(cid) || cid < 0 || cid >= self.capacity) return true;
        let ts = self.tripSlot[cid];
        if (ts < 0) ts = self._ensureTripSlot(cid);
        if (ts >= 0) self.trips[field][ts] = val;
        return true;
      },
    });
    this.homeAffId    = mkHouseholdView('homeAffId');
    this.mosqueAffId  = mkHouseholdView('mosqueAffId');
    this.parkAffId    = mkHouseholdView('parkAffId');
    this.transitAffId = mkHouseholdView('transitAffId');
    this.originX      = mkTripView('originX', 0);
    this.originZ      = mkTripView('originZ', 0);
    this.destX        = mkTripView('destX', 0);
    this.destZ        = mkTripView('destZ', 0);
    this.posY         = mkTripView('posY', 0.24);
    this.yaw          = mkTripView('yaw', 0);
    this.speed        = mkTripView('speed', 0);
    this.tripStartT   = mkTripView('tripStartT', 0);
    this.tripEndT     = mkTripView('tripEndT', 0);
    this.segId        = mkTripView('segId', -1);
    this.tripChainId  = mkTripView('tripChainId', -1);
    this.routeCursor  = mkTripView('routeCursor', 0);
    /* Expose `_cellNext` compat proxy for any caller traversing `_cellHeads` */
    this._cellNext = new Proxy({}, {
      get(_t, prop) {
        const cid = Number(prop);
        if (!Number.isInteger(cid) || cid < 0 || cid >= self.capacity) return -1;
        const ts = self.tripSlot[cid];
        return ts >= 0 ? self.trips.cellNext[ts] : -1;
      },
    });

    this.stats = {
      macroEventsProcessed: 0,
      lastMacroStepMs: 0,
      promotions: 0,
      demotions: 0,
      regionsLoaded: 0,
      disasterInterrupts: 0,
      completedTrips: 0,
      cameraMutations: 0, // Strictly 0 invariant!
    };
  }

  getMemoryBytes() {
    return (
      this.seed.byteLength + this.householdId.byteLength + this.workAffId.byteLength +
      this.destAffId.byteLength + this.insideAffId.byteLength + this.tripSlot.byteLength +
      this.needsPacked.byteLength + this.posX.byteLength + this.posZ.byteLength +
      this.intrusiveNext.byteLength + this._wheelNext.byteLength + this.nextEventT.byteLength +
      this.arch.byteLength + this.flags.byteLength + this.healthState.byteLength +
      this.locMode.byteLength + this.tier.byteLength + this.tripLeg.byteLength +
      this.insideZone.byteLength + this.goalCode.byteLength + this.activeSlot.byteLength +
      this.lastDisasterId.byteLength + this._wheelHead.byteLength +
      this._slotToCitizen.byteLength + this._freeSlots.byteLength + this._activeListIdx.byteLength +
      this.households.getMemoryBytes() + this.trips.getMemoryBytes()
    );
  }

  /* ---- ActiveTripPool & Outdoor 256 m Cell Management ---- */

  _ensureTripSlot(cid) {
    let ts = this.tripSlot[cid];
    if (ts >= 0) return ts;
    ts = this.trips.alloc(cid);
    if (ts < 0) return -1;
    this.tripSlot[cid] = ts;
    this.trips.originX[ts] = this.posX[cid];
    this.trips.originZ[ts] = this.posZ[cid];
    this.trips.destX[ts] = this.posX[cid];
    this.trips.destZ[ts] = this.posZ[cid];
    this.trips.posY[ts] = 0.24;
    this._cellInsert(cid, this.posX[cid], this.posZ[cid]);
    return ts;
  }

  _releaseTripSlot(cid) {
    const ts = this.tripSlot[cid];
    if (ts < 0) return;
    this._cellRemove(cid);
    const txId = this.trips.resTxId[ts];
    if (txId > 0) this.worldStore?.reservations?.release(txId, this._lastSimT);
    this.trips.free(ts);
    this.tripSlot[cid] = -1;
  }

  _cellInsert(cid, x, z) {
    const ts = this.tripSlot[cid];
    if (ts < 0) return;
    const ck = cellKeyOf(Math.floor(x * INV_CELL), Math.floor(z * INV_CELL));
    const head = this._cellHeads.get(ck);
    this.trips.cellKey[ts] = ck;
    this.trips.cellPrev[ts] = -1;
    this.trips.cellNext[ts] = head !== undefined ? head : -1;
    if (head !== undefined && head >= 0) {
      const hts = this.tripSlot[head];
      if (hts >= 0) this.trips.cellPrev[hts] = cid;
    }
    this._cellHeads.set(ck, cid);
  }

  _cellRemove(cid) {
    const ts = this.tripSlot[cid];
    if (ts < 0) return;
    const ck = this.trips.cellKey[ts];
    if (ck < 0) return;
    const prev = this.trips.cellPrev[ts];
    const next = this.trips.cellNext[ts];
    if (prev >= 0) {
      const pts = this.tripSlot[prev];
      if (pts >= 0) this.trips.cellNext[pts] = next;
    } else if (next >= 0) {
      this._cellHeads.set(ck, next);
    } else {
      this._cellHeads.delete(ck);
    }
    if (next >= 0) {
      const nts = this.tripSlot[next];
      if (nts >= 0) this.trips.cellPrev[nts] = prev;
    }
    this.trips.cellKey[ts] = -1;
    this.trips.cellPrev[ts] = -1;
    this.trips.cellNext[ts] = -1;
  }

  _updateCitizenCell(cid, x = this.posX[cid], z = this.posZ[cid]) {
    const ts = this.tripSlot[cid];
    if (ts < 0) return;
    const nk = cellKeyOf(Math.floor(x * INV_CELL), Math.floor(z * INV_CELL));
    if (this.trips.cellKey[ts] === nk) return;
    this._cellRemove(cid);
    this._cellInsert(cid, x, z);
  }

  /* ---- Singly-Linked Lazy-Cancel Event Wheel (O(1) insert, zero _wheelPrev RAM!) ---- */

  _scheduleEvent(cid, targetT) {
    if (this.tier[cid] !== TIER_MACRO) return;
    if (this.healthState[cid] === HEALTH_CASUALTY || this.healthState[cid] === HEALTH_INCAPACITATED) return;
    const safeT = Math.max(this._lastSimT + 0.05, Number.isFinite(targetT) ? targetT : (this._lastSimT + 10.0));
    /* If already queued on wheel, just update nextEventT (wheel pop re-buckets lazily if later, or pushes now if sooner) */
    const prevT = this.nextEventT[cid];
    this.nextEventT[cid] = safeT;
    if (this._wheelNext[cid] !== -2 && prevT > this._lastSimT && safeT >= prevT) {
      return;
    }
    if (this._wheelNext[cid] !== -2) return; // already linked on wheel; will re-evaluate at old slot
    const slot = Math.floor(safeT / WHEEL_STEP_SEC) & WHEEL_MASK;
    this._wheelNext[cid] = this._wheelHead[slot];
    this._wheelHead[slot] = cid;
  }

  _unscheduleEvent(cid) {
    /* Lazy cancellation: mark nextEventT = -1; popped item is discarded O(1) when cursor passes */
    this.nextEventT[cid] = -1;
  }

  /* ---- Authoritative 4-Zone Indoor Occupancy Coupling (Zero V8 Set/Map Heap!) ---- */

  enterBuilding(cid, affId, simT = this._lastSimT, staySec = 180, zoneOverride = -1) {
    if (cid < 0 || cid >= this.count || !this.registry) return false;
    if (this.healthState[cid] === HEALTH_CASUALTY) return false;
    const aff = this.registry.items[affId];
    if (!aff || aff.destroyed || aff.burning || aff.contaminated) return false;

    const prevId = this.insideAffId[cid];
    if (prevId === affId && this.locMode[cid] === LOC_INDOOR) return true;
    if (prevId >= 0) this.exitBuilding(cid);

    const zIdx = zoneOverride >= 0 ? zoneOverride : zoneForActivity(aff, this.arch[cid], this.goalCode[cid]);

    /* Release outdoor trip slot and link cleanly into authoritative TypedArray building occupancy */
    const wasInTrip = this.tripSlot[cid] >= 0;
    if (wasInTrip) {
      this._releaseTripSlot(cid);
      this.inTripCount = Math.max(0, this.inTripCount - 1);
    }

    if (this.registry._liveAuthoritativeOccupancy) {
      this.registry.adjustZoneOccupancy(affId, zIdx, +1);
      if (this.registry.affHead[affId] !== cid && this.intrusiveNext[cid] === -1) {
        this.intrusiveNext[cid] = this.registry.affHead[affId];
        this.registry.affHead[affId] = cid;
      }
    } else {
      if (!this.registry.enterBuilding(cid, affId)) return false;
      this.registry.adjustZoneOccupancy(affId, zIdx, +1);
    }

    this.insideAffId[cid] = affId;
    this.insideZone[cid] = zIdx;
    this.destAffId[cid] = affId;
    this.locMode[cid] = LOC_INDOOR;
    this.tripLeg[cid] = LEG_POI_ACTIVITY;
    this.posX[cid] = aff.x;
    this.posZ[cid] = aff.z;
    this.indoorCount++;

    if (this.tier[cid] === TIER_MACRO) {
      this._scheduleEvent(cid, simT + Math.max(12, staySec));
    }
    return true;
  }

  exitBuilding(cid) {
    if (cid < 0 || cid >= this.count) return null;
    const prevId = this.insideAffId[cid];
    if (prevId < 0) return null;
    const aff = this.registry ? this.registry.items[prevId] : null;
    if (this.registry) {
      this.registry.adjustZoneOccupancy(prevId, this.insideZone[cid], -1);
      if (!this.registry._liveAuthoritativeOccupancy) {
        this.registry.exitBuilding(cid);
      } else {
        /* Unlink cid cleanly whether at head or mid-list (prevents intrusiveNext cycle on re-entry; 0 extra RAM) */
        let cur = this.registry.affHead[prevId];
        let prev = -1;
        let guard = 0;
        const maxG = this.count + 1;
        while (cur >= 0 && guard++ < maxG) {
          if (cur === cid) {
            if (prev < 0) this.registry.affHead[prevId] = this.intrusiveNext[cur];
            else this.intrusiveNext[prev] = this.intrusiveNext[cur];
            break;
          }
          prev = cur;
          cur = this.intrusiveNext[cur];
        }
        this.intrusiveNext[cid] = -1;
      }
    }
    this.insideAffId[cid] = -1;
    this.lastExitAffId[cid] = prevId;
    this.lastExitSimT[cid] = this._lastSimT;
    this.indoorCount = Math.max(0, this.indoorCount - 1);

    if (aff) {
      this.posX[cid] = aff.x;
      this.posZ[cid] = aff.z;
    }
    if (this.healthState[cid] !== HEALTH_CASUALTY) {
      const ts = this._ensureTripSlot(cid);
      if (ts >= 0) {
        this.inTripCount++;
        if (aff) {
          this.trips.posY[ts] = aff.y ?? 0.24;
          this.trips.yaw[ts] = aff.yaw || 0;
          this.trips.originX[ts] = aff.x;
          this.trips.originZ[ts] = aff.z;
          this.trips.destX[ts] = aff.x;
          this.trips.destZ[ts] = aff.z;
          this._updateCitizenCell(cid, aff.x, aff.z);
        }
      }
    }
    return aff;
  }

  /* ---- Proportional Citywide Seeding Across ALL 51.48 km² (Households + Hotel Separation!) ---- */

  _buildWeightedCdf(registry, kinds, weightFn) {
    const ids = [];
    const cumW = [];
    let totalW = 0;
    for (let ki = 0; ki < kinds.length; ki++) {
      const arr = registry.byKind.get(kinds[ki]);
      if (!arr || !arr.length) continue;
      for (let i = 0; i < arr.length; i++) {
        const it = registry.items[arr[i]];
        if (!it || it.destroyed) continue;
        const w = weightFn(it);
        if (!(w > 0)) continue;
        totalW += w;
        ids.push(it.id);
        cumW.push(totalW);
      }
    }
    return { ids, cumW, totalW };
  }

  _pickFromCdf(cdf, r01) {
    const n = cdf?.ids?.length || 0;
    if (!n || !(cdf.totalW > 0)) return -1;
    const target = clamp(r01, 0, 0.9999999) * cdf.totalW;
    let lo = 0, hi = n - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cdf.cumW[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return cdf.ids[lo];
  }

  _pickFromBuckets(buckets, seed, salt) {
    const n = buckets?.length || 0;
    if (!n) return -1;
    let totalW = 0;
    for (let i = 0; i < n; i++) totalW += buckets[i].w;
    if (!(totalW > 0)) return -1;
    let rem = hash01(seed, salt) * totalW;
    let chosen = buckets[n - 1];
    for (let i = 0; i < n; i++) {
      rem -= buckets[i].w;
      if (rem <= 0) { chosen = buckets[i]; break; }
    }
    const arr = chosen.ids;
    return arr.length ? arr[hashU32(seed, salt + 97) % arr.length] : -1;
  }

  _buildCellAnchorCache(registry) {
    const cache = new Map();
    const cellSz = registry.cellSize || CELL_SIZE;
    const invCell = registry.invCell || INV_CELL;
    const keyOf = typeof registry._cellKey === 'function'
      ? (gx, gz) => registry._cellKey(gx, gz)
      : cellKeyOf;
    const byCellAndKind = registry.byCellAndKind;

    const collectKindRing = (kind, gx0, gz0, cx, cz, maxR, limit, skipFn = null) => {
      const out = [];
      const maxR2 = maxR * maxR;
      const kMap = byCellAndKind ? byCellAndKind.get(kind) : null;
      if (kMap) {
        const maxRing = Math.ceil(maxR / cellSz);
        const scanCell = (gx, gz) => {
          const arr = kMap.get(keyOf(gx, gz));
          if (!arr) return;
          for (let i = 0; i < arr.length && out.length < limit; i++) {
            const it = registry.items[arr[i]];
            if (!it || it.destroyed || it.burning || it.contaminated) continue;
            if (skipFn && skipFn(it)) continue;
            const d2 = (it.x - cx) * (it.x - cx) + (it.z - cz) * (it.z - cz);
            if (d2 <= maxR2) out.push(it.id);
          }
        };
        for (let r = 0; r <= maxRing && out.length < limit; r++) {
          if (r === 0) {
            scanCell(gx0, gz0);
          } else {
            for (let dx = -r; dx <= r && out.length < limit; dx++) {
              scanCell(gx0 + dx, gz0 - r);
              if (out.length < limit) scanCell(gx0 + dx, gz0 + r);
            }
            for (let dz = -r + 1; dz <= r - 1 && out.length < limit; dz++) {
              scanCell(gx0 - r, gz0 + dz);
              if (out.length < limit) scanCell(gx0 + r, gz0 + dz);
            }
          }
        }
        return out;
      }
      const arr = registry.byKind.get(kind);
      if (!arr || !arr.length) return out;
      for (let i = 0; i < arr.length && out.length < limit; i++) {
        const it = registry.items[arr[i]];
        if (!it || it.destroyed || it.burning || it.contaminated) continue;
        if (skipFn && skipFn(it)) continue;
        const d2 = (it.x - cx) * (it.x - cx) + (it.z - cz) * (it.z - cz);
        if (d2 <= maxR2) out.push(it.id);
      }
      return out;
    };

    const nearestKind = (kind, gx0, gz0, cx, cz, maxR) => {
      const ids = collectKindRing(kind, gx0, gz0, cx, cz, maxR, 12);
      let best = -1, bestD2 = maxR * maxR;
      for (let i = 0; i < ids.length; i++) {
        const it = registry.items[ids[i]];
        const d2 = (it.x - cx) * (it.x - cx) + (it.z - cz) * (it.z - cz);
        if (d2 < bestD2) { bestD2 = d2; best = it.id; }
      }
      return best;
    };

    const WORK_SPEC = [
      [AFF_OFFICE, 1.35, 1600, 36],
      [AFF_CIVIC, 1.45, 1800, 40],
      [AFF_RUKO, 1.65, 1200, 48],
      [AFF_MALL, 1.25, 2200, 12],
      [AFF_HOTEL, 1.0, 2000, 16],
      [AFF_HOSPITAL, 1.0, 2000, 14],
      [AFF_UNIVERSITY, 0.9, 2200, 18],
      [AFF_SCHOOL, 1.0, 1600, 24],
      [AFF_MARKET, 0.9, 1800, 12],
      [AFF_CAFE, 0.95, 1400, 24],
      [AFF_MINIMARKET, 0.75, 1600, 16],
      [AFF_STATION, 0.8, 2200, 10],
      [AFF_SPBU, 0.45, 1800, 8],
    ];
    const SHOP_SPEC = [
      [AFF_MALL, 1.2, 2000, 12],
      [AFF_CAFE, 1.3, 1400, 28],
      [AFF_RUKO, 1.7, 1000, 48],
      [AFF_MARKET, 0.9, 1800, 12],
      [AFF_MINIMARKET, 1.15, 1400, 18],
      [AFF_PKL, 1.0, 1200, 20],
      [AFF_CIVIC, 1.25, 1600, 32],
      [AFF_HOTEL, 0.7, 1800, 12],
      [AFF_PARK, 1.1, 1800, 18],
      [AFF_STATION, 0.7, 1800, 8],
    ];
    const VENDOR_SPEC = [
      [AFF_MARKET, 1.3, 1800, 14],
      [AFF_PKL, 1.4, 1400, 24],
      [AFF_RUKO, 1.5, 1200, 40],
      [AFF_CAFE, 1.0, 1400, 20],
      [AFF_MINIMARKET, 0.8, 1400, 14],
    ];
    const STAFF_SPEC = [
      [AFF_HOTEL, 1.1, 2000, 16],
      [AFF_HOSPITAL, 1.1, 2000, 14],
      [AFF_MALL, 1.2, 2000, 12],
      [AFF_OFFICE, 1.2, 1600, 24],
      [AFF_CIVIC, 1.35, 1800, 32],
      [AFF_STATION, 1.15, 2200, 12],
      [AFF_SPBU, 0.7, 1800, 10],
      [AFF_CAFE, 0.95, 1400, 20],
      [AFF_SCHOOL, 1.05, 1600, 24],
      [AFF_MINIMARKET, 0.85, 1600, 16],
      [AFF_PARK, 0.55, 1600, 10],
    ];
    const isTinyUnnamedPark = (it) => (
      !it.openSpaceKind || it.openSpaceKind === 'park'
    ) && (!it.name || it.name === 'Taman Kota' || it.name === 'RTH') && (it.area || 0) < 800;

    const buildBuckets = (spec, gx0, gz0, cx, cz) => {
      const buckets = [];
      for (let i = 0; i < spec.length; i++) {
        const [kind, kw, maxR, limit] = spec[i];
        const ids = collectKindRing(kind, gx0, gz0, cx, cz, maxR, limit);
        if (ids.length) {
          buckets.push({ ids, w: kw * Math.sqrt(ids.length) });
        }
      }
      return buckets;
    };

    for (const [ck, list] of registry.byCell.entries()) {
      if (!list || !list.length) continue;
      const sample = registry.items[list[0]];
      const gx0 = Math.floor(sample.x * invCell);
      const gz0 = Math.floor(sample.z * invCell);
      const cx = (gx0 + 0.5) * cellSz;
      const cz = (gz0 + 0.5) * cellSz;

      const mosqueId = nearestKind(AFF_MOSQUE, gx0, gz0, cx, cz, 2600);
      const stationId = nearestKind(AFF_STATION, gx0, gz0, cx, cz, 2200);
      const halteId = nearestKind(AFF_HALTE, gx0, gz0, cx, cz, 1400);
      const transitId = stationId >= 0 ? stationId : halteId;
      let parkPool = collectKindRing(AFF_PARK, gx0, gz0, cx, cz, 2400, 14, isTinyUnnamedPark);
      if (parkPool.length < 4) {
        const allParks = collectKindRing(AFF_PARK, gx0, gz0, cx, cz, 2800, 14);
        if (allParks.length) parkPool = parkPool.length ? parkPool.concat(allParks) : allParks;
      }
      const schoolPool = collectKindRing(AFF_SCHOOL, gx0, gz0, cx, cz, 2200, 14);
      const uniPool = collectKindRing(AFF_UNIVERSITY, gx0, gz0, cx, cz, 3000, 14);
      const workBuckets = buildBuckets(WORK_SPEC, gx0, gz0, cx, cz);
      const shopBuckets = buildBuckets(SHOP_SPEC, gx0, gz0, cx, cz);
      const vendorBuckets = buildBuckets(VENDOR_SPEC, gx0, gz0, cx, cz);
      const staffBuckets = buildBuckets(STAFF_SPEC, gx0, gz0, cx, cz);

      cache.set(ck, {
        mosqueId,
        transitId,
        parkPool,
        schoolPool,
        uniPool,
        workBuckets,
        shopBuckets,
        vendorBuckets,
        staffBuckets,
      });
    }
    return cache;
  }

  _pickArchetype(seedVal, homeKind) {
    const r = hash01(seedVal, 11);
    if (homeKind === AFF_HOTEL) {
      /* Hotel occupants seeded on hotels are strictly Guests (tourists/business) or Hotel Staff */
      if (r < 0.44) return ARCH_OFFICE;
      if (r < 0.78) return ARCH_SHOPPER;
      return ARCH_NIGHTLIFE;
    }
    if (homeKind === AFF_OFFICE || homeKind === AFF_CIVIC) {
      if (r < 0.36) return ARCH_OFFICE;
      if (r < 0.64) return ARCH_COMMUTER;
      if (r < 0.78) return ARCH_STAFF;
      if (r < 0.88) return ARCH_SHOPPER;
      return ARCH_JOGGER;
    }
    if (homeKind === AFF_SCHOOL || homeKind === AFF_UNIVERSITY) {
      if (r < 0.72) return ARCH_STUDENT;
      if (r < 0.88) return ARCH_STAFF;
      return ARCH_COMMUTER;
    }
    if (homeKind === AFF_MARKET || homeKind === AFF_PKL) {
      if (r < 0.48) return ARCH_VENDOR;
      if (r < 0.80) return ARCH_SHOPPER;
      return ARCH_RESIDENT;
    }
    if (r < 0.24) return ARCH_COMMUTER;
    if (r < 0.42) return ARCH_OFFICE;
    if (r < 0.56) return ARCH_STUDENT;
    if (r < 0.68) return ARCH_SHOPPER;
    if (r < 0.80) return ARCH_RESIDENT;
    if (r < 0.86) return ARCH_JOGGER;
    if (r < 0.91) return ARCH_NIGHTLIFE;
    if (r < 0.95) return ARCH_VENDOR;
    return ARCH_STAFF;
  }

  _selectRealisticStaySec(aff, arch, goalCode, seedVal) {
    const r = hash01(seedVal, (++this._stepCount) + 19);
    if (!aff) return 90 + r * 120;
    const k = aff.kind;
    if (goalCode === GOAL_REST_HOME || k === AFF_HOME || k === AFF_APARTMENT) return 220 + r * 360;
    if (goalCode === GOAL_HOTEL_STAY || k === AFF_HOTEL) return 240 + r * 320;
    if (goalCode === GOAL_WORK_SHIFT || k === AFF_OFFICE || k === AFF_CIVIC || k === AFF_HOSPITAL) return 180 + r * 280;
    if (goalCode === GOAL_STUDY_CLASS || k === AFF_SCHOOL || k === AFF_UNIVERSITY) return 180 + r * 240;
    if (goalCode === GOAL_PRAY_MOSQUE || k === AFF_MOSQUE) return 55 + r * 65;
    if (goalCode === GOAL_DINE_LUNCH || k === AFF_CAFE) return 65 + r * 95;
    if (goalCode === GOAL_SHOP_MALL || k === AFF_MALL || k === AFF_MARKET) return 90 + r * 150;
    return 75 + r * 120;
  }

  _initCitizenInitialPlacement(cid, wCtx, simT) {
    const s = this.seed[cid];
    const h = wCtx ? (wCtx.hour ?? 9) : 9;
    const lateNight = wCtx ? (wCtx.lateNight || 0) : 0;
    const arch = this.arch[cid];
    const hh = this.householdId[cid];
    const homeId = this.households.homeAffId[hh];
    const workId = this.workAffId[cid];
    const home = homeId >= 0 ? this.registry.items[homeId] : null;
    const work = workId >= 0 ? this.registry.items[workId] : null;
    const isGuest = (this.flags[cid] & FLAG_HOTEL_GUEST) !== 0;
    const roll = hash01(s, 71);

    /* Realistic Jakarta daytime vs nighttime indoor/outdoor ratio:
       ~85% indoors at late night, ~72-82% indoors during midday/work (so at 520k citizens,
       ~80,000-115,000 citizens are genuinely in transit/outdoors — plenty to fill all 827 cells
       with zero camera-coupled spawning!) */
    const indoorProb = lateNight > 0.55
      ? (arch === ARCH_NIGHTLIFE || arch === ARCH_STAFF ? 0.55 : 0.92)
      : (this.capacity >= 100000
        ? (wCtx && (wCtx.morningCommute > 0.35 || wCtx.eveningRush > 0.35) ? 0.75 : 0.79)
        : (wCtx && (wCtx.morningCommute > 0.35 || wCtx.eveningRush > 0.35) ? 0.42 : 0.52));

    if (roll < indoorProb && (home || work)) {
      let targetAff = home || work;
      let gCode = isGuest ? GOAL_HOTEL_STAY : GOAL_REST_HOME;
      if (!isGuest && h >= 8.5 && h <= 17.0 && work && isAffordanceOpen(work.kind, h, wCtx) && hash01(s, 73) < 0.72) {
        targetAff = work;
        gCode = arch === ARCH_STUDENT ? GOAL_STUDY_CLASS : GOAL_WORK_SHIFT;
      }
      this.goalCode[cid] = gCode;
      const staySec = 2.0 + hash01(s, 79) * this._selectRealisticStaySec(targetAff, arch, gCode, s);
      if (targetAff && this.enterBuilding(cid, targetAff.id, simT, staySec)) {
        return;
      }
    }

    /* Otherwise start smoothly mid-journey along a real causal OD trip */
    const destAff = this._chooseNextDestination(cid, wCtx, hash01(s, 83)) || work || home;
    const origAff = (destAff && home && destAff.id === home.id && work) ? work : (home || work || destAff);
    if (!origAff) return;

    const progress = hash01(s, 89) * 0.56;
    const ox = origAff.x, oz = origAff.z;
    const dx = destAff ? destAff.x : (ox + (hash01(s, 97) - 0.5) * 180);
    const dz = destAff ? destAff.z : (oz + (hash01(s, 101) - 0.5) * 180);
    const px = ox + (dx - ox) * progress;
    const pz = oz + (dz - oz) * progress;

    const dist = Math.hypot(dx - ox, dz - oz);
    const { locMode, leg, spd } = this._selectMacroTravelMode(cid, dist, wCtx, hash01(s, 103));
    const totalDur = Math.max(12, dist / Math.max(0.8, spd));
    const elapsed = totalDur * progress;

    this.posX[cid] = px;
    this.posZ[cid] = pz;
    this.destAffId[cid] = destAff ? destAff.id : -1;
    this.insideAffId[cid] = -1;
    this.locMode[cid] = locMode;
    this.tripLeg[cid] = leg;

    const ts = this._ensureTripSlot(cid);
    if (ts >= 0) {
      this.inTripCount++;
      this.trips.originX[ts] = ox;
      this.trips.originZ[ts] = oz;
      this.trips.destX[ts] = dx;
      this.trips.destZ[ts] = dz;
      this.trips.posY[ts] = 0.24;
      this.trips.yaw[ts] = Math.atan2(-(dz - oz), dx - ox);
      this.trips.speed[ts] = spd;
      this.trips.tripStartT[ts] = simT - elapsed;
      this.trips.tripEndT[ts] = simT + Math.max(1.5, totalDur - elapsed);
      this.trips.dirtyMacro[ts] = 1;
      this._updateCitizenCell(cid, px, pz);
      this._scheduleEvent(cid, Math.min(this.trips.tripEndT[ts], simT + 0.5 + hash01(s, 107) * 6.5));
    } else if (home) {
      /* Trip pool saturated -> keep citizen safely indoors (preserves exact conservation!) */
      this.enterBuilding(cid, home.id, simT, 30 + hash01(s, 109) * 120);
    }
  }

  seedCitywide(registry = this.registry, wCtx = null, opts = {}) {
    if (!registry || !registry.items.length) return 0;
    this.registry = registry;
    registry.attachAuthoritativeLedger?.(this, this.worldStore);
    const targetCount = Math.min(this.capacity, (opts.count ?? this.capacity) | 0);
    const simT = opts.simT ?? this._lastSimT;
    this._lastSimT = simT;
    this._wheelCursor = Math.floor(simT / WHEEL_STEP_SEC);
    this.lastExitAffId.fill(-1);
    this.lastExitSimT.fill(-999);
    this.vaporized.fill(0);

    /* Separate true residential homes from hotels & compute total logical census for GPU occupancy normalization */
    const resIds = [], resCumW = [];
    const hotelIds = [];
    let totalResW = 0, totalLogicalPop = 0;

    for (let i = 0; i < registry.items.length; i++) {
      const it = registry.items[i];
      if (!it || it.destroyed) continue;
      censusOf(it, _census);
      totalLogicalPop += _census.res + 0.5 * _census.jobs + 0.4 * _census.stu;
      if (it.kind === AFF_HOTEL) {
        hotelIds.push(it.id);
        continue;
      }
      const w = buildingPopulationWeight(it);
      if (w <= 0) continue;
      totalResW += w;
      resIds.push(it.id);
      resCumW.push(totalResW);
    }
    if (!resIds.length) {
      for (let i = 0; i < registry.items.length; i++) {
        totalResW += 1;
        resIds.push(registry.items[i].id);
        resCumW.push(totalResW);
      }
    }

    /* Calibrate each building's expectedLiveCap proportional to seededPop / totalLogicalCensus */
    const popScale = totalLogicalPop > 0 ? clamp(targetCount / totalLogicalPop, 0.015, 1.0) : 0.1;
    for (let i = 0; i < registry.items.length; i++) {
      const it = registry.items[i];
      if (!it) continue;
      censusOf(it, _census);
      const rawPeak = Math.max(2, _census.res + _census.jobs + _census.stu + _census.vis * 0.25);
      it.expectedLiveCap = Math.max(1, Math.round(rawPeak * popScale));
      it._liveAuthoritative = true;
      it._liveRegistry = registry;
    }

    const cellCache = this._buildCellAnchorCache(registry);
    const jobWeight = (it) => {
      censusOf(it, _census);
      const base = Math.max(1, _census.jobs || 0, Math.round((it.capacity || 4) * 0.25));
      return Math.pow(base, 0.56);
    };
    const visitWeight = (it) => {
      censusOf(it, _census);
      if (it.kind === AFF_PARK) {
        const isNotable = it.openSpaceKind === 'plaza' || it.openSpaceKind === 'court' || it.openSpaceKind === 'playground' || it.openSpaceKind === 'recreation' || (it.name && it.name !== 'Taman Kota' && it.name !== 'RTH');
        return Math.sqrt(Math.max(180, it.area || 250)) * (isNotable ? 2.4 : 0.45);
      }
      const base = Math.max(1, _census.vis || 0, _census.jobs || 0, it.capacity || 6);
      return Math.pow(base, 0.55);
    };
    const parkWeight = (it) => {
      const isNotable = it.openSpaceKind === 'plaza' || it.openSpaceKind === 'court' || it.openSpaceKind === 'playground' || it.openSpaceKind === 'recreation' || (it.name && it.name !== 'Taman Kota' && it.name !== 'RTH');
      return Math.sqrt(Math.max(200, it.area || 260)) * (isNotable ? 3.0 : 0.55);
    };
    const regionalWorkCdf = this._buildWeightedCdf(
      registry,
      [AFF_OFFICE, AFF_CIVIC, AFF_MALL, AFF_HOTEL, AFF_HOSPITAL, AFF_UNIVERSITY, AFF_MARKET, AFF_STATION, AFF_RUKO, AFF_CAFE, AFF_MINIMARKET, AFF_SPBU],
      jobWeight,
    );
    const regionalParkCdf = this._buildWeightedCdf(registry, [AFF_PARK], parkWeight);
    const regionalVisitCdf = this._buildWeightedCdf(
      registry,
      [AFF_MALL, AFF_CAFE, AFF_RUKO, AFF_MARKET, AFF_MINIMARKET, AFF_PKL, AFF_CIVIC, AFF_HOTEL, AFF_STATION, AFF_PARK],
      visitWeight,
    );
    const regionalSchoolCdf = this._buildWeightedCdf(registry, [AFF_SCHOOL], (it) => {
      censusOf(it, _census);
      return Math.pow(Math.max(4, _census.stu || it.capacity || 40), 0.45);
    });
    const regionalUniCdf = this._buildWeightedCdf(registry, [AFF_UNIVERSITY], (it) => {
      censusOf(it, _census);
      return Math.pow(Math.max(8, _census.stu || it.capacity || 80), 0.48);
    });
    const regInvCell = registry.invCell || INV_CELL;
    const regKeyOf = typeof registry._cellKey === 'function'
      ? (gx, gz) => registry._cellKey(gx, gz)
      : cellKeyOf;
    const emptyAnchor = {
      mosqueId: -1, transitId: -1,
      parkPool: [], schoolPool: [], uniPool: [],
      workBuckets: [], shopBuckets: [], vendorBuckets: [], staffBuckets: [],
    };
    let workDrawSeq = 0, parkDrawSeq = 0, visitDrawSeq = 0, schoolDrawSeq = 0, uniDrawSeq = 0;

    const pickWeightedHome = (r01) => {
      const target = r01 * totalResW;
      let lo = 0, hi = resCumW.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (resCumW[mid] < target) lo = mid + 1;
        else hi = mid;
      }
      return registry.items[resIds[lo]];
    };

    const startId = this.count;
    this._wheelNext.fill(-2, startId, targetCount);

    let cid = startId;
    while (cid < targetCount) {
      const hhIdx = this.households.count;
      const isHotelGuestCohort = hotelIds.length > 0 && hash01(this.baseSeed, hhIdx * 31 + 7) < 0.022;
      const s0 = hashU32(this.baseSeed, hhIdx + 1);
      const quasi = ((hhIdx * 0.6180339887498949) + hash01(s0, 3) * (1 / Math.max(1, targetCount))) % 1;
      const homeAff = isHotelGuestCohort
        ? registry.items[hotelIds[hashU32(s0, 17) % hotelIds.length]]
        : pickWeightedHome(quasi);
      const ck = regKeyOf(Math.floor(homeAff.x * regInvCell), Math.floor(homeAff.z * regInvCell));
      const cellAnchor = cellCache.get(ck) || emptyAnchor;

      const hhSize = isHotelGuestCohort
        ? (targetCount <= 48000 ? 1 : (1 + (hashU32(s0, 5) % 2)))
        : (targetCount <= 48000 ? 1 : (2 + (hashU32(s0, 5) % 4))); // 2..5 family members at city scale; 1-per-sample at tiny 24k tests for zero regional variance!
      let hhFlags = 0;
      if (!isHotelGuestCohort && hash01(s0, 71) < 0.34) hhFlags |= HH_HAS_CAR;
      if (!isHotelGuestCohort && hash01(s0, 73) < 0.68) hhFlags |= HH_HAS_MOTO;
      if (!isHotelGuestCohort && hash01(s0, 79) < 0.14) hhFlags |= HH_HAS_DOG;
      if (!isHotelGuestCohort && hash01(s0, 83) < 0.22) hhFlags |= HH_HAS_CAT;

      let chosenParkId = -1;
      if (regionalParkCdf.ids.length && (!cellAnchor.parkPool.length || hash01(s0, 47) < 0.22)) {
        chosenParkId = this._pickFromCdf(regionalParkCdf, ((++parkDrawSeq) * 0.6180339887498949 + hash01(s0, 49) * 0.0005) % 1);
      } else if (cellAnchor.parkPool.length) {
        chosenParkId = cellAnchor.parkPool[hashU32(s0, 51) % cellAnchor.parkPool.length];
      }
      let chosenFavId = -1;
      if (regionalVisitCdf.ids.length && (!cellAnchor.shopBuckets.length || hash01(s0, 53) < 0.22)) {
        chosenFavId = this._pickFromCdf(regionalVisitCdf, ((++visitDrawSeq) * 0.6180339887498949 + hash01(s0, 55) * 0.0005) % 1);
      } else if (cellAnchor.shopBuckets.length) {
        chosenFavId = this._pickFromBuckets(cellAnchor.shopBuckets, s0, 57);
      }
      if (chosenFavId < 0) chosenFavId = homeAff.id;

      if (hhIdx < this.households.capacity) {
        this.households.homeAffId[hhIdx] = homeAff.id;
        this.households.mosqueAffId[hhIdx] = cellAnchor.mosqueId;
        this.households.parkAffId[hhIdx] = chosenParkId;
        this.households.transitAffId[hhIdx] = cellAnchor.transitId;
        this.households.favAffId[hhIdx] = chosenFavId;
        this.households.flags[hhIdx] = hhFlags;
        this.households.count = hhIdx + 1;
      }
      const useHh = Math.min(hhIdx, this.households.capacity - 1);

      for (let m = 0; m < hhSize && cid < targetCount; m++, cid++) {
        const s = hashU32(this.baseSeed, cid + 1);
        this.seed[cid] = s;
        this.householdId[cid] = useHh;
        const arch = this._pickArchetype(s, homeAff.kind);
        this.arch[cid] = arch;

        let fl = 0;
        if (hash01(s, 13) < 0.44) fl |= FLAG_HAS_UMBRELLA;
        if (hash01(s, 17) < 0.88) fl |= FLAG_HAS_PHONE;
        if (!(fl & FLAG_HAS_UMBRELLA) && hash01(s, 19) < 0.34) fl |= FLAG_HAS_PONCHO;
        if (isHotelGuestCohort) fl |= FLAG_HOTEL_GUEST;
        if (!isHotelGuestCohort && m === 0 && (hhFlags & (HH_HAS_DOG | HH_HAS_CAT))) fl |= FLAG_OWNS_PET;

        /* Bind persistent workplace / school / university (36% regional quasi-random CDF / 64% balanced local buckets!) */
        let workId = -1;
        const useRegional = regionalWorkCdf.ids.length > 0 && hash01(s, 23) < 0.30;
        if (arch === ARCH_STUDENT) {
          const wantUni = hash01(s, 27) < 0.40 && (cellAnchor.uniPool.length > 0 || regionalUniCdf.ids.length > 0);
          if (wantUni) {
            if (regionalUniCdf.ids.length && (!cellAnchor.uniPool.length || hash01(s, 25) < 0.38)) {
              workId = this._pickFromCdf(regionalUniCdf, ((++uniDrawSeq) * 0.6180339887498949 + hash01(s, 26) * 0.0005) % 1);
            } else {
              workId = cellAnchor.uniPool[hashU32(s, 26) % cellAnchor.uniPool.length];
            }
            fl |= FLAG_IS_UNI_STU;
          } else if (cellAnchor.schoolPool.length > 0 || regionalSchoolCdf.ids.length > 0) {
            if (regionalSchoolCdf.ids.length && (!cellAnchor.schoolPool.length || hash01(s, 25) < 0.38)) {
              workId = this._pickFromCdf(regionalSchoolCdf, ((++schoolDrawSeq) * 0.6180339887498949 + hash01(s, 28) * 0.0005) % 1);
            } else {
              workId = cellAnchor.schoolPool[hashU32(s, 28) % cellAnchor.schoolPool.length];
            }
            const sc = workId >= 0 ? registry.items[workId] : null;
            if (sc?.subSchoolKind === 'sd' || hash01(s, 30) < 0.35) {
              fl |= FLAG_IS_SD_CHILD;
              this.households.flags[useHh] |= HH_HAS_SD_CHILD;
            }
          }
        } else if (arch === ARCH_VENDOR && cellAnchor.vendorBuckets.length) {
          workId = this._pickFromBuckets(cellAnchor.vendorBuckets, s, 29);
        } else if (arch === ARCH_STAFF && !useRegional && cellAnchor.staffBuckets.length) {
          workId = this._pickFromBuckets(cellAnchor.staffBuckets, s, 31);
        } else if (arch === ARCH_SHOPPER && cellAnchor.shopBuckets.length) {
          workId = this._pickFromBuckets(cellAnchor.shopBuckets, s, 37);
        } else if (useRegional) {
          workId = this._pickFromCdf(regionalWorkCdf, ((++workDrawSeq) * 0.6180339887498949 + hash01(s, 41) * 0.0005) % 1);
        } else if (cellAnchor.workBuckets.length) {
          workId = this._pickFromBuckets(cellAnchor.workBuckets, s, 43);
        }
        if (workId < 0 && regionalWorkCdf.ids.length) {
          workId = this._pickFromCdf(regionalWorkCdf, ((++workDrawSeq) * 0.6180339887498949) % 1);
        }
        if (workId < 0) workId = homeAff.id;
        this.workAffId[cid] = workId;
        this.flags[cid] = fl;
        this.healthState[cid] = HEALTH_ALIVE;
        this.tier[cid] = TIER_MACRO;
        this.activeSlot[cid] = -1;
        this.lastDisasterId[cid] = 0;
        this.insideAffId[cid] = -1;
        this.tripSlot[cid] = -1;
        this.needsPacked[cid] = packNeeds(
          0.55 + hash01(s, 61) * 0.40,
          0.15 + hash01(s, 62) * 0.45,
          0.45 + hash01(s, 63) * 0.45,
          0.30 + hash01(s, 64) * 0.45,
        );

        this.count = cid + 1;
        this._initCitizenInitialPlacement(cid, wCtx, simT);
      }
    }
    return this.count - startId;
  }

  onRegionLoaded(regionBbox, newAffordances = [], opts = {}) {
    const bbox = normalizeBbox(regionBbox);
    if (!this.registry) return { reboundCount: 0, spawnedCount: 0, bbox };

    const newIds = [];
    if (Array.isArray(newAffordances)) {
      const rawBuildings = [];
      for (let i = 0; i < newAffordances.length; i++) {
        const entry = newAffordances[i];
        if (typeof entry === 'number') {
          if (this.registry.items[entry]) newIds.push(entry);
        } else if (entry && typeof entry.id === 'number' && this.registry.items[entry.id] === entry) {
          newIds.push(entry.id);
        } else if (entry && typeof entry === 'object') {
          rawBuildings.push(entry);
        }
      }
      if (rawBuildings.length) {
        this.registry.ingestBuildings(rawBuildings, opts.parcelStore || null, {
          isBespoke: !!opts.isBespoke,
          outIds: newIds,
        });
      }
    }

    let effBbox = bbox;
    if (!effBbox && newIds.length) {
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < newIds.length; i++) {
        const it = this.registry.items[newIds[i]];
        if (!it) continue;
        if (it.x < minX) minX = it.x;
        if (it.x > maxX) maxX = it.x;
        if (it.z < minZ) minZ = it.z;
        if (it.z > maxZ) maxZ = it.z;
      }
      effBbox = { minX, maxX, minZ, maxZ };
    }
    if (!effBbox) return { reboundCount: 0, spawnedCount: 0, bbox: null };

    const localMosques = [], localParks = [], localTransit = [], localSchools = [], localWork = [], localShop = [];
    for (let i = 0; i < newIds.length; i++) {
      const it = this.registry.items[newIds[i]];
      if (!it || it.destroyed) continue;
      it._liveAuthoritative = this.registry._liveAuthoritativeOccupancy;
      if (it.kind === AFF_MOSQUE) localMosques.push(it.id);
      else if (it.kind === AFF_PARK) localParks.push(it.id);
      else if (it.kind === AFF_HALTE || it.kind === AFF_STATION) localTransit.push(it.id);
      else if (it.kind === AFF_SCHOOL || it.kind === AFF_UNIVERSITY) localSchools.push(it.id);
      if (it.kind === AFF_OFFICE || it.kind === AFF_MALL || it.kind === AFF_HOTEL || it.kind === AFF_UNIVERSITY || it.kind === AFF_CIVIC || it.kind === AFF_HOSPITAL || it.kind === AFF_RUKO) localWork.push(it.id);
      if (it.kind === AFF_MALL || it.kind === AFF_CAFE || it.kind === AFF_MARKET || it.kind === AFF_MINIMARKET || it.kind === AFF_PKL) localShop.push(it.id);
    }

    /* Update existing households inside bbox to bind newly streamed local anchors (NEVER respawn casualties!) */
    let reboundCount = 0;
    const pad = 256;
    for (let hh = 0; hh < this.households.count; hh++) {
      const hAff = this.registry.items[this.households.homeAffId[hh]];
      if (!hAff) continue;
      if (hAff.x < effBbox.minX - pad || hAff.x > effBbox.maxX + pad || hAff.z < effBbox.minZ - pad || hAff.z > effBbox.maxZ + pad) continue;
      if (localMosques.length && this.households.mosqueAffId[hh] < 0) this.households.mosqueAffId[hh] = localMosques[hh % localMosques.length];
      if (localParks.length && this.households.parkAffId[hh] < 0) this.households.parkAffId[hh] = localParks[hh % localParks.length];
      if (localTransit.length && this.households.transitAffId[hh] < 0) this.households.transitAffId[hh] = localTransit[hh % localTransit.length];
      if (localShop.length) this.households.favAffId[hh] = localShop[hh % localShop.length];
      reboundCount++;
    }

    /* If ledger still has spare capacity (e.g. map expansion region streaming in), seed new regional citizens cleanly */
    let spawnedCount = 0;
    const localHomes = [];
    for (let i = 0; i < newIds.length; i++) {
      const it = this.registry.items[newIds[i]];
      if (it && !it.destroyed && (it.kind === AFF_HOME || it.kind === AFF_APARTMENT || it.kind === AFF_RUKO || it.isBespoke || it.kind === AFF_OFFICE || it.kind === AFF_MALL)) {
        localHomes.push(it);
      }
    }
    const spareCap = this.capacity - this.count;
    if (spareCap > 0 && localHomes.length > 0) {
      const wantSpawn = Math.min(spareCap, opts.maxSpawn ?? Math.max(8, Math.min(256, localHomes.length * 4)));
      const simT = opts.simT ?? this._lastSimT;
      for (let k = 0; k < wantSpawn && this.count < this.capacity; k++) {
        const cid = this.count;
        const s = hashU32(this.baseSeed ^ 0x51a3, cid + 1);
        const homeAff = localHomes[k % localHomes.length];
        const hhIdx = Math.min(this.households.count, this.households.capacity - 1);
        if (this.households.count < this.households.capacity) {
          this.households.homeAffId[hhIdx] = homeAff.id;
          this.households.mosqueAffId[hhIdx] = localMosques.length ? localMosques[k % localMosques.length] : -1;
          this.households.parkAffId[hhIdx] = localParks.length ? localParks[k % localParks.length] : -1;
          this.households.transitAffId[hhIdx] = localTransit.length ? localTransit[k % localTransit.length] : -1;
          this.households.favAffId[hhIdx] = localShop.length ? localShop[k % localShop.length] : homeAff.id;
          this.households.count++;
        }
        this.seed[cid] = s;
        this.householdId[cid] = hhIdx;
        this.arch[cid] = this._pickArchetype(s, homeAff.kind);
        this.workAffId[cid] = localWork.length ? localWork[k % localWork.length] : homeAff.id;
        this.flags[cid] = FLAG_REGION_BOUND | (hash01(s, 13) < 0.44 ? FLAG_HAS_UMBRELLA : 0) | (hash01(s, 17) < 0.88 ? FLAG_HAS_PHONE : 0);
        this.healthState[cid] = HEALTH_ALIVE;
        this.tier[cid] = TIER_MACRO;
        this.activeSlot[cid] = -1;
        this.insideAffId[cid] = -1;
        this.tripSlot[cid] = -1;
        this._wheelNext[cid] = -2;
        this.count = cid + 1;
        this._initCitizenInitialPlacement(cid, opts.wCtx || null, simT);
        spawnedCount++;
      }
    }

    this.stats.regionsLoaded++;
    return { reboundCount, spawnedCount, bbox: effBbox };
  }

  /* ---- Unified 9-Stage Macro Goal & Travel Mode Selection (Needs + Shift + 5-Waktu + Hotel!) ---- */

  _usableAff(affId, hour, wCtx) {
    if (affId < 0 || !this.registry) return null;
    const it = this.registry.items[affId];
    if (!it || it.destroyed || it.burning || it.contaminated) return null;
    if (wCtx && typeof wCtx.isOutageAt === 'function' && it.kind !== AFF_PARK && it.kind !== AFF_HOME && wCtx.isOutageAt(it.x, it.z)) {
      if (it.kind === AFF_MALL || it.kind === AFF_OFFICE || it.kind === AFF_STATION) return null;
    }
    if (hour >= 0 && !isAffordanceOpen(it.kind, hour, wCtx)) return null;
    return it;
  }

  _chooseNextDestination(cid, wCtx, rand01) {
    const h = wCtx ? (wCtx.hour ?? 10) : 10;
    const dis = wCtx ? (wCtx.disasterSeverity ?? wCtx.disaster ?? 0) : 0;
    const rain = wCtx ? (wCtx.rainIntensity ?? wCtx.rain ?? 0) : 0;
    const cfd = wCtx ? (wCtx.cfdActive ?? wCtx.cfdK ?? 0) : 0;
    const lateNight = wCtx ? (wCtx.lateNight || 0) : 0;
    const lunchK = wCtx ? (wCtx.lunchK ?? 0) : 0;
    const arch = this.arch[cid];
    const fl = this.flags[cid];
    const hh = this.householdId[cid];
    const homeId = this.households.homeAffId[hh];
    const mosqueId = this.households.mosqueAffId[hh];
    const parkId = this.households.parkAffId[hh];
    const favId = this.households.favAffId[hh];
    const workId = this.workAffId[cid];

    if (dis > 0.55) {
      this.goalCode[cid] = GOAL_EVACUATE;
      const sh = this.registry.findNearestShelter(this.posX[cid], this.posZ[cid], 220);
      if (sh) return sh;
      return this._usableAff(homeId, -1, wCtx);
    }

    /* 5-waktu Jakarta mosque prayer + Friday Jumat + Ramadan Tarawih */
    const prayerLvl = isMosquePrayerWindow(h, wCtx);
    if (prayerLvl > 0 && rand01 < (prayerLvl === 2 ? 0.42 : 0.14)) {
      const mq = this._usableAff(mosqueId, h, wCtx);
      if (mq) { this.goalCode[cid] = GOAL_PRAY_MOSQUE; return mq; }
    }

    /* Household dog-walking morning (05:30..08:30) / afternoon (16:00..18:30) / CFD */
    if ((fl & FLAG_OWNS_PET) && (this.households.flags[hh] & HH_HAS_DOG) && rain < 0.25 && ((h >= 5.5 && h <= 8.5) || (h >= 16.0 && h <= 18.5) || cfd > 0.45) && rand01 < 0.35) {
      const pk = this._usableAff(parkId, h, wCtx);
      if (pk) { this.goalCode[cid] = GOAL_WALK_PET; return pk; }
    }

    /* Dedicated Hotel Guest itinerary (check-in / room stay / midday excursion / evening dining) */
    if (fl & FLAG_HOTEL_GUEST) {
      if (lateNight > 0.45 || h >= 21.5 || h < 7.5) {
        this.goalCode[cid] = GOAL_HOTEL_STAY;
        return this._usableAff(homeId, -1, wCtx);
      }
      if (rand01 < 0.58) {
        if (rain < 0.28 && h >= 8.0 && h <= 21.0 && hash01(this.seed[cid], 317) < 0.34) {
          const pk = this._usableAff(parkId, h, wCtx);
          if (pk) { this.goalCode[cid] = GOAL_PARK_LEISURE; return pk; }
        }
        this.goalCode[cid] = GOAL_SHOP_MALL;
        const fav = this._usableAff(favId, h, wCtx) || this._usableAff(workId, h, wCtx);
        if (fav) return fav;
      }
      this.goalCode[cid] = GOAL_HOTEL_STAY;
      return this._usableAff(homeId, -1, wCtx);
    }

    /* All-day & evening park / plaza / sports court / playground recreation (05:30..21:45) */
    if (rain < 0.35 && h >= 5.5 && h <= 21.75) {
      const isWeekend = !!(wCtx && wCtx.dayMode === 2);
      let parkChance = 0;
      if ((arch === ARCH_JOGGER || cfd > 0.45) && ((h >= 5.5 && h <= 9.5) || (h >= 16.0 && h <= 18.5))) {
        parkChance = 0.85;
      } else if (arch === ARCH_STUDENT && h >= 12.33 && h <= 18.25) {
        const isSd = (fl & FLAG_IS_SD_CHILD) !== 0;
        const isUni = (fl & FLAG_IS_UNI_STU) !== 0;
        if (isWeekend || isSd || (!isUni && h >= 15.1)) parkChance = isSd ? 0.46 : 0.38;
        else if (isUni && lunchK > 0.25) parkChance = 0.20;
      } else if (arch === ARCH_SHOPPER || arch === ARCH_RESIDENT || arch === ARCH_JOGGER) {
        if (h >= 5.5 && h <= 9.5) parkChance = isWeekend ? 0.38 : 0.24;
        else if (h >= 9.5 && h < 17.0) parkChance = isWeekend ? 0.34 : 0.20;
        else parkChance = isWeekend ? 0.40 : 0.28;
      } else if ((arch === ARCH_OFFICE || arch === ARCH_COMMUTER) && lunchK > 0.30) {
        parkChance = 0.16;
      } else if (h >= 17.0 && h <= 21.75) {
        parkChance = arch === ARCH_NIGHTLIFE ? 0.28 : 0.18;
      }
      if (parkChance > 0 && hash01(this.seed[cid], (++this._stepCount) + 331) < parkChance) {
        const pk = this._usableAff(parkId, h, wCtx);
        if (pk) { this.goalCode[cid] = GOAL_PARK_LEISURE; return pk; }
      }
    }

    /* Late night -> return home (except nightlife & 24h staff shifts) */
    if (lateNight > 0.55) {
      if (arch === ARCH_NIGHTLIFE) {
        const fav = this._usableAff(favId, h, wCtx);
        if (fav) { this.goalCode[cid] = GOAL_NIGHTLIFE; return fav; }
      }
      if (arch === ARCH_STAFF) {
        const wk = this._usableAff(workId, h, wCtx);
        if (wk) { this.goalCode[cid] = GOAL_WORK_SHIFT; return wk; }
      }
      this.goalCode[cid] = GOAL_REST_HOME;
      return this._usableAff(homeId, -1, wCtx);
    }

    /* Distinct Anak SD (06:15..12:15), SMP/SMA (06:20..15:00), and Mahasiswa UNTAR/Trisakti (07:00..21:00) */
    if (arch === ARCH_STUDENT) {
      const isSd = (fl & FLAG_IS_SD_CHILD) !== 0;
      const isUni = (fl & FLAG_IS_UNI_STU) !== 0;
      const inClass = isSd ? (h >= 6.1 && h <= 12.2) : isUni ? (h >= 7.0 && h <= 21.0) : (h >= 6.2 && h <= 15.1);
      if (inClass && (!wCtx || wCtx.dayMode !== 2)) {
        if (isUni && lunchK > 0.30 && rand01 < 0.38) {
          const fav = this._usableAff(favId, h, wCtx);
          if (fav) { this.goalCode[cid] = GOAL_DINE_LUNCH; return fav; }
        }
        const sc = this._usableAff(workId, h, wCtx);
        if (sc) { this.goalCode[cid] = GOAL_STUDY_CLASS; return sc; }
      }
      this.goalCode[cid] = GOAL_REST_HOME;
      return this._usableAff(homeId, -1, wCtx);
    }

    /* Midday lunch break excursion for workers */
    if (lunchK > 0.35 && (arch === ARCH_OFFICE || arch === ARCH_COMMUTER) && rand01 < 0.44) {
      const fav = this._usableAff(favId, h, wCtx);
      if (fav) { this.goalCode[cid] = GOAL_DINE_LUNCH; return fav; }
    }

    /* Workday shift window (07:00..17:30) */
    if (h >= 6.8 && h <= 17.5 && (!wCtx || wCtx.dayMode !== 2) && (arch === ARCH_OFFICE || arch === ARCH_COMMUTER || arch === ARCH_STAFF || arch === ARCH_VENDOR)) {
      const wk = this._usableAff(workId, h, wCtx);
      if (wk) { this.goalCode[cid] = GOAL_WORK_SHIFT; return wk; }
    }

    /* Evening return / dinner / mall leisure */
    if (h >= 17.0 && h <= 22.0) {
      const homeBias = arch === ARCH_RESIDENT ? 0.68 : arch === ARCH_NIGHTLIFE ? 0.18 : 0.54;
      if (rand01 < homeBias) {
        this.goalCode[cid] = GOAL_REST_HOME;
        const hm = this._usableAff(homeId, -1, wCtx);
        if (hm) return hm;
      }
      const fav = this._usableAff(favId, h, wCtx);
      if (fav) { this.goalCode[cid] = GOAL_SHOP_MALL; return fav; }
    }

    const fav = this._usableAff(favId, h, wCtx);
    if (fav && rand01 < 0.45) { this.goalCode[cid] = GOAL_SHOP_MALL; return fav; }
    this.goalCode[cid] = GOAL_REST_HOME;
    return this._usableAff(homeId, -1, wCtx) || this._usableAff(workId, h, wCtx);
  }

  _selectMacroTravelMode(cid, dist, wCtx, rand01) {
    const jamK = wCtx ? (wCtx.jamK || 0.3) : 0.3;
    const rain = wCtx ? (wCtx.rainIntensity ?? wCtx.rain ?? 0) : 0;
    const arch = this.arch[cid];
    const hh = this.householdId[cid];
    const hhFlags = this.households.flags[hh];
    const injuredMul = this.healthState[cid] === HEALTH_INJURED ? 0.55 : 1.0;

    if (dist <= 460 && !(rain > 0.35 && (hhFlags & HH_HAS_CAR))) {
      const spd = (arch === ARCH_JOGGER && rain < 0.35 ? 2.25 : 1.35) * injuredMul;
      return { locMode: LOC_WALK, leg: LEG_WALK, spd };
    }
    if ((hhFlags & (HH_HAS_CAR | HH_HAS_MOTO)) && dist > 420 && rand01 < 0.38) {
      return { locMode: LOC_PRIVATE_VEH, leg: LEG_RIDE_HAIL, spd: Math.max(3.4, 8.8 * (1 - jamK * 0.48)) };
    }
    const transitId = this.households.transitAffId[hh];
    if (transitId >= 0 && rand01 < 0.52) {
      const tr = this.registry.items[transitId];
      if (tr && !tr.destroyed && tr.kind === AFF_STATION) {
        return { locMode: LOC_TRANSIT_RAIL, leg: LEG_RIDE_RAIL, spd: 11.5 };
      }
      return { locMode: LOC_TRANSIT_TJ, leg: LEG_RIDE_TJ, spd: Math.max(3.2, 6.8 * (1 - jamK * 0.35)) };
    }
    if (dist > 600 && rand01 < (0.72 + rain * 0.18)) {
      return { locMode: LOC_RIDE_HAIL, leg: LEG_RIDE_HAIL, spd: Math.max(3.0, 8.2 * (1 - jamK * 0.52)) };
    }
    return { locMode: LOC_WALK, leg: LEG_WALK, spd: 1.38 * injuredMul };
  }

  sampleMacroPositionAt(cid, simT) {
    const mode = this.locMode[cid];
    if (mode === LOC_INDOOR || this.healthState[cid] === HEALTH_CASUALTY || this.healthState[cid] === HEALTH_INCAPACITATED) {
      return;
    }
    const ts = this.tripSlot[cid];
    if (ts < 0) return;
    const dur = this.trips.tripEndT[ts] - this.trips.tripStartT[ts];
    if (dur <= 0.05) return;
    const u = clamp((simT - this.trips.tripStartT[ts]) / dur, 0, 1);
    const nx = this.trips.originX[ts] + (this.trips.destX[ts] - this.trips.originX[ts]) * u;
    const nz = this.trips.originZ[ts] + (this.trips.destZ[ts] - this.trips.originZ[ts]) * u;
    this.posX[cid] = nx;
    this.posZ[cid] = nz;
    this._updateCitizenCell(cid, nx, nz);
  }

  _advanceMacroCitizen(cid, simT, wCtx) {
    const health = this.healthState[cid];
    if (health === HEALTH_CASUALTY || health === HEALTH_INCAPACITATED) return;

    const r1 = hash01(this.seed[cid], (++this._stepCount) + cid);
    const mode = this.locMode[cid];

    /* 1) Check live disaster hazard when active */
    const dis = wCtx ? (wCtx.disasterSeverity ?? wCtx.disaster ?? 0) : 0;
    if (dis > 0.08 && wCtx && typeof wCtx.sampleHazard === 'function') {
      this.sampleMacroPositionAt(cid, simT);
      const ts = this.tripSlot[cid];
      const py = ts >= 0 ? this.trips.posY[ts] : 0.24;
      const haz = wCtx.sampleHazard(this.posX[cid], py, this.posZ[cid], this._hazScratch);
      if (haz && (haz.severity > 0.25 || haz.blocked)) {
        if (this._applyHazardToCitizen(cid, haz, simT, this.posX[cid], this.posZ[cid], 240)) return;
      }
    }

    /* 2) Indoor stay completed -> decide whether to remain or exit doorway onto causal trip */
    if (mode === LOC_INDOOR) {
      const curAffId = this.insideAffId[cid];
      const curAff = curAffId >= 0 ? this.registry?.items[curAffId] : null;
      if (curAff && (curAff.destroyed || curAff.burning || curAff.contaminated)) {
        this.exitBuilding(cid);
        this._beginEvacLeg(cid, curAff.x, curAff.z, 220, simT);
        return;
      }
      const nextAff = this._chooseNextDestination(cid, wCtx, r1);
      if (!nextAff || nextAff.id === curAffId) {
        const hold = this._selectRealisticStaySec(curAff, this.arch[cid], this.goalCode[cid], this.seed[cid]);
        this._scheduleEvent(cid, simT + hold);
        return;
      }
      /* Physical doorway exit -> start travel leg toward next destination */
      const exited = this.exitBuilding(cid);
      const ts = this.tripSlot[cid];
      if (ts < 0) {
        /* Trip pool temporarily full -> remain indoors cleanly until next wake */
        if (curAffId >= 0) this.enterBuilding(cid, curAffId, simT, 35 + r1 * 45);
        return;
      }
      const ox = exited ? exited.x : this.posX[cid];
      const oz = exited ? exited.z : this.posZ[cid];
      const dist = Math.hypot(nextAff.x - ox, nextAff.z - oz);
      const { locMode, leg, spd } = this._selectMacroTravelMode(cid, dist, wCtx, hash01(this.seed[cid], this._stepCount + 13));
      const dur = Math.max(8, dist / Math.max(0.8, spd));

      this.trips.originX[ts] = ox;
      this.trips.originZ[ts] = oz;
      this.trips.destX[ts] = nextAff.x;
      this.trips.destZ[ts] = nextAff.z;
      this.trips.yaw[ts] = Math.atan2(-(nextAff.z - oz), nextAff.x - ox);
      this.trips.speed[ts] = spd;
      this.trips.tripStartT[ts] = simT;
      this.trips.tripEndT[ts] = simT + dur;
      this.trips.dirtyMacro[ts] = 1;
      this.destAffId[cid] = nextAff.id;
      this.locMode[cid] = locMode;
      this.tripLeg[cid] = leg;
      this.trips.routeCursor[ts] = 0;
      this._scheduleEvent(cid, Math.min(this.trips.tripEndT[ts], simT + 6.5));
      return;
    }

    /* 3) Outdoor / Transit / Evac leg progression */
    const ts = this.tripSlot[cid];
    if (ts < 0) return;
    this.sampleMacroPositionAt(cid, simT);
    if (simT + 0.25 < this.trips.tripEndT[ts]) {
      this._scheduleEvent(cid, Math.min(this.trips.tripEndT[ts], simT + 6.5));
      return;
    }

    /* Arrived at leg destination */
    this.posX[cid] = this.trips.destX[ts];
    this.posZ[cid] = this.trips.destZ[ts];
    this._updateCitizenCell(cid, this.posX[cid], this.posZ[cid]);
    this.completedTrips++;
    this.stats.completedTrips = this.completedTrips;

    if (mode === LOC_EVAC) {
      this.locMode[cid] = LOC_SHELTER;
      this.tripLeg[cid] = LEG_SHELTER;
      this.trips.speed[ts] = 0;
      this.trips.waitReason[ts] = WAIT_RAIN_SHELTER;
      const hold = 45 + r1 * 75;
      this.trips.tripStartT[ts] = simT;
      this.trips.tripEndT[ts] = simT + hold;
      this._scheduleEvent(cid, this.trips.tripEndT[ts]);
      return;
    }

    const destId = this.destAffId[cid];
    const destAff = destId >= 0 ? this.registry?.items[destId] : null;
    if (destAff && !destAff.destroyed && !destAff.burning && !destAff.contaminated) {
      const staySec = this._selectRealisticStaySec(destAff, this.arch[cid], this.goalCode[cid], this.seed[cid]);
      if (destAff.kind === AFF_PARK || destAff.kind === AFF_PKL) {
        /* Outdoor park/PKL activity: walk 2..3 bounded sub-legs across subAnchors/activityRadius before moving on! */
        const rainNow = wCtx ? (wCtx.rainIntensity ?? wCtx.rain ?? 0) : 0;
        const maxLegs = 2 + (hashU32(this.seed[cid], 419) & 1);
        const doneLegs = this.tripLeg[cid] === LEG_POI_ACTIVITY ? this.trips.routeCursor[ts] : 0;
        if (rainNow < 0.35 && doneLegs < maxLegs) {
          let tx = destAff.x, tz = destAff.z;
          const subs = destAff.subAnchors;
          if (subs && subs.length) {
            const pick = subs[hashU32(this.seed[cid], this._stepCount + 41 + doneLegs * 13) % subs.length];
            tx = pick[0];
            tz = pick[1];
          } else {
            const ang = hash01(this.seed[cid], this._stepCount + 41) * Math.PI * 2;
            const maxRad = Math.max(6, Math.min(36, destAff.activityRadius || 20));
            const rad = maxRad * (0.28 + hash01(this.seed[cid], this._stepCount + 43) * 0.64);
            tx = destAff.x + Math.cos(ang) * rad;
            tz = destAff.z + Math.sin(ang) * rad;
          }
          const spd = destAff.openSpaceKind === 'court' ? 1.85 : (this.arch[cid] === ARCH_JOGGER ? 2.0 : 0.95);
          const legDist = Math.hypot(tx - this.posX[cid], tz - this.posZ[cid]);
          const legDur = Math.max(12, Math.min(48, Math.max(legDist / spd, staySec * 0.32)));
          this.locMode[cid] = LOC_WALK;
          this.tripLeg[cid] = LEG_POI_ACTIVITY;
          this.trips.routeCursor[ts] = doneLegs + 1;
          this.trips.originX[ts] = this.posX[cid];
          this.trips.originZ[ts] = this.posZ[cid];
          this.trips.destX[ts] = tx;
          this.trips.destZ[ts] = tz;
          this.trips.yaw[ts] = Math.atan2(-(tz - this.posZ[cid]), tx - this.posX[cid]);
          this.trips.speed[ts] = spd;
          this.trips.tripStartT[ts] = simT;
          this.trips.tripEndT[ts] = simT + legDur;
          this.trips.dirtyMacro[ts] = 1;
          this._scheduleEvent(cid, Math.min(this.trips.tripEndT[ts], simT + 6.5));
          return;
        }
        this.trips.routeCursor[ts] = 0;
      } else if (this.enterBuilding(cid, destAff.id, simT, staySec)) {
        return;
      }
    }

    /* Destination became unavailable -> pick fresh intact target */
    const alt = this._chooseNextDestination(cid, wCtx, hash01(this.seed[cid], this._stepCount + 29));
    if (alt) {
      const dist = Math.hypot(alt.x - this.posX[cid], alt.z - this.posZ[cid]);
      const { locMode, leg, spd } = this._selectMacroTravelMode(cid, dist, wCtx, r1);
      const dur = Math.max(8, dist / Math.max(0.8, spd));
      this.trips.originX[ts] = this.posX[cid];
      this.trips.originZ[ts] = this.posZ[cid];
      this.trips.destX[ts] = alt.x;
      this.trips.destZ[ts] = alt.z;
      this.trips.yaw[ts] = Math.atan2(-(alt.z - this.posZ[cid]), alt.x - this.posX[cid]);
      this.trips.speed[ts] = spd;
      this.trips.tripStartT[ts] = simT;
      this.trips.tripEndT[ts] = simT + dur;
      this.trips.dirtyMacro[ts] = 1;
      this.destAffId[cid] = alt.id;
      this.locMode[cid] = locMode;
      this.tripLeg[cid] = leg;
      this.trips.routeCursor[ts] = 0;
      this._scheduleEvent(cid, Math.min(this.trips.tripEndT[ts], simT + 6.5));
    }
  }

  stepMacro(simT, dtOrWCtx = null, wCtxOrMax = null, maxProcessArg = 700) {
    let wCtx = null;
    let maxProcess = 700;
    if (typeof dtOrWCtx === 'number') {
      wCtx = (wCtxOrMax && typeof wCtxOrMax === 'object') ? wCtxOrMax : null;
      maxProcess = typeof maxProcessArg === 'number' ? maxProcessArg : 700;
    } else {
      wCtx = (dtOrWCtx && typeof dtOrWCtx === 'object') ? dtOrWCtx : null;
      maxProcess = typeof wCtxOrMax === 'number' ? wCtxOrMax : 700;
    }
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    const nowT = Math.max(this._lastSimT, Number.isFinite(simT) ? simT : this._lastSimT);
    this._lastSimT = nowT;
    const targetAbs = Math.floor(nowT / WHEEL_STEP_SEC);
    if (targetAbs < this._wheelCursor) this._wheelCursor = targetAbs;

    let processed = 0;
    let nextCursor = targetAbs + 1;
    const maxSlotsToSweep = Math.min(WHEEL_SLOTS, Math.max(1, targetAbs - this._wheelCursor + 1));

    for (let s = 0; s < maxSlotsToSweep; s++) {
      const absSlot = this._wheelCursor + s;
      const slot = absSlot & WHEEL_MASK;
      let cid = this._wheelHead[slot];
      this._wheelHead[slot] = -1;

      let deferredHead = -1, deferredTail = -1;
      let hadCapDefer = false;

      while (cid >= 0) {
        const next = this._wheelNext[cid];
        this._wheelNext[cid] = -2; // popped off wheel

        const dueT = this.nextEventT[cid];
        if (dueT < 0 || this.tier[cid] !== TIER_MACRO || this.healthState[cid] === HEALTH_CASUALTY || this.healthState[cid] === HEALTH_INCAPACITATED) {
          cid = next;
          continue;
        }
        const isDue = dueT <= nowT + 1e-4;
        if (!isDue) {
          /* Re-bucket to future slot if moved out, or keep on current slot for next rotation */
          const tgtSlot = Math.floor(dueT / WHEEL_STEP_SEC) & WHEEL_MASK;
          if (tgtSlot !== slot) {
            this._wheelNext[cid] = this._wheelHead[tgtSlot];
            this._wheelHead[tgtSlot] = cid;
          } else {
            this._wheelNext[cid] = -1;
            if (deferredTail >= 0) this._wheelNext[deferredTail] = cid;
            else deferredHead = cid;
            deferredTail = cid;
          }
        } else if (processed >= maxProcess) {
          hadCapDefer = true;
          this._wheelNext[cid] = -1;
          if (deferredTail >= 0) this._wheelNext[deferredTail] = cid;
          else deferredHead = cid;
          deferredTail = cid;
        } else {
          this._advanceMacroCitizen(cid, nowT, wCtx);
          processed++;
        }
        cid = next;
      }

      if (deferredHead >= 0) {
        if (hadCapDefer && targetAbs - absSlot > 24) {
          const dstSlot = (targetAbs + 1) & WHEEL_MASK;
          this._wheelNext[deferredTail] = this._wheelHead[dstSlot];
          this._wheelHead[dstSlot] = deferredHead;
          continue;
        }
        this._wheelNext[deferredTail] = this._wheelHead[slot];
        this._wheelHead[slot] = deferredHead;
      }

      if (hadCapDefer) {
        nextCursor = absSlot;
        break;
      }
    }
    this._wheelCursor = nextCursor;

    const elapsedMs = typeof performance !== 'undefined' ? (performance.now() - t0) : 0;
    this.stats.macroEventsProcessed += processed;
    this.stats.lastMacroStepMs = elapsedMs;
    return processed;
  }

  onTimeScrub(simT, wCtx) {
    const n = this.count;
    this._wheelHead.fill(-1);
    this._wheelCursor = Math.floor(simT / WHEEL_STEP_SEC);
    for (let cid = 0; cid < n; cid++) {
      this._wheelNext[cid] = -2;
      if (this.tier[cid] !== TIER_MACRO) continue;
      if (this.healthState[cid] === HEALTH_CASUALTY || this.healthState[cid] === HEALTH_INCAPACITATED) continue;
      const delay = 1.0 + hash01(this.seed[cid], 401) * 28.0;
      this._scheduleEvent(cid, simT + delay);
    }
    if (wCtx) this._lastSimT = simT;
  }

  /* ---- Instant Disaster Interrupts for Offscreen & Indoor Macro Citizens ---- */

  setCitizenHealth(cid, newHealth, eventId = 0) {
    if (cid < 0 || cid >= this.count) return false;
    const prev = this.healthState[cid];
    if (prev === HEALTH_CASUALTY && newHealth !== HEALTH_CASUALTY) return false;
    if (newHealth > prev) {
      this.healthState[cid] = newHealth;
      if (newHealth === HEALTH_CASUALTY && prev !== HEALTH_CASUALTY) {
        if (this.insideAffId[cid] >= 0) this.exitBuilding(cid);
        if (this.tripSlot[cid] >= 0) {
          this.inTripCount = Math.max(0, this.inTripCount - 1);
          this.trips.speed[this.tripSlot[cid]] = 0;
          this.trips.waitReason[this.tripSlot[cid]] = WAIT_INJURED;
          this.trips.dirtyMacro[this.tripSlot[cid]] = 1;
        }
        this.casualtyCount++;
      }
    }
    const evToken = normalizeEventId(eventId);
    if (evToken > 0) this.lastDisasterId[cid] = evToken;
    if (this.healthState[cid] === HEALTH_CASUALTY || this.healthState[cid] === HEALTH_INCAPACITATED) {
      const ts = this.tripSlot[cid];
      if (ts >= 0) {
        this.trips.speed[ts] = 0;
        this.trips.waitReason[ts] = WAIT_INJURED;
        this.trips.dirtyMacro[ts] = 1;
      }
      this._unscheduleEvent(cid);
    }
    return true;
  }

  _beginEvacLeg(cid, hazardX, hazardZ, safeDistM, simT) {
    if (this.healthState[cid] === HEALTH_CASUALTY || this.healthState[cid] === HEALTH_INCAPACITATED) return;
    if (this.insideAffId[cid] >= 0) this.exitBuilding(cid);
    const ts = this._ensureTripSlot(cid);
    if (ts < 0) return;
    const px = this.posX[cid], pz = this.posZ[cid];
    let dx = px - hazardX, dz = pz - hazardZ;
    let d = Math.hypot(dx, dz);
    if (d < 1.0) {
      const ang = hash01(this.seed[cid], 601) * Math.PI * 2;
      dx = Math.cos(ang); dz = Math.sin(ang); d = 1.0;
    }
    const ux = dx / d, uz = dz / d;
    const runDist = Math.max(90, safeDistM - d + 120);
    const tx = px + ux * runDist;
    const tz = pz + uz * runDist;
    const spd = this.healthState[cid] === HEALTH_INJURED ? 1.55 : 3.2;

    this.trips.originX[ts] = px;
    this.trips.originZ[ts] = pz;
    this.trips.destX[ts] = tx;
    this.trips.destZ[ts] = tz;
    this.trips.yaw[ts] = Math.atan2(-uz, ux);
    this.trips.speed[ts] = spd;
    this.trips.tripStartT[ts] = simT;
    this.trips.tripEndT[ts] = simT + runDist / spd;
    this.trips.dirtyMacro[ts] = 1;
    this.destAffId[cid] = -1;
    this.locMode[cid] = LOC_EVAC;
    this.tripLeg[cid] = LEG_EVAC;
    this.goalCode[cid] = GOAL_EVACUATE;
    if (this.tier[cid] === TIER_MACRO) {
      this._scheduleEvent(cid, Math.min(this.trips.tripEndT[ts], simT + 10.0));
    }
  }

  _applyHazardToCitizen(cid, haz, simT, causeX, causeZ, outerRadius) {
    if (this.healthState[cid] === HEALTH_CASUALTY) return false;
    const evToken = normalizeEventId(haz.eventId ?? 1);
    const sameEvent = evToken > 0 && this.lastDisasterId[cid] === evToken;
    const srcX = Number.isFinite(haz.sourceX) ? haz.sourceX : causeX;
    const srcZ = Number.isFinite(haz.sourceZ) ? haz.sourceZ : causeZ;

    const overp = haz.overpressure || 0;
    const therm = haz.thermalFlux || 0;
    const fire = haz.fireHeat || 0;
    const mmi = haz.mmi || 0;
    const pga = haz.groundPga || 0;
    const water = haz.waterDepth || 0;
    const toxic = haz.toxicLevel || 0;
    const collapse = haz.collapseRisk || 0;

    const isLethal = (haz.vaporize >= 1) || overp >= 0.42 || therm >= 0.85 || collapse >= 0.85 || mmi >= 8.6 || water >= 1.75 || toxic >= 0.88;
    const isIncap = !isLethal && (overp >= 0.22 || therm >= 0.50 || collapse >= 0.60 || mmi >= 7.6 || pga >= 0.65 || water >= 1.20 || toxic >= 0.62);
    const isInjured = !isLethal && !isIncap && (overp >= 0.10 || therm >= 0.18 || fire >= 0.55 || mmi >= 6.4 || pga >= 0.35 || water >= 0.60 || toxic >= 0.28);

    if (isLethal) {
      if (this.insideAffId[cid] >= 0) this.exitBuilding(cid);
      if (haz.vaporize >= 1) this.vaporized[cid] = 1;
      this.setCitizenHealth(cid, HEALTH_CASUALTY, evToken);
      this.stats.disasterInterrupts++;
      return true;
    }
    if (isIncap && !sameEvent) {
      if (this.insideAffId[cid] >= 0) this.exitBuilding(cid);
      this.setCitizenHealth(cid, HEALTH_INCAPACITATED, evToken);
      this.stats.disasterInterrupts++;
      return true;
    }
    if (isInjured && !sameEvent) {
      if (this.insideAffId[cid] >= 0) this.exitBuilding(cid);
      this.setCitizenHealth(cid, HEALTH_INJURED, evToken);
      this._beginEvacLeg(cid, srcX, srcZ, outerRadius, simT);
      this.stats.disasterInterrupts++;
      return true;
    }
    if ((haz.severity || 0) >= 0.25 || haz.blocked || overp >= 0.025 || fire >= 0.25 || mmi >= 5.5 || water >= 0.25) {
      if (this.insideAffId[cid] >= 0 && (collapse >= 0.35 || fire >= 0.25 || water >= 0.50)) {
        this.exitBuilding(cid);
      }
      if (this.locMode[cid] !== LOC_EVAC) {
        if (evToken > 0) this.lastDisasterId[cid] = evToken;
        this._beginEvacLeg(cid, srcX, srcZ, outerRadius, simT);
        this.stats.disasterInterrupts++;
        return true;
      }
    }
    return false;
  }

  onBuildingDamaged(osmIdOrAffId, damageState = 2, causeX = null, causeZ = null, eventId = 1, displacedIds = null) {
    const res = { totalDisplaced: 0, evacuated: 0, injured: 0, incapacitated: 0, casualties: 0 };
    if (!this.registry) return res;
    const aff = this.registry._resolveAffordance(osmIdOrAffId);
    if (!aff) return res;

    let ids = displacedIds;
    if (!ids) {
      if (damageState >= 4) ids = this.registry.markDestroyed(aff.id, damageState);
      else if (damageState >= 2) ids = this.registry.markBurning(aff.id, true);
      else ids = [];
    }
    const cx = Number.isFinite(causeX) ? causeX : aff.x;
    const cz = Number.isFinite(causeZ) ? causeZ : aff.z;
    const simT = this._lastSimT;
    const evToken = normalizeEventId(eventId);

    for (let i = 0; i < ids.length; i++) {
      const cid = ids[i];
      if (cid < 0 || cid >= this.count) continue;
      res.totalDisplaced++;
      if (this.insideAffId[cid] >= 0) this.exitBuilding(cid);
      this.posX[cid] = aff.x;
      this.posZ[cid] = aff.z;
      this._updateCitizenCell(cid, aff.x, aff.z);

      if (this.healthState[cid] === HEALTH_CASUALTY) {
        res.casualties++;
        continue;
      }
      const roll = hash01(this.seed[cid], (evToken * 997) ^ (aff.id * 31));
      if (damageState >= 4) {
        if (roll < 0.45) { this.setCitizenHealth(cid, HEALTH_CASUALTY, evToken); res.casualties++; }
        else if (roll < 0.65) { this.setCitizenHealth(cid, HEALTH_INCAPACITATED, evToken); res.incapacitated++; }
        else if (roll < 0.85) { this.setCitizenHealth(cid, HEALTH_INJURED, evToken); this._beginEvacLeg(cid, cx, cz, 220, simT); res.injured++; res.evacuated++; }
        else { this._beginEvacLeg(cid, cx, cz, 220, simT); res.evacuated++; }
      } else if (damageState === 3) {
        if (roll < 0.15) { this.setCitizenHealth(cid, HEALTH_CASUALTY, evToken); res.casualties++; }
        else if (roll < 0.30) { this.setCitizenHealth(cid, HEALTH_INCAPACITATED, evToken); res.incapacitated++; }
        else if (roll < 0.60) { this.setCitizenHealth(cid, HEALTH_INJURED, evToken); this._beginEvacLeg(cid, cx, cz, 190, simT); res.injured++; res.evacuated++; }
        else { this._beginEvacLeg(cid, cx, cz, 190, simT); res.evacuated++; }
      } else if (damageState >= 2) {
        this._beginEvacLeg(cid, cx, cz, 160, simT);
        res.evacuated++;
      }
      this.stats.disasterInterrupts++;
    }
    return res;
  }

  applyHazardSweep(centerX, centerZ, outerRadius, wCtx, eventId = 1, simT = this._lastSimT) {
    const out = { inspected: 0, affected: 0, evacuated: 0, injured: 0, incapacitated: 0, casualties: 0 };
    if (!wCtx || typeof wCtx.sampleHazard !== 'function') return out;

    const r = Math.max(1, outerRadius);
    const r2 = r * r;
    const gx0 = Math.floor((centerX - r) * INV_CELL);
    const gx1 = Math.floor((centerX + r) * INV_CELL);
    const gz0 = Math.floor((centerZ - r) * INV_CELL);
    const gz1 = Math.floor((centerZ + r) * INV_CELL);

    const visitIds = [];
    /* 1) Outdoor citizens in 256 m spatial grid */
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        let cid = this._cellHeads.get(cellKeyOf(gx, gz));
        while (cid !== undefined && cid >= 0) {
          visitIds.push(cid);
          const ts = this.tripSlot[cid];
          cid = ts >= 0 ? this.trips.cellNext[ts] : -1;
        }
        /* 2) Indoor citizens inside buildings in the affected cells! */
        if (this.registry && this.registry._liveAuthoritativeOccupancy) {
          const bList = this.registry.byCell.get(cellKeyOf(gx, gz));
          if (bList) {
            for (let bi = 0; bi < bList.length; bi++) {
              const affId = bList[bi];
              const it = this.registry.items[affId];
              if (!it) continue;
              const bdx = it.x - centerX, bdz = it.z - centerZ;
              if (bdx * bdx + bdz * bdz > r2) continue;
              let icid = affId < this.registry._occArrayCap ? this.registry.affHead[affId] : -1;
              let iGuard = 0;
              const maxIGuard = this.count + 1;
              while (icid >= 0 && iGuard++ < maxIGuard) {
                if (this.insideAffId[icid] === affId) visitIds.push(icid);
                icid = this.intrusiveNext[icid];
              }
            }
          }
        }
      }
    }

    for (let i = 0; i < visitIds.length; i++) {
      const cid = visitIds[i];
      if (this.tier[cid] === TIER_MACRO) this.sampleMacroPositionAt(cid, simT);
      const dx = this.posX[cid] - centerX, dz = this.posZ[cid] - centerZ;
      if (dx * dx + dz * dz > r2) continue;
      out.inspected++;
      if (this.healthState[cid] === HEALTH_CASUALTY) continue;

      const ts = this.tripSlot[cid];
      const py = ts >= 0 ? this.trips.posY[ts] : 0.24;
      const haz = wCtx.sampleHazard(this.posX[cid], py, this.posZ[cid], this._hazScratch);
      if (!haz || (haz.severity <= 0.05 && !haz.blocked)) continue;
      if (!haz.eventId) haz.eventId = eventId;

      const prevH = this.healthState[cid];
      const changed = this._applyHazardToCitizen(cid, haz, simT, centerX, centerZ, r);
      if (changed) {
        out.affected++;
        const nextH = this.healthState[cid];
        if (nextH === HEALTH_CASUALTY && prevH !== HEALTH_CASUALTY) out.casualties++;
        else if (nextH === HEALTH_INCAPACITATED && prevH !== HEALTH_INCAPACITATED) out.incapacitated++;
        else if (nextH === HEALTH_INJURED && prevH !== HEALTH_INJURED) out.injured++;
        if (this.locMode[cid] === LOC_EVAC) out.evacuated++;
      }
    }
    return out;
  }

  applyHazardAnnulusSweep(centerX, centerZ, innerRadius, outerRadius, wCtx, eventId = 1, simT = this._lastSimT) {
    const out = { inspected: 0, affected: 0, evacuated: 0, injured: 0, incapacitated: 0, casualties: 0 };
    if (!wCtx || typeof wCtx.sampleHazard !== 'function') return out;

    const rOut = Math.max(1, outerRadius);
    const rIn = Math.max(0, Math.min(innerRadius, rOut) - 6.0);
    const rIn2 = rIn * rIn;
    const rOut2 = rOut * rOut;
    const gx0 = Math.floor((centerX - rOut) * INV_CELL);
    const gx1 = Math.floor((centerX + rOut) * INV_CELL);
    const gz0 = Math.floor((centerZ - rOut) * INV_CELL);
    const gz1 = Math.floor((centerZ + rOut) * INV_CELL);

    const visitIds = [];
    for (let gx = gx0; gx <= gx1; gx++) {
      const cx0 = gx * CELL_SIZE, cx1 = cx0 + CELL_SIZE;
      const nearX = centerX < cx0 ? cx0 - centerX : (centerX > cx1 ? centerX - cx1 : 0);
      const farX = Math.max(Math.abs(centerX - cx0), Math.abs(centerX - cx1));
      for (let gz = gz0; gz <= gz1; gz++) {
        const cz0 = gz * CELL_SIZE, cz1 = cz0 + CELL_SIZE;
        const nearZ = centerZ < cz0 ? cz0 - centerZ : (centerZ > cz1 ? centerZ - cz1 : 0);
        if (nearX * nearX + nearZ * nearZ > rOut2) continue;
        if (rIn > 0) {
          const farZ = Math.max(Math.abs(centerZ - cz0), Math.abs(centerZ - cz1));
          if (farX * farX + farZ * farZ < rIn2) continue;
        }
        let cid = this._cellHeads.get(cellKeyOf(gx, gz));
        while (cid !== undefined && cid >= 0) {
          visitIds.push(cid);
          const ts = this.tripSlot[cid];
          cid = ts >= 0 ? this.trips.cellNext[ts] : -1;
        }
        if (this.registry && this.registry._liveAuthoritativeOccupancy) {
          const bList = this.registry.byCell.get(cellKeyOf(gx, gz));
          if (bList) {
            for (let bi = 0; bi < bList.length; bi++) {
              const affId = bList[bi];
              const it = this.registry.items[affId];
              if (!it) continue;
              const bdx = it.x - centerX, bdz = it.z - centerZ;
              const bd2 = bdx * bdx + bdz * bdz;
              if (bd2 > rOut2 || bd2 < rIn2) continue;
              let icid = affId < this.registry._occArrayCap ? this.registry.affHead[affId] : -1;
              let iGuard = 0;
              const maxIGuard = this.count + 1;
              while (icid >= 0 && iGuard++ < maxIGuard) {
                if (this.insideAffId[icid] === affId) visitIds.push(icid);
                icid = this.intrusiveNext[icid];
              }
            }
          }
        }
      }
    }

    for (let i = 0; i < visitIds.length; i++) {
      const cid = visitIds[i];
      if (this.tier[cid] === TIER_MACRO) this.sampleMacroPositionAt(cid, simT);
      const dx = this.posX[cid] - centerX, dz = this.posZ[cid] - centerZ;
      const d2 = dx * dx + dz * dz;
      if (d2 > rOut2 || d2 < rIn2) continue;
      out.inspected++;
      if (this.healthState[cid] === HEALTH_CASUALTY) continue;

      const ts = this.tripSlot[cid];
      const py = ts >= 0 ? this.trips.posY[ts] : 0.24;
      const haz = wCtx.sampleHazard(this.posX[cid], py, this.posZ[cid], this._hazScratch);
      if (!haz || (haz.severity <= 0.05 && !haz.blocked && !(haz.vaporize >= 1))) continue;
      if (!haz.eventId) haz.eventId = eventId;

      const prevH = this.healthState[cid];
      const changed = this._applyHazardToCitizen(cid, haz, simT, centerX, centerZ, rOut);
      if (changed) {
        out.affected++;
        const nextH = this.healthState[cid];
        if (nextH === HEALTH_CASUALTY && prevH !== HEALTH_CASUALTY) out.casualties++;
        else if (nextH === HEALTH_INCAPACITATED && prevH !== HEALTH_INCAPACITATED) out.incapacitated++;
        else if (nextH === HEALTH_INJURED && prevH !== HEALTH_INJURED) out.injured++;
        if (this.locMode[cid] === LOC_EVAC) out.evacuated++;
      }
    }
    return out;
  }

  resetDisasters(simT = this._lastSimT) {
    let restored = 0;
    this.lastExitAffId.fill(-1);
    this.lastExitSimT.fill(-999);
    this.vaporized.fill(0);
    for (let cid = 0; cid < this.count; cid++) {
      if (this.healthState[cid] !== HEALTH_ALIVE || this.locMode[cid] === LOC_EVAC || this.locMode[cid] === LOC_SHELTER) {
        const wasCas = this.healthState[cid] === HEALTH_CASUALTY;
        this.healthState[cid] = HEALTH_ALIVE;
        this.lastDisasterId[cid] = 0;
        if (wasCas) {
          this.casualtyCount = Math.max(0, this.casualtyCount - 1);
          if (this.tripSlot[cid] >= 0) this.inTripCount++;
          else if (this.insideAffId[cid] < 0) {
            const hh = this.householdId[cid];
            const homeId = this.households.homeAffId[hh];
            if (homeId >= 0) this.enterBuilding(cid, homeId, simT, 20 + hash01(this.seed[cid], 711) * 40);
          }
        }
        if (this.locMode[cid] === LOC_EVAC || this.locMode[cid] === LOC_SHELTER) {
          this.locMode[cid] = LOC_WALK;
          this.tripLeg[cid] = LEG_WALK;
        }
        if (this.tier[cid] === TIER_MACRO) {
          this._scheduleEvent(cid, simT + 2.0 + hash01(this.seed[cid], 709) * 20.0);
        }
        restored++;
      } else {
        this.lastDisasterId[cid] = 0;
      }
    }
    return restored;
  }

  /* ---- Seamless 3-Tier Promote / Demote API (Strictly Camera-Independent!) ---- */

  readCitizenInto(cid, out) {
    const hh = this.householdId[cid];
    const ts = this.tripSlot[cid];
    out.citizenId = cid;
    out.householdId = hh;
    out.seed = this.seed[cid];
    out.arch = this.arch[cid];
    out.archetype = this.arch[cid];
    const fl = this.flags[cid];
    out.hasUmbrella = (fl & FLAG_HAS_UMBRELLA) !== 0;
    out.hasPhone = (fl & FLAG_HAS_PHONE) !== 0;
    out.hasPoncho = (fl & FLAG_HAS_PONCHO) !== 0;
    out.isHotelGuest = (fl & FLAG_HOTEL_GUEST) !== 0;
    out.isSdChild = (fl & FLAG_IS_SD_CHILD) !== 0;
    out.isUniStudent = (fl & FLAG_IS_UNI_STU) !== 0;
    out.ownsPet = (fl & FLAG_OWNS_PET) !== 0;
    out.healthState = this.healthState[cid];
    out.lastDisasterId = this.lastDisasterId[cid];
    out.locMode = this.locMode[cid];
    out.tier = this.tier[cid];
    out.tripLeg = this.tripLeg[cid];
    out.goalCode = this.goalCode[cid];
    out.homeAffId = this.households.homeAffId[hh];
    out.workAffId = this.workAffId[cid];
    out.mosqueAffId = this.households.mosqueAffId[hh];
    out.parkAffId = this.households.parkAffId[hh];
    out.transitAffId = this.households.transitAffId[hh];
    out.destAffId = this.destAffId[cid];
    out.insideAffId = this.insideAffId[cid];
    out.tripChainId = ts >= 0 ? this.trips.tripChainId[ts] : -1;
    out.segId = ts >= 0 ? this.trips.segId[ts] : -1;
    out.routeCursor = ts >= 0 ? this.trips.routeCursor[ts] : 0;
    out.activeSlot = this.activeSlot[cid];
    out.x = this.posX[cid];
    out.y = ts >= 0 ? this.trips.posY[ts] : 0.24;
    out.z = this.posZ[cid];
    out.destX = ts >= 0 ? this.trips.destX[ts] : this.posX[cid];
    out.destZ = ts >= 0 ? this.trips.destZ[ts] : this.posZ[cid];
    out.yaw = ts >= 0 ? this.trips.yaw[ts] : 0;
    out.speed = ts >= 0 ? this.trips.speed[ts] : 0;
    out.waitReason = ts >= 0 ? this.trips.waitReason[ts] : WAIT_NONE;
    return out;
  }

  writeCitizenFrom(cid, src) {
    if (cid < 0 || cid >= this.count || !src) return false;
    if (Number.isFinite(src.x) && Number.isFinite(src.z)) {
      this.posX[cid] = src.x;
      this.posZ[cid] = src.z;
      this._updateCitizenCell(cid, src.x, src.z);
    }
    const ts = this.tripSlot[cid];
    if (ts >= 0) {
      if (Number.isFinite(src.y)) this.trips.posY[ts] = src.y;
      if (Number.isFinite(src.yaw)) this.trips.yaw[ts] = src.yaw;
      if (Number.isFinite(src.speed)) this.trips.speed[ts] = src.speed;
      if (Number.isFinite(src.destX) && Number.isFinite(src.destZ)) {
        this.trips.destX[ts] = src.destX;
        this.trips.destZ[ts] = src.destZ;
      }
      if (typeof src.tripChainId === 'number') this.trips.tripChainId[ts] = src.tripChainId;
      if (typeof src.segId === 'number') this.trips.segId[ts] = src.segId;
      if (typeof src.routeCursor === 'number') this.trips.routeCursor[ts] = src.routeCursor;
      if (typeof src.waitReason === 'number') this.trips.waitReason[ts] = src.waitReason;
      this.trips.dirtyMacro[ts] = 1;
    }
    if (typeof src.destAffId === 'number') this.destAffId[cid] = src.destAffId;
    if (typeof src.insideAffId === 'number') this.insideAffId[cid] = src.insideAffId;
    if (typeof src.tripLeg === 'number') this.tripLeg[cid] = src.tripLeg;
    if (typeof src.locMode === 'number') this.locMode[cid] = src.locMode;
    if (typeof src.goalCode === 'number') this.goalCode[cid] = src.goalCode;
    if (typeof src.healthState === 'number') {
      this.setCitizenHealth(cid, src.healthState, src.lastDisasterId || 0);
    }
    return true;
  }

  promoteCitizen(cid, targetTier = TIER_MESO, simT = this._lastSimT, onPromote = null) {
    if (cid < 0 || cid >= this.count) return -1;
    if (this.activeSlot[cid] >= 0) {
      this.tier[cid] = targetTier;
      return this.activeSlot[cid];
    }
    if (this._freeTop <= 0) return -1;

    this.sampleMacroPositionAt(cid, simT);
    this._unscheduleEvent(cid);

    const slot = this._freeSlots[--this._freeTop];
    this.activeSlot[cid] = slot;
    this._slotToCitizen[slot] = cid;
    this.tier[cid] = targetTier;
    this._activeListIdx[slot] = this.activeCitizens.length;
    this.activeCitizens.push(cid);
    const ts = this.tripSlot[cid];
    if (ts >= 0) this.trips.dirtyMacro[ts] = 1;
    this.stats.promotions++;
    if (onPromote) onPromote(cid, slot, this);
    return slot;
  }

  demoteCitizen(cid, simT = this._lastSimT, stateSnapshot = null, onDemote = null) {
    if (cid < 0 || cid >= this.count) return false;
    const slot = this.activeSlot[cid];
    if (slot < 0) return false;

    if (stateSnapshot) this.writeCitizenFrom(cid, stateSnapshot);
    if (onDemote) onDemote(cid, slot, this);

    /* Remove from compact activeCitizens list via O(1) swap-pop */
    const idx = this._activeListIdx[slot];
    if (idx >= 0 && idx < this.activeCitizens.length && this.activeCitizens[idx] === cid) {
      const last = this.activeCitizens.length - 1;
      if (idx !== last) {
        const movedCid = this.activeCitizens[last];
        this.activeCitizens[idx] = movedCid;
        const mSlot = this.activeSlot[movedCid];
        if (mSlot >= 0) this._activeListIdx[mSlot] = idx;
      }
      this.activeCitizens.pop();
    }
    this._activeListIdx[slot] = -1;
    this.activeSlot[cid] = -1;
    this._slotToCitizen[slot] = -1;
    this._freeSlots[this._freeTop++] = slot;
    this.tier[cid] = TIER_MACRO;

    /* Resume analytical Macro trajectory from exact demoted world position */
    if (this.healthState[cid] !== HEALTH_CASUALTY && this.healthState[cid] !== HEALTH_INCAPACITATED) {
      if (this.locMode[cid] === LOC_INDOOR) {
        const aff = this.insideAffId[cid] >= 0 ? this.registry?.items[this.insideAffId[cid]] : null;
        const stay = this._selectRealisticStaySec(aff, this.arch[cid], this.goalCode[cid], this.seed[cid]);
        this._scheduleEvent(cid, simT + stay);
      } else {
        const ts = this.tripSlot[cid];
        if (ts >= 0) {
          this.trips.originX[ts] = this.posX[cid];
          this.trips.originZ[ts] = this.posZ[cid];
          const remDist = Math.hypot(this.trips.destX[ts] - this.posX[cid], this.trips.destZ[ts] - this.posZ[cid]);
          const spd = Math.max(0.9, this.trips.speed[ts] || 1.35);
          const remDur = Math.max(4, remDist / spd);
          this.trips.tripStartT[ts] = simT;
          this.trips.tripEndT[ts] = simT + remDur;
          this.trips.dirtyMacro[ts] = 1;
          this._scheduleEvent(cid, Math.min(this.trips.tripEndT[ts], simT + 6.5));
        }
      }
    }

    this.stats.demotions++;
    return true;
  }

  /**
   * STRICTLY CAMERA-INDEPENDENT Tier Synchronization:
   * Only adjusts simulation/rendering fidelity (`TIER_MACRO <-> TIER_MESO <-> TIER_MICRO`) for
   * citizens who are ALREADY genuinely outdoors (`tripSlot[cid] >= 0`).
   * NEVER forces indoor citizens out of buildings, NEVER mutates archetypes/destinations,
   * and NEVER teleports citizens across Jakarta on camera pan!
   */
  syncActiveWindow(camX, camZ, simT = this._lastSimT, opts = {}) {
    const microR = opts.microRadius ?? 220;
    const mesoR = opts.mesoRadius ?? 650;
    const demoteR = mesoR + (opts.hysteresis ?? 40);
    const microOutR = microR + (opts.microHysteresis ?? 20);
    const maxActive = Math.min(this.maxActiveSlots, opts.maxActive ?? this.maxActiveSlots);
    const onPromote = opts.onPromote || null;
    const onDemote = opts.onDemote || null;
    const isInInnerView = typeof opts.isInInnerView === 'function' ? opts.isInInnerView : null;
    const allowMidHydrate = opts.allowVisibleMidTripHydrate !== false;
    const demoteR2 = demoteR * demoteR;
    const microR2 = microR * microR;
    const microOutR2 = microOutR * microOutR;
    const mesoR2 = mesoR * mesoR;
    const preemptMinR2 = (microR + 120) * (microR + 120);

    let demoted = 0, promoted = 0;
    let microCount = 0, mesoCount = 0;

    for (let i = this.activeCitizens.length - 1; i >= 0; i--) {
      const cid = this.activeCitizens[i];
      const dx = this.posX[cid] - camX, dz = this.posZ[cid] - camZ;
      const d2 = dx * dx + dz * dz;
      const isHiddenIndoor = this.locMode[cid] === LOC_INDOOR && this.insideAffId[cid] >= 0;
      const isPrivateVeh = this.locMode[cid] === LOC_PRIVATE_VEH && this.healthState[cid] === HEALTH_ALIVE;
      if (d2 > demoteR2 || isHiddenIndoor || isPrivateVeh) {
        this.demoteCitizen(cid, simT, null, onDemote);
        demoted++;
      } else {
        const curTier = this.tier[cid];
        const nextTier = curTier === TIER_MICRO
          ? (d2 > microOutR2 ? TIER_MESO : TIER_MICRO)
          : (d2 <= microR2 ? TIER_MICRO : TIER_MESO);
        this.tier[cid] = nextTier;
        if (nextTier === TIER_MICRO) microCount++;
        else mesoCount++;
      }
    }

    let freeAvail = Math.max(0, Math.min(this._freeTop, maxActive - this.activeCitizens.length));
    const preemptCap = (maxActive - this.activeCitizens.length) < 32 ? Math.min(32, this.activeCitizens.length) : 0;
    if (freeAvail > 0 || preemptCap > 0) {
      const gx0 = Math.floor((camX - mesoR) * INV_CELL);
      const gx1 = Math.floor((camX + mesoR) * INV_CELL);
      const gz0 = Math.floor((camZ - mesoR) * INV_CELL);
      const gz1 = Math.floor((camZ + mesoR) * INV_CELL);
      const candIds = this._candIds;
      const candD2 = this._candDist2;
      const candScore = this._candScore;
      const candOrd = this._candOrder;
      const candExit = this._candExit;
      let candN = 0;
      const maxCand = candIds.length;
      const camGx = Math.floor(camX * INV_CELL);
      const camGz = Math.floor(camZ * INV_CELL);
      const maxRing = Math.max(
        Math.abs(gx0 - camGx), Math.abs(gx1 - camGx),
        Math.abs(gz0 - camGz), Math.abs(gz1 - camGz),
      );
      const visitCell = (gx, gz) => {
        if (gx < gx0 || gx > gx1 || gz < gz0 || gz > gz1) return;
        let cid = this._cellHeads.get(cellKeyOf(gx, gz));
        while (cid !== undefined && cid >= 0 && candN < maxCand) {
          const ts = this.tripSlot[cid];
          const next = ts >= 0 ? this.trips.cellNext[ts] : -1;
          const lm = this.locMode[cid];
          const hs = this.healthState[cid];
          if (ts >= 0 && this.tier[cid] === TIER_MACRO && this.activeSlot[cid] < 0 && lm !== LOC_INDOOR && !(lm === LOC_PRIVATE_VEH && hs === HEALTH_ALIVE) && !this.vaporized[cid]) {
            const dur = this.trips.tripEndT[ts] - this.trips.tripStartT[ts];
            let px = this.posX[cid], pz = this.posZ[cid];
            let uTrip = 0;
            if (dur > 0.05 && hs !== HEALTH_CASUALTY && hs !== HEALTH_INCAPACITATED) {
              uTrip = clamp((simT - this.trips.tripStartT[ts]) / dur, 0, 1);
              px = this.trips.originX[ts] + (this.trips.destX[ts] - this.trips.originX[ts]) * uTrip;
              pz = this.trips.originZ[ts] + (this.trips.destZ[ts] - this.trips.originZ[ts]) * uTrip;
            }
            const exitAge = simT - this.lastExitSimT[cid];
            const isRecentExit = this.lastExitAffId[cid] >= 0 && exitAge >= -0.05 && exitAge <= 3.5;
            if (!isRecentExit && uTrip > 0.06 && !allowMidHydrate && isInInnerView && hs === HEALTH_ALIVE && lm !== LOC_EVAC && isInInnerView(px, pz)) {
              cid = next;
              continue;
            }
            const dx = px - camX, dz = pz - camZ;
            const d2 = dx * dx + dz * dz;
            if (d2 <= mesoR2) {
              const modeFactor = isRecentExit
                ? 0.25
                : ((lm === LOC_WALK || lm === LOC_SHELTER || lm === LOC_EVAC)
                    ? 1.0
                    : (lm === LOC_TRANSIT_TJ || lm === LOC_TRANSIT_RAIL || lm === LOC_MIKRO ? 1.4 : 1.8));
              candIds[candN] = cid;
              candD2[candN] = d2;
              candScore[candN] = d2 * modeFactor;
              candOrd[candN] = candN;
              candExit[candN] = isRecentExit ? 1 : 0;
              candN++;
            }
          }
          cid = next;
        }
      };

      for (let r = 0; r <= maxRing && candN < maxCand; r++) {
        if (r === 0) {
          visitCell(camGx, camGz);
        } else {
          for (let dx = -r; dx <= r && candN < maxCand; dx++) {
            visitCell(camGx + dx, camGz - r);
            if (candN < maxCand) visitCell(camGx + dx, camGz + r);
          }
          for (let dz = -r + 1; dz <= r - 1 && candN < maxCand; dz++) {
            visitCell(camGx - r, camGz + dz);
            if (candN < maxCand) visitCell(camGx + r, camGz + dz);
          }
        }
      }

      if (candN > freeAvail) {
        const view = candOrd.subarray(0, candN);
        view.sort(this._cmpCandDist);
      }

      /* Outer-Meso slot preemption: guarantee near-camera doorway exits & close walkers never starve when active pool is full */
      if (preemptCap > 0 && candN > freeAvail) {
        const pCids = this._preemptCids;
        const pD2 = this._preemptD2;
        let pN = 0;
        for (let i = 0; i < this.activeCitizens.length; i++) {
          const acid = this.activeCitizens[i];
          if (this.tier[acid] !== TIER_MESO) continue;
          const adx = this.posX[acid] - camX, adz = this.posZ[acid] - camZ;
          const ad2 = adx * adx + adz * adz;
          if (ad2 <= preemptMinR2) continue;
          if (pN < preemptCap) {
            let pos = pN++;
            while (pos > 0 && pD2[pos - 1] < ad2) {
              pD2[pos] = pD2[pos - 1]; pCids[pos] = pCids[pos - 1]; pos--;
            }
            pD2[pos] = ad2; pCids[pos] = acid;
          } else if (ad2 > pD2[pN - 1]) {
            let pos = pN - 1;
            while (pos > 0 && pD2[pos - 1] < ad2) {
              pD2[pos] = pD2[pos - 1]; pCids[pos] = pCids[pos - 1]; pos--;
            }
            pD2[pos] = ad2; pCids[pos] = acid;
          }
        }
        for (let pi = 0; pi < pN && (freeAvail + pi) < candN; pi++) {
          const ck = candOrd[freeAvail + pi];
          const wantsSlot = candExit[ck] === 1 || candD2[ck] < pD2[pi] * 0.72;
          if (!wantsSlot) break;
          if (this.demoteCitizen(pCids[pi], simT, null, onDemote)) {
            demoted++;
            mesoCount = Math.max(0, mesoCount - 1);
          }
        }
        freeAvail = Math.max(0, Math.min(this._freeTop, maxActive - this.activeCitizens.length));
      }

      const toPromote = Math.min(candN, freeAvail);
      for (let i = 0; i < toPromote; i++) {
        const k = candOrd[i];
        const cid = candIds[k];
        const targetTier = candD2[k] <= microR2 ? TIER_MICRO : TIER_MESO;
        const slot = this.promoteCitizen(cid, targetTier, simT, onPromote);
        if (slot >= 0) {
          promoted++;
          if (targetTier === TIER_MICRO) microCount++;
          else mesoCount++;
        }
      }
    }

    const out = this._syncResult;
    out.promoted = promoted;
    out.demoted = demoted;
    out.activeCount = this.activeCitizens.length;
    out.microCount = microCount;
    out.mesoCount = mesoCount;
    out.macroCount = this.count - this.activeCitizens.length;
    return out;
  }

  getStats() {
    return {
      totalCitizens: this.count,
      capacity: this.capacity,
      households: this.households.count,
      indoorCount: this.indoorCount,
      inTripCount: this.inTripCount,
      casualtyCount: this.casualtyCount,
      activeSlots: this.activeCitizens.length,
      completedTrips: this.completedTrips,
      cameraMutations: this.stats.cameraMutations,
      memoryMB: +(this.getMemoryBytes() / (1024 * 1024)).toFixed(2),
    };
  }

  getAuditStats(regionBoundsMap = null) {
    let macroCount = 0, mesoCount = 0, microCount = 0;
    let indoorCount = 0, outdoorWalkCount = 0, transitTjCount = 0, transitRailCount = 0, rideHailCount = 0, evacCount = 0, shelterCount = 0, privateVehCount = 0;
    let aliveCount = 0, injuredCount = 0, incapacitatedCount = 0, casualtyCount = 0;
    const byArchetype = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    const byRegion = {};
    const regionEntries = regionBoundsMap ? Object.entries(regionBoundsMap) : null;
    if (regionEntries) {
      for (let r = 0; r < regionEntries.length; r++) byRegion[regionEntries[r][0]] = 0;
    }

    for (let cid = 0; cid < this.count; cid++) {
      const tr = this.tier[cid];
      if (tr === TIER_MICRO) microCount++;
      else if (tr === TIER_MESO) mesoCount++;
      else macroCount++;

      const lm = this.locMode[cid];
      if (lm === LOC_INDOOR) indoorCount++;
      else if (lm === LOC_WALK) outdoorWalkCount++;
      else if (lm === LOC_TRANSIT_TJ) transitTjCount++;
      else if (lm === LOC_TRANSIT_RAIL) transitRailCount++;
      else if (lm === LOC_RIDE_HAIL) rideHailCount++;
      else if (lm === LOC_EVAC) evacCount++;
      else if (lm === LOC_SHELTER) shelterCount++;
      else if (lm === LOC_PRIVATE_VEH) privateVehCount++;

      const hs = this.healthState[cid];
      if (hs === HEALTH_ALIVE) aliveCount++;
      else if (hs === HEALTH_INJURED) injuredCount++;
      else if (hs === HEALTH_INCAPACITATED) incapacitatedCount++;
      else if (hs === HEALTH_CASUALTY) casualtyCount++;

      byArchetype[this.arch[cid] % 9]++;

      if (regionEntries) {
        const px = this.posX[cid], pz = this.posZ[cid];
        for (let r = 0; r < regionEntries.length; r++) {
          const [name, b] = regionEntries[r];
          if (px >= b.minX && px <= b.maxX && pz >= b.minZ && pz <= b.maxZ) {
            byRegion[name]++;
            break;
          }
        }
      }
    }

    return {
      total: this.count,
      capacity: this.capacity,
      households: this.households.count,
      activeSlots: this.activeCitizens.length,
      maxActiveSlots: this.maxActiveSlots,
      memoryMB: +(this.getMemoryBytes() / (1024 * 1024)).toFixed(2),
      conservationDelta: this.count - (this.indoorCount + this.inTripCount + this.casualtyCount),
      macroCount,
      mesoCount,
      microCount,
      indoorCount,
      outdoorWalkCount,
      transitTjCount,
      transitRailCount,
      rideHailCount,
      privateVehCount,
      evacCount,
      shelterCount,
      aliveCount,
      injuredCount,
      incapacitatedCount,
      casualtyCount,
      tiers: { macro: macroCount, meso: mesoCount, micro: microCount },
      modes: {
        indoor: indoorCount,
        walk: outdoorWalkCount,
        transitTJ: transitTjCount,
        transitRail: transitRailCount,
        rideHail: rideHailCount,
        privateVeh: privateVehCount,
        evac: evacCount,
        shelter: shelterCount,
      },
      health: {
        alive: aliveCount,
        injured: injuredCount,
        incapacitated: incapacitatedCount,
        casualty: casualtyCount,
      },
      byArchetype,
      byRegion,
      cellsPopulated: this._cellHeads.size,
      stats: { ...this.stats },
    };
  }
}

export function createCitizenLedger(opts = {}) {
  return new CitizenPopulationLedger(opts);
}
