/* Every sound is generated here, so there are no audio files to load or license. */
var Sound = (function () {
  'use strict';
  var ac, out, noise, nextChuff = 0, beat = 0;

  // Must first be called from a button press: browsers keep pages silent until then.
  function start() {
    if (!ac) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      var squash = ac.createDynamicsCompressor();
      out = ac.createGain(); out.gain.value = 0.8;
      out.connect(squash); squash.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      var d = noise.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended' && !document.hidden) ac.resume();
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
  }
  function sleep(yes) { if (ac) { if (yes) ac.suspend(); else ac.resume(); } }

  return { start: start, chug: chug, choo: choo, sleep: sleep };
})();
