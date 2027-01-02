/* The monster truck game: hold the gas to drive, hold the other pedal to go backward.
   It shares the screen, clock and ready-drawn farm pictures with the train game (game.js),
   and costs nothing until it is picked: its own pictures are drawn on the way in.
   Written for the TV's 2017-era browser (Chromium 56): no newer JavaScript features. */
var Monster = (function () {
  'use strict';
  var TAU = Math.PI * 2, ROAD = 880, LEN = 1200, Z = 1.12;
  var HALF = 130 * Z, R = 84 * Z; // from the truck's middle to each axle; tyre size
  var kit, A, M, S = 0;           // kit: drawing helpers from game.js

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  /* ---- the dirt road: pieces that all start and end flat, so any can follow any. Each is a height in 0..LEN ---- */
  function hump(u, from, wide, high) {
    var t = (u - from) / wide; return t <= 0 || t >= 1 ? 0 : high * (1 - Math.cos(t * TAU)) / 2;
  }
  function ramp(u, from, up, down, high) { // curls up to a lip, then falls away
    var t = (u - from) / up;
    if (t <= 0) return 0;
    if (t <= 1) return high * t * t * (1.45 - 0.45 * t);
    t = (t - 1) * up / down; return t >= 1 ? 0 : high * (1 + Math.cos(t * Math.PI)) / 2;
  }
  // The far side of each ramp is gentle enough to climb in reverse.
  var PIECES = [
    function () { return 0; },
    function (u) { return hump(u, 60, 560, 16) + hump(u, 560, 580, 22); },
    function (u) { return ramp(u, 260, 380, 350, 88); },
    function (u) { return ramp(u, 180, 430, 450, 116); },
    function (u) { return hump(u, 220, 760, 84); },
    function (u) { return hump(u, 180, 280, 30) + hump(u, 460, 280, 36) + hump(u, 740, 280, 30); }
  ];
  function pieceAt(i) { // every third piece is a jump; the same spot always has the same piece
    if (i === 0 || i === 1) return 0; // the start; the road goes on for ever both ways
    var h = Math.abs(Math.sin(i * 127.1) * 43758.5) % 1;
    return (i % 3 + 3) % 3 === 2 ? 2 + Math.floor(h * 4) : h < 0.5 ? 0 : 1;
  }
  function ground(x) { var i = Math.floor(x / LEN); return ROAD - PIECES[pieceAt(i)](x - i * LEN); }
  function slope(x) { return (ground(x + 6) - ground(x - 6)) / 12; }

  /* ---- the truck: one solid body on two sprung wheels ---- */
  var GRAVITY = 1150, TOP = 800, BACK = 430, SPRING = GRAVITY / 28, DROP = 14, TURN = 21000, STEP = 1 / 120;
  var truck, spare = 0;
  function reset() {
    truck = { x: 900, y: ROAD - R, vx: 0, vy: 0, a: 0, va: 0, spin: 0, air: 0, roll: 0, sit: [0, 0], flips: 0 };
    spare = 0;
  }
  function step(dir) { // dir: 1 with the gas down, -1 in reverse, 0 for neither
    var t = truck, dt = STEP, c = Math.cos(t.a), s = Math.sin(t.a), fx = 0, fy = GRAVITY, turn = 0, touching = 0, i;
    if (t.roll > 0) { rollOver(dt); return; }
    for (i = 0; i < 2; i++) {
      var side = i ? HALF : -HALF, rx = side * c, ry = side * s, wx = t.x + rx;
      var k = slope(wx), n = 1 / Math.sqrt(1 + k * k); // along the road: (n, n*k); up out of it: (n*k, -n)
      var squash = (t.y + ry + DROP * c - (ground(wx) - R / n)) * n;
      t.sit[i] = DROP - Math.max(0, Math.min(40, squash));
      if (squash <= 0) continue;
      touching++;
      var ux = t.vx - t.va * ry, uy = t.vy + t.va * rx, into = uy * n - ux * n * k, along = ux * n + uy * n * k;
      var push = Math.max(0, SPRING * squash + 6 * into + (squash > 34 ? 260 * (squash - 34) : 0));
      var pull, v = along * dir, top = dir < 0 ? BACK : TOP;
      if (dir && v < -20) pull = dir * 480; // rolling the other way: stop first, then set off
      else if (dir) pull = dir * (195 * Math.max(0, 1 - v / top) + (v < top || dir > 0 ? 40 : 0) + Math.max(0, k * -n * dir) * GRAVITY * 0.5 * (v < 420 ? 1 : 0.55));
      else pull = Math.max(-1, Math.min(1, -along / 24)) * (Math.abs(along) < 60 ? 520 : 75 + Math.abs(along) * 0.05);
      var px = push * n * k + pull * n, py = -push * n + pull * n * k;
      fx += px; fy += py;
      turn += rx * (-push * n) - ry * push * n * k - pull * 24; // a little squat and dive, not a wheelie
    }
    if (touching) { t.air = 0; t.spin += t.vx / R * dt; }
    else { // in the air it gently levels out to meet the road, so most jumps land well
      if (!t.air) t.tumble = t.vx > 640 && pieceAt(Math.floor(t.x / LEN)) === 3 && Math.random() < 0.2; // now and then a big one tips it over
      t.air += dt; t.spin += (dir ? dir * (dir > 0 ? 13 : 8) : t.vx / R) * dt;
      var ahead = Math.atan(slope(t.x + t.vx * 0.25));
      turn += (t.tumble ? (-4.2 - t.va) * 8 : -(t.a - ahead) * 9 - t.va * 2.2) * TURN;
    }
    t.vx += fx * dt; t.vy += fy * dt; t.va += turn / TURN * dt;
    t.vx = Math.max(-BACK * 1.15, Math.min(TOP * 1.15, t.vx));
    t.x += t.vx * dt; t.y += t.vy * dt; t.a += t.va * dt;
    var deep = t.y - (ground(t.x) - R + 46);
    if (deep > 0) { t.y -= deep; if (t.vy > 0) t.vy = 0; } // never sinks into the road
    if (Math.abs(t.a) > 1.25 && t.y > ground(t.x) - R - 110) { // tipped over: carry on round and back onto the wheels
      t.roll = 0.0001; t.from = t.a; t.to = Math.abs(t.a) > Math.PI / 2 || Math.abs(t.va) > 2 ? (t.a > 0 ? TAU : -TAU) : 0; t.flips++;
    }
  }
  function rollOver(dt) {
    var t = truck, q; t.roll += dt / 0.85; q = Math.min(1, t.roll);
    t.vx = (t.vx < 0 ? -1 : 1) * Math.max(160, Math.abs(t.vx) - 120 * dt); t.x += t.vx * dt; t.spin += t.vx / R * dt;
    var ease = q * q * (3 - 2 * q);
    t.a = t.from + (t.to + Math.atan(slope(t.x)) - t.from) * ease;
    var want = ground(t.x) - R - Math.abs(Math.sin(t.a)) * 50 - (1 - Math.cos(t.a)) * 62 - Math.sin(q * Math.PI) * 40;
    t.y += (want - t.y) * Math.min(1, dt * 14);
    t.sit[0] = t.sit[1] = DROP;
    if (q >= 1) { t.roll = 0; t.a = Math.atan(slope(t.x)); t.va = 0; t.vy = 0; }
  }

  /* ---- pedals. The tablet repeats itself while a pedal is held, so if it goes quiet the pedal comes up by itself ---- */
  var QUIET = 1.3, FLICKER = 0.2, now = 0;
  var pedal = { gas: { since: -9, until: -9 }, back: { since: -9, until: -9 } };
  function down(name) { return now < pedal[name].until; }
  function set(name, held, forever) {
    var p = pedal[name];
    if (held) { if (!down(name)) { p.since = now; Sound.rev(); } p.until = forever ? Infinity : now + QUIET; }
    else if (down(name)) p.until = Math.min(p.until, p.since + FLICKER); // a quick tap still flickers the light
  }
  function pedals(gas, back, forever) { set('back', back, forever); set('gas', gas, forever); }
  function direction() { // with both held, the one pressed last wins
    var gas = down('gas'), back = down('back');
    return gas && back ? (pedal.back.since > pedal.gas.since ? -1 : 1) : gas ? 1 : back ? -1 : 0;
  }

  /* ---- pictures ---- */
  function build() {
    var P = Art.pen, sprite = P.sprite, box = P.box, oval = P.oval, line = P.line, path = P.path, i;
    M = {};
    M.road = PIECES.map(function (high, n) {
      return sprite(LEN, 380, 0, 180, function (g) {
        var q = P.seeded(40 + n), u, edge = function (col, dip) {
          g.fillStyle = col; g.beginPath(); g.moveTo(-4, 220);
          for (u = -4; u <= LEN + 4; u += 8) g.lineTo(u, dip - high(Math.max(0, Math.min(LEN, u))));
          g.lineTo(LEN + 4, 220); g.closePath(); g.fill();
        };
        edge('#9c7046', 0); edge('#d6ab74', 7); edge('#c4955f', 30); edge('#b98954', 74);
        for (i = 0; i < 95; i++) {
          u = 14 + q() * (LEN - 28); var y = 16 + q() * 110, big = 3 + y * 0.05 + q() * 3;
          oval(g, ['#dcb684', '#a67a4a', '#ab7e4d'][i % 3], u, y - high(u), big * 1.5, big * 0.8);
        }
        for (i = 0; i < 14; i++) { // tread marks
          u = 20 + i * LEN / 14; line(g, 'rgba(120,80,45,.35)', 6, [u, 46 - high(u), u + 40, 46 - high(u + 40)]);
        }
      });
    });
    var red = '#e2473d', deep = '#b5322c';
    M.body = sprite(560 * Z, 300 * Z, 280 * Z, 250 * Z, function (g) { // drawn facing left, then mirrored; origin level with the axles
      g.scale(-Z, Z); g.translate(0, 84);
      box(g, '#4a5069', -190, -128, 376, 22, 8);
      line(g, '#7c8296', 12, [-130, -96, -84, -150]); line(g, '#7c8296', 12, [130, -96, 84, -150]);
      line(g, '#33384d', 11, [66, -190, 66, -292, 96, -292, 132, -190]);
      [-22, 6, 34].forEach(function (x) { oval(g, '#dda63a', x, -316, 12, 10); oval(g, '#fff6cf', x - 4, -316, 7, 7); });
      // side pipe, out of the back: this is where the fire comes from
      line(g, '#7c8296', 20, [70, -118, 226, -118]); line(g, '#c7ccd9', 14, [70, -121, 226, -121]); box(g, '#33384d', 222, -131, 20, 26, 6);
      path(g, red, 'M-74 -216 L-46 -296 Q-42 -308 -28 -308 L48 -308 Q62 -308 62 -294 L62 -200 L-74 -200Z');
      path(g, '#cfeaf7', 'M-54 -218 L-32 -286 Q-30 -292 -24 -292 L42 -292 Q48 -292 48 -286 L48 -212 L-54 -212Z');
      g.save(); g.beginPath(); g.rect(-60, -306, 108, 94); g.clip();
      var h = A.heads.duck; g.drawImage(h.c, 4 - h.ax * 0.92, -208 - h.ay * 0.92, h.w * 0.92, h.h * 0.92); g.restore();
      line(g, deep, 8, [-20, -296, -20, -212]);
      path(g, red, 'M-228 -140 L-226 -184 Q-224 -206 -200 -210 L-70 -222 L62 -222 L66 -208 L206 -208 Q218 -208 218 -196 L214 -136 L190 -136 Q176 -176 130 -176 Q84 -176 70 -128 L-70 -128 Q-84 -176 -130 -176 Q-176 -176 -190 -140Z');
      path(g, deep, 'M-70 -150 L72 -150 L70 -128 L-70 -128Z'); box(g, deep, 62, -214, 158, 12, 6);
      line(g, deep, 4, [-64, -214, -64, -152]); line(g, deep, 4, [56, -214, 56, -152]); box(g, '#fff8e7', 28, -194, 20, 7, 3);
      path(g, '#f28a30', 'M-224 -184 Q-190 -208 -150 -202 Q-100 -202 -58 -184 Q-84 -184 -98 -176 Q-60 -170 -24 -178 Q-50 -156 -88 -158 Q-102 -178 -130 -180 Q-170 -180 -188 -156 L-226 -160Z');
      path(g, '#ffd95c', 'M-225 -178 Q-190 -198 -150 -194 Q-120 -194 -92 -186 Q-106 -182 -108 -178 Q-130 -186 -150 -182 Q-178 -176 -192 -162 L-226 -166Z');
      path(g, '#ffd166', 'M104 -202 l6 12 13 2 -9 9 2 13 -12 -6 -12 6 2 -13 -9 -9 13 -2Z');
      box(g, '#c7ccd9', -246, -152, 44, 20, 9); box(g, '#c7ccd9', 198, -150, 34, 18, 8);
      oval(g, '#dda63a', -220, -184, 12, 14); oval(g, '#fff6cf', -223, -184, 8, 11);
      // reversing lights, unlit: back corner, top of the roll bar, bumper
      box(g, '#8a6524', 203, -200, 16, 40, 6); box(g, '#8a6524', 72, -307, 30, 14, 6); box(g, '#8a6524', 214, -148, 16, 13, 5);
    });
    M.lights = sprite(560 * Z, 360 * Z, 280 * Z, 300 * Z, function (g) { // the same three, lit
      g.scale(-Z, Z); g.translate(0, 84);
      [[211, -180, 92], [87, -300, 62], [222, -141, 46]].forEach(function (p) {
        var q = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], p[2]);
        q.addColorStop(0, 'rgba(255,214,70,.95)'); q.addColorStop(0.35, 'rgba(255,200,50,.5)'); q.addColorStop(1, 'rgba(255,200,50,0)');
        g.fillStyle = q; g.fillRect(p[0] - p[2], p[1] - p[2], p[2] * 2, p[2] * 2);
      });
      box(g, '#ffc21a', 200, -204, 21, 48, 8); box(g, '#fffbe0', 206, -196, 8, 30, 4);
      box(g, '#ffc21a', 69, -309, 36, 18, 8); box(g, '#fffbe0', 76, -304, 22, 6, 3); box(g, '#ffc21a', 212, -150, 20, 17, 6);
    });
    M.tyre = sprite(174 * Z, 174 * Z, 87 * Z, 87 * Z, function (g) {
      g.scale(Z, Z);
      for (i = 0; i < 16; i++) { g.save(); g.rotate(i / 16 * TAU); box(g, '#262a3b', -10, -84, 20, 22, 5); g.restore(); }
      oval(g, '#33384d', 0, 0, 76); oval(g, '#4a5069', 0, 0, 56); oval(g, '#33384d', 0, 0, 48); oval(g, '#ffd166', 0, 0, 42);
      for (i = 0; i < 6; i++) { var a = i / 6 * TAU; oval(g, '#b5322c', Math.cos(a) * 27, Math.sin(a) * 27, 8); }
      oval(g, '#e6e9f1', 0, 0, 13);
    });
    M.fire = [0, 1, 2].map(function (n) {
      return sprite(230, 110, 210, 55, function (g) { // streams out to the left
        var tip = [-196, -178, -204][n], w = [6, -8, 2][n];
        path(g, '#f0592b', 'M6 -22 Q-50 -52 -104 ' + (-34 + w) + ' Q-90 -24 -84 -18 Q-140 -24 ' + tip + ' ' + w + ' Q-140 14 -92 16 Q-98 30 -116 ' + (38 - w) + ' Q-50 50 6 22Z');
        path(g, '#ff9c33', 'M6 -17 Q-46 -36 -84 -20 Q-74 -12 -70 -8 Q-116 -12 ' + (tip + 42) + ' ' + w + ' Q-112 8 -76 10 Q-46 36 6 17Z');
        path(g, '#ffe27a', 'M6 -11 Q-40 -22 -96 ' + w / 2 + ' Q-40 22 6 11Z'); path(g, '#fffbe2', 'M6 -6 Q-24 -10 -52 0 Q-24 10 6 6Z');
      });
    });
    M.dust = ['#d9b78a', '#c9a271', '#e4caa2'].map(function (c) { return sprite(92, 92, 46, 46, function (g) { oval(g, c, 0, 0, 44); }); });
    M.smoke = sprite(92, 92, 46, 46, function (g) { oval(g, '#8f96a6', 0, 0, 44); });
    // little copies of the tablet's pedals, with their lights: [light off, light on] for reverse and gas
    M.signs = [['#c98a12', '#ffc41f', '#57431a', 150], ['#3f8f4b', '#3df25c', '#22472a', 104]].map(function (c, tall) {
      return [0, 1].map(function (on) {
        return sprite(210, 250, 105, 240, function (g) {
          var w = c[3], h = tall ? 128 : 92, dip = on ? 9 : 0;
          if (on) {
            var q = g.createRadialGradient(0, -182, 0, 0, -182, 56); q.addColorStop(0, c[1]); q.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = q; g.fillRect(-56, -238, 112, 112);
          }
          oval(g, '#fff8e7', 0, -182, 31); oval(g, on ? c[1] : c[2], 0, -182, 24); oval(g, on ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.2)', -8, -190, 8, 6);
          if (!on) box(g, '#33384d', -w / 2, -h + 2, w, h, 18);
          box(g, '#33384d', -w / 2, -h - 8 + dip, w, h, 18); box(g, on ? '#8f96a6' : '#c7ccd9', -w / 2 + 7, -h - 1 + dip, w - 14, h - 14, 13);
          for (i = 0; i < 3; i++) box(g, c[0], -w / 2 + 20, -h + 14 + dip + i * (h - 34) / 3, w - 40, 11, 5);
        });
      });
    });

    /* ---- pigs and their mud ---- */
    M.mud = sprite(560, 110, 280, 50, function (g) {
      oval(g, '#8a5f3c', 0, 4, 262, 40); oval(g, '#7a5233', -150, 16, 110, 24); oval(g, '#8a5f3c', 190, 14, 82, 26);
      oval(g, '#6b4629', 0, 6, 226, 28); oval(g, '#83593a', -60, -2, 92, 9); oval(g, '#83593a', 96, 10, 66, 7); oval(g, '#a27a55', -84, -4, 30, 3);
    });
    M.lip = sprite(200, 50, 100, 25, function (g) { oval(g, '#6b4629', 0, 2, 84, 15); oval(g, '#83593a', -20, -3, 40, 4); });
    M.drop = sprite(26, 26, 13, 13, function (g) { oval(g, '#6b4629', 0, 0, 11); oval(g, '#8f6644', -3, -3, 4); });
    // Pigs face left; origin between the feet.
    M.pigs = [['#f7b0b8', '#ec93a0', 0], ['#f4a3a0', '#e08480', 1], ['#fbc4c4', '#f09fa6', 2]].map(function (c) {
      return sprite(220, 160, 115, 146, function (g) {
        g.strokeStyle = c[1]; g.lineWidth = 7; g.beginPath(); g.arc(82, -84, 11, 0.6, 5.4); g.stroke();
        [[-36, c[1]], [44, c[1]]].forEach(function (l) { box(g, l[1], l[0], -38, 17, 38, 6); });
        oval(g, c[0], 14, -70, 68, 46);
        [-54, 28].forEach(function (x) { box(g, c[0], x, -40, 18, 40, 7); box(g, '#8f4f5c', x, -10, 18, 10, 4); });
        g.save(); g.globalCompositeOperation = 'source-atop';
        oval(g, '#8a5f3c', 26, -30, 62, 17); oval(g, '#8a5f3c', c[2] === 1 ? 44 : 10, -104, 24, 14, 0.2); oval(g, '#8a5f3c', 66, -66, 11, 14); if (c[2] === 2) oval(g, '#8a5f3c', -12, -62, 12, 9);
        g.restore();
        P.poly(g, c[1], [-80, -132, -62, -112, -84, -98]); P.poly(g, c[1], [-26, -134, -38, -108, -18, -104]);
        oval(g, c[0], -54, -86, 38, 35); oval(g, c[1], -68, -76, 18, 13);
        oval(g, '#a8505f', -74, -76, 3.4, 4.6); oval(g, '#a8505f', -61, -76, 3.4, 4.6);
        oval(g, '#33384d', -72, -98, 4.2, 5.2); oval(g, '#33384d', -44, -98, 4.2, 5.2); oval(g, '#fff', -71, -100, 1.5); oval(g, '#fff', -43, -100, 1.5);
        g.strokeStyle = '#a8505f'; g.lineWidth = 3; g.beginPath(); g.arc(-60, -67, 11, 0.3, 2.5); g.stroke();
        oval(g, 'rgba(240,90,100,.4)', -34, -82, 7, 5); oval(g, '#8a5f3c', -36, -112, 8, 6);
      });
    });
    S = A.S;
  }

  /* ---- scenery beside the road ---- */
  /* Scenery comes in groups, kept in order from left to right, and is added at whichever end the truck is heading for. */
  var back = { groups: [], items: [], pace: 0.3, add: function (x) {
    var kind = pick(['barn', 'house', 'mill', 'trees', 'trees', 'orchard']), i, n;
    if (kind === this.last) kind = 'trees';
    this.last = kind;
    if (kind === 'barn' || kind === 'house') { this.items.push({ k: 'still', s: kind, x: x + 200, y: 620 }); return 400; }
    if (kind === 'mill') { this.items.push({ k: 'mill', x: x + 130, y: 618, p: rnd(0, 6) }); return 280; }
    n = kind === 'orchard' ? 3 : 1 + Math.floor(rnd(0, 3));
    for (i = 0; i < n; i++) this.items.push({ k: 'tree', n: kind === 'orchard' ? 2 : pick([0, 1, 3]), z: rnd(0.65, 0.95), x: x + 80 + i * 130, y: rnd(606, 622), p: rnd(0, 6) });
    return n * 130 + 40;
  } };
  var field = { groups: [], items: [], pace: 0.6, add: function (x) {
    var kind, i, self = this;
    do { kind = pick(['pigs', 'pigs', 'hay', 'cow', 'tractor', 'flowers']); } while (kind === this.last);
    if (!this.groups.length) kind = 'pigs'; // there are always pigs to see at the start
    this.last = kind;
    if (kind === 'pigs') {
      pick([['hop', 'roll', 'wiggle'], ['roll', 'hop'], ['wiggle', 'roll', 'hop'], ['hop', 'wiggle']]).forEach(function (how, n, all) {
        self.items.push({ k: 'pig', how: how, n: n, f: pick([-1, 1]), x: x + 285 + (n - (all.length - 1) / 2) * 190, y: 786 + (n % 2) * 10, p: rnd(0, 20) });
      });
      this.items.push({ k: 'mud', x: x + 285, y: 788 });
      this.items.sort(function (a, b) { return (a.k === 'pig') - (b.k === 'pig') || a.x - b.x; }); // mud first, then whoever is in it
      return 640;
    }
    if (kind === 'hay') { for (i = 0; i < 3; i++) this.items.push({ k: 'still', s: 'hay', x: x + 70 + i * 135, y: 760 + (i % 2) * 10 }); return 450; }
    if (kind === 'cow') {
      for (i = 0; i < 3; i++) this.items.push({ k: 'still', s: 'fence', x: x + i * 160, y: 724 });
      this.items.push({ k: 'cow', n: pick([0, 1]), f: pick([-1, 1]), x: x + 230, y: 766, p: rnd(0, 20), up: 0 }); return 540;
    }
    if (kind === 'tractor') { this.items.push({ k: 'still', s: 'tractor', x: x + 130, y: 764 }); return 290; }
    this.items.push({ k: 'still', s: 'flowers', x: x + 110, y: 770 }, { k: 'still', s: 'flowers', x: x + 270, y: 784 }); return 390;
  } };
  function group(lane, left, right) { // starts at left, or else ends at right
    lane.items = [];
    var wide = lane.add(0), x = left === null ? right - wide : left;
    lane.items.forEach(function (o) { o.x += x; });
    return { x: x, end: x + wide, items: lane.items };
  }
  function runLane(lane, cam, t, dt) {
    var off = cam * lane.pace, W = kit.width(), g = lane.groups;
    if (!g.length) g.push(group(lane, -60, null));
    while (g[g.length - 1].end < off + W + 300) g.push(group(lane, g[g.length - 1].end + rnd(40, 200), null));
    while (g[0].x > off - 300) g.unshift(group(lane, null, g[0].x - rnd(40, 200)));
    while (g[0].end < off - 1500) g.shift();
    while (g[g.length - 1].x > off + W + 1500) g.pop();
    g.forEach(function (one) { drawGroup(lane, one.items, off, W, t, dt); });
  }
  function drawGroup(lane, items, off, W, t, dt) {
    var i, o, x;
    for (i = 0; i < items.length; i++) {
      o = items[i]; x = o.x - off;
      if (x < -300 || x > W + 300) continue;
      if (o.k === 'still') kit.blit(A[o.s], x, o.y);
      else if (o.k === 'tree') kit.pose(A.trees[o.n], x, o.y, 0, o.z, o.z, Math.sin(t * 0.9 + o.p) * 0.025);
      else if (o.k === 'mill') { kit.blit(A.mill, x, o.y); kit.pose(A.sails, x, o.y - 196, t * 0.5 + o.p, 1, 1); }
      else if (o.k === 'mud') kit.blit(M.mud, x, o.y);
      else if (o.k === 'cow') kit.cow(o, x, t, dt);
      else drawPig(o, x, t);
    }
  }
  function drawPig(o, x, t) {
    var s = M.pigs[o.n], a = t + o.p, i, q;
    if (o.how === 'roll') { // on its back, wriggling with its feet in the air
      kit.pose(s, x + Math.sin(a * 2.2) * 10, o.y - 96, Math.sin(a * 4.4) * 0.16, o.f * 0.86, -0.86);
    } else if (o.how === 'wiggle') { // having a sit in it
      kit.pose(s, x, o.y + 24 + Math.sin(a * 5) * 3, Math.sin(a * 2.5) * 0.07, o.f * 0.86, 0.86);
    } else { // jumping up and down, splat
      q = (a * 1.15) % 1; var up = q < 0.55 ? Math.sin(q / 0.55 * Math.PI) * 52 : 0, flat = q >= 0.55 && q < 0.7 ? 0.9 : 1;
      kit.pose(s, x, o.y + 10 - up, up / 52 * -0.08 * o.f, o.f * (2 - flat) * 0.86, flat * 0.86);
      if (q >= 0.55) for (i = 0; i < 5; i++) {
        var f = (q - 0.55) / 0.45, d = (i - 2) * 46;
        kit.pose(M.drop, x + d * (0.6 + f), o.y + 4 - Math.sin(f * Math.PI) * (62 - Math.abs(i - 2) * 12), 0, 1 - f * 0.5, 1 - f * 0.5);
      }
    }
    kit.blit(M.lip, x, o.y + (o.how === 'roll' ? 6 : 20));
  }

  /* ---- dust and exhaust: a fixed pool, so a long session never grows ---- */
  var bits = [], at = 0, owe = 0;
  for (var b = 0; b < 40; b++) bits.push({ life: 0 });
  function bit(s, x, y, vx, vy, size, life) {
    var p = bits[at]; at = (at + 1) % bits.length;
    p.s = s; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.size = size; p.full = p.life = life;
  }
  function runBits(cam, dt) {
    for (var i = 0; i < bits.length; i++) {
      var p = bits[i]; if (p.life <= 0) continue;
      p.life -= dt; if (p.life <= 0) continue;
      var q = 1 - p.life / p.full, k = p.size * (0.4 + 0.6 * q);
      p.x += p.vx * dt; p.y += p.vy * dt;
      kit.fade(0.75 * (1 - q)); kit.pose(p.s, p.x - cam, p.y, 0, k, k);
    }
    kit.fade(1);
  }

  /* ---- putting it together ---- */
  var ahead = 0.36, heard = 0, wasAir = 0, lastVroom = 0, REV = 4.8; // REV: the idling engine in monster-ride.mp3 revs this often
  function enter(tools) { kit = tools; reset(); pedals(false, false); ahead = 0.36; back.groups = []; field.groups = []; field.last = ''; }
  function frame(t, dt) {
    now = t;
    if (A !== kit.art() || S !== kit.art().S) { A = kit.art(); build(); }
    var gas = down('gas'), reverse = down('back'), dir = direction(), tr = truck, W = kit.width(), i;
    for (spare = Math.min(0.06, spare + dt); spare >= STEP; spare -= STEP) step(dir);
    var fast = Math.min(1, Math.abs(tr.vx) / TOP), still = Math.abs(tr.vx) < 12;
    // show more of the road on the side it is heading for
    ahead += ((tr.vx < -40 ? 0.56 : dir > 0 || fast > 0.3 ? 0.31 : 0.36) - ahead) * Math.min(1, dt * 0.8);
    var cam = tr.x - W * ahead;

    kit.sky(t);
    kit.scroll(A.farHills, cam * 0.05); kit.scroll(A.nearHills, cam * 0.12);
    kit.scroll(A.fieldA.plain[0], cam * 0.3, A.fieldA.y); runLane(back, cam, t, dt);
    kit.scroll(A.fieldB.plain[0], cam * 0.6, A.fieldB.y); runLane(field, cam, t, dt);
    for (i = Math.floor(cam / LEN); i * LEN < cam + W; i++) kit.blit(M.road[pieceAt(i)], i * LEN - cam, ROAD);

    // standing still it grumbles, with a slow rev now and then, in time with the sound
    var beat = ((Sound.time() || t) % REV) / REV, rev = still && !dir ? Math.max(0, Math.sin(Math.min(1, beat / 0.42) * Math.PI)) : 0;
    var shake = still ? 1 + rev * 2.2 : 0.5, c = Math.cos(tr.a), s = Math.sin(tr.a), x = tr.x - cam;
    var spot = function (bx, by) { return [x + bx * c - by * s, tr.y + bx * s + by * c]; }; // a point on the truck
    var wheel = function (n, dx, dy) {
      var p = spot((n ? HALF : -HALF) + dx, tr.sit[n] + dy); kit.pose(M.tyre, p[0], p[1], tr.spin, 1, 1);
    };
    var g = ground(tr.x), high = Math.max(0, g - R - tr.y);
    kit.shade(x, g + 6, 250 * Math.max(0.5, 1 - high / 500), 13, 0.22);
    runBits(cam, dt);
    wheel(0, 20, -6); wheel(1, -24, -6);
    if (gas) {
      var hot = spot(-236 * Z, -35 * Z), f = 0.82 + Math.sin(t * 31) * 0.1 + Math.sin(t * 47) * 0.08;
      kit.pose(M.fire[Math.floor(t * 14) % 3], hot[0], hot[1], tr.a, f * 1.05, 0.85 + Math.sin(t * 39) * 0.12);
    }
    var by = Math.sin(t * 46) * shake, tilt = tr.a + Math.sin(t * 39) * 0.0016 * shake - rev * 0.014;
    kit.pose(M.body, x, tr.y + by - rev * 4, tilt, 1, 1);
    if (reverse) kit.pose(M.lights, x, tr.y + by, tilt, 1, 1);
    wheel(0, 0, 0); wheel(1, 0, 0);
    kit.front(cam * 1.5);
    kit.blit(M.signs[0][reverse ? 1 : 0], 130, 1062); kit.blit(M.signs[1][gas ? 1 : 0], W - 110, 1062);

    // dust from the tyres, a puff of exhaust when idling, a cloud on landing
    var trail = tr.vx < 0 ? HALF : -HALF, stopping = dir && !still && tr.vx * dir < 0;
    owe += dt * (tr.air || tr.roll ? 0 : stopping ? 26 : fast * 16);
    for (; owe >= 1; owe--) bit(pick(M.dust), tr.x + trail * 1.27, ground(tr.x + trail) - 10, tr.vx * 0.25, -rnd(20, 90), rnd(0.5, 1.1), rnd(0.5, 0.9));
    if (!tr.air && wasAir > 0.3) for (i = 0; i < 8; i++) bit(pick(M.dust), tr.x + (i - 3.5) * 60, ground(tr.x) - 8, tr.vx * 0.5 + (i - 3.5) * 40, -rnd(40, 130), rnd(0.8, 1.4), rnd(0.5, 0.9));
    wasAir = tr.air;
    if (t - lastVroom > (rev > 0.3 ? 0.12 : 0.5) && still && !dir) { lastVroom = t; bit(M.smoke, tr.x - 262, tr.y - 40, -rnd(50, 90) - rev * 90, -rnd(20, 50), 0.35 + rev * 0.5, 0.9); }

    if (t - heard > 0.09 || t < heard) {
      heard = t;
      if (stopping && fast > 0.35 && t - (frame.squeal || -9) > 2) { frame.squeal = t; Sound.play('monster-brake'); }
      Sound.motor(dir || !still ? (dir ? 1 : 0.5) * (stopping ? 0.5 : 1) : 0, 0.62 + fast * 0.85 + (dir ? 0.14 : 0) + (tr.air > 0.1 && dir ? 0.2 : 0));
    }
  }
  return { enter: enter, frame: frame, pedals: pedals, holding: down, test: { step: step, reset: reset, truck: function () { return truck; }, ground: ground, pictures: function () { return M; } } };
})();
