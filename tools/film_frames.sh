#!/bin/sh
# Turns a source clip into scroll-film frames: tools/film_frames.sh <clip.mp4> <id> [fps] [pre-filter] [sharpen]
# Writes public/film/<id>/NNN.webp (1920x1080) and public/film/<id>-m/NNN.webp (960x540).
#   pre-filter: extra filter applied first, e.g. a crop. Pass "" for none.
#   sharpen:    "1" for clips whose source is smaller than 1920x1080 (a light unsharp after the upscale).
src="$1"; id="$2"; fps="${3:-10}"; pre="${4:+$4,}"; sh="${5:+,unsharp=5:5:0.7:5:5:0.0}"
mkdir -p "public/film/$id" "public/film/$id-m"
rm -f "public/film/$id"/*.webp "public/film/$id-m"/*.webp
ffmpeg -v error -y -i "$src" -vf "${pre}fps=$fps,scale=1920:1080:flags=lanczos$sh" -c:v libwebp -quality 72 -compression_level 6 "public/film/$id/%03d.webp"
ffmpeg -v error -y -i "$src" -vf "${pre}fps=$fps,scale=960:540:flags=lanczos" -c:v libwebp -quality 62 -compression_level 6 "public/film/$id-m/%03d.webp"
echo "$id: $(ls "public/film/$id" | wc -l) frames, $(du -sh "public/film/$id" | cut -f1) desktop, $(du -sh "public/film/$id-m" | cut -f1) mobile"
