/* All artwork is drawn once into off-screen canvases, then only copied each frame.
   Written for the TV's 2017-era browser (Chromium 56): no newer JavaScript features. */
var Art = (function () {
  'use strict';
  var TAU = Math.PI * 2, S = 1;

  // A sprite: a w x h canvas whose anchor point is (ax, ay), in 1080-line units.
  function sprite(w, h, ax, ay, draw) {
    var c = document.createElement('canvas');
    c.width = Math.ceil(w * S); c.height = Math.ceil(h * S);
    var g = c.getContext('2d');
    g.scale(S, S); g.translate(ax, ay);
    g.lineCap = g.lineJoin = 'round';
    draw(g);
    return { c: c, ax: ax, ay: ay, w: w, h: h };
  }
  function seeded(n) {
    return function () { n = (n * 16807) % 2147483647; return n / 2147483647; };
  }
  function box(g, col, x, y, w, h, r) {
    r = Math.min(r || 0, w / 2, h / 2);
    g.fillStyle = col; g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill();
  }
  function oval(g, col, x, y, rx, ry, rot) {
    g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry === undefined ? rx : ry, rot || 0, 0, TAU); g.fill();
  }
  function poly(g, col, pts) {
    g.fillStyle = col; g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.closePath(); g.fill();
  }
  function line(g, col, w, pts) {
    g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.stroke();
  }
  function path(g, col, d) { g.fillStyle = col; g.fill(new Path2D(d)); }

  var TILE = 2048;
  // Hill outline that joins up with itself at the tile edges.
  function ridge(base, a1, n1, a2, n2, p) {
    return function (x) {
      var t = x / TILE * TAU;
      return base + a1 * Math.sin(t * n1 + p) + a2 * Math.sin(t * n2 + p * 2.3);
    };
  }
  function land(g, col, f, bottom) {
    g.fillStyle = col; g.beginPath(); g.moveTo(-4, bottom);
    for (var x = -4; x <= TILE + 4; x += 8) g.lineTo(x, f(x));
    g.lineTo(TILE + 4, bottom); g.closePath(); g.fill();
  }
  // Run a drawing at x and again one tile away, so nothing is cut at the seam.
  function wrap(g, x, draw) {
    for (var k = -1; k <= 1; k++) { g.save(); g.translate(x + k * TILE, 0); draw(); g.restore(); }
  }

  function wheel(r, spokes, col) {
    return sprite(r * 2 + 4, r * 2 + 4, r + 2, r + 2, function (g) {
      oval(g, '#33384d', 0, 0, r); oval(g, col, 0, 0, r * 0.82); oval(g, '#4a5069', 0, 0, r * 0.66);
      for (var i = 0; i < spokes; i++) {
        var a = i / spokes * TAU;
        line(g, col, r * 0.13, [0, 0, Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7]);
      }
      oval(g, col, 0, 0, r * 0.24); oval(g, '#33384d', 0, 0, r * 0.1);
    });
  }

  // Passenger heads: friendly animals, about 60 wide, anchored at the chin.
  function head(kind) {
    return sprite(100, 124, 50, 104, function (g) {
      var eye = function (y, dx) {
        oval(g, '#33384d', -dx, y, 4, 5); oval(g, '#33384d', dx, y, 4, 5);
        oval(g, '#fff', -dx + 1.4, y - 2, 1.4); oval(g, '#fff', dx + 1.4, y - 2, 1.4);
      };
      var smile = function (y, w) {
        g.strokeStyle = '#33384d'; g.lineWidth = 2.6; g.beginPath(); g.arc(0, y, w, 0.25, Math.PI - 0.25); g.stroke();
      };
      var cheeks = function (y) { oval(g, 'rgba(240,110,110,.35)', -20, y, 6, 4); oval(g, 'rgba(240,110,110,.35)', 20, y, 6, 4); };
      if (kind === 'bear') {
        oval(g, '#8f5e3c', -23, -52, 11); oval(g, '#8f5e3c', 23, -52, 11);
        oval(g, '#a8734b', 0, -29, 31, 29); oval(g, '#e9cda6', 0, -18, 15, 12);
        oval(g, '#33384d', 0, -24, 6, 4); eye(-34, 13); smile(-20, 7);
        box(g, '#3f6fb0', -27, -72, 54, 22, 10); box(g, '#2f5690', -30, -56, 64, 8, 4);
        oval(g, '#ffd166', 0, -63, 5);
      } else if (kind === 'bunny') {
        oval(g, '#f4efe9', -12, -74, 8, 26, -0.12); oval(g, '#f4efe9', 12, -74, 8, 26, 0.12);
        oval(g, '#f3b8bd', -12, -72, 4, 18, -0.12); oval(g, '#f3b8bd', 12, -72, 4, 18, 0.12);
        oval(g, '#f4efe9', 0, -28, 29, 28); oval(g, '#ef8f98', 0, -24, 5, 3.5); eye(-32, 12); smile(-21, 6); cheeks(-20);
      } else if (kind === 'pig') {
        poly(g, '#ec93a0', [-28, -62, -8, -50, -26, -38]); poly(g, '#ec93a0', [28, -62, 8, -50, 26, -38]);
        oval(g, '#f7b0b8', 0, -28, 30, 28); oval(g, '#ec93a0', 0, -23, 13, 9);
        oval(g, '#b9606f', -5, -23, 2.5, 3.5); oval(g, '#b9606f', 5, -23, 2.5, 3.5); eye(-37, 13); smile(-16, 7);
      } else if (kind === 'cat') {
        poly(g, '#f09a4a', [-29, -68, -6, -50, -28, -32]); poly(g, '#f09a4a', [29, -68, 6, -50, 28, -32]);
        oval(g, '#f6ad62', 0, -28, 30, 27); oval(g, '#fff3df', 0, -17, 14, 10);
        line(g, '#d9803a', 4, [0, -54, 0, -44]); line(g, '#d9803a', 4, [-9, -52, -8, -45]); line(g, '#d9803a', 4, [9, -52, 8, -45]);
        oval(g, '#d96a6a', 0, -23, 4, 3); eye(-32, 13); smile(-21, 6);
      } else if (kind === 'duck') {
        line(g, '#ffd95c', 6, [0, -54, 6, -68]); oval(g, '#ffd95c', 0, -28, 28, 28);
        oval(g, '#f2913d', 0, -19, 15, 7); line(g, '#cf7224', 2, [-12, -19, 12, -19]); eye(-34, 12); cheeks(-24);
      } else if (kind === 'frog') {
        oval(g, '#7cc46a', -15, -52, 12); oval(g, '#7cc46a', 15, -52, 12); oval(g, '#7cc46a', 0, -27, 32, 26);
        oval(g, '#c8e8a8', 0, -14, 20, 11); oval(g, '#fff', -15, -53, 8); oval(g, '#fff', 15, -53, 8); eye(-52, 15); smile(-28, 13); cheeks(-26);
      } else {
        oval(g, '#8fa6c4', -34, -32, 15, 21); oval(g, '#8fa6c4', 34, -32, 15, 21);
        oval(g, '#c6d2e2', -34, -31, 8, 13); oval(g, '#c6d2e2', 34, -31, 8, 13);
        oval(g, '#a3b8d3', 0, -31, 28, 27); eye(-36, 12); box(g, '#a3b8d3', -8, -32, 16, 36, 8);
        line(g, '#8fa6c4', 2.5, [-6, -16, 6, -16]); line(g, '#8fa6c4', 2.5, [-6, -8, 6, -8]); cheeks(-24);
      }
    });
  }

  function coach(col, dark) {
    return sprite(324, 230, 12, 220, function (g) {
      box(g, '#33384d', 6, -48, 288, 16, 6);
      box(g, col, 0, -196, 300, 156, 16); box(g, dark, 0, -78, 300, 38, 14); box(g, dark, 0, -78, 300, 16);
      box(g, '#fff8e7', 0, -88, 300, 9);
      box(g, '#fff8e7', -10, -212, 320, 24, 12); box(g, '#e6d9bd', -4, -196, 308, 8, 4);
      for (var i = 0; i < 3; i++) box(g, '#fff8e7', 18 + i * 92, -182, 80, 84, 18);
      g.globalCompositeOperation = 'destination-out';
      for (i = 0; i < 3; i++) box(g, '#000', 24 + i * 92, -176, 68, 72, 13);
    });
  }

  function tree(kind, size) {
    var z = size || 1;
    return sprite(220 * z, 290 * z, 110 * z, 276 * z, function (g) {
      g.scale(z, z);
      oval(g, 'rgba(50,90,50,.16)', 0, 0, 62, 10);
      if (kind === 0) {
        path(g, '#9a6b45', 'M-11 0 L-7 -110 L7 -110 L13 0Z'); line(g, '#9a6b45', 8, [0, -80, 26, -120]);
        oval(g, '#5fa655', -40, -142, 48, 44); oval(g, '#5fa655', 42, -140, 50, 44); oval(g, '#5fa655', 0, -190, 62, 60);
        oval(g, '#78bb64', -12, -202, 44, 38); oval(g, '#78bb64', -46, -154, 28, 22); oval(g, '#78bb64', 40, -156, 28, 20);
      } else if (kind === 1) {
        path(g, '#8f6341', 'M-8 0 L-6 -80 L6 -80 L9 0Z');
        oval(g, '#4f9a63', 0, -140, 42, 92); oval(g, '#67ae74', -9, -158, 24, 60);
      } else if (kind === 3) { // blossom
        path(g, '#8f6341', 'M-9 0 L-6 -90 L6 -90 L10 0Z');
        oval(g, '#f0a3b6', -34, -126, 46, 40); oval(g, '#f0a3b6', 36, -124, 46, 40); oval(g, '#f0a3b6', 0, -162, 54, 48);
        oval(g, '#f8c3cf', -12, -172, 36, 28); oval(g, '#f8c3cf', -40, -134, 24, 17); oval(g, '#f8c3cf', 36, -134, 24, 16);
      } else if (kind === 4) { // pine
        box(g, '#7d563c', -8, -50, 16, 50, 3);
        [[-34, 74, 84], [-92, 62, 78], [-146, 48, 74], [-194, 33, 62]].forEach(function (p, n) {
          path(g, n % 2 ? '#3f8159' : '#387650', 'M' + -p[1] + ' ' + p[0] + ' Q-14 ' + (p[0] - p[2] * 0.45) + ' 0 ' + (p[0] - p[2]) + ' Q14 ' + (p[0] - p[2] * 0.45) + ' ' + p[1] + ' ' + p[0] + ' Q0 ' + (p[0] + 15) + ' ' + -p[1] + ' ' + p[0] + 'Z');
          path(g, '#559a6c', 'M' + -p[1] * 0.72 + ' ' + (p[0] - 5) + ' Q-14 ' + (p[0] - p[2] * 0.5) + ' -3 ' + (p[0] - p[2] * 0.86) + ' Q-10 ' + (p[0] - p[2] * 0.3) + ' ' + -p[1] * 0.3 + ' ' + (p[0] + 1) + 'Z');
        });
      } else if (kind === 5) { // birch
        path(g, '#f1ece2', 'M-8 0 L-6 -150 L5 -150 L8 0Z');
        [-20, -48, -70, -98].forEach(function (y, n) { box(g, '#8b8577', n % 2 ? -1 : -7, y, 8, 4, 2); });
        oval(g, '#8fbf5c', 0, -168, 46, 74); oval(g, '#a9d170', -10, -184, 26, 46);
      } else {
        path(g, '#9a6b45', 'M-10 0 L-7 -80 L7 -80 L11 0Z');
        oval(g, '#6fae4e', 0, -124, 76, 66); oval(g, '#86c25e', -14, -138, 50, 42);
        [[-44, -112], [-10, -150], [34, -134], [8, -96], [50, -102], [-26, -88]].forEach(function (p) {
          oval(g, '#e2574c', p[0], p[1], 8); oval(g, '#f3938b', p[0] - 2, p[1] - 3, 2.5);
        });
      }
    });
  }

  function build(scale) {
    S = scale;
    var A = { S: S, TILE: TILE }, r, i;

    A.sky = sprite(64, 700, 0, 0, function (g) {
      var q = g.createLinearGradient(0, 0, 0, 620);
      q.addColorStop(0, '#7cc6e8'); q.addColorStop(0.6, '#bfe5ee'); q.addColorStop(1, '#fdf0d3');
      g.fillStyle = q; g.fillRect(0, 0, 80, 720); // past the edge, so stretching it shows no dark rim
    });
    A.sun = sprite(320, 320, 160, 160, function (g) {
      oval(g, 'rgba(255,240,190,.28)', 0, 0, 156); oval(g, 'rgba(255,236,170,.4)', 0, 0, 116); oval(g, '#ffe08a', 0, 0, 78);
    });
    A.clouds = [[300, 1], [220, 0.72], [170, 0.55]].map(function (o) {
      var k = o[1];
      return sprite(340 * k, 150 * k, 0, 0, function (g) {
        g.scale(k, k);
        box(g, '#e6f3f5', 20, 84, 300, 56, 28);
        oval(g, '#fff', 100, 82, 52); oval(g, '#fff', 178, 64, 62); oval(g, '#fff', 246, 88, 44); box(g, '#fff', 20, 78, 300, 52, 26);
      });
    });

    // Scrolling land strips. "y" is where the strip's top sits on screen.
    function strip(y, h, draw) {
      var s = sprite(TILE, h, 0, 0, function (g) { g.translate(0, -y); draw(g); });
      s.y = y; return s;
    }
    A.farHills = strip(340, 228, function (g) {
      land(g, '#b4d9d0', ridge(420, 38, 2, 20, 5, 1), 610);
      land(g, '#a3d0bd', ridge(478, 34, 3, 14, 7, 4), 610);
    });
    A.nearHills = strip(430, 200, function (g) {
      var f = ridge(510, 40, 2, 15, 5, 2.2); r = seeded(77);
      land(g, '#90c98f', f, 630);
      g.save(); g.globalCompositeOperation = 'source-atop';
      for (i = 0; i < 6; i++) (function (x) {
        wrap(g, x, function () { oval(g, i % 2 ? '#a5d48e' : '#82bf86', 0, 640, 210, 74); });
      })(r() * TILE);
      g.restore();
      for (i = 0; i < 26; i++) (function (x, k) {
        wrap(g, x, function () {
          var y = f(x) + 10 + k * 10; oval(g, '#6fb07c', 0, y - 12, 13 + k * 6, 17 + k * 7); oval(g, '#7fbd88', -3, y - 17, 8, 9);
        });
      })(r() * TILE, r());
    });
    /* Ground that differs by area: 0 farm, 1 meadow, 2 forest. The outline is the same
       in all three, so they can be blended into each other. */
    function bloom(g, x, y, r, petal, mid) {
      for (var q = 0; q < 5; q++) oval(g, petal, x + Math.cos(q * 1.257) * r, y + Math.sin(q * 1.257) * r, r * 0.8);
      oval(g, mid, x, y, r * 0.7);
    }
    function scatter(g, n, seed, draw) {
      var q = seeded(seed);
      for (var m = 0; m < n; m++) (function (x, u, v) { wrap(g, x, function () { draw(u, v); }); })(q() * TILE, q(), q());
    }
    var HUES = ['#fff8e7', '#ffd95c', '#f58fa0', '#b79be0', '#f2735f'];
    function fern(g, h, col) {
      for (var m = -3; m <= 3; m++) path(g, col, 'M-4 1086 Q' + (m * 9) + ' ' + (1060 - h) + ' ' + (m * 21) + ' ' + (1052 - h + Math.abs(m) * 11) + ' Q' + (m * 11 + 6) + ' ' + (1070 - h) + ' 6 1086Z');
    }
    function toadstool(g, x, y, k) {
      box(g, '#fff3df', x - 5 * k, y - 20 * k, 10 * k, 20 * k, 4 * k);
      path(g, '#e2574c', 'M' + (x - 18 * k) + ' ' + (y - 17 * k) + ' Q' + (x - 16 * k) + ' ' + (y - 40 * k) + ' ' + x + ' ' + (y - 40 * k) + ' Q' + (x + 16 * k) + ' ' + (y - 40 * k) + ' ' + (x + 18 * k) + ' ' + (y - 17 * k) + 'Z');
      oval(g, '#fff8e7', x - 7 * k, y - 27 * k, 3.4 * k); oval(g, '#fff8e7', x + 5 * k, y - 32 * k, 3 * k); oval(g, '#fff8e7', x + 9 * k, y - 23 * k, 2.4 * k);
    }

    function fieldA(area) { return function (g) {
      land(g, ['#b3d877', '#b9e07c', '#7fb568'][area], ridge(584, 9, 2, 4, 5, 0.6), 690);
      g.save(); g.globalCompositeOperation = 'source-atop';
      if (area === 0) [[300, '#e9cf74', '#d9b95c'], [1180, '#c9a877', '#b18c5d'], [1700, '#9fcd68', '#8cbd5a']].forEach(function (p) {
        wrap(g, p[0], function () {
          poly(g, p[1], [-170, 570, 190, 570, 300, 690, -260, 690]);
          for (var m = -6; m <= 6; m++) line(g, p[2], 5, [m * 27 + 10, 570, m * 42 + 20, 694]);
        });
      });
      else scatter(g, area === 1 ? 9 : 14, 21 + area, function (u, v) {
        oval(g, area === 1 ? ['#c9e98f', '#a8d56c', '#d3e694'][Math.floor(u * 3)] : ['#74aa60', '#8abd6f'][Math.floor(u * 2)], 0, 612 + v * 40, 130 + u * 90, 16);
      });
      if (area === 1) scatter(g, 120, 8, function (u, v) { oval(g, HUES[Math.floor(u * 5)], 0, 594 + v * 56, 3 + v * 1.5); });
      g.restore();
    }; }
    function fieldB(area) { return function (g) {
      var c = [['#93c95f', '#8cc45a', '#86bf55', '#7ab24d'], ['#9dd665', '#95cf5f', '#8ec859', '#7db84c'], ['#6ba65a', '#639e54', '#5c964e', '#4d8643']][area];
      land(g, c[0], ridge(642, 7, 3, 3, 8, 2), 925); land(g, c[1], ridge(772, 16, 2, 7, 5, 3), 925); land(g, c[2], ridge(846, 10, 3, 6, 4, 1), 925);
      scatter(g, area === 1 ? 190 : 90, 5, function (u, v) {
        var y = 672 + u * 230;
        if (v < (area === 1 ? 0.3 : 0.6)) line(g, c[3], 4, [-7, y - 9, 0, y, 1, y - 13, 1, y, 8, y - 8]);
        else if (area === 0) { oval(g, v < 0.8 ? '#fff8e7' : '#ffd95c', 0, y, 5); oval(g, '#f2b33d', 0, y, 2); }
        else if (area === 1) bloom(g, 0, y, 3.5 + u * 2.5, HUES[Math.floor(v * 997) % 5], v > 0.6 ? '#ffe9a8' : '#f2b33d');
        else if (v < 0.9) oval(g, v < 0.75 ? '#7fb765' : '#558e49', 0, y, 26, 6);
        else toadstool(g, 0, y, 0.55 + u * 0.3);
      });
    }; }
    function front(area) { return function (g) {
      var c = [['#64a94c', '#4f9142', '#5a9f49'], ['#72b852', '#5da246', '#67ae4c'], ['#478244', '#376b3a', '#3f7740']][area];
      land(g, c[0], ridge(1030, 8, 3, 4, 9, 1), 1084);
      if (area !== 1) { r = seeded(31); for (i = 0; i < 9; i++) (function (x, k) {
        wrap(g, x, function () {
          oval(g, c[1], -40, 1060, 42 * k, 40 * k); oval(g, c[1], 42, 1062, 44 * k, 36 * k); oval(g, c[2], 0, 1050, 52 * k, 50 * k);
        });
      })((i + r() * 0.6) * TILE / 9, 0.8 + r() * 0.4); }
      if (area === 2) {
        scatter(g, 26, 14, function (u, v) { fern(g, u * 16, v > 0.5 ? '#5a9a4e' : '#4d8a48'); });
        scatter(g, 7, 90, function (u) { toadstool(g, 0, 1066, 1 + u * 0.4); });
        return;
      }
      scatter(g, area ? 110 : 70, 33, function (u, v) {
        var h = u * 22;
        path(g, c[2], 'M-14 1084 Q-12 ' + (1060 - h) + ' -20 ' + (1046 - h) + ' Q-2 ' + (1056 - h) + ' 0 1070 Q4 ' + (1046 - h) + ' 12 ' + (1036 - h) + ' Q10 1060 14 1084Z');
        if (v > (area ? 0.4 : 0.68)) {
          line(g, c[1], 4, [24, 1080, 26, 1038 - h]);
          bloom(g, 26, 1036 - h, 8, area ? HUES[Math.floor(v * 997) % 5] : v > 0.84 ? '#fff8e7' : '#f58fa0', '#ffd166');
        }
      });
    }; }
    // For each area: its own tile, and a tile that melts from it into the next area.
    function areas(y, h, make) {
      var plain = [0, 1, 2].map(function (n) { return strip(y, h, make(n)); });
      var melt = plain.map(function (from, n) {
        var mask = strip(y, h, function (g) {
          var q = g.createLinearGradient(TILE * 0.3, 0, TILE * 0.7, 0);
          q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, '#000');
          g.fillStyle = q; g.fillRect(0, y, TILE, h);
          g.globalCompositeOperation = 'source-in'; g.drawImage(plain[(n + 1) % 3].c, 0, y, TILE, h);
        });
        return strip(y, h, function (g) {
          // fade the old tile out by the same amount, adding the two so the land stays solid
          var q = g.createLinearGradient(TILE * 0.3, 0, TILE * 0.7, 0);
          q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = q; g.fillRect(0, y, TILE, h);
          g.globalCompositeOperation = 'source-in'; g.drawImage(from.c, 0, y, TILE, h);
          g.globalCompositeOperation = 'lighter'; g.drawImage(mask.c, 0, y, TILE, h);
        });
      });
      return { y: y, plain: plain, melt: melt };
    }
    A.fieldA = areas(560, 130, fieldA);
    A.fieldB = areas(625, 300, fieldB);
    A.track = strip(900, 160, function (g) {
      g.fillStyle = '#cdb089'; g.fillRect(0, 912, TILE, 148);
      r = seeded(9);
      wrap(g, 0, function () { for (var x = 0; x < TILE; x += 32) oval(g, '#cdb089', x + 16, 913, 24, 9); });
      for (i = 0; i < 260; i++) oval(g, i % 2 ? '#b99a72' : '#dcc4a0', 8 + r() * (TILE - 16), 918 + r() * 100, 5, 3);
      for (i = 0; i < TILE; i += 64) { box(g, '#8a5f40', i + 14, 950, 36, 30, 5); box(g, '#a0724f', i + 14, 950, 36, 10, 5); }
      g.fillStyle = '#7c8296'; g.fillRect(0, 944, TILE, 11); g.fillStyle = '#c7ccd9'; g.fillRect(0, 944, TILE, 4);
      g.fillStyle = '#7c8296'; g.fillRect(0, 974, TILE, 13); g.fillStyle = '#d5d9e4'; g.fillRect(0, 974, TILE, 5);
    });
    A.front = areas(960, 120, front);

    /* ---- train (origin: on the rail, at the left end) ---- */
    A.big = wheel(50, 8, '#ffd166'); A.small = wheel(28, 6, '#ffd166');
    A.engine = sprite(470, 300, 10, 290, function (g) {
      box(g, '#33384d', 14, -92, 392, 30, 8);
      poly(g, '#ffd166', [398, -66, 420, -66, 452, -8, 398, -8]);
      for (i = 0; i < 4; i++) line(g, '#dda63a', 4, [404 + i * 5, -58, 406 + i * 12, -14]);
      box(g, '#d14b42', 388, -92, 24, 30, 6);
      // chimney
      path(g, '#33384d', 'M334 -186 L328 -250 L384 -250 L378 -186Z'); box(g, '#ffd166', 320, -266, 72, 20, 10);
      // dome, whistle
      path(g, '#ffd166', 'M244 -186 L244 -214 Q244 -236 270 -236 Q296 -236 296 -214 L296 -186Z');
      box(g, '#fff0bf', 254, -226, 9, 30, 4);
      box(g, '#dda63a', 196, -212, 12, 30, 3); oval(g, '#ffd166', 202, -214, 10, 8);
      // boiler
      box(g, '#e2574c', 120, -200, 262, 114, 30); box(g, '#ee7a6d', 140, -190, 220, 22, 11);
      box(g, '#c5443c', 130, -112, 240, 26, 12);
      [176, 230, 314].forEach(function (x) { box(g, '#ffd166', x, -200, 9, 114); });
      box(g, '#33384d', 340, -204, 62, 122, 24); box(g, '#4a5069', 352, -194, 14, 90, 7);
      // lamp
      box(g, '#dda63a', 394, -190, 24, 32, 8); oval(g, '#fff6cf', 416, -174, 9, 13);
      // cab
      box(g, '#e2574c', 14, -258, 142, 176, 12); box(g, '#c5443c', 14, -120, 142, 38, 10);
      box(g, '#ffd166', 14, -128, 142, 8); box(g, '#fff8e7', 36, -242, 98, 88, 18);
      box(g, '#3f6fb0', -4, -280, 184, 30, 15); box(g, '#5f8fce', 14, -275, 130, 8, 4);
      g.globalCompositeOperation = 'destination-out'; box(g, '#000', 43, -235, 84, 74, 13);
    });
    A.cabBack = sprite(104, 92, 0, 0, function (g) { box(g, '#7d4a4a', 0, 0, 104, 92, 14); });
    A.coachBack = sprite(284, 90, 0, 0, function (g) { box(g, '#5b6a80', 0, 0, 284, 90, 10); });
    A.coaches = [coach('#4fb3a5', '#3b978b'), coach('#f4b942', '#dd9c2a')];
    A.tender = sprite(210, 190, 10, 180, function (g) {
      for (i = 0; i < 9; i++) oval(g, i % 2 ? '#3f4560' : '#33384d', 24 + i * 18, -146 - Math.sin(i / 8 * Math.PI) * 16, 20, 17);
      box(g, '#33384d', 4, -48, 182, 16, 6);
      box(g, '#3f6fb0', 0, -148, 190, 108, 12); box(g, '#2f5690', 0, -74, 190, 34, 10); box(g, '#ffd166', 0, -82, 190, 8);
      box(g, '#5f8fce', 12, -138, 166, 10, 5);
      path(g, '#ffd166', 'M95 -130 l6 13 14 2 -10 10 2 14 -12 -7 -12 7 2 -14 -10 -10 14 -2Z');
    });
    A.heads = {};
    ['bear', 'bunny', 'pig', 'cat', 'duck', 'elephant', 'frog'].forEach(function (k) { A.heads[k] = head(k); });
    A.puffs = ['#ffffff', '#eef1f4', '#dfe5ec'].map(function (c) {
      return sprite(132, 132, 66, 66, function (g) { oval(g, c, 0, 0, 64); });
    });

    /* ---- farm ---- */
    A.trees = [0, 1, 2, 3, 4, 5].map(function (n) { return tree(n); });
    // the forest has many trees at once, so its sizes are drawn ready-made
    A.woods = [[4, 0.78], [4, 0.92], [4, 1.05], [4, 1.15], [5, 0.95]].map(function (p) { return tree(p[0], p[1]); });
    A.barn = sprite(400, 300, 200, 288, function (g) {
      oval(g, 'rgba(50,90,50,.16)', 0, 0, 190, 11);
      // silo
      box(g, '#d8dde6', 102, -238, 68, 238, 6); box(g, '#c2c9d6', 146, -238, 24, 238, 6);
      path(g, '#8ea0b8', 'M98 -234 Q98 -278 136 -278 Q174 -278 174 -234Z');
      for (i = 0; i < 4; i++) box(g, '#b3bccb', 102, -190 + i * 48, 68, 5);
      poly(g, '#cf5148', [-150, 0, -150, -124, -112, -192, -30, -232, 52, -192, 90, -124, 90, 0]);
      poly(g, '#b8433b', [60, 0, 60, -178, 90, -124, 90, 0]);
      line(g, '#fff3df', 13, [-162, -116, -116, -196, -30, -238, 56, -196, 102, -116]);
      box(g, '#fff3df', -80, -104, 100, 104, 4); box(g, '#a63c35', -72, -96, 84, 96);
      line(g, '#fff3df', 7, [-70, -94, 10, -2]); line(g, '#fff3df', 7, [10, -94, -70, -2]);
      box(g, '#fff3df', -54, -182, 48, 48, 6); box(g, '#5c3833', -48, -176, 36, 42, 3); path(g, '#f0cf6b', 'M-48 -134 Q-44 -156 -30 -154 Q-14 -156 -12 -134Z');
    });
    A.house = sprite(300, 240, 150, 228, function (g) {
      oval(g, 'rgba(50,90,50,.16)', 0, 0, 140, 10);
      box(g, '#c98a6b', 46, -206, 28, 60, 3);
      box(g, '#fff3df', -104, -112, 208, 112, 4); box(g, '#ecdcc0', -104, -112, 208, 14);
      poly(g, '#6f8fb5', [-126, -106, -78, -184, 78, -184, 126, -106]); poly(g, '#82a2c7', [-112, -112, -72, -178, 20, -178, 6, -112]);
      box(g, '#cf7f4e', -20, -74, 42, 74, 10); oval(g, '#ffd166', 12, -36, 4);
      [-84, 46].forEach(function (x) {
        box(g, '#6f8fb5', x - 5, -78, 48, 46, 6); box(g, '#cfeaf3', x, -73, 38, 36, 4); line(g, '#fff', 4, [x + 19, -72, x + 19, -38]);
        box(g, '#cf7f4e', x - 6, -32, 50, 10, 4); oval(g, '#f58fa0', x + 6, -36, 7); oval(g, '#ffd95c', x + 20, -37, 7); oval(g, '#f58fa0', x + 33, -36, 7);
      });
    });
    A.mill = sprite(180, 270, 90, 260, function (g) {
      oval(g, 'rgba(50,90,50,.16)', 0, 0, 66, 9);
      poly(g, '#fff3df', [-46, 0, -28, -186, 28, -186, 46, 0]); poly(g, '#ecdcc0', [16, 0, 12, -186, 28, -186, 46, 0]);
      path(g, '#cf7f4e', 'M-36 -182 Q-32 -232 0 -234 Q32 -232 36 -182Z');
      box(g, '#8a5f40', -14, -46, 28, 46, 13); box(g, '#8ea0b8', -9, -122, 18, 24, 8);
    });
    A.sails = sprite(260, 260, 130, 130, function (g) {
      for (i = 0; i < 4; i++) {
        g.rotate(TAU / 4); line(g, '#8a5f40', 7, [0, 0, 0, -122]); box(g, '#fffaf0', 2, -120, 28, 84, 4);
        for (var j = 0; j < 4; j++) line(g, '#d9c7a4', 3, [3, -104 + j * 21, 29, -104 + j * 21]);
      }
      oval(g, '#ffd166', 0, 0, 11);
    });
    A.fence = sprite(172, 80, 4, 74, function (g) {
      [-50, -26].forEach(function (y) { box(g, '#fff3df', 0, y, 164, 11, 4); box(g, '#dfcfb0', 0, y + 8, 164, 4, 2); });
      [18, 98].forEach(function (x) { box(g, '#fff8ea', x, -68, 18, 70, 7); box(g, '#dfcfb0', x + 12, -62, 6, 64, 3); });
    });
    A.hay = sprite(130, 120, 65, 108, function (g) {
      oval(g, 'rgba(50,90,50,.16)', 0, 0, 60, 9); oval(g, '#e8bf57', 0, -50, 52); g.strokeStyle = '#cf9f3c'; g.lineWidth = 5;
      [40, 27, 14].forEach(function (q) { g.beginPath(); g.arc(0, -50, q, 0.4, 5.6); g.stroke(); });
    });
    A.tractor = sprite(250, 190, 125, 180, function (g) {
      oval(g, 'rgba(50,90,50,.16)', 0, 0, 108, 9);
      box(g, '#55617a', 62, -150, 9, 56, 4); box(g, '#f2913d', -10, -104, 116, 58, 14); box(g, '#f7ab65', 0, -98, 92, 12, 6);
      box(g, '#f2913d', -80, -96, 80, 50, 10); box(g, '#55617a', -74, -164, 9, 74, 3); box(g, '#55617a', -2, -164, 9, 74, 3);
      box(g, 'rgba(207,234,243,.75)', -66, -156, 64, 62); box(g, '#dd7a26', -88, -174, 106, 15, 7);
      oval(g, '#33384d', -48, -46, 46); oval(g, '#ffd166', -48, -46, 23); oval(g, '#dda63a', -48, -46, 8);
      oval(g, '#33384d', 76, -28, 28); oval(g, '#ffd166', 76, -28, 13);
    });
    // Cow faces left; origin between its feet. Coat patches differ per cow.
    A.cows = ['#5b4a48', '#b8774a'].map(function (spot, n) {
      var cow = {};
      cow.body = sprite(210, 150, 105, 138, function (g) {
        oval(g, 'rgba(50,90,50,.18)', 0, 0, 84, 9);
        [[-38, '#dcd3c8'], [46, '#dcd3c8']].forEach(function (l) { box(g, l[1], l[0], -52, 17, 50, 6); });
        oval(g, '#f2a9ad', 32, -44, 19, 14);
        path(g, '#fffaf2', 'M-72 -80 Q-74 -114 -42 -117 Q0 -108 40 -119 Q74 -120 75 -84 Q76 -44 44 -42 Q0 -32 -40 -42 Q-70 -46 -72 -80Z');
        g.save(); g.globalCompositeOperation = 'source-atop';
        if (n) { oval(g, spot, 32, -102, 36, 26, 0.3); oval(g, spot, -26, -66, 22, 17); oval(g, spot, 74, -66, 16, 20); }
        else { oval(g, spot, -16, -104, 30, 24, -0.2); oval(g, spot, 46, -76, 26, 24); oval(g, spot, -66, -60, 14, 18); }
        g.restore();
        [-62, 50].forEach(function (x) { box(g, '#fffaf2', x, -62, 19, 60, 7); box(g, '#5b4a48', x, -12, 19, 12, 5); });
      });
      cow.head = sprite(110, 100, 74, 44, function (g) { // pivot at the neck
        box(g, '#fffaf2', -30, -18, 44, 38, 17);
        oval(g, '#e9d9b4', -44, -34, 4.5, 10, -0.35); oval(g, '#e9d9b4', -18, -34, 4.5, 10, 0.35);
        oval(g, spot, -6, -20, 15, 8, 0.4); oval(g, spot, -57, -20, 13, 7, -0.4);
        box(g, '#fffaf2', -52, -30, 42, 54, 19); path(g, spot, 'M-31 -30 Q-10 -32 -10 -10 Q-12 4 -24 0 Q-34 -12 -31 -30Z');
        oval(g, '#f5b5b8', -32, 20, 24, 17); oval(g, '#c97c84', -40, 17, 3, 4); oval(g, '#c97c84', -24, 17, 3, 4);
        oval(g, '#33384d', -42, -7, 4, 5); oval(g, '#33384d', -21, -7, 4, 5); oval(g, '#fff', -41, -9, 1.5); oval(g, '#fff', -20, -9, 1.5);
        g.strokeStyle = '#c97c84'; g.lineWidth = 2.5; g.beginPath(); g.arc(-32, 23, 8, 0.3, 2.84); g.stroke();
      });
      cow.tail = sprite(40, 84, 20, 6, function (g) {
        g.strokeStyle = '#efe6da'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(10, 24, 4, 52); g.stroke();
        oval(g, spot, 4, 60, 8, 13);
      });
      return cow;
    });

    /* ---- meadow ---- */
    // Sheep face left like the cows. n = 1 is a lamb.
    A.sheep = [0, 1].map(function (n) {
      var wool = n ? '#fffdf8' : '#f6f0e4', shade = n ? '#ece5d8' : '#e0d7c6', face = n ? '#f3d6c4' : '#6b5a58', o = {};
      o.body = sprite(170, 130, 85, 118, function (g) {
        oval(g, 'rgba(50,90,50,.18)', 0, 0, 62, 8);
        [[-34, -38], [28, 24]].forEach(function (p) { box(g, shade === '#ece5d8' ? '#dcbba8' : '#574947', p[1], -42, 11, 42, 5); });
        [[-44, -62, 24], [-20, -48, 26], [10, -46, 27], [40, -58, 25]].forEach(function (p) { oval(g, shade, p[0], p[1], p[2]); });
        [[-46, -70, 23], [-26, -88, 23], [2, -94, 24], [30, -88, 23], [48, -70, 22], [-14, -62, 28], [18, -62, 28]].forEach(function (p) { oval(g, wool, p[0], p[1], p[2]); });
        g.strokeStyle = shade; g.lineWidth = 4;
        [[-18, -76], [14, -80], [30, -58], [-6, -54]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 9, 0.4, 2.9); g.stroke(); });
        [-44, 34].forEach(function (x) { box(g, face, x, -42, 12, 42, 5); });
        oval(g, wool, 68, -72, 11, 9);
      });
      o.head = sprite(90, 90, 62, 44, function (g) {
        oval(g, face, -50, -14, 13, 6, -0.35); oval(g, face, -4, -14, 13, 6, 0.35);
        box(g, face, -44, -26, 34, 50, 16);
        oval(g, wool, -34, -25, 11); oval(g, wool, -20, -25, 11); oval(g, wool, -27, -31, 11);
        var ink = n ? '#33384d' : '#fff';
        oval(g, ink, -36, -5, 4, 5); oval(g, ink, -18, -5, 4, 5); oval(g, n ? '#fff' : '#33384d', -35, -5 - n * 2, n ? 1.4 : 2.2); oval(g, n ? '#fff' : '#33384d', -17, -5 - n * 2, n ? 1.4 : 2.2);
        oval(g, n ? '#e59a9a' : '#3f3433', -27, 11, 4.5, 3); g.strokeStyle = n ? '#b97a72' : '#3f3433'; g.lineWidth = 2.4;
        g.beginPath(); g.arc(-27, 12, 6, 0.4, 2.74); g.stroke();
        oval(g, 'rgba(240,110,110,.4)', -40, 6, 4, 3); oval(g, 'rgba(240,110,110,.4)', -14, 6, 4, 3);
      });
      return o;
    });
    A.flowers = sprite(210, 110, 105, 100, function (g) {
      r = seeded(61);
      for (i = 0; i < 17; i++) {
        var x = -84 + i * 10.5, h = 34 + r() * 44;
        line(g, '#6aa845', 4, [x, 0, x + 3, -h]); oval(g, '#6aa845', x + 6, -h * 0.4, 8, 3, -0.6);
        bloom(g, x + 3, -h, 7 + r() * 3, HUES[i % 5], '#ffe08a');
      }
    });
    A.wing = ['#f2913d', '#b79be0', '#ffd95c'].map(function (c) {
      return sprite(30, 40, 2, 22, function (g) { oval(g, c, 11, -8, 12, 11, -0.4); oval(g, c, 9, 7, 9, 8, 0.4); oval(g, 'rgba(255,255,255,.6)', 14, -9, 4); });
    });

    /* ---- forest ---- */
    // Deer face right. Legs are separate so they can gallop.
    A.deer = {};
    A.deer.leg = sprite(40, 96, 20, 10, function (g) {
      line(g, '#b57845', 15, [0, 2, 4, 30]); line(g, '#b57845', 9, [4, 30, -2, 56, 0, 74]); line(g, '#5b4038', 9, [0, 73, 2, 79]);
    });
    A.deer.bodies = [1, 0].map(function (buck) {
      return sprite(230, 200, 96, 150, function (g) { // origin: middle of the body
        oval(g, '#fff3df', -62, -14, 13, 9, 0.7); oval(g, '#b57845', -58, -19, 11, 6, 0.7);
        path(g, '#c98a55', 'M-62 -6 Q-62 -32 -30 -30 Q4 -24 30 -32 Q44 -46 54 -78 L78 -70 Q76 -30 58 -2 Q44 22 10 20 Q-24 18 -40 24 Q-62 22 -62 -6Z');
        path(g, '#f0d6b0', 'M-36 22 Q-10 8 30 12 Q50 6 62 -18 Q60 12 36 19 Q0 20 -36 22Z');
        [[-44, -14], [-28, -20], [-12, -14], [4, -19], [-30, -4], [18, -12]].forEach(function (p) { oval(g, '#f6e3c5', p[0], p[1], 4, 3.4); });
        if (buck) {
          line(g, '#8a6244', 6, [62, -104, 54, -128, 62, -146]); line(g, '#8a6244', 5, [55, -126, 42, -136]);
          line(g, '#a57a57', 6, [72, -104, 78, -128, 72, -146]); line(g, '#a57a57', 5, [78, -126, 92, -136]);
        }
        oval(g, '#b57845', 48, -100, 17, 7, 0.45); oval(g, '#f3b8a5', 49, -100, 10, 4, 0.45);
        oval(g, '#c98a55', 70, -90, 23, 20); path(g, '#c98a55', 'M74 -106 Q104 -96 110 -82 Q110 -70 92 -70 L66 -72Z');
        oval(g, '#f0d6b0', 94, -76, 14, 8, 0.15); oval(g, '#33384d', 108, -83, 6, 5);
        oval(g, '#33384d', 78, -93, 4.4, 5.6); oval(g, '#fff', 79.5, -95, 1.7); oval(g, 'rgba(240,110,110,.35)', 74, -80, 6, 4);
        g.strokeStyle = '#8a6244'; g.lineWidth = 2.4; g.beginPath(); g.arc(94, -77, 8, 0.5, 2.1); g.stroke();
      });
    });
    A.log = sprite(200, 90, 100, 80, function (g) {
      oval(g, 'rgba(40,70,40,.2)', 0, 0, 88, 8);
      box(g, '#8f6341', -82, -44, 160, 44, 20); box(g, '#a57a57', -70, -40, 130, 10, 5); oval(g, '#e3c08f', 74, -22, 14, 22); oval(g, '#c99f6b', 74, -22, 7, 12);
      oval(g, '#7fb765', -40, -44, 26, 7); toadstool(g, 2, -40, 0.8); toadstool(g, 26, -42, 0.6);
    });
    A.fernBush = sprite(150, 90, 75, 84, function (g) { g.translate(0, -1086); fern(g, 24, '#4d8a48'); g.translate(8, 0); fern(g, 6, '#66a856'); });
    /* ---- dinosaurs: they run to the left. Origin of a body: on the ground, under its middle ---- */
    var spots = function (g, col, list) { for (var s = 0; s < list.length; s += 3) oval(g, col, list[s], list[s + 1], list[s + 2], list[s + 2] * 0.8); };
    var eyeball = function (g, x, y, r) {
      oval(g, '#fff', x, y, r, r * 1.1); oval(g, '#33384d', x - r * 0.25, y + 1, r * 0.58, r * 0.66); oval(g, '#fff', x - r * 0.45, y - r * 0.25, r * 0.2);
    };
    var leg = function (col, w, len) { // origin: the hip
      return sprite(w * 3.2, len + w * 1.5, w * 1.9, w, function (g) {
        line(g, col, w, [0, 0, w * 0.12, len * 0.45, 0, len - w * 0.5]);
        oval(g, col, 0, 0, w * 0.68, w * 0.8);
        box(g, col, -w * 0.95, len - w * 0.62, w * 1.45, w * 0.62, w * 0.3);
        for (var n = 0; n < 3; n++) oval(g, '#fff8e7', -w * 0.8 + n * w * 0.3, len - w * 0.16, w * 0.12, w * 0.15);
      });
    };
    A.dinos = [
      { // T. rex
        body: sprite(560, 380, 280, 350, function (g) {
          [[-62, -318, 0.2], [-38, -272, 0.7], [-8, -240, 0.7], [32, -226, 0.3], [74, -216, 0.3], [116, -200, 0.4], [156, -180, 0.4]].forEach(function (p) {
            g.save(); g.translate(p[0], p[1]); g.rotate(p[2]); poly(g, '#f4b942', [-16, 14, 2, -20, 20, 14]); g.restore();
          });
          path(g, '#5cb56b', 'M-214 -290 Q-212 -328 -168 -330 L-104 -330 Q-58 -328 -46 -284 Q-32 -232 30 -218 Q108 -206 160 -174 Q206 -150 262 -184 Q258 -126 196 -102 Q140 -72 84 -66 Q20 -52 -40 -66 Q-108 -88 -106 -160 Q-106 -196 -122 -222 L-200 -246 Q-216 -262 -214 -290Z');
          path(g, '#a8323c', 'M-196 -250 L-112 -262 L-108 -206 L-172 -206Z'); oval(g, '#ef8f98', -138, -214, 26, 9);
          path(g, '#5cb56b', 'M-188 -222 Q-190 -194 -158 -192 L-96 -186 L-96 -240 L-118 -232 Q-128 -210 -150 -212Z');
          path(g, '#5cb56b', 'M-214 -290 L-106 -300 L-100 -254 L-192 -246 Q-214 -262 -214 -290Z');
          for (i = 0; i < 4; i++) poly(g, '#fff', [-196 + i * 20, -250, -180 + i * 20, -251, -188 + i * 20, -235]);
          path(g, '#cfe8a6', 'M-102 -170 Q-60 -150 -44 -112 Q-30 -76 10 -62 Q-20 -58 -44 -68 Q-106 -90 -102 -170Z');
          spots(g, '#46995a', [0, -184, 13, 48, -168, 17, 20, -138, 10, 96, -148, 12, 140, -136, 9, -70, -290, 9]);
          line(g, '#46995a', 17, [-58, -148, -88, -128, -108, -138]); oval(g, '#fff8e7', -116, -141, 5); oval(g, '#fff8e7', -112, -131, 5);
          eyeball(g, -134, -300, 15); oval(g, '#46995a', -202, -296, 5, 4); oval(g, 'rgba(240,110,110,.4)', -116, -268, 12, 8);
        }),
        near: leg('#5cb56b', 50, 124), far: leg('#46995a', 50, 124), hips: [[34, -118]]
      },
      { // Triceratops
        body: sprite(520, 320, 270, 290, function (g) {
          path(g, '#f08f4f', 'M-80 -190 Q0 -232 90 -204 Q150 -184 176 -140 Q200 -112 238 -112 Q206 -76 158 -84 Q110 -50 10 -52 Q-80 -54 -100 -110Z');
          path(g, '#ffd9a8', 'M-76 -84 Q0 -56 130 -72 Q80 -46 10 -46 Q-60 -48 -76 -84Z');
          spots(g, '#d97436', [10, -186, 16, 60, -172, 20, 110, -150, 14, 34, -136, 11, 84, -124, 9, 150, -118, 8]);
          for (i = 0; i < 7; i++) { var a = -2.5 + i * 0.52; oval(g, '#ffd166', -92 + Math.cos(a) * 82, -182 + Math.sin(a) * 82, 15); }
          oval(g, '#d97436', -92, -182, 82, 84); oval(g, '#f7b27c', -94, -180, 62, 64);
          path(g, '#fff8e7', 'M-150 -206 Q-196 -226 -214 -272 Q-164 -262 -122 -222Z'); path(g, '#fff8e7', 'M-112 -222 Q-132 -254 -126 -290 Q-94 -262 -82 -222Z');
          path(g, '#f08f4f', 'M-68 -182 Q-66 -228 -118 -230 Q-166 -228 -186 -184 Q-216 -172 -232 -140 Q-236 -116 -208 -112 Q-130 -96 -92 -118 Q-68 -138 -68 -182Z');
          path(g, '#fff8e7', 'M-216 -166 Q-234 -182 -234 -204 Q-206 -198 -194 -176Z');
          path(g, '#ffd166', 'M-222 -152 Q-250 -138 -240 -108 Q-218 -112 -208 -122Z');
          g.strokeStyle = '#33384d'; g.lineWidth = 4; g.beginPath(); g.moveTo(-212, -122); g.quadraticCurveTo(-170, -106, -146, -134); g.stroke();
          eyeball(g, -142, -184, 15); oval(g, 'rgba(240,80,80,.35)', -122, -152, 13, 8);
        }),
        near: leg('#f08f4f', 44, 88), far: leg('#d97436', 44, 88), hips: [[-50, -84], [112, -88]]
      },
      { // Long-neck
        body: sprite(600, 440, 290, 410, function (g) {
          path(g, '#8f86d8', 'M-196 -372 Q-194 -400 -160 -402 Q-122 -404 -108 -372 Q-100 -340 -92 -290 Q-80 -214 -20 -208 Q80 -222 140 -170 Q196 -128 296 -142 Q250 -98 170 -96 Q110 -62 10 -64 Q-96 -66 -112 -150 Q-124 -250 -142 -326 L-176 -328 Q-206 -336 -206 -356Z');
          path(g, '#d6d1f7', 'M-110 -160 Q-88 -96 0 -82 Q80 -74 128 -84 Q80 -60 10 -60 Q-100 -62 -110 -160Z');
          spots(g, '#736abf', [-10, -176, 15, 36, -186, 11, 72, -160, 18, 20, -140, 11, 116, -140, 11, -72, -204, 8, -98, -270, 8, -106, -310, 6, 164, -122, 7]);
          g.strokeStyle = '#33384d'; g.lineWidth = 4; g.beginPath(); g.moveTo(-196, -346); g.quadraticCurveTo(-170, -334, -152, -352); g.stroke();
          eyeball(g, -150, -376, 13); oval(g, '#736abf', -194, -370, 4, 3); oval(g, 'rgba(240,110,140,.4)', -136, -350, 10, 7);
        }),
        near: leg('#8f86d8', 46, 104), far: leg('#736abf', 46, 104), hips: [[-54, -98], [88, -102]]
      }
    ];

    /* ---- monster trucks: they drive to the left. Origin of a body: on the ground, under its middle ---- */
    A.tyre = sprite(172, 172, 86, 86, function (g) {
      for (i = 0; i < 16; i++) { g.save(); g.rotate(i / 16 * TAU); box(g, '#262a3b', -10, -84, 20, 22, 5); g.restore(); }
      oval(g, '#33384d', 0, 0, 76); oval(g, '#4a5069', 0, 0, 56); oval(g, '#33384d', 0, 0, 48); oval(g, '#e6e9f1', 0, 0, 42);
      for (i = 0; i < 6; i++) { var a = i / 6 * TAU; oval(g, '#7c8296', Math.cos(a) * 27, Math.sin(a) * 27, 8); }
      oval(g, '#ffd166', 0, 0, 13);
    });
    A.trucks = [['#3a7bd5', '#2b5da6', '#ffd166', '#f08f4f', 'cat'], ['#f28a30', '#cf6c1b', '#fff3c4', '#ffd166', 'frog'], ['#9a55c9', '#773da0', '#b8ec6a', '#7fc44a', 'bunny']].map(function (c) {
      return sprite(520, 340, 265, 330, function (g) {
        // axles and springs
        box(g, '#4a5069', -190, -128, 376, 22, 8); line(g, '#7c8296', 12, [-130, -80, -84, -150]); line(g, '#7c8296', 12, [130, -80, 84, -150]);
        line(g, '#ffd166', 9, [-130, -80, -150, -150]); line(g, '#ffd166', 9, [130, -80, 150, -150]);
        // roll bar, lamps, exhaust
        line(g, '#33384d', 11, [66, -190, 66, -292, 96, -292, 132, -190]);
        [20, 48].forEach(function (x) { oval(g, '#dda63a', x - 42, -318, 13, 11); oval(g, '#fff6cf', x - 46, -318, 8, 8); });
        line(g, '#c7ccd9', 15, [158, -190, 158, -252, 174, -266]);
        // cab with a driver
        path(g, c[0], 'M-74 -216 L-46 -296 Q-42 -308 -28 -308 L48 -308 Q62 -308 62 -294 L62 -200 L-74 -200Z');
        path(g, '#cfeaf7', 'M-54 -218 L-32 -286 Q-30 -292 -24 -292 L42 -292 Q48 -292 48 -286 L48 -212 L-54 -212Z');
        g.save(); g.beginPath(); g.rect(-60, -306, 108, 94); g.clip();
        var h = A.heads[c[4]]; g.drawImage(h.c, 4 - h.ax * 0.92, -208 - h.ay * 0.92, h.w * 0.92, h.h * 0.92); g.restore();
        line(g, c[1], 8, [-20, -296, -20, -212]);
        // body: bonnet to the left, load bed to the right
        path(g, c[0], 'M-228 -140 L-226 -184 Q-224 -206 -200 -210 L-70 -222 L62 -222 L66 -208 L206 -208 Q218 -208 218 -196 L214 -136 L190 -136 Q176 -176 130 -176 Q84 -176 70 -128 L-70 -128 Q-84 -176 -130 -176 Q-176 -176 -190 -140Z');
        path(g, c[1], 'M-70 -150 L72 -150 L70 -128 L-70 -128Z'); box(g, c[1], 62, -214, 158, 12, 6);
        line(g, c[1], 4, [-64, -214, -64, -152]); line(g, c[1], 4, [56, -214, 56, -152]); box(g, '#fff8e7', 28, -194, 20, 7, 3);
        // flames
        path(g, c[3], 'M-224 -184 Q-190 -208 -150 -202 Q-100 -202 -58 -184 Q-84 -184 -98 -176 Q-60 -170 -24 -178 Q-50 -156 -88 -158 Q-102 -178 -130 -180 Q-170 -180 -188 -156 L-226 -160Z');
        path(g, c[2], 'M-225 -178 Q-190 -198 -150 -194 Q-120 -194 -92 -186 Q-106 -182 -108 -178 Q-130 -186 -150 -182 Q-178 -176 -192 -162 L-226 -166Z');
        // bumper and headlamp
        box(g, '#c7ccd9', -246, -152, 44, 20, 9); box(g, '#c7ccd9', 198, -150, 34, 18, 8);
        oval(g, '#dda63a', -220, -184, 12, 14); oval(g, '#fff6cf', -223, -184, 8, 11);
      });
    });
    return A;
  }
  // the monster truck game (monster.js) draws its own pictures with the same pens
  return { build: build, pen: { sprite: sprite, box: box, oval: oval, poly: poly, line: line, path: path, seeded: seeded } };
})();
