import sys; sys.path.insert(0,'.')
from comp import *
W=(255,255,255); CY=(34,228,255)
comp('coin',['Trade','Starknet','memecoins'],.09,.42,.40,230,INK,(.09,.12,INK,150))
comp('three',['Buy, sell, swap'],.5,.20,.82,230,W,(.5,.085,W,120),align='c',glow=.35)
comp('lie',['Every coin','on Starknet'],.09,.245,.78,250,INK,(.09,.10,INK,130))
comp('top',['Top','traders'],.09,.44,.40,260,W,(.09,.12,W,150),glow=.3)

comp('whale',['Whale','alerts'],.56,.50,.35,260,CY,(.56,.88,W,125),glow=.35)
comp('swap',['Swap anything'],.5,.155,.80,250,INK,(.5,.935,INK,125),align='c')