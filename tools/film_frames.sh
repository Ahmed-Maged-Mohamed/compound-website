#!/bin/sh
# Turns a source clip into scroll-film frames: tools/film_frames.sh <clip.mp4> <id> [fps]
# Writes public/film/<id>/NNN.webp (1280x720) and public/film/<id>-m/NNN.webp (768x432).
src="$1"; id="$2"; fps="${3:-10}"; pre="${4:+$4,}"   # optional 4th arg: extra filter first (e.g. a crop)
mkdir -p "public/film/$id" "public/film/$id-m"
rm -f "public/film/$id"/*.webp "public/film/$id-m"/*.webp
ffmpeg -v error -y -i "$src" -vf "${pre}fps=$fps,scale=1280:720:flags=lanczos" -c:v libwebp -quality 50 -compression_level 6 "public/film/$id/%03d.webp"
ffmpeg -v error -y -i "$src" -vf "${pre}fps=$fps,scale=768:432:flags=lanczos" -c:v libwebp -quality 50 -compression_level 6 "public/film/$id-m/%03d.webp"
echo "$id: $(ls "public/film/$id" | wc -l) frames, $(du -sh "public/film/$id" | cut -f1) desktop, $(du -sh "public/film/$id-m" | cut -f1) mobile"
