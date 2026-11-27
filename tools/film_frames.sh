#!/bin/sh
# Turns a source clip into scroll-film frames: tools/film_frames.sh <clip.mp4> <id> [fps] [pre-filter] [sharpen]
# Writes public/film/24fps/<id>/NNN.webp (1920x1080) and public/film/24fps/<id>-m/NNN.webp (960x540).
# The site takes every frame of the clip (fps 24). If the cut changes (another frame rate, another crop), write to a
# new folder and point url() in src/film.js at it: browsers keep frames by address.
#   pre-filter: extra filter applied first, e.g. a crop. Pass "" for none.
#   sharpen:    "1" for clips whose source is smaller than 1920x1080 (a light unsharp after the upscale).
src="$1"; id="$2"; fps="${3:-10}"; pre="${4:+$4,}"; sh="${5:+,unsharp=5:5:0.7:5:5:0.0}"
mkdir -p "public/film/24fps/$id" "public/film/24fps/$id-m"
rm -f "public/film/24fps/$id"/*.webp "public/film/24fps/$id-m"/*.webp
ffmpeg -v error -y -i "$src" -vf "${pre}fps=$fps,scale=1920:1080:flags=lanczos$sh" -c:v libwebp -quality 72 -compression_level 6 "public/film/24fps/$id/%03d.webp"
ffmpeg -v error -y -i "$src" -vf "${pre}fps=$fps,scale=960:540:flags=lanczos" -c:v libwebp -quality 62 -compression_level 6 "public/film/24fps/$id-m/%03d.webp"
echo "$id: $(ls "public/film/24fps/$id" | wc -l) frames, $(du -sh "public/film/24fps/$id" | cut -f1) desktop, $(du -sh "public/film/24fps/$id-m" | cut -f1) mobile"
