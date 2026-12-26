#!/bin/bash
# make.sh <tex.bin> <loop binary> <out dir> [types]: each type as a 4K GIF (20 fps) and a 4K MP4 (40 fps), 4.4 s, seamless
X=$1; B=$2; O=$3; T=${4:-0 1 2 3 4 5 6 7}; W=$(mktemp -d); mkdir -p "$O"; N=(1-tilted 2-front 3-spin 4-lying-back 5-three-phones 6-cyan 7-silver-smoke 8-front-and-back)
for i in $T; do s=$SECONDS; n=MeltingFace-loading-${N[$i]}
  $B $i 1280 720 22 $X | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 1280x720 -r 20 -i - -vf palettegen=stats_mode=full:reserve_transparent=0 $W/p.png || exit 1
  $B $i 3840 2160 176 $X | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 3840x2160 -r 40 -i - -i $W/p.png -lavfi "[0]split[a][b];[a]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[m];[b]fps=20[c];[c][1]paletteuse=dither=bayer:bayer_scale=5[g]" \
    -map "[m]" -c:v libx264 -preset veryfast -crf 15 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart $W/v.mp4 -map "[g]" -loop 0 $W/g.gif || exit 1
  mv $W/v.mp4 "$O/$n-4K.mp4"; mv $W/g.gif "$O/$n-4K.gif"; termux-media-scan "$O/$n-4K.mp4" "$O/$n-4K.gif" >/dev/null 2>&1
  echo "$n $((SECONDS - s))s $(du -m "$O/$n-4K.gif" | cut -f1)MB gif $(du -m "$O/$n-4K.mp4" | cut -f1)MB mp4"; done; rm -rf $W
