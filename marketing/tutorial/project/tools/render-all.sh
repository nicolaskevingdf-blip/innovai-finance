#!/usr/bin/env bash
# Renderiza todas as entregas e normaliza o áudio para -14 LUFS (padrão YouTube/redes).
set -uo pipefail
cd "$(dirname "$0")/.."
D=..; mkdir -p out "$D/mini-tutoriais"
norm() { ffmpeg -v error -y -i "$1" -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11 -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$2" && echo "pronto: $2"; }
job() { local comp=$1 dest=$2; [ -f "$dest" ] && [ -z "${FORCE:-}" ] && { echo "já existe: $dest"; return; }; ./tools/render.sh "$comp" "out/$comp.mp4" && norm "out/$comp.mp4" "$dest"; }
job Tutorial               $D/innovai-tutorial-completo.mp4
job Apresentacao60         $D/innovai-apresentacao-60s.mp4
job Apresentacao60Vertical $D/innovai-apresentacao-60s-vertical.mp4
job Apresentacao30Vertical $D/innovai-apresentacao-30s-vertical.mp4
job Apresentacao30         $D/innovai-apresentacao-30s.mp4
job Apresentacao15Vertical $D/innovai-apresentacao-15s-vertical.mp4
job Apresentacao15         $D/innovai-apresentacao-15s.mp4
job MicroNotaVertical      $D/mini-tutoriais/nota-fiscal-por-foto-vertical.mp4
job MicroGastoVertical     $D/mini-tutoriais/registrar-um-gasto-vertical.mp4
job MicroSaldoVertical     $D/mini-tutoriais/saldo-disponivel-vertical.mp4
job MicroCartaoVertical    $D/mini-tutoriais/fatura-e-parcelas-do-cartao-vertical.mp4
job MicroContasMesVertical $D/mini-tutoriais/contas-do-mes-vertical.mp4
job MicroNota              $D/mini-tutoriais/nota-fiscal-por-foto.mp4
job MicroGasto             $D/mini-tutoriais/registrar-um-gasto.mp4
job MicroSaldo             $D/mini-tutoriais/saldo-disponivel.mp4
job MicroCartao            $D/mini-tutoriais/fatura-e-parcelas-do-cartao.mp4
job MicroContasMes         $D/mini-tutoriais/contas-do-mes.mp4
job TutorialVertical       $D/innovai-tutorial-vertical.mp4
echo FIM
