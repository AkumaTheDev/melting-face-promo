#!/bin/bash
# build.sh W H: all six, cyan smiley wallpaper, real screens
W=${1:-2160}; H=${2:-2160}
bash soc.sh coin  $W $H "1 1 0 .80 5;-24 7 9 .42 0 0 1" coin
bash soc.sh three $W $H "3 1 0 .655 5;4 3 0 0 -.27 .25 1;30 4 -5 -.60 -.29 -.75 .75;-30 4 5 .60 -.29 -.75 .75" "markets coin swap"
bash soc.sh lie   $W $H "3 1 0 .72 3.2;-26 -46 22 .04 -.24 0 1" markets
bash soc.sh whale $W $H "1 1 0 .79 5;24 7 -9 -.385 0 0 1" whales
bash soc.sh top   $W $H "3 1 0 .80 5;-24 7 9 .42 0 0 1" board
bash soc.sh swap  $W $H "1 1 0 .67 5;14 5 -5 0 -.075 0 1" swap
python3 drafts.py
