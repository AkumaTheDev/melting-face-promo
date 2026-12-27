#!/bin/bash
# cap.sh jobs.json: my renders pause while the browser is up; a watchdog stops it if memory runs low
cd /tmp/claude-0/s/634631420928/scratchpad/cap2
R=$(pgrep -f 'scratchpad/loop3 |rawvideo -pix_fmt rgb24 -s [0-9]+x[0-9]+ -r (20|40)'); [ "$R" ] && kill -STOP $R
Xvfb :77 -screen 0 1200x2750x24 -nolisten tcp >/dev/null 2>&1 & X=$!; sleep 1
DISPLAY=:77 MOZ_WEBGL_FORCE_EGL=1 MOZ_LAYERS_ALLOW_SOFTWARE_GL=1 LIBGL_ALWAYS_SOFTWARE=1 geckodriver --port 4455 >gd.log 2>&1 & G=$!; sleep 1.5
( while sleep 1; do [ $(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo) -lt 1100 ] && { echo LOWMEM; pkill -P $G; kill $G $X; break; }; done ) & W=$!
timeout ${T:-85} node wd2.mjs $1; kill $W $G 2>/dev/null; pkill -P $G 2>/dev/null; sleep .5; kill $X 2>/dev/null; [ "$R" ] && kill -CONT $R; free -m | sed -n 2p
