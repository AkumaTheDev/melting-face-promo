#!/bin/bash
# run each job file in its own fresh geckodriver + firefox
cd "$(dirname "$0")"; mkdir -p shots
for k in "$@"; do
  geckodriver --port 4444 > gd-$k.log 2>&1 & G=$!
  sleep 3
  timeout 240 node snap.mjs $k.json 2>&1 | grep -E "^ok|rror" | tr '\n' ' '; echo " [$k]"
  kill $G 2>/dev/null; sleep 2
done
