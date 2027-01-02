(function () {
  'use strict';
  var H = 1080, W = 1920, RAIL = 955, TAU = Math.PI * 2;
  var canvas = document.getElementById('game'), ctx = canvas.getContext('2d', { alpha: false });
  var title = document.getElementById('title'), stats = document.getElementById('stats');
  var onTV = /Tizen|SMART-TV|SmartTV/i.test(navigator.userAgent);
  var A, S;
  if (!/stats/.test(location.hash)) stats.style.display = 'none'; // add #stats to the address to see speed and sound status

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

  /* ---- the journey: farm, meadow, forest, and round again ---- */
  var LEG = 70, MIDDLE = 1150; // about seconds per area; where on screen a change is centred
  function areaAt(where, speed) { return Math.floor(Math.max(0, (where - MIDDLE) / speed) / LEG) % 3; }
  function scrollArea(set, speed) {
    var off = dist * speed, i = Math.floor(off / A.TILE), tile = set.plain[0].c.width, x = -Math.round((off % A.TILE) * S);
    for (; x < canvas.width; x += tile, i++) {
      var from = areaAt(i * A.TILE, speed), to = areaAt((i + 1) * A.TILE, speed);
      ctx.drawImage((from === to ? set.plain : set.melt)[from].c, x, Math.round(set.y * S));
    }
  }

  /* ---- scenery: two lanes that scroll at different speeds ---- */
  var SPEED = { far: 22, near: 55, back: 120, mid: 205, track: 330, front: 560 };
  var dist = (parseFloat(location.hash.slice(1)) || 0) * 70; // #1 starts in the meadow, #2 in the forest
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  var back = { speed: SPEED.back, items: [], next: 0, last: '', tree: function (n, x, z) {
    this.put({ k: 'tree', n: n, z: z, x: x, y: rnd(604, 620), p: rnd(0, 6) });
  }, add: function (x) {
    var kind, area = areaAt(x, this.speed);
    if (area === 1) { // a few trees with open sky between
      var few = 1 + Math.floor(rnd(0, 2));
      for (var j = 0; j < few; j++) this.tree(pick([3, 3, 0, 5]), x + 70 + j * 120, rnd(0.6, 0.9));
      return few * 120 + 150;
    }
    if (area === 2) { // a wall of pines
      this.put({ k: 'wood', n: pick([0, 1, 1, 2, 2, 3, 4]), x: x + 60, y: rnd(604, 620) }); return rnd(-25, 20);
    }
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
    var kind, i, area = areaAt(x, this.speed);
    if (area === 1) {
      do { kind = pick(['flock', 'flock', 'flowers', 'butterflies']); } while (kind === this.last && kind !== 'flock');
      this.last = kind;
      if (kind === 'flock') {
        var size = 3 + Math.floor(rnd(0, 3)), mum = Math.floor(rnd(0, size));
        for (i = 0; i < size; i++) this.put({ k: 'sheep', n: i === mum ? 0 : 1, f: pick([-1, 1]), x: x + 80 + i * 145 + rnd(-15, 15), y: rnd(682, 712), p: rnd(0, 20), up: 0 });
        return size * 145 + 60;
      }
      if (kind === 'flowers') { this.put({ k: 'still', s: 'flowers', x: x + 110, y: 694 }); this.put({ k: 'still', s: 'flowers', x: x + 270, y: 706 }); return 390; }
      for (i = 0; i < 4; i++) this.put({ k: 'fly', n: i % 3, x: x + 60 + i * 80, y: rnd(560, 640), p: rnd(0, 9) });
      return 330;
    }
    if (area === 2) {
      do { kind = pick(['log', 'ferns', 'ferns', 'pine']); } while (kind === this.last);
      this.last = kind;
      if (kind === 'log') { this.put({ k: 'still', s: 'log', x: x + 110, y: 688 }); return 300; }
      if (kind === 'pine') { this.put({ k: 'wood', n: 3, x: x + 90, y: 672 }); return 330; }
      this.put({ k: 'still', s: 'fernBush', x: x + 70, y: 680 }); this.put({ k: 'still', s: 'fernBush', x: x + 190, y: 690 }); return 330;
    }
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

  back.next = dist * SPEED.back - 200; mid.next = dist * SPEED.mid - 200;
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
      else if (o.k === 'wood') blit(A.woods[o.n], x, o.y);
      else if (o.k === 'mill') { blit(A.mill, x, o.y); pose(A.sails, x, o.y - 196, t * 0.5 + o.p, 1, 1); }
      else if (o.k === 'tractor') blit(A.tractor, x, o.y + Math.sin(t * 22) * 0.8);
      else if (o.k === 'sheep') drawSheep(o, x, t, dt);
      else if (o.k === 'fly') {
        var fx = x + Math.sin(t * 0.9 + o.p) * 34, fy = o.y + Math.sin(t * 1.7 + o.p) * 22, flap = 0.25 + Math.abs(Math.sin(t * 9 + o.p)) * 0.75;
        pose(A.wing[o.n], fx, fy, 0, flap, 1); pose(A.wing[o.n], fx, fy, 0, -flap, 1);
      }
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

  function drawSheep(o, x, t, dt) {
    var c = A.sheep[o.n], z = o.n ? 0.72 : 1, near = Math.abs(x - W * 0.55) < 380 || t < tootUntil;
    o.up += ((near ? 1 : 0) - o.up) * Math.min(1, dt * 4);
    // lambs give a little skip now and then, and everyone hops for the whistle
    var skip = o.n ? Math.max(0, Math.sin(t * 0.8 + o.p) - 0.8) * 5 : 0;
    var hop = Math.abs(Math.sin((t + o.p) * 7)) * (t < tootUntil ? (o.n ? 20 : 7) : skip * 22);
    pose(c.body, x, o.y - hop, 0, o.f * z, z);
    var nod = Math.sin(t * 3 + o.p) * 0.06;
    pose(c.head, x - 46 * o.f * z, o.y - (62 + 24 * o.up) * z - hop, (-0.4 * (1 - o.up) + nod) * o.f, o.f * z, z);
  }

  /* ---- deer: they bound along beside the train, a little faster than the scenery ---- */
  var deer = [], nextDeer = 0;
  function runDeer(t, dt) {
    var i, d, off = dist * SPEED.mid;
    if (areaAt(off + 700, SPEED.mid) === 2 && areaAt(off + 3000, SPEED.mid) === 2 && !deer.length && t > nextDeer) {
      var left = Math.random() < 0.3, herd = 2 + Math.floor(rnd(0, 2));
      for (i = 0; i < herd; i++) deer.push({ f: left ? -1 : 1, x: left ? W + 160 + i * 190 : -160 - i * 190, v: (left ? -330 : 150) + rnd(-8, 8), y: 704 + (i % 2) * 10, n: i === 0 ? 0 : 1, z: i === 2 ? 0.62 : i === 1 ? 0.85 : 0.95, p: i * 1.1 });
    }
    for (i = deer.length - 1; i >= 0; i--) {
      d = deer[i]; d.x += d.v * dt;
      if (d.f > 0 ? d.x > W + 170 : d.x < -170) { deer.splice(i, 1); nextDeer = t + rnd(2, 6); continue; }
      if (d.x > -170 && d.x < W + 170) drawDeer(d, t);
    }
  }
  function drawDeer(d, t) {
    var a = t * 7.5 + d.p, z = d.z, f = d.f, up = Math.max(0, Math.sin(a)) * (t < tootUntil ? 46 : 26) * z;
    var tilt = -Math.cos(a) * 0.11, y = d.y - 88 * z - up, c = Math.cos(tilt), s = Math.sin(tilt);
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#284628'; ctx.beginPath();
    ctx.ellipse(d.x * S, d.y * S, 62 * z * S * (1 - up / 120), 7 * S, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    var leg = function (lx, ly, swing) {
      pose(A.deer.leg, d.x + (lx * c - ly * s) * z * f, y + (lx * s + ly * c) * z, swing * f, z * f, z);
    };
    var front = -0.15 - Math.sin(a + 0.5) * 0.75, rear = 0.1 + Math.sin(a + 0.9) * 0.75;
    leg(44, 6, front + 0.3); leg(-44, 6, rear - 0.28);
    pose(A.deer.bodies[d.n], d.x, y, tilt * f, z * f, z);
    leg(36, 8, front); leg(-48, 4, rear);
  }

  /* ---- passers-by: each of the tablet's other buttons sends one across from right to left, every kind in turn ---- */
  var PASSERS = {
    dino: { speed: 480, sounds: ['roar-rex', 'roar-tri', 'roar-long'], draw: drawDino },
    truck: { speed: 620, sounds: ['truck-deep', 'truck-mid', 'truck-high'], draw: drawTruck }
  };
  var passing = [];
  function pass(name, silent) {
    var p = PASSERS[name];
    if (clock - p.last < 1.5) return; // button mashing: one at a time
    var n = p.turn || 0; p.last = clock; p.turn = (n + 1) % p.sounds.length;
    passing.push({ kind: p, n: n, x: W + 320, t: clock });
    if (!silent) Sound.play(p.sounds[n]);
  }
  function runPassers(t, dt) {
    for (var i = passing.length - 1; i >= 0; i--) {
      var o = passing[i]; o.x -= o.kind.speed * dt;
      if (o.x < -420) passing.splice(i, 1); else o.kind.draw(o, t);
    }
  }
  function drawTruck(o, t) {
    var a = t - o.t, y = 730, i, q, bump = function (p) { return Math.abs(Math.sin(a * 5.5 + p)) * 9; };
    for (i = 0; i < 5; i++) { // dust behind
      q = (a * 1.6 + i / 5) % 1;
      ctx.globalAlpha = 0.7 * (1 - q); pose(A.puffs[i % 3], o.x + 200 + q * 170, y - 14 - q * 46, 0, 0.25 + q * 0.5, 0.25 + q * 0.5);
    }
    ctx.globalAlpha = 0.2; ctx.fillStyle = '#284628'; ctx.beginPath();
    ctx.ellipse(o.x * S, y * S, 225 * S, 12 * S, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    var front = bump(0), rear = bump(1.1), spin = -a * 9;
    pose(A.tyre, o.x - 108, y - 82, spin, 0.9, 0.9); pose(A.tyre, o.x + 150, y - 82, spin, 0.9, 0.9); // far side
    pose(A.trucks[o.n], o.x, y - 8 - (front + rear) * 0.7, (rear - front) * 0.004 + Math.sin(a * 11) * 0.008, 1, 1);
    pose(A.tyre, o.x - 130, y - 84 - front, spin, 1, 1); pose(A.tyre, o.x + 130, y - 84 - rear, spin, 1, 1);
  }
  function drawDino(o, t) {
    var d = A.dinos[o.n], a = (t - o.t) * 9, y = 728, hop = Math.abs(Math.sin(a)) * 16, two = d.hips.length === 1, k;
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#284628'; ctx.beginPath();
    ctx.ellipse((o.x + 10) * S, y * S, (170 - hop) * S, 11 * S, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    var leg = function (s, h, dx, swing) { pose(s, o.x + h[0] + dx, y + h[1] - hop, swing, 1, 1); };
    for (k = 0; k < d.hips.length; k++) leg(d.far, d.hips[k], two ? -24 : 22, Math.sin(a + k * 2.4 + Math.PI) * 0.6);
    pose(d.body, o.x, y - hop, Math.sin(a * 2) * 0.025, 1, 1);
    for (k = 0; k < d.hips.length; k++) leg(d.near, d.hips[k], 0, Math.sin(a + k * 2.4) * 0.6);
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
    var joy = t < tootUntil || passing.length ? Math.abs(Math.sin(t * 9 + p)) * 11 : 0;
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
    if (inMenu) play(current);
    Sound.start();
    if (onTV) goFull();
    begin(); if (current === 'train') toot(); else if (current === 'colors') nextColor();
  }
  function begin() {
    title.className = 'gone';
    setTimeout(function () { if (title.className) title.style.display = 'none'; }, 700);
    if (!started) {
      started = true;
      if (onTV) history.pushState(1, '');
    }
  }
  function toot(silent) {
    if (clock - lastPress < 0.15) return; // one physical press can arrive as key + click
    lastPress = clock;
    if (clock - lastChoo > 1.5) { lastChoo = clock; tootUntil = clock + 1.4; kick = 1; burst = 15; if (!silent) Sound.choo(); }
    else puff(0.8, 210); // button mashing still gets a little puff
  }

  /* ---- which game is on: the tablet picks. Both share this page's canvas, clock and main loop ---- */
  var current = 'train', inMenu = false, hint = document.getElementById('hint');
  function play(game) {
    if (inMenu) { inMenu = false; Sound.hush(false); title.querySelector('h1').textContent = heading; title.querySelector('p').textContent = ask; }
    if (game === current) return;
    current = game; passing = []; Sound.use(game);
    Colors.leave(); if (game === 'monster') Monster.enter(kit); else { Sound.motor(0); hint.style.display = 'none'; }
    if (game === 'colors') Colors.enter(kit);
  }
  var heading = title.querySelector('h1').textContent, ask = 'Press OK to start';
  function menu() { // the game just left idles quietly behind the title
    inMenu = true; Monster.pedals(false, false); if (current === 'colors') Colors.enter(kit); Sound.hush(true); hint.style.display = 'none';
    title.querySelector('h1').textContent = 'Pick a game!'; title.querySelector('p').textContent = 'Tap one on the tablet';
    title.style.display = 'block'; title.className = '';
  }
  // 'brake' is what a tablet page opened before the reverse pedal still says for its left pedal
  var PEDALS = { gas: [1, 0], back: [0, 1], brake: [0, 1], both: [1, 1], coast: [0, 0] };
  function drive(word, held) {
    var p = PEDALS[word]; begin(); Monster.pedals(p[0], p[1], held);
  }
  function monsterWord(word, fresh) { // never waits for the sound: the truck must answer the pedals at once
    lastKey = 'tablet';
    if (word === 'gomonster') { play('monster'); begin(); } else drive(word);
    if (fresh) Sound.knock(function (ok) { if (ok) Sound.start(); hint.style.display = ok || current !== 'monster' || inMenu ? 'none' : 'block'; });
  }
  // The color game. Its words are the nine color names themselves.
  function isColor(word) { return Colors.names.indexOf(word) >= 0; }
  function colorWord(word) { // like the truck, never waits for the sound
    lastKey = 'tablet'; play('colors'); begin();
    if (isColor(word)) Colors.pick(word);
    Sound.knock(function (ok) {
      if (ok) { Sound.start(); if (isColor(word)) Sound.say(word); }
      hint.style.display = ok || current !== 'colors' || inMenu ? 'none' : 'block';
    });
  }
  var turnOf = -1;
  function nextColor() { // with the remote, a mouse or a keyboard: each press shows the next color
    hint.style.display = 'none';
    if (Colors.showing()) return;
    turnOf = (turnOf + 1) % Colors.names.length; Colors.pick(Colors.names[turnOf]); Sound.say(Colors.names[turnOf]);
  }
  // The same kit of drawing tools the train uses, lent to monster.js.
  var kit = {
    art: function () { return A; }, width: function () { return W; }, blit: blit, pose: pose, cow: drawCow,
    sky: function (t) { ctx.drawImage(sky, 0, 0); drawClouds(t); },
    scroll: function (s, offset, y) {
      var tile = s.c.width, x = -Math.round((((offset % A.TILE) + A.TILE) % A.TILE) * S);
      for (; x < canvas.width; x += tile) ctx.drawImage(s.c, x, Math.round((y === undefined ? s.y : y) * S));
    },
    front: function (offset) { kit.scroll(A.front.plain[0], offset, A.front.y); },
    thread: function (x, y, x2, y2, col, w, sag, bendX) { // a line that bends through its middle
      ctx.strokeStyle = col; ctx.lineWidth = w * S; ctx.beginPath(); ctx.moveTo(x * S, y * S); ctx.quadraticCurveTo((bendX === undefined ? (x + x2) / 2 : bendX) * S, ((y + y2) / 2 + sag) * S, x2 * S, y2 * S); ctx.stroke();
    },
    fade: function (a) { ctx.globalAlpha = a; },
    shade: function (x, y, rx, ry, dark) {
      ctx.globalAlpha = dark; ctx.fillStyle = '#4a3320'; ctx.beginPath(); ctx.ellipse(x * S, y * S, rx * S, ry * S, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    }
  };
  // With the remote or a keyboard: OK, right or up is the gas, left or down is reverse.
  var keys = {};
  function keyPedal(e, isDown) {
    var name = { 13: 'gas', 32: 'gas', 38: 'gas', 39: 'gas', 37: 'back', 40: 'back' }[e.keyCode];
    if (!name || current !== 'monster' || (inMenu && isDown)) return false;
    keys[name] = isDown; lastKey = 'key ' + e.keyCode;
    if (!e.repeat && isDown) { Sound.start(); if (onTV) goFull(); hint.style.display = 'none'; }
    drive(keys.gas ? keys.back ? 'both' : 'gas' : keys.back ? 'back' : 'coast', true);
    return true;
  }
  function letGo() { keys = {}; Monster.pedals(false, false); }
  window.addEventListener('keyup', function (e) { keyPedal(e, false); });
  window.addEventListener('mouseup', letGo); window.addEventListener('blur', letGo);

  // The tablet's button (go/). If the TV won't play sound before its own OK button has been
  // pressed, taps still toot in silence and "Press OK to start" stays up.
  function fromTablet(act) {
    lastKey = 'tablet';
    Sound.knock(function (ok) { if (ok) { Sound.start(); begin(); } act(!ok); });
  }
  function listenForTablet() {
    var code = '', lastWord = '', box = document.getElementById('tablet');
    try { code = TrainLink.tidy(localStorage.getItem('train-code')); } catch (e) { /* storage is off */ }
    if (!code) code = TrainLink.newCode();
    try { localStorage.setItem('train-code', code); } catch (e) { /* a new code next time */ }
    box.querySelector('b').textContent = code; box.style.display = 'block';
    var link = TrainLink.open(code, 'tv', function (word) {
      var pedal = PEDALS.hasOwnProperty(word), train = word === 'toot' || word === 'gotrain' || PASSERS.hasOwnProperty(word), color = word === 'gocolors' || isColor(word);
      if ((word !== 'hi' && word !== 'menu' && word !== 'gomonster' && !pedal && !train && !color) || document.hidden) return;
      // a held pedal repeats itself three times a second: one answer is enough
      var fresh = !pedal || word !== lastWord;
      if (fresh) link.send('here');
      if (word !== 'hi') lastWord = word;
      if (word === 'menu') menu();
      if (word === 'coast' && (current !== 'monster' || inMenu)) return;
      if (pedal && (current !== 'monster' || inMenu)) play('monster'); // the TV was restarted: catch up with the tablet
      if (pedal || word === 'gomonster') monsterWord(word, fresh);
      if (color) colorWord(word);
      if (train) play('train');
      if (word === 'gotrain') fromTablet(function () {});
      if (word === 'toot') fromTablet(toot);
      if (PASSERS.hasOwnProperty(word)) fromTablet(function (silent) { pass(word, silent); });
    }, function (online) { if (online) link.send('here'); });
    Colors.onDone = function () { link.send('done'); };
  }
  if (onTV || /tablet/.test(location.hash)) quietly(listenForTablet); // add #tablet to the address to try it on a computer

  // On a computer only: a sound button, the M and Esc keys, and silence when you click away.
  if (!onTV) {
    var button = document.getElementById('mute');
    var toggle = function () { button.textContent = Sound.mute() ? 'Sound on' : 'Sound off'; };
    button.style.display = 'block'; document.documentElement.style.cursor = document.body.style.cursor = 'auto';
    ['mousedown', 'touchend', 'click'].forEach(function (type) {
      button.addEventListener(type, function (e) {
        e.stopPropagation(); if (type === 'click') { toggle(); button.blur(); }
      });
    });
    window.addEventListener('keydown', function (e) {
      if (e.keyCode !== 77 && e.keyCode !== 27) return;
      e.stopImmediatePropagation(); if (!e.repeat) toggle();
    });
    window.addEventListener('blur', function () { Sound.sleep(true); });
    window.addEventListener('focus', function () { Sound.sleep(document.hidden); });
  }
  window.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.keyCode === 27 || (e.keyCode >= 112 && e.keyCode <= 123)) return;
    e.preventDefault(); if (keyPedal(e, true) || e.repeat) return;
    var extra = onTV || current !== 'train' ? '' : { 68: 'dino', 84: 'truck' }[e.keyCode]; // D and T on a computer, to try them out
    if (extra) { Sound.start(); begin(); pass(extra); return; }
    press('key ' + e.keyCode);
  });
  ['mousedown', 'touchend', 'click'].forEach(function (type) {
    window.addEventListener(type, function (e) { if (e.cancelable) e.preventDefault();
      if (current === 'monster' && !inMenu) { if (type === 'mousedown') { Sound.start(); drive(e.clientX > window.innerWidth / 2 ? 'gas' : 'back', true); } return; }
      press(type); }, { passive: false });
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
    pollPads();
    if (current === 'monster') Monster.frame(clock, dt); else if (current === 'colors') Colors.frame(clock, dt); else trainFrame(dt);
    count(now);
  }
  function trainFrame(dt) {
    // the pace swells and eases, and the chugging follows it
    var swell = Math.sin(clock * 0.21) * 0.6 + Math.sin(clock * 0.083) * 0.4, pace = 1 + swell * 0.14;
    dist += dt * pace;
    turn = (dist * SPEED.track / 50) % (TAU * 1400);
    kick = Math.max(0, kick - dt * 3);
    var half = Math.floor(turn / Math.PI);
    if (half !== lastHalf) { lastHalf = half; puff(0.42, 130); }

    ctx.drawImage(sky, 0, 0);
    drawClouds(clock);
    scroll(A.farHills, dist * SPEED.far);
    scroll(A.nearHills, dist * SPEED.near);
    scrollArea(A.fieldA, SPEED.back);
    runLane(back, clock, dt);
    scrollArea(A.fieldB, SPEED.mid);
    runLane(mid, clock, dt);
    runDeer(clock, dt);
    runPassers(clock, dt);
    scroll(A.track, dist * SPEED.track);
    drawTrain(clock);
    runSmoke(dt);
    scrollArea(A.front, SPEED.front);
  }
  function count(now) {
    frames++;
    if (now - since >= 2000) {
      var fps = frames * 1000 / (now - since);
      stats.textContent = 'v15 | ' + Math.round(fps) + ' fps | ' + Math.round(H * S) + 'p | ' + lastKey + ' | sound ' + Sound.status();
      slow = fps < 33 ? slow + 1 : 0;
      if (slow >= 2 && S > 0.7) { setQuality(2 / 3); slow = 0; } // too slow: drop to 720p
      frames = 0; since = now;
    }
  }
  // The installed TV app starts at 720p: that is the size that ran smoothly on the NU6950.
  setQuality(!window.TRAIN_APP && window.innerHeight * (window.devicePixelRatio || 1) >= 800 ? 1 : 2 / 3);
  if (/colors/.test(location.hash)) play('colors'); // add #colors to the address to try it on a computer
  if (/monster/.test(location.hash)) play('monster'); // add #monster to the address to try the truck on a computer
  requestAnimationFrame(function (now) { prev = since = now; frame(now); });
  window.TRAIN_RUNNING = true; // tells the TV app's loader that this copy of the game works
})();
