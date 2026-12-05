# Tutorial em vídeo — Innovai Finance

Vídeos animados que ensinam a usar a Innovai Finance. Todas as telas são **capturas reais** do aplicativo (build de produção rodando localmente) com uma conta de **demonstração fictícia**: Ana Souza / Café Aroma. Nada foi gravado da produção e nenhum dado real aparece.

## Entregas

| Arquivo | Formato | Duração |
|---|---|---|
| `innovai-tutorial-completo.mp4` | 1920×1080 · H.264 · 30 fps · AAC | ~9:55 |
| `innovai-tutorial-vertical.mp4` | 1080×1920 · recomposto para o vertical | ~9:55 |
| `innovai-apresentacao-60s.mp4` (+ `-vertical`) | 16:9 e 9:16 | ~58 s |
| `innovai-apresentacao-30s.mp4` (+ `-vertical`) | 16:9 e 9:16 | ~29 s |
| `innovai-apresentacao-15s.mp4` (+ `-vertical`) | 16:9 e 9:16 | ~15 s |
| `mini-tutoriais/*.mp4` (5 temas) | 9:16 e 16:9 | 25 a 50 s |
| `innovai-tutorial-completo.srt` / `innovai-tutorial-vertical.srt` | legendas | — |

Documentação:
- `roteiro.md`
- `storyboard.md`
- `narracao.md`
- `mapa-funcionalidades.md`
- `legenda-instagram.md`
- `ATTRIBUTION.md`

Os MP4 ficam fora do Git (são grandes). Eles são regerados com os comandos abaixo.

## Como funciona (`project/`)
- **`script/*.mjs`: os roteiros.** Cada *beat* tem uma frase narrada e o visual correspondente: captura real, câmera, realces, cursor ou cena de motion design. Para mudar o vídeo, edite só esses arquivos.
- **`tools/seed-demo.mjs`: cria a conta fictícia** no Supabase **local**. O script se recusa a rodar em outro banco.
- **`tools/cap-*.mjs`: capturam as telas** com Playwright, em 2x. Também salvam, em `public/shots/layout.json`, a posição de cada elemento destacado.
- **`tools/tts.py`: gera a narração** com Piper TTS, voz Faber (pt-BR, local; `ENGINE=kokoro` volta para a voz Kokoro). Só regrava as falas que mudaram.
- **`src/`: o projeto Remotion.** A duração de cada cena vem do áudio da narração.

## Atualizar o vídeo quando o app ganhar funcionalidades

Pré-requisitos, todos executados na raiz do repositório:

1. Supabase local:
   ```bash
   npx supabase start
   ```
2. Build do app:
   ```bash
   npm run build
   ```
3. Servidor que imita a IA durante a gravação:
   ```bash
   node marketing/tutorial/project/tools/demo-ai.mjs &
   ```
4. App local apontando para esse servidor:
   ```bash
   ANTHROPIC_API_KEY=demo ANTHROPIC_BASE_URL=http://127.0.0.1:4010 npx next start -p 3000 &
   ```
5. Na primeira vez, instale as dependências do vídeo e da voz. Baixe a voz em `github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-pt_BR-faber-medium.tar.bz2` e copie `pt_BR-faber-medium.onnx` e `.onnx.json` para `project/models/`.
   ```bash
   cd marketing/tutorial/project && npm install
   ```
   ```bash
   pip install piper-tts soundfile scipy
   ```

Atualização, dentro de `marketing/tutorial/project`:

1. Edite o roteiro em `script/tutorial.mjs`. Se precisar de uma tela nova, acrescente-a em `tools/cap-*.mjs`.
2. Refaça a conta de demonstração e todas as capturas (isso **apaga o banco LOCAL**):
   ```bash
   ./tools/capture-all.sh
   ```
3. Exporte o roteiro:
   ```bash
   node tools/build-script.mjs tutorial
   ```
4. Confira se o roteiro só cita telas e elementos que existem:
   ```bash
   node tools/validate.mjs
   ```
5. Gere a narração:
   ```bash
   python3 tools/tts.py tutorial
   ```
6. Confira alguns quadros antes do render completo:
   ```bash
   node tools/stills.mjs Tutorial /tmp/quadros 0.5 300 900
   ```
7. Renderize as duas versões:
   ```bash
   ./tools/render.sh Tutorial ../innovai-tutorial-completo.mp4
   ```
   ```bash
   ./tools/render.sh TutorialVertical ../innovai-tutorial-vertical.mp4
   ```
8. Gere legendas e documentação:
   ```bash
   node tools/srt.mjs tutorial 0.45 64 ../innovai-tutorial-completo.srt
   ```
   ```bash
   node tools/docs.mjs
   ```

**Composições disponíveis**, cada uma também com a versão `…Vertical`:
- `Tutorial`
- `Apresentacao60`, `Apresentacao30`, `Apresentacao15`
- `MicroNota`, `MicroGasto`, `MicroSaldo`, `MicroCartao`, `MicroContasMes`

Para pré-visualizar no navegador:
```bash
npm run studio
```

Para os vídeos curtos, gere a voz com `SPEED=0.95 python3 tools/tts.py apresentacao-60s`.
