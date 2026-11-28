/* ui.js — DOM overlay screens (menu, HUD, game over). */
(function (g) {
  'use strict';

  var F = g.Flappy = g.Flappy || {};

  function UIManager() {
    this.menu = document.getElementById('menu');
    this.hud = document.getElementById('hud');
    this.gameover = document.getElementById('gameover');
    this.scoreEl = document.getElementById('score');
    this.finalScoreEl = document.getElementById('final-score');
    this.bestEl = document.getElementById('best');
    this.menuBestEl = document.getElementById('menu-best');
    this.finalBestEl = document.getElementById('final-best');
    this.muteBtn = document.getElementById('mute');
    this.playBtn = document.getElementById('play');
    this.restartBtn = document.getElementById('restart');
  }

  UIManager.prototype.showMenu = function (best) {
    this.menu.classList.add('show');
    this.hud.classList.remove('show');
    this.gameover.classList.remove('show');
    if (this.menuBestEl) this.menuBestEl.textContent = best;
  };

  UIManager.prototype.showHUD = function () {
    this.menu.classList.remove('show');
    this.gameover.classList.remove('show');
    this.hud.classList.add('show');
  };

  UIManager.prototype.showGameOver = function (score, best) {
    this.hud.classList.remove('show');
    this.gameover.classList.add('show');
    if (this.finalScoreEl) this.finalScoreEl.textContent = score;
    if (this.finalBestEl) this.finalBestEl.textContent = best;
  };

  UIManager.prototype.setScore = function (score) {
    if (this.scoreEl) this.scoreEl.textContent = score;
  };

  UIManager.prototype.setMuted = function (muted) {
    if (!this.muteBtn) return;
    this.muteBtn.textContent = muted ? '🔇' : '🔊';
    this.muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
  };

  // Returns a cleanup function.
  UIManager.prototype.bind = function (handlers) {
    var self = this;
    function on(el, ev, fn) {
      if (!el) return;
      el.addEventListener(ev, fn, { passive: false });
    }
    on(this.playBtn, 'click', function (e) { e.preventDefault(); handlers.play(); });
    on(this.restartBtn, 'click', function (e) { e.preventDefault(); handlers.restart(); });
    on(this.muteBtn, 'click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      handlers.mute();
    });
    return function () {};
  };

  F.UIManager = UIManager;
})(typeof globalThis !== 'undefined' ? globalThis : this);