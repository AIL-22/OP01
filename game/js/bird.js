/* bird.js — Procedural 3D bird with animated wings (THREE r128). */
(function (g) {
  'use strict';

  var F = g.Flappy = g.Flappy || {};

  function BirdController(scene) {
    this.group = new THREE.Group();
    this.wingPhase = 0;
    this.wingBoost = 0;
    this.baseWing = 0.35;
    this._build();
    scene.add(this.group);
  }

  BirdController.prototype._mat = function (color, opts) {
    opts = opts || {};
    return new THREE.MeshStandardMaterial({
      color: color,
      roughness: opts.rough != null ? opts.rough : 0.55,
      metalness: opts.metal != null ? opts.metal : 0.05
    });
  };

  BirdController.prototype._build = function () {
    var bodyMat = this._mat(0xffd23f);
    var bellyMat = this._mat(0xfff3c4, { rough: 0.7 });
    var wingMat = this._mat(0xff9f1c, { rough: 0.6 });
    var beakMat = this._mat(0xff6b35, { rough: 0.4 });
    var whiteMat = this._mat(0xffffff, { rough: 0.3 });
    var pupilMat = this._mat(0x1a1a1a, { rough: 0.2 });

    // Body (ellipsoid)
    var bodyGeo = new THREE.SphereGeometry(0.6, 18, 14);
    this.body = new THREE.Mesh(bodyGeo, bodyMat);
    this.body.scale.set(1.15, 0.95, 0.95);
    this.body.castShadow = true;
    this.group.add(this.body);

    // Belly
    var belly = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), bellyMat);
    belly.scale.set(0.9, 0.7, 0.85);
    belly.position.set(0.18, -0.22, 0);
    belly.castShadow = true;
    this.group.add(belly);

    // Eyes
    var eyeGeo = new THREE.SphereGeometry(0.16, 12, 10);
    var pupilGeo = new THREE.SphereGeometry(0.075, 10, 8);
    [-1, 1].forEach(function (side) {
      var eye = new THREE.Mesh(eyeGeo, whiteMat);
      eye.position.set(0.46, 0.24, side * 0.24);
      this.group.add(eye);
      var pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(0.56, 0.25, side * 0.27);
      this.group.add(pupil);
    }, this);

    // Beak (cone pointing +x)
    var beak = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 12), beakMat);
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.72, 0.02, 0);
    beak.castShadow = true;
    this.group.add(beak);

    // Tail (flattened cone pointing -x)
    var tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 10), wingMat);
    tail.rotation.z = Math.PI / 2;
    tail.scale.set(1, 1, 0.5);
    tail.position.set(-0.66, 0.12, 0);
    tail.castShadow = true;
    this.group.add(tail);

    // Wings on pivots so they can flap around the X axis.
    var wingGeo = new THREE.SphereGeometry(0.5, 14, 10);
    this.wingL = new THREE.Group();
    this.wingR = new THREE.Group();
    this.wingL.position.set(-0.05, 0.16, 0.42);
    this.wingR.position.set(-0.05, 0.16, -0.42);

    var wl = new THREE.Mesh(wingGeo, wingMat);
    wl.scale.set(0.85, 0.22, 1.35);
    wl.position.set(0, 0, 0.5);
    wl.castShadow = true;
    this.wingL.add(wl);

    var wr = new THREE.Mesh(wingGeo, wingMat);
    wr.scale.set(0.85, 0.22, 1.35);
    wr.position.set(0, 0, -0.5);
    wr.castShadow = true;
    this.wingR.add(wr);

    this.group.add(this.wingL);
    this.group.add(this.wingR);

    this.group.position.set(F.CONFIG.BIRD_X, F.CONFIG.CEILING_Y / 2, 0);
  };

  BirdController.prototype.reset = function (y) {
    this.group.position.set(F.CONFIG.BIRD_X, y, 0);
    this.group.rotation.set(0, 0, 0);
    this.group.scale.set(1, 1, 1);
    this.wingPhase = 0;
    this.wingBoost = 0;
  };

  BirdController.prototype.flap = function () {
    this.wingBoost = 1;
  };

  // rotation: radians (+ = nose up). sx/sy: squash & stretch.
  BirdController.prototype.applyTransform = function (rotation, sx, sy) {
    this.group.rotation.z = rotation;
    this.group.scale.set(sx, sy, 1);
  };

  BirdController.prototype.update = function (dt, speedFactor) {
    // Wing flap: base beat + a stronger beat right after a flap input.
    var beat = 9 + (speedFactor || 0) * 3;
    this.wingPhase += dt * beat;
    if (this.wingBoost > 0) this.wingBoost = Math.max(0, this.wingBoost - dt * 3.2);

    var amp = this.baseWing + this.wingBoost * 0.9;
    var angle = Math.sin(this.wingPhase) * amp;
    this.wingL.rotation.x = angle;
    this.wingR.rotation.x = -angle;
  };

  BirdController.prototype.setPosition = function (x, y) {
    this.group.position.x = x;
    this.group.position.y = y;
  };

  F.BirdController = BirdController;
})(typeof globalThis !== 'undefined' ? globalThis : this);