import * as THREE from 'three';
import { craterUniforms, VOID_SINK_VERT_GLSL, VOID_SINK_FRAG_GLSL } from './crater-shader.js';
import { evalAnomalySDF } from './alien-vortex.js';
import { ALIEN_TUNING, evalGravityKinematics } from './alien-tuning.js';
import { sweptHitAnomaly } from './ffd-mesh.js';
import { rng } from './random.js';

const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const MAX_ACTIVE_LATTICES = 3;

// Build an irregular jagged polygonal concrete/asphalt crustal slab prism
// with weathered Jakarta dark asphalt top and torn concrete/clay sub-base sides & underside.
function buildPolygonSlabGeo(radius, thick, seed, isSoil = false) {
  const rand = rng((seed ^ 0x51a7f3) >>> 0);
  const sides = 5 + (seed % 3); // 5..7 irregular jagged edges
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + (rand() - 0.5) * 0.36;
    const r = radius * (0.72 + rand() * 0.52);
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const halfT = thick * 0.5;
  const pos = [];
  const col = [];
  const pushV = (x, y, z, cr, cg, cb) => { pos.push(x, y, z); col.push(cr, cg, cb); };

  // Top cap matched to actual surface in LINEAR PBR space (dark asphalt on roads, muted earth-turf on soil/parks)
  const topShade = 0.036 + rand() * 0.016;
  const topR = isSoil ? (0.048 + rand() * 0.016) : topShade;
  const topG = isSoil ? (0.056 + rand() * 0.016) : topShade * 0.99;
  const topB = isSoil ? (0.030 + rand() * 0.010) : topShade * 1.05;
  for (let i = 0; i < sides; i++) {
    const a = pts[i], b = pts[(i + 1) % sides];
    pushV(0, halfT, 0, topR, topG, topB);
    pushV(b[0], halfT, b[1], topR * 0.88, topG * 0.88, topB * 0.92);
    pushV(a[0], halfT, a[1], topR * 1.08, topG * 1.08, topB * 1.12);
  }
  // Bottom fractured brown Jakarta clay soil / sub-base in LINEAR space
  const botR = 0.072 + rand() * 0.022, botG = 0.052 + rand() * 0.016, botB = 0.034 + rand() * 0.012;
  for (let i = 0; i < sides; i++) {
    const a = pts[i], b = pts[(i + 1) % sides];
    pushV(0, -halfT, 0, botR, botG, botB);
    pushV(a[0] * 0.90, -halfT, a[1] * 0.90, botR * 0.90, botG * 0.90, botB * 0.90);
    pushV(b[0] * 0.90, -halfT, b[1] * 0.90, botR * 1.06, botG * 1.06, botB * 1.06);
  }
  // Jagged broken concrete/aggregate fracture side walls in LINEAR space
  const sideR = 0.13 + rand() * 0.03, sideG = 0.12 + rand() * 0.028, sideB = 0.105 + rand() * 0.025;
  for (let i = 0; i < sides; i++) {
    const a = pts[i], b = pts[(i + 1) % sides];
    const ax0 = a[0], az0 = a[1], bx0 = b[0], bz0 = b[1];
    const ax1 = ax0 * 0.90, az1 = az0 * 0.90, bx1 = bx0 * 0.90, bz1 = bz0 * 0.90;
    pushV(ax0, halfT, az0, sideR, sideG, sideB);
    pushV(bx0, halfT, bz0, sideR * 0.94, sideG * 0.94, sideB * 0.94);
    pushV(bx1, -halfT, bz1, botR, botG, botB);
    pushV(ax0, halfT, az0, sideR, sideG, sideB);
    pushV(bx1, -halfT, bz1, botR, botG, botB);
    pushV(ax1, -halfT, az1, botR * 0.94, botG * 0.94, botB * 0.94);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Contact-Driven Prefractured Adaptive Structural Lattice (Layer 1: Asphalt/Concrete Crust).
 *
 * Replaces scripted emergence animation with real subsurface contact mechanics:
 *   1. Spawns an interlocking polygonal concrete/asphalt slab lattice linked by breakable
 *      structural neighbor bonds + bedrock anchors directly over the subterranean alien.
 *   2. Every 60 Hz step, real subsurface leg/head colliders push upward into bonded tiles,
 *      propagating XPBD-like bending/uplift across neighbor bonds and returning real
 *      material resistance feedback to the alien's joint motors.
 *   3. When contact stress or shear exceeds bond fracture limits, bonds SNAP and the exact
 *      same polygonal tile hands off atomically to a Rapier Dynamic rigid body with real
 *      mass/velocity/spin, bursting MLS-MPM soil + 3D fluid dust + concrete fracture audio.
 */
export function createFractureLattice(ctx, sim) {
  const scope = ctx.resources.createScope('disaster-fracture-lattice');
  const lite = !!ctx.CFG?.mobileLite;
  const lattices = new Map(); // unitId -> lattice record
  let mat = null;
  let depthMat = null;

  function bindVoidTidal(target, key) {
    target.customProgramCacheKey = () => key;
    target.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, craterUniforms(ctx));
      sh.vertexShader = VOID_SINK_VERT_GLSL + 'varying vec3 vLatW;\n' + sh.vertexShader.replace(
        '#include <project_vertex>', `#include <project_vertex>
        vLatW = (modelMatrix * vec4(transformed, 1.0)).xyz;
        if (uVoidCount > 0 && uVoidCfg.x > 0.5 && uVoidCfg.w > 0.001) {
          vLatW = voidTidalDeform(vLatW, modelMatrix[3].xyz, 5.5, 1.0);
          mvPosition = viewMatrix * vec4(vLatW, 1.0);
          gl_Position = projectionMatrix * mvPosition;
        }`
      );
      sh.fragmentShader = VOID_SINK_FRAG_GLSL + 'varying vec3 vLatW;\n' + sh.fragmentShader.replace(
        /void\s+main\s*\(\s*\)\s*\{/, '$&\nif (inVoidDome(vLatW) || outOfSlab(vLatW)) discard;'
      );
    };
  }

  function getMaterial() {
    if (mat) return mat;
    mat = scope.trackMaterial(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.93,
      metalness: 0.04,
      flatShading: true,
    }));
    bindVoidTidal(mat, 'disaster-fracture-lattice');
    depthMat = scope.trackMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    bindVoidTidal(depthMat, 'disaster-fracture-lattice-depth');
    return mat;
  }

  let boundWorld = null;
  function rapier() {
    const res = sim.debris?.getPhysicsWorld?.() || { R: null, world: null };
    if (boundWorld && res.world !== boundWorld) {
      for (const lat of lattices.values()) {
        for (let i = 0; i < lat.tiles.length; i++) lat.tiles[i].body = null;
      }
    }
    boundWorld = res.world;
    return res;
  }

  function disposeLattice(lat) {
    const { world } = rapier();
    for (let i = 0; i < lat.tiles.length; i++) {
      const t = lat.tiles[i];
      t.mesh?.removeFromParent();
      t.geo?.dispose();
      if (t.body && world) {
        try { world.removeRigidBody(t.body); } catch {}
        t.body = null;
      }
    }
    lat.tiles.length = 0;
    lat.bonds.length = 0;
  }

  function removeLattice(unitId) {
    const lat = lattices.get(unitId);
    if (!lat) return false;
    disposeLattice(lat);
    lattices.delete(unitId);
    return true;
  }

  function spawnLattice(unitId, cx, groundY, cz, R = 48, seed = 1) {
    if (sim.inside && !sim.inside(cx, cz)) return null;
    if (lattices.has(unitId)) return lattices.get(unitId);
    while (lattices.size >= MAX_ACTIVE_LATTICES) {
      const firstKey = lattices.keys().next().value;
      disposeLattice(lattices.get(firstKey));
      lattices.delete(firstKey);
    }
    const rand = rng((seed ^ 0x3b71a) >>> 0);
    const tiles = [];
    const bonds = [];
    const ringSpec = lite
      ? [[0.22, 4, 0.11], [0.54, 6, 0.12], [0.84, 7, 0.13]]
      : [[0.20, 5, 0.10], [0.50, 9, 0.115], [0.80, 12, 0.13]];

    let tid = 0;
    for (let rIdx = 0; rIdx < ringSpec.length; rIdx++) {
      const [rFrac, count, sizeFrac] = ringSpec[rIdx];
      const baseOff = rand() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const ang = baseOff + (i / count) * Math.PI * 2 + (rand() - 0.5) * (0.38 / Math.max(1, rIdx + 1));
        const dist = R * rFrac * (0.88 + rand() * 0.24);
        const x = cx + Math.cos(ang) * dist;
        const z = cz + Math.sin(ang) * dist;
        if (sim.inside && !sim.inside(x, z)) continue;
        const gy = ctx.getGroundY?.(x, z) ?? groundY;
        const tileR = clamp(R * sizeFrac * (0.80 + rand() * 0.34), 2.2, 9.5);
        const thick = clamp(R * (0.016 + rand() * 0.012), 0.55, 1.45);
        const onRoad = !!ctx.roadIntel?.isOnGroundCarriageway?.(x, z, 2);
        const geo = buildPolygonSlabGeo(tileR, thick, seed + tid * 73, !onRoad && !!ctx.roadIntel);
        const flushY = gy - thick * 0.52;
        let mesh = null;
        if (ctx.scene) {
          mesh = new THREE.Mesh(geo, getMaterial());
          mesh.customDepthMaterial = depthMat;
          mesh.name = 'disaster-fracture-slab';
          mesh.userData.dyn = true;
          mesh.castShadow = mesh.receiveShadow = true;
          mesh.position.set(x, flushY, z);
          mesh.visible = false; // Stay hidden until actual subsurface uplift/strain breaks the crust
          ctx.scene.add(mesh);
        }
        tiles.push({
          id: tid++,
          ring: rIdx,
          hx: x, hy: flushY, hz: z,
          px: x, py: flushY, pz: z,
          lift: 0, liftVel: 0,
          tiltX: 0, tiltZ: 0,
          radius: tileR, thick,
          mass: Math.max(4500, tileR * tileR * thick * 2300),
          strain: 0,
          fractureLimit: 0.72 + rand() * 0.42 + rIdx * 0.14,
          anchorYield: (0.55 + rand() * 0.35) * Math.max(0.3, ALIEN_TUNING.bondYieldMul || 1),
          detached: false,
          swallowed: false,
          settled: false,
          body: null,
          vx: 0, vy: 0, vz: 0,
          rx: 0, ry: rand() * Math.PI * 2, rz: 0,
          vrx: 0, vry: 0, vrz: 0,
          geo, mesh,
        });
      }
    }

    // Build breakable structural neighbor bonds between adjacent polygonal tiles
    const maxBondDist = R * 0.54;
    for (let i = 0; i < tiles.length; i++) {
      for (let j = i + 1; j < tiles.length; j++) {
        const d = Math.hypot(tiles[i].hx - tiles[j].hx, tiles[i].hz - tiles[j].hz);
        if (d < (tiles[i].radius + tiles[j].radius) * 1.42 && d < maxBondDist) {
          bonds.push({
            a: i, b: j,
            restDist: Math.max(2, d),
            yieldSlope: (0.24 + rand() * 0.16) * Math.max(0.3, ALIEN_TUNING.bondYieldMul || 1),
            broken: false,
          });
        }
      }
    }

    const lat = {
      unitId, cx, groundY, cz, R, seed,
      tiles, bonds,
      brokenBonds: 0,
      detachedCount: 0,
      lastCrackSoundAt: -10,
      lastDustAt: -10,
      born: sim.time,
    };
    lattices.set(unitId, lat);
    return lat;
  }

  function detachTileToRapier(lat, t, impVx, impVy, impVz, spinX, spinZ, impactKind) {
    if (t.detached) return;
    t.detached = true;
    if (t.mesh) t.mesh.visible = true;
    lat.detachedCount++;
    // Break all bonds attached to this tile
    for (let i = 0; i < lat.bonds.length; i++) {
      const b = lat.bonds[i];
      if (!b.broken && (b.a === t.id || b.b === t.id)) {
        b.broken = true;
        lat.brokenBonds++;
      }
    }

    const outDx = t.px - lat.cx, outDz = t.pz - lat.cz;
    const outL = Math.hypot(outDx, outDz) || 1;
    const ox = outDx / outL, oz = outDz / outL;
    // Heavy multi-ton concrete slabs heave upward briefly & crash right back onto the jagged breach rim (zero slow-mo floating!)
    t.vx = clamp(impVx * 0.55 + ox * (2.6 + 0.04 * lat.R), -13, 13);
    t.vy = clamp(Math.max(3.5, impVy * 0.65), 3.5, 11.5);
    t.vz = clamp(impVz * 0.55 + oz * (2.6 + 0.04 * lat.R), -13, 13);
    t.vrx = clamp(spinX * 0.75, -2.4, 2.4);
    t.vry = ((t.id & 1) ? 1 : -1) * 0.35;
    t.vrz = clamp(spinZ * 0.75, -2.4, 2.4);
    t.rx = t.tiltX;
    t.rz = t.tiltZ;

    // Atomic handoff to real Rapier Dynamic RigidBody (same mesh, zero pop, zero duplication!)
    const { R: RAPIER, world } = rapier();
    if (RAPIER && world) {
      try {
        const rbDesc = RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(t.px, t.py, t.pz)
          .setLinvel(t.vx, t.vy, t.vz)
          .setAngvel({ x: t.vrx, y: t.vry, z: t.vrz })
          .setLinearDamping(0.06)
          .setAngularDamping(0.35);
        const body = world.createRigidBody(rbDesc);
        const colDesc = RAPIER.ColliderDesc.cuboid(t.radius * 0.72, t.thick * 0.48, t.radius * 0.72)
          .setFriction(0.85)
          .setRestitution(0.08)
          .setDensity(2.3);
        world.createCollider(colDesc, body);
        t.body = body;
      } catch {
        t.body = null;
      }
    }

    // Layer 2: Elastoplastic MLS-MPM soil erupts directly from the fractured concrete seam
    if (ALIEN_TUNING.mpmEnabled > 0.5) {
      sim.granular?.injectBreakthroughSoil?.(t.px, t.py + t.thick * 0.2, t.pz, t.vx * 0.85, t.vy * 1.15, t.vz * 0.85, t.radius);
    }
    // Layer 3: Contact-driven GPU 3D fluid dust burst from the snapped slab seam (rate-limited & restrained)
    if (sim.time - (lat.lastDustAt ?? -10) > 0.24) {
      lat.lastDustAt = sim.time;
      sim.multiphysics?.emitFractureBurst?.(t.px, t.py + t.thick * 0.4, t.pz, t.vx * 0.28, Math.max(2, t.vy * 0.35), t.vz * 0.28, 'asphalt', t.radius * 0.48);
    }
    // Physics-driven concrete cracking sound (rate-limited so rapid snaps stay crisp & dynamic)
    if (sim.time - lat.lastCrackSoundAt > 0.14) {
      lat.lastCrackSoundAt = sim.time;
      sim.acoustics?.alienEmergeStage?.(impactKind === 'head' ? 'breach' : 'fracture', t.px, t.py, t.pz, Math.max(3.5, lat.R / 9));
    }
  }

  const _feedback = { headResistance: 0, legResistance: [0, 0, 0], fracturedThisStep: 0, maxLift: 0 };
  const _tmpQuat = new THREE.Quaternion();
  const _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

  /**
   * Authoritative 60 Hz Subsurface Collision & Material-Resistance Solver.
   * Alien head/leg colliders physically press upward from beneath the lattice; bonded
   * tiles bulge, tilt, transfer stress via neighbor bonds, push back with material
   * resistance, and fracture into Rapier rigid bodies on yield.
   */
  function solveSubsurfaceContacts(unitId, proxies, dt) {
    _feedback.headResistance = 0;
    _feedback.legResistance[0] = 0;
    _feedback.legResistance[1] = 0;
    _feedback.legResistance[2] = 0;
    _feedback.fracturedThisStep = 0;
    _feedback.maxLift = 0;
    const lat = lattices.get(unitId);
    if (!lat || !proxies || !(dt > 0)) return _feedback;

    const { tiles, bonds } = lat;
    const head = proxies.head;
    const legs = proxies.legs || [];

    // 1) Subsurface collider -> lattice contact forces & material resistance accumulation
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (t.detached || t.swallowed) continue;

      let pushLift = 0;
      let pushTiltX = 0, pushTiltZ = 0;
      let strainAdd = 0;
      let breakTrigger = false;
      let impVx = 0, impVy = 0, impVz = 0, spinX = 0, spinZ = 0;
      let hitKind = 'leg';

      // A) Buried head dome subsurface pressure & breakthrough contact
      if (head) {
        const dx = t.px - head.x, dz = t.pz - head.z;
        const dh = Math.hypot(dx, dz);
        const reach = head.r + t.radius * 0.95;
        if (dh < reach) {
          const domTopY = head.y + Math.sqrt(Math.max(0, reach * reach - dh * dh)) * 0.85;
          const pen = domTopY - (t.hy - t.thick * 0.4);
          if (pen > -head.r * 0.55) {
            const prox = clamp(1 - dh / reach, 0, 1);
            const depthK = clamp((pen + head.r * 0.55) / (head.r * 0.85), 0, 1.8);
            const targetH = Math.max(0, pen * 0.88 + depthK * head.r * 0.14 * prox);
            if (targetH > pushLift) pushLift = targetH;
            const inv = 1 / Math.max(1, dh);
            // Tilt radially outward off the rising dome
            pushTiltX += (dz * inv) * prox * depthK * 0.65;
            pushTiltZ -= (dx * inv) * prox * depthK * 0.65;
            strainAdd += dt * (0.45 + 1.35 * depthK) * prox * (head.pushing ? 1.45 : 0.42);
            _feedback.headResistance += (1 - clamp(t.strain / t.fractureLimit, 0, 0.95)) * prox * depthK * 0.45;
            if (head.pushing && pen > t.thick * 0.72) {
              breakTrigger = true;
              hitKind = 'head';
              impVx = (dx * inv) * (6 + Math.abs(head.vy) * 0.35);
              impVy = Math.max(6, head.vy * 0.65 + 4);
              impVz = (dz * inv) * (6 + Math.abs(head.vy) * 0.35);
              spinX = (dz * inv) * 1.8;
              spinZ = -(dx * inv) * 1.8;
            }
          }
        }
      }

      // B) Each leg's piercing spear tip & knee/shaft pushing upward from below
      for (let li = 0; li < legs.length; li++) {
        const lg = legs[li];
        if (!lg || !lg.pushing) continue;
        // Test spear tip + upper knee/shaft midpoint
        const pts = [
          [lg.tipX, lg.tipY, lg.tipZ, lg.r * 1.35],
          [lg.midX, lg.midY, lg.midZ, lg.r * 1.15],
        ];
        for (let pi = 0; pi < pts.length; pi++) {
          const [cx, cy, cz, cr] = pts[pi];
          const dx = t.px - cx, dz = t.pz - cz;
          const dh = Math.hypot(dx, dz);
          const reach = cr + t.radius * 1.18;
          if (dh < reach) {
            const pen = (cy + cr * 0.65) - (t.hy - t.thick * 0.5);
            if (pen > -cr * 1.2) {
              const prox = clamp(1 - dh / reach, 0, 1);
              const depthK = clamp((pen + cr * 1.2) / (cr * 1.8), 0, 2.0);
              const targetH = Math.max(0, pen * 0.95 + depthK * cr * 0.24 * prox);
              if (targetH > pushLift) pushLift = targetH;
              const inv = 1 / Math.max(1, dh);
              pushTiltX += (dz * inv) * prox * depthK * 0.85;
              pushTiltZ -= (dx * inv) * prox * depthK * 0.85;
              strainAdd += dt * (1.15 + 2.4 * depthK) * prox;
              _feedback.legResistance[li] += (1 - clamp(t.strain / t.fractureLimit, 0, 0.92)) * prox * depthK * 0.72;
              if (pen > t.thick * 0.45 && t.strain >= t.fractureLimit * 0.68) {
                breakTrigger = true;
                hitKind = 'leg';
                impVx = lg.vx * 0.35 + (dx * inv) * 5.5;
                impVy = Math.max(6.5, lg.vy * 0.45 + 6.5);
                impVz = lg.vz * 0.35 + (dz * inv) * 5.5;
                spinX = (dz * inv) * 2.4;
                spinZ = -(dx * inv) * 2.4;
              }
            }
          }
        }
      }

      // Apply plastic+elastic uplift to bonded tile
      if (pushLift > t.lift) {
        t.lift += (pushLift - t.lift) * clamp(dt * 12, 0, 1);
      } else {
        // Partial elastic recovery toward plastic set (concrete doesn't snap back like rubber!)
        const plasticFloor = t.strain * 1.8;
        t.lift += (Math.max(plasticFloor, pushLift) - t.lift) * clamp(dt * 2.2, 0, 1);
      }
      t.tiltX += (clamp(pushTiltX, -0.78, 0.78) - t.tiltX) * clamp(dt * 10, 0, 1);
      t.tiltZ += (clamp(pushTiltZ, -0.78, 0.78) - t.tiltZ) * clamp(dt * 10, 0, 1);
      // During pure subsurface pressure (no piercing breach yet), slabs bulge & crack in place without exploding early!
      const allowDetach = !proxies.pressureOnly;
      t.strain = allowDetach ? (t.strain + strainAdd) : Math.min(t.fractureLimit * 0.78, t.strain + strainAdd * 0.65);

      if (allowDetach && (breakTrigger || t.strain >= t.fractureLimit)) {
        detachTileToRapier(lat, t, impVx, impVy, impVz, spinX, spinZ, hitKind);
        _feedback.fracturedThisStep++;
      }
    }

    // 2) XPBD-style neighbor bond propagation (2 iterations): pulls adjacent slabs into jagged fractured dome
    for (let it = 0; it < 2; it++) {
      for (let i = 0; i < bonds.length; i++) {
        const b = bonds[i];
        if (b.broken) continue;
        const ta = tiles[b.a], tb = tiles[b.b];
        if (!ta || !tb || ta.detached || tb.detached || ta.swallowed || tb.swallowed) { b.broken = true; lat.brokenBonds++; continue; }
        const dl = tb.lift - ta.lift;
        const slope = Math.abs(dl) / b.restDist;
        if (slope > b.yieldSlope) {
          b.broken = true;
          lat.brokenBonds++;
          ta.strain += 0.14;
          tb.strain += 0.14;
          continue;
        }
        const corr = dl * 0.24;
        ta.lift += corr;
        tb.lift -= corr;
        const invD = 1 / b.restDist;
        const nx = (tb.hx - ta.hx) * invD, nz = (tb.hz - ta.hz) * invD;
        ta.tiltX = clamp(ta.tiltX + nz * corr * 0.04, -0.75, 0.75);
        ta.tiltZ = clamp(ta.tiltZ - nx * corr * 0.04, -0.75, 0.75);
      }
    }

    // 3) Sync bonded tile transforms & micro-tremor jitter from active contact strain
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      if (t.detached || t.swallowed) continue;
      const trem = t.strain > 0.02 ? Math.sin(sim.time * 38 + t.id * 2.1) * 0.18 * clamp(t.strain, 0, 1) : 0;
      t.py = t.hy + t.lift + trem;
      if (t.lift > _feedback.maxLift) _feedback.maxLift = t.lift;
      if (t.mesh) {
        if (!t.mesh.visible && (t.lift > 0.28 || (t.lift > 0.14 && t.strain > 0.35))) t.mesh.visible = true;
        t.mesh.position.set(t.px, t.py, t.pz);
        t.mesh.rotation.set(t.tiltX, t.ry, t.tiltZ, 'YXZ');
      }
    }

    _feedback.headResistance = clamp(_feedback.headResistance, 0, 1);
    for (let li = 0; li < 3; li++) _feedback.legResistance[li] = clamp(_feedback.legResistance[li], 0, 1);
    return _feedback;
  }

  const _latKin = {};
  function step(dt) {
    if (!(dt > 0) || !lattices.size) return;
    const { world } = rapier();
    const wells = sim.gravityWells || [];
    for (const lat of lattices.values()) {
      for (let i = lat.tiles.length - 1; i >= 0; i--) {
        const t = lat.tiles[i];
        if (!t.detached || t.swallowed) continue;

        let swallowed = false;
        let pulled = false;
        if (wells.length && ALIEN_TUNING.dbgAttraction > 0.5) {
          const clipOn = ALIEN_TUNING.dbgClip > 0.5;
          for (let wi = 0; wi < wells.length; wi++) {
            const w = wells[wi];
            if (!w.active) continue;
            const dH = Math.hypot(w.x - t.px, w.z - t.pz);
            if (dH >= w.pullRadius) continue;
            const lv0 = t.body ? t.body.linvel() : { x: t.vx, y: t.vy, z: t.vz };
            const kin = evalGravityKinematics(t.px, t.py, t.pz, lv0.x, lv0.y, lv0.z, w, 1.05, dt, _latKin);
            if (clipOn && sweptHitAnomaly(evalAnomalySDF, t.prevPx ?? t.px, t.prevPy ?? t.py, t.prevPz ?? t.pz, t.px, t.py, t.pz, w, 0.02)) {
              swallowed = true;
              w.notifyGulp?.(0.18);
              break;
            }
            if (dH > 1) {
              pulled = true;
              t.settled = false;
              let nvx = lv0.x + kin.ax * dt, nvy = lv0.y + kin.ay * dt, nvz = lv0.z + kin.az * dt;
              const sp = Math.hypot(nvx, nvy, nvz);
              if (sp > kin.maxSpeed) { const kS = kin.maxSpeed / sp; nvx *= kS; nvy *= kS; nvz *= kS; }
              if (clipOn && sweptHitAnomaly(evalAnomalySDF, t.px, t.py, t.pz, t.px + nvx * dt, t.py + nvy * dt, t.pz + nvz * dt, w, 0.02)) {
                swallowed = true;
                w.notifyGulp?.(0.18);
                break;
              }
              if (t.body) {
                t.body.wakeUp?.();
                t.body.setLinvel({ x: nvx, y: nvy, z: nvz }, true);
              } else {
                t.vx = nvx; t.vy = nvy; t.vz = nvz;
              }
            }
          }
        }

        if (swallowed) {
          // NEVER splice lat.tiles — lat.bonds indexes directly into lat.tiles (b.a / b.b)!
          t.swallowed = true;
          t.mesh?.removeFromParent();
          t.mesh = null;
          t.geo?.dispose();
          t.geo = null;
          if (t.body && world) { try { world.removeRigidBody(t.body); } catch {} t.body = null; }
          continue;
        }

        t.prevPx = t.px; t.prevPy = t.py; t.prevPz = t.pz;
        if (t.body) {
          const p = t.body.translation();
          const q = t.body.rotation();
          t.px = p.x; t.py = p.y; t.pz = p.z;
          const onSlab = !sim.inside || sim.inside(t.px, t.pz);
          if (!onSlab) {
            t.swallowed = true;
            t.mesh?.removeFromParent(); t.mesh = null;
            t.geo?.dispose(); t.geo = null;
            try { world.removeRigidBody(t.body); } catch {}
            t.body = null;
            continue;
          }
          // Ground floor safety clamp (in case slab rolls off pooled 64 m Rapier heightfield patch)
          if (onSlab) {
            const gy = ctx.getGroundY?.(t.px, t.pz) ?? lat.groundY;
            if (t.py < gy + t.thick * 0.35 && !pulled) {
              t.py = gy + t.thick * 0.35;
              const lv = t.body.linvel();
              t.body.setTranslation({ x: t.px, y: t.py, z: t.pz }, true);
              if (lv.y < 0) t.body.setLinvel({ x: lv.x * 0.42, y: 0, z: lv.z * 0.42 }, true);
            }
          }
          if (t.mesh) {
            t.mesh.position.set(t.px, t.py, t.pz);
            t.mesh.quaternion.set(q.x, q.y, q.z, q.w);
          }
        } else {
          if (t.settled && !pulled) continue;
          t.vy -= (pulled ? 4.0 : 15.0) * dt;
          t.px += t.vx * dt; t.py += t.vy * dt; t.pz += t.vz * dt;
          t.rx += t.vrx * dt; t.ry += t.vry * dt; t.rz += t.vrz * dt;
          const onSlabB = !sim.inside || sim.inside(t.px, t.pz);
          if (!onSlabB) {
            t.swallowed = true;
            t.mesh?.removeFromParent(); t.mesh = null;
            t.geo?.dispose(); t.geo = null;
            continue;
          }
          const gy = onSlabB ? (ctx.getGroundY?.(t.px, t.pz) ?? lat.groundY) : -120;
          if (!pulled && t.py <= gy + t.thick * 0.35 && t.vy <= 0) {
            t.py = gy + t.thick * 0.35;
            t.vx *= 0.38; t.vz *= 0.38; t.vy = 0;
            t.vrx *= 0.35; t.vry *= 0.35; t.vrz *= 0.35;
            if (Math.hypot(t.vx, t.vz) < 0.25) t.settled = true;
          }
          if (t.mesh) {
            t.mesh.position.set(t.px, t.py, t.pz);
            _tmpEuler.set(t.rx, t.ry, t.rz, 'YXZ');
            _tmpQuat.setFromEuler(_tmpEuler);
            t.mesh.quaternion.copy(_tmpQuat);
          }
        }
      }
    }
  }

  function hasDynamicBodies() {
    for (const lat of lattices.values()) {
      if (lat.detachedCount > 0) return true;
    }
    return false;
  }

  function reset() {
    for (const lat of lattices.values()) disposeLattice(lat);
    lattices.clear();
  }

  scope.trackCleanup(reset);

  return {
    spawnLattice,
    removeLattice,
    solveSubsurfaceContacts,
    step,
    hasDynamicBodies,
    reset,
    dispose: scope.dispose,
    stats: () => {
      let tiles = 0, detached = 0, brokenBonds = 0;
      for (const lat of lattices.values()) {
        tiles += lat.tiles.length;
        detached += lat.detachedCount;
        brokenBonds += lat.brokenBonds;
      }
      return { lattices: lattices.size, tiles, detached, brokenBonds };
    },
  };
}
