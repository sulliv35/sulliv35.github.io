(function () {
  'use strict';
  var H = 1080, W = 1920, RAIL = 955, TAU = Math.PI * 2;
  var canvas = document.getElementById('game'), ctx = canvas.getContext('2d', { alpha: false });
  var title = document.getElementById('title'), stats = document.getElementById('stats');
  var onTV = /Tizen|SMART-TV|SmartTV/i.test(navigator.userAgent);
  var A, S;

  // Sky and sun never change, so they are baked into one picture at the exact screen size.
  var sky = document.createElement('canvas');
  function paintSky() {
    sky.width = canvas.width; sky.height = Math.ceil(650 * S);
    var g = sky.getContext('2d', { alpha: false });
    g.drawImage(A.sky.c, 0, 0, sky.width, A.sky.c.height);
    g.drawImage(A.sun.c, Math.round((W * 0.16 - 160) * S), Math.round(30 * S));
  }
  function resize() {
    var w = window.innerWidth, h = window.innerHeight, aspect = Math.max(1.34, Math.min(2.4, w / h));
    W = Math.round(H * aspect);
    canvas.width = Math.round(W * S); canvas.height = Math.round(H * S);
    var k = Math.min(w / W, h / H);
    paintSky();
    canvas.style.width = Math.ceil(W * k) + 'px'; canvas.style.height = Math.ceil(H * k) + 'px';
  }
  function setQuality(scale) { S = scale; A = Art.build(S); resize(); }

  /* ---- drawing helpers ---- */
  function blit(s, x, y) { ctx.drawImage(s.c, Math.round((x - s.ax) * S), Math.round((y - s.ay) * S)); }
  function pose(s, x, y, rot, kx, ky, lean) {
    var c = Math.cos(rot) * S, n = Math.sin(rot) * S;
    ctx.setTransform(c * kx, n * kx, -n * ky + (lean || 0) * S, c * ky, x * S, y * S);
    ctx.drawImage(s.c, -s.ax, -s.ay, s.c.width / S, s.c.height / S);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  function scroll(s, offset) {
    var tile = s.c.width, x = -Math.round((offset % A.TILE) * S);
    for (; x < canvas.width; x += tile) ctx.drawImage(s.c, x, Math.round(s.y * S));
  }

  /* ---- farm scenery: two lanes that scroll at different speeds ---- */
  var SPEED = { far: 22, near: 55, back: 120, mid: 205, track: 330, front: 560 };
  var dist = 0;
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  var back = { speed: SPEED.back, items: [], next: 0, last: '', add: function (x) {
    var kind;
    do { kind = pick(['barn', 'house', 'mill', 'trees', 'trees', 'orchard']); } while (kind === this.last && kind !== 'trees');
    this.last = kind;
    if (kind === 'barn') { this.put({ k: 'still', s: 'barn', x: x + 200, y: 618 }); return 400; }
    if (kind === 'house') {
      this.put({ k: 'tree', n: 0, z: 0.9, x: x + 50, y: 606, p: rnd(0, 6) });
      this.put({ k: 'still', s: 'house', x: x + 200, y: 618 }); return 370;
    }
    if (kind === 'mill') { this.put({ k: 'mill', x: x + 130, y: 616, p: rnd(0, 6) }); return 290; }
    var n = kind === 'orchard' ? 3 : 1 + Math.floor(rnd(0, 3));
    for (var i = 0; i < n; i++) {
      this.put({ k: 'tree', n: kind === 'orchard' ? 2 : pick([0, 1]), z: rnd(0.65, 0.95), x: x + 80 + i * 130, y: rnd(604, 620), p: rnd(0, 6) });
    }
    return n * 130 + 40;
  } };
  var mid = { speed: SPEED.mid, items: [], next: 0, last: '', add: function (x) {
    var kind, i;
    do { kind = pick(['cows', 'cows', 'hay', 'tractor', 'cow']); } while (kind === this.last || (kind === 'cow' && this.last === 'cows'));
    this.last = kind;
    if (kind === 'cows') {
      var n = 5 + Math.floor(rnd(0, 3)), herd = 2 + Math.floor(rnd(0, 2));
      for (i = 0; i < n; i++) this.put({ k: 'still', s: 'fence', x: x + i * 160, y: 672 });
      for (i = 0; i < herd; i++) this.cow(x + 150 + i * (n * 160 - 200) / herd + rnd(0, 50));
      return n * 160 + 60;
    }
    if (kind === 'cow') { this.cow(x + 110); return 240; }
    if (kind === 'hay') {
      for (i = 0; i < 3; i++) this.put({ k: 'still', s: 'hay', x: x + 70 + i * 135, y: 690 + (i % 2) * 8 });
      return 440;
    }
    this.put({ k: 'tractor', x: x + 130, y: 694 }); return 280;
  }, cow: function (x) {
    this.put({ k: 'cow', n: pick([0, 1]), f: pick([-1, 1]), x: x, y: rnd(690, 702), p: rnd(0, 20), up: 0 });
  } };
  [back, mid].forEach(function (lane) { lane.put = function (o) { this.items.push(o); }; });

  function runLane(lane, t, dt) {
    var off = dist * lane.speed, i, o;
    while (lane.next < off + W + 200) lane.next += lane.add(lane.next) + rnd(30, 170);
    while (lane.items.length && lane.items[0].x < off - 900) lane.items.shift();
    for (i = 0; i < lane.items.length; i++) {
      o = lane.items[i];
      var x = o.x - off;
      if (x < -230 || x > W + 230) continue;
      if (o.k === 'still') blit(A[o.s], x, o.y);
      else if (o.k === 'tree') pose(A.trees[o.n], x, o.y, 0, o.z, o.z, Math.sin(t * 0.9 + o.p) * 0.025);
      else if (o.k === 'mill') { blit(A.mill, x, o.y); pose(A.sails, x, o.y - 196, t * 0.5 + o.p, 1, 1); }
      else if (o.k === 'tractor') blit(A.tractor, x, o.y + Math.sin(t * 22) * 0.8);
      else drawCow(o, x, t, dt);
    }
  }
  function drawCow(o, x, t, dt) {
    var c = A.cows[o.n], near = Math.abs(x - W * 0.55) < 430 || t < tootUntil;
    o.up += ((near ? 1 : 0) - o.up) * Math.min(1, dt * 4);
    var hop = t < tootUntil ? Math.abs(Math.sin((t + o.p) * 7)) * 7 : 0;
    var flick = Math.max(0, Math.sin(t * 1.3 + o.p)) * Math.sin(t * 7 + o.p) * 0.45;
    pose(c.tail, x + 70 * o.f, o.y - 98 - hop, -flick * o.f, o.f, 1);
    pose(c.body, x, o.y - hop, 0, o.f, 1);
    // grazing head hangs low and nods; it lifts to watch the train
    var chew = Math.sin(t * 3.2 + o.p) * 0.05;
    pose(c.head, x - 62 * o.f, o.y - 76 - 24 * o.up - hop, (-0.38 * (1 - o.up) + chew) * o.f, o.f, 1);
  }

  /* ---- clouds ---- */
  var clouds = [[200, 70, 0], [760, 150, 2], [1180, 50, 1], [1750, 130, 0], [2300, 90, 2]];
  function drawClouds(t) {
    for (var i = 0; i < clouds.length; i++) {
      var c = clouds[i], x = (c[0] - t * (9 + c[2] * 2)) % 2900;
      if (x < -340) x += 2900;
      if (x < W) blit(A.clouds[c[2]], x, c[1]);
    }
  }

  /* ---- train ---- */
  var turn = 0, tootUntil = -1, kick = 0;
  var RIDERS = [['bunny', 'pig', 'cat'], ['duck', 'elephant', 'frog']];
  function trainX() { return Math.round((W - 1290) / 2) + 15; }
  function wheelAt(s, r, x) { pose(s, x, RAIL - r, turn * 50 / r, 1, 1); }
  function rider(name, x, y, t, p) {
    var joy = t < tootUntil ? Math.abs(Math.sin(t * 9 + p)) * 11 : 0;
    pose(A.heads[name], x, y + Math.sin(t * 3 + p) * 2 - joy, Math.sin(t * 1.7 + p) * 0.06, 0.94, 0.94);
  }
  function drawTrain(t) {
    var x = trainX(), i, j, y, sway = function (p) { return RAIL + Math.sin(t * 6 + p) * 1.8 - 2; };
    ctx.fillStyle = 'rgba(70,50,40,.22)'; ctx.fillRect(x * S, (RAIL - 4) * S, 1270 * S, 16 * S);
    ctx.fillStyle = '#33384d'; ctx.fillRect((x + 200) * S, (RAIL - 46) * S, 720 * S, 9 * S);
    for (i = 0; i < 2; i++) {
      var cx = x + i * 315; y = sway(i * 1.9);
      blit(A.coachBack, cx + 8, y - 184);
      for (j = 0; j < 3; j++) rider(RIDERS[i][j], cx + 58 + j * 92, y - 100, t, i * 3 + j * 1.3);
      blit(A.coaches[i], cx, y);
      [48, 112, 190, 254].forEach(function (w) { wheelAt(A.small, 28, cx + w); });
    }
    var tx = x + 630; blit(A.tender, tx, sway(4));
    wheelAt(A.small, 28, tx + 48); wheelAt(A.small, 28, tx + 142);
    var ex = x + 834, k = Math.sin(kick * Math.PI) * 9;
    y = sway(5.5) - k;
    blit(A.cabBack, ex + 33, y - 244); rider('bear', ex + 88, y - 160, t, 2);
    blit(A.engine, ex, y);
    wheelAt(A.big, 50, ex + 92); wheelAt(A.big, 50, ex + 216);
    wheelAt(A.small, 28, ex + 306); wheelAt(A.small, 28, ex + 368);
    // connecting rod
    var rx = Math.cos(turn) * 25, ry = Math.sin(turn) * 25, a = (ex + 92 + rx) * S, b = (RAIL - 50 + ry) * S;
    ctx.lineCap = 'round'; ctx.lineWidth = 13 * S; ctx.strokeStyle = '#c7ccd9';
    ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a + 124 * S, b); ctx.stroke();
    ctx.lineWidth = 8 * S; ctx.beginPath(); ctx.moveTo(a + 124 * S, b); ctx.lineTo((ex + 330 + rx * 0.7) * S, (RAIL - 56) * S); ctx.stroke();
  }

  /* ---- smoke: a fixed pool, so a long session never grows ---- */
  var puffs = [], at = 0, burst = 0, burstGap = 0;
  for (var n = 0; n < 48; n++) puffs.push({ life: 0 });
  function puff(size, rise) {
    var p = puffs[at]; at = (at + 1) % puffs.length;
    p.x = trainX() + 834 + 356 + rnd(-8, 8); p.y = RAIL - 272;
    p.vx = -rnd(70, 120); p.vy = -rise * rnd(0.85, 1.15); p.size = size * rnd(0.8, 1.2);
    p.full = p.life = rnd(1.7, 2.4); p.s = Math.floor(rnd(0, 3));
  }
  function runSmoke(dt) {
    if (burst > 0 && (burstGap -= dt) <= 0) { puff(1.15, 260); burst--; burstGap = 0.07; }
    for (var i = 0; i < puffs.length; i++) {
      var p = puffs[(at + i) % puffs.length];
      if (p.life <= 0) continue;
      p.life -= dt; if (p.life <= 0) continue;
      var q = 1 - p.life / p.full, k = p.size * (0.22 + 0.78 * Math.sqrt(q));
      p.x += p.vx * (1 + q) * dt; p.y += p.vy * (1 - q * 0.75) * dt;
      ctx.globalAlpha = q < 0.45 ? 0.95 : 0.95 * (1 - q) / 0.55;
      pose(A.puffs[p.s], p.x, p.y, 0, k, k);
    }
    ctx.globalAlpha = 1;
  }

  /* ---- input: every button the page can see is the choo-choo button ---- */
  var started = false, clock = 0, lastPress = -9, lastChoo = -9, lastKey = '-';
  // Asked on every press, because the remote's Return button drops out of full screen.
  var fullHeight = 0;
  function quietly(run) {
    try { var done = run(); if (done && done.catch) done.catch(function () {}); } catch (e) { /* stays as it is */ }
  }
  function goFull() {
    var el = document.documentElement, ask = el.requestFullscreen || el.webkitRequestFullscreen;
    var leave = document.exitFullscreen || document.webkitExitFullscreen;
    if (!ask) return;
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      // The address bar is back although the browser still claims full screen: clear that, then ask again.
      if (window.innerHeight >= fullHeight) { fullHeight = window.innerHeight; return; }
      if (leave) quietly(function () { return leave.call(document); });
    }
    quietly(function () { return ask.call(el); });
  }
  function press(what) {
    lastKey = what;
    Sound.start();
    if (onTV) goFull();
    if (!started) {
      started = true; title.className = 'gone';
      setTimeout(function () { title.style.display = 'none'; }, 700);
      if (onTV) history.pushState(1, '');
    }
    if (clock - lastPress < 0.15) return; // one physical press can arrive as key + click
    lastPress = clock;
    if (clock - lastChoo > 1.5) { lastChoo = clock; tootUntil = clock + 1.4; kick = 1; burst = 15; Sound.choo(); }
    else puff(0.8, 210); // button mashing still gets a little puff
  }
  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.keyCode === 27 || (e.keyCode >= 112 && e.keyCode <= 123)) return;
    e.preventDefault(); if (!e.repeat) press('key ' + e.keyCode);
  });
  ['mousedown', 'touchend', 'click'].forEach(function (type) {
    window.addEventListener(type, function (e) { if (e.cancelable) e.preventDefault(); press(type); }, { passive: false });
  });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  // On the TV only: the remote's Back button toots too, instead of leaving the page.
  window.addEventListener('popstate', function () { if (onTV && started) { history.pushState(1, ''); press('back'); } });
  var held = {};
  function pollPads() {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var i = 0; i < pads.length; i++) {
      if (!pads[i]) continue;
      for (var b = 0; b < pads[i].buttons.length; b++) {
        var id = i + ':' + b, down = pads[i].buttons[b].pressed;
        if (down && !held[id]) press('pad ' + b);
        held[id] = down;
      }
    }
  }
  document.addEventListener('visibilitychange', function () { Sound.sleep(document.hidden); });
  window.addEventListener('resize', resize);

  /* ---- main loop ---- */
  var prev = 0, frames = 0, since = 0, slow = 0, lastHalf = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    var real = (now - prev) / 1000, dt = Math.min(0.05, Math.max(0, real)); prev = now;
    if (real > 1) { frames = 0; since = now; } // was paused
    clock += dt;
    // the pace swells and eases, and the chugging follows it
    var swell = Math.sin(clock * 0.21) * 0.6 + Math.sin(clock * 0.083) * 0.4, pace = 1 + swell * 0.14;
    dist += dt * pace;
    turn = (dist * SPEED.track / 50) % (TAU * 1400);
    kick = Math.max(0, kick - dt * 3);
    var half = Math.floor(turn / Math.PI);
    if (half !== lastHalf) { lastHalf = half; puff(0.42, 130); }
    pollPads();
    if (started) Sound.chug(SPEED.track * pace / 50 / TAU * 3, 0.8 + swell * 0.25);

    ctx.drawImage(sky, 0, 0);
    drawClouds(clock);
    scroll(A.farHills, dist * SPEED.far);
    scroll(A.nearHills, dist * SPEED.near);
    scroll(A.fieldA, dist * SPEED.back);
    runLane(back, clock, dt);
    scroll(A.fieldB, dist * SPEED.mid);
    runLane(mid, clock, dt);
    scroll(A.track, dist * SPEED.track);
    drawTrain(clock);
    runSmoke(dt);
    scroll(A.front, dist * SPEED.front);

    frames++;
    if (now - since >= 2000) {
      var fps = frames * 1000 / (now - since);
      stats.textContent = Math.round(fps) + ' fps | ' + Math.round(H * S) + 'p | ' + lastKey;
      slow = fps < 33 ? slow + 1 : 0;
      if (slow >= 2 && S > 0.7) { setQuality(2 / 3); slow = 0; } // too slow: drop to 720p
      frames = 0; since = now;
    }
  }
  setQuality(window.innerHeight * (window.devicePixelRatio || 1) >= 800 ? 1 : 2 / 3);
  requestAnimationFrame(function (now) { prev = since = now; frame(now); });
})();
