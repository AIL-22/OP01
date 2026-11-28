/* audio.js — Web Audio API sound effects (no external files). */
(function (g) {
  'use strict';

  var F = g.Flappy = g.Flappy || {};

  function AudioManager() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  // Must be called from a user gesture.
  AudioManager.prototype.init = function () {
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && this.ctx.resume) this.ctx.resume();
      return;
    }
    try {
      var AC = g.AudioContext || g.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch (e) {
      this.ctx = null;
    }
  };

  AudioManager.prototype._tone = function (freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    var t = this.ctx.currentTime;
    var osc = this.ctx.createOscillator();
    var gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  AudioManager.prototype.flap = function () {
    this._tone(520, 0.12, 'triangle', 0.25, 760);
  };
  AudioManager.prototype.score = function () {
    this._tone(880, 0.1, 'square', 0.18, 1180);
  };
  AudioManager.prototype.hit = function () {
    this._tone(180, 0.28, 'sawtooth', 0.35, 70);
  };
  AudioManager.prototype.toggleMute = function () {
    this.muted = !this.muted;
    return this.muted;
  };

  F.AudioManager = AudioManager;
})(typeof globalThis !== 'undefined' ? globalThis : this);