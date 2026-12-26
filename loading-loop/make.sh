#!/bin/bash
# make.sh <tex.bin> <loop binary> <out dir> [types] [shapes]: each type as a GIF (20 fps) and an MP4 (40 fps), 4.4 s, seamless
# shapes: 4K (3840x2160) upright (9:16) square portrait (4:5)
X=$1; B=$2; O=$3; T=${4:-0 1 2 3 4 5 6 7 8 9 10 11}; Z=${5:-4K}; W=$(mktemp -d); mkdir -p "$O"
N=(1-tilted 2-front 3-spin 4-lying-back 5-three-phones 6-cyan 7-silver-smoke 8-front-and-back 9-wallpaper-cyan 10-wallpaper-white 11-wallpaper-night 12-wallpaper-three)
for z in $Z; do case $z in 4K) w=3840 h=2160 e=4K;; upright) w=2160 h=3840;; square) w=2160 h=2160;; portrait) w=2160 h=2700;; *) exit 1;; esac; [ $z = 4K ] || e=$z-${w}x$h
for i in $T; do s=$SECONDS; n=MeltingFace-loading-${N[$i]}-$e; a=$((w / 3)) b=$((h / 3))
  $B $i $a $b 22 $X | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s ${a}x$b -r 20 -i - -vf palettegen=stats_mode=full:reserve_transparent=0 $W/p.png || exit 1
  $B $i $w $h 176 $X | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s ${w}x$h -r 40 -i - -i $W/p.png -lavfi "[0]split[a][b];[a]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[m];[b]fps=20[c];[c][1]paletteuse=dither=bayer:bayer_scale=5[g]" \
    -map "[m]" -c:v libx264 -preset veryfast -crf 15 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart $W/v.mp4 -map "[g]" -loop 0 $W/g.gif || exit 1
  mv $W/v.mp4 "$O/$n.mp4" 2>/dev/null; mv $W/g.gif "$O/$n.gif" 2>/dev/null; [ -s "$O/$n.mp4" ] && [ -s "$O/$n.gif" ] || exit 1; termux-media-scan "$O/$n.mp4" "$O/$n.gif" >/dev/null 2>&1
  echo "$n $((SECONDS - s))s $(du -m "$O/$n.gif" | cut -f1)MB gif $(du -m "$O/$n.mp4" | cut -f1)MB mp4"; done; done; rm -rf $W
