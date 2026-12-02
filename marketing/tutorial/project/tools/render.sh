#!/usr/bin/env bash
# Renderiza uma composição em MP4 (H.264, 30 fps, AAC): tools/render.sh <Composição> <saida.mp4>
set -euo pipefail
npx remotion render src/index.ts "$1" "$2" --codec=h264 --crf=19 --pixel-format=yuv420p --audio-codec=aac --audio-bitrate=192k --concurrency=4 --log=error
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height,r_frame_rate -of compact "$2"
