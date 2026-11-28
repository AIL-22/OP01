/* collision.js — Circle-vs-AABB collision and ground checks (pure, no THREE). */
(function (g) {
  'use strict';

  var F = g.Flappy = g.Flappy || {};

  function CollisionSystem(cfg) {
    this.cfg = cfg || F.CONFIG;
  }

  // Circle (cx,cy,r) vs axis-aligned rect (rx,ry,rw,rh). Returns boolean.
  CollisionSystem.circleRect = function (cx, cy, r, rx, ry, rw, rh) {
    var nx = Math.max(rx, Math.min(cx, rx + rw));
    var ny = Math.max(ry, Math.min(cy, ry + rh));
    var dx = cx - nx;
    var dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  };

  // Returns 'pipe' | 'ground' | null for a bird circle vs a pipe and the ground.
  // pipe: { x (center), w (width), gapCenter, gapSize }
  CollisionSystem.prototype.check = function (bird, pipe) {
    var c = this.cfg;
    var r = bird.r != null ? bird.r : c.BIRD_RADIUS;
    var bx = bird.x;
    var by = bird.y;

    // Ground
    if (by - r <= c.GROUND_Y) return 'ground';
    // Ceiling (safety)
    if (by + r >= c.CEILING_Y) return 'pipe';

    if (pipe) {
      var halfW = pipe.w / 2;
      var rx = pipe.x - halfW;
      var ry = 0;
      var rw = pipe.w;

      var gapTop = pipe.gapCenter + pipe.gapSize / 2;   // bottom of the top pipe
      var gapBottom = pipe.gapCenter - pipe.gapSize / 2; // top of the bottom pipe

      // Top pipe: from gapTop up to the ceiling
      var topH = c.CEILING_Y - gapTop;
      if (topH > 0 && CollisionSystem.circleRect(bx, by, r, rx, gapTop, rw, topH)) {
        return 'pipe';
      }
      // Bottom pipe: from ground up to gapBottom
      var botH = gapBottom - c.GROUND_Y;
      if (botH > 0 && CollisionSystem.circleRect(bx, by, r, rx, c.GROUND_Y, rw, botH)) {
        return 'pipe';
      }
    }
    return null;
  };

  F.CollisionSystem = CollisionSystem;
})(typeof globalThis !== 'undefined' ? globalThis : this);