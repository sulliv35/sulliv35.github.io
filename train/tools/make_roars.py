"""Makes the three dinosaur roars from scratch: big and friendly, not scary.
usage: python3 make_roars.py <output folder>   (needs numpy and ffmpeg)"""
import pathlib, subprocess, sys, wave
import numpy as np
SR, out = 44100, pathlib.Path(sys.argv[1])
rng = np.random.default_rng(7)

def curve(points, n):  # [(seconds, value), ...] joined up and smoothed
    t = np.arange(n) / SR
    y = np.interp(t, [p[0] for p in points], [p[1] for p in points])
    k = np.hanning(2205); return np.convolve(np.pad(y, 1102, 'edge'), k / k.sum(), 'valid')[:n]

def slow_noise(n, hz):  # gentle wobble between about -1 and 1
    return np.interp(np.arange(n) / SR, np.arange(0, n / SR + 2 / hz, 1 / hz), rng.uniform(-1, 1, int(n / SR * hz) + 3)[:len(np.arange(0, n / SR + 2 / hz, 1 / hz))])

def voice(secs, pitch, loud, mouth, growl, breath):
    """A buzzing throat shaped by a mouth that opens and closes."""
    n = int(secs * SR); f = curve(pitch, n) * (1 + 0.025 * slow_noise(n, 30))
    ph = 2 * np.pi * np.cumsum(f) / SR
    buzz = sum(np.sin(ph * k + k * k) / k ** 0.8 for k in range(1, 40))
    buzz += 0.5 * sum(np.sin(ph * 1.008 * k) / k ** 0.8 for k in range(1, 30))  # a second, slightly off: bigger
    rasp = 1 - curve(growl, n) * (0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(27 + 5 * slow_noise(n, 9)) / SR))
    src = buzz / 3 * rasp + rng.normal(0, 1, n) * breath * rasp
    # mouth: resonances that move with time, applied slice by slice
    N, hop = 2048, 512; win = np.hanning(N); freqs = np.fft.rfftfreq(N, 1 / SR); wide = curve(mouth, n)
    pad = np.pad(src, N); y = np.zeros(len(pad))
    for a in range(0, len(pad) - N, hop):
        o = wide[min(n - 1, max(0, a - N // 2))]
        g = 0.05
        for centre, width, gain in ((260 + 480 * o, 130, 1), (750 + 650 * o, 200, 0.75 * (0.3 + o)), (2300 + 300 * o, 420, 0.22 * o)):
            g = g + gain / (1 + ((freqs - centre) / width) ** 2)
        g = g * (freqs > 70) / (1 + (freqs / 4200) ** 4)
        y[a:a + N] += np.fft.irfft(np.fft.rfft(pad[a:a + N] * win) * g) * win
    y = y[N:N + n]; y /= np.sqrt(np.mean(y ** 2)) * 3
    y = np.tanh(y * 1.5) * curve(loud, n)
    return y

def room(y, secs=0.45):  # a little outdoor echo
    tail = rng.normal(0, 1, int(secs * SR)) * np.exp(-np.arange(int(secs * SR)) / SR * 11); tail[:900] = 0
    tail = np.convolve(tail, np.ones(12) / 12, 'same'); tail /= np.sqrt((tail ** 2).sum())
    L = len(y) + len(tail); wet = np.fft.irfft(np.fft.rfft(y, L) * np.fft.rfft(tail, L), L)
    return np.pad(y, (0, L - len(y))) + 0.28 * wet

ROARS = {
    # T. rex: a big "rrrROOOAAAAwwr"
    'roar-rex': lambda: voice(2.0, [(0, 75), (.35, 118), (.8, 150), (1.3, 125), (2, 62)], [(0, 0), (.12, .5), (.45, 1), (1.25, .9), (1.95, 0), (2, 0)],
                              [(0, .05), (.35, .35), (.7, 1), (1.3, .8), (2, .05)], [(0, .9), (.5, .55), (1.2, .5), (2, .95)], .5),
    # Triceratops: two cheerful bellows, "mwah-MWAAARH"
    'roar-tri': lambda: np.concatenate([
        voice(.5, [(0, 150), (.15, 205), (.5, 140)], [(0, 0), (.06, .8), (.33, .7), (.47, 0), (.5, 0)], [(0, .1), (.15, .8), (.5, .1)], [(0, .3), (.5, .4)], .25),
        np.zeros(int(.06 * SR)),
        voice(1.2, [(0, 150), (.25, 235), (.7, 215), (1.2, 115)], [(0, 0), (.08, .9), (.75, .9), (1.15, 0), (1.2, 0)], [(0, .1), (.25, 1), (.7, .7), (1.2, .05)], [(0, .3), (.6, .35), (1.2, .8)], .25)]),
    # Long-neck: a gentle giant's rising call, "hooOOOoooh"
    'roar-long': lambda: voice(2.1, [(0, 130), (.5, 215), (.95, 320), (1.4, 290), (2.1, 150)], [(0, 0), (.2, .6), (.8, 1), (1.4, .8), (2.05, 0), (2.1, 0)],
                               [(0, 0), (.9, .45), (1.4, .35), (2.1, 0)], [(0, .25), (1, .12), (2.1, .5)], .1),
}
for name, make in ROARS.items():
    y = room(make()); y *= 0.75 / np.abs(y).max()
    wav = out / (name + '.wav')
    with wave.open(str(wav), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-b:a', '96k', str(out / (name + '.mp3'))], check=True); wav.unlink()
