"""Makes the monster truck game's sounds from scratch.
usage: python3 make_monster.py <output folder>   (needs numpy and ffmpeg)
  monster-ride.mp3    a bouncy tune with the truck idling under it, revving gently every 4.8 seconds (REV in monster.js)
  monster-engine.mp3  the driving growl: repeats exactly every 2 seconds, so the game can loop its middle without a click
  monster-brake.mp3   a short, soft squeak"""
import pathlib, subprocess, sys, wave
import numpy as np
SR, out = 44100, pathlib.Path(sys.argv[1])
rng = np.random.default_rng(12)

def around(y, pulse):  # filter that wraps from the end back to the start, so loops have no seam
    return np.fft.irfft(np.fft.rfft(y) * np.fft.rfft(pulse, len(y)), len(y))

def engine(revs, ring, seed, rush=.2):
    """revs: cylinder bangs per second, one value per sample. The bangs must add up to a multiple of 8."""
    r = np.random.default_rng(seed); n = len(revs); beats = np.cumsum(revs) / SR
    beats *= max(8, round(beats[-1] / 8) * 8) / beats[-1]
    starts = np.flatnonzero(np.diff(np.floor(beats), prepend=0)) % n
    uneven = [1, .62, .9, .55, 1, .7, .8, .5]; src = np.zeros(n); m = 900; t = np.arange(m) / SR
    for i, s in enumerate(starts):
        hit = np.exp(-t * 420) * (1 + .9 * r.normal(0, 1, m)) - .35 * np.exp(-t * 130)
        src[(s + np.arange(m)) % n] += hit * uneven[i % 8] * r.uniform(.9, 1.08)
    t = np.arange(int(.09 * SR)) / SR
    pipe = sum(g * np.sin(2 * np.pi * hz * t) * np.exp(-t * d) for hz, g, d in ((95, 1, 32), (190, .9, 40), (ring, .7, 60), (ring * 2.1, .35, 85), (1500, .12, 130)))
    y = around(src, pipe); y /= np.sqrt(np.mean(y ** 2))
    return np.tanh((y + rush * around(r.normal(0, 1, n), np.ones(9) / 9)) * .8)

def save(name, y, rate):
    wav = out / (name + '.wav')
    with wave.open(str(wav), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-b:a', rate, str(out / (name + '.mp3'))], check=True); wav.unlink()

# ---- the tune: 16 bars at 100 beats a minute, 38.4 seconds
BEAT = .6; N = int(64 * BEAT * SR); tune = np.zeros(N)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(beat, sig, gain):
    i = int(beat * BEAT * SR); np.add.at(tune, (i + np.arange(len(sig))) % N, sig * gain)
def pluck(m, d=1.1):  # banjo-ish
    t = np.arange(int(d * SR)) / SR
    return sum(np.sin(2 * np.pi * hz(m) * k * t) * np.exp(-t * (3 + 1.6 * k)) / k ** 1.25 for k in range(1, 8)) * np.minimum(1, t / .004) * np.minimum(1, (d - t) / .1)
def bass(m, d=.55):
    t = np.arange(int(d * SR)) / SR
    return (np.sin(2 * np.pi * hz(m) * t) + .3 * np.sin(4 * np.pi * hz(m) * t)) * np.exp(-t * 4) * np.minimum(1, t / .01) * np.minimum(1, (d - t) / .1)
def clap():
    t = np.arange(int(.12 * SR)) / SR
    return around(rng.normal(0, 1, len(t)), np.ones(7) / 7) * np.exp(-t * 42)
CH = {'G': (43, [55, 59, 62, 67]), 'C': (36, [55, 60, 64, 67]), 'D': (38, [54, 57, 62, 66]), 'Em': (40, [55, 59, 64, 67])}
SONG = ['G', 'G', 'C', 'G', 'Em', 'C', 'D', 'D', 'G', 'G', 'C', 'G', 'C', 'D', 'G', 'G']
LEAD = [(74, 71, 67, 71), (74, 76, 74, 0), (72, 76, 79, 76), (74, 71, 67, 0), (71, 67, 71, 76), (76, 72, 67, 0), (69, 74, 78, 74), (69, 66, 62, 0),
        (74, 71, 67, 71), (74, 76, 79, 0), (76, 79, 76, 72), (74, 71, 67, 0), (72, 76, 72, 67), (69, 74, 78, 81), (79, 74, 71, 74), (67, 0, 67, 0)]
for bar, (c, lead) in enumerate(zip(SONG, LEAD)):
    low, tri = CH[c]; b = bar * 4
    put(b, bass(low), .42); put(b + 2, bass(low + 7 if low < 43 else low - 5), .34)
    for i, p in enumerate((0, 2, 1, 3, 2, 1, 3, 2)): put(b + i / 2, pluck(tri[p]), .1 * rng.uniform(.85, 1.1))
    for i, m in enumerate(lead):
        if m: put(b + i, pluck(m, 1.5), .24)
    for i in (1, 3): put(b + i, clap(), .16)
tune *= .30 / np.sqrt(np.mean(tune ** 2)) * .21

REV = 4.8; t = np.arange(N) / SR % REV / REV
rev = np.sin(np.minimum(1, t / .42) * np.pi) ** 2
idle = engine(30 + 42 * rev, 330, 4) * (.045 + .065 * rev)
save('monster-ride', tune + idle, '112k')
one = engine(np.full(SR * 2, 84.0), 400, 6, .3)
save('monster-engine', np.tile(one, 2)[:SR * 3] * .17, '112k')

n = int(.55 * SR); t = np.arange(n) / SR
f = 1150 - 420 * t / .55 + 25 * np.sin(2 * np.pi * 31 * t); ph = 2 * np.pi * np.cumsum(f) / SR
squeak = (np.sin(ph) + .35 * np.sin(2 * ph)) * .07 + np.convolve(rng.normal(0, 1, n), np.ones(12) / 12, 'same') * .12
save('monster-brake', squeak * np.minimum(1, t / .05) * np.minimum(1, (.55 - t) / .3), '96k')
