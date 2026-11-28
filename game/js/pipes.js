/* pipes.js — Pooled 3D green pipes (THREE r128). */
(function (g) {
  'use strict';

  var F = g.Flappy = g.Flappy || {};

  function PipeManager(scene, poolSize) {
    this.scene = scene;
    this.poolSize = poolSize || 8;
    this.pipes = [];
    this._buildMaterials();
    this._buildPool();
  }

  PipeManager.prototype._buildMaterials = function () {
    this.bodyMat = new THREE.MeshStandardMaterial({ color: 0x2fae4a, roughness: 0.45, metalness: 0.15 });
    this.rimMat = new THREE.MeshStandardMaterial({ color: 0x1f8a38, roughness: 0.4, metalness: 0.2 });
    this.bodyGeo = new THREE.CylinderGeometry(F.CONFIG.PIPE_RADIUS, F.CONFIG.PIPE_RADIUS, 1, 18);
    this.rimGeo = new THREE.CylinderGeometry(F.CONFIG.PIPE_RADIUS * 1.22, F.CONFIG.PIPE_RADIUS * 1.22, 0.42, 18);
  };

  PipeManager.prototype._makePipe = function () {
    var group = new THREE.Group();

    var topBody = new THREE.Mesh(this.bodyGeo, this.bodyMat);
    topBody.castShadow = true; topBody.receiveShadow = true;
    group.add(topBody);

    var topRim = new THREE.Mesh(this.rimGeo, this.rimMat);
    topRim.castShadow = true; topRim.receiveShadow = true;
    group.add(topRim);

    var botBody = new THREE.Mesh(this.bodyGeo, this.bodyMat);
    botBody.castShadow = true; botBody.receiveShadow = true;
    group.add(botBody);

    var botRim = new THREE.Mesh(this.rimGeo, this.rimMat);
    botRim.castShadow = true; botRim.receiveShadow = true;
    group.add(botRim);

    group.visible = false;
    this.scene.add(group);

    return {
      group: group,
      topBody: topBody, topRim: topRim,
      botBody: botBody, botRim: botRim,
      active: false, x: 0, w: F.CONFIG.PIPE_WIDTH,
      gapCenter: 0, gapSize: 0, scored: false
    };
  };

  PipeManager.prototype._buildPool = function () {
    for (var i = 0; i < this.poolSize; i++) {
      this.pipes.push(this._makePipe());
    }
  };

  PipeManager.prototype._layout = function (p) {
    var c = F.CONFIG;
    var gapTop = p.gapCenter + p.gapSize / 2;
    var gapBottom = p.gapCenter - p.gapSize / 2;

    var topH = Math.max(0.01, c.CEILING_Y - gapTop);
    p.topBody.scale.y = topH;
    p.topBody.position.y = gapTop + topH / 2;
    p.topRim.position.y = gapTop;

    var botH = Math.max(0.01, gapBottom - c.GROUND_Y);
    p.botBody.scale.y = botH;
    p.botBody.position.y = c.GROUND_Y + botH / 2;
    p.botRim.position.y = gapBottom;

    p.group.position.x = p.x;
  };

  PipeManager.prototype.spawn = function (x, gapCenter, gapSize) {
    var p = null;
    for (var i = 0; i < this.pipes.length; i++) {
      if (!this.pipes[i].active) { p = this.pipes[i]; break; }
    }
    if (!p) return null;
    p.active = true;
    p.scored = false;
    p.x = x;
    p.gapCenter = gapCenter;
    p.gapSize = gapSize;
    p.group.visible = true;
    this._layout(p);
    return p;
  };

  PipeManager.prototype.update = function (dt, speed) {
    for (var i = 0; i < this.pipes.length; i++) {
      var p = this.pipes[i];
      if (!p.active) continue;
      p.x -= speed * dt;
      p.group.position.x = p.x;
      if (p.x < F.CONFIG.RECYCLE_X) {
        p.active = false;
        p.group.visible = false;
      }
    }
  };

  PipeManager.prototype.reset = function () {
    for (var i = 0; i < this.pipes.length; i++) {
      this.pipes[i].active = false;
      this.pipes[i].group.visible = false;
    }
  };

  // Spawn an initial set of pipes filling the screen from the right.
  PipeManager.prototype.prefill = function (startX, spacing, gapFor) {
    var x = startX;
    while (x > F.CONFIG.RECYCLE_X + 2) {
      var gc = F.randomGap(Math.random, 0);
      var gs = F.difficulty(0).gap;
      this.spawn(x, gc, gs);
      x -= spacing;
    }
    return x;
  };

  F.PipeManager = PipeManager;
})(typeof globalThis !== 'undefined' ? globalThis : this);