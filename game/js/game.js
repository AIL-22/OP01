/* game.js — GameStateManager: wires all systems, input, and the main loop. */
(function (g) {
  'use strict';

  var F = g.Flappy = g.Flappy || {};

  function GameStateManager() {
    this.state = 'boot';
    this.clock = null;
    this.deathTimer = 0;
    this.gameOverTimer = 0;
    this.gameOverReady = false;
    this.time = 0;

    this._bindDom();
    this._initThree();
    this._bindInput();

    this.ui.showMenu(0);
    this.state = 'menu';
    this._loop = this._loop.bind(this);
    this.clock = new THREE.Clock();
    requestAnimationFrame(this._loop);
  }

  GameStateManager.prototype._bindDom = function () {
    this.canvas = document.getElementById('game');
    this.ui = new F.UIManager();
    this.audio = new F.AudioManager();
    this.score = new F.ScoreManager();
  };

  GameStateManager.prototype._initThree = function () {
    if (typeof THREE === 'undefined') {
      var m = document.getElementById('menu');
      if (m) m.innerHTML = '<div class="panel"><h1>Flappy 3D</h1><p>تعذر تحميل Three.js. تأكد من الاتصال بالإنترنت.</p></div>';
      throw new Error('THREE not loaded');
    }
    this.scene = new F.SceneManager(this.canvas);
    this.bird = new F.BirdController(this.scene.scene);
    this.physics = new F.PhysicsSystem();
    this.collision = new F.CollisionSystem();
    this.pipes = new F.PipeManager(this.scene.scene, 9);
    this.particles = new F.ParticleSystem(this.scene.scene, 80);

    this.ui.bind({
      play: this.startGame.bind(this),
      restart: this.startGame.bind(this),
      mute: this.toggleMute.bind(this)
    });
  };

  GameStateManager.prototype.toggleMute = function () {
    this.audio.init();
    var muted = this.audio.toggleMute();
    this.ui.setMuted(muted);
  };

  GameStateManager.prototype._bindInput = function () {
    var self = this;

    function onKey(e) {
      var code = e.code || e.key;
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === ' ') {
        e.preventDefault();
        self._flapAction();
      } else if (code === 'Enter') {
        e.preventDefault();
        if (self.state === 'gameover' && self.gameOverReady) self.startGame();
        else if (self.state === 'menu') self.startGame();
      } else if (code === 'KeyM') {
        self.toggleMute();
      }
    }

    g.addEventListener('keydown', onKey, { passive: false });

    function onPointer(e) {
      // Ignore clicks that originate on UI buttons.
      if (e.target && e.target.closest && e.target.closest('button')) return;
      e.preventDefault();
      self._flapAction();
    }

    this.canvas.addEventListener('pointerdown', onPointer, { passive: false });
    this.canvas.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
  };

  GameStateManager.prototype._flapAction = function () {
    this.audio.init();
    if (this.state === 'menu') {
      this.startGame();
    } else if (this.state === 'playing') {
      this._doFlap();
    } else if (this.state === 'gameover' && this.gameOverReady) {
      this.startGame();
    }
  };

  GameStateManager.prototype.startGame = function () {
    this.audio.init();
    this.score.reset();
    this.ui.setScore(0);
    this.physics.reset();
    this.bird.reset(F.CONFIG.CEILING_Y / 2);
    this.pipes.reset();
    this.particles.reset();
    var spacing = F.CONFIG.PIPE_SPACING;
    this.pipes.prefill(F.CONFIG.SPAWN_X, spacing);
    this.state = 'playing';
    this.deathTimer = 0;
    this.gameOverTimer = 0;
    this.gameOverReady = false;
    this.ui.showHUD();
    this._doFlap();
  };

  GameStateManager.prototype._doFlap = function () {
    this.physics.vy = this.physics.flapImpulse();
    this.bird.flap();
    this.audio.flap();
    this.particles.flap(this.bird.group.position.x, this.bird.group.position.y);
  };

  GameStateManager.prototype._crash = function () {
    if (this.state !== 'playing') return;
    this.state = 'dying';
    this.deathTimer = 0;
    this.audio.hit();
    this.particles.crash(this.bird.group.position.x, this.bird.group.position.y);
    this.physics.vy = Math.min(this.physics.vy, 2);
  };

  GameStateManager.prototype._endGame = function () {
    this.state = 'gameover';
    this.gameOverTimer = 0;
    this.gameOverReady = false;
    this.ui.showGameOver(this.score.score, this.score.best);
  };

  GameStateManager.prototype._updatePlaying = function (dt) {
    var diff = F.difficulty(this.score.score);
    var speed = diff.speed;

    // Physics
    this.physics.vy = this.physics.applyGravity(this.physics.vy, dt);
    var by = this.bird.group.position.y + this.physics.vy * dt;
    this.bird.group.position.y = by;

    var rot = this.physics.updateRotation(this.physics.vy);
    var sc = this.physics.updateScale(this.physics.vy);
    this.bird.applyTransform(rot, sc.x, sc.y);
    this.bird.update(dt, speed / F.CONFIG.PIPE_SPEED_BASE);

    // Pipes
    this.pipes.update(dt, speed);
    this._maybeSpawn(diff);

    // Scoring
    var bx = F.CONFIG.BIRD_X;
    for (var i = 0; i < this.pipes.pipes.length; i++) {
      var p = this.pipes.pipes[i];
      if (!p.active) continue;
      if (F.isPipePassed(p, bx)) {
        p.scored = true;
        this.score.addPoint();
        this.ui.setScore(this.score.score);
        this.audio.score();
        this.particles.score(bx + 0.6, p.gapCenter);
      }
    }

    // Collision
    var hit = this.collision.check({ x: bx, y: by, r: F.CONFIG.BIRD_RADIUS }, null);
    if (!hit) {
      for (var j = 0; j < this.pipes.pipes.length; j++) {
        var pp = this.pipes.pipes[j];
        if (!pp.active) continue;
        // Broad-phase: skip pipes far from the bird on x.
        if (Math.abs(pp.x - bx) > pp.w / 2 + F.CONFIG.BIRD_RADIUS + 0.2) continue;
        hit = this.collision.check({ x: bx, y: by, r: F.CONFIG.BIRD_RADIUS }, pp);
        if (hit) break;
      }
    }
    if (hit) this._crash();

    this.scene.followBird(by, dt);
    this.scene.update(dt, speed);
  };

  GameStateManager.prototype._maybeSpawn = function (diff) {
    var spacing = F.CONFIG.PIPE_SPACING;
    var rightmost = -Infinity;
    for (var i = 0; i < this.pipes.pipes.length; i++) {
      var p = this.pipes.pipes[i];
      if (p.active && p.x > rightmost) rightmost = p.x;
    }
    if (rightmost === -Infinity || rightmost < F.CONFIG.SPAWN_X - spacing) {
      var gap = F.randomGap(Math.random, this.score.score);
      this.pipes.spawn(F.CONFIG.SPAWN_X, gap, diff.gap);
    }
  };

  GameStateManager.prototype._updateDying = function (dt) {
    this.deathTimer += dt;
    this.physics.vy = this.physics.applyGravity(this.physics.vy, dt);
    var by = this.bird.group.position.y + this.physics.vy * dt;
    if (by < F.CONFIG.GROUND_Y + F.CONFIG.BIRD_RADIUS) {
      by = F.CONFIG.GROUND_Y + F.CONFIG.BIRD_RADIUS;
      this.physics.vy = 0;
    }
    this.bird.group.position.y = by;
    var rot = this.physics.updateRotation(this.physics.vy);
    this.bird.applyTransform(rot, 1, 1);
    this.bird.update(dt, 0);
    this.particles.update(dt);
    this.scene.update(dt, 0);
    this.scene.followBird(by, dt);
    if (this.deathTimer > 0.9 && by <= F.CONFIG.GROUND_Y + F.CONFIG.BIRD_RADIUS + 0.01) {
      this._endGame();
    } else if (this.deathTimer > 1.6) {
      this._endGame();
    }
  };

  GameStateManager.prototype._updateMenu = function (dt) {
    this.time += dt;
    var cy = F.CONFIG.CEILING_Y / 2 + Math.sin(this.time * 1.6) * 0.45;
    this.bird.group.position.y = cy;
    this.bird.applyTransform(Math.sin(this.time * 1.6) * 0.12, 1, 1);
    this.bird.update(dt, 0.4);
    this.scene.update(dt, 1.2);
    this.scene.followBird(cy, dt);
  };

  GameStateManager.prototype._updateGameOver = function (dt) {
    this.gameOverTimer += dt;
    if (this.gameOverTimer > 0.45) this.gameOverReady = true;
    this.bird.update(dt, 0);
    this.particles.update(dt);
    this.scene.update(dt, 0);
  };

  GameStateManager.prototype._loop = function () {
    requestAnimationFrame(this._loop);
    var dt = this.clock.getDelta();
    if (dt > 0.05) dt = 0.05; // clamp big frame gaps
    if (dt <= 0) dt = 0.0001;

    this.scene.adaptPerformance(dt);

    if (this.state === 'playing') this._updatePlaying(dt);
    else if (this.state === 'dying') this._updateDying(dt);
    else if (this.state === 'menu') this._updateMenu(dt);
    else if (this.state === 'gameover') this._updateGameOver(dt);

    this.scene.render();
  };

  F.GameStateManager = GameStateManager;

  // Boot when DOM is ready.
  function boot() {
    try {
      g.__flappy = new F.GameStateManager();
    } catch (e) {
      if (g.console) console.error(e);
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);