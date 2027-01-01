/* The chugging and whistle are generated here. The music is music.mp3, composed for
   this game by tools/make_music.py, so nothing needs a licence. */
var Sound = (function () {
  'use strict';
  var LOOP = 101.0526, MUSIC = 0.4, CHUG = 0.32; // LOOP: see tools/make_music.py
  var ac, out, tune, noise, music, loading, checking, stuck, nextChuff = 0, nextTune = 0, beat = 0, restarts = 0, napping, muted = false, asleep = false;

  // Must first be called from a button press: browsers keep pages silent until then.
  function start() {
    if (ac && ac.state === 'closed') ac = null;
    if (!ac) open();
    wake();
    checkSoon();
  }
  function level() { return muted || asleep ? 0 : 0.8; }
  function open() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC(); nextChuff = 0; nextTune = 0;
    var squash = ac.createDynamicsCompressor();
    out = ac.createGain(); out.gain.value = level();
    tune = ac.createGain(); tune.gain.value = MUSIC; tune.connect(out);
    out.connect(squash); squash.connect(ac.destination);
    if (!noise) {
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      var d = noise.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (!music && !loading) loadMusic();
  }
  function wake() {
    if (!ac || ac.state === 'running') return;
    var p = ac.resume(); if (p && p.catch) p.catch(function () {});
  }
  // Leaving full screen can leave the TV's sound stuck. If the audio clock is not
  // moving shortly after a press, throw the old audio away and start afresh.
  function checkSoon() {
    if (checking || !ac) return;
    checking = true;
    var which = ac, was = ac.currentTime;
    setTimeout(function () {
      checking = false;
      if (ac !== which || document.hidden) return;
      stuck = ac.currentTime === was;
      if (stuck) { try { var p = ac.close(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* already gone */ } open(); wake(); restarts++; stuck = false; }
    }, 600);
  }

  function loadMusic() {
    loading = true;
    var r = new XMLHttpRequest();
    r.open('GET', 'music.mp3'); r.responseType = 'arraybuffer';
    r.onload = function () {
      if (!r.response || !r.response.byteLength) { loading = false; return; }
      var done = ac.decodeAudioData(r.response, function (b) { music = b; loading = false; }, function () { loading = false; });
      if (done && done.catch) done.catch(function () {});
    };
    r.onerror = function () { loading = false; };
    r.send();
  }
  // Each pass starts while the last one is still ringing out, so there is no seam.
  function playMusic() {
    if (!music || !ac || ac.state !== 'running' || ac.currentTime < nextTune - 0.5) return;
    var s = ac.createBufferSource(), t = Math.max(ac.currentTime + 0.1, nextTune);
    s.buffer = music; s.connect(tune); s.start(t); nextTune = t + LOOP;
  }

  function hiss(t, len, type, freq, q, vol, attack) {
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random()); s.stop(t + len + 0.02);
  }

  // Keep the soft chuff-chuff queued slightly ahead, so a slow frame can't upset the rhythm.
  function chug(chuffsPerSecond, loud) {
    playMusic();
    loud *= CHUG;
    if (!ac || ac.state !== 'running') return;
    var now = ac.currentTime;
    if (nextChuff < now) nextChuff = now + 0.03;
    while (nextChuff < now + 0.25) {
      var strong = beat % 4 === 0;
      hiss(nextChuff, 0.24, 'bandpass', strong ? 420 : 560 + (beat % 2) * 90, 0.8, (strong ? 0.95 : 0.6) * loud, 0.035);
      hiss(nextChuff, 0.12, 'lowpass', 150, 0.5, (strong ? 1 : 0.6) * loud, 0.015);
      nextChuff += 1 / chuffsPerSecond; beat++;
    }
  }

  function blow(t, len) {
    var g = ac.createGain(), soft = ac.createBiquadFilter();
    soft.type = 'lowpass'; soft.frequency.value = 2200;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.07);
    g.gain.setValueAtTime(0.2, t + len - 0.16);
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    g.connect(soft); soft.connect(out);
    [349.2, 440, 523.3, 698.5].forEach(function (hz, i) {
      var o = ac.createOscillator(), v = ac.createGain();
      o.type = 'triangle'; v.gain.value = i === 3 ? 0.3 : 0.75;
      o.frequency.setValueAtTime(hz * 0.9, t);
      o.frequency.linearRampToValueAtTime(hz, t + 0.1);
      o.frequency.setValueAtTime(hz, t + len - 0.18);
      o.frequency.linearRampToValueAtTime(hz * 0.93, t + len);
      o.connect(v); v.connect(g); o.start(t); o.stop(t + len + 0.02);
    });
    hiss(t, len, 'bandpass', 1500, 0.7, 0.07, 0.04);
  }
  function choo() {
    if (!ac) return;
    var t = ac.currentTime + 0.02;
    blow(t, 0.38); blow(t + 0.48, 0.85);
    // dip the music under the whistle
    tune.gain.cancelScheduledValues(t);
    tune.gain.setTargetAtTime(MUSIC * 0.35, t, 0.06); tune.gain.setTargetAtTime(MUSIC, t + 1.35, 0.5);
  }
  // Hidden pages go quiet, but the sound device is only let go after a good while:
  // the TV briefly hides the page when it leaves full screen.
  function sleep(yes) {
    asleep = yes;
    if (!ac) return;
    clearTimeout(napping);
    out.gain.setTargetAtTime(level(), ac.currentTime, 0.05);
    if (yes) napping = setTimeout(function () { ac.suspend(); }, 60000);
    else { wake(); checkSoon(); }
  }
  function mute() {
    muted = !muted;
    if (ac) out.gain.setTargetAtTime(level(), ac.currentTime, 0.02);
    return muted;
  }
  function status() {
    return !ac ? 'off' : (stuck ? 'stuck' : ac.state) + (music ? '' : ' no music') + (restarts ? ' x' + restarts : '');
  }

  return { start: start, chug: chug, choo: choo, sleep: sleep, mute: mute, status: status };
})();
