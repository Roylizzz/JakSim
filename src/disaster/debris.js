import { surgeRadius, surgeTime, innerSurge } from './sweep.js';
import {
  Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshDepthMaterial, MeshStandardMaterial, Quaternion,
  RGBADepthPacking, Vector3,
} from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { advanceLastWave } from './meteor-dust.js';
import { craterUniforms, VOID_SINK_VERT_GLSL, VOID_SINK_FRAG_GLSL } from './crater-shader.js';
import { evalAnomalySDF } from './alien-vortex.js';
import { ALIEN_TUNING, evalGravityKinematics } from './alien-tuning.js';
import { sweptHitAnomaly } from './ffd-mesh.js';
import { rng } from './random.js';

const UP = new Vector3(0, 1, 0);
const turnAxisX = new Vector3(1, 0, 0), turnAxisZ = new Vector3(0, 0, 1);
const GRAVITY = 9.81;
const DYNAMIC = 0x10003, SUPPORT = 0x20001;
const TILE = 32, CELLS = 8;
let engine;

async function loadPhysics() {
  try {
    const { default: R } = await import('@dimforge/rapier3d-compat');
    await R.init();
    return R;
  } catch (error) {
    engine = null;
    throw error;
  }
}

// Cut each corner independently, preserving the original face planes and dimensions.
function fracture(seed, bite) {
  const points = [], random = rng(seed);
  for (let corner = 0; corner < 8; corner++) {
    const v = new Vector3(corner & 1 ? .5 : -.5, corner & 2 ? .5 : -.5, corner & 4 ? .5 : -.5);
    for (let axis = 0; axis < 3; axis++) {
      points.push(v.clone().setComponent(axis, v.getComponent(axis) * (1 - bite * (.12 + .8 * random()))));
    }
  }
  return new ConvexGeometry(points);
}

function createBatches(ctx, scope, capacity) {
  const color = new Color(), matrix = new Matrix4(), pos = new Vector3(), rot = new Quaternion();
  const batches = [];
  const voidU = craterUniforms(ctx);
  function bindVoidSink(mat, key) {
    mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, voidU);
      sh.vertexShader = VOID_SINK_VERT_GLSL + 'varying vec3 vDebrisW;\n' + sh.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        vec4 _dw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          vec4 _dc = modelMatrix * vec4(instanceMatrix[3].xyz, 1.0);
          float _dr = max(0.8, (length(instanceMatrix[0].xyz) + length(instanceMatrix[1].xyz)) * 0.45);
          _dw = instanceMatrix * _dw;
        #else
          vec4 _dc = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float _dr = 1.5;
        #endif
        _dw = modelMatrix * _dw;
        if (uVoidCount > 0 && uVoidCfg.x > 0.5 && uVoidCfg.w > 0.001) {
          _dw.xyz = voidTidalDeform(_dw.xyz, _dc.xyz, _dr, 1.0);
          mvPosition = viewMatrix * _dw;
          gl_Position = projectionMatrix * mvPosition;
        }
        vDebrisW = _dw.xyz;
      `);
      sh.fragmentShader = VOID_SINK_FRAG_GLSL + 'varying vec3 vDebrisW;\n' + sh.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, `$&
        if (inVoidDome(vDebrisW) || outOfSlab(vDebrisW)) discard;
      `);
    };
  }
  // Moving pieces inside the bowl must not inherit the static city's crater cut,
  // but DO stretch and clip cleanly as they intersect an active Alien void dome.
  const depth = scope.trackMaterial(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }));
  bindVoidSink(depth, 'disaster-debris-depth');
  function batch(seed, bite, roughness, metalness) {
    const mat = scope.trackMaterial(new MeshStandardMaterial({ roughness, metalness }));
    bindVoidSink(mat, `disaster-debris-${seed}`);
    const mesh = new InstancedMesh(scope.trackGeometry(fracture(seed, bite)), mat, capacity);
    mesh.name = `disaster-debris-${seed}`;
    mesh.customDepthMaterial = depth;
    mesh.userData.dyn = true;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.count = 0;
    mesh.visible = mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.setColorAt(0, color);
    ctx.scene.add(mesh);
    ctx.shadowRegistry?.trackDynamic(mesh, scope);
    scope.trackCleanup(() => {
      mesh.removeFromParent();
      mesh.dispose();
    });
    const b = { mesh, first: capacity, tinted: false, range: { start: 0, count: 0 } };
    batches.push(b);
    return b;
  }
  const rubble = [batch(41, .65, .92, 0), batch(73, 1, .96, 0)];
  const steel = batch(54, .35, .52, .64), glass = batch(83, .85, .24, .08);

  function attach(p) {
    const b = /metal|steel/i.test(p.material) ? steel : /glass/i.test(p.material) ? glass : rubble[p.seed & 1];
    p.batch = b;
    p.index = b.mesh.count++;
    b.mesh.setColorAt(p.index, color.setHex(p.color));
    b.tinted = true;
    write(p, 1);
  }
  function write(p, alpha) {
    pos.lerpVectors(p.prev, p.pos, alpha);
    rot.slerpQuaternions(p.prevRot, p.rot, alpha);
    if (p.pose) return p.pose(pos, rot);
    p.batch.mesh.setMatrixAt(p.index, matrix.compose(pos, rot, p.scale));
    p.batch.first = Math.min(p.batch.first, p.index);
  }
  function moveY(slot, y) {
    if (slot.pose) return slot.pose.moveY(y);
    slot.batch.mesh.getMatrixAt(slot.index, matrix);
    matrix.elements[13] = y;
    slot.batch.mesh.setMatrixAt(slot.index, matrix);
    slot.batch.first = Math.min(slot.batch.first, slot.index);
  }
  function flush() {
    for (const b of batches) {
      if (b.first === capacity) continue;
      b.mesh.visible = true;
      // Reuse one upload range. If no frame was submitted, retain the preceding dirty span.
      const attr = b.mesh.instanceMatrix;
      b.range.start = attr.updateRanges.length ? Math.min(b.range.start, b.first * 16) : b.first * 16;
      b.range.count = b.mesh.count * 16 - b.range.start;
      if (!attr.updateRanges.length) attr.updateRanges.push(b.range);
      attr.needsUpdate = true;
      if (b.tinted) b.mesh.instanceColor.needsUpdate = true;
      b.first = capacity;
      b.tinted = false;
    }
  }
  function hide(p) {
    if (p.pose) { p.pose.hide?.(); return; }
    matrix.makeScale(0, 0, 0);
    p.batch.mesh.setMatrixAt(p.index, matrix);
    p.batch.first = Math.min(p.batch.first, p.index);
  }
  function clear() {
    for (const b of batches) {
      b.mesh.count = 0;
      b.mesh.instanceMatrix.clearUpdateRanges();
      b.first = capacity;
      b.mesh.visible = b.tinted = false;
    }
  }
  return { attach, write, moveY, hide, flush, clear };
}

// Only keep tiles under live rigid bodies. Rapier heightfields are column-major (z varies first).
function terrainTiles(ctx, R, world) {
  const tiles = new Map(), heights = new Float32Array((CELLS + 1) ** 2);
  function cover(p) {
    const pad = p.radius + 3;
    const { x, z } = p.pos;
    for (let i = Math.floor((x - pad) / TILE); i <= Math.floor((x + pad) / TILE); i++) {
      for (let j = Math.floor((z - pad) / TILE); j <= Math.floor((z + pad) / TILE); j++) {
        const key = i * 65536 + j;
        let tile = tiles.get(key);
        if (!tile) {
          let k = 0;
          for (let a = 0; a <= CELLS; a++) {
            for (let b = 0; b <= CELLS; b++) {
              heights[k++] = ctx.getGroundY((i + a / CELLS) * TILE, (j + b / CELLS) * TILE);
            }
          }
          const desc = R.ColliderDesc.heightfield(CELLS, CELLS, heights, { x: TILE, y: 1, z: TILE },
            R.HeightFieldFlags.FIX_INTERNAL_EDGES)
            .setTranslation((i + .5) * TILE, 0, (j + .5) * TILE)
            .setFriction(.86).setCollisionGroups(SUPPORT);
          tile = { collider: world.createCollider(desc), live: true };
          tiles.set(key, tile);
        }
        tile.live = true;
      }
    }
  }
  function prune(all = false) {
    for (const [key, tile] of tiles) {
      if (all || !tile.live) {
        world.removeCollider(tile.collider, true);
        tiles.delete(key);
      }
      tile.live = false;
    }
  }
  return { cover, prune, tiles };
}

function nearImpact(impacts, x, z) {
  if (!impacts.length) return true;
  for (let i = impacts.length - 1; i >= 0; i--) {
    const e = impacts[i];
    if ((e.x - x) ** 2 + (e.z - z) ** 2 <= Math.min(e.reach, 160) ** 2) return true;
  }
  return false;
}
function nearGravityWell(wells, x, z) {
  if (!wells?.length) return false;
  for (let i = 0; i < wells.length; i++) {
    const w = wells[i];
    if (!w.active) continue;
    const r = w.pullRadius || 180;
    if ((w.x - x) ** 2 + (w.z - z) ** 2 <= r * r) return true;
  }
  return false;
}

// Vertical projection of the three rotated half axes, including during the last half-turn.
function halfHeight({ rot: { x, y, z, w }, scale }) {
  return Math.abs(x * y + w * z) * scale.x + Math.abs(.5 - x * x - z * z) * scale.y
    + Math.abs(y * z - w * x) * scale.z;
}

function ballistic(p, dt, ground, turn) {
  const { pos, speed, spin, rot } = p;
  pos.addScaledVector(speed, dt);
  pos.y -= .5 * GRAVITY * dt * dt;
  speed.y -= GRAVITY * dt;
  if (!p.sliding) {
    rot.multiply(turn.setFromAxisAngle(spin, p.omega * dt));
  }
  const floor = ground(pos.x, pos.z);
  if (pos.y > floor + p.radius) return false;
  const support = floor + halfHeight(p);
  if (pos.y > support) return false;
  pos.y = support;
  speed.y = -Math.min(0, speed.y) * p.restitution;
  const v = Math.hypot(speed.x, speed.z);
  const drag = v ? Math.max(0, 1 - p.friction * GRAVITY * dt / v) : 0;
  speed.x *= drag;
  speed.z *= drag;
  if (speed.y > .55) return false;
  p.sliding = true;
  speed.y = 0;
  rot.rotateTowards(p.rest, dt * 10);
  pos.y = floor + halfHeight(p);
  return drag === 0 && rot.angleTo(p.rest) < .001;
}

export async function createDebris(ctx, sim, opts = {}) {
  const lazyPhysics = !!opts.lazyPhysics;
  let R = lazyPhysics ? null : await (engine ??= loadPhysics());
  const scope = ctx.resources.createScope('disaster-debris');
  const lite = ctx.CFG?.mobileLite;
  const rigidLimit = lite ? 32 : 96, activeLimit = lite ? 192 : 640, capacity = lite ? 1024 : 3072;
  const poseReserve = lite ? 40 : 128, rigidPoseReserve = lite ? 6 : 16;
  const sweeps = [];
  const active = [], supports = [], slots = [], joints = [], settled = sim.ledger.debris;
  const draw = createBatches(ctx, scope, capacity);
  const turn = new Quaternion(), bounds = new Matrix4();
  let world = null, terrain = null, rigid = 0, dropped = 0, slept = 0, demoted = 0, retired = 0;
  let physicsLoading = null;

  function createWorld() {
    if (!R || scope.disposed) return;
    world = new R.World({ x: 0, y: -GRAVITY, z: 0 });
    terrain = terrainTiles(ctx, R, world);
  }
  function ensurePhysics() {
    if (R && world) return Promise.resolve(R);
    if (!physicsLoading) {
      physicsLoading = (engine ??= loadPhysics()).then((mod) => {
        if (scope.disposed) return null;
        R = mod;
        if (!world) createWorld();
        return R;
      }).catch((err) => {
        physicsLoading = null;
        console.warn('[JakSim debris] Rapier lazy load failed:', err?.message || err);
        return null;
      });
    }
    return physicsLoading;
  }
  if (R) createWorld();

  const inSlab = (x, z) => (sim.inside ? sim.inside(x, z) : true);
  const slabGroundY = (x, z) => (inSlab(x, z) ? ctx.getGroundY(x, z) : -120);

  function spawn(src) {
    if (scope.disposed) return false;
    const { x, y, z, sx, sy, sz, vx, vy, vz, color, material, seed, angle = 0, entityId } = src;
    if (!inSlab(x, z)) { dropped++; return false; }
    // A full solver retires its least visible piece (a sliding or small loose
    // fragment) to the ground before it refuses a larger one: a thrown kiosk
    // or roof sheet outranks the fortieth pebble of the same shower.
    // Dedicated additive slice for streamed props & promoted vehicles so saturated rubble showers cannot starve them.
    const slotCap = src.pose ? (activeLimit + poseReserve) : activeLimit;
    if (active.length >= slotCap && Number.isFinite(sx + sy + sz)) retire(Math.hypot(sx, sy, sz) * .5, !!src.pose);
    if (active.length >= slotCap || active.length + settled.length >= capacity ||
        ![x, y, z, sx, sy, sz, vx, vy, vz, color, seed, angle].every(Number.isFinite) ||
        Math.min(sx, sy, sz) <= 0 || Math.max(sx, sy, sz) > 100 ||
        Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 1e5 ||
        Math.max(Math.abs(vx), Math.abs(vy), Math.abs(vz)) > 500) {
      dropped++;
      return false;
    }
    const random = rng(seed);
    const pos = new Vector3(x, Math.max(y, ctx.getGroundY(x, z) + sy * .5), z);
    const rot = new Quaternion().setFromAxisAngle(UP, angle);
    const thickness = Math.min(sx, sy, sz), rest = rot.clone();
    if (sy > thickness) {
      // Glazing is emitted upright; after sliding its thin axis faces up.
      rest.multiply(sx < sz ? turn.setFromAxisAngle(turnAxisZ, Math.PI / 2)
        : turn.setFromAxisAngle(turnAxisX, Math.PI / 2));
    }
    const spin = new Vector3(random() - .5, random() - .5, random() - .5).normalize();
    const metal = /metal|steel/i.test(material);
    const p = {
      pos, prev: pos.clone(), rot, prevRot: rot.clone(), rest,
      speed: new Vector3(vx, vy, vz), spin, omega: .8 + random() * 3,
      scale: new Vector3(sx, sy, sz), radius: Math.hypot(sx, sy, sz) * .5,
      color, material, seed, entityId, sheet: src.sheet, hostFid: src.hostFid, chainDepth: src.chainDepth ?? 0, born: sim.time, sliding: false,
      friction: metal ? .48 : .8, restitution: metal ? .23 : .12, body: null,
    };
    // Dedicated additive rigid headroom for streamed props & near-rift vehicles (keeps rigidLimit exact for rubble tests).
    const gravel = material === 'rock' || material === 'asphalt';
    const isHero = !!(src.pose || src.preferRigid);
    const inWell = nearGravityWell(sim.gravityWells, x, z);
    const solid = sx*sy*sz >= .22 && thickness >= .12 && (nearImpact(sim.ledger.impacts,x,z) || inWell);
    const effRigidCap = isHero ? (rigidLimit + rigidPoseReserve) : (rigidLimit - (gravel ? 5 : 0));
    if (R && world && rigid < effRigidCap && p.radius < 12 && (solid || isHero || src.panel)) {
      const desc = R.RigidBodyDesc.dynamic().setTranslation(x, pos.y, z).setRotation(rot)
        .setLinvel(vx, vy, vz).setAngvel(spin.clone().multiplyScalar(p.omega))
        .setLinearDamping(.09).setAngularDamping(.38).setCanSleep(true).setCcdEnabled(true);
      p.body = world.createRigidBody(desc);
      world.createCollider(R.ColliderDesc.cuboid(sx * .5, sy * .5, sz * .5)
        .setDensity(metal ? 7800 : /wood|timber/i.test(material) ? 640 : 2350)
        .setFriction(p.friction).setRestitution(p.restitution)
        .setCollisionGroups(DYNAMIC), p.body);
      rigid++;
    }
    if (src.pose) p.pose = src.pose;
    else draw.attach(p);
    active.push(p);
    return true;
  }

  // A dismantled screen bends at its seams before the panels tear free.
  // Both anchors refer to the same world point even for rotated frames.
  function panels(pieces) {
    let previous;
    for (const piece of pieces) {
      if (!spawn({ ...piece, panel:true })) break;
      const p = active.at(-1);
      if (R && world && previous?.body && p.body) {
        const mid = p.pos.clone().lerp(previous.pos,.5);
        const local = part => mid.clone().sub(part.pos).applyQuaternion(part.rot.clone().invert());
        const joint = world.createImpulseJoint(R.JointData.spherical(local(previous),local(p)),
          previous.body,p.body,true);
        joint.setContactsEnabled(false);
        joints.push({ joint, a:previous, b:p, until:sim.time+.28+(p.seed%41)*.013 });
      }
      previous = p;
    }
  }

  function retire(radius, posed) {
    let best = -1, score = Infinity;
    for (let i = 0; i < active.length; i++) {
      const p = active[i];
      if (p.body || p.pose) continue;
      const s = p.radius * (p.sliding ? .35 : 1) + p.speed.length() * .02;
      if (s < score) { score = s; best = i; }
    }
    if (best < 0 || (!posed && score >= radius)) return;
    const p = active[best];
    if (!inSlab(p.pos.x, p.pos.z)) {
      draw.hide(p);
    } else {
      p.pos.y = ctx.getGroundY(p.pos.x, p.pos.z) + Math.min(p.scale.x, p.scale.y, p.scale.z) * .5;
      p.rot.copy(p.rest);
      settle(p);
    }
    active[best] = active[active.length - 1];
    active.pop();
    retired++;
  }
  function settle(p) {
    const { x, y, z } = p.pos;
    if (!inSlab(x, z)) {
      if (p.body && world) {
        world.removeRigidBody(p.body);
        p.body = null;
        rigid--;
      }
      draw.hide(p);
      return;
    }
    const m = bounds.compose(p.pos, p.rot, p.scale).elements;
    // Obstruction tests use world-space extents, not the local dimensions of a tumbling slab.
    const sx = Math.abs(m[0]) + Math.abs(m[4]) + Math.abs(m[8]);
    const sy = Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9]);
    const sz = Math.abs(m[2]) + Math.abs(m[6]) + Math.abs(m[10]);
    settled.push({ x, y, z, sx, sy, sz, seed: p.seed, entityId: p.entityId, material: p.material,
      color: p.color, time: sim.time, cosmetic: !!p.sheet });
    const slot = { pose: p.pose, batch: p.batch, index: p.index, ground: ctx.getGroundY(x, z), body: p.body };
    slots.push(slot);
    draw.write(p, 1);
    p.pose?.onSettle?.();
    if (!p.body || !R || !world) return;
    rigid--;
    p.body.setBodyType(R.RigidBodyType.Fixed, false);
    p.body.collider(0).setCollisionGroups(SUPPORT);
    supports.push(slot);
    if (supports.length > rigidLimit * 3) {
      const old = supports.shift();
      if (old?.body && world) {
        try { world.removeRigidBody(old.body); } catch {}
        old.body = null;
      }
    }
  }

  function impact(e) {
    if (scope.disposed) return;
    if (!R) ensurePhysics();
    if (e.nuclear && !e.secondary) sweeps.push({ e, outer: new WeakSet(), inner: new WeakSet() });
    terrain?.prune(true);
    // Excavate loose blocks even on empty parcels. They share the existing
    // rigid-body budget, terrain contacts, settled-obstacle index and reset.
    if (!e.secondary && !e.water && e.crater > 0) {
      const random = rng(e.seed ^ 0xa17c);
      const isMeteor = !e.nuclear;
      // Kinetic meteors throw a bolder 45-deg ballistic ejecta curtain of fractured
      // asphalt/concrete/rock heavily biased downrange along the impact vector.
      const count = isMeteor
        ? Math.min(lite ? 36 : 72, Math.ceil(22 + e.crater * (lite ? .28 : .52)))
        : Math.min(48, Math.ceil(16 + e.crater * .32));
      const launch = Math.sqrt(9.81 * e.crater * (e.energy?.ejecta ?? .65));
      const hv = Math.hypot(e.vx || 0, e.vz || 0), v3 = Math.hypot(e.vx || 0, e.vy || 0, e.vz || 0);
      const skew = isMeteor && v3 > 0 ? Math.min(1, hv / v3) : 0;
      const heading = Math.atan2(e.vz || 0, e.vx || 0);
      for (let i = 0; i < count; i++) {
        const a = i * 2.39996 + random() * .38;
        const isImplode = !!e.implode;
        const dx = Math.cos(a), dz = Math.sin(a);
        const dist = e.crater * (isImplode ? (.65 + random() * 1.15) : (.56 + random() * .38));
        const x = e.x + dx * dist, z = e.z + dz * dist;
        if (!inSlab(x, z) || sim.terrain?.waterAt?.(x, z)) continue;
        // Small fast gravel fans past the slower, heavier rim blocks.
        const grade = random() ** 3;
        const span = .09 + grade * .36 * Math.sqrt(e.crater);
        const align = Math.cos(a - heading);
        const bias = isMeteor && !isImplode
          ? Math.max(.46, 1 + .85 * skew * align + .16 * skew * (1 - 2 * align * align))
          : 1;
        const speed = launch * (isMeteor ? (1.72 - .88 * grade) : (1.5 - .85 * grade)) * (.72 + .6 * random()) * bias;
        const vy = isImplode
          ? speed * (.45 + .55 * random())
          : isMeteor
          ? speed * (.82 + .36 * random())
          : launch * (.65 + random() * .95);
        const sw = (e.spinSign ?? 1) * (ALIEN_TUNING.activeSwirl || 0);
        const radK = isImplode ? (1.0 / Math.hypot(1.0, sw)) : 1.0;
        const lvX = isImplode ? (-dx - dz * sw) * radK * speed : dx * speed;
        const lvZ = isImplode ? (-dz + dx * sw) * radK * speed : dz * speed;
        const asphalt = ctx.roadIntel?.isOnGroundCarriageway(x, z, .5);
        if (!spawn({ x, y: ctx.getGroundY(x,z) + span, z, sx: span, sy: span * (asphalt ? .16 : .43),
          sz: span * (.48 + random() * .45), angle: a, vx: lvX, vz: lvZ,
          vy, material: asphalt ? 'asphalt' : 'rock',
          color: asphalt ? 0x414041 : i % 2 ? 0x795241 : 0x534037, seed: random() * 4294967296 >>> 0 })) break;
      }
    }
    for (let i = 0; i < settled.length; i++) {
      const obstacle = settled[i], slot = slots[i];
      const { x, z } = obstacle;
      if ((x - e.x) ** 2 + (z - e.z) ** 2 > e.reach ** 2) continue;
      const ground = ctx.getGroundY(x, z);
      if (ground === slot.ground) continue;
      obstacle.y += ground - slot.ground;
      slot.ground = ground;
      draw.moveY(slot, obstacle.y);
      slot.body?.setTranslation(obstacle, true);
    }
  }

  function deflect(p) {
    if (!sim.sweep || !ctx.analyticalPicker?.buildingsInBox || p.radius < .54 ||
        p.sliding || p.contacts >= 2 || p.pos.distanceToSquared(p.prev) < .0004) return;
    const hit = sim.sweep(p.prev, p.pos, Math.min(.9,p.radius*.35), p);
    if (!hit) return;
    if (p.body) p.body.linvel(p.speed);
    const v = p.speed, { nx, ny, nz } = hit;
    const speed = -(nx*v.x+ny*v.y+nz*v.z);
    if (!(speed > 0)) return;
    p.contacts = (p.contacts || 0)+1;
    const volume = p.scale.x*p.scale.y*p.scale.z;
    const power = Math.min(.86, Math.sqrt(volume)*speed*.025);
    if (!p.sheet && p.contacts === 1 && power > .12) sim.fragmentContact?.(p, hit, power);
    p.pos.set(hit.x+.025*nx,hit.y+.025*ny,hit.z+.025*nz);
    v.multiplyScalar(.64);
    const impulse = speed*(.64+p.restitution);
    v.x += nx*impulse; v.y += ny*impulse; v.z += nz*impulse;
    p.omega = Math.min(8,p.omega+speed*.16);
    if (p.body) {
      p.body.setTranslation(p.pos,true);
      p.body.setLinvel(v,true);
      p.body.setAngvel(turnAxis.copy(p.spin).multiplyScalar(p.omega),true);
    }
  }

  // Sleeping is a solver hint, not proof of support. A just-removed tile
  // or a moving neighbour can leave an unsupported piece in midair.
  const turnAxis = new Vector3();
  function supported(p) {
    const { x, y, z } = p.pos;
    const bottom = y-halfHeight(p);
    if (bottom <= ctx.getGroundY(x,z)+.15) return true;
    return settled.some(b => Math.abs(b.x-x) <= b.sx*.5+p.radius &&
      Math.abs(b.z-z) <= b.sz*.5+p.radius && Math.abs(b.y+b.sy*.5-bottom) < .25);
  }

  // Only a crossing accelerates a piece. Keep each pulse independent,
  // including when a fast fragment overtakes a front and comes back.
  function kick(w, inner, dt) {
    const e = w.e, age = sim.time-e.time;
    const radius = inner ? innerSurge : surgeRadius;
    const a = radius(e,age-dt), b = radius(e,age);
    if (b <= a) return;
    const seen = inner ? w.inner : w.outer;
    for (const p of active) {
      if (seen.has(p)) continue;
      const x = p.pos.x-e.x, z = p.pos.z-e.z, d = Math.hypot(x,z);
      if (d > b || (a > 0 && Math.hypot(p.prev.x-e.x,p.prev.z-e.z) < a)) continue;
      seen.add(p);
      const h = p.pos.y-ctx.getGroundY(p.pos.x,p.pos.z);
      if (h > 35) continue;
      const push = (inner ? 10 : 16)*(1-d/e.reach)*(1-Math.max(0,h)/35)/Math.max(.85,p.radius);
      if (p.body) p.body.linvel(p.speed);
      p.speed.x += push*x/(d || 1);
      p.speed.z += push*z/(d || 1);
      p.speed.y += push*.47;
      p.sliding = false;
      p.body?.setLinvel(p.speed,true);
    }
  }

  // Only light roof dressing rolls with the last wave. Follow the same
  // visual clock as the dust, with no extra impact or secondary damage.
  function liftSheet(p, dt) {
    const roll = p.sheet, w = roll.wave;
    if (w.done || p.sliding || p.body) return;
    if (roll.time !== sim.time) {
      roll.time = sim.time;
      advanceLastWave(w, sim.time);
    }
    if (!(w.gain > 0)) return;
    const dx = p.pos.x - roll.event.x, dz = p.pos.z - roll.event.z;
    const d = Math.hypot(dx, dz);
    const k = w.gain * Math.max(0, 1 - Math.abs(d - w.radius) / (.53 * w.width));
    if (k <= 0) return;
    const push = k * dt * 24 / Math.max(1, d);
    p.speed.x += dx * push;
    p.speed.z += dz * push;
    p.speed.y += k * dt * 13;
    p.omega = Math.min(7, p.omega + k * dt * 9);
  }

  // Live gravitational singularity force-field + coupled fluid drag entrainment:
  // pulls Rapier rigid bodies and ballistic debris inward along spirals and absorbs
  // cleanly once centroids cross the exact dynamic SDF horizon (matching GPU clip).
  let consumed = 0;
  const _fluidVel = { vx: 0, vy: 0, vz: 0, active: false };
  const _kin = {};
  function applyGravityWells(dt) {
    if (ALIEN_TUNING.dbgAttraction < 0.5) return;
    const wells = sim.gravityWells;
    if (!wells?.length || !active.length) return;
    const clipOn = ALIEN_TUNING.dbgClip > 0.5;
    for (let i = active.length - 1; i >= 0; i--) {
      const p = active[i];
      let swallow = false;
      let swallowWell = null;
      let pulled = false;
      for (let wi = 0; wi < wells.length; wi++) {
        const w = wells[wi];
        if (!w.active || !(w.strength > 0.01)) continue;
        const dH = Math.hypot(w.x - p.pos.x, w.z - p.pos.z);
        if (dH > w.pullRadius) continue;
        if (p.body && !pulled) {
          if (p.body.isSleeping()) p.body.wakeUp();
          p.body.linvel(p.speed);
        }
        const kin = evalGravityKinematics(p.pos.x, p.pos.y, p.pos.z, p.speed.x, p.speed.y, p.speed.z, w, 1.15, dt, _kin);
        // Swept dynamic SDF horizon intersection (no tunneling at terminal speeds, no forced straggler wipe)
        if (clipOn && sweptHitAnomaly(evalAnomalySDF, p.prev.x, p.prev.y, p.prev.z, p.pos.x, p.pos.y, p.pos.z, w, 0.02)) {
          swallow = true;
          swallowWell = w;
          break;
        }
        pulled = true;
        p.speed.x += kin.ax * dt;
        p.speed.y += kin.ay * dt;
        p.speed.z += kin.az * dt;
        // Fluid-to-solid inward entrainment drag for lightweight fragments (only while active)
        if (!kin.collapsing && ALIEN_TUNING.dbgFluid > 0.5 && sim.multiphysics?.evalFluidEntrainment) {
          const fl = sim.multiphysics.evalFluidEntrainment(p.pos.x, p.pos.y, p.pos.z, _fluidVel);
          if (fl.active) {
            const dragK = Math.min(2.6, 0.85 / Math.max(0.35, p.radius));
            p.speed.x += (fl.vx - p.speed.x) * dragK * dt;
            p.speed.y += (fl.vy - p.speed.y) * dragK * 0.55 * dt;
            p.speed.z += (fl.vz - p.speed.z) * dragK * dt;
          }
        }
        const spd = p.speed.length();
        if (spd > kin.maxSpeed) p.speed.multiplyScalar(kin.maxSpeed / spd);
        if (clipOn && (dH < (w.Rx || 10) * (kin.collapsing ? 3.2 : 2.5) + spd * dt + (kin.collapsing ? 24 : 0)) &&
            ((kin.collapsing && dH < Math.max((w.Rx || 4) * 1.15, 7.0)) ||
             sweptHitAnomaly(evalAnomalySDF, p.pos.x, p.pos.y, p.pos.z, p.pos.x + p.speed.x * dt, p.pos.y + p.speed.y * dt, p.pos.z + p.speed.z * dt, w, 0.02))) {
          swallow = true;
          swallowWell = w;
          break;
        }
        p.sliding = false;
        p.omega = Math.min(10, p.omega + 3.2 * w.strength * dt);
      }
      if (swallow) {
        swallowWell?.notifyGulp?.(Math.min(0.25, 0.04 + p.radius * 0.03));
        if (p.body && world) {
          world.removeRigidBody(p.body);
          p.body = null;
          rigid--;
        }
        if (p.pose?.hide) p.pose.hide(); else draw.hide(p);
        active[i] = active[active.length - 1];
        active.pop();
        consumed++;
        continue;
      }
      if (pulled && p.body) {
        p.body.setLinvel(p.speed, true);
        p.body.setAngvel(turnAxis.copy(p.spin).multiplyScalar(p.omega), true);
      }
    }
  }

  function step(dt) {
    for (let i=sweeps.length-1; i>=0; i--) {
      const w = sweeps[i];
      kick(w,false,dt);
      kick(w,true,dt);
      if (sim.time-w.e.time >= surgeTime(w.e)+1.25) sweeps.splice(i,1);
    }
    const mpStats = sim.multiphysics?.stats?.();
    const hasExternalBodies = (mpStats?.heroSlabs || 0) > 0 || (mpStats?.legProxyUnits || 0) > 0 || !!sim.lattice?.hasDynamicBodies?.();
    if ((!active.length && !hasExternalBodies) || !(dt > 0)) return;
    if (active.length) applyGravityWells(dt);
    if (!active.length && !hasExternalBodies) return;
    for (let i=joints.length-1; i>=0; i--) {
      const {joint,a,b,until} = joints[i];
      if (sim.time < until && !a.contacts && !b.contacts) continue;
      if (joint.isValid()) world.removeImpulseJoint(joint,true);
      joints.splice(i,1);
    }
    if ((rigid || hasExternalBodies) && world && terrain) {
      for (const p of active) if (p.body) terrain.cover(p);
      terrain.prune();
      world.timestep = dt;
      world.step();
    }
    if (!active.length) return;
    for (let i = active.length - 1; i >= 0; i--) {
      const p = active[i];
      p.prev.copy(p.pos);
      p.prevRot.copy(p.rot);
      if (p.sheet) liftSheet(p, dt);
      if (p.body) {
        p.body.translation(p.pos);
        p.body.rotation(p.rot);
        deflect(p);
        if (!p.body.isSleeping() || !supported(p)) {
          if (p.body.isSleeping()) p.body.wakeUp();
          if (!inSlab(p.pos.x, p.pos.z)) {
            world.removeRigidBody(p.body);
            p.body = null;
            rigid--;
            draw.hide(p);
            active[i] = active[active.length - 1];
            active.pop();
            continue;
          } else {
            const floor = ctx.getGroundY(p.pos.x, p.pos.z);
            if (p.pos.y < floor - p.radius) {
              p.pos.y = floor + p.radius;
              p.body.setTranslation(p.pos, true);
            }
          }
          // A long slide or unstable stack must not monopolise a solver slot.
          if (sim.time - p.born > 15) {
            p.body.linvel(p.speed);
            world.removeRigidBody(p.body);
            p.body = null;
            rigid--;
            demoted++;
          }
          continue;
        }
        slept++;
      } else if (!ballistic(p, dt, slabGroundY, turn)) {
        if (!inSlab(p.pos.x, p.pos.z)) {
          draw.hide(p);
          active[i] = active[active.length - 1];
          active.pop();
          continue;
        }
        deflect(p);
        continue;
      }
      settle(p);
      active[i] = active[active.length - 1];
      active.pop();
    }
    if (!rigid && terrain?.tiles.size) terrain.prune(true);
  }

  function render(alpha) {
    for (const p of active) draw.write(p, alpha);
    draw.flush();
  }
  function clear() {
    sweeps.length = active.length = supports.length = slots.length = joints.length = settled.length = 0;
    rigid = dropped = slept = demoted = retired = consumed = 0;
    draw.clear();
    if (world) { world.free(); world = null; }
    terrain?.tiles.clear();
    terrain = null;
  }
  scope.trackCleanup(clear);
  function reset() {
    if (scope.disposed) return;
    clear();
    if (R) createWorld();
  }
  function stats() {
    return {
      active: active.length, joints: joints.length, rigid, analytic: active.length - rigid, settled: settled.length,
      slept, dropped, demoted, retired, consumed, supports: supports.length, tiles: terrain?.tiles.size || 0, rigidLimit, activeLimit, poseReserve, capacity,
      physicsReady: !!(R && world),
    };
  }
  function onRiftPinchOff(info) {
    if (!info || !(info.clearR > 0)) return;
    const { x: cx, z: cz, clearR: r } = info;
    const r2 = r * r, airR2 = (r * 1.6) * (r * 1.6);
    let hid = false;
    for (let i = active.length - 1; i >= 0; i--) {
      const p = active[i];
      const d2 = (p.pos.x - cx) ** 2 + (p.pos.z - cz) ** 2;
      const airborne = p.pos.y > (ctx.getGroundY?.(p.pos.x, p.pos.z) ?? 0) + 2.0;
      if (d2 > r2 && !(airborne && d2 <= airR2)) continue;
      if (p.body && world) {
        world.removeRigidBody(p.body);
        p.body = null;
        rigid--;
      }
      if (p.pose?.hide) p.pose.hide(); else draw.hide(p);
      active[i] = active[active.length - 1];
      active.pop();
      consumed++;
      hid = true;
    }
    for (let i = settled.length - 1; i >= 0; i--) {
      const s = settled[i], sl = slots[i];
      if (!s || (s.x - cx) ** 2 + (s.z - cz) ** 2 > r2) continue;
      if (sl?.body && world) {
        try { world.removeRigidBody(sl.body); } catch {}
        sl.body = null;
      }
      if (sl?.pose?.hide) sl.pose.hide(); else if (sl?.batch) draw.hide(sl);
      settled[i] = settled[settled.length - 1]; settled.pop();
      slots[i] = slots[slots.length - 1]; slots.pop();
      consumed++;
      hid = true;
    }
    for (let i = supports.length - 1; i >= 0; i--) {
      if (!supports[i]?.body) supports.splice(i, 1);
    }
    if (hid) draw.flush();
  }

  return { spawn, panels, step, render, impact, onRiftPinchOff, reset, ensurePhysics, getPhysicsWorld: () => ({ R, world }), dispose: scope.dispose, stats };
}
