// Authoritative FootContact dispatcher for Alien Incursion tripods.
// One planted foot = one physical event fanned out to every shared responder
// in a fixed order. Footprint geometry is a tri-lobe claw pad oriented by yaw,
// so damage follows the actual contact shape, never a generic circle.

const LOBES = 3;

// Signed membership of a world point inside the tri-lobe pad (<= 0 inside).
export function padDistance(contact, x, z) {
  const dx = x - contact.x, dz = z - contact.z;
  const r = Math.hypot(dx, dz);
  const R = contact.padR;
  if (r < 1e-6) return -R;
  const a = Math.atan2(dz, dx) - (contact.yaw || 0);
  // Three claw lobes reach 1.0 R, the webbing between them only 0.62 R.
  const lobe = 0.62 + 0.38 * Math.pow(Math.abs(Math.cos(a * LOBES * 0.5)), 1.6);
  return r - R * lobe;
}

function rectInsidePad(contact, b) {
  // Sample the building footprint against the pad: corners, edge midpoints, centre.
  const xs = [b.x0, (b.x0 + b.x1) * 0.5, b.x1];
  const zs = [b.z0, (b.z0 + b.z1) * 0.5, b.z1];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    if (padDistance(contact, xs[i], zs[j]) <= 0) return true;
  }
  // Pad centre inside a large footprint (foot lands on a podium roof).
  return contact.x >= b.x0 && contact.x <= b.x1 && contact.z >= b.z0 && contact.z <= b.z1;
}

export function surfaceMaterial(ctx, sim, x, z, roofEntity) {
  if (roofEntity) return 'roof';
  if (sim.terrain?.waterAt?.(x, z) || sim.terrain?.containedWaterAt?.(x, z)) return 'water';
  for (const b of ctx.fountainBasins || []) {
    if (x >= b.x0 - 2 && x <= b.x1 + 2 && z >= b.z0 - 2 && z <= b.z1 + 2) return 'water';
  }
  if (ctx.roadIntel?.isOnGroundCarriageway?.(x, z, 1)) return 'asphalt';
  return 'soil';
}

/**
 * Resolve the entities under the pad and broadcast the contact.
 * Returns the filled contact (crushed ids + crushedPos) for audio/fluid/tests.
 */
export function dispatchFootContact(ctx, sim, contact, opts = {}) {
  const crushed = contact.crushed || (contact.crushed = []);
  const crushedPos = contact.crushedPos || (contact.crushedPos = []);
  crushed.length = 0;
  crushedPos.length = 0;
  if (sim.inside && !sim.inside(contact.x, contact.z)) return contact;
  const R = contact.padR;
  const crushR = Math.max(R * 1.75, (contact.H || 200) * 0.068);
  const crushContact = crushR > R ? { ...contact, padR: crushR } : contact;
  const crushH = contact.crushH ?? Infinity;
  const candidates = sim.query ? sim.query(contact.x, contact.z, crushR * 1.15) : [];
  for (const b of candidates) {
    const rec = sim.ledger?.entities?.get(b.id);
    if (rec?.state >= 4) continue;
    const h = (rec?.cutY ?? b.y1) - b.y0;
    if (h > crushH) continue;
    if (!rectInsidePad(crushContact, b)) continue;
    crushed.push(b.id);
    crushedPos.push({ x: b.x, z: b.z, h, id: b.id });
  }

  const base = {
    seed: (contact.seed ^ Math.imul(contact.leg + 1, 0x9e3779b1) ^ Math.round(contact.time * 60)) >>> 0,
    time: sim.time,
    x: contact.x, y: contact.y, z: contact.z,
    vx: 0, vy: Math.min(-4, contact.vy || -8), vz: 0,
    fid: -1,
    alien: true,
    crush: true,
    secondary: true,
    chainDepth: 1,
    size: contact.kind || 'colossus',
    water: contact.material === 'water',
  };

  const isWater = contact.material === 'water';
  if (isWater) {
    contact.waterY = sim.terrain?.waterY?.(contact.x, contact.z) ?? contact.y;
  }

  // 1) Terrain: oriented tri-lobe footprint + crisp radial asphalt fracture cracks on solid ground + Rapier heightfield sync!
  sim.terrain?.footprint?.(contact);
  if (!isWater) {
    sim.terrain?.fracture?.({
      id: `fp-crack:${contact.unitId}:${contact.leg}:${Math.round(contact.time * 60)}`,
      x: contact.x,
      z: contact.z,
      R: R * 0.78,
      seed: base.seed ^ 0x3c71,
      count: 4 + (base.seed & 1),
      len: R * 2.45,
      openDur: 0.22,
      footstep: true,
    });
  }
  sim.multiphysics?.syncTerrainPatch?.(contact.x, contact.z);

  // 2) Structures: vertical crush of every building under the pad.
  for (let i = 0; i < crushed.length; i++) {
    const p = crushedPos[i];
    sim.structures?.impact?.({
      ...base,
      id: `foot:${contact.unitId}:${contact.leg}:${Math.round(contact.time * 100)}:${i}`,
      targetId: crushed[i],
      x: p.x, z: p.z,
      crater: R * 0.85,
      depth: 0,
      reach: R * 1.25,
      speed: 140,
      strength: 1.35 + 0.6 * contact.loadK,
      radius: R,
    });
  }

  // 3) Vegetation, props, parked vehicles and NPC casualties inside the pad and its skirt.
  const ground = {
    ...base,
    id: `foot:${contact.unitId}:${contact.leg}:${Math.round(contact.time * 100)}`,
    crater: 0,
    depth: 0,
    reach: Math.max(R * 2.1, crushR * 1.25),
    speed: 160,
    strength: 0.75 + 0.45 * contact.loadK,
    radius: crushR,
  };
  sim.vegetation?.impact?.(ground);
  sim.props?.impact?.(ground);
  sim.mobility?.impact?.(ground);

  // 4) Dislodged asphalt/concrete fragments on dry land (skipped underwater; water gets epic 3-tier splash instead!).
  if (!isWater) {
    sim.debris?.impact?.({ ...ground, crater: R * 0.35, reach: R * 0.9, strength: 0.42 + 0.38 * contact.loadK });
    if (sim.debris?.spawn) {
      const nChips = Math.min(8, 4 + Math.round((contact.loadK ?? 0.7) * 4));
      const gy = contact.y;
      for (let ci = 0; ci < nChips; ci++) {
        const a = (ci / nChips) * Math.PI * 2 + ((base.seed ^ (ci * 7919)) & 255) * 0.012;
        const rad = R * (0.45 + 0.35 * (((base.seed >> (ci & 7)) & 15) / 15));
        const spd = 5 + 9 * (((base.seed >> ((ci + 3) & 7)) & 15) / 15);
        sim.debris.spawn({
          x: contact.x + Math.cos(a) * rad,
          y: gy + 0.4,
          z: contact.z + Math.sin(a) * rad,
          sx: 1.1 + (R * 0.09),
          sy: 0.28 + (R * 0.025),
          sz: 0.9 + (R * 0.08),
          vx: Math.cos(a) * spd,
          vy: 7 + 8 * (contact.loadK ?? 0.7),
          vz: Math.sin(a) * spd,
          angle: a,
          material: contact.material === 'asphalt' ? 'asphalt' : 'concrete',
          color: contact.material === 'asphalt' ? 0x242428 : 0x5c5852,
          seed: (base.seed ^ Math.imul(ci + 1, 2654435761)) >>> 0,
        });
      }
    }
  }

  // 5) Contact-driven volumetric fluid (3-foot smoke) + colossal water splash when stepping into canals/fountains!
  if (isWater) {
    sim.effects?.footWaterSplash?.(contact, 1.0);
    contact.splashed = true;
  }
  if (!opts.silentFluid) sim.effects?.footContactFluid?.(contact);
  if (!opts.silentAudio) sim.acoustics?.alienFootContact?.(contact);
  if (!opts.silentTremor) {
    const isEmerge = !!contact.emergence;
    sim.optics?.addTremor?.({
      x: contact.x, y: contact.y, z: contact.z,
      amp: (0.007 + 0.017 * contact.loadK) * (isEmerge ? 0.34 : 1.0),
      hz: isEmerge ? 11.5 : Math.max(2.6, 8.5 / Math.sqrt(Math.max(1, contact.scaleK))),
      dur: isEmerge ? 0.65 : (1.2 + 1.6 * contact.loadK),
      reach: 650 + (contact.H || 200) * 3.2,
      kind: isEmerge ? 'tremble' : 'footfall',
      delay: 0,
    });
  }
  contact.dispatched = true;
  return contact;
}
