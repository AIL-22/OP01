/* logic.test.js — Node logic tests (no WebGL / no THREE).
 * Loads the pure logic scripts into the global scope and asserts behaviour.
 * Run: node game/tests/logic.test.js
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const jsDir = path.join(__dirname, '..', 'js');
function load(file) {
  const code = fs.readFileSync(path.join(jsDir, file), 'utf8');
  vm.runInThisContext(code, { filename: file });
}

load('config.js');
load('physics.js');
load('collision.js');
load('score.js');

const F = globalThis.Flappy;
assert.ok(F, 'Flappy namespace should exist');
assert.ok(F.CONFIG, 'CONFIG should exist');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  \u2713 ' + name);
  } catch (e) {
    console.error('  \u2717 ' + name);
    console.error('    ' + e.message);
    process.exitCode = 1;
  }
}

console.log('Flappy 3D — logic tests');

// ---------- Physics ----------
test('gravity accelerates downward and clamps at max fall', () => {
  const p = new F.PhysicsSystem();
  let vy = 0;
  for (let i = 0; i < 1000; i++) vy = p.applyGravity(vy, 1 / 60);
  assert.ok(vy <= F.CONFIG.MAX_FALL + 1e-6, 'vy should not exceed MAX_FALL');
  assert.ok(Math.abs(vy - F.CONFIG.MAX_FALL) < 1e-6, 'vy should reach MAX_FALL');
});

test('gravity is frame-rate independent', () => {
  const p = new F.PhysicsSystem();
  // 1 second in 60 steps of 1/60 vs 30 steps of 1/30
  let a = 0; for (let i = 0; i < 60; i++) a = p.applyGravity(a, 1 / 60);
  let b = 0; for (let i = 0; i < 30; i++) b = p.applyGravity(b, 1 / 30);
  assert.ok(Math.abs(a - b) < 0.05, 'integration should match across frame rates: ' + a + ' vs ' + b);
});

test('flap impulse is positive (upward)', () => {
  const p = new F.PhysicsSystem();
  assert.ok(p.flapImpulse() > 0, 'flap should push up');
});

test('rotation maps up/down velocity within limits', () => {
  const p = new F.PhysicsSystem();
  const up = p.updateRotation(10);
  const down = p.updateRotation(-10);
  assert.ok(up > 0 && up <= F.CONFIG.ROT_UP_MAX + 1e-9, 'up rotation clamped');
  assert.ok(down < 0 && down >= -F.CONFIG.ROT_DOWN_MAX - 1e-9, 'down rotation clamped');
});

test('squash and stretch preserves volume roughly', () => {
  const p = new F.PhysicsSystem();
  const s = p.updateScale(F.CONFIG.MAX_FALL);
  assert.ok(s.y > 1 && s.x < 1, 'stretch vertically, squash horizontally');
});

// ---------- Collision ----------
test('circleRect detects overlap and miss', () => {
  assert.strictEqual(F.CollisionSystem.circleRect(0, 0, 0.5, -1, -1, 2, 2), true, 'inside');
  assert.strictEqual(F.CollisionSystem.circleRect(5, 5, 0.5, -1, -1, 2, 2), false, 'far away');
  // edge touch
  assert.strictEqual(F.CollisionSystem.circleRect(1.5, 0, 0.5, -1, -1, 2, 2), true, 'touching edge');
});

test('collision with pipe body is detected', () => {
  const c = new F.CollisionSystem();
  const pipe = { x: 0, w: 1.6, gapCenter: 5.5, gapSize: 3.7 };
  // bird inside the top pipe region
  const hitTop = c.check({ x: 0, y: 9.5, r: 0.55 }, pipe);
  assert.strictEqual(hitTop, 'pipe', 'top pipe hit');
  // bird inside the bottom pipe region
  const hitBot = c.check({ x: 0, y: 1.0, r: 0.55 }, pipe);
  assert.strictEqual(hitBot, 'pipe', 'bottom pipe hit');
});

test('collision passes cleanly through the gap', () => {
  const c = new F.CollisionSystem();
  const pipe = { x: 0, w: 1.6, gapCenter: 5.5, gapSize: 3.7 };
  const res = c.check({ x: 0, y: 5.5, r: 0.55 }, pipe);
  assert.strictEqual(res, null, 'center of gap is safe');
});

test('ground collision is detected', () => {
  const c = new F.CollisionSystem();
  const res = c.check({ x: 0, y: F.CONFIG.GROUND_Y + 0.2, r: 0.55 }, null);
  assert.strictEqual(res, 'ground', 'near ground collides');
});

// ---------- Score ----------
test('score increments and persists best', () => {
  let store = {};
  const storage = {
    get: (k) => (k in store ? store[k] : null),
    set: (k, v) => { store[k] = String(v); } // mimic localStorage (strings)
  };
  const s = new F.ScoreManager(storage, 'test.best');
  assert.strictEqual(s.score, 0);
  s.addPoint(); s.addPoint(); s.addPoint();
  assert.strictEqual(s.score, 3);
  assert.strictEqual(s.best, 3);
  assert.strictEqual(store['test.best'], '3', 'best persisted as string');

  // reload -> best restored
  const s2 = new F.ScoreManager(storage, 'test.best');
  assert.strictEqual(s2.best, 3, 'best restored from storage');
  assert.strictEqual(s2.score, 0, 'score resets on new session');
});

test('storage failure is handled gracefully', () => {
  const bad = { get() { throw new Error('nope'); }, set() { throw new Error('nope'); } };
  const s = new F.ScoreManager(bad, 'x');
  s.addPoint();
  assert.strictEqual(s.score, 1, 'score still works without storage');
});

// ---------- Difficulty / gap generation ----------
test('difficulty increases speed and shrinks gap monotonically', () => {
  let prev = F.difficulty(0);
  for (let sc = 1; sc <= 30; sc++) {
    const d = F.difficulty(sc);
    assert.ok(d.speed >= prev.speed - 1e-9, 'speed non-decreasing');
    assert.ok(d.gap <= prev.gap + 1e-9, 'gap non-increasing');
    assert.ok(d.gap >= F.CONFIG.GAP_MIN - 1e-9, 'gap never below minimum');
    prev = d;
  }
});

test('randomGap stays within fair vertical bounds', () => {
  const rng = F.mulberry32(12345);
  for (let sc = 0; sc <= 40; sc += 5) {
    const gap = F.difficulty(sc).gap;
    for (let i = 0; i < 200; i++) {
      const gc = F.randomGap(rng, sc);
      const top = gc + gap / 2;
      const bot = gc - gap / 2;
      assert.ok(bot >= F.CONFIG.GROUND_Y, 'gap bottom above ground');
      assert.ok(top <= F.CONFIG.CEILING_Y, 'gap top below ceiling');
    }
  }
});

test('isPipePassed triggers once and respects trailing edge', () => {
  const pipe = { x: 0, w: 1.6, scored: false };
  // bird to the left of the pipe -> not passed yet
  assert.strictEqual(F.isPipePassed(pipe, -4), false);
  // move pipe left past the bird
  pipe.x = -10;
  assert.strictEqual(F.isPipePassed(pipe, -4), true);
  pipe.scored = true;
  assert.strictEqual(F.isPipePassed(pipe, -4), false, 'already scored -> false');
});

// ---------- Summary ----------
console.log('\n' + passed + ' tests passed' + (process.exitCode ? ' (with failures)' : ''));
if (!process.exitCode) console.log('All logic tests passed \u2705');