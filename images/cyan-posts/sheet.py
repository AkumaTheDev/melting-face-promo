import sys,glob
from PIL import Image
o,n,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); f=sys.argv[4:]
im=[Image.open(x).convert('RGB') for x in f]; im=[i.resize((w,i.height*w//i.width)) for i in im]; h=max(i.height for i in im)
s=Image.new('RGB',(n*(w+8),-(-len(im)//n)*(h+8)),(255,255,255))
for k,i in enumerate(im): s.paste(i,(k%n*(w+8),k//n*(h+8)))
s.save(o)
