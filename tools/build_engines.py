"""Wheelie City: turn field recordings of real motorcycles into the game's engine sounds.

  python tools/build_engines.py <folder with the recordings as <freesound id>.mp3 (or .wav)> [engine ...]

Every recording but one is CC0 (public domain) from freesound.org; the links are in the README ('surron' is from a video, and isn't). For each engine this cuts the
useful stretches, works out how fast the engine was turning at every moment (by following its pitch), takes out the
rumble of the wind, evens the loudness and writes wheelie-city/assets/engine/<engine>.mp3, with the pitch every 20 ms in
engines.json. The game (audio.js) then plays whichever moment of the recording was turning at the speed yours is.
"""
import json, os, subprocess, sys, tempfile
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d, median_filter, uniform_filter1d
from scipy.signal import istft, resample_poly, stft

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'wheelie-city', 'assets', 'engine')
SR, HOP = 32000, 0.02
# engine: (recording, turns: rpm for each Hz of the pitch followed, [(from s, to s, lowest Hz, highest Hz)...], how much a half-order counts against a guess)
ENGINES = {
    'twostroke': ('704792', 60, [(15.5, 79, 20, 230)], 0.3),                                    # Honda CR85, on board
    'single': ('517597', 120, [(5, 9, 10, 40), (9, 36.5, 12, 70)], 0.3),                        # single-cylinder motorcycle, on board
    'single2': ('361407', 120, [(6.8, 16, 14, 24), (16.2, 23.3, 12, 70), (24.6, 32, 12, 70), (38, 41, 12, 70)], 0.3),
    'twin': ('641223', 60, [(30, 45.6, 15, 140), (185.6, 187.8, 15, 140), (189.6, 200.5, 15, 140)], 0.3),     # BMW F800GS parallel twin
    'four': ('855305', 30, [(640, 650, 35, 60), (3009, 3031, 60, 300), (3163, 3176, 60, 300), (2068, 2084, 110, 260), (2760.5, 2773, 35, 150)], 0.25),   # Yamaha R6, on board
    'surron': ('surron', 1, [(4.1, 41.3, 0, 0)], None),                                          # Sur-Ron Light Bee X, ridden past and wheelied
    'electric': ('697379', 1, [(1, 9.6, 30, 400), (12.3, 18.6, 30, 400)], 0.0),                 # an e-scooter's hub motor
}


def read(folder, k, t0, t1):
    src = next(p for p in (os.path.join(folder, k + e) for e in ('.wav', '.mp3', '.flac', '.aiff')) if os.path.exists(p))
    with tempfile.TemporaryDirectory() as d:
        w = os.path.join(d, 'a.wav'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'fatal', '-ss', str(t0), '-t', str(t1 - t0), '-i', src, '-ac', '1', '-ar', str(SR), w], check=True)
        return np.asarray(wavfile.read(w)[1], np.float32) / 32768


def pitch(x, fmin, fmax, sub, nh=10, win=0.16, steps=300, jump=0.05):
    """The engine's pitch every HOP seconds: the smoothest path through how well each pitch's harmonics fit."""
    r = 4000; y = resample_poly(np.pad(x, int(win * SR / 2)), 1, SR // r); N, H, nf = int(win * r), int(HOP * r), 4096
    n = (len(y) - N) // H; idx = np.arange(N)[None] + H * np.arange(n)[:, None]
    L = np.log(np.abs(np.fft.rfft(y[idx] * np.hanning(N), nf, axis=1)) + 1e-5); L -= uniform_filter1d(L, int(180 / r * nf), axis=1); L = np.clip(L, -1.5, 3)
    f = np.exp(np.linspace(np.log(fmin), np.log(fmax), steps)); b = lambda q: np.clip(np.round(q * nf / r).astype(int), 0, nf // 2); sc = np.zeros((n, steps), np.float32); w = 0
    for h in range(1, nh + 1):
        ok = f * h < 1900; a = 1 / np.sqrt(h); sc += a * np.where(ok, L[:, b(f * h)], 0) - sub * a * np.where(ok, L[:, b(f * (h - 0.5))], 0); w += a
    sc /= w; K = max(1, int(jump / np.log(f[1] / f[0]))); off = np.arange(-K, K + 1); D = sc[0].copy(); bk = np.zeros((n, steps), np.int16)
    for i in range(1, n):
        P = np.full((len(off), steps), -1e9, np.float32)
        for j, o in enumerate(off):
            p = 0.25 * abs(o) / K
            if o < 0: P[j, -o:] = D[:o] - p
            elif o > 0: P[j, :-o] = D[o:] - p
            else: P[j] = D
        k = P.argmax(0); D = P[k, np.arange(steps)] + sc[i]; bk[i] = np.arange(steps) + off[k]
    q = np.zeros(n, int); q[-1] = D.argmax()
    for i in range(n - 1, 0, -1): q[i - 1] = bk[i, q[i]]
    # (between the steps of the grid: a parabola through the best and its neighbours)
    c = np.clip(q, 1, steps - 2); a0, a1, a2 = (sc[np.arange(n), c + o] for o in (-1, 0, 1)); d = np.clip(0.5 * (a0 - a2) / (a0 - 2 * a1 + a2 - 1e-6), -0.5, 0.5)
    return uniform_filter1d(median_filter(f[c] * np.exp(d * np.log(f[1] / f[0])), 5), 3), sc[np.arange(n), q]


def pattern(x, win=0.13, st=0.004, top=300.0):
    """How fast a machine with no one note (a motor, gears and a chain, each singing its own) turns every HOP seconds.
    Every note climbs with the speed, so on a logarithmic scale the whole pattern of notes slides up and down in one
    piece: slide the moments until they agree on one pattern, and how far each had to slide is its speed."""
    r, nf = 8000, 8192; N, H = int(win * r), int(HOP * r); y = resample_poly(np.pad(x, int(win * SR / 2)), 1, SR // r); n = (len(y) - N) // H; idx = np.arange(N)[None] + H * np.arange(n)[:, None]
    S = np.log(np.abs(np.fft.rfft(y[idx] * np.hanning(N), nf, axis=1)) + 1e-5); f = np.arange(S.shape[1]) * r / nf; g = np.exp(np.arange(np.log(260), np.log(3900), st))
    G = np.stack([np.interp(g, f, s) for s in S]); G -= uniform_filter1d(G, int(0.22 / st), axis=1); G = gaussian_filter1d(gaussian_filter1d(np.clip(G, -0.8, 2.2), 1.2, axis=1), 1.2, axis=0); M = G.shape[1]; R = int(1.9 / st); size = M + R
    # first guess: how far the pattern slid from a few moments ago, added up
    q = [0.0]
    for i in range(1, n):
        v = w = 0
        for L in (3, 6, 10):
            if i < L: continue
            c = np.fft.irfft(np.fft.rfft(G[i], 2 * M) * np.conj(np.fft.rfft(G[i - L], 2 * M)), 2 * M); k = np.arange(-6 * L, 6 * L + 1); e = c[k] - 0.0006 * (k / L) ** 2 * abs(c[0]); v += e.max() * (q[i - L] + k[e.argmax()]); w += e.max()
        q.append(v / w if w else q[-1])
    c0, best = np.array(q), None; off = np.arange(-7, 8); FG = np.conj(np.fft.rfft(G, 2 * size, axis=1))
    for scale in (1, 1.2):
        q = np.clip(R - (c0 - c0.min()) * scale, 0, R).astype(int)
        for _ in range(25):
            t, c = np.zeros(size), np.zeros(size)
            for i in range(n): t[q[i]:q[i] + M] += G[i]; c[q[i]:q[i] + M] += 1
            t = t / np.sqrt(np.maximum(c, 1) + 15) * 4; sc = np.fft.irfft(np.fft.rfft(t, 2 * size)[None] * FG, 2 * size, axis=1)[:, :R + 1] / np.sqrt(M); m = R + 1; D = sc[0].copy(); bk = np.zeros((n, m), np.int16)
            for i in range(1, n):
                P = np.full((len(off), m), -1e9)
                for j, o in enumerate(off):
                    p = 1.2 * (o / 7) ** 2
                    if o < 0: P[j, -o:] = D[:o] - p
                    elif o > 0: P[j, :-o] = D[o:] - p
                    else: P[j] = D
                k = P.argmax(0); D = P[k, np.arange(m)] + sc[i]; bk[i] = np.arange(m) + off[k]
            z = np.zeros(n, int); z[-1] = D.argmax()
            for i in range(n - 1, 0, -1): z[i - 1] = bk[i, z[i]]
            if (z == q).all(): break
            q = z
        if best is None or D.max() > best[0]: best = (D.max(), q, t)
    _, q, t = best; rel = np.exp((R - q) * st); s = uniform_filter1d(rel / rel.max(), 5)
    return s * top, np.ones(n), (g[0], st, R, q, t / t.max())


def tones(x, pat):
    """Bring the machine's own notes forward out of the wind and the road."""
    g0, st, R, q, t = pat; N = 2048; f, tt, Z = stft(x, SR, nperseg=N, noverlap=N * 3 // 4); pos = np.interp(tt, np.arange(len(q)) * HOP, q); k = np.log(np.maximum(f, 1) / g0)[:, None] / st + pos[None]
    peak = np.clip(np.interp(k, np.arange(len(t)), t) * 4, 0, 1); g = np.where((f[:, None] > g0) & (f[:, None] < 3900), 0.32 + 0.68 * peak, 0.4) * np.clip((f[:, None] - 90) / 200, 0.02, 1); y = istft(Z * g, SR, nperseg=N, noverlap=N * 3 // 4)[1][:len(x)]
    e = np.sqrt(uniform_filter1d(y ** 2, int(0.35 * SR)) + 1e-9); return y / (e + 0.02 * e.max()) ** 0.9 * 0.16


def clean(x, F, elec):
    """Take out what's below the engine's own lowest note (wind, handling), and even out the loudness."""
    N = 2048; f, t, Z = stft(x, SR, nperseg=N, noverlap=N * 3 // 4); f0 = np.interp(t, np.arange(len(F)) * HOP, F)
    lo = (0.45 if elec else 0.75) * f0[None]; g = np.clip((f[:, None] - lo * 0.7) / (lo * 0.3 + 1e-6), 0.05, 1); y = istft(Z * g, SR, nperseg=N, noverlap=N * 3 // 4)[1][:len(x)]
    e = np.sqrt(uniform_filter1d(y ** 2, int(0.35 * SR)) + 1e-9); return y / (e + 0.02 * e.max()) ** 0.9 * 0.16


def main():
    src, only = sys.argv[1], sys.argv[2:]; os.makedirs(OUT, exist_ok=True); jp = os.path.join(OUT, 'engines.json'); J = json.load(open(jp)) if os.path.exists(jp) else {}
    for name, (k, turns, segs, sub) in ENGINES.items():
        if only and name not in only: continue
        parts, fs, ld = [], [], []
        for t0, t1, lo, hi in segs:
            x = read(src, k, t0, t1); F, c, *pat = pitch(x, lo, hi, sub) if sub is not None else pattern(x); x = tones(x, pat[0]) if pat else clean(x, F, name == 'electric'); n = min(len(F), int(len(x) / SR / HOP)); x = x[:int(n * HOP * SR)]; F = F[:n]
            s = np.gradient(uniform_filter1d(np.log(F), 9)) / HOP; load = np.where(s > 0.06, 2, np.where(s < -0.1, 0, 1)); ok = c[:n] > 0.25 * np.median(c)
            ok[-14:] = False; r = int(0.01 * SR); x[:r] *= np.linspace(0, 1, r); x[-r:] *= np.linspace(1, 0, r)
            parts.append(x); fs += [int(round(v * 10)) if o else 0 for v, o in zip(F, ok)]; ld += [int(v) for v in load]
        y = np.clip(np.tanh(np.concatenate(parts) * 1.25), -0.98, 0.98); v = np.array([q for q in fs if q]) / 10
        with tempfile.TemporaryDirectory() as d:
            w = os.path.join(d, 'a.wav'); wavfile.write(w, SR, (y * 32767).astype(np.int16)); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', w, '-b:a', '96k', os.path.join(OUT, name + '.mp3')], check=True)
        J[name] = {'turns': turns, 'hop': HOP, 'lo': round(float(np.percentile(v, 1)), 1), 'hi': round(float(np.percentile(v, 99.5)), 1), 'f': fs, 'l': ''.join(map(str, ld))}
        print(name, f'{len(y) / SR:.0f} s', f"{J[name]['lo'] * turns:.0f}-{J[name]['hi'] * turns:.0f}", os.path.getsize(os.path.join(OUT, name + '.mp3')) // 1024, 'KB', f'usable {len(v) / len(fs):.0%}')
    json.dump(J, open(jp, 'w'), separators=(',', ':'))


main()
