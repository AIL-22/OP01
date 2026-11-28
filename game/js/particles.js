/* particles.js — Pooled particle bursts (THREE r128). */
(function (g) {
  'use strict';

  var F = g.Flappy = g.Flappy || {};

  function ParticleSystem(scene, poolSize) {
    this.scene = scene;
    this.poolSize = poolSize || 70;
    this.pool = [];
    this.geo = new THREE.SphereGeometry(0.12, 6, 5);
    this._build();
  }

  ParticleSystem.prototype._build = function () {
    for (var i = 0; i < this.poolSize; i++) {
      var mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
      var mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.pool.push({
        mesh: mesh, mat: mat,
        active: false,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1,
        gravity: 0, spin: 0
      });
    }
  };

  ParticleSystem.prototype._acquire = function () {
    for (var i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].active) return this.pool[i];
    }
    return null;
  };

  // Generic burst.
  // opts: { count, color, speed, spread, gravity, life, size, dirX, dirY }
  ParticleSystem.prototype.burst = function (x, y, z, opts) {
    opts = opts || {};
    var count = opts.count || 10;
    var color = opts.color != null ? opts.color : 0xffffff;
    var speed = opts.speed != null ? opts.speed : 4;
    var spread = opts.spread != null ? opts.spread : Math.PI * 2;
    var gravity = opts.gravity != null ? opts.gravity : -6;
    var life = opts.life != null ? opts.life : 0.7;
    var size = opts.size != null ? opts.size : 1;
    var dirX = opts.dirX != null ? opts.dirX : 0;
    var dirY = opts.dirY != null ? opts.dirY : 0;
    var baseAng = Math.atan2(dirY, dirX);

    for (var i = 0; i < count; i++) {
      var p = this._acquire();
      if (!p) break;
      var ang = baseAng + (Math.random() - 0.5) * spread;
      var sp = speed * (0.5 + Math.random() * 0.8);
      p.active = true;
      p.mesh.visible = true;
      p.mesh.position.set(x, y, z);
      p.baseScale = size * (0.6 + Math.random() * 0.8);
      p.mesh.scale.setScalar(p.baseScale);
      p.mat.color.setHex(color);
      p.mat.opacity = 1;
      p.vx = Math.cos(ang) * sp;
      p.vy = Math.sin(ang) * sp;
      p.vz = (Math.random() - 0.5) * sp * 0.4;
      p.gravity = gravity;
      p.life = life * (0.7 + Math.random() * 0.6);
      p.maxLife = p.life;
      p.spin = (Math.random() - 0.5) * 8;
    }
  };

  ParticleSystem.prototype.flap = function (x, y) {
    this.burst(x - 0.3, y, 0.1, { count: 6, color: 0xffffff, speed: 2.5, spread: 1.4, gravity: -2, life: 0.45, size: 0.7, dirX: -1, dirY: -0.3 });
  };

  ParticleSystem.prototype.score = function (x, y) {
    this.burst(x, y, 0.2, { count: 14, color: 0xffe066, speed: 5, spread: Math.PI * 2, gravity: -4, life: 0.7, size: 0.9 });
  };

  ParticleSystem.prototype.crash = function (x, y) {
    this.burst(x, y, 0.2, { count: 26, color: 0xff7043, speed: 7, spread: Math.PI * 2, gravity: -10, life: 0.9, size: 1.1 });
    this.burst(x, y, 0.2, { count: 12, color: 0xffffff, speed: 4, spread: Math.PI * 2, gravity: -6, life: 0.6, size: 0.7 });
  };

  ParticleSystem.prototype.update = function (dt) {
    for (var i = 0; i < this.pool.length; i++) {
      var p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.z += p.spin * dt;
      var t = p.life / p.maxLife;
      p.mat.opacity = t;
      p.mesh.scale.setScalar(p.baseScale * (0.4 + t * 0.9));
    }
  };

  ParticleSystem.prototype.reset = function () {
    for (var i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
      this.pool[i].mesh.visible = false;
    }
  };

  F.ParticleSystem = ParticleSystem;
})(typeof globalThis !== 'undefined' ? globalThis : this);