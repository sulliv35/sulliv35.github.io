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
      if (word === 'done') { unlock(); return; }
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
    tell(word);
  }

  /* ---- which game is showing. It always opens on the menu; holding both bottom corners for three seconds comes back to it ---- */
  var view = 'menu', fingers = {}, leaving = 0, warning = 0;
  function openView(name) {
    view = name;
    unlock();
    ['menu', 'train', 'monster', 'colors'].forEach(function (id) { $(id).hidden = id !== name; });
  }
  function choose(game) { release(); openView(game); tell('go' + game); }
  function tell(word) {
    var sent = link.send(word);
    if (sent && !waiting) waiting = setTimeout(function () { heard = 0; waiting = 0; unlock(); look(); }, 4000); // no answer: nothing to wait for
    return sent;
  }
  /* ---- the color squares: one at a time. The rest stay locked until the TV says its picture is back in full color ---- */
  var locked = 0;
  function square(el) {
    if (locked || !el) return;
    var name = el.getAttribute('data-color'), card = $('name');
    Array.prototype.forEach.call(play.querySelectorAll('.square'), function (s) { s.classList.toggle('on', s === el); });
    card.textContent = name.charAt(0).toUpperCase() + name.slice(1); card.style.color = getComputedStyle(el).getPropertyValue('--c');
    card.style.background = /yellow|orange|pink/.test(name) ? '#1d1d26' : '#fff'; // light colors read better on dark
    $('colors').classList.add('locked');
    locked = setTimeout(unlock, tell(name) ? 12000 : 2500); // in case the TV's word is lost, or there is no connection
  }
  function unlock() { clearTimeout(locked); locked = 0; $('colors').classList.remove('locked'); }
  function corner(x, y) { // generous: about a thumb's length each way
    if (y < window.innerHeight * 0.6) return '';
    return x < window.innerWidth * 0.18 ? 'left' : x > window.innerWidth * 0.82 ? 'right' : '';
  }
  function touching(what, value) { return Object.keys(fingers).some(function (id) { return fingers[id][what] === value; }); }
  function corners() {
    var both = view !== 'menu' && touching('corner', 'left') && touching('corner', 'right');
    if (both && !leaving) {
      warning = setTimeout(function () { $('leaving').hidden = false; }, 1000);
      leaving = setTimeout(function () { release(); openView('menu'); tell('menu'); }, 3000);
    }
    if (!both) { clearTimeout(leaving); clearTimeout(warning); leaving = 0; $('leaving').hidden = true; }
  }

  /* ---- the pedals: while one is held it says so three times a second, so the TV can tell a held pedal from a lost tablet ---- */
  var pressed = 'coast', repeat = 0;
  function pedals() {
    var gas = view === 'monster' && touching('pedal', 'gas'), brake = view === 'monster' && touching('pedal', 'brake');
    var word = gas ? brake ? 'both' : 'gas' : brake ? 'brake' : 'coast';
    $('gas').classList.toggle('down', gas); $('brake').classList.toggle('down', brake);
    if (word === pressed) return;
    pressed = word; clearInterval(repeat); tell(word);
    var left = word === 'coast' ? 2 : Infinity; // letting go is said three times, in case one is lost
    repeat = setInterval(function () { link.send(word); if (--left <= 0) clearInterval(repeat); }, 330);
  }
  function release() { fingers = {}; up(); pedals(); corners(); }
  function up() { Array.prototype.forEach.call(play.querySelectorAll('.side.down'), function (s) { s.classList.remove('down'); }); }
  function goFull() {
    var el = document.documentElement;
    if (document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' }).catch(function () {});
  }
  play.addEventListener('pointerdown', function (e) {
    if (e.target.closest('#status')) { hold(); if (view !== 'colors') return; }
    var half = e.target.closest('.half'), side = e.target.closest('.side'), where = corner(e.clientX, e.clientY);
    if (view === 'menu') { if (side) choose(side.getAttribute('data-game')); return; }
    fingers[e.pointerId] = { corner: where, pedal: half && !where ? half.id : '' };
    pedals(); corners();
    if (side) tap(side);
    if (view === 'colors' && !leaving) square(document.elementsFromPoint(e.clientX, e.clientY).filter(function (el) { return el.className.indexOf('square') === 0; })[0]);
  });
  ['pointerup', 'pointercancel'].forEach(function (t) { window.addEventListener(t, function (e) { delete fingers[e.pointerId]; pedals(); corners(); up(); clearTimeout(holding); }); });
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);
  play.addEventListener('click', function () { goFull(); stayAwake(); });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---- for grown-ups: hold the corner dot for five seconds to change the code ---- */
  var holding;
  function hold() { clearTimeout(holding); holding = setTimeout(function () { ask(saved()); }, 5000); }
  function ask(old) {
    if (link) release(); up(); play.hidden = true; setup.hidden = false; box.value = old; say.textContent = '';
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
