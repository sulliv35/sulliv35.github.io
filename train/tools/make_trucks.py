"""Makes the three monster truck engine sounds from scratch: "vroom, VROOOOM" and away.
usage: python3 make_trucks.py <output folder>   (needs numpy and ffmpeg)"""
import pathlib, subprocess, sys, wave
import numpy as np
SR, out = 44100, pathlib.Path(sys.argv[1])

def curve(points, n):  # [(seconds, value), ...] joined up and smoothed
    y = np.interp(np.arange(n) / SR, [p[0] for p in points], [p[1] for p in points])
    k = np.hanning(2205); return np.convolve(np.pad(y, 1102, 'edge'), k / k.sum(), 'valid')[:n]

def engine(revs, loud, seed, ring):
    """revs: cylinder bangs per second over time. Every bang is a thump of noise through the exhaust pipes."""
    rng = np.random.default_rng(seed); n = int(revs[-1][0] * SR); f = curve(revs, n); amp = curve(loud, n)
    bang = np.floor(np.cumsum(f) / SR); starts = np.flatnonzero(np.diff(bang)) + 1
    uneven = [1, .62, .9, .55, 1, .7, .8, .5]  # the lumpy beat of a big V8
    src = np.zeros(n + 4000)
    for i, s in enumerate(starts):
        m = 900; t = np.arange(m) / SR
        hit = np.exp(-t * 420) * (1 + 0.9 * rng.normal(0, 1, m)) - 0.35 * np.exp(-t * 130)
        src[s:s + m] += hit * uneven[i % 8] * rng.uniform(.88, 1.1)
    t = np.arange(int(.09 * SR)) / SR
    pipe = sum(g * np.sin(2 * np.pi * hz * t) * np.exp(-t * d) for hz, g, d in ((95, 1, 32), (190, .9, 40), (ring, .8, 60), (ring * 2.1, .5, 85), (1500, .22, 130)))
    L = len(src) + len(pipe); y = np.fft.irfft(np.fft.rfft(src, L) * np.fft.rfft(pipe, L), L)[:n]
    rush = rng.normal(0, 1, n); rush = np.convolve(rush, np.ones(9) / 9, 'same') * (f / f.max()) ** 2
    y = y / np.sqrt(np.mean(y ** 2)) + 0.25 * rush
    return np.tanh(y * 0.9) * amp

fade = [(0, 0), (.06, .75), (.55, .7), (.85, .5), (1.25, 1), (2.3, .95), (3.3, .3), (3.75, 0), (3.8, 0)]
TRUCKS = {
    'truck-deep': lambda: engine([(0, 42), (.25, 92), (.5, 80), (.85, 48), (1.5, 125), (2.1, 140), (2.3, 105), (3.8, 78)], fade, 3, 380),
    'truck-mid': lambda: engine([(0, 50), (.2, 120), (.42, 62), (.62, 130), (.9, 60), (1.6, 150), (2.2, 170), (2.4, 128), (3.8, 92)], fade, 5, 460),
    'truck-high': lambda: engine([(0, 60), (.3, 145), (.55, 120), (.85, 68), (1.35, 160), (1.5, 125), (2.2, 200), (2.4, 150), (3.8, 105)], fade, 8, 560),
}
for name, make in TRUCKS.items():
    y = make(); y *= 0.42 / np.abs(y).max()
    wav = out / (name + '.wav')
    with wave.open(str(wav), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-b:a', '96k', str(out / (name + '.mp3'))], check=True); wav.unlink()
