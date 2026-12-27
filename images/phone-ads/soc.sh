#!/bin/bash
# soc.sh name W H scene "shots": background + phone with the real 1200x2474 screens
l=; for x in $5; do l=$l,$x.rgb; done
SCENE="$4" SHOTS=${l#,} SHH=2474 ALPHA=so-$1.a nice ./still 0 $2 $3 176 tex.bin 22 | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s $2x$3 -i - -frames:v 1 so-$1.png
