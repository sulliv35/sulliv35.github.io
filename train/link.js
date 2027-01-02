/* Carries taps from the tablet page (go/) to the train on the TV.
   Both sides join the same five-letter code on two free public MQTT relays, so either relay can be down.
   Anyone could read or send these messages, so they only ever name a
   button, a pedal or a game, or say "hi" or "here": the worst a stranger who guesses a code can do is play along. */
var TrainLink = (function () {
  'use strict';
  var RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  var LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ', LENGTH = 5; // no I, L or O: they look like digits

  function random(n) {
    var a = new Uint32Array(n), s = ''; window.crypto.getRandomValues(a);
    for (var i = 0; i < n; i++) s += LETTERS[a[i] % LETTERS.length];
    return s;
  }
  function tidy(text) {
    var s = String(text || '').toUpperCase().replace(/[^A-Z]/g, '');
    return s.length === LENGTH ? s : '';
  }
  function bytes(s) { var a = []; for (var i = 0; i < s.length; i++) a.push(s.charCodeAt(i) & 255); return a; }
  function field(s) { return [s.length >> 8, s.length & 255].concat(bytes(s)); }
  function packet(type, body) { return new Uint8Array([type, body.length].concat(body)); } // every body here is under 128 bytes

  // One relay connection that keeps itself alive and comes back after any drop.
  function connect(url, hear, say, got, changed) {
    var ws, ready = false, inbox = [], heardAt = 0, wait = 2000, timer = 0, beat = 0;
    function drop() {
      if (!ws) return;
      var old = ws; ws = null; clearInterval(beat);
      old.onopen = old.onmessage = old.onclose = old.onerror = null;
      try { old.close(); } catch (e) { /* already gone */ }
      if (ready) { ready = false; changed(); }
      timer = setTimeout(dial, wait); wait = Math.min(wait * 2, 30000);
    }
    function dial() {
      clearTimeout(timer); inbox = []; heardAt = Date.now();
      try { ws = new WebSocket(url, 'mqtt'); } catch (e) { timer = setTimeout(dial, 30000); return; }
      ws.binaryType = 'arraybuffer';
      ws.onopen = function () { ws.send(packet(0x10, field('MQTT').concat([4, 2, 0, 60], field('choo' + random(12))))); };
      ws.onclose = ws.onerror = drop;
      ws.onmessage = function (e) {
        heardAt = Date.now();
        var b = new Uint8Array(e.data);
        for (var i = 0; i < b.length; i++) inbox.push(b[i]);
        read();
      };
      beat = setInterval(function () {
        if (Date.now() - heardAt > (ready ? 50000 : 12000)) drop();
        else if (ready) ws.send(packet(0xC0, []));
      }, 15000);
    }
    function read() {
      while (inbox.length > 1) {
        var size = 0, at = 1, shift = 0, b;
        do { if (at >= inbox.length) return; b = inbox[at++]; size += (b & 127) << shift; shift += 7; } while (b & 128);
        if (size > 500) { drop(); return; }
        if (inbox.length < at + size) return;
        var type = inbox[0], body = inbox.slice(at, at + size); inbox = inbox.slice(at + size);
        if (type === 0x20) {
          if (body[1] !== 0) { drop(); return; }
          ws.send(packet(0x82, [0, 1].concat(field(hear), [0])));
        } else if (type === 0x90) { ready = true; wait = 2000; changed(); }
        else if ((type & 0xF1) === 0x30) { // live messages only, never ones a relay stored
          got(String.fromCharCode.apply(null, body.slice(2 + (body[0] << 8) + body[1])));
        }
      }
    }
    dial();
    return {
      ready: function () { return ready; },
      send: function (text) { if (ready && ws.readyState === 1) { ws.send(packet(0x30, field(say).concat(bytes(text)))); return true; } return false; },
      nudge: function () { if (!ready) { if (ws) drop(); wait = 2000; dial(); } else if (Date.now() - heardAt > 20000) { wait = 500; drop(); } },
      stop: function () { drop(); clearTimeout(timer); }
    };
  }

  /* role is 'tv' or 'tablet'. got(word) runs once per message, whichever relays carried it. */
  function open(code, role, got, changed) {
    var base = 'choochoo-train/1/' + code + '/', seen = [];
    function once(text) {
      var m = /^([a-z]{2,12}):([A-Z]{8})$/.exec(text);
      if (!m || seen.indexOf(m[2]) >= 0) return;
      seen.push(m[2]); if (seen.length > 400) seen.shift();
      got(m[1]);
    }
    var lines = RELAYS.map(function (url) {
      return connect(url, base + (role === 'tv' ? 'tablet' : 'tv'), base + role, once, function () { if (changed && lines) changed(online()); });
    });
    function online() { return lines.some(function (l) { return l.ready(); }); }
    function wake() { if (!document.hidden) lines.forEach(function (l) { l.nudge(); }); }
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return {
      // Never queued: a tap made while offline is dropped, not tooted minutes later.
      send: function (word) { var text = word + ':' + random(8), sent = false; lines.forEach(function (l) { sent = l.send(text) || sent; }); return sent; },
      online: online,
      close: function () {
        document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake);
        lines.forEach(function (l) { l.stop(); });
      }
    };
  }
  return { open: open, newCode: function () { return random(LENGTH); }, tidy: tidy };
})();
