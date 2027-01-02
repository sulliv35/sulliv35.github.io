/* Plays two ready-made sounds (made for this game by the scripts in tools/):
     ride.mp3     music and chugging, looped by the browser's ordinary audio player,
                  which reads well ahead and so rides out moments when the TV is busy
     whistle.mp3  the choo-choo, kept in memory so it answers a press at once
     roar-*.mp3   one for each dinosaur, and truck-*.mp3 one for each monster truck, kept in memory too
   The installed TV app carries its own copies. If a sound changes, give it a new file name. */
var Sound = (function () {
  'use strict';
  var patient = /Tizen|SMART-TV|SmartTV/i.test(navigator.userAgent);
  var ride = new Audio(), ac, out, clips = {}, packed = {}, owed = '', bed;
  var where = window.TRAIN_FILE || function (name) { return name; };
  var on = false, muted = false, asleep = false, useMemory = false, checking, napping, resting;
  var lastTime = -1, still = 0, rescues = 0;
  ride.src = where('ride.mp3'); ride.loop = true; ride.preload = 'auto';

  function quietly(run) {
    try { var p = run(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* tried again by watch() */ }
  }
  function roll() { quietly(function () { return ride.play(); }); }
  function fetchBytes(url, got) {
    var r = new XMLHttpRequest();
    r.open('GET', where(url)); r.responseType = 'arraybuffer';
    r.onload = function () { if (r.response && r.response.byteLength) got(r.response); };
    r.send();
  }
  function decode(bytes, got) { quietly(function () { return ac.decodeAudioData(bytes, got, function () {}); }); }
  // The short sounds are fetched with the page, and unpacked on the first press.
  function unpack() {
    if (!ac) return;
    Object.keys(packed).forEach(function (name) {
      var bytes = packed[name]; delete packed[name];
      decode(bytes, function (b) { clips[name] = b; if (owed === name) { owed = ''; play(name); } });
    });
  }
  ['whistle', 'roar-rex', 'roar-tri', 'roar-long', 'truck-deep', 'truck-mid', 'truck-high'].forEach(function (name) {
    fetchBytes(name + '.mp3', function (b) { packed[name] = b; unpack(); });
  });
  function open() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ac = new AC({ latencyHint: 'playback' }); } catch (e) { ac = new AC(); }
    out = ac.createGain(); out.gain.value = muted || asleep ? 0 : 1; out.connect(ac.destination);
    unpack();
  }

  // Must first be called from a button press: browsers keep pages silent until then.
  function start() {
    if (!ac) open();
    if (!on) { on = true; if (!asleep) roll(); setInterval(watch, 1000); }
    if (ac && ac.state !== 'running') quietly(function () { return ac.resume(); });
    checkSoon();
  }
  // For a tap from the tablet, which is not a button press here: finds out whether sound is allowed yet.
  function knock(got) {
    if (on) { got(true); return; }
    try {
      var p = ride.play();
      if (p && p.then) p.then(function () { got(true); }, function () { got(false); }); else got(true);
    } catch (e) { got(false); }
  }
  // If the whistle's audio clock is not moving well after a press, open a fresh one.
  function checkSoon() {
    if (checking || !ac) return;
    checking = true;
    var which = ac, was = ac.currentTime;
    setTimeout(function () {
      checking = false;
      if (ac !== which || asleep || document.hidden || ac.currentTime !== was) return;
      quietly(function () { return which.close(); });
      open(); quietly(function () { return ac.resume(); });
      if (bed) { bed = null; playFromMemory(); }
      rescues++;
    }, 1500);
  }
  // Once a second: if the ride has stopped although it should be playing, start it again.
  function watch() {
    if (asleep || useMemory) return;
    var t = ride.currentTime;
    if (t !== lastTime && !ride.paused) { lastTime = t; still = 0; return; }
    still++;
    if (still % 3 === 0) { rescues++; roll(); }
    if (still >= 15) { useMemory = true; ride.pause(); playFromMemory(); } // this player won't do: play it like the whistle
  }
  function playFromMemory() {
    fetchBytes('ride.mp3', function (bytes) {
      decode(bytes, function (b) {
        bed = ac.createBufferSource(); bed.buffer = b; bed.loop = true; bed.connect(out); bed.start(0);
        quietly(function () { return ac.resume(); }); // it may be resting
      });
    });
  }

  function play(name) {
    if (!ac || !clips[name]) { owed = name; return; }
    var s = ac.createBufferSource();
    s.buffer = clips[name]; s.connect(out); s.start(0);
    // Let go of the sound device between whistles. The TV has gone silent on a long-open
    // one while still reporting it as running, so each press gets a freshly opened one.
    clearTimeout(resting);
    resting = setTimeout(function () { if (ac && !useMemory) quietly(function () { return ac.suspend(); }); }, 4000);
  }
  function choo() { play('whistle'); }
  function apply() {
    ride.muted = muted;
    if (ac) out.gain.value = muted || asleep ? 0 : 1;
  }
  function sleep(yes) {
    clearTimeout(napping);
    if (yes && !asleep) napping = setTimeout(function () { asleep = true; if (on) ride.pause(); apply(); }, patient ? 2000 : 0);
    if (!yes && asleep) { asleep = false; still = 0; apply(); if (on) { if (!useMemory) roll(); start(); } }
  }
  function mute() { muted = !muted; apply(); return muted; }
  function status() {
    if (!on) return 'off';
    return (useMemory ? 'memory' : ride.paused ? 'paused' : still ? 'waiting' : 'playing') + (rescues ? ' x' + rescues : '');
  }
  return { start: start, knock: knock, play: play, choo: choo, sleep: sleep, mute: mute, status: status };
})();
