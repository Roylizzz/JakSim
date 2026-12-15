import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector2, Vector4 } from 'three';
import { advanceColumn, circulate, seedThermal } from '../src/disaster/nuclear-cloud.js';
import { DISASTERS } from '../src/disaster/simulation.js';
import { displaceCloud } from '../src/atmosphere/plume-response.js';

// A visual-only fixture: run the art clock and sprite batch independently
// from city simulation, terrain, and the renderer.
function cloud(name, seed, lite) {
  const e = { ...DISASTERS[name], seed, x: 0, y: 15, z: 0 };
  const sprites = [];
  const c = seedThermal(e, lite, () => {
    const p = { life: e.lifetime };
    sprites.push(p);
    return p;
  }, n => assert.equal(n, lite ? 104 : 208));
  const weather = x => { x.wx = 1; x.wz = -.35; x.rain = .08; };
  const shear = () => .8;
  let tick = 0;
  return { e, c, sprites, at(t) {
    while (tick < Math.round(t * 60)) {
      tick++;
      advanceColumn(c, tick / 60, 1 / 60, tick, weather, shear);
    }
    for (const p of sprites) {
      p.age = tick / 60;
      circulate(p, 1 / 60, tick, weather, shear, false);
    }
  }};
}

test('CROWN keeps a connected condensation layer band around the head in both fallback budgets', () => {
  for (const name of ['localized', 'regional']) for (const lite of [false, true]) {
    for (const seed of [1, 37, 63, 177]) {
      const { e, c, sprites, at } = cloud(name, seed, lite);
      assert.equal(sprites.length, lite ? 104 : 208);
      const rim = sprites.filter(p => p.event.collar);
      assert.ok(rim.length >= 10);
      at(.5);
      assert.ok(rim.every(p => p.intensity === 0), 'no separate ring at ignition');
      for (const t of [6, 9, 13, 20, 35]) {
        at(t);
        for (const p of sprites) {
          const code = Math.floor(Math.fround(p.haze));
          assert.equal(!!(code & 64), name === 'regional');
          assert.equal(!!(code & 32), p.event.collar);
          assert.ok([p.radius,p.x,p.y,p.z,p.intensity,p.heat].every(Number.isFinite));
        }
        const angles = [];
        for (const p of rim) {
          assert.ok(Math.abs(p.y - e.y - c.ringY) <= c.ringTube + c.ringBulge + 1e-6, 'sits on its condensation layer');
          assert.ok(p.event.role === 2 && p.intensity >= 0);
          const x = p.x-e.x-p.vy, z = p.z-e.z-p.vz, r = Math.hypot(x,z);
          assert.ok(r >= c.ringIn - 1e-6 && r <= c.ringOut + 1e-6, 'within the layer band');
          angles.push(Math.atan2(z,x));
        }
        angles.sort((a,b) => a-b);
        angles.push(angles[0]+Math.PI*2);
        for (let i=1; i<angles.length; i++)
          assert.ok(angles[i]-angles[i-1] < .74, 'no large gap across the azimuth seam');
      }
    }
  }
});

test('Class II develops a broader rolling head without a different opening silhouette', () => {
  for (const seed of [1, 37, 63, 177]) {
    const a = cloud('localized', seed, true), b = cloud('regional', seed, true);
    for (const art of [a,b]) {
      art.at(.5);
      assert.equal(art.c.wide, art.c.span);
      art.at(9);
    }
    const ratio = (b.c.wide / b.c.span) / (a.c.wide / a.c.span);
    assert.ok(ratio > 1.09 && ratio < 1.25);
    const first = a.c.rotation, second = b.c.rotation;
    a.at(15);
    b.at(15);
    assert.ok(b.c.rotation > second && b.c.rotation - second < a.c.rotation - first);
  }
});

test('3D oblique meteor entry shoves cumulus clouds perpendicular to trajectory and along entry momentum', () => {
  const mkU = () => ({
    uPlume: { value: [new Vector4()] },
    uPlumeTop: { value: [new Vector4()] },
    uAirPulse: { value: [new Vector4(), new Vector4()] },
    uAirPower: { value: new Vector2() },
    uAirClear: { value: new Vector4() },
    uAirClearP: { value: new Vector4() },
    uMeteorEntryPos: { value: new Vector4(0, 0, 0, 31) },
    uMeteorEntryDir: { value: new Vector4(0.6, -0.8, 0, 0) },
    uMeteorEntryK: { value: new Vector4(1.25, 1800, 1.2, 1) },
  });
  // Cloud sitting east (+Z offset from the X-Y trajectory plane) at cloud deck altitude y = 418 m
  const southCloud = { x: -300, z: 95, baseY: 418, effR: 180 };
  const northCloud = { x: -300, z: -95, baseY: 418, effR: 180 };
  const u = mkU();
  for (let i = 0; i < 30; i++) {
    displaceCloud(southCloud, u, 1 / 30);
    displaceCloud(northCloud, u, 1 / 30);
  }
  assert.ok(southCloud.plumeZ > 25, `cloud on +Z side pushed +Z away from tunnel: ${southCloud.plumeZ}`);
  assert.ok(northCloud.plumeZ < -25, `cloud on -Z side pushed -Z away from tunnel: ${northCloud.plumeZ}`);
  assert.ok(southCloud.plumeX > 10 && northCloud.plumeX > 10, 'both clouds receive forward +X momentum drag along entry vector');
});
