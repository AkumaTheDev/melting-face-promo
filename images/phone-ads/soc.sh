# soc.sh name W H scene shots
S=/tmp/claude-0/s/634631420928/scratchpad; cd $S; l=; for x in $5; do l=$l,cap/$x.rgb; done
SCENE="$4" SHOTS=${l#,} SHH=2072 ALPHA=so-$1.a ./still 0 $2 $3 176 tex.bin 22 | ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s $2x$3 -i - -frames:v 1 so-$1.png
