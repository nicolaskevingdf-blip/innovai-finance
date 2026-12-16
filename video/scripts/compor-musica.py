"""Compõe a trilha original do vídeo (120 BPM, duração = soma das cenas) e salva em public/music.mp3.

Tudo é sintetizado aqui (sem samples de terceiros), então não há questão de direitos.
Uso: python3 scripts/compor-musica.py   (precisa de numpy, scipy e ffmpeg)

A estrutura acompanha as cenas de src/config.ts:
  gancho      pad + subida (riser)
  saldo       impacto, entra a batida
  até empresa batida, baixo, pad e arpejo (arpejo some no lançamento para respirar)
  fechamento  batida sai, fica pad + arpejo, acorde final
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
# Duração de cada cena (mesma ordem e valores de src/config.ts). Se mudar lá, mude aqui.
CENAS = [4.5, 5.5, 6.5, 6, 5.5, 4.5, 5.5, 10]
INICIO = [sum(CENAS[:i]) for i in range(len(CENAS))]
DUR = sum(CENAS)
DROP = INICIO[1]        # entra a batida (cena do saldo)
FIM_BATIDA = INICIO[-1]  # começa o fechamento
SEM_ARPEJO = (INICIO[3], INICIO[4])  # cena do lançamento por texto
BPM = 120
BEAT = 60 / BPM
N = int(SR * DUR)
rng = np.random.default_rng(7)
OUT = Path(__file__).resolve().parent.parent / "public" / "music.mp3"


def t_arr(sec):
    return np.arange(int(SR * sec)) / SR


def lp(x, hz, order=2):
    return sosfilt(butter(order, hz, "low", fs=SR, output="sos"), x)


def hp(x, hz, order=2):
    return sosfilt(butter(order, hz, "high", fs=SR, output="sos"), x)


def bp(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), x)


def add(buf, sig, at):
    i = int(at * SR)
    if i >= len(buf):
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i]


def midi(n):
    return 440 * 2 ** ((n - 69) / 12)


def saw(f, t):
    return 2 * ((f * t) % 1) - 1


# Progressão (Lá menor): Am – F – C – G, um acorde por compasso (2 s)
CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
ROOTS = [45, 41, 36, 43]


def chord_at(sec):
    return int(sec // (4 * BEAT)) % 4


kick = np.zeros(N); snare = np.zeros(N); hats = np.zeros(N)
bass = np.zeros(N); pad = np.zeros(N); arp = np.zeros(N); fx = np.zeros(N)

# --- Bateria (3 s a 34 s) ---
t = t_arr(0.45)
k = np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 28)) / SR) * np.exp(-t * 7)
k += 0.3 * np.sin(2 * np.pi * np.cumsum(50 + 110 * np.exp(-t * 28)) / SR) * np.exp(-t * 40)
t = t_arr(0.25)
sn = bp(rng.standard_normal(len(t)), 900, 6000) * np.exp(-t * 18) + 0.4 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25)
t = t_arr(0.06)
hh = hp(rng.standard_normal(len(t)), 8000) * np.exp(-t * 70)

beat_times = np.arange(DROP, FIM_BATIDA - 1e-9, BEAT)
for i, b in enumerate(beat_times):
    add(kick, k, b)
    if i % 2 == 1:
        add(snare, sn, b)
    add(hats, hh * 0.6, b + BEAT / 2)
    if b >= INICIO[2]:  # semicolcheias leves a partir da 2ª cena
        add(hats, hh * 0.25, b + BEAT / 4)
        add(hats, hh * 0.25, b + 3 * BEAT / 4)

# Sidechain: abaixa pad/baixo a cada bumbo
duck = np.ones(N)
dt = t_arr(BEAT)
env = 1 - 0.75 * np.exp(-dt * 9)
for b in beat_times:
    i = int(b * SR); j = min(N, i + len(env)); duck[i:j] = np.minimum(duck[i:j], env[: j - i])

# --- Baixo (colcheias no contratempo, 3 s a 34 s) ---
for b in beat_times:
    for off in (BEAT / 2,):
        st = b + off
        f = midi(ROOTS[chord_at(st)])
        t = t_arr(BEAT / 2)
        note = lp(saw(f, t) + 0.5 * np.sin(2 * np.pi * f / 2 * t), 420) * np.minimum(1, t * 200) * np.exp(-t * 4)
        add(bass, note, st)

# --- Pad (o vídeo todo, compasso a compasso) ---
bar = 4 * BEAT
for s in np.arange(0, DUR, bar):
    t = t_arr(bar + 0.4)
    sig = np.zeros(len(t))
    for n in CHORDS[chord_at(s)]:
        for det in (-0.12, 0.0, 0.12):
            sig += saw(midi(n + 12) * 2 ** (det / 12), t)
    sig = lp(sig, 1800 if DROP <= s < FIM_BATIDA else 1100) / 9
    a = np.minimum(1, t / 0.25) * np.minimum(1, np.maximum(0, (bar + 0.4 - t) / 0.4))
    add(pad, sig * a, s)

# --- Arpejo (semicolcheias) ---
for st in np.arange(0, DUR - 0.5, BEAT / 4):
    if SEM_ARPEJO[0] <= st < SEM_ARPEJO[1] or st >= DUR - 1:
        continue
    ch = CHORDS[chord_at(st)]
    step = int(round(st / (BEAT / 4)))
    n = (ch + [ch[0] + 12])[step % 4] + 12
    t = t_arr(0.22)
    f = midi(n)
    note = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)) * np.exp(-t * 16)
    gain = 0.18 if st < DROP else (0.12 if st >= FIM_BATIDA else 0.22)
    add(arp, note * gain, st)

# --- Efeitos: subida até 3 s, impactos nas viradas, acorde final ---
t = t_arr(1.6)
riser = lp(hp(rng.standard_normal(len(t)), 300), 6000) * (t / 1.6) ** 2
add(fx, riser * 0.35, DROP - 1.6)

t = t_arr(1.8)
impact = (np.sin(2 * np.pi * np.cumsum(40 + 80 * np.exp(-t * 10)) / SR) * np.exp(-t * 3)
          + lp(rng.standard_normal(len(t)), 2500) * np.exp(-t * 6) * 0.5)
for at in (DROP, FIM_BATIDA):
    add(fx, impact * 0.8, at)
t = t_arr(0.5)
swish = bp(rng.standard_normal(len(t)), 1500, 7000) * np.sin(np.pi * t / 0.5) ** 2
for at in [x - 0.25 for x in INICIO[2:-1]]:  # leve "whoosh" antes de cada troca de cena
    add(fx, swish * 0.12, at)

t = t_arr(6.0)
final = np.zeros(len(t))
for n in (45, 57, 60, 64, 69):
    final += np.sin(2 * np.pi * midi(n) * t) + 0.25 * saw(midi(n), t)
final = lp(final, 1500) / 6 * np.minimum(1, t / 0.05) * np.exp(-t * 0.6)
add(fx, final * 0.6, FIM_BATIDA + 2.0)

mix = (kick * 0.9 + snare * 0.35 + hats * 0.18 + bass * 0.32 * duck
       + pad * 0.5 * np.where(np.arange(N) / SR < FIM_BATIDA, duck, 1) + arp + fx)

# Estéreo simples: pad e arpejo levemente abertos
L = mix + 0.08 * np.roll(pad + arp, int(0.011 * SR))
R = mix + 0.08 * np.roll(pad + arp, int(0.017 * SR))
st = np.stack([L, R], 1)
st = np.tanh(st * 1.4) / np.tanh(1.4)  # saturação suave
st *= 0.89 / np.max(np.abs(st))

pcm = (st * 32767).astype(np.int16).tobytes()
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-",
                "-c:a", "libmp3lame", "-b:a", "192k", str(OUT)], input=pcm, check=True)
print(f"ok: {OUT}", file=sys.stderr)
