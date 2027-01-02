/* The color game: a windy day drawn in nine flat colors and nothing else. Tapping a color on the tablet
   says its name while everything that isn't that color fades to black and white, then it all fades back.
   It shares the screen and clock with the other games (game.js) and costs nothing until it is picked.
   Every picture is drawn through a palette, so the "only purple is left" picture is the same drawing with
   eight of its paints swapped for grays. A fade lays one on top of the other.
   Written for the TV's 2017-era browser (Chromium 56): no newer JavaScript features. */
var Colors = (function () {
  'use strict';
  var TAU = Math.PI * 2, LEANS = 9;
  // The tablet's squares (go/index.html) use these same nine.
  var PAINT = { red: '#e0312f', orange: '#ff8b1a', yellow: '#ffd82b', green: '#3fa648', blue: '#3f9bea',
    purple: '#8643c6', pink: '#ff93c4', brown: '#8a5230', black: '#1d1d26' };
  var NAMES = Object.keys(PAINT);
  // What the others turn into: light enough that even black stands out, different enough to still see the picture.
  var GRAY = { yellow: 238, pink: 216, orange: 202, blue: 226, green: 184, red: 160, purple: 172, brown: 146, black: 92 };
  function palette(only) {
    var p = {};
    NAMES.forEach(function (n) { p[n] = !only || n === only ? PAINT[n] : 'rgb(' + [GRAY[n], GRAY[n], GRAY[n]] + ')'; });
    return p;
  }
  var kit, P, W = 0, S = 0;

  /* ---- pictures: each is a size, an anchor point and a drawing made with the palette c ---- */
  var DEFS = {};
  function def(name, w, h, ax, ay, draw) { DEFS[name] = { w: w, h: h, ax: ax, ay: ay, draw: draw }; }
  function eyes(g, c, x, y, gap, size) { P.oval(g, c.black, x - gap, y, size, size * 1.25); P.oval(g, c.black, x + gap, y, size, size * 1.25); }
  function smile(g, c, x, y, r) { g.strokeStyle = c.black; g.lineWidth = 3.5; g.beginPath(); g.arc(x, y, r, 0.3, Math.PI - 0.3); g.stroke(); }

  function define() {
    var box = P.box, oval = P.oval, poly = P.poly, line = P.line, path = P.path, i;
    function land(g, col, pts, bottom) { // a smooth hill line through points, filled down to "bottom"
      g.fillStyle = col; g.beginPath(); g.moveTo(pts[0], pts[1]);
      for (var k = 2; k < pts.length - 2; k += 2) g.quadraticCurveTo(pts[k], pts[k + 1], (pts[k] + pts[k + 2]) / 2, (pts[k + 1] + pts[k + 3]) / 2);
      g.lineTo(pts[pts.length - 2], pts[pts.length - 1]); g.lineTo(pts[pts.length - 2], bottom); g.lineTo(pts[0], bottom); g.closePath(); g.fill();
    }
    DEFS = {};

    /* Everything that stands still, as wide as the screen. x = 0 is the left edge of a 1920 screen. */
    def('scene', W, 1080, (W - 1920) / 2, 0, function (g, c) {
      g.fillStyle = c.blue; g.fillRect(-500, 0, 2920, 1080);
      ['red', 'orange', 'yellow', 'green', 'blue', 'purple'].forEach(function (n, k) {
        g.strokeStyle = c[n]; g.lineWidth = 54; g.beginPath(); g.arc(1010, 690, 634 - k * 53, Math.PI, TAU); g.stroke();
      });
      // mountains with pink tops
      poly(g, c.purple, [-500, 620, -330, 380, -150, 470, 90, 280, 360, 520, 500, 420, 690, 640, -500, 640]);
      poly(g, c.purple, [1290, 640, 1500, 400, 1620, 500, 1850, 280, 2080, 500, 2250, 390, 2420, 620]);
      poly(g, c.purple, [520, 640, 760, 430, 860, 500, 1020, 362, 1290, 640]); poly(g, c.pink, [1020, 362, 962, 412, 994, 428, 1020, 404, 1046, 426, 1071, 414]);
      poly(g, c.pink, [90, 280, 14, 340, 54, 356, 84, 332, 114, 362, 157, 340]);
      poly(g, c.pink, [1850, 280, 1783, 344, 1820, 360, 1848, 334, 1880, 358, 1914, 341]);
      poly(g, c.pink, [500, 420, 452, 454, 484, 466, 504, 450, 524, 466, 537, 463]); poly(g, c.pink, [1500, 400, 1458, 448, 1486, 456, 1502, 440, 1520, 454, 1546, 438]);
      // a patchwork of fields
      land(g, c.green, [-500, 560, -200, 540, 200, 520, 520, 560, 800, 600, 1100, 660], 800);
      land(g, c.yellow, [640, 800, 860, 600, 1100, 560, 1400, 530, 1750, 540, 2100, 560, 2420, 550], 800);
      for (i = 0; i < 9; i++) line(g, c.orange, 14, [1080 + i * 150, 800, 1230 + i * 105, 596 - i * 3]);
      land(g, c.brown, [-500, 660, -250, 640, 60, 632, 330, 670, 560, 740, 700, 800], 830);
      for (i = 0; i < 12; i++) { var px = -440 + i * 92; if (px < 470) pumpkin(g, c, px, 738 + (i % 2) * 26 + Math.max(0, px) * 0.05); }
      land(g, c.pink, [560, 800, 760, 700, 1000, 668, 1250, 690, 1460, 740, 1640, 800], 830);
      for (i = 0; i < 26; i++) { // rows of little flowers
        var fx = 760 + (i * 67) % 640, fy = 722 + (i * 29) % 62; if (fy < 712 + Math.abs(fx - 1020) * 0.16) continue;
        oval(g, c[['red', 'purple', 'yellow'][i % 3]], fx, fy, 8);
      }
      land(g, c.orange, [1380, 800, 1580, 716, 1850, 676, 2100, 690, 2420, 676], 830);
      for (i = 0; i < 8; i++) { oval(g, c.green, 1610 + i * 92, 764 - (i % 2) * 30, 24, 18); oval(g, c.yellow, 1610 + i * 92, 758 - (i % 2) * 30, 9, 7); }
      // barn
      poly(g, c.brown, [306, 480, 372, 396, 520, 396, 586, 480, 586, 502, 306, 502]);
      box(g, c.red, 326, 498, 240, 152, 0); poly(g, c.red, [340, 500, 384, 420, 508, 420, 552, 500]);
      box(g, c.black, 396, 556, 100, 94, 0); line(g, c.yellow, 8, [396, 556, 496, 556, 496, 650, 396, 650, 396, 556]); line(g, c.yellow, 7, [396, 556, 496, 650]); line(g, c.yellow, 7, [496, 556, 396, 650]);
      oval(g, c.black, 446, 468, 24); oval(g, c.yellow, 446, 468, 13);
      // windmill tower
      poly(g, c.red, [1236, 640, 1256, 440, 1324, 440, 1344, 640]); poly(g, c.purple, [1246, 444, 1290, 384, 1334, 444]);
      box(g, c.brown, 1270, 576, 40, 64, 18); oval(g, c.blue, 1290, 510, 15);
      // road
      g.fillStyle = c.black; g.fillRect(-500, 772, 2920, 150);
      for (i = -5; i < 24; i++) box(g, c.yellow, i * 104 - 20, 842, 58, 11, 5);
      // flower bed, with a pond at the right
      land(g, c.brown, [-500, 912, 0, 902, 500, 912, 1000, 900, 1500, 912, 2000, 902, 2420, 910], 1084);
      oval(g, c.green, 1530, 1030, 322, 92); oval(g, c.blue, 1530, 1034, 284, 70);
      [[1352, 1040], [1716, 1052], [1560, 1084]].forEach(function (q) { oval(g, c.green, q[0], q[1], 40, 13); });
      oval(g, c.pink, 1352, 1030, 13, 9); oval(g, c.pink, 1716, 1042, 13, 9);
    });
    function pumpkin(g, c, x, y) {
      oval(g, c.orange, x - 16, y, 22, 25); oval(g, c.orange, x + 16, y, 22, 25); oval(g, c.orange, x, y, 15, 26); line(g, c.green, 9, [x, y - 26, x + 7, y - 38]);
    }

    /* ---- sky ---- */
    def('sun', 352, 352, 176, 176, function (g, c) {
      for (i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * TAU); poly(g, c.orange, [-25, -112, 0, -174, 25, -112]); g.restore(); }
      oval(g, c.yellow, 0, 0, 120); eyes(g, c, 0, -14, 38, 10); smile(g, c, 0, 6, 36); oval(g, c.pink, -66, 20, 17, 12); oval(g, c.pink, 66, 20, 17, 12);
    });
    [0.95, 0.72, 1].forEach(function (z, n) { // drawn at its real size, so it can simply be copied each frame
      def('cloud' + n, 360 * z, 160 * z, 180 * z, 150 * z, function (g, c) {
        g.scale(z, z); box(g, c.pink, -170, -66, 340, 62, 31); oval(g, c.pink, -76, -72, 60); oval(g, c.pink, 14, -88, 60); oval(g, c.pink, 92, -62, 50);
      });
    });
    def('balloon', 250, 390, 125, 130, function (g, c) {
      line(g, c.brown, 5, [-60, 90, -28, 200]); line(g, c.brown, 5, [60, 90, 28, 200]);
      poly(g, c.red, [-94, 74, 94, 74, 30, 152, -30, 152]); oval(g, c.red, 0, 0, 118, 122);
      g.save(); g.beginPath(); g.ellipse(0, 0, 118, 122, 0, 0, TAU); g.moveTo(-94, 74); g.lineTo(94, 74); g.lineTo(30, 152); g.lineTo(-30, 152); g.closePath(); g.clip();
      oval(g, c.yellow, 0, 10, 82, 152); oval(g, c.purple, 0, 10, 42, 152); g.restore();
      var h = head('pig'); g.save(); g.translate(0, 212); g.scale(0.62, 0.62); h(g, c); g.restore();
      box(g, c.brown, -38, 196, 76, 54, 10); line(g, c.yellow, 6, [-36, 212, 36, 212]);
    });
    def('kite', 150, 190, 75, 95, function (g, c) {
      poly(g, c.red, [0, -90, 62, -14, 0, 90]); poly(g, c.yellow, [0, -90, -62, -14, 0, 90]); poly(g, c.green, [-62, -14, 0, -14, 0, 90]); poly(g, c.purple, [62, -14, 0, -14, 0, 90]);
    });
    def('bow', 46, 28, 23, 14, function (g, c) { poly(g, c.orange, [-21, -12, 0, 0, -21, 12]); poly(g, c.orange, [21, -12, 0, 0, 21, 12]); });

    /* ---- trees ---- */
    def('blossom', 290, 330, 145, 320, function (g, c) {
      path(g, c.brown, 'M-17 0 L-11 -130 L11 -130 L19 0Z'); line(g, c.brown, 11, [0, -110, 42, -170]);
      oval(g, c.pink, -62, -180, 72, 62); oval(g, c.pink, 62, -178, 74, 62); oval(g, c.pink, 0, -236, 82, 74);
      [[-80, -190], [-30, -250], [34, -224], [78, -180], [-16, -182], [20, -284], [-58, -232]].forEach(function (q) { oval(g, c.red, q[0], q[1], 8); });
    });
    def('apple', 290 * 0.8, 330 * 0.8, 145 * 0.8, 320 * 0.8, function (g, c) {
      g.scale(0.8, 0.8);
      path(g, c.brown, 'M-18 0 L-12 -130 L12 -130 L20 0Z');
      oval(g, c.green, -60, -176, 74, 66); oval(g, c.green, 62, -176, 74, 66); oval(g, c.green, 0, -236, 84, 76);
      [[-84, -176], [-34, -240], [30, -214], [84, -180], [-20, -172], [34, -278], [-44, -284]].forEach(function (q) { oval(g, c.red, q[0], q[1], 15); line(g, c.brown, 4, [q[0], q[1] - 14, q[0] + 4, q[1] - 22]); });
    });
    def('maple', 290 * 0.72, 330 * 0.72, 145 * 0.72, 320 * 0.72, function (g, c) {
      g.scale(0.72, 0.72);
      path(g, c.brown, 'M-20 0 L-12 -130 L12 -130 L22 0Z'); oval(g, c.orange, -58, -180, 72, 64); oval(g, c.orange, 60, -178, 74, 66); oval(g, c.orange, 0, -238, 84, 76);
      [[-78, -186], [-28, -250], [38, -216], [84, -178], [-14, -180], [28, -286]].forEach(function (q) { oval(g, c.red, q[0], q[1], 13, 7, q[0]); });
    });
    def('cow', 284, 234, 142, 222, function (g, c) { // faces left
      g.scale(0.86, 0.86);
      [-78, -42, 48, 86].forEach(function (x) { line(g, c.black, 24, [x, -80, x, -14]); });
      path(g, c.black, 'M-112 -150 Q-110 -186 -70 -186 L84 -186 Q118 -184 118 -140 L114 -92 Q108 -62 70 -62 L-70 -62 Q-112 -62 -112 -104Z');
      oval(g, c.pink, 42, -60, 27, 17); line(g, c.black, 9, [112, -166, 142, -128, 138, -84]); oval(g, c.brown, 137, -78, 11, 16);
      line(g, c.yellow, 12, [-140, -226, -150, -250]); line(g, c.yellow, 12, [-84, -226, -74, -250]);
      oval(g, c.black, -160, -208, 24, 12, 0.3); oval(g, c.black, -64, -208, 24, 12, -0.3); oval(g, c.black, -112, -186, 44, 48);
      oval(g, c.pink, -112, -158, 36, 24); oval(g, c.black, -124, -158, 5, 7); oval(g, c.black, -100, -158, 5, 7);
      oval(g, c.yellow, -130, -198, 12, 14); oval(g, c.yellow, -94, -198, 12, 14); eyes(g, c, -112, -197, 18, 5.5); oval(g, c.yellow, -86, -116, 13, 15); oval(g, c.brown, -86, -106, 4);
    });
    def('bird', 70, 50, 35, 25, function (g, c) { oval(g, c.black, 0, 0, 30, 15); oval(g, c.black, 25, -8, 12); poly(g, c.orange, [34, -13, 35, -2, 35, -3]); poly(g, c.black, [-20, 0, -35, -12, -35, 10]); });
    def('birdwing', 50, 80, 25, 74, function (g, c) { path(g, c.black, 'M-14 0 Q-30 -50 -12 -72 Q16 -40 16 0Z'); });
    def('sails', 300, 300, 150, 150, function (g, c) {
      for (i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4); line(g, c.brown, 9, [0, 0, 0, -138]); box(g, c[i % 2 ? 'orange' : 'green'], 4, -138, 38, 96, 5); g.restore(); }
      oval(g, c.black, 0, 0, 13);
    });

    /* ---- traffic. Origin: on the road, in the middle; all drive to the right ---- */
    function tyre(g, c, x, r) { oval(g, c.purple, x, -r, r + 6); oval(g, c.black, x, -r, r); oval(g, c.orange, x, -r, r * 0.45); }
    def('bus', 400, 220, 200, 212, function (g, c) {
      box(g, c.red, -190, -206, 380, 174, 30); box(g, c.yellow, -190, -92, 380, 15, 0);
      ['cat', 'frog', 'bear'].forEach(function (k, n) {
        var x = -130 + n * 88; box(g, c.blue, x - 36, -188, 74, 82, 14);
        g.save(); g.beginPath(); g.rect(x - 36, -192, 74, 86); g.clip(); g.translate(x + 1, -108); g.scale(0.62, 0.62); head(k)(g, c); g.restore();
      });
      box(g, c.blue, 128, -188, 62, 86, 14); oval(g, c.yellow, 182, -62, 9, 13); tyre(g, c, -108, 32); tyre(g, c, 112, 32);
    });
    def('tractor', 300, 220, 150, 212, function (g, c) {
      box(g, c.green, -40, -116, 170, 66, 16); box(g, c.green, -106, -196, 104, 14, 7); line(g, c.green, 10, [-96, -190, -96, -100]); line(g, c.green, 10, [-12, -190, -6, -100]);
      g.save(); g.translate(-54, -96); g.scale(0.68, 0.68); head('duck')(g, c); g.restore();
      box(g, c.green, -116, -108, 110, 60, 12); line(g, c.orange, 11, [92, -112, 92, -168]); oval(g, c.yellow, 128, -84, 8, 12); tyre(g, c, -74, 52); tyre(g, c, 94, 30);
    });
    def('car', 290, 180, 145, 172, function (g, c) {
      path(g, c.purple, 'M-92 -84 Q-70 -160 -20 -162 L18 -162 Q62 -160 84 -84Z'); path(g, c.blue, 'M-70 -88 Q-54 -144 -18 -146 L14 -146 Q48 -144 64 -88Z');
      g.save(); g.beginPath(); g.rect(-70, -170, 134, 82); g.clip(); g.translate(0, -84); g.scale(0.6, 0.6); head('bunny')(g, c); g.restore();
      box(g, c.purple, -138, -94, 276, 62, 26); oval(g, c.yellow, 128, -66, 8, 12); box(g, c.pink, -40, -72, 60, 12, 6); tyre(g, c, -80, 30); tyre(g, c, 82, 30);
    });

    /* ---- flowers: a head and some leaves, joined by a stem drawn live. Turning a picture is slow on the TV and copying
       one is quick, so a swaying head just moves, and grass has one picture for each lean. ---- */
    ['red', 'yellow', 'purple', 'orange', 'pink', 'blue'].forEach(function (n, k) {
      var mid = { red: 'yellow', yellow: 'brown', purple: 'yellow', orange: 'black', pink: 'red', blue: 'orange' }[n];
      [0.84, 1].forEach(function (z, big) {
        def(['bud-', 'flower-'][big] + n, 136 * z, 136 * z, 68 * z, 68 * z, function (g, c) { // origin: its middle
          g.scale(z, z);
          if (k % 3 === 0) { path(g, c[n], 'M-46 -50 Q-22 -42 -18 -24 Q-12 -50 0 -62 Q12 -50 18 -24 Q22 -42 46 -50 Q56 30 0 34 Q-56 30 -46 -50Z'); return; } // tulip
          var many = k % 3 === 1 ? 8 : 5;
          for (i = 0; i < many; i++) { var a = i / many * TAU; oval(g, c[n], Math.sin(a) * 36, -Math.cos(a) * 36, many === 8 ? 17 : 29, many === 8 ? 27 : 29, a); }
          oval(g, c[mid], 0, 0, 21);
        });
      });
    });
    def('leaves', 130, 110, 65, 102, function (g, c) {
      path(g, c.green, 'M0 -14 Q-54 -24 -58 -74 Q-14 -68 0 -14Z'); path(g, c.green, 'M0 -30 Q48 -38 56 -86 Q12 -78 0 -30Z');
    });
    for (var lean = 0; lean < LEANS; lean++) (function (k) {
      def('grass' + k, 156, 90, 78, 84, function (g, c) {
        g.transform(1, 0, (0.5 - k / (LEANS - 1)) * 0.34, 1, 0, 0);
        path(g, c.green, 'M-60 4 Q-56 -34 -40 -56 Q-38 -26 -28 -10 Q-22 -56 -4 -80 Q-4 -34 8 -10 Q18 -44 38 -62 Q32 -24 54 4Z');
      });
    })(lean);

    /* ---- friends. Origin of a body: between the feet; of a head: the chin ---- */
    function head(kind) { return function (g, c) {
      var col = c[{ bear: 'brown', pig: 'pink', cat: 'orange', duck: 'yellow', frog: 'green', bunny: 'pink' }[kind]];
      if (kind === 'bear') { oval(g, col, -34, -82, 17); oval(g, col, 34, -82, 17); oval(g, c.orange, -34, -82, 8); oval(g, c.orange, 34, -82, 8); oval(g, col, 0, -46, 48, 45); oval(g, c.orange, 0, -28, 24, 18); oval(g, c.black, 0, -38, 9, 6); eyes(g, c, 0, -58, 20, 5.5); smile(g, c, 0, -32, 10); }
      if (kind === 'pig') { poly(g, col, [-44, -98, -10, -80, -40, -58]); poly(g, col, [44, -98, 10, -80, 40, -58]); oval(g, col, 0, -45, 47, 44); oval(g, c.red, 0, -38, 19, 13); oval(g, c.black, -7, -38, 3.5, 5); oval(g, c.black, 7, -38, 3.5, 5); eyes(g, c, 0, -60, 21, 5.5); smile(g, c, 0, -26, 11); }
      if (kind === 'cat') { poly(g, col, [-46, -108, -8, -80, -44, -52]); poly(g, col, [46, -108, 8, -80, 44, -52]); oval(g, col, 0, -45, 48, 43); line(g, c.brown, 6, [0, -86, 0, -70]); line(g, c.brown, 6, [-15, -83, -13, -71]); line(g, c.brown, 6, [15, -83, 13, -71]); oval(g, c.pink, 0, -40, 7, 5); eyes(g, c, 0, -54, 21, 5.5); smile(g, c, 0, -36, 11); }
      if (kind === 'duck') { line(g, col, 9, [0, -84, 9, -106]); oval(g, col, 0, -45, 44, 44); oval(g, c.orange, 0, -32, 24, 11); line(g, c.brown, 3, [-18, -32, 18, -32]); eyes(g, c, 0, -56, 18, 5.5); }
      if (kind === 'frog') { oval(g, col, -24, -82, 19); oval(g, col, 24, -82, 19); oval(g, col, 0, -42, 50, 41); oval(g, c.yellow, -24, -84, 12); oval(g, c.yellow, 24, -84, 12); eyes(g, c, 0, -83, 24, 5.5); smile(g, c, 0, -46, 22); oval(g, c.pink, -34, -42, 8, 6); oval(g, c.pink, 34, -42, 8, 6); }
      if (kind === 'bunny') { oval(g, col, -20, -112, 13, 38, -0.12); oval(g, col, 20, -112, 13, 38, 0.12); oval(g, c.red, -20, -110, 5, 24, -0.12); oval(g, c.red, 20, -110, 5, 24, 0.12); oval(g, col, 0, -44, 46, 44); oval(g, c.red, 0, -38, 7, 5); eyes(g, c, 0, -52, 19, 5.5); smile(g, c, 0, -34, 10); }
    }; }
    [['bear', 'yellow', 'blue', 'brown'], ['cat', 'purple', 'green', 'orange'], ['pig', 'red', 'orange', 'pink']].forEach(function (f) {
      def(f[0], 190, 290, 95, 282, function (g, c) { // no arms: they move
        line(g, c[f[3]], 24, [-20, -14, -20, -60]); line(g, c[f[3]], 24, [20, -14, 20, -60]); oval(g, c.red, -25, -8, 21, 11); oval(g, c.red, 25, -8, 21, 11);
        box(g, c[f[1]], -42, -150, 84, 92, 32); box(g, c[f[2]], -42, -86, 84, 34, 12);
        if (f[0] === 'cat') oval(g, c.yellow, 0, -116, 13);
        g.save(); g.translate(0, -140); head(f[0])(g, c); g.restore();
      });
      def(f[0] + '-arm', 40, 100, 20, 14, function (g, c) { line(g, c[f[1]], 24, [0, 0, 0, 30]); line(g, c[f[3]], 20, [0, 42, 0, 66]); });
    });
    def('duck', 180, 150, 90, 120, function (g, c) {
      path(g, c.yellow, 'M-78 -50 Q-70 -14 0 -2 Q62 -6 62 -48 L-20 -52 Q-50 -44 -78 -50Z'); g.save(); g.translate(34, -28); g.scale(0.8, 0.8); head('duck')(g, c); g.restore(); oval(g, c.orange, -16, -32, 28, 13, 0.2);
    });
    def('wing', 40, 60, 0, 30, function (g, c) { oval(g, c.orange, 17, -11, 17, 15); oval(g, c.red, 13, 13, 12, 11); });
    def('bee', 70, 60, 35, 32, function (g, c) { oval(g, c.blue, -4, -17, 10, 13, -0.3); oval(g, c.yellow, 0, 4, 25, 17); line(g, c.black, 7, [-6, -9, -6, 17]); line(g, c.black, 7, [6, -10, 6, 17]); oval(g, c.black, 18, 0, 3.5); });
  }

  /* ---- three sets of pictures: full color, the one color showing now, and the next one ---- */
  var full, sets, job;
  function blank() { return { only: '', ready: false, c: {} }; }
  function drawOne(set, name, paints) {
    var d = DEFS[name], c = set.c[name] || (set.c[name] = document.createElement('canvas')), w = Math.ceil(d.w * S), h = Math.ceil(d.h * S);
    c.width = w; c.height = h; // also wipes it
    var g = c.getContext('2d'); g.scale(S, S); g.translate(d.ax, d.ay); g.lineCap = g.lineJoin = 'round';
    d.draw(g, paints);
  }
  function build() {
    W = kit.width(); S = kit.art().S; P = Art.pen; define();
    full = blank(); sets = [blank(), blank()]; job = null; from = full; to = null; mix = 0; wanted = showing; left = 0;
    Object.keys(DEFS).forEach(function (n) { drawOne(full, n, palette('')); }); full.ready = true;
  }
  // Repainting for a new color is spread over a few frames, so the wind never stutters.
  function prepare(only) {
    var set = sets[0] === from ? sets[1] : sets[0];
    if (set.only === only && set.ready) return set;
    if (!job || job.set !== set || set.only !== only) { set.only = only; set.ready = false; job = { set: set, paints: palette(only), names: Object.keys(DEFS) }; }
    var end = performance.now() + 7;
    while (job.names.length && performance.now() < end) drawOne(set, job.names.shift(), job.paints);
    if (job.names.length) return null;
    set.ready = true; job = null; return set;
  }

  /* ---- which color is showing ---- */
  var FADE = 0.8, HOLD = 7; // seconds
  var from, to = null, mix = 0, wanted = '', showing = '', left = 0;
  function done() { if (Colors.onDone) Colors.onDone(); } // the picture is back in full color: the tablet may unlock
  function pick(name) { wanted = showing = name; left = HOLD; label(name); }
  function runFade(dt) {
    if (to) {
      mix += dt / (wanted === to.only ? FADE : FADE / 2.5); // another color is waiting: hurry
      if (mix >= 1) { from = to; to = null; mix = 0; if (!from.only && !wanted && showing) { showing = ''; done(); } }
    } else if (wanted !== from.only) {
      to = wanted ? prepare(wanted) : full; mix = 0;
    } else if (wanted && (left -= dt) <= 0) { wanted = ''; label(''); }
  }

  /* ---- the name, in big letters of its own color ---- */
  function label(name) {
    var el = document.getElementById('color');
    if (!name) { el.className = ''; return; }
    el.textContent = name.charAt(0).toUpperCase() + name.slice(1); el.style.color = PAINT[name];
    el.style.background = /yellow|orange|pink/.test(name) ? '#1d1d26' : '#fff'; // light colors read better on dark
    el.className = ''; void el.offsetWidth; el.className = 'on';
  }

  /* ---- putting it together ---- */
  function put(name, x, y, rot, kx, ky, lean) {
    var d = DEFS[name]; if (x + d.w < 0 || x - d.w > W) return;
    one(from, 1); if (to && to !== from) { kit.fade(Math.min(1, mix * mix * (3 - 2 * mix))); one(to); kit.fade(1); }
    function one(set) {
      var s = { c: set.c[name], ax: d.ax, ay: d.ay };
      if (rot === undefined) kit.blit(s, x, y); else kit.pose(s, x, y, rot, kx === undefined ? 1 : kx, ky === undefined ? 1 : ky, lean || 0);
    }
  }
  function tint(name) { // for the one thing drawn live: the kite's string
    var a = !from.only || from.only === name ? 1 : 0, b = !to ? a : !to.only || to.only === name ? 1 : 0, k = a + (b - a) * mix, v = GRAY[name], h = PAINT[name];
    return 'rgb(' + [1, 3, 5].map(function (i) { return Math.round(v + (parseInt(h.substr(i, 2), 16) - v) * k); }) + ')';
  }
  // [which, x, y, size], back row first
  var BED = [['red', 70, 965, 0.82], ['yellow', 176, 970, 0.86], ['blue', 290, 962, 0.8], ['pink', 400, 972, 0.84], ['purple', 870, 966, 0.84], ['orange', 976, 970, 0.8], ['red', 1086, 964, 0.84], ['blue', 1850, 964, 0.84],
    ['purple', 20, 1072, 1], ['orange', 128, 1080, 1.02], ['pink', 236, 1070, 0.98], ['red', 344, 1082, 1.02], ['blue', 452, 1074, 0.96], ['yellow', 800, 1078, 1], ['pink', 920, 1072, 1], ['blue', 1030, 1082, 1], ['purple', 1140, 1074, 1], ['orange', 1812, 1084, 0.96], ['red', 1900, 1074, 1],
    ['yellow', -110, 1070, 1], ['red', -220, 1078, 1], ['pink', 2010, 1078, 1], ['purple', 2130, 1070, 1]];
  var TRAFFIC = ['bus', 'tractor', 'car'], ride = { n: 0, x: 300 };

  function gust(t, x) { return Math.sin(t * 1.5 - x * 0.004) * 0.6 + Math.sin(t * 0.63 - x * 0.002) * 0.4; } // the wind crosses from left to right
  function arm(who, x, y, angle) { put(who + '-arm', x, y, angle); }
  function enter(tools) { kit = tools; W = 0; showing = wanted = ''; ride.n = 0; ride.x = 300; label(''); }
  function leave() { label(''); }
  function frame(t, dt) {
    if (W !== kit.width() || S !== kit.art().S) build();
    runFade(dt);
    var o = Math.round((W - 1920) / 2), i, x, y, w, span = W + 420;
    put('scene', o, 0);
    put('sun', o + 210, 150, Math.sin(t * 0.7) * 0.12);
    [[560, 210, 9], [1240, 188, 13], [1800, 292, 7]].forEach(function (q, n) {
      x = ((q[0] + t * q[2] + 210) % span + span) % span - 210; put('cloud' + n, x, q[1]);
    });
    put('balloon', o + 1610 + Math.sin(t * 0.21) * 46, 176 + Math.sin(t * 0.5) * 16);
    put('sails', o + 1290, 436, t * 0.55);
    put('apple', o + 1120, 716); put('blossom', o + 1716, 742, 0, 0.98, 0.98, gust(t, 1716) * 0.03); put('maple', o + 1490, 690);
    put('blossom', o + 150, 690, 0, 0.9, 0.9, gust(t, 150) * 0.03);

    put('cow', o + 905, 768 + Math.abs(Math.sin(t * 1.1)) * -3);
    for (i = 0; i < 3; i++) {
      x = (t * 46 + i * 120) % (W + 900) - 200; y = 330 + [0, 46, 10][i] + Math.sin(t * 0.9 + i) * 16;
      put('birdwing', x + 4, y - 2, -0.2, 1, Math.sin(t * 7 + i * 2) * 0.8 || 0.1); put('bird', x, y);
    }

    ride.x += dt * 105; if (ride.x > W + 240) { ride.x = -240; ride.n = (ride.n + 1) % TRAFFIC.length; }
    put(TRAFFIC[ride.n], ride.x, 896 + Math.sin(t * 17) * 1.2);

    // the kite and its tail, held by the bear
    var kx = o + 800 + Math.sin(t * 0.8) * 42, ky = 316 + Math.sin(t * 1.3) * 24, hx = o + 640, hy = 836 + Math.sin(t * 1.3) * 5, tilt = -0.35 + Math.sin(t * 1.1) * 0.14;
    kit.thread(kx, ky, hx, hy, tint('black'), 4, 50 + Math.sin(t) * 14);
    for (i = 4; i > 0; i--) put('bow', kx - 24 - i * 27 + Math.sin(t * 3 - i * 0.8) * 12, ky + 74 + i * 21, Math.sin(t * 3 - i) * 0.5);
    put('kite', kx, ky, tilt);

    for (i = 0; i < BED.length; i++) {
      var f = BED[i]; w = gust(t, f[1] + f[2]);
      if (i === 8) friends(o, t);
      x = o + f[1]; y = f[2]; var tall = 156 * f[3], over = (0.08 + w * 0.17) * tall;
      kit.thread(x, y + 6, x + over, y - tall + Math.abs(over) * 0.12, tint('green'), 10 * f[3], 0, x);
      put('leaves', x, y); put((f[3] < 0.9 ? 'bud-' : 'flower-') + f[0], x + over, y - tall + Math.abs(over) * 0.12);
    }
    for (i = -2; i < 15; i++) { x = i * 152 + 40; if (x > 1230 && x < 1790) continue; put('grass' + Math.round((gust(t, x) * 0.5 + 0.5) * (LEANS - 1)), o + x, 1086); }
    x = o + 1530 + Math.sin(t * 0.3) * 120; y = 1040; w = Math.cos(t * 0.3) >= 0 ? 1 : -1;
    put('duck', x, y + Math.sin(t * 2.2) * 3, Math.sin(t * 2.2) * 0.03, w, 1);
    for (i = 0; i < 2; i++) {
      var bx = o + [330, 1010][i] + Math.sin(t * 0.5 + i * 2) * 130, by = 800 + Math.sin(t * 1.3 + i) * 40, flap = 0.3 + Math.abs(Math.sin(t * 8 + i)) * 0.7;
      put('wing', bx, by, 0.15, flap, 1); put('wing', bx, by, 0.15, -flap, 1);
    }
    w = Math.cos(t * 0.7); put('bee', o + 900 + Math.sin(t * 0.7) * 170, 862 + Math.sin(t * 2.9) * 24, 0, w >= 0 ? 1 : -1, 1);
  }
  function friends(o, t) {
    var bob = function (p) { return Math.abs(Math.sin(t * 1.6 + p)) * 5; }, y = 1062;
    arm('bear', o + 560 + 36, y - 128 - bob(0), -2.35 + Math.sin(t * 1.3) * 0.06); put('bear', o + 560, y - bob(0)); arm('bear', o + 560 - 36, y - 128 - bob(0), 0.35 + Math.sin(t * 1.6) * 0.1);
    arm('cat', o + 700 + 36, y - 128 - bob(1), -0.35 - Math.sin(t * 1.6) * 0.1); put('cat', o + 700, y - bob(1)); arm('cat', o + 700 - 36, y - 128 - bob(1), 0.3);
    arm('pig', o + 1240 + 36, y - 128 - bob(2), -2.5 + Math.sin(t * 6) * 0.3); put('pig', o + 1240, y - bob(2)); arm('pig', o + 1240 - 36, y - 128 - bob(2), 0.35);
  }
  return { enter: enter, leave: leave, frame: frame, pick: pick, names: NAMES, paint: PAINT, showing: function () { return showing; },
    test: { state: function () { return { from: from.only, to: to && to.only, mix: mix, left: left }; } } };
})();
