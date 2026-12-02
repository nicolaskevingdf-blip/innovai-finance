#!/usr/bin/env bash
# Renderiza quadros de conferência: tools/stills.sh <Composição> <pasta> <frame> [frame...]
comp=$1; out=$2; shift 2; mkdir -p "$out"
for fr in "$@"; do npx remotion still src/index.ts "$comp" "$out/f$fr.png" --frame="$fr" --scale=0.5 --log=error || echo "FALHOU $fr"; done
