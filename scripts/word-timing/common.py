import json,re,subprocess,sys,unicodedata,urllib.request,os
import numpy as np
sys.stdout.reconfigure(encoding='utf-8')
R=os.environ.get('HISN_ROOT','E:/wamp64/www/quran-reels-app')
A=os.environ.get('HISN_AUDIO',R+'/apps/edge/media/hisn-audio/')
D=json.load(open(R+'/apps/web/src/data/hisn-muslim.json',encoding='utf-8'))
LET=re.compile('[\u0621-\u063A\u0641-\u064A\u0671]')
_c={}
def surah(n):
    if n not in _c:
        f=f'surah{n}.json'
        if not os.path.exists(f):
            q=urllib.request.Request(f'https://quranstudio.org/api/v1/quran/surahs/{n}/ayahs',headers={'User-Agent':'Mozilla/5.0'})
            open(f,'wb').write(urllib.request.urlopen(q,timeout=60).read())
        _c[n]=json.load(open(f,encoding='utf-8'))['ayahs']
    return _c[n]
def qwords(refs):
    out=[]
    for r in refs:
        for n in range(r['a'],r.get('b',r['a'])+1):
            a=next(x for x in surah(r['s']) if x['ayahNumber']==n); w=a.get('words') or []
            if r.get('w'): w=[x for x in w if r['w'][0]<=x['wordPosition']<=r['w'][1]]
            elif n==1 and r['s'] not in(1,9) and len(w)>4 and w[0]['tokenCanonical'].startswith('بِسْمِ'): w=w[4:]
            assert w,(r,n)
            out+=' '.join(x['tokenCanonical'] for x in w).split()
    return out
def tokens(it):
    """Displayed words that contain Arabic letters, in order: same rule as the page."""
    out=[]
    for i,p in enumerate(re.split(r'\{\{q(\d+)\}\}',it['ar'])):
        out+= qwords(it['q'][int(p)]) if i%2 else p.split()
    return [t for t in out if LET.search(t)]
def norm(w):
    w=w.replace('\u0671','ا').replace('ـٰ','ٰ')
    w=unicodedata.normalize('NFC',w)
    return ''.join(c for c in w if LET.match(c) and c!='ـ')
def skel(w): # loose comparison form
    w=norm(w)
    for a,b in (('أ','ا'),('إ','ا'),('آ','ا'),('ى','ي'),('ة','ه'),('ؤ','و'),('ئ','ي'),('ء','')): w=w.replace(a,b)
    return w.replace('ا','')
def audio(i):
    raw=subprocess.run(['ffmpeg','-v','error','-i',A+f'{i}.mp3','-ac','1','-ar','16000','-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,dtype=np.float32).copy()
