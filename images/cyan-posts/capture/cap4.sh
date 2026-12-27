#!/bin/bash
# cap.sh jobs.json: own display and port, only ever stops its own processes; stops itself if memory runs low
M=/tmp/claude-0/s/057555027969/scratchpad; cd /tmp/claude-0/s/634631420928/scratchpad/cap2
Xvfb :78 -screen 0 1200x2750x24 -nolisten tcp >/dev/null 2>&1 & X=$!; sleep 1
DISPLAY=:78 MOZ_WEBGL_FORCE_EGL=1 MOZ_LAYERS_ALLOW_SOFTWARE_GL=1 LIBGL_ALWAYS_SOFTWARE=1 geckodriver --port 4466 >$M/gd.log 2>&1 & G=$!; sleep 1.5
( while sleep 1; do [ $(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo) -lt 1000 ] && { echo LOWMEM; pkill -P $G; kill $G $X; break; }; done ) & W=$!
DPR=2.4 timeout ${T:-220} node $M/wd.mjs $1; kill $W 2>/dev/null; pkill -P $G 2>/dev/null; kill $G 2>/dev/null; sleep .5; kill $X 2>/dev/null; free -m | sed -n 2p
