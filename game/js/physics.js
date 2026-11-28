/* physics.js — Frame-rate-independent bird physics (pure, no THREE). */
(function (g) {
  'use strict';

  var F = g.Flappy = g.Flappy || {};

  function PhysicsSystem(cfg) {
    this.cfg = cfg || F.CONFIG;
    this.vy = 0;
    this.rotation = 0;
    this.scaleX = 1;
    this.scaleY = 1;
  }

  PhysicsSystem.prototype.reset = function () {
    this.vy = 0;
    this.rotation = 0;
    this.scaleX = 1;
    this.scaleY = 1;
  };

  // Integrate gravity for dt seconds and clamp the fall speed. Returns new vy.
  PhysicsSystem.prototype.applyGravity = function (vy, dt) {
    vy += this.cfg.GRAVITY * dt;
    if (vy < this.cfg.MAX_FALL) vy = this.cfg.MAX_FALL;
    return vy;
  };

  // Upward impulse applied on flap.
  PhysicsSystem.prototype.flapImpulse = function () {
    return this.cfg.FLAP;
  };

  // Map vertical velocity to a target rotation (radians, + = nose up).
  PhysicsSystem.prototype.updateRotation = function (vy) {
    var t = vy * this.cfg.ROT_FACTOR;
    this.rotation = F.clamp(t, -this.cfg.ROT_DOWN_MAX, this.cfg.ROT_UP_MAX);
    return this.rotation;
  };

  // Squash & stretch based on vertical speed (volume-ish preserving).
  PhysicsSystem.prototype.updateScale = function (vy) {
    var maxAbs = Math.abs(this.cfg.MAX_FALL) || 1;
    var speed = Math.min(Math.abs(vy) / maxAbs, 1);
    this.scaleY = 1 + speed * 0.18;
    this.scaleX = 1 - speed * 0.12;
    return { x: this.scaleX, y: this.scaleY };
  };

  F.PhysicsSystem = PhysicsSystem;
})(typeof globalThis !== 'undefined' ? globalThis : this);