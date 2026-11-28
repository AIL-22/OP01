/* config.js — Pure configuration, difficulty curve and helpers.
 * No THREE dependency so it can be loaded in Node for logic tests.
 * Works as a classic browser script (attaches to globalThis.Flappy).
 */
(function (g) {
  'use strict';

  var F = g.Flappy = g.Flappy || {};

  F.CONFIG = {
    // Physics (world units, seconds)
    GRAVITY: -26,
    FLAP: 9.0,
    MAX_FALL: -15,

    // Bird
    BIRD_RADIUS: 0.55,
    BIRD_X: -4.0,
    ROT_FACTOR: 0.055,
    ROT_UP_MAX: 0.55,
    ROT_DOWN_MAX: 1.15,

    // World bounds
    GROUND_Y: 0,
    CEILING_Y: 11,

    // Pipes
    PIPE_RADIUS: 0.8,
    PIPE_WIDTH: 1.6,
    PIPE_SPEED_BASE: 4.0,
    PIPE_SPEED_MAX_ADD: 2.6,
    PIPE_SPEED_PER_SCORE: 0.11,
    GAP_BASE: 3.7,
    GAP_MIN: 2.7,
    GAP_PER_SCORE: 0.045,
    PIPE_SPACING: 6.5,
    SPAWN_X: 15,
    RECYCLE_X: -16,

    // Difficulty / gap margins
    GAP_MARGIN: 1.0,

    // Storage key
    STORAGE_KEY: 'flappy3d.best'
  };

  // Returns { speed, gap } for a given score. Monotonic and clamped to fair bounds.
  F.difficulty = function (score) {
    var c = F.CONFIG;
    var s = Math.max(0, score | 0);
    var speed = c.PIPE_SPEED_BASE + Math.min(s * c.PIPE_SPEED_PER_SCORE, c.PIPE_SPEED_MAX_ADD);
    var gap = Math.max(c.GAP_MIN, c.GAP_BASE - s * c.GAP_PER_SCORE);
    return { speed: speed, gap: gap };
  };

  // Random gap center within fair vertical bounds for the given score.
  // rng must be a function returning [0,1).
  F.randomGap = function (rng, score) {
    var c = F.CONFIG;
    var gap = F.difficulty(score).gap;
    var centerMin = c.GROUND_Y + gap / 2 + c.GAP_MARGIN;
    var centerMax = c.CEILING_Y - gap / 2 - c.GAP_MARGIN;
    if (centerMax < centerMin) centerMax = centerMin;
    return centerMin + (centerMax - centerMin) * rng();
  };

  // True when the pipe's trailing edge has passed the bird and it has not scored yet.
  F.isPipePassed = function (pipe, birdX) {
    return !pipe.scored && (pipe.x + pipe.w / 2) < birdX;
  };

  // Deterministic PRNG (mulberry32) — useful for reproducible tests.
  F.mulberry32 = function (seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Clamp helper.
  F.clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
})(typeof globalThis !== 'undefined' ? globalThis : this);