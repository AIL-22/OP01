/* score.js — Score + best-score persistence (pure; storage injectable). */
(function (g) {
  'use strict';

  var F = g.Flappy = g.Flappy || {};

  // Safe storage wrapper around localStorage with try/catch.
  function SafeStorage() {
    this.ok = false;
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        this.ok = true;
      }
    } catch (e) {
      this.ok = false;
    }
  }
  SafeStorage.prototype.get = function (key) {
    if (!this.ok) return null;
    try { return localStorage.getItem(key); } catch (e) { return null; }
  };
  SafeStorage.prototype.set = function (key, val) {
    if (!this.ok) return;
    try { localStorage.setItem(key, String(val)); } catch (e) { /* ignore */ }
  };

  function ScoreManager(storage, key) {
    this.storage = storage || new SafeStorage();
    this.key = key || F.CONFIG.STORAGE_KEY;
    this.score = 0;
    this.best = 0;
    var raw = null;
    try { raw = this.storage.get(this.key); } catch (e) { raw = null; }
    var n = parseInt(raw, 10);
    if (isFinite(n) && n > 0) this.best = n;
  }

  ScoreManager.prototype.reset = function () {
    this.score = 0;
  };

  // Increment score exactly once per call; persists best when beaten.
  ScoreManager.prototype.addPoint = function () {
    this.score += 1;
    if (this.score > this.best) {
      this.best = this.score;
      try { this.storage.set(this.key, this.best); } catch (e) { /* ignore */ }
    }
    return this.score;
  };

  F.SafeStorage = SafeStorage;
  F.ScoreManager = ScoreManager;
})(typeof globalThis !== 'undefined' ? globalThis : this);