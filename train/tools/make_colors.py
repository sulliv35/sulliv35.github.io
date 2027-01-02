"""Makes the color game's sounds.
usage: python3 make_colors.py <output folder> [<model.onnx> <voice.bin>]   (needs numpy and ffmpeg; the voice also needs onnxruntime)
  colors-ride.mp3  a slow, quiet tune for harp and soft strings, made from scratch here
  color-<name>.mp3 the nine color names, spoken by Kokoro-82M (free to use, Apache 2.0): model_quantized.onnx from
                   huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX and the voice af_heart.bin from the kokoro-js package"""
import pathlib, subprocess, sys, wave
import numpy as np
out = pathlib.Path(sys.argv[1])

def save(name, y, sr, rate):
    wav = out / (name + '.wav')
    with wave.open(str(wav), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-ar', '44100', '-b:a', rate, str(out / (name + '.mp3'))], check=True); wav.unlink()

# ---- the tune: 16 bars of three slow beats, 57.6 seconds; everything wraps round the end, so the loop has no seam
SR, BEAT = 44100, 1.2; N = int(48 * BEAT * SR); tune = np.zeros(N); rng = np.random.default_rng(5)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(beat, sig, gain):
    i = int((beat * BEAT + rng.uniform(0, .012)) * SR); np.add.at(tune, (i + np.arange(len(sig))) % N, sig * gain)
def harp(m, d=3.2):
    t = np.arange(int(d * SR)) / SR
    return sum(np.sin(2 * np.pi * hz(m) * k * t) * np.exp(-t * (1.1 + .9 * k)) / k ** 2 for k in range(1, 5)) * np.minimum(1, t / .008) * np.minimum(1, (d - t) / .4)
def strings(m, d):
    t = np.arange(int(d * SR)) / SR; y = sum(np.sin(2 * np.pi * hz(m) * (1 + c) * t + c * 900) for c in (-.0015, 0, .0017)) / 3
    return y * np.sin(np.minimum(1, t / (d * .4)) * np.pi / 2) ** 2 * np.minimum(1, (d - t) / (d * .4))
CH = {'F': [41, 53, 57, 60, 65], 'C': [36, 52, 55, 60, 64], 'Dm': [38, 53, 57, 62, 65], 'Bb': [34, 53, 58, 62, 65], 'Am': [45, 52, 57, 60, 64], 'Gm': [43, 55, 58, 62, 67]}
SONG = ['F', 'Dm', 'Bb', 'C', 'F', 'Am', 'Bb', 'C', 'Dm', 'Am', 'Bb', 'F', 'Gm', 'Bb', 'C', 'F']
LEAD = [(72, 0, 69), (74, 72, 0), (70, 0, 74), (72, 0, 0), (77, 0, 72), (76, 72, 0), (74, 0, 70), (67, 0, 0),
        (69, 0, 74), (72, 0, 76), (77, 74, 0), (72, 0, 0), (70, 0, 74), (77, 0, 74), (72, 70, 67), (65, 0, 0)]
for bar, (c, lead) in enumerate(zip(SONG, LEAD)):
    notes = CH[c]; b = bar * 3
    for m in notes[1:4]: put(b - .3, strings(m, 3.9 * BEAT), .07)
    put(b, harp(notes[0] + 12, 4), .2)
    for i, n in enumerate((1, 2, 3, 4, 3, 2)): put(b + i / 2, harp(notes[n]), .11)
    for i, m in enumerate(lead):
        if m: put(b + i, harp(m, 3.6), .26)
save('colors-ride', tune * .045 / np.sqrt(np.mean(tune ** 2)), SR, '96k')

if len(sys.argv) > 3:
    import onnxruntime as ort
    LETTERS = dict(zip('.AIOWbdfhijklmnprstuwæɔɛɜɡɪɹʤə ˈ', (4, 24, 25, 31, 39, 44, 46, 48, 50, 51, 52, 53, 54, 55, 56, 58, 60, 61, 62, 63, 65, 72, 76, 86, 87, 92, 102, 123, 82, 83, 16, 156)))
    WORDS = {'red': 'ɹˈɛd', 'orange': 'ˈɔɹɪnʤ', 'yellow': 'jˈɛlO', 'green': 'ɡɹˈin', 'blue': 'blˈu', 'purple': 'pˈɜɹpəl', 'pink': 'pˈɪŋk', 'brown': 'bɹˈWn', 'black': 'blˈæk'}
    LETTERS['ŋ'] = 112
    model = ort.InferenceSession(sys.argv[2]); voice = np.fromfile(sys.argv[3], '<f4').reshape(-1, 1, 256)
    for name, sounds in WORDS.items():
        ids = [LETTERS[c] for c in sounds + '.']
        y = model.run(None, {'input_ids': np.array([[0] + ids + [0]], np.int64), 'style': voice[len(ids)], 'speed': np.array([.8], np.float32)})[0].ravel()
        loud = np.flatnonzero(np.abs(y) > .012); y = y[max(0, loud[0] - 700):loud[-1] + 2400]
        fade = min(1200, len(y)); y[-fade:] *= np.linspace(1, 0, fade)
        y *= min(.14 / np.sqrt(np.mean(y ** 2)), .92 / np.abs(y).max())
        print(name, round(len(y) / 24000, 2), 's')
        save('color-' + name, np.concatenate([np.zeros(2400), y]), 24000, '96k') # a breath first, so waking the sound never clips the word
