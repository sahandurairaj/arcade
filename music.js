/* Sahan's arcade: home-screen theme music.
   A short original loop per game, played live with the Web Audio API (no files,
   so it works offline). Browsers only allow sound after the first tap, click or
   key press, so it starts then. ArcadeMusic.play('craftbuild') switches theme,
   ArcadeMusic.stop() fades out, ArcadeMusic.setOn(false) mutes. */
(function () {
  'use strict';
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { window.ArcadeMusic = { play: function () {}, stop: function () {}, setOn: function () {}, isOn: function () { return false; }, ok: false }; return; }

  // note helper: semitones from A4 (440 Hz)
  function hz(n) { return 440 * Math.pow(2, n / 12); }
  // each theme: tempo, 16-step patterns (null = rest), sounds
  var T = {
    craftbuild: { bpm: 84, vol: .55,
      lead: { wave: 'sine', len: .9, gain: .16, notes: [3, null, 10, null, 7, null, 15, null, 12, null, 7, null, 10, null, 5, null] },
      pad: { wave: 'triangle', gain: .05, chords: [[-9, -5, -2], [-14, -10, -5], [-11, -7, -4], [-16, -12, -9]] } },
    bounty: { bpm: 112, vol: .5,
      bass: { wave: 'square', gain: .07, notes: [-24, null, -24, -12, null, -24, -17, null, -24, null, -24, -12, null, -19, -17, null] },
      lead: { wave: 'square', len: .12, gain: .05, notes: [null, null, 12, null, null, 15, null, null, null, null, 12, null, 10, null, 7, null] },
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0], hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0] },
    spacebot: { bpm: 92, vol: .55,
      lead: { wave: 'sine', len: 1.4, gain: .12, notes: [17, null, null, 24, null, null, 22, null, 17, null, null, 29, null, 27, null, null] },
      bell: { wave: 'triangle', len: .5, gain: .05, notes: [5, 12, 9, 16, 5, 12, 9, 18, 7, 14, 11, 18, 7, 14, 11, 19] },
      pad: { wave: 'sawtooth', gain: .02, cut: 900, chords: [[-7, -3, 0], [-5, -1, 2]] } },
    light: { bpm: 76, vol: .55,
      lead: { wave: 'triangle', len: .45, gain: .15, pluck: 1, notes: [5, null, 7, 8, null, 12, null, 8, 7, null, 5, null, 0, null, 3, null] },
      bass: { wave: 'sine', gain: .1, notes: [-19, null, null, null, -19, null, null, null, -16, null, null, null, -14, null, null, null] },
      taiko: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0] },
    bolt: { bpm: 140, vol: .5,
      lead: { wave: 'square', len: .12, gain: .06, notes: [0, 7, 12, null, 10, 7, 3, null, 5, null, 7, 10, 12, null, 7, null] },
      bass: { wave: 'triangle', gain: .12, notes: [-24, null, -12, null, -17, null, -5, null, -19, null, -7, null, -17, null, -14, null] },
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1] },
    bowling: { bpm: 112, vol: .5,
      bell: { wave: 'sine', len: .5, gain: .1, notes: [-2, null, 2, null, 5, null, 2, 7, null, 5, null, 2, 0, null, -2, null] },
      bass: { wave: 'triangle', gain: .11, cut: 900, notes: [-26, null, null, -19, -24, null, null, -19, -21, null, null, -14, -19, null, -21, null] },
      pad: { wave: 'triangle', gain: .035, cut: 1400, chords: [[-14, -10, -7], [-9, -5, -2], [-12, -9, -5], [-7, -3, 0]] },
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hat: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1] },
    bigboot: { bpm: 132, vol: .5,
      lead: { wave: 'square', len: .16, gain: .07, notes: [7, null, 7, 9, 11, null, 9, 7, 4, null, 7, null, 9, null, null, null] },
      bass: { wave: 'triangle', gain: .12, notes: [-17, null, -10, null, -12, null, -5, null, -15, null, -8, null, -10, null, -5, null] },
      taiko: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1] },
    ninjabop: { bpm: 118, vol: .5,
      lead: { wave: 'triangle', len: .22, gain: .12, pluck: 1, notes: [12, null, 15, 17, null, 19, 17, null, 15, null, 12, 10, null, 12, null, null] },
      bass: { wave: 'sine', gain: .1, notes: [-12, null, -12, null, -9, null, -5, null, -12, null, -12, null, -14, null, -9, null] },
      taiko: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1] },
    ultra: { bpm: 128, vol: .45,
      bass: { wave: 'sawtooth', gain: .06, cut: 700, notes: [-29, -29, -17, -29, -29, -17, -29, -17, -24, -24, -12, -24, -26, -26, -14, -26] },
      lead: { wave: 'sawtooth', len: .18, gain: .035, cut: 2600, notes: [7, null, 10, 12, null, 10, 7, null, 14, null, 12, 10, null, 7, 5, null] },
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1] }
  };

  var ctx = null, master = null, bus = null, noise = null, cur = null, step = 0, next = 0, timer = 0, unlocked = false, want = null;
  var on = true; try { on = localStorage.getItem('arcade-music') !== 'off'; } catch (e) {}

  function init() {
    if (ctx) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = .0001; master.connect(ctx.destination);
    var len = ctx.sampleRate * .5, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noise = buf;
  }
  function tone(t, f, dur, wave, g, cut, pluck) {
    var o = ctx.createOscillator(), a = ctx.createGain(), out = a;
    o.type = wave; o.frequency.setValueAtTime(f, t);
    a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(g, t + (pluck ? .005 : .03));
    a.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(a);
    if (cut) { var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; a.connect(lp); out = lp; }
    out.connect(bus); o.start(t); o.stop(t + dur + .05);
  }
  function hit(t, kind) {
    if (kind === 'kick' || kind === 'taiko') {
      var o = ctx.createOscillator(), a = ctx.createGain();
      o.frequency.setValueAtTime(kind === 'taiko' ? 120 : 150, t); o.frequency.exponentialRampToValueAtTime(kind === 'taiko' ? 50 : 45, t + .25);
      a.gain.setValueAtTime(kind === 'taiko' ? .45 : .5, t); a.gain.exponentialRampToValueAtTime(.0001, t + (kind === 'taiko' ? .6 : .3));
      o.connect(a); a.connect(bus); o.start(t); o.stop(t + .7); return;
    }
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = kind === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'hat' ? 7000 : 1800;
    g.gain.setValueAtTime(kind === 'hat' ? .06 : .12, t); g.gain.exponentialRampToValueAtTime(.0001, t + (kind === 'hat' ? .05 : .18));
    s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + .2);
  }
  function schedule() {
    if (!cur) return;
    var th = T[cur], sp = 60 / th.bpm / 4;
    while (next < ctx.currentTime + .12) {
      var i = step % 16, bar = Math.floor(step / 16);
      if (th.lead && th.lead.notes[i] !== null) tone(next, hz(th.lead.notes[i]), th.lead.len, th.lead.wave, th.lead.gain, th.lead.cut, th.lead.pluck);
      if (th.bell && th.bell.notes[i] !== null) tone(next, hz(th.bell.notes[i] + 12), th.bell.len, th.bell.wave, th.bell.gain);
      if (th.bass && th.bass.notes[i] !== null) tone(next, hz(th.bass.notes[i]), sp * 1.8, th.bass.wave, th.bass.gain, th.bass.cut);
      if (th.pad && i === 0) { var ch = th.pad.chords[bar % th.pad.chords.length]; for (var k = 0; k < ch.length; k++) tone(next, hz(ch[k]), sp * 16, th.pad.wave, th.pad.gain, th.pad.cut); }
      ['kick', 'hat', 'snare', 'taiko'].forEach(function (d) { if (th[d] && th[d][i]) hit(next, d); });
      next += sp; step++;
    }
  }
  function start(id) {
    if (!T[id]) return;
    if (cur === id) return;
    var t = ctx.currentTime;
    if (bus) { var old = bus; old.gain.setTargetAtTime(.0001, t, .15); setTimeout(function () { try { old.disconnect(); } catch (e) {} }, 900); }
    bus = ctx.createGain(); bus.gain.setValueAtTime(.0001, t); bus.gain.setTargetAtTime(T[id].vol, t + .05, .35); bus.connect(master);
    cur = id; step = 0; next = t + .08;
    master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(.6, t, .2);
    clearInterval(timer); timer = setInterval(schedule, 25); schedule();
  }
  function unlock() {
    if (unlocked) return; unlocked = true; init();
    if (ctx.state === 'suspended') ctx.resume();
    if (on && want) start(want);
  }
  ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) { addEventListener(ev, unlock, { capture: true, passive: true }); });
  // A controller press counts as a gesture in most browsers once it's been seen.
  addEventListener('gamepadconnected', function () { if (navigator.userActivation && navigator.userActivation.hasBeenActive) unlock(); });
  document.addEventListener('visibilitychange', function () { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (cur && on) ctx.resume(); });

  window.ArcadeMusic = {
    ok: true,
    play: function (id) { want = id; if (!on || !unlocked) return; if (ctx.state === 'suspended') ctx.resume(); start(id); },
    stop: function () {
      want = null; if (!ctx || !cur) return; var t = ctx.currentTime;
      master.gain.setTargetAtTime(.0001, t, .2); cur = null; setTimeout(function () { if (!cur) clearInterval(timer); }, 900);
    },
    setOn: function (v) {
      on = !!v; try { localStorage.setItem('arcade-music', on ? 'on' : 'off'); } catch (e) {}
      if (!on) { var w = want; this.stop(); want = w; } else if (want) { unlock(); var id = want; cur = null; this.play(id); }
    },
    isOn: function () { return on; }
  };
})();
