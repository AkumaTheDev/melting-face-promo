# Loading screen loops

The schizod.io/mm loading screen (redrawn from the site's own styles) on a 3D phone, in the soft smoke and stars of the 7 December Memecoin Maker advert (promo/render.html, bgMat; the user turned down a sharper, busier smoke).
3840x2160, 4.4 s, seamless; GIF at 20 fps, MP4 at 40 fps. About 3 minutes a type on the phone.

    python3 bake.py <MeltingFace-pfp-white-black.png> ../promo/assets/melt-logo.webp tex.bin
    gcc -O3 -march=native -ffast-math -fopenmp -o loop loop.c -lm
    ./make.sh tex.bin ./loop <out dir> "0 3"      # types 0-7: the switch in loop.c

`loop <type> 3840 2160 176 tex.bin <frame>` draws one still.

Types 8-11 use the melting face wallpaper of the PnL cards (Potential src/launchpad/pnl-dog.js) in brand cyan or night.
make.sh's fifth argument picks shapes: 4K, upright (9:16), square, portrait (4:5).
