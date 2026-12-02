"""Trilha ORIGINAL da Innovai (gerada por código, sem amostras de terceiros → livre para uso comercial).
Uso: python3 tools/music.py <saida.wav> <segundos> [calm|drive]
calm  = cama ambiente para o tutorial (pad + arpejo suave + pulso discreto), 90 BPM
drive = versão com mais pulso para os vídeos curtos, 112 BPM
"""
import sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
out, secs = sys.argv[1], float(sys.argv[2]); mode = sys.argv[3] if len(sys.argv) > 3 else "calm"
SR = 44100; N = int(SR * secs); rng = np.random.default_rng(3)
bpm = 90 if mode == "calm" else 112; beat = 60 / bpm; bar = beat * 4
def hz(m): return 440 * 2 ** ((m - 69) / 12)
# progressão: Am9 – Fmaj7 – C(add9) – G6sus  (2 compassos cada)
chords = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [48, 55, 60, 62, 64], [55, 59, 62, 64, 69]]
bass = [45, 41, 48, 43]
t = np.arange(N) / SR
L = np.zeros(N); R = np.zeros(N)
def env(n, a, r):
    e = np.ones(n); ai = int(a * SR); ri = int(r * SR)
    e[:ai] = np.linspace(0, 1, ai) if ai else 1
    if ri: e[-ri:] *= np.linspace(1, 0, ri)
    return e
def saw(f, n, ph=0):
    x = (np.arange(n) / SR * f + ph) % 1.0
    return 2 * x - 1
seg = bar * 2; nseg = int(np.ceil(secs / seg)) + 1
lp_pad = butter(2, 1400, "low", fs=SR, output="sos")
for k in range(nseg):
    s0 = int(k * seg * SR); n = int((seg + 1.5) * SR)
    if s0 >= N: break
    n = min(n, N - s0); ch = chords[k % 4]
    pad = np.zeros(n)
    for m in ch:
        for det in (-0.07, 0.0, 0.08):
            pad += saw(hz(m + det), n, rng.random())
    pad = sosfilt(lp_pad, pad) * env(n, 1.2, 1.6) * 0.022
    b = np.sin(2 * np.pi * hz(bass[k % 4]) * np.arange(n) / SR) * env(n, 0.3, 1.0) * 0.10
    L[s0:s0 + n] += pad * 0.9 + b; R[s0:s0 + n] += pad * 1.1 + b
    # arpejo (colcheias) com timbre de pluck
    notes = ch + ch[::-1][1:-1]
    step = beat / 2
    for i in range(int(seg / step)):
        p0 = s0 + int(i * step * SR); pn = int(0.9 * SR)
        if p0 + pn > N: break
        m = notes[i % len(notes)] + 12
        x = np.arange(pn) / SR
        pl = (np.sin(2 * np.pi * hz(m) * x) + 0.35 * np.sin(2 * np.pi * hz(m) * 2 * x)) * np.exp(-x * 6.5)
        g = 0.030 if mode == "calm" else 0.038
        pan = 0.5 + 0.35 * np.sin(i * 0.9)
        L[p0:p0 + pn] += pl * g * (1 - pan) * 2; R[p0:p0 + pn] += pl * g * pan * 2
# pulso: kick suave em cada tempo + hats (drive)
nb = int(secs / beat)
for i in range(nb):
    p0 = int(i * beat * SR); kn = int(0.25 * SR)
    if p0 + kn > N: break
    x = np.arange(kn) / SR
    f = 50 + 70 * np.exp(-x * 30)
    kick = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-x * 14)
    kg = 0.10 if mode == "calm" else 0.22
    if mode == "calm" and i % 2: kg *= 0.5
    L[p0:p0 + kn] += kick * kg; R[p0:p0 + kn] += kick * kg
    if mode == "drive":
        h0 = p0 + int(beat / 2 * SR); hn = int(0.06 * SR)
        if h0 + hn < N:
            hat = rng.standard_normal(hn) * np.exp(-np.arange(hn) / SR * 60)
            hat = sosfilt(butter(2, 7000, "high", fs=SR, output="sos"), hat) * 0.05
            L[h0:h0 + hn] += hat; R[h0:h0 + hn] += hat
# reverb simples (resposta ao impulso exponencial)
ir_n = int(2.2 * SR); ir = rng.standard_normal(ir_n) * np.exp(-np.arange(ir_n) / SR * 2.8)
ir = sosfilt(butter(2, 3500, "low", fs=SR, output="sos"), ir); ir /= np.abs(ir).sum() / 6
L = L + 0.25 * fftconvolve(L, ir)[:N]; R = R + 0.25 * fftconvolve(R, ir[::-1] * 0.98)[:N]
mix = np.stack([L, R], 1)
fade = int(2.5 * SR); mix[:int(1.0 * SR)] *= np.linspace(0, 1, int(1.0 * SR))[:, None]; mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
mix /= np.abs(mix).max() / 0.85
sf.write(out, mix.astype(np.float32), SR)
print(out, secs, mode)
