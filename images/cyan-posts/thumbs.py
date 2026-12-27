import json,glob,re,sys
from multiprocessing import Pool
from PIL import Image
T='/root/projects/melting-face-promo/gallery/thumbs/'
def f(p):
    i=Image.open(p); i.draft; i=i.convert('RGB').resize((330,i.height*330//i.width),Image.LANCZOS)
    if '2160x2160' in p: i.save(T+re.sub(r'-\d+x\d+\.png','.jpg',p.split('/')[-1]),quality=82)
    else: i.save('pv/'+p.split('/')[-1][:-3]+'jpg',quality=85)
if __name__=='__main__':
    import os; os.makedirs('pv',exist_ok=True); redo=set(json.load(open('redo.json'))); want=sys.argv[1]
    fs=[p for p in sorted(glob.glob('full/*.png')) if (int(re.search(r'cyan-(\d+)',p)[1]) in redo)==(want=='redo')]
    open(want+'.txt','w').write('\n'.join(fs)+'\n')
    with Pool(3) as q: q.map(f,fs)
    print(len(fs))
