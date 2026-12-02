"""Gera a narração (pt-BR, voz Kokoro 'pf_dora', Apache-2.0) para cada beat do roteiro e mede as durações.
Uso: python3 tools/tts.py <roteiro>   (ex.: tutorial)  →  public/audio/vo/<roteiro>/<id>.wav + src/data/<roteiro>.timing.json
Só regera os beats cujo texto mudou (cache por hash)."""
import sys, json, hashlib, os, re
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
name = sys.argv[1]
MODEL = os.environ.get("KOKORO_DIR", "/tmp/claude-0/tts")
VOICE = os.environ.get("VOICE", "pf_dora"); SPEED = float(os.environ.get("SPEED", "0.97"))
data = json.load(open(f"src/data/{name}.script.json"))
outdir = f"public/audio/vo/{name}"; os.makedirs(outdir, exist_ok=True)
cache_f = f"{outdir}/cache.json"; cache = json.load(open(cache_f)) if os.path.exists(cache_f) else {}
FIX = [(r"\bInnovai\b", "Inovái"), (r"\bFinance\b", "Fáinens"), (r"\bIA\b", "i á"), (r"\bOFX\b", "ó éfe xís"), (r"\bCSV\b", "cê ésse vê"),
       (r"\bPDF\b", "pê dê éfe"), (r"\bInsights\b", "Insáits"), (r"\binsights\b", "insáits"), (r"\buber\b", "úber"), (r"\bdelivery\b", "delivéri"),
       (r"\be-mail\b", "i-mêil"), (r"[“”…]", ""), (r"\bversus\b", "vérsus")]
def norm(t):
    for a, b in FIX: t = re.sub(a, b, t)
    return t
k = Kokoro(f"{MODEL}/kokoro-v1.0.onnx", f"{MODEL}/voices-v1.0.bin")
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
            s, sr = k.create(p, voice=VOICE, speed=SPEED, lang="pt-br")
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
