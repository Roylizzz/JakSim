import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceColumn, circulate, seedThermal } from '../src/disaster/nuclear-cloud.js';
import { DISASTERS } from '../src/disaster/simulation.js';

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

test('CROWN keeps a connected upper collar under the cap in both fallback budgets', () => {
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
        const neck = e.y + c.capY - .9*c.minor;
        for (const p of sprites) {
          const code = Math.floor(Math.fround(p.haze));
          assert.equal(!!(code & 64), name === 'regional');
          assert.equal(!!(code & 32), p.event.collar);
          assert.ok([p.radius,p.x,p.y,p.z,p.intensity,p.heat].every(Number.isFinite));
        }
        const angles = [];
        for (const p of rim) {
          assert.ok(p.y < neck && p.y > neck - c.stemR, 'tracks the moving lip, not a fraction of altitude');
          assert.ok(p.intensity > 0 && p.event.role === 2);
          const x = p.x-e.x-p.vy, z = p.z-e.z-p.vz;
          assert.ok(Math.hypot(x,z)-p.radius < 1.3*c.stemR, 'joins the stem');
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
