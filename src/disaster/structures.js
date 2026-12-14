import { contact, solve } from './fracture-support.js';
import { createFractures } from './fracture-view.js';
import { createCollapses } from './collapse-view.js';
import { rng } from './random.js';
import { isBespokeEntity } from './archetype.js';

const colors = { glass: 0x8db2bd, timber: 0x785542, masonry: 0xa76b55, steel: 0x515458, concrete: 0xb1a99d };
const TICK_WORK = 48;

function eject(sim, record, hit, top, wave) {
  const { entity, cutY, state, seed, dx, dz, pressure, pitch } = record;
  const random = rng(seed ^ state);
  // Curtain walls let their panes go over the whole exposed height first.
  const glassFirst = record.arch?.glass && state >= 2 ? record.arch.glass : 0;
  const count = Math.min(wave.pieces, (state === 1 ? 1 : 2 + state + Math.min(6, Math.floor((top - cutY) / pitch))) + glassFirst);
  const { x, z, tx, tz, along, length } = hit;
  const angle = -Math.atan2(tz, tx);
  for (let i = 0; i < count; i++) {
    const material = i === 0 || i < glassFirst ? record.facing : i % 4 === 0 && record.material === 'concrete' ? 'steel' : record.material;
    const pane = material === 'glass';
    const span = (pane ? 0.36 : 0.58) + random() * (state === 1 ? 0.48 : 1.4);
    const y = top - random() * Math.min(top - entity.y0, Math.max(pitch, top - cutY));
    const s = Math.max(-along, Math.min(length - along, (random() - 0.5) * Math.min(22, length)));
    const impulse = pressure * (4 + random() * 13), side = (random() - 0.5) * 9;
    sim.debris.spawn({
      x: x + tx * s, y, z: z + tz * s, vx: dx * impulse + tx * side, vy: 1 + random() * (2 + 7 * pressure),
      vz: dz * impulse + tz * side, sx: span, sy: pane ? span * 1.34 : 0.14 + random() * 0.25,
      sz: pane ? 0.06 : material === 'steel' ? 0.14 : span * 0.56,
      material, color: colors[material], entityId: entity.id, angle, seed: (random() * 4294967296) >>> 0,
    });
  }
  wave.pieces -= count;
}

function compare(a, b) {
  return a.distance - b.distance || (a.entity.id < b.entity.id ? -1 : a.entity.id > b.entity.id ? 1 : 0);
}

export function createStructures(ctx, sim) {
  const view = createFractures(ctx);
  const falls = createCollapses(ctx, sim);
  const waves = [], failures = [];
  let transitions = 0, skipped = 0;

  function impact(event) {
    const hits = [];
    for (const entity of sim.query(event.x, event.z, event.reach)) {
      const hit = contact(entity, event);
      if (!hit) continue;
      if (hit.distance <= event.crater * 1.37 + 1 || sim.ledger.entities.get(entity.id)?.state !== 4) hits.push(hit);
    }
    if (hits.length) {
      falls.rescan();
      // Find which batches hold each bespoke owner before the wave gets there.
      falls.probe(hits.filter(h => isBespokeEntity(h.entity)).map(h => h.entity));
    }
    if (hits.length) waves.push({ event, hits: hits.sort(compare), cursor: 0, pieces: event.secondary ? 22 : 192 });
  }

  function commit(record, hit, wave, top) {
    record.time = sim.time;
    if (!view.replace(record)) { skipped++; return false; }
    sim.damage(record, wave.event);
    falls.release(record, top, wave.event);
    falls.section(record);
    eject(sim, record, hit, top, wave);
    transitions++;
    return true;
  }

  function arrive(hit, wave) {
    const old = sim.ledger.entities.get(hit.entity.id);
    if (old?.state === 4) {
      // Follow later excavations without a second failure or another debris burst.
      if (hit.distance > wave.event.crater * 1.37 + 1) return 1;
      if (!view.replace(old)) skipped++;
      return 6;
    }
    const result = solve(sim, wave.event, hit, old);
    if (!result) return 1;
    const top = old?.cutY ?? hit.entity.y1;
    if (old && result.state <= old.state && result.cutY >= top) return 1;
    result.cutY = Math.min(result.cutY, top);
    if (result.state === 4) result.cutY = Math.min(result.cutY, ctx.getGroundY(hit.x, hit.z));
    result.state = Math.max(old?.state || 0, result.state);
    // The exposed crown sheds first. A disconnected floor band then drops after
    // a height-dependent lag; the ledger identity invalidates superseded falls.
    const loss = top - Math.max(result.cutY, hit.entity.y0);
    if (result.state >= 3 && loss > result.pitch * 1.2 && !result.arch?.snap) {
      const fraction = 0.58 + rng(result.seed ^ 0x31a7)() * 0.24;
      const drop = Math.max(1, Math.round(loss * (1 - fraction) / result.pitch));
      const first = { ...result, state: Math.max(old?.state || 0, 2), cutY: top - drop * result.pitch };
      const due = sim.time + Math.min(1.35, 0.11 + 0.12 * Math.sqrt(first.cutY - result.cutY));
      if (commit(first, hit, wave, top)) failures.push({ hit, wave, first, result, due });
    } else commit(result, hit, wave, top);
    return result.state === 1 ? 1 : 6;
  }

  function step(dt) {
    falls.step(dt);
    let work = TICK_WORK;
    for (let i = 0; i < failures.length && work > 0;) {
      const f = failures[i];
      if (sim.time < f.due) { i++; continue; }
      failures.splice(i, 1);
      if (sim.ledger.entities.get(f.result.id) !== f.first) continue;
      commit(f.result, f.hit, f.wave, f.first.cutY);
      work -= 6;
    }
    for (let i = 0; i < waves.length && work > 0;) {
      const wave = waves[i], radius = sim.wave(wave.event);
      while (work > 0 && wave.cursor < wave.hits.length && wave.hits[wave.cursor].distance <= radius) {
        work -= arrive(wave.hits[wave.cursor++], wave);
      }
      if (wave.cursor === wave.hits.length) waves.splice(i, 1);
      else i++;
    }
  }

  function reset() {
    waves.length = failures.length = transitions = skipped = 0;
    view.reset();
    falls.reset();
  }

  return {
    impact, step, reset, dispose: reset, render: falls.render, bodies: falls.bodies,
    stats: () => ({ waves: waves.length, pendingFailures: failures.length, transitions, skipped, ...view.stats(), ...falls.stats() }),
  };
}
