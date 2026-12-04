"""Gera a narração (pt-BR). Padrão: voz Piper 'pt_BR-faber-medium' (modelo MIT, dados CC0). Com ENGINE=kokoro usa a Kokoro 'pf_dora' (Apache-2.0) para cada beat do roteiro e mede as durações.
Uso: python3 tools/tts.py <roteiro>   (ex.: tutorial)  →  public/audio/vo/<roteiro>/<id>.wav + src/data/<roteiro>.timing.json
Só regera os beats cujo texto mudou (cache por hash)."""
import sys, json, hashlib, os, re
import numpy as np, soundfile as sf
name = sys.argv[1]
ENGINE = os.environ.get("ENGINE", "piper")
if ENGINE == "kokoro":
    from kokoro_onnx import Kokoro
    MODEL = os.environ.get("KOKORO_DIR", "/tmp/claude-0/tts")
    VOICE = os.environ.get("VOICE", "pf_dora"); SPEED = float(os.environ.get("SPEED", "0.97"))
else:
    from piper import PiperVoice, SynthesisConfig
    VOICE = os.environ.get("PIPER_MODEL", "models/pt_BR-faber-medium.onnx")
    SPEED = float(os.environ.get("SPEED", "1.0"))  # >1 = mais rápido
data = json.load(open(f"src/data/{name}.script.json"))
outdir = f"public/audio/vo/{name}"; os.makedirs(outdir, exist_ok=True)
cache_f = f"{outdir}/cache.json"; cache = json.load(open(cache_f)) if os.path.exists(cache_f) else {}
FIX = [(r"\bInnovai\b", "Inovái"), (r"\bFinance\b", "Fáinens"), (r"\bIA\b", "i á"), (r"\bOFX\b", "ó éfe xís"), (r"\bCSV\b", "cê ésse vê"),
       (r"\bPDF\b", "pê dê éfe"), (r"\bInsights\b", "Insáits"), (r"\binsights\b", "insáits"), (r"\buber\b", "úber"), (r"\bdelivery\b", "delivéri"),
       (r"\be-mail\b", "i-mêil"), (r"[“”…]", ""), (r"\bversus\b", "vérsus")]
def norm(t):
    for a, b in FIX: t = re.sub(a, b, t)
    return t
if ENGINE == "kokoro":
    k = Kokoro(f"{MODEL}/kokoro-v1.0.onnx", f"{MODEL}/voices-v1.0.bin")
    def synth(p): return k.create(p, voice=VOICE, speed=SPEED, lang="pt-br")
else:
    pv = PiperVoice.load(VOICE)
    cfg = SynthesisConfig(length_scale=1.0 / SPEED, noise_scale=0.667, noise_w_scale=0.8)
    def synth(p):
        a = np.concatenate([c.audio_float_array for c in pv.synthesize(p, syn_config=cfg)])
        return a, pv.config.sample_rate
timing = {}
for b in data["beats"]:
    text = b.get("say") or b.get("text") or ""
    f = f"{outdir}/{b['id']}.wav"
    if not text.strip():
        timing[b["id"]] = 0; continue
    spoken = norm(text); h = hashlib.md5(f"{VOICE}{SPEED}{spoken}".encode()).hexdigest()
    if cache.get(b["id"]) != h or not os.path.exists(f):
        # frases separadas por ponto final ganham uma pausa curta entre si (ritmo mais natural)
        parts = [p for p in re.split(r"(?<=[.!?])\s+", spoken) if p.strip()]
        chunks = []
        for i, p in enumerate(parts):
            s, sr = synth(p)
            s = np.trim_zeros(np.where(np.abs(s) < 0.002, 0, s), "b") if len(s) else s
            chunks.append(s); chunks.append(np.zeros(int(sr * 0.28)))
        audio = np.concatenate(chunks[:-1]).astype(np.float32)
        audio = audio / max(1e-6, np.abs(audio).max()) * 0.89
        sf.write(f, audio, sr); cache[b["id"]] = h
        print("voz", b["id"], round(len(audio) / sr, 2))
    timing[b["id"]] = round(sf.info(f).duration, 3)
json.dump(cache, open(cache_f, "w"))
json.dump(timing, open(f"src/data/{name}.timing.json", "w"), indent=1)
print("total narração (s):", round(sum(timing.values()), 1))
