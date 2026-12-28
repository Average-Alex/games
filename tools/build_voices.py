"""Wheelie City: record everything people say, with the open Kokoro-82M voice model (Apache 2.0; kokoro-onnx is MIT).

  node tools/voice_lines.mjs > lines.json
  python tools/build_voices.py lines.json <folder with model.onnx and voices.bin> <work folder> <person>   (once for each in voice_people.py)
  python tools/build_voices.py lines.json - <work folder> index

Who the people are, and what each kind of person says, is in tools/voice_people.py.
Writes wheelie-city/assets/voice/<person>.mp3 (their lines one after another, every frame the same size so the game can cut
one line out without unpacking the rest) and voices.json (where each line is, and which lines belong to which moment).
"""
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voice_people import COPS, MOODS, PEOPLE
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wheelie-city', 'assets', 'voice')
WHO = {**PEOPLE, **COPS}; MOOD = {t: k for k, L in MOODS.items() for t in L}
# written one way in the game, said another
SAID = {"@#$%&!!": "What the hell, man!", "#@!% e-bikes!": "Goddamn e-bikes!", "@#$%! Move it!": "Damn it, move it!", "You @#$%&!!": "You goddamn idiot!", 'PIT, PIT, PIT!': 'Pit him! Pit him!', 'Agh!': 'Aagh!', 'Ooof.': 'Oof!', 'Ow!!': 'Oww!', "I'm calling 911!": "I'm calling nine one one!",
        'Call 911!': 'Call nine one one!', 'Somebody call 911!': 'Somebody call nine one one!', "Yes, 911? There's a guy…": "Yes, nine one one? There's a guy...", 'Is he OK?!': 'Is he okay?!', 'What the—': 'What the?!'}
COP = re.compile(r"police|weapon|pull|bike|ground|arrest|hands|officer|shots|down|suspect|warning|box|taking him|PIT|ticket|slow|licen|agh|i'm hit|stop|freeze|give it up|not getting away|hostages|whoa|hey!", re.I)
COP_ONLY = {'Drop the weapon!', 'Let the hostages go!', "I'm hit!"}


def lines_for(key, shared):
    """What this person needs recorded: their own lines, and the shared ones they have no version of."""
    own = [t for L in WHO[key]['say'].values() for t in L]; has = set(WHO[key]['say'])
    if key == 'kid': return own
    cop = key in COPS; rest = [t for t in shared if MOOD.get(t) not in has and (COP.search(t) if cop else t not in COP_ONLY and MOOD.get(t) not in COPS['cop']['say'])]
    return list(dict.fromkeys(own + rest))


def main():
    shared = json.load(open(sys.argv[1], encoding='utf8')); work, key = sys.argv[3], sys.argv[4]; os.makedirs(OUT, exist_ok=True)
    if key == 'index':
        cut = {k: json.load(open(os.path.join(work, k + '.json'), encoding='utf8')) for k in WHO}
        who = {k: {'sex': p['sex'], 'rate': p['rate'], 'where': p.get('where', 0) if isinstance(p.get('where', 0), dict) else {'_': p.get('where', 0)}, 'say': p['say'], 'cut': cut[k]} for k, p in WHO.items()}
        json.dump({'moods': MOOD, 'who': who}, open(os.path.join(OUT, 'voices.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); return
    import numpy as np, soundfile as sf, onnxruntime as ort
    from kokoro_onnx import Kokoro
    o = ort.SessionOptions(); o.intra_op_num_threads = 3
    k = Kokoro.from_session(ort.InferenceSession(os.path.join(sys.argv[2], 'model.onnx'), o, providers=['CPUExecutionProvider']), os.path.join(sys.argv[2], 'voices.bin'))
    P = WHO[key]; parts, idx, at = [], {}, 0.0; lang = 'en-gb' if P['voice'][0] == 'b' else 'en-us'
    for t in lines_for(key, shared):
        s = SAID.get(t, t).replace('’', "'").replace('…', '...'); loud = '!' in s
        s = ' '.join(w.capitalize() if w.isupper() and len(w) > 2 else w for w in s.split())
        a, sr = k.create(s, voice=P['voice'], speed=P['speed'] * (1.08 if loud else 1.0), lang=lang); a = np.asarray(a, np.float32)
        on = np.where(np.abs(a) > 0.012)[0]; a = a[max(0, on[0] - 400):on[-1] + 1800]
        # a shout is squeezed and a little rough, plain talk isn't
        a = a / (np.sqrt(np.mean(a[np.abs(a) > 0.02] ** 2)) + 1e-6) * 0.14
        if loud: a = np.tanh(a * 1.7) * 0.7
        a[-600:] *= np.linspace(1, 0, 600); gap = np.zeros(int(sr * 0.12), np.float32)
        idx[t] = [round(at, 3), round(len(a) / sr, 3)]; parts += [np.clip(a, -0.98, 0.98), gap]; at += (len(a) + len(gap)) / sr
    wav = os.path.join(work, key + '.wav'); sf.write(wav, np.concatenate(parts), sr)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '48k', '-reservoir', '0', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', os.path.join(OUT, key + '.mp3')], check=True)
    json.dump(idx, open(os.path.join(work, key + '.json'), 'w', encoding='utf8'), ensure_ascii=False); print(key, len(idx), round(at), 's', os.path.getsize(os.path.join(OUT, key + '.mp3')) // 1024, 'KB')


main()
