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

  function tree(kind) {
    return sprite(220, 290, 110, 276, function (g) {
      oval(g, 'rgba(50,90,50,.16)', 0, 0, 62, 10);
      if (kind === 0) {
        path(g, '#9a6b45', 'M-11 0 L-7 -110 L7 -110 L13 0Z'); line(g, '#9a6b45', 8, [0, -80, 26, -120]);
        oval(g, '#5fa655', -40, -142, 48, 44); oval(g, '#5fa655', 42, -140, 50, 44); oval(g, '#5fa655', 0, -190, 62, 60);
        oval(g, '#78bb64', -12, -202, 44, 38); oval(g, '#78bb64', -46, -154, 28, 22); oval(g, '#78bb64', 40, -156, 28, 20);
      } else if (kind === 1) {
        path(g, '#8f6341', 'M-8 0 L-6 -80 L6 -80 L9 0Z');
        oval(g, '#4f9a63', 0, -140, 42, 92); oval(g, '#67ae74', -9, -158, 24, 60);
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
      g.fillStyle = q; g.fillRect(0, 0, 64, 700);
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
    A.farHills = strip(340, 270, function (g) {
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
    A.fieldA = strip(560, 130, function (g) {
      var f = ridge(584, 9, 2, 4, 5, 0.6);
      land(g, '#b3d877', f, 690);
      g.save(); g.globalCompositeOperation = 'source-atop';
      [[300, '#e9cf74', '#d9b95c'], [1180, '#c9a877', '#b18c5d'], [1700, '#9fcd68', '#8cbd5a']].forEach(function (p) {
        wrap(g, p[0], function () {
          poly(g, p[1], [-170, 570, 190, 570, 300, 690, -260, 690]);
          for (var j = -6; j <= 6; j++) line(g, p[2], 5, [j * 27 + 10, 570, j * 42 + 20, 694]);
        });
      });
      g.restore();
    });
    A.fieldB = strip(625, 300, function (g) {
      land(g, '#93c95f', ridge(642, 7, 3, 3, 8, 2), 925);
      land(g, '#8cc45a', ridge(772, 16, 2, 7, 5, 3), 925); land(g, '#86bf55', ridge(846, 10, 3, 6, 4, 1), 925); r = seeded(5);
      for (i = 0; i < 90; i++) (function (x, y, q) {
        wrap(g, x, function () {
          if (q < 0.6) { line(g, '#7ab24d', 4, [-7, y - 9, 0, y, 1, y - 13, 1, y, 8, y - 8]); }
          else { oval(g, q < 0.8 ? '#fff8e7' : '#ffd95c', 0, y, 5); oval(g, '#f2b33d', 0, y, 2); }
        });
      })(r() * TILE, 672 + r() * 230, r());
    });
    A.track = strip(900, 160, function (g) {
      g.fillStyle = '#cdb089'; g.fillRect(0, 912, TILE, 148);
      r = seeded(9);
      wrap(g, 0, function () { for (var x = 0; x < TILE; x += 32) oval(g, '#cdb089', x + 16, 913, 24, 9); });
      for (i = 0; i < 260; i++) oval(g, i % 2 ? '#b99a72' : '#dcc4a0', 8 + r() * (TILE - 16), 918 + r() * 100, 5, 3);
      for (i = 0; i < TILE; i += 64) { box(g, '#8a5f40', i + 14, 950, 36, 30, 5); box(g, '#a0724f', i + 14, 950, 36, 10, 5); }
      g.fillStyle = '#7c8296'; g.fillRect(0, 944, TILE, 11); g.fillStyle = '#c7ccd9'; g.fillRect(0, 944, TILE, 4);
      g.fillStyle = '#7c8296'; g.fillRect(0, 974, TILE, 13); g.fillStyle = '#d5d9e4'; g.fillRect(0, 974, TILE, 5);
    });
    A.front = strip(960, 120, function (g) {
      land(g, '#64a94c', ridge(1030, 8, 3, 4, 9, 1), 1084); r = seeded(31);
      for (i = 0; i < 9; i++) (function (x, k) {
        wrap(g, x, function () {
          oval(g, '#4f9142', -40, 1060, 42 * k, 40 * k); oval(g, '#4f9142', 42, 1062, 44 * k, 36 * k); oval(g, '#5a9f49', 0, 1050, 52 * k, 50 * k);
        });
      })((i + r() * 0.6) * TILE / 9, 0.8 + r() * 0.4);
      for (i = 0; i < 70; i++) (function (x, h, q) {
        wrap(g, x, function () {
          path(g, '#5a9f49', 'M-14 1084 Q-12 ' + (1060 - h) + ' -20 ' + (1046 - h) + ' Q-2 ' + (1056 - h) + ' 0 1070 Q4 ' + (1046 - h) + ' 12 ' + (1036 - h) + ' Q10 1060 14 1084Z');
          if (q > 0.68) {
            line(g, '#4f9142', 4, [24, 1080, 26, 1038 - h]);
            for (var a = 0; a < 5; a++) oval(g, q > 0.84 ? '#fff8e7' : '#f58fa0', 26 + Math.cos(a * 1.257) * 8, 1036 - h + Math.sin(a * 1.257) * 8, 6.5);
            oval(g, '#ffd166', 26, 1036 - h, 5.5);
          }
        });
      })(r() * TILE, r() * 22, r());
    });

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
    A.trees = [tree(0), tree(1), tree(2)];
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
    return A;
  }
  return { build: build };
})();
