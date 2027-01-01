"""Composes and renders music.mp3: an original lullaby written for this game.
Run: python3 make_music.py out.wav, then
ffmpeg -i out.wav -c:a libmp3lame -b:a 96k ../music.mp3
The piece lasts LOOP seconds; the rest of the file is the ringing tail, which
the game overlaps with the next pass so the loop has no seam."""
import sys, wave
import numpy as np

SR, BEAT = 44100, 60 / 76.0
LOOP, TAIL = 32 * 4 * BEAT, 6.0
rng = np.random.default_rng(4)
dry, wet = (np.zeros(int((LOOP + TAIL) * SR)) for _ in range(2))

def hz(m): return 440 * 2 ** ((m - 69) / 12)

def add(at, sig, gain, send):
    i = int(max(0, at) * SR); sig = sig[:len(dry) - i] * gain
    dry[i:i + len(sig)] += sig; wet[i:i + len(sig)] += sig * send

def pluck(m, dur=2.2):                       # soft nylon-string guitar
    t = np.arange(int(dur * SR)) / SR; f = hz(m)
    s = sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (1.5 + 1.1 * k)) / k ** 1.7 for k in range(1, 7))
    return s * np.minimum(1, t / 0.006) * np.minimum(1, (dur - t) / 0.2)

def bell(m, dur=3.2):                        # kalimba / music box
    t = np.arange(int(dur * SR)) / SR; f = hz(m)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 1.7)
    s += 0.28 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 3.2) + 0.09 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 11)
    return s * np.minimum(1, t / 0.004) * np.minimum(1, (dur - t) / 0.3)

def flute(m, dur):                           # breathy, rounded lead for the middle part
    n = dur + 0.25; t = np.arange(int(n * SR)) / SR; f = hz(m)
    ph = 2 * np.pi * f * t + 0.05 * np.sin(2 * np.pi * 4.6 * t) * np.minimum(1, t / 0.6)
    return (np.sin(ph) + 0.16 * np.sin(2 * ph) + 0.05 * np.sin(3 * ph)) * np.minimum(1, t / 0.09) * np.minimum(1, (n - t) / 0.3)

def pad(m, dur):
    n = dur + 1.2; t = np.arange(int(n * SR)) / SR; f = hz(m)
    s = sum(np.sin(2 * np.pi * f * d * t + d * 9) for d in (0.997, 1.0, 1.0035)) / 3
    return s * np.minimum(1, t / 0.9) * np.minimum(1, (n - t) / 1.2)

CH = {'F': (41, [57, 60, 65]), 'C/E': (40, [55, 60, 64]), 'Dm': (38, [57, 62, 65]), 'Bb': (46, [58, 62, 65]),
      'F/A': (45, [57, 60, 65]), 'Gm': (43, [58, 62, 67]), 'C': (36, [55, 60, 64]), 'C7': (36, [58, 60, 64])}
A_CH = ['F', 'C/E', 'Dm', 'Bb', 'F/A', 'Gm', 'C', 'C']
E_CH = ['F', 'C/E', 'Dm', 'Bb', 'F/A', 'Gm', 'C7', 'F']
B_CH = ['Bb', 'F/A', 'Gm', 'Dm', 'Bb', 'F/A', 'Gm', 'C']
A = [[(72, 1.5), (69, .5), (72, 1), (77, 1)], [(76, 2), (72, 2)], [(74, 1.5), (72, .5), (69, 1), (65, 1)], [(70, 3), (0, 1)],
     [(69, 1), (72, 1), (77, 1.5), (76, .5)], [(74, 2), (70, 2)], [(72, 1.5), (74, .5), (72, 1), (67, 1)], [(67, 3), (0, 1)]]
E = A[:6] + [[(72, 1), (70, 1), (67, 1), (64, 1)], [(65, 3), (0, 1)]]
B = [[(74, 1), (77, 1), (74, 2)], [(72, 3), (0, 1)], [(70, 1), (74, 1), (70, 2)], [(69, 3), (0, 1)],
     [(74, 1.5), (72, .5), (70, 1), (74, 1)], [(72, 1), (77, 1), (81, 2)], [(79, 1), (77, 1), (74, 1), (70, 1)], [(72, 3), (0, 1)]]

bar = 0
for chords, tune, lead in ((A_CH, A, 'bell'), (E_CH, E, 'bell'), (B_CH, B, 'flute'), (E_CH, E, 'bell')):
    for c, notes in zip(chords, tune):
        at = bar * 4 * BEAT; bass, tri = CH[c]
        add(at, pluck(bass, 3.0), 0.30, 0.15); add(at + 2 * BEAT, pluck(bass, 2.4), 0.18, 0.15)
        for i, p in enumerate((0, 1, 2, 1, 0, 1, 2, 1)):
            add(at + i * BEAT / 2 + rng.normal(0, .005), pluck(tri[p]), 0.13 * rng.uniform(.8, 1.05) * (1.15 if i % 4 == 0 else 1), 0.3)
        for p in tri: add(at, pad(p, 4 * BEAT), 0.035, 0.5)
        b = 0
        for m, d in notes:
            if m:
                when = at + b * BEAT + rng.normal(0, .007)
                if lead == 'bell': add(when, bell(m), 0.27 * rng.uniform(.88, 1.05), 0.5)
                else: add(when, flute(m, d * BEAT), 0.13, 0.6)
            b += d
        assert abs(b - 4) < 1e-9
        bar += 1

n = int(1.9 * SR); t = np.arange(n) / SR
ir = rng.normal(0, 1, n) * np.exp(-t * 3.4); ir = np.convolve(ir, np.ones(14) / 14, 'same'); ir /= np.sqrt((ir ** 2).sum())
size = 1 << int(np.ceil(np.log2(len(wet) + n)))
rev = np.fft.irfft(np.fft.rfft(wet, size) * np.fft.rfft(ir, size), size)[:len(dry)]
mix = dry + rev * 0.35
mix *= 0.8 / np.abs(mix).max()
mix[-SR:] *= np.linspace(1, 0, SR)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('loop seconds %.3f' % LOOP, 'rms %.3f' % np.sqrt((mix ** 2).mean()))
