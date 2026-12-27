"""Wheelie City: record everything people say, with the open Kokoro-82M voice model (Apache 2.0; kokoro-onnx is MIT).

  node tools/voice_lines.mjs > lines.json
  python tools/build_voices.py lines.json <folder with model.onnx and voices.bin> <work folder> <voice key>   (once for each key in VOICES)
  python tools/build_voices.py lines.json - <work folder> index

Writes wheelie-city/assets/voice/<key>.mp3 (every line one after another) and voices.json (where each line starts and how long it is).
"""
import json, os, re, subprocess, sys
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wheelie-city', 'assets', 'voice')
# key: (Kokoro voice, speed)
VOICES = {'m1': ('am_michael', 1.0), 'm2': ('am_fenrir', 1.02), 'f1': ('af_bella', 1.0), 'f2': ('af_sarah', 1.02), 'cop': ('am_onyx', 1.05)}
# written one way in the game, said another
SAID = {"@#$%&!!": "What the hell, man!", "#@!% e-bikes!": "Goddamn e-bikes!", "@#$%! Move it!": "Damn it, move it!", "You @#$%&!!": "You goddamn idiot!", 'PIT, PIT, PIT!': 'Pit him! Pit him!', 'Agh!': 'Aagh!', 'Ooof.': 'Oof!', 'Ow!!': 'Oww!', "I'm calling 911!": "I'm calling nine one one!",
        'Call 911!': 'Call nine one one!', 'Somebody call 911!': 'Somebody call nine one one!', "Yes, 911? There's a guy…": "Yes, nine one one? There's a guy...", 'Is he OK?!': 'Is he okay?!', 'What the—': 'What the?!'}
# small talk, for people with nothing to shout about (voice.js plays these)
CHAT = ["Hey, how's it going?", 'Morning.', 'Nice bike!', 'Is that thing electric?', "I'm on my way, like five minutes.", 'Did you catch the game last night?', 'No, no, I told you already.', 'This city, man.', 'Yeah, yeah, sounds good.', 'I need a coffee.', 'So I said to him, no way.', "It's gonna be a long day.", 'Love that color.', 'Where did we park?', 'Honestly? I kind of like it here.', 'Traffic is unbelievable today.',
        'Hi there, welcome in!', 'Let me know if you need anything.', 'Hey, how are you doing today?', 'Have a good one!', 'Did you find everything okay?', "We've got a sale on today.", "We're closing soon, just so you know.", 'What can I get for you?']
COP = re.compile(r"police|weapon|pull|bike|ground|arrest|hands|officer|shots|down|suspect|warning|box|taking him|PIT|ticket|slow|licen|agh|i'm hit|stop|freeze|give it up|not getting away|hostages|whoa|hey!", re.I)


def main():
    import numpy as np, soundfile as sf
    lines = json.load(open(sys.argv[1], encoding='utf8')) + CHAT; work, key = sys.argv[3], sys.argv[4]
    os.makedirs(OUT, exist_ok=True)
    if key == 'index':
        idx = {k: json.load(open(os.path.join(work, k + '.json'), encoding='utf8')) for k in VOICES if os.path.exists(os.path.join(work, k + '.json'))}
        json.dump({'chat': CHAT[:16], 'shop': CHAT[16:], 'voices': idx}, open(os.path.join(OUT, 'voices.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); return
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    o = ort.SessionOptions(); o.intra_op_num_threads = 3
    k = Kokoro.from_session(ort.InferenceSession(os.path.join(sys.argv[2], 'model.onnx'), o, providers=['CPUExecutionProvider']), os.path.join(sys.argv[2], 'voices.bin'))
    voice, speed = VOICES[key]; parts, idx, at = [], {}, 0.0
    for t in lines:
        if key == 'cop' and (t in CHAT or not COP.search(t)):
            continue
        s = SAID.get(t, t).replace('’', "'").replace('…', '...').replace('?!', '?!'); loud = '!' in s
        s = ' '.join(w.capitalize() if w.isupper() and len(w) > 2 else w for w in s.split())
        a, sr = k.create(s, voice=voice, speed=speed * (1.12 if loud else 1.0), lang='en-us'); a = np.asarray(a, np.float32)
        on = np.where(np.abs(a) > 0.012)[0]; a = a[max(0, on[0] - 400):on[-1] + 1800]
        # a shout is squeezed and rough, plain talk isn't
        a = a / (np.sqrt(np.mean(a[np.abs(a) > 0.02] ** 2)) + 1e-6) * 0.14
        if loud:
            a = np.tanh(a * 2.1) * 0.62
        a[-600:] *= np.linspace(1, 0, 600); gap = np.zeros(int(sr * 0.12), np.float32)
        idx[t] = [round(at, 3), round(len(a) / sr, 3)]; parts += [np.clip(a, -0.98, 0.98), gap]; at += (len(a) + len(gap)) / sr
    wav = os.path.join(work, key + '.wav'); sf.write(wav, np.concatenate(parts), sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', '24000', '-b:a', '40k', os.path.join(OUT, key + '.mp3')], check=True)
    json.dump(idx, open(os.path.join(work, key + '.json'), 'w', encoding='utf8'), ensure_ascii=False); print(key, len(idx), round(at), 's')


main()
