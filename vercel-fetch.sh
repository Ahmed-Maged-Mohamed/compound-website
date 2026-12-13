#!/bin/sh
# Vercel builds the deck from this branch (13 December 2026). The branch holds the page and the files that are new;
# the files that did not change (fetch.txt: SHA-256 and path) are downloaded from the deck already live on Railway and
# checked, as the Railway builds of gen/deploy_cinema.mjs do. A file that fails the check fails the build, and the
# live site stays as it was. Then everything goes to out/, the folder Vercel serves (vercel.json).
set -e
LIVE=https://deck-production-50ed7745.up.railway.app
grep . fetch.txt | xargs -P 8 -n 2 sh -c 'mkdir -p "$(dirname "$1")" && curl -fsS --retry 4 -o "$1" "'"$LIVE"'/$1" && echo "$0  $1" | sha256sum -c - >/dev/null || { echo "FETCH FAILED $1"; exit 255; }'
echo "fetched $(grep -c . fetch.txt) files from $LIVE"
mkdir -p out
for f in *; do case "$f" in out|vercel-fetch.sh|fetch.txt|Dockerfile|Caddyfile|vercel.json) ;; *) mv "$f" out/ ;; esac; done
echo "out: $(find out -type f | wc -l) files"
