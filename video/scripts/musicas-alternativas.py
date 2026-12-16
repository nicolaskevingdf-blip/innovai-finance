"""Gera opções alternativas de trilha, todas originais e sintetizadas aqui (sem samples de terceiros).

Uso: python3 scripts/musicas-alternativas.py
Saída: public/musicas/<opcao>.mp3
Para usar uma opção no vídeo: copie o arquivo escolhido para public/music.mp3 e renderize de novo.

Todas seguem as cenas de src/config.ts (lista CENAS abaixo): calmas no gancho, entram de verdade
na cena do saldo, ficam mais leves no lançamento e terminam suaves no fechamento.
"""
import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

CENAS = [4.5, 5.5, 6.5, 6, 5.5, 4.5, 5.5, 10]  # mesma ordem/valores de src/config.ts
INICIO = [sum(CENAS[:i]) for i in range(len(CENAS))]
DUR = sum(CENAS)
DROP, LANC, LANC_FIM, FECH = INICIO[1], INICIO[3], INICIO[4], INICIO[-1]
SR = 44100
N = int(SR * DUR)
OUT = Path(__file__).resolve().parent.parent / "public" / "musicas"


def T(sec):
    return np.arange(int(SR * sec)) / SR


def filt(x, hz, kind="low", order=2):
    return sosfilt(butter(order, hz, kind, fs=SR, output="sos"), x)


def add(buf, sig, at):
    i = int(at * SR)
    if i >= len(buf) or i < 0:
        return
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i]


def m2f(n):
    return 440 * 2 ** ((n - 69) / 12)


def saw(f, t):
    return 2 * ((f * t) % 1) - 1


def tri(f, t):
    return 2 * np.abs(saw(f, t)) - 1


def kick_sample(rng, tight=1.0):
    t = T(0.45)
    ph = np.cumsum(48 + 100 * np.exp(-t * 30 * tight)) / SR
    return np.sin(2 * np.pi * ph) * np.exp(-t * 7 * tight)


def snare_sample(rng, bright=1.0):
    t = T(0.25)
    return filt(rng.standard_normal(len(t)), [800, 5000 * bright], "band") * np.exp(-t * 18) + 0.35 * np.sin(2 * np.pi * 200 * t) * np.exp(-t * 25)


def hat_sample(rng, decay=70):
    t = T(0.08)
    return filt(rng.standard_normal(len(t)), 7500, "high") * np.exp(-t * decay)


def ducking(times, depth=0.7, length=0.4, rate=9):
    d = np.ones(N)
    env = 1 - depth * np.exp(-T(length) * rate)
    for b in times:
        i = int(b * SR); j = min(N, i + len(env))
        d[i:j] = np.minimum(d[i:j], env[: j - i])
    return d


def master(mix, name, width=None):
    L = mix + (0 if width is None else 0.08 * np.roll(width, int(0.011 * SR)))
    R = mix + (0 if width is None else 0.08 * np.roll(width, int(0.017 * SR)))
    st = np.stack([L, R], 1)
    st = np.tanh(st * 1.3) / np.tanh(1.3)
    st *= 0.89 / np.max(np.abs(st))
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.mp3"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", "192k", str(path)], input=(st * 32767).astype(np.int16).tobytes(), check=True)
    print("ok:", path)


# ---------------------------------------------------------------- B: otimista (pop/corporativo)
def otimista():
    """Dó maior, 120 BPM, piano brilhante + palmas. Clima positivo, de lançamento."""
    rng = np.random.default_rng(11)
    beat = 0.5; bar = 2.0
    chords = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]]  # C G Am F
    roots = [36, 43, 45, 41]
    ch = lambda s: int(s // bar) % 4
    drums = np.zeros(N); bass = np.zeros(N); keys = np.zeros(N); bell = np.zeros(N); fx = np.zeros(N)
    k, sn, hh = kick_sample(rng), snare_sample(rng, 1.4), hat_sample(rng, 90)
    beats = np.arange(DROP, FECH - 1e-9, beat)
    for i, b in enumerate(beats):
        add(drums, k * 0.9, b)
        if i % 2 == 1:
            add(drums, sn * 0.4, b); add(drums, sn * 0.25, b + 0.012)  # "palma" dobrada
        add(drums, hh * 0.15, b + beat / 2)
    duck = ducking(beats, 0.5)
    # piano: acordes em colcheias sincopadas
    pattern = [0, 0.75, 1.5]  # posições (em tempos) dentro de cada 2 tempos
    for s in np.arange(0, DUR - 1, 1.0):
        if s >= FECH + 6:
            break
        for p in pattern:
            st = s + p * beat
            t = T(0.6)
            sig = sum(np.sin(2 * np.pi * m2f(n) * t) + 0.35 * np.sin(4 * np.pi * m2f(n) * t) for n in chords[ch(st)])
            g = 0.10 if st < DROP else (0.07 if LANC <= st < LANC_FIM else 0.12)
            add(keys, sig * np.exp(-t * 6) * np.minimum(1, t * 300) * g, st)
    # baixo em semínimas
    for b in beats:
        t = T(beat * 0.9)
        f = m2f(roots[ch(b)])
        add(bass, filt(tri(f, t) + 0.6 * np.sin(2 * np.pi * f * t), 600) * np.exp(-t * 3) * np.minimum(1, t * 200) * 0.35, b)
    # sininho (melodia simples) a cada compasso fora do lançamento
    mel = [76, 74, 72, 74, 76, 79, 76, 72]
    for i, s in enumerate(np.arange(DROP, FECH + 4, beat)):
        if LANC <= s < LANC_FIM or i % 2:
            continue
        t = T(0.8)
        f = m2f(mel[(i // 2) % len(mel)])
        add(bell, (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * 3 * f * t)) * np.exp(-t * 5) * 0.08, s)
    t = T(1.2)
    add(fx, filt(rng.standard_normal(len(t)), 400, "high") * (t / 1.2) ** 2 * 0.2, DROP - 1.2)
    t = T(5.0)
    end = sum(np.sin(2 * np.pi * m2f(n) * t) for n in (48, 60, 64, 67, 72)) / 5 * np.exp(-t * 0.7) * np.minimum(1, t * 100)
    add(fx, end * 0.5, FECH + 6.0)
    master(drums + bass * duck + keys + bell + fx, "b-otimista", keys + bell)


# ---------------------------------------------------------------- C: lo-fi tranquilo
def lofi():
    """Acordes com sétima (Fmaj7 Em7 Dm7 Cmaj7), batida lenta e chiado de vinil. Clima calmo e próximo."""
    rng = np.random.default_rng(23)
    beat = 0.5; bar = 2.0
    chords = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]
    ch = lambda s: int(s // (2 * bar)) % 4  # um acorde a cada 4 s
    drums = np.zeros(N); keys = np.zeros(N); bass = np.zeros(N); noise = np.zeros(N)
    k = kick_sample(rng, 0.8); sn = filt(snare_sample(rng, 0.8), 3500)
    hh = filt(hat_sample(rng, 50), 9000)
    # batida em meio-tempo: bumbo 1 e "e do 2", caixa no 3 (a cada 2 s)
    for s in np.arange(DROP, FECH - 1e-9, bar):
        add(drums, k * 0.8, s); add(drums, k * 0.6, s + 1.25)
        add(drums, sn * 0.45, s + 1.0)
        for h in np.arange(0, bar, beat / 2):
            swing = 0.03 if int(h / (beat / 2)) % 2 else 0
            add(drums, hh * (0.10 if LANC <= s < LANC_FIM else 0.14), s + h + swing)
    # piano elétrico (tremolo) — toca o vídeo inteiro
    for s in np.arange(0, DUR, 2 * bar):
        t = T(2 * bar + 0.5)
        sig = sum(np.sin(2 * np.pi * m2f(n) * t + 0.4 * np.sin(2 * np.pi * 2 * m2f(n) * t)) for n in chords[ch(s)])
        sig *= (1 + 0.15 * np.sin(2 * np.pi * 4.5 * t)) * np.minimum(1, t / 0.08) * np.exp(-t * 0.35)
        sig *= np.minimum(1, np.maximum(0, (2 * bar + 0.5 - t) / 0.5))
        add(keys, filt(sig, 2500) * 0.09, s)
    for s in np.arange(DROP, FECH - 1e-9, bar):
        t = T(1.6)
        f = m2f(chords[ch(s)][0] - 12)
        add(bass, np.sin(2 * np.pi * f * t) * np.exp(-t * 1.5) * np.minimum(1, t * 100) * 0.35, s)
    # chiado de vinil + estalos
    noise += filt(rng.standard_normal(N), [1000, 6000], "band") * 0.012
    for at in rng.uniform(0, DUR, 120):
        add(noise, np.exp(-T(0.004) * 1500) * rng.choice([-1, 1]) * 0.15, at)
    wobble = 1 + 0.004 * np.sin(2 * np.pi * 0.5 * np.arange(N) / SR)
    mix = filt(drums + keys * wobble + bass, 7000) + noise
    master(mix, "c-lofi", keys)


# ---------------------------------------------------------------- D: tech / tensão cinematográfica
def tech():
    """Ré menor, pulso de sintetizador em semicolcheias, impactos graves. Clima de tecnologia e precisão."""
    rng = np.random.default_rng(5)
    beat = 0.5
    roots = [38, 38, 34, 36]  # D D Bb C (compassos de 2 s)
    ch = lambda s: int(s // 2.0) % 4
    pulse = np.zeros(N); drums = np.zeros(N); pad = np.zeros(N); fx = np.zeros(N)
    for st in np.arange(0, FECH + 2, beat / 4):
        if st < DROP - 2:
            continue
        t = T(beat / 4)
        f = m2f(roots[ch(st)] + (12 if int(st / (beat / 4)) % 4 == 2 else 0))
        cut = 500 + 2500 * (0.5 + 0.5 * np.sin(2 * np.pi * st / 8))
        g = 0.10 if st < DROP else (0.07 if LANC <= st < LANC_FIM else (0.05 if st >= FECH else 0.14))
        add(pulse, filt(saw(f, t), cut) * np.exp(-t * 18) * g, st)
    k = kick_sample(rng, 1.3)
    hh = hat_sample(rng, 120)
    beats = np.arange(DROP, FECH - 1e-9, beat)
    for i, b in enumerate(beats):
        if i % 2 == 0:
            add(drums, k * 0.9, b)
        if i % 4 == 3:
            add(drums, filt(snare_sample(rng), 1500, "high") * 0.3, b)
        add(drums, hh * 0.12, b + beat / 2)
    duck = ducking(beats[::2], 0.6, 0.5)
    for s in np.arange(0, DUR, 4.0):
        t = T(4.5)
        r = roots[ch(s)]
        sig = sum(saw(m2f(n) * 2 ** (d / 1200), t) for n in (r + 24, r + 27, r + 31) for d in (-8, 8))
        add(pad, filt(sig, 900) / 10 * np.minimum(1, t / 0.6) * np.minimum(1, np.maximum(0, (4.5 - t) / 0.5)), s)
    t = T(2.5)
    hit = np.sin(2 * np.pi * np.cumsum(35 + 60 * np.exp(-t * 6)) / SR) * np.exp(-t * 2) + filt(rng.standard_normal(len(t)), 1200) * np.exp(-t * 4) * 0.6
    for at in (DROP, FECH):
        add(fx, hit * 0.9, at)
    t = T(2.0)
    add(fx, filt(rng.standard_normal(len(t)), 600, "high") * (t / 2) ** 3 * 0.25, DROP - 2.0)
    for at in INICIO[2:-1]:
        t = T(0.4)
        add(fx, filt(rng.standard_normal(len(t)), [2000, 8000], "band") * np.sin(np.pi * t / 0.4) ** 2 * 0.1, at - 0.2)
    t = T(6.0)
    end = sum(saw(m2f(n), t) for n in (38, 50, 53, 57)) / 4
    add(fx, filt(end, 800) * np.exp(-t * 0.6) * np.minimum(1, t * 50) * 0.5, FECH + 3.0)
    master(drums + pulse * duck + pad * duck + fx, "d-tech", pulse + pad)


if __name__ == "__main__":
    otimista(); lofi(); tech()
