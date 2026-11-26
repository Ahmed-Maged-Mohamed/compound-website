#!/bin/sh
# tools/hf.sh <out-file> <model> [higgsfield args...]  — runs one Higgsfield job, waits, downloads the result to gen/<out-file>
out="$1"; shift; mkdir -p gen
higgsfield generate create "$@" --wait --wait-timeout 25m --json > "gen/$out.json" 2> "gen/$out.err" || { echo "FAIL $out: $(tail -c 400 gen/$out.err)"; exit 1; }
url=$(grep -o '"result_url": "[^"]*"' "gen/$out.json" | head -1 | cut -d'"' -f4)
[ -z "$url" ] && { echo "NOURL $out"; head -c 600 "gen/$out.json"; exit 1; }
curl -sL "$url" -o "gen/$out" && echo "OK $out $(du -h gen/$out | cut -f1)"
