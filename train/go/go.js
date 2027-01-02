(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var play = $('play'), setup = $('setup'), box = $('code'), say = $('say'), status = $('status');
  var link, heard = 0, waiting = 0, giveUp = 0;

  // The code lives in the address too, so a bookmark or a kiosk app's start page keeps it.
  function saved() {
    var c = TrainLink.tidy(location.hash.slice(1));
    try { c = c || TrainLink.tidy(localStorage.getItem('train-code')); } catch (e) { /* storage is off */ }
    return c;
  }
  function save(c) {
    history.replaceState(null, '', '#' + c);
    try { localStorage.setItem('train-code', c); } catch (e) { /* the address still has it */ }
  }
  function show(ok, text) { status.className = ok ? 'ok' : ''; status.firstElementChild.textContent = text || ''; }
  function look() {
    if (!link) return;
    if (!link.online()) show(false, 'Connecting…');
    else if (Date.now() - heard < 75000 && !waiting) show(true);
    else show(false, 'Open the train on the TV');
  }
  function join(code, found) {
    if (link) link.close();
    heard = 0; waiting = 0;
    link = TrainLink.open(code, 'tablet', function (word) {
      if (word !== 'here') return;
      heard = Date.now(); clearTimeout(waiting); waiting = 0; look();
      if (found) { var f = found; found = null; f(); }
    }, function (online) { if (online) link.send('hi'); look(); });
    look();
  }
  function start(code) { save(code); setup.hidden = true; play.hidden = false; box.blur(); look(); stayAwake(); }

  /* ---- the buttons: each owns its whole share of the screen, and its id is the word it sends ---- */
  var last = {};
  function steam(side) {
    for (var i = 0; i < 5; i++) {
      var p = document.createElement('div'), r = side.firstElementChild.getBoundingClientRect(); p.className = 'puff';
      p.style.left = r.left + r.width * 0.69 + 'px'; p.style.top = r.top + r.height * 0.2 + 'px';
      p.style.setProperty('--x', (Math.random() * 50 - 30) + 'vmin'); p.style.animationDelay = i * 0.07 + 's';
      p.addEventListener('animationend', function () { this.remove(); });
      play.appendChild(p);
    }
  }
  function stomp(side) { side.classList.remove('stomp'); void side.offsetWidth; side.classList.add('stomp'); }
  function tap(side) {
    var word = side.id;
    side.classList.add('down');
    if (Date.now() - (last[word] || 0) < 300) return; // little hands drum: a few a second is plenty
    last[word] = Date.now();
    if (word !== 'toot') stomp(side); else if (play.querySelectorAll('.puff').length < 20) steam(side);
    if (link.send(word) && !waiting) waiting = setTimeout(function () { heard = 0; waiting = 0; look(); }, 4000);
  }
  function up() { Array.prototype.forEach.call(play.querySelectorAll('.down'), function (s) { s.classList.remove('down'); }); }
  function goFull() {
    var el = document.documentElement;
    if (document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' }).catch(function () {});
  }
  play.addEventListener('pointerdown', function (e) {
    if (e.target.closest('#status')) { hold(); return; }
    var side = e.target.closest('.side'); if (side) tap(side);
  });
  ['pointerup', 'pointercancel'].forEach(function (t) { window.addEventListener(t, function () { up(); clearTimeout(holding); }); });
  play.addEventListener('click', function () { goFull(); stayAwake(); });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---- for grown-ups: hold the corner dot for five seconds to change the code ---- */
  var holding;
  function hold() { clearTimeout(holding); holding = setTimeout(function () { ask(saved()); }, 5000); }
  function ask(old) {
    up(); play.hidden = true; setup.hidden = false; box.value = old; say.textContent = '';
    clearTimeout(giveUp); if (old) giveUp = setTimeout(function () { join(old); start(old); }, 30000); // opened by accident: go back
  }
  box.addEventListener('input', function () { clearTimeout(giveUp); });
  setup.querySelector('form').addEventListener('submit', function (e) {
    e.preventDefault(); clearTimeout(giveUp);
    var code = TrainLink.tidy(box.value);
    if (!code) { say.textContent = 'The code is five letters.'; return; }
    say.textContent = 'Looking for your TV…';
    giveUp = setTimeout(function () { say.textContent = 'No answer yet. Check the letters, and that the train is open on the TV.'; }, 9000);
    join(code, function () { clearTimeout(giveUp); start(code); });
  });

  /* ---- keep the screen on ---- */
  var lock;
  function stayAwake() {
    if (!navigator.wakeLock || document.hidden || (lock && !lock.released)) return;
    navigator.wakeLock.request('screen').then(function (l) { lock = l; }, function () {});
  }
  document.addEventListener('visibilitychange', stayAwake);
  setInterval(function () { if (link && !document.hidden) { link.send('hi'); look(); } }, 25000);

  var code = saved();
  if (code) { join(code); start(code); } else ask('');
})();
