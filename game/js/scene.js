/* scene.js — Renderer, camera, lights, sky, ground and clouds (THREE r128). */
(function (g) {
  'use strict';

  var F = g.Flappy = g.Flappy || {};

  function SceneManager(canvas) {
    this.canvas = canvas;
    this.pixelCap = 2;
    this.currentRatio = 1;
    this._slowFrames = 0;

    this.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x87c6f0, 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if ('outputEncoding' in this.renderer) this.renderer.outputEncoding = THREE.sRGBEncoding;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xbfe3f7, 26, 60);

    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 200);
    this.camera.position.set(0, 5.5, 17);
    this.camBaseY = 5.5;
    this.camY = 5.5;

    this._buildSky();
    this._buildLights();
    this._buildGround();
    this._buildClouds();

    this._onResize = this.onResize.bind(this);
    g.addEventListener('resize', this._onResize);
    this.onResize();
  }

  SceneManager.prototype._buildSky = function () {
    // Vertical gradient sky via CanvasTexture on scene.background.
    var cv = document.createElement('canvas');
    cv.width = 16; cv.height = 256;
    var ctx = cv.getContext('2d');
    var grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, '#4aa3e0');
    grad.addColorStop(0.5, '#8fd0f2');
    grad.addColorStop(1.0, '#dff3ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);
    var tex = new THREE.CanvasTexture(cv);
    if ('encoding' in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    this.scene.background = tex;
  };

  SceneManager.prototype._buildLights = function () {
    var hemi = new THREE.HemisphereLight(0xffffff, 0x4a7a3a, 0.85);
    this.scene.add(hemi);

    var sun = new THREE.DirectionalLight(0xfff3d6, 1.15);
    sun.position.set(-6, 16, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 60;
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 18;
    sun.shadow.camera.bottom = -6;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);
    this.sun = sun;

    var rim = new THREE.DirectionalLight(0x9fd0ff, 0.35);
    rim.position.set(8, 6, -8);
    this.scene.add(rim);
  };

  SceneManager.prototype._buildGround = function () {
    // Procedural scrolling grass texture.
    var cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#5bb24a';
    ctx.fillRect(0, 0, 128, 128);
    for (var i = 0; i < 900; i++) {
      var x = Math.random() * 128, y = Math.random() * 128;
      var shade = 70 + Math.floor(Math.random() * 80);
      ctx.fillStyle = 'rgba(' + (shade - 20) + ',' + (120 + shade / 2) + ',50,0.5)';
      ctx.fillRect(x, y, 2, 3);
    }
    // dirt band at the top edge
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(0, 0, 128, 12);
    var tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 2);
    if ('encoding' in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    this.groundTex = tex;

    var geo = new THREE.PlaneGeometry(120, 44);
    var mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0.0 });
    var ground = new THREE.Mesh(geo, mat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, F.CONFIG.GROUND_Y, -6);
    ground.receiveShadow = true;
    this.scene.add(ground);
    this.ground = ground;

    // A soft edge highlight strip so the ground reads as 3D.
    var edgeGeo = new THREE.BoxGeometry(120, 0.35, 0.5);
    var edgeMat = new THREE.MeshStandardMaterial({ color: 0x4a9a3a, roughness: 0.8 });
    var edge = new THREE.Mesh(edgeGeo, edgeMat);
    edge.position.set(0, F.CONFIG.GROUND_Y + 0.05, 15.7);
    edge.receiveShadow = true;
    this.scene.add(edge);
  };

  SceneManager.prototype._buildClouds = function () {
    this.clouds = [];
    var mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1.0, metalness: 0.0, transparent: true, opacity: 0.95 });
    var geo = new THREE.SphereGeometry(1, 10, 8);
    for (var i = 0; i < 14; i++) {
      var grp = new THREE.Group();
      var puffs = 3 + Math.floor(Math.random() * 3);
      for (var p = 0; p < puffs; p++) {
        var m = new THREE.Mesh(geo, mat);
        var s = 0.8 + Math.random() * 1.1;
        m.scale.set(s, s * 0.8, s);
        m.position.set((p - puffs / 2) * 1.1 + Math.random() * 0.4, Math.random() * 0.5, Math.random() * 0.6);
        grp.add(m);
      }
      var depth = -8 - Math.random() * 26; // behind gameplay plane
      grp.position.set(-30 + Math.random() * 60, 6 + Math.random() * 8, depth);
      var sc = 0.9 + Math.random() * 1.6;
      grp.scale.setScalar(sc);
      grp.userData.speed = 0.4 + Math.random() * 0.7;
      this.scene.add(grp);
      this.clouds.push(grp);
    }
  };

  SceneManager.prototype.onResize = function () {
    var w = g.innerWidth, h = g.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep vertical field consistent on tall phone screens.
    this.camera.fov = h > w ? 60 : 52;
    this.camera.updateProjectionMatrix();
    this._applyPixelRatio();
  };

  SceneManager.prototype._applyPixelRatio = function () {
    var dpr = g.devicePixelRatio || 1;
    var ratio = Math.min(dpr, this.pixelCap);
    if (ratio !== this.currentRatio) {
      this.currentRatio = ratio;
      this.renderer.setPixelRatio(ratio);
    }
  };

  // Dynamically lower resolution if frames are consistently slow.
  SceneManager.prototype.adaptPerformance = function (dt) {
    if (dt > 0.028) {
      this._slowFrames++;
      if (this._slowFrames > 45 && this.pixelCap > 1) {
        this.pixelCap = Math.max(1, this.pixelCap - 0.5);
        this.currentRatio = -1;
        this._applyPixelRatio();
        this._slowFrames = 0;
      }
    } else if (this._slowFrames > 0) {
      this._slowFrames--;
    }
  };

  // Smoothly follow the bird vertically within limits.
  SceneManager.prototype.followBird = function (birdY, dt) {
    var target = F.clamp(birdY + 0.6, this.camBaseY - 3.2, this.camBaseY + 3.6);
    this.camY += (target - this.camY) * Math.min(1, dt * 4.0);
    this.camera.position.y = this.camY;
    this.camera.position.x = 0;
    this.camera.lookAt(0.5, this.camY - 0.4, 0);
  };

  SceneManager.prototype.update = function (dt, speed) {
    // Scroll ground texture to fake forward motion.
    if (this.groundTex) this.groundTex.offset.x -= (speed || 0) * dt * 0.06;
    // Drift clouds and wrap them.
    for (var i = 0; i < this.clouds.length; i++) {
      var c = this.clouds[i];
      c.position.x -= c.userData.speed * dt;
      if (c.position.x < -34) c.position.x = 34;
    }
  };

  SceneManager.prototype.render = function () {
    this.renderer.render(this.scene, this.camera);
  };

  F.SceneManager = SceneManager;
})(typeof globalThis !== 'undefined' ? globalThis : this);