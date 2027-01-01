/* Renders the finished sounds the game plays, so the TV has nothing to generate:
     ride.wav     music and chugging mixed together; loops every LOOP seconds
     whistle.wav  the choo-choo
   Run: node render_sounds.js music.wav outdir   (music.wav comes from make_music.py; needs Playwright)
   then: ffmpeg -i ride.wav -c:a libmp3lame -b:a 112k ../ride.mp3
         ffmpeg -i whistle.wav -c:a libmp3lame -b:a 128k ../whistle.mp3 */
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

async function render(b64) {
  const SR = 44100, LOOP = 32 * 4 * 60 / 76, MUSIC = 0.4, CHUG = 0.32, LEVEL = 0.8;
  const make = (secs) => {
    const ac = new OfflineAudioContext(1, Math.round(secs * SR), SR);
    const squash = ac.createDynamicsCompressor(), out = ac.createGain();
    out.gain.value = LEVEL; out.connect(squash); squash.connect(ac.destination);
    const noise = ac.createBuffer(1, SR * 2, SR), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const hiss = (t, len, type, freq, q, vol, attack) => {
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + len + 0.02);
    };
    return { ac, out, hiss };
  };

  // Two laps are rendered and the second is kept, so its start carries the first lap's ringing end.
  const r = make(LOOP * 2), bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const music = await r.ac.decodeAudioData(bytes.buffer);
  for (let lap = 0; lap < 2; lap++) {
    const s = r.ac.createBufferSource(), g = r.ac.createGain();
    g.gain.value = MUSIC; s.buffer = music; s.connect(g); g.connect(r.out); s.start(lap * LOOP);
  }
  // The pace and volume swell and ease, and are at their quietest where the loop joins.
  const swell = t => -0.5 * Math.cos(2 * Math.PI * t / LOOP) - 0.5 * Math.cos(2 * Math.PI * 4 * t / LOOP);
  const times = []; let phase = 0; const dt = 0.001, total = 320, base = total / LOOP;
  for (let t = 0; t < LOOP; t += dt) { if (phase >= times.length) times.push(t); phase += base * (1 + swell(t) * 0.12) * dt; }
  times.length = Math.min(times.length, total);
  for (let lap = 0; lap < 2; lap++) times.forEach((at, beat) => {
    const t = at + lap * LOOP, strong = beat % 4 === 0, loud = (0.8 + swell(at) * 0.3) * CHUG;
    r.hiss(t, 0.24, 'bandpass', strong ? 420 : 560 + (beat % 2) * 90, 0.8, (strong ? 0.95 : 0.6) * loud, 0.035);
    r.hiss(t, 0.12, 'lowpass', 150, 0.5, (strong ? 1 : 0.6) * loud, 0.015);
  });
  const ride = (await r.ac.startRendering()).getChannelData(0).slice(Math.round(LOOP * SR));

  const w = make(1.6);
  const blow = (t, len) => {
    const g = w.ac.createGain(), soft = w.ac.createBiquadFilter();
    soft.type = 'lowpass'; soft.frequency.value = 2200;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.07);
    g.gain.setValueAtTime(0.2, t + len - 0.16); g.gain.linearRampToValueAtTime(0.0001, t + len);
    g.connect(soft); soft.connect(w.out);
    [349.2, 440, 523.3, 698.5].forEach((hz, i) => {
      const o = w.ac.createOscillator(), v = w.ac.createGain();
      o.type = 'triangle'; v.gain.value = i === 3 ? 0.3 : 0.75;
      o.frequency.setValueAtTime(hz * 0.9, t); o.frequency.linearRampToValueAtTime(hz, t + 0.1);
      o.frequency.setValueAtTime(hz, t + len - 0.18); o.frequency.linearRampToValueAtTime(hz * 0.93, t + len);
      o.connect(v); v.connect(g); o.start(t); o.stop(t + len + 0.02);
    });
    w.hiss(t, len, 'bandpass', 1500, 0.7, 0.07, 0.04);
  };
  blow(0.01, 0.38); blow(0.49, 0.85);
  const whistle = (await w.ac.startRendering()).getChannelData(0);

  const pack = f => { // 16-bit WAV as base64
    const v = new DataView(new ArrayBuffer(44 + f.length * 2)), str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); v.setUint32(4, 36 + f.length * 2, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, f.length * 2, true);
    f.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
    const u = new Uint8Array(v.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
    return btoa(s);
  };
  return { ride: pack(ride), whistle: pack(whistle), chuffs: times.length };
}

(async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  const made = await page.evaluate(render, fs.readFileSync(process.argv[2]).toString('base64'));
  for (const n of ['ride', 'whistle']) fs.writeFileSync(path.join(process.argv[3], n + '.wav'), Buffer.from(made[n], 'base64'));
  console.log('chuffs per loop', made.chuffs); await browser.close();
})();
